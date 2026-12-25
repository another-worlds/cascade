// A day of ships round the gate station, the narrow form 60 x 6 km: node traffic.mjs
// Every ship is one thing with its own way: from the exit of the jump, 200 km out, to its gate and away again.
//   node traffic.mjs         the table and the checks, exit code 1 when one fails
//   node traffic.mjs json    places, ways, hours and one moment for the drawings and the model: 18:05, or the minute of the day, json 430
// km: x to starboard, y from the bow to the stern, z up, 0 is the platform. The rule that keeps the sky simple:
// everything flows one way, in from the bow, out toward the stern; small ships at the sides, shuttles and traders over the bow to the front of the town, giants high along the middle, out above and below.
// Speeds, stays and counts are guesses by Claude; ships per day come from stations.json.
import {readFileSync} from 'node:fs';
const G = JSON.parse(readFileSync(new URL('./stations.json', import.meta.url), 'utf8')).gate, ru = (v, d = 0) => v.toLocaleString('ru-RU', {maximumFractionDigits: d}), day = process.argv[2] === 'day', json = day || process.argv[2] === 'json';
function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(2512), bad = [];
// ---- mouths in the side of the hull, where each service needs them: [name, service, side, y, z, width m, height m, gates]
export const MOUTHS = [
  ['Патруль 2', 'patrol', 1, 1.2, -1.6, 280, 120, 2], ['Буксиры', 'tugs', -1, 1.7, -0.75, 620, 160, 8], ['Досмотр К', 'customs', 1, 2.3, -0.55, 520, 230, 2], ['Спасатели С1', 'rescue', -1, 4.0, -0.4, 220, 100, 2],
  ['А1–А2', 'docks', 1, 5.2, -0.5, 430, 260, 2], ['А3–А4', 'docks', 1, 6.0, -1.0, 420, 200, 2], ['Б1–Б2', 'docks', -1, 9.2, -0.5, 460, 220, 2], ['Б3–Б4', 'docks', -1, 10.7, -0.9, 470, 260, 2],
  ['Больница', 'hospital', 1, 11.0, -0.4, 180, 90, 1], ['Спасатели С2', 'rescue', 1, 17.2, -0.4, 220, 100, 2],
  // all feeders on the port side, where the sorting stands behind the wall; the starboard side is the store and has no gates. three groups, two rows
  ...[18.7, 19.3, 19.9, 20.5, 21.1, 22.6, 23.2, 23.8, 24.4, 25.9, 26.5, 27.1].flatMap((y, i) => [[`Д${i * 2 + 1}`, 'cargo', -1, y, -0.5, 420, 240, 1], [`Д${i * 2 + 2}`, 'cargo', -1, y + 0.08, -0.95, 420, 240, 1]]),
  ['Патруль 1', 'patrol', -1, 25.7, -1.9, 560, 170, 6], ['Спасатели С3', 'rescue', -1, 31.5, -0.4, 220, 100, 2], ['Верфь, ворота 1', 'yard', 1, 37.0, -0.95, 900, 430, 1], ['Верфь, ворота 2', 'yard', -1, 42.0, -0.85, 620, 340, 1], ['Верфь, ворота 3', 'yard', 1, 45.0, -0.75, 380, 210, 1], ['Спасатели С4', 'rescue', 1, 46.4, -0.4, 220, 100, 2], ['Спасатели С5', 'rescue', -1, 55.0, -0.4, 220, 100, 2],
].map(([name, service, side, y, z, w, h, gates]) => ({name, service, side, y, z, w, h, gates}));
const hull = (z) => (z > 0.2 ? 3 : 3 * (1 - ((0.2 - z) / 3.7) ** 2.3) ** (1 / 2.3));
export const EPLACES = Array.from({length: 16}, (_, i) => ({name: `Е${i + 1}`, x: i % 2 ? 0.49 : -0.49, y: 18.9 + (i >> 1) * 1.2}));
// rings, by the words of Alex of 25.12, 13:10: the town stands under a big thick ring; the big rings go round the hull outside; a few thin ones stay.
// a thick one is a whole ellipse round the hull, inner half axes ax and az, thickness t; a thin one is an arc from edge to edge. each has its own work
export const RINGS = [
  {name: 'А', big: true, y: 13.7, w: 1.0, ax: 3.3, az: 3.26, zc: -0.36, t: 0.42, why: 'город под ним; кольцевая линия, диспетчерская на плече, дома с видом'},
  {name: 'Б', big: true, y: 39.0, w: 0.5, ax: 3.25, az: 3.1, zc: -0.45, t: 0.3, why: 'кран верфи: тележки несут секции корпусов с борта на борт'},
  {name: 'м1', y: 2.4, w: 0.12, x: 2.1, z: 0.9, top: 2.75, why: 'досмотр: луч проходит по кораблю на ходу'},
  {name: 'м2', y: 17.4, w: 0.10, x: 2.05, z: 1.2, top: 2.75, why: 'смена с борта на борт, связь'},
  {name: 'м3', y: 28.3, w: 0.08, x: 2.6, z: 0.7, top: 2.9, why: 'пожарная завеса у баков, начало'},
  {name: 'м4', y: 32.7, w: 0.08, x: 2.6, z: 0.9, top: 2.9, why: 'пожарная завеса, конец; трубы с борта на борт'},
  {name: 'м5', y: 53.2, w: 0.10, x: 2.4, z: 0.7, top: 2.5, why: 'силовая перемычка: энергия идёт двумя бортами'},
];
export const ARCHES = RINGS;
// the town stands on a base 250 m high: x to 1.3 km, y 11.5 to 16.5. the houses are highest under the ring
export const TOWN = {x: 1.3, y0: 11.5, y1: 16.5, base: 0.25, top: (y) => 0.6 + 0.4 * Math.exp(-(((y - 13.7) / 1.2) ** 2))};
// ---- the ways: [x, y, z, metres a second]
const WAY = {
  small: { name: 'малые корабли', in: (p) => { const s = p.side, w = hull(p.z); return [[s * 12, -200, 10, 1600], [s * 8, -14, 2.6, 260], [s * 6.4, p.y - 4.2, 0.7, 250], [s * 5.2, p.y - 1.5, p.z + 0.25, 90], [s * (w + 0.55), p.y - 0.22, p.z + 0.03, 25], [s * w, p.y, p.z, 5]]; }, out: (p) => { const s = p.side, w = hull(p.z); return [[s * w, p.y, p.z, 5], [s * (w + 0.5), p.y + 0.2, p.z - 0.05, 20], [s * 4.2, p.y + 1.6, p.z - 1.7, 90], [s * 4.2, p.y + 5, -5.6, 250], [s * 4.6, 66, -7, 260], [s * 12, 200, -40, 1600]]; } },
  // over the bazaar and the piers the rule is: come in low along your own lane beside the row, go out straight up. so the two never share a place
  trader: { name: 'торговцы', in: (p) => { const s = p.side; return [[s * 9, -200, 6, 1600], [s * 5.5, -13, 2.2, 240], [s * 1.6, -2.5, 1.0, 200], [p.lane, 7.2, 0.4, 50], [p.lane, p.y - 0.05, 0.16, 12], [p.x, p.y, 0.02, 3]]; }, out: (p) => { const s = p.side; return [[p.x, p.y, 0.02, 3], [p.x, p.y, 0.55, 14], [s * 1.9, p.y + 0.1, 1.1, 45], [s * 3.3, p.y + 0.8, 1.6, 90], [s * 5.0, p.y + 3.4, 1.7, 200], [s * 5.4, 62, 3, 260], [s * 9, 200, 12, 1600]]; } },
  shuttle: { name: 'челноки', in: (p) => { const s = p.side; return [[s * 6, -200, 24, 1600], [s * 4.8, -12, 5.2, 220], [s * 3.6, 5.4, 3.4, 200], [s * 1.0, 8.9, 1.75, 80], [p.lane, 10.0, 0.38, 30], [p.lane, p.y - 0.05, 0.3, 12], [p.x, p.y, 0.12, 3]]; }, out: (p) => { const s = p.side; return [[p.x, p.y, 0.12, 3], [p.x, p.y, 1.15, 18], [s * 2.3, p.y - 0.1, 2.4, 70], [s * 2.6, p.y + 1.6, 3.8, 120], [s * 2.6, p.y + 8, 6.4, 220], [s * 2.6, 66, 8, 260], [s * 6, 200, 40, 1600]]; } },
  feeder: { name: 'фидеры', in: (p) => { const s = p.side, w = hull(p.z) + 0.03; return [[s * 26, -200, -6, 900], [s * 10, 2, -0.6, 120], [s * 9.4, p.y - 7, -0.5, 80], [s * 5.6, p.y - 1.8, p.z, 40], [s * (w + 0.6), p.y - 0.15, p.z, 9], [s * w, p.y, p.z, 2]]; }, out: (p) => { const s = p.side, w = hull(p.z) + 0.03; return [[s * w, p.y, p.z, 2], [s * (w + 0.6), p.y + 0.15, p.z - 0.03, 8], [s * 6.6, p.y + 2.4, p.z - 1.6, 45], [s * 8.4, p.y + 9, -7.6, 100], [s * 9, 66, -9.5, 240], [s * 26, 200, -50, 900]]; } },
  giant: { name: 'гиганты', in: (p) => [[0, -200, 12, 500], [0, -14, 2.3, 70], [0, 0, 1.9, 40], [0, p.y - 4, 1.9, 30], [p.x * 0.6, p.y - 1.2, 0.9, 8], [p.x, p.y, 0.12, 1.5]], out: (p) => { const s = Math.sign(p.x); return [[p.x, p.y, 0.12, 1.5], [p.x * 1.2, p.y + 0.1, 1.0, 5], [s * 0.95, p.y + 1.6, 1.9, 20], [s * 0.95, 33.2, 1.9, 40], [s * 0.6, 38, 3.8, 70], [0, 62, 10.5, 110], [0, 200, 60, 500]]; } },
  tanker: { name: 'танкеры', in: (p) => [[-20, 29, -200, 500], [-1.2, p.y - 0.4, -13, 50], [0, p.y, -4.6, 6], [0, p.y, -3.65, 1]], out: (p) => [[0, p.y, -3.65, 1], [0.3, p.y + 0.3, -5, 6], [2.2, 40, -18, 60], [30, 120, -200, 500]] },
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 1000, timed = (P) => { let t = 0; const T = [0]; for (let i = 1; i < P.length; i++) { t += dist(P[i - 1], P[i]) / ((P[i - 1][3] + P[i][3]) / 2); T.push(t); } return {P, T, len: t}; };
const at = (w, t) => { let i = 1; while (i < w.T.length - 1 && w.T[i] < t) i++; const a = w.P[i - 1], b = w.P[i], dt = w.T[i] - w.T[i - 1], s = Math.max(0, Math.min(dt, t - w.T[i - 1])), v = a[3], g = (b[3] - a[3]) / dt, f = (v * s + g * s * s / 2) / ((a[3] + b[3]) / 2 * dt); return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f).concat([0, 1, 2].map((k) => b[k] - a[k])); };
// ---- places and rules
const gatesOf = (names) => MOUTHS.filter((m) => names(m)).flatMap((m) => Array.from({length: m.gates}, (_, i) => ({...m, y: m.y + (m.gates > 1 ? ((i + 0.5) / m.gates - 0.5) * m.w / 1000 : 0), gate: i})));
const POOL = {
  small: [1, -1].map((s) => gatesOf((m) => m.service === 'docks' && m.side === s)), feeder: [gatesOf((m) => m.service === 'cargo')],
  // the terminal is a comb before the bow face of the base: four piers, seven berths on each
  // the terminal is a comb before the bow face of the base: four piers, seven berths on each
  shuttle: [1, -1].map((s) => Array.from({length: 14}, (_, i) => { const c = [0.35, 0.95][Math.floor(i / 7)], e = i % 2 ? 1 : -1; return {name: `${s > 0 ? 'В' : 'Г'}${i + 1}`, service: 'terminals', side: s, x: s * (c + e * 0.1), lane: s * (c + e * 0.27), y: 10.42 + (i % 7) * 0.13, z: 0.12}; })),
  // small traders stand in the open on the bazaar before the terminal, twelve pads a side. The outer six stand 20 m nearer to the wall: their edge lay 16.5 m inside the red lane (Alex said yes, 25.12, 21:51)
  trader: [1, -1].map((s) => Array.from({length: 12}, (_, i) => { const c = [0.46, 1.10][Math.floor(i / 6)], e = i % 2 ? 1 : -1; return {name: `Т${(s > 0 ? 0 : 12) + i + 1}`, service: 'bazaar', side: s, x: s * (c + e * 0.16 + (c > 1 && e > 0 ? 0.02 : 0)), lane: s * c, y: 8.1 + Math.floor(i % 6 / 2) * 0.2, z: 0.02}; })),
  giant: [EPLACES], tanker: [[{name: 'Ж1', y: 29.4}, {name: 'Ж2', y: 31.2}]],
};
// the gate itself is busy while the lock works: half of the 299 seconds of run.mjs for one way. a berth is busy for the whole stay
// out: ships that leave join one lane, so they too ask for a slot there. Without it the first run had pairs 100 m apart below the hull.
const RULE = { small: {gap: 60, outGap: 45, lock: 150}, shuttle: {gap: 60, outGap: 45, stay: 20 * 60}, trader: {gap: 60, outGap: 45, stay: 40 * 60}, feeder: {gap: 300, outGap: 300, stay: 6 * 3600}, giant: {gap: 1800, outGap: 900, stay: 24 * 3600}, tanker: {gap: 3600, outGap: 3600, stay: 6 * 3600} };
export const HOURS = [.62, .55, .5, .5, .6, .85, 1.1, 1.35, 1.43, 1.25, 1.05, .95, .95, 1, 1, 1.05, 1.15, 1.35, 1.43, 1.3, 1.1, .95, .8, .7]; const HM = HOURS.reduce((a, b) => a + b) / 24;
const DAY = 86400, START = -30 * 3600, moves = [], stats = {}, busyLog = [];
const stayOf = (id, k) => (id === 'small' || id === 'trader' ? (id === 'trader' ? 40 * 60 : 3 * 3600) * (0.6 + 0.8 * R()) : RULE[id].stay * (0.8 + 0.4 * R()));
function arrivals(perDay, flat) { const T = []; for (let t = START; t < DAY; t += 60) { const h = Math.floor((((t / 3600) % 24) + 24) % 24), p = perDay / 1440 * (flat ? 1 : HOURS[h] / HM); if (R() < p) T.push(t + R() * 60); } return T; }
function fly(id, kind, t0, group, lanes) { // one ship: free slot in the lane, free gate, down, stay, up
  const rule = RULE[id], pool = POOL[id][group], g = pool.reduce((a, b) => ((a.free ?? START) <= (b.free ?? START) ? a : b)), way = timed(WAY[id].in(g)), back = timed(WAY[id].out(g)), lane = lanes[group];
  const enter = Math.max(t0, lane.next ?? START, (g.free ?? START) - way.len), wait = enter - t0, land = enter + way.len, stay = stayOf(id, kind); lane.next = enter + rule.gap;
  const out = lane.out ??= [], join = back.T[3]; let up = land + stay; for (let ok = false; !ok;) { const near = out.find((b) => Math.abs(b - up - join) < rule.outGap - 1e-6); if (near === undefined) ok = true; else up = near - join + rule.outGap; }
  out.push(up + join); g.free = rule.lock ? land + rule.lock : up + 60; const late = up - land - stay;
  moves.push({id, kind, g, enter, land, up, way, back, wait, stay, late});
}
const S = G.ships, lanes = {}; for (const id of Object.keys(POOL)) lanes[id] = POOL[id].map(() => ({}));
const list = []; for (const [id, k, n, flat] of [['small', 'own', S.own.perDay], ['trader', 'cargo', S.cargo.perDay], ['shuttle', 'shuttle', S.shuttle.perDay], ['feeder', 'feeder', S.feeder.perDay, 1]]) for (const t of arrivals(n, flat)) list.push([id, k, t]);
for (let t = START; t < DAY; t += DAY / S.giant.perDay) list.push(['giant', 'giant', t + R() * 1800]); for (const h of [3, 11, 19]) for (const d of [-1, 0]) list.push(['tanker', 'tanker', (h + d * 24) * 3600]);
list.sort((a, b) => a[2] - b[2]); const turn = {small: 0, trader: 0, shuttle: 0, feeder: 0}; for (const [id, k, t] of list) fly(id, k, t, POOL[id].length > 1 ? turn[id]++ % 2 : 0, lanes[id]);
// ---- the patrol: two pairs on one ring round everything, 150 m/s
const RING = Array.from({length: 73}, (_, i) => { const a = i / 72 * 2 * Math.PI; return [15 * Math.sin(a), 30 - 47 * Math.cos(a), 3.5 * Math.cos(a) - 0.5, 150]; }), ring = timed(RING), patrol = (t) => [0, 0.5].flatMap((f) => [0, 12].map((d) => at(ring, (((t - d) / ring.len + f) % 1 + 1) % 1 * ring.len)));
// ---- who is in the sky at a moment
const NEAR = (p) => Math.abs(p[0]) < 16 && p[1] > -20 && p[1] < 80 && Math.abs(p[2]) < 20;
export function sky(t) { const out = []; for (const m of moves) { if (t >= m.enter && t < m.land) out.push({id: m.id, dir: 'in', to: m.g.name, p: at(m.way, t - m.enter), left: m.land - t}); else if (t >= m.up && t < m.up + m.back.len) out.push({id: m.id, dir: 'out', to: m.g.name, p: at(m.back, t - m.up), left: 0}); } return out.filter((s) => NEAR(s.p)); }
// ---- results
const today = moves.filter((m) => m.enter >= 0 && m.enter < DAY), mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] ?? 0;
const from = (w, y0) => { let i = 0; while (i < w.P.length - 1 && w.P[i + 1][1] < y0) i++; return w.len - w.T[Math.min(i + 1, w.T.length - 1)]; };
if (!json) console.log('КОРАБЛИ, сутки');
for (const id of Object.keys(POOL)) { const a = today.filter((m) => m.id === id); stats[id] = {name: WAY[id].name, count: a.length, in: mean(a.map((m) => m.way.len)) / 60, near: mean(a.map((m) => m.way.len - m.way.T[1])) / 60, out: mean(a.map((m) => m.back.len)) / 60, wait: mean(a.map((m) => m.wait)) / 60, p95: pct(a.map((m) => m.wait), .95) / 60, stay: mean(a.map((m) => m.stay)) / 3600, late: pct(a.map((m) => m.late), .95) / 60}; const s = stats[id]; if (!json) console.log(`  ${s.name.padEnd(14)} ${String(s.count).padStart(4)}; от прыжка до места ${ru(s.in, 1)} мин, из них у станции ${ru(s.near, 1)}; ждут в среднем ${ru(s.wait, 1)}, 95 % до ${ru(s.p95, 1)}; стоят ${ru(s.stay, 1)} ч; окно на вылет ждут до ${ru(s.late, 1)}; уходят ${ru(s.out, 1)} мин`); }
const hours = Array.from({length: 24}, (_, h) => ({in: today.filter((m) => m.land >= h * 3600 && m.land < h * 3600 + 3600).length, sky: Math.max(...Array.from({length: 12}, (_, i) => sky(h * 3600 + i * 300).length))}));
const peak = Math.max(...hours.map((h) => h.sky)); if (!json) console.log(`  в небе у станции: от ${Math.min(...hours.map((h) => h.sky))} до ${peak} кораблей сразу, ещё 4 в патруле`);
// how close two ships ever come, away from their gates: every 3 seconds of the busiest two hours and of the quiet night
const LIMIT = {small: 0.15, trader: 0.15, shuttle: 0.15, feeder: 0.5, giant: 0.9, tanker: 0.9}; let worst = {}, close = 0, looked = 0;
for (const [a, b] of [[7.5, 9], [17.5, 19], [2.5, 3.5]]) for (let t = a * 3600; t < b * 3600; t += 3) { const L = sky(t); looked++; for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const d = dist(L[i].p, L[j].p) / 1000; if (d > 1.5 || L[i].to === L[j].to) continue; const need = Math.max(LIMIT[L[i].id], LIMIT[L[j].id]), key = [L[i].id + ' ' + L[i].dir, L[j].id + ' ' + L[j].dir].sort().join(' и '); if (!worst[key] || d < worst[key].d) worst[key] = {d, need, t, at: L[i].p.slice(0, 3).map((v) => +v.toFixed(1)), to: [L[i].to, L[j].to]}; if (d < need) close++; } }
const list2 = Object.entries(worst).sort((a, b) => a[1].d / a[1].need - b[1].d / b[1].need); if (!json) { console.log(`БЛИЖЕ ВСЕГО, ${ru(looked)} моментов`); for (const [k, w] of list2.slice(0, 9)) console.log(`  ${w.d < w.need ? 'НЕТ' : 'да '}  ${k}: ${ru(w.d * 1000)} м, надо ${ru(w.need * 1000)}; ${w.to.join(', ')}; точка ${w.at.join(' ')}`); }
// how far every way stays from the rings and the houses: the limits are those of the first run, 300 m for small ships, 600 m for the giants
const ARCH_LIMIT = {small: 0.3, trader: 0.3, shuttle: 0.3, feeder: 0.3, giant: 0.6, tanker: 0.3}; const archD = {};
for (const id of Object.keys(POOL)) for (const w of POOL[id].flat().flatMap((g) => [timed(WAY[id].in(g)), timed(WAY[id].out(g))])) for (let t = 0; t < w.len; t += 1) { const p = at(w, t); for (const a of ARCHES) { const dy = Math.max(0, Math.abs(p[1] - a.y) - a.w / 2); if (dy > 1) continue; let d = 9; if (a.big) { for (let i = 0; i < 120; i++) { const f = i / 60 * Math.PI; for (const e of [0, a.t]) d = Math.min(d, Math.hypot(p[0] - (a.ax + e) * Math.cos(f), p[2] - a.zc - (a.az + e) * Math.sin(f), dy)); } } else for (let i = 0; i <= 60; i++) { const f = i / 60 * Math.PI; d = Math.min(d, Math.hypot(p[0] - a.x * Math.cos(f), p[2] - a.z - (a.top - a.z) * Math.sin(f), dy)); } const k = `${id} у ${a.name}`; if (!(archD[k] <= d)) archD[k] = d; } }
for (const id of Object.keys(POOL)) for (const g of POOL[id].flat()) for (const w of [timed(WAY[id].in(g)), timed(WAY[id].out(g))]) for (let t = 0; t < w.len; t += 1) { const p = at(w, t); if (id === 'shuttle' && p[1] < TOWN.y0 && p[2] < 0.75) continue; const dx = Math.max(0, Math.abs(p[0]) - TOWN.x), dy = Math.max(0, TOWN.y0 - p[1], p[1] - TOWN.y1), dz = Math.max(0, p[2] - TOWN.top(Math.max(TOWN.y0, Math.min(TOWN.y1, p[1])))), d = Math.hypot(dx, dy, dz), k = `${id} у города`; if (!(archD[k] <= d) && d < 1.5) archD[k] = d; }
if (!json) console.log('КОЛЬЦА И ГОРОД, ближе всего'); for (const [k, d] of Object.entries(archD)) { const need = ARCH_LIMIT[k.split(' ')[0]]; if (d < need) bad.push(k); if (!json) console.log(`  ${d < need ? 'НЕТ' : 'да '}  ${k}: ${ru(d * 1000)} м, надо ${ru(need * 1000)}`); }
for (const [k, w] of list2) if (w.d < w.need) bad.push(k); for (const [id, lim] of [['small', 3], ['trader', 3], ['shuttle', 5], ['feeder', 60], ['giant', 720]]) if (stats[id].p95 > lim) bad.push(`${id} ждут`);
if (day) { // the whole day for the dispatcher page: every gate with its two ways, every ship as [gate, enter, land, up] in seconds
  const gates = [], num = new Map(), r3 = (P) => P.map((q) => q.map((v) => +v.toFixed(3))); for (const id of Object.keys(POOL)) for (const g of POOL[id].flat()) { num.set(g, gates.length); gates.push({id, name: g.name + (g.gates > 1 ? '.' + (g.gate + 1) : ''), x: +(g.x ?? (id === 'tanker' ? 0 : g.side * hull(g.z ?? 0))).toFixed(3), y: +g.y.toFixed(3), in: r3(WAY[id].in(g)), out: r3(WAY[id].out(g))}); }
  console.log(JSON.stringify({gates, rings: RINGS, town: {x: TOWN.x, y0: TOWN.y0, y1: TOWN.y1}, mouths: MOUTHS, moves: moves.filter((m) => m.up + m.back.len > 0 && m.enter < DAY).map((m) => [num.get(m.g), Math.round(m.enter), Math.round(m.land), Math.round(m.up)])}));
} else if (json) { const min = +(process.argv[3] ?? 1085), t = min * 60, ways = {}; for (const id of Object.keys(POOL)) ways[id] = POOL[id].map((p) => { const g = p[Math.floor(p.length / 2)]; return {to: g.name, in: WAY[id].in(g), out: WAY[id].out(g), tin: timed(WAY[id].in(g)).T, tout: timed(WAY[id].out(g)).T}; });
  const stand = moves.filter((m) => m.land <= t && m.up > t).map((m) => ({id: m.id, kind: m.kind, at: m.g.name, land: +(m.land / 3600).toFixed(2), up: +(m.up / 3600).toFixed(2)})); console.log(JSON.stringify({mouths: MOUTHS, eplaces: EPLACES, arches: ARCHES, ways, ring: RING.filter((_, i) => i % 3 === 0), stats, hours, peak, moment: {time: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`, sky: sky(t), patrol: patrol(t), stand}})); }
else console.log(bad.length ? `\nНЕ СХОДИТСЯ: ${bad.join('; ')}` : '\nвсё сходится');
process.exitCode = bad.length ? 1 : 0;
