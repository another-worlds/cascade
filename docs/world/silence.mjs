// Name, heat and insurance in the model: every driver on the Moon chooses for each trip to speak or to be silent, and the post answers. Run: node docs/world/silence.mjs cases, then try, then nopost
// The rules are of ox-signals.md (branch claude/2026-12-26-ox-signatures): silence hides the name and not the machine; the insurance pays only those who spoke; the post checks the silent.
// Second version: in the first one the premium was left out of the driver's choice and the post spent time on those it never stopped, so the answer was in the formula. Now both are counted.
// Written before the first run of this version: an effect on the mine or on the raids is seen when 15 worlds of 20 move the same way; it is firm when it stays seen with every guess moved.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
import { pool } from './jobs.mjs';
const T = 1000, DAYS = 60, WORLDS = 20;
const K = { saves: 0.5, crews: 2, check_h: 0.75, sees: 0.7, stop_h: 0.25, gate_h: 0.25, hour_cr: 60, lost: 2, weak: 1 }; // guesses but for `sees` (the mast of «Кордон» sees 70 % of the roads): silence saves half of the raids; two crews, 45 minutes a check; a quarter of an hour on the road and at the gate; an hour of an «Ox» is 60; a silent one that broke down is found twice as late; with all crews busy the raids double
const CASES = [['все', 1], ['все', 0.5], ['все', 0.25], ['говорящие', 1], ['говорящие', 0.5], ['никто', 0]], TRY = [['молчание бережёт 30 % налётов', { saves: 0.7 }], ['молчание бережёт 70 %', { saves: 0.3 }], ['проверка идёт 20 минут', { check_h: 0.33 }], ['проверка идёт полтора часа', { check_h: 1.5 }], ['пост видит треть дорог', { sees: 0.35 }], ['пост видит десятую часть', { sees: 0.1 }], ['час «Вола» стоит 20 кр, а не 60', { hour_cr: 20 }], ['пост видит пятидесятую часть', { sees: 0.02 }], ['поста нет: никто не проверяет', { sees: 0 }]], HALF_W = 10, NOPOST = [['все', 1], ['все', 0.5], ['говорящие', 1], ['никто', 0]];
export class Quiet extends World {
  constructor(raw, opt) { super(raw, opt); this.k = { ...K, ...(opt.k || {}) }; this.who = opt.who; this.share = opt.share; this.money['страховая'] = 0; let d = (opt.seed || 1) * 104729; this.dice = () => { d = d + 0x6D2B79F5 | 0; let t = Math.imul(d ^ d >>> 15, 1 | d); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; for (const v of this.ships) v.nerve = Math.exp((this.dice() - 0.5) * 1.6); this.hush = []; this.checks = []; this.due = 0; this.mean = 1; this.zeroes(); }
  zeroes() { this.q = { trips: 0, silent: 0, checked: 0, robbed: 0, lost: 0, back: 0, premium: 0, busy: 0, steps: 0, by: {} }; }
  /** The share of the crews' day that went into the checks which were really made. */
  busy() { this.checks = this.checks.filter(t => this.t - t < 24); return Math.min(1, this.checks.length * this.k.check_h / (this.k.crews * 24)); }
  raid(v, lane) {
    if (!lane.road || v.f.guarded || !v.cargo.items.length) return super.raid(v, lane); const k = this.k, day = this.t > 0;
    const c = v.cargo, i = c.items.reduce((a, b) => a.kg > b.kg ? a : b), base = this.goods[i.g].base, loss = i.kg * this.d.rules.raid_part / T * base, greed = Math.min(3, c.items.reduce((a, x) => a + x.kg / T * this.goods[x.g].base, 0) / this.d.gang.fat_cr), busy = this.busy(), p = Math.min(1, lane.danger * this.hunger() * greed * (1 + k.weak * busy)), fair = p * loss * this.share;
    this.hush = this.hush.filter(t => this.t - t < 24); const can = k.crews * 24 / k.check_h, risk = k.sees * Math.min(1, can / Math.max(1, this.hush.length)); // how often a silent one is met: as often as the post sees him and has a crew
    const speak = p * loss * (1 - this.share) + (this.who === 'говорящие' ? fair : 0), hide = p * k.saves * loss + risk * (k.stop_h + k.gate_h) * k.hour_cr; v.silent = hide < speak * v.nerve;
    if (day) { this.q.trips++; const b = this.q.by[i.g] ??= [0, 0]; b[0]++; if (v.silent) { this.q.silent++; b[1]++; } }
    if (v.silent) { this.hush.push(this.t); if (this.dice() < k.sees && busy < 1) { this.checks.push(this.t); v.left += k.stop_h + k.gate_h; if (day) this.q.checked++; } }
    if (this.who === 'все' || (this.who === 'говорящие' && !v.silent)) { this.due += fair; const pr = Math.floor(this.due); this.due -= pr; this.pay('перевозчики', 'страховая', pr); if (day) this.q.premium += pr; }
    const was = this.raids || 0, robbed = this.robbed || 0, d = lane.danger; lane.danger = d * (v.silent ? k.saves : 1) * (1 + k.weak * busy); super.raid(v, lane); lane.danger = d;
    if ((this.raids || 0) > was) { const cr = Math.round((this.robbed - robbed) / T * base); if (day) { this.q.robbed++; this.q.lost += cr; } if (!v.silent && this.who !== 'никто') { const back = Math.round(cr * this.share); this.pay('страховая', 'перевозчики', back); if (day) this.q.back += back; } }
  }
  stall(v) { const was = v.stalled, left = v.left; super.stall(v); if (v.silent && v.stalled && v.stalled !== was && v.f.berth === 'truck') v.left += (v.left - left) * (this.k.lost - 1); }
  gang() { const G = this.d.gang, w = G.win_day; G.win_day = w * (1 - this.busy()); super.gang(); G.win_day = w; }
  step() { super.step(); if (this.t > 0) { this.q.busy += this.busy(); this.q.steps++; } }
}
const live = m => { const w = new Quiet(read(), m).warm(25); w.zeroes(); w.hush = []; w.checks = []; w.run(DAYS); const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
  return { ...w.q, busy: w.q.busy / w.q.steps, raids: w.events.filter(e => e.t > 0 && e.kind === 'налёт').length, tonnes: (w.robbed || 0) / T, held: w.events.filter(e => e.kind === 'захват').reduce((a, e) => a + Math.max(0, ((e.end ?? w.t) - Math.max(0, e.t)) / 24), 0), alloy: w.P.gorn.lines.find(l => l.id === 'ti').sum / T / DAYS, metal: w.P.gorn.lines.find(l => l.id === 'fe').sum / T / DAYS }; };
if (process.send) process.on('message', m => process.send(live(m), () => process.disconnect()));
else {
  const S = k => Array.from({ length: k }, (_, i) => i + 1), F = new URL('silence.json', import.meta.url), mean = (a, f) => a.reduce((x, y) => x + f(y), 0) / a.length, n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const what = process.argv[2]; if (what) { const jobs = what === 'nopost' ? NOPOST.flatMap(([who, share]) => S(HALF_W).map(seed => ({ seed, who, share, k: { sees: 0 } }))) : what === 'try' ? TRY.flatMap(([, k]) => S(HALF_W).map(seed => ({ seed, who: 'никто', share: 0, k }))) : CASES.flatMap(([who, share]) => S(WORLDS).map(seed => ({ seed, who, share }))), r = await pool(fileURLToPath(import.meta.url), jobs), out = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : {}; out[what] = r; fs.writeFileSync(F, JSON.stringify(out) + '\n'); }
  const J = JSON.parse(fs.readFileSync(F, 'utf8')); if (J.cases && J.try && J.nopost) {
    const at = (a, i, k) => a.slice(i * k, (i + 1) * k), A = CASES.map(([w, s], i) => ({ w, s, r: at(J.cases, i, WORLDS) })), B = TRY.map(([t], i) => ({ t, r: at(J.try, i, HALF_W) })), N = NOPOST.map(([w, s], i) => ({ w, s, r: at(J.nopost, i, HALF_W) })), base = A[0].r, none = A.at(-1).r, sh = a => mean(a, x => x.silent / x.trips) * 100, sign = (a, k) => { const u = a.filter((x, i) => x[k] > base[i][k] + 1e-9).length, d = a.filter((x, i) => x[k] < base[i][k] - 1e-9).length; return a === base ? '' : u + d ? ` (${u}, ${d})` : ' (так же)'; };
    const goods = Object.entries(none.reduce((o, x) => { for (const [g, [a, b]] of Object.entries(x.by)) { (o[g] ??= [0, 0])[0] += a; o[g][1] += b; } return o; }, {})).map(([g, [a, b]]) => [g, b / a * 100, b]).filter(x => x[1] >= 0.5).sort((a, b) => b[1] - a[1]), W = plain(read()), name = g => W.goods.find(x => x.id === g).name, loud = B.filter(b => sh(b.r) > 5);
    fs.writeFileSync(new URL('silence.md', import.meta.url), `# Кто молчит на дорогах Луны и что от этого в мире

Статус: **v2, 26 декабря 2026, предложение Клода.** Собрано \`silence.mjs\`, руками не править. **Первая версия, от 03:30, снята:** в ней вывод был зашит в формулы. Премия не входила в выбор водителя, а посту
записывали проверки, которых он не делал. Нашёл это отдельный проверяющий.

Лёша 26 декабря решил: позывной говорит только, кто едет, а страховку груза вводим. Физика и приборы лежат в [«Вол» говорит и молчит](https://github.com/another-worlds/cascade/blob/claude/2026-12-26-ox-signatures/docs/design/things/ox-signals.md).

## Главное

**Пока на дороге есть пост, молчат единицы, и мир этого не замечает.** Даже совсем без страховки замолкает ${n(sh(none), 1)} % рейсов. Молчание бережёт половину возможного налёта, а проверка отнимает у водителя полчаса, и полчаса дороже: налёт редок, а пост видит семь машин из
десяти.

**Дорогу держит говорящей любое из двух: пост или почти полная страховка со сбором со всех.** Нужно потерять оба, чтобы замолчали.

| Поста нет, а страховка | Возвращает | Молчат, % рейсов | Налётов за 60 суток | Рудник в захвате, сут |
| --- | --- | --- | --- | --- |
${N.map(a => `| ${a.w === 'никто' ? 'никакой' : 'платят ' + a.w} | ${a.w === 'никто' ? '–' : n(a.s * 100) + ' %'} | ${n(sh(a.r), 1)} | ${n(mean(a.r, x => x.raids))}${sign(a.r, 'raids')} | ${n(mean(a.r, x => x.held), 1)}${sign(a.r, 'held')} |`).join('\n')}

**Эта таблица наполовину арифметика.** Если поста нет, а грабёж возвращают целиком, молчать незачем при любом риске: ноль получился бы в любом мире. Из мира взято только, сколько рейсов вообще едет опасной дорогой. Возвращать всё не обязательно: проверяющий
пробовал 80 %, и молчат по-прежнему 0, а при 75 % уже 4,2 % рейсов (четыре мира).

**Молчащих грабят реже.** Без поста и страховки налётов меньше в каждом мире: ради этого и молчат. Проигрывает не возчик, а тот, кому нужно знать, кто едет.

Половины возврата уже мало. А страховка, за которую платит только говорящий, не держит ничего: сбор съедает весь её смысл. **Почему всё так хрупко:** с рейса на кону меньше кредита, поэтому хватает и слабого поста.

| Кто платит страховку | Сколько возвращает | Молчат, % рейсов | Пост занят, % | Налётов за ${DAYS} суток | Рудник в захвате, сут | Металла, т в сутки | Платят и получают, кр в сутки |
| --- | --- | --- | --- | --- | --- | --- | --- |
${A.map(a => `| ${a.w} | ${n(a.s * 100)} % | ${n(sh(a.r), 1)} | ${n(mean(a.r, x => x.busy) * 100)} | ${n(mean(a.r, x => x.raids))}${sign(a.r, 'raids')} | ${n(mean(a.r, x => x.held), 1)}${sign(a.r, 'held')} | ${n(mean(a.r, x => x.metal))} | ${n(mean(a.r, x => x.premium / DAYS))} и ${n(mean(a.r, x => x.back / DAYS))} |`).join('\n')}

По ${WORLDS} мирам, в скобках в скольких больше и меньше, чем в первой строке. Порог записан до прогона: 15 миров из 20 в одну сторону. Захвата не сдвинуло ничего. Налётов на пятнадцать миров меньше в одной строке из пяти: при стольких сравнениях это случай, смысла за ним
нет.

**Кто замолкает без страховки:** ${goods.length ? goods.map(([g, p]) => `${name(g)} ${n(p, 1)} % своих рейсов`).join(', ') : 'никто заметно'}. Это дорогой груз на опасной дороге.

## Что должно случиться, чтобы замолчали все

Страховки нет, и сдвинута одна догадка. По ${HALF_W} миров.

| Что другое | Молчат, % рейсов | Пост занят, % | Налётов | Рудник в захвате, сут |
| --- | --- | --- | --- | --- |
${B.map(b => `| ${b.t} | ${n(sh(b.r), 1)} | ${n(mean(b.r, x => x.busy) * 100)} | ${n(mean(b.r, x => x.raids))}${sign(b.r, 'raids')} | ${n(mean(b.r, x => x.held), 1)}${sign(b.r, 'held')} |`).join('\n')}

## Зачем тогда страховка

- **Она нужна тому, кто везёт, а не дороге.** Налёт на модули отнимает 4 680 кр, это месяц зарплаты водителя. Страховка превращает такую беду в ${n(mean(base, x => x.premium / x.trips), 1)} кр с рейса.
- **Платить должны все рейсы.** Пока пост на месте, разницы нет. Но если он пропадёт, держать дорогу будет только сбор со всех: платишь всё равно, а получишь, только если говорил.
- **Молчание в игре это поступок, а не привычка мира.** Безымянная точка редка, поэтому её видно, и за ней сразу едут.

## Что взять игре

| Поле | Предлагаю | Почему |
| --- | --- | --- |
| Страховка груза | сбор со всех рейсов, около ${n(mean(base, x => x.premium / x.trips), 1)} кр в среднем; возвращает всё, если позывной был включён | касса сходится сама |
| Сколько молчащих на дорогах без игрока | не больше одной машины в сутки, с модулями или деталями | ${n(mean(none, x => x.silent) / DAYS, 1)} рейса в сутки по счёту, если страховки нет |
| Пост | проверяет каждую точку, которую видит и на которую есть экипаж, 45 минут | этим он и держит дорогу говорящей |
| Тихие дороги | только если вместе пропали пост и страховка | одного из двух мало: в счёте держит и то, и другое |

## Чего здесь нет и что догадка

- **Догадки:** сколько бережёт молчание, сколько длится проверка, во что водитель ценит час. Семьдесят процентов дорог взяты со страницы «Вола».
- Водитель, которого продали, молчит и при страховке: деньги вернут, а его нет. Этого в счёте нет.
- Тепло и радар в счёт не входят: точку видно всегда. Лодки в небе здесь говорят все.
`);
    console.log('silence.md: without insurance', n(sh(none), 2), '%;', B.map(b => `${b.t}: ${n(sh(b.r), 1)} %, held ${n(mean(b.r, x => x.held), 1)}${sign(b.r, 'held')}`).join('; '));
  } else console.log('need all three: silence.mjs cases, try, nopost');
}
