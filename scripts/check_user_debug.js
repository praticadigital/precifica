import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres:%40%23ENtlah%23321@db.fsclzbxzvvqgsqowqozg.supabase.co:5432/postgres";

async function checkUser(email) {
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    console.log(`Buscando dados para ${email}...`);

    const authRes = await client.query('SELECT id, email FROM auth.users WHERE email = $1', [email]);
    if (authRes.rows.length === 0) {
      console.log("Usuário não encontrado no Auth.");
      return;
    }
    const userId = authRes.rows[0].id;
    console.log(`Auth ID: ${userId}`);

    const profileRes = await client.query('SELECT * FROM public.perfis WHERE id = $1', [userId]);
    if (profileRes.rows.length === 0) {
      console.log("Perfil NÃO ENCONTRADO na tabela public.perfis.");
    } else {
      console.log("Perfil encontrado:", profileRes.rows[0]);
    }

  } catch (err) {
    console.error("Erro:", err);
  } finally {
    await client.end();
  }
}

// O usuário mencionou que tentou criar agora e deu erro
checkUser(process.argv[2] || 'renatolima2026@gmail.com');
