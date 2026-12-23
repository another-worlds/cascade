// What the six places share: walls with openings, frames, doors, windows,
// lamps, furniture, crates, masts. Plain functions over a Build (build.mjs).
//
// A thing that stands at a wall is made in the frame of `facing(B, pos, yaw)`:
// +z looks where the yaw looks (out of the wall), +x is on the right of
// somebody who looks at the wall, y is up from the floor.
import {rng} from './build.mjs';

const RAD = Math.PI / 180;
export const WARM = [1, .79, .54], COLD = [.82, .92, 1], AMBER = [1, .42, .08], RED = [1, .06, .03], GREEN = [.12, 1, .35], CYAN = [.25, .85, 1], HEAT = [1, .36, .09];

/** Make `fn` with +z toward where `yaw` looks. */
export const facing = (B, p, yaw, fn) => B.at(p, yaw + 180, fn);
export const yawTo = (x, z) => Math.atan2(-x, -z) / RAD;

// ---------- walls ----------

/** How far a room's floor lies over the walked level: over the ground's own plates. */
export const FLOOR = 0.034;

/**
 * A flat face across axis `ax` at `c`, seen from the side `s`, from `lo` to
 * `hi`, without the holes (boxes that cross its plane). Its cells are cut at
 * the holes' edges and every `grid` metres.
 */
export function face(B, mat, ax, s, c, lo, hi, holes = [], o = {}) {
  const m = B.mat(mat), g = o.grid ?? B.grid, u = (ax + 1) % 3, v = (ax + 2) % 3;
  // A wall ends 6 mm behind the frame of its opening: an edge that lies in the frame's own face shows as a row of dashes.
  const H = holes.filter((h) => h.min[ax] < c + 0.02 && h.max[ax] > c - 0.02 && h.max[u] > lo[u] && h.min[u] < hi[u] && h.max[v] > lo[v] && h.min[v] < hi[v]).map((h) => (ax !== 1 && ['door', 'window', 'gap'].includes(h.as) ? {min: h.min.map((q) => q - 0.006), max: h.max.map((q) => q + 0.006)} : h));
  const cuts = (a) => {
    const S = [lo[a], hi[a]];
    for (const h of H) for (const q of [h.min[a], h.max[a]]) if (q > lo[a] + 0.004 && q < hi[a] - 0.004) S.push(q);
    for (const q of o.cuts?.[a] ?? []) if (q > lo[a] + 0.004 && q < hi[a] - 0.004) S.push(q);
    S.sort((p, q) => p - q);
    const out = [S[0]];
    for (let i = 1; i < S.length; i++) { const d = S[i] - S[i - 1]; if (d < 0.003) continue; const n = Math.max(1, Math.ceil(d / g - 0.05)); for (let k = 1; k <= n; k++) out.push(S[i - 1] + d * k / n); }
    return out;
  };
  const U = cuts(u), V = cuts(v), id = new Map(), N = [0, 0, 0];
  N[ax] = s;
  const at = (i, j) => { const k = j * U.length + i; let q = id.get(k); if (q === undefined) { const p = [0, 0, 0]; p[ax] = c; p[u] = U[i]; p[v] = V[j]; q = B.v(p, N, m); id.set(k, q); } return q; };
  for (let j = 0; j + 1 < V.length; j++) for (let i = 0; i + 1 < U.length; i++) {
    const pu = (U[i] + U[i + 1]) / 2, pv = (V[j] + V[j + 1]) / 2;
    if (H.some((h) => pu > h.min[u] && pu < h.max[u] && pv > h.min[v] && pv < h.max[v])) continue;
    const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1);
    if (s > 0) { B.t(a, b, d); B.t(a, d, e); } else { B.t(a, d, b); B.t(a, e, d); }
  }
}

/** The open ground as a net of cells: what the lamps' light falls on (look2.mjs draws only the lit ones). `holes`: the boxes that stand on it. */
export function ground(B, x0, z0, x1, z1, holes = [], cell = 1, y = 0.022) {
  const was = B.cur, g = B.grid;
  B.part('ground', {sun: 1, grid: cell, ground: true});
  face(B, 'soil', 1, 1, y, [x0, y, z0], [x1, y, z1], holes.map((h) => ({min: [h.min[0], -1, h.min[2]], max: [h.max[0], 1, h.max[2]]})), {grid: cell});
  B.cur = was; B.grid = g;
}

/** The inside of a room: floor, ceiling, walls with their openings. o: {floor, wall, low: [material, height], ceil, skirt, grid} */
export function room(B, R, opens, o = {}) {
  const {floor = 'plate', wall = 'pale', low = null, ceil = 'pale', skirt = 'dark', grid = 0.3, floorGrid = grid, up = FLOOR} = o;
  const {min, max} = R;
  if (floor) face(B, floor, 1, 1, min[1] + up, min, max, [], {grid: floorGrid});
  if (ceil) face(B, ceil, 1, -1, max[1], min, max, opens.filter((h) => h.as === 'roof'), {grid});
  const h = low ? low[1] : 0;
  for (const [ax, s, c] of [[0, 1, min[0]], [0, -1, max[0]], [2, 1, min[2]], [2, -1, max[2]]]) {
    if (o.skip?.includes((s > 0 ? 'xyz' : 'XYZ')[ax])) continue;
    // `pull`: a porch stands against the shell of the house, its own wall there comes a little into the room.
    const cw = c + s * (o.pull ?? 0);
    if (low) face(B, low[0], ax, s, cw, min, [max[0], min[1] + h, max[2]], opens, {grid});
    face(B, wall, ax, s, cw, [min[0], min[1] + h, min[2]], max, opens, {grid});
    // A skirting board and the rail over the panelling, broken at the doors.
    const u = ax === 0 ? 2 : 0, doors = opens.filter((q) => q.min[ax] < c + 0.02 && q.max[ax] > c - 0.02 && q.min[1] < min[1] + 0.2 && q.max[u] > min[u] && q.min[u] < max[u]);
    const wins = opens.filter((q) => q.min[ax] < c + 0.02 && q.max[ax] > c - 0.02 && q.min[1] < min[1] + h && q.max[1] > min[1] + h && q.max[u] > min[u] && q.min[u] < max[u]);
    const runs = (list) => { let r = [[min[u], max[u]]]; for (const q of list) r = r.flatMap(([a, b]) => (q.max[u] <= a || q.min[u] >= b ? [[a, b]] : [[a, q.min[u]], [q.max[u], b]].filter(([p, t]) => t - p > 0.05))); return r; };
    const strip = (m, y0, y1, d, list) => { for (const [a, b] of runs(list)) { const p = [0, y0, 0], q = [0, y1, 0]; p[ax] = c; q[ax] = c + s * d; p[u] = a; q[u] = b; B.box(m, p, q, {cut: 0, grid: 1.1, skip: (ax ? (s > 0 ? 'z' : 'Z') : s > 0 ? 'x' : 'X') + (y0 === min[1] ? 'y' : '')}); } };
    if (skirt) strip(skirt, min[1], min[1] + up + 0.07, 0.022, doors);
    if (low && o.rail !== null) strip(o.rail ?? 'dark', min[1] + h - 0.02, min[1] + h + 0.02, 0.03, wins);
  }
}

/** The outside of a building: four faces with openings, a roof. */
export function shell(B, D, o = {}) {
  const {wall = 'sand', low = null, roof = wall, grid = 0.7} = o, {min, max, opens} = D;
  const h = low ? low[1] : 0;
  for (const [ax, s, c, k] of [[0, -1, min[0], 'x'], [0, 1, max[0], 'X'], [2, -1, min[2], 'z'], [2, 1, max[2], 'Z']]) {
    if (o.skip?.includes(k)) continue;
    if (low) face(B, low[0], ax, s, c, min, [max[0], min[1] + h, max[2]], opens, {grid});
    face(B, wall, ax, s, c, [min[0], min[1] + h, min[2]], max, opens, {grid});
  }
  if (roof) face(B, roof, 1, 1, max[1], min, max, [], {grid: o.roofGrid ?? 1.2});
}

/** Posts and a lintel round an opening, through the wall and a little out of it on both sides. */
export function frame(B, o, {mat = 'dark', w = 0.09, out = 0.035, sill = null, step = 'plate', only = null, up = 0.022} = {}) {
  const d = [0, 1, 2].map((i) => o.max[i] - o.min[i]), ax = d[0] < d[2] ? 0 : 2, u = 2 - ax; // the wall's axis, and along it
  const box = (u0, u1, y0, y1, m = mat, k = out, cut = 0.012) => { const a = [0, y0, 0], b = [0, y1, 0]; a[u] = u0; b[u] = u1; a[ax] = o.min[ax] - (only === 'hi' ? -0.02 : k); b[ax] = o.max[ax] + (only === 'lo' ? -0.02 : k); B.box(m, a, b, {cut, grid: 1.2}); };
  box(o.min[u] - w, o.min[u], o.min[1], o.max[1] + w); box(o.max[u], o.max[u] + w, o.min[1], o.max[1] + w);
  box(o.min[u], o.max[u], o.max[1], o.max[1] + w);
  if (o.as === 'window' || sill) box(o.min[u] - w, o.max[u] + w, o.min[1] - w, o.min[1], sill ?? mat, out + 0.04);
  else if (step) box(o.min[u], o.max[u], o.min[1] - 0.05, o.min[1] + up, step, 0.01, 0.004);
}

