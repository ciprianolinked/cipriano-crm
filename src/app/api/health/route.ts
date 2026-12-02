import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSchema, resetSchemaCache } from "@/db/bootstrap";
import { ensureSeeded } from "@/db/seed";
import {
  settings,
  clients,
  catalogItems,
  proposals,
  activities,
  serviceOrders,
  contracts,
  handoverTerms,
} from "@/db/schema";

export async function GET() {
  try {
    await db.execute(sql`SELECT 1`);
    await ensureSeeded();

    const [
      settingsCount,
      clientsCount,
      catalogCount,
      proposalsCount,
      activitiesCount,
      osCount,
      contractsCount,
      termsCount,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(settings),
      db.select({ count: sql<number>`count(*)::int` }).from(clients),
      db.select({ count: sql<number>`count(*)::int` }).from(catalogItems),
      db.select({ count: sql<number>`count(*)::int` }).from(proposals),
      db.select({ count: sql<number>`count(*)::int` }).from(activities),
      db.select({ count: sql<number>`count(*)::int` }).from(serviceOrders),
      db.select({ count: sql<number>`count(*)::int` }).from(contracts),
      db.select({ count: sql<number>`count(*)::int` }).from(handoverTerms),
    ]);

    const dbUrl = process.env.DATABASE_URL ?? "";
    const provider = dbUrl.includes("neon.tech")
      ? "Vercel · Neon · pooled"
      : dbUrl.includes("127.0.0.1") || dbUrl.includes("localhost")
        ? "PostgreSQL local · Drizzle"
        : "PostgreSQL remoto · Drizzle";

    return NextResponse.json({
      ok: true,
      status: "ok",
      database: "connected",
      schemaReady: true,
      missingFields: 0,
      provider,
      environment: process.env.NODE_ENV ?? "production",
      tables: {
        settings: settingsCount[0]?.count ?? 0,
        clients: clientsCount[0]?.count ?? 0,
        catalog_items: catalogCount[0]?.count ?? 0,
        proposals: proposalsCount[0]?.count ?? 0,
        activities: activitiesCount[0]?.count ?? 0,
        service_orders: osCount[0]?.count ?? 0,
        contracts: contractsCount[0]?.count ?? 0,
        handover_terms: termsCount[0]?.count ?? 0,
      },
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check error:", error);
    const message = error instanceof Error ? error.message : "Database check failed";
    return NextResponse.json(
      {
        ok: false,
        status: "error",
        database: "error",
        schemaReady: false,
        code: message.includes("does not exist") ? "schema_incomplete" : "db_connection_error",
        error: "Falha ao validar conexão ou estrutura do banco PostgreSQL.",
      },
      { status: 503 }
    );
  }
}

export async function POST() {
  try {
    resetSchemaCache();
    await ensureSchema();
    await ensureSeeded();
    return NextResponse.json({ ok: true, syncedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Schema sync error:", error);
    return NextResponse.json(
      { ok: false, error: "Não foi possível sincronizar o esquema automaticamente." },
      { status: 500 }
    );
  }
}
