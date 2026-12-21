// exportUtils.ts — Corrigido e unificado
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/* ===========================
   Tipagens
   =========================== */
export interface SurveyResponse {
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

export interface SurveyItem {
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

export type ExportFilter = "all" | "critical" | "non-critical";

/* ===========================
   Constantes de tema (Colorido Corporativo)
   =========================== */
const THEME = {
  primary: { argb: "FF1A3A5C" },       // Azul escuro corporativo
  accent: { argb: "FF2E7D32" },         // Verde sucesso
  secondary: { argb: "FF4CAF50" },      // Verde claro
  lightGray: { argb: "FFF5F5F5" },
  mediumGray: { argb: "FFE8E8E8" },
  white: { argb: "FFFFFFFF" },
  black: { argb: "FF333333" },
  green: { argb: "FF4CAF50" },
  greenDark: { argb: "FF2E7D32" },
  yellow: { argb: "FFFFC107" },
  orange: { argb: "FFFF9800" },
  red: { argb: "FFF44336" },
  blue: { argb: "FF2196F3" },
  blueDark: { argb: "FF1565C0" },
  purple: { argb: "FF9C27B0" },
  border: { style: "thin" as const, color: { argb: "FFE0E0E0" } },
  borderDark: { style: "medium" as const, color: { argb: "FF1A3A5C" } },
};

/* ===========================
   Helpers: Normalização e Rótulos
   =========================== */
export const normalizeRating = (rating: number): number => {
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

export const getRatingLabel = (rating: number): string => {
  const normalized = normalizeRating(rating);
  if (normalized <= 2.5) return "Ruim";
  if (normalized === 6) return "Regular";
  if (normalized === 8) return "Bom";
  if (normalized >= 10) return "Ótimo";
  return String(normalized);
};

export const getGravidade = (rating: number): string => {
  const normalized = normalizeRating(rating);
  if (normalized <= 2.5) return "ALTA";
  if (normalized === 6) return "MÉDIA";
  return "BAIXA";
};

export const getStatus = (item: SurveyItem): string => {
  if (isBinaryQuestion(item.question_text)) return "N/A";
  const normalized = normalizeRating(item.rating);
  if (normalized >= 8 || item.resolved_at) return "CONCLUÍDO";
  return "PENDENTE";
};

export const isBinaryQuestion = (questionText: string): boolean => {
  const q = questionText || "";
  return q.toLowerCase().includes("recomendaria") || q.toLowerCase().includes("satisfação geral");
};

export const doesItemNeedResolution = (item: Pick<SurveyItem, "question_text" | "rating">): boolean => {
  if (isBinaryQuestion(item.question_text)) return false;
  const rating = normalizeRating(item.rating);
  return rating === 2.5 || rating === 6;
};

export const getSurveyResolutionStatus = (
  items: Array<Pick<SurveyItem, "question_text" | "rating" | "resolved_at">>
): "critical" | "pending" | "resolved" => {
  const unresolvedItems = items.filter((item) => doesItemNeedResolution(item) && !item.resolved_at);
  if (unresolvedItems.some((item) => normalizeRating(item.rating) === 2.5)) return "critical";
  return unresolvedItems.length > 0 ? "pending" : "resolved";
};

export const formatDateInput = (value: string): string => {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("pt-BR");
};

const parseDateInput = (value: string, endOfDay = false): Date => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
};

/* ===========================
   Filtros e utilidades de período
   =========================== */
export const filterData = (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter,
  startDate?: string,
  endDate?: string
) => {
  let filteredSurveys = surveys;

  if (startDate || endDate) {
    filteredSurveys = surveys.filter((survey) => {
      const surveyDate = new Date(survey.created_at);
      const start = startDate ? parseDateInput(startDate) : new Date(0);
      const end = endDate ? parseDateInput(endDate, true) : new Date();
      return surveyDate >= start && surveyDate <= end;
    });
  }

  const surveyIds = new Set(filteredSurveys.map((s) => s.id));
  let filteredItems = items.filter((item) => surveyIds.has(item.survey_response_id));

  if (filter === "critical") {
    filteredItems = filteredItems.filter((item) => {
      const normalized = normalizeRating(item.rating);
      return !isBinaryQuestion(item.question_text) && normalized === 2.5;
    });
  } else if (filter === "non-critical") {
    filteredItems = filteredItems.filter((item) => {
      const normalized = normalizeRating(item.rating);
      return !isBinaryQuestion(item.question_text) && normalized !== 2.5;
    });
  }

  return { filteredSurveys, filteredItems };
};

/* ===========================
   Meta e geração de sequência
   =========================== */
export const META_SATISFACAO = 8.5;

export const generateSequenceNumber = (index: number, year: number): string => {
  const yearShort = year.toString().slice(-2);
  const sequence = String(index + 1).padStart(2, "0");
  return `${sequence}/${yearShort}`;
};

/* ===========================
   Geração de texto automática
   =========================== */
export const generateCauseAnalysis = (comment: string | null, questionText: string): string => {
  if (!comment) return "Cliente não informou detalhes específicos sobre a insatisfação. Necessário contato para entender melhor a situação.";
  return `Com base no feedback do cliente: "${comment.substring(0, 100)}${comment.length > 100 ? "..." : ""}" - Identificada necessidade de melhoria no processo.`;
};

export const generateCorrectiveAction = (resolutionNotes: string | null, comment: string | null): string => {
  if (resolutionNotes) {
    return `Ação implementada: ${resolutionNotes}`;
  }
  if (comment) {
    return `Implementar melhorias com base no feedback do cliente para evitar recorrência da situação reportada.`;
  }
  return "Definir plano de ação corretiva após análise detalhada.";
};

/* ===========================
   Estatísticas avançadas
   =========================== */
export const calculateAdvancedStats = (surveys: SurveyResponse[], items: SurveyItem[]) => {
  const ratingItems = items.filter((item) => !isBinaryQuestion(item.question_text));
  const binaryItems = items.filter((item) => isBinaryQuestion(item.question_text));

  const totalResponses = surveys.length;
  const totalItems = ratingItems.length;

  const avgScore = ratingItems.length > 0
    ? ratingItems.reduce((sum, item) => sum + normalizeRating(item.rating), 0) / ratingItems.length
    : 0;

  const distribution = { ruim: 0, regular: 0, bom: 0, otimo: 0 };
  ratingItems.forEach(item => {
    const normalized = normalizeRating(item.rating);
    if (normalized <= 2.5) distribution.ruim++;
    else if (normalized === 6) distribution.regular++;
    else if (normalized === 8) distribution.bom++;
    else if (normalized >= 10) distribution.otimo++;
  });

  const recommendCount = binaryItems.filter(item => normalizeRating(item.rating) === 10).length;
  const recommendRate = binaryItems.length > 0 ? (recommendCount / binaryItems.length) * 100 : 0;

  const areas: Record<string, { total: number; count: number; comments: string[] }> = {};
  ratingItems.forEach(item => {
    const areaMatch = item.question_text.match(/^(.*?)\s*-/);
    const area = areaMatch ? areaMatch[1].trim() : "Outros";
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

  const criticalItems = ratingItems.filter(item => {
    const normalized = normalizeRating(item.rating);
    return normalized === 2.5;
  });

  const itemsNeedingResolution = ratingItems.filter(doesItemNeedResolution);
  const resolvedItems = itemsNeedingResolution.filter(item => item.resolved_at).length;
  const resolutionRate = itemsNeedingResolution.length > 0
    ? (resolvedItems / itemsNeedingResolution.length) * 100
    : 100;

  return {
    totalResponses,
    totalItems,
    avgScore,
    distribution,
    recommendRate,
    areaStats,
    criticalCount: criticalItems.length,
    resolvedCount: resolvedItems,
    resolutionRate
  };
};

/* ===========================
   Helpers ExcelJS: células e estilos reutilizáveis
   =========================== */
type ExcelCell = ExcelJS.Cell;

const applyHeaderStyle = (cell: ExcelCell) => {
  cell.font = { name: "Calibri", size: 12, bold: true, color: THEME.white };
  cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
  cell.border = {
    top: THEME.border,
    left: THEME.border,
    bottom: THEME.border,
    right: THEME.border
  } as ExcelJS.Borders;
};

const applySubHeaderStyle = (cell: ExcelCell) => {
  cell.font = { name: "Calibri", size: 11, bold: true, color: THEME.white };
  cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.blueDark };
  cell.border = {
    top: THEME.border,
    left: THEME.border,
    bottom: THEME.border,
    right: THEME.border
  } as ExcelJS.Borders;
};

const applyDefaultCell = (cell: ExcelCell) => {
  cell.font = { name: "Calibri", size: 11, color: THEME.black };
  cell.alignment = { horizontal: "left", vertical: "top", wrapText: true };
  cell.border = {
    top: THEME.border,
    left: THEME.border,
    bottom: THEME.border,
    right: THEME.border
  } as ExcelJS.Borders;
};

const applyNumberCell = (cell: ExcelCell) => {
  applyDefaultCell(cell);
  cell.alignment = { horizontal: "center", vertical: "middle" };
};

/* ===========================
   Helper: Auto-fit col width
   =========================== */
const autofitColumns = (ws: ExcelJS.Worksheet, minWidth = 8, maxWidth = 60) => {
  ws.columns?.forEach((col) => {
    let maxLength = minWidth;
    col?.eachCell({ includeEmpty: true }, (cell) => {
      const value = cell.value;
      let text = "";
      if (value === null || value === undefined) text = "";
      else if (typeof value === "string") text = value;
      else if (typeof value === "number") text = String(value);
      else if (typeof value === "object" && "text" in (value as object)) text = (value as { text: string }).text || "";
      else text = String(value);

      const length = Math.min(maxWidth, Math.max(minWidth, text.toString().length + 2));
      if (length > maxLength) maxLength = length;
    });
    if (col) col.width = maxLength;
  });
};

/* ===========================
   Helper: cria workbook com propriedades
   =========================== */
export const createWorkbook = () => {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Tecnoiso - Sistema de Qualidade";
  wb.created = new Date();
  wb.modified = new Date();
  wb.title = "Relatório de Satisfação - Tecnoiso";
  return wb;
};

/* ===========================
   Helper: converter image path para base64 (usado no PDF)
   =========================== */
export const loadImageAsBase64 = (url: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } else {
        reject(new Error("Failed to get canvas context"));
      }
    };
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = url;
  });
};

