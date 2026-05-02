import Dexie, { Table } from "dexie";

export type Unit = "g" | "ml" | "un";

export interface Insumo {
  id?: number;
  nome: string;
  unidade: Unit; // unidade base de consumo (g, ml, un)
  createdAt: number;
}

export interface CompraInsumo {
  id?: number;
  insumoId: number;
  marca?: string;
  quantidade: number; // na unidade base (ex.: 1000 se comprou 1kg e unidade = g)
  quantidadeRestante?: number;
  preco: number; // total pago
  data: number;
}

// ─── Tipos de Cardápio para Delivery ─────────────────────────────────────────
export interface ProdutoTamanho {
  nome: string;         // "P", "M", "G", "GG"
  preco: number;
}

export interface ProdutoAdicional {
  nome: string;         // "Granola", "Leite Condensado"
  preco: number;        // 3.00
}

export interface ProdutoGrupoAdicional {
  nome: string;         // "Coberturas", "Extras"
  minSelecao: number;   // 0 = opcional
  maxSelecao: number;   // -1 = ilimitado
  itens: ProdutoAdicional[];
}

export interface Produto {
  id?: number;
  tipo?: "proprio" | "revenda";
  nome: string;
  sku?: string;
  categoria?: string;
  descricao?: string;
  precoVendaSugerido?: number;
  validadeDias?: number;
  estoqueMinimo?: number;
  createdAt: number;
  exibirNaLoja?: boolean;       // Exibir no catálogo público de pedidos
  imagemUrlLoja?: string;       // URL ou base64 da imagem para a loja
  semEstoque?: boolean;         // Produto feito na hora, sem controle de estoque
  checklistQualidade?: string[]; // Checklist personalizado de qualidade
  // Delivery / Cardápio interativo
  tipoCardapio?: "simples" | "montavel" | "pizza";
  tamanhos?: ProdutoTamanho[];       // Ex: [{nome:"M",preco:30},{nome:"G",preco:45}]
  maxSabores?: number;               // Ex: 2 sabores para pizza
  gruposAdicionais?: ProdutoGrupoAdicional[];
  isDestaque?: boolean;          // Produto em destaque no cardápio
  precoPromocional?: number;      // Preço de oferta
  isCombo?: boolean;             // Se é um combo de produtos
  comboItens?: { produtoId: number; quantidade: number }[]; // Itens do combo
  synced?: number;
}

export interface ReceitaItem {
  insumoId: number;
  quantidade: number; // na unidade base do insumo
}

export interface Receita {
  id?: number;
  produtoId: number;
  rendimento: number; // quantas unidades produz por receita
  itens: ReceitaItem[];
}

export interface Producao {
  id?: number;
  produtoId: number;
  usuarioId?: string; // ID do colaborador (Supabase Auth)
  operacaoId?: number; // Filial ou Fábrica de origem
  lote: string;
  quantidade: number;
  custoUnitario: number; // snapshot
  custoTotal: number;
  data: number;
  validade?: number; // timestamp
  estoqueRestante: number;
  isTransfer?: boolean; // Se foi gerado via transferência (não conta no ranking de fab)
  gastoOcultoTipo?: "fixo" | "percentual";
  gastoOcultoValor?: number;
  custoExtra?: number;
}

export interface Operacao {
  id?: number;
  nome: string;
  tipo?: "loja" | "fabrica" | "outro";
  createdAt: number;
  synced?: number;
}

export interface Cliente {
  id?: number;
  nome: string;
  tipo: "direto" | "revenda";
  tipoPessoa?: "PF" | "PJ";
  documento?: string; // CPF ou CNPJ
  razaoSocial?: string;
  email?: string;
  telefone?: string;
  endereco?: string; // Endereço completo legado
  rua?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  pontoReferencia?: string;
  contato?: string; // Mantido para compatibilidade

  // CRM & Fidelização
  preferencias?: string;
  tags?: string[];
  pontosFidelidade?: number;
  dataNascimento?: number;

