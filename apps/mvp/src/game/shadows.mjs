// The sun's shadows (showcase, 22.12, for the real video card): two cascades
// from one sun. The near one is sharp round the eyes (4 cm a texel), the far
// one covers the quarter, wider the higher the eyes are, and is redrawn only
// when the eyes have moved enough. «Lite» turns both off.
//
// three.js (0.186) shades every directional light on its own, so the cascades
// are two lights of the same direction: `near` carries only its map (zero
// intensity), `far` is the sun itself. The shader chunks below join the two
// maps for the built-in materials (and everything made from them with
// onBeforeCompile); the terrain's own shader takes SHADOW_GLSL.
import * as THREE from 'three';

const NEAR_HALF = 45;
const NEAR_SIZE = 2048, FAR_SIZE = 4096;
/** How far along the sun's ray casters are looked for, m. */
const DEPTH = 3000;

const PAIR = /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )
// The sun's two cascades joined: the near map inside its box, the far one around it, no shadow beyond.
float sunCascades() {
  vec3 n = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
  vec3 f = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
  float kn = 1.0 - smoothstep( 0.84, 0.98, 2.0 * max( abs( n.x - 0.5 ), abs( n.y - 0.5 ) ) );
  float kf = 1.0 - smoothstep( 0.75, 0.98, 2.0 * max( abs( f.x - 0.5 ), abs( f.y - 0.5 ) ) );
  float s = 1.0;
  if ( kn < 1.0 && kf > 0.0 ) s = mix( 1.0, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), kf );
  if ( kn > 0.0 ) s = mix( s, getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ), kn );
  return s;
}
#endif
`;

let patched = false;
function patchChunks() {
  if (patched) return;
  patched = true;
  const S = THREE.ShaderChunk;
  S.shadowmap_pars_fragment += PAIR;
  const from = /directionalLightShadow = directionalLightShadows\[ i \];\s*directLight\.color \*= [^;]*;/;
  if (!from.test(S.lights_fragment_begin)) throw new Error('shadows: three.js changed its directional light chunk');
  S.lights_fragment_begin = S.lights_fragment_begin.replace(from, (own) => `
		#if NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )
			#if UNROLLED_LOOP_INDEX == 1
			directLight.color *= receiveShadow ? sunCascades() : 1.0;
			#endif
		#else
			${own}
		#endif
