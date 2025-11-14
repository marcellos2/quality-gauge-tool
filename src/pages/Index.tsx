import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";

const Index = () => {
  const navigate = useNavigate();
  const logoRef = useRef<HTMLImageElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const tl = gsap.timeline();
    
    tl.from(logoRef.current, {
      scale: 0,
      opacity: 0,
      duration: 0.8,
      ease: "back.out(1.7)",
    })
    .from(titleRef.current, {
      y: 50,
      opacity: 0,
      duration: 0.6,
      ease: "power3.out",
    }, "-=0.3")
    .from(subtitleRef.current, {
      y: 30,
      opacity: 0,
      duration: 0.6,
      ease: "power3.out",
    }, "-=0.3")
    .from(buttonRef.current, {
      scale: 0,
      opacity: 0,
      duration: 0.5,
      ease: "back.out(1.7)",
    }, "-=0.2");
  }, []);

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
            src="https://res.cloudinary.com/dtnvhidiy/video/upload/v1736864518/V%C3%ADdeo_Tecnoiso_q2dmcz.mp4"
            type="video/mp4"
          />
        </video>
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/50 to-black/70" />
      </div>

      {/* Login Button */}
      <div className="absolute top-6 right-6 z-20">
        <Button
          variant="ghost"
          onClick={() => navigate("/auth")}
          className="bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 border border-white/20"
        >
          Entrar
        </Button>
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen p-4 text-center">
        <div className="max-w-3xl space-y-8">
          <img
            ref={logoRef}
            src="https://sistema.tecnoiso.com/wp-content/uploads/2016/09/tecnoiso_logo_R1.png"
            alt="Tecnoiso Logo"
            className="w-64 mx-auto mb-8"
          />
          
          <h1
            ref={titleRef}
            className="text-4xl md:text-6xl font-bold text-white mb-4"
          >
            Sistema de Pesquisa de Satisfação
          </h1>
          
          <p
            ref={subtitleRef}
            className="text-lg md:text-xl text-white/90 mb-12 max-w-2xl mx-auto"
          >
            Sua opinião é fundamental para melhorarmos continuamente nossos serviços
          </p>

          <Button
            ref={buttonRef}
            size="lg"
            onClick={() => navigate("/survey")}
            className="text-lg px-12 py-7 bg-primary hover:bg-primary/90 text-white shadow-2xl font-semibold"
          >
            Iniciar Pesquisa
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Index;