/* =======================================================
   SHEET: ANÁLISE AVANÇADA
   ======================================================= */
const buildSheetAdvancedAnalysis = (
  wb: ExcelJS.Workbook,
  surveys: SurveyResponse[],
  items: SurveyItem[]
) => {
  const ws = wb.addWorksheet("Análise Avançada", {
    views: [{ state: "frozen", ySplit: 5 }],
  });

  ws.mergeCells("A1:F1");
  ws.getCell("A1").value = "TECNOISO — Análise Avançada das Pesquisas";
  ws.getCell("A1").font = { name: "Calibri", size: 16, bold: true, color: THEME.white };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
  ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
  ws.getRow(1).height = 24;

  ws.addRow([]);

  const nonBinaryItems = items.filter((i) => !isBinaryQuestion(i.question_text));
  const groupedByMonth: Record<string, number[]> = {};
  nonBinaryItems.forEach((item) => {
    const d = new Date(item.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!groupedByMonth[key]) groupedByMonth[key] = [];
    groupedByMonth[key].push(normalizeRating(item.rating));
  });

  const months = Object.entries(groupedByMonth).map(([period, arr]) => ({
    period,
    avg: arr.reduce((s, n) => s + n, 0) / arr.length,
    count: arr.length,
  }));

  ws.mergeCells("A3:F3");
  ws.getCell("A3").value = "📅 Evolução Mensal da Satisfação";
  applySubHeaderStyle(ws.getCell("A3"));

  const header = ["Período", "Nota Média", "Qtd Avaliações", "Abaixo meta?", "Tendência", "Situação"];
  const headerRow = ws.addRow(header);
  headerRow.eachCell((c) => applyHeaderStyle(c));

  months.forEach((m, index) => {
    const tendencia =
      index === 0 ? "-" : m.avg > months[index - 1].avg ? "↑ Melhorou" : m.avg < months[index - 1].avg ? "↓ Caiu" : "→ Igual";

    const isLow = m.avg < META_SATISFACAO;
    const row = ws.addRow([
      m.period,
      m.avg.toFixed(2),
      m.count,
      isLow ? "Sim" : "Não",
      tendencia,
      isLow ? "⚠ Atenção" : "✓ OK",
    ]);

    row.eachCell((cell, colNumber) => {
      if (colNumber === 2 || colNumber === 3) applyNumberCell(cell);
      else applyDefaultCell(cell);
    });

    const statusCell = row.getCell(6);
    if (isLow) {
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
      statusCell.font = { bold: true, color: THEME.white };
    } else {
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.green };
      statusCell.font = { bold: true, color: THEME.white };
    }
  });

  ws.addRow([]);

  const lastRowNum = ws.lastRow!.number;
  ws.mergeCells(`A${lastRowNum + 1}:F${lastRowNum + 1}`);
  ws.getCell(`A${lastRowNum + 1}`).value = "🏢 Desempenho por Área";
  applySubHeaderStyle(ws.getCell(`A${lastRowNum + 1}`));

  const stats = calculateAdvancedStats(surveys, items);
  const areaHeader = ["Área", "Nota Média", "Qtd", "Comentários", "Status", "Prioridade"];
  const areaHeaderRow = ws.addRow(areaHeader);
  areaHeaderRow.eachCell((c) => applyHeaderStyle(c));

  stats.areaStats.forEach((area) => {
    const priority =
      area.avg < 6 ? "🔴 Crítico" : area.avg < META_SATISFACAO ? "🟡 Atenção" : "🟢 OK";

    const row = ws.addRow([
      area.name,
      area.avg.toFixed(2),
      area.count,
      area.comments,
      area.avg >= META_SATISFACAO ? "✓ Boa" : area.avg >= 6 ? "⚠ Média" : "✗ Ruim",
      priority,
    ]);

    row.eachCell((cell, colNum) => {
      if (colNum === 2 || colNum === 3) applyNumberCell(cell);
      else applyDefaultCell(cell);

      if (colNum === 6) {
        if (priority.includes("Crítico")) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
          cell.font = { color: THEME.white, bold: true };
        } else if (priority.includes("Atenção")) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.yellow };
          cell.font = { color: THEME.black, bold: true };
        } else {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.green };
          cell.font = { color: THEME.white, bold: true };
        }
      }
    });
  });

  autofitColumns(ws);
};

