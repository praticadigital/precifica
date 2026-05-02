import { db } from "./db";
import { getSupabaseClient } from "./supabase";

const MOCK_INSUMOS = ["Farinha de Trigo", "Açúcar Refinado", "Manteiga sem Sal", "Ovos Brancos", "Leite Integral", "Fermento Químico", "Chocolate em Pó 50%", "Essência de Baunilha", "Sal Refinado", "Óleo de Soja"];
const MOCK_PRODUTOS = ["Bolo de Cenoura", "Bolo de Chocolate", "Cookie de Baunilha", "Brownie Tradicional", "Pão de Mel"];
const MOCK_CLIENTES = ["Café do Ponto", "Padaria Central", "Maria Silva", "João Oliveira", "Restaurante Sabor"];

export async function cleanupMockData() {
  const supabase = await getSupabaseClient();
  if (!supabase) return { error: "Sem conexão com Supabase" };

  const userJson = localStorage.getItem("precifica_user");
  const user = userJson ? JSON.parse(userJson) : null;
  if (!user) return { error: "Usuário não logado" };

  try {
    // 1. Achar os insumos mock e deletar
    const insumos = await db.insumos.where("nome").anyOf(MOCK_INSUMOS).toArray();
    const insumosIds = insumos.map(i => i.id!);
    for (const i of insumos) {
      await db.insumos.delete(i.id!);
      await supabase.from("insumos").delete().eq("local_id", String(i.id!)).eq("user_id", user.id);
    }

    // 2. Compras dos insumos mock
    if (insumosIds.length > 0) {
      const compras = await db.compras.where("insumoId").anyOf(insumosIds).toArray();
      for (const c of compras) {
        await db.compras.delete(c.id!);
        await supabase.from("compras").delete().eq("local_id", String(c.id!)).eq("user_id", user.id);
      }
    }

    // 3. Produtos e Receitas
    const produtos = await db.produtos.where("nome").anyOf(MOCK_PRODUTOS).toArray();
    const produtosIds = produtos.map(p => p.id!);
    for (const p of produtos) {
      await db.produtos.delete(p.id!);
      await supabase.from("produtos").delete().eq("local_id", String(p.id!)).eq("user_id", user.id);
    }

    if (produtosIds.length > 0) {
      const receitas = await db.receitas.where("produtoId").anyOf(produtosIds).toArray();
      for (const r of receitas) {
        await db.receitas.delete(r.id!);
        await supabase.from("receitas").delete().eq("local_id", String(r.id!)).eq("user_id", user.id);
      }

      const producoes = await db.producoes.where("produtoId").anyOf(produtosIds).toArray();
      const prodIds = producoes.map(p => p.id!);
      for (const p of producoes) {
        await db.producoes.delete(p.id!);
        await supabase.from("producoes").delete().eq("local_id", String(p.id!)).eq("user_id", user.id);
      }

      const vendas = await db.vendas.where("produtoId").anyOf(produtosIds).toArray();
      for (const v of vendas) {
        await db.vendas.delete(v.id!);
        await supabase.from("vendas").delete().eq("local_id", String(v.id!)).eq("user_id", user.id);
      }

      const avarias = await db.avarias.where("produtoId").anyOf(produtosIds).toArray();
      for (const a of avarias) {
        await db.avarias.delete(a.id!);
        await supabase.from("avarias").delete().eq("local_id", String(a.id!)).eq("user_id", user.id);
      }
    }

    // 4. Clientes
    const clientes = await db.clientes.where("nome").anyOf(MOCK_CLIENTES).toArray();
    for (const c of clientes) {
      await db.clientes.delete(c.id!);
      await supabase.from("clientes").delete().eq("local_id", String(c.id!)).eq("user_id", user.id);
    }

    // 5. Despesas (Gasto simulado)
    const despesas = await db.despesas.filter(d => d.descricao === "Gasto simulado").toArray();
    for (const d of despesas) {
      await db.despesas.delete(d.id!);
      await supabase.from("despesas").delete().eq("local_id", String(d.id!)).eq("user_id", user.id);
    }

    // 6. Auditorias (Divergências simuladas)
    // Identificar auditorias que usam os produtos simulados
    const auditorias = await db.auditorias.toArray();
    for (const a of auditorias) {
      const isMock = a.itens.some(i => produtosIds.includes(i.produtoId));
      if (isMock) {
        await db.auditorias.delete(a.id!);
        await supabase.from("auditorias").delete().eq("local_id", String(a.id!)).eq("user_id", user.id);
      }
    }

    return { success: true };
  } catch (e: any) {
    console.error("Erro na limpeza:", e);
    return { error: e.message };
  }
}
