import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

export class GeminiEncryptionError extends Error {
  constructor(message: string) { super(message); this.name = "GeminiEncryptionError"; }
}

type KeySource = "dedicated" | "database";
const salt = Buffer.from("cipriano/gemini-config/v1", "utf8");
const info = Buffer.from("encrypted-provider-credential", "utf8");

function secretFor(source: KeySource): string {
  const secret = source === "dedicated" ? process.env.AI_ENCRYPTION_KEY : process.env.DATABASE_URL;
  if (!secret || !secret.trim() || (source === "dedicated" && secret.trim().length < 32)) {
    throw new GeminiEncryptionError(source === "dedicated"
      ? "AI_ENCRYPTION_KEY deve ter pelo menos 32 caracteres e permanecer estável no servidor."
      : "Não foi possível proteger a chave. Configure DATABASE_URL ou AI_ENCRYPTION_KEY no servidor.");
  }
  return secret.trim();
}

function derive(source: KeySource): Buffer {
  return Buffer.from(hkdfSync("sha256", Buffer.from(secretFor(source), "utf8"), salt, info, 32));
}

export function encryptionMode(): KeySource {
  return process.env.AI_ENCRYPTION_KEY?.trim() ? "dedicated" : "database";
}

/** AES-256-GCM with a fresh 96-bit nonce, authenticated tag and source/version marker. */
export function encryptGeminiKey(value: string): string {
  const source = encryptionMode();
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derive(source), nonce);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", source, nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(":");
}

export function decryptGeminiKey(record: string): string {
  const [version, source, nonce, tag, encrypted, extra] = record.split(":");
  if (version !== "v1" || (source !== "dedicated" && source !== "database") || !nonce || !tag || !encrypted || extra) {
    throw new GeminiEncryptionError("Não foi possível ler a chave salva. Cadastre a chave Gemini novamente.");
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", derive(source), Buffer.from(nonce, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new GeminiEncryptionError("Não foi possível abrir a chave salva. Se a credencial de criptografia ou DATABASE_URL mudou, cadastre a chave Gemini novamente.");
  }
}
