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
import {buildKit} from './kit.mjs';
import {model} from './models.mjs';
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
/** Cargo door opening in the rear face z = 8.85: x ±1.45, y −2.5 … −0.3 (ADR 0105, the same numbers in mvp/stern.rs). */
const CARGO_Z = 8.85;
const CARGO_DOOR = {x: 1.45, y0: -2.5, y1: -0.3};
/** The ramp: from the sill down to what is there; how far the core says (`drop`). */
export const RAMP = {x: 1.35, z: 8.9, len: 3.56, reach: 3.4};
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
    hullDark: std(0x2f343a, 0.55, 0.15),
    metal: std(0xa48660, 0.38, 0.55),
    accent: std(0xe07428, 0.5, 0.05),
    // The back of the inside's walls: what a gap between two panels shows. No light falls there:
    // the sun, which the hull does not stop, made every gap a white sliver.
    innerBack: new THREE.MeshBasicMaterial({color: 0x050607, side: THREE.BackSide}),
    graphite: std(0x272c31, 0.62, 0.12),
    // Canopy: tinted from outside, nearly clear from inside (two meshes).
    glass: new THREE.MeshStandardMaterial({color: 0x23323d, roughness: 0.08, metalness: 0.35,
      transparent: true, opacity: 0.55, depthWrite: false, side: THREE.FrontSide}),
    glassIn: new THREE.MeshStandardMaterial({color: 0x2a3a46, roughness: 0.1, metalness: 0.1,
      transparent: true, opacity: 0.12, depthWrite: false, side: THREE.BackSide}),
    lamp: new THREE.MeshBasicMaterial({color: 0xfff0d8}),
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
  return m;
}

// Class of each material for the cockpit view test (glass / console / frame).
const MAT_CLASS = {glass: 'glass', graphite: 'console', hullDark: 'frame', innerBack: 'frame', metal: 'frame'};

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
      if (key === 'innerBack') mesh.userData.noCast = true; // the hull round it casts the shadow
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

/** Loft between two sections; `pick(side)` returns a material key or null. */
function loft(batch, s0, s1, pick) {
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
    batch.quad(key, a, b, c, d, out);
  }
}

/** A flat face in the plane z; `normalZ` ±1. */
function capShape(batch, key, outline, z, normalZ) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ShapeGeometry(shape);
  // Triangulate in XY, place at z, and turn each triangle to face normalZ.
  const g2 = g.toNonIndexed();
  g.dispose();
  const pa = g2.attributes.position.array;
  for (let i = 0; i < pa.length; i += 9) {
    const t = [0, 3, 6].map((o) => [pa[i + o], pa[i + o + 1], z]);
    batch.tri(key, t[0], t[1], t[2], [0, 0, z - normalZ]);
  }
  g2.dispose();
}



// ------------------------------------------------------------ the build

/** The glass and the dark lining of the hull, on the sections that the model has too. */
function skin() {
  const st = new Batch();
  // ---- the glass: a loft of chamfered sections. What is round it, the hull
  // with its pods and the parts that move, is ship.glb (models/make_ship.py),
  // built on the same sections.
  const S = [
    section(-9.00, -0.30, 0.30, 0.70, 0.62, 0.15, 0.15, 0.0),
    section(-8.45, -0.45, 1.20, 1.45, 1.25, 0.30, 0.35, 0.0),
    section(-7.02, -0.30, 2.18, 2.20, 1.70, 0.30, 0.50, 0.35),
    section(FRONT_Z, -2.85, 2.18, 2.20, 1.70, 0.55, 0.50, 0.35),
    section(-4.40, -2.85, 2.30, 2.35, 2.00, 0.55, 0.60, 0.35),
  ];
  const NS = 12;
  const lower = (k) => k === 0 || k === 1 || k === 11;
  const upperGlass = (k) => k >= 4 && k <= 8;
  loft(st, S[0], S[1], () => 'glass');
  loft(st, S[1], S[2], (k) => (lower(k) ? null : 'glass'));
  loft(st, S[3], S[4], (k) => (upperGlass(k) ? 'glass' : null));
  // Nose cap: glass.
  capShape(st, 'glass', S[0].pts, S[0].z, -1);
  // A dark lining just inside the hull: what a gap between two walls shows.
  const IN = 0.015;
  const SI = [
    section(FRONT_Z, -2.85, 2.18, 2.20, 1.70, 0.55, 0.50, 0.35, IN),
    section(-4.40, -2.85, 2.30, 2.35, 2.00, 0.55, 0.60, 0.35, IN),
    section(1.50, -2.85, 2.30, 2.40, 2.20, 0.55, 0.65, 0.35, IN),
    section(7.40, -2.85, 1.70, 2.40, 2.10, 0.55, 0.55, 0.35, IN),
    section(CARGO_Z, -2.75, 1.20, 2.30, 1.90, 0.50, 0.45, 0.35, IN),
  ];
  loft(st, SI[0], SI[1], (k) => (upperGlass(k) ? null : 'innerBack'));
  for (let i = 1; i < 4; i++) loft(st, SI[i], SI[i + 1], () => 'innerBack');
  // Ring between outer and inner shells at z −4.4 (the back of the cockpit).
  for (let k = 0; k < NS; k++) {
    const o0 = S[4].pts[k], o1 = S[4].pts[(k + 1) % NS], i0 = SI[1].pts[k], i1 = SI[1].pts[(k + 1) % NS];
    st.quad('hullDark', [...o0, -4.4], [...o1, -4.4], [...i1, -4.4], [...i0, -4.4], [0, 0, -4.4 - 1], true);
  }
  return st;
}

