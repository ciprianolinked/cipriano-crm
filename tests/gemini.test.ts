import assert from "node:assert/strict";
import test from "node:test";
import { encryptGeminiKey, decryptGeminiKey, GeminiEncryptionError } from "../src/lib/gemini-crypto";
import { generateWithGemini, GeminiError } from "../src/lib/gemini-client";
import { DEFAULT_GEMINI_MODELS, validGeminiModels } from "../src/lib/gemini-models";
import { guardAiSettings } from "../src/lib/ai-settings-security";

const secret = "test-only-secret-" + "x".repeat(32);
const reply = (text = "Conexão estabelecida.") => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] });

test("Gemini credentials are encrypted with random AES-GCM nonces and never stored as plaintext", () => {
  const previous = process.env.AI_ENCRYPTION_KEY;
  try {
    process.env.AI_ENCRYPTION_KEY = "test-encryption-key-" + "x".repeat(40);
    const first = encryptGeminiKey(secret);
    const second = encryptGeminiKey(secret);
    assert.notEqual(first, second);
    assert.ok(!first.includes(secret));
    assert.equal(decryptGeminiKey(first), secret);
    assert.throws(() => decryptGeminiKey(first.slice(0, -2) + "xx"), GeminiEncryptionError);
    process.env.AI_ENCRYPTION_KEY = "changed-encryption-key-" + "y".repeat(40);
    assert.throws(() => decryptGeminiKey(first), GeminiEncryptionError);
  } finally {
    if (previous === undefined) delete process.env.AI_ENCRYPTION_KEY; else process.env.AI_ENCRYPTION_KEY = previous;
  }
});

test("Model validation preserves selected order and rejects unknown names", () => {
  assert.deepEqual(validGeminiModels([DEFAULT_GEMINI_MODELS[1], DEFAULT_GEMINI_MODELS[0], "attacker/model", DEFAULT_GEMINI_MODELS[1]]), [DEFAULT_GEMINI_MODELS[1], DEFAULT_GEMINI_MODELS[0]]);
});

test("Gemini sends the key in the server-side header and retries selected models on 429, 503 and 403", async () => {
  const seen: string[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    seen.push(String(url));
    assert.ok(!String(url).includes(secret));
    assert.equal(new Headers(init?.headers).get("x-goog-api-key"), secret);
    const body = JSON.parse(String(init?.body));
    assert.equal(body.contents[0].parts[0].text, "Texto atual");
    if (seen.length === 1) return Response.json({ error: { status: "RESOURCE_EXHAUSTED" } }, { status: 429 });
    if (seen.length === 2) return Response.json({ error: { status: "UNAVAILABLE" } }, { status: 503 });
    if (seen.length === 3) return Response.json({ error: { status: "PERMISSION_DENIED" } }, { status: 403 });
    return reply("Texto revisado.");
  };
  const result = await generateWithGemini({ apiKey: secret, models: DEFAULT_GEMINI_MODELS, system: "Revise", prompt: "Texto atual", fetcher });
  assert.equal(result.text, "Texto revisado.");
  assert.equal(result.model, DEFAULT_GEMINI_MODELS[3]);
  assert.deepEqual(result.attempts, DEFAULT_GEMINI_MODELS);
});

test("Invalid keys stop immediately and never expose provider response or secret", async () => {
  let calls = 0;
  await assert.rejects(generateWithGemini({
    apiKey: secret, system: "", prompt: "", fetcher: async () => {
      calls++;
      return Response.json({ error: { status: "INVALID_ARGUMENT", message: `API key not valid ${secret}` } }, { status: 400 });
    },
  }), (error: unknown) => error instanceof GeminiError && error.code === "invalid_key" && !error.message.includes(secret));
  assert.equal(calls, 1);
});

test("JSON mode rejects incomplete or malformed model output and tries the next model", async () => {
  let calls = 0;
  const result = await generateWithGemini({ apiKey: secret, models: DEFAULT_GEMINI_MODELS.slice(0, 2), system: "JSON", prompt: "Teste", json: true,
    fetcher: async (_url, init) => {
      calls++;
      assert.equal(JSON.parse(String(init?.body)).generationConfig.responseMimeType, "application/json");
      return calls === 1 ? reply("não é JSON") : reply('{"ok":true}');
    },
  });
  assert.equal(result.model, DEFAULT_GEMINI_MODELS[1]);
  assert.equal(JSON.parse(result.text).ok, true);
});

test("High demand gives an actionable error after all models and no paid-provider fallback", async () => {
  await assert.rejects(generateWithGemini({ apiKey: secret, models: DEFAULT_GEMINI_MODELS.slice(0, 2), system: "", prompt: "", fetcher: async () => Response.json({ error: { status: "RESOURCE_EXHAUSTED" } }, { status: 429 }) }),
    (error: unknown) => error instanceof GeminiError && error.code === "quota" && error.attempts.length === 2);
});

test("AI settings check origin and optional administrative password", () => {
  const previous = process.env.AI_SETTINGS_TOKEN;
  try {
    process.env.AI_SETTINGS_TOKEN = "test-admin-token";
    const badOrigin = new Request("https://crm.example/api/ai/settings", { headers: { origin: "https://other.example", "x-ai-admin-token": "test-admin-token" } });
    assert.match(guardAiSettings(badOrigin) ?? "", /Origem/);
    const badToken = new Request("https://crm.example/api/ai/settings", { headers: { origin: "https://crm.example", "x-ai-admin-token": "wrong" } });
    assert.match(guardAiSettings(badToken) ?? "", /Senha/);
    const valid = new Request("https://crm.example/api/ai/settings", { headers: { origin: "https://crm.example", "x-ai-admin-token": "test-admin-token" } });
    assert.equal(guardAiSettings(valid), null);
    const proxied = new Request("http://localhost:3000/api/ai/settings", { headers: { origin: "https://crm.example", "x-forwarded-host": "crm.example", "x-forwarded-proto": "https", "x-ai-admin-token": "test-admin-token" } });
    assert.equal(guardAiSettings(proxied), null);
    const crossSite = new Request("http://localhost:3000/api/ai/settings", { headers: { origin: "https://other.example", "x-forwarded-host": "crm.example", "x-forwarded-proto": "https", "x-ai-admin-token": "test-admin-token" } });
    assert.match(guardAiSettings(crossSite) ?? "", /Origem/);
  } finally {
    if (previous === undefined) delete process.env.AI_SETTINGS_TOKEN; else process.env.AI_SETTINGS_TOKEN = previous;
  }
});
