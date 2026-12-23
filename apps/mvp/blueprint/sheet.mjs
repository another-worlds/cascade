// The drawing laid over the scene. Two parts:
//
//   patchLast(air)      the last pass learns to draw the world as a drawing: edges
//                       from the depth, paint from the picture, the grid of the
//                       plan; it opens as a ring from the person's feet
//   createSheet(draw)   dimensions, zones and ways in space, over the picture;
//                       what stands behind a wall is drawn faint, as hidden lines
import * as THREE from 'three';
import {FACE} from './pen.mjs';
import {spend} from './bkit.mjs';

const KIND = { // colour, how wide a way is for one trip, m
  unit: '#ffb038', cargo: '#e8edf0', fluid: '#ff8a5c', power: '#ffe14d', people: '#58e08a', gear: '#b9a4ff', waste: '#ff5f52',
  red: '#ff5f52', station: '#7fc4ff', hands: '#58e08a', hands2: '#ffe14d', body: '#58e08a', clear: '#ff5f52', dim: '#d6ecff', axis: '#7fc4ff',
};

const PAPER = /* glsl */`
uniform vec4 uBp;          // how far the drawing has opened, m; how full it is; the plan's step; the zero level
uniform vec2 uBpTan; uniform mat3 uBpCam; uniform vec3 uBpEye; uniform float uBpFar;   // how far edges are drawn: 1 in a hall, more in a port
vec3 bpAt(ivec2 q) { vec2 s = vec2(textureSize(uDepth, 0)); return vec3(((vec2(q) + 0.5) / s * 2.0 - 1.0) * uBpTan, -1.0) * min(viewZ(q), 4000.0); }
float bpLine(float x, float w) { return 1.0 - smoothstep(w * 0.5, w * 1.5, abs(fract(x + 0.5) - 0.5)); }
vec3 blueprint(vec3 pic) {
  if (uBp.x <= 0.0 || uBp.y <= 0.0) return pic;
  ivec2 q = ivec2(gl_FragCoord.xy), dx = ivec2(1, 0), dy = ivec2(0, 1);
  float z = viewZ(q);
  vec3 p = bpAt(q), r = bpAt(q + dx), l = bpAt(q - dx), u = bpAt(q + dy), d = bpAt(q - dy);
  vec3 wp = uBpCam * p + uBpEye;
  float far = distance(wp.xz, uBpEye.xz), open = 1.0 - smoothstep(uBp.x - 0.6, uBp.x, far);
  float ring = exp(-abs(far - uBp.x) * 5.0) * step(far, uBp.x + 1.0) * step(z, 3000.0);
  // The surface at the point: the flatter of the two sides, so an edge does not bend it.
  vec3 ex = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, ey = abs(u.z - p.z) < abs(p.z - d.z) ? u - p : p - d;
  vec3 n = normalize(cross(ex, ey));
  float px = max(length(ex.xy), 1e-5);
  float bend = max(max(abs(dot(n, r - p)), abs(dot(n, l - p))), max(abs(dot(n, u - p)), abs(dot(n, d - p)))) / px;
  float zoom = z * uBpTan.y / 0.67;      // a long lens brings the far near
  float edge = smoothstep(0.22, 0.7, bend) * (1.0 - smoothstep(60.0, 220.0, zoom / uBpFar));
  // Paint and words: where the picture's own colour steps and the light does not.
  vec3 c0 = texelFetch(uScene, q, 0).rgb, c1 = texelFetch(uScene, q + dx, 0).rgb, c2 = texelFetch(uScene, q + dy, 0).rgb;
  vec3 k = vec3(0.3, 0.55, 0.15);
  float a0 = log2(dot(c0, k) + 0.004), step2 = max(abs(log2(dot(c1, k) + 0.004) - a0), abs(log2(dot(c2, k) + 0.004) - a0));
  float paint = smoothstep(0.35, 1.0, step2) * (1.0 - smoothstep(14.0, 46.0, zoom / uBpFar));
  vec3 wn = uBpCam * n;
  float grid = 0.0;
  if (abs(wn.y) > 0.9 && abs(wp.y - uBp.w) < 0.06) {
    vec2 g = wp.xz / uBp.z, w = fwidth(g), h = wp.xz, v = fwidth(h);
    grid = max(bpLine(g.x, w.x), bpLine(g.y, w.y)) * 0.5 + max(bpLine(h.x, v.x), bpLine(h.y, v.y)) * 0.13 * (1.0 - smoothstep(6.0, 22.0, z));
  }
  float face = 0.5 + 0.5 * abs(n.z);
  vec3 paper = mix(vec3(0.010, 0.050, 0.098), vec3(0.020, 0.090, 0.165), face * (0.75 + 0.25 * abs(wn.y)));
  if (z > 3000.0) { paper = vec3(0.006, 0.030, 0.062); open = smoothstep(50.0, 88.0, uBp.x); edge = 0.0; paint = 0.0; }
  vec3 ink = vec3(0.62, 0.84, 1.0);
  vec3 sheet = paper + ink * (edge * 0.62 + paint * 0.30 * (1.0 - edge) + grid * 0.30);
  // A trace of the light stays, so the depth of the room is felt.
  sheet += vec3(0.10, 0.18, 0.26) * clamp(dot(pic, k), 0.0, 1.0) * 0.32;
  return mix(pic, sheet, open * uBp.y) + ink * ring * 0.5 * uBp.y;
}
`;

