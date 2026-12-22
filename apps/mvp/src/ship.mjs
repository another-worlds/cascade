// The universal ship («универсальное судно») of the MVP: hull, walkable
// interior, cockpit with four MFDs, cargo cassette, landing gear.
//
// Ship-local frame (ARCHITECTURE.md, crates/cascade-core/src/mvp/flight.rs):
// −Z forward (nose z = −9, tail z = +9), +X starboard, +Y up, origin at the
// hull centre, gear bottom y = −3.5; hull box ±5 × ±3.5 × ±9 m.
// Numbers fixed by the core and matched here exactly (economy.rs): cassette
// cell centres x = ±0.7, z = 3.0 / 4.25 / 5.5 on the hold floor y = −2.5
// (crate centre y = −1.875); service hatch of the power block (4.6, 0, 1.0).
//
// Decks (agent's call, 2026-12-21, fits 7 m): main deck y = −2.5 (crew
// vestibule under the cockpit, corridor, cassette bay level with the cargo
// door sill, 1 m above the ground); upper deck y = −0.2 (cockpit at the
// front, a hab nook with bunk and locker behind it). Crew entrance at the
// front under the cockpit: an airstair door that lowers from the vestibule to
// the ground; an inner stair (8 rises of 0.29 m) joins the decks.
//
// Look: clean light panels, graphite, warm metal, one accent (signal
// orange); only lamps and screens glow; everything near the eye is bevelled.
import * as THREE from 'three';
import {navLights} from './places.mjs';
import {drawShipStatus, drawRoute, drawModules, drawRadar, SAMPLE, MFD_W, MFD_H, COL} from './mfd.mjs';

const D2R = Math.PI / 180;

// ------------------------------------------------------------ fixed numbers

export const GEAR_Y = -3.5;
export const MAIN_DECK = -2.5;
export const UPPER_DECK = -0.2;
export const HULL_HALF = [5, 3.5, 9];
/** Crate centres of the six cassette cells (core CELLS). Cell i: lane i % 2, row i / 2. */
export const CELLS = [
  [-0.7, -1.875, 3.0], [0.7, -1.875, 3.0],
  [-0.7, -1.875, 4.25], [0.7, -1.875, 4.25],
  [-0.7, -1.875, 5.5], [0.7, -1.875, 5.5],
];
export const SCU = 1.25;
export const SERVICE_HATCH = [4.6, 0, 1.0];
/** The pilot's eyes, seated. */
export const EYE = [0, 1.05, -5.3];
/** Cargo door opening in the rear face z = 8.85: x ±1.45, y −2.5 … −0.9. */
const CARGO_Z = 8.85;
const CARGO_DOOR = {x: 1.45, y0: -2.5, y1: -0.9};
/** Crew door in the front face z = −7.0: x ±0.5, y −2.5 … −0.4. */
const FRONT_Z = -7.0;
const CREW_DOOR = {x: 0.5, y0: -2.5, y1: -0.4};
/** Inner stair: port side, climbs aft from z −3.0 (main deck) to −0.76 (upper deck). */
const ISTAIR = {x0: -1.4, x1: -0.5, z0: -3.0, tread: 0.32, rises: 8};
const IRISE = (UPPER_DECK - MAIN_DECK) / ISTAIR.rises;
const ISTAIR_TOP = ISTAIR.z0 + (ISTAIR.rises - 1) * ISTAIR.tread; // −0.76
const WELL = {x0: -1.4, x1: -0.5, z0: -3.3, z1: ISTAIR_TOP};
/** Bay front wall (main deck) and the upper deck's aft wall, z. */
const BAY_Z = 1.55;
const UPPER_AFT = 1.45;
/** Hab nook furniture (upper deck). */
const BUNK = {x0: -1.95, x1: -0.05, z0: 0.62, z1: 1.38};
const LOCKER = {x0: 1.45, x1: 1.95, z0: -0.3, z1: 0.9};
/** Outer airstair: 4 rises of 0.25 m, treads 0.32 m, from the door sill forward. */
const OSTAIR = {rises: 4, tread: 0.32, half: 0.5};

// MFD placement around the seated eye: azimuth (deg, + to starboard),
// elevation (deg, − down), distance (m). One size for all four.
export const MFD_SIZE = [0.24, 0.18];
const MFD_PLACE = {
  left: {az: -31, el: -20.5, d: 0.68},
  right: {az: 31, el: -20.5, d: 0.68},
  top: {az: 0, el: -28.6, d: 0.70},
  bottom: {az: 0, el: -46, d: 0.60},
};
const BTN_PLACE = {left: {az: -15.6, el: -27.5, d: 0.70}, right: {az: 15.6, el: -27.5, d: 0.70}};
/** Side pods (nacelles): centre x = ±3.6, outer face x = ±4.6 (the hatch). */
const POD_X = 3.6;
const ENGINE_Y = -0.4;
const VTOL_Z = [-3.4, 3.2];
const BTN_SIZE = [0.058, 0.165];
const BTN_LOGICAL = [160, 455];
const BTN_LABELS = {left: ['ПИТ', 'ДВГ', 'ШАС', 'ФАР', 'ДВР'], right: ['КВТ', 'РАД', 'ЛАЗ', 'ЛУЧ', 'ГРУЗ']};

// ------------------------------------------------------------ materials

function makeMaterials() {
  const std = (color, rough, metal = 0.05, extra = {}) =>
    new THREE.MeshStandardMaterial({color, roughness: rough, metalness: metal, ...extra});
  const m = {
    hull: std(0xc9cdd0, 0.5, 0.08),
    hullDark: std(0x2f343a, 0.55, 0.15),
    metal: std(0xa48660, 0.38, 0.55),
    accent: std(0xe07428, 0.5, 0.05),
    // Interior lining: a warm mid grey, so the lit cabin reads warm and the
    // canopy surround does not glare.
    inner: std(0x8f8d89, 0.72, 0.03),
    innerBack: std(0x8f8d89, 0.72, 0.03, {side: THREE.BackSide}),
    graphite: std(0x272c31, 0.62, 0.12),
    // The inside of an opening (the service hatch): nearly black, matte.
    recess: std(0x0b0d0f, 0.95, 0.0),
    floor: std(0x454b51, 0.85, 0.05),
    // Canopy: tinted from outside, nearly clear from inside (two meshes).
    glass: new THREE.MeshStandardMaterial({color: 0x23323d, roughness: 0.08, metalness: 0.35,
      transparent: true, opacity: 0.55, depthWrite: false, side: THREE.FrontSide}),
    glassIn: new THREE.MeshStandardMaterial({color: 0x2a3a46, roughness: 0.1, metalness: 0.1,
      transparent: true, opacity: 0.12, depthWrite: false, side: THREE.BackSide}),
    lamp: new THREE.MeshBasicMaterial({color: 0xfff0d8}),
    lampOff: new THREE.MeshBasicMaterial({color: 0x3a3c3e}),
    landing: new THREE.MeshBasicMaterial({color: 0xffffff}),
    navR: new THREE.MeshBasicMaterial({color: 0xff2a1a}),
    navG: new THREE.MeshBasicMaterial({color: 0x22ff66}),
    hatchLamp: new THREE.MeshBasicMaterial({color: 0xffb53d}),
    cellOn: new THREE.MeshBasicMaterial({color: 0x5fe08a}),
    cellOff: new THREE.MeshBasicMaterial({color: 0x30383c}),
    glow: new THREE.MeshBasicMaterial({color: 0x9fd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false}),
    vtolGlow: new THREE.MeshBasicMaterial({color: 0x7fc8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false}),
  };
  m.lip = m.inner;
  m.pillar = m.hullDark;
  return m;
}

// Class of each material for the cockpit view test (glass / console / frame).
const MAT_CLASS = {lip: 'console', pillar: 'pillar', glass: 'glass', graphite: 'console', hull: 'frame', hullDark: 'frame', innerBack: 'frame', inner: 'frame', metal: 'frame'};

// ------------------------------------------------------------ geometry batch

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();

