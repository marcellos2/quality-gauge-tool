import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowLeft,
  BarChart3,
  Eye,
  EyeOff,
  Handshake,
  HelpCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";

export default function Auth() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (active && session) navigate("/dashboard");
      } catch (error) {
        console.error("Erro ao verificar sessão:", error);
        if (active) toast.error("Não foi possível verificar sua sessão.");
      }
    };

    void checkSession();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        toast.error("E-mail ou senha inválidos. Confira seus dados e tente novamente.");
        return;
      }

      toast.success("Login realizado com sucesso!");
      navigate("/dashboard");
    } catch (error) {
      console.error("Erro ao entrar:", error);
      toast.error("Não foi possível entrar agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-100">
      <div aria-hidden="true" className="absolute inset-0">
        <img
          src="/Pesquisa%20de%20Satisfa%C3%A7%C3%A3o%20com%20Check%20Vermelho.png"
          alt=""
          className="h-full w-full object-cover object-center contrast-110 saturate-110"
        />
        <div className="absolute inset-0 bg-white/20" />
        <div className="absolute inset-y-0 left-1/2 hidden w-px bg-white/70 lg:block" />
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={() => navigate("/")}
        className="absolute left-6 top-6 z-20 gap-2 rounded-xl border-gray-300 bg-white/90 text-gray-900 shadow-sm hover:bg-white"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        Voltar
      </Button>

      <div className="relative z-10 mx-auto grid min-h-screen max-w-[1600px] items-center gap-10 px-6 py-10 sm:px-10 lg:grid-cols-2 lg:px-16 xl:px-24">
        <section className="mx-auto w-full max-w-xl">
          <img
            src="/tecnoiso-logo-email.png"
            alt="TecnoISO"
            className="mb-12 w-64 max-w-[70%] object-contain sm:mb-16"
          />

          <h1 className="text-4xl font-extrabold tracking-tight text-gray-950 sm:text-5xl lg:text-6xl">
            Bem-vindo(a)<span className="text-red-600">!</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-gray-700 sm:text-2xl">
            Acesse sua conta e continue com a excelência em{" "}
            <strong className="font-bold text-gray-950">metrologia e qualidade.</strong>
          </p>
          <div className="mt-8 h-1 w-28 rounded-full bg-red-600" />

          <div className="mt-10 grid max-w-lg grid-cols-3">
            <div className="flex flex-col items-center px-2 text-center text-xs font-medium leading-snug text-gray-800 sm:text-sm">
              <ShieldCheck aria-hidden="true" className="mb-2 h-8 w-8" />
              <span>Segurança<br />em primeiro lugar</span>
            </div>
            <div className="flex flex-col items-center border-x border-gray-400/60 px-2 text-center text-xs font-medium leading-snug text-gray-800 sm:text-sm">
              <BarChart3 aria-hidden="true" className="mb-2 h-8 w-8" />
              <span>Qualidade<br />comprovada</span>
            </div>
            <div className="flex flex-col items-center px-2 text-center text-xs font-medium leading-snug text-gray-800 sm:text-sm">
              <Handshake aria-hidden="true" className="mb-2 h-8 w-8" />
              <span>Parceria de<br />confiança</span>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-xl rounded-[2rem] border border-white bg-white/95 p-6 shadow-2xl shadow-slate-900/10 sm:p-10">
          <div className="flex flex-col items-center">
            <img
              src="/tecnoiso-logo-email.png"
              alt="TecnoISO"
              className="mb-6 w-52 object-contain"
            />
            <div className="mb-7 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-gray-100">
              <div className="h-full w-1/3 rounded-full bg-red-600" />
            </div>
          </div>

          <h2 className="text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">
            Faça seu login
          </h2>
          <p className="mt-3 text-base text-gray-600 sm:text-lg">
            Acesse o sistema para continuar
          </p>

          <form onSubmit={handleLogin} className="mt-8 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="sr-only">E-mail</Label>
              <div className="relative">
                <Mail aria-hidden="true" className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-700" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="E-mail"
                  aria-label="E-mail"
                  className="h-14 rounded-xl border-gray-300 bg-white pl-12 text-base placeholder:text-gray-500 focus-visible:ring-red-600"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="sr-only">Senha</Label>
              <div className="relative">
                <LockKeyhole aria-hidden="true" className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-700" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Senha"
                  aria-label="Senha"
                  className="h-14 rounded-xl border-gray-300 bg-white pl-12 pr-14 text-base placeholder:text-gray-500 focus-visible:ring-red-600"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-2 top-1/2 h-10 w-10 -translate-y-1/2 text-gray-600 hover:bg-gray-100"
                >
                  {showPassword
                    ? <EyeOff aria-hidden="true" className="h-5 w-5" />
                    : <Eye aria-hidden="true" className="h-5 w-5" />}
                </Button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-14 w-full rounded-xl bg-red-600 text-lg font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-700"
            >
              <ArrowRight aria-hidden="true" className="mr-3 h-6 w-6" />
              {loading ? "Entrando..." : "Entrar"}
            </Button>
          </form>

          <div className="my-6 flex items-center gap-4 text-sm text-gray-500">
            <span className="h-px flex-1 bg-gray-200" />
            <span>ou</span>
            <span className="h-px flex-1 bg-gray-200" />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => toast.info("Para solicitar acesso, entre em contato com a equipe da qualidade.")}
            className="h-12 w-full rounded-xl border-gray-300 bg-white text-gray-900 hover:bg-gray-50"
          >
            <HelpCircle aria-hidden="true" className="mr-3 h-5 w-5" />
            Precisa de ajuda?
          </Button>
        </section>
      </div>
    </main>
  );
}
