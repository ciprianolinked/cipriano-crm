"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  catalogItems,
  clients,
  contracts,
  followUps,
  proposals,
  serviceOrders,
  settings,
  type ProposalBlock,
  type ProposalItem,
} from "@/db/schema";
import { blocksForType } from "@/lib/domain";
import { defaultBlocksFor } from "@/lib/seed-data";
import { getSettings, nextSequence } from "@/lib/data";

const revalidateAll = () => {
  [
    "/",
    "/crm",
    "/propostas",
    "/clientes",
    "/catalogo",
    "/contratos",
    "/manutencao",
    "/os",
    "/configuracoes",
  ].forEach((p) => revalidatePath(p));
};

/* ------------------------------- settings ------------------------------- */

export async function saveSettings(formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  const int = (k: string) => {
    const n = Number(str(k));
    return Number.isFinite(n) ? n : 15;
  };

  const current = await getSettings();
  await db
    .update(settings)
    .set({
      brandName: str("brandName") || current.brandName,
      legalName: str("legalName") || current.legalName,
      tagline: str("tagline") || current.tagline,
      technicalManager: str("technicalManager") || current.technicalManager,
      managerRole: str("managerRole") || current.managerRole,
      crea: str("crea") || current.crea,
      cnpj: str("cnpj") || current.cnpj,
      whatsapp: str("whatsapp") || current.whatsapp,
      phone: str("phone") || current.phone,
      email: str("email") || current.email,
      site: str("site") || current.site,
      address: str("address") || current.address,
      businessHours: str("businessHours") || current.businessHours,
      defaultValidityDays: int("defaultValidityDays"),
      paymentTerms: str("paymentTerms") || current.paymentTerms,
      deliveryTerm: str("deliveryTerm") || current.deliveryTerm,
      warranty: str("warranty") || current.warranty,
      updatedAt: new Date(),
    })
    .where(eq(settings.id, current.id));

  revalidateAll();
  return { ok: true };
}

export async function saveApiKeys(formData: FormData) {
  const current = await getSettings();
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  await db
    .update(settings)
    .set({
      geminiApiKey: str("geminiApiKey") || null,
      openaiKey: str("openaiKey") || null,
      openaiBaseUrl: str("openaiBaseUrl") || null,
      openaiModel: str("openaiModel") || null,
      updatedAt: new Date(),
    })
    .where(eq(settings.id, current.id));

  revalidatePath("/configuracoes");
  return { ok: true };
}

export async function resetCommercialData() {
  await db.delete(followUps);
  await db.delete(contracts);
  await db.delete(serviceOrders);
  await db.delete(proposals);
  await db.delete(clients);
  revalidateAll();
  return { ok: true };
}

/* -------------------------------- clients ------------------------------- */

export async function saveClient(formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  const id = str("id");
  const name = str("name");
  if (!name) return { ok: false, error: "Informe o nome do cliente." };

  const payload = {
    name,
    legalName: str("legalName") || null,
    cnpj: str("cnpj") || null,
    contactName: str("contactName") || null,
    phone: str("phone") || null,
    email: str("email") || null,
    city: str("city") || null,
    state: str("state") || null,
    address: str("address") || null,
    notes: str("notes") || null,
  };

  if (id) {
    await db.update(clients).set(payload).where(eq(clients.id, id));
  } else {
    await db.insert(clients).values(payload);
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteClient(id: string) {
  await db.delete(clients).where(eq(clients.id, id));
  revalidateAll();
  return { ok: true };
}

/* ------------------------------- propostas ------------------------------ */

const parseItems = (raw: FormDataEntryValue | null): ProposalItem[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, index) => ({
      id: item.id ?? `item-${index}-${Date.now()}`,
      catalogId: item.catalogId ?? null,
      description: String(item.description ?? ""),
      spec: item.spec ?? undefined,
      unit: String(item.unit ?? "UN"),
      quantity: Number(item.quantity ?? 1) || 0,
      unitPrice: Number(item.unitPrice ?? 0) || 0,
      total: Number(item.total ?? 0) || 0,
      group: item.group ?? undefined,
    }));
  } catch {
    return [];
  }
};



