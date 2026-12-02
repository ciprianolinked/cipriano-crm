import type { jsPDF } from "jspdf";

/** Static, licensed TTF files shared by browser documents and generated PDFs. */
export const PDF_FONT_FILES = [
  { file: "IBMPlexSans-Regular.ttf", family: "CiprianoSans", style: "normal" },
  { file: "IBMPlexSans-SemiBold.ttf", family: "CiprianoSans", style: "bold" },
  { file: "IBMPlexMono-SemiBold.ttf", family: "CiprianoMono", style: "bold" },
  { file: "SpaceGrotesk-Bold.ttf", family: "CiprianoDisplay", style: "bold" },
] as const;

const EMBEDDED = { body: "CiprianoSans", mono: "CiprianoMono", display: "CiprianoDisplay" };
const STANDARD = { body: "helvetica", mono: "courier", display: "helvetica" };

/**
 * Font names used by the renderers. They switch to the standard PDF fonts when the embedded
 * files cannot be loaded, so a download still succeeds (with simpler typography).
 */
export const PDF_FONTS: { body: string; mono: string; display: string } = { ...EMBEDDED };

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

export function registerPdfFonts(pdf: jsPDF, files: Record<string, Uint8Array>) {
  for (const font of PDF_FONT_FILES) {
    const data = files[font.file];
    if (!data || data.length < 4 || data[0] !== 0 || data[1] !== 1) {
      throw new Error(`Fonte de documento inválida: ${font.file}`);
    }
    pdf.addFileToVFS(font.file, base64(data));
    pdf.addFont(font.file, font.family, font.style);
  }
  pdf.addFont("IBMPlexMono-SemiBold.ttf", EMBEDDED.mono, "normal");
  Object.assign(PDF_FONTS, EMBEDDED);
  pdf.setFont(EMBEDDED.body, "normal");
}

export function useStandardPdfFonts(pdf: jsPDF) {
  Object.assign(PDF_FONTS, STANDARD);
  pdf.setFont(STANDARD.body, "normal");
}

let fontFiles: Promise<Record<string, Uint8Array>> | null = null;

async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { cache: "force-cache", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function loadFontFiles(): Promise<Record<string, Uint8Array>> {
  if (!fontFiles) {
    fontFiles = Promise.all(
      PDF_FONT_FILES.map(async ({ file }) => {
        const response = await fetchWithTimeout(`/fonts/${file}`, 15000);
        if (!response.ok) throw new Error(`fonte ${file} indisponível (HTTP ${response.status})`);
        return [file, new Uint8Array(await response.arrayBuffer())] as const;
      }),
    )
      .then((entries) => Object.fromEntries(entries))
      .catch((error) => {
        fontFiles = null; // allow a retry on the next download
        throw error;
      });
  }
  return fontFiles;
}

/**
 * Embeds the brand fonts in the document. If they cannot be fetched or registered, the PDF is
 * still produced with the standard fonts instead of failing.
 */
export async function loadDocumentFonts(pdf: jsPDF): Promise<{ embedded: boolean; reason?: string }> {
  try {
    registerPdfFonts(pdf, await loadFontFiles());
    return { embedded: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn("[pdf] Fontes da marca indisponíveis; usando fontes padrão.", reason);
    useStandardPdfFonts(pdf);
    return { embedded: false, reason };
  }
}
