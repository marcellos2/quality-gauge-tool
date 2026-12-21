import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CircleHelp } from "lucide-react";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404: rota não encontrada:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-red-50 px-6 py-12">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5 sm:p-12">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <CircleHelp aria-hidden="true" className="h-9 w-9" />
        </div>
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-red-600">Erro 404</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          Página não encontrada
        </h1>
        <p className="mt-3 text-slate-600">
          O endereço pode estar incorreto ou a página não está mais disponível.
        </p>
        <Button
          onClick={() => navigate("/")}
          className="mt-8 h-12 rounded-xl bg-red-600 px-6 text-white hover:bg-red-700"
        >
          <ArrowLeft aria-hidden="true" className="mr-2 h-4 w-4" />
          Voltar ao início
        </Button>
      </section>
    </main>
  );
};

export default NotFound;
