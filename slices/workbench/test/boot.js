const fs = require('fs'), vm = require('vm'), path = require('path');
const page = path.join(__dirname, '..', 'page');
global.window = global; global.self = global; window.__SLICE_TEST = true;
vm.runInThisContext(fs.readFileSync(path.join(page, 'three.min.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(page, 'weapons.js'), 'utf8'), { filename: 'weapons.js' });
module.exports = window.__SLICE;
