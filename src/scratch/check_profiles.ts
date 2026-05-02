import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://fsclzbxzvvqgsqowqozg.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZzY2x6Ynh6dnZxZ3Nxb3dxb3pnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjU2NDM1MCwiZXhwIjoyMDkyMTQwMzUwfQ.UXkB2KnkF54UxkT4Bu-hW3P-R8t29EtkGDrwfLT9hvQ";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function check() {
  const { data, error } = await supabase.from("perfis").select("*");
  if (error) {
    console.error("Error:", error);
    return;
  }
  console.log("Total profiles:", data.length);
  data.forEach(p => {
    console.log(`- ${p.full_name} (${p.role}) - admin_id: ${p.admin_id} - status: ${p.status}`);
  });
}

check();
