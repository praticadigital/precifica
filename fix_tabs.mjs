import fs from 'fs';
import path from 'path';

const pagesDir = path.join(process.cwd(), 'src/pages');

function fixTabsList(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Pattern to clean up the messy TabsList classes generated earlier
    // We look for any TabsList className
    content = content.replace(/<TabsList className="([^"]*?)"/g, (match, classes) => {
        // If it includes bg-muted/50 or bg-secondary/50, it's our styled tab list
        if (classes.includes('bg-muted/50') || classes.includes('bg-secondary/50')) {
            // Find the grid-cols number somehow. It might be grid-cols-3 or 4.
            let numCols = 2; // default
            const colMatch = classes.match(/grid-cols-(\d)/);
            if (colMatch) {
                numCols = colMatch[1];
            }
            
            // Reconstruct a clean, horizontally scrollable layout
            // "flex flex-row flex-nowrap" ensures they stay side-by-side
            // "overflow-x-auto" enables scrolling instead of squishing
            const cleanClasses = `flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-${numCols} bg-muted/50 p-1 h-auto min-h-12 rounded-xl`;
            return `<TabsList className="${cleanClasses}"`;
        }
        return match;
    });

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log('Fixed TabsList in:', path.basename(filePath));
    }
}

const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.tsx') || f.endsWith('.ts'));
files.forEach(f => fixTabsList(path.join(pagesDir, f)));
console.log('TabsList fix completed.');
