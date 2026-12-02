import { chromium, request } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, DOMMatrix, Path2D, ImageData } from "@napi-rs/canvas";
Object.assign(globalThis, { DOMMatrix, Path2D, ImageData });
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const gen = await api.post("/api/generate", { data: { type: "completa", clientName: "QA Impressão", site: "Rua C, 3", validityDays: 15, artIncluded: true,
  briefing: { purpose: "projeto", cameras: 6, doors: 2, fenceMeters: 40, monitoring: false, alarm: false, intercom: false, network: true, maintenance: false, notes: "", priority: "seguranca", miscPct: 8, infraPct: 10, marginPct: 5, laborValue: 2800, valueBlock: { installments: 3, entryPct: 50 }, comodato: { enabled: false, termMonths: 36, monthlyCents: null, residualCents: 0 } }, customItems: [] } });
const { draft } = await gen.json();
const id = (await (await api.post("/api/proposals", { data: { type: "completa", status: "novo", draft } })).json()).proposal.id;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${baseURL}/propostas/${id}`, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  writeFileSync("/tmp/print-check.pdf", pdf);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
  console.log("paginas_impressas", doc.numPages);
  const p = await doc.getPage(1);
  const vp = p.getViewport({ scale: 1.2 });
  const canvas = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
  await p.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
  writeFileSync(".verification/print-page1.png", canvas.toBuffer("image/png"));
} finally { await api.delete(`/api/proposals?id=${id}`); await browser.close(); }
