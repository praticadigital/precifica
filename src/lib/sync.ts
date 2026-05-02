import { db } from "./db";
import { getSupabaseClient, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from "./supabase";
import { createClient } from "@supabase/supabase-js";
import { toast } from "sonner";

// Mapeamento de nomes de tabelas IndexedDB -> Supabase
const TABLE_NAME_MAP: Record<string, string> = {
  insumos: "insumos",
  compras: "compras",
  produtos: "produtos",
  receitas: "receitas",
  producoes: "producoes",
  clientes: "clientes",
  vendas: "vendas",
  avarias: "avarias",
  pedidos: "pedidos",
  operacoes: "operacoes",
  notasfiscais: "notasfiscais",
  auditorias: "auditorias",
  categoriasdespesa: "categoriasdespesa",
  despesas: "despesas",
  solicitacoes: "solicitacoes",
  config: "config",
  lojaConfig: "loja_config",
  configSistema: "config_sistema",
  qualidade: "qualidade"
};

const TABLES_TO_SYNC = Object.keys(TABLE_NAME_MAP);

// ID fixo para o usuário Master para garantir que RLS e Unique Constraints funcionem
export const MASTER_USER_ID = "00000000-0000-0000-0000-000000000000";

/**
 * Obtém um client Supabase que BYPASSA o RLS usando a service_role key.
 */
async function getServiceClient() {
  // Prioridade 1: Hardcoded
  if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
    return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  }

  // Prioridade 2: Variáveis de ambiente
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

  if (envUrl && envServiceKey) {
    return createClient(envUrl, envServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  }

  // Fallback: Config local
  const config = await db.configSistema.get("config");
  if (config?.supabaseUrl && config?.supabaseServiceKey) {
    return createClient(config.supabaseUrl, config.supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  }
  return await getSupabaseClient();
}

export async function pushChanges() {
  const client = await getServiceClient();
  if (!client) return;

  const savedUser = localStorage.getItem("precifica_user");
  const isDemoActive = localStorage.getItem("precifica_demo_active") === "true";
  const user = savedUser ? JSON.parse(savedUser) : null;
  
  if (isDemoActive || !user || user.isDemo) return;

  const userId = user.id;

  for (const localTable of TABLES_TO_SYNC) {
    const remoteTable = TABLE_NAME_MAP[localTable];
    try {
      // @ts-ignore
      const table = db[localTable];
      if (!table) continue;

      let unsynced: any[] = [];
      try {
        unsynced = await table.where("synced").equals(0).toArray();
      } catch (e) {
        continue;
      }
      
      if (unsynced.length === 0) continue;

      for (const item of unsynced) {
        const { id, synced, ...data } = item;
        
        // Converter updated_at para ISO
        if (data.updated_at && typeof data.updated_at === 'number') {
          data.updated_at = new Date(data.updated_at).toISOString();
        } else if (!data.updated_at) {
          data.updated_at = new Date().toISOString();
        }

        const isGlobalTable = ["config", "lojaConfig", "configSistema"].includes(localTable);
        const payload: any = {
          ...data, 
          local_id: isGlobalTable ? String(id) : id,
          user_id: isGlobalTable ? MASTER_USER_ID : userId
        };

        if (["config", "lojaConfig", "configSistema"].includes(localTable)) {
          payload.id = id; 
        }

        const conflictTarget = ["config", "lojaConfig", "configSistema"].includes(localTable) ? 'id' : 'user_id,local_id';

        const { error } = await client
          .from(remoteTable)
          .upsert(payload, { onConflict: conflictTarget });

        if (!error) {
          // @ts-ignore
          await db[localTable].update(id, { synced: 1 });
        } else {
          console.error(`Sync error ${remoteTable}[${id}]:`, error.message);
          
          if (userId === MASTER_USER_ID && (error.message.includes("permission denied") || error.code === "42501")) {
            // @ts-ignore
            if (!window.masterSyncWarningShown) {
              toast.error("Master: Service Key ausente. Vá em 'Admin Master' > 'Configurações' e cole a 'service_role key' do Supabase para ativar o sync.");
              // @ts-ignore
              window.masterSyncWarningShown = true;
              setTimeout(() => { 
                // @ts-ignore
                window.masterSyncWarningShown = false; 
              }, 60000); // 1 min de cooldown
            }
          } else {
            toast.error(`Erro sync ${localTable}: ${error.message}`);
          }
        }
      }
    } catch (e: any) {
      console.error(`Sync critical error ${localTable}:`, e);
      toast.error(`Erro crítico sync (${localTable}): ${e.message}`);
    }
  }

  // ─── Processar Exclusões Pendentes ───
  try {
    const deletions = await db.sync_deletions.toArray();
    for (const del of deletions) {
      const remoteTable = TABLE_NAME_MAP[del.table];
      if (!remoteTable) continue;

      const { error } = await client
        .from(remoteTable)
        .delete()
        .match({ user_id: del.userId, local_id: del.remoteId });

      if (!error) {
        await db.sync_deletions.delete(del.id!);
      } else {
        console.error(`Erro ao deletar remoto ${remoteTable}[${del.remoteId}]:`, error.message);
      }
    }
  } catch (e) {
    console.error("Erro processando fila de exclusão:", e);
  }
}

/**
 * Registra uma exclusão local para ser sincronizada com o Supabase.
 */
export async function trackDeletion(tableName: string, localId: any) {
  const savedUser = localStorage.getItem("precifica_user");
  const user = savedUser ? JSON.parse(savedUser) : null;
  const userId = user?.id || MASTER_USER_ID;

  // Só rastreia se a tabela for sincronizável
  if (TABLE_NAME_MAP[tableName]) {
    await db.sync_deletions.add({
      table: tableName,
      remoteId: String(localId),
      userId: userId
    });
    // Força um push imediato
    pushChanges();
  }
}

export async function pullChanges() {
  const isDemoActive = localStorage.getItem("precifica_demo_active") === "true";
  if (isDemoActive) return;

  const client = await getServiceClient();
  if (!client) return;

  const userJson = localStorage.getItem("precifica_user");
  const user = userJson ? JSON.parse(userJson) : null;
  
  if (!user || user.isDemo) return;

  for (const localTable of TABLES_TO_SYNC) {
    const isGlobalTable = localTable === "configSistema";
    const userId = (isGlobalTable) ? MASTER_USER_ID : user.id;
    const remoteTable = TABLE_NAME_MAP[localTable];
    try {
      // @ts-ignore
      const table = db[localTable];
      if (!table) continue;

      let lastUpdate = 0;
      try {
        const lastLocal = await table.orderBy("updated_at").reverse().first();
        lastUpdate = lastLocal?.updated_at || 0;
      } catch {}

      // Se lastUpdate for número (legado), converte para 0 para garantir que pegue tudo
      const isoDate = (typeof lastUpdate === 'number' && lastUpdate > 0)
        ? new Date(lastUpdate).toISOString()
        : new Date(0).toISOString();

      let query = client
        .from(remoteTable)
        .select("*")
        .gt("updated_at", isoDate);

      if (localTable !== "configSistema") {
        query = query.eq("user_id", userId);
      }

      const { data, error } = await query;

      if (error) {
        if (userId === MASTER_USER_ID && (error.message.includes("permission denied") || error.code === "42501")) {
           console.warn("Pull negado para Master (falta Service Key).");
        }
        continue;
      }

      if (data && data.length > 0) {
        // Obter IDs que estão na fila de exclusão para esta tabela
        const pendingDeletes = await db.sync_deletions
          .where("table").equals(localTable)
          .toArray();
        const deletedRemoteIds = new Set(pendingDeletes.map(d => String(d.remoteId)));

        for (const remote of data) {
           const { local_id, user_id, updated_at, ...content } = remote;
           
           // Pular se o ID estiver marcado para exclusão
           if (deletedRemoteIds.has(String(local_id))) {
             continue;
           }

           // Garante que o timestamp local seja numérico para o Dexie
           const ts = updated_at ? new Date(updated_at).getTime() : Date.now();

           if (!["config", "lojaConfig", "configSistema"].includes(localTable)) {
             const numericId = parseInt(local_id);
             if (!isNaN(numericId)) {
               await table.put({ ...content, id: numericId, synced: 1, updated_at: ts });
             }
           } else {
             await table.put({ ...content, id: local_id, synced: 1, updated_at: ts });
           }
        }
        console.log(`📥 Recebidos ${data.length} de ${remoteTable}`);
      }
    } catch (e) {
       console.error(`Pull error ${remoteTable}:`, e);
    }
  }
}

let syncTimeout: any = null;

export function triggerSync() {
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    if (navigator.onLine) {
      pushChanges();
    }
  }, 1000);
}

let syncInterval: any = null;

export function startAutoSync(ms = 10000) {
  const isDemoActive = localStorage.getItem("precifica_demo_active") === "true";
  if (isDemoActive) return;
  
  if (syncInterval) return;
  
  pushChanges();
  pullChanges();

  window.addEventListener('dexie-change', triggerSync);

  syncInterval = setInterval(() => {
    if (navigator.onLine) {
      pushChanges();
      pullChanges();
    }
  }, ms);
}

export function stopAutoSync() {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
  window.removeEventListener('dexie-change', triggerSync);
}
