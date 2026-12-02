import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

function createPool(): Pool {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const isLocal =
    databaseUrl.includes("127.0.0.1") ||
    databaseUrl.includes("localhost") ||
    databaseUrl.includes("sslmode=disable");

  return new Pool({
    connectionString: databaseUrl,
    max: isLocal ? 10 : 5,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 10000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
}

export const pool = globalForDb.__arenaNextJsPostgresqlPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool, { schema });
