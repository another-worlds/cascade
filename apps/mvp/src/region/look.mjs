// The look of the district's places: one material for everything that stands
// still, a builder of meshes that bakes the lamps' light into their corners,
// an atlas for words. A place of 300 solids is drawn in a few calls.
//
//   const K = new Kit(id, {accent, shell, …});         // one per place
//   K.set({c: 0xd9dee3, r: 0.5, m: 0.1, p: PAT.panel, q: 0});   // the paint from here on
//   K.in(lightOfARoom) / K.out();                      // whose lamps light it, which mesh it joins
//   K.box(min, max, {bevel}); K.cyl(a, b, r0, r1, seg); K.tube(points, r); K.quad(…); K.grid(…);
//   K.word('ДОК 1', {pos, facing, h, color, glow});    // letters, one atlas a place
//   K.build(group)                                     // the meshes
//
// Colours are sRGB hex. `g` in the paint makes it shine by itself (1: as
// bright as white in the sun). Patterns are drawn by the shader from metres on
// the face (aUv), sharp near and calm far away: seams, ribs, tiles, stripes.
import * as THREE from 'three';
import {placeUniforms, FONT, cached} from '../places.mjs';
import {slimGeometry, slimTexture} from './slim.mjs';
import {DARK, DARK_HEAD} from './daily/dark.mjs';

