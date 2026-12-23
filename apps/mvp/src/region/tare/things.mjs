// Containers for the hands (ADR 0069): a canister for water, a bag that keeps
// the cold, a hard case. They are things as all the others (region/things.mjs):
// taken, set down, carried in both hands; the bag and the case open with F as
// the hand box does (hands/box.mjs).
import {addThing, Kit, P, bbox, cyl, lathe, tube, extr} from '../things.mjs';
import {addHold} from '../hands/rig.mjs';

const PI = Math.PI;
/** Signs are shapes, not letters: a drop, a flake of snow. */
const drop = (r) => { const p = []; for (let i = 0; i <= 18; i++) { const a = -PI / 2 + (i / 18 - 0.5) * PI * 1.36; p.push([Math.cos(a) * r, Math.sin(a) * r]); } p.push([0, r * 1.75]); return p; };
function flake(k, r, paint, at, turn = 0) { for (let i = 0; i < 3; i++) k.add(bbox(0.0075 * r / 0.04, 2 * r, 0.003, 0.0008), paint, {p: at, r: [0, turn, i * PI / 3]}); }
/** Sizes, m; `room` is the inside of what opens: its half width and depth, its floor and edge (hands/box.mjs). */
export const CANISTER = {w: 0.33, h: 0.32, d: 0.205, neck: [0.085, 0]}; // it stands under every tap: their mouths are a third of a metre above the grate
export const ROOMS = {
  handbox: {w: 0.462, d: 0.302, floor: 0.024, edge: 0.27, turn: 1.85, lid: 0.352, back: -0.17},
  coolbag: {w: 0.33, d: 0.21, floor: 0.03, edge: 0.255, turn: 1.75, lid: 0.25, back: -0.125, deep: true},
  hardcase: {w: 0.50, d: 0.33, floor: 0.026, edge: 0.215, turn: 1.7, lid: 0.37, back: -0.182},
};

addThing('canister', (k) => {
  const {w, h, d} = CANISTER, B = {c: 0x2f7fc4, r: 0.42}, D = {c: 0x24618f, r: 0.5}, y = h - 0.075;
  k.add(bbox(w, y, d, 0.022), B, {p: [0, y / 2, 0]});
  // Pressed ribs on both faces, a window that shows the water.
  for (const s of [-1, 1]) for (const a of [-1, 1]) k.add(bbox(0.215, 0.014, 0.006, 0.0025), D, {p: [-0.028, y / 2, s * (d / 2 + 0.0008)], r: [0, 0, a * 0.72]});
  for (const s of [-1, 1]) { k.add(bbox(0.03, y - 0.07, 0.005, 0.002), P.dark, {p: [0.108, y / 2 - 0.004, s * (d / 2 + 0.0008)]}); k.add(bbox(0.016, y - 0.09, 0.003, 0.001), P.off, {p: [0.108, y / 2 - 0.004, s * (d / 2 + 0.003)]}); }
  // The three bars on top are one handle; the neck beside it.
  for (const z of [-0.055, 0, 0.055]) k.add(tube([[-0.135, y - 0.004, z], [-0.13, y + 0.042, z], [-0.105, y + 0.054, z], [0.0, y + 0.054, z], [0.028, y + 0.042, z], [0.034, y - 0.004, z]], 0.0095, 22, 10), B);
  k.add(lathe([[0.034, y - 0.004], [0.034, y + 0.016], [0.029, y + 0.02], [0.029, y + 0.034], [0.0235, y + 0.034], [0.0235, y - 0.002]], 26), {...B, c: 0x3a8ed6}, {p: [CANISTER.neck[0], 0, 0]});
  k.add(cyl(0.0236, 0.001, 0.0002, 22), P.dark, {p: [CANISTER.neck[0], y + 0.004, 0]});
  for (const s of [-1, 1]) { k.add(cyl(0.05, 0.004, 0.0015, 30), P.white, {p: [-0.028, y / 2, s * (d / 2 + 0.002)], r: [s * PI / 2, 0, 0]}); k.add(extr(drop(0.02), 0.003, 0.0005), P.blue, {p: [-0.028, y / 2 - 0.006, s * (d / 2 + 0.0068)]}); }
  const C = new Kit();
  C.add(cyl(0.036, 0.026, 0.003, 26), P.orange, {p: [0.036, 0, 0]}); for (let i = 0; i < 16; i++) if (i !== 8) C.add(bbox(0.0025, 0.019, 0.0025, 0.0006), P.orange, {p: [0.036 + Math.cos(i / 16 * 2 * PI) * 0.036, 0.013, Math.sin(i / 16 * 2 * PI) * 0.036], r: [0, -i / 16 * 2 * PI, 0]});
  C.add(bbox(0.012, 0.008, 0.02, 0.002), P.orange, {p: [-0.003, 0.004, 0]});
  // It is carried by its two ends.
  for (const s of [-1, 1]) { k.add(cyl(0.0105, 0.1, 0.003, 14), P.graph, {p: [s * (w / 2 + 0.024), y * 0.74, -0.05], r: [PI / 2, 0, 0]}); for (const z of [-0.042, 0.042]) k.add(bbox(0.03, 0.016, 0.014, 0.004), P.graph, {p: [s * (w / 2 + 0.011), y * 0.74, z]}); }
  return {size: [w + 0.06, h, d], handles: {x: w / 2 + 0.024, y: y * 0.74}, cap: {geo: C.merge(), p: [CANISTER.neck[0] - 0.036, y + 0.02, 0], sip: true}, gauge: {p: [0.108, 0.04, d / 2 + 0.0052], r: [0, 0, 0], w: 0.013, h: y - 0.09, ml: 20000}};
});
addHold('canister', {type: 'two'});

