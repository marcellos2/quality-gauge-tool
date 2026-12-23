import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { 
  LogOut, AlertCircle, Clock, CheckCircle2, BarChart3, Home, FileText, 
  Settings, ArrowLeft, Menu, X, TrendingUp, Download, Calendar, User, 
  FileDown, Search, Filter, Trash2, Users, Target,
  PieChart as PieChartIcon, Activity, AlertTriangle, Eye, FolderOpen, Printer,
  Bell, ChevronDown, Lightbulb, CircleCheck, Building2, Mail, Star, LayoutGrid,
  Package, BookOpen, Link2, Info, Headphones
} from "lucide-react";
import { 
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area
} from 'recharts';
import {
  doesItemNeedResolution,
  exportToExcel,
  exportToPDF,
  formatDateInput,
  getSurveyResolutionStatus,
  isBinaryQuestion,
  normalizeRating,
  type ExportFilter,
} from "@/utils/exportUtils";
import jsPDF from 'jspdf';
import tecnoIsoLogo from '@/assets/tecnoiso-logo.png';

// Importar a fonte Amiri (suporte UTF-8 completo)
import amiriRegular from '@/assets/fonts/amiri-regular.ttf';
import amiriBold from '@/assets/fonts/amiri-bold.ttf';
import amiriItalic from '@/assets/fonts/amiri-italic.ttf';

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

// Cores Tecnoiso
const COLORS = {
  red: '#e53935',
  redLight: '#ef5350',
  redDark: '#c62828',
  black: '#1a1a1a',
  gray: '#666666',
  lightGray: '#f5f5f5',
  green: '#4caf50',
  greenLight: '#66bb6a',
  greenDark: '#388e3c',
  yellow: '#ff9800',
  yellowLight: '#ffb74d',
  blue: '#2196f3',
  blueLight: '#64b5f6',
  purple: '#9c27b0',
  white: '#ffffff'
};

