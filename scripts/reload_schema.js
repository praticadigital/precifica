import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres:%40%23ENtlah%23321@db.fsclzbxzvvqgsqowqozg.supabase.co:5432/postgres";

async function reloadSchema() {
  const client = new Client({ connectionString });
  
  try {
    console.log("Conectando ao banco para recarregar o cache do PostgREST...");
    await client.connect();
    
    // Comando oficial para recarregar o cache do Supabase API
    await client.query("NOTIFY pgrst, 'reload schema';");
    
    console.log("Comando enviado com sucesso! Aguardando 5 segundos para propagação...");
    await new Promise(resolve => setTimeout(resolve, 5000));
    console.log("Pronto! Agora o PostgREST deve reconhecer as novas colunas.");

  } catch (err) {
    console.error("Erro ao recarregar schema:", err);
  } finally {
    await client.end();
  }
}

reloadSchema();
