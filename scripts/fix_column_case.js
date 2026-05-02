import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres:%40%23ENtlah%23321@db.fsclzbxzvvqgsqowqozg.supabase.co:5432/postgres";

async function renameColumn() {
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    console.log("Renomeando coluna...");
    
    // Tenta renomear se existir
    await client.query('ALTER TABLE perfis RENAME COLUMN subscriptionactive TO "subscriptionActive"');
    
    console.log("Coluna renomeada com sucesso!");

    // Recarrega o cache do PostgREST novamente
    await client.query("NOTIFY pgrst, 'reload schema';");
    console.log("Schema reloaded.");

  } catch (err) {
    if (err.message.includes("does not exist")) {
        console.log("A coluna já parece estar correta ou não existe como 'subscriptionactive'.");
    } else {
        console.error("Erro:", err);
    }
  } finally {
    await client.end();
  }
}

renameColumn();
