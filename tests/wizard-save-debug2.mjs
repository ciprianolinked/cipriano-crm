import { chromium, request } from "@playwright/test";

const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const logs = [];
page.on("console", (m) => logs.push(`console.${m.type()}: ${m.text()}`));
page.on("pageerror", (e) => logs.push(`pageerror: ${e.message}\n${e.stack}`));

try {
  await page.goto(`${baseURL}/propostas/nova`, { waitUntil: "domcontentloaded" });
  await page.getByPlaceholder("Nome do cliente").fill("Teste Debug Wizard 2");
  await page.getByRole("button", { name: "Elaborar proposta" }).click();
  await page.waitForSelector("text=Salvar e abrir no editor completo", { timeout: 25000 });

  // Instrument: capture fetchJson response body for /api/proposals by patching fetch
  await page.evaluate(() => {
    window.__posts = [];
    const origFetch = window.fetch;
    window.fetch = async (...args) => {
      const url = String(args[0]);
      const res = await origFetch.apply(window, args);
      if (url.includes("/api/proposals")) {
        try {
          const clone = res.clone();
          window.__posts.push({ url, status: res.status, body: await clone.text() });
        } catch {}
      }
      return res;
    };
  });

  await page.getByRole("button", { name: "Salvar e abrir no editor completo" }).click();
  await page.waitForTimeout(4000);
  logs.push(`URL AFTER: ${page.url()}`);
  const posts = await page.evaluate(() => window.__posts ?? []);
  logs.push(`POSTS: ${JSON.stringify(posts)}`);
  const alerts = await page.locator("[role=alert]").allInnerTexts();
  logs.push(`ALERTS: ${JSON.stringify(alerts)}`);
  const statuses = await page.evaluate(() => document.body.innerText.match(/Salvando|Falha|erro|Não foi possível/gi));
  logs.push(`STATUS MATCHES: ${JSON.stringify(statuses)}`);
  console.log(logs.join("\n"));
} catch (e) {
  console.log("TEST ERROR:", e.message);
  console.log(logs.join("\n"));
} finally {
  await api.delete("/api/reset", { data: { confirm: "ZERAR" } }).catch(() => undefined);
  await browser.close();
}
