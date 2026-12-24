// How the cooling loop looks (nodes/cooler.mjs is how it moves). Each function
// draws one node of docs/tasks/2026-12-24-cooler-and-kit-parts.md into a Kit,
// in the node's own frame, before the scale: the places, the sizes and the
// handles are the list's, only the look is made here. Whole and broken are
// one shape. Drawn after the power plants and the coolers of Star Citizen: a
// heavy frame with cast corners, one small lamp, hairpins of pipe at the sides.
import {THREE, PI, slab, plateOf, heads, name, lathe, cyl, ring, tube, circle, handle, flat, pull} from '../nodes/common.mjs';
import {L, bar, corner, pipe, words} from './paint.mjs';

const PIPE = 0.0085, FX = -0.11, FY = 0.036, SX = 0.11, SY = -0.075, UX = 0.138, UY = 0.06, PX = -0.055, PY = -0.078, GY = -0.225;
/** A clamp that holds a pipe down: along x, or along y. */
const clamp = (k, x, y, z, up) => { const a = up ? [0.014, 0.0045] : [0.0045, 0.014]; k.box([x - a[0], y - a[1], z - 0.009], [x + a[0], y + a[1], z + 0.0098], L.steel, 0.002); };

/** The frame, the well with its pipes and the pump, the nests of the units, the valve block with the glass's holders. */
export function base(k) {
  // The frame: one plate, four cast corners, the raised seat of the wing.
  slab(k, plateOf(0.67, 0.487, 0.05, 0, -0.0365), -0.05, 0.022, L.frame, 0.005, [plateOf(0.485, 0.29, 0.016)]);
  slab(k, plateOf(0.496, 0.345, 0.02), 0.015, 0.060, L.frame, 0.003, [plateOf(0.476, 0.29, 0.014)]);
  for (const s of [-1, 1]) for (const t of [-1, 1]) corner(k, s * 0.338, t > 0 ? 0.210 : -0.283, s, t, 0.072, -0.05, 0.034);
  for (let i = 0; i < 9; i++) k.box([-0.206 + i * 0.047, 0.1845, 0.0205], [-0.170 + i * 0.047, 0.1925, 0.0226], L.bore, 0.0008);
  for (const s of [-1, 1]) bar(k, [s * 0.2495, -0.160, 0.020], [s * 0.2655, -0.132, 0.0385], L.cast, 0.003); // the feet of the struts, which lie beside the seat
  for (const x of [-0.17, 0, 0.17]) k.x([[0, 0], [0.011, 0], [0.011, 0.075], [0, 0.075]], L.gun, x - 0.0375, [0.162, 0.062], 18);
  // The well: primer on its walls, a line of light under its upper edge.
  k.box([-0.2425, -0.145, 0], [0.2425, 0.145, 0.002], L.pit, 0.0005);
  slab(k, plateOf(0.4758, 0.2898, 0.014), 0.001, 0.0575, L.primer, 0.0006, [plateOf(0.4700, 0.2840, 0.012)]);
  k.box([-0.19, 0.134, 0.040], [0.19, 0.1405, 0.050], L.light, 0.001);
  // The tray with a nest of its own shape for every unit: an empty one is seen.
  slab(k, plateOf(0.4695, 0.2835, 0.012), 0.001, 0.0105, L.primer2, 0.002, [plateOf(0.172, 0.066, 0.01, FX, FY), circle(PX, PY, 0.0525, 28), plateOf(0.14, 0.054, 0.008, SX, SY), circle(UX, UY, 0.0335, 26)]);
  for (const s of [-1, 1]) { // the saddles of the filter, a brass mouth in each
    bar(k, [FX + s * 0.0785, FY - 0.027, 0.002], [FX + s * 0.0875, FY + 0.027, 0.034], L.cast, 0.003); k.x([[0, 0], [0.0125, 0], [0.0125, 0.006], [0, 0.006]], L.brass, s < 0 ? FX - 0.0815 : FX + 0.0755, [FY, 0.031], 18);
  }
  k.z([[0.017, 0], [0.024, 0], [0.024, 0.010], [0.017, 0.010], [0.017, 0]], L.brass, 0.002, [UX, UY], 26); k.z([[0, 0], [0.007, 0], [0.007, 0.010], [0, 0.0105]], L.brass, 0.002, [UX, UY], 16);
  for (const s of [-1, 1]) k.box([SX + s * 0.018 - 0.0035, SY - 0.012, 0.002], [SX + s * 0.018 + 0.0035, SY + 0.012, 0.009], L.brass, 0.001);
  k.z([[0, 0], [0.0115, 0], [0.0115, 0.010], [0.0085, 0.013], [0.0085, 0.021], [0.007, 0.0225], [0, 0.0225]], L.cast, 0.002, [SX + 0.05, SY + 0.05], 20); // where the sensor's cord is plugged
  // The loop as it runs: the left valve, twice along the top, the filter, the pump, the sensor, the right valve.
  const run = (pts, rad) => k.add(pipe(pts, PIPE, rad), L.copper);
  run([[-0.2265, -0.143, 0.0195], [-0.2265, 0.1225, 0.0195], [0.2, 0.1225, 0.0195], [0.2, 0.1005, 0.0195], [-0.2065, 0.1005, 0.0195], [-0.2065, 0.036, 0.031], [-0.190, 0.036, 0.031]], 0.02);
  run([[-0.030, 0.036, 0.031], [0.004, 0.036, 0.031], [0.004, -0.030, 0.044], [-0.046, -0.071, 0.050]], 0.02);
  run([[-0.016, -0.1165, 0.0245], [0.016, -0.1165, 0.0265], [0.026, -0.075, 0.030], [0.046, -0.075, 0.030]], 0.018);
  run([[0.1745, -0.075, 0.030], [0.2155, -0.075, 0.029], [0.2155, -0.143, 0.0195]], 0.022);
  for (const x of [-0.2265, 0.2155]) k.add(ring(0.0078, 0.0122, 0.014, 0.0012, 20), L.brass, {p: [x, -0.143, 0.0195]}); // the way out to the valves
  for (const x of [-0.09, 0.06]) k.box([x - 0.0045, 0.0915, 0.010], [x + 0.0045, 0.1315, 0.0292], L.steel, 0.002);
  // A tap on the pipe, its cord goes to the diagnostic panel (panel.mjs) that stands left of the pump.
  k.add(ring(0.0080, 0.0118, 0.016, 0.0012, 18), L.cast, {p: [-0.2265, -0.038, 0.0195]}); k.add(pipe([[-0.2165, -0.030, 0.0195], [-0.2070, -0.030, 0.0195], [-0.2040, -0.030, 0.0190], [-0.1960, -0.030, 0.0190]], 0.0028, 0.004, 7), L.gum);
  clamp(k, -0.2265, 0, 0.0195, true); clamp(k, 0.2155, -0.122, 0.0205, true);
  // The pump: ribbed, the inlet in its middle, the outlet along its rim.
  k.z([[0, 0], [0.0495, 0], [0.0495, 0.012], [0.046, 0.0145], [0.046, 0.026], [0.041, 0.031], [0.021, 0.0335], [0.0185, 0.042], [0, 0.042]], L.cast, 0.002, [PX, PY], 36);
  k.z([[0.0125, 0], [0.0165, 0], [0.0165, 0.007], [0.0125, 0.007], [0.0125, 0]], L.brass, 0.0425, [PX, PY], 22); k.z([[0, 0], [0.0128, 0], [0.0128, 0.012], [0.0098, 0.0155], [0, 0.0155]], L.brass, 0.0425, [PX, PY], 22);
  k.x([[0, 0], [0.0095, 0], [0.0122, 0.003], [0.0122, 0.024], [0.0134, 0.0255], [0.0134, 0.0315], [0.0120, 0.033], [0, 0.033]], L.cast, -0.044, [-0.1165, 0.0245], 22);
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * PI; k.add(new THREE.BoxGeometry(0.018, 0.0032, 0.016), L.gun, {p: [PX + 0.035 * Math.cos(a), PY + 0.035 * Math.sin(a), 0.0285], r: [0, 0, a]}); }
  // The cord from the fuse to the pump.
  for (const d of [0, 0.007]) k.add(pipe([[0.108, 0.045 - d, 0.0135], [0.068, 0.012 - d, 0.0135], [0.020 - d, 0.012 - d, 0.0135], [0.002 - d, -0.054, 0.0135], [-0.016, -0.060, 0.0135]], 0.0028, 0.016, 6), d ? L.gum : L.red);
  // The valve block: the seats, the marks of the levers, the holders of the glass, the ring of the rotor.
  slab(k, plateOf(0.545, 0.098, 0.02, 0, GY), 0.0, 0.026, L.cast, 0.004); heads(k, [[-0.258, GY - 0.036], [0.258, GY - 0.036], [-0.105, GY - 0.037], [0.105, GY - 0.037]], 0.0255, 0.0045);
  for (const s of [-1, 1]) {
    k.z([[0, 0], [0.034, 0], [0.036, 0.003], [0.036, 0.012], [0.03, 0.017], [0.024, 0.018], [0, 0.018]], L.steel, 0.025, [s * 0.205, GY], 36);
    bar(k, [s * 0.205 - 0.0015, GY + 0.0375, 0.0255], [s * 0.205 + 0.0015, GY + 0.0455, 0.0268], L.red, 0.0003); bar(k, [s * 0.2445, GY - 0.0015, 0.0255], [s * 0.2555, GY + 0.0015, 0.0268], L.white, 0.0003);
    k.x([[0, 0], [0.0225, 0], [0.0225, 0.016], [0, 0.016]], L.steel, s < 0 ? -0.158 : 0.142, [GY, 0.046], 26); k.box([s * 0.163 - 0.012, GY - 0.013, 0.024], [s * 0.163 + 0.012, GY + 0.013, 0.05], L.gun, 0.003);
  }
  k.z([[0.026, 0.002], [0.028, 0], [0.036, 0], [0.038, 0.003], [0.038, 0.032], [0.035, 0.036], [0.028, 0.036], [0.026, 0.034], [0.026, 0.002]], L.gun, 0.025, [0, GY], 32); k.z([[0, 0], [0.027, 0], [0.027, 0.003], [0, 0.003]], L.white, 0.026, [0, GY], 28);
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * 2 * PI; k.z([[0, 0], [0.0028, 0], [0.0028, 0.002], [0, 0.002]], L.steel, 0.0605, [0.0320 * Math.cos(a), GY + 0.0320 * Math.sin(a)], 6); }
  // The side plates: at the left the bends of the loop, by which the cooler is
  // known from afar, at the right the way of the pump's switch. The sockets of
  // the probes are not here: they are under the wing (panel.mjs).
  slab(k, plateOf(0.074, 0.24, 0.016, -0.316, 0), -0.05, 0.030, L.cast, 0.004); slab(k, plateOf(0.074, 0.27, 0.016, 0.316, 0), -0.05, 0.030, L.cast, 0.004);
  heads(k, [[-0.316, 0.107], [-0.316, -0.107], [0.316, -0.119]], 0.0295, 0.0045);
  slab(k, plateOf(0.058, 0.186, 0.008, -0.316, 0), 0.0290, 0.0312, L.bore, 0.0005);
  for (let i = 0; i < 6; i++) { const y = -0.075 + i * 0.030; k.add(pipe([[-0.338, y, 0.028], [-0.338, y, 0.0445], [-0.294, y, 0.0445], [-0.294, y, 0.028]], 0.0062, 0.012, 8), L.steel); }
  k.box([0.311, -0.095, 0.0285], [0.321, 0.095, 0.031], L.bore, 0.0005); for (let i = 0; i < 7; i++) k.box([0.333, -0.0825 + i * 0.0275 - 0.001, 0.0297], [0.342, -0.0825 + i * 0.0275 + 0.001, 0.0308], i === 0 ? L.red : L.white, 0.0002);
  name(k, 'ПОМПА', 0.056, 0.0165, [0.316, 0.119, 0.0304], 'z', {bg: '#1d2226', fg: '#e6eaed'});
}

