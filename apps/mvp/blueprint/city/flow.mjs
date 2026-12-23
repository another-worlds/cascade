// One hour of the city on the streets of its plan (city.json): who drives, by
// which way, where a traffic light has to stand and how long one waits at it.
//
// Every car is a trip of the plan: it leaves a door, goes the way it found, stops
// at the lights and drives into another door. The whole city turns in one cycle
// of the lights (a co-ordinated network), so the hour is counted as one cycle
// that repeats: what the eye counts on a street is what the numbers say.
//
//   createCity(plan)             the graph: nodes, links with lanes, places with doors
//   city.hour(state)             → {cars, lights, links, sum}: the hour as the state asks for it
//
// No three.js here: the same file runs in node (flow-check.mjs) and in the page.
import {GUESS, NORM, ways} from './rules.mjs';

export const CYCLE = 90, LANE = NORM.lane.v, HEAD = 3600 / NORM.sat.v;     // s; m; s between two cars that start
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (a, n) => ((a % n) + n) % n, hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const KIND = {car: {long: 5, head: HEAD}, bus: {long: 13, head: 3.2}, truck: {long: 17, head: 3.8}};
export const CLASS = [
  {name: 'магистраль', lanes: 3, speed: 70}, {name: 'районная', lanes: 2, speed: 60}, {name: 'местная', lanes: 1, speed: 50}, {name: 'подъезд', lanes: 1, speed: 30},
];

