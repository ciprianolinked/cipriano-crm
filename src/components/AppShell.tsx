"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "./BrandLogo";

const NAV_ITEMS = [
  { href: "/", icon: "◧", label: "Painel comercial", sub: "Visão do dia" },
  { href: "/propostas/nova", icon: "＋", label: "Nova proposta", sub: "Briefing em 60s" },
  { href: "/propostas", icon: "▤", label: "Propostas", sub: "Documentos e PDF" },
  { href: "/os", icon: "⌗", label: "Ordens de serviço", sub: "Campo & orçamentos" },
  { href: "/contratos", icon: "▱", label: "Contratos", sub: "Formalização opcional" },
  { href: "/termos", icon: "✓", label: "Termos de entrega", sub: "Comissionamento" },
  { href: "/crm", icon: "◫", label: "CRM · Kanban", sub: "Funil e follow-ups" },
  { href: "/clientes", icon: "◇", label: "Clientes", sub: "Base comercial" },
  { href: "/catalogo", icon: "▦", label: "Catálogo", sub: "Itens e preços" },
  { href: "/manutencao", icon: "↻", label: "Manutenção", sub: "Contratos & reajustes" },
  { href: "/configuracoes", icon: "◎", label: "Identidade", sub: "Timbrado e padrões" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/propostas") {
      return pathname === "/propostas" || (pathname.startsWith("/propostas/") && pathname !== "/propostas/nova");
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="no-print sticky top-0 z-40 flex items-center justify-between border-b border-line/70 bg-abyss/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link className="flex items-center gap-2" href="/">
          <BrandLogo width={88} height={22} />
          <span className="font-display text-sm font-semibold tracking-tight text-white">Cipriano</span>
          <span className="font-mono text-[9px] tracking-[0.2em] text-signal">T&amp;S</span>
        </Link>
        <button
          type="button"
          className="btn px-3 py-1.5"
          aria-label="Menu"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? "Fechar" : "Menu"}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`no-print ${
          mobileOpen ? "block" : "hidden"
        } sticky top-0 z-30 w-full shrink-0 overflow-y-auto scroll-thin border-r border-line/60 bg-abyss2/80 px-3 py-4 backdrop-blur lg:block lg:h-screen lg:w-[248px] lg:px-4 lg:py-6`}
      >
        <Link className="mb-7 hidden items-center gap-2.5 px-1 lg:flex" href="/">
          <BrandLogo width={184} height={46} />
        </Link>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`group flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition ${
                  active
                    ? "border-signal/35 bg-signal/10 text-white"
                    : "border-transparent text-silver/85 hover:border-line hover:bg-navy2/60 hover:text-white"
                }`}
              >
                <span className={`font-mono text-[13px] ${active ? "text-signal" : "text-steel"}`}>
                  {item.icon}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium leading-tight">{item.label}</span>
                  <span className="block truncate font-mono text-[8.5px] uppercase tracking-[0.16em] text-steel">
                    {item.sub}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 hidden rounded-xl border border-line/60 bg-navy/40 p-3 lg:block">
          <div className="label-mono text-signal">Setup comercial</div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-steel">
            Padrão Cipriano: validade de 15 dias, follow-up em D+2 e proposta completa acima de R$ 3.000.
          </p>
          <Link className="btn btn-primary mt-3 w-full text-[12px]" href="/propostas/nova">
            Gerar proposta
          </Link>
        </div>

        <div className="mt-6 hidden text-[10px] leading-relaxed text-steel/70 lg:block">
          <div className="font-mono uppercase tracking-[0.18em]">Gabriel Cipriano</div>
          <div>Diretor Técnico · CREA-SP</div>
        </div>
      </aside>

      {/* Main Content + Footer */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-7 sm:py-7 lg:px-8 lg:py-8">
          {children}
        </main>

        <footer className="no-print mt-10 border-t border-line/60 bg-abyss2/60 px-4 py-6 sm:px-7 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <BrandLogo markOnly width={28} height={31} />
                <div>
                  <div className="font-display text-sm font-semibold text-white">Painel comercial</div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-steel">
                    Propostas · CRM · Catálogo
                  </div>
                </div>
              </div>
              <nav className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11.5px] text-steel">
                <Link className="hover:text-signal" href="/">
                  Painel
                </Link>
                <Link className="hover:text-signal" href="/propostas">
                  Propostas
                </Link>
                <Link className="hover:text-signal" href="/os">
                  Ordens de serviço
                </Link>
                <Link className="hover:text-signal" href="/crm">
                  CRM
                </Link>
                <Link className="hover:text-signal" href="/catalogo">
                  Catálogo
                </Link>
                <Link className="hover:text-signal" href="/configuracoes">
                  Identidade
                </Link>
                <Link className="hover:text-signal" href="/diagnostico">
                  Diagnóstico
                </Link>
                <Link className="hover:text-signal" href="/publicar">
                  Guia de publicação
                </Link>
              </nav>
            </div>

            <Link
              href="/publicar"
              className="flex flex-col justify-between gap-3 rounded-xl border border-line/70 bg-navy/40 px-4 py-3 transition hover:border-signal/50 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm text-signal">↗</span>
                <div>
                  <div className="text-xs font-semibold text-white">
                    Guia de publicação do site completo
                  </div>
                  <div className="text-[11px] text-steel">
                    Projeto limpo para GitHub · Publicar na Vercel · SQL do Neon
                  </div>
                </div>
              </div>
              <span className="font-mono text-[11px] text-signal">abrir guia →</span>
            </Link>

            <div className="flex flex-col justify-between gap-2 border-t border-line/40 pt-4 text-[11px] text-steel/80 sm:flex-row sm:items-center">
              <div>
                © 2026 Cipriano Tecnologia e Segurança Eletrônica LTDA · CNPJ 69.978.603/0001-69 · CREA-SP
                5071138295-SP
              </div>
              <div className="font-mono text-[11px] text-steel">+55 (12) 99701-1890 · ciprianotech.com.br</div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
