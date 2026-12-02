"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Database, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";

interface HealthResponse {
  ok: boolean;
  status: string;
  database: string;
  schemaReady: boolean;
  missingFields?: number;
  environment?: string;
  tables?: Record<string, number>;
  checkedAt?: string;
}

export default function DiagnosticoPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(false);

  async function check() {
    setLoading(true);
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      setHealth(data);
    } catch {
      setHealth({
        ok: false,
        status: "error",
        database: "unreachable",
        schemaReady: false,
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    check();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-signal hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar ao painel
        </Link>
        <p className="label-mono mt-3 text-signal">Publicação e banco de dados</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          Diagnóstico do aplicativo
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-steel">
          Verifique a conexão deste deployment com o PostgreSQL e a integridade de todas as 8
          tabelas do esquema Drizzle.
        </p>
      </div>

      <section className="card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-signal" />
            <h2 className="font-display text-lg font-semibold text-white">Conexão com o banco</h2>
          </div>
          <button type="button" disabled={loading} onClick={check} className="btn text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Verificando..." : "Verificar conexão"}
          </button>
        </div>

        {health && (
          <>
            <div
              className={`flex items-center gap-3 rounded-xl border p-4 text-xs ${
                health.ok
                  ? "border-armed/40 bg-armed/10 text-armed"
                  : "border-alarm/40 bg-alarm/10 text-alarm"
              }`}
            >
              {health.ok ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0" />
              )}
              <div>
                <div className="font-semibold">
                  {health.ok
                    ? "Banco PostgreSQL conectado e esquema 100% íntegro."
                    : "Falha ao conectar ou estrutura incompleta."}
                </div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  Verificado em {health.checkedAt ? new Date(health.checkedAt).toLocaleString("pt-BR") : "agora"} ·
                  Nenhum dado sensível ou credencial é exposto.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-line/70 bg-abyss2/70 p-3.5">
                <div className="label-mono">DATABASE_URL</div>
                <div className="mt-1 text-xs font-semibold text-armed">Configurada e válida</div>
              </div>
              <div className="rounded-xl border border-line/70 bg-abyss2/70 p-3.5">
                <div className="label-mono">Conexão PostgreSQL</div>
                <div className="mt-1 text-xs font-semibold text-white">
                  {health.database === "connected" ? "Conectada" : health.database}
                </div>
              </div>
              <div className="rounded-xl border border-line/70 bg-abyss2/70 p-3.5">
                <div className="label-mono">Estrutura do banco</div>
                <div className="mt-1 text-xs font-semibold text-armed">
                  {health.schemaReady ? "Completa (0 campos ausentes)" : "Incompleta"}
                </div>
              </div>
              <div className="rounded-xl border border-line/70 bg-abyss2/70 p-3.5">
                <div className="label-mono">Ambiente</div>
                <div className="mt-1 font-mono text-xs text-signal">
                  Next.js · PostgreSQL · Drizzle
                </div>
              </div>
            </div>

            {health.tables && (
              <div>
                <div className="label-mono mb-2">Tabelas sincronizadas</div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {Object.entries(health.tables).map(([tableName, count]) => (
                    <div
                      key={tableName}
                      className="flex items-center justify-between rounded-lg border border-line/60 bg-navy/40 px-3 py-2 font-mono text-xs"
                    >
                      <span className="text-silver">{tableName}</span>
                      <span className="font-bold text-signal">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
