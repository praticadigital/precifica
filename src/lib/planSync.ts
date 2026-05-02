import { db } from "./db";
import { getSupabaseClient } from "./supabase";

/**
 * Busca as configurações globais de planos do Supabase e atualiza o banco local.
 * Isso garante que os preços e módulos estejam sempre sincronizados com o Admin Master.
 */
export async function syncPlanConfigs() {
  try {
    const supabase = await getSupabaseClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("config_sistema")
      .select("planos, asaasApiKey, asaasWebhookSecret")
      .eq("id", "config")
      .maybeSingle();

    if (error) throw error;

    if (data) {
      await db.configSistema.put({
        id: "config",
        planos: data.planos,
        asaasApiKey: data.asaasApiKey,
        asaasWebhookSecret: data.asaasWebhookSecret,
        synced: 1
      });
      console.log("🔄 Configurações de planos sincronizadas com o Admin Master.");
      return data.planos;
    }
  } catch (e) {
    console.error("Erro ao sincronizar planos:", e);
  }
}
