// The twenty people of the mine «Рудный-7» (mine.json, by the art session) inside the model: those of their decisions that move ore, raids or the capture. Run: mine.mjs try   then   mine.mjs
// Written before the first run: a decision is seen when its measure moves by 5 % and 9 worlds of 12 agree in the direction.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read } from '../model.mjs';
import { Folk, n } from './folk.mjs';
import { pool } from '../jobs.mjs';
const here = f => new URL('./' + f, import.meta.url), T = 1000, DAYS = 60, WORLDS = 12, folk = JSON.parse(fs.readFileSync(here('mine.json'), 'utf8')), OUT = { gosha: 1, zane: 1 }; // the two lenders who live outside the mine
const KM = { hoist_day: 0.03, hoist_days: 1.5, tag_day: 0.05, plan_t: 1570, more: 1.08, fall: 0.5, fall_days: 4, map_k: 2, map_days: 30, crystals: 27, crystal_cr: 30, artel_days: 14, artel_more: 1.05 }; // guesses; hoist_day: three more chances in a hundred a day when the rope is not looked at
const WHAT = { bragin: ['гонит скип без осмотра каната', 'ore'], keller: ['ставит битые зубья второй раз', 'fe'], verder: ['разрешает брать руду из столбов', 'fe'], dev: ['снимает ковш титана для кислорода', 'ti'], falk: ['держит подъём, пока не найдут человека', 'ore'], berg: ['продаёт Зейн карту «Нор»', 'held'], guy: ['носит кристаллы мимо весов «Ржавым»', 'raids'] };
export const withMine = Base => class extends Base {
  constructor(raw, opt) {
    super(raw, opt); const f = structuredClone(folk); for (const p of f.people) if (p.owes && opt.debts) p.owes.cr = [(Array.isArray(p.owes.cr) ? p.owes.cr[0] : p.owes.cr) * opt.debts, 'догадка', ''];
    for (const id of Object.keys(OUT)) f.people.push({ id, name: id === 'gosha' ? 'Гоша Колесо' : 'Мадам Зейн', work: 'даёт в долг', at: 'kupol', wage_cr: 0, purse_cr: 1000, need: '', owes: null, lends: true, outer: true });
    this.add(f, { 5: 'verder', 6: 'mineMorning', 8: 'falk', 10: 'berg', 14: 'marsh', 20: 'guy', 21: 'debts' }); this.gain = opt.gain ?? KM.crystal_cr;
  }
  begin() { super.begin(); this.k = {}; return this; }
  line(id) { return this.P.rudny.lines.find(l => l.id === id); }
  /** What the people have done to the pace of the faces, all together. */
  pace() { const m = this.k, l = this.line('fe'); this.usual ??= l.t_day; l.t_day = this.usual * (m.teeth || 1) * (m.pillars || 1) * (m.artel || 1); }
  stopAll(days, text, cause) { const id = this.say('поломка', 'rudny', text, { cause, people: 144 }); for (const l of this.P.rudny.lines) if (l.ok) { l.ok = false; l.mend = days * 24; l.wants = 0; l.waits = false; l.key = `stop:rudny:${l.id}`; this.open.set(l.key, id); } return id; }
  mineMorning(day) { // Bragin at the hoist, Keller at the crusher, Dev at the oxygen
    const M = this.men, b = M.bragin; if (this.off !== 'bragin') { if (b.debt && day >= b.debt.day - 1 && this.purse('bragin') < b.debt.cr && !b.push) b.push = [day + 20, this.tell('bragin', `гонит скип без осмотра каната двадцать суток: завтра срок у Вальда, не хватает ${n(b.debt.cr - this.purse('bragin'))} кр`, b.last)]; if (b.push && day < b.push[0]) { this.pay('kupol', 'bragin', 40); if (this.dice() < KM.hoist_day && !this.P.rudny.taken) this.stopAll(KM.hoist_days, 'Рудник «Рудный-7»: подъём встал, канат в стопоре', b.push[1]); } else if (b.push) b.push = null; }
    const left = this.P.rudny.stock.parts / this.P.rudny.needs.parts, k = M.keller; if (this.off !== 'keller') { if (left < 0.4 && !this.k.teeth) { this.k.teeth = 0.8; k.bad = this.tell('keller', 'ставит битые зубья второй раз: деталей на складе нет', this.open.get('low:rudny:parts')); } else if (this.k.teeth && left > 1.5) { this.k.teeth = null; this.tell('keller', 'меняет зубья на новые: пришёл «Вол» с деталями', k.bad); } }
    if (this.off !== 'dev') { this.took = (this.took || 0) + 1; const kg = Math.min(1200, this.P.rudny.stock.ore_ti); this.P.rudny.stock.ore_ti -= kg; this.led.used.ore_ti += kg; } this.pace();
  }
  verder(day) {
    const p = this.men.verder, made = this.P.rudny.lines.reduce((a, l) => a + (l.sum || 0), 0) / T, got = made - (p.made ?? made); p.made = made; if (this.off === 'verder') return; if (this.P.rudny.taken) { p.low = 0; return; }
    p.low = got < KM.plan_t && day > 0 ? (p.low || 0) + 1 : 0; if (this.k.pillars && day >= p.till) { this.k.pillars = null; if (this.dice() < KM.fall) this.stopAll(KM.fall_days, 'Рудник «Рудный-7»: обвал в «Сотах», забои закрыты на четверо суток', p.last); p.rest = day + 20; }
    else if (!this.k.pillars && p.low >= 3 && !(p.rest > day)) { this.k.pillars = KM.more; p.till = day + 10; this.tell('verder', `разрешает брать руду из столбов: план в ${n(KM.plan_t)} т сорван трое суток подряд`, this.open.get('raid:gorn:ore_fe') || null); } this.pace();
  }
  falk() { if (this.off === 'falk' || this.P.rudny.taken || this.dice() >= KM.tag_day) return; const id = this.tell('falk', 'не даёт поднимать руду: жетон не вернулся. Четыре часа ищут человека'); this.stopAll(4 / 24, 'Рудник «Рудный-7»: подъём стоит, ищут человека', id); }
  berg(day) { const p = this.men.berg, G = this.d.gang; p.base ??= G.chance_day; if (this.off === 'berg') return; if (p.debt && day >= p.debt.day && this.purse('berg') < p.debt.cr && !p.sold) { p.sold = day + KM.map_days; G.chance_day = p.base * KM.map_k; p.debt = null; this.tell('berg', 'отдаёт Зейн карту «Нор» вместо 1 500 кр: «Ржавые» знают дорогу к восточному замку', p.last); } else if (p.sold && day >= p.sold) { G.chance_day = p.base; p.sold = 1e9; this.tell('berg', 'закрывает на карте старый ход: дорога «Ржавых» больше не ведёт к замку', p.last); } }
  guy() { if (this.off === 'guy') return; const cr = KM.crystals * KM.crystal_cr; this.pay('внешний рынок', '«Ржавые»', cr + KM.crystals * this.gain); this.pay('«Ржавые»', 'guy', cr); this.pay('guy', 'marsh', Math.min(this.purse('guy'), 700)); if (!this.men.guy.last) this.tell('guy', `отправляет дочь к «Колодцу»: двадцать семь кристаллов в сутки, по ${KM.crystal_cr} кр. «Ржавым» с перепродажи остаётся столько же`); }
  marsh(day) { const p = this.men.marsh; if (this.off === 'marsh' || this.off !== 'guy') return; if (!p.shut && day >= KM.artel_days) { p.shut = true; this.k.artel = KM.artel_more; this.tell('marsh', 'закрывает артели запись в долг: вторую неделю не платят. Шестнадцать человек идут на забой'); this.pace(); } }
};
class Mine extends withMine(Folk) {}
const live = ({ seed, off, gain, debts }) => { const w = new Mine(read(), { seed, off, gain, debts }).warm(30).begin().run(DAYS), L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close'); const f = g => (w.flow[`rudny>gorn:${g}`]?.kg || 0) / T / DAYS; return { fe: f('ore_fe'), ti: f('ore_ti'), ore: f('ore_fe') + f('ore_ti'), raids: w.events.filter(e => e.t > 0 && e.kind === 'налёт').length, held: w.events.filter(e => e.kind === 'захват').reduce((a, e) => a + Math.max(0, ((e.end ?? w.t) - Math.max(0, e.t)) / 24), 0), said: Object.fromEntries(Object.keys(WHAT).map(k => [k, k === 'dev' ? w.took || 0 : k === 'guy' ? DAYS : w.events.filter(e => e.kind === 'решение' && e.who === k && !/долг, |отдать долг/.test(e.text)).length])) }; };
const M = { fe: ['Железной руды в «Горн», т в сутки', 0], ti: ['Титановой руды, т в сутки', 1], ore: ['Всей руды, т в сутки', 0], raids: ['Налётов за 60 суток', 0], held: ['Рудник в захвате, сут из 60', 1] }, clock = t => `${Math.floor(t / 24) + 1}, ${String(Math.floor(t % 24)).padStart(2, '0')}:00`;
if (process.send && process.argv[1]?.endsWith('mine.mjs')) process.on('message', m => process.send(live(m), () => process.disconnect()));
else if (process.argv[2] === 'try') { const who = [null, ...Object.keys(WHAT)], S = Array.from({ length: WORLDS }, (_, i) => i + 1), r = await pool(fileURLToPath(import.meta.url), who.flatMap(off => S.map(seed => ({ seed, off })))); const more = [{ gain: 20 }, { gain: 10 }, { gain: 0 }, { debts: 3 }, { debts: 3, off: 'bragin' }, { debts: 3, off: 'berg' }], q = await pool(fileURLToPath(import.meta.url), more.flatMap(o => S.map(seed => ({ seed, off: null, ...o })))); fs.writeFileSync(here('mine-try.json'), JSON.stringify([...who.map((_, i) => r.slice(i * WORLDS, (i + 1) * WORLDS)), ...more.map((_, i) => q.slice(i * WORLDS, (i + 1) * WORLDS))]) + '\n'); console.log('mine-try.json'); }
if (!process.send && process.argv[1]?.endsWith('mine.mjs')) {
  const A = JSON.parse(fs.readFileSync(here('mine-try.json'), 'utf8')), ids = Object.keys(WHAT), off = id => A[1 + ids.indexOf(id)], more = i => A[1 + ids.length + i], /* more: gains of 20, 10 and 0; debts three times larger, the same without Bragin, without Berg */ mean = (a, k) => a.reduce((x, y) => x + y[k], 0) / a.length, w = new Mine(read(), { seed: 3 }).warm(30).begin().run(DAYS), end = w.steps.at(-1), all = folk.people, by = id => all.find(p => p.id === id)?.name || { gosha: 'Гоша Колесо', zane: 'Мадам Зейн' }[id], v = x => Array.isArray(x) ? x[0] : x;
  const rows = Object.entries(WHAT).map(([id, [t, k]], i) => { const a = A[0], b = A[i + 1], up = b.filter((x, j) => x[k] > a[j][k] + 1e-9).length, down = b.filter((x, j) => x[k] < a[j][k] - 1e-9).length, ma = mean(a, k), mb = mean(b, k), yes = Math.max(up, down) >= 9 && Math.abs(ma - mb) / Math.max(ma, mb) >= 0.05; return { id, t, k, ma, mb, up, down, yes, said: mean(a.map(x => ({ q: x.said[id] })), 'q') }; });
  const said = w.events.filter(e => e.t > 0 && (e.kind === 'решение' || (e.at === 'rudny' && ['поломка', 'захват', 'отбили'].includes(e.kind))));
  fs.writeFileSync(here('mine.md'), `# Двадцать человек «Рудного-7» в модели

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`mine.mjs\`, руками не править. Людей, нужды и решения придумала [сессия арта](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-samples-by-demand/docs/design/moon-by-demand/rudny-people.md), копия её файла: [mine.json](mine.json).
Здесь они живут внутри модели, вместе с [городом на 144 человека](rudny.md). Проверить модель может только те решения, что двигают руду, налёты и захват. Таких семь.

## Что двигают их решения

${WORLDS} миров по ${DAYS} суток, каждый раз убрано одно решение. Порог записан до прогона: сдвиг на 5 % и девять миров из двенадцати в одну сторону.

| Кто | Что делает | Как часто за 60 суток | Что меряли | Как есть | Без этого | Миров: больше, меньше | Видно |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows.map(r => `| ${by(r.id)} | ${r.t} | ${n(r.said, 1)} | ${M[r.k][0]} | ${n(r.ma, M[r.k][1])} | ${n(r.mb, M[r.k][1])} | ${r.up}, ${r.down} | ${r.yes ? 'да' : 'нет'} |`).join('\n')}

${rows.some(r => r.yes) ? `**Мир замечает:** ${rows.filter(r => r.yes).map(r => `${by(r.id)}, ${r.t}`).join('; ')}.` : '**Ни одно решение само по себе мир не замечает.** Рудник слишком велик, а захваты шумят сильнее людей. Зато на месте каждое видно сразу: подъём стоит, лавка закрыта, у замка чужие.'}

## Две догадки, которые стоило сдвинуть

**Навар «Ржавых» с кристалла.** Взято тридцать кредитов: столько же, сколько артели. Если меньше:

| Остаётся перекупщикам с кристалла | Налётов за 60 суток |
| --- | --- |
${[[30, A[0]], [20, more(0)], [10, more(1)], [0, more(2)]].map(([g, a]) => `| ${g} кр | ${n(mean(a, 'raids'))} |`).join('\n')}
| артель кристаллов не носит | ${n(mean(off('guy'), 'raids'))} |

${mean(more(2), 'raids') < mean(off('guy'), 'raids') * 0.9 ? 'Даже без навара налётов меньше.' : 'Без навара эффекта нет: спокойствие на дорогах покупает именно он.'} Сытые «Ржавые» остаются дома. Это правило модели, а не открытие: в ней банда выходит от пустой кассы, и любые
восемьсот кредитов в сутки сделали бы то же самое. Для игры следствие такое: **прижми артель, и на всей Луне станет больше налётов.** И рудник без неё захвачен ${n(mean(off('guy'), 'held'), 1)} суток из 60 вместо ${n(mean(A[0], 'held'), 1)}, дольше в ${off('guy').filter((x, j) => x.held > A[0][j].held + 1e-9).length} мирах из ${A[0].length}. Остальные страницы живут в мире без артели, в нём налётов около трёх с половиной в сутки, а не двух.

**Долги втрое больше.** С нынешними Брагин и Берг ни разу не дошли до своего решения. С тройными дошли, но порога не прошли ни тот, ни другой:

| Кто | Что меряли | Как есть | Без этого | Миров: больше, меньше |
| --- | --- | --- | --- | --- |
${[['bragin', 'ore', 4], ['berg', 'held', 5]].map(([id, k, i]) => { const a = more(3), b = more(i), up = b.filter((x, j) => x[k] > a[j][k] + 1e-9).length, down = b.filter((x, j) => x[k] < a[j][k] - 1e-9).length; return `| ${by(id)}, решал ${n(mean(a.map(x => ({ q: x.said[id] })), 'q'), 1)} раза | ${M[k][0]} | ${n(mean(a, k), M[k][1])} | ${n(mean(b, k), M[k][1])} | ${up}, ${down} |`; }).join('\n')}

## Все двадцать

| Кто | Работа | Что нужно | Долг | Когда решает | Что делает | Что от этого | Проверено моделью |
| --- | --- | --- | --- | --- | --- | --- | --- |
${all.map(p => `| ${p.name} | ${p.work} | ${p.need} | ${p.owes ? `${n(v(p.owes.cr))} кр, ${by(p.owes.to)}; ${end.debt[p.id] ? `к концу ${n(end.debt[p.id])}` : 'закрыт'}` : '–'} | ${p.when} | ${p.does} | ${p.moves} | ${WHAT[p.id] ? 'да' : 'внутри города'} |`).join('\n')}

Долги взяты из мира 3 через ${DAYS} суток.

## Мир 3: что решили и что случилось

| Сутки, час | Что |
| --- | --- |
${said.slice(0, 30).map(e => `| ${clock(e.t)} | ${e.text} |`).join('\n')}

## Что вернуть арту

- **Долги закрываются сами.** Зарплата 150–190 кр, жизнь 60: за три недели человек гасит почти любой из них. Чтобы долг держал, он должен быть больше месячного заработка, около 3 000 кр, или расти.
- **Кристаллы кормят и «Ржавых».** Двадцать семь штук в сутки это ${n(KM.crystals * KM.crystal_cr)} кр артели и столько же перекупщикам, почти половина их расходов. Артель платит за спокойствие на дороге, сама того не зная.
- **Лавка Марш** закроет артели долг, только если та перестанет носить кристаллы. Эту связь я задал сам, поэтому в таблице Марш нет.
`);
  console.log('mine.md', rows.map(r => `${r.id} ${r.k} ${n(r.ma, 1)} → ${n(r.mb, 1)} (${r.up}, ${r.down})${r.yes ? ' SEEN' : ''}`).join('; '));
}