/** Before the first frame: the last pass of the air also knows how to draw. */
export function patchLast(air) {
  const m = air.materials.last, U = {uBp: {value: new THREE.Vector4(0, 0, 6, 0)}, uBpTan: air.uniforms.uTan, uBpCam: air.uniforms.uCam, uBpEye: {value: new THREE.Vector3()}, uBpFar: {value: 1}};
  const end = 'float dz = fract(', main = 'void main() {';
  if (!m.fragmentShader.includes(end) || !m.fragmentShader.includes(main)) throw new Error('sheet: air.mjs changed its last pass');
  Object.assign(m.uniforms, U);
  m.fragmentShader = m.fragmentShader.replace(main, `${PAPER}\n${main}`).replace(end, `c = blueprint(c);\n  ${end}`);
  m.needsUpdate = true;
  return U;
}

// ---------- lines in space ----------

const VS = /* glsl */`
attribute vec3 aA, aB; attribute vec4 aK;   // the side, the end, width (m, or px when negative), how far along the way, m
attribute vec4 aC;                          // colour, what it is: 0 line, 1 way, 2 hidden dashes
uniform vec2 uPx; uniform vec3 uEye; uniform float uNear;
varying vec4 vC; varying vec3 vL; varying float vZ, vW, vFar; varying vec2 vS;
void main() {
  vec4 a = viewMatrix * vec4(aA - uEye, 1.0), b = viewMatrix * vec4(aB - uEye, 1.0);
  float La = length(b.xyz - a.xyz), cut = 0.0, top = 1.0;
  // A line that comes from behind the eyes begins at them.
  if (a.z > -uNear && b.z > -uNear) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (a.z > -uNear) { cut = (a.z + uNear) / (a.z - b.z); a = mix(a, b, cut); }
  else if (b.z > -uNear) { top = (-uNear - a.z) / (b.z - a.z); b = mix(a, b, top); }
  vec4 pa = projectionMatrix * a, pb = projectionMatrix * b, p = aK.y < 0.5 ? pa : pb;
  vec2 sa = pa.xy / pa.w * uPx, sb = pb.xy / pb.w * uPx, d = sb - sa;
  float l = max(length(d), 1e-4); d /= l;
  float z = aK.y < 0.5 ? -a.z : -b.z, w = aK.z < 0.0 ? -aK.z : clamp(aK.z * projectionMatrix[1][1] * uPx.y / z, 3.2, 30.0), W = w * 0.5 + 1.0;
  vec2 s = vec2(-d.y, d.x) * aK.x * W + d * (aK.y < 0.5 ? -1.0 : 1.0) * 0.5;
  gl_Position = vec4(p.xy + s / uPx * p.w, 0.0, p.w);
  float f = aK.y < 0.5 ? cut : top;
  vec3 at = mix(aA, aB, f);
  vC = aC; vZ = z; vW = w; vS = vec2(aK.x * W, 0.0); vL = vec3(aK.w + La * f, La, 0.0); vFar = distance(at.xz, uEye.xz);
}`;
const HIDE = /* glsl */`
uniform highp sampler2D uDepth; uniform float uLogK, uOpen, uAlpha, uAll;
float viewZ(ivec2 q) { float d = texelFetch(uDepth, q, 0).r; if (uLogK > 0.0) return d >= 0.999999 ? 1e9 : exp2(d * uLogK) - 1.0; return d <= 1e-10 ? 1e9 : 0.05 / d; }
/** 1 in sight, less behind something. */
float inSight(float z) { return uAll > 0.5 ? 1.0 : smoothstep(-0.03 - z * 0.004, 0.0, viewZ(ivec2(gl_FragCoord.xy)) - z + 0.02); }
`;
const FS = /* glsl */`
precision highp float;
${HIDE}
uniform float uTime;
varying vec4 vC; varying vec3 vL; varying float vZ, vW, vFar; varying vec2 vS;
void main() {
  float e = clamp(vW * 0.5 + 0.5 - abs(vS.x), 0.0, 1.0), see = inSight(vZ), k = vC.a;
  float a = e * mix(0.13, 0.95, see);
  if (k > 0.5 && k < 1.5) {
    // A way: chevrons run along it the way the load goes.
    float s = vL.x / 0.42 - uTime * 1.6 + abs(vS.x) / max(vW, 1.0) * 1.1;
    a *= mix(0.30, 1.0, smoothstep(0.42, 0.5, abs(fract(s) - 0.5) + 0.12));
  } else if (k > 1.5) a *= step(0.4, fract(vL.x / 0.24));
  a *= (1.0 - smoothstep(uOpen - 0.8, uOpen, vFar)) * uAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vC.rgb, a);
}`;
const FILL_VS = /* glsl */`
attribute vec4 aC; uniform vec3 uEye; varying vec4 vC; varying vec3 vP; varying float vZ, vFar;
void main() { vec4 v = viewMatrix * vec4(position - uEye, 1.0); vC = aC; vP = position; vZ = -v.z; vFar = distance(position.xz, uEye.xz); gl_Position = projectionMatrix * v; }`;
const FILL_FS = /* glsl */`
precision highp float;
${HIDE}
varying vec4 vC; varying vec3 vP; varying float vZ, vFar;
void main() {
  float s = (vP.x + vP.y + vP.z) / 0.22, w = fwidth(s), h = 1.0 - smoothstep(0.03 - w, 0.03 + w, abs(fract(s) - 0.5));
  float a = vC.a * mix(0.35, 1.0, inSight(vZ)) * (0.35 + 1.5 * h * (1.0 - smoothstep(0.2, 0.6, w))) * (1.0 - smoothstep(uOpen - 0.8, uOpen, vFar)) * uAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vC.rgb, a);
}`;
const TEXT_VS = /* glsl */`
attribute vec3 aA, aB; attribute vec4 aK, aT; attribute vec3 aC;   // corner, size px; the place in the sheet; colour
uniform vec2 uPx; uniform vec3 uEye; uniform float uFar, uAll; varying vec2 vT; varying vec3 vC; varying float vZ, vFar, vShow;
void main() {
  vec3 m = mix(aA, aB, 0.5) - uEye;
  vec4 v = viewMatrix * vec4(m, 1.0), p = projectionMatrix * v;
  // Too short on the screen to carry its number: it is not written.
  vec4 a = projectionMatrix * viewMatrix * vec4(aA - uEye, 1.0), b = projectionMatrix * viewMatrix * vec4(aB - uEye, 1.0);
  float L = a.w > 0.05 && b.w > 0.05 ? length((a.xy / a.w - b.xy / b.w) * uPx) : 1e3;
  vShow = aK.w > 0.0 ? smoothstep(aK.z * 0.55, aK.z * 0.85, L) : 1.0 - smoothstep(uFar * 0.6, uFar, -v.z);
  if (aT.w > 0.5 && uAll < 0.5) vShow = 0.0;      // the letters of the axes belong to the plan
  vT = aT.xy; vC = aC; vZ = -v.z; vFar = distance(m.xz, vec2(0.0));
  gl_Position = -v.z < 0.1 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(p.xy + (aK.xy + vec2(0.0, aT.z)) / uPx * p.w, 0.0, p.w);
}`;
const TEXT_FS = /* glsl */`
precision highp float;
${HIDE}
uniform sampler2D uMap; varying vec2 vT; varying vec3 vC; varying float vZ, vFar, vShow;
void main() {
  vec4 t = texture2D(uMap, vT);
  float a = max(t.a * 0.72, t.r) * vShow * mix(0.22, 1.0, inSight(vZ)) * (1.0 - smoothstep(uOpen - 0.8, uOpen, vFar)) * uAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.02, 0.06, 0.11), vC, t.r), a);
}`;

