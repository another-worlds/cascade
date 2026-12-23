// Small things that fly on the moon: dust from wheels and shots, sparks,
// the breath of a broken machine. There is no air to hold them, so a grain
// goes up and comes down along its own arc at 1.62 m/s² and leaves no cloud.
// One set of points for everything; a part asks for a puff:
//   R.dust.emit({p: system point, v: velocity, n?, spread?, size?, life?, kind?})
import * as THREE from 'three';
import {MOON_C} from '../game/frames.mjs';
import {SUN_DIR} from '../planet.mjs';

const N = 1400, GRAV = 1.62;
const KINDS = {
  dust: {color: [0.42, 0.41, 0.39], a: 0.34, grow: 1.6, glow: 0},
  smoke: {color: [0.10, 0.10, 0.105], a: 0.5, grow: 2.6, glow: 0},
  steam: {color: [0.75, 0.80, 0.84], a: 0.32, grow: 3.0, glow: 0},
  water: {color: [0.55, 0.75, 0.85], a: 0.55, grow: 1.1, glow: 0},
  foam: {color: [0.86, 0.89, 0.91], a: 0.62, grow: 2.4, glow: 0},
  spark: {color: [3.4, 1.9, 0.6], a: 1, grow: 0.5, glow: 1},
  ember: {color: [2.4, 0.7, 0.15], a: 0.9, grow: 0.8, glow: 1},
};

export function createDust(R) {
  const {view} = R;
  const P = new Float64Array(N * 3), V = new Float32Array(N * 3), life = new Float32Array(N), age = new Float32Array(N), size = new Float32Array(N), floor = new Float64Array(N);
  const kind = new Array(N).fill(KINDS.dust);
  const pos = new Float32Array(N * 3), look = new Float32Array(N * 3), col = new Float32Array(N * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aLook', new THREE.BufferAttribute(look, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {uPx: {value: 540}, uSun: {value: new THREE.Vector3(...SUN_DIR).normalize()}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 aLook; attribute vec4 aCol; uniform float uPx; uniform vec3 uSun;
      varying vec4 vCol; varying float vGlow, vSeed; varying vec2 vSun;
      void main() {
        vCol = aCol; vGlow = aLook.y; vSeed = aLook.z;
        vSun = (viewMatrix * vec4(uSun, 0.0)).xy * vec2(1.0, -1.0);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float px = aLook.x * uPx * projectionMatrix[1][1] / max(0.05, -mvPosition.z);
        // A grain never fills the view: near the eyes it fades.
        vCol.a *= smoothstep(0.25, 1.1, -mvPosition.z) * min(1.0, px / 1.2);
        gl_PointSize = clamp(px, 1.2, 380.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec4 vCol; varying float vGlow, vSeed; varying vec2 vSun;
      float hash2(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = dot(q, q);
        if (r > 1.0) discard;
        float a = 1.0 - r * r, lit = 1.0;
        if (vGlow < 0.5) {
          // A puff is ragged: clots of two sizes, its own for every grain; the side to the sun is brighter.
          vec2 s = q * 1.7 + vSeed * vec2(91.7, 37.3);
          float n = grain(s) * 0.62 + grain(s * 2.7 + 11.3) * 0.38;
          a = smoothstep(0.0, 0.62, (1.0 - r) * (0.38 + 1.25 * n) - 0.22 * r) * (0.55 + 0.75 * n) * (1.0 - r);
          lit = 0.78 + 0.62 * (n - 0.5) + 0.42 * dot(q, vSun);
        }
        a *= vCol.a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb * max(lit, 0.2), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'region-dust'; points.frustumCulled = false; points.renderOrder = 7;
  points.userData.noCast = true;
  view.scene.add(points);
  let next = 0, live = 0;
  const rnd = () => Math.random() * 2 - 1;

  const up = [0, 0, 0];
  function upAt(i) {
    const x = P[i * 3] - MOON_C[0], y = P[i * 3 + 1] - MOON_C[1], z = P[i * 3 + 2] - MOON_C[2], l = Math.hypot(x, y, z) || 1;
    up[0] = x / l; up[1] = y / l; up[2] = z / l;
    return l;
  }

  return {
    /** `n` grains from a point: velocity `v` with `spread` m/s to every side. */
    emit({p, v = [0, 0, 0], n = 1, spread = 0.4, size: s = 0.3, life: l = 1.8, kind: k = 'dust', jitter = 0.12}) {
      const K = KINDS[k] ?? KINDS.dust;
      for (let j = 0; j < n; j++) {
        const i = next; next = (next + 1) % N;
        for (let a = 0; a < 3; a++) { P[i * 3 + a] = p[a] + rnd() * jitter; V[i * 3 + a] = v[a] + rnd() * spread; }
        life[i] = l * (0.7 + 0.6 * Math.random()); age[i] = 0; size[i] = s * (0.6 + 0.8 * Math.random()); kind[i] = K;
        floor[i] = upAt(i) - 0.15;
      }
    },
    step(dt) {
      if (dt <= 0) return;
      live = 0;
      for (let i = 0; i < N; i++) {
        if (age[i] >= life[i]) continue;
        age[i] += dt;
        const h = upAt(i);
        for (let a = 0; a < 3; a++) { V[i * 3 + a] -= up[a] * GRAV * dt; P[i * 3 + a] += V[i * 3 + a] * dt; }
        if (h < floor[i] - 0.4 && age[i] > 0.2) age[i] = life[i];
        live++;
      }
    },
    draw(eye) {
      points.visible = live > 0;
      if (!live) return;
      mat.uniforms.uPx.value = view.renderer.domElement.height / 2;
      for (let i = 0; i < N; i++) {
        const k = life[i] > 0 ? age[i] / life[i] : 1;
        if (k >= 1) { look[i * 3] = 0; col[i * 4 + 3] = 0; pos[i * 3 + 2] = 1e5; continue; }
        const K = kind[i];
        for (let a = 0; a < 3; a++) { pos[i * 3 + a] = P[i * 3 + a] - eye[a]; col[i * 4 + a] = K.color[a]; }
        look[i * 3] = size[i] * (1 + (K.grow - 1) * k); look[i * 3 + 1] = K.glow; look[i * 3 + 2] = (i * 0.618034) % 1;
        col[i * 4 + 3] = K.a * Math.min(1, k / 0.06) * (1 - k) ** 1.2;
      }
      for (const a of ['position', 'aLook', 'aCol']) geo.attributes[a].needsUpdate = true;
    },
    get live() { return live; },
  };
}
