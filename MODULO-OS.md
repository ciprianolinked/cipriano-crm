# Módulo de Ordens de Serviço (OS)

O módulo **Ordens de Serviço** (`/os`, `/os/[id]` e `/api/service-orders`) controla a operação técnica em campo integrada ao fluxo comercial de propostas.

## Fluxo operacional
1. **Abertura da OS**: manualmente em `/os` ou diretamente a partir de uma proposta em `/propostas/[id]` (botão **Gerar OS**), vinculando `originProposalId` / `originProposalNumber`.
2. **Ciclo de status**: `Aberta` → `Agendada` → `Em execução` → `Aguardando orçamento` → `Aguardando aprovação` → `Concluída` / `Cancelada`.
3. **Execução em campo**: registro de diagnóstico técnico, solução aplicada, técnico responsável, peças/materiais, mão de obra e assinatura do cliente.
4. **Orçamento vinculado automático**: quando a OS exige peças ou serviços extras, o botão **Gerar orçamento vinculado** (`POST /api/service-orders/[id]`) cria automaticamente uma proposta comercial (`CTS-AAAA-NNNN`) vinculada à OS (`budgetProposalId`).
5. **PDF A4 Timbrado**: impressão oficial com cabeçalho navy Cipriano, CREA-SP, CNPJ e assinatura de conferência.
