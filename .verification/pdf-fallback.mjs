import { chromium, request } from "@playwright/test";
const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const gen = await api.post("/api/generate", { data: { type: "completa", clientName: "QA Fallback PDF", site: "Rua B, 2", validityDays: 15, artIncluded: true,
  briefing: { purpose: "projeto", cameras: 4, doors: 1, fenceMeters: 0, monitoring: false, alarm: false, intercom: false, network: true, maintenance: false, notes: "", priority: "seguranca", miscPct: 8, infraPct: 10, marginPct: 5, laborValue: 2800, valueBlock: { installments: 3, entryPct: 50 }, comodato: { enabled: false, termMonths: 36, monthlyCents: null, residualCents: 0 } }, customItems: [] } });
const { draft } = await gen.json();
const id = (await (await api.post("/api/proposals", { data: { type: "completa", status: "novo", draft } })).json()).proposal.id;
const browser = await chromium.launch();
const results = [];
try {
  for (const scenario of ["normal", "fontes bloqueadas"]) {
    const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
    if (scenario !== "normal") await page.route("**/fonts/**", (route) => route.abort());
    page.on("pageerror", (e) => results.push(`${scenario}: PAGEERROR ${e.message}`));
    await page.goto(`${baseURL}/propostas/${id}`, { waitUntil: "networkidle" });
    const dl = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
    await page.getByRole("button", { name: "Baixar PDF", exact: true }).first().click();
    const d = await dl;
    const err = await page.getByText("Não foi possível gerar o PDF").count();
    results.push(`${scenario}: download=${d ? d.suggestedFilename() : "NENHUM"} erro_visivel=${err}`);
    if (d) await d.saveAs(`/tmp/fallback-${scenario.replace(/\s/g, "-")}.pdf`);
    await page.context().close();
  }
} finally { await api.delete(`/api/proposals?id=${id}`); await browser.close(); }
console.log(results.join("\n"));
