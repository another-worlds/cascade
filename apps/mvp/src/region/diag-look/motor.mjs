// How the drive block looks (nodes/motor.mjs is how it moves). It stands in a
// bay under the bed, between the lamps: a dark casting, in it the round breech
// in bare iron, one orange arm. Drawn after the stern of the Argo CSV-SM:
// hatches and a grille side by side under the bed, within the line of the
// bumper, dark on dark, small print beside each.
import {THREE, PI, slab, plateOf, heads, port, lathe, cyl, tube, pull, circle, lerp} from '../nodes/common.mjs';
import {L, bar, tag} from './paint.mjs';

/** The breech: its middle and radius; the face of the housing. */
export const BX = 0.115, BY = 0, R = 0.135, D = 0.092;
/** The flap over the sockets and the gauge: their middles. */
export const FLAP = [-0.155, -0.085], DIAL = [-0.155, 0.094];
/** The housing: 0.676 × 0.344, x from −0.372 to 0.304. */
export const FRAME = {x0: -0.372, x1: 0.304, y0: -0.172, y1: 0.172, face: 0.092};
const sector = (r0, r1, a0, a1, n = 8) => { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push([r1 * Math.cos(a), r1 * Math.sin(a)]); } for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n); p.push([r0 * Math.cos(a), r0 * Math.sin(a)]); } return p; };

