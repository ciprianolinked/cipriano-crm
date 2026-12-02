import { chromium, request } from "@playwright/test";
const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const gen = await api.post("/api/generate", { data: { type: "completa", clientName: "EDIFICIO ALTA VISTA", site: "AVENIDA SHISHINA HIFUMI, 3110", validityDays: 15, artIncluded: true,
  briefing: { purpose: "projeto", cameras: 8, doors: 2, fenceMeters: 60, monitoring: false, alarm: false, intercom: false, network: true, maintenance: false, notes: "", priority: "seguranca", miscPct: 8, infraPct: 10, marginPct: 5, laborValue: 2800, valueBlock: { installments: 3, entryPct: 50 }, comodato: { enabled: false, termMonths: 36, monthlyCents: null, residualCents: 0 } },
  customItems: [{ id: "c1", kind: "equipamento", desc: "Roteador ✓ Wi-Fi “6” – 🔒 AX3000", spec: "Antena 4× • 2,4 GHz ▸ 5 GHz", unit: "un", qty: 3, price: 1290.5, scope: "Rede" }] } });
const { draft } = await gen.json();
draft.items.push({ id: "z1", kind: "servico", desc: "Treinamento ≈ 4 h", spec: "≥ 8 usuários · ± ok", unit: "turma", qty: 1, price: 850, scope: "Serviços" });
const saved = await api.post("/api/proposals", { data: { type: "completa", status: "novo", draft } });
const id = (await saved.json()).proposal.id;
const browser = await chromium.launch();
const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 300)); });
try {
  await page.goto(`${baseURL}/propostas/${id}`, { waitUntil: "networkidle" });
  const dl = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
  await page.getByRole("button", { name: "Baixar PDF", exact: true }).first().click();
  const d = await dl;
  console.log("DOWNLOAD", d ? d.suggestedFilename() : "NONE");
  console.log("ERROR_TEXT", await page.getByText("Não foi possível gerar o PDF").count());
} finally { await api.delete(`/api/proposals?id=${id}`); await browser.close(); }
