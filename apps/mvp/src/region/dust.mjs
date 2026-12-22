// Small things that fly on the moon: dust from wheels and shots, sparks,
// the breath of a broken machine. There is no air to hold them, so a grain
// goes up and comes down along its own arc at 1.62 m/s² and leaves no cloud.
// One set of points for everything; a part asks for a puff:
//   R.dust.emit({p: system point, v: velocity, n?, spread?, size?, life?, kind?})
import * as THREE from 'three';
import {MOON_C} from '../game/frames.mjs';

const N = 1400, GRAV = 1.62;
const KINDS = {
  dust: {color: [0.42, 0.41, 0.39], a: 0.34, grow: 1.6, glow: 0},
  smoke: {color: [0.10, 0.10, 0.105], a: 0.5, grow: 2.6, glow: 0},
  steam: {color: [0.75, 0.80, 0.84], a: 0.32, grow: 3.0, glow: 0},
  water: {color: [0.55, 0.75, 0.85], a: 0.55, grow: 1.1, glow: 0},
  spark: {color: [3.4, 1.9, 0.6], a: 1, grow: 0.5, glow: 1},
  ember: {color: [2.4, 0.7, 0.15], a: 0.9, grow: 0.8, glow: 1},
};

export function createDust(R) {
  const {view} = R;
  const P = new Float64Array(N * 3), V = new Float32Array(N * 3), life = new Float32Array(N), age = new Float32Array(N), size = new Float32Array(N), floor = new Float64Array(N);
  const kind = new Array(N).fill(KINDS.dust);
  const pos = new Float32Array(N * 3), look = new Float32Array(N * 2), col = new Float32Array(N * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aLook', new THREE.BufferAttribute(look, 2).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {uPx: {value: 540}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 aLook; attribute vec4 aCol; uniform float uPx;
      varying vec4 vCol; varying float vGlow;
      void main() {
        vCol = aCol; vGlow = aLook.y;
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
      varying vec4 vCol; varying float vGlow;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = dot(q, q);
        if (r > 1.0) discard;
        float a = vCol.a * mix((1.0 - r) * (1.0 - r), 1.0 - r * r, vGlow);
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb, a);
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
        if (k >= 1) { look[i * 2] = 0; col[i * 4 + 3] = 0; pos[i * 3 + 2] = 1e5; continue; }
        const K = kind[i];
        for (let a = 0; a < 3; a++) { pos[i * 3 + a] = P[i * 3 + a] - eye[a]; col[i * 4 + a] = K.color[a]; }
        look[i * 2] = size[i] * (1 + (K.grow - 1) * k); look[i * 2 + 1] = K.glow;
        col[i * 4 + 3] = K.a * Math.min(1, k / 0.06) * (1 - k) ** 1.2;
      }
      for (const a of ['position', 'aLook', 'aCol']) geo.attributes[a].needsUpdate = true;
    },
    get live() { return live; },
  };
}
