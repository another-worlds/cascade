// What goods travel in, 1.16 m a side, seven kinds chosen by the good
// (`pack` in mvp-region.json, ADR 0069): a closed crate for what is made, an
// open bin for what is dug (its ore is seen), a tank in a frame for water, a
// white thermal container with a line of cold light, a graphite case with an
// orange seal, an open rack of batteries, a red box of charges. All have the
// same corner castings and the same header with a dark display, so clamps,
// beams and beds take them alike. The same shapes on the network's trucks, on
// belts and clamps, in the yard and in the beam: a container stays itself all
// the way. Near ones are full, far ones plain boxes; one instanced mesh a
// kind and a distance, the names in one texture. A container that a hand has
// opened is drawn by itself (`openCase`): the same body with a room inside
// and two leaves on hinges.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {P} from '../machine.mjs';
import {Lean} from './lean.mjs';
import {slimTexture} from '../slim.mjs';
import {FONT} from '../../places.mjs';

/** Half a side; the plane of a side; where the header begins; half the width between the beams. */
export const H = 0.58, FRONT = 0.532, HEAD = 0.30, HALF = 0.48;
const E = 0.1, DOOR = [-0.476, HEAD - 0.004]; // the frame's beam; the leaves' lower and upper edge
/** The display in the header of every side (region/tare/panels.mjs writes on it). */
export const PANEL = {w: 0.6, h: 0.139, y: 0.39, d: 0.5402};
/** The name on every side. */
const PLATE = {w: 0.56, h: 0.34, y: 0.09, d: 0.5362};
/** The tap of a tank, in a side's own axes (along it, up, out of it); what a vessel stands on. */
export const TAP = {nozzle: [0.31, -0.108, 0.497], foot: [0.31, -0.478, 0.497]};
/** The socket of a rack, in a side's own axes. */
export const SOCKET = [0.395, 0.39, 0.54];
/** The pull bars of the leaves: how far from the middle, how high. */
export const PULL = {x: 0.055, y: -0.21, z: 0.55};

/** Shapes of three sorts: plain paint, the good's colour, light of their own (`r` — a wall that is lit softly). */
class Body {
  constructor() { this.s = new Lean(); this.c = new Lean(); this.l = new Lean(); this.r = new Lean(); this.g = new Lean(); }
  /** What comes next stands on side `q` (0 — its +z, then by quarters): x along it, y up, z out of it. */
  on(q = 0, at = [0, 0, 0]) { const e = new THREE.Euler(0, q * Math.PI / 2, 0), p = new THREE.Vector3(...at).applyEuler(e).toArray(); for (const x of [this.s, this.c, this.l, this.r, this.g]) x.at(p, e); return this; }
  geo() { return join([[this.s, 0, 0], [this.c, 1, 0], [this.l, 0, 2.4], [this.r, 0, 0.22], [this.g, 2, 0]]); }
}
/** Shapes to one geometry; `tint` says how much of the good's colour a face takes (2 — a piece of rock: grey, unless the good itself is light), `glow` how much it shines by itself. */
function join(list) {
  const out = [];
  for (const [shape, tint, glow] of list) for (const gs of shape.lists.values()) for (const g of gs) {
    const n = g.attributes.position.count;
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n).fill(tint), 1));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
    out.push(g);
  }
  return mergeGeometries(out);
}

