// A mechanism of a broken unit (ADR 0093) hangs on the drawn body of a vehicle
// at a place of the data (`places` of crates/cascade-core/data/mvp-nodes.json).
// The body is drawn on its own (vehicles/vehicles.bin), so a place that is a
// hand's breadth too deep puts the whole mechanism under the paint: the hand
// works and nobody sees at what. Here every kind of unit is hung on every body
// that carries it, a line goes from the eyes on the knee to each handle, each
// socket, each unit, the table and the tester, and the triangles of the body
// may not stop it.
//
// Usage: node tools/check-nodes.mjs [--only=tanker,apc] [--all]
//   --all prints also the places where everything is seen, and how far the
//   body stands out before the plane of the mechanism
// Exit code 1: something that a hand works is under the body.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
// The prints of the mechanisms want a canvas: one that only nods.
const nod = new Proxy({}, {get: (t, k) => (k in t ? t[k] : k === 'measureText' ? (s) => ({width: String(s).length * 10}) : () => nod), set: (t, k, v) => { t[k] = v; return true; }});
globalThis.document ??= {createElement: () => ({width: 1, height: 1, getContext: () => nod})};

const {THREE, placeOf} = await import('../src/region/nodes/common.mjs');
const {KINDS, placeOn, makeNode, motionsOf} = await import('../src/region/nodes.mjs');

const json = (p) => JSON.parse(readFileSync(here(p), 'utf8'));
const nodes = json('../../../crates/cascade-core/data/mvp-nodes.json'), machines = json('../../../crates/cascade-core/data/mvp-forge.json').machines;
const head = json('../vehicles/vehicles.json'), bin = readFileSync(here('../vehicles/vehicles.bin'));
const view = ([at, bytes], T) => new T(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + bytes));
/** How near a handle a line may end, and how much of the table and of the tester may be covered. */
const END = 0.012, SHARE = 0.34;

/** The body's triangles in the vehicle's metres, without the driver: a flat list of nine numbers each. */
function hull(kind) {
  const out = [];
  for (const layer of ['ext', 'int']) {
    const m = head.kinds[kind].models[layer];
    if (!m) continue;
    const p = view(m.pos, Int16Array), I = view(m.idx, m.idx[1] === m.tris * 6 ? Uint16Array : Uint32Array);
    for (let t = (m.crew ?? 0) * 3; t < m.tris * 3; t += 3) for (let k = 0; k < 3; k++) { const i = I[t + k] * 3; out.push(p[i] / head.scale, p[i + 1] / head.scale, p[i + 2] / head.scale); }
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

let bad = 0;
const V = new THREE.Vector3(), only = typeof opt.only === 'string' ? opt.only.split(',') : Object.keys(head.kinds);
for (const body of only) {
  const kind = body === 'tanker' ? 'truck' : body, K = head.kinds[body], tris = hull(body), at = nodes.places[kind];
  const wheels = Object.entries(K.parts ?? {}).filter(([k]) => k.startsWith('wheel')).map(([k, v]) => [k, {position: new THREE.Vector3(...K.nodes.find((n) => n.name === v.node).pos), rotation: {y: 0}}]);
  const list = [...Object.keys(at).filter((k) => k !== 'wheel').map((k) => [k, k, null]), ...(at.wheel ? wheels.map(([k, pivot]) => [k, 'wheel', pivot]) : [])];
  for (const [part, machine, pivot] of list) {
    const place = placeOn(nodes, kind, part, pivot), m = machines[machine];
    if (!place || !m || !KINDS[machine]) { console.log(`${body} ${part}: no place`); bad++; continue; }
    const rig = makeNode(machine, m, place), node = nodes.kinds[machine], M = motionsOf(node), G = rig.B.grip;
    const S = {k: M.map(() => 0), on: 1, l: G.locks.map(() => 0), u: {}, hurt: 0, live: true, t: 0, flow: 1};
    const pt = [0, 0, 0], sys = (o, p = null) => { placeOf(rig.B.root, o, pt, p); return V.set(...pt).applyMatrix4(rig.root.matrix).toArray(); };
    const upTo = (k) => node.steps.slice(0, k).reduce((q, e) => q + e.n, 0), lost = [];
    const see = (name, o, e = sys(o)) => { const by = stop(tris, rig.eye, e); if (by != null) lost.push(`${name} ${Math.round(by * 100)}`); };
    rig.pose(S);
    see('power', G.power.o);
    for (let n = 0; n <= M.length; n++) {
      S.k = M.map((_, j) => (j < n ? 1 : 0)); rig.pose(S);
      if (n < M.length) see(`${M[n].step.id}${M[n].i || ''}`, G.steps[n].o);
      for (const w of ['a', 'b']) if (upTo(node.reads?.[w] ?? 0) === n) see(`socket ${w}`, G[w].o);
      for (const u of m.units) if (upTo(node.units[u.id]?.open ?? node.steps.length) === n) see(`unit ${u.id}`, rig.B.units[u.id].hold.o);
      if (n === M.length) G.locks.forEach((l, i) => see(`lock${i}`, l.o));
    }
    // The table of causes, by a grid over it.
    S.k = M.map(() => 0); rig.pose(S);
    let cells = 0, dark = 0;
    rig.B.root.traverse((o) => { if (!o.isMesh || o.geometry.type !== 'PlaneGeometry') return; const {width, height} = o.geometry.parameters; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { cells++; if (stop(tris, rig.eye, sys(o, [(i / 4 - 0.5) * width * 0.94, (j / 3 - 0.5) * height * 0.9, 0.001])) != null) dark++; } });
    if (cells && dark / cells > SHARE) lost.push(`table ${dark} of ${cells}`);
    // The tester hangs beside it, of one size on a small mechanism and on a large one.
    const T = place.hang ?? rig.def.tester;
    if (T) { let hid = 0, all = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { all++; const p = V.set(T[0] + (i / 3 - 0.5) * 0.3 / rig.s, T[1] + (j / 3 - 0.5) * 0.2 / rig.s, T[2] + 0.03 / rig.s).applyMatrix4(rig.root.matrix).toArray(); if (stop(tris, rig.eye, p) != null) hid++; } if (hid / all > SHARE) lost.push(`tester ${hid} of ${all}`); }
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
    if (lost.length) { bad++; console.log(`FAIL ${body} ${part} (${machine}): under the body (cm): ${lost.join(', ')}\n     ${stand}`); } else if (opt.all) console.log(`ok   ${body} ${part} (${machine}): ${stand}`);
  }
}
console.log(bad ? `${bad} to mend` : 'every mechanism is seen on every body');
process.exit(bad ? 1 : 0);
