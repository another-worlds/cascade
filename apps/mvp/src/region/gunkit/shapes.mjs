// A weapon as it is now (region/gunkit.rs): whole, folded, or what is left of
// it in parts. The same pieces as on the big bench (forge/parts.mjs,
// long.mjs), in the axes of the weapon: −z the muzzle, y up, zero at the grip.
// Real joints move real pieces; nothing is faded over.
import * as THREE from 'three';
import {Kit, once} from '../forge/kit.mjs';
import {partGeo, seatOf, fixAt, fixGeo, HINGE} from '../forge/parts.mjs';
import {BRACE} from '../forge/long.mjs';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cl = (x) => Math.max(0, Math.min(1, x));
export const ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
let DATA = null;
/** The fixed data of both parts, {forge, kit}: the hub gives it once (gunkit.mjs). */
export const setData = (d) => { DATA = d; };
export const data = () => DATA;
/** How far the carbine's butt goes into its body, m. */
const PUSH = 0.108;
/** Where a butt that comes off sits in its body: the foot of its tongue. */
const TONGUE = {body_heavy: [0, 0.004, 0.112], s_body: [0, -0.008, 0.106], m_body_stock: [0, 0.0, 0.092], r_body: [0, -0.006, 0.106], r_body_light: [0, 0.0, 0.108]};
/** Which bodies have which moving pieces. */
const HAS = {
  stock: new Set(['body', 'body_heavy', 's_body', 'm_body', 'm_body_stock', 'r_body', 'r_body_light']),
  leaf: new Set(['body', 'body_light']), legs: new Set(['body_heavy', 'r_body']),
};

/** What a passport says of the look: the parts in order, the joints, what is off. `D`: {forge, kit} the data of both parts. */
export function lookOf(D, d) {
  const w = D.forge.weapons[d.kind];
  if (!w) return null;
  const parts = d.module?.parts ?? Object.fromEntries(Object.entries(w.factory).map(([s, id]) => [s, {id}]));
  const ps = w.slots.map((s) => ({slot: s.slot, ...(parts[s.slot] ?? {})})).filter((p) => p.id), on = (s) => ps.some((p) => p.slot === s);
  const body = ps.find((p) => p.slot === 'body')?.id, b = D.kit.bodies[body] ?? {}, off = (d.module?.off ?? []).includes('stock');
  return {
    kind: d.kind, ps, ids: ps.map((p) => p.id), body, on, off, fold: b.fold ?? '', butt: !!b.stock, folded: !!d.folded,
    apart: off || D.kit.bench.need.some((s) => !on(s)), loose: !!d.module?.loose,
    key: `${d.kind}|${ps.map((p) => p.id + (p.own ? '*' : '')).join(',')}|${off ? 'o' : ''}`,
  };
}

/** One unit with its fasteners, its zero at its seat (a body's pieces: at the grip, a butt that comes off: at its tongue); `at` is where that is in the weapon. */
export function unitOf(D, L, slot, piece = null) {
  const p = L.ps.find((x) => x.slot === slot), def = D.forge.parts[p.id], at = piece === 'stock' && TONGUE[p.id] ? TONGUE[p.id] : seatOf(D.forge, L.ids, p.id);
  const geo = once(`unit:${p.id}:${p.own ? 1 : 0}:${piece ?? ''}`, () => {
    const K = new Kit();
    K.list.push(partGeo(p.id, def, {own: !!p.own, piece}).clone());
    if (!piece || piece === 'bare') def.fix.forEach((f, i) => {
      const s = seatOf(D.forge, L.ids, p.id), a = fixAt(D.forge, L.ids, p.id, i), m = fixGeo(f.k, false).clone();
      if (f.k === 'turn') m.rotateZ(-PI / 3);
      K.list.push(m.translate((f.k === 'turn' ? 0 : a[0]) - s[0], a[1] - s[1], a[2] - s[2]));
    });
    if (piece === 'stock' && TONGUE[p.id]) K.all({p: TONGUE[p.id].map((v) => -v)});
    return K.merge();
  });
  return {geo, at};
}

/** The pieces of a weapon with the joint that each of them moves by: `stock`, `front`, `slide` or none. */
export function piecesOf(L) {
  const out = [{slot: 'body', piece: 'bare', joint: null}], front = L.fold === 'middle' ? 'front' : null;
  if (HAS.stock.has(L.body) && !L.off) out.push({slot: 'body', piece: 'stock', joint: L.fold ? 'stock' : null});
  if (HAS.leaf.has(L.body)) out.push({slot: 'body', piece: 'leaf', joint: 'front'});
  if (HAS.legs.has(L.body)) out.push({slot: 'body', piece: L.on('coil') && L.on('barrel') ? 'legs' : 'back', joint: null});
  for (const p of L.ps) if (p.slot !== 'body') out.push({slot: p.slot, piece: null, joint: p.slot === 'coil' ? front : p.slot === 'barrel' || p.slot === 'muzzle' ? front ?? (L.fold === 'slide' ? 'slide' : null) : null});
  return out;
}