/** A window: its frame, one or more mullions, the pane. */
export function windowIn(B, o, {mat = 'dark', bars = 1, w = 0.08, sill = null, out = 0.035} = {}) {
  frame(B, o, {mat, w, sill, out});
  const d = [0, 1, 2].map((i) => o.max[i] - o.min[i]), ax = d[0] < d[2] ? 0 : 2, u = 2 - ax, c = (o.min[ax] + o.max[ax]) / 2;
  for (let i = 1; i <= bars; i++) { const x = o.min[u] + d[u] * i / (bars + 1), a = [0, o.min[1], 0], b = [0, o.max[1], 0]; a[u] = x - 0.02; b[u] = x + 0.02; a[ax] = c - 0.035; b[ax] = c + 0.035; B.box(mat, a, b, {cut: 0.006}); }
  const a = o.min.slice(), b = o.max.slice(); a[ax] = c - 0.008; b[ax] = c + 0.008;
  B.pane(a, b);
}

/**
 * A sliding door of the place (a `door` spot): a frame through the wall `o`,
 * leaves that go into the wall, a lamp over it.
 * style: 'home' (one wooden leaf), 'lock' (an airlock's two leaves), 'cell', 'gate'
 */
export function door(B, s, o, {style = 'lock', mat = 'orange', frameMat = 'dark', name = null, sun = 1, number = null, up = 0.022} = {}) {
  const ax = s.axis === 'x' ? 2 : 0, u = 2 - ax, i = B.doors.length;
  frame(B, o, {mat: frameMat, w: 0.1, out: 0.05, up});
  const w = s.max[u] - s.min[u], y0 = s.min[1] + 0.02, y1 = s.max[1], c = (s.min[ax] + s.max[ax]) / 2, mid = (s.min[u] + s.max[u]) / 2;
  B.doors.push({id: s.id, faces: [o.min[ax] - 0.05, o.max[ax] + 0.05]});
  const keep = B.sunNow;
  B.sunNow = sun;
  const at = (uu, y, a) => { const p = [0, y, 0]; p[u] = uu; p[ax] = c + a; return p; }, dir = (k) => { const d = [0, 0, 0]; d[u] = k; return d; };
  if (style === 'home' || style === 'cell') {
    B.leaf(i, dir(w * 0.97), () => {
      const t = 0.035;
      if (style === 'home') {
        B.box(mat, at(mid - w / 2, y0, -t), at(mid + w / 2, y1, t), {cut: 0.008});
        for (const a of [-1, 1]) {
          B.box('dark', at(mid - w / 2 + 0.16, y0 + 1.25, a * (t - 0.004)), at(mid - w / 2 + 0.2, y0 + 1.75, a * (t + 0.03)), {cut: 0.006});
          for (const k of [0.33, 0.66]) B.box('dark', at(mid - w / 2 + 0.02, y0 + (y1 - y0) * k - 0.006, a * t), at(mid + w / 2 - 0.02, y0 + (y1 - y0) * k + 0.006, a * (t + 0.004)), {cut: 0});
        }
      } else {
        // Bars from sill to lintel.
        for (let q = 0; q <= 9; q++) B.tube('steel', at(mid - w / 2 + 0.06 + (w - 0.12) * q / 9, y0, 0), at(mid - w / 2 + 0.06 + (w - 0.12) * q / 9, y1, 0), 0.014, {n: 8, caps: false, grid: 9});
        for (const y of [y0 + 0.05, y0 + 1.05, y1 - 0.06]) B.box('dark', at(mid - w / 2, y - 0.03, -0.022), at(mid + w / 2, y + 0.03, 0.022), {cut: 0.005});
        B.box('steel', at(mid - w / 2 + 0.02, y0 + 0.92, -0.05), at(mid - w / 2 + 0.24, y0 + 1.2, 0.05), {cut: 0.01});
      }
    });
  } else for (const k of [-1, 1]) B.leaf(i, dir(k * w * 0.49), () => {
    const t = s.big ? 0.06 : 0.045, a0 = k < 0 ? mid - w / 2 : mid + 0.004, a1 = k < 0 ? mid - 0.004 : mid + w / 2, n = s.big ? 3 : 2;
    B.box(mat, at(a0, y0, -t), at(a1, y1, t), {cut: 0.012});
    for (const a of [-1, 1]) {
      // Raised fields, a dark kick plate, the hazard edge where the leaves meet.
      for (let q = 0; q < n; q++) { const h0 = y0 + 0.42 + (y1 - y0 - 0.5) * q / n, h1 = y0 + 0.36 + (y1 - y0 - 0.5) * (q + 1) / n; if (!s.big && q === n - 1) { B.box('black', at(a0 + 0.13, h0 + 0.1, a * (t - 0.004)), at(a1 - 0.13, h1 - 0.06, a * (t + 0.006)), {cut: 0.02}); B.box('steel', at(a0 + 0.1, h0 + 0.07, a * (t - 0.006)), at(a1 - 0.1, h1 - 0.03, a * (t + 0.003)), {cut: 0.02}); } else B.box(mat, at(a0 + 0.1, h0, a * (t - 0.004)), at(a1 - 0.1, h1, a * (t + 0.016)), {cut: 0.012}); }
      B.box('dark', at(a0 + 0.01, y0 + 0.01, a * (t - 0.004)), at(a1 - 0.01, y0 + 0.3, a * (t + 0.008)), {cut: 0.004});
      const e = k < 0 ? a1 : a0;
      B.box('hazard', at(e - k * 0.0, y0 + 0.31, a * (t - 0.002)), at(e + k * 0.07, y1 - 0.02, a * (t + 0.003)), {cut: 0});
    }
  });
  B.sunNow = keep;
  // (The lamp over the door is look2.mjs's: its colour says whether the door lets you in.)
  if (name || number) for (const a of [-1, 1]) { const p = [0, y1 + 0.26, 0]; p[u] = mid; p[ax] = o[a < 0 ? 'min' : 'max'][ax] + a * 0.02; const l = [0, 0, 0]; l[ax] = a; if ((name?.[a < 0 ? 0 : 1] ?? null)) B.label(name[a < 0 ? 0 : 1], p, l, w * 0.95, 0.2, {bg: '#15181b', fg: '#e9dfca', glow: 0.35}); }
}

// ---------- lamps ----------

/** A strip lamp under a ceiling: a slim body, a glowing face looking down. */
export function strip(B, a, b, {mat = 'warm', w = 0.12, h = 0.05, power = 30, halo = 0, body = 'dark'} = {}) {
  const ax = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? 0 : 2, u = 2 - ax, y = a[1];
  const p = [0, y - h, 0], q = [0, y, 0]; p[ax] = Math.min(a[ax], b[ax]); q[ax] = Math.max(a[ax], b[ax]); p[u] = a[u] - w / 2 - 0.02; q[u] = a[u] + w / 2 + 0.02;
  if (body) B.box(body, p, q, {cut: 0.008, grid: 9});
  const p1 = p.slice(), q1 = q.slice(); p1[1] = y - h - 0.008; q1[1] = y - h + 0.004; p1[u] = a[u] - w / 2; q1[u] = a[u] + w / 2; p1[ax] += 0.03; q1[ax] -= 0.03;
  B.lamp(mat, p1, q1, {power, halo});
}

/** A round pendant lamp on a cord from the ceiling: the shade's middle at p. */
export function pendant(B, p, top, {r = 0.24, shade = 'orange', power = 60, mat = 'warm'} = {}) {
  B.tube('rubber', [p[0], p[1] + 0.1, p[2]], [p[0], top, p[2]], 0.007, {n: 6, caps: false, grid: 9});
  B.tube('dark', [p[0], top - 0.03, p[2]], [p[0], top, p[2]], 0.05, {n: 12});
  B.lathe(shade, p, [[r, -0.09], [r * 0.985, -0.055], [r * 0.93, -0.02], [r * 0.82, 0.015], [r * 0.66, 0.047], [r * 0.46, 0.073], [r * 0.24, 0.093], [r * 0.1, 0.106], [0.02, 0.125]], {n: 28, two: true});
  B.lathe('brass', p, [[r * 1.015, -0.1], [r * 1.02, -0.088], [r, -0.085]], {n: 28, two: true});
  const s = r * 0.62;
  B.ball(mat, [p[0], p[1] - 0.05, p[2]], [s * 0.7, 0.055, s * 0.7], {n: 14, rows: 6});
  const m = B.mat(mat);
  B.emitters.push({p: B.P([p[0], p[1] - 0.112, p[2]]), n: B.D([0, -1, 0]), u: B.D([s * 0.8, 0, 0]), w: B.D([0, 0, s * 0.8]), L: m.c.map((v) => v * power)});
}

/** A lamp on a wall: a cage over a glowing glass. In the frame of the wall (+z out). */
export function bulkhead(B, {mat = 'warm', power = 40, w = 0.24, h = 0.13, halo = 0.5} = {}) {
  B.box('dark', [-w / 2 - 0.02, -h / 2 - 0.02, 0], [w / 2 + 0.02, h / 2 + 0.02, 0.03], {cut: 0.01});
  B.lamp(mat, [-w / 2, -h / 2, 0.03], [w / 2, h / 2, 0.075], {dir: [0, 0, 1], power, cut: 0.015, halo});
  for (const x of [-w / 6, w / 6]) B.box('steel', [x - 0.006, -h / 2 - 0.02, 0.03], [x + 0.006, h / 2 + 0.02, 0.088], {cut: 0.002});
}