  // Logística
  horarioInicio?: string;      // ex: "08:00"
  horarioFim?: string;         // ex: "18:00"
  recebimentoInicio?: string;  // ex: "09:00"
  recebimentoFim?: string;     // ex: "11:00"
  latitude?: number;
  longitude?: number;
  synced?: number;
}

export interface Venda {
  id?: number;
  produtoId: number;
  usuarioId?: string; // ID do vendedor (Supabase Auth)
  producaoId?: number; // lote vinculado
  clienteId?: number;
  operacaoId?: number; // loja/fabrica onde ocorreu
  modo: "direta" | "revenda";
  origem: "interno" | "ifood";
  quantidade: number;
  precoUnitario: number;
  total: number;
  data: number;
  statusPagamento?: "pago" | "pendente"; // Opcional para manter legado (undefined = pago)
  dataPagamento?: number;
  dataVencimento?: number;
  formaPagamento?: string;
}

export interface Avaria {
  id?: number;
  produtoId: number;
  producaoId?: number;
  clienteId?: number;
  operacaoId?: number; // loja/fabrica onde ocorreu
  quantidade: number;
  custoUnitario: number; // snapshot
  custoTotal: number;
  motivo?: string;
  data: number;
}

export interface NotaFiscal {
  id?: number;
  dataEmissao: number;
  numeroNF?: string;
  nomeEmissor?: string;
  cnpjEmissor?: string;
  valorTotal: number;
  descricao?: string;
  synced?: number;
}

export interface AuditoriaItem {
  produtoId: number;
  producaoId?: number;
  estoqueSistema: number;
  estoqueFisico: number;
  divergencia: number;
  custoDivergencia: number;
}

export interface Auditoria {
  id?: number;
  data: number;
  usuarioId?: string;
  operacaoId?: number;
  itens: AuditoriaItem[];
  custoTotalDivergencia: number;
  unidadesDesviadas: number;
  synced?: number;
}

export interface CategoriaDespesa {
  id?: number;
  lojaAdminId: string;
  nome: string;
  synced?: number;
}

export interface Despesa {
  id?: number;
  data: number;
  descricao: string;
  categoriaId: number;
  operacaoId?: number; // De onde saiu o gasto
  valor: number;
  usuarioId?: string;
  synced?: number;
}

export interface AppConfig {
  id: string; // "settings"
  showSKU: boolean;
  useBatchTracking: boolean;
  companyName?: string;
  companyLogo?: string; // base64
  brandColor?: string;
  notificacaoSomAtivada?: boolean;
  notificacaoSomArquivo?: string;
  tipoNegocio?: "produtor" | "lanchonete"; // Modo de operação do sistema
  synced?: number;
}

export interface PlanoConfig {
  nome: string;
  valor: number;
  valorUsuarioExtra: number;
  permiteUsuarios: boolean;
  modulos: string[];
}

// ─── Módulo de Pedidos ───────────────────────────────────────────────────────

export interface PedidoPersonalizacao {
  sabores?: string[];                        // ["Calabresa", "Mussarela"]
  adicionais?: { nome: string; preco: number }[];
  tamanho?: string;                          // "G"
  observacao?: string;                       // "Sem cebola"
}

export interface PedidoItem {
  produtoId: number;
  nomeProduto: string;      // snapshot do nome no momento do pedido
  precoUnitario: number;    // snapshot do preço
  quantidade: number;
  subtotal: number;
  personalizacao?: PedidoPersonalizacao;
}

export interface Pedido {
  id?: number;
  numero: string;                    // "PED-0001"
  status: "novo" | "confirmado" | "em_preparo" | "pronto" | "em_rota" | "entregue" | "cancelado";
  nomeCliente: string;
  clienteId?: number;                // ID do cliente se já cadastrado
  telefoneCliente?: string;
  enderecoEntrega?: string;          // Legado
  ruaEntrega?: string;
  numeroEntrega?: string;
  bairroEntrega?: string;
  cidadeEntrega?: string;
  estadoEntrega?: string;
  cepEntrega?: string;
  pontoReferenciaEntrega?: string;
  observacoes?: string;
  observacoesEntrega?: string;       // Observações do entregador/motoboy
  itens: PedidoItem[];
  total: number;
  dataPedido: number;
  dataEntregaSolicitada?: number;    // timestamp solicitado pelo cliente
  isUrgente?: boolean;               // Reposição de urgência
  dataEntregaProposta?: number;      // timestamp proposto pelo operador
  dataEntregaRealizada?: number;     // timestamp da entrega efetiva
  notaOperador?: string;
  lojaAdminId?: string;              // user_id do admin dono da loja
  
