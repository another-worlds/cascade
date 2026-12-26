// Everybody in one world: the outpost, the mine, both ports and the island, forty-odd people, one chronicle. What it is for: to find where a decision in one place reached a person in another.
// Run: node docs/world/places/everyone.mjs [seed]     node docs/world/places/everyone.mjs find     looks through 40 worlds for the richest one
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read } from '../model.mjs';
import { Outpost } from '../outpost.mjs';
import { withFolk, n } from './folk.mjs';
import { withPorts } from './ports.mjs';
import { withIsland } from './island.mjs';
import { withMine } from './mine.mjs';
import { pool } from '../jobs.mjs';
const here = f => new URL('./' + f, import.meta.url), T = 1000, DAYS = 60, first = JSON.parse(fs.readFileSync(new URL('../outpost.json', import.meta.url), 'utf8'));
class Base extends Outpost { constructor(raw, opt) { super(raw, first, opt); } }
export class Everyone extends withMine(withIsland(withPorts(withFolk(Base)))) {}
export function live(seed, days = DAYS, off = null) { const w = new Everyone(read(), { seed, off }).warm(30).begin().run(days), L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close'); return w; }
/** Trees: one trouble and everything that came of it, with the people it made decide. */
export function trees(w) {
  const E = w.events, kids = new Map(); for (const e of E) if (e.cause) (kids.get(e.cause) || kids.set(e.cause, []).get(e.cause)).push(e);
  const grow = e => ({ e, k: (kids.get(e.id) || []).map(grow) }), flat = t => [t.e, ...t.k.flatMap(flat)], roots = E.filter(e => !e.cause && kids.has(e.id)).map(grow);
  return roots.map(t => { const all = flat(t), d = all.filter(e => e.who); return { t, all, who: [...new Set(d.map(e => e.who))], at: [...new Set(all.map(e => e.at))] }; }).filter(x => x.who.length && x.all.some(e => e.t > 0)).sort((a, b) => b.who.length * 3 + b.at.length - a.who.length * 3 - a.at.length);
}
const small = w => { const t = trees(w), tipAt = w.events.find(e => e.who === 'danila' && e.t > 0 && e.text.includes('называет Зейн час'))?.t ?? Infinity, of = k => w.events.filter(e => e.kind === k && e.t > 0); return { caps: of('захват').length, raids: of('налёт').length, oboz: of('налёт').filter(e => e.ship?.startsWith('oboz')).length, people: Object.keys(w.men).length, said: new Set(w.events.filter(e => e.t > 0 && e.who).map(e => e.who)).size, decisions: w.events.filter(e => e.t > 0 && e.kind === 'решение').length, three: t.filter(x => x.who.length >= 3).length, two: t.filter(x => x.who.length >= 2).length, best: t.slice(0, 4).map(x => [x.who.length, x.at.length, x.all.length]), tip: w.events.some(e => e.who === 'danila' && e.t > 0 && e.text.includes('называет Зейн час')), ...(x => ({ taken: !!x, far: x ? x.who.length : 0 }))(t.find(x => x.all.some(e => e.who === 'danila' && e.t > 0 && e.text.includes('называет Зейн час')) && x.all.some(e => e.kind === 'захват' && e.t > tipAt))) }; };
/** The world of the page and of sheet 10: the one where the driver's debt went furthest. */
export const chosen = R => [...R].sort((a, b) => b.far - a.far || b.three - a.three || a.seed - b.seed)[0].seed;
if (process.send && process.argv[1]?.endsWith('everyone.mjs')) process.on('message', ({ s, off }) => process.send({ seed: s, ...small(live(s, DAYS, off)) }, () => process.disconnect()));
else if (process.argv[2] === 'find') { const S = Array.from({ length: 40 }, (_, i) => i + 1), both = await pool(fileURLToPath(import.meta.url), [null, 'danila'].flatMap(off => S.map(s => ({ s, off })))), r = both.slice(0, 40); fs.writeFileSync(here('everyone-nodebt.json'), JSON.stringify(both.slice(40)) + '\n'); /* the same worlds, and the driver owes nothing */ r.sort((a, b) => b.three * 3 + b.two - a.three * 3 - a.two); fs.writeFileSync(here('everyone-find.json'), JSON.stringify(r) + '\n'); for (const x of r.slice(0, 8)) console.log(JSON.stringify(x)); console.log('mean of 40:', ['said', 'decisions', 'two', 'three'].map(k => k + ' ' + (r.reduce((a, x) => a + x[k], 0) / 40).toFixed(1)).join(', ')); }
else if (process.argv[1]?.endsWith('everyone.mjs')) {
  const R = JSON.parse(fs.readFileSync(here('everyone-find.json'), 'utf8')), seed = +(process.argv[2] || chosen(R)), w = live(seed), P = id => w.P[id]?.short || w.P[id]?.name || id, clock = t => `${Math.floor(t / 24) + 1}-е сутки, ${String(Math.floor(((t % 24) + 24) % 24)).padStart(2, '0')}:00`, when = t => t < 0 ? 'до начала' : clock(t), T3 = trees(w).slice(0, 9), mean = k => R.reduce((a, x) => a + x[k], 0) / R.length, R0 = JSON.parse(fs.readFileSync(here('everyone-nodebt.json'), 'utf8')), no = k => R0.reduce((a, x) => a + x[k], 0) / R0.length, pair = k => { const o = R.map(x => x[k] - R0.find(y => y.seed === x.seed)[k]); return [o.filter(x => x > 0).length, o.filter(x => x < 0).length]; }, men = x => Math.round(x) % 10 >= 2 && Math.round(x) % 10 <= 4 && ![12, 13, 14].includes(Math.round(x) % 100) ? 'человека' : 'человек', name = id => w.men[id].name;
  const keep = t => { const has = x => !!x.e.who || x.k.some(has); return { e: t.e, k: t.k.filter(x => has(x) || ['отбой', 'отбили', 'захват'].includes(x.e.kind) || x.e.people > 100 && t.k.length < 6).map(keep) }; }, draw = (t, d = 0) => [`${'  '.repeat(d)}- **${when(t.e.t)}.** ${t.e.text}`, ...t.k.slice(0, 7).flatMap(x => draw(x, d + 1))], quiet = Object.values(w.men).filter(p => !w.events.some(e => e.who === p.id && e.t > 0)).map(p => p.name);
  fs.writeFileSync(here('everyone-events.json'), `[\n${w.events.filter(e => e.t > 0 || e.end > 0).map(e => JSON.stringify(e)).join(',\n')}\n]\n`);
  fs.writeFileSync(here('everyone.md'), `# Все в одном мире: сорок шесть человек и одна летопись

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`everyone.mjs\`, руками не править. До этой ночи люди [аванпоста](../outpost.md), [рудника](mine.md), [двух портов](ports.md) и [острова](island.md) жили в четырёх разных прогонах.
Здесь они в одном мире: одни деньги, одни «Ржавые», один склад краденого на всех троих, кто его скупает. Историй здесь нет. Это сырьё для них: одна беда, и все, кого она заставила решать.

За ${DAYS} суток в среднем по сорока мирам решают ${n(mean('said'))} ${men(mean('said'))} из ${Object.keys(w.men).length}, всего ${n(mean('decisions'))} решений. Бед, которые заставили решать двоих и больше, ${n(mean('two'), 1)}, троих и больше ${n(mean('three'), 1)}. Ниже мир ${seed}: в нём вокруг долга водителя «Обоза» решало больше всего людей.

**Как читать деревья.** Ступень вниз значит «журнал записал это следующим». Решение под бедой обычно вызвано ею. Но отданный долг и купленный билет стоят под прежним решением того же человека, а захват рудника журнал всегда ставит под последним налётом перед ним. Это порядок событий, а не доказанная причина.

![Кто кому должен и что меняет один долг](sheet-10-people.svg)

${T3.map((x, i) => `## ${i + 1}. ${x.all[0].text.split(':')[0]}: ${x.who.length} чел., мест ${x.at.length}

Решали: ${x.who.map(name).join(', ')}. Места: ${x.at.map(P).join(', ')}.

${draw(keep(x.t)).slice(0, 20).join('\n')}
`).join('\n')}
## Кто за это время ничего не решал

${quiet.join(', ')}. У одних нет своего решения в модели, другим не выпало повода.

## Как этим пользоваться

- Все события мира ${seed} лежат в \`everyone-events.json\`: у каждого \`cause\` это номер события, из-за которого оно случилось.
- Другой мир: \`node docs/world/places/everyone.mjs 17\`. Поиск богатых миров: \`everyone.mjs find\`.
- Повторяется ли история, проверяют на других зёрнах. Цепочку с листа 10 проверили: те же ${R.length} миров прожиты ещё раз, а водитель никому не должен. **«Обоз» без долга грабят реже:** ${n(no('oboz'), 1)} раза за ${DAYS} суток вместо ${n(mean('oboz'), 1)}, с долгом больше в ${pair('oboz')[0]} мирах, меньше в ${pair('oboz')[1]}. **А рудник захватывают так же часто:** ${n(no('caps'), 1)} раза без долга и ${n(mean('caps'), 1)} с ним, и всего налётов столько же, ${n(no('raids'))} и ${n(mean('raids'))}. Долг направляет налёты, захвата он не вызывает.
- Тим Морн, Мадам Зейн и Гоша Колесо в двух списках одни и те же люди: здесь каждый из них один.
`);
  console.log('everyone.md: world', seed, T3.map(x => x.who.length + '/' + x.at.length).join(' '));
}
