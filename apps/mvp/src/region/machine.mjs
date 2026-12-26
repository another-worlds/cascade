// A small kit for machines that are touched: bevelled boxes, turned metal,
// hex bolts and printed plates, gathered by material into a few meshes (one
// draw call each). Colours sit in the vertices, so a whole machine is three
// or four materials. Used by the pump and the sorting line (region/pump.mjs,
// region/sorter.mjs).
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {cached, FONT} from '../places.mjs';
import {slimGeometry, slimTexture} from './slim.mjs';

/** Paints of the two machines: few, clean, one accent for what is touched. */
export const P = {
  light: 0xd6dbe0, white: 0xeef1f3, grey: 0x9aa2aa, slate: 0x4a525b, dark: 0x262b31, black: 0x15181c,
  orange: 0xe8752a, red: 0xc93a2c, yellow: 0xf2c230, blue: 0x2f6f9f, green: 0x3f9e5c, cyan: 0x4fd6ff,
  steel: 0xb4bbc2, iron: 0x7f878f, brass: 0xc79a4b, rubber: 0x2a2d31, ice: 0xcfeaf5,
};
const MATS = {
  /** Painted metal. */
  paint: () => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.48, metalness: 0.06}),
  /** Bare metal. */
  metal: () => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.34, metalness: 0.78}),
  /** Rubber, cloth, plastic. */
  soft: () => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.86, metalness: 0}),
  /** Lamps and light strips. */
  lit: () => new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}),
};
export const material = (kind) => cached('machine:' + kind, MATS[kind]);

const AXIS = {x: new THREE.Euler(0, 0, -Math.PI / 2), y: new THREE.Euler(), z: new THREE.Euler(Math.PI / 2, 0, 0)};
const V = (a) => new THREE.Vector3(...a);

export class Shape {
  constructor() { this.lists = new Map(); this.base = new THREE.Matrix4(); }
  /** Everything added next is placed in this frame (a matrix or a position + Euler). */
  at(pos = [0, 0, 0], rot = null) { this.base = new THREE.Matrix4().compose(V(pos), new THREE.Quaternion().setFromEuler(rot ?? new THREE.Euler()), new THREE.Vector3(1, 1, 1)); return this; }
  put(kind, color, geo, pos = [0, 0, 0], rot = null, scale = [1, 1, 1]) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4().compose(V(pos), new THREE.Quaternion().setFromEuler(rot ?? new THREE.Euler()), V(scale));
    g.applyMatrix4(m.premultiply(this.base));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!this.lists.has(kind)) this.lists.set(kind, []);
    this.lists.get(kind).push(g);
    return this;
  }
  /** A box by its centre and size with rounded edges. */
  box(kind, color, c, s, r = 0.012, rot = null) {
    const rr = Math.min(r, Math.min(...s) * 0.49);
    return this.put(kind, color, rr > 0.0015 ? new RoundedBoxGeometry(s[0], s[1], s[2], 2, rr) : new THREE.BoxGeometry(...s), c, rot);
  }
  /** A turned part: a cylinder with a small chamfer, along an axis or with its own turn. */
  cyl(kind, color, c, r, h, axis = 'y', {seg = 28, r2 = r, ch = Math.min(0.012, r * 0.25, h * 0.25)} = {}) {
    const pts = [[0, -h / 2], [r - ch, -h / 2], [r, -h / 2 + ch], [r2, h / 2 - ch], [r2 - ch, h / 2], [0, h / 2]].map((p) => new THREE.Vector2(Math.max(0, p[0]), p[1]));
    return this.put(kind, color, new THREE.LatheGeometry(pts, seg), c, typeof axis === 'string' ? AXIS[axis] : axis);
  }
  /** A ring (a pipe bent round) in the plane across an axis. */
  ring(kind, color, c, R, r, axis = 'y', {seg = 36, tube = 10, arc = Math.PI * 2} = {}) {
    const rot = {x: new THREE.Euler(0, Math.PI / 2, 0), y: new THREE.Euler(Math.PI / 2, 0, 0), z: new THREE.Euler()}[axis] ?? axis;
    return this.put(kind, color, new THREE.TorusGeometry(R, r, tube, seg, arc), c, rot);
  }
  /** A hex head with its washer. */
  bolt(c, r = 0.014, axis = 'z', color = P.steel) {
    this.cyl('metal', P.iron, c, r * 1.5, r * 0.35, axis, {seg: 16, ch: 0.0008});
    const o = {x: [r * 0.55, 0, 0], y: [0, r * 0.55, 0], z: [0, 0, r * 0.55]}[axis] ?? [0, 0, 0];
    return this.cyl('metal', color, [c[0] + o[0], c[1] + o[1], c[2] + o[2]], r, r * 0.9, axis, {seg: 6, ch: r * 0.12});
  }
  /** A pipe through points, its bends round. */
  pipe(kind, color, pts, r, {seg = 40, sides = 16, bend = 0.12} = {}) {
    const path = new THREE.CurvePath();
    const v = pts.map(V);
    let from = v[0];
    for (let i = 1; i < v.length; i++) {
      if (i === v.length - 1) { path.add(new THREE.LineCurve3(from, v[i])); break; }
      const a = v[i].clone().sub(v[i - 1]).normalize(), b = v[i + 1].clone().sub(v[i]).normalize();
      const p0 = v[i].clone().addScaledVector(a, -bend), p1 = v[i].clone().addScaledVector(b, bend);
      path.add(new THREE.LineCurve3(from, p0));
      path.add(new THREE.QuadraticBezierCurve3(p0, v[i].clone(), p1));
      from = p1;
    }
    return this.put(kind, color, new THREE.TubeGeometry(path, seg, r, sides, false));
  }
  /** One mesh a material. */
  build(name) {
    const g = new THREE.Group();
    g.name = name;
    for (const [kind, list] of this.lists) {
      const geo = mergeGeometries(list);
      // The lamps keep their numbers: a shot looks for them with a ray (cockpit/impacts.mjs).
      const m = new THREE.Mesh(kind === 'lit' ? geo : slimGeometry(geo), material(kind));
      m.name = `${name}:${kind}`;
      g.add(m);
    }
    return g;
  }
}