/** The frame that all share: beams in the kind's colour, corner castings, lifting eyes. */
function frame(B, beam = P.dark) {
  const s = B.on().s, c = H - E / 2, l = 2 * H - 0.26;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    s.box('paint', beam, [a * c, 0, b * c], [E, l, E], 0.014);
    s.box('paint', beam, [0, a * c, b * c], [l, E, E], 0.014).box('paint', beam, [a * c, b * c, 0], [E, E, l], 0.014);
    for (const y of [-1, 1]) s.box('paint', P.black, [a * (H - 0.07), y * (H - 0.07), b * (H - 0.07)], [0.142, 0.142, 0.142], 0.02);
    s.put('metal', P.iron, new THREE.CylinderGeometry(0.032, 0.032, 0.012, 10), [a * (H - 0.07), H, b * (H - 0.07)]);
  }
  return B;
}
/** The header of a side: a band in the good's colour with a dark display. */
function head(B, q) {
  B.on(q);
  B.c.box('paint', 0xffffff, [0, (HEAD + 0.48) / 2, FRONT - 0.02], [0.962, 0.176, 0.04], 0.008);
  B.s.box('paint', 0x0b1013, [0, PANEL.y, FRONT + 0.001], [PANEL.w + 0.03, PANEL.h + 0.012, 0.012], 0.005);
}
const WHOLE = [0, 1, 2, 3], REST = [1, 2, 3], MID = (DOOR[0] + DOOR[1]) / 2, TALL = DOOR[1] - DOOR[0];
const TILT = new THREE.Euler(0, 0, Math.PI / 4);
/** A leaf's slab: `x` counts from its hinge. */
const slab = (B, X, color, t = 0.04, r = 0.012) => B.s.box('paint', color, [X(0.2395), MID, -t / 2], [0.473, TALL, t], r);
/** The bar that a hand takes, in a dark hollow. */
const pull = (B, X, x = HALF - PULL.x) => { B.s.box('paint', P.black, [X(x), PULL.y, 0.0005], [0.05, 0.25, 0.005], 0).box('metal', P.steel, [X(x), PULL.y, 0.022], [0.018, 0.2, 0.016], 0.006); for (const k of [-1, 1]) B.s.box('metal', P.steel, [X(x), PULL.y + k * 0.09, 0.01], [0.018, 0.02, 0.022], 0); };
const socket = (B, q) => B.on(q).s.cyl('paint', P.orange, [SOCKET[0], SOCKET[1], FRONT + 0.004], 0.056, 0.012, 'z', {seg: 16, ch: 0.002}).cyl('paint', P.black, [SOCKET[0], SOCKET[1], FRONT + 0.008], 0.042, 0.012, 'z', {seg: 16, ch: 0.002});

/**
 * The kinds with doors: `beam` — the colour of the frame, `wall` of the room
 * inside, `room` its half width; `leaf(B, X)` draws half a door from its
 * hinge; `more(B, q)` what else a side carries; `far` the plain copy's colour.
 */
