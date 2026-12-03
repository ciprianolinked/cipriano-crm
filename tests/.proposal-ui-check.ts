import "dotenv/config";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { catalogItems, proposals, type ProposalItem } from "../src/db/schema";
import { calcSalePriceFromCost } from "../src/lib/format";

const { chromium } = require(process.env.PLAYWRIGHT_ENTRY as string);
const origin = "http://127.0.0.1:3000";

async function main() {
  const fixtureId = `verificacao-interface-${randomUUID()}`;
  const catalog = await db.select().from(catalogItems).limit(6);
  assert.ok(catalog.length >= 6, "Catálogo com itens para a verificação");
  const makeItem = (index: number, id: string, scope: string, qty: number): ProposalItem => {
    const c = catalog[index];
    const cost = (c.supplierPriceCents || c.priceCents) / 100;
    return {
      id,
      catalogId: c.id,
      kind: "equipamento",
      scope,
      desc: c.description,
      spec: c.spec || "",
      unit: c.unit || "un",
      qty,
      cost,
      price: calcSalePriceFromCost(cost, 30, 0),
      markupPct: null,
      bdiPct: null,
      imageUrl: c.imageUrl,
      showImage: true,
    };
  };
  const a = makeItem(0, "verificar-a", "CFTV IP", 2);
  const b = makeItem(1, "verificar-b", "CFTV IP", 3);
  const c = makeItem(2, "verificar-c", "CFTV IP", 4);
  const d = makeItem(3, "verificar-d", "Rede e Infraestrutura", 1);
  await db.insert(proposals).values({
    id: fixtureId,
    number: `TESTE-UI-${Date.now()}`,
    clientName: "VERIFICAÇÃO TEMPORÁRIA",
    type: "completa",
    items: [a, b, c, d],
    sections: [{ id: "itens", kind: "items", title: "Lista de Equipamentos e Serviços", body: "Itens da proposta", enabled: true }],
    markupPct: 30,
    bdiPct: 0,
    totalCents: 0,
    subtotalCents: 0,
  });

  let browser: any;
  try {
    browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
    const page = await browser.newPage({ viewport: { width: 1450, height: 1800 } });
    const errors: string[] = [];
    page.on("pageerror", (error: Error) => errors.push(error.message));
    await page.goto(`${origin}/propostas/${fixtureId}`, { waitUntil: "networkidle" });
    await page.locator('[data-item-id="verificar-a"]').waitFor();
    const rows = page.locator('[data-testid="proposal-item-row"]');
    assert.equal(await rows.count(), 4, "Quatro linhas visíveis");

    async function drag(sourceId: string, targetId: string) {
      const source = page.locator(`[data-item-id="${sourceId}"] button[title^="Arraste"]`);
      const target = page.locator(`[data-item-id="${targetId}"]`);
      await source.scrollIntoViewIfNeeded();
      const sourceBox = await source.boundingBox();
      const targetBox = await target.boundingBox();
      assert.ok(sourceBox && targetBox, "Origem e destino visíveis");
      const x = sourceBox.x + sourceBox.width / 2;
      const y = sourceBox.y + sourceBox.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + 12, { steps: 4 });
      await page.mouse.move(targetBox.x + 20, targetBox.y + targetBox.height * 0.8, { steps: 18 });
      await page.mouse.up();
      await page.waitForTimeout(500);
    }
    const rowIds = async () => rows.evaluateAll((elements: Element[]) =>
      elements.map((element) => element.getAttribute("data-item-id"))
    );

    await drag("verificar-a", "verificar-c");
    assert.deepEqual(await rowIds(), ["verificar-b", "verificar-c", "verificar-a", "verificar-d"], "Arraste reordena livremente no segmento");
    await drag("verificar-a", "verificar-d");
    assert.deepEqual(await rowIds(), ["verificar-b", "verificar-c", "verificar-d", "verificar-a"], "Arraste atravessa segmentos");
    console.log("OK arraste entre produtos e segmentos");

    await page.locator('[data-item-id="verificar-b"]').getByRole("button", { name: `Duplicar ${b.desc}` }).click();
    assert.equal(await rows.count(), 5, "Duplicar gera nova linha");
    assert.notEqual((await rowIds())[1], "verificar-b", "Linha duplicada tem identificador independente");
    console.log("OK duplicação independente");

    await page.locator('[data-item-id="verificar-b"]').getByRole("button", { name: `Substituir ${b.desc} por um produto do catálogo` }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel("Buscar produto no catálogo").fill(catalog[4].code);
    await dialog.getByRole("button", { name: `Substituir ${catalog[4].description}`, exact: true }).click();
    await page.locator('[data-item-id="verificar-b"]').getByText(catalog[4].description, { exact: true }).waitFor();
    assert.equal(await page.locator('[data-item-id="verificar-b"] input[type="number"]').first().inputValue(), "3", "Substituição preserva quantidade");
    assert.equal((await rowIds())[0], "verificar-b", "Substituição preserva posição");
    console.log("OK substituição preserva posição e quantidade");

    await page.getByRole("button", { name: "Adicionar produto ao segmento Rede e Infraestrutura" }).click();
    dialog = page.getByRole("dialog");
    assert.equal(await dialog.locator("#catalog-destination").inputValue(), "Rede e Infraestrutura");
    await dialog.getByLabel("Buscar produto no catálogo").fill(catalog[0].code);
    await dialog.getByLabel(`Quantidade para ${catalog[0].description}`).fill("2");
    await dialog.getByRole("button", { name: `Incluir ${catalog[0].description}`, exact: true }).click();
    await dialog.locator("#catalog-destination").selectOption("CFTV IP");
    await dialog.getByRole("button", { name: `Incluir ${catalog[0].description}`, exact: true }).click();
    await dialog.getByRole("button", { name: "Fechar catálogo" }).click();
    assert.equal(await rows.count(), 7, "Mesmo produto incluído duas vezes sem mesclar");
    console.log("OK mesmo produto em dois segmentos");

    const responsePromise = page.waitForResponse((response: any) => response.url().endsWith(`/api/proposals/${fixtureId}`) && response.request().method() === "PUT");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    const saveResponse = await responsePromise;
    assert.equal(saveResponse.status(), 200, "Proposta salva pela API");
    const saved = await saveResponse.json();
    const sameCatalog = saved.proposal.items.filter((it: ProposalItem) => it.catalogId === catalog[0].id);
    assert.equal(sameCatalog.length, 3, "Três linhas independentes do mesmo catálogo");
    assert.deepEqual(new Set(sameCatalog.map((it: ProposalItem) => it.scope)), new Set(["CFTV IP", "Rede e Infraestrutura"]));
    const replaced = saved.proposal.items.find((it: ProposalItem) => it.id === "verificar-b");
    assert.equal(replaced.catalogId, catalog[4].id);
    assert.equal(replaced.qty, 3);
    assert.equal(saved.proposal.items.find((it: ProposalItem) => it.id === "verificar-a").scope, "Rede e Infraestrutura");
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-item-id="verificar-b"]').waitFor();
    assert.equal(await rows.count(), 7, "Linhas permanecem após recarregar");
    console.log("OK salvamento e recarregamento da proposta");

    const beforeKeyboard = await rowIds();
    const keyboardHandle = page.locator(`[data-item-id="${beforeKeyboard[0]}"] button[title^="Arraste"]`);
    await keyboardHandle.scrollIntoViewIfNeeded();
    await keyboardHandle.focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(200);
    console.log("keyboard selected", await keyboardHandle.getAttribute("aria-pressed"));
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(200);
    console.log("keyboard live", await page.locator('[aria-live="assertive"]').allTextContents());
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    const afterKeyboard = await rowIds();
    console.log("keyboard before", beforeKeyboard, "after", afterKeyboard);
    assert.notDeepEqual(afterKeyboard, beforeKeyboard, "Teclado consegue mover produtos");
    console.log("OK movimentação pelo teclado");

    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    });
    const mobilePage = await mobile.newPage();
    await mobilePage.goto(`${origin}/propostas/${fixtureId}`, { waitUntil: "networkidle" });
    await mobilePage.locator('[data-item-id="verificar-b"]').waitFor();
    const mobileRows = mobilePage.locator('[data-testid="proposal-item-row"]');
    const mobileBefore = await mobileRows.evaluateAll((elements: Element[]) => elements.map((element) => element.getAttribute("data-item-id")));
    const mobileHandle = mobilePage.locator(`[data-item-id="${mobileBefore[0]}"] button[title^="Arraste"]`);
    const mobileTarget = mobilePage.locator(`[data-item-id="${mobileBefore[1]}"]`);
    await mobileHandle.scrollIntoViewIfNeeded();
    const mobileSourceBox = await mobileHandle.boundingBox();
    const mobileTargetBox = await mobileTarget.boundingBox();
    assert.ok(mobileSourceBox && mobileTargetBox, "Itens acessíveis no celular");
    const touch = await mobile.newCDPSession(mobilePage);
    const touchX = mobileSourceBox.x + mobileSourceBox.width / 2;
    const touchY = mobileSourceBox.y + mobileSourceBox.height / 2;
    const targetY = mobileTargetBox.y + mobileTargetBox.height * 0.8;
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: touchX, y: touchY, id: 1 }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: touchX, y: touchY + 12, id: 1 }] });
    for (let step = 1; step <= 12; step++) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: touchX, y: touchY + 12 + (targetY - touchY - 12) * step / 12, id: 1 }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await mobilePage.waitForTimeout(500);
    const mobileAfter = await mobileRows.evaluateAll((elements: Element[]) => elements.map((element) => element.getAttribute("data-item-id")));
    assert.notDeepEqual(mobileAfter, mobileBefore, "Toque consegue mover produtos no celular");
    await mobile.close();
    console.log("OK movimentação por toque no celular");

    await page.goto(`${origin}/propostas/nova`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Abrir catálogo", exact: true }).click();
    await page.locator("#new-proposal-catalog-scope").selectOption("CFTV IP");
    await page.getByPlaceholder("Buscar código, nome ou marca...").fill(catalog[0].code);
    await page.getByLabel(`Quantidade para ${catalog[0].description}`).fill("2");
    await page.getByRole("button", { name: `Incluir ${catalog[0].description}`, exact: true }).click();
    await page.locator("#new-proposal-catalog-scope").selectOption("Rede e Infraestrutura");
    await page.getByRole("button", { name: `Incluir ${catalog[0].description}`, exact: true }).click();
    await page.getByRole("button", { name: "Concluir seleção" }).click();
    const matchingInputs = page.locator(`input[value="${catalog[0].description.replace(/"/g, '\\"')}"]`);
    assert.equal(await matchingInputs.count(), 2, "Nova proposta mantém produtos repetidos em linhas distintas");
    assert.deepEqual(errors, [], "Sem erros no navegador");
    console.log("OK inclusão repetida na nova proposta");
  } finally {
    if (browser) await browser.close();
    await db.delete(proposals).where(eq(proposals.id, fixtureId));
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
