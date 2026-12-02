import "dotenv/config";
import { db } from "../src/db";
import { catalogItems } from "../src/db/schema";
try {
  const rows = await db.select().from(catalogItems).limit(1);
  console.log("OK", rows.length, Object.keys(rows[0] ?? {}));
} catch (error) {
  console.error("FAILED");
  let current: unknown = error;
  for (let i = 0; i < 6 && current; i++) {
    const obj = current as Record<string, unknown>;
    console.log("cause", String(obj.message ?? obj.code ?? current).slice(0, 300));
    current = obj.cause;
  }
}
process.exit(0);
