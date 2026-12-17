// Склеивает src/*.js по имени в page/weapons.js. С --check только сверяет и падает, если отличается.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = path.join(root, 'src'), out = path.join(root, 'page', 'weapons.js');
const files = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort();
const text = files.map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('');
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (cur !== text) { console.error('page/weapons.js не совпадает с src/*.js: запусти node tools/build.js'); process.exit(1); }
  console.log('build OK:', files.length, 'файлов');
} else { fs.writeFileSync(out, text); console.log('собрано:', files.join(', ')); }
