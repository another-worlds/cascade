// draw.mjs [plan|section]: the schemes of the mountain by the cleft, docs/design/city-update/mountain-*.svg.
// Numbers come from mountain.json, the pens from ../city-transit/pen.mjs.
import {readFileSync} from 'node:fs';
import {K, pager, text, rect, card, poly, path, dot, num, list} from '../city-transit/pen.mjs';
const J = JSON.parse(readFileSync(new URL('./mountain.json', import.meta.url), 'utf8')), page = pager('mountain', process.argv.slice(2));
const WARM = '#c9672a', WARMP = '#f3d9c2', COLD = '#3f74ad', COLDP = '#d6e2ef', WALL = '#cfc9ba';
const {north: N, south: S} = J.banks, H = J.head;

{ // ---- the section across the cleft at the head
  const k = .43, X = (z) => 540 + (-z) * k, Y = (y) => 948 - y * k, at = H.x, n = N.slices.find((s) => s[0] < at && s[1] > at), s = S.slices.find((q) => q[0] < at && q[1] > at);
  const box = (z0, y0, z1, y1, fill, stroke = K.dark, w = 1.4) => rect(Math.min(X(z0), X(z1)), Y(y1), Math.abs(z1 - z0) * k, (y1 - y0) * k, fill, stroke, w), P = (l) => l.map(([z, y]) => [X(z), Y(y)]);
  let b = '';
  // The ground and the rift.
  b += poly(P([[1190, 0], [165, 0], [120, -45], [120, -140], [-120, -140], [-120, -45], [-165, 0], [-930, 0], [-930, -165], [1190, -165]]), '#b9b2a2', K.dark, 1.2);
  // The banks: cliffs to the cleft, terraces to the city.
  const nb = [[170, 0], [170, 540], [176 + (n[2] - 540) * .115, n[2]], [430, n[2]], [470, 1400], [600, 1400], [640, 1120], [740, 1120], [790, 830], [890, 830], [940, 540], [1000, 540], [1070, 0]];
  const sb = [[-170, 0], [-178, 150], [-196, 380], [-212, 620], [-226, 850], [-244, s[2]], [-470, s[2]], [-510, 850], [-560, 850], [-610, 620], [-680, 620], [-730, 380], [-790, 380], [-850, 150], [-910, 0]];
  b += poly(P(nb), COLDP, K.dark, 1.8) + poly(P(sb), WARMP, K.dark, 1.8);
  // The upper port: the terminal, its two harbours, the decks.
  const {south: hs, north: hn} = H;
  b += poly(P([[430, 1400], [130, 1480], [-14, 1556], [-14, 1626], [-122, 1652], [-122, 1700], [-236, 1706], [-262, 1846], [-266, 1872], [130, 1884], [236, 1884], [286, 1982], [408, 1982], [428, 1884], [430, 1828], [662, 1812], [656, 1792], [648, 1700], [640, 1664], [520, 1640], [520, 1586]]), COLDP, K.dark, 1.8);
  b += box(hs.z[0], hs.y[0], hs.z[1], hs.y[1], '#fff', COLD, 2) + box(hn.z[0], hn.y[0], hn.z[1], hn.y[1], '#fff', COLD, 2);
  for (const [z0, z1, y] of [[-420, -236, 1722], [-372, -130, 1652], [648, 830, 1700], [528, 770, 1610]]) b += poly(P([[z0, y], [z1, y], [z1, y - 30], [z0, y - 9]]), K.dark);
  b += rect(X(H.ship.z) - H.ship.long / 2 * k, Y(H.ship.y + 27), H.ship.long * k, 54 * k, K.shipP, K.ship, 2, 'rx="5"');
  for (const z of [-60, 60]) b += poly(P([[z - 24, hs.y[0] + 4], [z + 24, hs.y[0] + 4], [z + 14, hs.y[0] + 18], [z - 24, hs.y[0] + 18]]), K.ship);
  // Docks in the cold cliff, furnaces at the foot of the warm one.
  for (const y of J.docks) b += box(170, y, 250, y + 46, '#fff', COLD, 1.6) + rect(X(205), Y(y + 14), 22 * k * 1.6, 12 * k, K.ship);
  b += box(-172, 14, -260, 62, WARM, K.dark, 1.2) + path(P([[-172, 26], [-150, 26], [-150, -40]]), WARM, 3);
  // The gallery of line 3, the bridge, the thresholds' belly, the ships.
  b += box(135, 58, 170, 84, '#fff', K.man, 2) + dot(X(150), Y(70), 5, K.man);
  b += box(-226, 562, 176, 604, WALL, K.dark, 1.4);
  b += path([[X(-120), Y(110)], [X(120), Y(110)]], K.soft, 1.4, {dash: '5 4'});
  b += rect(X(30), Y(-75), 72 * k, 53 * k, K.shipP, K.ship, 1.8, 'rx="4"');
  for (const [z, y] of [[-46, 350], [38, 430]]) b += poly(P([[z - 16, y], [z + 16, y], [z + 9, y + 11], [z - 16, y + 11]]), K.ship);
  // What goes down inside.
  b += path(P([[330, 1680], [330, 620], [560, 560], [560, 30], [1150, 30]]), 'box', 3.4, {to: 1}) + path(P([[210, 390], [330, 390]]), 'box', 3, {}) + path(P([[60, 580], [-330, 580], [-330, 60]]), 'box', 3.4, {to: 1}) + path(P([[60, 580], [330, 580]]), 'box', 3.4);
  // Heights.
  for (const y of [0, 500, 1000, 1500, 2000]) b += path([[24, Y(y)], [36, Y(y)]], K.soft, 1.4) + text(42, Y(y) + (y ? 5 : 20), y ? `${y} м` : 'земля', {size: 13, fill: K.soft});
  b += path([[30, Y(0)], [30, Y(2000)]], K.soft, 1.4);
  b += text(X(-560), 1010, 'южный берег плавит', {size: 16, bold: 1, fill: '#8d4417', at: 'middle', halo: '#b9b2a2'}) + text(X(640), 1010, 'северный принимает корабли', {size: 16, bold: 1, fill: '#28507c', at: 'middle', halo: '#b9b2a2'});
  const marks = [[-52, 1800, 1], [540, 1748, 1], [-430, 1690, 2], [740, 1745, 2], [-190, 1682, 3], [150, 505, 4], [0, 480, 5], [0, 652, 6], [-300, 105, 7], [104, 40, 8], [-62, -45, 9], [330, 1050, 10]];
  b += marks.map(([z, y, i]) => num(X(z), Y(y), i, i === 7 ? WARM : i === 8 ? K.man : i === 10 ? K.box : i === 6 ? K.dark : K.ship)).join('');
  b += card(950, 96, 460, 872) + text(972, 128, 'Кто где', {size: 19, bold: 1});
  b += list(988, 164, [
    [1, 'Верхний порт: две гавани насквозь, 1 700–1 846 м', 'проёмы 108 и 92 м высотой, в каждой шесть мест для кораблей'],
    [2, 'Посадочные палубы на разной высоте', 'корабль садится, стоит и уходит, тросов и стрел нет'],
    [3, 'Большой корабль, 380 м, бортом к порту', 'по одному у западного и восточного конца'],
    [4, 'Доки в стене, 300–520 м', 'четыре яруса, малые корабли'],
    [5, 'Коридор малых кораблей, 310–520 м', 'мостов на этой высоте нет'],
    [6, 'Мосты между половинами, от 560 м', 'руда на юг, металл на север, люди'],
    [7, 'Печи у края раскола', 'отсюда весь тёплый свет, металл льют в ковши внизу'],
    [8, 'Местная линия 3 в галерее, 70 м', 'остановки у самых дверей горы'],
    [9, 'Дорога больших барж, ниже 95 м от земли', 'дно глубже, чем на рисунке'],
    [10, 'Груз сходит внутри горы', 'из порта и доков в склады, к печам и в город'],
  ], {step: 58});
  b += text(972, 770, 'Сколько людей работает', {size: 16, bold: 1}) + text(972, 796, [`доки, склады и конторы: ${(N.jobs / 1000).toLocaleString('ru-RU')} тысячи`, `печи: ${(S.jobs / 1000).toLocaleString('ru-RU')} тысячи`, `верхний порт: ${H.jobs / 1000} тысячи`], {size: 14, fill: K.soft, step: 22});
  b += text(972, 884, ['Места людей и устройство внутри это догадка,', 'снаружи всё так, как стоит в образце.'], {size: 13, fill: K.soft, step: 19});
  page('section', 1440, 1040, 'Гора у щели, разрез', 'Поперёк раскола, там, где стоит верхний порт. Слева север, справа юг. Масштаб один по высоте и ширине.', b);
}