/** @param draw {dims, zones, flows}; `norms`: what a number stands on. */
export function createSheet(air, draw, {axes = [], norms = {}} = {}) {
  const U = {uPx: {value: new THREE.Vector2()}, uEye: {value: new THREE.Vector3()}, uNear: {value: 0.06}, uDepth: {value: air.target.depthTexture}, uLogK: air.materials.last.uniforms.uLogK, uOpen: {value: 0}, uAlpha: {value: 1}, uTime: {value: 0}, uFar: {value: 40}, uAll: {value: 0}};
  const L = [], F = [], T = [];
  const rgb = (c) => { const v = parseInt(c.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
  const line = (a, b, w, color, k = 0, s = 0) => L.push({a, b, w, c: rgb(color), k, s});
  const text = (a, b, s, color, size = 17, dim = true, up = 0, plan = 0) => T.push({a, b, s: [].concat(s), c: rgb(color), size, dim, up, plan});
  const add = (p, v, k = 1) => p.map((q, i) => q + v[i] * k), sub = (p, q) => p.map((v, i) => v - q[i]);
  for (const d of draw.dims) {
    const v = sub(d.b, d.a), len = Math.hypot(...v), u = v.map((q) => q / len), side = Math.abs(u[1]) > 0.9 ? [0.7, 0, 0.7] : [0, 1, 0], x = [u[1] * side[2] - u[2] * side[1], u[2] * side[0] - u[0] * side[2], u[0] * side[1] - u[1] * side[0]], t = Math.min(0.09, len * 0.12);
    line(d.a, d.b, -1.6, KIND.dim); for (const p of [d.a, d.b]) { line(add(p, x, -t), add(p, x, t), -1.6, KIND.dim); line(add(add(p, x, -t * 0.7), u, -t * 0.7), add(add(p, x, t * 0.7), u, t * 0.7), -2.4, KIND.dim); }
    const n = norms[d.why]; text(d.a, d.b, n?.src ? [d.text, n.src] : d.text, KIND.dim, 17, true, 14);
  }
  for (const z of draw.zones) {
    const c = KIND[z.kind] ?? KIND.station, {min: a, max: b} = z, y0 = a[1] + 0.012, y1 = b[1], flat = y1 - a[1] < 0.02, P = (x, y, q) => [x ? b[0] : a[0], y ? y1 : y0, q ? b[2] : a[2]];
    for (const y of flat ? [0] : [0, 1]) for (const [p, q] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]]) line(P(p[0], y, p[1]), P(q[0], y, q[1]), -2, c, z.kind === 'station' ? 0 : 2);
    if (!flat) for (const [x, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) line(P(x, 0, q), P(x, 1, q), -1.4, c, 2);
    const quad = (...p) => F.push({p, c: [...rgb(c), z.kind === 'station' ? 0.05 : z.kind === 'red' ? 0.05 : z.kind === 'clear' ? 0.10 : 0.06]});
    quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)); if (!flat) { quad(P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)); quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)); quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)); quad(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0)); }
    const m = [(a[0] + b[0]) / 2, flat ? y0 + 0.3 : y1 + 0.1, (a[2] + b[2]) / 2], q = z.label ?? m; text(q, q, z.name, c, z.kind === 'station' ? 20 : 17, false);
  }
  for (const f of draw.flows) {
    let s = 0; const w = f.wide ?? 0.035 + 0.018 * f.n, c = KIND[f.kind] ?? KIND.unit, y = {people: 0.035, unit: 0.05, cargo: 0.045, fluid: 0.04}[f.kind] ?? 0.03;
    const P = f.pts.map((p) => (p[1] < 0.05 ? [p[0], y, p[2]] : p));
    for (let i = 1; i < P.length; i++) { const len = Math.hypot(...sub(P[i], P[i - 1])); line(P[i - 1], P[i], w, c, 1, s); s += len; }
    if (f.metres) { let best = 1; for (let i = 1; i < P.length; i++) if (Math.hypot(...sub(P[i], P[i - 1])) > Math.hypot(...sub(P[best], P[best - 1]))) best = i; const m = f.tag ?? P[best].map((v, i) => (v + P[best - 1][i]) / 2 + (i === 1 ? 0.25 : 0)); text(m, m, [f.wide ? `${f.n} в сутки · ${f.metres} м` : `${f.n} × ${f.metres} м`, f.name], c, 16, false, f.lift ?? 0); }
  }
  for (const {a, b, s} of axes) { line(a, b, -1.1, KIND.axis, 2); for (const p of [a, b]) text(p, p, s, KIND.axis, 24, false, 0, 1); }

  const mat = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...U, ...extra}, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false});
  const scene = new THREE.Scene(), geo = (attrs, n, idx) => { const g = new THREE.BufferGeometry(); for (const [k, [v, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), s)); g.setIndex(idx); return g; };
  const quads = (n) => Array.from({length: n}, (_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)).flat();
  const mesh = (g, m, order) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; scene.add(q); return q; };
  { const A = {aA: [[], 3], aB: [[], 3], aK: [[], 4], aC: [[], 4]}; for (const q of L) for (const [s, e] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { A.aA[0].push(...q.a); A.aB[0].push(...q.b); A.aK[0].push(s, e, q.w, q.s); A.aC[0].push(...q.c, q.k); } A.position = [new Array(L.length * 12).fill(0), 3]; mesh(geo(A, L.length, quads(L.length)), mat(VS, FS), 2); }
  { const A = {position: [[], 3], aC: [[], 4]}; for (const q of F) for (const p of q.p) { A.position[0].push(...p); A.aC[0].push(...q.c); } mesh(geo(A, F.length, quads(F.length)), mat(FILL_VS, FILL_FS), 1); }
  // The words: one sheet, white in red, a dark plate in alpha.
  const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  let x = 2, y = 2, row = 0;
  const A = {aA: [[], 3], aB: [[], 3], aK: [[], 4], aT: [[], 4], aC: [[], 3]}, seen = new Map();
  for (const t of T) {
    const key = t.s.join('|') + t.size; let r = seen.get(key);
    if (!r) {
      const k = 2, font = (i) => `${i ? 400 : 600} ${(i ? 0.68 : 1) * t.size * k}px ${FACE}`; let w = 0; t.s.forEach((q, i) => { g.font = font(i); w = Math.max(w, g.measureText(q).width); });
      const W = Math.ceil(w + t.size * k * 0.7), H = Math.ceil(t.size * k * (1.35 + 0.85 * (t.s.length - 1)));
      if (x + W + 2 > S) { x = 2; y += row + 2; row = 0; }
      g.fillStyle = '#000'; g.beginPath(); g.roundRect(x, y, W, H, 6); g.fill(); g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle';
      t.s.forEach((q, i) => { g.font = font(i); g.fillText(q, x + W / 2, y + t.size * k * (i ? 1.62 : 0.7)); });
      r = {x, y, W, H, k}; seen.set(key, r); x += W + 2; row = Math.max(row, H);
    }
    const w = r.W / r.k, h = r.H / r.k;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { A.aA[0].push(...t.a); A.aB[0].push(...t.b); A.aK[0].push((i - 0.5) * w, (j - 0.5) * h, w, t.dim ? 1 : 0); A.aT[0].push((r.x + i * r.W) / S, (r.y + (1 - j) * r.H) / S, t.up, t.plan); A.aC[0].push(...t.c); }
  }
  A.position = [new Array(T.length * 12).fill(0), 3];
  const map = spend(new THREE.CanvasTexture(cv)); map.flipY = false; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.premultiplyAlpha = false;
  mesh(geo(A, T.length, quads(T.length)), mat(TEXT_VS, TEXT_FS, {uMap: {value: map}}), 3);

  const size = new THREE.Vector2();
  return {
    scene, lines: L.length, words: T.length,
    dispose() { scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); map.dispose(); },
    /** After the picture is on the screen. */
    render(renderer, camera, eye, open, alpha, time, far = 40) {
      if (open <= 0 || alpha <= 0) return;
      renderer.getDrawingBufferSize(size);
      U.uPx.value.set(size.x / 2, size.y / 2); U.uEye.value.set(...eye); U.uOpen.value = open; U.uAlpha.value = alpha; U.uTime.value = time % 1000; U.uFar.value = far; U.uAll.value = far > 1000 ? 1 : 0; U.uDepth.value = air.target.depthTexture;
      const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(scene, camera); renderer.autoClear = auto;
    },
  };
}
