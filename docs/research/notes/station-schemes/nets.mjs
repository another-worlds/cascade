// Pipes, fuelling points, ways of machines, trains and the thirty sections of the gate station, 25.12.2026, after the words of Alex of 15:34 and 15:55.
// No imports: the dispatcher page takes this file as it is. y is km from the bow, x is km to starboard. Every number without a source is a guess by Claude.
// The volume is approved by Alex («Да, числа берём»): VOLUME. All the rest is counted from it and from stations.json.
export const VOLUME = {inside: 2300000, top: 200000, giants: 10, cassettes: 8000, all: 164000, berths: 15, shipWater: 822000, power: 22000, train: 55000, sections: 30, km: 2};
// The first guesses stood here before the first run; when the review of practice came (ПВ-085), they were made STRICTER by it, never softer, and the plan was changed to fit
export const LIMITS = {
  speed: 2.4, small: 1.5, speedOut: 3,     // m/s in a main of 1.5 m and wider, in a smaller pipe, and with one string out (the flushing speed of an airport)
  hammer: 10,                              // bar over the working pressure when a valve closes [guess]
  repair: 8,                               // hours to mend a torn main [guess]: the tanks at the consumers must last
  load: .8, loadOut: 1, burst: 1.3,        // posts, roads, trains: at the peak; with one channel out; the worst five minutes against the mean of the hour
  walk: 1000,                              // m from a stop to the farthest door of a section along the station
  alone: 3,                                // days a cut-off section lives on its own
  platform: 1.1, platformOut: 2.2, edge: 1.4,          // persons to a square metre of a platform, usual and when a train stands; a third of the crowd stands on a quarter of the length
  cross: 10,                               // minutes a train of carts may stand behind a tug: a shuttle stays 25, the baggage must be in time
};
export const vmax = (d) => d >= 1.5 ? LIMITS.speed : LIMITS.small;
export const SHIPS = {giant: [10, null], feeder: [64, 300], shuttle: [720, 15], own: [720, 2], trader: [360, 2], tug: [130, 2]};          // calls a day, tonnes of water for one call; the giant takes what is left of the approved 822 000 t
export const giantWater = (V = VOLUME) => (V.shipWater - Object.values(SHIPS).reduce((a, [n, w]) => a + (w ? n * w : 0), 0)) / V.giants;
// what flows. d: how the belt on the pipe looks, the canon of the report of 24 December
export const KINDS = {
  water: ['вода кораблям', '#4aa3e8', 'толстая труба, синий пояс'], drink: ['питьевая вода', '#8fd3ff', 'двойной тонкий синий пояс'], fuel: ['топливо машин', '#a78bfa', 'фиолетовый пояс'],
  heat: ['тепло', '#ef6a5b', 'красный пояс, рядом обратная с серым'], air: ['воздух', '#e4ebf0', 'белый пояс'], waste: ['стоки', '#a98f5f', 'бурый пояс'],
};
// ---------------------------------------------------------------- the sections
const ZONE = [[1, 1, 'gate', 'Вход'], [2, 4, 'under', 'Нижний город, пит-стоп, террасы'], [5, 5, 'bazaar', 'Базар'], [6, 6, 'piers', 'Пирсы'], [7, 9, 'town', 'Город'], [10, 14, 'cargo', 'Груз'], [15, 16, 'tanks', 'Баки'], [17, 23, 'yard', 'Верфь и заводы'], [24, 26, 'spare', 'Запас'], [27, 30, 'power', 'Энергия']];
//        who lives there, thousands; who comes to work a day, thousands; share of the power
const LOAD = {gate: [2, 8, 1], under: [330, 10, 2.5], bazaar: [330, 14, 2.5], piers: [330, 22, 4.5], town: [217, 0, 8], cargo: [2, 26, 7.5], tanks: [2, 14, 4.5], yard: [2, 34, 3.5], spare: [.5, 4, .75], power: [1, 11, 1.5]};
export const START = {gate: 6, under: 6, bazaar: 6, piers: 6, town: 8, cargo: 6, tanks: 6, power: 6, yard: 7, spare: 7};          // the first of three shifts, eight hours each
export function sections() {
  const L = []; for (const [a, b, id, name] of ZONE) for (let n = a; n <= b; n++) { const [home, jobs, p] = LOAD[id]; L.push({n, id, name, y: [2 * n - 2, 2 * n], home: home * 1000, jobs: jobs * 1000, p}); }
  const P = L.reduce((a, s) => a + s.p, 0), H = L.reduce((a, s) => a + s.home, 0), all = VOLUME.inside; for (const s of L) { s.mw = VOLUME.power * s.p / P; s.home = Math.round(s.home / H * all / 100) * 100; s.shift = s.jobs / 3; const m = s.home + s.shift + (s.id === 'town' ? VOLUME.top / 3 : 0); s.people = m;
    s.o2 = m * .84 / 1000; s.drink = m * .2; s.makeup = s.drink * .02; s.food = m * 1.8 / 1000; s.hot = s.mw / (4.186 * 60); s.belly = s.mw * 1e6 / 766 / 1e6; s.beds = Math.ceil(s.shift * .25 / 50) * 50; s.crew = 380 + Math.round(m / 400) * 1; }          // hot: m3/s at 60 degrees; belly: km2 of plates at 350 K that throw the heat out; crew: those who are there round the clock
  return L;
}
// ---------------------------------------------------------------- the pipes of water for ships: two strings on two heights, bridges through the rings
export const VALVE = {every: 500, close: 45, ball: 500, wave: 1200};          // m between valves; s to close one, slowly, as big ones are closed; m between the balls that take the blow of the water; m/s of the pressure wave
export const HOSE = (bore) => bore < 300 ? 4 : 8;          // m/s in a hose, in an arm (an arm may do 11)
export const DIAM = (y) => y < 19 ? .6 : y < 21 ? 1.1 : y < 23 ? 1.5 : y < 25 ? 1.8 : y < 27 ? 2.1 : y < 33 ? 2.3 : .4;          // the main grows towards the tanks: every pair of giants adds its share
const area = (d) => Math.PI * d * d / 4;
export const tph = (d, v) => area(d) * v * 3600;          // tonnes an hour
export function water() {
  const N = {}, E = [], C = [], put = (id, x, y, o = {}) => { N[id] = {id, x, y, ...o}; return id; }, join = (a, b, d, name, o = {}) => E.push({id: `${a}-${b}`, a, b, d, name, ...o});
  for (let y = 2; y <= 56; y++) { put('D' + y, 1.45, y); put('S' + y, -3.06, y); }          // a node at every kilometre
  for (let y = 2; y < 56; y++) { join('D' + y, 'D' + (y + 1), DIAM(y), 'палубная нитка', {string: 'D'}); join('S' + y, 'S' + (y + 1), DIAM(y), 'бортовая нитка', {string: 'S'}); }
  for (const [y, d, nm] of [[2, .4, 'малое кольцо м1'], [14, .6, 'кольцо А'], [17, .6, 'малое кольцо м2'], [28, 2.3, 'малое кольцо м3'], [33, 2.3, 'малое кольцо м4'], [39, .4, 'кольцо Б'], [53, .4, 'малое кольцо м5']]) join('D' + y, 'S' + y, d, 'перемычка, ' + nm, {bridge: 1});
  put('A', -.6, 29.6, {tank: 1, name: 'баки А'}); put('B', .4, 31.4, {tank: 1, name: 'баки Б'});
  for (const [t, y] of [['A', 29], ['A', 30], ['B', 31], ['B', 32]]) { join(t, 'D' + y, 2.3, 'выход из баков', {out: 1}); join(t, 'S' + y, 2.3, 'выход из баков', {out: 1}); }
  const take = (id, name, x, y, day, peak, hours, prio, from, d) => { put(id, x, y, {use: 1, name}); C.push({id, name, day, peak, hours, prio}); for (const f of from) join(f, id, d, 'отвод: ' + name, {branch: 1}); };          // hours: what its own tank holds
  const g = giantWater(); for (let i = 0; i < 5; i++) take('G' + i, `гиганты, секция ${10 + i}`, .15, 19 + 2 * i, g * 2, 1.2, 6, 5, [`D${19 + 2 * i}`, `S${19 + 2 * i}`], 1.0);
  take('P', 'пирсы челноков', .1, 11, 10800, 1.43, 10, 2, ['D11', 'S11'], .4); take('Z', 'базар', 0, 8, 720, 1.43, 10, 4, ['D8', 'S8'], .25); take('H1', 'гаражи, правый борт', 2.7, 5, 1080, 1.43, 10, 3, ['D5'], .25); take('H2', 'гаражи, левый борт', -2.4, 9, 360, 1.43, 10, 3, ['S9'], .25);
  take('F1', 'фидеры, ворота 1–8', -2.4, 20, 6400, 1.2, 10, 4, ['S20'], .4); take('F2', 'фидеры, ворота 9–16', -2.4, 23, 6400, 1.2, 10, 4, ['S23'], .4); take('F3', 'фидеры, ворота 17–24', -2.4, 26, 6400, 1.2, 10, 4, ['S26'], .4);
  take('U', 'буксиры и спасатели', -2.4, 2, 260, 1.43, 24, 1, ['S2'], .15); take('T', 'долив в секции города', .2, 15, 10000, 1.2, 72, 1, ['D15', 'S15'], .4); take('Y', 'верфь: проверка корпусов водой', .5, 42, 3000, 1.2, 24, 6, ['D42', 'S42'], .3); take('E', 'долив энергии', 0, 55, 500, 1, 72, 1, ['D55', 'S55'], .2);
  return {N, E, C};
}
/** who gets how much an hour when some pipes are torn. The first in need is served first. The water runs at the usual speed while it can, faster only when that is not enough */
export function solve(G, torn = new Set()) {
  const U = {}, adj = {}, cap = {}; for (const e of G.E) { (adj[e.a] ??= []).push([e.b, e, 1]); (adj[e.b] ??= []).push([e.a, e, -1]); U[e.id] = 0; }          // U: t/h, plus means from a to b
  const need = Object.fromEntries(G.C.map((c) => [c.id, c.day / 24 * c.peak])), got = Object.fromEntries(G.C.map((c) => [c.id, 0]));
  for (const v of [vmax, () => LIMITS.speedOut]) {
    for (const e of G.E) cap[e.id] = torn.has(e.id) ? 0 : tph(e.d, v(e.d));
    for (const c of [...G.C].sort((a, b) => a.prio - b.prio)) for (let n = 0; n < 80 && need[c.id] - got[c.id] > .01; n++) {
      const from = {[c.id]: null}, Q = [c.id]; let end = null; while (Q.length && !end) { const a = Q.shift(); for (const [b, e, s] of adj[a]) if (!(b in from) && cap[e.id] + s * U[e.id] > .01 && !G.N[b].use) { from[b] = [a, e, s]; if (G.N[b].tank) { end = b; break; } Q.push(b); } }
      if (!end) break; let m = need[c.id] - got[c.id]; for (let p = end; from[p]; p = from[p][0]) m = Math.min(m, cap[from[p][1].id] + from[p][2] * U[from[p][1].id]); for (let p = end; from[p]; p = from[p][0]) U[from[p][1].id] -= from[p][2] * m; got[c.id] += m; }          // the way goes from the tank to the guest, so it is walked back
  }
  return {need, got, F: U, speed: (e) => Math.abs(U[e.id]) / 3600 / area(e.d)};
}
// ---------------------------------------------------------------- the points where a ship or a machine drinks
// size: mm of the bore; arms: hoses or arms that work together; stay: minutes the guest stands; t: tonnes for one guest
export const POSTS = [
  {id: 'R1', name: 'Р1, техника на палубе', kind: 'fuel', bore: 25, arms: 1, t: .12, stay: 6, hand: 'пистолет на шланге, держит один человек', where: 'стойка у стоянки, у склада пирсов, у грузовой дороги'},
  {id: 'R2', name: 'Р2, свой корабль и торговец', kind: 'water', bore: 60, arms: 1, t: 2, stay: 11, hand: 'шланг из люка в полу, один человек, замок в четверть оборота', where: 'люк у каждой площадки базара и в каждом гараже'},
  {id: 'R3', name: 'Р3, челнок', kind: 'water', bore: 100, arms: 2, t: 15, stay: 25, hand: 'два шланга на тележке, один человек и рычаг', where: 'люк у каждого места пирсов'},
  {id: 'R4', name: 'Р4, фидер', kind: 'water', bore: 150, arms: 2, t: 300, stay: 370, hand: 'стрела на стене, двое', where: 'в раме ворот, вместе с рельсами кассет'},
  {id: 'R5', name: 'Р5, гигант', kind: 'water', bore: 400, arms: 3, t: null, stay: 1470, hand: 'три стрелы из пола, ведёт машинист из будки', where: 'у каждого из 15 мест, под брюхом'},
  {id: 'R6', name: 'Р6, танкер отдаёт', kind: 'water', bore: 600, arms: 8, t: null, stay: 360, hand: 'восемь стрел, ведут из будки, рядом стоит человек с кнопкой', where: 'два места снаружи у баков'},
];
export const TANKERS = 3, STORE = 24.5e6;          // tankers a day; tonnes in the twelve balls of shape.mjs
// the cassettes of the giants do not touch the deck: four openings under every berth, a clip of 24 goes straight down and leaves a layer of 8 on floor А, on floor Б and on a raft of the river at the bottom (clip.mjs, accepted 26.12)
export const PIT = {u: 100, v: 60, h: -90, floors: [-28, -57], river: {rafts: 240, places: 675}};          // the open trench of a berth, metres; rafts an hour of the eight berths of one side, places an hour
export const CLIP = {block: 24, hoists: 4, cycle: 5, work: 22};          // cassettes in a clip; hoists at a berth; minutes for one clip there and back; hours of work of the 24.5 a giant stands
// ---------------------------------------------------------------- the machines of the deck
// w, l: m; lane: m for one row; turn: m of the outer wheel; v: km/h; load: t
export const MACHINES = [
  {id: 'M1', name: 'поезд тележек', w: 2.5, l: 26, lane: 4, turn: 9, v: 20, load: 12, does: 'багаж, еда, вода в бутылях, коробки', way: 'малая дорога'},
  {id: 'M2', name: 'погрузчик', w: 3, l: 7, lane: 5, turn: 8, v: 15, load: 25, does: 'одна кассета: снять, поставить на весы', way: 'малая дорога и площадки'},
  {id: 'M3', name: 'кассетовоз', w: 4, l: 16, lane: 6, turn: 16, v: 22, load: 50, does: 'две кассеты, едет сам, без человека', way: 'грузовая дорога, за линией людей нет'},
  {id: 'M4', name: 'буксир с кораблём', w: 8, l: 95, lane: 48, turn: 70, v: 8, load: 400, does: 'челнок или торговец: из пирсов в яму', way: 'красная полоса, 48 м пустого места под крылья'},
  {id: 'M5', name: 'гусеничная платформа', w: 36, l: 42, lane: 60, turn: 90, v: 1.6, load: 3000, does: 'секция корпуса, обойма кассет, упавший корабль', way: 'широкий путь у грузовой дороги, вся остальная техника стоит'},
];
// roads of the deck: class it is made for, km of the axis [x, y], rows both ways, peak: machines an hour in the fullest hour
export const WAYS = [
  {id: 'cross', name: 'Поперечная дорога порта', cls: 'M1', rows: 4, peak: 146, line: [[-1.19, 9.62], [1.19, 9.62]]},
  ...[.95, .35, -.35, -.95].flatMap((p, i) => [-1, 1].map((e) => ({id: `pier${i}${e > 0 ? 'r' : 'l'}`, name: `Дорога пирса ${['В8–14', 'В1–7', 'Г1–7', 'Г8–14'][i]}`, cls: 'M1', rows: 2, peak: 42, line: [[p + e * .17, 9.64], [p + e * .17, 11.36]]}))),
  {id: 'podium', name: 'Дорога под лицом подиума', cls: 'M1', rows: 2, peak: 60, line: [[-1.15, 11.36], [1.15, 11.36]]},          // no dead ends: a road longer than 46 m must not end blindly, and when a road of a pier is closed for long the carts go round here
  {id: 'scale1', name: 'К весам', cls: 'M2', rows: 2, peak: 22, line: [[-.13, 8.93], [-.13, 9.6]]}, {id: 'scale2', name: 'От весов', cls: 'M2', rows: 2, peak: 22, line: [[.13, 8.93], [.13, 9.6]]},
  {id: 'towR', name: 'Красная полоса, правая', cls: 'M4', rows: 1, peak: 5, line: [[1.205, 3.0], [1.205, 11.4]]}, {id: 'towL', name: 'Красная полоса, левая', cls: 'M4', rows: 1, peak: 3, line: [[-1.205, 7.95], [-1.205, 11.4]]},
  {id: 'towC', name: 'Красная поперечина', cls: 'M4', rows: 1, peak: 8, line: [[-1.205, 9.668], [1.205, 9.668]]},          // the own lane of the stretcher, 48 m nearer to the piers than the cross road (Alex said yes, 25.12, 21:51): it closes one road of a pier at a time, the cross road stays open
  {id: 'freight', name: 'Грузовая дорога', cls: 'M3', rows: 4, peak: 85, line: [[0, 17.7], [0, 46.8]]}, {id: 'townfeed', name: 'К грузовым воротам города', cls: 'M3', rows: 2, peak: 5, line: [[0, 17.7], [-.6, 17.3], [-.6, 16.6]]}, {id: 'bazfeed', name: 'Базар — груз', cls: 'M3', rows: 2, peak: 8, line: [[-1.1, 8.4], [-1.55, 9.4], [-1.55, 17], [-.1, 17.9]]},
  {id: 'crawl', name: 'Широкий путь', cls: 'M5', rows: 1, peak: .1, line: [[.32, 27.6], [.32, 28.0], [1.25, 28.5], [1.25, 32.6], [.3, 33.2], [.3, 46.8]]},
];
export const PARKS = [['стоянка тележек', -.5, 9.24, 'M1', 'R1'], ['стоянка погрузчиков', .72, 9.24, 'M2', 'R1'], ['стоянка кассетовозов', .3, 18.1, 'M3', 'R1'], ['стоянка кассетовозов', .3, 27.3, 'M3', 'R1'], ['гараж гусеничных платформ', 1.2, 33.6, 'M5', 'R1'], ['буксиры', -2.3, 1.7, 'M4', 'R1']];
// ---------------------------------------------------------------- the trains: the platform of the city, a frame with three gates and changeable rooms
export const TRAIN = {long: 62.4, roomy: 1686, dense: 2586, gates: 3, boxes: 15, box: 4, dwell: 45, headway: 110, source: 'docs/design/city-update/transit.md, ветка claude/2026-12-25-city-schemes'};
export const LINES = [
  {id: 'slow', name: 'Линия 1, все секции', every: 1, vmax: 40, depth: -.06}, {id: 'fast', name: 'Линия 2, скорая', stops: [1, 3, 6, 8, 10, 12, 14, 16, 19, 22, 28], vmax: 80, depth: -.09}, {id: 'spare', name: 'Запасной путь, ночью груз', every: 1, vmax: 40, depth: -.12},
];
// where the train meets the rest: section, what is there
export const MEETS = [[1, 'буксиры, спасатели, карантин'], [3, 'пит-стоп, гаражи: лифт прямо в яму'], [5, 'базар, весы'], [6, 'пирсы: зал под лицом подиума, 12 лифтов наверх'], [7, 'кольцевая линия в большом кольце А'], [8, 'город, восемь шахт вниз'], [10, 'гиганты 1–3, экипажи, склад города'], [12, 'гиганты 7–9, фидеры'], [14, 'гиганты 13–15, сортировка'], [16, 'баки, посты танкеров'], [19, 'цеха, склад деталей'], [22, 'стапели, кран кольца Б'], [28, 'реакторы']];
const trip = (km, v) => { const d = km * 1000, a = 1.3; return d > v * v / a ? d / v + v / a : 2 * Math.sqrt(d / a); };
export function minutes(from, to) {          // the quicker of the slow line and the fast one with one change, between sections, without waiting
  const slow = (a, b) => Math.abs(a - b) * (trip(2, 40) + TRAIN.dwell) / 60, F = LINES[1].stops; let best = slow(from, to);
  for (const a of F) for (const b of F) { const i = F.indexOf(a), j = F.indexOf(b); let s = 0; for (let k = Math.min(i, j); k < Math.max(i, j); k++) s += trip((F[k + 1] - F[k]) * 2, 80) + TRAIN.dwell; best = Math.min(best, slow(from, a) + s / 60 + slow(b, to) + (a === from ? 0 : 1) + (b === to ? 0 : 1)); } return best;
}
/** how many people an hour cross the border after section n, one way, when the shifts of an hour come in the ninety minutes before it */
export function commute(hour) {
  const S = sections(), H = S.reduce((a, s) => a + s.home, 0), out = Array(31).fill(0), back = Array(31).fill(0), on = {};
  for (const w of S) { const h0 = START[w.id], go = [0, 8, 16].map((d) => (h0 + d) % 24), inn = go.some((h) => { const u = (h - hour + 24) % 24; return u > 0 && u <= 1.5; }), off = go.some((h) => { const u = (hour - h + 24) % 24; return u >= 0 && u < 1.5; }); if (!inn && !off) continue;
    for (const s of S) { if (s.n === w.n) continue; const m = w.shift / 1.5 * s.home / H, a = Math.min(s.n, w.n), b = Math.max(s.n, w.n), dir = w.n > s.n; if (inn) { on[s.n] = (on[s.n] ?? 0) + m; for (let i = a; i < b; i++) (dir ? out : back)[i] += m; } if (off) { on[w.n] = (on[w.n] ?? 0) + m; for (let i = a; i < b; i++) (dir ? back : out)[i] += m; } } }
  const T = [.35, .22, .15, .15, .25, .6, 1.2, 1.85, 1.6, 1.0, .85, 1.0, 1.35, 1.2, .95, .95, 1.2, 1.75, 1.9, 1.6, 1.35, 1.15, .85, .55][Math.floor(hour)], town = (VOLUME.inside + VOLUME.top) * 2.5 * .12 / 24 * T;          // the trips inside the city: an eighth of them takes the long train, three sections on the average
  for (let i = 2; i <= 8; i++) { const m = town * 3 / 8 / 2; out[i] += m; back[i] += m; } for (let n = 2; n <= 9; n++) on[n] = (on[n] ?? 0) + town / 8;
  return {out, back, on};
}
// ---------------------------------------------------------------- the platforms of the trains
/** a shift does not leave evenly: six of ten come to the platform in the first twenty minutes, the rest within an hour and a half. A train comes already full of those who got on before */
const leave = (u) => u < 0 || u >= 90 ? 0 : u < 20 ? .6 / 20 : .4 / 70, come = (u) => u <= 0 || u > 90 ? 0 : u <= 40 ? .6 / 40 : .4 / 50;          // share of the shift a minute; u: minutes after the end, before the start
export const POST7 = {passages: 6, refuge: 2};          // passages between the two sides of a section, one in 375 m; square metres for a person in the shelter
export const PLATFORM = {l: 125, w: 14};          // m, on one side of the track, two trains long
const memo = {};
/** train by train. Line 1 stops in every section, line 2 only at its eleven stops, the spare way runs like line 1 when it is asked to. min: minute of the day; o.spare: does the spare way carry people; o.stuck: [line, minute, minutes] a train that stands and closes its line */
export function platforms(min, o = {}) {
  const key = JSON.stringify([min, o]); if (memo[key]) return memo[key]; const S = sections(), H = S.reduce((a, s) => a + s.home, 0), Q = Array(31).fill(0), T0 = min * 60 - 9000, T1 = min * 60, leg = (km, v) => km * 1000 / v + v / 1.3, FAST = LINES[1].stops, runs = [], got = {}, left = Array(31).fill(0); let sent = 0, worst = 0;
  const stops = {slow: [...Array(21)].map((_, i) => 30 - i), fast: [...FAST].reverse().filter((n) => n >= 10)}, kinds = ['slow', 'fast', ...(o.spare ? ['spare'] : [])], stuck = o.stuck;
  for (const k of kinds) for (let t = T0; t < T1 + 400; t += TRAIN.headway) { let s = t + (k === 'spare' ? 55 : k === 'fast' ? 30 : 0), on = 0; const L = stops[k === 'spare' ? 'slow' : k]; L.forEach((n, i) => { if (i) s += k === 'fast' ? leg((L[i - 1] - n) * 2, 80) + TRAIN.dwell : leg(2, 40) + TRAIN.dwell; runs.push({k, id: k + t, n, s}); }); }
  const held = {};          // a line that stands holds every train at a platform with its gates open: people go in and sit, the platform thins, the train fills
  if (stuck) for (const r of [...runs].sort((p, q) => p.s - q.s)) if (r.k === stuck[0] && r.s >= stuck[1] * 60 && r.s < (stuck[1] + stuck[2]) * 60) { if (!held[r.id]) { held[r.id] = r.n; runs.push({...r}); } r.s += stuck[2] * 60; }          // the first stop of each one is where it waits; then they go on one after another
  runs.sort((a, b) => a.s - b.s); let i = 0; const home = (n, t) => { const w = S[n - 1], m = t / 60; let v = 0; for (const d of [0, 8, 16]) v += w.shift * .75 * leave(((m - (START[w.id] + d) * 60) % 1440 + 1440) % 1440); return v / 60; };          // a quarter of the shift slept in the section or stays
  const on = {}, full = []; for (let t = T0; t <= T1; t += 5) { for (let n = 10; n <= 30; n++) Q[n] += home(n, t) * 5; while (i < runs.length && runs[i].s <= t) { const r = runs[i++], had = on[r.id] ?? 0, go = Math.min(Q[r.n], TRAIN.dense - had); Q[r.n] -= go; on[r.id] = had + go; if (r.s > T1 - 900 && Q[r.n] > 60) { full.push(r.n); left[r.n] = Math.max(left[r.n], Math.round(Q[r.n])); } if (r.s > T1 - 3600) worst = Math.max(worst, on[r.id] / TRAIN.roomy); if (r.n === 10 && r.s > T1 - 3600) sent += on[r.id]; } }
  const out = S.slice(9).reduce((a, w) => a + [0, 8, 16].reduce((b, d) => b + w.shift * .75 * come(((((START[w.id] + d) * 60 - min) % 1440) + 1440) % 1440 - 25), 0), 0), city = Array(31).fill(0); for (const s of S) if (s.n < 10) city[s.n] = (out * s.home / H + commute(min / 60).on[s.n] / 60 * .5) * TRAIN.headway / 60 / kinds.length;          // in the city they come evenly: who stands there waits for the next train
  return memo[key] = {home: Q, held: Object.fromEntries(Object.entries(held).filter(([, n]) => n >= 10).map(([id, n]) => [n, Math.round(on[id] ?? 0)])), city, load: Math.max(sent, out * 60) / (TRAIN.roomy * 3600 / TRAIN.headway * kinds.length), worst, full: [...new Set(full)].sort((a, b) => a - b), left, hour: Math.round(sent), out: Math.round(out * 60)};
}
// ---------------------------------------------------------------- where the count does not agree with the approved numbers. Nothing here is fitted: the difference is shown
export function diffs() {
  const V = VOLUME, big = V.giants * V.cassettes * 2, feed = 64 * 47, eat = 1800 + 154 + 240, peak = Math.max(...[...Array(48)].map((_, i) => { const c = commute(i / 2); return Math.max(...c.out, ...c.back); })), g = giantWater(), k = (v) => { const n = Math.round(v / 1000), d = n % 10, h = n % 100; return n.toLocaleString('ru-RU') + (d === 1 && h !== 11 ? ' тысяча' : d > 1 && d < 5 && (h < 12 || h > 14) ? ' тысячи' : ' тысяч'); };          // thousands
  return [
    {id: 'deck', name: 'Кассеты по палубе', took: `${k(big)} в сутки с гигантов и на них`, got: `краны и дорога прежнего плана тянули 6 тысяч: в ${Math.round(big / 6000)} раз меньше`, does: `кассеты гигантов на дорогу не выходят. Под каждым местом четыре проёма, обойма по ${CLIP.block} уходит прямо в склад. Дороге остались город наверху, базар и фидеры`},
    {id: 'whom', name: 'Кому столько кассет', took: `${k(big / 2)} в сутки привозят`, got: `станция сама берёт около ${(eat / 1000).toFixed(1).replace('.', ',')} тысячи, фидеры развозят ${(feed / 1000).toFixed(0)} тысячи`, does: `остальное, ${Math.round((1 - (eat + feed) / (big / 2)) * 100)} из каждых 100, уходит с гиганта на гигант. Чтобы развезти это фидерами, их нужно около ${Math.round(big / 2 / 47 / 100) * 100} в сутки, а не 64`},
    {id: 'tanker', name: 'Кто привозит воду', took: `${k(V.shipWater)} тонн в сутки`, got: `три танкера должны везти по ${k(V.shipWater / TANKERS)} тонн, в прежнем счёте было по 31 тысяче`, does: `танкер длиной 520 м столько вмещает, но лёд «Архипелага» посчитан на 93 тысячи тонн в сутки: ему нужно вырасти в девять раз`},
    {id: 'store', name: 'Запас воды', took: 'двенадцать шаров', got: `хватит на ${Math.round(STORE / V.shipWater)} дней, раньше выходило 260`, does: 'месяца достаточно: танкер опоздает, и никто не заметит. Шары оставляю'},
    {id: 'berths', name: 'Места гигантов', took: `${V.berths}`, got: 'на плане 16', does: 'шестнадцатое стоит под мойку и ремонт, гигантов в сутки по-прежнему 10'},
    {id: 'train', name: 'Поезд в час пик', took: `${k(V.train)} человек в час в одну сторону`, got: `по секциям выходит до ${k(peak)}`, does: `два пути везут ${k(TRAIN.roomy * 3600 / TRAIN.headway * 2)} в час в одну сторону, так что хватает и на это`},
    {id: 'giant', name: 'Сколько пьёт гигант', took: 'вода кораблям принята одним числом', got: `после мелких кораблей гиганту остаётся ${k(g)} тонн, в службах «Ворот» стояло 6`, does: 'груза в нём 8 000 кассет по 25 тонн, то есть 200 тысяч тонн. Воды выходит 40 % от груза: на правду похоже, но это только деление [догадка]'},
  ];
}
