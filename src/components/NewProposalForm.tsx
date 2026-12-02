"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { createProposal } from "@/lib/actions";
import { brl, PROPOSAL_TYPES, SEGMENTS } from "@/lib/domain";

type ClientRow = { id: string; name: string; contactName: string | null; city: string | null; state: string | null };
type CatalogRow = {
  id: string;
  code: string;
  description: string;
  unit: string;
  salePrice: number;
  category: string | null;
};

type Item = {
  id: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

const STEPS = [
  { n: "01", chip: "Etapa 1 · objetivo", title: "Qual proposta vamos elaborar?" },
  { n: "02", chip: "Etapa 2 · destinatário", title: "Cliente e local" },
  { n: "03", chip: "Etapa 3 · escopo e valores", title: "Briefing técnico & produtos" },
];

export function NewProposalForm({
  settings,
  clients,
  catalog,
}: {
  settings: { defaultValidityDays: number; paymentTerms: string };
  clients: ClientRow[];
  catalog: CatalogRow[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [step, setStep] = useState(0);

  const [type, setType] = useState("completa");
  const [clientId, setClientId] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState("");
  const [files, setFiles] = useState<{ name: string; size: number }[]>([]);

  const [miscPercent, setMiscPercent] = useState(6);
  const [infraPercent, setInfraPercent] = useState(8);
  const [marginPercent, setMarginPercent] = useState(18);
  const [laborValue, setLaborValue] = useState(0);

  const selectedClient = clients.find((c) => c.id === clientId);

  const equipmentTotal = useMemo(
    () => items.reduce((acc, i) => acc + Number(i.total || 0), 0),
    [items],
  );
  const misc = (equipmentTotal * miscPercent) / 100;
  const infra = (equipmentTotal * infraPercent) / 100;
  const margin = (equipmentTotal * marginPercent) / 100;
  const total = equipmentTotal + misc + infra + margin + Number(laborValue || 0);

  const filtered = catalog.filter((c) =>
    `${c.code} ${c.description} ${c.category ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );

  const addItem = (row: CatalogRow) => {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        description: row.description,
        unit: row.unit,
        quantity: 1,
        unitPrice: row.salePrice,
        total: row.salePrice,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<Item>) =>
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const next = { ...i, ...patch };
        next.total = Number(next.quantity || 0) * Number(next.unitPrice || 0);
        return next;
      }),
    );

  const handleFiles = async (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    setFiles((prev) => [
      ...prev,
      ...incoming.map((f) => ({ name: f.name, size: f.size })),
    ]);
    for (const file of incoming) {
      if (!/\.(txt|csv)$/i.test(file.name)) continue;
      const text = await file.text();
      const found: Item[] = [];
      for (const line of text.split(/\r?\n/)) {
        const m = line.match(/^(.+?)\s{2,}(\d+)\s+(?:UN|CX|MT|PC|SV)\s+R?\$?\s*([\d.,]+)\s*$/i);
        if (!m) continue;
        const unitPrice = Number(m[3].replace(/\./g, "").replace(",", "."));
        if (!Number.isFinite(unitPrice)) continue;
        found.push({
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          description: m[1].trim(),
          unit: "UN",
          quantity: Number(m[2]),
          unitPrice,
          total: Number(m[2]) * unitPrice,
        });
      }
      if (found.length) setItems((prev) => [...prev, ...found]);
    }
  };

  const submit = (formData: FormData) => {
    if (!clientId) {
      setStep(1);
      return;
    }
    formData.set("items", JSON.stringify(items));
    start(async () => {
      await createProposal(formData);
    });
  };

  return (
    <form action={submit} className="mt-4 space-y-4">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="miscPercent" value={miscPercent} />
      <input type="hidden" name="infraPercent" value={infraPercent} />
      <input type="hidden" name="marginPercent" value={marginPercent} />

      {/* Trilho de etapas */}
      <div className="card flex flex-wrap items-center gap-2 p-2.5">
        {STEPS.map((s, index) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStep(index)}
            className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-left transition ${
              index === step
                ? "border-signal/50 bg-signal/10"
                : "border-line/50 bg-navy/20 hover:border-line"
            }`}
          >
            <span
              className={`font-mono text-[11px] ${index === step ? "text-signal" : "text-steel"}`}
            >
              {s.n}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-mono text-[9px] uppercase tracking-[0.14em] text-steel">
                {s.chip}
              </span>
              <span className="block truncate text-[11.5px] text-silver">{s.title}</span>
            </span>
          </button>
        ))}
      </div>

      {/* ETAPA 1 */}
      {step === 0 && (
        <section className="card p-4">
          <div className="label-mono text-signal">Formato do documento</div>
          <h2 className="font-display text-[15px] font-semibold text-white">
            {STEPS[0].title}
          </h2>

          <div className="mt-3 grid gap-2.5 md:grid-cols-3">
            {PROPOSAL_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setType(t.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  type === t.id
                    ? "border-signal/60 bg-signal/5"
                    : "border-line/60 bg-navy/20 hover:border-line"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-[13px] font-semibold text-white">
                    {t.label}
                  </span>
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      type === t.id ? "border-signal bg-signal" : "border-line bg-abyss"
                    }`}
                  />
                </div>
                <div className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-steel">
                  {t.pages} · {t.blocks} {t.blocks === 1 ? "bloco" : "blocos"}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-steel">{t.description}</p>
              </button>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-line/60 bg-navy/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="label-mono">Inteligência competitiva · até 6 arquivos</div>
                <h3 className="font-display text-[13.5px] font-semibold text-white">
                  Analisar propostas do concorrente
                </h3>
              </div>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-steel">
              O sistema lê equipamentos, quantidades e valores, separa os escopos (CFTV IP,
              Controle de Acesso, Rede etc.) e monta uma proposta com <b className="text-silver">valores igualados</b>{" "}
              — nunca com preço menor automático. Você ajusta os preços no editor depois de salvar.
            </p>

            <label className="mt-3 block cursor-pointer rounded-lg border border-dashed border-line/80 bg-abyss/60 px-4 py-6 text-center transition hover:border-signal/50">
              <input
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv"
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <span className="block font-display text-[13px] text-silver">
                {files.length} / 6 enviados
              </span>
              <span className="mt-1 block text-[11.5px] text-steel">
                Arraste os arquivos aqui ou clique em <b className="text-silver">Selecionar arquivos</b>
              </span>
              <span className="mt-1.5 block font-mono text-[9.5px] uppercase tracking-[0.12em] text-steel">
                PDF, PNG, JPG, WEBP ou TXT · até 4 MB por arquivo · PDFs com texto são lidos item a item
              </span>
            </label>

            {files.length > 0 && (
              <ul className="mt-2 space-y-1">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center justify-between text-[10.5px] text-steel">
                    <span className="truncate">{f.name}</span>
                    <span className="font-mono">{(f.size / 1024).toFixed(0)} KB</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* ETAPA 2 */}
      {step === 1 && (
        <section className="card p-4">
          <div className="label-mono text-signal">Destinatário</div>
          <h2 className="font-display text-[15px] font-semibold text-white">{STEPS[1].title}</h2>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Cliente cadastrado</label>
              <select
                name="clientId"
                className="field"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                required
              >
                <option value="">Selecione…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.city ? ` — ${c.city}/${c.state ?? ""}` : ""}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-steel">
                Cadastrou um cliente agora há pouco? A lista é atualizada ao voltar para esta aba. Ou{" "}
                <a className="text-signal hover:underline" href="/clientes">
                  cadastre pelo CNPJ em Clientes →
                </a>
              </p>
            </div>

            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Nome do cliente *</label>
              <input
                name="clientName"
                className="field"
                required
                value={selectedClient?.name ?? ""}
                onChange={(e) => {
                  const match = clients.find((c) => c.name === e.target.value);
                  if (match) setClientId(match.id);
                }}
                readOnly={Boolean(selectedClient)}
                placeholder={selectedClient ? "" : "Razão social ou nome fantasia"}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Contato / cargo</label>
              <input
                name="contactName"
                className="field"
                defaultValue={selectedClient?.contactName ?? ""}
                placeholder="Nome do decisor"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10.5px] text-steel">E-mail</label>
              <input name="email" type="email" className="field" placeholder="financeiro@cliente.com.br" />
            </div>

            <div>
              <label className="mb-1 block text-[10.5px] text-steel">
                Local da prestação de serviços
              </label>
              <input
                name="location"
                className="field"
                defaultValue={
                  selectedClient?.city
                    ? `${selectedClient.city} / ${selectedClient.state ?? ""}`
                    : ""
                }
                placeholder="Cidade / UF"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10.5px] text-steel">
                Validade da proposta (dias)
              </label>
              <input
                name="validityDays"
                type="number"
                min={1}
                className="field"
                defaultValue={settings.defaultValidityDays}
              />
            </div>
          </div>

          <label className="mt-3 flex items-start gap-2 rounded-lg border border-line/60 bg-navy/20 p-2.5">
            <input
              type="checkbox"
              name="includeArt"
              className="mt-0.5 h-3.5 w-3.5 accent-[#00E5FF]"
              defaultChecked={type === "completa"}
            />
            <span className="text-[11.5px] leading-relaxed text-steel">
              <b className="text-silver">Incluir ART / projeto executivo e memorial descritivo</b>
              <br />
              Acrescenta os blocos de responsabilidade técnica ao documento.
            </span>
          </label>
        </section>
      )}

      {/* ETAPA 3 */}
      {step === 2 && (
        <section className="card p-4">
          <div className="label-mono text-signal">Escopo e valores</div>
          <h2 className="font-display text-[15px] font-semibold text-white">{STEPS[2].title}</h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
            Informe as quantidades, os produtos do catálogo e as condições de pagamento.
            Miscelâneas, infraestrutura e margem são calculadas sobre os equipamentos.
          </p>

          <div className="mt-3 rounded-xl border border-line/60 bg-navy/20 p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="label-mono">Produtos e serviços</div>
                <h3 className="font-display text-[13px] font-semibold text-white">
                  Inclua itens do catálogo na proposta
                </h3>
              </div>
              <span className="font-mono text-[11px] text-signal">{brl(equipmentTotal)}</span>
            </div>

            <input
              className="field mt-2"
              placeholder="Buscar item no catálogo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-lg border border-line/50 p-1.5">
              {filtered.slice(0, 60).map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => addItem(row)}
                  className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[11px] text-silver transition hover:bg-navy/60"
                >
                  <span className="truncate">
                    <span className="font-mono text-[9.5px] text-steel">{row.code}</span>{" "}
                    {row.description}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-signal">
                    {brl(row.salePrice)}
                  </span>
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="px-2 py-1 text-[10.5px] text-steel">Nenhum item encontrado.</p>
              )}
            </div>

            {items.length === 0 ? (
              <p className="mt-2 text-[11px] text-steel">
                Nenhum produto incluído ainda. Use a busca acima para escolher os itens.
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[minmax(0,1fr)_64px_96px_96px_28px] items-center gap-1.5 rounded-lg border border-line/50 bg-abyss/40 p-1.5"
                  >
                    <input
                      className="field py-1 text-[11px]"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                    />
                    <input
                      type="number"
                      min={0}
                      className="field py-1 text-[11px]"
                      value={item.quantity}
                      onChange={(e) => updateItem(item.id, { quantity: Number(e.target.value) })}
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      className="field py-1 text-[11px]"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(item.id, { unitPrice: Number(e.target.value) })}
                    />
                    <span className="text-right font-mono text-[10.5px] text-silver">
                      {brl(item.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                      className="text-[13px] text-steel transition hover:text-alarm"
                      aria-label="Remover"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-line/60 bg-navy/20 p-3">
              <div className="label-mono">Condições de pagamento</div>
              <p className="mt-1 text-[11px] leading-relaxed text-steel">
                Entrada na assinatura e parcelamento no cartão (1 a 60×). O restante é pago na
                entrega técnica.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10.5px] text-steel">Entrada na assinatura (%)</label>
                  <input name="paymentEntryPercent" type="number" min={0} max={100} className="field" defaultValue={40} />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] text-steel">Parcelas no cartão (1 a 60)</label>
                  <input name="installments" type="number" min={1} max={60} className="field" defaultValue={12} />
                </div>
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-steel">
                O restante é pago na entrega técnica. Ajuste também o texto do bloco de valor
                direto no documento.
              </p>
            </div>

            <div className="rounded-xl border border-line/60 bg-navy/20 p-3">
              <div className="label-mono">Custos indiretos & engenharia</div>
              <p className="mt-1 text-[11px] leading-relaxed text-steel">
                Miscelâneas, infraestrutura e margem de segurança (% sobre equipamentos) e mão de
                obra.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10.5px] text-steel">Miscelâneas (%)</label>
                  <input
                    type="number"
                    min={0}
                    className="field"
                    value={miscPercent}
                    onChange={(e) => setMiscPercent(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] text-steel">Infraestrutura (%)</label>
                  <input
                    type="number"
                    min={0}
                    className="field"
                    value={infraPercent}
                    onChange={(e) => setInfraPercent(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] text-steel">
                    Margem de segurança (%) · compõe o valor
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="field"
                    value={marginPercent}
                    onChange={(e) => setMarginPercent(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] text-steel">Mão de obra (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className="field"
                    value={laborValue}
                    onChange={(e) => setLaborValue(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Câmeras IP</label>
              <input name="cameras" type="number" min={0} className="field" defaultValue={0} />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Portas com acesso</label>
              <input name="doors" type="number" min={0} className="field" defaultValue={0} />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Perímetro (m)</label>
              <input name="perimeter" type="number" min={0} className="field" defaultValue={0} />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Segmento</label>
              <select name="segment" className="field" defaultValue="">
                <option value="">Selecione…</option>
                {SEGMENTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="mt-3 flex items-start gap-2 rounded-lg border border-line/60 bg-navy/20 p-2.5">
            <input type="checkbox" name="includeComodato" className="mt-0.5 h-3.5 w-3.5 accent-[#00E5FF]" />
            <span className="text-[11.5px] leading-relaxed text-steel">
              <b className="text-silver">Incluir versão comodato</b>
              <br />O caso o cliente opte pelo comodato, os equipamentos são cedidos com mensalidade
              e permanecem de propriedade da Cipriano. O bloco é incluído na proposta e pode ser
              editado.
            </span>
          </label>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Prioridade</label>
              <select name="priority" className="field" defaultValue="normal">
                <option value="baixa">Baixa</option>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] text-steel">Anotações / briefing do cliente</label>
              <textarea name="briefing" rows={2} className="field" placeholder="O que o cliente pediu…" />
            </div>
          </div>

          <label className="mt-3 flex items-start gap-2 rounded-lg border border-line/60 bg-navy/20 p-2.5">
            <input type="checkbox" name="createContract" className="mt-0.5 h-3.5 w-3.5 accent-[#00E5FF]" />
            <span className="text-[11.5px] leading-relaxed text-steel">
              <b className="text-silver">Elaborar contrato após salvar (opcional)</b>
              <br />
              Marque se o cliente deseja formalizar a proposta em contrato. Você revisará a minuta em
              uma etapa separada; nada é ativado ou enviado automaticamente.
            </span>
          </label>
        </section>
      )}

      {/* Rodapé de navegação */}
      <div className="card sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="text-[11px] text-steel">
          Etapa <span className="font-mono text-signal">{STEPS[step].n}</span> de 03 ·{" "}
          {PROPOSAL_TYPES.find((t) => t.id === type)?.label}
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="label-mono">Valor calculado</div>
            <div className="font-display text-[16px] font-semibold text-signal">{brl(total)}</div>
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" className="btn" onClick={() => setStep((s) => s - 1)}>
                ← voltar
              </button>
            )}
            {step < 2 ? (
              <button type="button" className="btn btn-primary" onClick={() => setStep((s) => s + 1)}>
                avançar →
              </button>
            ) : (
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? "Salvando…" : "Salvar e abrir documento"}
              </button>
            )}
          </div>
        </div>
      </div>

      {pending && (
        <div className="fixed bottom-4 right-4 rounded-lg border border-signal/50 bg-abyss2 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-signal">
          gerando proposta…
        </div>
      )}
      <button type="button" className="hidden" onClick={() => router.refresh()} aria-hidden />
    </form>
  );
}
