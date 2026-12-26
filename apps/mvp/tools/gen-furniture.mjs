// What of the furniture works in the showcase's places: the port and its flat,
// the main station with the night city in its ring, the belt station, the moon
// town, the outpost. The district's own chairs, beds and vending machines are
// spots and terminals of its data (tools/region/*.mjs); here the furniture is a
// picture of the models, and what it is stands in the models' lists
// (models/hub.json, home.json, dock.json …, `things`): a bench, a row of seats,
// a round table with its stools, sleeping capsules, a vending machine. This tool
// finds every such list in the place again (its boxes are the place's solids,
// moved and turned by gen-places.mjs), works out the single seats and the front
// of every machine the way the models lay them (models/dress.py), and proves
// each of them on the built page in Node:
//
//   - the seat is drawn: an upper side of a drawn triangle lies there; the
//     machine's screen is drawn where a hand and the eyes will look for it;
//   - a body fits on it, and there is a free floor beside it to come and to rise
//     (before a machine: to stand);
//   - none of the people of the place sits there or stands where the feet go.
//
// Usage: node tools/gen-furniture.mjs BUILD_DIR [--check] [--all]
// Writes src/region/seats.json: {place: [[kind, x, y, z, yaw, exit x, exit z] …]},
// the place's metres, y the top of the seat; yaw in degrees as for the spots of
// the district (0 looks along −z, + left; of a bed: from its foot to its head),
// and crates/cascade-core/data/mvp-machines.json, which the core reads (it sells,
// and it checks the reach): {place: [[x, y, z, yaw, width, side, feet x, feet z] …]},
// the foot of the front's middle, yaw out of the front, `side` 1 when the shelves
// are to the right of who stands before it, −1 to the left.
// Run it again after gen-places.mjs or a new model; `--check` says if it is due.
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

globalThis.keepPageCopies = true; // the numbers of the geometry are read here (src/region/slim.mjs)
const {openNodePage} = await import('./node-page.mjs');

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, '../src/region/seats.json'), OUT2 = join(HERE, '../../../crates/cascade-core/data/mvp-machines.json');
const args = process.argv.slice(2), build = args.find((a) => !a.startsWith('--')), has = (f) => args.includes(f);
if (!build) { console.error('usage: node tools/gen-furniture.mjs BUILD_DIR [--check] [--all]'); process.exit(2); }
const model = (n) => JSON.parse(readFileSync(join(HERE, `../models/${n}.json`), 'utf8'));
/** The lists of furniture and the places they stand in (tools/gen-places.mjs). */
const LISTS = [
  ['city', 'hub', ['things', 'berth_things']], ['city', 'home', ['things']], ['city', 'stop', ['things']],
  ['station', 'dock', ['things', 'deck_things', 'ledge_things']], ['station', 'stop', ['things']], ['station', 'quarter', ['things']],
  ['belt_station', 'belt', ['things']], ['settlement', 'mine', ['things']], ['outpost', 'post', ['things']],
];
const BODY = {r: 0.29, h: 1.8};

const page = await openNodePage(resolve(build), '?debug&fixed=1');
const M = globalThis.__mvp, view = M.view, g = M.game.g;

// ---------- a model's list in the place's metres ----------

const size = (b) => [b[3] - b[0], b[4] - b[1], b[5] - b[2]];
const TURN = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]]; // x' = a x + b z, z' = c x + d z
/** Every place where the boxes of a list stand, one after another: [{at(p), dir(v)}]. */
function placesOf(solids, list) {
  const out = [], near = (a, b) => Math.abs(a - b) < 0.012;
  const mid = (min, max) => [0, 1, 2].map((i) => (min[i] + max[i]) / 2);
  const own = list.map((t) => ({s: size(t.box), c: mid(t.box.slice(0, 3), t.box.slice(3))}));
  for (let i = 0; i + list.length <= solids.length; i++) {
    for (const [a, b, c, d] of TURN) {
      const turn = (v) => [a * v[0] + b * v[2], v[1], c * v[0] + d * v[2]], S0 = solids[i], c0 = mid(S0.min, S0.max), r0 = turn(own[0].c), move = [0, 1, 2].map((k) => c0[k] - r0[k]);
      const same = own.every((o, k) => {
        const S = solids[i + k], s = turn(o.s).map(Math.abs), q = turn(o.c), m = mid(S.min, S.max);
        return [0, 1, 2].every((n) => near(S.max[n] - S.min[n], s[n]) && near(m[n], q[n] + move[n]));
      });
      if (same) { out.push({at: (p) => turn(p).map((v, k) => v + move[k]), dir: turn}); break; }
    }
  }
  return out;
}