/** The cover with the fins; zero on its hinge; `paint` is the vehicle's own, so that it stays that vehicle's. The line of print and the lamp are the code's: a dark bed for them. */
export function wing(k, paint = L.paint) {
  slab(k, plateOf(0.488, 0.312, 0.024, 0, -0.158), 0, 0.032, paint, 0.005, [plateOf(0.42, 0.212, 0.01, 0, -0.139)]);
  slab(k, plateOf(0.424, 0.216, 0.011, 0, -0.139), 0.0155, 0.0185, L.bore, 0.0005);
  for (let i = 0; i < 22; i++) k.box([-0.2050 + i * 0.0192, -0.2435, 0.018], [-0.1982 + i * 0.0192, -0.0345, 0.0282], L.steel, 0.0014); // wide enough not to shimmer from two steps away
  for (const y of [-0.0975, -0.1805]) k.box([-0.2085, y - 0.0028, 0.018], [0.2085, y + 0.0028, 0.0266], L.gun, 0.001);
  for (const x of [-0.085, 0.085]) k.x([[0, 0], [0.0108, 0], [0.0108, 0.088], [0, 0.088]], L.cast, x - 0.044, [0.004, 0], 18);
  heads(k, [[-0.227, -0.021], [0.227, -0.021], [-0.227, -0.24], [0.227, -0.24]], 0.0315, 0.005);
  handle(k, [-0.07, -0.288, 0.032], [0.07, -0.288, 0.032], 0.034, 0.0095, L.orange, L.cast);
  slab(k, plateOf(0.144, 0.040, 0.007, 0.165, -0.284), 0.030, 0.0350, L.cast, 0.0015, [plateOf(0.1306, 0.0266, 0.001, 0.165, -0.284)]); k.box([0.099, -0.2975, 0.0305], [0.231, -0.2705, 0.0330], L.bore, 0.0003);
  slab(k, plateOf(0.124, 0.027, 0.006, -0.163, -0.284), 0.030, 0.0336, L.ink, 0.0012); k.mark(words('ОХЛАЖДЕНИЕ', 0.108, 0.0185, '#1d2226', '#c9d0d4'), 0.108, 0.0185, [-0.163, -0.284, 0.0338]);
  // Its back, seen from below: the return of the loop.
  k.add(pipe([[-0.19, -0.056, 0.007], [0.194, -0.056, 0.007], [0.194, -0.134, 0.007], [-0.194, -0.134, 0.007], [-0.194, -0.212, 0.007], [0.19, -0.212, 0.007]], 0.0065, 0.034, 8), L.copper);
  for (const s of [-1, 1]) bar(k, [s * 0.182, -0.134 - s * 0.078 - 0.013, 0.0005], [s * 0.204, -0.134 - s * 0.078 + 0.013, 0.0158], L.cast, 0.002);
  for (const x of [-0.12, 0.12]) k.box([x - 0.006, -0.236, 0.006], [x + 0.006, -0.036, 0.016], L.primer2, 0.001);
}

