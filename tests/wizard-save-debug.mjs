import { chromium, request } from "@playwright/test";

const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const logs = [];
page.on("console", (m) => logs.push(`console.${m.type()}: ${m.text()}`));
page.on("pageerror", (e) => logs.push(`pageerror: ${e.message}`));
page.on("requestfailed", (r) => logs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
page.on("response", (r) => {
  if (r.url().includes("/api/proposals")) logs.push(`response: ${r.status()} ${r.request().method()} ${r.url()}`);
});

try {
  await page.goto(`${baseURL}/propostas/nova`, { waitUntil: "domcontentloaded" });
  // Fill minimal client name and generate
  await page.getByPlaceholder("Nome do cliente").fill("Teste Debug Wizard");
  await page.getByRole("button", { name: "Elaborar proposta" }).click();
  await page.waitForSelector("text=Salvar e abrir no editor completo", { timeout: 25000 });
  await page.screenshot({ path: "tests/wizard-before.png" });
  await page.getByRole("button", { name: "Salvar e abrir no editor completo" }).click();
  await page.waitForTimeout(5000);
  logs.push(`URL AFTER CLICK: ${page.url()}`);
  await page.screenshot({ path: "tests/wizard-after.png" });
  const bodyText = await page.locator("body").innerText();
  logs.push(`BODY SNIPPET: ${bodyText.slice(0, 800).replace(/\n+/g, " | ")}`);
  console.log(logs.join("\n"));
} catch (e) {
  console.log("TEST ERROR:", e.message);
  console.log(logs.join("\n"));
} finally {
  await api.delete("/api/reset", { data: { confirm: "ZERAR" } }).catch(() => undefined);
  await browser.close();
}
