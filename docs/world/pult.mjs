// Puts the model and its data into one page that needs nothing else: node docs/world/pult.mjs
import fs from 'node:fs';
const at = f => new URL('./' + f, import.meta.url), text = f => fs.readFileSync(at(f), 'utf8');
const model = text('model.mjs').replace(/^const fs = .*\n/m, '').replace(/^export const read = .*\n/m, '').replace(/^export /gm, '');
const data = JSON.stringify(JSON.parse(text('world.json')));
if (/<\/script/i.test(model + data)) throw new Error('a script tag inside the data');
fs.writeFileSync(at('pult.html'), text('pult.src.html').replace('/*MODEL*/', () => model).replace('/*DATA*/', () => data)); console.log('pult.html', Math.round(fs.statSync(at('pult.html')).size / 1024), 'KB');