/** The hull of ship.glb with a paint of its own: {parts, paint(hull, accent)}; colours as '#rrggbb'. */
function painted(mats) {
  const own = {landing: mats.landing, lamp: mats.lamp, navR: mats.navR, navG: mats.navG, hatchLamp: mats.hatchLamp}, first = model('ship').mats;
  for (const n of ['hull', 'accent']) { own[n] = first[n].clone(); own[n].side = THREE.FrontSide; }
  const {parts} = model('ship', own);
  // The hull is seen from outside only: from inside it would shine white in the gaps.
  parts.hull.traverse((o) => { if (o.isMesh) o.material.side = THREE.FrontSide; });
  return {parts, paint(hull, accent) { own.hull.color.set(hull); own.accent.color.set(accent); }};
}

/**
 * A ship that stands without its pilot (hangars.mjs, ADR 0099): the same hull and glass, stairs up, doors shut, legs
 * down, nothing inside. {group, paint(hull, accent)}
 */
export function buildShell() {
  const mats = makeMaterials(), group = new THREE.Group(), {parts, paint} = painted(mats);
  mats.glass.opacity = 0.92; mats.glass.depthWrite = true;
  mats.landing.color.setScalar(0.15); mats.lamp.color.setRGB(0.25, 0.24, 0.22);
  skin().build(mats, group);
  for (const p of Object.values(parts)) group.add(p);
  parts.stair.rotation.x = 136 * D2R; parts['upper-leaf'].rotation.x = 0; parts['cargo-door'].rotation.x = 0; parts['cargo-ramp'].visible = false; parts.gear.position.y = 0;
  return {group, paint};
}

/**
 * Build the ship. Options: {mfd: true} (draw sample pages on the screens),
 * {screens: false} (no canvases: for workers and tests).
 * Returns {group, colliders, anchors, screens, set(state, dt), update(dt),
 * paint(hull, accent), activeColliders(state), materials}.
 */
export function buildShip(opts = {}) {
  const mats = makeMaterials();
  const group = new THREE.Group();
  group.name = 'ship';
  const st = skin();
  // ---- the inside: decks, cockpit, corridor and hold are the kit «cabin»
  // (models/make_cabin.py), its light is baked with it.

  st.build(mats, group);

  const cabin = buildKit('cabin', group);
  cabin.root.userData.lodFar = 250;

  // ---- cell lamps: one instanced mesh, green when a crate is locked.
  const cellLamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.14), new THREE.MeshBasicMaterial({color: 0xffffff}), 6);
  cellLamps.name = 'cell-lamps';
  CELLS.forEach((c, i) => {
    cellLamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.sign(c[0]) * 1.39, MAIN_DECK + 0.18, c[2]));
  });
  group.add(cellLamps);

  // ---- animated parts.
  const {parts: hull, paint} = painted(mats);
  for (const p of Object.values(hull)) group.add(p);
  const parts = {groups: {stair: hull.stair, upperLeaf: hull['upper-leaf'], cargoDoor: hull['cargo-door'], ramp: hull['cargo-ramp'], gear: hull.gear, bayDoor: hull['bay-door']}};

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
  const cur = {stair: 1, upperLeaf: 1, cargoDoor: 0, drop: 1, gear: 1, bayDoor: 1, main: 0, vtol: 0, landingLights: 1, interior: 1};
  const rate = {stair: 1 / 2.5, upperLeaf: 1 / 1.2, gear: 1 / 3, bayDoor: 1 / 0.8, main: 3, vtol: 3, landingLights: 5, interior: 5};
  const cells = [false, false, false, false, false, false];

  function apply() {
    const s = smooth(cur.stair);
    parts.groups.stair.rotation.x = (1 - s) * 136 * D2R;
    // The upper leaf opens first and closes last.
    parts.groups.upperLeaf.rotation.x = -90 * D2R * smooth(cur.upperLeaf);
    // First the leaf goes up, then the ramp comes out from under the sill and lies down.
    parts.groups.cargoDoor.rotation.x = -100 * D2R * smooth(Math.min(1, cur.cargoDoor / 0.55));
    const out = smooth(Math.min(1, Math.max(0, cur.cargoDoor - 0.45) / 0.33)), low = smooth(Math.max(0, cur.cargoDoor - 0.76) / 0.24), ramp = parts.groups.ramp;
    ramp.visible = out > 0;
    ramp.position.set(0, MAIN_DECK - 0.15 * (1 - low), RAMP.z - (RAMP.len - 0.06) * (1 - out));
    ramp.rotation.x = Math.asin(Math.min(0.6, cur.drop / RAMP.len)) * low;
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
    cabin.material.userData.dim.value = 0.1 + 0.9 * k;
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
    // The core moves the cargo door and its ramp: here it only stands where they are.
    if (state.cargoDoor != null) cur.cargoDoor = +state.cargoDoor;
    if (state.drop != null) cur.drop = +state.drop;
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
  const activeColliders = (state = {}) => {
    const v = {...cur, ...state}, out = filterColliders(colliders, v);
    if (v.cargoDoor > 0.99) out.push(...rampColliders(v.drop));
    return out;
  };

  return {group, cabin, colliders, activeColliders, anchors, screens, set, paint, state: cur, materials: mats, lights};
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

// The stick, the throttle and the pedals move: cockpit/controls.mjs (the consoles
// under them are the kit «cabin»).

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

/** The ramp for the feet: slices so thin that one walks it as a slope. */
function rampColliders(drop) {
  const n = 28, d = RAMP.reach / n;
  return Array.from({length: n}, (_, i) => {
    const y = MAIN_DECK - drop * (i + 0.5) / n, z = CARGO_Z + 0.05 + i * d;
    return {type: 'box', id: 'ramp', min: [-RAMP.x, y - 0.12, z], max: [RAMP.x, y, z + d]};
  });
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
