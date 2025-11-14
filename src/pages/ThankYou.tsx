import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function ThankYou() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/10 to-accent/10">
      <div className="max-w-md w-full bg-card rounded-2xl shadow-xl p-8 text-center space-y-6">
        <CheckCircle className="w-20 h-20 mx-auto text-success" />
        
        <h1 className="text-3xl font-bold text-foreground">
          Obrigado pelo seu feedback!
        </h1>
        
        <p className="text-muted-foreground">
          Sua pesquisa foi enviada com sucesso. Nossa equipe da qualidade
          analisará suas respostas e entrará em contato se necessário.
        </p>

        <Button onClick={() => navigate("/")} className="w-full">
          Voltar ao início
        </Button>
      </div>
    </div>
  );
}