// The gates of the port over the slit by their thresholds (README.md, В1…В5, written before the first run): node ports.mjs
import {readFileSync} from 'node:fs';
import {P, column, masts} from './plan.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../../../../crates/cascade-core/data/${f}`, import.meta.url), 'utf8')), city = read('mvp-places.json').city, game = read('mvp-hangars.json');
const leg = (l, {v, a}) => (l = Math.abs(l), l < v * v / a ? 2 * Math.sqrt(l / a) : l / v + v / a), min = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const {list: G, cycle, drop, house} = P.ports;
const H = P.slit.half, lane = H - P.lanes.side / 2, S = P.streets.rooms, out = [], say = (id, ok, t) => out.push([ok, `${ok ? 'да ' : 'НЕТ'}  ${id}  ${t}`]);

/** Seconds of a room from the floor of a gate to the street over a mast: down the shaft, across or along; it starts aside as soon as its roof is out of the shaft. */
export function toMast(g, m) {
  const down = leg(P.storey.y - S.y, drop), clear = Math.max(0, P.slit.y[1] - P.room.h - S.y), early = clear > 0 ? Math.sqrt(2 * clear / drop.a) : 0;
  const cross = Math.abs(g.z - m.side * lane), along = Math.abs(g.x - m.x), turns = [cross, along].filter((l) => l > 0.5).map((l) => leg(l, S));
  return down + turns.reduce((a, b) => a + b, 0) - (turns.length ? Math.min(early, turns[0] / 2) : 0);
}
const own = P.own, deep = leg(own.y - S.y, P.mast), first = P.room.l + 5.5, into = leg(first, P.mast.slide) + leg(own.neck + P.room.l + 2.5 - first, P.mast.slide), locks = own.locks[0] + own.locks[1], me = {side: own.side, x: own.mast};
/** The whole way home from the touch of the floor: what the game measures, with the ride of the room replaced; and up. */
export const parts = (g) => ({gate: toMast(g, me), mast: deep, chamber: leg(first, P.mast.slide), locks, hall: into - leg(first, P.mast.slide)});
export const home = (g) => 115 - 45 + toMast(g, me) + deep + into + locks, away = (g) => 133 - 45 + toMast(g, me) + deep + into + locks;
const ways = G.map((g) => [g.id, home(g)]).sort((a, b) => a[1] - b[1]);
say('В4', ways[0][1] <= 180 && away(G.find((g) => g.id === ways[0][0])) <= 210, `домой ${ways.map(([n, t]) => `${n} ${min(t)}`).join(', ')}; наверх к ${ways[0][0]} ${min(away(G.find((g) => g.id === ways[0][0])))}`);

// ----- the load of the gates, one out, and an hour of the peak with the queue at them
const F = P.fleet, moves = Math.round((Math.round(F.people / F.per) + F.M) * F.day * F.peak * 2), one = cycle / 2, load = (n) => moves * one / 3600 / n;
say('В1', load(G.length) <= 0.85 && load(G.length - 1) <= 1, `${G.length} ворот заняты на ${Math.round(load(G.length) * 100)} %, без одних ${Math.round(load(G.length - 1) * 100)} %; закрыт целый берег: ${Math.round(load(G.length / 2) * 100)} %, половина кораблей ждёт на рейде и в ячейках`);
let seed = 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function hour() {
  const cells = []; masts.forEach((m, i) => column(m).forEach((c) => { for (let k = 0; k < (P.cells[c.kind]?.per ?? 0); k++) if (c.kind === 'S' || c.kind === 'M') cells.push([i, c.y]); }));
  const near = (m) => Math.min(...G.map((g) => toMast(g, m))); cells.sort((p, q) => (S.y - p[1]) / P.mast.v + near(masts[p[0]]) - (S.y - q[1]) / P.mast.v - near(masts[q[0]]));
  const T = 4 * 3600, calls = Array.from({length: moves * 4}, () => rnd() * T).sort((a, b) => a - b), car = masts.map(() => [0, 0]), gate = G.map(() => 0), wait = [];
  for (const t of calls) {
    const [i, y] = cells[Math.floor(rnd() ** 2.4 * cells.length)], m = masts[i], down = leg(S.y - y, P.mast), slip = leg(38, P.mast.slide) + 6;
    // The place first, then the way: the port gives the gate that will have the ship on its floor soonest; the ship leaves its cell when that gate will be free for it.
    const c = car[i].indexOf(Math.min(...car[i])), go = Math.max(t, car[i][c]), ready = go + down + slip + down, best = G.map((g, k) => [Math.max(ready + toMast(g, m), gate[k]), k]).sort((a, b) => a[0] - b[0])[0];
    car[i][c] = go + down * 2 + slip * 2; gate[best[1]] = best[0] + one; if (rnd() < 0.5) wait.push(best[0] + 8 - t);      // every second one goes up, the others come down and only hold the gate
  }
  wait.sort((a, b) => a - b); return [wait[Math.floor(wait.length / 2)], wait[Math.floor(wait.length * 0.95)]];
}
export let bad = [0, 0]; for (let k = 1; k <= 5; k++) { seed = 5 + k * 977; const x = hour(); if (x[1] > bad[1]) bad = x; }
say('В5', bad[0] <= 240 && bad[1] <= 360, `худший из пяти дней: половина до ${min(bad[0])}, 95 % до ${min(bad[1])}`);

