// Lays the marks of ship-plan.mjs on the real skin of the ship, once, before
// the page: every mark is tried with a grid of rays against ship.glb and the
// cabin's parts. What it finds goes to ship-marks.json: the plane of the mark,
// the shade of the skin under it (outside) or its place in the cabin's light
// map (inside). A mark that misses the skin, hangs over a step or lies on
// another mark is an error, and the drawing is changed, not the check.
//
// Usage: sh blueprint/ship-fit.sh     (esbuild first: kit.mjs loads its files as a page does)
import {readFileSync, writeFileSync} from 'node:fs';
import {geometryOf} from '../src/kit.mjs';
import {shipMarks, OWNED} from './ship-plan.mjs';

const V = {sub: (a, b) => a.map((v, i) => v - b[i]), add: (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit: (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }};

// ---------- the skins: triangles with a shade or a light coordinate at each corner ----------

const skins = {}, tri = (skin, p, q, extra, mat) => { (skins[skin] ??= []).push({p, q, extra, mat}); };
const glb = readFileSync('models/ship.glb'), head = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()), bin = glb.subarray(28 + glb.readUInt32LE(12));
function read(i) {
  const a = head.accessors[i], v = head.bufferViews[a.bufferView], n = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[a.type], [get, size] = {5126: ['readFloatLE', 4], 5123: ['readUInt16LE', 2], 5125: ['readUInt32LE', 4], 5121: ['readUInt8', 1]}[a.componentType];
  const step = v.byteStride ?? n * size, from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), k = a.normalized ? 1 / (2 ** (8 * size) - 1) : 1;
  return Array.from({length: a.count}, (_, j) => Array.from({length: n}, (_, c) => bin[get](from + j * step + c * size) * k));
}
const ORIGIN = {};
let owned = null, hullColor = null;
for (const node of head.nodes) {
  const at = ORIGIN[node.name] = node.translation ?? [0, 0, 0];
  for (const m of head.meshes[node.mesh].primitives) {
    const pos = read(m.attributes.POSITION).map((p) => V.add(p, at)), col = read(m.attributes.COLOR_0), idx = read(m.indices).map((v) => v[0]), mat = head.materials[m.material];
    for (let i = 0; i < idx.length; i += 3) { const t = [idx[i], idx[i + 1], idx[i + 2]]; tri(node.name, t.map((k) => pos[k]), t.map((k) => [(col[k][0] + col[k][1] + col[k][2]) / 3]), null, mat.name); }
    if (node.name === 'hull' && mat.name === 'hull') {
      // Whole panels: triangles that share a point are one.
      hullColor = mat.pbrMetallicRoughness.baseColorFactor;
      const up = pos.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map();
      pos.forEach((p, i) => { const k = p.map((v) => Math.round(v * 2e3)).join(); seen.has(k) ? up[find(i)] = find(seen.get(k)) : seen.set(k, i); });
      for (let i = 0; i < idx.length; i += 3) { up[find(idx[i])] = find(idx[i + 1]); up[find(idx[i + 2])] = find(idx[i + 1]); }
      const box = new Map(); pos.forEach((p, i) => { const r = find(i), b = box.get(r) ?? box.set(r, [[9, 9, 9], [-9, -9, -9]]).get(r); p.forEach((v, a) => { b[0][a] = Math.min(b[0][a], v); b[1][a] = Math.max(b[1][a], v); }); });
      const mine = pos.map((_, i) => { const [a, b] = box.get(find(i)); return OWNED(a.map((v, k) => (v + b[k]) / 2)); }), runs = [];
      mine.forEach((v, i) => { if (!v) return; const l = runs[runs.length - 1]; if (l && l[0] + l[1] === i) l[1]++; else runs.push([i, 1]); });
      owned = runs; console.log(`owner's colour: ${mine.filter(Boolean).length} of ${pos.length} points,`, [...box].filter(([, [a, b]]) => OWNED(a.map((v, k) => (v + b[k]) / 2))).length, 'of', box.size, 'panels');
    }
  }
}
const cabin = JSON.parse(readFileSync('models/cabin_parts.json')), bytes = new Uint8Array(readFileSync('models/cabin_parts.bin'));
cabin.rooms.forEach((_, r) => {
  const g = geometryOf({bytes, head: cabin}, r), P = g.attributes.position.array, U = g.attributes.aLuv.array, M = g.attributes.aMat.array, I = g.index.array;
  for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]]; tri('cabin', t.map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), t.map((k) => [U[k * 2] / 65535, U[k * 2 + 1] / 65535]), null, cabin.names[M[t[0] * 4]]); }
});
const isHull = (s) => s !== 'cabin';

// ---------- a ray against a skin ----------

const GRID = {}, CELL = 0.5, key = (i, j, k) => (i + 40) * 6400 + (j + 40) * 80 + k + 40;
for (const [name, list] of Object.entries(skins)) {
  const g = GRID[name] = new Map();
  for (const t of list) {
    const lo = [0, 1, 2].map((a) => Math.floor(Math.min(...t.p.map((p) => p[a])) / CELL)), hi = [0, 1, 2].map((a) => Math.floor(Math.max(...t.p.map((p) => p[a])) / CELL));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const q = key(i, j, k); g.has(q) ? g.get(q).push(t) : g.set(q, [t]); }
  }
}
function cast(names, o, d, reach) {
  let best = null;
  const cells = new Set(); for (let s = 0; s <= reach + 0.1; s += 0.08) { const p = V.add(o, d, s); cells.add(key(...p.map((v) => Math.floor(v / CELL)))); }
  for (const n of names) for (const c of cells) for (const t of GRID[n].get(c) ?? []) {
    const [a, b, e] = t.p, u = V.sub(b, a), v = V.sub(e, a), h = V.cross(d, v), det = V.dot(u, h);
    if (det < 1e-9) continue;                          // only the faces turned to the eye
    const s = V.sub(o, a), x = V.dot(s, h) / det; if (x < -1e-6 || x > 1 + 1e-6) continue;
    const q = V.cross(s, u), y = V.dot(d, q) / det; if (y < -1e-6 || x + y > 1 + 1e-6) continue;
    const z = V.dot(v, q) / det; if (z < 0 || z > reach || (best && z >= best.z)) continue;
    best = {z, p: V.add(o, d, z), n: V.unit(V.cross(u, v)), q: t.q[0].map((w, i) => w * (1 - x - y) + t.q[1][i] * x + t.q[2][i] * y), mat: t.mat, skin: n};
  }
  return best;
}

