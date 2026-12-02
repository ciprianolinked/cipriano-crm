"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent, type PointerEvent } from "react";
import { ImagePlus, LoaderCircle, Maximize2, Trash2 } from "lucide-react";
import { fetchJson } from "@/lib/api-client";
import { extractClipboardImages, extractDroppedImages } from "@/lib/realtime-sync";

export type ProposalImage = {
  id: string;
  proposalId: string;
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  caption: string;
  scope: string;
  includeInPdf: boolean;
  linkToScopeSection: boolean;
  createdAt: string;
  updatedAt: string;
};

export const IMAGE_SCOPES = [
  "Geral",
  "CFTV IP",
  "Controle de Acesso",
  "Perímetro e Alarme",
  "Rede e Infraestrutura",
  "Projeto e Serviços Técnicos",
  "Manutenção",
];

/** Free canvas for plot plans, diagrams and photos: paste, drag, resize and position on the A4 page. */
export function ProposalImages({
  proposalId,
  images,
  onChange,
  scopes,
  disableGlobalPaste = false,
}: {
  proposalId: string;
  images: ProposalImage[];
  onChange: (images: ProposalImage[]) => void;
  scopes: string[];
  disableGlobalPaste?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selectedId, setSelected] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; startX: number; startY: number; x: number; y: number } | null>(null);
  const resizeRef = useRef<{ id: string; startX: number; startY: number; width: number; height: number } | null>(null);
  const listRef = useRef(images);
  listRef.current = images;

  const selected = images.find((image) => image.id === selectedId) ?? null;

  const refresh = useCallback(async () => {
    const data = await fetchJson<{ images: ProposalImage[] }>(`/api/proposals/${proposalId}/images`);
    onChange(data.images ?? []);
  }, [proposalId, onChange]);

  useEffect(() => {
    void refresh().catch(() => undefined);
  }, [refresh]);

  async function uploadFiles(files: File[]) {
    const valid = files.filter((file) => file.type.startsWith("image/"));
    if (!valid.length) return;
    setBusy(true);
    setError("");
    for (const file of valid) {
      const form = new FormData();
      form.append("file", file);
      form.append("fileName", file.name);
      form.append("caption", file.name.replace(/\.[^.]+$/, ""));
      form.append("scope", "Geral");
      form.append("includeInPdf", "true");
      try {
        const data = await fetchJson<{ image: ProposalImage }>(`/api/proposals/${proposalId}/images`, {
          method: "POST",
          body: form,
        });
        onChange([...listRef.current, data.image]);
        setSelected(data.image.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível inserir a imagem.");
      }
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  useEffect(() => {
    if (disableGlobalPaste) return;
    const onPaste = (event: ClipboardEvent) => {
      const files = extractClipboardImages(event.clipboardData);
      if (files.length) {
        event.preventDefault();
        void uploadFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposalId, disableGlobalPaste]);

  function onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    setDropActive(false);
    const files = extractDroppedImages(event.dataTransfer);
    if (files.length) void uploadFiles(files);
  }

  async function commit(image: ProposalImage, patch: Partial<ProposalImage>) {
    const optimistic = { ...image, ...patch };
    onChange(listRef.current.map((item) => (item.id === image.id ? optimistic : item)));
    try {
      const data = await fetchJson<{ image: ProposalImage }>(`/api/proposals/${proposalId}/images/${image.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      onChange(listRef.current.map((item) => (item.id === image.id ? data.image : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar a posição da imagem.");
      onChange(listRef.current.map((item) => (item.id === image.id ? image : item)));
    }
  }

  function onPointerDown(event: PointerEvent, image: ProposalImage, mode: "move" | "resize") {
    event.stopPropagation();
    setSelected(image.id);
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    if (mode === "move") dragRef.current = { id: image.id, startX: event.clientX, startY: event.clientY, x: image.x, y: image.y };
    else resizeRef.current = { id: image.id, startX: event.clientX, startY: event.clientY, width: image.width, height: image.height };
  }

  function onPointerMove(event: PointerEvent) {
    const drag = dragRef.current;
    if (drag) {
      const rect = canvasRef.current?.getBoundingClientRect();
      const scale = rect ? 794 / rect.width : 1;
      const x = Math.max(0, Math.min(720, Math.round(drag.x + (event.clientX - drag.startX) * scale)));
      const y = Math.max(0, Math.min(1040, Math.round(drag.y + (event.clientY - drag.startY) * scale)));
      onChange(listRef.current.map((item) => (item.id === drag.id ? { ...item, x, y } : item)));
      return;
    }
    const resize = resizeRef.current;
    if (resize) {
      const rect = canvasRef.current?.getBoundingClientRect();
      const scale = rect ? 794 / rect.width : 1;
      const width = Math.max(60, Math.min(760, Math.round(resize.width + (event.clientX - resize.startX) * scale)));
      const height = Math.max(40, Math.min(900, Math.round(resize.height + (event.clientY - resize.startY) * scale)));
      onChange(listRef.current.map((item) => (item.id === resize.id ? { ...item, width, height } : item)));
    }
  }

  function onPointerUp() {
    const drag = dragRef.current;
    const resize = resizeRef.current;
    dragRef.current = null;
    resizeRef.current = null;
    if (drag) {
      const image = listRef.current.find((item) => item.id === drag.id);
      if (image) void commit(image, { x: image.x, y: image.y });
    }
    if (resize) {
      const image = listRef.current.find((item) => item.id === resize.id);
      if (image) void commit(image, { width: image.width, height: image.height });
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remover esta imagem da proposta?")) return;
    try {
      await fetchJson(`/api/proposals/${proposalId}/images/${id}`, { method: "DELETE" });
      onChange(listRef.current.filter((item) => item.id !== id));
      if (selectedId === id) setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível remover a imagem.");
    }
  }

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="label-mono text-signal">Mapas, plantas e imagens</div>
          <p className="mt-1 text-[10.5px] leading-relaxed text-steel">
            Cole (<b className="text-silver">Ctrl+V</b>) ou arraste imagens em qualquer campo da proposta, ou posicione livremente aqui.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className="btn px-2 py-1 text-[10.5px]" onClick={() => setShowGrid((value) => !value)}>
            {showGrid ? "Ocultar grade" : "Mostrar grade"}
          </button>
          <button type="button" className="btn btn-primary px-2 py-1 text-[10.5px]" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? <LoaderCircle size={12} className="animate-spin" /> : <ImagePlus size={12} />} Inserir imagem
          </button>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void uploadFiles(Array.from(e.target.files));
        }}
      />

      {error ? <p role="alert" className="rounded-lg border border-alarm/35 bg-alarm/5 p-2 text-[11px] text-alarm">{error}</p> : null}

      <div
        ref={canvasRef}
        onDragOver={(event) => {
          event.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={onDrop}
        onPointerDown={() => setSelected(null)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className={`relative mx-auto h-[520px] w-full max-w-[794px] overflow-hidden rounded border-2 bg-white transition ${
          dropActive ? "border-signal ring-2 ring-signal/40" : "border-line/60"
        } ${showGrid ? "image-grid" : ""}`}
      >
        <div className="pointer-events-none absolute left-2 top-2 z-10 rounded bg-navy/85 px-2 py-1 font-mono text-[9px] text-silver">
          Folha A4 · arraste para mover · alça inferior direita aumenta/diminui
        </div>
        {images.map((image, index) => (
          <div
            key={image.id}
            className={`group absolute cursor-move ${selectedId === image.id ? "ring-2 ring-signal" : "hover:ring-1 hover:ring-signal/60"}`}
            style={{
              left: `${(image.x / 794) * 100}%`,
              top: `${(image.y / 1123) * 100}%`,
              width: `${(image.width / 794) * 100}%`,
              height: `${(image.height / 1123) * 100}%`,
              opacity: image.opacity / 100,
              transform: `rotate(${image.rotation}deg)`,
              zIndex: image.zIndex + index,
            }}
            onPointerDown={(event) => onPointerDown(event, image, "move")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={image.caption || image.fileName} draggable={false} className="h-full w-full select-none object-contain" />
            <span
              className="absolute bottom-0 right-0 flex h-5 w-5 cursor-nwse-resize items-center justify-center rounded-tl bg-signal text-abyss shadow"
              onPointerDown={(event) => onPointerDown(event, image, "resize")}
              title="Arraste para aumentar ou diminuir"
            >
              <Maximize2 size={11} />
            </span>
          </div>
        ))}
        {images.length === 0 ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-[12px] text-slate-500">
            Cole (Ctrl+V) ou arraste uma imagem para começar
          </div>
        ) : null}
      </div>

      {selected ? (
        <div className="rounded-xl border border-signal/35 bg-signal/5 p-3">
          <div className="label-mono text-signal">Imagem selecionada · {selected.fileName}</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Legenda">
              <input
                className="field text-[11px]"
                value={selected.caption}
                onChange={(e) => onChange(listRef.current.map((i) => (i.id === selected.id ? { ...i, caption: e.target.value } : i)))}
                onBlur={(e) => void commit(selected, { caption: e.target.value })}
              />
            </Field>
            <Field label="Escopo / bloco">
              <select className="field text-[11px]" value={selected.scope} onChange={(e) => void commit(selected, { scope: e.target.value })}>
                {Array.from(new Set([...IMAGE_SCOPES, ...scopes])).map((scope) => (
                  <option key={scope}>{scope}</option>
                ))}
              </select>
            </Field>
            <Field label={`Tamanho (${Math.round((selected.width / 794) * 100)}%)`}>
              <input
                type="range"
                min={80}
                max={760}
                className="w-full"
                value={selected.width}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  const ratio = selected.height / Math.max(1, selected.width);
                  onChange(listRef.current.map((i) => (i.id === selected.id ? { ...i, width: w, height: Math.round(w * ratio) } : i)));
                }}
                onPointerUp={() => void commit(selected, { width: selected.width, height: selected.height })}
              />
            </Field>
            <Field label={`Rotação (${selected.rotation}°)`}>
              <input
                type="number"
                min={-180}
                max={180}
                step={5}
                className="field text-[11px]"
                value={selected.rotation}
                onChange={(e) => void commit(selected, { rotation: Number(e.target.value) })}
              />
            </Field>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-silver">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={selected.includeInPdf} onChange={(e) => void commit(selected, { includeInPdf: e.target.checked })} />
              Incluir no PDF / impressão
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={selected.linkToScopeSection}
                onChange={(e) => void commit(selected, { linkToScopeSection: e.target.checked })}
              />
              Exibir dentro do bloco “{selected.scope}”
            </label>
            <button type="button" className="ml-auto flex items-center gap-1 text-alarm hover:underline" onClick={() => void remove(selected.id)}>
              <Trash2 size={12} /> Remover imagem
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label-mono mb-1 block">{label}</span>
      {children}
    </label>
  );
}