const KIND = {
  crate: {
    beam: P.dark, wall: P.light, far: P.light, swing: 1.95,
    leaf(B, X) {
      slab(B, X, P.light); pull(B, X);
      B.c.box('paint', 0xffffff, [X(0.1), MID, 0.003], [0.05, TALL, 0.012], 0.002);
      B.s.box('paint', P.steel, [X(0.1), 0.2, 0.011], [0.085, 0.07, 0.014], 0).box('paint', P.dark, [X(0.25), -0.41, 0.001], [0.17, 0.028, 0.004], 0);
    },
  },
  cold: {
    beam: 0xe6ecf0, wall: 0xf1f5f7, far: 0xe9eef1, ice: true, swing: 1.85,
    leaf(B, X) {
      slab(B, X, 0xedf1f4, 0.06, 0.026); pull(B, X);
      B.l.box('paint', 0x58c8ff, [X(0.2395), -0.375, 0.001], [0.473, 0.024, 0.006], 0);
      for (const y of [-0.418, -0.44]) B.s.box('paint', P.slate, [X(0.24), y, 0.001], [0.34, 0.01, 0.004], 0);
    },
  },
  sealed: {
    beam: 0x7f8992, wall: 0x3b424a, far: 0x2e343b, swing: 1.75,
    leaf(B, X) {
      slab(B, X, 0x2c3239, 0.05, 0.016); pull(B, X, 0.3);
      // Steel round the edge: it is a case, not a box.
      for (const y of [DOOR[0] + 0.02, DOOR[1] - 0.02]) B.s.box('metal', P.iron, [X(0.2395), y, 0.002], [0.45, 0.018, 0.006], 0);
      B.s.box('metal', P.iron, [X(0.02), MID, 0.002], [0.018, 0.72, 0.006], 0);
    },
    /** Half of the seal: a plate over the joint. */
    seal(B, X) { B.s.box('paint', P.orange, [X(0.438), PULL.y, 0.009], [0.084, 0.15, 0.016], 0.004).box('metal', P.steel, [X(0.424), PULL.y, 0.018], [0.02, 0.1, 0.006], 0); },
  },
  rack: {
    beam: P.yellow, wall: 0x2a3037, far: 0x33393f, room: 0.385, swing: 2.0,
    leaf(B, X) {
      for (const x of [0.018, 0.458]) B.s.box('paint', P.dark, [X(x), MID, -0.012], [0.03, TALL, 0.024], 0.005);
      for (const y of [DOOR[0] + 0.016, DOOR[1] - 0.016]) B.s.box('paint', P.dark, [X(0.2395), y, -0.012], [0.45, 0.03, 0.024], 0.005);
      B.s.box('paint', P.dark, [X(0.33), PLATE.y, -0.005], [0.29, 0.36, 0.012], 0);
      B.s.box('metal', P.steel, [X(0.425), PULL.y, 0.016], [0.018, 0.2, 0.016], 0.006).box('paint', P.dark, [X(0.24), PULL.y, -0.012], [0.45, 0.026, 0.02], 0);
    },
    /** The batteries behind the gate: nine on a side, a green line on each; the socket for a vehicle. */
    more(B, q, shutSide = true) {
      socket(B, q);
      if (shutSide) for (const y of [-0.355, -0.105, 0.145]) for (const x of [-0.305, 0, 0.305]) {
        B.c.box('paint', 0xffffff, [x, y, 0.43], [0.285, 0.225, 0.06], 0.012);
        B.l.box('paint', 0x45e07a, [x, y + 0.072, 0.461], [0.17, 0.016, 0.004], 0);
      }
    },
  },
  charge: {
    beam: P.black, wall: 0x6a3a33, far: 0xb8332a, swing: 1.95,
    leaf(B, X) {
      slab(B, X, 0xbf3328, 0.05); pull(B, X);
      for (const x of [0.055, 0.115]) B.s.box('paint', P.black, [X(x), MID, 0.006], [0.03, 0.7, 0.018], 0.004);
      // The sign of a blast: a white rhomb, a core and two rays.
      const y = -0.29, x = X(0.255);
      B.s.box('paint', P.white, [x, y, 0.002], [0.17, 0.17, 0.006], 0, TILT).box('paint', 0xbf3328, [x, y, 0.0035], [0.142, 0.142, 0.006], 0, TILT).box('paint', P.white, [x, y, 0.005], [0.126, 0.126, 0.006], 0, TILT);
      for (const a of [0, 1]) B.s.box('paint', P.black, [x, y, 0.0075], [0.092, 0.015, 0.004], 0, new THREE.Euler(0, 0, a * Math.PI / 2 + 0.35));
      B.s.box('paint', P.black, [x, y, 0.0085], [0.042, 0.042, 0.004], 0, TILT);
    },
  },
};
/** The room inside a kind: half its width, floor, ceiling, back, the shelf's top. */
export const roomOf = (pack) => { const x = KIND[pack]?.room ?? 0.455; return {x, y0: -0.46, y1: 0.285, z0: -x + 0.005, z1: 0.42, shelf: -0.1}; };

