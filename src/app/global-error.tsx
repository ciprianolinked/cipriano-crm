"use client";

import React from "react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen items-center justify-center bg-[#050c18] p-6 text-[#c6d2e0]">
        <div className="w-full max-w-lg rounded-2xl border border-[#1b3a5e] bg-[#0a192f] p-6">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00e5ff]">
            Cipriano Tech &amp; Security
          </div>
          <h1 className="mt-2 text-xl font-bold text-white">
            Ocorreu um erro temporário no servidor
          </h1>
          <p className="mt-2 text-sm text-[#9fb2c7]">
            Recarregue a página ou acesse <code>/diagnostico</code> para sincronizar o banco de
            dados PostgreSQL sem perder registros.
          </p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-lg bg-[#00e5ff] px-4 py-2 text-xs font-semibold text-[#04121f]"
            >
              Recarregar
            </button>
            <a
              href="/diagnostico"
              className="rounded-lg border border-[#1b3a5e] px-4 py-2 text-xs text-white"
            >
              Abrir Diagnóstico
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
