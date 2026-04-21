import fs from 'fs';
import path from 'path';

const pagesDir = path.join(process.cwd(), 'src/pages');

function fixTabsTrigger(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Fix 1: Make TabsTrigger shrink-0 so they don't squish on mobile
    // If we have className="... flex-1 ...", change it to "shrink-0 min-w-max md:flex-1"
    content = content.replace(/<TabsTrigger([^>]*?)className=\"([^\"]*?)flex-1([^\"]*?)\"/g, (match, before, classBefore, classAfter) => {
        return `<TabsTrigger${before}className="${classBefore}shrink-0 min-w-max md:flex-1${classAfter}"`;
    });

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log('Fixed TabsTrigger in:', path.basename(filePath));
    }
}

const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.tsx') || f.endsWith('.ts'));
files.forEach(f => fixTabsTrigger(path.join(pagesDir, f)));
console.log('TabsTrigger shrink zero fix completed.');