/** Collects triangles per material key and builds one mesh per key. */
class Batch {
  constructor() { this.parts = new Map(); }
  _get(key) {
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, p = {pos: [], nor: []});
    return p;
  }
  /** One flat triangle; `out` (a point) makes the normal face away from it. */
  tri(key, a, b, c, out = null, both = false) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    if (out) {
      const cx = (a[0] + b[0] + c[0]) / 3 - out[0], cy = (a[1] + b[1] + c[1]) / 3 - out[1], cz = (a[2] + b[2] + c[2]) / 3 - out[2];
      if (nx * cx + ny * cy + nz * cz < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
    }
    const p = this._get(key);
    p.pos.push(...a, ...b, ...c);
    p.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    if (both) {
      p.pos.push(...a, ...c, ...b);
      p.nor.push(-nx, -ny, -nz, -nx, -ny, -nz, -nx, -ny, -nz);
    }
  }
  quad(key, a, b, c, d, out = null, both = false) {
    this.tri(key, a, b, c, out, both);
    this.tri(key, a, c, d, out, both);
  }
  /** A smooth triangle with given normals (front face turned to match them). */
  triN(key, a, b, c, na, nb, nc, both = false) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * (na[0] + nb[0] + nc[0]) + gy * (na[1] + nb[1] + nc[1]) + gz * (na[2] + nb[2] + nc[2]) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    const p = this._get(key);
    p.pos.push(...a, ...b, ...c);
    p.nor.push(...na, ...nb, ...nc);
    if (both) {
      p.pos.push(...a, ...c, ...b);
      p.nor.push(...na.map((x) => -x), ...nc.map((x) => -x), ...nb.map((x) => -x));
    }
  }
  /** Any three.js geometry, placed by `matrix`. */
  geo(key, geometry, matrix = null, both = false) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    const pa = g.attributes.position.array, na = g.attributes.normal.array;
    const nm = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
    const p = this._get(key);
    const tri = [];
    for (let i = 0; i < pa.length; i += 3) {
      _v.set(pa[i], pa[i + 1], pa[i + 2]);
      _n.set(na[i], na[i + 1], na[i + 2]);
      if (matrix) { _v.applyMatrix4(matrix); _n.applyMatrix3(nm).normalize(); }
      tri.push([_v.x, _v.y, _v.z, _n.x, _n.y, _n.z]);
      if (tri.length === 3) {
        for (const t of tri) { p.pos.push(t[0], t[1], t[2]); p.nor.push(t[3], t[4], t[5]); }
        if (both) for (const t of [tri[0], tri[2], tri[1]]) { p.pos.push(t[0], t[1], t[2]); p.nor.push(-t[3], -t[4], -t[5]); }
        tri.length = 0;
      }
    }
    if (g !== geometry) g.dispose();
  }
  /** A bevelled box (chamfered edges `b`) centred at `c`, optional rotation (Euler, rad). */
  box(key, c, size, b = 0, rot = null) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...c),
      rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)) : new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    if (b <= 0) {
      const g = new THREE.BoxGeometry(...size);
      this.geo(key, g, m);
      g.dispose();
      return;
    }
    for (const [a, bb, cc] of bevelBoxTris(size, b)) {
      this.tri(key, _ap(m, a), _ap(m, bb), _ap(m, cc), c);
    }
  }
  /** A box between two corners (no rotation). */
  span(key, min, max, b = 0) {
    this.box(key, [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      [max[0] - min[0], max[1] - min[1], max[2] - min[2]], b);
  }
  /** A cylinder from p to q. */
  cyl(key, p, q, r0, r1 = r0, seg = 12, open = false, both = false) {
    const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q);
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, open);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1));
    this.geo(key, g, m, both);
    g.dispose();
  }
  build(mats, group, cls = true) {
    for (const [key, p] of this.parts) {
      if (!p.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mats[key]);
      mesh.name = key;
      if (cls) mesh.userData.cls = MAT_CLASS[key] ?? 'other';
      if (key === 'glass') {
        mesh.renderOrder = 2;
        const inner = new THREE.Mesh(g, mats.glassIn);
        inner.name = 'glass-in';
        inner.renderOrder = 2;
        inner.userData.cls = 'glass';
        group.add(inner);
      }
      group.add(mesh);
    }
    return group;
  }
}

const _ap = (m, p) => { _v.set(p[0], p[1], p[2]).applyMatrix4(m); return [_v.x, _v.y, _v.z]; };

/** Triangles of a box with chamfered edges, centred at the origin. */
function bevelBoxTris(size, b) {
  const h = size.map((s) => s / 2);
  b = Math.min(b, h[0] * 0.45, h[1] * 0.45, h[2] * 0.45);
  const P = (s, axis) => [0, 1, 2].map((k) => s[k] * (k === axis ? h[k] : h[k] - b));
  const tris = [];
  const signs = [-1, 1];
  // Faces.
  for (let a = 0; a < 3; a++) for (const sa of signs) {
    const [u, w] = [0, 1, 2].filter((k) => k !== a);
    const pt = (su, sw) => { const s = [0, 0, 0]; s[a] = sa; s[u] = su; s[w] = sw; return P(s, a); };
    tris.push([pt(-1, -1), pt(1, -1), pt(1, 1)], [pt(-1, -1), pt(1, 1), pt(-1, 1)]);
  }
  // Edges.
  for (let a = 0; a < 3; a++) for (let c = a + 1; c < 3; c++) {
    const w = 3 - a - c;
    for (const sa of signs) for (const sc of signs) {
      const s0 = [0, 0, 0], s1 = [0, 0, 0];
      s0[a] = sa; s0[c] = sc; s0[w] = -1;
      s1[a] = sa; s1[c] = sc; s1[w] = 1;
      tris.push([P(s0, a), P(s1, a), P(s1, c)], [P(s0, a), P(s1, c), P(s0, c)]);
    }
  }
  // Corners.
  for (const sx of signs) for (const sy of signs) for (const sz of signs) {
    const s = [sx, sy, sz];
    tris.push([P(s, 0), P(s, 1), P(s, 2)]);
  }
  return tris;
}

// ------------------------------------------------------------ hull sections

/**
 * Twelve-point section: a chamfered body up to the belt line, a shoulder,
 * and a narrower top (`wu`) above it. Sides: 0 bottom, 1/11 lower chamfers,
 * 2/10 lower sides, 3/9 shoulders, 4/8 upper sides, 5/7 upper chamfers, 6 top.
 */
function section(z, yb, yt, w, wu, cb, ct, belt, inset = 0) {
  if (inset) { yb += inset; yt -= inset; w -= inset; wu -= inset; }
  const b0 = Math.max(yb + cb, Math.min(yt - ct, belt));
  const b1 = Math.min(yt - ct, b0 + Math.max(0.02, (w - wu) * 0.8));
  return {z, pts: [
    [-(w - cb), yb], [w - cb, yb], [w, yb + cb], [w, b0], [wu, b1], [wu, yt - ct],
    [wu - ct, yt], [-(wu - ct), yt], [-wu, yt - ct], [-wu, b1], [-w, b0], [-w, yb + cb],
  ]};
}

/** Eight-point chamfered section centred at x = cx (side pods). */
function podSection(z, cx, yb, yt, hw, c) {
  return {z, pts: [
    [cx - hw + c, yb], [cx + hw - c, yb], [cx + hw, yb + c], [cx + hw, yt - c],
    [cx + hw - c, yt], [cx - hw + c, yt], [cx - hw, yt - c], [cx - hw, yb + c],
  ]};
}

/** Loft between two sections; `pick(side)` returns a material key or null. */
function loft(batch, s0, s1, pick, both = () => false) {
  const n = s0.pts.length;
  let cx = 0, cy = 0;
  for (const p of [...s0.pts, ...s1.pts]) { cx += p[0]; cy += p[1]; }
  cx /= 2 * n; cy /= 2 * n;
  for (let k = 0; k < n; k++) {
    const key = pick(k);
    if (!key) continue;
    const a = [...s0.pts[k], s0.z], b = [...s0.pts[(k + 1) % n], s0.z];
    const c = [...s1.pts[(k + 1) % n], s1.z], d = [...s1.pts[k], s1.z];
    const out = [cx, cy, (s0.z + s1.z) / 2];
    batch.quad(key, a, b, c, d, out, both(k));
  }
}

/** A flat face in the plane z with optional holes; `normalZ` ±1. */
function capShape(batch, key, outline, holes, z, normalZ, both = false) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ShapeGeometry(shape);
  // Triangulate in XY, place at z, and turn each triangle to face normalZ.
  const g2 = g.toNonIndexed();
  g.dispose();
  const pa = g2.attributes.position.array;
  for (let i = 0; i < pa.length; i += 9) {
    const t = [0, 3, 6].map((o) => [pa[i + o], pa[i + o + 1], z]);
    batch.tri(key, t[0], t[1], t[2], [0, 0, z - normalZ], both);
  }
  g2.dispose();
}

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// ------------------------------------------------------------ the build

/**
 * Build the ship. Options: {mfd: true} (draw sample pages on the screens),
 * {screens: false} (no canvases: for workers and tests).
 * Returns {group, colliders, anchors, screens, set(state, dt), update(dt),
 * activeColliders(state), materials}.
 */
