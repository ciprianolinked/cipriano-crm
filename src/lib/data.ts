import "server-only";
import { and, asc, desc, eq, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  catalogItems,
  clients,
  contracts,
  followUps,
  indexObservations,
  proposals,
  serviceOrders,
  settings,
  type Client,
  type Contract,
  type FollowUp,
  type IndexObservation,
  type Proposal,
  type ServiceOrder,
  type Settings,
} from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";

export async function getSettings(): Promise<Settings> {
  await ensureSeeded();
  const rows = await db.select().from(settings).orderBy(asc(settings.id)).limit(1);
  if (rows[0]) return rows[0];
  const [created] = await db.insert(settings).values({}).returning();
  return created;
}

export async function listClients(): Promise<Client[]> {
  await ensureSeeded();
  return db.select().from(clients).orderBy(asc(clients.name));
}

export async function getClient(id: string): Promise<Client | undefined> {
  await ensureSeeded();
  const rows = await db.select().from(clients).where(eq(clients.id, id)).limit(1);
  return rows[0];
}

export async function listProposals(opts: { includeArchived?: boolean } = {}): Promise<Proposal[]> {
  await ensureSeeded();
  const query = db.select().from(proposals).$dynamic();
  if (!opts.includeArchived) {
    query.where(and(eq(proposals.status, "ativo")));
  }
  return query.orderBy(desc(proposals.issueDate), desc(proposals.createdAt));
}

export async function getProposal(id: string): Promise<Proposal | undefined> {
  await ensureSeeded();
  const rows = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
  return rows[0];
}

export async function listFollowUps(opts: { openOnly?: boolean } = {}): Promise<FollowUp[]> {
  await ensureSeeded();
  const query = db.select().from(followUps).$dynamic();
  if (opts.openOnly) query.where(isNull(followUps.doneAt));
  return query.orderBy(asc(followUps.dueAt));
}

export async function listCatalog(opts: { includeInactive?: boolean } = {}): Promise<
  (typeof catalogItems.$inferSelect)[]
> {
  await ensureSeeded();
  const query = db.select().from(catalogItems).$dynamic();
  if (!opts.includeInactive) query.where(eq(catalogItems.active, true));
  return query.orderBy(asc(catalogItems.code));
}

export async function getCatalogItem(id: string) {
  await ensureSeeded();
  const rows = await db.select().from(catalogItems).where(eq(catalogItems.id, id)).limit(1);
  return rows[0];
}

export async function listContracts(): Promise<Contract[]> {
  await ensureSeeded();
  return db.select().from(contracts).orderBy(desc(contracts.createdAt));
}

export async function getContract(id: string): Promise<Contract | undefined> {
  await ensureSeeded();
  const rows = await db.select().from(contracts).where(eq(contracts.id, id)).limit(1);
  return rows[0];
}

export async function listServiceOrders(): Promise<ServiceOrder[]> {
  await ensureSeeded();
  return db.select().from(serviceOrders).orderBy(desc(serviceOrders.createdAt));
}

export async function getServiceOrder(id: string): Promise<ServiceOrder | undefined> {
  await ensureSeeded();
  const rows = await db.select().from(serviceOrders).where(eq(serviceOrders.id, id)).limit(1);
  return rows[0];
}

export async function listIndexObservations(): Promise<IndexObservation[]> {
  await ensureSeeded();
  return db
    .select()
    .from(indexObservations)
    .orderBy(asc(indexObservations.referenceMonth));
}

/* ------------------------------ agregações ------------------------------ */

export const OPEN_STAGES = ["novo", "proposta", "negociacao"];

export async function getDashboard() {
  const all = await listProposals();
  const open = all.filter((p) => OPEN_STAGES.includes(p.stage));
  const won = all.filter((p) => p.stage === "ganho");
  const lost = all.filter((p) => p.stage === "perdido");
  const followUpRows = await listFollowUps({ openOnly: true });

  const now = new Date();
  const overdue = followUpRows.filter((f) => f.dueAt.getTime() < now.getTime());

  const validExpired = open.filter((p) => new Date(`${p.validUntil}T23:59:59`) < now);

  const stalled = open.filter((p) => {
    const ref = p.lastActivityAt ?? p.createdAt;
    return now.getTime() - ref.getTime() > 5 * 86_400_000;
  });

  const sum = (rows: Proposal[]) => rows.reduce((acc, p) => acc + Number(p.value || 0), 0);

  return {
    proposals: all,
    open,
    won,
    lost,
    followUps: followUpRows,
    pipelineValue: sum(open),
    wonValue: sum(won),
    issuedValue: sum(all),
    ticketAverage: all.length ? sum(all) / all.length : 0,
    conversion: won.length + lost.length ? (won.length / (won.length + lost.length)) * 100 : 0,
    overdueCount: overdue.length,
    validExpiredCount: validExpired.length,
    stalledCount: stalled.length,
    overdueSamples: overdue.slice(0, 3),
    validExpiredSamples: validExpired.slice(0, 3),
    stalledSamples: stalled.slice(0, 3),
    stalledProposals: stalled,
    recent: all.slice(0, 5),
    now,
  };
}

export async function getFunnel() {
  const all = await listProposals();
  return all;
}

export async function nextSequence(table: "proposal" | "os") {
  const year = new Date().getFullYear();
  const prefix = table === "os" ? `OS-${year}-` : `CTS-${year}-`;
  const column = table === "os" ? serviceOrders.number : proposals.number;
  const rows =
    table === "os"
      ? await db.select({ number: serviceOrders.number }).from(serviceOrders)
      : await db.select({ number: proposals.number }).from(proposals);
  void column;
  void lte;
  const max = rows.reduce((acc, r) => {
    if (!r.number.startsWith(prefix)) return acc;
    const n = Number(r.number.slice(prefix.length));
    return Number.isFinite(n) ? Math.max(acc, n) : acc;
  }, 0);
  return { prefix, next: max + 1 };
}

export const countRows = async (table: "proposals" | "clients") => {
  const target = table === "clients" ? clients : proposals;
  const rows = await db.select({ n: sql<number>`count(*)::int` }).from(target);
  return rows[0]?.n ?? 0;
};
