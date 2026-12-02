# Cipriano Tech & Security · Propostas & CRM

Central comercial completa desenvolvida com **Next.js (App Router)**, **PostgreSQL** e **Drizzle ORM**.

## Módulos incluídos
- **Painel comercial (`/`)**: KPIs do funil, alertas de foco do dia, distribuição por etapa, últimas propostas e agenda de vendas.
- **Nova proposta (`/propostas/nova`)**: gerador em 3 etapas, atalhos de 60s, leitura de briefing do WhatsApp e **Inteligência Competitiva (até 6 arquivos)** com cruzamento ao catálogo ERP.
- **Propostas (`/propostas` e `/propostas/[id]`)**: 3 formatos (Simples, Completa 19 blocos, Produtos & Serviços), biblioteca de cláusulas ABNT/SLA/LGPD/ART, revisões, duplicação, geração de contrato, termo de entrega, OS e PDF A4 timbrado.
- **Ordens de serviço (`/os` e `/os/[id]`)**: operação em campo, geração automática de orçamento vinculado e relatório técnico A4.
- **Contratos (`/contratos`)** e **Manutenção (`/manutencao`)**: minutas vinculadas às propostas e reajuste anual com comparativo IPCA, IGP-M e INPC.
- **Termos de entrega (`/termos`)**: comissionamento com checklist técnico, LGPD e PDF A4.
- **CRM Kanban (`/crm`)**: arrastar e soltar entre 5 etapas com agendamento automático de follow-up D+2.
- **Clientes (`/clientes`)**: base comercial com consulta automática de CNPJ.
- **Catálogo ERP (`/catalogo`)**: custo base do fornecedor, código automático, proteção contra duplicados, preenchimento por IA com busca de imagem direto do fabricante e importação de orçamento de fornecedor.
- **Precificação na Proposta (`/propostas/[id]`)**: Markup (%) e BDI (%) configuráveis em massa ou individualmente por produto, adição de produtos fora do catálogo direto no segmento e cálculo ao vivo de custo × venda × margem.
- **Identidade & IA (`/configuracoes`)**: timbrado oficial e cadeia de fallback exclusiva do Google AI Studio (Gemini) + motor de análise embutido sem chave.
- **Diagnóstico (`/diagnostico`) e Publicação (`/publicar`)**: verificação ao vivo do PostgreSQL/Neon, auto-sincronização de esquema e SQL idempotente.
