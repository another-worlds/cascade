// Проба 2, корабль: метка правда следует из чертежа или её положение вписано рукой?
// Меняем по одному числа чертежа и считаем, какие из меток отозвались сами.
// Условие, записанное до запуска: «убери узел, и метка уйдёт вместе с ним» (ПВ-051) держится,
// если отзывается не меньше 90 % меток, которых касается перемена.
//   node probe-2-ship.mjs <папка apps/mvp/blueprint ветки blueprint-world>
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const dir = process.argv[2], at = (f) => pathToFileURL(`${dir}/${f}`).href;
const {shipMarks, MODULES} = await import(at('ship-plan.mjs')), {CARGO} = await import(at('ship-facts.mjs'));
/** Что метка рисует: слова и числа, снятые с самого рисунка. */
const face = (m) => { const out = []; const p = new Proxy({}, {get: (_, k) => k === 'g' ? new Proxy({}, {get: () => () => {}}) : k === 'k' ? 1 : (...a) => out.push([k, ...a.filter((v) => typeof v !== 'object')].join(' '))}); try { m.art(p, m.w, m.h); } catch { out.push('?'); } return out.join('|'); };
const all = () => shipMarks().map((m) => ({mod: m.mod, rank: m.rank, from: m.from, say: String(m.say), key: [m.at, m.dir, m.w, m.h].flat().map((v) => (+v).toFixed(3)).join(','), art: face(m), rule: m.rule}));
const base = all(), say = (s) => console.log(s);
say(`меток ${base.length}; по старшинству: ${Object.entries(base.reduce((s, m) => ({...s, [m.rank]: (s[m.rank] ?? 0) + 1}), {})).map(([k, v]) => `${k} ${v}`).join(', ')}`);
const cases = [
  ['проём трюма 2,9 → 2,2 м', () => { CARGO.door = [2.2, 1.6]; }, (m) => /проём|порог грузовой|кромка грузовой|грузовая дверь/.test(m.from)],
  ['клеток 6 → 4', () => { CARGO.cells = 4; }, (m) => /клетка|проём/.test(m.from)],
  ['предел клетки 650 → 400 кг', () => { CARGO.cell = 400; }, (m) => /клетка/.test(m.from)],
  ['блок 125 → 60 кг', () => { CARGO.block = 60; }, (m) => m.from === 'люк энергоблока' && /БЛОК/.test(m.say)],
  ['люк ниже: площадка 2,3 → 1,1 м', () => { CARGO.stand = 1.1; }, (m) => /упор площадки|люк энергоблока|ручка люка/.test(m.from)],
];
let T = 0, H = 0;
for (const [name, change, touch] of cases) {
  const keep = structuredClone(CARGO); change(); const now = all(); Object.assign(CARGO, keep);
  const need = base.filter(touch), moved = base.filter((m, i) => !now[i] || now[i].key !== m.key), words = base.filter((m, i) => now[i] && now[i].key === m.key && (now[i].art !== m.art || now[i].rule !== m.rule));
  const live = need.filter((m) => moved.includes(m) || words.includes(m)); T += need.length; H += live.length;
  say(`${name}: касается ${need.length}, отозвалось ${live.length} (слово или предел ${words.length}, место ${moved.length})`);
}
say(`итого отозвалось ${H} из ${T}: ${(100 * H / T).toFixed(0)} %`);
// Снять правую гондолу: есть ли в чертеже такой рубильник?
const src = readFileSync(`${dir}/ship-plan.mjs`, 'utf8'); 
say(`модулей в чертеже ${Object.keys(MODULES).length}; список модулей влияет на метки: ${/if\s*\(\s*MODULES|filter\([^)]*mod/.test(src) ? 'да' : 'нет'}`);
const kept = {...MODULES}; delete MODULES.power; const gone = base.length - all().length; Object.assign(MODULES, kept); say(`убрали модуль «Энергоблок»: ушло меток ${gone} из ${base.filter((m) => m.mod === 'power').length}`);
// Откуда знание: по узлу, о котором метка говорит.
const why = (m) => /УС-|корпус$|гондола/.test(m.from) && /УС-/.test(m.say) ? 'назначено (имя, номер)' : /^\d+$/.test(m.say) || /крышка|клетка|ОПОРА|Ш\d/.test(`${m.from} ${m.say}`) ? 'адрес из чертежа' : m.rank === 'запрет' ? 'опасность из работы узла' : 'операция человека';
say('откуда метка: ' + Object.entries(base.reduce((s, m) => ({...s, [why(m)]: (s[why(m)] ?? 0) + 1}), {})).map(([k, v]) => `${k} ${v}`).join(', '));