export async function createProposal(formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  const int = (k: string, fallback: number) => {
    const n = Number(str(k));
    return Number.isFinite(n) && str(k) !== "" ? n : fallback;
  };
  const bool = (k: string) => formData.get(k) === "on" || str(k) === "true";

  const clientId = str("clientId");
  const clientName = str("clientName");
  if (!clientId || !clientName) return { ok: false, error: "Selecione o cliente." };

  const cfg = await getSettings();
  const seq = await nextSequence("proposal");
  const number = `${seq.prefix}${String(seq.next).padStart(4, "0")}`;

  const items = parseItems(formData.get("items"));
  const equipmentTotal = items.reduce((acc, i) => acc + i.total, 0);
  const miscPercent = int("miscPercent", 6);
  const infraPercent = int("infraPercent", 8);
  const marginPercent = int("marginPercent", 18);
  const laborValue = int("laborValue", 0);

  const misc = (equipmentTotal * miscPercent) / 100;
  const infra = (equipmentTotal * infraPercent) / 100;
  const margin = (equipmentTotal * marginPercent) / 100;
  const value = equipmentTotal + misc + infra + margin + laborValue;

  const issueDate = str("issueDate") || new Date().toISOString().slice(0, 10);
  const validityDays = int("validityDays", cfg.defaultValidityDays);
  const validUntil = new Date(`${issueDate}T12:00:00`);
  validUntil.setDate(validUntil.getDate() + validityDays);

  const type = str("type") || "completa";
  const stage = str("stage") || "novo";
  const nextAction = str("nextAction") || null;
  const nextActionDueRaw = str("nextActionDue");

  const [created] = await db
    .insert(proposals)
    .values({
      number,
      clientId,
      clientName,
      contactName: str("contactName") || null,
      clientSegment: str("clientSegment") || null,
      type,
      stage,
      value,
      monthlyValue: int("monthlyValue", 0),
      issueDate,
      validUntil: validUntil.toISOString().slice(0, 10),
      validityDays,
      nextAction,
      nextActionDue: nextActionDueRaw ? new Date(nextActionDueRaw) : null,
      lastActivityAt: new Date(),
      location: str("location") || null,
      priority: str("priority") || "normal",
      briefing: str("briefing") || null,
      includeArt: bool("includeArt"),
      includeComodato: bool("includeComodato"),
      paymentEntryPercent: int("paymentEntryPercent", 40),
      installments: int("installments", 12),
      miscPercent,
      infraPercent,
      marginPercent,
      laborValue,
      cameras: int("cameras", 0),
      doors: int("doors", 0),
      perimeter: int("perimeter", 0),
      segment: str("segment") || null,
      tags: str("tags") ? str("tags").split(",").map((t) => t.trim()).filter(Boolean) : [],
      items,
      equipmentTotal,
      blocks: defaultBlocksFor(type),
      revision: "R01",
    })
    .returning({ id: proposals.id });

  if (str("createContract") === "on") {
    await db.insert(contracts).values({
      proposalId: created.id,
      clientId,
      kind: type === "produtos_servicos" ? "fornecimento" : "servicos",
      title: `${type === "produtos_servicos" ? "Fornecimento" : "Serviços"} — ${clientName} · ${number} / R01`,
      object: str("briefing") || null,
      monthlyValue: int("monthlyValue", 0),
      indexCode: "IPCA",
      startDate: issueDate,
      nextAdjustment: new Date(new Date(`${issueDate}T12:00:00`).setFullYear(new Date(issueDate).getFullYear() + 1))
        .toISOString()
        .slice(0, 10),
      status: "rascunho",
    });
  }

  revalidateAll();
  redirect(`/propostas/${created.id}`);
}

export async function updateProposalStage(id: string, stage: string) {
  const patch: Partial<typeof proposals.$inferInsert> = { stage, lastActivityAt: new Date() };
  if (stage === "proposta") {
    const due = new Date();
    due.setDate(due.getDate() + 2);
    due.setHours(17, 37, 0, 0);
    patch.nextAction = "Follow-up D+2: confirmar recebimento e identificar o decisor.";
    patch.nextActionDue = due;
    await db.insert(followUps).values({
      proposalId: id,
      title: patch.nextAction,
      detail: "Agendado automaticamente ao mover para “Proposta enviada”.",
      dueAt: due,
    });
  }
  if (stage === "negociacao") {
    const due = new Date();
    due.setDate(due.getDate() + 5);
    patch.nextAction = "D+5: enviar um dado novo (cronograma, laudo, ART).";
    patch.nextActionDue = due;
  }
  if (stage === "ganho" || stage === "perdido") {
    patch.nextAction = null;
    patch.nextActionDue = null;
    await db
      .update(followUps)
      .set({ doneAt: new Date() })
      .where(eq(followUps.proposalId, id));
  }

  await db.update(proposals).set(patch).where(eq(proposals.id, id));
  revalidateAll();
  return { ok: true };
}

