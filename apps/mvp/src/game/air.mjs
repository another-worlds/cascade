// The air and the picture (showcase stage 9, ADR 0070). Alex, 23.12: «слишком
// чистый воздух, освещение примитивное». The scene is drawn into a half-float
// target with a depth texture; then, at half the size, the air between the eyes
// and every point is lit: lamps glow in it, shafts of light stand in it, the sun
// comes between the blocks, steam rises. Bright things bleed a little (bloom),
// and only then the picture is brought to the screen's range (ACES). The city's
// smog itself is in every material (haze.mjs).
//
// Nothing here knows of the game: it draws what the world already is (ADR 0001).
import * as THREE from 'three';
import {SHADOW_GLSL, shadowUniforms} from './shadows.mjs';
import {noiseTexture3D} from '../sky.mjs';
import {HAZE_GLSL, NEAR, airUniform} from './haze.mjs';

const DOWN = [0, -1, 0];
const LAMPS = 24, BEAMS = 8, JETS = 8;
const VS = /* glsl */`varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** What a depth texel says about the distance along the view axis, m (1e9: nothing there). */
const DEPTH_GLSL = /* glsl */`
uniform highp sampler2D uDepth;
uniform float uLogK;       // 0: reversed depth, near / z; else the logarithmic one
float viewZ(ivec2 q) {
  float d = texelFetch(uDepth, clamp(q, ivec2(0), textureSize(uDepth, 0) - 1), 0).r;
  if (uLogK > 0.0) return d >= 0.999999 ? 1e9 : exp2(d * uLogK) - 1.0;
  return d <= 1e-10 ? 1e9 : 0.05 / d;
}
`;

const AIR_FS = /* glsl */`
precision highp float;
precision highp sampler3D;
#include <common>
${DEPTH_GLSL}
${HAZE_GLSL}
${SHADOW_GLSL}
varying vec2 vUv;
uniform sampler3D uNoise;
uniform vec2 uTan;         // the view's half size at 1 m
uniform mat3 uCam;         // view to system axes
uniform mat3 uToP;         // system to the place's axes
uniform vec3 uEye;         // the eyes in the place, m
uniform float uTime;
uniform vec4 uRoom;        // the room's own dust: its light, scattering per metre (0: open air)
uniform vec3 uBoxA, uBoxB; // the closed rooms round the eyes, from the eyes
uniform vec4 uLp[${LAMPS}], uLc[${LAMPS}], uLa[${LAMPS}], uLb[${LAMPS}], uLd[${LAMPS}];
uniform vec4 uBa[${BEAMS}], uBb[${BEAMS}], uBs[${BEAMS}], uBc[${BEAMS}];
uniform vec4 uJa[${JETS}], uJb[${JETS}], uJc[${JETS}], uJd[${JETS}];
uniform float uLampAir;    // scattering of the lamps' light, per metre
uniform float uSunOn;