export function housing(k) {
  slab(k, plateOf(0.592, 0.344, 0.022, 0.008, 0), -0.05, D, L.body, 0.005, [circle(BX, BY, R, 48)]);
  slab(k, plateOf(0.676, 0.344, 0.022, -0.034, 0), -0.05, 0.028, L.body, 0.004, [circle(BX, BY, R, 48)]);
  // The threads of the bore stand in four sectors; the floor is dark.
  k.z([[0, 0], [R + 0.004, 0], [R + 0.004, 0.003], [0, 0.003]], L.pit, 0.0, [BX, BY], 44);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.add(pull(sector(R - 0.008, R + 0.002, i * PI / 2 + 0.1, i * PI / 2 + PI / 4 - 0.02), 0.007, 0.0015), L.iron, {p: [BX, BY, 0.026 + j * 0.016]});
  k.z([[R + 0.001, 0], [R + 0.014, 0], [R + 0.014, 0.004], [R + 0.010, 0.007], [R + 0.001, 0.007]], L.iron, D - 0.002, [BX, BY], 56);
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * PI * 2, x = BX + (R + 0.0215) * Math.cos(a), y = (R + 0.0215) * Math.sin(a); if (x < 0.262 && x > -0.022) k.z([[0, 0], [0.0048, 0], [0.0048, 0.003], [0, 0.0038]], L.iron, D - 0.0005, [x, y], 6); }
  // The left field: the gauge above, the box of the flap below, a pressed line between.
  slab(k, plateOf(0.228, 0.322, 0.014, -0.157, 0), D - 0.003, D + 0.0016, L.body, 0.0012);
  k.box([-0.262, 0.0165, D + 0.0008], [-0.052, 0.0195, D + 0.0024], L.black, 0.0004);
  { const [x, y] = FLAP; slab(k, plateOf(0.212, 0.142, 0.009, x, y), D - 0.004, D + 0.003, L.petrol, 0.001); for (const s of [-1, 1]) { k.box([x + s * 0.1025 - 0.003, y - 0.069, D], [x + s * 0.1025 + 0.003, y + 0.069, D + 0.010], L.black, 0.001); k.box([x - 0.1, y + s * 0.0675 - 0.003, D], [x + 0.1, y + s * 0.0675 + 0.003, D + 0.010], L.black, 0.001); } port(k, x - 0.056, y, D + 0.003, false); port(k, x + 0.03, y, D + 0.003, true); }
  tag(k, 'ТЯГА', 0.044, 0.0145, -0.078, 0.150, D + 0.0018);
  // Where the arm stands: two ticks beside the ring.
  for (const [a, c] of [[-0.42, L.white], [0.72, L.trim]]) { bar(k, [0.1555, -0.0022, 0], [0.1655, 0.0022, 0.0016], c, 0.0004); const g = k.list.pop(); g.rotateZ(a); g.translate(BX, BY, D); k.list.push(g); }
  // The hinge of the block at the right.
  k.box([0.262, -0.042, 0.02], [0.300, 0.042, D + 0.008], L.iron, 0.004); k.add(cyl(0.0095, 0.11, 0.002, 18), L.alloy, {p: [0.292, -0.055, D + 0.014]});
  // The knife switch stands lower, in the shelter of the housing's edge.
  slab(k, plateOf(0.064, 0.296, 0.010, -0.332, 0), 0.0265, 0.0305, L.black, 0.001);
  for (const y of [0.085, -0.045]) { k.box([-0.352, y - 0.015, 0.029], [-0.312, y + 0.015, 0.034], L.copper, 0.002); for (const s of [-1, 1]) k.box([-0.332 + s * 0.0075 - 0.002, y - 0.0125, 0.033], [-0.332 + s * 0.0075 + 0.002, y + 0.0125, 0.058], L.copper, 0.001); }
  for (const y of [-0.088, -0.100, -0.112]) k.box([-0.352, y - 0.0025, 0.0300], [-0.312, y + 0.0025, 0.0318], L.trim, 0.0004);
}
/** The gauge; zero in its middle: light marks on a dark face, as on the driver's screens. */
export function gauge(k) {
  k.z([[0.031, 0.004], [0.036, 0], [0.050, 0], [0.054, 0.004], [0.054, 0.016], [0.050, 0.020], [0.046, 0.0195], [0.045, 0.011], [0, 0.011]], L.iron, D - 0.002, [0, 0], 48);
  k.z([[0, 0], [0.0445, 0], [0.0445, 0.0012], [0, 0.0012]], L.bore, D + 0.009, [0, 0], 44);
  for (let i = 0; i < 9; i++) { const a = PI * (1.12 - i * 0.155); k.box([0.032, -0.0014, D + 0.01], [0.041, 0.0014, D + 0.0116], i > 6 ? L.red : L.white, 0.0003); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
}
export function needle(k) { k.box([-0.0016, -0.009, 0], [0.0016, 0.036, 0.0016], L.orange, 0.0004); k.z([[0, 0], [0.0052, 0], [0.0052, 0.003], [0, 0.004]], L.iron, 0, [0, 0], 18); }
/** The flap of the sockets in the vehicle's paint, on its hinge below. */
export function flap(k) {
  slab(k, plateOf(0.196, 0.126, 0.008, 0, 0.067), 0, 0.006, L.coat, 0.002); k.add(cyl(0.005, 0.18, 0.001, 14), L.iron, {p: [0.09, 0, 0.002], r: [0, 0, PI / 2]});
  k.box([-0.089, 0.0315, 0.0052], [0.089, 0.0685, 0.0066], L.ink, 0.0006); k.box([-0.030, 0.114, 0.005], [0.030, 0.128, 0.015], L.orange, 0.003);
  for (const x of [-0.074, -0.062, 0.062, 0.074]) k.box([x - 0.0035, 0.086, 0.0052], [x + 0.0035, 0.106, 0.0064], L.coat2, 0.0004);
}
/** The knife switch: two copper blades and a red grip, on a hinge below. */
export function knife(k) {
  k.add(cyl(0.0052, 0.04, 0.001, 14), L.iron, {p: [0.02, 0, 0], r: [0, 0, PI / 2]}); k.box([-0.0042, -0.006, -0.006], [0.0042, 0.142, 0.006], L.copper, 0.0015);
  k.box([-0.022, 0.144, -0.0075], [0.022, 0.156, 0.0075], L.cast, 0.003); k.box([-0.0055, 0.134, -0.0075], [0.0055, 0.148, 0.0075], L.cast, 0.002);
  k.add(lathe([[0, 0], [0.0105, 0], [0.0125, 0.007], [0.0115, 0.028], [0.0135, 0.042], [0.0105, 0.050], [0, 0.052]], 22), L.red, {p: [0, 0.154, 0]});
}
export function carrier(k) { k.box([0.112, -0.028, D + 0.004], [0.182, 0.028, D + 0.016], L.cast, 0.004); k.z([[0.107, 0], [0.12, 0], [0.12, 0.012], [0.107, 0.012]], L.cast, D + 0.006, [0, 0], 48); }
/** The breech block with its arm. */
export function block(k) {
  k.z([[0, 0], [0.104, 0], [0.108, 0.004], [0.108, D - 0.016], [0.108, D + 0.004]], L.alloy, 0.012, [0, 0], 48);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.add(pull(sector(0.106, R - 0.0025, i * PI / 2 + 0.12 + PI / 4 + 0.63, i * PI / 2 + PI / 2 + 0.55), 0.007, 0.0015), L.alloy, {p: [0, 0, 0.026 + j * 0.016]});
  // Its face: iron, a sunk ring of slots, a boss.
  k.z([[0, 0.0], [R - 0.003, 0.0], [R - 0.003, 0.008], [R - 0.009, 0.013], [0.104, 0.014], [0.099, 0.009], [0.076, 0.009], [0.071, 0.014], [0.048, 0.014], [0.044, 0.010], [0, 0.010]], L.iron, D + 0.004, [0, 0], 56);
  for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * PI * 2; k.box([0.0785, -0.0038, D + 0.0115], [0.0970, 0.0038, D + 0.0142], L.black, 0.0008); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
  // The arm with its knob.
  k.add(pull([[-0.036, -0.012], [0.040, -0.0155], [0.128, -0.0115], [0.128, 0.0115], [0.040, 0.0155], [-0.036, 0.012]], 0.017, 0.004), L.cast, {p: [0, 0, D + 0.0255]}); k.box([0.046, -0.0125, D + 0.0325], [0.122, 0.0125, D + 0.0365], L.orange, 0.0015);
  k.add(tube([[0.115, 0, D + 0.027], [0.15, 0, D + 0.034], [0.178, 0, D + 0.05]], 0.0105, 14, 16), L.cast); k.add(new THREE.SphereGeometry(0.0205, 24, 16), L.orange, {p: [0.186, 0, D + 0.056]});
  k.z([[0, 0], [0.028, 0], [0.028, 0.006], [0.023, 0.010], [0, 0.010]], L.iron, D + 0.034, [0, 0], 34); k.z([[0, 0], [0.011, 0], [0.011, 0.006], [0, 0.006]], L.alloy, D + 0.043, [0, 0], 6);
  // The inner side: brass contacts and a mark.
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + 0.6; k.add(cyl(0.013, 0.016, 0.002, 18), L.brass, {p: [0.058 * Math.cos(a), 0.058 * Math.sin(a), 0.014], r: [-PI / 2, 0, 0]}); }
  k.add(lathe([[0.075, 0], [0.09, 0], [0.09, 0.003], [0.075, 0.003]], 40), L.copper, {p: [0, 0, 0.013], r: [-PI / 2, 0, 0]});
}