// ---------- numbers ----------
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const hash = (x, y = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
export function rng(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const linCache = new Map();
/** sRGB hex → linear [r, g, b]. */
export function lin(hex) {
  let c = linCache.get(hex);
  if (!c) { const q = new THREE.Color(hex); c = [q.r, q.g, q.b]; linCache.set(hex, c); }
  return c;
}
/** Mix two hex colours. */
export function mix(a, b, t) {
  const f = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

// ---------- the material ----------

/** Patterns of the shader: `p` of the paint; `q` picks a size (see GLSL). */
export const PAT = {none: 0, panel: 1, rib: 2, tile: 3, hazard: 4, grate: 5, ice: 6, rock: 7, pave: 8, crate: 9, container: 10, belt: 11, hot: 12, louvre: 13, brushed: 14, mesh: 15, ribh: 16, gravel: 17, screen: 18, ore: 19, slag: 20};
/** The brightest baked light, in units of «white in the sun». */
const BMAX = 4;

const VERT_HEAD = /* glsl */`
attribute vec4 aCol; attribute vec4 aLit; attribute vec4 aMat; attribute vec2 aUv;
varying vec3 vAlb; varying vec4 vLit; varying vec4 vPm; varying vec2 vM; varying float vIn;`;
const VERT_BODY = /* glsl */`
vAlb = aCol.rgb * aCol.rgb; vLit = vec4(aLit.rgb * aLit.rgb * ${BMAX.toFixed(1)}, aLit.a);
vPm = vec4(aMat.rg, floor(aMat.b * 255.0 + 0.5), floor(aMat.a * 255.0 + 0.5)); vIn = aCol.a; vM = aUv;`;
const FRAG_HEAD = /* glsl */`
varying vec3 vAlb; varying vec4 vLit; varying vec4 vPm; varying vec2 vM; varying float vIn;
uniform float uTime; uniform vec2 uHot;
float rgH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float rgN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rgH(i), rgH(i + vec2(1, 0)), f.x), mix(rgH(i + vec2(0, 1)), rgH(i + vec2(1, 1)), f.x), f.y); }
// How much of a pixel f wide a line w wide covers whose middle is d away.
float rgC(float d, float w, float f) { return clamp((w + f) * 0.5 - d, 0.0, min(w, f)) / f; }
// The signed way to the nearest of the lines that stand P apart.
float rgL(float x, float P) { return (fract(x / P + 0.5) - 0.5) * P; }
// Broken stone: how far the edge of the piece is, the piece's own number and its tilt.
vec4 rgV(vec2 p) {
  vec2 n = floor(p), f = p - n, id = n; float a = 8.0, b = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = n + vec2(float(i), float(j)), r = g + vec2(rgH(g), rgH(g + 31.7)) - p; float d = dot(r, r);
    if (d < a) { b = a; a = d; id = g; } else if (d < b) b = d;
  }
  return vec4(sqrt(b) - sqrt(a), rgH(id + 5.3), rgH(id + 9.1) - 0.5, rgH(id + 17.9) - 0.5);
}`;
// The card needs 2 s to build all the patterns in one program, and there were ten such
// programs (measured 23.12). So stone and ice have a program of their own (the
// Kit puts them in meshes of the kind 'rock'), and glass, letters and thin
// sheets, which carry no pattern at all, get the plain paint.
const FRAG_PAINT = /* glsl */`
  diffuseColor.rgb *= vAlb;
  float rgRough = vPm.x, rgMetal = vPm.y; vec2 rgTilt = vec2(0.0); vec3 rgGlow = vLit.rgb;`;
const FRAG_OPEN = /* glsl */`
  {
    int pt = int(vPm.z + 0.5), pq = int(vPm.w + 0.5);
    vec2 f = fwidth(vM) + 1e-5; float ff = max(f.x, f.y);
    vec3 c = diffuseColor.rgb;`;
const FRAG_MADE = /* glsl */`
    if (pt == 1 || pt == 3 || pt == 8) {
      vec2 P = pt == 1 ? (pq == 0 ? vec2(3.0, 1.5) : pq == 1 ? vec2(1.2, 1.2) : pq == 2 ? vec2(6.0, 3.0) : pq == 3 ? vec2(2.4, 0.6) : pq == 4 ? vec2(1.5, 3.0) : pq == 5 ? vec2(9.0, 2.5) : pq == 6 ? vec2(0.6, 0.6) : vec2(4.0, 4.0))
        : pt == 3 ? (pq == 0 ? vec2(1.2) : pq == 1 ? vec2(0.6) : vec2(2.4, 1.2)) : (pq == 0 ? vec2(6.0) : vec2(3.0));
      float w = pt == 1 ? 0.014 : pt == 3 ? 0.008 : 0.035, e = pt == 1 ? 0.045 : pt == 3 ? 0.016 : 0.09;
      vec2 l = vec2(rgL(vM.x, P.x), rgL(vM.y, P.y));
      vec2 k = 1.0 - smoothstep(vec2(0.18), vec2(0.6), f / P);
      float s = max(rgC(abs(l.x), w, f.x) * k.x, rgC(abs(l.y), w, f.y) * k.y);
      float id = rgH(floor(vM / P) + 3.7);
      c *= 1.0 + (id - 0.5) * (pt == 8 ? 0.10 : 0.055) * min(k.x, k.y);
      c *= 1.0 - (pt == 8 ? 0.5 : 0.62) * s;
      rgTilt -= vec2(sign(l.x) * (1.0 - smoothstep(0.0, e, abs(l.x))) * k.x, sign(l.y) * (1.0 - smoothstep(0.0, e, abs(l.y))) * k.y) * (pt == 1 ? 0.42 : 0.09);
      if (pt == 1 && (pq == 1 || pq == 4 || pq == 7)) {
        // Four screws a panel.
        vec2 b = abs(abs(l) - 0.11); float bo = (1.0 - smoothstep(0.012 - ff, 0.014 + ff, length(b))) * (1.0 - smoothstep(0.006, 0.02, ff));
        c *= 1.0 - 0.45 * bo;
      }
      if (pt == 3) rgRough *= 0.92 + 0.16 * id;
      if (pt == 8) { c *= 0.94 + 0.12 * rgN(vM * 0.45); c *= 1.0 + (rgN(vM * 9.0) - 0.5) * 0.10 * (1.0 - smoothstep(0.03, 0.12, ff)); }
    } else if (pt == 2 || pt == 16 || pt == 10) {
      float P = pq == 1 ? 0.6 : pq == 2 ? 0.12 : 0.28, u = pt == 16 ? vM.y : vM.x, fu = pt == 16 ? f.y : f.x;
      float a = u / P * 6.2831853, k = 1.0 - smoothstep(0.07, 0.26, fu / P), t = clamp(sin(a) * 1.7, -1.0, 1.0);
      float edge = 1.0;
      if (pt == 10) {
        vec2 q = vec2(mod(vM.x, 6.1), mod(vM.y, 2.6));
        vec2 d = min(q, vec2(6.1, 2.6) - q);
        edge = step(0.16, d.x) * step(0.14, d.y);
        float ln = max(rgC(abs(d.x - 0.16), 0.02, f.x), rgC(abs(d.y - 0.14), 0.02, f.y));
        c *= 1.0 - 0.35 * ln * (1.0 - smoothstep(0.03, 0.15, ff)) - 0.55 * rgC(d.y, 0.05, f.y);
      }
      float dt = cos(a) * step(abs(sin(a) * 1.7), 1.0);
      if (pt == 16) rgTilt.y -= dt * 0.5 * k * edge; else rgTilt.x -= dt * 0.5 * k * edge;
      c *= 1.0 - (0.10 - 0.10 * t) * k * edge;
    } else if (pt == 4) {
      float s = (vM.x + vM.y) / (pq == 1 ? 1.0 : 0.36), w = fwidth(s) + 1e-4;
      float t = clamp((abs(fract(s) - 0.5) - 0.25) / w + 0.5, 0.0, 1.0);
      c = mix(c, vec3(0.018), mix(t, 0.5, smoothstep(0.3, 0.9, w)));
    } else if (pt == 5) {
      vec2 l = vec2(rgL(vM.x, 0.05), rgL(vM.y, 0.2)); float k = 1.0 - smoothstep(0.012, 0.035, ff);
      float bar = max(1.0 - smoothstep(0.008, 0.012, abs(l.x)), 1.0 - smoothstep(0.012, 0.018, abs(l.y)));
      c *= mix(0.62, mix(0.12, 1.15, bar), k);
    } else if (pt == 17) {
      c *= 0.86 + 0.28 * (rgN(vM * 0.6) * 0.6 + rgN(vM * 3.1) * 0.4);
    } else if (pt == 9) {
      // A crate 1.2 m: frame, corner blocks, an inset face with a paper label.
      vec2 q = mod(vM, 1.2), d = min(q, 1.2 - q); float m = min(d.x, d.y), k = 1.0 - smoothstep(0.02, 0.09, ff);
      float fr = 1.0 - smoothstep(0.085 - ff, 0.085 + ff, m);
      c *= mix(1.0, mix(0.80, 1.12, fr), k);
      c *= 1.0 - 0.6 * rgC(m, 0.03, ff) * k - 0.35 * rgC(abs(m - 0.09), 0.012, ff) * k;
      float co = step(d.x, 0.17) * step(d.y, 0.17); c = mix(c, vec3(0.10, 0.105, 0.115), co * k * 0.85);
      if (pq == 0) {
        float lb = step(0.62, q.x) * step(q.x, 0.98) * step(0.66, q.y) * step(q.y, 0.92);
        float tx = step(0.5, fract(q.y * 18.0)) * step(0.66, q.x) * step(q.x, 0.70 + 0.24 * rgH(vec2(floor(q.y * 18.0), floor(vM.x / 1.2)))) * step(0.68, q.y) * step(q.y, 0.90);
        c = mix(c, mix(vec3(0.78), vec3(0.08), tx * (1.0 - smoothstep(0.006, 0.02, ff))), lb * k);
      }
    } else if (pt == 11) {
      float s = rgL(vM.x - uTime * 0.55, 0.5); c *= 1.0 + 0.55 * rgC(abs(s), 0.03, f.x) * (1.0 - smoothstep(0.1, 0.4, f.x));
      c *= 0.9 + 0.1 * rgN(vM * 8.0);
    } else if (pt == 12) {
      // Hot metal: slow light running through it.
      float n = rgN(vM * 1.6 - vec2(uTime * (pq == 1 ? 0.8 : 0.12), uTime * 0.07)) * 0.6 + rgN(vM * 4.3 + uTime * 0.21) * 0.4;
      rgGlow *= 0.62 + 0.76 * n; c *= mix(vec3(1.0, 0.62, 0.35), vec3(1.0), smoothstep(0.35, 0.75, n));
      // A furnace that stands goes dark (trouble.mjs): 2 and 3 are the two of «Горн», the rest goes with the hotter one.
      float hk = pq == 2 ? uHot.x : pq == 3 ? uHot.y : max(uHot.x, uHot.y); rgGlow *= hk; c *= mix(vec3(0.10, 0.085, 0.08), vec3(1.0, 0.55 + 0.45 * hk, 0.4 + 0.6 * hk), smoothstep(0.0, 0.35, hk));
    } else if (pt == 13) {
      float P = pq == 1 ? 0.22 : 0.09, g = fract(vM.y / P), k = 1.0 - smoothstep(0.2, 0.55, f.y / P);
      c *= mix(0.55, mix(0.16, 1.1, smoothstep(0.2, 0.75, g)), k); rgTilt.y -= 0.35 * k;
    } else if (pt == 14) {
      c *= 1.0 + (rgN(vM * vec2(1.5, 60.0)) - 0.5) * 0.10 * (1.0 - smoothstep(0.01, 0.05, ff));
    } else if (pt == 15) {
      vec2 l = vec2(rgL(vM.x + vM.y, 0.09), rgL(vM.x - vM.y, 0.09)); float k = 1.0 - smoothstep(0.02, 0.06, ff);
      c *= mix(0.5, mix(0.2, 1.1, 1.0 - smoothstep(0.006, 0.012, min(abs(l.x), abs(l.y)))), k);
    }
    else if (pt == 18) {
      // A screen at work: rows of figures that change now and then.
      float n = float(pq), k = 1.0 - smoothstep(0.02, 0.06, ff);
      vec2 s = vM + vec2(n * 1.37, n * 0.71), q = vec2(floor(s.x / 0.045), floor(s.y / 0.034));
      float row = rgH(vec2(q.y, n)), on = step(0.38, rgH(q + floor(uTime * 0.4 + row * 9.0) * step(0.75, row))) * step(0.34, fract(s.y / 0.034)) * step(0.2, row);
      vec3 ink = mix(vec3(0.25, 0.80, 1.0), vec3(1.0, 0.55, 0.15), step(0.84, row));
      rgGlow *= mix(vec3(0.20, 0.32, 0.38), vec3(0.03, 0.07, 0.09) + ink * on, k); c = vec3(1.0);
    }`;
const FRAG_ROCK = /* glsl */`
    if (pt == 6) {
      // Old ice cut in benches: the layers of its years, broken plates, cracks and bubbles; m is the dust on it.
      vec2 wp = vM + 1.7 * vec2(rgN(vM * 0.21 + 3.0) - 0.5, rgN(vM * 0.19 + 8.0) - 0.5) + 0.36 * vec2(rgN(vM * 0.9) - 0.5, rgN(vM * 0.9 + 5.0) - 0.5);
      float y = vM.y + (rgN(vec2(vM.x * 0.09, 1.7)) - 0.5) * 2.4, dust = rgMetal, kf = 1.0 - smoothstep(0.03, 0.22, ff), kn = 1.0 - smoothstep(0.004, 0.02, ff);
      float st = rgN(vec2(vM.x * 0.03 + 4.0, y * 0.9)), year = rgN(vec2(wp.x * 0.06, y * 5.0)), big = rgN(vM * 0.16 + 11.0);
      vec4 v = rgV(wp * vec2(0.30, 0.17) + 2.0), u = rgV(wp * vec2(0.9, 0.55) + 9.0);
      float deep = smoothstep(0.15, 0.9, st * 0.4 + v.y * 0.35 + big * 0.35);
      c = mix(c * vec3(0.26, 0.56, 0.82), mix(c, vec3(0.80, 0.90, 0.95), 0.5), deep);
      c *= 1.0 - 0.16 * smoothstep(0.52, 0.80, year) * (1.0 - smoothstep(0.04, 0.2, f.y));
      float some = smoothstep(0.35, 0.75, rgN(vM * 0.4 + 21.0));
      c = mix(c, vec3(0.88, 0.94, 0.98), (0.12 + 0.5 * some) * (1.0 - smoothstep(0.0, 0.012 + 0.03 * some + ff * 0.6, v.x)));
      c *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 0.035, u.x)) * kf;
      if (kn > 0.0) {
        float cr = abs(rgN(wp * vec2(1.6, 0.7) + 31.0) - 0.5) + abs(rgN(wp * vec2(5.0, 2.6) + 4.0) - 0.5) * 0.16;
        c = mix(c, vec3(0.90, 0.96, 1.0), 0.45 * kn * (1.0 - smoothstep(0.0, 0.012, cr)));
        vec2 bc = floor(vM * 9.0), bp = fract(vM * 9.0) - 0.5 - 0.5 * (vec2(rgH(bc), rgH(bc + 7.0)) - 0.5); float br = 0.05 + 0.13 * rgH(bc + 3.0);
        c = mix(c, vec3(0.93, 0.97, 1.0), 0.55 * kn * step(0.72, rgH(bc + 13.0)) * smoothstep(0.35, 0.65, rgN(vec2(vM.x * 0.5, y * 1.6))) * (1.0 - smoothstep(br * 0.6, br, length(bp))));
      }
      rgTilt += v.zw * 0.30 + u.zw * 0.18 * kf + (vec2(rgN(vM * 2.3), rgN(vM * 2.3 + 6.0)) - 0.5) * 0.34 * kf;
      rgGlow += vec3(0.012, 0.042, 0.060) * (0.3 + deep);
      c = mix(c, vec3(0.36, 0.35, 0.34), dust); rgRough = mix(mix(0.14, 0.42, u.y), 0.9, dust); rgMetal = 0.0;
    } else if (pt == 7 || pt == 19 || pt == 20) {
      // Rock in broken plates; 19: ore of the paint's colour in it, m how much; 20: slag, m how hot.
      vec4 v = rgV(vM * 0.42 + 3.0), u = rgV(vM * 1.5 + 8.0); float kf = 1.0 - smoothstep(0.03, 0.22, ff);
      vec3 ore = c; float k = pt == 7 ? 0.0 : rgMetal;
      if (pt == 19) c = vec3(0.262, 0.245, 0.222);
      c *= 0.80 + 0.36 * (rgN(vM * 0.35) * 0.6 + rgN(vM * 1.7 + 5.0) * 0.4); c *= 0.92 + 0.16 * rgN(vec2(vM.x * 0.1, vM.y * 1.3) + 9.0); c *= 0.86 + 0.28 * v.y;
      c *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.05 + ff, v.x)) - 0.25 * (1.0 - smoothstep(0.0, 0.07, u.x)) * kf;
      rgTilt += v.zw * 0.60 + u.zw * 0.42 * kf;
      if (pt == 19) {
        float q = rgN(vM * vec2(1.1, 0.7) + 2.0) * 0.55 + rgN(vM * vec2(3.9, 2.6)) * 0.30 + u.y * 0.15, w = smoothstep(0.0, 0.05 + ff * 0.4, q - (0.95 - 0.58 * k));
        c = mix(c, ore * (0.75 + 0.5 * u.y), w); rgMetal = 0.6 * w; rgRough = mix(0.95, 0.36, w);
      } else if (pt == 20) {
        float g = (1.0 - smoothstep(0.02, 0.16, u.x)) * k * (0.75 + 0.25 * rgN(vM * 2.0 + uTime * 0.15));
        c = mix(c, vec3(1.0, 0.36, 0.07), g); rgGlow += 2.6 * g; rgMetal = 0.0;
      }
    }`;
const FRAG_SHUT = /* glsl */`
    diffuseColor.rgb = c;
  }`;
const BODY = {solid: FRAG_PAINT + FRAG_OPEN + FRAG_MADE + FRAG_SHUT, rock: FRAG_PAINT + FRAG_OPEN + FRAG_ROCK + FRAG_SHUT};
/** The room's light is off (daily/dark.mjs); a screen works on. */
const FRAG_ROOM = /* glsl */`
  float rgRoom = roomLight(-vViewPosition);
  if (int(vPm.z + 0.5) != 18) rgGlow *= rgRoom * rgRoom;`;
const FRAG_NORMAL = /* glsl */`
  if (rgTilt.x != 0.0 || rgTilt.y != 0.0) {
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vM), s1 = dFdy(vM);
    vec3 a1 = cross(q1, normal), a0 = cross(normal, q0);
    vec3 T = a1 * s0.x + a0 * s1.x, B = a1 * s0.y + a0 * s1.y; float dd = max(dot(T, T), dot(B, B));
    if (dd > 0.0) normal = normalize(normal + (T * rgTilt.x + B * rgTilt.y) * inversesqrt(dd));
  }`;

/** What stands still: vertex colours, baked light, patterns ('solid': made things, 'rock': stone and ice; the other kinds have none). `atlas`: letters from a canvas. */
export function placeMaterial(kind = 'solid', atlas = null) {
  const make = () => {
    const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 1});
    m.name = `region:${kind}`;
    if (atlas) Object.assign(m, {map: atlas, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false});
    if (kind === 'glass') Object.assign(m, {transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide});
    if (kind === 'glow') Object.assign(m, {transparent: true, opacity: 0.3, depthWrite: false}); // light behind glass, seen from outside only
    if (kind === 'shade') Object.assign(m, {transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1});
    if (kind === 'two') m.side = THREE.DoubleSide;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = placeUniforms.uTime; sh.uniforms.uHot = placeUniforms.uHot; Object.assign(sh.uniforms, DARK);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
      if (atlas) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', 'vMapUv = aUv;');
      // The lamps of the pool light people and things; here their light is baked, so they must not add to it.
      const lights = THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_POINT_LIGHTS/g, '0')
        .replace(/getDirectionalLightInfo\( directionalLight, directLight \);/, `getDirectionalLightInfo( directionalLight, directLight );
	directLight.color *= 1.0 - step(0.75, vIn); // a closed room: the coarse shadow of its roof would let threads of sun in
	#if NUM_DIR_LIGHT_SHADOWS == 0
		directLight.color *= 1.0 - step(0.25, vIn); // no shadows (lite): the sun does not come through roofs
	#endif`).replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );
		directLight.color *= 1.0 - step(0.25, vIn) * step(40.0, spotLight.distance); // the beams of cars and ships (they reach further than a lamp in the hand) stop at the walls`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>' + DARK_HEAD + FRAG_HEAD)
        .replace('#include <color_fragment>', kind === 'shade' ? '#include <color_fragment>\n  float rgRough = 1.0, rgMetal = 0.0; vec2 rgTilt = vec2(0.0); vec3 rgGlow = vec3(0.0); diffuseColor = vec4(0.0, 0.0, 0.0, vPm.x); float rgRoom = 1.0;' : '#include <color_fragment>' + (BODY[kind] ?? FRAG_PAINT) + FRAG_ROOM)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgRough;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = rgMetal;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (BODY[kind] ? FRAG_NORMAL : ''))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * rgGlow;')
        .replace('#include <lights_fragment_begin>', lights)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectDiffuse *= vLit.a * rgRoom;\n  // The page mirrors one studio with a big lamp for everything: in a room only metal may show it, or a white pool lies on every floor.\n  reflectedLight.indirectSpecular *= vLit.a * rgRoom * mix(1.0, 0.2 + 0.8 * metalnessFactor, step(0.25, vIn));');
    };
    m.customProgramCacheKey = () => `region:${kind}:${atlas ? 1 : 0}`;
    return m;
  };
  return atlas ? make() : cached(`region:${kind}`, make);
}

