import "dotenv/config";
import { getSettings } from "../src/lib/data";
import { db } from "../src/db";
import { appSettings } from "../src/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  const current = await getSettings();
  console.log("settings id:", current.id);
  try {
    const patch: Record<string, unknown> = {
      geminiApiKey: "FAKE_KEY_TEST",
      geminiModels: ["gemini-2.5-flash"],
      updatedAt: new Date(),
    };
    const [row] = await db
      .update(appSettings)
      .set(patch)
      .where(eq(appSettings.id, current.id))
      .returning();
    console.log("update OK, models=", JSON.stringify(row.geminiModels), "key=", row.geminiApiKey);
  } catch (err) {
    console.error("update FAILED:", (err as Error).message);
    console.error((err as Error).stack);
  }
}
main();
