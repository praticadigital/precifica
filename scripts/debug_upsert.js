import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://fsclzbxzvvqgsqowqozg.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZzY2x6Ynh6dnZxZ3Nxb3dxb3pnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjU2NDM1MCwiZXhwIjoyMDkyMTQwMzUwfQ.UXkB2KnkF54UxkT4Bu-hW3P-R8t29EtkGDrwfLT9hvQ";

const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function debugUpsert() {
  const userId = "1b88a0dd-18d9-4659-8f86-23da713314bd"; // guedes@gmail.com
  console.log("Tentando upsert FINAL para:", userId);

  const { error } = await adminClient
    .from("perfis")
    .upsert({
      id: userId,
      full_name: "Teste Sucesso",
      role: "admin",
      status: "active",
      plano: "intermediario",
      "expiresAt": Date.now() + 10 * 24 * 60 * 60 * 1000,
      last_session_id: "00000000-0000-0000-0000-000000000000",
      "subscriptionStart": Date.now(),
      subscriptionActive: false
    });

  if (error) {
    console.error("ERRO NO UPSERT:", error);
  } else {
    console.log("SUCESSO ABSOLUTO NO UPSERT!");
  }
}

debugUpsert();
