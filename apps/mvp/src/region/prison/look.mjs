// How «Тишина» and the stash look: colours and lamps by the room, the pieces
// only they have (styles `pr_*`), the rock below (rock.mjs), the signs and the
// marks that lead the eye. Guards' rooms carry a blue band, the convicts' an
// orange one; the old working has no colour but the miners' blue paint and
// the lanterns that somebody left.
import {register, PAT, SHELL, FAR_STYLES, makeLight, lerp, rng, hash, YARD_Y} from '../pieces.mjs';
import {turned, shade} from '../parts.mjs';
import {tunnel, wall, slab, boulder, ramp, stroke, arrow, arch, rails, backing, mouth} from './rock.mjs';
import {roomStyles, dressRooms} from './rooms.mjs';

const L = -8, O = -13, F = -3.4;
const ORANGE = 0xd9812e, BLUE = 0x3f7fb4;
const ROCK = ramp(0x4e4b47, 0x8b877f), DIRT = ramp(0x46433f, 0x6b665f, {p: PAT.gravel}), TI = ramp(0x48525c, 0x8d99a5);
const WARM = [1, 0.62, 0.28], COLD = [0.72, 0.9, 1], DAY = [1, 0.95, 0.86];

// ---------- light ----------
/** The lanterns of the old working: they lead from one to the next. */
const LANTERNS = [
  [-61.28, O + 2.05, -30.2, 'hi', 0.42, 8], [-61.3, O + 2.1, -6.9, 'hi', 0.75, 11], [-61.3, O + 2.05, 11.9, 'hi', 0.5, 9], [-64.7, O + 2.0, 24.4, 'lo', 0.42, 8],
].map(([x, y, z, side, i, r]) => ({p: [x, y, z], c: WARM, i, r, own: true, hidden: true, side}));
LANTERNS.push(...[-52, -30].map((x, k) => ({p: [x, O + 2.05, k ? 28.32 : 30.68], c: WARM, i: 0.42, r: 8, own: true, hidden: true, side: k ? 'lo' : 'hi', along: true})));
LANTERNS.push({p: [-7.1, O + 2.62, 29.5], c: [0.75, 1, 0.85], i: 0.6, r: 9, own: true, hidden: true}, {p: [-78.3, O + 0.95, 19.75], c: COLD, i: 0.35, r: 6, own: true, hidden: true});
const old = {level: 0.011, amb: 1, lamp: [0.92, 0.96, 1], lamps: () => LANTERNS, skip: true};
/** Lamps in a row along z. */
const row = (x, y, zs, o = {}) => zs.map((z) => ({p: [x, y, z], i: 1, r: 13, ...o}));
const MINE = [-20.8, -15, -9, -3, 3, 9, 14.2], FAR = [24, 30, 36, 42];

// ---------- walls ----------
const bands = (low, line, high, {h = 1.12, trim = 0x23282d, pl = PAT.panel, ql = 1, ph = PAT.panel, qh = 7} = {}) => () => [[0.12, {c: trim, r: 0.6, m: 0.1}], [h, {c: low, r: 0.5, m: 0.05, p: pl, q: ql}], [h + 0.07, {c: line, r: 0.45}], [99, {c: high, r: 0.6, m: 0.03, p: ph, q: qh}]];
const CELL = {level: 0.36, amb: 0.36, lamp: DAY, wall: bands(0x5f6c70, ORANGE, 0xb2b5b0), floor: {c: 0x474b4e, r: 0.55, m: 0.02, p: PAT.tile, q: 2}, ceil: {c: 0x767b7d, r: 0.85, p: PAT.panel, q: 6}};
/** Over a stair that comes up through a floor no ceiling hangs: its lamps are strips on the wall, along the steps. */
const WELL = [15.2, 19, 22.8, 26.6].map((x) => ({p: [x, Math.min(-0.9, (x - 30.06) / 2 + 2.2), -40.86], i: 1, r: 11, low: 0.4, hidden: true}));
const HUT = [-7, -10.4].map((z) => ({p: [24.74, Math.min(-0.42, -(z + 12.22) * 0.472 + 1.9), z], i: 1, r: 7, low: 0.3, hidden: true}));
function strips(B, K) {
  for (const [id, list, along, tilt] of [['stairwell_room', WELL, 0, {roll: Math.atan(0.5)}], ['hut_steps', HUT, 2, {pitch: Math.atan(0.472)}]]) {
    K.in(B.rooms[id].light, 'in');
    for (const {p: [x, y, z]} of list) for (const [w, h, d, m] of [[1.5, 0.13, 0.07, {c: 0x252a2f, r: 0.6}], [1.4, 0.07, 0.1, {c: 0xfff1dc, g: 2.6}]]) K.set(m).slab(along ? [24.6 + d / 2, y, z] : [x, y, -41 + d / 2], along ? [d, h, w] : [w, h, d], tilt);
  }
}
const GUARD = {level: 0.5, wall: bands(0x5e6c79, BLUE, 0xbcc3c8), floor: {c: 0x4d555c, r: 0.4, m: 0.05, p: PAT.tile, q: 0}};

Object.assign(SHELL, {
  pr_guard: {p: PAT.panel, q: 0, plinth: 0.7, band: [3.3, 3.5], upper: 99, fin: 5.2, finW: 0.4, finD: 0.2, cornice: 0.5, line: true, units: 3, c: 0x8d969d, c2: 0x59636b},
  pr_hull: {p: PAT.panel, q: 3, plinth: 0.5, band: [2.9, 3.05], upper: 99, fin: 3.4, finW: 0.3, finD: 0.22, cornice: 0.4, line: true, units: 2},
});
for (const s of ['pr_fort', 'pr_gatepost', 'pr_gatebeam', 'pr_rock', 'pr_awning', 'grate']) FAR_STYLES.add(s);