/** The two leaves of a side, shut. */
function shut(B, K, q) {
  for (const k of [-1, 1]) { const X = (d) => -k * d; B.on(q, [k * HALF, 0, FRONT]); K.leaf(B, X); K.seal?.(B, X); }
}
function shell(B, K) {
  frame(B, K.beam);
  for (const q of WHOLE) head(B, q);
  B.on().s.box('paint', K.beam === P.dark ? P.light : K.beam, [0, 0.515, 0], [0.98, 0.05, 0.98], 0.01).box('paint', P.slate, [0, 0.543, 0], [0.62, 0.014, 0.62], 0.004).box('paint', P.slate, [0, -0.52, 0], [0.98, 0.04, 0.98], 0);
}
/** A closed container of a kind with doors. */
function whole(K) {
  const B = new Body();
  shell(B, K);
  B.s.box('paint', 0x14181b, [0, MID, 0], [0.9, 0.79, 0.9], 0);
  for (const q of WHOLE) { shut(B, K, q); K.more?.(B, q); }
  return B.geo();
}
/** The same with its side 0 open: a lit room with a shelf. */
function hollow(name) {
  const B = new Body(), K = KIND[name], R = roomOf(name), y = (R.y0 + R.y1) / 2, h = R.y1 - R.y0, z1 = FRONT - 0.062, z = (R.z0 + z1) / 2, d = z1 - R.z0, w = K.wall;
  shell(B, K);
  for (const q of REST) { shut(B, K, q); K.more?.(B, q); }
  K.more?.(B, 0, false);
  B.on(0);
  B.r.box('paint', w, [0, y, R.z0 - 0.01], [2 * R.x + 0.04, h + 0.04, 0.02], 0);
  for (const a of [-1, 1]) B.r.box('paint', w, [a * (R.x + 0.0125), y, z], [0.025, h + 0.04, d], 0);
  B.r.box('paint', w, [0, R.y0 - 0.01, z], [2 * R.x + 0.04, 0.02, d], 0).box('paint', w, [0, R.y1 + 0.01, z], [2 * R.x + 0.04, 0.02, d], 0);
  B.r.box('paint', w, [0, R.shelf - 0.012, z - 0.02], [2 * R.x, 0.022, d - 0.06], 0);
  B.s.box('metal', P.steel, [0, R.shelf - 0.012, z1 - 0.045], [2 * R.x, 0.026, 0.012], 0);
  // Between the room and the frame, when the room is narrower.
  if (K.room) for (const a of [-1, 1]) B.s.box('paint', P.dark, [a * (R.x + 0.06), y, z1 - 0.01], [0.09, h + 0.04, 0.02], 0);
  B.l.box('paint', K.ice ? 0xbfe9ff : 0xfff3df, [0, R.y1 - 0.004, z1 - 0.05], [1.7 * R.x, 0.01, 0.03], 0);
  return B.geo();
}
/** One leaf on its hinge, at the origin. */
function leaf(K, k, seal) { const B = new Body(), X = (d) => -k * d; B.on(0); K.leaf(B, X); if (seal) K.seal?.(B, X); return B.geo(); }

/** A small seeded random, for the lumps. */
function random(seed) { let q = seed; return () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; }

function bin() {
  const B = new Body(), r = random(5);
  frame(B);
  for (const q of WHOLE) {
    head(B, q);
    B.s.box('paint', P.grey, [0, -0.09, 0.5], [0.98, 0.78, 0.04], 0.008);
    for (const u of [-0.42, -0.36, 0.36, 0.42]) B.s.box('paint', P.slate, [u, -0.09, 0.524], [0.03, 0.74, 0.02], 0.004);
  }
  const s = B.on().s, c = B.c, rock = B.g;
  s.box('paint', P.slate, [0, -0.52, 0], [0.98, 0.04, 0.98], 0);
  // Lumps of what was dug, up to a hand below the rim.
  rock.box('paint', 0x9a9a9a, [0, 0.36, 0], [0.95, 0.1, 0.95], 0);
  for (let i = 0; i < 34; i++) {
    const g = new THREE.IcosahedronGeometry(1, 0), k = 0.1 + r() * 0.09, v = 0.62 + r() * 0.5;
    (i % 5 < 3 ? rock : c).put('paint', new THREE.Color(v, v, v), g, [(r() - 0.5) * 0.82, 0.38 + r() * 0.11, (r() - 0.5) * 0.82], new THREE.Euler(r() * 6, r() * 6, r() * 6), [k, k * (0.7 + r() * 0.4), k * (0.8 + r() * 0.4)]);
  }
  return B.geo();
}

