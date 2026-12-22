// The belt around the moon (ПВ-038 §6): far away a faint ring of particles,
// up close the core's own rocks (`rocks_near`) as instanced low-poly rocks:
// displaced icosahedrons, flat-shaded, clean colours (ice bluish white, ore
// reddish brown, stone grey). Marked rocks carry a small blinking beacon.
//
// Usage: const belt = createBelt(world, {atmosphere});
//        scene.add(belt.group); every frame: belt.update(cameraWorld, camera);
//        after a mark changes: belt.refresh().
import * as THREE from 'three';

const BELT_IN = 560_000;
const BELT_OUT = 660_000;
const BELT_HALF = 8_000;
const NEAR_R = 40_000;
const REFRESH_MOVE = 2_000;

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let s = seed || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function rockGeometry(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const r = rng(seed * 7919 + 13);
  // A few random lumps and flats, the same for every copy of a vertex.
  const lumps = [];
  for (let i = 0; i < 11; i++) {
    const z = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - z * z);
    lumps.push([q * Math.cos(a), z, q * Math.sin(a), (r() - 0.5) * 0.55, 0.35 + r() * 0.8]);
  }
  const cuts = [];
  for (let i = 0; i < 3; i++) {
    const z = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - z * z);
    cuts.push([q * Math.cos(a), z, q * Math.sin(a), 0.72 + r() * 0.2]);
  }
  const sx = 0.8 + r() * 0.45, sy = 0.62 + r() * 0.35, sz = 0.75 + r() * 0.4;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let k = 1;
    for (const [x, y, z, amp, w] of lumps) {
      const d = v.x * x + v.y * y + v.z * z;
      k += amp * Math.exp(-((1 - d) / (0.25 * w)) * 2);
    }
    // Cleaved faces: planes that press the lumps flat (soft, so no face flips).
    for (const [x, y, z, o] of cuts) {
      const d = v.x * x + v.y * y + v.z * z;
      if (d > 0.2) {
        const c = o / d;
        const h = Math.min(1, Math.max(0, 0.5 + (c - k) / 0.3));
        k = c + (k - c) * h - 0.15 * h * (1 - h);
      }
    }
    p.setXYZ(i, v.x * k * sx, v.y * k * sy, v.z * k * sz);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const KIND = {
  ice: [[0.42, 0.52, 0.62], [0.55, 0.63, 0.72]],
  ore: [[0.16, 0.075, 0.042], [0.24, 0.12, 0.065]],
  stone: [[0.11, 0.105, 0.10], [0.16, 0.152, 0.145]],
};

const ROCK_VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN;
varying vec3 vCol;
varying vec3 vView;
void main() {
  mat4 im = mat4(1.0);
  #ifdef USE_INSTANCING
  im = instanceMatrix;
  #endif
  vec4 wp = modelMatrix * im * vec4(position, 1.0);
  vView = wp.xyz;
  vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
  vCol = vec3(0.3);
  #ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;
const ROCK_FS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSunDir;
uniform vec3 uSunE;
uniform vec3 uMoonC;
varying vec3 vN;
varying vec3 vCol;
varying vec3 vView;
void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vN);
  float ndl = max(dot(N, uSunDir), 0.0);
  // Moonshine: the lit moon fills the shadowed side a little.
  vec3 toM = normalize(uMoonC - vView);
  float ms = max(dot(N, toM), 0.0) * 0.05 * max(0.0, dot(-toM, uSunDir) * 0.5 + 0.5);
  vec3 col = vCol * uSunE * (ndl + ms + 0.004) / PI;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * @param world MvpWorld: bodies(), rocks_near(x,y,z,r)
 * @param opts  {atmosphere (for the shared sun uniforms), particles = 60000, lines = 1080}
 * @returns {group, update(cameraWorld, camera), refresh(), dispose(), rocks (last list), stats}
 */
