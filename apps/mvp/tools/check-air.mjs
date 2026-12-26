// Does the air stay where it is? A flood from the outside of every place of the
// district (and of the moon town and the outpost) through its real walls: door
// leaves, chambers and air curtains stop it. What it reaches of a room with air
// is a hole. Then every leaf between air and no air must have a second one: a
// chamber (`pair`, data/mvp-locks.json).
//
//   node tools/check-air.mjs [--place=hub] [--list]     (run in apps/mvp)
//
// Exit 1 with the list of holes and of single doors; `--list` prints them all.
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), data = resolve(here, '../../../crates/cascade-core/data');
const read = (f) => JSON.parse(readFileSync(resolve(data, f), 'utf8'));
const arg = (n, d = null) => { const a = process.argv.find((x) => x === `--${n}` || x.startsWith(`--${n}=`)); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : d; };

const listOf = (D) => (Array.isArray(D.places) ? D.places.map((p) => [p.id, p]) : Object.entries(D.places ?? D).filter(([, p]) => p && typeof p === 'object'));
const TOWN = listOf(read('mvp-places.json')), REGION = listOf(read('mvp-region-places.json')).filter(([id]) => !TOWN.some(([k]) => k === id));
/** It hangs in the closed shaft of the moon town: the shaft's air is round it. */
const INSIDE = new Set(['hostel']);
let LOCKS = {at: {}, curtains: []};
try { LOCKS = read('mvp-locks.json'); } catch { /* not there yet */ }

/** The rooms with air of a place, as the core knows them (region/person.rs, `air_at`). */
const AIR = {
  settlement: [{id: 'the shaft', min: [-126, -40, 134.5], max: [102, 48, 362.5]}, {id: 'the halls', min: [-90, -0.5, 350], max: [90, 14, 442]}],
  outpost: [{id: 'the command room', min: [-8, 0, -23], max: [8, 3.6, -9]}],
};
/** Where the flood looks, for the places whose world is larger than their rooms. */
const LOOK = {settlement: [[-95, -1, 345], [95, 17, 452]], outpost: [[-14, -0.5, -27], [14, 7, 0]]};

const STEP = 0.25, EPS = 1e-4;