function tank() {
  const B = new Body();
  frame(B);
  B.s.cyl('paint', P.white, [0, 0, 0], 0.485, 1.0, 'y', {seg: 28, ch: 0.07}).cyl('paint', P.slate, [0, 0.515, 0], 0.17, 0.05, 'y', {seg: 20}).cyl('metal', P.steel, [0, 0.545, 0], 0.09, 0.03, 'y', {seg: 16});
  B.s.box('paint', P.slate, [0, -0.52, 0], [0.98, 0.04, 0.98], 0);
  for (const y of [-0.38, -0.14]) B.c.cyl('paint', 0xffffff, [0, y, 0], 0.494, 0.045, 'y', {seg: 28, ch: 0.004});
  for (const q of WHOLE) {
    head(B, q);
    B.s.box('paint', P.light, [0, 0.105, FRONT - 0.012], [0.6, 0.39, 0.024], 0.01);
    // The tap: a stub out of the tank, a blue lever, the nozzle.
    const [x, y, z] = TAP.nozzle;
    B.s.cyl('metal', P.steel, [x, y + 0.052, z - 0.075], 0.021, 0.16, 'z', {seg: 14}).cyl('metal', P.steel, [x, y + 0.03, z], 0.019, 0.062, 'y', {seg: 14}).cyl('metal', P.iron, [x, y + 0.052, z], 0.029, 0.05, 'y', {seg: 14});
    B.s.box('paint', P.blue, [x + 0.052, y + 0.084, z], [0.12, 0.014, 0.024], 0.005).cyl('paint', P.blue, [x, y + 0.08, z], 0.016, 0.02, 'y', {seg: 12});
  }
  return B.geo();
}

/** The plain copy for far away: the same outline and colours in a few boxes. */
function plain(name) {
  const B = new Body(), K = KIND[name], beam = K?.beam ?? P.dark, s = B.s, c = H - E / 2, S = 2 * H;
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.box('paint', beam, [a * c, 0, b * c], [E, S, E], 0).box('paint', beam, [0, a * c, b * c], [S, E, E], 0).box('paint', beam, [a * c, b * c, 0], [E, E, S], 0);
  if (K) s.box('paint', K.far, [0, -0.02, 0], [2 * FRONT, 1.06, 2 * FRONT], 0);
  else if (name === 'tank') { s.cyl('paint', P.white, [0, 0, 0], 0.485, 1.0, 'y', {seg: 12, ch: 0.07}); B.c.cyl('paint', 0xffffff, [0, -0.3, 0], 0.494, 0.12, 'y', {seg: 12, ch: 0}); } else {
    s.box('paint', P.grey, [0, -0.09, 0], [1.03, 0.8, 1.03], 0); B.c.box('paint', 0x8c8c8c, [0, 0.4, 0], [0.96, 0.12, 0.96], 0);
    for (const [x, z] of [[-0.24, -0.2], [0.22, -0.1], [-0.08, 0.24]]) B.c.put('paint', 0xb5b5b5, new THREE.IcosahedronGeometry(0.21, 0), [x, 0.44, z]);
  }
  for (const q of WHOLE) {
    B.on(q);
    B.c.box('paint', 0xffffff, [0, 0.39, FRONT - 0.01], [0.962, 0.18, 0.03], 0);
    B.s.box('paint', 0x0b1013, [0, PANEL.y, FRONT + 0.006], [PANEL.w, PANEL.h, 0.006], 0).box('paint', 0xe9edf0, [0, PLATE.y, FRONT + 0.004], [PLATE.w, PLATE.h, 0.008], 0);
    if (name === 'cold') B.l.box('paint', 0x58c8ff, [0, -0.375, FRONT + 0.004], [0.95, 0.03, 0.008], 0);
    if (name === 'sealed') B.s.box('paint', P.orange, [0, PULL.y, FRONT + 0.008], [0.168, 0.15, 0.016], 0);
    if (name === 'charge') for (const x of [-0.225, 0.225]) B.s.box('paint', P.white, [x, -0.29, FRONT + 0.003], [0.165, 0.165, 0.008], 0, TILT);
    if (name === 'rack') for (const y of [-0.355, -0.1]) for (const x of [-0.305, 0, 0.305]) { B.c.box('paint', 0xffffff, [x, y, FRONT], [0.27, 0.2, 0.012], 0); B.l.box('paint', 0x45e07a, [x, y + 0.06, FRONT + 0.008], [0.17, 0.02, 0.004], 0); }
    if (name === 'crate') for (const x of [-0.38, 0.38]) B.c.box('paint', 0xffffff, [x, MID, FRONT + 0.004], [0.05, TALL, 0.008], 0);
  }
  return B.geo();
}