// ---------- pieces ----------
const styles = {
  /** The wall round the yard: cast slabs between buttresses, a plinth, a steel crown with light on the yard's side. */
  pr_fort(B, s, K) {
    const [x0, , z0] = s.min, [x1, y1, z1] = s.max, along = x1 - x0 > z1 - z0, a0 = along ? x0 : z0, a1 = along ? x1 : z1, t0 = along ? z0 : x0, t1 = along ? z1 : x1;
    const bx = (u0, v0, q0, u1, v1, q1, o) => K.box(along ? [u0, v0, q0] : [q0, v0, u0], along ? [u1, v1, q1] : [q1, v1, u1], {faces: 'NSEWT', ...o});
    const inner = (t0 + t1) / 2 > 0 ? -1 : 1, n = Math.max(1, Math.round((a1 - a0) / 6.4)), w = (a1 - a0) / n;
    K.set({c: 0x8a9196, r: 0.8, m: 0.02, p: PAT.panel, q: 2}); bx(a0, YARD_Y, t0 + 0.1, a1, y1 - 0.5, t1 - 0.1, {step: 3.2});
    K.set({c: 0x3a4147, r: 0.75}); bx(a0, YARD_Y, t0 - 0.02, a1, 0.7, t1 + 0.02, {bevel: 0.06, step: 6});
    K.set({c: 0x6d767d, r: 0.7, m: 0.05});
    for (let i = 0; i <= n; i++) { const u = a0 + i * w; bx(Math.max(a0, u - 0.35), YARD_Y, t0 - 0.12, Math.min(a1, u + 0.35), y1 - 0.4, t1 + 0.12, {bevel: 0.08, step: 3}); }
    K.set({c: 0x4a535a, r: 0.5, m: 0.4}); bx(a0, y1 - 0.5, t0 - 0.16, a1, y1, t1 + 0.16, {bevel: 0.08, faces: 'NSEWTB', step: 6});
    K.set({c: ORANGE, r: 0.5}); const q = inner > 0 ? t1 : t0; bx(a0, y1 - 0.86, q - (inner > 0 ? 0.1 : -0.1), a1, y1 - 0.6, q - (inner > 0 ? 0.085 : -0.085), {step: 6});
    // Lamps under the crown throw light down the wall.
    K.set({c: 0xfff0d2, g: 2.2}); for (let i = 0; i < n; i += 2) { const u = a0 + (i + 0.5) * w, e = q + inner * 0.15; bx(u - 0.7, y1 - 0.545, Math.min(e - inner * 0.1, e), u + 0.7, y1 - 0.5, Math.max(e - inner * 0.1, e), {faces: 'NSEWB'}); }
    K.foot(x0, z0, x1, z1, YARD_Y, 0.8, 0.5);
  },
  pr_gatepost(B, s, K) {
    const [x0, , z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: 0x59636b, r: 0.55, m: 0.25, p: PAT.panel, q: 4}).box([x0, YARD_Y, z0], [x1, y1, z1], {bevel: 0.1, step: 2.5});
    K.set({c: 0xe0b43a, r: 0.55, p: PAT.hazard}).box([x0 - 0.02, 0.2, z0 - 0.02], [x1 + 0.02, 1.7, z1 + 0.02], {bevel: 0.1});
    K.set({c: 0x2b3137, r: 0.6}).box([x0 - 0.12, YARD_Y, z0 - 0.12], [x1 + 0.12, 0.25, z1 + 0.12], {bevel: 0.05});
    const e = x0 < 0 ? x1 : x0, q = x0 < 0 ? 1 : -1; K.set({c: 0xff7a3a, g: 1.8}).box([e, 2.4, z1 - 0.7], [e + q * 0.03, 5.6, z1 - 0.62], {faces: 'NSEWTB'});
    K.foot(x0, z0, x1, z1, YARD_Y, 0.6, 0.55);
  },
  pr_gatebeam(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: 0x59636b, r: 0.55, m: 0.25, p: PAT.panel, q: 4}).box(s.min, s.max, {bevel: 0.1, faces: 'NSEWTB', step: 3});
    K.set({c: 0x2b3137, r: 0.5, m: 0.3}).box([x0 + 1, y0 + 0.12, z1], [x1 - 1, y1 - 0.12, z1 + 0.03], {bevel: 0.02});
    K.set({c: 0xfff0d2, g: 2.4}).box([x0 + 1.6, y0 - 0.04, (z0 + z1) / 2 - 0.12], [x1 - 1.6, y0, (z0 + z1) / 2 + 0.12], {faces: 'NSEWB'});
  },
  /** A cast block of the yard: something to stand behind. */
  pr_block(B, s, K) {
    const [x0, , z0] = s.min, [x1, y1, z1] = s.max, along = x1 - x0 > z1 - z0, y0 = YARD_Y;
    K.set({c: 0x8e9498, r: 0.82, p: PAT.panel, q: 4}).box([x0, y0, z0], s.max, {bevel: 0.14, step: 1.5});
    K.set({c: 0xe0b43a, r: 0.6, p: PAT.hazard}); for (const e of [0, 1]) if (along) K.box([e ? x1 - 0.42 : x0 - 0.006, 0.55, z0 - 0.006], [e ? x1 + 0.006 : x0 + 0.42, y1 - 0.2, z1 + 0.006], {bevel: 0.01}); else K.box([x0 - 0.006, 0.55, e ? z1 - 0.42 : z0 - 0.006], [x1 + 0.006, y1 - 0.2, e ? z1 + 0.006 : z0 + 0.42], {bevel: 0.01});
    K.set({c: 0x1d2125, r: 0.8}); for (const u of [0.3, 0.7]) if (along) K.box([lerp(x0, x1, u) - 0.25, y0, z0 - 0.004], [lerp(x0, x1, u) + 0.25, 0.14, z1 + 0.004]); else K.box([x0 - 0.004, y0, lerp(z0, z1, u) - 0.25], [x1 + 0.004, 0.14, lerp(z0, z1, u) + 0.25]);
    K.set({c: 0x7b868e, r: 0.4, m: 0.7}); for (const u of [0.25, 0.75]) { const m = along ? [lerp(x0, x1, u), (z0 + z1) / 2] : [(x0 + x1) / 2, lerp(z0, z1, u)], d = along ? [0.13, 0] : [0, 0.13]; K.tube([[m[0] - d[0], y1 - 0.02, m[1] - d[1]], [m[0] - d[0], y1 + 0.13, m[1] - d[1]], [m[0] + d[0], y1 + 0.13, m[1] + d[1]], [m[0] + d[0], y1 - 0.02, m[1] + d[1]]], 0.02, 8); }
    K.foot(x0, z0, x1, z1, y0, 0.5, 0.55);
  },
  /** A handrail of steel: posts, two pipes, a kicking plate. */
  pr_rail(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, along = x1 - x0 > z1 - z0, a = along ? x0 : z0, b = along ? x1 : z1, m = along ? (z0 + z1) / 2 : (x0 + x1) / 2, n = Math.max(1, Math.round((b - a) / 1.5)), P = (u, y) => (along ? [u, y, m] : [m, y, u]);
    K.set({c: B.T.trim, r: 0.45, m: 0.4}); for (let i = 0; i <= n; i++) { const u = lerp(a + 0.03, b - 0.03, i / n); K.cyl(P(u, y0), P(u, y1), 0.022, 0.022, 8); }
    K.cyl(P(a, y0 + 0.55), P(b, y0 + 0.55), 0.018, 0.018, 8); K.set({c: B.room ? BLUE : ORANGE, r: 0.4, m: 0.2}).cyl(P(a, y1), P(b, y1), 0.03, 0.03, 10);
    K.set({c: 0xe0b43a, r: 0.6}).box(along ? [a, y0, m - 0.01] : [m - 0.01, y0, a], along ? [b, y0 + 0.12, m + 0.01] : [m + 0.01, y0 + 0.12, b], {faces: 'NSEWT'});
  },
  pr_parapet(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: 0x6d767d, r: 0.5, m: 0.3, p: PAT.panel, q: 1}).box([x0, y0, z0], [x1, y1 - 0.1, z1], {bevel: 0.03, step: 2}); K.set({c: ORANGE, r: 0.5}).box([x0 - 0.02, y1 - 0.1, z0 - 0.02], [x1 + 0.02, y1, z1 + 0.02], {bevel: 0.03, faces: 'NSEWTB'});
  },
  /** An ore cart: a hopper on four wheels, heaped. */
  pr_cart(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2, R = rng(Math.round(x0 * 17 + z0 * 5)), h = y1 - 0.12;
    K.set({c: 0x30373d, r: 0.55, m: 0.4}).box([x0 + 0.1, y0 + 0.3, z0 + 0.35], [x1 - 0.1, y0 + 0.48, z1 - 0.35], {bevel: 0.03, faces: 'NSEWTB'}); for (const e of [-1, 1]) { K.box([cx + e * w - 0.06, y0 + 0.32, cz - 0.3], [cx + e * w + 0.06, y0 + 0.46, cz + 0.3], {bevel: 0.02, faces: 'NSEWTB'}); }
    for (const e of [-1, 1]) for (const q of [-1, 1]) { const x = cx + e * (w - 0.62), z = cz + q * (d - 0.36); K.set({c: 0x6c767e, r: 0.35, m: 0.7}).cyl([x, y0 + 0.21, z - 0.07], [x, y0 + 0.21, z + 0.07], 0.21, 0.21, 20); K.set({c: 0x23282d, r: 0.6}).cyl([x, y0 + 0.21, z + q * 0.071], [x, y0 + 0.21, z + q * 0.085], 0.09, 0.08, 12); }
    // The body widens upwards: four slanted plates with ribs.
    const lo = [w - 0.42, d - 0.4], hi = [w - 0.02, d - 0.02], yb = y0 + 0.48, c = 0xb5682c;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const P = (u, k, o = 0) => { const a = lerp(nx ? lo[1] : lo[0], nx ? hi[1] : hi[0], k) * u, b = lerp(nx ? lo[0] : lo[1], nx ? hi[0] : hi[1], k) + o; return nx ? [cx + nx * b, lerp(yb, h, k), cz + a] : [cx + a, lerp(yb, h, k), cz + nz * b]; };
      const t = 0.92, n = nx ? [nx * t, -0.39, 0] : [0, -0.39, nz * t], i = n.map((v) => -v);
      K.set({c, r: 0.5, m: 0.2, p: PAT.panel, q: 4}).quad([P(-1, 0), P(1, 0), P(1, 1), P(-1, 1)], n); K.set({c: 0x7d4a24, r: 0.7, m: 0.2}).quad([P(-0.97, 0, -0.03), P(0.97, 0, -0.03), P(0.97, 1, -0.03), P(-0.97, 1, -0.03)], i);
      K.set({c: 0x8c5024, r: 0.5, m: 0.25}); for (const u of [-0.98, -0.34, 0.34, 0.98]) K.tube([P(u, 0.03, 0.02), P(u, 0.97, 0.02)], 0.035, 6, {ball: false});
    }
    K.set({c: 0x30373d, r: 0.45, m: 0.4}); for (const e of [-1, 1]) { K.box([x0, h, cz + e * d - 0.05], [x1, y1, cz + e * d + 0.05], {bevel: 0.02, faces: 'NSEWTB'}); K.box([cx + e * w - 0.05, h, z0], [cx + e * w + 0.05, y1, z1], {bevel: 0.02, faces: 'NSEWTB'}); }
    const P = ramp(0x5a3b2c, 0xa06a4a);
    for (let i = 0; i < 11; i++) { const r = 0.2 + R() * 0.16, x = cx + (R() - 0.5) * 2 * (w - 0.45), z = cz + (R() - 0.5) * 2 * (d - 0.42), y = h - 0.2 + R() * 0.12; boulder(K, [x - r, y - r, z - r], [x + r, y + r * 0.8, z + r], {rho: r * 0.7, bump: 0.07, step: 0.24, paints: P}); }
    shade(B, s, 0.45, 0.6);
  },
  /** The bunker by the door of the mine: ore goes over the grate and down. */
  pr_hopper(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, T = B.T, e = 0.14;
    K.set({c: 0x59636b, r: 0.5, m: 0.3, p: PAT.panel, q: 1}).box([x0, y0, z0], [x1, y1 - 0.12, z1], {bevel: 0.03, faces: 'NSEW', step: 1}); K.set({c: 0xe0b43a, r: 0.55, p: PAT.hazard});
    for (const [a, b] of [[[x0, z0], [x1, z0 + e]], [[x0, z1 - e], [x1, z1]], [[x0, z0 + e], [x0 + e, z1 - e]], [[x1 - e, z0 + e], [x1, z1 - e]]]) K.box([a[0], y1 - 0.12, a[1]], [b[0], y1, b[1]], {bevel: 0.015, faces: 'NSEWT'});
    // Slanted plates inside and bars over the mouth.
    const m = [(x0 + x1) / 2, (z0 + z1) / 2], hx = (x1 - x0) / 2 - e, hz = (z1 - z0) / 2 - e, yb = y0 + 0.35; K.set({c: 0x3b4248, r: 0.6, m: 0.35});
    for (const q of [-1, 1]) { K.quad([[m[0] + q * hx, y1 - 0.03, m[1] - hz], [m[0] + q * hx, y1 - 0.03, m[1] + hz], [m[0] + q * 0.25, yb, m[1] + 0.35], [m[0] + q * 0.25, yb, m[1] - 0.35]], [-q * 0.6, 0.8, 0]); K.quad([[m[0] - hx, y1 - 0.03, m[1] + q * hz], [m[0] + hx, y1 - 0.03, m[1] + q * hz], [m[0] + 0.25, yb, m[1] + q * 0.35], [m[0] - 0.25, yb, m[1] + q * 0.35]], [0, 0.8, -q * 0.6]); }
    K.set({c: 0x101214, r: 0.9}).box([m[0] - 0.25, yb - 0.02, m[1] - 0.35], [m[0] + 0.25, yb, m[1] + 0.35], {faces: 'T'});
    K.set({c: 0x8b959d, r: 0.35, m: 0.7}); for (let i = 1; i < 9; i++) { const z = lerp(z0 + e, z1 - e, i / 9); K.box([x0 + e, y1 - 0.075, z - 0.02], [x1 - e, y1 - 0.03, z + 0.02], {faces: 'NSEWT'}); }
    K.set({c: T.accent, g: 1}).box([x1, y0 + 0.62, z0 + 0.2], [x1 + 0.012, y0 + 0.66, z1 - 0.2], {faces: 'NSEWTB'});
    K.word('РУДА', {pos: [x1 + 0.006, y0 + 0.38, (z0 + z1) / 2], facing: 'E', h: 0.34, color: '#f1ece2'});
    shade(B, s, 0.4, 0.55);
  },
  /** A pump or a fan's machine: a motor in fins on a frame, a hood of louvres, pipes. */
  pr_motor(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, T = B.T;
    if (x1 - x0 < 1.5) {
      // The air machine: its front with the fan and the crank is drawn by works.mjs.
      K.set({c: 0x2b3137, r: 0.6}).box([x0 + 0.04, y0, z0 + 0.04], [x1, y0 + 0.14, z1 - 0.04]); K.set({c: 0x7f8a92, r: 0.45, m: 0.25, p: PAT.panel, q: 1}).box([x0, y0 + 0.14, z0], [x1, y1, z1], {bevel: 0.05, step: 1});
      K.set({c: 0x59636b, r: 0.5, m: 0.35, p: PAT.louvre, q: 0}); for (const z of [z0 - 0.006, z1]) K.box([x0 + 0.2, y0 + 0.4, z], [x1 - 0.1, y0 + 1.5, z + 0.006], {faces: 'NS'});
      K.set({c: 0x8b959d, r: 0.4, m: 0.5}).cyl([x1 - 0.42, y1 - 0.02, z0 + 0.6], [x1 - 0.42, y1 + 1.3, z0 + 0.6], 0.26, 0.26, 20, {caps: ''}); K.cyl([x1 - 0.42, y1 - 0.01, z0 + 0.6], [x1 - 0.42, y1 + 0.08, z0 + 0.6], 0.33, 0.33, 20);
      shade(B, s, 0.4, 0.55); return;
    }
    const cz = (z0 + z1) / 2;
    K.set({c: 0x2b3137, r: 0.6}).box([x0, y0, z0], [x1, y0 + 0.16, z1], {bevel: 0.03}); K.set({c: 0xe0b43a, r: 0.55, p: PAT.hazard}).box([x0 - 0.005, y0 + 0.16, z1 - 0.02], [x1 + 0.005, y0 + 0.26, z1 + 0.005]);
    // The hood over the pump on the left, the motor in fins on the right.
    const xm = lerp(x0, x1, 0.44); K.set({c: 0x4e7f8c, r: 0.42, m: 0.2, p: PAT.panel, q: 6}).box([x0 + 0.05, y0 + 0.16, z0 + 0.1], [xm, y1, z1 - 0.12], {bevel: 0.08}); K.set({c: 0x3b6570, r: 0.45, m: 0.25, p: PAT.louvre, q: 0}).box([x0 + 0.25, y0 + 0.7, z1 - 0.12], [xm - 0.2, y1 - 0.4, z1 - 0.1], {faces: 'S'});
    K.set({c: 0x6a757d, r: 0.45, m: 0.45}).cyl([xm, y0 + 0.86, cz], [xm + 0.18, y0 + 0.86, cz], 0.2, 0.2, 16); K.set({c: 0x55606a, r: 0.45, m: 0.4}).cyl([xm + 0.16, y0 + 0.86, cz], [x1 - 0.16, y0 + 0.86, cz], 0.5, 0.5, 28);
    for (let i = 0; i < 9; i++) { const x = lerp(xm + 0.3, x1 - 0.42, i / 8); K.cyl([x, y0 + 0.86, cz], [x + 0.03, y0 + 0.86, cz], 0.6, 0.6, 28); }
    K.set({c: ORANGE, r: 0.45}).cyl([x1 - 0.17, y0 + 0.86, cz], [x1 - 0.02, y0 + 0.86, cz], 0.52, 0.44, 28); for (const e of [-1, 1]) K.set({c: 0x3a4148, r: 0.55, m: 0.3}).box([lerp(xm, x1, e < 0 ? 0.3 : 0.75) - 0.08, y0 + 0.16, cz - 0.5], [lerp(xm, x1, e < 0 ? 0.3 : 0.75) + 0.08, y0 + 0.5, cz + 0.5], {bevel: 0.02});
    shade(B, s, 0.5, 0.6);
  },
  /** A plain wall in the shell's colours. */
  pr_wall(B, s, K) { K.set({c: 0x8d969d, r: 0.7, p: PAT.panel, q: 0}).box([s.min[0], YARD_Y, s.min[2]], s.max, {bevel: 0.03, step: 1.5}); K.set({c: 0x59636b, r: 0.6}).box([s.min[0] - 0.01, YARD_Y, s.min[2] - 0.01], [s.max[0] + 0.01, 0.5, s.max[2] + 0.01], {bevel: 0.02}); },
  // ----- the rock's own pieces
  pr_rubble(B, s, K) { boulder(K, s.min, s.max, {rho: 0.45, bump: 0.26, step: 0.45, paints: ROCK, faces: 'NSEW'}); const R = rng((s.seed ?? 1) * 97), [x0, y0, z0] = s.min, [x1, , z1] = s.max, e = x0 < -64 ? x1 : x0, q = x0 < -64 ? 1 : -1; for (let i = 0; i < 5; i++) { const r = 0.1 + R() * 0.14, z = i % 2 ? z0 - 0.1 - R() * 0.5 : z1 + 0.1 + R() * 0.5, x = e - q * (0.2 + R() * 0.9); boulder(K, [x - r, y0 - 0.05, z - r], [x + r, y0 + r, z + r], {rho: r * 0.6, bump: 0.05, step: 0.2, paints: ROCK}); } },
  pr_step(B, s, K) { boulder(K, s.min, s.max, {rho: 0.07, bump: 0.05, flat: true, step: 0.34, paints: ROCK, faces: 'NSEWT'}); },
  pr_ledge(B, s, K) { boulder(K, s.min, s.max, {rho: 0.09, bump: 0.1, flat: true, step: 0.5, paints: ROCK, faces: 'NSWT'}); },
  pr_rock(B, s, K) { const h = s.max[1] - s.min[1]; boulder(K, [s.min[0], -0.6, s.min[2]], s.max, {rho: h * 0.42, bump: Math.min(1.7, h * 0.2), step: 1.5, paints: MOON}); },
  /** The frame at the mouth of a branch: steel legs, a beam with the rock over it. */
  pr_prop(B, s, K) { K.set({c: 0x59636b, r: 0.55, m: 0.4}).box(s.min, s.max, {bevel: 0.03, faces: 'NSEWTB', step: 1}); },
  // ----- the stash
  pr_awning(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, , z1] = s.max, n = 6;
    K.set({c: 0x4c4138, r: 0.5, m: 0.3}); for (const z of [z0, z1]) K.cyl([x0, y0, z], [x1, y0, z], 0.05, 0.05, 10); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); K.cyl([x, y0, z0], [x, y0, z1], 0.035, 0.035, 8); }
    // Cloth of three colours, sagging between the pipes.
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 4; k++) {
      const P = (a, b) => { const u = (i + a / 4) / n, v = b / 5; return [lerp(x0, x1, u), y0 + 0.05 - 0.2 * Math.sin(Math.PI * a / 4) * (0.7 + 0.3 * Math.sin(v * 3 + i)), lerp(z0, z1, v)]; };
      const a = Math.cos(Math.PI * (k + 0.5) / 4) * 0.3; K.set({c: [0x8b5a36, 0x9c8f7a, 0x5f6a63][(i * 2 + 1) % 3], r: 0.95}); K.quad([P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1)], [a, 0.95, 0]); K.quad([P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1)], [-a, -0.95, 0]);
    }
  },
  pr_heater(B, s, K) {
    const [x0, , z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: 0x4a4038, r: 0.6, m: 0.2}).box([x0, YARD_Y, z0], [x1, 0.14, z1], {bevel: 0.03}); K.set({c: 0x6b5a4a, r: 0.5, m: 0.3}).box([x0 + 0.08, 0.14, z0 + 0.1], [x1 - 0.08, y1, z1 - 0.1], {bevel: 0.06});
    K.set({c: 0xff7a2a, g: 1.7}); for (let i = 0; i < 4; i++) K.cyl([x0 + 0.2, 0.36 + i * 0.16, z1 - 0.08], [x1 - 0.2, 0.36 + i * 0.16, z1 - 0.08], 0.018, 0.018, 8); K.set({c: 0x23201d, r: 0.5, m: 0.4}); for (let i = 0; i < 6; i++) { const x = lerp(x0 + 0.18, x1 - 0.18, i / 5); K.box([x - 0.008, 0.28, z1 - 0.06], [x + 0.008, 0.94, z1 - 0.045]); }
    K.foot(x0, z0, x1, z1, YARD_Y, 0.3, 0.5);
  },
};
const MOON = ramp(0x55524e, 0x9a968e);

