// The streets of the plan as things: decks over the roofs, junctions with their
// crossings, piers, lamps, and every car of the hour. All in the city's metres.
//
// The paint of a street is not drawn by hand: the shader reads how many lanes
// the plan gave it, where the light stands and which phase it has, so a line on
// the asphalt cannot say what the plan does not.
import * as THREE from 'three';
import {CYCLE, KIND} from './flow.mjs';
import {NORM} from './rules.mjs';
import {LANE_GLSL} from './paint.glsl.mjs';
import {HAZE_GLSL, airUniform} from '../../src/game/haze.mjs';

export const uCity = {uCityT: {value: 0}, uFlow: {value: 0}, uNight: {value: 1}};
const TILE = 3200;      // m, the side of a square drawn or left out as one
const WALK = NORM.walk.v, RAIL = 0.25;      // 1.7 m for a stall, 2.5 m to pass (Richmond asks 1.5 at least, the City of London 2)
const matter = (o = {}) => new THREE.MeshStandardMaterial({roughness: 0.85, metalness: 0.05, ...o});

// ---------- decks ----------

/** One geometry of strips: what a point is (`aKind`), where it is on its street (`aRoad`), what its street is (`aStreet`). */
class Strips {
  constructor() { this.p = []; this.n = []; this.road = []; this.st = []; this.link = []; this.i = []; }
  quad(a, b, c, d, n, ra, rb, rc, rd, st, link) { const k = this.p.length / 3; for (const q of [a, b, c, d]) this.p.push(...q); for (let i = 0; i < 4; i++) { this.n.push(...n); this.st.push(...st); this.link.push(link); } this.road.push(...ra, ...rb, ...rc, ...rd); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  geometry() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('aRoad', F(this.road, 4)); g.setAttribute('aStreet', F(this.st, 4)); g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}
/** Few points where a street is straight, all of them where it bends. */
function thin(l) {
  const out = [0]; let from = 0;
  for (let i = 1; i < l.pts.length - 1; i++) { const a = l.pts[from], b = l.pts[i + 1], t = (i - from) / (i + 1 - from), q = l.pts[i], d = Math.hypot(a[0] + (b[0] - a[0]) * t - q[0], (a[1] + (b[1] - a[1]) * t - q[1]) * 2, a[2] + (b[2] - a[2]) * t - q[2]); if (d > 0.12) { out.push(i); from = i; } }
  out.push(l.pts.length - 1); return out;
}
export const walkOf = (l) => (l.spur && l.ramp ? 0.4 : WALK);
/** The section of a deck: [side, height, what] pairs; what: 0 road, 1 walkway, 2 concrete, 3 junction. */
const section = (half, walk) => {
  const w = half + walk, o = w + RAIL, u = half * 0.55;
  return [[-half, 0, half, 0, 0], [half, 0, half, 0.16, 2], [-half, 0.16, -half, 0, 2], [half, 0.16, w, 0.16, 1], [-w, 0.16, -half, 0.16, 1], [w, 0.16, w, 1.15, 2], [-w, 1.15, -w, 0.16, 2], [w, 1.15, o, 1.15, 2], [-o, 1.15, -w, 1.15, 2], [o, 1.15, o, -1.3, 2], [-o, -1.3, -o, 1.15, 2], [o, -1.3, u, -2.5, 2], [-u, -2.5, -o, -1.3, 2], [u, -2.5, -u, -2.5, 2]];
};

export function buildDecks(city) {
  const S = new Strips(), ranges = [];
  for (const l of city.links) {
    const from = S.p.length / 3, idx = thin(l), M = l.pts.length - 1, sec = section(l.half, walkOf(l));
    for (let k = 0; k + 1 < idx.length; k++) {
      const [i, j] = [idx[k], idx[k + 1]], sa = l.L * i / M, sb = l.L * j / M, wa = l.turn[i], wb = l.turn[j], na = [-Math.sin(wa), Math.cos(wa)], nb = [-Math.sin(wb), Math.cos(wb)], A = l.pts[i], B = l.pts[j];
      for (const [x0, y0, x1, y1, what] of sec) {
        const at = (P, n, x, y) => [P[0] + n[0] * x, P[1] + y, P[2] + n[1] * x], len = Math.hypot(x1 - x0, y1 - y0), up = (x1 - x0) / len, side = -(y1 - y0) / len;
        S.quad(at(A, na, x0, y0), at(A, na, x1, y1), at(B, nb, x1, y1), at(B, nb, x0, y0), [na[0] * side, up, na[1] * side], [sa, x0, l.L, what], [sa, x1, l.L, what], [sb, x1, l.L, what], [sb, x0, l.L, what], [l.half, l.mid, l.lanes, l.spur ? 1 : 0], l.i);
      }
    }
    ranges[l.i] = [from, S.p.length / 3 - from];
  }
  // Junctions: a plate with a crossing on every side that has a street, a wall on the others.
  for (const j of city.junctions) {
    if (j.links.length < 2) continue;
    const r = j.r, y = j.y, arms = [0, 0, 0, 0], walks = [0, 0, 0, 0];      // +x, −x, +z, −z
    for (const l of j.links) { const o = l.a === j.k ? l.pts[0] : l.pts[l.pts.length - 1], dx = o[0] - j.x, dz = o[2] - j.z, k = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : (dz > 0 ? 2 : 3); arms[k] = l.half; walks[k] = walkOf(l); }
    const E = r + 0.05, c = (u, v, h = 0) => [j.x + u, y + h, j.z + v], tag = (u, v) => [u, v, r, 3];
    S.quad(c(-E, E), c(E, E), c(E, -E), c(-E, -E), [0, 1, 0], tag(-E, E), tag(E, E), tag(E, -E), tag(-E, -E), arms, -1);
    S.quad(c(-E, -E, -2.5), c(E, -E, -2.5), c(E, E, -2.5), c(-E, E, -2.5), [0, -1, 0], ...Array(4).fill([0, 0, 0, 2]), [1, 0, 1, 0], -1);
    const side = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    side.forEach(([ux, uz], k) => {
      const v = [-uz, ux], put = (a, b, h0, h1, n, off) => S.quad(c(ux * off + v[0] * a, uz * off + v[1] * a, h0), c(ux * off + v[0] * b, uz * off + v[1] * b, h0), c(ux * off + v[0] * b, uz * off + v[1] * b, h1), c(ux * off + v[0] * a, uz * off + v[1] * a, h1), n, ...Array(4).fill([0, 0, 0, 2]), [1, 0, 1, 0], -1);
      put(E, -E, -2.5, 0, [ux, 0, uz], E);
      const open = arms[k] ? arms[k] + walks[k] : 0;
      for (const [a, b] of open ? [[-E, -open], [open, E]] : [[-E, E]]) if (b - a > 0.2) { put(b, a, 0, 1.15, [ux, 0, uz], E); put(a, b, 0, 1.15, [-ux, 0, -uz], E - RAIL); S.quad(c(ux * E + v[0] * a, uz * E + v[1] * a, 1.15), c(ux * E + v[0] * b, uz * E + v[1] * b, 1.15), c(ux * (E - RAIL) + v[0] * b, uz * (E - RAIL) + v[1] * b, 1.15), c(ux * (E - RAIL) + v[0] * a, uz * (E - RAIL) + v[1] * a, 1.15), [0, 1, 0], ...Array(4).fill([0, 0, 0, 2]), [1, 0, 1, 0], -1); }
    });
  }
  const g = S.geometry(), n = S.p.length / 3, phase = new THREE.BufferAttribute(new Float32Array(n * 4).fill(-1), 4), grade = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
  g.setAttribute('aPhase', phase); g.setAttribute('aGrade', grade);
  const m = matter({side: THREE.DoubleSide}); m.name = 'city:deck';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uCity);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRoad, aStreet, aPhase; attribute vec2 aGrade; varying vec4 vRoad; flat varying vec4 vStreet, vPhase; flat varying vec2 vGrade; varying vec3 vCityP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRoad = aRoad; vStreet = aStreet; vPhase = aPhase; vGrade = aGrade; vCityP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${LANE_GLSL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n  vec3 cityGlow = vec3(0.0); float cityRough = 0.9; diffuseColor.rgb = streetPaint(cityGlow, cityRough);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cityRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += cityGlow;');
  };
  m.customProgramCacheKey = () => 'city:deck';
  // One set of points, cut into squares of the city: only those in sight are drawn.
  const mesh = new THREE.Group(), by = new Map(), P3 = S.p, C3 = new THREE.Vector3(); mesh.name = 'city:decks';
  for (let i = 0; i < S.i.length; i += 6) { const k = S.i[i] * 3, id = `${Math.floor(P3[k] / TILE)},${Math.floor(P3[k + 2] / TILE)}`; if (!by.has(id)) by.set(id, []); by.get(id).push(...S.i.slice(i, i + 6)); }
  for (const idx of by.values()) {
    const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(idx);
    const b = new THREE.Box3(); for (const i of idx) b.expandByPoint(C3.set(P3[i * 3], P3[i * 3 + 1], P3[i * 3 + 2])); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    const part = new THREE.Mesh(q, m); part.name = 'city:decks'; mesh.add(part);
  }
  /** The hour's lights and jams come onto the asphalt. */
  mesh.userData.hour = (hour) => {
    const P = phase.array, G = grade.array;
    for (const l of city.links) {
      const at = (k, d) => hour.lights.get(k)?.phases.find((p) => p.l === l && p.d === d), b = at(l.b, 0), a = at(l.a, 1), v = [b ? b.t0 : 0, b ? b.g : -1, a ? a.t0 : 0, a ? a.g : -1], q = hour.links[l.i].map((r) => Math.min(1.3, r.use + (r.away > 60 ? 0.4 : 0))), [from, n_] = ranges[l.i];
      for (let i = from; i < from + n_; i++) { P.set(v, i * 4); G.set(q, i * 2); }
    }
    phase.needsUpdate = true; grade.needsUpdate = true;
  };
  return mesh;
}

