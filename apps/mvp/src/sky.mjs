// The sky of the MVP: the planet's atmosphere (single scattering with a
// transmittance table, after Bruneton 2008 / Hillaire 2020, ПВ-038 §2), the
// 2D cloud layer (ПВ-038 §3), the star field and the sun with its glare.
//
// Every builder here works with the camera at the scene origin (floating
// origin, ARCHITECTURE.md): positions of the planet and the clouds are given
// to the GPU as "centre minus camera", computed in f64 on the CPU each frame.
//
// One `createAtmosphere` makes the shared uniforms (sun direction, planet
// centre relative to the camera, the transmittance table, a noise texture);
// the terrain, the clouds, the stars and the belt read them by reference, so
// the main loop sets the sun once and calls `atmosphere.update` once a frame.
import * as THREE from 'three';
import {HAZE_GLSL, HEARTHS, HEARTHS_GLSL, airUniform, hearths, sunThroughHaze} from './game/haze.mjs';

/** The far plane: reversed depth has it at 0 (game/air.mjs). */
const FAR_Z = '#ifdef USE_REVERSED_DEPTH_BUFFER\n#define FAR_Z 0.0\n#else\n#define FAR_Z 0.999999\n#endif\n';
export const SUN_DIR = [0.55, 0.42, 0.72];
/** Sun irradiance in the renderer's units (the sky and ground are scaled by it). */
export const SUN_E = 20.0;

const T_W = 256;
/** Extinction of the city's haze, m⁻¹ (scattering + absorption, as D_BS + D_BA in the shader). */
const DUST_EXT = [1.60e-4, 1.50e-4, 1.92e-4];
const T_H = 64;
// Earth's air (Hillaire 2020): metres⁻¹.
const BR = [5.802e-6, 13.558e-6, 33.1e-6];
const BMS = 3.996e-6;
const BME = 4.40e-6;
const BO = [0.650e-6, 1.881e-6, 0.085e-6];
const HR = 8000;
const HM = 1200;

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** Optical depth (Rayleigh, Mie, ozone) from radius r along cos-zenith mu to the top. */
let DENS = 0.4;
function opticalDepth(r, mu, Rg, Rt, steps = 48) {
  const disc = r * r * (mu * mu - 1) + Rt * Rt;
  const d = Math.max(-r * mu + Math.sqrt(Math.max(disc, 0)), 0);
  let oR = 0, oM = 0, oO = 0;
  const dt = d / steps;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) * dt;
    const ri = Math.sqrt(r * r + t * t + 2 * r * mu * t);
    const h = ri - Rg;
    oR += Math.exp(-h / HR) * dt;
    oM += Math.exp(-h / HM) * dt;
    oO += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * dt;
  }
  return [oR * DENS, oM * DENS, oO * DENS];
}

function transmittanceRGB(r, mu, Rg, Rt) {
  const [oR, oM, oO] = opticalDepth(r, mu, Rg, Rt);
  return [0, 1, 2].map((c) => Math.exp(-(BR[c] * oR + BME * oM + BO[c] * oO)));
}

/** Transmittance from a point at radius r toward cos-zenith mu, with the ground's shadow (CPU, f64). */
export function sunTransmittance(r, mu, Rg, Rt) {
  if (r >= Rt) {
    // Outside: the ray either misses the air or crosses it.
    const b = r * mu;
    const h2 = r * r - b * b;
    if (mu >= 0 || h2 > Rt * Rt) return [1, 1, 1];
    if (h2 < Rg * Rg) return [0, 0, 0];
    // Crosses the shell: twice the path from the tangent point.
    const rt = Math.sqrt(h2);
    const t = transmittanceRGB(rt, 0, Rg, Rt);
    return t.map((x) => x * x);
  }
  const muH = -Math.sqrt(Math.max(0, 1 - (Rg / r) ** 2));
  if (mu < muH - 0.01) return [0, 0, 0];
  const t = transmittanceRGB(r, Math.max(mu, muH), Rg, Rt);
  const s = Math.min(1, Math.max(0, (mu - muH + 0.004) / 0.008));
  return t.map((x) => x * s * s * (3 - 2 * s));
}

