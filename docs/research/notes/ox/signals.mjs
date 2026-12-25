// What «Вол» gives away: horizon, heat, radar, name, and what silence costs (docs/design/things/ox-signals.md).
// Limits were set before the run: the answer must be able to say that silence pays, or that heat hides nothing.
// [game] numbers of the game or of docs/world (branch claude/2026-12-25-world-model, 96c26b88), [src] a source on the page, [guess] ours.
// Run: node docs/research/notes/ox/signals.mjs
const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '), say = (...a) => console.log(...a);
const RM = 300e3, SB = 5.67e-8, SUN = 1361, V = 18; // radius of the Moon, speed on the road [game]
const see = (a, b) => (Math.sqrt(2 * RM * a) + Math.sqrt(2 * RM * b)) / 1000, H = 3.2; // height of the roof [game]

say('1. Горизонт гладкой Луны, км; в округе решают холмы, см. signal-bake.mjs');
for (const [k, a] of [['мачта 50 м «Кордона» [догадка модели мира]', 50], ['мачта 26 м «Рудного-7»', 26], ['другой «Вол», глаз на крыше', H], ['багги «Ржавых», 1,8 м', 1.8], ['человек на ногах, 1,7 м', 1.7]]) say(`   ${k}: ${n(see(a, H), 1)}`);
const meet = see(H, H); say(`   встречный «Вол» появляется за ${n(meet * 1000 / (2 * V))} с до встречи`);
const ridge = (d1, d2, mast = 50) => mast - (mast - H) * d1 / (d1 + d2); say(`   гряда в 2 км от мачты 50 м закрывает «Вола» в 1 км за ней, если она не ниже ${n(ridge(2000, 1000) + 2000 * 1000 / 2 / RM * -1, 0)} м`);

say('2. Тепло. Земля и борт «Вола», К');
const ground = e => e > 0 ? Math.max(100, (0.88 * SUN * Math.sin(e) / 0.95 / SB) ** 0.25) : 100; // 100 K at night, almost 400 K at noon [src: Diviner]
const heat = 60; // W/m2 through the skin: 3.6 kW of losses on 60 m2, see ox.mjs [count of guesses]
const side = (e, sun) => ((0.5 * SUN * (e > 0 && sun ? Math.abs(Math.cos(e)) : 0) + 0.88 * 0.5 * 0.95 * SB * ground(e) ** 4 + heat) / 0.88 / SB) ** 0.25;
const rad = Math.PI / 180, DAY = 120; // minutes of the game day, Alex 25.12
for (const d of [-20, 5, 15, 30, 45, 60, 90]) say(`   солнце ${n(d)}°: земля ${n(ground(d * rad))}, борт на солнце ${n(side(d * rad, true))}, борт в тени ${n(side(d * rad, false))}`);
const lost = { true: 0, false: 0 }, at = { true: [], false: [] }; for (let m = 0; m < 60; m += 0.05) { const e = Math.PI * m / 60; for (const s of [true, false]) if (Math.abs(ground(e) - side(e, s)) < 10) { lost[s] += 0.05; at[s].push(m); } }
const span = a => { const o = []; for (const x of a) (o.length && x - o.at(-1)[1] < 0.2) ? o.at(-1)[1] = x : o.push([x, x]); return o.map(([a, b]) => `${n(a, 1)}–${n(b, 1)}`).join(' и '); };
say(`   сливается с землёй, разница меньше 10 К: борт на солнце ${n(lost.true, 1)} мин за день (${span(at.true)} мин от восхода), борт в тени ${n(lost.false, 1)} мин (${span(at.false)}); день 60 минут из ${DAY}`);

const mass = 400, c = 500, rise = 40, watts = 3600; // kg of units and frame that warm up, J/(kg K) of metal, K that they may gain [guess]; heat of the machine on the road, see ox.mjs
say(`   крышки радиатора закрыты: до перегрева ${n(mass * c * rise / watts / 60)} мин; борт при этом всё так же теплее ночной земли`);

say('3. Что различит тепловизор с точкой 0,1 мрад [догадка], «Вол» спереди 3,0 м');
for (const [k, c] of [['что-то есть', 1], ['грузовик, а не багги', 4], ['именно «Вол»', 6.4]]) say(`   ${k}: ${n(3.0 / (2 * c * 1e-4) / 1000, 1)} км`); // 1, 4 and 6.4 line pairs [src]
say(`   номер на двери, буква 0,28 м: ${n(0.28 * 143)}–${n(0.28 * 343)} м; на крыше, 0,63 м: ${n(0.63 * 143)}–${n(0.63 * 343)} м`);

say('4. Радар. Грузовик 200 м² [источник], дальность по нему 20 км [догадка]');
const R0 = 20, hor = see(50, H); for (const k of [10, 100, 1000]) say(`   отражает в ${k} раз меньше: ${n(R0 / k ** 0.25, 1)} км`); say(`   чтобы радар видел ближе горизонта ${n(hor, 1)} км, отражать надо в ${n((R0 / hor) ** 4)} раза меньше`);

say('5. Рейс: сколько стоит разговор, кр');
const p = (danger, value, tip = 1) => danger * 0.0009 * 1 * Math.min(3, value / 600) * tip; // chance of a raid per trip, hunger 1 [game model, guesses]
const PRICE = { 'железная руда': 16.7, 'сплав': 120, 'детали': 400, 'модули': 1300 }, CAP = 7.2, HALF = 0.5, QUIET = 0.5; // price per tonne, tonnes, share taken [model]; silence halves the chance [guess]
for (const [g, c] of Object.entries(PRICE)) { const val = c * CAP, take = val * HALF; for (const tip of [1, 8]) { const loud = p(3, val, tip) * take, quiet = loud * QUIET; say(`   ${g}${tip > 1 ? ', час рейса продали' : ''}: груз ${n(val)}, налёт на ${n(p(3, val, tip) * 1000, 1)} рейсов из 1000, ждём потерь ${n(loud, 1)}, молчание бережёт не больше ${n(loud - quiet, 1)}`); } }
for (const back of [1, 0.75, 0.5, 0.25, 0]) { const l = p(3, 2880, 8) * 2880 * HALF; say(`   детали, час продали, страховка [догадка] возвращает ${n(back * 100)} % отнятого, и только говорящему: он теряет ${n(l * (1 - back), 1)}, молчащий ${n(l * QUIET, 1)}`); }
say(`   порог: молчать по деньгам выгодно, когда страховка возвращает меньше ${n((1 - QUIET) * 100)} %; за один налёт на детали отнимают ${n(2880 * HALF)} кр`);

say('6. Сколько молчание стоит посту');
const trips = 208 + 133 + 86.7 + 55.1 + 51.6 + 50.8 + 50.3 + 47.2 + 46, crews = 2, hours = 0.75; // the nine busiest roads, trips a day [model]; two crews of «Кордон», 45 minutes a check [guess]
for (const s of [0.01, 0.03, 0.05, 0.1]) { const c = trips * s, busy = c * hours / (crews * 24); say(`   молчит ${n(s * 100)} % рейсов: ${n(c)} проверок в сутки, экипажи заняты ${n(busy * 100)} % времени`); }
say(`   рейсов в сутки на девяти главных дорогах ${n(trips)}; посту не остаётся никого при ${n(crews * 24 / hours / trips * 100, 1)} %`);