/** A lamp under the edge of a wall that lets its light run down the face: at p, `n` looks out of the wall. */
export function washer(B, p, n, {L = 1.2, out = 0.55, mat = 'cold', power = 200, tone = COLD, halo = 1.1} = {}) {
  B.at(p, Math.atan2(n[0], n[2]) / RAD, () => {
    for (const x of [-L * 0.36, L * 0.36]) B.box('dark', [x - 0.025, 0, -0.02], [x + 0.025, 0.05, out], {cut: 0});
    B.box('dark', [-L / 2 - 0.04, -0.05, out - 0.09], [L / 2 + 0.04, 0.05, out + 0.09], {cut: 0.015, grid: 9});
    B.lamp(mat, [-L / 2, -0.07, out - 0.06], [L / 2, -0.045, out + 0.06], {power, cut: 0}); if (halo) B.halo([0, -0.12, out], tone, halo, {k: 0.4});
  });
}

/** A lamp mast (a `mast` of the decor): a tapered pole, a foot, heads turned down to the yard. */
export function mast(B, d, {mat = 'cold', I = 320, tone = COLD, beacon = true, pole = 'dark', angle = 62, tilt = 35, far = true} = {}) {
  const [x, y, z] = d.pos, h = d.h, n = d.heads ?? 2;
  if (far) B.part('far', {sun: 1, cast: true, far: true, grid: 2});
  B.at([x, y, z], d.yaw ?? 180, () => {
    B.tube(pole, [0, 0, 0], [0, h, 0], 0.11, {r2: 0.06, n: 10, grid: 3});
    B.box('concrete', [-0.34, 0, -0.34], [0.34, 0.16, 0.34], {cut: 0.03});
    B.tube('steel', [0, 0.16, 0], [0, 0.24, 0], 0.2, {n: 12});
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; B.tube('steel', [Math.cos(a) * 0.16, 0.24, Math.sin(a) * 0.16], [Math.cos(a) * 0.16, 0.28, Math.sin(a) * 0.16], 0.018, {n: 6}); }
    B.box('yellow', [-0.13, 1.0, -0.13], [0.13, 1.24, 0.13], {cut: 0.02});
    const W = 0.5 * n;
    B.box(pole, [-W / 2, h - 0.16, -0.05], [W / 2, h - 0.08, 0.05], {cut: 0.01, grid: 9});
    for (let i = 0; i < n; i++) {
      const hx = (i - (n - 1) / 2) * 0.55;
      B.at([hx, h - 0.2, -0.12], 0, () => {
        B.box('dark', [-0.22, -0.05, -0.34], [0.22, 0.05, 0.02], {cut: 0.02, grid: 9});
        for (let q = 0; q < 5; q++) B.box('dark', [-0.2 + q * 0.09, 0.05, -0.3], [-0.18 + q * 0.09, 0.1, 0], {cut: 0});
        B.box(mat, [-0.19, -0.062, -0.31], [0.19, -0.045, -0.02], {cut: 0});
      }, -tilt * 0.35);
      B.halo([hx, h - 0.3, -0.35], tone, 1.7);
    }
    B.shineAt([0, h - 0.34, -0.45], tone, I * n / 2, {dir: [0, -Math.cos(tilt * RAD), -Math.sin(tilt * RAD)], angle, r: 0.2});
    if (beacon) { B.tube('dark', [0, h, 0], [0, h + 0.5, 0], 0.02, {n: 6, r2: 0.012, grid: 9}); B.halo([0, h + 0.52, 0], RED, 0.9, {blink: 0}); B.box('red', [-0.035, h + 0.48, -0.035], [0.035, h + 0.56, 0.035], {cut: 0.01}); }
  });
}

// ---------- furniture ----------

/** A made bed 0.95 × 2.05 m, its head at −z of its frame (yaw: from the feet to the head). */
export function bed(B, s, {blanket = 'blanket', frameMat = 'wood', h = 0.55, seed = 1, mess = 0.5, fine = false} = {}) {
  const R = rng(seed * 131 + 7); // `fine`: the bed that one wakes up in is seen from 20 cm
  B.at([s.pos[0], s.pos[1] - h, s.pos[2]], s.yaw, () => {
    // The box of drawers under it, a plinth in shadow.
    B.box('dark', [-0.42, 0, -0.98], [0.42, 0.07, 0.96], {cut: 0});
    B.box(frameMat, [-0.475, 0.07, -1.02], [0.475, 0.33, 1.02], {cut: 0.012, grid: 0.5});
    for (const z of [-0.5, 0.5]) for (const x of [-1, 1]) { B.box('dark', [x * 0.476, 0.12, z - 0.44], [x * 0.48, 0.124, z + 0.44], {cut: 0}); B.box('brass', [x * 0.476, 0.25, z - 0.07], [x * 0.495, 0.265, z + 0.07], {cut: 0.004}); }
    B.box('dark', [-0.477, 0.195, -0.003], [0.477, 0.33, 0.003], {cut: 0});
    B.cushion('linen', [0, 0.42, 0.0], [0.93, 0.2, 2.0], 0, {p: 9, py: 4, n: 20, rows: 4});
    // The blanket: a sheet over the lower two thirds, folded at the top, hanging a little at the sides.
    const z0 = -0.38, z1 = 1.02, wob = Array.from({length: 24}, () => R() - 0.5);
    const top = (u, v) => {
      const x = (u - 0.5) * 1.06, z = z0 + (z1 - z0) * v, e = Math.abs(x) - 0.44, f = Math.max(0, z - 0.95);
      const wave = 0.012 * Math.sin(x * 9 + z * 7 + wob[0] * 9) + 0.016 * mess * Math.sin(x * 4.1 - z * 5.3 + wob[1] * 7) + 0.03 * mess * Math.exp(-(((x - 0.12) / 0.2) ** 2) - (((z - 0.45) / 0.5) ** 2));
      const drop = e > 0 ? -e * 1.9 : 0;
      return [Math.sign(x) * Math.min(Math.abs(x), 0.487 + 0.004 * Math.sin(z * 11)), 0.543 + wave * (e > 0 ? 0.3 : 1) + drop - f * 1.4 - (v < 0.04 ? 0.02 : 0), z];
    };
    B.sheet(blanket, fine ? 44 : 20, fine ? 32 : 14, (u, v) => { const p = top(1 - u, v); return p; });
    // The fold: a paler strip.
    B.sheet('linen', fine ? 40 : 14, fine ? 10 : 4, (u, v) => { const x = (0.5 - u) * 0.98, a = v * Math.PI; return [x, 0.558 + 0.02 * Math.sin(a) + 0.006 * Math.sin(x * 11 + 1), z0 - 0.1 + 0.2 * v + 0.01 * Math.sin(x * 7)]; });
    // The pillow with a dent.
    const dent = 0.028 + 0.02 * R();
    B.sheet('linen', fine ? 56 : 20, fine ? 18 : 9, (u, v) => {
      const a = u * Math.PI * 2, f = Math.PI * (v - 0.5), pw = (x, q) => Math.sign(x) * Math.abs(x) ** q, cf = pw(Math.cos(f), 0.6), X = pw(Math.sin(a), 0.5) * cf * 0.34, Z = pw(Math.cos(a), 0.5) * cf * 0.23;
      return [X + 0.02 * (R() - 0.5) * 0, 0.615 + Math.sin(f) * 0.095 - (f > 0 ? dent * Math.exp(-((X / 0.16) ** 2) - ((Z / 0.12) ** 2)) : 0), -0.74 + Z];
    });
  });
}

/** A table (its spot's position is the middle of the top). */
export function table(B, s, {top = 'wood', leg = 'dark', t = 0.045} = {}) {
  const [x, y, z] = s.pos, [w, d] = s.size;
  B.box(top, [x - w / 2, y - t, z - d / 2], [x + w / 2, y, z + d / 2], {cut: 0.012, grid: 0.25});
  for (const i of [-1, 1]) for (const j of [-1, 1]) B.tube(leg, [x + i * (w / 2 - 0.09), 0.0, z + j * (d / 2 - 0.09)], [x + i * (w / 2 - 0.13), y - t, z + j * (d / 2 - 0.13)], 0.018, {n: 8, r2: 0.022, grid: 0.4});
  B.box(leg, [x - w / 2 + 0.1, y - t - 0.05, z - 0.02], [x + w / 2 - 0.1, y - t, z + 0.02], {cut: 0.004});
}

/** A chair: `yaw` the way the sitter looks. */
export function chair(B, p, yaw, {mat = 'wood', leg = 'dark', h = 0.46, floor = 0} = {}) {
  B.at([p[0], floor, p[2]], yaw, () => {
    B.sheet(mat, 8, 8, (u, v) => { const x = (0.5 - u) * 0.42, z = (v - 0.5) * 0.42; return [x, h - 0.012 + 0.02 * ((x / 0.21) ** 2) - 0.008 * Math.cos(z * 7) + (z < -0.17 ? -(z + 0.17) * -0.3 : 0), z]; }, {two: true});
    B.sheet(mat, 8, 5, (u, v) => { const x = (0.5 - u) * 0.4, a = 0.16 * (x / 0.2) ** 2; return [x, h + 0.2 + v * 0.24, 0.235 - a * 0.35 + v * 0.05]; }, {two: true});
    for (const i of [-1, 1]) {
      B.sweep(leg, [[i * 0.2, 0, -0.2], [i * 0.185, h - 0.03, -0.17], [i * 0.185, h - 0.03, 0.17], [i * 0.2, 0, 0.23]], 0.011, {n: 6});
      B.sweep(leg, [[i * 0.17, h - 0.03, 0.15], [i * 0.17, h + 0.1, 0.235], [i * 0.165, h + 0.4, 0.29]], 0.011, {n: 6});
    }
  });
}

