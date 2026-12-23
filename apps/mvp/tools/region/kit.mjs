// The kit of the district's places (tools/gen-region.mjs): a place under
// construction, the things that stand in it, smooth ways for trucks, the
// coordinates of the district (the same as crates/cascade-core/src/mvp/
// region/geo.rs) and the checks that a place can be walked and driven.
//
// Every place has its own frame: metres, y up, the ground at y = 0, turned so
// that the road comes in from the south (+z): the gate is at [0, G]. A yaw is
// in degrees, as the body's: 0 looks north (−z), + turns left, so 90 looks
// west (−x), 180 south (+z), −90 east (+x).

import {readFileSync} from 'node:fs';

// ---------- numbers ----------

export const r2 = (v) => Math.round(v * 100) / 100;
export const r3 = (v) => Math.round(v * 1000) / 1000;
export const v2 = (a) => a.map(r2);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const scale = (a, k) => a.map((v) => v * k);
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const len = (a) => Math.hypot(...a);
export const norm = (a) => scale(a, 1 / len(a));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const RAD = Math.PI / 180;
/** The cabinet of a store's hatch: across, up, out of the wall. */
const STORE = JSON.parse(readFileSync(new URL('../../../../crates/cascade-core/data/mvp-stores.json', import.meta.url), 'utf8')).size;
/** The way a yaw looks: [x, z]. */
export const ahead = (yaw) => [-Math.sin(yaw * RAD), -Math.cos(yaw * RAD)];
/** The yaw that looks along [x, z]. */
export const yawOf = (x, z) => r2(Math.atan2(-x, -z) / RAD);

/** Deterministic random numbers. */
export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- the district's coordinates (region/geo.rs) ----------

export const R_M = 300_000, MOON_C = [0, 60_000_000, 0];

export function createGeo(F) {
  const r0 = len(sub(F.origin, MOON_C));
  const geo = {
    F, r0,
    dir: (x, z) => norm(sub(add(F.origin, add(scale(F.x, x), scale(F.z, z))), MOON_C)),
    xz(p) { const d = sub(p, MOON_C), k = r0 / dot(d, F.y); return [dot(d, F.x) * k, dot(d, F.z) * k]; },
    /** The level frame at (x, z) turned by `yaw` degrees, its origin `h` above the moon's radius. */
    frameAt(x, z, h, yaw) {
      const up = geo.dir(x, z), e = norm(sub(F.x, scale(up, dot(F.x, up)))), s = cross(e, up);
      const c = Math.cos(yaw * RAD), n = Math.sin(yaw * RAD);
      return {origin: add(MOON_C, scale(up, R_M + h)), x: add(scale(e, c), scale(s, -n)), y: up, z: add(scale(e, n), scale(s, c))};
    },
  };
  /** A frame in the settlement's own plane. */
  geo.planeAt = (x, z, yaw) => {
    const c = Math.cos(yaw * RAD), n = Math.sin(yaw * RAD), s = F.z;
    return {origin: add(F.origin, add(scale(F.x, x), scale(F.z, z))), x: add(scale(F.x, c), scale(s, -n)), y: F.y, z: add(scale(F.x, n), scale(s, c))};
  };
  return geo;
}
export const toSys = (F, p) => add(F.origin, add(add(scale(F.x, p[0]), scale(F.y, p[1])), scale(F.z, p[2])));
export const toLocal = (F, p) => { const d = sub(p, F.origin); return [dot(d, F.x), dot(d, F.y), dot(d, F.z)]; };
const rnd = (a, k) => a.map((v) => Math.round(v * k) / k);
export const roundFrame = (F) => ({origin: rnd(F.origin, 1e6), x: rnd(F.x, 1e9), y: rnd(F.y, 1e9), z: rnd(F.z, 1e9)});

/** A road's line through its control points (region/roads.rs, smooth_line), a point about every 2 m. */
export function roadLine(ctrl) {
  const n = ctrl.length, out = [ctrl[0]];
  const get = (i) => (i < 0 ? [2 * ctrl[0][0] - ctrl[1][0], 2 * ctrl[0][1] - ctrl[1][1]] : i >= n ? [2 * ctrl[n - 1][0] - ctrl[n - 2][0], 2 * ctrl[n - 1][1] - ctrl[n - 2][1]] : ctrl[i]);
  for (let i = 0; i < n - 1; i++) {
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    const d = (a, b) => Math.max(1e-6, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
    const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
    for (let k = 1; k <= m; k++) {
      const t = t1 + (t2 - t1) * k / m;
      out.push([0, 1].map((a) => {
        const a1 = (t1 - t) / (t1 - t0) * p0[a] + (t - t0) / (t1 - t0) * p1[a];
        const a2 = (t2 - t) / (t2 - t1) * p1[a] + (t - t1) / (t2 - t1) * p2[a];
        const a3 = (t3 - t) / (t3 - t2) * p2[a] + (t - t2) / (t3 - t2) * p3[a];
        const b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2;
        const b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3;
        return (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2;
      }));
    }
  }
  return out;
}

// ---------- boxes ----------

/** An open box (a room, a doorway, a window) for building(). */
export const box = (x0, y0, z0, x1, y1, z1) => ({min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)]});

/**
 * Subtract open boxes from a block and return the filled rest as a few merged
 * boxes: the walls, slabs and dense volume around the rooms (gen-places.mjs).
 */
