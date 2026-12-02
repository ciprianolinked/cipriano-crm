"use client";

import React from "react";
import { BrandLogo } from "./BrandLogo";

export interface LetterheadSettings {
  companyName: string;
  legalName: string;
  tagline: string;
  director: string;
  role: string;
  phone: string;
  landline: string;
  email: string;
  site: string;
  address: string;
  cnpj: string;
  crea: string;
  hours: string;
}

interface LetterheadDocProps {
  settings: LetterheadSettings;
  docLabel: string;
  docNumber: string;
  metaLines: string[];
  children: React.ReactNode;
}

export function LetterheadDoc({
  settings,
  docLabel,
  docNumber,
  metaLines,
  children,
}: LetterheadDocProps) {
  return (
    <div className="print-area">
      <div className="cip-doc mx-auto overflow-hidden rounded-xl bg-white text-[#111827] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]">
        {/* Official Navy Letterhead Header */}
        <header className="bg-[#04121F] px-7 py-6 text-white">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <BrandLogo markOnly width={46} height={51} />
              <div>
                <div className="font-display text-lg font-bold tracking-wide text-white">
                  {settings.companyName.toUpperCase()}
                </div>
                <div className="text-[11px] text-[#9fb2c7]">{settings.tagline}</div>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#00E5FF]">
                {docLabel}
              </div>
              <div className="font-mono text-lg font-bold tracking-tight text-white">
                {docNumber}
              </div>
              <div className="mt-1 space-y-0.5 font-mono text-[10px] text-[#9fb2c7]">
                {metaLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>
          </div>
        </header>

        {/* Cyan Technical Rule */}
        <div className="h-[3px] w-full bg-gradient-to-r from-[#00E5FF] via-[#2F80FF] to-[#0A192F]" />

        {/* Document Body */}
        <div className="cip-body px-7 py-6 text-[12.5px] leading-relaxed text-[#111827]">
          {children}
        </div>

        {/* Official Footer */}
        <footer className="cip-foot border-t border-slate-200 bg-slate-50 px-7 py-3 text-[10px] text-slate-600">
          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
            <div>
              <span className="font-semibold text-slate-800">{settings.legalName}</span> · CNPJ{" "}
              {settings.cnpj} · {settings.crea}
            </div>
            <div className="font-mono text-[9.5px] text-slate-700">
              {settings.phone} · {settings.email} · {settings.site}
            </div>
          </div>
          <div className="mt-0.5 text-[9.5px] text-slate-500">{settings.address}</div>
        </footer>
      </div>
    </div>
  );
}
