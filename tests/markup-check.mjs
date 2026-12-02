import { chromium, request } from "@playwright/test";
const base = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL: base });
const proposals = (await (await api.get("/api/proposals")).json()).proposals;
const id = proposals[0].id;
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
await page.goto(`${base}/propostas/${id}`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Itens & valores" }).click();
await page.waitForTimeout(1500);
const body = await page.locator("body").innerText();
const hasMarkup = body.includes("Markup / BDI");
const hasCusto = body.includes("Custo base");
const hasCatalogBtn = body.includes("Abrir catálogo de produtos e serviços");
console.log("markup field visible:", hasMarkup, "| cost base visible:", hasCusto, "| catalog picker:", hasCatalogBtn);
if (!hasMarkup || !hasCusto) {
  console.log("SNIPPET:", body.slice(body.indexOf("Itens da proposta") - 50, body.indexOf("Itens da proposta") + 1500));
}
await browser.close();
