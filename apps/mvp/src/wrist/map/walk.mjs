// The ground one can walk in a place without roads (the city, the stations):
// cells of half a metre on its floors, without what stands on them. The solids
// are the ones the body itself meets, with its height and its step (body.mjs),
// so the way on the map is a way the legs can go. Levels are joined where a
// step is low enough, by the lifts and by the line of the place.
//
// It is counted from the place's data alone, in slices (`step`), and knows no
// name and no number of any place: a rebuilt place gives another ground.
//
//   const w = createWalk({place, line})   place: its data; line(): its train line or null
//   w.step(ms)                            build a little; true when it is ready
//   w.find(a, b, {t, ride})               the way: {pts, legs, len, eta, …} or null
//   w.sheets, w.lit(sheet, i, j)          the levels and their cells, for the picture
import {BODY} from '../../body.mjs';
import {stopPlace} from '../../line.mjs';

const CELL = 0.5;
/** What a cell's middle keeps from a wall: less than the body's radius, so that every door from 0.9 m is found. */
const KEEP = 0.21;
/** Metres a second on foot, as on the roads (route.mjs). */
export const PACE = 3.4;
const TREAD = new Set(['stairs', 'step']);
/** On stairs two risers may lie between the middles of two cells: the legs take them one by one (the port's stairs: 19 cm over a tread of 28). */
const RISE = BODY.step + 0.06;
const FAR = 0x3fffffff;
/** The eight neighbours of a cell and the price of a step there: twentieths of a metre. */
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], PRICE = [10, 10, 10, 10, 14, 14, 14, 14];

