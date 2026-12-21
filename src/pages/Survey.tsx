import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  Handshake,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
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
      { value: 10, label: "Ótimo" },
      { value: 8, label: "Bom" },
      { value: 6, label: "Regular" },
      { value: 2.5, label: "Ruim" },
    ],
  },
  {
    id: 2,
    text: "Atendimento e Recepção - Como você classifica o atendimento telefônico e a recepção presencial de clientes em nossa empresa?",
    type: "level" as const,
    options: [
      { value: 10, label: "Ótimo" },
      { value: 8, label: "Bom" },
      { value: 6, label: "Regular" },
      { value: 2.5, label: "Ruim" },
    ],
  },
  {
    id: 3,
    text: "Centro de Operações e Logística - Como você avalia a agilidade nas informações e a eficiência na entrega ou retirada de equipamentos?",
    type: "level" as const,
    options: [
      { value: 10, label: "Ótimo" },
      { value: 8, label: "Bom" },
      { value: 6, label: "Regular" },
      { value: 2.5, label: "Ruim" },
    ],
  },
  {
    id: 4,
    text: "Manutenção - Como você avalia a qualidade do serviço de manutenção e a limpeza dos equipamentos após o reparo?",
    type: "level" as const,
    options: [
      { value: 10, label: "Ótimo" },
      { value: 8, label: "Bom" },
      { value: 6, label: "Regular" },
      { value: 2.5, label: "Ruim" },
    ],
  },
  {
    id: 5,
    text: "Calibração e Limpeza - Como você classifica o serviço de calibração e limpeza dos equipamentos?",
    type: "level" as const,
    options: [
      { value: 10, label: "Ótimo" },
      { value: 8, label: "Bom" },
      { value: 6, label: "Regular" },
      { value: 2.5, label: "Ruim" },
    ],
  },
  {
    id: 6,
    text: "Certificados - Como você avalia o prazo de entrega dos certificados após a calibração?",
    type: "level" as const,
    options: [
      { value: 10, label: "Ótimo" },
      { value: 8, label: "Bom" },
      { value: 6, label: "Regular" },
      { value: 2.5, label: "Ruim" },
    ],
  },
  {
    id: 7,
    text: "Satisfação Geral - Você recomendaria a Tecnoiso para outras empresas ou parceiros comerciais?",
    type: "binary" as const,
    options: [
      { value: 10, label: "Sim" },
      { value: 2.5, label: "Não" },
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
    const numericRating = Number(rating);
    if (isNaN(numericRating)) {
      console.error("Rating inválido:", rating);
      return;
    }
    setRatings({ ...ratings, [questionId]: numericRating });
  };

  const handleComment = (questionId: number, comment: string) => {
    setComments({ ...comments, [questionId]: comment });
  };

  const isCommentRequired = (questionId: number) => {
    const question = surveyQuestions.find(q => q.id === questionId);
    // Pergunta binária (Sim/Não) nunca exige comentário
    if (question?.type === "binary") return false;
    
    const rating = ratings[questionId];
    return rating !== undefined && (rating === 2.5 || rating === 6);
  };

  const calculateOverallScore = () => {
    // Excluir a última pergunta (Sim/Não) do cálculo da média
    const questionsForAverage = surveyQuestions.filter(q => q.type !== "binary");
    const ratingValues = questionsForAverage
      .map(q => ratings[q.id])
      .filter(rating => rating !== undefined);
    
    if (ratingValues.length === 0) return 0;
    const sum = ratingValues.reduce((acc, val) => acc + val, 0);
    return sum / ratingValues.length;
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
    console.log("🚀 INICIANDO SUBMIT");
    console.log("📊 Ratings atuais:", ratings);
    console.log("💬 Comments atuais:", comments);
    
    if (!canSubmit()) {
      console.log("❌ Validação falhou - canSubmit retornou false");
      toast.error("Por favor, complete todas as avaliações e comentários obrigatórios");
      return;
    }

    console.log("✅ Validação passou - iniciando envio");
    setIsSubmitting(true);
    
    try {
      const overallScore = calculateOverallScore();
      // Verificar issues críticos apenas para perguntas do tipo "level" (não binário)
      const hasCriticalIssues = surveyQuestions
        .filter(q => q.type !== "binary")
        .some(q => ratings[q.id] === 2.5);

      console.log("📈 Overall Score calculado:", overallScore);
      console.log("⚠️ Tem issues críticos?", hasCriticalIssues);

      console.log("📝 Criando survey_response...");
      const surveyId = crypto.randomUUID();
      const surveyPayload = {
        id: surveyId,
        client_name: clientInfo.name,
        client_email: clientInfo.email,
        company: clientInfo.company,
        general_feedback: generalFeedback || null,
        overall_score: parseFloat(overallScore.toFixed(2)),
        has_critical_issues: hasCriticalIssues,
        status: hasCriticalIssues ? "pending" : "resolved",
      };
      console.log("📦 Payload do survey_response:", surveyPayload);

      const { error: surveyError } = await supabase
        .from("survey_responses")
        .insert(surveyPayload);

      if (surveyError) {
        console.error("❌ Erro ao criar survey_response:", surveyError);
        console.error("❌ Detalhes completos:", JSON.stringify(surveyError, null, 2));
        throw surveyError;
      }

      console.log("✅ Survey response criado com sucesso!");
      console.log("✅ ID:", surveyId);

      console.log("🔧 Preparando survey_items...");
      const items = surveyQuestions.map((question) => {
        const rating = ratings[question.id];
        
        console.log(`   Questão ${question.id}: rating original =`, rating, `(tipo: ${typeof rating})`);
        
        const numericRating = Number(rating);
        if (isNaN(numericRating)) {
          throw new Error(`Rating inválido para pergunta ${question.id}: ${rating}`);
        }
        
        console.log(`   Questão ${question.id}: rating numérico =`, numericRating, `(tipo: ${typeof numericRating})`);
        
        // Perguntas do tipo "binary" (Sim/Não) NUNCA são críticas - não contam para pontuação
        const isCritical = question.type !== "binary" && numericRating === 2.5;
        
        return {
          survey_response_id: surveyId,
          question_text: question.text,
          rating: numericRating,
          comment: comments[question.id] || null,
          is_critical: isCritical,
        };
      });

      console.log("📋 Items preparados (TOTAL:", items.length, "):");
      items.forEach((item, index) => {
        console.log(`   Item ${index + 1}:`, {
          question: item.question_text.substring(0, 40) + "...",
          rating: item.rating,
          ratingType: typeof item.rating,
          is_critical: item.is_critical,
          has_comment: !!item.comment
        });
      });

      console.log("📝 Inserindo", items.length, "survey_items no Supabase...");
      const { error: itemsError } = await supabase
        .from("survey_items")
        .insert(items);

      if (itemsError) {
        console.error("❌❌❌ ERRO AO INSERIR SURVEY_ITEMS ❌❌❌");
        console.error("❌ Mensagem:", itemsError.message);
        console.error("❌ Código:", itemsError.code);
        console.error("❌ Detalhes:", itemsError.details);
        console.error("❌ Hint:", itemsError.hint);
        console.error("❌ Erro completo:", JSON.stringify(itemsError, null, 2));
        throw itemsError;
      }

      console.log("✅✅✅ SURVEY_ITEMS INSERIDOS COM SUCESSO! ✅✅✅");

      const criticalCount = items.filter(i => i.is_critical).length;
      const treatmentCount = items.filter(i => i.rating === 6).length;

      console.log("📊 Contadores:", { criticalCount, treatmentCount });

      if (criticalCount > 0 || treatmentCount > 0) {
        try {
          console.log("📧 Enviando notificação por email...");
          await supabase.functions.invoke("send-survey-notification", {
            body: {
              surveyId: surveyId,
              clientName: clientInfo.name,
              clientEmail: clientInfo.email,
              company: clientInfo.company,
              criticalCount,
              treatmentCount,
              overallScore: overallScore.toFixed(2),
            },
          });
          console.log("✅ Email enviado com sucesso");
        } catch (emailError) {
          console.warn("⚠️ Erro ao enviar email (não crítico):", emailError);
        }
      }

      console.log("🎉 TUDO CONCLUÍDO COM SUCESSO!");
      toast.success("Pesquisa enviada com sucesso! Obrigado pelo seu feedback.");
      navigate("/thank-you");
      
    } catch (error: any) {
      console.error("❌❌❌ ERRO GERAL NO SUBMIT ❌❌❌");
      console.error("❌ Tipo:", error.constructor.name);
      console.error("❌ Mensagem:", error.message);
      console.error("❌ Stack:", error.stack);
      console.error("❌ Erro completo:", error);
      toast.error(error.message || "Erro ao enviar pesquisa. Tente novamente.");
    } finally {
      console.log("🏁 Finalizando submit (setIsSubmitting = false)");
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
      <div aria-hidden="true" className="absolute inset-0 z-0">
        <img
          src="/Pesquisa%20de%20Satisfa%C3%A7%C3%A3o%20com%20Check%20Vermelho.png"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-white/20" />
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        <div
          ref={cardRef}
          className={`w-full rounded-3xl border border-white/80 bg-white/85 shadow-2xl backdrop-blur-md ${
            step === 0
              ? "max-w-6xl p-2 sm:p-4"
              : "max-w-2xl rounded-2xl border-gray-200 bg-white/95 p-4 sm:p-8"
          }`}
        >
          {step === 0 ? (
            <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
              <section className="flex flex-col justify-center px-5 py-7 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
                <img
                  src={tecnoIsoLogo}
                  alt="TecnoISO"
                  className="mb-8 h-9 w-fit object-contain"
                />

                <h1 className="mb-4 text-4xl font-extrabold leading-[1.02] tracking-tight text-gray-950 sm:text-5xl">
                  Pesquisa de
                  <span className="block text-red-600">Satisfação</span>
                </h1>

                <p className="max-w-xl text-sm font-medium leading-relaxed text-gray-700 sm:text-base">
                  Sua opinião é fundamental para melhorarmos continuamente nossos serviços.
                </p>

                <div className="mt-8 grid max-w-xl grid-cols-3">
                  <div className="flex flex-col items-center px-2 text-center text-xs font-medium leading-snug text-gray-800 sm:text-sm">
                    <BarChart3 aria-hidden="true" className="mb-2 h-7 w-7 text-red-600" />
                    <span>Nos ajuda<br />a evoluir</span>
                  </div>
                  <div className="flex flex-col items-center border-x border-gray-300 px-2 text-center text-xs font-medium leading-snug text-gray-800 sm:text-sm">
                    <ShieldCheck aria-hidden="true" className="mb-2 h-7 w-7 text-red-600" />
                    <span>Melhora nossos<br />serviços</span>
                  </div>
                  <div className="flex flex-col items-center px-2 text-center text-xs font-medium leading-snug text-gray-800 sm:text-sm">
                    <Handshake aria-hidden="true" className="mb-2 h-7 w-7 text-red-600" />
                    <span>Construímos<br />juntos</span>
                  </div>
                </div>
              </section>

              <form
                onSubmit={handleClientInfoSubmit}
                className="flex flex-col justify-center gap-4 rounded-2xl bg-white/95 p-5 shadow-lg sm:gap-5 sm:p-7 lg:m-3 lg:p-8"
              >
                <div className="grid grid-cols-[24px_minmax(0,1fr)] items-center gap-3">
                  <UserRound aria-hidden="true" className="h-5 w-5 text-gray-800" />
                  <div className="space-y-1">
                    <Label htmlFor="name" className="font-semibold text-gray-900">Nome</Label>
                    <Input
                      id="name"
                      value={clientInfo.name}
                      onChange={(e) =>
                        setClientInfo({ ...clientInfo, name: e.target.value })
                      }
                      required
                      placeholder="Seu nome"
                      className="h-11 rounded-lg border-gray-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-[24px_minmax(0,1fr)] items-center gap-3">
                  <Mail aria-hidden="true" className="h-5 w-5 text-gray-800" />
                  <div className="space-y-1">
                    <Label htmlFor="email" className="font-semibold text-gray-900">E-mail</Label>
                    <Input
                      id="email"
                      type="email"
                      value={clientInfo.email}
                      onChange={(e) =>
                        setClientInfo({ ...clientInfo, email: e.target.value })
                      }
                      required
                      placeholder="seu@email.com"
                      className="h-11 rounded-lg border-gray-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-[24px_minmax(0,1fr)] items-center gap-3">
                  <Building2 aria-hidden="true" className="h-5 w-5 text-gray-800" />
                  <div className="space-y-1">
                    <Label htmlFor="company" className="font-semibold text-gray-900">Empresa</Label>
                    <Input
                      id="company"
                      value={clientInfo.company}
                      onChange={(e) =>
                        setClientInfo({ ...clientInfo, company: e.target.value })
                      }
                      required
                      placeholder="Nome da empresa"
                      className="h-11 rounded-lg border-gray-200"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="mt-1 h-12 w-full rounded-lg bg-red-600 font-semibold text-white hover:bg-red-700"
                >
                  Começar Pesquisa
                  <ArrowRight aria-hidden="true" className="ml-2 h-5 w-5" />
                </Button>
              </form>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => questionStep === 0 ? setStep(0) : handlePrevQuestion()}
                  className="hover:bg-gray-100 text-gray-900"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <div className="flex flex-col items-center flex-1">
                  <img 
                    src={tecnoIsoLogo} 
                    alt="Tecnoiso Logo" 
                    className="h-8 sm:h-10 mb-2"
                  />
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                    Pergunta {questionStep + 1} de {surveyQuestions.length}
                  </h2>
                </div>
                <div className="w-10"></div>
              </div>

              <div className="space-y-6 mb-8">
                <div className="p-4 sm:p-6 rounded-xl bg-gray-50 border border-gray-200 space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2 text-base sm:text-lg">
                      {currentQuestion.text}
                    </h3>
                  </div>

                  <div className="py-2">
                    <div className="flex justify-center gap-3 sm:gap-6 mb-4">
                      {currentQuestion.options.map((option) => {
                        const isSelected = ratings[currentQuestion.id] === option.value;
                        const isHovered = hoveredRating === option.value;
                        
                        const gifMap: Record<number, string> = {
                          10: apaixonadoGif,
                          8: felizGif, 
                          6: entediadoGif,
                          2.5: tristeGif,
                        };

                        const colorMap: Record<number, string> = {
                          10: "from-green-600 to-green-700",
                          8: "from-green-500 to-green-600",
                          6: "from-yellow-500 to-yellow-600",
                          2.5: "from-red-600 to-red-700",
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
                            >
                              <img 
                                src={gifMap[option.value]}
                                alt={option.label}
                                className="w-full h-full object-cover pointer-events-none transition-all duration-700"
                                style={{
                                  filter: isSelected || isHovered 
                                    ? 'grayscale(0%) brightness(1.2) contrast(1.1) saturate(1.2) drop-shadow(0 0 15px rgba(0,0,0,0.3))' 
                                    : 'grayscale(0%) brightness(1) contrast(1.05) saturate(1.1)',
                                }}
                              />
                            </div>

                            {isSelected && (
                              <div className={`absolute inset-0 bg-gradient-to-r ${colorMap[option.value]} opacity-15 blur-2xl rounded-full`} />
                            )}

                            <p className={`
                              text-xs sm:text-sm font-semibold mt-3 text-center transition-all duration-500
                              ${isSelected ? 'text-gray-900 scale-105 font-bold' : ''}
                              ${isHovered && !isSelected ? 'text-gray-800 scale-100' : ''}
                              ${!isHovered && !isSelected ? 'text-gray-600' : ''}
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
                      <Label htmlFor={`comment-${currentQuestion.id}`} className="text-orange-600 font-semibold text-sm">
                        Comentário obrigatório (avaliação {ratings[currentQuestion.id] === 2.5 ? 'Ruim' : 'Regular'}) *
                      </Label>
                      <Textarea
                        id={`comment-${currentQuestion.id}`}
                        value={comments[currentQuestion.id] || ""}
                        onChange={(e) => handleComment(currentQuestion.id, e.target.value)}
                        placeholder="Por favor, explique sua avaliação..."
                        rows={3}
                        className="resize-none border-orange-300 focus:border-orange-500"
                        required
                      />
                    </div>
                  )}
                </div>
              </div>

              {questionStep === surveyQuestions.length - 1 && (
                <div className="p-4 sm:p-6 rounded-xl bg-gray-50 border border-gray-200 space-y-4 mb-6">
                  <div>
                    <Label htmlFor="general-feedback" className="text-gray-900 font-semibold text-sm sm:text-base">
                      Deixe suas críticas, sugestões ou elogios 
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