// ---------- light ----------

/**
 * The lamps of a room (or a yard) as a function of a point and its normal.
 * lamps: [{p: [x, y, z], c: [r, g, b] linear, i, r?}]: i is the light at 1 m.
 * box: the room, for the dark corners. amb: [r, g, b] the light from everywhere.
 * → light(x, y, z, nx, ny, nz, out): out = [r, g, b, ao]
 */
export function makeLight(lamps, {box = null, amb = [0, 0, 0], ao = 0.42, reach = 26, env = 1} = {}) {
  // A coarse grid, so that a hall with forty lamps asks only the near ones.
  const cell = 8, grid = new Map();
  for (const l of lamps) {
    const R = l.r ?? reach;
    for (let i = Math.floor((l.p[0] - R) / cell); i <= Math.floor((l.p[0] + R) / cell); i++) for (let j = Math.floor((l.p[2] - R) / cell); j <= Math.floor((l.p[2] + R) / cell); j++) { const k = i * 4096 + j; (grid.get(k) ?? grid.set(k, []).get(k)).push(l); }
  }
  const none = [];
  const light = (x, y, z, nx, ny, nz, out) => {
    let r = amb[0], g = amb[1], b = amb[2];
    if (box) { const up = 0.82 + 0.18 * ny; r *= up; g *= up; b *= up; }
    for (const l of grid.get(Math.floor(x / cell) * 4096 + Math.floor(z / cell)) ?? none) {
      const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz, R = l.r ?? reach;
      if (d2 > R * R) continue;
      const d = Math.sqrt(d2) + 1e-4, c = (nx * dx + ny * dy + nz * dz) / d;
      const w = c * 0.86 + 0.14;
      if (w <= 0) continue;
      const q = d / R, k = l.i * w / (d2 + (ny < -0.5 ? 2.4 : 0.6)) * (1 - q * q) * (l.d ? clamp((-dy * l.d[1] - dx * l.d[0] - dz * l.d[2]) / d * 1.6 - 0.1) : 1);
      r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k;
    }
    let a = 1;
    if (box) {
      const e = (d, n) => { if (n < 0.5 && n > -0.5) a *= 1 - ao * Math.exp(-Math.max(0, d) / 0.55); };
      e(x - box.min[0], nx); e(box.max[0] - x, nx); e(y - box.min[1], ny); e(box.max[1] - y, ny); e(z - box.min[2], nz); e(box.max[2] - z, nz);
    } else if (ny < 0.5) a = 1 - 0.3 * Math.exp(-Math.max(0, y) / 0.5);
    out[0] = r * a; out[1] = g * a; out[2] = b * a; out[3] = a * env;
  };
  light.lamps = lamps; light.box = box; light.amb = amb;
  return light;
}

