import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2 } from "lucide-react";

export default function ThankYou() {
  const navigate = useNavigate();

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-100 p-5 sm:p-8">
      <div aria-hidden="true" className="absolute inset-0">
        <img
          src="/Pesquisa%20de%20Satisfa%C3%A7%C3%A3o%20com%20Check%20Vermelho.png"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-white/55" />
      </div>

      <section className="relative z-10 w-full max-w-xl rounded-[2rem] border border-white bg-white/95 p-8 text-center shadow-2xl shadow-slate-900/10 backdrop-blur-md sm:p-12">
        <img
          src="/tecnoiso-logo-email.png"
          alt="TecnoISO"
          className="mx-auto mb-8 w-52 object-contain"
        />
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 aria-hidden="true" className="h-12 w-12 text-emerald-600" />
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">
          Obrigado pelo seu feedback!
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-gray-600 sm:text-lg">
          Sua pesquisa foi enviada com sucesso. Nossa equipe da qualidade analisará suas respostas e entrará em contato se necessário.
        </p>

        <Button
          onClick={() => navigate("/")}
          className="mt-8 h-14 w-full rounded-xl bg-red-600 text-base font-semibold text-white hover:bg-red-700 sm:w-auto sm:px-8"
        >
          Voltar ao início
          <ArrowRight aria-hidden="true" className="ml-3 h-5 w-5" />
        </Button>
      </section>
    </main>
  );
}