function buildTransmittanceLUT(Rg, Rt) {
  const H = Math.sqrt(Rt * Rt - Rg * Rg);
  const data = new Uint16Array(T_W * T_H * 4);
  for (let j = 0; j < T_H; j++) {
    const xr = j / (T_H - 1);
    const rho = H * xr;
    const r = Math.sqrt(rho * rho + Rg * Rg);
    for (let i = 0; i < T_W; i++) {
      const xm = i / (T_W - 1);
      const dmin = Rt - r;
      const dmax = rho + H;
      const d = dmin + xm * (dmax - dmin);
      let mu = d === 0 ? 1 : (H * H - rho * rho - d * d) / (2 * r * d);
      mu = Math.max(-1, Math.min(1, mu));
      const t = transmittanceRGB(r, mu, Rg, Rt);
      const k = (j * T_W + i) * 4;
      data[k] = THREE.DataUtils.toHalfFloat(t[0]);
      data[k + 1] = THREE.DataUtils.toHalfFloat(t[1]);
      data[k + 2] = THREE.DataUtils.toHalfFloat(t[2]);
      data[k + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const tex = new THREE.DataTexture(data, T_W, T_H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

let noiseTex = null;
/** A 64³ tileable value-noise texture: one fetch is one octave of smooth noise. */
export function noiseTexture3D() {
  if (noiseTex) return noiseTex;
  const N = 64;
  const raw = new Float32Array(N * N * N);
  let s = 0x9e3779b9;
  const rnd = () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < raw.length; i++) raw[i] = rnd();
  // One box blur pass so that trilinear filtering reads as smooth noise.
  const data = new Uint8Array(N * N * N);
  const at = (x, y, z) => raw[((z & 63) * N + (y & 63)) * N + (x & 63)];
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 0;
    for (let k = -1; k <= 1; k++) a += at(x + k, y, z) + at(x, y + k, z) + at(x, y, z + k);
    a = (a - 2 * at(x, y, z)) / 7;
    // Stretch the blurred values back toward 0..1.
    data[(z * N + y) * N + x] = Math.max(0, Math.min(255, Math.round(((a - 0.5) * 2.2 + 0.5) * 255)));
  }
  noiseTex = new THREE.Data3DTexture(data, N, N, N);
  noiseTex.format = THREE.RedFormat;
  noiseTex.type = THREE.UnsignedByteType;
  noiseTex.minFilter = noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.wrapS = noiseTex.wrapT = noiseTex.wrapR = THREE.RepeatWrapping;
  noiseTex.unpackAlignment = 1;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

/**
 * GLSL shared by every material that sees the planet's air: uniforms,
 * ray–sphere, the transmittance table and the in-scattering integral.
 */
export const ATMO_GLSL = /* glsl */`
uniform vec3 uPlanetC;      // planet centre relative to the camera, metres
uniform float uRg;          // planet sea-level radius
uniform float uRt;          // top of the air
uniform vec3 uSunDir;       // toward the sun, system frame (unit)
uniform vec3 uSunE;         // sun irradiance
uniform sampler2D uTransLUT;
uniform highp sampler3D uNoise;
uniform vec3 uClearDir;     // the city: clouds thin out around it
uniform float uCloudR;      // radius of the cloud layer
uniform float uCloudCover;  // share of the sky under cloud, 0..1
uniform float uTime;
uniform float uDensity;     // air density against Earth's
uniform float uDust;        // the city's industrial haze, 0..1 (only low and near the city)
#ifndef PI
#define PI 3.141592653589793
#endif
const vec3 A_BR = vec3(5.802e-6, 13.558e-6, 33.1e-6);
const float A_BMS = 3.996e-6;
const float A_BME = 4.40e-6;
const vec3 A_BO = vec3(0.650e-6, 1.881e-6, 0.085e-6);
// The haze over the city (Lorville's warm dust, showcase 22.12): ochre
// scattering, blue absorbed, 1.4 km thick, within ~25 km of the city.
const vec3 D_BS = vec3(1.55e-4, 0.95e-4, 0.42e-4);
const vec3 D_BA = vec3(0.05e-4, 0.55e-4, 1.50e-4);
float aDust(vec3 p, float h) {
  if (uDust <= 0.0) return 0.0;
  float arc = acos(clamp(dot(p, uClearDir) / length(p), -1.0, 1.0)) * uRg;
  return uDust * exp(-max(h, 0.0) / 1400.0) * (1.0 - smoothstep(4500.0, 15000.0, arc));
}

vec2 aSphere(vec3 o, vec3 d, float R) {
  float b = dot(o, d);
  vec3 c = o - b * d;
  float h2 = dot(c, c);
  float R2 = R * R;
  if (h2 > R2) return vec2(-1.0);
  float k = sqrt(R2 - h2);
  return vec2(-b - k, -b + k);
}
vec3 aTransLUT(float r, float mu) {
  float H = sqrt(uRt * uRt - uRg * uRg);
  float rho = sqrt(max(r * r - uRg * uRg, 0.0));
  float disc = r * r * (mu * mu - 1.0) + uRt * uRt;
  float d = max(-r * mu + sqrt(max(disc, 0.0)), 0.0);
  float dmin = uRt - r;
  float dmax = rho + H;
  float xm = clamp((d - dmin) / max(dmax - dmin, 1.0), 0.0, 1.0);
  float xr = clamp(rho / H, 0.0, 1.0);
  return texture(uTransLUT, vec2(0.5 / 256.0 + xm * (255.0 / 256.0), 0.5 / 64.0 + xr * (63.0 / 64.0))).rgb;
}
// Sunlight reaching radius r where the sun stands at cos-zenith mu.
vec3 aSunT(float r, float mu) {
  r = clamp(r, uRg + 1.0, uRt);
  float q = uRg / r;
  float muH = -sqrt(max(1.0 - q * q, 0.0));
  return aTransLUT(r, max(mu, muH)) * smoothstep(muH - 0.004, muH + 0.004, mu);
}
float aPhaseR(float c) { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
float aPhaseM(float c, float g) {
  float g2 = g * g;
  return 3.0 / (8.0 * PI) * ((1.0 - g2) * (1.0 + c * c)) / ((2.0 + g2) * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5));
}
// Light scattered toward the camera along o + d t, t in [t0, t1], and the
// transmittance of that segment. o is relative to the planet centre.
void aScatterJ(vec3 o, vec3 d, float t0, float t1, int n, float jit, out vec3 L, out vec3 T);
void aScatter(vec3 o, vec3 d, float t0, float t1, int n, out vec3 L, out vec3 T) {
  aScatterJ(o, d, t0, t1, n, 0.5, L, T);
}
// Interleaved gradient noise (Jimenez 2014): per-pixel jitter for ray steps.
float aIGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// jit in [0,1): where inside each step the sample sits (0.5 = midpoint).
void aScatterJ(vec3 o, vec3 d, float t0, float t1, int n, float jit, out vec3 L, out vec3 T) {
  L = vec3(0.0);
  T = vec3(1.0);
  if (t1 <= t0) return;
  float c = dot(d, uSunDir);
  float pR = aPhaseR(c);
  float pM = aPhaseM(c, 0.8);
  float tPrev = t0;
  float fn = float(n);
  // Steps crowd near the camera inside the air, near the far end from space
  // (where the air is densest along a downward ray).
  bool inside = t0 <= 0.0;
  for (int i = 0; i < 32; i++) {
    if (i >= n) break;
    float f = (float(i) + 1.0) / fn;
    float g = inside ? f * f : 1.0 - (1.0 - f) * (1.0 - f);
    float tn = t0 + (t1 - t0) * g;
    float ds = tn - tPrev;
    vec3 p = o + d * mix(tPrev, tn, jit);
    tPrev = tn;
    float r = length(p);
    float h = r - uRg;
    float dR = exp(-h / 8000.0) * uDensity;
    float dM = exp(-h / 1200.0) * uDensity;
    float dO = max(0.0, 1.0 - abs(h - 25000.0) / 15000.0) * uDensity;
    float dD = aDust(p, h);
    vec3 ext = A_BR * dR + vec3(A_BME * dM) + A_BO * dO + (D_BS + D_BA) * dD;
    float muS = dot(p, uSunDir) / r;
    vec3 Ts = aSunT(r, muS) * exp(-(D_BS + D_BA) * uDust * 1400.0 * exp(-max(h, 0.0) / 1400.0) / max(muS, 0.08));
    // Single scattering plus a cheap isotropic stand-in for the multiple
    // scattering that keeps twilight and the shadowed air from going black.
    vec3 sc = A_BR * dR + vec3(A_BMS * dM);
    vec3 S = uSunE * ((A_BR * dR * pR + vec3(A_BMS * dM * pM)) * Ts
                      + sc * (0.012 * smoothstep(-0.25, 0.35, muS) * (Ts * 0.6 + 0.4))
                      + D_BS * dD * (aPhaseM(c, 0.6) * Ts + 0.05 * smoothstep(-0.25, 0.35, muS)));
    vec3 Tseg = exp(-ext * ds);
    L += T * (S - S * Tseg) / max(ext, vec3(1e-12));
    T *= Tseg;
  }
}
// Aerial perspective between the camera (scene origin) and a point p given
// relative to the camera.
void aAerialJ(vec3 p, int n, float jit, out vec3 L, out vec3 T);
void aAerial(vec3 p, int n, out vec3 L, out vec3 T) { aAerialJ(p, n, 0.5, L, T); }
void aAerialJ(vec3 p, int n, float jit, out vec3 L, out vec3 T) {
  L = vec3(0.0);
  T = vec3(1.0);
  vec3 o = -uPlanetC;
  float dist = length(p);
  if (dist < 1e-3 || uRt <= 0.0) return;
  vec3 d = p / dist;
  vec2 ta = aSphere(o, d, uRt);
  if (ta.y <= 0.0) return;
  float t0 = max(ta.x, 0.0);
  float t1 = min(ta.y, dist);
  if (t1 <= t0) return;
  aScatterJ(o, d, t0, t1, n, jit, L, T);
}
// Value noise from the 64³ texture with a smoothstep remap of the texel
// position (Quilez): one fetch, but continuous slopes, so bump maps made
// from it have no per-cell facets.
float aNoise(vec3 p) {
  p += 0.5;
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (i + f - 0.5) * (1.0 / 64.0)).r;
}
// The same noise with its exact gradient: x the value, yzw d(value)/dp.
// Bump maps take the slope from here: the hardware filter keeps only 8 bits
// of the weights, so screen-space derivatives of aNoise() close to the eyes
// turn into black and white grain (seen on the real card, 22.12).
vec4 aNoiseD(vec3 p) {
  p += 0.5;
  vec3 fl = floor(p);
  vec3 f = p - fl;
  ivec3 b = ivec3(fl) & 63;
  ivec3 a = (b + 63) & 63;
  vec3 u = f * f * (3.0 - 2.0 * f);
  vec3 du = 6.0 * f * (1.0 - f);
  float v000 = texelFetch(uNoise, a, 0).r;
  float v100 = texelFetch(uNoise, ivec3(b.x, a.y, a.z), 0).r;
  float v010 = texelFetch(uNoise, ivec3(a.x, b.y, a.z), 0).r;
  float v110 = texelFetch(uNoise, ivec3(b.x, b.y, a.z), 0).r;
  float v001 = texelFetch(uNoise, ivec3(a.x, a.y, b.z), 0).r;
  float v101 = texelFetch(uNoise, ivec3(b.x, a.y, b.z), 0).r;
  float v011 = texelFetch(uNoise, ivec3(a.x, b.y, b.z), 0).r;
  float v111 = texelFetch(uNoise, b, 0).r;
  float x00 = mix(v000, v100, u.x), x10 = mix(v010, v110, u.x);
  float x01 = mix(v001, v101, u.x), x11 = mix(v011, v111, u.x);
  float y0 = mix(x00, x10, u.y), y1 = mix(x01, x11, u.y);
  float dx = mix(mix(v100 - v000, v110 - v010, u.y), mix(v101 - v001, v111 - v011, u.y), u.z);
  float dy = mix(x10 - x00, x11 - x01, u.z);
  return vec4(mix(y0, y1, u.z), dx * du.x, dy * du.y, (y1 - y0) * du.z);
}
// The weather: large-scale cloud tendency at a unit direction.
float aWeather(vec3 dir) {
  vec3 p = dir * 3.0;
  return aNoise(p) * 0.5 + aNoise(p * 2.7 + 17.0) * 0.3 + aNoise(p * 7.1 + 41.0) * 0.2;
}
// The cover threshold at a unit direction (thinner around the city).
float aCloudTh(vec3 dir) {
  float arc = acos(clamp(dot(dir, uClearDir), -1.0, 1.0)) * uRg;
  float clear = mix(0.2, 0.0, smoothstep(5000.0, 28000.0, arc));
  return mix(0.60, 0.47, uCloudCover) + clear;
}
// Cloud density 0..1 from the weather w, the threshold th and detail octaves.
float aCloudW(vec3 dir, float w, float th, int octaves) {
  float v = 0.0, a = 0.5, f = 22.0, sum = 0.0;
  for (int i = 0; i < 7; i++) {
    if (i >= octaves) break;
    v += aNoise(dir * f + vec3(float(i) * 13.1)) * a;
    sum += a;
    a *= 0.55;
    f *= 2.37;
  }
  v = sum > 0.0 ? v / sum : 0.5;
  float c = w * 0.62 + v * 0.38;
  return smoothstep(th, th + 0.09, c);
}
// Cloud cover (0..1 density) at unit direction dir; octaves = how much detail.
float aCloud(vec3 dir, int octaves) {
  return aCloudW(dir, aWeather(dir), aCloudTh(dir), octaves);
}
`;

const commonUniforms = (Rg, Rt) => ({
  uPlanetC: {value: new THREE.Vector3()},
  uRg: {value: Rg},
  uRt: {value: Rt},
  uSunDir: {value: new THREE.Vector3(...norm3(SUN_DIR))},
  uSunE: {value: new THREE.Vector3(SUN_E, SUN_E, SUN_E)},
  uTransLUT: {value: buildTransmittanceLUT(Rg, Rt)},
  uNoise: {value: noiseTexture3D()},
  uClearDir: {value: new THREE.Vector3(0, 1, 0)},
  uCloudR: {value: Rg + 6000},
  uCloudCover: {value: 0.35},
  uTime: {value: 0},
});

const FULLSCREEN_VS = /* glsl */`
${FAR_Z}
uniform mat4 uInvProj;
uniform mat4 uCamRot;
varying vec3 vDir;
void main() {
  vec2 c = position.xy;
  // No depth in it: with reversed depth the near plane is not at -1, and the sky would turn upside down.
  vDir = (uCamRot * vec4(c.x * uInvProj[0][0], c.y * uInvProj[1][1], -1.0, 0.0)).xyz;
  gl_Position = vec4(c, FAR_Z, 1.0);
}
`;

function fullscreenTriangle() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e30);
  return g;
}

/**
 * The planet's air. `radius` is the planet's sea-level radius, `top` the
 * height of the air (100 km), `sunDir` toward the sun. Options:
 * `centre` (planet centre in the system frame, default origin), `steps`.
 * Returns {group, uniforms, update(cameraWorld, camera), setSunDirection(v),
 * sunTransmittanceAt(pointWorld), skyBrightness, dispose()}.
 */
export function createAtmosphere(radius, top = 100_000, sunDir = SUN_DIR, opts = {}) {
  // Air density against Earth's: thinner air keeps the ground readable from
  // orbit (Star Citizen's planets read clearer than the physical haze).
  DENS = opts.density ?? 0.4;
  const Rg = radius;
  const Rt = radius + top;
  const centre = opts.centre ?? [0, 0, 0];
  const uniforms = commonUniforms(Rg, Rt);
  uniforms.uDensity = {value: DENS};
  uniforms.uDust = {value: 0};
  uniforms.uSunDir.value.set(...norm3(sunDir));
  const group = new THREE.Group();
  group.name = 'atmosphere';

  // The sky is ray-marched at a reduced resolution into a half-float target
  // (opts.skyScale, default 0.5 per axis) and composited at full resolution
  // behind everything (far depth): the scattering is smooth, so this costs a
  // quarter and looks the same.
  const skyScale = opts.skyScale ?? 0.5;
  const skyRT = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {...uniforms, uInvProj: {value: new THREE.Matrix4()}, uCamRot: {value: new THREE.Matrix4()}},
    vertexShader: FULLSCREEN_VS,
    fragmentShader: /* glsl */`
      ${ATMO_GLSL}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 o = -uPlanetC;
        vec2 ta = aSphere(o, d, uRt);
        if (ta.y <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        float t0 = max(ta.x, 0.0);
        float t1 = ta.y;
        // A little under sea level: coarse terrain chords dip below the sphere.
        vec2 tg = aSphere(o, d, uRg - 300.0);
        if (tg.x > 0.0) {
          // The terrain covers these rays with its own aerial perspective;
          // only near the horizon is the sky needed, for a soft silhouette.
          vec3 hp = o + d * tg.x;
          if (-dot(d, normalize(hp)) > 0.3) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
          t1 = min(t1, tg.x);
        }
        vec3 L, T;
        // More steps from outside the air (long grazing paths at the limb);
        // midpoints, no jitter: at this resolution jitter reads as a checker.
        aScatterJ(o, d, t0, t1, t0 > 0.0 ? ${opts.stepsOut ?? 24} : ${opts.steps ?? 16}, 0.5, L, T);
        gl_FragColor = vec4(L, dot(T, vec3(1.0 / 3.0)));
      }`,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  const skyPassScene = new THREE.Scene();
  const skyPass = new THREE.Mesh(fullscreenTriangle(), skyMat);
  skyPass.frustumCulled = false;
  skyPassScene.add(skyPass);
  const skyPassCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const compMat = new THREE.ShaderMaterial({
    uniforms: {...hearths, uSky: {value: skyRT.texture}, uAir: airUniform, uInvProj: skyMat.uniforms.uInvProj, uCamRot: skyMat.uniforms.uCamRot},
    vertexShader: FULLSCREEN_VS.replace('varying vec3 vDir;', 'varying vec3 vDir; varying vec2 vUv;').replace('void main() {', 'void main() {\n  vUv = position.xy * 0.5 + 0.5;'),
    fragmentShader: /* glsl */`
      ${HAZE_GLSL}
      ${HEARTHS_GLSL}
      uniform sampler2D uSky;
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        vec4 s = texture(uSky, vUv);
        // The city's smog lies in front of the sky.
        vec4 h = mix(airHaze(normalize(vDir) * 1e7), vec4(0.0, 0.0, 0.0, 1.0), smoothstep(3.0, 5.0, uAir[0].w / uAir[1].w));
        // Under it the high haze is darker: the light comes from the sun's side, not from everywhere.
        s.rgb *= mix(1.0, 0.52, clamp(uAir[2].w * 1500.0, 0.0, 1.0) * smoothstep(5.0, 3.0, uAir[0].w / uAir[1].w));
        ${HEARTHS ? `// A high smoke: grey-blue, thinner towards the sun, where the light still comes through warm.
        { vec3 v = normalize(vDir); float c = max(dot(v, uAir[1].xyz), 0.0), l = dot(s.rgb, vec3(0.3, 0.55, 0.15));
          s.rgb = mix(s.rgb, l * uHeSky.rgb, uHeSky.w * (1.0 - 0.75 * c * c * c * c)); }` : ''}
        gl_FragColor = vec4(s.rgb * h.a + h.rgb, s.a * h.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
    blendEquation: THREE.AddEquation,
  });
  const sky = new THREE.Mesh(fullscreenTriangle(), compMat);
  sky.frustumCulled = false;
  sky.renderOrder = -1002;
  sky.name = 'sky';
  const bufSize = new THREE.Vector2();
  sky.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(bufSize);
    const w = Math.max(4, Math.ceil(bufSize.x * skyScale));
    const h = Math.max(4, Math.ceil(bufSize.y * skyScale));
    if (skyRT.width !== w || skyRT.height !== h) skyRT.setSize(w, h);
    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(skyRT);
    renderer.render(skyPassScene, skyPassCam);
    renderer.xr.enabled = prevXr;
    renderer.shadowMap.autoUpdate = prevShadow;
    renderer.setRenderTarget(prevRT);
  };
  group.add(sky);

  // The sun: disc and glare, drawn after the sky; the disc is depth-tested
  // at the far plane (hidden by bodies), the glare is scaled on the CPU by
  // how much of the sun the planet and the moon leave in view.
  const sunMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: uniforms.uSunDir,
      uColor: {value: new THREE.Vector3(1, 1, 1)},
      uGlare: {value: 1},
      uAspect: {value: 16 / 9},
      uDiscR: {value: 0.0047},
      uTanHalf: {value: Math.tan(Math.PI / 6)},
      uSpace: {value: 1},
    },
    vertexShader: /* glsl */`
      ${FAR_Z}
      uniform vec3 uSunDir;
      uniform float uAspect;
      varying vec2 vOff;
      varying float vBehind;
      void main() {
        vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * uSunDir, 0.0);
        vBehind = c.w <= 0.0 ? 1.0 : 0.0;
        vec2 ndc = c.xy / max(c.w, 1e-6);
        float s = 0.9;
        vOff = position.xy * s;
        gl_Position = vec4(ndc + position.xy * s * vec2(1.0 / uAspect, 1.0), FAR_Z, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uGlare;
      uniform float uDiscR;
      uniform float uTanHalf;
      uniform float uSpace;
      varying vec2 vOff;
      varying float vBehind;
      void main() {
        if (vBehind > 0.5) discard;
        // Angle from the sun's centre, radians (small-angle).
        float a = length(vOff) * uTanHalf;
        float disc = smoothstep(uDiscR * 1.15, uDiscR * 0.85, a);
        float glare = uGlare * (0.03 * exp(-a / 0.008) + 0.006 * exp(-a / 0.04) + 0.0015 * exp(-a / 0.2));
        // In space, without air to scatter it, the eye and the canopy still
        // spread the sun: a wide soft halo and four faint spikes.
        float ang = atan(vOff.y, vOff.x);
        float spikes = pow(abs(cos(ang * 2.0)), 90.0) * exp(-a / 0.07) * 0.02 + pow(abs(cos(ang * 2.0 + 0.785)), 160.0) * exp(-a / 0.035) * 0.008;
        glare += uGlare * uSpace * (0.004 * exp(-a / 0.12) + spikes);
        vec3 c = uColor * (disc * 60.0 * step(0.001, uGlare + disc) + glare * 6.0);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
  });
  const sunGeo = new THREE.PlaneGeometry(2, 2);
  sunGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e30);
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.frustumCulled = false;
  sun.renderOrder = -1001;
  sun.name = 'sun';
  group.add(sun);

  const occluders = [{centre, radius: Rg}];
  const state = {skyBrightness: 0, sunColor: [1, 1, 1], sunVisible: 1};
  const sv = uniforms.uSunDir.value;
  const t0 = performance.now();

  function sunVisibility(cam) {
    let vis = 1;
    const s = [sv.x, sv.y, sv.z];
    for (const o of occluders) {
      const rel = [o.centre[0] - cam[0], o.centre[1] - cam[1], o.centre[2] - cam[2]];
      const D = Math.hypot(rel[0], rel[1], rel[2]);
      if (D <= o.radius) return 0;
      const t = rel[0] * s[0] + rel[1] * s[1] + rel[2] * s[2];
      if (t <= 0) continue;
      const b = Math.sqrt(Math.max(0, D * D - t * t));
      const limb = Math.sqrt(D * D - o.radius * o.radius);
      const m = Math.max(0.0047 * limb, 1);
      const x = Math.min(1, Math.max(0, (b - o.radius + m) / (2 * m)));
      vis = Math.min(vis, x * x * (3 - 2 * x));
    }
    return vis;
  }

  return {
    group,
    uniforms,
    sky,
    sun,
    get skyBrightness() { return state.skyBrightness; },
    get sunColor() { return state.sunColor; },
    get sunVisible() { return state.sunVisible; },
    /** The city's haze at the camera (0..1), its sunlight transmittance (rgb) and the mean density below. */
    get dust() { return {k: state.dust ?? 0, T: state.dustT ?? [1, 1, 1], avg: state.dustAvg ?? 1}; },
    /** Add a sphere that can hide the sun (the moon): {centre, radius}. */
    addOccluder(o) { occluders.push(o); },
    setSunDirection(v) { sv.set(...norm3(v)); },
    /** Sunlight colour (0..1 per channel) reaching a system-frame point. */
    sunTransmittanceAt(p) {
      const rel = [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
      const r = Math.hypot(rel[0], rel[1], rel[2]);
      const mu = (rel[0] * sv.x + rel[1] * sv.y + rel[2] * sv.z) / r;
      return sunTransmittance(r, mu, Rg, Rt);
    },
    update(cameraWorld, camera) {
      const c = cameraWorld;
      uniforms.uPlanetC.value.set(centre[0] - c[0], centre[1] - c[1], centre[2] - c[2]);
      uniforms.uTime.value = (performance.now() - t0) / 1000;
      camera.updateMatrixWorld();
      skyMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
      skyMat.uniforms.uCamRot.value.extractRotation(camera.matrixWorld);
      sunMat.uniforms.uAspect.value = camera.aspect ?? 16 / 9;
      sunMat.uniforms.uTanHalf.value = Math.tan(THREE.MathUtils.degToRad(camera.fov ?? 60) / 2);
      // Sun colour at the camera and how bright the sky around it is.
      const rel = [c[0] - centre[0], c[1] - centre[1], c[2] - centre[2]];
      const r = Math.hypot(rel[0], rel[1], rel[2]);
      const mu = (rel[0] * sv.x + rel[1] * sv.y + rel[2] * sv.z) / r;
      const T = sunTransmittance(r, mu, Rg, Rt);
      const vis = sunVisibility(c);
      state.sunVisible = vis;
      state.sunColor = T;
      { const k = sunThroughHaze(); sunMat.uniforms.uColor.value.set(T[0] * k, T[1] * k, T[2] * k); }
      sunMat.uniforms.uGlare.value = vis;
      const h = Math.max(0, r - Rg);
      sunMat.uniforms.uSpace.value = Math.min(1, h / 60000);
      // The city's haze: full low near the city, none in space or far away.
      const cd = uniforms.uClearDir.value;
      const arc = Math.acos(Math.max(-1, Math.min(1, (rel[0] * cd.x + rel[1] * cd.y + rel[2] * cd.z) / r))) * Rg;
      const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      uniforms.uDust.value = (opts.dust ?? 1) * (1 - ss(20000, 60000, h)) * (1 - ss(30000, 80000, arc));
      state.dust = uniforms.uDust.value;
      state.dustT = [0, 1, 2].map((i) => Math.exp(-DUST_EXT[i] * state.dust * 1400 * Math.exp(-h / 1400) / Math.max(mu, 0.08)));
      state.dustAvg = h < 1 ? 1 : 1400 / h * (1 - Math.exp(-h / 1400));
      state.skyBrightness = r < Rt
        ? Math.exp(-h / 8000) * Math.min(1, Math.max(0, (mu + 0.12) / 0.3))
        : 0;
    },
    dispose() {
      sky.geometry.dispose();
      skyPass.geometry.dispose();
      skyMat.dispose();
      compMat.dispose();
      skyRT.dispose();
      sunGeo.dispose();
      sunMat.dispose();
      uniforms.uTransLUT.value.dispose();
    },
  };
}

/**
 * A star field: `count` stars with magnitude-like brightness and a slight
 * colour, plus a faint band; faded by the sky's daylight. Options: count, seed.
 */
export function createStars(atmosphere, opts = {}) {
  const count = opts.count ?? 4500;
  const band = opts.band ?? 5000;
  let s = (opts.seed ?? 7) >>> 0 || 7;
  const rnd = () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  const n = count + band;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  // The band's plane: tilted against the system frame.
  const bn = norm3([0.3, 0.55, -0.78]);
  const bu = norm3([bn[1], -bn[0], 0]);
  const bv = [bn[1] * bu[2] - bn[2] * bu[1], bn[2] * bu[0] - bn[0] * bu[2], bn[0] * bu[1] - bn[1] * bu[0]];
  for (let i = 0; i < n; i++) {
    let d;
    if (i < count) {
      const z = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const q = Math.sqrt(1 - z * z);
      d = [q * Math.cos(a), z, q * Math.sin(a)];
    } else {
      const a = rnd() * Math.PI * 2;
      const off = (rnd() + rnd() + rnd() - 1.5) * 0.16;
      d = norm3([
        bu[0] * Math.cos(a) + bv[0] * Math.sin(a) + bn[0] * off,
        bu[1] * Math.cos(a) + bv[1] * Math.sin(a) + bn[1] * off,
        bu[2] * Math.cos(a) + bv[2] * Math.sin(a) + bn[2] * off,
      ]);
    }
    pos.set(d, i * 3);
    // Magnitude: many faint, few bright (N(<m) ~ 10^(0.45 m)).
    const m = i < count ? Math.log10(1 + rnd() * (10 ** (0.45 * 6.5) - 1)) / 0.45 : 6 + rnd() * 1.5;
    // Brightness ∝ 10^(-0.4 m), lifted at the faint end so the field reads
    // on an 8-bit screen (as Star Citizen's skies do).
    const b = 0.07 + 1.4 * 10 ** (-0.4 * (m - 1.0));
    const t = rnd();
    const c = t < 0.15 ? [0.75, 0.85, 1.0] : t < 0.7 ? [1, 1, 1] : t < 0.9 ? [1, 0.92, 0.78] : [1, 0.75, 0.55];
    const k = Math.min(3.0, b) * (i < count ? 1 : 0.6);
    col.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
    size[i] = i < count ? 1.6 + Math.max(0, 3.2 - m) * 0.9 : 1.4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e30);
  const mat = new THREE.ShaderMaterial({
    uniforms: {uFade: {value: 1}, uScale: {value: 1}},
    vertexShader: /* glsl */`
      ${FAR_Z}
      attribute float aSize;
      attribute vec3 color;
      uniform float uScale;
      varying vec3 vCol;
      void main() {
        vCol = color;
        vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * position, 0.0);
        gl_Position = vec4(c.xy, c.w * FAR_Z, c.w);
        gl_PointSize = aSize * uScale;
      }`,
    fragmentShader: /* glsl */`
      uniform float uFade;
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float a = exp(-dot(q, q) * 3.0);
        gl_FragColor = vec4(vCol * a * uFade, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = -1003;
  points.name = 'stars';
  // The glow of the band: unresolved stars and dust lanes, very faint,
  // brighter toward the galaxy's core (one sphere drawn at infinity).
  const glowMat = new THREE.ShaderMaterial({
    uniforms: {uFade: mat.uniforms.uFade, uN: {value: new THREE.Vector3(...bn)}, uU: {value: new THREE.Vector3(...bu)}, uK: {value: opts.bandGlow ?? 0.05}},
    vertexShader: /* glsl */`
      ${FAR_Z}
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * position, 0.0);
        gl_Position = vec4(c.xy, c.w * FAR_Z, c.w);
      }`,
    fragmentShader: /* glsl */`
      uniform float uFade; uniform vec3 uN; uniform vec3 uU; uniform float uK;
      varying vec3 vDir;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p *= 2.07; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vDir);
        float x = dot(d, uN);
        float core = 0.5 + 0.5 * dot(normalize(d - uN * x), uU);
        float w = 0.1 + 0.07 * core;
        float band = exp(-x * x / (w * w));
        float clump = fbm(d * 7.0);
        float lane = exp(-pow((x - 0.012 + (fbm(d * 3.0) - 0.5) * 0.05) / 0.022, 2.0)) * smoothstep(0.3, 0.9, core);
        float b = band * (0.35 + 1.1 * clump * clump) * (0.35 + 0.9 * core * core) * (1.0 - 0.75 * lane);
        vec3 col = mix(vec3(0.62, 0.7, 0.95), vec3(1.0, 0.86, 0.68), core * core);
        gl_FragColor = vec4(col * b * uK * uFade, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
  });
  const glowGeo = new THREE.SphereGeometry(1, 64, 32);
  glowGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e30);
  const glowBand = new THREE.Mesh(glowGeo, glowMat);
  glowBand.frustumCulled = false;
  glowBand.renderOrder = -1004;
  glowBand.name = 'milky-way';
  const group = new THREE.Group();
  group.name = 'stars';
  group.add(glowBand, points);
  return {
    group,
    update(cameraWorld, camera) {
      const day = atmosphere ? atmosphere.skyBrightness : 0;
      mat.uniforms.uFade.value = Math.max(0, 1 - 1.15 * day);
      // Point sizes are in pixels of a 1080-line frame.
      mat.uniforms.uScale.value = Math.max(0.5, (opts.lines ?? 1080) / 1080);
    },
    dispose() { g.dispose(); mat.dispose(); glowGeo.dispose(); glowMat.dispose(); },
  };
}

/** Cube-sphere shell geometry (unit radius), `n` quads per face edge. */
function cubeSphereShell(n) {
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const pos = [];
  const idx = [];
  for (const [N, U, V] of faces) {
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const v = (j / n) * 2 - 1;
      const d = spherify([N[0] + u * U[0] + v * V[0], N[1] + u * U[1] + v * V[1], N[2] + u * U[2] + v * V[2]]);
      pos.push(d[0], d[1], d[2]);
    }
    const cr = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const flip = cr[0] * N[0] + cr[1] * N[1] + cr[2] * N[2] < 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = base + j * (n + 1) + i;
      const b = a + 1;
      const c = a + n + 1;
      const d = c + 1;
      if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** The cube-to-sphere map that keeps cells nearly equal (spherified cube). */
export function spherify(p) {
  const [x, y, z] = p;
  const x2 = x * x, y2 = y * y, z2 = z * z;
  return [
    x * Math.sqrt(Math.max(0, 1 - y2 / 2 - z2 / 2 + (y2 * z2) / 3)),
    y * Math.sqrt(Math.max(0, 1 - z2 / 2 - x2 / 2 + (z2 * x2) / 3)),
    z * Math.sqrt(Math.max(0, 1 - x2 / 2 - y2 / 2 + (x2 * y2) / 3)),
  ];
}

/**
 * The 2D cloud layer at `height` (6 km) over the planet, procedural in the
 * shader, ~35 % cover, thinner over the city. Seen from below and above.
 */
export function createClouds(atmosphere, opts = {}) {
  const u = atmosphere.uniforms;
  const height = opts.height ?? 6000;
  u.uCloudR.value = u.uRg.value + height;
  if (opts.cover != null) u.uCloudCover.value = opts.cover;
  const R = u.uCloudR.value;
  const geo = cubeSphereShell(opts.segments ?? 48);
  // Vertices stay on the unit sphere; the radius goes into the scale so the
  // shell keeps its local coordinates small.
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.01);
  const mat = new THREE.ShaderMaterial({
    uniforms: {...u, uRadius: {value: R}, uAir: airUniform},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${ATMO_GLSL}
      uniform float uRadius;
      varying vec3 vDir;
      varying vec3 vIn;
      varying vec3 vTr;
      varying vec3 vSunT;
      varying float vBelow;
      varying vec3 vView;
      varying vec2 vWT;
      void main() {
        vDir = position;
        vWT = vec2(aWeather(position), aCloudTh(position));
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vView = wp.xyz;
        aAerial(wp.xyz, 8, vIn, vTr);
        vSunT = aSunT(uRadius, dot(position, uSunDir));
        vBelow = length(uPlanetC) < uRadius ? 1.0 : 0.0;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${ATMO_GLSL}
      ${HAZE_GLSL}
      varying vec3 vDir;
      varying vec3 vIn;
      varying vec3 vTr;
      varying vec3 vSunT;
      varying float vBelow;
      varying vec3 vView;
      varying vec2 vWT;
      void main() {
        // Clear sky where even full detail cannot reach the threshold.
        if (vWT.x * 0.62 + 0.38 * 0.8 < vWT.y) discard;
        #include <logdepthbuf_fragment>
        vec3 dir = normalize(vDir);
        float dist = length(vView);
        // Fewer octaves far away: they would only alias.
        int oct = dist < 60000.0 ? 6 : dist < 400000.0 ? 5 : 4;
        float c = aCloudW(dir, vWT.x, vWT.y, oct);
        if (c < 0.01) discard;
        vec3 v = vView / dist;
        float cs = dot(v, uSunDir);
        float muS = dot(dir, uSunDir);
        float lit = smoothstep(-0.12, 0.2, muS);
        // Thick parts are darker from below; a silver edge toward the sun.
        float thick = smoothstep(0.35, 1.0, c);
        float under = vBelow > 0.5 ? mix(0.95, 0.42, thick) : mix(1.0, 0.82, thick * (1.0 - max(muS, 0.0)));
        float phase = 0.55 + 0.9 * aPhaseM(cs, 0.55) * 4.0 * PI * 0.25;
        vec3 sun = uSunE * vSunT * max(muS * 0.6 + 0.4, 0.0) * lit * phase * under / PI;
        vec3 amb = uSunE * vec3(0.10, 0.13, 0.19) * 0.12 * smoothstep(-0.25, 0.3, muS);
        vec3 col = 0.92 * (sun + amb);
        vec4 hz = airHaze(vView);
        col = (col * vTr + vIn) * hz.a + hz.rgb;
        gl_FragColor = vec4(col, c * 0.96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1000;
  mesh.scale.setScalar(R);
  mesh.name = 'clouds';
  const centre = opts.centre ?? [0, 0, 0];
  const group = new THREE.Group();
  group.name = 'clouds';
  group.add(mesh);
  return {
    group,
    mesh,
    update(cameraWorld) {
      mesh.position.set(centre[0] - cameraWorld[0], centre[1] - cameraWorld[1], centre[2] - cameraWorld[2]);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
