// The end of one chain in full: nine people of the ore road live in the same world, each with a purse,
// a need and a debt or a promise. What they decide changes the runs, the furnaces and the raids, and
// goes into the chronicle with its reason. No stories: only who decided what, why, and what came of it.
// Writes outpost-people.json (every event) and outpost.md. node docs/world/outpost.mjs [seed]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
import { pool } from './jobs.mjs';
const here = f => new URL('./' + f, import.meta.url), T = 1000, n = x => Math.round(x).toLocaleString('ru').replace(/ /g, ' ');

export class Outpost extends World {
  constructor(raw, folk, opt) { super(raw, opt); this.F = plain(folk); this.men = Object.fromEntries(this.F.people.map(p => [p.id, { ...p, debt: p.owes ? { to: p.owes.to, cr: p.owes.cr, day: p.owes.day } : null }])); this.K = this.F.rules; this.off = opt.off; if (['danila', 'darya'].includes(this.off)) this.men[this.off].debt = null; for (const p of this.F.people) this.money[p.id] = 0; }
  /** The people come in on day 0 with what they have. */
  begin() { for (const p of Object.values(this.men).filter(x => !x.folk)) { this.pay('внешний рынок', p.id, p.purse_cr); if (p.debt) p.debt.first = p.debt.cr; } this.oboz = this.ships.find(v => v.f.id === 'oboz'); this.steps = []; this.seen = []; if (this.P.rudny.taken) this.word(this.open.get('taken:rudny'), this.t / 24); return this; }
  /** The sergeant gives her word when the mine is taken. */
  word(id, day) { const M = this.men; this.held_ = { id, day }; M.tim.inside = !M.tim.left; const whom = M.tim.left ? 'начальству' : 'Эльзе Морн', a = this.P.kordon.stock.ammo / T; M.anna.word = { day: day + 3, id: this.tell('anna', `обещает ${whom} отбить рудник за трое суток. На складе ${a.toFixed(1).replace('.', ',')} т зарядов, Брок называет на тонну меньше`, id) }; }
  purse(id) { return this.money[id]; }
  tell(who, text, cause = null, data = {}) { const p = this.men[who], id = this.say('решение', p.at, `${p.name}: ${text}`, { cause, data: { who, ...data } }); p.last = id; return id; }
  say(kind, at, text, o = {}) { // a breakdown of a pushed furnace has its foreman's word as the cause
    if (this.men && kind === 'поломка' && at === 'gorn' && o.data?.line && this.men.darya.push && text.includes('гнали')) o.cause = this.men.darya.push;
    if (this.men && kind === 'налёт' && o.data?.ship === this.oboz?.id && this.oboz.tip > this.t) { o.cause = this.oboz.tipBy; }
    const id = super.say(kind, at, text, o); if (this.men && kind === 'поломка' && at === 'gorn') this.broken = id; if (kind === 'налёт') (this.seen ??= []).push({ t: this.t, id, ship: o.data?.ship, road: text }); return id;
  }
  /** What the gang took goes to Zane: she holds what may grow dearer. */
  fence(G) {
    const s = this.P[G.fence], z = this.men?.zane; if (!z || !this.steps) return super.fence(G); this.pay('«Ржавые»', s.id, Math.min(this.money['«Ржавые»'], G.people * G.cr_day));
    for (const g of this.G) { const have = this.loot[g]; if (have < 1) continue; const rate = s.price[g] / this.goods[g].base, broke = this.money['«Ржавые»'] < G.people * G.cr_day, keep = this.goods[g].base >= 300 && rate < this.K.hold_price && !broke && have < 40 * T;
      if (keep) { if (!z.holds?.[g] && have > 8 * T && !(z.quiet > this.t)) { (z.holds ??= {})[g] = this.tell('zane', `придерживает ${n(have / T)} т краденого (${this.goods[g].name}): в «Куполе» дают только ${Math.round(rate * 100)} % обычной цены`, this.seen?.filter(x => x.road.includes(this.goods[g].name)).at(-1)?.id); } continue; }
      const kg = Math.min(have, Math.max(0, s.cap[g] - s.stock[g])); if (kg <= 0) continue; const sum = kg / T * s.price[g] * G.half; this.loot[g] -= kg; s.stock[g] += kg; this.pay(s.id, '«Ржавые»', sum); this.pay('«Ржавые»', 'zane', sum * 0.1);
      const f = this.flow[`rust>${s.id}:${g}`] ??= { kg: 0, by: {} }; f.kg += kg; f.by.rust = (f.by.rust || 0) + kg; if (z.holds?.[g]) { this.tell('zane', `продаёт ${n(kg / T)} т (${this.goods[g].name}): ${broke ? '«Ржавым» нечего есть' : 'цена поднялась'}`, z.holds[g]); z.holds[g] = null; z.quiet = this.t + 190; } }
  }
  /** The mine: taken as before; how it comes back depends on the sergeant's word, the armourer's secret and money. */
  gang() { if (!this.steps || !this.P[this.d.gang.takes].taken) this.raidMine(); else this.fence(this.d.gang); }
  raidMine() { if (!this.steps) return super.gang(); this.retake(); }
  retake() {
    const G = this.d.gang, m = this.P[G.takes], post = this.P[G.post], M = this.men, day = this.t / 24, ammo = post.stock.ammo / T;
    if (!m.taken) { if (day < (this.quiet || 0)) return this.fence(G); const was = this.events.length; super.gang(); if (m.taken) this.word(this.events.slice(was).find(e => e.kind === 'захват').id, day); return; }
    const since = day - this.held_.day; if (M.anna.rest > day || since < 1) return; const late = day > M.anna.word.day, hidden = !M.brock.told && this.off !== 'brock'; let have = ammo - (hidden ? 1 : 0);
    if (hidden && (since >= 4 || (late && ammo < G.fight_t + 1))) { M.brock.told = this.tell('brock', `признаётся, что прятал тонну зарядов на конвой. До этого говорил сержанту, что её нет`, M.anna.word.id); have = ammo; }
    if (have >= G.fight_t || (late && have >= G.fight_t * 0.6)) {
      const full = have >= G.fight_t, use = Math.min(G.fight_t, have), win = full ? 0.6 : 0.35, id = this.tell('anna', full ? `ведёт людей на рудник, зарядов ${use.toFixed(1).replace('.', ',')} т` : `идёт на рудник с неполным запасом, ${use.toFixed(1).replace('.', ',')} т: слово просрочено`, M.brock.told && since < 6 ? M.brock.told : M.anna.word.id);
      post.stock.ammo -= Math.round(use * T); this.led.used.ammo += Math.round(use * T);
      if (this.r() < win) { m.taken = false; this.close(`taken:${m.id}`, 'отбили', m.id, `${m.name}: «Кордон» отбил рудник на ${Math.ceil(since)}-е сутки`, {}); this.events.at(-1).cause = id; M.tim.inside = false; M.brock.told = null; M.anna.word = null; this.quiet = day + 6; }
      else { this.say('отбой', m.id, `${m.name}: атаку отбили, двое раненых`, { cause: id, people: 26 }); M.anna.word.day = day + 3; M.anna.rest = day + 2; }
    } else if (late && !M.anna.said) { M.anna.said = this.tell('anna', `говорит Эльзе, что ждёт заряды с «Севера». По бумагам Брока их ${Math.max(0, ammo - 1).toFixed(1).replace('.', ',')} т, на деле тонной больше`, M.anna.word.id); }
    if (!m.taken) M.anna.said = null;
  }
  step() { super.step(); if (!this.steps) return; const h = Math.round((this.t % 24) * 4) / 4, who = { 3: 'anna', 5: 'danila', 7: 'darya', 9: 'klim', 11: 'gosha', 13: 'elsa', 19: 'tim', 21: 'debts' }[h]; if (h === 0) this.wages(); if (who === 'anna') { if (this.P[this.d.gang.takes].taken) this.retake(); } else if (who) this.people(who); }
  wages() { const M = this.men; for (const p of Object.values(M).filter(x => !x.folk)) { if (p.wage_cr && !p.inside && !p.gone && !p.left && !(p.sits >= this.t / 24)) this.pay(p.at === 'kordon' ? 'казна' : 'kupol', p.id, p.wage_cr); if (!p.left) this.pay(p.id, 'kupol', Math.min(this.purse(p.id), this.K.living_cr)); }
    this.steps.push({ day: Math.round(this.t / 24), purse: Object.fromEntries(Object.keys(M).map(k => [k, this.purse(k)])), debt: Object.fromEntries(Object.entries(M).map(([k, p]) => [k, p.debt?.cr || 0])) }); }
  people(who) {
    const M = this.men, K = this.K, day = Math.floor(this.t / 24), g = this.P.gorn, ti = g.lines.find(l => l.id === 'ti'), fe = g.lines.find(l => l.id === 'fe'), O = this.oboz;
    // Darya: the bonus for alloy over the norm, until the furnace breaks under her
    if (who === 'darya') {
    if (this.broken) { if (M.darya.push) { M.darya.careful = day + K.careful_days; M.darya.push = null; ti.hold = fe.hold = null; this.tell('darya', `снимает печь с форсажа на ${K.careful_days} суток: премию не дали`, this.broken); } this.broken = null; }
    const short = M.darya.debt ? M.darya.debt.cr - this.purse('darya') : 0, left = M.darya.debt ? M.darya.debt.day - day : 99;
    if (!M.darya.push && !(M.darya.careful > day)) { ti.most = fe.most = 1; if (short > 0 && left < 12) { ti.hold = fe.hold = 1.2; M.darya.push = this.tell('darya', `гонит обе печи до 120 %: до срока долга ${left > 0 ? left + ' сут' : 'ноль дней'}, не хватает ${n(short)} кр`, M.darya.last); } }
    if (M.darya.push && ti.run > 1.05 && ti.ok) this.pay('kupol', 'darya', 60);
    if (M.darya.push && !M.darya.debt) { M.darya.push = null; ti.hold = fe.hold = null; this.tell('darya', 'возвращает печи к норме: долг закрыт', M.darya.last); } }
    // Danila: the road, the debt and what he says about it
    this.seen = (this.seen || []).filter(x => this.t - x.t < 120);
    if (who === 'danila' && !O.stalled) { const d = M.danila.debt, hit = this.seen.filter(x => x.ship === O.id && this.t - x.t < 24).at(-1), lack = d ? d.cr - this.purse('danila') : 0;
      if (d && day >= d.day && lack > 0 && lack <= this.men.danila.wage_cr) d.day = day + 1; // one day's wage short: he asks for a day, not for a crime
      else if (d && day >= d.day && lack > 0 && !(M.danila.told > day)) { d.cr -= K.tip_cr; d.day = day + 6; M.danila.told = day + 6; O.tip = this.t + 60; O.tipBy = this.tell('danila', `называет Зейн час, когда пойдёт «Обоз»: долг в срок не отдать, не хватает ${n(lack)} кр. Она прощает ${K.tip_cr}, остаётся ${n(Math.max(0, d.cr))}. Дарье он говорит, что дорога чистая`, M.danila.last); if (d.cr <= 0) M.danila.debt = null; }
      else if (hit && !(M.danila.told > day - 1) && !(M.danila.sat > day - 5)) { M.danila.sits = day + 1; M.danila.sat = day; O.held = this.t + 36; this.tell('danila', 'не выезжает полтора суток: «Обоз» вчера ограбили. В контору говорит, что греется муфта', hit.id); } }
    // debts that are due
    if (who === 'debts') for (const p of Object.values(M).filter(x => !x.folk)) { const d = p.debt; if (!d || day < d.day || p.id === 'danila' && this.purse(p.id) < d.cr) continue; if (this.purse(p.id) >= d.cr) { this.pay(p.id, d.to, d.cr); const to = M[d.to]; p.debt = null; this.tell(p.id, `отдаёт долг, ${n(d.cr)} кр, получает ${to.name}`, p.last); } else if (day === d.day) { const part = Math.floor(this.purse(p.id) * 0.6); this.pay(p.id, d.to, part); d.cr = Math.round((d.cr - part) * 1.2); d.day = day + 7; this.tell(p.id, `не может отдать долг в срок: внесла часть, ${n(part)} кр. Осталось ${n(d.cr)} с пятой частью сверху`.replace('внесла', ['danila', 'tim', 'brock', 'gosha', 'klim'].includes(p.id) ? 'внёс' : 'внесла'), p.last); } }
    // Elsa and Tim: the ransom
    if (who === 'elsa' && M.tim.inside && this.held_ && this.t / 24 - this.held_.day >= 2 && !M.elsa.paid) { const own = this.purse('elsa'), want = K.ransom_cr, lack = want - own; if (lack <= 0) { this.pay('elsa', 'zane', want); M.elsa.paid = this.tell('elsa', `платит Зейн ${n(want)} кр, чтобы брата выпустили с рудника`, this.held_.id); M.tim.inside = false; M.tim.gone = day + 4; } else if (!M.elsa.debt && this.purse('gosha') > lack + 100) { this.pay('gosha', 'elsa', lack); M.elsa.debt = { to: 'gosha', cr: lack, day: day + 14 }; this.tell('elsa', `занимает у Гоши Колеса ${n(lack)} кр на выкуп брата, отдать через две недели`, this.held_.id); } }
    if (who === 'tim' && M.tim.gone && !M.tim.left && day >= M.tim.gone) { M.tim.gone = null; if (this.P.rudny.taken) M.tim.gone = day + 2; else { M.elsa.paid = null; this.tell('tim', 'возвращается на рудник: до билета не хватает ' + n(Math.max(0, 4000 - this.purse('tim'))) + ' кр', M.elsa.last); } }
    if (who === 'tim' && !M.tim.left && !M.tim.inside && this.purse('tim') >= 4000) { this.pay('tim', 'перевозчики', 4000); M.tim.left = true; this.tell('tim', 'покупает билет и улетает к «Воротам». На руднике одним забойщиком меньше', M.tim.last); this.P.rudny.people -= 1; }
    // Gosha: whom he mends first when parts are short
    const parts = this.P.kupol.stock.parts / this.P.kupol.cap.parts; if (who === 'gosha') for (const v of this.ships) if (v.stalled && v.f.berth === 'truck' && !v.mended && v.left > 6) { v.mended = true; if (v === O && parts > 0.05) { v.left *= 0.4; this.tell('gosha', M.elsa.debt || M.darya.debt ? 'берётся за «Обоз» раньше других машин: контора «Горна» должна ему денег, а без руды не отдаст' : 'чинит «Обоз» первым: за простой платит литейная', this.open.get(v.stalled)); } } for (const v of this.ships) if (!v.stalled) v.mended = false;
    // Klim: the alloy for the station
    if (who === 'klim') { const a = this.P.gate, cover = a.stock.alloy / a.needs.alloy, k = this.P.kupol, much = k.stock.parts / k.cap.parts;
      if (cover < 1.2 && !M.klim.fined) { M.klim.fined = day; const fine = Math.min(1000, this.purse('klim')); this.pay('klim', 'gate', fine); this.tell('klim', `платит «Воротам» штраф ${n(fine)} кр: сплава там на ${n(cover * 24)} ч. В объяснении пишет про погоду. Погоды на Луне нет`, this.why(a, 'alloy')); } if (cover > 2.5) M.klim.fined = null;
      if (much > 0.85 && this.purse('klim') < 1500 && !(M.klim.dark > day - 9)) { const kg = 3 * T, sum = 3 * k.price.parts * 0.6; M.klim.dark = day; k.stock.parts -= kg; this.led.used.parts += kg; this.dark = (this.dark || 0) + kg; this.pay('внешний рынок', 'klim', sum); this.tell('klim', `списывает 3 т деталей как битые и отдаёт лодке без позывного. Берёт ${n(sum)} кр${M.klim.fined ? ': штраф надо чем-то закрыть' : ''}`, M.klim.last); } }
  }
}

