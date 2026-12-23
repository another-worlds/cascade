// Water and steam of the everyday things: one stream (a sink, a kettle, a
// flask over a pot) and the drops of a shower. On the moon they fall slowly:
// a drop needs a whole second from the shower's head to the floor. Steam is a
// few soft puffs over what is hot.
import * as THREE from 'three';
import {VOICES, kit} from '../../audio/voices.mjs';
import {ramp} from '../../audio/engine.mjs';

const G = 1.62, V0 = 0.55, S0 = 1.15;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** How long water falls `h` metres that left with `v`. */
const fallT = (h, v = V0) => (-v + Math.sqrt(v * v + 2 * G * Math.max(0, h))) / G;

VOICES.daily_stream ??= {bus: 'sfx', spatial: true, make(E, g) {
  const k = kit(E), a = k.filt('bandpass', 1700, 1.0), b = k.filt('bandpass', 540, 2.0), ag = k.gain(0.45), bg = k.gain(0.7);
  k.chain(k.noise('white'), a, ag, g); k.chain(k.noise('pink'), b, bg, g);
  k.lfo(8.7, 0.20, bg.gain); k.lfo(5.9, 0.14, ag.gain);
  return {sources: k.sources, set(p, t, last) { ramp(b.frequency, 400 + 700 * (p.full ?? 0), t, 0.08, last, 'b'); }};
}};
/** A shower: rain on tiles, wide and soft. */
VOICES.daily_shower ??= {bus: 'sfx', spatial: true, make(E, g) {
  const k = kit(E);
  k.chain(k.noise('white'), k.filt('highpass', 1400), k.filt('lowpass', 7200), k.gain(0.34), g);
  const b = k.gain(0.5); k.chain(k.noise('pink'), k.filt('bandpass', 760, 0.9), b, g); k.lfo(6.3, 0.12, b.gain);
  return {sources: k.sources};
}};

