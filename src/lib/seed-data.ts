import type { ProposalBlock, ProposalItem } from "@/db/schema";

export const CLIENTS = [
  {
    id: "a1f0c9d2-0001-4c1a-9a2b-5e2c7b9d0a11",
    name: "ASSOCIACAO DOS PROPRIETARIOS DO QUINTA DOS LAGOS",
    legalName: "ASSOCIACAO DOS PROPRIETARIOS DO QUINTA DOS LAGOS",
    cnpj: "08.237.301/0001-45",
    contactName: "João Paulo - Gestor",
    phone: "(12) 3206-7623",
    email: "financeiro@gerencialcond.com.br",
    city: "PARAIBUNA",
    state: "SP",
    segment: "Condomínio residencial",
  },
  {
    id: "a1f0c9d2-0002-4c1a-9a2b-5e2c7b9d0a12",
    name: "ASSOCIACAO VALE INDUSTRIAL PAULISTA",
    legalName: "ASSOCIACAO DOS ADQUIRENTES DE LOTES NO LOTEAMENTO VALE INDUSTRIAL PAULISTA",
    cnpj: "07.856.432/0001-48",
    contactName: "Eder",
    phone: "1233023379",
    email: "financeiro@gerencialcond.com.br",
    city: "JACAREI",
    state: "SP",
    segment: "Condomínio logístico",
  },
  {
    id: "a1f0c9d2-0003-4c1a-9a2b-5e2c7b9d0a13",
    name: "EDIFICIO ALTA VISTA",
    legalName: "EDIFICIO ALTA VISTA",
    cnpj: "62.333.906/0001-85",
    contactName: "Gerencial",
    phone: "1232067623",
    email: "contato@gerencialcond.com.br",
    city: "SAO JOSE DOS CAMPOS",
    state: "SP",
    segment: "Condomínio residencial",
  },
  {
    id: "a1f0c9d2-0004-4c1a-9a2b-5e2c7b9d0a14",
    name: "MATISS VILA EMA",
    legalName: "MATISS VILA EMA",
    cnpj: "69.581.638/0001-60",
    contactName: "Gerencial",
    phone: "1232067623",
    email: "contato@gerencialcond.com.br",
    city: "SAO JOSE DOS CAMPOS",
    state: "SP",
    segment: "Condomínio residencial",
  },
];

type ProposalSeed = {
  id: string;
  number: string;
  clientId: string;
  clientName: string;
  contactName?: string;
  clientSegment?: string;
  type: string;
  stage: string;
  value: number;
  monthlyValue?: number;
  issueDate: string;
  validUntil: string;
  validityDays?: number;
  nextAction?: string | null;
  nextActionDue?: string | null;
  lastActivityAt?: string | null;
  location?: string;
  priority?: string;
  briefing?: string;
  segment?: string;
  tags?: string[];
  includeArt?: boolean;
  equipmentTotal?: number;
  laborValue?: number;
  items?: ProposalItem[];
};

