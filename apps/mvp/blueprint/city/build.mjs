// The masterplan of the city that already stands: node blueprint/city/build.mjs → city/city.json
//
// The masses, the works and the rift are the game's own (gen-places.mjs), they
// do not move. The plan gives each body a use, finds where people cannot live,
// and lays the streets where the trips want to go. In this order:
//
//   1. parcels     every mass and every tile of the works, with the floors where people are
//   2. gaps        which bodies are dirty, and how far from them nobody lives (СанПиН, five classes)
//   3. uses        who pays more for the place takes it: offices, stores, homes, machines
//   4. trips       jobs → people → services (Lowry), who goes where (gravity)
//   5. streets     a grid over the roofs; trips look for the cheapest way, a way used by many gets
//                  cheaper, a way used by few is not built. The rift is crossed where it pays.
//   6. levels      the deck goes over the roofs under it and climbs no steeper than 5 %
//
// flow.mjs then lives in this plan: demand of an hour, traffic lights, prices, stalls.
// Numbers with their sources are in the notes of ПВ-051; what we assume ourselves is in GUESS.
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {GUESS, NORM, lowry, ways} from './rules.mjs';

const here = dirname(fileURLToPath(import.meta.url)), city = JSON.parse(readFileSync(join(here, '../../../../crates/cascade-core/data/mvp-places.json'), 'utf8')).city, BOX = JSON.parse(readFileSync(join(here, '../../models/masses.json'), 'utf8'));
const by = (k) => city.decor.find((d) => d.kind === k), list = by('masses').list, STEP = 200, R = 11600, UP = 20;
const drop = (x, z) => (x * x + z * z) / 2e6;                         // the ground bends away
const sum = (l, f = (v) => v) => l.reduce((s, v) => s + f(v), 0), r1 = (v) => Math.round(v * 10) / 10, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- 1. parcels ----------

// The roofs of the works along their four sides, m over the ground (models/city.glb, the strip of 14 m): x−, x+, z−, z+.
const ROOF = {works_a: [24, 46, 46, 54], works_b: [31, 31, 54, 34], works_c: [32, 42, 34, 44], works_far_a: [34, 16, 34, 24], works_far_b: [16, 16, 16, 40]};
const parcels = [], tiles = [], walls = [];                            // walls: what a street cannot pass, plan rectangles
const rect = (x, z, yaw, x0, z0, x1, z1, sx, sz) => ({x: x + Math.cos(yaw) * (x0 + x1) / 2 * sx + Math.sin(yaw) * (z0 + z1) / 2 * sz, z: z - Math.sin(yaw) * (x0 + x1) / 2 * sx + Math.cos(yaw) * (z0 + z1) / 2 * sz, hx: (x1 - x0) / 2 * sx, hz: (z1 - z0) / 2 * sz, c: Math.cos(yaw), s: Math.sin(yaw)});
const near = (r, x, z) => { const dx = x - r.x, dz = z - r.z, u = Math.abs(dx * r.c - dz * r.s) - r.hx, v = Math.abs(dx * r.s + dz * r.c) - r.hz; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0); };
const steam = by('steam').list.map((q) => [q[0], q[2]]);
for (const [kind, all] of Object.entries(list)) {
  if (ROOF[kind]) {
    for (const [x, y, z, yaw, sx, sy, sz] of all) {
      const turn = Math.round(yaw / (Math.PI / 2)) & 3, sides = ROOF[kind].map((h) => h * sy), w = [[0, 1, 2, 3], [3, 2, 0, 1], [1, 0, 3, 2], [2, 3, 1, 0]][turn];
      tiles.push({x, z, half: 200 * sx, roof: w.map((i) => sides[i]), heavy: !kind.includes('far'), kind});
    }
    continue;
  }
  if (!BOX[kind]) continue;
  all.forEach(([x, y, z, yaw, sx, sy, sz], i) => {
    const boxes = BOX[kind].map((b) => ({...rect(x, z, yaw, b[0], b[2], b[3], b[5], sx, sz), y0: b[1] * sy, y1: b[4] * sy}));
    for (const b of boxes) if (b.y1 > 12 && b.y0 < 110) walls.push(b);
    if (kind === 'duct') return;
    const low = boxes.filter((b) => b.y0 < 40), xs = low.flatMap((b) => [b.x - Math.abs(b.c) * b.hx - Math.abs(b.s) * b.hz, b.x + Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz]), zs = low.flatMap((b) => [b.z - Math.abs(b.s) * b.hx - Math.abs(b.c) * b.hz, b.z + Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz]);
    const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    parcels.push({id: `${kind}${i}`, kind, x: (box[0] + box[2]) / 2, z: (box[1] + box[3]) / 2, box, boxes, round: sum(low, (b) => 4 * (b.hx + b.hz) * (b.y1 > 110 ? 1 : 0.4)), high: Math.max(...boxes.map((b) => b.y1)), steam: steam.some(([sx_, sz_]) => sx_ > box[0] - 30 && sx_ < box[2] + 30 && sz_ > box[1] - 30 && sz_ < box[3] + 30)});
  });
}
const P = Object.fromEntries(parcels.map((p) => [p.id, p])), port = P.strelka0, gate = P.gate0, head = P.cascade0;

