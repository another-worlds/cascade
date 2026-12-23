// What every mechanism of a broken unit is put together from (ADR 0093): a
// tree of a few moving pieces, each one merged mesh of the bench's own surface
// (forge/kit.mjs), and marks for the places that a hand or a probe goes to.
//
// A mechanism's own frame: +z out of the vehicle to the person, +y up, +x to
// the person's right, metres before its scale; the skin of the vehicle is at
// z = 0 and hides all that is behind it. The colours mean the same on all of
// them: red cuts the power, orange is moved by the hand, the yellow socket is
// А, the blue one is Б.
import * as THREE from 'three';
import {Kit, P, lathe, cyl, ring, tube, pull, circle, print, once, solid, lit, glass, FONT} from '../forge/kit.mjs';

export {THREE, Kit, P, lathe, cyl, ring, tube, pull, circle, print, once, solid, lit, glass, FONT};
export const PI = Math.PI, DEG = PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
/** The share of k between a and b, eased. */
export const part = (k, a, b) => ease((k - a) / (b - a));
/** The same without the soft ends. */
export const line = (k, a, b) => clamp((k - a) / (b - a));

/** Paints that the bench does not have: what fire and wear leave. */
export const C = {
  ...P, soot: {c: 0x17130f, r: 0.95}, ash: {c: 0x4a423b, r: 0.92}, hot: {c: 0xff6a2c, r: 0.6, g: 1.5}, ember: {c: 0xffa24a, r: 0.5, g: 2.4}, red_on: {c: 0xff5a48, r: 0.4, g: 2.6},
  clay: {c: 0xe9e2d2, r: 0.55}, mint: {c: 0x8fe8d4, r: 0.35, g: 0.9}, sky: {c: 0x3f93d8, r: 0.42}, sand: {c: 0xcdbb8f, r: 0.6}, cord: {c: 0xe08a3a, r: 0.62}, oil: {c: 0x3a2a14, r: 0.12, m: 0.1},
  sludge: {c: 0x5a4630, r: 0.8}, coolant: {c: 0x35b8e0, r: 0.2, g: 0.55}, lens: {c: 0xffc470, r: 0.2, g: 0.35},
};

let queue = null;
const NONE = new THREE.BufferGeometry(), made = (key, fn) => once(`node:${key}`, () => { const k = new Kit(); fn(k); return k.merge(); });
/** One merged geometry, made once and shared by every copy. */
export const geo = (key, fn) => (queue ? (queue.push(() => made(key, fn)), NONE) : made(key, fn));
/** What `make` would build, as a list of small jobs: they are done one by one while nothing is broken, so a blow in a fight costs no frame. */
export function inPieces(make) { const list = queue = []; try { make(); } finally { queue = null; } return list; }

