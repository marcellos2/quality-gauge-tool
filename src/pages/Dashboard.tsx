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
  FileSpreadsheet, FileDown, Search, Filter, Trash2, Users, Target,
  PieChart as PieChartIcon, Activity, AlertTriangle, Eye, FolderOpen, Printer
} from "lucide-react";
import { 
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, ResponsiveContainer, RadialBarChart, RadialBar,
  AreaChart, Area
} from 'recharts';
import { exportToExcel, exportToPDF, type ExportFilter } from "@/utils/exportUtils";
import jsPDF from 'jspdf';
import tecnoIsoLogo from '@/assets/tecnoiso-logo.png';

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

// Função para normalizar ratings antigos (1-5) para nova escala (0-10)
const normalizeRating = (rating: number): number => {
  // Se o rating já está na escala nova (0-10), retorna como está
  if (rating === 0 || rating === 2.5 || rating === 6 || rating === 8 || rating === 10) {
    return rating;
  }
  
  // Conversão da escala antiga (1-5) para nova (0-10)
  const conversionMap: Record<number, number> = {
    1: 0,    // Não (binário) ou Péssimo
    2: 2.5,  // Ruim
    3: 6,    // Regular
    4: 8,    // Bom
    5: 10,   // Ótimo
  };
  
  return conversionMap[rating] ?? rating;
};

const isGeneralSatisfactionQuestion = (questionText: string) => {
  const t = (questionText || "").toLowerCase();
  return t.includes("satisfação geral");
};

