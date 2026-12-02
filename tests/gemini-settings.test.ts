import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { aiConfiguration } from "../src/db/schema";
import { GET, PATCH, DELETE } from "../src/app/api/ai/settings/route";
import { POST as TEST } from "../src/app/api/ai/settings/test/route";
import { generateAiText } from "../src/lib/ai-provider";
import { rewriteOsTexts } from "../src/lib/os-rewrite-ai";
import { DEFAULT_GEMINI_MODELS } from "../src/lib/gemini-models";

const demoKey = "test-only-gemini-credential-" + "x".repeat(24);
const local = /(?:127\.0\.0\.1|localhost)/.test(process.env.DATABASE_URL ?? "");

test("Test before save, encrypted persistence, selected provider routing and removal", { skip: !local }, async () => {
  const [before] = await db.select().from(aiConfiguration).where(eq(aiConfiguration.id, "default")).limit(1);
  const savedFetch = globalThis.fetch;
  const envKeys = ["AI_ENCRYPTION_KEY", "AI_SETTINGS_TOKEN", "GEMINI_API_KEY", "GOOGLE_API_KEY", "OPENAI_API_KEY"] as const;
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  try {
    await db.delete(aiConfiguration).where(eq(aiConfiguration.id, "default"));
    process.env.AI_ENCRYPTION_KEY = "integration-test-encryption-" + "x".repeat(32);
    for (const name of ["AI_SETTINGS_TOKEN", "GEMINI_API_KEY", "GOOGLE_API_KEY", "OPENAI_API_KEY"]) delete process.env[name];
    let calls = 0;
    globalThis.fetch = async (url, init) => {
      calls++;
      assert.ok(String(url).startsWith("https://generativelanguage.googleapis.com/v1beta/models/"));
      assert.equal(new Headers(init?.headers).get("x-goog-api-key"), demoKey);
      return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Conexão estabelecida." }] } }] });
    };
    const origin = "http://localhost";
    const testRequest = () => new Request(`${origin}/api/ai/settings/test`, { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify({ apiKey: demoKey, models: [DEFAULT_GEMINI_MODELS[0]] }) });
    const tested = await TEST(testRequest());
    assert.equal(tested.status, 200);
    assert.equal((await tested.json()).testedSavedKey, false);
    assert.equal((await db.select().from(aiConfiguration).where(eq(aiConfiguration.id, "default"))).length, 0, "testing an unsaved key must not persist it");

    const saved = await PATCH(new Request(`${origin}/api/ai/settings`, { method: "PATCH", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify({ apiKey: demoKey, enabled: true, acknowledge: true, models: [DEFAULT_GEMINI_MODELS[1], DEFAULT_GEMINI_MODELS[0]] }) }));
    assert.equal(saved.status, 200);
    const responseText = await saved.text();
    assert.ok(!responseText.includes(demoKey));
    const status = JSON.parse(responseText).status;
    assert.equal(status.available, true);
    assert.equal(status.effectiveProvider, "gemini");
    assert.deepEqual(status.models, [DEFAULT_GEMINI_MODELS[1], DEFAULT_GEMINI_MODELS[0]]);
    const [record] = await db.select().from(aiConfiguration).where(eq(aiConfiguration.id, "default"));
    assert.ok(record.geminiKeyEncrypted && !record.geminiKeyEncrypted.includes(demoKey));
    const loaded = await GET();
    assert.ok(!(await loaded.text()).includes(demoKey));

    const used = await generateAiText({ system: "Teste", prompt: "Solicitação atual" });
    assert.equal(used.provider, "gemini");
    assert.equal(used.model, DEFAULT_GEMINI_MODELS[1]);
    assert.equal(used.text, "Conexão estabelecida.");
    assert.equal(calls, 2);

    const osDraft = { description: "revisar 4 câmeras", diagnosis: "ip 192.168.1.20", solution: "corrigido", notes: "" };
    const osRevised = { description: "Revisar 4 câmeras.", diagnosis: "Endereço IP 192.168.1.20.", solution: "A correção foi realizada.", notes: "" };
    globalThis.fetch = async (url, init) => {
      assert.match(String(url), /gemini-3\.5-flash-lite:generateContent/);
      const input = JSON.parse(String(init?.body));
      assert.equal(input.generationConfig.responseMimeType, "application/json");
      assert.deepEqual(JSON.parse(input.contents[0].parts[0].text).textos_atuais_do_editor, osDraft);
      return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(osRevised) }] } }] });
    };
    assert.deepEqual(await rewriteOsTexts(osDraft, { kind: "corretiva", status: "aberta" }), osRevised);

    const removed = await DELETE(new Request(`${origin}/api/ai/settings`, { method: "DELETE", headers: { Origin: origin } }));
    assert.equal(removed.status, 200);
    assert.equal((await removed.json()).status.keyConfigured, false);
  } finally {
    globalThis.fetch = savedFetch;
    for (const name of envKeys) { if (previous[name] === undefined) delete process.env[name]; else process.env[name] = previous[name]; }
    await db.delete(aiConfiguration).where(eq(aiConfiguration.id, "default"));
    if (before) await db.insert(aiConfiguration).values(before);
    await pool.end();
  }
});