// ---------- piers and mouths ----------

export function buildPiers(city, rift) {
  const at = [];
  const put = (x, z, y, half, w) => { if (rift(x, z) < 26) return; at.push([x, city.ground(x, z) - 1, z, w, y - 2.4, half]); };
  for (const l of city.links) { const n = Math.max(1, Math.round(l.L / 52)); for (let i = 0; i < n; i++) { const s = l.L * (i + 0.5) / n, q = city.pointOf(l, 0, s, 0); put(q.p[0], q.p[2], q.p[1], l.half, Math.atan2(q.way[1], q.way[0])); } }
  for (const j of city.junctions) if (j.links.length > 1) put(j.x, j.z, j.y, j.r * 0.8, 0);
  const g = new THREE.BufferGeometry(), box = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b.toNonIndexed(); };
  // A stem and a head as wide as the deck: the head keeps its height, the stem grows (y over 0.5 goes with the deck).
  const parts = [box(-1.1, 0, -0.32, 1.1, 1, 0.32), box(-1.3, 1, -0.9, 1.3, 2, 0.9)], pos = parts.flatMap((b) => [...b.attributes.position.array]), nor = parts.flatMap((b) => [...b.attributes.normal.array]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = matter({color: 0x4b4a48, side: THREE.DoubleSide}), root = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), by = new Map(); root.name = 'city:piers';
  for (const q of at) { const id = `${Math.floor(q[0] / TILE)},${Math.floor(q[2] / TILE)}`; if (!by.has(id)) by.set(id, []); by.get(id).push(q); }
  for (const list of by.values()) {
    const own = new THREE.BufferGeometry(), size = new Float32Array(list.length * 2), im = new THREE.InstancedMesh(own, m, list.length), b = new THREE.Box3(); own.setAttribute('position', g.attributes.position); own.setAttribute('normal', g.attributes.normal);
    list.forEach(([x, y0, z, w, top, half], i) => { im.setMatrixAt(i, M.compose(V.set(x, y0, z), Q.setFromAxisAngle(Y, -w), S)); size.set([top - y0, half], i * 2); b.expandByPoint(V.set(x - 20, y0, z - 20)); b.expandByPoint(V.set(x + 20, top + 3, z + 20)); });
    own.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2)); im.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); im.name = 'city:piers'; im.userData.noCast = true; root.add(im);
  }
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSize;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z *= aSize.y; transformed.y = position.y < 0.5 ? 0.0 : position.y < 1.5 ? aSize.x - 2.2 : aSize.x;'); };
  m.customProgramCacheKey = () => 'city:pier';
  return root;
}