/* =======================================================
   SHEET: RECOMENDAÇÕES (SIM / NÃO)
   ======================================================= */
const buildSheetBinary = (
  wb: ExcelJS.Workbook,
  items: SurveyItem[]
) => {
  const ws = wb.addWorksheet("Recomendações", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  ws.mergeCells("A1:E1");
  ws.getCell("A1").value = "TECNOISO — Perguntas Binárias (Sim / Não)";
  ws.getCell("A1").font = { size: 16, bold: true, color: THEME.white };
  ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 24;

  ws.addRow([]);

  const binItems = items.filter((i) => isBinaryQuestion(i.question_text));

  ws.mergeCells("A3:E3");
  ws.getCell("A3").value = "📊 Resumo Geral";
  applySubHeaderStyle(ws.getCell("A3"));

  const yesCount = binItems.filter((x) => normalizeRating(x.rating) === 10).length;
  const total = binItems.length;
  const yesPercent = total > 0 ? (yesCount / total) * 100 : 0;

  ws.addRow(["Total de respostas", total]);
  ws.addRow(["\"Sim\" (Nota 10)", yesCount]);
  ws.addRow(["Taxa de recomendação", `${yesPercent.toFixed(1)}%`]);
  ws.addRow([]);

  ws.lastRow!.eachCell((c) => applyDefaultCell(c));

  const detailRowNum = ws.lastRow!.number + 1;
  ws.mergeCells(`A${detailRowNum}:E${detailRowNum}`);
  ws.getCell(`A${detailRowNum}`).value = "📋 Detalhamento";
  applySubHeaderStyle(ws.getCell(`A${detailRowNum}`));

  const header = ["Data", "Pergunta", "Resposta", "Comentário", "ID Pesquisa"];
  const headerRow = ws.addRow(header);
  headerRow.eachCell((c) => applyHeaderStyle(c));

  binItems.forEach((item) => {
    const normalized = normalizeRating(item.rating);
    const response = normalized === 10 ? "SIM" : "NÃO";
    const row = ws.addRow([
      new Date(item.created_at).toLocaleDateString("pt-BR"),
      item.question_text,
      response,
      item.comment || "-",
      item.survey_response_id,
    ]);

    row.eachCell((cell, colNumber) => {
      applyDefaultCell(cell);
      if (colNumber === 3) {
        cell.font = { bold: true };

        if (response === "SIM") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.green };
          cell.font = { bold: true, color: THEME.white };
        } else {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
          cell.font = { bold: true, color: THEME.white };
        }
      }
    });
  });

  autofitColumns(ws);
};

/* =======================================================
   SHEET: DASHBOARD CORPORATIVO (Nova Visão Geral)
   ======================================================= */
