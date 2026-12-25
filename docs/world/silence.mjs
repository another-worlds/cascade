// Name, heat and insurance in the model: every driver on the Moon chooses for each trip to speak or to be silent, and the world answers. Run: node docs/world/silence.mjs
// The rules are of ox-signals.md (branch claude/2026-12-26-ox-signatures): silence hides the name and not the machine; the insurance pays only those who spoke; the post checks the silent.
// Written before the first run: (1) with full insurance less than 2 % are silent and the world is as usual, raids within 10 %; (2) the share at which more than a fifth are silent is the edge.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read } from './model.mjs';
import { pool } from './jobs.mjs';
const T = 1000, DAYS = 60, WORLDS = 20, SHARES = [1, 0.75, 0.5, 0.25, 0];
const K = { saves: 0.5, crews: 2, check_h: 0.75, stop_h: 0.25, gate_h: 0.25, hour_cr: 60, lost: 2, weak: 1 }; // guesses: silence saves half of the raids; two crews, 45 minutes a check; a quarter of an hour on the road and at the gate; an hour of an «Ox» costs 60; a silent one that broke down is found twice as late; with all crews busy the raids double
export class Quiet extends World {
  constructor(raw, opt) { super(raw, opt); this.share = opt.share; this.money['страховая'] = 0; let d = (opt.seed || 1) * 104729; this.dice = () => { d = d + 0x6D2B79F5 | 0; let t = Math.imul(d ^ d >>> 15, 1 | d); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; for (const v of this.ships) v.nerve = Math.exp((this.dice() - 0.5) * 1.6); this.last = []; this.zeroes(); }
  zeroes() { this.q = { trips: 0, silent: 0, robbed: 0, robbedSilent: 0, lost: 0, back: 0, premium: 0, busy: 0, steps: 0, lateH: 0, by: {} }; }
  /** The share of the post's time that goes into looking at the silent ones. */
  busy() { this.last = this.last.filter(t => this.t - t < 24); return Math.min(1, this.last.length * K.check_h / (K.crews * 24)); }
  raid(v, lane) {
    if (!lane.road || v.f.guarded || !v.cargo.items.length) return super.raid(v, lane);
    const c = v.cargo, i = c.items.reduce((a, b) => a.kg > b.kg ? a : b), base = this.goods[i.g].base, loss = i.kg * this.d.rules.raid_part / T * base, greed = Math.min(3, c.items.reduce((a, x) => a + x.kg / T * this.goods[x.g].base, 0) / this.d.gang.fat_cr), p = Math.min(1, lane.danger * this.hunger() * greed), busy = this.busy();
    const speak = p * loss * (1 - this.share), hush = p * K.saves * loss + (K.stop_h + K.gate_h) * K.hour_cr * Math.max(0.05, 1 - busy) * 0.1; v.silent = hush < speak * v.nerve; // a tenth of the silent are really stopped
    const day = this.t > 0; if (day) { this.q.trips++; const b = this.q.by[i.g] ??= [0, 0]; b[0]++; if (v.silent) { this.q.silent++; b[1]++; } } if (v.silent) { this.last.push(this.t); if (this.dice() < 0.1 * (1 - busy)) v.left += K.stop_h + K.gate_h; } else { const pr = Math.round(p * loss * this.share); this.pay('перевозчики', 'страховая', pr); if (day) this.q.premium += pr; }
    const was = this.raids || 0, robbed = this.robbed || 0, d = lane.danger; lane.danger = d * (v.silent ? K.saves : 1) * (1 + K.weak * busy); super.raid(v, lane); lane.danger = d;
    if ((this.raids || 0) > was) { const cr = Math.round((this.robbed - robbed) / T * base); if (day) { this.q.robbed++; this.q.lost += cr; if (v.silent) this.q.robbedSilent++; } if (!v.silent) { const back = Math.round(cr * this.share); this.pay('страховая', 'перевозчики', back); if (day) this.q.back += back; } }
  }
  stall(v) { const was = v.stalled, left = v.left; super.stall(v); if (v.silent && v.stalled && v.stalled !== was && v.f.berth === 'truck') { const more = (v.left - left) * (K.lost - 1); v.left += more; if (this.t > 0) this.q.lateH += more; } }
  gang() { const G = this.d.gang, w = G.win_day; G.win_day = w * (1 - this.busy()); super.gang(); G.win_day = w; }
  step() { super.step(); if (this.t > 0) { this.q.busy += this.busy(); this.q.steps++; } }
}
const live = ({ seed, share }) => { const w = new Quiet(read(), { seed, share }).warm(25); w.zeroes(); w.last = []; w.run(DAYS); const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
  return { ...w.q, busy: w.q.busy / w.q.steps, raids: w.events.filter(e => e.t > 0 && e.kind === 'налёт').length, tonnes: (w.robbed || 0) / T, held: w.events.filter(e => e.kind === 'захват').reduce((a, e) => a + Math.max(0, ((e.end ?? w.t) - Math.max(0, e.t)) / 24), 0), alloy: w.P.gorn.lines.find(l => l.id === 'ti').sum / T / DAYS, metal: w.P.gorn.lines.find(l => l.id === 'fe').sum / T / DAYS, parts: w.day.reduce((a, d) => a + d.price.kupol.parts, 0) / DAYS }; };
if (process.send) process.on('message', m => process.send(live(m), () => process.disconnect()));
else {
  const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '), S = Array.from({ length: WORLDS }, (_, i) => i + 1), r = await pool(fileURLToPath(import.meta.url), SHARES.flatMap(share => S.map(seed => ({ seed, share })))), A = SHARES.map((s, i) => ({ s, w: r.slice(i * WORLDS, (i + 1) * WORLDS) })), mean = (a, f) => a.reduce((x, y) => x + f(y), 0) / a.length;
  const sh = a => mean(a.w, x => x.silent / x.trips), base = A[0], edge = A.filter(a => sh(a) > 0.2).map(a => a.s), cmp = (a, f) => { const up = a.w.filter((x, i) => f(x) > f(base.w[i]) + 1e-9).length, down = a.w.filter((x, i) => f(x) < f(base.w[i]) - 1e-9).length; return a === base ? '' : up + down ? ` (${up}, ${down})` : ' (так же)'; };
  const by = g => { const a = A.at(-1), t = a.w.reduce((s, x) => s + (x.by[g]?.[0] || 0), 0), q = a.w.reduce((s, x) => s + (x.by[g]?.[1] || 0), 0); return t ? q / t : 0; }, G = [['modules', 'модули'], ['parts', 'детали'], ['alloy', 'сплав'], ['cells', 'батареи'], ['metal', 'металл'], ['water', 'вода'], ['food', 'еда'], ['ore_ti', 'титановая руда'], ['ore_fe', 'железная руда']].filter(([g]) => A.at(-1).w.some(x => x.by[g]));
  const premium = mean(base.w, x => x.premium / DAYS), back = mean(base.w, x => x.back / DAYS), trip = mean(base.w, x => x.premium / x.trips);
  fs.writeFileSync(new URL('silence.json', import.meta.url), JSON.stringify(A) + '\n'); fs.writeFileSync(new URL('silence.md', import.meta.url), `# Кто молчит на дорогах Луны и что от этого в мире

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`silence.mjs\`, руками не править. Лёша 26 декабря решил: позывной говорит только, кто едет, а страховку груза вводим. Физика и приборы лежат в
[«Вол» говорит и молчит](https://github.com/another-worlds/cascade/blob/claude/2026-12-26-ox-signatures/docs/design/things/ox-signals.md) и [что машина выдаёт о себе](signs.md).

## Главное

**Важно не сколько машин молчит, а сколько времени на них тратит пост.** Когда страховка возвращает четверть, молчат всего ${n(sh(A[3]) * 100, 1)} % рейсов, но проверки съедают ${n(mean(A[3].w, x => x.busy) * 100)} % времени «Кордона»,
и рудник остаётся у «Ржавых» ${n(mean(A[3].w, x => x.held))} суток из ${DAYS} вместо ${n(mean(base.w, x => x.held))}. Без страховки ${n(mean(A[4].w, x => x.held))}, и металла на ${n((1 - mean(A[4].w, x => x.metal) / mean(base.w, x => x.metal)) * 100)} % меньше.

**Управляет этим одно число: сколько возвращает страховка.** ${sh(base) < 0.02 ? `Возвращает всё, и не молчит почти никто, ${n(sh(base) * 100, 1)} %.` : `Возвращает всё, а молчат всё равно ${n(sh(base) * 100, 1)} %.`} ${edge.length ? `Больше пятой части машин замолкает, когда возвращают ${n(Math.max(...edge) * 100)} % и меньше.` : 'Даже без страховки молчит меньше пятой части: дорога для большинства грузов дешевле тишины.'}

Каждый водитель перед рейсом сравнивает две потери: говорить и быть ограбленным с возвратом или молчать, вдвое реже попадаться, но без страховки и с проверкой на дороге. Характеры у водителей разные.

| Страховка возвращает | Молчат, % рейсов | Пост занят проверками, % времени | Налётов за ${DAYS} суток | Отнято, т | Рудник в захвате, сут | Сплава, т в сутки | Металла, т в сутки |
| --- | --- | --- | --- | --- | --- | --- | --- |
${A.map(a => `| ${n(a.s * 100)} % | ${n(sh(a) * 100, 1)} | ${n(mean(a.w, x => x.busy) * 100)} | ${n(mean(a.w, x => x.raids))}${cmp(a, x => x.raids)} | ${n(mean(a.w, x => x.tonnes))} | ${n(mean(a.w, x => x.held), 1)}${cmp(a, x => x.held)} | ${n(mean(a.w, x => x.alloy))}${cmp(a, x => x.alloy)} | ${n(mean(a.w, x => x.metal))} |`).join('\n')}

По ${WORLDS} мирам. В скобках, в скольких мирах стало больше и меньше, чем при полной страховке: разница видна, если перевес 15 к 5 или сильнее.

## Кто замолкает первым

Доля молчащих рейсов по грузу, если страховки нет совсем:

${G.map(([g, t]) => `- ${t}: ${n(by(g) * 100)} %`).join('\n')}

Молчит дорогой груз на опасной дороге. Руду и еду почти никто: отнимать их незачем. Поэтому **безымянная точка на экране сама говорит, что везёт дорогое.** Это видят и «Ржавые».

## Сколько стоит страховка

При полном возврате перевозчики платят ${n(premium)} кр в сутки, это ${n(trip, 1)} кр с рейса, а получают назад ${n(back)}. Касса сходится почти в ноль, поэтому страховая не богатеет и не разоряется. На рейсе с деталями
это заметно, на рейсе с рудой нет.

## Что взять игре

| Поле | Предлагаю | Почему |
| --- | --- | --- |
| Страховка груза | возвращает всё, если позывной был включён весь путь | тогда на дорогах говорят, и пост занят налётами, а не проверками |
| Цена с рейса | ${n(trip, 1)} кр в среднем, с дорогого груза на опасной дороге до сорока | касса сходится сама |
| Если игрок молчал | страховка рейса сгорела, у ворот досмотр | решение Лёши: последствия и для нас, и для мира |
| Событие «страховая урезала возврат» | до четверти | одно решение в конторе, и через сутки на дорогах точки без имён, а пост не успевает отбивать рудник. Половины для этого мало: разница ещё похожа на случай |
| Водителя продали | молчит при любой страховке | деньги вернут, водителя нет |

## Чего здесь нет и что догадка

- **Догадки:** молчание бережёт половину налётов; два экипажа и 45 минут на проверку; остановят каждого десятого; занятый целиком пост вдвое увеличивает налёты.
- Тепло и радар в счёт не входят: точку видно всегда, поэтому «Ржавые» и о молчащем знают, что он едет. Прячет холм, а не рычаг.
- Лодки в небе в этом счёте говорят все. Молчит только та, что возит краденое в [«Слепую»](dark/README.md), раз в неделю.
- В основной модели молчания нет: при полной страховке мир от неё не отличается.
`);
  console.log('silence.md', A.map(a => `${a.s}: ${(sh(a) * 100).toFixed(1)} % silent, busy ${(mean(a.w, x => x.busy) * 100).toFixed(0)}, raids ${mean(a.w, x => x.raids).toFixed(0)}, held ${mean(a.w, x => x.held).toFixed(1)}`).join('; '));
}
