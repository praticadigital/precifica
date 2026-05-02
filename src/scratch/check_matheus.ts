
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = "https://fsclzbxzvvqgsqowqozg.supabase.co"
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ""

async function checkMatheus() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  
  const { data: profile, error } = await supabase
    .from('perfis')
    .select('*')
    .ilike('full_name', '%Matheus%')
    .single();

  if (error) {
    console.error("Erro ao buscar Matheus:", error.message);
    return;
  }

  console.log("Perfil do Matheus no Banco:");
  console.log(JSON.stringify(profile, null, 2));
}

checkMatheus();