// ---------- the marks ----------

const trouble = [], out = [], bySkin = {};
for (const m of shipMarks()) {
  const inIt = m.part === 'cabin', names = inIt ? ['cabin'] : m.part === 'hull' ? Object.keys(skins).filter((s) => isHull(s) && !['cargo-door', 'bay-door', 'stair', 'upper-leaf'].includes(s)) : [m.part];
  const d = V.unit(m.dir), u = V.unit(m.right), v = V.cross(u, d), back = inIt ? 0.3 : 0.45, reach = back + (inIt ? 0.35 : 0.55);       // v: up of the words
  const [NX, NY] = [Math.max(2, Math.ceil(m.w / 0.22) + 1), Math.max(2, Math.ceil(m.h / 0.22) + 1)], hits = [];
  const what = `${m.say} (${m.from}) at ${m.at.map((q) => q.toFixed(2))}`;
  let miss = 0;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const p = V.add(V.add(V.add(m.at, u, (i / (NX - 1) - 0.5) * m.w * 0.985), v, (j / (NY - 1) - 0.5) * m.h * 0.96), d, -back), h = cast(names, p, d, reach);
    if (!h) miss++; hits.push(h);
  }
  if (miss) { trouble.push(`${what}: ${miss} of ${hits.length} points miss the skin`); if (miss > hits.length / 2) continue; }
  const got = hits.filter(Boolean), votes = new Map();
  for (const h of got) { const k = h.n.map((q) => Math.round(q * 25)).join(); votes.set(k, [...(votes.get(k) ?? []), h]); }
  const main = [...votes.values()].sort((a, b) => b.length - a.length)[0], n = V.unit([0, 1, 2].map((a) => main.reduce((s, h) => s + h.n[a], 0)));
  // One point in ten may fall into a joint between two panels (`joints`: a floor of small plates has more of them): paint goes over it.
  const off = got.map((h) => V.dot(h.p, n)).sort((a, b) => a - b), hi = off[off.length - 1], deep = hi - off[Math.floor(off.length * (m.joints ?? 0.1))], tol = m.tol ?? 0.012;
  if (process.argv.includes('--deep') && deep > tol) console.log(what, NX, NY, hits.map((h) => (h ? Math.round((hi - V.dot(h.p, n)) * 1000) : 'x')).join(' '));
  if (deep > tol) trouble.push(`${what}: a step of ${(deep * 1000).toFixed(0)} mm under it (${[...new Set(got.map((h) => h.mat))]})`);
  const mats = [...new Set(got.map((h) => h.mat))]; if (mats.includes('grate')) trouble.push(`${what}: lies on a grate`);
  // The plane: through the highest point, turned as most of the skin under the mark.
  const U = V.unit(V.sub(u, n.map((q) => q * V.dot(u, n)))), Vv = V.cross(n, U), k = (hi + 0.003 - V.dot(m.at, n)) / V.dot(d, n), c = V.add(m.at, d, k);
  const o = ORIGIN[m.part] ?? [0, 0, 0], r4 = (l) => l.map((q) => Math.round(q * 1e4) / 1e4);
  const fallback = got[0], f = hits.map((h) => h ?? fallback);
  out.push({id: m.id, part: m.part, c: r4(V.sub(c, o)), u: r4(U), v: r4(Vv), w: m.w, h: m.h, ...(inIt ? {nx: NX, ny: NY, luv: f.flatMap((h) => h.q.map((q) => Math.round(q * 65535)))} : {ao: Math.round(got.reduce((s, h) => s + h.q[0], 0) / got.length * 100) / 100})});
  (bySkin[m.part] ??= []).push({m, what, c, U, V: Vv, n, mat: mats});
}

// No mark lies on another: in one plane their outlines stay apart.
let pairs = 0;
for (const list of Object.values(bySkin)) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
  const [a, b] = [list[i], list[j]], dc = V.sub(b.c, a.c);
  if (V.dot(a.n, b.n) < 0.9 || Math.abs(V.dot(dc, a.n)) > 0.06) continue;
  pairs++;
  const apart = [a, b].some((q) => [[q.U, 'w'], [q.V, 'h']].some(([ax]) => { const half = (t) => Math.abs(V.dot(t.U, ax)) * t.m.w / 2 + Math.abs(V.dot(t.V, ax)) * t.m.h / 2; return Math.abs(V.dot(dc, ax)) > half(a) + half(b) + 0.008; }));
  if (!apart) trouble.push(`${a.what} lies on ${b.what}`);
}
writeFileSync('blueprint/ship-marks.json', JSON.stringify({owned, hull: hullColor, marks: out}) + '\n');
console.log(`${out.length} marks laid, ${pairs} pairs compared, ${trouble.length} troubles`);
for (const t of trouble) console.log('  ' + t);
if (process.argv.includes('--mats')) for (const l of Object.values(bySkin)) for (const q of l) console.log(q.what, q.mat.join(), q.n.map((v) => v.toFixed(2)).join(' '));
process.exitCode = trouble.length ? 1 : 0;
