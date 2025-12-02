// Survey.tsx COMPLETO ATUALIZADO - CORRIGIDO
// Comentário obrigatório apenas para avaliações Ruim (2) ou Péssimo (1)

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
import nervosoGif from "@/assets/nervoso.gif";
import tristeGif from "@/assets/triste.gif";

const surveyQuestions = [
  {
    id: 1,
    text: "Área Comercial - Como você avalia o retorno de e-mails, a agilidade nas respostas e o suporte telefônico da nossa equipe comercial?",
    description:
      "Considere fatores como clareza das informações, tempo de resposta e disponibilidade da equipe.",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo", description: "Respostas rápidas e equipe sempre disponível" },
      { value: 4, label: "Bom", description: "Atendimento satisfatório, com boa comunicação" },
      { value: 3, label: "Regular", description: "Algumas respostas demoradas ou incompletas" },
      { value: 2, label: "Ruim", description: "Dificuldade de contato ou suporte insatisfatório" },
      { value: 1, label: "Péssimo", description: "Problemas graves de comunicação e atendimento" },
    ],
  },
  {
    id: 2,
    text: "Atendimento e Recepção - Como você classifica o atendimento telefônico e a recepção presencial de clientes em nossa empresa?",
    description: "Avalie cordialidade, atenção e disposição para ajudar.",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo", description: "Atendimento cordial e prestativo" },
      { value: 4, label: "Bom", description: "Atendimento adequado e educado" },
      { value: 3, label: "Regular", description: "Atendimento neutro ou pouco atencioso" },
      { value: 2, label: "Ruim", description: "Atendimento insatisfatório ou desorganizado" },
      { value: 1, label: "Péssimo", description: "Atendimento inadequado e problemas graves" },
    ],
  },
  {
    id: 3,
    text: "Centro de Operações e Logística - Como você avalia a agilidade nas informações e a eficiência na entrega ou retirada de equipamentos?",
    description:
      "Considere prazos, comunicação sobre status e cuidado com os equipamentos.",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo", description: "Processos rápidos e organizados" },
      { value: 4, label: "Bom", description: "Boas práticas, com pequenas oportunidades de melhoria" },
      { value: 3, label: "Regular", description: "Atrasos ou falhas pontuais" },
      { value: 2, label: "Ruim", description: "Processos lentos ou desorganizados" },
      { value: 1, label: "Péssimo", description: "Problemas graves de logística" },
    ],
  },
  {
    id: 4,
    text: "Manutenção - Como você avalia a qualidade do serviço de manutenção e a limpeza dos equipamentos após o reparo?",
    description:
      "Leve em conta a qualidade técnica, o estado de conservação e o cuidado na devolução.",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo", description: "Equipamentos devolvidos em perfeitas condições" },
      { value: 4, label: "Bom", description: "Serviço de qualidade, com boa limpeza e acabamento" },
      { value: 3, label: "Regular", description: "Pequenos pontos de melhoria" },
      { value: 2, label: "Ruim", description: "Serviço insatisfatório ou equipamentos com problemas" },
      { value: 1, label: "Péssimo", description: "Equipamentos devolvidos sujos ou danificados" },
    ],
  },
  {
    id: 5,
    text: "Calibração e Limpeza - Como você classifica o serviço de calibração e limpeza dos equipamentos?",
    description:
      "Avalie precisão, qualidade técnica e aparência final dos equipamentos calibrados.",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo", description: "Resultados precisos e equipamentos limpos" },
      { value: 4, label: "Bom", description: "Serviço confiável e bem executado" },
      { value: 3, label: "Regular", description: "Resultados aceitáveis, mas com margem para melhora" },
      { value: 2, label: "Ruim", description: "Problemas de qualidade ou acabamento" },
      { value: 1, label: "Péssimo", description: "Serviço inadequado com problemas graves" },
    ],
  },
  {
    id: 6,
    text: "Certificados - Como você avalia o prazo de entrega dos certificados após a calibração?",
    description:
      "Considere o cumprimento dos prazos informados e a clareza na comunicação sobre o status dos certificados.",
    type: "level" as const,
    options: [
      { value: 5, label: "Ótimo", description: "Sempre dentro do prazo e bem comunicados" },
      { value: 4, label: "Bom", description: "Pequenos atrasos pontuais, sem impacto relevante" },
      { value: 3, label: "Regular", description: "Atrasos ocasionais" },
      { value: 2, label: "Ruim", description: "Atrasos frequentes ou falta de retorno" },
      { value: 1, label: "Péssimo", description: "Problemas graves nos prazos de entrega" },
    ],
  },
  {
    id: 7,
    text: "Satisfação Geral - Você recomendaria a Tecnoiso para outras empresas ou parceiros comerciais?",
    description:
      "Sua resposta nos ajuda a medir o nível de satisfação geral com nossos serviços.",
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
    return rating !== undefined && rating <= 2;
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
    return 'critico';
  };

  const getResolutionDeadline = (rating: number): string | null => {
    if (rating <= 2) {
      return new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    } else if (rating === 3) {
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
      const hasCriticalIssues = Object.values(ratings).some(rating => rating <= 2);
      const initialStatus = hasCriticalIssues ? "pending" : "resolved";

      // Gerar UUID no frontend para não depender de SELECT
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
            // Não bloqueia o fluxo se o email falhar
          } else {
            console.log("Email de notificação enviado com sucesso:", emailData);
          }
        } catch (emailError) {
          console.error("Exceção ao enviar notificação:", emailError);
          // Não bloqueia o fluxo se o email falhar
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
        <div className="absolute inset-0 bg-black/20" />
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        <div
          ref={cardRef}
          className="w-full max-w-2xl bg-gray-900/95 backdrop-blur-sm rounded-2xl shadow-2xl p-4 sm:p-8 border border-gray-700/50"
        >
          {step === 0 ? (
            <>
              <div className="flex flex-col items-center mb-6">
                <img 
                  src={tecnoIsoLogo} 
                  alt="Tecnoiso Logo" 
                  className="h-10 sm:h-12 mb-4"
                />
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-100 text-center">
                  Pesquisa de Satisfação
                </h1>
              </div>
              <p className="text-gray-300 mb-8 text-center text-sm sm:text-base">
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
                    className="h-8 sm:h-10 mb-2"
                  />
                  <h2 className="text-lg sm:text-xl font-bold text-gray-100">
                    Pergunta {questionStep + 1} de {surveyQuestions.length}
                  </h2>
                </div>
                <div className="w-10"></div>
              </div>

              <div className="space-y-6 mb-8">
                <div className="p-4 sm:p-6 rounded-xl bg-gray-800/70 border border-gray-700/50 space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-100 mb-2 text-base sm:text-lg">
                      {currentQuestion.text}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-300">
                      💬 {currentQuestion.description}
                    </p>
                  </div>

                  {/* Sistema de Avaliação com Emojis em Onda */}
                  <div className="py-6">
                    <div className="flex justify-center gap-3 sm:gap-6 mb-8">
                      {currentQuestion.options.map((option) => {
                        const isSelected = ratings[currentQuestion.id] === option.value;
                        const isHovered = hoveredRating === option.value;
                        const shouldAnimate = hoveredRating !== null && Math.abs(option.value - hoveredRating) <= 2;
                        const distanceFromHovered = hoveredRating ? Math.abs(option.value - hoveredRating) : 0;
                        
                        const gifMap: Record<number, string> = {
                          5: apaixonadoGif,
                          4: felizGif, 
                          3: entediadoGif,
                          2: tristeGif,
                          1: nervosoGif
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
                                transition-all duration-500 ease-out
                                ${isSelected ? 'scale-[1.35] shadow-2xl' : ''}
                                ${shouldAnimate && !isSelected ? 'animate-wave-smooth' : ''}
                                ${isHovered && !isSelected ? 'scale-125 shadow-xl' : ''}
                                ${!isHovered && !isSelected ? 'scale-100' : ''}
                              `}
                              style={{
                                animationDelay: `${distanceFromHovered * 0.08}s`,
                                background: 'transparent',
                                filter: isSelected || isHovered ? 'drop-shadow(0 0 20px rgba(255,255,255,0.5))' : 'none'
                              }}
                            >
                              <img 
                                src={gifMap[option.value]}
                                alt={option.label}
                                className={`
                                  w-full h-full object-cover pointer-events-none
                                  transition-all duration-500
                                  ${isSelected ? 'brightness-110 contrast-110' : 'brightness-100'}
                                  ${isHovered ? 'brightness-105' : ''}
                                `}
                                style={{
                                  mixBlendMode: 'normal',
                                  transform: isSelected ? 'scale(1.1) rotate(5deg)' : isHovered ? 'scale(1.05)' : 'scale(1)'
                                }}
                              />
                            </div>

                            {isSelected && (
                              <>
                                <div className={`absolute inset-0 bg-gradient-to-r ${colorMap[option.value]} opacity-20 blur-2xl rounded-full animate-pulse-slow`} />
                                <div className={`absolute inset-0 bg-gradient-to-r ${colorMap[option.value]} opacity-10 blur-3xl rounded-full animate-pulse-slow`} style={{ animationDelay: '0.5s' }} />
                              </>
                            )}

                            {isHovered && !isSelected && (
                              <div className={`absolute inset-0 bg-gradient-to-r ${colorMap[option.value]} opacity-10 blur-xl rounded-full animate-pulse-fast`} />
                            )}

                            <p className={`
                              text-xs sm:text-sm font-semibold mt-3 text-center transition-all duration-300
                              ${isSelected ? 'text-white scale-110 font-bold' : ''}
                              ${isHovered && !isSelected ? 'text-white scale-105' : ''}
                              ${!isHovered && !isSelected ? 'text-gray-400' : ''}
                            `}>
                              {option.label}
                            </p>

                            {isSelected && (
                              <div className="absolute -bottom-3 left-1/2 transform -translate-x-1/2">
                                <div className="w-2 h-2 rounded-full bg-white animate-ping" />
                                <div className="absolute top-0 left-0 w-2 h-2 rounded-full bg-white/50" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative h-3 bg-gray-700 rounded-full overflow-hidden mb-6">
                      <div 
                        className="h-full transition-all duration-500 ease-out rounded-full"
                        style={{
                          width: `${((hoveredRating || ratings[currentQuestion.id] || 0) / 5) * 100}%`,
                          background: (hoveredRating || ratings[currentQuestion.id] || 0) >= 4
                            ? 'linear-gradient(90deg, #22c55e, #16a34a)'
                            : (hoveredRating || ratings[currentQuestion.id] || 0) === 3
                            ? 'linear-gradient(90deg, #eab308, #ca8a04)'
                            : (hoveredRating || ratings[currentQuestion.id] || 0) >= 2
                            ? 'linear-gradient(90deg, #f97316, #ea580c)'
                            : 'linear-gradient(90deg, #ef4444, #dc2626)'
                        }}
                      />
                    </div>

                    {(hoveredRating || ratings[currentQuestion.id]) && (
                      <div className={`
                        p-4 rounded-lg border-2 border-white/20 transition-all duration-300
                        ${(hoveredRating || ratings[currentQuestion.id] || 0) >= 4
                          ? 'bg-gradient-to-r from-green-600/20 to-green-700/20'
                          : (hoveredRating || ratings[currentQuestion.id] || 0) === 3
                          ? 'bg-gradient-to-r from-yellow-500/20 to-yellow-600/20'
                          : (hoveredRating || ratings[currentQuestion.id] || 0) === 2
                          ? 'bg-gradient-to-r from-orange-500/20 to-orange-600/20'
                          : 'bg-gradient-to-r from-red-600/20 to-red-700/20'
                        }
                      `}>
                        <p className="text-white text-center font-medium text-sm sm:text-base">
                          {currentQuestion.options.find(
                            opt => opt.value === (hoveredRating || ratings[currentQuestion.id])
                          )?.description}
                        </p>
                      </div>
                    )}
                  </div>

                  <style>{`
                    @keyframes wave-smooth {
                      0% {
                        transform: translateY(0) scale(1) rotate(0deg);
                      }
                      25% {
                        transform: translateY(-8px) scale(1.12) rotate(3deg);
                      }
                      50% {
                        transform: translateY(-14px) scale(1.18) rotate(-2deg);
                      }
                      75% {
                        transform: translateY(-8px) scale(1.12) rotate(2deg);
                      }
                      100% {
                        transform: translateY(0) scale(1) rotate(0deg);
                      }
                    }

                    .animate-wave-smooth {
                      animation: wave-smooth 0.8s cubic-bezier(0.34, 1.56, 0.64, 1);
                    }

                    @keyframes pulse-slow {
                      0%, 100% {
                        opacity: 0.2;
                        transform: scale(1);
                      }
                      50% {
                        opacity: 0.4;
                        transform: scale(1.05);
                      }
                    }

                    .animate-pulse-slow {
                      animation: pulse-slow 2s ease-in-out infinite;
                    }

                    @keyframes pulse-fast {
                      0%, 100% {
                        opacity: 0.1;
                        transform: scale(1);
                      }
                      50% {
                        opacity: 0.2;
                        transform: scale(1.1);
                      }
                    }

                    .animate-pulse-fast {
                      animation: pulse-fast 1s ease-in-out infinite;
                    }
                  `}</style>

                  {isCommentRequired(currentQuestion.id) && (
                    <div className="mt-4 space-y-2">
                      <Label htmlFor={`comment-${currentQuestion.id}`} className="text-red-300 font-semibold text-sm">
                        Comentário obrigatório (avaliação Ruim ou Péssimo) *
                      </Label>
                      <Textarea
                        id={`comment-${currentQuestion.id}`}
                        value={comments[currentQuestion.id] || ""}
                        onChange={(e) => handleComment(currentQuestion.id, e.target.value)}
                        placeholder="Por favor, explique sua avaliação..."
                        rows={3}
                        className="resize-none border-red-300/50 focus:border-red-300 bg-gray-800 text-gray-100"
                        required
                      />
                    </div>
                  )}
                </div>
              </div>

              {questionStep === surveyQuestions.length - 1 && (
                <div className="p-4 sm:p-6 rounded-xl bg-gray-800/70 border border-gray-700/50 space-y-4 mb-6">
                  <div>
                    <Label htmlFor="general-feedback" className="text-gray-200 font-semibold text-sm sm:text-base">
                      Deixe suas críticas, sugestões ou elogios (opcional)
                    </Label>
                    <p className="text-xs sm:text-sm text-gray-300 mb-2">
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