// The rift: how far a point is from its edge (inside: less than zero).
const arms = city.river.map((r) => ({half: r.width / 2, p: r.points}));
const rift = (x, z) => { let d = 1e9; for (const a of arms) for (let i = 0; i + 1 < a.p.length; i++) { const [ax, az] = a.p[i], [bx, bz] = a.p[i + 1], L2 = (bx - ax) ** 2 + (bz - az) ** 2, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2, 0, 1); d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) - a.half); } return d; };

// ---------- 5a. the grid the streets may use ----------

const N = Math.floor(R / STEP), id = (i, j) => (i + N) * (2 * N + 1) + j + N, nodes = new Map(), edges = [], out = Array.from({length: (2 * N + 1) ** 2}, () => []);
const free = (x, z, m) => { for (const w of walls) if (Math.abs(w.x - x) < 700 && Math.abs(w.z - z) < 700 && near(w, x, z) < m) return false; return true; };
const CORE = (x, z) => x > -330 && x < 360 && Math.abs(z) < 270;       // the port's own streets are the game's
for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const x = i * STEP, z = j * STEP; if (Math.hypot(x, z) < R && !CORE(x, z) && rift(x, z) > 34 && free(x, z, 34)) nodes.set(id(i, j), {i, j, x, z}); }
const under = (x0, z0, x1, z1) => {                                    // the highest roof under a piece of street
  let h = 0; const alongX = z0 === z1, a = Math.min(alongX ? x0 : z0, alongX ? x1 : z1), b = Math.max(alongX ? x0 : z0, alongX ? x1 : z1), c = alongX ? z0 : x0;
  for (const t of tiles) { const u = alongX ? t.x : t.z, v = alongX ? t.z : t.x; if (u + t.half < a + 1 || u - t.half > b - 1) continue; const d = c - v; if (Math.abs(d) > t.half + 3) continue; h = Math.max(h, Math.abs(Math.abs(d) - t.half) < 20 ? t.roof[(alongX ? 2 : 0) + (d > 0 ? 1 : 0)] : Math.max(...t.roof)); }
  return h;
};
const join2 = (e) => { edges.push(e); out[e.a].push([e.b, e, e.axis]); out[e.b].push([e.a, e, e.axis]); };
for (const [k, n] of nodes) for (const [di, dj] of [[1, 0], [0, 1]]) {
  // Straight on until the next place to stand; over the rift that is a bridge.
  let over = false, ok = true, m = null, q = 0;
  for (q = 1; q <= 5; q++) {
    for (let s = 0; s <= 20 && ok; s++) { const x = n.x + di * STEP * (q - 1 + s / 20), z = n.z + dj * STEP * (q - 1 + s / 20), d = rift(x, z); if (d < 4) over = true; if (!free(x, z, 19) || CORE(x, z)) ok = false; }
    if (!ok) break;
    m = id(n.i + di * q, n.j + dj * q); if (nodes.has(m)) break; m = null; if (!over) break;
  }
  if (!ok || m === null) continue;
  const o = nodes.get(m); join2({a: k, b: m, axis: di ? 0 : 1, L: q * STEP, bridge: over, roof: under(n.x, n.z, o.x, o.z)});
}
// Only what hangs together counts as a grid.
{ const seen = new Set(), go = [id(-3, -4)]; for (const k of nodes.keys()) if (Math.hypot(nodes.get(k).x - 200, nodes.get(k).z - 400) < 10) go.push(k); while (go.length) { const k = go.pop(); if (seen.has(k) || !nodes.has(k)) continue; seen.add(k); for (const [b] of out[k]) go.push(b); } for (const k of [...nodes.keys()]) if (!seen.has(k)) nodes.delete(k); }

