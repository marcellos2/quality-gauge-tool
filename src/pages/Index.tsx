import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  Handshake,
  MessageCircle,
  Play,
  ShieldCheck,
  Star,
} from "lucide-react";

const Index = () => {
  const navigate = useNavigate();
  const logoRef = useRef<HTMLImageElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const timeline = gsap.timeline();

    timeline
      .from(logoRef.current, {
        y: 16,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
      })
      .from(titleRef.current, {
        y: 28,
        opacity: 0,
        duration: 0.65,
        ease: "power3.out",
      }, "-=0.25")
      .from(subtitleRef.current, {
        y: 20,
        opacity: 0,
        duration: 0.5,
        ease: "power3.out",
      }, "-=0.3")
      .from(buttonRef.current, {
        scale: 0.9,
        opacity: 0,
        duration: 0.45,
        ease: "back.out(1.7)",
      }, "-=0.2");

    return () => {
      timeline.kill();
    };
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f7f4f4]">
      <div aria-hidden="true" className="absolute inset-0">
        <img
          src="/e4afddfd-97a3-47b5-942b-53ca0f9a8280.png"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/35 via-white/10 to-transparent" />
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
          <div className="mb-8 sm:mb-10">
            <img
              ref={logoRef}
              src="/tecnoiso-logo-email.png"
              alt="TecnoISO"
              className="w-44 sm:w-52"
            />
          </div>

          <div className="mb-3 text-red-600">
            <MessageCircle aria-hidden="true" className="h-14 w-14 sm:h-16 sm:w-16" />
            <Star aria-hidden="true" className="-mt-10 ml-4 h-6 w-6 fill-white stroke-red-600 sm:ml-5" />
          </div>

          <h1
            ref={titleRef}
            className="mb-4 text-5xl font-black leading-[0.98] tracking-tight text-gray-950 sm:text-6xl md:text-7xl xl:text-[84px]"
          >
            <span className="block">Pesquisa de</span>
            <span className="block text-red-600">Satisfação</span>
          </h1>

          <p
            ref={subtitleRef}
            className="mb-7 max-w-[620px] text-lg font-medium leading-snug text-gray-700 sm:text-xl"
          >
            Sua opinião é fundamental para melhorarmos continuamente nossos serviços
          </p>

          <Button
            ref={buttonRef}
            size="lg"
            onClick={() => navigate("/survey")}
            className="h-14 rounded-full bg-gradient-to-r from-red-600 to-red-700 px-8 text-base font-bold text-white shadow-lg shadow-red-900/25 hover:from-red-700 hover:to-red-800 sm:h-16 sm:px-10 sm:text-lg"
          >
            <Play aria-hidden="true" className="mr-2 h-5 w-5 fill-current" />
            Iniciar Pesquisa
            <ArrowRight aria-hidden="true" className="ml-3 h-5 w-5 sm:h-6 sm:w-6" />
          </Button>

          <div className="mt-8 grid max-w-[620px] grid-cols-3 gap-2 sm:mt-10 sm:gap-3">
            <div className="flex flex-col items-center rounded-xl bg-white/75 px-2 py-3 text-center text-xs font-semibold leading-snug text-gray-800 shadow-sm backdrop-blur-sm sm:px-4 sm:py-4 sm:text-sm">
              <ShieldCheck aria-hidden="true" className="mb-2 h-8 w-8 text-red-600 sm:h-9 sm:w-9" />
              <span>Seus dados<br />estão seguros</span>
            </div>
            <div className="flex flex-col items-center rounded-xl bg-white/75 px-2 py-3 text-center text-xs font-semibold leading-snug text-gray-800 shadow-sm backdrop-blur-sm sm:px-4 sm:py-4 sm:text-sm">
              <BarChart3 aria-hidden="true" className="mb-2 h-8 w-8 text-red-600 sm:h-9 sm:w-9" />
              <span>Sua opinião<br />nos fortalece</span>
            </div>
            <div className="flex flex-col items-center rounded-xl bg-white/75 px-2 py-3 text-center text-xs font-semibold leading-snug text-gray-800 shadow-sm backdrop-blur-sm sm:px-4 sm:py-4 sm:text-sm">
              <Handshake aria-hidden="true" className="mb-2 h-8 w-8 text-red-600 sm:h-9 sm:w-9" />
              <span>Juntos, entregamos<br />sempre mais</span>
            </div>
          </div>
        </div>
      </div>

      <ChevronDown aria-hidden="true" className="absolute bottom-5 left-1/2 z-10 h-7 w-7 -translate-x-1/2 animate-bounce text-white drop-shadow-md" />
    </main>
  );
};

export default Index;