// ---------- what only these places have ----------

/** A word on a plate on a wall. */
function sign(K, text, pos, facing, h, w, {bg = 0x23282d, color = '#f4f6f8', glow = 0.5, line = ORANGE} = {}) {
  const X = {N: [1, 0], S: [1, 0], E: [0, 1], W: [0, 1]}[facing], n = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]}[facing];
  const at = (u, v, d) => [pos[0] + X[0] * u + n[0] * d, pos[1] + v, pos[2] + X[1] * u + n[1] * d];
  K.set({c: bg, r: 0.5, m: 0.2}).box(at(-w / 2, -h * 0.62, 0), at(w / 2, h * 0.62, 0.03), {bevel: 0.01, faces: 'NSEWTB'});
  K.set({c: line, r: 0.4, g: 0.6}).box(at(-w / 2, -h * 0.62, 0.03), at(w / 2, -h * 0.62 + 0.025, 0.036), {faces: 'NSEWTB'});
  K.word(text, {pos: at(0, 0.02, 0.034), facing, h, w: w - 0.12, color, glow});
}
/** A shaded lantern on a tunnel's wall. */
function lantern(K, l) {
  const [x, y, z] = l.p, n = l.along ? [0, l.side === 'hi' ? 1 : -1] : l.side ? [l.side === 'hi' ? 1 : -1, 0] : [0, 0];
  K.set({c: 0x3b4249, r: 0.5, m: 0.4}); if (l.side) K.box([x - 0.02 + Math.min(0, n[0] * 0.3), y + 0.11, z - 0.02 + Math.min(0, n[1] * 0.3)], [x + 0.02 + Math.max(0, n[0] * 0.3), y + 0.14, z + 0.02 + Math.max(0, n[1] * 0.3)]);
  K.cyl([x, y + 0.07, z], [x, y + 0.12, z], 0.075, 0.05, 14); K.cyl([x, y - 0.12, z], [x, y - 0.08, z], 0.07, 0.075, 14); for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.cyl([x + Math.cos(a) * 0.066, y - 0.09, z + Math.sin(a) * 0.066], [x + Math.cos(a) * 0.066, y + 0.08, z + Math.sin(a) * 0.066], 0.005, 0.005, 5); }
  K.set({c: 0xffb35c, g: 2.3}).cyl([x, y - 0.08, z], [x, y + 0.07, z], 0.045, 0.045, 14, {caps: ''});
}
/** One who sits by the wall in an old suit: [x, z] the seat, yaw where he faces (0 = −z). */
function sitter(K, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, h, v) => [x + u * c - v * s, y + h, z - u * s - v * c]; // v forward
  K.set({c: 0xb9ae9c, r: 0.85});
  K.cyl(P(0, 0.12, 0), P(0, 0.34, -0.04), 0.19, 0.18, 14); K.cyl(P(0, 0.32, -0.04), P(0.01, 0.66, -0.12), 0.18, 0.2, 14); K.ball(P(0.01, 0.66, -0.12), 0.2, 14, 8, {sy: 0.6});
  for (const e of [-1, 1]) { K.tube([P(e * 0.11, 0.14, 0.05), P(e * 0.15, e > 0 ? 0.42 : 0.13, 0.42), P(e * 0.17, 0.09, e > 0 ? 0.62 : 0.84)], 0.085, 12); K.tube([P(e * 0.22, 0.6, -0.1), P(e * 0.31, 0.36, 0.0), P(e * (e > 0 ? 0.24 : 0.3), e > 0 ? 0.42 : 0.1, 0.24)], 0.062, 12); }
  K.set({c: 0x3b4249, r: 0.7}); for (const e of [-1, 1]) K.ball(P(e * 0.17, 0.08, e > 0 ? 0.68 : 0.9), 0.1, 12, 8); K.box(P(-0.16, 0.24, -0.24).map((v, i) => v - (i === 1 ? 0 : 0.02)), P(0.16, 0.62, -0.36), {bevel: 0.03, faces: 'NSEWTB'});
  K.set({c: ORANGE, r: 0.7}).cyl(P(0, 0.44, -0.07), P(0, 0.5, -0.085), 0.196, 0.199, 16, {caps: ''});
  K.set({c: 0xc3b8a6, r: 0.55}).ball(P(0.04, 0.86, -0.07), 0.165, 18, 12); K.set({c: 0x1b2730, r: 0.2, m: 0.7}).ball(P(0.05, 0.855, -0.035), 0.146, 18, 12); K.set({c: 0xbfe9ff, g: 2.6}).ball(P(0.15, 0.97, 0.03), 0.026, 10, 6);
}