// Where a body meets the street: straight from a node of the grid to its wall.
function doorOf(p) {
  let best = null;
  for (const [k, n] of nodes) {
    const [x0, z0, x1, z1] = p.box, inX = n.x > x0 + 24 && n.x < x1 - 24, inZ = n.z > z0 + 24 && n.z < z1 - 24; if (inX === inZ) continue;
    const to = inX ? [n.x, n.z < z0 ? z0 : z1] : [n.x < x0 ? x0 : x1, n.z], L = Math.hypot(n.x - to[0], n.z - to[1]); if (L > 330 || L < 30) continue;
    // The wall itself: the first box of this body on the line, and nothing else before it.
    const ux = Math.sign(to[0] - n.x), uz = Math.sign(to[1] - n.z); let hit = null, over = false, ok = true;
    for (let s = 0; s < 420 && !hit && ok; s += 5) { const x = n.x + ux * s, z = n.z + uz * s; if (rift(x, z) < 4) over = true; if (p.boxes.some((b) => b.y0 < 60 && b.y1 > 90 && near(b, x, z) < 0)) hit = [x, z, s]; else if (walls.some((w) => !p.boxes.some((b) => b.x === w.x && b.z === w.z) && near(w, x, z) < 14)) ok = false; }
    if (!hit || !ok) continue;
    const score = hit[2] + (over ? 600 : 0) + Math.hypot(n.x, n.z) * 0.02; if (!best || score < best.score) best = {score, k, to: [hit[0], hit[1]], L: hit[2], bridge: over, roof: under(n.x, n.z, inX ? n.x : hit[0], inX ? hit[1] : n.z)};
  }
  return best;
}
for (const p of parcels) if (p !== port) { p.door = doorOf(p); }
// The port has two mouths, over the south and over the north arm: Терминал 1 (the game's own building between them).
const at = (x, z) => [...nodes].find(([, n]) => n.x === x && n.z === z)?.[0];
port.doors = [{k: at(200, 400), to: [200, 84], L: 316, bridge: true, roof: 0}, {k: at(200, -400), to: [200, -94], L: 306, bridge: true, roof: 0}].filter((d) => d.k !== undefined);
if (port.doors.length < 2) throw new Error('the port lost a bridge');

// ---------- 2. the gaps ----------

for (const p of parcels) p.dirty = p.kind === 'gate' || p === head || p === port ? 0 : p.steam ? 2 : 0;
const gapOf = {1: 1000, 2: 500, 3: 300, 4: 100, 5: 50}, WIND = GUESS.wind.v;       // the steam of the game drifts to +x, +z
const src = [...parcels.filter((p) => p.dirty).map((p) => ({x0: p.box[0], z0: p.box[1], x1: p.box[2], z1: p.box[3], gap: gapOf[p.dirty], p})), ...tiles.map((t) => ({x0: t.x - t.half, z0: t.z - t.half, x1: t.x + t.half, z1: t.z + t.half, gap: gapOf[t.heavy ? 3 : 4]}))];
/** How deep a point is in the gap of somebody dirty: 1 at the wall, 0 where the gap ends. Down the wind the gap is longer. */
const foul = (x, z, own) => { let f = 0; for (const s of src) { if (s.p === own && own) continue; const dx = x - clamp(x, s.x0, s.x1), dz = z - clamp(z, s.z0, s.z1), d = Math.hypot(dx, dz); if (d > s.gap * 1.6) continue; const w = d > 0 ? (dx * WIND[0] + dz * WIND[1]) / d : 0; f = Math.max(f, 1 - d / (s.gap * (1 + 0.4 * w))); } return f; };
for (const p of parcels) p.foul = Math.max(foul(p.box[0], p.box[1], p), foul(p.box[2], p.box[1], p), foul(p.box[0], p.box[3], p), foul(p.box[2], p.box[3], p), foul(p.x, p.z, p));

// ---------- 3. the uses ----------