  // Integração iFood
  origem: "interno" | "ifood";
  ifoodOrderId?: string;
  ifoodDisplayId?: string;
  
  // Delivery
  modoRecebimento?: "delivery" | "retirada";
  taxaEntrega?: number;
  formaPagamento?: string;           // "Dinheiro", "PIX", "Cartão", "Online"
  trocoPara?: number;                // Se pagamento em dinheiro
  
  // Logística & Rotas
  latitudeEntrega?: number;
  longitudeEntrega?: number;
  sequenciaRota?: number;
  distanciaEstMetros?: number;
  tempoEstMinutos?: number;
  
  synced?: number;
  updated_at?: number;
}

export interface TaxaBairro {
  bairro: string;
  taxa: number;
}

export interface HorarioDia {
  aberto: boolean;
  inicio: string;
  fim: string;
}

export interface LojaConfig {
  id: string;                        // sempre "loja"
  slug: string;                      // ex: "padaria-da-maria"
  nomeLoja: string;
  descricao?: string;
  ativa: boolean;
  aceitandoPedidos: boolean;
  mensagemBoasVindas?: string;
  whatsappContato?: string;
  produtosExibidos: number[];        // IDs dos produtos selecionados
  heroImage?: string;                // URL da imagem de banner
  corFundo?: string;                 // Cor de fundo da loja (ex: #f8fafc)
  
  // Delivery Config
  modoEntrega?: "delivery" | "retirada" | "ambos";
  raioEntregaKm?: number;
  modoPagamento?: "online" | "entrega" | "ambos"; // Admin configura
  formasPagamento?: string[];          // ["Dinheiro", "PIX", "Cartão"]
  modoTaxaEntrega?: "distancia" | "bairro" | "raio";
  taxaEntregaBase?: number;
  taxaPorKm?: number;
  taxasPorBairro?: TaxaBairro[];
  zonasRaio?: ZonaEntrega[];
  latLoja?: number;
  lngLoja?: number;
  enderecoLojaCompleto?: string;
  cidadeLoja?: string;
  ufLoja?: string;
  horarioAbertura?: string;            // Legado
  horarioFechamento?: string;          // Legado
  horariosSemana?: Record<number, HorarioDia>; // 0=domingo, 1=segunda...
  feriados?: string[];                 // Datas em formato YYYY-MM-DD
  tempoMedioPreparoMin?: number;       // 30
  
  synced?: number;
}

export interface ZonaEntrega {
  id: string;
  nome: string;
  tipo: 'raio' | 'poligono';
  centro?: { lat: number, lng: number };
  raioKm?: number;
  pontos?: { lat: number, lng: number }[];
  taxa: number;
}

export interface Solicitacao {
  id?: number;
  tipo: "excluir_venda" | "excluir_producao" | "excluir_compra_revenda" | "excluir_compra_insumo" | "excluir_avaria" | "excluir_despesa";
  dados: any;
  usuarioId: string;
  usuarioNome: string;
  data: number;
  status: "pendente" | "aprovado" | "rejeitado";
  motivo?: string;
  synced?: number;
}

export interface InspeccaoQualidade {
  id?: number;
  producaoId: number;
  data: number;
  status: "aprovado" | "reprovado" | "alerta";
  checklist: { item: string; ok: boolean }[];
  observacoes?: string;
  usuarioId: string;
  synced?: number;
}