/** Turn a frame so that its +z looks along a horizontal normal. */
export const facing = (n) => new THREE.Euler(0, Math.atan2(n[0], n[2]), 0);

/**
 * Printed plates of a machine: every label is a cell of one canvas and a quad
 * of one mesh. `add(text, …)` before `build()`.
 */
export class Plates {
  constructor(w = 2048, h = 1024) {
    this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h;
    this.g = this.cv.getContext('2d', {willReadFrequently: true}); this.g.clearRect(0, 0, w, h);
    this.x = 4; this.y = 4; this.row = 0; this.quads = [];
  }
  /** A cell of `w`×`h` metres at `pxm` pixels a metre, drawn by `draw(g, W, H)`. */
  cell(pos, rot, w, h, pxm, draw) {
    const W = Math.round(w * pxm), H = Math.round(h * pxm);
    if (this.x + W + 4 > this.cv.width) { this.x = 4; this.y += this.row + 6; this.row = 0; }
    if (this.y + H + 4 > this.cv.height) throw new Error('plates: the canvas is full');
    const g = this.g;
    g.save(); g.translate(this.x, this.y); g.beginPath(); g.rect(0, 0, W, H); g.clip(); draw(g, W, H); g.restore();
    this.quads.push({pos, rot, w, h, u0: this.x / this.cv.width, u1: (this.x + W) / this.cv.width, v0: 1 - (this.y + H) / this.cv.height, v1: 1 - this.y / this.cv.height});
    this.x += W + 6; this.row = Math.max(this.row, H);
    return this;
  }
  /** A plate with one or two lines of text. */
  add(text, pos, rot, w, h, {bg = '#e9edf0', fg = '#15191d', edge = null, size = 0.62, pxm = 900, sub = null, weight = 700, r = 0.12, align = 'center'} = {}) {
    return this.cell(pos, rot, w, h, pxm, (g, W, H) => {
      if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(1, 1, W - 2, H - 2, H * r); g.fill(); }
      if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(3, H * 0.05); g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, H * r); g.stroke(); }
      g.fillStyle = fg; g.textAlign = align; g.textBaseline = 'middle';
      const lines = sub ? [[text, size, 0.34], [sub, size * 0.72, 0.74]] : [[text, size, 0.53]];
      for (const [s, k, y] of lines) {
        let px = H * k;
        g.font = `${weight} ${px}px ${FONT}`;
        const m = g.measureText(s).width;
        if (m > W * 0.92) { px *= W * 0.92 / m; g.font = `${weight} ${px}px ${FONT}`; }
        g.fillText(s, align === 'left' ? W * 0.05 : W / 2, H * y);
      }
    });
  }
  build(name, {lit = false} = {}) {
    const n = this.quads.length, pos = new Float32Array(n * 18), nor = new Float32Array(n * 18), uv = new Float32Array(n * 12);
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), nn = new THREE.Vector3();
    this.quads.forEach((q, i) => {
      m.compose(V(q.pos), new THREE.Quaternion().setFromEuler(q.rot ?? new THREE.Euler()), new THREE.Vector3(1, 1, 1));
      nn.set(0, 0, 1).transformDirection(m);
      const c = [[-1, -1, q.u0, q.v0], [1, -1, q.u1, q.v0], [1, 1, q.u1, q.v1], [-1, -1, q.u0, q.v0], [1, 1, q.u1, q.v1], [-1, 1, q.u0, q.v1]];
      c.forEach(([x, y, u, v], k) => {
        p.set(x * q.w / 2, y * q.h / 2, 0).applyMatrix4(m);
        pos.set([p.x, p.y, p.z], i * 18 + k * 3); nor.set([nn.x, nn.y, nn.z], i * 18 + k * 3); uv.set([u, v], i * 12 + k * 2);
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const tex = slimTexture(new THREE.CanvasTexture(this.cv));
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const o = {map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false};
    const mat = lit ? new THREE.MeshBasicMaterial({...o, toneMapped: false}) : new THREE.MeshStandardMaterial({...o, roughness: 0.6, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12});
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name; mesh.renderOrder = 2;
    return mesh;
  }
}

/** A canvas on a plane that is redrawn only when asked: {mesh, g, w, h, paint(draw)}. */
export function sheet(name, w, h, pxW, {lit = true, transparent = false} = {}) {
  const cv = document.createElement('canvas');
  cv.width = pxW; cv.height = Math.round(pxW * h / w);
  const g = cv.getContext('2d', {willReadFrequently: true});
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = lit ? new THREE.MeshBasicMaterial({map: tex, toneMapped: false, transparent})
    : new THREE.MeshStandardMaterial({map: tex, roughness: 0.55, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, transparent});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.name = name;
  return {mesh, g, w: cv.width, h: cv.height, tex, paint(draw) { draw(g, cv.width, cv.height); tex.needsUpdate = true; }};
}

/**
 * A line painted on the floor with arrows along it, by [x, z] or [x, z, y]: calm
 * paint until somebody has to go that way, then the arrows light up and run.
 * `run(dir)`: 1 to its end, -1 back, 0 still; `tick(dt)` each frame.
 */
export function floorLine(name, pts, {w = 0.2, y = 0.007, color = P.yellow, step = 0.62} = {}) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 192;
  const g = cv.getContext('2d', {willReadFrequently: true}), css = (k) => '#' + new THREE.Color(color).multiplyScalar(k).getHexString();
  g.fillStyle = css(0.62); g.fillRect(0, 0, 64, 192);
  g.fillStyle = css(1.25); g.beginPath(); g.moveTo(32, 58); g.lineTo(60, 104); g.lineTo(60, 142); g.lineTo(32, 96); g.lineTo(4, 142); g.lineTo(4, 104); g.closePath(); g.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 16; tex.repeat.set(1, 1 / step);
  const pos = [], nor = [], uv = [], side = [], along = [0];
  const dir = pts.slice(1).map((b, i) => { const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); along.push(along[i] + l); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  pts.forEach((p, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(dir.length - 1, i)], k = (w / 2) / (1 + a[0] * b[0] + a[1] * b[1]);
    const n = [-(a[1] + b[1]) * k, (a[0] + b[0]) * k];
    side.push([[p[0] - n[0], p[1] - n[1]], [p[0] + n[0], p[1] + n[1]]]);
  });
  for (let i = 0; i + 1 < pts.length; i++) {
    const q = [side[i][0], side[i][1], side[i + 1][1], side[i + 1][0]], u = [[0, along[i]], [1, along[i]], [1, along[i + 1]], [0, along[i + 1]]];
    for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(q[j][0], pts[i + (j > 1 ? 1 : 0)][2] ?? y, q[j][1]); nor.push(0, 1, 0); uv.push(...u[j]); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1});
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  let to = 0;
  return {
    mesh, len: along.at(-1),
    run(d) { if (d === to) return; to = d; if (d) tex.repeat.y = d / step; },
    tick(dt) {
      mat.emissiveIntensity = ease(mat.emissiveIntensity, to ? 1.15 : 0.1, dt, 5);
      if (to) tex.offset.y = (tex.offset.y - dt * 1.9 / step) % 1;
    },
  };
}

/** Exponential easing that does not depend on the frame rate. */
export const ease = (v, to, dt, rate = 10) => v + (to - v) * (1 - Math.exp(-dt * rate));
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** A number the Russian way: 2,7. */
export const num = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',');