// ---------- the builder ----------

const DIRS = {N: [0, 0, -1], S: [0, 0, 1], E: [1, 0, 0], W: [-1, 0, 0]};
export const dirOf = (side) => (typeof side === 'string' ? DIRS[side] : side);

/** Sorted cuts of [a, b]: every `step` metres, at `extra`, and close to the ends for the dark corners. */
export function cuts(a, b, step, extra = [], edge = 0) {
  const s = new Set([a, b]);
  const n = Math.max(1, Math.ceil((b - a) / step - 0.01));
  for (let i = 1; i < n; i++) s.add(a + (b - a) * i / n);
  for (const e of extra) if (e > a + 0.005 && e < b - 0.005) s.add(e);
  if (edge && b - a > 2.4) for (const d of [0.35, 1.1]) { s.add(a + d); s.add(b - d); }
  const out = [...s].sort((p, q) => p - q);
  return out.filter((v, i) => i === 0 || v - out[i - 1] > 0.004);
}

class Buf {
  constructor() { this.n = 0; this.k = 0; this.cap = 0; this.icap = 0; this.grow(1024); this.igrow(2048); }
  grow(n) {
    const c = Math.max(n, this.cap * 2);
    const up = (T, old, s) => { const a = new T(c * s); if (old) a.set(old); return a; };
    this.pos = up(Float32Array, this.pos, 3); this.nor = up(Int8Array, this.nor, 4); this.col = up(Uint8Array, this.col, 4); this.lit = up(Uint8Array, this.lit, 4); this.mat = up(Uint8Array, this.mat, 4); this.uv = up(Float32Array, this.uv, 2);
    this.cap = c;
  }
  igrow(n) { const c = Math.max(n, this.icap * 2), a = new Uint32Array(c); if (this.idx) a.set(this.idx); this.idx = a; this.icap = c; }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('aLit', new THREE.BufferAttribute(this.lit.slice(0, n * 4), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.mat.slice(0, n * 4), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.idx.subarray(0, this.k)) : this.idx.slice(0, this.k), 1));
    g.computeBoundingSphere();
    return g;
  }
}

const byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));
const PLAIN = {c: 0xc8cdd2, r: 0.6, m: 0.05, p: 0, q: 0, g: 0};
const ROCKS = [PAT.rock, PAT.ore, PAT.ice, PAT.slag];
/** Is there rock or ice in it: a wall that somebody may cut a face in? */
const rocky = (g) => { const M = g.attributes.aMat.array; for (let i = 2; i < M.length; i += 4) if (ROCKS.includes(M[i])) return true; return false; };

export class Kit {
  /** theme: {accent, shell, trim, floor, wall}: colours of the place. */
  constructor(id, theme = {}) {
    this.id = id; this.theme = theme;
    this.bufs = new Map(); this.info = new Map();
    this.paint = {...PLAIN}; this.fn = null; this.chunk = 'out'; this.inside = 0;
    this.o = [0, 0, 0, 1];
    this.words = null;
    this.moving = []; // {update(dt, t, eye)}
    this.group = null;
  }
  /** The paint from here on; what is not named stays as in PLAIN. */
  set(o) { this.paint = {...PLAIN, ...o}; return this; }
  /** Change some of the paint. */
  tint(o) { this.paint = {...this.paint, ...o}; return this; }
  /** What follows is lit by a room's lamps and joins the mesh `chunk`; the sun comes in only where the light says so (`sun`). */
  in(light, chunk) { this.fn = light; this.chunk = chunk ?? 'in'; this.inside = light?.sun ? 0.5 : 1; return this; }
  /** What follows stands outside: `chunk` 'shell' is seen from afar, 'out' only near. */
  out(chunk = 'out', light = null) { this.fn = light ?? this.yard ?? null; this.chunk = chunk; this.inside = 0; return this; }
  /** Do something with other paint, light and chunk, then come back. */
  with(o, fn) { const k = [this.paint, this.fn, this.chunk, this.inside]; if (o) this.tint(o); fn(); [this.paint, this.fn, this.chunk, this.inside] = k; return this; }
  /** The mesh in the making for this kind; stone and ice go to one of their own (paint first, then ask). */
  buf(kind = 'solid') { if (kind === 'solid' && ROCKS.includes(this.paint.p)) kind = 'rock'; const k = `${this.chunk}|${kind}`; let b = this.bufs.get(k); if (!b) { b = new Buf(); this.bufs.set(k, b); } return b; }

