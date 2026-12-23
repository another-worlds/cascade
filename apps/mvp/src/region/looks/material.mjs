// The one material of the places made by build.mjs: what a surface is made of
// comes with the vertex (colour, pattern, roughness, metal, glow), its light
// is baked (tools/bake-looks.mjs), its grain is drawn here from the place's
// metres, sharp near and calm far away. The page's sun and its shadows are
// added where a vertex says so. The grains are the showcase's (kit.mjs).
import * as THREE from 'three';
import {cached, placeUniforms} from '../../places.mjs';
import {bakedLight} from '../../kit.mjs';
import {PATTERN, GLOW_MAX} from './build.mjs';
import {DARK, DARK_HEAD} from '../daily/dark.mjs';

/** Smooth noise in four channels, 256 texels that tile (the same picture as kit.mjs makes; the key is its own, whoever comes first makes it). */
export function noiseTexture() {
  return cached('tex:kit-noise', () => {
    const N = 256, px = new Uint8Array(N * N * 4);
    let s = 9973;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let ch = 0; ch < 4; ch++) {
      const acc = new Float32Array(N * N);
      for (const [cells, w] of [[[8, 0.5], [16, 0.3], [32, 0.2]], [[32, 0.5], [64, 0.35], [128, 0.15]], [[64, 0.5], [128, 0.5]], [[256, 1]]][ch]) {
        const g = new Float32Array(cells * cells).map(rnd), st = N / cells;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const fx = x / st, fy = y / st, i = Math.floor(fx), j = Math.floor(fy);
          let u = fx - i, v = fy - j;
          u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
          const q = (a, b) => g[(b % cells) * cells + (a % cells)];
          acc[y * N + x] += w * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v);
        }
      }
      for (let i = 0; i < N * N; i++) px[i * 4 + ch] = Math.round(acc[i] * 255);
    }
    const t = new THREE.DataTexture(px, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  });
}

const is = (...l) => l.map((n) => `mk == ${PATTERN[n]}`).join(' || ');
/** The most doors of one place. */
export const DOORS = 24;

const VERT = /* glsl */`
attribute vec4 aCol; attribute vec4 aPar; attribute vec3 aLit; attribute vec4 aMv; attribute vec2 aUv;
uniform float uDoor[${DOORS}];
varying vec3 vKp; varying vec3 vKc; varying vec3 vKl; varying vec3 vKr; varying vec2 vKuv; flat varying float vKm; flat varying float vKsun;`;

const FRAG = /* glsl */`
varying vec3 vKp; varying vec3 vKc; varying vec3 vKl; varying vec3 vKr; varying vec2 vKuv; flat varying float vKm; flat varying float vKsun;
uniform sampler2D uKitNoise; uniform sampler2D uAtlas; uniform vec4 uHaze; uniform vec3 uKitEye; uniform float uTime;
vec3 kitBump(vec3 n, float h, float k) {
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - k * g);
}
vec2 lkH(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/** Stones packed in a plane: how far to the nearest and to the edge between two, a number of the stone. */
vec3 lkStones(vec2 p) {
  vec2 c = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), o = lkH(c + g) * 0.78 + 0.11, r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = fract(o.x * 7.3 + o.y * 3.1); } else if (d < b) b = d; }
  return vec3(sqrt(a), sqrt(b) - sqrt(a), id);
}
/** The share of a pixel (f wide) covered by a line w wide that lies d away. */
float lkL(float d, float w, float f) { return clamp((w + f) * 0.5 - d, 0.0, min(w, f)) / f; }
float lkP(float x, float P) { return abs(fract(x / P + 0.5) - 0.5) * P; }
vec3 kitRoom(vec3 p, vec3 d, vec3 n) {
  vec3 U = abs(n.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec2 q = vec2(dot(p, U), p.y) / vec2(2.3, 2.7), cell = floor(q), f = fract(q);
  vec3 r = vec3(dot(d, U) / 2.3, d.y / 2.7, max(-dot(d, n), 0.02) / 2.6);
  vec3 t = vec3(((r.x > 0.0 ? 1.0 : 0.0) - f.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x), ((r.y > 0.0 ? 1.0 : 0.0) - f.y) / (abs(r.y) < 1e-4 ? 1e-4 : r.y), 1.0 / r.z);
  float k = min(t.x, min(t.y, t.z)); vec3 h = vec3(f, 0.0) + r * k;
  vec4 id = texture2D(uKitNoise, (cell + 0.5) / 256.0 * 7.0); float shade;
  vec3 tint = mix(vec3(1.0, 0.70, 0.40), vec3(0.72, 0.86, 1.0), step(0.62, id.w));
  if (k == t.z) { vec2 s = vec2(h.x * 9.0, h.y * 5.0), c = floor(s); float th = texture2D(uKitNoise, (c + cell * 11.0 + 0.5) / 256.0).w; shade = h.y < 0.72 ? (fract(s.y) < 0.62 * th + 0.2 && fract(s.x) > 0.12 ? 0.22 + 0.4 * th : 0.5) : 0.72; shade *= mix(0.55, 1.0, h.y); }
  else if (k == t.y) shade = r.y > 0.0 ? (abs(h.x - 0.5) < 0.16 && h.z > 0.2 && h.z < 0.8 ? 2.6 : 0.6) : 0.28;
  else shade = 0.5 * mix(0.5, 1.0, h.y);
  return tint * shade * mix(1.0, 0.55, h.z);
}`;