export function createWater(R) {
  const {scene} = R.view;
  // ---- one rope of water, thinner as it speeds up
  const N = 14, M = 8, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * M * 3), nor = new Float32Array((N + 1) * M * 3), idx = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
  const mat = new THREE.MeshPhysicalMaterial({color: 0xd9f3ff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x2c5a70, emissiveIntensity: 0.35, depthWrite: false});
  const rope = new THREE.Mesh(geo, mat);
  rope.name = 'daily:stream'; rope.visible = false; rope.frustumCulled = false; rope.renderOrder = 3; rope.castShadow = false;
  // ---- drops: the shower's, and the splashes at a stream's foot
  const COUNT = 190, dropMat = mat.clone(); dropMat.opacity = 0.5;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), dropMat, COUNT);
  drops.name = 'daily:drops'; drops.visible = false; drops.frustumCulled = false; drops.renderOrder = 3; drops.castShadow = false;
  scene.add(rope, drops);
  // ---- steam
  const SN = 48, sPos = new Float32Array(SN * 3), sLook = new Float32Array(SN * 2), sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage)); sGeo.setAttribute('aLook', new THREE.BufferAttribute(sLook, 2).setUsage(THREE.DynamicDrawUsage));
  const sMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {uPx: {value: 540}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 aLook; uniform float uPx; varying float vA, vS;
      void main() {
        vA = aLook.y; vS = fract(position.x * 7.0 + position.y * 3.0);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aLook.x * uPx * projectionMatrix[1][1] / max(0.05, -mvPosition.z), 0.0, 300.0);
        vA *= smoothstep(0.12, 0.35, -mvPosition.z);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying float vA, vS;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
        if (r > 1.0) discard;
        float n = 0.75 + 0.25 * sin(q.x * 4.0 + vS * 9.0) * sin(q.y * 5.0 + vS * 7.0);
        gl_FragColor = vec4(vec3(0.72, 0.75, 0.77), vA * (1.0 - r) * (1.0 - r) * n);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const steam = new THREE.Points(sGeo, sMat);
  steam.name = 'daily:steam'; steam.frustumCulled = false; steam.visible = false; steam.renderOrder = 7; steam.userData.noCast = true;
  scene.add(steam);

  const st = {on: false, p: null, up: [0, 1, 0], ax: [1, 0, 0], az: [0, 0, 1], floor: 0.2, t0: 0, t1: -9, full: 0, clock: 0};
  const sh = {on: false, p: null, up: [0, 1, 0], ax: [1, 0, 0], az: [0, 0, 1], floor: 2, t0: 0, t1: -9};
  const m = new THREE.Matrix4(), X = V(), Y = V(), Z = V(), WATER = new THREE.Color(0xd9f3ff), TEA = new THREE.Color(0xc07a35), black = new THREE.Color(0x2c5a70), warm = new THREE.Color(0x5a2c10);
  const hot = []; // this picture's hot points: {p: system point, h: height, r: size, k: density}
  return {
    st, sh,
    /** Water falls from the system point `p` in the frame `f`, `floor` metres down. */
    run(p, f, floor, {tea = false} = {}) {
      if (!st.on) { st.t0 = st.clock; st.on = true; }
      st.p = p; st.up = f.dirToSys([0, 1, 0]); st.ax = f.dirToSys([1, 0, 0]); st.az = f.dirToSys([0, 0, 1]); st.floor = floor;
      mat.color.copy(tea ? TEA : WATER); mat.emissive.copy(tea ? warm : black);
    },
    stop() { if (st.on) { st.on = false; st.t1 = st.clock; } },
    shower(p, f, floor) { if (!sh.on) { sh.t0 = st.clock; sh.on = true; } sh.p = p; sh.up = f.dirToSys([0, 1, 0]); sh.ax = f.dirToSys([1, 0, 0]); sh.az = f.dirToSys([0, 0, 1]); sh.floor = floor; },
    dry() { if (sh.on) { sh.on = false; sh.t1 = st.clock; } },
    /** Steam over a hot point, for this picture. */
    steam(p, h = 0.16, r = 0.05, k = 0.2) { if (hot.length < 4) hot.push({p, h, r, k}); },
    step(dt) { st.clock += dt; },
    draw(eye) {
      const a = st.clock - st.t0, b = st.clock - st.t1, live = st.p && (st.on || b < fallT(st.floor) + 0.02);
      rope.visible = !!live;
      if (live) {
        const y0 = !st.on ? V0 * b + G * b * b / 2 : 0, y1 = Math.min(st.floor, V0 * a + G * a * a / 2);
        X.set(...st.ax); Y.set(...st.up); Z.set(...st.az);
        for (let i = 0; i <= N; i++) {
          const y = y0 + Math.max(0, y1 - y0) * i / N, v = Math.sqrt(V0 * V0 + 2 * G * y), r = 0.0062 * Math.sqrt(V0 / v), w = st.clock * 13 - y * 60;
          for (let j = 0; j < M; j++) {
            const t = j / M * Math.PI * 2, rr = r * (1 + 0.20 * Math.sin(t * 2 + w) + 0.12 * Math.sin(w * 1.7 + i)), c = Math.cos(t), s = Math.sin(t), k = (i * M + j) * 3;
            pos[k] = X.x * c * rr + Z.x * s * rr - Y.x * y; pos[k + 1] = X.y * c * rr + Z.y * s * rr - Y.y * y; pos[k + 2] = X.z * c * rr + Z.z * s * rr - Y.z * y;
            nor[k] = X.x * c + Z.x * s; nor[k + 1] = X.y * c + Z.y * s; nor[k + 2] = X.z * c + Z.z * s;
          }
        }
        geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
        rope.position.set(st.p[0] - eye[0], st.p[1] - eye[1], st.p[2] - eye[2]);
      }
      // Drops.
      let n = 0;
      const put = (o, y, x, z, r, long) => {
        if (n >= COUNT) return;
        X.set(...o.ax).multiplyScalar(r); Y.set(...o.up).multiplyScalar(r * long); Z.set(...o.az).multiplyScalar(r);
        m.makeBasis(X, Y, Z).setPosition(o.p[0] - eye[0] + o.ax[0] * x + o.az[0] * z - o.up[0] * y, o.p[1] - eye[1] + o.ax[1] * x + o.az[1] * z - o.up[1] * y, o.p[2] - eye[2] + o.ax[2] * x + o.az[2] * z - o.up[2] * y);
        drops.setMatrixAt(n++, m);
      };
      if (live && st.on && a > fallT(st.floor)) for (let i = 0; i < 7; i++) { const u = st.clock * 2.1 + i * 0.37, t = u % 1, q = i * 2.4 + Math.floor(u) * 1.7; put(st, st.floor - (0.24 * t - 0.62 * t * t) * 0.5, Math.cos(q) * t * 0.06, Math.sin(q) * t * 0.06, 0.0034 * (1 - t * 0.6), 1.1); }
      const T = fallT(sh.floor, S0), sb = st.clock - sh.t1;
      if (sh.p && (sh.on || sb < T + 0.4)) {
        for (let i = 0; i < 156; i++) {
          const u = st.clock / T + i * 0.618034, t = (u % 1) * T, born = st.clock - t;
          if (born < sh.t0 || (!sh.on && born > sh.t1)) continue;
          const q = i * 2.39996 + Math.floor(u) * 1.3, r = 0.080 * Math.sqrt((i % 39) / 39) * (1 + 0.8 * t), y = S0 * t + G * t * t / 2;
          put(sh, y, Math.cos(q) * r, Math.sin(q) * r, 0.0030, 3.2 + 2.2 * t);
        }
        if (st.clock - sh.t0 > T) for (let i = 0; i < 18; i++) { const u = st.clock * 1.7 + i * 0.29, t = u % 1, q = i * 2.4 + Math.floor(u) * 1.7, r = 0.16 * Math.abs(Math.sin(q * 3)) + t * 0.10; if (!sh.on && sb > T) continue; put(sh, sh.floor - (0.42 * t - 0.6 * t * t) * 0.5, Math.cos(q) * r, Math.sin(q) * r, 0.0036 * (1 - t * 0.6), 1.1); }
      }
      drops.count = n; drops.visible = n > 0; if (n) drops.instanceMatrix.needsUpdate = true;
      // Steam.
      let i = 0;
      const U = R.game.frameUp(R.g.frame);
      for (const h of hot) {
        for (let j = 0; j < 12 && i < SN; j++, i++) {
          const t = (st.clock * 0.42 + j / 12 + (j * 7 % 5) * 0.017) % 1, y = h.h * t * (1.35 - 0.35 * t), s = 0.018 * t * Math.sin(st.clock * 1.1 + j * 2.1), c = 0.018 * t * Math.cos(st.clock * 0.9 + j * 1.7);
          sPos[i * 3] = h.p[0] - eye[0] + U[0] * y + s; sPos[i * 3 + 1] = h.p[1] - eye[1] + U[1] * y + s * 0.3; sPos[i * 3 + 2] = h.p[2] - eye[2] + U[2] * y + c;
          sLook[i * 2] = h.r * (0.35 + 1.1 * t); sLook[i * 2 + 1] = h.k * Math.min(1, t / 0.15) * (1 - t) * (1 - t);
        }
      }
      hot.length = 0;
      steam.visible = i > 0; sGeo.setDrawRange(0, i);
      if (i) { sMat.uniforms.uPx.value = R.view.renderer.domElement.height / 2; sGeo.attributes.position.needsUpdate = sGeo.attributes.aLook.needsUpdate = true; }
    },
    voices(T, ear) {
      if (st.on && st.clock - st.t0 > 0.12) T.daily_stream = {gain: 0.15, pos: ear.toEar(st.p), full: st.full};
      if (sh.on && st.clock - sh.t0 > 0.35) T.daily_shower = {gain: 0.22, pos: ear.toEar([0, 1, 2].map((i) => sh.p[i] - sh.up[i] * 1.2))};
    },
    fallT,
  };
}