export function carveBlock(block, rooms) {
  const cuts = [0, 1, 2].map((i) => {
    const s = new Set([block.min[i], block.max[i]]);
    for (const r of rooms) for (const v of [r.min[i], r.max[i]]) if (v > block.min[i] && v < block.max[i]) s.add(v);
    return [...s].sort((a, b) => a - b);
  });
  const [X, Y, Z] = cuts, nx = X.length - 1, ny = Y.length - 1, nz = Z.length - 1;
  const idx = (i, j, k) => (k * ny + j) * nx + i;
  const filled = new Uint8Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [(X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2, (Z[k] + Z[k + 1]) / 2];
    filled[idx(i, j, k)] = rooms.some((r) => c.every((v, a) => v > r.min[a] && v < r.max[a])) ? 0 : 1;
  }
  const used = new Uint8Array(filled.length), out = [];
  const free = (i, j, k) => filled[idx(i, j, k)] && !used[idx(i, j, k)];
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    if (!free(i, j, k)) continue;
    let i1 = i; while (i1 + 1 < nx && free(i1 + 1, j, k)) i1++;
    const row = (jj, kk) => { for (let q = i; q <= i1; q++) if (!free(q, jj, kk)) return false; return true; };
    let k1 = k; while (k1 + 1 < nz && row(j, k1 + 1)) k1++;
    const slab = (jj) => { for (let kk = k; kk <= k1; kk++) if (!row(jj, kk)) return false; return true; };
    let j1 = j; while (j1 + 1 < ny && slab(j1 + 1)) j1++;
    for (let jj = j; jj <= j1; jj++) for (let kk = k; kk <= k1; kk++) for (let q = i; q <= i1; q++) used[idx(q, jj, kk)] = 1;
    out.push({min: [X[i], Y[j], Z[k]], max: [X[i1 + 1], Y[j1 + 1], Z[k1 + 1]]});
  }
  return out;
}

// ---------- ways for trucks ----------

/**
 * A smooth way through corner points: straight runs and arcs of radius `R`
 * (never tighter than 11 m), a point every 3…5 m.
 */
export function roundPath(pts, R0 = 12) {
  const out = [pts[0]];
  const line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 5)); for (let i = 1; i <= n; i++) out.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); };
  let from = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = [p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]], b = [pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]];
    const la = Math.hypot(...a), lb = Math.hypot(...b), ua = [a[0] / la, a[1] / la], ub = [b[0] / lb, b[1] / lb];
    const turn = Math.atan2(ua[0] * ub[1] - ua[1] * ub[0], ua[0] * ub[0] + ua[1] * ub[1]);
    if (Math.abs(turn) < 0.02) { line(from, p); from = p; continue; }
    // A slight bend is taken wider, so that its points stay metres apart.
    const R = Math.max(R0, 7 / Math.abs(turn)), t = R * Math.tan(Math.abs(turn) / 2);
    const s = [p[0] - ua[0] * t, p[1] - ua[1] * t];
    if (Math.hypot(s[0] - p[0], s[1] - p[1]) > Math.hypot(from[0] - p[0], from[1] - p[1]) + 0.01 || t > lb + 0.01) throw new Error(`a way turns too tightly at ${p.map(r2)}: needs ${r2(t)} m before the corner`);
    line(from, s);
    const side = Math.sign(turn), c = [s[0] - ua[1] * side * R, s[1] + ua[0] * side * R];
    const n = Math.max(2, Math.ceil(Math.abs(turn) * R / 3));
    const a0 = Math.atan2(s[1] - c[1], s[0] - c[0]);
    for (let k = 1; k <= n; k++) out.push([c[0] + Math.cos(a0 + turn * k / n) * R, c[1] + Math.sin(a0 + turn * k / n) * R]);
    from = out[out.length - 1];
  }
  line(from, pts[pts.length - 1]);
  return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.05).map(v2);
}

// ---------- a place under construction ----------

const SIDE = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]};
/** A box beside a wall: `at` across, `c` the wall's outer face, u across, v outward. */
export function wallBox(side, at, c, u0, u1, v0, v1, y0, y1) {
  const [nx, nz] = SIDE[side];
  return nz ? box(at + u0, y0, c + nz * v0, at + u1, y1, c + nz * v1) : box(c + nx * v0, y0, at + u0, c + nx * v1, y1, at + u1);
}
/** The yaw that looks out of a wall. */
export const sideYaw = {N: 0, S: 180, E: -90, W: 90};
export const sideDir = (side) => [SIDE[side][0], 0, SIDE[side][1]];

export class Place {
  constructor(id, name, o = {}) {
    Object.assign(this, {id, name, solids: [], floors: [], terminals: [], pads: [], rooms: [], zones: [], spots: [], decor: [], cuts: [], ids: new Set(), n: 0, drops: []}, o);
  }
  uid(id, cat) {
    id ??= `${this.id}_${cat[0]}${++this.n}`;
    if (this.ids.has(cat + ':' + id)) throw new Error(`${this.id}: two ${cat} with the id ${id}`);
    this.ids.add(cat + ':' + id);
    return id;
  }
  /** A box that blocks bodies, sight and ships. `style` names its look (src/region/look.mjs). */
  solid(kind, a, b, extra = {}) {
    const {min, max} = box(...a, ...b);
    if (max.some((v, i) => v - min[i] < 0.005)) return null;
    const {id, ...more} = extra;
    const s = {id: this.uid(id, 'solid'), kind, min: v2(min), max: v2(max), ...more};
    this.solids.push(s);
    return s;
  }
  floor(id, x0, z0, x1, z1, y = 0, extra = {}) {
    this.floors.push({id: this.uid(id, 'floor'), min: v2([Math.min(x0, x1), Math.min(z0, z1)]), max: v2([Math.max(x0, x1), Math.max(z0, z1)]), y: r2(y), ...extra});
  }
  spot(kind, id, pos, extra = {}) {
    const s = {id: this.uid(id, 'spot'), kind, pos: v2(pos), ...extra};
    if (s.yaw !== undefined) s.yaw = r2(((s.yaw + 540) % 360) - 180) || 0;
    this.spots.push(s);
    return s;
  }
  zone(kind, id, min, max, extra = {}) { this.zones.push({id: this.uid(id, 'zone'), kind, min: v2(min), max: v2(max), ...extra}); }
  room(id, kind, min, max, extra = {}) { this.rooms.push({id: this.uid(id, 'room'), kind, min: v2(min), max: v2(max), ...extra}); return {min, max}; }
  /** Something to look at that blocks nobody (src/region/look.mjs draws it by its kind). */
  deco(kind, o) { this.decor.push({kind, ...o}); }
  /** Slabs of the yard [x0, z0, x1, z1]: src/region/roads.mjs paints them on the ground. A place that names none gets one round the ways of its trucks; `pave()` with nothing: no slab at all. */
  pave(...rects) { (this.paved ??= []).push(...rects.map(([a, b, c, d]) => v2([Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]))); }
  /** A paved lane w metres wide along [[x, z], …]: painted the same way. */
  lane(w, pts) { (this.lanes ??= []).push({w, pts: pts.map(v2)}); }
  pad(id, center, size, name, extra = {}) { this.pads.push({id: this.uid(id, 'pad'), center: v2(center), size, name, ...extra}); }