/** A rectangle's outline with cut corners. */
export const plateOf = (w, h, cut = 0.012, x0 = 0, y0 = 0) => { const x = w / 2, y = h / 2, c = Math.min(cut, x * 0.9, y * 0.9); return [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]].map(([a, b]) => [a + x0, b + y0]); };
/** An outline pulled out from z0 to z1. */
export const slab = (k, pts, z0, z1, paint, b = 0.003, holes = []) => k.add(pull(pts, z1 - z0, b, holes), paint, {p: [0, 0, (z0 + z1) / 2]});
/** Hexagon heads on a plane at z. */
export const heads = (k, list, z, r = 0.007, paint = C.steel) => { for (const [x, y] of list) k.z([[0, 0], [r, 0], [r, 0.004], [r * 0.8, 0.0055], [0, 0.0055]], paint, z, [x, y], 6); };
/** A round test socket that looks along +z, its letter over it (or beside it). */
export function socket(k, x, y, z, b, label = [0, 0.034]) {
  const col = b ? C.sky : C.yellow;
  k.z([[0.007, 0.004], [0.011, 0], [0.019, 0], [0.021, 0.002], [0.021, 0.007], [0.019, 0.009], [0.009, 0.009], [0.007, 0.007], [0.007, 0.004]], col, z, [x, y], 24);
  k.z([[0, 0], [0.0072, 0], [0.0072, 0.003], [0, 0.003]], C.brass, z, [x, y], 16);
  if (label) k.mark(print(b ? 'Б' : 'А', {w: 64, h: 64, bg: b ? '#3f93d8' : '#f2c230', fg: b ? '#ffffff' : '#1b2024', size: 58}), 0.022, 0.022, [x + label[0], y + label[1], z + 0.0012]);
}
/** A bar that a hand takes: from a to b, standing `out` before its feet. */
export function handle(k, a, b, out, r = 0.009, paint = C.orange, foot = C.graph) {
  const q = (t, o) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) + o];
  k.add(tube([q(0, 0), q(0.02, out * 0.75), q(0.09, out), q(0.5, out), q(0.91, out), q(0.98, out * 0.75), q(1, 0)], r, 40, 12), paint);
  for (const t of [0, 1]) k.z([[0, 0], [r * 1.7, 0], [r * 1.9, 0.002], [r * 1.9, 0.006], [r * 1.5, 0.008], [0, 0.008]], foot, q(t, 0)[2], [q(t, 0)[0], q(t, 0)[1]], 18);
}
/** The body as in a glass: left for right. */
export function mirror(g) { g.scale(-1, 1, 1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } return g; }
/** The same body with flat faces: nuts, keys. */
export const flat = (g) => { const x = g.index ? g.toNonIndexed() : g; x.computeVertexNormals(); return x; };
/** A line of print on a plate of its own, w × h metres. */
export const name = (k, text, w, h, p, n = 'z', o = {}) => k.mark(print(text, {w: Math.round(h * 1900 * w / h), h: Math.round(h * 1900), bg: '#cdd4d9', fg: '#1b2024', ...o}), w, h, p, n);
/** A ring to pull by, standing in the plane of x and y. */
export const pullRing = (k, p, r = 0.018, t = 0.0032, paint = C.orange, turn = [0, 0, 0]) => k.add(new THREE.TorusGeometry(r, t, 10, 26), paint, {p, r: turn});

