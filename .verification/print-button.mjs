import { chromium, request } from "@playwright/test";
const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const gen = await api.post("/api/generate", { data: { type: "completa", clientName: "QA Botões PDF", site: "Rua D, 4", validityDays: 15, artIncluded: true,
  briefing: { purpose: "projeto", cameras: 6, doors: 2, fenceMeters: 40, monitoring: false, alarm: false, intercom: false, network: true, maintenance: false, notes: "", priority: "seguranca", miscPct: 8, infraPct: 10, marginPct: 5, laborValue: 2800, valueBlock: { installments: 3, entryPct: 50 }, comodato: { enabled: false, termMonths: 36, monthlyCents: null, residualCents: 0 } }, customItems: [] } });
const { draft } = await gen.json();
const id = (await (await api.post("/api/proposals", { data: { type: "completa", status: "novo", draft } })).json()).proposal.id;
const browser = await chromium.launch();
const out = [];
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(`${baseURL}/propostas/${id}`, { waitUntil: "networkidle" });
  const dl = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
  await page.getByRole("button", { name: "Baixar PDF", exact: true }).first().click();
  const d = await dl;
  out.push(`download: ${d ? d.suggestedFilename() : "NENHUM"}`);
  const opened = context.waitForEvent("page", { timeout: 60000 }).catch(() => null);
  await page.getByRole("button", { name: "Imprimir", exact: true }).first().click();
  const tab = await opened;
  out.push(`imprimir abre aba: ${tab ? (tab.url().startsWith("blob:") ? "PDF (blob)" : tab.url()) : "NENHUMA"}`);
  const errorShown = await page.getByText("Não foi possível").count();
  out.push(`erro visível: ${errorShown}`);
} finally { await api.delete(`/api/proposals?id=${id}`); await browser.close(); }
console.log(out.join("\n"));