/** What lies behind the rock of the tunnels and the gallery: more rock, never the sky. */
function behind(K) {
  const none = makeLight([], {amb: [0.004, 0.0042, 0.0046]});
  K.in(none, 'deep'); K.set({c: 0x3a3733, r: 0.95, p: PAT.rock, q: 0});
  backing(K, [
    {a: [-65, O, -34.4], b: [-61, O + 3, 31], open: 'N'}, {a: [-65, O - 4, -14], b: [-61, O + 3, -8]}, {a: [-65, O - 4, 2], b: [-61, O + 3, 11]},
    {a: [-80, O, 19], b: [-65, O + 2.8, 22]}, {a: [-61, O, 28], b: [-6, O + 3, 31], open: 'E'},
  ]);
  K.in(none, 'in');
  backing(K, [
    {a: [-64, O, -40.6], b: [-61, L - 0.4, -36.8], open: 'S'}, {a: [-64, O, -40.6], b: [-61, L + 1.9, -37.6]}, {a: [-61, L, -39.55], b: [-46, L + 1.3, -38.65], open: 'E'},
  ]);
  backing(K, [{a: [-32, L, -24], b: [-22, L + 4, 16.6], open: 'NS'}]); backing(K, [{a: [-34, L, 20], b: [-20, L + 4, 45], open: 'N'}]);
}

function oldWorking(B, K) {
  const light = makeLight(LANTERNS.map((l) => ({...l, i: l.i * 1})), {amb: [0.0105, 0.011, 0.012]});
  K.in(light, 'deep');
  const c = [-65, -61], y = [O, O + 3], deep = [O - 4, O + 3], T = {ax: 'z', c, r: 0.9, bump: 0.2, step: 0.48, paints: ROCK, ground: DIRT};
  const holes = (id, side, ax, s, at) => B.holesOn(ax, s, at, B.rooms[id], {inside: true});
  // The miners painted on flat places of the wall.
  const flat = (part, s, h = 0.5, v = O + 1.5, e = 0.3) => ({min: [part === 'lo' ? -65.5 : -61.5, v - e, s - h], max: [part === 'lo' ? -64.5 : -60.5, v + e, s + h], w: 0.45});
  const flatX = (part, s, h = 0.5, z = part === 'lo' ? 28 : 31, v = O + 1.5, e = 0.3) => ({min: [s - h, v - e, z - 0.5], max: [s + h, v + e, z + 0.5], w: 0.45});
  const t1 = tunnel(K, {...T, s: [-34, -14], y, calm: [flat('lo', -29.4), flat('hi', -22.6), flat('hi', -17.3, 0.7)]}), pit = tunnel(K, {...T, s: [-14, -8], y: deep}), t2 = tunnel(K, {...T, s: [-8, 2], y, calm: [flat('hi', -3.4)]}), led = tunnel(K, {...T, s: [2, 11], y: deep, calm: [flat('hi', 6.5, 4.4, O + 1.42, 0.08)]});
  const t3 = tunnel(K, {...T, s: [11, 31], y, calm: [flat('hi', 14.9, 0.4, O + 1.6), flat('hi', 19.4), flat('lo', 18, 0.25)], holes: [{part: 'lo', s: [19, 22], y: [O, O + 2.2]}, {part: 'hi', s: [28, 31], y: [O, O + 2.2]}]});
  for (const [z, s] of [[-14, 1], [-8, -1], [2, 1], [11, -1]]) wall(K, {ax: 2, s, c: z, u: c, v: [O - 4, O], bump: 0.05, paints: ROCK});
  wall(K, {ax: 2, s: 1, c: -34, u: c, v: y, holes: holes('old_way_1', 'N', 2, -1, -34), paints: ROCK}); wall(K, {ax: 2, s: -1, c: 31, u: c, v: y, paints: ROCK});
  const dead = tunnel(K, {ax: 'x', s: [-80, -65.3], c: [19, 22], y: [O, O + 2.8], r: 0.75, bump: 0.18, step: 0.48, paints: ROCK, ground: DIRT, calm: [flatX('lo', -76.4, 1.2, 19, O + 1.27, 0.16)]}); wall(K, {ax: 0, s: 1, c: -80, u: [19, 22], v: [O, O + 2.8], paints: ROCK});
  const t4 = tunnel(K, {ax: 'x', s: [-60.7, -6.6], c: [28, 31], y, r: 0.8, bump: 0.18, step: 0.5, paints: ROCK, ground: DIRT, calm: [flatX('hi', -57.4), flatX('lo', -41), flatX('hi', -19)]}); const h4 = holes('old_way_4', 'E', 0, 1, -6.6); wall(K, {ax: 0, s: -1, c: -6.6, u: [28, 31], v: y, holes: h4, paints: ROCK});
  mouth(K, {x: [-65.3, -64.86], z: [19, 22], y: [O, O + 2.2], into: -1, top: O + 2.8, paints: ROCK, ground: DIRT}); mouth(K, {x: [-61.14, -60.7], z: [28, 31], y: [O, O + 2.2], into: 1, top: O + 3, paints: ROCK, ground: DIRT});
  for (const h of holes('old_way_1', 'N', 2, -1, -34)) B.frame(2, 1, -34, h, light, 'in', 0x59636b); for (const h of h4) B.frame(0, -1, -6.6, h, light, 'in', 0x59636b);
  // Rails from the lock to the hall, torn at the drops; the arches that still stand.
  const X = -63.05; rails(K, {from: -33.3, to: -14.05, c: X, y: O, hang: [0, 1]}); rails(K, {from: -7.95, to: 1.95, c: X, y: O, hang: [1, 1]}); rails(K, {from: 11.05, to: 28.9, c: X, y: O, hang: [1, 0]}); rails(K, {ax: 'x', from: -60.6, to: -7.2, c: 29.5, y: O});
  K.set({c: 0x565f67, r: 0.55, m: 0.45}); for (const z of [-32, -26.4, -20.2, -15.2, -6.2, 0.6, 12.3, 18, 25.2]) arch(K, {c, y, r: 0.9}, z, {d: 0.21, t: 0.06}); for (let x = -56; x < -8; x += 7.2) arch(K, {ax: 'x', c: [28, 31], y, r: 0.8}, x, {d: 0.21, t: 0.06}); for (const x of [-77, -70.5]) arch(K, {ax: 'x', c: [19, 22], y: [O, O + 2.8], r: 0.75}, x, {d: 0.21, t: 0.06});
  // A cable along the left wall over the ledge: something to hold.
  K.set({c: 0x8b959d, r: 0.4, m: 0.6}); for (let z = 1.2; z < 11.4; z += 1.7) K.cyl([-61, O + 1.05, z], [-61.2, O + 1.05, z], 0.012, 0.012, 6); K.tube([[-61.19, O + 1.06, 1.2], [-61.19, O + 1.02, 3.8], [-61.19, O + 1.03, 6.4], [-61.19, O + 1.0, 9], [-61.19, O + 1.06, 11.4]], 0.011, 6);
  for (const l of LANTERNS.slice(0, 6)) lantern(K, l);
  K.set({c: 0xd8ffe6, g: 2.2}).box([-6.75, O + 2.56, 29.2], [-6.68, O + 2.66, 29.8], {bevel: 0.01, faces: 'NSEWTB'});
  // The miners' paint: it still shines a little.
  K.set({c: 0x4a9bf0, g: 0.34, r: 0.8});
  arrow(K, t1, 'lo', -29.4, O + 1.5, 1); arrow(K, t1, 'hi', -22.6, O + 1.5, 1); for (const i of [0, 1, 2]) for (const e of [-1, 1]) stroke(K, t1, 'hi', [-17.6 + i * 0.42, O + 1.5], [-17.9 + i * 0.42, O + 1.5 + 0.24 * e], 0.08);
  arrow(K, t2, 'hi', -3.4, O + 1.5, 1); stroke(K, led, 'hi', [2.2, O + 1.42], [10.8, O + 1.42], 0.07); arrow(K, t3, 'hi', 14.9, O + 1.6, 1, 0.8); arrow(K, t3, 'hi', 19.4, O + 1.5, 1); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283; stroke(K, t3, 'lo', [18.0 + Math.cos(a) * 0.2, O + 1.5 + Math.sin(a) * 0.2], [18.0 + Math.cos(b) * 0.2, O + 1.5 + Math.sin(b) * 0.2], 0.05); }
  arrow(K, t4, 'hi', -57.4, O + 1.5, 1); arrow(K, t4, 'lo', -41, O + 1.5, 1); arrow(K, t4, 'hi', -19, O + 1.5, 1);
  // The fugitive by the wall, days scratched over him.
  sitter(K, -78.3, O, 19.62, Math.PI); K.foot(-78.62, 19.35, -77.98, 20.45, O + 0.03, 0.3, 0.6);
  K.set({c: 0xcfc7b8, r: 0.8, g: 0.12}); for (let i = 0; i < 17; i++) { const x = -77.4 + i * 0.085 + Math.floor(i / 5) * 0.09; if (i % 5 === 4) stroke(K, dead, 'lo', [x - 0.36, O + 1.18], [x - 0.02, O + 1.36], 0.012); else stroke(K, dead, 'lo', [x, O + 1.16], [x + 0.01, O + 1.38], 0.012); }
  void pit;
  // Stones on the bottom of both drops.
  const R = rng(77); for (const [z0, z1] of [[-13.4, -8.6], [2.6, 10.4]]) for (let i = 0; i < 9; i++) { const r = 0.14 + R() * 0.3, x = lerp(-63.6, -62.0, R()), z = lerp(z0, z1, R()); boulder(K, [x - r, O - 4.1, z - r], [x + r, O - 4 + r, z + r], {rho: r * 0.6, bump: 0.08, step: 0.26, paints: ROCK}); }
}

