// A mechanism of a broken unit (ADR 0093) hangs on the drawn body of a vehicle
// at a place of the data (`places` of crates/cascade-core/data/mvp-nodes.json).
// The body is drawn on its own (vehicles/vehicles.bin), so a place that is a
// hand's breadth too deep puts the whole mechanism under the paint: the hand
// works and nobody sees at what. Here every kind of unit is hung on every body
// that carries it, a line goes from the eyes on the knee to each handle, each
// socket, each unit and the line of print, and the triangles of the body
// may not stop it. Nor may what hangs beside it: the other mechanisms, shut,
// the modules on their three places (`fits` of the data) and the diagnostic case on
// its legs; and nothing of a mechanism may go through them when it opens.
//
// It also has to sit in the body and not on it: where a man looks at it no
// panel of the body may cut through it, shut or open, and shut it stands out
// before the body round it by no more than a handle does (`PROUD`).
//
// Usage: node tools/check-nodes.mjs [--only=tanker,apc] [--all]
//   --all prints also the places where everything is seen, and how far the
//   body stands out before the plane of the mechanism
// Exit code 1: something that a hand works is under the body or behind a neighbour.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
// The prints of the mechanisms want a canvas: one that only nods.
const nod = new Proxy({}, {get: (t, k) => (k in t ? t[k] : k === 'measureText' ? (s) => ({width: String(s).length * 10}) : () => nod), set: (t, k, v) => { t[k] = v; return true; }});
globalThis.document ??= {createElement: () => ({width: 1, height: 1, getContext: () => nod})};

const {THREE, placeOf} = await import('../src/region/nodes/common.mjs');
const {KINDS, placeOn, makeNode, motionsOf, LOW} = await import('../src/region/nodes.mjs');
const {wholeOf} = await import('../src/region/forge/parts.mjs');
const {hangModule} = await import('../src/region/forge/fit.mjs');

const json = (p) => JSON.parse(readFileSync(here(p), 'utf8'));
const nodes = json('../../../crates/cascade-core/data/mvp-nodes.json'), forge = json('../../../crates/cascade-core/data/mvp-forge.json'), region = json('../../../crates/cascade-core/data/mvp-region.json'), {machines} = forge;
const head = json('../vehicles/vehicles.json'), bin = readFileSync(here('../vehicles/vehicles.bin'));
const view = ([at, bytes], T) => new T(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + bytes));
/** How near a handle a line may end, and how much of the line of print may be covered. */
const END = 0.012, SHARE = 0.34;

/** The body's triangles in the vehicle's metres, without the driver and the torn cables that only a wreck shows: a flat list of nine numbers each. */
function hull(kind) {
  const out = [];
  for (const layer of ['ext', 'int']) {
    const m = head.kinds[kind].models[layer];
    if (!m) continue;
    const torn = new Set(head.kinds[kind].nodes.flatMap((n, i) => (n.name.startsWith('hang_') ? [i] : []))), tag = view(m.tag, Uint8Array), p = view(m.pos, Int16Array), I = view(m.idx, m.idx[1] === m.tris * 6 ? Uint16Array : Uint32Array);
    for (let t = (m.crew ?? 0) * 3; t < m.tris * 3; t += 3) if (!torn.has(tag[I[t] * 4 + 2])) for (let k = 0; k < 3; k++) { const i = I[t + k] * 3; out.push(p[i] / head.scale, p[i + 1] / head.scale, p[i + 2] / head.scale); }
  }
  return Float32Array.from(out);
}
/** The first triangle on the way from `o` to `e`: how far it is, or null. */
function stop(tris, o, e, end = END) {
  const d = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], L = Math.hypot(...d); for (let i = 0; i < 3; i++) d[i] /= L;
  let best = L - end, hit = null;
  for (let i = 0; i < tris.length; i += 9) {
    const ax = tris[i], ay = tris[i + 1], az = tris[i + 2], ex = tris[i + 3] - ax, ey = tris[i + 4] - ay, ez = tris[i + 5] - az, fx = tris[i + 6] - ax, fy = tris[i + 7] - ay, fz = tris[i + 8] - az;
    const px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx, det = ex * px + ey * py + ez * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, a = (tx * px + ty * py + tz * pz) / det;
    if (a < 0 || a > 1) continue;
    const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, b = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (b < 0 || a + b > 1) continue;
    const s = (fx * qx + fy * qy + fz * qz) / det;
    if (s > 0.02 && s < best) { best = s; hit = s; }
  }
  return hit == null ? null : L - hit;
}

