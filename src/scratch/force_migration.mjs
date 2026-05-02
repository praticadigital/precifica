
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

async function fix() {
  const projectRef = "fsclzbxzvvqgsqowqozg";
  const pat = process.env.VITE_SUPABASE_PAT;
  const sql = `
    ALTER TABLE perfis ADD COLUMN IF NOT EXISTS plano TEXT DEFAULT 'basico';
    ALTER TABLE perfis ADD COLUMN IF NOT EXISTS "expiresAt" BIGINT;
    ALTER TABLE perfis ADD COLUMN IF NOT EXISTS "subscriptionStart" BIGINT;
    NOTIFY pgrst, 'reload schema';
  `;

  console.log("Enviando SQL para o Supabase...");
  
  const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/sql`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${pat}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query: sql })
  });

  const data = await response.json();
  if (!response.ok) {
    console.error("Erro:", data);
  } else {
    console.log("Sucesso:", data);
  }
}

fix();
