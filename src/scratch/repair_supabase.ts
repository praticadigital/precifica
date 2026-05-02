
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://fsclzbxzvvqgsqowqozg.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZzY2x6Ynh6dnZxZ3Nxb3dxb3pnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjU2NDM1MCwiZXhwIjoyMDkyMTQwMzUwfQ.UXkB2KnkF54UxkT4Bu-hW3P-R8t29EtkGDrwfLT9hvQ";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function repair() {
  const { data: auth, error: authError } = await supabase.auth.admin.listUsers();
  if (authError) {
    console.error("Error fetching auth users:", authError);
    return;
  }

  console.log(`Found ${auth.users.length} auth users. Attempting to create profiles...`);

  for (const user of auth.users) {
    console.log(`Repairing user: ${user.email} (${user.id})...`);
    const { error } = await supabase.from('perfis').upsert({
      id: user.id,
      full_name: user.user_metadata?.full_name || "Usuário Reparado",
      role: user.email === 'precificamaster@gmail.com' ? 'master' : 'admin',
      status: 'active',
      plano: 'basico',
      expiresAt: Date.now() + 10 * 24 * 60 * 60 * 1000,
      subscriptionStart: Date.now()
    });

    if (error) {
      console.error(`Failed to repair ${user.email}:`, error);
    } else {
      console.log(`Successfully repaired ${user.email}`);
    }
  }
}

repair();
