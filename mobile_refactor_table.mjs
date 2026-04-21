import fs from 'fs';
import path from 'path';

const pagesDir = path.join(process.cwd(), 'src/pages');

function refactorFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Wrap bare <Table> with <div className="overflow-x-auto w-full"><Table> ... </Table></div>
    // This is tricky via regex because of nested contents.
    // Instead of full DOM parsing, a simple string replacement usually works if formatting is clean
    // but the safer way is to just replace "<Table className" to ensure the table itself has min-width or something.
    // Actually, Shadcn's Table IS wrapped inside a div with overflow-auto natively in `components/ui/table.tsx`!
    
    // Let's check if the native Table already has overflow-auto.
}

const tableComp = path.join(process.cwd(), 'src/components/ui/table.tsx');
if (fs.existsSync(tableComp)) {
    let content = fs.readFileSync(tableComp, 'utf8');
    if (!content.includes('overflow-auto') && !content.includes('overflow-x-auto')) {
        // Add it to the wrapper!
        content = content.replace(/className={cn\(\"w-full caption-bottom text-sm\"/g, 
            `className={cn("w-full caption-bottom min-w-[600px] text-sm"`);
        content = content.replace(/(const Table = React\.forwardRef(?:[\s\S]*?)<div className={cn\(")(relative w-full)(\", className)}\>/g, 
            `$1$2 overflow-x-auto$3>`);
        fs.writeFileSync(tableComp, content, 'utf8');
        console.log('ui/table.tsx fixed for mobile horizontal scrolling!');
    }
} else {
    console.log('table.tsx not found.');
}