export function createWalk({place: p, line = () => null}) {
  const sheets = [], anchors = [], bridges = new Map();
  let N = 0, open = null, idOf = null, job = null, done = false, until = Infinity;
  // The ground that is walked, close together: M cells, each with its sheet, its price and its eight neighbours.
  let M = 0, cellOf = null, sheetOf = null, price = null, comp = null, next = null;
  const late = () => performance.now() > until;

  // ---------------------------------------------------------------- building it
  const touch = (a, b, e = 0.6) => a.x0 < b.x1 + e && a.x1 > b.x0 - e && a.z0 < b.z1 + e && a.z1 > b.z0 - e;
  /** The floors of the data as sheets of cells: what lies together at one height is one. */
  function layers() {
    const rects = (p.floors ?? []).map((f) => ({x0: f.min[0], z0: f.min[1], x1: f.max[0], z1: f.max[1], y: f.y ?? 0, tread: false}));
    for (const s of p.solids ?? []) if (TREAD.has(s.kind)) rects.push({x0: s.min[0], z0: s.min[2], x1: s.max[0], z1: s.max[2], y: s.max[1], tread: true});
    let groups = [];
    for (const r of rects) {
      const mine = groups.filter((q) => q[0].tread === r.tread && q.some((o) => touch(o, r) && Math.abs(o.y - r.y) < (r.tread ? 0.5 : 0.03)));
      groups = groups.filter((q) => !mine.includes(q));
      groups.push([...mine.flat(), r]);
    }
    for (const q of groups) {
      const x0 = Math.min(...q.map((r) => r.x0)), z0 = Math.min(...q.map((r) => r.z0)), w = Math.ceil((Math.max(...q.map((r) => r.x1)) - x0) / CELL), h = Math.ceil((Math.max(...q.map((r) => r.z1)) - z0) / CELL);
      if (w < 1 || h < 1) continue;
      sheets.push({no: sheets.length, x0, z0, w, h, y: q[0].y, ys: q[0].tread ? new Float32Array(w * h) : null, off: N, rects: q, count: 0});
      N += w * h;
    }
  }
  const heightAt = (L, c) => (L.ys ? L.ys[c - L.off] : L.y);
  function cellIn(L, x, z) { const i = Math.floor((x - L.x0) / CELL), j = Math.floor((z - L.z0) / CELL); return i < 0 || j < 0 || i >= L.w || j >= L.h ? -1 : L.off + j * L.w + i; }
  /** Every row of cells whose middles a rectangle covers in a sheet: each(first, last + 1). */
  function fill(L, x0, z0, x1, z1, each) {
    const i0 = Math.max(0, Math.ceil((x0 - L.x0) / CELL - 0.5)), i1 = Math.min(L.w - 1, Math.floor((x1 - L.x0) / CELL - 0.5));
    const j0 = Math.max(0, Math.ceil((z0 - L.z0) / CELL - 0.5)), j1 = Math.min(L.h - 1, Math.floor((z1 - L.z0) / CELL - 0.5));
    if (i1 >= i0) for (let j = j0; j <= j1; j++) each(L.off + j * L.w + i0, L.off + j * L.w + i1 + 1);
  }
  const sheetAt = (c) => { let k = 0; while (k + 1 < sheets.length && sheets[k + 1].off <= c) k++; return sheets[k]; };

  function* build() {
    layers();
    open = new Uint8Array(N); idOf = new Int32Array(N);
    yield;
    for (const L of sheets) {
      for (const r of L.rects) { fill(L, r.x0, r.z0, r.x1, r.z1, (a, b) => { open.fill(1, a, b); if (L.ys) L.ys.fill(r.y, a - L.off, b - L.off); }); if (late()) yield; }
      const hits = (s, y) => s.min[1] < y + BODY.height - 0.02 && s.max[1] > y + BODY.step + 0.01;
      for (const s of p.solids ?? []) {
        // `far`: a hull that only ships meet (the ring is hollow, one walks inside).
        if (s.far || TREAD.has(s.kind) || s.max[0] + KEEP < L.x0 || s.max[2] + KEEP < L.z0 || s.min[0] - KEEP > L.x0 + L.w * CELL || s.min[2] - KEEP > L.z0 + L.h * CELL || (!L.ys && !hits(s, L.y))) continue;
        fill(L, s.min[0] - KEEP, s.min[2] - KEEP, s.max[0] + KEEP, s.max[2] + KEEP, (a, b) => { if (!L.ys) open.fill(0, a, b); else for (let c = a; c < b; c++) if (hits(s, L.ys[c - L.off])) open[c] = 0; });
        if (late()) yield;
      }
    }
    // Two levels meet where the step between them is low enough.
    for (const A of sheets) for (const B of sheets) {
      if (B.no <= A.no || (!A.ys && !B.ys && Math.abs(A.y - B.y) > BODY.step) || !touch({x0: A.x0, z0: A.z0, x1: A.x0 + A.w * CELL, z1: A.z0 + A.h * CELL}, {x0: B.x0, z0: B.z0, x1: B.x0 + B.w * CELL, z1: B.z0 + B.h * CELL})) continue;
      const [S, O] = A.w * A.h < B.w * B.h ? [A, B] : [B, A];
      for (let c = S.off; c < S.off + S.w * S.h; c++) {
        if (!open[c]) continue;
        const i = (c - S.off) % S.w, x = S.x0 + (i + 0.5) * CELL, z = S.z0 + ((c - S.off - i) / S.w + 0.5) * CELL, y = heightAt(S, c);
        for (let n = -1; n < 4; n++) {
          const d = cellIn(O, x + (n < 0 ? 0 : DX[n] * CELL), z + (n < 0 ? 0 : DZ[n] * CELL));
          if (d < 0 || !open[d] || Math.abs(heightAt(O, d) - y) > (S.ys || O.ys ? RISE : BODY.step)) continue;
          for (const [u, v] of [[c, d], [d, c]]) { if (!bridges.has(u)) bridges.set(u, []); bridges.get(u).push(v); }
        }
      }
      if (late()) yield;
    }
    // ---- what can be walked at all, from everything the place gives a use to
    const order = [], colour = [], seeds = [];
    for (const q of p.pads ?? []) seeds.push([...q.center]);
    for (const q of p.terminals ?? []) seeds.push([...q.pos, 3]);
    for (const q of p.rooms ?? []) if (q.name || q.kind === 'hangar') seeds.push([(q.min[0] + q.max[0]) / 2, q.min[1], (q.min[2] + q.max[2]) / 2, 4]);
    for (const q of p.walk?.points ?? []) seeds.push([q[0], p.walk.y ?? 0, q[1], 1]);
    let head = 0;
    for (const [x0, y0, z0, r = 2.6] of seeds) {
      const s = nearest([x0, y0, z0], r, (c) => open[c]);
      if (s < 0 || idOf[s]) continue;
      colour.push(order.length); idOf[s] = order.push(s);
      while (head < order.length) {
        const c = order[head++], L = sheetAt(c), x = (c - L.off) % L.w, z = (c - L.off - x) / L.w;
        for (let n = 0; n < 4; n++) { // the straight steps are enough to know what is joined
          const i = x + DX[n], j = z + DZ[n];
          if (i < 0 || j < 0 || i >= L.w || j >= L.h) continue;
          const d = L.off + j * L.w + i;
          if (open[d] && !idOf[d] && (!L.ys || Math.abs(L.ys[d - L.off] - L.ys[c - L.off]) <= RISE)) idOf[d] = order.push(d);
        }
        for (const d of bridges.get(c) ?? []) if (open[d] && !idOf[d]) idOf[d] = order.push(d);
        if (!(head & 1023) && late()) yield;
      }
    }
    // ---- the same ground close together: numbers from 0, neighbours, prices
    M = order.length; cellOf = Int32Array.from(order); sheetOf = new Uint16Array(M); price = new Uint8Array(M); comp = new Uint8Array(M); next = new Int32Array(M * 8).fill(-1);
    for (let i = 0; i < colour.length; i++) comp.fill(Math.min(255, i + 1), colour[i], colour[i + 1] ?? M);
    yield;
    for (let u = 0; u < M; u++) {
      const c = cellOf[u], L = sheetAt(c), x = (c - L.off) % L.w, z = (c - L.off - x) / L.w;
      sheetOf[u] = L.no; L.count++;
      const at = (dx, dz) => (x + dx < 0 || z + dz < 0 || x + dx >= L.w || z + dz >= L.h ? -1 : idOf[c + dx + dz * L.w] - 1);
      for (let n = 0; n < 8; n++) {
        const v = at(DX[n], DZ[n]);
        if (v < 0 || (n > 3 && (at(DX[n], 0) < 0 || at(0, DZ[n]) < 0)) || (L.ys && Math.abs(L.ys[cellOf[v] - L.off] - L.ys[c - L.off]) > RISE)) continue; // a corner is not cut
        next[u * 8 + n] = v;
      }
      // A way keeps to the middle: cells beside a wall cost more, the next ones a little.
      const free = (r) => at(r, 0) >= 0 && at(-r, 0) >= 0 && at(0, r) >= 0 && at(0, -r) >= 0;
      price[u] = !free(1) ? 9 : !free(2) ? 4 : 0;
      if (!(u & 1023) && late()) yield;
    }
    // ---- the ends of the lifts and the stops of the line, each with the way from it to everywhere
    lifts().forEach((l, k) => l.floors.forEach((y, end) => anchor({kind: 'lift', link: k, end, name: l.names?.[end] ?? '', car: [(l.car[0] + l.car[2]) / 2, y, (l.car[1] + l.car[3]) / 2]}, doorOf(l, y))));
    line()?.line.stops.forEach((q, k) => anchor({kind: 'stop', link: k, end: 0, name: q.name}, stopPlace(q).out([0, 0, 2.2])));
    for (const a of anchors) { a.field = flood(a.id); while (!a.field.run(until)) yield; }
    for (const a of anchors) a.to = anchors.map((b) => (a.field.dist[b.id] < FAR ? a.field.dist[b.id] / 20 : Infinity));
    open = null; done = true;
  }
  const lifts = () => [p.home?.lift, ...(p.lifts ?? [])].filter((l) => l?.floors?.length > 1 && l.car);
  /** Where one waits for a lift: before its opening, on the side away from the car. */
  function doorOf(l, y) {
    const c = [(l.car[0] + l.car[2]) / 2, (l.car[1] + l.car[3]) / 2], o = l.pass ? [(l.pass[0] + l.pass[2]) / 2, (l.pass[1] + l.pass[3]) / 2] : c, d = Math.hypot(o[0] - c[0], o[1] - c[1]) || 1;
    return [o[0] + (o[0] - c[0]) / d * 0.9, y, o[1] + (o[1] - c[1]) / d * 0.9];
  }
  function anchor(o, at) { const id = idNear(at, 4); if (id >= 0) anchors.push({...o, at, id}); }

  // ---------------------------------------------------------------- reading it
  /** The nearest cell to a point [x, y, z] of the place that `good` takes, or −1; `drop`: how much farther below it the floor may lie (a hull on its legs). */
  function nearest(q, r, good, drop = 0) {
    let best = -1, bd = Infinity;
    for (const L of sheets) {
      if (q[0] < L.x0 - r || q[2] < L.z0 - r || q[0] > L.x0 + L.w * CELL + r || q[2] > L.z0 + L.h * CELL + r || (!L.ys && (L.y - q[1] > 2.6 || q[1] - L.y > 2.6 + drop))) continue;
      const n = Math.ceil(r / CELL), i0 = Math.floor((q[0] - L.x0) / CELL), j0 = Math.floor((q[2] - L.z0) / CELL);
      for (let j = Math.max(0, j0 - n); j <= Math.min(L.h - 1, j0 + n); j++) for (let i = Math.max(0, i0 - n); i <= Math.min(L.w - 1, i0 + n); i++) {
        const c = L.off + j * L.w + i;
        if (!good(c)) continue;
        const d = Math.hypot(L.x0 + (i + 0.5) * CELL - q[0], L.z0 + (j + 0.5) * CELL - q[2]) + Math.abs(heightAt(L, c) - q[1]) * 0.6;
        if (d < bd && d < r + 1.6 + drop * 0.6) { bd = d; best = c; }
      }
    }
    return best;
  }
  const idNear = (q, r = 3, drop = 0) => { const c = nearest(q, r, (d) => idOf[d] > 0, drop); return c < 0 ? -1 : idOf[c] - 1; };
  /** The middle of a walked cell: [x, z, y], as the points of a way. */
  function pointOf(u) { const L = sheets[sheetOf[u]], i = cellOf[u] - L.off, x = i % L.w; return [L.x0 + (x + 0.5) * CELL, L.z0 + ((i - x) / L.w + 0.5) * CELL, heightAt(L, cellOf[u])]; }

  /** The way from a cell to every other, nearest first; `goal`: only until that one, and towards it. `run(until)`: true when it is counted. */
  function flood(from, goal = -1) {
    const dist = new Int32Array(M).fill(FAR), prev = new Int32Array(M).fill(-1), B = Array.from({length: 64}, () => []);
    const g = goal < 0 ? null : pointOf(goal), more = bridges.size > 0;
    const rest = (u) => { if (!g) return 0; const q = pointOf(u); return Math.floor(Math.hypot(q[0] - g[0], q[1] - g[1]) * 19); };
    let d = rest(from), k = 0, idle = 0, over = false;
    dist[from] = 0; B[d & 63].push(from);
    return {
      dist, prev,
      run(end = Infinity) {
        let n = 0;
        while (!over && idle < 64) {
          const q = B[d & 63];
          if (k >= q.length) { if (q.length) { q.length = 0; idle = 0; } else idle++; k = 0; d++; continue; }
          const u = q[k++], at = dist[u];
          if (u === goal) { over = true; break; }
          if (at + rest(u) > d) continue;
          const see = (v, s) => { const w = at + s + price[v]; if (w < dist[v]) { dist[v] = w; prev[v] = u; B[Math.max(d, w + rest(v)) & 63].push(v); } };
          for (let i = u * 8, e = 0; e < 8; e++) { const v = next[i + e]; if (v >= 0) see(v, PRICE[e]); }
          if (more) for (const c of bridges.get(cellOf[u]) ?? []) if (idOf[c]) see(idOf[c] - 1, 6);
          if (!(++n & 1023) && performance.now() > end) return false;
        }
        return true;
      },
    };
  }
  /** Can one walk straight from one point to another on the same level, no nearer to the walls than its ends? */
  function straight(a, b) {
    const L = sheets[sheetOf[a]];
    if (sheetOf[b] !== L.no || L.ys) return false;
    const p0 = pointOf(a), p1 = pointOf(b), n = Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.2), tight = Math.max(price[a], price[b]);
    for (let i = 1; i < n; i++) { const c = cellIn(L, p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n), u = c < 0 ? -1 : idOf[c] - 1; if (u < 0 || price[u] > tight) return false; }
    return true;
  }
  /** The cells from the flood's start to `to`, pulled straight: points [x, z, y]. */
  function trace(F, to) {
    const list = [];
    for (let u = to; u >= 0; u = F.prev[u]) list.push(u);
    list.reverse();
    const out = [pointOf(list[0])];
    for (let i = 0; i < list.length - 1;) {
      let j = i + 1;
      for (let s = 32; s; s >>= 1) while (j + s < list.length && j + s - i < 160 && straight(list[i], list[j + s])) j += s;
      out.push(pointOf(list[j])); i = j;
    }
    return out;
  }
  const long = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return s; };

  // ---------------------------------------------------------------- the way
  /** Seconds in a lift between two of its floors: its doors, its speed-up, the wait for it. */
  const liftTime = (l, a, b) => Math.abs(l.floors[a] - l.floors[b]) / (l.speed ?? 5) + 9;
  function rideTime(A, i, j) { const n = A.line.stops.length; let s = 0; for (let k = (i + 1) % n; ; k = (k + 1) % n) { s += A.line.leg(k); if (k === j) return s; s += A.data.dwell ?? 18; } }
  function rideLine(A, s0, s1) { // the rails between two points of the line, forward
    const L = A.line, m = ((s1 - s0) % L.length + L.length) % L.length, n = Math.max(2, Math.ceil(m / 24)), out = [];
    for (let i = 0; i <= n; i++) { const q = L.pose(s0 + m * i / n).p; out.push([q[0], q[2], q[1]]); }
    return out;
  }
  /**
   * The quickest way between two points [x, y, z] of the place, on foot, by
   * its lifts and its trains. t: the world's clock (the trains stand by it);
   * ride: {train} when the reader sits in one. {pts: [[x, z, y], …], legs:
   * [{kind: 'walk' | 'lift' | 'ride', i0, i1, len, s, …}], len, eta} or null.
   */
  function find(a, b, {t = 0, ride = null} = {}) {
    if (!done) return null;
    const A = line(), goal = idNear(b, 4, 6), from = ride ? -1 : idNear(a, 5, 6);
    if (goal < 0 || (from < 0 && !ride)) return null;
    const n = anchors.length, L = lifts(), walk = (d) => (d < FAR ? d / 20 / PACE : Infinity);
    let F = null; // the walk straight to the goal, when the two are on one ground
    if (!ride && comp[from] === comp[goal]) { F = flood(from, goal); F.run(); }
    // The stops, the lifts' doors, and the goal: few enough to look at every pair.
    const T = new Array(n + 1).fill(Infinity), by = new Array(n + 1).fill(null), seen = new Array(n + 1).fill(false);
    anchors.forEach((q, i) => {
      if (!ride) { T[i] = walk(q.field.dist[from]); by[i] = {kind: 'walk', a: -1}; } else if (q.kind === 'stop' && A) { T[i] = A.line.eta(t, ride.train, q.link) + 2; by[i] = {kind: 'ride', a: -1}; }
    });
    if (F) { T[n] = walk(F.dist[goal]); by[n] = {kind: 'walk', a: -1}; }
    for (;;) {
      let u = -1;
      for (let i = 0; i <= n; i++) if (!seen[i] && T[i] < Infinity && (u < 0 || T[i] < T[u])) u = i;
      if (u < 0) return null;
      if (u === n) break;
      seen[u] = true;
      const q = anchors[u], go = (v, s, how) => { if (T[u] + s < T[v]) { T[v] = T[u] + s; by[v] = {...how, a: u}; } };
      go(n, walk(q.field.dist[goal]), {kind: 'walk'});
      anchors.forEach((o, v) => {
        if (v === u) return;
        if (q.to[v] < Infinity) go(v, q.to[v] / PACE, {kind: 'walk'});
        if (q.kind === 'lift' && o.kind === 'lift' && o.link === q.link) go(v, liftTime(L[q.link], q.end, o.end), {kind: 'lift'});
        if (q.kind === 'stop' && o.kind === 'stop' && A) { const wait = A.line.wait(t + T[u], q.link); go(v, wait + rideTime(A, q.link, o.link) + 3, {kind: 'ride', wait}); }
      });
    }
    // ---- back along what won, and then the points
    const steps = [];
    for (let v = n; v >= 0; v = by[v].a) steps.unshift({...by[v], v});
    const pts = [], legs = [];
    const add = (list, leg) => { const i0 = Math.max(0, pts.length - 1); for (const q of list) { const z = pts[pts.length - 1]; if (!z || Math.hypot(z[0] - q[0], z[1] - q[1], z[2] - q[2]) > 0.05) pts.push(q); } legs.push({i0, i1: pts.length - 1, len: long(pts.slice(i0)), ...leg}); };
    for (const s of steps) {
      const o = s.v === n ? null : anchors[s.v], u = s.a < 0 ? null : anchors[s.a];
      if (s.kind === 'walk') {
        const list = u ? trace(u.field, o ? o.id : goal) : o ? trace(o.field, from).reverse() : trace(F, goal), len = long(list);
        if (len > 0.3 || steps.length === 1) add(list, {kind: 'walk', s: len / PACE, to: o?.name ?? null, on: o?.kind ?? null, stop: o?.kind === 'stop' ? o.link : null});
      } else if (s.kind === 'lift') {
        const rise = o.car[1] - u.car[1];
        add([[u.car[0], u.car[2], u.car[1]], [o.car[0], o.car[2], o.car[1]]], {kind: 'lift', s: liftTime(L[u.link], u.end, o.end), rise, to: o.name});
        legs[legs.length - 1].car = [pts.length - 2, pts.length - 1]; // where the car is on its two floors
      } else {
        const s1 = A.line.stops[o.link].s, s0 = u ? A.line.stops[u.link].s : A.line.at(t, ride.train).s, m = A.line.stops.length;
        add([...rideLine(A, s0, s1), [o.at[0], o.at[2], o.at[1]]], {kind: 'ride', s: u ? rideTime(A, u.link, o.link) : A.line.eta(t, ride.train, o.link), wait: s.wait ?? 0, name: A.data.name, at: u?.link ?? null, from: u?.name ?? null, to: o.name, stop: o.link, stops: u ? ((o.link - u.link) % m + m) % m || m : 1});
      }
    }
    // The last metre: from the cell to the thing itself.
    const e = pts[pts.length - 1];
    if (e && legs.length && Math.hypot(e[0] - b[0], e[1] - b[2]) > 0.4) { pts.push([b[0], b[2], e[2]]); legs[legs.length - 1].i1 = pts.length - 1; }
    return {pts, legs, len: long(pts), eta: T[n], off: 0, roads: [], danger: 0, cost: T[n]};
  }

  return {
    sheets, anchors, CELL, find, lifts,
    get ready() { return done; },
    step(ms) {
      if (done) return true;
      until = performance.now() + ms;
      job ??= build();
      while (!job.next().done) if (late()) break;
      return done;
    },
    /** Is a cell of a sheet walked: its part of the ground (1…), 0 when not. */
    lit: (L, i, j) => { const u = idOf[L.off + j * L.w + i] - 1; return u < 0 ? 0 : comp[u]; },
    /** Where one stands in a box of the place (a room): the walked point nearest to its middle, [x, y, z], or null. */
    middle(min, max) {
      const c = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
      let best = null, bd = Infinity;
      for (const L of sheets) {
        if (L.ys || L.y < min[1] - 0.6 || L.y > max[1]) continue;
        for (let j = Math.max(0, Math.floor((min[2] - L.z0) / CELL)); j < Math.min(L.h, (max[2] - L.z0) / CELL); j++) for (let i = Math.max(0, Math.floor((min[0] - L.x0) / CELL)); i < Math.min(L.w, (max[0] - L.x0) / CELL); i++) {
          if (idOf[L.off + j * L.w + i] <= 0) continue;
          const x = L.x0 + (i + 0.5) * CELL, z = L.z0 + (j + 0.5) * CELL, d = Math.hypot(x - c[0], z - c[1]);
          if (d < bd) { bd = d; best = [x, L.y, z]; }
        }
      }
      return best;
    },
    /** Does a point [x, y, z] stand on the ground that is walked (not in a car between two floors)? */
    on: (q) => idNear(q, 5, 6) >= 0,
    /** Is it a walk from one point to the other, without a lift or a train? */
    joined(a, b) { const u = idNear(a, 4), v = idNear(b, 4); return u >= 0 && v >= 0 && comp[u] === comp[v]; },
  };
}