/** A low sofa, `w` wide: its back at +z of the frame, who sits looks along −z. */
export function sofa(B, p, yaw, w, {mat = ['blanket', {color: [.30, .09, .05]}], base = 'dark', throwOver = ['blanket', {color: [.34, .25, .12]}], seats = 2} = {}) {
  B.at(p, yaw, () => {
    B.box(base, [-w / 2 + 0.04, 0.05, -0.4], [w / 2 - 0.04, 0.24, 0.42], {cut: 0.02, grid: 0.5});
    const q = (w - 0.36) / seats;
    for (let i = 0; i < seats; i++) { const x = -w / 2 + 0.18 + q * (i + 0.5); B.cushion(mat, [x, 0.34, -0.06], [q - 0.015, 0.23, 0.76], 0, {p: 7, py: 3.4, n: 20, rows: 7}); B.cushion(mat, [x, 0.64, 0.33], [q - 0.02, 0.44, 0.2], 0, {p: 6, py: 4, n: 20, rows: 7}); }
    for (const k of [-1, 1]) B.cushion(mat, [k * (w / 2 - 0.09), 0.42, 0.0], [0.2, 0.36, 0.84], 0, {p: 6, py: 3, n: 18, rows: 7});
    // A cloth thrown over an arm and the seat.
    if (throwOver) B.sheet(throwOver, 14, 9, (u, v) => { const x = w / 2 - 0.62 + u * 0.52, z = 0.44 - v * 0.92, y = v < 0.12 ? 0.62 + v * 2.2 : v < 0.3 ? 0.885 - (v - 0.12) * 0.4 : v < 0.42 ? 0.81 - (v - 0.3) * 2.8 : 0.478; return [x + 0.02 * Math.sin(v * 9), y + 0.012 * Math.sin(u * 14 + v * 5), z]; }, {two: true});
  });
}
/** A pressure helmet with a dark visor that looks along +z of the frame. */
export function helmet(B, p, {mat = 'white', visor = 'black', yaw = 0, n = 16} = {}) {
  B.at(p, yaw, () => { B.ball([mat, {rough: 0.2}], [0, 0, 0], [0.15, 0.17, 0.17], {n, rows: Math.round(n * 0.62)}); B.ball([visor, {rough: 0.08}], [0, 0, 0.05], [0.115, 0.1, 0.14], {n: n - 2, rows: n >> 1}); B.tube('dark', [0, -0.17, 0], [0, -0.13, 0], 0.12, {n: n - 2}); });
}
/** A round stool. */
export function stool(B, p, {mat = 'orange', leg = 'dark', h = 0.46, floor = 0} = {}) {
  B.at([p[0], floor, p[2]], 0, () => {
    B.lathe(mat, [0, 0, 0], [[0.001, h - 0.06], [0.17, h - 0.06], [0.185, h - 0.045], [0.185, h - 0.015], [0.165, h], [0.001, h + 0.004]], {n: 18});
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.7; B.tube(leg, [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.12, h - 0.055, Math.sin(a) * 0.12], 0.012, {n: 6, grid: 9}); }
    B.sheet(leg, 18, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.168, 0.17 + v * 0.016, Math.cos(a) * 0.168]; }, {two: true});
  });
}

/** A locker 0.6 × 0.52 × 2 m at a wall, in the frame of `facing`. */
export function locker(B, {mat = 'teal', n = 1, h = 2, open = false} = {}) {
  B.box('dark', [-0.29, 0, 0], [0.29, 0.08, 0.48], {cut: 0});
  B.box(mat, [-0.3, 0.08, 0], [0.3, h, 0.5], {cut: 0.012, grid: 0.6});
  B.box(mat, [-0.285, 0.1, 0.5], [0.285, h - 0.02, 0.518], {cut: 0.006, grid: 0.5});
  for (let i = 0; i < 4; i++) B.box('dark', [-0.12, h - 0.22 - i * 0.035, 0.517], [0.12, h - 0.208 - i * 0.035, 0.52], {cut: 0});
  B.box('steel', [0.2, 1.02, 0.516], [0.235, 1.2, 0.54], {cut: 0.006});
  B.label(String(n), [-0.17, h - 0.34, 0.52], [0, 0, 1], 0.1, 0.12, {fg: '#e9dfca', bg: null, weight: 700});
  void open;
}

/** A shelf rack: a surface at `h` for the player's things, one more above, one below. Frame of `facing`. */
export function rack(B, w, d, h, top, {mat = 'wood', post = 'dark', levels = null, back = false} = {}) {
  for (const x of [-1, 1]) for (const z of [0.02, d - 0.02]) B.box(post, [x * (w / 2) - 0.018, 0, z - 0.018], [x * (w / 2) + 0.018, top, z + 0.018], {cut: 0.004, grid: 0.6});
  for (const y of levels ?? [0.18, h, ...(top > h + 0.5 ? [Math.min(top - 0.04, h + 0.55)] : [])]) B.box(mat, [-w / 2 + 0.0, y - 0.03, 0], [w / 2, y, d], {cut: 0.006, grid: 0.4});
  if (back) B.box(post, [-w / 2, 0.1, 0.004], [w / 2, top, 0.012], {cut: 0});
}

/** The water post on a wall: a slim dispenser with a niche and a lit spout. Frame of `facing`. */
export function dispenser(B, {mat = 'white', name = 'ВОДА'} = {}) {
  B.box(mat, [-0.28, 0.06, 0], [0.28, 0.89, 0.32], {cut: 0.03, grid: 0.4});
  B.box('dark', [-0.26, 0, 0.02], [0.26, 0.06, 0.29], {cut: 0});
  B.box(mat, [-0.28, 1.3, 0], [0.28, 1.55, 0.32], {cut: 0.03, grid: 0.4});
  B.box(mat, [-0.28, 0.87, 0], [0.28, 1.32, 0.05], {cut: 0.0, grid: 0.4});
  for (const x of [-1, 1]) B.box(mat, [x * 0.28, 0.87, 0], [x * 0.225, 1.32, 0.31], {cut: 0.012});
  // The nozzle and the grate stand where the hands' part pours (hands/taps.mjs: 0.135 from the wall, 1.24 and 0.907 high).
  B.box('steel', [-0.22, 0.88, 0.05], [0.22, 0.901, 0.31], {cut: 0.004});
  B.box('grate', [-0.18, 0.902, 0.06], [0.18, 0.907, 0.29], {cut: 0});
  B.tube('steel', [0, 1.3, 0.135], [0, 1.262, 0.135], 0.022, {n: 14}); B.tube('steel', [0, 1.262, 0.135], [0, 1.24, 0.135], 0.013, {n: 14});
  B.lamp('cold', [-0.19, 1.296, 0.12], [0.19, 1.302, 0.28], {power: 14, cut: 0});
  B.label(name, [0, 1.43, 0.322], [0, 0, 1], 0.4, 0.13, {fg: '#0e5a78', bg: '#e8eef0', glow: 0.25, icon: 'drop'});
  B.box('cyan', [-0.2, 1.335, 0.32], [0.2, 1.342, 0.324], {cut: 0});
}

