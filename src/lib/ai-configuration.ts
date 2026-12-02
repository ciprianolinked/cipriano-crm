import { eq } from "drizzle-orm";
import { db } from "@/db";
import { aiConfiguration } from "@/db/schema";
import { ensureSchema } from "@/lib/db-migrations";
import { decryptGeminiKey, encryptGeminiKey, encryptionMode, GeminiEncryptionError } from "@/lib/gemini-crypto";
import { DEFAULT_GEMINI_MODELS, validGeminiModels, type GeminiModelId } from "@/lib/gemini-models";
import { GeminiError } from "@/lib/gemini-client";

const ID = "default";
export type GeminiStatus = {
  enabled: boolean;
  keyConfigured: boolean;
  keyUsable: boolean;
  keySource: "saved" | "environment" | "none";
  models: GeminiModelId[];
  available: boolean;
  effectiveProvider: "gemini" | "openai" | "none";
  lastTestAt: string | null;
  lastTestModel: string | null;
  encryption: "dedicated" | "database";
  adminProtected: boolean;
  storageIssue: string | null;
};

async function record() {
  if (!process.env.DATABASE_URL) return null;
  await ensureSchema();
  const [row] = await db.select().from(aiConfiguration).where(eq(aiConfiguration.id, ID)).limit(1);
  return row ?? null;
}

export async function getGeminiRuntime(options?: { ignoreEnabled?: boolean }): Promise<{ key: string; models: GeminiModelId[]; source: "saved" | "environment" } | null> {
  let row: Awaited<ReturnType<typeof record>> = null;
  try { row = await record(); } catch {
    // Existing installs can still use environment keys if the optional settings table is unavailable.
  }
  if (row && !row.geminiEnabled && !options?.ignoreEnabled) return null;
  let key = "";
  if (row?.geminiKeyEncrypted) {
    try { key = decryptGeminiKey(row.geminiKeyEncrypted); }
    catch (error) {
      throw new GeminiError("storage_error", error instanceof GeminiEncryptionError ? error.message : "Não foi possível abrir a chave Gemini salva.");
    }
  } else {
    key = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";
  }
  if (!key) return null;
  const configured = validGeminiModels(row?.geminiModels);
  return { key, models: configured.length ? configured : [...DEFAULT_GEMINI_MODELS], source: row?.geminiKeyEncrypted ? "saved" : "environment" };
}

/** Safe for server components and HTTP responses: it never contains a credential or ciphertext. */
export async function getGeminiStatus(): Promise<GeminiStatus> {
  let row: Awaited<ReturnType<typeof record>> = null;
  let storageIssue: string | null = null;
  try { row = await record(); } catch { storageIssue = "A configuração de IA não está disponível no banco. Confira o diagnóstico."; }
  const source = row?.geminiKeyEncrypted ? "saved" : (process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()) ? "environment" : "none";
  let keyUsable = source !== "none";
  if (source === "saved") {
    try { decryptGeminiKey(row!.geminiKeyEncrypted!); } catch (error) {
      keyUsable = false;
      storageIssue = error instanceof GeminiEncryptionError ? error.message : "Não foi possível abrir a chave salva.";
    }
  }
  const models = validGeminiModels(row?.geminiModels);
  const enabled = row?.geminiEnabled ?? true;
  const available = enabled && keyUsable;
  return {
    enabled,
    keyConfigured: source !== "none",
    keyUsable,
    keySource: source,
    models: models.length ? models : [...DEFAULT_GEMINI_MODELS],
    available,
    effectiveProvider: available ? "gemini" : process.env.OPENAI_API_KEY?.trim() ? "openai" : "none",
    lastTestAt: row?.lastTestAt?.toISOString() ?? null,
    lastTestModel: row?.lastTestModel ?? null,
    encryption: encryptionMode(),
    adminProtected: Boolean(process.env.AI_SETTINGS_TOKEN?.trim()),
    storageIssue,
  };
}

export async function aiIsAvailable(): Promise<boolean> {
  try { return (await getGeminiStatus()).effectiveProvider !== "none"; }
  catch { return Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()); }
}

export function validateGeminiKey(value: unknown): string {
  if (typeof value !== "string") throw new Error("A chave Gemini deve ser um texto.");
  const key = value.trim();
  if (key.length < 15 || key.length > 512 || /\s/.test(key)) throw new Error("Informe uma chave Gemini válida, sem espaços ou quebras de linha.");
  return key;
}

export async function saveGeminiConfiguration(input: { apiKey?: string; enabled?: boolean; models?: GeminiModelId[] }) {
  await ensureSchema();
  const values: Partial<typeof aiConfiguration.$inferInsert> = { updatedAt: new Date() };
  if (input.apiKey !== undefined) {
    values.geminiKeyEncrypted = encryptGeminiKey(validateGeminiKey(input.apiKey));
    values.lastTestAt = null;
    values.lastTestModel = null;
  }
  if (input.enabled !== undefined) values.geminiEnabled = input.enabled;
  if (input.models !== undefined) values.geminiModels = input.models;
  await db.insert(aiConfiguration).values({ id: ID, ...values }).onConflictDoUpdate({ target: aiConfiguration.id, set: values });
}

export async function forgetGeminiKey() {
  await ensureSchema();
  await db.insert(aiConfiguration).values({ id: ID, geminiKeyEncrypted: null }).onConflictDoUpdate({
    target: aiConfiguration.id,
    set: { geminiKeyEncrypted: null, lastTestAt: null, lastTestModel: null, updatedAt: new Date() },
  });
}

export async function markGeminiTest(model: string) {
  await db.update(aiConfiguration).set({ lastTestAt: new Date(), lastTestModel: model, updatedAt: new Date() }).where(eq(aiConfiguration.id, ID));
}