export const PROPOSALS: ProposalSeed[] = [
  {
    id: "3480490a-3333-4ad0-987d-c3d7fe2ddd7b",
    number: "CTS-2026-0002",
    clientId: "a1f0c9d2-0002-4c1a-9a2b-5e2c7b9d0a12",
    clientName: "ASSOCIACAO VALE INDUSTRIAL PAULISTA",
    contactName: "Eder",
    clientSegment: "Manutenção mensal",
    type: "completa",
    stage: "proposta",
    value: 30000,
    monthlyValue: 2500,
    issueDate: "2026-11-09",
    validUntil: "2026-11-29",
    validityDays: 20,
    nextAction: "Follow-up D+2: confirmar recebimento e identificar o decisor.",
    nextActionDue: "2026-11-27T17:37:00",
    lastActivityAt: "2026-11-25T10:12:00",
    location: "Jacareí / SP",
    priority: "alta",
    briefing:
      "Cliente pediu proposta de manutenção preventiva mensal para o condomínio logístico. Escopo: CFTV IP, controle de acesso e cerca elétrica. Negociação via Eder, financeiro Gerencial Cond.",
    segment: "Condomínio logístico",
    tags: ["CFTV IP", "Controle de acesso", "Cerca elétrica", "Redes estruturadas", "LGPD"],
    includeArt: true,
    equipmentTotal: 21950,
    laborValue: 8050,
  },
  {
    id: "effd934a-405d-4e85-8071-20b186f0d583",
    number: "CTS-2026-0003",
    clientId: "a1f0c9d2-0001-4c1a-9a2b-5e2c7b9d0a11",
    clientName: "ASSOCIACAO DOS PROPRIETARIOS DO QUINTA DOS LAGOS",
    contactName: "João Paulo - Gestor",
    clientSegment: "Manutenção mensal",
    type: "completa",
    stage: "proposta",
    value: 126000,
    monthlyValue: 10500,
    issueDate: "2026-11-13",
    validUntil: "2026-12-13",
    nextAction: null,
    nextActionDue: null,
    lastActivityAt: "2026-11-30T09:40:00",
    location: "Paraibuna / SP",
    priority: "alta",
    briefing:
      "Contrato anual de manutenção com SLA 8h e substituição programada de equipamentos. Decisão em assembleia de proprietários.",
    segment: "Condomínio residencial",
    tags: ["CFTV IP", "Controle de acesso", "Cerca elétrica", "LGPD"],
    includeArt: true,
    equipmentTotal: 78000,
    laborValue: 48000,
  },
  {
    id: "2f458742-e460-46d3-9302-afcd7469a145",
    number: "CTS-2026-0004",
    clientId: "a1f0c9d2-0002-4c1a-9a2b-5e2c7b9d0a12",
    clientName: "ASSOCIACAO VALE INDUSTRIAL PAULISTA",
    contactName: "Eder",
    type: "simples",
    stage: "ganho",
    value: 300,
    issueDate: "2026-11-17",
    validUntil: "2026-12-02",
    nextAction: null,
    nextActionDue: null,
    lastActivityAt: "2026-11-18T14:05:00",
    location: "Jacareí / SP",
    priority: "normal",
    briefing: "Visita técnica avulsa para diagnóstico de falha no gravador.",
    segment: "Condomínio logístico",
    tags: ["CFTV IP"],
    equipmentTotal: 0,
    laborValue: 300,
  },
  {
    id: "5736004e-22ab-4872-8200-6d53f482c2d6",
    number: "CTS-2026-0005",
    clientId: "a1f0c9d2-0003-4c1a-9a2b-5e2c7b9d0a13",
    clientName: "EDIFICIO ALTA VISTA",
    contactName: "Gerencial",
    type: "completa",
    stage: "novo",
    value: 4293.07,
    issueDate: "2026-11-24",
    validUntil: "2026-12-09",
    nextAction: "Revisar proposta e enviar ao cliente hoje.",
    nextActionDue: "2026-11-24T21:27:00",
    lastActivityAt: "2026-11-28T16:20:00",
    location: "São José dos Campos / SP",
    priority: "normal",
    briefing: "Ampliação de 4 câmeras IP na garagem e troca de switch PoE.",
    segment: "Condomínio residencial",
    tags: ["CFTV IP", "Redes estruturadas"],
    equipmentTotal: 3193.07,
    laborValue: 1100,
  },
  {
    id: "8724e524-f2d8-4272-b157-6bd6375fc0ff",
    number: "CTS-2026-0006",
    clientId: "a1f0c9d2-0004-4c1a-9a2b-5e2c7b9d0a14",
    clientName: "MATISS VILA EMA",
    contactName: "Gerencial",
    clientSegment: "Manutenção mensal",
    type: "completa",
    stage: "novo",
    value: 7198.2,
    monthlyValue: 599,
    issueDate: "2026-12-02",
    validUntil: "2026-12-17",
    nextAction: "Revisar proposta e enviar ao cliente hoje.",
    nextActionDue: "2026-12-02T15:51:00",
    lastActivityAt: "2026-12-01T11:05:00",
    location: "São José dos Campos / SP",
    priority: "normal",
    briefing: "Pacote de monitoramento mensal + 2 leitores faciais na portaria.",
    segment: "Condomínio residencial",
    tags: ["Controle de acesso", "Monitoramento 24h", "LGPD"],
    includeArt: true,
    equipmentTotal: 4174.06,
    laborValue: 3024.14,
  },
];

