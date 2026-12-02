import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  settings,
  proposals,
  clients,
  activities,
  serviceOrders,
  contracts,
  handoverTerms,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(settings)
      .where(eq(settings.id, "default"))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return NextResponse.json({ error: "Settings not found" }, { status: 404 });
    }

    const aiConfigured = Boolean(
      row.geminiApiKey || process.env.GEMINI_API_KEY || row.openaiApiKey || process.env.OPENAI_API_KEY
    );

    return NextResponse.json({
      settings: {
        ...row,
        geminiApiKey: row.geminiApiKey ? "••••••••" : null,
        openaiApiKey: row.openaiApiKey ? "••••••••" : null,
      },
      aiConfigured,
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ error: "Erro ao carregar configurações" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();

    const currentRows = await db
      .select()
      .from(settings)
      .where(eq(settings.id, "default"))
      .limit(1);
    const current = currentRows[0];

    const nextGeminiKey =
      body.geminiApiKey === undefined || body.geminiApiKey === "••••••••"
        ? current?.geminiApiKey ?? null
        : body.geminiApiKey?.trim() || null;

    const nextOpenaiKey =
      body.openaiApiKey === undefined || body.openaiApiKey === "••••••••"
        ? current?.openaiApiKey ?? null
        : body.openaiApiKey?.trim() || null;

    const [updated] = await db
      .update(settings)
      .set({
        companyName: body.companyName ?? current.companyName,
        legalName: body.legalName ?? current.legalName,
        tagline: body.tagline ?? current.tagline,
        director: body.director ?? current.director,
        role: body.role ?? current.role,
        phone: body.phone ?? current.phone,
        landline: body.landline ?? current.landline,
        email: body.email ?? current.email,
        site: body.site ?? current.site,
        address: body.address ?? current.address,
        cnpj: body.cnpj ?? current.cnpj,
        crea: body.crea ?? current.crea,
        hours: body.hours ?? current.hours,
        defaultValidityDays: Number(body.defaultValidityDays ?? current.defaultValidityDays) || 15,
        defaultPaymentTerms: body.defaultPaymentTerms ?? current.defaultPaymentTerms,
        defaultDeliveryTime: body.defaultDeliveryTime ?? current.defaultDeliveryTime,
        defaultWarranty: body.defaultWarranty ?? current.defaultWarranty,
        geminiApiKey: nextGeminiKey,
        geminiModels: Array.isArray(body.geminiModels) ? body.geminiModels : current.geminiModels,
        openaiApiKey: nextOpenaiKey,
        openaiBaseUrl: body.openaiBaseUrl !== undefined ? body.openaiBaseUrl || null : current.openaiBaseUrl,
        openaiModel: body.openaiModel !== undefined ? body.openaiModel || null : current.openaiModel,
        updatedAt: new Date(),
      })
      .where(eq(settings.id, "default"))
      .returning();

    return NextResponse.json({
      settings: {
        ...updated,
        geminiApiKey: updated.geminiApiKey ? "••••••••" : null,
        openaiApiKey: updated.openaiApiKey ? "••••••••" : null,
      },
      aiConfigured: Boolean(updated.geminiApiKey || updated.openaiApiKey),
    });
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return NextResponse.json({ error: "Erro ao salvar configurações" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await ensureSeeded();
    await db.delete(activities);
    await db.delete(handoverTerms);
    await db.delete(contracts);
    await db.delete(serviceOrders);
    await db.delete(proposals);
    await db.delete(clients);
    await db
      .update(settings)
      .set({ proposalCounter: 0, osCounter: 0, termCounter: 0, updatedAt: new Date() })
      .where(eq(settings.id, "default"));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/settings reset error:", error);
    return NextResponse.json({ error: "Erro ao zerar dados" }, { status: 500 });
  }
}
