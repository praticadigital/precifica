import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres:%40%23ENtlah%23321@db.fsclzbxzvvqgsqowqozg.supabase.co:5432/postgres";

async function runFix() {
  const client = new Client({ connectionString });
  
  try {
    console.log("Conectando ao banco de dados...");
    await client.connect();
    console.log("Conectado!");

    const sql = `
      DO $$ BEGIN
        -- Adicionando colunas faltantes na tabela perfis
        ALTER TABLE perfis ADD COLUMN IF NOT EXISTS plano TEXT DEFAULT 'basico';
        ALTER TABLE perfis ADD COLUMN IF NOT EXISTS subscriptionActive BOOLEAN DEFAULT false;
        ALTER TABLE perfis ADD COLUMN IF NOT EXISTS "subscriptionStart" BIGINT;
        
        -- Atualizando perfis existentes que podem estar nulos
        UPDATE perfis SET plano = 'basico' WHERE plano IS NULL;
        UPDATE perfis SET subscriptionActive = false WHERE subscriptionActive IS NULL;
      END $$;
    `;

    console.log("Executando migração de emergência...");
    await client.query(sql);
    console.log("Colunas adicionadas com sucesso!");

  } catch (err) {
    console.error("Erro ao executar fix:", err);
  } finally {
    await client.end();
  }
}

runFix();