const TURN = 170, costOf = (e) => e.L * (e.bridge ? 1.6 : 1), link = (p, f) => { const m = new Map(); for (const d of p.doors ?? (p.door ? [p.door] : [])) m.set(d.k, f(d)); return m; };
const timeFrom = (p) => ways(out, link(p, (d) => d.L), costOf, {turn: TURN});
const T = {port: timeFrom(port), gate: timeFrom(gate), head: timeFrom(head)}, min = (t, p) => (p.door ? (Math.min(1e6, T[t].to(p.door.k)) + p.door.L) / 1000 / GUESS.speed.v * 60 : 1e3);
// The strip of a body where people are: along the wall, between the dust of the works and a long lift.
for (const p of parcels) { p.edge = Math.round(p.round * GUESS.strip.v * GUESS.floors.v * Math.min(1, p.high / 150)); p.t = {port: min('port', p), gate: min('gate', p), head: min('head', p)}; }
const auto = GUESS.auto.v, works = sum(tiles, (t) => (2 * t.half) ** 2), base = works / auto + GUESS.gateJobs.v + GUESS.portJobs.v, L = lowry(base), need = {home: L.people * NORM.home.v / 0.9, desk: (L.service * 0.35 + GUESS.head.v) * NORM.desk.v, store: GUESS.store.v};
port.use = 'port'; gate.use = 'gate'; head.use = 'desk';
for (const p of parcels) if (p.kind === 'span') p.use = 'trade'; else if (p.dirty) p.use = 'power';
const BID = {
  desk: (p) => 100 * Math.exp(-Math.min(p.t.head, p.t.port + 1) / 5),
  store: (p) => 46 * Math.exp(-Math.min(p.t.port, p.t.gate) / 7),
  home: (p) => (p.foul > 0 ? -1 : 42 * Math.exp(-Math.min(p.t.port, p.t.gate, p.t.head) / 26)),
};
const bids = parcels.filter((p) => !p.use && p.door).flatMap((p) => Object.entries(BID).map(([use, f]) => ({p, use, bid: f(p)}))).filter((b) => b.bid > 12).sort((a, b) => b.bid - a.bid), left = {...need, desk: need.desk - head.edge};
for (const b of bids) if (!b.p.use && left[b.use] > 0) { b.p.use = b.use; b.p.bid = r1(b.bid); left[b.use] -= b.p.edge; }
for (const p of parcels) p.use ??= 'works';                                        // the rest is machines: nobody needs a window there
if (left.home > 0) console.log('homes that found no place, m²:', Math.round(left.home));

// ---------- 4. who goes where ----------

const homes = parcels.filter((p) => p.use === 'home'), full = sum(homes, (p) => p.edge) / NORM.home.v;
for (const p of parcels) {
  p.people = p.use === 'home' ? L.people * p.edge / NORM.home.v / full : 0;
  p.jobs = p.use === 'gate' ? GUESS.gateJobs.v : p.use === 'port' ? GUESS.portJobs.v : p.use === 'desk' ? p.edge / sum(parcels.filter((q) => q.use === 'desk'), (q) => q.edge) * (L.service * 0.35 + GUESS.head.v) : p.use === 'trade' ? L.service * 0.25 / 6 : p.use === 'home' ? L.service * 0.4 * p.people / L.people : p.use === 'store' ? p.edge / NORM.store.v * 0.6 : p.use === 'power' ? 900 : 260;
}
// The works have no doors of their own: their people walk from the nearest street.
const blocks = new Map(); for (const t of tiles) { const k = `${Math.round(t.x / 800)},${Math.round(t.z / 800)}`, b = blocks.get(k) ?? {x: 0, z: 0, a: 0}; const a = (2 * t.half) ** 2; b.x += t.x * a; b.z += t.z * a; b.a += a; blocks.set(k, b); }
const yards = [...blocks].map(([k, b]) => { const x = b.x / b.a, z = b.z / b.a; let best = null; for (const [n, q] of nodes) { const d = Math.hypot(q.x - x, q.z - z); if (out[n].length > 2 && (!best || d < best.d)) best = {d, n}; } return {id: `w${k}`, use: 'yard', x, z, people: 0, jobs: b.a / auto, door: {k: best.n, L: best.d}}; });
// Lowry's sum holds: the machines take only the hands that are left.
{ const hands = [...yards, ...parcels.filter((p) => p.use === 'power' || p.use === 'works')], others = sum(parcels.filter((p) => !hands.includes(p)), (p) => p.jobs), k = (L.jobs - others) / sum(hands, (p) => p.jobs); for (const p of hands) p.jobs *= k; console.log('hands at the machines ×', r1(k * 10) / 10); }
const places = [...parcels.filter((p) => (p.door || p.doors) && p.people + p.jobs > 0), ...yards];