// ----- the flight lines: the line of А1 as the game has it up to the split of the rift, then along the arm
const dist = (a, b) => Math.hypot(...[0, 1, 2].map((k) => b[k] - a[k]));
export function curve(Q, gap = 6) { const o = [], last = Q.length - 1; for (let i = 0; i < last; i++) { const L = dist(Q[i], Q[i + 1]) || 1e-9, n = Math.max(2, Math.ceil(L / gap)), V = [0, 1, 2], slope = (j) => (j <= 0 || j >= last ? null : V.map((k) => ((Q[j][k] - Q[j - 1][k]) / (dist(Q[j - 1], Q[j]) || 1e-9) + (Q[j + 1][k] - Q[j][k]) / (dist(Q[j], Q[j + 1]) || 1e-9)) / 2)), ch = V.map((k) => (Q[i + 1][k] - Q[i][k]) / L), a = slope(i) ?? ch, b = slope(i + 1) ?? ch; for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; o.push(V.map((k) => (2 * t3 - 3 * t2 + 1) * Q[i][k] + (t3 - 2 * t2 + t) * L * a[k] + (3 * t2 - 2 * t3) * Q[i + 1][k] + (t3 - t2) * L * b[k])); } } o.push(Q[last].slice(0, 3)); return o; }
export function line(g) {
  if (g.id === 'А1') return game.lines.in[0]; if (g.id === 'А2') return game.lines.in[1];
  const s = g.side, base = game.lines.in[0], cut = base.findIndex((p) => p[0] >= -420), far = base.slice(0, cut + 1), Z = Math.abs(g.z), arm = s > 0 ? [[-300, -42, 70], [-190, -40, 170]] : [[-300, -64, -80], [-190, -54, -172]];      // under the deck that hangs at the mouth of the north arm
  if (g.x > 60) arm.push([-90, -38, 199 * s], [g.x - 92, -36, 203 * s]); else arm.push([g.x - 72, -38, 201 * s]);
  return [...far, ...arm, [g.x - 12, -30, 190 * s], [g.x, -12, 172 * s], [g.x, 20, 158 * s], [g.x, 28, 140 * s], [g.x, 27, (Z + 38) * s], [g.x, 25.4, (Z + 5) * s], [g.x, 24.6, Z * s], [g.x, 23.5, Z * s]];
}
const solids = city.solids.filter((x) => x.kind !== 'traffic'), rows = [];
for (const g of G) { let w = [1e9], len = 0; const pts = curve(line(g)); pts.forEach((p, j) => { if (j) len += dist(pts[j - 1], p); if (Math.abs(p[0] - g.x) < 16 && Math.abs(p[2]) < 129 && Math.sign(p[2]) === g.side) return; for (const x of solids) { if (/hangar_[12]/.test(x.id) && g.id.startsWith('А')) continue; const d = Math.hypot(...[0, 1, 2].map((k) => Math.max(x.min[k] - p[k], p[k] - x.max[k], 0))); if (d < w[0]) w = [d, x.id, p.map(Math.round)]; } }); rows.push([g.id, w, len]); }
say('В2', rows.every((r) => r[1][0] >= 25), rows.map(([n, w]) => `${n} ${w[0].toFixed(0)} м${w[0] < 25 ? ` (${w[1]} у ${w[2]})` : ''}`).join(', '));

const fresh = G.filter((g) => !['А1', 'А2'].includes(g.id)), hits = fresh.flatMap((g) => { const z0 = Math.abs(g.z) - 20, z1 = 129; return solids.filter((x) => x.kind !== 'quay' && x.max[1] > 20.4 && x.min[1] < 36 && ((x.max[0] > g.x - house[0] && x.min[0] < g.x + house[0] && (g.side > 0 ? x.max[2] > z0 && x.min[2] < z0 + house[1] : x.min[2] < -z0 && x.max[2] > -z0 - house[1])) || (x.max[0] > g.x - 15 && x.min[0] < g.x + 15 && (g.side > 0 ? x.max[2] > z0 && x.min[2] < z1 : x.min[2] < -z0 && x.max[2] > -z1)))).map((x) => [g.id, x.id, x.kind ?? 'mass']); });
say('В3', hits.every((x) => x[2] === 'mass'), `дома новых ворот врезаны в громады ${[...new Set(hits.map((x) => `${x[0]}: ${x[1]}${x[2] === 'mass' ? '' : ` (${x[2]})`}`))].join(', ')}`);
if (process.argv[1]?.endsWith('ports.mjs')) { console.log(out.map((x) => x[1]).join('\n')); process.exitCode = out.some((x) => !x[0]) ? 1 : 0; }
