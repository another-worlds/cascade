// What this part gives to the things of the world (region/things.mjs): the
// micro-bench, a flat case with everything folded into it, and weapons and
// their parts drawn as they are now, with their true boxes, wherever they lie:
// in the hand, on the ground, in a pack. A box has its middle: a long weapon
// has its zero at the grip and lies by the middle of its length.
//
// The case, in metres: its zero is the middle of its underside, the front (the
// handle, the latches) at +z, the lid turns up about its back edge.
import * as THREE from 'three';
import {addThing, dressThing, boxThing, litThing, bbox, P as THING} from '../things.mjs';
import {addHold, handQ} from '../hands/rig.mjs';
import {Kit, P, cyl, tube, pull, circle, print, solid, lit, once} from '../forge/kit.mjs';
import {wholeOf} from '../forge/parts.mjs';
import {LIE, LIE_OLD} from '../arms/shapes.mjs';
import {gunGeo, buttGeo, isOdd, setData, data} from './shapes.mjs';
import {WAYS, gripOf} from './ways.mjs';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** From a weapon's axes to how it lies as a thing. */
export const lieOf = (kind) => LIE[kind] ?? LIE_OLD[kind];

// ------------------------------------------------------------ the case

export const CASE = {w: 0.48, h: 0.14, d: 0.32, deck: 0.078, hinge: [0, 0.078, -0.156], lid: 0.062, turn: 1.92, handle: [0, 0.052, 0.186]};
const SHELL = {c: 0xd9dfe3, r: 0.46}, SHELL2 = {c: 0xbfc8ce, r: 0.52}, DARK = {c: 0x23292e, r: 0.62}, GUM = {c: 0x1a1d20, r: 0.9};

