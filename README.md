# Cipriano Tech & Security — Propostas, CRM e Contratos

Aplicação Next.js 16 com PostgreSQL/Drizzle, propostas e contratos em PDF A4, CRM, manutenção mensal e consulta de CNPJ.

## Erro do GitHub: “menos de 100 arquivos por vez”

Esse é um limite do **upload pelo navegador do GitHub**, não um limite do projeto nem da Vercel. Não arraste a pasta de instalação inteira: `node_modules` contém milhares de dependências que são instaladas novamente com `npm ci`.

Em **/guia-publicacao#github-upload** há duas formas de baixar o projeto limpo:

- **Upload pelo navegador:** baixe os dois ZIPs de lotes. Cada lote tem menos de 100 arquivos e deve ser enviado em um commit separado para o mesmo repositório. Importe na Vercel somente depois de enviar os dois.
- **GitHub Desktop ou terminal Git (recomendado):** baixe o ZIP completo, extraia e publique todos os arquivos em um único commit.

Os pacotes excluem dependências instaladas, builds, caches, arquivos `.env` e dados do banco. O manifesto do pacote lista os arquivos e seus hashes SHA-256.

**Extraia cada ZIP antes de publicar. Não envie o ZIP sozinho como se fosse o código do site.** O repositório deve ter `package.json`, `src/` e os demais arquivos na raiz.

### Opção recomendada: GitHub Desktop (sem limite de 100 arquivos do navegador)

1. Instale o GitHub Desktop e entre na sua conta.
2. Crie um repositório vazio no GitHub, de preferência privado.
3. Extraia o ZIP em uma pasta nova no computador.
4. No GitHub Desktop: **File → Add local repository** e selecione a pasta extraída. Se a opção aparecer, escolha **create a repository** para inicializar Git nessa pasta.
5. Confira os arquivos: não devem aparecer `node_modules`, `.next`, `.env` ou chaves privadas.
6. Faça o commit inicial e clique em **Publish repository**. Selecione o repositório/conta corretos e mantenha privado se necessário.
7. Importe o repositório na Vercel **depois que todos os arquivos estiverem no GitHub**.

O Git/GitHub Desktop envia o commit completo; não é necessário dividir o código em vários envios de 100 arquivos.

### Alternativa: terminal Git

Crie um repositório vazio no GitHub. Abra o terminal **dentro da pasta extraída** e substitua os placeholders na URL abaixo:

```bash
git init
git add .
git status --short
git commit -m "Publicar painel Cipriano"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
git push -u origin main
```

Se a pasta já tiver um remoto, confira `git remote -v`; não adicione um remoto duplicado. Nunca use force push para sobrescrever um repositório existente sem conferir o histórico. Configure nome/e-mail do Git se solicitado. A autenticação é feita pelo GitHub/Gerenciador de Credenciais, não colocando tokens na URL.

### Se já enviou arquivos demais

- Não envie `node_modules`, `.next`, `.vercel`, caches ou `.env`.
- Se esses arquivos já foram commitados, remova-os do índice com `git rm -r --cached node_modules .next` (somente as pastas que existirem no índice), confira `.gitignore` e faça um novo commit.
- Se uma senha chegou a ser commitada, **rotacione a credencial**. Apagar o arquivo no último commit não remove segredos do histórico.
- O `.gitignore` protege commits Git; ele **não filtra arquivos arrastados pelo navegador**.

## Neon e Vercel

1. No Neon, abra o SQL Editor no branch/database correto e execute `public/neon-setup.sql`. O script é idempotente e não apaga registros.
2. Na Vercel, configure `DATABASE_URL` em **Settings → Environment Variables → Production**, usando a conexão pooled do Neon. Não use `NEXT_PUBLIC_DATABASE_URL`.
3. Opcional: configure o Gemini em **Identidade → Inteligência artificial** ou defina `GEMINI_API_KEY` no servidor. `OPENAI_API_KEY` continua disponível como alternativa legada.
4. Use Node.js 22.x, framework Next.js e comando de build `npm run build`.
5. Faça um novo deployment depois de alterar variáveis.
6. Valide `/api/health`: o esperado é `ok: true` e `code: "ready"`.

O guia completo fica em `/guia-publicacao`; o diagnóstico, em `/diagnostico`.

## Desenvolvimento local

Requer Node.js 22.x e PostgreSQL. Crie `.env.local` a partir de `.env.example` e preencha as variáveis localmente. Não commite credenciais.

```bash
npm ci
npx drizzle-kit push
npm run dev
```

Validação:

