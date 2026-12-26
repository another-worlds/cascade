// What the big bench is made of: bevelled boxes, turned bodies, pulled
// outlines, one lit material for all of it (colour by vertex, `aM` =
// roughness, metalness, glow) and an atlas of small printed marks. Every
// piece is made by numbers, painted, then merged, so a part costs one draw
// call and the bench itself a handful.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {OWN_DEPTH} from '../../wrist/holo.mjs';

export const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

/** Surfaces: colour, roughness, metalness, glow. */
export const P = {
  white: {c: 0xe6eaed, r: 0.4}, panel: {c: 0xcdd4d9, r: 0.5}, graph: {c: 0x2c3238, r: 0.46, m: 0.2}, slate: {c: 0x46505a, r: 0.55, m: 0.1},
  dark: {c: 0x14171a, r: 0.5}, rubber: {c: 0x1c2023, r: 0.86}, mat: {c: 0x27343c, r: 0.88}, gun: {c: 0x4a525a, r: 0.34, m: 0.78}, steel: {c: 0xaab3bb, r: 0.28, m: 0.92},
  titan: {c: 0xcfd2d2, r: 0.3, m: 0.95}, brass: {c: 0xd6ac60, r: 0.28, m: 0.92}, copper: {c: 0xd07a45, r: 0.28, m: 0.92}, orange: {c: 0xe8752a, r: 0.44},
  yellow: {c: 0xf2c230, r: 0.46}, blue: {c: 0x2f7fc4, r: 0.42}, green: {c: 0x3f9d63, r: 0.5}, red: {c: 0xc8402f, r: 0.42}, pcb: {c: 0x1f6b4c, r: 0.42},
  violet: {c: 0x9a63ff, r: 0.12, g: 0.7}, on: {c: 0x62e08a, r: 0.4, g: 2.2}, cyan: {c: 0x7fe0ff, r: 0.4, g: 2.0}, amber: {c: 0xffb347, r: 0.4, g: 2.0},
  lamp: {c: 0xfff4e2, r: 0.5, g: 3.2}, off: {c: 0x31373d, r: 0.5}, bore: {c: 0x050607, r: 0.9},
};
/** The metal of the player's own melt is left bare: it shows whose it is. */
export const metalOf = (own) => (own ? P.titan : P.gun);

// ---------- the atlas of printed marks ----------

const AW = 2048, AH = 2048;
let ctx = null, tex = null, sx = 32, sy = 0, sh = 0;
const cells = new Map();
function atlas() {
  if (tex) return tex;
  const c = document.createElement('canvas');
  c.width = AW; c.height = AH;
  ctx = c.getContext('2d', {willReadFrequently: true});
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, AW, AH);
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
/** A printed cell w × h px, drawn once by `draw(g, w, h)`: its uv rectangle. */
export function cell(key, w, h, draw) {
  if (cells.has(key)) return cells.get(key);
  atlas();
  if (sx + w + 4 > AW) { sx = 0; sy += sh + 4; sh = 0; }
  if (sy + h > AH) return null;
  ctx.save();
  ctx.beginPath(); ctx.rect(sx, sy, w, h); ctx.clip(); ctx.translate(sx, sy);
  draw(ctx, w, h);
  ctx.restore();
  const uv = [(sx + 1) / AW, 1 - (sy + h - 1) / AH, (sx + w - 1) / AW, 1 - (sy + 1) / AH];
  sx += w + 4; sh = Math.max(sh, h);
  tex.needsUpdate = true;
  cells.set(key, uv);
  return uv;
}
/** A line of print on a plate: {bg, fg, size, w, h, weight, align}. */
export function print(text, o = {}) {
  const h = o.h ?? 64, w = o.w ?? 256, size = o.size ?? Math.round(h * 0.62);
  return cell(`${text}|${w}|${h}|${o.bg}|${o.fg}|${size}`, w, h, (g) => {
    g.fillStyle = o.bg ?? '#e6eaed'; g.fillRect(0, 0, w, h);
    if (o.bar) { g.fillStyle = o.bar; g.fillRect(0, 0, Math.round(h * 0.16), h); }
    g.fillStyle = o.fg ?? '#1b2024'; g.textBaseline = 'middle';
    g.textAlign = o.align ?? 'center';
    let s = size;
    const lines = String(text).split('\n');
    do { g.font = `${o.weight ?? 700} ${s}px ${FONT}`; s--; } while (s > 8 && Math.max(...lines.map((l) => g.measureText(l).width)) > w - (o.bar ? h * 0.4 : 12));
    lines.forEach((l, i) => g.fillText(l, o.align === 'left' ? (o.bar ? h * 0.34 : 8) : w / 2, h * (i + 0.5) / lines.length + 2));
  });
}

