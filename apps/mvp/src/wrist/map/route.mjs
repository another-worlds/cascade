// The way the band leads along (`wrist.route`). Over the moon's district it is
// a graph of every known road's points (the core gives one every 8 m), entered
// from the open ground, and the shortest path by time or by danger. In a place
// without roads (`through`) it goes on foot, by its lifts and its trains
// (walk.mjs), and first to the ship when the target is elsewhere. `guide()`
// reads the road's part of it for the dashboards.
//
// A route: {base: 'district' or the place's id, pts: [[x, z], …] or [[x, z, y], …],
// len, eta, legs: null or [{kind: 'walk' | 'lift' | 'ride', i0, i1, len, s, …}], via: 'ship' or null}.
const FACTOR = {main: 1, side: 1.12, track: 1.5};
const OFF = 1.9; // open ground costs this much more than a road
const JOIN = 32; // roads whose ends come this close meet, m

export function createRoutes(m, towns = null) {
  let graph = null, key = '';

  function build() {
    const roads = (m.data.roads ?? []).filter(m.roadKnown);
    const k = roads.map((r) => r.id).join();
    if (graph && k === key) return graph;
    key = k;
    const X = [], Z = [], R = [], adj = [];
    const first = [];
    roads.forEach((r, ri) => {
      first[ri] = X.length;
      r.pts.forEach((p, i) => {
        const v = X.length;
        X.push(p[0]); Z.push(p[1]); R.push(ri); adj.push([]);
        if (i) { const L = Math.hypot(X[v] - X[v - 1], Z[v] - Z[v - 1]); adj[v].push([v - 1, L, ri]); adj[v - 1].push([v, L, ri]); }
      });
    });
    // Ends meet the nearest point of any other road.
    roads.forEach((r, ri) => {
      for (const v of [first[ri], first[ri] + r.pts.length - 1]) {
        const near = new Map();
        for (let u = 0; u < X.length; u++) {
          if (R[u] === ri) continue;
          const d = Math.hypot(X[u] - X[v], Z[u] - Z[v]);
          if (d < JOIN && (!near.has(R[u]) || d < near.get(R[u])[1])) near.set(R[u], [u, d]);
        }
        for (const [u, d] of near.values()) { adj[v].push([u, d, ri]); adj[u].push([v, d, ri]); }
      }
    });
    graph = {roads, X, Z, R, adj, n: X.length};
    return graph;
  }

  /** The nearest vertex of every road to a point, within `max` metres. */
  function doors(G, p, max) {
    const best = new Map();
    for (let v = 0; v < G.n; v++) {
      const d = Math.hypot(G.X[v] - p[0], G.Z[v] - p[1]);
      if (d < max && (!best.has(G.R[v]) || d < best.get(G.R[v])[1])) best.set(G.R[v], [v, d]);
    }
    return [...best.values()];
  }

  /** The path between two district points: {pts, len, off, roads, danger} (straight over the ground when that is quicker). */
  function find(a, b, {safe = false} = {}) {
    const G = build();
    const straight = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const direct = {pts: [a.slice(0, 2), b.slice(0, 2)], len: straight, off: straight, roads: [], danger: 0, cost: straight * OFF};
    if (straight < 60 || !G.n) return direct;
    const from = doors(G, a, 2600), to = doors(G, b, 2600);
    if (!from.length || !to.length) return direct;
    const D = new Float64Array(G.n).fill(Infinity), prev = new Int32Array(G.n).fill(-1);
    const heap = [];
    const push = (v, d) => { let i = heap.length; heap.push([d, v]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let s = i; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === i) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return top; };
    for (const [v, d] of from) { D[v] = d * OFF; push(v, D[v]); }
    const end = new Map(to.map(([v, d]) => [v, d * OFF]));
    let best = direct.cost, at = -1;
    while (heap.length) {
      const [d, v] = pop();
      if (d > D[v]) continue;
      if (d >= best) break;
      if (end.has(v) && d + end.get(v) < best) { best = d + end.get(v); at = v; }
      for (const [u, L, ri] of G.adj[v]) {
        const r = G.roads[ri];
        const c = d + L * (FACTOR[r.class] ?? 1.1) * (safe ? 1 + (r.danger ?? 0) * 0.9 : 1);
        if (c < D[u]) { D[u] = c; prev[u] = v; push(u, c); }
      }
    }
    if (at < 0) return direct;
    const pts = [b.slice(0, 2)], used = [];
    for (let v = at; v >= 0; v = prev[v]) { pts.push([G.X[v], G.Z[v]]); if (used[used.length - 1] !== G.R[v]) used.push(G.R[v]); }
    pts.push(a.slice(0, 2)); pts.reverse(); used.reverse();
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const off = Math.hypot(pts[1][0] - a[0], pts[1][1] - a[1]) + Math.hypot(b[0] - pts[pts.length - 2][0], b[1] - pts[pts.length - 2][1]);
    const roads = used.map((i) => G.roads[i]);
    return {pts, len, off, roads: roads.map((r) => r.id), danger: Math.max(0, ...roads.map((r) => r.danger ?? 0)), cost: best};
  }

  /** Seconds to go it: on foot, or with a vehicle of the data file (it drives at 0.72 of its top speed). */
  function time(route, vehicle = null) {
    const on = vehicle ? vehicle.road * 0.72 : 3.4, off = vehicle ? vehicle.off * 0.7 : 3.0;
    return (route.len - route.off) / on + route.off / off;
  }

  /** The way from where the reader is (map.mjs, `look`) in a place without roads; ride: {train} when he sits in one, ship: where his ship stands there. */
  function through(t, here, {ride = null, ship = null} = {}) {
    const T = towns?.get(here.place), own = t.place === here.place && !!t.pos, goal = own ? t.pos : ship;
    if (!T?.ready || !here.local || !goal) return null;
    const r = T.walk.find([here.local[0], here.feet, here.local[2]], goal, {t: m.g.S.t, ride});
    return r && {...r, base: here.place, to: t, via: own ? null : 'ship', ride: ride?.train ?? null, at: 0, foot: r.eta, choice: null};
  }
  /** What is left of a route from a point on it (`along`): {len, s, leg: the stretch one is on, i: its number, near: metres to its end, stay: seconds till the train it begins with}. */
  function rest(route, a, vehicle = null) {
    if (!route.legs) return {len: a.left, s: time({len: a.left, off: Math.min(route.off, a.left)}, vehicle), leg: null, i: 0, near: a.left};
    const L = route.legs, found = L.findIndex((l) => a.i < l.i1), at = found < 0 ? L.length - 1 : found, car = L[at].car, line = towns?.get(route.base)?.line();
    // The car has come to its floor: on from there one goes on foot, out of it.
    const i = car && L[at + 1] && (a.i > car[0] || (a.i === car[0] && (1 - a.t) * Math.abs(L[at].rise) < 1)) ? at + 1 : at, leg = L[i];
    const near = Math.max(0, a.left - L.slice(i + 1).reduce((q, l) => q + l.len, 0)), wait = (l, t) => (l.kind === 'ride' && line && l.at !== null ? line.line.wait(t, l.at) : 0);
    const stay = near > leg.len - 3 ? wait(leg, m.g.S.t) : 0; // on the platform the train is still to come
    let s = stay + (leg.len > 0 ? leg.s * Math.min(1, near / leg.len) : 0);
    for (const l of L.slice(i + 1)) s += l.s + wait(l, m.g.S.t + s);
    return {len: a.left, s, leg, i, near, stay, next: L[i + 1] ?? null};
  }

  /** Where the point is on the route: {i, d (off it), left (m to the end)}, looking on from index `i0`. */
  function along(route, p, i0 = 0) {
    if (route.pts[0].length > 2 && p.length > 2) return along3(route, p, i0);
    let best = {i: i0, d: Infinity, left: 0};
    const pts = route.pts;
    for (let i = Math.max(0, i0 - 4); i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / L2));
      const d = Math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t);
      if (d < best.d - 0.01) best = {i, d, t};
    }
    let left = 0;
    for (let i = pts.length - 1; i > best.i + 1; i--) left += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const q = pts[Math.min(pts.length - 1, best.i + 1)];
    best.left = left + Math.hypot(q[0] - p[0], q[1] - p[1]);
    return best;
  }

  /** The same for a way that has heights. */
  function along3(route, p, i0) {
    let best = {i: i0, d: Infinity, left: 0};
    const pts = route.pts;
    for (let i = Math.max(0, i0 - 4); i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], L2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1e-9;
      const t = Math.max(0, Math.min(1, (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) / L2)), d = Math.hypot(w[0] - v[0] * t, w[1] - v[1] * t, w[2] - v[2] * t);
      if (d < best.d - 0.01) best = {i, d, t};
    }
    const q = pts[Math.min(pts.length - 1, best.i + 1)];
    best.left = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    for (let i = best.i + 1; i < pts.length - 1; i++) best.left += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]);
    return best;
  }
  /** The point `m` metres on from where one is on it: [x, z] or [x, z, y]. */
  function ahead(route, p, i, m2) {
    const pts = route.pts;
    let left = m2, a = p;
    for (let k = i + 1; k < pts.length; k++) { const b = pts[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d >= left) { const f = left / (d || 1); return a.map((v, n) => v + ((b[n] ?? v) - v) * f); } left -= d; a = b; }
    return pts[pts.length - 1];
  }

  /** The next real bend ahead: {dir, in, angle, road} or null when the way is straight on. */
  function turn(route, p, i) {
    const pts = route.pts;
    const at = (s, from) => { // the point s metres on from index `from`
      let left = s;
      for (let k = from; k < pts.length - 1; k++) { const L = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); if (L >= left) { const f = left / (L || 1); return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]; } left -= L; }
      return pts[pts.length - 1];
    };
    let run = Math.hypot(pts[Math.min(pts.length - 1, i + 1)][0] - p[0], pts[Math.min(pts.length - 1, i + 1)][1] - p[1]);
    for (let k = i + 1; k < pts.length - 1 && run < 2500; k++) {
      const a = at(0, k), back = pts[Math.max(0, k - 4)], fwd = at(34, k);
      const h0 = Math.atan2(a[0] - back[0], -(a[1] - back[1])), h1 = Math.atan2(fwd[0] - a[0], -(fwd[1] - a[1]));
      let d = h1 - h0;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      if (Math.abs(d) > 0.62 && Math.hypot(a[0] - back[0], a[1] - back[1]) > 2) return {dir: d > 0 ? 'right' : 'left', in: run, angle: d};
      run += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
    }
    return null;
  }

  return {find, time, along, turn, build, through, rest, ahead};
}
