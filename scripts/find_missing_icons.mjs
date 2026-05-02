import fs from 'fs';
import path from 'path';

function checkFile(fullPath) {
    const text = fs.readFileSync(fullPath, 'utf-8');
    
    // Find all Lucide icons used as components: <IconName ... />
    // This regex looks for PascalCase tags
    const usedIcons = new Set();
    const tagMatches = [...text.matchAll(/<([A-Z][a-zA-Z0-9]+)/g)];
    for (const match of tagMatches) {
        usedIcons.add(match[1]);
    }

    if (usedIcons.size === 0) return;

    // Find all Lucide icons imported from 'lucide-react'
    // Support multiline imports
    const importedIcons = new Set();
    const lucideImportRegex = /import\s+{([^}]+)}\s+from\s+["']lucide-react["']/gs;
    let lucideMatch;
    while ((lucideMatch = lucideImportRegex.exec(text)) !== null) {
        const icons = lucideMatch[1].split(',').map(i => {
            const trimmed = i.trim();
            if (trimmed.includes(' as ')) {
                return trimmed.split(' as ')[1].trim();
            }
            return trimmed.split(/\s+/)[0];
        }).filter(Boolean);
        icons.forEach(i => importedIcons.add(i));
    }

    // Also check for icons that might be imported via other means or defined locally
    const otherImports = new Set();
    const otherImportRegex = /import\s+({[^}]+}|[^{][^,]+|{[^}]+}, [^,]+)\s+from\s+["']([^"']+)["']/gs;
    // (Simplified)
    
    const missing = [];
    for (const icon of usedIcons) {
        // Skip common non-icon components (heuristic)
        if (['Card', 'Button', 'Tabs', 'Input', 'Label', 'Dialog', 'Select', 'Badge', 'Table', 'Textarea', 'Dropdown', 'Menu', 'App', 'Layout'].some(prefix => icon.startsWith(prefix))) continue;
        if (['React', 'Fragment', 'Suspense', 'Link', 'Route', 'BrowserRouter', 'QueryClient', 'Provider'].includes(icon)) continue;
        if (['ResponsiveContainer', 'AreaChart', 'Area', 'XAxis', 'YAxis', 'CartesianGrid', 'Tooltip', 'BarChart', 'Bar', 'LineChart', 'Line', 'PieChart', 'Pie', 'Cell', 'Legend'].includes(icon)) continue;
        if (['LucideIcon'].includes(icon)) continue;

        if (!importedIcons.has(icon)) {
            // Check if it's imported from somewhere else or defined in the file
            const isImportedElsewhere = text.includes(`import { ${icon}`) || 
                                       text.includes(`, ${icon}`) || 
                                       text.includes(`${icon},`) ||
                                       text.includes(`import ${icon} from`);
            
            const isDefinedInFile = text.includes(`const ${icon} =`) || 
                                  text.includes(`function ${icon}`) ||
                                  text.includes(`class ${icon}`) ||
                                  text.includes(`interface ${icon}`) ||
                                  text.includes(`type ${icon} =`);

            if (!isImportedElsewhere && !isDefinedInFile) {
                // Check if it's used as an icon (usually has className or size props)
                const isUsedAsIcon = text.includes(`<${icon} `) && (text.includes('className=') || text.includes('size='));
                if (isUsedAsIcon) {
                    missing.push(icon);
                }
            }
        }
    }

    if (missing.length > 0) {
        console.log(`[${fullPath}] MISSING: ${missing.join(', ')}`);
    }
}

function walk(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            if (file !== 'node_modules' && file !== 'dist' && file !== '.git') {
                walk(fullPath);
            }
        } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
            checkFile(fullPath);
        }
    }
}

walk('src');
console.log('DONE!');
