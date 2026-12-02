"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Copy, Check, Database, Rocket } from "lucide-react";

export default function PublicarPage() {
  const [sqlText, setSqlText] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/neon-sql")
      .then((r) => r.text())
      .then(setSqlText);
  }, []);

  async function copySql() {
    if (!sqlText) return;
    await navigator.clipboard.writeText(sqlText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-signal hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar ao painel
        </Link>
        <p className="label-mono mt-3 text-signal">Deploy · Vercel + Neon</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          Guia de publicação do site completo
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-steel">
          Passo a passo para publicar na Vercel conectada ao Neon PostgreSQL sem erros de esquema
          e sem apagar dados existentes.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card space-y-2 p-5">
          <div className="flex items-center gap-2 text-signal">
            <Rocket className="h-4 w-4" />
            <span className="label-mono text-signal">Passo 1 · Variáveis</span>
          </div>
          <h2 className="font-display text-base font-semibold text-white">
            Configurar DATABASE_URL
          </h2>
          <p className="text-xs leading-relaxed text-silver/80">
            Na Vercel (Settings → Environment Variables), adicione <code>DATABASE_URL</code> com a
            connection string pooled do Neon (com <code>sslmode=require</code>).
          </p>
        </div>

        <div className="card space-y-2 p-5">
          <div className="flex items-center gap-2 text-armed">
            <Database className="h-4 w-4" />
            <span className="label-mono text-armed">Passo 2 · Esquema seguro</span>
          </div>
          <h2 className="font-display text-base font-semibold text-white">
            Auto-bootstrap ou SQL do Neon
          </h2>
          <p className="text-xs leading-relaxed text-silver/80">
            O app sincroniza tabelas e colunas automaticamente no primeiro acesso, ou você pode
            executar o SQL idempotente abaixo no Neon SQL Editor.
          </p>
        </div>

        <div className="card space-y-2 p-5">
          <div className="label-mono text-amber">Passo 3 · Validação</div>
          <h2 className="font-display text-base font-semibold text-white">
            Conferir em /diagnostico
          </h2>
          <p className="text-xs leading-relaxed text-silver/80">
            Após o deploy, abra <Link href="/diagnostico" className="text-signal underline">/diagnostico</Link> para
            confirmar todas as 8 tabelas conectadas e <code>missingFields: 0</code>.
          </p>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label-mono text-signal">SQL completo do Neon</p>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-white">
              cipriano-neon-setup.sql (100% idempotente)
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copySql} className="btn text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-armed" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copiado!" : "Copiar SQL"}
            </button>
            <a href="/api/neon-sql" download className="btn btn-primary text-xs">
              <Download className="h-3.5 w-3.5" />
              Baixar SQL do Neon
            </a>
          </div>
        </div>

        <pre className="max-h-[460px] overflow-auto scroll-thin rounded-xl border border-line/70 bg-abyss2 p-4 font-mono text-[11px] leading-relaxed text-silver">
          {sqlText || "Carregando SQL..."}
        </pre>
      </section>
    </div>
  );
}