/** Where a street goes into a wall, or down into the works: a frame with a light, and dark behind it. */
export function buildMouths(city) {
  const P = [], N = [], C = [], G = [], I = [];
  const box = (o, w, x0, y0, z0, x1, y1, z1, c, glow = 0) => {
    const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), p = b.attributes.position, n = b.attributes.normal, ca = Math.cos(w), sa = Math.sin(w), k = P.length / 3; b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    for (let i = 0; i < p.count; i++) { P.push(o[0] + p.getX(i) * ca - p.getZ(i) * sa, o[1] + p.getY(i), o[2] + p.getX(i) * sa + p.getZ(i) * ca); N.push(n.getX(i) * ca - n.getZ(i) * sa, n.getY(i), n.getX(i) * sa + n.getZ(i) * ca); C.push(...c); G.push(glow); }
    for (const i of b.index.array) I.push(k + i);
  };
  for (const l of city.links) if (l.spur) {
    const end = city.N[l.b].door ? 0 : 1, q = city.pointOf(l, end, l.L, 0), w = Math.atan2(q.way[1], q.way[0]), W = l.half + walkOf(l), dark = [0.006, 0.007, 0.008], frame = [0.10, 0.10, 0.105], warm = [1.0, 0.56, 0.22];
    const deep = l.ramp ? 11 : 1.2, h = 6.6;
    if (l.ramp) box(q.p, w, -2, -3.4, -W - 1.4, deep, h + 1.6, W + 1.4, frame); else { box(q.p, w, -1.6, -1.2, -W - 1.5, 0.9, h + 1.4, -W, frame); box(q.p, w, -1.6, -1.2, W, 0.9, h + 1.4, W + 1.5, frame); box(q.p, w, -1.6, h, -W - 1.5, 0.9, h + 1.4, W + 1.5, frame); }
    box(q.p, w, l.ramp ? -2.06 : 0.35, 0.02, -W, l.ramp ? 1 : 0.8, h, W, dark);
    box(q.p, w, -2.12, h - 0.02, -W, -1.62, h + 0.14, W, warm, 5);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(G, 1)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, glowing('city:mouth')); mesh.name = 'city:mouths'; mesh.frustumCulled = false; return mesh;
}
/** A painted thing whose parts may burn: vertex colour × aGlow. */
export function glowing(name, o = {}) {
  const m = matter({vertexColors: true, roughness: 0.6, ...o}); m.name = name;
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = aGlow;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vGlow;'); };
  m.customProgramCacheKey = () => 'city:glow'; return m;
}