export const MODULOS_DISPONIVEIS = [
  { 
    id: "dashboard", 
    label: "Painel Geral (Dashboard)", 
    subModulos: [
      { id: "dash_geral", label: "Aba: Visão Geral" },
      { id: "dash_vendas", label: "Aba: Vendas" },
      { id: "dash_operacoes", label: "Aba: Produção" },
      { id: "dash_estoque", label: "Aba: Estoque Inteligente" }
    ]
  },
  { 
    id: "insumos", 
    label: "Insumos & Ingredientes", 
    subModulos: [
      { id: "insumos_cadastro", label: "Aba: Cadastro" },
      { id: "insumos_precos", label: "Aba: Histórico de Preços" },
      { id: "insumos_estoque", label: "Aba: Saldo em Estoque" },
      { id: "insumos_compras", label: "Aba: Lançar Compras" }
    ]
  },
  { 
    id: "produtos", 
    label: "Produtos & Catálogo", 
    subModulos: [
      { id: "produtos_proprios", label: "Aba: Fichas Técnicas / Receitas" },
      { id: "produtos_revenda", label: "Aba: Produtos de Revenda" },
      { id: "produtos_precos", label: "Aba: Precificação Dinâmica" },
      { id: "produtos_catalogo", label: "Aba: Catálogo Digital" }
    ]
  },
  { 
    id: "producao", 
    label: "Produção / Fábrica", 
    subModulos: [
      { id: "producao", label: "Aba: Hub Produção" },
      { id: "materiais", label: "Aba: Hub Insumos" },
      { id: "catalogo", label: "Aba: Hub Catálogo" },
      { id: "perdas", label: "Aba: Hub Perdas" },
      { id: "lancamento", label: "Interno: Lançar Lote" },
      { id: "estoque", label: "Interno: Estoque Atual" },
      { id: "historico", label: "Interno: Histórico" },
      { id: "gestao", label: "Interno: Indicadores" }
    ]
  },
  { 
    id: "vendas", 
    label: "Vendas / PDV",
    subModulos: [
      { id: "lancamento", label: "Aba: PDV / Caixa Livre" },
      { id: "historico", label: "Aba: Histórico de Vendas" }
    ]
  },
  { 
    id: "pedidos", 
    label: "Gestão de Pedidos",
    subModulos: [
      { id: "pedidos_gestao", label: "Aba: Gestão de Pedidos" },
      { id: "pedidos_loja", label: "Aba: Configurar Loja" },
      { id: "pedidos_cupom", label: "Aba: Cupons de Desconto" }
    ]
  },
  { 
    id: "entrega", 
    label: "Logística e Entregas",
    subModulos: [
      { id: "entrega_hub", label: "Aba: Painel do Entregador" },
      { id: "entrega_gestao", label: "Aba: Gestão de Rotas" },
      { id: "entrega_configs", label: "Aba: Taxas de Entrega/Bairros" }
    ]
  },
  { 
    id: "despesas", 
    label: "Financeiro / Despesas",
    subModulos: [
      { id: "despesas_lancamento", label: "Aba: Lançar Despesa" },
      { id: "despesas_historico", label: "Aba: Histórico Financeiro" },
      { id: "despesas_categorias", label: "Aba: Categorias" },
      { id: "despesas_DRE", label: "Aba: Demonstrativo (DRE)" }
    ]
  },
  { id: "recebimentos", label: "Contas a Receber" },
  { id: "avarias", label: "Avarias e Perdas" },
  { id: "qualidade", label: "Gestão de Qualidade" },
  { id: "clientes", label: "Gestão de Clientes" },
  { id: "usuarios", label: "Gestão de Equipe" },
  { id: "ajustes", label: "Ajustes do Sistema" },
];

export interface AppConfigSistema {
  id: string; // "config"
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceKey?: string;
  supabasePat?: string; // Personal Access Token para Management API
  asaasApiKey?: string;
  asaasWebhookSecret?: string;
  sandboxMode?: boolean;
  // Legacy (mantido para compat)
  mensalidade?: number;
  valorUsuarioAdicional?: number;
  // Novos planos
  planos?: {
    basico: PlanoConfig;
    intermediario: PlanoConfig;
    empresarial: PlanoConfig;
  };
  
  // Integração iFood
  ifoodClientId?: string;
  ifoodClientSecret?: string;
  ifoodMerchantId?: string;
  ifoodEnabled?: boolean;
  ifoodSandbox?: boolean;
}