/** Quads just before the sides: `list` of {q: side, u0, u1: a part of the width, dx, dz: another origin}, the picture cut the same way. */
export function sheets(list, {w, h, y, d}) {
  const pos = [], nor = [], uv = [], idx = [];
  list.forEach(({q = 0, u0 = -w / 2, u1 = w / 2, dx = 0, dz = d}, i) => {
    const a = q * Math.PI / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a));
    for (const [u, v] of [[u0, -1], [u1, -1], [u1, 1], [u0, 1]]) { const x = u + dx; pos.push(dz * s + x * c, y + v * h / 2, dz * c - x * s); nor.push(s, 0, c); uv.push(u / w + 0.5, (v + 1) / 2); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

let shared = null;
const N = 4; // plates in a row of the texture
/** A small sign of the kind beside the weight. */
const SIGN = {
  cold(x, s) { x.strokeStyle = '#2790cf'; x.lineWidth = s * 0.09; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { x.save(); x.rotate(i * Math.PI / 3); x.beginPath(); x.moveTo(0, -s * 0.46); x.lineTo(0, s * 0.46); for (const k of [-1, 1]) { x.moveTo(-s * 0.13, k * s * 0.42); x.lineTo(0, k * s * 0.27); x.lineTo(s * 0.13, k * s * 0.42); } x.stroke(); x.restore(); } },
  sealed(x, s) { x.fillStyle = '#b3261e'; x.beginPath(); x.moveTo(-s * 0.3, -s * 0.46); x.lineTo(s * 0.3, -s * 0.46); x.lineTo(s * 0.2, -s * 0.06); x.quadraticCurveTo(0, s * 0.16, -s * 0.2, -s * 0.06); x.fill(); x.fillRect(-s * 0.045, 0, s * 0.09, s * 0.36); x.fillRect(-s * 0.2, s * 0.34, s * 0.4, s * 0.1); },
  charge(x, s) { x.fillStyle = '#b3261e'; x.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? s * 0.2 : s * 0.5, a = i * Math.PI / 8; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); },
  rack(x, s) { x.fillStyle = '#1f8f4a'; x.beginPath(); x.moveTo(s * 0.1, -s * 0.48); x.lineTo(-s * 0.28, s * 0.08); x.lineTo(-s * 0.02, s * 0.08); x.lineTo(-s * 0.1, s * 0.48); x.lineTo(s * 0.28, -s * 0.1); x.lineTo(s * 0.02, -s * 0.1); x.fill(); },
};
function build(goods) {
  const ids = Object.keys(goods), canvas = document.createElement('canvas'), pw = 336, ph = 204;
  canvas.width = pw * N; canvas.height = ph * N;
  const x = canvas.getContext('2d', {willReadFrequently: true}), cap = (t) => t[0].toUpperCase() + t.slice(1);
  ids.forEach((id, i) => {
    const G = goods[id], x0 = (i % N) * pw, y0 = Math.floor(i / N) * ph, name = cap(G.short), sign = SIGN[G.pack];
    x.fillStyle = '#eef1f3'; x.fillRect(x0, y0, pw, ph);
    x.fillStyle = G.color; x.fillRect(x0, y0, pw, 22); x.fillRect(x0, y0 + ph - 10, pw, 10);
    x.fillStyle = '#181c20'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let s = 90; do { x.font = `700 ${s}px ${FONT}`; s -= 3; } while (s > 34 && x.measureText(name).width > pw - 24);
    x.fillText(name, x0 + pw / 2, y0 + 88);
    x.fillStyle = '#3a4148'; x.font = `600 44px ${FONT}`;
    const w = x.measureText(`${G.unit_kg} кг`).width;
    x.fillText(`${G.unit_kg} кг`, x0 + pw / 2 + (sign ? 36 : 0), y0 + 159);
    if (sign) { x.save(); x.translate(x0 + pw / 2 - w / 2 - 10, y0 + 157); sign(x, 58); x.restore(); }
  });
  const map = slimTexture(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const body = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.06});
  body.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tint;\nattribute float glow;\nvarying float vGlow;').replace('#include <color_vertex>', 'vGlow = glow;\nvColor = vec4( 1.0 );\n#ifdef USE_COLOR\n vColor.rgb *= color;\n#endif\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb *= tint > 1.5 ? mix( vec3( 0.125, 0.115, 0.105 ), instanceColor.rgb, smoothstep( 0.42, 0.6, dot( instanceColor.rgb, vec3( 0.333 ) ) ) ) : mix( vec3( 1.0 ), instanceColor.rgb, tint );\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
  };
  body.customProgramCacheKey = () => 'goods-body';
  const face = new THREE.MeshStandardMaterial({map, roughness: 0.55, metalness: 0});
  face.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = ( cell + uv ) / ${N.toFixed(1)};\n#endif`);
  };
  face.customProgramCacheKey = () => 'goods-face';
  const at = Object.fromEntries(ids.map((id, i) => [id, [i % N, N - 1 - Math.floor(i / N)]]));
  const near = {bin: bin(), tank: tank()}, far = {};
  for (const [k, K] of Object.entries(KIND)) near[k] = whole(K);
  for (const k of PACKS) far[k] = plain(k);
  return {near, far, plates: sheets(WHOLE.map((q) => ({q})), PLATE), body, face, at, goods, open: {}, cartons: {}};
}
export const PACKS = ['crate', 'bin', 'tank', 'cold', 'sealed', 'rack', 'charge'];
export const packOf = (goods, id) => { const p = goods[id]?.pack; return PACKS.includes(p) ? p : 'crate'; };
const Z = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
/** Beyond this a container is a few boxes, m. */
export const FAR = 38;

