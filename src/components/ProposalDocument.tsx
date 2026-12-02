import { brl, num } from "@/lib/domain";
import type { Proposal, Settings } from "@/db/schema";

export function ProposalDocument({
  proposal,
  settings,
  blocks,
}: {
  proposal: Proposal;
  settings: Settings;
  blocks: { id: string; title: string; body: string }[];
}) {
  const equipmentTotal = Number(proposal.equipmentTotal || 0);
  const misc = (equipmentTotal * Number(proposal.miscPercent || 0)) / 100;
  const infra = (equipmentTotal * Number(proposal.infraPercent || 0)) / 100;
  const margin = (equipmentTotal * Number(proposal.marginPercent || 0)) / 100;
  const labor = Number(proposal.laborValue || 0);

  const groups = proposal.items.reduce<Record<string, typeof proposal.items>>((acc, item) => {
    const key = item.group ?? (item.unit === "SV" ? "Serviços" : "Equipamentos");
    acc[key] = acc[key] ?? [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <article className="doc-sheet mx-auto w-full max-w-[820px] overflow-hidden text-[#0a192f]">
      {/* Cabeçalho timbrado */}
      <div style={{ background: "#0A192F" }} className="px-10 py-6 text-white">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div
              className="text-[26px] font-bold tracking-[0.06em]"
              style={{ fontFamily: "'Space Grotesk',sans-serif" }}
            >
              {settings.brandName.toUpperCase()}
            </div>
            <div
              className="mt-1 text-[10px] uppercase tracking-[0.34em]"
              style={{ fontFamily: "'IBM Plex Mono',monospace", color: "#00E5FF" }}
            >
              Projetos · Instalação · Manutenção
            </div>
            <div className="mt-2 text-[11px] text-[#C6D2E0]">{settings.tagline}</div>
          </div>
          <div className="text-right text-[10px] leading-relaxed text-[#90A1B9]">
            <div className="font-mono text-[11px] text-white">{proposal.number}</div>
            <div className="font-mono">REV. {proposal.revision}</div>
            <div className="mt-1">Emissão {new Date(`${proposal.issueDate}T12:00:00`).toLocaleDateString("pt-BR")}</div>
            <div>Validade {new Date(`${proposal.validUntil}T12:00:00`).toLocaleDateString("pt-BR")}</div>
          </div>
        </div>
      </div>
      <div style={{ background: "#00E5FF" }} className="h-[3px]" />

      <div className="px-10 py-7">
        {/* Destinatário */}
        <section className="mb-6">
          <div
            className="text-[9px] uppercase tracking-[0.28em]"
            style={{ fontFamily: "'IBM Plex Mono',monospace", color: "#2F80FF" }}
          >
            Proposta comercial e técnica
          </div>
          <h1
            className="mt-1 text-[19px] font-bold"
            style={{ fontFamily: "'Space Grotesk',sans-serif" }}
          >
            {proposal.clientName}
          </h1>
          <div className="mt-1 text-[11px] text-[#44566e]">
            {proposal.contactName ? `A/C ${proposal.contactName} · ` : ""}
            {proposal.location ?? "—"}
          </div>
        </section>

        {proposal.tags.length > 0 && (
          <div className="mb-6 flex flex-wrap gap-1.5">
            {proposal.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-[0.14em]"
                style={{
                  fontFamily: "'IBM Plex Mono',monospace",
                  borderColor: "#1B3A5E",
                  color: "#0A192F",
                  background: "#F2F7FC",
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Blocos numerados */}
        <div className="space-y-5">
          {blocks.map((block, index) => {
            const n = String(index + 1).padStart(2, "0");
            const showTotals = block.id === "investimento";
            return (
              <section key={block.id} className="break-inside-avoid">
                <div className="flex items-baseline gap-3 border-b border-[#1B3A5E33] pb-1">
                  <span
                    className="text-[11px]"
                    style={{ fontFamily: "'IBM Plex Mono',monospace", color: "#00A8C0" }}
                  >
                    {n}
                  </span>
                  <h2
                    className="text-[12.5px] font-semibold uppercase tracking-[0.08em]"
                    style={{ fontFamily: "'Space Grotesk',sans-serif" }}
                  >
                    {block.title}
                  </h2>
                </div>
                <p className="mt-2 whitespace-pre-line text-[11px] leading-[1.75] text-[#33455c]">
                  {block.body}
                </p>

                {showTotals && (
                  <div className="mt-4 space-y-1.5 text-[11px]">
                    <Row label="Equipamentos e materiais" value={brl(equipmentTotal)} />
                    <Row label={`Miscelâneas (${num(proposal.miscPercent, 0)}%)`} value={brl(misc)} />
                    <Row label={`Infraestrutura (${num(proposal.infraPercent, 0)}%)`} value={brl(infra)} />
                    <Row label={`Margem de segurança (${num(proposal.marginPercent, 0)}%)`} value={brl(margin)} />
                    <Row label="Mão de obra" value={brl(labor)} />
                    {Number(proposal.discount || 0) > 0 && (
                      <Row label="Desconto" value={`− ${brl(proposal.discount)}`} />
                    )}
                    <div className="mt-2 flex items-center justify-between border-t-2 border-[#0A192F] pt-2">
                      <span className="text-[12px] font-semibold">Valor total</span>
                      <span className="text-[16px] font-bold">
                        {brl(Number(proposal.value || 0) - Number(proposal.discount || 0))}
                      </span>
                    </div>
                    {Number(proposal.monthlyValue || 0) > 0 && (
                      <div className="flex items-center justify-between rounded border border-[#1B3A5E33] bg-[#F2F7FC] px-2 py-1.5">
                        <span className="text-[11px]">Manutenção mensal</span>
                        <span className="text-[13px] font-semibold">
                          {brl(proposal.monthlyValue)} / mês
                        </span>
                      </div>
                    )}
                    <div className="pt-1 text-[10.5px] text-[#44566e]">
                      {settings.paymentTerms}
                    </div>
                  </div>
                )}

                {block.id === "servicos" && (
                  <ItemsTable items={groups["Serviços"] ?? []} title="Serviços" />
                )}
                {block.id === "equipamentos" && (
                  <ItemsTable items={groups["Equipamentos"] ?? []} title="Equipamentos e materiais" />
                )}
                {block.id === "orcamento" && (
                  <ItemsTable items={proposal.items} title="Orçamento de itens" />
                )}
              </section>
            );
          })}
        </div>

        {/* Aceite */}
        <section className="mt-10 border-t border-[#1B3A5E33] pt-5">
          <div className="grid grid-cols-2 gap-8">
            <div>
              <div className="h-[1px] bg-[#0A192F]" />
              <div className="mt-1 text-[10px] text-[#44566e]">
                {settings.technicalManager} · {settings.managerRole} · {settings.crea}
              </div>
            </div>
            <div>
              <div className="h-[1px] bg-[#0A192F]" />
              <div className="mt-1 text-[10px] text-[#44566e]">
                {proposal.clientName} · {proposal.contactName ?? "Responsável"}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Rodapé */}
      <div
        className="px-10 py-4 text-[9.5px] leading-relaxed text-[#90A1B9]"
        style={{ background: "#0A192F" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-white">
            {settings.legalName} · CNPJ {settings.cnpj}
          </span>
          <span>
            {settings.technicalManager} · {settings.managerRole} · {settings.crea}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4">
          <span>WhatsApp {settings.whatsapp}</span>
          <span>Tel. {settings.phone}</span>
          <span>{settings.email}</span>
          <span>{settings.site}</span>
          <span>{settings.address}</span>
        </div>
        <div className="mt-1">{settings.businessHours}</div>
      </div>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-dashed border-[#1B3A5E22] pb-1">
      <span className="text-[#44566e]">{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}

function ItemsTable({
  items,
  title,
}: {
  items: { id: string; description: string; unit: string; quantity: number; unitPrice: number; total: number }[];
  title: string;
}) {
  if (!items || items.length === 0) return null;
  const sum = items.reduce((acc, i) => acc + Number(i.total || 0), 0);
  return (
    <table className="mt-3 w-full border-collapse text-[10.5px]">
      <thead>
        <tr style={{ background: "#0A192F" }} className="text-white">
          <th className="border border-[#1B3A5E] px-2 py-1 text-left font-medium">Descrição</th>
          <th className="border border-[#1B3A5E] px-2 py-1 text-center font-medium">Un.</th>
          <th className="border border-[#1B3A5E] px-2 py-1 text-center font-medium">Qtd.</th>
          <th className="border border-[#1B3A5E] px-2 py-1 text-right font-medium">Unitário</th>
          <th className="border border-[#1B3A5E] px-2 py-1 text-right font-medium">Total</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td className="border border-[#1B3A5E] px-2 py-1">{item.description}</td>
            <td className="border border-[#1B3A5E] px-2 py-1 text-center">{item.unit}</td>
            <td className="border border-[#1B3A5E] px-2 py-1 text-center">{item.quantity}</td>
            <td className="border border-[#1B3A5E] px-2 py-1 text-right font-mono">
              {brl(item.unitPrice)}
            </td>
            <td className="border border-[#1B3A5E] px-2 py-1 text-right font-mono">
              {brl(item.total)}
            </td>
          </tr>
        ))}
        <tr>
          <td
            colSpan={4}
            className="border border-[#1B3A5E] px-2 py-1 text-right font-semibold"
            style={{ background: "#F2F7FC" }}
          >
            Subtotal · {title}
          </td>
          <td
            className="border border-[#1B3A5E] px-2 py-1 text-right font-mono font-semibold"
            style={{ background: "#F2F7FC" }}
          >
            {brl(sum)}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
