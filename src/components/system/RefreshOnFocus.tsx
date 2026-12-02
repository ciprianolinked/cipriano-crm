"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { isNavigationLocked, subscribeSync } from "@/lib/realtime-sync";

/**
 * Sincroniza dados renderizados no servidor sem recarregar a página:
 * reage imediatamente a eventos de mutação (na mesma aba ou em outras abas)
 * e também atualiza ao recuperar o foco da janela.
 */
export function RefreshOnFocus({ minIntervalMs = 8_000 }: { minIntervalMs?: number }) {
  const router = useRouter();
  const last = useRef(0);

  useEffect(() => {
    const trigger = (force = false) => {
      // Nunca interromper um router.push em voo: isso aborta a navegação no App Router.
      if (isNavigationLocked()) return;
      const now = Date.now();
      if (!force && now - last.current < minIntervalMs) return;
      last.current = now;
      router.refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") trigger(false);
    };
    const unsubscribe = subscribeSync("all", () => {
      if (document.visibilityState === "visible") trigger(true);
    });
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, minIntervalMs]);

  return null;
}