const COLOR = /* glsl */`
  int mk = int(vKm + 0.5);
  vec3 kn = abs(normalize(cross(dFdx(vKp), dFdy(vKp))));
  vec2 kq = kn.y > 0.6 ? vKp.xz : kn.x > kn.z ? vKp.zy : vKp.xy;
  vec2 kf = fwidth(kq);
  float kfw = max(length(kf), 1e-5), kNear = 1.0 - smoothstep(0.004, 0.02, kfw);
  vec4 kn1 = texture2D(uKitNoise, kq * 0.31), kn2 = texture2D(uKitNoise, kq * 1.9 + 0.37);
  float kRough = vKr.x, kMetal = vKr.y, kBump = 0.0, kBumpK = 0.0, kOcc = 1.0;
  float kRoom = roomLight(-vViewPosition); // the room's light is off (daily/dark.mjs)
  vec3 kc = vKc, kGlow = vec3(vKr.z * (${is('label')} ? 1.0 : kRoom * kRoom));
  if (${is('label')}) {
    vec4 t = texture2D(uAtlas, vKuv);
    if (t.a < 0.35) discard;
    kc *= t.rgb;
  } else if (${is('grate')}) {
    vec2 g = vec2(kq.x / 0.034, kq.y / 0.11), w = fwidth(g), f = abs(fract(g) - 0.5);
    float bar = max(smoothstep(0.27 - w.x, 0.27 + w.x, f.x), smoothstep(0.42 - w.y, 0.42 + w.y, f.y)), far = smoothstep(0.35, 1.1, max(w.x, w.y));
    if (mix(bar, 1.0, far) < 0.5) discard;
    kc *= mix(1.0, 0.5, far);
  } else if (${is('plate')}) {
    vec2 g = kq / 0.052, c = floor(g), f = fract(g) - 0.5; float odd = mod(c.x + c.y, 2.0);
    vec2 r = odd > 0.5 ? vec2(f.x + f.y, f.x - f.y) : vec2(f.x - f.y, f.x + f.y);
    float b = 1.0 - smoothstep(0.5, 1.0, length(r * vec2(0.95, 3.4)) / 0.62), nr = 1.0 - smoothstep(0.004, 0.014, kfw);
    kBump = b * nr; kBumpK = 0.0022;
    kc *= 0.95 + 0.08 * kn1.x + 0.10 * b * nr; kRough += 0.12 * (kn1.y - 0.5) - 0.07 * b * nr;
    // Sheets of 1.2 m with a seam between them.
    float s = max(lkL(lkP(kq.x, 1.2), 0.006, kf.x), lkL(lkP(kq.y, 1.2), 0.006, kf.y)); kc *= 1.0 - 0.6 * s * kNear;
  } else if (${is('hazard')}) {
    float s = (kq.x + kq.y) / 0.17, w = fwidth(s), a = smoothstep(-w, w, abs(fract(s) - 0.5) - 0.25);
    kc = mix(vec3(0.02, 0.02, 0.022), kc, mix(a, 0.5, smoothstep(0.3, 1.0, w)));
  } else if (${is('concrete')}) {
    kc *= 0.84 + 0.2 * kn1.x + 0.14 * kn2.y; kBump = kn2.z; kBumpK = 0.0012 * kNear;
  } else if (${is('steel')}) {
    float st = texture2D(uKitNoise, vec2(kq.x * 0.5, kq.y * 9.0)).z;
    kRough += 0.20 * (st - 0.5) * kNear + 0.10 * (kn1.y - 0.5); kc *= 0.93 + 0.14 * kn1.x;
  } else if (${is('wood')}) {
    // Veneer boards 0.14 m wide, the grain along them.
    vec2 q = kn.y > 0.6 ? kq.yx : kq.yx; float bd = floor(q.y / 0.14), sh = texture2D(uKitNoise, vec2(bd * 0.137, 0.31)).w;
    float band = texture2D(uKitNoise, vec2(q.x * 0.11 + bd * 0.37, q.y * 1.3)).y, st = texture2D(uKitNoise, vec2(q.x * 0.7 + bd * 0.21, q.y * 14.0)).z;
    kc *= (0.70 + 0.40 * band + 0.26 * (st - 0.5) * kNear) * (0.86 + 0.28 * sh); kRough += 0.14 * (st - 0.5) * kNear;
    float g = lkL(lkP(q.y, 0.14), 0.003, fwidth(q.y)); kc *= 1.0 - 0.55 * g * (1.0 - smoothstep(0.01, 0.04, kfw));
  } else if (${is('cloth')}) {
    kc *= 0.8 + 0.4 * texture2D(uKitNoise, kq * 7.0).w; kBump = kn2.w; kBumpK = 0.001 * kNear;
  } else if (${is('knit')}) {
    vec2 g = kq / vec2(0.013, 0.010); float o = abs(fract(g.x) - 0.5), v = fract(g.y + o * 0.9), nr = 1.0 - smoothstep(0.002, 0.006, kfw);
    kc *= mix(0.9, 0.62 + 0.5 * smoothstep(0.0, 0.35, v) * smoothstep(1.0, 0.75, v), nr); kBump = v; kBumpK = 0.0012 * nr;
  } else if (${is('leaf')}) {
    kc *= 0.6 + 0.9 * kn1.y;
  } else if (${is('gabion')}) {
    // Stones in a cage of wire.
    float nr = 1.0 - smoothstep(0.03, 0.11, kfw); vec3 s = lkStones(kq / 0.21 + 3.0 * vec2(kn.x, kn.y)); float gap = smoothstep(0.02, 0.22, s.y);
    kc *= mix(0.92, (0.62 + 0.75 * s.z) * mix(0.16, 1.0, gap) * (0.82 + 0.36 * kn2.x), nr); kBump = smoothstep(0.0, 0.5, s.y) + 0.25 * kn2.y; kBumpK = 0.03 * nr; kOcc = mix(1.0, mix(0.35, 1.0, gap), nr);
    vec2 d = vec2(kq.x + kq.y, kq.x - kq.y) * 0.7071; float wr = max(lkL(lkP(d.x, 0.075), 0.0045, fwidth(d.x)), lkL(lkP(d.y, 0.075), 0.0045, fwidth(d.y))) * (1.0 - smoothstep(0.006, 0.022, kfw));
    kc = mix(kc, vec3(0.30, 0.31, 0.32), wr * 0.8); kRough = mix(kRough, 0.45, wr);
  } else if (${is('rock')}) {
    // Blocks of two or three metres with thin cracks between them, open here and closed there, each a shade of its own; faint beds across.
    float fr = 1.0 - smoothstep(0.05, 0.22, kfw); vec2 w = vec2(texture2D(uKitNoise, kq * 0.021 + 0.13).x, texture2D(uKitNoise, kq * 0.021 + 0.61).x) * 1.5 + vec2(0.1, -0.1) * kn1.x;
    vec3 s = lkStones(vec2(0.94 * kq.x - 0.34 * kq.y, 0.34 * kq.x + 0.94 * kq.y) * vec2(0.30, 0.52) + w);
    float th = 0.35 + 0.65 * smoothstep(0.35, 0.62, kn1.x), cr = (1.0 - smoothstep(0.004, 0.035, s.y)) * fr * th;
    kc *= (0.70 + 0.34 * kn1.x + 0.30 * kn2.x) * mix(1.0, 0.90 + 0.20 * s.z, fr) * (1.0 - 0.42 * cr);
    if (kn.y < 0.75) kc *= 1.0 + 0.06 * sin(kq.y * 5.1 + w.x * 6.0) * fr;
    kOcc = 1.0 - 0.35 * cr; kBump = texture2D(uKitNoise, kq * 0.6).x * 3.0 + kn2.y + 2.2 * smoothstep(0.0, 0.07, s.y) * fr * th; kBumpK = 0.02 * (1.0 - smoothstep(0.02, 0.12, kfw));
  } else if (${is('quilt')}) {
    // Coated cloth under pressure: welded seams, small creases across them.
    kc *= 0.93 + 0.12 * kn1.x;
    float cr = texture2D(uKitNoise, vec2(kq.x * 0.9, kq.y * 3.1)).y; kBump = cr + 0.4 * texture2D(uKitNoise, kq * 5.0).z; kBumpK = 0.006 * (1.0 - smoothstep(0.008, 0.04, kfw));
  } else if (${is('soil')}) {
    kc *= 0.76 + 0.3 * kn1.x + 0.22 * kn2.x; kBump = kn2.y + 0.6 * texture2D(uKitNoise, kq * 5.3).z; kBumpK = 0.006 * kNear;
  } else if (${is('ribs')}) {
    float P = 0.19, a = kq.x / P * 6.2831853, k = 1.0 - smoothstep(0.18, 0.5, kf.x / P), t = clamp(sin(a) * 1.6, -1.0, 1.0);
    kBump = t * k; kBumpK = 0.016 * k; kc *= 1.0 - (0.10 - 0.10 * t) * k; kc *= 0.94 + 0.1 * kn1.x;
  } else if (${is('solar')}) {
    vec2 l = vec2(lkP(kq.x, 0.16), lkP(kq.y, 0.16)); float s = max(lkL(l.x, 0.005, kf.x), lkL(l.y, 0.005, kf.y));
    kc = mix(kc * (0.8 + 0.5 * texture2D(uKitNoise, floor(kq / 0.16) * 0.0371).w), vec3(0.25, 0.27, 0.3), s * 0.8 * (1.0 - smoothstep(0.05, 0.2, kfw)));
  } else if (${is('seams')}) {
    // Panels 1.2 × 2.4 m, each a shade of its own, a groove round them, four screws.
    vec2 P = kn.y > 0.6 ? vec2(2.4, 1.2) : vec2(1.2, 2.4), l = vec2(lkP(kq.x, P.x), lkP(kq.y, P.y)), id = floor(kq / P + 0.5 * 0.0); float nr = 1.0 - smoothstep(0.02, 0.09, kfw);
    float s = max(lkL(l.x, 0.012, kf.x), lkL(l.y, 0.012, kf.y));
    kc *= (0.95 + 0.1 * texture2D(uKitNoise, id * 0.0831 + 0.2).w) * (1.0 - 0.6 * s * (1.0 - smoothstep(0.03, 0.2, kfw))); kc *= 0.97 + 0.06 * kn1.x;
    kBump = smoothstep(0.0, 0.03, min(l.x, l.y)); kBumpK = 0.006 * nr;
    vec2 b = abs(l - 0.07); float sc = (1.0 - smoothstep(0.009, 0.012, length(b))) * (1.0 - smoothstep(0.003, 0.012, kfw)); kc *= 1.0 - 0.5 * sc;
    kRough += 0.08 * (kn1.y - 0.5);
  } else if (${is('sacks')}) {
    kc *= 0.85 + 0.3 * kn1.x;
  } else {
    kc *= 0.97 + 0.06 * kn1.x; kRough += 0.08 * (kn1.y - 0.5);
    kBump = texture2D(uKitNoise, kq * 6.0).z; kBumpK = 0.00035 * kNear;
  }
  diffuseColor.rgb = kc;`;

