// Survey.tsx COMPLETO ATUALIZADO - SEM OPÇÃO "PÉSSIMO"
// Comentário obrigatório apenas para avaliação Ruim (2)

import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import gsap from "gsap";
import tecnoIsoLogo from "@/assets/tecnoiso-logo.png";
import apaixonadoGif from "@/assets/apaixonado.gif";
import entediadoGif from "@/assets/entediado.gif";
import felizGif from "@/assets/feliz.gif";
import tristeGif from "@/assets/triste.gif";

const surveyQuestions = [
  {
    id: 1,
    text: "Área Comercial - Como você avalia o retorno de e-mails, a agilidade nas respostas e o suporte telefônico da nossa equipe comercial?",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo" },
      { value: 4, label: "Bom" },
      { value: 3, label: "Regular" },
      { value: 2, label: "Ruim" },
    ],
  },
  {
    id: 2,
    text: "Atendimento e Recepção - Como você classifica o atendimento telefônico e a recepção presencial de clientes em nossa empresa?",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo" },
      { value: 4, label: "Bom" },
      { value: 3, label: "Regular" },
      { value: 2, label: "Ruim" },
    ],
  },
  {
    id: 3,
    text: "Centro de Operações e Logística - Como você avalia a agilidade nas informações e a eficiência na entrega ou retirada de equipamentos?",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo" },
      { value: 4, label: "Bom" },
      { value: 3, label: "Regular" },
      { value: 2, label: "Ruim" },
    ],
  },
  {
    id: 4,
    text: "Manutenção - Como você avalia a qualidade do serviço de manutenção e a limpeza dos equipamentos após o reparo?",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo" },
      { value: 4, label: "Bom" },
      { value: 3, label: "Regular" },
      { value: 2, label: "Ruim" },
    ],
  },
  {
    id: 5,
    text: "Calibração e Limpeza - Como você classifica o serviço de calibração e limpeza dos equipamentos?",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo" },
      { value: 4, label: "Bom" },
      { value: 3, label: "Regular" },
      { value: 2, label: "Ruim" },
    ],
  },
  {
    id: 6,
    text: "Certificados - Como você avalia o prazo de entrega dos certificados após a calibração?",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo" },
      { value: 4, label: "Bom" },
      { value: 3, label: "Regular" },
      { value: 2, label: "Ruim" },
    ],
  },
  {
    id: 7,
    text: "Satisfação Geral - Você recomendaria a Tecnoiso para outras empresas ou parceiros comerciais?",
    type: "binary" as const,
    options: [
      { value: 5, label: "Sim" },
      { value: 1, label: "Não" },
    ],
  },
];