export function buildShip(opts = {}) {
  const mats = makeMaterials();
  const group = new THREE.Group();
  group.name = 'ship';
  const st = new Batch();

  // ---- hull: one loft of chamfered sections, nose to tail.
  const S = [
    section(-9.00, -0.30, 0.30, 0.70, 0.62, 0.15, 0.15, 0.0),
    section(-8.45, -0.45, 1.20, 1.45, 1.25, 0.30, 0.35, 0.0),
    section(-7.02, -0.30, 2.18, 2.20, 1.70, 0.30, 0.50, 0.35),
    section(FRONT_Z, -2.85, 2.18, 2.20, 1.70, 0.55, 0.50, 0.35),
    section(-4.40, -2.85, 2.30, 2.35, 2.00, 0.55, 0.60, 0.35),
    section(1.50, -2.85, 2.30, 2.40, 2.20, 0.55, 0.65, 0.35),
    section(7.40, -2.85, 1.70, 2.40, 2.10, 0.55, 0.55, 0.35),
    section(CARGO_Z, -2.75, 1.20, 2.30, 1.90, 0.50, 0.45, 0.35),
  ];
  const NS = 12;
  const lower = (k) => k === 0 || k === 1 || k === 11;
  const upperGlass = (k) => k >= 4 && k <= 8;
  loft(st, S[0], S[1], () => 'glass');
  loft(st, S[1], S[2], (k) => (lower(k) ? 'hullDark' : 'glass'));
  loft(st, S[2], S[3], (k) => (k >= 2 && k <= 10 ? 'hull' : null), () => true);
  const tone = (k) => (lower(k) || k === 2 || k === 10 ? 'hullDark' : 'hull');
  loft(st, S[3], S[4], (k) => (upperGlass(k) ? 'glass' : tone(k)), (k) => !lower(k) && !upperGlass(k));
  for (let i = 4; i < 7; i++) loft(st, S[i], S[i + 1], tone);
  // Nose cap: glass.
  capShape(st, 'glass', S[0].pts, [], S[0].z, -1);
  // Front face of the belly under the head, with the crew door.
  {
    const a = S[3].pts, b = S[2].pts;
    const outline = [a[2], b[2], b[1], b[0], b[11], a[11], a[0], a[1]];
    capShape(st, 'hullDark', outline, [rect(-CREW_DOOR.x, CREW_DOOR.y0, CREW_DOOR.x, CREW_DOOR.y1)], FRONT_Z, -1, true);
  }
  // Rear face with the cargo door.
  capShape(st, 'hull', S[7].pts, [rect(-CARGO_DOOR.x, CARGO_DOOR.y0, CARGO_DOOR.x, CARGO_DOOR.y1)], CARGO_Z, 1, true);
  // Inner lining from the cockpit's back (z −4.4) to the tail, seen from inside.
  const IN = 0.12;
  const SI = [
    section(-4.40, -2.85, 2.30, 2.35, 2.00, 0.55, 0.60, 0.35, IN),
    section(1.50, -2.85, 2.30, 2.40, 2.20, 0.55, 0.65, 0.35, IN),
    section(7.40, -2.85, 1.70, 2.40, 2.10, 0.55, 0.55, 0.35, IN),
    section(CARGO_Z, -2.75, 1.20, 2.30, 1.90, 0.50, 0.45, 0.35, IN),
  ];
  for (let i = 0; i < 3; i++) loft(st, SI[i], SI[i + 1], () => 'innerBack');
  // Ring between outer and inner shells at z −4.4 (the back of the cockpit).
  for (let k = 0; k < NS; k++) {
    const o0 = S[4].pts[k], o1 = S[4].pts[(k + 1) % NS], i0 = SI[0].pts[k], i1 = SI[0].pts[(k + 1) % NS];
    st.quad('inner', [...o0, -4.4], [...o1, -4.4], [...i1, -4.4], [...i0, -4.4], [0, 0, -4.4 - 1], true);
  }
  // Canopy frame: a slim bar along the A-ring (z −7.0) above the belt.
  for (let k = 4; k <= 8; k++) {
    const p0 = S[3].pts[k], p1 = S[3].pts[k + 1];
    st.cyl('pillar', [p0[0], p0[1], FRONT_Z - 0.01], [p1[0], p1[1], FRONT_Z - 0.01], 0.011, 0.011, 8);
  }

  // Seams: thin graphite rings that break the long hull into modules.
  for (const [z, yt, wu, ct] of [[-4.4, 2.30, 2.0, 0.6], [-1.45, 2.30, 2.1, 0.62], [1.5, 2.30, 2.2, 0.65], [4.45, 2.0, 2.15, 0.6], [7.4, 1.70, 2.10, 0.55]]) {
    const s = section(z, -2.87, yt + 0.02, 2.42, wu + 0.02, 0.55, ct, 0.35);
    for (let k = 2; k <= 9; k++) {
      const p0 = s.pts[k], p1 = s.pts[(k + 1) % 12];
      st.quad('hullDark', [...p0, z - 0.04], [...p1, z - 0.04], [...p1, z + 0.04], [...p0, z + 0.04], [0, 0, z]);
    }
  }

  // Panel lines along the hull: thin raised strips at the belt and the
  // roof shoulders (geometry, no texture), a warm metal rub strip.
  for (const sx of [-1, 1]) {
    st.box('hullDark', [sx * 2.405, 0.36, 1.8], [0.03, 0.035, 12.4], 0.008);
    st.box('metal', [sx * 2.41, -1.35, 1.7], [0.04, 0.09, 11.8], 0.015);
    st.box('hullDark', [sx * 1.3, 2.315, -1.45], [0.025, 0.02, 5.8], 0.006);
  }

  // ---- side pods: power, VTOL fans, main engines, gear wells.
  for (const sx of [-1, 1]) {
    const cx = POD_X * sx;
    const P = [
      podSection(-7.25, cx, -0.72, -0.12, 0.26, 0.10),
      podSection(-6.60, cx, -1.05, 0.30, 0.62, 0.22),
      podSection(-5.20, cx, -1.45, 0.65, 1.00, 0.35),
      podSection(5.60, cx, -1.45, 0.65, 1.00, 0.35),
      podSection(7.40, cx, -1.30, 0.50, 0.92, 0.32),
      podSection(8.85, cx, -1.10, 0.30, 0.80, 0.28),
    ];
    const pdark = (k) => k === 0 || k === 1 || k === 7;
    for (let i = 0; i < 5; i++) loft(st, P[i], P[i + 1], (k) => (pdark(k) ? 'hullDark' : 'hull'));
    capShape(st, 'hullDark', P[0].pts, [], P[0].z, -1);
    capShape(st, 'hullDark', P[5].pts, [], P[5].z, 1);
    // Panel seams on the pod's outer side.
    const ox = cx + sx * 1.003;
    st.span('hullDark', [Math.min(ox, ox + sx * 0.012), -0.16, -5.0], [Math.max(ox, ox + sx * 0.012), -0.12, 5.6]);
    for (const zz of [-2.2, 1.6, 4.6]) st.span('hullDark', [Math.min(ox, ox + sx * 0.012), -1.08, zz - 0.02], [Math.max(ox, ox + sx * 0.012), 0.28, zz + 0.02]);
    // Accent stripe along the pod top.
    st.span('accent', [cx - 0.1, 0.65, -4.6], [cx + 0.1, 0.67, 5.0]);
    // Main engine: a bell at the pod's tail.
    st.cyl('metal', [cx, ENGINE_Y, 8.6], [cx, ENGINE_Y, 9.0], 0.46, 0.56, 24, true, true);
    st.cyl('hullDark', [cx, ENGINE_Y, 8.55], [cx, ENGINE_Y, 8.66], 0.45, 0.45, 24);
    // VTOL fans: rings with grilles on top and bottom.
    for (const fz of VTOL_Z) {
      for (const [fy, dir] of [[0.65, 1], [-1.45, -1]]) {
        const ring = new THREE.TorusGeometry(0.62, 0.06, 8, 32);
        st.geo('metal', ring, new THREE.Matrix4().compose(new THREE.Vector3(cx, fy + 0.015 * dir, fz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)));
        ring.dispose();
        const disc = new THREE.CircleGeometry(0.6, 32);
        st.geo('graphite', disc, new THREE.Matrix4().compose(new THREE.Vector3(cx, fy - 0.03 * dir, fz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 * dir, 0, 0)), new THREE.Vector3(1, 1, 1)));
        disc.dispose();
        for (let g = -2; g <= 2; g++) {
          const hw = 0.6 * Math.cos(Math.asin(g / 2.6));
          st.span('hullDark', [cx - hw, fy - 0.02, fz + g * 0.22 - 0.025], [cx + hw, fy + 0.02, fz + g * 0.22 + 0.025]);
        }
      }
    }
    // Pylon between pod and hull.
    st.box('hullDark', [2.56 * sx, -0.35, 0.4], [0.26, 1.0, 9.6], 0.06);
  }
  // Service hatch of the power block on the starboard pod (core SERVICE_HATCH).
  {
    const [hx, hy, hz] = SERVICE_HATCH;
    // Only the opening is fixed: a dark recess in the pod's face and an
    // orange frame round it. The door itself and the block behind it are
    // live parts (work/props.mjs buildHatch), so the door really opens.
    st.box('recess', [hx + 0.012, hy, hz], [0.024, 0.6, 0.74], 0.004);
    st.span('accent', [hx + 0.05, hy + 0.33, hz - 0.45], [hx + 0.09, hy + 0.37, hz + 0.45]);
    st.span('accent', [hx + 0.05, hy - 0.37, hz - 0.45], [hx + 0.09, hy - 0.33, hz + 0.45]);
    st.span('accent', [hx + 0.05, hy - 0.33, hz - 0.45], [hx + 0.09, hy + 0.33, hz - 0.41]);
    st.span('accent', [hx + 0.05, hy - 0.33, hz + 0.41], [hx + 0.09, hy + 0.33, hz + 0.45]);
    st.box('hatchLamp', [hx + 0.08, hy + 0.3, hz - 0.56], [0.03, 0.05, 0.05], 0.005);
  }

  // ---- dorsal: radiator fins over the bay and a sensor mast.
  st.box('hull', [0, 2.38, -1.0], [1.1, 0.24, 5.0], 0.08);
  for (let i = 0; i < 7; i++) st.box('hullDark', [0, 2.505, -3.0 + i * 0.6], [0.8, 0.02, 0.22], 0.006);
  {
    const dome = new THREE.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    st.geo('hullDark', dome, new THREE.Matrix4().makeTranslation(0, 2.48, 0.9));
    dome.dispose();
    st.cyl('metal', [0, 2.7, 0.9], [0, 3.4, 0.9], 0.025, 0.015, 8);
    st.cyl('metal', [0.4, 2.48, 1.3], [0.4, 2.95, 1.3], 0.02, 0.012, 6);
  }
  // Nav lights: red port, green starboard at the pods' noses; white tail lamps.
  st.box('navR', [-POD_X, -0.42, -7.27], [0.16, 0.16, 0.06], 0.02);
  st.box('navG', [POD_X, -0.42, -7.27], [0.16, 0.16, 0.06], 0.02);

  // ---- crew entrance frame (front face) and cargo door frame (rear face).
  {
    const z = FRONT_Z - 0.02;
    st.span('accent', [-CREW_DOOR.x - 0.1, CREW_DOOR.y0, z - 0.02], [-CREW_DOOR.x - 0.04, CREW_DOOR.y1 + 0.06, z]);
    st.span('accent', [CREW_DOOR.x + 0.04, CREW_DOOR.y0, z - 0.02], [CREW_DOOR.x + 0.1, CREW_DOOR.y1 + 0.06, z]);
    // Handrails inside the door, warm metal.
    st.cyl('metal', [-0.62, -2.35, -6.9], [-0.62, -0.7, -6.9], 0.025);
    st.cyl('metal', [0.62, -2.35, -6.9], [0.62, -0.7, -6.9], 0.025);
    // Landing lamp over the door, and a lamp under the nose.
    st.box('landing', [0, -0.25, -7.05], [0.5, 0.05, 0.06], 0.01);
  }
  {
    const z = CARGO_Z + 0.02;
    const {x, y0, y1} = CARGO_DOOR;
    st.span('accent', [-x - 0.12, y0 - 0.2, z], [-x - 0.04, y1 + 0.1, z + 0.03]);
    st.span('accent', [x + 0.04, y0 - 0.2, z], [x + 0.12, y1 + 0.1, z + 0.03]);
    st.span('accent', [-x - 0.12, y1 + 0.04, z], [x + 0.12, y1 + 0.12, z + 0.03]);
    st.box('lamp', [-x - 0.3, y1 + 0.2, z + 0.02], [0.18, 0.05, 0.04], 0.01);
    st.box('lamp', [x + 0.3, y1 + 0.2, z + 0.02], [0.18, 0.05, 0.04], 0.01);
  }

  // ---- decks.
  // Main deck: vestibule + corridor, floor plate and walls.
  st.span('floor', [-1.4, MAIN_DECK - 0.1, FRONT_Z], [1.4, MAIN_DECK, BAY_Z]);
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? -1.46 : 1.4, x1 = sx < 0 ? -1.4 : 1.46;
    st.box('inner', [(x0 + x1) / 2, (MAIN_DECK - 0.35) / 2, (FRONT_Z + BAY_Z) / 2], [0.06, -0.35 - MAIN_DECK, BAY_Z - FRONT_Z], 0.01);
    // Light strip along the ceiling corner.
    st.box('lamp', [sx * 1.32, -0.42, (FRONT_Z + BAY_Z) / 2], [0.04, 0.03, BAY_Z - FRONT_Z - 0.6], 0.008);
    // Kick plate.
    st.span('graphite', [sx < 0 ? -1.4 : 1.36, MAIN_DECK, FRONT_Z + 0.1], [sx < 0 ? -1.36 : 1.4, MAIN_DECK + 0.12, BAY_Z - 0.05]);
  }
  // Upper deck slab (main deck ceiling) with the stairwell; floor plate on top.
  const slabs = [
    [[-1.5, -8.3], [1.5, FRONT_Z]],
    [[-2.25, FRONT_Z], [2.25, WELL.z0]],
    [[WELL.x1, WELL.z0], [2.25, WELL.z1]],
    [[-2.25, WELL.z0], [WELL.x0, WELL.z1]],
    [[-2.25, WELL.z1], [2.25, BAY_Z + 0.05]],
  ];
  for (const [a, b] of slabs) {
    st.span('inner', [a[0], -0.35, a[1]], [b[0], UPPER_DECK - 0.012, b[1]]);
    st.span('floor', [a[0], UPPER_DECK - 0.012, a[1]], [b[0], UPPER_DECK, b[1]]);
  }
  // Cockpit lining below the belt line (the hull there is graphite outside).
  for (const sx of [-1, 1]) st.box('inner', [sx * 2.12, 0.08, (FRONT_Z - 4.4) / 2], [0.04, 0.56, -4.4 - FRONT_Z], 0.01);
  // Upper deck aft wall (machinery behind) with a lit panel.
  st.span('inner', [-2.3, UPPER_DECK, UPPER_AFT], [2.3, 2.2, UPPER_AFT + 0.1]);
  st.box('graphite', [0, 1.0, UPPER_AFT - 0.02], [1.6, 0.9, 0.04], 0.015);
  st.box('lamp', [0, 1.98, UPPER_AFT - 0.03], [3.4, 0.03, 0.03], 0.008);
  // Upper deck ceiling light strips.
  for (const sx of [-1, 1]) st.box('lamp', [sx * 1.0, 2.13, -1.0], [0.05, 0.02, 4.8], 0.008);

  // Inner stair: treads, risers, stringers; railing on the upper deck.
  for (let i = 1; i < ISTAIR.rises; i++) {
    const top = MAIN_DECK + i * IRISE;
    const z0 = ISTAIR.z0 + (i - 1) * ISTAIR.tread;
    st.box('graphite', [(ISTAIR.x0 + ISTAIR.x1) / 2, top - 0.025, z0 + ISTAIR.tread / 2], [ISTAIR.x1 - ISTAIR.x0 - 0.02, 0.05, ISTAIR.tread], 0.012);
    st.box('accent', [(ISTAIR.x0 + ISTAIR.x1) / 2, top - 0.008, z0 + 0.03], [ISTAIR.x1 - ISTAIR.x0 - 0.06, 0.018, 0.04], 0.004);
    st.span('inner', [ISTAIR.x0, top - IRISE, z0 - 0.01], [ISTAIR.x1, top - 0.05, z0 + 0.01]);
  }
  {
    // Stringer on the open (starboard) side, a slanted plate.
    const len = Math.hypot(ISTAIR_TOP - ISTAIR.z0 + ISTAIR.tread, UPPER_DECK - MAIN_DECK);
    const ang = Math.atan2(UPPER_DECK - MAIN_DECK, ISTAIR_TOP - ISTAIR.z0 + ISTAIR.tread);
    st.box('graphite', [ISTAIR.x1 + 0.02, (MAIN_DECK + UPPER_DECK) / 2 - 0.12, (ISTAIR.z0 + ISTAIR_TOP) / 2 - 0.1],
      [0.04, 0.28, len], 0.01, [-ang, 0, 0]);
    // Handrail over the stringer.
    st.cyl('metal', [ISTAIR.x1 + 0.03, MAIN_DECK + 0.95, ISTAIR.z0 - 0.1], [ISTAIR.x1 + 0.03, UPPER_DECK + 0.95, ISTAIR_TOP], 0.022);
    st.cyl('metal', [ISTAIR.x1 + 0.03, MAIN_DECK, ISTAIR.z0 - 0.1], [ISTAIR.x1 + 0.03, MAIN_DECK + 0.95, ISTAIR.z0 - 0.1], 0.022);
    // Rail around the stairwell on the upper deck.
    const ry = UPPER_DECK + 0.95;
    st.cyl('metal', [WELL.x1 + 0.03, ry, WELL.z0], [WELL.x1 + 0.03, ry, ISTAIR_TOP - 0.15], 0.022);
    st.cyl('metal', [WELL.x0, ry, WELL.z0 - 0.03], [WELL.x1 + 0.03, ry, WELL.z0 - 0.03], 0.022);
    for (const [px, pz] of [[WELL.x1 + 0.03, WELL.z0 - 0.03], [WELL.x1 + 0.03, -2.0], [WELL.x0 + 0.05, WELL.z0 - 0.03]]) {
      st.cyl('metal', [px, UPPER_DECK, pz], [px, ry, pz], 0.022);
    }
    st.span('graphite', [WELL.x0, UPPER_DECK, WELL.z0 - 0.06], [WELL.x1, UPPER_DECK + 0.12, WELL.z0 - 0.0]);
  }

  // Hab nook (upper deck, behind the stair): a bunk across the aft wall,
  // a locker to starboard.
  {
    const y = UPPER_DECK, bx = (BUNK.x0 + BUNK.x1) / 2, bz = (BUNK.z0 + BUNK.z1) / 2;
    const bw = BUNK.x1 - BUNK.x0, bd = BUNK.z1 - BUNK.z0;
    st.box('graphite', [bx, y + 0.22, bz], [bw, 0.44, bd], 0.03);
    st.box('inner', [bx, y + 0.51, bz], [bw - 0.04, 0.14, bd - 0.04], 0.05);
    st.box('hull', [BUNK.x0 + 0.3, y + 0.63, bz], [0.42, 0.12, bd - 0.2], 0.04);
    st.box('graphite', [bx, y + 1.55, bz + 0.1], [bw, 0.05, bd - 0.2], 0.015);
    st.box('lamp', [bx, y + 1.52, bz + 0.1], [bw - 0.4, 0.015, 0.3], 0.005);
    st.box('accent', [BUNK.x1 - 0.02, y + 0.46, BUNK.z0 + 0.02], [0.04, 0.04, 0.04], 0.01);
    const lx = (LOCKER.x0 + LOCKER.x1) / 2, lz = (LOCKER.z0 + LOCKER.z1) / 2, ld = LOCKER.z1 - LOCKER.z0;
    st.box('graphite', [lx, y + 1.0, lz], [LOCKER.x1 - LOCKER.x0, 2.0, ld], 0.03);
    st.box('inner', [LOCKER.x0 - 0.005, y + 1.02, lz - ld / 4], [0.02, 1.8, ld / 2 - 0.04], 0.008);
    st.box('inner', [LOCKER.x0 - 0.005, y + 1.02, lz + ld / 4], [0.02, 1.8, ld / 2 - 0.04], 0.008);
    st.box('accent', [LOCKER.x0 - 0.02, y + 1.05, lz], [0.02, 0.36, 0.04], 0.006);
  }

  // ---- cassette bay.
  st.span('floor', [-2.28, MAIN_DECK - 0.1, BAY_Z], [2.28, MAIN_DECK, CARGO_Z]);
  // Bay ceiling at y 0.6 with two light strips.
  st.span('inner', [-2.28, 0.6, BAY_Z], [2.28, 0.7, CARGO_Z]);
  for (const sx of [-1, 1]) st.box('lamp', [sx * 1.0, 0.585, 5.4], [0.08, 0.03, 5.6], 0.01);
  // Bay front wall with the door.
  capShape(st, 'inner', [[-2.28, MAIN_DECK], [2.28, MAIN_DECK], [2.28, 0.6], [-2.28, 0.6]],
    [rect(-0.45, MAIN_DECK, 0.45, -0.4)], BAY_Z, 1, true);
  st.span('accent', [-0.53, MAIN_DECK, BAY_Z + 0.04], [-0.47, -0.34, BAY_Z + 0.07]);
  st.span('accent', [0.47, MAIN_DECK, BAY_Z + 0.04], [0.53, -0.34, BAY_Z + 0.07]);
  // Wall ribs.
  for (const rz of [2.375, 3.625, 4.875, 6.125, 7.4]) {
    for (const sx of [-1, 1]) st.box('hull', [sx * 2.22, -0.95, rz], [0.1, 3.1, 0.14], 0.03);
  }
  // Cassette rack: posts and side rails at the cell boundaries, floor marks per cell.
  const cz0 = 3.0 - SCU / 2, cz1 = 5.5 + SCU / 2;
  for (const sx of [-1, 1]) {
    for (let r = 0; r <= 3; r++) {
      const z = cz0 + r * SCU;
      st.box('metal', [sx * 1.35, (MAIN_DECK - 0.9) / 2, z], [0.06, -0.9 - MAIN_DECK, 0.06], 0.012);
    }
    st.box('metal', [sx * 1.35, -0.9, (cz0 + cz1) / 2], [0.07, 0.07, cz1 - cz0 + 0.06], 0.012);
    st.box('metal', [sx * 1.35, MAIN_DECK + 0.03, (cz0 + cz1) / 2], [0.07, 0.06, cz1 - cz0 + 0.06], 0.012);
  }
  st.box('metal', [0, MAIN_DECK + 0.015, (cz0 + cz1) / 2], [0.06, 0.03, cz1 - cz0], 0.008);
  for (const c of CELLS) {
    const [x, , z] = c;
    const h = SCU / 2 - 0.04, y = MAIN_DECK + 0.004;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      st.span('accent', [x + dx * h - (dx > 0 ? 0.25 : 0), y, z + dz * h - (dz > 0 ? 0.04 : 0)], [x + dx * h + (dx < 0 ? 0.25 : 0), y + 0.004, z + dz * h + (dz < 0 ? 0.04 : 0)]);
      st.span('accent', [x + dx * h - (dx > 0 ? 0.04 : 0), y, z + dz * h - (dz > 0 ? 0.25 : 0)], [x + dx * h + (dx < 0 ? 0.04 : 0), y + 0.004, z + dz * h + (dz < 0 ? 0.25 : 0)]);
    }
  }

  // ---- cockpit.
  buildCockpit(st);

  st.build(mats, group);

  // ---- cell lamps: one instanced mesh, green when a crate is locked.
  const cellLamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.14), new THREE.MeshBasicMaterial({color: 0xffffff}), 6);
  cellLamps.name = 'cell-lamps';
  CELLS.forEach((c, i) => {
    cellLamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.sign(c[0]) * 1.39, MAIN_DECK + 0.18, c[2]));
  });
  group.add(cellLamps);

  // ---- animated parts.
  const parts = buildMovingParts(mats);
  for (const p of Object.values(parts.groups)) group.add(p);

  // ---- engine and VTOL glow.
  const glow = new Batch();
  for (const sx of [-1, 1]) {
    const disc = new THREE.CircleGeometry(0.46, 24);
    glow.geo('glow', disc, new THREE.Matrix4().makeTranslation(sx * POD_X, ENGINE_Y, 8.62));
    const cone = new THREE.ConeGeometry(0.46, 2.4, 24, 1, true);
    glow.geo('glow', cone, new THREE.Matrix4().compose(new THREE.Vector3(sx * POD_X, ENGINE_Y, 9.9),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)));
    disc.dispose(); cone.dispose();
    for (const fz of VTOL_Z) {
      const d2 = new THREE.CircleGeometry(0.55, 24);
      glow.geo('vtolGlow', d2, new THREE.Matrix4().compose(new THREE.Vector3(sx * POD_X, -1.5, fz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)));
      d2.dispose();
    }
  }
  const glowGroup = glow.build(mats, new THREE.Group(), false);
  glowGroup.name = 'glow';
  glowGroup.children.forEach((m) => { m.renderOrder = 3; });
  group.add(glowGroup);

  // ---- lights: interior (few, short range) and one landing spot under the nose.
  const lights = {
    cockpit: new THREE.PointLight(0xffd2a0, 2.6, 5, 2),
    upper: new THREE.PointLight(0xffdcb4, 3.8, 7, 2),
    corridor: new THREE.PointLight(0xffdcb4, 3.2, 7, 2),
    bay: new THREE.PointLight(0xffe8cc, 6.0, 9, 2),
    landing: new THREE.SpotLight(0xffffff, 40, 14, 0.75, 0.5, 2),
  };
  lights.cockpit.position.set(0, 1.85, -4.7);
  lights.upper.position.set(0.3, 1.9, -1.2);
  lights.corridor.position.set(0.3, -1.0, -3.2);
  lights.bay.position.set(0, 0.35, 5.2);
  lights.landing.position.set(0, -0.6, -7.3);
  lights.landing.target.position.set(0, -3.5, -9.5);
  for (const l of Object.values(lights)) group.add(l);
  group.add(lights.landing.target);

  // Nav light halos: red port, green starboard, white strobes on the mast
  // and the tail, blinking on the ship's own clock (advanced by set(…, dt)).
  const navTime = {value: 0};
  const navSprites = navLights([[-POD_X, -0.42, -7.36, 0, 0], [POD_X, -0.42, -7.36, 1, 0], [0, 3.45, 0.9, 2, 0], [0, 1.25, CARGO_Z + 0.08, 2, 0.5]], {size: 0.45, time: navTime});
  navSprites.name = 'ship-navlights';
  group.add(navSprites);

  // ---- screens.
  const screens = opts.screens === false ? {} : buildScreens(mats, group);
  if (opts.screens !== false && opts.mfd !== false) {
    screens.left.show(SAMPLE.ship);
    screens.right.show(SAMPLE.route);
    screens.bottom.show(SAMPLE.modules);
    screens.top.show(SAMPLE.radar);
  }

  const anchors = makeAnchors();
  const colliders = makeColliders();

  // ---- state.
  const cur = {stair: 1, upperLeaf: 1, cargoDoor: 0, gear: 1, bayDoor: 1, main: 0, vtol: 0, landingLights: 1, interior: 1};
  const rate = {stair: 1 / 2.5, upperLeaf: 1 / 1.2, cargoDoor: 1 / 2.5, gear: 1 / 3, bayDoor: 1 / 0.8, main: 3, vtol: 3, landingLights: 5, interior: 5};
  const cells = [false, false, false, false, false, false];

  function apply() {
    const s = smooth(cur.stair);
    parts.groups.stair.rotation.x = (1 - s) * 136 * D2R;
    // The upper leaf opens first and closes last.
    parts.groups.upperLeaf.rotation.x = -90 * D2R * smooth(cur.upperLeaf);
    parts.groups.cargoDoor.rotation.x = -100 * D2R * smooth(cur.cargoDoor);
    parts.groups.gear.position.y = 1.9 * (1 - smooth(cur.gear));
    parts.groups.bayDoor.position.x = 0.95 * smooth(cur.bayDoor);
    mats.glow.opacity = 0.85 * cur.main;
    const cone = glowGroup.children.find((m) => m.material === mats.glow);
    if (cone) cone.visible = cur.main > 0.01;
    mats.vtolGlow.opacity = 0.8 * cur.vtol;
    const vt = glowGroup.children.find((m) => m.material === mats.vtolGlow);
    if (vt) vt.visible = cur.vtol > 0.01;
    mats.landing.color.setScalar(0.15 + 0.85 * cur.landingLights);
    lights.landing.intensity = 40 * cur.landingLights;
    lights.landing.visible = cur.landingLights > 0.01;
    const k = cur.interior;
    mats.lamp.color.setRGB(0.25 + 0.75 * k, 0.24 + 0.66 * k, 0.22 + 0.52 * k);
    lights.cockpit.intensity = 2.6 * k;
    lights.upper.intensity = 3.8 * k;
    lights.corridor.intensity = 3.2 * k;
    lights.bay.intensity = 6.0 * k;
    for (let i = 0; i < 6; i++) cellLamps.setColorAt(i, cells[i] ? mats.cellOn.color : mats.cellOff.color);
    cellLamps.instanceColor.needsUpdate = true;
  }

  /**
   * Set the ship's visible state. With `dt` (s) the parts move toward the
   * targets at their own speeds; without it they jump. state: {stair 0..1
   * (1 down), cargoDoor 0..1 (1 open), gear 0..1 (1 down), bayDoor 0..1
   * (1 open), thrust: {main 0..1, vtol 0..1} or a number for main,
   * landingLights bool|0..1, interiorLights bool|0..1, cells: [6 × bool]}.
   */
  function set(state = {}, dt) {
    if (dt != null) navTime.value += dt;
    const tgt = {};
    if (state.stair != null) { tgt.stair = +state.stair; tgt.upperLeaf = +state.stair; }
    if (state.cargoDoor != null) tgt.cargoDoor = +state.cargoDoor;
    if (state.gear != null) tgt.gear = +state.gear;
    if (state.bayDoor != null) tgt.bayDoor = +state.bayDoor;
    if (state.thrust != null) {
      if (typeof state.thrust === 'number') tgt.main = Math.max(0, Math.min(1, state.thrust));
      else {
        if (state.thrust.main != null) tgt.main = Math.max(0, Math.min(1, state.thrust.main));
        if (state.thrust.vtol != null) tgt.vtol = Math.max(0, Math.min(1, state.thrust.vtol));
      }
    }
    if (state.landingLights != null) tgt.landingLights = +state.landingLights;
    if (state.interiorLights != null) tgt.interior = +state.interiorLights;
    if (Array.isArray(state.cells)) for (let i = 0; i < 6; i++) cells[i] = !!state.cells[i];
    for (const [key, v] of Object.entries(tgt)) {
      if (dt == null) { cur[key] = v; continue; }
      let r = rate[key] * dt;
      // The upper leaf leads the stair when opening and trails it when closing.
      if (key === 'stair' && v > cur.stair && cur.upperLeaf < 0.95) r = 0;
      if (key === 'upperLeaf' && v < cur.upperLeaf && cur.stair > 0.02) r = 0;
      cur[key] += Math.max(-r, Math.min(r, v - cur[key]));
    }
    apply();
  }
  apply();

  /** Colliders that hold in a given state (doors and stair change them). */
  const activeColliders = (state = {}) => filterColliders(colliders, {...cur, ...state});

  return {group, colliders, activeColliders, anchors, screens, set, state: cur, materials: mats, lights};
}

