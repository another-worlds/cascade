// A day of ships round the gate station, the narrow form 60 x 6 km: node traffic.mjs
// Every ship is one thing with its own way: from the exit of the jump, 200 km out, to its gate and away again.
//   node traffic.mjs         the table and the checks, exit code 1 when one fails
//   node traffic.mjs json    places, ways, hours and one moment (18:05) for the drawings and the model
// km: x to starboard, y from the bow to the stern, z up, 0 is the platform. The rule that keeps the sky simple:
// everything flows one way, in from the bow, out toward the stern; small ships at the sides, shuttles over the edge, giants along the middle, out below.
// Speeds, stays and counts are guesses by Claude; ships per day come from stations.json.
import {readFileSync} from 'node:fs';
const G = JSON.parse(readFileSync(new URL('./stations.json', import.meta.url), 'utf8')).gate, ru = (v, d = 0) => v.toLocaleString('ru-RU', {maximumFractionDigits: d}), json = process.argv[2] === 'json';
function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(2512), bad = [];
// ---- mouths in the side of the hull, where each service needs them: [name, service, side, y, z, width m, height m, gates]
export const MOUTHS = [
  ['Патруль 2', 'patrol', 1, 1.2, -1.6, 280, 120, 2], ['Буксиры', 'tugs', -1, 1.7, -0.75, 620, 160, 8], ['Досмотр К', 'customs', 1, 2.3, -0.55, 520, 230, 2], ['Спасатели С1', 'rescue', -1, 4.0, -0.4, 220, 100, 2],
  ['А1–А3', 'docks', 1, 5.2, -0.5, 640, 260, 3], ['А4–А5', 'docks', 1, 6.0, -1.0, 420, 200, 2], ['А6', 'docks', 1, 7.3, -0.45, 300, 150, 1], ['Б1–Б2', 'docks', -1, 9.2, -0.5, 460, 220, 2], ['Б3–Б5', 'docks', -1, 10.7, -0.95, 700, 280, 3], ['Б6', 'docks', -1, 12.1, -0.45, 280, 150, 1],
  ['Больница', 'hospital', 1, 11.0, -0.4, 180, 90, 1], ['Спасатели С2', 'rescue', 1, 17.2, -0.4, 220, 100, 2],
  ...[18.9, 19.5, 20.1, 20.7].map((y, i) => [`Д${i + 1}`, 'cargo', 1, y, -0.62, 420, 240, 1]), ...[21.9, 22.5, 23.1].flatMap((y, i) => [[`Д${i * 2 + 5}`, 'cargo', 1, y, -0.5, 420, 240, 1], [`Д${i * 2 + 6}`, 'cargo', 1, y + 0.2, -1.1, 420, 240, 1]]), ...[24.9, 26.1, 26.7].map((y, i) => [`Д${i + 11}`, 'cargo', 1, y, i ? -0.55 : -0.9, 420, 240, 1]),
  ...[20.2, 20.8].map((y, i) => [`Д${i + 14}`, 'cargo', -1, y, -0.6, 420, 240, 1]), ...[22.8, 23.4, 24.0].flatMap((y, i) => [[`Д${i * 2 + 16}`, 'cargo', -1, y, -0.5, 420, 240, 1], [`Д${i * 2 + 17}`, 'cargo', -1, y - 0.15, -1.1, 420, 240, 1]]), ...[25.0, 26.8, 27.4].map((y, i) => [`Д${i + 22}`, 'cargo', -1, y, i ? -0.55 : -0.7, 420, 240, 1]),
  ['Патруль 1', 'patrol', -1, 25.7, -1.9, 560, 170, 6], ['Спасатели С3', 'rescue', -1, 31.5, -0.4, 220, 100, 2], ['Верфь, ворота 1', 'yard', 1, 37.0, -0.95, 900, 430, 1], ['Верфь, ворота 2', 'yard', -1, 42.0, -0.85, 620, 340, 1], ['Верфь, ворота 3', 'yard', 1, 45.0, -0.75, 380, 210, 1], ['Спасатели С4', 'rescue', 1, 46.4, -0.4, 220, 100, 2], ['Спасатели С5', 'rescue', -1, 55.0, -0.4, 220, 100, 2],
].map(([name, service, side, y, z, w, h, gates]) => ({name, service, side, y, z, w, h, gates}));
const hull = (z) => (z > 0.2 ? 3 : 3 * (1 - ((0.2 - z) / 3.7) ** 2.3) ** (1 / 2.3));
export const EPLACES = Array.from({length: 16}, (_, i) => ({name: `Е${i + 1}`, x: i % 2 ? 0.49 : -0.49, y: 18.9 + (i >> 1) * 1.2}));
// two arches from edge to edge (Alex, 25.12, 11:20: one or two, spread unevenly): [name, y, width, x of the foot, z of the foot, z of the top, what it is for]
export const ARCHES = [['К1', 12.65, 0.42, 2.1, 1.1, 2.75, 'переход между вокзалами В и Г, верхний зал, диспетчер'], ['К2', 33.3, 0.2, 2.05, 1.5, 3.05, 'краны верфи с борта на борт, приборы']].map(([name, y, w, x, z, top, why]) => ({name, y, w, x, z, top, why}));
// ---- the ways: [x, y, z, metres a second]
const WAY = {
  small: { name: 'малые корабли', in: (p) => { const s = p.side, w = hull(p.z); return [[s * 12, -200, 10, 1600], [s * 8, -14, 2.6, 260], [s * 6.4, p.y - 4.2, 0.7, 250], [s * 5.2, p.y - 1.5, p.z + 0.25, 90], [s * (w + 0.55), p.y - 0.22, p.z + 0.03, 25], [s * w, p.y, p.z, 5]]; }, out: (p) => { const s = p.side, w = hull(p.z); return [[s * w, p.y, p.z, 5], [s * (w + 0.5), p.y + 0.2, p.z - 0.05, 20], [s * 4.2, p.y + 1.6, p.z - 1.7, 90], [s * 4.2, p.y + 5, -5.6, 250], [s * 4.6, 66, -7, 260], [s * 12, 200, -40, 1600]]; } },
  shuttle: { name: 'челноки', in: (p) => [[p.side * 6, -200, 24, 1600], [p.side * 4.8, -12, 5.2, 220], [p.side * 4.6, p.y - 4, 3.6, 200], [p.side * 3.3, p.y - 1.1, 2.7, 70], [p.side * 1.95, p.y - 0.1, 1.3, 16], [p.side * 1.85, p.y, 0.21, 3]], out: (p) => [[p.side * 1.85, p.y, 0.21, 3], [p.side * 1.75, p.y + 0.1, 1.5, 16], [p.side * 1.5, p.y + 1.6, 4.4, 90], [p.side * 1.5, p.y + 8, 6.4, 220], [p.side * 1.5, 66, 8, 260], [p.side * 6, 200, 40, 1600]] },
  feeder: { name: 'фидеры', in: (p) => { const s = p.side, w = hull(p.z) + 0.03; return [[s * 26, -200, -6, 900], [s * 10, 2, -0.6, 120], [s * 9.4, p.y - 7, -0.5, 80], [s * 5.6, p.y - 1.8, p.z, 40], [s * (w + 0.6), p.y - 0.15, p.z, 9], [s * w, p.y, p.z, 2]]; }, out: (p) => { const s = p.side, w = hull(p.z) + 0.03; return [[s * w, p.y, p.z, 2], [s * (w + 0.6), p.y + 0.15, p.z - 0.03, 8], [s * 6.6, p.y + 2.4, p.z - 1.6, 45], [s * 8.4, p.y + 9, -7.6, 100], [s * 9, 66, -9.5, 240], [s * 26, 200, -50, 900]]; } },
  giant: { name: 'гиганты', in: (p) => [[0, -200, 12, 500], [0, -14, 2.2, 70], [0, 0, 1.75, 40], [0, p.y - 4, 1.7, 30], [p.x * 0.6, p.y - 1.2, 0.9, 8], [p.x, p.y, 0.12, 1.5]], out: (p) => [[p.x, p.y, 0.12, 1.5], [p.x * 0.8, p.y + 0.1, 1.0, 5], [0, p.y + 3.4, 3.4, 30], [0, 62, 10.5, 110], [0, 200, 60, 500]] },
  tanker: { name: 'танкеры', in: (p) => [[-20, 29, -200, 500], [-1.2, p.y - 0.4, -13, 50], [0, p.y, -4.6, 6], [0, p.y, -3.65, 1]], out: (p) => [[0, p.y, -3.65, 1], [0.3, p.y + 0.3, -5, 6], [2.2, 40, -18, 60], [30, 120, -200, 500]] },
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 1000, timed = (P) => { let t = 0; const T = [0]; for (let i = 1; i < P.length; i++) { t += dist(P[i - 1], P[i]) / ((P[i - 1][3] + P[i][3]) / 2); T.push(t); } return {P, T, len: t}; };
const at = (w, t) => { let i = 1; while (i < w.T.length - 1 && w.T[i] < t) i++; const a = w.P[i - 1], b = w.P[i], dt = w.T[i] - w.T[i - 1], s = Math.max(0, Math.min(dt, t - w.T[i - 1])), v = a[3], g = (b[3] - a[3]) / dt, f = (v * s + g * s * s / 2) / ((a[3] + b[3]) / 2 * dt); return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f).concat([0, 1, 2].map((k) => b[k] - a[k])); };
// ---- places and rules
const gatesOf = (names) => MOUTHS.filter((m) => names(m)).flatMap((m) => Array.from({length: m.gates}, (_, i) => ({...m, y: m.y + (m.gates > 1 ? ((i + 0.5) / m.gates - 0.5) * m.w / 1000 : 0), gate: i})));
const POOL = {
  small: [1, -1].map((s) => gatesOf((m) => m.service === 'docks' && m.side === s)), feeder: [1, -1].map((s) => gatesOf((m) => m.service === 'cargo' && m.side === s)),
  shuttle: [1, -1].map((s) => Array.from({length: 14}, (_, i) => ({name: `${s > 0 ? 'В' : 'Г'}${i + 1}`, service: 'terminals', side: s, y: (s > 0 ? 8.0 : 13.7) + i * 0.215, z: 0.21}))), giant: [EPLACES], tanker: [[{name: 'Ж1', y: 29.4}, {name: 'Ж2', y: 31.2}]],
};
// the gate itself is busy while the lock works: half of the 299 seconds of run.mjs for one way. a berth is busy for the whole stay
// out: ships that leave join one lane, so they too ask for a slot there. Without it the first run had pairs 100 m apart below the hull.
const RULE = { small: {gap: 60, outGap: 45, lock: 150}, shuttle: {gap: 60, outGap: 45, stay: 20 * 60}, feeder: {gap: 300, outGap: 300, stay: 6 * 3600}, giant: {gap: 1800, outGap: 900, stay: 24 * 3600}, tanker: {gap: 3600, outGap: 3600, stay: 6 * 3600} };
export const HOURS = [.62, .55, .5, .5, .6, .85, 1.1, 1.35, 1.43, 1.25, 1.05, .95, .95, 1, 1, 1.05, 1.15, 1.35, 1.43, 1.3, 1.1, .95, .8, .7]; const HM = HOURS.reduce((a, b) => a + b) / 24;
const DAY = 86400, START = -30 * 3600, moves = [], stats = {}, busyLog = [];
const stayOf = (id, k) => (id === 'small' ? (k === 'cargo' ? 40 * 60 : 3 * 3600) * (0.6 + 0.8 * R()) : RULE[id].stay * (0.8 + 0.4 * R()));
function arrivals(perDay, flat) { const T = []; for (let t = START; t < DAY; t += 60) { const h = Math.floor((((t / 3600) % 24) + 24) % 24), p = perDay / 1440 * (flat ? 1 : HOURS[h] / HM); if (R() < p) T.push(t + R() * 60); } return T; }
function fly(id, kind, t0, group, lanes) { // one ship: free slot in the lane, free gate, down, stay, up
  const rule = RULE[id], pool = POOL[id][group], g = pool.reduce((a, b) => ((a.free ?? START) <= (b.free ?? START) ? a : b)), way = timed(WAY[id].in(g)), back = timed(WAY[id].out(g)), lane = lanes[group];
  const enter = Math.max(t0, lane.next ?? START, (g.free ?? START) - way.len), wait = enter - t0, land = enter + way.len, stay = stayOf(id, kind); lane.next = enter + rule.gap;
  const out = lane.out ??= [], join = back.T[3]; let up = land + stay; for (let ok = false; !ok;) { const near = out.find((b) => Math.abs(b - up - join) < rule.outGap - 1e-6); if (near === undefined) ok = true; else up = near - join + rule.outGap; }
  out.push(up + join); g.free = rule.lock ? land + rule.lock : up + 60; const late = up - land - stay;
  moves.push({id, kind, g, enter, land, up, way, back, wait, stay, late});
}
const S = G.ships, lanes = {}; for (const id of Object.keys(POOL)) lanes[id] = POOL[id].map(() => ({}));
const list = []; for (const [id, k, n, flat] of [['small', 'own', S.own.perDay], ['small', 'cargo', S.cargo.perDay], ['shuttle', 'shuttle', S.shuttle.perDay], ['feeder', 'feeder', S.feeder.perDay, 1]]) for (const t of arrivals(n, flat)) list.push([id, k, t]);
for (let t = START; t < DAY; t += DAY / S.giant.perDay) list.push(['giant', 'giant', t + R() * 1800]); for (const h of [3, 11, 19]) for (const d of [-1, 0]) list.push(['tanker', 'tanker', (h + d * 24) * 3600]);
list.sort((a, b) => a[2] - b[2]); const turn = {small: 0, shuttle: 0, feeder: 0}; for (const [id, k, t] of list) fly(id, k, t, POOL[id].length > 1 ? (id === 'feeder' ? (turn.feeder++ % 24 < 13 ? 0 : 1) : turn[id]++ % 2) : 0, lanes[id]);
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
const LIMIT = {small: 0.15, shuttle: 0.15, feeder: 0.5, giant: 0.9, tanker: 0.9}; let worst = {}, close = 0, looked = 0;
for (const [a, b] of [[7.5, 9], [17.5, 19], [2.5, 3.5]]) for (let t = a * 3600; t < b * 3600; t += 3) { const L = sky(t); looked++; for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const d = dist(L[i].p, L[j].p) / 1000; if (d > 1.5 || L[i].to === L[j].to) continue; const need = Math.max(LIMIT[L[i].id], LIMIT[L[j].id]), key = [L[i].id + ' ' + L[i].dir, L[j].id + ' ' + L[j].dir].sort().join(' и '); if (!worst[key] || d < worst[key].d) worst[key] = {d, need, t, at: L[i].p.slice(0, 3).map((v) => +v.toFixed(1)), to: [L[i].to, L[j].to]}; if (d < need) close++; } }
const list2 = Object.entries(worst).sort((a, b) => a[1].d / a[1].need - b[1].d / b[1].need); if (!json) { console.log(`БЛИЖЕ ВСЕГО, ${ru(looked)} моментов`); for (const [k, w] of list2.slice(0, 9)) console.log(`  ${w.d < w.need ? 'НЕТ' : 'да '}  ${k}: ${ru(w.d * 1000)} м, надо ${ru(w.need * 1000)}; ${w.to.join(', ')}; точка ${w.at.join(' ')}`); }
// how far every way stays from the arches: limits fixed before the run, 300 m for small ships, 600 m for the giants
const ARCH_LIMIT = {small: 0.3, shuttle: 0.3, feeder: 0.3, giant: 0.6, tanker: 0.3}; const archD = {};
for (const id of Object.keys(POOL)) for (const w of POOL[id].flat().flatMap((g) => [timed(WAY[id].in(g)), timed(WAY[id].out(g))])) for (let t = 0; t < w.len; t += 1) { const p = at(w, t); for (const a of ARCHES) { const dy = Math.max(0, Math.abs(p[1] - a.y) - a.w / 2); if (dy > 1) continue; let d = 9; for (let i = 0; i <= 60; i++) { const f = i / 60 * Math.PI; d = Math.min(d, Math.hypot(p[0] - a.x * Math.cos(f), p[2] - a.z - (a.top - a.z) * Math.sin(f), dy)); } const k = `${id} у ${a.name}`; if (!(archD[k] <= d)) archD[k] = d; } }
if (!json) console.log('АРКИ, ближе всего'); for (const [k, d] of Object.entries(archD)) { const need = ARCH_LIMIT[k.split(' ')[0]]; if (d < need) bad.push(k); if (!json) console.log(`  ${d < need ? 'НЕТ' : 'да '}  ${k}: ${ru(d * 1000)} м, надо ${ru(need * 1000)}`); }
for (const [k, w] of list2) if (w.d < w.need) bad.push(k); for (const [id, lim] of [['small', 3], ['shuttle', 5], ['feeder', 60], ['giant', 720]]) if (stats[id].p95 > lim) bad.push(`${id} ждут`);
if (json) { const t = 18 * 3600 + 300, ways = {}; for (const id of Object.keys(POOL)) ways[id] = POOL[id].map((p) => { const g = p[Math.floor(p.length / 2)]; return {to: g.name, in: WAY[id].in(g), out: WAY[id].out(g), tin: timed(WAY[id].in(g)).T, tout: timed(WAY[id].out(g)).T}; });
  const stand = moves.filter((m) => m.land <= t && m.up > t).map((m) => ({id: m.id, kind: m.kind, at: m.g.name, land: +(m.land / 3600).toFixed(2), up: +(m.up / 3600).toFixed(2)})); console.log(JSON.stringify({mouths: MOUTHS, eplaces: EPLACES, arches: ARCHES, ways, ring: RING.filter((_, i) => i % 3 === 0), stats, hours, peak, moment: {time: '18:05', sky: sky(t), patrol: patrol(t), stand}})); }
else console.log(bad.length ? `\nНЕ СХОДИТСЯ: ${bad.join('; ')}` : '\nвсё сходится');
process.exitCode = bad.length ? 1 : 0;