const buildDashboardSheet = (
  wb: ExcelJS.Workbook,
  surveys: SurveyResponse[],
  items: SurveyItem[],
  stats: ReturnType<typeof calculateAdvancedStats>,
  startDate?: string,
  endDate?: string
) => {
  const ws = wb.addWorksheet("Dashboard", { views: [{ state: "frozen", ySplit: 4 }] });

  // Cores do tema dashboard
  const headerBg = THEME.primary;
  const kpiGreen = THEME.accent;
  const kpiBlue = THEME.blueDark;

  // ============ HEADER CORPORATIVO ============
  ws.mergeCells("A1:L1");
  const titleCell = ws.getCell("A1");
  titleCell.value = "DASHBOARD EXECUTIVO | ANÁLISE DE SATISFAÇÃO";
  titleCell.font = { name: "Calibri", size: 20, bold: true, color: THEME.white };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: headerBg };
  ws.getRow(1).height = 40;

  ws.mergeCells("A2:L2");
  const subtitleCell = ws.getCell("A2");
  const periodo = startDate && endDate
    ? `Período: ${formatDateInput(startDate)} a ${formatDateInput(endDate)}`
    : "Período: Todos os registros";
  subtitleCell.value = `${periodo} | Gerado em: ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}`;
  subtitleCell.font = { name: "Calibri", size: 11, color: { argb: "FF666666" } };
  subtitleCell.alignment = { horizontal: "center", vertical: "middle" };
  subtitleCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.lightGray };
  ws.getRow(2).height = 25;

  ws.addRow([]);
  ws.addRow([]);

  // ============ KPI CARDS (Linha 5) ============
  const kpiRow = 5;
  ws.getRow(kpiRow).height = 60;

  // KPI 1: Nota Média
  ws.mergeCells(`A${kpiRow}:C${kpiRow}`);
  const kpi1 = ws.getCell(`A${kpiRow}`);
  kpi1.value = { richText: [
    { text: "📊 NOTA MÉDIA\n", font: { size: 10, color: THEME.white } },
    { text: stats.avgScore.toFixed(1), font: { size: 28, bold: true, color: THEME.white } },
    { text: ` / 10`, font: { size: 12, color: THEME.white } }
  ]};
  kpi1.fill = { type: "pattern", pattern: "solid", fgColor: kpiGreen };
  kpi1.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi1.border = { top: THEME.borderDark, left: THEME.borderDark, bottom: THEME.borderDark, right: THEME.borderDark };

  // KPI 2: Total Pesquisas
  ws.mergeCells(`D${kpiRow}:F${kpiRow}`);
  const kpi2 = ws.getCell(`D${kpiRow}`);
  kpi2.value = { richText: [
    { text: "📋 PESQUISAS\n", font: { size: 10, color: THEME.white } },
    { text: stats.totalResponses.toString(), font: { size: 28, bold: true, color: THEME.white } }
  ]};
  kpi2.fill = { type: "pattern", pattern: "solid", fgColor: kpiBlue };
  kpi2.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi2.border = { top: THEME.borderDark, left: THEME.borderDark, bottom: THEME.borderDark, right: THEME.borderDark };

  // KPI 3: Taxa Recomendação
  ws.mergeCells(`G${kpiRow}:I${kpiRow}`);
  const kpi3 = ws.getCell(`G${kpiRow}`);
  kpi3.value = { richText: [
    { text: "⭐ RECOMENDAÇÃO\n", font: { size: 10, color: THEME.white } },
    { text: `${stats.recommendRate.toFixed(0)}%`, font: { size: 28, bold: true, color: THEME.white } }
  ]};
  kpi3.fill = { type: "pattern", pattern: "solid", fgColor: stats.recommendRate >= 80 ? kpiGreen : THEME.orange };
  kpi3.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi3.border = { top: THEME.borderDark, left: THEME.borderDark, bottom: THEME.borderDark, right: THEME.borderDark };

  // KPI 4: Resolução
  ws.mergeCells(`J${kpiRow}:L${kpiRow}`);
  const kpi4 = ws.getCell(`J${kpiRow}`);
  kpi4.value = { richText: [
    { text: "✅ RESOLUÇÃO\n", font: { size: 10, color: THEME.white } },
    { text: `${stats.resolutionRate.toFixed(0)}%`, font: { size: 28, bold: true, color: THEME.white } }
  ]};
  kpi4.fill = { type: "pattern", pattern: "solid", fgColor: stats.resolutionRate >= 90 ? kpiGreen : THEME.yellow };
  kpi4.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  kpi4.border = { top: THEME.borderDark, left: THEME.borderDark, bottom: THEME.borderDark, right: THEME.borderDark };

  ws.addRow([]);

  // ============ GRÁFICO DE DISTRIBUIÇÃO (Barras Horizontais) ============
  const chartStartRow = 7;
  ws.mergeCells(`A${chartStartRow}:F${chartStartRow}`);
  const chartTitle = ws.getCell(`A${chartStartRow}`);
  chartTitle.value = "📊 DISTRIBUIÇÃO DAS AVALIAÇÕES";
  chartTitle.font = { name: "Calibri", size: 14, bold: true, color: THEME.white };
  chartTitle.fill = { type: "pattern", pattern: "solid", fgColor: headerBg };
  chartTitle.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(chartStartRow).height = 28;

  const total = stats.distribution.otimo + stats.distribution.bom + stats.distribution.regular + stats.distribution.ruim;
  const pctOtimo = total > 0 ? (stats.distribution.otimo / total * 100) : 0;
  const pctBom = total > 0 ? (stats.distribution.bom / total * 100) : 0;
  const pctRegular = total > 0 ? (stats.distribution.regular / total * 100) : 0;
  const pctRuim = total > 0 ? (stats.distribution.ruim / total * 100) : 0;

  const createBar = (pct: number): string => {
    const blocks = Math.round(pct / 5);
    return "█".repeat(blocks) + "░".repeat(20 - blocks);
  };

  const distData = [
    { label: "ÓTIMO (10)", count: stats.distribution.otimo, pct: pctOtimo, color: THEME.green },
    { label: "BOM (8)", count: stats.distribution.bom, pct: pctBom, color: THEME.blue },
    { label: "REGULAR (6)", count: stats.distribution.regular, pct: pctRegular, color: THEME.yellow },
    { label: "RUIM (≤2.5)", count: stats.distribution.ruim, pct: pctRuim, color: THEME.red },
  ];

  distData.forEach((d, idx) => {
    const rowNum = chartStartRow + 1 + idx;
    ws.getRow(rowNum).height = 22;

    const labelCell = ws.getCell(`A${rowNum}`);
    labelCell.value = d.label;
    labelCell.font = { name: "Calibri", size: 11, bold: true };
    labelCell.alignment = { horizontal: "left", vertical: "middle" };

    ws.mergeCells(`B${rowNum}:E${rowNum}`);
    const barCell = ws.getCell(`B${rowNum}`);
    barCell.value = createBar(d.pct);
    barCell.font = { name: "Consolas", size: 12, color: d.color };
    barCell.alignment = { horizontal: "left", vertical: "middle" };

    const pctCell = ws.getCell(`F${rowNum}`);
    pctCell.value = `${d.pct.toFixed(1)}%`;
    pctCell.font = { name: "Calibri", size: 11, bold: true };
    pctCell.alignment = { horizontal: "right", vertical: "middle" };
  });

  // ============ ANÁLISE POR ÁREA (Lado direito) ============
  ws.mergeCells(`H${chartStartRow}:L${chartStartRow}`);
  const areaTitle = ws.getCell(`H${chartStartRow}`);
  areaTitle.value = "🏢 DESEMPENHO POR ÁREA";
  areaTitle.font = { name: "Calibri", size: 14, bold: true, color: THEME.white };
  areaTitle.fill = { type: "pattern", pattern: "solid", fgColor: headerBg };
  areaTitle.alignment = { horizontal: "center", vertical: "middle" };

  const areaHeaders = ["Área", "Nota", "Qtd", "Status"];
  const areaHeaderRow = chartStartRow + 1;
  ["H", "I", "J", "K"].forEach((col, idx) => {
    const cell = ws.getCell(`${col}${areaHeaderRow}`);
    cell.value = areaHeaders[idx];
    cell.font = { name: "Calibri", size: 10, bold: true, color: THEME.white };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5D6D7E" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });

  stats.areaStats.slice(0, 6).forEach((area, idx) => {
    const rowNum = areaHeaderRow + 1 + idx;
    const isEven = idx % 2 === 0;

    const nameCell = ws.getCell(`H${rowNum}`);
    nameCell.value = area.name.length > 20 ? area.name.substring(0, 18) + "..." : area.name;
    nameCell.font = { name: "Calibri", size: 10 };
    nameCell.fill = { type: "pattern", pattern: "solid", fgColor: isEven ? THEME.lightGray : THEME.white };

    const avgCell = ws.getCell(`I${rowNum}`);
    avgCell.value = area.avg.toFixed(1);
    avgCell.font = { name: "Calibri", size: 10, bold: true };
    avgCell.alignment = { horizontal: "center" };
    avgCell.fill = { type: "pattern", pattern: "solid", fgColor: isEven ? THEME.lightGray : THEME.white };

    const countCell = ws.getCell(`J${rowNum}`);
    countCell.value = area.count;
    countCell.font = { name: "Calibri", size: 10 };
    countCell.alignment = { horizontal: "center" };
    countCell.fill = { type: "pattern", pattern: "solid", fgColor: isEven ? THEME.lightGray : THEME.white };

    const statusCell = ws.getCell(`K${rowNum}`);
    if (area.avg >= META_SATISFACAO) {
      statusCell.value = "✓";
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.green };
      statusCell.font = { color: THEME.white, bold: true };
    } else if (area.avg >= 6) {
      statusCell.value = "⚠";
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.yellow };
      statusCell.font = { color: THEME.black, bold: true };
    } else {
      statusCell.value = "✗";
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.red };
      statusCell.font = { color: THEME.white, bold: true };
    }
    statusCell.alignment = { horizontal: "center", vertical: "middle" };
  });

  // ============ RESUMO NUMÉRICO ============
  const summaryRow = 14;
  ws.mergeCells(`A${summaryRow}:L${summaryRow}`);
  const summaryTitle = ws.getCell(`A${summaryRow}`);
  summaryTitle.value = "📈 RESUMO EXECUTIVO";
  summaryTitle.font = { name: "Calibri", size: 14, bold: true, color: THEME.white };
  summaryTitle.fill = { type: "pattern", pattern: "solid", fgColor: headerBg };
  summaryTitle.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(summaryRow).height = 28;

  const summaryData = [
    ["Total de Avaliações", stats.totalItems.toString(), "Itens Críticos", stats.criticalCount.toString()],
    ["Itens Resolvidos", stats.resolvedCount.toString(), "Taxa de Resolução", `${stats.resolutionRate.toFixed(1)}%`],
    ["Avaliações Ótimo", stats.distribution.otimo.toString(), "Avaliações Bom", stats.distribution.bom.toString()],
    ["Avaliações Regular", stats.distribution.regular.toString(), "Avaliações Ruim", stats.distribution.ruim.toString()],
  ];

  summaryData.forEach((row, idx) => {
    const rowNum = summaryRow + 1 + idx;
    const isEven = idx % 2 === 0;
    const bgColor = isEven ? THEME.lightGray : THEME.white;

    ws.getCell(`A${rowNum}`).value = row[0];
    ws.getCell(`A${rowNum}`).font = { bold: true };
    ws.getCell(`A${rowNum}`).fill = { type: "pattern", pattern: "solid", fgColor: bgColor };

    ws.getCell(`B${rowNum}`).value = row[1];
    ws.getCell(`B${rowNum}`).alignment = { horizontal: "center" };
    ws.getCell(`B${rowNum}`).fill = { type: "pattern", pattern: "solid", fgColor: bgColor };

    ws.getCell(`D${rowNum}`).value = row[2];
    ws.getCell(`D${rowNum}`).font = { bold: true };
    ws.getCell(`D${rowNum}`).fill = { type: "pattern", pattern: "solid", fgColor: bgColor };

    ws.getCell(`E${rowNum}`).value = row[3];
    ws.getCell(`E${rowNum}`).alignment = { horizontal: "center" };
    ws.getCell(`E${rowNum}`).fill = { type: "pattern", pattern: "solid", fgColor: bgColor };
  });

  // ============ LEGENDA E RODAPÉ ============
  const footerRow = 20;
  ws.mergeCells(`A${footerRow}:L${footerRow}`);
  const footerCell = ws.getCell(`A${footerRow}`);
  footerCell.value = "Meta de Satisfação: " + META_SATISFACAO.toFixed(1) + " | Sistema de Gestão da Qualidade | FRSGQ 006";
  footerCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF888888" } };
  footerCell.alignment = { horizontal: "center", vertical: "middle" };
  footerCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.mediumGray };

  // Ajustar colunas
  ws.columns = [
    { width: 16 }, { width: 8 }, { width: 8 }, { width: 16 }, { width: 10 }, { width: 10 },
    { width: 4 }, { width: 22 }, { width: 8 }, { width: 8 }, { width: 8 }, { width: 12 }
  ];
};