  // ----- buildings -----

  /**
   * A building: a box with rooms cut out of it. rooms: {id: {box: [x0, z0,
   * x1, z1], h, y?, kind?, name?, air?: false}}; opens: boxes from door(),
   * porch(), window(), gap(). The rest is wall, roof and dense volume.
   */
  building(id, {box: [x0, z0, x1, z1], h, y = 0, kind = 'building', ...extra}, rooms, opens = []) {
    const cut = [];
    for (const [rid, r] of Object.entries(rooms)) {
      const ry = r.y ?? y, o = box(r.box[0], ry, r.box[1], r.box[2], ry + r.h, r.box[3]);
      cut.push(o);
      const {box: _b, h: _h, y: _y, kind: rk = 'room', air = true, floor = true, ...more} = r;
      this.room(rid, rk, o.min, o.max, {of: id, ...more});
      if (air) this.zone('air', `${rid}_air`, o.min, o.max);
      if (floor) this.floor(`${rid}_floor`, r.box[0], r.box[1], r.box[2], r.box[3], ry, {in: rid});
    }
    for (const o of opens) if (o?.walk) this.floor(null, o.min[0], o.min[2], o.max[0], o.max[2], o.min[1], {sill: true});
    let i = 0;
    for (const b of carveBlock(box(x0, y, z0, x1, y + h, z1), [...cut, ...opens.filter(Boolean)])) this.solid(kind, b.min, b.max, {id: `${id}_w${++i}`, of: id, ...extra});
    this.deco('building', {id, min: v2([x0, y, z0]), max: v2([x1, y + h, z1]), rooms: Object.keys(rooms), opens: opens.filter(Boolean).map((o) => ({min: v2(o.min), max: v2(o.max), as: o.as ?? 'gap'})), ...extra});
  }
  /** A plain opening. */
  gap(x0, y0, z0, x1, y1, z1, as = 'gap') { return {...box(x0, y0, z0, x1, y1, z1), walk: y1 - y0 > 1.9, as}; }
  /** A sliding door in a wall `wall` thick whose outer face is at `c`: returns its opening. */
  door(id, {side, at, c, wall = 0.4, w = 1.4, h = 2.3, y = 0, lock, big, pair}) {
    const o = wallBox(side, at, c, -w / 2, w / 2, -wall, 0, y, y + h);
    const leaf = wallBox(side, at, c, -w / 2, w / 2, -wall / 2 - 0.06, -wall / 2 + 0.06, y, y + h);
    const s = this.spot('door', id, [(leaf.min[0] + leaf.max[0]) / 2, y + 1.1, (leaf.min[2] + leaf.max[2]) / 2], {min: v2(leaf.min), max: v2(leaf.max), axis: side === 'N' || side === 'S' ? 'x' : 'z', yaw: sideYaw[side]});
    if (lock) s.lock = lock;
    if (big) s.big = true;
    if (pair) s.pair = pair;
    return {...o, walk: true, as: 'door'};
  }
  /** An airlock built out from a wall: a chamber with two doors. Returns the opening in the building's wall. */
  porch(id, {side, at, c, wall = 0.6, w = 2.6, len: L = 2.8, h = 2.7, t = 0.35, lock, name, dw = 1.4}) {
    const inner = this.door(`${id}_in`, {side, at, c, wall, lock, pair: `${id}_out`, w: dw});
    const [nx, nz] = SIDE[side], face = c + (nx + nz) * (L + t);
    const outer = this.door(`${id}_out`, {side, at, c: face, wall: t, lock, pair: `${id}_in`, w: dw});
    const b = wallBox(side, at, c, -w / 2 - t, w / 2 + t, 0, L + t, 0, 0), ch = wallBox(side, at, c, -w / 2, w / 2, 0, L, 0, 0);
    this.building(`${id}_porch`, {box: [b.min[0], b.min[2], b.max[0], b.max[2]], h: h + 0.45, kind: 'porch', side, ...(name ? {name} : {})},
      {[id]: {box: [ch.min[0], ch.min[2], ch.max[0], ch.max[2]], h, kind: 'airlock'}}, [outer]);
    return inner;
  }
  /** A window: an opening with a pane in it. */
  window(id, {side, at, c, wall = 0.6, w = 3, y = 1.1, h = 1.3}) {
    const o = wallBox(side, at, c, -w / 2, w / 2, -wall, 0, y, y + h);
    const p = wallBox(side, at, c, -w / 2, w / 2, -wall / 2 - 0.03, -wall / 2 + 0.03, y, y + h);
    this.solid('glass', p.min, p.max, {id, style: 'glass'});
    return {...o, as: 'window'};
  }

  // ----- things to use -----