const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Where the edges of the triangle at `i` of A go through the one at `j` of B: points into `to`. */
function pierce(A, i, B, j, to) {
  const b = [B[j], B[j + 1], B[j + 2]], e = [B[j + 3] - b[0], B[j + 4] - b[1], B[j + 5] - b[2]], f = [B[j + 6] - b[0], B[j + 7] - b[1], B[j + 8] - b[2]];
  for (let k = 0; k < 3; k++) {
    const p = i + k * 3, q = i + ((k + 1) % 3) * 3, d = [A[q] - A[p], A[q + 1] - A[p + 1], A[q + 2] - A[p + 2]], h = cross3(d, f), det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
    if (Math.abs(det) < 1e-12) continue;
    const s = [A[p] - b[0], A[p + 1] - b[1], A[p + 2] - b[2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (u < 0 || u > 1) continue;
    const c = cross3(s, e), v = (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / det; if (v < 0 || u + v > 1) continue;
    const t = (f[0] * c[0] + f[1] * c[1] + f[2] * c[2]) / det; if (t < 0 || t > 1) continue;
    to.push([A[p] + d[0] * t, A[p + 1] + d[1] * t, A[p + 2] + d[2] * t]);
  }
}
/** Where two bodies go through each other, one point for each square centimetre or so. */
function cuts(A, B) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cell = 0.03, grid = new Map(), out = new Map();
  for (let i = 0; i < A.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], A[i + k]); hi[k] = Math.max(hi[k], A[i + k]); }
  const span = (T, i) => [0, 1, 2].map((k) => { const a = T[i + k], b = T[i + 3 + k], c = T[i + 6 + k]; return [Math.max(lo[k], Math.min(a, b, c)), Math.min(hi[k], Math.max(a, b, c))]; }), box = (T, i, f) => { const s = span(T, i); if (s.some(([a, b]) => a > b)) return; const [x, y, z] = s.map(([a, b]) => [Math.floor(a / cell), Math.floor(b / cell)]); for (let p = x[0]; p <= x[1]; p++) for (let q = y[0]; q <= y[1]; q++) for (let r = z[0]; r <= z[1]; r++) f(p * 73856093 ^ q * 19349663 ^ r * 83492791); };
  for (let j = 0; j < B.length; j += 9) box(B, j, (k) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(j); });
  for (let i = 0; i < A.length; i += 9) {
    const met = new Set(); box(A, i, (k) => { for (const j of grid.get(k) ?? []) met.add(j); });
    for (const j of met) { const p = []; pierce(A, i, B, j, p); pierce(B, j, A, i, p); for (const q of p) out.set(q.map((v) => Math.round(v / 0.012)).join(), q); }
  }
  return [...out.values()];
}
/** The points of `list` that one sees from one of the `eyes` past both bodies. */
const inSight = (list, eyes, A, B) => list.filter((p) => eyes.some((e) => stop(B, e, p, 0.006) == null && stop(A, e, p, 0.006) == null));

/** What is drawn of `root`, in the vehicle's metres: nine numbers a triangle. */
function trisOf(root, skip = null) {
  const out = [], v = new THREE.Vector3(); root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position?.count) return;
    for (let q = o; q; q = q.parent) if (!q.visible || q === skip) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index?.array, n = ix ? ix.length : p.count;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix[i] : i).applyMatrix4(o.matrixWorld); out.push(v.x, v.y, v.z); }
  });
  return Float32Array.from(out);
}
/** How deep points of one body are in the box of another one, m: the box is the other's own, turned with it. */
function deep(tris, box, inv) {
  const v = new THREE.Vector3(); let d = 0;
  for (let i = 0; i < tris.length; i += 3) {
    v.set(tris[i], tris[i + 1], tris[i + 2]).applyMatrix4(inv);
    d = Math.max(d, Math.min(v.x - box.min.x, box.max.x - v.x, v.y - box.min.y, box.max.y - v.y, v.z - box.min.z, box.max.z - v.z));
  }
  return d;
}
/** A neighbour: its triangles and its box in its own axes. */
function body1(name, root) {
  const tris = trisOf(root), inv = root.matrixWorld.clone().invert(), box = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < tris.length; i += 3) box.expandByPoint(v.set(tris[i], tris[i + 1], tris[i + 2]).applyMatrix4(inv));
  return {name, tris, inv, box};
}
/** The diagnostic case on its legs beside a part (diag/kit.mjs, CASE and TRAY): its deck, its lid, its tray, at the `desk` of the data as the core counts it (region/nodes.rs). */
function caseBy(place) {
  const [right, out, turn] = place.desk ?? [-0.62, 0.455, 50], a = place.yaw * Math.PI / 180, g = new THREE.Group(), lid = new THREE.Group();
  const box = (to, x0, y0, z0, x1, y1, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); to.add(m); return m; };
  g.position.set(place.p[0] - Math.cos(a) * right - Math.sin(a) * out, 0, place.p[2] + Math.sin(a) * right - Math.cos(a) * out); g.rotation.y = a + Math.PI + turn * Math.PI / 180;
  lid.position.set(0, 0.531, -0.163); lid.rotation.x = -108 * Math.PI / 180; g.add(lid);
  return {g, parts: [box(g, -0.23, 0.46, -0.165, 0.23, 0.54, 0.165), box(lid, -0.23, 0, 0, 0.23, 0.04, 0.33), box(g, 0.24, 0.51, -0.13, 0.41, 0.53, 0.13)]};
}
/** How much of a neighbour a mechanism may touch, m. */
const TOUCH = 0.012;
/** How near a handle its own piece begins, m: what is nearer is the handle itself. */
const OWN = 0.045;
/** How far a shut mechanism may stand out before the body round it, m: a handle, the knob of an arm; the body is looked at so far round it. */
const PROUD = 0.06, ROUND = 0.3;

