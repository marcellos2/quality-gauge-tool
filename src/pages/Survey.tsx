import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import gsap from "gsap";

const surveyQuestions = [
  {
    id: 1,
    text: "Área Comercial - Como você avalia o retorno de e-mails, a agilidade nas respostas e o suporte telefônico da nossa equipe comercial?",
    description: "Considere fatores como clareza das informações, tempo de resposta e disponibilidade da equipe.",
    type: "level" as const,
    options: [
      { value: 4, label: "Ótimo", description: "Respostas rápidas e equipe sempre disponível" },
      { value: 3, label: "Bom", description: "Atendimento satisfatório, com boa comunicação" },
      { value: 2, label: "Regular", description: "Algumas respostas demoradas ou incompletas" },
      { value: 1, label: "Ruim", description: "Dificuldade de contato ou suporte insatisfatório" },
    ],
  },
  {
    id: 2,
    text: "Atendimento e Recepção - Como você classifica o atendimento telefônico e a recepção presencial de clientes em nossa empresa?",
    description: "Avalie cordialidade, atenção e disposição para ajudar.",
    type: "level" as const,
    options: [
      { value: 4, label: "Ótimo", description: "Atendimento cordial e prestativo" },
      { value: 3, label: "Bom", description: "Atendimento adequado e educado" },
      { value: 2, label: "Regular", description: "Atendimento neutro ou pouco atencioso" },
      { value: 1, label: "Ruim", description: "Atendimento insatisfatório ou desorganizado" },
    ],
  },
  {
    id: 3,
    text: "Centro de Operações e Logística - Como você avalia a agilidade nas informações e a eficiência na entrega ou retirada de equipamentos?",
    description: "Considere prazos, comunicação sobre status e cuidado com os equipamentos.",
    type: "level" as const,
    options: [
      { value: 4, label: "Ótimo", description: "Processos rápidos e organizados" },
      { value: 3, label: "Bom", description: "Boas práticas, com pequenas oportunidades de melhoria" },
      { value: 2, label: "Regular", description: "Atrasos ou falhas pontuais" },
      { value: 1, label: "Ruim", description: "Processos lentos ou desorganizados" },
    ],
  },
  {
    id: 4,
    text: "Manutenção - Como você avalia a qualidade do serviço de manutenção e a limpeza dos equipamentos após o reparo?",
    description: "Leve em conta a qualidade técnica, o estado de conservação e o cuidado na devolução.",
    type: "level" as const,
    options: [
      { value: 4, label: "Ótimo", description: "Equipamentos devolvidos em perfeitas condições" },
      { value: 3, label: "Bom", description: "Serviço de qualidade, com boa limpeza e acabamento" },
      { value: 2, label: "Regular", description: "Pequenos pontos de melhoria" },
      { value: 1, label: "Ruim", description: "Serviço insatisfatório ou equipamentos devolvidos sujos/danificados" },
    ],
  },
  {
    id: 5,
    text: "Calibração e Limpeza - Como você classifica o serviço de calibração e limpeza dos equipamentos?",
    description: "Avalie precisão, qualidade técnica e aparência final dos equipamentos calibrados.",
    type: "level" as const,
    options: [
      { value: 4, label: "Ótimo", description: "Resultados precisos e equipamentos limpos" },
      { value: 3, label: "Bom", description: "Serviço confiável e bem executado" },
      { value: 2, label: "Regular", description: "Resultados aceitáveis, mas com margem para melhora" },
      { value: 1, label: "Ruim", description: "Problemas de qualidade ou acabamento" },
    ],
  },
  {
    id: 6,
    text: "Certificados - Como você avalia o prazo de entrega dos certificados após a calibração?",
    description: "Considere o cumprimento dos prazos informados e a clareza na comunicação sobre o status dos certificados.",
    type: "level" as const,
    options: [
      { value: 4, label: "Ótimo", description: "Sempre dentro do prazo e bem comunicados" },
      { value: 3, label: "Bom", description: "Pequenos atrasos pontuais, sem impacto relevante" },
      { value: 2, label: "Regular", description: "Atrasos ocasionais" },
      { value: 1, label: "Ruim", description: "Atrasos frequentes ou falta de retorno" },
    ],
  },
  {
    id: 7,
    text: "Satisfação Geral - Você recomendaria a Tecnoiso para outras empresas ou parceiros comerciais?",
    description: "Sua resposta nos ajuda a medir o nível de satisfação geral com nossos serviços.",
    type: "binary" as const,
    options: [
      { value: 5, label: "Sim", description: "Recomendo plenamente a Tecnoiso" },
      { value: 1, label: "Não", description: "Não recomendaria no momento" },
    ],
  },
];