// ---------- the single seats of a thing (models/dress.py, make_quarter.py, make_home.py) ----------

const FRONT = {'-x': [-1, 0, 0], '+x': [1, 0, 0], '-z': [0, 0, -1], '+z': [0, 0, 1]};
const yawOf = (v) => Math.round(Math.atan2(-v[0], -v[2]) * 1800 / Math.PI) / 10;
/** A point of a thing by its front: t along it, d into it. */
const inside = (b, face, t, y, d) => ({'-x': [b[0] + d, y, t], '+x': [b[3] - d, y, t], '-z': [t, y, b[2] + d], '+z': [t, y, b[5] - d]}[face]);
const along = (b, face) => ('x' in {[face[1]]: 1} ? [b[2], b[5]] : [b[0], b[3]]);
/** → [{kind, p, look: where one looks (of a bed: from the foot to the head), out: to the feet's place, far}], in the model's metres. */
function seatsOf(t, list, home) {
  const b = t.box, [y0, y1] = [b[1], b[4]], out = [];
  if (t.type === 'bench') {
    const x = b[3] - b[0] > b[5] - b[2], a = x ? [b[0], b[3]] : [b[2], b[5]], n = Math.max(2, Math.round((a[1] - a[0]) / 0.62)), faces = t.face ? [t.face] : x ? ['-z', '+z'] : ['-x', '+x'];
    for (let i = 0; i < n; i++) { const u = a[0] + (a[1] - a[0]) * (i + 0.5) / n, p = x ? [u, y1, (b[2] + b[5]) / 2] : [(b[0] + b[3]) / 2, y1, u]; out.push({kind: 'sit', p, looks: faces.map((f) => FRONT[f]), far: 0.78}); }
  }
  if (t.type === 'seats') {
    const [a, c] = along(b, t.face), n = Math.round((c - a) / 0.66);
    for (let i = 0; i < n; i++) out.push({kind: 'sit', p: inside(b, t.face, a + (c - a) * (i + 0.5) / n, y0 + 0.48, 0.33), looks: [FRONT[t.face]], far: 0.82});
  }
  if (t.type === 'stool') {
    // At the counter, or at the desk of the flat.
    const p = [(b[0] + b[3]) / 2, y1, (b[2] + b[5]) / 2], c = list.filter((q) => ['counter', 'table'].includes(q.type)).map((q) => { const v = [0, 2].map((i) => Math.max(q.box[i], Math.min(q.box[i + 3], p[i])) - p[i]); return {v, d: Math.hypot(...v)}; }).sort((m, n) => m.d - n.d)[0];
    out.push({kind: 'sit', p, looks: [[c.v[0] / c.d, 0, c.v[1] / c.d]], far: -0.72});
  }
  if (t.type === 'armchair') out.push({kind: 'sit', p: [(b[0] + b[3]) / 2, y0 + 0.44, (b[2] + b[5]) / 2 - 0.10], looks: [FRONT['-z']], far: 0.85, soft: 0.09});
  if (t.type === 'table' && !home) out.push({kind: 'round', c: [(b[0] + b[3]) / 2, y0 + 0.74, (b[2] + b[5]) / 2]});
  if (t.type === 'bunks') {
    const [a0, c0] = along(b, t.face), n = Math.max(1, Math.round((c0 - a0) / 2.2)), D = t.face[1] === 'x' ? b[3] - b[0] : b[5] - b[2], u = y0 + 0.12, head = t.face[1] === 'x' ? [0, 0, -1] : [-1, 0, 0];
    for (let i = 0; i < n; i++) {
      const a = a0 + (c0 - a0) * i / n + 0.02, c = a0 + (c0 - a0) * (i + 1) / n - 0.02;
      out.push({kind: 'lie', p: inside(b, t.face, (a + c - 0.16) / 2, u + 0.33, D / 2), looks: [head], out: FRONT[t.face], far: D / 2 + 0.55, soft: 0.05,
        blind: [inside(b, t.face, a + 0.6, u + 0.45, 0.04), inside(b, t.face, c - 0.6, u + 0.95, 0.115)]});
    }
  }
  if (t.type === 'bed') out.push({kind: 'lie', p: [b[0] + 1.02, y0 + 0.56, (b[2] + b[5]) / 2], looks: [[-1, 0, 0]], out: [0, 0, 1], far: (b[5] - b[2]) / 2 + 0.42, soft: 0.14});
  return out;
}

