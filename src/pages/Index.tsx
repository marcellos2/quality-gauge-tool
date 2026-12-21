import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import {
  ArrowRight,
  BarChart3,
  Handshake,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";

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
    <main className="relative min-h-screen overflow-hidden bg-white">
      {/* Image Background */}
      <div aria-hidden="true" className="absolute inset-0">
        <img
          src="/Pesquisa%20de%20Satisfa%C3%A7%C3%A3o%20com%20Check%20Vermelho.png"
          alt=""
          className="h-full w-full object-cover object-center"
        />
      </div>

      <Button
        variant="outline"
        onClick={() => navigate("/auth")}
        className="absolute right-6 top-6 z-20 rounded-full border-white/70 bg-white/85 px-6 text-gray-900 shadow-sm backdrop-blur-md hover:bg-white sm:right-10 sm:top-8"
      >
        Entrar
      </Button>

      <div className="relative z-10 flex min-h-screen items-center px-6 py-12 sm:px-10 lg:px-16 xl:px-24">
        <div className="w-full max-w-[760px]">
          <div className="mb-12 flex items-center gap-4 sm:mb-16">
            <span aria-hidden="true" className="h-14 w-1 bg-red-600" />
            <img
              ref={logoRef}
              src="/tecnoiso-logo-email.png"
              alt="TecnoISO"
              className="w-52 sm:w-64"
            />
          </div>

          <div className="mb-4 inline-flex items-center gap-3 rounded-full bg-red-100/90 px-5 py-3 text-sm font-semibold text-gray-900 sm:text-base">
            <MessageCircle aria-hidden="true" className="h-6 w-6 text-red-600" />
            <span>Sua opinião importa!</span>
          </div>

          <h1
            ref={titleRef}
            className="mb-5 text-5xl font-black leading-[0.98] tracking-tight text-gray-950 sm:text-6xl md:text-7xl xl:text-8xl"
          >
            <span className="block">Pesquisa de</span>
            <span className="block text-red-600">Satisfação</span>
          </h1>

          <p
            ref={subtitleRef}
            className="mb-8 max-w-[620px] text-lg font-medium leading-snug text-gray-700 sm:text-xl md:text-2xl"
          >
            Sua opinião é fundamental para melhorarmos continuamente nossos serviços
          </p>

          <Button
            ref={buttonRef}
            size="lg"
            onClick={() => navigate("/survey")}
            className="h-16 rounded-full bg-red-600 px-9 text-lg font-semibold text-white shadow-lg shadow-red-900/20 hover:bg-red-700 sm:px-12"
          >
            Iniciar Pesquisa
            <ArrowRight aria-hidden="true" className="ml-3 h-6 w-6" />
          </Button>

          <div className="mt-10 grid max-w-[720px] grid-cols-3">
            <div className="flex flex-col items-center px-2 text-center text-sm font-medium leading-snug text-gray-700 sm:px-5 sm:text-base">
              <ShieldCheck aria-hidden="true" className="mb-2 h-10 w-10 text-red-600" />
              <span>Seus dados<br />estão seguros</span>
            </div>
            <div className="flex flex-col items-center border-x border-gray-400/70 px-2 text-center text-sm font-medium leading-snug text-gray-700 sm:px-5 sm:text-base">
              <BarChart3 aria-hidden="true" className="mb-2 h-10 w-10 text-red-600" />
              <span>Sua opinião<br />nos fortalece</span>
            </div>
            <div className="flex flex-col items-center px-2 text-center text-sm font-medium leading-snug text-gray-700 sm:px-5 sm:text-base">
              <Handshake aria-hidden="true" className="mb-2 h-10 w-10 text-red-600" />
              <span>Juntos, entregamos<br />sempre mais</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Index;