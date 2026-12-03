import test from "node:test";
import assert from "node:assert/strict";
import type { ProposalItem } from "../src/db/schema";
import {
  buildScopeGroups,
  duplicateProposalItem,
  insertProposalItem,
  moveProposalItem,
  replaceProposalItem,
} from "../src/lib/proposal-items";

function item(id: string, scope: string, overrides: Partial<ProposalItem> = {}): ProposalItem {
  return {
    id,
    scope,
    kind: "equipamento",
    desc: `Produto ${id}`,
    spec: "Especificação original",
    unit: "un",
    qty: 2,
    cost: 100,
    price: 130,
    catalogId: `catalog-${id}`,
    ...overrides,
  };
}

const catalogProduct = {
  id: "catalog-novo",
  kind: "equipamento",
  description: "Produto novo",
  spec: "Especificação nova",
  unit: "cx",
  supplierPriceCents: 20000,
  priceCents: 20000,
  imageUrl: "https://example.com/produto.png",
};

test("move um produto livremente para antes ou depois de outro no mesmo segmento", () => {
  const original = [item("a", "CFTV"), item("b", "CFTV"), item("c", "CFTV"), item("d", "Rede")];
  const moved = moveProposalItem(original, "a", "c", "after");
  assert.deepEqual(moved.map((row) => row.id), ["b", "c", "a", "d"]);
  assert.deepEqual(original.map((row) => row.id), ["a", "b", "c", "d"]);
  assert.equal(moved.find((row) => row.id === "a")?.scope, "CFTV");
  assert.deepEqual(moveProposalItem(moved, "c", "b", "before").map((row) => row.id), ["c", "b", "a", "d"]);
});

test("arrastar para outro segmento altera apenas o segmento do produto movido", () => {
  const original = [item("a", "CFTV"), item("b", "CFTV"), item("c", "Rede"), item("d", "Rede")];
  const moved = moveProposalItem(original, "a", "d", "before");
  assert.deepEqual(moved.map((row) => row.id), ["b", "c", "a", "d"]);
  assert.deepEqual(buildScopeGroups(moved).map((group) => [group.scope, group.items.map(({ item }) => item.id)]), [
    ["CFTV", ["b"]],
    ["Rede", ["c", "a", "d"]],
  ]);
  assert.equal(moved.find((row) => row.id === "a")?.scope, "Rede");
  assert.equal(moved.find((row) => row.id === "b")?.scope, "CFTV");
});

test("incluir o mesmo produto duas vezes mantém linhas e quantidades independentes", () => {
  const first = item("first", "CFTV", { catalogId: "mesmo-catalogo", qty: 4 });
  const second = item("second", "Rede", { catalogId: "mesmo-catalogo", qty: 7 });
  const result = insertProposalItem([first], second, "Rede");
  assert.equal(result.length, 2);
  assert.equal(result[0].catalogId, result[1].catalogId);
  assert.notEqual(result[0].id, result[1].id);
  assert.deepEqual(result.map((row) => [row.scope, row.qty]), [["CFTV", 4], ["Rede", 7]]);
});

test("duplicar cria uma linha independente imediatamente depois da original", () => {
  const original = [item("a", "CFTV", { qty: 5 }), item("b", "CFTV")];
  const result = duplicateProposalItem(original, "a", "nova-linha");
  assert.deepEqual(result.map((row) => row.id), ["a", "nova-linha", "b"]);
  assert.equal(result[1].qty, 5);
  assert.equal(result[1].catalogId, result[0].catalogId);
  assert.notStrictEqual(result[1], result[0]);
});

test("substituir mantém posição, segmento, quantidade, identidade e preços individuais", () => {
  const original = [
    item("a", "CFTV"),
    item("b", "Controle de Acesso", { qty: 8, markupPct: 20, bdiPct: 10, showImage: false }),
    item("c", "Controle de Acesso"),
  ];
  const result = replaceProposalItem(original, "b", catalogProduct, 30, 0);
  assert.deepEqual(result.map((row) => row.id), ["a", "b", "c"]);
  assert.equal(result[1].scope, "Controle de Acesso");
  assert.equal(result[1].qty, 8);
  assert.equal(result[1].catalogId, "catalog-novo");
  assert.equal(result[1].desc, "Produto novo");
  assert.equal(result[1].cost, 200);
  assert.equal(result[1].price, 264);
  assert.equal(result[1].markupPct, 20);
  assert.equal(result[1].bdiPct, 10);
  assert.equal(result[1].showImage, false);
  assert.equal(result[1].imageUrl, catalogProduct.imageUrl);
  assert.equal(original[1].desc, "Produto b");
});

test("substituição só altera quantidade quando o usuário solicita", () => {
  const original = [item("a", "CFTV", { qty: 5 })];
  const unchanged = replaceProposalItem(original, "a", catalogProduct, 30, 0);
  const adjusted = replaceProposalItem(original, "a", catalogProduct, 30, 0, 3);
  assert.equal(unchanged[0].qty, 5);
  assert.equal(adjusted[0].qty, 3);
  assert.equal(adjusted[0].price, 260);
});

test("alvos inválidos mantêm a lista intacta", () => {
  const original = [item("a", "CFTV"), item("b", "Rede")];
  assert.strictEqual(moveProposalItem(original, "a", "a", "before"), original);
  assert.strictEqual(moveProposalItem(original, "a", "inexistente", "after"), original);
  assert.strictEqual(duplicateProposalItem(original, "a", "b"), original);
  assert.strictEqual(replaceProposalItem(original, "inexistente", catalogProduct, 30, 0), original);
});
