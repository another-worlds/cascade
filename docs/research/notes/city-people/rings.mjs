// Two rings of platforms against the thresholds of README.md:  node rings.mjs
// rings.json: the way, the stops, the platform. people.json: who lives where and works where.
// passports.json (city-hangars): what the six bodies ask for at 15:00. The city's solids are
// read from git at the commit named below. Everything is counted for one hour, both ways.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const CITY = '48d1a0f1', here = (f) => new URL(f, import.meta.url), read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));
const R = read('./rings.json'), {homes} = read('./people.json'), D = read('../city-hangars/passports.json'), P = R.platform;
const sum = (a) => a.reduce((x, y) => x + y, 0), n0 = (v) => Math.round(v).toLocaleString('ru-RU'), pc = (v) => `${Math.round(v * 100)} %`, min = (s) => (s / 60).toFixed(1);
const floor = P.long * P.wide * P.free, roomy = floor * P.roomy, dense = floor * P.dense, perHour = 3600 / P.headway;
const verdict = []; const judge = (id, ok, text) => { verdict.push([id, ok]); console.log(`${id} ${ok ? 'да' : 'НЕТ'}: ${text}`); };

// ---- the way by the bodies: a smooth curve, and the speed the bends, the start and the brakes allow
const smooth = (pts) => { const n = pts.length, out = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + n) % n]), m = Math.max(2, Math.round(Math.hypot(...b.map((v, k) => c[k] - v)) / 5)); for (let j = 0; j < m; j++) { const t = j / m; out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } } return out; };
const flat = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);
function drive(way) { // seconds from standing to standing
  const n = way.length, v = way.map((p, i) => { if (!i || i === n - 1) return 0; const a = way[Math.max(0, i - 4)], b = way[Math.min(n - 1, i + 4)], A = flat(a, p), B = flat(p, b), C = flat(a, b), s = (A + B + C) / 2, area = Math.sqrt(Math.max(0, s * (s - A) * (s - B) * (s - C))), r = area < 1e-3 ? 1e9 : A * B * C / (4 * area); return Math.min(P.near, Math.sqrt(P.side * r)); }), d = way.map((p, i) => (i ? flat(way[i - 1], p) : 0));
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * P.accel * d[i]));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * P.accel * d[i + 1]));
  return {metres: sum(d), run: sum(d.map((q, i) => (i ? 2 * q / Math.max(0.1, v[i] + v[i - 1]) : 0)))};
}
const straight = (L) => { const reach = P.far ** 2 / P.accel; return L > reach ? 2 * P.far / P.accel + (L - reach) / P.far : 2 * Math.sqrt(L / P.accel); };
const nodes = new Map(), legs = [];
for (const r of R.rings) {
  const way = r.way = smooth(r.near), k = r.stops.length; r.stops.forEach((s, i) => { nodes.set(s.id, {...s, ring: r.id, i}); if (s.near) s.at3 = way.reduce((b, p, j) => (Math.hypot(p[0] - s.at[0], p[2] - s.at[1]) < Math.hypot(way[b][0] - s.at[0], way[b][2] - s.at[1]) ? j : b), 0); });
  const between = (a, b) => { const out = []; for (let i = a.at3; ; i = (i + 1) % way.length) { out.push(way[i]); if (i === b.at3) return out; } };
  r.stops.forEach((s, i) => { const t = r.stops[(i + 1) % k], both = s.near && t.near && !r.links.some(([a, b]) => a === s.id && b === t.id), L = both ? null : Math.hypot(t.at[0] - s.at[0], t.at[1] - s.at[1]) * 1.08, w = both ? drive(between(s, t)) : {metres: L, run: straight(L)}; legs.push({ring: r.id, a: s.id, b: t.id, near: both, ...w}); });
  const mine = legs.filter((l) => l.ring === r.id); r.metres = sum(mine.map((l) => l.metres)); r.lap = sum(mine.map((l) => l.run)) + k * P.dwell; r.nearMetres = sum(mine.filter((l) => l.near).map((l) => l.metres)); r.platforms = Math.ceil(r.lap / P.headway) * 2;
}
// The short ways inside a ring: they work only when something is shut.
const links = R.rings.flatMap((r) => r.links.map(([a, b]) => { const p = nodes.get(a).at, q = nodes.get(b).at, L = Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.15; return {a, b, metres: L, run: straight(L)}; }));
// ---- the trips of the hour, both ways together
const perJob = D.city.commute / D.city.jobs, perTrade = D.city.shop / D.city.tradeJobs, SIX = Object.keys(R.bodies), portMore = 1 + 570 / (D.bodies.strelka0.jobs * perJob);
const trips = []; let farAway = 0;
for (const h of homes) {
  for (const g of SIX) { const v = (h.six[g] ?? 0) * (perJob * (g === 'strelka0' ? portMore : 1) + (g === 'span2' ? perTrade : 0)); if (v) trips.push({h, body: g, six: true, v}); }
  for (const s in h.other) trips.push({h, stop: s, six: h.id === 'anvil3', v: h.other[s] * perJob + (h.trade[s] ?? 0) * perTrade});
  farAway += h.jobsFar * perJob;
}
// ---- the quickest way over the rings; `shut`: legs that are cut, `dirs`: which ways each ring runs
const WAIT = P.headway / 2, LIFT = 150, turn = (m) => m / R.walk;
function net({shut = [], dirs = {}, help = false} = {}) {
  const out = new Map(), add = (a, b, t, l) => { if (!out.has(a)) out.set(a, []); out.get(a).push([b, t, l]); };
  for (const id of nodes.keys()) for (const d of [0, 1]) { add(id, `${id}>${d}`, WAIT, null); add(`${id}>${d}`, id, P.dwell / 2, null); }
  legs.forEach((l, i) => { if (shut.includes(i)) return; for (const d of dirs[l.ring] ?? [0, 1]) add(d ? `${l.b}>1` : `${l.a}>0`, d ? `${l.a}>1` : `${l.b}>0`, l.run + P.dwell, [i, d]); });
  if (help) for (const l of links) { add(l.a, l.b, WAIT + l.run + P.dwell, 'link'); add(l.b, l.a, WAIT + l.run + P.dwell, 'link'); }
  const [a, b] = R.transfer.between; add(a, b, turn(R.transfer.metres), null); add(b, a, turn(R.transfer.metres), null);
  const cache = new Map(), from = (s) => { if (cache.has(s)) return cache.get(s); const dist = new Map([[s, 0]]), prev = new Map(), done = new Set(); for (;;) { let u = null; for (const [k, v] of dist) if (!done.has(k) && (u === null || v < dist.get(u))) u = k; if (u === null) break; done.add(u); for (const [v, t, l] of out.get(u) ?? []) if (dist.get(u) + t < (dist.get(v) ?? Infinity)) { dist.set(v, dist.get(u) + t); prev.set(v, [u, l]); } } const o = {dist, prev}; cache.set(s, o); return o; };
  return {from};
}
function load(pick, state = {}) {
  const N = net(state), on = legs.map(() => [0, 0]), use = {}, times = []; let lost = 0, linked = {}, walk = 0;
  const ride = (a, b, v) => { const F = N.from(a); let k = b; const t = F.dist.get(b); if (t === undefined) return null; while (k !== a) { const [u, l] = F.prev.get(k); if (R.transfer.between.includes(u) && R.transfer.between.includes(k)) walk += v; if (l === 'link') linked[`${u}-${k}`] = (linked[`${u}-${k}`] ?? 0) + v; else if (l) { on[l[0]][l[1]] += v; if (u.split('>')[0] === a || !F.prev.get(u)?.[1]) use[u.split('>')[0]] = (use[u.split('>')[0]] ?? 0) + v; if (!k.includes('>') || k.split('>')[0] === b) use[b] = (use[b] ?? 0) + v; } k = u; } return t; };
  for (const t of trips) {
    if (!pick(t)) continue;
    const ends = t.body ? Object.entries(R.bodies[t.body]) : [[t.stop, 150]], F = N.from(t.h.stop);
    const [s, m] = ends.reduce((b, e) => ((F.dist.get(e[0]) ?? 1e9) + turn(e[1]) < (F.dist.get(b[0]) ?? 1e9) + turn(b[1]) ? e : b));
    if (F.dist.get(s) === undefined) { lost += t.v; continue; }
    const go = ride(t.h.stop, s, t.v / 2), back = ride(s, t.h.stop, t.v / 2); if (go === null || back === null) { lost += t.v; continue; }
    times.push([t, go + turn(t.h.metres) + turn(m) + 2 * LIFT, back + turn(t.h.metres) + turn(m) + 2 * LIFT]);
  }
  const top = Math.max(...on.flat()), at = legs[on.findIndex((o) => Math.max(...o) === top)];
  return {on, use, times, lost, top, at, walk, link: Math.max(0, ...Object.values(linked)), v: sum(times.map((x) => x[0].v))};
}
const part = (list, q) => { const s = [...list].sort((a, b) => a[0] - b[0]), all = sum(s.map((x) => x[1])); let c = 0; for (const [t, v] of s) { c += v; if (c >= all * q) return t; } };
const six = (t) => t.six, all = () => true, name = (id) => nodes.get(id).name, legName = (l) => `${name(l.a)} — ${name(l.b)}`;

