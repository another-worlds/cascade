// The ice works «Ледник» as a territory: counts the place from the game's own coordinates and from
// what the world asks of it (run.json), checks it and draws sheets 2 and 3. node docs/world/water/place.mjs
import fs from 'node:fs';
import { read, plain } from '../model.mjs';
const url = p => new URL(p, import.meta.url), json = p => JSON.parse(fs.readFileSync(url(p), 'utf8'));
const place = json('../../../crates/cascade-core/data/mvp-region-places.json').icework, w = plain(read()), run = json('../run.json'), node = w.places.find(p => p.id === 'ice');
const S = Object.fromEntries(place.solids.map(s => [s.id, s])), spot = Object.fromEntries(place.spots.map(s => [s.id, s])), size = (s, i) => s.max[i] - s.min[i];
const N = {}; // ----- the numbers -----
const load = Object.fromEntries(run.lines.filter(l => l.at === 'ice').map(l => [l.line, l.t_day]));
N.ice = load.dig; N.water = load.pump; N.rock = load.dig * 0.05; N.trucks = run.trips.filter(t => t.a === 'ice' && t.ship === 'tank').reduce((a, t) => a + t.per_day, 0); N.supply = run.trips.filter(t => t.b === 'ice' && t.ship === 'truck').reduce((a, t) => a + t.per_day, 0);
N.gap_min = 1440 / N.trucks; N.fill_min = 6 * 5 / 60 + 2; N.arms = N.fill_min / N.gap_min / 2; N.arms_one = N.arms * 2; // six crates by 5 s, two minutes to drive in and couple
const tanks = [1, 2, 3, 4].map(i => S['tank_' + i]); N.tanks = tanks.reduce((a, s) => a + Math.PI / 4 * size(s, 0) * size(s, 2) * size(s, 1) * 0.93, 0); N.tank_days = N.tanks / N.water;
const blocks = ['ice_1', 'ice_2', 'ice_3', 'ice_4', 'ice_5', 'ice_6', 'ice_7'].map(k => S[k]); N.ice_left = blocks.reduce((a, s) => a + size(s, 0) * size(s, 1) * size(s, 2), 0) * 0.92; N.ice_days = N.ice_left / N.ice;
N.face = N.ice / 0.92 / (size(S.ice_1, 0) * size(S.ice_1, 1)); N.mw = N.water * 0.2 / 24;
const posts = { 'оператор насоса': 1, слесарь: 1, наливщик: 1, забойщик: 2, охранник: 1 }, need = Object.values(posts).reduce((a, b) => a + b, 0); N.crew = Math.ceil(need * 3 * 7 / 5) + 1; N.have = node.people;
const V = 1.2; // a walk in a suit, m/s, a guess
const P = { // paths of the people, metres in the place's own frame [x, z]
  filler: ['Наливщица', 'Нора Свен', '#2f7fb8', [[-58, -4], [-58, 5], [6, 5], [17, 5], [20, 9], [20, 28]], 'от шлюза к стойкам налива; смена принимает машину почти без передышки'],
  miner: ['Забойщики', 'Ким Арно, Лея Турк', '#b4561f', [[-58, -4], [-58, -1], [-17, -1], [-17, -36], [-24, -69]], 'между цехом и баком 1, под трубами, к забою; назад к чаю дважды за смену'],
  fitter: ['Слесарь', 'Борис Кант', '#7a4f9a', [[-50.4, -28.5], [-39, -28], [-38.5, -25], [-44.5, -21], [-41, -17], [-37.4, -17]], 'от полки с запчастями к муфте, фильтру и клапану насоса'],
  operator: ['Оператор насоса', 'Инга Соль', '#4b8b3b', [[-56.6, -12.4], [-51.3, -14.5], [-34.6, -14.6], [-24.4, -14], [-24.4, -30], [-46, -28.6]], 'обход раз в час: пульт, стояки, дробилка'],
  guard: ['Охранник', 'пост ворот', '#5b6b7a', [[-58, -4], [-58, 24], [-36, 45], [-6, 52]], 'от шлюза к посту, четыре часа на посту и смена'],
  driver: ['Водитель', 'экипаж водовоза', '#8a6d3b', [[-16, 31], [-34, 10], [-58, -4]], 'на стоянке ждёт рейс, пьёт чай в бытовке'],
};
const len = p => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
for (const k in P) { P[k].m = len(P[k][3]); P[k].s = P[k].m / V; }
const lane = { in: [[0, 71], [2, 52], [10, 42], [14, 34], [14, 8]], in2: [[2, 52], [22, 44], [26, 34], [26, 8]], out: [[14, 8], [14, 2], [26, -4], [40, 0], [44, 12], [40, 40], [12, 56], [4, 71]], rock: [[7, -61.5], [33, -61.5], [39, -52], [39, -4]] };
const near = (p, r) => Math.hypot(p[0] - r[0], p[1] - r[1]);
const checks = [
  [N.arms_one < 0.8, `один рукав сломан: второй занят на ${Math.round(N.arms_one * 100)} %`], [N.tank_days > 1, `баки держат ${N.tank_days.toFixed(1)} суток без насоса`],
  [N.have >= N.crew, `людей ${N.have}, на три смены с выходными нужно ${N.crew}`], [N.ice_days > 365, `льда в забое на ${Math.round(N.ice_days)} суток`],
  [place.rooms.filter(r => r.kind === 'airlock').length > 1, `шлюзов в цехе ${place.rooms.filter(r => r.kind === 'airlock').length}, для выхода при аварии нужно два`],
];
console.log(Object.entries(N).map(([k, v]) => `${k} ${(+v).toFixed(2)}`).join(', ')); for (const [ok, s] of checks) console.log((ok ? 'да  ' : 'НЕТ ') + s); for (const k in P) console.log(`     ${P[k][0]}: ${Math.round(P[k].m)} м, ${Math.round(P[k].s)} с`);