const smooth = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------ cockpit

/** Direction from the seated eye at azimuth/elevation (deg). */
function dirAE(az, el) {
  const a = az * D2R, e = el * D2R;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}
function atAE(az, el, d) {
  const v = dirAE(az, el);
  return [EYE[0] + v[0] * d, EYE[1] + v[1] * d, EYE[2] + v[2] * d];
}

/** Placement of a panel facing the eye: {pos, normal, up, matrix}. */
export function facing(az, el, d) {
  const pos = atAE(az, el, d);
  // Normal toward the eye; the screen's horizontal axis is the ship's X
  // made square to the normal, so top and bottom edges read level from the
  // seat looking ahead (no perspective tilt of the side screens).
  const n = new THREE.Vector3(EYE[0] - pos[0], EYE[1] - pos[1], EYE[2] - pos[2]).normalize();
  const right = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
  const up = new THREE.Vector3().crossVectors(n, right).normalize();
  const basis = new THREE.Matrix4().makeBasis(right, up, n);
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(basis);
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...pos), quaternion, new THREE.Vector3(1, 1, 1));
  return {pos, normal: n.toArray(), up: up.toArray(), matrix, quaternion};
}

/** Top edge of the dash (deg): low in the centre (radar), raised wings that
 * house the side MFDs, then falling away along the side consoles. */
