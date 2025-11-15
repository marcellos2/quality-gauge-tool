import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function ThankYou() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Video Background */}
      <div className="absolute inset-0 z-0">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
        >
          <source
            src="https://res.cloudinary.com/dvqhv29io/video/upload/v1/video_1_rnnccy.mp4"
            type="video/mp4"
          />
        </video>
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/50 to-black/70" />
      </div>

      <div className="relative z-10 flex items-center justify-center min-h-screen p-4">
      <div className="max-w-md w-full bg-white/10 backdrop-blur-md rounded-2xl shadow-xl p-8 text-center space-y-6 border border-white/20">
        <CheckCircle className="w-20 h-20 mx-auto text-green-400" />
        
        <h1 className="text-3xl font-bold text-white">
          Obrigado pelo seu feedback!
        </h1>
        
        <p className="text-white/80">
          Sua pesquisa foi enviada com sucesso. Nossa equipe da qualidade
          analisará suas respostas e entrará em contato se necessário.
        </p>

        <Button onClick={() => navigate("/")} className="w-full bg-primary hover:bg-primary/90">
          Voltar ao início
        </Button>
      </div>
      </div>
    </div>
  );
}