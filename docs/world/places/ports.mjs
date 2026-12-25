// The two ports down to people: twelve of them live in the same world, each with a purse, a need and a debt or a promise. What they decide moves ships, lines and berths
// and goes into the chronicle with its reason. No stories. Run: node docs/world/places/ports.mjs [seed]   and   ports.mjs compare   (24 worlds, one reason taken away at a time)
// Written before the first run: a decision "is seen" when, without its reason, the measure moves the same way in 18 of 24 worlds or more (chance gives that once in forty).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read } from '../model.mjs';
import { Folk, moved, n } from './folk.mjs';
import { pool } from '../jobs.mjs';
const here = f => new URL('./' + f, import.meta.url), T = 1000, DAYS = 45, WORLDS = 24;
export const OFF = { tamara: 'Тамара льёт всем по очереди', gordey: 'Гордей никому не должен', maya: 'Майя не открывает шестнадцатое место', stepan: 'Степан никому не должен', yusuf: 'Юсуф не покупает краденое', vera: 'Вера показывает весь запас', rustam: 'Рустам чинит ворота сразу', yegor: 'Егор никому не должен', zoya: 'Зоя не сбавляет огонь' };

export const withPorts = Base => class extends Base {
  constructor(raw, opt) { super(raw, opt); this.add(folk, { 2: 'stepan', 8: 'portsMorning', 14: 'stepan', 20: 'stepan', 3: 'vera', 4: 'tamara', 5: 'rustam', 6: 'gordey', 7: 'yegor', 9: 'zoya', 11: 'polina', 12: 'yusuf', 16: 'nina', 21: 'debts' }); }
  begin() { super.begin(); this.barge = this.ships.find(v => v.f.id === 'barge'); this.coaster = this.ships.find(v => v.f.id === 'coaster'); this.tugFree = 0; this.stat = { ...this.stat, dry: 0, held: 0, stolen: 0, tugs: 0 }; return this; }
  portsMorning(day) { this.maya(day); this.stepan(day); }
  say(kind, at, text, o = {}) { const M = this.men; if (M && this.steps && kind === 'поломка' && at === 'gate' && o.data?.line === 'sort' && M.gordey.push && text.includes('гнали')) o.cause = M.gordey.push; const id = super.say(kind, at, text, o); if (M && this.steps && kind === 'поломка' && at === 'gate' && o.data?.line === 'sort') this.sortBroke = id; return id; }
  /** Tamara keeps the last water for the small ships: the giants wait. */
  tank(v, s) { if (this.keep && s.id === 'gate' && v.f.id === 'giant') { const hide = Math.min(s.stock.water, this.K.small_keep_t * T); s.stock.water -= hide; super.tank(v, s); s.stock.water += hide; } else super.tank(v, s); if (s.id === 'gate' && v.thirst > 0 && v.f.id !== 'giant' && this.stat) this.stat.dry += this.h; }

  // ----- the port of «Ворота» -----
  tamara() {
    const g = this.P.gate, left = g.stock.water / T, day = 715000; if (this.off === 'tamara') return;
    if (!this.keep && left < day * 0.8) this.keep = this.tell('tamara', `придерживает последние ${n(this.K.small_keep_t / 1000)} тысяч т воды для челноков и фидеров. Гиганты ждут танкера`, this.why(g, 'water') || this.open.get('low:gate:water'));
    else if (this.keep && left > day * 1.5) { this.tell('tamara', `снова льёт всем по очереди: в шарах ${n(left / day, 1)} суток запаса`, this.keep); this.keep = null; }
  }
  gordey(day) {
    const p = this.men.gordey, l = this.P.gate.lines.find(x => x.id === 'sort'), lack = p.debt ? p.debt.cr - this.purse('gordey') : 0;
    if (this.sortBroke) { if (p.push) { p.careful = day + this.K.careful_days; p.push = null; l.hold = null; this.tell('gordey', `снимает сортировку с форсажа на ${this.K.careful_days} суток: премию за сутки не дали`, this.sortBroke); } this.sortBroke = null; }
    if (!p.push && !(p.careful > day) && lack > 0 && p.debt.day - day < 14) { l.hold = 1.2; p.push = this.tell('gordey', `гонит сортировку до 120 %: до срока долга ${p.debt.day - day} сут, не хватает ${n(lack)} кр`, p.last); }
    if (p.push && l.run > 1.05 && l.ok) this.pay('gate', 'gordey', this.K.bonus_cr);
    if (p.push && !p.debt) { p.push = null; l.hold = null; this.tell('gordey', 'возвращает сортировку к норме: долг закрыт', p.last); }
  }
  maya(day) {
    const p = this.men.maya, g = this.P.gate, q = g.queue.giant?.length || 0; if (this.off === 'maya') return;
    if (p.extra && day >= p.extra) { p.extra = null; g.berths.giant = 14; p.mend = day + 2; this.tell('maya', 'закрывает одно место гигантов на двое суток: мойку и ремонт обоймы отложили, теперь ждать нельзя', p.last); }
    else if (p.mend && day >= p.mend) { p.mend = null; g.berths.giant = 15; p.rest = day + 6; }
    else if (!p.extra && !p.mend && !(p.rest > day) && q >= 2) { g.berths.giant = 16; p.extra = day + 3; this.tell('maya', `ставит гигант на шестнадцатое место, где моют и чинят: в очереди ${q}. Ремонт обоймы отложен на трое суток`, this.open.get('queue:gate:giant') || this.open.get('closed:gate')); }
  }
  /** One tug crew: of the ships that stopped on their way to the station or from it only one is helped at a time. */
  stepan(day) {
    if (this.tugFree > this.t) return; const p = this.men.stepan, list = this.ships.filter(v => v.stalled && v.cargo && !v.towed && v.left > 6 && v.f.berth !== 'truck' && (v.cargo.to === 'gate' || v.cargo.from === 'gate')); for (const v of this.ships) if (!v.stalled) v.towed = false; if (!list.length) return;
    const load = v => v.cargo.items.reduce((a, b) => a.kg > b.kg ? a : b).g, giant = list.find(v => v.f.id === 'giant'), vital = list.find(v => this.goods[load(v)].vital), debt = p.debt && this.purse('stepan') < p.debt.cr, v = debt && giant ? giant : vital || list[0], other = list.find(x => x !== v);
    v.left *= this.K.tug_help; v.towed = true; this.tugFree = this.t + 24; this.stat.tugs++; const nm = x => `«${x.name}» (${this.goods[load(x)].name}, ${n(x.cargo.kg / T)} т)`;
    if (debt && v === giant) { this.pay('перевозчики', 'stepan', this.K.tug_fee_cr); this.tell('stepan', `ведёт буксир к ${nm(v)}: капитан платит ${n(this.K.tug_fee_cr)} кр${vital && vital !== v ? `. ${nm(vital)} ждёт` : ''}`, this.open.get(v.stalled)); }
    else if (other) this.tell('stepan', `ведёт буксир к ${nm(v)}, а ${nm(other)} ждёт: буксир один`, this.open.get(v.stalled)); else this.say('буксир', 'gate', `Буксир ведёт «${v.name}»`, { cause: this.open.get(v.stalled) });
  }
  yusuf(day) {
    const p = this.men.yusuf, g = this.P.gate, cover = g.stock.alloy / g.needs.alloy, stop = this.open.get('stop:gate:yard'), e = stop && this.events[stop - 1];
    if (stop && e.good === 'alloy' && p.fined !== stop) { p.fined = stop; const f = Math.min(1500, this.purse('yusuf')); this.pay('yusuf', 'gate', f); this.tell('yusuf', `платит ${n(f)} кр за остановку стапеля: сплава нет`, stop); }
    if (cover > 1.2 || p.wait > day) return; const loot = this.loot.alloy, room = g.cap.alloy - g.stock.alloy, kg = Math.min(loot, room);
    if (this.off !== 'yusuf' && kg > 3 * T) { const sum = kg / T * g.price.alloy * 0.7; this.loot.alloy -= kg; g.stock.alloy += kg; this.pay('gate', '«Ржавые»', sum); this.stat.stolen += kg; p.wait = day + 3; const f = this.flow['rust>gate:alloy'] ??= { kg: 0, by: {} }; f.kg += kg; f.by.rust = (f.by.rust || 0) + kg; this.tell('yusuf', `берёт ${n(kg / T, 1)} т сплава у скупщика «Купола» за семь десятых цены и не спрашивает откуда: запаса на ${n(cover * 24)} ч`, this.why(g, 'alloy') || this.open.get('low:gate:alloy')); }
    else { g.price.alloy = Math.max(g.price.alloy, this.goods.alloy.base * 2.2); p.wait = day + 3; this.tell('yusuf', `поднимает цену сплава вдвое, чтобы лодки пошли к «Воротам» раньше: запаса на ${n(cover * 24)} ч`, this.why(g, 'alloy') || this.open.get('low:gate:alloy')); }
  }
  /** Boxes without papers of Shah ride with the honest load of a feeder. Nina finds them or does not look. */
  nina(day) {
    const p = this.men.nina, v = this.ships.find(x => x.f.id === 'feeder' && x.st === 'full' && x.cargo?.from === 'city' && x.cargo.to === 'gate' && !x.seen); if (!v || p.wait > day) return; v.seen = true; p.wait = day + 3;
    const sum = 6 * this.goods.parts.base; if (p.debt) { p.debt.cr = Math.max(0, p.debt.cr - 200); this.pay('внешний рынок', 'shah', sum); if (!p.debt.cr) p.debt = null; this.tell('nina', `пропускает 6 т деталей без бумаг на «${v.name}»: Шах списал ей 200 кр, осталось ${n(p.debt?.cr || 0)}`, p.last); }
    else if (this.dice() < 0.5) { v.left += 14; this.stat.held++; const f = Math.min(1000, this.purse('shah')); this.pay('shah', 'казна', f); this.tell('nina', `держит «${v.name}» 14 часов: нашла 6 т деталей без бумаг. Шах платит штраф ${n(f)} кр`, p.last); } else this.pay('внешний рынок', 'shah', sum);
  }
  // ----- the port of the city -----
  /** Vera reports less food than there is: the feeders bring more here and less to the station. */
  vera(day) {
    const p = this.men.vera, c = this.P.city, g = this.P.gate, one = Math.round(c.needs.food * this.K.hidden_food_days); if (this.off === 'vera') return;
    if (!p.hides && !(p.wait > day) && c.stock.food / c.needs.food < 5) { p.hides = this.tell('vera', `не показывает в отчёте ${n(one / T)} т еды: «на чёрный день для домов за стеной»`, this.open.get('low:city:food')); c.coming.food -= one; }
    else if (p.hides && g.stock.food / g.needs.food < 2.2) { c.coming.food += one; this.tell('vera', `признаётся в спрятанной еде, ${n(one / T)} т: у «Ворот» её осталось на ${n(g.stock.food / g.needs.food, 1)} сут, и фидеры разворачивают туда`, this.open.get('low:gate:food') || p.hides); p.hides = null; p.wait = day + 12; }
  }
  rustam(day) {
    const p = this.men.rustam, c = this.P.city; if (p.done && !p.shut) return;
    if (p.shut) { if (day >= p.shut) { c.berths.feeder = 6; p.shut = null; p.done = true; this.say('ворота открыты', 'city', '«Каскад»: ворота снова в работе', { cause: p.last }); } return; }
    if (this.off === 'rustam') { if (day >= 3) { c.berths.feeder = 4; p.shut = day + 2; p.last = this.tell('rustam', 'закрывает двое ворот на двое суток: створку чинят сразу'); } return; }
    if (day >= 3 && !p.late) p.late = this.tell('rustam', `откладывает ремонт створки: до премии за месяц без закрытых ворот ${30 - day} сут`);
    if (p.late && this.dice() < this.K.gate_risk_day) { c.berths.feeder = 3; p.shut = day + 6; p.last = this.say('поломка', 'city', '«Каскад»: створку заклинило, трое ворот стоят шесть суток', { cause: p.late, people: this.P.city.people }); }
    else if (day >= 30) { this.pay('city', 'rustam', this.K.gate_bonus_cr); c.berths.feeder = 4; p.shut = day + 2; p.last = this.tell('rustam', `получает премию ${n(this.K.gate_bonus_cr)} кр и в тот же день закрывает двое ворот на ремонт`, p.late); }
  }
  yegor(day) {
    const p = this.men.yegor, v = this.barge; if (v.held > this.t) return;
    if (p.debt && this.purse('yegor') < p.debt.cr) { if (!p.skip) p.skip = this.tell('yegor', `не ставит баржу на обслуживание: сутки простоя это ${n(p.wage_cr)} кр, а до срока долга ${Math.max(0, p.debt.day - day)} сут`); if (this.dice() < this.K.barge_risk_day) { v.held = this.t + 96; p.broke = this.say('поломка', 'city', `Баржа Егора Тихого: дизель встал на четверо суток`, { cause: p.skip }); const cost = Math.min(800, this.purse('yegor')); this.pay('yegor', 'city', cost); } }
    else if (day % 10 === 0 && p.served !== day) { p.served = day; v.held = this.t + 24; this.pay('yegor', 'city', Math.min(this.purse('yegor'), p.wage_cr)); /* a day without a trip is a day without pay */ if (p.skip) { this.tell('yegor', 'ставит баржу на обслуживание на сутки: долга больше нет', p.last); p.skip = null; } }
  }
  zoya() {
    const p = this.men.zoya, c = this.P.city, l = c.lines.find(x => x.id === 'smelt'), left = c.stock.ore / c.needs.ore; if (this.off === 'zoya') return;
    if (!p.low && left < 1) { l.hold = 0.6; p.low = this.tell('zoya', `сбавляет огонь до 60 %: руды на ${n(left * 24)} ч, а остывшую печь греть трое суток`, this.why(c, 'ore') || this.open.get('low:city:ore')); } else if (p.low && left > 2) { l.hold = null; this.tell('zoya', 'возвращает печи к норме: баржи пошли', p.low); p.low = null; }
  }
  polina(day) {
    const p = this.men.polina, v = this.coaster; if (p.fixed || p.wait > day || v.held > this.t) return; const need = 3000 - this.purse('polina');
    if (need <= 0) { this.pay('polina', 'city', 3000); v.held = this.t + 72; p.fixed = true; this.tell('polina', 'ставит каботажник в свой ремонт на трое суток: деньги собраны, судно не спишут', p.last); return; }
    p.wait = day + 6; this.pay('shah', 'polina', Math.min(500, this.purse('shah'))); const id = this.tell('polina', `везёт ящики Шаха в «Слепую» с выключенным позывным за 500 кр: до ремонта не хватает ${n(Math.max(0, need - 500))} кр`, p.last);
    if (this.dice() < this.K.patrol) { v.held = this.t + 72; const f = Math.min(700, this.purse('polina')); this.pay('polina', 'казна', f); this.say('задержан', 'city', `Каботажник Полины Рей остановил патруль: трое суток у причала и ${n(f)} кр штрафа`, { cause: id }); }
  }
};
export class Ports extends withPorts(Folk) {}
const folk = JSON.parse(fs.readFileSync(here('ports.json'), 'utf8')), clock = t => { const m = Math.round(t * 60), r = ((m % 1440) + 1440) % 1440; return { day: Math.floor(m / 1440) + 1, time: `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}` }; };
export function live(seed, off = null, days = DAYS) { return new Ports(read(), { seed, off }).warm(30).begin().run(days); }
/** The second trial: a calm world and one trouble that calls for the decision. Written before the first run: it is seen when the measure moves by 5 % or by an hour. */
const two = w => { const g = w.ships.find(v => v.f.id === 'giant' && v.st === 'full' && v.cargo.to === 'gate'), f = w.ships.find(v => v.f.id === 'feeder' && v.st === 'full' && v.cargo.to === 'gate' && v.cargo.items[0]?.g === 'food'); if (!g || !f) return false; w.pair = { g, f, t: w.t }; for (const v of [g, f]) { v.left += 30; v.stalled = 'late:gate:' + v.cargo.items[0].g; w.say('сломан в пути', 'gate', `«${v.name}» встал на 30 ч`, { key: v.stalled }); } return true; };
const late = (w, v) => { const e = w.events.find(x => x.kind === 'дошёл' && x.t > w.pair.t && x.text.includes(`«${v.name}»`)); return e ? e.t - w.pair.t : null; };
export const CALM = {
  tamara: { what: 'пояс закрыт на шесть суток', shocks: [{ day: 5, kind: 'close', at: 'arch', days: 6, name: 'проба' }], m: { 'Часов малые суда ждали воду': w => w.stat.dry, 'Рейсов гигантов за 45 суток': w => of(w, 'giant').reduce((a, v) => a + v.trips, 0) } },
  gordey: { what: 'обычные сутки, долг к шестнадцатому дню', shocks: [], m: { 'Кассет отсортировано за 45 суток, тыс. т': w => w.P.gate.lines.find(l => l.id === 'sort').sum / 1e6, 'Суток сортировка шла сверх нормы': w => w.over || 0 } },
  maya: { what: 'дорога к «Воротам» закрыта на сутки', shocks: [{ day: 5, kind: 'close', at: 'gate', days: 1, name: 'проба' }], m: { 'Гигант ждёт места, ч': w => wait(w, 'giant') } },
  stepan: { what: 'гигант и фидер с едой встали в один час', shocks: [], hook: two, m: { 'Фидер с едой опоздал, ч': w => late(w, w.pair.f), 'Гигант опоздал, ч': w => late(w, w.pair.g) } },
  yusuf: { what: 'печь титана на Луне стоит двадцать суток, у «Ржавых» 60 т краденого сплава', shocks: [{ day: 1, kind: 'break', at: 'gorn', line: 'ti', days: 20, name: 'проба' }], hook: w => { w.loot.alloy += 60 * T; w.led.imported.alloy += 60 * T; return true; }, m: { 'Часов стапели стояли без сплава': w => w.events.filter(e => e.kind === 'линия встала' && e.at === 'gate' && e.good === 'alloy').reduce((a, e) => a + (e.end ?? w.t) - e.t, 0) } },
  vera: { what: 'северные поля стоят двенадцать суток', shocks: [{ day: 5, kind: 'break', at: 'land', line: 'north', days: 12, name: 'проба' }], m: { 'Самый малый запас еды города, сут': w => Math.min(...w.day.map(d => d.stock.city.food)) / w.P.city.needs.food, 'Самый малый запас еды «Ворот», сут': w => Math.min(...w.day.map(d => d.stock.gate.food)) / w.P.gate.needs.food } },
  rustam: { what: 'обычные сутки, створку пора чинить', shocks: [], m: { 'Фидер ждёт ворот города, ч': w => w.atCity ? w.atCity[0] / Math.max(1, w.atCity[1]) : 0 } },
  yegor: { what: 'обычные сутки, долг к восемнадцатому дню', shocks: [], m: { 'Рейсов баржи Егора': w => w.barge.trips, 'Руды в город, тыс. т': w => (w.flow['quarry>city:ore']?.kg || 0) / 1e6 } },
  zoya: { what: 'рудник города стоит пять суток', shocks: [{ day: 5, kind: 'close', at: 'quarry', days: 5, name: 'проба' }], m: { 'Часов печи стояли совсем': w => w.cold || 0 } },
};
export function calm(id, off, seed = 1) { const c = CALM[id], w = new Ports(read(), { seed, hazards: false, shocks: c.shocks, off }).warm(30).begin(); w.over = 0; w.cold = 0; w.atCity = [0, 0]; const done = { hook: !c.hook }, sort = w.P.gate.lines.find(l => l.id === 'sort'), smelt = w.P.city.lines.find(l => l.id === 'smelt');
  for (let i = 0; i < DAYS * 24 / w.h; i++) { if (!done.hook && w.t >= 24 * 5) done.hook = c.hook(w); w.step(); if (sort.run > 1.05) w.over += w.h / 24; if (smelt.did < 0.02) w.cold += w.h; for (const v of w.P.city.queue.feeder || []) w.atCity[0] += w.h; } w.atCity[1] = Object.entries(w.trips).filter(([k]) => k.startsWith('feeder:') && k.endsWith('>city')).reduce((a, x) => a + x[1], 0);
  const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close ' + id); return { m: Object.fromEntries(Object.entries(c.m).map(([t, f]) => [t, f(w)])), said: w.events.filter(e => e.kind === 'решение' && e.who === id).map(e => e.text) }; }
const of = (w, f) => w.ships.filter(v => v.f.id === f), hours = (w, at, good, kind = 'нехватка') => w.events.filter(e => e.kind === kind && e.at === at && e.good === good).reduce((a, e) => a + Math.max(0, (e.end ?? w.t) - Math.max(0, e.t)), 0), wait = (w, f) => of(w, f).reduce((a, v) => a + (v.wait || 0), 0) / Math.max(1, of(w, f).reduce((a, v) => a + v.trips, 0));
/** The measures, each with the good direction left open: only the sign of the change is counted. */
const M = { giantWait: ['Гигант ждёт места, ч', 1], giants: ['Рейсов гигантов', 0], smallDry: ['Часов малые суда ждали воду', 0], sortBreaks: ['Поломок сортировки', 1], alloyShort: ['Часов без запаса сплава у верфи', 0], gateFood: ['Самый малый запас еды «Ворот», сут', 2], cityFood: ['Самый малый запас еды города, сут', 2], feederWait: ['Фидер ждёт ворот, ч', 2], ore: ['Руды в город, тыс. т', 0], smelt: ['Металла города, тыс. т', 1], raids: ['Налётов на Луне', 0] };
const count = w => { const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close'); const min = (p, g) => Math.min(...w.day.map(d => d.stock[p][g])) / w.P[p].needs[g];
  return { giantWait: wait(w, 'giant'), giants: of(w, 'giant').reduce((a, v) => a + v.trips, 0), smallDry: w.stat.dry, sortBreaks: w.events.filter(e => e.t > 0 && e.kind === 'поломка' && e.at === 'gate' && e.line === 'sort').length, alloyShort: hours(w, 'gate', 'alloy'), gateFood: min('gate', 'food'), cityFood: min('city', 'food'), feederWait: wait(w, 'feeder'), ore: (w.flow['quarry>city:ore']?.kg || 0) / 1e6, smelt: w.P.city.lines.find(l => l.id === 'smelt').sum / 1e6, raids: w.events.filter(e => e.t > 0 && e.kind === 'налёт').length, decisions: Object.fromEntries(Object.keys(w.men).map(k => [k, w.events.filter(e => e.kind === 'решение' && e.who === k).length])) }; };
if (process.send && process.argv[1]?.endsWith('ports.mjs')) process.on('message', m => process.send(m.calm ? calm(m.calm, m.off, m.seed) : m.seeds.map(s => count(live(s, m.off))), () => process.disconnect()));
else if (process.argv[2] === 'calm') { const ids = Object.keys(CALM), six = [1, 2, 3, 4, 5, 6], r = await pool(fileURLToPath(import.meta.url), ids.flatMap(id => [null, id].flatMap(off => six.map(seed => ({ calm: id, off, seed }))))), out = Object.fromEntries(ids.map((id, i) => [id, { as: r.slice(12 * i, 12 * i + 6), off: r.slice(12 * i + 6, 12 * i + 12) }])); fs.writeFileSync(here('ports-calm.json'), JSON.stringify(out, null, 1) + '\n'); for (const id of ids) for (const t of Object.keys(CALM[id].m)) console.log(id, t, out[id].as.map(x => x.m[t].toFixed(1)).join(' '), '→', out[id].off.map(x => x.m[t].toFixed(1)).join(' ')); }
else if (process.argv[2] === 'compare') {
  const who = [null, ...Object.keys(OFF)], parts = Array.from({ length: 4 }, (_, k) => Array.from({ length: WORLDS / 4 }, (_, i) => k * WORLDS / 4 + i + 1)), got = await pool(fileURLToPath(import.meta.url), who.flatMap(off => parts.map(seeds => ({ seeds, off })))), all = who.map((_, i) => got.slice(i * 4, i * 4 + 4).flat());
  fs.writeFileSync(here('ports-compare.json'), `[\n${all.map(r => '[' + r.map(x => JSON.stringify(x)).join(',\n') + ']').join(',\n')}\n]\n`); console.log('ports-compare.json');
}
export { M, clock, folk, n, count, WORLDS, DAYS };
if (!process.send && process.argv[1]?.endsWith('ports.mjs') && !['compare', 'calm'].includes(process.argv[2])) {
  const seed = +(process.argv[2] || 3), w = live(seed), L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
  const quiet = JSON.parse(fs.readFileSync(here('ports-calm.json'), 'utf8')), all = JSON.parse(fs.readFileSync(here('ports-compare.json'), 'utf8')), keys = Object.keys(OFF), mean = a => a.reduce((x, y) => x + y, 0) / a.length, base = all[0], ev = w.events.filter(e => e.t > 0), d0 = w.steps.at(-1), first = id => w.F.people.find(p => p.id === id);
  // a reason is seen when its removal moves a measure the same way in 18 of 24 worlds
  const seen = []; for (const [i, off] of keys.entries()) for (const [k, [t, d]] of Object.entries(M)) { const a = base.map(x => x[k]), b = all[i + 1].map(x => x[k]), up = a.filter((x, j) => b[j] > x + 1e-9).length, down = a.filter((x, j) => b[j] < x - 1e-9).length; if (Math.max(up, down) >= WORLDS * 0.75) seen.push({ off, t, d, a: mean(a), b: mean(b), up, down }); }
  const debt = id => { const o = first(id).owes, now = d0.debt[id]; return o ? `${n(o.cr)} кр, ${first(o.to).name}: ${o.why || ''}`.replace(/: $/, '') + (now ? `; к концу ${n(now)}` : '; отдан') : '–'; };
  const row = p => `| ${p.name} | ${p.work}; ${p.place} | ${p.need} | ${debt(p.id)} | ${n(p.purse_cr)} → ${n(d0.purse[p.id])} | ${n(mean(base.map(x => x.decisions[p.id])), 1)} |`, H = '| Кто | Работа и место | Что нужно | Долг | Кошелёк, кр | Решений за 45 суток |\n| --- | --- | --- | --- | --- | --- |', none = keys.filter(k => !seen.some(s => s.off === k));
  const said = ev.filter(e => e.kind === 'решение' || e.kind === 'задержан' || (e.cause && w.events[e.cause - 1]?.kind === 'решение' && e.kind !== 'решение')), cause = e => e.cause ? `«${w.events[e.cause - 1].text.slice(0, 110)}${w.events[e.cause - 1].text.length > 110 ? '…' : ''}», ${w.events[e.cause - 1].t <= 0 ? 'ещё до начала' : `сутки ${clock(w.events[e.cause - 1].t).day}`}` : 'своё';
  fs.writeFileSync(here('ports-people.json'), `[\n${ev.map(e => JSON.stringify(e)).join(',\n')}\n]\n`);
  fs.writeFileSync(here('ports.md'), `# Два порта до людей: «Ворота» и город

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`ports.mjs\` из [ports.json](ports.json), руками не править. Способ тот же, что у [аванпоста](../outpost.md): люди живут внутри модели, решают
каждый в свой час, и решение двигает суда, ворота и линии. Сценария нет. Деньги людей входят в общий счёт и сходятся. Имена рабочие, нужды и долги догадка.

## Порт «Ворот»

${H}
${w.F.people.filter(p => p.at === 'gate').map(row).join('\n')}

## Порт города

${H}
${w.F.people.filter(p => p.at === 'city').map(row).join('\n')}

Кошелёк и долг взяты из мира ${seed}, число решений среднее по ${WORLDS} мирам.

**Чем два порта связаны.** Четверо из двенадцати так или иначе держатся на Аркадии Шахе: сортировка станции, досмотр её фидеров, баржа с рудой и каботажник города. Его ящики без бумаг
идут из города на «Ворота» в честных фидерах и в «Слепую» на судне без позывного.

## Что меняют их решения

Одни и те же ${WORLDS} мира по ${DAYS} суток, каждый раз убрана одна причина. Порог записан до прогона: влияние видно, если показатель сдвинулся в одну сторону не меньше чем в 18 мирах из 24.

| Если убрать | Что сдвинулось | Как есть | Без этого | Миров: больше, меньше |
| --- | --- | --- | --- | --- |
${seen.map(s => `| ${OFF[s.off]} | ${s.t} | ${n(s.a, s.d)} | ${n(s.b, s.d)} | ${s.up}, ${s.down} |`).join('\n') || '| – | ничего | – | – | – |'}

Сравнений здесь ${keys.length * Object.keys(M).length}, а порог случайно проходит одно из сорока. Поэтому ${seen.length ? 'строка-две в таблице это совпадение, если между человеком и показателем нет дороги: сортировка станции, например, с рудой города не связана никак' : 'и пустая таблица ничего не доказывает'}.

${none.length ? `**Влияния не видно:** ${none.map(k => OFF[k]).join('; ')}. Но ничья тоже считалась против, а решения часто просто не было: Юсуф краденого не купил ни разу, Тамаре пришлось придержать воду не в каждом мире. Где пришлось, малые суда без неё ждали воду дольше: ${all[1].filter((x, i) => x.smallDry > base[i].smallDry + 1e-9).length} миров хуже, ${all[1].filter((x, i) => x.smallDry < base[i].smallDry - 1e-9).length} лучше.

**Нину, Полину и Шаха я не проверял:** их решения двигают деньги и одно судно, в общих числах им взяться неоткуда. Шах сам ничего не решает, он даёт в долг.` : '**Каждая из причин видна миру.**'}

Обычные числа без вмешательства: ${Object.entries(M).map(([k, [t, d]]) => `${t[0].toLowerCase() + t.slice(1)} ${n(mean(base.map(x => x[k])), d)}`).join('; ')}.

## Тот же вопрос спокойному миру

В случайных мирах слишком много своего шума: порт делает восемьсот рейсов гигантов за полтора месяца. Поэтому второй опыт: спокойный мир и одна беда, которая зовёт решать.
Порог тоже записан до прогона: сдвиг на 5 % или на час. После проверки добавлено второе условие: шесть зёрен, и пять из шести в одну сторону.

| Кто | Беда | Что меряли | Как решает | Без этого | Видно |
| --- | --- | --- | --- | --- | --- |
${Object.entries(CALM).flatMap(([id, c]) => Object.keys(c.m).map(t => { const xs = quiet[id].as.map(x => x.m[t]), ys = quiet[id].off.map(x => x.m[t]), a = mean(xs), b = mean(ys), agree = Math.max(xs.filter((x, i) => x > ys[i]).length, xs.filter((x, i) => x < ys[i]).length) >= 5, d = Math.max(Math.abs(a), Math.abs(b)) < 10 ? 2 : 0, yes = agree && moved(a, b, /ч$|^Час/.test(t)); return `| ${first(id).name} | ${c.what} | ${t} | ${n(a, d)} | ${n(b, d)} | ${yes ? 'да' : 'нет'} |`; })).join('\n')}

**Что из этого взять.** Один человек не двигает станцию, но двигает конкретное судно: какой корабль ждёт, кому идёт буксир, у кого на полке еда. Это и видно игроку на месте.
Решения, которые здесь «нет», в игре держать только ради разговора, не ради последствий.

## Мир ${seed}: кто что решил и из-за чего

| Сутки, час | Что | Из-за чего |
| --- | --- | --- |
${said.slice(0, 46).map(e => `| ${clock(e.t).day}, ${clock(e.t).time} | ${e.text} | ${cause(e)} |`).join('\n')}

Все события этого мира лежат в \`ports-people.json\`: у каждого \`cause\` это номер события, из-за которого оно случилось.

## Чего здесь нет

- Люди двух портов и [аванпоста](../outpost.md) пока живут в разных прогонах: вместе их не запускали.
- Ящики Шаха идут только деньгами: их вес уже сидит в честном грузе фидера, отдельно он не считается.
- Кто сменяет этих людей ночью, не описано: каждый решает один раз в сутки.
`);
  console.log(`ports.md: ${said.length} events, seen ${seen.length}, not seen ${none.join(' ')}`);
}
