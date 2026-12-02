import { chromium, request } from "@playwright/test";
import assert from "node:assert/strict";
const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const gen = await api.post("/api/generate", { data: { type: "completa", clientName: "QA Novos Recursos", site: "Rua A, 1", validityDays: 15, artIncluded: true,
  briefing: { purpose: "projeto", cameras: 6, doors: 2, fenceMeters: 0, monitoring: false, alarm: false, intercom: false, network: true, maintenance: false, notes: "", priority: "seguranca", miscPct: 8, infraPct: 10, marginPct: 5, laborValue: 2800, valueBlock: { installments: 3, entryPct: 50 }, comodato: { enabled: false, termMonths: 36, monthlyCents: null, residualCents: 0 } }, customItems: [] } });
const { draft } = await gen.json();
const id = (await (await api.post("/api/proposals", { data: { type: "completa", status: "novo", draft } })).json()).proposal.id;
const browser = await chromium.launch();
const out = [];
try {
  const page = await (await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 } })).newPage();
  page.on("pageerror", (e) => out.push("PAGEERROR " + e.message));
  await page.goto(`${baseURL}/propostas/${id}`, { waitUntil: "networkidle" });
  // Upload image via API (browser picker needs a real file; API validates storage/permissions)
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==", "base64");
  const form = new FormData();
  form.set("file", new Blob([png], { type: "image/png" }), "planta.png");
  form.set("caption", "Planta de teste");
  form.set("scope", "Geral");
  const up = await api.post(`/api/proposals/${id}/images`, { multipart: form });
  assert.equal(up.status(), 201, await up.text());
  const img = (await up.json()).image;
  out.push("imagem criada: " + img.fileName);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Imagens", exact: true }).click();
  out.push("legenda no documento: " + await page.locator("#proposal-document").getByText("Planta de teste").count());
  out.push("figura no documento: " + await page.locator("#proposal-document img").count());
  // Reanalysis with stubbed AI
  await page.getByRole("button", { name: "Documento", exact: true }).click();
  await page.route(`**/api/proposals/${id}/reanalyze`, async (route) => {
    const body = route.request().postDataJSON();
    assert.ok(body.items.length > 0);
    assert.ok(body.sections.some((s) => s.id === "escopo"));
    await route.fulfill({ status: 422, json: { error: "Revisão recusada por segurança. Nenhum texto foi alterado." } });
  });
  await page.getByRole("button", { name: /Reanalisar com valores atuais/ }).click();
  out.push("reanálise recusada sem alterar: " + await page.getByText("Revisão recusada por segurança").count());
  // catalog filters
  await page.goto(`${baseURL}/catalogo`, { waitUntil: "networkidle" });
  const rowsBefore = await page.locator("tbody tr").count();
  await page.getByPlaceholder("Buscar por código, descrição, marca, tags…").fill("switch");
  const rowsAfter = await page.locator("tbody tr").count();
  out.push(`catálogo filtro: ${rowsBefore} → ${rowsAfter}`);
} finally {
  await api.delete(`/api/proposals?id=${id}`);
  await browser.close();
  console.log(out.join("\n"));
}
