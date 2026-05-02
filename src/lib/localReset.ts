import { db } from "./db";

/**
 * Limpa todos os dados locais do banco de dados (Dexie) e localStorage,
 * exceto as configurações do sistema (chaves de API) para permitir reconexão.
 */
export async function clearUserData() {
  // 1. Limpa tabelas do Dexie (exceto configSistema)
  const tablesToClear = [
    "insumos", "compras", "produtos", "receitas", "producoes", 
    "clientes", "vendas", "avarias", "notasfiscais", "auditorias", 
    "categoriasdespesa", "despesas", "operacoes", "pedidos", 
    "lojaConfig", "config", "solicitacoes", "qualidade", "perfis",
    "sync_deletions"
  ];

  for (const tableName of tablesToClear) {
    try {
      const table = (db as any)[tableName];
      if (table) {
        await table.clear();
      }
    } catch (e) {
      console.warn(`Erro ao limpar tabela ${tableName}:`, e);
    }
  }

  // 2. Limpa LocalStorage específico do usuário
  const keysToKeep = ["precifica_config_sistema", "precifica_demo_active"]; // Manter apenas o que for global/infra
  
  // Limpa tudo que começa com precifica_ e não está na lista de exceção
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith("precifica_") && !keysToKeep.includes(key)) {
      localStorage.removeItem(key);
    }
  }
}

/**
 * Verifica se o usuário mudou e limpa os dados se necessário
 */
export async function clearIfUserChanged(newUserId: string) {
  const lastUserId = localStorage.getItem("precifica_last_session_user_id");
  if (lastUserId && lastUserId !== newUserId) {
    await clearUserData();
  }
  localStorage.setItem("precifica_last_session_user_id", newUserId);
}

/**
 * Logout completo: limpa dados e redireciona
 */
export async function fullLogout() {
  await clearUserData();
  localStorage.removeItem("precifica_user");
  window.location.href = "/login";
}
