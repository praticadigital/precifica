import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { db } from "./db";

// ─── CONFIGURAÇÃO SUPABASE (USANDO VARIÁVEIS DE AMBIENTE) ───
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
export const SUPABASE_SERVICE_ROLE_KEY = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY || "";
export const SUPABASE_PAT = import.meta.env.VITE_SUPABASE_PAT || "";

let supabaseInstance: SupabaseClient | null = null;

export async function getSupabaseClient(forceRefresh = false) {
  if (supabaseInstance && !forceRefresh) return supabaseInstance;

  // Prioridade 1: Hardcoded
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabaseInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return supabaseInstance;
  }

  // Prioridade 2: Variáveis de ambiente
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (envUrl && envAnonKey) {
    supabaseInstance = createClient(envUrl, envAnonKey);
    return supabaseInstance;
  }

  // Fallback: Config local (obsoleto com o hardcode mas mantido por segurança)
  const config = await db.configSistema.get("config");
  if (config?.supabaseUrl && config?.supabaseAnonKey) {
    supabaseInstance = createClient(config.supabaseUrl, config.supabaseAnonKey);
    return supabaseInstance;
  }
  
  return null;
}

// Para o AdminMaster usar quando for criar as tabelas
export function createAdminClient(url: string, serviceKey: string) {
  return createClient(url || SUPABASE_URL, serviceKey || SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
