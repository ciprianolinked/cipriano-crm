import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { getSettings } from "@/lib/data";
import { broadcastSync } from "@/lib/realtime-sync";
import { testAiConnection } from "@/lib/ai-providers";

export const dynamic = "force-dynamic";

function mask(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (!v) return null;
  return v.length <= 8 ? "••••" : `${v.slice(0, 3)}••••${v.slice(-3)}`;
}

export async function GET() {
  const settings = await getSettings();
  return NextResponse.json({
    settings: {
      ...settings,
      // Chaves nunca são devolvidas inteiras para o navegador
      geminiApiKey: mask(settings.geminiApiKey),
      openaiApiKey: mask(settings.openaiApiKey),
    },
    aiConfigured: Boolean(settings.geminiApiKey || settings.openaiApiKey),
  });
}

const GEMINI_MODEL_PATTERN = /^[a-z0-9][a-z0-9._-]{2,80}$/i;

export async function PATCH(request: Request) {
  const current = await getSettings();
  const body = (await request.json()) as Record<string, unknown>;
  const patch: Record<string, unknown> = { updatedAt: new Date() };

  const textFields = [
    "companyName",
    "legalName",
    "tagline",
    "director",
    "role",
    "phone",
    "landline",
    "email",
    "site",
    "address",
    "cnpj",
    "crea",
    "hours",
    "defaultPaymentTerms",
    "defaultDeliveryTime",
    "defaultWarranty",
    "openaiBaseUrl",
    "openaiModel",
  ];
  for (const field of textFields) if (field in body) patch[field] = String(body[field] ?? "").trim();

  if ("defaultValidityDays" in body)
    patch.defaultValidityDays = Math.max(1, Math.round(Number(body.defaultValidityDays ?? 15)));

  if ("geminiApiKey" in body) {
    const value = String(body.geminiApiKey ?? "").trim();
    patch.geminiApiKey = value || null;
  }
  if ("openaiApiKey" in body) {
    const value = String(body.openaiApiKey ?? "").trim();
    patch.openaiApiKey = value || null;
  }

  if ("geminiModels" in body) {
    const raw = Array.isArray(body.geminiModels) ? body.geminiModels : [];
    const models = raw
      .map((m) => String(m ?? "").trim())
      .filter((m) => GEMINI_MODEL_PATTERN.test(m))
      .slice(0, 12);
    patch.geminiModels = models.length ? models : ["gemini-2.5-flash"];
  }

  const [row] = await db.update(appSettings).set(patch).where(eq(appSettings.id, current.id)).returning();

  broadcastSync("settings");
  return NextResponse.json({
    settings: {
      ...row,
      geminiApiKey: mask(row.geminiApiKey),
      openaiApiKey: mask(row.openaiApiKey),
    },
  });
}
