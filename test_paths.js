const path = require('path');
const fs = require('fs');

const enPath = path.join(__dirname, 'src', 'renderer', 'locales', 'en.json');
const urPath = path.join(__dirname, 'src', 'renderer', 'locales', 'ur.json');

console.log('enPath:', enPath);
console.log('urPath:', urPath);

try {
    const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
    console.log('en loaded, keys:', Object.keys(en).length);
    const ur = JSON.parse(fs.readFileSync(urPath, 'utf8'));
    console.log('ur loaded, keys:', Object.keys(ur).length);
} catch (e) {
    console.error('Error:', e.message);
}
