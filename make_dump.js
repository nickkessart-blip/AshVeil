const fs = require('fs');
const path = require('path');

const rootDir = __dirname;
const outputFile = path.join(rootDir, 'project_dump.txt');
const extensions = ['.js', '.json', '.html', '.css', '.md'];
const excludeDirs = ['node_modules', '.git', 'dist', 'saves'];

let dumpContent = '';

function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        
        if (entry.isDirectory()) {
            if (!excludeDirs.includes(entry.name)) walk(fullPath);
        } else if (entry.isFile()) {
            if (extensions.includes(path.extname(entry.name))) {
                const content = fs.readFileSync(fullPath, 'utf8');
                dumpContent += `===FILE=== ${relPath}\n${content}\n===END===\n\n`;
            }
        }
    }
}

console.log('Собираю проект...');
walk(rootDir);
fs.writeFileSync(outputFile, dumpContent, 'utf8');
const size = (fs.statSync(outputFile).size / 1024).toFixed(1);
console.log(`✅ Готово! Файл project_dump.txt создан (Вес: ${size} KB).`);