// The marks that shots leave: one sheet of eight looks and four draw calls
// for all of them. On a wall or the ground a mark multiplies what is behind
// it (grey changes nothing), so it sits in any light; cracks in glass and
// in a dark screen are painted over. A ship's gun digs a pit in sunlit soil:
// a light apron of fresh ground and a bowl with its own shadow, seen from the
// seat among the black shadows of a low sun. The core keeps the marks in a ring
// (mvp/impact.rs); a mark's number is the seed of its look (ADR 0004).
import * as THREE from 'three';
import {SUN_DIR} from '../planet.mjs';

const N = 256; // a cell of the sheet
const rng = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

/** A cell: draws in −1…1. */
function cell(ctx, i, cols, f) {
  ctx.save();
  ctx.translate((i % cols + 0.5) * N, (Math.floor(i / cols) + 0.5) * N);
  ctx.beginPath(); ctx.rect(-N / 2 + 1, -N / 2 + 1, N - 2, N - 2); ctx.clip();
  ctx.scale(N / 2, N / 2);
  f(ctx, rng(i + 11));
  ctx.restore();
}
function blob(c, r, k0, k1, x = 0, y = 0) {
  const g = c.createRadialGradient(x, y, r * 0.02, x, y, r);
  g.addColorStop(0, k0); g.addColorStop(1, k1);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
const grey = (v, a) => `rgba(${v},${v},${v},${a})`;
function crack(c, rnd, a, r0, r1, w, col) {
  c.strokeStyle = col; c.lineWidth = w; c.beginPath();
  let r = r0, q = a;
  c.moveTo(Math.cos(q) * r, Math.sin(q) * r);
  while (r < r1) { r += 0.06 + rnd() * 0.12; q += (rnd() - 0.5) * 0.34; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
  c.stroke();
}
function splat(c, rnd, n, r0, r1, col, s0, s1) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) { const a = rnd() * 7, r = r0 + (r1 - r0) * rnd(), s = s0 + (s1 - s0) * rnd(); c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, 7); c.fill(); }
}

