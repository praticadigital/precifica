import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres:%40%23ENtlah%23321@db.fsclzbxzvvqgsqowqozg.supabase.co:5432/postgres";

async function listColumns() {
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    const res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'perfis' AND table_schema = 'public'");
    console.log(JSON.stringify(res.rows, null, 2));

  } catch (err) {
    console.error("Erro:", err);
  } finally {
    await client.end();
  }
}

listColumns();
