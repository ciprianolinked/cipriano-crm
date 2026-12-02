import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export const metadata = { title: "Guia de publicação | Cipriano CRM" };

const STEPS = [
  {
    title: "1. Criar o banco no Neon",
    body: "Crie um projeto no Neon, escolha a região mais próxima e copie a connection string no formato pooled (com -pooler no host). É ela que será usada na Vercel.",
  },
  {
    title: "2. Importar o projeto na Vercel",
    body: "Importe o repositório, mantenha o framework como Next.js e não altere os comandos de build. O projeto já está configurado com a pasta src/app.",
  },
  {
    title: "3. Configurar a DATABASE_URL",
    body: "Em Settings → Environment Variables crie DATABASE_URL com a connection string pooled do Neon. Marque Production, Preview e Development.",
  },
  {
    title: "4. Aplicar o SQL de preparação",
    body: "Abra o SQL Editor do Neon e execute o conteúdo de neon-setup.sql no mesmo database. O script é idempotente: adiciona tabelas e campos sem apagar registros.",
  },
  {
    title: "5. Verificar o diagnóstico",
    body: "Acesse /diagnostico e clique em “Verificar conexão”. Todas as tabelas devem aparecer como ok. Se aparecer schema_incomplete, refaça o passo 4.",
  },
  {
    title: "6. Chave de IA (opcional)",
    body: "Em /configuracoes cole a Gemini API key criada no Google AI Studio. Ela fica apenas no servidor e ativa o preenchimento assistido do catálogo e a redação de propostas.",
  },
];

export default function GuiaPublicacaoPage() {
  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-[900px] px-4 py-6 lg:px-7">
        <div className="flex items-center justify-between gap-4 border-b border-line/50 pb-4">
          <Link href="/">
            <LogoMark width={140} height={35} />
          </Link>
          <Link className="btn" href="/">
            ← Voltar ao painel
          </Link>
        </div>

        <div className="mt-6 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-signal">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-armed" />
          Publicação
        </div>
        <h1 className="mt-2 font-display text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-tight text-white">
          Guia de publicação e banco de dados
        </h1>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-steel">
          Passo a passo para publicar o CRM na Vercel com PostgreSQL no Neon.
        </p>

        <div className="mt-6 space-y-3">
          {STEPS.map((step) => (
            <section key={step.title} className="card p-4">
              <h2 className="font-display text-[13.5px] font-semibold text-white">{step.title}</h2>
              <p className="mt-1 text-[11.5px] leading-relaxed text-steel">{step.body}</p>
            </section>
          ))}
        </div>

        <section id="banco-neon-sql" className="card mt-6 scroll-mt-6 p-4">
          <div className="label-mono text-signal">Banco Neon · SQL</div>
          <h2 className="font-display text-[15px] font-semibold text-white">
            Script de preparação do banco
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-steel">
            O arquivo <code className="font-mono text-signal">neon-setup.sql</code> cria todas as
            tabelas do CRM: identidade, clientes, catálogo, propostas, follow-ups, contratos, ordens
            de serviço e índices de reajuste. Pode ser executado mais de uma vez com segurança.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="btn btn-primary" href="/neon-setup.sql" download>
              Baixar neon-setup.sql
            </a>
            <Link className="btn" href="/diagnostico">
              Abrir diagnóstico
            </Link>
          </div>

          <pre className="mt-4 overflow-x-auto rounded-lg border border-line/60 bg-abyss p-3 font-mono text-[10px] leading-relaxed text-steel">
{`-- Resumo do script (executável no SQL Editor do Neon)
create table if not exists settings (...);
create table if not exists clients (...);
create table if not exists catalog_items (...);
create table if not exists proposals (...);
create table if not exists follow_ups (...);
create table if not exists contracts (...);
create table if not exists service_orders (...);
create table if not exists index_observations (...);`}
          </pre>
        </section>

        <p className="mt-6 text-[10.5px] leading-relaxed text-steel">
          Se o erro continuar, consulte os Runtime Logs na Vercel. Nenhum dado de cliente aparece no
          diagnóstico — apenas nomes de tabelas e status de conexão.
        </p>
      </div>
    </div>
  );
}
