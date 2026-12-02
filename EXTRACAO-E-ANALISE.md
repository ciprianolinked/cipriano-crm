# Extração e Análise Competitiva de Propostas

O módulo **Inteligência Competitiva** (`/propostas/nova` + `POST /api/ai/analyze-competitor`) permite analisar propostas de concorrentes e gerar contrapropostas competitivas no padrão Cipriano Tech & Security.

## Capacidades
- **Até 6 arquivos simultâneos** (`.txt`, `.csv`, `.md`, `.json`, `.pdf`) ou colagem direta de texto/WhatsApp.
- **Separação automática por escopo**: `CFTV IP`, `Controle de Acesso`, `Rede e Infraestrutura`, `Energia e Proteção`, `Alarme e Perímetro`, `Projeto e Serviços Técnicos`.
- **Cruzamento automático com o catálogo ERP**: identifica marca, modelo e descrição equivalente no PostgreSQL (`catalog_items`) e aplica o preço de venda Cipriano.
- **Custos indiretos configuráveis**:
  - Miscelâneas de instalação e fixação (`5%` sobre equipamentos)
  - Infraestrutura seca, eletrodutos e canaletas (`10%` sobre equipamentos)
  - Mão de obra técnica de instalação e comissionamento
- **Motor híbrido com fallback**: utiliza exclusivamente a cadeia do Google AI Studio (`gemini-2.5-flash` → `gemini-2.5-pro` → `gemini-2.0-flash` → `gemini-2.5-flash-lite` → `gemini-1.5-flash`) e o motor de análise inteligente embutido local quando nenhuma chave está configurada.