const A = new THREE.Matrix4(), B = new THREE.Matrix4();
/** Turned by `a` about the upright pin at (x, z). */
const about = (out, x, z, a) => out.makeTranslation(x, 0, z).multiply(A.makeRotationY(a)).multiply(B.makeTranslation(-x, 0, -z));
/** How far the barrel of this weapon goes back through the coil. */
const goesIn = (D, L) => { const p = L.ps.find((x) => x.slot === 'barrel'), d = p && D.forge.parts[p.id]; return d ? d.base + d.len - D.kit.fold.slide / 1000 : 0; };
/** How far along each joint is at the share `k` of the whole movement: the butt first, then the front. */
export function phase(L, k) {
  if (L.fold === 'slide') return {stock: ease(k / 0.5), front: 0, slide: ease((k - 0.56) / 0.4)};
  const s = HAS.stock.has(L.body);
  return {stock: s ? ease(k / 0.3) : 0, front: ease(s ? (k - 0.34) / 0.6 : (k - 0.1) / 0.8), slide: 0};
}
/** The matrix of a joint at `s` 0…1. */
export function jointAt(D, L, joint, s, out = new THREE.Matrix4()) {
  if (joint === 'front') return about(out, HINGE.x, HINGE.z, -PI * s);
  if (joint === 'slide') return out.makeTranslation(0, 0, goesIn(D, L) * s);
  if (joint === 'stock') return L.fold === 'slide' ? about(out, BRACE.x, BRACE.z, PI * s) : out.makeTranslation(0, 0, -PUSH * s);
  return out.identity();
}
/** Where the joints of a weapon rest as it is: open in use, shut when folded; in parts the butt is in and the hinge lies back. */
export function restOf(L) {
  if (L.folded) return {stock: 1, front: 1, slide: 1};
  return L.apart ? {stock: 1, front: L.on('coil') ? 0 : 1, slide: 0} : {stock: 0, front: 0, slide: 0};
}

/** One geometry of a weapon as it is now, in its own axes. */
export function gunGeo(D, d) {
  const L = lookOf(D, d);
  if (!L) return null;
  return once(`gun:${L.key}:${L.folded ? 'f' : ''}${L.apart ? 'a' : ''}`, () => {
    const K = new Kit(), r = restOf(L), m = new THREE.Matrix4(), t = new THREE.Matrix4();
    for (const p of piecesOf(L)) {
      const u = unitOf(D, L, p.slot, p.piece);
      K.list.push(u.geo.clone().applyMatrix4(m.multiplyMatrices(jointAt(D, L, p.joint, p.joint ? r[p.joint] : 0, t), A.makeTranslation(...u.at))));
    }
    return K.merge();
  });
}
/** Is a weapon drawn by this part (folded or in parts), not as the bench drew it whole? */
export const isOdd = (D, d) => { const L = lookOf(D, d); return !!L && (L.folded || L.apart); };

/** The butt that was taken off, a thing of its own. */
export function buttGeo(D, d) {
  const id = d.module?.of, def = D.forge.parts[id];
  return def ? once(`butt:${id}:${d.module.own ? 1 : 0}`, () => partGeo(id, def, {own: !!d.module.own, piece: 'stock'}).clone()) : null;
}

/**
 * A weapon whose joints move: a group in the weapon's own axes, one mesh for
 * all that stands still and one for every joint. `set(k)` puts the joints at
 * the share `k` of the whole movement (0 open, 1 folded).
 */
export function jointed(D, d, mat, {cell = true} = {}) {
  const L = lookOf(D, d), root = new THREE.Group(), by = new Map(), m = new THREE.Matrix4();
  for (const p of piecesOf(L)) { if (!cell && p.slot === 'cell') continue; const k = p.joint ?? ''; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  const joints = {};
  for (const [joint, l] of by) {
    const geo = once(`joint:${L.key}:${joint}:${cell ? 1 : 0}`, () => { const K = new Kit(); for (const p of l) { const u = unitOf(D, L, p.slot, p.piece); K.list.push(u.geo.clone().translate(...u.at)); } return K.merge(); });
    const x = new THREE.Mesh(geo, mat); x.matrixAutoUpdate = false; x.name = `joint:${joint || 'still'}`; root.add(x); if (joint) joints[joint] = x;
  }
  return {root, L, joints, set(k) { const f = phase(L, k); for (const [j, x] of Object.entries(joints)) { jointAt(D, L, j, f[j], x.matrix); x.matrixWorldNeedsUpdate = true; } return f; }, at: (joint, p, k) => V(...p).applyMatrix4(jointAt(D, L, joint, phase(L, k)[joint], m))};
}