const CHART_COLORS = [COLORS.red, COLORS.black, COLORS.green, COLORS.yellow];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/95 backdrop-blur-sm border border-gray-200 rounded-xl shadow-xl p-4 min-w-[160px]">
        <p className="font-bold text-gray-900 text-sm border-b pb-2 mb-2">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={index} className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-2">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: entry.color || entry.fill }}
              />
              <span className="text-gray-600 text-sm">{entry.name}</span>
            </div>
            <span className="font-bold text-gray-900">{typeof entry.value === 'number' ? entry.value.toFixed(1) : entry.value}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const CustomPieTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    return (
      <div className="bg-white/95 backdrop-blur-sm border border-gray-200 rounded-xl shadow-xl p-4">
        <div className="flex items-center gap-3">
          <div 
            className="w-4 h-4 rounded-full shadow-sm" 
            style={{ backgroundColor: data.payload.fill || data.payload.color }}
          />
          <div>
            <p className="font-bold text-gray-900">{data.name}</p>
            <p className="text-2xl font-bold" style={{ color: data.payload.fill || data.payload.color }}>
              {data.value}
            </p>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, name, value }: any) => {
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  if (percent < 0.05) return null;

  return (
    <text 
      x={x} 
      y={y} 
      fill="white" 
      textAnchor="middle" 
      dominantBaseline="central"
      className="font-bold text-sm drop-shadow-md"
    >
      {value}
    </text>
  );
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [surveys, setSurveys] = useState<SurveyResponse[]>([]);
  const [allSurveyItems, setAllSurveyItems] = useState<SurveyItem[]>([]);
  const [selectedSurvey, setSelectedSurvey] = useState<SurveyResponse | null>(null);
  const [surveyItems, setSurveyItems] = useState<SurveyItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<SurveyItem | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [exportFilter, setExportFilter] = useState<ExportFilter>('all');
  const [exportDialogFormat, setExportDialogFormat] = useState<"excel" | "pdf" | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [trendPeriod, setTrendPeriod] = useState<"7" | "30" | "90">("7");
  const [surveyPage, setSurveyPage] = useState(1);
  const [surveyDateRange, setSurveyDateRange] = useState<"all" | "90" | "30">("all");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [departmentMetric, setDepartmentMetric] = useState<"score" | "quantity" | "percentage">("score");
  const [documentsTab, setDocumentsTab] = useState<"mine" | "models" | "history">("models");
  const [documentSearchTerm, setDocumentSearchTerm] = useState("");
  const [settingsCategory, setSettingsCategory] = useState<"all" | "forms" | "models" | "reports" | "manuals">("all");
  const [settingsSearchTerm, setSettingsSearchTerm] = useState("");
  const surveyTemplateButtonRef = useRef<HTMLButtonElement>(null);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [itemFilter, setItemFilter] = useState<string>("all");
  
  const [surveyToDelete, setSurveyToDelete] = useState<SurveyResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setSurveyPage(1);
  }, [searchTerm, statusFilter, surveyDateRange]);

  const checkAuth = useCallback(async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!session) navigate("/auth");
    } catch (error) {
      console.error("Erro ao verificar autenticação:", error);
      toast.error("Não foi possível verificar sua sessão.");
      navigate("/auth");
    }
  }, [navigate]);

  useEffect(() => {
    void checkAuth();
    fetchSurveys();
    fetchAllSurveyItems();
    
    const channel = supabase
      .channel('survey-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'survey_responses' }, () => {
        fetchSurveys();
        fetchAllSurveyItems();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'survey_items' }, () => {
        fetchAllSurveyItems();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [checkAuth]);

  const fetchSurveys = async () => {
    const { data, error } = await supabase
      .from("survey_responses")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Erro ao carregar pesquisas");
      console.error(error);
    } else {
      setSurveys(data || []);
    }
    setLoading(false);
  };

  const fetchAllSurveyItems = async () => {
    const { data, error } = await supabase
      .from("survey_items")
      .select("*")
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Erro ao carregar itens:", error);
    } else {
      setAllSurveyItems(data || []);
    }
  };

  const handleViewSurvey = async (survey: SurveyResponse) => {
    setSelectedSurvey(survey);
    const items = allSurveyItems.filter(item => item.survey_response_id === survey.id);
    setSurveyItems(items);
  };

  const handleDeleteSurvey = async () => {
    if (!surveyToDelete) return;
    
    setIsDeleting(true);
    try {
      const { error: surveyError } = await supabase
        .from("survey_responses")
        .delete()
        .eq("id", surveyToDelete.id);
      if (surveyError) throw surveyError;

      toast.success("Pesquisa excluída com sucesso!");
      setSurveyToDelete(null);
      if (selectedSurvey?.id === surveyToDelete.id) setSelectedSurvey(null);
      await Promise.all([fetchSurveys(), fetchAllSurveyItems()]);
    } catch (error) {
      console.error("Erro ao excluir:", error);
      toast.error("Erro ao excluir pesquisa");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleResolveItem = async () => {
    if (!selectedItem || !resolutionNotes.trim()) {
      toast.error("Por favor, adicione notas de resolução");
      return;
    }

    const resolvedAt = new Date().toISOString();
    const { error: updateError } = await supabase
      .from("survey_items")
      .update({
        resolved_at: resolvedAt,
        resolution_notes: resolutionNotes,
      })
      .eq("id", selectedItem.id);

    if (updateError) {
      toast.error("Erro ao resolver item");
      console.error(updateError);
      return;
    }

    const updatedItems = surveyItems.map(item =>
      item.id === selectedItem.id 
        ? { ...item, resolved_at: resolvedAt, resolution_notes: resolutionNotes }
        : item
    );
    setSurveyItems(updatedItems);

    const updatedAllItems = allSurveyItems.map(item =>
      item.id === selectedItem.id
        ? { ...item, resolved_at: resolvedAt, resolution_notes: resolutionNotes }
        : item
    );
    setAllSurveyItems(updatedAllItems);

    let statusUpdateFailed = false;
    if (selectedSurvey) {
      const surveyItems = updatedAllItems.filter(
        (item) => item.survey_response_id === selectedSurvey.id
      );
      const nextStatus = getSurveyResolutionStatus(surveyItems);
      const storedStatus = nextStatus === "resolved" ? "resolved" : "pending";
      const { error: statusError } = await supabase
        .from("survey_responses")
        .update({ status: storedStatus })
        .eq("id", selectedSurvey.id);

      if (statusError) {
        statusUpdateFailed = true;
        console.error("Erro ao atualizar status da pesquisa:", statusError);
      } else {
        setSelectedSurvey({ ...selectedSurvey, status: storedStatus });
        await fetchSurveys();
      }
    }

    toast.success("Item resolvido com sucesso!");
    if (statusUpdateFailed) {
      toast.error("O item foi resolvido, mas não foi possível atualizar o status da pesquisa.");
    }
    
    let emailSendFailed = false;
    try {
      const clientEmail = selectedSurvey?.client_email?.trim();
      if (!selectedSurvey || !clientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
        throw new Error("O e-mail do cliente está ausente ou inválido.");
      }

      const { error: emailError } = await supabase.functions.invoke("send-resolution-email", {
        body: {
          clientEmail,
          clientName: selectedSurvey.client_name,
          questionText: selectedItem.question_text,
          resolutionNotes,
        },
      });
      if (emailError) throw emailError;
    } catch (emailError) {
      emailSendFailed = true;
      console.error("Erro ao enviar email:", emailError);
    }

    if (emailSendFailed) {
      toast.warning("O item foi resolvido, mas não foi possível enviar o e-mail ao cliente.");
    } else {
      toast.success("E-mail de resolução enviado!");
    }

    setSelectedItem(null);
    setResolutionNotes("");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const handleCopySurveyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/survey`);
      toast.success("Link copiado para a área de transferência!");
    } catch (error) {
      console.error("Erro ao copiar link da pesquisa:", error);
      toast.error("Não foi possível copiar o link da pesquisa.");
    }
  };

  const handlePrintSurvey = async (survey: SurveyResponse, e: React.MouseEvent) => {
    e.stopPropagation();
    
    const surveyItemsList = allSurveyItems.filter(item => item.survey_response_id === survey.id);
    
    const getRatingLabelPDF = (rating: number, questionText: string) => {
      if (isBinaryQuestion(questionText)) {
          return normalizeRating(rating) === 10 ? "Sim" : "Não";
      }
      const normalized = normalizeRating(rating);
      if (normalized === 10) return "Ótimo (10)";
      if (normalized === 8) return "Bom (8)";
      if (normalized === 6) return "Regular (6)";
      if (normalized === 2.5) return "Ruim (2,5)";
      return `${rating}`;
    };

    // Função para converter caracteres especiais (mantendo acentos)
    const prepareText = (str: string): string => {
      if (!str) return '';
      return str
        .replace(/"/g, '"')
        .replace(/'/g, "'")
        .replace(/[–—]/g, '-')
        .replace(/…/g, '...');
    };

    // Criar PDF com suporte UTF-8
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);
    let yPos = 15;

    // Cores corporativas
    const colors = {
      primary: { r: 0, g: 82, b: 155 },      // Azul TecnoISO
      secondary: { r: 51, g: 51, b: 51 },    // Cinza escuro
      light: { r: 245, g: 247, b: 250 },     // Cinza claro
      white: { r: 255, g: 255, b: 255 },
      success: { r: 46, g: 125, b: 50 },     // Verde
      warning: { r: 245, g: 124, b: 0 },     // Laranja
      danger: { r: 211, g: 47, b: 47 },      // Vermelho
      border: { r: 200, g: 200, b: 200 },    // Borda
    };

    // Carregar fonte Amiri (UTF-8)
    // Nota: Você precisa colocar os arquivos de fonte na pasta assets/fonts/
    // Para produção, considere usar fontes web ou fontes padrão que suportem UTF-8
    
    const logoImage = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = tecnoIsoLogo;
    });
    if (logoImage) doc.addImage(logoImage, 'PNG', margin, yPos, 45, 15);

    // Usar fonte que suporta UTF-8
    // jsPDF tem suporte limitado para UTF-8, então vamos usar a abordagem alternativa:
    // Usar as fontes padrão que suportam alguns caracteres UTF-8
    
    // Header com título
    doc.setTextColor(colors.primary.r, colors.primary.g, colors.primary.b);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('PESQUISA DE SATISFAÇÃO', pageWidth - margin, yPos + 8, { align: 'right' });
    
    doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Data: ${new Date(survey.created_at || '').toLocaleDateString('pt-BR')}`, pageWidth - margin, yPos + 15, { align: 'right' });

    yPos += 25;

    // Linha separadora
    doc.setDrawColor(colors.primary.r, colors.primary.g, colors.primary.b);
    doc.setLineWidth(0.8);
    doc.line(margin, yPos, pageWidth - margin, yPos);

    yPos += 10;

    // Box de informações do cliente
    doc.setFillColor(colors.light.r, colors.light.g, colors.light.b);
    doc.setDrawColor(colors.border.r, colors.border.g, colors.border.b);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, yPos, contentWidth, 35, 2, 2, 'FD');
    
    doc.setTextColor(colors.primary.r, colors.primary.g, colors.primary.b);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('DADOS DO CLIENTE', margin + 5, yPos + 8);
    
    doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    const col1X = margin + 5;
    const col2X = pageWidth / 2 + 5;
    
    doc.text(`Cliente: ${prepareText(survey.client_name)}`, col1X, yPos + 18);
    doc.text(`Empresa: ${prepareText(survey.company)}`, col1X, yPos + 28);
    doc.text(`E-mail: ${survey.client_email}`, col2X, yPos + 18);
    
    // Score com destaque
    doc.setFont('helvetica', 'bold');
    const scoreValue = survey.overall_score?.toFixed(1) || 'N/A';
    doc.text(`Nota Geral: ${scoreValue}/10`, col2X, yPos + 28);

    yPos += 45;

    // Título da seção de perguntas
    doc.setFillColor(colors.primary.r, colors.primary.g, colors.primary.b);
    doc.rect(margin, yPos, contentWidth, 10, 'F');
    doc.setTextColor(colors.white.r, colors.white.g, colors.white.b);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('PERGUNTAS E RESPOSTAS', margin + 5, yPos + 7);

    yPos += 15;

    // Função para quebrar texto em múltiplas linhas
    const wrapText = (text: string, maxWidth: number): string[] => {
      const cleanText = prepareText(text);
      return doc.splitTextToSize(cleanText, maxWidth);
    };

    // Perguntas
    surveyItemsList.forEach((item, index) => {
      const normalized = normalizeRating(item.rating);
      const isCritical = normalized === 2.5 && !isBinaryQuestion(item.question_text);
      const isRegular = normalized === 6 && !isBinaryQuestion(item.question_text);
      const isGood = normalized === 8;
      
      // Calcular altura necessária
      const questionLines = wrapText(item.question_text, contentWidth - 50);
      const commentLines = item.comment ? wrapText(item.comment, contentWidth - 25) : [];
      const questionHeight = questionLines.length * 5;
      const commentHeight = commentLines.length > 0 ? (commentLines.length * 4.5) + 8 : 0;
      const boxHeight = Math.max(20, questionHeight + commentHeight + 12);
      
      // Verificar quebra de página
      if (yPos + boxHeight > pageHeight - 25) {
        doc.addPage();
        yPos = 20;
      }

      // Cor de fundo baseada na nota
      if (isCritical) {
        doc.setFillColor(255, 235, 238);
      } else if (isRegular) {
        doc.setFillColor(255, 248, 225);
      } else {
        doc.setFillColor(232, 245, 233);
      }
      
      doc.setDrawColor(colors.border.r, colors.border.g, colors.border.b);
      doc.setLineWidth(0.2);
      doc.roundedRect(margin, yPos, contentWidth, boxHeight, 2, 2, 'FD');
      
      // Número da pergunta
      const circleColor = isCritical ? colors.danger : isRegular ? colors.warning : colors.success;
      doc.setFillColor(circleColor.r, circleColor.g, circleColor.b);
      doc.circle(margin + 8, yPos + 8, 5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text(`${index + 1}`, margin + 8, yPos + 10, { align: 'center' });
      
      // Texto da pergunta
      doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      
      let textY = yPos + 7;
      questionLines.forEach((line: string) => {
        doc.text(line, margin + 18, textY);
        textY += 4.5;
      });
      
      // Nota
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(circleColor.r, circleColor.g, circleColor.b);
      doc.text(getRatingLabelPDF(item.rating, item.question_text), pageWidth - margin - 5, yPos + 10, { align: 'right' });
      
      // Comentário
      if (item.comment && commentLines.length > 0) {
        const commentStartY = textY + 2;
        doc.setTextColor(100, 100, 100);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'italic');
        doc.text('Observação:', margin + 18, commentStartY);
        
        let commentY = commentStartY + 4;
        commentLines.forEach((line: string) => {
          doc.text(line, margin + 18, commentY);
          commentY += 4;
        });
      }
      
      yPos += boxHeight + 4;
    });

    // Feedback geral
    if (survey.general_feedback) {
      const feedbackLines = wrapText(survey.general_feedback, contentWidth - 15);
      const feedbackHeight = Math.max(25, (feedbackLines.length * 4.5) + 18);
      
      if (yPos + feedbackHeight > pageHeight - 25) {
        doc.addPage();
        yPos = 20;
      }
      
      yPos += 5;
      doc.setFillColor(colors.light.r, colors.light.g, colors.light.b);
      doc.setDrawColor(colors.primary.r, colors.primary.g, colors.primary.b);
      doc.setLineWidth(0.5);
      doc.roundedRect(margin, yPos, contentWidth, feedbackHeight, 2, 2, 'FD');
      
      doc.setTextColor(colors.primary.r, colors.primary.g, colors.primary.b);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('FEEDBACK GERAL', margin + 5, yPos + 8);
      
      doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      
      let feedbackY = yPos + 16;
      feedbackLines.forEach((line: string) => {
        doc.text(line, margin + 5, feedbackY);
        feedbackY += 4.5;
      });
    }

    // Rodapé em todas as páginas
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      
      // Linha do rodapé
      doc.setDrawColor(colors.border.r, colors.border.g, colors.border.b);
      doc.setLineWidth(0.3);
      doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
      
      doc.setFontSize(8);
      doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
      doc.text('TecnoISO - Sistema de Gestão da Qualidade', margin, pageHeight - 8);
      doc.text('Pág. ' + i + ' de ' + pageCount, pageWidth - margin, pageHeight - 8, { align: 'right' });
    }

    // Abrir para impressão
    const pdfBlob = doc.output('blob');
    const pdfUrl = URL.createObjectURL(pdfBlob);
    window.open(pdfUrl, '_blank');
    
    toast.success("PDF gerado com sucesso!");
  };


  const getFilteredSurveys = () => {
    const normalizedSearchTerm = searchTerm.trim().toLowerCase();
    return surveys.filter(survey => {
      const matchesSearch = normalizedSearchTerm === "" ||
        (survey.client_name || "").toLowerCase().includes(normalizedSearchTerm) ||
        (survey.company || "").toLowerCase().includes(normalizedSearchTerm) ||
        (survey.client_email || "").toLowerCase().includes(normalizedSearchTerm);
      
      const surveyItemsList = allSurveyItems.filter(item => item.survey_response_id === survey.id);
      const realStatus = getSurveyResolutionStatus(surveyItemsList);
      const matchesStatus = statusFilter === "all" || statusFilter === realStatus;
      const ageInDays = (Date.now() - new Date(survey.created_at).getTime()) / (1000 * 60 * 60 * 24);
      const matchesDateRange = surveyDateRange === "all" ||
        (Number.isFinite(ageInDays) && ageInDays >= 0 && ageInDays <= Number(surveyDateRange));
      
      return matchesSearch && matchesStatus && matchesDateRange;
    });
  };

  const getFilteredSurveyItems = () => {
    return surveyItems.filter(item => {
      if (itemFilter === "all") return true;

      if (itemFilter === "critical") {
        const normalized = normalizeRating(item.rating);
        return !isBinaryQuestion(item.question_text) &&
          normalized === 2.5 &&
          !item.resolved_at;
      }

      if (itemFilter === "resolved") return item.resolved_at !== null;

      if (itemFilter === "pending") {
        return !item.resolved_at && doesItemNeedResolution(item);
      }

      return true;
    });
  };

  const getSurveyRealStatus = (survey: SurveyResponse) => {
    const surveyItemsList = allSurveyItems.filter(item => item.survey_response_id === survey.id);
    return getSurveyResolutionStatus(surveyItemsList);
  };

  const getCriticalSurveys = () => surveys.filter(survey => {
    return getSurveyRealStatus(survey) === "critical";
  });
  
  const getPendingSurveys = () => surveys.filter(
    (survey) => getSurveyRealStatus(survey) === "pending"
  );
  
  const getTotalClients = () => {
    const uniqueClients = new Set(surveys.map((survey) => {
      const email = (survey.client_email || "").trim().toLowerCase();
      return email || JSON.stringify([
        (survey.client_name || "").trim().toLowerCase(),
        (survey.company || "").trim().toLowerCase(),
      ]);
    }));
    return uniqueClients.size;
  };

  const getResolvedSurveys = () => {
    return surveys.filter(survey => getSurveyRealStatus(survey) === "resolved");
  };

  const getSatisfactionTrend = () => {
    const monthsData: Record<string, { total: number; count: number }> = {};
    const now = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      monthsData[monthKey] = { total: 0, count: 0 };
    }

    surveys.forEach(survey => {
      const surveyDate = new Date(survey.created_at);
      const monthKey = surveyDate.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      
      if (monthsData[monthKey]) {
        monthsData[monthKey].total += survey.overall_score || 0;
        monthsData[monthKey].count += 1;
      }
    });

    return Object.keys(monthsData).map(month => ({
      mes: month.charAt(0).toUpperCase() + month.slice(1),
      nota: monthsData[month].count > 0 
        ? parseFloat((monthsData[month].total / monthsData[month].count).toFixed(2))
        : 0,
      pesquisas: monthsData[month].count
    }));
  };

  const getSatisfactionTrendByDays = (days: number) => {
    const dailyData = new Map<string, { total: number; count: number; date: Date }>();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let offset = days - 1; offset >= 0; offset--) {
      const date = new Date(today);
      date.setDate(today.getDate() - offset);
      dailyData.set(date.toISOString().slice(0, 10), { total: 0, count: 0, date });
    }

    surveys.forEach((survey) => {
      const surveyDate = new Date(survey.created_at);
      if (Number.isNaN(surveyDate.getTime())) return;
      const dateKey = new Date(
        surveyDate.getFullYear(),
        surveyDate.getMonth(),
        surveyDate.getDate()
      ).toISOString().slice(0, 10);
      const day = dailyData.get(dateKey);
      if (!day) return;
      day.total += survey.overall_score || 0;
      day.count += 1;
    });

    return [...dailyData.values()].map(({ total, count, date }) => ({
      mes: date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }),
      nota: count > 0 ? Number((total / count).toFixed(2)) : 0,
      pesquisas: count,
    }));
  };

  const getDepartmentScores = () => {
    const departments: Record<string, { total: number; count: number; keywords: string[] }> = {
      'Comercial': { total: 0, count: 0, keywords: ['comercial', 'e-mail', 'e-mails'] },
      'Recepção': { total: 0, count: 0, keywords: ['recepção', 'atendimento telefônico', 'presencial'] },
      'Logística': { total: 0, count: 0, keywords: ['logística', 'entrega', 'operações', 'retirada'] },
      'Manutenção': { total: 0, count: 0, keywords: ['manutenção', 'reparo', 'limpeza dos equipamentos'] },
      'Calibração': { total: 0, count: 0, keywords: ['calibração'] },
      'Certificados': { total: 0, count: 0, keywords: ['certificado', 'prazo de entrega'] }
    };

    allSurveyItems.forEach(item => {
      if (isBinaryQuestion(item.question_text)) return;
      const questionLower = item.question_text.toLowerCase();
      const normalizedRating = normalizeRating(item.rating);
      
      Object.keys(departments).forEach(dept => {
        const keywords = departments[dept].keywords;
        if (keywords.some(keyword => questionLower.includes(keyword.toLowerCase()))) {
          departments[dept].total += normalizedRating;
          departments[dept].count += 1;
        }
      });
    });

    return Object.keys(departments)
      .map(dept => ({
        departamento: dept,
        nota: departments[dept].count > 0 
          ? parseFloat((departments[dept].total / departments[dept].count).toFixed(2))
          : 0,
        total: departments[dept].count
      }))
      .filter(dept => dept.nota > 0)
      .sort((a, b) => b.nota - a.nota);
  };

  const getRatingDistribution = () => {
    const distribution = { 
      ruim: 0,
      regular: 0,
      bom: 0,
      otimo: 0
    };
    
    allSurveyItems.forEach(item => {
      if (isBinaryQuestion(item.question_text)) return;
      const normalizedRating = normalizeRating(item.rating);
      
      if (normalizedRating <= 2.5) distribution.ruim++;
      else if (normalizedRating === 6) distribution.regular++;
      else if (normalizedRating === 8) distribution.bom++;
      else if (normalizedRating >= 10) distribution.otimo++;
    });

    return [
      { name: 'Ruim (≤2.5)', value: distribution.ruim, color: COLORS.red },
      { name: 'Regular (6)', value: distribution.regular, color: COLORS.yellow },
      { name: 'Bom (8)', value: distribution.bom, color: '#8bc34a' },
      { name: 'Ótimo (10)', value: distribution.otimo, color: COLORS.green }
    ].filter(item => item.value > 0);
  };

  const getStatusData = () => [
    { name: 'Críticas', value: getCriticalSurveys().length, fill: COLORS.red },
    { name: 'Pendentes', value: getPendingSurveys().length, fill: COLORS.yellow },
    { name: 'Resolvidas', value: getResolvedSurveys().length, fill: COLORS.green }
  ].filter(item => item.value > 0);

  const getAverageResolutionTime = () => {
    const resolvedItems = allSurveyItems.filter(item => {
      if (!item.resolved_at || !doesItemNeedResolution(item)) return false;
      const createdAt = new Date(item.created_at || "");
      const resolvedAt = new Date(item.resolved_at);
      return !Number.isNaN(createdAt.getTime()) &&
        !Number.isNaN(resolvedAt.getTime()) &&
        resolvedAt >= createdAt;
    });
    
    if (resolvedItems.length === 0) return "0.0";

    const totalDays = resolvedItems.reduce((sum, item) => {
      const created = new Date(item.created_at);
      const resolved = new Date(item.resolved_at!);
      const days = (resolved.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
      return sum + days;
    }, 0);

    return (totalDays / resolvedItems.length).toFixed(1);
  };

  const getOverallAverageScore = () => {
    if (surveys.length === 0) return "0.0";
    const total = surveys.reduce((sum, s) => sum + (s.overall_score || 0), 0);
    return (total / surveys.length).toFixed(1);
  };

  const getResolutionRate = () => {
    const itemsNeedingResolution = allSurveyItems.filter(doesItemNeedResolution);
    
    if (itemsNeedingResolution.length === 0) return "100.0";
    
    const resolvedItems = itemsNeedingResolution.filter(i => i.resolved_at).length;
    return ((resolvedItems / itemsNeedingResolution.length) * 100).toFixed(1);
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const exported = await exportToExcel(surveys, allSurveyItems, exportFilter, startDate, endDate);
      if (!exported) {
        toast.error("Não foi possível exportar o arquivo Excel.");
        return;
      }
      toast.success('Relatório Excel exportado com sucesso!');
    } catch (error) {
      toast.error('Erro ao exportar Excel');
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      const exported = await exportToPDF(surveys, allSurveyItems, exportFilter, startDate, endDate);
      if (!exported) {
        toast.error("Não foi possível exportar o arquivo PDF.");
        return;
      }
      toast.success('Relatório PDF exportado com sucesso!');
    } catch (error) {
      toast.error('Erro ao exportar PDF');
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  const confirmExport = async () => {
    if (exportDialogFormat === "excel") {
      await handleExportExcel();
    } else if (exportDialogFormat === "pdf") {
      await handleExportPDF();
    }
    setExportDialogFormat(null);
  };

  const satisfactionTrend = getSatisfactionTrend();
  const departmentScores = getDepartmentScores();
  const departmentResponseTotal = departmentScores.reduce((total, department) => total + department.total, 0);
  const departmentChartData = [...departmentScores]
    .map((department) => ({
      ...department,
      chartValue: departmentMetric === "score"
        ? department.nota
        : departmentMetric === "quantity"
        ? department.total
        : departmentResponseTotal > 0
        ? (department.total / departmentResponseTotal) * 100
        : 0,
    }))
    .sort((a, b) => b.chartValue - a.chartValue);
  const statusData = getStatusData();
  const ratingDistribution = getRatingDistribution();
  const filteredSurveys = getFilteredSurveys();
  const surveysPerPage = 4;
  const totalSurveyPages = Math.max(1, Math.ceil(filteredSurveys.length / surveysPerPage));
  const paginatedSurveys = filteredSurveys.slice(
    (surveyPage - 1) * surveysPerPage,
    surveyPage * surveysPerPage
  );
  const settingsResources = [
    { name: "Formulário de Pesquisa de Satisfação", type: "PDF", description: "Modelo FRSGQ 026 para coleta de feedback dos clientes.", category: "forms", action: "template" },
    { name: "Link da Pesquisa", type: "LINK", description: "Endereço público para compartilhar com os clientes.", category: "models", action: "link" },
    { name: "Relatório de Análises", type: "XLSX", description: "Planilha detalhada das pesquisas e avaliações.", category: "reports", action: "excel" },
    { name: "Relatório Profissional", type: "PDF", description: "Relatório em PDF com os dados do sistema.", category: "reports", action: "pdf" },
  ] as const;
  const filteredSettingsResources = settingsResources.filter((resource) =>
    (settingsCategory === "all" || settingsCategory === resource.category) &&
    `${resource.name} ${resource.description} ${resource.type}`.toLowerCase().includes(settingsSearchTerm.toLowerCase())
  );
  useEffect(() => {
    setSurveyPage((page) => Math.min(page, totalSurveyPages));
  }, [totalSurveyPages]);
  const filteredSurveyItems = getFilteredSurveyItems();

  const getDeadlineColor = (deadline: string) => {
    const daysLeft = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) return "text-red-600";
    if (daysLeft <= 1) return "text-yellow-600";
    return "text-gray-600";
  };

  const getRatingLabel = (rating: number): string => {
    const normalized = normalizeRating(rating);
    if (normalized <= 2.5) return "Ruim";
    if (normalized === 6) return "Regular";
    if (normalized === 8) return "Bom";
    if (normalized >= 10) return "Ótimo";
    return String(normalized);
  };

  return (
    <div className="min-h-screen bg-[#f4f6fa] flex">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Fechar menu"
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`${sidebarOpen ? 'translate-x-0 w-[224px]' : '-translate-x-full w-[224px] md:translate-x-0 md:w-20'} fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden bg-[#0d0f1f] shadow-2xl transition-all duration-300 ease-out md:relative md:inset-auto md:z-auto`}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img src="/menu/nmenu.png" alt="" className="h-full w-full object-cover object-right" />
        </div>
        <div className="p-5 border-b border-white/5 flex items-center justify-between relative z-10">
          {sidebarOpen && (
            <div className="flex items-center gap-3">
              <img 
                src={tecnoIsoLogo}
                alt="Tecnoiso" 
                className="h-10 w-[150px] object-contain"
              />
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="ml-auto rounded-xl text-black/70 transition-all duration-300 hover:bg-black/5 hover:text-black"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 relative z-10">
          {[
            { id: "overview", icon: Home, label: "Visão Geral" },
            { id: "surveys", icon: Search, label: "Pesquisas" },
            { id: "analytics", icon: BarChart3, label: "Análises" },
            { id: "documents", icon: FolderOpen, label: "Documentos" },
            { id: "settings", icon: Settings, label: "Configurações" }
          ].map(item => (
            <button
              key={item.id}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] font-medium transition-all duration-300 ${
                activeTab === item.id 
                  ? 'bg-[#b91c1c] text-white shadow-[0_8px_22px_rgba(185,28,28,.35)]'
                  : 'text-black hover:bg-black/5 hover:text-black'
              }`}
              onClick={() => setActiveTab(item.id)}
            >
              <item.icon className="h-5 w-5" />
              {sidebarOpen && <span className="text-sm">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-4 relative z-10">
          <button
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-black transition-all duration-300 hover:bg-black/5 hover:text-black"
            onClick={handleLogout}
          >
            <div className="p-2 rounded-lg bg-red-100 dark:bg-red-500/10">
              <LogOut className="h-5 w-5" />
            </div>
            {sidebarOpen && <span className="text-sm">Sair</span>}
          </button>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-auto bg-[#f4f6fa]">
        {activeTab === "overview" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[600px] overflow-hidden sm:h-[440px] lg:h-[340px] xl:h-[280px]"
          >
            <img
              src="/menu/banner.jpg"
              alt=""
              className="h-full w-full scale-105 object-cover object-top blur-sm"
            />
          </div>
        )}
        <header className="sticky top-0 z-40 bg-transparent">
          <div className="px-4 py-5 md:px-8 md:py-6 flex items-end justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Abrir menu"
                onClick={() => setSidebarOpen(true)}
                className="md:hidden"
              >
                <Menu className="h-5 w-5" />
              </Button>
              <div className={activeTab === "surveys" || activeTab === "settings" ? "border-l-4 border-[#c91f2b] pl-4" : ""}>
                <h1 className="text-3xl font-black text-[#10182b] md:text-[38px]">
                  {activeTab === "surveys" ? "Pesquisas de Satisfação" : activeTab === "analytics" ? "Análises" : activeTab === "documents" ? "Documentos" : activeTab === "settings" ? "Configurações" : "Olá, seja bem-vindo!"}
                </h1>
                <p className="mt-1 text-sm text-[#31517a] md:text-base">
                  {activeTab === "surveys"
                    ? "Acompanhe todas as pesquisas e seus resultados em um só lugar."
                    : activeTab === "analytics"
                    ? "Explore os dados e descubra insights valiosos sobre a satisfação dos seus clientes."
                    : activeTab === "documents"
                    ? "Acesse seus modelos, formulários e documentos do sistema."
                    : activeTab === "settings"
                    ? "Acesse e faça download dos arquivos e recursos do sistema."
                    : "Confira o desempenho da sua gestão de satisfação."}
                </p>
                <div className="mt-3 h-1 w-12 rounded-full bg-[#ef4a59]" />
              </div>
            </div>
            <div className="hidden items-center gap-3 md:flex">
              {activeTab === "overview" && (
                <Select value={trendPeriod} onValueChange={(value) => setTrendPeriod(value === "30" ? "30" : value === "90" ? "90" : "7")}>
                  <SelectTrigger className="h-11 w-[180px] rounded-xl border-0 bg-white px-4 text-sm font-semibold text-[#10182b] shadow-sm">
                    <Calendar className="h-5 w-5" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">Últimos 7 dias</SelectItem>
                    <SelectItem value="30">Últimos 30 dias</SelectItem>
                    <SelectItem value="90">Últimos 3 meses</SelectItem>
                  </SelectContent>
                </Select>
              )}
              <button
                className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#10182b] shadow-sm"
                aria-label="Notificações"
                onClick={() => toast.info(`${getCriticalSurveys().length} pesquisas críticas e ${getPendingSurveys().length} pendentes.`)}
              >
                <Bell className="h-5 w-5" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#ef4a59]" />
              </button>
              <div className="relative">
              <button className="flex h-11 items-center gap-2 rounded-xl px-1" aria-label="Menu do perfil" onClick={() => setProfileMenuOpen(!profileMenuOpen)}>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#8b1d36] text-sm font-bold text-white">MS</span>
                <ChevronDown className="h-4 w-4 text-[#10182b]" />
              </button>
                {profileMenuOpen && (
                  <div className="absolute right-0 top-14 z-50 w-48 rounded-xl border border-slate-100 bg-white p-2 shadow-xl">
                    <button className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={() => navigate("/")}>
                      Voltar ao início
                    </button>
                    <button className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50" onClick={handleLogout}>
                      Sair da conta
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="relative z-10 p-4 md:p-8">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <div className="relative">
                  <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200 border-t-red-500 mx-auto"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-red-500 to-red-600 animate-pulse"></div>
                  </div>
                </div>
                <p className="text-slate-500 mt-4 font-medium">Carregando dados...</p>
              </div>
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
                    <Card className="relative min-h-[150px] overflow-hidden rounded-[18px] border-0 bg-[#101116] p-5 text-white shadow-[0_12px_30px_rgba(16,17,22,.22)] sm:col-span-2 xl:col-span-2">
                      <img src="/menu/banner2.png" alt="" className="absolute inset-0 h-full w-full object-cover object-center" />
                      <div className="relative z-10 flex h-full items-center gap-5">
                        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#ed1c24] shadow-lg shadow-red-900/40">
                          <Star className="h-8 w-8 fill-white text-white" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-white/90">Satisfação Geral</p>
                          <p className="mt-1 text-5xl font-black tracking-tight">
                            {getOverallAverageScore()}<span className="text-2xl font-bold text-white/75">/10</span>
                          </p>
                          <p className="mt-1 text-xs font-medium text-white/80">Média de {surveys.length} pesquisas</p>
                        </div>
                      </div>
                    </Card>

                    {[
                      { label: "Críticas", value: getCriticalSurveys().length, detail: "Precisam de atenção", icon: AlertCircle, color: "bg-[#ed1c24]", valueColor: "text-[#b42318]" },
                      { label: "Pendentes", value: getPendingSurveys().length, detail: "Aguardam tratamento", icon: Clock, color: "bg-[#f79009]", valueColor: "text-[#b54708]" },
                      { label: "Resolvidas", value: getResolvedSurveys().length, detail: "Concluídas", icon: CheckCircle2, color: "bg-[#12b76a]", valueColor: "text-[#067647]" },
                      { label: "Clientes", value: getTotalClients(), detail: "Clientes avaliados", icon: Users, color: "bg-[#7a5af8]", valueColor: "text-[#6941c6]" },
                    ].map((metric) => (
                      <Card key={metric.label} className="flex min-h-[150px] flex-col justify-between rounded-[16px] border-0 bg-white p-4 shadow-[0_8px_24px_rgba(36,56,89,.08)] sm:p-5">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-bold text-[#344054]">{metric.label}</p>
                          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${metric.color} text-white shadow-sm`}>
                            <metric.icon className="h-5 w-5" />
                          </span>
                        </div>
                        <div>
                          <p className={`text-3xl font-black ${metric.valueColor}`}>{metric.value}</p>
                          <p className="mt-1 text-xs font-medium text-[#667085]">{metric.detail}</p>
                        </div>
                      </Card>
                    ))}
                  </div>

                  {surveys.length > 0 && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
                      <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                        <div className="mb-3 flex items-center justify-between">
                        <h3 className="flex items-center gap-2 text-lg font-black text-[#202a3a]">
                          <BarChart3 className="h-5 w-5 text-[#ed1c24]" />
                          Tendência de Satisfação
                        </h3>
                          <div className="flex rounded-xl bg-[#f4f5f7] p-1">
                            {(["7", "30", "90"] as const).map((period) => (
                              <button
                                key={period}
                                onClick={() => setTrendPeriod(period)}
                                className={`rounded-lg px-3 py-2 text-xs font-bold ${trendPeriod === period ? "bg-[#c91f2b] text-white shadow-sm" : "text-[#4b5565]"}`}
                              >
                                {period} dias
                              </button>
                            ))}
                          </div>
                        </div>
                        <ResponsiveContainer width="100%" height={280}>
                          <AreaChart
                            data={getSatisfactionTrendByDays(Number(trendPeriod))}
                            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient id="colorNota" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={COLORS.red} stopOpacity={0.6}/>
                                <stop offset="50%" stopColor={COLORS.redLight} stopOpacity={0.3}/>
                                <stop offset="100%" stopColor={COLORS.red} stopOpacity={0.05}/>
                              </linearGradient>
                              <linearGradient id="colorPesquisas" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={COLORS.blue} stopOpacity={0.5}/>
                                <stop offset="100%" stopColor={COLORS.blue} stopOpacity={0.05}/>
                              </linearGradient>
                              <filter id="shadow" height="200%">
                                <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor={COLORS.red} floodOpacity="0.3"/>
                              </filter>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                            <XAxis 
                              dataKey="mes" 
                              interval={trendPeriod === "7" ? 0 : trendPeriod === "30" ? 4 : 14}
                              stroke="#888" 
                              tick={{ fill: '#666', fontSize: 12 }}
                              axisLine={{ stroke: '#e5e7eb' }}
                            />
                            <YAxis 
                              domain={[0, 10]} 
                              stroke="#888"
                              tick={{ fill: '#666', fontSize: 12 }}
                              axisLine={{ stroke: '#e5e7eb' }}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Area 
                              type="monotone" 
                              dataKey="nota" 
                              stroke={COLORS.red}
                              strokeWidth={3}
                              fillOpacity={1} 
                              fill="url(#colorNota)" 
                              name="Nota Média"
                              animationDuration={1500}
                              animationEasing="ease-out"
                              dot={{ fill: COLORS.red, strokeWidth: 2, r: 4, stroke: '#fff' }}
                              activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2, filter: 'url(#shadow)' }}
                            />
                            <Line 
                              type="monotone" 
                              dataKey="pesquisas" 
                              stroke={COLORS.blue}
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              name="Pesquisas"
                              dot={false}
                              animationDuration={1500}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                        <div className="flex justify-center gap-6 mt-4 text-sm">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.red }} />
                            <span className="text-muted-foreground">Nota Média</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-0.5" style={{ backgroundColor: COLORS.blue, borderStyle: 'dashed' }} />
                            <span className="text-muted-foreground">Nº Pesquisas</span>
                          </div>
                        </div>
                      </Card>

                      <Card className="relative overflow-hidden rounded-[18px] border-0 bg-[#101116] p-5 text-white shadow-[0_12px_30px_rgba(16,17,22,.22)]">
                        <img src="/menu/banner1.png" alt="" className="absolute inset-0 h-full w-full object-cover object-center" />
                        <div className="relative z-10">
                          <h3 className="mb-2 flex items-center gap-2 text-lg font-black text-white">
                            <PieChartIcon className="h-5 w-5 text-[#ff3038]" />
                            Distribuição de Status
                          </h3>
                          <div className="relative">
                            <ResponsiveContainer width="100%" height={260}>
                              <PieChart>
                                <Pie
                                  data={statusData}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={65}
                                  outerRadius={100}
                                  paddingAngle={4}
                                  dataKey="value"
                                  labelLine={false}
                                  label={renderCustomizedLabel}
                                  animationBegin={0}
                                  animationDuration={1200}
                                  animationEasing="ease-out"
                                >
                                  {statusData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.fill} stroke="#fff" strokeWidth={2} />
                                  ))}
                                </Pie>
                                <Tooltip content={<CustomPieTooltip />} />
                              </PieChart>
                            </ResponsiveContainer>
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                              <span className="text-4xl font-black text-white">{surveys.length}</span>
                              <span className="text-xs font-medium text-white/75">Pesquisas</span>
                            </div>
                          </div>
                          <div className="mt-1 flex flex-wrap justify-center gap-2">
                            {statusData.map((entry, index) => (
                              <div key={index} className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5">
                                <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.fill }} />
                                <span className="text-xs font-medium text-white/80">{entry.name}</span>
                                <span className="text-xs font-black text-white">{entry.value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </Card>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                    <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                      <h3 className="mb-4 flex items-center gap-2 text-lg font-black text-[#202a3a]">
                        <Lightbulb className="h-5 w-5 text-[#ed1c24]" />
                        Insights Rápidos
                      </h3>
                      <div className="flex items-center gap-5">
                        <TrendingUp className="h-12 w-12 text-[#ef4a59]" />
                        <div className="flex-1">
                          <p className="font-black text-[#202a3a]">
                            {parseFloat(getOverallAverageScore()) >= 7 ? "Sua satisfação está em alta!" : "Sua satisfação precisa de atenção."}
                          </p>
                          <p className="text-sm text-[#667085]">
                            A nota média está em {getOverallAverageScore()} pontos.
                          </p>
                        </div>
                        <button onClick={() => setActiveTab("analytics")} className="rounded-full border-2 border-[#ef4a59] px-4 py-2 text-sm font-bold text-[#ed1c24] hover:bg-[#fff2f3]">
                          Ver detalhes →
                        </button>
                      </div>
                    </Card>

                    <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="flex items-center gap-2 text-lg font-black text-[#202a3a]">
                          <Clock className="h-5 w-5 text-[#ed1c24]" />
                          Atividades Recentes
                        </h3>
                        <button onClick={() => setActiveTab("surveys")} className="text-sm font-bold text-[#ed1c24]">Ver todas →</button>
                      </div>
                      <div className="space-y-3">
                        {surveys.slice(0, 3).map((survey) => (
                          <button key={survey.id} onClick={() => handleViewSurvey(survey)} className="flex w-full items-center gap-3 text-left text-sm text-[#344054]">
                            <span className="h-2.5 w-2.5 rounded-full bg-[#ed1c24]" />
                            <span>
                              Pesquisa recebida de {survey.client_name || "cliente"} em{" "}
                              {new Date(survey.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                            </span>
                          </button>
                        ))}
                        {surveys.length === 0 && <p className="text-sm text-[#667085]">Nenhuma atividade recente.</p>}
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {activeTab === "surveys" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      { label: "Total de Pesquisas", value: surveys.length, icon: FileText, color: "bg-[#f0445b]", text: "text-[#101828]" },
                      { label: "Resolvidas", value: getResolvedSurveys().length, icon: CheckCircle2, color: "bg-[#27bd78]", text: "text-[#067647]" },
                      { label: "Clientes Avaliados", value: getTotalClients(), icon: Users, color: "bg-[#8350ed]", text: "text-[#101828]" },
                      { label: "Satisfação Média", value: getOverallAverageScore(), icon: Target, color: "bg-[#2877e8]", text: "text-[#101828]", suffix: "/10" },
                    ].map((metric) => (
                      <Card key={metric.label} className="relative overflow-hidden rounded-[16px] border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.10)]">
                        <span aria-hidden="true" className={`pointer-events-none absolute -bottom-7 -right-5 h-24 w-36 rounded-tl-[100%] opacity-[0.08] ${metric.color}`} />
                        <div className="relative flex items-center gap-4">
                          <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${metric.color} text-white shadow-[0_5px_12px_rgba(16,24,40,.16)]`}>
                            <metric.icon className="h-6 w-6" />
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-[#475467]">{metric.label}</p>
                            <p className={`text-3xl font-black ${metric.text}`}>{metric.value}<span className="text-base font-bold text-slate-500">{metric.suffix}</span></p>
                          </div>
                        </div>
                        <p className="relative mt-2 text-xs font-semibold text-emerald-700">↑ Dados atualizados</p>
                      </Card>
                    ))}
                  </div>

                  <Card className="rounded-[18px] border border-[#e7eaf0] bg-white/95 p-3 shadow-[0_8px_24px_rgba(36,56,89,.10)] sm:p-4">
                    <div className="flex flex-col gap-3 lg:flex-row">
                      <div className="relative min-w-0 flex-1">
                        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                        <Input
                          placeholder="Buscar por cliente, empresa ou email..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="h-12 rounded-xl border border-[#eaecf0] bg-white pl-12 text-base text-[#202a3a] shadow-sm placeholder:text-[#8992a3] focus-visible:ring-2 focus-visible:ring-red-500/30"
                        />
                      </div>
                      <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="h-12 w-full rounded-xl border border-[#eaecf0] bg-white shadow-sm lg:w-48">
                          <Filter className="mr-2 h-4 w-4 text-slate-500" />
                          <SelectValue placeholder="Filtrar por status" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-0 shadow-xl">
                          <SelectItem value="all">Todos os status</SelectItem>
                          <SelectItem value="critical">Críticos</SelectItem>
                          <SelectItem value="pending">Pendentes</SelectItem>
                          <SelectItem value="resolved">Resolvidos</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={surveyDateRange} onValueChange={(value) => setSurveyDateRange(value === "30" ? "30" : value === "90" ? "90" : "all")}>
                        <SelectTrigger className="h-12 w-full rounded-xl border border-[#eaecf0] bg-white shadow-sm lg:w-48" aria-label="Filtrar por período">
                          <Calendar className="mr-2 h-4 w-4 text-slate-500" />
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-0 shadow-xl">
                          <SelectItem value="all">Todos os períodos</SelectItem>
                          <SelectItem value="90">Últimos 3 meses</SelectItem>
                          <SelectItem value="30">Últimos 30 dias</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </Card>

                  <nav className="flex flex-wrap items-center gap-2 px-1" aria-label="Filtrar pesquisas por status">
                    {[
                      { value: "all", label: "Todas as Pesquisas" },
                      { value: "critical", label: "Críticas" },
                      { value: "pending", label: "Pendentes" },
                      { value: "resolved", label: "Resolvidas" },
                    ].map((tab) => (
                      <button
                        key={tab.value}
                        type="button"
                        onClick={() => setStatusFilter(tab.value)}
                        aria-pressed={statusFilter === tab.value}
                        className={`rounded-full border px-5 py-2.5 text-sm font-semibold shadow-sm transition-colors ${statusFilter === tab.value ? "border-[#c91f2b] bg-[#c91f2b] text-white shadow-[0_4px_12px_rgba(201,31,43,.22)]" : "border-[#e4e7ec] bg-white/95 text-[#344054] hover:border-[#c91f2b]/40 hover:text-[#c91f2b]"}`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </nav>

                  <Card className="overflow-hidden rounded-[18px] border border-[#e7eaf0] bg-white/95 shadow-[0_8px_24px_rgba(36,56,89,.10)]">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[900px] border-collapse text-left">
                        <thead className="bg-[#f8f9fb] text-xs font-bold uppercase tracking-wide text-[#475467]">
                          <tr>
                            <th className="px-6 py-4">Cliente</th>
                            <th className="px-6 py-4">Empresa / E-mail</th>
                            <th className="px-6 py-4">Data</th>
                            <th className="px-6 py-4">Nota</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eaecf0]">
                          {paginatedSurveys.map((survey) => {
                            const realStatus = getSurveyRealStatus(survey);
                            return (
                              <tr key={survey.id} className="transition-colors hover:bg-[#fafbfc]">
                                <td className="px-6 py-4">
                                  <button type="button" className="max-w-[220px] truncate text-left font-bold text-[#101828] hover:text-[#c91f2b]" onClick={() => handleViewSurvey(survey)}>
                                    {survey.client_name}
                                  </button>
                                </td>
                                <td className="px-6 py-4">
                                  <span className="block max-w-[260px] truncate font-medium text-[#344054]">{survey.company || "—"}</span>
                                  <span className="mt-1 block max-w-[260px] truncate text-xs text-[#667085]">{survey.client_email || "—"}</span>
                                </td>
                                <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-[#475467]">
                                  {new Date(survey.created_at).toLocaleDateString("pt-BR")}
                                </td>
                                <td className="px-6 py-4">
                                  <span className={`inline-flex rounded-full px-3 py-1.5 text-sm font-bold ${survey.overall_score >= 8 ? "bg-[#e7f8ef] text-[#067647]" : survey.overall_score >= 6 ? "bg-[#fff4e5] text-[#b54708]" : "bg-[#fff0f0] text-[#b42318]"}`}>
                                    {Number(survey.overall_score ?? 0).toFixed(1)}<span className="ml-0.5 text-xs">/10</span>
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${realStatus === "resolved" ? "bg-[#e7f8ef] text-[#067647]" : realStatus === "critical" ? "bg-[#fff0f0] text-[#b42318]" : "bg-[#fff4e5] text-[#b54708]"}`}>
                                    <span className={`h-2 w-2 rounded-full ${realStatus === "resolved" ? "bg-[#12a150]" : realStatus === "critical" ? "bg-[#e04444]" : "bg-[#f79009]"}`} />
                                    {realStatus === "resolved" ? "Resolvido" : realStatus === "critical" ? "Crítica" : "Pendente"}
                                  </span>
                                </td>
                                <td className="px-6 py-3">
                                  <div className="flex justify-end gap-1">
                                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9 rounded-full text-[#344054] hover:bg-slate-100" onClick={() => handleViewSurvey(survey)} title="Ver pesquisa" aria-label={`Ver pesquisa de ${survey.client_name}`}>
                                      <Eye className="h-4 w-4" />
                                    </Button>
                                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9 rounded-full text-[#344054] hover:bg-slate-100" onClick={(e) => handlePrintSurvey(survey, e)} title="Imprimir pesquisa" aria-label={`Imprimir pesquisa de ${survey.client_name}`}>
                                      <Printer className="h-4 w-4" />
                                    </Button>
                                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9 rounded-full text-[#344054] hover:bg-red-50 hover:text-red-600" onClick={() => setSurveyToDelete(survey)} title="Excluir pesquisa" aria-label={`Excluir pesquisa de ${survey.client_name}`}>
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {paginatedSurveys.length === 0 && (
                            <tr>
                              <td colSpan={6} className="px-6 py-14 text-center">
                                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#fff1f2]">
                                  <FileText className="h-7 w-7 text-[#c91f2b]" />
                                </div>
                                <h3 className="mb-2 text-lg font-black text-[#202a3a]">Nenhuma pesquisa encontrada</h3>
                                <p className="text-sm text-[#667085]">Tente ajustar seus filtros de busca.</p>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-col gap-3 border-t border-[#eaecf0] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <p className="text-sm font-medium text-[#667085]">
                        Mostrando{" "}
                        <span className="font-bold text-[#101828]">{filteredSurveys.length ? (surveyPage - 1) * surveysPerPage + 1 : 0} a {Math.min(surveyPage * surveysPerPage, filteredSurveys.length)}</span>
                        {" "}de <span className="font-bold text-[#101828]">{filteredSurveys.length}</span> pesquisas
                      </p>
                      {totalSurveyPages > 1 && (
                        <nav className="flex items-center justify-end gap-2" aria-label="Paginação das pesquisas">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 rounded-xl border-0 bg-white shadow-sm"
                            disabled={surveyPage === 1}
                            onClick={() => setSurveyPage((page) => Math.max(1, page - 1))}
                            aria-label="Página anterior"
                          >
                            <ArrowLeft className="h-4 w-4" />
                          </Button>
                          {Array.from({ length: totalSurveyPages }, (_, index) => index + 1).map((page) => (
                            <Button
                              key={page}
                              type="button"
                              variant="outline"
                              className={`h-9 min-w-9 rounded-xl border-0 px-3 shadow-sm ${surveyPage === page ? "bg-[#c91f2b] text-white hover:bg-[#b91c1c]" : "bg-white text-[#344054]"}`}
                              onClick={() => setSurveyPage(page)}
                              aria-current={surveyPage === page ? "page" : undefined}
                            >
                              {page}
                            </Button>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 rounded-xl border-0 bg-white shadow-sm"
                            disabled={surveyPage === totalSurveyPages}
                            onClick={() => setSurveyPage((page) => Math.min(totalSurveyPages, page + 1))}
                            aria-label="Próxima página"
                          >
                            <ChevronDown className="h-4 w-4 -rotate-90" />
                          </Button>
                        </nav>
                      )}
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === "analytics" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      { label: "Satisfação Média", value: getOverallAverageScore(), suffix: "/10", icon: Target, color: "bg-[#f0445b]", trend: "Média geral" },
                      { label: "Taxa de Resolução", value: getResolutionRate(), suffix: "%", icon: CheckCircle2, color: "bg-[#22b573]", trend: `${getResolvedSurveys().length} pesquisas resolvidas` },
                      { label: "Clientes Avaliados", value: getTotalClients(), icon: Users, color: "bg-[#8350ed]", trend: `${surveys.length} pesquisas recebidas` },
                      { label: "Tempo Médio", value: getAverageResolutionTime(), suffix: " dias", icon: Clock, color: "bg-[#f79009]", trend: "Para tratar itens pendentes" },
                    ].map((metric) => (
                      <Card key={metric.label} className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                        <div className="flex items-center gap-4">
                          <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${metric.color} text-white shadow-lg`}>
                            <metric.icon className="h-6 w-6" />
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-[#475467]">{metric.label}</p>
                            <p className="text-3xl font-black text-[#101828]">{metric.value}<span className="text-sm font-bold text-[#667085]">{metric.suffix}</span></p>
                          </div>
                        </div>
                        <p className="mt-4 text-xs font-semibold text-[#667085]">{metric.trend}</p>
                      </Card>
                    ))}
                  </div>

                  {departmentScores.length > 0 && (
                    <>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <h3 className="flex items-center gap-2 text-lg font-black text-[#202a3a]">
                              <BarChart3 className="h-5 w-5 text-[#ed1c24]" />
                              Desempenho por Departamento
                            </h3>
                            <div className="flex rounded-xl bg-[#f4f5f7] p-1">
                              {([
                                ["score", "Por Nota"],
                                ["quantity", "Por Quantidade"],
                                ["percentage", "Por Percentual"],
                              ] as const).map(([metric, label]) => (
                                <button
                                  key={metric}
                                  type="button"
                                  onClick={() => setDepartmentMetric(metric)}
                                  className={`rounded-lg px-2.5 py-2 text-[11px] font-bold sm:px-3 ${departmentMetric === metric ? "bg-[#c91f2b] text-white shadow-sm" : "text-[#4b5565]"}`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={departmentChartData} margin={{ top: 12, right: 10, left: -20, bottom: 4 }}>
                              <defs>
                                <linearGradient id="barGradient0" x1="0" y1="0" x2="1" y2="0">
                                  <stop offset="0%" stopColor="#6366f1" />
                                  <stop offset="100%" stopColor="#8b5cf6" />
                                </linearGradient>
                                <linearGradient id="barGradient1" x1="0" y1="0" x2="1" y2="0">
                                  <stop offset="0%" stopColor="#0ea5e9" />
                                  <stop offset="100%" stopColor="#06b6d4" />
                                </linearGradient>
                                <linearGradient id="barGradient2" x1="0" y1="0" x2="1" y2="0">
                                  <stop offset="0%" stopColor="#10b981" />
                                  <stop offset="100%" stopColor="#34d399" />
                                </linearGradient>
                                <linearGradient id="barGradient3" x1="0" y1="0" x2="1" y2="0">
                                  <stop offset="0%" stopColor="#f59e0b" />
                                  <stop offset="100%" stopColor="#fbbf24" />
                                </linearGradient>
                                <linearGradient id="barGradient4" x1="0" y1="0" x2="1" y2="0">
                                  <stop offset="0%" stopColor="#ef4444" />
                                  <stop offset="100%" stopColor="#f87171" />
                                </linearGradient>
                                <linearGradient id="barGradient5" x1="0" y1="0" x2="1" y2="0">
                                  <stop offset="0%" stopColor="#ec4899" />
                                  <stop offset="100%" stopColor="#f472b6" />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={true} vertical={false} />
                              <YAxis 
                                stroke="#888"
                                domain={departmentMetric === "score" ? [0, 10] : [0, "auto"]}
                                tick={{ fill: "#64748b", fontSize: 11 }}
                                axisLine={{ stroke: "#e2e8f0" }}
                              />
                              <XAxis dataKey="departamento" tick={{ fill: "#344054", fontSize: 11, fontWeight: 600 }} axisLine={{ stroke: "#e2e8f0" }} />
                              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }} />
                              <Bar 
                                dataKey="chartValue"
                                radius={[8, 8, 0, 0]}
                                animationDuration={1200}
                                animationEasing="ease-out"
                                name={departmentMetric === "score" ? "Nota" : departmentMetric === "quantity" ? "Quantidade" : "Percentual"}
                              >
                                {departmentScores.map((_, index) => (
                                  <Cell key={`cell-${index}`} fill={`url(#barGradient${index % 6})`} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                          <div className="flex flex-wrap justify-center gap-3 mt-4">
                            {departmentChartData.map((dept, index) => {
                              const colors = ['#8b5cf6', '#06b6d4', '#34d399', '#fbbf24', '#f87171', '#f472b6'];
                              return (
                                <div key={index} className="flex items-center gap-2 rounded-xl border border-[#eaecf0] bg-[#f9fafb] px-3 py-1.5">
                                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[index % 6] }} />
                                  <span className="text-xs font-medium text-[#475467]">{dept.departamento}</span>
                                  <span className="text-xs font-bold text-[#101828]">{departmentMetric === "score" ? dept.chartValue.toFixed(1) : departmentMetric === "percentage" ? `${dept.chartValue.toFixed(1)}%` : dept.chartValue}</span>
                                </div>
                              );
                            })}
                          </div>
                        </Card>

                        <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                          <h3 className="mb-4 flex items-center gap-2 text-lg font-black text-[#202a3a]">
                            <PieChartIcon className="h-5 w-5 text-[#ed1c24]" />
                            Distribuição de Notas
                          </h3>
                          <div className="relative">
                          <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                              <defs>
                                <filter id="ratingPieShadow" height="130%">
                                  <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.25"/>
                                </filter>
                              </defs>
                              <Pie
                                data={ratingDistribution}
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={95}
                                paddingAngle={3}
                                dataKey="value"
                                labelLine={false}
                                label={renderCustomizedLabel}
                                animationBegin={0}
                                animationDuration={1200}
                                animationEasing="ease-out"
                                style={{ filter: 'url(#ratingPieShadow)' }}
                              >
                                {ratingDistribution.map((entry, index) => (
                                  <Cell 
                                    key={`cell-${index}`} 
                                    fill={entry.color}
                                    stroke="#fff"
                                    strokeWidth={2}
                                  />
                                ))}
                              </Pie>
                              <Tooltip content={<CustomPieTooltip />} />
                            </PieChart>
                          </ResponsiveContainer>
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                              <span className="text-3xl font-black text-[#101828]">{getOverallAverageScore()}</span>
                              <span className="text-xs font-medium text-[#667085]">Média</span>
                            </div>
                          </div>
                          <div className="flex justify-center gap-3 flex-wrap mt-4">
                            {ratingDistribution.map((entry, index) => (
                              <div key={index} className="flex items-center gap-2 rounded-xl border border-[#eaecf0] bg-[#f9fafb] px-3 py-1.5 transition-colors hover:bg-[#f2f4f7]">
                                <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: entry.color }} />
                                <span className="text-xs font-medium text-[#475467]">{entry.name.split(' ')[0]}</span>
                                <span className="text-xs font-bold text-[#101828]">{entry.value}</span>
                              </div>
                            ))}
                          </div>
                        </Card>
                      </div>

                      <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                        <div className="mb-5">
                          <h3 className="flex items-center gap-2 text-lg font-black text-[#202a3a]">
                            <Target className="h-5 w-5 text-[#ed1c24]" />
                            Indicadores de desempenho
                          </h3>
                          <p className="mt-1 text-sm text-[#667085]">Acompanhamento dos principais resultados do sistema.</p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                          {[
                            { label: "Taxa de resolução", value: Number(getResolutionRate()), display: `${getResolutionRate()}%`, color: "#22b573" },
                            { label: "Satisfação", value: Number(getOverallAverageScore()) * 10, display: `${getOverallAverageScore()}/10`, color: "#2877e8" },
                            { label: "Engajamento", value: Math.min((surveys.length / 10) * 100, 100), display: `${surveys.length} pesquisas`, color: "#8350ed" },
                          ].map((metric) => (
                            <div key={metric.label} className="rounded-xl border border-[#eaecf0] bg-[#f9fafb] p-4">
                              <div className="mb-3 flex items-center justify-between gap-3">
                                <span className="text-sm font-semibold text-[#475467]">{metric.label}</span>
                                <span className="text-sm font-black text-[#101828]">{metric.display}</span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-[#e4e7ec]">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${Math.max(0, Math.min(metric.value, 100))}%`, backgroundColor: metric.color }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </Card>
                    </>
                  )}

                  {surveys.length > 0 && (
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
                      <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)] xl:col-span-1">
                        <h3 className="mb-3 flex items-center gap-2 text-lg font-black text-[#202a3a]">
                          <Activity className="h-5 w-5 text-[#ed1c24]" />
                          Evolução da Satisfação
                        </h3>
                        <ResponsiveContainer width="100%" height={210}>
                          <AreaChart data={satisfactionTrend.slice(-3)} margin={{ top: 12, right: 8, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="analyticsSatisfaction" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#ef3d4d" stopOpacity={0.25} />
                                <stop offset="100%" stopColor="#ef3d4d" stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e8ebf1" />
                            <XAxis dataKey="mes" tick={{ fill: "#667085", fontSize: 11 }} />
                            <YAxis domain={[0, 10]} tick={{ fill: "#667085", fontSize: 11 }} />
                            <Tooltip content={<CustomTooltip />} />
                            <Area type="monotone" dataKey="nota" name="Nota Média" stroke="#ef3d4d" strokeWidth={3} fill="url(#analyticsSatisfaction)" dot={{ fill: "#ef3d4d", r: 4, stroke: "#fff", strokeWidth: 2 }} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </Card>

                      <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                        <h3 className="mb-3 flex items-center gap-2 text-lg font-black text-[#202a3a]">
                          <Target className="h-5 w-5 text-[#f79009]" />
                          Principais Indicadores
                        </h3>
                        {[
                          { label: "Satisfação média", value: `${getOverallAverageScore()}/10`, icon: TrendingUp, color: "text-[#22b573]" },
                          { label: "Pesquisas resolvidas", value: `${getResolvedSurveys().length} de ${surveys.length}`, icon: CheckCircle2, color: "text-[#22b573]" },
                          { label: "Tempo médio de resolução", value: `${getAverageResolutionTime()} dias`, icon: Clock, color: "text-[#f79009]" },
                        ].map((item) => (
                          <div key={item.label} className="flex items-center justify-between border-b border-[#eaecf0] py-3 last:border-0">
                            <span className="flex items-center gap-2 text-sm font-medium text-[#344054]">
                              <item.icon className={`h-4 w-4 ${item.color}`} />
                              {item.label}
                            </span>
                            <span className="text-right text-sm font-black text-[#101828]">{item.value}</span>
                          </div>
                        ))}
                      </Card>

                      <Card className="rounded-[14px] border-0 bg-white p-5 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="flex items-center gap-2 text-lg font-black text-[#202a3a]">
                            <Lightbulb className="h-5 w-5 text-[#f79009]" />
                            Insights
                          </h3>
                          <button type="button" onClick={() => setActiveTab("surveys")} className="text-xs font-bold text-[#ed1c24]">Ver pesquisas →</button>
                        </div>
                        <div className="space-y-4 text-sm text-[#344054]">
                          <p className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22b573]" />A satisfação média está em {getOverallAverageScore()}/10.</p>
                          {departmentScores.length > 0 && (
                            <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#f79009]" />Menor nota: {departmentScores[departmentScores.length - 1].departamento} ({departmentScores[departmentScores.length - 1].nota.toFixed(1)}).</p>
                          )}
                          <p className="flex items-start gap-2"><Activity className="mt-0.5 h-4 w-4 shrink-0 text-[#8350ed]" />{getResolvedSurveys().length} de {surveys.length} pesquisas estão resolvidas.</p>
                        </div>
                      </Card>
                    </div>
                  )}

                  {departmentScores.length === 0 && (
                    <Card className="rounded-[14px] border border-[#e4e7ec] bg-white p-10 text-center shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#fff1f2]">
                        <BarChart3 className="h-7 w-7 text-[#c91f2b]" />
                      </div>
                      <h3 className="mb-2 text-lg font-black text-[#202a3a]">Aguardando dados</h3>
                      <p className="text-sm text-[#667085]">As análises por departamento aparecerão assim que houver pesquisas respondidas com esses dados.</p>
                    </Card>
                  )}
                </div>
              )}

              {activeTab === "settings" && (
                <div className="space-y-5">
                  <Card className="relative overflow-hidden rounded-[18px] border border-[#f3adb8] bg-gradient-to-r from-[#fff0f2] via-[#ffe3e8] to-[#f8d3db] p-5 shadow-[0_8px_24px_rgba(36,56,89,.10)] sm:p-6 md:p-8">
                    <FolderOpen aria-hidden="true" className="pointer-events-none absolute -bottom-8 right-8 h-28 w-28 text-[#ed1c24]/15 sm:right-16 sm:h-36 sm:w-36" />
                    <div className="relative flex items-center gap-4 sm:gap-5">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#ed1c24] text-white shadow-lg shadow-red-500/25 sm:h-16 sm:w-16">
                        <Download className="h-7 w-7 sm:h-8 sm:w-8" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xl font-black text-[#101828] md:text-2xl">Arquivos sempre à mão</h2>
                        <p className="mt-1 max-w-2xl text-sm text-[#344054] md:text-base">Baixe formulários, modelos e relatórios do sistema de forma rápida e segura.</p>
                      </div>
                    </div>
                  </Card>

                  <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                    <div className="flex flex-wrap gap-2">
                      {([
                        ["all", "Todos", LayoutGrid],
                        ["forms", "Formulários", FileText],
                        ["models", "Modelos", Package],
                        ["reports", "Relatórios", BarChart3],
                        ["manuals", "Manuais", BookOpen],
                      ] as const).map(([category, label, Icon]) => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setSettingsCategory(category)}
                          aria-pressed={settingsCategory === category}
                          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-all ${settingsCategory === category ? "border-[#c91f2b] bg-[#c91f2b] text-white shadow-md shadow-red-500/20" : "border-[#e4e7ec] bg-white/95 text-[#344054] shadow-sm hover:border-[#f3b4bd] hover:bg-[#fff8f9]"}`}
                        >
                          <Icon className="h-4 w-4" />
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="relative w-full xl:max-w-md">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#667085]" />
                      <Input
                        value={settingsSearchTerm}
                        onChange={(event) => setSettingsSearchTerm(event.target.value)}
                        placeholder="Buscar por nome do arquivo..."
                        className="h-12 rounded-xl border border-[#e4e7ec] bg-white/95 pl-12 text-[#202a3a] shadow-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_250px]">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
                      {filteredSettingsResources.map((resource) => (
                          <Card key={resource.name} className="flex min-h-[174px] flex-col justify-between rounded-[16px] border border-[#eaecf0] bg-white/95 p-4 shadow-[0_6px_20px_rgba(36,56,89,.08)] transition-all hover:-translate-y-0.5 hover:shadow-lg sm:p-5">
                            <div className="flex items-start gap-4">
                              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-md ${resource.type === "PDF" ? "bg-[#f0445b]" : resource.type === "XLSX" ? "bg-[#12a76a]" : "bg-[#2877e8]"}`}>
                                {resource.action === "link" ? <Link2 className="h-6 w-6" /> : resource.type === "XLSX" ? <span className="text-xs font-black">XLSX</span> : <FileDown className="h-6 w-6" />}
                              </span>
                              <div className="min-w-0">
                                <h3 className="font-black text-[#101828]">{resource.name}</h3>
                                <p className="mt-1 text-sm leading-5 text-[#475467]">{resource.description}</p>
                              </div>
                            </div>
                            <div className="mt-5 flex items-center justify-between border-t border-[#eaecf0] pt-3">
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475467]">
                                <span className="h-2.5 w-2.5 rounded-full bg-[#2da44e]" />
                                Disponível agora
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isExporting && (resource.action === "excel" || resource.action === "pdf")}
                                onClick={() => {
                                  if (resource.action === "template") {
                                    setActiveTab("documents");
                                    setDocumentsTab("models");
                                  } else if (resource.action === "link") {
                                    void handleCopySurveyLink();
                                  } else if (resource.action === "excel") {
                                    setExportDialogFormat("excel");
                                  } else {
                                    setExportDialogFormat("pdf");
                                  }
                                }}
                                className="rounded-xl border-[#d0d5dd] font-bold text-[#101828] shadow-sm hover:border-[#ed1c24] hover:text-[#c91f2b]"
                              >
                                {resource.action === "template" ? "Ver modelo" : resource.action === "link" ? "Copiar link" : "Baixar"}
                                {resource.action === "link" ? <Link2 className="ml-2 h-4 w-4" /> : <Download className="ml-2 h-4 w-4" />}
                              </Button>
                            </div>
                          </Card>
                        ))}
                      {filteredSettingsResources.length === 0 && (
                        <Card className="col-span-full p-10 text-center text-sm text-[#667085]">
                          {settingsCategory === "manuals" ? "Não há manuais cadastrados para download no momento." : "Nenhum arquivo corresponde à busca."}
                        </Card>
                      )}
                    </div>
                    <Card className="rounded-[16px] border border-[#e4e7ec] bg-white/95 p-5 shadow-[0_6px_20px_rgba(36,56,89,.08)]">
                      <div className="flex items-center gap-2 text-lg font-black text-[#101828]">
                        <Info className="h-5 w-5" />
                        Informações
                      </div>
                      <p className="mt-3 text-sm leading-6 text-[#475467]">Os arquivos disponíveis são gerados pelo sistema ou direcionam para recursos ativos.</p>
                      <div className="my-5 border-t border-[#eaecf0]" />
                      <div className="flex items-center gap-2 font-bold text-[#101828]">
                        <Headphones className="h-5 w-5 text-[#ed1c24]" />
                        Suporte
                      </div>
                      <p className="mt-2 text-sm text-[#475467]">Em caso de dúvidas, entre em contato com o administrador do sistema.</p>
                      <Button type="button" variant="outline" className="mt-4 w-full rounded-full border-[#ed1c24] text-[#c91f2b] hover:bg-[#fff1f2]" onClick={() => toast.info("Entre em contato com o administrador do sistema.")}>
                        <Headphones className="mr-2 h-4 w-4" />
                        Falar com suporte →
                      </Button>
                    </Card>
                  </div>

                  <Card className="rounded-[18px] border border-[#e7eaf0] bg-white/95 p-4 shadow-[0_8px_24px_rgba(36,56,89,.10)] sm:p-5">
                    <h3 className="mb-4 flex items-center gap-2 text-lg font-black text-[#101828]">
                      <BarChart3 className="h-5 w-5 text-[#ed1c24]" />
                      Visão do sistema
                    </h3>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                      {[
                        { label: "Total de pesquisas", value: surveys.length, icon: Search, color: "bg-[#dbeafe] text-[#1463c6]" },
                        { label: "Clientes únicos", value: getTotalClients(), icon: Users, color: "bg-[#e9eaf0] text-[#344054]" },
                        { label: "Testes resolvidos", value: allSurveyItems.filter((item) => item.resolved_at).length, icon: CircleCheck, color: "bg-[#dcfce7] text-[#219653]" },
                        {
                          label: "Críticos pendentes",
                          value: allSurveyItems.filter((item) =>
                            !item.resolved_at &&
                            !isBinaryQuestion(item.question_text) &&
                            normalizeRating(item.rating) === 2.5
                          ).length,
                          icon: AlertTriangle,
                          color: "bg-[#ffedd5] text-[#f97316]",
                        },
                      ].map((stat) => (
                        <div key={stat.label} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#eaecf0] bg-[#f9fafb] p-3 sm:p-4">
                          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${stat.color}`}>
                            <stat.icon className="h-6 w-6" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-2xl font-black text-[#101828]">{stat.value}</p>
                            <p className="text-sm font-medium text-[#667085]">{stat.label}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === "documents" && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                      <div className="group relative overflow-hidden rounded-[18px] border border-[#f7c8ce] bg-gradient-to-br from-[#fff4f5] to-[#ffe5e8] p-6 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                        <div className="flex items-start gap-4 mb-4">
                          <div className="p-3 rounded-xl bg-[#ed1c24] shadow-lg shadow-red-500/30 group-hover:scale-110 transition-transform">
                            <FileText className="h-6 w-6 text-white" />
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-[#202a3a]">Documentos e Modelos</p>
                            <p className="text-sm text-[#475467] mb-2">Baixe modelos de formulários e documentos do sistema.</p>
                            <p className="text-xs text-[#667085]">
                              Modelo do formulário de pesquisa de satisfação utilizado para coletar feedback dos clientes.
                            </p>
                          </div>
                        </div>
                        <Button 
                          ref={surveyTemplateButtonRef}
                          onClick={async () => {
                            const doc = new jsPDF();
                            const pageWidth = doc.internal.pageSize.getWidth();
                            const pageHeight = doc.internal.pageSize.getHeight();
                            const margin = 20;
                            let y = margin;

                            // Header - fundo branco com logo
                            doc.setFillColor(255, 255, 255);
                            doc.rect(0, 0, pageWidth, 35, 'F');
                            
                            const logoImg = new Image();
                            const logoLoaded = await new Promise<boolean>((resolve) => {
                              logoImg.onload = () => resolve(true);
                              logoImg.onerror = () => resolve(false);
                              logoImg.src = tecnoIsoLogo;
                            });
                            if (logoLoaded) {
                              doc.addImage(logoImg, 'PNG', margin, 8, 50, 18);
                            } else {
                              doc.setTextColor(0, 82, 155);
                              doc.setFontSize(18);
                              doc.setFont('helvetica', 'bold');
                              doc.text('TecnoISO', margin, 20);
                            }
                            
                            doc.setTextColor(100, 100, 100);
                            doc.setFontSize(10);
                            doc.setFont('helvetica', 'normal');
                            doc.text('FRSGQ 026 Rev. 02', pageWidth - margin, 18, { align: 'right' });

                            y = 50;

                            // Title
                            doc.setTextColor(0, 0, 0);
                            doc.setFontSize(16);
                            doc.setFont('helvetica', 'bold');
                            doc.text('Questionário Pesquisa de Satisfação', pageWidth / 2, y, { align: 'center' });
                            y += 15;

                            // Info section
                            doc.setFontSize(10);
                            doc.setFont('helvetica', 'normal');
                            doc.setDrawColor(200, 200, 200);
                            doc.setFillColor(248, 248, 248);
                            doc.roundedRect(margin, y, pageWidth - 2 * margin, 25, 3, 3, 'FD');
                            y += 8;
                            doc.text('Empresa: ____________________________________', margin + 5, y);
                            y += 8;
                            doc.text('Nome: _______________________________________', margin + 5, y);
                            y += 8;
                            doc.text('E-mail: ______________________________________', margin + 5, y);
                            y += 18;

                            // Questions
                            const questions = [
                              { num: 1, text: 'Área Comercial - Como você avalia o retorno de e-mails, a agilidade nas respostas e o suporte telefônico da nossa equipe comercial?' },
                              { num: 2, text: 'Atendimento e Recepção - Como você classifica o atendimento telefônico e a recepção presencial de clientes em nossa empresa?' },
                              { num: 3, text: 'Centro de Operações e Logística - Como você avalia a agilidade nas informações e a eficiência na entrega ou retirada de equipamentos?' },
                              { num: 4, text: 'Manutenção - Como você avalia a qualidade do serviço de manutenção e a limpeza dos equipamentos após o reparo?' },
                              { num: 5, text: 'Calibração e Limpeza - Como você classifica o serviço de calibração e limpeza dos equipamentos?' },
                              { num: 6, text: 'Certificados - Como você avalia o prazo de entrega dos certificados após a calibração?' },
                              { num: 7, text: 'Satisfação Geral - Você recomendaria a Tecnoiso para outras empresas ou parceiros comerciais?', isBinary: true }
                            ];

                            questions.forEach((q, index) => {
                              if (y > pageHeight - 60) {
                                doc.addPage();
                                y = margin;
                              }

                              doc.setFillColor(248, 248, 248);
                              const boxHeight = q.isBinary ? 35 : 45;
                              doc.roundedRect(margin, y, pageWidth - 2 * margin, boxHeight, 3, 3, 'F');

                              doc.setFontSize(10);
                              doc.setFont('helvetica', 'bold');
                              doc.setTextColor(200, 30, 30);
                              doc.text(`${q.num}.`, margin + 5, y + 8);

                              doc.setFont('helvetica', 'normal');
                              doc.setTextColor(0, 0, 0);
                              const lines = doc.splitTextToSize(q.text, pageWidth - 2 * margin - 15);
                              doc.text(lines, margin + 15, y + 8);

                              const optionsY = y + 8 + (lines.length * 4) + 8;
                              doc.setFontSize(9);
                              
                              if (q.isBinary) {
                                const options = ['( ) Sim', '( ) Não'];
                                const optionsText = options.join('          ');
                                doc.text(optionsText, margin + 15, optionsY);
                              } else {
                                const options = ['( ) Ótimo', '( ) Bom', '( ) Regular', '( ) Ruim'];
                                const optionsText = options.join('     ');
                                doc.text(optionsText, margin + 15, optionsY);
                              }

                              y += boxHeight + 8;
                            });

                            // Comments section
                            if (y > pageHeight - 50) {
                              doc.addPage();
                              y = margin;
                            }

                            doc.setFontSize(10);
                            doc.setFont('helvetica', 'bold');
                            doc.setTextColor(0, 0, 0);
                            doc.text('Comentários Adicionais:', margin, y);
                            y += 5;
                            doc.setDrawColor(200, 200, 200);
                            doc.line(margin, y, pageWidth - margin, y);
                            y += 10;
                            doc.line(margin, y, pageWidth - margin, y);
                            y += 10;
                            doc.line(margin, y, pageWidth - margin, y);
                            y += 10;
                            doc.line(margin, y, pageWidth - margin, y);

                            // Footer
                            doc.setFontSize(8);
                            doc.setFont('helvetica', 'italic');
                            doc.setTextColor(128, 128, 128);
                            doc.text('Obrigado pela sua colaboração!', pageWidth / 2, pageHeight - 15, { align: 'center' });
                            doc.text('Tecnoiso - Sistema de Gestão da Qualidade', pageWidth / 2, pageHeight - 10, { align: 'center' });

                            doc.save('FRSGQ-026_Questionário_Pesquisa_Satisfação.pdf');
                            toast.success('Documento baixado com sucesso!');
                          }}
                          className="bg-[#c91f2b] hover:bg-[#b91c1c] text-white shadow-lg shadow-red-500/30 rounded-xl px-6"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Baixar Modelos
                        </Button>
                      </div>

                      <div className="group relative overflow-hidden rounded-[18px] border border-[#d9d4ff] bg-gradient-to-br from-[#f7f6ff] to-[#ebe9ff] p-6 shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                        <div className="flex items-start gap-4 mb-4">
                          <div className="p-3 rounded-xl bg-[#6741e8] shadow-lg shadow-indigo-500/30 group-hover:scale-110 transition-transform">
                            <Activity className="h-6 w-6 text-white" />
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-[#202a3a]">Links de Pesquisa</p>
                            <p className="text-sm text-[#475467] mb-2">Compartilhe o link para realizar pesquisas online.</p>
                            <p className="text-xs text-[#667085]">
                              Link para enviar aos clientes preencherem a pesquisa de satisfação online.
                            </p>
                          </div>
                        </div>
                        <Button 
                          onClick={handleCopySurveyLink}
                          variant="outline"
                          className="w-full border-[#b8adff] bg-white/70 text-[#4935b5] hover:bg-white rounded-xl px-6"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Copiar Link da Pesquisa
                        </Button>
                      </div>
                    </div>
                    <Card className="overflow-hidden rounded-[18px] border-0 bg-white shadow-[0_8px_24px_rgba(36,56,89,.08)]">
                      <div className="flex flex-col gap-3 border-b border-[#eaecf0] p-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          {([
                            ["mine", "Meus Documentos"],
                            ["models", "Modelos"],
                            ["history", "Histórico"],
                          ] as const).map(([tab, label]) => (
                            <button
                              key={tab}
                              type="button"
                              onClick={() => setDocumentsTab(tab)}
                              className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors ${documentsTab === tab ? "bg-[#fff0f1] text-[#c91f2b]" : "text-[#475467] hover:bg-slate-50"}`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        {documentsTab !== "history" && (
                          <div className="relative w-full lg:max-w-sm">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                            <Input
                              value={documentSearchTerm}
                              onChange={(event) => setDocumentSearchTerm(event.target.value)}
                              placeholder="Buscar por nome do arquivo..."
                              className="h-10 rounded-xl border-[#eaecf0] pl-9"
                            />
                          </div>
                        )}
                      </div>
                      {documentsTab === "history" ? (
                        <div className="p-12 text-center">
                          <Clock className="mx-auto mb-3 h-9 w-9 text-[#98a2b3]" />
                          <p className="font-bold text-[#344054]">Histórico indisponível</p>
                          <p className="mt-1 text-sm text-[#667085]">O sistema ainda não registra downloads anteriores.</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[720px] text-left">
                            <thead className="bg-[#f8f9fc] text-xs font-bold uppercase text-[#667085]">
                              <tr>
                                <th className="px-5 py-3">Nome</th>
                                <th className="px-5 py-3">Tipo</th>
                                <th className="px-5 py-3">Descrição</th>
                                <th className="px-5 py-3">Disponibilidade</th>
                                <th className="px-5 py-3 text-right">Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#eaecf0] text-sm">
                              {([
                                { name: "FRSGQ_026_Pesquisa_Satisfacao.pdf", type: "PDF", description: "Modelo do formulário de pesquisa de satisfação", action: "download" },
                                ...(documentsTab === "mine" ? [{ name: "Link da Pesquisa", type: "LINK", description: "Endereço público para responder à pesquisa", action: "link" }] : []),
                              ] as const)
                                .filter((document) => `${document.name} ${document.description}`.toLowerCase().includes(documentSearchTerm.toLowerCase()))
                                .map((document) => (
                                  <tr key={document.name} className="hover:bg-[#fcfcfd]">
                                    <td className="px-5 py-4 font-bold text-[#101828]">{document.name}</td>
                                    <td className="px-5 py-4">
                                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${document.type === "PDF" ? "bg-[#fee4e2] text-[#b42318]" : "bg-[#eef4ff] text-[#3538cd]"}`}>{document.type}</span>
                                    </td>
                                    <td className="px-5 py-4 text-[#475467]">{document.description}</td>
                                    <td className="px-5 py-4 text-[#475467]">Disponível</td>
                                    <td className="px-5 py-4">
                                      <div className="flex justify-end gap-1">
                                        <Button type="button" variant="ghost" size="icon" className="h-9 w-9 rounded-lg text-[#344054] hover:bg-slate-100" title={document.action === "download" ? "Baixar modelo" : "Abrir pesquisa"} aria-label={document.action === "download" ? "Baixar modelo" : "Abrir pesquisa"} onClick={() => document.action === "download" ? surveyTemplateButtonRef.current?.click() : navigate("/survey")}>
                                          {document.action === "download" ? <Download className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </Button>
                                        {document.action === "link" && (
                                          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 rounded-lg text-[#344054] hover:bg-slate-100" title="Copiar link da pesquisa" aria-label="Copiar link da pesquisa" onClick={handleCopySurveyLink}>
                                            <FileDown className="h-4 w-4" />
                                          </Button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                          {documentsTab === "mine" && documentSearchTerm === "" && (
                            <div className="flex justify-end border-t border-[#eaecf0] px-5 py-3 text-xs text-[#667085]">2 recursos disponíveis</div>
                          )}
                        </div>
                      )}
                    </Card>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <Dialog
        open={exportDialogFormat !== null}
        onOpenChange={(open) => {
          if (!open && !isExporting) setExportDialogFormat(null);
        }}
      >
        <DialogContent className="max-w-xl rounded-2xl border-0 bg-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-[#101828]">
              Preparar relatório {exportDialogFormat === "excel" ? "Excel" : "PDF"}
            </DialogTitle>
            <DialogDescription className="text-[#667085]">
              Escolha o período e a prioridade que deseja incluir no documento.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="exportStartDate" className="flex items-center gap-2 text-sm font-medium text-[#344054]">
                  <Calendar className="h-4 w-4 text-[#c91f2b]" />
                  Data inicial
                </Label>
                <Input
                  id="exportStartDate"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="h-11 rounded-xl border-[#e4e7ec]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="exportEndDate" className="flex items-center gap-2 text-sm font-medium text-[#344054]">
                  <Calendar className="h-4 w-4 text-[#c91f2b]" />
                  Data final
                </Label>
                <Input
                  id="exportEndDate"
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="h-11 rounded-xl border-[#e4e7ec]"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-[#344054]">Prioridade</p>
              <div className="flex flex-wrap gap-2">
                {([
                  ["all", "Todas"],
                  ["critical", "Apenas Críticas"],
                  ["non-critical", "Apenas Não Críticas"],
                ] as const).map(([filter, label]) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setExportFilter(filter)}
                    className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${exportFilter === filter ? "bg-[#c91f2b] text-white shadow-md shadow-red-500/20" : "bg-[#f2f4f7] text-[#344054] hover:bg-[#fff1f2]"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <p className="rounded-xl bg-[#f9fafb] px-4 py-3 text-sm text-[#475467]">
              {startDate && endDate
                ? `Período: ${formatDateInput(startDate)} até ${formatDateInput(endDate)}`
                : startDate
                ? `A partir de ${formatDateInput(startDate)}`
                : endDate
                ? `Até ${formatDateInput(endDate)}`
                : "Todos os registros"}
              <span className="mx-2">·</span>
              <span className="font-medium">Prioridade: {exportFilter === "all" ? "Todas" : exportFilter === "critical" ? "Críticas" : "Não Críticas"}</span>
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isExporting}
              onClick={() => setExportDialogFormat(null)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={isExporting}
              onClick={() => void confirmExport()}
              className="rounded-xl bg-[#c91f2b] text-white hover:bg-[#a91722]"
            >
              <Download className="mr-2 h-4 w-4" />
              {isExporting ? "Gerando..." : "Baixar relatório"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedSurvey} onOpenChange={() => setSelectedSurvey(null)}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 border-0 shadow-2xl rounded-2xl">
          <DialogHeader className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <DialogTitle className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600">
                <User className="h-5 w-5 text-white" />
              </div>
              {selectedSurvey?.client_name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Empresa</p>
                <p className="font-bold text-slate-900 dark:text-white">{selectedSurvey?.company}</p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">E-mail</p>
                <p className="font-bold text-slate-900 dark:text-white text-sm">{selectedSurvey?.client_email}</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/30 rounded-xl">
                <p className="text-xs text-blue-600 dark:text-blue-400 uppercase tracking-wider font-medium mb-1">Nota Geral</p>
                <p className="font-bold text-2xl text-blue-600 dark:text-blue-400">{selectedSurvey?.overall_score?.toFixed(1)}<span className="text-sm font-normal">/10</span></p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Data</p>
                <p className="font-bold text-slate-900 dark:text-white">
                  {selectedSurvey && new Date(selectedSurvey.created_at).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <Select value={itemFilter} onValueChange={setItemFilter}>
                <SelectTrigger className="w-52 h-11 bg-slate-50 dark:bg-slate-800 border-0 rounded-xl">
                  <Filter className="h-4 w-4 mr-2 text-slate-400" />
                  <SelectValue placeholder="Filtrar itens" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-0 shadow-xl">
                  <SelectItem value="all">Todos os itens</SelectItem>
                  <SelectItem value="critical">Críticos pendentes</SelectItem>
                  <SelectItem value="pending">Pendentes</SelectItem>
                  <SelectItem value="resolved">Resolvidos</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-sm text-slate-500 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {filteredSurveyItems.length} de {surveyItems.length} itens
              </span>
            </div>

            {selectedSurvey?.general_feedback && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-l-4 border-blue-500 p-5 rounded-xl">
                <p className="font-bold text-blue-800 dark:text-blue-300 mb-2 flex items-center gap-2">
                  <span className="text-lg">💬</span> Feedback Geral
                </p>
                <p className="text-slate-700 dark:text-slate-300 italic">"{selectedSurvey.general_feedback}"</p>
              </div>
            )}

            <div className="space-y-3">
              {filteredSurveyItems.length > 0 ? (
                filteredSurveyItems.map((item) => (
                  <Card key={item.id} className="p-5 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-xl hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-semibold text-slate-900 dark:text-white flex-1">{item.question_text}</h4>
                      <div className="flex gap-2 ml-4">
                        {(() => {
                          const isSatisfacaoGeral = isBinaryQuestion(item.question_text);
                          const showAsCritical = normalizeRating(item.rating) === 2.5 && !isSatisfacaoGeral;
                          return (
                            <>
                              <span className={`px-3 py-1 rounded-lg text-xs font-bold ${
                                showAsCritical 
                                  ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' 
                                  : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                              }`}>
                                {isSatisfacaoGeral 
                                  ? (normalizeRating(item.rating) === 10 ? 'Sim' : 'Não')
                                  : `${getRatingLabel(item.rating)} (${normalizeRating(item.rating)})`
                                }
                              </span>
                              {showAsCritical && (
                                <span className="px-3 py-1 text-xs font-bold bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg">
                                  ⚠ Crítico
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {item.comment && (
                      <div className="text-sm text-slate-600 dark:text-slate-400 mb-3 italic bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                        💬 "{item.comment}"
                      </div>
                    )}

                    <div className="flex justify-between items-center mt-4">
                      {item.resolution_deadline && !isBinaryQuestion(item.question_text) && (
                        <span className={`text-sm font-medium ${getDeadlineColor(item.resolution_deadline)}`}>
                          ⏰ Prazo: {new Date(item.resolution_deadline).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                      {(() => {
                        // Satisfação Geral não precisa de resolução
                        if (isBinaryQuestion(item.question_text)) {
                          return (
                            <span className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-sm font-medium">
                              Apenas recomendação
                            </span>
                          );
                        }
                        const normalized = normalizeRating(item.rating);
                        if (normalized >= 8) {
                          return (
                            <span className="px-4 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-sm font-medium">
                              ✓ Auto Resolvido (Nota Alta)
                            </span>
                          );
                        }
                        if (item.resolved_at) {
                          return (
                            <span className="px-4 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-sm font-medium">
                              ✓ Resolvido em {new Date(item.resolved_at).toLocaleDateString('pt-BR')}
                            </span>
                          );
                        }
                        return (
                          <Button 
                            size="sm" 
                            onClick={() => { setSelectedItem(item); setResolutionNotes(""); }}
                            className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl px-5 shadow-lg shadow-blue-500/30"
                          >
                            Resolver Agora
                          </Button>
                        );
                      })()}
                    </div>

                    {item.resolution_notes && (
                      <div className="mt-4 p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 border-l-4 border-emerald-500 rounded-xl">
                        <p className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">✓ Resolução:</p>
                        <p className="text-emerald-700 dark:text-emerald-400">{item.resolution_notes}</p>
                      </div>
                    )}
                  </Card>
                ))
              ) : (
                <Card className="p-12 text-center bg-slate-50 dark:bg-slate-800/50 border-0 rounded-xl">
                  <div className="p-4 bg-slate-100 dark:bg-slate-700 rounded-full w-fit mx-auto mb-4">
                    <FileText className="w-10 h-10 text-slate-400" />
                  </div>
                  <p className="text-slate-500 font-medium">Nenhum item encontrado com esse filtro.</p>
                </Card>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent className="max-w-2xl bg-white dark:bg-slate-900 border-0 shadow-2xl rounded-2xl">
          <DialogHeader className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600">
                <Settings className="h-5 w-5 text-white" />
              </div>
              Resolver Item
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-4">
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border-l-4 border-amber-500 p-5 rounded-xl">
              <p className="font-bold text-amber-800 dark:text-amber-300 mb-2">📋 Questão</p>
              <p className="text-slate-700 dark:text-slate-300">{selectedItem?.question_text}</p>
              <div className="flex gap-2 mt-3">
                <span className="px-3 py-1 text-xs font-bold bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg">
                  Nota: {selectedItem && getRatingLabel(selectedItem.rating)} ({selectedItem && normalizeRating(selectedItem.rating)})
                </span>
                {selectedItem && !isBinaryQuestion(selectedItem.question_text) && normalizeRating(selectedItem.rating) === 2.5 && (
                  <span className="px-3 py-1 text-xs font-bold bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg">
                    ⚠ Crítico
                  </span>
                )}
              </div>
            </div>

            {selectedItem?.comment && (
              <div className="bg-slate-50 dark:bg-slate-800 p-5 rounded-xl border-l-4 border-slate-400">
                <p className="font-bold text-slate-700 dark:text-slate-300 mb-2">💬 Comentário do Cliente</p>
                <p className="text-slate-600 dark:text-slate-400 italic">"{selectedItem.comment}"</p>
              </div>
            )}

            {selectedItem?.resolution_deadline && (
              <div className="bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-950/30 dark:to-rose-950/30 p-4 rounded-xl">
                <p className="font-bold text-red-700 dark:text-red-400 flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Prazo: {new Date(selectedItem.resolution_deadline).toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}

            <div className="space-y-3">
              <Label htmlFor="notes" className="text-base font-bold text-slate-900 dark:text-white">
                📝 Notas de Resolução *
              </Label>
              <p className="text-sm text-slate-500">
                Descreva como o problema foi resolvido. O cliente receberá um email com esta resolução.
              </p>
              <Textarea
                id="notes"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Ex: Entramos em contato com o cliente, identificamos o problema e implementamos melhorias..."
                rows={5}
                className="resize-none bg-slate-50 dark:bg-slate-800 border-0 rounded-xl text-base"
              />
            </div>

            <Button 
              onClick={handleResolveItem} 
              className="w-full h-12 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/30"
              disabled={!resolutionNotes.trim()}
            >
              ✓ Confirmar Resolução e Notificar Cliente
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!surveyToDelete} onOpenChange={() => setSurveyToDelete(null)}>
        <DialogContent className="bg-white dark:bg-slate-900 border-0 shadow-2xl rounded-2xl">
          <DialogHeader className="text-center pb-4">
            <div className="mx-auto p-4 rounded-full bg-red-100 dark:bg-red-900/30 w-fit mb-4">
              <Trash2 className="h-8 w-8 text-red-600 dark:text-red-400" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">Excluir Pesquisa</DialogTitle>
            <DialogDescription className="text-slate-500 mt-2">
              Tem certeza que deseja excluir a pesquisa de <strong className="text-slate-900 dark:text-white">{surveyToDelete?.client_name}</strong>? 
              Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-3 sm:gap-3 pt-4">
            <Button 
              variant="outline" 
              onClick={() => setSurveyToDelete(null)}
              className="flex-1 h-11 rounded-xl border-slate-200 dark:border-slate-700"
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleDeleteSurvey}
              disabled={isDeleting}
              className="flex-1 h-11 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl font-bold shadow-lg shadow-red-500/30"
            >
              {isDeleting ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}