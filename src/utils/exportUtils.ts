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

// Verifica se é a pergunta de Sim/Não (binária)
const isBinaryQuestion = (questionText: string): boolean => {
  return questionText.toLowerCase().includes('recomendaria') || 
         questionText.toLowerCase().includes('satisfação geral');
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

// Meta de satisfação
const META_SATISFACAO = 8.5;

// Gera número sequencial no formato NN/AA
const generateSequenceNumber = (index: number, year: number): string => {
  const yearShort = year.toString().slice(-2);
  const sequence = String(index + 1).padStart(2, '0');
  return `${sequence}/${yearShort}`;
};

// Gera análise de causa baseada no comentário do cliente
const generateCauseAnalysis = (comment: string | null, questionText: string): string => {
  if (!comment) return 'Cliente não informou detalhes específicos sobre a insatisfação. Necessário contato para entender melhor a situação.';
  return `Com base no feedback do cliente: "${comment.substring(0, 100)}${comment.length > 100 ? '...' : ''}" - Identificada necessidade de melhoria no processo.`;
};

// Gera ação corretiva baseada na resposta/notas de resolução
const generateCorrectiveAction = (resolutionNotes: string | null, comment: string | null): string => {
  if (resolutionNotes) {
    return `Ação implementada: ${resolutionNotes}`;
  }
  if (comment) {
    return `Implementar melhorias com base no feedback do cliente para evitar recorrência da situação reportada.`;
  }
  return 'Definir plano de ação corretiva após análise detalhada.';
};

// Calcula estatísticas avançadas
const calculateAdvancedStats = (surveys: SurveyResponse[], items: SurveyItem[]) => {
  // Filtrar itens que não são binários para cálculos de média
  const ratingItems = items.filter(item => !isBinaryQuestion(item.question_text));
  const binaryItems = items.filter(item => isBinaryQuestion(item.question_text));
  
  const totalResponses = surveys.length;
  const totalItems = ratingItems.length;
  
  // Média geral (excluindo binários)
  const avgScore = ratingItems.length > 0 
    ? ratingItems.reduce((sum, item) => sum + normalizeRating(item.rating), 0) / ratingItems.length
    : 0;
  
  // Distribuição de notas
  const distribution = { ruim: 0, regular: 0, bom: 0, otimo: 0 };
  ratingItems.forEach(item => {
    const normalized = normalizeRating(item.rating);
    if (normalized <= 2.5) distribution.ruim++;
    else if (normalized === 6) distribution.regular++;
    else if (normalized === 8) distribution.bom++;
    else if (normalized >= 10) distribution.otimo++;
  });
  
  // Taxa de recomendação (pergunta binária)
  const recommendCount = binaryItems.filter(item => normalizeRating(item.rating) === 10).length;
  const recommendRate = binaryItems.length > 0 ? (recommendCount / binaryItems.length) * 100 : 0;
  
  // Análise por área
  const areas: Record<string, { total: number; count: number; comments: string[] }> = {};
  ratingItems.forEach(item => {
    const areaMatch = item.question_text.match(/^(.*?)\s*-/);
    const area = areaMatch ? areaMatch[1].trim() : 'Outros';
    
    if (!areas[area]) {
      areas[area] = { total: 0, count: 0, comments: [] };
    }
    areas[area].total += normalizeRating(item.rating);
    areas[area].count++;
    if (item.comment) areas[area].comments.push(item.comment);
  });
  
  const areaStats = Object.entries(areas).map(([name, data]) => ({
    name,
    avg: data.count > 0 ? data.total / data.count : 0,
    count: data.count,
    comments: data.comments.length
  })).sort((a, b) => b.avg - a.avg);
  
  // Itens críticos
  const criticalItems = ratingItems.filter(item => {
    const normalized = normalizeRating(item.rating);
    return normalized === 2.5 || normalized === 6;
  });
  
  // Taxa de resolução
  const resolvedCritical = criticalItems.filter(item => item.resolved_at).length;
  const resolutionRate = criticalItems.length > 0 ? (resolvedCritical / criticalItems.length) * 100 : 100;
  
  return {
    totalResponses,
    totalItems,
    avgScore,
    distribution,
    recommendRate,
    areaStats,
    criticalCount: criticalItems.length,
    resolvedCount: resolvedCritical,
    resolutionRate
  };
};

export const exportToExcel = (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter = 'all',
  startDate?: string,
  endDate?: string
) => {
  const { filteredSurveys, filteredItems } = filterData(surveys, items, filter, startDate, endDate);
  const stats = calculateAdvancedStats(filteredSurveys, filteredItems);

  const wb = XLSX.utils.book_new();
  
  // ============================================
  // ABA 1: VISÃO GERAL EXECUTIVA
  // ============================================
  const wsOverview = XLSX.utils.aoa_to_sheet([]);
  
  // Título principal
  XLSX.utils.sheet_add_aoa(wsOverview, [
    ['TECNOISO - RELATÓRIO DE SATISFAÇÃO DO CLIENTE'],
  ], { origin: 'A1' });
  
  XLSX.utils.sheet_add_aoa(wsOverview, [
    ['FRSGQ 006 | Rev. 02'],
  ], { origin: 'A2' });
  
  // Período
  const periodoText = startDate && endDate 
    ? `Período: ${new Date(startDate).toLocaleDateString('pt-BR')} a ${new Date(endDate).toLocaleDateString('pt-BR')}`
    : 'Período: Todos os registros';
  XLSX.utils.sheet_add_aoa(wsOverview, [
    [periodoText],
  ], { origin: 'A3' });
  
  XLSX.utils.sheet_add_aoa(wsOverview, [
    [`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`],
  ], { origin: 'A4' });
  
  // Linha em branco
  XLSX.utils.sheet_add_aoa(wsOverview, [['']], { origin: 'A5' });
  
  // INDICADORES PRINCIPAIS
  XLSX.utils.sheet_add_aoa(wsOverview, [
    ['📊 INDICADORES PRINCIPAIS'],
  ], { origin: 'A6' });
  
  XLSX.utils.sheet_add_aoa(wsOverview, [
    ['Indicador', 'Valor', 'Meta', 'Status'],
    ['Nota Média Geral', stats.avgScore.toFixed(2), META_SATISFACAO.toFixed(1), stats.avgScore >= META_SATISFACAO ? '✓ Atingido' : '✗ Abaixo'],
    ['Taxa de Recomendação', `${stats.recommendRate.toFixed(1)}%`, '80%', stats.recommendRate >= 80 ? '✓ Atingido' : '✗ Abaixo'],
    ['Taxa de Resolução', `${stats.resolutionRate.toFixed(1)}%`, '90%', stats.resolutionRate >= 90 ? '✓ Atingido' : '✗ Abaixo'],
    ['Total de Pesquisas', stats.totalResponses.toString(), '-', '-'],
    ['Total de Avaliações', stats.totalItems.toString(), '-', '-'],
    ['Itens Críticos', stats.criticalCount.toString(), '0', stats.criticalCount === 0 ? '✓ Atingido' : '⚠ Atenção'],
    ['Itens Resolvidos', stats.resolvedCount.toString(), '-', '-'],
  ], { origin: 'A7' });
  
  // DISTRIBUIÇÃO DE NOTAS
  XLSX.utils.sheet_add_aoa(wsOverview, [['']], { origin: 'A16' });
  XLSX.utils.sheet_add_aoa(wsOverview, [
    ['📈 DISTRIBUIÇÃO DE NOTAS (excluindo pergunta Sim/Não)'],
  ], { origin: 'A17' });
  
  XLSX.utils.sheet_add_aoa(wsOverview, [
    ['Classificação', 'Quantidade', 'Percentual', 'Cor'],
    ['Ótimo (10)', stats.distribution.otimo.toString(), `${stats.totalItems > 0 ? ((stats.distribution.otimo / stats.totalItems) * 100).toFixed(1) : 0}%`, '🟢'],
    ['Bom (8)', stats.distribution.bom.toString(), `${stats.totalItems > 0 ? ((stats.distribution.bom / stats.totalItems) * 100).toFixed(1) : 0}%`, '🟡'],
    ['Regular (6)', stats.distribution.regular.toString(), `${stats.totalItems > 0 ? ((stats.distribution.regular / stats.totalItems) * 100).toFixed(1) : 0}%`, '🟠'],
    ['Ruim (≤2.5)', stats.distribution.ruim.toString(), `${stats.totalItems > 0 ? ((stats.distribution.ruim / stats.totalItems) * 100).toFixed(1) : 0}%`, '🔴'],
  ], { origin: 'A18' });
  
  // ANÁLISE POR ÁREA
  XLSX.utils.sheet_add_aoa(wsOverview, [['']], { origin: 'A24' });
  XLSX.utils.sheet_add_aoa(wsOverview, [
    ['🏢 ANÁLISE POR ÁREA'],
  ], { origin: 'A25' });
  
  const areaHeaders = ['Área', 'Nota Média', 'Total Avaliações', 'Comentários', 'Status'];
  XLSX.utils.sheet_add_aoa(wsOverview, [areaHeaders], { origin: 'A26' });
  
  stats.areaStats.forEach((area, index) => {
    const status = area.avg >= META_SATISFACAO ? '✓ Excelente' : area.avg >= 6 ? '⚠ Atenção' : '✗ Crítico';
    XLSX.utils.sheet_add_aoa(wsOverview, [
      [area.name, area.avg.toFixed(2), area.count.toString(), area.comments.toString(), status]
    ], { origin: `A${27 + index}` });
  });
  
  // Configurar larguras
  wsOverview['!cols'] = [
    { wch: 25 }, { wch: 15 }, { wch: 18 }, { wch: 15 }, { wch: 15 }
  ];
  
  // Mesclar células do título
  if (!wsOverview['!merges']) wsOverview['!merges'] = [];
  wsOverview['!merges'].push(
    { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
    { s: { r: 5, c: 0 }, e: { r: 5, c: 4 } },
    { s: { r: 16, c: 0 }, e: { r: 16, c: 4 } },
    { s: { r: 24, c: 0 }, e: { r: 24, c: 4 } }
  );
  
  XLSX.utils.book_append_sheet(wb, wsOverview, 'Visão Geral');
  
  // ============================================
  // ABA 2: PESQUISAS DETALHADAS
  // ============================================
  const wsSurveys = XLSX.utils.aoa_to_sheet([]);
  
  XLSX.utils.sheet_add_aoa(wsSurveys, [
    ['TECNOISO - DETALHAMENTO DAS PESQUISAS'],
  ], { origin: 'A1' });
  
  XLSX.utils.sheet_add_aoa(wsSurveys, [
    ['FRSGQ 006 | Pesquisas de Satisfação'],
  ], { origin: 'A2' });
  
  XLSX.utils.sheet_add_aoa(wsSurveys, [['']], { origin: 'A3' });
  
  // Cabeçalhos
  XLSX.utils.sheet_add_aoa(wsSurveys, [[
    'Nº',
    'Data',
    'Cliente',
    'E-mail',
    'Empresa',
    'Nota Média',
    'Status',
    'Crítico?',
    'Feedback Geral'
  ]], { origin: 'A4' });
  
  // Dados das pesquisas
  filteredSurveys.forEach((survey, index) => {
    const statusLabel = survey.status === 'resolved' ? 'RESOLVIDO' : 'PENDENTE';
    const critico = survey.has_critical_issues ? 'SIM' : 'NÃO';
    
    XLSX.utils.sheet_add_aoa(wsSurveys, [[
      index + 1,
      new Date(survey.created_at).toLocaleDateString('pt-BR'),
      survey.client_name,
      survey.client_email,
      survey.company,
      survey.overall_score?.toFixed(2) || '0.00',
      statusLabel,
      critico,
      survey.general_feedback || '-'
    ]], { origin: `A${5 + index}` });
  });
  
  wsSurveys['!cols'] = [
    { wch: 5 }, { wch: 12 }, { wch: 25 }, { wch: 30 }, { wch: 25 },
    { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 50 }
  ];
  
  if (!wsSurveys['!merges']) wsSurveys['!merges'] = [];
  wsSurveys['!merges'].push(
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } }
  );
  
  XLSX.utils.book_append_sheet(wb, wsSurveys, 'Pesquisas');
  
  // ============================================
  // ABA 3: REGISTRO DE OCORRÊNCIAS (FRSGQ 006)
  // ============================================
  const ws = XLSX.utils.aoa_to_sheet([]);
  
  // Filtrar apenas itens críticos e regulares para o FRSGQ 006
  const criticalAndRegularItems = filteredItems.filter(item => {
    if (isBinaryQuestion(item.question_text)) return false;
    const normalized = normalizeRating(item.rating);
    return normalized <= 6; // Apenas Ruim (2.5) e Regular (6)
  });
  
  const currentYear = new Date().getFullYear();
  
  // LINHA 1: Título e Código do formulário
  XLSX.utils.sheet_add_aoa(ws, [
    ['TECNOISO', '', '', '', '', '', '', '', '', '', 'REGISTRO DE OCORRÊNCIAS - FRSGQ 006', '', '', '', '', '', '', '', '', '', '', '', 'Rev. 02']
  ], { origin: 'A1' });

  // LINHA 2: Subtítulo
  XLSX.utils.sheet_add_aoa(ws, [
    ['Sistema de Gestão da Qualidade', '', '', '', '', '', '', '', '', '', 'Análise de Não Conformidades e Tratativas', '', '', '', '', '', '', '', '', '', '', '', `Gerado: ${new Date().toLocaleDateString('pt-BR')}`]
  ], { origin: 'A2' });

  // LINHA 3: Linha em branco
  XLSX.utils.sheet_add_aoa(ws, [['']], { origin: 'A3' });

  // LINHA 4: Cabeçalhos principais conforme especificação
  XLSX.utils.sheet_add_aoa(ws, [[
    'N°',
    'DATA',
    'DESCRIÇÃO DA NÃO CONFORMIDADE',
    'ORIGEM',
    'AÇÃO',
    'ANÁLISE DAS CAUSAS',
    'CONTENÇÃO',
    'O QUE FAZER (Ação causa raiz)?',
    'RESPONSÁVEL PELA AÇÃO',
    'PRAZO',
    'HÁ NECESSIDADE DE ATUALIZAÇÃO DA PLANILHA DE RISCOS E OPORTUNIDADES?',
    'DIAS',
    'REALIZADO EM',
    'STATUS',
    'EVIDÊNCIA DE CONCLUSÃO/VERIFICAÇÃO',
    'RESPONSÁVEL PELA VERIFICAÇÃO DE EFICÁCIA',
    'RETORNO AO CLIENTE?',
    'VERIFICAÇÃO DA EFICÁCIA?',
    'STATUS FINAL'
  ]], { origin: 'A4' });

  // DADOS: A partir da linha 5
  let rowIndex = 5;
  
  criticalAndRegularItems.forEach((item, index) => {
    const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
    const normalized = normalizeRating(item.rating);
    const isCritical = normalized <= 2.5;
    const isRegular = normalized === 6;
    const isResolved = item.resolved_at !== null;
    
    // N° - Número sequencial + ano (ex: 01/25)
    const numero = generateSequenceNumber(index, currentYear);
    
    // DATA
    const data = survey ? new Date(survey.created_at).toLocaleDateString('pt-BR') : '';
    
    // DESCRIÇÃO DA NÃO CONFORMIDADE - comentário do cliente
    const descricao = item.comment || 'Cliente não informou comentário específico.';
    
    // ORIGEM - sempre "Pesquisa de Satisfação de clientes"
    const origem = 'Pesquisa de Satisfação de clientes';
    
    // AÇÃO - sempre "Corretiva"
    const acao = 'Corretiva';
    
    // ANÁLISE DAS CAUSAS - com base no comentário do cliente
    const analiseCausas = generateCauseAnalysis(item.comment, item.question_text);
    
    // CONTENÇÃO - sempre "Não há, tratado retroativo"
    const contencao = 'Não há, tratado retroativo';
    
    // O QUE FAZER (Ação causa raiz)? - com base na resposta dada ao cliente
    const oQueFazer = generateCorrectiveAction(item.resolution_notes, item.comment);
    
    // RESPONSÁVEL PELA AÇÃO - sempre Eliane
    const responsavelAcao = 'Eliane';
    
    // PRAZO - Ruim = 3 dias, Regular = 15 dias
    let prazo = '';
    if (item.resolution_deadline) {
      prazo = new Date(item.resolution_deadline).toLocaleDateString('pt-BR');
    } else if (isCritical) {
      const prazoDate = new Date(item.created_at);
      prazoDate.setDate(prazoDate.getDate() + 3);
      prazo = prazoDate.toLocaleDateString('pt-BR');
    } else if (isRegular) {
      const prazoDate = new Date(item.created_at);
      prazoDate.setDate(prazoDate.getDate() + 15);
      prazo = prazoDate.toLocaleDateString('pt-BR');
    }
    
    // HÁ NECESSIDADE DE ATUALIZAÇÃO... - sempre "Não há necessidade"
    const necessidadeAtualizacao = 'Não há necessidade';
    
    // DIAS - sempre 0
    const dias = '0';
    
    // REALIZADO EM - dia da resolução (quando enviamos o email)
    const realizadoEm = item.resolved_at 
      ? new Date(item.resolved_at).toLocaleDateString('pt-BR') 
      : '';
    
    // STATUS - depende se já foi resolvido ou não
    const status = isResolved ? 'CONCLUÍDO' : 'PENDENTE';
    
    // EVIDÊNCIA DE CONCLUSÃO/VERIFICAÇÃO - sempre "Houve e-mail de retorno, assunto finalizado"
    const evidencia = isResolved ? 'Houve e-mail de retorno, assunto finalizado' : '';
    
    // RESPONSÁVEL PELA VERIFICAÇÃO DE EFICÁCIA - Eliane
    const responsavelVerificacao = 'Eliane';
    
    // RETORNO AO CLIENTE? - para regulares e críticos: "Sim, via email", demais: não é necessário
    const retornoCliente = (isCritical || isRegular) ? 'Sim, via email' : 'Não é necessário';
    
    // VERIFICAÇÃO DA EFICÁCIA? - Eficaz
    const verificacaoEficacia = isResolved ? 'Eficaz' : 'Pendente';
    
    // STATUS FINAL - de acordo com o status atual
    const statusFinal = isResolved ? 'CONCLUÍDO' : 'PENDENTE';

    XLSX.utils.sheet_add_aoa(ws, [[
      numero,
      data,
      descricao,
      origem,
      acao,
      analiseCausas,
      contencao,
      oQueFazer,
      responsavelAcao,
      prazo,
      necessidadeAtualizacao,
      dias,
      realizadoEm,
      status,
      evidencia,
      responsavelVerificacao,
      retornoCliente,
      verificacaoEficacia,
      statusFinal
    ]], { origin: `A${rowIndex}` });
    
    rowIndex++;
  });

  // Adicionar seção de análise no final (conforme imagem de referência)
  const analysisStartRow = rowIndex + 2;
  
  // Contagem por requisitos
  const requisitosStats = {
    muitoSatisfeito: filteredItems.filter(item => !isBinaryQuestion(item.question_text) && normalizeRating(item.rating) >= 10).length,
    satisfeito: filteredItems.filter(item => !isBinaryQuestion(item.question_text) && normalizeRating(item.rating) === 8).length,
    insatisfeito: filteredItems.filter(item => !isBinaryQuestion(item.question_text) && normalizeRating(item.rating) === 6).length,
    muitoInsatisfeito: filteredItems.filter(item => !isBinaryQuestion(item.question_text) && normalizeRating(item.rating) <= 2.5).length,
  };
  const totalRequisitos = requisitosStats.muitoSatisfeito + requisitosStats.satisfeito + requisitosStats.insatisfeito + requisitosStats.muitoInsatisfeito;
  const taxaSatisfacao = totalRequisitos > 0 
    ? ((requisitosStats.muitoSatisfeito + requisitosStats.satisfeito) / totalRequisitos * 100).toFixed(1)
    : '0.0';

  XLSX.utils.sheet_add_aoa(ws, [
    ['Ano', '', 'Requisitos', '', 'Requisitos', '', 'Totais', '', '', '', 'Responsável:', 'Eliane'],
  ], { origin: `A${analysisStartRow}` });

  XLSX.utils.sheet_add_aoa(ws, [
    [currentYear, '', 'Muito Satisfeito', '', 'Muito Satisfeito', '', requisitosStats.muitoSatisfeito + requisitosStats.satisfeito, '', '', '', 'Data de atualização:', new Date().toLocaleDateString('pt-BR')],
    [currentYear, '', 'Satisfeito', '', 'Satisfeito', '', '', '', '', '', '', ''],
    [currentYear, '', 'Insatisfeito', '', 'Insatisfeito', '', '', '', '', '', '', ''],
    [currentYear, '', 'Muito Insatisfeito', '', 'Muito Insatisfeito', '', requisitosStats.insatisfeito + requisitosStats.muitoInsatisfeito, '', '', '', '', ''],
    [currentYear, '', 'Não Aplicável', '', 'Não Aplicável', '', '', '', '', '', '', ''],
    [currentYear + 1, '', 'Muito Satisfeito', '', 'Total Respostas', '', `${taxaSatisfacao}%`, '', '', '', '', ''],
  ], { origin: `A${analysisStartRow + 1}` });

  // Definir larguras das colunas
  ws['!cols'] = [
    { wch: 8 },   // N°
    { wch: 12 },  // Data
    { wch: 50 },  // Descrição da Não Conformidade
    { wch: 30 },  // Origem
    { wch: 12 },  // Ação
    { wch: 50 },  // Análise das Causas
    { wch: 25 },  // Contenção
    { wch: 50 },  // O que fazer
    { wch: 18 },  // Responsável Ação
    { wch: 12 },  // Prazo
    { wch: 25 },  // Necessidade atualização
    { wch: 8 },   // Dias
    { wch: 12 },  // Realizado em
    { wch: 12 },  // Status
    { wch: 35 },  // Evidência
    { wch: 18 },  // Responsável Verificação
    { wch: 15 },  // Retorno ao Cliente
    { wch: 15 },  // Verificação Eficácia
    { wch: 12 }   // Status Final
  ];

  // Mesclar células do cabeçalho
  if (!ws['!merges']) ws['!merges'] = [];
  ws['!merges'].push(
    { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } },
    { s: { r: 0, c: 10 }, e: { r: 0, c: 21 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } },
    { s: { r: 1, c: 10 }, e: { r: 1, c: 21 } }
  );

  XLSX.utils.book_append_sheet(wb, ws, 'FRSGQ 006');

  // ============================================
  // ABA 4: ANÁLISE AVANÇADA
  // ============================================
  const wsAnalysis = XLSX.utils.aoa_to_sheet([]);
  
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['TECNOISO - ANÁLISE AVANÇADA DE SATISFAÇÃO'],
  ], { origin: 'A1' });
  
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['Inteligência de Dados para Melhoria Contínua'],
  ], { origin: 'A2' });
  
  XLSX.utils.sheet_add_aoa(wsAnalysis, [['']], { origin: 'A3' });
  
  // ANÁLISE DE TENDÊNCIAS
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['📊 ANÁLISE DE TENDÊNCIAS POR PERÍODO'],
  ], { origin: 'A4' });
  
  // Agrupar por mês
  const monthlyStats: Record<string, { total: number; count: number; critical: number }> = {};
  filteredSurveys.forEach(survey => {
    const date = new Date(survey.created_at);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    
    if (!monthlyStats[monthKey]) {
      monthlyStats[monthKey] = { total: 0, count: 0, critical: 0 };
    }
    monthlyStats[monthKey].total += survey.overall_score || 0;
    monthlyStats[monthKey].count++;
    if (survey.has_critical_issues) monthlyStats[monthKey].critical++;
  });
  
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['Mês/Ano', 'Pesquisas', 'Nota Média', 'Críticos', 'Tendência']
  ], { origin: 'A5' });
  
  const sortedMonths = Object.keys(monthlyStats).sort();
  let prevAvg = 0;
  sortedMonths.forEach((month, index) => {
    const data = monthlyStats[month];
    const avg = data.count > 0 ? data.total / data.count : 0;
    const trend = index === 0 ? '-' : avg > prevAvg ? '↑ Melhora' : avg < prevAvg ? '↓ Piora' : '→ Estável';
    prevAvg = avg;
    
    const [year, monthNum] = month.split('-');
    const monthName = new Date(parseInt(year), parseInt(monthNum) - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    
    XLSX.utils.sheet_add_aoa(wsAnalysis, [
      [monthName.charAt(0).toUpperCase() + monthName.slice(1), data.count.toString(), avg.toFixed(2), data.critical.toString(), trend]
    ], { origin: `A${6 + index}` });
  });
  
  const analysisRowStart = 7 + sortedMonths.length;
  
  // TOP CLIENTES
  XLSX.utils.sheet_add_aoa(wsAnalysis, [['']], { origin: `A${analysisRowStart}` });
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['👥 TOP CLIENTES POR VOLUME DE PESQUISAS'],
  ], { origin: `A${analysisRowStart + 1}` });
  
  const clientStats: Record<string, { count: number; totalScore: number; company: string }> = {};
  filteredSurveys.forEach(survey => {
    const key = survey.client_email;
    if (!clientStats[key]) {
      clientStats[key] = { count: 0, totalScore: 0, company: survey.company };
    }
    clientStats[key].count++;
    clientStats[key].totalScore += survey.overall_score || 0;
  });
  
  const topClients = Object.entries(clientStats)
    .map(([email, data]) => ({
      email,
      company: data.company,
      count: data.count,
      avg: data.count > 0 ? data.totalScore / data.count : 0
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['E-mail', 'Empresa', 'Pesquisas', 'Nota Média']
  ], { origin: `A${analysisRowStart + 2}` });
  
  topClients.forEach((client, index) => {
    XLSX.utils.sheet_add_aoa(wsAnalysis, [
      [client.email, client.company, client.count.toString(), client.avg.toFixed(2)]
    ], { origin: `A${analysisRowStart + 3 + index}` });
  });
  
  // PONTOS DE ATENÇÃO
  const attentionRow = analysisRowStart + 4 + topClients.length;
  XLSX.utils.sheet_add_aoa(wsAnalysis, [['']], { origin: `A${attentionRow}` });
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['⚠️ PONTOS DE ATENÇÃO PRIORITÁRIOS'],
  ], { origin: `A${attentionRow + 1}` });
  
  const nonBinaryItemsForAnalysis = filteredItems.filter(item => !isBinaryQuestion(item.question_text));
  const criticalByArea: Record<string, number> = {};
  nonBinaryItemsForAnalysis.filter(item => normalizeRating(item.rating) <= 6).forEach(item => {
    const areaMatch = item.question_text.match(/^(.*?)\s*-/);
    const area = areaMatch ? areaMatch[1].trim() : 'Outros';
    criticalByArea[area] = (criticalByArea[area] || 0) + 1;
  });
  
  XLSX.utils.sheet_add_aoa(wsAnalysis, [
    ['Área', 'Ocorrências Críticas', 'Prioridade']
  ], { origin: `A${attentionRow + 2}` });
  
  Object.entries(criticalByArea)
    .sort(([, a], [, b]) => b - a)
    .forEach(([area, count], index) => {
      const priority = count >= 5 ? '🔴 ALTA' : count >= 3 ? '🟡 MÉDIA' : '🟢 BAIXA';
      XLSX.utils.sheet_add_aoa(wsAnalysis, [
        [area, count.toString(), priority]
      ], { origin: `A${attentionRow + 3 + index}` });
    });
  
  wsAnalysis['!cols'] = [
    { wch: 35 }, { wch: 25 }, { wch: 15 }, { wch: 15 }, { wch: 15 }
  ];
  
  if (!wsAnalysis['!merges']) wsAnalysis['!merges'] = [];
  wsAnalysis['!merges'].push(
    { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 4 } }
  );
  
  XLSX.utils.book_append_sheet(wb, wsAnalysis, 'Análise Avançada');

  // ============================================
  // ABA 5: RECOMENDAÇÕES (Pergunta Sim/Não)
  // ============================================
  const binaryItems = filteredItems.filter(item => isBinaryQuestion(item.question_text));
  
  if (binaryItems.length > 0) {
    const wsRecommend = XLSX.utils.aoa_to_sheet([]);
    
    XLSX.utils.sheet_add_aoa(wsRecommend, [
      ['TECNOISO - ANÁLISE DE RECOMENDAÇÕES'],
    ], { origin: 'A1' });
    
    XLSX.utils.sheet_add_aoa(wsRecommend, [
      ['Pergunta: "Você recomendaria a Tecnoiso?" (Não afeta a média geral)'],
    ], { origin: 'A2' });
    
    XLSX.utils.sheet_add_aoa(wsRecommend, [['']], { origin: 'A3' });
    
    const yesCount = binaryItems.filter(item => normalizeRating(item.rating) === 10).length;
    const noCount = binaryItems.filter(item => normalizeRating(item.rating) !== 10).length;
    
    XLSX.utils.sheet_add_aoa(wsRecommend, [
      ['📊 RESUMO DE RECOMENDAÇÕES'],
    ], { origin: 'A4' });
    
    XLSX.utils.sheet_add_aoa(wsRecommend, [
      ['Resposta', 'Quantidade', 'Percentual'],
      ['SIM - Recomendaria', yesCount.toString(), `${binaryItems.length > 0 ? ((yesCount / binaryItems.length) * 100).toFixed(1) : 0}%`],
      ['NÃO - Não Recomendaria', noCount.toString(), `${binaryItems.length > 0 ? ((noCount / binaryItems.length) * 100).toFixed(1) : 0}%`],
      ['TOTAL', binaryItems.length.toString(), '100%'],
    ], { origin: 'A5' });
    
    XLSX.utils.sheet_add_aoa(wsRecommend, [['']], { origin: 'A10' });
    XLSX.utils.sheet_add_aoa(wsRecommend, [
      ['📋 DETALHAMENTO DAS RESPOSTAS'],
    ], { origin: 'A11' });
    
    XLSX.utils.sheet_add_aoa(wsRecommend, [
      ['Data', 'Cliente', 'Empresa', 'Resposta', 'Observações']
    ], { origin: 'A12' });
    
    binaryItems.forEach((item, index) => {
      const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
      const answer = normalizeRating(item.rating) === 10 ? 'SIM' : 'NÃO';
      
      XLSX.utils.sheet_add_aoa(wsRecommend, [[
        survey ? new Date(survey.created_at).toLocaleDateString('pt-BR') : '-',
        survey?.client_name || '-',
        survey?.company || '-',
        answer,
        item.comment || '-'
      ]], { origin: `A${13 + index}` });
    });
    
    wsRecommend['!cols'] = [
      { wch: 12 }, { wch: 25 }, { wch: 25 }, { wch: 12 }, { wch: 50 }
    ];
    
    if (!wsRecommend['!merges']) wsRecommend['!merges'] = [];
    wsRecommend['!merges'].push(
      { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
      { s: { r: 3, c: 0 }, e: { r: 3, c: 4 } },
      { s: { r: 10, c: 0 }, e: { r: 10, c: 4 } }
    );
    
    XLSX.utils.book_append_sheet(wb, wsRecommend, 'Recomendações');
  }

  const filterLabel = filter === 'all' ? 'Completo' : filter === 'critical' ? 'Criticos' : 'NaoCriticos';
  const fileName = `TECNOISO_Relatorio_Satisfacao_${filterLabel}_${new Date().toISOString().split('T')[0]}.xlsx`;
  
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
  const stats = calculateAdvancedStats(filteredSurveys, filteredItems);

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
  const filterTitle = filter === 'all' ? 'Relatório Completo de Satisfação' : 
                      filter === 'critical' ? 'Relatório - Itens Críticos' : 
                      'Relatório - Itens Não Críticos';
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

  // Caixa de indicadores
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 38, pageWidth - 28, 22, 3, 3, 'F');
  
  doc.setFontSize(9);
  doc.setTextColor(31, 41, 55);
  const summaryY = 46;
  const summaryY2 = 54;
  
  doc.text(`Pesquisas: ${stats.totalResponses}`, 20, summaryY);
  doc.text(`Avaliações: ${stats.totalItems}`, 65, summaryY);
  doc.text(`Nota Média: ${stats.avgScore.toFixed(2)}/10`, 110, summaryY);
  doc.text(`Taxa Recomendação: ${stats.recommendRate.toFixed(1)}%`, 165, summaryY);
  doc.text(`Críticos: ${stats.criticalCount}`, 230, summaryY);
  
  doc.text(`Ótimo: ${stats.distribution.otimo}`, 20, summaryY2);
  doc.text(`Bom: ${stats.distribution.bom}`, 65, summaryY2);
  doc.text(`Regular: ${stats.distribution.regular}`, 110, summaryY2);
  doc.text(`Ruim: ${stats.distribution.ruim}`, 165, summaryY2);
  doc.text(`Resolvidos: ${stats.resolvedCount}`, 230, summaryY2);

  // Filtrar apenas itens que não são binários para a tabela
  const nonBinaryItems = filteredItems.filter(item => !isBinaryQuestion(item.question_text));

  const tableData = nonBinaryItems.map(item => {
    const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
    const normalized = normalizeRating(item.rating);
    const status = getStatus(item);
    
    const resolutionDate = normalized >= 8
      ? '-'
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
    startY: 65,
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
        `Página ${data.pageNumber} de ${pageNumber} - Tecnoiso Sistema de Qualidade - *Nota média exclui pergunta Sim/Não`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
    },
  });

  const filterLabel = filter === 'all' ? 'Completo' : filter === 'critical' ? 'Criticos' : 'NaoCriticos';
  const fileName = `TECNOISO_Satisfacao_${filterLabel}_${new Date().toISOString().split('T')[0]}.pdf`;
  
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
