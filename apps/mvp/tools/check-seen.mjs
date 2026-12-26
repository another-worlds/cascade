// What one is told to use must be seen: the fixtures of the district (a switch,
// a kettle, an extinguisher …), its terminals and the things that lie in it are
// put there by the data (tools/region/*.mjs), the furniture round them by the
// look of the place (src/region/looks, pieces.mjs). So a locker of the look can
// stand before an extinguisher of the data. The built page runs in Node
// (node-page.mjs); from every free floor in front of a thing, at the height of
// the eyes, a line goes to it, and the drawn triangles of the place may not
// stop all of them. And a thing lies on something: a line down from it meets
// the place's triangles or a collider at once.
//
// Usage: node tools/check-seen.mjs BUILD_DIR [--only=garage,hub] [--all]
//   --all prints the ones that are seen too, with the share of free lines
// Exit code 1: something cannot be seen or hangs in the air.
import {resolve} from 'node:path';

globalThis.keepPageCopies = true; // the numbers of the geometry are read here (src/region/slim.mjs)
const {openNodePage} = await import('./node-page.mjs');

const args = process.argv.slice(2), build = args.find((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
if (!build) { console.error('usage: node tools/check-seen.mjs BUILD_DIR [--only=…] [--all]'); process.exit(2); }
const PLACES = ['settlement', 'hub', 'icework', 'smelter', 'works', 'farm', 'outpost', 'camp', 'garrison', 'prison', 'raiders', 'hostel', 'garage', 'relay', 'stash'];
const only = typeof opt.only === 'string' ? opt.only.split(',') : PLACES;
/** The eyes over the floor, half a body, how near the thing a line may end, the least share of free lines. */
const EYE = 1.62, BODY = 0.29, END = 0.10, LEAST = 0.12;

/** What does not hide: [the mesh's name, why]. */
const MAY = [
  [/^daily:|:hands:|^thing/i, 'the fixture and the things themselves'],
  [/beam|glow|light|dust|haze|steam|spark|flame|smoke|shadow|decal|laser|ray|halo/i, 'light and air'],
];

const page = await openNodePage(resolve(build), '?debug&fixed=1');
const M = globalThis.__mvp, R = M.region, view = M.view, g = M.game.g, store = R.hands.store, D = R.daily;
const start = D.jumps.find((j) => j.id === 'touch_note');
const top = (c) => (c.type === 'box' ? c.max[1] : c.y1), foot = (c) => (c.type === 'box' ? c.min[1] : c.y0);
const inside = (c, x, z, r) => { if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r; } return x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r; };

let bad = 0;
for (const place of only) {
  const f = g.frames[place], built = view.built[place], P = R.places[place], t0 = performance.now();
  if (!f || !built) { console.log(`${place}: not built`); continue; }
  const targets = new Map();
  // ----- the fixtures, the terminals
  for (const x of D.list) {
    if (x.place !== place) continue;
    const p = f.toLocal(x.H ? D.handle(x) : x.c.p);
    targets.set(x.id, {id: x.id, what: x.use, p, out: x.top || x.spot.free ? null : x.outL});
  }
  for (const t of P.terminals ?? []) targets.set(`terminal ${t.id}`, {id: t.id, what: 'terminal', p: t.pos ?? t.at, out: null});
  // ----- the things: the page puts them there when the eyes are near
  const shelves = (P.spots ?? []).filter((s) => s.things?.length || s.kind === 'shelf' || s.kind === 'table');
  for (const s of shelves) {
    start.at = () => ({place, x: s.pos[0], z: s.pos[2] + 0.01, look: [s.pos[0], s.pos[1], s.pos[2] - 1], hint: s.pos[1] - 0.9});
    try { M.debug.jump('touch_note'); M.advance(0.12); } catch (e) { console.log(`${place}/${s.id}: ${e.message}`); continue; }
    if (g.frame !== f && g.frame.id !== place) continue;
    for (const e of store.list) if (e.sys) { const p = f.toLocal(e.mid ?? e.sys); if (Math.hypot(p[0], p[2]) < (P.radius ?? 200) + 40) targets.set(`thing ${e.id}`, {id: e.id, what: e.kind, p, out: null, base: f.toLocal(e.sys)}); }
  }
  // ----- where the eyes can be: free floor round each of them, in front of it if it has a front
  for (const T of targets.values()) {
    T.lines = [];
    for (let a = 0; a < 16; a++) for (const d of [0.6, 0.95, 1.35, 1.8]) {
      const u = [Math.sin(a * Math.PI / 8), Math.cos(a * Math.PI / 8)];
      if (T.out && u[0] * T.out[0] + u[1] * T.out[2] < 0.6) continue;
      const x = T.p[0] + u[0] * d, z = T.p[2] + u[1] * d, cs = f.colliders(x - 0.4, z - 0.4, x + 0.4, z + 0.4) ?? [];
      const ys = cs.filter((c) => c.type === 'floor' && x > c.min[0] && x < c.max[0] && z > c.min[1] && z < c.max[1]).map((c) => c.y);
      const h = f.ground?.(Math.round(x), Math.round(z)); if (h != null && h > -90) ys.push(h);
      const y = Math.max(...ys.filter((v) => v <= T.p[1] + 0.25));
      if (!Number.isFinite(y) || T.p[1] - y > 2.6) continue;
      if (cs.some((c) => c.type !== 'floor' && top(c) > y + 0.37 && foot(c) < y + 1.76 && inside(c, x, z, BODY))) continue;
      const o = [x, y + EYE, z], v = [T.p[0] - x, T.p[1] - y - EYE, T.p[2] - z], L = Math.hypot(...v);
      T.lines.push({o, d: v.map((k) => k / L), L: L - END, free: true, by: null});
    }
    if (T.base) {
      const [x, y, z] = T.base;
      T.lies = (f.colliders(x - 0.05, z - 0.05, x + 0.05, z + 0.05) ?? []).some((c) => (c.type === 'floor' ? Math.abs(c.y - y) < 0.07 && x > c.min[0] && x < c.max[0] && z > c.min[1] && z < c.max[1] : Math.abs(top(c) - y) < 0.07 && inside(c, x, z, 0.02)));
      T.down = {o: [x, y + 0.12, z], L: 0.20};
    }
    // The box round all its lines, the one down included: a triangle outside it is not looked at.
    const ends = [T.p, ...T.lines.map((l) => l.o)]; if (T.down) ends.push(T.down.o, [T.down.o[0], T.down.o[1] - T.down.L, T.down.o[2]]);
    T.lo = [0, 1, 2].map((i) => Math.min(...ends.map((q) => q[i]))); T.hi = [0, 1, 2].map((i) => Math.max(...ends.map((q) => q[i])));
  }
  const all = [...targets.values()].filter((T) => T.lines.length || T.down);
  // ----- the drawn triangles of the place
  built.group.updateWorldMatrix(true, true);
  const inv = built.group.matrixWorld.clone().invert(), V3 = built.group.position.constructor, v = [new V3(), new V3(), new V3()], m = inv.clone(), one = inv.clone();
  built.group.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes?.position) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every((a) => a.transparent || a.depthWrite === false)) return;
    let name = o.name; for (let q = o.parent; !name && q && q !== built.group; q = q.parent) name = q.name;
    name ||= '?';
    for (let q = o; q && q !== built.group; q = q.parent) if (MAY.some(([re]) => re.test(q.name ?? '')) || q.userData?.thing) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count, r = o.geometry.drawRange, end = Math.min(n, r.start + r.count);
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      m.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(q, one); m.multiply(one); }
      for (let t = r.start; t + 2 < end; t += 3) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m);
        const [A, B, C] = v, x0 = Math.min(A.x, B.x, C.x), x1 = Math.max(A.x, B.x, C.x), y0 = Math.min(A.y, B.y, C.y), y1 = Math.max(A.y, B.y, C.y), z0 = Math.min(A.z, B.z, C.z), z1 = Math.max(A.z, B.z, C.z);
        for (const T of all) {
          if (x1 < T.lo[0] || x0 > T.hi[0] || z1 < T.lo[2] || z0 > T.hi[2] || y1 < T.lo[1] || y0 > T.hi[1]) continue;
          if (T.down && !T.lies && x0 < T.down.o[0] + 0.01 && x1 > T.down.o[0] - 0.01 && z0 < T.down.o[2] + 0.01 && z1 > T.down.o[2] - 0.01 && y1 > T.down.o[1] - T.down.L && y0 < T.down.o[1]) T.lies = true;
          for (const l of T.lines) {
            if (!l.free) continue;
            const ex = B.x - A.x, ey = B.y - A.y, ez = B.z - A.z, fx = C.x - A.x, fy = C.y - A.y, fz = C.z - A.z, [dx, dy, dz] = l.d;
            const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz;
            if (Math.abs(det) < 1e-12) continue;
            const tx = l.o[0] - A.x, ty = l.o[1] - A.y, tz = l.o[2] - A.z, a = (tx * px + ty * py + tz * pz) / det;
            if (a < 0 || a > 1) continue;
            const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, b = (dx * qx + dy * qy + dz * qz) / det;
            if (b < 0 || a + b > 1) continue;
            const s = (fx * qx + fy * qy + fz * qz) / det;
            if (s > 0.03 && s < l.L) { l.free = false; l.by = name; }
          }
        }
      }
    }
  });
  const say = [];
  for (const T of targets.values()) if (T.base && !T.lies) { bad++; say.push(`  ${T.what} ${T.id} hangs in the air at ${T.base.map((u) => u.toFixed(2)).join(' ')}`); }
  for (const T of targets.values()) {
    const free = T.lines.filter((l) => l.free).length, k = T.lines.length ? free / T.lines.length : 0;
    if (k >= LEAST) { if (opt.all) say.push(`  ok ${T.what} ${T.id} at ${T.p.map((u) => u.toFixed(2)).join(' ')}: ${free} of ${T.lines.length}`); continue; }
    bad++;
    const by = {}; for (const l of T.lines) if (l.by) by[l.by] = (by[l.by] ?? 0) + 1;
    say.push(`  ${T.what} ${T.id} at ${T.p.map((u) => u.toFixed(2)).join(' ')}: ${T.lines.length ? `${free} of ${T.lines.length} lines are free, behind ${Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map((q) => `${q[0]} ×${q[1]}`).join(', ')}` : 'nowhere to stand before it'}`);
  }
  const hidden = [...targets.values()].length;
  console.log(`${place}: ${hidden} things (${((performance.now() - t0) / 1000).toFixed(1)} s)${say.length ? '' : ', all seen'}`);
  for (const s of say) console.log(s);
}
if (page.errors.length) console.log('errors on the page:', page.errors.slice(0, 3));
console.log(bad ? `${bad} to mend` : 'everything one can use is seen and lies on something');
process.exit(bad ? 1 : 0);