// ---------- 5b. the streets grow where the trips go ----------

const trips = new Map(places.map((p) => [p, []]));
const flow = new Map(), field = (p, cost, ban) => ways(out, link(p, (d) => d.L), cost, {ban, turn: TURN});
const cheap = (e) => (e.bridge ? e.L * 4 + 500 : e.L) * (0.32 + 0.68 * Math.exp(-(flow.get(e) ?? 0) / 260));
function lay(share, ban) {
  const next = new Map();
  for (const p of places) {
    const f = field(p, cheap, ban), all = [];
    // Workers and buyers of p: gravity over the way's time; goods from the port and the gate.
    for (const q of places) { if (q === p || !q.jobs) continue; let d = 1e9, k = null; for (const o of q.doors ?? [q.door]) { const v = f.to(o.k) + o.L; if (v < d) { d = v; k = o.k; } } if (d > 1e8) continue; const min_ = d / 1000 / GUESS.speed.v * 60 + 2; all.push([q, k, (p.people > 0 ? p.people * q.jobs / min_ ** 1.6 : p === port || p === gate ? q.jobs * 40 / min_ ** 0.6 : 0)]); }
    const s = sum(all, (a) => a[2]); if (!s) continue;
    const total = (p.people ? p.people * GUESS.peak.v : GUESS.trucks.v / 2) * share;
    for (const [, k, w] of all) { const v = total * w / s; if (v >= 0.2) f.walk(k, (e) => next.set(e, (next.get(e) ?? 0) + v)); }
  }
  return next;
}
for (let round = 0; round < 7; round++) { const n = lay(1); flow.clear(); for (const [e, v] of n) flow.set(e, v); }
// A town that hangs on one bridge stops with it: a third of the trips look for a way without the busiest bridge of each arm.
const arm = (e) => { const a = nodes.get(e.a), b = nodes.get(e.b), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; return x < -246 ? 'w' : z < 0 ? 'n' : 's'; };
const busiest = {}; for (const [e, v] of flow) if (e.bridge && v > (busiest[arm(e)]?.v ?? 0)) busiest[arm(e)] = {e, v};
const keep = new Map(flow), second = lay(0.34, new Set(Object.values(busiest).map((b) => b.e))); for (const [e, v] of second) keep.set(e, Math.max(keep.get(e) ?? 0, v));
const built = new Set([...keep].filter(([, v]) => v > GUESS.build.v).map(([e]) => e));
// Every place with a door needs a way to the rest; a dead end nobody uses goes.
const doors = new Set(places.flatMap((p) => (p.doors ?? [p.door]).map((d) => d.k)));
{
  const o2 = new Map(), put = (e) => { for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) { if (!o2.has(a)) o2.set(a, []); o2.get(a).push(b); } }; for (const e of built) put(e);
  const reach = new Set(), go = [port.doors[0].k], flood = () => { while (go.length) { const k = go.pop(); if (reach.has(k)) continue; reach.add(k); go.push(...o2.get(k) ?? []); } }; flood();
  for (const p of places) for (const d of p.doors ?? [p.door]) if (!reach.has(d.k)) {
    const f = ways(out, [[d.k, 0]], (e) => (built.has(e) ? e.L * 0.3 : costOf(e)), {turn: TURN}); let best = null;
    for (const k of reach) { const v = f.to(k); if (!best || v < best.v) best = {v, k}; }
    f.walk(best.k, (e, a, b) => { if (!built.has(e)) { built.add(e); put(e); } go.push(a, b); }); flood();
  }
}
for (let cut = true; cut;) { cut = false; const deg = new Map(); for (const e of built) for (const k of [e.a, e.b]) deg.set(k, (deg.get(k) ?? 0) + 1); for (const e of [...built]) if ([e.a, e.b].some((k) => deg.get(k) === 1 && !doors.has(k))) { built.delete(e); cut = true; } }

