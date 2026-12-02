import { chromium, request } from "@playwright/test";
const base = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL: base });
// Create a proposal directly via API to test the destination page
const gen = await api.post("/api/generate", {
  data: {
    type: "completa", clientName: "Destino Teste Nav", site: "Rua Z", validityDays: 15, artIncluded: true,
    briefing: { purpose: "projeto", cameras: 2, doors: 1, fenceMeters: 0, monitoring: false, alarm: false, intercom: false, network: true, maintenance: false, notes: "", priority: "seguranca", valueBlock: { installments: 3, entryPct: 50 }, comodato: { enabled: false, termMonths: 36, monthlyCents: null, residualCents: 0 } }, customItems: [],
  },
});
const { draft } = await gen.json();
const saved = await api.post("/api/proposals", { data: { type: "completa", status: "novo", draft } });
const { proposal } = await saved.json();
console.log("proposal id:", proposal.id);

// 1) direct GET to destination page
const res = await api.get(`/propostas/${proposal.id}`);
console.log("GET /propostas/<id> status:", res.status());

// 2) test router.push via a Link navigation in browser from /propostas
const browser = await chromium.launch();
const page = await (await browser.newContext()).newPage();
const logs = [];
page.on("pageerror", (e) => logs.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") logs.push("console.error: " + m.text()); });
await page.goto(`${base}/propostas`, { waitUntil: "domcontentloaded" });
const link = page.locator(`a[href="/propostas/${proposal.id}"]`).first();
await link.click();
await page.waitForTimeout(3000);
console.log("URL after Link click:", page.url());
console.log("logs:", logs.join("\n"));
await browser.close();
await api.delete(`/api/proposals?id=${proposal.id}`, { data: {} }).catch(()=>undefined);
