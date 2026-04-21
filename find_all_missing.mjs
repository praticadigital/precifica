import fs from 'fs';
import path from 'path';

const pagesDir = 'src/pages';
const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.tsx'));

console.log('--- GLOBAL COMPONENT AUDIT ---');

for (const file of files) {
    const text = fs.readFileSync(path.join(pagesDir, file), 'utf-8');

    // Extrai tudo que parece <Componente... (capitalizado)
    const used = new Set([...text.matchAll(/<([A-Z]\w+)/g)].map(m => m[1]));

    // Extrai importações gerais (pega qualquer coisa dentro de {} ou default)
    const imports = new Set();
    const importSpecs = [...text.matchAll(/import\s+(?:{([^}]+)}|([A-Z]\w+))\s+from/g)];
    
    for (const match of importSpecs) {
        if (match[1]) {
            match[1].split(',').forEach(s => imports.add(s.trim()));
        }
        if (match[2]) {
            imports.add(match[2].trim());
        }
    }
    
    // Nativos HTML capitalizados em libraries como recharts costumam ser testados tbm,
    // mas vamos adicionar palavras chaves React e rotas permitidos globalmente.
    const globais = new Set(['Fragment', 'Date', 'Promise', 'Math', 'Boolean', 'Set', 'Map', 'Array']);
    
    const faltam = [];
    for (const comp of used) {
        if (!imports.has(comp) && !globais.has(comp)) {
            faltam.push(comp);
        }
    }
    
    if (faltam.length > 0) {
        console.log(`[${file}] Faltando importar: ${faltam.join(', ')}`);
    }
}
console.log('DONE!');
