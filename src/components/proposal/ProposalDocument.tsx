import "./doc.css";
import { useRef, useState, type DragEvent, type PointerEvent } from "react";
import { brl, fmtDate } from "@/lib/brand";
import { LogoMark } from "@/components/ui/Logo";
import { InlineArea, InlineNumber, InlineText } from "@/components/ui/Inline";
import type { ProposalImage } from "@/components/proposal/ProposalImages";
import { extractDroppedImages } from "@/lib/realtime-sync";
import { calcTotals, typeLabels } from "@/lib/proposal/catalog";
import type {
  ProposalItem,
  ProposalSection,
  ProposalType,
  SectionTableRow,
  ValueBlockConfig,
} from "@/lib/proposal/types";
import { isMaintenanceProposal, maintenanceSummary } from "@/lib/proposal/maintenance-plan";
import { clampEntryPct, clampInstallments, MAX_INSTALLMENTS, resolveValueBlock } from "@/lib/proposal/value-block";

export type DocSettings = {
  companyName: string;
  legalName: string;
  tagline: string;
  director: string;
  role: string;
  phone: string;
  landline: string;
  email: string;
  site: string;
  address: string;
  cnpj: string;
  crea: string;
  hours: string;
};

export type DocData = {
  number: string;
  type: ProposalType | string;
  clientName: string;
  contact: string | null;
  clientEmail: string | null;
  site: string | null;
  issuedAt: string | Date;
  validityDays: number;
  discountPct: number;
  items: ProposalItem[];
  sections: ProposalSection[];
  paymentTerms: string | null;
  deliveryTime: string | null;
  warranty: string | null;
  artIncluded: boolean;
  briefing?: Record<string, unknown> | null;
  images?: ProposalImage[];
};

/** Ações de edição direta. Quando informado, todo texto do documento vira editável. */
export type DocEdit = {
  section: (id: string, patch: Partial<ProposalSection>) => void;
  row: (sectionId: string, index: number, patch: Partial<SectionTableRow>) => void;
  proposal: (patch: Partial<DocData>) => void;
  value: (patch: Partial<ValueBlockConfig>) => void;
  item: (id: string, patch: Partial<ProposalItem>) => void;
  briefing: (patch: Record<string, unknown>) => void;
  addRow: (sectionId: string) => void;
  removeRow: (sectionId: string, index: number) => void;
  dropImages?: (files: File[], options?: { scope?: string; linkToScopeSection?: boolean }) => void;
  imagePatch?: (imageId: string, patch: Partial<ProposalImage>, commit?: boolean) => void;
  imageRemove?: (imageId: string) => void;
};

function Body({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <>
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div className="cip-space" key={i} />;
        if (/^[•\-–]\s+/.test(line)) {
          return (
            <div className="cip-b" key={i}>
              <span className="cip-b-marker">▸</span>
              <span>{line.replace(/^[•\-–]\s+/, "")}</span>
            </div>
          );
        }
        if (/^\d+\.\s/.test(line)) {
          return (
            <div className="cip-b" key={i}>
              <span className="cip-b-marker">{line.split(".")[0]}.</span>
              <span>{line.replace(/^\d+\.\s/, "")}</span>
            </div>
          );
        }
        return (
          <p className="cip-p" key={i}>
            {line}
          </p>
        );
      })}
    </>
  );
}

