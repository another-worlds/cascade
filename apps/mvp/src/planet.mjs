// The planet and the moon: cube-sphere quadtree terrain (chunked LOD, after
// Ulrich 2002 / Strugar's CDLOD, ПВ-038 §1) fed by the core's height
// function, coloured from the core's surface classes, with the planet's air
// as aerial perspective and sun transmittance in the same shader.
//
// Precision (ARCHITECTURE.md, floating origin): every chunk keeps its
// vertices in f32 relative to its own centre, computed in f64; each frame the
// chunk mesh is placed at (chunk centre − camera) computed in f64. With the
// camera at the scene origin this holds to millimetres at 1 m above ground at
// 1 000 km from the planet centre.
//
// Usage: const planet = createBody(world, 0, {atmosphere});
//        scene.add(planet.group); every frame: planet.update(cameraWorld, camera).
import * as THREE from 'three';
import {ATMO_GLSL, spherify, noiseTexture3D} from './sky.mjs';
import {SHADOW_GLSL, shadowUniforms} from './game/shadows.mjs';
import {HAZE_GLSL, airUniform} from './game/haze.mjs';
import {REGOLITH_GLSL, regolithTexture} from './regolith.mjs';

export {createAtmosphere, createClouds, createStars, SUN_DIR, sunTransmittance} from './sky.mjs';
export {createBelt, createBelt as createBeltField} from './belt.mjs';

// Each face: outward normal N and axes U, V with U × V = N, so the grid
// (i along U, j along V) winds counter-clockwise seen from outside.
const FACES = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];

const C = {WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4, SNOW: 5, CITY: 6, REGOLITH: 7, ICE: 8};

