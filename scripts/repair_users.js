import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres:%40%23ENtlah%23321@db.fsclzbxzvvqgsqowqozg.supabase.co:5432/postgres";

async function repairUsers() {
  const client = new Client({ connectionString });
  
  try {
    console.log("Conectando ao banco de dados...");
    await client.connect();
    console.log("Conectado!");

    // Busca usuários no Auth que NÃO estão na tabela de Perfis
    const query = `
      SELECT id, email, raw_user_meta_data 
      FROM auth.users 
      WHERE id NOT IN (SELECT id FROM public.perfis)
    `;

    console.log("Buscando usuários sem perfil...");
    const res = await client.query(query);
    const usersToRepair = res.rows;

    if (usersToRepair.length === 0) {
      console.log("Nenhum usuário pendente de reparo.");
      return;
    }

    console.log(`Encontrados ${usersToRepair.length} usuários para reparar.`);

    for (const user of usersToRepair) {
      const trialDays = 10;
      const expiresAt = Date.now() + trialDays * 24 * 60 * 60 * 1000;
      const now = Date.now();
      const meta = user.raw_user_meta_data || {};
      
      const insertQuery = {
        text: `
          INSERT INTO public.perfis (
            id, full_name, role, status, plano, "expiresAt", "subscriptionStart", subscriptionActive
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (id) DO NOTHING
        `,
        values: [
          user.id,
          meta.full_name || 'Usuário Reparado',
          'admin',
          'active',
          'intermediario',
          expiresAt,
          now,
          false
        ]
      };

      await client.query(insertQuery);
      console.log(`Perfil criado para: ${user.email}`);
    }

    console.log("Reparo concluído com sucesso!");

  } catch (err) {
    console.error("Erro ao reparar usuários:", err);
  } finally {
    await client.end();
  }
}

repairUsers();