/** The screen's size on the district's own terminals (screens.mjs draws on it): 16 by 10. */
export const SCREEN = [1.28, 0.8];
/** A terminal 1.44 m wide: on a wall or on its own back. The screen's middle is `t.pos`. */
export function terminal(B, t, {mat = 'dark', accent = 'amber', name = t.name} = {}) {
  const f = t.facing, y = t.pos[1], yaw = yawTo(f[0], f[2]), [w, h] = SCREEN, top = t.wall ? 2.16 : 2.2;
  B.at([t.pos[0], 0, t.pos[2]], yaw + 180, () => {
    const fl = t.floor ?? 0, back = t.wall ? -0.3 : -0.42;
    // The body goes to the floor: a cabinet with a foot, the screen in a bevelled frame.
    B.box(mat, [-0.71, fl + 0.08, back], [0.71, top, -0.05], {cut: 0.03, grid: 0.6});
    B.box('black', [-0.66, fl, back + 0.03], [0.66, fl + 0.08, -0.08], {cut: 0});
    B.box('black', [-w / 2 - 0.035, y - h / 2 - 0.035, -0.055], [w / 2 + 0.035, y + h / 2 + 0.035, -0.004], {cut: 0.014});
    B.box(accent, [-0.64, y - h / 2 - 0.1, -0.052], [0.64, y - h / 2 - 0.085, -0.042], {cut: 0});
    // Below: a shelf for the hands, a slot for cards and one for what it gives.
    B.box('steel', [-0.62, y - h / 2 - 0.2, -0.06], [0.62, y - h / 2 - 0.175, 0.05], {cut: 0.008});
    if (t.kind === 'vend') {
      // The tray where the core drops what was bought (person.rs, vend_tray: 0.74 below the screen's middle, 0.17 before it).
      const ty = y - 0.74;
      B.box('steel', [-0.36, ty - 0.034, -0.07], [0.36, ty - 0.002, 0.31], {cut: 0.008}); B.box('steel', [-0.36, ty - 0.004, 0.295], [0.36, ty + 0.034, 0.31], {cut: 0.004}); for (const k of [-1, 1]) { B.box('steel', [k * 0.345, ty - 0.004, -0.05], [k * 0.36, ty + 0.034, 0.31], {cut: 0.004}); B.tube('dark', [k * 0.3, ty - 0.03, 0.26], [k * 0.3, ty - 0.3, -0.05], 0.014, {n: 7}); }
      B.box('rubber', [-0.34, ty - 0.002, -0.05], [0.34, ty, 0.293], {cut: 0}); B.box('black', [-0.36, ty, -0.054], [0.36, ty + 0.125, -0.042], {cut: 0.008}); for (let i = 0; i < 9; i++) B.box('rubber', [-0.34 + i * 0.076, ty + 0.002, -0.044], [-0.34 + i * 0.076 + 0.07, ty + 0.118, -0.036], {cut: 0});
      B.lamp('warm', [-0.32, y - h / 2 - 0.206, 0.0], [0.32, y - h / 2 - 0.2, 0.04], {power: 20, cut: 0}); B.box('dark', [-0.5, fl + 0.18, -0.052], [0.5, fl + 0.34, -0.044], {cut: 0.01}); for (let i = 0; i < 5; i++) B.box('black', [-0.44, fl + 0.2 + i * 0.027, -0.045], [0.44, fl + 0.212 + i * 0.027, -0.04], {cut: 0});
    } else { B.box('black', [-0.5, fl + 0.3, -0.052], [0.5, fl + 0.68, -0.044], {cut: 0.01}); B.box('graphite', [-0.46, fl + 0.34, -0.05], [0.46, fl + 0.64, -0.036], {cut: 0.02}); }
    // Over it: the name, a hood with a lamp.
    B.box(mat, [-0.74, top - 0.02, back], [0.74, top + 0.05, 0.12], {cut: 0.012});
    B.lamp('cold', [-0.6, top - 0.03, 0.02], [0.6, top - 0.022, 0.09], {power: 30, cut: 0});
    B.label(name, [0, top - 0.155, -0.05], [0, 0, 1], 1.26, 0.2, {fg: '#ffd9a0', bg: null, glow: 1.1, weight: 700});
    B.label('ui:' + t.kind, [0, y, 0.0], [0, 0, 1], w, h, {glow: 0.9, rough: 0.2, draw: idleScreen(name)});
  });
}
/** What a terminal shows to somebody far away. */
const idleScreen = (name) => (g, w, h) => {
  g.fillStyle = '#071a22'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#10303c'; g.fillRect(0, 0, w, h * 0.13);
  g.fillStyle = '#ff9a3c'; g.fillRect(0, h * 0.13, w, h * 0.012);
  g.fillStyle = '#e8f1f3'; g.font = `700 ${h * 0.085}px "Segoe UI", sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(name, w * 0.03, h * 0.07);
  for (let i = 0; i < 5; i++) { g.fillStyle = i ? '#0d2833' : '#17475a'; g.fillRect(w * 0.03, h * (0.2 + i * 0.145), w * 0.94, h * 0.12); g.fillStyle = '#7fb7c6'; g.fillRect(w * 0.055, h * (0.24 + i * 0.145), w * (0.3 + 0.12 * ((i * 7) % 3)), h * 0.035); g.fillStyle = '#ffb45c'; g.fillRect(w * 0.84, h * (0.24 + i * 0.145), w * 0.1, h * 0.035); }
};

/** A mug, with a handle. */
export function mug(B, p, mat = 'white', yaw = 0) {
  B.at(p, yaw, () => {
    B.lathe(mat, [0, 0, 0], [[0.001, 0.004], [0.034, 0.004], [0.038, 0.012], [0.039, 0.088], [0.036, 0.09], [0.034, 0.084], [0.033, 0.02], [0.001, 0.016]], {n: 14});
    B.sweep(mat, [[0.037, 0.072, 0], [0.06, 0.068, 0], [0.064, 0.045, 0], [0.056, 0.026, 0], [0.037, 0.022, 0]], 0.0055, {n: 6});
  });
}
/** A pot with a plant: long leaves. */
export function plant(B, p, {h = 0.5, n = 16, pot = 'orange', r = 0.11, seed = 3, leaf = 'leaf'} = {}) {
  const R = rng(seed);
  B.at(p, 0, () => {
    B.lathe(pot, [0, 0, 0], [[0.001, 0], [r * 0.72, 0], [r, r * 1.5], [r * 1.04, r * 1.55], [r * 1.04, r * 1.75], [r * 0.9, r * 1.75], [r * 0.86, r * 1.5]], {n: 16});
    B.lathe(['soil', {tint: 0.25}], [0, r * 1.52, 0], [[r * 0.9, 0], [0.001, 0.012]], {n: 12, two: true});
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R() * 0.7, L = h * (0.55 + R() * 0.6), lean = 0.35 + R() * 0.75, w = 0.022 + R() * 0.018, c = Math.cos(a), s = Math.sin(a);
      B.sheet([leaf, {tint: 0.8 + R() * 0.7}], 2, 6, (u, v) => { const k = Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08)) * w, d = lean * L * v * v, y = r * 1.5 + L * v * (1 - 0.35 * lean * v), q = (u - 0.5) * 2 * k; return [c * (0.02 + d) - s * q, y - Math.abs(u - 0.5) * k * 0.7, s * (0.02 + d) + c * q]; }, {two: true});
    }
  });
}
/** A cylinder with a neck: air, gas. */
export function bottle(B, p, {r = 0.11, h = 0.95, mat = 'teal', lie = null} = {}) {
  B.at(p, lie ?? 0, () => {
    B.lathe(mat, [0, 0, 0], [[0.001, 0], [r * 0.9, 0], [r, 0.02], [r, h * 0.8], [r * 0.82, h * 0.88], [r * 0.35, h * 0.93], [r * 0.3, h * 0.96]], {n: 14});
    B.tube('brass', [0, h * 0.95, 0], [0, h, 0], r * 0.28, {n: 8});
    B.box('dark', [-r * 0.45, h * 0.985, -r * 0.14], [r * 0.45, h * 1.03, r * 0.14], {cut: 0.006});
    B.tube('white', [0, h * 0.66, 0], [0, h * 0.72, 0], r * 1.012, {n: 14, caps: false});
  }, lie !== null ? 90 : 0);
}
/** A pile of n crates 1.2 m wide in a solid's box. */
export function crate(B, a, b, {mat = 'teal', n = 1, seed = 1, label = true} = {}) {
  const w = b[0] - a[0], d = b[2] - a[2], H = (b[1] - a[1]) / n, R = rng(seed);
  for (let i = 0; i < n; i++) {
    const y0 = a[1] + i * H, y1 = y0 + H - 0.02, m = [mat, {tint: 0.85 + R() * 0.3}], e = 0.05;
    B.box(m, [a[0] + e, y0 + 0.08, a[2] + e], [b[0] - e, y1 - 0.05, b[2] - e], {cut: 0.02, grid: 1});
    // A frame of corner posts, a lid, two runners.
    for (const x of [a[0], b[0] - 0.12]) for (const z of [a[2], b[2] - 0.12]) B.box('dark', [x, y0 + 0.03, z], [x + 0.12, y1, z + 0.12], {cut: 0.015, grid: 9});
    B.box(m, [a[0] + 0.02, y1 - 0.13, a[2] + 0.02], [b[0] - 0.02, y1 - 0.02, b[2] - 0.02], {cut: 0.018, grid: 9});
    for (const x of [a[0] + w * 0.22, b[0] - w * 0.22]) B.box('dark', [x - 0.06, y0, a[2] + 0.02], [x + 0.06, y0 + 0.08, b[2] - 0.02], {cut: 0});
    for (const [x, z] of [[(a[0] + b[0]) / 2, b[2] - e], [(a[0] + b[0]) / 2, a[2] + e]]) { const s = z > (a[2] + b[2]) / 2 ? 1 : -1; B.box('dark', [x - 0.09, y1 - 0.22, z], [x + 0.09, y1 - 0.05, z + s * 0.035], {cut: 0.008}); }
    if (label && i < 2) { const s = R() > 0.5 ? 1 : -1; B.label(['КС-' + (100 + Math.floor(R() * 800)), 'ГРУЗ ' + (10 + Math.floor(R() * 80)), '↑ ВЕРХ'][Math.floor(R() * 3)], [a[0] + w * (0.3 + R() * 0.4), y0 + H * 0.45, s > 0 ? b[2] - e : a[2] + e], [0, 0, s], 0.42, 0.16, {fg: '#20262a', bg: '#d8d2c2'}); }
  }
  void d;
}
/** Bags of sand laid in rows along a line, `h` high. */
export function sandbags(B, x0, z0, x1, z1, h, {t = 0.42, seed = 5} = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), R = rng(seed), yaw = Math.atan2(-(z1 - z0), x1 - x0) / RAD, rows = Math.max(1, Math.round(h / 0.17));
  B.at([x0, 0, z0], yaw, () => {
    for (let r = 0; r < rows; r++) { const off = r % 2 ? 0.28 : 0; for (let x = off * 0.6; x < L - 0.1; x += 0.56) { const w = Math.min(0.58, L - x); B.cushion(['cloth', {color: [.30 + R() * .06, .27 + R() * .05, .21 + R() * .04]}], [x + w / 2, 0.085 + r * 0.165, (R() - 0.5) * 0.05], [w, 0.2, t - r * 0.02], (R() - 0.5) * 8, {n: 10, rows: 4, p: 4, py: 2.4}); } }
  });
}
/** A wall of cages filled with stones, from (x0, z0) to (x1, z1) along an axis: courses 1 m high, set back a little. */
export function gabions(B, a, b, {seed = 3, cap = null, cage = 1.0} = {}) {
  const alongX = b[0] - a[0] > b[2] - a[2], u = alongX ? 0 : 2, H = b[1] - a[1], rows = Math.max(1, Math.round(H / cage)), R = rng(seed + Math.round(a[0] * 3 + a[2] * 7)), hh = H / rows;
  const n = Math.max(1, Math.round((b[u] - a[u]) / 3));
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const p = a.slice(), q = b.slice(), j = 0.03 + R() * 0.05, w = (b[u] - a[u]) / n, v = 2 - u;
    p[u] = a[u] + w * i + 0.012; q[u] = p[u] + w - 0.024; p[1] = a[1] + r * hh; q[1] = p[1] + hh - 0.02;
    p[v] = a[v] + r * 0.04 - j * 0.3; q[v] = b[v] - r * 0.04 + j * 0.3;
    B.box(['gabion', {tint: 0.88 + R() * 0.26}], p, q, {cut: 0.07, grid: 2, skip: 'y'});
  }
  if (cap) { const p = a.slice(), q = b.slice(), v = 2 - u; p[1] = b[1] - 0.02; q[1] = b[1] + 0.1; p[v] -= 0.02; q[v] += 0.02; B.box(cap, p, q, {cut: 0.02, grid: 2}); }
}
/** Two shelves of books, tins and boxes: things that nobody can take (behind a rail). */
export function clutter(B, w, y, d, {seed = 1, kinds = ['tin', 'book', 'box', 'jar'], fill = 0.85, z = 0} = {}) {
  const R = rng(seed);
  let x = -w / 2 + 0.05;
  while (x < w / 2 - 0.08) {
    const k = kinds[Math.floor(R() * kinds.length)], zz = z + d * (0.35 + R() * 0.25);
    if (R() > fill) { x += 0.08 + R() * 0.12; continue; }
    if (k === 'tin') { const r = 0.032 + R() * 0.02, h = 0.09 + R() * 0.06; B.tube([['brass', 'orange', 'teal', 'steel'][Math.floor(R() * 4)], {}], [x + r, y, zz], [x + r, y + h, zz], r, {n: 12}); B.tube('linen', [x + r, y + h * 0.25, zz], [x + r, y + h * 0.75, zz], r * 1.015, {n: 12, caps: false}); x += r * 2 + 0.01; } else if (k === 'jar') { const r = 0.04 + R() * 0.012, h = 0.13; B.tube([['orange', 'leaf', 'wood', 'blanket'][Math.floor(R() * 4)], {rough: 0.15}], [x + r, y, zz], [x + r, y + h, zz], r, {n: 12}); B.tube('dark', [x + r, y + h, zz], [x + r, y + h + 0.022, zz], r * 0.9, {n: 12}); x += r * 2 + 0.014; } else if (k === 'book') { const n = 2 + Math.floor(R() * 5); for (let i = 0; i < n && x < w / 2 - 0.05; i++) { const t = 0.018 + R() * 0.025, h = 0.17 + R() * 0.07, dd = 0.13; B.box([['orange', 'teal', 'linen', 'dark', 'blanket', 'wood'][Math.floor(R() * 6)], {tint: 0.7 + R() * 0.7}], [x, y, zz - dd / 2], [x + t, y + h, zz + dd / 2], {cut: 0, skip: 'y'}); x += t + 0.002; } x += 0.012; } else { const bw = 0.12 + R() * 0.14, h = 0.09 + R() * 0.1; B.box([['linen', 'cloth', 'teal', 'wall'][Math.floor(R() * 4)], {}], [x, y, zz - 0.08], [x + bw, y + h, zz + 0.08], {cut: 0.006}); x += bw + 0.015; }
  }
}
/** A cable hanging between two points. */
export function cable(B, a, b, {sag = 0.3, r = 0.012, mat = 'rubber', n = 14} = {}) {
  const pts = Array.from({length: n + 1}, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
  B.sweep(mat, pts, r, {n: 6, grid: 9});
}
/** A jacket on a hook. Frame of `facing`; the hook at (0, y, 0). */
export function coat(B, x, y, mat, seed = 1) {
  const R = rng(seed);
  B.tube('steel', [x, y, 0], [x, y, 0.07], 0.008, {n: 6});
  const ph = R() * 6;
  B.sheet(mat, 16, 9, (u, v) => { const a = (u - 0.5) * Math.PI, w = 0.1 + 0.15 * Math.sqrt(v) + 0.012 * Math.sin(u * 22 + ph) * v; return [x + Math.sin(a) * w, y - 0.02 - v * 0.72, 0.02 + Math.cos(a) * (0.05 + 0.07 * v + 0.012 * Math.cos(u * 19 + ph))]; }, {two: true});
}
/** A pair of boots, the toes at −z of the frame. */
export function boots(B, p, yaw, mat = 'cloth') {
  B.at(p, yaw, () => { for (const x of [-0.07, 0.075]) { B.cushion(mat, [x, 0.05, -0.05], [0.1, 0.11, 0.28], 0, {p: 3.2, n: 12, rows: 6}); B.tube(mat, [x, 0.06, 0.04], [x, 0.24, 0.05], 0.052, {n: 12, r2: 0.058, caps: false}); B.tube('dark', [x, 0.225, 0.05], [x, 0.24, 0.05], 0.06, {n: 12}); B.box('rubber', [x - 0.05, 0, -0.18], [x + 0.05, 0.018, 0.09], {cut: 0.006}); } });
}
/** Felt slippers side by side, the toes at −z of the frame. */
export function slippers(B, p, yaw, mat = 'blanket') {
  B.at(p, yaw, () => { for (const [x, t] of [[-0.065, 5], [0.07, -7]]) B.at([x, 0, 0], t, () => { B.cushion('rubber', [0, 0.011, 0], [0.1, 0.022, 0.27], 0, {p: 2.6, n: 14, rows: 4}); B.sheet(mat, 14, 6, (u, v) => { const a = (u - 0.5) * Math.PI, z = -0.13 + 0.15 * v, w = 0.048 * Math.sqrt(Math.max(0.02, 1 - ((0.13 + z * 0.55 - 0.13) / 0.075) ** 2 * (z < -0.06 ? 1 : 0.2))); return [Math.sin(a) * w, 0.016 + Math.cos(a) * (0.022 + 0.03 * v), z]; }, {two: true}); B.sheet(['linen', {tint: 0.8}], 8, 3, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.04 * (1 - v), 0.024, 0.055 + Math.cos(a) * 0.065 * (1 - v)]; }); }); });
}
/** An open steel stair (a `stairs` of the decor): rails at both sides. */
export function stairRails(B, d, {mat = 'yellow'} = {}) {
  const S = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]}[d.side], L = d.n * d.run, [x, y, z] = d.at;
  for (const k of [-1, 1]) {
    const ox = Math.abs(S[1]) * k * (d.w / 2 - 0.03), oz = Math.abs(S[0]) * k * (d.w / 2 - 0.03), at = (t, h) => [x + S[0] * L * t + ox, y + d.rise * t + h, z + S[1] * L * t + oz];
    B.pipe(mat, [at(0, 0.02), at(0, 0.98), at(1, 0.98), at(1, 0)], 0.021, {n: 8, bend: 0.12});
    B.tube(mat, at(0, 0.5), at(1, 0.5), 0.014, {n: 6});
    B.tube(mat, at(0.5, 0), at(0.5, 0.96), 0.016, {n: 6});
  }
}
/** A hand rail with posts along points on a floor y. */
export function rail(B, pts, {y = 0, h = 1.05, mat = 'yellow', gap = 1.5, mid = true} = {}) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / gap));
    B.tube(mat, [a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.022, {n: 8});
    if (mid) B.tube(mat, [a[0], y + h * 0.52, a[1]], [b[0], y + h * 0.52, b[1]], 0.014, {n: 6});
    B.box(mat, [Math.min(a[0], b[0]) - 0.012, y, Math.min(a[1], b[1]) - 0.012], [Math.max(a[0], b[0]) + 0.012, y + 0.1, Math.max(a[1], b[1]) + 0.012], {cut: 0});
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; B.tube(mat, [x, y, z], [x, y + h, z], 0.02, {n: 8}); }
  }
}
/** A charging post (a `charge` spot): the body of 0.6 × 0.6 × 1.7 m, a plug on its cable, a lit strip. */
export function charger(B, s, {mat = 'white'} = {}) {
  const f = [-Math.sin(s.yaw * RAD), -Math.cos(s.yaw * RAD)], c = [s.pos[0] - f[0] * 0.34, s.pos[1] - 1.15, s.pos[2] - f[1] * 0.34];
  facing(B, c, s.yaw, () => {
    B.box('dark', [-0.32, 0, -0.32], [0.32, 0.1, 0.32], {cut: 0.02});
    B.box(mat, [-0.27, 0.1, -0.26], [0.27, 1.62, 0.24], {cut: 0.05, grid: 0.6});
    B.box('dark', [-0.2, 0.98, 0.235], [0.2, 1.5, 0.25], {cut: 0.02});
    B.label('ui:charge', [0, 1.32, 0.252], [0, 0, 1], 0.32, 0.26, {glow: 1.0, draw: (g, w, h) => { g.fillStyle = '#05181d'; g.fillRect(0, 0, w, h); g.fillStyle = '#4fe0a0'; g.fillRect(w * 0.1, h * 0.62, w * 0.62, h * 0.18); g.strokeStyle = '#4fe0a0'; g.lineWidth = h * 0.03; g.strokeRect(w * 0.08, h * 0.59, w * 0.84, h * 0.24); g.beginPath(); g.moveTo(w * 0.55, h * 0.08); g.lineTo(w * 0.36, h * 0.34); g.lineTo(w * 0.5, h * 0.34); g.lineTo(w * 0.43, h * 0.54); g.lineTo(w * 0.64, h * 0.26); g.lineTo(w * 0.5, h * 0.26); g.closePath(); g.fill(); }});
    B.box('green', [-0.25, 1.56, 0.236], [0.25, 1.58, 0.244], {cut: 0});
    B.box('dark', [-0.08, 0.86, 0.23], [0.08, 0.97, 0.3], {cut: 0.02});
    B.tube('orange', [0, 0.92, 0.28], [0, 0.8, 0.36], 0.035, {n: 10});
    B.sweep('rubber', [[0, 0.8, 0.36], [0.02, 0.5, 0.42], [0.12, 0.26, 0.4], [0.24, 0.3, 0.33], [0.27, 0.62, 0.29], [0.25, 0.75, 0.24]], 0.019, {n: 7});
    B.box('yellow', [-0.29, 0.1, -0.28], [0.29, 0.2, 0.26], {cut: 0.02});
  });
}
/** A sign on two legs beside a road (a `waysign` of the decor). */
export function waysign(B, d, {mat = 'dark'} = {}) {
  facing(B, d.pos, d.yaw ?? 180, () => {
    const n = d.lines.length, H = 0.34 * n + 0.2, W = 2.6;
    for (const x of [-1.05, 1.05]) B.tube(mat, [x, 0, -0.05], [x, 1.1 + H, -0.05], 0.045, {n: 8, grid: 9});
    B.box(mat, [-W / 2, 1.05, -0.05], [W / 2, 1.05 + H, 0.0], {cut: 0.02, grid: 9});
    d.lines.forEach((l, i) => B.label(l, [0, 1.05 + H - 0.27 - i * 0.34, 0.0], [0, 0, 1], W - 0.2, 0.28, {fg: i ? '#d8e2e4' : '#ffd9a0', bg: null, glow: 0.7, weight: 600, align: 'left'}));
    B.lamp('cold', [-W / 2 + 0.1, 1.05 + H + 0.03, 0.16], [W / 2 - 0.1, 1.05 + H + 0.05, 0.2], {dir: [0, -1, 0], power: 20, cut: 0});
    for (const x of [-1, 1]) B.box(mat, [x * 1.1 - 0.02, 1.05 + H, -0.03], [x * 1.1 + 0.02, 1.05 + H + 0.06, 0.2], {cut: 0});
  });
}
/** The big name of a place: letters on a dark board with a lit edge, `w` metres wide. In the frame of `facing`. */
export function bigSign(B, text, w, h, {fg = '#fff1d6', bg = '#101316', accent = 'amber', glow = 1.5, board = 'dark', sub = null, far = true} = {}) {
  B.box(board, [-w / 2 - 0.12, -h / 2 - 0.12, -0.12], [w / 2 + 0.12, h / 2 + 0.12, 0], {cut: 0.03, grid: 9});
  B.box(accent, [-w / 2 - 0.05, -h / 2 - 0.075, 0], [w / 2 + 0.05, -h / 2 - 0.045, 0.02], {cut: 0});
  B.label(text, [0, sub ? h * 0.1 : 0, 0.005], [0, 0, 1], w, sub ? h * 0.72 : h, {fg, bg, glow, weight: 800, far, part: far ? 'signs' : undefined});
  if (sub) B.label(sub, [0, -h * 0.36, 0.005], [0, 0, 1], w, h * 0.22, {fg: '#c9b48f', bg, glow: glow * 0.7, weight: 600, far, part: far ? 'signs' : undefined});
}

// ---------- whole places ----------

const inBox = (b, p, e = 0) => p[0] >= b.min[0] - e && p[0] <= b.max[0] + e && p[1] >= b.min[1] - e && p[1] <= b.max[1] + e && p[2] >= b.min[2] - e && p[2] <= b.max[2] + e;
/** The colours of goods on crates. */
export const GOODS = {ammo: ['wall', {color: [.13, .15, .09]}], food: ['orange', {tint: 0.8}], water: ['teal', {tint: 1.6}], meds: 'white', parts: ['yellow', {tint: 0.8}], ore: ['wall', {color: [.17, .13, .10]}], ice: ['pale', {color: [.42, .52, .58]}], metal: 'shell', fuel: ['orange', {color: [.45, .06, .03]}], gear: ['teal', {tint: 1.2}], contraband: 'graphite', scrap: ['wall', {color: [.24, .15, .09]}], plastic: ['pale', {tint: 0.8}], electronics: ['teal', {color: [.06, .11, .2]}], volatiles: ['yellow', {tint: 0.8}]};

/** The rooms of a building with their looks: styles[room id] = room()'s options (+ `near`, `part`); the doors and windows of its walls. */
export function interior(B, D, P, styles, o = {}) {
  const rooms = P.rooms.filter((r) => r.of === D.id);
  for (const r of rooms) {
    const st = {...(styles['*'] ?? {}), ...(styles[r.id] ?? {})};
    B.part(st.part ?? D.id, {near: st.near ?? 45, grid: st.grid ?? 0.45});
    B.fills.push({min: r.min, max: r.max, c: st.fill ?? [0.10, 0.10, 0.096]});
    room(B, r, [...D.opens, ...(o.opens ?? [])], st);
    st.dress?.(B, r, P);
  }
}
/** Every door of the place in the wall it stands in. styles: door id → door()'s options, '*' for all. */
export function doors(B, P, styles = {}) {
  for (const s of P.spots) {
    if (s.kind !== 'door') continue;
    const D = P.decor.filter((d) => d.kind === 'building').map((d) => d.opens.find((q) => q.as === 'door' && inBox(q, s.pos, 0.02))).find(Boolean);
    if (!D) continue;
    door(B, s, D, {...(styles['*'] ?? {}), ...(styles[s.id] ?? {})});
  }
}
/**
 * The things that every place has, drawn from its data: tables, chairs, beds,
 * lockers, shelves, water, chargers, crates, terminals, masts, road signs.
 * `at(p)`: the part a thing at p belongs to, {name, …} or null (skip).
 */
export function standard(B, P, {at, skip = new Set(), mast: mastO = {}, crates = {}, chairs = {}, tables = {}, beds = {}, lockers = {}, terminals = {}} = {}) {
  const go = (p, id, fn) => { if (skip.has(id)) return; const q = at(p); if (!q) return; B.part(q.name, q); fn(); };
  const spots = Object.fromEntries(P.spots.map((s) => [s.id, s]));
  for (const s of P.spots) {
    const [x, y, z] = s.pos;
    if (s.kind === 'table') go(s.pos, s.id, () => { const base = P.solids.find((q) => q.id === `${s.id}_top`); base?.style === 'steel' ? bench(B, s) : table(B, s, tables); });
    if (s.kind === 'bed') go(s.pos, s.id, () => bed(B, s, {seed: Math.round(x * 7 + z * 3) & 63, mess: 0.4, ...beds}));
    if (s.kind === 'locker') go(s.pos, s.id, () => { const f = [-Math.sin(s.yaw * RAD), -Math.cos(s.yaw * RAD)]; facing(B, [x - f[0] * 0.54, y - 1.2, z - f[1] * 0.54], s.yaw, () => locker(B, {n: (/(\d+)$/.exec(s.id) ?? [0, 1])[1], ...lockers, ...(s.owner === 'player' ? {mat: 'orange'} : {})})); });
    if (s.kind === 'shelf') go(s.pos, s.id, () => { const r = P.solids.find((q) => q.id === `${s.id}_rack`), al = Math.abs(Math.cos(s.yaw * RAD)) > 0.5, w = al ? s.size[0] : s.size[1], d = al ? s.size[1] : s.size[0], f = [-Math.sin(s.yaw * RAD), -Math.cos(s.yaw * RAD)], h = s.pos[1] - r.min[1]; facing(B, [x - f[0] * d / 2, r.min[1], z - f[1] * d / 2], s.yaw, () => { rack(B, w, d, h, r.top ?? 2); B.at([0, 0.18, 0], 0, () => clutter(B, w - 0.1, 0, d, {seed: Math.round(x * 5 + z) & 63, kinds: ['box', 'box', 'tin'], fill: 0.8})); if ((r.top ?? 2) > h + 0.5) B.at([0, Math.min((r.top ?? 2) - 0.04, h + 0.55), 0], 0, () => clutter(B, w - 0.1, 0, d, {seed: Math.round(x * 3 + z * 7) & 63, kinds: ['tin', 'box', 'jar'], fill: 0.75})); }); });
    if (s.kind === 'tap') go(s.pos, s.id, () => { const f = [-Math.sin(s.yaw * RAD), -Math.cos(s.yaw * RAD)]; facing(B, [x - f[0] * 0.42, y - 1.12, z - f[1] * 0.42], s.yaw, () => dispenser(B)); });
    if (s.kind === 'charge') go(s.pos, s.id, () => charger(B, s));
    if (s.kind === 'seat') {
      const base = P.solids.find((q) => q.id === `${s.id}_seat`); if (!base) continue;
      go(s.pos, s.id, () => { const fl = base.min[1]; if (base.style === 'stool') stool(B, s.pos, {floor: fl}); else if (base.style === 'crateseat') crateSeat(B, s, fl); else if (base.style === 'chair') chair(B, s.pos, s.yaw, {floor: fl, ...chairs}); });
    }
  }
  for (const s of P.solids) if (s.kind === 'crate') go([(s.min[0] + s.max[0]) / 2, s.min[1] + 0.5, (s.min[2] + s.max[2]) / 2], s.id, () => crate(B, s.min, s.max, {mat: crates[s.good] ?? GOODS[s.good] ?? 'teal', n: s.n ?? 1, seed: Math.round(s.min[0] * 31 + s.min[2] * 17) + 9}));
  for (const t of P.terminals) go(t.pos, t.id, () => terminal(B, t, terminals[t.id] ?? terminals['*'] ?? {}));
  for (const d of P.decor) {
    if (d.kind === 'mast') { mast(B, d, mastO); }
    if (d.kind === 'waysign') { B.part('far'); waysign(B, d); }
  }
  void spots;
}
/** A steel work bench with a vice, a drawer block and a lamp on an arm. */
export function bench(B, s) {
  const [x, y, z] = s.pos, [w, d] = s.size;
  B.box('steel', [x - w / 2, y - 0.05, z - d / 2], [x + w / 2, y, z + d / 2], {cut: 0.01, grid: 0.3});
  const al = w > d, L = Math.max(w, d);
  for (const k of [-1, 1]) { const c = k * (L / 2 - 0.3); const a = al ? [x + c - 0.24, 0, z - d / 2 + 0.05] : [x - w / 2 + 0.05, 0, z + c - 0.24], b = al ? [x + c + 0.24, y - 0.05, z + d / 2 - 0.05] : [x + w / 2 - 0.05, y - 0.05, z + c + 0.24]; B.box(['teal', {tint: 1.2}], a, b, {cut: 0.012, grid: 0.4}); }
}
/** An old crate that serves as a seat, a folded blanket on it. */
function crateSeat(B, s, fl) {
  B.at([s.pos[0], fl, s.pos[2]], s.yaw + ((s.pos[0] * 37 + s.pos[2] * 11) % 14) - 7, () => {
    B.box(['wood', {tint: 0.8}], [-0.27, 0.03, -0.22], [0.27, 0.42, 0.22], {cut: 0.012});
    for (const y of [0.05, 0.2, 0.35]) for (const k of [-1, 1]) B.box(['wood', {tint: 1.1}], [-0.285, y, k * 0.222], [0.285, y + 0.09, k * 0.24], {cut: 0.004});
    B.cushion(['blanket', {tint: 0.7 + (Math.abs(s.pos[0] * 13) % 1)}], [0, 0.445, 0], [0.5, 0.07, 0.42], 0, {p: 9, n: 18, rows: 5});
  });
}
/** A bay for trucks: a slab with a yellow border, its number, bumpers. */
export function dock(B, s, n = '1', {w = 5, l = 13} = {}) {
  B.at([s.pos[0], 0, s.pos[2]], s.yaw, () => {
    B.box('concrete', [-w / 2, -0.05, -l / 2], [w / 2, 0.028, l / 2], {cut: 0.01, grid: 1});
    for (const k of [-1, 1]) B.box('yellow', [k * (w / 2 - 0.14) - 0.06, 0.028, -l / 2 + 0.3], [k * (w / 2 - 0.14) + 0.06, 0.033, l / 2 - 0.3], {cut: 0, grid: 1.2});
    B.box('hazard', [-w / 2 + 0.3, 0.028, -l / 2 + 0.25], [w / 2 - 0.3, 0.033, -l / 2 + 0.55], {cut: 0, grid: 1.2});
    for (const k of [-1, 1]) { B.box('yellow', [k * (w / 2 + 0.25) - 0.13, 0, -l / 2], [k * (w / 2 + 0.25) + 0.13, 0.95, -l / 2 + 0.26], {cut: 0.05}); B.box('amber', [k * (w / 2 + 0.25) - 0.07, 0.95, -l / 2 + 0.06], [k * (w / 2 + 0.25) + 0.07, 1.02, -l / 2 + 0.2], {cut: 0.02}); B.halo([k * (w / 2 + 0.25), 1.0, -l / 2 + 0.13], AMBER, 0.7, {k: 0.35}); }
    B.label(n, [0, 0.03, l / 2 - 2.0], {yaw: 0, pitch: -90}, 1.7, 1.7, {fg: '#d8a23a', bg: null, weight: 800, size: 0.9, rough: 0.9});
  });
}
/** A place to park: corner marks, a number, a wheel stop. */
export function bay(B, s, n, {w = 4, l = 8} = {}) {
  B.at([s.pos[0], 0, s.pos[2]], s.yaw, () => {
    for (const kx of [-1, 1]) for (const kz of [-1, 1]) { const x = kx * w / 2, z = kz * l / 2; B.box('white', [Math.min(x, x - kx * 1.0), 0.03, z - 0.05], [Math.max(x, x - kx * 1.0), 0.038, z + 0.05], {cut: 0}); B.box('white', [x - 0.05, 0.03, Math.min(z, z - kz * 1.2)], [x + 0.05, 0.038, Math.max(z, z - kz * 1.2)], {cut: 0}); }
    B.box('hazard', [-0.9, 0, -l / 2 + 0.35], [0.9, 0.14, -l / 2 + 0.6], {cut: 0.04});
    B.label('P' + n, [0, 0.034, l / 2 - 1.1], {yaw: 0, pitch: -90}, 1.3, 0.9, {fg: '#cfd4d4', bg: null, weight: 800, size: 0.9, rough: 0.9});
  });
}
/** A landing pad: a plate with a ring and corner lamps. */
export function pad(B, p, {name = p.number ?? '1'} = {}) {
  const [x, y, z] = p.center, [w, d] = p.size;
  B.box('concrete', [x - w / 2, y - 0.06, z - d / 2], [x + w / 2, y + 0.024, z + d / 2], {cut: 0.02, grid: 1.6, skip: 'y'});
  for (const [a, b] of [[[x - w / 2 + 0.4, z - d / 2 + 0.4], [x + w / 2 - 0.4, z - d / 2 + 0.65]], [[x - w / 2 + 0.4, z + d / 2 - 0.65], [x + w / 2 - 0.4, z + d / 2 - 0.4]], [[x - w / 2 + 0.4, z - d / 2 + 0.4], [x - w / 2 + 0.65, z + d / 2 - 0.4]], [[x + w / 2 - 0.65, z - d / 2 + 0.4], [x + w / 2 - 0.4, z + d / 2 - 0.4]]]) B.box('yellow', [a[0], y + 0.024, a[1]], [b[0], y + 0.031, b[1]], {cut: 0, grid: 2});
  const R = Math.min(w, d) * 0.34;
  B.sheet('white', 48, 1, (u, v) => { const a = u * Math.PI * 2, r = R + 0.35 * (1 - v); return [x + Math.sin(a) * r, y + 0.03, z + Math.cos(a) * r]; });
  B.label(name, [x, y + 0.03, z], {yaw: 0, pitch: -90}, R * 1.1, R * 1.1, {fg: '#d9dcd8', bg: null, weight: 800, size: 0.95, rough: 0.9});
  for (const kx of [-1, 0, 1]) for (const kz of [-1, 0, 1]) { if (!kx && !kz) continue; const px = x + kx * (w / 2 - 0.2), pz = z + kz * (d / 2 - 0.2); B.box('dark', [px - 0.1, y, pz - 0.1], [px + 0.1, y + 0.1, pz + 0.1], {cut: 0.02}); B.box(kx && kz ? 'green' : 'warm', [px - 0.05, y + 0.1, pz - 0.05], [px + 0.05, y + 0.14, pz + 0.05], {cut: 0.01}); B.halo([px, y + 0.16, pz], kx && kz ? GREEN : WARM, 0.8, {k: 0.35}); B.shineAt([px, y + 0.22, pz], kx && kz ? GREEN : WARM, 0.5, {r: 0.05}); }
}
/** The loader's post beside a bay: a slanted panel on a foot (its solid gives the box). */
export function loader(B, s, solid) {
  const f = s.yaw;
  const c = [(solid.min[0] + solid.max[0]) / 2, 0, (solid.min[2] + solid.max[2]) / 2];
  B.at(c, f, () => {
    B.box('yellow', [-0.36, 0, -0.2], [0.36, 0.9, 0.2], {cut: 0.03}); B.box('dark', [-0.4, 0, -0.24], [0.4, 0.08, 0.24], {cut: 0.02});
    B.at([0, 1.0, 0], 0, () => { B.box('dark', [-0.4, -0.1, -0.24], [0.4, 0.05, 0.24], {cut: 0.02}); B.label('ui:loader', [0, 0.056, 0], {yaw: 0, pitch: -90}, 0.6, 0.34, {glow: 0.9, draw: (g, w, h) => { g.fillStyle = '#06191f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff9a3c'; g.fillRect(0, 0, w, h * 0.16); g.fillStyle = '#58c7dc'; for (let i = 0; i < 4; i++) g.fillRect(w * (0.08 + i * 0.22), h * 0.32, w * 0.17, h * 0.5); }}); }, -22);
    B.box('amber', [-0.2, 1.1, 0.16], [0.2, 1.13, 0.2], {cut: 0});
  });
}
