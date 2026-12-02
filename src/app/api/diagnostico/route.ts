import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

const TABLES = [
  "settings",
  "clients",
  "catalog_items",
  "proposals",
  "follow_ups",
  "contracts",
  "service_orders",
  "index_observations",
];

/* Lista constante e hardcoded — segura para interpolar via sql.raw. */
const TABLE_LIST = sql.raw(TABLES.map((t) => `'${t}'`).join(", "));

function extractRows(raw: unknown): { table_name: string }[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    // drizzle node-postgres devolve [rows, fields]
    if (Array.isArray(raw[0])) return raw[0] as { table_name: string }[];
    return raw as { table_name: string }[];
  }
  const maybe = raw as { rows?: unknown };
  if (maybe && Array.isArray(maybe.rows)) return maybe.rows as { table_name: string }[];
  return [];
}

export async function GET() {
  const hasUrl = Boolean(process.env.DATABASE_URL);

  if (!hasUrl) {
    return Response.json({
      ok: false,
      code: "no_database_url",
      hasUrl,
      connected: false,
      tables: [],
      missing: TABLES,
    });
  }

  try {
    await db.execute(sql`select 1`);
    const raw = await db.execute(
      sql`select table_name from information_schema.tables where table_schema = 'public' and table_name in (${TABLE_LIST})`,
    );
    const found = new Set(extractRows(raw).map((r) => r.table_name));
    const tables = TABLES.map((name) => ({ name, exists: found.has(name) }));
    const missing = tables.filter((t) => !t.exists).map((t) => t.name);

    return Response.json({
      ok: missing.length === 0,
      code: missing.length === 0 ? "ready" : "schema_incomplete",
      hasUrl,
      connected: true,
      tables,
      missing,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        code: "connection_failed",
        hasUrl,
        connected: false,
        tables: [],
        missing: TABLES,
        message: error instanceof Error ? error.message : "Falha na conexão",
      },
      { status: 200 },
    );
  }
}