export async function setProposalLostReason(id: string, reason: string) {
  await db
    .update(proposals)
    .set({ lostReason: reason || null, stage: "perdido", nextAction: null, nextActionDue: null })
    .where(eq(proposals.id, id));
  revalidateAll();
  return { ok: true };
}

export async function archiveProposal(id: string, archived: boolean) {
  await db.update(proposals).set({ status: archived ? "arquivada" : "ativo" }).where(eq(proposals.id, id));
  revalidateAll();
  return { ok: true };
}

export async function saveProposalMeta(id: string, formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  await db
    .update(proposals)
    .set({
      nextAction: str("nextAction") || null,
      nextActionDue: str("nextActionDue") ? new Date(str("nextActionDue")) : null,
      priority: str("priority") || "normal",
      briefing: str("briefing") || null,
      location: str("location") || null,
      contactName: str("contactName") || null,
      tags: str("tags") ? str("tags").split(",").map((t) => t.trim()).filter(Boolean) : [],
      lastActivityAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(proposals.id, id));
  revalidateAll();
  return { ok: true };
}

export async function saveProposalBlocks(id: string, blocks: ProposalBlock[]) {
  await db.update(proposals).set({ blocks, updatedAt: new Date() }).where(eq(proposals.id, id));
  revalidatePath(`/propostas/${id}`);
  return { ok: true };
}

export async function saveProposalItems(id: string, items: ProposalItem[]) {
  const equipmentTotal = items.reduce((acc, i) => acc + i.total, 0);
  const [row] = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
  if (!row) return { ok: false, error: "Proposta não encontrada." };

  const misc = (equipmentTotal * row.miscPercent) / 100;
  const infra = (equipmentTotal * row.infraPercent) / 100;
  const margin = (equipmentTotal * row.marginPercent) / 100;
  const value = equipmentTotal + misc + infra + margin + row.laborValue;

  await db
    .update(proposals)
    .set({ items, equipmentTotal, value, updatedAt: new Date(), lastActivityAt: new Date() })
    .where(eq(proposals.id, id));

  revalidateAll();
  return { ok: true };
}

export async function duplicateProposal(id: string) {
  const [row] = await db.select().from(proposals).where(eq(proposals.id, id)).limit(1);
  if (!row) return { ok: false, error: "Proposta não encontrada." };

  const seq = await nextSequence("proposal");
  const number = `${seq.prefix}${String(seq.next).padStart(4, "0")}`;
  const [created] = await db
    .insert(proposals)
    .values({
      ...row,
      id: undefined,
      number,
      stage: "novo",
      status: "ativo",
      revision: "R01",
      nextAction: "Revisar proposta e enviar ao cliente hoje.",
      nextActionDue: new Date(Date.now() + 86_400_000),
      issueDate: new Date().toISOString().slice(0, 10),
      duplicatedFromId: id,
      osId: null,
      blocks: blocksForType(row.type).map((b, i) => ({
        id: b.id,
        title: b.title,
        body: row.blocks[i]?.body ?? defaultBlocksFor(row.type)[i]?.body ?? "",
      })),
      createdAt: new Date(),
      updatedAt: new Date(),
      lastActivityAt: new Date(),
    } as typeof proposals.$inferInsert)
    .returning({ id: proposals.id });

  revalidateAll();
  return { ok: true, id: created.id };
}

/* ------------------------------ follow-ups ------------------------------ */

export async function createFollowUp(proposalId: string, title: string, dueAt: string) {
  if (!title) return { ok: false, error: "Descreva a próxima ação." };
  const due = dueAt ? new Date(dueAt) : new Date(Date.now() + 2 * 86_400_000);
  await db.insert(followUps).values({ proposalId, title, dueAt: due });
  await db
    .update(proposals)
    .set({ nextAction: title, nextActionDue: due, lastActivityAt: new Date() })
    .where(eq(proposals.id, proposalId));
  revalidateAll();
  return { ok: true };
}

export async function completeFollowUp(id: string) {
  await db.update(followUps).set({ doneAt: new Date() }).where(eq(followUps.id, id));
  revalidateAll();
  return { ok: true };
}

export async function deleteFollowUp(id: string) {
  await db.delete(followUps).where(eq(followUps.id, id));
  revalidateAll();
  return { ok: true };
}

/* -------------------------------- catálogo ------------------------------ */

export async function saveCatalogItem(formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  const num = (k: string, fallback = 0) => {
    const n = Number(String(formData.get(k) ?? "").replace(",", "."));
    return Number.isFinite(n) && String(formData.get(k) ?? "").trim() !== "" ? n : fallback;
  };
  const id = str("id");
  const description = str("description");
  if (!description) return { ok: false, error: "Informe a descrição do item." };

  const payload = {
    description,
    brand: str("brand") || null,
    segment: str("segment") || null,
    category: str("category") || null,
    unit: str("unit") || "UN",
    supplier: str("supplier") || null,
    spec: str("spec") || null,
    bdi: num("bdi", 18),
    costPrice: num("costPrice"),
    salePrice: num("salePrice"),
    imageUrl: str("imageUrl") || null,
    active: formData.get("active") !== "false",
  };

  if (id) {
    await db.update(catalogItems).set(payload).where(eq(catalogItems.id, id));
    revalidatePath("/catalogo");
    return { ok: true, id };
  }

  const existing = await db.select({ code: catalogItems.code }).from(catalogItems);
  const nextCode =
    existing.reduce((acc, r) => {
      const n = Number(String(r.code ?? "").replace(/\D/g, ""));
      return Number.isFinite(n) ? Math.max(acc, n) : acc;
    }, 0) + 1;

  const [created] = await db
    .insert(catalogItems)
    .values({ ...payload, code: str("code") || `CAT-${String(nextCode).padStart(4, "0")}` })
    .returning({ id: catalogItems.id });

  revalidatePath("/catalogo");
  return { ok: true, id: created.id };
}

export async function toggleCatalogItem(id: string, active: boolean) {
  await db.update(catalogItems).set({ active }).where(eq(catalogItems.id, id));
  revalidatePath("/catalogo");
  return { ok: true };
}

export async function deleteCatalogItem(id: string) {
  await db.delete(catalogItems).where(eq(catalogItems.id, id));
  revalidatePath("/catalogo");
  return { ok: true };
}

/* ------------------------------- contratos ------------------------------ */

export async function saveContract(formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  const num = (k: string, fallback = 0) => {
    const n = Number(String(formData.get(k) ?? "").replace(",", "."));
    return Number.isFinite(n) && str(k) !== "" ? n : fallback;
  };
  const id = str("id");
  const title = str("title");
  if (!title) return { ok: false, error: "Informe o título do contrato." };

  const payload = {
    proposalId: str("proposalId") || null,
    clientId: str("clientId") || null,
    kind: str("kind") || "manutencao",
    title,
    object: str("object") || null,
    monthlyValue: num("monthlyValue"),
    indexCode: str("indexCode") || "IPCA",
    startDate: str("startDate") || null,
    nextAdjustment: str("nextAdjustment") || null,
    status: str("status") || "rascunho",
    notes: str("notes") || null,
  };

  if (id) {
    await db.update(contracts).set(payload).where(eq(contracts.id, id));
    revalidatePath("/manutencao");
    revalidatePath(`/manutencao/${id}`);
    revalidatePath("/contratos");
    return { ok: true, id };
  }

  const [created] = await db.insert(contracts).values(payload).returning({ id: contracts.id });
  revalidatePath("/manutencao");
  revalidatePath("/contratos");
  return { ok: true, id: created.id };
}

export async function deleteContract(id: string) {
  await db.delete(contracts).where(eq(contracts.id, id));
  revalidatePath("/manutencao");
  revalidatePath("/contratos");
  return { ok: true };
}

/* --------------------------- ordens de serviço --------------------------- */

export async function saveServiceOrder(formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  const num = (k: string, fallback = 0) => {
    const n = Number(String(formData.get(k) ?? "").replace(",", "."));
    return Number.isFinite(n) && str(k) !== "" ? n : fallback;
  };
  const id = str("id");
  const clientName = str("clientName");
  const request = str("request");
  if (!clientName) return { ok: false, error: "Informe o cliente." };
  if (!request) return { ok: false, error: "Descreva a solicitação ou defeito relatado." };

  const partsRaw = parseItems(formData.get("parts"));
  const partsValue = partsRaw.reduce((acc, i) => acc + i.total, 0);
  const laborValue = num("laborValue");

  const payload = {
    proposalId: str("proposalId") || null,
    clientId: str("clientId") || null,
    clientName,
    contactName: str("contactName") || null,
    phone: str("phone") || null,
    email: str("email") || null,
    location: str("location") || null,
    technician: str("technician") || null,
    kind: str("kind") || "instalacao",
    priority: str("priority") || "normal",
    status: str("status") || "aberta",
    scheduledAt: str("scheduledAt") ? new Date(str("scheduledAt")) : null,
    request,
    diagnosis: str("diagnosis") || null,
    solution: str("solution") || null,
    laborValue,
    partsValue,
    items: partsRaw.map((i) => ({
      id: i.id,
      description: i.description,
      quantity: i.quantity,
      unit: i.unit,
      unitPrice: i.unitPrice,
      total: i.total,
    })),
    notes: str("notes") || null,
    updatedAt: new Date(),
  };

  if (id) {
    await db.update(serviceOrders).set(payload).where(eq(serviceOrders.id, id));
    revalidatePath("/os");
    revalidatePath(`/os/${id}`);
    revalidatePath("/");
    return { ok: true, id };
  }

  const seq = await nextSequence("os");
  const [created] = await db
    .insert(serviceOrders)
    .values({ ...payload, number: `${seq.prefix}${String(seq.next).padStart(4, "0")}` })
    .returning({ id: serviceOrders.id });

  revalidatePath("/os");
  revalidatePath("/");
  return { ok: true, id: created.id };
}

export async function updateServiceOrderStatus(id: string, status: string) {
  const patch: Partial<typeof serviceOrders.$inferInsert> = { status, updatedAt: new Date() };
  if (status === "em_campo") patch.startedAt = new Date();
  if (status === "concluida") patch.finishedAt = new Date();
  await db.update(serviceOrders).set(patch).where(eq(serviceOrders.id, id));
  revalidatePath("/os");
  revalidatePath(`/os/${id}`);
  return { ok: true };
}

export async function generateBudgetFromOS(osId: string) {
  const [os] = await db.select().from(serviceOrders).where(eq(serviceOrders.id, osId)).limit(1);
  if (!os) return { ok: false, error: "OS não encontrada." };
  if (!os.clientId) return { ok: false, error: "A OS precisa de um cliente cadastrado." };

  const seq = await nextSequence("proposal");
  const number = `${seq.prefix}${String(seq.next).padStart(4, "0")}`;
  const issueDate = new Date().toISOString().slice(0, 10);
  const validUntil = new Date();
  validUntil.setDate(validUntil.getDate() + 15);

  const items: ProposalItem[] = os.items.map((i) => ({
    id: i.id,
    description: i.description,
    unit: i.unit,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    total: i.total,
    group: "Peças e materiais",
  }));
  items.push({
    id: `labor-${Date.now()}`,
    description: "Mão de obra técnica",
    unit: "SV",
    quantity: 1,
    unitPrice: os.laborValue,
    total: os.laborValue,
    group: "Serviços",
  });

  const total = os.partsValue + os.laborValue;

  const [created] = await db
    .insert(proposals)
    .values({
      number,
      clientId: os.clientId,
      clientName: os.clientName,
      contactName: os.contactName,
      type: "produtos_servicos",
      stage: "novo",
      value: total,
      equipmentTotal: os.partsValue,
      laborValue: os.laborValue,
      issueDate,
      validUntil: validUntil.toISOString().slice(0, 10),
      validityDays: 15,
      location: os.location,
      briefing: `Orçamento gerado automaticamente a partir da OS ${os.number}.`,
      items,
      blocks: defaultBlocksFor("produtos_servicos"),
      osId,
      nextAction: "Aguardando aprovação do orçamento pelo cliente.",
      nextActionDue: new Date(Date.now() + 5 * 86_400_000),
      lastActivityAt: new Date(),
    })
    .returning({ id: proposals.id });

  await db
    .update(serviceOrders)
    .set({
      budgetProposalId: created.id,
      status: "aguardando_aprovacao",
      partsValue: os.partsValue,
      updatedAt: new Date(),
    })
    .where(eq(serviceOrders.id, osId));

  revalidateAll();
  return { ok: true, id: created.id, number };
}

export async function deleteServiceOrder(id: string) {
  await db.delete(serviceOrders).where(eq(serviceOrders.id, id));
  revalidatePath("/os");
  revalidatePath("/");
  return { ok: true };
}