// ---------- 6. levels ----------

const used = new Set([...built].flatMap((e) => [e.a, e.b])), H = new Map([...used].map((k) => [k, GUESS.low.v])), rail = by('line').points;
const railOver = (ax, az, bx, bz) => { let h = 0; for (let s = 0; s <= 1.0001; s += 0.05) { const x = ax + (bx - ax) * s, z = az + (bz - az) * s; for (let i = 0; i < rail.length; i++) { const p = rail[i], q = rail[(i + 1) % rail.length], L2 = (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2, t = clamp(((x - p[0]) * (q[0] - p[0]) + (z - p[2]) * (q[2] - p[2])) / L2, 0, 1), d = Math.hypot(x - p[0] - t * (q[0] - p[0]), z - p[2] - t * (q[2] - p[2])); if (d < 30) h = Math.max(h, p[1] + t * (q[1] - p[1]) - UP + 13); } } return h; };
for (const e of built) { const a = nodes.get(e.a), b = nodes.get(e.b), h = Math.max(e.roof ? e.roof + 7 : 0, railOver(a.x, a.z, b.x, b.z), e.bridge ? 16 : 0); for (const k of [e.a, e.b]) H.set(k, Math.max(H.get(k), h)); }
for (const p of places) for (const d of p.doors ?? [p.door]) if (p.boxes && H.has(d.k)) H.set(d.k, Math.max(H.get(d.k), d.roof ? d.roof + 7 : 0, p === port ? 52 : 0, railOver(nodes.get(d.k).x, nodes.get(d.k).z, ...d.to)));
for (let go = true; go;) { go = false; for (const e of built) { const g = NORM.slope.v / 100 * e.L; for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) if (H.get(a) < H.get(b) - g - 1e-6) { H.set(a, H.get(b) - g); go = true; } } }

// ---------- what goes to the page ----------

const keys = [...used], num = new Map(keys.map((k, i) => [k, i])), S = Object.fromEntries(Object.entries({people: L.people, base, service: L.service, works, peopleFull: full}).map(([k, v]) => [k, Math.round(v)]));
const use = {}; for (const p of parcels) (use[p.use] ??= []).push(p);
const plan = {
  sum: S, nodes: keys.map((k) => { const n = nodes.get(k); return [n.x, n.z, r1(H.get(k))]; }),
  edges: [...built].map((e) => [num.get(e.a), num.get(e.b), Math.round(keep.get(e) ?? 0), e.bridge ? 1 : 0]),
  parcels: parcels.map((p) => ({id: p.id, use: p.use, box: p.box.map(Math.round), high: Math.round(p.high), people: Math.round(p.people), jobs: Math.round(p.jobs), edge: p.edge, foul: r1(p.foul), dirty: p.dirty, bid: p.bid ?? null, t: Object.fromEntries(Object.entries(p.t).map(([k, v]) => [k, r1(v)])), doors: (p.doors ?? (p.door ? [p.door] : [])).filter((d) => num.has(d.k)).map((d) => [num.get(d.k), Math.round(d.to[0]), Math.round(d.to[1]), d.bridge ? 1 : 0])})),
  yards: yards.filter((y) => num.has(y.door.k) || true).map((y) => { let k = y.door.k; if (!num.has(k)) { let b = null; for (const u of used) { const d = Math.hypot(nodes.get(u).x - y.x, nodes.get(u).z - y.z); if (!b || d < b.d) b = {d, u}; } k = b.u; } return [Math.round(y.x), Math.round(y.z), Math.round(y.jobs), num.get(k)]; }),
  tiles: tiles.map((t) => [t.x, t.z, t.half, t.heavy ? 1 : 0]), rift: arms.map((a) => [a.half, a.p]),
};
writeFileSync(join(here, 'city.json'), JSON.stringify(plan) + '\n');
console.log(S, Object.fromEntries(Object.entries(use).map(([k, v]) => [k, v.length])));
console.log('streets, km:', r1(sum([...built], (e) => e.L) / 1000), 'nodes', keys.length, 'bridges', [...built].filter((e) => e.bridge).length, 'no door:', parcels.filter((p) => !p.door && !p.doors).length);
console.log('deck, m over the ground: from', Math.min(...H.values()), 'to', r1(Math.max(...H.values())), drop(1, 1));