// ----- marks: [id, x, z, what it says, who reads it, from how far, letter height] -----
const M = [
  ['1', 0, 64, 'Имя над воротами', 'водитель на Ледовой дороге решает, туда ли свернул', 300, '1,2 м'],
  ['2', 14, 24, 'Номер рукава и огонь: горит тот, куда заезжать', 'водитель у ворот', 45, '60 см'],
  ['3', 14, 15.5, 'Стоп-черта и след рукава, косая штриховка', 'водитель ставит горловину под рукав; наливщица не стоит под ним', 8, '–'],
  ['4', 19.9, 26, 'Двойной синий пояс: питьевая вода', 'наливщица не путает с талой', 4, '6 см'],
  ['5', 7, 5, 'Переход: штриховка поперёк обеих полос', 'водитель сбрасывает ход, люди идут только здесь', 30, '–'],
  ['6', -38, -47, 'Штриховка под лентой: сверху падает лёд', 'забойщик обходит, а не срезает путь', 12, '–'],
  ['7', -0.8, -61, 'Круг стрелы станка, 9 м', 'забойщик ждёт за кругом, пока огонь не погас', 15, '–'],
  ['8', 0, -66, 'Черта обвала: ближе высоты стенки не стоять', 'забойщики; черту красят заново каждую неделю', 20, '–'],
  ['9', 1, -15.6, 'Номер бака и рейка уровня через метр', 'охранник и водители видят запас воды от ворот', 80, '50 см'],
  ['10', -22.7, -11.5, 'Номер стояка, пояс, стрелка потока', 'оператор закрывает нужный кран в дыму', 6, '8 см'],
  ['11', -39, -16.6, 'Ф, К, М на крышках насоса; красный ключ первым', 'слесарь: сначала обесточить, потом крышка', 3, '5 см'],
  ['12', -49.4, -28.5, 'Три гнезда запаса; пустое гнездо красное', 'слесарь видит, пора ли звать «Вола» с деталями', 5, '4 см'],
  ['13', -57.9, -2.8, 'Табло у шлюза: сколько людей снаружи', 'начальница при тревоге', 10, '12 см'],
  ['14', -24, 40, 'Место ожидания Б1–Б4', 'водитель знает, чья очередь', 25, '40 см'],
  ['15', 39, -28, 'Дорога породы: встречных нет', 'водитель самосвала', 30, '–'],
];
// ----- drawing -----
const C = { ink: '#1b2733', soft: '#5b6b7a', paper: '#f6f4ef', box: '#fff', water: '#2f7fb8', ice: '#cfe6f2', ice2: '#b5d7e8', yard: '#e7e3da', road: '#d6d0c4', hatch: '#b98a1a', steel: '#c9d2da', red: '#b5362b' }, esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const K = 6, X0 = 96, Z0 = 122, X = x => (x + X0) * K - 10, Z = z => (z + Z0) * K + 64, out = [];
const t = (x, y, s, o = {}) => out.push(`<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" font-size="${o.s || 14}" fill="${o.c || C.ink}"${o.b ? ' font-weight="700"' : ''}${o.a ? ` text-anchor="${o.a}"` : ''}>${esc(s)}</text>`), n = (x, k = 0) => Number(x).toFixed(k).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const rect = (a, b, o = {}) => out.push(`<rect x="${X(a[0]).toFixed(1)}" y="${Z(a[1]).toFixed(1)}" width="${((b[0] - a[0]) * K).toFixed(1)}" height="${((b[1] - a[1]) * K).toFixed(1)}" fill="${o.f || 'none'}" stroke="${o.l || 'none'}" stroke-width="${o.w || 1}"${o.r ? ` rx="${o.r}"` : ''}${o.o ? ` opacity="${o.o}"` : ''}/>`), solid = (id, o) => rect([S[id].min[0], S[id].min[2]], [S[id].max[0], S[id].max[2]], o);
const line = (p, o = {}) => out.push(`<path d="M${p.map(q => `${X(q[0]).toFixed(1)} ${Z(q[1]).toFixed(1)}`).join('L')}" fill="none" stroke="${o.c}" stroke-width="${o.w || 2}" stroke-linejoin="round" stroke-linecap="round"${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.m ? ` marker-end="url(#${o.m})"` : ''}${o.o ? ` opacity="${o.o}"` : ''}/>`);
const H = 1300, W = 1900; out.push(`<defs><pattern id="h" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#f3e3b4"/><rect width="5" height="10" fill="${C.hatch}"/></pattern>${Object.entries({ ...Object.fromEntries(Object.entries(P).map(([k, p]) => [k, p[2]])), road: '#6b6255' }).map(([k, c]) => `<marker id="${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${c}"/></marker>`).join('')}</defs><rect width="${W}" height="${H}" fill="${C.paper}"/>`);
t(28, 36, 'Лист 2. Водозавод «Ледник»: территория', { s: 24, b: 1 }); t(28, 57, 'Стены, баки, станки и посты стоят по данным игры (mvp-region-places.json). Пути, метки и отвал добавлены по работе. Север сверху, клетка 10 м.', { c: C.soft });
for (let x = -90; x <= 60; x += 10) line([[x, -118], [x, 76]], { c: '#dcd8ce', w: 0.7 }); for (let z = -110; z <= 70; z += 10) line([[-92, z], [66, z]], { c: '#dcd8ce', w: 0.7 });
for (const [a, b, c, d] of place.paved) rect([a, b], [c, d], { f: C.yard });
for (const b of [...blocks].reverse()) rect([b.min[0], b.min[2]], [b.max[0], b.max[2]], { f: b.max[1] > 12 ? C.ice2 : C.ice, l: '#8fbdd3' }); t(X(0), Z(-104), `Ледяная стена, до 18 м. Видимого льда ${n(N.ice_left / 1000)} тыс. т: на ${n(N.ice_days)} суток`, { a: 'middle', b: 1, c: '#2a6485' }); t(X(0), Z(-79), `забой уходит на север на ${n(N.face, 1)} м в сутки`, { a: 'middle', c: '#2a6485' });
rect([-54, -72], [54, -65.8], { f: 'url(#h)', o: 0.55 }); out.push(`<circle cx="${X(-0.8)}" cy="${Z(-68.6)}" r="${9 * K}" fill="none" stroke="${C.hatch}" stroke-width="2" stroke-dasharray="8 5"/>`); solid('ice_rig', { f: '#e0a33a', l: C.ink }); t(X(-10), Z(-60.5), 'станок', { s: 13, a: 'end' });
line([[-38.8, -62.4], [-46.8, -31.3]], { c: C.hatch, w: 26, o: 0.35 }); line([[-38.8, -62.4], [-46.8, -31.3]], { c: '#59636d', w: 9 }); solid('ice_hopper', { f: '#59636d' }); t(X(-36), Z(-57), 'лента, 32 м', { s: 13 });
rect([4, -57], [31, -44], { f: '#d9d2c3', l: '#9b8f78', w: 1.5 }); t(X(17.5), Z(-51.5), 'отвал породы', { s: 13, a: 'middle' }); t(X(17.5), Z(-48.5), `${n(N.rock)} т в сутки, в игре его нет`, { s: 12, a: 'middle', c: C.red });
rect([-66, -34], [-20, -8], { f: C.box, l: C.ink, w: 2.4 }); for (const r of place.rooms) rect([r.min[0], r.min[2]], [r.max[0], r.max[2]], { f: r.kind === 'airlock' ? '#d8ecd0' : '#fff', l: C.soft, w: 1.2 }); t(X(-58), Z(-30.4), 'Бытовка', { s: 12, a: 'middle' }); t(X(-60.8), Z(-17.6), 'Контора', { s: 12, a: 'middle' }); t(X(-36), Z(-10.2), 'Насосный зал, 9,6 м', { s: 13, a: 'middle', b: 1 }); t(X(-54.5), Z(-3.4), 'шлюз', { s: 12 });
solid('pump_base', { f: '#dfe6ec', l: C.soft }); solid('pump_body', { f: '#8fb6cf', l: C.ink }); solid('pump_motor', { f: '#d8a24a', l: C.ink }); solid('pump_desk', { f: '#59636d' }); solid('crusher', { f: '#a9b4bd', l: C.ink }); t(X(-46.8), Z(-34.8), 'дробилка', { s: 12, a: 'middle' }); t(X(-38.2), Z(-20.2), 'насос', { s: 13, a: 'middle', b: 1 }); for (const i of [1, 2, 3]) solid('riser_' + i, { f: C.water }); solid('pump_shelf_rack', { f: '#7a4f9a' });
line([[-22.7, -30.5], [-22.7, -14], [-22.7, -12.6], [33, -12.6]], { c: C.water, w: 5 }); line([[33, -12.6], [33, 3], [20, 3], [20, 33]], { c: C.water, w: 5, o: 0.6 });
for (const [i, s] of tanks.entries()) { const cx = (s.min[0] + s.max[0]) / 2, cz = (s.min[2] + s.max[2]) / 2; line([[cx, -12.6], [cx, -16.7]], { c: C.water, w: 4 }); out.push(`<circle cx="${X(cx)}" cy="${Z(cz)}" r="${4.3 * K}" fill="#e3f0f7" stroke="${C.ink}" stroke-width="2"/>`); t(X(cx), Z(cz) + 5, i + 1, { s: 18, a: 'middle', b: 1 }); } t(X(8), Z(-27.6), `баки ${n(N.tanks)} т: запас на ${n(N.tank_days, 1)} суток`, { a: 'middle', s: 13, b: 1, c: '#2a6485' });
line(lane.in, { c: C.road, w: 26 }); line(lane.in2, { c: C.road, w: 26 }); line(lane.out, { c: C.road, w: 24 }); line(lane.rock, { c: '#c9bfa9', w: 20 }); line(lane.in, { c: '#6b6255', w: 2, d: '10 6', m: 'road' }); line(lane.in2, { c: '#6b6255', w: 2, d: '10 6', m: 'road' }); line(lane.out, { c: '#6b6255', w: 2, d: '10 6', m: 'road' }); line(lane.rock, { c: '#6b6255', w: 2, d: '4 5', m: 'road' });
rect([4.5, 2.6], [11, 7.4], { f: 'url(#h)' }); rect([11.6, 13], [17.6, 18], { f: 'url(#h)', o: 0.8 }); rect([23, 13], [29, 18], { f: 'url(#h)', o: 0.8 }); solid('fill_island', { f: '#fff', l: C.ink, w: 1.6 }); rect([11, 21], [29, 23], { f: '#59636d', o: 0.85 });
for (const x of [14, 26]) rect([x - 1.4, 17.5], [x + 1.4, 26.5], { f: '#fff', l: C.ink, w: 1.6, r: 3 }); t(X(14), Z(29.6), '1', { b: 1, s: 17, a: 'middle' }); t(X(26), Z(29.6), '2', { b: 1, s: 17, a: 'middle' }); for (let i = 0; i < 4; i++) rect([-18.6 - i * 5.4, 29], [-13.6 - i * 5.4, 39], { l: C.soft, w: 1.4 }); t(X(-24), Z(43.6), 'ждут рейса', { s: 13, a: 'middle' });
for (const k of ['gate_board_l', 'gate_board_r']) solid(k, { f: C.ink }); rect([-7.4, 62.9], [7.4, 63.7], { f: C.ink }); t(X(-10), Z(67), 'ворота', { s: 13, a: 'end' }); t(X(14), Z(72), 'Ледовая дорога: «Перевал» 3,1 км', { s: 13 }); for (const m of place.solids.filter(s => s.kind === 'mast')) out.push(`<circle cx="${X((m.min[0] + m.max[0]) / 2)}" cy="${Z((m.min[2] + m.max[2]) / 2)}" r="4" fill="${C.ink}"/>`);
rect([-20.6, -13.2], [-17.6, -10.2], { f: '#fbe3e0', l: C.red, w: 1.6 }); t(X(-16.8), Z(-9.2), 'второго шлюза нет', { s: 12, c: C.red }); out.push(`<path d="M${X(-92)} ${Z(-22)}L${X(-66)} ${Z(-22)}" stroke="${C.red}" stroke-width="3" stroke-dasharray="9 5"/>`); t(X(-91), Z(-24), `ток ${n(N.mw)} МВт`, { s: 12, c: C.red }); t(X(-91), Z(-19), 'линии в игре нет', { s: 12, c: C.red });
Object.entries(P).forEach(([k, p], i) => { line(p[3], { c: '#fff', w: 6, o: 0.8 }); line(p[3], { c: p[2], w: 3, m: k }); const q = p[3][Math.min(2, p[3].length - 1)], r = p[3][Math.min(2, p[3].length - 1) - 1], cx = X((q[0] + r[0]) / 2), cy = Z((q[1] + r[1]) / 2); out.push(`<circle cx="${cx}" cy="${cy}" r="11" fill="${p[2]}"/>`); t(cx, cy + 5, 'АБВГДЕ'[i], { s: 14, a: 'middle', b: 1, c: '#fff' }); });
for (const [id, x, z] of M) { out.push(`<rect x="${X(x) - 11}" y="${Z(z) - 10}" width="22" height="20" rx="4" fill="#fff6da" stroke="${C.hatch}" stroke-width="1.8"/>`); t(X(x), Z(z) + 5, id, { s: 13, a: 'middle', b: 1 }); }
// the right side: what comes, who walks, what the marks say, what breaks
let y = 96; const RX = 1010, head = s => { y += 12; t(RX, y, s, { s: 18, b: 1 }); y += 24; }, wrap = (s, m) => { const o = ['']; for (const q of s.split(' ')) { if ((o.at(-1) + ' ' + q).length > m) o.push(q); else o[o.length - 1] = (o.at(-1) + ' ' + q).trim(); } return o; };
head('За обычные сутки'); for (const s of [`Режут ${n(N.ice)} т льда. Выходит ${n(N.water)} т воды и ${n(N.rock)} т породы.`, `Водовоз каждые ${n(N.gap_min, 1)} мин: ${n(N.trucks)} за сутки, ${n(N.trucks / 3)} на смену. Налив и заезд ${n(N.fill_min, 1)} мин, рукава заняты на ${n(N.arms * 100)} %.`, `«Вол» с едой и деталями раз в ${n(1 / Math.max(0.01, N.supply))} суток: люди почти ничего не просят.`, 'Вода уходит на «Купол», в «Оранжереи» и в «Горн».']) { t(RX, y, s, { s: 15 }); y += 21; }
head('Кто ходит и куда'); Object.values(P).forEach((p, i) => { out.push(`<circle cx="${RX + 10}" cy="${y - 5}" r="10" fill="${p[2]}"/>`); t(RX + 10, y, 'АБВГДЕ'[i], { s: 13, a: 'middle', b: 1, c: '#fff' }); t(RX + 30, y, `${p[0]} (${p[1]}), ${n(p.m)} м, ${n(p.s)} с`, { s: 15, b: 1 }); y += 18; for (const s of wrap(p[4], 100)) { t(RX + 30, y, s, { c: C.soft }); y += 18; } y += 4; });
head('Метки: что говорит, кто читает, с какого расстояния'); for (const m of M) { out.push(`<rect x="${RX}" y="${y - 14}" width="22" height="19" rx="4" fill="#fff6da" stroke="${C.hatch}" stroke-width="1.6"/>`); t(RX + 11, y, m[0], { s: 13, a: 'middle', b: 1 }); t(RX + 30, y, m[3] + (m[6] !== '–' ? `, буква ${m[6]}` : ''), { s: 14, b: 1 }); y += 17; t(RX + 30, y, `${m[4]}; ${m[5]} м`, { s: 13, c: C.soft }); y += 21; }
head('Если сломается'); for (const [a, b] of [['Насос', `баки поят округ ${n(N.tank_days, 1)} суток, потом лодки везут воду из пояса: дороже, но никто не пьёт по норме`], ['Станок', 'через девять часов встаёт насос: льда в запасе на полсмены'], ['Один рукав', `второй справляется, занят на ${n(N.arms_one * 100)} %`], ['Ток', 'встаёт всё сразу; вода в трубах замерзает первой']]) { t(RX, y, a, { b: 1 }); const r = wrap(b, 88); r.forEach((s, i) => t(RX + 92, y + i * 18, s, { c: C.soft })); y += r.length * 18 + 4; }
fs.writeFileSync(url('sheet-2-lednik.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="'Segoe UI', 'Noto Sans', Arial, sans-serif" role="img" aria-label="Лист 2. Водозавод «Ледник»: план территории, пути людей и машин, метки">\n${out.join('\n')}\n</svg>\n`); console.log('sheet-2-lednik.svg, right column ends at', y, 'of', H);
{ // the numbers of README.md between its two marks
  const R = fs.readFileSync(url('README.md'), 'utf8'), a = '<!-- place: made by place.mjs -->', b = '<!-- /place -->', i = R.indexOf(a), j = R.indexOf(b);
  const rows = [['Режут льда', `${n(N.ice)} т`, 'модель'], ['Дают воды', `${n(N.water)} т`, 'модель'], ['Породы в отвал', `${n(N.rock)} т`, 'догадка: двадцатая часть'], ['Водовозов', `${n(N.trucks)}: каждые ${n(N.gap_min, 1)} мин`, 'модель'], ['Рукава заняты', `${n(N.arms * 100)} %, если один сломан, ${n(N.arms_one * 100)} %`, 'посчитано'], ['Вода в баках', `${n(N.tanks)} т, на ${n(N.tank_days, 1)} суток`, 'посчитано по размерам из игры'], ['Лёд в стене', `${n(N.ice_left / 1000)} тыс. т, на ${n(N.ice_days)} суток`, 'посчитано по размерам из игры'], ['Забой уходит', `на ${n(N.face, 1)} м в сутки`, 'посчитано'], ['Ток на плавку', `${n(N.mw)} МВт`, 'посчитано']];
  if (i > 0 && j > i) fs.writeFileSync(url('README.md'), R.slice(0, i + a.length) + '\n\n| За сутки | Сколько | Откуда |\n| --- | --- | --- |\n' + rows.map(r => `| ${r.join(' | ')} |`).join('\n') + '\n\n' + R.slice(j));
}
