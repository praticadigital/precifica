
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://fsclzbxzvvqgsqowqozg.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZzY2x6Ynh6dnZxZ3Nxb3dxb3pnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjU2NDM1MCwiZXhwIjoyMDkyMTQwMzUwfQ.UXkB2KnkF54UxkT4Bu-hW3P-R8t29EtkGDrwfLT9hvQ";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function check() {
  const { data: perfis, error } = await supabase.from('perfis').select('*');
  if (error) {
    console.error("Error fetching perfis:", error);
  } else {
    console.log("Perfis count:", perfis.length);
    console.log("Perfis data:", JSON.stringify(perfis, null, 2));
  }

  const { data: auth, error: authError } = await supabase.auth.admin.listUsers();
  if (authError) {
    console.error("Error fetching auth users:", authError);
  } else {
    console.log("Auth users count:", auth.users.length);
  }
}

check();
