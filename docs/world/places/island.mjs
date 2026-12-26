// One island of «Архипелаг» down to people: six of them live in the same world. The way is that of ports.mjs. Run: node docs/world/places/island.mjs calm   then   island.mjs [seed]
// Written before the first run: a decision is seen when the measure moves by 5 % or by an hour; where the trouble is a matter of chance (raids), the mean of eight worlds is taken and six of eight must agree.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read } from '../model.mjs';
import { Folk, moved, n } from './folk.mjs';
import { pool } from '../jobs.mjs';
const here = f => new URL('./' + f, import.meta.url), T = 1000, DAYS = 45, folk = JSON.parse(fs.readFileSync(here('island.json'), 'utf8')), WAY = new Set(['kupol>arch', 'arch>kupol']);
export const withIsland = Base => class extends Base {
  constructor(raw, opt) { super(raw, opt); this.add(folk, { 6: 'foma', 7: 'ruta', 8: 'asya', 10: 'lev', 13: 'paul', 15: 'tikhon', 21: 'debts' }); }
  begin() { super.begin(); this.tanker = this.ships.find(v => v.f.id === 'tanker'); this.hits = []; this.stat = { ...this.stat, hits: 0, back: 0, waited: 0, struck: 0 }; return this; }
  raid(v, lane) {
    if (!this.steps || !WAY.has(`${lane.from}>${lane.to}`)) return super.raid(v, lane); const was = this.raids || 0, d = lane.danger;
    if (this.convoy) { lane.danger = d * this.K.convoy_risk; v.left += this.K.convoy_wait_h; this.stat.waited += this.K.convoy_wait_h; } super.raid(v, lane); lane.danger = d; if ((this.raids || 0) > was) { this.hits.push(this.t); this.hit = this.events.at(-1).id; this.stat.hits++; }
  }
  berthed(v, s) { const left = v.left; super.berthed(v, s); if (this.fast > this.t && v.f.id === 'tanker' && v.go === 'load') v.left = left + (v.left - left) * this.K.fast_pour; }
  asya(day) {
    const p = this.men.asya; this.hits = this.hits.filter(t => this.t - t < 72); if (this.off === 'asya') return;
    if (this.convoy && day >= p.till) { this.tell('asya', `отпускает лодки поодиночке: за трое суток ${this.hits.length} налётов`, this.convoy); this.convoy = null; p.rest = day + 3; }
    else if (!this.convoy && !(p.rest > day) && this.hits.length >= this.K.convoy_raids) { p.till = day + this.K.convoy_days; this.convoy = this.tell('asya', `собирает лодки в обоз с охраной на ${this.K.convoy_days} суток: за трое суток ${this.hits.length} налётов. Каждая ждёт остальных ${this.K.convoy_wait_h} часов`, this.hit); }
  }
  ruta(day) {
    const p = this.men.ruta, l = this.P.arch.lines.find(x => x.id === 'cut1'); if (this.off === 'ruta') return;
    const e = this.events.findLast(x => x.kind === 'поломка' && x.at === 'arch' && x.line === 'cut1' && x.t > 0); if (l.ok || !e || p.seen === e.id || this.t - e.t > 48) return; p.seen = e.id; l.mend += this.K.strike_days * 24; this.stat.struck += this.K.strike_days;
    this.tell('ruta', `не выводит смену к забою ещё ${this.K.strike_days} суток после ремонта: пока не поставят новый щит. Двести человек остаются в «Порту»`, e.id);
  }
  foma(day) {
    const p = this.men.foma, s = this.P.arch, left = s.stock.parts / s.needs.parts; if (this.off === 'foma') return;
    const set = k => { s.uses.parts = p.norm * k; for (const l of s.lines) l.hazard = k < 1 ? this.K.thin_hazard : 1; };
    if (!p.thin && left < this.K.thin_days) { p.norm = s.uses.parts; set(this.K.thin_k); p.thin = this.tell('foma', `режет выдачу деталей вдвое: на складе ${n(left, 1)} сут. В журнале пишет «плановое обслуживание перенесено»`, this.open.get('low:arch:parts') || this.open.get('closed:arch') || (x => x && this.t - x.t < 240 ? x.id : null)(this.ended.get('closed:arch'))); }
    else if (p.thin && left > this.K.thin_days * 1.5) { set(1); this.tell('foma', `снова выдаёт по норме: на складе ${n(left, 1)} сут`, p.thin); p.thin = null; }
  }
  paul(day) {
    const p = this.men.paul, v = this.tanker; if (v.held > this.t) return;
    if (p.debt && this.purse('paul') < p.debt.cr) { if (!p.skip) p.skip = this.tell('paul', `не ставит танкер на обслуживание: до срока за долю ${Math.max(0, p.debt.day - day)} сут, не хватает ${n(p.debt.cr - this.purse('paul'))} кр`); this.pay('перевозчики', 'paul', 120); if (this.dice() < this.K.tanker_risk_day) { v.held = this.t + 120; this.say('поломка', 'arch', 'Танкер Пауля Дрейка: насосы встали на пять суток', { cause: p.skip, people: this.P.gate.people, key: null }); } }
    else if (day % 15 === 0 && p.served !== day) { p.served = day; v.held = this.t + 24; if (p.skip) { this.tell('paul', 'ставит танкер на обслуживание на сутки: доля выкуплена', p.last); p.skip = null; } }
  }
  /** The parts taken from the boats come back to the same store, for money. */
  tikhon(day) {
    const p = this.men.tikhon, s = this.P.arch; if (this.off === 'tikhon' || p.wait > day) return; const kg = Math.min(this.loot.parts, s.cap.parts - s.stock.parts, 40 * T); if (kg < 15 * T) return;
    const sum = Math.round(kg / T * s.price.parts * 0.55), mine = Math.round(kg / T * s.price.parts * 0.1); this.loot.parts -= kg; s.stock.parts += kg; this.pay('arch', '«Ржавые»', sum); this.pay('arch', 'tikhon', mine); this.stat.back += kg; p.wait = day + 3; const f = this.flow['rust>arch:parts'] ??= { kg: 0, by: {} }; f.kg += kg; f.by.rust = (f.by.rust || 0) + kg;
    this.tell('tikhon', `выкупает у «Ржавых» ${n(kg / T)} т деталей за ${n(sum)} кр. Их сняли с лодок, которые шли сюда же`, this.hit);
  }
  lev(day) {
    const g = this.P.gate, left = g.stock.water / T / 715000; if (this.off === 'lev' || this.fast > this.t || left > 1.2 || this.P.arch.closed) return;
    this.fast = this.t + 96; this.tell('lev', `открывает все рукава сразу на четверо суток: у «Ворот» воды на ${n(left * 24)} ч. Уплотнения этого не любят`, this.why(g, 'water') || this.open.get('low:gate:water'));
  }
};
export class Island extends withIsland(Folk) {}
const hours = (w, f) => w.events.filter(f).reduce((a, e) => a + Math.max(0, (e.end ?? w.t) - Math.max(0, e.t)), 0), quiet = raw => { raw.rules.hazard_day[0] = 0; raw.rules.ship_break_day[0] = 0; raw.weather = []; return raw; }; // raids go on, nothing else breaks
const thirst = w => w.day.filter(d => d.stock.gate.water / T < 715000 * 0.5).length, water = w => (w.flow['arch>gate:water']?.kg || 0) / 1e9;
export const CALM = {
  asya: { what: 'обычные налёты, ничего не ломается', raids: true, m: { 'Налётов на линии пояса': w => w.stat.hits, 'Деталей дошло, т в сутки': w => (w.flow['kupol>arch:parts']?.kg || 0) / T / DAYS } },
  ruta: { what: 'авария у забоя связки 1', shocks: [{ day: 5, kind: 'break', at: 'arch', line: 'cut1', days: 1.5, name: 'проба' }], m: { 'Льда связки 1, тыс. т в сутки': w => w.P.arch.lines.find(l => l.id === 'cut1').sum / 1e6 / DAYS, 'Воды «Воротам», млн т': water } },
  foma: { what: 'линия «Купол» — пояс закрыта на восемь суток', shocks: [{ day: 5, kind: 'close', at: 'kupol', days: 8, name: 'проба' }], m: { 'Самый малый запас деталей, сут': w => Math.min(...w.day.map(d => d.stock.arch.parts)) / w.P.arch.needs.parts } },
  paul: { what: 'обычные сутки, долг к двадцатому дню', m: { 'Рейсов танкера 1': w => w.tanker.trips, 'Воды «Воротам», млн т': water } },
  tikhon: { what: 'обычные налёты, ничего не ломается', raids: true, m: { 'Налётов на линии пояса': w => w.stat.hits, 'Запас деталей острова в среднем, сут': w => w.day.reduce((a, d) => a + d.stock.arch.parts, 0) / DAYS / w.P.arch.needs.parts } },
  lev: { what: 'пояс закрыт на шесть суток', shocks: [{ day: 5, kind: 'close', at: 'arch', days: 6, name: 'проба' }], m: { 'Суток, когда у «Ворот» воды меньше чем на полдня': thirst, 'Рейсов гигантов за 45 суток': w => w.ships.filter(v => v.f.id === 'giant').reduce((a, v) => a + v.trips, 0) } },
};
export function calm(id, off, seed) { const c = CALM[id], raw = c.raids ? quiet(read()) : read(), w = new Island(raw, { seed, hazards: !!c.raids, shocks: c.shocks || [], off }).warm(30).begin().run(DAYS), L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close ' + id); return { m: Object.fromEntries(Object.entries(c.m).map(([t, f]) => [t, f(w)])), said: w.events.filter(e => e.kind === 'решение' && e.who === id).map(e => e.text) }; }
const clock = t => { const m = Math.round(t * 60), r = ((m % 1440) + 1440) % 1440; return { day: Math.floor(m / 1440) + 1, time: `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}` }; };
if (process.send && process.argv[1]?.endsWith('island.mjs')) process.on('message', m => process.send(calm(m.id, m.off, m.seed), () => process.disconnect()));
else if (process.argv[2] === 'calm') {
  const jobs = Object.entries(CALM).flatMap(([id, c]) => Array.from({ length: c.raids ? 8 : 6 }, (_, i) => i + 1).flatMap(seed => [{ id, off: null, seed }, { id, off: id, seed }])), r = await pool(fileURLToPath(import.meta.url), jobs), out = {}; jobs.forEach((j, i) => ((out[j.id] ??= { as: [], off: [] })[j.off ? 'off' : 'as'][j.seed - 1] = r[i]));
  fs.writeFileSync(here('island-calm.json'), JSON.stringify(out) + '\n'); for (const [id, x] of Object.entries(out)) for (const t of Object.keys(x.as[0].m)) console.log(id, t, x.as.map(y => y.m[t].toFixed(2)).join(' '), '→', x.off.map(y => y.m[t].toFixed(2)).join(' '), 'said', x.as[0].said.length);
} else if (process.argv[1]?.endsWith('island.mjs')) {
  const seed = +(process.argv[2] || 3), w = new Island(read(), { seed }).warm(30).begin().run(DAYS), L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close'); const C = JSON.parse(fs.readFileSync(here('island-calm.json'), 'utf8')), mean = a => a.reduce((x, y) => x + y, 0) / a.length, first = id => w.F.people.find(p => p.id === id), end = w.steps.at(-1);
  const rows = Object.entries(CALM).flatMap(([id, c]) => Object.keys(c.m).map(t => { const a = C[id].as.map(x => x.m[t]), b = C[id].off.map(x => x.m[t]), ma = mean(a), mb = mean(b), same = Math.max(a.filter((x, i) => x > b[i]).length, a.filter((x, i) => x < b[i]).length) >= (a.length === 8 ? 6 : 5), d = Math.max(Math.abs(ma), Math.abs(mb)) < 100 ? 1 : 0; return { id, t, a: n(ma, d), b: n(mb, d), what: c.what, yes: same && moved(ma, mb, false) }; })), ev = w.events.filter(e => e.t > 0), said = ev.filter(e => e.kind === 'решение' || (e.cause && w.events[e.cause - 1]?.kind === 'решение')), why = e => e.cause ? `«${w.events[e.cause - 1].text.slice(0, 100)}${w.events[e.cause - 1].text.length > 100 ? '…' : ''}»` : 'своё', raids = ev.filter(e => e.kind === 'налёт'), belt = raids.filter(e => e.at === 'arch' || /Архипелаг/.test(e.text));
  fs.writeFileSync(here('island.md'), `# Один остров «Архипелага» до людей: «Порт»

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`island.mjs\` из [island.json](island.json), руками не править. Место взято со [схем «Архипелага»](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-station-structure/docs/design/main-station/schemes-moon.md):
«Порт» первой связки, 3 500 жителей, четыре шлюза, пять этажей на одной башне сквозь скалу. Люди живут внутри модели так же, как в [портах](ports.md).

## О чём живёт остров

**О деталях, которые не доехали.** За ${DAYS} суток мира ${seed} на всех дорогах мира ${raids.length} налётов, из них ${belt.length} на линии «Купол» — пояс, и берут почти одни детали: карьер ест их по ${n(w.P.arch.needs.parts / T)} т в сутки. Вода отсюда уходит без помех, а то, чем её добывают,
доходит с потерями.

| Кто | Работа и место | Что нужно | Долг | Кошелёк, кр |
| --- | --- | --- | --- | --- |
${w.F.people.map(p => `| ${p.name} | ${p.work}; ${p.place} | ${p.need} | ${p.owes ? `${n(p.owes.cr)} кр, ${first(p.owes.to).name}: ${p.owes.why || 'первый взнос за долю'}${end.debt[p.id] ? `; к концу ${n(end.debt[p.id])}` : '; отдан'}` : '–'} | ${n(p.purse_cr)} → ${n(end.purse[p.id])} |`).join('\n')}

## Что меняют их решения

Порог записан до прогона: сдвиг на 5 %. Налёты это случай, там восемь миров, и шесть должны сдвинуться в одну сторону; в остальных шесть миров и пять в одну сторону. Во сколько раз обоз снижает риск, задано догадкой: впятеро.

| Кто | Беда | Что меряли | Как решает | Без этого | Видно |
| --- | --- | --- | --- | --- | --- |
${rows.map(r => `| ${first(r.id).name} | ${r.what} | ${r.t} | ${r.a} | ${r.b} | ${r.yes ? 'да' : 'нет'} |`).join('\n')}

## Мир ${seed}: кто что решил и из-за чего

| Сутки, час | Что | Из-за чего |
| --- | --- | --- |
${said.slice(0, 34).map(e => `| ${clock(e.t).day}, ${clock(e.t).time} | ${e.text} | ${why(e)} |`).join('\n')}

## Что отсюда взять игре

- **Место встречи: грузовой этаж.** Здесь Тихон продаёт детали, которые сняли с лодки, пришедшей к этому же шлюзу. Номер партии на ящике совпадает с накладной у Фомы: кто прочтёт обе, тот всё понял.
- **Обоз.** Когда Ася собирает лодки, шлюзы пустеют на шесть часов, а потом приходят все сразу. Это видно без единого слова.
- **Бригада Руты.** После аварии двести человек не идут к забою и сидят в «Порту»: полный бар днём это и есть новость.

**Обоз спасает лодки, а не детали.** Налётов на треть меньше во всех восьми мирах, а деталей доходит чуть меньше: лодки теряют время, пока ждут друг друга. Асе важен брат, а Фоме полка, и оба правы.

Долги, нужды и пороги это догадки. С портами и [аванпостом](../outpost.md) эти люди в одном прогоне пока не живут.
`); console.log(`island.md: ${said.length} events, belt raids ${belt.length} of ${raids.length}`);
}
