import Link from "next/link";
import { Diagnostico } from "@/components/Diagnostico";
import { LogoMark } from "@/components/Logo";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Diagnóstico de conexão | Cipriano Tech & Security",
};

export default function DiagnosticoPage() {
  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-[1100px] px-4 py-6 lg:px-7">
        <div className="flex items-center justify-between gap-4 border-b border-line/50 pb-4">
          <Link href="/">
            <LogoMark width={140} height={35} />
          </Link>
          <Link className="btn" href="/">
            ← Voltar ao painel
          </Link>
        </div>

        <div className="mt-6 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-signal">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-armed" />
          Publicação e banco de dados
        </div>
        <h1 className="mt-2 font-display text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-tight text-white">
          Diagnóstico do aplicativo
        </h1>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-steel">
          Verifique a conexão deste deployment com o PostgreSQL. Esta página funciona mesmo antes de
          configurar o banco.
        </p>

        <div className="mt-6">
          <Diagnostico />
        </div>

        <section className="card mt-6 p-4">
          <div className="label-mono text-signal">Conexão com o banco</div>
          <h2 className="font-display text-[15px] font-semibold text-white">
            Próximos passos
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
            Clique em “Verificar conexão” para testar este deployment. Nenhuma senha será exibida.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link className="btn" href="/guia-publicacao#banco-neon-sql">
              Guia de publicação e SQL
            </Link>
            <a className="btn" href="/neon-setup.sql" download>
              Baixar SQL do Neon
            </a>
          </div>
          <p className="mt-3 text-[10.5px] leading-relaxed text-steel">
            Diagnóstico sem URL, usuário, senha ou dados de clientes. Detalhes internos ficam nos
            Runtime Logs da Vercel.
          </p>
        </section>
      </div>
    </div>
  );
}