function flood(id, P) {
  const air = AIR[id] ?? (P.zones ?? []).filter((z) => z.kind === 'air');
  if (!air.length) return {air, holes: []};
  const lo = LOOK[id]?.[0] ?? [0, 1, 2].map((i) => Math.min(...air.map((z) => z.min[i])) - 6), hi = LOOK[id]?.[1] ?? [0, 1, 2].map((i) => Math.max(...air.map((z) => z.max[i])) + 6);
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / STEP)), [nx, ny, nz] = n, at = (x, y, z) => x + nx * (y + ny * z);
  const cell = new Uint8Array(nx * ny * nz); // 0 free, 1 wall, 2 reached
  const fill = (min, max, v) => {
    // A thin wall fills every cell that it touches: nothing thinner than a cell leaks.
    const a = [0, 1, 2].map((i) => Math.max(0, Math.floor((min[i] - lo[i]) / STEP + EPS))), b = [0, 1, 2].map((i) => Math.min(n[i], Math.ceil((max[i] - lo[i]) / STEP - EPS)));
    for (let z = a[2]; z < b[2]; z++) for (let y = a[1]; y < b[1]; y++) for (let x = a[0]; x < b[0]; x++) cell[at(x, y, z)] = v;
  };
  // Under the ground there is rock, but for what was dug: rooms, doorways, open pits.
  if (P.region && lo[1] < -0.5) {
    fill(lo, [hi[0], 0, hi[2]], 1);
    const dug = [...(P.rooms ?? []), ...(P.zones ?? []).filter((z) => z.min && z.max), ...(P.decor ?? []).flatMap((b) => b.opens ?? []), ...(P.cuts ?? []).map((c) => ({min: [c[0], lo[1], c[1]], max: [c[2], 0, c[3]]}))];
    for (const q of dug) if (q.min && q.min[1] < 0) fill([0, 1, 2].map((i) => q.min[i] + 0.01), [q.max[0] - 0.01, Math.min(0, q.max[1]), q.max[2] - 0.01], 0);
  }
  for (const s of P.solids ?? []) if (!s.ghost && s.shape !== 'sphere') fill(s.min, s.max, 1);
  for (const f of P.floors ?? []) if (f.y > lo[1]) fill([f.min[0], f.y - 0.2, f.min[1]], [f.max[0], f.y, f.max[1]], 1);
  // The port of the moon town is dug into the slope: over its halls there is rock (`embedded`).
  for (const h of (P.hangars ?? []).filter((q) => q.embedded)) { const [x, y, z] = h.center, [w, l, H] = h.size; fill([x - w / 2, y + H - 2.4, z - l / 2], [x + w / 2, y + H, z + l / 2], 1); }
  // The arches of the greenhouses: a shell of an ellipse and its two ends.
  for (const v of (P.decor ?? []).filter((d) => d.kind === 'vault')) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = lo[0] + (i + 0.5) * STEP - v.x, y = lo[1] + (j + 0.5) * STEP - v.sill, z = lo[2] + (k + 0.5) * STEP;
    if (y < 0 || z < v.z[0] - 0.4 || z > v.z[1] + 0.4 || Math.abs(x) > v.hw + 0.4) continue;
    const r = Math.hypot(x / v.hw, y / (v.h - v.sill)), end = z < v.z[0] + 0.3 || z > v.z[1] - 0.3;
    if ((r > 0.94 && r < 1.09) || (end && r <= 1 && y + v.sill > 2.6)) cell[at(i, j, k)] = 1;
  }
  for (const s of P.spots ?? []) if (s.kind === 'door' && s.min) fill(s.min, s.max, 1);
  const thick = (c) => [c.min.map((x, i) => (i === c.n ? x - 0.06 : x)), c.max.map((x, i) => (i === c.n ? x + 0.06 : x))];
  for (const c of LOCKS.curtains ?? []) if (c.place === id) fill(...thick(c), 1);
  for (const c of LOCKS.at?.[id] ?? []) for (const d of [...c.doors, ...(c.walls ?? [])]) fill(d.min, d.max, 1);
  // From every free cell of the box's sides and top.
  let stack = new Int32Array(1 << 20), top = 0;
  const keep = (i) => { if (top === stack.length) { const s = new Int32Array(top * 2); s.set(stack); stack = s; } stack[top++] = i; };
  const push = (x, y, z) => { const i = at(x, y, z); if (cell[i] === 0) { cell[i] = 2; keep(i); } };
  // Of a place cut out of a larger one only the south side is the open ground.
  if (LOOK[id]) for (let x = 0; x < nx; x++) for (let y = Math.ceil(-lo[1] / STEP); y < ny; y++) push(x, y, nz - 1);
  else {
    for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) push(x, ny - 1, z);
    for (let y = Math.max(0, Math.ceil(-lo[1] / STEP)); y < ny; y++) { for (let x = 0; x < nx; x++) { push(x, y, 0); push(x, y, nz - 1); } for (let z = 0; z < nz; z++) { push(0, y, z); push(nx - 1, y, z); } }
  }
  const nxy = nx * ny;
  while (top) {
    const i = stack[--top], z = Math.floor(i / nxy), r = i - z * nxy, y = Math.floor(r / nx), x = r - y * nx;
    if (x > 0 && cell[i - 1] === 0) { cell[i - 1] = 2; keep(i - 1); }
    if (x < nx - 1 && cell[i + 1] === 0) { cell[i + 1] = 2; keep(i + 1); }
    if (y > 0 && cell[i - nx] === 0) { cell[i - nx] = 2; keep(i - nx); }
    if (y < ny - 1 && cell[i + nx] === 0) { cell[i + nx] = 2; keep(i + nx); }
    if (z > 0 && cell[i - nxy] === 0) { cell[i - nxy] = 2; keep(i - nxy); }
    if (z < nz - 1 && cell[i + nxy] === 0) { cell[i + nxy] = 2; keep(i + nxy); }
  }
  // A room is open when the flood stands well inside of it.
  const holes = [], p = (i) => { const z = Math.floor(i / nxy), r = i - z * nxy, y = Math.floor(r / nx); return [r - y * nx, y, z].map((v, k) => +(lo[k] + (v + 0.5) * STEP).toFixed(2)); };
  const inAir = (q, e) => air.some((z) => [0, 1, 2].every((i) => q[i] > z.min[i] + e && q[i] < z.max[i] - e));
  // The box of a greenhouse is larger than its arch: the corners over the shoulders are outside.
  const over = (q) => (P.decor ?? []).some((v) => v.kind === 'vault' && Math.abs(q[0] - v.x) < v.hw + 1.5 && q[2] > v.z[0] - 1 && q[2] < v.z[1] + 1 && q[1] > v.sill && Math.hypot((q[0] - v.x) / v.hw, (q[1] - v.sill) / (v.h - v.sill)) > 0.93);
  for (const z of air) {
    const a = [0, 1, 2].map((i) => Math.max(0, Math.floor((z.min[i] - lo[i]) / STEP))), b = [0, 1, 2].map((i) => Math.min(n[i], Math.ceil((z.max[i] - lo[i]) / STEP)));
    let count = 0, all = 0;
    const doors = new Map(), deep = (v, i) => { const x = lo[i] + (v + 0.5) * STEP; return x > z.min[i] + 0.6 && x < z.max[i] - 0.6; };
    for (let k = a[2]; k < b[2]; k++) for (let j = a[1]; j < b[1]; j++) for (let i = a[0]; i < b[0]; i++) {
      const c = at(i, j, k), hit = cell[c] === 2;
      if (deep(i, 0) && deep(j, 1) && deep(k, 2)) { all++; if (hit && !over(p(c))) count++; }
      // Where it came in: a reached cell of the room beside a reached one of no room.
      if (hit && (i === a[0] || j === a[1] || k === a[2] || i === b[0] - 1 || j === b[1] - 1 || k === b[2] - 1)) {
        const q = p(c), out = [c - 1, c + 1, c - nx, c + nx, c - nxy, c + nxy].some((d) => d >= 0 && d < cell.length && cell[d] === 2 && !inAir(p(d), 0));
        if (out && !over(q)) { const key = q.map((v) => Math.round(v / 4) * 4).join(', '); doors.set(key, (doors.get(key) ?? 0) + 1); }
      }
    }
    if (count) holes.push({id: z.id, share: count / all, at: [...doors].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([key, c]) => `[${key}] ${(c * STEP * STEP).toFixed(1)} m²`)});
  }
  return {air, holes};
}