// Check if we are in demo mode to isolate database
const IS_DEMO = localStorage.getItem("precifica_demo_active") === "true";
const DB_NAME = IS_DEMO ? "precificacao_demo_db" : "precificacao_offline_v1";

class AppDB extends Dexie {
  insumos!: Table<Insumo, number>;
  compras!: Table<CompraInsumo, number>;
  produtos!: Table<Produto, number>;
  receitas!: Table<Receita, number>;
  producoes!: Table<Producao, number>;
  clientes!: Table<Cliente, number>;
  operacoes!: Table<Operacao, number>;
  vendas!: Table<Venda, number>;
  avarias!: Table<Avaria, number>;
  notasfiscais!: Table<NotaFiscal, number>;
  auditorias!: Table<Auditoria, number>;
  categoriasdespesa!: Table<CategoriaDespesa, number>;
  despesas!: Table<Despesa, number>;
  config!: Table<AppConfig, string>;
  configSistema!: Table<AppConfigSistema, string>;
  pedidos!: Table<Pedido, number>;
  lojaConfig!: Table<LojaConfig, string>;
  solicitacoes!: Table<Solicitacao, number>;
  qualidade!: Table<InspeccaoQualidade, number>;
  perfis!: Table<any, string>; // Tabela local para mock de usuários em modo demo


