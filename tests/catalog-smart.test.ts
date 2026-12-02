import assert from "node:assert/strict";
import test from "node:test";
import {
  findSimilarCatalogConflict,
  generateCatalogCode,
  inferCatalogAttributes,
} from "../src/lib/catalog-smart";
import { catalogToItem } from "../src/lib/proposal/pricing";

test("generateCatalogCode creates sequential SKUs by discipline prefix", () => {
  const c1 = generateCatalogCode({ kind: "equipamento", category: "CFTV", description: "Câmera IP Bullet 4K" }, []);
  assert.equal(c1, "CAM-0001");
  const c2 = generateCatalogCode({ kind: "equipamento", category: "CFTV", description: "Câmera Dome" }, ["CAM-0001", "CAM-0004"]);
  assert.equal(c2, "CAM-0005");
  const s1 = generateCatalogCode({ kind: "servico", description: "Instalação técnica" }, []);
  assert.equal(s1, "SRV-0001");
});

test("findSimilarCatalogConflict blocks equal or similar products without distinct model", () => {
  const existing = [
    {
      id: "1",
      code: "CAM-0001",
      description: "Câmera IP Bullet 4K ColorVu",
      model: "DS-2CD2087G2",
      active: true,
    },
  ];

  // Exatamente igual -> bloqueia
  const exact = findSimilarCatalogConflict(
    { description: "Camera IP Bullet 4K ColorVu", active: true },
    existing,
  );
  assert.ok(exact);
  assert.equal(exact.reason, "same_or_similar");

  // Semelhante (plural / variação mínima sem novo modelo) -> bloqueia
  const similar = findSimilarCatalogConflict(
    { description: "Câmeras IP Bullet 4K ColorVu", active: true },
    existing,
  );
  assert.ok(similar);

  // Mesmo código -> bloqueia
  const dupCode = findSimilarCatalogConflict(
    { code: "CAM-0001", description: "Outro equipamento qualquer", active: true },
    existing,
  );
  assert.ok(dupCode);
  assert.equal(dupCode.reason, "duplicate_code");
});

test("findSimilarCatalogConflict allows same product name when model is different", () => {
  const existing = [
    {
      id: "1",
      code: "CAM-0001",
      description: "Câmera IP Bullet 4K",
      model: "DS-2CD2087G2",
      active: true,
    },
  ];

  // Mesmo nome, modelo explícito diferente -> permitido!
  const diffExplicit = findSimilarCatalogConflict(
    { description: "Câmera IP Bullet 4K", model: "VIP 3430 B", active: true },
    existing,
  );
  assert.equal(diffExplicit, null);

  // Mesmo modelo -> bloqueia!
  const sameModel = findSimilarCatalogConflict(
    { description: "Câmera IP Bullet 4K", model: "DS-2CD2087G2", active: true },
    existing,
  );
  assert.ok(sameModel);
});

test("inferCatalogAttributes fills brand, model, segment, spec and SKU", () => {
  const filled = inferCatalogAttributes(
    { description: "Switch Intelbras SF 2400 PoE" },
    ["RED-0001"],
  );
  assert.equal(filled.brand, "Intelbras");
  assert.match(filled.model, /SF\s*2400/i);
  assert.equal(filled.segment, "Rede e Infraestrutura");
  assert.equal(filled.code, "RED-0002");
  assert.ok(filled.spec.length > 15);
});

test("catalogToItem respects chosen scope and image toggle", () => {
  const entry = {
    kind: "equipamento",
    category: "CFTV",
    segment: "CFTV IP",
    brand: "Hikvision",
    model: "DS-2CD2087",
    description: "Câmera Bullet",
    spec: "PoE",
    unit: "un",
    priceCents: 100000,
    imageUrl: "https://exemplo.com/cam.png",
  };
  const withImg = catalogToItem(entry, 2, { targetScope: "Controle de Acesso", includeImage: true });
  assert.equal(withImg.scope, "Controle de Acesso");
  assert.equal(withImg.showImage, true);
  assert.equal(withImg.imageUrl, "https://exemplo.com/cam.png");

  const withoutImg = catalogToItem(entry, 1, { includeImage: false });
  assert.equal(withoutImg.scope, "CFTV IP");
  assert.equal(withoutImg.showImage, false);
});