/** A low box with walls, a floor and a lid on a hinge at its far edge. */
function chest(k, {w, d, h, t, out, inner, r}) {
  k.add(bbox(w, 0.018, d, 0.006), out, {p: [0, 0.018, 0]}); k.add(bbox(w - 2 * t, 0.004, d - 2 * t, 0.001), inner, {p: [0, 0.0275, 0]});
  for (const s of [-1, 1]) {
    k.add(bbox(t, h, d, r), out, {p: [s * (w - t) / 2, 0.012 + h / 2, 0]}); k.add(bbox(w, h, t, r), out, {p: [0, 0.012 + h / 2, s * (d - t) / 2]});
    k.add(bbox(0.0025, h - 0.02, d - 2 * t, 0.001), inner, {p: [s * (w / 2 - t - 0.0012), 0.016 + h / 2, 0]}); k.add(bbox(w - 2 * t, h - 0.02, 0.0025, 0.001), inner, {p: [0, 0.016 + h / 2, s * (d / 2 - t - 0.0012)]});
  }
}

addThing('coolbag', (k) => {
  const w = 0.39, d = 0.27, h = 0.24, C = {c: 0xe7eef2, r: 0.82}, I = {c: 0xc9d6dd, r: 0.3, m: 0.55}, S = {c: 0x2f7fc4, r: 0.85}, lid = new Kit();
  chest(k, {w, d, h, t: 0.03, out: C, inner: I, r: 0.018});
  for (const s of [-1, 1]) {
    // A belt round it, outside only: the room within stays free to the floor.
    k.add(bbox(w + 0.006, 0.032, 0.005, 0.002), S, {p: [0, 0.06, s * (d / 2 + 0.0012)]}); k.add(bbox(0.005, 0.032, d + 0.004, 0.002), S, {p: [s * (w / 2 + 0.0012), 0.06, 0]});
    // Two straps to the ends, stitched to the sides.
    k.add(bbox(0.036, h - 0.02, 0.004, 0.0015), S, {p: [s * 0.115, 0.016 + h / 2, d / 2 + 0.002]}); k.add(bbox(0.036, h - 0.02, 0.004, 0.0015), S, {p: [s * 0.115, 0.016 + h / 2, -d / 2 - 0.002]});
    k.add(tube([[s * (w / 2 - 0.004), 0.17, -0.062], [s * (w / 2 + 0.022), 0.186, -0.056], [s * (w / 2 + 0.027), 0.188, 0], [s * (w / 2 + 0.022), 0.186, 0.056], [s * (w / 2 - 0.004), 0.17, 0.062]], 0.0095, 20, 9), S);
  }
  for (const s of [-1, 1]) flake(k, 0.042, {c: 0x2f9fe0, r: 0.6}, [0, 0.155, s * (d / 2 + 0.0015)]);
  k.add(bbox(0.05, 0.02, 0.004, 0.002), P.dark, {p: [0.15, 0.155, d / 2 + 0.0015]}); k.add(bbox(0.04, 0.01, 0.003, 0.001), P.cyan, {p: [0.15, 0.155, d / 2 + 0.0036]});
  lid.add(bbox(w + 0.01, 0.034, d + 0.01, 0.014), C, {p: [0, 0.019, d / 2 - 0.005]}); lid.add(bbox(w - 0.07, 0.004, d - 0.07, 0.001), I, {p: [0, 0.0012, d / 2 - 0.005]}); lid.add(bbox(w - 0.1, 0.006, 0.03, 0.002), S, {p: [0, 0.037, d / 2 - 0.005]});
  lid.add(bbox(0.06, 0.02, 0.012, 0.004), S, {p: [0, 0.008, d + 0.004]});
  return {size: [w + 0.06, 0.3, d + 0.02], handles: {x: w / 2 + 0.027, y: 0.187}, lid: {geo: lid.merge(), p: [0, 0.254, -d / 2 + 0.005]}};
});
addHold('coolbag', {type: 'two'});

