import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import tecnisoLogo from '@/assets/tec+original.png';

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

const normalizeRating = (rating: number): number => {
  if (rating === 0 || rating === 2.5 || rating === 6 || rating === 8 || rating === 10) {
    return rating;
  }
  
  const conversionMap: Record<number, number> = {
    1: 0,
    2: 2.5,
    3: 6,
    4: 8,
    5: 10,
  };
  
  return conversionMap[rating] ?? rating;
};

const getRatingLabel = (rating: number): string => {
  const normalized = normalizeRating(rating);
  if (normalized <= 2.5) return 'Ruim';
  if (normalized === 6) return 'Regular';
  if (normalized === 8) return 'Bom';
  if (normalized >= 10) return 'Ótimo';
  return String(normalized);
};

const getGravidade = (rating: number): string => {
  const normalized = normalizeRating(rating);
  if (normalized <= 2.5) return 'ALTA';
  if (normalized === 6) return 'MÉDIA';
  return 'BAIXA';
};

const getStatus = (item: SurveyItem): string => {
  const normalized = normalizeRating(item.rating);
  if (normalized >= 8 || item.resolved_at) return 'CONCLUÍDO';
  return 'PENDENTE';
};

const filterData = (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter,
  startDate?: string,
  endDate?: string
) => {
  let filteredSurveys = surveys;

  if (startDate || endDate) {
    filteredSurveys = surveys.filter(survey => {
      const surveyDate = new Date(survey.created_at);
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date();
      return surveyDate >= start && surveyDate <= end;
    });
  }

  const surveyIds = new Set(filteredSurveys.map(s => s.id));
  let filteredItems = items.filter(item => surveyIds.has(item.survey_response_id));

  if (filter === 'critical') {
    filteredItems = filteredItems.filter(item => {
      const normalized = normalizeRating(item.rating);
      return normalized === 2.5 || normalized === 6;
    });
  } else if (filter === 'non-critical') {
    filteredItems = filteredItems.filter(item => {
      const normalized = normalizeRating(item.rating);
      return normalized >= 8;
    });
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

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([]);

  // LINHA 1: Título e Código do formulário
  XLSX.utils.sheet_add_aoa(ws, [
    ['', '', '', '', '', '', '', '', 'REGISTRO DE OCORRÊNCIAS', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'FRSGQ 006']
  ], { origin: 'A1' });

  // LINHA 2: Revisão
  XLSX.utils.sheet_add_aoa(ws, [
    ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Rev. 02']
  ], { origin: 'A2' });

  // LINHA 3: Cabeçalhos principais
  XLSX.utils.sheet_add_aoa(ws, [[
    'Nº',
    'DATA DA OCORRÊNCIA (REGISTRO DA NÃO CONFORMIDADE)',
    'DESCRIÇÃO DA NÃO CONFORMIDADE',
    'ORIGEM',
    'CLASSIFICAÇÃO',
    'GRAVIDADE (BAIXA, MÉDIA, ALTA)',
    'ANÁLISE DA CAUSA RAIZ (Método dos porquês)',
    'AÇÃO IMEDIATA/AÇÕES DIRECIONADAS ÀS CAUSAS RAIZ',
    '',
    '',
    'DATA',
    'RISCOS E OPORTUNIDADES',
    'ACOMPANHAMENTO DA AÇÕES',
    '',
    '',
    'AVALIAÇÃO DA EFICÁCIA',
    '',
    '',
    ''
  ]], { origin: 'A3' });

  // LINHA 4: Sub-cabeçalhos
  XLSX.utils.sheet_add_aoa(ws, [[
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'CONTENÇÃO',
    'O QUE FAZER (Ação causa raiz)?',
    'RESPONSAVEL PELA AÇÃO',
    'PRAZO MÁXIMO DE CONCLUSÃO',
    'HÁ NECESSIDADE DE ATUALIZAÇÃO DA PLANILHA DE RISCOS E OPORTUNIDADES?',
    'DIAS',
    'REALIZADO EM:',
    'STATUS',
    'EVIDÊNCIA DE CONCLUSÃO/VERIFICAÇÃO',
    'RESPONSAVEL PELA VERIFICAÇÃO DE EFICACIA',
    'RETORNO AO CLIENTE?',
    'VERIFICAÇÃO DA EFICACIA?',
    'STATUS FINAL'
  ]], { origin: 'A4' });

  // DADOS: A partir da linha 5
  let rowIndex = 5;
  filteredItems.forEach((item, index) => {
    const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
    const normalized = normalizeRating(item.rating);
    const status = getStatus(item);
    
    // Extrair origem (área) da questão
    const areaMatch = item.question_text.match(/^(.*?)\s*-/);
    const origem = areaMatch ? areaMatch[1].trim() : 'Pesquisa de Satisfação';
    
    // Classificação baseada na nota
    const classificacao = normalized <= 6 ? 'Não Conformidade' : 'Observação';
    
    // Análise da causa raiz
    const causaRaiz = item.comment || 'Cliente insatisfeito com o serviço prestado';
    
    // Contenção
    const contencao = normalized >= 8 ? 'N/A - Avaliação positiva' : 'Ação imediata para contenção';
    
    // O que fazer
    const oQueFazer = normalized >= 8 
      ? 'Manter padrão de qualidade'
      : item.resolution_notes || 'Análise detalhada e plano de ação';
    
    // Responsável
    const responsavel = 'Gestão da Qualidade';
    
    // Prazo
    const prazoMaximo = item.resolution_deadline 
      ? new Date(item.resolution_deadline).toLocaleDateString('pt-BR')
      : normalized >= 8 ? new Date(item.created_at).toLocaleDateString('pt-BR') : '';
    
    // Riscos e oportunidades
    const riscosOportunidades = normalized <= 6 ? 'SIM' : 'NÃO';
    
    // Dias para resolução
    let dias = '';
    if (item.resolved_at && normalized < 8) {
      const dataInicio = new Date(item.created_at);
      const dataFim = new Date(item.resolved_at);
      dias = Math.ceil((dataFim.getTime() - dataInicio.getTime()) / (1000 * 60 * 60 * 24)).toString();
    }
    
    // Realizado em
    const realizadoEm = normalized >= 8
      ? new Date(item.created_at).toLocaleDateString('pt-BR')
      : item.resolved_at 
      ? new Date(item.resolved_at).toLocaleDateString('pt-BR')
      : '';
    
    // Evidência
    const evidencia = normalized >= 8 
      ? 'Pesquisa de Satisfação - Nota ' + normalized
      : item.resolution_notes || '';
    
    // Retorno ao cliente
    const retornoCliente = item.resolved_at ? 'SIM' : normalized >= 8 ? 'SIM' : 'PENDENTE';
    
    // Verificação da eficácia
    const verificacaoEficacia = normalized >= 8 ? 'EFICAZ' : item.resolved_at ? 'EFICAZ' : 'PENDENTE';
    
    // Status final
    const statusFinal = status;

    XLSX.utils.sheet_add_aoa(ws, [[
      index + 1,
      survey ? new Date(survey.created_at).toLocaleDateString('pt-BR') : '',
      `${item.question_text} | Cliente: ${survey?.client_name} | Empresa: ${survey?.company} | Nota: ${normalized}/10`,
      origem,
      classificacao,
      getGravidade(item.rating),
      causaRaiz,
      contencao,
      oQueFazer,
      responsavel,
      prazoMaximo,
      riscosOportunidades,
      dias,
      realizadoEm,
      status,
      evidencia,
      responsavel,
      retornoCliente,
      verificacaoEficacia,
      statusFinal
    ]], { origin: `A${rowIndex}` });
    
    rowIndex++;
  });

  // Definir larguras das colunas
  ws['!cols'] = [
    { wch: 5 },   // Nº
    { wch: 12 },  // Data ocorrência
    { wch: 60 },  // Descrição
    { wch: 20 },  // Origem
    { wch: 18 },  // Classificação
    { wch: 15 },  // Gravidade
    { wch: 40 },  // Causa raiz
    { wch: 25 },  // Contenção
    { wch: 35 },  // O que fazer
    { wch: 20 },  // Responsável ação
    { wch: 15 },  // Prazo
    { wch: 15 },  // Riscos
    { wch: 8 },   // Dias
    { wch: 12 },  // Realizado em
    { wch: 12 },  // Status
    { wch: 35 },  // Evidência
    { wch: 20 },  // Responsável verificação
    { wch: 12 },  // Retorno cliente
    { wch: 15 },  // Verificação eficácia
    { wch: 12 }   // Status final
  ];

  // Mesclar células do cabeçalho
  if (!ws['!merges']) ws['!merges'] = [];
  
  // Linha 1: Título e código
  ws['!merges'].push(
    { s: { r: 0, c: 8 }, e: { r: 0, c: 22 } },  // REGISTRO DE OCORRÊNCIAS
    { s: { r: 0, c: 23 }, e: { r: 0, c: 23 } }  // FRSGQ 006
  );
  
  // Linha 2: Revisão
  ws['!merges'].push(
    { s: { r: 1, c: 23 }, e: { r: 1, c: 23 } }  // Rev. 02
  );
  
  // Linha 3-4: Cabeçalhos principais
  ws['!merges'].push(
    { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },   // Nº
    { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },   // Data
    { s: { r: 2, c: 2 }, e: { r: 3, c: 2 } },   // Descrição
    { s: { r: 2, c: 3 }, e: { r: 3, c: 3 } },   // Origem
    { s: { r: 2, c: 4 }, e: { r: 3, c: 4 } },   // Classificação
    { s: { r: 2, c: 5 }, e: { r: 3, c: 5 } },   // Gravidade
    { s: { r: 2, c: 6 }, e: { r: 3, c: 6 } },   // Causa raiz
    { s: { r: 2, c: 7 }, e: { r: 2, c: 10 } },  // Ação imediata (merge horizontal)
    { s: { r: 2, c: 11 }, e: { r: 3, c: 11 } }, // Riscos
    { s: { r: 2, c: 12 }, e: { r: 2, c: 14 } }, // Acompanhamento (merge horizontal)
    { s: { r: 2, c: 15 }, e: { r: 2, c: 19 } }  // Avaliação eficácia (merge horizontal)
  );

  // Aplicar estilos
  const headerStyle = {
    font: { bold: true, sz: 11, color: { rgb: "FFFFFF" } },
    fill: { fgColor: { rgb: "1F2937" } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: {
      top: { style: "thin", color: { rgb: "000000" } },
      bottom: { style: "thin", color: { rgb: "000000" } },
      left: { style: "thin", color: { rgb: "000000" } },
      right: { style: "thin", color: { rgb: "000000" } }
    }
  };

  const titleStyle = {
    font: { bold: true, sz: 14, color: { rgb: "000000" } },
    alignment: { horizontal: "center", vertical: "center" },
    border: {
      top: { style: "medium", color: { rgb: "000000" } },
      bottom: { style: "medium", color: { rgb: "000000" } },
      left: { style: "medium", color: { rgb: "000000" } },
      right: { style: "medium", color: { rgb: "000000" } }
    }
  };

  const dataStyle = {
    font: { sz: 10 },
    alignment: { vertical: "top", wrapText: true },
    border: {
      top: { style: "thin", color: { rgb: "CCCCCC" } },
      bottom: { style: "thin", color: { rgb: "CCCCCC" } },
      left: { style: "thin", color: { rgb: "CCCCCC" } },
      right: { style: "thin", color: { rgb: "CCCCCC" } }
    }
  };

  // Aplicar estilos nas células
  for (let C = 0; C <= 23; C++) {
    // Linha 1 - Título
    const cell1 = XLSX.utils.encode_cell({ r: 0, c: C });
    if (!ws[cell1]) ws[cell1] = { t: 's', v: '' };
    ws[cell1].s = titleStyle;
    
    // Linha 2 - Revisão  
    const cell2 = XLSX.utils.encode_cell({ r: 1, c: C });
    if (!ws[cell2]) ws[cell2] = { t: 's', v: '' };
    ws[cell2].s = titleStyle;
    
    // Linhas 3 e 4 - Cabeçalhos
    const cell3 = XLSX.utils.encode_cell({ r: 2, c: C });
    const cell4 = XLSX.utils.encode_cell({ r: 3, c: C });
    if (ws[cell3]) ws[cell3].s = headerStyle;
    if (ws[cell4]) ws[cell4].s = headerStyle;
  }

  // Aplicar estilos nos dados
  for (let R = 4; R < rowIndex; R++) {
    for (let C = 0; C <= 19; C++) {
      const cellAddr = XLSX.utils.encode_cell({ r: R, c: C });
      if (ws[cellAddr]) {
        ws[cellAddr].s = dataStyle;
        
        // Colorir coluna de gravidade
        if (C === 5 && ws[cellAddr].v) {
          const gravidade = ws[cellAddr].v.toString();
          if (gravidade === 'ALTA') {
            ws[cellAddr].s = {
              ...dataStyle,
              fill: { fgColor: { rgb: "FFCDD2" } },
              font: { ...dataStyle.font, color: { rgb: "C62828" }, bold: true }
            };
          } else if (gravidade === 'MÉDIA') {
            ws[cellAddr].s = {
              ...dataStyle,
              fill: { fgColor: { rgb: "FFF9C4" } },
              font: { ...dataStyle.font, color: { rgb: "F57F17" } }
            };
          } else {
            ws[cellAddr].s = {
              ...dataStyle,
              fill: { fgColor: { rgb: "C8E6C9" } },
              font: { ...dataStyle.font, color: { rgb: "2E7D32" } }
            };
          }
        }
        
        // Colorir coluna de status
        if (C === 14 && ws[cellAddr].v) {
          const status = ws[cellAddr].v.toString();
          if (status === 'CONCLUÍDO') {
            ws[cellAddr].s = {
              ...dataStyle,
              fill: { fgColor: { rgb: "C8E6C9" } },
              font: { ...dataStyle.font, color: { rgb: "2E7D32" }, bold: true }
            };
          } else {
            ws[cellAddr].s = {
              ...dataStyle,
              fill: { fgColor: { rgb: "FFCDD2" } },
              font: { ...dataStyle.font, color: { rgb: "C62828" }, bold: true }
            };
          }
        }
      }
    }
  }

  XLSX.utils.book_append_sheet(wb, ws, 'FRSGQ 006');

  const filterLabel = filter === 'all' ? 'Completo' : filter === 'critical' ? 'Criticos' : 'NaoCriticos';
  const fileName = `FRSGQ006_Registro_Ocorrencias_${filterLabel}_${new Date().toISOString().split('T')[0]}.xlsx`;
  
  XLSX.writeFile(wb, fileName);
  return true;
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

  try {
    const logoBase64 = await loadImageAsBase64(tecnisoLogo);
    doc.addImage(logoBase64, 'PNG', 14, 10, 40, 15);
  } catch (error) {
    console.error('Erro ao carregar logo:', error);
    doc.setFontSize(16);
    doc.setTextColor(220, 38, 38);
    doc.text('TECNOISO', 14, 20);
  }

  doc.setFontSize(20);
  doc.setTextColor(31, 41, 55);
  const filterTitle = filter === 'all' ? 'Relatório Completo' : 
                      filter === 'critical' ? 'Relatório - Itens Críticos (2.5 e 6)' : 
                      'Relatório - Itens Não Críticos (8 e 10)';
  doc.text(filterTitle, pageWidth / 2, 20, { align: 'center' });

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

  const criticalCount = filteredItems.filter(i => {
    const normalized = normalizeRating(i.rating);
    return normalized === 2.5 || normalized === 6;
  }).length;
  
  const resolvedCount = filteredItems.filter(i => {
    const normalized = normalizeRating(i.rating);
    return normalized >= 8 || i.resolved_at !== null;
  }).length;
  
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
  doc.text(`Críticos (2.5-6): ${criticalCount}`, 120, summaryY);
  doc.text(`Resolvidos: ${resolvedCount}`, 170, summaryY);
  doc.text(`Nota Média: ${avgScore}/10`, 220, summaryY);

  const tableData = filteredItems.map(item => {
    const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
    const normalized = normalizeRating(item.rating);
    const status = getStatus(item);
    
    const resolutionDate = normalized >= 8
      ? new Date(item.created_at).toLocaleDateString('pt-BR')
      : item.resolved_at 
      ? new Date(item.resolved_at).toLocaleDateString('pt-BR')
      : '-';
    
    return [
      survey ? new Date(survey.created_at).toLocaleDateString('pt-BR') : '-',
      survey?.client_name || '-',
      survey?.company || '-',
      item.question_text.length > 50 ? item.question_text.substring(0, 50) + '...' : item.question_text,
      normalized.toString(),
      getRatingLabel(item.rating),
      status,
      resolutionDate,
    ];
  });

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
      0: { cellWidth: 22 },
      1: { cellWidth: 35 },
      2: { cellWidth: 35 },
      3: { cellWidth: 60 },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 15, halign: 'center' },
      6: { cellWidth: 22, halign: 'center' },
      7: { cellWidth: 30 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 6) {
        const status = data.cell.raw as string;
        if (status === 'CONCLUÍDO') {
          data.cell.styles.fillColor = [200, 230, 201];
          data.cell.styles.textColor = [27, 94, 32];
        } else {
          data.cell.styles.fillColor = [255, 205, 210];
          data.cell.styles.textColor = [183, 28, 28];
        }
      }
      
      if (data.section === 'body' && data.column.index === 4) {
        const rating = parseFloat(data.cell.raw as string);
        if (rating <= 2.5) {
          data.cell.styles.fillColor = [255, 205, 210];
          data.cell.styles.textColor = [183, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        } else if (rating === 6) {
          data.cell.styles.fillColor = [255, 249, 196];
          data.cell.styles.textColor = [245, 127, 23];
        } else if (rating === 8) {
          data.cell.styles.fillColor = [200, 230, 201];
          data.cell.styles.textColor = [27, 94, 32];
        } else if (rating >= 10) {
          data.cell.styles.fillColor = [165, 214, 167];
          data.cell.styles.textColor = [27, 94, 32];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    didDrawPage: (data) => {
      const pageNumber = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(156, 163, 175);
      doc.text(
        `Página ${data.pageNumber} de ${pageNumber} - Tecnoiso Sistema de Qualidade - Escala 0-10`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
    },
  });

  const filterLabel = filter === 'all' ? 'Completo' : filter === 'critical' ? 'Criticos' : 'NaoCriticos';
  const fileName = `FRSGQ006_${filterLabel}_${new Date().toISOString().split('T')[0]}.pdf`;
  
  doc.save(fileName);
  return true;
};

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