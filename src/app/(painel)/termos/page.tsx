import Link from "next/link";
import { PageHeader, SectionHeader } from "@/components/ui";
import { getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

const CHECKLIST = [
  "Energia e aterramento medidos e registrados",
  "Cabeamento identificado e certificado (lanterna + teste de continuidade)",
  "Endereçamento IP e VLANs documentados",
  "Gravador configurado, discos formatados e gravação testada",
  "Câmeras ajustadas (foco, IR, WDR) e imagem validada em cada ponto",
  "Controle de acesso com credenciais cadastradas e teste de liberação",
  "Cerca elétrica testada com alarme e sirene acionados",
  "Placa de identificação da responsável técnica instalada",
  "Usuários do sistema treinados e senha de administrador entregue",
  "Termo de aceite assinado pelo responsável do cliente",
];

const CLAUSES = [
  {
    title: "Normas técnicas aplicadas",
    body: "ABNT NBR 5410 (instalações elétricas de baixa tensão), NBR 5419 (proteção contra descargas atmosféricas), NBR 14565 (cabeamento estruturado), NBR 15665 (sistemas de CFTV) e NBR 16069 (sistemas eletrônicos de segurança).",
  },
  {
    title: "Aterramento",
    body: "Verificação do sistema de aterramento existente, com medição de resistência registrada no laudo. Quando necessário, instalação de DPS e melhoria do barramento de equipotencialização.",
  },
  {
    title: "SLA de atendimento",
    body: "Suporte remoto em até 4 horas úteis e atendimento presencial em até 24 horas úteis após a abertura do chamado, em dias úteis, dentro do raio de cobertura contratado.",
  },
  {
    title: "LGPD e tratamento de imagens",
    body: "As imagens são tratadas para a finalidade de segurança do patrimônio e das pessoas, com prazo de retenção definido, acesso restrito e identificação do encarregado pelo tratamento de dados.",
  },
  {
    title: "ART e responsabilidade técnica",
    body: "Emissão de Anotação de Responsabilidade Técnica e entrega de projeto executivo e memorial descritivo, quando previsto na proposta aprovada.",
  },
  {
    title: "Garantia",
    body: "12 meses contra defeitos de fabricação e instalação. Não cobre mau uso, intempéries, oscilação de energia sem DPS ou violação do equipamento por terceiros.",
  },
];

export default async function TermosPage() {
  const cfg = await getSettings();

  return (
    <>
      <PageHeader
        chip="Comissionamento"
        title="Termos de entrega"
        description="Checklist de comissionamento e biblioteca de cláusulas prontas — normas, SLA, LGPD, aterramento e ART — usadas nas propostas e contratos."
        actions={
          <Link className="btn" href="/propostas/nova">
            Usar em uma proposta
          </Link>
        }
      />

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="card p-4">
          <SectionHeader chip="Comissionamento" chipColor="#00E5FF" title="Checklist de entrega técnica" />
          <p className="mt-1 text-[11.5px] text-steel">
            Toda OS concluída precisa deste checklist preenchido antes do aceite do cliente.
          </p>
          <ul className="mt-3 space-y-1.5">
            {CHECKLIST.map((item, index) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-lg border border-line/50 bg-navy/20 p-2"
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-armed/50 bg-armed/10 font-mono text-[9px] text-armed">
                  ✓
                </span>
                <span className="text-[11.5px] leading-relaxed text-silver">
                  <span className="font-mono text-[9.5px] text-steel">
                    {String(index + 1).padStart(2, "0")}
                  </span>{" "}
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-3">
          <section className="card p-4">
            <SectionHeader chip="Biblioteca" chipColor="#00E5FF" title="Cláusulas prontas" />
            <div className="mt-3 space-y-2.5">
              {CLAUSES.map((c) => (
                <div key={c.title} className="rounded-lg border border-line/50 bg-navy/20 p-2.5">
                  <div className="font-display text-[12.5px] font-semibold text-white">{c.title}</div>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-steel">{c.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-4">
            <SectionHeader chip="Padrão comercial" title="Resumo aplicado" />
            <dl className="mt-2 space-y-1.5 text-[11px]">
              <div className="flex justify-between gap-3">
                <dt className="text-steel">Validade</dt>
                <dd className="text-right text-silver">{cfg.defaultValidityDays} dias</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-steel">Prazo de entrega</dt>
                <dd className="text-right text-silver">{cfg.deliveryTerm}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-steel">Garantia</dt>
                <dd className="text-right text-silver">{cfg.warranty}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-steel">Responsável</dt>
                <dd className="text-right text-silver">
                  {cfg.technicalManager} · {cfg.crea}
                </dd>
              </div>
            </dl>
            <Link className="btn mt-3 w-full py-1 text-[11px]" href="/configuracoes">
              Editar padrões
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
