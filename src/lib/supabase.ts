import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { db } from "./db";

let supabaseInstance: SupabaseClient | null = null;

export async function getSupabaseClient(forceRefresh = false) {
  if (supabaseInstance && !forceRefresh) return supabaseInstance;

  // 1. Tenta usar variáveis de ambiente (Produção / Cloud Run)
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (envUrl && envAnonKey) {
    supabaseInstance = createClient(envUrl, envAnonKey);
    return supabaseInstance;
  }

  // 2. Fallback para configuração do Master salva no Banco Local
  const config = await db.configSistema.get("config");
  
  if (config?.supabaseUrl && config?.supabaseAnonKey) {
    supabaseInstance = createClient(config.supabaseUrl, config.supabaseAnonKey);
    return supabaseInstance;
  }
  
  supabaseInstance = null;
  return null;
}

// Para o AdminMaster usar quando for criar as tabelas
export function createAdminClient(url: string, serviceKey: string) {
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