addThing('hardcase', (k) => {
  const w = 0.56, d = 0.39, h = 0.2, C = {c: 0x3f5147, r: 0.5}, D = {c: 0x26302b, r: 0.6}, F = {c: 0x1d2125, r: 0.95}, lid = new Kit();
  chest(k, {w, d, h, t: 0.03, out: C, inner: F, r: 0.01});
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(bbox(0.06, h + 0.012, 0.06, 0.01), D, {p: [x * (w / 2 - 0.022), 0.006 + h / 2, z * (d / 2 - 0.022)]});
  for (const x of [-0.13, 0.13]) for (const s of [-1, 1]) k.add(bbox(0.034, h - 0.03, 0.01, 0.003), D, {p: [x, 0.012 + h / 2, s * (d / 2 + 0.002)]});
  for (const s of [-1, 1]) {
    k.add(cyl(0.0105, 0.14, 0.003, 16), P.graph, {p: [s * (w / 2 + 0.024), 0.15, -0.07], r: [PI / 2, 0, 0]}); for (const z of [-0.06, 0.06]) k.add(bbox(0.032, 0.02, 0.018, 0.004), P.steel, {p: [s * (w / 2 + 0.012), 0.15, z]});
    k.add(bbox(0.052, 0.06, 0.014, 0.004), P.steel, {p: [s * 0.2, 0.196, d / 2 + 0.006]}); k.add(bbox(0.036, 0.026, 0.01, 0.003), P.orange, {p: [s * 0.2, 0.18, d / 2 + 0.016]});
  }
  for (const s of [-1, 1]) k.add(bbox(0.19, 0.022, 0.004, 0.0015), P.orange, {p: [0, 0.112, s * (d / 2 + 0.0015)]});
  lid.add(bbox(w + 0.012, 0.05, d + 0.012, 0.012), C, {p: [0, 0.027, d / 2]}); lid.add(bbox(w - 0.1, 0.012, d - 0.12, 0.005), D, {p: [0, 0.055, d / 2]}); lid.add(bbox(w - 0.07, 0.006, d - 0.07, 0.002), F, {p: [0, 0.0005, d / 2]});
  for (const x of [-1, 1]) for (const z of [0, 1]) lid.add(bbox(0.066, 0.056, 0.066, 0.011), D, {p: [x * (w / 2 - 0.02), 0.028, z ? d - 0.02 : 0.02]});
  return {size: [w + 0.07, 0.275, d + 0.02], handles: {x: w / 2 + 0.024, y: 0.15}, lid: {geo: lid.merge(), p: [0, 0.213, -d / 2]}};
});
addHold('hardcase', {type: 'two'});
