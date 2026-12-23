// What burns on the roads and what calls for help. A wreck burns out in a
// minute: tongues of fire, embers on their arcs, a cell that bursts late. The
// driver of a truck under attack sends up red flares: one floats for half a
// minute over the plain in the moon's weak pull and is seen for kilometres.
import * as THREE from 'three';
import {add, sub, mad, scale, dist, qrot, clamp} from '../../game/math.mjs';

const FIRES = 3, TONGUES = 26, BURN = 62;
const FLARE = {every: 25, life: 28, v: 24, g: 1.62};

export function createBurn(R, shots) {
  const {g, view} = R;

  // ---- tongues of fire: upright leaves of light that turn to the eyes
  const n = FIRES * TONGUES, leaf = new THREE.PlaneGeometry(1, 1).translate(0, 0.46, 0), geo = new THREE.InstancedBufferGeometry();
  geo.index = leaf.index; geo.setAttribute('position', leaf.attributes.position); geo.setAttribute('uv', leaf.attributes.uv);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), life = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  at.setUsage(THREE.DynamicDrawUsage); life.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAt', at); geo.setAttribute('aLife', life); geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {uT: {value: 0}, uUp: {value: new THREE.Vector3(0, 1, 0)}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aAt; attribute vec3 aLife; uniform vec3 uUp;
      varying vec2 vUv; varying vec3 vLife;
      void main() {
        vUv = uv; vLife = aLife;
        vec3 up = normalize((viewMatrix * vec4(uUp, 0.0)).xyz), side = normalize(cross(up, vec3(0.0, 0.0, 1.0)) + vec3(1e-4, 0.0, 0.0));
        vec4 mvPosition = modelViewMatrix * vec4(aAt.xyz, 1.0);
        mvPosition.xyz += side * position.x * aAt.w * 0.72 + up * position.y * aAt.w * 1.25;
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv; varying vec3 vLife; uniform float uT;
      float wave(vec2 p) { return sin(p.x * 2.7 + sin(p.y * 2.1)) * sin(p.y * 3.3 + sin(p.x * 1.9)); }
      void main() {
        #include <logdepthbuf_fragment>
        float y = vUv.y, s = vLife.y * 17.0;
        float x = (vUv.x * 2.0 - 1.0) + y * (0.42 * wave(vec2(s, y * 2.6 - uT * 5.5 - s)) + 0.16 * wave(vec2(s + 4.0, y * 6.0 - uT * 9.0)));
        float w = 1.12 * pow(max(y, 0.0), 0.42) * pow(max(1.0 - y, 0.0), 0.85) + 0.001;
        float a = 1.0 - smoothstep(0.12, 1.0, abs(x) / w);
        a *= smoothstep(0.0, 0.10, y) * vLife.z * smoothstep(0.0, 0.16, vLife.x) * (1.0 - smoothstep(0.55, 1.0, vLife.x));
        if (a < 0.004) discard;
        // Low numbers on purpose: the film curve turns bright orange into cream.
        vec3 c = mix(vec3(1.55, 0.72, 0.17), vec3(0.62, 0.11, 0.012), clamp(y * 1.15 + vLife.x * 0.55 - a * 0.4, 0.0, 1.0));
        gl_FragColor = vec4(c, a * 0.8);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const flames = new THREE.Mesh(geo, mat);
  flames.name = 'squads-flames'; flames.frustumCulled = false; flames.visible = false; flames.renderOrder = 7; flames.userData.noCast = true;
  view.scene.add(flames);

  // ---- glows that keep a size on the glass however far they are: the flares
  const G = 4, gPos = new Float32Array(G * 3), gCol = new Float32Array(G * 4), gPx = new Float32Array(G * 2), gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3).setUsage(THREE.DynamicDrawUsage));
  gGeo.setAttribute('aCol', new THREE.BufferAttribute(gCol, 4).setUsage(THREE.DynamicDrawUsage));
  gGeo.setAttribute('aPx', new THREE.BufferAttribute(gPx, 2).setUsage(THREE.DynamicDrawUsage));
  const gMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uPx: {value: 540}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aCol; attribute vec2 aPx; uniform float uPx; varying vec4 vCol;
      void main() {
        vCol = aCol;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = min(420.0, max(aPx.y * uPx / 540.0, aPx.x * uPx * projectionMatrix[1][1] / max(0.5, -mvPosition.z)));
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec4 vCol;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = length(q);
        if (r > 1.0) discard;
        float a = vCol.a * pow(1.0 - r, 2.6);
        gl_FragColor = vec4(vCol.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const glows = new THREE.Points(gGeo, gMat);
  glows.name = 'squads-flare'; glows.frustumCulled = false; glows.visible = false; glows.renderOrder = 7; glows.userData.noCast = true;
  view.scene.add(glows);

  // ---- two lamps for the pool: the nearest fire, the flare
  const hearth = new THREE.PointLight(0xff8b3c, 0, 46, 1.8), red = new THREE.PointLight(0xff2f1c, 0, 520, 1.7);
  hearth.name = 'squads-fire'; red.name = 'squads-flare-light'; hearth.userData.air = red.userData.air = {unseen: true};
  view.scene.add(hearth, red);

  const fires = []; // {car, t0, burst, seed}
  const calls = new Map(); // raid → when its first flare goes up
  const up = (p) => R.geo.axes(...R.geo.xz(p))[1];
  let puff = 0;

  /** A vehicle blew up: it burns for a minute. */
  function wreck(id) {
    const c = R.vehicles.byId(id);
    if (!c || fires.some((f) => f.car === c)) return;
    fires.push({car: c, t0: g.t, burst: g.t + 5 + Math.random() * 9, seed: Math.random() * 50});
    if (fires.length > 8) fires.shift();
  }
  const power = (f) => { const a = g.t - f.t0; return a < 0 || a > BURN ? 0 : Math.min(1, 0.35 + a / 2.2) * clamp((BURN - a) / 26, 0, 1) * (R.daily?.fire.heatOf(f.car.id) ?? 1); }; // foam takes it down (daily/fire.mjs)

  /** The flares that are in the air: {p, k 0…1, d}. */
  function flares() {
    const out = [];
    for (const r of R.st.squads?.raids ?? []) {
      if (r.phase !== 'fight') { calls.delete(r.id); continue; }
      const c = R.vehicles.byId(r.truck);
      if (!c || (c.flags & R.vehicles.FLAG.wreck)) continue;
      if (!calls.has(r.id)) calls.set(r.id, {t0: g.t + 1.6, n: -1});
      const q = calls.get(r.id), all = g.t - q.t0;
      if (all < 0) continue;
      const k = Math.floor(all / FLARE.every), eye = R.game.eyeWorld();
      if (k !== q.n) { q.n = k; q.from = c.pos.slice(); q.a = k * 2.4 + r.id; if (dist(c.pos, eye) < 700) shots.sound('sqRocket', c.pos, 12, 700, 0.6); }
      for (const m of [k, k - 1]) {
        const a = all - m * FLARE.every;
        if (m < 0 || a > FLARE.life || !q.from) continue;
        const u = up(q.from), [e, , w] = R.geo.axes(...R.geo.xz(q.from)), h = 2.4 + FLARE.v * a - FLARE.g * a * a / 2;
        const p = mad(mad(mad(q.from, u, h), e, Math.cos(q.a) * a * 1.5), w, Math.sin(q.a) * a * 1.5);
        out.push({p, k: Math.min(1, a * 3) * clamp((FLARE.life - a) / 4, 0, 1), d: dist(p, eye), v: FLARE.v - FLARE.g * a, u});
      }
    }
    return out;
  }

  let sky = [];
  function step(dt) {
    sky = flares();
    if (dt <= 0) return;
    puff += dt;
    const tick = puff > 0.11;
    if (tick) puff = 0;
    for (let i = fires.length - 1; i >= 0; i--) {
      const f = fires[i], k = power(f), c = f.car;
      if (g.t - f.t0 > BURN || g.t < f.t0 || !(c.flags & R.vehicles.FLAG.wreck) && g.t - f.t0 > 1.5) { fires.splice(i, 1); continue; }
      if (c.d > 900 || !tick) continue;
      const u = up(c.pos), q = (x, y, z) => add(c.pos, qrot(c.q, [x, y, z])), r = () => Math.random() - 0.5;
      R.dust.emit({p: q(r() * 1.6, 1.3, r() * 2.6), v: scale(u, 2.4 + 3 * Math.random()), n: 1, spread: 0.7, size: 0.07, life: 2.6, kind: 'ember'});
      if (Math.random() < 0.8 * k) R.dust.emit({p: q(r() * 1.4, 1.7, r() * 2.2), v: scale(u, 2.2 + 1.8 * Math.random()), n: 1, spread: 0.5, size: 0.75, life: 2.8, kind: 'smoke'});
      if (Math.random() < 0.55 * k) shots.sound('sqCrack', c.pos, 5, 90, 0.5 * k);
      if (g.t > f.burst) {
        f.burst = Infinity;
        R.dust.emit({p: q(0, 1.1, 0), v: scale(u, 3.5), n: 26, spread: 4.6, size: 0.06, life: 1.9, kind: 'spark'});
        R.dust.emit({p: q(0, 1.2, 0), v: scale(u, 1), n: 1, spread: 0, size: 2.4, life: 0.1, kind: 'spark'});
        shots.sound('sqBlast', c.pos, 12, 700, 0.55);
      }
    }
    if (tick) for (const s of sky) if (s.d < 1600) R.dust.emit({p: s.p, v: scale(s.u, s.v * 0.4), n: 1, spread: 0.6, size: Math.max(0.16, s.d * 0.0012), life: 1.5, kind: 'ember'});
  }

  function draw(eye) {
    // Fires: the nearest three.
    const list = fires.map((f) => ({f, k: power(f), d: f.car.d ?? dist(f.car.pos, eye)})).filter((x) => x.k > 0 && x.d < 1400).sort((a, b) => a.d - b.d).slice(0, FIRES);
    let i = 0;
    for (const {f, k} of list) {
      const c = f.car, base = sub(c.pos, eye), W = (c.def.wid ?? 2) * 0.34, L = (c.def.len ?? 4) * 0.32;
      for (let j = 0; j < TONGUES; j++) {
        const s = (j * 0.618034 + f.seed) % 1, z = (j * 0.7548777 + f.seed * 1.7) % 1, rate = 1.1 + 0.9 * s, a = (g.t * rate + s * 7) % 1, turn = Math.floor(g.t * rate + s * 7);
        const h = (Math.sin(turn * 12.9898 + j * 78.233) * 43758.5453) % 1, v = qrot(c.q, [(s * 2 - 1) * W + h * 0.2, 0.55 + 0.35 * z + a * 0.55, (z * 2 - 1) * L]);
        at.setXYZW(i, base[0] + v[0], base[1] + v[1], base[2] + v[2], k * (0.75 + 1.15 * Math.abs(h)) * (0.65 + 0.5 * Math.sin(a * Math.PI)));
        life.setXYZ(i, a, (s + z) % 1, k);
        i++;
      }
    }
    geo.instanceCount = i; flames.visible = i > 0;
    if (i) { at.needsUpdate = life.needsUpdate = true; mat.uniforms.uT.value = g.t % 600; const u = up(list[0].f.car.pos); mat.uniforms.uUp.value.set(...u); }
    const hot = list[0];
    hearth.intensity = hot && hot.d < 320 ? 190 * hot.k * (0.82 + 0.18 * Math.sin(g.t * 17.3) * Math.sin(g.t * 11.1 + 1)) : 0;
    if (hearth.intensity > 0) { const p = sub(mad(hot.f.car.pos, up(hot.f.car.pos), 2.1), eye); hearth.position.set(p[0], p[1], p[2]); }
    // Flares: a hard core and a wide soft light round it.
    let m = 0;
    for (const s of sky.slice(0, 2)) {
      const p = sub(s.p, eye), f = s.k * (0.86 + 0.14 * Math.sin(g.t * 23 + m));
      for (const [size, px, a, c] of [[0.9, 9, 1, [5, 1.7, 1.2]], [16, 74, 0.55, [3, 0.22, 0.10]]]) {
        gPos.set(p, m * 3); gCol.set([c[0], c[1], c[2], a * f], m * 4); gPx.set([size, px], m * 2); m++;
      }
    }
    glows.visible = m > 0; gGeo.setDrawRange(0, m);
    if (m) { gMat.uniforms.uPx.value = view.renderer.domElement.height / 2; for (const a of ['position', 'aCol', 'aPx']) gGeo.attributes[a].needsUpdate = true; }
    const near = sky.reduce((a, b) => (!a || b.d < a.d ? b : a), null);
    red.intensity = near && near.d < 900 ? 900 * near.k : 0;
    if (red.intensity > 0) { const p = sub(near.p, eye); red.position.set(p[0], p[1], p[2]); }
  }
  return {wreck, step, draw, fires, get sky() { return sky; }};
}