const doesItemNeedResolution = (item: { question_text: string; rating: number }) => {
  // "Satisfação Geral" é apenas Sim/Não (recomendação): não tem nota e não exige resolução
  if (isGeneralSatisfactionQuestion(item.question_text)) return false;
  const normalized = normalizeRating(item.rating);
  return normalized === 2.5 || normalized === 6;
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [exportFilter, setExportFilter] = useState<ExportFilter>('all');
  const [isExporting, setIsExporting] = useState(false);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [itemFilter, setItemFilter] = useState<string>("all");
  
  const [surveyToDelete, setSurveyToDelete] = useState<SurveyResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    checkAuth();
    fetchSurveys();
    fetchAllSurveyItems();
    
    const channel = supabase
      .channel('survey-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'survey_responses' }, (payload) => {
        fetchSurveys();
        fetchAllSurveyItems();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'survey_responses' }, () => {
        fetchSurveys();
        fetchAllSurveyItems();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'survey_items' }, () => {
        fetchAllSurveyItems();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);


  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) navigate("/auth");
  };

  const fetchSurveys = async () => {
    setLoading(true);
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
      const { error: itemsError } = await supabase
        .from("survey_items")
        .delete()
        .eq("survey_response_id", surveyToDelete.id);
      
      if (itemsError) throw itemsError;

      const { error: surveyError } = await supabase
        .from("survey_responses")
        .delete()
        .eq("id", surveyToDelete.id);
      
      if (surveyError) throw surveyError;

      toast.success("Pesquisa excluída com sucesso!");
      setSurveyToDelete(null);
      fetchSurveys();
      fetchAllSurveyItems();
    } catch (error) {
      console.error("Erro ao excluir:", error);
      toast.error("Erro ao excluir pesquisa");
    }
    setIsDeleting(false);
  };

  const handleResolveItem = async () => {
    if (!selectedItem || !resolutionNotes.trim()) {
      toast.error("Por favor, adicione notas de resolução");
      return;
    }

    const { error: updateError } = await supabase
      .from("survey_items")
      .update({
        resolved_at: new Date().toISOString(),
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
        ? { ...item, resolved_at: new Date().toISOString(), resolution_notes: resolutionNotes }
        : item
    );
    setSurveyItems(updatedItems);

    setAllSurveyItems(prev => prev.map(item =>
      item.id === selectedItem.id
        ? { ...item, resolved_at: new Date().toISOString(), resolution_notes: resolutionNotes }
        : item
    ));

    const surveyCriticalItems = allSurveyItems.filter(item => 
      item.survey_response_id === selectedSurvey?.id && item.is_critical
    );
    
    // Verifica se todos os críticos que precisam de resolução (2.5 e 6) estão resolvidos
    const allCriticalResolved = surveyCriticalItems.every(item => {
      const normalized = normalizeRating(item.rating);
      // Notas 8 e 10 são consideradas automaticamente resolvidas
      if (normalized >= 8) return true;
      // Para notas 2.5 e 6, verifica se foi resolvido manualmente
      return item.id === selectedItem.id || item.resolved_at !== null;
    });

    if (allCriticalResolved && selectedSurvey) {
      const { error: statusError } = await supabase
        .from("survey_responses")
        .update({ status: "resolved" })
        .eq("id", selectedSurvey.id);

      if (!statusError) {
        setSelectedSurvey({ ...selectedSurvey, status: "resolved" });
        await fetchSurveys();
      }
    }

    toast.success("Item resolvido com sucesso!");
    
    try {
      await supabase.functions.invoke("send-resolution-email", {
        body: {
          clientEmail: selectedSurvey?.client_email,
          clientName: selectedSurvey?.client_name,
          questionText: selectedItem.question_text,
          resolutionNotes,
        },
      });
      toast.success("Email de resolução enviado!");
    } catch (emailError) {
      console.error("Erro ao enviar email:", emailError);
    }

    setSelectedItem(null);
    setResolutionNotes("");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const handlePrintSurvey = async (survey: SurveyResponse, e: React.MouseEvent) => {
    e.stopPropagation();
    
    const surveyItemsList = allSurveyItems.filter(item => item.survey_response_id === survey.id);

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);
    let yPos = 15;

    // Nome da fonte a ser usada (com fallback)
    let fontName = 'helvetica';

    // Carregar e registrar fontes Roboto com suporte UTF-8
    const loadFont = async (url: string): Promise<string> => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < uint8Array.length; i++) {
        binary += String.fromCharCode(uint8Array[i]);
      }
      return btoa(binary);
    };

    try {
      const [robotoRegular, robotoBold] = await Promise.all([
        loadFont('/fonts/Roboto-Regular.ttf'),
        loadFont('/fonts/Roboto-Bold.ttf')
      ]);

      doc.addFileToVFS('Roboto-Regular.ttf', robotoRegular);
      doc.addFileToVFS('Roboto-Bold.ttf', robotoBold);
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
      doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
      fontName = 'Roboto';
      doc.setFont(fontName);
    } catch (fontError) {
      console.log('Erro ao carregar fontes Roboto, usando helvetica:', fontError);
      fontName = 'helvetica';
    }

    // Função para obter label da nota (com ou sem acentos baseado na fonte)
    const getRatingLabelPDF = (rating: number, questionText: string) => {
      if (isGeneralSatisfactionQuestion(questionText)) {
        return rating === 10 ? "Sim" : (fontName === 'Roboto' ? "Não" : "Nao");
      }
      const normalized = normalizeRating(rating);
      if (normalized === 10) return fontName === 'Roboto' ? "Ótimo (10)" : "Otimo (10)";
      if (normalized === 8) return "Bom (8)";
      if (normalized === 6) return "Regular (6)";
      if (normalized === 2.5) return "Ruim (2,5)";
      return `${rating}`;
    };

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

    // Carregar logo local
    try {
      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => {
          doc.addImage(img, 'PNG', margin, yPos, 45, 15);
          resolve();
        };
        img.onerror = () => {
          console.log('Erro ao carregar logo local, tentando URL externa');
          const imgExternal = new Image();
          imgExternal.crossOrigin = 'anonymous';
          imgExternal.onload = () => {
            doc.addImage(imgExternal, 'PNG', margin, yPos, 45, 15);
            resolve();
          };
          imgExternal.onerror = () => resolve();
          imgExternal.src = 'https://sistema.tecnoiso.com/wp-content/uploads/2016/09/tecnoiso_logo_R1.png';
        };
        img.src = tecnoIsoLogo;
      });
    } catch (e) {
      console.log('Logo não carregada');
    }

    // Header com título
    doc.setTextColor(colors.primary.r, colors.primary.g, colors.primary.b);
    doc.setFontSize(18);
    doc.setFont(fontName, 'bold');
    doc.text(fontName === 'Roboto' ? 'PESQUISA DE SATISFAÇÃO' : 'PESQUISA DE SATISFACAO', pageWidth - margin, yPos + 8, { align: 'right' });
    
    doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
    doc.setFontSize(10);
    doc.setFont(fontName, 'normal');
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
    doc.setFont(fontName, 'bold');
    doc.text('DADOS DO CLIENTE', margin + 5, yPos + 8);
    
    doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
    doc.setFontSize(10);
    doc.setFont(fontName, 'normal');
    
    const col1X = margin + 5;
    const col2X = pageWidth / 2 + 5;
    
    doc.text(`Cliente: ${survey.client_name || ''}`, col1X, yPos + 18);
    doc.text(`Empresa: ${survey.company || ''}`, col1X, yPos + 28);
    doc.text(`E-mail: ${survey.client_email}`, col2X, yPos + 18);
    
    // Score com destaque
    doc.setFont(fontName, 'bold');
    const scoreValue = survey.overall_score?.toFixed(1) || 'N/A';
    doc.text(`Nota Geral: ${scoreValue}/10`, col2X, yPos + 28);

    yPos += 45;

    // Título da seção de perguntas
    doc.setFillColor(colors.primary.r, colors.primary.g, colors.primary.b);
    doc.rect(margin, yPos, contentWidth, 10, 'F');
    doc.setTextColor(colors.white.r, colors.white.g, colors.white.b);
    doc.setFontSize(11);
    doc.setFont(fontName, 'bold');
    doc.text('PERGUNTAS E RESPOSTAS', margin + 5, yPos + 7);

    yPos += 15;

    // Função para quebrar texto em múltiplas linhas
    const wrapText = (text: string, maxWidth: number): string[] => {
      return doc.splitTextToSize(text || '', maxWidth);
    };

    // Perguntas
    surveyItemsList.forEach((item, index) => {
      const normalized = normalizeRating(item.rating);
      const isCritical = normalized === 2.5 && !isGeneralSatisfactionQuestion(item.question_text);
      const isRegular = normalized === 6 && !isGeneralSatisfactionQuestion(item.question_text);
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
      doc.setFont(fontName, 'bold');
      doc.text(`${index + 1}`, margin + 8, yPos + 10, { align: 'center' });
      
      // Texto da pergunta
      doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
      doc.setFontSize(9);
      doc.setFont(fontName, 'bold');
      
      let textY = yPos + 7;
      questionLines.forEach((line: string) => {
        doc.text(line, margin + 18, textY);
        textY += 4.5;
      });
      
      // Nota
      doc.setFontSize(9);
      doc.setFont(fontName, 'bold');
      doc.setTextColor(circleColor.r, circleColor.g, circleColor.b);
      doc.text(getRatingLabelPDF(item.rating, item.question_text), pageWidth - margin - 5, yPos + 10, { align: 'right' });
      
      // Comentário
      if (item.comment && commentLines.length > 0) {
        const commentStartY = textY + 2;
        doc.setTextColor(100, 100, 100);
        doc.setFontSize(8);
        doc.setFont(fontName, 'normal');
        doc.text(fontName === 'Roboto' ? 'Observação:' : 'Observacao:', margin + 18, commentStartY);
        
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
      doc.setFont(fontName, 'bold');
      doc.text('FEEDBACK GERAL', margin + 5, yPos + 8);
      
      doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
      doc.setFontSize(9);
      doc.setFont(fontName, 'normal');
      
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
      doc.setFont(fontName, 'normal');
      doc.setTextColor(colors.secondary.r, colors.secondary.g, colors.secondary.b);
      doc.text(fontName === 'Roboto' ? 'TecnoISO - Sistema de Gestão da Qualidade' : 'TecnoISO - Sistema de Gestao da Qualidade', margin, pageHeight - 8);
      doc.text(fontName === 'Roboto' ? 'Pág. ' + i + ' de ' + pageCount : 'Pag. ' + i + ' de ' + pageCount, pageWidth - margin, pageHeight - 8, { align: 'right' });
    }

    // Abrir para impressão
    const pdfBlob = doc.output('blob');
    const pdfUrl = URL.createObjectURL(pdfBlob);
    window.open(pdfUrl, '_blank');
    
    toast.success("PDF gerado com sucesso!");
  };


  const getFilteredSurveys = () => {
    return surveys.filter(survey => {
      const matchesSearch = searchTerm === "" || 
        survey.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        survey.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
        survey.client_email.toLowerCase().includes(searchTerm.toLowerCase());
      
      // Verifica os itens da pesquisa para determinar o status real
      const surveyItemsList = allSurveyItems.filter(item => item.survey_response_id === survey.id);
      const itemsNeedingResolution = surveyItemsList.filter(doesItemNeedResolution);
      const hasUnresolvedItems = itemsNeedingResolution.some(item => !item.resolved_at);
      const hasCriticalUnresolved = surveyItemsList.some(item => {
        if (isGeneralSatisfactionQuestion(item.question_text)) return false;
        const normalized = normalizeRating(item.rating);
        return normalized === 2.5 && !item.resolved_at;
      });
      
      const matchesStatus = statusFilter === "all" ||
        (statusFilter === "critical" && hasCriticalUnresolved) ||
        (statusFilter === "pending" && hasUnresolvedItems) ||
        (statusFilter === "resolved" && !hasUnresolvedItems);
      
      return matchesSearch && matchesStatus;
    });
  };

  const getFilteredSurveyItems = () => {
    return surveyItems.filter(item => {
      if (itemFilter === "all") return true;

      if (itemFilter === "critical") {
        if (isGeneralSatisfactionQuestion(item.question_text)) return false;
        const normalized = normalizeRating(item.rating);
        return item.is_critical && !item.resolved_at && (normalized === 2.5 || normalized === 6);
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
    const itemsNeedingResolution = surveyItemsList.filter(doesItemNeedResolution);

    const hasCriticalUnresolved = surveyItemsList.some(item => {
      if (isGeneralSatisfactionQuestion(item.question_text)) return false;
      const normalized = normalizeRating(item.rating);
      return normalized === 2.5 && !item.resolved_at;
    });

    const hasUnresolvedItems = itemsNeedingResolution.some(item => !item.resolved_at);

    if (hasCriticalUnresolved) return "critical";
    if (hasUnresolvedItems) return "pending";
    return "resolved";
  };

  const getCriticalSurveys = () => surveys.filter(survey => {
    return getSurveyRealStatus(survey) === "critical";
  });
  
  const getPendingSurveys = () => surveys.filter(survey => {
    const status = getSurveyRealStatus(survey);
    return status === "critical" || status === "pending";
  });
  
  const getTotalClients = () => {
    const uniqueClients = new Set(surveys.map(s => `${s.client_name}-${s.company}`));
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
    { name: 'Pendentes', value: getPendingSurveys().length - getCriticalSurveys().length, fill: COLORS.yellow },
    { name: 'Resolvidas', value: getResolvedSurveys().length, fill: COLORS.green }
  ].filter(item => item.value > 0);

  const getAverageResolutionTime = () => {
    // Considera apenas itens críticos com notas 2.5 e 6 que precisam de resolução manual
    const resolvedItems = allSurveyItems.filter(item => {
      if (!item.is_critical || !item.resolved_at) return false;
      const normalized = normalizeRating(item.rating);
      return normalized === 2.5 || normalized === 6;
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
    // Conta itens que precisam de resolução manual (notas 2.5 e 6 que têm prazo de resolução)
    const itemsNeedingResolution = allSurveyItems.filter(i => {
      const normalized = normalizeRating(i.rating);
      // Notas 2.5 (Ruim) e 6 (Regular) precisam de resolução manual
      return normalized === 2.5 || normalized === 6;
    });
    
    if (itemsNeedingResolution.length === 0) return "100.0";
    
    const resolvedItems = itemsNeedingResolution.filter(i => i.resolved_at).length;
    return ((resolvedItems / itemsNeedingResolution.length) * 100).toFixed(1);
  };

  const handleExportExcel = () => {
    setIsExporting(true);
    try {
      exportToExcel(surveys, allSurveyItems, exportFilter, startDate, endDate);
      toast.success('Relatório Excel exportado com sucesso!');
    } catch (error) {
      toast.error('Erro ao exportar Excel');
      console.error(error);
    }
    setIsExporting(false);
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      await exportToPDF(surveys, allSurveyItems, exportFilter, startDate, endDate);
      toast.success('Relatório PDF exportado com sucesso!');
    } catch (error) {
      toast.error('Erro ao exportar PDF');
      console.error(error);
    }
    setIsExporting(false);
  };

  const satisfactionTrend = getSatisfactionTrend();
  const departmentScores = getDepartmentScores();
  const statusData = getStatusData();
  const ratingDistribution = getRatingDistribution();
  const filteredSurveys = getFilteredSurveys();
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 dark:from-slate-950 dark:via-gray-950 dark:to-slate-900 flex">
      <aside className={`${sidebarOpen ? 'w-72' : 'w-20'} bg-gradient-to-b from-slate-100 via-white to-slate-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 transition-all duration-500 ease-out flex flex-col shadow-2xl relative overflow-hidden border-r border-slate-200 dark:border-slate-700`}>
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiMwMDAiIGZpbGwtb3BhY2l0eT0iMC4wMiI+PHBhdGggZD0iTTM2IDM0djItSDI0di0yaDEyek0zNiAyNHYySDI0di0yaDEyeiIvPjwvZz48L2c+PC9zdmc+')] opacity-50" />
        
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between relative z-10">
          {sidebarOpen && (
            <div className="flex items-center gap-3">
              <img 
                src="https://sistema.tecnoiso.com/wp-content/uploads/2016/09/tecnoiso_logo_R1.png" 
                alt="Tecnoiso" 
                className="h-10 object-contain"
              />
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="ml-auto text-slate-600 dark:text-white/80 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl transition-all duration-300"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 relative z-10">
          {[
            { id: "overview", icon: Home, label: "Visão Geral", color: "from-blue-500 to-blue-600" },
            { id: "surveys", icon: FileText, label: "Pesquisas", color: "from-emerald-500 to-emerald-600" },
            { id: "analytics", icon: BarChart3, label: "Análises", color: "from-purple-500 to-purple-600" },
            { id: "documents", icon: FolderOpen, label: "Documentos", color: "from-teal-500 to-teal-600" },
            { id: "settings", icon: Settings, label: "Configurações", color: "from-orange-500 to-orange-600" }
          ].map(item => (
            <button
              key={item.id}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-300 ${
                activeTab === item.id 
                  ? `bg-gradient-to-r ${item.color} text-white shadow-lg scale-[1.02]` 
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10'
              }`}
              onClick={() => setActiveTab(item.id)}
            >
              <div className={`p-2 rounded-lg ${activeTab === item.id ? 'bg-white/20' : 'bg-slate-200 dark:bg-white/5'} transition-colors`}>
                <item.icon className="h-5 w-5" />
              </div>
              {sidebarOpen && <span className="text-sm">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-700 relative z-10">
          <button
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all duration-300 font-medium"
            onClick={handleLogout}
          >
            <div className="p-2 rounded-lg bg-red-100 dark:bg-red-500/10">
              <LogOut className="h-5 w-5" />
            </div>
            {sidebarOpen && <span className="text-sm">Sair</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 sticky top-0 z-40 shadow-sm">
          <div className="px-8 py-5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/")}
                title="Voltar para home"
                className="hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                  Painel da Qualidade
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">Sistema de Gestão de Satisfação</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-sm text-slate-600 dark:text-slate-300 hidden md:block font-medium">
                📅 {new Date().toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </div>
            </div>
          </div>
        </header>

        <div className="p-8">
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
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
                    <Card className="group p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg shadow-red-500/5 hover:shadow-xl hover:shadow-red-500/10 transition-all duration-300 rounded-2xl overflow-hidden relative">
                      <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-transparent" />
                      <div className="relative flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-red-500 to-red-600 shadow-lg shadow-red-500/30 group-hover:scale-110 transition-transform duration-300">
                          <AlertCircle className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Críticas</p>
                          <p className="text-3xl font-bold text-red-600 dark:text-red-400">{getCriticalSurveys().length}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="group p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg shadow-amber-500/5 hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300 rounded-2xl overflow-hidden relative">
                      <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent" />
                      <div className="relative flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 shadow-lg shadow-amber-500/30 group-hover:scale-110 transition-transform duration-300">
                          <Clock className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Pendentes</p>
                          <p className="text-3xl font-bold text-amber-600 dark:text-amber-400">{getPendingSurveys().length}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="group p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg shadow-emerald-500/5 hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-300 rounded-2xl overflow-hidden relative">
                      <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent" />
                      <div className="relative flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg shadow-emerald-500/30 group-hover:scale-110 transition-transform duration-300">
                          <CheckCircle2 className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Resolvidas</p>
                          <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">{getResolvedSurveys().length}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="group p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg shadow-violet-500/5 hover:shadow-xl hover:shadow-violet-500/10 transition-all duration-300 rounded-2xl overflow-hidden relative">
                      <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-transparent" />
                      <div className="relative flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 shadow-lg shadow-violet-500/30 group-hover:scale-110 transition-transform duration-300">
                          <Users className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Clientes</p>
                          <p className="text-3xl font-bold text-violet-600 dark:text-violet-400">{getTotalClients()}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="group p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg shadow-blue-500/5 hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300 rounded-2xl overflow-hidden relative">
                      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent" />
                      <div className="relative flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/30 group-hover:scale-110 transition-transform duration-300">
                          <TrendingUp className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Satisfação</p>
                          <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{getOverallAverageScore()}<span className="text-base font-medium text-slate-400">/10</span></p>
                        </div>
                      </div>
                    </Card>
                  </div>

                  {surveys.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <Card className="p-6 bg-gradient-to-br from-card to-card/80 shadow-lg hover:shadow-xl transition-shadow">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-foreground">
                          <Activity className="h-5 w-5 text-primary" />
                          Tendência de Satisfação
                        </h3>
                        <ResponsiveContainer width="100%" height={280}>
                          <AreaChart data={satisfactionTrend} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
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

                      <Card className="p-6 bg-gradient-to-br from-card to-card/80 shadow-lg hover:shadow-xl transition-shadow">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-foreground">
                          <PieChartIcon className="h-5 w-5 text-primary" />
                          Distribuição de Status
                        </h3>
                        <ResponsiveContainer width="100%" height={280}>
                          <PieChart>
                            <defs>
                              <filter id="pieShadow" height="130%">
                                <feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity="0.3"/>
                              </filter>
                            </defs>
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
                              style={{ filter: 'url(#pieShadow)' }}
                            >
                              {statusData.map((entry, index) => (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={entry.fill}
                                  stroke="#fff"
                                  strokeWidth={2}
                                />
                              ))}
                            </Pie>
                            <Tooltip content={<CustomPieTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="flex justify-center gap-4 flex-wrap mt-2">
                          {statusData.map((entry, index) => (
                            <div key={index} className="flex items-center gap-2 px-3 py-1 rounded-full bg-muted/50">
                              <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: entry.fill }} />
                              <span className="text-sm text-muted-foreground">{entry.name}</span>
                              <span className="font-bold text-foreground">{entry.value}</span>
                            </div>
                          ))}
                        </div>
                      </Card>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "surveys" && (
                <div className="space-y-6">
                  <Card className="p-5 bg-white dark:bg-slate-800/50 border-0 shadow-lg rounded-2xl">
                    <div className="flex flex-col md:flex-row gap-4">
                      <div className="flex-1 relative">
                        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
                        <Input
                          placeholder="Buscar por cliente, empresa ou email..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="pl-12 h-12 bg-slate-50 dark:bg-slate-900 border-0 rounded-xl text-base focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>
                      <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-full md:w-52 h-12 bg-slate-50 dark:bg-slate-900 border-0 rounded-xl">
                          <Filter className="h-4 w-4 mr-2 text-slate-400" />
                          <SelectValue placeholder="Filtrar por status" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-0 shadow-xl">
                          <SelectItem value="all">Todos</SelectItem>
                          <SelectItem value="critical">Críticos</SelectItem>
                          <SelectItem value="pending">Pendentes</SelectItem>
                          <SelectItem value="resolved">Resolvidos</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </Card>

                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500 font-medium">
                      Mostrando <span className="text-slate-900 dark:text-white font-bold">{filteredSurveys.length}</span> de <span className="text-slate-900 dark:text-white font-bold">{surveys.length}</span> pesquisas
                    </p>
                  </div>

                  <div className="space-y-4">
                    {filteredSurveys.length > 0 ? (
                      filteredSurveys.map((survey) => {
                        const realStatus = getSurveyRealStatus(survey);
                        return (
                        <Card key={survey.id} className="group p-0 bg-white dark:bg-slate-800/50 border-0 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl overflow-hidden">
                          <div className="flex">
                            <div 
                              className={`w-1.5 ${
                                realStatus === 'critical'
                                  ? 'bg-gradient-to-b from-red-500 to-red-600' 
                                  : realStatus === 'resolved'
                                  ? 'bg-gradient-to-b from-emerald-500 to-emerald-600'
                                  : 'bg-gradient-to-b from-amber-500 to-amber-600'
                              }`}
                            />
                            <div className="flex-1 p-6">
                              <div className="flex justify-between items-start">
                                <div className="space-y-3 flex-1 cursor-pointer" onClick={() => handleViewSurvey(survey)}>
                                  <div className="flex items-center gap-3 flex-wrap">
                                    <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">{survey.client_name}</h3>
                                    {realStatus === 'critical' && (
                                      <span className="px-3 py-1 text-xs font-bold bg-gradient-to-r from-red-500 to-red-600 text-white rounded-full shadow-sm">
                                        ⚠ Crítico
                                      </span>
                                    )}
                                    <span
                                      className={`px-3 py-1 text-xs font-semibold rounded-full ${
                                        realStatus === "resolved"
                                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                                          : realStatus === "critical"
                                          ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                                      }`}
                                    >
                                      {realStatus === "resolved" ? "✓ Resolvido" : realStatus === "critical" ? "⚠ Pendente (Crítico)" : "⏳ Pendente"}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                                    <span className="flex items-center gap-2">
                                      <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs">🏢</span>
                                      {survey.company}
                                    </span>
                                    <span className="flex items-center gap-2">
                                      <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs">📧</span>
                                      {survey.client_email}
                                    </span>
                                    <span className="flex items-center gap-2">
                                      <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs">📅</span>
                                      {new Date(survey.created_at).toLocaleDateString('pt-BR')}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-4 pt-2">
                                    <div className="flex items-center gap-3">
                                      <div className="w-32 h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                        <div 
                                          className={`h-full rounded-full transition-all duration-500 ${
                                            (survey.overall_score || 0) >= 8 
                                              ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' 
                                              : (survey.overall_score || 0) >= 6
                                              ? 'bg-gradient-to-r from-amber-500 to-amber-400'
                                              : 'bg-gradient-to-r from-red-500 to-red-400'
                                          }`}
                                          style={{ width: `${((survey.overall_score || 0) / 10) * 100}%` }}
                                        />
                                      </div>
                                      <span className={`text-sm font-bold ${
                                        (survey.overall_score || 0) >= 8 
                                          ? 'text-emerald-600' 
                                          : (survey.overall_score || 0) >= 6
                                          ? 'text-amber-600'
                                          : 'text-red-600'
                                      }`}>{survey.overall_score?.toFixed(1)}/10</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-xl opacity-0 group-hover:opacity-100 transition-all"
                                    onClick={(e) => handlePrintSurvey(survey, e)}
                                    title="Imprimir pesquisa"
                                  >
                                    <Printer className="h-5 w-5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl opacity-0 group-hover:opacity-100 transition-all"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSurveyToDelete(survey);
                                    }}
                                    title="Excluir pesquisa"
                                  >
                                    <Trash2 className="h-5 w-5" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </Card>
                      )})
                    ) : (
                      <Card className="p-16 text-center bg-white dark:bg-slate-800/50 border-0 shadow-lg rounded-2xl">
                        <div className="p-4 bg-slate-100 dark:bg-slate-700 rounded-full w-fit mx-auto mb-4">
                          <FileText className="w-12 h-12 text-slate-400" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300 mb-2">Nenhuma pesquisa encontrada</h3>
                        <p className="text-slate-500">Tente ajustar seus filtros de busca</p>
                      </Card>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "analytics" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="p-5 bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/30 dark:to-green-900/20 border-green-200 dark:border-green-800 shadow-md hover:shadow-lg transition-all">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-green-700 dark:text-green-400 uppercase tracking-wide font-medium">Taxa de Resolução</p>
                          <p className="text-3xl font-bold text-green-600">{getResolutionRate()}%</p>
                          <div className="mt-2 h-1.5 bg-green-200 dark:bg-green-900 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-green-500 to-green-400 rounded-full transition-all duration-1000"
                              style={{ width: `${Math.min(parseFloat(getResolutionRate()), 100)}%` }}
                            />
                          </div>
                        </div>
                        <div className="p-3 bg-green-500/20 rounded-xl">
                          <Target className="h-7 w-7 text-green-600" />
                        </div>
                      </div>
                    </Card>

                    <Card className="p-5 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/30 dark:to-blue-900/20 border-blue-200 dark:border-blue-800 shadow-md hover:shadow-lg transition-all">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-blue-700 dark:text-blue-400 uppercase tracking-wide font-medium">Tempo Médio Resolução</p>
                          <p className="text-3xl font-bold text-blue-600">{getAverageResolutionTime()}<span className="text-sm font-normal ml-1">dias</span></p>
                        </div>
                        <div className="p-3 bg-blue-500/20 rounded-xl">
                          <Clock className="h-7 w-7 text-blue-600" />
                        </div>
                      </div>
                    </Card>

                    <Card className="p-5 bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/30 dark:to-purple-900/20 border-purple-200 dark:border-purple-800 shadow-md hover:shadow-lg transition-all">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-purple-700 dark:text-purple-400 uppercase tracking-wide font-medium">Total Avaliações</p>
                          <p className="text-3xl font-bold text-purple-600">{allSurveyItems.length}</p>
                        </div>
                        <div className="p-3 bg-purple-500/20 rounded-xl">
                          <BarChart3 className="h-7 w-7 text-purple-600" />
                        </div>
                      </div>
                    </Card>

                    <Card className="p-5 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/30 dark:to-red-900/20 border-red-200 dark:border-red-800 shadow-md hover:shadow-lg transition-all">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-red-700 dark:text-red-400 uppercase tracking-wide font-medium">Críticos Pendentes</p>
                          <p className="text-3xl font-bold text-primary">
                            {allSurveyItems.filter(i => {
                              if (!i.is_critical || i.resolved_at) return false;
                              const normalized = normalizeRating(i.rating);
                              return normalized === 2.5 || normalized === 6;
                            }).length}
                          </p>
                        </div>
                        <div className="p-3 bg-red-500/20 rounded-xl">
                          <AlertCircle className="h-7 w-7 text-primary" />
                        </div>
                      </div>
                    </Card>
                  </div>

                  {departmentScores.length > 0 && (
                    <>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card className="p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg hover:shadow-xl transition-shadow rounded-2xl">
                          <h3 className="text-xl font-bold mb-6 text-slate-900 dark:text-white flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 shadow-lg shadow-violet-500/30">
                              <BarChart3 className="h-5 w-5 text-white" />
                            </div>
                            Desempenho por Departamento
                          </h3>
                          <ResponsiveContainer width="100%" height={350}>
                            <BarChart data={departmentScores} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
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
                              <XAxis 
                                type="number" 
                                domain={[0, 10]} 
                                stroke="#888"
                                tick={{ fill: '#64748b', fontSize: 12, fontWeight: 500 }}
                                axisLine={{ stroke: '#e2e8f0' }}
                              />
                              <YAxis 
                                dataKey="departamento" 
                                type="category" 
                                width={100} 
                                stroke="#888"
                                tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
                                axisLine={{ stroke: '#e2e8f0' }}
                              />
                              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }} />
                              <Bar 
                                dataKey="nota" 
                                radius={[0, 10, 10, 0]}
                                animationDuration={1200}
                                animationEasing="ease-out"
                                name="Nota"
                              >
                                {departmentScores.map((_, index) => (
                                  <Cell key={`cell-${index}`} fill={`url(#barGradient${index % 6})`} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                          <div className="flex flex-wrap justify-center gap-3 mt-4">
                            {departmentScores.map((dept, index) => {
                              const colors = ['#8b5cf6', '#06b6d4', '#34d399', '#fbbf24', '#f87171', '#f472b6'];
                              return (
                                <div key={index} className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[index % 6] }} />
                                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{dept.departamento}</span>
                                  <span className="text-xs font-bold text-slate-900 dark:text-white">{dept.nota.toFixed(1)}</span>
                                </div>
                              );
                            })}
                          </div>
                        </Card>

                        <Card className="p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg hover:shadow-xl transition-shadow rounded-2xl">
                          <h3 className="text-xl font-bold mb-6 text-slate-900 dark:text-white flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 shadow-lg shadow-pink-500/30">
                              <PieChartIcon className="h-5 w-5 text-white" />
                            </div>
                            Distribuição de Notas
                          </h3>
                          <ResponsiveContainer width="100%" height={300}>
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
                          <div className="flex justify-center gap-3 flex-wrap mt-4">
                            {ratingDistribution.map((entry, index) => (
                              <div key={index} className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-700/50 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                                <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: entry.color }} />
                                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{entry.name.split(' ')[0]}</span>
                                <span className="text-xs font-bold text-slate-900 dark:text-white">{entry.value}</span>
                              </div>
                            ))}
                          </div>
                        </Card>
                      </div>

                      <Card className="p-6 bg-white dark:bg-slate-800/50 border-0 shadow-lg rounded-2xl">
                        <h3 className="text-xl font-bold mb-6 text-slate-900 dark:text-white flex items-center gap-3">
                          <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/30">
                            <Target className="h-5 w-5 text-white" />
                          </div>
                          Indicadores de Performance
                        </h3>
                        <ResponsiveContainer width="100%" height={280}>
                          <RadialBarChart 
                            cx="50%" 
                            cy="50%" 
                            innerRadius="30%" 
                            outerRadius="90%" 
                            data={[
                              { name: 'Resolução', value: parseFloat(getResolutionRate()), fill: COLORS.green },
                              { name: 'Satisfação', value: parseFloat(getOverallAverageScore()) * 10, fill: COLORS.blue },
                              { name: 'Engajamento', value: Math.min((surveys.length / 10) * 100, 100), fill: COLORS.purple }
                            ]}
                            startAngle={180}
                            endAngle={-180}
                          >
                            <RadialBar
                              background={{ fill: '#f3f4f6' }}
                              dataKey="value"
                              cornerRadius={10}
                              animationDuration={1500}
                              animationEasing="ease-out"
                            />
                            <Tooltip 
                              content={({ payload }) => {
                                if (payload && payload.length) {
                                  const value = payload[0].value;
                                  const displayValue = typeof value === 'number' ? value.toFixed(1) : value;
                                  return (
                                    <div className="bg-white/95 backdrop-blur-sm border border-gray-200 rounded-xl shadow-xl p-3">
                                      <p className="font-bold" style={{ color: payload[0].payload.fill }}>{payload[0].payload.name}</p>
                                      <p className="text-2xl font-bold text-gray-900">{displayValue}%</p>
                                    </div>
                                  );
                                }
                                return null;
                              }}
                            />
                          </RadialBarChart>
                        </ResponsiveContainer>
                        <div className="flex justify-center gap-6 flex-wrap">
                          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 dark:bg-green-950/30">
                            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: COLORS.green }} />
                            <span className="text-sm font-medium text-green-700 dark:text-green-400">Taxa de Resolução: {getResolutionRate()}%</span>
                          </div>
                          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/30">
                            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: COLORS.blue }} />
                            <span className="text-sm font-medium text-blue-700 dark:text-blue-400">Satisfação: {getOverallAverageScore()}/10</span>
                          </div>
                          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/30">
                            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: COLORS.purple }} />
                            <span className="text-sm font-medium text-purple-700 dark:text-purple-400">Pesquisas: {surveys.length}</span>
                          </div>
                        </div>
                      </Card>
                    </>
                  )}

                  {departmentScores.length === 0 && (
                    <Card className="p-12 text-center bg-gradient-to-br from-muted/30 to-muted/10">
                      <div className="p-4 bg-muted rounded-full w-fit mx-auto mb-4">
                        <BarChart3 className="w-12 h-12 text-muted-foreground" />
                      </div>
                      <h3 className="text-xl font-semibold text-muted-foreground mb-2">Aguardando Dados</h3>
                      <p className="text-muted-foreground">As análises aparecerão assim que houver pesquisas respondidas</p>
                    </Card>
                  )}
                </div>
              )}

              {activeTab === "settings" && (
                <div className="space-y-8">
                  <Card className="p-8 bg-white dark:bg-slate-800/50 border-0 shadow-lg rounded-2xl overflow-hidden">
                    <div className="flex items-center gap-4 mb-8">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/30">
                        <Download className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Exportar Relatórios</h3>
                        <p className="text-sm text-slate-500">Exporte dados em diferentes formatos</p>
                      </div>
                    </div>
                    
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label htmlFor="startDate" className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                            <Calendar className="h-4 w-4 text-blue-500" />
                            Data Inicial
                          </Label>
                          <Input
                            id="startDate"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="h-12 bg-slate-50 dark:bg-slate-900 border-0 rounded-xl"
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="endDate" className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                            <Calendar className="h-4 w-4 text-blue-500" />
                            Data Final
                          </Label>
                          <Input
                            id="endDate"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="h-12 bg-slate-50 dark:bg-slate-900 border-0 rounded-xl"
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <Label className="text-slate-600 dark:text-slate-300 font-medium">Filtrar por tipo</Label>
                        <div className="flex gap-3 flex-wrap">
                          <button
                            onClick={() => setExportFilter('all')}
                            className={`px-5 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 ${
                              exportFilter === 'all' 
                                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/30' 
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                            }`}
                          >
                            Todos
                          </button>
                          <button
                            onClick={() => setExportFilter('critical')}
                            className={`px-5 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 ${
                              exportFilter === 'critical' 
                                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg shadow-red-500/30' 
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                            }`}
                          >
                            Apenas Críticos
                          </button>
                          <button
                            onClick={() => setExportFilter('non-critical')}
                            className={`px-5 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 ${
                              exportFilter === 'non-critical' 
                                ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30' 
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                            }`}
                          >
                            Apenas Não Críticos
                          </button>
                        </div>
                      </div>

                      <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl">
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          📋 {startDate && endDate 
                            ? `Período: ${new Date(startDate).toLocaleDateString('pt-BR')} até ${new Date(endDate).toLocaleDateString('pt-BR')}`
                            : startDate
                            ? `A partir de ${new Date(startDate).toLocaleDateString('pt-BR')}`
                            : endDate
                            ? `Até ${new Date(endDate).toLocaleDateString('pt-BR')}`
                            : 'Todos os registros'}
                          <span className="mx-2">•</span>
                          <span className="font-medium">Filtro: {exportFilter === 'all' ? 'Todos' : exportFilter === 'critical' ? 'Críticos' : 'Não Críticos'}</span>
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="group p-6 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/30 dark:to-emerald-900/20 rounded-2xl border border-emerald-200 dark:border-emerald-800 hover:shadow-lg hover:shadow-emerald-500/10 transition-all">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg shadow-emerald-500/30 group-hover:scale-110 transition-transform">
                                <FileSpreadsheet className="h-6 w-6 text-white" />
                              </div>
                              <div>
                                <p className="font-bold text-emerald-900 dark:text-emerald-200">Excel</p>
                                <p className="text-sm text-emerald-600 dark:text-emerald-400">Planilha detalhada</p>
                              </div>
                            </div>
                            <Button 
                              onClick={handleExportExcel}
                              disabled={isExporting}
                              className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg shadow-emerald-500/30 rounded-xl px-6"
                            >
                              <Download className="h-4 w-4 mr-2" />
                              Exportar
                            </Button>
                          </div>
                        </div>

                        <div className="group p-6 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/30 dark:to-red-900/20 rounded-2xl border border-red-200 dark:border-red-800 hover:shadow-lg hover:shadow-red-500/10 transition-all">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className="p-3 rounded-xl bg-gradient-to-br from-red-500 to-red-600 shadow-lg shadow-red-500/30 group-hover:scale-110 transition-transform">
                                <FileDown className="h-6 w-6 text-white" />
                              </div>
                              <div>
                                <p className="font-bold text-red-900 dark:text-red-200">PDF</p>
                                <p className="text-sm text-red-600 dark:text-red-400">Relatório profissional</p>
                              </div>
                            </div>
                            <Button 
                              onClick={handleExportPDF}
                              disabled={isExporting}
                              className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white shadow-lg shadow-red-500/30 rounded-xl px-6"
                            >
                              <Download className="h-4 w-4 mr-2" />
                              Exportar
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-8 bg-white dark:bg-slate-800/50 border-0 shadow-lg rounded-2xl">
                    <div className="flex items-center gap-4 mb-8">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 shadow-lg shadow-violet-500/30">
                        <BarChart3 className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Estatísticas do Sistema</h3>
                        <p className="text-sm text-slate-500">Visão geral dos dados</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
                      <div className="text-center p-6 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 rounded-2xl">
                        <p className="text-4xl font-bold bg-gradient-to-br from-slate-900 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">{surveys.length}</p>
                        <p className="text-sm text-slate-500 font-medium mt-1">Total Pesquisas</p>
                      </div>
                      <div className="text-center p-6 bg-gradient-to-br from-violet-50 to-violet-100 dark:from-violet-950/50 dark:to-violet-900/30 rounded-2xl">
                        <p className="text-4xl font-bold text-violet-600 dark:text-violet-400">{getTotalClients()}</p>
                        <p className="text-sm text-violet-600/70 dark:text-violet-400/70 font-medium mt-1">Clientes Únicos</p>
                      </div>
                      <div className="text-center p-6 bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/30 rounded-2xl">
                        <p className="text-4xl font-bold text-emerald-600 dark:text-emerald-400">{allSurveyItems.filter(i => i.resolved_at).length}</p>
                        <p className="text-sm text-emerald-600/70 dark:text-emerald-400/70 font-medium mt-1">Itens Resolvidos</p>
                      </div>
                      <div className="text-center p-6 bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/30 rounded-2xl">
                        <p className="text-4xl font-bold text-red-600 dark:text-red-400">
                          {allSurveyItems.filter(i => {
                            if (!i.is_critical || i.resolved_at) return false;
                            const normalized = normalizeRating(i.rating);
                            return normalized === 2.5 || normalized === 6;
                          }).length}
                        </p>
                        <p className="text-sm text-red-600/70 dark:text-red-400/70 font-medium mt-1">Críticos Pendentes</p>
                      </div>
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === "documents" && (
                <div className="space-y-6">
                  <Card className="p-8 bg-white dark:bg-slate-800/50 border-0 shadow-lg rounded-2xl">
                    <div className="flex items-center gap-4 mb-8">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 shadow-lg shadow-teal-500/30">
                        <FolderOpen className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Documentos e Modelos</h3>
                        <p className="text-sm text-slate-500">Baixe modelos e formulários do sistema</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="group p-6 bg-gradient-to-br from-teal-50 to-cyan-100/50 dark:from-teal-950/30 dark:to-cyan-900/20 rounded-2xl border border-teal-200 dark:border-teal-800 hover:shadow-lg hover:shadow-teal-500/10 transition-all">
                        <div className="flex items-start gap-4 mb-4">
                          <div className="p-3 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 shadow-lg shadow-teal-500/30 group-hover:scale-110 transition-transform">
                            <FileText className="h-6 w-6 text-white" />
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-teal-900 dark:text-teal-200">FRSGQ 026</p>
                            <p className="text-sm text-teal-600 dark:text-teal-400 mb-2">Questionário Pesquisa de Satisfação</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Modelo do formulário de pesquisa de satisfação utilizado para coletar feedback dos clientes.
                            </p>
                          </div>
                        </div>
                        <Button 
                          onClick={() => {
                            const doc = new jsPDF();
                            const pageWidth = doc.internal.pageSize.getWidth();
                            const pageHeight = doc.internal.pageSize.getHeight();
                            const margin = 20;
                            let y = margin;

                            // Header - fundo branco com logo
                            doc.setFillColor(255, 255, 255);
                            doc.rect(0, 0, pageWidth, 35, 'F');
                            
                            // Adicionar logo Tecnoiso
                            const logoImg = new Image();
                            logoImg.src = '/tecnoiso-logo-email.png';
                            doc.addImage(logoImg, 'PNG', margin, 8, 50, 18);
                            
                            doc.setTextColor(100, 100, 100);
                            doc.setFontSize(10);
                            doc.setFont('helvetica', 'normal');
                            doc.text('FRSGQ 026 Rev. 02', pageWidth - margin, 18, { align: 'right' });

                            y = 50;

                            // Title
                            doc.setTextColor(0, 0, 0);
                            doc.setFontSize(16);
                            doc.setFont('helvetica', 'bold');
                            doc.text('Questionario Pesquisa de Satisfacao', pageWidth / 2, y, { align: 'center' });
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
                              { num: 1, text: 'Area Comercial - Como voce avalia o retorno de e-mails, a agilidade nas respostas e o suporte telefonico da nossa equipe comercial?' },
                              { num: 2, text: 'Atendimento e Recepcao - Como voce classifica o atendimento telefonico e a recepcao presencial de clientes em nossa empresa?' },
                              { num: 3, text: 'Centro de Operacoes e Logistica - Como voce avalia a agilidade nas informacoes e a eficiencia na entrega ou retirada de equipamentos?' },
                              { num: 4, text: 'Manutencao - Como voce avalia a qualidade do servico de manutencao e a limpeza dos equipamentos apos o reparo?' },
                              { num: 5, text: 'Calibracao e Limpeza - Como voce classifica o servico de calibracao e limpeza dos equipamentos?' },
                              { num: 6, text: 'Certificados - Como voce avalia o prazo de entrega dos certificados apos a calibracao?' },
                              { num: 7, text: 'Satisfacao Geral - Voce recomendaria a Tecnoiso para outras empresas ou parceiros comerciais?', isBinary: true }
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
                                const options = ['( ) Sim', '( ) Nao'];
                                const optionsText = options.join('          ');
                                doc.text(optionsText, margin + 15, optionsY);
                              } else {
                                const options = ['( ) Otimo', '( ) Bom', '( ) Regular', '( ) Ruim'];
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
                            doc.text('Comentarios Adicionais:', margin, y);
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
                            doc.text('Obrigado pela sua colaboracao!', pageWidth / 2, pageHeight - 15, { align: 'center' });
                            doc.text('Tecnoiso - Sistema de Gestao da Qualidade', pageWidth / 2, pageHeight - 10, { align: 'center' });

                            doc.save('FRSGQ-026_Questionario_Pesquisa_Satisfacao.pdf');
                            toast.success('Documento baixado com sucesso!');
                          }}
                          className="w-full bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white shadow-lg shadow-teal-500/30 rounded-xl px-6"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Baixar Modelo PDF
                        </Button>
                      </div>

                      <div className="group p-6 bg-gradient-to-br from-indigo-50 to-violet-100/50 dark:from-indigo-950/30 dark:to-violet-900/20 rounded-2xl border border-indigo-200 dark:border-indigo-800 hover:shadow-lg hover:shadow-indigo-500/10 transition-all">
                        <div className="flex items-start gap-4 mb-4">
                          <div className="p-3 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 shadow-lg shadow-indigo-500/30 group-hover:scale-110 transition-transform">
                            <Target className="h-6 w-6 text-white" />
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-indigo-900 dark:text-indigo-200">Link da Pesquisa</p>
                            <p className="text-sm text-indigo-600 dark:text-indigo-400 mb-2">Pesquisa Online para Clientes</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Link para enviar aos clientes preencherem a pesquisa de satisfação online.
                            </p>
                          </div>
                        </div>
                        <Button 
                          onClick={() => {
                            const surveyUrl = `${window.location.origin}/survey`;
                            navigator.clipboard.writeText(surveyUrl);
                            toast.success('Link copiado para a área de transferência!');
                          }}
                          variant="outline"
                          className="w-full border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 rounded-xl px-6"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Copiar Link da Pesquisa
                        </Button>
                      </div>
                    </div>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      </main>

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
                          const isSatisfacaoGeral = isGeneralSatisfactionQuestion(item.question_text);
                          const showAsCritical = item.is_critical && !isSatisfacaoGeral;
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
                      {item.resolution_deadline && !isGeneralSatisfactionQuestion(item.question_text) && (
                        <span className={`text-sm font-medium ${getDeadlineColor(item.resolution_deadline)}`}>
                          ⏰ Prazo: {new Date(item.resolution_deadline).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                      {(() => {
                        // Satisfação Geral não precisa de resolução
                        if (isGeneralSatisfactionQuestion(item.question_text)) {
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
                {selectedItem?.is_critical && (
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