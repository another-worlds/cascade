// What one can walk through and should not: every drawn body of the district's
// places that is bigger than half a metre, between the knee and the eyes, must
// stop the player. The built page runs in Node (node-page.mjs); the triangles
// of each place are laid into a grid of 10 cm at their height over the floor,
// and whatever is in no collider, where a body can come, is joined into
// clusters and reported.
//
// Usage: node tools/check-bodies.mjs BUILD_DIR [--only=outpost,hub] [--size=0.5] [--max=40] [--write]
//   --write adds boxes for what it finds to tools/region/bodies.json: the
//   generator (tools/region/bodies.mjs) makes hidden solids of them and proves
//   that everything can still be walked to. Then gen-region, a build of the
//   core, and this check again: it must find nothing.
// Exit code 1: something is left.
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

globalThis.keepPageCopies = true; // the numbers of the geometry are read here (src/region/slim.mjs)
const {openNodePage} = await import('./node-page.mjs');
const {PATTERN} = await import('../src/region/looks/build.mjs');

const args = process.argv.slice(2), build = args.find((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
if (!build) { console.error('usage: node tools/check-bodies.mjs BUILD_DIR [--only=…] [--write]'); process.exit(2); }
const FILE = join(dirname(fileURLToPath(import.meta.url)), 'region/bodies.json');
const PLACES = ['settlement', 'hub', 'icework', 'smelter', 'works', 'farm', 'outpost', 'camp', 'garrison', 'prison', 'raiders', 'hostel', 'garage', 'relay', 'stash'];
const only = typeof opt.only === 'string' ? opt.only.split(',') : PLACES;
/** A cell, the heights over the floor that matter, the least size, how far beside a collider still counts as in it, half a body, how far out one looks. */
const C = 0.1, LOW = 0.5, HIGH = 1.62, SIZE = Number(opt.size ?? 0.5), NEAR = 0.13, BODY = 0.3, FAR = 118;

/** What may be passed through, and why: [place or null, the mesh's name, the reason, [x, z, radius] if only there]. */
const MAY = [
  [null, /leaves|grass|plants|green/i, 'leaves give way'],
  [null, /^people:|suits?$|^suit|:suit:/i, 'people: src/region/folk.mjs stops the body'],
  [null, /^(sorter-body|sorter-|load_|pump-lever|drill-)|:load_|rig_drum/i, 'it moves: a part of a machine that works'],
  [null, /^daily:/i, 'leaves of doors, drawers and lids that swing'],
  [null, /beam|glow|light|dust|haze|steam|spark|flame|smoke|shadow|decal|laser|ray/i, 'light and air'],
  [null, /curtain|strip/i, 'a curtain of strips'],
  [null, /^(ground|terrain|roads?|track|trail|paint)/i, 'the ground itself'],
  ['relay', /./, 'the thin braces of the mast on the side of the box: one ducks under them', [0, 2.55, 2.1]],
  ['prison', /^prison:in:solid/, 'the rock over the service stairs: one climbs under it, a box here shuts the way out', [26, 19.2, 1.7]],
];

const page = await openNodePage(resolve(build), '?debug&fixed=1');
const M = globalThis.__mvp, R = M.region, view = M.view, g = M.game.g;
const top = (c) => (c.type === 'box' ? c.max[1] : c.y1), foot = (c) => (c.type === 'box' ? c.min[1] : c.y0);
const inside = (c, x, z, r) => { if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r; } return x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r; };
const N = Math.ceil(FAR * 2 / C) + 2, grid = new Int32Array(N * N);
const book = opt.write && existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

let bad = 0;
for (const place of only) {
  const f = g.frames[place], built = view.built[place], P = R.places[place], t0 = performance.now();
  if (!f || !built) { console.log(`${place}: not built`); continue; }
  // ----- the colliders and the ground of a metre, the cells of ten centimetres, each asked for once
  const metres = new Map(), posts = new Map();
  const heightAt = (x, z) => {
    if (!f.ground) return null;
    const post = (i, j) => { const k = i * 65536 + j; let v = posts.get(k); if (v === undefined) posts.set(k, v = f.ground(i, j) ?? -99); return v; };
    const i = Math.floor(x), j = Math.floor(z), u = x - i, w = z - j;
    return (post(i, j) * (1 - u) + post(i + 1, j) * u) * (1 - w) + (post(i, j + 1) * (1 - u) + post(i + 1, j + 1) * u) * w;
  };
  const metre = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), k = i * 65536 + j;
    let m = metres.get(k);
    if (m) return m;
    const all = (f.colliders(i - 0.6, j - 0.6, i + 1.6, j + 1.6) ?? []).slice(), ys = [heightAt(i + 0.5, j + 0.5), ...all.filter((c) => c.type === 'floor').map((c) => c.y)].filter((y) => y !== null && y > -90);
    m = {floors: all.filter((c) => c.type === 'floor'), solid: all.filter((c) => c.type !== 'floor'), lo: Math.min(...ys) - 0.4, hi: Math.max(...ys) + 0.8};
    metres.set(k, m);
    return m;
  };
  /** The floors one would stand on over a point: slabs, the ground, low steps on them; lowest first. */
  const floorsAt = (x, z) => {
    const m = metre(x, z), h = heightAt(x, z), out = h === null || h < -90 ? [] : [h];
    for (const c of m.floors) if (x >= c.min[0] && x <= c.max[0] && z >= c.min[1] && z <= c.max[1]) out.push(c.y);
    out.sort((a, b) => a - b);
    for (let i = 0; i < out.length; i++) for (const c of m.solid) if (c.type === 'box' && inside(c, x, z, 0) && top(c) > out[i] && top(c) - out[i] < 0.37) out[i] = top(c);
    return out;
  };
  const under = (floors, y) => { let b = null; for (const h of floors) if (h <= y) b = h; return b; };
  const fits = (x, z, y) => !metre(x, z).solid.some((c) => top(c) > y + 0.37 && foot(c) < y + 1.76 && inside(c, x, z, BODY - 0.02));
  const stands = new Map(), comes = (x, z, y) => {
    for (let a = 0; a < 8; a++) for (const r of [0, 0.22]) {
      if (!r && a) continue;
      const u = Math.round((x + Math.cos(a * Math.PI / 4) * r) / C), v = Math.round((z + Math.sin(a * Math.PI / 4) * r) / C), k = `${u}:${v}:${Math.round(y * 10)}`;
      if (!stands.has(k)) { const h = under(floorsAt(u * C, v * C), y + 0.2); stands.set(k, h != null && Math.abs(h - y) < 0.4 && fits(u * C, v * C, h)); }
      if (stands.get(k)) return true;
    }
    return false;
  };
  // A cable hangs loose: it gives way.
  const loose = [...(P?.decor ?? []).filter((d) => d.kind === 'cable' && d.from), ...MAY.filter((m) => m[0] === place && m[3]).map((m) => ({at: m[3]}))], soft = (x, z) => loose.some(({at}) => at && Math.hypot(x - at[0], z - at[1]) < at[2]) || loose.some(({from: a, to: b}) => { if (!a) return false; const dx = b[0] - a[0], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) < 0.35; });
  grid.fill(0);
  const cells = [null], open = new Map(), key = (i, j, b) => `${i}:${j}:${Math.round(b)}`;
  const seen = (x, y, z, name) => {
    const i = Math.round(x / C), j = Math.round(z / C), at = (i + (N >> 1)) * N + j + (N >> 1);
    let n = grid[at];
    if (n === 0) {
      const m = metre(x, z);
      if (y < m.lo + LOW || y > m.hi + HIGH) return;
      n = cells.length; grid[at] = n;
      cells.push({x: i * C, z: j * C, i, j, floors: floorsAt(i * C, j * C), solid: m.solid.filter((c) => inside(c, i * C, j * C, NEAR)), bits: [0, 0, 0, 0, 0, 0, 0, 0]});
    }
    const c = cells[n], h = Math.floor(y / C) + 160;
    if (h < 0 || h > 255 || c.bits[h >> 5] & (1 << (h & 31))) return;
    c.bits[h >> 5] |= 1 << (h & 31);
    const b = under(c.floors, y);
    if (b === null || y - b < LOW || y - b > HIGH) return;
    if (c.solid.some((s) => top(s) > b + 0.37 && top(s) > y - 0.25 && foot(s) < y + 0.25) || (loose.length && soft(x, z))) return;
    const k = key(i, j, b), was = open.get(k);
    if (was) { was.y0 = Math.min(was.y0, y - b); was.y1 = Math.max(was.y1, y - b); was.names.add(name); } else open.set(k, {i, j, b, y0: y - b, y1: y - b, names: new Set([name])});
  };
  built.group.updateWorldMatrix(true, true);
  const inv = built.group.matrixWorld.clone().invert(), V = built.group.position.constructor, v = [new V(), new V(), new V()], m = inv.clone(), one = inv.clone();
  built.group.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes?.position) return;
    for (let q = o; q && q !== built.group; q = q.parent) if (!q.visible) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every((a) => a.transparent && (a.opacity ?? 1) < 0.5 || a.isShaderMaterial || a.depthWrite === false)) return;
    let name = o.name; for (let q = o.parent; !name && q && q !== built.group; q = q.parent) name = q.name;
    name ||= '?';
    if (MAY.some(([p, re, , at]) => (!p || p === place) && !at && re.test(name))) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count, d = o.geometry.drawRange, end = Math.min(n, d.start + d.count);
    const par = o.geometry.attributes.aPar; // the leaves of a pot plant give way, its pot is a body in bodies.json
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      m.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(q, one); m.multiply(one); }
      for (let t = d.start; t + 2 < end; t += 3) {
        if (par && Math.round(par.getZ(idx ? idx.getX(t) : t) * 255) === PATTERN.leaf) continue;
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m);
        const [A, B, D] = v;
        if (Math.abs(A.x) > FAR - 1 || Math.abs(A.z) > FAR - 1 || Math.abs(B.x) > FAR - 1 || Math.abs(B.z) > FAR - 1 || Math.abs(D.x) > FAR - 1 || Math.abs(D.z) > FAR - 1) continue;
        // A small face low on its own floor or over the heads says nothing.
        const y0 = Math.min(A.y, B.y, D.y), y1 = Math.max(A.y, B.y, D.y), mid = metre((A.x + B.x + D.x) / 3, (A.z + B.z + D.z) / 3), L = Math.max(A.distanceTo(B), B.distanceTo(D), D.distanceTo(A));
        if (L < 0.8 && (y1 < mid.lo + LOW - 0.2 || y0 > mid.hi + HIGH + 0.2)) continue;
        const s = Math.min(1200, Math.max(1, Math.ceil(L / 0.09)));
        for (let a = 0; a <= s; a++) for (let c = 0; c <= s - a; c++) {
          const p = a / s, r = c / s, w = 1 - p - r;
          seen(A.x * w + B.x * p + D.x * r, A.y * w + B.y * p + D.y * r, A.z * w + B.z * p + D.z * r, name);
        }
      }
    }
  });
  // ----- cells joined into bodies
  const done = new Set(), out = [];
  for (const [k0, c0] of open) {
    if (done.has(k0)) continue;
    const q = [c0], all = []; done.add(k0);
    while (q.length) { const c = q.pop(); all.push(c); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = key(c.i + a, c.j + b, c.b); if (!done.has(k) && open.has(k)) { done.add(k); q.push(open.get(k)); } } }
    const x0 = Math.min(...all.map((c) => c.i)) * C, x1 = Math.max(...all.map((c) => c.i)) * C, z0 = Math.min(...all.map((c) => c.j)) * C, z1 = Math.max(...all.map((c) => c.j)) * C, y0 = Math.min(...all.map((c) => c.y0)), y1 = Math.max(...all.map((c) => c.y1));
    const size = [x1 - x0 + C, y1 - y0, z1 - z0 + C];
    if (size.filter((s) => s >= SIZE).length < 2 && Math.max(size[0], size[2]) < SIZE) continue;
    // A relief on a wall: the eyes never come so close.
    if (Math.min(size[0], size[2]) < 0.16 || all.length < 10) continue;
    if (!all.some((c) => comes(c.i * C, c.j * C, c.b))) continue;
    out.push({at: [(x0 + x1) / 2, c0.b, (z0 + z1) / 2].map((u) => +u.toFixed(2)), size: size.map((s) => +s.toFixed(2)), over: +y0.toFixed(2), names: [...new Set(all.flatMap((c) => [...c.names]))].slice(0, 5), n: all.length, all});
  }
  // People that stand there are bodies too. The guards of the prison bring
  // their own boxes, but only on the floor where the player is.
  const folk = (P?.spots ?? []).filter((s) => (s.kind === 'npc' || (s.kind === 'guard' && place !== 'prison')) && !s.unseen && s.pose !== 'sit' && s.pose !== 'walk' && !(f.colliders(s.pos[0] - 0.1, s.pos[2] - 0.1, s.pos[0] + 0.1, s.pos[2] + 0.1) ?? []).some((c) => c.type !== 'floor' && inside(c, s.pos[0], s.pos[2], 0.05) && top(c) > s.pos[1] + 0.5 && foot(c) < s.pos[1] + 1.2));
  out.sort((a, b) => b.n - a.n);
  bad += out.length + folk.length;
  console.log(`${place}: ${out.length ? `${out.length} bodies without a collider` : 'ok'}${folk.length ? `, ${folk.length} people one walks through: ${folk.map((s) => s.id).slice(0, 12).join(', ')}` : ''} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  for (const o of out.slice(0, Number(opt.max ?? 40))) console.log(`  at ${o.at.join(' ')}  ${o.size.join(' × ')} m, from ${o.over} m  ${o.names.join(', ')}`);
  if (opt.write && out.length) (book[place] ??= []).push(...out.flatMap((o) => boxesOf(o)));
}

/** The boxes that fill a body: its cells with the hollows closed, cut into rectangles, the small ones joined. [x0, y0, z0, x1, y1, z1, mesh] */
function boxesOf({all, names}) {
  const i0 = Math.min(...all.map((c) => c.i)) - 2, i1 = Math.max(...all.map((c) => c.i)) + 2, j0 = Math.min(...all.map((c) => c.j)) - 2, j1 = Math.max(...all.map((c) => c.j)) + 2, W = i1 - i0 + 1, H = j1 - j0 + 1;
  const a = new Uint8Array(W * H), id = (i, j) => (i - i0) * H + j - j0;
  for (const c of all) a[id(c.i, c.j)] = 1;
  // What cannot be reached from outside is inside.
  const q = [[i0, j0]], out = new Uint8Array(W * H); out[0] = 1;
  while (q.length) { const [i, j] = q.pop(); for (const [u, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + u, y = j + w; if (x < i0 || x > i1 || y < j0 || y > j1 || out[id(x, y)] || a[id(x, y)]) continue; out[id(x, y)] = 1; q.push([x, y]); } }
  for (let k = 0; k < a.length; k++) if (!out[k]) a[k] = 1;
  let rects = [];
  const left = a.slice();
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    if (!left[id(i, j)]) continue;
    let e = j; while (e + 1 <= j1 && left[id(i, e + 1)]) e++;
    let r = i; grow: while (r + 1 <= i1) { for (let k = j; k <= e; k++) if (!left[id(r + 1, k)]) break grow; r++; }
    for (let x = i; x <= r; x++) for (let k = j; k <= e; k++) left[id(x, k)] = 0;
    rects.push([i, j, r, e]);
  }
  // Two are one if little that is empty comes in with them.
  const sum = new Int32Array((W + 1) * (H + 1)), at = (i, j) => sum[(i - i0) * (H + 1) + j - j0];
  for (let i = 1; i <= W; i++) for (let j = 1; j <= H; j++) sum[i * (H + 1) + j] = a[(i - 1) * H + j - 1] + sum[(i - 1) * (H + 1) + j] + sum[i * (H + 1) + j - 1] - sum[(i - 1) * (H + 1) + j - 1];
  const area = (b) => (b[2] - b[0] + 1) * (b[3] - b[1] + 1), full = (b) => at(b[2] + 1, b[3] + 1) - at(b[0], b[3] + 1) - at(b[2] + 1, b[1]) + at(b[0], b[1]);
  for (;;) {
    let best = null;
    for (let x = 0; x < rects.length; x++) for (let y = x + 1; y < rects.length; y++) {
      const A = rects[x], B = rects[y], u = [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[2], B[2]), Math.max(A[3], B[3])], empty = area(u) - full(u);
      if (empty <= Math.max(16, area(u) * 0.3) && (!best || empty < best.empty)) best = {u, empty};
    }
    if (!best) break;
    const u = best.u;
    rects = [u, ...rects.filter((r) => !(r[0] >= u[0] && r[1] >= u[1] && r[2] <= u[2] && r[3] <= u[3]))];
  }
  return rects.filter((r) => area(r) >= 10 || rects.length === 1).map((r) => {
    const mine = all.filter((c) => c.i >= r[0] && c.i <= r[2] && c.j >= r[1] && c.j <= r[3]), b0 = Math.min(...mine.map((c) => c.b)), b1 = Math.max(...mine.map((c) => c.b)), y0 = Math.min(...mine.map((c) => c.y0)), y1 = Math.max(...mine.map((c) => c.y1)), n = (v) => +v.toFixed(2);
    return [n(r[0] * C + 0.02), n(y0 < 0.75 ? b0 - 0.2 : b0 + y0), n(r[1] * C + 0.02), n(r[2] * C - 0.02 + (r[0] === r[2] ? 0.08 : 0)), n(b1 + (y1 > HIGH - 0.12 ? 2.2 : y1)), n(r[3] * C - 0.02 + (r[1] === r[3] ? 0.08 : 0)), names[0]];
  });
}

if (opt.write) {
  writeFileSync(FILE, '{\n' + PLACES.filter((p) => book[p]?.length).map((p) => `  ${JSON.stringify(p)}: [\n${book[p].map((b) => '    ' + JSON.stringify(b)).join(',\n')}\n  ]`).join(',\n') + '\n}\n');
  console.log(`written: ${FILE}`);
}
if (page.errors.length) console.log('errors on the page:', page.errors.slice(0, 3));
console.log(bad ? `${bad} left` : 'every body stops the player');
process.exit(bad ? 1 : 0);