/** 0 metal, 1 concrete, 2 regolith, 3 rock, 4 a gun's burn, 5 a gun's crater. Grey 128 changes nothing. */
function multiplySheet() {
  const cv = document.createElement('canvas');
  cv.width = N * 4; cv.height = N * 2;
  const x = cv.getContext('2d', {willReadFrequently: true});
  x.fillStyle = grey(128, 1); x.fillRect(0, 0, cv.width, cv.height);
  cell(x, 0, 4, (c, r) => { // a molten pit with soot round it
    blob(c, 0.95, grey(40, 0.85), grey(128, 0));
    for (let i = 0; i < 16; i++) crack(c, r, r() * 7, 0.25, 0.5 + r() * 0.4, 0.02, grey(60, 0.5));
    blob(c, 0.42, grey(16, 1), grey(30, 0.4));
    c.strokeStyle = grey(226, 0.9); c.lineWidth = 0.055; c.beginPath(); c.arc(0, 0, 0.33, 0.4, 5.4); c.stroke();
    blob(c, 0.26, grey(6, 1), grey(18, 0.9));
  });
  cell(x, 1, 4, (c, r) => { // a chip of concrete: pale broken edge, dark heart, cracks
    blob(c, 0.98, grey(168, 0.55), grey(128, 0));
    c.fillStyle = grey(196, 0.95); c.beginPath();
    for (let i = 0; i <= 15; i++) { const a = i / 15 * Math.PI * 2, q = 0.4 + 0.16 * r(); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    c.closePath(); c.fill();
    c.fillStyle = grey(70, 0.9); c.beginPath();
    for (let i = 0; i <= 11; i++) { const a = i / 11 * Math.PI * 2, q = 0.2 + 0.1 * r(); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q + 0.03, Math.sin(a) * q + 0.03); }
    c.closePath(); c.fill();
    for (let i = 0; i < 5; i++) crack(c, r, i * 1.27 + r(), 0.32, 0.62 + r() * 0.3, 0.018, grey(58, 0.85));
    splat(c, r, 26, 0.45, 0.92, grey(190, 0.6), 0.01, 0.035);
  });
  const pit = (rim, rays) => (c, r) => { // a small crater, lit from one side
    blob(c, 0.98, grey(214, 0.75), grey(128, 0));
    for (let i = 0; i < rays; i++) crack(c, r, r() * 7, 0.45, 0.7 + r() * 0.28, 0.05, grey(224, 0.5));
    const g = c.createLinearGradient(-0.4, -0.5, 0.4, 0.5);
    g.addColorStop(0, grey(18, 1)); g.addColorStop(0.55, grey(78, 1)); g.addColorStop(1, grey(214, 1));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rim, 0, 7); c.fill();
    blob(c, rim * 0.7, grey(52, 0.9), grey(74, 0));
    const g2 = c.createLinearGradient(-0.5, -0.6, 0.5, 0.6);
    g2.addColorStop(0, grey(206, 0.9)); g2.addColorStop(1, grey(60, 0.8));
    c.strokeStyle = g2; c.lineWidth = 0.075; c.beginPath(); c.arc(0, 0, rim + 0.03, 0, 7); c.stroke();
    splat(c, r, 34, rim + 0.05, 0.95, grey(88, 0.55), 0.008, 0.028);
  };
  cell(x, 2, 4, pit(0.42, 14));
  cell(x, 3, 4, (c, r) => { // rock: a sharp pale chip
    blob(c, 0.8, grey(156, 0.5), grey(128, 0));
    c.fillStyle = grey(202, 0.9); c.beginPath();
    for (let i = 0; i <= 9; i++) { const a = i / 9 * Math.PI * 2, q = 0.3 + 0.26 * r(); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    c.closePath(); c.fill();
    blob(c, 0.3, grey(58, 0.9), grey(150, 0));
    for (let i = 0; i < 4; i++) crack(c, r, i * 1.6 + r(), 0.3, 0.9, 0.022, grey(52, 0.8));
  });
  cell(x, 4, 4, (c, r) => { // a ship's gun on a wall: a wide burn, torn in the middle
    blob(c, 0.99, grey(20, 0.95), grey(128, 0));
    for (let i = 0; i < 26; i++) crack(c, r, r() * 7, 0.3, 0.6 + r() * 0.38, 0.045, grey(26, 0.5));
    c.fillStyle = grey(8, 1); c.beginPath();
    for (let i = 0; i <= 17; i++) { const a = i / 17 * Math.PI * 2, q = 0.22 + 0.16 * r(); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    c.closePath(); c.fill();
    c.strokeStyle = grey(214, 0.75); c.lineWidth = 0.03; c.stroke();
    splat(c, r, 30, 0.4, 0.92, grey(12, 0.6), 0.01, 0.04);
  });
  cell(x, 5, 4, (c, r) => { // a gun's crater: a wide burn, dark tongues, a bowl lit from one side
    blob(c, 0.99, grey(22, 1), grey(128, 0));
    for (let i = 0; i < 22; i++) crack(c, r, r() * 7, 0.4, 0.66 + r() * 0.32, 0.07, grey(34, 0.6));
    const g = c.createLinearGradient(-0.3, -0.42, 0.3, 0.42);
    g.addColorStop(0, grey(8, 1)); g.addColorStop(0.5, grey(46, 1)); g.addColorStop(1, grey(206, 1));
    c.fillStyle = g; c.beginPath();
    for (let i = 0; i <= 22; i++) { const a = i / 22 * Math.PI * 2, q = 0.4 + 0.05 * r(); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    c.closePath(); c.fill();
    const g2 = c.createLinearGradient(-0.4, -0.5, 0.4, 0.5);
    g2.addColorStop(0, grey(244, 1)); g2.addColorStop(0.6, grey(96, 0.8)); g2.addColorStop(1, grey(26, 0.9));
    c.strokeStyle = g2; c.lineWidth = 0.085; c.stroke();
    splat(c, r, 40, 0.5, 0.95, grey(30, 0.6), 0.01, 0.045);
  });
  const t = new THREE.CanvasTexture(cv);
  t.generateMipmaps = true; t.anisotropy = 8;
  return t;
}

/** 0 glass, 1 a broken screen, 2 a burnt lamp, 3 a hot spot. */
function paintSheet() {
  const cv = document.createElement('canvas');
  cv.width = N * 4; cv.height = N;
  const x = cv.getContext('2d', {willReadFrequently: true});
  cell(x, 0, 4, (c, r) => {
    blob(c, 0.5, 'rgba(235,245,250,0.5)', 'rgba(235,245,250,0)');
    for (let i = 0; i < 15; i++) crack(c, r, i * 0.42 + r() * 0.3, 0.1, 0.55 + r() * 0.42, 0.013 + r() * 0.012, 'rgba(238,247,252,0.85)');
    for (const q of [0.24, 0.4, 0.62]) for (let i = 0; i < 9; i++) { const a = r() * 7; c.strokeStyle = 'rgba(230,242,250,0.6)'; c.lineWidth = 0.011; c.beginPath(); c.arc(0, 0, q * (0.9 + r() * 0.2), a, a + 0.3 + r() * 0.4); c.stroke(); }
    blob(c, 0.13, 'rgba(6,8,10,1)', 'rgba(20,26,30,0.9)');
  });
  cell(x, 1, 4, (c, r) => {
    blob(c, 0.42, 'rgba(0,0,0,0.98)', 'rgba(0,0,0,0)');
    for (let i = 0; i < 13; i++) crack(c, r, i * 0.5 + r() * 0.3, 0.08, 0.6 + r() * 0.38, 0.016, 'rgba(120,140,150,0.8)');
    blob(c, 0.16, 'rgba(0,0,0,1)', 'rgba(4,5,6,0.95)');
  });
  cell(x, 2, 4, (c, r) => {
    const s = c.createRadialGradient(0, 0, 0.1, 0, 0, 0.98);
    s.addColorStop(0, 'rgba(8,9,10,1)'); s.addColorStop(0.62, 'rgba(12,14,16,0.97)'); s.addColorStop(1, 'rgba(14,16,18,0)');
    c.fillStyle = s; c.beginPath(); c.arc(0, 0, 0.98, 0, 7); c.fill();
    for (let i = 0; i < 12; i++) crack(c, r, i * 0.53 + r() * 0.3, 0.06, 0.5 + r() * 0.3, 0.018, 'rgba(150,160,166,0.65)');
  });
  cell(x, 3, 4, (c) => { blob(c, 0.98, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'); });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const VERT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 iLook; // cell, how much nearer it is drawn, birth of the glow
  varying vec2 vUv; varying float vBorn; varying float vDist;
  uniform vec2 uGrid;
  void main() {
    float i = iLook.x;
    vUv = (vec2(mod(i, uGrid.x), uGrid.y - 1.0 - floor(i / uGrid.x)) + position.xy * 0.5 + 0.5) / uGrid;
    vBorn = iLook.z;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    #if defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      vFragDepth *= 0.9992 - iLook.y; // a little nearer than the wall it lies on
    #elif defined(USE_REVERSED_DEPTH_BUFFER)
      gl_Position.z /= 0.9992 - iLook.y;
    #endif
  }`;
const FRAG = (kind) => /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform sampler2D uMap; uniform float uT;
  varying vec2 vUv; varying float vBorn; varying float vDist;
  void main() {
    #include <logdepthbuf_fragment>
    vec4 c = texture2D(uMap, vUv);
    ${kind === 'multiply' ? 'gl_FragColor = vec4(c.rgb, 1.0);'
    : kind === 'paint' ? 'if (c.a < 0.01) discard; gl_FragColor = vec4(c.rgb * 0.62, c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>'
      : 'float a = (uT - vBorn) / 3.2; if (a < 0.0 || a > 1.0) discard; float k = pow(1.0 - a, 2.0) * c.a; gl_FragColor = vec4(mix(vec3(1.6, 0.28, 0.03), vec3(3.0, 1.9, 0.9), k * k) * k * k, 1.0);'}
  }`;

// A pit in the soil, 1 = the quad's half side: the bowl to 0.25, the apron in
// tongues to 0.45…1. The sun is taken into the quad's own frame.
const PIT_V = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 iLook; // seed, how much nearer it is drawn
  attribute vec3 iTint;
  uniform vec3 uSun;
  varying vec2 vQ; varying vec3 vSun; varying vec3 vTint; varying vec2 vSeed; varying float vDist;
  void main() {
    vQ = position.xy; vTint = iTint; vSeed = iLook.x * vec2(0.37, 0.73);
    mat3 m = mat3(instanceMatrix);
    vSun = normalize(vec3(dot(normalize(m[0]), uSun), dot(normalize(m[1]), uSun), dot(normalize(m[2]), uSun)));
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    #if defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      vFragDepth *= 0.9992 - iLook.y;
    #elif defined(USE_REVERSED_DEPTH_BUFFER)
      gl_Position.z /= 0.9992 - iLook.y;
    #endif
  }`;
const PIT_F = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 vQ; varying vec3 vSun; varying vec3 vTint; varying vec2 vSeed; varying float vDist;
  float at(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(at(i), at(i + vec2(1.0, 0.0)), f.x), mix(at(i + vec2(0.0, 1.0)), at(i + 1.0), f.x), f.y); }
  void main() {
    #include <logdepthbuf_fragment>
    const float R = 0.25, DEEP = 0.27; // the bowl's radius, and its depth in radii
    float r = length(vQ);
    if (r > 1.0) discard;
    vec2 e = vQ / max(r, 1e-3);
    float lump = noise(vQ * 9.0 + vSeed), tongue = 0.65 * noise(e * 3.1 + vSeed) + 0.35 * noise(e * 7.0 + vSeed.yx);
    float reach = 0.45 + 0.6 * tongue;
    float a = max(1.0 - smoothstep(R * 1.2, R * 1.7, r), 1.0 - smoothstep(reach * 0.5, reach, r + 0.14 * (lump - 0.5)));
    // The slope: down into the bowl, over the rim and out; small clods near by.
    float k = r / R;
    float slope = 2.0 * DEEP * k * (1.0 - smoothstep(0.8, 1.1, k)) - 0.26 * smoothstep(1.0, 1.3, k) * exp((1.3 - k) * 2.0);
    vec2 clods = (vec2(noise(vQ * 15.0 + vSeed), noise(vQ * 15.0 - vSeed)) - 0.5) * 0.17 * clamp(110.0 / vDist, 0.0, 1.0);
    vec3 n = normalize(vec3(-e * slope + clods, 1.0));
    float light = clamp(dot(n, vSun), 0.0, 1.0) / max(vSun.z, 0.16);
    // The rim's shadow in the bowl: how far the rim is toward the sun, and how high.
    vec2 q = vQ / R; float q2 = dot(q, q), flatSun = max(length(vSun.xy), 1e-3);
    if (q2 < 1.0) {
      float along = dot(q, vSun.xy / flatSun), far = -along + sqrt(along * along + 1.0 - q2);
      light *= smoothstep(-0.05, 0.07, far * vSun.z / flatSun - DEEP * (1.0 - q2));
    }
    gl_FragColor = vec4(vTint * (0.05 + 0.95 * min(light, 1.4)) * (0.88 + 0.24 * lump), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** What a mark looks like: [sheet, cell, radius in metres, hot]. */
function look(m) {
  const gun = m.power >= 3;
  const big = m.power === 2 ? 1.25 : 1;
  switch (m.mat) {
    case 'glass': return ['paint', 0, gun ? 1.9 : 0.3 * big, false];
    case 'screen': return ['paint', 1, gun ? 1.2 : 0.14 * big, false];
    case 'lamp': return ['paint', 2, 0.5, false];
    case 'concrete': return gun ? ['multiply', 4, 1.7, true] : ['multiply', 1, 0.15 * big, true];
    case 'regolith': case 'sand': return gun ? ['multiply', 5, 4.4, true] : ['multiply', 2, 0.3 * big, false];
    case 'rock': return gun ? ['multiply', 4, 2.4, true] : ['multiply', 3, 0.17 * big, true];
    default: return gun ? ['multiply', 4, 1.5, true] : ['multiply', 0, 0.105 * big, true];
  }
}

/** Marks in the frame of `parent` (metres round its anchor). `soil(m, normal)`
 *  gives the colour of sunlit soil under a ship's gun, or null in the dark. */
export function createMarks(parent, max = 256, name = 'marks', soil = null) {
  const uT = {value: 0};
  const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
  const maps = sheets();
  const layer = (kind, map, grid, n, o) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const iLook = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('iLook', iLook);
    const m = new THREE.ShaderMaterial({uniforms: {uMap: {value: map}, uGrid: {value: grid}, uT}, vertexShader: VERT, fragmentShader: FRAG(kind), transparent: true, depthWrite: false, toneMapped: kind === 'paint', side: THREE.DoubleSide, ...o});
    const mesh = new THREE.InstancedMesh(g, m, n);
    mesh.name = `${name}:${kind}`; mesh.count = 0; mesh.frustumCulled = false; mesh.userData.noCast = true;
    parent.add(mesh);
    return {mesh, iLook, n, next: 0};
  };
  const L = {
    multiply: layer('multiply', maps.multiply, new THREE.Vector2(4, 2), max, {blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor}),
    paint: layer('paint', maps.paint, new THREE.Vector2(4, 1), 96, {}),
    hot: layer('hot', maps.paint, new THREE.Vector2(4, 1), 24, {blending: THREE.AdditiveBlending}),
  };
  if (soil) {
    L.pit = layer('pit', null, new THREE.Vector2(1, 1), 64, {vertexShader: PIT_V, fragmentShader: PIT_F, toneMapped: true, uniforms: {uSun: {value: new THREE.Vector3(...SUN_DIR).normalize()}}});
    L.pit.iTint = new THREE.InstancedBufferAttribute(new Float32Array(64 * 3), 3);
    L.pit.mesh.geometry.setAttribute('iTint', L.pit.iTint);
    L.pit.mesh.renderOrder = 2.15;
  }
  // After the painted decals of floors and walls (places.mjs draws them at 2).
  L.multiply.mesh.renderOrder = 2.1; L.paint.mesh.renderOrder = 2.2; L.hot.mesh.renderOrder = 2.4;
  let t0 = null;
  const m4 = new THREE.Matrix4(), z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), a = new THREE.Vector3();
  function put(l, cell, p, n, r, seed, born, lift, near = 0, tint = null) {
    const i = l.next; l.next = (l.next + 1) % l.n;
    l.mesh.count = Math.max(l.mesh.count, i + 1);
    z.set(n[0], n[1], n[2]).normalize();
    a.set(Math.abs(z.y) < 0.9 ? 0 : 1, Math.abs(z.y) < 0.9 ? 1 : 0, 0);
    x.crossVectors(a, z).normalize(); y.crossVectors(z, x);
    // Lit from above: the craters keep their light side, the rest turn as they like.
    const q = cell === 2 || cell === 5 ? (rng(seed)() - 0.5) * 0.7 : rng(seed)() * 6.283, c = Math.cos(q) * r, s = Math.sin(q) * r;
    m4.set(x.x * c + y.x * s, y.x * c - x.x * s, z.x * r, p[0] + z.x * lift,
      x.y * c + y.y * s, y.y * c - x.y * s, z.y * r, p[1] + z.y * lift,
      x.z * c + y.z * s, y.z * c - x.z * s, z.z * r, p[2] + z.z * lift, 0, 0, 0, 1);
    l.mesh.setMatrixAt(i, m4); l.mesh.instanceMatrix.needsUpdate = true;
    l.iLook.setXYZ(i, cell, near, born); l.iLook.needsUpdate = true;
    if (tint) { l.iTint.setXYZ(i, tint[0], tint[1], tint[2]); l.iTint.needsUpdate = true; }
  }
  return {
    /** A mark {n, mat, power} at p (this frame), normal n; `t` page time when it is fresh, or null; `lift` metres over the surface (the paint of a floor lies 3 cm over it). */
    add(m, p, normal, t = null, radius = 0, lift = 0.004) {
      const [sheet, cell, r0, hot] = look(m);
      const r = (radius || r0) * (0.85 + 0.3 * rng(m.n + 7)());
      // Far ground is drawn by a coarse mesh, up to half a metre off: a crater
      // seen from the ship's seat is drawn that much nearer.
      const crater = cell === 5 && sheet === 'multiply', near = crater ? 0.014 : 0, tint = crater && soil ? soil(m, normal) : null;
      if (tint) put(L.pit, m.n % 89, p, normal, r * 1.5, m.n, 0, lift, near, tint);
      else put(L[sheet], cell, p, normal, r, m.n, 0, lift, near);
      if (hot && t != null) { t0 ??= t; put(L.hot, 3, p, normal, r * (near ? 0.36 : m.power >= 3 ? 0.5 : 0.62), m.n, t - t0, lift, near); }
    },
    clear() { for (const l of Object.values(L)) { l.mesh.count = 0; l.next = 0; } },
    draw(t) { uT.value = t - (t0 ?? t); },
    layers: L,
  };
}

let both = null;
const sheets = () => (both ??= {multiply: multiplySheet(), paint: paintSheet()});
