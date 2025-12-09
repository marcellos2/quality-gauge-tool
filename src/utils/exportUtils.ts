import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import tecnisoLogo from '@/assets/tec+original.png';

// Nova escala: Ótimo=10, Bom=8, Regular=6, Ruim=2.5
// Meta: 8.5
// Crítico: Ruim (2.5) - obrigatório comentário
// Tratativa: Regular (6) - obrigatório comentário
// Elogio: Bom (8) e Ótimo (10)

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

// Nova escala: Ótimo=10, Bom=8, Regular=6, Ruim=2.5
const getRatingEmoji = (rating: number): string => {
  if (rating >= 10) return '😍 Ótimo';
  if (rating === 8) return '😊 Bom';
  if (rating === 6) return '😐 Regular';
  return '😕 Ruim';
};

const getRatingLabel = (rating: number): string => {
  if (rating >= 10) return 'Ótimo (10)';
  if (rating === 8) return 'Bom (8)';
  if (rating === 6) return 'Regular (6)';
  return 'Ruim (2.5)';
};

const getStatus = (item: SurveyItem): { label: string; type: 'critical' | 'pending' | 'resolved' } => {
  // Notas >= 8 (Bom e Ótimo) são consideradas resolvidas automaticamente
  if (item.rating >= 8) {
    return { label: 'Resolvido', type: 'resolved' };
  }
  
  // Ruim (2.5) - crítico
  if (item.rating <= 2.5) {
    if (item.resolved_at) {
      return { label: 'Resolvido', type: 'resolved' };
    }
    return { label: 'Crítico', type: 'critical' };
  }
  
  // Regular (6) - tratativa/pendente
  if (item.resolved_at) {
    return { label: 'Resolvido', type: 'resolved' };
  }
  return { label: 'Tratativa', type: 'pending' };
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

  // Apply critical filter - Ruim (2.5) é crítico
  if (filter === 'critical') {
    filteredItems = filteredItems.filter(item => item.rating <= 2.5);
  } else if (filter === 'non-critical') {
    filteredItems = filteredItems.filter(item => item.rating >= 6);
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
        'Avaliação': getRatingLabel(item.rating),
        'Comentário': item.comment || '-',
        'Status': status.label,
        'Data Resolução': item.rating >= 8 
          ? new Date(item.created_at).toLocaleDateString('pt-BR') + ' (Auto)'
          : item.resolved_at 
          ? new Date(item.resolved_at).toLocaleDateString('pt-BR')
          : '-',
        'Notas de Resolução': item.rating >= 8 
          ? 'Avaliação positiva - resolvido automaticamente'
          : item.resolution_notes || '-',
        'Nota Geral': survey?.overall_score?.toFixed(2) || '-'
      };
    });
  };

  const wb = XLSX.utils.book_new();

  if (filter === 'all') {
    // Create separate sheets for critical, treatment and positive
    const criticalItems = filteredItems.filter(item => item.rating <= 2.5); // Ruim
    const treatmentItems = filteredItems.filter(item => item.rating === 6); // Regular
    const positiveItems = filteredItems.filter(item => item.rating >= 8); // Bom e Ótimo

    if (criticalItems.length > 0) {
      const criticalData = prepareData(criticalItems);
      const wsCritical = XLSX.utils.json_to_sheet(criticalData);
      setColumnWidths(wsCritical);
      XLSX.utils.book_append_sheet(wb, wsCritical, 'Críticos (Ruim)');
    }

    if (treatmentItems.length > 0) {
      const treatmentData = prepareData(treatmentItems);
      const wsTreatment = XLSX.utils.json_to_sheet(treatmentData);
      setColumnWidths(wsTreatment);
      XLSX.utils.book_append_sheet(wb, wsTreatment, 'Tratativas (Regular)');
    }

    if (positiveItems.length > 0) {
      const positiveData = prepareData(positiveItems);
      const wsPositive = XLSX.utils.json_to_sheet(positiveData);
      setColumnWidths(wsPositive);
      XLSX.utils.book_append_sheet(wb, wsPositive, 'Elogios (Bom-Ótimo)');
    }

    // Summary sheet
    const resolvedCount = filteredItems.filter(i => {
      // Conta como resolvido: nota >= 8 OU resolved_at preenchido
      return i.rating >= 8 || i.resolved_at !== null;
    }).length;

    const summaryData = [
      { 'Métrica': 'Total de Pesquisas', 'Valor': filteredSurveys.length },
      { 'Métrica': 'Total de Avaliações', 'Valor': filteredItems.length },
      { 'Métrica': 'Críticos - Ruim (2.5)', 'Valor': criticalItems.length },
      { 'Métrica': 'Tratativas - Regular (6)', 'Valor': treatmentItems.length },
      { 'Métrica': 'Elogios - Bom/Ótimo (8-10)', 'Valor': positiveItems.length },
      { 'Métrica': 'Itens Resolvidos', 'Valor': resolvedCount },
      { 'Métrica': 'Meta', 'Valor': '8.5' },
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
    { wch: 8 },  // Nota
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
    const logoBase64 = await loadImageAsBase64(tecnisoLogo);
    doc.addImage(logoBase64, 'PNG', 14, 10, 40, 15);
  } catch (error) {
    console.error('Erro ao carregar logo:', error);
    doc.setFontSize(16);
    doc.setTextColor(220, 38, 38);
    doc.text('TECNOISO', 14, 20);
  }

  // Title
  doc.setFontSize(20);
  doc.setTextColor(31, 41, 55);
  const filterTitle = filter === 'all' ? 'Relatório Completo - FRSGQ 026' : 
                      filter === 'critical' ? 'Relatório - Itens Críticos (Ruim - 2.5)' : 
                      'Relatório - Itens Não Críticos (Regular/Bom/Ótimo)';
  doc.text(filterTitle, pageWidth / 2, 20, { align: 'center' });

  // Subtitle with date range and scale info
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
  doc.text(`Escala: Ótimo(10) | Bom(8) | Regular(6) | Ruim(2.5) - Meta: 8.5`, pageWidth / 2, 33, { align: 'center' });
  doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, pageWidth / 2, 38, { align: 'center' });

  // Summary box
  const criticalCount = filteredItems.filter(i => i.rating <= 2.5).length; // Ruim
  const treatmentCount = filteredItems.filter(i => i.rating === 6).length; // Regular
  const positiveCount = filteredItems.filter(i => i.rating >= 8).length; // Bom e Ótimo
  const resolvedCount = filteredItems.filter(i => i.rating >= 8 || i.resolved_at !== null).length;
  const avgScore = filteredSurveys.length > 0 
    ? (filteredSurveys.reduce((sum, s) => sum + (s.overall_score || 0), 0) / filteredSurveys.length).toFixed(2)
    : '0';

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 42, pageWidth - 28, 18, 3, 3, 'F');
  
  doc.setFontSize(9);
  doc.setTextColor(31, 41, 55);
  const summaryY = 52;
  doc.text(`Pesquisas: ${filteredSurveys.length}`, 20, summaryY);
  doc.text(`Avaliações: ${filteredItems.length}`, 60, summaryY);
  doc.text(`Críticos(2.5): ${criticalCount}`, 100, summaryY);
  doc.text(`Tratativas(6): ${treatmentCount}`, 145, summaryY);
  doc.text(`Elogios(8-10): ${positiveCount}`, 190, summaryY);
  doc.text(`Nota Média: ${avgScore}`, 240, summaryY);

  // Table data
  const tableData = filteredItems.map(item => {
    const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
    const status = getStatus(item);
    
    // Data de resolução
    let resolutionDate = '-';
    if (item.rating >= 8) {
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
    startY: 64,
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
        } else if (status === 'Tratativa') {
          data.cell.styles.fillColor = [255, 249, 196];
          data.cell.styles.textColor = [245, 127, 23];
        } else if (status === 'Resolvido') {
          data.cell.styles.fillColor = [200, 230, 201];
          data.cell.styles.textColor = [27, 94, 32];
        }
      }
      // Color rating cells based on value - Nova escala
      if (data.section === 'body' && data.column.index === 4) {
        const rating = parseFloat(data.cell.raw as string);
        if (rating <= 2.5) {
          // Ruim - Vermelho
          data.cell.styles.fillColor = [255, 205, 210];
          data.cell.styles.textColor = [183, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        } else if (rating === 6) {
          // Regular - Amarelo
          data.cell.styles.fillColor = [255, 249, 196];
          data.cell.styles.textColor = [245, 127, 23];
        } else {
          // Bom/Ótimo (8-10) - Verde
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
        `Página ${data.pageNumber} de ${pageNumber} - Tecnoiso Sistema de Qualidade - FRSGQ 026`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
    },
  });

  const filterLabel = filter === 'all' ? 'Completo' : filter === 'critical' ? 'Criticos' : 'NaoCriticos';
  const fileName = `FRSGQ026_Tecnoiso_${filterLabel}_${startDate || 'inicio'}_a_${endDate || 'hoje'}.pdf`;
  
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