function pool(group, name, geo, mat, n, part, tint) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.name = `${name}:${part}`; m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.keep = true;
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, Z); if (tint) m.setColorAt(i, C.set(0xffffff)); }
  group.add(m);
  return m;
}

/**
 * Room for `n` containers: `begin()`, `add(matrix, good, far)` for each, `end()`.
 * `group` holds the meshes; their positions are the caller's.
 */
export function containers(goods, n, name = 'goods') {
  const S = (shared ??= build(goods)), group = new THREE.Group();
  group.name = name;
  const sets = {};
  for (const k of PACKS) { sets[k] = pool(group, name, S.near[k], S.body, n, k, true); sets[`${k}:far`] = pool(group, name, S.far[k], S.body, n, `${k}-far`, true); }
  const pg = S.plates.clone(), cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  pg.setAttribute('cell', cell);
  const face = pool(group, name, pg, S.face, n, 'plate', false), all = [...Object.values(sets), face];
  let total = 0;
  return {
    group,
    get count() { return total; },
    begin() { total = 0; for (const m of all) m.count = 0; },
    add(matrix, good, far = false) {
      const G = S.goods[good], k = packOf(S.goods, good), m = sets[far ? `${k}:far` : k], i = m.count, j = face.count;
      if (i >= n) return;
      total++;
      m.setMatrixAt(i, matrix); m.setColorAt(i, C.set(G?.color ?? '#c9cfd4')); m.count++;
      if (far || j >= n) return;
      face.setMatrixAt(j, matrix); const c = S.at[good] ?? [0, 0]; cell.setXY(j, c[0], c[1]); face.count++;
    },
    end() {
      for (const m of all) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
      if (face.count) cell.needsUpdate = true;
    },
    /** Cull by a ball that holds all of them (in the group's metres). */
    ball(b) { for (const m of all) { m.boundingSphere = b; m.frustumCulled = true; } },
  };
}

