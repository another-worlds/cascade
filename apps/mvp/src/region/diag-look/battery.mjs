// How the traction battery looks (nodes/battery.mjs is how it moves). Shut, it
// is a hatch of the vehicle: a dark frame that fills its bay in the body, a
// front in the vehicle's own paint flush with it, a handle in a dish. Drawn
// after the hatches of the Argo CSV-SM: skin, dark seam, one orange thing for
// the hand. Inside, the pale green of what is open.
import {slab, plateOf, heads, port, tube} from '../nodes/common.mjs';
import {L, bar, tag, grab} from './paint.mjs';

/** The frame with its sill: 0.505 × 0.445, from y −0.260 to 0.185; its face at z 0.034. */
export const FRAME = {w: 0.505, y0: -0.26, y1: 0.185, face: 0.034};
export function bezel(k) {
  slab(k, plateOf(0.505, 0.445, 0.022, 0, -0.0375), -0.05, 0.034, L.body, 0.004, [plateOf(0.454, 0.294, 0.012), plateOf(0.104, 0.062, 0.008, 0.17, -0.2175), plateOf(0.236, 0.034, 0.006, -0.085, -0.2175)]);
  k.box([-0.229, -0.149, -0.006], [0.229, 0.149, 0.001], L.bore);
  slab(k, plateOf(0.462, 0.302, 0.013), 0.0325, 0.0348, L.black, 0.0005, [plateOf(0.4535, 0.2935, 0.012)]); // the rubber round the front
  heads(k, [[-0.240, 0.171], [0.240, 0.171], [-0.240, -0.246], [0.240, -0.246]], 0.0338, 0.0052, L.iron);
  // The bases of the latches.
  for (const s of [-1, 1]) k.box([s * 0.2405 - 0.0105, -0.032, 0.028], [s * 0.2405 + 0.0105, 0.032, 0.0425], L.iron, 0.002);
  // The sill: slats that let the heat out, the seat of the service plug.
  k.box([-0.206, -0.238, 0.000], [0.036, -0.197, 0.006], L.black, 0.0005); for (let i = 0; i < 4; i++) k.box([-0.202, -0.2325 + i * 0.0088, 0.006], [0.032, -0.2285 + i * 0.0088, 0.0315], L.iron, 0.0008);
  k.box([0.116, -0.250, 0.000], [0.224, -0.185, 0.008], L.black, 0.001);
  for (const s of [-1, 1]) k.box([0.17 + s * 0.047 - 0.0015, -0.246, 0.032], [0.17 + s * 0.047 + 0.0015, -0.189, 0.0352], L.red, 0.0004);
  tag(k, 'РАЗЪЁМ', 0.052, 0.0125, 0.0805, -0.2175, 0.0345);
}
/** A latch; zero on its hinge, `s` the side; the right one carries the shield of the sockets. */
export function latch(k, s) {
  const x = (v) => -s * v;
  bar(k, [x(-0.008), -0.021, 0.000], [x(0.044), 0.021, 0.010], L.iron, 0.003); bar(k, [x(0.040), -0.023, 0.000], [x(0.062), 0.023, 0.0125], L.orange, 0.003);
  for (let i = 0; i < 3; i++) bar(k, [x(0.045 + i * 0.0055), -0.017, 0.012], [x(0.0475 + i * 0.0055), 0.017, 0.0138], L.cast, 0.0005);
  k.add(tube([[0, -0.027, 0.004], [0, 0.027, 0.004]], 0.0062, 2, 12), L.alloy);
  k.add(tube([[x(0.012), -0.015, -0.003], [x(0.050), -0.015, -0.004], [x(0.057), 0, -0.004], [x(0.050), 0.015, -0.004], [x(0.012), 0.015, -0.003]], 0.003, 24, 8), L.alloy);
  if (s < 0) return;
  slab(k, plateOf(0.086, 0.150, 0.010, -0.066, -0.005), -0.0015, 0.0045, L.coat, 0.0015); slab(k, plateOf(0.070, 0.134, 0.008, -0.066, -0.005), 0.0040, 0.0052, L.coat2, 0.0004);
}
/** The front of the cassette. */
export function front(k) {
  slab(k, plateOf(0.446, 0.286, 0.011), 0.004, 0.034, L.coat, 0.003, [plateOf(0.292, 0.058, 0.012, -0.028, 0.050), plateOf(0.130, 0.038, 0.005, 0.0725, 0.114)]);
  // The dish of the handle.
  slab(k, plateOf(0.292, 0.058, 0.012, -0.028, 0.050), 0.004, 0.010, L.black, 0.001); grab(k, -0.138, 0.082, 0.050, 0.010, 0.038);
  // The window of the charge: five bars behind a dark glass.
  k.box([0.008, 0.095, 0.022], [0.137, 0.133, 0.0325], L.bore, 0.001); for (let i = 0; i < 5; i++) k.box([0.0205 + i * 0.022, 0.1045, 0.031], [0.0365 + i * 0.022, 0.1235, 0.0340], L.off, 0.0005);
  tag(k, 'БАТАРЕЯ', 0.100, 0.0185, -0.140, 0.114, 0.034);
  // A pressed field below with the bed of the small print, a warning beside it.
  slab(k, plateOf(0.330, 0.100, 0.014, -0.040, -0.066), 0.0335, 0.0365, L.coat, 0.0015); k.box([-0.146, -0.1025, 0.0355], [0.014, -0.0675, 0.0371], L.ink, 0.0008);
  for (let i = 0; i < 7; i++) { const x = 0.030 + i * 0.0125; slab(k, [[x, -0.1005], [x + 0.006, -0.1005], [x + 0.0095, -0.0865], [x + 0.0035, -0.0865]], 0.0360, 0.0368, L.trim, 0.0002); }
  for (const y of [-0.034, -0.050]) k.box([-0.190, y - 0.0025, 0.0360], [0.108, y + 0.0025, 0.0372], L.coat2, 0.0004);
  // Under the shield of the right latch.
  slab(k, plateOf(0.072, 0.138, 0.008, 0.174, -0.005), 0.0325, 0.0344, L.petrol, 0.0005); port(k, 0.172, 0.022, 0.034, false, [0, 0.03]); port(k, 0.172, -0.062, 0.034, true, [0, 0.03]);
  bar(k, [-0.222, -0.028, 0.032], [-0.199, 0.028, 0.0365], L.iron, 0.0015); bar(k, [0.216, -0.028, 0.032], [0.2225, 0.028, 0.0365], L.iron, 0.0015); // what the latches bite into
}
export function bars(k) { for (let i = 0; i < 5; i++) k.box([0.0215 + i * 0.022, 0.1055, 0.0338], [0.0355 + i * 0.022, 0.1225, 0.0348], L.mint, 0.0004); }
/** The box behind the front: walls in primer, two rails. */
export function tray(k) {
  k.box([-0.2, -0.126, -0.335], [0.2, -0.118, 0.006], L.primer2, 0.002);
  for (const s of [-1, 1]) { k.box([s * 0.203 - 0.004, -0.126, -0.335], [s * 0.203 + 0.004, -0.045, 0.006], L.primer2, 0.002); k.box([s * 0.213 - 0.0055, -0.108, -0.335], [s * 0.213 + 0.0055, -0.094, 0.0], L.alloy, 0.001); }
  k.box([-0.2, -0.126, -0.338], [0.2, -0.03, -0.331], L.primer2, 0.002); k.box([-0.196, -0.118, -0.33], [0.196, -0.114, 0.004], L.pit, 0.001);
}
/** The plug on its cable: what cuts the power is red. */
export function plug(k) {
  k.box([-0.039, -0.021, 0.0], [0.039, 0.021, 0.026], L.red, 0.005); k.box([-0.043, -0.0255, 0.008], [0.043, 0.0255, 0.016], L.cast, 0.003);
  k.add(tube([[-0.027, 0, 0.024], [-0.027, 0, 0.034], [-0.020, 0, 0.040], [0.020, 0, 0.040], [0.027, 0, 0.034], [0.027, 0, 0.024]], 0.0062, 30, 10), L.red);
  for (const s of [-1, 0, 1]) k.box([s * 0.02 - 0.004, -0.01, -0.022], [s * 0.02 + 0.004, 0.01, 0.001], L.copper, 0.001);
}
