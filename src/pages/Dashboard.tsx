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
import { LogOut, AlertCircle, Clock, CheckCircle2 } from "lucide-react";

interface SurveyResponse {
  id: string;
  client_name: string;
  client_email: string;
  company: string;
  created_at: string;
  status: string;
  overall_score: number;
  has_critical_issues: boolean;
}

interface SurveyItem {
  id: string;
  question_text: string;
  rating: number;
  comment: string;
  is_critical: boolean;
  resolution_deadline: string;
  resolved_at: string | null;
  resolution_notes: string | null;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [surveys, setSurveys] = useState<SurveyResponse[]>([]);
  const [selectedSurvey, setSelectedSurvey] = useState<SurveyResponse | null>(null);
  const [surveyItems, setSurveyItems] = useState<SurveyItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<SurveyItem | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
    fetchSurveys();
    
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
        () => fetchSurveys()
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
    } else {
      setSurveys(data || []);
    }
    setLoading(false);
  };

  const fetchSurveyItems = async (surveyId: string) => {
    const { data, error } = await supabase
      .from("survey_items")
      .select("*")
      .eq("survey_response_id", surveyId)
      .order("created_at", { ascending: true });

    if (error) {
      toast.error("Erro ao carregar itens da pesquisa");
    } else {
      setSurveyItems(data || []);
    }
  };

  const handleViewSurvey = async (survey: SurveyResponse) => {
    setSelectedSurvey(survey);
    await fetchSurveyItems(survey.id);
  };

  const handleResolveItem = async () => {
    if (!selectedItem || !resolutionNotes.trim()) {
      toast.error("Por favor, adicione notas de resolução");
      return;
    }

    const { error } = await supabase
      .from("survey_items")
      .update({
        resolved_at: new Date().toISOString(),
        resolution_notes: resolutionNotes,
      })
      .eq("id", selectedItem.id);

    if (error) {
      toast.error("Erro ao resolver item");
    } else {
      toast.success("Item resolvido com sucesso!");
      
      // Send resolution email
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
      if (selectedSurvey) {
        fetchSurveyItems(selectedSurvey.id);
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const getCriticalSurveys = () => surveys.filter(s => s.has_critical_issues);
  const getPendingSurveys = () => surveys.filter(s => s.status === "pending");
  const getResolvedSurveys = () => surveys.filter(s => s.status === "resolved");

  const getDeadlineColor = (deadline: string) => {
    const daysLeft = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) return "text-critical";
    if (daysLeft <= 1) return "text-warning";
    return "text-muted-foreground";
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Painel da Qualidade</h1>
          <Button onClick={handleLogout} variant="outline" size="sm">
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="p-6">
            <div className="flex items-center gap-4">
              <AlertCircle className="w-10 h-10 text-critical" />
              <div>
                <p className="text-sm text-muted-foreground">Críticas</p>
                <p className="text-3xl font-bold">{getCriticalSurveys().length}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-4">
              <Clock className="w-10 h-10 text-warning" />
              <div>
                <p className="text-sm text-muted-foreground">Pendentes</p>
                <p className="text-3xl font-bold">{getPendingSurveys().length}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-4">
              <CheckCircle2 className="w-10 h-10 text-success" />
              <div>
                <p className="text-sm text-muted-foreground">Resolvidas</p>
                <p className="text-3xl font-bold">{getResolvedSurveys().length}</p>
              </div>
            </div>
          </Card>
        </div>

        <Tabs defaultValue="all" className="space-y-6">
          <TabsList>
            <TabsTrigger value="all">Todas</TabsTrigger>
            <TabsTrigger value="critical">Críticas</TabsTrigger>
            <TabsTrigger value="pending">Pendentes</TabsTrigger>
            <TabsTrigger value="resolved">Resolvidas</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {surveys.map((survey) => (
              <SurveyCard
                key={survey.id}
                survey={survey}
                onView={handleViewSurvey}
              />
            ))}
          </TabsContent>

          <TabsContent value="critical" className="space-y-4">
            {getCriticalSurveys().map((survey) => (
              <SurveyCard
                key={survey.id}
                survey={survey}
                onView={handleViewSurvey}
              />
            ))}
          </TabsContent>

          <TabsContent value="pending" className="space-y-4">
            {getPendingSurveys().map((survey) => (
              <SurveyCard
                key={survey.id}
                survey={survey}
                onView={handleViewSurvey}
              />
            ))}
          </TabsContent>

          <TabsContent value="resolved" className="space-y-4">
            {getResolvedSurveys().map((survey) => (
              <SurveyCard
                key={survey.id}
                survey={survey}
                onView={handleViewSurvey}
              />
            ))}
          </TabsContent>
        </Tabs>
      </main>

      {/* Survey Details Dialog */}
      <Dialog open={!!selectedSurvey} onOpenChange={() => setSelectedSurvey(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Pesquisa - {selectedSurvey?.client_name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Empresa</p>
                <p className="font-semibold">{selectedSurvey?.company}</p>
              </div>
              <div>
                <p className="text-muted-foreground">E-mail</p>
                <p className="font-semibold">{selectedSurvey?.client_email}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Nota Geral</p>
                <p className="font-semibold">{selectedSurvey?.overall_score?.toFixed(2)}/5.00</p>
              </div>
              <div>
                <p className="text-muted-foreground">Data</p>
                <p className="font-semibold">
                  {selectedSurvey && new Date(selectedSurvey.created_at).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {surveyItems.map((item) => (
                <Card key={item.id} className="p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-semibold">{item.question_text}</h4>
                    <div className="flex gap-2">
                      <Badge variant={item.is_critical ? "destructive" : "secondary"}>
                        {item.rating}/5
                      </Badge>
                      {item.is_critical && (
                        <Badge variant="destructive">Crítico</Badge>
                      )}
                    </div>
                  </div>

                  {item.comment && (
                    <p className="text-sm text-muted-foreground mb-2">
                      {item.comment}
                    </p>
                  )}

                  <div className="flex justify-between items-center text-xs">
                    <span className={getDeadlineColor(item.resolution_deadline)}>
                      Prazo: {new Date(item.resolution_deadline).toLocaleDateString('pt-BR')}
                    </span>
                    {item.resolved_at ? (
                      <Badge variant="outline" className="text-success">
                        Resolvido
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedItem(item);
                          setResolutionNotes("");
                        }}
                      >
                        Resolver
                      </Button>
                    )}
                  </div>

                  {item.resolution_notes && (
                    <div className="mt-2 p-2 bg-success/10 rounded text-sm">
                      <p className="font-semibold">Resolução:</p>
                      <p>{item.resolution_notes}</p>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Resolution Dialog */}
      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolver Item</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Questão</Label>
              <p className="text-sm font-semibold">{selectedItem?.question_text}</p>
            </div>

            <div>
              <Label htmlFor="notes">Notas de Resolução</Label>
              <Textarea
                id="notes"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Descreva como o problema foi resolvido..."
                rows={5}
              />
            </div>

            <Button onClick={handleResolveItem} className="w-full">
              Confirmar Resolução
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SurveyCard({
  survey,
  onView,
}: {
  survey: SurveyResponse;
  onView: (survey: SurveyResponse) => void;
}) {
  return (
    <Card className="p-6">
      <div className="flex justify-between items-start">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold">{survey.client_name}</h3>
            {survey.has_critical_issues && (
              <Badge variant="destructive">Crítico</Badge>
            )}
            <Badge
              variant={
                survey.status === "resolved"
                  ? "outline"
                  : survey.status === "in_progress"
                  ? "secondary"
                  : "default"
              }
            >
              {survey.status === "resolved"
                ? "Resolvido"
                : survey.status === "in_progress"
                ? "Em Progresso"
                : "Pendente"}
            </Badge>
          </div>

          <div className="text-sm text-muted-foreground space-y-1">
            <p>Empresa: {survey.company}</p>
            <p>E-mail: {survey.client_email}</p>
            <p>
              Data: {new Date(survey.created_at).toLocaleDateString('pt-BR')}
            </p>
          </div>

          {survey.overall_score && (
            <p className="text-sm font-semibold">
              Nota geral: {survey.overall_score.toFixed(2)}/5.00
            </p>
          )}
        </div>

        <Button onClick={() => onView(survey)}>Ver Detalhes</Button>
      </div>
    </Card>
  );
}