`);
}

/** For the terrain's shader: sunShadowAt(point relative to the eyes, normal) → 0..1. */
export const SHADOW_GLSL = /* glsl */`
uniform highp sampler2DShadow uShNear;
uniform highp sampler2DShadow uShFar;
uniform mat4 uShMNear;
uniform mat4 uShMFar;
uniform float uShOn;
uniform vec2 uShBias;      // along the normal, m: near, far
float shTaps(highp sampler2DShadow m, vec3 c, float texel) {
  float phi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    float r = sqrt((float(i) + 0.5) / 5.0) * texel;
    float a = float(i) * 2.399963 + phi;
    s += textureLod(m, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z), 0.0);
  }
  return s * 0.2;
}
float sunShadowAt(vec3 p, vec3 n) {
  if (uShOn < 0.5) return 1.0;
  vec3 c = (uShMFar * vec4(p + n * uShBias.y, 1.0)).xyz;
  float ef = 2.0 * max(abs(c.x - 0.5), abs(c.y - 0.5));
  if (ef >= 0.98) return 1.0;
  vec3 q = (uShMNear * vec4(p + n * uShBias.x, 1.0)).xyz;
  float kn = 1.0 - smoothstep(0.84, 0.98, 2.0 * max(abs(q.x - 0.5), abs(q.y - 0.5)));
  float s = 1.0;
  if (kn < 1.0) s = mix(1.0, shTaps(uShFar, c, 1.4 / ${FAR_SIZE}.0), 1.0 - smoothstep(0.75, 0.98, ef));
  if (kn > 0.0) s = mix(s, shTaps(uShNear, q, 1.6 / ${NEAR_SIZE}.0), kn);
  return s;
}
`;

// Until the first maps exist the samplers need a depth texture of the right kind.
const NO_MAP = new THREE.DepthTexture(1, 1);
NO_MAP.compareFunction = THREE.LessEqualCompare;
NO_MAP.needsUpdate = true;

/** The uniforms of SHADOW_GLSL, shared by both terrains. */
export const shadowUniforms = {
  uShNear: {value: NO_MAP}, uShFar: {value: NO_MAP},
  uShMNear: {value: new THREE.Matrix4()}, uShMFar: {value: new THREE.Matrix4()},
  uShOn: {value: 0}, uShBias: {value: new THREE.Vector2(0.03, 0.3)},
};

/**
 * @param sun  the DirectionalLight that lights the scene (becomes the far cascade)
 * @param SUN  unit vector to the sun, system frame
 */
export function createShadows({renderer, scene, sun, SUN}) {
  patchChunks();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const near = new THREE.DirectionalLight(0xffffff, 0);
  near.name = 'sun-near-cascade';
  // Shadow-casting lights keep the scene's order: near first, then the sun.
  sun.parent.remove(sun);
  scene.add(near, near.target, sun, sun.target);
  for (const [l, size, half] of [[near, NEAR_SIZE, NEAR_HALF], [sun, FAR_SIZE, 600]]) {
    l.castShadow = true;
    l.shadow.mapSize.set(size, size);
    const c = l.shadow.camera;
    c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 2 * DEPTH;
    c.updateProjectionMatrix();
  }
  near.shadow.bias = -0.00001; near.shadow.normalBias = 0.03; near.shadow.radius = 1.6;
  sun.shadow.radius = 1.4;
  sun.shadow.autoUpdate = false;

  // The light's plane: the axes three's lookAt gives a shadow camera (up = y).
  const Z = SUN;
  const X = [0, 0, 0], Y = [0, 0, 0], was = [0, 0, 0];
  // Whole texels are counted from here. While the sun stands: from the middle of the system, as ever. When it goes round,
  // from a point near the eyes: far away a hair of a turn would move every edge anew each time.
  let O = [0, 0, 0], turns = false;
  /** The sun goes round (day.mjs): the axes follow it. */
  function axes() {
    if (Z[0] === was[0] && Z[1] === was[1] && Z[2] === was[2]) return;
    turns = was.some((v) => v !== 0);
    const xl = Math.hypot(Z[2], Z[0]);
    X[0] = Z[2] / xl; X[1] = 0; X[2] = -Z[0] / xl;
    Y[0] = Z[1] * X[2] - Z[2] * X[1]; Y[1] = Z[2] * X[0] - Z[0] * X[2]; Y[2] = Z[0] * X[1] - Z[1] * X[0];
    was[0] = Z[0]; was[1] = Z[1]; was[2] = Z[2];
  }
  axes();
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  let on = true, farHalf = 0, at = null, atT = -1e9, last = null;
  const M0 = new THREE.Matrix4(), T = new THREE.Matrix4();
  let redraw = false;

  /** Point a cascade at the eyes, moved to whole texels so edges do not crawl. */
  function aim(l, cam, half, size) {
    const tx = 2 * half / size;
    const c = turns ? [cam[0] - O[0], cam[1] - O[1], cam[2] - O[2]] : cam, a = dot(c, X), b = dot(c, Y);
    const da = Math.round(a / tx) * tx - a, db = Math.round(b / tx) * tx - b;
    const o = [X[0] * da + Y[0] * db, X[1] * da + Y[1] * db, X[2] * da + Y[2] * db];
    l.target.position.set(o[0], o[1], o[2]);
    l.position.set(o[0] + Z[0] * DEPTH, o[1] + Z[1] * DEPTH, o[2] + Z[2] * DEPTH);
    l.target.updateMatrixWorld();
    l.updateMatrixWorld();
  }
  /** Each frame before the draw: `cam` the eyes (system frame, f64), `height` above the ground, m. */
  function update(cam, height, t) {
    if (!on) return;
    last = [cam.slice(), height, t];
    axes();
    if (turns && Math.hypot(cam[0] - O[0], cam[1] - O[1], cam[2] - O[2]) > 120) O = cam.slice();
    aim(near, cam, NEAR_HALF, NEAR_SIZE);
    // The far box in steps, so the map keeps its texels while the eyes climb slowly.
    const want = height < 200 ? 600 : height < 1200 ? 1500 : height < 20_000 ? 4000 : 600;
    const moved = at ? Math.hypot(cam[0] - at[0], cam[1] - at[1], cam[2] - at[2]) : Infinity;
    redraw = want !== farHalf || moved > want * 0.02 || Math.abs(t - atT) > 0.5;
    if (redraw) {
      if (want !== farHalf) {
        farHalf = want;
        const c = sun.shadow.camera;
        c.left = c.bottom = -want; c.right = c.top = want;
        c.updateProjectionMatrix();
        const tx = 2 * want / FAR_SIZE;
        sun.shadow.normalBias = tx * 1.2;
        sun.shadow.bias = -tx * 0.25 / (2 * DEPTH);
        shadowUniforms.uShBias.value.set(0.03, tx * 1.5);
      }
      aim(sun, cam, farHalf, FAR_SIZE);
      sun.shadow.needsUpdate = true;
      at = cam.slice(); atT = t;
    } else {
      // The map of a moment ago seen from where the eyes are now.
      sun.shadow.matrix.copy(M0).multiply(T.makeTranslation(cam[0] - at[0], cam[1] - at[1], cam[2] - at[2]));
      const o = [cam[0] - at[0], cam[1] - at[1], cam[2] - at[2]];
      sun.target.position.set(-o[0], -o[1], -o[2]);
      sun.position.set(Z[0] * DEPTH - o[0], Z[1] * DEPTH - o[1], Z[2] * DEPTH - o[2]);
      sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    }
  }
  /** Draw both maps anew in this frame: they were left alone for a while (region/seen.mjs). */
  function renew() { if (!last) return; at = null; update(...last); }
  /** After the draw: the maps exist now, and a redrawn far map has its matrix. */
  function after() {
    if (!on) return;
    if (redraw) M0.copy(sun.shadow.matrix);
    shadowUniforms.uShNear.value = near.shadow.map?.depthTexture ?? NO_MAP;
    shadowUniforms.uShFar.value = sun.shadow.map?.depthTexture ?? NO_MAP;
    shadowUniforms.uShMNear.value = near.shadow.matrix;
    shadowUniforms.uShMFar.value = sun.shadow.matrix;
    shadowUniforms.uShOn.value = near.shadow.map && sun.shadow.map ? 1 : 0;
  }

  /** Let the solid meshes under `root` cast and take shadows (lights, glass, screens and sky do not). */
  function apply(root) {
    root.traverse((o) => {
      if (!o.isMesh || o.userData.shadowSet) return;
      o.userData.shadowSet = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (!mats.every((m) => m?.isMeshStandardMaterial)) return;
      o.receiveShadow = true;
      o.castShadow = !o.userData.noCast && mats.every((m) => !m.transparent && !m.polygonOffset);
    });
  }
  function set(v) {
    on = !!v;
    near.castShadow = on; sun.castShadow = on;
    near.visible = on;
    renderer.shadowMap.enabled = on;
    at = null;
    if (!on) { shadowUniforms.uShOn.value = 0; shadowUniforms.uShNear.value = shadowUniforms.uShFar.value = NO_MAP; }
    scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
  }
  return {near, update, renew, after, apply, set, get on() { return on; }};
}
