import fs from 'fs';

const text = fs.readFileSync('src/pages/Despesas.tsx', 'utf-8');

// Extrai tudo que parece <Componente...
const used = new Set([...text.matchAll(/<([A-Z]\w+)/g)].map(m => m[1]));

// Extrai importações do lucide-react
const lucideImports = [...text.matchAll(/import\s+{([^}]+)}\s+from\s+['"]lucide-react['"]/g)]
    .flatMap(m => m[1].split(',').map(s => s.trim()))
    .filter(Boolean);

// Extrai importações de UI components e outros locais
const otherImports = [...text.matchAll(/import\s+({[^}]+}|[A-Z]\w+)\s+from/g)]
    .flatMap(m => m[1].replace(/[{}]/g, '').split(',').map(s => s.trim()))
    .filter(Boolean);

const allImports = new Set([...lucideImports, ...otherImports, 'Fragment']);

console.log('--- RELATÓRIO DE COMPONENTES ---');
console.log('Faltando importar:');
for (const comp of used) {
    if (!allImports.has(comp)) {
        console.log(`- ${comp}`);
    }
}