export function strut_cyl(k) { k.add(lathe([[0, 0.006], [0.0085, 0.006], [0.0085, 0.146], [0.0098, 0.148], [0.0098, 0.16], [0.0062, 0.165], [0, 0.165]], 18), L.cast); k.add(new THREE.SphereGeometry(0.01, 14, 10), L.steel); }
export function strut_rod(k) { k.add(cyl(0.0042, 0.2, 0.001, 14), L.steel); k.add(new THREE.SphereGeometry(0.009, 14, 10), L.steel); k.add(cyl(0.0068, 0.012, 0.001, 14), L.gun, {p: [0, 0.006, 0]}); }

/** The lever of a valve, along the pipe while it is open. */
export function valve(k) {
  k.z([[0, 0], [0.019, 0], [0.019, 0.013], [0.024, 0.016], [0.024, 0.026], [0.02, 0.031], [0, 0.031]], L.cast, 0, [0, 0], 32);
  k.add(pull([[-0.044, -0.0125], [-0.030, -0.0125], [-0.018, -0.0098], [0.018, -0.0098], [0.030, -0.0125], [0.044, -0.0125], [0.047, -0.0095], [0.047, 0.0095], [0.044, 0.0125], [0.030, 0.0125], [0.018, 0.0098], [-0.018, 0.0098], [-0.030, 0.0125], [-0.044, 0.0125], [-0.047, 0.0095], [-0.047, -0.0095]], 0.016, 0.003), L.orange, {p: [0, 0, 0.021]});
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) bar(k, [s * (0.032 + i * 0.0045), -0.0085, 0.0286], [s * (0.0338 + i * 0.0045), 0.0085, 0.0294], L.cast, 0.0003);
  k.z([[0, 0], [0.0075, 0], [0.0075, 0.003], [0.006, 0.0042], [0, 0.0042]], L.steel, 0.0285, [0, 0], 6);
}
/** The switch of the pump. */
export function slider(k) {
  k.box([-0.026, -0.0145, 0], [0.026, 0.0145, 0.016], L.graph, 0.003); k.box([-0.023, -0.012, 0.014], [0.023, 0.012, 0.042], L.red, 0.005);
  for (const y of [-0.0065, -0.0022, 0.0022, 0.0065]) k.box([-0.018, y - 0.0009, 0.0415], [0.018, y + 0.0009, 0.0432], L.cast, 0.0004);
}
/** The liquid on both sides of the rotor. */
export function coolant(k) { for (const s of [-1, 1]) k.x([[0, 0], [0.0135, 0], [0.0135, 0.109], [0, 0.109]], L.coolant, s < 0 ? -0.145 : 0.036, [GY, 0.046], 22); }
/** Five blades, one of them orange: that it turns is seen from a step away. */
export function rotor(k) {
  for (let i = 0; i < 5; i++) { k.box([-0.0036, 0.004, 0.002], [0.0036, 0.0235, 0.016], i ? L.graph : L.orange, 0.001); const g = k.list.pop(); g.rotateY(0.18); g.rotateZ(i / 5 * PI * 2); k.list.push(g); }
  k.z([[0, 0], [0.0068, 0], [0.0068, 0.019], [0.004, 0.0215], [0, 0.0215]], L.steel, 0, [0, 0], 18);
}
/** One nut of the sensor, along x. */
export function nut(k) { k.add(flat(new THREE.CylinderGeometry(0.0215, 0.0215, 0.02, 6)), L.orange, {r: [0, 0, PI / 2]}); k.x([[0, 0], [0.0165, 0], [0.0165, 0.027], [0, 0.027]], L.brass, -0.0135, [0, 0], 22); }