function dashTop(az) {
  const a = Math.abs(az);
  const ss = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  return -21 + 9.6 * ss(12.5, 19.5, a) - 9.6 * ss(44, 52, a) - 4 * ss(52, 60, a) - Math.max(0, a - 60) * 0.3;
}
function dashR(az) { return 0.86 + 0.08 * (Math.abs(az) / 115) ** 2; }

function buildCockpit(st) {
  // Floor plate across the cockpit (the slab covers the rest).
  // The dash: a shell around the eye from the glass line down to the knees,
  // wrapping into the side consoles. Concave toward the pilot.
  const azs = [];
  for (let a = -115; a <= 115.01; a += 5) azs.push(a);
  const rows = 12, elBot = -80;
  const grid = azs.map((az) => {
    const top = dashTop(az);
    const col = [];
    for (let j = 0; j <= rows; j++) {
      const el = top + (elBot - top) * (j / rows) ** 0.9;
      const p = atAE(az, el, dashR(az));
      const n = [EYE[0] - p[0], EYE[1] - p[1], EYE[2] - p[2]];
      const l = Math.hypot(...n);
      col.push({p, n: n.map((x) => x / l)});
    }
    return col;
  });
  for (let i = 0; i + 1 < azs.length; i++) {
    for (let j = 0; j < rows; j++) {
      const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
      st.triN('graphite', a.p, b.p, c.p, a.n, b.n, c.n, true);
      st.triN('graphite', a.p, c.p, d.p, a.n, c.n, d.n, true);
    }
  }
  // Glare shield: a ledge from the dash top outward (edge-on from the eye),
  // with a rounded lip toward the pilot.
  for (let i = 0; i + 1 < azs.length; i++) {
    const r0 = dashR(azs[i]), r1 = dashR(azs[i + 1]);
    const t0 = dashTop(azs[i]), t1 = dashTop(azs[i + 1]);
    const a = atAE(azs[i], t0, r0 - 0.015), b = atAE(azs[i + 1], t1, r1 - 0.015);
    const c = atAE(azs[i + 1], t1, r1 + 0.42), d = atAE(azs[i], t0, r0 + 0.42);
    st.quad('graphite', a, b, c, d, [EYE[0], EYE[1] - 2, EYE[2]], true);
    // Lip: a narrow band just below the top edge, a lighter panel.
    const e = atAE(azs[i], t0 - 1.6, r0 - 0.012), f = atAE(azs[i + 1], t1 - 1.6, r1 - 0.012);
    st.quad('lip', a, b, f, e, EYE, true);
  }
  // Dash body below the ledge out to the nose: a graphite tub (seen through the canopy).
  st.box('graphite', [0, -0.02, -6.9], [2.4, 0.38, 0.9], 0.06);
  st.box('graphite', [0, -0.1, -7.7], [2.0, 0.22, 0.8], 0.05);
  // Lamp strip under the glare shield lip (warm, faint).
  // MFD bezels with page keys.
  for (const [name, pl] of Object.entries(MFD_PLACE)) {
    const f = facing(pl.az, pl.el, pl.d);
    const m = f.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.022));
    for (const [a, b, c] of bevelBoxTris([MFD_SIZE[0] + 0.04, MFD_SIZE[1] + 0.036, 0.034], 0.008)) {
      st.tri('hullDark', _ap(m, a), _ap(m, b), _ap(m, c), _ap(m, [0, 0, 0]));
    }
    // Page keys left and right of the glass.
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const km = f.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(sx * (MFD_SIZE[0] / 2 + 0.011), (k - 1.5) * 0.034, -0.002));
        for (const [a, b, c] of bevelBoxTris([0.012, 0.024, 0.012], 0.003)) st.tri('inner', _ap(km, a), _ap(km, b), _ap(km, c), _ap(km, [0, 0, 0]));
      }
    }
  }
  // Button columns' housings.
  for (const pl of Object.values(BTN_PLACE)) {
    const f = facing(pl.az, pl.el, pl.d);
    const m = f.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.018));
    for (const [a, b, c] of bevelBoxTris([BTN_SIZE[0] + 0.024, BTN_SIZE[1] + 0.024, 0.03], 0.007)) {
      st.tri('hullDark', _ap(m, a), _ap(m, b), _ap(m, c), _ap(m, [0, 0, 0]));
    }
  }
  // Seat: base, cushion, back, headrest, armrests.
  const sz = -5.12;
  st.box('graphite', [0, UPPER_DECK + 0.17, sz], [0.44, 0.34, 0.5], 0.04);
  st.box('inner', [0, UPPER_DECK + 0.4, sz - 0.02], [0.56, 0.12, 0.56], 0.05);
  st.box('inner', [0, UPPER_DECK + 0.92, sz + 0.27], [0.54, 0.86, 0.12], 0.05, [-0.12, 0, 0]);
  st.box('graphite', [0, UPPER_DECK + 1.45, sz + 0.33], [0.32, 0.2, 0.12], 0.04, [-0.12, 0, 0]);
  st.box('graphite', [0, UPPER_DECK + 0.6, sz + 0.36], [0.5, 1.1, 0.05], 0.02, [-0.12, 0, 0]);
  for (const sx of [-1, 1]) {
    st.box('graphite', [sx * 0.34, UPPER_DECK + 0.62, sz + 0.02], [0.1, 0.07, 0.48], 0.025);
    st.box('accent', [sx * 0.34, UPPER_DECK + 0.66, sz - 0.2], [0.1, 0.012, 0.06], 0.004);
  }
  // Side consoles: blocks under the shell's flanks, a stick (right) and a throttle (left).
  for (const sx of [-1, 1]) {
    st.box('graphite', [sx * 0.66, UPPER_DECK + 0.3, -5.45], [0.36, 0.6, 0.8], 0.05);
    st.box('hull', [sx * 0.66, UPPER_DECK + 0.61, -5.45], [0.3, 0.02, 0.6], 0.008);
  }
  st.cyl('metal', [0.56, UPPER_DECK + 0.62, -5.58], [0.56, UPPER_DECK + 0.84, -5.62], 0.02, 0.018, 10);
  st.box('graphite', [0.56, UPPER_DECK + 0.9, -5.64], [0.06, 0.13, 0.07], 0.022, [0.2, 0, 0]);
  st.box('accent', [0.56, UPPER_DECK + 0.97, -5.67], [0.035, 0.02, 0.03], 0.006);
  st.box('graphite', [-0.58, UPPER_DECK + 0.66, -5.52], [0.07, 0.06, 0.2], 0.02);
  st.box('graphite', [-0.58, UPPER_DECK + 0.75, -5.58], [0.09, 0.1, 0.07], 0.025, [0.35, 0, 0]);
  // Pedals.
  for (const sx of [-1, 1]) st.box('graphite', [sx * 0.18, UPPER_DECK + 0.1, -6.05], [0.12, 0.04, 0.26], 0.015, [0.5, 0, 0]);
}