```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

## Gemini · configuração da IA

1. Crie uma chave da Gemini API em [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Em **Identidade → Inteligência artificial**, cole a chave, escolha a prioridade dos modelos e clique em **Testar conexão**. O teste usa uma mensagem simples, sem dados de clientes, e não salva a chave.
3. Confirme o aviso de privacidade e clique em **Salvar configuração**. A chave é criptografada no servidor e nunca é enviada de volta ao navegador.
4. Em falha temporária, cota excedida ou indisponibilidade de um modelo, o aplicativo tenta os próximos selecionados. A cota pode ser compartilhada pelo projeto Google; a alternância não garante disponibilidade.

**Gratuidade:** consulte [preços](https://ai.google.dev/gemini-api/docs/pricing) e [limites](https://ai.google.dev/gemini-api/docs/rate-limits) no Google. A camada gratuita depende do projeto e pode mudar; uma conta com faturamento ativo pode gerar custos. No plano gratuito, o Google pode usar conteúdo para melhorar seus produtos. Antes de enviar dados pessoais ou contratuais, revise as condições do provedor e sua política LGPD.

### Segurança da configuração

- Recomenda-se definir `AI_ENCRYPTION_KEY` (valor aleatório estável de pelo menos 32 caracteres) na Vercel/servidor **antes de salvar a chave**. Se não for definida, o app deriva a proteção de `DATABASE_URL`; mudar a URL exigirá recadastrar a chave. Não altere o segredo sem guardar o anterior e reconfigurar a chave.
- `AI_SETTINGS_TOKEN` opcional adiciona uma senha administrativa aos testes e alterações da configuração. Ela não substitui autenticação do CRM inteiro.
- O aplicativo ainda não tem login próprio. Proteja o painel e as APIs antes de adicionar segredos ou dados reais. Não exponha variáveis com prefixo `NEXT_PUBLIC_`.
- Alternativamente configure `GEMINI_API_KEY` no ambiente; a chave salva pelo painel tem prioridade. A OpenAI permanece disponível quando Gemini está desativado ou ausente, se `OPENAI_API_KEY` estiver configurada. Nunca há troca automática para um provedor pago depois de erro ou cota do Gemini.
- Em ambientes existentes, aplique apenas `drizzle/0002_gemini_configuration.sql`, idempotente, antes do deploy. A tabela também é criada pelo `public/neon-setup.sql` completo ou pela inicialização com permissão de criação.

## Documentos e revisão de OS

- Propostas, OS, contratos e termos de entrega incorporam IBM Plex Sans, IBM Plex Mono e Space Grotesk nos PDFs. Os arquivos TTF e as licenças ficam em `public/fonts/` e entram no ZIP de publicação. Não omita essa pasta no deploy.
- Os documentos usam texto escuro e rótulos seminegritos em fundo branco/claro. Gere o PDF novamente após publicar; arquivos já baixados não são atualizados.
- A revisão da OS envia o rascunho atual do editor, inclusive alterações ainda não salvas. A API retorna os quatro campos em JSON; não grava automaticamente no banco.
- O editor mostra campos alterados, antes/depois e **Desfazer IA**. Edits feitos durante a requisição não são sobrescritos. Confirme a revisão com **Salvar**.
- A revisão generativa usa o Gemini configurado em Identidade ou, se ele estiver ausente/desativado, a OpenAI configurada no servidor. Erros de chave, cota, conexão e resposta inválida preservam os textos.

### Testes de regressão

```bash
# Testes locais; chamadas ao provedor de IA são simuladas, sem custo externo.
npx tsx --test tests/os-rewrite.test.ts tests/document-output.test.ts
# Requer banco local preparado; cria e remove sua própria OS de teste.
npx tsx --test tests/os-rewrite-route.test.ts
# Requer a aplicação em localhost:3000 (ou TEST_BASE_URL).
npx playwright install --with-deps chromium
node tests/os-editor.browser.mjs
```

O teste de navegador verifica envio do texto não salvo, atualização do documento, desfazer, salvamento, erro do provedor, download de PDF, impressão e presença das fontes na exportação. As chamadas generativas são simuladas: isso não substitui um teste com a chave do ambiente de produção.

## Segurança e dados

- O ZIP contém apenas código/configuração/assets públicos, não um dump do banco.
- Dados de clientes, propostas e contratos ficam no PostgreSQL e não são exportados pelo pacote GitHub.
- `.env.example` contém somente placeholders.
- Antes de usar com dados reais, proteja o acesso ao painel. O aplicativo não possui autenticação própria integrada.
- Minutas contratuais exigem revisão humana/jurídica antes da assinatura.

Referência oficial: https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository

## Catálogo ERP, imagens e reanálise da proposta

- Catálogo: código/SKU, marca, segmento, tags, garantia, prazo, URL de imagem e histórico de preço. Use busca por termos, filtros de segmento/categoria/marca/tipo e “Ver arquivados”. Arquivar não apaga o histórico.
- Imagens na proposta: aba **Imagens**. Cole com Ctrl+V, arraste arquivos ou use o botão. Arraste na área para posicionar, redimensione pelo canto e ajuste legenda, escopo, opacidade, rotação e inclusão no PDF.
- Imagens do catálogo: o seletor mostra a miniatura quando o item tem URL de imagem. Você decide incluir ou não (o botão “Incluir” adiciona o item; a imagem entra se o item tiver URL cadastrada).
- Escopo na inclusão: escolha o segmento antes de incluir itens do catálogo. Isso organiza CFTV IP, Controle de Acesso e outros escopos no mesmo documento.
- Reanálise com IA: no painel de blocos, “Reanalisar com valores atuais” lê os itens e valores do editor — inclusive alterações não salvas — e reescreve blocos de escopo, equipamentos e integração. A IA não altera preços nem itens; respostas com números divergentes ou itens omitidos são recusadas. Revise o antes/depois e use “Desfazer reanálise” se quiser.
- Configuração de IA: cadastre e teste a chave Gemini em **Identidade**; a chave pode também ser fornecida pela variável `GEMINI_API_KEY` no servidor.

## Testes adicionais

```bash
npx tsx --test tests/pricing.test.ts tests/proposal-features.test.ts tests/os-rewrite.test.ts tests/document-output.test.ts
```