/** A cap of rubber that wraps a corner of the shell and stands a few millimetres proud of it; `z0` the middle of the shell along z. */
function corner(K, x, z, hw, hd, y0, y1, z0 = 0) {
  const T = 0.0055, L = 0.052, lo = (s, h, m) => (s > 0 ? [m + h - L, m + h + T] : [m - h - T, m - h + L]), [x0, x1] = lo(x, hw, 0), [a, b] = lo(z, hd, z0);
  K.box([x0, y0, a], [x1, y1, b], GUM, 0.0085);
  // Two grooves on each of its sides, so it is a cap and not a block.
  for (const y of [0.36, 0.64]) {
    const h = y0 + (y1 - y0) * y, X = x > 0 ? x1 : x0, Z = z > 0 ? b : a;
    K.box([X - 0.0006, h - 0.0016, a + 0.011], [X + 0.0006, h + 0.0016, b - 0.011], DARK, 0); K.box([x0 + 0.011, h - 0.0016, Z - 0.0006], [x1 - 0.011, h + 0.0016, Z + 0.0006], DARK, 0);
  }
}
/** Rubber corners, pressed ribs, two latches, the handle: the lower half. */
function lower() {
  const K = new Kit(), {w, d, deck} = CASE, hw = w / 2, hd = d / 2;
  K.box([-hw, 0.005, -hd], [hw, deck - 0.004, hd], SHELL, 0.014);
  K.box([-hw + 0.006, deck - 0.012, -hd + 0.006], [hw - 0.006, deck, hd - 0.006], DARK, 0.002); // the seal
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    corner(K, x, z, hw, hd, 0, deck - 0.013);
  }
  // A long pressed field on every side, so the shell is not a plain box.
  for (const z of [-1, 1]) K.box([-0.112, 0.018, z * hd - 0.003], [0.112, 0.056, z * hd + 0.0035], SHELL2, 0.003);
  for (const x of [-1, 1]) { K.box([x * hw - 0.003, 0.018, -0.095], [x * hw + 0.0035, 0.056, 0.095], SHELL2, 0.003); for (let i = 0; i < 6; i++) K.box([x * hw + 0.001, 0.024, -0.052 + i * 0.019], [x * hw + 0.0046, 0.05, -0.0445 + i * 0.019], DARK, 0.001); }
  // Lower halves of the latches: a plate with the hook's edge.
  for (const x of [-0.155, 0.155]) { K.box([x - 0.021, 0.03, hd - 0.002], [x + 0.021, deck - 0.008, hd + 0.006], P.steel, 0.002); K.box([x - 0.016, deck - 0.02, hd + 0.004], [x + 0.016, deck - 0.013, hd + 0.0095], P.steel, 0.0015); }
  // The handle: a bar in soft rubber on two ears.
  const [, hy, hz] = CASE.handle;
  K.add(tube([[-0.074, hy, hd], [-0.072, hy, hz - 0.004], [-0.058, hy, hz], [0.058, hy, hz], [0.072, hy, hz - 0.004], [0.074, hy, hd]], 0.006, 34, 10), P.steel);
  K.x([[0, 0], [0.0095, 0], [0.0118, 0.004], [0.0118, 0.096], [0.0095, 0.1], [0, 0.1]], GUM, -0.05, [hy, hz], 20);
  for (const x of [-0.074, 0.074]) K.box([x - 0.012, hy - 0.013, hd - 0.002], [x + 0.012, hy + 0.013, hd + 0.008], P.graph, 0.003);
  // What is printed on it: what it is and its mass.
  K.mark(print('МИКРОВЕРСТАК', {w: 512, h: 72, size: 58, bg: '#bfc8ce', fg: '#1b2024', weight: 800}), 0.118, 0.0166, [0, 0.0265, hd + 0.0038], 'z');
  // Eight feet of rubber that hold on a table and on dust.
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.add(cyl(0.013, 0.006, 0.0015, 16), GUM, {p: [x * (hw - 0.07), 0, z * (hd - 0.06)]});
  // The deck under the lid: a soft mat between two rails, the slots of the clamps.
  K.box([-hw + 0.016, deck - 0.004, -hd + 0.018], [hw - 0.016, deck + 0.0005, hd - 0.016], P.mat, 0.001);
  for (const z of [-0.104, 0.021]) K.box([-hw + 0.03, deck, z - 0.0065], [hw - 0.03, deck + 0.0034, z + 0.0065], P.steel, 0.0012);
  K.box([-hw + 0.034, deck - 0.0005, -0.0465], [hw - 0.034, deck + 0.0014, -0.0365], {c: 0x0c0f11, r: 0.8}, 0.0004);
  // A strip of tools along the front edge, each in its bed: two drivers, a hook, a brush of copper.
  K.box([-0.2, deck, 0.062], [0.06, deck + 0.004, 0.134], DARK, 0.002);
  const tool = (x, paint, tip) => { K.x([[0, 0], [0.0062, 0.001], [0.0075, 0.012], [0.006, 0.026], [0.0074, 0.05], [0.0056, 0.056], [0, 0.056]], paint, x, [deck + 0.0066, 0.078], 16); K.x([[0, 0], [0.0021, 0], [0.0021, 0.07], [0.0012, 0.074], [0, 0.074]], tip, x + 0.056, [deck + 0.0066, 0.078], 10); };
  tool(-0.19, P.orange, P.steel); tool(-0.052, P.orange, P.steel);
  K.x([[0, 0], [0.0055, 0], [0.0055, 0.09], [0, 0.09]], P.graph, -0.19, [deck + 0.006, 0.1], 14); K.x([[0, 0], [0.0068, 0.002], [0.0068, 0.04], [0, 0.042]], P.copper, -0.1, [deck + 0.0066, 0.1], 18);
  K.add(tube([[-0.04, deck + 0.0056, 0.1], [0.02, deck + 0.0056, 0.1], [0.036, deck + 0.0056, 0.108], [0.03, deck + 0.0056, 0.12]], 0.0026, 20, 8), P.steel);
  // The place of the test at the right: a dark plate, its button is of its own (bench.mjs).
  K.box([0.078, deck, 0.062], [0.206, deck + 0.004, 0.134], P.graph, 0.002);
  K.mark(print('ПРОВЕРКА', {w: 320, h: 64, size: 50, bg: '#2c3238', fg: '#dfe7ec', weight: 700}), 0.066, 0.0132, [0.165, deck + 0.0046, 0.0755], 'y');
  return K.merge();
}
/** The lid in its own axes: zero on the hinge, the outer face up when it is shut, the far edge along +z. */
function upper() {
  const K = new Kit(), {w, d, lid} = CASE, hw = w / 2, D = d - 0.004;
  K.box([-hw, 0.002, -0.004], [hw, lid, D], SHELL, 0.014);
  for (const x of [-1, 1]) for (const z of [-1, 1]) corner(K, x, z, hw, d / 2, 0.007, lid + 0.0045, d / 2 - 0.004);
  // Two ribs and a plate on the top: one case stands on another.
  for (const x of [-0.135, 0.135]) K.box([x - 0.016, lid - 0.004, 0.05], [x + 0.016, lid + 0.005, D - 0.05], SHELL2, 0.003);
  K.box([-0.1, lid - 0.003, 0.09], [0.1, lid + 0.0025, 0.226], SHELL2, 0.002);
  K.add(pull(circle(0, 0, 0.026, 36), 0.0014, 0.0004), P.orange, {p: [-0.058, lid + 0.0032, 0.158], r: [PI / 2, 0, 0]});
  K.add(pull([[-0.013, -0.0035], [-0.0035, -0.0035], [-0.0035, -0.013], [0.0035, -0.013], [0.0035, -0.0035], [0.013, -0.0035], [0.013, 0.0035], [0.0035, 0.0035], [0.0035, 0.013], [-0.0035, 0.013], [-0.0035, 0.0035], [-0.013, 0.0035]], 0.0014, 0.0003), P.white, {p: [-0.058, lid + 0.0041, 0.158], r: [PI / 2, 0, PI / 4]});
  K.mark(print('ОРУЖИЕ', {w: 256, h: 60, size: 46, bg: '#bfc8ce', fg: '#1b2024', weight: 800}), 0.07, 0.0164, [0.03, lid + 0.0029, 0.144], 'y');
  K.mark(print('5,6 кг', {w: 256, h: 60, size: 44, bg: '#bfc8ce', fg: '#46525c', weight: 600}), 0.07, 0.0164, [0.03, lid + 0.0029, 0.17], 'y');
  // Latches: an orange lever each, over the lower half's hook.
  for (const x of [-0.155, 0.155]) { K.box([x - 0.024, 0.004, D - 0.002], [x + 0.024, 0.04, D + 0.007], P.graph, 0.003); K.box([x - 0.0185, -0.018, D + 0.005], [x + 0.0185, 0.031, D + 0.0135], P.orange, 0.0035); }
  // Inside: the frame of the screen.
  K.box([-hw + 0.014, -0.0015, 0.014], [hw - 0.014, 0.006, D - 0.012], DARK, 0.002);
  // Two barrels of the hinge.
  for (const x of [-0.13, 0.13]) K.x([[0, 0], [0.0075, 0], [0.0075, 0.07], [0, 0.07]], P.steel, x - 0.035, [0.002, -0.004], 16);
  return K.merge();
}
export const SCREEN = {w: 0.436, h: 0.27, at: [0, -0.0022, 0.161]};

