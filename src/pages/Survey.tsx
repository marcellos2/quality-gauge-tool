import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Star } from "lucide-react";

const surveyQuestions = [
  "Qualidade do produto/serviço",
  "Atendimento da equipe",
  "Prazo de entrega",
  "Comunicação durante o processo",
  "Custo-benefício",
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
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClientInfoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (clientInfo.name && clientInfo.email && clientInfo.company) {
      setStep(1);
    } else {
      toast.error("Por favor, preencha todos os campos");
    }
  };

  const handleRating = (questionIndex: number, rating: number) => {
    setRatings({ ...ratings, [questionIndex]: rating });
  };

  const handleComment = (questionIndex: number, comment: string) => {
    setComments({ ...comments, [questionIndex]: comment });
  };

  const isCommentRequired = (rating: number) => rating < 3;

  const canSubmit = () => {
    // Check if all questions are rated
    if (Object.keys(ratings).length !== surveyQuestions.length) return false;

    // Check if required comments are provided
    for (let i = 0; i < surveyQuestions.length; i++) {
      if (isCommentRequired(ratings[i]) && !comments[i]?.trim()) {
        return false;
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
      // Insert survey response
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

      // Insert survey items
      const items = surveyQuestions.map((question, index) => ({
        survey_response_id: surveyResponse.id,
        question_text: question,
        rating: ratings[index],
        comment: comments[index] || null,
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
    <div className="min-h-screen relative overflow-hidden">
      {/* Cloudinary Video Background */}
      <div className="absolute inset-0 z-0">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
        >
          <source
            src="https://res.cloudinary.com/dvqhv29io/video/upload/v1/video_1_rnnccy"
            type="video/mp4"
          />
        </video>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>
      </div>

      {/* Content */}
      <div className="relative z-10 flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-2xl bg-card/95 backdrop-blur-lg rounded-2xl shadow-2xl p-8">
          {step === 0 ? (
            <form onSubmit={handleClientInfoSubmit} className="space-y-6">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-foreground mb-2">
                  Pesquisa de Satisfação
                </h1>
                <p className="text-muted-foreground">
                  Sua opinião é muito importante para nós
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="name">Nome completo</Label>
                  <Input
                    id="name"
                    value={clientInfo.name}
                    onChange={(e) =>
                      setClientInfo({ ...clientInfo, name: e.target.value })
                    }
                    required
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
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" size="lg">
                Iniciar Pesquisa
              </Button>
            </form>
          ) : (
            <div className="space-y-8">
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-foreground mb-2">
                  Avalie sua experiência
                </h2>
                <p className="text-muted-foreground">
                  Classifique de 0 a 5 estrelas cada aspecto
                </p>
              </div>

              <div className="space-y-6">
                {surveyQuestions.map((question, index) => (
                  <div key={index} className="space-y-3 p-4 border rounded-lg">
                    <Label className="text-base font-semibold">{question}</Label>
                    
                    {/* Star Rating */}
                    <div className="flex gap-2">
                      {[0, 1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleRating(index, star)}
                          className="transition-transform hover:scale-110"
                        >
                          <Star
                            className={`w-8 h-8 ${
                              (ratings[index] ?? -1) >= star
                                ? "fill-primary text-primary"
                                : "text-muted-foreground"
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    {/* Comment field */}
                    {ratings[index] !== undefined && (
                      <div>
                        <Label htmlFor={`comment-${index}`} className="text-sm">
                          Comentário{" "}
                          {isCommentRequired(ratings[index]) && (
                            <span className="text-critical">(obrigatório)</span>
                          )}
                        </Label>
                        <Textarea
                          id={`comment-${index}`}
                          value={comments[index] || ""}
                          onChange={(e) => handleComment(index, e.target.value)}
                          placeholder="Deixe seu comentário..."
                          required={isCommentRequired(ratings[index])}
                          className="mt-1"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <Button
                onClick={handleSubmit}
                disabled={!canSubmit() || isSubmitting}
                className="w-full"
                size="lg"
              >
                {isSubmitting ? "Enviando..." : "Enviar Pesquisa"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}