float n3(vec3 p) { return textureLod(uNoise, p, 0.0).r; }
/** Drifting smoke, about 1 on the mean: p in the place's metres. */
float smoke(vec3 p) {
  vec3 q = p * 0.0105 + uTime * vec3(0.0016, -0.0007, 0.0011);
  float a = n3(q), b = n3(q * 3.1 + a * 0.05 + uTime * vec3(-0.002, 0.003, 0.001));
  float s = a * 0.65 + b * 0.35;
  return 0.25 + 2.6 * s * s;
}
vec2 slab(vec3 inv, vec3 a, vec3 b) {
  vec3 p = a * inv, q = b * inv, lo = min(p, q), hi = max(p, q);
  return vec2(max(max(lo.x, lo.y), max(lo.z, 0.0)), min(min(hi.x, hi.y), hi.z));
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  // Sixteen steps of jitter in each 4 × 4 square; the blur after this pass takes them together.
  ivec2 b4 = px & 3;
  float j = (float((b4.x * 7 + b4.y * 5 + (b4.x ^ b4.y) * 3) & 15) + 0.5) / 16.0;
  vec3 ray = vec3((vUv * 2.0 - 1.0) * uTan, -1.0);
  float rl = length(ray), z = viewZ(px * 2 + ivec2(px.x & 1, px.y & 1));
  float tMax = z * rl;
  vec3 ws = uCam * (ray / rl), d = uToP * ws;
  d += vec3(lessThan(abs(d), vec3(1e-5))) * 1e-5;
  vec3 inv = 1.0 / d;
  vec3 L = vec3(0.0);
  float T = 1.0;

  // ---- the room's own dust: drifting wisps
  float tIn = 0.0, sig = uRoom.w;
  if (sig > 0.0) {
    vec2 r = slab(inv, uBoxA, uBoxB);
    tIn = min(min(r.y, tMax), 70.0);
    float st = tIn / 6.0, od = 0.0;
    for (int i = 0; i < 6; i++) {
      float t = (float(i) + j) * st;
      float s = smoke(uEye + d * t) * sig * st;
      L += uRoom.rgb * s * exp(-od);
      od += s;
    }
    T = exp(-od);
  }

  // ---- lamps glow in the air round them
  for (int i = 0; i < ${LAMPS}; i++) {
    vec4 P = uLp[i];
    if (P.w <= 0.0) break;
    float tb = dot(P.xyz, d), h2 = max(dot(P.xyz, P.xyz) - tb * tb, 0.0), rr = P.w * P.w - h2;
    if (rr <= 0.0) continue;
    vec2 s = slab(inv, uLa[i].xyz, uLb[i].xyz);
    float q = sqrt(rr), t0 = max(s.x, tb - q), t1 = min(min(s.y, tMax), tb + q);
    if (t1 <= t0) continue;
    float h = sqrt(h2 + 0.02), A = atan((t0 - tb) / h), B = atan((t1 - tb) / h), sum = 0.0;
    vec4 C = uLc[i];
    for (int k = 0; k < 2; k++) {
      float t = tb + h * tan(mix(A, B, (float(k) + j) * 0.5));
      vec3 r = d * t - P.xyz;
      float r2 = dot(r, r), w = max(1.0 - r2 * r2 / (P.w * P.w * P.w * P.w), 0.0);
      float along = dot(r, uLd[i].xyz) / sqrt(r2 + 1e-4);
      sum += w * w * mix(1.0, smoothstep(uLa[i].w, uLb[i].w, along), C.w) * smoke(uEye + d * t) * exp(-uLampAir * t);
    }
    L += C.rgb * uLampAir * 0.08 * sum * 0.5 * (B - A) / h;
  }

  // ---- shafts of light: a slanted box, soft at the sides, fading downward
  for (int i = 0; i < ${BEAMS}; i++) {
    vec4 C = uBc[i];
    if (C.w <= 0.0) break;
    vec3 a = uBa[i].xyz, b = uBb[i].xyz;
    vec2 sh = uBs[i].xy;
    // In the shaft's own slanted axes it stands straight.
    vec3 o2 = vec3(-sh.x * b.y, 0.0, -sh.y * b.y), d2 = vec3(d.x + sh.x * d.y, d.y, d.z + sh.y * d.y);
    d2 += vec3(lessThan(abs(d2), vec3(1e-5))) * 1e-5;
    vec2 s = slab(1.0 / d2, a - o2, b - o2);
    float t0 = s.x, t1 = min(s.y, tMax);
    if (t1 <= t0) continue;
    float sum = 0.0;
    for (int k = 0; k < 5; k++) {
      float t = mix(t0, t1, (float(k) + j) * 0.2);
      vec3 q = (o2 + d2 * t - a) / (b - a);
      vec2 e = smoothstep(vec2(0.0), vec2(uBs[i].z), q.xz) * smoothstep(vec2(0.0), vec2(uBs[i].z), 1.0 - q.xz);
      float w = e.x * e.y * mix(uBa[i].w, 1.0, q.y);
      // A fan turns in the light.
      if (uBs[i].w > 0.0) { vec2 g = (q.xz - 0.5) * (b - a).xz; w *= smoothstep(-0.1, 0.5, sin(atan(g.y, g.x) * uBs[i].w + uTime * uBb[i].w)); }
      sum += w * (0.3 + 0.7 * smoke(uEye + d * t));
    }
    L += C.rgb * C.w * sum * 0.2 * (t1 - t0) * T;
  }

  // ---- the sun between the blocks
  if (uSunOn > 0.0) {
    float s0 = min(tIn, tMax), s1 = min(tMax, uAir[4].x);
    if (s1 > s0 + 1.0) {
      float c = max(dot(ws, uAir[1].xyz), 0.0), glow = 0.55 + 0.75 * c * c * c + 2.2 * pow(c, 24.0);
      float H = uAir[1].w, up = dot(ws, uAir[0].xyz), sum = 0.0, od = 0.0, prev = s0;
      for (int i = 0; i < 14; i++) {
        float f = (float(i) + 1.0) / 14.0, t = s0 + (s1 - s0) * f * f, dt = t - prev, m = prev + dt * j;
        prev = t;
        vec3 p = ws * m;
        vec3 cn = (uShMNear * vec4(p, 1.0)).xyz, cf = (uShMFar * vec4(p, 1.0)).xyz;
        float lit = 1.0;
        if (max(abs(cn.x - 0.5), abs(cn.y - 0.5)) < 0.48) lit = textureLod(uShNear, cn, 0.0);
        else { float e = max(abs(cf.x - 0.5), abs(cf.y - 0.5)); if (e < 0.49) lit = mix(textureLod(uShFar, cf, 0.0), 1.0, smoothstep(0.20, 0.49, e)); }
        vec3 pp = uEye + d * m;
        float k = uAir[2].w * exp(-(max(uAir[0].w, -380.0) + up * m) / H) * dt;
        k *= 0.35 + 1.3 * n3(pp * 0.00045 + uTime * vec3(0.0002, 0.0, 0.0001)) ;
        od += k;
        sum += lit * k * exp(-od);
      }
      L += uAir[3].rgb * glow * sum * uSunOn * T;
    }
  }

  // ---- steam and smoke: a cone of torn noise that rises and drifts
  for (int i = 0; i < ${JETS}; i++) {
    vec4 A = uJa[i], B = uJb[i];         // the foot and its radius; the axis with its length, the top's radius
    if (B.w <= 0.0) break;
    float len = length(B.xyz);
    vec3 ax = B.xyz / len, mid = A.xyz + B.xyz * 0.5;
    float R = length(vec2(len * 0.5, B.w)), tb = dot(mid, d), h2 = dot(mid, mid) - tb * tb;
    if (h2 > R * R) continue;
    float q = sqrt(R * R - h2), t0 = max(tb - q, 0.0), t1 = min(tb + q, tMax);
    if (t1 <= t0) continue;
    float st = (t1 - t0) / 9.0, od = 0.0;
    vec4 C = uJc[i], D = uJd[i];         // its light and density; the glow at the foot, the speed
    vec3 S = vec3(0.0);
    for (int k = 0; k < 9; k++) {
      vec3 p = d * (t0 + (float(k) + j) * st) - A.xyz;
      float h = dot(p, ax) / len;
      if (h <= 0.0 || h >= 1.0) continue;
      float r = mix(A.w, B.w, pow(h, 0.7)), scale = 1.0 / (B.w * 26.0);
      vec3 np = p - ax * uTime * D.w * (1.0 - 0.35 * h);
      float n = n3(np * scale) * 0.6 + n3(np * scale * 2.7 + 0.3) * 0.4;
      float x = length(p - ax * h * len) / r;
      float dens = clamp((1.0 - x * x) * 1.25 - (1.0 - n) * (0.65 + 0.9 * h), 0.0, 1.0) * smoothstep(0.0, 0.04, h) * (1.0 - h * h);
      float s = dens * C.w * st;
      S += (C.rgb + D.rgb * exp(-h * 5.0)) * (1.0 - exp(-s)) * exp(-od);
      od += s;
    }
    float To = exp(-od);
    L = L * mix(1.0, To, 0.7) + S;
    T *= To;
  }
  gl_FragColor = vec4(max(L, 0.0), T);
}
`;

const BLUR_FS = /* glsl */`
precision highp float;
${DEPTH_GLSL}
uniform sampler2D uSrc;
uniform ivec2 uDir;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy), top = textureSize(uSrc, 0) - 1;
  #define ZAT(q) viewZ((q) * 2 + ((q) & 1))
  float z0 = ZAT(px), w = 0.0;
  vec4 s = vec4(0.0);
  for (int i = -3; i <= 3; i++) {
    ivec2 q = clamp(px + uDir * i, ivec2(0), top);
    float k = exp(-0.13 * float(i * i)) / (1e-3 + abs(ZAT(q) - z0) / z0 * 24.0 + 1.0);
    s += texelFetch(uSrc, q, 0) * k; w += k;
  }
  gl_FragColor = s / w;
}
`;

/** The scene with its air: four half-size neighbours, the ones at the same depth count. */
const MIX_GLSL = /* glsl */`
uniform sampler2D uScene;
uniform sampler2D uAirTex;
vec3 withAir(ivec2 p) {
  vec3 c = texelFetch(uScene, p, 0).rgb;
  float z = viewZ(p), w = 0.0;
  vec2 h = (vec2(p) + 0.5) * 0.5 - 0.5;
  ivec2 i = ivec2(floor(h)), top = textureSize(uAirTex, 0) - 1;
  vec2 f = h - vec2(i);
  vec4 s = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    ivec2 o = ivec2(k & 1, k >> 1), q = clamp(i + o, ivec2(0), top);
    vec2 g = mix(1.0 - f, f, vec2(o));
    float b = (g.x * g.y + 0.01) / (1.0 + abs(viewZ(q * 2 + (q & 1)) - z) / z * 40.0);
    s += texelFetch(uAirTex, q, 0) * b; w += b;
  }
  s /= w;
  return c * s.a + s.rgb;
}
`;

const DOWN0_FS = /* glsl */`
precision highp float;
uniform sampler2D uScene;
varying vec2 vUv;
uniform sampler2D uAirTex;
vec3 at(vec2 o) {
  vec2 uv = vUv + o / vec2(textureSize(uScene, 0));
  vec4 a = textureLod(uAirTex, uv, 0.0);
  vec3 c = textureLod(uScene, uv, 0.0).rgb * a.a + a.rgb;
  c = clamp(c, 0.0, 24.0);
  return c / (1.0 + max(c.r, max(c.g, c.b)) * 0.25);     // one bright texel must not sparkle
}
void main() { gl_FragColor = vec4((at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.25, 1.0); }
`;
const DOWN_FS = /* glsl */`
precision highp float;
uniform sampler2D uSrc;
varying vec2 vUv;
void main() {
  vec2 t = 1.0 / vec2(textureSize(uSrc, 0));
  #define S(x, y) textureLod(uSrc, vUv + vec2(x, y) * t, 0.0).rgb
  vec3 c = S(0., 0.) * 0.125 + (S(-2., -2.) + S(2., -2.) + S(-2., 2.) + S(2., 2.)) * 0.03125 + (S(0., -2.) + S(0., 2.) + S(-2., 0.) + S(2., 0.)) * 0.0625 + (S(-1., -1.) + S(1., -1.) + S(-1., 1.) + S(1., 1.)) * 0.125;
  gl_FragColor = vec4(c, 1.0);
}
`;
const UP_FS = /* glsl */`
precision highp float;
uniform sampler2D uSrc;    // the smaller one
uniform sampler2D uSame;   // this size, on the way down
uniform float uWide;
varying vec2 vUv;
void main() {
  vec2 t = 1.0 / vec2(textureSize(uSrc, 0));
  #define S(x, y) textureLod(uSrc, vUv + vec2(x, y) * t, 0.0).rgb
  vec3 c = S(0., 0.) * 0.25 + (S(-1., 0.) + S(1., 0.) + S(0., -1.) + S(0., 1.)) * 0.125 + (S(-1., -1.) + S(1., -1.) + S(-1., 1.) + S(1., 1.)) * 0.0625;
  gl_FragColor = vec4(mix(textureLod(uSame, vUv, 0.0).rgb, c, uWide), 1.0);
}
`;
/**
 * What a polished floor shows: the picture itself, found by a walk along the
 * reflected ray through the depth. A floor says how much it shines by what it
 * leaves out of its alpha (kit.mjs). Far from the floor the picture is taken
 * from the smaller, softer copies: the floor is polished, it is not a mirror.
 */
const MIRROR_FS = /* glsl */`
precision highp float;
${DEPTH_GLSL}
uniform sampler2D uScene, uD0, uD1, uD2, uD3;
uniform vec2 uTan;
uniform mat3 uCam, uToP;
uniform vec4 uRoom;
varying vec2 vUv;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy), fp = px * 2 + ivec2(px.x & 1, px.y & 1);
  float gloss = 1.0 - texelFetch(uScene, fp, 0).a, z = viewZ(fp);
  gl_FragColor = vec4(0.0);
  if (gloss < 0.04 || z > 300.0) return;
  vec3 v = vec3((vUv * 2.0 - 1.0) * uTan, -1.0), p = v * z;
  // The floor looks up along the place's y; in view axes that is:
  vec3 n = normalize(vec3(uToP[0].y, uToP[1].y, uToP[2].y) * uCam);
  vec3 d = normalize(v), r = reflect(d, n);
  float cosv = max(dot(-d, n), 0.0), F = 0.05 + 0.95 * pow(1.0 - cosv, 5.0);
  float j = (float(((px.x & 3) * 7 + (px.y & 3) * 5 + ((px.x & 3) ^ (px.y & 3)) * 3) & 15) + 0.5) / 16.0;
  float t = 0.06 + z * 0.004, step = 0.10 + z * 0.012, hit = -1.0;
  t += step * j;
  vec2 uv = vec2(0.0);
  for (int i = 0; i < 30; i++) {
    vec3 q = p + r * t;
    if (q.z > -0.06) break;
    uv = q.xy / (-q.z * uTan);
    if (abs(uv.x) > 1.0 || abs(uv.y) > 1.0) break;
    float s = viewZ(ivec2((uv * 0.5 + 0.5) * vec2(textureSize(uDepth, 0)))), over = -q.z - s;
    if (over > 0.0 && over < step * 1.6 + 0.25) {
      // Back by halves to the place it went under.
      float a = t - step, b = t;
      for (int k = 0; k < 4; k++) {
        float m = (a + b) * 0.5; q = p + r * m; uv = q.xy / (-q.z * uTan);
        if (-q.z - viewZ(ivec2((uv * 0.5 + 0.5) * vec2(textureSize(uDepth, 0)))) > 0.0) b = m; else a = m;
      }
      hit = b; break;
    }
    step *= 1.17; t += step;
  }
  // A ray that met nothing: under the sky it takes the sky where it left the picture, in a room the room's light.
  vec3 c = uRoom.w > 0.0 ? uRoom.rgb * 0.35 : textureLod(uD3, clamp(uv, -0.96, 0.96) * 0.5 + 0.5, 0.0).rgb * 0.8;
  float sure = 0.0;
  if (hit > 0.0) {
    vec2 u = uv * 0.5 + 0.5, e = smoothstep(vec2(1.0), vec2(0.82), abs(uv));
    sure = e.x * e.y;
    // The lobe opens with the way travelled: which copy is soft enough.
    float l = log2(1.0 + hit * 46.0 / (z + hit) * (1.35 - gloss));
    vec3 c0 = textureLod(uD0, u, 0.0).rgb, c1 = textureLod(uD1, u, 0.0).rgb, c2 = textureLod(uD2, u, 0.0).rgb, c3 = textureLod(uD3, u, 0.0).rgb;
    vec3 s = l < 1.0 ? mix(c0, c1, l) : l < 2.0 ? mix(c1, c2, l - 1.0) : mix(c2, c3, min(l - 2.0, 1.0));
    c = mix(c, s, sure);
  }
  gl_FragColor = vec4(c * F * gloss, 1.0);
}
`;
const LAST_FS = /* glsl */`
precision highp float;
${DEPTH_GLSL}
${MIX_GLSL}
uniform sampler2D uBloom, uMirror;
uniform vec4 uLook;        // exposure, bloom, vignette, contrast
uniform vec3 uShade;       // the tint of the darks
varying vec2 vUv;
vec3 aces(vec3 c) {
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * (c / 0.6);
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  // The glass of the wristband is held before the eyes (wrist/model.mjs gives it a depth of its own):
  // it is read, so no light of its own letters is spread over it.
  float read = step(viewZ(px), 0.12);
  vec3 c = withAir(px);
  c += textureLod(uMirror, vUv, 0.0).rgb * (1.0 - read);
  vec3 b = textureLod(uBloom, vUv, 0.0).rgb;
  c = mix(c, b, uLook.y * (1.0 - read));
  vec2 q = vUv * 2.0 - 1.0;
  c *= mix(uLook.x * (1.0 - uLook.z * smoothstep(0.35, 2.0, dot(q, q))), 1.0, read);
  // The darks lean to the place's cold side; a little more contrast round middle grey.
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(uShade, vec3(1.0), max(read, smoothstep(0.0, 0.22, l)));
  c = sign(c) * pow(abs(c) / 0.18, vec3(mix(uLook.w, 1.0, read))) * 0.18;     // a pure colour of a screen has less than nothing in one channel (haze.mjs)
  c = aces(c);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(c + (dz - 0.5) / 255.0, 1.0);
}
`;

export function createAir({renderer, camera, lamps}) {
  const gl = renderer.getContext();
  const reversed = renderer.capabilities.reversedDepthBuffer;
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const half = (w, h, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, depthBuffer: false, minFilter: filter, magFilter: filter});
  const depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
  const scene = new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples, depthTexture, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  scene.texture.colorSpace = THREE.LinearSRGBColorSpace;
  // three.js writes a material's «tone mapped or not» into its shader only for
  // the screen and for a headset's target: this one counts as the second.
  scene.isXRRenderTarget = true;
  const airA = half(4, 4), airB = half(4, 4), mirA = half(4, 4), mirB = half(4, 4);
  const down = [0, 1, 2, 3, 4, 5].map(() => half(4, 4)), up = [0, 1, 2, 3, 4].map(() => half(4, 4));

  const passScene = new THREE.Scene(), passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(tri);
  mesh.frustumCulled = false;
  passScene.add(mesh);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false});
  const vecs = (n) => ({value: Array.from({length: n}, () => new THREE.Vector4())});
  const depth = {uDepth: {value: depthTexture}, uLogK: {value: reversed ? 0 : Math.log2(camera.far + 1)}};
  const U = {
    ...depth, ...shadowUniforms, uAir: airUniform, uNoise: {value: noiseTexture3D()},
    uTan: {value: new THREE.Vector2()}, uCam: {value: new THREE.Matrix3()}, uToP: {value: new THREE.Matrix3()}, uEye: {value: new THREE.Vector3()}, uTime: {value: 0},
    uRoom: {value: new THREE.Vector4()}, uBoxA: {value: new THREE.Vector3()}, uBoxB: {value: new THREE.Vector3()},
    uLp: vecs(LAMPS), uLc: vecs(LAMPS), uLa: vecs(LAMPS), uLb: vecs(LAMPS), uLd: vecs(LAMPS), uBa: vecs(BEAMS), uBb: vecs(BEAMS), uBs: vecs(BEAMS), uBc: vecs(BEAMS),
    uJa: vecs(JETS), uJb: vecs(JETS), uJc: vecs(JETS), uJd: vecs(JETS), uLampAir: {value: 0.03}, uSunOn: {value: 0},
  };
  const M = {
    air: pass(AIR_FS, U),
    blurX: pass(BLUR_FS, {...depth, uSrc: {value: airA.texture}, uDir: {value: new Int32Array([1, 0])}}),
    blurY: pass(BLUR_FS, {...depth, uSrc: {value: airB.texture}, uDir: {value: new Int32Array([0, 1])}}),
    mirror: pass(MIRROR_FS, {...depth, uScene: {value: scene.texture}, uD0: {value: down[0].texture}, uD1: {value: down[1].texture}, uD2: {value: down[2].texture}, uD3: {value: down[3].texture}, uTan: U.uTan, uCam: U.uCam, uToP: U.uToP, uRoom: U.uRoom}),
    mirX: pass(BLUR_FS, {...depth, uSrc: {value: mirA.texture}, uDir: {value: new Int32Array([1, 0])}}),
    mirY: pass(BLUR_FS, {...depth, uSrc: {value: mirB.texture}, uDir: {value: new Int32Array([0, 1])}}),
    down0: pass(DOWN0_FS, {uScene: {value: scene.texture}, uAirTex: {value: airA.texture}}),
    down: pass(DOWN_FS, {uSrc: {value: null}}),
    up: pass(UP_FS, {uSrc: {value: null}, uSame: {value: null}, uWide: {value: 0.6}}),
    last: pass(LAST_FS, {...depth, uScene: {value: scene.texture}, uAirTex: {value: airA.texture}, uBloom: {value: up[0].texture}, uMirror: {value: mirA.texture}, uLook: {value: new THREE.Vector4(1, 0.08, 0.2, 1)}, uShade: {value: new THREE.Vector3(1, 1, 1)}}),
  };
  function draw(m, target) {
    mesh.material = m;
    renderer.setRenderTarget(target);
    renderer.render(passScene, passCam);
  }

  const size = new THREE.Vector2();
  function resize() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(8, size.x), h = Math.max(8, size.y);
    if (scene.width === w && scene.height === h) return;
    scene.setSize(w, h);
    airA.setSize(w >> 1, h >> 1); airB.setSize(w >> 1, h >> 1);
    mirA.setSize(w >> 1, h >> 1); mirB.setSize(w >> 1, h >> 1);
    down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    up.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }

  // ---- what the air is lit by, gathered each frame
  const look = {exposure: 1, bloom: 0.08, vignette: 0.2, contrast: 1, shade: [1, 1, 1], room: [0, 0, 0, 0], lampAir: 0.03, sun: 0};
  const now = structuredClone(look);
  const m3 = new THREE.Matrix3(), m4 = new THREE.Matrix4(), p = new THREE.Vector3();

  /**
   * @param to   {frame: {x, y, z} the place's axes in the system, eye: [x, y, z] in it, group: its Object3D}
   * @param want the look here (the fields of `look`); it is reached softly
   * @param own  {box: [min, max] | null, room, beams, jets, glows} in the place's metres
   */
  function gather(to, want, own, dt, time) {
    const k = dt > 0 ? 1 - Math.exp(-dt * 2.5) : 1;
    for (const key of Object.keys(look)) {
      const w = want[key] ?? look[key];
      if (Array.isArray(w)) w.forEach((v, i) => { now[key][i] += (v - now[key][i]) * k; });
      else now[key] += (w - now[key]) * k;
    }
    const {x, y, z} = to.frame, e = to.eye;
    U.uToP.value.set(x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]);
    U.uEye.value.set(((e[0] % 9600) + 9600) % 9600, e[1], ((e[2] % 9600) + 9600) % 9600);
    U.uTime.value = time % 3600;
    U.uRoom.value.set(...now.room);
    if (own.box) { U.uBoxA.value.set(own.box[0][0] - e[0], own.box[0][1] - e[1], own.box[0][2] - e[2]); U.uBoxB.value.set(own.box[1][0] - e[0], own.box[1][1] - e[1], own.box[1][2] - e[2]); }
    U.uLampAir.value = now.lampAir;
    U.uSunOn.value = now.sun;

    // Lamps: the ones whose light is nearest to the eyes; the last ones in the row fade out.
    const near = [];
    for (const n of lamps.near) {
      const a = n.s.userData.air;
      let top = n.s; while (top.parent && top.parent.parent) top = top.parent;
      const ours = top === to.group;
      if (a && !ours) continue;            // a lamp of a closed room in another place
      if (a?.unseen) continue;             // it only lights: what glows is among own.glows
      near.push({...n, a, score: n.out + (a && a.room !== own.room ? 6 : 0)});
    }
    // Lamps that are painted into a place and only glow (region/air.mjs): [x, y, z, reach, r, g, b, its room], the place's metres.
    for (const q of own.glows ?? []) {
      const out = Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]) - q[3];
      if (out < 60) near.push({glow: q, a: q[7], score: out + (q[7].room !== own.room ? 6 : 0)});
    }
    near.sort((a, b) => a.score - b.score);
    const edge = near.length > LAMPS ? near[LAMPS].score : 1e9;
    for (let i = 0; i < LAMPS; i++) {
      const n = near[i];
      if (!n || n.score > 160) { U.uLp.value[i].w = 0; break; }
      const g = n.glow;
      if (g) p.set(g[0] - e[0], g[1] - e[1], g[2] - e[2]); else p.set(n.x, n.y, n.z).applyMatrix3(U.uToP.value);
      const reach = g ? g[3] : n.s.distance || 40, fade = Math.max(0, Math.min(1, (edge - n.score) / 3));
      U.uLp.value[i].set(p.x, p.y, p.z, reach);
      const a = n.a;
      if (g) U.uLc.value[i].set(g[4] * fade, g[5] * fade, g[6] * fade, a.cone);
      else {
        // A lamp with no direction is the light of a whole hall, no lamp hangs there: its air must not blind.
        const c = n.s.color, w = (a && !a.dir ? Math.min(n.s.intensity, 2.5) : n.s.intensity) * fade;
        U.uLc.value[i].set(c.r * w, c.g * w, c.b * w, a?.cone ?? 0);
      }
      const A = U.uLa.value[i], B = U.uLb.value[i], ax = a?.dir ?? DOWN;
      U.uLd.value[i].set(ax[0], ax[1], ax[2], 0);
      if (a) { A.set(a.min[0] - e[0], a.min[1] - e[1], a.min[2] - e[2], a.from ?? -0.1); B.set(a.max[0] - e[0], a.max[1] - e[1], a.max[2] - e[2], a.to ?? 0.95); }
      else { A.set(p.x - reach, p.y - reach, p.z - reach, -0.1); B.set(p.x + reach, p.y + reach, p.z + reach, 0.95); }
    }
    // Shafts: [x0, y0, z0, x1, y1, z1, slant x, slant z, soft, foot, r, g, b, strength, blades, speed]
    const far = (q, a, b, c) => Math.hypot(a - e[0], b - e[1], c - e[2]) - q;
    const beams = (own.beams ?? []).map((q) => [far(Math.max(q[3] - q[0], q[4] - q[1]) / 2, (q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2), q]).filter((q) => q[0] < 70).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < BEAMS; i++) {
      const q = beams[i]?.[1];
      if (!q) { U.uBc.value[i].w = 0; break; }
      const f = Math.max(0, Math.min(1, (70 - beams[i][0]) / 15));
      U.uBa.value[i].set(q[0] - e[0], q[1] - e[1], q[2] - e[2], q[9]);
      U.uBb.value[i].set(q[3] - e[0], q[4] - e[1], q[5] - e[2], q[15] ?? 0);
      U.uBs.value[i].set(q[6], q[7], q[8], q[14] ?? 0);
      U.uBc.value[i].set(q[10], q[11], q[12], q[13] * f);
    }
    // Steam: [x, y, z, foot radius, ax, ay, az (axis × length), top radius, r, g, b, density, glow r, g, b, speed]
    const jets = (own.jets ?? []).map((q) => { const l = Math.hypot(q[4], q[5], q[6]); return [far(l / 2, q[0] + q[4] / 2, q[1] + q[5] / 2, q[2] + q[6] / 2) / l, q]; }).filter((q) => q[0] < 45).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < JETS; i++) {
      const q = jets[i]?.[1];
      if (!q) { U.uJb.value[i].w = 0; break; }
      U.uJa.value[i].set(q[0] - e[0], q[1] - e[1], q[2] - e[2], q[3]);
      U.uJb.value[i].set(q[4], q[5], q[6], q[7]);
      U.uJc.value[i].set(q[8], q[9], q[10], q[11] * Math.min(1, (45 - jets[i][0]) / 10));
      U.uJd.value[i].set(q[12], q[13], q[14], q[15]);
    }
  }

  /** Hand the programs of every pass to the card before the first picture needs them (prepare.mjs does it for the world). */
  function prepare() {
    for (const [name, m] of Object.entries(M)) {
      mesh.material = m;
      renderer.setRenderTarget(name === 'last' ? null : airA);
      renderer.compile(passScene, passCam);
    }
    renderer.setRenderTarget(null);
  }

  /** Draw `world` with its air to the screen. */
  function render(world, {after} = {}) {
    renderer.setRenderTarget(scene);
    renderer.render(world, camera);
    after?.();
    finish();
  }
  function finish() {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    U.uTan.value.set(t * camera.aspect, t);
    U.uCam.value.setFromMatrix4(camera.matrixWorld);
    draw(M.air, airA);
    draw(M.blurX, airB);
    draw(M.blurY, airA);
    draw(M.down0, down[0]);
    for (let i = 1; i < down.length; i++) { M.down.uniforms.uSrc.value = down[i - 1].texture; draw(M.down, down[i]); }
    draw(M.mirror, mirA);
    draw(M.mirX, mirB);
    draw(M.mirY, mirA);
    for (let i = up.length - 1; i >= 0; i--) {
      M.up.uniforms.uSrc.value = (i === up.length - 1 ? down[i + 1] : up[i + 1]).texture;
      M.up.uniforms.uSame.value = down[i].texture;
      draw(M.up, up[i]);
    }
    const L = M.last.uniforms;
    L.uLook.value.set(now.exposure, now.bloom, now.vignette, now.contrast);
    L.uShade.value.set(...now.shade);
    draw(M.last, null);
  }

  return {target: scene, render, finish, prepare, gather, resize, now, uniforms: U, materials: M,
    get reversed() { return reversed; }, samples};
}