export function createBelt(world, opts = {}) {
  const moon = JSON.parse(world.bodies()).find((b) => b.key === 'moon') ?? {center: [0, 60_000_000, 0]};
  const mc = moon.center;
  const sunDir = opts.atmosphere ? opts.atmosphere.uniforms.uSunDir : {value: new THREE.Vector3(0.55, 0.42, 0.72).normalize()};
  const sunE = opts.atmosphere ? opts.atmosphere.uniforms.uSunE : {value: new THREE.Vector3(20, 20, 20)};
  const group = new THREE.Group();
  group.name = 'belt';

  // --- far ring of particles ------------------------------------------------
  const np = opts.particles ?? 60000;
  const r = rng(0xbe17);
  const pp = new Float32Array(np * 3);
  const pc = new Float32Array(np * 3);
  for (let i = 0; i < np; i++) {
    // Denser in the middle of the band, with two faint gaps.
    let rho;
    do { rho = BELT_IN + (BELT_OUT - BELT_IN) * (r() + r()) / 2; } while (Math.abs(rho - 585_000) < 3000 * r() || Math.abs(rho - 637_000) < 2000 * r());
    const a = r() * Math.PI * 2;
    const z = (r() + r() + r() - 1.5) * BELT_HALF * 0.9;
    pp.set([rho * Math.cos(a), rho * Math.sin(a), z], i * 3);
    const k = r();
    const c = k < 0.35 ? KIND.ice[0] : k < 0.6 ? KIND.ore[1] : KIND.stone[1];
    const b = 0.5 + r() * 0.8;
    pc.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), BELT_OUT + BELT_HALF);
  const pmat = new THREE.ShaderMaterial({
    uniforms: {uSunDir: sunDir, uSunE: sunE, uScale: {value: 1}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 color;
      uniform vec3 uSunDir;
      uniform float uScale;
      varying vec3 vCol;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float d = length(wp.xyz);
        // Real rocks are drawn near the camera; particles fade in beyond them.
        float fade = smoothstep(${NEAR_R * 0.6}.0, ${NEAR_R * 1.4}.0, d);
        float far = min(1.0, pow(150000.0 / d, 1.5));
        float phase = 0.35 + 0.65 * max(0.0, dot(-normalize(wp.xyz), -uSunDir) * 0.5 + 0.5);
        vCol = color * fade * far * phase;
        gl_PointSize = 1.6 * uScale;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uSunE;
      varying vec3 vCol;
      void main() {
        #include <logdepthbuf_fragment>
        if (dot(vCol, vec3(1.0)) < 1e-4) discard;
        gl_FragColor = vec4(vCol * uSunE.x * 0.03, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Points(pg, pmat);
  ring.name = 'belt-ring';
  ring.renderOrder = -999;
  group.add(ring);

  // --- near rocks -------------------------------------------------------------
  const SHAPES = 6;
  const rockMat = new THREE.ShaderMaterial({
    uniforms: {uSunDir: sunDir, uSunE: sunE, uMoonC: {value: new THREE.Vector3()}},
    vertexShader: ROCK_VS,
    fragmentShader: ROCK_FS,
  });
  const near = new THREE.Group();
  near.name = 'belt-rocks';
  group.add(near);
  const lods = [3, 2, 0].map((detail) => Array.from({length: SHAPES}, (_, s) => rockGeometry(s + 1, detail)));
  const cap = opts.maxRocks ?? 4096;
  const meshes = lods.map((shapes, li) => shapes.map((g, s) => {
    const m = new THREE.InstancedMesh(g, rockMat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color());
    m.count = 0;
    m.frustumCulled = false;
    m.name = `rock-lod${li}-${s}`;
    near.add(m);
    return m;
  }));

  // Beacons on marked rocks.
  const bmax = 64;
  const bpos = new Float32Array(bmax * 3);
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  bg.setDrawRange(0, 0);
  bg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const bmat = new THREE.ShaderMaterial({
    uniforms: {uTime: {value: 0}, uScale: {value: 1}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float uScale;
      varying float vD;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vD = length(wp.xyz);
        gl_PointSize = clamp(18.0 + 60000.0 / max(vD, 1.0), 18.0, 72.0) * uScale;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime;
      varying float vD;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(q, q);
        if (r2 > 1.0) discard;
        // A beacon: a flash every 1.1 s with a soft afterglow, always a dim core.
        float ph = mod(uTime, 1.1);
        float blink = 0.22 + 0.78 * exp(-ph * 7.0);
        float core = exp(-r2 * 60.0) * 7.0;
        float halo = exp(-r2 * 7.0) * 1.6 + exp(-r2 * 2.2) * 0.35;
        float flare = exp(-abs(q.y) * 40.0) * exp(-abs(q.x) * 2.5) + exp(-abs(q.x) * 40.0) * exp(-abs(q.y) * 2.5);
        float a = (core + halo + flare * 0.9) * blink;
        gl_FragColor = vec4(vec3(1.0, 0.55, 0.12) * a + vec3(core * blink * 0.35), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beacons = new THREE.Points(bg, bmat);
  beacons.frustumCulled = false;
  beacons.renderOrder = 10;
  beacons.name = 'belt-beacons';
  near.add(beacons);

  // --- decor: small rocks and dust (never in the core, never collide) ------
  // Deterministic per 4 km cell, drawn within 20 km of the camera so the
  // belt reads as a field of rocks at every scale; marked `decor`.
  const DECOR_CELL = 4000, DECOR_R = 20000, DECOR_CAP = 3000;
  const decorGeo = rockGeometry(97, 1);
  const decor = new THREE.InstancedMesh(decorGeo, rockMat, DECOR_CAP);
  decor.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  decor.setColorAt(0, new THREE.Color());
  decor.count = 0;
  decor.frustumCulled = false;
  decor.name = 'belt-decor-rocks';
  decor.userData.decor = true;
  near.add(decor);
  const DUST_BOX = 400;
  const nd = 900;
  const dp = new Float32Array(nd * 3);
  const dr = rng(0xd057);
  for (let i = 0; i < nd; i++) dp.set([dr() * DUST_BOX, dr() * DUST_BOX, dr() * DUST_BOX], i * 3);
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const dmat = new THREE.ShaderMaterial({
    uniforms: {uOff: {value: new THREE.Vector3()}, uSunE: sunE, uScale: {value: 1}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform vec3 uOff; uniform float uScale;
      varying float vA;
      void main() {
        vec3 p = mod(position - uOff, ${DUST_BOX}.0) - ${DUST_BOX / 2}.0;
        float d = length(p);
        vA = smoothstep(${DUST_BOX / 2}.0, ${DUST_BOX / 4}.0, d) * smoothstep(2.0, 12.0, d);
        gl_PointSize = 1.6 * uScale;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uSunE;
      varying float vA;
      void main() {
        #include <logdepthbuf_fragment>
        if (vA < 0.01) discard;
        gl_FragColor = vec4(vec3(0.5, 0.48, 0.45) * uSunE.x * 0.012 * vA, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dg, dmat);
  dust.frustumCulled = false;
  dust.name = 'belt-decor-dust';
  dust.userData.decor = true;
  group.add(dust);

  function rebuildDecor(cam) {
    let n = 0;
    const lx = cam[0] - mc[0], ly = cam[1] - mc[1];
    const ci = Math.floor(cam[0] / DECOR_CELL), cj = Math.floor(cam[1] / DECOR_CELL), ck = Math.floor(cam[2] / DECOR_CELL);
    const R = Math.ceil(DECOR_R / DECOR_CELL);
    void lx; void ly;
    for (let i = -R; i <= R && n < DECOR_CAP; i++) for (let j = -R; j <= R && n < DECOR_CAP; j++) for (let k = -R; k <= R && n < DECOR_CAP; k++) {
      const cx = (ci + i) * DECOR_CELL, cy = (cj + j) * DECOR_CELL, cz = (ck + k) * DECOR_CELL;
      const rr = rng(hashStr(`${ci + i},${cj + j},${ck + k}`));
      const cnt = 2 + Math.floor(rr() * 4);
      for (let m = 0; m < cnt && n < DECOR_CAP; m++) {
        const p = [cx + rr() * DECOR_CELL, cy + rr() * DECOR_CELL, cz + rr() * DECOR_CELL];
        const size = 8 * Math.pow(1 - rr() * 0.98, -0.6);
        const x = p[0] - mc[0], y = p[1] - mc[1], z = p[2] - mc[2];
        const rho = Math.hypot(x, y);
        if (rho < BELT_IN || rho > BELT_OUT || Math.abs(z) > BELT_HALF) continue;
        const dx = p[0] - cam[0], dy = p[1] - cam[1], dz = p[2] - cam[2];
        const dd = Math.hypot(dx, dy, dz);
        if (dd > DECOR_R || dd < size * 3) continue;
        e.set(rr() * 6.283, rr() * 6.283, rr() * 6.283);
        q.setFromEuler(e);
        sc.setScalar(Math.min(size, 90));
        tp.set(dx, dy, dz);
        mtx.compose(tp, q, sc);
        decor.setMatrixAt(n, mtx);
        const k2 = rr();
        const pal = k2 < 0.35 ? KIND.ice : k2 < 0.6 ? KIND.ore : KIND.stone;
        const t = rr();
        colr.setRGB(pal[0][0] + (pal[1][0] - pal[0][0]) * t, pal[0][1] + (pal[1][1] - pal[0][1]) * t, pal[0][2] + (pal[1][2] - pal[0][2]) * t);
        decor.setColorAt(n, colr);
        n++;
      }
    }
    decor.count = n;
    decor.instanceMatrix.needsUpdate = true;
    if (decor.instanceColor) decor.instanceColor.needsUpdate = true;
    stats.decor = n;
  }

  let anchor = null;
  let dirty = true;
  let rocks = [];
  const stats = {rocks: 0, near: 0, far: 0, marked: 0, queryMs: 0, decor: 0};
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const tp = new THREE.Vector3();
  const colr = new THREE.Color();
  const t0 = performance.now();

  function inReach(c) {
    const x = c[0] - mc[0], y = c[1] - mc[1], z = c[2] - mc[2];
    const rho = Math.hypot(x, y);
    return rho > BELT_IN - NEAR_R - 2000 && rho < BELT_OUT + NEAR_R + 2000 && Math.abs(z) < BELT_HALF + NEAR_R + 2000;
  }

  function rebuild(cam, K) {
    const tq = performance.now();
    anchor = [cam[0], cam[1], cam[2]];
    rocks = JSON.parse(world.rocks_near(cam[0], cam[1], cam[2], NEAR_R));
    stats.queryMs = performance.now() - tq;
    const counts = meshes.map((l) => l.map(() => 0));
    let nb = 0;
    for (const rk of rocks) {
      // A burst or fractured rock is gone: its fragments are drawn by the
      // mining module (work/mining.mjs), the rock itself not at all.
      if (rk.state === 'burst' || rk.state === 'fractured') continue;
      const h = hashStr(rk.id);
      const rr = rng(h);
      const s = h % SHAPES;
      const dx = rk.center[0] - anchor[0], dy = rk.center[1] - anchor[1], dz = rk.center[2] - anchor[2];
      const dist = Math.max(1, Math.hypot(dx, dy, dz) - rk.radius);
      // LOD by the size on screen with 2 km of margin: > 120 px, > 7 px, less.
      const px = (rk.radius * K) / (dist + REFRESH_MOVE);
      const pxNear = (rk.radius * K) / Math.max(1, dist - REFRESH_MOVE);
      const li = pxNear > 120 ? 0 : px > 7 ? 1 : 2;
      const m = meshes[li][s];
      const i = counts[li][s]++;
      if (i >= cap) continue;
      e.set(rr() * 6.283, rr() * 6.283, rr() * 6.283);
      q.setFromEuler(e);
      sc.setScalar(rk.radius);
      tp.set(dx, dy, dz);
      mtx.compose(tp, q, sc);
      m.setMatrixAt(i, mtx);
      const pal = KIND[rk.kind] ?? KIND.stone;
      const t = rr();
      colr.setRGB(pal[0][0] + (pal[1][0] - pal[0][0]) * t, pal[0][1] + (pal[1][1] - pal[0][1]) * t, pal[0][2] + (pal[1][2] - pal[0][2]) * t);
      m.setColorAt(i, colr);
      if (rk.marked && nb < bmax) {
        bpos.set([dx, dy, dz + rk.radius * 1.15 + 1.5], nb * 3);
        nb++;
      }
    }
    meshes.forEach((l, li) => l.forEach((m, s) => {
      m.count = Math.min(cap, counts[li][s]);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }));
    bg.attributes.position.needsUpdate = true;
    bg.setDrawRange(0, nb);
    stats.rocks = rocks.length;
    stats.near = counts[0].reduce((a, b) => a + b, 0) + counts[1].reduce((a, b) => a + b, 0);
    stats.far = counts[2].reduce((a, b) => a + b, 0);
    stats.marked = nb;
    rebuildDecor(anchor);
    dirty = false;
  }

  return {
    group,
    stats,
    get rocks() { return rocks; },
    /** Re-read the rocks near the camera on the next update (after a mark, a burst, a fracture). */
    refresh() { dirty = true; },
    update(cameraWorld, camera) {
      const c = cameraWorld;
      ring.position.set(mc[0] - c[0], mc[1] - c[1], mc[2] - c[2]);
      rockMat.uniforms.uMoonC.value.copy(ring.position);
      const lines = opts.lines ?? 1080;
      pmat.uniforms.uScale.value = bmat.uniforms.uScale.value = lines / 1080;
      bmat.uniforms.uTime.value = (performance.now() - t0) / 1000;
      if (!inReach(c)) {
        near.visible = false;
        dust.visible = false;
        anchor = null;
        return;
      }
      near.visible = true;
      dust.visible = true;
      dmat.uniforms.uOff.value.set(((c[0] % DUST_BOX) + DUST_BOX) % DUST_BOX, ((c[1] % DUST_BOX) + DUST_BOX) % DUST_BOX, ((c[2] % DUST_BOX) + DUST_BOX) % DUST_BOX);
      dmat.uniforms.uScale.value = lines / 1080;
      const K = lines / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov ?? 60) / 2));
      if (dirty || !anchor || Math.hypot(c[0] - anchor[0], c[1] - anchor[1], c[2] - anchor[2]) > REFRESH_MOVE) rebuild(c, K);
      near.position.set(anchor[0] - c[0], anchor[1] - c[1], anchor[2] - c[2]);
    },
    dispose() {
      pg.dispose(); pmat.dispose(); rockMat.dispose(); bg.dispose(); bmat.dispose(); decorGeo.dispose(); decor.dispose(); dg.dispose(); dmat.dispose();
      for (const l of lods) for (const g of l) g.dispose();
      for (const l of meshes) for (const m of l) m.dispose();
    },
  };
}
