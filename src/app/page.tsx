import React from "react";
import { desc, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { proposals, activities, serviceOrders, settings } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();

  const [propRows, actRows, osRows, cfgRows] = await Promise.all([
    db.select().from(proposals).orderBy(desc(proposals.issuedAt)),
    db.select().from(activities).orderBy(asc(activities.dueAt)),
    db.select().from(serviceOrders),
    db.select().from(settings).where(eq(settings.id, "default")).limit(1),
  ]);

  const openOsCount = osRows.filter(
    (o) => o.status !== "concluida" && o.status !== "cancelada"
  ).length;

  return (
    <DashboardClient
      initialProposals={propRows.map((p) => ({
        id: p.id,
        number: p.number,
        type: p.type,
        status: p.status,
        archived: p.archived,
        clientName: p.clientName,
        totalCents: p.totalCents,
        issuedAt: p.issuedAt.toISOString(),
        validityDays: p.validityDays,
        nextActionAt: p.nextActionAt ? p.nextActionAt.toISOString() : null,
        nextActionNote: p.nextActionNote,
        updatedAt: p.updatedAt.toISOString(),
      }))}
      initialActivities={actRows.map((a) => ({
        id: a.id,
        proposalId: a.proposalId,
        proposalNumber: a.proposalNumber,
        clientName: a.clientName,
        title: a.title,
        dueAt: a.dueAt.toISOString(),
        done: a.done,
      }))}
      openOsCount={openOsCount}
      hours={cfgRows[0]?.hours ?? "Comercial seg–sex 8h–18h · Suporte técnico sob contrato"}
    />
  );
}
