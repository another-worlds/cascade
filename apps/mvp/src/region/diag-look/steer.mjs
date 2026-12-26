// How the steering drive looks (nodes/steer.mjs is how it moves). It lies in
// the channel of the bumper as a winch does: a lip of the body over it, a guard
// under it, nothing of it before them. Bare iron and a polished rod; the guard
// carries the name and the small print where the eyes meet it from above.
import {PI, DEG, slab, plateOf, heads, port, lathe, pullRing} from '../nodes/common.mjs';
import {L, bar, tag} from './paint.mjs';

/** The rod's height over the beam; half the sleeve's length; which way the stud is drawn: from the vertical to the person. */
export const RZ = 0.082, HALF = 0.142, STUD = 64 * DEG;
/** The guard: half its length, its height and its lean, where the small print lies on it. */
export const GUARD = {w: 0.300, y: -0.0835, z: 0.139, lean: -0.62, print: 0.056};
export function beam(k) {
  slab(k, plateOf(0.93, 0.105, 0.012), -0.05, 0.016, L.body, 0.004); heads(k, [[-0.43, 0.036], [-0.43, -0.036], [0.43, 0.036], [0.43, -0.036]], 0.016, 0.005, L.iron);
  for (const s of [-1, 1]) {
    k.box([s * 0.4 - 0.036, -0.052, 0.0], [s * 0.4 + 0.036, 0.052, 0.124], L.cast, 0.010);
    k.x([[0.0, 0], [0.032, 0], [0.034, 0.003], [0.034, 0.012], [0.028, 0.016], [0, 0.016]], L.iron, s < 0 ? -0.366 : 0.350, [0, RZ], 34);
    k.box([s * 0.4 - 0.0375, -0.030, 0.030], [s * 0.4 + 0.0375, 0.030, 0.048], L.iron, 0.003);
  }
  slab(k, plateOf(0.070, 0.092, 0.008, -0.4, 0), 0.1225, 0.1245, L.petrol, 0.0006); port(k, -0.415, 0.021, 0.124, false, [0.03, 0]); port(k, -0.415, -0.021, 0.124, true, [0.03, 0]);
  heads(k, [[0.374, 0.041], [0.426, 0.041], [0.374, -0.041], [0.426, -0.041]], 0.1235, 0.0045, L.iron);
  // The rod: polished on the left where the sleeve goes, a cradle on the right.
  k.x([[0, 0], [0.0205, 0], [0.0205, 0.405], [0, 0.405]], L.titan, -0.36, [0, RZ], 32); k.x([[0, 0], [0.0205, 0], [0.0205, 0.105], [0, 0.105]], L.titan, 0.25, [0, RZ], 32);
  k.box([0.045, -0.034, 0.016], [0.255, 0.034, RZ - 0.012], L.primer2, 0.004); for (const x of [0.066, 0.226]) k.box([x - 0.011, -0.03, 0.03], [x + 0.011, 0.03, RZ + 0.002], L.alloy, 0.003);
  k.box([-0.034, -0.026, 0.016], [0.03, 0.026, 0.05], L.primer, 0.003); for (const y of [-0.0125, 0.0125]) for (const x of [-0.021, 0.017]) k.box([x - 0.005, y - 0.002, 0.048], [x + 0.005, y + 0.002, 0.068], L.copper, 0.001);
  // The guard under the rod on two arms.
  for (const s of [-1, 1]) bar(k, [s * 0.128 - 0.011, -0.102, -0.03], [s * 0.128 + 0.011, -0.078, 0.128], L.body, 0.004);
  const g = new k.constructor(); slab(g, plateOf(GUARD.w, 0.044, 0.010), -0.012, 0, L.body, 0.003); g.box([-0.018, -0.0155, -0.002], [0.130, 0.0155, 0.0012], L.ink, 0.0006); tag(g, 'РУЛЬ', 0.056, 0.0185, -0.088, 0, 0.0002); g.all({p: [0, GUARD.y, GUARD.z], r: [GUARD.lean, 0, 0]}); k.take(g);
}
/** The small hatch over the sockets; zero on its hinge. */
export function hatch(k) {
  slab(k, plateOf(0.074, 0.096, 0.008, 0.037, 0), 0, 0.005, L.coat2, 0.002); for (const y of [-0.045, 0.045]) k.box([0.002, y - 0.0025, -0.0075], [0.072, y + 0.0025, 0.001], L.black, 0.0008); k.box([0.0685, -0.045, -0.0075], [0.0735, 0.045, 0.001], L.black, 0.0008);
  k.add(lathe([[0, -0.042], [0.0045, -0.042], [0.0045, 0.042], [0, 0.042]], 14), L.iron); k.box([0.056, -0.018, 0.004], [0.069, 0.018, 0.0125], L.orange, 0.0025);
  for (const y of [-0.030, 0.030]) k.box([0.014, y - 0.0025, 0.0045], [0.046, y + 0.0025, 0.0056], L.body, 0.0003);
}
/** The sleeve: zero in its middle on the rod. */
export function sleeve(k) {
  k.x([[0.0215, 0.0], [0.049, 0], [0.054, 0.005], [0.054, 0.028], [0.0505, 0.032], [0.0505, 0.252], [0.054, 0.256], [0.054, 0.279], [0.049, 0.284], [0.0215, 0.284]], L.iron, -HALF, [0, 0], 48);
  for (const x of [-HALF + 0.0125, HALF - 0.0205]) k.x([[0.0538, 0], [0.0548, 0.001], [0.0548, 0.007], [0.0538, 0.008]], L.orange, x, [0, 0], 48);
  for (let i = 0; i < 9; i++) k.x([[0.0503, 0], [0.0530, 0.0012], [0.0530, 0.0060], [0.0503, 0.0072]], L.cast, -0.046 + i * 0.0142, [0, 0], 44);
  for (const s of [-1, 1]) k.x([[0.0215, 0], [0.034, 0], [0.034, 0.004], [0.0215, 0.004]], L.black, s < 0 ? -HALF - 0.0035 : HALF - 0.0005, [0, 0], 34);
  const b = new k.constructor(); b.add(lathe([[0, 0], [0.0155, 0], [0.0155, 0.011], [0.0125, 0.015], [0, 0.015]], 26), L.cast, {p: [-0.088, 0.046, 0]}); b.all({r: [STUD, 0, 0]}); k.take(b);
}
/** The stud with its ring; it stands along y in its own frame. */
export function stud(k) { k.add(lathe([[0, -0.05], [0.0062, -0.049], [0.0075, -0.045], [0.0075, 0], [0.0125, 0.001], [0.0125, 0.01], [0.009, 0.013], [0, 0.013]], 22), L.alloy); pullRing(k, [0, 0.0285, 0], 0.0175, 0.0034); }
export function collar(k) { k.x([[0.0225, 0.0], [0.031, 0], [0.033, 0.002], [0.033, 0.016], [0.031, 0.018], [0.0225, 0.018]], L.alloy, -0.009, [0, 0], 34); k.box([-0.0075, 0.026, -0.0085], [0.0075, 0.057, 0.0085], L.orange, 0.003); k.box([-0.0085, 0.052, -0.0095], [0.0085, 0.06, 0.0095], L.cast, 0.0025); }
/** The nut of the cable: what cuts the power is red. */
export function plug(k) {
  k.x([[0, 0], [0.030, 0], [0.032, 0.003], [0.032, 0.028], [0.030, 0.031], [0.0205, 0.032], [0.0205, 0.044], [0.013, 0.051], [0, 0.051]], L.red, 0, [0, 0], 36);
  for (let i = 0; i < 14; i++) { k.box([0.004, -0.0024, 0.0305], [0.027, 0.0024, 0.0345], L.red, 0.001); const g = k.list.pop(); g.rotateX(i / 14 * PI * 2); k.list.push(g); }
  k.x([[0, 0], [0.024, 0], [0.024, 0.016], [0, 0.016]], L.cast, -0.015, [0, 0], 26); for (let i = 0; i < 5; i++) k.x([[0, 0], [0.0026, 0], [0.0026, 0.011], [0, 0.011]], L.brass, -0.025, [0.012 * Math.cos(i / 5 * PI * 2), 0.012 * Math.sin(i / 5 * PI * 2)], 8);
  k.box([0.008, 0.0315, -0.003], [0.024, 0.0352, 0.003], L.white, 0.0008);
}
export const mouth = (k) => k.x([[0.0265, 0], [0.034, 0], [0.034, 0.012], [0.0265, 0.012], [0.0265, 0]], L.iron, 0.434, [0, RZ], 34);
