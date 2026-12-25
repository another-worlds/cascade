// Sheet 6: who sees what over the blind strip. A cut through the planet to scale. Drawn by dark.mjs.
import { C, Sheet, n } from '../kit.mjs';
export function sheet(D, V, L, { good, folk }) {
  const s = new Sheet({ w: 1800, h: 1000, name: 'sheet-6-slepaya.svg', k: 1, x0: 0, z0: 0, title: `Лист 6. «${D.name}»: почему закон туда не достаёт`, sub: 'Разрез планеты в масштабе. Луна далеко за правым краем, 60 тысяч километров.' });
  const R = 430, O = [560, 960], r = Math.PI / 180, P = (deg, km = 0) => { const q = R * (1 + km / D.planet_km); return [O[0] + q * Math.sin(deg * r), O[1] - q * Math.cos(deg * r)]; }, arc = (a, b, km) => Array.from({ length: 60 }, (_, i) => P(a + (b - a) * i / 59, km));
  const edge = V.see / D.planet_km / r, S = P(0, D.station_km), far = (sign, t) => { const p = P(sign * edge), dx = p[0] - S[0], dy = p[1] - S[1]; return [p[0] + dx * t, p[1] + dy * t]; };
  // what the station sees, what it does not
  s.path([S, P(-edge), ...arc(-edge, edge), P(edge)], { f: '#dcebf5', z: 1 }); const low = far(1, (960 - P(edge)[1]) / (P(edge)[1] - S[1])); s.path([P(edge), low, P(90)].concat(arc(90, edge)), { f: '#3a3f46', z: 1, o: 0.2 });
  s.path([...arc(-90, 90), [O[0] - R, 960]], { f: C.rock, c: C.ink, w: 2, z: 1 }); for (const k of [-1, 1]) s.path([S, k > 0 ? low : far(k, 0.45)], { c: C.water, w: 2.4, d: '9 6' });
  s.path(arc(-edge, edge), { c: C.water, w: 8 }); s.path(arc(V.arc - 3.2, V.arc + 3.2), { c: '#6f9a4a', w: 11 });
  // the way of the boat: from behind the planet, low
  const way = [[1078, 984], P(84, 95), P(77, 50), P(70, 26), P(62, 13), P(56, 8), P(V.arc, 3)]; s.path(way, { c: C.red, w: 3.4, d: '3 8' });
  const pin = (p, t, dx, dy, c = C.ink, a) => { s.out.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="7" fill="${c}" stroke="#fff" stroke-width="2"/>`); t.forEach((x, i) => s.text(p[0] + dx, p[1] + dy + i * 18, x, { b: i === 0, c: i ? C.soft : c, s: i ? 14 : 16, a })); };
  pin(S, ['«Ворота»', `${n(D.station_km)} км над городом`], 14, -8, C.water); pin(P(0), ['Каскад', '671 тысяча человек'], 0, 32, C.ink, 'middle'); pin(P(V.arc), [`«${D.name}»`, `${n(D.km_from_city)} км от города`, 'рабочие едут из-за края'], -18, 24, C.red, 'end');
  const m = P(edge); s.path([m, [m[0] + 150, m[1] - 150]], { c: C.soft, w: 1.2 }); s.text(m[0] + 156, m[1] - 160, `Край зрения станции: ${n(V.see)} км`, { b: 1, c: C.water }); s.text(m[0] + 156, m[1] - 142, `Над полосой она видит только то, что выше ${n(V.roof)} км`, { c: C.soft });
  s.path([[1052, 880], [1192, 880]], { c: C.soft, w: 1.2 }); s.text(1200, 886, 'Здесь станция слепа', { s: 18, b: 1, c: '#3a3f46' }); s.text(1200, 936, 'Лодка без позывного:', { b: 1, c: C.red }); s.text(1200, 955, 'из-за планеты и низко', { c: C.red });
  s.column(1370, 130, 50); s.head('Кто кормит полосу, кредитов в сутки');
  const rows = [['Рабочие южных полей', L.field, '#6f9a4a'], ['Ночная смена города', L.shift, C.red], ['Старые фидеры', L.scrap, C.red], ['Добыча с Луны', L.loot, C.red]], top = Math.max(...rows.map(x => x[1]));
  for (const [t, v, c] of rows) { s.text(1370, s.cy, t, { b: 1 }); s.raw(1370, s.cy + 8, Math.max(2, v / top * 390), 16, { f: c }); s.text(1370, s.cy + 42, `${n(v)} кр, это ${n(folk(v))} чел.`, { c: C.soft }); s.cy += 66; }
  s.words(['Зелёное законно, красное нет. Беззаконное место живёт на зарплату честных соседей.']);
  s.head('Почему молчат'); s.words([`Сбор с лодки товаров ${n(good.wares.base * D.boat.cap_t * 0.02)} кр, а воды на круг она сожжёт на ${n(V.fuel)}. Сбор обходить незачем.`, 'Молчит тот, у кого на груз нет бумаги.', 'Всё держится на том, что у планеты один глаз. Один спутник над полями, и места без закона нет.']);
  s.save(new URL('sheet-6-slepaya.svg', import.meta.url), `Разрез планеты: станция над городом видит ${n(V.see)} км, полоса стоит в ${n(D.km_from_city)} км, за краем её зрения`);
}
