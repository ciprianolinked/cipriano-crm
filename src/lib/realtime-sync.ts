
export type SyncTopic =
  | "catalog"
  | "clients"
  | "proposals"
  | "service-orders"
  | "contracts"
  | "delivery-terms"
  | "settings"
  | "all";

type SyncPayload = { topic: SyncTopic; at: number };

const CHANNEL_NAME = "cipriano-crm-realtime";
const EVENT_NAME = "cipriano:realtime-sync";

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  try {
    return new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

/** Dispara atualização imediata na mesma página e em todas as outras abas abertas do CRM. */
export function broadcastSync(topic: SyncTopic = "all") {
  if (typeof window === "undefined") return;
  const payload: SyncPayload = { topic, at: Date.now() };
  // Um assinante com erro nunca deve quebrar quem chamou o broadcast.
  try {
    window.dispatchEvent(new CustomEvent<SyncPayload>(EVENT_NAME, { detail: payload }));
  } catch {
    /* ignore */
  }
  const channel = getChannel();
  if (channel) {
    try {
      channel.postMessage(payload);
    } finally {
      channel.close();
    }
  }
  try {
    window.localStorage.setItem(CHANNEL_NAME, JSON.stringify(payload));
  } catch {
    // Private mode / quota: BroadcastChannel and CustomEvent already covered local sync.
  }
}

/**
 * Dispara o broadcast *depois* de uma navegação iniciar, para que o
 * `router.refresh()` disparado pelo sync não cancele o `router.push` em voo.
 */
export function broadcastAfterNavigation(topic: SyncTopic = "all", delayMs = 250) {
  setTimeout(() => broadcastSync(topic), delayMs);
}

/**
 * Trava de navegação: enquanto ativa, o `router.refresh()` do sync é ignorado.
 * No App Router um refresh em voo **cancela** o `router.push` pendente, deixando o
 * usuário parado na tela — por isso o push precisa de uma janela sem refresh.
 */
let navLockUntil = 0;

export function beginNavigation(windowMs = 3500) {
  navLockUntil = Date.now() + windowMs;
}

export function isNavigationLocked() {
  return Date.now() < navLockUntil;
}

/** Escuta atualizações em tempo real para um ou mais tópicos. */
export function subscribeSync(topics: SyncTopic[] | "all", callback: (topic: SyncTopic) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const matches = (topic: SyncTopic) =>
    topics === "all" || topic === "all" || topics.includes(topic);

  const onCustom = (event: Event) => {
    const detail = (event as CustomEvent<SyncPayload>).detail;
    if (detail && matches(detail.topic)) callback(detail.topic);
  };

  const channel = getChannel();
  const onMessage = (event: MessageEvent<SyncPayload>) => {
    if (event.data && matches(event.data.topic)) callback(event.data.topic);
  };
  if (channel) channel.addEventListener("message", onMessage);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== CHANNEL_NAME || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as SyncPayload;
      if (parsed && matches(parsed.topic)) callback(parsed.topic);
    } catch {
      // ignore malformed storage value
    }
  };

  window.addEventListener(EVENT_NAME, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT_NAME, onCustom);
    window.removeEventListener("storage", onStorage);
    if (channel) {
      channel.removeEventListener("message", onMessage);
      channel.close();
    }
  };
}

/**
 * Extrai arquivos de imagem de um evento de colar (Ctrl+V), funcionando para prints de tela,
 * imagens copiadas do navegador/WhatsApp e arquivos copiados do computador.
 */
export function extractClipboardImages(clipboard: DataTransfer | null | undefined): File[] {
  if (!clipboard) return [];
  const out: File[] = [];
  const seen = new Set<string>();

  if (clipboard.items) {
    for (const item of Array.from(clipboard.items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          const ext = (file.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "");
          const named =
            !file.name || file.name === "image.png" || file.name === "blob"
              ? new File([file], `imagem-colada-${Date.now()}.${ext}`, { type: file.type })
              : file;
          const sig = `${named.size}:${named.type}`;
          if (!seen.has(sig)) {
            seen.add(sig);
            out.push(named);
          }
        }
      }
    }
  }

  if (out.length === 0 && clipboard.files) {
    for (const file of Array.from(clipboard.files)) {
      if (file.type.startsWith("image/")) {
        const sig = `${file.size}:${file.type}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          out.push(file);
        }
      }
    }
  }

  return out;
}

/** Extrai arquivos de imagem de um evento de arrastar e soltar (Drag & Drop). */
export function extractDroppedImages(dataTransfer: DataTransfer | null | undefined): File[] {
  if (!dataTransfer) return [];
  return Array.from(dataTransfer.files ?? []).filter((file) => file.type.startsWith("image/"));
}

/**
 * Converte um arquivo de imagem (colado ou arrastado) em Data URL compacta (máx 720px)
 * para salvar direto na imagem do produto do catálogo sem precisar hospedar externamente.
 */
export async function fileToCatalogDataUrl(file: File, maxSide = 720): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Não foi possível ler esta imagem."));
      el.src = bitmapUrl;
    });
    const ratio = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 320) * ratio));
    const h = Math.max(1, Math.round((img.naturalHeight || 240) * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponível.");
    ctx.drawImage(img, 0, 0, w, h);
    // Preserva transparência em PNG/WEBP pequenos; usa WEBP/JPEG compacto para fotos maiores.
    const mime = file.type === "image/png" ? "image/png" : "image/webp";
    const dataUrl = canvas.toDataURL(mime, 0.86);
    if (dataUrl.length > 480_000) {
      return canvas.toDataURL("image/jpeg", 0.8);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