  constructor() {
    super(DB_NAME);
    
    // Versão 1 inicial
    this.version(1).stores({
      insumos: "++id, nome",
      compras: "++id, insumoId, data",
      produtos: "++id, nome",
      receitas: "++id, produtoId",
      producoes: "++id, produtoId, data, validade",
      clientes: "++id, nome",
      vendas: "++id, produtoId, clienteId, data",
      avarias: "++id, produtoId, clienteId, data",
    });

    // Versão 4: Multi-usuário e Sync
    this.version(4).stores({
      configSistema: "id",
      insumos: "++id, nome, synced",
      compras: "++id, insumoId, data, synced",
      produtos: "++id, nome, synced",
      receitas: "++id, produtoId, synced",
      producoes: "++id, produtoId, data, validade, synced",
      clientes: "++id, nome, synced",
      vendas: "++id, produtoId, clienteId, data, synced",
      avarias: "++id, produtoId, clienteId, data, synced",
    }).upgrade(async tx => {
      await tx.table("configSistema").add({
        id: "config",
        mensalidade: 49.90
      });
      const tables = ["insumos", "compras", "produtos", "receitas", "producoes", "clientes", "vendas", "avarias"];
      for (const table of tables) {
        await tx.table(table).toCollection().modify({ synced: 0, updated_at: Date.now() });
      }
    });

    // Versão 16: Padronização total em minúsculas para compatibilidade Supabase
    this.version(16).stores({
      insumos: "++id, nome, synced",
      compras: "++id, insumoId, data, synced",
      produtos: "++id, nome, synced",
      receitas: "++id, produtoId, synced",
      producoes: "++id, produtoId, data, validade, synced, usuarioId, operacaoId",
      clientes: "++id, nome, synced",
      vendas: "++id, produtoId, clienteId, data, synced, usuarioId, statusPagamento",
      avarias: "++id, produtoId, clienteId, data, synced",
      notasfiscais: "++id, dataEmissao, synced",
      auditorias: "++id, data, operacaoId, synced",
      categoriasdespesa: "++id, nome, synced",
      despesas: "++id, data, operacaoId, categoriaId, synced",
      operacoes: "++id, nome, synced",
      pedidos: "++id, numero, status, nomeCliente, dataPedido, lojaAdminId, synced",
      lojaConfig: "id, slug",
      config: "id",
      configSistema: "id"
    });

    // Versão 18: Sincronização de Configurações e Lojas
    this.version(18).stores({
      config: "id, synced",
      lojaConfig: "id, slug, synced",
      solicitacoes: "++id, tipo, status, data, usuarioId, synced"
    });

    // Versão 19: Sincronização de Configurações Globais (Planos, etc)
    this.version(19).stores({
      configSistema: "id, synced"
    });

    // Versão 20: Fila de exclusão para sincronismo cloud
    this.version(20).stores({
      sync_deletions: "++id, table, remoteId, userId"
    });

    // Versão 21: Endereços estruturados em Clientes e Pedidos
    this.version(21).stores({
      clientes: "++id, nome, cep, cidade, synced",
      pedidos: "++id, numero, status, nomeCliente, clienteId, dataPedido, lojaAdminId, synced"
    });

    // Versão 22: Módulo de Qualidade e CRM
    this.version(22).stores({
      qualidade: "++id, producaoId, data, status, synced",
      clientes: "++id, nome, documento, email, telefone, synced",
      produtos: "++id, nome, categoria, sku, synced",
      perfis: "id"
    });

    // Versão 23: Módulo de Delivery (Lanchonetes & Produtores)
    this.version(23).stores({
      produtos: "++id, nome, categoria, sku, tipoCardapio, synced",
      pedidos: "++id, numero, status, nomeCliente, clienteId, modoRecebimento, dataPedido, lojaAdminId, synced"
    });

    // Versão 24: Integração iFood
    this.version(24).stores({
      pedidos: "++id, numero, status, nomeCliente, ifoodOrderId, origem, dataPedido, synced",
      vendas: "++id, produtoId, data, statusPagamento, origem, synced",
      configSistema: "id, synced"
    });

    // ─── HOOKS DE SINCRONIZAÇÃO AUTOMÁTICA ───
    // Garante que qualquer inserção ou alteração marque o registro para sincronismo (synced: 0)
    // Exceto se a alteração vier do próprio motor de sync (que define synced: 1)
    const tablesToHook = [
      "insumos", "compras", "produtos", "receitas", "producoes", 
      "clientes", "vendas", "avarias", "pedidos", "operacoes", 
      "notasfiscais", "auditorias", "categoriasdespesa", "despesas",
      "solicitacoes", "config", "lojaConfig", "configSistema", "qualidade"
    ];

    tablesToHook.forEach(tableName => {
      // @ts-ignore
      const table = this[tableName];
      if (!table) return;

      table.hook('creating', (primKey: any, obj: any) => {
        const isDemoSession = localStorage.getItem("precifica_demo_active") === "true";
        if (obj.synced !== 1 && !isDemoSession) {
          obj.synced = 0;
          obj.updated_at = Date.now();
          // Notifica o motor de sincronismo sobre a alteração
          window.dispatchEvent(new CustomEvent('dexie-change', { detail: { tableName } }));
        }
      });

      table.hook('updating', (mods: any) => {
        const isDemoSession = localStorage.getItem("precifica_demo_active") === "true";
        if (mods.synced !== 1 && !isDemoSession) {
          window.dispatchEvent(new CustomEvent('dexie-change', { detail: { tableName } }));
          return { ...mods, synced: 0, updated_at: Date.now() };
        }
      });
    });
  }
}

export const db = new AppDB();

// Sincronização automática via hooks removida para evitar bloqueios em massa.
// O controle de sync agora é feito exclusivamente via lib/sync.ts para maior estabilidade.

// Preço médio por unidade base do insumo (média ponderada de todas as compras)
export async function precoMedioInsumo(insumoId: number): Promise<number> {
  const compras = await db.compras.where("insumoId").equals(insumoId).toArray();
  const totalQtd = compras.reduce((s, c) => s + c.quantidade, 0);
  const totalPreco = compras.reduce((s, c) => s + c.preco, 0);
  return totalQtd > 0 ? totalPreco / totalQtd : 0;
}

export async function custoReceita(receita: Receita): Promise<number> {
  let total = 0;
  for (const item of receita.itens) {
    const preco = await precoMedioInsumo(item.insumoId);
    total += preco * item.quantidade;
  }
  return total;
}

/**
 * Calcula o custo unitário médio de um produto.
 * Prioriza o custo médio dos lotes produzidos/comprados.
 * Fallback para o custo da receita se for produção própria sem lotes.
 */
