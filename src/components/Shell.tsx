"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LogoMark } from "@/components/Logo";

const NAV: { href: string; icon: string; label: string; hint: string }[] = [
  { href: "/", icon: "◧", label: "Painel comercial", hint: "Visão do dia" },
  { href: "/propostas/nova", icon: "＋", label: "Nova proposta", hint: "Briefing em 60s" },
  { href: "/propostas", icon: "▤", label: "Propostas", hint: "Documentos e PDF" },
  { href: "/os", icon: "⌗", label: "Ordens de serviço", hint: "Campo & orçamentos" },
  { href: "/contratos", icon: "▱", label: "Contratos", hint: "Formalização opcional" },
  { href: "/termos", icon: "✓", label: "Termos de entrega", hint: "Comissionamento" },
  { href: "/crm", icon: "◫", label: "CRM · Kanban", hint: "Funil e follow-ups" },
  { href: "/clientes", icon: "◇", label: "Clientes", hint: "Base comercial" },
  { href: "/catalogo", icon: "▦", label: "Catálogo", hint: "Itens e preços" },
  { href: "/manutencao", icon: "↻", label: "Manutenção", hint: "Contratos & reajustes" },
  { href: "/configuracoes", icon: "◎", label: "Identidade", hint: "Timbrado e padrões" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/propostas") {
    return (
      (pathname.startsWith("/propostas") && pathname !== "/propostas/nova") ||
      pathname.startsWith("/diagnostico")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Header mobile */}
      <div className="no-print sticky top-0 z-40 flex items-center justify-between border-b border-line/70 bg-abyss/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link className="flex items-center gap-2" href="/">
          <LogoMark width={88} height={22} />
          <span className="font-display text-sm font-semibold tracking-tight text-white">
            Cipriano
          </span>
          <span className="font-mono text-[9px] tracking-[0.2em] text-signal">T&amp;S</span>
        </Link>
        <button
          type="button"
          className="btn px-3 py-1.5"
          aria-label="Menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Fechar" : "Menu"}
        </button>
      </div>

      {open && (
        <div className="no-print fixed inset-0 z-30 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <nav className="absolute left-0 top-0 h-full w-[280px] overflow-y-auto border-r border-line/60 bg-abyss2 px-4 py-5">
            <NavList pathname={pathname} onNavigate={() => setOpen(false)} />
          </nav>
        </div>
      )}

      {/* Sidebar desktop */}
      <aside className="no-print sticky top-0 z-30 hidden h-screen w-[248px] shrink-0 overflow-y-auto border-r border-line/60 bg-abyss2/80 px-4 py-6 backdrop-blur lg:block">
        <Link className="mb-7 flex items-center gap-2.5 px-1" href="/">
          <LogoMark />
        </Link>
        <NavList pathname={pathname} />
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1">
          <div className="mx-auto max-w-[1400px] px-4 py-5 lg:px-7 lg:py-7">{children}</div>
        </div>
        <footer className="no-print border-t border-line/40 px-4 py-4 text-[10.5px] text-steel lg:px-7">
          Cipriano Tech &amp; Security · Propostas &amp; CRM ·{" "}
          <Link className="hover:text-signal" href="/diagnostico">
            diagnóstico do banco
          </Link>
        </footer>
      </main>
    </div>
  );
}

function NavList({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <nav className="space-y-0.5">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={active}
              className="nav-link"
              onClick={onNavigate}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[12px] ${
                  active
                    ? "border-signal/50 bg-signal/15 text-signal"
                    : "border-line/70 bg-navy/40 text-steel"
                }`}
              >
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate text-[12.5px] font-medium ${
                    active ? "text-white" : "text-silver"
                  }`}
                >
                  {item.label}
                </span>
                <span className="block truncate text-[10px] text-steel">{item.hint}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 rounded-xl border border-line/60 bg-abyss/60 p-3">
        <div className="label-mono text-signal">Setup comercial</div>
        <p className="mt-1.5 text-[10.5px] leading-relaxed text-steel">
          Padrão Cipriano: validade de 15 dias, follow-up em D+2 e proposta completa acima de R$
          3.000.
        </p>
        <Link className="btn btn-primary mt-2.5 w-full py-1.5 text-[11px]" href="/propostas/nova">
          Gerar proposta
        </Link>
      </div>

      <div className="mt-auto pt-6">
        <div className="border-t border-line/50 pt-4">
          <div className="text-[12px] font-semibold text-white">Gabriel Cipriano</div>
          <div className="text-[10.5px] text-steel">Diretor Técnico · CREA-SP</div>
        </div>
      </div>
    </div>
  );
}
