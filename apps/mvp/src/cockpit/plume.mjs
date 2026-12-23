// The dust that the engines raise from the ground of the moon. With no air
// to stop it the dust leaves the ground at two or three degrees and runs
// straight out on all sides: a low flat sheet of streaks that the pilot sees
// ahead over the dash from some 15 m on, thicker and wider as the ground comes
// nearer. When the engines stop, its last edge runs away and the view is
// clear at once (as the crews of the landers told it: stones stand through
// the sheet, and no cloud stays).
//
// One mesh of two leaves that lies on the drawn ground. The shader moves the
// streaks; the page says only how thick the sheet is and where it begins and
// ends.
import * as THREE from 'three';
import {MODE, MOON_C, R_M} from '../game/frames.mjs';
import {sub, dot, norm, len, mad, cross, clamp, qrot, dist} from '../game/math.mjs';
import {SUN_DIR} from '../planet.mjs';

const SUN = norm(SUN_DIR);
/** Metres under the gear where the dust begins to move. */
export const DUST_FROM = 30;
/** The sheet: its spokes and rings, its first and last metre, its speed in m/s. */
const SPOKES = 60, RINGS = 22, NEAR = 3.4, FAR = 210, RUN = 85;
/** The light on flying dust, 0…1: its grains take the sun from any side, so it
 *  is lit as soon as the sun is up, about twice the ground under a low one. */
export function dustLight(up, view) {
  const mu = dot(SUN, up), k = clamp((mu + 0.03) / 0.11, 0, 1);
  return (0.08 + k * k * (3 - 2 * k) * (0.45 + 0.5 * Math.max(0, mu))) * Math.min(1.2, view.sun.intensity / 3.2);
}
/** The ground is measured again when the ship has moved this far, metres. */
const RELAY = 5, RELAY_S = 0.25;