const shades = new Map();
/** The table of causes: one print per machine, `wide` (three columns) or `tall` (two lines a cause). */
export function tableMaterial(m, id, form) {
  const key = `${id}:${form}`;
  if (shades.has(key)) return shades.get(key);
  if (queue) { queue.push(() => tableMaterial(m, id, form)); return solid(); }
  const wide = form !== 'tall', c = document.createElement('canvas'), w = c.width = wide ? 1024 : 640, h = c.height = wide ? 392 : 660, g = c.getContext('2d', {willReadFrequently: true});
  const put = (s, x, y, px, col, max = 1e9, align = 'left') => { g.font = `700 ${px}px ${FONT}`; while (g.measureText(s).width > max && px > 20) g.font = `700 ${--px}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y); };
  g.fillStyle = '#eef2f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#26323a'; g.fillRect(0, 0, w, wide ? 92 : 104);
  const unit = (u) => m.units.find((x) => x.id === u)?.name ?? '';
  if (wide) {
    put('А', 26, 68, 62, '#f2c230'); put(m.a.name, 78, 64, 40, '#eaf1f5', 176); put('Б', 276, 68, 62, '#6fc3ff'); put(m.b.name, 328, 64, 40, '#eaf1f5', 176); put('Что менять', 530, 66, 48, '#ffffff');
    m.causes.forEach((x, i) => {
      const y = 92 + i * 100;
      if (i % 2) { g.fillStyle = '#dbe3e8'; g.fillRect(0, y, w, 100); }
      put(`${x.a} ${m.a.unit}`, 26, y + 70, 58, '#1b2024', 236); put(`${x.b} ${m.b.unit}`, 276, y + 70, 58, '#1b2024', 236); put(unit(x.id), 530, y + 68, 54, '#a83a10', w - 552);
    });
  } else {
    put('А', 24, 76, 66, '#f2c230'); put('Б', 300, 76, 66, '#6fc3ff'); put(m.a.name, 78, 70, 38, '#eaf1f5', 210); put(m.b.name, 354, 70, 38, '#eaf1f5', 262);
    m.causes.forEach((x, i) => {
      const y = 104 + i * 185;
      if (i % 2) { g.fillStyle = '#dbe3e8'; g.fillRect(0, y, w, 185); }
      put(`${x.a} ${m.a.unit}`, 24, y + 78, 66, '#1b2024', 260); put(`${x.b} ${m.b.unit}`, 300, y + 78, 66, '#1b2024', 320); put(unit(x.id), 24, y + 152, 60, '#a83a10', w - 44);
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({map: t, toneMapped: false});
  mat.color.setScalar(0.72);
  shades.set(key, mat);
  return mat;
}

const V = new THREE.Vector3();
/** A mark's place in the mechanism's own frame. */
export function placeOf(root, o, out = [0, 0, 0], at = null) {
  if (at) V.set(at[0], at[1], at[2]); else V.set(0, 0, 0);
  for (let x = o; x && x !== root; x = x.parent) { x.updateMatrix(); V.applyMatrix4(x.matrix); }
  out[0] = V.x; out[1] = V.y; out[2] = V.z;
  return out;
}

export class Build {
  /** `m`: the machine of the core's data; `o.elev`: how steep the eyes look down at it, radians. */
  constructor(id, m, o = {}) {
    this.id = id; this.m = m; this.o = {elev: 0.4, ...o};
    this.root = new THREE.Group(); this.root.name = `node:${id}`;
    /** Where the hand or the probe goes: {o: a mark, mesh: what lights up}. */
    this.grip = {power: null, steps: [], locks: [], a: null, b: null};
    this.units = {};
  }
  group(parent = this.root, p = null, r = null) { const g = new THREE.Group(); if (p) g.position.set(...p); if (r) g.rotation.set(...r); parent.add(g); return g; }
  mesh(key, fn, parent = this.root, p = null, r = null) {
    const m = new THREE.Mesh(geo(`${this.id}:${key}`, fn), solid());
    if (p) m.position.set(...p); if (r) m.rotation.set(...r);
    parent.add(m);
    return m;
  }
  /** A place for the hand on a piece. */
  hand(mesh, p = [0, 0, 0], r = 0.05) { const o = new THREE.Object3D(); o.position.set(...p); mesh.add(o); return {o, mesh, r}; }
  /** The printed table of causes, `w` metres wide. */
  table(form, w, parent = this.root, p = [0, 0, 0], r = [0, 0, 0]) {
    const k = form === 'tall' ? 660 / 640 : 392 / 1024, m = new THREE.Mesh(once(`node:table:${form}:${w}`, () => new THREE.PlaneGeometry(w, w * k)), tableMaterial(this.m, this.id, form));
    m.position.set(...p); m.rotation.set(...r); m.userData.noCast = true; parent.add(m);
    return m;
  }
  /**
   * A unit in its seat. `way`: how it leaves it (metres in the parent's
   * frame), `grab`: where the hand holds it, `lie`: how it is turned on the
   * tray, `r`: its turn in the seat. `draw(kit, bad)` makes it, whole or dead.
   */
  unit(id, draw, parent, p, way, {r = [0, 0, 0], grab = [0, 0, 0], lie = [0, 0, 0], big = 0.04} = {}) {
    const shape = (bad) => geo(`${this.id}:unit:${id}:${bad ? 1 : 0}`, (k) => draw(k, bad));
    const mesh = new THREE.Mesh(shape(false), solid());
    mesh.position.set(...p); mesh.rotation.set(...r); parent.add(mesh);
    const u = {id, mesh, shape, parent, p, r, way, lie, big, hold: null, seat: null};
    u.hold = this.hand(mesh, grab, 0.05);
    u.seat = this.hand(parent, [p[0] + grab[0], p[1] + grab[1], p[2] + grab[2]], 0.055);
    this.units[id] = u;
    return u;
  }
}

/** All of a mechanism as it stands now, in one mesh for the distance. */
export function flatten(key, make) {
  return once(`node:flat:${key}`, () => {
    const root = make(), k = new Kit();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.aM) return;
      for (let x = o; x; x = x.parent) if (!x.visible) return;
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); k.list.push(g);
    });
    return k.merge();
  });
}

/**
 * How a motion answers the hand: the share of the way for the share of the
 * work. Metal sticks before it goes, a latch jumps over its centre, a strut
 * takes the weight over, a ratchet goes by teeth, a motor goes evenly.
 */
export const FEEL = {
  snap: (p) => (p < 0.58 ? 0.34 * (p / 0.58) ** 1.4 : p < 0.72 ? lerp(0.34, 1.06, line(p, 0.58, 0.72) ** 0.7) : lerp(1.06, 1, part(p, 0.72, 0.9))),
  roll: (p) => (p < 0.16 ? 0.03 * (p / 0.16) : lerp(0.03, 1, 1 - (1 - line(p, 0.16, 0.94)) ** 1.9) - (p > 0.9 ? 0.012 * Math.sin(PI * line(p, 0.9, 1)) : 0)),
  twist: (p) => (p < 0.22 ? 0.05 * (p / 0.22) : lerp(0.05, 1, part(p, 0.22, 1))),
  strut: (p) => (p < 0.3 ? 0.16 * (p / 0.3) ** 1.5 : lerp(0.16, 1, 1 - (1 - line(p, 0.3, 1)) ** 2.6)),
  servo: (p) => (p < 0.08 ? 0 : p > 0.96 ? 1 : line(p, 0.08, 0.96)),
  ratchet: (p, n = 6) => { const x = p * n, i = Math.floor(x); return clamp((i + ease(line(x - i, 0.25, 0.8))) / n); },
  screw: (p) => clamp(p),
  pull: (p) => (p < 0.4 ? 0.1 * (p / 0.4) ** 2 : lerp(0.1, 1, 1 - (1 - line(p, 0.4, 0.95)) ** 2)),
};

/**
 * A cable between two pieces that move: one tube whose points are set anew
 * when an end moved, and only then. The ends leave along `da` and `db`.
 */
export class Cord {
  constructor(parent, r, paint, n = 18, sides = 8) {
    this.r = r; this.n = n; this.sides = sides; this.was = NaN;
    const count = (n + 1) * (sides + 1), idx = [], g = this.g = new THREE.BufferGeometry(), col = new THREE.Color(paint.c), full = (size, f) => new THREE.BufferAttribute(Float32Array.from({length: count * size}, (_, i) => f(i % size)), size);
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(idx);
    g.setAttribute('position', this.pos = full(3, () => 0)); g.setAttribute('normal', this.nor = full(3, () => 0));
    g.setAttribute('uv', full(2, (i) => (i ? 1 - 4 / 1024 : 4 / 2048))); g.setAttribute('color', full(3, (i) => [col.r, col.g, col.b][i])); g.setAttribute('aM', full(3, (i) => [paint.r ?? 0.6, paint.m ?? 0, paint.g ?? 0][i]));
    this.mesh = new THREE.Mesh(g, solid()); this.mesh.frustumCulled = false; parent.add(this.mesh);
  }
  set(a, b, da, db) {
    const key = a[0] * 3.1 + a[1] * 7.7 + a[2] * 13.3 + b[0] * 17.9 + b[1] * 23.1 + b[2] * 31.7 + da[1] + db[1] * 2.3;
    if (key === this.was) return;
    this.was = key;
    const {n, sides, r, pos, nor} = this;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t, v0 = -3 * u * u, v1 = 3 * u * u - 6 * u * t, v2 = 6 * u * t - 3 * t * t, v3 = 3 * t * t;
      for (let k = 0; k < 3; k++) { cp[k] = w0 * a[k] + w1 * (a[k] + da[k]) + w2 * (b[k] + db[k]) + w3 * b[k]; ct[k] = v0 * a[k] + v1 * (a[k] + da[k]) + v2 * (b[k] + db[k]) + v3 * b[k]; }
      T.set(ct[0], ct[1], ct[2]).normalize();
      N.set(1, 0, 0); if (Math.abs(T.x) > 0.9) N.set(0, 0, 1);
      N.cross(T).normalize(); Bn.crossVectors(T, N);
      for (let j = 0; j <= sides; j++) {
        const q = j / sides * PI * 2, c = Math.cos(q), s = Math.sin(q), x = i * (sides + 1) + j, nx = N.x * c + Bn.x * s, ny = N.y * c + Bn.y * s, nz = N.z * c + Bn.z * s;
        pos.setXYZ(x, cp[0] + nx * r, cp[1] + ny * r, cp[2] + nz * r); nor.setXYZ(x, nx, ny, nz);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}
const cp = [0, 0, 0], ct = [0, 0, 0], T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3();
