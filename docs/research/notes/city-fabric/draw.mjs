// The sheets of docs/design/city-update/fabric.md:  node draw.mjs [map|cut|rush ...]
// Numbers come from fabric.mjs and rush.mjs, the pens from ../city-transit/pen.mjs; nothing is typed twice.
import {K, f1, n0, pc, pager, text, rect, card, poly, path, dot, num, figure, list} from '../city-transit/pen.mjs';
import {F, G, M, N, CITY, at, baseFloor, bases, before, cargo, cell, centreJobs, city, core, flat, ground, homes, islands, lines, mainBase, mains, moved, nodes, parts, plots, sum, T1, T6, tally, use, walks, way, cascade} from './fabric.mjs';
import {cars, flows, joints, ring, shift, sky} from './rush.mjs';
const page = pager('fabric', process.argv.slice(2)), d1 = (v, n = 1) => (+v).toFixed(n).replace('.', ',');
/** One colour for a kind of ground everywhere: people cold, work warm, green grows, dark carries ships. */
export const INK = {giant: '#343a44', port: '#111417', base: '#12807f', bridge: '#4d5563', home: '#2459a6', simple: '#8fb6e3', trade: '#e2578e', civic: '#7fbf8a', farm: '#b9d94f', heavy: '#b93a22', works: '#dd8f6c', craft: '#d9b266', yard: '#efcdb8', store: '#8a8fb0', ships: '#b9b0dd', energy: '#e6b100', tank: '#3d9bc6', street: '#fff', cargo: '#6f4a33', pipe: '#2b7fc0', rift: '#2a2e35', scarp: '#8d7a58', bank: '#6b5a3e', clear: '#f3e9b4', reserve: '#ffffff'};
const SAND = '#ece5d4';
/** The outline of a kind of cells as one path. */
function shape(ok, X, k) { const E = new Map(), add = (a, b, c, d) => { const s = `${a},${b}`; (E.get(s) ?? E.set(s, []).get(s)).push([c, d]); }; for (let i = 0; i < M * M; i++) { if (!ok(i)) continue; const a = i % M, b = Math.floor(i / M); if (!b || !ok(i - M)) add(a, b, a + 1, b); if (a === M - 1 || !ok(i + 1)) add(a + 1, b, a + 1, b + 1); if (b === M - 1 || !ok(i + M)) add(a + 1, b + 1, a, b + 1); if (!a || !ok(i - 1)) add(a, b + 1, a, b); }
  let out = ''; for (const [s, l] of E) while (l.length) { let [x, z] = s.split(',').map(Number), n = l.pop(), P = [[x, z]], d = null; for (;;) { const q = [Math.sign(n[0] - P.at(-1)[0]), Math.sign(n[1] - P.at(-1)[1])]; if (d && d[0] === q[0] && d[1] === q[1]) P[P.length - 1] = n; else P.push(n); d = q; if (n[0] === x && n[1] === z) break; const e = E.get(`${n[0]},${n[1]}`); if (!e?.length) break; n = e.pop(); } P.pop(); out += 'M' + P.map(([u, v]) => `${f1(X(u * G - F.half, 0)[0])} ${f1(X(0, v * G - F.half)[1])}`).join('L') + 'z'; } return `<path d="${out}" fill="${k}" fill-rule="evenodd"/>`; }