addThing('microbench', (k) => { k.add(bbox(0.1, 0.05, 0.1, 0.01), THING.graph, {p: [0, 0.03, 0]}); return {size: [CASE.w + 0.01, CASE.h, CASE.d + 0.012], lid: {geo: bbox(0.1, 0.02, 0.1, 0.004), p: CASE.hinge}}; });
// Its two halves are of the bench's own kit: the model gets them, so its outline is right too.
dressThing('microbench', (group) => {
  const u = group.userData.thing, m = u?.model;
  if (!m) return;
  m.solid = u.body.geometry = once('microbench:lower', lower); m.lid.geo = u.lid.geometry = once('microbench:upper', upper);
  u.solid = solid(); u.hi = lit(); u.body.material = u.lid.material = u.solid;
});
// It hangs from its handle at the side, the flat of it along the leg.
addHold('microbench', {type: 'grip', R: 0.0118, p: CASE.handle, b: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], rest: {w: [0.285, -0.315, -0.40], q: handQ([-0.06, -0.97, -0.22], [0.99, -0.04, -0.10])}});

// ------------------------------------------------------------ weapons and parts as they are

/** A weapon without a passport is the factory's: it is drawn by its parts too, and has their length. */
const passport = (D, d) => (d.module?.parts ? d.module : {type: 'weapon', weapon: d.kind, parts: Object.fromEntries(Object.entries(D.forge.weapons[d.kind].factory).map(([s, id]) => [s, {id}]))});
/** A whole weapon as it lies: the same geometry as in arms/shapes.mjs and forge/sidearm.mjs. */
function wholeAsItLies(D, d) {
  const g = lieOf(d.kind) && wholeOf(D.forge, passport(D, d));
  return g && once(`lie:${d.kind}:${g.uuid}`, () => boxed(g.clone().applyMatrix4(lieOf(d.kind))));
}
/** The geometry of a folded weapon, of one in parts or without a passport, of a butt that was taken off, as it lies; null: the common drawing is right. */
function oddOf(d) {
  const D = data();
  if (!D) return null;
  if (d.kind === 'part') { const g = d.module?.type === 'piece' ? buttGeo(D, d) : null; return g && once(`lie:${g.uuid}`, () => flat(g)); }
  if (!lieOf(d.kind)) return null;
  if (!isOdd(D, d)) return d.module?.parts ? null : wholeAsItLies(D, d);
  const g = gunGeo(D, d);
  return g && once(`lie:${d.kind}:${g.uuid}`, () => boxed(g.clone().applyMatrix4(lieOf(d.kind))));
}
const boxed = (g) => { g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
const flat = (g) => { const x = boxed(g.clone().rotateY(PI / 2)); return boxed(x.translate(0, -x.boundingBox.min.y, 0)); };

/** Called first by the drawings of weapons and parts (arms/shapes.mjs, forge/sidearm.mjs): true when this one is ours. */
export function dressOdd(group, d) {
  const u = group.userData.thing, geo = u?.body ? oddOf(d) : null;
  if (geo) { u.body.geometry = geo; u.solid = solid(); u.hi = lit(); u.body.material = u.solid; u.odd = true; return true; }
  if (u?.odd) { u.odd = false; u.solid = u.hi = null; u.body.geometry = u.model.solid; litThing(group, false); }
  return false;
}
const BOXES = new WeakMap();
/** The true box of a geometry as it lies. */
function boxOf(g) {
  if (!g) return null;
  if (!BOXES.has(g)) { const b = g.boundingBox; BOXES.set(g, {size: [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], mid: [(b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2]}); }
  return BOXES.get(g);
}
/** A part of a weapon or of a module, as forge/sidearm.mjs lays it. */
function partAsItLies(d) {
  const D = data(), g = D && d.module?.type === 'part' ? wholeOf(D.forge, d.module) : null;
  return g && once(`flat:${g.uuid}`, () => flat(g));
}

/**
 * A unit of a weapon is carried as it is worked with: the fist round the bar
 * of it, its front end at the thumb, so it goes from its joint into the hand
 * and back without a turn. Everything else that is a part lies on the palm.
 */
const ON_PALM = {type: 'palm', p: [0, 0, 0], yaw: 0.5, R: 0, b: null, rest: null}, FISTS = new WeakMap();
const CARRY = {w: [0.215, -0.225, -0.335], q: handQ([-0.30, -0.76, -0.58], [0.95, -0.20, -0.23])};
const ALONG = [V(0.988, 0.118, 0.1), V(-0.021, 0.74, -0.672), V(-0.154, 0.662, 0.734)], UPRIGHT = [V(0.033, -0.504, 0.863), V(0.983, 0.172, 0.063), V(-0.181, 0.846, 0.501)];
function fistOf(d) {
  const D = data(), m = d.module, slot = m?.type === 'piece' ? 'stock' : m?.type === 'part' ? D?.forge.parts[m.part]?.slot : null, way = WAYS[slot];
  const geo = way && (m.type === 'piece' ? buttGeo(D, d) : wholeOf(D.forge, m));
  if (!geo) return ON_PALM;
  if (!FISTS.has(geo)) { const g = gripOf(slot, geo); FISTS.set(geo, {type: 'grip', p: [g[2], g[1] - geo.boundingBox.min.y, -g[0]], yaw: 0, R: way.R, b: slot === 'cell' ? UPRIGHT : ALONG, rest: CARRY}); }
  return FISTS.get(geo);
}
addHold('part', {...ON_PALM, fit(d) { Object.assign(this, fistOf(d)); }});

// The carbine lies as the other long ones do now, so its fist is where its grip is.
{ const p = V(0, -0.072, 0.058).applyMatrix4(LIE_OLD.carbine); addHold('carbine', {type: 'grip', R: 0.022, p: [p.x, p.y, p.z], b: [V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)], tool: true}); }

export function useThings(R) {
  setData({forge: R.data.forge, kit: R.data.gunkit});
  for (const kind of Object.keys(R.data.forge.weapons)) boxThing(kind, (d) => boxOf(oddOf(d) ?? wholeAsItLies(data(), d)));
  boxThing('part', (d) => boxOf(oddOf(d) ?? partAsItLies(d)));
}
