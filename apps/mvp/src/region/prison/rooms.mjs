// What stands in the rooms of «Тишина»: the guards' lockers, files and screens,
// the bags with the convicts' own things, the robes, the seats with rings for
// cuffs, the racks of the haulage hall, and the plan of the yard on the table
// of the lower office: the ring of the searchlight, the covers and the rovers,
// drawn to scale, so that a careful runaway reads the way before the door.
import {PAT, lerp, rng} from '../pieces.mjs';
import {turned, shade} from '../parts.mjs';

const L = -8, O = -13, F = -3.4;
const ORANGE = 0xd9812e, BLUE = 0x3f7fb4, NAVY = 0x2f4a63;
/** The searchlight's ring over the yard (data/mvp-prison.json, light.path). */
const RING = [[21, -14], [12, -2], [-2, 4], [-16, 16], [-19, 31], [2, 34], [26, 20], [33, 0]];

export const roomStyles = {
  /** A row of steel lockers: louvres, a number, a handle. */
  pr_lockers(B, s, K) {
    const D = turned(B, s), y0 = s.min[1], y = s.max[1], d = D.D / 2, w = D.W / 2, n = Math.round(D.W / 0.42), e = D.W / n;
    K.set({c: 0x23282d, r: 0.7}); D.box(-w + 0.02, y0, -d, w - 0.02, y0 + 0.1, d - 0.04);
    K.set({c: 0x59666f, r: 0.5, m: 0.2}); D.box(-w, y0 + 0.1, -d, w, y, d - 0.02, {bevel: 0.012});
    for (let i = 0; i < n; i++) {
      const a = -w + i * e, b = a + e;
      K.set({c: i % 7 === 3 ? 0x4f7690 : 0x6d7f8b, r: 0.42, m: 0.18}); D.box(a + 0.012, y0 + 0.13, d - 0.02, b - 0.012, y - 0.03, d, {bevel: 0.006, faces: 'NSEWT'});
      K.set({c: 0x3b464e, r: 0.6}); for (const h of [1.62, 1.68, 1.74, 0.34, 0.4]) D.box(a + 0.09, y0 + h, d, b - 0.09, y0 + h + 0.02, d + 0.004);
      K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}); D.box(b - 0.08, y0 + 0.98, d, b - 0.055, y0 + 1.14, d + 0.03, {bevel: 0.006});
      K.set({c: 0xe9ecea, r: 0.7}); D.box(a + 0.13, y0 + 1.42, d, b - 0.13, y0 + 1.5, d + 0.004);
    }
    shade(B, s, 0.3, 0.45);
  },
  /** Cabinets for files: four drawers each, a frame for the label, something left on the top. */
  pr_files(B, s, K) {
    const D = turned(B, s), y0 = s.min[1], y = s.max[1], d = D.D / 2, w = D.W / 2, n = Math.max(1, Math.round(D.W / 0.48)), e = D.W / n, h = (y - y0 - 0.1) / 4, R = rng(Math.round(s.min[0] * 31 + s.min[2] * 17));
    K.set({c: 0x23282d, r: 0.7}); D.box(-w + 0.02, y0, -d, w - 0.02, y0 + 0.07, d - 0.04);
    K.set({c: 0x78838b, r: 0.5, m: 0.2}); D.box(-w, y0 + 0.07, -d, w, y, d - 0.02, {bevel: 0.012});
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
      const a = -w + i * e, q = y0 + 0.09 + j * h, open = i === n - 2 && j === 2 ? 0.16 : 0;
      K.set({c: 0x8b969d, r: 0.42, m: 0.18}); D.box(a + 0.012, q, d - 0.02, a + e - 0.012, q + h - 0.018, d + open, {bevel: 0.006, faces: 'NSEWTB'});
      if (open) { K.set({c: 0xd9cfb4, r: 0.9}); for (let k = 0; k < 6; k++) D.box(a + 0.05, q + h - 0.018, d + 0.01 + k * 0.022, a + e - 0.05 - (k % 3) * 0.05, q + h + 0.03, d + 0.02 + k * 0.022); }
      K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}); D.box(a + e / 2 - 0.07, q + h * 0.34, d + open, a + e / 2 + 0.07, q + h * 0.42, d + open + 0.024, {bevel: 0.006});
      K.set({c: 0xf0ead8, r: 0.8}); D.box(a + e / 2 - 0.07, q + h * 0.58, d + open, a + e / 2 + 0.07, q + h * 0.78, d + open + 0.005);
    }
    for (let u = -w + 0.12; u < w - 0.4; u += 0.3 + R() * 0.7) {
      const k = R(); if (k < 0.3) continue;
      if (k < 0.65) { const m = 2 + Math.floor(R() * 5); for (let i = 0; i < m; i++) { K.set({c: [0x5f7f97, 0xb0793e, 0x8b969d, 0xd8d3c4][Math.floor(R() * 4)], r: 0.75}); D.box(u + R() * 0.03, y + i * 0.035, -d + 0.08 + R() * 0.03, u + 0.3, y + 0.033 + i * 0.035, d - 0.12, {faces: 'NSEWT'}); } }
      else { K.set({c: [0x59666f, 0x3f6f8c, 0xa7612c][Math.floor(R() * 3)], r: 0.6}); D.box(u, y, -d + 0.06, u + 0.34, y + 0.24, d - 0.1, {bevel: 0.012, faces: 'NSEWT'}); K.set({c: 0xf0ead8, r: 0.8}); D.box(u + 0.08, y + 0.09, d - 0.1, u + 0.26, y + 0.17, d - 0.095); }
    }
    shade(B, s, 0.3, 0.45);
  },
  /** What was taken from the convicts: a rack of tied bags and boxes, a number on each. */
  pr_bags(B, s, K) {
    const D = turned(B, s), y0 = s.min[1], y = s.max[1], d = D.D / 2, w = D.W / 2, R = rng(Math.round(s.min[0] * 53 + s.min[1] * 7)), rows = [0.14, 0.66, 1.18, 1.7].filter((h) => y0 + h + 0.4 < y + 0.05);
    K.set({c: 0x2b3137, r: 0.45, m: 0.4}); const n = Math.max(1, Math.round(D.W / 1.2));
    for (let i = 0; i <= n; i++) for (const v of [-d + 0.02, d - 0.02]) { const u = lerp(-w + 0.02, w - 0.02, i / n); D.box(u - 0.02, y0, v - 0.02, u + 0.02, y, v + 0.02, {faces: 'NSEWT'}); }
    K.set({c: 0x4a545c, r: 0.6, m: 0.15}); D.box(-w, y0 + 0.08, -d, w, y, -d + 0.012);
    for (const h of [...rows, y - y0]) { K.set({c: 0x7f8a92, r: 0.4, m: 0.45}); D.box(-w, y0 + h - 0.03, -d, w, y0 + h, d, {bevel: 0.006, step: 0.8}); }
    for (const h of rows) for (let u = -w + 0.08; u < w - 0.36;) {
      const bw = 0.32 + R() * 0.12; if (R() > 0.14) {
        const q = y0 + h, m = u + bw / 2, hh = 0.26 + R() * 0.12, c = [0xb8602a, 0x7d6a4f, 0x59666f, 0xa7612c, 0x4d6a7c][Math.floor(R() * 5)];
        if (R() > 0.4) {
          // A soft bag with a tied neck.
          const p = D.at(m, q + hh * 0.42, 0); K.set({c, r: 0.92}).ball(p, bw * 0.47, 14, 9, {sy: hh * 0.42 / (bw * 0.47)});
          K.cyl(D.at(m, q + hh * 0.72, 0), D.at(m, q + hh * 0.92, 0), 0.075, 0.03, 10); K.cyl(D.at(m, q + hh * 0.9, 0), D.at(m, q + hh * 1.05, 0), 0.03, 0.06, 10); K.set({c: 0xe9e2cd, r: 0.8}).cyl(D.at(m, q + hh * 0.87, 0), D.at(m, q + hh * 0.93, 0), 0.036, 0.036, 10);
        } else { K.set({c, r: 0.65}); D.box(u + 0.02, q, -d + 0.05, u + bw - 0.02, q + hh, d - 0.05, {bevel: 0.014, faces: 'NSEWT'}); }
        K.set({c: 0xf0ead8, r: 0.8}); D.box(m - 0.055, q + 0.05, d - 0.03, m + 0.055, q + 0.125, d - 0.022);
      }
      u += bw + 0.03;
    }
    shade(B, s, 0.3, 0.45);
  },
  /** An open rack: folded robes and boots; trays and cups; tools of the haulage. */
  pr_robes(B, s, K) {
    const D = turned(B, s), kit = s.kit ?? 'robes', y0 = s.min[1], y = s.max[1], d = D.D / 2, w = D.W / 2, R = rng(Math.round(s.min[0] * 41 + s.min[2] * 3)), rows = [0.12, 0.62, 1.12, 1.58];
    K.set({c: 0x2b3137, r: 0.45, m: 0.4}); for (const a of [-1, 1]) for (const v of [-d + 0.02, d - 0.02]) D.box(a * (w - 0.02) - 0.02, y0, v - 0.02, a * (w - 0.02) + 0.02, y, v + 0.02, {faces: 'NSEWT'});
    for (const h of [...rows, y - y0]) { K.set({c: 0x7f8a92, r: 0.4, m: 0.45}); D.box(-w, y0 + h - 0.028, -d, w, y0 + h, d, {bevel: 0.006, step: 0.8}); }
    for (const [i, h] of rows.entries()) for (let u = -w + 0.08; u < w - 0.3;) {
      const q = y0 + h;
      if (kit === 'trays') {
        if (i % 2) { K.set({c: 0xd9d6cc, r: 0.4}); for (let k = 0; k < 4; k++) for (const v of [-0.1, 0.1]) { const p = D.at(u + 0.08 + (k % 2) * 0.12, q + Math.floor(k / 2) * 0.1, v); K.cyl(p, [p[0], p[1] + 0.095, p[2]], 0.036, 0.042, 12); } u += 0.34; }
        else { const m = 5 + Math.floor(R() * 5); for (let k = 0; k < m; k++) { K.set({c: k % 2 ? 0x9aa5ac : 0x8b969d, r: 0.35, m: 0.5}); D.box(u, q + k * 0.03, -d + 0.06, u + 0.42, q + 0.02 + k * 0.03, d - 0.06, {bevel: 0.008, faces: 'NSEWT'}); } u += 0.5; }
        continue;
      }
      if (kit === 'tools') {
        const k = Math.floor(R() * 4);
        if (k === 0) { K.set({c: 0xe0b43a, r: 0.55}); D.box(u, q, -d + 0.07, u + 0.46, q + 0.24, d - 0.07, {bevel: 0.02, faces: 'NSEWT'}); K.set({c: 0x23282d, r: 0.5}); D.box(u + 0.1, q + 0.24, -0.02, u + 0.36, q + 0.29, 0.02, {bevel: 0.01}); u += 0.54; }
        else if (k === 1) { K.set({c: 0x6c7882, r: 0.35, m: 0.6}); for (let j = 0; j < 3; j++) K.cyl(D.at(u, q + 0.06 + (j === 1 ? 0.085 : 0), -0.09 + j * 0.09), D.at(u + 0.5, q + 0.06 + (j === 1 ? 0.085 : 0), -0.09 + j * 0.09), 0.045, 0.045, 12); u += 0.58; }
        else if (k === 2) { const p = D.at(u + 0.17, q + 0.16, 0); K.set({c: 0x23282d, r: 0.7}); for (let j = 0; j < 4; j++) K.cyl([p[0], q + 0.02 + j * 0.05, p[2]], [p[0], q + 0.06 + j * 0.05, p[2]], 0.16, 0.16, 18); u += 0.42; }
        else { K.set({c: 0xb5682c, r: 0.5}); D.box(u, q, -d + 0.08, u + 0.34, q + 0.3, d - 0.08, {bevel: 0.014, faces: 'NSEWT'}); K.set({c: 0xf0ead8, r: 0.8}); D.box(u + 0.08, q + 0.1, d - 0.08, u + 0.26, q + 0.19, d - 0.075); u += 0.42; }
        continue;
      }
      if (i === 0) { K.set({c: 0x23282d, r: 0.75}); for (const a of [0, 0.13]) { D.box(u + a, q, -0.14, u + a + 0.105, q + 0.09, 0.16, {bevel: 0.03, faces: 'NSEWT'}); D.box(u + a + 0.004, q + 0.08, -0.14, u + a + 0.1, q + 0.26, 0.0, {bevel: 0.03, faces: 'NSEWT'}); } u += 0.34; continue; }
      const m = 3 + Math.floor(R() * 4); for (let k = 0; k < m; k++) { K.set({c: k % 3 === 1 ? 0xa7561f : 0xc96a26, r: 0.95}); D.box(u + R() * 0.02, q + k * 0.056, -d + 0.07, u + 0.36 - R() * 0.02, q + 0.053 + k * 0.056, d - 0.05 - R() * 0.02, {bevel: 0.018, faces: 'NSEWT'}); }
      u += 0.44;
    }
    shade(B, s, 0.3, 0.45);
  },
  /** Seats on one beam; between them a ring for cuffs. */
  pr_row(B, s, K) {
    const D = turned(B, s), y0 = s.min[1], d = D.D / 2, w = D.W / 2, n = Math.max(2, Math.round(D.W / 0.6)), e = D.W / n;
    K.set({c: 0x2b3137, r: 0.45, m: 0.4}); D.box(-w, y0 + 0.3, -0.05, w, y0 + 0.37, 0.05, {bevel: 0.01}); for (const u of [-w + 0.25, w - 0.25]) { D.box(u - 0.035, y0, -0.035, u + 0.035, y0 + 0.31, 0.035); D.box(u - 0.05, y0, -d + 0.06, u + 0.05, y0 + 0.03, d - 0.06, {bevel: 0.008}); }
    for (let i = 0; i < n; i++) {
      const a = -w + (i + 0.5) * e; K.set({c: B.T.seat ?? NAVY, r: 0.55, m: 0.05}); D.box(a - 0.24, y0 + 0.4, -d + 0.08, a + 0.24, y0 + 0.45, d - 0.04, {bevel: 0.02}); D.box(a - 0.23, y0 + 0.5, -d + 0.02, a + 0.23, y0 + 0.86, -d + 0.06, {bevel: 0.018});
      K.set({c: 0x2b3137, r: 0.45, m: 0.4}); D.box(a - 0.03, y0 + 0.36, -d + 0.1, a + 0.03, y0 + 0.41, d - 0.12); D.box(a - 0.03, y0 + 0.4, -d + 0.02, a + 0.03, y0 + 0.62, -d + 0.045);
      if (i + 1 < n) { const c = a + e / 2; K.set({c: 0xb9c2c8, r: 0.3, m: 0.8}); D.box(c - 0.02, y0 + 0.36, 0.02, c + 0.02, y0 + 0.4, 0.09); for (let k = 0; k < 10; k++) { const p = k / 10 * 6.283, q = (k + 1) / 10 * 6.283; K.cyl(D.at(c + Math.cos(p) * 0.045, y0 + 0.44 + Math.sin(p) * 0.045, 0.07), D.at(c + Math.cos(q) * 0.045, y0 + 0.44 + Math.sin(q) * 0.045, 0.07), 0.008, 0.008, 6); } }
    }
    K.foot(s.min[0] + 0.05, s.min[2] + 0.05, s.max[0] - 0.05, s.max[2] - 0.05, y0, 0.25, 0.4);
  },
  /** The wall behind the guards' desk: dark panels and six pictures of the cameras. */
  pr_screens(B, s, K) {
    const D = turned(B, s), y0 = s.min[1], y = s.max[1], d = D.D / 2, w = D.W / 2;
    K.set({c: 0x3b464e, r: 0.5, m: 0.15, p: PAT.panel, q: 1}); D.box(-w, y0, -d, w, y, d, {bevel: 0.02, step: 1}); K.set({c: BLUE, r: 0.45}); D.box(-w, y0 + 1.1, d, w, y0 + 1.15, d + 0.006); D.box(-w, y0 + 1.1, -d - 0.006, w, y0 + 1.15, -d);
    for (let i = 0; i < 6; i++) {
      const u = (i % 3 - 1) * 1.5, q = y0 + (i > 2 ? 1.99 : 1.28); K.set({c: 0x14181c, r: 0.4}); D.box(u - 0.68, q, d, u + 0.68, q + 0.64, d + 0.05, {bevel: 0.012});
      K.set({c: [0x8fc7dd, 0x9fd0c0, 0xb7c7d8][i % 3], g: 0.8, p: PAT.screen, q: i}).quad([D.at(u - 0.65, q + 0.03, d + 0.052), D.at(u + 0.65, q + 0.03, d + 0.052), D.at(u + 0.65, q + 0.61, d + 0.052), D.at(u - 0.65, q + 0.61, d + 0.052)], D.f);
    }
    shade(B, s, 0.3, 0.4);
  },
  pr_post(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: 0x59666f, r: 0.45, m: 0.3}).box(s.min, s.max, {bevel: 0.03, step: 1.2}); K.set({c: 0x23282d, r: 0.7}).box([x0 - 0.03, y0, z0 - 0.03], [x1 + 0.03, y0 + 0.12, z1 + 0.03], {bevel: 0.01}); K.set({c: BLUE, r: 0.45}).box([x0 - 0.004, y0 + 1.1, z0 - 0.004], [x1 + 0.004, y0 + 1.15, z1 + 0.004]);
    void y1; shade(B, s, 0.25, 0.4);
  },
  /** Drums on a pallet. */
  pr_drums(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, nx = Math.max(1, Math.floor((x1 - x0) / 0.62)), nz = Math.max(1, Math.floor((z1 - z0) / 0.62)), R = rng(Math.round(x0 * 9 + z0));
    K.set({c: 0x8a6a45, r: 0.85}); for (let i = 0; i < 5; i++) K.box([x0, y0 + 0.09, lerp(z0, z1 - 0.12, i / 4)], [x1, y0 + 0.12, lerp(z0, z1 - 0.12, i / 4) + 0.12]); for (const x of [x0 + 0.05, (x0 + x1) / 2, x1 - 0.15]) K.box([x, y0, z0], [x + 0.1, y0 + 0.09, z1]);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (R() < 0.12) continue;
      const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz, c = [0x3f6f8c, 0xb5682c, 0x59666f][Math.floor(R() * 3)], h = y1 - y0 - 0.12;
      K.set({c, r: 0.45, m: 0.15}).cyl([x, y0 + 0.12, z], [x, y0 + 0.12 + h, z], 0.285, 0.285, 22, {rings: 1}); for (const q of [0.02, 0.36, 0.64, 0.98]) K.cyl([x, y0 + 0.12 + h * q - 0.012, z], [x, y0 + 0.12 + h * q + 0.012, z], 0.297, 0.297, 22);
      K.set({c: 0x23282d, r: 0.5, m: 0.3}).cyl([x + 0.15, y1, z], [x + 0.15, y1 + 0.02, z], 0.035, 0.035, 10);
    }
    shade(B, s, 0.35, 0.5);
  },
  /** A low cupboard with a radio, a coffee machine and cups. */
  pr_side(B, s, K) {
    const D = turned(B, s), y0 = s.min[1], y = s.max[1], d = D.D / 2, w = D.W / 2, n = Math.max(2, Math.round(D.W / 0.7)), e = D.W / n;
    K.set({c: 0x23282d, r: 0.7}); D.box(-w + 0.03, y0, -d, w - 0.03, y0 + 0.08, d - 0.05); K.set({c: 0x6d7f8b, r: 0.45, m: 0.15}); D.box(-w, y0 + 0.08, -d, w, y - 0.04, d - 0.02, {bevel: 0.01});
    for (let i = 0; i < n; i++) { const a = -w + i * e; K.set({c: 0x7f929e, r: 0.42, m: 0.15}); D.box(a + 0.012, y0 + 0.1, d - 0.02, a + e - 0.012, y - 0.06, d, {bevel: 0.006}); K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}); D.box(a + e - 0.1, y - 0.3, d, a + e - 0.075, y - 0.14, d + 0.024, {bevel: 0.005}); }
    K.set({c: 0xcfc7b4, r: 0.4}); D.box(-w - 0.01, y - 0.04, -d, w + 0.01, y, d + 0.01, {bevel: 0.01, step: 0.8});
    // The radio: a case, a lit scale, knobs, a microphone on its cord.
    K.set({c: 0x2b3137, r: 0.5, m: 0.2}); D.box(-w + 0.14, y, -d + 0.08, -w + 0.86, y + 0.3, d - 0.12, {bevel: 0.02}); K.set({c: 0xffc27a, g: 1.3}); D.box(-w + 0.2, y + 0.17, d - 0.12, -w + 0.58, y + 0.25, d - 0.116); K.set({c: 0x9fd8ff, g: 1.2}); D.box(-w + 0.2, y + 0.08, d - 0.12, -w + 0.36, y + 0.12, d - 0.116);
    K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}); for (const u of [0.66, 0.76]) K.cyl(D.at(-w + u, y + 0.2, d - 0.12), D.at(-w + u, y + 0.2, d - 0.09), 0.028, 0.026, 14); K.cyl(D.at(-w + 0.24, y + 0.3, -0.12), D.at(-w + 0.24, y + 0.86, -0.12), 0.006, 0.003, 6);
    K.set({c: 0x23282d, r: 0.5}); D.box(-w + 0.96, y, -0.05, -w + 1.03, y + 0.05, 0.1, {bevel: 0.015}); K.tube([D.at(-w + 0.86, y + 0.05, 0.06), D.at(-w + 0.92, y + 0.02, 0.12), D.at(-w + 0.98, y + 0.02, 0.1)], 0.008, 6);
    // Coffee: a machine with a warm light on the jug, cups upside down.
    K.set({c: 0x3b464e, r: 0.4, m: 0.3}); D.box(w - 0.76, y, -d + 0.06, w - 0.44, y + 0.42, d - 0.16, {bevel: 0.02}); K.set({c: 0x14181c, r: 0.3}); D.box(w - 0.72, y + 0.05, d - 0.16, w - 0.48, y + 0.28, d - 0.156); K.set({c: 0x8c4a1e, r: 0.15}).cyl(D.at(w - 0.6, y + 0.01, d - 0.09), D.at(w - 0.6, y + 0.16, d - 0.09), 0.065, 0.055, 16); K.set({c: 0xff7a3a, g: 1.8}); D.box(w - 0.5, y + 0.34, d - 0.16, w - 0.475, y + 0.36, d - 0.155);
    K.set({c: 0xe9ecea, r: 0.35}); for (let i = 0; i < 4; i++) { const p = D.at(w - 0.32 + (i % 2) * 0.12, y, -0.06 + Math.floor(i / 2) * 0.13); K.cyl(p, [p[0], p[1] + 0.09, p[2]], 0.044, 0.036, 14); }
    shade(B, s, 0.3, 0.45);
  },
  /** The table with the plan of the yard: 1 m of the yard is 2 cm. */
  pr_plan(B, s, K) {
    const [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = 0.0205, y = y1 + 0.002, P = B.P;
    const at = (x, z) => [cx + x * k, cz + (z + 3) * k], box = (a, b, h, o) => { const p = at(a[0], a[1]), q = at(b[0], b[1]); K.set(o).box([p[0], y, p[1]], [q[0], y + h, q[1]], {faces: 'NSEWT', bevel: h > 0.02 ? 0.003 : 0}); };
    K.set({c: 0x2b3137, r: 0.6}).box([x0 + 0.25, y0, z0 + 0.25], [x1 - 0.25, y1 - 0.12, z1 - 0.25], {bevel: 0.02}); K.set({c: 0x59666f, r: 0.45, m: 0.3}).box([x0, y1 - 0.12, z0], [x1, y1 - 0.01, z1], {bevel: 0.025, faces: 'NSEWTB'});
    K.set({c: 0x10202a, r: 0.25}).box([x0 + 0.05, y1 - 0.01, z0 + 0.05], [x1 - 0.05, y1, z1 - 0.05], {faces: 'T'}); K.set({c: 0x1f4a5c, g: 0.3}); for (let v = -50; v <= 50; v += 10) { const a = at(v, -56), b = at(v, 50), c = at(-52, v), e = at(52, v); K.box([a[0] - 0.001, y1, a[1]], [a[0] + 0.001, y1 + 0.0012, b[1]], {faces: 'T'}); K.box([c[0], y1, c[1] - 0.001], [e[0], y1 + 0.0012, c[1] + 0.001], {faces: 'T'}); }
    const wall = {c: 0xb9c6cd, r: 0.5, g: 0.12}, house = {c: 0x7f929e, r: 0.5, g: 0.08};
    box([-52, -56], [52, -54.8], 0.05, wall); box([-52, -56], [-50.8, 50], 0.05, wall); box([50.8, -56], [52, 50], 0.05, wall); box([-52, 48.8], [-7.6, 50], 0.05, wall); box([7.6, 48.8], [52, 50], 0.05, wall);
    for (const b of B.buildings) if (b.min[1] > -0.5) box([b.min[0], b.min[2]], [b.max[0], b.max[2]], 0.075, house);
    for (const c of P.solids) if (/^cover_/.test(c.id ?? '')) box([c.min[0], c.min[2]], [c.max[0], c.max[2]], 0.03, {c: 0x5fe08a, r: 0.5, g: 0.45});
    for (const c of P.spots) if (c.kind === 'park') box([c.pos[0] - 1.1, c.pos[2] - 1.9], [c.pos[0] + 1.1, c.pos[2] + 1.9], 0.035, {c: 0x63c9ff, r: 0.5, g: 0.7});
    { const t = at(-40, 40); K.set({c: 0x7f929e, r: 0.5}).cyl([t[0], y, t[1]], [t[0], y + 0.17, t[1]], 0.02, 0.016, 10); K.set({c: 0xffe2a8, g: 2.4}).ball([t[0], y + 0.185, t[1]], 0.02, 10, 6); }
    // The beam's round: a ring of dashes as wide as the beam, an arrow of its way.
    for (let i = 0; i < RING.length; i++) {
      const a = RING[i], b = RING[(i + 1) % RING.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = Math.max(1, Math.round(l / 3.2));
      for (let j = 0; j < n; j++) { const p = at(...a.map((v, q) => v + u[q] * l * (j + 0.15) / n)), q = at(...a.map((v, e) => v + u[e] * l * (j + 0.72) / n)), m = [-u[1] * 0.009, u[0] * 0.009]; K.set({c: 0xffb347, g: 1.1}).quad([[p[0] - m[0], y + 0.004, p[1] - m[1]], [p[0] + m[0], y + 0.004, p[1] + m[1]], [q[0] + m[0], y + 0.004, q[1] + m[1]], [q[0] - m[0], y + 0.004, q[1] - m[1]]], [0, 1, 0]); }
    }
    const w = (t, x, z, h, color, more) => { const p = at(x, z); K.word(t, {pos: [p[0], y + 0.004, p[1]], facing: 'T', h, color, glow: 0.7, yaw: 0, ...more}); };
    w('ЛУЧ · КРУГ 14 с', 12, 28.5, 0.075, '#ffb347'); w('ВЕЗДЕХОДЫ', -34, 26, 0.07, '#63c9ff'); w('ВОРОТА', 0, 55.5, 0.07, '#e6eef2'); w('ВЫШКА', -33, 47, 0.06, '#e6eef2'); w('ВЫХОД', 14, -10.6, 0.06, '#e6eef2'); w('УКРЫТИЯ', -37, -13, 0.065, '#5fe08a'); w('ДВОР «ТИШИНЫ»', -24, -46, 0.1, '#9fd8ef');
    shade(B, s, 0.4, 0.5);
  },
};

/** What hangs on the walls and lies on the desks. */
export function dressRooms(B, K, {sign, board}) {
  const at = (id) => B.rooms[id].light;
  const coat = (p, f, c) => { const s = f[0] ? [0, 1] : [1, 0], q = (u, h, v) => [p[0] + s[0] * u + f[0] * v, p[1] + h, p[2] + s[1] * u + f[1] * v]; K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}).cyl(q(0, 0, 0), q(0, 0, 0.09), 0.012, 0.012, 8); K.set({c, r: 0.95}).tube([q(0, -0.04, 0.07), q(0, -0.3, 0.08), q(0, -0.86, 0.09)], 0.11, 12); for (const e of [-1, 1]) K.tube([q(e * 0.1, -0.1, 0.08), q(e * 0.17, -0.42, 0.1), q(e * 0.16, -0.7, 0.11)], 0.05, 10); };

  // ----- intake
  K.in(at('intake'), 'in');
  // The height chart behind the mark: a line every ten centimetres.
  K.set({c: 0xe4e6e2, r: 0.7}).box([1.3, L + 0.9, -44.996], [3.9, L + 2.2, -44.985], {faces: 'S'});
  for (let h = 100; h <= 210; h += 10) { const y = L + h / 100, m = h % 50 === 0; K.set({c: m ? 0xb8602a : 0x39444c, r: 0.7}).box([1.3, y - (m ? 0.008 : 0.004), -44.986], [3.9, y + (m ? 0.008 : 0.004), -44.982], {faces: 'S'}); if (h % 20 === 0) for (const x of [1.52, 3.68]) K.word(String(h), {pos: [x, y + 0.045, -44.984], facing: 'S', h: 0.085, color: '#2b3137'}); }
  // The camera of the officer: on a stand by the desk, its red lamp looks at the mark.
  K.set({c: 0x2b3137, r: 0.5, m: 0.3}).cyl([5.6, L + 1.05, -38.2], [5.6, L + 1.5, -38.2], 0.02, 0.016, 10); K.slab([5.56, L + 1.55, -38.24], [0.12, 0.1, 0.2], {yaw: 0.6}); K.set({c: 0xff3a2a, g: 2.4}).ball([5.47, L + 1.58, -38.33], 0.012, 8, 6);
  // On the desk: a screen towards the officer, a stamp, a tray of tags.
  K.set({c: 0x14181c, r: 0.4}).slab([2.9, L + 1.27, -38.05], [0.62, 0.38, 0.035], {pitch: -0.12}); K.box([2.86, L + 1.05, -38.09], [2.94, L + 1.14, -38.01]); K.set({c: 0x8fc7dd, g: 0.8, p: PAT.screen, q: 2}).quad([[2.62, L + 1.1, -38.022], [3.18, L + 1.1, -38.022], [3.18, L + 1.44, -38.062], [2.62, L + 1.44, -38.062]], [0, 0.1, 0.99]);
  K.set({c: 0x4d6a7c, r: 0.5}).box([4.5, L + 1.05, -38.24], [5.0, L + 1.09, -37.9], {bevel: 0.01}); K.set({c: 0xb8602a, r: 0.6}); for (let i = 0; i < 5; i++) K.box([4.54 + i * 0.09, L + 1.09, -38.2], [4.6 + i * 0.09, L + 1.1, -37.94]);
  // The cabin where the robe is put on: a rail with a cloth, hooks.
  K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}).cyl([-1.84, L + 2.05, -43.24], [-0.46, L + 2.05, -43.24], 0.016, 0.016, 8); K.set({c: 0x4d6a7c, r: 0.95}); for (let i = 0; i < 9; i++) K.cyl([-1.72 + i * 0.062, L + 0.18, -43.24 + (i % 2) * 0.05], [-1.72 + i * 0.062, L + 2.04, -43.24 + (i % 2) * 0.05], 0.036, 0.034, 8, {caps: ''});
  coat([-1.0, L + 1.86, -45], [0, 1], NAVY); sign(K, 'РОБА', [-1.95, L + 2.32, -44.98], 'S', 0.2, 0.9, {line: ORANGE}); sign(K, 'ЛИЧНЫЕ ВЕЩИ', [8.6, L + 2.55, -34.02], 'N', 0.2, 1.9, {line: BLUE});
  // ----- the hall of the guards: the low ceiling over the desk, the arch, lines on the floor
  K.in(at('hall'), 'in');
  K.set({c: 0x3b464e, r: 0.5, m: 0.15, p: PAT.panel, q: 1}).box([23, 2.75, -33.1], [29, 2.95, -28.9], {bevel: 0.03, faces: 'NSEWTB', step: 1.5}); K.set({c: BLUE, r: 0.45}).box([22.99, 2.8, -28.9], [29.01, 2.86, -28.89], {faces: 'NSEW'}); K.set({c: 0xfff3dc, g: 2.6}).box([24.2, 2.735, -30.4], [27.8, 2.752, -30.1], {faces: 'NSEWB'}); K.word('КАРАУЛ', {pos: [26, 3.2, -28.95], facing: 'S', h: 0.42, color: '#e6eef2', glow: 0.9});
  K.set({c: 0x59666f, r: 0.45, m: 0.35}).box([14.76, 2.4, -23.76], [17.24, 2.66, -23.14], {bevel: 0.03, faces: 'NSEWTB'}); K.set({c: 0x5fe08a, g: 1.8}).box([15.6, 2.5, -23.13], [16.4, 2.55, -23.12]); K.word('ОРУЖИЕ НА СТОЙКУ', {pos: [16, 2.47, -23.135], facing: 'S', h: 0.1, color: '#e6eef2', glow: 0.5});
  K.set({c: BLUE, r: 0.6}); for (const [x0, z0, x1, z1] of [[15.95, -34.85, 16.05, -20.9], [16.05, -34.85, 30.95, -34.75], [30.85, -38.6, 30.95, -34.85]]) K.box([x0, 0, z0], [x1, 0.004, z1], {faces: 'T', step: 2}); K.word('К ПРИЁМНОЙ', {pos: [20.6, 0.006, -35.2], facing: 'T', h: 0.36, color: '#6fa9d2', yaw: 180});
  K.set({c: 0x14181c, r: 0.4}).slab([25, 1.27, -30.3], [0.56, 0.36, 0.035], {pitch: 0.12}); K.box([24.96, 1.05, -30.28], [25.04, 1.14, -30.2]); K.set({c: 0x2b3137, r: 0.5}).box([26.9, 1.05, -30.4], [27.5, 1.09, -30.0], {bevel: 0.01});
  // ----- their mess: coffee, a screen, the week's list
  K.in(at('guard_mess'), 'in');
  K.set({c: 0x14181c, r: 0.4}).box([38.9, 1.35, -20.86], [41.5, 2.6, -20.8], {bevel: 0.015, faces: 'NSEWTB'}); K.set({c: 0x8fc7dd, g: 0.7, p: PAT.screen, q: 4}).quad([[38.96, 1.41, -20.864], [41.44, 1.41, -20.864], [41.44, 2.54, -20.864], [38.96, 2.54, -20.864]], [0, 0, -1]);
  K.set({c: 0x3b464e, r: 0.4, m: 0.3}).box([44.6, 1.05, -28.9], [45.05, 1.55, -28.4], {bevel: 0.02}); K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}).cyl([44.8, 1.05, -26.2], [44.8, 1.22, -26.2], 0.17, 0.19, 20); K.set({c: 0xe9ecea, r: 0.35}); for (let i = 0; i < 6; i++) K.cyl([44.72 + (i % 2) * 0.13, 1.05, -27.6 + Math.floor(i / 2) * 0.13], [44.72 + (i % 2) * 0.13, 1.14, -27.6 + Math.floor(i / 2) * 0.13], 0.044, 0.036, 14);
  // ----- the office: coats, keys, the numbers of the day
  K.in(at('office'), 'in');
  for (const [i, z] of [1.4, 1.95, 2.5].entries()) coat([21, F + 1.82, z], [1, 0], i === 1 ? 0x59666f : NAVY); K.set({c: 0x59666f, r: 0.45, m: 0.3}).box([21, F + 1.78, 1.1], [21.03, F + 1.88, 2.8], {bevel: 0.006, faces: 'NSEWTB'});
  K.set({c: 0x3b464e, r: 0.5, m: 0.2}).box([31.95, F + 1.02, -2.7], [32, F + 1.92, -1.2], {bevel: 0.012, faces: 'NSEWTB'}); for (let i = 0; i < 24; i++) { const z = -2.56 + (i % 8) * 0.175, y = F + 1.76 - Math.floor(i / 8) * 0.27; K.set({c: 0xb9c2c8, r: 0.3, m: 0.7}).box([31.92, y, z - 0.006], [31.95, y + 0.012, z + 0.006]); if ((i * 7) % 5) { K.box([31.925, y - 0.11, z - 0.012], [31.935, y, z + 0.012]); K.set({c: [0xd9812e, 0x3f7fb4, 0xe0b43a][i % 3], r: 0.6}).box([31.92, y - 0.16, z - 0.022], [31.94, y - 0.1, z + 0.022]); } }
  sign(K, 'КЛЮЧИ', [32, F + 2.08, -1.95], 'W', 0.15, 0.8, {line: BLUE}); sign(K, 'ПЛАН ДВОРА', [29.7, F + 2.42, 4.6], 'N', 0.18, 1.5, {line: BLUE});
  // ----- the gatehouse
  K.in(at('gate_room'), 'in');
  sign(K, 'ВЫДАЧА ВЕЩЕЙ', [-19.4, 2.42, 40.4], 'E', 0.18, 1.7, {line: BLUE}); board(K, [-16.4, 2.55, 47.98], 'N', ['ПРОХОДНАЯ', 'Вышел — не оглядывайся'], {w: 2.6, h: 0.24});
  K.set({c: 0x14181c, r: 0.4}).slab([-12.75, 1.27, 46.2], [0.035, 0.38, 0.62], {roll: 0.12}); K.box([-12.8, 1.05, 46.16], [-12.7, 1.14, 46.24]);
  // ----- the mess: pictures on its long walls, a clock
  K.in(at('mess'), 'in');
  board(K, [-32.4, L + 1.95, -35.98], 'S', ['НОРМА', 'Три куска за смену', 'Дальняя жила — вдвойне'], {w: 2.9, h: 0.26}); sign(K, 'РАЗДАЧА', [-36, L + 2.35, -28.9], 'E', 0.28, 1.7);
  void O;
}