const VERT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 aP; // share of the turn, metres from the foot, leaf 0 or 1
  varying vec3 vP; varying vec3 vV; varying vec3 vN;
  void main() {
    vP = aP;
    // The lower leaf crawls, the upper one leaves at three degrees.
    float lift = aP.z < 0.5 ? 0.22 + 0.012 * aP.y : 0.5 + 0.045 * aP.y;
    vec4 mv = modelViewMatrix * vec4(position + vec3(0.0, lift, 0.0), 1.0);
    vV = mv.xyz; vN = (modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }`;
const FRAG = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float uT, uK, uIn, uOut, uLamp; uniform vec3 uCol;
  varying vec3 vP; varying vec3 vV; varying vec3 vN;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  // Value noise that closes round the turn: n cells in x.
  float ring(vec2 p, float n) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float x0 = mod(i.x, n), x1 = mod(i.x + 1.0, n);
    return mix(mix(h21(vec2(x0, i.y)), h21(vec2(x1, i.y)), f.x), mix(h21(vec2(x0, i.y + 1.0)), h21(vec2(x1, i.y + 1.0)), f.x), f.y);
  }
  void main() {
    #include <logdepthbuf_fragment>
    float a = vP.x, r = vP.y, leaf = vP.z;
    float body = smoothstep(uIn, uIn * 1.3 + 2.0, r) * (1.0 - smoothstep(uOut * 0.55, uOut, r));
    if (body * uK < 0.002) discard;
    // Wisps, long along the way out and thin across it, in two sizes; gusts by sectors.
    float s1 = ring(vec2(a * 92.0, (r - uT * 62.0) / 17.0 + leaf * 31.0), 92.0);
    float s2 = ring(vec2(a * 260.0, (r - uT * 88.0) / 10.0 + leaf * 17.0), 260.0);
    float gust = ring(vec2(a * 11.0, uT * 1.1 - r / 60.0 + leaf * 5.0), 11.0);
    float w = smoothstep(0.2, 0.92, s1 * 0.6 + s2 * 0.4) * (0.45 + 1.1 * gust);
    // A sheet seen along itself is thicker than one seen from above.
    float graze = max(abs(dot(normalize(vV), normalize(vN))), 0.055);
    float tau = uK * body * pow(9.0 / (r + 4.0), 0.5) * (0.1 + w) * 0.34 / graze;
    vec3 c = uCol * (0.84 + 0.34 * s2) + vec3(1.0, 0.95, 0.86) * uLamp * exp(-r / 26.0);
    gl_FragColor = vec4(c, 0.94 * (1.0 - exp(-tau)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createPlume({game, view}) {
  const core = game.g.core;
  const moon = JSON.parse(core.bodies()).find((b) => dist(b.center, MOON_C) < 1)?.id ?? 1;
  const cols = SPOKES + 1, per = cols * RINGS, n = per * 2;
  const pos = new Float32Array(n * 3), aP = new Float32Array(n * 3), ix = [];
  for (let leaf = 0; leaf < 2; leaf++) for (let i = 0; i < RINGS; i++) for (let j = 0; j < cols; j++) {
    const k = leaf * per + i * cols + j, r = NEAR * (FAR / NEAR) ** (i / (RINGS - 1)), a = j / SPOKES * Math.PI * 2;
    pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], k * 3);
    aP.set([j / SPOKES, r, leaf], k * 3);
    if (i + 1 < RINGS && j < SPOKES) ix.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aP', new THREE.BufferAttribute(aP, 3));
  geo.setIndex(ix);
  const U = {uT: {value: 0}, uK: {value: 0}, uIn: {value: NEAR}, uOut: {value: NEAR}, uLamp: {value: 0}, uCol: {value: new THREE.Color()}};
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide}));
  mesh.name = 'engine-dust'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2.8; mesh.userData.noCast = true;
  view.scene.add(mesh);

  /** `k` thickness now, `raise` the engines feed it, the ground's point under the ship. */
  const D = {k: 0, raise: false, from: NEAR, to: NEAR, foot: null, up: [0, 1, 0], laid: -9, lays: 0};
  const dirs = new Float64Array(per * 3), m4 = new THREE.Matrix4();
  let x = [1, 0, 0], z = [0, 0, 1], t0 = 0;

  /** Lay the sheet on the ground round the point `foot`. */
  function lay(foot, up) {
    D.foot = foot; D.up = up;
    x = norm(cross(up, [0.137, 0.31, 0.94])); z = cross(x, up);
    const c = sub(foot, MOON_C);
    for (let i = 0; i < per; i++) {
      const px = pos[i * 3], pz = pos[i * 3 + 2];
      const q = [c[0] + x[0] * px + z[0] * pz, c[1] + x[1] * px + z[1] * pz, c[2] + x[2] * px + z[2] * pz], l = len(q);
      dirs[i * 3] = q[0] / l; dirs[i * 3 + 1] = q[1] / l; dirs[i * 3 + 2] = q[2] / l;
    }
    const h = core.terrain(moon, dirs);
    for (let i = 0; i < per; i++) {
      const r = R_M + h[i * 2], y = (dirs[i * 3] * r - c[0]) * up[0] + (dirs[i * 3 + 1] * r - c[1]) * up[1] + (dirs[i * 3 + 2] * r - c[2]) * up[2];
      // Close by nothing stands under the deck of a pad.
      const v = aP[i * 3 + 1] < 15 ? Math.max(y, 0) : y;
      pos[i * 3 + 1] = v; pos[(per + i) * 3 + 1] = v;
    }
    geo.attributes.position.needsUpdate = true;
    m4.makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...up), new THREE.Vector3(...z));
    mesh.quaternion.setFromRotationMatrix(m4);
  }

  function step(dt) {
    const S = game.ship, t = game.g.t;
    const near = S.mode === MODE.flight && S.clear < DUST_FROM && S.powerOn && dist(S.pos, MOON_C) < R_M + 40_000;
    let want = 0;
    if (near) {
      const up = norm(sub(S.pos, MOON_C)), foot = mad(S.pos, up, -(Math.max(0, S.clear) + 3.5));
      if (!D.foot || !mesh.visible || (dist(foot, D.foot) > RELAY && Math.abs(t - D.laid) > RELAY_S)) { lay(foot, up); D.laid = t; D.lays++; }
      // On a pad only the dust that lies on it and round it.
      want = (1 - Math.max(0, S.clear) / DUST_FROM) ** 0.8 * clamp(0.62 + S.acc[1] / 24, 0.5, 1.15) * (S.over >= 0 ? 0.6 : 1);
      if (!D.raise) { D.from = NEAR; if (!mesh.visible) { D.to = NEAR; t0 = t; } }
    }
    D.raise = near;
    D.k += (want - D.k) * (near ? 1 - Math.exp(-dt / 0.25) : 1 - Math.exp(-dt / 1.6));
    D.to = Math.min(D.to + RUN * dt, near ? 55 + (FAR - 55) * Math.min(1, D.k * 1.15) : FAR);
    if (!near) D.from = Math.min(FAR, D.from + RUN * dt);
    mesh.visible = D.k > 0.004 && D.from < D.to * 0.98;
    if (!mesh.visible) return;
    const L = dustLight(D.up, view);
    U.uCol.value.setRGB(0.7 * L, 0.675 * L, 0.64 * L);
    U.uLamp.value = near && L < 0.4 ? 0.16 * (view.ship.state.landingLights ?? 0) : 0;
    U.uT.value = t - t0; U.uK.value = D.k; U.uIn.value = D.from; U.uOut.value = D.to;
  }
  /** The gear meets the ground: the last and thickest breath runs out. */
  function touch(k) { D.k = Math.min(1.3, Math.max(D.k, 0.35) * (1 + 0.5 * k)); }
  function draw(eye) {
    if (mesh.visible && D.foot) mesh.position.set(D.foot[0] - eye[0], D.foot[1] - eye[1], D.foot[2] - eye[2]);
  }
  return {D, mesh, step, draw, touch, lay};
}
