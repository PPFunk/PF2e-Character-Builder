// Copies the built page into the desktop app and stamps it with a version (date and time, newest sorts highest).
const fs = require('fs');
const d = new Date();
const pad = (n) => String(n).padStart(2, '0');
const version = `${d.getUTCFullYear()}.${d.getUTCMonth() + 1}.${d.getUTCDate()}.${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;
fs.mkdirSync('app', { recursive: true });
fs.copyFileSync('../dist/index.html', 'app/index.html');
fs.copyFileSync('icon.png', 'app/icon.png');
fs.writeFileSync('app/version.json', JSON.stringify({ version }));
console.log('desktop app version', version);