// ---------- what is drawn round a list of points ----------

/** Calls fn(A, B, C) with the corners (the place's metres) of every drawn triangle that touches one of the boxes. */
function triangles(group, boxes, fn) {
  group.updateWorldMatrix(true, true);
  const inv = group.matrixWorld.clone().invert(), V3 = group.position.constructor, v = [new V3(), new V3(), new V3()], m = inv.clone(), one = inv.clone();
  // A coarse grid over the plan, so that a triangle asks only the boxes near it.
  // A triangle is asked for by its middle: the furniture's are under two metres long.
  const S = 4, W = 1, cells = new Map(), key = (i, j) => i * 100003 + j;
  for (const b of boxes) for (let i = Math.floor((b.min[0] - W) / S); i <= Math.floor((b.max[0] + W) / S); i++) for (let j = Math.floor((b.min[2] - W) / S); j <= Math.floor((b.max[2] + W) / S); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b); }
  group.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes?.position || /people|crowd/i.test(o.name)) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count, r = o.geometry.drawRange, end = Math.min(n, r.start + r.count);
    if (!pos.array?.length) return;
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      m.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(q, one); m.multiply(one); }
      for (let t = r.start; t + 2 < end; t += 3) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m);
        const [A, B, C] = v, near = cells.get(key(Math.floor((A.x + B.x + C.x) / 3 / S), Math.floor((A.z + B.z + C.z) / 3 / S)));
        if (!near) continue;
        for (const b of near) if (Math.max(A.x, B.x, C.x) > b.min[0] && Math.min(A.x, B.x, C.x) < b.max[0] && Math.max(A.y, B.y, C.y) > b.min[1] && Math.min(A.y, B.y, C.y) < b.max[1] && Math.max(A.z, B.z, C.z) > b.min[2] && Math.min(A.z, B.z, C.z) < b.max[2]) b.hit(A, B, C);
      }
    }
  });
}
const around = (p, r, h) => ({min: [p[0] - r, p[1] - h, p[2] - r], max: [p[0] + r, p[1] + h, p[2] + r]});
/** The height of a triangle over a point of the plan if its upper side is there, or null. */
function over(A, B, C, x, z) {
  const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, wx = C.x - A.x, wy = C.y - A.y, wz = C.z - A.z, ny = uz * wx - ux * wz, l = Math.hypot(uy * wz - uz * wy, ny, ux * wy - uy * wx);
  if (!(ny / l > 0.8)) return null;
  const det = ux * wz - uz * wx, a = ((x - A.x) * wz - (z - A.z) * wx) / det, b = (ux * (z - A.z) - uz * (x - A.x)) / det;
  return a >= -0.01 && b >= -0.01 && a + b <= 1.01 ? A.y + a * uy + b * wy : null;
}