function crawlAndWell(B, K) {
  const lamps = [{p: [-45.4, L + 1.0, -39.1], c: DAY, i: 0.5, r: 7}, {p: [-61.35, O + 2.0, -37.9], c: [1, 0.36, 0.2], i: 0.5, r: 7}], light = makeLight(lamps, {amb: [0.011, 0.0115, 0.0125]});
  K.in(light, 'in');
  tunnel(K, {ax: 'x', s: [-61, -46], c: [-39.55, -38.65], y: [L, L + 1.3], r: 0.18, rf: 0.1, bump: 0.05, floor: 0.012, step: 0.42, paints: ROCK, ground: DIRT});
  // Water once ran here: a pipe along the corner, a wet line of light on it.
  K.set({c: 0x6c7882, r: 0.35, m: 0.6}).tube([[-46, L + 1.17, -39.44], [-60.9, L + 1.17, -39.44]], 0.045, 10, {joint: 3.2});
  const x = [-64, -61], z = [-40.6, -37.6], y1 = L + 1.9, lo = L - 0.4;
  wall(K, {ax: 0, s: 1, c: -64, u: [-40.6, -37.4], v: [O, y1], bump: 0.18, paints: ROCK}); wall(K, {ax: 0, s: -1, c: -61, u: [-40.6, -37.4], v: [O, y1], bump: 0.18, holes: [{u0: -39.55, u1: -38.65, v0: L, v1: L + 1.3}], paints: ROCK});
  wall(K, {ax: 2, s: 1, c: z[0], u: x, v: [O, y1], bump: 0.18, paints: ROCK}); wall(K, {ax: 2, s: -1, c: z[1], u: x, v: [lo, y1], bump: 0.16, paints: ROCK});
  const door = B.holesOn(2, 1, -37.4, {min: [-64, O, -40.6], max: [-61, lo, -37.4]}, {inside: true}).filter((h) => h.v1 < O + 3);
  wall(K, {ax: 2, s: -1, c: -37.4, u: x, v: [O, lo], bump: 0.1, holes: door, paints: ROCK}); for (const h of door) B.frame(2, -1, -37.4, h, light, 'in', 0x59636b);
  slab(K, {x, z: [-40.6, -37.4], y: O, bump: 0.02, paints: DIRT}); slab(K, {x, z, y: y1, s: -1, bump: 0.15, paints: ROCK});
  // The ladder that was here ends two metres under the mouth.
  K.set({c: 0x7b868e, r: 0.4, m: 0.6}); for (const u of [-63.0, -62.5]) K.cyl([u, L - 2.2 - (u < -62.8 ? 0.4 : 0), -40.32], [u, y1 - 0.1, -40.32], 0.022, 0.022, 8); for (let q = L - 2.0; q < y1 - 0.2; q += 0.32) K.cyl([-63.0, q, -40.32], [-62.5, q, -40.32], 0.014, 0.014, 6);
  K.set({c: 0xff5a30, g: 2.0}).box([-61.24, O + 2.5, -38.1], [-61.16, O + 2.6, -37.7], {bevel: 0.01, faces: 'NSEWTB'});
}

function mine(B, K, id, zs, o) {
  const r = B.rooms[id], light = r.light, c = [r.min[0], r.max[0]], z = [r.min[2], r.max[2]], y = [r.min[1], r.max[1]], P = B.P;
  K.in(light, 'in');
  const calm = P.spots.filter((s) => s.kind === 'face' && s.pos[0] >= c[0] - 0.1 && s.pos[0] <= c[1] + 0.1 && s.pos[2] > z[0] && s.pos[2] < z[1]).map((s) => ({min: [s.pos[0] - 0.4, s.pos[1] - 1.1, s.pos[2] - 1.45], max: [s.pos[0] + 0.4, s.pos[1] + 1.1, s.pos[2] + 1.45], w: 0.7}));
  const t = tunnel(K, {ax: 'z', s: z, c, y, r: 1.4, rf: 0.25, bump: 0.3, floor: 0.02, step: 0.55, paints: o.rock, ground: DIRT, calm});
  for (const [s, at] of [[-1, z[0]], [1, z[1]]]) { const holes = B.holesOn(2, s, at, r, {inside: true}); wall(K, {ax: 2, s: -s, c: at, u: c, v: y, holes, bump: 0.24, paints: o.rock}); for (const h of holes) B.frame(2, -s, at, h, light, 'in', B.T.accent); }
  K.set({c: 0x59636b, r: 0.5, m: 0.45}); for (const q of zs) arch(K, {c, y, r: 1.4}, q, {d: 0.33, t: 0.085, seg: 10});
  // Lamps on a cable down the middle.
  for (const l of r.lamps) {
    const [x, h, q] = l.p; K.set({c: 0x2b3137, r: 0.55, m: 0.3}).box([x - 0.12, h + 0.03, q - 0.72], [x + 0.12, h + 0.12, q + 0.72], {bevel: 0.02, faces: 'NSEWTB'}); for (const e of [-0.6, 0.6]) K.cyl([x, h + 0.12, q + e], [x, y[1], q + e], 0.012, 0.012, 6);
    K.set({c: o.lamp, g: 2.7}).box([x - 0.085, h, q - 0.68], [x + 0.085, h + 0.03, q + 0.68], {faces: 'NSEWB'});
  }
  return t;
}

