import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface SurveyResponse {
  id: string;
  client_name: string;
  client_email: string;
  company: string;
  created_at: string;
  status: string;
  overall_score: number;
  has_critical_issues: boolean;
  general_feedback: string | null;
}

interface SurveyItem {
  id: string;
  survey_response_id: string;
  question_text: string;
  rating: number;
  comment: string | null;
  is_critical: boolean;
  resolution_deadline: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
  created_at: string;
}

export type ExportFilter = 'all' | 'critical' | 'non-critical';

// Logo Tecnoiso em base64 - mais confiável para PDF
const LOGO_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Status colors for styling
const STATUS_COLORS = {
  critical: { bg: 'FFCDD2', text: 'B71C1C' }, // Red
  pending: { bg: 'FFF9C4', text: 'F57F17' },  // Yellow
  resolved: { bg: 'C8E6C9', text: '1B5E20' }, // Green
};

const getRatingEmoji = (rating: number): string => {
  if (rating === 5) return '😁 Excelente';
  if (rating === 4) return '😊 Bom';
  if (rating === 3) return '😐 Neutro';
  if (rating === 2) return '😕 Ruim';
  return '😠 Crítico';
};

const getStatus = (item: SurveyItem): { label: string; type: 'critical' | 'pending' | 'resolved' } => {
  if (item.resolved_at) return { label: 'Resolvido', type: 'resolved' };
  if (item.is_critical) return { label: 'Crítico', type: 'critical' };
  return { label: 'Pendente', type: 'pending' };
};

const filterData = (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter,
  startDate?: string,
  endDate?: string
) => {
  let filteredSurveys = surveys;

  // Date filter
  if (startDate || endDate) {
    filteredSurveys = surveys.filter(survey => {
      const surveyDate = new Date(survey.created_at);
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date();
      return surveyDate >= start && surveyDate <= end;
    });
  }

  // Get items for filtered surveys
  const surveyIds = new Set(filteredSurveys.map(s => s.id));
  let filteredItems = items.filter(item => surveyIds.has(item.survey_response_id));

  // Apply critical filter - APENAS notas 1 e 2 (péssimo e ruim)
  if (filter === 'critical') {
    filteredItems = filteredItems.filter(item => item.rating <= 2);
  } else if (filter === 'non-critical') {
    filteredItems = filteredItems.filter(item => item.rating > 2);
  }

  return { filteredSurveys, filteredItems };
};

