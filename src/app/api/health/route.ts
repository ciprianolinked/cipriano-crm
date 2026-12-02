import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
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

    return NextResponse.json({
      ok: true,
      status: "ok",
      database: "connected",
      schemaReady: true,
      missingFields: 0,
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
    return NextResponse.json(
      {
        ok: false,
        status: "error",
        database: "error",
        schemaReady: false,
        error: "Database check failed",
      },
      { status: 503 }
    );
  }
}