// ------------------------------------------------------------ screens

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

const PAGES = {left: drawShipStatus, right: drawRoute, bottom: drawModules, top: drawRadar};

/** Plain data as a key: numbers to five digits, so noise in the last ones redraws nothing. */
const keyOf = (d) => JSON.stringify(d, (_, v) => (typeof v === 'number' ? Number(v.toPrecision(5)) : typeof v === 'function' ? undefined : v));

function buildScreens(mats, group) {
  const screens = {};
  const scale = 1.5; // canvas pixels per logical pixel: crisp when zoomed
  for (const [name, pl] of Object.entries(MFD_PLACE)) {
    const f = facing(pl.az, pl.el, pl.d);
    const canvas = makeCanvas(MFD_W * scale, MFD_H * scale);
    const ctx = canvas.getContext('2d', {willReadFrequently: true}); // drawn by the processor: the upload to the card does not stall the frame
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...MFD_SIZE), new THREE.MeshBasicMaterial({map: texture, toneMapped: false}));
    mesh.position.set(...f.pos);
    mesh.quaternion.copy(f.quaternion);
    mesh.name = `mfd-${name}`;
    mesh.userData.cls = 'console';
    group.add(mesh);
    let shownKey = '', waiting = null;
    const scr = {
      name, mesh, canvas, ctx, texture, width: canvas.width, height: canvas.height, logical: [MFD_W, MFD_H],
      /** Draw with fn(ctx, w, h) and upload. */
      draw(fn) { fn(ctx, canvas.width, canvas.height); texture.needsUpdate = true; },
      /** Draw this screen's own page from plain data (see mfd.mjs). */
      show(data) { shownKey = keyOf(data); waiting = null; scr.draw((c, w, h) => PAGES[name](c, w, h, data)); },
      /** Hand the screen its data: it asks for a redraw only when what it shows has changed. */
      offer(data) { waiting = keyOf(data) === shownKey ? null : data; },
      /** Redraw if asked (the loop lets one screen a frame do it: an upload takes milliseconds). */
      flush() { if (!waiting) return false; scr.show(waiting); return true; },
    };
    screens[name] = scr;
  }
  // Button columns: one texture each, labels drawn once.
  for (const [name, pl] of Object.entries(BTN_PLACE)) {
    const f = facing(pl.az, pl.el, pl.d);
    const [W, H] = BTN_LOGICAL, sc = 1.5;
    const canvas = makeCanvas(W * sc, H * sc);
    const ctx = canvas.getContext('2d', {willReadFrequently: true}); // drawn by the processor: the upload to the card does not stall the frame
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const labels = BTN_LABELS[name];
    let litKey = null;
    const drawButtons = (lit = []) => {
      if (litKey === lit.join()) return;
      litKey = lit.join();
      ctx.setTransform(sc, 0, 0, sc, 0, 0);
      ctx.fillStyle = '#0d1114';
      ctx.fillRect(0, 0, W, H);
      const bh = (H - 12) / labels.length;
      labels.forEach((lab, i) => {
        const y = 6 + i * bh;
        const on = lit.includes(lab);
        ctx.fillStyle = on ? '#1d3a2a' : '#1a2026';
        ctx.fillRect(8, y + 5, W - 16, bh - 10);
        ctx.strokeStyle = on ? COL.green : '#3a464e';
        ctx.lineWidth = 3;
        ctx.strokeRect(9.5, y + 6.5, W - 19, bh - 13);
        ctx.font = '700 38px Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
        ctx.fillStyle = on ? COL.green : COL.white;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lab, W / 2, y + bh / 2 + 2);
      });
      texture.needsUpdate = true;
    };
    drawButtons(name === 'left' ? ['ПИТ', 'ДВГ', 'ШАС'] : ['КВТ', 'РАД']);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...BTN_SIZE), new THREE.MeshBasicMaterial({map: texture, toneMapped: false}));
    mesh.position.set(...f.pos);
    mesh.quaternion.copy(f.quaternion);
    mesh.name = `buttons-${name}`;
    mesh.userData.cls = 'console';
    group.add(mesh);
    screens[`buttons_${name}`] = {name: `buttons_${name}`, mesh, canvas, ctx, texture, labels, logical: [W, H], minText: 38,
      /** Light the named buttons, e.g. ['ПИТ', 'ДВГ']. */
      light: drawButtons};
  }
  return screens;
}

