import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://db.fsclzbxzvvqgsqowqozg.supabase.co";
const SERVICE_ROLE = "@#ENtlah#321"; // Wait, this is the DB password, not the service role key!

console.log("URL:", SUPABASE_URL);

async function testUpsert() {
  // O usuário está usando a senha do banco como service role key?
  // Vou verificar src/lib/supabase.ts
}
