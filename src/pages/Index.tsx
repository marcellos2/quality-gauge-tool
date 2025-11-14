import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { FileText, Shield } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();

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
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/60"></div>
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen p-4 text-center">
        <div className="max-w-4xl space-y-8">
          <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 animate-fade-in">
            Pesquisa de Satisfação
          </h1>
          
          <p className="text-xl md:text-2xl text-white/90 mb-12 max-w-2xl mx-auto">
            Sua opinião é fundamental para melhorarmos continuamente nossos serviços
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              onClick={() => navigate("/survey")}
              className="text-lg px-8 py-6 shadow-2xl hover:scale-105 transition-transform"
            >
              <FileText className="w-6 h-6 mr-2" />
              Responder Pesquisa
            </Button>

            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate("/auth")}
              className="text-lg px-8 py-6 shadow-2xl hover:scale-105 transition-transform bg-white/10 backdrop-blur-sm text-white border-white/30 hover:bg-white/20"
            >
              <Shield className="w-6 h-6 mr-2" />
              Acesso da Qualidade
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;