  /** One corner. */
  v(b, x, y, z, nx, ny, nz, u, v) {
    if (b.n >= b.cap) b.grow(b.n + 1);
    const i = b.n++, j = i * 4, P = this.paint, o = this.o, col = b.col, lit = b.lit, mat = b.mat;
    if (P !== this.dipped) { // a paint is never changed in place: its bytes are counted once
      const c = lin(P.c);
      this.dipped = P; this.d0 = byte(Math.sqrt(c[0])); this.d1 = byte(Math.sqrt(c[1])); this.d2 = byte(Math.sqrt(c[2])); this.d3 = byte(P.r); this.d4 = byte(P.m);
    }
    b.pos[i * 3] = x; b.pos[i * 3 + 1] = y; b.pos[i * 3 + 2] = z;
    b.nor[j] = Math.round(nx * 127); b.nor[j + 1] = Math.round(ny * 127); b.nor[j + 2] = Math.round(nz * 127);
    if (P.g) { o[0] = o[1] = o[2] = P.g; o[3] = 0.4; } else if (this.fn) this.fn(x, y, z, nx, ny, nz, o); else { o[0] = o[1] = o[2] = 0; o[3] = ny > 0.5 || y > 3 ? 1 : 1 - 0.3 * Math.exp(-Math.max(0, y) / 0.5); }
    col[j] = this.d0; col[j + 1] = this.d1; col[j + 2] = this.d2; col[j + 3] = byte(this.inside);
    lit[j] = byte(Math.sqrt(o[0] / BMAX)); lit[j + 1] = byte(Math.sqrt(o[1] / BMAX)); lit[j + 2] = byte(Math.sqrt(o[2] / BMAX)); lit[j + 3] = byte(o[3]);
    mat[j] = this.d3; mat[j + 1] = this.d4; mat[j + 2] = P.p; mat[j + 3] = P.q;
    b.uv[i * 2] = u; b.uv[i * 2 + 1] = v;
    return i;
  }
  tri(b, i, j, k) { if (b.k + 3 > b.icap) b.igrow(b.k + 3); b.idx[b.k++] = i; b.idx[b.k++] = j; b.idx[b.k++] = k; }
  /** Four corners in a ring, one normal; uvs in metres (or found from the face). `ns`: a normal a corner. The last corner given twice: a triangle. */
  quad(p, n, uv = null, {kind = 'solid', ns = null} = {}) {
    const b = this.buf(kind);
    const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]), flat = ay >= ax && ay >= az, side = !flat && ax > az, i = b.n, four = p[3] !== p[2];
    for (let k = 0; k < (four ? 4 : 3); k++) {
      const q = p[k], m = ns ? ns[k] : n, t = uv ? uv[k] : null;
      this.v(b, q[0], q[1], q[2], m[0], m[1], m[2], t ? t[0] : side ? q[2] : q[0], t ? t[1] : flat ? q[2] : q[1]);
    }
    const A = p[0], B = p[1], C = p[2], e0 = B[0] - A[0], e1 = B[1] - A[1], e2 = B[2] - A[2], f0 = C[0] - A[0], f1 = C[1] - A[1], f2 = C[2] - A[2];
    const c = (e1 * f2 - e2 * f1) * n[0] + (e2 * f0 - e0 * f2) * n[1] + (e0 * f1 - e1 * f0) * n[2];
    if (c > 0) { this.tri(b, i, i + 1, i + 2); if (four) this.tri(b, i, i + 2, i + 3); } else { this.tri(b, i, i + 2, i + 1); if (four) this.tri(b, i, i + 3, i + 2); }
    return this;
  }
  /**
   * A flat face across an axis ('x', 'y', 'z') at `c`, its normal along `s`:
   * the cells between the cuts us × vs that `skip(u, v)` does not take. u is
   * x (or z on a face across x), v is y (or z on a floor). Patterns run from
   * [u0, v0].
   */
  grid(axis, s, c, us, vs, {skip = null, style = null, u0 = 0, v0 = 0, kind = 'solid'} = {}) {
    const P = this.paint, x = axis === 'x', y = axis === 'y', nx = x ? s : 0, ny = y ? s : 0, nz = !x && !y ? s : 0, flip = !x && !y ? s < 0 : s > 0;
    let b = this.buf(kind);
    const at = (u, v) => (x ? this.v(b, c, v, u, nx, ny, nz, u - u0, v - v0) : y ? this.v(b, u, c, v, nx, ny, nz, u - u0, v - v0) : this.v(b, u, v, c, nx, ny, nz, u - u0, v - v0));
    // Cells of one paint share their corners; with a paint of its own each cell has four.
    const w = us.length, own = style || w * vs.length < 5 ? null : new Int32Array(w * vs.length).fill(-1);
    const corner = (i, j) => { if (!own) return at(us[i], vs[j]); const k = j * w + i; return own[k] >= 0 ? own[k] : (own[k] = at(us[i], vs[j])); };
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < w; i++) {
      const mu = (us[i] + us[i + 1]) / 2, mv = (vs[j] + vs[j + 1]) / 2;
      if (skip?.(mu, mv)) continue;
      if (style) { this.paint = {...PLAIN, ...style(mu, mv)}; b = this.buf(kind); }
      const p = corner(i, j), q = corner(i + 1, j), r = corner(i + 1, j + 1), t = corner(i, j + 1);
      if (flip) { this.tri(b, p, r, q); this.tri(b, p, t, r); } else { this.tri(b, p, q, r); this.tri(b, p, r, t); }
    }
    this.paint = P;
    return this;
  }
  /** A box; `bevel` metres of chamfer catch the light on its edges. faces: a string of the sides drawn (NSEWTB). */
  box(a, b, {bevel = 0, faces = 'NSEWT', step = 0, uv0 = true, kind = 'solid'} = {}) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]);
    const g = Math.min(bevel, (x1 - x0) * 0.45, (y1 - y0) * 0.45, (z1 - z0) * 0.45);
    const cu = (p, q, st) => (st ? cuts(p, q, st) : [p, q]);
    const X = cu(x0 + g, x1 - g, step), Y = cu(y0 + g, y1 - g, step), Z = cu(z0 + g, z1 - g, step);
    const o = {u0: 0, v0: 0, kind};
    if (faces.includes('W')) this.grid('x', -1, x0, Z, Y, {...o, u0: uv0 ? z0 : 0, v0: uv0 ? y0 : 0});
    if (faces.includes('E')) this.grid('x', 1, x1, Z, Y, {...o, u0: uv0 ? z0 : 0, v0: uv0 ? y0 : 0});
    if (faces.includes('N')) this.grid('z', -1, z0, X, Y, {...o, u0: uv0 ? x0 : 0, v0: uv0 ? y0 : 0});
    if (faces.includes('S')) this.grid('z', 1, z1, X, Y, {...o, u0: uv0 ? x0 : 0, v0: uv0 ? y0 : 0});
    if (faces.includes('T')) this.grid('y', 1, y1, X, Z, {...o, u0: uv0 ? x0 : 0, v0: uv0 ? z0 : 0});
    if (faces.includes('B')) this.grid('y', -1, y0, X, Z, {...o, u0: uv0 ? x0 : 0, v0: uv0 ? z0 : 0});
    if (g <= 0) return this;
    const h = Math.SQRT1_2, P = this.paint;
    if (P.p) this.paint = {...P, p: 0};
    const L = [x0, x1], M = [z0, z1], N = [y0, y1], i0 = [x0 + g, x1 - g], k0 = [z0 + g, z1 - g], j0 = [y0 + g, y1 - g], sg = [-1, 1];
    const top = faces.includes('T'), bot = faces.includes('B');
    for (const i of [0, 1]) for (const k of [0, 1]) this.quad([[L[i], j0[0], k0[k]], [i0[i], j0[0], M[k]], [i0[i], j0[1], M[k]], [L[i], j0[1], k0[k]]], [sg[i] * h, 0, sg[k] * h], null, {kind});
    for (const j of [0, 1]) {
      if (!(j ? top : bot)) continue;
      for (const k of [0, 1]) this.quad([[i0[0], N[j], k0[k]], [i0[1], N[j], k0[k]], [i0[1], j0[j], M[k]], [i0[0], j0[j], M[k]]], [0, sg[j] * h, sg[k] * h], null, {kind});
      for (const i of [0, 1]) this.quad([[i0[i], N[j], k0[0]], [i0[i], N[j], k0[1]], [L[i], j0[j], k0[1]], [L[i], j0[j], k0[0]]], [sg[i] * h, sg[j] * h, 0], null, {kind});
      const t = 0.57735;
      for (const i of [0, 1]) for (const k of [0, 1]) { const m = [i0[i], j0[j], M[k]]; this.quad([[i0[i], N[j], k0[k]], [L[i], j0[j], k0[k]], m, m], [sg[i] * t, sg[j] * t, sg[k] * t], null, {kind}); }
    }
    this.paint = P;
    return this;
  }
  /** A box given by its middle [x, y, z] and size, turned by `yaw` (radians, + left) and `pitch`, `roll`. */
  slab(c, size, {yaw = 0, pitch = 0, roll = 0, faces = 'NSEWTB', kind = 'solid'} = {}) {
    const e = new THREE.Euler(pitch, yaw, roll, 'YXZ'), m = new THREE.Matrix4().makeRotationFromEuler(e).elements;
    const X = [m[0], m[1], m[2]], Y = [m[4], m[5], m[6]], Z = [m[8], m[9], m[10]], [hx, hy, hz] = size.map((v) => v / 2);
    const at = (i, j, k) => [0, 1, 2].map((q) => c[q] + X[q] * i * hx + Y[q] * j * hy + Z[q] * k * hz);
    const neg = (v) => v.map((q) => -q), [w, h, d] = size;
    const f = {E: [X, [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]], d, h], W: [neg(X), [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], d, h], T: [Y, [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], w, d], B: [neg(Y), [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], w, d], S: [Z, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], w, h], N: [neg(Z), [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]], w, h]};
    for (const k of faces) { const [n, ps, U, V] = f[k]; this.quad(ps.map((q) => at(...q)), n, [[0, 0], [U, 0], [U, V], [0, V]], {kind}); }
    return this;
  }
  /** A round body between two points, radii r0 and r1. caps: '' | 'a' | 'b' | 'ab'. */
  cyl(a, b, r0, r1 = r0, seg = 16, {caps = 'ab', from = 0, to = Math.PI * 2, kind = 'solid', inside = false, rings = 1} = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1e-6, w = d.map((v) => v / L);
    const t = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
    const q = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const B = this.buf(kind), sl = (r0 - r1) / L, cs = 1 / Math.hypot(1, sl), sn = sl * cs, full = to - from > 6.28, sg = inside ? -1 : 1;
    const rm = Math.max(r0, r1);
    let prev = null;
    for (let i = 0; i <= seg; i++) {
      const f = from + (to - from) * i / seg, c = Math.cos(f), s = Math.sin(f);
      const n = [0, 1, 2].map((k) => ((u[k] * c + q[k] * s) * cs + w[k] * sn) * sg);
      const row = [];
      for (let j = 0; j <= rings; j++) { const e = j / rings, r = lerp(r0, r1, e); row.push(this.v(B, a[0] + d[0] * e + (u[0] * c + q[0] * s) * r, a[1] + d[1] * e + (u[1] * c + q[1] * s) * r, a[2] + d[2] * e + (u[2] * c + q[2] * s) * r, n[0], n[1], n[2], f * rm, e * L)); }
      if (prev) for (let j = 0; j < rings; j++) { if (inside) { this.tri(B, prev[j], row[j + 1], row[j]); this.tri(B, prev[j], prev[j + 1], row[j + 1]); } else { this.tri(B, prev[j], row[j], row[j + 1]); this.tri(B, prev[j], row[j + 1], prev[j + 1]); } }
      prev = row;
    }
    void full;
    for (const [c, k, s] of [['a', a, -1], ['b', b, 1]]) {
      const r = c === 'a' ? r0 : r1;
      if (!caps.includes(c) || r < 1e-4) continue;
      const n = w.map((v) => v * s), m = this.v(B, ...k, ...n, 0, 0), ring = [];
      for (let i = 0; i <= seg; i++) { const f = from + (to - from) * i / seg, x = Math.cos(f) * r, y = Math.sin(f) * r; ring.push(this.v(B, k[0] + u[0] * x + q[0] * y, k[1] + u[1] * x + q[1] * y, k[2] + u[2] * x + q[2] * y, ...n, x, y)); }
      for (let i = 0; i < seg; i++) if (s > 0) this.tri(B, m, ring[i], ring[i + 1]); else this.tri(B, m, ring[i + 1], ring[i]);
    }
    return this;
  }
  /** A pipe through points, a ball at each bend, flanges every `joint` metres. */
  tube(pts, r, seg = 10, {joint = 0, ball = true} = {}) {
    for (let i = 0; i + 1 < pts.length; i++) {
      this.cyl(pts[i], pts[i + 1], r, r, seg, {caps: i === 0 || i + 2 === pts.length ? 'ab' : ''});
      if (ball && i > 0) this.ball(pts[i], r * 1.04, seg, 5);
      if (joint) {
        const d = [0, 1, 2].map((k) => pts[i + 1][k] - pts[i][k]), L = Math.hypot(...d), n = Math.floor(L / joint);
        for (let j = 1; j <= n; j++) { const e = (j - 0.5) * joint / L, w = 0.05 / L; this.cyl(pts[i].map((v, k) => v + d[k] * (e - w)), pts[i].map((v, k) => v + d[k] * (e + w)), r * 1.35, r * 1.35, seg); }
      }
    }
    return this;
  }
  /** A ball (or a dome: from `t0` to `t1`, 0 the top, π the bottom), squashed by `sy`. */
  ball(c, r, seg = 14, rings = 8, {t0 = 0, t1 = Math.PI, sy = 1, kind = 'solid'} = {}) {
    const B = this.buf(kind); let prev = null;
    for (let j = 0; j <= rings; j++) {
      const t = t0 + (t1 - t0) * j / rings, st = Math.sin(t), ct = Math.cos(t), row = [];
      for (let i = 0; i <= seg; i++) { const f = i / seg * Math.PI * 2, x = st * Math.cos(f), z = st * Math.sin(f), l = Math.hypot(x, ct / sy, z) || 1; row.push(this.v(B, c[0] + x * r, c[1] + ct * r * sy, c[2] + z * r, x / l, ct / sy / l, z / l, f * r, t * r)); }
      if (prev) for (let i = 0; i < seg; i++) { this.tri(B, prev[i], prev[i + 1], row[i + 1]); this.tri(B, prev[i], row[i + 1], row[i]); }
      prev = row;
    }
    return this;
  }
  /** A soft shadow round the foot of a box [x0, z0, x1, z1] on the floor y. */
  foot(x0, z0, x1, z1, y = 0, w = 0.4, k = 0.5) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    const b = this.buf('shade'), P = this.paint, e = 0.006;
    const at = (x, z, a) => { this.paint = {...PLAIN, r: a}; return this.v(b, x, y + e, z, 0, 1, 0, 0, 0); };
    const strip = (p, q, r, s) => { const i = [at(...p, k), at(...q, k), at(...r, 0), at(...s, 0)]; const c = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (c < 0) { this.tri(b, i[0], i[1], i[2]); this.tri(b, i[0], i[2], i[3]); } else { this.tri(b, i[0], i[2], i[1]); this.tri(b, i[0], i[3], i[2]); } };
    strip([x0, z0], [x1, z0], [x1 + w, z0 - w], [x0 - w, z0 - w]); strip([x0, z1], [x1, z1], [x1 + w, z1 + w], [x0 - w, z1 + w]);
    strip([x0, z0], [x0, z1], [x0 - w, z1 + w], [x0 - w, z0 - w]); strip([x1, z0], [x1, z1], [x1 + w, z1 + w], [x1 + w, z0 - w]);
    this.paint = P;
    return this;
  }
  /**
   * Letters. facing: a side letter, [x, y, z], or 'T' (painted on a floor; `yaw`
   * degrees: 0 reads from the south). h: the height of the line, m; letters
   * take 0.72 of it. `w`: squeeze into this width. glow 0…2.
   */
  word(text, {pos, facing = 'S', h = 0.3, w = 0, color = '#f4f6f8', bg = null, bold = true, glow = 0, align = 'center', yaw = 0, pad = 0.35, px = 64}) {
    this.words ??= new Atlas(this.id);
    const r = this.words.add(text, {color, bg, bold, pad, px});
    let W = h * r.aspect, H = h;
    if (w && W > w) { H *= w / W; W = w; }
    const f = facing === 'T' ? [0, 1, 0] : dirOf(facing);
    const X = facing === 'T' ? [Math.cos(yaw * Math.PI / 180), 0, -Math.sin(yaw * Math.PI / 180)] : [f[2], 0, -f[0]], Y = facing === 'T' ? [-Math.sin(yaw * Math.PI / 180), 0, -Math.cos(yaw * Math.PI / 180)] : [0, 1, 0];
    const sx = align === 'left' ? 0 : align === 'right' ? -W : -W / 2;
    const at = (a, b) => [0, 1, 2].map((k) => pos[k] + X[k] * (sx + a * W) + Y[k] * (b - 0.5) * H + f[k] * 0.012);
    const P = this.paint;
    this.paint = {...PLAIN, c: 0xffffff, r: 0.6, m: 0, g: glow};
    this.quad([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], f, [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]], {kind: 'word'});
    this.paint = P;
    return {w: W, h: H};
  }

  /** The meshes into `group`: one a chunk and kind. → {chunk: [mesh]} */
  build(group) {
    const out = {};
    for (const [key, b] of this.bufs) {
      const [chunk, kind] = key.split('|');
      if (!b.k) continue;
      const mat = kind === 'word' ? (this.words.material ??= placeMaterial('word', this.words.texture())) : placeMaterial(kind);
      const g = b.geometry(), m = new THREE.Mesh(rocky(g) ? g : slimGeometry(g), mat);
      m.name = `${this.id}:${chunk}:${kind}`;
      m.matrixAutoUpdate = false;
      m.userData.keep = true;
      if (kind !== 'solid' && kind !== 'rock' && kind !== 'two') m.userData.noCast = true;
      if (kind === 'glass') m.renderOrder = 4;
      if (kind === 'shade') m.renderOrder = 1;
      if (kind === 'word') m.renderOrder = 2;
      group.add(m);
      (out[chunk] ??= []).push(m);
    }
    this.stats = {verts: [...this.bufs.values()].reduce((s, b) => s + b.n, 0), tris: [...this.bufs.values()].reduce((s, b) => s + b.k / 3, 0), meshes: Object.values(out).flat().length};
    this.bufs.clear();
    return out;
  }
}

