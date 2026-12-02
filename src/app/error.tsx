"use client";

import React from "react";
import Link from "next/link";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl py-12">
      <div className="card space-y-4 p-6">
        <div className="label-mono text-amber">Recuperação do painel</div>
        <h2 className="font-display text-xl font-bold text-white">
          Não foi possível carregar esta tela agora
        </h2>
        <p className="text-sm text-silver/85">
          Pode haver uma atualização pendente na estrutura do banco PostgreSQL/Neon ou uma
          oscilação temporária de conexão.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-2">
          <button type="button" onClick={() => reset()} className="btn btn-primary text-xs">
            Tentar novamente
          </button>
          <Link href="/diagnostico" className="btn text-xs">
            Verificar banco em Diagnóstico
          </Link>
          <Link href="/publicar" className="btn text-xs">
            Guia + SQL do Neon
          </Link>
        </div>
      </div>
    </div>
  );
}