/** uniforms: {atlas, haze: Vector4, eye: Vector3, doors: number[]} */
export function lookMaterial(id, u, {glass = false} = {}) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 1});
  m.name = `look:${id}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {uKitNoise: {value: noiseTexture()}, uAtlas: {value: u.atlas}, uHaze: {value: u.haze}, uKitEye: {value: u.eye}, uDoor: {value: u.doors}, uTime: placeUniforms.uTime}, DARK);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed += aMv.xyz * uDoor[int(aMv.w + 0.5)];
  vKp = transformed; vKc = aCol.rgb * aCol.rgb; vKm = floor(aCol.a * 255.0 + 0.5); vKr = vec3(aPar.xy, aPar.z * ${GLOW_MAX.toFixed(1)}); vKsun = aPar.w; vKl = aLit * aLit * ${u.range.toFixed(1)}; vKuv = aUv;`);
    sh.fragmentShader = bakedLight(sh.fragmentShader, 'vKsun', '    vec3 lm = vKl * kOcc * kRoom;')
      .replace('#include <common>', `#include <common>\n${DARK_HEAD}\n${FRAG}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${COLOR}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kRough, 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (kBumpK > 0.0) normal = kitBump(normal, kBump, kBumpK);')
      // The page mirrors one studio with a big lamp for everything: only metal may show it, the rest keeps a sheen as bright as its own light, or a white pool lies on every floor and ceiling.
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  { vec3 s = reflectedLight.indirectSpecular, q = normalize(cross(dFdx(vKp), dFdy(vKp))); if (dot(q, uKitEye - vKp) < 0.0) q = -q;
    // A ceiling mirrors the floor and not the lamps.
    float down = smoothstep(0.5, 0.95, -q.y), top = (0.03 + 0.28 * dot(vKl * kRoom, vec3(0.3, 0.55, 0.15))) * (1.0 - 0.88 * down), m = max(s.r, max(s.g, s.b)); reflectedLight.indirectSpecular = s * mix(top / (top + m), 1.0 - 0.8 * down, metalnessFactor); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (${is('room')}) { vec3 q = normalize(cross(dFdx(vKp), dFdy(vKp))); if (dot(q, uKitEye - vKp) < 0.0) q = -q; totalEmissiveRadiance += kitRoom(vKp, normalize(vKp - uKitEye), q); }
  else totalEmissiveRadiance += diffuseColor.rgb * kGlow;`)
      .replace('#include <opaque_fragment>', `{ float a = (1.0 - exp(-length(vViewPosition) * uHaze.w)) * (1.0 - vKsun); outgoingLight = mix(outgoingLight, uHaze.rgb, a); }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'look';
  void glass;
  return m;
}

/** Light and wheel marks on the open ground: adds the lamps' light, darkens what is trodden. One mesh, nothing written to the depth. */
export function groundMaterial(u) {
  return new THREE.ShaderMaterial({
    name: 'look:ground', transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    uniforms: {uKitNoise: {value: noiseTexture()}},
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aCol; attribute vec3 aLit; attribute vec2 aUv;
varying vec3 vP; varying vec3 vL; varying vec2 vUv2; varying float vD; flat varying float vK;
void main() {
  vP = position; vL = aLit * aLit * ${u.range.toFixed(1)}; vUv2 = aUv; vK = floor(aCol.a * 255.0 + 0.5);
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uKitNoise; varying vec3 vP; varying vec3 vL; varying vec2 vUv2; varying float vD; flat varying float vK;
void main() {
  #include <logdepthbuf_fragment>
  vec4 a = texture2D(uKitNoise, vP.xz * 0.11), b = texture2D(uKitNoise, vP.xz * 0.83 + 0.4), c = texture2D(uKitNoise, vP.xz * 4.1);
  float near = 1.0 - smoothstep(10.0, 40.0, vD);
  if (vK < 0.5) {
    // The lamps' light on the regolith.
    float g = 0.78 + 0.26 * a.x + 0.24 * (b.y - 0.5) + 0.34 * (c.z - 0.5) * near;
    gl_FragColor = vec4(vL * vec3(0.150, 0.144, 0.134) * g, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // The page is written tone by tone: the lamps' light covers as much of the ground's own as it is bright.
    gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
  } else if (vK < 1.5) {
    // Two ruts with the print of the tyres.
    float u = abs(vUv2.x), r = abs(u - 0.62), k = 1.0 - smoothstep(0.17, 0.27, r + 0.05 * (b.x - 0.5));
    float tr = step(0.42, fract(vUv2.y * 3.6 + abs(r) * 2.2 * sign(u - 0.62))), e = 1.0 - smoothstep(0.86, 1.0, vUv2.x * vUv2.x);
    float d = k * (0.42 + 0.22 * tr * near) + 0.10 * e * (0.4 + a.x);
    gl_FragColor = vec4(0.0, 0.0, 0.0, d * (0.62 + 0.5 * a.y) * vL.x);
  } else {
    // Trodden by boots: a darker, uneven spot (aUv: from the middle, −1…1).
    float d = length(vUv2) + 0.35 * (a.x - 0.5) + 0.18 * (b.x - 0.5), k = 1.0 - smoothstep(0.45, 1.0, d);
    float st = smoothstep(0.52, 0.72, c.x * 0.6 + b.y * 0.6) * near;
    gl_FragColor = vec4(0.0, 0.0, 0.0, k * (0.26 + 0.2 * st) * vL.x);
  }
}`,
  });
}
