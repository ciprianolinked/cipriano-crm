import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="card w-full max-w-lg p-6 text-center">
        <div className="mx-auto w-fit">
          <LogoMark width={150} height={38} />
        </div>
        <div className="mt-5 font-mono text-[10px] uppercase tracking-[0.24em] text-signal">
          Erro 404
        </div>
        <h1 className="mt-2 font-display text-[20px] font-semibold text-white">
          Registro não encontrado
        </h1>
        <p className="mt-2 text-[12px] leading-relaxed text-steel">
          O endereço acessado não corresponde a nenhuma proposta, OS ou contrato desta base.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link className="btn btn-primary" href="/">
            Voltar ao painel
          </Link>
          <Link className="btn" href="/propostas">
            Ver propostas
          </Link>
          <Link className="btn" href="/diagnostico">
            Diagnóstico do banco
          </Link>
        </div>
      </div>
    </div>
  );
}
