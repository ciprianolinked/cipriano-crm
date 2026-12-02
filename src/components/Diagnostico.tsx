"use client";

import { useState } from "react";

type Result = {
  ok: boolean;
  code: string;
  hasUrl: boolean;
  connected: boolean;
  tables: { name: string; exists: boolean }[];
  missing: string[];
  message?: string;
};

export function Diagnostico() {
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/diagnostico", { cache: "no-store" });
      setResult((await res.json()) as Result);
    } catch {
      setResult({
        ok: false,
        code: "request_failed",
        hasUrl: false,
        connected: false,
        tables: [],
        missing: [],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <button type="button" className="btn btn-primary" onClick={run} disabled={loading}>
        {loading ? "Verificando…" : "Verificar conexão"}
      </button>

      {result && (
        <div className="grid gap-3 md:grid-cols-3">
          <div className="card p-4">
            <div className="label-mono">DATABASE_URL</div>
            <div
              className={`mt-1 font-display text-[15px] font-semibold ${
                result.hasUrl ? "text-armed" : "text-alarm"
              }`}
            >
              {result.hasUrl ? "Configurada e válida" : "Não configurada"}
            </div>
            <p className="mt-1 text-[10.5px] text-steel">
              A URL nunca é exibida nesta tela.
            </p>
          </div>

          <div className="card p-4">
            <div className="label-mono">Conexão PostgreSQL</div>
            <div
              className={`mt-1 font-display text-[15px] font-semibold ${
                result.connected ? "text-armed" : "text-alarm"
              }`}
            >
              {result.connected ? "Conectada" : "Falhou"}
            </div>
            {result.message && (
              <p className="mt-1 text-[10.5px] text-steel">{result.message}</p>
            )}
          </div>

          <div className="card p-4">
            <div className="label-mono">Estrutura do banco</div>
            <div
              className={`mt-1 font-display text-[15px] font-semibold ${
                result.missing.length === 0 ? "text-armed" : "text-amber"
              }`}
            >
              {result.missing.length === 0
                ? "Completa"
                : `${result.missing.length} tabela(s) ausente(s)`}
            </div>
            <p className="mt-1 text-[10.5px] text-steel">Código: {result.code}</p>
          </div>

          {result.tables.length > 0 && (
            <div className="card p-4 md:col-span-3">
              <div className="label-mono">Tabelas verificadas</div>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                {result.tables.map((t) => (
                  <div
                    key={t.name}
                    className="flex items-center justify-between rounded border border-line/50 bg-navy/20 px-2 py-1"
                  >
                    <span className="font-mono text-[10.5px] text-silver">{t.name}</span>
                    <span
                      className={`font-mono text-[9.5px] uppercase tracking-[0.12em] ${
                        t.exists ? "text-armed" : "text-alarm"
                      }`}
                    >
                      {t.exists ? "ok" : "ausente"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
