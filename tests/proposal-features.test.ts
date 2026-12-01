import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db";
import { catalogItems } from "../src/db/schema";
import {
  budgetFingerprint,
  buildBudgetSnapshot,
  buildBudgetSnapshot as snap,
  numericTokens,
  reanalyzableSections,
  validateReanalysis,
} from "../src/lib/proposal-reanalysis";
import type { ProposalItem, ProposalSection } from "../src/lib/proposal/types";

const item = (id: string, desc: string, price: number, qty = 1, scope = "CFTV IP"): ProposalItem =>
  ({ id, kind: "equipamento", desc, spec: "", unit: "un", qty, price, scope });

const sections: ProposalSection[] = [
  { id: "escopo-cftv", title: "Escopo · CFTV IP", body: "Antes: 2 câmeras.", enabled: true },
  { id: "integracao", title: "Integração entre os escopos", body: "Rede compartilhada.", enabled: true },
  { id: "valor", title: "Valor", body: "Não reescrever", enabled: true, kind: "totals" },
];

test("Fingerprint changes when items or prices change", () => {
  const a = buildBudgetSnapshot([item("1", "Câmera", 1000, 2)], 200000, 190000, 5);
  const b = buildBudgetSnapshot([item("1", "Câmera", 1000, 3)], 300000, 285000, 5);
  assert.notEqual(budgetFingerprint(a), budgetFingerprint(b));
});

test("Only scope and integration sections are reanalyzed", () => {
  assert.deepEqual(reanalyzableSections(sections).map((s) => s.id), ["escopo-cftv", "integracao"]);
});

test("Numeric tokens normalize currency separators without inventing facts", () => {
  assert.deepEqual(numericTokens("R$ 1.290,00 · IP 192.168.1.20 · 4 câmeras"), ["1290.00"]);
});

test("Validation rejects missing items, changed values and dropped sections", () => {
  const budget = snap([item("1", "Câmera IP Bullet 4K", 1290, 2)], 258000, 245100, 5);
  const good = { sections: [
    { id: "escopo-cftv", body: "Foram instaladas 2 un Câmera IP Bullet 4K, unitário R$ 1.290,00, total R$ 2.580,00." },
    { id: "integracao", body: "O escopo utiliza a mesma rede. Subtotal R$ 2.580,00, desconto de 5%, total R$ 2.451,00." },
  ] };
  const result = validateReanalysis(good, reanalyzableSections(sections), budget);
  assert.equal(result.changed.length, 2);
  assert.throws(() => validateReanalysis({ sections: [{ id: "escopo-cftv", body: good.sections[0].body }] }, reanalyzableSections(sections), budget));
  assert.throws(() => validateReanalysis({ sections: good.sections.map((s) => ({ ...s, body: s.body.replace("1.290,00", "1.290,99") })) }, reanalyzableSections(sections), budget));
});

test("Catalog ERP metadata columns exist and old rows remain valid", async () => {
  try {
    const [row] = await db.select().from(catalogItems).limit(1);
    if (!row) return;
    assert.ok("code" in row && "brand" in row && "segment" in row && "tags" in row && "imageUrl" in row && "warranty" in row && "leadTime" in row);
  } catch (error) {
    let current: unknown = error;
    for (let i = 0; i < 6 && current; i++) {
      const obj = current as Record<string, unknown>;
      console.error("DB CAUSE", String(obj.message ?? obj.code ?? current).slice(0, 500));
      current = obj.cause;
    }
    throw error;
  }
});
