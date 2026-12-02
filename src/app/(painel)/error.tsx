"use client";

import Link from "next/link";
import { useEffect } from "react";
import { LogoMark } from "@/components/Logo";

export default function PainelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="card w-full max-w-lg p-6 text-center">
        <div className="mx-auto w-fit">
          <LogoMark width={150} height={38} />
        </div>
        <div className="mt-5 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-alarm">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-alarm" />
          Falha ao carregar
        </div>
        <h1 className="mt-2 font-display text-[20px] font-semibold text-white">
          Esta tela não pôde ser carregada
        </h1>
        <p className="mt-2 text-[12px] leading-relaxed text-steel">
          Ocorreu um erro no servidor. Se o banco de dados estiver fora do ar, o diagnóstico mostra
          o motivo sem expor credenciais.
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[10px] text-steel">digest {error.digest}</p>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn btn-primary" onClick={reset}>
            Tentar novamente
          </button>
          <Link className="btn" href="/">
            Voltar ao painel
          </Link>
          <Link className="btn" href="/diagnostico">
            Diagnóstico do banco
          </Link>
        </div>
      </div>
    </div>
  );
}