function ItemsTable({ items, edit }: { items: ProposalItem[]; edit?: DocEdit }) {
  // Quando o item traz escopo (proposta igualada ao concorrente), agrupa por disciplina.
  const hasScope = items.some((item) => Boolean(item.scope));
  const groups: { key: string; label: string; rows: ProposalItem[] }[] = [];
  if (hasScope) {
    for (const item of items) {
      const label = item.scope?.trim() || "Itens Complementares";
      const key = `scope-${label}`;
      const existing = groups.find((group) => group.key === key);
      if (existing) existing.rows.push(item);
      else groups.push({ key, label, rows: [item] });
    }
  } else {
    groups.push(
      { key: "equipamento", label: "Equipamentos", rows: items.filter((item) => item.kind === "equipamento") },
      { key: "servico", label: "Serviços", rows: items.filter((item) => item.kind === "servico") },
    );
  }
  return (
    <>
      {groups.map((group) => {
        const rows = group.rows;
        if (rows.length === 0) return null;
        const total = rows.reduce((acc, item) => acc + item.qty * item.price, 0);
        return (
          <div key={group.key} style={{ marginTop: 6 }}>
            <div className="cip-group">{group.label}</div>
            <table className="cip-table">
              <thead>
                <tr>
                  <th style={{ width: "46%" }}>Descrição / especificação</th>
                  <th style={{ width: "9%" }}>Un.</th>
                  <th className="num" style={{ width: "8%" }}>Qtd.</th>
                  <th className="num" style={{ width: "17%" }}>Unitário</th>
                  <th className="num" style={{ width: "20%" }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                        {item.showImage && item.imageUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.imageUrl}
                            alt={item.desc}
                            style={{
                              width: 54,
                              height: 44,
                              objectFit: "contain",
                              border: "1px solid #d5deea",
                              borderRadius: 3,
                              padding: 2,
                              background: "#ffffff",
                              flexShrink: 0,
                            }}
                          />
                        ) : null}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <InlineText
                            editable={Boolean(edit)}
                            className="cip-item-title"
                            value={item.desc}
                            onChange={edit && ((v) => edit.item(item.id, { desc: v }))}
                          />
                          <InlineText
                            editable={Boolean(edit)}
                            className="cip-item-spec"
                            value={item.spec}
                            placeholder="Especificação técnica"
                            onChange={edit && ((v) => edit.item(item.id, { spec: v }))}
                          />
                          {edit && item.imageUrl ? (
                            <button
                              type="button"
                              className="cip-edit-control cip-mini-remove"
                              style={{ marginTop: 4 }}
                              onClick={() => edit.item(item.id, { showImage: !item.showImage })}
                            >
                              {item.showImage ? "ocultar foto" : "mostrar foto"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td>
                      <InlineText
                        editable={Boolean(edit)}
                        value={item.unit}
                        placeholder="un"
                        onChange={edit && ((v) => edit.item(item.id, { unit: v }))}
                      />
                    </td>
                    <td className="num">
                      <InlineNumber
                        editable={Boolean(edit)}
                        value={item.qty}
                        min={0}
                        align="right"
                        onChange={edit && ((v) => edit.item(item.id, { qty: v }))}
                      />
                    </td>
                    <td className="num">
                      {edit ? (
                        <InlineNumber
                          editable
                          value={item.price}
                          min={0}
                          step={0.01}
                          align="right"
                          className="cip-inline-price"
                          onChange={(v) => edit.item(item.id, { price: v })}
                        />
                      ) : (
                        brl(item.price)
                      )}
                    </td>
                    <td className="num">{brl(item.price * item.qty)}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td colSpan={4}>Subtotal · {group.label}</td>
                  <td className="num">{brl(total)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}

/** Lê as condições do corpo: parágrafos introdutórios e linhas "• Rótulo: valor". */
function parseConditions(
  section: ProposalSection,
  proposal: DocData,
  maintenance: boolean,
): { intro: string[]; rows: [string, string][] } {
  const intro: string[] = [];
  const rows: [string, string][] = [];
  for (const raw of section.body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const isBullet = /^[•\-–]\s*/.test(line);
    const clean = line.replace(/^[•\-–]\s*/, "").trim();
    const separator = clean.indexOf(":");
    if (isBullet && separator > 0) {
      rows.push([clean.slice(0, separator).trim(), clean.slice(separator + 1).trim()]);
    } else if (isBullet) {
      rows.push(["", clean]);
    } else {
      intro.push(clean);
    }
  }
  if (!rows.length) {
    const payment = intro.length ? intro.join(" ") : proposal.paymentTerms || "A combinar";
    intro.length = 0;
    rows.push(
      ["Pagamento", payment],
      [maintenance ? "Serviços recorrentes" : "Execução", proposal.deliveryTime || "A combinar"],
      ["Garantia", proposal.warranty || "A combinar"],
      ["Validade", `${proposal.validityDays} dias corridos a partir da emissão`],
    );
  }
  return { intro, rows };
}

function ConditionsBlock({
  section,
  proposal,
  maintenance,
  edit,
}: {
  section: ProposalSection;
  proposal: DocData;
  maintenance: boolean;
  edit?: DocEdit;
}) {
  const { intro, rows } = parseConditions(section, proposal, maintenance);

  if (!edit) {
    return (
      <>
        {intro.map((line, i) => (
          <p className="cip-p" key={i}>
            {line}
          </p>
        ))}
        <div className="cip-terms" style={{ marginTop: 6 }}>
          {rows.map(([label, value], i) => (
            <div className="cip-term-row" key={i}>
              <b>{label}</b>
              <span>{value}</span>
            </div>
          ))}
        </div>
      </>
    );
  }

  // Edição direta: cada linha é reescrita no corpo do bloco, mantendo o formato "• Rótulo: valor".
  const commit = (nextIntro: string[], nextRows: [string, string][]) =>
    edit.section(section.id, {
      body: [
        ...nextIntro,
        ...nextRows.map(([label, value]) => (label ? `• ${label}: ${value}` : `• ${value}`)),
      ].join("\n"),
    });

  return (
    <>
      <InlineArea
        editable
        value={intro.join("\n")}
        placeholder="Texto introdutório das condições"
        onChange={(v) => commit(v.split("\n"), rows)}
      />
      <div className="cip-terms" style={{ marginTop: 6 }}>
        {rows.map(([label, value], i) => (
          <div className="cip-term-row cip-term-row-edit" key={i}>
            <b>
              <InlineText
                editable
                value={label}
                placeholder="Condição"
                onChange={(v) => commit(intro, rows.map((r, j) => (j === i ? [v, r[1]] : r)))}
              />
            </b>
            <span className="cip-term-value">
              <InlineText
                editable
                value={value}
                onChange={(v) => commit(intro, rows.map((r, j) => (j === i ? [r[0], v] : r)))}
              />
              <button
                type="button"
                className="no-print cip-mini-remove"
                title="Remover condição"
                onClick={() => commit(intro, rows.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </span>
          </div>
        ))}
        <button
          type="button"
          className="no-print cip-add-row"
          onClick={() => commit(intro, [...rows, ["Nova condição", "Descreva a condição"]])}
        >
          + adicionar condição
        </button>
      </div>
    </>
  );
}

export function ProposalDocument({
  proposal,
  settings,
  edit,
}: {
  proposal: DocData;
  settings: DocSettings;
  edit?: DocEdit;
}) {
  const editable = Boolean(edit);
  const maintenance = isMaintenanceProposal(proposal.briefing);
  const monthly = maintenanceSummary(proposal.items, proposal.discountPct, proposal.briefing);
  const valueBlock = resolveValueBlock({
    briefing: proposal.briefing,
    maintenance,
    itemCount: proposal.items.length,
    discountPct: proposal.discountPct,
    months: monthly.months,
  });
  const totals = calcTotals(proposal.items, proposal.discountPct, valueBlock.installments);
  const enabled = proposal.sections.filter((s) => s.enabled);
  const briefing = (proposal.briefing ?? {}) as Record<string, unknown>;
  const customKicker = typeof briefing.customKicker === "string" ? briefing.customKicker : "";
  const kickerDefault = maintenance
    ? "Proposta de manutenção mensal"
    : typeLabels[(proposal.type as ProposalType) ?? "completa"] ?? "Proposta comercial";
  const sigCipriano =
    typeof briefing.signatureCipriano === "string" && briefing.signatureCipriano
      ? briefing.signatureCipriano
      : `${settings.legalName} · ${settings.director}`;
  const sigClient =
    typeof briefing.signatureClient === "string" && briefing.signatureClient
      ? briefing.signatureClient
      : `${proposal.clientName} · responsável pelo aceite`;

  const entry = clampEntryPct(valueBlock.entryPct);
  const installments = clampInstallments(valueBlock.installments);
  const total = maintenance ? totals.totalCents : totals.totalCents;
  const entryCents = Math.round((total * entry) / 100);
  const perInstallment = Math.round(total / installments);

  const setValue = edit ? (patch: Partial<ValueBlockConfig>) => edit.value(patch) : undefined;

  const [dragTargetSection, setDragTargetSection] = useState<string | null>(null);
  const figActionRef = useRef<{
    id: string;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    initX: number;
    initW: number;
    initH: number;
  } | null>(null);

  const visibleImages = (proposal.images ?? []).filter((image) => image.includeInPdf);
  const scopeImages = (scope: string) => visibleImages.filter((image) => image.linkToScopeSection && image.scope === scope);
  const galleryImages = visibleImages.filter((image) => !image.linkToScopeSection);

  function onFigureDown(event: PointerEvent, image: ProposalImage, mode: "move" | "resize") {
    if (!edit?.imagePatch) return;
    event.preventDefault();
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    figActionRef.current = {
      id: image.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      initX: image.x || 0,
      initW: image.width || 420,
      initH: image.height || 260,
    };
  }

  function onFigureMove(event: PointerEvent) {
    const act = figActionRef.current;
    if (!act || !edit?.imagePatch) return;
    const dx = event.clientX - act.startX;
    const dy = event.clientY - act.startY;
    if (act.mode === "move") {
      const maxOffset = Math.max(0, 700 - act.initW);
      const nextX = Math.max(0, Math.min(maxOffset, Math.round(act.initX + dx)));
      edit.imagePatch(act.id, { x: nextX }, false);
    } else {
      const nextW = Math.max(90, Math.min(700, Math.round(act.initW + dx)));
      const nextH = Math.max(60, Math.min(780, Math.round(act.initH + dy)));
      edit.imagePatch(act.id, { width: nextW, height: nextH }, false);
    }
  }

  function onFigureUp() {
    const act = figActionRef.current;
    if (!act || !edit?.imagePatch) return;
    figActionRef.current = null;
    const latest = (proposal.images ?? []).find((img) => img.id === act.id);
    if (latest) {
      edit.imagePatch(
        act.id,
        act.mode === "move" ? { x: latest.x } : { width: latest.width, height: latest.height },
        true,
      );
    }
  }

  const imageFigure = (image: ProposalImage, index: number) => {
    const widthPx = Math.max(90, Math.min(700, image.width || 420));
    const offsetPx = Math.max(0, Math.min(Math.max(0, 700 - widthPx), image.x || 0));
    return (
      <figure
        key={image.id}
        className={`cip-figure ${editable ? "cip-figure-editable" : ""}`}
        style={{
          width: `${widthPx}px`,
          maxWidth: "100%",
          marginLeft: `${offsetPx}px`,
          position: "relative",
        }}
        onPointerMove={editable ? onFigureMove : undefined}
        onPointerUp={editable ? onFigureUp : undefined}
      >
        <div
          style={{ cursor: editable ? "grab" : "default", position: "relative" }}
          onPointerDown={editable ? (e) => onFigureDown(e, image, "move") : undefined}
          title={editable ? "Arraste para mover a imagem na folha" : undefined}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={image.caption || image.fileName}
            draggable={false}
            className="cip-figure-img"
            style={{
              height: image.height ? `${Math.min(520, Math.max(60, image.height))}px` : undefined,
              transform: `rotate(${image.rotation}deg)`,
              opacity: image.opacity / 100,
            }}
          />
          {editable && edit?.imageRemove ? (
            <button
              type="button"
              className="cip-edit-control cip-mini-remove"
              style={{ position: "absolute", top: 4, right: 4, background: "#ffffff" }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => edit.imageRemove?.(image.id)}
              title="Remover imagem"
            >
              × remover
            </button>
          ) : null}
          {editable && edit?.imagePatch ? (
            <span
              className="cip-edit-control"
              onPointerDown={(e) => onFigureDown(e, image, "resize")}
              title="Arraste para aumentar ou diminuir a imagem"
              style={{
                position: "absolute",
                right: 0,
                bottom: 0,
                width: 18,
                height: 18,
                background: "#005e70",
                color: "#ffffff",
                fontSize: 10,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "3px 0 2px 0",
                cursor: "nwse-resize",
                userSelect: "none",
              }}
            >
              ↘
            </span>
          ) : null}
        </div>
        <figcaption className="cip-figure-caption" style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
          <b>Figura {String(index + 1).padStart(2, "0")} ·</b>
          {editable && edit?.imagePatch ? (
            <InlineText
              editable
              value={image.caption}
              placeholder={image.fileName}
              onChange={(v) => edit.imagePatch?.(image.id, { caption: v }, true)}
            />
          ) : (
            <span>{image.caption || image.fileName}</span>
          )}
        </figcaption>
      </figure>
    );
  };

  function handleSectionDrop(event: DragEvent, sectionTitle: string) {
    if (!edit?.dropImages) return;
    const files = extractDroppedImages(event.dataTransfer);
    setDragTargetSection(null);
    if (!files.length) return;
    event.preventDefault();
    event.stopPropagation();
    edit.dropImages(files, { scope: sectionTitle, linkToScopeSection: true });
  }

  return (
    <article className="cip-doc" id="proposal-document">
      <header className="cip-head">
        <div className="cip-brand">
          <LogoMark height={58} />
          <div style={{ borderLeft: "1.5px solid rgba(0,229,255,0.85)", paddingLeft: 14, marginLeft: 2 }}>
            <div className="cip-brand-name">CIPRIANO</div>
            <div className="cip-brand-sub">Tech &amp; Security</div>
            <div className="cip-brand-tag">{settings.tagline}</div>
          </div>
        </div>
        <div className="cip-head-meta">
          <InlineText
            editable={editable}
            className="cip-head-kicker"
            value={customKicker || kickerDefault}
            align="right"
            onChange={edit && ((v) => edit.briefing({ customKicker: v }))}
          />
          <div className="cip-head-number">{proposal.number}</div>
          <div className="cip-meta-line">Emissão · {fmtDate(proposal.issuedAt)}</div>
          <div className="cip-meta-line">Validade · {proposal.validityDays} dias</div>
          <div className="cip-meta-line">{settings.crea}</div>
        </div>
      </header>
      <div className="cip-rule" />

      <section className="cip-strip">
        <div>
          <div className="cip-strip-label">Cliente</div>
          <div className="cip-strip-value">
            <InlineText
              editable={editable}
              value={proposal.clientName}
              placeholder="Nome do cliente"
              onChange={edit && ((v) => edit.proposal({ clientName: v }))}
            />
            {editable || proposal.clientEmail ? (
              <small>
                <InlineText
                  editable={editable}
                  value={proposal.clientEmail ?? ""}
                  placeholder="e-mail do cliente"
                  onChange={edit && ((v) => edit.proposal({ clientEmail: v }))}
                />
              </small>
            ) : null}
          </div>
        </div>
        <div>
          <div className="cip-strip-label">Contato</div>
          <div className="cip-strip-value">
            <InlineText
              editable={editable}
              value={proposal.contact ?? ""}
              placeholder="—"
              onChange={edit && ((v) => edit.proposal({ contact: v }))}
            />
          </div>
        </div>
        <div>
          <div className="cip-strip-label">{maintenance ? "Local de atendimento" : "Local de instalação"}</div>
          <div className="cip-strip-value">
            <InlineText
              editable={editable}
              value={proposal.site ?? ""}
              placeholder="A confirmar"
              onChange={edit && ((v) => edit.proposal({ site: v }))}
            />
          </div>
        </div>
      </section>

      <div className="cip-body">
        {enabled.map((section, index) => (
          <section
            className="cip-sec"
            key={section.id}
            data-section-id={section.id}
            data-section-title={section.title}
            style={
              dragTargetSection === section.id
                ? { outline: "2px dashed #00a8bd", outlineOffset: 6, borderRadius: 4, background: "rgba(0, 168, 189, 0.04)" }
                : undefined
            }
            onDragOver={
              editable
                ? (e) => {
                    if (Array.from(e.dataTransfer.types).includes("Files")) {
                      e.preventDefault();
                      setDragTargetSection(section.id);
                    }
                  }
                : undefined
            }
            onDragLeave={editable ? () => setDragTargetSection((cur) => (cur === section.id ? null : cur)) : undefined}
            onDrop={editable ? (e) => handleSectionDrop(e, section.title) : undefined}
          >
            <div className="cip-sec-head">
              <span className="cip-sec-num">{String(index + 1).padStart(2, "0")}</span>
              <InlineText
                editable={editable}
                className="cip-sec-title"
                value={section.title}
                style={{ width: `${Math.max(10, section.title.length + 2)}ch`, flex: "none" }}
                onChange={edit && ((v) => edit.section(section.id, { title: v }))}
              />
              <span className="cip-sec-line" />
            </div>

            {scopeImages(section.title).length ? (
              <div className="cip-figures">{scopeImages(section.title).map((image, i) => imageFigure(image, i))}</div>
            ) : null}

            {section.kind === "table" && section.rows ? (
              <>
                <InlineArea editable={editable} value={section.body} onChange={edit && ((v) => edit.section(section.id, { body: v }))}>
                  <Body text={section.body} />
                </InlineArea>
                <table className="cip-table" style={{ marginTop: 4 }}>
                  <thead>
                    <tr>
                      <th style={{ width: "36%" }}>{section.columns?.[0] ?? "Frente de trabalho"}</th>
                      <th style={{ width: "38%" }}>{section.columns?.[1] ?? "Cipriano Tech & Security"}</th>
                      <th>{section.columns?.[2] ?? "Cliente"}</th>
                      {editable ? <th className="cip-edit-control" style={{ width: 34 }} /> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {section.rows.map((row, i) => (
                      <tr key={i}>
                        <td>
                          <InlineText editable={editable} value={row.label} onChange={edit && ((v) => edit.row(section.id, i, { label: v }))} />
                        </td>
                        <td>
                          <InlineText editable={editable} value={row.cipriano} onChange={edit && ((v) => edit.row(section.id, i, { cipriano: v }))} />
                        </td>
                        <td>
                          <InlineText editable={editable} value={row.client} onChange={edit && ((v) => edit.row(section.id, i, { client: v }))} />
                        </td>
                        {editable ? (
                          <td className="cip-edit-control" style={{ textAlign: "center" }}>
                            <button type="button" className="cip-mini-remove" title="Remover linha da matriz" onClick={() => edit?.removeRow(section.id, i)}>
                              remover
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {editable ? (
                  <button type="button" className="cip-add-row cip-edit-control" onClick={() => edit?.addRow(section.id)}>
                    + adicionar linha à matriz
                  </button>
                ) : null}
              </>
            ) : section.kind === "terms" ? (
              <ConditionsBlock section={section} proposal={proposal} maintenance={maintenance} edit={edit} />
            ) : (
              <InlineArea
                editable={editable}
                value={section.body}
                placeholder="Texto do bloco"
                onChange={edit && ((v) => edit.section(section.id, { body: v }))}
              >
                <Body text={section.body} />
              </InlineArea>
            )}

            {section.kind === "items" ? <ItemsTable items={proposal.items} edit={edit} /> : null}

            {section.kind === "totals" ? (
              <>
                <section className="cip-sum">
                  <div className="cip-sum-hero">
                    <InlineText
                      editable={editable}
                      className="cip-sum-kicker"
                      value={valueBlock.primaryLabel}
                      onChange={setValue && ((v) => setValue({ primaryLabel: v }))}
                    />
                    <div className="cip-sum-big">{brl((maintenance ? monthly.monthlyCents : totals.totalCents) / 100)}{maintenance ? " / mês" : ""}</div>
                    <InlineText
                      editable={editable}
                      className="cip-sum-note"
                      value={valueBlock.primaryNote}
                      onChange={setValue && ((v) => setValue({ primaryNote: v }))}
                    />
                  </div>
                  <div className="cip-sum-rows">
                    <div className="cip-sum-row">
                      <span>
                        <InlineText editable={editable} value={valueBlock.subtotalLabel} onChange={setValue && ((v) => setValue({ subtotalLabel: v }))} />
                      </span>
                      <b>{brl(totals.subtotalCents / 100)}</b>
                    </div>
                    <div className="cip-sum-row">
                      <span className="cip-sum-inline">
                        <InlineText editable={editable} value={valueBlock.discountLabel} onChange={setValue && ((v) => setValue({ discountLabel: v }))} />
                        <span>(</span>
                        <InlineNumber editable={editable} value={proposal.discountPct} min={0} max={100} suffix="%" onChange={edit && ((v) => edit.proposal({ discountPct: Math.round(v) }))} />
                        <span>)</span>
                      </span>
                      <b>− {brl(totals.offCents / 100)}</b>
                    </div>
                    <div className="cip-sum-row cip-sum-total">
                      <span>
                        <InlineText editable={editable} value={valueBlock.totalLabel} onChange={setValue && ((v) => setValue({ totalLabel: v }))} />
                      </span>
                      <b>{brl(totals.totalCents / 100)}</b>
                    </div>
                    {!maintenance ? (
                      <div className="cip-sum-row">
                        <span className="cip-sum-inline">
                          <InlineNumber
                            editable={editable}
                            value={installments}
                            min={1}
                            max={MAX_INSTALLMENTS}
                            suffix="×"
                            onChange={setValue && ((v) => setValue({ installments: Math.round(v) }))}
                          />
                          <InlineText editable={editable} value={valueBlock.installmentLabel} onChange={setValue && ((v) => setValue({ installmentLabel: v }))} />
                        </span>
                        <b>{brl(totals.installmentCents / 100)}</b>
                      </div>
                    ) : null}
                  </div>
                </section>

                {!maintenance ? (
                  <div className="cip-terms cip-pay">
                    <div className="cip-group">
                      <InlineText editable={editable} value={valueBlock.paymentTitle} onChange={setValue && ((v) => setValue({ paymentTitle: v }))} />
                    </div>
                    {entry > 0 ? (
                      <div className="cip-term-row">
                        <b>
                          <InlineText editable={editable} value={valueBlock.entryLabel} onChange={setValue && ((v) => setValue({ entryLabel: v }))} />
                          {" · "}
                          <InlineNumber editable={editable} value={entry} min={0} max={100} suffix="%" onChange={setValue && ((v) => setValue({ entryPct: Math.round(v) }))} />
                        </b>
                        <span>{brl(entryCents / 100)} na assinatura</span>
                      </div>
                    ) : null}
                    {entry < 100 ? (
                      <div className="cip-term-row">
                        <b>
                          <InlineText editable={editable} value={valueBlock.balanceLabel} onChange={setValue && ((v) => setValue({ balanceLabel: v }))} />
                          {" · "}
                          {100 - entry}%
                        </b>
                        <span>{brl((total - entryCents) / 100)} na entrega técnica</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="cip-mini-grid">
                  <div className="cip-mini">
                    <span>
                      <InlineText editable={editable} value={valueBlock.paymentLabel} onChange={setValue && ((v) => setValue({ paymentLabel: v }))} />
                    </span>
                    <span>
                      <InlineText editable={editable} align="right" value={proposal.paymentTerms ?? ""} placeholder="A combinar" onChange={edit && ((v) => edit.proposal({ paymentTerms: v }))} />
                    </span>
                  </div>
                  <div className="cip-mini">
                    <span>
                      <InlineText editable={editable} value={valueBlock.deadlineLabel} onChange={setValue && ((v) => setValue({ deadlineLabel: v }))} />
                    </span>
                    <span>
                      <InlineText editable={editable} align="right" value={proposal.deliveryTime ?? ""} placeholder="A combinar" onChange={edit && ((v) => edit.proposal({ deliveryTime: v }))} />
                    </span>
                  </div>
                  <div className="cip-mini">
                    <span>
                      <InlineText editable={editable} value={valueBlock.warrantyLabel} onChange={setValue && ((v) => setValue({ warrantyLabel: v }))} />
                    </span>
                    <span>
                      <InlineText editable={editable} align="right" value={proposal.warranty ?? ""} placeholder="A combinar" onChange={edit && ((v) => edit.proposal({ warranty: v }))} />
                    </span>
                  </div>
                  <div className="cip-mini">
                    <span>
                      <InlineText editable={editable} value={valueBlock.validityLabel} onChange={setValue && ((v) => setValue({ validityLabel: v }))} />
                    </span>
                    <span className="cip-inline-row">
                      <InlineNumber editable={editable} value={proposal.validityDays} min={1} max={365} suffix=" dias" align="right" onChange={edit && ((v) => edit.proposal({ validityDays: Math.round(v) }))} />
                    </span>
                  </div>
                </div>
              </>
            ) : null}

            {section.id === "aceite" ? (
              <div className="cip-sign">
                <div className="cip-sign-line">
                  <InlineText
                    editable={editable}
                    value={sigCipriano}
                    onChange={edit && ((v) => edit.briefing({ signatureCipriano: v }))}
                  />
                </div>
                <div className="cip-sign-line">
                  <InlineText
                    editable={editable}
                    value={sigClient}
                    onChange={edit && ((v) => edit.briefing({ signatureClient: v }))}
                  />
                </div>
              </div>
            ) : null}
          </section>
        ))}

        {galleryImages.length ? (
          <section className="cip-sec cip-gallery">
            <div className="cip-sec-head">
              <span className="cip-sec-num">FIG.</span>
              <span className="cip-sec-title">Anexos gráficos</span>
              <span className="cip-sec-line" />
            </div>
            <p className="cip-p">Mapas de pontos, plantas e demais documentos gráficos que integram esta proposta.</p>
            <div className="cip-figures">{galleryImages.map((image, i) => imageFigure(image, i))}</div>
          </section>
        ) : null}

        <div className="cip-seal">
          {["CFTV IP", "Controle de acesso", "Cerca elétrica", "Redes estruturadas", "LGPD"].map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      </div>

      <footer className="cip-foot">
        <div>
          <strong>{settings.companyName}</strong> · {settings.legalName}
          <br />
          {settings.address} · CNPJ {settings.cnpj}
        </div>
        <div style={{ textAlign: "right" }}>
          {settings.phone} · {settings.email}
          <br />
          {settings.site} · {settings.hours}
        </div>
      </footer>
    </article>
  );
}
