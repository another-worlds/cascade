// Rooms whose light is off. The light of the places is baked into their
// corners, so a switch cannot turn a lamp off by itself: every surface that
// carries baked light, the people and the things ask here how much of it is
// left at their point. One small set of uniforms for all of them: up to four
// dark rooms of the place round the eyes (region/daily.mjs fills it).
//
//   GLSL: roomLight(vec3 view) → 1 … LEAST, `view` a point in the camera's frame
//         (in a fragment of a standard material: −vViewPosition)
import * as THREE from 'three';

const N = 4;
/** What is left of a room's light: screens and what comes through the doors; the way out is still seen. */
export const LEAST = 0.11;
export const DARK = {
  uDarkV: {value: new THREE.Matrix4()},
  uDarkA: {value: Array.from({length: N}, () => new THREE.Vector4(0, 0, 0, 0))},
  uDarkB: {value: Array.from({length: N}, () => new THREE.Vector4(0, 0, 0, 0))},
};
export const DARK_HEAD = /* glsl */`
uniform mat4 uDarkV; uniform vec4 uDarkA[${N}]; uniform vec4 uDarkB[${N}];
float roomLight(vec3 view) {
  if (uDarkB[0].w < 0.5) return 1.0;
  vec3 q = (uDarkV * vec4(view, 1.0)).xyz; float k = 1.0;
  for (int i = 0; i < ${N}; i++) {
    vec3 d = max(uDarkA[i].xyz - q, q - uDarkB[i].xyz); float o = max(d.x, max(d.y, d.z));
    k *= 1.0 - uDarkA[i].w * (1.0 - smoothstep(0.02, 0.09, o));
  }
  return max(k, ${LEAST.toFixed(3)});
}`;
/** Give a shader the uniforms and the function (both stages, when `vertex`). */
export function withDark(sh, {vertex = false} = {}) {
  Object.assign(sh.uniforms, DARK);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${DARK_HEAD}`);
  if (vertex) sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${DARK_HEAD}`);
}

/**
 * For a standard material without baked light: in a dark room the sky and the
 * sun, which the walls do not stop for a small thing, are gone too; the lamps
 * that still burn light it.
 */
export function dimAll(sh) {
  const SUN = 'getDirectionalLightInfo( directionalLight, directLight );';
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(SUN, `${SUN}\n\t\tdirectLight.color *= roomLight(-vViewPosition);`))
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float room = roomLight(-vViewPosition); reflectedLight.indirectDiffuse *= room; reflectedLight.indirectSpecular *= room; }');
  withDark(sh);
}

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
/**
 * This frame's dark rooms: `list` = [{min, max, k: 0 lit … 1 dark}], in the
 * frame `f` of their place; `eye` the camera's point, `camQ` its turn.
 */
export function setDark(list, f, eye, camQ) {
  const A = DARK.uDarkA.value, B = DARK.uDarkB.value, n = Math.min(N, list.length);
  for (let i = 0; i < N; i++) {
    const r = list[i];
    if (i < n) { A[i].set(r.min[0], r.min[1], r.min[2], r.k * (1 - LEAST)); B[i].set(r.max[0], r.max[1], r.max[2], 1); } else { A[i].set(0, 0, 0, 0); B[i].set(0, 0, 0, 0); }
  }
  if (!n) return;
  // From the camera's frame to the place's: turn by the camera, move by the eyes, turn back by the place.
  q.set(f.q[1], f.q[2], f.q[3], f.q[0]);
  m.compose(v.set(f.origin[0] - eye[0], f.origin[1] - eye[1], f.origin[2] - eye[2]), q, one).invert();
  DARK.uDarkV.value.makeRotationFromQuaternion(camQ).premultiply(m);
}
/** How much light is left at a point of that place (for what is not drawn by a shader). */
export function lightLeft(list, p) {
  let k = 1;
  for (const r of list) { const o = Math.max(...[0, 1, 2].map((i) => Math.max(r.min[i] - p[i], p[i] - r.max[i]))); if (o < 0.06) k *= 1 - r.k * (1 - LEAST); }
  return Math.max(LEAST, k);
}
