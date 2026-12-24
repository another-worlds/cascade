// Проба 1, деталь и оружие: видна ли «оружейность» в настоящих характеристиках вещи?
// Рамка охраны чувствует массу, длину, объём и плотность, но не читает слово «weapon».
// Условие, записанное до запуска: идея держится, если лучшее правило из двух порогов
// пропускает не больше 8 % оружия и зря звонит не больше чем на 5 % прочих вещей
// (столько сейчас вписано рамке «Перевала» в mvp-watch.json).
//   node probe-1-carbine.mjs <папка crates/cascade-core/data ветки gameplay>
import {readFileSync} from 'node:fs';
const dir = process.argv[2], R = (f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
const things = Object.entries(R('mvp-region.json').things).map(([id, t]) => ({id, name: t.name, gun: t.class === 'weapon', cls: t.class, g: t.g, cm: t.cm, vol: t.vol, dens: t.g / t.vol, thin: t.cm ** 3 / 1000 / t.vol}));
const guns = things.filter((t) => t.gun), rest = things.filter((t) => !t.gun), F = ['g', 'cm', 'vol', 'dens', 'thin'];
const cuts = (f) => { const v = [...new Set(things.map((t) => t[f]))].sort((a, b) => a - b); return [-Infinity, ...v.slice(1).map((x, i) => (x + v[i]) / 2)]; };
const tests = F.flatMap((f) => cuts(f).flatMap((c) => [{say: `${f} > ${(+c).toFixed(2)}`, ok: (t) => t[f] > c}, {say: `${f} ≤ ${(+c).toFixed(2)}`, ok: (t) => t[f] <= c}]));
let best = [], n = 0;
const bits = tests.map((q) => things.map((t) => q.ok(t)));
for (let i = 0; i < tests.length; i++) for (let j = i; j < tests.length; j++) {
  let miss = 0, zero = 0; for (let k = 0; k < things.length; k++) { const y = bits[i][k] && bits[j][k]; if (things[k].gun && !y) miss++; if (!things[k].gun && y) zero++; }
  n++; best.push({miss: miss / guns.length, false: zero / rest.length, say: `${tests[i].say} и ${tests[j].say}`, i, j});
}
best.sort((a, b) => a.miss + a.false - b.miss - b.false);
console.log(`вещей ${things.length}, из них оружия ${guns.length}; правил перебрано ${n}`);
const b = best[0], hit = (q, t) => tests[q.i].ok(t) && tests[q.j].ok(t);
console.log(`лучшее правило: ${b.say}; пропущено ${(b.miss * 100).toFixed(0)} %, зря ${(b.false * 100).toFixed(0)} %`);
console.log('  зря звонит на:', rest.filter((t) => hit(b, t)).map((t) => t.name).join(', ') || 'ничего');
console.log('  пропускает:', guns.filter((t) => !hit(b, t)).map((t) => t.name).join(', ') || 'ничего');
const ok = best.filter((q) => q.miss <= 0.08 && q.false <= 0.05); console.log(`правил, которые укладываются в 8 % и 5 %: ${ok.length}`);
// Честнее: правило ищут без одной вещи и проверяют на ней (вещи, которых рамка ещё не видела).
let wrong = {miss: 0, zero: 0};
for (let k = 0; k < things.length; k++) {
  let top = null; for (let i = 0; i < tests.length; i++) for (let j = i; j < tests.length; j++) { let e = 0; for (let m = 0; m < things.length; m++) if (m !== k) { const y = bits[i][m] && bits[j][m]; if (things[m].gun && !y) e += 1 / guns.length; if (!things[m].gun && y) e += 1 / rest.length; } if (!top || e < top.e - 1e-9) top = {e, i, j}; }
  const y = bits[top.i][k] && bits[top.j][k]; if (things[k].gun && !y) wrong.miss++; if (!things[k].gun && y) wrong.zero++;
}
console.log(`на новой для неё вещи: пропущено ${wrong.miss} из ${guns.length}, зря ${wrong.zero} из ${rest.length}`);
// Оружие, разобранное на детали: что видит рамка тогда.
const forge = R('mvp-forge.json').parts, P = Object.entries(forge).filter(([, p]) => ['body', 'coil', 'barrel', 'cell', 'sight', 'muzzle'].includes(p.slot)); 
console.log(`оружие по деталям: ${P.length} деталей, от ${Math.min(...P.map(([, p]) => p.g))} до ${Math.max(...P.map(([, p]) => p.g))} г; у обычных вещей от ${Math.min(...rest.map((t) => t.g))} до ${Math.max(...rest.map((t) => t.g))} г`);
