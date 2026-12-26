// Sparks, splinters and dust on the graphics card: a particle is written once
// when it is born (place, speed, pull, colour) and the shaders move it, so a
// frame costs nothing on the processor. Two draw calls a system: streaks
// that glow and puffs that do not. A system lives in its parent's frame; the
// world's one hangs on an anchor near the eyes (floating origin, ADR 0003).
import * as THREE from 'three';

const HEAD = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 iPos; attribute vec3 iVel; attribute vec3 iAcc;
  attribute vec4 iTime; // birth, life, size, growth
  attribute vec4 iCol;  // colour, alpha
  attribute vec2 iMore; // drag, seed
  uniform float uT;
  varying vec2 vUv; varying vec4 vC; varying float vA; varying float vS;
  float age() { return uT - iTime.x; }
  vec3 along(float t) { float k = iMore.x > 0.01 ? (1.0 - exp(-iMore.x * t)) / iMore.x : t; return iPos + iVel * k + 0.5 * iAcc * t * t; }
`;
const STREAK_V = HEAD + /* glsl */`
  void main() {
    float t = age(), a = t / iTime.y;
    vUv = position.xy; vC = iCol; vA = a; vS = iMore.y;
    if (a < 0.0 || a >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 mv = modelViewMatrix * vec4(along(t), 1.0);
    vec3 v = (modelViewMatrix * vec4(iVel * exp(-iMore.x * t) + iAcc * t, 0.0)).xyz;
    vec2 d = length(v.xy) > 1e-4 ? normalize(v.xy) : vec2(1.0, 0.0);
    float px = max(0.0, -mv.z) * 0.0011;
    float w = max(iTime.z, px), l = w + length(v.xy) * iTime.w;
    mv.xy += d * position.x * l + vec2(-d.y, d.x) * position.y * w;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }`;
const STREAK_F = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv; varying vec4 vC; varying float vA; varying float vS;
  void main() {
    #include <logdepthbuf_fragment>
    float r = length(vUv);
    float k = smoothstep(1.0, 0.15, r) * (1.0 - vA * vA);
    // White-hot at birth, its own colour, then a dull red.
    vec3 c = mix(mix(vec3(1.0), vC.rgb, smoothstep(0.0, 0.2, vA)), vC.rgb * vec3(1.0, 0.45, 0.2), smoothstep(0.45, 1.0, vA));
    gl_FragColor = vec4(pow(c, vec3(2.2)) * vC.a * k * 2.0, 1.0);
  }`;
const PUFF_V = HEAD + /* glsl */`
  void main() {
    float t = age(), a = t / iTime.y;
    vUv = position.xy; vC = iCol; vA = a; vS = iMore.y;
    if (a < 0.0 || a >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 mv = modelViewMatrix * vec4(along(t), 1.0);
    float s = iTime.z * (1.0 + iTime.w * sqrt(a)), r = vS * 6.2832 + (vS - 0.5) * t;
    mv.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy * s;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }`;
const PUFF_F = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vUv; varying vec4 vC; varying float vA; varying float vS;
  float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + vS * 91.7) * 43758.5); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    #include <logdepthbuf_fragment>
    float r = length(vUv);
    float w = n(vUv * 2.2 + vS * 9.0) * 0.65 + n(vUv * 5.1 - vS * 7.0) * 0.35;
    float k = smoothstep(1.0, 0.25, r + (w - 0.5) * 0.75) * smoothstep(0.0, 0.05, vA) * pow(max(1.0 - vA, 0.0), 1.3);
    if (k < 0.004) discard;
    gl_FragColor = vec4(vC.rgb * (0.82 + 0.36 * w), vC.a * k);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function pool(parent, n, material, name) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = {};
  for (const [k, s] of [['iPos', 3], ['iVel', 3], ['iAcc', 3], ['iTime', 4], ['iCol', 4], ['iMore', 2]]) {
    at[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
    at[k].setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, at[k]);
  }
  for (let i = 0; i < n; i++) at.iTime.setXYZW(i, -1e9, 1, 0, 0);
  g.instanceCount = n;
  const mesh = new THREE.Mesh(g, material);
  mesh.name = name; mesh.frustumCulled = false; mesh.visible = false;
  mesh.userData.noCast = true;
  parent.add(mesh);
  let next = 0, until = -1e9;
  return {
    mesh, at, n,
    put(t, p, v, acc, life, size, grow, c, a, drag) {
      const i = next; next = (next + 1) % n;
      at.iPos.setXYZ(i, p[0], p[1], p[2]); at.iVel.setXYZ(i, v[0], v[1], v[2]); at.iAcc.setXYZ(i, acc[0], acc[1], acc[2]);
      at.iTime.setXYZW(i, t, life, size, grow); at.iCol.setXYZW(i, c[0], c[1], c[2], a); at.iMore.setXY(i, drag, Math.random());
      for (const x of Object.values(at)) x.needsUpdate = true;
      until = Math.max(until, t + life);
    },
    live: (t) => t < until,
    /** The anchor moved by d: the live ones stay where they are. */
    shift(d) {
      const p = at.iPos.array;
      for (let i = 0; i < n; i++) { p[i * 3] -= d[0]; p[i * 3 + 1] -= d[1]; p[i * 3 + 2] -= d[2]; }
      at.iPos.needsUpdate = true;
    },
  };
}

/** A system of particles in `parent`'s frame. */
export function createParticles(parent, {name = 'particles', streaks = 512, puffs = 256, order = 3} = {}) {
  const uT = {value: 0};
  const base = {uniforms: {uT}, transparent: true, depthWrite: false};
  const S = pool(parent, streaks, new THREE.ShaderMaterial({...base, vertexShader: STREAK_V, fragmentShader: STREAK_F, blending: THREE.AdditiveBlending, toneMapped: false}), `${name}:streaks`);
  const P = pool(parent, puffs, new THREE.ShaderMaterial({...base, vertexShader: PUFF_V, fragmentShader: PUFF_F}), `${name}:puffs`);
  S.mesh.renderOrder = order + 0.5; P.mesh.renderOrder = order;
  let t0 = null;
  const Z = [0, 0, 0];
  const api = {
    /** A glowing streak: size is its half width, `long` its length per m/s. */
    streak: (t, p, v, {life = 0.5, size = 0.008, long = 0.02, color = [1, 0.7, 0.3], a = 2, acc = Z, drag = 0} = {}) => S.put(t - (t0 ??= t), p, v, acc, life, size, long, color, a, drag),
    /** A puff: size is its radius at birth, `grow` how much it grows by the end. */
    puff: (t, p, v, {life = 1, size = 0.1, grow = 3, color = [0.5, 0.5, 0.5], a = 0.5, acc = Z, drag = 0} = {}) => P.put(t - (t0 ??= t), p, v, acc, life, size, grow, color, a, drag),
    draw(t) {
      if (t0 == null) return;
      uT.value = t - t0;
      S.mesh.visible = S.live(uT.value); P.mesh.visible = P.live(uT.value);
    },
    shift(d) { S.shift(d); P.shift(d); },
    get live() { return S.mesh.visible || P.mesh.visible; },
  };
  return api;
}
