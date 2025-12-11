import { useEffect, useState } from "react";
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
  PieChart as PieChartIcon, Activity
} from "lucide-react";
import { 
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, ResponsiveContainer, RadialBarChart, RadialBar,
  AreaChart, Area
} from 'recharts';
import { exportToExcel, exportToPDF, type ExportFilter } from "@/utils/exportUtils";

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
  black: '#1a1a1a',
  gray: '#666666',
  lightGray: '#f5f5f5',
  green: '#4caf50',
  yellow: '#ff9800',
  white: '#ffffff'
};

const CHART_COLORS = [COLORS.red, COLORS.black, COLORS.green, COLORS.yellow];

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

  const getFilteredSurveys = () => {
    return surveys.filter(survey => {
      const matchesSearch = searchTerm === "" || 
        survey.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        survey.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
        survey.client_email.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === "all" ||
        (statusFilter === "critical" && survey.has_critical_issues) ||
        (statusFilter === "pending" && survey.status === "pending") ||
        (statusFilter === "resolved" && survey.status === "resolved");
      
      return matchesSearch && matchesStatus;
    });
  };

  const getFilteredSurveyItems = () => {
    return surveyItems.filter(item => {
      if (itemFilter === "all") return true;
      if (itemFilter === "critical") {
        const normalized = normalizeRating(item.rating);
        return item.is_critical && !item.resolved_at && (normalized === 2.5 || normalized === 6);
      }
      if (itemFilter === "resolved") return item.resolved_at !== null;
      if (itemFilter === "pending") return !item.resolved_at;
      return true;
    });
  };

  const getCriticalSurveys = () => surveys.filter(s => s.has_critical_issues);
  const getPendingSurveys = () => surveys.filter(s => s.status === "pending");
  
  const getTotalClients = () => {
    const uniqueClients = new Set(surveys.map(s => `${s.client_name}-${s.company}`));
    return uniqueClients.size;
  };

  const getResolvedSurveys = () => {
    return surveys.filter(survey => {
      const surveyItems = allSurveyItems.filter(item => item.survey_response_id === survey.id);
      const criticalItems = surveyItems.filter(item => item.is_critical);
      // Considera resolvido se não tem críticos OU se todos os críticos que precisam de resolução (2.5 e 6) estão resolvidos
      return criticalItems.length === 0 || criticalItems.every(item => {
        const normalized = normalizeRating(item.rating);
        // Notas 8 e 10 são consideradas automaticamente resolvidas
        if (normalized >= 8) return true;
        // Notas 2.5 e 6 precisam de resolução manual
        return item.resolved_at !== null;
      });
    });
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
    // Conta apenas itens críticos com notas 2.5 e 6 que precisam de resolução manual
    const criticalItemsNeedingResolution = allSurveyItems.filter(i => {
      if (!i.is_critical) return false;
      const normalized = normalizeRating(i.rating);
      return normalized === 2.5 || normalized === 6;
    });
    
    if (criticalItemsNeedingResolution.length === 0) return "100.0";
    
    const resolvedCriticalItems = criticalItemsNeedingResolution.filter(i => i.resolved_at).length;
    return ((resolvedCriticalItems / criticalItemsNeedingResolution.length) * 100).toFixed(1);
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
    <div className="min-h-screen bg-muted flex">
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-secondary text-secondary-foreground transition-all duration-300 flex flex-col`}>
        <div className="p-4 border-b border-sidebar-border flex items-center justify-between">
          {sidebarOpen && (
            <img 
              src="https://sistema.tecnoiso.com/wp-content/uploads/2016/09/tecnoiso_logo_R1.png" 
              alt="Tecnoiso" 
              className="h-10 object-contain"
            />
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="ml-auto text-secondary-foreground hover:bg-sidebar-accent"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {[
            { id: "overview", icon: Home, label: "Visão Geral" },
            { id: "surveys", icon: FileText, label: "Pesquisas" },
            { id: "analytics", icon: BarChart3, label: "Análises" },
            { id: "settings", icon: Settings, label: "Configurações" }
          ].map(item => (
            <Button
              key={item.id}
              variant="ghost"
              className={`w-full justify-start ${
                activeTab === item.id 
                  ? 'bg-primary text-primary-foreground hover:bg-primary/90' 
                  : 'text-secondary-foreground hover:bg-sidebar-accent'
              }`}
              onClick={() => setActiveTab(item.id)}
            >
              <item.icon className="h-5 w-5 mr-3" />
              {sidebarOpen && item.label}
            </Button>
          ))}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <Button
            variant="ghost"
            className="w-full justify-start text-red-400 hover:text-red-300 hover:bg-red-950"
            onClick={handleLogout}
          >
            <LogOut className="h-5 w-5 mr-3" />
            {sidebarOpen && "Sair"}
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <header className="bg-card border-b sticky top-0 z-40">
          <div className="px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/")}
                title="Voltar para home"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  Painel da Qualidade
                </h1>
                <p className="text-sm text-muted-foreground">Sistema de Gestão de Satisfação</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-sm text-muted-foreground hidden md:block">
                {new Date().toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </div>
            </div>
          </div>
        </header>

        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Carregando dados...</p>
              </div>
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <Card className="p-5 border-l-4 border-l-primary bg-card">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                          <AlertCircle className="w-6 h-6 text-primary" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Críticas</p>
                          <p className="text-2xl font-bold text-primary">{getCriticalSurveys().length}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-5 border-l-4 border-l-yellow-500 bg-card">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-yellow-500/10">
                          <Clock className="w-6 h-6 text-yellow-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Pendentes</p>
                          <p className="text-2xl font-bold text-yellow-600">{getPendingSurveys().length}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-5 border-l-4 border-l-green-500 bg-card">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-green-500/10">
                          <CheckCircle2 className="w-6 h-6 text-green-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Resolvidas</p>
                          <p className="text-2xl font-bold text-green-600">{getResolvedSurveys().length}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-5 border-l-4 border-l-secondary bg-card">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-secondary/10">
                          <Users className="w-6 h-6 text-secondary-foreground" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Clientes</p>
                          <p className="text-2xl font-bold text-foreground">{getTotalClients()}</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-5 border-l-4 border-l-blue-500 bg-card">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-blue-500/10">
                          <TrendingUp className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Satisfação</p>
                          <p className="text-2xl font-bold text-blue-600">{getOverallAverageScore()}<span className="text-sm font-normal">/10</span></p>
                        </div>
                      </div>
                    </Card>
                  </div>

                  {surveys.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <Card className="p-6">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-foreground">
                          <Activity className="h-5 w-5 text-primary" />
                          Tendência de Satisfação
                        </h3>
                        <ResponsiveContainer width="100%" height={250}>
                          <AreaChart data={satisfactionTrend}>
                            <defs>
                              <linearGradient id="colorNota" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={COLORS.red} stopOpacity={0.3}/>
                                <stop offset="95%" stopColor={COLORS.red} stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis dataKey="mes" stroke="#666" />
                            <YAxis domain={[0, 10]} stroke="#666" />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                            />
                            <Area 
                              type="monotone" 
                              dataKey="nota" 
                              stroke={COLORS.red}
                              strokeWidth={2}
                              fillOpacity={1} 
                              fill="url(#colorNota)" 
                              name="Nota Média"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </Card>

                      <Card className="p-6">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-foreground">
                          <PieChartIcon className="h-5 w-5 text-primary" />
                          Distribuição de Status
                        </h3>
                        <ResponsiveContainer width="100%" height={250}>
                          <PieChart>
                            <Pie
                              data={statusData}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={90}
                              paddingAngle={5}
                              dataKey="value"
                              label={({ name, value }) => `${name}: ${value}`}
                            >
                              {statusData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.fill} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </Card>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "surveys" && (
                <div className="space-y-6">
                  <Card className="p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                      <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Buscar por cliente, empresa ou email..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                      <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-full md:w-48">
                          <Filter className="h-4 w-4 mr-2" />
                          <SelectValue placeholder="Filtrar por status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todos</SelectItem>
                          <SelectItem value="critical">Críticos</SelectItem>
                          <SelectItem value="pending">Pendentes</SelectItem>
                          <SelectItem value="resolved">Resolvidos</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </Card>

                  <div className="text-sm text-muted-foreground">
                    Mostrando {filteredSurveys.length} de {surveys.length} pesquisas
                  </div>

                  <div className="space-y-4">
                    {filteredSurveys.length > 0 ? (
                      filteredSurveys.map((survey) => (
                        <Card key={survey.id} className="p-5 hover:shadow-md transition-all bg-card">
                          <div className="flex justify-between items-start">
                            <div className="space-y-2 flex-1 cursor-pointer" onClick={() => handleViewSurvey(survey)}>
                              <div className="flex items-center gap-3 flex-wrap">
                                <h3 className="text-lg font-semibold text-foreground">{survey.client_name}</h3>
                                {survey.has_critical_issues && (
                                  <Badge className="bg-primary text-primary-foreground">⚠ Crítico</Badge>
                                )}
                                <Badge
                                  variant="outline"
                                  className={
                                    survey.status === "resolved"
                                      ? "bg-green-100 text-green-800 border-green-300"
                                      : survey.status === "in_progress"
                                      ? "bg-yellow-100 text-yellow-800 border-yellow-300"
                                      : "bg-gray-100 text-gray-800 border-gray-300"
                                  }
                                >
                                  {survey.status === "resolved" ? "✓ Resolvido" : survey.status === "in_progress" ? "Em Progresso" : "Pendente"}
                                </Badge>
                              </div>

                              <div className="text-sm text-muted-foreground space-y-1">
                                <p>🏢 {survey.company}</p>
                                <p>📧 {survey.client_email}</p>
                                <p>📅 {new Date(survey.created_at).toLocaleDateString('pt-BR')}</p>
                              </div>

                              <div className="flex items-center gap-4 mt-2">
                                <div className="flex items-center gap-2">
                                  <div className="bg-muted rounded-full h-2 w-24">
                                    <div 
                                      className="bg-primary rounded-full h-2 transition-all" 
                                      style={{ width: `${((survey.overall_score || 0) / 10) * 100}%` }}
                                    />
                                  </div>
                                  <span className="text-sm font-medium">{survey.overall_score?.toFixed(1)}/10</span>
                                </div>
                              </div>
                            </div>

                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSurveyToDelete(survey);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </Card>
                      ))
                    ) : (
                      <Card className="p-12 text-center">
                        <FileText className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                        <p className="text-muted-foreground">Nenhuma pesquisa encontrada</p>
                      </Card>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "analytics" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="p-5 bg-card">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground uppercase tracking-wide">Taxa de Resolução</p>
                          <p className="text-3xl font-bold text-green-600">{getResolutionRate()}%</p>
                        </div>
                        <Target className="h-8 w-8 text-green-600" />
                      </div>
                    </Card>

                    <Card className="p-5 bg-card">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground uppercase tracking-wide">Tempo Médio Resolução</p>
                          <p className="text-3xl font-bold text-blue-600">{getAverageResolutionTime()}<span className="text-sm font-normal"> dias</span></p>
                        </div>
                        <Clock className="h-8 w-8 text-blue-600" />
                      </div>
                    </Card>

                    <Card className="p-5 bg-card">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Avaliações</p>
                          <p className="text-3xl font-bold text-foreground">{allSurveyItems.length}</p>
                        </div>
                        <BarChart3 className="h-8 w-8 text-muted-foreground" />
                      </div>
                    </Card>

                    <Card className="p-5 bg-card">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground uppercase tracking-wide">Críticos Pendentes</p>
                          <p className="text-3xl font-bold text-primary">
                            {allSurveyItems.filter(i => {
                              if (!i.is_critical || i.resolved_at) return false;
                              const normalized = normalizeRating(i.rating);
                              // Apenas notas 2.5 e 6 precisam de resolução
                              return normalized === 2.5 || normalized === 6;
                            }).length}
                          </p>
                        </div>
                        <AlertCircle className="h-8 w-8 text-primary" />
                      </div>
                    </Card>
                  </div>

                  {departmentScores.length > 0 && (
                    <>
                      <Card className="p-6">
                        <h3 className="text-xl font-semibold mb-4 text-foreground">Desempenho por Departamento</h3>
                        <ResponsiveContainer width="100%" height={350}>
                          <BarChart data={departmentScores} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis type="number" domain={[0, 10]} stroke="#666" />
                            <YAxis dataKey="departamento" type="category" width={100} stroke="#666" />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                              formatter={(value: number) => [value.toFixed(2), "Nota"]}
                            />
                            <Bar dataKey="nota" fill={COLORS.red} radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </Card>

                      <Card className="p-6">
                        <h3 className="text-xl font-semibold mb-4 text-foreground">Distribuição de Notas</h3>
                        <ResponsiveContainer width="100%" height={300}>
                          <BarChart data={ratingDistribution}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis dataKey="name" stroke="#666" />
                            <YAxis stroke="#666" />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                            />
                            <Bar dataKey="value" name="Quantidade">
                              {ratingDistribution.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </Card>
                    </>
                  )}

                  {departmentScores.length === 0 && (
                    <Card className="p-12 text-center">
                      <BarChart3 className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                      <h3 className="text-xl font-semibold text-muted-foreground mb-2">Aguardando Dados</h3>
                      <p className="text-muted-foreground">As análises aparecerão assim que houver pesquisas respondidas</p>
                    </Card>
                  )}
                </div>
              )}

              {activeTab === "settings" && (
                <div className="space-y-6">
                  <Card className="p-6">
                    <h3 className="text-xl font-semibold mb-6 flex items-center gap-2 text-foreground">
                      <Download className="h-5 w-5" />
                      Exportar Relatórios
                    </h3>
                    
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="startDate" className="flex items-center gap-2 mb-2">
                            <Calendar className="h-4 w-4" />
                            Data Inicial
                          </Label>
                          <Input
                            id="startDate"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="endDate" className="flex items-center gap-2 mb-2">
                            <Calendar className="h-4 w-4" />
                            Data Final
                          </Label>
                          <Input
                            id="endDate"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                          />
                        </div>
                      </div>

                      <div>
                        <Label className="flex items-center gap-2 mb-2">Filtrar por tipo</Label>
                        <div className="flex gap-2 flex-wrap">
                          <Button
                            variant={exportFilter === 'all' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setExportFilter('all')}
                          >
                            Todos
                          </Button>
                          <Button
                            variant={exportFilter === 'critical' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setExportFilter('critical')}
                            className={exportFilter === 'critical' ? 'bg-primary hover:bg-primary/90' : ''}
                          >
                            Apenas Críticos
                          </Button>
                          <Button
                            variant={exportFilter === 'non-critical' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setExportFilter('non-critical')}
                            className={exportFilter === 'non-critical' ? 'bg-green-600 hover:bg-green-700' : ''}
                          >
                            Apenas Não Críticos
                          </Button>
                        </div>
                      </div>

                      <div className="p-3 bg-muted rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          {startDate && endDate 
                            ? `Período: ${new Date(startDate).toLocaleDateString('pt-BR')} até ${new Date(endDate).toLocaleDateString('pt-BR')}`
                            : startDate
                            ? `A partir de ${new Date(startDate).toLocaleDateString('pt-BR')}`
                            : endDate
                            ? `Até ${new Date(endDate).toLocaleDateString('pt-BR')}`
                            : 'Todos os registros'}
                          {' • '}
                          Filtro: {exportFilter === 'all' ? 'Todos' : exportFilter === 'critical' ? 'Críticos' : 'Não Críticos'}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-200">
                          <div>
                            <p className="font-semibold text-foreground flex items-center gap-2">
                              <FileSpreadsheet className="h-5 w-5 text-green-600" />
                              Excel
                            </p>
                            <p className="text-xs text-muted-foreground">Planilha detalhada</p>
                          </div>
                          <Button 
                            onClick={handleExportExcel}
                            disabled={isExporting}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Exportar
                          </Button>
                        </div>

                        <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg border border-red-200">
                          <div>
                            <p className="font-semibold text-foreground flex items-center gap-2">
                              <FileDown className="h-5 w-5 text-primary" />
                              PDF
                            </p>
                            <p className="text-xs text-muted-foreground">Relatório profissional</p>
                          </div>
                          <Button 
                            onClick={handleExportPDF}
                            disabled={isExporting}
                            className="bg-primary hover:bg-primary/90"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Exportar
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-6">
                    <h3 className="text-xl font-semibold mb-4 text-foreground">Estatísticas do Sistema</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center p-4 bg-muted rounded-lg">
                        <p className="text-2xl font-bold text-foreground">{surveys.length}</p>
                        <p className="text-sm text-muted-foreground">Total Pesquisas</p>
                      </div>
                      <div className="text-center p-4 bg-muted rounded-lg">
                        <p className="text-2xl font-bold text-foreground">{getTotalClients()}</p>
                        <p className="text-sm text-muted-foreground">Clientes Únicos</p>
                      </div>
                      <div className="text-center p-4 bg-muted rounded-lg">
                        <p className="text-2xl font-bold text-foreground">{allSurveyItems.filter(i => i.resolved_at).length}</p>
                        <p className="text-sm text-muted-foreground">Itens Resolvidos</p>
                      </div>
                      <div className="text-center p-4 bg-muted rounded-lg">
                        <p className="text-2xl font-bold text-primary">
                          {allSurveyItems.filter(i => {
                            if (!i.is_critical || i.resolved_at) return false;
                            const normalized = normalizeRating(i.rating);
                            return normalized === 2.5 || normalized === 6;
                          }).length}
                        </p>
                        <p className="text-sm text-muted-foreground">Críticos Pendentes</p>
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
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground">Pesquisa - {selectedSurvey?.client_name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm bg-muted p-4 rounded-lg">
              <div>
                <p className="text-muted-foreground">Empresa</p>
                <p className="font-semibold text-foreground">{selectedSurvey?.company}</p>
              </div>
              <div>
                <p className="text-muted-foreground">E-mail</p>
                <p className="font-semibold text-foreground">{selectedSurvey?.client_email}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Nota Geral</p>
                <p className="font-semibold text-foreground">{selectedSurvey?.overall_score?.toFixed(2)}/10</p>
              </div>
              <div>
                <p className="text-muted-foreground">Data</p>
                <p className="font-semibold text-foreground">
                  {selectedSurvey && new Date(selectedSurvey.created_at).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={itemFilter} onValueChange={setItemFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filtrar itens" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os itens</SelectItem>
                  <SelectItem value="critical">Críticos pendentes</SelectItem>
                  <SelectItem value="pending">Pendentes</SelectItem>
                  <SelectItem value="resolved">Resolvidos</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-sm text-muted-foreground">
                {filteredSurveyItems.length} de {surveyItems.length} itens
              </span>
            </div>

            {selectedSurvey?.general_feedback && (
              <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                <p className="font-semibold text-blue-800 mb-1">💬 Feedback Geral:</p>
                <p className="text-gray-700 italic">"{selectedSurvey.general_feedback}"</p>
              </div>
            )}

            <div className="space-y-3">
              {filteredSurveyItems.length > 0 ? (
                filteredSurveyItems.map((item) => (
                  <Card key={item.id} className="p-4 bg-card">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-semibold text-sm flex-1 text-foreground">{item.question_text}</h4>
                      <div className="flex gap-2 ml-4">
                        <Badge variant={item.is_critical ? "destructive" : "secondary"}>
                          {getRatingLabel(item.rating)} ({normalizeRating(item.rating)})
                        </Badge>
                        {item.is_critical && <Badge className="bg-primary text-primary-foreground">⚠ Crítico</Badge>}
                      </div>
                    </div>

                    {item.comment && (
                      <p className="text-sm text-muted-foreground mb-2 italic bg-muted p-2 rounded">
                        💬 "{item.comment}"
                      </p>
                    )}

                    <div className="flex justify-between items-center text-xs mt-3">
                      {item.resolution_deadline && (
                        <span className={getDeadlineColor(item.resolution_deadline)}>
                          ⏰ Prazo: {new Date(item.resolution_deadline).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                      {(() => {
                        const normalized = normalizeRating(item.rating);
                        // Notas 8 e 10 são automaticamente resolvidas
                        if (normalized >= 8) {
                          return (
                            <Badge variant="outline" className="text-green-600 border-green-600">
                              ✓ Automaticamente Resolvido (Nota Alta)
                            </Badge>
                          );
                        }
                        // Notas 2.5 e 6 precisam de resolução manual
                        if (item.resolved_at) {
                          return (
                            <Badge variant="outline" className="text-green-600 border-green-600">
                              ✓ Resolvido em {new Date(item.resolved_at).toLocaleDateString('pt-BR')}
                            </Badge>
                          );
                        }
                        return (
                          <Button size="sm" onClick={() => { setSelectedItem(item); setResolutionNotes(""); }}>
                            Resolver Agora
                          </Button>
                        );
                      })()}
                    </div>

                    {item.resolution_notes && (
                      <div className="mt-3 p-3 bg-green-50 border-l-4 border-green-500 rounded text-sm">
                        <p className="font-semibold text-green-800">✓ Resolução:</p>
                        <p className="text-green-700 mt-1">{item.resolution_notes}</p>
                      </div>
                    )}
                  </Card>
                ))
              ) : (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground">Nenhum item encontrado com esse filtro.</p>
                </Card>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground">🔧 Resolver Item</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded">
              <Label className="font-semibold text-yellow-800">📋 Questão</Label>
              <p className="text-sm mt-1">{selectedItem?.question_text}</p>
              <div className="flex gap-2 mt-2">
                <Badge className="bg-primary text-primary-foreground">
                  Nota: {selectedItem && getRatingLabel(selectedItem.rating)} ({selectedItem && normalizeRating(selectedItem.rating)})
                </Badge>
                {selectedItem?.is_critical && <Badge className="bg-primary text-primary-foreground">⚠ Crítico</Badge>}
              </div>
            </div>

            {selectedItem?.comment && (
              <div className="bg-muted p-4 rounded border-l-4 border-muted-foreground">
                <Label className="font-semibold text-foreground">💬 Comentário do Cliente</Label>
                <p className="text-sm mt-1 italic text-muted-foreground">"{selectedItem.comment}"</p>
              </div>
            )}

            {selectedItem?.resolution_deadline && (
              <div className="bg-red-50 p-3 rounded text-sm">
                <p className="font-semibold text-red-800">
                  ⏰ Prazo: {new Date(selectedItem.resolution_deadline).toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="notes" className="text-base font-semibold text-foreground">
                📝 Notas de Resolução *
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Descreva como o problema foi resolvido. O cliente receberá um email com esta resolução.
              </p>
              <Textarea
                id="notes"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Ex: Entramos em contato com o cliente, identificamos o problema e implementamos melhorias..."
                rows={6}
                className="resize-none"
              />
            </div>

            <Button 
              onClick={handleResolveItem} 
              className="w-full"
              disabled={!resolutionNotes.trim()}
            >
              ✓ Confirmar Resolução e Notificar Cliente
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!surveyToDelete} onOpenChange={() => setSurveyToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-foreground">Excluir Pesquisa</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir a pesquisa de <strong>{surveyToDelete?.client_name}</strong>? 
              Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSurveyToDelete(null)}>
              Cancelar
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDeleteSurvey}
              disabled={isDeleting}
            >
              {isDeleting ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}