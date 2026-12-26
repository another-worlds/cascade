// The sheets of docs/design/city-update/floors.md:  node floors-draw.mjs [rule|ladder]
import {K, pager, text, rect, card, poly, path, dot, DARK, OCH, RED, wrap, small} from './sheets.mjs';
import {G, giants, share} from './floors.mjs'; import {n0, f1} from './place.mjs';
const page = pager('floors', process.argv.slice(2)), step = G.floor * G.every, WALL = '#aeb4b9', DEEP = '#4a525a', GLOW = '#f3c987';
const man = (x, y, s, c = RED) => dot(x, y - 1.62 * s, .16 * s + 1, c) + path([[x, y - 1.45 * s], [x, y]], c, Math.max(2, .34 * s));
const why = (x, y, w, title, rows, n = 44) => { let b = card(x, y, w, 800) + text(x + 22, y + 32, title, {size: 19, bold: 1}), q = y + 64; for (const [h, t] of rows) { const L = wrap(t, n); b += text(x + 22, q, h, {size: 15, bold: 1}) + L.map((l, i) => small(x + 22, q + 20 + i * 18, l)).join(''); q += 34 + L.length * 18; } return b; };
{ // ---- 1. the rule: a section and a face of two streets
  const s = 6.6, z0 = 862, Z = (z) => z0 - z * s, X = (x) => 330 - x * s, U = (u) => 400 + u * s; let b = rect(40, 96, 330, 800, '#e3ebf0');
  // the section: rooms behind the wall, a balcony outside
  b += rect(40, 96, X(24) - 40, 800, WALL);
  for (let j = 0; j < 3; j++) for (let k = 0; k < 12; k++) { const z = j * step + k * G.floor; if (Z(z) < 100) break; const h = Math.min(G.floor * s, Z(z) - 96), belt = k >= 2 && k < 5 && j === 1, st = k < 2; if (st && k === 1) continue;
    const H = st ? Math.min(2 * G.floor * s, Z(z) - 96) : h; b += rect(X(24), Z(z) - H, 24 * s, H, st ? '#fbf3e4' : belt ? GLOW : '#c9ced2', DARK, .8); }
  for (let j = 0; j < 3; j++) { const z = j * step; if (Z(z) < 100) break; b += rect(X(0), Z(z), G.deep * s, 4, DARK) + path([[X(-3), Z(z)], [X(-3), Z(z + 1.15)]], DARK, 2) + dot(X(1.6), Z(z + 6.5), 4, OCH) + man(X(-1.3), Z(z), s) + man(X(9), Z(z), s, K.ink); }
  b += small(X(23), Z(step * .62) - 0, ['машины', 'и склады'], {bold: 1, fill: K.ink, halo: '#c9ced2'}) + small(X(23), Z(step + 14), 'смена', {bold: 1, fill: K.ink}) + small(X(23), Z(3), 'улица 7, 353 м', {bold: 1, fill: K.ink}) + small(X(23), Z(step + 3), 'улица 8, 403 м', {bold: 1, fill: K.ink});
  // the face
  b += rect(400, 96, 500, 800, WALL); for (let k = 0; Z(k * G.floor) > 100; k++) b += path([[400, Z(k * G.floor)], [900, Z(k * G.floor)]], '#8f969c', .8);
  for (let j = 0; j < 3; j++) { const z = j * step; if (Z(z) < 100) break; const top = Math.max(96, Z(z + 8.4)); b += rect(400, top, 500, Z(z) - top, DEEP); for (let u = 0; u < 75; u += 8.4) b += rect(U(u), top, 5, Z(z) - top, WALL); for (let u = 12.6; u < 75; u += G.lamp) b += rect(U(u) - 40, Z(z + 7), 80, 5 * s, GLOW, 'none', 0, 'opacity=".55" rx="16"') + rect(U(u) - 5, Z(z + 6.7), 10, 3, '#fff'); b += rect(400, Z(z) - 1, 500, 4, DARK) + path([[400, Z(z + 1.15)], [900, Z(z + 1.15)]], DARK, 1.4) + man(U(20 + j * 9), Z(z), s) + man(U(23 + j * 9), Z(z), s); }
  for (let k = 0; k < 3; k++) for (let u = 0; u < 75; u += 2.1) { const room = Math.floor(u / 8.4), on = (room * 7 + k * 5) % 10 < 8, x = U(u + .13); if (x + 1.85 * s < 900) b += rect(x, Z(step + 8.4 + k * 4.2 + 3.5), 1.85 * s, 2.4 * s, on ? ['#f7cf8f', '#f3c17a', '#cfe0ee'][room * 3 % 3 === 0 && (room + k) % 4 === 0 ? 2 : (room + k) % 2] : '#39424b'); }
  b += rect(U(2), Z(step - 3.2), 51 * s, 23 * s, '#7c3a24') + `<g transform="translate(${U(4)} ${Z(step - 3.2 - 20)}) scale(.76 1)">${text(0, 0, '400 м', {size: 16.8 * s / .72, bold: 1, fill: '#e2dccd'})}</g>` + path([[U(1), Z(step - 3.2)], [U(56), Z(step - 3.2)]], RED, 2) + small(U(2), Z(step - 3.2 - 23) + 18, 'верхний край поля ровно на 400 м', {bold: 1, fill: RED, halo: '#ffffffcc'});
  for (let z = 0; Z(z + 3.5) > 96; z += G.floor) for (const u of [57.2, 59.3]) b += rect(U(u), Z(z + 3.5), 1.85 * s, 2.4 * s, Math.round(z / G.floor) % 5 === 3 ? '#39424b' : '#f3c17a');
  const dim = (x, a, c, t) => path([[x, Z(a)], [x, Z(c)]], RED, 2) + path([[x - 5, Z(a)], [x + 5, Z(a)]], RED, 2) + path([[x - 5, Z(c)], [x + 5, Z(c)]], RED, 2) + small(x + 8, (Z(a) + Z(c)) / 2 + 5, t, {bold: 1, fill: RED, halo: '#ffffffcc'}); b += dim(826, 0, step, [`${f1(step)} м,`, '12 этажей']) + dim(520, 12.6, 16.8, 'этаж 4,2 м') + small(U(56), Z(18.4), ['лестница,', 'окно на этаже'], {at: 'end', bold: 1, fill: K.ink, halo: '#ffffffcc'});
  b += why(930, 96, 430, 'Правило', [
    ['Этаж всегда один', `${f1(G.floor)} м, у всех громад на одной отметке. Поэтому мост между ними ровный.`],
    ['Каждый двенадцатый этаж это улица', `Она открыта ветру и идёт вокруг громады. Балкон ${f1(G.deep)} м, перила, фонарь через ${f1(G.lamp)} м. По улице считают высоту.`],
    ['Светится смена, а не стена', `Пояс в три этажа горит там, где сейчас работают. В «Расколе» таких ${n0(giants[0].belts)} из ${n0(giants[0].long / G.stretch)} кусков улиц по ${n0(G.stretch)} м.`],
    ['Лестница через двести метров', `Окно на каждом этаже: двенадцать окон, и ты на следующей улице. До лестницы не дальше ${n0(G.stair.every / 2)} м.`],
    ['Остальное молчит', 'За глухой стеной машины, склады и руда.'],
    ['Число на стене', 'Высота над портом. Верх поля стоит ровно на сотне, как рейка у причала, улица чуть выше. Буквы 16,8 м, их читает пилот.'],
    ['Почему 50,4', 'Это 12 этажей громады и ровно 7 ярусов жилой стены. Улица 1 попала в принятый пояс входа, 45…75 м.'],
    ['Что это даёт игроку', 'Высоту считают глазами. Погас пояс, значит, смена встала: это видно с другого берега.']], 46);
  page('rule', 1380, 930, '1. Этаж, улица и пояс смены', 'Слева разрез стены, посередине её лицо. Красные люди в том же масштабе.', b); }
{ // ---- 2. the ladder of known sizes
  const s = .355, z0 = 850, Z = (z) => z0 - (z + 62) * s; let b = rect(40, 96, 900, 800, '#e3ebf0') + rect(40, Z(0), 900, 896 - Z(0), '#b9ab98');
  const shape = (g, cx) => { const w = g.street.map((h) => h.map((l) => l / Math.PI * .112 * s)), n = g.streets; let q = ''; for (let j = 0; j < n; j++) { const W = w.reduce((a, r) => a + (r[j] ?? 0), 0), z = j * step + (g.id === 'rift' ? -step : 0); if (z > g.top) break; q += rect(cx - W / 2, Z(Math.min(g.top, z + step)), W, (Math.min(g.top, z + step) - z) * s, WALL) + rect(cx - W / 2, Z(z) - 2.4, W, 2.4, OCH); if (j % 5 === (g.id === 'rift' ? 1 : 0) && j > 1) q += small(cx + W / 2 + 8, Z(z) + 4, `ул. ${g.id === 'rift' ? j - 1 : j}, ${n0(z)} м`, {fill: K.ink}); } return q + small(cx, Z(g.top) - 12, `${g.name}, ${n0(g.top)} м`, {at: 'middle', bold: 1, fill: K.ink, size: 15}); };
  b += shape(giants[0], 330) + shape(giants[1], 762); const said = (x, g) => path([[x, Z(0)], [x, Z(g.said[1])]], RED, 1.6) + path([[x, Z(g.said[0])], [x, Z(g.said[1])]], RED, 6) + small(x + 9, Z(g.said[1]) - 40, ['так её видели', 'посторонние:', `${g.said[0]}…${g.said[1]} м`], {bold: 1, fill: RED, halo: '#ffffffcc'}); b += said(60, giants[0]) + said(612, giants[1]);
  b += why(960, 96, 400, 'Чем мерить громаду', [
    ['Человек', '1,8 м. Виден у перил ближней улицы.'], ['Этаж', '4,2 м, чуть больше двух людей.'], ['Улица', '50,4 м, двенадцать этажей. Их считают: одна, две, семь.'], ['Громада', `У «Раскола» над портом ${giants[0].streets - 2} улиц, у «Каскада» ${giants[1].streets - 1}.`],
    ['Почему раньше сжималась', 'Окна были россыпью, и глаз брал каждое за обычное окно. Посторонние давали «Расколу» 500–1000 м, «Каскаду» 200–500.'],
    ['Что считает прогон', `Людей в смене ${n0(giants[0].now)} и ${n0(giants[1].now)}. На комнату у стены двое, наша догадка. Отсюда ${n0(giants[0].belts)} и ${n0(giants[1].belts)} светлых поясов, ${f1(share * 100)} % длины улиц.`],
    ['Сколько тока', `Фонари улиц «Раскола» берут ${f1(giants[0].MWlamps)} МВт из ${giants[0].MW}.`]], 42);
  page('ladder', 1380, 930, '2. Лестница известных размеров', 'Обе громады в одном масштабе. Рыжие линии это улицы, ширина взята из обхвата по модели.', b); }