/** The parts of an open container of a kind, built once. */
function opened(S, k, cut) { return S.open[`${k}${cut ? ':cut' : ''}`] ??= {core: S.open[k]?.core ?? hollow(k), L: leaf(KIND[k], -1, !cut), R: leaf(KIND[k], 1, !cut)}; }
/** The half of the name plate that a leaf carries, in the leaf's own axes. */
const halfPlate = (k) => sheets([{u0: k < 0 ? -PLATE.w / 2 : 0, u1: k < 0 ? 0 : PLATE.w / 2, dx: -k * HALF, dz: PLATE.d - FRONT}], PLATE);

/** Closed boxes of the same goods, behind the row that a hand takes from. */
function carton(K) {
  const B = new Body();
  B.on().r.box('paint', K.ice ? 0xdfe8ee : 0xb9976f, [0, 0, 0], [1, 1, 1], 0);
  B.c.box('paint', 0xffffff, [0, 0, 0], [0.2, 1.004, 1.004], 0);
  return B.geo();
}
/**
 * One container by itself with a door that opens: `set(k, side)` turns the
 * leaves (0 shut … 1 open) on that side (0 its +z, 1 +x, 2 −z, 3 −x).
 * `inside` turns with the side: what stands on the shelf hangs there.
 */
export function openCase(goods, good, cut = false) {
  const S = (shared ??= build(goods)), k = packOf(goods, good), group = new THREE.Group(), inside = new THREE.Group();
  group.name = `open-${good}`; group.add(inside);
  const T = opened(S, k, cut), color = new THREE.Color(goods[good]?.color ?? '#c9cfd4'), I = new THREE.Matrix4();
  const one = (geo, mat, part, to) => { const m = pool(to, group.name, geo, mat, 1, part, mat === S.body); m.setMatrixAt(0, I); if (mat === S.body) m.setColorAt(0, color); m.count = 1; m.visible = true; m.frustumCulled = true; return m; };
  const face = (sheet, to, part) => { const g = sheet.clone(); g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(S.at[good] ?? [0, 0]), 2)); return one(g, S.face, part, to); };
  one(T.core, S.body, 'core', inside);
  face(S.rest ??= sheets(REST.map((q) => ({q})), PLATE), inside, 'plates');
  const hinges = [-1, 1].map((s, i) => {
    const h = new THREE.Group();
    h.position.set(s * HALF, 0, FRONT); inside.add(h);
    one(i ? T.R : T.L, S.body, i ? 'right' : 'left', h);
    face((S.halves ??= [halfPlate(-1), halfPlate(1)])[i], h, 'plate');
    return h;
  });
  const M = roomOf(k), stock = pool(inside, group.name, S.cartons[k] ??= carton(KIND[k]), S.body, 8, 'stock', true), PV = new THREE.Vector3(), SV = new THREE.Vector3(), Q0 = new THREE.Quaternion();
  for (let i = 0; i < 8; i++) stock.setColorAt(i, color);
  stock.frustumCulled = true;
  let had = '';
  return {
    group, inside, pack: k, good, cut,
    /** `part` 0 … 1 of the full load stands behind the front row, which begins at `z`. */
    fill(part, z) {
      const n = Math.max(0, Math.min(8, Math.ceil(part * 8 - 1e-6))), key = `${n}|${z.toFixed(3)}`;
      if (key === had) return;
      had = key; stock.count = n; stock.visible = n > 0;
      const w = 2 * M.x / 4, d = z - M.z0 - 0.01;
      if (d < 0.04) { stock.visible = false; return; }
      for (let i = 0; i < n; i++) {
        const low = i < 4, y0 = low ? M.y0 : M.shelf, y1 = low ? M.shelf - 0.03 : M.y1, h = (y1 - y0) * 0.84;
        stock.setMatrixAt(i, I.clone().compose(PV.set(((i % 4) - 1.5) * w, y0 + h / 2 + 0.001, M.z0 + 0.005 + d / 2), Q0, SV.set(w - 0.012, h, d)));
      }
      stock.instanceMatrix.needsUpdate = true; stock.boundingSphere = null;
    },
    set(open, side) { inside.rotation.y = side * Math.PI / 2; const a = open * KIND[k].swing; hinges[0].rotation.y = -a; hinges[1].rotation.y = a; },
  };
}