// ------------------------------------------------------------ moving parts

function buildMovingParts(mats) {
  const groups = {};
  // Outer airstair door: hinge at the door sill; built in the "down" pose.
  {
    const b = new Batch();
    const n = OSTAIR.rises, t = OSTAIR.tread, rise = (MAIN_DECK - GEAR_Y) / n;
    const run = (n - 1) * t, drop = MAIN_DECK - GEAR_Y; // 0.96 m forward, 1.0 m down
    const len = Math.hypot(run, drop);
    const ang = Math.atan2(drop, run); // below horizontal
    // Underside skin: the door's outer face when closed.
    const mid = [0, -drop / 2, -run / 2];
    const off = [0, -0.07 * Math.cos(ang), 0.07 * Math.sin(ang)];
    b.box('hull', [0, mid[1] + off[1], mid[2] + off[2]], [2 * OSTAIR.half, 0.04, len + 0.12], 0.012, [-ang, 0, 0]);
    // Stringers.
    for (const sx of [-1, 1]) b.box('hullDark', [sx * (OSTAIR.half - 0.03), mid[1] - 0.01, mid[2]], [0.05, 0.16, len + 0.08], 0.012, [-ang, 0, 0]);
    // Treads with an accent nosing.
    for (let i = 1; i < n; i++) {
      const top = -drop + i * rise; // relative to the sill
      const z1 = -(n - 1 - i) * t, z0 = z1 - t;
      b.box('graphite', [0, top - 0.025, (z0 + z1) / 2], [2 * OSTAIR.half - 0.1, 0.05, t], 0.01);
      b.box('accent', [0, top - 0.006, z0 + 0.025], [2 * OSTAIR.half - 0.14, 0.014, 0.04], 0.004);
    }
    // Foot plate.
    b.box('hullDark', [0, -drop + 0.03, -run - 0.04], [2 * OSTAIR.half, 0.06, 0.16], 0.015);
    const g = b.build(mats, new THREE.Group());
    g.name = 'stair';
    g.position.set(0, MAIN_DECK, FRONT_Z);
    groups.stair = g;
  }
  // Upper door leaf: hinged at the top of the doorway, folds in under the ceiling.
  {
    const b = new Batch();
    const top = CREW_DOOR.y1, bottom = MAIN_DECK + Math.hypot((OSTAIR.rises - 1) * OSTAIR.tread, MAIN_DECK - GEAR_Y);
    b.box('hull', [0, -(top - bottom) / 2, -0.03], [2 * CREW_DOOR.x - 0.02, top - bottom, 0.05], 0.012);
    b.box('graphite', [0, -(top - bottom) / 2, 0.0], [0.5, 0.25, 0.02], 0.006);
    const g = b.build(mats, new THREE.Group());
    g.name = 'upper-leaf';
    g.position.set(0, top, FRONT_Z + 0.02);
    groups.upperLeaf = g;
  }
  // Cargo door: hinged at the top of the opening, swings up and out.
  {
    const b = new Batch();
    const {x, y0, y1} = CARGO_DOOR;
    const h = y1 - y0;
    b.box('hull', [0, -h / 2, 0.03], [2 * x + 0.04, h + 0.02, 0.06], 0.015);
    b.box('hullDark', [0, -h / 2, -0.01], [2 * x - 0.2, h - 0.2, 0.03], 0.01);
    b.box('accent', [0, -h + 0.08, 0.065], [2 * x - 0.1, 0.06, 0.012], 0.004);
    for (const sx of [-0.9, 0, 0.9]) b.box('hullDark', [sx, -h / 2, 0.065], [0.05, h - 0.3, 0.02], 0.005);
    const g = b.build(mats, new THREE.Group());
    g.name = 'cargo-door';
    g.position.set(0, y1, CARGO_Z);
    groups.cargoDoor = g;
  }
  // Landing gear: four telescopic legs, retract straight up into the pods.
  {
    const b = new Batch();
    for (const [gx, gz] of [[-3.5, -5.5], [3.5, -5.5], [-3.5, 5.5], [3.5, 5.5]]) {
      b.cyl('hullDark', [gx, -1.3, gz], [gx, -2.45, gz], 0.15, 0.15, 14);
      b.cyl('metal', [gx, -2.45, gz], [gx, -3.25, gz], 0.1, 0.1, 14);
      b.cyl('metal', [gx, -1.4, gz - 0.4 * Math.sign(gz)], [gx, -2.6, gz], 0.04, 0.04, 8);
      b.box('hullDark', [gx, -3.42, gz], [0.75, 0.12, 0.95], 0.03);
      b.box('accent', [gx, -3.35, gz - 0.48 * Math.sign(gz) * -1], [0.5, 0.04, 0.02], 0.005);
      if (gz < 0) b.box('landing', [gx, -2.2, gz - 0.16], [0.14, 0.1, 0.04], 0.01);
    }
    const g = b.build(mats, new THREE.Group());
    g.name = 'gear';
    groups.gear = g;
  }
  // Bay door: slides to starboard into the wall.
  {
    const b = new Batch();
    b.box('inner', [0, (MAIN_DECK - 0.4) / 2, 0], [0.94, -0.4 - MAIN_DECK, 0.05], 0.012);
    b.box('graphite', [0, -1.35, 0], [0.6, 0.06, 0.06], 0.01);
    const g = b.build(mats, new THREE.Group());
    g.name = 'bay-door';
    g.position.set(0, 0, BAY_Z - 0.04);
    groups.bayDoor = g;
  }
  return {groups};
}

// ------------------------------------------------------------ anchors

/**
 * The colliders that hold in a state {stair, cargoDoor, bayDoor, gear} (0..1
 * each, as in set()). A moving stair or door blocks its opening.
 */
export function filterColliders(colliders, state = {}) {
  const v = (k, d) => (state[k] == null ? d : +state[k]);
  const flags = {
    stairDown: v('stair', 1) > 0.99, stairUp: v('stair', 1) <= 0.99,
    cargoOpen: v('cargoDoor', 0) > 0.99, cargoClosed: v('cargoDoor', 0) <= 0.99,
    bayOpen: v('bayDoor', 1) > 0.99, bayClosed: v('bayDoor', 1) <= 0.99,
    gearDown: v('gear', 1) > 0.99,
  };
  return colliders.filter((c) => !c.only || flags[c.only]);
}

/** Anchors as plain data (no geometry): see buildShip().anchors. */
export function shipAnchors() { return makeAnchors(); }

/** Colliders as plain data (no geometry): see buildShip().colliders. */
export function shipColliders() { return makeColliders(); }

