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
import tecnoIsoLogo from "@/assets/tecnoiso-logo.png";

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
  const [questionStep, setQuestionStep] = useState(0);
  const [clientInfo, setClientInfo] = useState({
    name: "",
    email: "",
    company: "",
  });
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [comments, setComments] = useState<Record<number, string>>({});
  const [generalFeedback, setGeneralFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) {
      gsap.fromTo(cardRef.current, 
        { x: 50, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }, [step, questionStep]);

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
    return rating !== undefined && rating <= 2;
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
    console.log("=== INICIANDO SUBMIT DA PESQUISA ===");
    console.log("Ratings:", ratings);
    console.log("Comments:", comments);
    console.log("CanSubmit:", canSubmit());
    
    if (!canSubmit()) {
      toast.error("Por favor, complete todas as avaliações e comentários obrigatórios");
      console.error("Validação falhou - pesquisa incompleta");
      return;
    }

    setIsSubmitting(true);
    console.log("Enviando dados da pesquisa...");
    
    try {
      const { data: surveyResponse, error: surveyError } = await supabase
        .from("survey_responses")
        .insert({
          client_name: clientInfo.name,
          client_email: clientInfo.email,
          company: clientInfo.company,
          general_feedback: generalFeedback || null,
        })
        .select()
        .single();

      if (surveyError) {
        console.error("Erro ao inserir survey_responses:", surveyError);
        throw surveyError;
      }
      
      console.log("Survey response criado:", surveyResponse);

      const items = surveyQuestions.map((question) => {
        const rating = ratings[question.id];
        const isCritical = rating === 1; // Ruim
        const needsReview = rating === 2; // Regular
        
        let resolutionDeadline = null;
        if (isCritical) {
          // 3 dias para resolver pontos críticos
          resolutionDeadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
        } else if (needsReview) {
          // 15 dias para revisar
          resolutionDeadline = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
        }
        
        return {
          survey_response_id: surveyResponse.id,
          question_text: question.text,
          rating: rating,
          comment: comments[question.id] || null,
          is_critical: isCritical,
          is_comment_required: rating <= 2,
          resolution_deadline: resolutionDeadline,
        };
      });

      console.log("Inserindo survey items:", items);
      
      const { error: itemsError } = await supabase
        .from("survey_items")
        .insert(items);

      if (itemsError) {
        console.error("Erro ao inserir survey_items:", itemsError);
        throw itemsError;
      }
      
      console.log("Survey items inseridos com sucesso");

      // Call edge function to send notification email
      console.log("Chamando edge function para enviar email...");
      const { data: emailData, error: emailError } = await supabase.functions.invoke("send-survey-notification", {
        body: {
          surveyId: surveyResponse.id,
          clientName: clientInfo.name,
          clientEmail: clientInfo.email,
          company: clientInfo.company,
        },
      });
      
      if (emailError) {
        console.error("Erro ao enviar email:", emailError);
        // Não bloqueia o fluxo se o email falhar
      } else {
        console.log("Email enviado com sucesso:", emailData);
      }

      console.log("=== PESQUISA FINALIZADA COM SUCESSO ===");
      toast.success("Pesquisa enviada com sucesso! Obrigado pelo seu feedback.");
      navigate("/thank-you");
    } catch (error) {
      console.error("ERRO AO SUBMETER PESQUISA:", error);
      toast.error("Erro ao enviar pesquisa. Por favor, tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentQuestion = surveyQuestions[questionStep];
  
  const canProceedToNext = () => {
    if (!currentQuestion) return false;
    const rating = ratings[currentQuestion.id];
    if (rating === undefined) return false;
    
    if (isCommentRequired(currentQuestion.id)) {
      const comment = comments[currentQuestion.id];
      return comment && comment.trim().length > 0;
    }
    
    return true;
  };
  
  const handleNextQuestion = () => {
    if (canProceedToNext()) {
      if (questionStep < surveyQuestions.length - 1) {
        setQuestionStep(questionStep + 1);
      }
    } else {
      toast.error("Por favor, complete a avaliação e o comentário obrigatório");
    }
  };
  
  const handlePrevQuestion = () => {
    if (questionStep > 0) {
      setQuestionStep(questionStep - 1);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <div className="absolute inset-0 z-0">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover opacity-90"
        >
          <source
            src="https://res.cloudinary.com/dvqhv29io/video/upload/v1/video_1_rnnccy.mp4"
            type="video/mp4"
          />
        </video>
        <div className="absolute inset-0 bg-black/20" />
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        <div
          ref={cardRef}
          className="w-full max-w-2xl bg-gray-900/95 backdrop-blur-sm rounded-2xl shadow-2xl p-8 border border-gray-700/50"
        >
          {step === 0 ? (
            <>
              <div className="flex flex-col items-center mb-6">
                <img 
                  src={tecnoIsoLogo} 
                  alt="Tecnoiso Logo" 
                  className="h-12 mb-4"
                />
                <h1 className="text-3xl font-bold text-gray-100 text-center">
                  Pesquisa de Satisfação
                </h1>
              </div>
              <p className="text-gray-300 mb-8 text-center">
                Por favor, preencha seus dados para começar
              </p>

              <form onSubmit={handleClientInfoSubmit} className="space-y-6">
                <div>
                  <Label htmlFor="name" className="text-gray-200 font-medium">Nome Completo</Label>
                  <Input
                    id="name"
                    value={clientInfo.name}
                    onChange={(e) =>
                      setClientInfo({ ...clientInfo, name: e.target.value })
                    }
                    required
                    placeholder="Seu nome"
                    className="bg-gray-800 border-gray-700 text-gray-100 placeholder:text-gray-500"
                  />
                </div>

                <div>
                  <Label htmlFor="email" className="text-gray-200 font-medium">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    value={clientInfo.email}
                    onChange={(e) =>
                      setClientInfo({ ...clientInfo, email: e.target.value })
                    }
                    required
                    placeholder="seu@email.com"
                    className="bg-gray-800 border-gray-700 text-gray-100 placeholder:text-gray-500"
                  />
                </div>

                <div>
                  <Label htmlFor="company" className="text-gray-200 font-medium">Empresa</Label>
                  <Input
                    id="company"
                    value={clientInfo.company}
                    onChange={(e) =>
                      setClientInfo({ ...clientInfo, company: e.target.value })
                    }
                    required
                    placeholder="Nome da empresa"
                    className="bg-gray-800 border-gray-700 text-gray-100 placeholder:text-gray-500"
                  />
                </div>

                <Button type="submit" className="w-full" size="lg">
                  Começar Pesquisa
                </Button>
              </form>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => questionStep === 0 ? setStep(0) : handlePrevQuestion()}
                  className="hover:bg-gray-700 text-gray-200"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <div className="flex flex-col items-center flex-1">
                  <img 
                    src={tecnoIsoLogo} 
                    alt="Tecnoiso Logo" 
                    className="h-10 mb-2"
                  />
                  <h2 className="text-xl font-bold text-gray-100">
                    Pergunta {questionStep + 1} de {surveyQuestions.length}
                  </h2>
                </div>
                <div className="w-10"></div>
              </div>

              <div className="space-y-6 mb-8">
                <div className="p-6 rounded-xl bg-gray-800/70 border border-gray-700/50 space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-100 mb-2 text-lg">
                      {currentQuestion.text}
                    </h3>
                    <p className="text-sm text-gray-300">
                      💬 {currentQuestion.description}
                    </p>
                  </div>

                  <RadioGroup
                    value={ratings[currentQuestion.id]?.toString()}
                    onValueChange={(value) =>
                      handleRating(currentQuestion.id, parseInt(value))
                    }
                  >
                    <div className="space-y-3">
                      {currentQuestion.options.map((option) => (
                        <div
                          key={option.value}
                          className="flex items-start space-x-3 p-3 rounded-lg hover:bg-gray-700/50 transition-colors border border-gray-700/30"
                        >
                          <RadioGroupItem
                            value={option.value.toString()}
                            id={`q${currentQuestion.id}-${option.value}`}
                          />
                          <Label
                            htmlFor={`q${currentQuestion.id}-${option.value}`}
                            className="flex-1 cursor-pointer text-gray-200"
                          >
                            <div className="font-medium">{option.label}</div>
                            <div className="text-sm text-gray-400">
                              {option.description}
                            </div>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>

                  {isCommentRequired(currentQuestion.id) && (
                    <div className="mt-4 space-y-2">
                      <Label htmlFor={`comment-${currentQuestion.id}`} className="text-red-300 font-semibold">
                        Comentário obrigatório * {ratings[currentQuestion.id] === 1 ? "(Ponto Crítico - 3 dias)" : "(Revisar - 15 dias)"}
                      </Label>
                      <Textarea
                        id={`comment-${currentQuestion.id}`}
                        value={comments[currentQuestion.id] || ""}
                        onChange={(e) => handleComment(currentQuestion.id, e.target.value)}
                        placeholder="Por favor, explique sua avaliação..."
                        rows={3}
                        className="resize-none border-red-300/50 focus:border-red-300"
                        required
                      />
                    </div>
                  )}
                </div>
              </div>

              {questionStep === surveyQuestions.length - 1 && (
                <div className="p-6 rounded-xl bg-gray-800/70 border border-gray-700/50 space-y-4 mb-6">
                  <div>
                    <Label htmlFor="general-feedback" className="text-gray-200 font-semibold">
                      Deixe suas críticas, sugestões ou elogios
                    </Label>
                    <p className="text-sm text-gray-300 mb-2">
                      💬 Espaço livre para registrar comentários sobre qualquer etapa do atendimento, sugestões de melhoria ou agradecimentos à equipe.
                    </p>
                    <Textarea
                      id="general-feedback"
                      value={generalFeedback}
                      onChange={(e) => setGeneralFeedback(e.target.value)}
                      placeholder="Escreva aqui seu comentário geral..."
                      rows={4}
                      className="resize-none bg-gray-800 border-gray-700 text-gray-100 placeholder:text-gray-500"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-4">
                {questionStep < surveyQuestions.length - 1 ? (
                  <Button
                    onClick={handleNextQuestion}
                    disabled={!canProceedToNext()}
                    className="w-full"
                    size="lg"
                  >
                    Próxima Pergunta
                  </Button>
                ) : (
                  <Button
                    onClick={handleSubmit}
                    disabled={!canSubmit() || isSubmitting}
                    className="w-full"
                    size="lg"
                  >
                    {isSubmitting ? "Enviando..." : "Enviar Pesquisa"}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}