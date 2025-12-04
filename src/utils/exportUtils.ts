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

const getRatingEmoji = (rating: number): string => {
  if (rating === 5) return '😍 Excelente';
  if (rating === 4) return '😊 Bom';
  if (rating === 3) return '😐 Neutro';
  if (rating === 2) return '😕 Ruim';
  return '😠 Crítico';
};

const getStatus = (item: SurveyItem): { label: string; type: 'critical' | 'pending' | 'resolved' } => {
  // Notas >= 3 são consideradas resolvidas automaticamente
  if (item.rating >= 3) {
    return { label: 'Resolvido', type: 'resolved' };
  }
  
  // Notas 1 e 2 - verificar se foram resolvidas manualmente
  if (item.resolved_at) {
    return { label: 'Resolvido', type: 'resolved' };
  }
  
  // Notas 1 e 2 não resolvidas são críticas/pendentes
  if (item.rating === 1) {
    return { label: 'Crítico', type: 'critical' };
  }
  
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
    filteredItems = filteredItems.filter(item => item.rating >= 3);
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
        'Data Resolução': item.rating >= 3 
          ? new Date(item.created_at).toLocaleDateString('pt-BR') + ' (Auto)'
          : item.resolved_at 
          ? new Date(item.resolved_at).toLocaleDateString('pt-BR')
          : '-',
        'Notas de Resolução': item.rating >= 3 
          ? 'Avaliação positiva - resolvido automaticamente'
          : item.resolution_notes || '-',
        'Nota Geral': survey?.overall_score?.toFixed(2) || '-'
      };
    });
  };

  const wb = XLSX.utils.book_new();

  if (filter === 'all') {
    // Create separate sheets for critical and non-critical
    const criticalItems = filteredItems.filter(item => item.rating <= 2); // Apenas notas 1 e 2
    const nonCriticalItems = filteredItems.filter(item => item.rating >= 3); // Notas 3, 4 e 5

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
    const resolvedCount = filteredItems.filter(i => {
      // Conta como resolvido: nota >= 3 OU resolved_at preenchido
      return i.rating >= 3 || i.resolved_at !== null;
    }).length;

    const summaryData = [
      { 'Métrica': 'Total de Pesquisas', 'Valor': filteredSurveys.length },
      { 'Métrica': 'Total de Avaliações', 'Valor': filteredItems.length },
      { 'Métrica': 'Itens Críticos (Notas 1-2)', 'Valor': criticalItems.length },
      { 'Métrica': 'Itens Não Críticos (Notas 3-5)', 'Valor': nonCriticalItems.length },
      { 'Métrica': 'Itens Resolvidos', 'Valor': resolvedCount },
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
    { wch: 18 }, // Data Resolução
    { wch: 35 }, // Notas de Resolução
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
    // Importa a logo dinamicamente
    const logoPath = '/src/assets/tec+original.png';
    const logoBase64 = await loadImageAsBase64(logoPath);
    doc.addImage(logoBase64, 'PNG', 14, 10, 40, 15);
  } catch (error) {
    console.error('Erro ao carregar logo:', error);
    // Fallback: adiciona texto
    doc.setFontSize(16);
    doc.setTextColor(220, 38, 38);
    doc.text('TECNOISO', 14, 20);
  }

  // Title
  doc.setFontSize(20);
  doc.setTextColor(31, 41, 55);
  const filterTitle = filter === 'all' ? 'Relatório Completo' : 
                      filter === 'critical' ? 'Relatório - Itens Críticos (Notas 1-2)' : 
                      'Relatório - Itens Não Críticos (Notas 3-5)';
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
  const resolvedCount = filteredItems.filter(i => i.rating >= 3 || i.resolved_at !== null).length;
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
  doc.text(`Críticos (1-2): ${criticalCount}`, 120, summaryY);
  doc.text(`Resolvidos: ${resolvedCount}`, 170, summaryY);
  doc.text(`Nota Média: ${avgScore}`, 220, summaryY);

  // Table data
  const tableData = filteredItems.map(item => {
    const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
    const status = getStatus(item);
    
    // Data de resolução
    let resolutionDate = '-';
    if (item.rating >= 3) {
      resolutionDate = new Date(item.created_at).toLocaleDateString('pt-BR') + ' (Auto)';
    } else if (item.resolved_at) {
      resolutionDate = new Date(item.resolved_at).toLocaleDateString('pt-BR');
    }
    
    return [
      survey ? new Date(survey.created_at).toLocaleDateString('pt-BR') : '-',
      survey?.client_name || '-',
      survey?.company || '-',
      item.question_text.length > 50 ? item.question_text.substring(0, 50) + '...' : item.question_text,
      item.rating.toString(),
      getRatingEmoji(item.rating).split(' ')[0], // Just emoji
      status.label,
      resolutionDate,
    ];
  });

  // Generate table
  autoTable(doc, {
    head: [['Data', 'Cliente', 'Empresa', 'Questão', 'Nota', 'Aval.', 'Status', 'Resolução']],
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
      0: { cellWidth: 22 },  // Data
      1: { cellWidth: 35 },  // Cliente
      2: { cellWidth: 35 },  // Empresa
      3: { cellWidth: 60 },  // Questão
      4: { cellWidth: 12, halign: 'center' },  // Nota
      5: { cellWidth: 15, halign: 'center' },  // Avaliação
      6: { cellWidth: 22, halign: 'center' },  // Status
      7: { cellWidth: 30 },  // Resolução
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
          data.cell.styles.fontStyle = 'bold';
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
const loadImageAsBase64 = (url: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } else {
        reject(new Error('Failed to get canvas context'));
      }
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
};