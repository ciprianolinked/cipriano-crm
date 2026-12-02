import { chromium, request } from "@playwright/test";
const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const gen = await api.post("/api/generate", { data: { type: "completa", clientName: "QA Debug PDF", site: "Rua A, 1", validityDays: 15, artIncluded: true,
  briefing: { purpose: "projeto", cameras: 5, doors: 1, fenceMeters: 0, monitoring: false, alarm: false, intercom: false, network: true, maintenance: false, notes: "", priority: "seguranca", miscPct: 8, infraPct: 10, marginPct: 5, laborValue: 2800, valueBlock: { installments: 3, entryPct: 40 }, comodato: { enabled: false, termMonths: 36, monthlyCents: null, residualCents: 0 } }, customItems: [] } });
const { draft } = await gen.json();
const saved = await api.post("/api/proposals", { data: { type: "completa", status: "novo", draft } });
const id = (await saved.json()).proposal.id;
const browser = await chromium.launch();
const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("CONSOLE", m.type(), m.text()); });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message, e.stack?.split("\n").slice(0,4).join(" | ")));
page.on("requestfailed", (r) => console.log("REQFAILED", r.url(), r.failure()?.errorText));
page.on("response", (r) => { if (r.url().includes("/fonts/") || r.url().includes("logo")) console.log("RESP", r.status(), r.url()); });
try {
  await page.goto(`${baseURL}/propostas/${id}`, { waitUntil: "networkidle" });
  const dl = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
  await page.getByRole("button", { name: "Baixar PDF", exact: true }).first().click();
  const d = await dl;
  console.log("DOWNLOAD", d ? d.suggestedFilename() : "none");
  console.log("ALERT", await page.locator("text=Não foi possível gerar o PDF").count());
} finally {
  await api.delete(`/api/proposals?id=${id}`);
  await browser.close();
}
