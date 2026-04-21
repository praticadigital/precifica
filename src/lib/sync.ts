import { db } from "./db";
import { getSupabaseClient } from "./supabase";

const TABLES_TO_SYNC = ["insumos", "compras", "produtos", "receitas", "producoes", "clientes", "vendas", "avarias"];

export async function pushChanges() {
  const supabase = await getSupabaseClient();
  if (!supabase) return;

  for (const tableName of TABLES_TO_SYNC) {
    try {
      // @ts-ignore
      const unsynced = await db[tableName].where("synced").equals(0).toArray();
      
      if (unsynced.length === 0) continue;

      for (const item of unsynced) {
        const { id, synced, ...data } = item;
        
        // Upsert no Supabase
        const { error } = await supabase
          .from(tableName)
          .upsert({ ...data, local_id: id })
          .select();

        if (!error) {
          // @ts-ignore
          await db[tableName].update(id, { synced: 1 });
        } else {
          console.error(`Erro ao sincronizar ${tableName}:`, error);
        }
      }
    } catch (e) {
      console.error(`Erro no motor de sync para ${tableName}:`, e);
    }
  }
}

export async function pullChanges() {
  const supabase = await getSupabaseClient();
  if (!supabase) return;

  for (const tableName of TABLES_TO_SYNC) {
    try {
      const { data, error } = await supabase
        .from(tableName)
        .select("*");

      if (error) throw error;

      if (data && data.length > 0) {
        for (const remote of data) {
           const { local_id, ...content } = remote;
           if (local_id) {
             // @ts-ignore
             await db[tableName].put({ ...content, id: local_id, synced: 1 });
           } else {
             // @ts-ignore
             await db[tableName].add({ ...content, synced: 1 });
           }
        }
      }
    } catch (e) {
       console.error(`Erro ao baixar dados de ${tableName}:`, e);
    }
  }
}

// Inicia um intervalo de sincronização
let syncInterval: any = null;

export function startAutoSync(ms = 30000) {
  if (syncInterval) return;
  
  // Sincroniza logo de cara
  pushChanges();
  pullChanges();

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
}