function makeAnchors() {
  const mfd = {};
  for (const [name, pl] of Object.entries(MFD_PLACE)) {
    const f = facing(pl.az, pl.el, pl.d);
    mfd[name] = {pos: f.pos, normal: f.normal, up: f.up, size: [...MFD_SIZE], az: pl.az, el: pl.el};
  }
  return {
    /** Seat cushion top (hips) and the facing when seated. */
    seat: {pos: [0, UPPER_DECK + 0.46, -5.14], forward: [0, 0, -1]},
    eyeSeated: [...EYE],
    /** Stand-up point beside the seat (to starboard, behind the side console). */
    seatExit: [0.68, UPPER_DECK, -4.62],
    crewDoor: {pos: [0, MAIN_DECK, FRONT_Z], normal: [0, 0, -1], size: [2 * CREW_DOOR.x, CREW_DOOR.y1 - CREW_DOOR.y0]},
    stairBottom: [0, GEAR_Y, FRONT_Z - (OSTAIR.rises - 1) * OSTAIR.tread - 0.35],
    stairTop: [0, MAIN_DECK, FRONT_Z + 0.4],
    innerStairBottom: [(ISTAIR.x0 + ISTAIR.x1) / 2, MAIN_DECK, ISTAIR.z0 - 0.35],
    innerStairTop: [(ISTAIR.x0 + ISTAIR.x1) / 2, UPPER_DECK, ISTAIR_TOP + 0.3],
    bayDoor: {pos: [0, MAIN_DECK, BAY_Z], normal: [0, 0, 1], size: [0.9, 2.1]},
    cargoDoor: {pos: [0, MAIN_DECK, CARGO_Z], normal: [0, 0, 1], size: [2 * CARGO_DOOR.x, CARGO_DOOR.y1 - CARGO_DOOR.y0]},
    cassetteCells: CELLS.map((c, i) => ({id: i, name: `${'АБВ'[(i / 2) | 0]}${(i % 2) + 1}`, center: [...c], floorY: MAIN_DECK})),
    serviceHatch: {pos: [...SERVICE_HATCH], normal: [1, 0, 0]},
    bunk: [(BUNK.x0 + BUNK.x1) / 2, UPPER_DECK + 0.58, (BUNK.z0 + BUNK.z1) / 2],
    locker: {pos: [LOCKER.x0 - 0.05, UPPER_DECK + 1.1, (LOCKER.z0 + LOCKER.z1) / 2], normal: [-1, 0, 0]},
    mfd,
    buttons: Object.fromEntries(Object.entries(BTN_PLACE).map(([n, pl]) => {
      const f = facing(pl.az, pl.el, pl.d);
      return [n, {pos: f.pos, normal: f.normal, up: f.up, size: [...BTN_SIZE], labels: BTN_LABELS[n]}];
    })),
  };
}

// ------------------------------------------------------------ colliders

function makeColliders() {
  const out = [];
  const B = (id, min, max, only) => out.push({type: 'box', id, min, max, ...(only ? {only} : {})});
  const F = (id, min, max, y) => out.push({type: 'floor', id, min, max, y});
  // Floors.
  F('main-deck', [-1.4, FRONT_Z], [1.4, BAY_Z], MAIN_DECK);
  F('bay-floor', [-2.2, BAY_Z], [2.2, CARGO_Z], MAIN_DECK);
  F('cockpit-nose', [-1.5, -8.3], [1.5, FRONT_Z], UPPER_DECK);
  F('upper-front', [-2.2, FRONT_Z], [2.2, WELL.z0], UPPER_DECK);
  F('upper-well-stbd', [WELL.x1, WELL.z0], [2.2, WELL.z1], UPPER_DECK);
  F('upper-well-port', [-2.2, WELL.z0], [WELL.x0, WELL.z1], UPPER_DECK);
  F('upper-hab', [-2.2, WELL.z1], [2.2, UPPER_AFT], UPPER_DECK);
  // Outer hull (for bodies outside) and its walls inside.
  B('belly', [-2.4, -2.85, FRONT_Z], [2.4, MAIN_DECK, CARGO_Z]);
  B('hull-port', [-2.4, -2.85, FRONT_Z], [-2.2, 2.3, CARGO_Z]);
  B('hull-stbd', [2.2, -2.85, FRONT_Z], [2.4, 2.3, CARGO_Z]);
  B('front-port', [-2.4, -2.85, FRONT_Z - 0.1], [-CREW_DOOR.x, -0.3, FRONT_Z]);
  B('front-stbd', [CREW_DOOR.x, -2.85, FRONT_Z - 0.1], [2.4, -0.3, FRONT_Z]);
  B('crew-door-closed', [-CREW_DOOR.x, MAIN_DECK, FRONT_Z - 0.1], [CREW_DOOR.x, CREW_DOOR.y1, FRONT_Z], 'stairUp');
  B('rear-port', [-2.4, -2.85, CARGO_Z - 0.15], [-CARGO_DOOR.x, 1.85, CARGO_Z]);
  B('rear-stbd', [CARGO_DOOR.x, -2.85, CARGO_Z - 0.15], [2.4, 1.85, CARGO_Z]);
  B('rear-top', [-CARGO_DOOR.x, CARGO_DOOR.y1, CARGO_Z - 0.15], [CARGO_DOOR.x, 1.85, CARGO_Z]);
  B('cargo-door-closed', [-CARGO_DOOR.x, CARGO_DOOR.y0, CARGO_Z - 0.15], [CARGO_DOOR.x, CARGO_DOOR.y1, CARGO_Z], 'cargoClosed');
  B('pod-port', [-4.6, -1.45, -7.25], [-2.6, 0.65, 8.85]);
  B('pylon-port', [-2.7, -0.85, -4.4], [-2.4, 0.15, 5.2]);
  B('pod-stbd', [2.6, -1.45, -7.25], [4.6, 0.65, 8.85]);
  B('pylon-stbd', [2.4, -0.85, -4.4], [2.7, 0.15, 5.2]);
  for (const [gx, gz] of [[-3.5, -5.5], [3.5, -5.5], [-3.5, 5.5], [3.5, 5.5]]) {
    B(`gear-${gx < 0 ? 'p' : 's'}${gz < 0 ? 'f' : 'r'}`, [gx - 0.38, GEAR_Y, gz - 0.48], [gx + 0.38, -1.45, gz + 0.48], 'gearDown');
  }
  // Outer airstair (when down): solid steps from the ground.
  for (let i = 1; i < OSTAIR.rises; i++) {
    const top = GEAR_Y + i * (MAIN_DECK - GEAR_Y) / OSTAIR.rises;
    const z1 = FRONT_Z - (OSTAIR.rises - 1 - i) * OSTAIR.tread, z0 = z1 - OSTAIR.tread;
    B(`stair-${i}`, [-OSTAIR.half, GEAR_Y, z0], [OSTAIR.half, top, z1], 'stairDown');
  }
  // Main deck: corridor walls.
  B('corridor-port', [-1.46, MAIN_DECK, FRONT_Z], [-1.4, -0.35, BAY_Z]);
  B('corridor-stbd', [1.4, MAIN_DECK, FRONT_Z], [1.46, -0.35, BAY_Z]);
  // Inner stair: solid steps.
  for (let i = 1; i < ISTAIR.rises; i++) {
    const z0 = ISTAIR.z0 + (i - 1) * ISTAIR.tread;
    B(`istair-${i}`, [ISTAIR.x0, MAIN_DECK, z0], [ISTAIR.x1, MAIN_DECK + i * IRISE, z0 + ISTAIR.tread]);
  }
  // Bay: front wall with the door, rack posts.
  B('bay-wall-port', [-2.3, MAIN_DECK, BAY_Z - 0.05], [-0.45, 0.6, BAY_Z + 0.05]);
  B('bay-wall-stbd', [0.45, MAIN_DECK, BAY_Z - 0.05], [2.3, 0.6, BAY_Z + 0.05]);
  B('bay-door-closed', [-0.45, MAIN_DECK, BAY_Z - 0.05], [0.45, -0.4, BAY_Z + 0.05], 'bayClosed');
  for (const sx of [-1, 1]) for (let r = 0; r <= 3; r++) {
    const z = 3.0 - SCU / 2 + r * SCU;
    B(`rack-${sx < 0 ? 'p' : 's'}${r}`, [sx * 1.35 - 0.04, MAIN_DECK, z - 0.04], [sx * 1.35 + 0.04, -0.9, z + 0.04]);
  }
  // Upper deck: aft wall, head walls, console, seat, side consoles, rails, hab.
  B('upper-aft', [-2.4, UPPER_DECK, UPPER_AFT], [2.4, 2.3, UPPER_AFT + 0.1]);
  B('head-port', [-2.2, UPPER_DECK, -8.4], [-1.5, 2.1, FRONT_Z]);
  B('head-stbd', [1.5, UPPER_DECK, -8.4], [2.2, 2.1, FRONT_Z]);
  B('head-front', [-1.5, UPPER_DECK, -8.6], [1.5, 2.1, -8.3]);
  B('console', [-1.5, UPPER_DECK, -8.3], [1.5, 0.72, -6.15]);
  B('console-port', [-2.2, UPPER_DECK, FRONT_Z], [-1.5, 0.6, -6.0]);
  B('console-stbd', [1.5, UPPER_DECK, FRONT_Z], [2.2, 0.6, -6.0]);
  B('seat', [-0.3, UPPER_DECK, -5.42], [0.3, UPPER_DECK + 0.46, -4.86]);
  B('seat-back', [-0.3, UPPER_DECK + 0.46, -4.9], [0.3, UPPER_DECK + 1.55, -4.74]);
  B('side-console-port', [-0.84, UPPER_DECK, -5.85], [-0.48, UPPER_DECK + 0.62, -5.05]);
  B('side-console-stbd', [0.48, UPPER_DECK, -5.85], [0.84, UPPER_DECK + 0.62, -5.05]);
  B('well-rail-side', [WELL.x1, UPPER_DECK, WELL.z0], [WELL.x1 + 0.06, UPPER_DECK + 1.0, ISTAIR_TOP - 0.15]);
  B('well-rail-front', [WELL.x0, UPPER_DECK, WELL.z0 - 0.06], [WELL.x1 + 0.06, UPPER_DECK + 1.0, WELL.z0]);
  B('bunk', [BUNK.x0, UPPER_DECK, BUNK.z0], [BUNK.x1, UPPER_DECK + 0.58, BUNK.z1]);
  B('locker', [LOCKER.x0, UPPER_DECK, LOCKER.z0], [LOCKER.x1, UPPER_DECK + 2.0, LOCKER.z1]);
  // Upper walls follow the narrower top above the belt line.
  B('upper-wall-port-front', [-2.4, 0.3, FRONT_Z], [-1.6, 2.3, -4.4]);
  B('upper-wall-stbd-front', [1.6, 0.3, FRONT_Z], [2.4, 2.3, -4.4]);
  B('upper-wall-port', [-2.4, 0.3, -4.4], [-1.85, 2.3, UPPER_AFT]);
  B('upper-wall-stbd', [1.85, 0.3, -4.4], [2.4, 2.3, UPPER_AFT]);
  return out;
}
