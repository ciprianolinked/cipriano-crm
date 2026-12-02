"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchJson } from "@/lib/api-client";
import { subscribeSync, type SyncTopic } from "@/lib/realtime-sync";

function inferTopics(url: string): SyncTopic[] {
  if (url.includes("/api/catalog")) return ["catalog"];
  if (url.includes("/api/clients")) return ["clients"];
  if (url.includes("/api/proposals")) return ["proposals"];
  if (url.includes("/api/service-orders")) return ["service-orders"];
  return ["all"];
}

/**
 * Mantém uma lista (clientes, catálogo, propostas) sincronizada em tempo real.
 * Atualiza imediatamente ao receber broadcast de mutação, ao voltar para a aba e periodicamente.
 */
export function useLiveList<T>(url: string, pick: (json: unknown) => T[], initial: T[]) {
  const [items, setItems] = useState<T[]>(initial);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [failed, setFailed] = useState(false);
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const inFlight = useRef(false);
  const queued = useRef(false);

  useEffect(() => {
    setItems(initial);
  }, [initial]);

  const refresh = useCallback(async () => {
    if (inFlight.current) {
      queued.current = true;
      return;
    }
    inFlight.current = true;
    setRefreshing(true);
    try {
      const data = await fetchJson<unknown>(url);
      setItems(pickRef.current(data));
      setUpdatedAt(new Date());
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setRefreshing(false);
      if (queued.current) {
        queued.current = false;
        void refresh();
      }
    }
  }, [url]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const unsubscribe = subscribeSync(inferTopics(url), () => {
      void refresh();
    });
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(onVisible, 30_000);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [refresh, url]);

  return { items, setItems, refresh, refreshing, updatedAt, failed };
}