export default function Survey() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [clientInfo, setClientInfo] = useState({
    name: "",
    email: "",
    company: "",
  });
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [comments, setComments] = useState<Record<number, string>>({});
  const [generalComment, setGeneralComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) {
      gsap.from(cardRef.current, {
        scale: 0.9,
        opacity: 0,
        duration: 0.5,
        ease: "power3.out",
      });
    }
  }, [step]);

  const handleClientInfoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (clientInfo.name && clientInfo.email && clientInfo.company) {
      setStep(1);
    } else {
      toast.error("Por favor, preencha todos os campos");
    }
  };

  const handleRating = (questionId: number, rating: number) => {
    setRatings({ ...ratings, [questionId]: rating });
  };

  const handleComment = (questionId: number, comment: string) => {
    setComments({ ...comments, [questionId]: comment });
  };

  const isCommentRequired = (questionId: number) => {
    const rating = ratings[questionId];
    return rating !== undefined && rating <= 3;
  };

  const canSubmit = () => {
    // Check if all questions are answered
    if (Object.keys(ratings).length !== surveyQuestions.length) {
      return false;
    }

    // Check if all required comments are filled
    for (const question of surveyQuestions) {
      if (isCommentRequired(question.id)) {
        const comment = comments[question.id];
        if (!comment || comment.trim().length === 0) {
          return false;
        }
      }
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!canSubmit()) {
      toast.error("Por favor, complete todas as avaliações e comentários obrigatórios");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: surveyResponse, error: surveyError } = await supabase
        .from("survey_responses")
        .insert({
          client_name: clientInfo.name,
          client_email: clientInfo.email,
          company: clientInfo.company,
        })
        .select()
        .single();

      if (surveyError) throw surveyError;

      const items = surveyQuestions.map((question) => ({
        survey_response_id: surveyResponse.id,
        question_text: question.text,
        rating: ratings[question.id],
        comment: comments[question.id] || null,
      }));

      const { error: itemsError } = await supabase
        .from("survey_items")
        .insert(items);

      if (itemsError) throw itemsError;

      // Call edge function to send notification email
      await supabase.functions.invoke("send-survey-notification", {
        body: {
          surveyId: surveyResponse.id,
          clientName: clientInfo.name,
          clientEmail: clientInfo.email,
          company: clientInfo.company,
        },
      });

      toast.success("Pesquisa enviada com sucesso! Obrigado pelo seu feedback.");
      navigate("/thank-you");
    } catch (error) {
      console.error("Error submitting survey:", error);
      toast.error("Erro ao enviar pesquisa. Por favor, tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <div className="absolute inset-0 z-0 opacity-30">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
        >
          <source
            src="https://res.cloudinary.com/dtnvhidiy/video/upload/v1736864518/V%C3%ADdeo_Tecnoiso_q2dmcz.mp4"
            type="video/mp4"
          />
        </video>
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        <div
          ref={cardRef}
          className="w-full max-w-3xl bg-card backdrop-blur-sm rounded-2xl shadow-2xl p-8 border border-border"
        >
          {step === 0 ? (
            <>
              <div className="flex items-center gap-4 mb-6">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => navigate("/")}
                  className="hover:bg-accent"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <h1 className="text-3xl font-bold text-foreground">
                  Pesquisa de Satisfação
                </h1>
              </div>
              <p className="text-muted-foreground mb-8">
                Por favor, preencha seus dados para começar
              </p>

              <form onSubmit={handleClientInfoSubmit} className="space-y-6">
                <div>
                  <Label htmlFor="name">Nome Completo</Label>
                  <Input
                    id="name"
                    value={clientInfo.name}
                    onChange={(e) =>
                      setClientInfo({ ...clientInfo, name: e.target.value })
                    }
                    required
                    placeholder="Seu nome"
                  />
                </div>

                <div>
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    value={clientInfo.email}
                    onChange={(e) =>
                      setClientInfo({ ...clientInfo, email: e.target.value })
                    }
                    required
                    placeholder="seu@email.com"
                  />
                </div>

                <div>
                  <Label htmlFor="company">Empresa</Label>
                  <Input
                    id="company"
                    value={clientInfo.company}
                    onChange={(e) =>
                      setClientInfo({ ...clientInfo, company: e.target.value })
                    }
                    required
                    placeholder="Nome da empresa"
                  />
                </div>

                <Button type="submit" className="w-full" size="lg">
                  Começar Pesquisa
                </Button>
              </form>
            </>
          ) : (
            <>
              <div className="flex items-center gap-4 mb-6">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setStep(0)}
                  className="hover:bg-accent"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <h2 className="text-2xl font-bold text-foreground">
                  Avalie Nossos Serviços
                </h2>
              </div>

              <div className="space-y-8 mb-8 max-h-[60vh] overflow-y-auto pr-2">
                {surveyQuestions.map((question) => (
                  <div
                    key={question.id}
                    className="p-6 rounded-xl bg-muted/50 space-y-4 transition-all hover:bg-muted/70"
                  >
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">
                        {question.text}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        💬 {question.description}
                      </p>
                    </div>

                    <RadioGroup
                      value={ratings[question.id]?.toString()}
                      onValueChange={(value) =>
                        handleRating(question.id, parseInt(value))
                      }
                    >
                      <div className="space-y-3">
                        {question.options.map((option) => (
                          <div
                            key={option.value}
                            className="flex items-start space-x-3 p-3 rounded-lg hover:bg-background/50 transition-colors"
                          >
                            <RadioGroupItem
                              value={option.value.toString()}
                              id={`q${question.id}-${option.value}`}
                            />
                            <Label
                              htmlFor={`q${question.id}-${option.value}`}
                              className="flex-1 cursor-pointer"
                            >
                              <div className="font-medium">{option.label}</div>
                              <div className="text-sm text-muted-foreground">
                                {option.description}
                              </div>
                            </Label>
                          </div>
                        ))}
                      </div>
                    </RadioGroup>

                    {isCommentRequired(question.id) && (
                      <div className="mt-4 space-y-2">
                        <Label htmlFor={`comment-${question.id}`} className="text-critical">
                          Comentário obrigatório *
                        </Label>
                        <Textarea
                          id={`comment-${question.id}`}
                          value={comments[question.id] || ""}
                          onChange={(e) => handleComment(question.id, e.target.value)}
                          placeholder="Por favor, explique sua avaliação..."
                          rows={3}
                          className="resize-none border-critical/50 focus:border-critical"
                          required
                        />
                      </div>
                    )}
                  </div>
                ))}

                <div className="p-6 rounded-xl bg-muted/50 space-y-4">
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">
                      Deixe suas críticas, sugestões ou elogios
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      💬 Espaço livre para registrar comentários sobre qualquer
                      etapa do atendimento, sugestões de melhoria ou
                      agradecimentos à equipe.
                    </p>
                  </div>
                  <Textarea
                    value={generalComment}
                    onChange={(e) => setGeneralComment(e.target.value)}
                    placeholder="Seus comentários aqui..."
                    rows={4}
                    className="resize-none"
                  />
                </div>
              </div>

              <Button
                onClick={handleSubmit}
                disabled={!canSubmit() || isSubmitting}
                className="w-full"
                size="lg"
              >
                {isSubmitting ? "Enviando..." : "Enviar Pesquisa"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}