export default function Survey() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [questionStep, setQuestionStep] = useState(0);
  const [clientInfo, setClientInfo] = useState({ name: "", email: "", company: "" });
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [comments, setComments] = useState<Record<number, string>>({});
  const [generalFeedback, setGeneralFeedback] = useState("");
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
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
    // Comentário obrigatório apenas para "Ruim" (valor 2)
    return rating !== undefined && rating === 2;
  };

  const calculateOverallScore = () => {
    const ratingValues = Object.values(ratings);
    if (ratingValues.length === 0) return 0;
    const sum = ratingValues.reduce((acc, val) => acc + val, 0);
    return sum / ratingValues.length;
  };

  const categorizeRating = (rating: number): 'elogio' | 'tratativa' | 'critico' => {
    if (rating >= 4) return 'elogio';
    if (rating === 3) return 'tratativa';
    return 'critico'; // Apenas rating 2 será crítico
  };

  const getResolutionDeadline = (rating: number): string | null => {
    if (rating === 2) { // Apenas "Ruim" tem prazo de 3 dias
      return new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    } else if (rating === 3) { // "Regular" tem 15 dias
      return new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    }
    return null;
  };

  const canSubmit = () => {
    if (Object.keys(ratings).length !== surveyQuestions.length) {
      return false;
    }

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
      const overallScore = calculateOverallScore();
      const hasCriticalIssues = Object.values(ratings).some(rating => rating === 2);
      const initialStatus = hasCriticalIssues ? "pending" : "resolved";

      const surveyResponseId = crypto.randomUUID();

      const { error: surveyError } = await supabase
        .from("survey_responses")
        .insert({
          id: surveyResponseId,
          client_name: clientInfo.name,
          client_email: clientInfo.email,
          company: clientInfo.company,
          general_feedback: generalFeedback || null,
          overall_score: overallScore,
          has_critical_issues: hasCriticalIssues,
          status: initialStatus,
        });

      if (surveyError) throw surveyError;

      const items = surveyQuestions.map((question) => {
        const rating = ratings[question.id];
        const category = categorizeRating(rating);
        const isCritical = category === 'critico';
        
        return {
          survey_response_id: surveyResponseId,
          question_text: question.text,
          rating: rating,
          comment: comments[question.id] || null,
          is_critical: isCritical,
          is_comment_required: isCommentRequired(question.id),
          resolution_deadline: getResolutionDeadline(rating),
          resolved_at: !isCritical ? new Date().toISOString() : null,
        };
      });

      const { error: itemsError } = await supabase
        .from("survey_items")
        .insert(items);

      if (itemsError) throw itemsError;

      const criticalCount = items.filter(i => i.is_critical).length;
      const treatmentCount = items.filter(i => !i.is_critical && i.resolution_deadline).length;

      if (hasCriticalIssues || treatmentCount > 0) {
        try {
          const { data: emailData, error: emailError } = await supabase.functions.invoke("send-survey-notification", {
            body: {
              surveyId: surveyResponseId,
              clientName: clientInfo.name,
              clientEmail: clientInfo.email,
              company: clientInfo.company,
              criticalCount,
              treatmentCount,
              overallScore: overallScore.toFixed(2),
            },
          });
          
          if (emailError) {
            console.error("Erro ao enviar notificação por email:", emailError);
          } else {
            console.log("Email de notificação enviado com sucesso:", emailData);
          }
        } catch (emailError) {
          console.error("Exceção ao enviar notificação:", emailError);
        }
      }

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
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/50 to-black/70" />
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        <div
          ref={cardRef}
          className="w-full max-w-2xl bg-white/5 backdrop-blur-md rounded-2xl shadow-xl p-4 sm:p-8 border border-white/10"
        >
          {step === 0 ? (
            <>
              <div className="flex flex-col items-center mb-6">
                <img 
                  src={tecnoIsoLogo} 
                  alt="Tecnoiso Logo" 
                  className="h-10 sm:h-10 mb-4"
                />
                <h1 className="text-2xl sm:text-3xl font-bold text-white text-center">
                  Pesquisa de Satisfação
                </h1>
              </div>
              <p className="text-white/80 mb-8 text-center text-sm sm:text-base">
                Por favor, preencha seus dados para começar
              </p>

              <form onSubmit={handleClientInfoSubmit} className="space-y-6">
                <div>
                  <Label htmlFor="name" className="text-white font-medium">Nome</Label>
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
                  <Label htmlFor="email" className="text-white font-medium">E-mail</Label>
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
                  <Label htmlFor="company" className="text-white font-medium">Empresa</Label>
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
              <div className="flex items-center justify-between mb-6">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => questionStep === 0 ? setStep(0) : handlePrevQuestion()}
                  className="hover:bg-white/10 text-white"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <div className="flex flex-col items-center flex-1">
                  <img 
                    src={tecnoIsoLogo} 
                    alt="Tecnoiso Logo" 
                    className="h-8 sm:h-10 mb-2"
                  />
                  <h2 className="text-lg sm:text-xl font-bold text-white">
                    Pergunta {questionStep + 1} de {surveyQuestions.length}
                  </h2>
                </div>
                <div className="w-10"></div>
              </div>

              <div className="space-y-6 mb-8">
                <div className="p-4 sm:p-6 rounded-xl bg-white/10 border border-white/10 space-y-4">
                  <div>
                    <h3 className="font-semibold text-white mb-2 text-base sm:text-lg">
                      {currentQuestion.text}
                    </h3>
                  </div>

                  <div className="py-2">
                    <div className="flex justify-center gap-3 sm:gap-6 mb-4">
                      {currentQuestion.options.map((option) => {
                        const isSelected = ratings[currentQuestion.id] === option.value;
                        const isHovered = hoveredRating === option.value;
                        
                        const gifMap: Record<number, string> = {
                          5: apaixonadoGif,
                          4: felizGif, 
                          3: entediadoGif,
                          2: tristeGif,
                          1: tristeGif, // Para a pergunta binária (Não)
                        };

                        const colorMap: Record<number, string> = {
                          5: "from-green-600 to-green-700",
                          4: "from-green-500 to-green-600",
                          3: "from-yellow-500 to-yellow-600",
                          2: "from-orange-500 to-orange-600",
                          1: "from-red-600 to-red-700"
                        };
                        
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => handleRating(currentQuestion.id, option.value)}
                            onMouseEnter={() => setHoveredRating(option.value)}
                            onMouseLeave={() => setHoveredRating(null)}
                            className="relative group focus:outline-none"
                          >
                            <div
                              className={`
                                w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center
                                rounded-full overflow-hidden
                                transition-all duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                                ${isSelected ? 'scale-[1.3]' : ''}
                                ${isHovered && !isSelected ? 'scale-110' : ''}
                                ${!isHovered && !isSelected ? 'scale-90 opacity-60' : ''}
                              `}
                              style={{
                                background: 'transparent',
                              }}
                            >
                              <img 
                                src={gifMap[option.value]}
                                alt={option.label}
                                className="w-full h-full object-cover pointer-events-none transition-all duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                                style={{
                                  filter: isSelected || isHovered 
                                    ? 'grayscale(0%) brightness(1.1) drop-shadow(0 0 15px rgba(255,255,255,0.4))' 
                                    : 'grayscale(0%) brightness(0.7)',
                                  transform: isSelected ? 'scale(1.05)' : isHovered ? 'scale(1.02)' : 'scale(1)',
                                }}
                              />
                            </div>

                            {isSelected && (
                              <div className={`absolute inset-0 bg-gradient-to-r ${colorMap[option.value]} opacity-15 blur-2xl rounded-full`} />
                            )}

                            <p className={`
                              text-xs sm:text-sm font-semibold mt-3 text-center transition-all duration-500
                              ${isSelected ? 'text-white scale-105 font-bold' : ''}
                              ${isHovered && !isSelected ? 'text-white scale-100' : ''}
                              ${!isHovered && !isSelected ? 'text-white/40' : ''}
                            `}>
                              {option.label}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {isCommentRequired(currentQuestion.id) && (
                    <div className="mt-4 space-y-2">
                      <Label htmlFor={`comment-${currentQuestion.id}`} className="text-red-300 font-semibold text-sm">
                        Comentário obrigatório (avaliação Ruim) *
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
                <div className="p-4 sm:p-6 rounded-xl bg-white/5 border border-white/10 space-y-4 mb-6">
                  <div>
                    <Label htmlFor="general-feedback" className="text-white font-semibold text-sm sm:text-base">
                      Deixe suas críticas, sugestões ou elogios (opcional)
                    </Label>
                    <Textarea
                      id="general-feedback"
                      value={generalFeedback}
                      onChange={(e) => setGeneralFeedback(e.target.value)}
                      placeholder="Escreva aqui seu comentário geral..."
                      rows={4}
                      className="resize-none"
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