  /** A terminal. On a wall (`wall: true`) `pos` is 0.3 m before it; `facing` a side letter. */
  terminal(id, kind, pos, side, name, extra = {}) {
    this.terminals.push({id: this.uid(id, 'terminal'), kind, pos: v2(pos), facing: sideDir(side), name, ...extra});
  }
  npc(id, x, z, yaw, pose, role, name, extra = {}) { return this.spot('npc', id, [x, extra.y ?? 0, z], {yaw, pose, role, name, ...without(extra, 'y')}); }
  guard(id, x, z, yaw, name, extra = {}) { return this.spot('guard', id, [x, extra.y ?? 0, z], {yaw, pose: extra.pose ?? 'stand', role: 'охрана', name, post: extra.post ?? v2([x, extra.y ?? 0, z]), ...without(extra, 'y', 'pose', 'post')}); }
  /** A chair or a stool: the sitter stands up behind it (`front`: before it; or at `exit` [x, z]). */
  seat(id, x, z, yaw, {y = 0, h = 0.46, style = 'chair', exit, front = style === 'bench', solid = true} = {}) {
    const f = ahead(yaw), k = front ? 0.75 : -0.75, e = exit ?? [x + f[0] * k, z + f[1] * k];
    if (solid) this.solid('seat', [x - 0.22, y, z - 0.22], [x + 0.22, y + h, z + 0.22], {id: `${id}_seat`, style, yaw});
    return this.spot('seat', id, [x, y + h, z], {yaw, exit: v2([e[0], y, e[1]])});
  }
  /** A bed 0.95 × 2.05 m: `yaw` from the feet to the head, `exit` a side: +1 the sleeper's right, −1 left. */
  bed(id, x, z, yaw, {y = 0, h = 0.55, side = 1, solid = true, ...extra} = {}) {
    const f = ahead(yaw), right = [-f[1], f[0]], along = Math.abs(f[1]) > 0.5;
    const [w, d] = along ? [0.95, 2.05] : [2.05, 0.95];
    if (solid) this.solid('bed', [x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], {id: `${id}_bed`, style: 'bed', yaw});
    return this.spot('bed', id, [x, y + h, z], {yaw, exit: v2([x + right[0] * side * 0.95, y, z + right[1] * side * 0.95]), ...extra});
  }
  /** A water tap on a wall: a slim dispenser, `yaw` out of the wall. (x, z) the wall's face. */
  tap(id, x, z, yaw, {y = 0, ...extra} = {}) {
    const f = ahead(yaw);
    this.solid('dispenser', ...foot(x + f[0] * 0.17, z + f[1] * 0.17, yaw, 0.56, 0.34, y, y + 1.55), {id: `${id}_box`, style: 'dispenser', yaw});
    return this.spot('tap', id, [x + f[0] * 0.42, y + 1.12, z + f[1] * 0.42], {yaw, ...extra});
  }
  /** A table with a top `h` high; things lie at [x, z] from its centre. */
  table(id, x, z, [w, d], {y = 0, h = 0.76, style = 'table', kind = 'table', things, ...extra} = {}) {
    this.solid('table', [x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], {id: `${id}_top`, style});
    return this.spot(kind, id, [x, y + h, z], {size: [w, d], ...(things ? {things: things.map(thing)} : {}), ...extra});
  }
  /** A shelf rack against a wall: the surface for things is `h` high, the rack `top` tall. `yaw` out of the wall. */
  shelf(id, x, z, yaw, {w = 2, d = 0.5, y = 0, h = 1.05, top = 2, things, ...extra} = {}) {
    const f = ahead(yaw), along = Math.abs(f[1]) > 0.5, c = [x + f[0] * d / 2, z + f[1] * d / 2];
    this.solid('shelf', ...foot(c[0], c[1], yaw, w, d, y, y + h), {id: `${id}_rack`, style: 'shelf', yaw, top});
    // Written in the place's axes; the core turns them with the shelf (person.rs), so a shelf on a side wall gives them turned back.
    const lie = (t) => { const q = thing(t); return along || !q.at ? q : {...q, at: v2([q.at[1] * f[0], -q.at[0] * f[0]])}; };
    return this.spot('shelf', id, [c[0], y + h, c[1]], {yaw, size: along ? [w, d] : [d, w], ...(things ? {things: things.map(lie)} : {}), ...extra});
  }
  /** A locker 0.6 m wide against a wall. */
  locker(id, x, z, yaw, extra = {}) {
    const f = ahead(yaw), {y = 0, ...more} = extra;
    this.solid('locker', ...foot(x + f[0] * 0.26, z + f[1] * 0.26, yaw, 0.6, 0.52, y, y + 2), {id: `${id}_box`, style: 'locker', yaw});
    return this.spot('locker', id, [x + f[0] * 0.54, y + 1.2, z + f[1] * 0.54], {yaw, ...more});
  }
  /**
   * The hatch of the person's store (region/store.rs, src/region/stores.mjs): a
   * cabinet at the wall's face (x, z), out of the wall by `yaw`. `store`: whose
   * it is, `way`: metres of belt to the vault.
   */
  store(id, x, z, yaw, {y = 0, store = this.id, way = 40, name = 'Хранилище'} = {}) {
    const f = ahead(yaw), [w, h, d] = STORE;
    this.solid('store', ...foot(x + f[0] * d / 2, z + f[1] * d / 2, yaw, w, d, y, y + h), {id: `${id}_box`, hidden: true, yaw});
    return this.spot('store', id, [x + f[0] * d, y + 1.2, z + f[1] * d], {yaw, foot: v2([x, y, z]), store, way, name});
  }
  /** Steps up from (x, z) at the middle of the first step's front edge, going `side` (N, S, E, W). */
  stairs(id, x, y, z, side, rise, {w = 1.6, step = 0.17, run = 0.36, base = y, style = 'step', rail = true} = {}) {
    const n = Math.round(rise / step), h = rise / n, [dx, dz] = SIDE[side], hw = w / 2;
    for (let i = 0; i < n; i++) {
      const a = i * run, b = (i + 1) * run;
      this.solid('stairs', [x + dx * a - Math.abs(dz) * hw, Math.max(base, y + h * (i + 1) - 0.5), z + dz * a - Math.abs(dx) * hw], [x + dx * b + Math.abs(dz) * hw, y + h * (i + 1), z + dz * b + Math.abs(dx) * hw], {id: `${id}_s${i + 1}`, style});
    }
    if (rail) this.deco('stairs', {id, at: v2([x, y, z]), side, rise: r2(rise), n, run, w});
    return [x + dx * n * run, y + rise, z + dz * n * run];
  }
  /** A table with four (or two) chairs: seats `${id}_1`… */
  diner(id, x, z, {y = 0, n = 4, w = 1.5, d = 0.8, turn = false, things, style = 'table', chair = 'chair'} = {}) {
    this.table(`${id}_table`, x, z, turn ? [d, w] : [w, d], {y, things, style});
    const at = n === 2 ? [[0, -1], [0, 1]] : [[-0.4, -1], [0.4, -1], [-0.4, 1], [0.4, 1]];
    at.forEach(([u, v], i) => {
      const a = u, b = v * (d / 2 + 0.34);
      this.seat(`${id}_${i + 1}`, x + (turn ? b : a), z + (turn ? a : b), turn ? (v < 0 ? -90 : 90) : (v < 0 ? 180 : 0), {y, style: chair});
    });
  }
  /** A tall lamp mast. */
  mast(id, x, z, h = 14, heads = 2, yaw = 180) {
    this.solid('mast', [x - 0.22, 0, z - 0.22], [x + 0.22, h, z + 0.22], {id, style: 'mast', hidden: true});
    this.deco('mast', {id, pos: v2([x, 0, z]), h, heads, yaw});
  }
  /** The gate of a place over its road: two posts `w` from the middle, a board with the name between them; `side` (1 or -1): one post, the board on an arm. */
  portal(id, z, {x = 0, w = 7.4, h = 6.8, side = 0, text = this.name} = {}) {
    for (const q of side ? [side] : [-1, 1]) this.solid('gatepost', [x + q * w - 0.5, 0, z - 0.5], [x + q * w + 0.5, h, z + 0.5], {id: `${id}_${q < 0 ? 'l' : 'r'}`, hidden: true});
    const lo = side > 0 ? x - w * 0.35 : x - w, hi = side < 0 ? x + w * 0.35 : x + w;
    this.solid('gatebeam', [lo, h - 1.6, z - 0.35], [hi, h + 0.1, z + 0.35], {id: `${id}_beam`, hidden: true});
    this.deco('portal', {id, pos: v2([x, 0, z]), w, h, text, ...(side ? {side} : {})});
  }
  /** A slide of rollers inside a hall, from a dock's port in the wall (z0, y high) down to z1 (low): `good` lies at its foot, `shut` closes the port. */
  slide(id, x, z0, z1, {y = 4.1, low = 0.8, w = 1.4, ...more} = {}) {
    const m = (z0 + z1) / 2, at = (z) => low + (y - low) * (z - z1) / (z0 - z1);
    this.solid('belt', [x - w / 2 - 0.05, 0, m], [x + w / 2 + 0.05, at((m + z1) / 2) + 0.3, z1], {id: `${id}_low`, hidden: true});
    this.solid('belt', [x - w / 2 - 0.05, 0, z0], [x + w / 2 + 0.05, y + 0.3, m], {id: `${id}_high`, hidden: true});
    this.deco('slide', {id, x, z: [z0, z1], y: [y, low], w, ...more});
  }
  /** A charging post for a vehicle: `pos` is its plug (the bay is within 9 m). `yaw` out of the post. */
  charge(id, x, z, yaw = 180, {y = 0, extra = {}} = {}) {
    const f = ahead(yaw);
    this.solid('charger', ...foot(x, z, yaw, 0.6, 0.6, y, y + 1.7), {id: `${id}_post`, style: 'charger', yaw});
    return this.spot('charge', id, [x + f[0] * 0.34, y + 1.15, z + f[1] * 0.34], {yaw, ...extra});
  }
  /** Containers of 1.16 m on a grid from (x, z): n × m, up to `up` high (drawn by src/region/net/piles.mjs, STEP one over the other). goods: the kinds. */
  crates(id, x, z, n, m, up, goods, {y = 0, gap = 0.16, size = 1.16, seed = 7} = {}) {
    const R = rng(seed * 977 + Math.round(x * 13 + z * 7)), st = size + gap;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = Math.max(1, Math.round(up * (0.45 + R() * 0.75)));
      const good = goods[Math.floor(R() * goods.length)], h = Math.min(up, k) * (size + 0.02);
      const cx = x + i * st, cz = z + j * st;
      this.solid('crate', [cx - size / 2, y, cz - size / 2], [cx + size / 2, y + h, cz + size / 2], {id: `${id}_${i + 1}_${j + 1}`, style: 'crate', good, n: Math.min(up, k)});
    }
  }
  sign(text, pos, side, w, h, extra = {}) { this.deco('sign', {text, pos: v2(pos), facing: sideDir(side), w, h, ...extra}); }
  /** A stop of trucks with its way in from the gate and out to it. */
  dock(id, x, z, way, wayOut, extra = {}) {
    const a = way[way.length - 2], b = way[way.length - 1];
    return this.spot('dock', id, [x, 0, z], {yaw: yawOf(b[0] - a[0], b[1] - a[1]), path: way, out: wayOut, ...extra});
  }
  park(id, x, z, yaw, extra = {}) { return this.spot('park', id, [x, 0, z], {yaw, ...extra}); }
  /**
   * A yard where trucks go round: in through the gate on the right, along the
   * east, west behind the bays, down through a bay with the nose to the gate
   * and out. bays: [[x, z], …].
   */
  yard({G, gx = 0, lane = 2.3, east, top, bays, first = 14, splay = 30, run = 20, last = 14, R = 12, from = 1, sx = 1}) {
    const X = (x) => gx + x * sx;
    return bays.map(([x, z], i) => {
      const way = roundPath([[X(lane), G], [X(lane), G - first], [X(east), G - first - splay], [X(east), top], [X(x), top], [X(x), z]], R);
      const out = roundPath([[X(x), z], [X(x), z + run], [X(-lane), G - last], [X(-lane), G]], R);
      return this.dock(`dock_${from + i}`, X(x), z, way, out);
    });
  }
}
/** The slab round the ways of trucks and the parks of a place that names none itself. */
export function yardOf(P) {
  const g = P.spots.find((s) => s.kind === 'gate'), pts = [];
  for (const s of P.spots) {
    if (s.kind === 'dock') for (const p of [...s.path, ...s.out]) pts.push([p[0] - 3.2, p[1] - 3.2], [p[0] + 3.2, p[1] + 3.2]);
    if (s.kind === 'park') { const a = Math.abs(Math.cos(s.yaw * RAD)) > 0.5, w = a ? 2.6 : 6, l = a ? 6 : 2.6; pts.push([s.pos[0] - w, s.pos[2] - l], [s.pos[0] + w, s.pos[2] + l]); }
  }
  if (!g || !pts.length) return [];
  const [X, Z] = [pts.map((p) => p[0]), pts.map((p) => p[1])], gz = g.pos[2], z1 = P.spots.some((s) => s.kind === 'dock') ? Math.min(Math.max(...Z), gz - 8) : gz - 6;
  return [[Math.min(...X), Math.min(...Z), Math.max(...X), z1], [g.pos[0] - 8, z1, g.pos[0] + 8, gz + 1]].map(v2);
}
/** Two corners of a box with the footprint w (across) × d (deep) turned by a right-angle yaw. */
export function foot(x, z, yaw, w, d, y0, y1) {
  const along = Math.abs(Math.cos(yaw * RAD)) > 0.5, [a, b] = along ? [w, d] : [d, w];
  return [[x - a / 2, y0, z - b / 2], [x + a / 2, y1, z + b / 2]];
}
const thing = (t) => (Array.isArray(t) ? {kind: t[0], at: v2([t[1], t[2]]), ...(t[3] ?? {})} : t);
const without = (o, ...ks) => Object.fromEntries(Object.entries(o).filter(([k]) => !ks.includes(k)));