const ORDER = ['yard', 'store', 'craft', 'works', 'heavy', 'farm', 'civic', 'simple', 'home', 'ships', 'energy', 'tank', 'clear', 'scarp', 'reserve', 'trade', 'bridge', 'giant', 'port'];
function map(px, py, size, x0, z0, x1, {thin = false} = {}) {
  const k = size / (x1 - x0), X = (x, z) => [px + (x - x0) * k, py + (z - z0) * k], P = (q) => X(...q); let s = rect(px, py, size, size, SAND);
  s += N.wall.of.map((w) => path(w.map(P), INK.bank, 564 * k) + path(w.map(P), '#a08c68', 70 * k)).join('');
  s += shape((i) => city[i] && use[i] !== 'rift', X, '#f7f2e8'); for (const u of ORDER) s += shape((i) => (city[i] || u === 'energy' || u === 'tank') && use[i] === u, X, INK[u]);
  s += CITY.rift.map(([half, w]) => path(w.map(P), INK.rift, 2 * half * k) + path(w.map(P), '#8a3b22', half * k * .5)).join('');
  for (const l of cargo) if (l.length > 1) s += path(l.map((c) => P(at(c))), INK.cargo, thin ? 1.1 : 1.9);
  for (const l of mains) s += path(l.map((c) => P(at(c))), INK.pipe, 1.1, {dash: '5 4'});
  s += bases.map((b) => poly(b.poly.map(P), INK.base, '#fff', 1.4)).join('');
  // Streets: every line, and the links to the homes.
  s += lines.map(([a, b]) => path([P(a), P(b)], '#fff', 4.6)).join('') + lines.map(([a, b]) => path([P(a), P(b)], '#d6336c', 2)).join('');
  s += nodes.map((n) => dot(...P(n.at), n.ring ? 3.6 : 2.3, '#fff', '#d6336c', 1.4)).join('');
  return {s: `<clipPath id="fm${size}"><rect x="${px}" y="${py}" width="${size}" height="${size}"/></clipPath><g clip-path="url(#fm${size})">${s}</g>${rect(px, py, size, size, 'none', K.line, 1.6)}`, P, k};
}
{ // ---- 1. the macro map
  const w = 1400, h = 1330, m = map(30, 92, 960, -8500, -9150, 11100), km = (...u) => d1(sum(u.map((q) => tally[q] ?? 0)));
  let s = m.s; const tag = (x, z, n) => num(...m.P([x, z]), n);
  s += tag(-2600, -330, 1) + tag(1500, -2950, 2) + tag(600, 1250, 3) + tag(-3450, -5250, 4) + tag(8200, -500, 4) + tag(3500, 3500, 5) + tag(-2320, -2570, 6) + tag(-5880, 400, 7) + tag(2250, -1950, 8) + tag(-1600, 3000, 9) + tag(-7900, 2250, 10);
  { const [x, y] = m.P([7700, 9200]); s += path([[x, y], [x + 2000 * m.k, y]], 'ink', 3) + text(x + 1000 * m.k, y - 9, '2 км', {at: 'middle', size: 14}); const [a, b] = m.P([9700, -1700 + 6500]); s += dot(a, b, 38, '#fbf9f3') + path([[a - 26, b - 11], [a + 24, b + 10]], 'air', 3.5, {to: 1}) + text(a, b + 56, 'ветер', {at: 'middle', size: 13.5, halo: SAND}); }
  s += text(...m.P([-8150, 7700]), ['За чертой пустыня:', 'станции тока, верхние баки,', 'море на западе'], {size: 14, fill: K.soft});
  // legend: what the ground is for
  const rows = [['Люди', [['home', 'жилые громады'], ['simple', 'простые дома'], ['trade', 'торговля, рынки, лавки в уступах'], ['civic', 'школы, врачи, спорт, сады']]], ['Работа', [['heavy', 'тяжёлые цеха, по ветру от домов'], ['works', 'лёгкие цеха'], ['craft', 'мастерские и гаражи'], ['yard', 'дворы цехов'], ['farm', 'теплицы']]], ['Корабли и груз', [['giant', '«Раскол», «Каскад», Главный дом'], ['store', 'склады и контейнеры'], ['ships', 'стоянки малых кораблей'], ['bridge', 'торговые мосты над расколом']]], ['Деловые районы', [['base', 'широкие базы в несколько уровней']]], ['Пусто, и вот почему', [['scarp', 'обрыв: стена уступа'], ['clear', 'чистая полоса у баков и башен'], ['bank', 'отвал: стена от ветра'], ['rift', 'раскол: дорога кораблей']]]];
  let y = 112; const x = 1018; s += text(x, y, 'Для чего земля, км²', {bold: 1, size: 18}); y += 12;
  for (const [t, l] of rows) { y += 24; s += text(x, y, t, {bold: 1, size: 14.5, fill: K.soft}); y += 8; for (const [u, name] of l) { y += 21; s += rect(x, y - 13, 20, 15, INK[u], '#0002', 1) + text(x + 30, y, name, {size: 14.5}) + text(1370, y, d1(tally[u] ?? 0), {size: 14.5, at: 'end', bold: 1}); } }
  y += 32; s += path([[x, y - 5], [x + 34, y - 5]], '#d6336c', 3) + text(x + 44, y, 'улица, над ней поезд', {size: 14.5}); y += 22; s += path([[x, y - 5], [x + 34, y - 5]], INK.cargo, 3) + text(x + 44, y, 'грузовая дорога, людям нельзя', {size: 14.5}); y += 22; s += path([[x, y - 5], [x + 34, y - 5]], INK.pipe, 2, {dash: '5 4'}) + text(x + 44, y, 'ток, вода, тепло', {size: 14.5}); y += 26; s += text(x, y, `Вся земля в черте ${n0(sum(Object.values(tally)))} км², улиц и дорог ${km('street', 'cargo', 'pipe')}`, {size: 14.5, bold: 1});
  const N1 = [['«Раскол»', 'главная громада'], ['«Каскад»', 'спиной к уступу'], ['Главный деловой район', 'у порта, на своей базе'], ['Вторые центры', 'пять малых баз'], ['Тяжёлые цеха', 'дым уходит в пустыню'], ['Жилая громада', 'вокруг неё простые дома'], ['Стена из отвала', 'черта города на западе'], ['Склады у причалов', 'между кораблём и дорогой'], ['Лёгкие цеха', 'переехали из пустыни'], ['Вход баржам', 'разрыв в стене']];
  y += 14; s += N1.map(([a, b], i) => { const X = x + (i % 2) * 182, Y = y + 26 + (i >> 1) * 47; return num(X + 12, Y, i + 1) + text(X + 32, Y - 1, a.replace('Главный деловой район', 'Деловой район'), {bold: 1, size: 13.5}) + text(X + 32, Y + 15, b, {size: 12, fill: K.soft}); }).join('');
  // before and after
  const Y = 1076; s += card(30, Y, 1340, 226, K.line); const small = (X, ok, t, sub) => { const k = 180 / 24000, q = (x, z) => [X + (x + 12000) * k, Y + 24 + (z + 12000) * k]; return rect(X, Y + 24, 180, 180, SAND) + shape(ok, q, '#3b434e') + CITY.rift.map(([half, P]) => path(P.map((p) => q(...p)), '#b0532f', 2)).join('') + text(X + 196, Y + 48, t, {bold: 1, size: 16.5}) + text(X + 196, Y + 72, sub, {size: 14, fill: K.soft, step: 19}); };
  s += small(50, (i) => before.was[i], 'Было', [`${before.all.length} отдельных кусков`, 'на 24 км, часть цехов', 'за стеной отвала.', `Старая карта показывала`, `из них только ${before.map.length}.`]); s += small(480, (i) => city[i] && use[i] && !['scarp', 'clear', 'rift', 'bank', 'reserve'].includes(use[i]) || use[i] === 'rift' && way[i], 'Стало', [`один кусок: ${d1(parts[0] / sum(parts) * 100)} % застройки`, `${moved.length} цеха переехали внутрь,`, `из них ${moved.filter((q) => q.kind === 'heavy').length} тяжёлый: там, где`, 'людям дышать не хуже.', 'Пустоты отданы городу.']);
  s += text(916, Y + 48, 'Чем сшито', {bold: 1, size: 16.5}) + text(916, Y + 72, [`Улица под каждой линией поезда: лавки между опорами.`, `Из любой жилой громады до ближайшего центра идёшь`, `улицей, у которой живы обе стороны: ${pc(Math.min(...walks.map((q) => q.live)))} пути и больше.`, `Самый длинный глухой отрезок ${Math.max(...walks.map((q) => q.dead))} м.`, 'Грузовая дорога ветвится, как река: от гаваней громад', 'к каждому двору. Улицу она не пересекает, а ныряет под неё.'], {size: 14, fill: K.soft, step: 20});
  page('map', w, h, 'Макро. Город одним куском', 'Север вверху. У каждого гектара внутри черты есть дело или записанная причина быть пустым.', s);
}
{ // ---- 2. a cut through the business district: one scale in both directions, 1.5 m to a pixel
  const w = 1400, h = 900, Y0 = 640, k = .66, X = (m) => 40 + m * k, Y = (m) => Y0 - m * k, L = F.base.main.find((b) => b.id === 'b2').levels; let s = '';
  const box = (a, b, c, d, fill, st = '#fff', sw = 1) => rect(X(a), Y(d), (b - a) * k, (d - c) * k, fill, st, sw);
  s += rect(30, 92, 1340, 600, '#eef3f7', K.line) + rect(30, Y0, 1340, 52, '#cbbfa5');
  // the rift with a ship, a bridge over it
  s += poly([[X(40), Y(0)], [X(58), Y(-78)], [X(162), Y(-78)], [X(180), Y(0)]], '#2a2e35') + poly([[X(56), Y(-70)], [X(164), Y(-70)], [X(162), Y(-78)], [X(58), Y(-78)]], '#8a3b22'); s += rect(X(82), Y(-22), 38, 11, '#b8bec6', '#fff', 1) + text(X(110), Y(-58), 'Раскол', {at: 'middle', size: 13.5, bold: 1, fill: '#fff'});
  // the base: six levels, terraces towards the port, light wells
  const A = 250, B = 1420, col = ['#6f4a33', '#c9447b', '#d9a24d', '#12807f', '#3f77b5', '#7fbf8a'], what = F.base.work; let a = A, b = B; const T = []; L.forEach((top, i) => { const from = i ? L[i - 1] : 0; if (i) { a += [0, 62, 88, 120, 96, 130][i]; b -= [0, 30, 48, 70, 60, 120][i]; } T.push([a, b, from, top]); s += box(a, b, from, top, col[i]); for (let q = a + 60; q < b - 40; q += 118) s += box(q + (i % 2) * 40, q + 26 + (i % 2) * 40, from + 4, top - 5, '#fff3', 'none', 0); });
  for (const q of [905]) s += poly([[X(q), Y(236)], [X(q + 66), Y(236)], [X(q + 46), Y(30)], [X(q + 20), Y(30)]], '#eef3f7', '#fff');
  // what goes on in the freight level: carts, a train under the roof
  for (const q of [300, 470, 640, 800, 980, 1150, 1290]) s += rect(X(q), Y(13), 26, 7, '#ffd08a', '#6f4a33', 1); s += rect(X(700), Y(24), 150, 6, '#fff', '#d6336c', 1.2) + rect(X(1080), Y(24), 150, 6, '#fff', '#d6336c', 1.2);
  // towers grow out of the base, none over a third of the giant
  for (const [q, wd, top] of [[446, 52, 470], [670, 64, 640], [770, 46, 392], [1010, 58, 560], [1120, 48, 430], [402, 34, 260]]) { const from = T.findLast((t) => q > t[0] && q + wd < t[1])?.[3] ?? 60; s += box(q, q + wd, from, top, '#5b6672'); for (let y = from + 18; y < top - 10; y += 26) s += rect(X(q + 6), Y(y), (wd - 12) * k, 2, '#ffffff88'); }
  // the street under the line, simple houses, a home giant
  s += rect(X(1478), Y(46), 4, 46 * k, '#59606a') + rect(X(1458), Y(52), 30, 7, '#fff', '#d6336c', 1.4) + box(1452, 1474, 0, 6, INK.trade) + box(1488, 1510, 0, 6, INK.trade); for (const [q, wd, t] of [[1535, 40, 24], [1585, 52, 33], [1646, 44, 21]]) s += box(q, q + wd, 0, t, INK.simple); for (const [q, wd, t] of [[1715, 150, 300], [1755, 100, 520], [1880, 80, 190]]) s += box(q, q + wd, 0, t, INK.home); s += box(1965, 2010, 0, 14, INK.civic);
  for (const [q, y] of [[330, 58], [365, 58], [540, 104], [1240, 146], [1330, 66], [1520, 0], [1625, 0]]) s += figure(X(q), Y(y), 7);
  // the giant's height, to compare
  s += path([[X(218), Y(0)], [X(218), Y(800)]], '#7d828a', 1.5, {dash: '6 5'}) + text(X(226), Y(795), ['«Раскол» выше края листа:', '1 960 м, база 236 м,', 'самая высокая высотка 640 м.', 'Человечки крупнее, чем есть'], {size: 13.5, fill: K.soft, step: 18});
  // names of the levels
  what.forEach((t, i) => { const y = Y((T[i][2] + T[i][3]) / 2) + 5; s += text(X(T[i][0]) + 10, y, t, {size: 12.5, bold: 1, fill: i === 5 ? K.ink : '#fff'}); });
  const m = [['Деловой район на своей базе', 835], ['Улица', 1480], ['Простые дома', 1610], ['Жилая громада', 1800]]; s += m.map(([t, q], i) => text(X(q), Y0 + 30 + (i % 2 ? 0 : 0), t, {at: 'middle', bold: 1, size: 13.5, halo: '#cbbfa5'})).join('');
  s += path([[X(1700), 118], [X(1700) + 200 * k, 118]], 'ink', 2.5) + text(X(1800), 110, '200 м', {at: 'middle', size: 13});
  // the numbers of the base
  s += card(30, 712, 655, 164, INK.base) + text(50, 742, 'База', {bold: 1, size: 17}) + text(50, 766, [`Главная: ${d1(mainBase.wide / 1000)} на ${d1(mainBase.deep / 1000)} км, земля ${d1(mainBase.area / 1e6)} км², выше всего ${mainBase.high} м: ширина к высоте ${n0(mainBase.wide / mainBase.high)}:1.`, `Ниже «Раскола» в ${d1(1960 / mainBase.high)} раза. Высотки растут из неё, не выше трети громады.`, `Мест хватает на ${pc(T6.main)} контор и лавок центра; лишнее занимают мастерские, гостиницы, школа.`, `Пять малых баз у пересадок: по четыре уровня, до 70 м, мест на ${pc(T6.second)}.`, 'Три улицы проходят сквозь базу ущельями: наверху поезд, внизу рынок.'], {size: 13.5, fill: K.soft, step: 21});
  s += card(705, 712, 665, 164, K.box, K.boxP) + text(725, 742, 'Где человек, а где груз', {bold: 1, size: 17}) + text(725, 766, ['Груз входит на нулевом уровне и дальше едет лифтом. Людям туда нельзя.', 'Человек выходит из поезда на втором уровне, сразу на рынок.', 'На работу поднимается, домой уходит по крыше: наверху улица под небом.', 'Террасы спускаются к порту: с каждой видно корабли.', 'Световые колодцы доводят день до рынка.'], {size: 13.5, fill: K.soft, step: 21});
  page('cut', w, h, 'Мезо. Деловой район в разрезе', 'Масштаб один по высоте и ширине. Широкая низкая база собирает конторы, рынок и груз в одно тело, высотки растут из неё.', s);
}