const NUM = ['1', '2', '3', '4', '5', '6'];
function convicts(B, K) {
  const at = (id) => B.rooms[id].light;
  // ----- the corridor: numbers over the doors, a line on the floor that leads to work
  K.in(at('corridor'), 'in');
  for (let i = 0; i < 6; i++) { const x = -33.3 + i * 5.4; sign(K, NUM[i], [x, L + 2.62, -39.6], 'S', 0.3, 0.62, {bg: 0x2b3137, glow: 0.8}); }
  K.set({c: ORANGE, r: 0.6}).box([-35.6, L, -37.0], [-4, L + 0.004, -36.9], {faces: 'T'}); K.word('РАБОТА', {pos: [-21.2, L + 0.006, -37.25], facing: 'T', h: 0.42, color: '#e8923e', yaw: 180});
  sign(K, 'СТОЛОВАЯ · ЗАБОЙ', [-24, L + 2.62, -36.6], 'N', 0.24, 2.3); sign(K, 'ПРИЁМНАЯ', [-3, L + 2.62, -38.1], 'W', 0.24, 1.5, {line: BLUE}); sign(K, 'ДУШЕВАЯ', [-36, L + 2.62, -38.1], 'E', 0.24, 1.4);
  // Pipes and a tray under the ceiling.
  K.set({c: 0x6c7882, r: 0.4, m: 0.5}).tube([[-35.9, L + 2.84, -36.78], [-3.1, L + 2.84, -36.78]], 0.07, 12, {joint: 4}); K.tube([[-35.9, L + 2.86, -36.98], [-3.1, L + 2.86, -36.98]], 0.045, 10, {joint: 5});
  // ----- the cells: a basin and a bowl of steel, a fold-down table, days on the wall
  for (let i = 0; i < 6; i++) {
    const id = `cell_${i + 1}`, x0 = -35.6 + i * 5.4, x1 = x0 + 4.6, z0 = -45.4; K.in(at(id), 'in');
    K.set({c: 0xaab3b9, r: 0.28, m: 0.8, p: PAT.brushed}); K.box([x0 + 1.75, L, z0], [x0 + 2.35, L + 0.44, z0 + 0.55], {bevel: 0.05}); K.box([x0 + 1.75, L + 0.44, z0], [x0 + 2.35, L + 1.0, z0 + 0.16], {bevel: 0.03}); K.set({c: 0x2a3036, r: 0.4, m: 0.4}).cyl([x0 + 2.05, L + 0.441, z0 + 0.32], [x0 + 2.05, L + 0.446, z0 + 0.32], 0.19, 0.19, 24);
    K.set({c: 0xaab3b9, r: 0.28, m: 0.8, p: PAT.brushed}); K.box([x0 + 2.75, L + 0.78, z0], [x0 + 3.35, L + 0.9, z0 + 0.42], {bevel: 0.03, faces: 'NSEWTB'}); K.set({c: 0x39424a, r: 0.35, m: 0.5}).cyl([x0 + 3.05, L + 0.901, z0 + 0.22], [x0 + 3.05, L + 0.905, z0 + 0.22], 0.16, 0.16, 24); K.set({c: 0xd4dbe0, r: 0.2, m: 0.9}).tube([[x0 + 3.05, L + 0.9, z0 + 0.05], [x0 + 3.05, L + 1.08, z0 + 0.05], [x0 + 3.05, L + 1.08, z0 + 0.18]], 0.014, 8); K.box([x0 + 2.8, L + 1.25, z0], [x0 + 3.3, L + 1.85, z0 + 0.015], {bevel: 0.006});
    K.set({c: 0x8b959d, r: 0.45, m: 0.4}).box([x0, L + 0.74, -42.4], [x0 + 0.5, L + 0.78, -41.6], {bevel: 0.012, faces: 'NSEWTB'}); K.box([x0, L + 0.5, -42.03], [x0 + 0.34, L + 0.74, -41.97]);
    K.set({c: 0x4c5358, r: 0.8}); for (let k = 0; k < 9 + i * 4; k++) { const z = -43.4 + k * 0.07 + Math.floor(k / 5) * 0.07; if (k % 5 !== 4) K.box([x1 - 0.004, L + 1.5, z], [x1, L + 1.66, z + 0.01], {faces: 'W'}); }
    sign(K, `КАМЕРА ${i + 1}`, [x0 + 3.5, L + 2.3, -40.2], 'N', 0.16, 1.05, {glow: 0.3});
  }
  // ----- the mess
  K.in(at('mess'), 'in');
  board(K, [-20, L + 1.95, -35.98], 'S', ['РАСПОРЯДОК', 'Кусок руды — минус минута', 'Воздушная машина — минус три', 'Кружка воды — бесплатно по утрам', 'Тише едешь — раньше выйдешь']);
  // Lines on the floor: from the door to the convict's desk, to the stall and through to work.
  K.set({c: ORANGE, r: 0.6}); for (const [x0, z0, x1, z1] of [[-23.45, -36, -23.35, -33.55], [-23.45, -33.65, -13.3, -33.55], [-13.4, -33.55, -13.3, -29.2], [-27.95, -33.65, -23.35, -33.55], [-27.95, -33.55, -27.85, -24]]) K.box([x0, L, z0], [x1, L + 0.004, z1], {faces: 'T', step: 3});
  K.word('К СТОЛУ', {pos: [-18.6, L + 0.006, -33.95], facing: 'T', h: 0.36, color: '#e8923e', yaw: 180}); K.word('В ЗАБОЙ', {pos: [-28.3, L + 0.006, -28.6], facing: 'T', h: 0.36, color: '#e8923e', yaw: 90});
  sign(K, 'ЗАБОЙ', [-27, L + 2.75, -24.02], 'N', 0.3, 1.5); sign(K, 'ЛАРЁК', [-14.6, L + 2.7, -24.02], 'N', 0.3, 1.5);
  K.set({c: 0x59636b, r: 0.5, m: 0.4}); for (const [y, n] of [[1.0, 6], [1.55, 7], [2.1, 5]]) { K.set({c: 0x7f8a92, r: 0.45, m: 0.4}).box([-16.6, L + y - 0.03, -24.36], [-12.6, L + y, -24], {bevel: 0.008}); const R = rng(y * 100); for (let i = 0; i < n; i++) { const w = 0.16 + R() * 0.18, x = -16.4 + i * 3.7 / n; K.set({c: [0xd9812e, 0x4b7f94, 0xd2a54a, 0xc9cfd2, 0x6f9a3c][Math.floor(R() * 5)], r: 0.6}); if (R() > 0.4) K.box([x, L + y, -24.3], [x + w, L + y + 0.18 + R() * 0.12, -24.06], {bevel: 0.012}); else K.cyl([x + 0.09, L + y, -24.18], [x + 0.09, L + y + 0.24, -24.18], 0.07, 0.07, 14); } }
  for (const x of [-30, -24, -18]) K.set({c: 0x59636b, r: 0.5, m: 0.4}).box([x - 0.09, L + 3.18, -36], [x + 0.09, L + 3.4, -24], {faces: 'EWB', step: 3});
  // ----- the wash room: showers, pipes from the pump into the wall
  K.in(at('wash'), 'in');
  K.set({c: 0x8b959d, r: 0.3, m: 0.7}).tube([[-45.6, L + 2.35, -34.12], [-36.9, L + 2.35, -34.12]], 0.035, 10, {joint: 2.2}); for (const x of [-42, -40, -38]) { K.tube([[x, L + 2.35, -34.12], [x, L + 2.2, -34.2], [x, L + 2.16, -34.5]], 0.018, 8); K.cyl([x, L + 2.16, -34.5], [x, L + 2.11, -34.5], 0.03, 0.085, 16); K.set({c: 0xc4342a, r: 0.4}).cyl([x + 0.0, L + 1.15, -34.08], [x, L + 1.15, -34.16], 0.05, 0.05, 14); K.set({c: 0x8b959d, r: 0.3, m: 0.7}); K.cyl([x, L + 1.2, -34.06], [x, L + 2.35, -34.06], 0.014, 0.014, 8); K.set({c: 0x2b3137, r: 0.5, m: 0.5, p: PAT.grate}).box([x - 0.2, L, -34.9], [x + 0.2, L + 0.006, -34.5], {faces: 'T'}); K.set({c: 0x8b959d, r: 0.3, m: 0.7}); }
  K.set({c: 0x4e7f8c, r: 0.4, m: 0.35}).tube([[-44.6, L + 1.85, -42.7], [-44.6, L + 2.45, -42.7], [-45.72, L + 2.45, -42.7], [-45.72, L + 2.45, -40.0], [-45.72, L + 1.72, -39.86], [-46.05, L + 1.72, -39.86]], 0.11, 14, {joint: 1.6}); K.set({c: 0x6c7882, r: 0.35, m: 0.55}).tube([[-43.9, L + 1.85, -43.1], [-43.9, L + 2.96, -43.1]], 0.08, 12); K.tube([[-42.6, L + 0.86, -43.4], [-42.6, L + 0.3, -43.8], [-37, L + 0.3, -43.8], [-37, L + 2.9, -43.8]], 0.07, 12, {joint: 2});
  K.set({c: 0xc4342a, r: 0.4, m: 0.2}); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = (i + 1) / 10 * 6.283; K.cyl([-45.52, L + 2.45 + Math.sin(a) * 0.17, -41.5 + Math.cos(a) * 0.17], [-45.52, L + 2.45 + Math.sin(b) * 0.17, -41.5 + Math.cos(b) * 0.17], 0.016, 0.016, 8); } K.box([-45.62, L + 2.43, -41.66], [-45.5, L + 2.47, -41.34], {faces: 'NSEWTB'});
  sign(K, 'НАСОС · ВОДА В ВЫРАБОТКУ', [-44, L + 2.62, -44], 'S', 0.2, 2.6, {line: BLUE});
}
/** A board with a head and lines, read from two metres. */
function board(K, pos, facing, lines, {w = 3.4, h = 0.27, bg = 0x1d2529} = {}) {
  const n = facing === 'S' ? 1 : -1, H = 0.5 + lines.length * h;
  K.set({c: 0x59636b, r: 0.45, m: 0.3}).box([pos[0] - w / 2 - 0.05, pos[1] - H / 2 - 0.05, pos[2]], [pos[0] + w / 2 + 0.05, pos[1] + H / 2 + 0.05, pos[2] + n * 0.03], {bevel: 0.012, faces: 'NSEWTB'}); K.set({c: bg, r: 0.6}).box([pos[0] - w / 2, pos[1] - H / 2, pos[2] + n * 0.03], [pos[0] + w / 2, pos[1] + H / 2, pos[2] + n * 0.036], {faces: 'NS'});
  lines.forEach((t, i) => K.word(t, {pos: [pos[0], pos[1] + H / 2 - 0.26 - i * h - (i ? 0.08 : 0), pos[2] + n * 0.04], facing, h: i ? 0.21 : 0.31, w: w - 0.24, color: i ? '#dfe6e6' : '#f0a04a', glow: 0.45, bold: !i}));
}

function garrison(B, K) {
  const at = (id) => B.rooms[id]?.light ?? null;
  // ----- intake: where a sentence is read
  K.in(at('intake'), 'in');
  K.set({c: 0xe0b43a, r: 0.6}); for (const [a, b] of [[[1.7, -42.9], [3.5, -42.82]], [[1.7, -41.18], [3.5, -41.1]], [[1.7, -42.82], [1.78, -41.18]], [[3.42, -42.82], [3.5, -41.18]]]) K.box([a[0], L, a[1]], [b[0], L + 0.004, b[1]], {faces: 'T'}); K.word('СТОЯТЬ ЗДЕСЬ', {pos: [2.6, L + 0.006, -40.85], facing: 'T', h: 0.3, color: '#f2c230', yaw: 180});
  board(K, [4, L + 2.2, -34.02], 'N', ['ПРИЁМНАЯ', 'Вещи сдать, робу надеть', 'Срок идёт с этой минуты'], {w: 3.2}); sign(K, 'ИЗЪЯТОЕ', [-2.38, L + 2.4, -35.6], 'E', 0.2, 1.3, {line: BLUE}); sign(K, 'ВЫХОД НАВЕРХ', [11.18, L + 2.55, -39.8], 'W', 0.22, 1.7, {line: BLUE});
  // A frame that looks through one who comes from the stairs.
  K.set({c: 0x59636b, r: 0.45, m: 0.35}); for (const e of [-1, 1]) K.box([9.2, L, -39.8 + e * 0.85 - 0.12], [9.5, L + 2.3, -39.8 + e * 0.85 + 0.12], {bevel: 0.03}); K.box([9.2, L + 2.3, -40.77], [9.5, L + 2.55, -38.83], {bevel: 0.03, faces: 'NSEWTB'}); K.set({c: 0x54c8ff, g: 1.6}); for (const e of [-1, 1]) K.box([9.33, L + 0.2, -39.8 + e * 0.728 - 0.004], [9.37, L + 2.2, -39.8 + e * 0.728 + 0.004], {faces: 'NSEWTB'});
  // ----- the office under the yard: screens of the cameras, the plan, a lamp over the card
  K.in(at('office'), 'in');
  for (let i = 0; i < 6; i++) { const z = -3.1 + (i % 3) * 1.15, y = F + 1.45 + (i > 2 ? 0.62 : 0); K.set({c: 0x1b1f24, r: 0.4}).box([21, y - 0.27, z - 0.5], [21.06, y + 0.27, z + 0.5], {bevel: 0.012, faces: 'NSEWTB'}); K.set({c: 0x8fc7dd, g: 0.75, p: PAT.screen, q: i + 3}).quad([[21.064, y - 0.24, z - 0.47], [21.064, y - 0.24, z + 0.47], [21.064, y + 0.24, z + 0.47], [21.064, y + 0.24, z - 0.47]], [1, 0, 0]); }
  K.set({c: 0x2b3137, r: 0.5, m: 0.4}).cyl([22.98, F + 0.76, -1.4], [22.98, F + 0.79, -1.4], 0.09, 0.09, 16); K.tube([[22.98, F + 0.78, -1.4], [22.98, F + 1.18, -1.36], [23.2, F + 1.32, -1.02]], 0.012, 8); K.cyl([23.16, F + 1.35, -1.08], [23.26, F + 1.24, -0.92], 0.05, 0.1, 16, {caps: 'a'}); K.set({c: 0xffe2b0, g: 3}).ball([23.235, F + 1.25, -0.96], 0.045, 12, 8);
  sign(K, 'ПРОПУСКА', [32, F + 2.2, 2.25], 'W', 0.18, 1.2, {line: BLUE}); board(K, [29.2, F + 1.62, -4], 'S', ['СМЕНА', 'Вышка: луч ходит кругом, 14 секунд', 'Двор: обход вдоль восточной стены', 'Откатка: один, с лампой'], {w: 3.2, h: 0.24});
  // ----- the haulage hall: rails, a stencil, the lamps' cones
  K.in(at('haulage'), 'in'); for (const z of [26.5, 33.3]) rails(K, {ax: 'x', from: -5.9, to: 20.9, c: z, y: O, gauge: 1.1}); K.set({c: 0xe0b43a, r: 0.6}); for (const z of [29.1, 30.9]) K.box([-5.6, O, z], [20.6, O + 0.004, z + 0.08], {faces: 'T', step: 4}); K.word('ОТКАТКА', {pos: [7.5, O + 3.1, 37.98], facing: 'N', h: 0.9, color: '#d8d0c2'}); sign(K, 'НАВЕРХ', [20.98, O + 3.45, 28.6], 'W', 0.32, 1.7, {line: BLUE});
  // ----- the hall upstairs
  K.in(at('hall'), 'in'); sign(K, 'ВНИЗ: ПРИЁМНАЯ', [31.98, 2.5, -39.8], 'W', 0.24, 2.2, {line: BLUE}); board(K, [21, 2.2, -41.78], 'S', ['КАРАУЛ «ТИШИНЫ»', 'Оружие — в стойку', 'Заключённых водить по одному'], {w: 3.6});
}

