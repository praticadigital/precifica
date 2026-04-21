import fs from 'fs';
import path from 'path';

const pagesDir = path.join(process.cwd(), 'src/pages');

function refactorFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // 1. Convert static grid-cols-2/3/4 to responsive grids
    content = content.replace(/className=(?:"|{`)([^"}]*?)grid grid-cols-([234])([^"}]*?)(?:"|`})/g, (match, prefix, num, suffix) => {
        if (prefix.includes('sm:') || prefix.includes('md:') || prefix.includes('lg:') || 
            suffix.includes('sm:') || suffix.includes('md:') || suffix.includes('lg:')) {
            return match; // Already responsive
        }
        
        const classNameToken = match.startsWith('className={`') ? 'className={`' : 'className="';
        const closingToken = match.endsWith('`}') ? '`}' : '"';
        
        return `${classNameToken}${prefix}grid grid-cols-1 md:grid-cols-${num}${suffix}${closingToken}`;
    });

    // 2. TabsList static width
    content = content.replace(/TabsList className="([^"]*?)grid w-full grid-cols-([234])([^"]*?)"/g, (match, pre, num, post) => {
        return `TabsList className="${pre}flex flex-col sm:flex-row sm:grid w-full sm:grid-cols-${num} h-auto min-h-12${post}"`;
    });
    
    // AdminMaster.tsx grid lg:grid-cols-2 doesn't need to be changed if already lg:, 
    // but what about "grid gap-4 sm:grid-cols-2"? That is correct.

    // 3. Fix generic grid missing cols on mobile but having gap
    // e.g., grid md:grid-cols-2 gap-4
    // If it has grid md:grid-cols-2, on mobile it falls back to 1. Which is perfect!

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log('Refatorado:', path.basename(filePath));
    }
}

const compsDir = path.join(process.cwd(), 'src/components');
// Also process AppLayout.tsx
const appLayout = path.join(compsDir, 'AppLayout.tsx');
if (fs.existsSync(appLayout)) {
    let content = fs.readFileSync(appLayout, 'utf8');
    // We already checked AppLayout.tsx and bottom navigation handles mobile.
}

const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.tsx') || f.endsWith('.ts'));
files.forEach(f => refactorFile(path.join(pagesDir, f)));
console.log('Refatoração Mobile concluída com sucesso!');