/* ===========================
   EXPORT TO EXCEL - Função principal
   =========================== */
export const exportToExcel = async (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter = "all",
  startDate?: string,
  endDate?: string
): Promise<boolean> => {
  try {
    const { filteredSurveys, filteredItems } = filterData(surveys, items, filter, startDate, endDate);
    const stats = calculateAdvancedStats(filteredSurveys, filteredItems);

    const wb = createWorkbook();

    // === SHEET 1: DASHBOARD CORPORATIVO (NOVA)
    buildDashboardSheet(wb, filteredSurveys, filteredItems, stats, startDate, endDate);

    // === SHEET 2: VISÃO GERAL (detalhada)
    const wsOverview = wb.addWorksheet("Visão Geral", { views: [{ state: "frozen", ySplit: 7 }] });

    wsOverview.mergeCells("A1:E1");
    const titleCell = wsOverview.getCell("A1");
    titleCell.value = "TECNOISO - RELATÓRIO DE SATISFAÇÃO DO CLIENTE";
    titleCell.font = { name: "Calibri", size: 16, bold: true, color: THEME.white };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
    titleCell.border = {
      top: THEME.border,
      left: THEME.border,
      bottom: THEME.border,
      right: THEME.border,
    } as ExcelJS.Borders;
    wsOverview.getRow(1).height = 26;

    wsOverview.mergeCells("A2:E2");
    const codeCell = wsOverview.getCell("A2");
    codeCell.value = "FRSGQ 006 | Rev. 02";
    applySubHeaderStyle(codeCell);

    wsOverview.mergeCells("A3:E3");
    wsOverview.getCell("A3").value = startDate && endDate
      ? `Período: ${formatDateInput(startDate)} a ${formatDateInput(endDate)}`
      : "Período: Todos os registros";
    applyDefaultCell(wsOverview.getCell("A3"));

    wsOverview.mergeCells("A4:E4");
    wsOverview.getCell("A4").value = `Gerado em: ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}`;
    applyDefaultCell(wsOverview.getCell("A4"));

    wsOverview.addRow([]);

    wsOverview.getRow(6).getCell(1).value = "📊 INDICADORES PRINCIPAIS";
    wsOverview.mergeCells("A6:E6");
    applySubHeaderStyle(wsOverview.getCell("A6"));

    const indicatorsHeader = ["Indicador", "Valor", "Meta", "Status"];
    wsOverview.addRow(indicatorsHeader);
    const headerRowIdx = wsOverview.lastRow!.number;
    wsOverview.getRow(headerRowIdx).eachCell((cell) => applyHeaderStyle(cell));

    const indicatorRows = [
      ["Nota Média Geral", stats.avgScore.toFixed(2), META_SATISFACAO.toFixed(1), stats.avgScore >= META_SATISFACAO ? "✓ Atingido" : "✗ Abaixo"],
      ["Taxa de Recomendação", `${stats.recommendRate.toFixed(1)}%`, "80%", stats.recommendRate >= 80 ? "✓ Atingido" : "✗ Abaixo"],
      ["Taxa de Resolução", `${stats.resolutionRate.toFixed(1)}%`, "90%", stats.resolutionRate >= 90 ? "✓ Atingido" : "✗ Abaixo"],
      ["Total de Pesquisas", stats.totalResponses.toString(), "-", "-"],
      ["Total de Avaliações", stats.totalItems.toString(), "-", "-"],
      ["Itens Críticos", stats.criticalCount.toString(), "0", stats.criticalCount === 0 ? "✓ Atingido" : "⚠ Atenção"],
      ["Itens Resolvidos", stats.resolvedCount.toString(), "-", "-"],
    ];

    indicatorRows.forEach((r) => {
      const rr = wsOverview.addRow(r);
      rr.eachCell((cell, colNumber) => {
        if (colNumber === 2) applyNumberCell(cell);
        else applyDefaultCell(cell);
      });
    });

    wsOverview.addRow([]);
    const areaTitleRow = wsOverview.addRow(["🏢 ANÁLISE POR ÁREA"]);
    wsOverview.mergeCells(`A${areaTitleRow.number}:E${areaTitleRow.number}`);
    applySubHeaderStyle(wsOverview.getCell(`A${areaTitleRow.number}`));

    const areaHeader = ["Área", "Nota Média", "Total Avaliações", "Comentários", "Status"];
    const areaHeaderRow = wsOverview.addRow(areaHeader);
    areaHeaderRow.eachCell((c) => applyHeaderStyle(c));

    stats.areaStats.forEach(area => {
      const row = wsOverview.addRow([
        area.name,
        area.avg.toFixed(2),
        area.count.toString(),
        area.comments.toString(),
        area.avg >= META_SATISFACAO ? "✓ Excelente" : area.avg >= 6 ? "⚠ Atenção" : "✗ Crítico"
      ]);
      row.eachCell((cell, colNumber) => {
        if (colNumber === 2) applyNumberCell(cell);
        else applyDefaultCell(cell);
      });

      const statusCell = row.getCell(5);
      if (area.avg >= META_SATISFACAO) {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.green };
        statusCell.font = { color: THEME.white };
      } else if (area.avg >= 6) {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.yellow };
        statusCell.font = { color: THEME.black };
      } else {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.red };
        statusCell.font = { color: THEME.white };
      }
    });

    wsOverview.columns = [
      { key: "a", width: 30 },
      { key: "b", width: 15 },
      { key: "c", width: 18 },
      { key: "d", width: 15 },
      { key: "e", width: 20 },
    ];
    autofitColumns(wsOverview);

    // === SHEET 2: PESQUISAS DETALHADAS
    const wsSurveys = wb.addWorksheet("Pesquisas", { views: [{ state: "frozen", ySplit: 4 }] });

    wsSurveys.mergeCells("A1:I1");
    wsSurveys.getCell("A1").value = "TECNOISO - DETALHAMENTO DAS PESQUISAS";
    applySubHeaderStyle(wsSurveys.getCell("A1"));
    wsSurveys.mergeCells("A2:I2");
    wsSurveys.getCell("A2").value = "FRSGQ 006 | Pesquisas de Satisfação";
    applyDefaultCell(wsSurveys.getCell("A2"));

    wsSurveys.addRow([]);

    const surveyHeaders = ['Nº', 'Data', 'Cliente', 'E-mail', 'Empresa', 'Nota Média', 'Status', 'Crítico?', 'Feedback Geral'];
    const surveyHeaderRow = wsSurveys.addRow(surveyHeaders);
    surveyHeaderRow.eachCell((c) => applyHeaderStyle(c));

    filteredSurveys.forEach((survey, index) => {
      const surveyItems = filteredItems.filter((item) => item.survey_response_id === survey.id);
      const surveyStatus = getSurveyResolutionStatus(surveyItems);
      const statusLabel = surveyStatus === "resolved" ? "RESOLVIDO" : surveyStatus === "critical" ? "PENDENTE (CRÍTICO)" : "PENDENTE";
      const critico = survey.has_critical_issues ? "SIM" : "NÃO";
      const r = wsSurveys.addRow([
        index + 1,
        new Date(survey.created_at).toLocaleDateString("pt-BR"),
        survey.client_name,
        survey.client_email,
        survey.company,
        survey.overall_score?.toFixed(2) || "0.00",
        statusLabel,
        critico,
        survey.general_feedback || "-"
      ]);
      r.eachCell((cell, colNumber) => {
        if (colNumber === 1 || colNumber === 6 || colNumber === 7) applyNumberCell(cell);
        else applyDefaultCell(cell);
      });

      const statusCell = r.getCell(7);
      if (statusLabel === "RESOLVIDO") {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.green };
        statusCell.font = { color: THEME.white };
      } else {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.yellow };
        statusCell.font = { color: THEME.black };
      }
    });

    wsSurveys.columns = [
      { width: 6 }, { width: 12 }, { width: 30 }, { width: 30 }, { width: 25 },
      { width: 12 }, { width: 12 }, { width: 10 }, { width: 50 }
    ];
    autofitColumns(wsSurveys);

    // === SHEET 3: FRSGQ 006 — REGISTRO DE OCORRÊNCIAS
    const ws = wb.addWorksheet("FRSGQ 006", { views: [{ state: "frozen", ySplit: 5 }] });

    ws.mergeCells("A1:J1");
    ws.getCell("A1").value = "TECNOISO";
    applySubHeaderStyle(ws.getCell("A1"));

    ws.mergeCells("K1:S1");
    ws.getCell("K1").value = "REGISTRO DE OCORRÊNCIAS - FRSGQ 006";
    applyHeaderStyle(ws.getCell("K1"));

    ws.mergeCells("A2:Q2");
    ws.getCell("A2").value = "Sistema de Gestão da Qualidade";
    applyDefaultCell(ws.getCell("A2"));

    // Referência FRSGQ 006 Rev. 02 no cabeçalho (colunas R-S, linhas 2-3)
    ws.mergeCells("R2:S3");
    const headerRefCell = ws.getCell("R2");
    headerRefCell.value = "FRSGQ 006\nRev. 02";
    headerRefCell.font = { name: "Calibri", size: 10, bold: true, color: THEME.black };
    headerRefCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headerRefCell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.white };
    headerRefCell.border = {
      top: THEME.borderDark,
      left: THEME.borderDark,
      bottom: THEME.borderDark,
      right: THEME.borderDark
    } as ExcelJS.Borders;

    ws.addRow([]);


    const frsgqHeaders = [
      'N°', 'DATA', 'DESCRIÇÃO DA NÃO CONFORMIDADE', 'ORIGEM', 'AÇÃO', 'ANÁLISE DAS CAUSAS',
      'CONTENÇÃO', 'O QUE FAZER (Ação causa raiz)?', 'RESPONSÁVEL PELA AÇÃO', 'PRAZO',
      'HÁ NECESSIDADE DE ATUALIZAÇÃO?', 'DIAS', 'REALIZADO EM', 'STATUS',
      'EVIDÊNCIA DE CONCLUSÃO', 'RESPONSÁVEL VERIFICAÇÃO', 'RETORNO AO CLIENTE?', 'VERIFICAÇÃO DA EFICÁCIA?', 'STATUS FINAL'
    ];
    const frsgqHeaderRow = ws.addRow(frsgqHeaders);
    frsgqHeaderRow.eachCell((c) => applyHeaderStyle(c));

    const criticalAndRegularItems = filteredItems.filter(doesItemNeedResolution);
    const sequenceByYear: Record<number, number> = {};

    criticalAndRegularItems.forEach((item) => {
      const survey = filteredSurveys.find(s => s.id === item.survey_response_id);
      const normalized = normalizeRating(item.rating);
      const isCritical = normalized === 2.5;
      const isRegular = normalized === 6;
      const isResolved = item.resolved_at !== null;

      const year = new Date(survey?.created_at || item.created_at).getFullYear();
      const yearSequence = sequenceByYear[year] || 0;
      const numero = generateSequenceNumber(yearSequence, year);
      sequenceByYear[year] = yearSequence + 1;
      const data = survey ? new Date(survey.created_at).toLocaleDateString("pt-BR") : "";
      const descricao = item.comment || "Cliente não informou comentário específico.";
      const origem = "Pesquisa de Satisfação de clientes";
      const acao = "Corretiva";
      const analiseCausas = generateCauseAnalysis(item.comment, item.question_text);
      const contencao = "Não há, tratado retroativo";
      const oQueFazer = generateCorrectiveAction(item.resolution_notes, item.comment);
      const responsavelAcao = "Eliane";
      let prazo = "";
      if (item.resolution_deadline) {
        prazo = new Date(item.resolution_deadline).toLocaleDateString("pt-BR");
      } else if (isCritical) {
        const prazoDate = new Date(item.created_at);
        prazoDate.setDate(prazoDate.getDate() + 3);
        prazo = prazoDate.toLocaleDateString("pt-BR");
      } else if (isRegular) {
        const prazoDate = new Date(item.created_at);
        prazoDate.setDate(prazoDate.getDate() + 15);
        prazo = prazoDate.toLocaleDateString("pt-BR");
      }
      const necessidadeAtualizacao = "Não há necessidade";
      const dias = "0";
      const realizadoEm = item.resolved_at ? new Date(item.resolved_at).toLocaleDateString("pt-BR") : "";
      const status = isResolved ? "CONCLUÍDO" : "PENDENTE";
      const evidencia = isResolved ? "Houve e-mail de retorno, assunto finalizado" : "";
      const responsavelVerificacao = "Eliane";
      const retornoCliente = (isCritical || isRegular) ? "Sim, via email" : "Não é necessário";
      const verificacaoEficacia = isResolved ? "Eficaz" : "Pendente";
      const statusFinal = isResolved ? "CONCLUÍDO" : "PENDENTE";

      const row = ws.addRow([
        numero, data, descricao, origem, acao, analiseCausas, contencao, oQueFazer, responsavelAcao, prazo,
        necessidadeAtualizacao, dias, realizadoEm, status, evidencia, responsavelVerificacao, retornoCliente, verificacaoEficacia, statusFinal
      ]);

      row.eachCell((cell, colNumber) => {
        if ([1, 12].includes(colNumber)) applyNumberCell(cell);
        else applyDefaultCell(cell);

        if (colNumber === 14) {
          if (status === "CONCLUÍDO") {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.green };
            cell.font = { color: THEME.white };
          } else {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: THEME.primary };
            cell.font = { color: THEME.white };
          }
        }
      });
    });

    ws.columns = [
      { width: 8 }, { width: 12 }, { width: 50 }, { width: 30 }, { width: 12 },
      { width: 50 }, { width: 25 }, { width: 50 }, { width: 18 }, { width: 12 },
      { width: 25 }, { width: 8 }, { width: 12 }, { width: 12 }, { width: 35 },
      { width: 18 }, { width: 15 }, { width: 15 }, { width: 12 }
    ];
    autofitColumns(ws);

    // === SHEET 4 e 5: Análise Avançada e Recomendações
    buildSheetAdvancedAnalysis(wb, filteredSurveys, filteredItems);
    buildSheetBinary(wb, filteredItems);

    // Finalizar
    const filterLabel = filter === "all" ? "Completo" : filter === "critical" ? "Criticos" : "NaoCriticos";
    const fileName = `FRSGQ 006 - Registro de Ocorrências${filterLabel}_${new Date().toISOString().split("T")[0]}.xlsx`;

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    saveAs(blob, fileName);

    return true;
  } catch (err) {
    console.error("Erro exportToExcel (ExcelJS):", err);
    return false;
  }
};

