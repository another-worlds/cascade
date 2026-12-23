// What is thrown. The left button winds the arm up (the longer, the farther),
// letting it go throws; the canister's own beam marks where it would come to
// rest, so the arc can be judged before it is thrown. The right button lets
// the lever go while it is still in the hand: then the fuse runs there. The
// core counts the flight, the smoke, the fragments and the flash
// (region/arms/throws.rs); here they are seen and heard.
import * as THREE from 'three';
import {thingMesh} from '../things.mjs';
import {throwMove} from '../hands/moves.mjs';
import {add, sub, mad, dot, dist, norm, len} from '../../game/math.mjs';
import {THROWN} from './shapes.mjs';

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const N = 44, CLOUDS = 4;
const NAME = {smoke: 'Дымовая', frag: 'Осколочная', stun: 'Светошумовая'};
/** How loud a thing is at `d` metres. */
const fall = (d, ref, far) => (d >= far ? 0 : Math.pow(ref / Math.max(ref, d), 1.05) * cl((far - d) / (far * 0.3)));

/** A soft lump of smoke, drawn once: the alpha of a puff. */
function puffTexture() {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d', {willReadFrequently: true}), im = x.createImageData(n, n);
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (u, v) => { const i = Math.floor(u), j = Math.floor(v), f = u - i, k = v - j, a = f * f * (3 - 2 * f), b = k * k * (3 - 2 * k); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n * 2 - 1, v = j / n * 2 - 1, r = Math.hypot(u, v), m = noise(i / 15, j / 15) * 0.55 + noise(i / 7 + 9, j / 7 + 4) * 0.3 + noise(i / 3.4 + 3, j / 3.4) * 0.15;
    const a = cl((1 - r) * 1.7) ** 1.25 * cl(0.42 + m * 1.05 - r * 0.42), k = (j * n + i) * 4, l = 205 + 50 * m;
    im.data[k] = im.data[k + 1] = im.data[k + 2] = l; im.data[k + 3] = Math.round(255 * a);
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true;
  return t;
}

/** Billows that repeat without a seam, for the smoke seen from inside. */
function billows() {
  const n = 128, px = new Uint8Array(n * n * 4), h = (i, j, m, s) => { const v = Math.sin(((i % m) + m) % m * 127.1 + ((j % m) + m) % m * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let v = 0, a = 0.5, sum = 0;
    for (const m of [4, 8, 16, 32]) { const x = i / n * m, y = j / n * m, p = Math.floor(x), q = Math.floor(y), u = x - p, w = y - q, e = u * u * (3 - 2 * u), o = w * w * (3 - 2 * w); v += a * ((h(p, q, m, m) * (1 - e) + h(p + 1, q, m, m) * e) * (1 - o) + (h(p, q + 1, m, m) * (1 - e) + h(p + 1, q + 1, m, m) * e) * o); sum += a; a *= 0.55; }
    const k = (j * n + i) * 4; px[k] = px[k + 1] = px[k + 2] = Math.round(255 * cl((v / sum - 0.5) * 1.7 + 0.5)); px[k + 3] = 255;
  }
  const t = new THREE.DataTexture(px, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function createThrows(R) {
  const {g, view} = R, data = R.data.arms.throw, rig = R.hands.rig, ctx = R.hands.ctx;
  const S = {on: false, k: 0, aim: null, aimT: -1, cook: 0, thrown: 0, booms: 0, since: 0, id: null};
  const held = () => { const h = R.hands.held?.(); return h && THROWN[h.kind] != null && !R.W.tool ? h : null; };
  const free = () => !g.seated && !g.anim && !g.pose && !R.devices.wrist?.open && R.st.law?.status !== 'arrest';
  const now = () => (R.st.t ?? 0) + Math.max(0, g.t - R.stT);
  const upHere = () => R.game.frameUp(g.frame);

  // ---- the mark of the beam: where it comes to rest, and how far it reaches
  const root = new THREE.Group(); root.name = 'arms-throws'; view.scene.add(root);
  const line = (r0, r1, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending})); m.visible = false; m.renderOrder = 7; root.add(m); return m; };
  const mark = line(0.17, 0.215, 0.95), dotm = line(0.0, 0.045, 1), reach = line(0.985, 1, 0.55);
  const beadGeo = new THREE.SphereGeometry(0.022, 10, 8), beads = new THREE.InstancedMesh(beadGeo, new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}), 16);
  beads.count = 0; beads.frustumCulled = false; beads.renderOrder = 7; root.add(beads);

  // ---- the bodies in the air
  const pool = {};
  for (const k of Object.keys(THROWN)) pool[k] = Array.from({length: 3}, () => { const m = thingMesh(k, {kind: k}); m.visible = false; m.userData.busy = false; root.add(m); return m; });
  const flying = []; // {id, kind, path, dt, t0, end, m, axis, w, toks}
  const lamp = new THREE.PointLight(0xffc890, 0, 70, 1.7); lamp.name = 'arms-burst'; lamp.userData.air = {unseen: true}; view.scene.add(lamp);
  const L = {at: null, t: -9, k: 0, s: 0.4}, star = new THREE.Sprite(new THREE.SpriteMaterial({map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', {willReadFrequently: true}), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,0.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
  star.visible = false; star.renderOrder = 8; root.add(star);
  let jolt = 0;

  // ---- the smoke: soft lumps that always face the eyes
  const cloudGeo = new THREE.InstancedBufferGeometry(), at = new Float32Array(N * CLOUDS * 3), sz = new Float32Array(N * CLOUDS * 4);
  { const q = new THREE.PlaneGeometry(2, 2); cloudGeo.index = q.index; cloudGeo.setAttribute('position', q.attributes.position); cloudGeo.setAttribute('uv', q.attributes.uv); }
  cloudGeo.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage)); cloudGeo.setAttribute('aS', new THREE.InstancedBufferAttribute(sz, 4).setUsage(THREE.DynamicDrawUsage));
  cloudGeo.instanceCount = 0;
  const cloudMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {uMap: {value: puffTexture()}, uUp: {value: new THREE.Vector3(0, 1, 0)}, uLit: {value: 0.62}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 aAt; attribute vec4 aS; uniform vec3 uUp;
      varying vec2 vUv; varying float vA, vH; varying vec2 vUp;
      void main() {
        vec4 mv = viewMatrix * vec4(aAt, 1.0);
        float c = cos(aS.z), s = sin(aS.z);
        mv.xy += mat2(c, s, -s, c) * position.xy * aS.x;
        vUv = uv; vUp = (viewMatrix * vec4(uUp, 0.0)).xy; vUp = mat2(c, -s, s, c) * vUp;
        vA = aS.y * smoothstep(0.35, 1.5, -mv.z);
        vH = dot(mv.xyz, (viewMatrix * vec4(uUp, 0.0)).xyz) - aS.w; // over the ground the cloud stands on
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uMap; uniform float uLit; varying vec2 vUv, vUp; varying float vA, vH;
      void main() {
        #include <logdepthbuf_fragment>
        // It thins to the ground: no straight line where a lump goes into it.
        vec4 t = texture2D(uMap, vUv); float a = t.a * vA * smoothstep(-0.02, 0.45, vH); if (a < 0.004) discard;
        float top = dot(vUv * 2.0 - 1.0, vUp) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.30, 0.32, 0.35), vec3(0.86, 0.88, 0.90), top) * (0.72 + 0.4 * t.r) * uLit;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const smoke = new THREE.Mesh(cloudGeo, cloudMat); smoke.name = 'arms-smoke'; smoke.frustumCulled = false; smoke.renderOrder = 9; smoke.userData.noCast = true; root.add(smoke);
  // Inside a cloud: shells round the eyes, the farthest first, each as thick as the smoke between it and the one before.
  // So a wall two steps away is seen, and a man ten steps away is not.
  const SHELL = [0.55, 0.9, 1.3, 1.75, 2.3, 3.0, 3.9, 5.2, 7.2, 11.5];
  const fogGeo = new THREE.InstancedBufferGeometry(), shells = new Float32Array(SHELL.length * 2);
  { const q = new THREE.SphereGeometry(1, 48, 28); fogGeo.index = q.index; fogGeo.setAttribute('position', q.attributes.position); }
  SHELL.forEach((x, i) => { const k = (SHELL.length - 1 - i) * 2; shells[k] = SHELL[i - 1] ?? 0.1; shells[k + 1] = x; });
  fogGeo.setAttribute('aR', new THREE.InstancedBufferAttribute(shells, 2)); fogGeo.instanceCount = SHELL.length;
  const fogMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide,
    uniforms: {uN: {value: billows()}, uC: {value: new THREE.Vector4()}, uUp: cloudMat.uniforms.uUp, uE: {value: new THREE.Vector3(1, 0, 0)}, uLit: cloudMat.uniforms.uLit, uK: {value: 0}, uT: {value: 0}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 aR; uniform float uT; varying vec3 vD; varying vec2 vR;
      void main() {
        vD = position; vR = aR;
        // The shells are wavy, so no circles are seen on the ground.
        float w = sin(position.x * 7.0 + aR.y * 5.1 + uT * 0.31) * sin(position.y * 9.0 - aR.y * 3.7 + uT * 0.23) * sin(position.z * 8.0 + aR.y * 7.3 - uT * 0.27);
        gl_Position = projectionMatrix * viewMatrix * vec4(position * aR.y * (1.0 + 0.17 * w), 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uN; uniform vec4 uC; uniform vec3 uUp, uE; uniform float uLit, uK, uT; varying vec3 vD; varying vec2 vR;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 v = normalize(vD);
        float b = dot(v, uC.xyz), q = b * b - dot(uC.xyz, uC.xyz) + uC.w * uC.w;
        if (q <= 0.0) discard;
        float s = sqrt(q), l = min(b + s, vR.y) - max(max(b - s, 0.0), vR.x);
        if (l <= 0.0) discard;
        // Thinner to the edge of the cloud: no circle is seen on the sky.
        l *= smoothstep(1.0, 0.6, sqrt(max(dot(uC.xyz, uC.xyz) - (b > 0.0 ? b * b : 0.0), 0.0)) / uC.w);
        float h = dot(v, uUp), a = atan(dot(v, uE), dot(v, cross(uUp, uE))) / 6.2831853;
        vec2 uv = vec2(a * 5.0 + vR.y * 0.37 + uT * 0.017 / (0.6 + vR.y * 0.3), h * 1.2 + vR.y * 0.61 - uT * 0.017);
        float n = texture2D(uN, uv).r * 0.62 + texture2D(uN, uv * 2.0 + 0.31).r * 0.38;
        n = mix(n, 0.5, smoothstep(0.72, 0.97, abs(h)));
        float A = 1.0 - exp(-uK * l * (0.05 + 2.3 * n * n));
        vec3 c = mix(vec3(0.30, 0.32, 0.35), vec3(0.86, 0.88, 0.90), clamp(h * 0.42 + 0.52, 0.0, 1.0)) * (0.42 + 0.95 * n) * uLit;
        gl_FragColor = vec4(c, A);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const fog = new THREE.Mesh(fogGeo, fogMat); fog.name = 'arms-fog'; fog.frustumCulled = false; fog.renderOrder = 10; fog.userData.noCast = true; fog.visible = false; root.add(fog);
  const seeds = new Map(); // cloud → its lumps
  function lumps(id) {
    if (!seeds.has(id)) {
      let s = (id * 2654435761 + 12345) >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, a = [];
      for (let i = 0; i < N; i++) { const u = r() * 2 * Math.PI, q = Math.sqrt(r()) * 0.74, h = -0.16 + r() * 0.78; a.push([Math.cos(u) * q, h * (1 - q * 0.5), Math.sin(u) * q, 0.34 + r() * 0.16, r() * 6.28, (r() - 0.5) * 0.22, r() * 6.28]); }
      if (seeds.size > 8) seeds.clear();
      seeds.set(id, a);
    }
    return seeds.get(id);
  }
  /** A cloud's size now, 0…1, as the core has it; and how thick it still is. */
  const grown = (c, t) => { const k = cl((t - c.t0) / Math.max(0.01, c.grow)); return [1 - (1 - k) * (1 - k), cl((c.t1 - t) / 4)]; };
  function drawSmoke(eye) {
    const list = R.st.arms?.clouds ?? [], t = now(), up = upHere(), X = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], a = norm([up[1] * X[2] - up[2] * X[1], up[2] * X[0] - up[0] * X[2], up[0] * X[1] - up[1] * X[0]]), b = [up[1] * a[2] - up[2] * a[1], up[2] * a[0] - up[0] * a[2], up[0] * a[1] - up[1] * a[0]];
    let n = 0, inside = 0, near = 0;
    for (const c of list.slice(-CLOUDS)) {
      const d = dist(c.at, eye); if (d > 500) continue;
      const [k, thin] = grown(c, t), rr = c.r * k * (1 + 0.28 * (1 - thin));
      if (k <= 0) continue;
      inside = Math.max(inside, cl((rr * 0.95 - d) / 1.6) * thin);
      const low = dot(sub(c.at, eye), up) - 0.05;
      // How much of the shells there is: they come as the eyes come near the cloud.
      const s = cl((rr * 0.95 + 1.8 - d) / 1.8) * thin;
      if (s > near) { near = s; fogMat.uniforms.uC.value.set(c.at[0] - eye[0], c.at[1] - eye[1], c.at[2] - eye[2], rr * 0.95); }
      for (const m of lumps(c.id)) {
        const w = t * m[5] + m[6], x = m[0] * rr + Math.sin(w) * 0.22, z = m[2] * rr + Math.cos(w * 0.8) * 0.22, y = m[1] * rr + Math.sin(w * 0.6 + 1) * 0.16;
        for (let i = 0; i < 3; i++) at[n * 3 + i] = c.at[i] - eye[i] + a[i] * x + up[i] * y + b[i] * z;
        sz[n * 4] = m[3] * rr * 1.12 + 0.22; sz[n * 4 + 1] = 0.9 * Math.min(1, thin * 1.1) * cl(0.35 + k); sz[n * 4 + 2] = m[4] + t * m[5]; sz[n * 4 + 3] = low; n++;
      }
    }
    cloudGeo.instanceCount = n; smoke.visible = n > 0;
    if (n) { cloudGeo.attributes.aAt.needsUpdate = true; cloudGeo.attributes.aS.needsUpdate = true; cloudMat.uniforms.uUp.value.set(up[0], up[1], up[2]); }
    fog.visible = near > 0.01;
    if (fog.visible) { const u = fogMat.uniforms; u.uK.value = 0.95 * near; u.uT.value = t % 4096; u.uE.value.set(a[0], a[1], a[2]); }
    S.inside = inside;
  }

  // ---- the flash in the eyes
  const white = document.createElement('div');
  Object.assign(white.style, {position: 'fixed', inset: '0', pointerEvents: 'none', opacity: '0', background: '#f4f8fb'});
  document.body.appendChild(white);
  let blind = 0;
  function eyes() {
    const s = R.st.arms?.stun, t = now();
    const k = s && t < s.until ? cl((s.until - t) / Math.max(0.1, s.until - s.t0)) : 0, o = s ? s.k * cl(k * 1.7) ** 1.4 : 0;
    if (Math.abs(o - blind) > 0.004 || (o === 0 && blind !== 0)) { blind = o; white.style.opacity = o.toFixed(3); }
  }

  // ---- the throw
  /** The speed of the throw now: a little above the look, with the body's own. */
  function speed() {
    const {eye, dir} = R.eyeDir(), up = upHere(), [lo, hi] = data.speed, v = lo + (hi - lo) * S.k, d = norm(add(dir, up.map((x) => x * 0.16)));
    return {vel: add(d.map((x) => x * v), g.frame.dirToSys(g.body.vel)), pos: add(mad(eye, dir, 0.42), up.map((x) => x * -0.06))};
  }
  function aimNow() {
    if (g.t - S.aimT < 0.1) return;
    S.aimT = g.t;
    const r = JSON.parse(R.core.act(JSON.stringify({kind: 'arms_aim', actor_pos: R.eyeDir().eye, ...speed()})));
    S.aim = r.ok ? r : null;
  }
  function stopThrow() { S.on = false; S.aim = null; S.k = 0; mark.visible = dotm.visible = reach.visible = false; beads.count = 0; }
  function wind(h) {
    Object.assign(S, {on: true, k: 0, aim: null, aimT: -1, t: 0});
    R.sfx(h.kind === 'smoke' ? 'armPin' : 'armPin', {gain: 0.5});
    rig.play(throwMove(rig, {kind: h.kind, data: h.data, hold: () => S.on && g.keys.has('Mouse0'), let: () => letGo(h), end: stopThrow}));
    return true;
  }
  function letGo(h) {
    if (!S.on) return;
    R.folk?.tell?.();
    const r = R.act('arms_throw', speed(), null, 2.5);
    stopThrow();
    if (!r.ok) return;
    S.thrown++; S.cook = 0;
    R.hands.store.forget?.(h.id);
    R.sfx('armLever', {gain: 0.45}); R.sfx('armSwing', {gain: 0.5});
    const m = pool[r.kind].find((x) => !x.userData.busy) ?? pool[r.kind][0]; m.userData.busy = true;
    // Where it turns sharply it has met something.
    const toks = []; for (let i = 1; i + 1 < r.path.length && toks.length < 6; i++) { const a = sub(r.path[i], r.path[i - 1]), b = sub(r.path[i + 1], r.path[i]), la = len(a), lb = len(b); if (la > 0.02 && lb > 0.005 && dot(a, b) / (la * lb) < 0.9) toks.push([i * r.dt, r.path[i], cl(la / r.dt / 9)]); }
    flying.push({id: r.id, kind: r.kind, path: r.path, dt: r.dt, t0: g.t, end: g.t + r.boom_s, m, axis: new THREE.Vector3(0.8, 0.2, 0.55).normalize(), w: 9, toks, at: r.at});
  }
  function boom(d) {
    S.booms++;
    const eye = R.game.eyeWorld(), l = dist(d.at, eye), up = d.up ?? upHere(), c = mad(d.at, up, 0.3), out = (kind, v, n, spread, size, life) => R.dust.emit({p: c, v, n, spread, size, life, kind, jitter: 0.08});
    const i = flying.findIndex((f) => f.kind === d.kind && dist(f.at, d.at) < 0.6);
    if (i >= 0) { const f = flying[i]; if (d.kind === 'smoke') { f.left = g.t + (data.kinds.smoke.s ?? 26); f.path = [f.at, f.at]; f.end = f.left; } else { f.m.visible = false; f.m.userData.busy = false; flying.splice(i, 1); } }
    if (d.kind === 'smoke') { R.sfx('armSmoke', {gain: cl(fall(l, 6, 90)), at: d.at, far: cl(l / 90)}); return; }
    L.at = mad(d.at, up, 1.2); L.t = g.t;
    if (d.kind === 'frag') {
      L.k = 1100; L.s = 0.34; lamp.color.setHex(0xffb870);
      out('spark', up.map((x) => x * 1), 3, 0, Math.max(2.6, l * 0.012), 0.11); out('spark', up.map((x) => x * 3.2), 54, 11, 0.05, 0.85); out('ember', up.map((x) => x * 2.6), 10, 4.2, 0.09, 1.2);
      out('smoke', up.map((x) => x * 1.5), 20, 2.6, 0.6, 1.8); out('dust', up.map((x) => x * 2.6), 34, 4.4, 0.45, 2.6);
      R.sfx('armFrag', {gain: cl(fall(l, 20, 900)), at: d.at, far: cl(l / 900)});
      jolt = Math.max(jolt, cl(1 - l / 34));
    } else {
      L.k = 5200; L.s = 0.5; lamp.color.setHex(0xeef4ff);
      out('spark', up.map((x) => x * 1), 2, 0, Math.max(3.4, l * 0.02), 0.09); out('spark', up.map((x) => x * 2), 20, 7, 0.04, 0.4); out('steam', up.map((x) => x * 1.1), 8, 1.3, 0.4, 1.6);
      R.sfx('armFlash', {gain: cl(fall(l, 18, 700)), at: d.at, far: cl(l / 700)});
      jolt = Math.max(jolt, cl(1 - l / 22) * 0.6);
    }
  }

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), VU = new THREE.Vector3(), C = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1), VP = new THREE.Vector3();
  return {
    S, flying, held,
    get busy() { return S.on; },
    press(code) {
      const h = held();
      if (S.on && code === 'KeyG') {
        if (S.cook) { R.toast('Чеки уже нет', 'бросайте', 2); return true; }
        stopThrow(); rig.stop(); return true;
      }
      if (S.on && code === 'Mouse2') {
        if (S.cook || h?.kind === 'smoke') { if (h?.kind === 'smoke') R.toast('Дымовая откроется там, куда упадёт'); return true; }
        const r = R.act('arms_cook', {}, null, 2.5); if (r.ok) { S.cook = g.t + r.left; S.beep = 99; R.sfx('armLever', {gain: 0.5}); }
        return true;
      }
      if (!h || !free()) return false;
      if (code === 'Mouse0') {
        if (S.on || rig.cur) return true;
        const u = R.st.arms?.unpaid?.[h.id];
        if (u) { R.toast('Сначала оплатите', `${u.price} кр у терминала`); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
        return wind(h);
      }
      return false;
    },
    step(dt) {
      const h = held();
      if (h?.id !== S.id) { S.id = h?.id ?? null; S.since = g.t; }
      if (!h && S.on) stopThrow();
      if (S.on) {
        // The strength is what the button gathered: the arm's swing after it adds nothing, so the mark tells the truth.
        if (g.keys.has('Mouse0')) S.t += dt;
        S.k = cl(S.t / data.wind_s); aimNow();
        if (S.cook) { const n = Math.ceil((S.cook - g.t) * 2); if (n < S.beep) { S.beep = n; R.sfx('armBeep', {gain: 0.35}); } }
      }
      if (S.cook && g.t > S.cook + 0.5) S.cook = 0;
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i], t = g.t - f.t0;
        while (f.toks.length && t >= f.toks[0][0]) { const [, p, k] = f.toks.shift(), l = dist(p, R.game.eyeWorld()); R.sfx('armTok', {gain: 0.55 * k * cl(fall(l, 5, 60)) + 0.02, at: p, far: cl(l / 60)}); }
        if (g.t > f.end + 1.2) { f.m.visible = false; f.m.userData.busy = false; flying.splice(i, 1); }
      }
      if (jolt > 0.01) { if (dt > 0) { g.body.pitch = cl(g.body.pitch + (Math.random() - 0.42) * 0.05 * jolt, -1.48, 1.48); g.body.yaw += (Math.random() - 0.5) * 0.05 * jolt; } jolt *= Math.exp(-dt * 7); } else jolt = 0;
      eyes();
    },
    fact(f) {
      const d = f.data ?? f;
      if (f.kind === 'arms_boom') { boom(d); if (S.on && !held()) { stopThrow(); rig.stop(); } }
      if (f.kind === 'player_stun') R.toast('Вас ослепило', `${Math.max(1, Math.round(d.s ?? 3))} с`, 2);
    },
    draw(eye, cq) {
      drawSmoke(eye);
      for (const f of flying) {
        const t = g.t - f.t0, x = Math.min(f.path.length - 1.0001, Math.max(0, t / f.dt)), i = Math.floor(x), k = x - i, a = f.path[i], b = f.path[Math.min(i + 1, f.path.length - 1)], up = R.geo.axes(...R.geo.xz(a))[1];
        f.m.visible = true; f.m.position.set(a[0] + (b[0] - a[0]) * k - eye[0], a[1] + (b[1] - a[1]) * k - eye[1], a[2] + (b[2] - a[2]) * k - eye[2]);
        // It tumbles, then lies on its side.
        const rest = cl(((f.path.length - 1) * f.dt - t) / 0.8);
        f.m.quaternion.setFromUnitVectors(UP, VU.set(up[0], up[1], up[2])).multiply(Q.setFromAxisAngle(f.axis, Math.PI / 2 + f.w * t * rest));
      }
      const age = g.t - L.t; lamp.intensity = age >= 0 && age < L.s ? L.k * (1 - age / L.s) ** 2 : 0;
      star.visible = age >= 0 && age < 0.16;
      if (lamp.intensity > 0 || star.visible) { const p = sub(L.at, eye); lamp.position.set(p[0], p[1], p[2]); star.position.copy(lamp.position); star.scale.setScalar(L.k > 2000 ? 9 : 5); star.material.opacity = cl(1 - age / 0.16); star.material.color.copy(lamp.color).multiplyScalar(3); }
      // The beam's mark.
      const A = S.on ? S.aim : null, h = held();
      mark.visible = dotm.visible = !!A; reach.visible = !!A && h?.kind !== 'smoke'; beads.count = 0;
      if (!A || !h) return;
      const up = upHere(), near = dist(A.at, eye) < A.r + 0.4 && h.kind !== 'smoke';
      Q.setFromUnitVectors(UP, VU.set(up[0], up[1], up[2]));
      C.setHex(near ? 0xff4630 : THROWN[h.kind]).multiplyScalar(2.2);
      const gr = A.ground ?? A.at, p = sub(mad(gr, up, 0.05), eye), s = cl(dist(gr, eye) / 9, 1, 3);
      for (const m of [mark, dotm, reach]) { m.position.set(p[0], p[1], p[2]); m.quaternion.copy(Q); m.scale.setScalar(m === reach ? A.r : s); m.material.color.copy(C); }
      // Beads of light along the arc, thicker with the distance.
      const path = A.path ?? []; let n = 0; beads.material.color.copy(C).multiplyScalar(0.5);
      for (let i = 1; i < path.length && n < 16; i++) { const v = sub(path[i], eye), l = len(v); if (l < 0.9) continue; beads.setMatrixAt(n++, M4.compose(VP.set(v[0], v[1], v[2]), Q, ONE.setScalar(cl(l / 7, 0.55, 3)))); }
      beads.count = n; if (n) beads.instanceMatrix.needsUpdate = true;
    },
    prompt() {
      const h = held();
      if (!h || !free()) return null;
      if (S.on) {
        const l = S.aim ? dist(S.aim.at, R.game.eyeWorld()) : 0, near = S.aim && h.kind !== 'smoke' && l < S.aim.r;
        const a = `${NAME[h.kind]}: ${S.aim ? `${l.toFixed(0)} м` : '…'}${near ? ' · заденет вас' : ''}`;
        return [a, S.cook ? `запал ${Math.max(0, S.cook - g.t).toFixed(1).replace('.', ',')} с · отпустите` : `отпустить — бросок · ${h.kind === 'smoke' ? '' : 'ПКМ — держать с запалом · '}G — убрать`];
      }
      if (g.t - S.since < 6) return [h.data?.name ?? NAME[h.kind], 'держать ЛКМ — замах, отпустить — бросок · G — убрать'];
      return null;
    },
    voices(A, ear) {
      const s = R.st.arms?.stun, t = now();
      if (s && t < s.until) { const k = cl((s.until - t) / Math.max(0.1, s.until - s.t0)); A.armRing = {gain: 0.5 * s.k * k, k}; }
      const c = (R.st.arms?.clouds ?? []).filter((x) => t - x.t0 < 9).map((x) => ({x, d: dist(x.at, R.game.eyeWorld())})).sort((a, b) => a.d - b.d)[0];
      if (c && c.d < 40) A.armHiss = {gain: 0.4 * (1 - (t - c.x.t0) / 9) * ear.fall(c.d, 2, 40), pos: ear.toEar(c.x.at)};
    },
  };
}
