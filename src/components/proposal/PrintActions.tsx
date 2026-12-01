"use client";

import { useState } from "react";
import { FileDown, Printer } from "lucide-react";
import type { PdfProposalData, PdfSettings } from "@/lib/pdf-documents";

export function PrintActions({ filename, doc, settings }: { filename: string; doc: PdfProposalData; settings: PdfSettings }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Mesmo PDF do download, aberto em outra aba para impressão — o layout é idêntico. */
  async function printPdf() {
    const win = window.open("", "_blank");
    setBusy(true);
    setError("");
    try {
      const [{ jsPDF }, pdfKit] = await Promise.all([import("jspdf"), import("@/lib/pdf-documents")]);
      const logo = await pdfKit.loadBrandLogo();
      const images = doc.images ?? [];
      const withData = await Promise.all(
        images.map(async (image) => {
          try {
            const res = await fetch(image.url, { cache: "force-cache" });
            if (!res.ok) return image;
            const blob = await res.blob();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            return { ...image, dataUrl };
          } catch {
            return image;
          }
        }),
      );
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
      await pdfKit.loadDocumentFonts(pdf);
      pdfKit.renderProposalPdf(pdf, { ...doc, images: withData }, settings, logo);
      const url = String(pdf.output("bloburl"));
      if (win) win.location.href = url;
      else window.location.href = url;
    } catch (err) {
      win?.close();
      console.error("[pdf]", err);
      setError(`Não foi possível preparar a impressão (${err instanceof Error ? err.message : "erro desconhecido"}). Tente novamente ou use Baixar PDF.`);
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const [{ jsPDF }, pdfKit] = await Promise.all([import("jspdf"), import("@/lib/pdf-documents")]);
      const logo = await pdfKit.loadBrandLogo();
      const images = doc.images ?? [];
      const withData = await Promise.all(
        images.map(async (image) => {
          try {
            const res = await fetch(image.url, { cache: "force-cache" });
            if (!res.ok) return image;
            const blob = await res.blob();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            return { ...image, dataUrl };
          } catch {
            return image;
          }
        }),
      );
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
      await pdfKit.loadDocumentFonts(pdf);
      pdfKit.renderProposalPdf(pdf, { ...doc, images: withData }, settings, logo);
      pdf.save(`${filename}.pdf`);
    } catch (err) {
      console.error("[pdf]", err);
      setError(`Não foi possível gerar o PDF (${err instanceof Error ? err.message : "erro desconhecido"}). Tente novamente ou use a impressão do navegador.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={download} disabled={busy} className="btn btn-primary no-print">
        <FileDown size={14} />
        {busy ? "Gerando PDF A4…" : "Baixar PDF"}
      </button>
      <button type="button" onClick={printPdf} className="btn no-print">
        <Printer size={14} />
        Imprimir
      </button>
      {error ? <p role="alert" className="w-full text-[11px] text-alarm">{error}</p> : null}
    </div>
  );
}
