import assert from "node:assert/strict";
import { chromium, request, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const original = (await (await api.get("/api/ai/settings")).json()).status;
if (original.keyConfigured || original.adminProtected) {
  throw new Error("Teste de UI interrompido para preservar configuração existente ou senha administrativa.");
}
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const key = "test-only-gemini-credential-" + "x".repeat(24);
try {
  await page.goto(`${baseURL}/configuracoes`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Conecte o Gemini ao seu CRM" })).toBeVisible();
  const input = page.getByLabel("Chave da API Gemini");
  await expect(input).toHaveAttribute("type", "password");
  await input.fill(key);
  await page.route("**/api/ai/settings/test", async (route) => {
    const data = route.request().postDataJSON();
    assert.equal(data.apiKey, key);
    assert.ok(data.models.length >= 2);
    await route.fulfill({ status: 200, json: { ok: true, model: data.models[1], attempts: data.models.slice(0, 2), testedSavedKey: false, message: "Conexão simulada. A chave testada ainda não foi salva." } });
  });
  await page.getByRole("button", { name: "Testar conexão" }).click();
  await expect(page.getByRole("status").filter({ hasText: "ainda não foi salva" })).toBeVisible();
  assert.equal((await (await api.get("/api/ai/settings")).json()).status.keyConfigured, false);
  await page.getByRole("button", { name: "Subir Gemini 3.5 Flash-Lite" }).click();
  await page.getByLabel("Usar Gemini 3.6 Flash", { exact: true }).uncheck();
  await page.getByLabel("Aceitar aviso de privacidade e custos").check();
  const saved = page.waitForResponse((response) => response.url().endsWith("/api/ai/settings") && response.request().method() === "PATCH");
  await page.getByRole("button", { name: "Salvar configuração" }).click();
  const response = await saved;
  assert.equal(response.status(), 200, await response.text());
  assert.ok(!(await response.text()).includes(key));
  await expect(input).toHaveValue("");
  await expect(page.getByText("Gemini configurado", { exact: true })).toBeVisible();
  const persisted = (await (await api.get("/api/ai/settings")).json()).status;
  assert.equal(persisted.available, true);
  assert.equal(persisted.keySource, "saved");
  assert.equal(persisted.models[0], "gemini-3.5-flash-lite");
  assert.ok(!persisted.models.includes("gemini-3.6-flash"));
  assert.ok(!(await (await api.get("/api/settings")).text()).includes(key));
  mkdirSync(".verification", { recursive: true });
  await page.locator("#inteligencia-artificial").screenshot({ path: ".verification/gemini-settings.png", style: "header.no-print { visibility: hidden !important; }" });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remover chave salva" }).click();
  await expect(page.getByText("Chave salva removida", { exact: false })).toBeVisible();
  assert.equal((await (await api.get("/api/ai/settings")).json()).status.keyConfigured, false);
  assert.deepEqual(errors, []);
  console.log("Browser OK: campo mascarado, teste sem salvar, modelos reordenados, gravação criptografada e remoção.");
} finally {
  // This test only runs when no prior key existed. Restore the previously selected models.
  await api.delete("/api/ai/settings").catch(() => undefined);
  await api.patch("/api/ai/settings", { data: { enabled: original.enabled, models: original.models, acknowledge: true } }).catch(() => undefined);
  await context.close(); await browser.close(); await api.dispose();
}