/** Doors with air on one side only, that are not one leaf of a chamber. */
function singles(id, P, air) {
  const inAir = (q) => air.some((z) => [0, 1, 2].every((i) => q[i] > z.min[i] - 0.05 && q[i] < z.max[i] + 0.05)), out = [];
  for (const s of P.spots ?? []) {
    if (s.kind !== 'door' || !s.min) continue;
    const ax = s.axis === 'x' ? 0 : 2, nx = ax === 0 ? 2 : 0, c = [0, 1, 2].map((i) => (s.min[i] + s.max[i]) / 2), a = c.slice(), b = c.slice();
    a[1] = b[1] = s.min[1] + 1;
    // A wall may be thick, a shaft behind the door narrow: three steps to each side.
    const see = (q, sg) => [0.7, 1.1, 1.6].some((d) => { q[nx] = c[nx] + sg * d; return inAir(q); }), l = see(a, -1), r = see(b, 1);
    if (l !== r) out.push({id: s.id, pair: s.pair ?? null, lock: s.lock ?? null, air: l ? a : b, open: l ? b : a});
  }
  return out;
}

let bad = 0;
for (const [id, P] of [...REGION, ...TOWN.filter(([k]) => AIR[k])]) {
  if (arg('place') && arg('place') !== id) continue;
  if (INSIDE.has(id)) { console.log(`ok   ${id}: stands in air`); continue; }
  const t = performance.now(), {air, holes} = flood(id, P), alone = singles(id, P, air);
  // A second leaf, or a curtain of air before the only one.
  const veiled = new Set((LOCKS.curtains ?? []).filter((c) => c.place === id && c.door).map((c) => c.door)), single = alone.filter((d) => !d.pair && !veiled.has(d.id));
  bad += holes.length + single.length;
  console.log(`${holes.length + single.length ? 'HOLE' : 'ok  '} ${id}: ${air.length} rooms with air, ${alone.length} doors to the vacuum, ${single.length} of them alone${arg('list') ? ` (${Math.round(performance.now() - t)} ms)` : ''}`);
  for (const h of holes) console.log(`     the air of ${h.id} goes out near ${h.at.join(' · ')} (${Math.round(h.share * 100)} % of it is reached)`);
  for (const d of arg('list') ? alone : single) console.log(`     door ${d.id}${d.pair ? ` pair ${d.pair}` : veiled.has(d.id) ? ' with a curtain' : ' ALONE'}${d.lock ? ` lock ${d.lock}` : ''}: air at [${d.air.map((v) => +v.toFixed(1)).join(', ')}]`);
}
process.exit(bad ? 1 : 0);