// ---------- the material ----------

const HEAD_V = '#include <common>\nattribute vec3 aM;\nvarying vec3 vM;\nvarying vec3 vAt;';
/**
 * The one surface: `hi` lights the piece the dot is on; `cut` = a plane
 * (normal, height) in the piece's own frame above which nothing is made yet,
 * the metal just under it still glows.
 */
export function makeMaterial({hi = 0, cut = null} = {}) {
  const m = new THREE.MeshStandardMaterial({vertexColors: true, map: atlas(), roughness: 1, metalness: 1, side: cut ? THREE.DoubleSide : THREE.FrontSide});
  m.userData.uHi = {value: hi};
  m.userData.uCut = {value: cut ?? new THREE.Vector4(0, 1, 0, 1e9)};
  m.onBeforeCompile = (sh2) => {
    sh2.uniforms.uHi = m.userData.uHi;
    sh2.uniforms.uCut = m.userData.uCut;
    sh2.vertexShader = sh2.vertexShader.replace('#include <common>', HEAD_V).replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM; vAt = position;');
    sh2.fragmentShader = sh2.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;\nvarying vec3 vAt;\nuniform float uHi;\nuniform vec4 uCut;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${cut ? 'float cutD = dot(vAt, uCut.xyz) - uCut.w; if (cutD > 0.0) discard;' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * max(vM.z, 0.0); // below nothing: a slot of a livery (nodes/common.mjs, COAT)
${cut ? 'float hot = exp(cutD * 60.0); totalEmissiveRadiance += vec3(1.0, 0.34, 0.06) * hot * 3.2 + vec3(1.0, 0.8, 0.5) * pow(hot, 8.0) * 3.0;' : ''}
{ float hiF = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0), 2.0);
  totalEmissiveRadiance += uHi * (vec3(1.0, 0.72, 0.42) * (0.05 + 0.6 * hiF) + diffuseColor.rgb * 0.24); }`);
  };
  m.customProgramCacheKey = () => (cut ? 'forge-cut' : 'forge');
  return m;
}
let SOLID = null, HI = null, GLASS = null;
export const solid = () => (SOLID ??= makeMaterial());
export const lit = () => (HI ??= makeMaterial({hi: 1}));
export const glass = () => (GLASS ??= new THREE.MeshStandardMaterial({color: 0xbfe0ee, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false}));
/** The outline of where a part belongs: light on its edges, thin inside. */
export function ghostMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {uC: {value: new THREE.Color(0x4fd6ff)}, uA: {value: 1}},
    vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying float vF;\nvoid main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vF = pow(1.0 - abs(dot(n, normalize(-mv.xyz))), 1.6); gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec3 uC; uniform float uA; varying float vF;\nvoid main() {\n#include <logdepthbuf_fragment>\n gl_FragColor = vec4(pow(uC * (0.7 + vF), vec3(2.2)), uA * (0.10 + 0.75 * vF));\n#include <tonemapping_fragment>\n }`,
  });
}

// ---------- shapes ----------

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E4 = new THREE.Euler(), TC = new THREE.Color();

