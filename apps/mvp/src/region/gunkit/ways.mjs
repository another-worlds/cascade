// How every unit of a weapon goes to its place and out of it: the one motion
// that its joint allows, the same in both directions. `t` 0 — in the hand
// before its place, 1 — locked. Offsets are in the weapon's own axes from the
// unit's seat; `ry` swings it about the upright, `rz` turns it about the bore,
// `tw` is how much the wrist turns with it.
import * as THREE from 'three';
import {ease} from './shapes.mjs';

const out = {p: new THREE.Vector3(), rx: 0, ry: 0, rz: 0, tw: 0};
const set = (x, y, z, ry = 0, rz = 0, tw = 0) => { out.p.set(x, y, z); out.rx = 0; out.ry = ry; out.rz = rz; out.tw = tw; return out; };

/**
 * `s` seconds of the motion, `R` the radius the fist closes on, `say` the
 * motion in words, `inf` the same after «держать E», `acc` and `gen` the unit
 * in a sentence («снимите ствол», «не хватает ствола»), `cues` [share, sound on the way in, sound on the way out].
 */
export const WAYS = {
  coil: {
    s: 0.8, R: 0.034, say: 'прижмите до щелчка', inf: 'прижать до щелчка', acc: 'катушку', gen: 'катушки', cues: [[0.88, 'gkCoil', 'gkFree']],
    at: (t) => set(-0.082 * (1 - ease(t / 0.5)) - 0.007 * (1 - ease((t - 0.6) / 0.28)), 0, 0),
  },
  barrel: {
    s: 0.95, R: 0.017, say: 'вдвиньте и поверните', inf: 'вдвинуть и повернуть', acc: 'ствол', gen: 'ствола', cues: [[0.12, 'gkBarrel', null], [0.94, 'gkLock', 'gkFree']],
    at: (t) => { const a = 1 - ease((t - 0.54) / 0.4); return set(0, 0, -0.175 * (1 - ease(t / 0.5)), 0, 1.05 * a, 1.05 * a - 0.5); },
  },
  muzzle: {
    s: 1.1, R: 0.02, say: 'наверните до упора', inf: 'навернуть до упора', acc: 'насадку', gen: 'насадки', cues: [[0.03, 'gkThread', 'gkThread'], [0.28, 'gkThread', 'gkThread'], [0.53, 'gkThread', 'gkThread'], [0.78, 'gkThread', 'gkThread'], [0.97, 'gkLock', 'gkFree']],
    at: (t) => {
      const u = Math.min(3.9999, Math.max(0, t) * 4), i = Math.floor(u), f = u - i, w = ease(f / 0.62), turned = (i + w) / 4;
      return set(0, 0, -0.03 * (1 - turned), 0, (1 - turned) * 6.2, f < 0.62 ? 0.6 - 1.2 * w : -0.6 + 1.2 * ease((f - 0.62) / 0.38));
    },
  },
  stock: {
    s: 1.05, R: 0.027, say: 'вставьте и защёлкните', inf: 'вставить и защёлкнуть', acc: 'приклад', gen: 'приклада', cues: [[0.3, 'gkTongue', null], [0.42, 'gkSwing', 'gkSwing'], [0.93, 'gkLatch', 'gkFree']],
    at: (t) => set(0, 0, 0.066 * (1 - ease(t / 0.36)), -1.05 * (1 - ease((t - 0.4) / 0.52))),
  },
  sight: {
    s: 0.7, R: 0.022, say: 'наденьте на планку', inf: 'надеть на планку', acc: 'прицел', gen: 'прицела', cues: [[0.52, 'gkTongue', null], [0.94, 'gkLatch', 'gkFree']],
    at: (t) => set(-0.03 * (1 - ease(t / 0.55)), 0.055 * (1 - ease(t / 0.55)), 0.016 * (1 - ease((t - 0.6) / 0.34))),
  },
  cell: {
    s: 0.45, R: 0.025, say: 'вставьте до щелчка', inf: 'вставить до щелчка', acc: 'ячейку', gen: 'ячейки', cues: [[0.86, 'armCellIn', 'armCellOut']],
    at: (t) => set(0, -0.135 * (1 - ease(t / 0.9)), 0),
  },
};
/** Where the fist takes a unit, from the unit's own zero (that of a barrel, a coil and a muzzle is on the bore). */
export function gripOf(slot, geo) {
  const b = geo.boundingBox, c = [0, 1, 2].map((i) => (b.min.getComponent(i) + b.max.getComponent(i)) / 2);
  if (slot === 'barrel') return [0, 0, Math.max(c[2], b.max.z - 0.125)];
  if (slot === 'muzzle' || slot === 'coil') return [0, 0, c[2]];
  if (slot === 'cell') return [c[0], b.min.y + 0.045, c[2]];
  return c;
}
/** The order in which a weapon goes together; out of it, the order in which it comes apart. */
export const ORDER = ['coil', 'barrel', 'muzzle', 'stock', 'sight', 'cell'], BACK = ['cell', 'muzzle', 'barrel', 'coil', 'stock', 'sight'];

const T = new THREE.Matrix4(), M = new THREE.Matrix4(), E = new THREE.Euler();
/** The matrix of a unit at `t` of its way: `seat` its place in the weapon, `axis` [x, y] of the bore from its own zero. */
export function wayM(slot, t, seat, axis, into) {
  const w = WAYS[slot].at(t);
  into.makeTranslation(seat[0] + w.p.x, seat[1] + w.p.y, seat[2] + w.p.z);
  if (w.ry) into.multiply(M.makeRotationFromEuler(E.set(0, w.ry, 0)));
  if (w.rz) into.multiply(T.makeTranslation(axis[0], axis[1], 0)).multiply(M.makeRotationFromEuler(E.set(0, 0, w.rz))).multiply(T.makeTranslation(-axis[0], -axis[1], 0));
  return w;
}
