
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceDir = path.join('e:', 'my-react-projec1', 'images', 'team');
const destDir = path.join('e:', 'my-react-projec1', 'public', 'assets', 'agents');

console.log(`Source: ${sourceDir}`);
console.log(`Dest: ${destDir}`);

if (!fs.existsSync(destDir)) {
    console.log('Creating destination directory...');
    fs.mkdirSync(destDir, { recursive: true });
}

const files = ['Zaki.png', 'Mufakkir.png', 'Abqareeno.png', 'Bannaa.png', 'Munaqqih.png'];

files.forEach(file => {
    const srcPath = path.join(sourceDir, file);
    const destPath = path.join(destDir, file);

    if (fs.existsSync(srcPath)) {
        try {
            fs.copyFileSync(srcPath, destPath);
            console.log(`Success: Copied ${file}`);
        } catch (err) {
            console.error(`Error copying ${file}: ${err.message}`);
        }
    } else {
        console.error(`Missing source file: ${srcPath}`);
    }
});
