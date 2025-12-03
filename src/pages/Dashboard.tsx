import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { LogOut, AlertCircle, Clock, CheckCircle2, BarChart3, Home, FileText, Settings, ArrowLeft, Menu, X, TrendingUp, Download, Calendar, User, FileSpreadsheet, FileDown } from "lucide-react";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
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

const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6'];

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

  useEffect(() => {
    checkAuth();
    fetchSurveys();
    fetchAllSurveyItems();
    
    // Real-time subscription
    const channel = supabase
      .channel('survey-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'survey_responses'
        },
        () => {
          fetchSurveys();
          fetchAllSurveyItems();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'survey_items'
        },
        () => {
          fetchAllSurveyItems();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
    }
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

    // Atualizar lista local
    const updatedItems = surveyItems.map(item => 
      item.id === selectedItem.id 
        ? { ...item, resolved_at: new Date().toISOString(), resolution_notes: resolutionNotes }
        : item
    );
    setSurveyItems(updatedItems);

    // Atualizar allSurveyItems também
    setAllSurveyItems(prev => prev.map(item =>
      item.id === selectedItem.id
        ? { ...item, resolved_at: new Date().toISOString(), resolution_notes: resolutionNotes }
        : item
    ));

    // Verificar se todos os itens críticos foram resolvidos para atualizar status da pesquisa
    const surveyCriticalItems = allSurveyItems.filter(item => 
      item.survey_response_id === selectedSurvey?.id && item.is_critical
    );
    
    const allCriticalResolved = surveyCriticalItems.every(item => item.resolved_at !== null);

    // Se todos os críticos foram resolvidos, atualizar status para "resolved"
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
    
    // Enviar email de resolução
    await supabase.functions.invoke("send-resolution-email", {
      body: {
        clientEmail: selectedSurvey?.client_email,
        clientName: selectedSurvey?.client_name,
        questionText: selectedItem.question_text,
        resolutionNotes,
      },
    });

    setSelectedItem(null);
    setResolutionNotes("");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  // Agrupar surveys por cliente para mostrar na aba "Resolvidas"
  const getGroupedSurveys = () => {
    const grouped: Record<string, SurveyResponse & { items: SurveyItem[] }> = {};
    
    surveys.forEach(survey => {
      const key = `${survey.client_name}-${survey.company}`;
      if (!grouped[key]) {
        grouped[key] = {
          ...survey,
          items: allSurveyItems.filter(item => item.survey_response_id === survey.id)
        };
      } else {
        // Se já existe, adiciona os itens
        const existingItems = grouped[key].items;
        const newItems = allSurveyItems.filter(item => item.survey_response_id === survey.id);
        grouped[key].items = [...existingItems, ...newItems];
      }
    });
    
    return Object.values(grouped);
  };

  const getCriticalSurveys = () => surveys.filter(s => s.has_critical_issues);
  const getPendingSurveys = () => surveys.filter(s => s.status === "pending");
  
  // Nova lógica: agrupar itens resolvidos por cliente
  const getResolvedItemsByClient = () => {
    const grouped: Record<string, { 
      clientName: string; 
      company: string; 
      clientEmail: string;
      items: SurveyItem[]; 
    }> = {};
    
    allSurveyItems.filter(item => item.resolved_at !== null).forEach(item => {
      const survey = surveys.find(s => s.id === item.survey_response_id);
      if (!survey) return;
      
      const key = `${survey.client_name}-${survey.company}`;
      if (!grouped[key]) {
        grouped[key] = {
          clientName: survey.client_name,
          company: survey.company,
          clientEmail: survey.client_email,
          items: []
        };
      }
      grouped[key].items.push(item);
    });
    
    return Object.values(grouped);
  };

  // Manter função antiga para compatibilidade com cards de estatísticas
  const getResolvedSurveys = () => {
    const grouped = getGroupedSurveys();
    return grouped.filter(group => 
      group.items.filter(item => item.is_critical).every(item => item.resolved_at !== null)
    );
  };

  // ========== CÁLCULOS REAIS DOS GRÁFICOS ==========
  
  // 1. Tendência de Satisfação Mensal (últimos 6 meses)
  const getSatisfactionTrend = () => {
    const monthsData: Record<string, { total: number; count: number }> = {};
    const now = new Date();
    
    // Inicializar últimos 6 meses
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      monthsData[monthKey] = { total: 0, count: 0 };
    }

    // Calcular médias por mês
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
        : 0
    }));
  };

  // 2. Desempenho por Departamento (baseado nas perguntas)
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
      
      Object.keys(departments).forEach(dept => {
        const keywords = departments[dept].keywords;
        if (keywords.some(keyword => questionLower.includes(keyword.toLowerCase()))) {
          departments[dept].total += item.rating;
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

  // 3. Distribuição de Status
  const getStatusData = () => [
    { name: 'Críticas', value: getCriticalSurveys().length },
    { name: 'Pendentes', value: getPendingSurveys().length },
    { name: 'Resolvidas', value: getResolvedSurveys().length }
  ].filter(item => item.value > 0);

  // 4. Tempo Médio de Resolução (em dias)
  const getAverageResolutionTime = () => {
    const resolvedItems = allSurveyItems.filter(item => item.resolved_at && item.is_critical);
    
    if (resolvedItems.length === 0) return "0.0";

    const totalDays = resolvedItems.reduce((sum, item) => {
      const created = new Date(item.created_at);
      const resolved = new Date(item.resolved_at!);
      const days = (resolved.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
      return sum + days;
    }, 0);

    return (totalDays / resolvedItems.length).toFixed(1);
  };

  // 5. Nota Média Geral
  const getOverallAverageScore = () => {
    if (surveys.length === 0) return "0.0";
    const total = surveys.reduce((sum, s) => sum + (s.overall_score || 0), 0);
    return (total / surveys.length).toFixed(1);
  };

  // 6. Taxa de Resolução
  const getResolutionRate = () => {
    const totalCriticalItems = allSurveyItems.filter(i => i.is_critical).length;
    if (totalCriticalItems === 0) return "0.0";
    const resolvedCriticalItems = allSurveyItems.filter(i => i.is_critical && i.resolved_at).length;
    return ((resolvedCriticalItems / totalCriticalItems) * 100).toFixed(1);
  };

  // Funções de exportação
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

  const getDeadlineColor = (deadline: string) => {
    const daysLeft = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) return "text-red-600";
    if (daysLeft <= 1) return "text-yellow-600";
    return "text-gray-600";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-white border-r transition-all duration-300 flex flex-col shadow-lg`}>
        <div className="p-4 border-b flex items-center justify-between">
          {sidebarOpen && (
            <img 
              src="https://sistema.tecnoiso.com/wp-content/uploads/2016/09/tecnoiso_logo_R1.png" 
              alt="Tecnoiso" 
              className="h-12 object-contain"
            />
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="ml-auto hover:bg-gray-100"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Button
            variant={activeTab === "overview" ? "default" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("overview")}
          >
            <Home className="h-5 w-5 mr-3" />
            {sidebarOpen && "Visão Geral"}
          </Button>

          <Button
            variant={activeTab === "surveys" ? "default" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("surveys")}
          >
            <FileText className="h-5 w-5 mr-3" />
            {sidebarOpen && "Pesquisas"}
          </Button>

          <Button
            variant={activeTab === "analytics" ? "default" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("analytics")}
          >
            <BarChart3 className="h-5 w-5 mr-3" />
            {sidebarOpen && "Análises"}
          </Button>

          <Button
            variant={activeTab === "settings" ? "default" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("settings")}
          >
            <Settings className="h-5 w-5 mr-3" />
            {sidebarOpen && "Configurações"}
          </Button>
        </nav>

        <div className="p-4 border-t">
          <Button
            variant="outline"
            className="w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={handleLogout}
          >
            <LogOut className="h-5 w-5 mr-3" />
            {sidebarOpen && "Sair"}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Header */}
        <header className="bg-white border-b sticky top-0 z-40 shadow-sm">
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
                <h1 className="text-2xl font-bold bg-gradient-to-r from-red-600 to-red-400 bg-clip-text text-transparent">
                  Painel da Qualidade
                </h1>
                <p className="text-sm text-gray-500">Sistema de Gestão de Satisfação - TecnoISO</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-sm text-gray-500 hidden md:block">
                {new Date().toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/")}
                className="flex items-center gap-2"
              >
                <Home className="h-4 w-4" />
                Início
              </Button>
            </div>
          </div>
        </header>

        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Carregando dados...</p>
              </div>
            </div>
          ) : (
            <>
              {/* Overview Tab */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <Card className="p-6 hover:shadow-lg transition-all duration-300 border-l-4 border-l-red-500 bg-gradient-to-br from-white to-red-50">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-full bg-red-100">
                          <AlertCircle className="w-10 h-10 text-red-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Críticas</p>
                          <p className="text-4xl font-bold text-red-600">
                            {getCriticalSurveys().length}
                          </p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-6 hover:shadow-lg transition-all duration-300 border-l-4 border-l-yellow-500 bg-gradient-to-br from-white to-yellow-50">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-full bg-yellow-100">
                          <Clock className="w-10 h-10 text-yellow-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Pendentes</p>
                          <p className="text-4xl font-bold text-yellow-600">
                            {getPendingSurveys().length}
                          </p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-6 hover:shadow-lg transition-all duration-300 border-l-4 border-l-green-500 bg-gradient-to-br from-white to-green-50">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-full bg-green-100">
                          <CheckCircle2 className="w-10 h-10 text-green-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Resolvidas</p>
                          <p className="text-4xl font-bold text-green-600">
                            {getResolvedSurveys().length}
                          </p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-6 hover:shadow-lg transition-all duration-300 border-l-4 border-l-blue-500 bg-gradient-to-br from-white to-blue-50">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-full bg-blue-100">
                          <TrendingUp className="w-10 h-10 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Satisfação</p>
                          <p className="text-4xl font-bold text-blue-600">
                            {getOverallAverageScore()}
                          </p>
                          <p className="text-xs text-gray-500">de 5.0</p>
                        </div>
                      </div>
                    </Card>
                  </div>

                  {satisfactionTrend.some(d => d.nota > 0) || departmentScores.length > 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <Card className="p-6">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                          📈 Tendência de Satisfação
                        </h3>
                        {satisfactionTrend.some(d => d.nota > 0) ? (
                          <ResponsiveContainer width="100%" height={250}>
                            <LineChart data={satisfactionTrend}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                              <XAxis dataKey="mes" stroke="#6b7280" />
                              <YAxis domain={[0, 5]} stroke="#6b7280" />
                              <Tooltip 
                                contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                              />
                              <Legend />
                              <Line 
                                type="monotone" 
                                dataKey="nota" 
                                stroke="#ef4444" 
                                strokeWidth={3} 
                                name="Nota Média"
                                dot={{ fill: '#ef4444', r: 5 }}
                                activeDot={{ r: 7 }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="h-64 flex items-center justify-center text-gray-400">
                            Sem dados suficientes
                          </div>
                        )}
                      </Card>

                      <Card className="p-6">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                          🎯 Distribuição de Status
                        </h3>
                        {statusData.length > 0 ? (
                          <ResponsiveContainer width="100%" height={250}>
                            <PieChart>
                              <Pie
                                data={statusData}
                                cx="50%"
                                cy="50%"
                                labelLine={false}
                                label={(entry) => `${entry.name}: ${entry.value}`}
                                outerRadius={80}
                                fill="#8884d8"
                                dataKey="value"
                              >
                                {statusData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip />
                            </PieChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="h-64 flex items-center justify-center text-gray-400">
                            Nenhuma pesquisa registrada
                          </div>
                        )}
                      </Card>
                    </div>
                  ) : (
                    <Card className="p-12 text-center">
                      <BarChart3 className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                      <h3 className="text-xl font-semibold text-gray-600 mb-2">
                        Aguardando Dados
                      </h3>
                      <p className="text-gray-500">
                        Os gráficos aparecerão assim que houver pesquisas respondidas
                      </p>
                    </Card>
                  )}
                </div>
              )}

              {/* Surveys Tab */}
              {activeTab === "surveys" && (
                <div className="space-y-6">
                  <Tabs defaultValue="all" className="space-y-6">
                    <TabsList className="bg-white p-1 shadow-sm">
                      <TabsTrigger value="all">Todas ({surveys.length})</TabsTrigger>
                      <TabsTrigger value="critical">Críticas ({getCriticalSurveys().length})</TabsTrigger>
                      <TabsTrigger value="pending">Pendentes ({getPendingSurveys().length})</TabsTrigger>
                      <TabsTrigger value="resolved">Resolvidas ({getResolvedSurveys().length})</TabsTrigger>
                    </TabsList>

                    <TabsContent value="all" className="space-y-4">
                      {surveys.length > 0 ? (
                        surveys.map((survey) => (
                          <SurveyCard key={survey.id} survey={survey} onView={handleViewSurvey} />
                        ))
                      ) : (
                        <Card className="p-12 text-center">
                          <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                          <p className="text-gray-600">Nenhuma pesquisa registrada ainda</p>
                        </Card>
                      )}
                    </TabsContent>

                    <TabsContent value="critical" className="space-y-4">
                      {getCriticalSurveys().length > 0 ? (
                        getCriticalSurveys().map((survey) => (
                          <SurveyCard key={survey.id} survey={survey} onView={handleViewSurvey} />
                        ))
                      ) : (
                        <Card className="p-8 text-center">
                          <CheckCircle2 className="w-16 h-16 mx-auto text-green-500 mb-4" />
                          <p className="text-gray-600">Nenhuma pesquisa crítica no momento!</p>
                        </Card>
                      )}
                    </TabsContent>

                    <TabsContent value="pending" className="space-y-4">
                      {getPendingSurveys().length > 0 ? (
                        getPendingSurveys().map((survey) => (
                          <SurveyCard key={survey.id} survey={survey} onView={handleViewSurvey} />
                        ))
                      ) : (
                        <Card className="p-8 text-center">
                          <CheckCircle2 className="w-16 h-16 mx-auto text-green-500 mb-4" />
                          <p className="text-gray-600">Todas as pesquisas foram processadas!</p>
                        </Card>
                      )}
                    </TabsContent>

                     <TabsContent value="resolved" className="space-y-4">
                      {getResolvedItemsByClient().length > 0 ? (
                        getResolvedItemsByClient().map((clientGroup) => (
                          <Card key={`${clientGroup.clientName}-${clientGroup.company}`} className="p-6 hover:shadow-lg transition-all">
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex items-center gap-3">
                                <div className="p-2 bg-green-100 rounded-full">
                                  <User className="h-5 w-5 text-green-600" />
                                </div>
                                <div>
                                  <h3 className="text-lg font-bold text-gray-900">{clientGroup.clientName}</h3>
                                  <p className="text-sm text-gray-600">{clientGroup.company}</p>
                                  <p className="text-xs text-gray-500">{clientGroup.clientEmail}</p>
                                </div>
                              </div>
                              <Badge className="bg-green-100 text-green-800 border-green-200">
                                {clientGroup.items.length} {clientGroup.items.length === 1 ? 'item resolvido' : 'itens resolvidos'}
                              </Badge>
                            </div>
                            
                            <div className="space-y-2">
                              {clientGroup.items.map((item) => (
                                <div key={item.id} className="flex items-center gap-3 p-3 bg-green-50 rounded-lg border border-green-100">
                                  <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-gray-900 truncate">{item.question_text}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                      <span className="text-xs text-gray-600">
                                        Nota: {item.rating}/5
                                      </span>
                                      <span className="text-xs text-gray-400">•</span>
                                      <span className="text-xs text-gray-600">
                                        Resolvido em: {new Date(item.resolved_at!).toLocaleDateString('pt-BR')}
                                      </span>
                                    </div>
                                    {item.resolution_notes && (
                                      <p className="text-xs text-gray-600 mt-1 italic">
                                        "{item.resolution_notes.substring(0, 100)}{item.resolution_notes.length > 100 ? '...' : ''}"
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </Card>
                        ))
                      ) : (
                        <Card className="p-8 text-center">
                          <Clock className="w-16 h-16 mx-auto text-yellow-500 mb-4" />
                          <p className="text-gray-600">Nenhum item resolvido ainda.</p>
                        </Card>
                      )}
                    </TabsContent>
                  </Tabs>
                </div>
              )}

              {/* Analytics Tab */}
              {activeTab === "analytics" && (
                <div className="space-y-6">
                  {departmentScores.length > 0 ? (
                    <>
                      <Card className="p-6">
                        <h3 className="text-xl font-semibold mb-4">📊 Desempenho por Departamento</h3>
                        <ResponsiveContainer width="100%" height={400}>
                          <BarChart data={departmentScores}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis dataKey="departamento" stroke="#6b7280" />
                            <YAxis domain={[0, 5]} stroke="#6b7280" />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                              formatter={(value: number) => [value.toFixed(2), "Nota"]}
                            />
                            <Legend />
                            <Bar dataKey="nota" fill="#ef4444" name="Nota Média" radius={[8, 8, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </Card>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <Card className="p-6">
                          <h3 className="text-lg font-semibold mb-2">Taxa de Resolução</h3>
                          <p className="text-4xl font-bold text-green-600">
                            {getResolutionRate()}%
                          </p>
                          <p className="text-sm text-gray-600 mt-2">
                            {getResolvedSurveys().length} de {surveys.length} resolvidas
                          </p>
                        </Card>

                        <Card className="p-6">
                          <h3 className="text-lg font-semibold mb-2">Tempo Médio de Resposta</h3>
                          <p className="text-4xl font-bold text-blue-600">{getAverageResolutionTime()} dias</p>
                          <p className="text-sm text-gray-600 mt-2">Meta: 3 dias para críticos</p>
                        </Card>

                        <Card className="p-6">
                          <h3 className="text-lg font-semibold mb-2">Satisfação Geral</h3>
                          <p className="text-4xl font-bold text-purple-600">{getOverallAverageScore()}</p>
                          <p className="text-sm text-gray-600 mt-2">Média de {surveys.length} pesquisas</p>
                        </Card>
                      </div>
                    </>
                  ) : (
                    <Card className="p-12 text-center">
                      <BarChart3 className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                      <h3 className="text-xl font-semibold text-gray-600 mb-2">
                        Aguardando Dados
                      </h3>
                      <p className="text-gray-500">
                        As análises aparecerão assim que houver pesquisas respondidas
                      </p>
                    </Card>
                  )}
                </div>
              )}

              {/* Settings Tab */}
              {activeTab === "settings" && (
                <div className="space-y-6">
                  <Card className="p-6">
                    <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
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
                          <input
                            id="startDate"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="endDate" className="flex items-center gap-2 mb-2">
                            <Calendar className="h-4 w-4" />
                            Data Final
                          </Label>
                          <input
                            id="endDate"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      {/* Filter Selection */}
                      <div>
                        <Label className="flex items-center gap-2 mb-2">
                          Filtrar por tipo
                        </Label>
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
                            className={exportFilter === 'critical' ? 'bg-red-600 hover:bg-red-700' : 'border-red-300 text-red-600 hover:bg-red-50'}
                          >
                            Apenas Críticos
                          </Button>
                          <Button
                            variant={exportFilter === 'non-critical' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setExportFilter('non-critical')}
                            className={exportFilter === 'non-critical' ? 'bg-green-600 hover:bg-green-700' : 'border-green-300 text-green-600 hover:bg-green-50'}
                          >
                            Apenas Não Críticos
                          </Button>
                        </div>
                      </div>

                      {/* Period info */}
                      <div className="p-3 bg-gray-50 rounded-lg">
                        <p className="text-sm text-gray-600">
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

                      {/* Export Buttons */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center justify-between p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                          <div>
                            <p className="font-semibold text-gray-900 flex items-center gap-2">
                              <FileSpreadsheet className="h-5 w-5 text-green-600" />
                              Excel
                            </p>
                            <p className="text-xs text-gray-600">
                              Planilhas separadas para críticos e não críticos
                            </p>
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

                        <div className="flex items-center justify-between p-4 bg-gradient-to-r from-red-50 to-orange-50 rounded-lg border border-red-200">
                          <div>
                            <p className="font-semibold text-gray-900 flex items-center gap-2">
                              <FileDown className="h-5 w-5 text-red-600" />
                              PDF
                            </p>
                            <p className="text-xs text-gray-600">
                              Com logo, cores e formatação profissional
                            </p>
                          </div>
                          <Button 
                            onClick={handleExportPDF}
                            disabled={isExporting}
                            className="bg-red-600 hover:bg-red-700"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Exportar
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-6">
                    <h3 className="text-xl font-semibold mb-4">📊 Estatísticas do Sistema</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center p-4 bg-blue-50 rounded-lg">
                        <p className="text-2xl font-bold text-blue-600">{surveys.length}</p>
                        <p className="text-sm text-gray-600">Total de Pesquisas</p>
                      </div>
                      <div className="text-center p-4 bg-green-50 rounded-lg">
                        <p className="text-2xl font-bold text-green-600">{allSurveyItems.length}</p>
                        <p className="text-sm text-gray-600">Total de Avaliações</p>
                      </div>
                      <div className="text-center p-4 bg-purple-50 rounded-lg">
                        <p className="text-2xl font-bold text-purple-600">
                          {allSurveyItems.filter(i => i.resolved_at).length}
                        </p>
                        <p className="text-sm text-gray-600">Itens Resolvidos</p>
                      </div>
                      <div className="text-center p-4 bg-orange-50 rounded-lg">
                        <p className="text-2xl font-bold text-orange-600">
                          {allSurveyItems.filter(i => i.is_critical && !i.resolved_at).length}
                        </p>
                        <p className="text-sm text-gray-600">Críticos Pendentes</p>
                      </div>
                    </div>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Survey Details Dialog */}
      <Dialog open={!!selectedSurvey} onOpenChange={() => setSelectedSurvey(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pesquisa - {selectedSurvey?.client_name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm bg-gray-50 p-4 rounded-lg">
              <div>
                <p className="text-gray-600">Empresa</p>
                <p className="font-semibold">{selectedSurvey?.company}</p>
              </div>
              <div>
                <p className="text-gray-600">E-mail</p>
                <p className="font-semibold">{selectedSurvey?.client_email}</p>
              </div>
              <div>
                <p className="text-gray-600">Nota Geral</p>
                <p className="font-semibold">{selectedSurvey?.overall_score?.toFixed(2)}/5.00</p>
              </div>
              <div>
                <p className="text-gray-600">Data</p>
                <p className="font-semibold">
                  {selectedSurvey && new Date(selectedSurvey.created_at).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            {selectedSurvey?.general_feedback && (
              <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                <p className="font-semibold text-blue-800 mb-1">💬 Feedback Geral do Cliente:</p>
                <p className="text-gray-700 italic">"{selectedSurvey.general_feedback}"</p>
              </div>
            )}

            <div className="space-y-3">
              {surveyItems.length > 0 ? (
                surveyItems.map((item) => (
                  <Card key={item.id} className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-semibold text-sm flex-1">{item.question_text}</h4>
                      <div className="flex gap-2 ml-4">
                        <Badge variant={item.is_critical ? "destructive" : "secondary"}>
                          {item.rating}/5
                        </Badge>
                        {item.is_critical && <Badge variant="destructive">⚠ Crítico</Badge>}
                      </div>
                    </div>

                    {item.comment && (
                      <p className="text-sm text-gray-600 mb-2 italic bg-gray-50 p-2 rounded">
                        💬 "{item.comment}"
                      </p>
                    )}

                    <div className="flex justify-between items-center text-xs mt-3">
                      {item.resolution_deadline && (
                        <span className={getDeadlineColor(item.resolution_deadline)}>
                          ⏰ Prazo: {new Date(item.resolution_deadline).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                      {item.resolved_at ? (
                        <Badge variant="outline" className="text-green-600 border-green-600">
                          ✓ Resolvido em {new Date(item.resolved_at).toLocaleDateString('pt-BR')}
                        </Badge>
                      ) : (
                        <Button size="sm" onClick={() => { setSelectedItem(item); setResolutionNotes(""); }}>
                          Resolver Agora
                        </Button>
                      )}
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
                  <p className="text-gray-500">Nenhum item encontrado para esta pesquisa.</p>
                </Card>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Resolution Dialog */}
      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>🔧 Resolver Item Crítico</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded">
              <Label className="font-semibold text-yellow-800">📋 Questão</Label>
              <p className="text-sm mt-1">{selectedItem?.question_text}</p>
              <div className="flex gap-2 mt-2">
                <Badge variant="destructive">Nota: {selectedItem?.rating}/5</Badge>
                {selectedItem?.is_critical && <Badge variant="destructive">⚠ Crítico</Badge>}
              </div>
            </div>

            {selectedItem?.comment && (
              <div className="bg-gray-50 p-4 rounded border-l-4 border-gray-400">
                <Label className="font-semibold">💬 Comentário do Cliente</Label>
                <p className="text-sm mt-1 italic">"{selectedItem.comment}"</p>
              </div>
            )}

            {selectedItem?.resolution_deadline && (
              <div className="bg-red-50 p-3 rounded text-sm">
                <p className="font-semibold text-red-800">
                  ⏰ Prazo de Resolução: {new Date(selectedItem.resolution_deadline).toLocaleDateString('pt-BR')}
                </p>
                <p className="text-red-600 text-xs mt-1">
                  {selectedItem.is_critical ? "Crítico - Resolver em até 3 dias" : "Revisar em até 15 dias"}
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="notes" className="text-base font-semibold">
                📝 Notas de Resolução *
              </Label>
              <p className="text-xs text-gray-600 mb-2">
                Descreva detalhadamente como o problema foi resolvido e as ações tomadas.
              </p>
              <Textarea
                id="notes"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Ex: Entramos em contato com o cliente, identificamos o problema no processo de e-mail e implementamos melhorias no tempo de resposta. A equipe foi treinada para responder em até 24 horas."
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
    </div>
  );
}

function SurveyCard({ survey, onView }: { survey: SurveyResponse; onView: (survey: SurveyResponse) => void }) {
  return (
    <Card className="p-6 hover:shadow-lg transition-all cursor-pointer" onClick={() => onView(survey)}>
      <div className="flex justify-between items-start">
        <div className="space-y-2 flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-lg font-semibold">{survey.client_name}</h3>
            {survey.has_critical_issues && (
              <Badge variant="destructive">⚠ Crítico</Badge>
            )}
            <Badge
              variant={
                survey.status === "resolved"
                  ? "outline"
                  : survey.status === "in_progress"
                  ? "secondary"
                  : "default"
              }
              className={
                survey.status === "resolved"
                  ? "bg-green-100 text-green-800 border-green-300"
                  : ""
              }
            >
              {survey.status === "resolved"
                ? "✓ Resolvido"
                : survey.status === "in_progress"
                ? "🔄 Em Progresso"
                : "⏳ Pendente"}
            </Badge>
          </div>

          <div className="text-sm text-gray-600 space-y-1">
            <p>🏢 Empresa: <span className="font-medium">{survey.company}</span></p>
            <p>📧 E-mail: <span className="font-medium">{survey.client_email}</span></p>
            <p>📅 Data: <span className="font-medium">{new Date(survey.created_at).toLocaleDateString('pt-BR')}</span></p>
          </div>

          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-2">
              <div className="bg-gray-200 rounded-full h-2 w-32">
                <div 
                  className="bg-gradient-to-r from-red-500 to-green-500 h-2 rounded-full transition-all"
                  style={{ width: `${(survey.overall_score / 5) * 100}%` }}
                />
              </div>
              <span className="text-sm font-semibold">
                {survey.overall_score?.toFixed(1) || "0.0"}/5.0
              </span>
            </div>
          </div>
        </div>

        <Button variant="outline" className="ml-4">
          Ver Detalhes →
        </Button>
      </div>
    </Card>
  );
}

function ResolvedSurveyCard({ group, onView }: { group: SurveyResponse & { items: SurveyItem[] }; onView: (survey: SurveyResponse) => void }) {
  const resolvedItems = group.items.filter(item => item.resolved_at);
  const totalItems = group.items.length;
  
  return (
    <Card className="p-6 hover:shadow-lg transition-all cursor-pointer" onClick={() => onView(group)}>
      <div className="flex justify-between items-start">
        <div className="space-y-2 flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-lg font-semibold">{group.client_name}</h3>
            <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300">
              ✓ Resolvido
            </Badge>
            <Badge variant="secondary" className="bg-blue-100 text-blue-800">
              {resolvedItems.length}/{totalItems} itens resolvidos
            </Badge>
          </div>

          <div className="text-sm text-gray-600 space-y-1">
            <p>🏢 Empresa: <span className="font-medium">{group.company}</span></p>
            <p>📧 E-mail: <span className="font-medium">{group.client_email}</span></p>
            <p>📅 Data: <span className="font-medium">{new Date(group.created_at).toLocaleDateString('pt-BR')}</span></p>
          </div>

          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-2">
              <div className="w-full bg-gray-200 rounded-full h-2 w-32">
                <div 
                  className="bg-gradient-to-r from-red-500 to-green-500 h-2 rounded-full transition-all"
                  style={{ width: `${(group.overall_score / 5) * 100}%` }}
                />
              </div>
              <span className="text-sm font-semibold">
                {group.overall_score?.toFixed(1) || "0.0"}/5.0
              </span>
            </div>
          </div>

          {/* Mostrar itens resolvidos */}
          <div className="mt-3 space-y-2">
            <p className="text-xs font-medium text-gray-500">Itens resolvidos:</p>
            {resolvedItems.slice(0, 3).map((item, index) => (
              <div key={item.id} className="flex items-center gap-2 text-xs">
                <CheckCircle2 className="h-3 w-3 text-green-500" />
                <span className="text-gray-600 truncate">
                  {item.question_text}
                </span>
              </div>
            ))}
            {resolvedItems.length > 3 && (
              <p className="text-xs text-gray-500">
                +{resolvedItems.length - 3} mais...
              </p>
            )}
          </div>
        </div>

        <Button variant="outline" className="ml-4">
          Ver Detalhes →
        </Button>
      </div>
    </Card>
  );
}