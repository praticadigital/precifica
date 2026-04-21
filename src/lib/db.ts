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
  preco: number; // total pago
  data: number;
}

export interface Produto {
  id?: number;
  tipo?: "proprio" | "revenda"; // Fabricação própria ou revenda direta
  nome: string;
  sku?: string;
  categoria?: string;
  descricao?: string;
  precoVendaSugerido?: number;
  validadeDias?: number; // se tiver validade
  estoqueMinimo?: number; // alerta de reposição
  createdAt: number;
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
  endereco?: string;
  contato?: string; // Mantido para compatibilidade
}

export interface Venda {
  id?: number;
  produtoId: number;
  usuarioId?: string; // ID do vendedor (Supabase Auth)
  producaoId?: number; // lote vinculado
  clienteId?: number;
  operacaoId?: number; // loja/fabrica onde ocorreu
  modo: "direta" | "revenda";
  quantidade: number;
  precoUnitario: number;
  total: number;
  data: number;
  statusPagamento?: "pago" | "pendente"; // Opcional para manter legado (undefined = pago)
  dataPagamento?: number;
  dataVencimento?: number;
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
}

export interface CategoriaDespesa {
  id?: number;
  nome: string;
}

export interface Despesa {
  id?: number;
  data: number;
  descricao: string;
  categoriaId: number;
  operacaoId?: number; // De onde saiu o gasto
  valor: number;
  usuarioId?: string;
}

export interface AppConfig {
  id: string; // "settings"
  showSKU: boolean;
  useBatchTracking: boolean;
  companyName?: string;
  companyLogo?: string; // base64
}

export interface PlanoConfig {
  nome: string;
  valor: number;
  valorUsuarioExtra: number;
  permiteUsuarios: boolean;
  modulos: string[]; // IDs dos módulos liberados
}

export const MODULOS_DISPONIVEIS = [
  { id: "dashboard", label: "Painel / Dashboard" },
  { id: "insumos", label: "Insumos" },
  { id: "produtos", label: "Catálogo de Produtos" },
  { id: "producao", label: "Produção / Fábrica" },
  { id: "vendas", label: "Vendas / PDV" },
  { id: "despesas", label: "Despesas Operacionais" },
  { id: "recebimentos", label: "Contas a Receber" },
  { id: "avarias", label: "Avarias" },
  { id: "auditoria", label: "Auditoria Antifurto" },
  { id: "clientes", label: "Clientes" },
  { id: "usuarios", label: "Gerenciar Equipe" },
  { id: "impostos", label: "Impostos & NFs" },
];

export interface AppConfigSistema {
  id: string; // "config"
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceKey?: string;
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
  notasFiscais!: Table<NotaFiscal, number>;
  auditorias!: Table<Auditoria, number>;
  categoriasDespesa!: Table<CategoriaDespesa, number>;
  despesas!: Table<Despesa, number>;
  config!: Table<AppConfig, string>;
  configSistema!: Table<AppConfigSistema, string>;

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

    // Versão 12: Schema Consolidado Completo
    this.version(12).stores({
      insumos: "++id, nome, synced",
      compras: "++id, insumoId, data, synced",
      produtos: "++id, nome, synced",
      receitas: "++id, produtoId, synced",
      producoes: "++id, produtoId, data, validade, synced, usuarioId, operacaoId",
      clientes: "++id, nome, synced",
      vendas: "++id, produtoId, clienteId, data, synced, usuarioId, statusPagamento",
      avarias: "++id, produtoId, clienteId, data, synced",
      notasFiscais: "++id, dataEmissao, synced",
      auditorias: "++id, data, operacaoId",
      categoriasDespesa: "++id, nome",
      despesas: "++id, data, operacaoId, categoriaId",
      operacoes: "++id, nome",
      config: "id",
      configSistema: "id"
    }).upgrade(async tx => {
       const count = await tx.table("config").count();
       if (count === 0) {
         await tx.table("config").add({
           id: "settings",
           showSKU: false,
           useBatchTracking: true
         });
       }
    });

    // Versão 13: Suporte a Revenda (Comerciantes)
    this.version(13).stores({
      produtos: "++id, nome, tipo, synced",
    }).upgrade(async tx => {
      await tx.table("produtos").toCollection().modify(p => {
        if (!p.tipo) p.tipo = "proprio";
      });
    });
  }
}

export const db = new AppDB();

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
    notasFiscais: await db.notasFiscais.toArray(),
    auditorias: await db.auditorias.toArray(),
    categoriasDespesa: await db.categoriasDespesa.toArray(),
    despesas: await db.despesas.toArray(),
  };
  return JSON.stringify(data, null, 2);
}

export async function importBackup(json: string): Promise<void> {
  const data = JSON.parse(json);
  await db.transaction(
    "rw",
    [db.insumos, db.compras, db.produtos, db.receitas, db.producoes, db.clientes, db.vendas, db.avarias],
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
        db.notasFiscais.clear(),
        db.auditorias.clear(),
        db.categoriasDespesa.clear(),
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
      await db.notasFiscais.bulkAdd(data.notasFiscais ?? []);
      await db.auditorias.bulkAdd(data.auditorias ?? []);
      await db.categoriasDespesa.bulkAdd(data.categoriasDespesa ?? []);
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
