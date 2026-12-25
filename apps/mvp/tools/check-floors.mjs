// A floor that holds the body has to be seen: under every step in the hangars
// below the port there must be something drawn at the height of the floor.
// Alex, 25 December: «при выходе на смотровую площадку колодца пол пропадает».
// The collider was there, four and a half metres of the picture were not.
//
// The built page runs in Node (node-page.mjs). Every triangle that looks up is
// laid into cells of 25 cm; every spot of the floors of the plan where a body
// can stand must find one there. A hole is told from 75 cm across.
//
// Usage: node tools/check-floors.mjs BUILD_DIR [--all]     (--all: list every spot)
// Exit code 1: a floor is not drawn somewhere.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

globalThis.keepPageCopies = true; // the numbers of the geometry are read here (src/region/slim.mjs)
const {openNodePage} = await import('./node-page.mjs');

const args = process.argv.slice(2), build = args.find((a) => !a.startsWith('--'));
if (!build) { console.error('usage: node tools/check-floors.mjs BUILD_DIR [--all]'); process.exit(2); }
await openNodePage(resolve(build), '?debug&fixed=1');
const M = globalThis.__mvp, {view} = M, f = M.game.g.frames.city, P = M.places.city;
M.debugStart('city-own-hangar'); M.advance(0.5);
const C = 0.25, NEAR = 0.07, drawn = new Map(), key = (i, j) => i * 100_003 + j;

const group = view.built.city.group;
group.updateWorldMatrix(true, true);
const inv = group.matrixWorld.clone().invert(), V = group.position.constructor, v = [new V(), new V(), new V()], m = inv.clone(), one = inv.clone();
let count = 0;
group.traverse((o) => {
  const pos = o.isMesh && o.geometry?.attributes?.position;
  if (!pos) return;
  let below = false; for (let q = o; q && q !== group; q = q.parent) below ||= /^(deep|own|hangars|storey|kit:storey)/.test(q.name);
  if (!below) return;
  const ix = o.geometry.index, n = ix ? ix.count : pos.count;
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    m.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, one); m.multiply(one); }
    for (let t = 0; t < n; t += 3) {
      for (let a = 0; a < 3; a++) v[a].fromBufferAttribute(pos, ix ? ix.getX(t + a) : t + a).applyMatrix4(m);
      const [a, b, c] = v, ux = b.x - a.x, uz = b.z - a.z, wx = c.x - a.x, wz = c.z - a.z, area = uz * wx - ux * wz; // + looks up
      const y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
      if (area < 1e-5 || y1 - y0 > 0.4) continue;
      const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z);
      for (let i = Math.ceil(x0 / C); i <= x1 / C; i++) for (let j = Math.ceil(z0 / C); j <= z1 / C; j++) {
        const px = i * C - a.x, pz = j * C - a.z, s = (uz * px - ux * pz) / area, r = (px * wz - pz * wx) / -area;
        if (s < -0.02 || r < -0.02 || s + r > 1.02) continue;
        const q = key(i, j), l = drawn.get(q); if (l) l.push((y0 + y1) / 2); else drawn.set(q, [(y0 + y1) / 2]);
        count++;
      }
    }
  }
});

/** Where no floor is drawn on purpose: the pits of А1 and А2 while their floors are on top; a rail shuts the mouth then. */
const PLAN = JSON.parse(readFileSync(new URL('../../../crates/cascade-core/data/mvp-hangars.json', import.meta.url), 'utf8'));
const pit = (x, y, z) => y === PLAN.floor && PLAN.gates.some((q) => Math.abs(x - q.x) < PLAN.platform.w / 2 + 0.6 && Math.abs(z - q.z) < PLAN.platform.l / 2 + 1);
const floors = P.floors.filter((q) => q.y < -10 && !/pit/.test(q.id ?? ''));
let spots = 0;
const holes = [];
for (const q of floors) {
  for (let i = Math.ceil((q.min[0] + 0.3) / C); i * C < q.max[0] - 0.3; i++) for (let j = Math.ceil((q.min[1] + 0.3) / C); j * C < q.max[1] - 0.3; j++) {
    const x = i * C, z = j * C;
    if (pit(x, q.y, z)) continue;
    if (f.colliders(x - 0.3, z - 0.3, x + 0.3, z + 0.3).some((c) => c.type === 'box' && c.max[1] > q.y + 0.37 && c.min[1] < q.y + 1.7 && x > c.min[0] - 0.28 && x < c.max[0] + 0.28 && z > c.min[2] - 0.28 && z < c.max[2] + 0.28)) continue;
    spots++;
    if (!(drawn.get(key(i, j)) ?? []).some((y) => y > q.y - NEAR && y < q.y + 0.37)) holes.push([x, q.y, z, q.id]);
  }
}
// Spots that touch are one hole. A line one cell wide is the edge of a thing that stands there: a foot is wider.
const left = new Set(holes.map((_, k) => k)), at = new Map(holes.map((h, k) => [`${h[0]}:${h[1]}:${h[2]}`, k])), out = [];
for (const k of left) {
  const pile = [k], got = []; left.delete(k);
  while (pile.length) { const h = holes[pile.pop()]; got.push(h); for (const [a, b] of [[C, 0], [-C, 0], [0, C], [0, -C]]) { const n = at.get(`${h[0] + a}:${h[1]}:${h[2] + b}`); if (n !== undefined && left.delete(n)) pile.push(n); } }
  const mine = new Set(got.map((h) => `${h[0]}:${h[2]}`)), wide = got.some(([x, , z]) => [-C, 0, C].every((a) => [-C, 0, C].every((b) => mine.has(`${x + a}:${z + b}`))));
  if (wide || args.includes('--all')) out.push(got);
}
for (const got of out.sort((a, b) => b.length - a.length)) { const x = got.map((h) => h[0]), z = got.map((h) => h[2]); console.log(`FAIL no floor is drawn at y ${got[0][1]}: x ${Math.min(...x)}…${Math.max(...x)}, z ${Math.min(...z)}…${Math.max(...z)}, ${(got.length * C * C).toFixed(1)} m² (${got[0][3]})`); }
console.log(`${out.length ? 'FAILED' : 'PASS'} check-floors: ${spots} spots on ${floors.length} floors, ${count} drawn cells, ${out.length} holes`);
process.exit(out.length ? 1 : 0);