/* ===========================
   EXPORT TO PDF
   =========================== */
export const exportToPDF = async (
  surveys: SurveyResponse[],
  items: SurveyItem[],
  filter: ExportFilter = "all",
  startDate?: string,
  endDate?: string
): Promise<boolean> => {
  try {
    const { filteredSurveys, filteredItems } = filterData(surveys, items, filter, startDate, endDate);

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    // Title
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(16);
    doc.text("Relatório de Satisfação - Tecnoiso", 105, 20, { align: "center" });

    doc.setFontSize(11);
    doc.setFont("Helvetica", "normal");
    doc.text(`Gerado em: ${new Date().toLocaleDateString("pt-BR")} ${new Date().toLocaleTimeString("pt-BR")}`, 105, 28, { align: "center" });

    doc.setLineWidth(0.5);
    doc.line(10, 32, 200, 32);

    // Table: Surveys
    autoTable(doc, {
      startY: 38,
      head: [["ID", "Cliente", "Empresa", "Nota Média", "Status", "Data"]],
      body: filteredSurveys.map((s) => [
        s.id,
        s.client_name,
        s.company,
        s.overall_score?.toFixed(2),
        getSurveyResolutionStatus(filteredItems.filter((item) => item.survey_response_id === s.id)),
        new Date(s.created_at).toLocaleDateString("pt-BR"),
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [220, 38, 38], textColor: 255 },
    });

    // Table: Itens críticos
    autoTable(doc, {
      startY: (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
      head: [["Pergunta", "Rating", "Comentário", "Data"]],
      body: filteredItems
        .filter((i) => normalizeRating(i.rating) <= 6 && !isBinaryQuestion(i.question_text))
        .map((i) => [
          i.question_text,
          normalizeRating(i.rating),
          i.comment || "-",
          new Date(i.created_at).toLocaleDateString("pt-BR"),
        ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [220, 38, 38], textColor: 255 },
    });

    const out = doc.output("blob");
    saveAs(out, `TECNOISO_Relatorio_PDF_${new Date().toISOString().split("T")[0]}.pdf`);

    return true;
  } catch (err) {
    console.error("Erro PDF:", err);
    return false;
  }
};
