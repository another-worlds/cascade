// node pult.mjs: puts the model, the shape, the system and a day of ships into one page, ../../../design/main-station/pult.html
import {readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const H = new URL('.', import.meta.url), R = (f) => readFileSync(new URL(f, H), 'utf8'), bare = (s) => s.replace(/^export /gm, '').replace(/^if \(typeof process[\s\S]*$/m, '');
const day = execFileSync(process.execPath, [new URL('traffic.mjs', H).pathname.replace(/^\/([A-Za-z]:)/, '$1'), 'day'], {encoding: 'utf8', maxBuffer: 1 << 26}).trim();
const T = JSON.parse(day), D = JSON.parse(R('system.json')), {both} = await import('./rush.mjs');
const put = {'/*MARKS*/': bare(R('marks.mjs')).replace('const L = (level', 'const LM = (level').replaceAll("  L('", "  LM('"), '/*NETS*/': bare(R('nets.mjs')).replace('const area =', 'const areaN =').replaceAll('area(d)', 'areaN(d)').replaceAll('area(e.d)', 'areaN(e.d)'), '/*RUSH*/': JSON.stringify(both(T, D)), '/*FLOW*/': bare(R('flow.mjs')), '/*SHAPE*/': bare(R('shape.mjs')), '/*SYSTEM*/': JSON.stringify(JSON.parse(R('system.json'))), '/*DAY*/': day};
let s = R('pult.src.html'); for (const [k, v] of Object.entries(put)) s = s.replace(k, () => v);
writeFileSync(new URL('../../../design/main-station/pult.html', H), s); console.log(s.length);