console.log(`Платформа ${P.long} × ${P.wide} м: пола ${floor} м², просторно ${n0(roomy)}, плотно ${n0(dense)} человек. Раз в ${P.headway / 60} мин: ${n0(roomy * perHour)} и ${n0(dense * perHour)} в час в одну сторону`);
for (const r of R.rings) console.log(`${r.name}: ${(r.metres / 1000).toFixed(1)} км, у громад ${(r.nearMetres / 1000).toFixed(1)}, остановок ${r.stops.length}, круг ${min(r.lap)} мин, платформ ${r.platforms}`);
console.log(legs.filter((l) => l.near).map((l) => `  ${legName(l)}: ${Math.round(l.metres)} м, ${Math.round(l.run)} с`).join('\n'));
const A = load(six), B = load(all), told = D.city.commute + D.city.shop;
const worst = Math.max(...SIX.map((g) => Math.min(...Object.values(R.bodies[g]))));
console.log('');
judge('Т1', worst <= 300 && A.lost === 0, `до остановки от каждой громады не дальше ${worst} м; едут ${n0(A.v)} человек шести громад, без пути ${n0(A.lost)}`);
judge('Т2', A.top <= 0.85 * roomy * perHour, `самый тесный перегон ${legName(A.at)}: ${n0(A.top)} в час в одну сторону, занято ${pc(A.top / roomy / perHour)} просторных мест`);
console.log(`   с остальным городом: ${n0(B.v)} из ${n0(told)} поездок города, самый тесный ${legName(B.at)}: ${n0(B.top)}, ${pc(B.top / roomy / perHour)} просторных, ${pc(B.top / dense / perHour)} плотных. К работе дальше 800 м от остановки ${n0(farAway)}`);
judge('Т3', 3 * A.top <= dense * perHour, `шесть громад, втрое: ${n0(3 * A.top)} в час, ${pc(3 * A.top / dense / perHour)} плотных мест`);
console.log(`   весь город, втрое: ${pc(3 * B.top / dense / perHour)} плотных мест`);
// ---- something is broken
for (const [who, pick, base] of [['шесть громад', six, A], ['весь город', all, B]]) {
  let bad = {top: 0}, slow = {t: 0}, lost = 0, link = 0; const late = []; const time0 = new Map(base.times.map(([t, a, b]) => [t, (a + b) / 2]));
  const states = [...legs.map((l, i) => [`закрыт ${legName(l)}`, {shut: [i], help: true}]), ...R.rings.flatMap((r) => [0, 1].map((d) => [`${r.name}, одно направление`, {dirs: {[r.id]: [d]}, help: true}]))];
  for (const [text, s] of states) { const L = load(pick, s), more = part(L.times.map(([t, a, b]) => [(a + b) / 2 - time0.get(t), t.v]), 0.95); lost += L.lost; link = Math.max(link, L.link); if (more > 600) late.push(`${text} ${min(more)}`); if (L.top > bad.top) bad = {top: L.top, text, at: legName(L.at)}; if (more > slow.t) slow = {t: more, text}; }
  const line = `${who}: теснее всего, когда ${bad.text}: ${n0(bad.top)} на перегоне ${bad.at}, ${pc(bad.top / dense / perHour)} плотных мест; дольше всего, когда ${slow.text}: у 95 % плюс ${min(slow.t)} мин; без пути ${n0(lost)}; по перемычке до ${n0(link)} в час в одну сторону${late.length ? `; дольше 10 мин: ${late.join(', ')}` : ''}`;
  if (pick === six) judge('Т4', bad.top <= dense * perHour && slow.t <= 600 && !lost, line); else console.log('   ' + line);
}
const door = A.times.flatMap(([t, a, b]) => [[a, t.v / 2], [b, t.v / 2]]);
judge('Т5', part(door, 0.9) <= 37 * 60, `от двери до двери: у половины ${min(part(door, 0.5))} мин, у 90 % ${min(part(door, 0.9))}`);
// ---- the stops: on and off through one side of the platform
const swap = (L, k) => Object.entries(L.use).map(([id, v]) => [id, v, v / 2 / perHour / (nodes.get(id) ? 1 : 1) * k]).sort((a, b) => b[1] - a[1]), wide = P.openings * P.opening * P.flow;
const busy = swap(A, 1), city = swap(B, 1);
judge('Т6', busy[0][2] / wide <= P.dwell - 8 && busy[0][2] <= 0.95 * roomy * 2, `самая людная ${name(busy[0][0])}: ${n0(busy[0][1])} в час, за одну стоянку ${n0(busy[0][2])} человек через ${P.openings} проёмов по ${P.opening} м, это ${Math.round(busy[0][2] / wide)} с из ${P.dwell - 8}`);
console.log(`   весь город: ${name(city[0][0])}, ${n0(city[0][1])} в час, ${Math.round(city[0][2] / wide)} с`);
console.log('   остановки у громад, людей в час (шесть громад / весь город): ' + [...nodes.values()].filter((s) => s.near).map((s) => `${s.name} ${n0(A.use[s.id] ?? 0)} / ${n0(B.use[s.id] ?? 0)}`).join('; '));
// ---- the way against the bodies of the city
try {
  const solids = JSON.parse(execFileSync('git', ['show', `${CITY}:crates/cascade-core/data/mvp-places.json`], {cwd: fileURLToPath(here('.')), maxBuffer: 1 << 28})).city.solids.filter((s) => s.kind !== 'metro' && !/city_stop/.test(s.id ?? ''));
  const hits = new Map(); let least = 99, ships = 1e9, over = 1e9;
  for (const r of R.rings) for (const p of r.way) {
    for (const q of solids) { if (q.max[1] < p[1] - 12 || q.min[1] > p[1] + 7) continue; const d = Math.hypot(Math.max(q.min[0] - p[0], 0, p[0] - q.max[0]), Math.max(q.min[2] - p[2], 0, p[2] - q.max[2])) - P.wide / 2; if (d < 2) hits.set(q.id ?? q.min.join(), [d, q, p]); else least = Math.min(least, d); }
    for (const [x, z] of [[2, 81], [72, 81], [-136, 0]]) ships = Math.min(ships, Math.hypot(p[0] - x, p[2] - z));
    over = Math.min(over, p[1] - 12 + 75);
  }
  // The two ways only come near each other: the least plan distance between their middles, less a platform's width.
  let gap = 1e9; for (const p of R.rings[0].way) for (const q of R.rings[1].way) gap = Math.min(gap, Math.hypot(p[0] - q[0], p[2] - q[2]) - P.wide);
  judge('Т7', !hits.size && gap > 2 && ships >= 150 && over >= 80, `ближе 2 м тел ${hits.size}; ближе всего к местам кораблей ${Math.round(ships)} м; над дорогой кораблей в расколе ${Math.round(over)} м; между кольцами не меньше ${Math.round(gap)} м`);
  for (const [id, [d, q, p]] of hits) console.log(`   ${id} (${q.kind}) ${q.min.map(Math.round)} … ${q.max.map(Math.round)}: ${d.toFixed(1)} м у точки ${p.map(Math.round)}`);
} catch (e) { judge('Т7', false, `тела города не прочитаны: ${e.message.split('\n')[0]}`); }
// ---- lifts and doors inside the six: only counted
const G = {people: 60, speed: 7, climb: 60, stops: 6, stopSeconds: 14, doorSeconds: 40}, round = 2 * G.climb / G.speed + G.stops * G.stopSeconds + G.doorSeconds, one = 3600 / round * G.people * 2;
const need = SIX.map((g) => { const b = D.bodies[g], v = b.jobs * perJob + b.residents / D.city.people * told + (b.use === 'trade' ? b.jobs * perTrade : 0) + (b.transit ? 1140 : 0); return {g, v, lifts: Math.max(2, Math.ceil(v / one) + 1), doors: Math.max(2, Object.keys(R.bodies[g]).length), width: Math.max(3, Math.ceil(v / 3600 / P.flow * 2) / 2)}; });
judge('Т8', need.every((q) => (q.lifts - 1) * one >= q.v && (q.doors - 1) * q.width * P.flow * 3600 >= q.v), `большой лифт на ${G.people} человек возит ${n0(one)} в час; всего ${sum(need.map((q) => q.lifts))} вместо ${sum(SIX.map((g) => D.bodies[g].need.lifts))} малых`);
for (const q of need) console.log(`   ${q.g}: ${n0(q.v)} в час, лифтов ${q.lifts}, входов ${q.doors} по ${q.width} м`);
// ---- how long a platform has to be for the hardest case
console.log(`Самый тесный случай, весь город втрое за полчаса: хватает платформы ${Math.ceil(P.long * 3 * B.top / dense / perHour)} м`);
// ---- the train of today
const car = 2 * 2 * 7.86 * 3 * 0.8, today = 3600 / (184.06 / 5);
console.log(`\nНынешний поезд: пола ${car.toFixed(0)} м², просторно ${n0(car * P.roomy)}, плотно ${n0(car * P.dense)}; ${today.toFixed(0)} в час, просторно ${n0(car * P.roomy * today)}, плотно ${n0(car * P.dense * today)}. Платформа больше в ${(floor / car).toFixed(1)} раза`);
const own = sum(A.times.filter(([t]) => t.h.id === 'anvil3' && t.body).map(([t]) => t.v)); console.log(`Без дальней дуги: из ${n0(A.v)} человек шести громад до них доедут ${n0(own)}, это ${pc(own / A.v)}`);
console.log(`Пересадка на «Ступенях»: ${n0(A.walk)} в час шести громад, ${n0(B.walk)} весь город, ширина проходов ${(B.walk / 3600 / P.flow).toFixed(1)} м`);
const onNear = R.rings.map((r) => { const t = sum(legs.filter((l) => l.ring === r.id && l.near).map((l) => l.run)) + r.stops.filter((s) => s.near).length * P.dwell; return t / r.lap * r.platforms; }); console.log(`У шести громад одновременно видно платформ: ${onNear.map((v) => v.toFixed(0)).join(' и ')}`);
console.log(`Перемычки: ${links.map((l) => `${name(l.a)} — ${name(l.b)} ${(l.metres / 1000).toFixed(1)} км`).join(', ')}`);
console.log(`\nИтог: ${verdict.map(([id, ok]) => `${id} ${ok ? 'да' : 'НЕТ'}`).join(', ')}`);
process.exitCode = verdict.every((v) => v[1]) ? 0 : 1;
// For ../city-transit/transit.mjs: freight, rooms and the depot stand on the same rings.
export {A, B, D, P, R, SIX, homes, legs, name, net, nodes, perHour, six, all, load, trips, perJob, part};