function yard(B, K) {
  // The walk of the convicts: a ring of paint; arrows and words on the ground.
  K.out('out'); const y = YARD_Y + 0.006;
  K.set({c: 0xd9812e, r: 0.8}); for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, b = (i + 0.7) / 48 * 6.283, c = [-22, -28], r = 11; K.quad([[c[0] + Math.cos(a) * r, y, c[1] + Math.sin(a) * r], [c[0] + Math.cos(b) * r, y, c[1] + Math.sin(b) * r], [c[0] + Math.cos(b) * (r - 0.16), y, c[1] + Math.sin(b) * (r - 0.16)], [c[0] + Math.cos(a) * (r - 0.16), y, c[1] + Math.sin(a) * (r - 0.16)]], [0, 1, 0]); }
  K.word('ПРОГУЛКА 15 МИНУТ', {pos: [-22, y, -28], facing: 'T', h: 1.0, color: '#d9812e', yaw: 180}); K.word('КАРАУЛ', {pos: [16, y, -11.5], facing: 'T', h: 1.2, color: '#c9d2d8', yaw: 180}); K.word('СТОЯНКА КАРАУЛА', {pos: [-18.7, y, 32.4], facing: 'T', h: 0.9, color: '#c9d2d8', yaw: 0});
  K.set({c: 0xc9d2d8, r: 0.8}); for (const x of [-18.7, -13.3, -24.1]) K.box([x - 0.06, YARD_Y, 24.6], [x + 0.06, y, 31.4], {faces: 'T'});
  // Where one gets out before the guard: a square and the way to the door.
  K.set({c: BLUE, r: 0.8}); for (const [x0, z0, x1, z1] of [[5.4, 25, 13.4, 25.12], [5.4, 31.9, 13.4, 32.02], [5.4, 25.12, 5.52, 31.9], [13.28, 25.12, 13.4, 31.9]]) K.box([x0, YARD_Y, z0], [x1, y, z1], {faces: 'T', step: 4}); K.word('ВЫСАДКА', {pos: [9.4, y, 26.2], facing: 'T', h: 0.9, color: '#6fa9d2', yaw: 0});
  // Floodlights on the edge of the gatehouse's roof, over the gate and on the wall outside.
  K.out('shell'); for (const [p, n] of FLOODS) { K.set({c: 0x2b3137, r: 0.5, m: 0.3}).slab([p[0], p[1] + 0.05, p[2]], [0.7, 0.16, 0.42], {pitch: n * 0.5}); K.box([p[0] - 0.05, p[1] - 0.02, p[2] - n * 0.42], [p[0] + 0.05, p[1] + 0.06, p[2]]); K.set({c: 0xfff0d2, g: 2.6}).slab([p[0], p[1] - 0.04, p[2] + n * 0.05], [0.6, 0.04, 0.3], {pitch: n * 0.5}); }
}
/** Floodlights: [the lamp, which way along z it leans]. */
const FLOODS = [[[-18.4, 4.25, 37.5], -1], [[-11, 4.25, 37.5], -1], ...[-40, -27, -14, 14, 27, 40].map((x) => [[x, 5.7, 50.5], 1])];

/** The steps from the hall of the carts up to the office: a slanting way between rock, a lamp over every landing. */
function shaft(B, K) {
  const x0 = 24.6, x1 = 27.4, z0 = 25.36, z1 = 5.2, up = (F - O) / 20.16, fl = (z) => (z > z0 ? O : Math.min(F, O + (z0 - z) * up)), H = 2.72;
  const lamps = [24, 19, 14, 9].map((z) => ({p: [26, fl(z) + H - 0.1, z], c: [1, 0.9, 0.74], i: 1.15, r: 9})), light = makeLight(lamps, {amb: [0.05, 0.05, 0.05]});
  K.in(light, 'in');
  const zs = [26]; for (let z = z0; z > z1 + 0.2; z -= 0.72) zs.push(z); zs.push(z1);
  const rows = [[0, 0.12, {c: 0x23282d, r: 0.6}], [0.12, 1.12, {c: 0x59666b, r: 0.5, p: PAT.panel, q: 1}], [1.12, 1.19, {c: BLUE, r: 0.45}], [1.19, H, {c: 0x9aa09f, r: 0.65, p: PAT.panel, q: 7}]];
  for (let i = 0; i + 1 < zs.length; i++) {
    const [a, b] = [zs[i], zs[i + 1]], ya = fl(a), yb = fl(b);
    for (const [x, n] of [[x0, 1], [x1, -1]]) for (const [h0, h1, paint] of rows) { K.set(paint); const hs = h1 - h0 > 1 ? [h0, (h0 + h1) / 2, h1] : [h0, h1]; for (let j = 0; j + 1 < hs.length; j++) K.quad([[x, ya + hs[j] - (h0 ? 0 : 0.5), a], [x, yb + hs[j] - (h0 ? 0 : 0.5), b], [x, yb + hs[j + 1], b], [x, ya + hs[j + 1], a]], [n, 0, 0]); }
    K.set({c: 0x767b7d, r: 0.85, p: PAT.panel, q: 6}); for (const [u, v] of [[x0, 26], [26, x1]]) K.quad([[u, ya + H, a], [v, ya + H, a], [v, yb + H, b], [u, yb + H, b]], [0, -1, 0]);
    K.set({c: 0x1b1f23, r: 0.9}).quad([[x0, ya - (ya > O ? 0.42 : 0.002), a], [x1, ya - (ya > O ? 0.42 : 0.002), a], [x1, yb - (yb > O ? 0.42 : 0.002), b], [x0, yb - (yb > O ? 0.42 : 0.002), b]], [0, 1, 0]);
  }
  // Its ends: a lintel over the foot, the office's door in the last wall.
  K.set({c: 0x767b7d, r: 0.8}).quad([[x0, O + H, 26], [x1, O + H, 26], [x1, O + 3, 26], [x0, O + 3, 26]], [0, 0, 1]);
  K.set({c: 0x9aa09f, r: 0.65, p: PAT.panel, q: 7}); for (const [u, v, y0, y1] of [[x0, 25.2, F - 0.3, F + H], [26.8, x1, F - 0.3, F + H], [25.2, 26.8, F + 2.3, F + H]]) K.quad([[u, y0, z1], [v, y0, z1], [v, y1, z1], [u, y1, z1]], [0, 0, 1]);
  for (const l of lamps) { const [x, y, z] = l.p; K.set({c: 0x2b3137, r: 0.5, m: 0.3}).slab([x, y + 0.06, z], [1.1, 0.07, 0.2], {pitch: -Math.atan(up)}); K.set({c: 0xfff0d2, g: 2.6}).slab([x, y + 0.015, z], [1.0, 0.03, 0.13], {pitch: -Math.atan(up)}); }
  K.set({c: 0x6c7882, r: 0.4, m: 0.5}); for (const [u, h, q] of [[24.68, 2.5, 0.055], [24.68, 2.34, 0.04]]) K.tube([[u, O + h, 26], [u, fl(z0) + h, z0], [u, F + h, z1 + 0.02]], q, 10, {joint: 3});
}
/** The lamps of the yard: a pool of light before every outer door, down the wall, on the ways of the carts. */
function yardLamps(B) {
  for (const s of B.P.spots ?? []) if (s.kind === 'door') { const f = [-Math.sin(s.yaw * Math.PI / 180), -Math.cos(s.yaw * Math.PI / 180)], p = [s.pos[0] + f[0] * 1.2, s.max[1] + 0.35, s.pos[2] + f[1] * 1.2]; if (!B.roomAt([p[0], s.min[1] + 1, p[2]], 0.2) && s.min[1] > -0.5) B.lamp(p, 3, {c: [1, 0.86, 0.66], r: 12}); }
  for (const x of [-45, -32, -19, 19, 32, 45]) { B.lamp([x, 5.3, 48.2], 5, {c: DAY, r: 14, d: [0, -1, 0]}); B.lamp([x, 5.3, -54.2], 5, {c: DAY, r: 14, d: [0, -1, 0]}); }
  for (const z of [-42, -28, -14, 0, 14, 28]) for (const x of [-50.2, 50.2]) B.lamp([x, 5.3, z], 5, {c: DAY, r: 14, d: [0, -1, 0]});
  for (const x of [-5, 0, 5]) B.lamp([x, 7.5, 49], 12, {c: [1, 0.86, 0.66], r: 20, d: [0, -1, 0]});
  for (const [p, n] of FLOODS) B.lamp([p[0], p[1] - 0.1, p[2] + n * 0.2], n < 0 ? 18 : 9, {c: DAY, r: 18, d: [0, -0.8, n * 0.6], point: n < 0 && p[0] < -15});
}
/** Openings that are no doors: what is inside them is drawn here. */
const RAW = new Set(['well', 'shaft', 'crawl']);
function ownPrison(id, P, B) {
  const f = B.openings;
  B.openings = function () { const all = this.opens; this.opens = all.filter((o) => !RAW.has(o.as)); f.call(this); this.opens = all; };
  B.drawAll();
}