// ---------- the cars of the hour ----------

const PATH_GLSL = /* glsl */`
uniform highp sampler2D uPath; uniform highp sampler2D uLinks; uniform float uCityT;
attribute vec4 aWhen;   // enters at, leaves the line at, is gone at (s after it entered), the turn of the whole
attribute vec4 aWhere;  // street × 2 + way, side; the next street × 2 + way, side
attribute vec4 aWhat;   // where it stands in the queue (m from the line), length of the thing, colour, speed
varying vec3 vTint; varying float vKind;
/** A point of a street: s metres along the way it goes, side metres to the right. xyz, heading. */
vec4 onStreet(float code, float s, float side) {
  float l = floor(code * 0.5), back = code - l * 2.0; vec4 k = texelFetch(uLinks, ivec2(0, int(l)), 0);   // row, points, length
  float t = clamp((back > 0.5 ? k.z - s : s) / k.z, 0.0, 1.0) * (k.y - 1.0), i = min(floor(t), k.y - 2.0), f = t - i;
  vec4 a = texelFetch(uPath, ivec2(int(i), int(l)), 0), b = texelFetch(uPath, ivec2(int(i) + 1, int(l)), 0), q = mix(a, b, f);
  q.w += back > 0.5 ? 3.14159265 : 0.0; q.xz += vec2(-sin(q.w), cos(q.w)) * side; return q;
}
/** Where the car is now; w < 0: it is not on this street. */
bool carAt(out vec3 at, out float way) {
  float t = mod(uCityT - aWhen.x, aWhen.w); if (t > aWhen.z) return false;
  float l = floor(aWhere.x * 0.5), L = texelFetch(uLinks, ivec2(0, int(l)), 0).z, v = aWhat.w, off = aWhat.x, run = L / v;
  if (t <= aWhen.y) {
    float s;
    if (aWhen.y - run < 0.6) s = L * t / aWhen.y;                                  // nobody stops it
    else {
      float stop = L - off, x = stop - v * t, b = min(26.0, stop * 0.5), left = x > b ? x : x < -b ? 0.0 : (x + b) * (x + b) / (4.0 * b);
      float A = 2.2, reach = v * v / (2.0 * A), need = off < reach ? sqrt(2.0 * off / A) : v / (2.0 * A) + off / v, m = max(0.0, t - (aWhen.y - need)), go = m * A < v ? 0.5 * A * m * m : reach + v * (m - v / A);
      s = stop - left + min(go, off);
    }
    vec4 q = onStreet(aWhere.x, s, aWhere.y); at = q.xyz; way = q.w; return true;
  }
  if (aWhere.z < 0.0) return false;
  // Over the junction: a smooth curve from one street into the next.
  float u = (t - aWhen.y) / max(aWhen.z - aWhen.y, 0.1); vec4 a = onStreet(aWhere.x, L, aWhere.y), b = onStreet(aWhere.z, 0.0, aWhere.w);
  float d = distance(a.xz, b.xz) * 0.9; vec3 ta = vec3(cos(a.w), 0.0, sin(a.w)) * d, tb = vec3(cos(b.w), 0.0, sin(b.w)) * d; float u2 = u * u, u3 = u2 * u;
  at = a.xyz * (2.0 * u3 - 3.0 * u2 + 1.0) + ta * (u3 - 2.0 * u2 + u) + b.xyz * (3.0 * u2 - 2.0 * u3) + tb * (u3 - u2);
  vec3 dir = a.xyz * (6.0 * u2 - 6.0 * u) + ta * (3.0 * u2 - 4.0 * u + 1.0) + b.xyz * (6.0 * u - 6.0 * u2) + tb * (3.0 * u2 - 2.0 * u);
  way = atan(dir.z, dir.x); return true;
}
`;
const PAINTS = [[0.62, 0.60, 0.56], [0.06, 0.065, 0.07], [0.36, 0.38, 0.40], [0.42, 0.16, 0.05], [0.08, 0.16, 0.22], [0.50, 0.42, 0.28]];