let bad = 0;
const V = new THREE.Vector3(), only = typeof opt.only === 'string' ? opt.only.split(',') : Object.keys(head.kinds);
for (const body of only) {
  const kind = body === 'tanker' ? 'truck' : body, K = head.kinds[body], tris = hull(body), at = nodes.places[kind], def = region.vehicles[kind];
  // The tyres, as rings of points.
  const tyres = Float32Array.from(def.wheels.flatMap(([x, z]) => Array.from({length: 48}, (_, i) => [-0.18, 0, 0.18].flatMap((d) => [x + d * def.radius / 0.44, def.radius * (1 + Math.sin(i / 24 * Math.PI)), z + def.radius * Math.cos(i / 24 * Math.PI)])).flat()));
  const wheels = Object.entries(K.parts ?? {}).filter(([k]) => k.startsWith('wheel')).map(([k, v]) => [k, {position: new THREE.Vector3(...K.nodes.find((n) => n.name === v.node).pos), rotation: {y: 0}}]);
  const list = [...Object.keys(at).filter((k) => k !== 'wheel').map((k) => [k, k, null]), ...(at.wheel ? wheels.map(([k, pivot]) => [k, 'wheel', pivot]) : [])];
  const still = (machine, rig) => ({k: motionsOf(nodes.kinds[machine]).map(() => 0), on: 1, l: rig.B.grip.locks.map(() => 0), u: {}, hurt: 0, live: true, t: 0, flow: 1});
  const rigOf = (part, machine, pivot) => { const place = placeOn(nodes, kind, part, pivot), m = machines[machine]; return place && m && KINDS[machine] ? makeNode(machine, m, place) : null; };
  // Everything that can hang on this vehicle at the same time.
  const around = [];
  for (const [part, machine, pivot] of list) { const rig = rigOf(part, machine, pivot); if (rig) { rig.pose(still(machine, rig)); around.push(body1(part, rig.root)); } }
  for (const [id, m] of Object.entries(forge.modules)) {
    if (m.target !== 'car') continue;
    const q = nodes.fits[kind]?.[m.slot], mesh = q && hangModule(new THREE.Mesh(wholeOf(forge, {type: 'module', module: id})), q);
    if (!mesh) { console.log(`FAIL ${body}: no place for a module in the slot ${m.slot}`); bad++; continue; }
    const b = body1(`module ${m.slot}`, mesh); around.push(b);
    // It hangs on the body, in nobody's box; the hands reach it from its own side.
    const by = around.filter((o) => o !== b && deep(b.tris, o.box, b === o ? null : o.inv) > TOUCH).map((o) => o.name), n = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion), eye = [q.p[0] + n.x * 1.2, Math.max(1.5, q.p[1] + n.y * 1.2), q.p[2] + n.z * 1.2], mid = [q.p[0] + n.x * 0.06, q.p[1] + n.y * 0.06, q.p[2] + n.z * 0.06];
    if (stop(tris, eye, mid) != null) by.push('the body before it');
    let sunk = 0, seen = 0; for (let i = 0; i < b.tris.length; i += 27) { const e = [b.tris[i], b.tris[i + 1], b.tris[i + 2]]; if (V.set(...e).applyMatrix4(b.inv).y < b.box.max.y * 0.55) continue; seen++; if (stop(tris, eye, e) != null) sunk++; }
    if (seen && sunk / seen > 0.12) by.push(`the body over ${Math.round(sunk / seen * 100)} % of it`);
    if (by.length) { bad++; console.log(`FAIL ${body} module ${m.slot}: in the way: ${by.join(', ')}`); } else if (opt.all) console.log(`ok   ${body} module ${m.slot}`);
  }
  for (const [part, machine, pivot] of list) {
    const place = placeOn(nodes, kind, part, pivot), m = machines[machine], rig = rigOf(part, machine, pivot);
    if (!rig) { console.log(`${body} ${part}: no place`); bad++; continue; }
    const node = nodes.kinds[machine], M = motionsOf(node), G = rig.B.grip, next = around.filter((o) => o.name !== part), hits = new Set();
    // The case stands clear of the body, the tyres and what hangs there, and hides nothing that the hands work.
    const desk = caseBy({...place, desk: at[machine]?.desk}); desk.g.updateMatrixWorld(true); const box = desk.parts.map((m) => body1('case', m)), table = trisOf(desk.g);
    for (const b of box) { for (const [name, t] of [['the body', tris], ['a tyre', tyres]]) { const d = deep(t, b.box, b.inv); if (d > TOUCH) hits.add(`${name} at the case`); } for (const q of next) if (deep(b.tris, q.box, q.inv) > TOUCH || deep(q.tris, b.box, b.inv) > TOUCH) hits.add(`${q.name} at the case`); }
    const S = still(machine, rig);
    const pt = [0, 0, 0], sys = (o, p = null) => { placeOf(rig.B.root, o, pt, p); return V.set(...pt).applyMatrix4(rig.root.matrix).toArray(); };
    const upTo = (k) => node.steps.slice(0, k).reduce((q, e) => q + e.n, 0), lost = [];
    // Its own walls, open leaves and units may not hide a handle either; `skip`: the piece that the hand takes.
    const see = (name, o, skip = null, e = sys(o)) => {
      const own = stop(trisOf(rig.root, skip), rig.eye, e, OWN); if (own != null) lost.push(`${name} ${Math.round(own * 100)} behind its own wall`);
      const by = stop(tris, rig.eye, e); if (by != null) lost.push(`${name} ${Math.round(by * 100)}`);
      const c1 = stop(table, rig.eye, e); if (c1 != null) lost.push(`${name} behind the case`);
      for (const q of next) { const b1 = stop(q.tris, rig.eye, e); if (b1 != null) lost.push(`${name} behind ${q.name}`); }
    };
    const touch = () => { const t = trisOf(rig.root); for (const q of next) { const d = deep(t, q.box, q.inv); if (d > TOUCH) hits.add(q.name); } for (const b of box) if (deep(t, b.box, b.inv) > TOUCH) hits.add('the case'); };
    rig.pose(S);
    see('power', G.power.o, G.power.mesh);
    for (let n = 0; n <= M.length; n++) {
      S.k = M.map((_, j) => (j < n ? 1 : 0)); rig.pose(S); touch();
      if (n < M.length) see(`${M[n].step.id}${M[n].i || ''}`, G.steps[n].o, G.steps[n].mesh);
      for (const w of ['a', 'b']) if (upTo(node.reads?.[w] ?? 0) <= n) see(`socket ${w}${n > upTo(node.reads[w]) ? ` at step ${n}` : ''}`, G[w].o, G[w].mesh);
      // A unit is taken when its locks are off, a lock is turned after the ones before it.
      const turned = (k) => { S.l = G.locks.map((_, i) => (i < k ? 1 : 0)); rig.pose(S); };
      for (const u of m.units) if (upTo(node.units[u.id]?.open ?? node.steps.length) === n) { turned(u.bolts); see(`unit ${u.id}`, rig.B.units[u.id].hold.o, rig.B.units[u.id].mesh); turned(0); }
      if (n === M.length) G.locks.forEach((l, i) => { turned(i); see(`lock${i}`, l.o, l.mesh); turned(0); });
      if (n === M.length) { const t = trisOf(rig.root); let y = 9; for (let i = 1; i < t.length; i += 3) y = Math.min(y, t[i]); if (y < 0.03) lost.push(`${Math.round(y * 100)} cm over the ground when it is open`); }
    }
    // Half way it is as wide as it gets.
    for (let j = 0; j < M.length; j++) { S.k = M.map((_, i) => (i < j ? 1 : i === j ? 0.5 : 0)); rig.pose(S); touch(); }
    if (hits.size) lost.push(`goes through ${[...hits].join(', ')}`);
    // The body may not cut through it where a man sees it, shut, open and half way.
    const T0 = V.set(...rig.eye).clone(), mid = V.set(...rig.look).clone(), back1 = T0.clone().sub(mid), eyes = [T0.toArray(), ...[-0.7, 0.7].map((a) => back1.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(mid).toArray()), mid.clone().add(back1.clone().setY(0).normalize().multiplyScalar(1.5)).setY(1.64).toArray()], cut = (say) => {
      const c = inSight(cuts(trisOf(rig.root), tris), eyes, trisOf(rig.root), tris);
      if (c.length) { const m = c.reduce((a, p) => a.map((v, i) => v + p[i] / c.length), [0, 0, 0]); lost.push(`the body cuts through it ${say}: ${c.length} cm² seen round [${m.map((v) => v.toFixed(2)).join(', ')}]`); if (opt.points) console.log(c.map((p) => p.map((v) => v.toFixed(3)).join(' ')).join('\n')); }
    };
    for (let j = 0; j < M.length; j++) for (const h of [0.5, 1]) { S.k = M.map((_, i) => (i < j ? 1 : i === j ? h : 0)); rig.pose(S); cut(`with ${M[j].step.id}${M[j].i || ''} ${h < 1 ? 'half ' : ''}open`); }
    S.k = M.map(() => 0); rig.pose(S); cut('shut');
    // Nor does it stand out before the body like a box that is glued to it.
    { rig.root.updateMatrixWorld(true); const q = rig.root.matrixWorld.clone().invert(), own = trisOf(rig.root), b1 = new THREE.Box3(), k = rig.def.flat ? 'y' : 'z', sides = rig.def.flat ? ['x', 'z'] : ['x', 'y'], r = ROUND / rig.s; let near = -9;
      for (let i = 0; i < own.length; i += 3) b1.expandByPoint(V.set(own[i], own[i + 1], own[i + 2]).applyMatrix4(q));
      for (let i = 0; i < tris.length; i += 3) { V.set(tris[i], tris[i + 1], tris[i + 2]).applyMatrix4(q); if (sides.every((a) => V[a] > b1.min[a] - r && V[a] < b1.max[a] + r)) near = Math.max(near, rig.def.flat && V.y > b1.max.y ? -9 : V[k]); }
      const by = (b1.max[k] - near) * rig.s; if (by > PROUD) lost.push(`stands out before the body by ${(by * 100).toFixed(1)} cm`); }
    // The line of print on its cover: the code is read from outside.
    S.k = M.map(() => 0); rig.pose(S);
    let dark = 0; const {on, p: sp, w: sw} = rig.strip;
    for (let i = 0; i < 9; i++) if (stop(tris, rig.eye, sys(on, [sp[0] + (i / 8 - 0.5) * sw * 0.94, sp[1], sp[2] + 0.002])) != null) dark++;
    if (dark / 9 > SHARE) lost.push(`the line of print, ${dark} of 9`);
    // How far the body stands before the plane of the mechanism, over its own size.
    rig.root.updateMatrixWorld(true);
    const inv = rig.root.matrixWorld.clone().invert(), local = tris.slice(), out = [];
    for (let i = 0; i < local.length; i += 3) { V.set(local[i], local[i + 1], local[i + 2]).applyMatrix4(inv); local[i] = V.x; local[i + 1] = V.y; local[i + 2] = V.z; }
    const lb = new THREE.Box3(), q = new THREE.Box3();
    rig.B.root.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position?.count) return; o.geometry.computeBoundingBox(); q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld.clone().premultiply(inv)); lb.union(q); });
    const flat = !!rig.def.flat;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
      const x = lb.min.x + (lb.max.x - lb.min.x) * i / 8, w = flat ? lb.min.z + (lb.max.z - lb.min.z) * j / 8 : lb.min.y + (lb.max.y - lb.min.y) * j / 8;
      const from = flat ? [x, 0.7, w] : [x, w, 0.7], to = flat ? [x, -0.4, w] : [x, w, -0.4], by = stop(local, from, to, 0);
      if (by != null) out.push(-0.4 + by);
    }
    out.sort((a, b) => a - b);
    const cm = (v) => (v * rig.s * 100).toFixed(1), stand = out.length ? `body over its plane, cm: max ${cm(out.at(-1))}, middle ${cm(out[out.length >> 1])}, least ${cm(out[0])}` : 'no body behind it';
    if (lost.length) { bad++; console.log(`FAIL ${body} ${part} (${machine}): under the body (cm) or behind a neighbour: ${lost.join(', ')}\n     ${stand}`); } else if (opt.all) console.log(`ok   ${body} ${part} (${machine}): ${stand}`);
  }
}
console.log(bad ? `${bad} to mend` : 'every mechanism is seen on every body');
process.exit(bad ? 1 : 0);