/** What nobody can see is not drawn, and no shadow is cast where no sun comes down. */
function spare(B) {
  let done = false;
  B.updates.push((dt, eye) => {
    const {deep = [], in: rooms = []} = B.chunks;
    // The old workings: from their own floor and from the crawl.
    if (eye) for (const m of deep) m.visible = eye[1] < -9 || (eye[0] < -46.2 && eye[1] < -2);
    if (done || !rooms[0]?.userData.shadowSet) return;
    done = true;
    for (const m of [...deep, ...rooms]) m.castShadow = false;
  });
}

function dressPrison(B, K) {
  spare(B);
  shaft(B, K); strips(B, K);
  behind(K); oldWorking(B, K); crawlAndWell(B, K);
  const t = mine(B, K, 'gallery', [-18.2, -14.6, -9.1, -3.1, 3.7, 9.9, 14.9], {rock: ROCK, lamp: 0xfff0d8});
  // The gallery's own: a walkway, a duct from the air machine, pipes, the numbers of the faces.
  K.set({c: 0x747e86, r: 0.5, m: 0.45, p: PAT.grate}).grid('y', 1, L + 0.018, [-27.9, -27, -26.1], Array.from({length: 21}, (_, i) => -23.3 + i * 1.96)); K.set({c: ORANGE, r: 0.6}); for (const x of [-27.98, -26.1]) K.box([x, L, -23.3], [x + 0.08, L + 0.02, 15.9], {faces: 'NSEWT', step: 4});
  K.set({c: 0x7f8a92, r: 0.4, m: 0.45}).tube([[-22.86, L + 3.24, 12.2], [-22.86, L + 3.24, -22.4], [-22.86, L + 3.24, -23.4]], 0.24, 18, {joint: 3.1}); for (const z of [-20, -11, -2, 6.4]) { K.set({c: 0x2b3137, r: 0.5, m: 0.3, p: PAT.louvre, q: 0}).slab([-23.05, L + 3.08, z], [0.1, 0.2, 0.6], {roll: 0.7}); }
  K.set({c: 0x6c7882, r: 0.35, m: 0.55}).tube([[-31.3, L + 3.02, -23.4], [-31.3, L + 3.02, 15.9]], 0.05, 10, {joint: 4}); K.tube([[-31.42, L + 2.86, -23.4], [-31.42, L + 2.86, 15.9]], 0.035, 8, {joint: 5});
  for (const s of B.P.spots) if (s.kind === 'face' && !s.rich) { const e = s.normal[0] > 0 ? 'E' : 'W', k = s.normal[0]; sign(K, `ЗАБОЙ ${s.id.split('_')[1]}`, [s.pos[0] + k * 0.24, L + 2.86, s.pos[2]], e, 0.24, 1.35); }
  void t;
  mine(B, K, 'far_vein', [22.4, 28.9, 33, 38, 43.2], {rock: TI, lamp: 0xdcefff}); K.in(B.rooms.far_vein.light, 'in'); board(K, [-27, L + 2.95, 44.75], 'N', ['ДАЛЬНЯЯ ЖИЛА', 'Без воздуха: следить за баллоном'], {w: 3.6});
  convicts(B, K); garrison(B, K); dressRooms(B, K, {sign, board}); yard(B, K);
}

function dressStash(B, K) {
  const at = (id) => B.rooms[id].light;
  K.in(at('stash_room'), 'in');
  sign(K, 'СВОИ', [-2, 2.62, -8.8], 'N', 0.24, 0.9, {bg: 0x3a2d24}); board(K, [0.6, 1.9, -19.78], 'S', ['КАК СТЕРЕТЬ ЗАПИСЬ', 'Ключ — в щель под экраном', 'Держать E, вести взгляд за полосой', 'Одна запись — секунд пятнадцать'], {w: 2.9, h: 0.24, bg: 0x2a221c});
  // Cables from the register up the wall and over the ceiling.
  K.set({c: 0x23201d, r: 0.7}); for (const u of [0, 0.06, 0.12]) K.tube([[-7.1 - u, 2.2, -19.74], [-7.1 - u, 2.9, -19.74], [-7.1 - u, 2.93, -14], [-9.5, 2.9, -13.6 + u]], 0.016, 6);
  for (const x of [-9.6, 3.3]) for (const z of [-17, -13.6, -10.2]) { K.set({c: 0x5b4c41, r: 0.55, m: 0.3}).box([x, 0, z - 0.1], [x + 0.12, 3, z + 0.1], {bevel: 0.02}); }
  K.out('out'); const R = rng(9);
  for (let i = 0; i < 26; i++) { const a = R() * 6.283, d = 20 + R() * 20, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9 - 4, r = 0.25 + R() * 0.75; if (Math.abs(x) < 9 && z > 0) continue; if (x > 8 && x < 26 && z > -8 && z < 14) continue; boulder(K, [x - r, -0.25, z - r * 0.8], [x + r, r * (0.7 + R() * 0.5), z + r * 0.8], {rho: r * 0.7, bump: r * 0.35, step: 0.5, paints: MOON}); }
  void hash; void turned;
}

register({
  styles: {...styles, ...roomStyles},
  themes: {
    prison: {
      pool: 0.4, shell: 0x8f979d, shell2: 0x596168, trim: 0x252a2f, accent: ORANGE, second: 0xe0b43a, wall: 0xaeb6bb, wall2: 0x6d7880, floor: 0x5a6066, ceil: 0x6f777d, screen: 0x0e2a34, blanket: 0x8a5a34,
      shells: {under: {skip: true}, old: {skip: true}, up: {skip: true}, hut_under: {skip: true}, stairwell: {skip: true}, gatehouse: {line: true}},
      rooms: {
        old_way_1: old, old_pit: old, old_way_2: old, old_ledge: old, old_way_3: old, old_dead_end: old, old_way_4: old,
        ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`cell_${i}`, CELL])),
        corridor: {...CELL, level: 0.3, spacing: 5.4, wall: bands(0x59666b, ORANGE, 0xa9adab)},
        mess: {...CELL, level: 0.44, spacing: 4, floor: {c: 0x54585a, r: 0.45, m: 0.02, p: PAT.tile, q: 0}},
        wash: {level: 0.34, lamp: [0.86, 0.96, 1], wall: bands(0x7fa3a8, 0x3b6570, 0xb9c4c5, {h: 2.05, pl: PAT.panel, ql: 6}), floor: {c: 0x4a5a5e, r: 0.35, m: 0.02, p: PAT.tile, q: 1}, ceil: {c: 0x6f7b7e, r: 0.85, p: PAT.panel, q: 6}},
        intake: GUARD, hall: GUARD, guard_mess: GUARD, guard_bunks: {...GUARD, level: 0.34}, warden: GUARD, gate_room: GUARD, stairwell_room: {...GUARD, level: 0.3, lamps: () => WELL, plain: true},
        gallery: {level: 0.24, amb: 0.3, ao: 0.3, lamp: [1, 0.9, 0.76], lamps: () => row(-27, L + 3.42, MINE), skip: true},
        far_vein: {level: 0.2, amb: 0.3, ao: 0.3, lamp: [0.8, 0.92, 1], lamps: () => row(-27, L + 3.42, FAR), skip: true},
        far_lock: {level: 0.4}, old_lock: {level: 0.1, amb: 0.5, lamp: [1, 0.5, 0.3], wall: bands(0x434b52, 0x6d3a22, 0x59636b, {h: 0.9}), floor: {c: 0x3b4248, r: 0.6, m: 0.3, p: PAT.grate}, ceil: {c: 0x343b41, r: 0.8}},
        haulage: {level: 0.34, amb: 0.3, lamp: [1, 0.86, 0.66], lamps: () => [[-2.6, 30.4], [8, 30], [18, 30.4]].map(([x, z]) => ({p: [x, O + 4.52, z], i: 1, r: 11, d: [0, -1, 0]})), wall: bands(0x4c555c, 0xe0b43a, 0x858d92, {h: 1.4}), floor: {c: 0x4b4f52, r: 0.6, p: PAT.pave, q: 1}, ceil: {c: 0x4a5056, r: 0.85, p: PAT.rib, q: 1}},
        foot: {...GUARD, level: 0.22}, office: {...GUARD, level: 0.24, lamp: [1, 0.86, 0.66], extra: () => [{p: [23.25, F + 1.2, -0.94], c: [1, 0.84, 0.6], i: 0.75, r: 5}]}, hut_steps: {...GUARD, level: 0.2, lamps: () => HUT}, hut_room: {...GUARD, level: 0.28},
      },
    },
    stash: {
      shell: 0x8c7a6a, shell2: 0x5b4c41, trim: 0x2b2622, accent: 0xc05a2a, second: 0xe0b43a, wall: 0xb3a797, wall2: 0x7d6a5a, floor: 0x5c544c, ceil: 0x6e645a, blanket: 0x6a7a5a,
      rooms: {stash_room: {level: 0.4, lamp: [1, 0.8, 0.56], spacing: 4.6}, stash_store: {level: 0.3, lamp: [1, 0.8, 0.56]}},
    },
  },
  own: {prison: ownPrison}, lit(B) { if (B.id === 'prison') yardLamps(B); },
  dress: {prison: dressPrison, stash: dressStash},
});