export function buildCars(city) {
  const W = Math.max(...city.links.map((l) => l.pts.length)), Hn = city.links.length, path = new Float32Array(W * Hn * 4), info = new Float32Array(Hn * 4);
  for (const l of city.links) { l.pts.forEach((p, i) => path.set([p[0], p[1], p[2], l.turn[i]], (l.i * W + i) * 4)); info.set([l.i, l.pts.length, l.L, 0], l.i * 4); }
  const tex = (a, w, h) => { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, uniforms = {uPath: {value: tex(path, W, Hn)}, uLinks: {value: tex(info, 1, Hn)}, uCityT: uCity.uCityT};
  // Three bodies of one length unit: a car, a bus, a truck with its box. aBody: which of them a point belongs to.
  const P = [], N = [], C = [], G = [], B = [], box = (body, x0, y0, z0, x1, y1, z1, c, glow = 0, paint = 0) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed(), p = b.attributes.position, n = b.attributes.normal; for (let i = 0; i < p.count; i++) { if (n.getY(i) < -0.5) { if (i % 6 === 0) i += 5; continue; } P.push(p.getX(i) + (x0 + x1) / 2, p.getY(i) + (y0 + y1) / 2, p.getZ(i) + (z0 + z1) / 2); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...c); G.push(glow, paint); B.push(body); } };
  /** A body from its side: a closed profile [x, y] drawn across, narrower at the top by `lean`. */
  const hull = (body, prof, half, lean, c, glow = 0, paint = 0) => {
    const top = Math.max(...prof.map((q) => q[1])), low = Math.min(...prof.map((q) => q[1])), z = (y) => half - lean * ((y - low) / (top - low)) ** 2, tri = (a, b, d) => { const v = [a, d, b], u = v[1].map((q, i) => q - v[0][i]), w = v[2].map((q, i) => q - v[0][i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const p of v) { P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(...c); G.push(glow, paint); B.push(body); } };
    const mid = [prof.reduce((s, q) => s + q[0], 0) / prof.length, prof.reduce((s, q) => s + q[1], 0) / prof.length];
    prof.forEach((p, i) => { const q = prof[(i + 1) % prof.length], A = [p[0], p[1], z(p[1])], E = [q[0], q[1], z(q[1])], A2 = [p[0], p[1], -z(p[1])], E2 = [q[0], q[1], -z(q[1])]; if (!(p[1] === low && q[1] === low)) { tri(A, A2, E2); tri(A, E2, E); } tri([...mid, z(mid[1])], A, E); tri([...mid, -z(mid[1])], E2, A2); });
  };
  const lamps = (k, x0, x1, w, y) => { for (const s of [-1, 1]) { box(k, x1 - 0.02, y, s * w - 0.26, x1 + 0.04, y + 0.10, s * w + 0.26, [1, 0.93, 0.8], 11); } box(k, x0 - 0.04, y + 0.12, -w - 0.2, x0 + 0.02, y + 0.20, w + 0.2, [1, 0.07, 0.03], 5); }, glass = [0.015, 0.02, 0.025], black = [0.02, 0.02, 0.022];
  // Profiles go round clockwise seen from the right-hand side of the thing.
  hull(0, [[-2.25, 0.30], [-2.35, 0.72], [-2.05, 0.98], [-0.9, 1.06], [1.05, 0.98], [2.1, 0.74], [2.36, 0.52], [2.25, 0.30]], 0.95, 0.10, [1, 1, 1], 0, 1); hull(0, [[-1.75, 0.96], [-1.05, 1.42], [0.25, 1.46], [1.25, 0.95]], 0.84, 0.16, glass); lamps(0, -2.36, 2.33, 0.6, 0.6);
  hull(1, [[-6, 0.35], [-6.05, 1.3], [6.0, 1.3], [6.15, 0.9], [6, 0.35]], 1.27, 0, [0.50, 0.46, 0.38]); hull(1, [[-6.02, 1.3], [-6, 2.35], [5.75, 2.35], [6.0, 1.3]], 1.22, 0.02, [0.95, 0.66, 0.36], 0.7); hull(1, [[-6, 2.35], [-5.8, 3.0], [5.3, 3.05], [5.75, 2.35]], 1.27, 0.16, [0.50, 0.46, 0.38]); for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) box(1, x - 0.09, 1.3, -1.25, x + 0.09, 2.36, 1.25, [0.10, 0.10, 0.11]); lamps(1, -6.05, 6.1, 0.85, 0.62);
  hull(2, [[5.25, 0.42], [5.25, 3.2], [6.6, 3.25], [7.7, 1.9], [7.98, 1.2], [7.95, 0.42]], 1.26, 0.1, [1, 1, 1], 0, 1); hull(2, [[6.72, 3.14], [7.72, 1.96], [7.66, 1.9], [6.6, 3.1]], 1.12, 0, glass); box(2, -8, 0.62, -1.18, 5.25, 1.12, 1.18, black);
  for (const [x0, x1] of [[-7.92, -1.72], [-1.45, 4.78]]) { box(2, x0, 1.14, -1.2, x1, 3.74, 1.2, [0.9, 0.9, 0.9], 0, 2); for (const x of [x0, x0 + (x1 - x0) / 3, x0 + (x1 - x0) * 2 / 3, x1 - 0.16]) box(2, x, 1.12, -1.25, x + 0.16, 3.78, 1.25, [0.55, 0.55, 0.55], 0, 2); } lamps(2, -8, 7.96, 0.85, 0.72);
  const base = {position: [P, 3], normal: [N, 3], color: [C, 3], aGlow2: [G, 2]}, cap = 16000, data = {aWhen: new Float32Array(cap * 4), aWhere: new Float32Array(cap * 4), aWhat: new Float32Array(cap * 4)};
  const NEAR = cap / 4, bodies = [0, 1, 2].map((k) => {
    const g = new THREE.InstancedBufferGeometry(), near = {aWhen: new Float32Array(NEAR * 4), aWhere: new Float32Array(NEAR * 4), aWhat: new Float32Array(NEAR * 4)}; g.instanceCount = 0;
    for (const [id, [a, n]] of Object.entries(base)) g.setAttribute(id, new THREE.Float32BufferAttribute(a.filter((_, i) => B[Math.floor(i / n)] === k), n)); for (const id in near) g.setAttribute(id, new THREE.InstancedBufferAttribute(near[id], 4)); return {g, near, n: 0};
  });
  const m = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.38, metalness: 0.15}); m.name = 'city:car';
  const paints = PAINTS.map((c) => `vec3(${c.map((v) => v.toFixed(3)).join()})`).join();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${PATH_GLSL}\nattribute vec2 aGlow2; varying float vGlow; const vec3 PAINT[6] = vec3[6](${paints});`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 carP; float carW = 0.0; bool here = carAt(carP, carW); objectNormal = vec3(normal.x * cos(carW) - normal.z * sin(carW), normal.y, normal.x * sin(carW) + normal.z * cos(carW));')
      .replace('#include <begin_vertex>', 'vec3 transformed = here ? carP + vec3(position.x * cos(carW) - position.z * sin(carW), position.y, position.x * sin(carW) + position.z * cos(carW)) : vec3(0.0, -1e5, 0.0); vGlow = aGlow2.x; int pi = int(mod(floor(aWhat.z * 97.0) + (aGlow2.y > 1.5 ? 2.0 + step(0.0, position.x) * 3.0 : 0.0), 6.0)); vTint = aGlow2.y > 0.5 ? PAINT[pi] : vec3(1.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vTint;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vTint;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vGlow;');
  };
  m.customProgramCacheKey = () => 'city:car';
  const meshes = bodies.map(({g}) => { const mesh = new THREE.Mesh(g, m); mesh.name = 'city:cars'; mesh.frustumCulled = false; mesh.userData.noCast = true; return mesh; });
  // Far away a car is its lamps: white when it comes, red when it goes.
  const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); pg.instanceCount = 0; for (const k in data) pg.setAttribute(k, new THREE.InstancedBufferAttribute(data[k], 4));
  const pm = new THREE.ShaderMaterial({uniforms: {...uniforms, uAir: airUniform, uPxCity: {value: new THREE.Vector2(1, 1)}, uFrom: {value: 260}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\n${PATH_GLSL}\nuniform vec2 uPxCity; uniform float uFrom; varying vec2 vQ; varying vec3 vCol; varying vec3 vAir;
    void main() { vec3 at; float way; vQ = position.xy; if (!carAt(at, way)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vec4 mv = modelViewMatrix * vec4(at + vec3(0.0, 0.9, 0.0), 1.0); vec3 to = (vec4(mv.xyz, 0.0) * viewMatrix).xyz; float d = length(to), face = -dot(normalize(vec3(to.x, 0.0, to.z) + 1e-4), vec3(cos(way), 0.0, sin(way)));
      vAir = to; float seen = smoothstep(uFrom * 0.7, uFrom * 1.3, d), up = clamp(-to.y / d, 0.0, 1.0);
      vCol = mix(vec3(1.0, 0.10, 0.03) * 0.8, vec3(1.0, 0.88, 0.70) * 1.7, smoothstep(-0.15, 0.25, face)) * mix(0.35 + 0.65 * abs(face), 0.9, up) * seen;
      gl_Position = projectionMatrix * mv; float r = 1.9 * projectionMatrix[1][1] * uPxCity.y / gl_Position.w, R = max(r, 1.05); vCol *= min(1.0, r * r / (R * R) * 2.6 + 0.10) * 2.2; gl_Position.xy += position.xy * R / uPxCity * gl_Position.w;
      if (seen < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\n${HAZE_GLSL}\nvarying vec2 vQ; varying vec3 vCol; varying vec3 vAir; void main() {\n#include <logdepthbuf_fragment>\n float a = max(0.0, 1.0 - dot(vQ, vQ)); gl_FragColor = vec4(vCol * a * airHaze(vAir).a, 1.0); }`});
  const far = new THREE.Mesh(pg, pm); far.name = 'city:lamps-far'; far.frustumCulled = false; far.renderOrder = 6; far.userData.noCast = true;
  let legs = [], last = null;
  return {
    meshes: [...meshes, far], far,
    hour(h) {
      legs = []; let n = 0;
      for (const q of h.legs) {
        const run = q.l.L / q.l.v, stop = run + q.wait, all = stop + (q.x ?? 0) + 0.02, turns = Math.ceil(all / CYCLE), nxt = q.t.run[q.i + 1], side = (l, k) => l.mid / 2 + 3.5 * (k + 0.5), over = nxt ? nxt.in - q.out : 0, gone = stop + Math.max(q.x ?? 0, Math.min(over > 0 ? over : 0, 20));
        const mid = q.l.pts[q.l.pts.length >> 1];
        for (let k = 0; k < turns && n < cap; k++, n++) { data.aWhen.set([q.in + k * CYCLE, stop, gone, turns * CYCLE], n * 4); data.aWhere.set([q.l.i * 2 + q.d, side(q.l, q.lane), nxt ? nxt.l.i * 2 + nxt.d : -1, nxt ? side(nxt.l, nxt.lane) : 0], n * 4); data.aWhat.set([q.off + KIND[q.t.kind].long / 2 + 1, KIND[q.t.kind].long, (q.t.n * 0.618034) % 1, q.l.v], n * 4); legs.push([mid[0], mid[2], q.l.L / 2]); }
      }
      pg.instanceCount = n; for (const k in data) pg.attributes[k].needsUpdate = true; last = null;
    },
    /** Only the streets round the eyes carry real bodies. */
    near(x, z, reach = 620) {
      if (last && Math.hypot(last[0] - x, last[1] - z) < 60) return; last = [x, z]; for (const b of bodies) b.n = 0;
      for (let i = 0; i < legs.length; i++) if (Math.hypot(legs[i][0] - x, legs[i][1] - z) < reach + legs[i][2]) { const long = data.aWhat[i * 4 + 1], b = bodies[long < 8 ? 0 : long < 15 ? 1 : 2]; if (b.n >= NEAR) continue; for (const k in b.near) b.near[k].set(data[k].subarray(i * 4, i * 4 + 4), b.n * 4); b.n++; }
      for (const b of bodies) { b.g.instanceCount = b.n; for (const k in b.near) b.g.attributes[k].needsUpdate = true; }
    },
    size(w, h) { pm.uniforms.uPxCity.value.set(w / 2, h / 2); },
  };
}
