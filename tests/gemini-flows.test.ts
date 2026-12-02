import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { aiConfiguration, proposals } from "../src/db/schema";
import { saveGeminiConfiguration } from "../src/lib/ai-configuration";
import { POST as catalogFill } from "../src/app/api/catalog/ai-fill/route";
import { POST as reanalyze } from "../src/app/api/proposals/[id]/reanalyze/route";

const local = /(?:127\.0\.0\.1|localhost)/.test(process.env.DATABASE_URL ?? "");
const key = "test-only-provider-" + "x".repeat(24);
const jsonResponse = (value: unknown) => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(value) }] } }] });

test("Gemini supplies catalog suggestions and proposal reanalysis without changing stored proposals", { skip: !local }, async () => {
  const [before] = await db.select().from(aiConfiguration).where(eq(aiConfiguration.id, "default")).limit(1);
  const previousFetch = globalThis.fetch;
  const previousSecret = process.env.AI_ENCRYPTION_KEY;
  let proposalId: string | undefined;
  try {
    await db.delete(aiConfiguration).where(eq(aiConfiguration.id, "default"));
    process.env.AI_ENCRYPTION_KEY = "integration-flow-test-secret-" + "x".repeat(32);
    await saveGeminiConfiguration({ apiKey: key, enabled: true, models: ["gemini-3.5-flash-lite"] });
    let calls = 0;
    globalThis.fetch = async (url, init) => {
      calls++;
      assert.match(String(url), /gemini-3\.5-flash-lite:generateContent/);
      assert.equal(new Headers(init?.headers).get("x-goog-api-key"), key);
      const body = JSON.parse(String(init?.body));
      assert.equal(body.generationConfig.responseMimeType, "application/json");
      if (calls === 1) return jsonResponse({ kind: "equipamento", model: "X42", brand: "Marca Teste", category: "CFTV", segment: "CFTV IP", unit: "un", spec: "IP", tags: "camera", warranty: "", leadTime: "" });
      return jsonResponse({ sections: [
        { id: "escopo-cftv", body: "2 un de Câmera de teste, unitário R$ 100,00, total R$ 200,00." },
        { id: "integracao", body: "A infraestrutura é compartilhada. Total R$ 200,00." },
      ] });
    };
    const catalog = await catalogFill(new Request("http://localhost/api/catalog/ai-fill", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description: "Câmera de teste X42" }) }));
    assert.equal(catalog.status, 200);
    const catalogResult = await catalog.json();
    assert.equal(catalogResult.source, "ia");
    assert.equal(catalogResult.provider, "gemini");
    assert.equal(catalogResult.suggestion.model, "X42");

    const items = [{ id: "camera", kind: "equipamento" as const, desc: "Câmera de teste", spec: "", unit: "un", qty: 2, price: 100, scope: "CFTV IP" }];
    const sections = [{ id: "escopo-cftv", title: "Escopo · CFTV IP", body: "Texto anterior", enabled: true }, { id: "integracao", title: "Integração entre os escopos", body: "Integração anterior", enabled: true }];
    const [row] = await db.insert(proposals).values({ number: `TEST-${Date.now()}`, clientName: "Cliente teste Gemini", items, sections, discountPct: 0 }).returning();
    proposalId = row.id;
    const response = await reanalyze(new Request(`http://localhost/api/proposals/${row.id}/reanalyze`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, sections, discountPct: 0, clientName: row.clientName }) }), { params: Promise.resolve({ id: row.id }) });
    assert.equal(response.status, 200, await response.clone().text());
    const result = await response.json();
    assert.equal(result.source, "gemini");
    assert.equal(result.model, "gemini-3.5-flash-lite");
    assert.equal(result.blocks.length, 2);
    const [stored] = await db.select().from(proposals).where(eq(proposals.id, row.id));
    assert.equal(stored.sections[0].body, "Texto anterior", "revision must not save without approval");
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousSecret === undefined) delete process.env.AI_ENCRYPTION_KEY; else process.env.AI_ENCRYPTION_KEY = previousSecret;
    if (proposalId) await db.delete(proposals).where(eq(proposals.id, proposalId));
    await db.delete(aiConfiguration).where(eq(aiConfiguration.id, "default"));
    if (before) await db.insert(aiConfiguration).values(before);
    await pool.end();
  }
});