export const exportToExcel = (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter = 'all',
  startDate?: string,
  endDate?: string
) => {
  const { filteredSurveys, filteredItems } = filterData(surveys, items, filter, startDate, endDate);

  const prepareData = (itemsList: SurveyItem[]) => {
    return itemsList.map(item => {
      const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
      const status = getStatus(item);
      return {
        'Data': survey ? new Date(survey.created_at).toLocaleDateString('pt-BR') : '-',
        'Cliente': survey?.client_name || '-',
        'Empresa': survey?.company || '-',
        'Email': survey?.client_email || '-',
        'Questão': item.question_text,
        'Nota': item.rating,
        'Avaliação': getRatingEmoji(item.rating),
        'Comentário': item.comment || '-',
        'Status': status.label,
        'Data Resolução': item.resolved_at ? new Date(item.resolved_at).toLocaleDateString('pt-BR') : '-',
        'Notas de Resolução': item.resolution_notes || '-',
        'Nota Geral': survey?.overall_score?.toFixed(2) || '-'
      };
    });
  };

  const wb = XLSX.utils.book_new();

  if (filter === 'all') {
    // Create separate sheets for critical and non-critical
    const criticalItems = filteredItems.filter(item => item.rating <= 2); // Apenas notas 1 e 2
    const nonCriticalItems = filteredItems.filter(item => item.rating > 2); // Notas 3, 4 e 5

    if (criticalItems.length > 0) {
      const criticalData = prepareData(criticalItems);
      const wsCritical = XLSX.utils.json_to_sheet(criticalData);
      setColumnWidths(wsCritical);
      XLSX.utils.book_append_sheet(wb, wsCritical, 'Críticos');
    }

    if (nonCriticalItems.length > 0) {
      const nonCriticalData = prepareData(nonCriticalItems);
      const wsNonCritical = XLSX.utils.json_to_sheet(nonCriticalData);
      setColumnWidths(wsNonCritical);
      XLSX.utils.book_append_sheet(wb, wsNonCritical, 'Não Críticos');
    }

    // Summary sheet
    const summaryData = [
      { 'Métrica': 'Total de Pesquisas', 'Valor': filteredSurveys.length },
      { 'Métrica': 'Total de Avaliações', 'Valor': filteredItems.length },
      { 'Métrica': 'Itens Críticos', 'Valor': criticalItems.length },
      { 'Métrica': 'Itens Não Críticos', 'Valor': nonCriticalItems.length },
      { 'Métrica': 'Itens Resolvidos', 'Valor': filteredItems.filter(i => i.resolved_at).length },
      { 'Métrica': 'Nota Média', 'Valor': filteredSurveys.length > 0 
        ? (filteredSurveys.reduce((sum, s) => sum + (s.overall_score || 0), 0) / filteredSurveys.length).toFixed(2)
        : '0' },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo');
  } else {
    // Single sheet with filtered data
    const data = prepareData(filteredItems);
    const ws = XLSX.utils.json_to_sheet(data);
    setColumnWidths(ws);
    const sheetName = filter === 'critical' ? 'Críticos' : 'Não Críticos';
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  const filterLabel = filter === 'all' ? 'Completo' : filter === 'critical' ? 'Criticos' : 'NaoCriticos';
  const fileName = `Relatorio_Tecnoiso_${filterLabel}_${startDate || 'inicio'}_a_${endDate || 'hoje'}.xlsx`;
  
  XLSX.writeFile(wb, fileName);
  return true;
};

const setColumnWidths = (ws: XLSX.WorkSheet) => {
  ws['!cols'] = [
    { wch: 12 }, // Data
    { wch: 20 }, // Cliente
    { wch: 20 }, // Empresa
    { wch: 25 }, // Email
    { wch: 40 }, // Questão
    { wch: 6 },  // Nota
    { wch: 15 }, // Avaliação
    { wch: 30 }, // Comentário
    { wch: 12 }, // Status
    { wch: 14 }, // Data Resolução
    { wch: 30 }, // Notas de Resolução
    { wch: 10 }, // Nota Geral
  ];
};

export const exportToPDF = async (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter = 'all',
  startDate?: string,
  endDate?: string
): Promise<boolean> => {
  const { filteredSurveys, filteredItems } = filterData(surveys, items, filter, startDate, endDate);

  const doc = new jsPDF('landscape', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header with logo
  try {
    // Usa logo em base64 direto - mais confiável
    doc.addImage(LOGO_BASE64, 'PNG', 14, 10, 40, 15);
  } catch (error) {
    // Se falhar, adiciona texto
    console.error('Erro ao carregar logo:', error);
    doc.setFontSize(16);
    doc.setTextColor(220, 38, 38);
    doc.text('TECNOISO', 14, 20);
  }

  // Title
  doc.setFontSize(20);
  doc.setTextColor(31, 41, 55);
  const filterTitle = filter === 'all' ? 'Relatório Completo' : 
                      filter === 'critical' ? 'Relatório - Itens Críticos' : 'Relatório - Itens Não Críticos';
  doc.text(filterTitle, pageWidth / 2, 20, { align: 'center' });

  // Subtitle with date range
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  const dateRange = startDate && endDate 
    ? `Período: ${new Date(startDate).toLocaleDateString('pt-BR')} a ${new Date(endDate).toLocaleDateString('pt-BR')}`
    : startDate 
    ? `A partir de: ${new Date(startDate).toLocaleDateString('pt-BR')}`
    : endDate
    ? `Até: ${new Date(endDate).toLocaleDateString('pt-BR')}`
    : 'Todos os registros';
  doc.text(dateRange, pageWidth / 2, 28, { align: 'center' });
  doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, pageWidth / 2, 33, { align: 'center' });

  // Summary box
  const criticalCount = filteredItems.filter(i => i.rating <= 2).length; // Apenas notas 1 e 2
  const resolvedCount = filteredItems.filter(i => i.resolved_at).length;
  const avgScore = filteredSurveys.length > 0 
    ? (filteredSurveys.reduce((sum, s) => sum + (s.overall_score || 0), 0) / filteredSurveys.length).toFixed(2)
    : '0';

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 38, pageWidth - 28, 18, 3, 3, 'F');
  
  doc.setFontSize(9);
  doc.setTextColor(31, 41, 55);
  const summaryY = 48;
  doc.text(`Total Pesquisas: ${filteredSurveys.length}`, 20, summaryY);
  doc.text(`Avaliações: ${filteredItems.length}`, 70, summaryY);
  doc.text(`Críticos: ${criticalCount}`, 120, summaryY);
  doc.text(`Resolvidos: ${resolvedCount}`, 160, summaryY);
  doc.text(`Nota Média: ${avgScore}`, 210, summaryY);

  // Table data
  const tableData = filteredItems.map(item => {
    const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
    const status = getStatus(item);
    return [
      survey ? new Date(survey.created_at).toLocaleDateString('pt-BR') : '-',
      survey?.client_name || '-',
      survey?.company || '-',
      item.question_text.length > 50 ? item.question_text.substring(0, 50) + '...' : item.question_text,
      item.rating.toString(),
      getRatingEmoji(item.rating).split(' ')[0], // Just emoji
      status.label,
      item.comment ? (item.comment.length > 30 ? item.comment.substring(0, 30) + '...' : item.comment) : '-',
    ];
  });

  // Generate table
  autoTable(doc, {
    head: [['Data', 'Cliente', 'Empresa', 'Questão', 'Nota', 'Avaliação', 'Status', 'Comentário']],
    body: tableData,
    startY: 60,
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [220, 38, 38],
      textColor: 255,
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 30 },
      2: { cellWidth: 30 },
      3: { cellWidth: 55 },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 15, halign: 'center' },
      6: { cellWidth: 20, halign: 'center' },
      7: { cellWidth: 40 },
    },
    didParseCell: (data) => {
      // Color status cells
      if (data.section === 'body' && data.column.index === 6) {
        const status = data.cell.raw as string;
        if (status === 'Crítico') {
          data.cell.styles.fillColor = [255, 205, 210];
          data.cell.styles.textColor = [183, 28, 28];
        } else if (status === 'Pendente') {
          data.cell.styles.fillColor = [255, 249, 196];
          data.cell.styles.textColor = [245, 127, 23];
        } else if (status === 'Resolvido') {
          data.cell.styles.fillColor = [200, 230, 201];
          data.cell.styles.textColor = [27, 94, 32];
        }
      }
      // Color rating cells based on value
      if (data.section === 'body' && data.column.index === 4) {
        const rating = parseInt(data.cell.raw as string);
        if (rating <= 2) {
          data.cell.styles.fillColor = [255, 205, 210];
          data.cell.styles.textColor = [183, 28, 28];
        } else if (rating === 3) {
          data.cell.styles.fillColor = [255, 249, 196];
          data.cell.styles.textColor = [245, 127, 23];
        } else {
          data.cell.styles.fillColor = [200, 230, 201];
          data.cell.styles.textColor = [27, 94, 32];
        }
      }
    },
    didDrawPage: (data) => {
      // Footer on each page
      const pageNumber = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(156, 163, 175);
      doc.text(
        `Página ${data.pageNumber} de ${pageNumber} - Tecnoiso Sistema de Qualidade`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
    },
  });

  const filterLabel = filter === 'all' ? 'Completo' : filter === 'critical' ? 'Criticos' : 'NaoCriticos';
  const fileName = `Relatorio_Tecnoiso_${filterLabel}_${startDate || 'inicio'}_a_${endDate || 'hoje'}.pdf`;
  
  doc.save(fileName);
  return true;
};

// Helper to load image as base64
const loadImage = (url: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = url;
  });
};