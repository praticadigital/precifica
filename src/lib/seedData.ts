import { db } from "./db";

const INSUMOS_SEED = [
  { nome: "Farinha de Trigo", unidade: "g" },
  { nome: "Açúcar Refinado", unidade: "g" },
  { nome: "Manteiga sem Sal", unidade: "g" },
  { nome: "Ovos Brancos", unidade: "un" },
  { nome: "Leite Integral", unidade: "ml" },
  { nome: "Fermento Químico", unidade: "g" },
  { nome: "Chocolate em Pó 50%", unidade: "g" },
  { nome: "Essência de Baunilha", unidade: "ml" },
  { nome: "Sal Refinado", unidade: "g" },
  { nome: "Óleo de Soja", unidade: "ml" },
];

const PRODUTOS_SEED = [
  { nome: "Bolo de Cenoura", categoria: "Bolos", precoVendaSugerido: 45.00 },
  { nome: "Bolo de Chocolate", categoria: "Bolos", precoVendaSugerido: 55.00 },
  { nome: "Cookie de Baunilha", categoria: "Biscoitos", precoVendaSugerido: 8.50 },
  { nome: "Brownie Tradicional", categoria: "Doces", precoVendaSugerido: 12.00 },
  { nome: "Pão de Mel", categoria: "Doces", precoVendaSugerido: 7.00 },
];

const CLIENTES_SEED = [
  { nome: "Café do Ponto", tipo: "revenda", tipoPessoa: "PJ" },
  { nome: "Padaria Central", tipo: "revenda", tipoPessoa: "PJ" },
  { nome: "Maria Silva", tipo: "direto", tipoPessoa: "PF" },
  { nome: "João Oliveira", tipo: "direto", tipoPessoa: "PF" },
  { nome: "Restaurante Sabor", tipo: "revenda", tipoPessoa: "PJ" },
];

// IDs fictícios para os usuários (Simulando UUIDs do Supabase)
const USUARIOS_SEED = [
  { id: "user_vendedor_1", nome: "Ana Vendedora", role: "vendedor" },
  { id: "user_vendedor_2", nome: "Marcos Vendas", role: "vendedor" },
  { id: "user_operador_1", nome: "Ricardo Produção", role: "operacao" },
  { id: "user_operador_2", nome: "Julia Chef", role: "operacao" },
];

export async function seedDatabase() {
  console.log("Iniciando semeadura de dados...");

  // 1. Limpar dados existentes (Opcional, mas recomendado para simulação limpa)
  // await db.insumos.clear();
  // await db.compras.clear();
  // ... etc.

  // 2. Insumos
  const insumoIds: number[] = [];
  for (const item of INSUMOS_SEED) {
    const id = await db.insumos.add({
      ...item,
      // @ts-ignore
      unidade: item.unidade,
      createdAt: Date.now(),
      synced: 0
    });
    insumoIds.push(id);
  }

  // 3. Compras (3 compras para cada insumo em datas diferentes)
  for (const insumoId of insumoIds) {
    for (let i = 0; i < 3; i++) {
       await db.compras.add({
         insumoId,
         quantidade: 1000 + (Math.random() * 5000),
         preco: 10 + (Math.random() * 40),
         data: Date.now() - (Math.random() * 30 * 24 * 60 * 60 * 1000), // últimos 30 dias
         synced: 0
       });
    }
  }

  // 4. Produtos e Receitas
  const produtoIds: number[] = [];
  for (const p of PRODUTOS_SEED) {
    const pId = await db.produtos.add({
      ...p,
      createdAt: Date.now(),
      synced: 0
    });
    produtoIds.push(pId);

    // Criar uma receita simples para cada produto (3-4 insumos aleatórios)
    const itensReceita = [];
    const randomInsumos = [...insumoIds].sort(() => 0.5 - Math.random()).slice(0, 4);
    for (const insumoId of randomInsumos) {
      itensReceita.push({ insumoId, quantidade: 50 + (Math.random() * 200) });
    }

    await db.receitas.add({
      produtoId: pId,
      rendimento: 10 + Math.floor(Math.random() * 10),
      itens: itensReceita,
      synced: 0
    });
  }

  // 5. Produções (Cerca de 40 registros nos últimos 60 dias)
  const producoesIds: number[] = [];
  for (let i = 0; i < 40; i++) {
    const pId = produtoIds[Math.floor(Math.random() * produtoIds.length)];
    const op = USUARIOS_SEED.filter(u => u.role === "operacao")[Math.floor(Math.random() * 2)];
    const qtd = 20 + Math.floor(Math.random() * 100);
    const dataProducao = Date.now() - (Math.random() * 60 * 24 * 60 * 60 * 1000);
    
    const id = await db.producoes.add({
      produtoId: pId,
      usuarioId: op.id,
      lote: `LOTE-${2024}${i.toString().padStart(3, '0')}`,
      quantidade: qtd,
      custoUnitario: 5 + (Math.random() * 10),
      custoTotal: 100 + (Math.random() * 500),
      data: dataProducao,
      estoqueRestante: qtd - Math.floor(Math.random() * qtd),
      synced: 0
    });
    producoesIds.push(id);
  }

  // 6. Clientes
  const clienteIds: number[] = [];
  for (const c of CLIENTES_SEED) {
    const id = await db.clientes.add({
      ...c,
      // @ts-ignore
      tipo: c.tipo,
      synced: 0
    });
    clienteIds.push(id);
  }

  // 7. Vendas (Cerca de 150 registros nos últimos 60 dias)
  for (let i = 0; i < 150; i++) {
    const pId = produtoIds[Math.floor(Math.random() * produtoIds.length)];
    const vend = USUARIOS_SEED.filter(u => u.role === "vendedor")[Math.floor(Math.random() * 2)];
    const cliId = clienteIds[Math.floor(Math.random() * clienteIds.length)];
    const prodRef = producoesIds[Math.floor(Math.random() * producoesIds.length)];
    const dataVenda = Date.now() - (Math.random() * 60 * 24 * 60 * 60 * 1000);
    const qtd = 1 + Math.floor(Math.random() * 10);
    const preco = 30 + (Math.random() * 50);

    await db.vendas.add({
      produtoId: pId,
      usuarioId: vend.id,
      producaoId: prodRef,
      clienteId: cliId,
      modo: Math.random() > 0.5 ? "direta" : "revenda",
      quantidade: qtd,
      precoUnitario: preco,
      total: qtd * preco,
      data: dataVenda,
      synced: 0
    });
  }

  console.log("Semeadura concluída!");
  return true;
}

export async function clearDatabase() {
  const tables = [
    db.insumos,
    db.compras,
    db.produtos,
    db.receitas,
    db.producoes,
    db.clientes,
    db.vendas,
    db.avarias
  ];
  
  await db.transaction("rw", tables, async () => {
    for (const table of tables) {
      await table.clear();
    }
  });

  return true;
}