export const CONTRACTS = [
  {
    id: "1bf0ce18-4c5e-47c7-b994-e851ff7f3746",
    proposalId: "3480490a-3333-4ad0-987d-c3d7fe2ddd7b",
    clientId: "a1f0c9d2-0002-4c1a-9a2b-5e2c7b9d0a12",
    kind: "manutencao",
    title:
      "Manutenção mensal — ASSOCIACAO VALE INDUSTRIAL PAULISTA · CTS-2026-0002 / R01",
    object:
      "Prestação de serviços de manutenção preventiva e corretiva dos sistemas de CFTV IP, controle de acesso e cerca elétrica.",
    monthlyValue: 2500,
    indexCode: "IPCA",
    startDate: "2026-11-10",
    nextAdjustment: "2027-11-10",
    status: "rascunho",
  },
];

/* Catálogo · imagens e preços de venda reais importados do ERP. */
type CatalogSeed = {
  code: string;
  description: string;
  brand?: string;
  category?: string;
  unit?: string;
  supplier?: string;
  salePrice: number;
  imageUrl?: string;
};

export const CATALOG: CatalogSeed[] = [
  {
    code: "CAT-0001",
    description: "Leitor Facial Hikivision Ds-K1t673dx",
    brand: "Hikvision",
    category: "Controle de acesso",
    unit: "UN",
    supplier: "Distributor",
    salePrice: 2087.03,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRXzQy3UzxsPtF1qtrJudBTMuBWodZESeMMn3MGvPx_-g&s=10",
  },
  {
    code: "CAT-0002",
    description: "Câmera IP 2 MP VIP 1230 B FC+",
    brand: "Intelbras",
    category: "CFTV IP",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 448.41,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQyUj1V_2L1DxP11GzXWtmPmc_e4VGb3vrl2JIffH8Bzw&s=10",
  },
  {
    code: "CAT-0003",
    description: "ACIONADOR ABERTURA INFRAVERMELHO BT 4001",
    brand: "JFL",
    category: "Cerca elétrica",
    unit: "UN",
    supplier: "JFL",
    salePrice: 134.78,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRqq47eE-VQUX678eTy8O67vnADiVkLVC8nW3gZNWgzwA&s=10",
  },
  {
    code: "CAT-0004",
    description: "Caixa para CFTV VBOX 1100",
    brand: "Intelbras",
    category: "Infraestrutura",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 9.65,
    imageUrl:
      "https://eletronicasantana.vteximg.com.br/arquivos/ids/110672-1000-1000/Caixa-de-Passagem-CFTV-VBOX-1100-E-Intelbras-0.jpg?v=639021142265200000",
  },
  {
    code: "CAT-0005",
    description: "GRAVADOR DIG.DE VIDEO NVD 3032",
    brand: "Intelbras",
    category: "CFTV IP",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 1605.5,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQr_sHIn1sNPLhL-pm9EB1GRbX-VhJ_fXz_tuoOQZ7SFA&s",
  },
  {
    code: "CAT-0006",
    description: "Câmera IP 2 MP VIP 1230 D FC+",
    brand: "Intelbras",
    category: "CFTV IP",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 42.99,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS9O6Oyo0Exa3sHo8Pw9n23Yf5jpDJqWfsc4qwrdIjkQQ&s=10",
  },
  {
    code: "CAT-0007",
    description: "Bandejas 1U Intelbras",
    brand: "Intelbras",
    category: "Infraestrutura",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 47.39,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSQj3vC9R20N9EHraycBvM4kEsXQkdvtSUBGtIYZ_l39Q&s",
  },
  {
    code: "CAT-0008",
    description: "DISCO RIGIDO 8TB WD84PURZ",
    brand: "Western Digital",
    category: "Armazenamento",
    unit: "UN",
    supplier: "WD",
    salePrice: 995.11,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSCi7UuwPCIWnwAJ3b2Q9XU4Y0IKRc-rhCzhon0CM-YQQ&s=10",
  },
  {
    code: "CAT-0009",
    description: "Ubiquiti U6+",
    brand: "Ubiquiti",
    category: "Redes",
    unit: "UN",
    supplier: "Ubiquiti",
    salePrice: 1186.9,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS9JdRlPNYqVxWy2R3rtQWvDlaUXU76FycJBqxJ76ELfA&s=10",
  },
  {
    code: "CAT-0010",
    description: '"TV 32"" SMART"',
    brand: "Samsung",
    category: "Periféricos",
    unit: "UN",
    supplier: "Samsung",
    salePrice: 1300,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRCZIjyiCRqosa2VwHWm9AcxR3Ww31dg2Nv8G6Rumo7mg&s=10",
  },
  {
    code: "CAT-0011",
    description: "QUADRO DE COMANDOS STANDARD - 60X50X20",
    brand: "Tramontina",
    category: "Infraestrutura",
    unit: "UN",
    supplier: "Tramontina",
    salePrice: 259.35,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRxlcPZ2zsWCllu1nFkC-W_VO0ygX3fAaYgQSH3_GIpHg&s=10",
  },
  {
    code: "CAT-0012",
    description: "Nobreak Attiv 1800 Va - Sts",
    brand: "NHS",
    category: "Energia",
    unit: "UN",
    supplier: "NHS",
    salePrice: 2208.7,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS917WW0cCjGrOMKYMHbRKoL3HpbSTn69kD4eWmhkn97A&s",
  },
  {
    code: "CAT-0013",
    description: "FONTE CONVERSOR AUT AC/DC 12,8V 3A - EF 1203",
    brand: "Intelbras",
    category: "Energia",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 89.23,
    imageUrl:
      "https://backend.intelbras.com/sites/default/files/2021-11/EF_1203%2B_frontal_tampa_0.png",
  },
  {
    code: "CAT-0014",
    description: "BATERIA ESTACIONÁRIA SELADA VRLA 12V 7A - SP12-7ALS N",
    brand: "NHS",
    category: "Energia",
    unit: "UN",
    supplier: "NHS",
    salePrice: 98.67,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTT2XA2FgKpVtHNm-XddBED3NFlhzReSC-qP3Tmk3njiQ&s=10",
  },
  {
    code: "CAT-0015",
    description: "Fonte Estabilizada Fa1220s",
    brand: "Intelbras",
    category: "Energia",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 256.49,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRVQue-Cv8TxeqtDRQvntAm2sdAxY_ps6M9Fq1P_VIVw&s=10",
  },
  {
    code: "CAT-0016",
    description: "SWITCH 10 PORTAS 10/100/1000 COM 8P POE+ 2 UPLINK S1110G-PA",
    brand: "Intelbras",
    category: "Redes",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 830.77,
    imageUrl:
      "https://cdn.route66.com.br/fotos/produtos/25764/500/25764B.webp",
  },
  {
    code: "CAT-0017",
    description: "Rack 8ux19px570mm Intelbras Preto",
    brand: "Intelbras",
    category: "Infraestrutura",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 505.7,
    imageUrl:
      "https://images.kabum.com.br/produtos/fotos/sync_mirakl/303758/xlarge/Mini-Rack-Desmont-vel-De-Parede-8u-19-X-570mm-Intelbras-Mrd-857_1790385822.jpg",
  },
  {
    code: "CAT-0018",
    description: "CONECTOR RJ-45 CAT5e -50 UN",
    brand: "Intelbras",
    category: "Redes",
    unit: "CX",
    supplier: "Intelbras",
    salePrice: 12.57,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQrfcx6c9-2fzIIquXEm4tmLW-9OTYX1QteycI1PNcreQ&s=10",
  },
  {
    code: "CAT-0019",
    description: "SWITCH 5 PORTAS 10/100/1000 S1105G INTELBRAS",
    brand: "Intelbras",
    category: "Redes",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 144.26,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSyjML3qI4gpOnaZrvGOa_PTItEOwlcZblaSBcp7PtuHQ&s=10",
  },
  {
    code: "CAT-0020",
    description: "Cabo Pp 3 Vias De 2,5 Milimetros 3x2,5mm",
    brand: "Sil",
    category: "Cabeamento",
    unit: "MT",
    supplier: "Sil",
    salePrice: 29.37,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQj71EdTtyzy42YfLeft7we00R0xGbfdAzc6tLipW_DFw&s=10",
  },
  {
    code: "CAT-0021",
    description: "CABO LAN SOHOPLUS U/UTP CAT.5E 24AWGX4P CMX AZUL CX 305M",
    brand: "Intelbras",
    category: "Cabeamento",
    unit: "CX",
    supplier: "Intelbras",
    salePrice: 185.69,
    imageUrl: "https://cdn.route66.com.br/fotos/produtos/3164/500/3164A.webp",
  },
  {
    code: "CAT-0022",
    description: "SWITCH 24 PORTAS 10/100/1000 + 4 SFP S2328G-A",
    brand: "Intelbras",
    category: "Redes",
    unit: "UN",
    supplier: "Intelbras",
    salePrice: 1068.48,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQonFqyz7gtEpXumHE2bS5sSsfd4jPZabhDgH7z6eCmp4A&s",
  },
  {
    code: "CAT-0023",
    description: "RÉGUA DE TOMADA 5P",
    brand: "NHS",
    category: "Energia",
    unit: "UN",
    supplier: "NHS",
    salePrice: 5.98,
    imageUrl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSvWxwNBawpHiAdAf1Vmv3Z8QRbWuPJFDONHLSsp0TM7g&s=10",
  },
];