export async function getCustoUnitario(produtoId: number): Promise<number> {
  // 1. Tenta buscar custo médio nos lotes de produção/revenda
  const lotes = await db.producoes.where("produtoId").equals(produtoId).toArray();
  if (lotes.length > 0) {
    const totalQtd = lotes.reduce((s, l) => s + l.quantidade, 0);
    const totalCusto = lotes.reduce((s, l) => s + l.custoTotal, 0);
    if (totalQtd > 0) return totalCusto / totalQtd;
  }

  // 2. Fallback para receita (se for produção própria)
  const prod = await db.produtos.get(produtoId);
  if (prod?.tipo === "proprio") {
    const receita = await db.receitas.where("produtoId").equals(produtoId).first();
    if (receita && receita.rendimento > 0) {
      const custoTotalReceita = await custoReceita(receita);
      return custoTotalReceita / receita.rendimento;
    }
  }

  return 0;
}


export async function exportBackup(): Promise<string> {
  const data = {
    version: 1,
    exportedAt: Date.now(),
    insumos: await db.insumos.toArray(),
    compras: await db.compras.toArray(),
    produtos: await db.produtos.toArray(),
    receitas: await db.receitas.toArray(),
    producoes: await db.producoes.toArray(),
    clientes: await db.clientes.toArray(),
    operacoes: await db.operacoes.toArray(),
    vendas: await db.vendas.toArray(),
    avarias: await db.avarias.toArray(),
    notasfiscais: await db.notasfiscais.toArray(),
    auditorias: await db.auditorias.toArray(),
    categoriasdespesa: await db.categoriasdespesa.toArray(),
    despesas: await db.despesas.toArray(),
  };
  return JSON.stringify(data, null, 2);
}

export async function importBackup(json: string): Promise<void> {
  const data = JSON.parse(json);
  await db.transaction(
    "rw",
    [db.insumos, db.compras, db.produtos, db.receitas, db.producoes, db.clientes, db.vendas, db.avarias, db.notasfiscais, db.auditorias, db.categoriasdespesa, db.despesas],
    async () => {
      await Promise.all([
        db.insumos.clear(),
        db.compras.clear(),
        db.produtos.clear(),
        db.receitas.clear(),
        db.producoes.clear(),
        db.clientes.clear(),
        db.operacoes.clear(),
        db.vendas.clear(),
        db.avarias.clear(),
        db.notasfiscais.clear(),
        db.auditorias.clear(),
        db.categoriasdespesa.clear(),
        db.despesas.clear(),
      ]);
      await db.insumos.bulkAdd(data.insumos ?? []);
      await db.compras.bulkAdd(data.compras ?? []);
      await db.produtos.bulkAdd(data.produtos ?? []);
      await db.receitas.bulkAdd(data.receitas ?? []);
      await db.producoes.bulkAdd(data.producoes ?? []);
      await db.clientes.bulkAdd(data.clientes ?? []);
      await db.operacoes.bulkAdd(data.operacoes ?? []);
      await db.vendas.bulkAdd(data.vendas ?? []);
      await db.avarias.bulkAdd(data.avarias ?? []);
      await db.notasfiscais.bulkAdd(data.notasfiscais ?? []);
      await db.auditorias.bulkAdd(data.auditorias ?? []);
      await db.categoriasdespesa.bulkAdd(data.categoriasdespesa ?? []);
      await db.despesas.bulkAdd(data.despesas ?? []);
    }
  );
}

export const unidadeLabel: Record<Unit, string> = {
  g: "grama",
  ml: "mililitro",
  un: "unidade",
};

export const unidadeCompraSugestoes: Record<Unit, { label: string; fator: number }[]> = {
  g: [
    { label: "g", fator: 1 },
    { label: "kg", fator: 1000 },
  ],
  ml: [
    { label: "ml", fator: 1 },
    { label: "L", fator: 1000 },
  ],
  un: [{ label: "un", fator: 1 }],
};

export async function deleteDemoDatabase() {
  try {
    await Dexie.delete("precificacao_demo_db");
    console.log("Banco de dados de demonstração excluído com sucesso.");
  } catch (error) {
    console.error("Erro ao excluir banco de dados de demonstração:", error);
  }
}