// ---------- does a body fit ----------

const top = (c) => (c.type === 'box' ? c.max[1] : c.y1), foot = (c) => (c.type === 'box' ? c.min[1] : c.y0);
const within = (c, x, z, r) => { if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r; } return x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r; };
function floorAt(f, x, z, y) {
  const ys = (f.colliders(x - 0.4, z - 0.4, x + 0.4, z + 0.4) ?? []).filter((c) => c.type === 'floor' && x > c.min[0] && x < c.max[0] && z > c.min[1] && z < c.max[1]).map((c) => c.y), h = f.ground?.(Math.round(x), Math.round(z));
  if (h != null) ys.push(h);
  const best = Math.max(...ys.filter((v) => v <= y + 0.05));
  return Number.isFinite(best) && y - best < 0.95 ? best : null;
}
/** What stops a body that stands there, or null. */
const stops = (f, x, z, r, a, b) => (f.colliders(x - 1, z - 1, x + 1, z + 1) ?? []).find((c) => c.type !== 'floor' && top(c) > a && foot(c) < b && within(c, x, z, r)) ?? null;

// ---------- the work ----------

const r2 = (v) => Math.round(v * 100) / 100, res = {}, sells = {}, say = [];
/** The people of a place who keep to one point: [x, y, z, do they sit]. They are part of its data, so the free seats are known here. */
const folkOf = (P) => P.decor.filter((d) => d.kind === 'people').flatMap((d) => (d.stand ?? []).map(([x, z, , pose]) => [x, d.y ?? 0, z, pose === 'sit']));
let faults = 0;
for (const [place, file, keys] of LISTS) {
  const P = M.places[place], f = g.frames[place], group = view.built[place]?.group, list = keys.flatMap((k) => model(file)[k] ?? []);
  const solids = P.solids.filter((s) => s.kind === 'thing'), at = placesOf(solids, list), had = (res[place] ??= []).length;
  if (!at.length) { faults++; say.push(`${place}: the list of ${file}.json is not in the place: gen-places.mjs is due, or its order has changed`); continue; }
  const raw = at.flatMap((T) => list.flatMap((t) => seatsOf(t, list, file === 'home').map((s) => ({...s, T, type: t.type}))));
  // First pass: the stools of the round tables, the blinds of the capsules, the drawn height of every seat.
  const boxes = [];
  for (const s of raw) {
    if (s.kind === 'round') { s.at = s.T.at(s.c); s.pts = []; boxes.push({...around(s.at, 0.95, 0.012), hit: (A, B, C) => { if (Math.max(A.y, B.y, C.y) - Math.min(A.y, B.y, C.y) < 0.004) for (const q of [A, B, C]) s.pts.push([q.x, q.z]); }}); continue; }
    s.at = s.T.at(s.p); s.y = -1e9;
    boxes.push({...around(s.at, 0.02, s.soft ?? 0.035), hit: (A, B, C) => { const y = over(A, B, C, s.at[0], s.at[2]); if (y != null && Math.abs(y - s.at[1]) <= (s.soft ?? 0.035) + 0.002) s.y = Math.max(s.y, y); }});
    if (s.blind) { const a = s.T.at(s.blind[0]), b = s.T.at(s.blind[1]); boxes.push({min: a.map((v, i) => Math.min(v, b[i])), max: a.map((v, i) => Math.max(v, b[i])), hit: () => { s.shut = true; }}); }
  }
  triangles(group, boxes, null);
  const all = [];
  for (const s of raw) {
    if (s.kind !== 'round') { all.push(s); continue; }
    // Three discs of 0.185 m at 0.64 m round the leg: the middle of each.
    const rest = s.pts.filter(([x, z]) => { const d = Math.hypot(x - s.at[0], z - s.at[2]); return d > 0.42 && d < 0.86; }), got = [];
    while (rest.length) {
      const [x, z] = rest[0], own = rest.filter((q) => Math.hypot(q[0] - x, q[1] - z) < 0.40);
      for (const q of own) rest.splice(rest.indexOf(q), 1);
      const lo = [0, 1].map((i) => Math.min(...own.map((q) => q[i]))), hi = [0, 1].map((i) => Math.max(...own.map((q) => q[i])));
      if (Math.abs(hi[0] - lo[0] - 0.37) < 0.03 && Math.abs(hi[1] - lo[1] - 0.37) < 0.03) got.push([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]);
    }
    if (got.length !== 3) { faults++; say.push(`${place}: ${got.length} stools of 3 at the table ${s.at.map(r2).join(' ')} (${file}.json)`); }
    for (const [x, z] of got) { const v = [s.at[0] - x, 0, s.at[2] - z], l = Math.hypot(v[0], v[2]); all.push({kind: 'sit', type: 'round stool', at: [x, s.at[1], z], y: s.at[1], world: [v[0] / l, 0, v[2] / l], far: -0.72}); }
  }
  // Second pass: can a body be there.
  let shut = 0, close = 0, taken = 0;
  const folk = folkOf(P);
  for (const s of all) {
    if (s.shut) { shut++; continue; }
    if (folk.some(([x, y, z, sits]) => sits && Math.abs(s.at[1] - y) < 1.2 && Math.hypot(x - s.at[0], z - s.at[2]) < (s.kind === 'lie' ? 0.9 : 0.46))) { taken++; continue; }
    const p = [s.at[0], s.y, s.at[2]], name = `${s.type} at ${s.at.map(r2).join(' ')} (${file}.json)`;
    if (s.y < -1e8) { faults++; say.push(`${place}: ${name}: no seat is drawn there`); continue; }
    const looks = s.world ? [s.world] : s.looks.map((v) => s.T.dir(v)), why = new Set();
    let best = null;
    for (const v of looks) {
      const o = s.out ? s.T.dir(s.out) : v;
      // Before the seat or behind it, a little aside if a leg of something stands there.
      for (const e of [0, -0.14, 0.15, 0.35, 0.55]) for (const d of [0, 0.12, 0.25, 0.4, 0.7]) for (const side of d ? [1, -1] : [0]) {
        if (best) continue;
        const k = s.far + Math.sign(s.far) * e, x = p[0] + o[0] * k + o[2] * d * side, z = p[2] + o[2] * k - o[0] * d * side, h = floorAt(f, x, z, p[1] - 0.2);
        if (h == null) { why.add('no floor'); continue; }
        const c = stops(f, x, z, BODY.r, h + 0.37, h + BODY.h - 0.02) ?? (s.kind === 'sit' ? stops(f, p[0], p[2], 0.18, p[1] + 0.52, p[1] + 0.95) : null);
        if (c) { why.add(c.id ?? '?'); continue; }
        if (folk.some(([fx, y, fz]) => Math.abs(h - y) < 0.6 && Math.hypot(fx - x, fz - z) < 0.5)) { why.add('somebody'); continue; }
        best = {v, x, z};
      }
    }
    if (!best) { close++; if (has('--all')) say.push(`${place}: ${name}: no room for a body (${[...why].join(', ')})`); continue; }
    res[place].push([s.kind, r2(p[0]), r2(p[1]), r2(p[2]), yawOf(best.v), r2(best.x), r2(best.z)]);
  }
  // The vending machines (dress.py, t_vending): the screen lies 45 mm behind the front, beside the shelves.
  const m0 = (sells[place] ??= []).length;
  const mach = at.flatMap((T) => list.filter((t) => t.type === 'vending').map((t) => {
    const b = t.box, [a, c] = along(b, t.face), W = c - a, q = a + W * 0.68, side = t.face === '-z' || t.face === '+x' ? 1 : -1;
    const v = T.dir(FRONT[t.face]), p = T.at(inside(b, t.face, (a + c) / 2, b[1], 0));
    const A = T.at(inside(b, t.face, q + 0.08, b[1] + 1.3, 0.045)), C = T.at(inside(b, t.face, c - 0.1, b[1] + 1.5, 0.045));
    return {p, v, W, side, A, C, drawn: false};
  }));
  const flat = 0.004, lies = (m, q) => Math.abs((q.x - m.A[0]) * m.v[0] + (q.z - m.A[2]) * m.v[2]) < flat && [0, 1, 2].every((i) => [q.x, q.y, q.z][i] > Math.min(m.A[i], m.C[i]) - flat && [q.x, q.y, q.z][i] < Math.max(m.A[i], m.C[i]) + flat);
  triangles(group, mach.map((m) => ({min: m.A.map((x, i) => Math.min(x, m.C[i]) - 0.01), max: m.A.map((x, i) => Math.max(x, m.C[i]) + 0.01), hit: (A, B, C) => { if (lies(m, A) && lies(m, B) && lies(m, C)) m.drawn = true; }})), null);
  for (const m of mach) {
    const name = `vending at ${m.p.map(r2).join(' ')} (${file}.json)`;
    if (!m.drawn) { faults++; say.push(`${place}: ${name}: its screen is not drawn there`); continue; }
    let feet = null; const why = new Set();
    for (const d of [0, 0.2, -0.2, 0.4, -0.4]) for (const k of [0.78, 0.66, 0.95]) {
      if (feet) continue;
      const x = m.p[0] + m.v[0] * k + m.v[2] * d, z = m.p[2] + m.v[2] * k - m.v[0] * d, h = floorAt(f, x, z, m.p[1] + 0.3);
      if (h == null || Math.abs(h - m.p[1]) > 0.2) { why.add('no floor'); continue; }
      const c = stops(f, x, z, BODY.r, h + 0.37, h + BODY.h - 0.02);
      if (c) { why.add(c.id ?? '?'); continue; }
      if (folk.some(([fx, y, fz]) => Math.abs(h - y) < 0.6 && Math.hypot(fx - x, fz - z) < 0.5)) { why.add('somebody'); continue; }
      feet = [x, z];
    }
    if (!feet) { say.push(`${place}: ${name}: nobody can stand before it (${[...why].join(', ')})`); continue; }
    sells[place].push([...m.p.map(r2), yawOf(m.v), r2(m.W), m.side, r2(feet[0]), r2(feet[1])]);
  }
  const now = res[place].slice(had), sit = now.filter((s) => s[0] === 'sit').length;
  console.log(`${place} · ${file}.json ×${at.length}: ${sit} seats, ${now.length - sit} beds${taken ? `, ${taken} are taken` : ''}${shut ? `, ${shut} capsules are shut` : ''}${close ? `, ${close} have no room for a body` : ''}${mach.length ? `, ${sells[place].length - m0} of ${mach.length} vending machines` : ''}`);
}
for (const s of say) console.log('  ' + s);
if (page.errors.length) console.log('errors on the page:', page.errors.slice(0, 3));
const textOf = (o) => `{\n${Object.entries(o).filter(([, l]) => l.length).map(([k, l]) => ` "${k}": [\n${l.map((s) => `  ${JSON.stringify(s)}`).join(',\n')}\n ]`).join(',\n')}\n}\n`;
for (const [path, name, o, what] of [[OUT, 'src/region/seats.json', res, 'places to sit and lie'], [OUT2, 'mvp-machines.json', sells, 'vending machines']]) {
  const text = textOf(o);
  if (has('--check')) {
    let was = ''; try { was = readFileSync(path, 'utf8').replace(/\r\n/g, '\n'); } catch { /* none yet */ }
    if (was !== text) { faults++; console.log(`${name} is out of date: run node apps/mvp/tools/gen-furniture.mjs BUILD_DIR`); } else console.log(`${name} is up to date`);
  } else { writeFileSync(path, text); console.log(`${name}: ${Object.values(o).flat().length} ${what}`); }
}
process.exit(faults ? 1 : 0);
