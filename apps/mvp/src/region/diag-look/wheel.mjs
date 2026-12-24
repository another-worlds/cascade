// How the drive in a wheel looks (nodes/wheel.mjs is how it moves). It lies in
// the dish of the wheel, a finger behind the plane of the tyre: the wheel turns
// round it. A cap in the metal of the rims, a dark can, one short orange bar.
// Drawn after the hubs of the Tumbril Cyclone (a plain dark drum inside an open
// wheel) and of the Argo CSV-SM (deep in the rim, an arm beside it).
import {THREE, PI, plateOf, slab, heads, cyl, tube, pull, circle} from '../nodes/common.mjs';
import {L, bar, tag} from './paint.mjs';

/** The can's radius; what stands beside it reaches so far from the middle; the farthest thing before its plane. */
export const FRAME = {r: 0.185, reach: 0.236, out: 0.076};
/** The seat of the red key: its middle and its face. */
export const KEY = [0.160, -0.132, 0.016];
export function can(k) {
  k.z([[0.158, -0.09], [0.166, -0.09], [0.166, 0.034], [0.162, 0.039], [0.158, 0.039], [0.158, -0.09]], L.cast, 0, [0, 0], 56);
  k.z([[0.166, -0.09], [0.185, -0.085], [0.185, 0.004], [0.179, 0.012], [0.166, 0.014]], L.body, 0, [0, 0], 56);
  k.z([[0, 0], [0.159, 0], [0.159, 0.003], [0, 0.003]], L.bore, -0.05, [0, 0], 40);
  const at = []; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2; if (i !== 7) at.push([0.1735 * Math.cos(a), 0.1735 * Math.sin(a)]); }
  heads(k, at, 0.0125, 0.0045, L.iron);
  // The arm of the cap at the left, the seat of the key at the right below.
  k.box([-0.206, -0.026, -0.004], [-0.162, 0.026, 0.026], L.body, 0.005); k.add(cyl(0.0085, 0.066, 0.002, 18), L.alloy, {p: [-0.196, -0.033, 0.034]});
  slab(k, plateOf(0.074, 0.066, 0.014, KEY[0], KEY[1]), -0.010, KEY[2], L.body, 0.004);
  k.z([[0.0, 0], [0.022, 0], [0.022, 0.003], [0.017, 0.005], [0.0, 0.005]], L.iron, KEY[2] - 0.001, [KEY[0], KEY[1]], 26); k.box([KEY[0] - 0.003, KEY[1] - 0.012, KEY[2] + 0.003], [KEY[0] + 0.003, KEY[1] + 0.012, KEY[2] + 0.0046], L.bore, 0.0004);
}
export function iris(k) {
  k.z([[0.119, 0.002], [0.122, 0], [0.153, 0], [0.156, 0.003], [0.156, 0.009], [0.153, 0.012], [0.122, 0.012], [0.119, 0.010], [0.119, 0.002]], L.primer2, 0, [0, 0], 60);
  for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; k.box([0.147, -0.0022, 0.0105], [0.1545, 0.0022, 0.0132], L.iron, 0.0005); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
  k.add(tube([[0.132, 0, 0.009], [0.132, 0, 0.018], [0.132, 0, 0.024]], 0.0100, 6, 16), L.orange); k.add(new THREE.SphereGeometry(0.0125, 18, 12), L.orange, {p: [0.132, 0, 0.025]});
}
/** The cap: the rim of its edge stays plain, there soot and grease tell what is wrong. */
export function cap(k) {
  k.z([[0, 0.012], [0.148, 0.012], [0.157, 0.008], [0.157, 0.022], [0.150, 0.030], [0.104, 0.032], [0.098, 0.022], [0, 0.021]], L.rim, 0, [0, 0], 60);
  k.z([[0, 0], [0.0975, 0], [0.0975, 0.0012], [0, 0.0012]], L.body, 0.0210, [0, 0], 48);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * PI / 2; k.box([0.146, -0.016, -0.004], [0.158, 0.016, 0.016], L.iron, 0.002); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
  // The bar in the dish.
  bar(k, [-0.092, -0.0125, 0.0215], [0.092, 0.0125, 0.0335], L.cast, 0.004); for (const s of [-1, 1]) bar(k, [s * 0.048, -0.0105, 0.0320], [s * 0.088, 0.0105, 0.0375], L.orange, 0.002);
  k.z([[0, 0], [0.021, 0], [0.021, 0.005], [0.017, 0.008], [0, 0.008]], L.iron, 0.0315, [0, 0], 30); k.z([[0, 0], [0.008, 0], [0.008, 0.003], [0, 0.003]], L.alloy, 0.0390, [0, 0], 6);
  tag(k, 'ПРИВОД', 0.066, 0.0135, 0, 0.0545, 0.0224); k.box([-0.063, -0.0755, 0.0215], [0.063, -0.0495, 0.0230], L.ink, 0.0005);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.z([[0, 0], [0.0035, 0], [0.0035, 0.002], [0, 0.0026]], L.iron, 0.0312, [0.127 * Math.cos((i - 1) * 0.5 + (s < 0 ? PI : 0)), 0.127 * Math.sin((i - 1) * 0.5 + (s < 0 ? PI : 0))], 6);
}
/** The red key, drawn along z from the hole. */
export function key(k) {
  k.z([[0, 0], [0.0062, 0], [0.0062, 0.048], [0, 0.048]], L.alloy, -0.042, [0, 0], 16); k.box([-0.003, -0.011, -0.042], [0.003, 0.011, -0.016], L.alloy, 0.001);
  k.z([[0, 0], [0.012, 0], [0.012, 0.009], [0, 0.009]], L.cast, 0.003, [0, 0], 22);
  k.add(pull(circle(0, 0, 0.0245, 26).map(([x, y]) => [x * 0.62 + 0.0025, y]), 0.0095, 0.0025, [circle(0, 0, 0.0125, 20).map(([x, y]) => [x * 0.55 + 0.0035, y])]), L.red, {p: [0, 0, 0.022], r: [0, PI / 2, 0]});
}
