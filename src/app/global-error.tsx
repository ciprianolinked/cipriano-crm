"use client";

import { useEffect } from "react";
import { LogoMark } from "@/components/Logo";

export default function GlobalError({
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
    <html lang="pt-BR">
      <body style={{ margin: 0, background: "#050c18", color: "#c6d2e0" }}>
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 520,
              padding: 24,
              borderRadius: 14,
              textAlign: "center",
              border: "1px solid #1b3a5ebf",
              background: "linear-gradient(#0d2039d1,#050c18e6)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "center" }}>
              <LogoMark width={150} height={38} />
            </div>
            <div
              style={{
                marginTop: 20,
                fontFamily: "'IBM Plex Mono',monospace",
                fontSize: 10,
                letterSpacing: "0.24em",
                textTransform: "uppercase",
                color: "#ff3b5c",
              }}
            >
              Falha ao carregar
            </div>
            <h1
              style={{
                margin: "8px 0 0",
                fontFamily: "'Space Grotesk',sans-serif",
                fontSize: 20,
                color: "#fff",
              }}
            >
              Esta tela não pôde ser carregada
            </h1>
            <p style={{ marginTop: 8, fontSize: 12, lineHeight: 1.6, color: "#7d93ad" }}>
              Ocorreu um erro no servidor. Verifique a conexão com o PostgreSQL na página de
              diagnóstico.
            </p>
            <div style={{ marginTop: 20, display: "flex", gap: 8, justifyContent: "center" }}>
              <button
                type="button"
                onClick={reset}
                style={{
                  cursor: "pointer",
                  padding: "9px 14px",
                  borderRadius: 9,
                  border: 0,
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: "#04121f",
                  background: "linear-gradient(135deg,#00e5ff,#2f80ff)",
                }}
              >
                Tentar novamente
              </button>
              <a
                href="/"
                style={{
                  padding: "9px 14px",
                  borderRadius: 9,
                  fontSize: 12.5,
                  textDecoration: "none",
                  color: "#e4eaf2",
                  border: "1px solid #1b3a5ee6",
                  background: "#0d2039b3",
                }}
              >
                Voltar ao painel
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
