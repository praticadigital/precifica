
import sys

file_path = r"d:\PROJETOS\PROJETO PRECIFICA\offline-profit-planner-main\precifica\src\pages\MasterAssinaturas.tsx"

with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
    content = f.read()

old_code = """      const { error } = await adminClient
        .from("perfis")
        .update({
          full_name: editNome,
          plano: editPlano,
          expiresAt: expDate
        })
        .eq("id", editTenant!.id);

      if (error) throw error;"""

new_code = """      const updateData: any = {
        full_name: editNome,
        plano: editPlano,
        expiresAt: expDate
      };

      const { error } = await adminClient
        .from("perfis")
        .update(updateData)
        .eq("id", editTenant!.id);

      if (error) {
        if (error.message.includes("plano") && error.message.includes("schema cache")) {
          const { plano, ...fallback } = updateData;
          await adminClient.from("perfis").update(fallback).eq("id", editTenant!.id);
          toast.info("Atualizado (sem plano devido a cache do banco)");
        } else {
          throw error;
        }
      }"""

if old_code in content:
    new_content = content.replace(old_code, new_code)
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(new_content)
    print("Replacement successful")
else:
    print("Old code not found")
    # Try with different line endings or slight variations
    import re
    # Simplified search
    pattern = r"const\s+\{\s*error\s*\}\s*=\s*await\s+adminClient\s*\.from\(\"perfis\"\)\s*\.update\(\{.*?\}\)\s*\.eq\(\"id\",\s*editTenant!\.id\);\s*if\s*\(error\)\s*throw\s*error;"
    if re.search(pattern, content, re.DOTALL):
        print("Found with regex!")
        new_content = re.sub(pattern, new_code, content, flags=re.DOTALL)
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print("Replacement successful via regex")
    else:
        print("Regex also failed")
