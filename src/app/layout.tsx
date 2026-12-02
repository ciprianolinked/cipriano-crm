import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cipriano Tech & Security · Propostas & CRM",
  description:
    "Timbrado oficial, três formatos de proposta, geração assistida por IA, PDF em A4 e controle de funil com lembretes de follow-up.",
  applicationName: "Cipriano CRM",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#050c18",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-abyss font-sans text-silver antialiased">{children}</body>
    </html>
  );
}