{ // ---- the plan
  const k = .355, X = (x) => 1130 - (x + 120) * k, Y = (z) => 470 - z * k, P = (l) => l.map(([x, z]) => [X(x), Y(z)]);
  let b = rect(20, Y(120), 1200, 240 * k, '#b9b2a2', K.dark, 1.2);
  const slab = (x0, x1, z0, z1, fill, stroke = K.dark, w = 1.5) => rect(X(x1), Y(Math.max(z0, z1)), (x1 - x0) * k, Math.abs(z1 - z0) * k, fill, stroke, w);
  for (const [x0, x1, h, d] of N.slices) b += slab(x0, x1, 170, 170 + d, COLDP) + text(X((x0 + x1) / 2), Y(170 + d) + 20, `${h}`, {size: 13, at: 'middle', fill: '#28507c'});
  for (const [x0, x1, h, d] of S.slices) b += slab(x0, x1, -170, -170 - d, WARMP) + text(X((x0 + x1) / 2), Y(-170 - d) - 9, `${h}`, {size: 13, at: 'middle', fill: '#8d4417'});
  // Docks and furnaces along the cleft.
  for (const [x0, x1, h] of N.slices) if (h > 600) b += slab(x0 + 8, x1 - 8, 170, 215, '#fff', COLD, 1.4);
  for (const [x0, x1] of S.slices) for (let i = 0, n = Math.floor((x1 - x0 - 10) / 122); i < n; i++) { const p = (x1 - x0 - 122 * n) / 2, c = x0 + p + 122 * (i + .5); b += slab(c - 24, c + 24, -172, -205, WARM, K.dark, 1); }
  // The thresholds, the bridges, the upper port over them.
  for (const g of J.gates.of) b += [1, -1].map((e) => slab(g.x - g.half, g.x + g.half, e * g.legs[0], e * g.legs[1], WALL)).join('') + slab(g.x - g.half, g.x + g.half, -175, 175, 'rgba(207,201,186,.55)', K.dark, 1.4);
  for (const [x0, x1] of J.bridges) b += slab(x0, x1, -300, 200, 'rgba(207,201,186,.75)');
  const [a, c] = H.slice;
  b += slab(a, c, H.south.z[0] - 26, 662, 'rgba(255,255,255,.45)', COLD, 2.6);
  for (const [x0, x1, z0, z1] of [[a - 170, a, -206, 104], [c, c + 170, -206, 104], [a - 150, a, 170, 330], [c, c + 160, 190, 350], [a - 120, a, 440, 600], [c, c + 120, 440, 600], [a + 26, a + 176, -420, -236], [c - 190, c - 40, -372, -236], [a + 40, a + 190, 662, 830], [c - 200, c - 40, 662, 770]]) b += slab(x0, x1, z0, z1, 'rgba(58,64,72,.28)', K.dark, 1.2);
  for (const x of [a - H.ship.off, c + H.ship.off]) b += rect(X(x) - 36 * k, Y(H.ship.z + 190), 72 * k, 380 * k, K.shipP, K.ship, 2, 'rx="5"');
  // Ways: ships below and through, line 3, ring 2.
  b += path(P([[3000, -30], [-300, -30]]), 'ship', 3, {to: 1, dash: '14 8'}) + path(P([[2950, -190], [1900, -70], [900, -70], [-300, -190]]), 'ship', 2.2, {to: 1, dash: '4 6'});
  b += path(P([[285, 900], [285, 250], [300, 200], [330, 165], [385, 150], [2420, 150], [2450, 130], [2456, -860], [2435, -915], [2050, -920], [1250, -920]]), 'man', 4);
  b += path(P([[2530, -1080], [2490, -900], [2490, 900], [2530, 1080]]), 'air', 6) + path(P([[-300, 420], [224, 420], [224, 1080]]), 'air', 6);
  for (const [x, z] of [[560, 150], [1100, 150], [1640, 150], [2180, 150], [2050, -920]]) b += dot(X(x), Y(z), 6.5, '#fff', K.man, 3);
  for (const [x, z] of [[2490, -18], [224, 420]]) b += dot(X(x), Y(z), 9, '#fff', K.air, 4);
  b += num(X(1410), Y(300), 1, K.ship) + num(X(a - H.ship.off), Y(-52), 2, K.ship) + num(X(790), Y(250), 3, COLD) + num(X(520), Y(-250), 4, WARM) + num(X(1945), Y(-250), 5, K.dark) + num(X(2080), Y(118), 6, K.man) + num(X(2490), Y(640), 7, K.air) + num(X(224), Y(820), 7, K.air) + num(X(2731), Y(262), 8, K.dark) + num(X(-18), Y(262), 8, K.dark) + num(X(2860), Y(-30), 9, K.ship);
  b += text(1210, 118, 'к порту', {at: 'end', size: 15, fill: K.soft}) + path([[1140, 134], [1208, 134]], K.soft, 2, {to: 1, mark: 'ink'}) + text(30, 118, 'на запад', {size: 15, fill: K.soft});
  b += path([[30, 838], [30 + 500 * k, 838]], K.ink, 2.4) + text(30, 860, '500 м', {size: 13}) + text(230, 843, 'Числа на берегах: рост ступени, м', {size: 13, fill: K.soft});
  b += card(20, 884, 1200, 176);
  const L = [[1, 'Верхний порт над всем', '448 м вдоль щели'], [2, 'Большие корабли, 380 м', 'бортом к обоим концам'], [3, 'Доки в холодной стене', 'четыре яруса'], [4, 'Печи у края', 'по одной через 122 м'], [5, 'Мосты', 'три, от 560 м'], [6, 'Местная линия 3', 'четыре остановки у горы'], [7, 'Кольцо 2', 'мимо обоих концов горы'], [8, 'Пороги', 'два торговых корпуса, стоят и сейчас'], [9, 'Дорога барж', 'внизу, по расколу']];
  L.forEach(([i, p, q], j) => { b += list(46 + (j % 3) * 396, 918 + Math.floor(j / 3) * 50, [[i, p, q]]); });
  page('plan', 1240, 1080, 'Гора у щели, план', 'Верх рисунка север. Кто мимо неё едет и летит и что где стоит.', b);
}
