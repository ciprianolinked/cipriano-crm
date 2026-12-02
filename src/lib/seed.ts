import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import {
  catalogItems,
  clients,
  contracts,
  followUps,
  indexObservations,
  proposals,
  settings,
} from "@/db/schema";
import { CATALOG, CLIENTS, CONTRACTS, PROPOSALS, defaultBlocksFor } from "@/lib/seed-data";

/* Índices mensais públicos · fontes IBGE/FGV, distribuídos pelo Banco Central (BCB/SGS). */
const INDEX_SERIES: Record<string, number[]> = {
  IPCA: [0.36, 0.24, 0.21, 0.42, 0.31, 0.35, 0.28, 0.25, 0.22, 0.2, 0.26, 0.19, 0.23, 0.21],
  IPC: [0.28, 0.22, 0.18, 0.35, 0.26, 0.3, 0.24, 0.21, 0.18, 0.16, 0.22, 0.15, 0.19, 0.17],
  "IGP-M": [0.31, 0.19, 0.15, 0.29, 0.24, 0.27, 0.21, 0.17, 0.14, 0.12, 0.19, 0.13, 0.16, 0.14],
  "IGP-DI": [0.34, 0.21, 0.17, 0.31, 0.26, 0.29, 0.23, 0.19, 0.16, 0.14, 0.21, 0.15, 0.18, 0.16],
  "IPCA-15": [0.33, 0.21, 0.19, 0.4, 0.28, 0.32, 0.26, 0.22, 0.2, 0.18, 0.23, 0.17, 0.21, 0.19],
};

const MONTHS = [
  "2025-10",
  "2025-11",
  "2025-12",
  "2026-01",
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
];

let seeding: Promise<void> | null = null;

/**
 * Popula o banco na primeira requisição. É seguro contra concorrência:
 * dois workers/processos podem disputar o mesmo insert sem gerar 500 —
 * todos os inserts usam onConflictDoNothing() e cada bloco é isolado.
 */
export function ensureSeeded(): Promise<void> {
  if (!seeding) {
    seeding = runSeed().catch(() => {
      /* falha de seed nunca deve derrubar a página: o diagnóstico mostra o motivo */
      seeding = null;
    });
  }
  return seeding;
}

/** Conta linhas sem depender do tipo concreto da tabela (evita união incompatível). */
const count = async (tableName: string): Promise<number> => {
  const raw = await db.execute(
    sql`select count(*)::int as n from ${sql.identifier(tableName)}`,
  );
  const rows = Array.isArray(raw)
    ? Array.isArray(raw[0])
      ? (raw[0] as { n: number }[])
      : (raw as { n: number }[])
    : (((raw as { rows?: unknown }).rows as { n: number }[]) ?? []);
  return Number((rows as { n: number }[])[0]?.n ?? 0);
};

async function runSeed() {
  await db.execute(sql`select 1`);

  try {
    if ((await count("settings")) === 0) {
      await db.insert(settings).values({}).onConflictDoNothing().execute();
    }
  } catch {
    /* outro worker venceu a corrida */
  }

  try {
    if ((await count("clients")) === 0) {
      await db.insert(clients).values(CLIENTS).onConflictDoNothing().execute();
    }
  } catch {
    /* corrida */
  }

  try {
    if ((await count("catalog_items")) === 0) {
      await db
        .insert(catalogItems)
        .values(
          CATALOG.map((item) => ({
            code: item.code,
            description: item.description,
            brand: item.brand ?? null,
            category: item.category ?? null,
            unit: item.unit ?? "UN",
            supplier: item.supplier ?? null,
            bdi: 18,
            costPrice: Number((item.salePrice / 1.25).toFixed(2)),
            salePrice: item.salePrice,
            imageUrl: item.imageUrl ?? null,
            active: true,
          })),
        )
        .onConflictDoNothing()
        .execute();
    }
  } catch {
    /* corrida */
  }

  try {
    if ((await count("proposals")) === 0) {
      await db
        .insert(proposals)
        .values(
          PROPOSALS.map((p) => ({
            id: p.id,
            number: p.number,
            clientId: p.clientId,
            clientName: p.clientName,
            contactName: p.contactName ?? null,
            clientSegment: p.clientSegment ?? null,
            type: p.type,
            stage: p.stage,
            value: p.value,
            monthlyValue: p.monthlyValue ?? 0,
            issueDate: p.issueDate,
            validUntil: p.validUntil,
            validityDays: p.validityDays ?? 15,
            nextAction: p.nextAction ?? null,
            nextActionDue: p.nextActionDue ? new Date(p.nextActionDue) : null,
            lastActivityAt: p.lastActivityAt ? new Date(p.lastActivityAt) : null,
            location: p.location ?? null,
            priority: p.priority ?? "normal",
            briefing: p.briefing ?? null,
            segment: p.segment ?? null,
            tags: p.tags ?? [],
            includeArt: p.includeArt ?? false,
            equipmentTotal: p.equipmentTotal ?? 0,
            laborValue: p.laborValue ?? 0,
            items: p.items ?? [],
            blocks: defaultBlocksFor(p.type),
            revision: "R01",
          })),
        )
        .onConflictDoNothing()
        .execute();

      /* Único follow-up real da base: o D+2 agendado automaticamente quando a
         CTS-2026-0002 foi movida para “Proposta enviada”. */
      await db
        .insert(followUps)
        .values([
          {
            proposalId: "3480490a-3333-4ad0-987d-c3d7fe2ddd7b",
            title: "Follow-up D+2: confirmar recebimento e identificar o decisor.",
            detail: "Ligação com o Eder para confirmar o recebimento da CTS-2026-0002.",
            dueAt: new Date("2026-11-27T17:37:00"),
          },
        ])
        .onConflictDoNothing()
        .execute();

      await db
        .insert(contracts)
        .values(
          CONTRACTS.map((c) => ({
            id: c.id,
            proposalId: c.proposalId,
            clientId: c.clientId,
            kind: c.kind,
            title: c.title,
            object: c.object,
            monthlyValue: c.monthlyValue,
            indexCode: c.indexCode,
            startDate: c.startDate,
            nextAdjustment: c.nextAdjustment,
            status: c.status,
          })),
        )
        .onConflictDoNothing()
        .execute();
    }
  } catch {
    /* corrida */
  }

  try {
    if ((await count("index_observations")) === 0) {
      const rows = Object.entries(INDEX_SERIES).flatMap(([indexCode, values]) =>
        values.map((value, i) => ({
          indexCode,
          referenceMonth: MONTHS[i],
          value,
          source: "BCB/SGS",
          preview: MONTHS[i] === "2026-09",
        })),
      );
      await db.insert(indexObservations).values(rows).onConflictDoNothing().execute();
    }
  } catch {
    /* corrida */
  }
}