// ---------- letters ----------

/** Lines of text packed on one canvas: every word of a place is one draw call. */
class Atlas {
  constructor(id) { this.id = id; this.items = new Map(); this.W = 2048; this.row = 0; this.x = 4; this.y = 4; this.list = []; this.H = 256; }
  add(text, o) {
    const key = JSON.stringify([text, o]);
    const was = this.items.get(key);
    if (was) return was;
    const px = o.px, probe = cached('region:probe', () => document.createElement('canvas').getContext('2d', {willReadFrequently: true}));
    const font = `${o.bold ? 700 : 500} ${Math.round(px * 0.72)}px ${FONT}`;
    probe.font = font;
    const pad = o.bg ? px * o.pad : 2, w = Math.ceil(probe.measureText(text).width + pad * 2);
    if (this.x + w + 4 > this.W) { this.x = 4; this.y += this.row + 6; this.row = 0; }
    this.row = Math.max(this.row, px);
    while (this.y + px + 4 > this.H) this.H *= 2;
    const r = {text, o, font, pad, x: this.x, y: this.y, w: Math.min(w, this.W - 8), h: px, full: w, aspect: w / px, u0: 0, v0: 0, u1: 1, v1: 1};
    this.x += r.w + 6;
    // The canvas may still grow: the corners are kept as shares of a sheet 4096 high.
    r.u0 = r.x / this.W; r.u1 = (r.x + r.w) / this.W; r.v1 = 1 - r.y / 4096; r.v0 = 1 - (r.y + r.h) / 4096;
    this.items.set(key, r); this.list.push(r);
    return r;
  }
  texture() {
    const cv = document.createElement('canvas');
    cv.width = this.W; cv.height = this.H;
    const g = cv.getContext('2d', {willReadFrequently: true});
    g.textBaseline = 'middle';
    for (const r of this.list) {
      if (r.o.bg) { g.fillStyle = r.o.bg; g.fillRect(r.x, r.y, r.w, r.h); }
      g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
      g.font = r.font; g.fillStyle = r.o.color;
      if (r.full > r.w) { g.translate(r.x, 0); g.scale(r.w / r.full, 1); g.translate(-r.x, 0); }
      g.fillText(r.text, r.x + r.pad, r.y + r.h * 0.53);
      g.restore();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.repeat.set(1, 1);
    slimTexture(t);
    this.k = 4096 / this.H;
    return t;
  }
}
/** The sheet's height is known only at the end: put the letters' corners right. */
export function fixWords(kit, meshes) {
  if (!kit.words) return;
  const k = kit.words.k;
  if (k === 1) return;
  for (const m of meshes) {
    const a = m.geometry.attributes.aUv;
    for (let i = 0; i < a.count; i++) a.setY(i, 1 - (1 - a.getY(i)) * k);
    a.needsUpdate = true;
  }
}