const folk = JSON.parse(fs.readFileSync(here('outpost.json'), 'utf8')), when = t => { const m = Math.round(t * 60), r = ((m % 1440) + 1440) % 1440; return { day: Math.floor(m / 1440) + 1, time: `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}` }; };
export function live(seed, days = 45, off = null) { return new Outpost(read(), folk, { seed, off }).warm(30).begin().run(days); }
/** What one world comes to, for the comparison. */
const count = w => ({ hits: w.events.filter(e => e.t > 0 && e.kind === 'налёт' && e.ship === 'oboz-1').length, days: w.events.filter(e => e.kind === 'захват').reduce((a, e) => a + Math.max(0, ((e.end ?? w.t) - Math.max(0, e.t)) / 24), 0), broke: w.events.filter(e => e.t > 0 && e.kind === 'поломка' && e.at === 'gorn').length, alloy: w.P.gorn.lines.find(l => l.id === 'ti').sum / T, lost: w.events.filter(e => e.kind === 'отбой' && e.t > 0).length });
if (process.send && process.argv[1]?.endsWith('outpost.mjs')) process.on('message', m => process.send(m.seeds.map(s => count(live(s, 45, m.off))), () => process.disconnect()));
else if (process.argv[2] === 'compare' && process.argv[1]?.endsWith('outpost.mjs')) { // the same worlds with one reason taken away at a time
  const parts = Array.from({ length: 6 }, (_, k) => Array.from({ length: 6 }, (_, i) => k * 6 + i + 1));
  const who = [null, 'danila', 'brock', 'darya'], got = await pool(fileURLToPath(import.meta.url), who.flatMap(off => parts.map(seeds => ({ seeds, off })))), all = who.map((_, i) => got.slice(i * 6, i * 6 + 6).flat()); fs.writeFileSync(here('outpost-compare.json'), `[\n${all.map(r => '[' + r.map(x => JSON.stringify(x)).join(',\n') + ']').join(',\n')}\n]\n`); console.log('outpost-compare.json', all.map(r => (r.reduce((a, x) => a + x.hits, 0) / r.length).toFixed(1)).join(' '));
} else if (process.argv[1]?.endsWith('outpost.mjs')) {
  const seed = +(process.argv[2] || 23), DAYS = 45, w = live(seed, DAYS), L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close ' + JSON.stringify(L));
  const E = w.events, by = new Map(E.map(e => [e.id, e])), mine = E.filter(e => e.t > 0 && (e.kind === 'решение' || e.kind === 'отбой')), keep = new Set(mine.map(e => e.id)); for (const e of mine) { const c = by.get(e.cause); if (c) keep.add(c.id); } for (const e of E) if (e.t > 0 && by.get(e.cause)?.kind === 'решение') keep.add(e.id); for (const e of E) if (e.t > 0 && /захват|отбили|линия встала/.test(e.kind) && ['rudny', 'gorn', 'gate'].includes(e.at)) keep.add(e.id);
  const list = E.filter(e => keep.has(e.id) && e.t > 0), who = mine.reduce((o, e) => ({ ...o, [e.who || 'бой']: (o[e.who || 'бой'] || 0) + 1 }), {}), tips = E.filter(e => e.kind === 'налёт' && by.get(e.cause)?.who === 'danila').length, taken = E.filter(e => e.kind === 'захват' && e.t > 0).length;
  if (process.argv[3]) { console.log(`seed ${seed}: deciders ${Object.keys(who).length}, decisions ${mine.length} ${JSON.stringify(who)}, raids after a tip ${tips}, captures ${taken}`); if (process.argv[3] === 'show') for (const e of list) console.log(when(e.t).day, when(e.t).time, e.text, e.cause ? '<- ' + e.cause : '', '#' + e.id); }
  else {
    const cmp = JSON.parse(fs.readFileSync(here('outpost-compare.json'), 'utf8')), got = cmp.map(r => Object.fromEntries(Object.keys(r[0]).map(k => [k, r.reduce((a, x) => a + x[k], 0) / r.length]))), less = (v, k) => cmp[v].filter((x, i) => x[k] < cmp[0][i][k]).length, more = (v, k) => cmp[v].filter((x, i) => x[k] > cmp[0][i][k]).length, sure = (v, k) => Math.abs(less(v, k) - more(v, k)) / Math.sqrt(Math.max(1, less(v, k) + more(v, k))) > 2.6; // a sign test, one chance in a hundred
    const P = w.F.people, last = w.steps.at(-1), last0 = w.steps[0], name = id => P.find(p => p.id === id)?.name, rows = P.map(p => { const m = w.men[p.id]; return `| ${p.name}${p.made_up ? ' *' : ''} | ${p.work} | ${p.need} | ${p.owes ? `${n(p.owes.cr)} кр, ${name(p.owes.to)}` : '–'} | ${n(p.purse_cr)} → ${n(w.purse(p.id))} | ${m.debt ? n(m.debt.cr) + ' кр' : p.owes ? 'закрыт' : '–'} | ${who[p.id] || 0} |`; });
    const chain = root => { const hit = new Set([root]); for (const e of E) if (hit.has(e.cause)) hit.add(e.id); return hit; }, first = mine.find(e => e.who === 'danila' && /называет/.test(e.text)), hit = first ? chain(first.id) : new Set();
    const line = e => { const a = when(e.t); return `- **${a.day}-е, ${a.time}.** ${e.text}${e.cause && by.get(e.cause)?.t > 0 ? ` ← ${e.cause}` : ''} \`${e.id}\``; };
    fs.writeFileSync(here('outpost-people.json'), '{\n"about": "What nine people of the ore chain decided in ' + DAYS + ' days of world ' + seed + ' and what came of it. who = the person, cause = the event before. Made by outpost.mjs.",\n"events": [\n' + list.map(e => JSON.stringify({ id: e.id, ...when(e.t), kind: e.kind, at: e.at, who: e.who || null, text: e.text, cause: e.cause, chain: hit.has(e.id) })).join(',\n') + '\n],\n"purses": [\n' + w.steps.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n');
    fs.writeFileSync(here('outpost.md'), `# Аванпост с людьми: девять человек одной цепочки

Статус: **v3, 25 декабря 2026, предложение Клода.** Собрано \`outpost.mjs\`, руками не править. Лёша, 25 декабря, 22:20: «подробность, она растет ближе к
концу цепочки». Здесь самый подробный конец: рудник «Рудный-7» (в данных игры он и назван аванпостом), Рудная дорога, «Горн», порт «Купола».

Люди живут в той же модели. У каждого кошелёк, нужда и долг или обещание. Решают раз в сутки, каждый в свой час, и решение меняет рейсы,
печи и налёты. Это не истории: сценария нет, есть только правила и то, что из них вышло. Деньги людей входят в общий счёт и сходятся.

| Кто | Работа | Что ему нужно | Долг в начале | Кошелёк, кр | Долг в конце | Решений |
| --- | --- | --- | --- | --- | --- | --- |
${rows.join('\n')}

Звёздочкой отмечены рабочие имена. Остальные имена и места взяты из данных игры. Нужды, долги и суммы это догадки.

## Чего стоят их решения

Те же ${cmp[0].length} миров по ${DAYS} суток, и каждый раз убрана одна причина. В среднем на мир, в скобках в скольких мирах стало меньше и больше:

| | Как есть | Данила не должен Зейн | Брок не прячет заряды | Дарья не должна Гоше |
| --- | --- | --- | --- | --- |
${[['Налётов на «Обоз»', 'hits', 1], ['Суток рудник в захвате', 'days', 1], ['Проигранных атак', 'lost', 1], ['Поломок печей', 'broke', 1], ['Сплава, т', 'alloy', 0]].map(([t, k, d]) => `| ${t} | ${got.map((g, v) => (d ? g[k].toFixed(d).replace('.', ',') : n(g[k])) + (v ? ` (${less(v, k)}, ${more(v, k)})` : '')).join(' | ')} |`).join('\n')}

${(() => { const name = ['', 'долг Данилы', 'тонна Брока', 'долг Дарьи'], big = [], flat = []; for (const i of [1, 2, 3]) { const r = [['налётов на «Обоз»', 'hits'], ['суток захвата', 'days'], ['проигранных атак', 'lost'], ['поломок печей', 'broke'], ['сплава', 'alloy']].filter(([, k]) => sure(i, k)).map(([t, k]) => `${t} ${got[i][k] < got[0][k] ? 'меньше' : 'больше'} на ${Math.round(Math.abs(1 - got[i][k] / got[0][k]) * 100)} %`); (r.length ? big : flat).push(r.length ? `Убрать ${name[i]}, и ${r.join(', ')}.` : name[i]); } return `**${big.join(' ') || 'Ни одна причина не видна сильнее случая.'}**${flat.length ? ` Остальное (${flat.join(', ')}) не отличить от случая. Для людей эти решения важны, для мира нет.` : ''}`; })()}

## Цепочка, которая началась с долга

${[...hit].map(id => by.get(id)).filter(e => keep.has(e.id) || /поломка|нехватка|линия/.test(e.kind)).slice(0, 26).map(line).join('\n')}

## Кто что решил, по порядку

${list.map(line).join('\n')}

## Правила, по которым они решают

- **Дарья** велит держать обе печи на 120 %, когда до срока долга меньше двенадцати суток, а денег не хватает. Печь сломалась под ней: восемь суток не гонит.
- **Данила** в срок не может отдать долг: выдаёт Зейн час «Обоза» за триста кредитов. Не выдал, а «Обоз» вчера ограбили: полтора суток не едет.
- **Зейн** держит дорогое (детали, батареи, модули), пока цена ниже 115 % обычной. «Ржавым» нечего есть: продаёт сразу.
- **Анна** даёт слово отбить рудник за трое суток. Идёт, когда зарядов хватает; просрочила, идёт и с неполным запасом.
- **Брок** прячет тонну зарядов на конвой. Признаётся на пятые сутки захвата или раньше, если слово Анны просрочено.
- **Эльза** на третьи сутки захвата платит выкуп за брата. Не хватает, занимает у Гоши.
- **Тим** копит на билет. Накопил, и на руднике на одного меньше.
- **Гоша** чинит «Обоз» раньше других машин: за простой платит литейная, а если её люди ему должны, то и подавно.
- **Клим** платит штраф, если сплав на «Воротах» кончается. Когда склад деталей полон, а в кошельке меньше 1 500 кр, списывает три тонны тёмной лодке.
`); console.log(`outpost.md: decisions ${mine.length}, chain from the debt ${hit.size}`, JSON.stringify(got));
  }
}