export function createCity(plan) {
  const ground = (x, z) => 20 - (x * x + z * z) / 2e6;
  // ---------- doors: a street from the grid to the wall, or a ramp down into the works ----------
  const N = plan.nodes.map(([x, z, h]) => ({x, z, y: ground(x, z) + h, h, out: []})), raw = plan.edges.map(([a, b, f, bridge]) => ({a, b, f, bridge}));
  const places = plan.parcels.filter((p) => p.doors.length && p.people + p.jobs > 0).map((p) => ({...p, x: (p.box[0] + p.box[2]) / 2, z: (p.box[1] + p.box[3]) / 2, gates: []}));
  const spur = (p, from, x, z, y, f, bridge, ramp) => { const k = N.length; N.push({x, z, y, h: y - ground(x, z), out: [], door: p}); raw.push({a: from, b: k, f, bridge, spur: true, ramp}); p.gates.push(k); return k; };
  const want = (p) => p.people * GUESS.peak.v + p.jobs * 0.13 + (p.use === 'port' || p.use === 'gate' ? GUESS.trucks.v / 2 : 0);
  for (const p of places) for (const [k, x, z, bridge] of p.doors) spur(p, k, x, z, N[k].y, want(p) / p.doors.length, bridge, 0);
  const busy = new Map(); for (const e of raw) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) { const s = busy.get(a) ?? new Set(); s.add(`${Math.sign(N[b].x - N[a].x)},${Math.sign(N[b].z - N[a].z)}`); busy.set(a, s); }
  for (const [x, z, jobs, k] of plan.yards) {
    const side = [[1, 0], [0, 1], [-1, 0], [0, -1]].map((d) => ({d, at: (N[k].x + d[0] * 60 - x) * d[0] + (N[k].z + d[1] * 60 - z) * d[1]})).filter((s) => !busy.get(k)?.has(s.d.join())).sort((a, b) => a.at - b.at)[0]?.d; if (!side) continue;
    busy.get(k).add(side.join());
    const p = {id: `yard${places.length}`, use: 'yard', people: 0, jobs, x, z, gates: []}; places.push(p); spur(p, k, N[k].x + side[0] * 84, N[k].z + side[1] * 84, N[k].y - 5, want(p), 0, 1);
  }
  for (const e of raw) { N[e.a].out.push(e); N[e.b].out.push(e); }

  // ---------- links: from one real junction to the next ----------
  const links = [], real = (k) => N[k].out.length !== 2 || N[k].door, seen = new Set();
  const lanesFor = (f) => clamp(Math.ceil(f * 0.55 / (NORM.sat.v * 0.36)), 1, 4);
  for (let k = 0; k < N.length; k++) if (real(k)) for (const e0 of N[k].out) {
    if (seen.has(e0)) continue;
    const path = [k]; let e = e0, at = k, f = 0, bridge = 0;
    for (;;) { seen.add(e); f = Math.max(f, e.f); bridge ||= e.bridge; at = e.a === at ? e.b : e.a; path.push(at); if (real(at)) break; e = N[at].out.find((q) => q !== e); if (!e) break; }
    const n = lanesFor(f), l = {i: links.length, a: k, b: at, path, f, bridge, spur: !!e0.spur, ramp: e0.ramp, lanes: n, cls: e0.spur ? 3 : n >= 3 ? 0 : n === 2 ? 1 : 2};
    l.v = CLASS[l.cls].speed / 3.6; l.mid = n >= 2 ? 3 : 0.6; l.half = l.mid / 2 + n * LANE + 0.75; links.push(l);
  }
  const J = new Map(); for (const l of links) for (const k of [l.a, l.b]) { if (!J.has(k)) J.set(k, []); J.get(k).push(l); }
  const junctions = [...J].map(([k, l]) => ({k, x: N[k].x, z: N[k].z, y: N[k].y, links: l, door: N[k].door ?? null, r: l.length < 2 ? 0 : Math.max(...l.map((q) => q.half)) + 5.5})), jOf = new Map(junctions.map((j) => [j.k, j]));

  // The line of a link: straight pieces with round corners, cut where the junctions begin.
  for (const l of links) {
    const P = l.path.map((k) => [N[k].x, N[k].y, N[k].z]), S = [];
    const put = (x, y, z) => { const q = S[S.length - 1]; if (!q || Math.hypot(x - q[0], z - q[2]) > 0.5) S.push([x, y, z]); };
    for (let i = 0; i < P.length; i++) {
      const p = P[i], a = P[i - 1], b = P[i + 1];
      if (!a || !b) { put(...p); continue; }
      const la = Math.hypot(p[0] - a[0], p[2] - a[2]), lb = Math.hypot(b[0] - p[0], b[2] - p[2]), ua = [(p[0] - a[0]) / la, (p[2] - a[2]) / la], ub = [(b[0] - p[0]) / lb, (b[2] - p[2]) / lb];
      if (ua[0] * ub[0] + ua[1] * ub[1] > 0.99) { put(...p); continue; }
      const R = Math.min(95, la * 0.48, lb * 0.48), ya = p[1] - (p[1] - a[1]) * R / la, yb = p[1] + (b[1] - p[1]) * R / lb;
      for (let s = 0; s <= 12; s++) { const t = s / 12 * Math.PI / 2, c = 1 - Math.sin(t), d = 1 - Math.cos(t); put(p[0] - ua[0] * R * c + ub[0] * R * d, ya + (yb - ya) * s / 12, p[2] - ua[1] * R * c + ub[1] * R * d); }
    }
    // Lengths, cuts, and a table of points a step apart.
    const D = [0]; for (let i = 1; i < S.length; i++) D.push(D[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][2] - S[i - 1][2]));
    const ra = jOf.get(l.a).r, rb = jOf.get(l.b).r, from = Math.min(ra, D.at(-1) * 0.4), to = D.at(-1) - Math.min(rb, D.at(-1) * 0.4); l.L = to - from; l.from = from;
    const at = (s) => { let i = 1; while (i < D.length - 1 && D[i] < s) i++; const t = (s - D[i - 1]) / (D[i] - D[i - 1] || 1), a = S[i - 1], b = S[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    const M = l.path.length === 2 ? 2 : clamp(Math.ceil(l.L / 9), 2, 256); l.pts = Array.from({length: M}, (_, i) => { const p = at(from + l.L * i / (M - 1)); p[1] = at(D.at(-1) * i / (M - 1))[1]; return p; });      // the whole climb lies between the junctions: their plates are level
    l.turn = l.pts.map((_, i) => { const a = l.pts[Math.max(0, i - 1)], b = l.pts[Math.min(M - 1, i + 1)]; return Math.atan2(b[2] - a[2], b[0] - a[0]); }); for (let i = 1; i < M; i++) l.turn[i] = l.turn[i - 1] + mod(l.turn[i] - l.turn[i - 1] + Math.PI, 2 * Math.PI) - Math.PI;
    if (l.path.length === 2) { const a = Math.atan2(N[l.b].z - N[l.a].z, N[l.b].x - N[l.a].x); l.turn = [a, a]; }
  }
  /** A point of a link: `s` metres from its start in the way of `dir`, `side` metres to the right of the way. */
  const pointOf = (l, dir, s, side) => { const t = clamp((dir ? l.L - s : s) / l.L, 0, 1) * (l.pts.length - 1), i = Math.min(l.pts.length - 2, Math.floor(t)), f = t - i, a = l.pts[i], b = l.pts[i + 1], w = l.turn[i] + (l.turn[i + 1] - l.turn[i]) * f + (dir ? Math.PI : 0), c = Math.cos(w), d = Math.sin(w); return {p: [a[0] + (b[0] - a[0]) * f - d * side, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f + c * side], way: [c, d]}; };
  const adj = N.map(() => []); links.forEach((l) => { adj[l.a].push([l.b, l, 0]); adj[l.b].push([l.a, l, 0]); });
  for (const p of places) p.gate = p.gates[0];

  // ---------- how much the place asks for ----------
  const homes = places.filter((p) => p.people > 0), work = places.filter((p) => p.jobs > 0), P = (u) => places.find((p) => p.use === u), port = P('port'), gate = P('gate');
  const people = homes.reduce((s, p) => s + p.people, 0), jobs = work.reduce((s, p) => s + p.jobs, 0);
  const free = (l) => l.L / l.v + 14, FREE = new Map([...homes, port, gate].map((p) => [p, ways(adj, p.gates.map((k) => [k, 0]), free)]));
  const near = (w, p) => p.gates.reduce((b, k) => (w.to(k) < w.to(b) ? k : b), p.gates[0]);
  // From a home to a place of work: gravity over minutes; the row of a home sums to its people.
  const gravity = homes.map((h) => { const w = FREE.get(h), row = work.map((q) => (q === h ? 0 : q.jobs / (2 + w.to(near(w, q)) / 60) ** 1.6)), s = row.reduce((a, b) => a + b, 0); return row.map((v) => v / s); });
  const share = {bus: 0.62, car: 0.26, walk: 0.12, inBus: 40, inCar: 1.4};
  const bell = (h, at, w) => { const d = mod(h - at + 12, 24) - 12; return Math.exp(-d * d / (2 * w * w)) / (w * 2.5066); };
  /** Trips of an hour by cause. */
  function demand({hour = 7, cargo = 1, shifts = 'together', grow = 1}) {
    const w = shifts === 'apart' ? 1.35 : 0.55, change = [7, 15, 23].reduce((s, a) => s + bell(hour, a, w), 0) / 3, day = 0.25 + 0.75 * Math.max(0, Math.sin((hour - 6) / 16 * Math.PI) * (hour > 6 && hour < 22 ? 1 : 0));
    const commute = jobs * grow * 2 * change, shop = people * grow * 1.2 / 13 * day * 0.55;
    return {commute, shop, trucks: GUESS.trucks.v * cargo * (0.6 + 0.4 * day), day};
  }

  function hour(state = {}) {
    const D = demand(state), closed = state.closed ? new Set(links.filter((l) => l.bridge && !l.spur && (state.closed === true || state.closed.includes(l.i)))) : null, perCycle = CYCLE / 3600;
    // ---------- the trips of one cycle, each a real one ----------
    const byCar = (D.commute + D.shop) * share.car / share.inCar * perCycle, byBus = (D.commute + D.shop) * share.bus / share.inBus * perCycle, byTruck = D.trucks * perCycle, trips = [];
    const draw = (n, kind, rows) => { const all = []; let s = 0; for (const [a, b, w] of rows) { s += w; all.push([a, b, s]); } let j = 0; for (let i = 0; i < Math.round(n); i++) { const v = (i + hash(i + n)) / Math.round(n) * s; while (j < all.length - 1 && all[j][2] < v) j++; const back = hash(i * 3.7 + 1) < 0.5; trips.push({kind, a: all[j][back ? 1 : 0], b: all[j][back ? 0 : 1], home: all[j][0], other: all[j][1], back, t: hash(i * 1.37 + n * 0.1) * CYCLE, n: trips.length}); } };
    const rows = homes.flatMap((h, i) => work.map((q, j) => [h, q, h.people * gravity[i][j]])).filter((r) => r[2] > 0.5);
    draw(byCar, 'car', rows); draw(byBus, 'bus', rows);
    const goods = [port, gate].flatMap((g) => { const w = FREE.get(g); return places.filter((q) => q !== g && q.use !== 'port').map((q) => [g, q, (q.use === 'store' ? 9000 : q.jobs + q.people * 0.12) / (4 + w.to(near(w, q)) / 60) ** 0.7]); });
    draw(byTruck, 'truck', goods);

    // ---------- ways, by four portions: each portion sees the jams of the ones before ----------
    const load = links.map(() => [0, 0]), roomOf = (l) => l.lanes * NORM.sat.v * (l.spur ? 0.5 : 0.34) * perCycle, cost = (l) => (l.L / l.v + 12) * (1 + 0.15 * (Math.max(...load[l.i]) / roomOf(l)) ** 4), order = trips.map((_, i) => i).sort((a, b) => hash(a + 0.5) - hash(b + 0.5)), cuts = [0, 0.4, 0.7, 0.9, 1].map((q) => Math.round(q * order.length)); let lost = 0;
    for (let q = 0; q < 4; q++) {
      const from = new Map(), add = [];
      for (const i of order.slice(cuts[q], cuts[q + 1])) {
        const t = trips[i]; let w = from.get(t.home); if (!w) from.set(t.home, w = ways(adj, t.home.gates.map((k) => [k, 0]), cost, {ban: closed}));
        const k = near(w, t.other); if (w.to(k) === Infinity) { lost++; continue; }
        t.legs = []; w.walk(k, (l, a) => t.legs.push([l, l.a === a ? 0 : 1])); if (t.back) t.legs = t.legs.map(([l, d]) => [l, 1 - d]); else t.legs.reverse();
        add.push(...t.legs);
      }
      for (const [l, d] of add) load[l.i][d]++;
    }
    let go = trips.filter((t) => t.legs?.length);

    // ---------- where a light has to stand (ГОСТ Р 52289, условие 1), and its phases ----------
    const lights = new Map(), pce = {car: 1, bus: 1.7, truck: 2};
    const flowAt = links.map(() => [0, 0]); for (const t of go) for (const [l, d] of t.legs) flowAt[l.i][d] += pce[t.kind];
    for (const j of junctions) {
      if (j.links.length < 3) continue;
      const come = j.links.map((l) => ({l, d: l.b === j.k ? 0 : 1})).map((a) => ({...a, f: flowAt[a.l.i][a.d] / perCycle})).sort((a, b) => b.f - a.f), main = come[0].f + come[1].f, minor = come[2].f;
      const [hi, lo] = NORM.light.v, need = main >= hi && minor >= lo || main >= hi * 1.5 && minor >= lo * 0.7;
      if (!need) { j.light = null; continue; }
      const live = come.filter((a) => a.f > 0), Y = live.map((a) => Math.max(0.05, a.f / (a.l.lanes * NORM.sat.v))), all = Y.reduce((s, v) => s + v, 0), lost_ = NORM.lost.v * live.length, open = CYCLE - lost_;
      let t = mod(Math.hypot(j.x, j.z) / 16.7, CYCLE); const phases = live.map((a, i) => { const g = Math.max(8, open * Y[i] / all); return {...a, g}; }), over = phases.reduce((s, p) => s + p.g, 0) / open; for (const p of phases) { p.g /= over; p.t0 = t; t = mod(t + p.g + NORM.lost.v, CYCLE); }
      const best = (1.5 * lost_ + 5) / Math.max(0.05, 1 - all);
      lights.set(j.k, {j, phases, Y: all, webster: best}); j.light = lights.get(j.k);
    }
    const phaseOf = (l, d) => { const s = lights.get(d ? l.a : l.b); return s ? s.phases.find((p) => p.l === l && p.d === d) : null; };

    // ---------- what does not fit into the green stays at home ----------
    const fits = links.map((l) => [0, 1].map((d) => { const p = phaseOf(l, d); return l.lanes * ((p ? p.g - 2 : CYCLE * 0.86) / HEAD) * 0.92; })), took = links.map(() => [0, 0]), away = links.map(() => [0, 0]), stay = [];
    for (const t of go.sort((a, b) => (a.kind === 'car') - (b.kind === 'car') || hash(a.n) - hash(b.n))) { const w = KIND[t.kind].head / HEAD, bad = t.legs.find(([l, d]) => took[l.i][d] + w > fits[l.i][d]); if (bad) { away[bad[0].i][bad[1]]++; stay.push(t); t.no = true; continue; } for (const [l, d] of t.legs) took[l.i][d] += w; }
    go = go.filter((t) => !t.no);

    // ---------- the cycle: who comes when, who waits for whom ----------
    const legs = [], lane = links.map((l) => [0, 1].map(() => Array.from({length: l.lanes}, () => [])));
    for (const t of go) { let s = t.t; t.run = t.legs.map(([l, d], i) => { const g = {t, l, d, i, in: s, room: 0, off: 0}; s += l.L / l.v + 6; legs.push(g); return g; }); }
    for (const g of legs) { const nxt = g.t.run[g.i + 1], q = lane[g.l.i][g.d]; let k = 0; if (nxt) { const a = g.l.turn[g.d ? 0 : g.l.turn.length - 1] + (g.d ? Math.PI : 0), b = nxt.l.turn[nxt.d ? nxt.l.turn.length - 1 : 0] + (nxt.d ? Math.PI : 0), w = Math.sin(b - a); g.w = w; if (q.length > 1) { const light = q.map((c, i) => [c.reduce((s, o) => s + KIND[o.t.kind].head, 0) + (w > 0.5 ? (q.length - 1 - i) * 9 : w < -0.5 ? i * 9 : 0) + (g.t.kind !== 'car' ? (q.length - 1 - i) * 5 : 0), i]).sort((a_, b_) => a_[0] - b_[0]); k = light[0][1]; } } else if (q.length > 1) k = q.reduce((b, c, i) => (c.length < q[b].length ? i : b), 0); g.lane = k; q[k].push(g); }
    const nextGreen = (p, t) => { const m = mod(t - p.t0, CYCLE); return m < p.g - 1.2 ? t : t + CYCLE - m; };
    const cross = (g, nxt) => { const e = pointOf(g.l, g.d, g.l.L, 0).p, s = pointOf(nxt.l, nxt.d, 0, 0).p; return Math.hypot(e[0] - s[0], e[2] - s[2]) / Math.min(g.l.v, Math.abs(g.w) > 0.5 ? 7.5 : 15) + 0.4; };
    for (const g of legs) if (g.t.run[g.i + 1]) g.x = cross(g, g.t.run[g.i + 1]);
    for (let sweep = 0; sweep < 14; sweep++) {
      for (const l of links) for (const d of [0, 1]) for (const q of lane[l.i][d]) {
        if (!q.length) continue;
        const p = phaseOf(l, d), run = l.L / l.v;
        // Two at once on one lane: the later one lets the other go first.
        q.sort((a, b) => mod(a.in, CYCLE) - mod(b.in, CYCLE));
        for (let i = 0; i < q.length; i++) q[i].c = mod(q[i].in, CYCLE) + run;
        let last = -1e9;
        for (let round = 0; round < 3; round++) for (let i = 0; i < q.length; i++) { const g = q[i], come = g.c + round * CYCLE; let t = Math.max(come, last); if (p) t = nextGreen(p, t); g.go = t - round * CYCLE; last = t + KIND[g.t.kind].head; }
        for (let i = 0; i < q.length; i++) { const g = q[i]; g.out = g.in + (g.go - g.c) + run; g.wait = g.go - g.c; }
      }
      // Into the next street one by one.
      for (const l of links) for (const d of [0, 1]) for (const q of lane[l.i][d]) {
        const come = q.filter((g) => g.i > 0).map((g) => { const o = g.t.run[g.i - 1]; return {g, t: o.out + o.x}; }).sort((a, b) => mod(a.t, CYCLE) - mod(b.t, CYCLE)); let last = -1e9;
        for (const c of come) { const m = mod(c.t, CYCLE), u = Math.max(m, last); c.g.in = c.t + u - m; last = u + 1.5; }
      }
    }
    // How far from the line a car stands: behind everybody who is still there when it comes.
    for (const l of links) for (const d of [0, 1]) for (const q of lane[l.i][d]) for (let i = 0; i < q.length; i++) {
      const g = q[i]; g.off = 0; if (g.wait < 1) continue;
      for (let k = 1; k < q.length; k++) { const o = q[mod(i - k, q.length)], go_ = o.go - (i - k < 0 ? CYCLE : 0); if (go_ < g.c) break; g.off += KIND[o.t.kind].long + 2.5; }
      g.off = Math.min(g.off, l.L - 12);
    }

    // ---------- what came out ----------
    const res = links.map((l) => [0, 1].map((d) => { const all = lane[l.i][d].flat(), n = all.length, w = n ? all.reduce((s, g) => s + g.wait, 0) / n : 0, t = l.L / l.v + w; return {n: n / perCycle, wait: w, time: t, thick: n * t / CYCLE / (l.L / 1000) / l.lanes, use: took[l.i][d] / fits[l.i][d], away: away[l.i][d] / perCycle}; }));
    for (const s of lights.values()) { let n = 0, w = 0; for (const p of s.phases) for (const g of lane[p.l.i][p.d].flat()) { n++; w += g.wait; } s.wait = n ? w / n : 0; s.n = n / perCycle; s.grade = 'ABCDEF'[[10, 20, 35, 55, 80].findIndex((v) => s.wait <= v)] ?? 'F'; if (s.phases.some((p) => away[p.l.i][p.d] / perCycle > 60)) s.grade = 'F'; }
    const time = (t) => t.run.reduce((s, g) => s + g.l.L / g.l.v + g.wait + (g.x ?? 0), 0) / 60, mine = go.filter((t) => t.kind !== 'truck').map(time).sort((a, b) => a - b);
    const grades = [...lights.values()].reduce((s, l) => { s[l.grade] = (s[l.grade] ?? 0) + 1; return s; }, {});
    return {legs, lights, links: res, trips: go, stay, sum: {cars: go.length / perCycle, stay: stay.length / perCycle, lost: lost / perCycle, half: mine[mine.length >> 1] ?? 0, p90: mine[Math.floor(mine.length * 0.9)] ?? 0, grades, demand: D, onRoad: legs.reduce((s, g) => s + (g.l.L / g.l.v + g.wait) / CYCLE, 0)}};
  }
  /** Minutes by free streets from a place to the middle of a district. */
  const wayTo = (p, d) => { const w = FREE.get(p); let s = 0, n = 0; for (const q of d.places) if (q !== p) { const v = w.to(near(w, q)), k = q.people + q.jobs; if (v < Infinity) { s += v * k; n += k; } } return n ? s / n / 60 : 0; };
  return {wayTo, plan, N, links, junctions, places, homes, work, people, jobs, port, gate, adj, ground, pointOf, hour, demand};
}