// ---------- checks ----------

const BODY = {h: 1.8, step: 0.36};
const TRUCK = {len: 9.0, wid: 2.8, hei: 3.3};
/** Metres a spot's user may stand from it (the eyes' reach is 2.5 m). */
const NEAR = 1.55;

/** Everything a place must keep; throws with every fault it finds. */
export function checkPlace(P, {flat = 0, roads = [], sizes = {}, floorOnly = false, extraSolids = [], quiet = false}) {
  const bad = [];
  const solids = [...P.solids, ...extraSolids];
  // Free-standing kiosks and pads' things block too, as the page builds them.
  for (const t of P.terminals) {
    const f = t.facing, y = t.floor ?? 0, [a, b] = t.wall ? [-0.5, 0.1] : [-0.62, 0.1];
    const c0 = [t.pos[0] + f[0] * a, t.pos[2] + f[2] * a], c1 = [t.pos[0] + f[0] * b, t.pos[2] + f[2] * b], w = [Math.abs(f[2]) * 0.72, Math.abs(f[0]) * 0.72];
    solids.push({id: `${t.id} (kiosk)`, kind: 'kiosk', min: [Math.min(c0[0], c1[0]) - w[0], y, Math.min(c0[1], c1[1]) - w[1]], max: [Math.max(c0[0], c1[0]) + w[0], y + 2.2, Math.max(c0[1], c1[1]) + w[1]]});
  }
  // Whoever stands there stops the body too (src/region/folk.mjs).
  for (const s of P.spots) if (s.kind === 'npc' && s.pose !== 'sit' && s.pose !== 'walk' && !s.unseen) solids.push({id: `${s.id} (himself)`, kind: 'folk', who: s.id, min: [s.pos[0] - 0.22, s.pos[1], s.pos[2] - 0.22], max: [s.pos[0] + 0.22, s.pos[1] + 1.78, s.pos[2] + 0.22]});
  // ----- a coarse grid of solids
  const CELL = 4, grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const s of solids) {
    if (s.ghost) continue;
    for (let i = Math.floor((s.min[0] - 1) / CELL); i <= Math.floor((s.max[0] + 1) / CELL); i++) for (let j = Math.floor((s.min[2] - 1) / CELL); j <= Math.floor((s.max[2] + 1) / CELL); j++) { const k = key(i, j); (grid.get(k) ?? grid.set(k, []).get(k)).push(s); }
  }
  const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
  const inCut = (x, z) => P.cuts.some((c) => x > c[0] && x < c[2] && z > c[1] && z < c[3]);
  // Beside a person or a loose body (bodies.mjs) one passes with his shoulders, 0.68 m; walls and furniture leave the whole metre.
  const hits = (x, z, y, w, who = null) => near(x, z).find((s) => { const r = s.who || s.kind === 'body' ? Math.min(w, 0.34) : w; return (!who || s.who !== who) && s.max[1] > y + BODY.step && s.min[1] < y + BODY.h && x + r > s.min[0] && x - r < s.max[0] && z + r > s.min[2] && z - r < s.max[2]; });
  /** The heights one can stand at over (x, z). */
  const floorsAt = (x, z) => {
    const out = [];
    if (Math.hypot(x, z) < flat && !inCut(x, z) && !floorOnly) out.push(0);
    for (const f of P.floors) if (x >= f.min[0] && x <= f.max[0] && z >= f.min[1] && z <= f.max[1]) out.push(f.y);
    for (const p of P.pads) if (Math.abs(x - p.center[0]) <= p.size[0] / 2 && Math.abs(z - p.center[2]) <= p.size[1] / 2) out.push(p.center[1]);
    for (const s of near(x, z)) if (x >= s.min[0] && x <= s.max[0] && z >= s.min[2] && z <= s.max[2]) out.push(s.max[1]);
    return out;
  };
  /** The height the feet take from `y` there, or null. */
  const stand = (x, z, y) => { let b = null; for (const h of floorsAt(x, z)) if (h <= y + BODY.step + 1e-6 && (b === null || h > b)) b = h; return b; };

  // ----- where one can walk from the start, a corridor 1 m wide
  const S = 0.25, R = 0.48;
  const starts = [];
  for (const s of P.spots) if (s.kind === 'gate') starts.push([s.pos[0], s.pos[1], s.pos[2]]);
  if (P.entry) starts.push(...P.entry);
  if (!starts.length) bad.push('no gate and no entry to start the walk from');
  const pts = [...P.spots.map((s) => s.pos), ...P.terminals.map((t) => t.pos), ...(P.entry ?? []), ...(P.reach ?? []), ...P.drops.flatMap((d) => [d.from, d.to])];
  const lim = [Math.min(...pts.map((p) => p[0])) - 12, Math.min(...pts.map((p) => p[2])) - 12, Math.max(...pts.map((p) => p[0])) + 12, Math.max(...pts.map((p) => p[2])) + 12];
  const seen = new Map(); // cell → list of heights
  const queue = [];
  const visit = (i, j, y) => {
    const k = i * 65536 + j, l = seen.get(k);
    if (l) { if (l.some((h) => Math.abs(h - y) < 0.05)) return; l.push(y); } else seen.set(k, [y]);
    queue.push([i, j, y]);
  };
  const cell = (v) => Math.round(v / S);
  const at = (i, j, y) => {
    const x = i * S, z = j * S;
    if (x < lim[0] || x > lim[2] || z < lim[1] || z > lim[3]) return null;
    const h = stand(x, z, y);
    if (h === null || y - h > 0.5 || hits(x, z, h, R)) return null;
    return h;
  };
  for (const s of starts) { const h = at(cell(s[0]), cell(s[2]), s[1] + 0.2); if (h === null) bad.push(`the start ${v2(s)} is blocked`); else visit(cell(s[0]), cell(s[2]), h); }
  const flood = () => { while (queue.length) { const [i, j, y] = queue.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = at(i + a, j + b, y); if (h !== null) visit(i + a, j + b, h); } } };
  flood();
  // Ladders: whoever reaches the foot reaches the top.
  for (const s of P.spots) if (s.kind === 'ladder' && s.top && reach(s.pos[0], s.pos[1], s.pos[2], 1.2)) {
    const h = at(cell(s.top[0]), cell(s.top[2]), s.top[1] + 0.2);
    if (h === null) bad.push(`the ladder ${s.id} ends in something`); else { visit(cell(s.top[0]), cell(s.top[2]), h); flood(); }
  }
  // One-way drops and jumps: known places where the player leaves a ledge.
  for (const d of P.drops) {
    if (!reach(d.from[0], d.from[1], d.from[2], 0.6)) bad.push(`the drop from ${d.from} cannot be reached`);
    const h = at(cell(d.to[0]), cell(d.to[2]), d.to[1] + 0.2);
    if (h === null) bad.push(`the drop's end ${d.to} is blocked`); else { visit(cell(d.to[0]), cell(d.to[2]), h); flood(); }
  }
  /** A reached cell within `r` of (x, z) whose feet are within 1.7 m under or over y. */
  function reach(x, y, z, r, [lo, hi] = [-0.4, 0.4]) {
    const n = Math.ceil(r / S);
    let best = null;
    for (let i = cell(x) - n; i <= cell(x) + n; i++) for (let j = cell(z) - n; j <= cell(z) + n; j++) {
      const d = Math.hypot(i * S - x, j * S - z);
      if (d > r + 0.01) continue;
      for (const h of seen.get(i * 65536 + j) ?? []) if (h - y >= lo && h - y <= hi && (!best || d < best.d)) best = {d, x: i * S, z: j * S, h};
    }
    return best;
  }

  // ----- the points a place names itself (`reach`: [x, y, z]): one can walk there from the gate
  for (const p of P.reach ?? []) if (!reach(p[0], p[1], p[2], 0.6)) bad.push(`nobody can walk to ${v2(p)}`);

  // ----- every spot
  for (const s of P.spots) {
    const [x, y, z] = s.pos, name = `${s.kind} ${s.id}`;
    if (['npc', 'guard'].includes(s.kind)) {
      const h = stand(x, z, y + 0.05);
      if (h === null || Math.abs(h - y) > 0.06) bad.push(`${name}: no floor under the feet at ${s.pos}`);
      const b = s.pose === 'sit' ? null : hits(x, z, y, 0.24, s.id);
      if (b) bad.push(`${name}: stands inside ${b.id}`);
      if (!reach(x, y, z, 1.3)) bad.push(`${name}: nobody can come to it (${s.pos})`);
      continue;
    }
    if (s.kind === 'seat' || s.kind === 'bed') {
      const e = s.exit, h = stand(e[0], e[2], e[1] + 0.05), b = hits(e[0], e[2], e[1], 0.29);
      if (h === null || Math.abs(h - e[1]) > 0.06) bad.push(`${name}: no floor at its exit ${e}`);
      if (b) bad.push(`${name}: its exit is inside ${b.id}`);
      if (!reach(e[0], e[1], e[2], 0.75)) bad.push(`${name}: its exit cannot be reached`);
      continue;
    }
    if (s.kind === 'gate' || s.kind === 'dock' || s.kind === 'park') {
      const r = s.kind === 'gate' ? 0.6 : 4;
      if (!reach(x, y, z, r)) bad.push(`${name}: cannot be reached`);
      if (s.kind === 'park') {
        const [w, l] = sizes[s.for ?? 'truck'] ?? [2.8, 9];
        const hit = carHit(x, z, s.yaw, l, w, 0.6);
        if (hit) bad.push(`${name}: ${hit.id} stands in it`);
      }
      continue;
    }
    if (s.kind === 'door') {
      const w = s.axis === 'x' ? s.max[0] - s.min[0] : s.max[2] - s.min[2];
      if (w < 1.1 || s.max[1] - s.min[1] < 2.1) bad.push(`${name}: ${r2(w)} × ${r2(s.max[1] - s.min[1])} m is too small`);
      const f = s.axis === 'x' ? [0, 1] : [1, 0];
      for (const k of s.oneSide ? [] : [-1, 1]) if (!reach(x + f[0] * k * 0.8, s.min[1], z + f[1] * k * 0.8, 0.5)) bad.push(`${name}: cannot be passed (${v2([x + f[0] * k * 0.8, z + f[1] * k * 0.8])})`);
      continue;
    }
    // Something the hands use: a place to stand within reach, its feet 0…2.2 m under it.
    const p = s.panel ?? s.pos, far = s.reach ?? (s.kind === 'table' || s.kind === 'shelf' ? Math.max(NEAR, Math.min(...s.size) / 2 + 1.25) : NEAR);
    if (!reach(p[0], p[1], p[2], far, [-2.3, 0.3])) bad.push(`${name}: nobody can come to it (${v2(p)})`);
    if (s.panel && s.in && !reach(s.in[0], s.in[1], s.in[2], 2.2, [-2.6, 0.5])) bad.push(`${name}: its intake ${s.in} cannot be reached`);
    if (s.panel && s.out && !reach(s.out[0], s.out[1], s.out[2], 2.2, [-2.6, 0.5])) bad.push(`${name}: its output ${s.out} cannot be reached`);
  }
  for (const t of P.terminals) {
    const f = t.facing, q = [t.pos[0] + f[0] * 1.1, t.pos[2] + f[2] * 1.1];
    if (!reach(q[0], t.floor ?? 0, q[1], 0.35)) bad.push(`terminal ${t.id}: no place to stand before it (${v2(q)})`);
  }
  // Every room with air has a way in.
  for (const z of P.zones) {
    if (z.kind !== 'air') continue;
    const c = [(z.min[0] + z.max[0]) / 2, z.min[1], (z.min[2] + z.max[2]) / 2];
    if (!reach(c[0], c[1], c[2], Math.max(z.max[0] - z.min[0], z.max[2] - z.min[2]) / 2 + 0.3, [-0.5, 6])) bad.push(`zone ${z.id}: nobody can come in`);
  }

  // ----- the trucks' ways
  function carHit(x, z, yaw, l, w, m) {
    const f = ahead(yaw), rt = [-f[1], f[0]], hl = l / 2 + m, hw = w / 2 + m, rad = Math.hypot(hl, hw);
    return solids.find((s) => {
      if (s.ghost || s.who || s.min[1] > TRUCK.hei + 0.4 || s.max[1] < 0.16) return false;
      if (s.min[0] > x + rad || s.max[0] < x - rad || s.min[2] > z + rad || s.max[2] < z - rad) return false;
      // The box's corners against the car's axes and the car's corners against the box.
      const cs = [[s.min[0], s.min[2]], [s.max[0], s.min[2]], [s.max[0], s.max[2]], [s.min[0], s.max[2]]].map(([a, b]) => [(a - x) * rt[0] + (b - z) * rt[1], (a - x) * f[0] + (b - z) * f[1]]);
      if (cs.every((c) => c[0] > hw) || cs.every((c) => c[0] < -hw) || cs.every((c) => c[1] > hl) || cs.every((c) => c[1] < -hl)) return false;
      const ps = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [x + rt[0] * a * hw + f[0] * b * hl, z + rt[1] * a * hw + f[1] * b * hl]);
      return !(ps.every((p) => p[0] > s.max[0]) || ps.every((p) => p[0] < s.min[0]) || ps.every((p) => p[1] > s.max[2]) || ps.every((p) => p[1] < s.min[2]));
    });
  }
  const gate = P.spots.find((s) => s.kind === 'gate');
  for (const d of P.spots.filter((s) => s.kind === 'dock')) {
    for (const [k, w] of [['path', d.path], ['out', d.out]]) {
      const g = k === 'path' ? w[0] : w[w.length - 1], e = k === 'path' ? w[w.length - 1] : w[0];
      if (gate && Math.hypot(g[0] - gate.pos[0], g[1] - gate.pos[2]) > 5) bad.push(`${d.id}.${k}: does not meet the gate`);
      if (Math.hypot(e[0] - d.pos[0], e[1] - d.pos[2]) > 0.1) bad.push(`${d.id}.${k}: does not meet the dock`);
      let s = 0;
      for (let i = 0; i + 1 < w.length; i++) {
        const [a, b] = [w[i], w[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L > 6.6) bad.push(`${d.id}.${k}: ${r2(L)} m between two points`);
        if (i > 0) {
          const p = w[i - 1], ta = Math.atan2(a[1] - p[1], a[0] - p[0]), tb = Math.atan2(b[1] - a[1], b[0] - a[0]);
          let turn = Math.abs(tb - ta); if (turn > Math.PI) turn = 2 * Math.PI - turn;
          const rr = (Math.hypot(a[0] - p[0], a[1] - p[1]) + L) / 2 / Math.max(1e-9, turn);
          if (rr < 10.4) bad.push(`${d.id}.${k}: turns with ${r2(rr)} m at ${a}`);
        }
        const yaw = yawOf(b[0] - a[0], b[1] - a[1]);
        for (let q = 0; q < L; q += 1) {
          const x = lerp(a[0], b[0], q / L), z = lerp(a[1], b[1], q / L);
          // At the dock itself the platform may stand closer.
          const m = Math.hypot(x - d.pos[0], z - d.pos[2]) < 17.5 ? 0.55 : 1.5;
          const hit = carHit(x, z, yaw, TRUCK.len, TRUCK.wid, m);
          if (hit) { bad.push(`${d.id}.${k}: ${hit.id} is in the truck's way at ${v2([x, z])}`); i = 1e9; break; }
          s += 1;
        }
      }
    }
  }
  // ----- the wheels stay on the slab
  if (P.paved?.length) for (const d of P.spots.filter((s) => s.kind === 'dock')) for (const [k, w] of [['path', d.path], ['out', d.out]]) {
    const on = ([x, z]) => P.paved.some((r) => x >= r[0] - 0.01 && x <= r[2] + 0.01 && z >= r[1] - 0.01 && z <= r[3] + 0.01) || (P.lanes ?? []).some((l) => l.pts.some((a, i) => { const b = l.pts[i + 1]; if (!b) return false; const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1); return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) <= l.w / 2 + 0.01; }));
    w.forEach((p, i) => { const q = w[i + 1] ?? p, o = w[i + 1] ? p : w[i - 1], L = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, n = [-(q[1] - o[1]) / L * 1.3, (q[0] - o[0]) / L * 1.3]; if (![1, -1].every((e) => on([p[0] + n[0] * e, p[1] + n[1] * e]))) bad.push(`${d.id}.${k}: the wheels leave the slab at ${v2(p)}`); });
  }
  // ----- nothing on the roads
  for (const s of solids) {
    if (s.ghost || s.min[1] > 5 || s.max[1] < 0.1 || s.onRoad) continue;
    for (const r of roads) for (const p of r.pts) {
      const dx = Math.max(s.min[0] - p[0], 0, p[0] - s.max[0]), dz = Math.max(s.min[2] - p[1], 0, p[1] - s.max[2]);
      if (Math.hypot(dx, dz) < r.width / 2 + 1) { bad.push(`${s.id} stands on the road ${r.id} at ${v2(p)}`); break; }
    }
  }
  // ----- floors do not fight each other
  if (bad.length) throw new Error(`${P.id}:\n  ` + [...new Set(bad)].slice(0, 40).join('\n  '));
  if (!quiet) console.error(`${P.id}: ${P.solids.length} solids, ${P.floors.length} floors, ${P.spots.length} spots, ${P.terminals.length} terminals, ${[...seen.values()].length} cells walked — ok`);
  return {seen, S};
}