/* Blocos padrão por formato, com texto inicial real. */
export const defaultBlocksFor = (type: string): ProposalBlock[] => {
  if (type === "simples") {
    return [
      {
        id: "objeto",
        title: "Objeto",
        body: "Fornecimento, instalação e comissionamento de sistema de segurança eletrônica conforme levantamento técnico realizado no local.",
      },
      {
        id: "escopo",
        title: "Escopo resumido",
        body: "CFTV IP, controle de acesso e infraestrutura de rede necessária, com laudo técnico de entrega.",
      },
      {
        id: "investimento",
        title: "Investimento",
        body: "Valor global do fornecimento e dos serviços descritos, com materiais discriminados na tabela de itens.",
      },
      {
        id: "condicoes",
        title: "Condições e prazo",
        body: "Pagamento na assinatura e entrega técnica em até 15 dias corridos após a liberação de acesso.",
      },
      {
        id: "aceite",
        title: "Aceite",
        body: "Manifestação do contratante, com assinatura e carimbo, validando o objeto, o valor e as condições aqui descritas.",
      },
    ];
  }
  if (type === "produtos_servicos") {
    return [
      {
        id: "orcamento",
        title: "Orçamento de itens",
        body: "Relação de itens com quantidade, especificação, valor unitário e total, sujeita a confirmação de estoque.",
      },
    ];
  }
  return [
    {
      id: "identificacao",
      title: "Identificação da proposta",
      body: "Proposta comercial e técnica emitida pela Cipriano Tech & Security, identificada pelo número do documento, data de emissão e prazo de validade.",
    },
    {
      id: "objeto",
      title: "Objeto",
      body: "Fornecimento de equipamentos, materiais e serviços de instalação, configuração e comissionamento de sistemas eletrônicos de segurança.",
    },
    {
      id: "empresa",
      title: "Apresentação da empresa",
      body: "Empresa especializada em projetos e instalação de sistemas de segurança eletrônica, com responsável técnico habilitado e atuação em condomínios, indústrias e comércio.",
    },
    {
      id: "escopo",
      title: "Escopo técnico proposto",
      body: "Levantamento em campo, projeto executivo, fornecimento, instalação, configuração, testes e treinamento da equipe do cliente.",
    },
    {
      id: "layout",
      title: "Layout e pontos de cobertura",
      body: "Definição dos pontos de cobertura com base nas áreas críticas do local, priorizando entradas, circulação e perímetro.",
    },
    {
      id: "equipamentos",
      title: "Equipamentos e materiais",
      body: "Todos os equipamentos fornecidos são novos, lacrados e acompanhados de nota fiscal e garantia de fábrica.",
    },
    {
      id: "servicos",
      title: "Serviços e mão de obra",
      body: "Equipe técnica própria com ferramental adequado, incluindo fixação, acabamento, identificação de cabos e limpeza do local.",
    },
    {
      id: "normas",
      title: "Normas técnicas aplicadas",
      body: "ABNT NBR 5410 (instalações elétricas de baixa tensão), NBR 5419 (proteção contra descargas atmosféricas), NBR 14565 (cabeamento estruturado) e NBR 15665 (sistemas de CFTV).",
    },
    {
      id: "aterramento",
      title: "Aterramento e infraestrutura",
      body: "Verificação do aterramento existente e instalação de DPS quando necessário, garantindo proteção dos equipamentos e das pessoas.",
    },
    {
      id: "integracao",
      title: "Controle de acesso e integração",
      body: "Integração entre CFTV, controle de acesso e alarme perimetral, com gerenciamento centralizado e registros auditáveis.",
    },
    {
      id: "investimento",
      title: "Investimento e condições de pagamento",
      body: "Condições comerciais descritas no bloco de valores, com parcelamento na assinatura e saldo na entrega técnica.",
    },
    {
      id: "cronograma",
      title: "Prazo de execução e cronograma",
      body: "Cronograma físico-financeiro apresentado após a assinatura, considerando a disponibilidade de materiais e o acesso ao local.",
    },
    {
      id: "matriz",
      title: "Matriz de responsabilidade",
      body: "Define as responsabilidades da contratada e da contratante em cada etapa: projeto, fornecimento, instalação, energia, acesso e aceite.",
    },
    {
      id: "art",
      title: "ART / projeto executivo e memorial descritivo",
      body: "Emissão de Anotação de Responsabilidade Técnica e entrega de projeto executivo e memorial descritivo, quando contratado.",
    },
    {
      id: "garantia",
      title: "Garantia e assistência técnica",
      body: "Garantia de 12 meses contra defeitos de fabricação e instalação, com suporte remoto e atendimento em campo sob contrato.",
    },
    {
      id: "lgpd",
      title: "LGPD e confidencialidade",
      body: "Tratamento de imagens e dados pessoais em conformidade com a Lei 13.709/2018, com definição do encarregado e das finalidades de tratamento.",
    },
    {
      id: "validade",
      title: "Validade da proposta",
      body: "Proposta válida por 15 dias corridos contados da data de emissão, sujeita a reajuste de preços de fornecedores.",
    },
    {
      id: "condicoes",
      title: "Condições comerciais gerais",
      body: "Preços em reais, impostos inclusos, frete incluso no raio de atendimento e disponibilidade sujeita a estoque do fabricante.",
    },
    {
      id: "aceite",
      title: "Aceite",
      body: "Aceite formal do contratante por assinatura digital ou física, transformando esta proposta em contrato de fornecimento e serviços.",
    },
  ];
};
