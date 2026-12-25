// The smog of the city (showcase stage 9, ADR 0070): one function, airHaze(),
// for every material of the scene (three's fog chunk), for the ground and for
// the sky, so a tower, the ground at its foot and the sky behind it fade into
// the same air. It is denser below and thins out with height; toward the sun
// it glows. The page gives it its numbers each frame (view.mjs).
//
// The chunk that brings a picture to the screen changes here too: the scene is
// drawn in light, and the last pass of air.mjs makes the picture of it.
import * as THREE from 'three';

/** The smog's part lit by the marched sun: nearer than this the shadows of the blocks are seen in it, m. */
export const NEAR = 900;

/**
 * up.xyz, the eyes' height over the place · the sun's direction, the smog's
 * scale height · the sky's light in it, extinction per metre at the zero level ·
 * the sun's light in it, where it starts from the eyes · how far the sun is marched.
 */
export const airUniform = {value: new Float32Array(20)};
{ const a = airUniform.value; a[1] = 1; a[5] = 1; a[7] = 350; }

/**
 * Great fires and rows of docks that light the smog and the walls round them. Only for the page of the samples
 * (dev/look.html sets LOOK_HEARTHS before the modules load); in the game it is 0 and adds no code.
 * at: metres of the place, w how soft it is; col: its light, w 1: it stands in the cleft, whose banks stop it;
 * town: the business centre [x, z, and its half axes], where the light at the feet of the walls is cold, as it is round the port; 0 axes: nowhere.
 * cleft: a point on the cleft's axis [x, z] and the way across it. uHeAir: how fast the smog takes a fire's light, per
 * metre, and how much it glows. uHeSky: a high smoke over the city, its colour and how much of the sky it covers. uHeEye: the eyes, metres of the place.
 */
export const HEARTHS = globalThis.LOOK_HEARTHS ?? 0;
export const hearths = {uHeAt: {value: new Float32Array(4 * HEARTHS)}, uHeCol: {value: new Float32Array(4 * HEARTHS)}, uHeCleft: {value: new Float32Array(4)}, uHeTown: {value: new THREE.Vector4()}, uHeAir: {value: new THREE.Vector2()}, uHeSky: {value: new THREE.Vector4()}, uHeEye: {value: new THREE.Vector3()}, uHeMap: {value: null}, uHeFine: {value: 0}};
/** The map of warmth, 1 everywhere until a sample brings its own: size × size numbers from 0 to 2, 24 km across. */
export function warmMap(data = [1], size = 1) { const t = new THREE.DataTexture(Uint8Array.from(data, (v) => Math.round(Math.min(2, v) * 127.5)), size, size, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; hearths.uHeMap.value = t; }
if (HEARTHS) warmMap();
export const HEARTHS_GLSL = HEARTHS ? `uniform vec4 uHeAt[${HEARTHS}], uHeCol[${HEARTHS}], uHeCleft, uHeSky, uHeTown; uniform vec3 uHeEye; uniform vec2 uHeAir; uniform sampler2D uHeMap; uniform float uHeFine;` : '';

export const HAZE_GLSL = /* glsl */`
uniform vec4 uAir[5];
/** The smog between the eyes and p (from the eyes, system axes): rgb the light it adds, a what comes through. */
vec4 airHaze(vec3 p) {
  if (uAir[2].w <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  float d = max(length(p), 1e-3);
  vec3 v = p / d;
  float H = uAir[1].w, s = dot(v, uAir[0].xyz) / H, e = max(uAir[0].w, -380.0), near = uAir[4].x, thick = 1.0;
  // Eyes high over the smog: the way through the clear air above it does not count.
  if (e > 5.0 * H) {
    if (s >= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
    float skip = (e - 5.0 * H) / (-s * H);
    thick = 1.0 + 4.4 * smoothstep(5.0 * H, 16.0 * H, e);
    d -= skip; e = 5.0 * H; near = 0.0;
  }
  d = clamp(d - uAir[3].w, 0.0, 9000.0);
  float k = uAir[2].w * thick * exp(-e / H), low = -(e + 385.0) / H;
  float x = max(s * d, low), n = max(s * min(d, near), low);
  float od = k * (abs(s * d) < 1e-3 ? d : (1.0 - exp(-x)) / s);
  float on = k * (abs(s * d) < 1e-3 ? min(d, near) : (1.0 - exp(-n)) / s);
  float T = exp(-od), c = max(dot(v, uAir[1].xyz), 0.0);
  float glow = 0.55 + 0.75 * c * c * c + 2.2 * pow(c, 24.0);
  return vec4(uAir[2].rgb * (1.0 - T) + uAir[3].rgb * glow * max(exp(-on) - T, 0.0), T);
}
`;

let patched = false;
/** The shared chunks of three.js: call before any material is compiled. */
export function patchAir() {
  if (patched) return;
  patched = true;
  const S = THREE.ShaderChunk;
  S.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vAirP;\n#endif\n';
  S.fog_vertex = '#ifdef USE_FOG\n\tvAirP = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif\n';
  S.fog_pars_fragment = `#ifdef USE_FOG\n\tvarying vec3 vAirP;\n${HAZE_GLSL}\n#endif\n`;
  // A thing that only adds light (a flame, a halo) is dimmed by the air, it brings no haze of its own.
  S.fog_fragment = `#ifdef USE_FOG
  {
    vec4 airH = airHaze(vAirP);
    #ifdef AIR_ADDS
    gl_FragColor.rgb *= airH.a;
    #else
    gl_FragColor.rgb = gl_FragColor.rgb * airH.a + airH.rgb;
    #endif
  }
#endif
`;
  THREE.UniformsLib.fog.uAir = airUniform;
  for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms.fogColor) s.uniforms.uAir = airUniform;
  // The scene is drawn in light, not in screen values; the last pass brings it
  // to the screen. A screen of the world (toneMapped: false) is painted in
  // screen values: here it gets the light that the last pass turns back into them.
  S.tonemapping_fragment = /* glsl */`
#if ! defined( TONE_MAPPING )
  {
    vec3 y = gl_FragColor.rgb;
    float top = max(1.0, max(y.r, max(y.g, y.b)));
    y = max(mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118) * (y / top * 0.94), 0.0);
    vec3 A = 1.0 - 0.983729 * y, B = 0.0245786 - 0.4329510 * y, C = 0.000090537 + 0.238081 * y;
    y = (sqrt(B * B + 4.0 * A * C) - B) / (2.0 * A);
    gl_FragColor.rgb = max(mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773) * y, 0.0) * 0.6 * top;
  }
#endif
`;
}

/** Materials that add light tell the haze so (before they are compiled). */
export function markAdditive(root) {
  root.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.blending !== THREE.AdditiveBlending || m.defines?.AIR_ADDS !== undefined) continue;
      m.defines = {...m.defines, AIR_ADDS: ''};
      m.needsUpdate = true;
    }
  });
}

/** The same smog as airHaze(), for the light of the sun at the eyes: how much of it comes through. */
export function sunThroughHaze() {
  const a = airUniform.value;
  if (!(a[11] > 0)) return 1;
  const up = Math.max(0.08, a[0] * a[4] + a[1] * a[5] + a[2] * a[6]);
  return Math.exp(-a[11] * Math.exp(-Math.max(a[3], -380) / a[7]) * a[7] / up);
}