// --- small f64 noise for per-vertex colour --------------------------------
function hash3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, z, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  const h = (a, b, c) => hash3(ix + a, iy + b, iz + c, s);
  return l(
    l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy),
    l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy),
    fz,
  );
}
function fbm(x, y, z, oct, s) {
  let v = 0, a = 0.5, f = 1, sum = 0;
  for (let i = 0; i < oct; i++) {
    v += vnoise(x * f, y * f, z * f, s + i * 7) * a;
    sum += a; a *= 0.5; f *= 2.03;
  }
  return v / sum;
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Band-limit a noise value of feature size S to a vertex spacing sp: detail
// smaller than about two vertex steps fades to its mean (no sparkle).
const bl = (v, S, sp) => 0.5 + (v - 0.5) * (1 - sstep(S / 4, S / 2, sp));

// Albedo palettes, linear.
const PAL = {
  waterShallow: [0.020, 0.115, 0.125],
  waterMid: [0.008, 0.040, 0.070],
  waterDeep: [0.003, 0.012, 0.034],
  sand: [0.34, 0.31, 0.22],
  grass: [0.055, 0.12, 0.028],
  grassDry: [0.13, 0.13, 0.05],
  field: [0.10, 0.15, 0.04],
  forest: [0.036, 0.088, 0.026],
  forestBlue: [0.030, 0.078, 0.036],
  rock: [0.10, 0.095, 0.085],
  rockRed: [0.13, 0.10, 0.075],
  snow: [0.78, 0.81, 0.86],
  city: [0.026, 0.026, 0.028],
  regolith: [0.125, 0.12, 0.112],
  mare: [0.06, 0.06, 0.063],
  ice: [0.42, 0.50, 0.58],
};

/** Albedo of a planet vertex. p: body-relative position (m), d: unit dir, slope: dot(n, up). */
function planetAlbedo(cls, h, slope, d, R, sp) {
  const x = d[0] * R, y = d[1] * R, z = d[2] * R;
  const big = fbm(d[0] * 9, d[1] * 9, d[2] * 9, 3, 11); // ~100 km regions
  const mid = bl(vnoise(x / 9000, y / 9000, z / 9000, 23), 9000, sp);
  const small = bl(vnoise(x / 700, y / 700, z / 700, 31), 700, sp);
  let c;
  switch (cls) {
    case C.WATER: {
      const depth = -h;
      c = depth < 40 ? mix3(PAL.waterShallow, PAL.waterMid, sstep(0, 40, depth))
        : mix3(PAL.waterMid, PAL.waterDeep, sstep(40, 1500, depth));
      break;
    }
    case C.SAND: c = mix3(PAL.sand, PAL.grassDry, 0.3 + mid * 0.4); break;
    case C.GRASS: {
      c = mix3(PAL.grass, PAL.grassDry, sstep(0.4, 0.8, big) * 0.6);
      // Patchwork of fields at a few hundred metres.
      const f = bl(vnoise(x / 260, y / 260, z / 260, 41), 260, sp);
      c = mix3(c, PAL.field, sstep(0.55, 0.7, f) * 0.6 * (1 - sstep(400, 900, h)));
      c = mix3(c, PAL.grassDry, sstep(0.7, 0.85, small) * 0.4);
      break;
    }
    case C.FOREST:
      c = mix3(PAL.forest, PAL.forestBlue, big);
      c = mix3(c, PAL.grass, sstep(0.65, 0.9, small) * 0.35);
      break;
    case C.ROCK:
      c = mix3(PAL.rock, PAL.rockRed, sstep(0.4, 0.8, big) * 0.7);
      c = mix3(c, [0.16, 0.15, 0.14], mid * 0.5);
      break;
    case C.SNOW: c = mix3(PAL.snow, [0.62, 0.65, 0.70], (1 - slope) * 2.5 * mid); break;
    case C.CITY: c = mix3(PAL.city, [0.038, 0.035, 0.032], small); break;
    default: c = PAL.grass;
  }
  // Steep land shows rock.
  if (cls !== C.WATER && cls !== C.CITY) {
    const rocky = sstep(0.9, 0.72, slope);
    if (rocky > 0) c = mix3(c, cls === C.SNOW ? [0.30, 0.30, 0.31] : PAL.rock, rocky);
    // Two hundred years of works round the city: slag and ash lie on the land in
    // long uneven tongues, or the core's rings of bare ground and grass show from
    // the air as a plate (showcase stage 9).
    const off = Math.hypot(x - 2600, z + 1800);
    if (y > 0 && off < 42000) {
      const w1 = vnoise(x / 9000, y / 9000, z / 9000, 91), w2 = vnoise(x / 3100, y / 3100, z / 3100, 93);
      const ash = 1 - sstep(12500, 27000, off + 21000 * (w1 - 0.5) + 6000 * (w2 - 0.5));
      if (ash > 0) c = mix3(c, mix3([0.052, 0.045, 0.038], [0.098, 0.080, 0.060], bl(vnoise(x / 900, y / 900, z / 900, 95), 900, sp) * 0.6 + w2 * 0.4), ash * 0.94);
    }
  }
  return c;
}

function moonAlbedo(cls, h, slope, d, R, sp) {
  const x = d[0] * R, y = d[1] * R, z = d[2] * R;
  const maria = fbm(d[0] * 2.2, d[1] * 2.2, d[2] * 2.2, 4, 77);
  const mid = bl(vnoise(x / 6000, y / 6000, z / 6000, 79), 6000, sp);
  const small = bl(vnoise(x / 600, y / 600, z / 600, 83), 600, sp);
  if (cls === C.ICE) return mix3(PAL.ice, [0.55, 0.62, 0.70], small);
  let c = mix3(PAL.regolith, PAL.mare, sstep(0.48, 0.62, maria));
  // Crater floors darker, rims and highlands brighter.
  c = mix3(c, [0.075, 0.074, 0.072], sstep(-150, -900, h) * 0.6);
  c = mix3(c, [0.17, 0.165, 0.158], sstep(150, 700, h) * 0.6);
  c = mix3(c, [0.15, 0.146, 0.14], mid * 0.35);
  c = mix3(c, [0.095, 0.093, 0.09], small * 0.3);
  c = mix3(c, [0.07, 0.069, 0.067], sstep(0.92, 0.7, slope) * 0.5);
  return c;
}

const TERRAIN_VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
${ATMO_GLSL}
uniform vec3 uBodyC;       // body centre relative to the camera
uniform float uOwnAir;     // 1: the body has the air (planet), 0: airless
attribute vec3 color;
attribute vec4 aSurf;      // water, relief weight, city, skirt
varying vec3 vCol;
varying vec4 vSurf;
varying vec3 vN;
varying vec3 vUp;
varying vec3 vView;
varying vec3 vIn;
varying vec3 vTr;
varying vec3 vSunT;
varying float vShadow;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vView = wp.xyz;
  vCol = color;
  vSurf = aSurf;
  vN = normalize(mat3(modelMatrix) * normal);
  vec3 bp = wp.xyz - uBodyC;
  float r = length(bp);
  vUp = bp / r;
  aAerial(wp.xyz, 6, vIn, vTr);
  vShadow = 1.0;
  if (uOwnAir > 0.5) {
    float mu = dot(vUp, uSunDir);
    vSunT = aSunT(r, mu);
    // Cloud shadow: the cloud above along the sun ray (coarse octaves).
    vec3 q = normalize(bp + uSunDir * ((uCloudR - r) / max(mu, 0.12)));
    vShadow = 1.0 - 0.55 * aCloud(q, 0) * smoothstep(-0.05, 0.1, mu);
  } else {
    vSunT = vec3(1.0);
  }
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`;

const TERRAIN_FS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
${ATMO_GLSL}
${SHADOW_GLSL}
${REGOLITH_GLSL}
uniform vec3 uBodyC;
uniform float uOwnAir;
uniform vec3 uCamMod;      // camera position modulo 1024 m (system frame)
uniform float uDebug;      // 1: albedo only, 2: shading only
uniform float uLocalSun;   // the sun's share where the eyes are (softer in the city)
uniform vec3 uLocalAmb;    // the sky fill's tint there (warmer in the city)
uniform float uShine;      // how much of the planet's light the eyes take in a hill's shade
${HAZE_GLSL}
uniform float uPxK;        // pixels per radian of the view (lines / 2 tan(fov/2))
uniform mat4 uCutM;        // the scene to the frame of the place that stands in a cut
uniform vec4 uCut;         // the cut in that frame: x0, z0, x1, z1 (empty: none)
uniform vec4 uCut2;        // and another one
uniform float uUnder;      // round a place with rooms under its yard: no skirts hang into them, metres
varying vec3 vCol;
varying vec4 vSurf;
varying vec3 vN;
varying vec3 vUp;
varying vec3 vView;
varying vec3 vIn;
varying vec3 vTr;
varying vec3 vSunT;
varying float vShadow;
// Tileable detail noise around the camera: p is (world mod 1024 m).
float dn(vec3 p, float metres) { return aNoise(p / metres); }
void main() {
  // Under the port's body no ground is drawn: its shafts and halls go down there.
  vec3 cutL = (uCutM * vec4(vView, 1.0)).xyz; vec2 cutP = cutL.xz;
  if (cutL.y < -0.25 && dot(cutP, cutP) < uUnder * uUnder) discard;
  if (cutP.x > uCut.x && cutP.x < uCut.z && cutP.y > uCut.y && cutP.y < uCut.w) discard;
  if (cutP.x > uCut2.x && cutP.x < uCut2.z && cutP.y > uCut2.y && cutP.y < uCut2.w) discard;
  #include <logdepthbuf_fragment>
  float dist = length(vView);
  vec3 V = -vView / dist;
  vec3 up = normalize(vUp);
  vec3 N = normalize(vN);
  vec3 L = uSunDir;
  float water = smoothstep(0.35, 0.65, vSurf.x);
  float city = vSurf.z;
  vec3 alb = vCol;
  // Detail near the camera (fades out by 3 km): metre-scale variation.
  vec3 dp = vView + uCamMod;
  vec3 dpx = dFdx(vView), dpy = dFdy(vView);
  float near = 1.0 - smoothstep(300.0, 3000.0, dist);
  if (uOwnAir > 0.5 && near > 0.0 && water < 0.99) {
    float n = dn(dp, 1.0) * 0.4 + dn(dp, 8.0) * 0.6;
    alb *= mix(1.0, 0.72 + 0.56 * n, near * (1.0 - water));
  }
  // Concrete slabs on city ground near the camera (4 m, the sense of scale).
  if (city > 0.5 && near > 0.0) {
    vec2 g = abs(fract(dp.xz / 4.0) - 0.5);
    float fw = max(fwidth(dp.x), fwidth(dp.z)) / 4.0;
    float seam = 1.0 - smoothstep(0.5 - fw * 1.5 - 0.004, 0.5 - 0.004, max(g.x, g.y));
    alb *= mix(1.0, mix(0.82, 1.0, seam), near * (1.0 - smoothstep(0.08, 0.3, fw)));
  }
  // Mid-scale variation from the body direction (visible from flight).
  vec3 bd = vView - uBodyC;
  float midf = smoothstep(200.0, 2000.0, dist) * (1.0 - smoothstep(150000.0, 600000.0, dist));
  if (midf > 0.0) {
    vec3 q = bd * (1.0 / 1500.0);
    float m = aNoise(q);
    alb *= mix(1.0, 0.8 + 0.4 * m, midf * (1.0 - water));
  }
  float muS = dot(up, L);
  // From afar the relief is a few per cent of slope: exaggerate the shading
  // normal so ridges and valleys read from flight and orbit.
  float ex = mix(1.0, 3.5, smoothstep(3000.0, 120000.0, dist));
  N = normalize(up + (N - up) * ex);
  // Detail relief as a bump with the noise's exact gradient (aNoiseD): octaves
  // from the pixel footprint up. Up close the ground needs them from half a
  // metre to about a hundred, where the mesh (the core's height) takes over.
  float relief = vSurf.y;
  // Skirts (vSurf.w > 0) take no bump: they would show as seams.
  float bumpK = (1.0 - step(1e-5, vSurf.w)) * (1.0 - water) * (1.0 - city);
  if (uDebug > 3.5) bumpK = 0.0;
  if (bumpK > 0.01) {
    // Metres per pixel along the ground: longer where the view grazes it.
    float fp = dist / uPxK / pow(max(abs(dot(V, up)), 0.05), 0.7);
    // On the moon the regolith map (below) carries everything under 32 m.
    float lod = log2(max(fp * 10.0, uOwnAir > 0.5 ? 0.5 : 32.0));
    float S0 = exp2(floor(lod));
    float fade = fract(lod);
    // Height in metres (amplitude grows with the octave size), continuous
    // across the distance bands where S0 doubles.
    float H = 0.0;
    vec3 G = vec3(0.0);
    float S = S0;
    float Smax = max(S0 * 16.0, 64.0);
    for (int i = 0; i < 8; i++) {
      if (S > Smax * 1.01) break;
      // Small octaves tile with the camera's 1024 m cell (precise), big ones
      // read the body-fixed position. The offset follows the octave's size,
      // not its index, so an octave keeps its pattern when the bands shift.
      float w = i == 0 ? 1.0 - fade : (S >= Smax * 0.99 && Smax > 64.5 ? fade : 1.0);
      // Below eight metres the relief is softer: dust, not stones.
      w *= mix(0.3, 1.0, smoothstep(0.5, 8.0, S));
      vec4 n = aNoiseD((S <= 16.0 ? dp : bd) / S + vec3(log2(S) * 7.31));
      H += (n.x - 0.5) * S * w;
      G += n.yzw * w;
      S *= 2.0;
    }
    float amp = mix(0.035, 0.16, relief) * bumpK;
    // The part of the slope along the surface; never more than ~37°.
    vec3 grad = (G - N * dot(N, G)) * amp;
    float gl = length(grad);
    if (gl > 0.75) grad *= 0.75 / gl;
    if (uOwnAir < 0.5 && dist < 60000.0) {
      // Regolith: craters and stones of a 16 m tile, the same at 128 m and 1 km for the larger ones.
      vec3 w = pow(abs(up), vec3(6.0)); w /= w.x + w.y + w.z;
      vec3 g = vec3(0.0);
      float far = 1.0 - smoothstep(4000.0, 12000.0, dist);
      vec3 g2 = vec3(0.0);
      float b1 = regolith(dp / 16.0, dpx / 16.0, dpy / 16.0, w, 0.5 * far, g);
      float b2 = regolith(dp.yzx / 128.0 + 0.37, dpx.yzx / 128.0, dpy.yzx / 128.0, w.yzx, 0.5 * far, g2);
      g += g2.zxy;
      // The kilometre tile: what a pilot sees from the approach.
      vec3 g3 = vec3(0.0);
      float mid = smoothstep(150.0, 1500.0, dist) * (1.0 - smoothstep(30000.0, 60000.0, dist));
      float b3 = regolith(dp.zxy / 1024.0 + 0.71, dpx.zxy / 1024.0, dpy.zxy / 1024.0, w.zxy, 0.5 * mid, g3);
      g += g3.yzx;
      grad += (g - N * dot(N, g)) * bumpK;
      // Along the ground one sees the slopes that face the eyes: less contrast.
      grad *= mix(0.3, 1.0, smoothstep(0.0, 0.22, abs(dot(V, up))));
      alb *= 1.0 + (b1 * 0.9 + b2 * 0.7) * far + b3 * 0.7 * mid;
    }
    N = normalize(N - grad);
    alb *= 1.0 + clamp(H / max(S0, 8.0) * 0.12, -0.2, 0.2) * relief * bumpK;
  }
  // Grazing views (the limb, the far horizon): aerial perspective per pixel,
  // the per-vertex one bands across the long far triangles.
  vec3 apIn = vIn, apTr = vTr;
  // The city's ground stands in the same smog as the masses on it
  // (game/haze.mjs), or it shines like sand between them.
  float inSmog = smoothstep(1500.0, 300.0, uAir[0].w);
  float lid = smoothstep(1500.0, 4000.0, uAir[0].w) * smoothstep(23000.0, 7500.0, length(bd.xz - vec2(1800.0, -1200.0)) + 13000.0 * (aNoise(bd / 6100.0) - 0.5) + 3600.0 * (aNoise(bd / 1700.0) - 0.5)) * step(0.0, bd.y);
  vec4 lidH = vec4(0.0, 0.0, 0.0, 1.0);
  if (uOwnAir > 0.5 && lid > 0.0) {
    // From above the sun lies on the smog itself.
    lidH = airHaze(vView);
    // Slow banks of smoke in it: the smog over a working city is not one even sheet.
    float bank = aNoise(bd / 760.0) * 0.6 + aNoise(bd / 260.0) * 0.4;
    lidH.rgb *= mix(vec3(1.0), vec3(0.86, 0.77, 0.66), smoothstep(2500.0, 9000.0, uAir[0].w)) * (0.72 + 0.62 * bank);
    lidH.a = mix(lidH.a, sqrt(lidH.a), smoothstep(0.55, 0.25, bank));
    lidH = mix(vec4(0.0, 0.0, 0.0, 1.0), lidH, lid);
  }
  if (uOwnAir > 0.5 && max(city, inSmog) > 0.0) {
    vec4 h = airHaze(vView);
    float k = max(city * (1.0 - smoothstep(9000.0, 20000.0, dist)) * (1.0 - lid), inSmog);
    apTr = mix(apTr, vec3(h.a), k);
    apIn = mix(apIn, h.rgb, k);
  }
  if (dist > 15000.0 && abs(dot(V, up)) < 0.3) {
    vec3 L2, T2;
    aAerialJ(vView, 14, 0.35 + 0.3 * aIGN(gl_FragCoord.xy), L2, T2);
    float k = smoothstep(0.3, 0.2, abs(dot(V, up))) * smoothstep(15000.0, 30000.0, dist);
    apIn = mix(apIn, L2, k);
    apTr = mix(apTr, T2, k);
  }
  float sh = dot(N, L) > 0.0 || uOwnAir > 0.5 ? sunShadowAt(vView, up) : 1.0;
  vec3 col;
  if (uOwnAir > 0.5) {
    // Water: flat sea with small waves near the camera, sun glint, fresnel sky.
    if (water > 0.0) {
      vec3 wn = up;
      float wv = 1.0 - smoothstep(200.0, 4000.0, dist);
      if (wv > 0.0) {
        vec3 wp = dp + vec3(uTime * 0.6, 0.0, uTime * 0.4);
        float a = aNoise(wp / 3.0) - aNoise(wp / 3.0 + vec3(0.37, 0.0, 0.0));
        float b = aNoise(wp / 3.0) - aNoise(wp / 3.0 + vec3(0.0, 0.0, 0.37));
        wn = normalize(up + vec3(a, 0.0, b) * 0.6 * wv);
      }
      N = normalize(mix(N, wn, water));
    }
    float ndl = max(dot(N, L), 0.0);
    vec3 sunL = uSunE * vSunT * vShadow * uLocalSun * sh;
    float day = smoothstep(-0.25, 0.35, muS);
    vec3 amb = uSunE * vec3(0.040, 0.062, 0.105) * uLocalAmb * day * (0.55 + 0.45 * dot(N, up));
    col = alb * (sunL * ndl + amb) / PI;
    if (water > 0.0) {
      vec3 H = normalize(L + V);
      float nh = max(dot(N, H), 0.0);
      float nv = max(dot(N, V), 1e-3);
      float rough = mix(0.035, 0.11, smoothstep(2000.0, 200000.0, dist));
      float a2 = rough * rough;
      float dd = nh * nh * (a2 - 1.0) + 1.0;
      float D = a2 / (PI * dd * dd);
      float F = 0.02 + 0.98 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
      float spec = D * F * ndl / (4.0 * nv * max(ndl, 1e-3) + 1e-3) * ndl;
      float Fv = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
      vec3 skyRefl = uSunE * vec3(0.028, 0.058, 0.115) * day / PI;
      vec3 wcol = col * (1.0 - Fv) + skyRefl * Fv + sunL * spec * 0.9;
      col = mix(col, wcol, water);
    }
    // Strings of lamps along the ways between the blocks, each with its patch of light: the smog never lets the day down here.
    if (city > 0.5 && dist < 6000.0) {
      vec2 g = bd.xz, st = vec2(190.0, 26.0);
      vec3 lampL = vec3(0.0);
      for (int a = 0; a < 2; a++) {
        vec2 q = a == 0 ? g : g.yx + 71.0;
        float row = floor(q.x / st.x), h1 = fract(sin(row * 12.9898 + float(a) * 4.1) * 43758.5453);
        float x = q.x - (row + 0.25 + 0.5 * h1) * st.x, k2 = floor(q.y / st.y), y = q.y - (k2 + 0.5) * st.y;
        float on = step(0.22, fract(sin(dot(vec2(row, k2), vec2(41.3, 289.1))) * 24634.63)), r2 = x * x + y * y;
        float fw = max(fwidth(q.x), fwidth(q.y)), w = max(0.5, fw * 0.7);
        vec3 tint = fract(h1 * 7.0) < 0.25 ? vec3(0.62, 0.84, 1.0) : vec3(1.0, 0.56, 0.22);
        lampL += tint * on * (6.0 * exp(-r2 / (w * w)) * min(1.0, 0.5 / (w * w)) + 0.10 / ((1.0 + r2 / 40.0) * (1.0 + r2 / 40.0)));
      }
      col += lampL * city * smoothstep(6000.0, 3000.0, dist);
    }
    // City lights on the dark side.
    float night = smoothstep(0.02, -0.12, muS);
    if (city > 0.01 && night > 0.0) {
      float g = aNoise(dp / 7.0) * aNoise(bd / 90.0 + 3.0);
      float lights = smoothstep(0.18, 0.45, g) + 0.25;
      col += vec3(1.0, 0.62, 0.28) * 0.9 * lights * city * night;
    }
  } else {
    // Airless: lunar-Lambert (flat-looking disc), black sky, faint planetshine.
    float ndl = max(dot(N, L), 0.0);
    // Rough ground does not flare at the horizon: the view term is held up.
    float ndv = max(mix(dot(up, V), dot(N, V), 0.5), 0.22);
    float ls = 2.0 * ndl / (ndl + ndv);
    float f = mix(ndl, ls, 0.45);
    vec3 toP = normalize(uPlanetC - vView);
    float ps = max(dot(N, toP), 0.0) * 0.012 * uShine * max(dot(-toP, L) * 0.5 + 0.5, 0.0);
    // Sunlit ground around gives the shadows a little light back.
    float back = 0.022 * smoothstep(-0.05, 0.2, muS) * (0.4 + 0.6 * max(dot(N, up), 0.0));
    col = alb * uSunE * (f * sh * 0.8 + ps + back) / PI;
  }
  col = (col * lidH.a + lidH.rgb) * apTr + apIn;
  if (uDebug > 2.5 && uDebug < 4.5) col = vSurf.w > 1e-5 ? vec3(1.0, 0.0, 0.0) : (dot(N, L) <= 0.0 ? vec3(0.0, 0.0, 1.0) : vec3(0.3));
  else if (uDebug > 1.5) col = vec3(0.5) * max(dot(N, L), 0.0) + 0.05;
  else if (uDebug > 0.5) col = alb * 4.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

let dummyAtmo = null;
function fallbackUniforms() {
  if (dummyAtmo) return dummyAtmo;
  // No air: transmittance table of ones, top radius 0.
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  t.needsUpdate = true;
  dummyAtmo = {
    uPlanetC: {value: new THREE.Vector3(0, -1e9, 0)},
    uRg: {value: 1}, uRt: {value: 0},
    uSunDir: {value: new THREE.Vector3(0.55, 0.42, 0.72).normalize()},
    uSunE: {value: new THREE.Vector3(20, 20, 20)},
    uTransLUT: {value: t},
    uNoise: {value: noiseTexture3D()},
    uClearDir: {value: new THREE.Vector3(0, 1, 0)},
    uCloudR: {value: 1}, uCloudCover: {value: 0}, uTime: {value: 0}, uDensity: {value: 0},
  };
  return dummyAtmo;
}

/**
 * Terrain of one body of the core.
 * @param world  MvpWorld (wasm): bodies(), terrain(id, dirs)
 * @param bodyId 0 planet, 1 moon
 * @param opts   {atmosphere, grid = 32, tau = 8 (pixels per vertex step),
 *                budget = 4 chunks/frame, budgetMs = 8, lines = 1080,
 *                maxLevel (auto: ~0.6 m vertex step)}
 * @returns {group, update(cameraWorld, camera), dispose(), heightAt(dir),
 *           surfaceHeightAt(dir), altitude(pointWorld), body, stats, pending}
 */
export function createBody(world, bodyId, opts = {}) {
  const body = JSON.parse(world.bodies()).find((b) => b.id === bodyId);
  if (!body) throw new Error(`createBody: no body ${bodyId}`);
  const R = body.radius;
  const centre = body.center;
  const isPlanet = body.atmosphere > 0;
  const G = opts.grid ?? 32;
  const tau = opts.tau ?? 8;
  const budget = opts.budget ?? 4;
  const budgetMs = opts.budgetMs ?? 8;
  const lines = opts.lines ?? 1080;
  const rootEdge = (Math.PI / 2) * R;
  const maxLevel = opts.maxLevel ?? Math.max(1, Math.ceil(Math.log2(rootEdge / G / 0.6)));
  const hRange = isPlanet ? [0, 5200] : [-3200, 1400];
  const clampSea = isPlanet; // the sea is drawn flat at sea level
  // An airless body is all relief and shading: split smooth ground sooner.
  const minF = opts.minF ?? (isPlanet ? 0.25 : 0.9);

  const atmoU = opts.atmosphere ? opts.atmosphere.uniforms : fallbackUniforms();
  const uniforms = {
    ...atmoU,
    uBodyC: {value: new THREE.Vector3()},
    uOwnAir: {value: isPlanet && opts.atmosphere ? 1 : 0},
    uCamMod: {value: new THREE.Vector3()},
    uDebug: {value: opts.debug ?? 0},
    uPxK: {value: 935},
    uLocalSun: {value: 1},
    uLocalAmb: {value: new THREE.Vector3(1, 1, 1)},
    uShine: {value: 1},
    uAir: airUniform,
    uCutM: {value: new THREE.Matrix4()},
    uCut: {value: new THREE.Vector4(0, 0, 0, 0)},
    uCut2: {value: new THREE.Vector4(0, 0, 0, 0)},
    uUnder: {value: 0},
    ...shadowUniforms,
    uRego: {value: isPlanet ? null : regolithTexture()},
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: TERRAIN_VS,
    fragmentShader: TERRAIN_FS,
  });
  material.name = `terrain-${body.key}`;

  const group = new THREE.Group();
  group.name = `body-${body.key}`;

  // Shared index (grid plus skirts).
  const V1 = G + 1;
  const nMain = V1 * V1;
  const idx = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const a = j * V1 + i, b = a + 1, c = a + V1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  // Skirts: bottom (j=0), right (i=G), top (j=G), left (i=0); see the
  // winding note in the module docs: forward when edge direction × N is outward.
  const edges = [
    {at: (k) => k, fwd: true},
    {at: (k) => k * V1 + G, fwd: true},
    {at: (k) => G * V1 + k, fwd: false},
    {at: (k) => k * V1, fwd: false},
  ];
  edges.forEach((e, ei) => {
    const s0 = nMain + ei * V1;
    for (let k = 0; k < G; k++) {
      const E0 = e.at(k), E1 = e.at(k + 1), S0 = s0 + k, S1 = s0 + k + 1;
      if (e.fwd) idx.push(E0, S0, E1, E1, S0, S1);
      else idx.push(E0, E1, S0, E1, S1, S0);
    }
  });
  const nVert = nMain + 4 * V1;
  const index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  const trisPerChunk = idx.length / 3;

  // --- nodes ---------------------------------------------------------------
  let frame = 0;
  let nChunks = 0;
  const B = G + 3; // samples with a one-vertex border for normals
  const dirs = new Float64Array(B * B * 3);
  const slopes = new Float64Array(B * B);
  const alb = new Float64Array(B * B * 3);

  function dirAt(face, u, v) {
    const [N, U, Vv] = FACES[face];
    return spherify([N[0] + u * U[0] + v * Vv[0], N[1] + u * U[1] + v * Vv[1], N[2] + u * U[2] + v * Vv[2]]);
  }

  function makeNode(face, level, u0, v0, size, parent) {
    const n = {face, level, u0, v0, size, parent, children: null, chunk: null, mesh: null,
      centre: null, radius: 0, hMin: parent ? parent.hMin : hRange[0], hMax: parent ? parent.hMax : hRange[1],
      spacing: (rootEdge / 2 ** level) / G, childrenUsed: 0, building: false};
    bound(n);
    return n;
  }
  function bound(n) {
    const pts = [];
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5], [0.5, 0], [0, 0.5], [1, 0.5], [0.5, 1]]) {
      pts.push(dirAt(n.face, n.u0 + a * n.size, n.v0 + b * n.size));
    }
    const c = pts[4];
    const rc = R + (n.hMin + n.hMax) / 2;
    n.centre = [c[0] * rc, c[1] * rc, c[2] * rc];
    let r = 0;
    for (const d of pts) for (const h of [n.hMin, n.hMax]) {
      const q = R + h;
      r = Math.max(r, Math.hypot(d[0] * q - n.centre[0], d[1] * q - n.centre[1], d[2] * q - n.centre[2]));
    }
    n.radius = r * 1.02 + 1;
    n.dirC = c;
  }

  const roots = FACES.map((_, f) => makeNode(f, 0, -1, -1, 2, null));

  function buildChunk(n) {
    const t0 = performance.now();
    const step = n.size / G;
    let k = 0;
    for (let j = -1; j <= G + 1; j++) {
      for (let i = -1; i <= G + 1; i++) {
        const d = dirAt(n.face, n.u0 + i * step, n.v0 + j * step);
        dirs[k++] = d[0]; dirs[k++] = d[1]; dirs[k++] = d[2];
      }
    }
    const res = world.terrain(bodyId, dirs);
    // Positions in f64, body-relative.
    const P = new Float64Array(B * B * 3);
    let hMin = Infinity, hMax = -Infinity;
    for (let q = 0; q < B * B; q++) {
      let h = res[q * 2];
      if (clampSea && h < 0 && res[q * 2 + 1] === C.WATER) h = 0; // a dry rift goes on down
      const r = R + h;
      P[q * 3] = dirs[q * 3] * r; P[q * 3 + 1] = dirs[q * 3 + 1] * r; P[q * 3 + 2] = dirs[q * 3 + 2] * r;
      const bi = q % B, bj = (q / B) | 0;
      if (bi >= 1 && bi <= G + 1 && bj >= 1 && bj <= G + 1) { hMin = Math.min(hMin, h); hMax = Math.max(hMax, h); }
    }
    n.hMin = hMin; n.hMax = hMax;
    // How much detail this chunk hides: the largest gap between an odd
    // vertex and the mean of its even neighbours (what a half-resolution
    // mesh would miss), and whether it mixes surface classes (colour edges).
    let rough = 0;
    let c0 = -1, mixed = false, urban = true;
    const hv = (i, j) => { const o = ((j + 1) * B + i + 1) * 2, h = res[o]; return clampSea && h < 0 && res[o + 1] === C.WATER ? 0 : h; };
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      const cl = res[((j + 1) * B + i + 1) * 2 + 1];
      if (c0 < 0) c0 = cl; else if (cl !== c0) mixed = true;
      if (cl !== C.CITY && cl !== C.WATER) urban = false;
      const oi = i & 1, oj = j & 1;
      if (!oi && !oj) continue;
      let a;
      if (oi && !oj) a = (hv(i - 1, j) + hv(i + 1, j)) / 2;
      else if (!oi && oj) a = (hv(i, j - 1) + hv(i, j + 1)) / 2;
      else a = (hv(i - 1, j - 1) + hv(i + 1, j - 1) + hv(i - 1, j + 1) + hv(i + 1, j + 1)) / 4;
      rough = Math.max(rough, Math.abs(hv(i, j) - a));
    }
    // Split factor: smooth single-class ground splits later (down to 1/4).
    n.f = Math.max(Math.min(1, Math.max(mixed ? 0.45 : 0.25, rough / (0.25 * n.spacing))), mixed && !isPlanet ? minF * 1.6 : minF);
    // Flat city ground (one class, held level by the core) is paved and built
    // over: its shading detail is per pixel, so it needs few vertices (the
    // showcase city's draw budget, 22.12).
    // Open sea is clamped flat too.
    n.flatCity = isPlanet && !mixed && (c0 === C.CITY || c0 === C.WATER) && rough < 0.05;
    if (n.flatCity) n.f = Math.min(n.f, 0.06);
    // The moon's ground held level under a town or an outpost: the same. Craters begin where it ends.
    if (!isPlanet && n.spacing >= 2 && rough < 0.02) n.f = 0.06;
    // The city's rift: models stand before its banks (masses.mjs), so 6 m will do.
    n.cityRift = isPlanet && !n.flatCity && urban;
    // The chunk's own centre: middle vertex direction at the mean height.
    const mid = ((G >> 1) + 1) * B + (G >> 1) + 1;
    const cd = [dirs[mid * 3], dirs[mid * 3 + 1], dirs[mid * 3 + 2]];
    const rc = R + (hMin + hMax) / 2;
    const cen = [cd[0] * rc, cd[1] * rc, cd[2] * rc];
    const pos = new Float32Array(nVert * 3);
    const nor = new Float32Array(nVert * 3);
    const col = new Float32Array(nVert * 3);
    const surf = new Float32Array(nVert * 4);
    let rad = 0;
    const albedo = isPlanet ? planetAlbedo : moonAlbedo;
    slopes.fill(1);
    for (let j = 0; j < V1; j++) {
      for (let i = 0; i < V1; i++) {
        const q = (j + 1) * B + (i + 1);
        const v = j * V1 + i;
        const px = P[q * 3], py = P[q * 3 + 1], pz = P[q * 3 + 2];
        const lx = px - cen[0], ly = py - cen[1], lz = pz - cen[2];
        pos[v * 3] = lx; pos[v * 3 + 1] = ly; pos[v * 3 + 2] = lz;
        rad = Math.max(rad, lx * lx + ly * ly + lz * lz);
        // Normal from neighbours (f64).
        const qe = q + 1, qw = q - 1, qn = q + B, qs = q - B;
        const ax = P[qe * 3] - P[qw * 3], ay = P[qe * 3 + 1] - P[qw * 3 + 1], az = P[qe * 3 + 2] - P[qw * 3 + 2];
        const bx = P[qn * 3] - P[qs * 3], by = P[qn * 3 + 1] - P[qs * 3 + 1], bz = P[qn * 3 + 2] - P[qs * 3 + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const d = [dirs[q * 3], dirs[q * 3 + 1], dirs[q * 3 + 2]];
        let nl = Math.hypot(nx, ny, nz) || 1;
        if (nx * d[0] + ny * d[1] + nz * d[2] < 0) nl = -nl;
        nx /= nl; ny /= nl; nz /= nl;
        nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
        const h = res[q * 2];
        const cls = res[q * 2 + 1];
        slopes[q] = nx * d[0] + ny * d[1] + nz * d[2];
        surf[v * 4] = cls === C.WATER ? 1 : 0;
        surf[v * 4 + 1] = cls === C.ROCK || cls === C.SNOW ? 1 : cls === C.REGOLITH || cls === C.ICE ? 0.6
          : cls === C.FOREST ? 0.35 : cls === C.GRASS ? 0.25 : 0;
        surf[v * 4 + 2] = cls === C.CITY ? 1 : 0;
        surf[v * 4 + 3] = 0; // 1 on skirts
      }
    }
    // Albedo at every sample (border too), then a 3×3 blur so that class
    // edges read as soft borders rather than vertex stairs.
    const sp = n.spacing;
    for (let q = 0; q < B * B; q++) {
      const bi = q % B, bj = (q / B) | 0;
      const qi = Math.min(Math.max(bi, 1), G + 1), qj = Math.min(Math.max(bj, 1), G + 1);
      const sl = slopes[qj * B + qi];
      const a = albedo(res[q * 2 + 1], res[q * 2], sl, [dirs[q * 3], dirs[q * 3 + 1], dirs[q * 3 + 2]], R, sp);
      alb[q * 3] = a[0]; alb[q * 3 + 1] = a[1]; alb[q * 3 + 2] = a[2];
    }
    for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) {
      const q = (j + 1) * B + (i + 1);
      const v = j * V1 + i;
      for (let c = 0; c < 3; c++) {
        col[v * 3 + c] = (4 * alb[q * 3 + c]
          + 2 * (alb[(q - 1) * 3 + c] + alb[(q + 1) * 3 + c] + alb[(q - B) * 3 + c] + alb[(q + B) * 3 + c])
          + alb[(q - B - 1) * 3 + c] + alb[(q - B + 1) * 3 + c] + alb[(q + B - 1) * 3 + c] + alb[(q + B + 1) * 3 + c]) / 16;
      }
      // The sea's flag is blurred the same way, for a soft coast.
      let wsum = 0;
      for (const [o, wgt] of [[0, 4], [-1, 2], [1, 2], [-B, 2], [B, 2], [-B - 1, 1], [-B + 1, 1], [B - 1, 1], [B + 1, 1]]) {
        if (res[(q + o) * 2 + 1] === C.WATER) wsum += wgt;
      }
      surf[v * 4] = wsum / 16;
    }
    // Skirts hang below the edges to hide cracks between levels; they lean a
    // little inward (under their own chunk) so that seen from above they
    // face the camera rather than edge-on.
    const skirt = n.spacing * 1.5 + 2 + (n.level < 6 ? (hMax - hMin) * 0.05 : 0);
    const flap = -0.3 * Math.min(skirt, 2 * n.spacing);
    const inward = [B, -1, -B, 1];
    edges.forEach((e, ei) => {
      for (let k = 0; k < V1; k++) {
        const src = e.at(k);
        const dst = nMain + ei * V1 + k;
        const j = (src / V1) | 0, i = src % V1;
        const q = (j + 1) * B + (i + 1);
        const qi = q + inward[ei];
        let ox = P[q * 3] - P[qi * 3], oy = P[q * 3 + 1] - P[qi * 3 + 1], oz = P[q * 3 + 2] - P[qi * 3 + 2];
        const ol = Math.hypot(ox, oy, oz) || 1;
        ox *= flap / ol; oy *= flap / ol; oz *= flap / ol; // negative: inward
        pos[dst * 3] = pos[src * 3] - dirs[q * 3] * skirt + ox;
        pos[dst * 3 + 1] = pos[src * 3 + 1] - dirs[q * 3 + 1] * skirt + oy;
        pos[dst * 3 + 2] = pos[src * 3 + 2] - dirs[q * 3 + 2] * skirt + oz;
        nor.copyWithin(dst * 3, src * 3, src * 3 + 3);
        col.copyWithin(dst * 3, src * 3, src * 3 + 3);
        surf.copyWithin(dst * 4, src * 4, src * 4 + 4);
        surf[dst * 4 + 3] = 1;
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4));
    geo.setIndex(index);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.sqrt(rad) + skirt + 1);
    const mesh = new THREE.Mesh(geo, material);
    mesh.matrixAutoUpdate = true;
    mesh.visible = false;
    mesh.name = `chunk ${n.face}/${n.level}`;
    group.add(mesh);
    n.mesh = mesh;
    n.meshCentre = cen;
    // Tighten the node's bound to what was built.
    n.centre = cen;
    n.radius = Math.sqrt(rad) * 1.01 + 1;
    n.chunk = true;
    nChunks++;
    stats.buildMs += performance.now() - t0;
    stats.built++;
  }

  function disposeNode(n) {
    if (n.children) for (const c of n.children) disposeNode(c);
    n.children = null;
    if (n.mesh) {
      group.remove(n.mesh);
      n.mesh.geometry.dispose();
      n.mesh = null;
      n.chunk = null;
      nChunks--;
    }
  }

  function makeChildren(n) {
    const h = n.size / 2;
    n.children = [
      makeNode(n.face, n.level + 1, n.u0, n.v0, h, n),
      makeNode(n.face, n.level + 1, n.u0 + h, n.v0, h, n),
      makeNode(n.face, n.level + 1, n.u0, n.v0 + h, h, n),
      makeNode(n.face, n.level + 1, n.u0 + h, n.v0 + h, h, n),
    ];
  }

  const stats = {chunks: 0, drawn: 0, pending: 0, triangles: 0, built: 0, buildMs: 0, maxLevelSeen: 0};
  for (const r of roots) buildChunk(r);

  const frustum = new THREE.Frustum();
  const projView = new THREE.Matrix4();
  const sph = new THREE.Sphere();
  let cam = [0, 0, 0]; // body-relative camera
  let camD = 0;
  let K = 1000;
  const requests = [];
  const drawn = [];

  function occluded(n) {
    // Hidden behind the body's sea-level sphere (Cesium-style horizon test).
    const Rs = isPlanet ? R : R + hRange[0];
    if (camD <= Rs + 1) return false;
    const toC = [-cam[0], -cam[1], -cam[2]];
    const vx = n.centre[0] - cam[0], vy = n.centre[1] - cam[1], vz = n.centre[2] - cam[2];
    const Lc = Math.hypot(vx, vy, vz);
    if (Lc <= n.radius) return false;
    // Behind the horizon plane entirely?
    const along = (n.centre[0] * cam[0] + n.centre[1] * cam[1] + n.centre[2] * cam[2]) / camD;
    if (along + n.radius > (Rs * Rs) / camD) return false;
    const alpha = Math.asin(Math.min(1, Rs / camD));
    const beta = Math.asin(Math.min(1, n.radius / Lc));
    const cosT = (vx * toC[0] + vy * toC[1] + vz * toC[2]) / (Lc * camD);
    const theta = Math.acos(Math.max(-1, Math.min(1, cosT)));
    return theta + beta < alpha;
  }

  function inFrustum(n) {
    sph.center.set(n.centre[0] - cam[0], n.centre[1] - cam[1], n.centre[2] - cam[2]);
    sph.radius = n.radius;
    return frustum.intersectsSphere(sph);
  }

  function select(n) {
    if (occluded(n)) {
      if (n.children && frame - n.childrenUsed > 90) disposeNode2(n);
      return;
    }
    const dx = n.centre[0] - cam[0], dy = n.centre[1] - cam[1], dz = n.centre[2] - cam[2];
    const L = Math.hypot(dx, dy, dz);
    const dist = Math.max(0.5, L - n.radius);
    // Seen at a grazing angle a chunk's steps shrink on screen across the
    // view (not along it): split up to ~3× later there.
    const ux = n.dirC[0], uy = n.dirC[1], uz = n.dirC[2];
    const sinG = L > n.radius * 1.5 ? Math.abs(dx * ux + dy * uy + dz * uz) / L : 1;
    const err = (n.spacing * (n.f ?? 1) * K * (0.35 + 0.65 * Math.min(1, sinG * 1.5))) / dist;
    // Flat paved city ground and open sea: no finer than a 12 m vertex step
    // (both are level); the banks of the city's rift no finer than 6 m.
    const canSplit = n.level < maxLevel && !(n.flatCity && n.spacing < 12) && !(n.cityRift && n.spacing < 6);
    const want = canSplit && err > tau;
    const keep = canSplit && n.children && err > tau * 0.5;
    if (want || keep) {
      if (!n.children) makeChildren(n);
      n.childrenUsed = frame;
      const ready = n.children.every((c) => c.chunk);
      if (ready) {
        for (const c of n.children) select(c);
        return;
      }
      if (want) {
        const vis = inFrustum(n);
        for (const c of n.children) if (!c.chunk) requests.push({n: c, p: dist * (vis ? 1 : 4) / (n.level + 1)});
      }
    } else if (n.children && frame - n.childrenUsed > 30) {
      disposeNode2(n);
    }
    drawn.push(n);
  }
  function disposeNode2(n) {
    for (const c of n.children) disposeNode(c);
    n.children = null;
  }

  const bodyC = uniforms.uBodyC.value;

  function update(cameraWorld, camera, upd = {}) {
    frame++;
    const tStart = performance.now();
    cam = [cameraWorld[0] - centre[0], cameraWorld[1] - centre[1], cameraWorld[2] - centre[2]];
    camD = Math.hypot(cam[0], cam[1], cam[2]);
    const fov = THREE.MathUtils.degToRad(camera.fov ?? 60);
    K = lines / (2 * Math.tan(fov / 2));
    uniforms.uPxK.value = K;
    camera.updateMatrixWorld();
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    bodyC.set(centre[0] - cameraWorld[0], centre[1] - cameraWorld[1], centre[2] - cameraWorld[2]);
    const m = 1024;
    const mod = (x) => x - Math.floor(x / m) * m;
    uniforms.uCamMod.value.set(mod(cameraWorld[0]), mod(cameraWorld[1]), mod(cameraWorld[2]));

    for (const n of drawn) if (n.mesh) n.mesh.visible = false;
    drawn.length = 0;
    requests.length = 0;
    for (const r of roots) select(r);
    // Build the most wanted chunks within the budget.
    const maxN = upd.budget ?? budget;
    const maxMs = upd.budgetMs ?? budgetMs;
    if (requests.length) {
      requests.sort((a, b) => a.p - b.p);
      let built = 0;
      for (const rq of requests) {
        if (built >= maxN || performance.now() - tStart > maxMs) break;
        if (rq.n.chunk) continue;
        buildChunk(rq.n);
        built++;
      }
      stats.builtLast = built;
    }
    if (!requests.length) stats.builtLast = 0;
    let tris = 0;
    let lvl = 0;
    for (const n of drawn) {
      const mesh = n.mesh;
      mesh.visible = true;
      mesh.position.set(
        centre[0] + n.meshCentre[0] - cameraWorld[0],
        centre[1] + n.meshCentre[1] - cameraWorld[1],
        centre[2] + n.meshCentre[2] - cameraWorld[2],
      );
      tris += trisPerChunk;
      lvl = Math.max(lvl, n.level);
    }
    stats.chunks = nChunks;
    stats.drawn = drawn.length;
    stats.pending = requests.filter((r) => !r.n.chunk).length;
    stats.triangles = tris;
    stats.maxLevelSeen = lvl;
    stats.updateMs = performance.now() - tStart;
  }

  // --- height queries ------------------------------------------------------
  const cache = new Map();
  const one = new Float64Array(3);
  /** Height above the radius (core value; negative under water) and class at a unit direction. */
  function sample(dir) {
    const key = `${Math.round(dir[0] * 1e7)},${Math.round(dir[1] * 1e7)},${Math.round(dir[2] * 1e7)}`;
    let v = cache.get(key);
    if (v) return v;
    one[0] = dir[0]; one[1] = dir[1]; one[2] = dir[2];
    const r = world.terrain(bodyId, one);
    v = [r[0], r[1]];
    if (cache.size > 4096) cache.clear();
    cache.set(key, v);
    return v;
  }

  return {
    group,
    body,
    material,
    stats,
    get pending() { return stats.pending; },
    update,
    /** Core height above the radius at a unit direction (cached; ~0.1 m keys). */
    heightAt(dir) { return sample(dir)[0]; },
    /** Height of the drawn surface (the sea flat at 0) at a unit direction. */
    surfaceHeightAt(dir) { const [h, c] = sample(dir); return c === C.WATER ? Math.max(0, h) : h; },
    classAt(dir) { return sample(dir)[1]; },
    /** For a system-frame point: {up, ground (drawn surface height), altitude}. */
    altitude(p) {
      const rel = [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
      const r = Math.hypot(rel[0], rel[1], rel[2]);
      const up = [rel[0] / r, rel[1] / r, rel[2] / r];
      const ground = this.surfaceHeightAt(up);
      return {up, ground, altitude: r - R - ground};
    },
    dispose() {
      for (const r of roots) disposeNode(r);
      material.dispose();
    },
  };
}
