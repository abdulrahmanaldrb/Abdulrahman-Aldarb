
const fs = require('fs');
const path = require('path');

const sourceDir = 'e:\\my-react-projec1\\images\\team';
const destDir = 'e:\\my-react-projec1\\public\\assets\\agents';

if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
}

const files = [
    { src: 'Zaki.png', dest: 'zaki.png' },
    { src: 'Mufakkir.png', dest: 'mufakkir.png' },
    { src: 'Abqareeno.png', dest: 'abqareeno.png' },
    { src: 'Bannaa.png', dest: 'bannaa.png' },
    { src: 'Munaqqih.png', dest: 'munaqqih.png' }
];

files.forEach(file => {
    const srcPath = path.join(sourceDir, file.src);
    const destPath = path.join(destDir, file.dest);
    try {
        if (fs.existsSync(srcPath)) {
            fs.copyFileSync(srcPath, destPath);
            console.log(`Copied ${file.src} to ${file.dest}`);
        } else {
            console.error(`Source file not found: ${srcPath}`);
        }
    } catch (err) {
        console.error(`Error copying ${file.src}:`, err);
    }
});
