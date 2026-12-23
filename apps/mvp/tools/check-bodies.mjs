// What one can walk through and should not: every drawn body of the district's
// places that is bigger than half a metre, between the knee and the eyes, must
// stop the player. The built page runs in Node (node-page.mjs); the triangles
// of each place are laid into a grid of 10 cm at their height over the floor,
// and whatever is in no collider, where a body can come, is joined into
// clusters and reported.
//
// Usage: node tools/check-bodies.mjs BUILD_DIR [--only=outpost,hub] [--size=0.5] [--list]
//   --list prints the known exceptions too. Exit code 1: something is left.
import {resolve} from 'node:path';

globalThis.keepPageCopies = true; // the numbers of the geometry are read here (src/region/slim.mjs)
const {openNodePage} = await import('./node-page.mjs');

const args = process.argv.slice(2), build = args.find((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
if (!build) { console.error('usage: node tools/check-bodies.mjs BUILD_DIR [--only=…]'); process.exit(2); }
const PLACES = ['settlement', 'hub', 'icework', 'smelter', 'works', 'farm', 'outpost', 'camp', 'garrison', 'prison', 'raiders', 'hostel', 'garage', 'relay', 'stash'];
const only = typeof opt.only === 'string' ? opt.only.split(',') : PLACES;
const C = 0.1, LOW = 0.5, HIGH = 1.62, SIZE = Number(opt.size ?? 0.5), NEAR = 0.13, BODY = 0.3;

/**
 * What may be passed through, and why: [place or null, a point and its radius
 * or null, the mesh's name, the reason].
 */
export const MAY = [
  [null, null, /leaves|grass|plants?$|green/i, 'leaves give way'],
  [null, null, /beam|glow|light|dust|haze|steam|spark|flame|smoke|shadow|decal|laser|ray/i, 'light and air'],
  [null, null, /curtain|strip/i, 'a curtain of strips'],
];

const page = await openNodePage(resolve(build), '?debug&fixed=1');
const M = globalThis.__mvp, R = M.region, view = M.view, g = M.game.g;
const top = (c) => (c.type === 'box' ? c.max[1] : c.y1), foot = (c) => (c.type === 'box' ? c.min[1] : c.y0);
const inside = (c, x, z, r) => { if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r; } return x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r; };

let bad = 0;
for (const place of only) {
  const f = g.frames[place], built = view.built[place], P = R.places[place];
  if (!f || !built) { console.log(`${place}: not built`); continue; }
  const near = new Map();
  /** The colliders round a cell of a metre. */
  const around = (x, z) => { const i = Math.floor(x), j = Math.floor(z), k = i * 65536 + j; if (!near.has(k)) near.set(k, f.colliders(i - 0.6, j - 0.6, i + 1.6, j + 1.6) ?? []); return near.get(k); };
  /** The floor one would stand on under a point: a slab, the ground, or a low step on them. */
  const floorOf = (x, y, z) => {
    let b = f.ground ? f.ground(x, z) : null;
    if (b != null && b > y) b = null;
    for (const c of around(x, z)) if (c.type === 'floor' && c.y <= y && x >= c.min[0] && x <= c.max[0] && z >= c.min[1] && z <= c.max[1] && (b == null || c.y > b)) b = c.y;
    if (b == null) return null;
    for (const c of around(x, z)) if (c.type === 'box' && inside(c, x, z, 0) && top(c) > b && top(c) - b < 0.37) b = top(c);
    return b;
  };
  const fits = (x, z, y) => !around(x, z).some((c) => c.type !== 'floor' && top(c) > y + 0.37 && foot(c) < y + 1.76 && inside(c, x, z, BODY - 0.02));
  const stands = new Map(), comes = (x, z, y) => {
    for (let a = 0; a < 8; a++) for (const r of [0, 0.22]) {
      if (!r && a) continue;
      const u = Math.round((x + Math.cos(a * Math.PI / 4) * r) / C), v = Math.round((z + Math.sin(a * Math.PI / 4) * r) / C), k = `${u}:${v}:${Math.round(y * 10)}`;
      if (!stands.has(k)) { const h = floorOf(u * C, y + 0.2, v * C); stands.set(k, h != null && Math.abs(h - y) < 0.4 && fits(u * C, v * C, h)); }
      if (stands.get(k)) return true;
    }
    return false;
  };
  const cells = new Map();
  const seen = (x, y, z, name) => {
    const b = floorOf(x, y, z);
    if (b == null || y - b < LOW || y - b > HIGH) return;
    const i = Math.round(x / C), j = Math.round(z / C), k = `${i}:${j}:${Math.round(b)}`, was = cells.get(k);
    if (was) { was.y0 = Math.min(was.y0, y - b); was.y1 = Math.max(was.y1, y - b); was.names.add(name); return; }
    for (const c of around(x, z)) if (c.type !== 'floor' && top(c) > b + 0.37 && inside(c, x, z, NEAR)) return;
    cells.set(k, {i, j, b, y0: y - b, y1: y - b, names: new Set([name]), x, z});
  };
  const inv = built.group.matrixWorld.clone(), V = built.group.position.constructor, v = [new V(), new V(), new V()], m = inv.clone(), one = inv.clone();
  built.group.updateWorldMatrix(true, true); inv.copy(built.group.matrixWorld).invert();
  const R2 = (P?.radius || 120) ** 2;
  built.group.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes?.position) return;
    for (let q = o; q && q !== built.group; q = q.parent) if (!q.visible) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every((a) => a.transparent && (a.opacity ?? 1) < 0.5 || a.isShaderMaterial || a.depthWrite === false)) return;
    let name = o.name; for (let q = o.parent; !name && q && q !== built.group; q = q.parent) name = q.name;
    name ||= '?';
    if (MAY.some(([p, at, re]) => (!p || p === place) && !at && re.test(name))) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count, d = o.geometry.drawRange, end = Math.min(n, d.start + d.count);
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      m.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(q, one); m.multiply(one); }
      for (let t = d.start; t + 2 < end; t += 3) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m);
        const [A, B, D] = v;
        if (A.x * A.x + A.z * A.z > R2) continue;
        const L = Math.max(A.distanceTo(B), B.distanceTo(D), D.distanceTo(A)), s = Math.min(400, Math.max(1, Math.ceil(L / 0.09)));
        for (let a = 0; a <= s; a++) for (let c = 0; c <= s - a; c++) {
          const p = a / s, r = c / s, w = 1 - p - r;
          seen(A.x * w + B.x * p + D.x * r, A.y * w + B.y * p + D.y * r, A.z * w + B.z * p + D.z * r, name);
        }
      }
    }
  });
  // Joined cells.
  const done = new Set(), out = [];
  for (const [k0, c0] of cells) {
    if (done.has(k0)) continue;
    const q = [c0], all = []; done.add(k0);
    while (q.length) { const c = q.pop(); all.push(c); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${c.i + a}:${c.j + b}:${Math.round(c.b)}`; if (!done.has(k) && cells.has(k)) { done.add(k); q.push(cells.get(k)); } } }
    const x0 = Math.min(...all.map((c) => c.i)) * C, x1 = Math.max(...all.map((c) => c.i)) * C, z0 = Math.min(...all.map((c) => c.j)) * C, z1 = Math.max(...all.map((c) => c.j)) * C, y0 = Math.min(...all.map((c) => c.y0)), y1 = Math.max(...all.map((c) => c.y1));
    const size = [x1 - x0 + C, y1 - y0, z1 - z0 + C], big = size.filter((s) => s >= SIZE).length;
    if (big < 2 && Math.max(size[0], size[2]) < SIZE) continue;
    if (!all.some((c) => comes(c.x, c.z, c.b))) continue;
    out.push({at: [(x0 + x1) / 2, c0.b, (z0 + z1) / 2].map((u) => +u.toFixed(2)), size: size.map((s) => +s.toFixed(2)), over: +y0.toFixed(2), names: [...new Set(all.flatMap((c) => [...c.names]))].slice(0, 5), n: all.length});
  }
  // People that stand and sit there are bodies too.
  const folk = (P?.spots ?? []).filter((s) => (s.kind === 'npc' || s.kind === 'guard') && !s.unseen && !(f.colliders(s.pos[0] - 0.1, s.pos[2] - 0.1, s.pos[0] + 0.1, s.pos[2] + 0.1) ?? []).some((c) => c.type !== 'floor' && inside(c, s.pos[0], s.pos[2], 0.05) && top(c) > s.pos[1] + 0.5 && foot(c) < s.pos[1] + 1.2));
  out.sort((a, b) => b.n - a.n);
  bad += out.length + folk.length;
  console.log(`${place}: ${out.length ? `${out.length} bodies without a collider` : 'ok'}${folk.length ? `, ${folk.length} people one walks through: ${folk.map((s) => s.id).slice(0, 12).join(', ')}` : ''}`);
  for (const o of out.slice(0, Number(opt.max ?? 40))) console.log(`  at ${o.at.join(' ')}  ${o.size.join(' × ')} m, from ${o.over} m  ${o.names.join(', ')}`);
}
if (page.errors.length) console.log('errors on the page:', page.errors.slice(0, 3));
console.log(bad ? `${bad} left` : 'every body stops the player');
process.exit(bad ? 1 : 0);