/** A box round its middle with a bevel `b` on every edge. */
export function box(w, h, d, b = 0.003) {
  const H = [w / 2, h / 2, d / 2];
  b = Math.min(b, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95);
  const pos = [], nor = [], idx = [], uv = [];
  for (let s = 0; s < 8; s++) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) {
    const sg = (s >> k) & 1 ? 1 : -1;
    pos.push(sg * (k === a ? H[k] : H[k] - b)); nor.push(k === a ? sg : 0);
  }
  for (let i = 0; i < 24; i++) uv.push(0, 0);
  const tri = (i, j, k) => {
    const p = (n) => V([pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]]);
    const A = p(i), B = p(j), C = p(k), n = B.clone().sub(A).cross(C.clone().sub(A));
    const out = n.x * (A.x + B.x + C.x) / (H[0] * H[0]) + n.y * (A.y + B.y + C.y) / (H[1] * H[1]) + n.z * (A.z + B.z + C.z) / (H[2] * H[2]);
    if (out > 0) idx.push(i, j, k); else idx.push(i, k, j);
  };
  const quad = (p, q, r, s) => { tri(p, q, r); tri(p, r, s); };
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const g of [0, 1]) { const s = (x, y) => ((g << a) | (x << u) | (y << v)) * 3 + a; quad(s(0, 0), s(1, 0), s(1, 1), s(0, 1)); }
    for (const p of [0, 1]) for (const q of [0, 1]) { const s = (x) => ((x << a) | (p << u) | (q << v)) * 3; quad(s(0) + u, s(1) + u, s(1) + v, s(0) + v); }
  }
  for (let s = 0; s < 8; s++) tri(s * 3, s * 3 + 1, s * 3 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** A turned body along +y: `prof` = [[r, y], …] from below, out and up. */
export function lathe(prof, seg = 28) {
  const N = [];
  for (let i = 0; i + 1 < prof.length; i++) {
    const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1e-9;
    N.push([dy / l, -dr / l, l]);
  }
  const pos = [], nor = [], uv = [], idx = [], W = seg + 1;
  let row = 0;
  const y0 = Math.min(...prof.map((p) => p[1])), y1 = Math.max(...prof.map((p) => p[1]));
  const put = ([r, y], [nr, ny]) => {
    for (let j = 0; j <= seg; j++) { const a = Math.PI * 2 * j / seg, c = Math.cos(a), s = Math.sin(a); pos.push(r * c, y, r * s); nor.push(nr * c, ny, nr * s); uv.push(1 - j / seg, (y - y0) / (y1 - y0 || 1)); }
    return row++;
  };
  for (let i = 0; i < N.length; i++) {
    const join = (j) => {
      const o = N[j];
      if (!o || o[0] * N[i][0] + o[1] * N[i][1] < 0.3) return N[i];
      const x = o[0] * o[2] + N[i][0] * N[i][2], y = o[1] * o[2] + N[i][1] * N[i][2], l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
    const a = put(prof[i], join(i - 1)), b = put(prof[i + 1], join(i + 1));
    for (let j = 0; j < seg; j++) {
      const A = a * W + j, B = b * W + j;
      if (prof[i][0] > 1e-6) idx.push(A, B + 1, A + 1);
      if (prof[i + 1][0] > 1e-6) idx.push(A, B, B + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/** A round bar on y = 0 … h with bevelled rims. */
export const cyl = (r, h, b = 0.002, seg = 24) => lathe([[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b, h], [0, h]], seg);
export const ring = (r0, r1, h, b = 0.0015, seg = 28) => lathe([[r0, b], [r0 + b, 0], [r1 - b, 0], [r1, b], [r1, h - b], [r1 - b, h], [r0 + b, h], [r0, h - b], [r0, b]], seg);
export const tube = (pts, r, n = 16, seg = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V), closed, 'catmullrom', 0.2), n, r, seg, closed);
/** An outline [[x, y], …] pulled along z by d, bevelled, round its middle. */
export function pull(pts, d, b = 0.0015, holes = []) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, {depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, steps: 1, curveSegments: 8});
  g.translate(0, 0, b - d / 2);
  return g;
}
/** A circle's points, for outlines and holes. */
export const circle = (x, y, r, n = 24, a0 = 0) => Array.from({length: n}, (_, i) => [x + r * Math.cos(a0 + i / n * Math.PI * 2), y + r * Math.sin(a0 + i / n * Math.PI * 2)]);

/** Collects painted pieces. */
export class Kit {
  constructor() { this.list = []; }
  /** `paint` from P; `tr` = {p, r (Euler), s}; `uv` a printed cell. */
  add(geo, paint, tr = null, uv = null) {
    if (tr) geo.applyMatrix4(M4.compose(V(tr.p ?? [0, 0, 0]), Q4.setFromEuler(E4.set(...(tr.r ?? [0, 0, 0]))), V(tr.s ?? [1, 1, 1])));
    const n = geo.attributes.position.count;
    TC.set(uv ? 0xffffff : paint.c);
    const col = new Float32Array(n * 3), am = new Float32Array(n * 3), t = new Float32Array(n * 2), old = geo.attributes.uv;
    for (let i = 0; i < n; i++) {
      col.set([TC.r, TC.g, TC.b], i * 3); am.set([paint.r ?? 0.6, paint.m ?? 0, paint.g ?? 0], i * 3);
      t[i * 2] = uv ? uv[0] + old.getX(i) * (uv[2] - uv[0]) : 4 / AW; t[i * 2 + 1] = uv ? uv[1] + old.getY(i) * (uv[3] - uv[1]) : 1 - 4 / AH;
    }
    if (!geo.index) geo.setIndex([...Array(n).keys()]);
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    geo.setAttribute('uv', new THREE.BufferAttribute(t, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aM', new THREE.BufferAttribute(am, 3));
    geo.clearGroups();
    this.list.push(geo);
    return this;
  }
  box(min, max, paint, b = 0.003) { return this.add(box(max[0] - min[0], max[1] - min[1], max[2] - min[2], b), paint, {p: min.map((v, i) => (v + max[i]) / 2)}); }
  /** A turned body along +z from z0: `prof` = [[r, along], …]. */
  z(prof, paint, z0 = 0, at = [0, 0], seg = 28) { return this.add(lathe(prof, seg), paint, {r: [Math.PI / 2, 0, 0], p: [at[0], at[1], z0]}); }
  /** The same along x. */
  x(prof, paint, x0 = 0, at = [0, 0], seg = 24) { return this.add(lathe(prof, seg), paint, {r: [0, 0, -Math.PI / 2], p: [x0, at[0], at[1]]}); }
  /** A flat print facing `n` ('x', '-x', 'y', 'z', '-z'), w × h metres. */
  mark(uv, w, h, p, n = 'z', paint = {c: 0xffffff, r: 0.5}, spin = 0) {
    if (!uv) return this;
    const r = {z: [0, 0, spin], '-z': [0, Math.PI, spin], x: [0, Math.PI / 2, spin], '-x': [0, -Math.PI / 2, spin], y: [-Math.PI / 2, 0, spin]}[n];
    const g = new THREE.PlaneGeometry(w, h);
    if (n === 'y') { g.rotateZ(spin); g.rotateX(-Math.PI / 2); return this.add(g, paint, {p}, uv); }
    return this.add(g, paint, {p, r}, uv);
  }
  /** Move and turn everything so far. */
  all(tr) { M4.compose(V(tr.p ?? [0, 0, 0]), Q4.setFromEuler(E4.set(...(tr.r ?? [0, 0, 0]))), V(tr.s ?? [1, 1, 1])); for (const g of this.list) g.applyMatrix4(M4); return this; }
  take(other) { this.list.push(...other.list); other.list = []; return this; }
  merge() {
    const g = mergeGeometries(this.list, false);
    for (const x of this.list) x.dispose();
    this.list = [];
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  mesh(mat = solid()) { return new THREE.Mesh(this.merge(), mat); }
}

const geos = new Map();
/** A geometry made once per key and shared. */
export function once(key, make) {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
}
/** A screen drawn on a canvas and redrawn only when `key` changes. */
export function plate(w, h, pw, ph) {
  const c = document.createElement('canvas');
  c.width = pw; c.height = ph;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, toneMapped: false}));
  let was = null;
  return {
    mesh, g: c.getContext('2d', {willReadFrequently: true}), w: pw, h: ph,
    draw(key, fn) { if (key === was) return; was = key; const g = c.getContext('2d', {willReadFrequently: true}); g.save(); fn(g, pw, ph); g.restore(); t.needsUpdate = true; },
  };
}

/**
 * The dark round the view of a scope. It leaves a depth of its own a hand from
 * the eyes, so what is behind it neither shines through nor lays the dust of
 * the room and the bleeding of the lamps over it (game/air.mjs).
 */
export const tubeDark = () => new THREE.ShaderMaterial({
  vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `${OWN_DEPTH} void main() { gl_FragColor = vec4(0.0007, 0.001, 0.0013, 1.0); gl_FragDepth = OWN_DEPTH(1.0); }`,
  transparent: true, depthWrite: true, depthTest: true, toneMapped: false, // drawn after the solid things and before the marks
});

/** A name inside a sentence: its first letter small, «Север» stays «Север». */
export const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : '');