/** The filter, along x: a pleated cartridge; a clogged one is brown, of the same size. */
export function filter(k, bad) {
  const star = Array.from({length: 44}, (_, i) => { const a = i / 44 * 2 * PI, r = i % 2 ? 0.0202 : 0.0246; return [r * Math.cos(a), r * Math.sin(a)]; });
  k.add(pull(star, 0.108, 0), bad ? L.sludge : L.clay, {r: [0, PI / 2, 0]});
  for (const x of [-0.075, 0.053]) { k.x([[0, 0], [0.0265, 0], [0.028, 0.002], [0.028, 0.02], [0.0265, 0.022], [0, 0.022]], L.cast, x, [0, 0], 30); k.x([[0.0278, 0], [0.0284, 0.0005], [0.0284, 0.0035], [0.0278, 0.004]], bad ? L.ash : L.white, x + 0.009, [0, 0], 30); }
  for (const x of [-0.024, 0.021]) k.x([[0.0244, 0], [0.0252, 0.0004], [0.0252, 0.0026], [0.0244, 0.003]], bad ? L.soot : L.steel, x, [0, 0], 30);
  if (bad) for (let i = 0; i < 9; i++) k.add(new THREE.SphereGeometry(0.0065 + (i % 3) * 0.0015, 9, 7), L.clot, {p: [-0.045 + (i * 37 % 91) / 1000, -0.012 + (i * 23 % 26) / 1000, 0.0205], s: [1.9, 1.1, 0.26]});
  k.add(tube([[-0.03, 0, 0.022], [-0.03, 0, 0.038], [-0.022, 0, 0.044], [0, 0, 0.044], [0.022, 0, 0.044], [0.03, 0, 0.038], [0.03, 0, 0.022]], 0.0045, 28, 10), L.orange);
}
/** The sensor of heat between its two nuts. */
export function sensor(k, bad) {
  k.box([-0.037, -0.021, -0.021], [0.037, 0.021, 0.019], bad ? L.ash : L.white, 0.006); k.box([-0.0374, -0.0135, -0.012], [0.0374, 0.0135, 0.010], L.cast, 0.003);
  k.z([[0, 0], [0.0145, 0], [0.0145, 0.007], [0.0125, 0.009], [0, 0.009]], L.cast, 0.018, [-0.012, 0], 26); k.z([[0, 0], [0.0095, 0], [0.006, 0.0035], [0, 0.0045]], bad ? L.ill : L.well, 0.0265, [-0.012, 0], 20);
  for (let i = 0; i < 4; i++) k.box([0.012 + i * 0.0052, -0.0125, 0.0185], [0.0145 + i * 0.0052, 0.0125, 0.0205], bad ? L.soot : L.gun, 0.0005);
  k.add(tube([[0.02, 0.006, 0.014], [0.022, 0.024, 0.024], [0.034, 0.042, 0.014], [0.05, 0.05, -0.008]], 0.0042, 20, 8), bad ? L.soot : L.gum);
  if (bad) { k.box([0.006, -0.0213, 0.002], [0.0372, -0.004, 0.0194], L.soot, 0.004); k.box([0.012, -0.0165, 0.0190], [0.031, -0.0152, 0.0197], L.ember, 0.0002); }
}
/** The fuse: a round cartridge, a wing to hold it by. */
export function fuse(k, bad) {
  k.z([[0, 0], [0.027, 0], [0.029, 0.002], [0.029, 0.012], [0.026, 0.015], [0, 0.015]], L.cast, 0, [0, 0], 34); k.z([[0.012, 0], [0.0235, 0], [0.0225, 0.0014], [0.012, 0.0014]], bad ? L.soot : L.lens, 0.0148, [0, 0], 30);
  k.z([[0.0238, 0], [0.0243, 0.0016], [0.0262, 0.0016], [0.0268, 0]], L.steel, 0.0144, [0, 0], 30);
  k.box([-0.017, -0.004, 0.0145], [0.017, 0.004, 0.03], bad ? L.ash : L.orange, 0.0025);
  if (bad) k.box([-0.021, 0.0085, 0.0152], [0.004, 0.011, 0.0168], L.ember, 0.0004);
}
