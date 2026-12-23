// A district as a model on the glass: the same ground and the same camera as
// the flat map, seen from the side. Its meshes are drawn under the panel's
// canvas, whose rectangle the page leaves clear; roads, marks, names and the
// way are drawn over them by the flat map's own code at the points `px` gives.
// At tilt 0 the two pictures are the same, so the map leans over without a cut.
//
// There is one camera and one model for each base: the moon's district (relief
// and the buildings of its places) and every place without roads (town.mjs:
// its blocks, each as high as it hides no ground one walks, and the floors).
import * as THREE from 'three';
import {EXTENT} from './relief.mjs';
import {PW, PH} from '../style.mjs';
import {OWN_DEPTH} from '../holo.mjs';

/** The mesh of the ground, m; its picture, px across; heights are shown HIGH times (the buildings' TALL); the focus of the view, canvas units. */
const STEP = 80, TEX = 2048, HIGH = 5.2, TALL = 3.4, FOCUS = 1500;
/** Of a town's model: nothing stands higher over the level one looks at than this part of the way to the eye. */
const ROOF = 0.45;
const W = EXTENT.x1 - EXTENT.x0, H = EXTENT.z1 - EXTENT.z0, NX = W / STEP + 1, NZ = H / STEP + 1;

const VIEW = /* glsl */`
  uniform vec4 uAt, uTurn, uGlass; uniform vec3 uMid; uniform float uHigh;
  varying vec2 vC; varying float vI; // the point on the canvas; how near it is, straight across the glass
  vec4 onGlass(vec3 w) {
    vec3 p = vec3(w.x - uAt.x, (w.y - uAt.y) * uHigh, w.z - uAt.z);
    float x = p.x * uTurn.x + p.z * uTurn.y, z = p.z * uTurn.x - p.x * uTurn.y;
    float far = max(uMid.z - (z * uTurn.z + p.y * uTurn.w) * uAt.w, uMid.z * 0.04);
    vI = uMid.z / far;
    vC = uMid.xy + vec2(x, z * uTurn.w - p.y * uTurn.z) * uAt.w * vI;
    float a = (vC.x / ${PW}.0 - 0.5) * uGlass.x / uGlass.z;
    return projectionMatrix * modelViewMatrix * vec4(sin(a) * uGlass.z, (0.5 - vC.y / ${PH}.0) * uGlass.y, (1.0 - cos(a)) * uGlass.z, 1.0);
  }`;
const CUT = /* glsl */`${OWN_DEPTH}
  uniform vec4 uRect; uniform float uOn; varying vec2 vC; varying float vI;
  #define vD (0.125 / vI)
  void cut() { if (vC.x < uRect.x || vC.y < uRect.y || vC.x > uRect.z || vC.y > uRect.w) discard; }
  vec3 mist(vec3 c) { return mix(c, vec3(0.004, 0.014, 0.020), 0.82 * smoothstep(0.135, 0.40, vD)); }`;
const END = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

export function createVolume({band, relief, rect, boxes = []}) {
  const uniforms = {
    uAt: {value: new THREE.Vector4(0, 0, 0, 0.1)}, uTurn: {value: new THREE.Vector4(1, 0, 0, 1)}, uMid: {value: new THREE.Vector3(0, 0, FOCUS)}, uHigh: {value: 0},
    uGlass: {value: new THREE.Vector4(band.size[0], band.size[1], band.size[2], 0)}, uRect: {value: new THREE.Vector4(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)}, uOn: {value: 1}, uMap: {value: null},
    uLift: {value: 0}, uTone: {value: 1}, uWin: {value: new THREE.Vector4(-1, -1, 1, 1)}, uFoot: {value: 0}, // a town: how much higher its blocks stand from afar, how light they are, what of the plane can be seen (x0, z0, x1, z1), its street's height
  };
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 4;
  let tex = new THREE.CanvasTexture(canvas), painted = 0, filled = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  uniforms.uMap.value = tex;

  // The room behind the model: it clears the depth and gives the dark.
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 1), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`uniform vec4 uGlass, uRect; varying vec2 vU;
      void main() { vU = uv; float X = mix(uRect.x, uRect.z, uv.x), Y = mix(uRect.w, uRect.y, uv.y), a = (X / ${PW}.0 - 0.5) * uGlass.x / uGlass.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * uGlass.z, (0.5 - Y / ${PH}.0) * uGlass.y, (1.0 - cos(a)) * uGlass.z, 1.0); }`,
    fragmentShader: /* glsl */`${OWN_DEPTH} uniform float uOn; varying vec2 vU;
      void main() { gl_FragColor = vec4(mix(vec3(0.0045, 0.0125, 0.0175), vec3(0.010, 0.034, 0.046), smoothstep(0.35, 1.0, vU.y)), uOn);
        ${END}
        gl_FragDepth = OWN_DEPTH(1.0); }`,
    transparent: true, depthWrite: true, depthTest: true, toneMapped: false,
  }));
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(NX * NZ * 3), uv = new Float32Array(NX * NZ * 2), idx = new Uint16Array((NX - 1) * (NZ - 1) * 6), hs = new Float32Array(NX * NZ);
  for (let z = 0, i = 0; z < NZ; z++) for (let x = 0; x < NX; x++, i++) { pos[i * 3] = EXTENT.x0 + x * STEP; pos[i * 3 + 2] = EXTENT.z0 + z * STEP; uv[i * 2] = x / (NX - 1); uv[i * 2 + 1] = 1 - z / (NZ - 1); }
  for (let z = 0, i = 0; z < NZ - 1; z++) for (let x = 0; x < NX - 1; x++, i += 6) { const a = z * NX + x; idx.set([a, a + NX, a + 1, a + 1, a + NX, a + NX + 1], i); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const ground = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, vertexShader: `${VIEW} varying vec2 vU, vP; void main() { vU = uv; vP = position.xz / 1000.0; gl_Position = onGlass(position); }`,
    // The painted relief and a thin grid of one kilometre: the model's scale.
    fragmentShader: /* glsl */`uniform sampler2D uMap; varying vec2 vU, vP; ${CUT}
      void main() { cut(); vec2 e = min(vU, 1.0 - vU) * vec2(${W}.0, ${H}.0), q = abs(fract(vP - 0.5) - 0.5) / fwidth(vP);
        float grid = 1.0 - smoothstep(0.25, 1.15, min(q.x, q.y));
        vec3 t = texture2D(uMap, vU).rgb; t *= 0.80 * pow(max(dot(t, vec3(0.2126, 0.7152, 0.0722)), 0.004) / 0.09, 0.45); // more light and shade than on the flat map
        gl_FragColor = vec4(mist(t + vec3(0.013, 0.058, 0.077) * grid), uOn * smoothstep(0.0, 1100.0, min(e.x, e.y)));
        ${END}
        gl_FragDepth = OWN_DEPTH(clamp(vD, 0.0, 0.999)); }`,
    transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: false,
  }));

  // The buildings: one box of light for each big solid of a place.
  const box = new THREE.InstancedBufferGeometry(), unit = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0);
  box.index = unit.index; for (const k of ['position', 'normal', 'uv']) box.setAttribute(k, unit.attributes[k]);
  const at = new Float32Array(Math.max(1, boxes.length) * 4), size = new Float32Array(Math.max(1, boxes.length) * 4);
  box.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); box.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 4)); box.instanceCount = 1;
  const town = new THREE.Mesh(box, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `${VIEW} attribute vec4 aAt, aSize; varying vec2 vU; varying float vL, vB;
      void main() { float c = cos(aAt.w), s = sin(aAt.w); vec2 q = position.xz * aSize.xz; vU = uv; vB = position.y;
        vec2 n = vec2(normal.x * c - normal.z * s, normal.x * s + normal.z * c); vL = normal.y > 0.5 ? 1.0 : 0.46 + 0.26 * dot(n, vec2(-0.7, 0.7));
        gl_Position = onGlass(vec3(aAt.x + q.x * c - q.y * s, aAt.y + position.y * aSize.y * ${(TALL / HIGH).toFixed(3)} - 1.0, aAt.z + q.x * s + q.y * c)); }`,
    fragmentShader: /* glsl */`varying vec2 vU; varying float vL, vB; ${CUT}
      // Light edges, but not on a wall a few pixels wide: from afar a town would be nothing but lines.
      void main() { cut(); vec2 f = max(fwidth(vU), vec2(1e-4)), e = min(vU, 1.0 - vU) / f; float line = (1.0 - smoothstep(0.6, 1.7, min(e.x, e.y))) * smoothstep(5.0, 18.0, 1.0 / max(f.x, f.y));
        gl_FragColor = vec4(mist(vec3(0.075, 0.235, 0.300) * vL * (0.55 + 0.45 * vB) + vec3(0.10, 0.42, 0.54) * line * 0.8), uOn);
        ${END}
        gl_FragDepth = OWN_DEPTH(clamp(vD - 0.0004, 0.0, 0.999)); }`,
    transparent: true, depthWrite: true, toneMapped: false,
  }));
  const group = new THREE.Group(), moon = new THREE.Group();
  group.name = 'wrist-volume'; group.visible = false;
  const put = (g, m, order) => { m.renderOrder = order; m.frustumCulled = false; g.add(m); return m; };
  put(group, back, 49.2); put(moon, ground, 49.4); put(moon, town, 49.5);
  group.add(moon); band.stage.add(group);

  // ---- heights of the moon's ground
  /** The heights once the relief has them. */
  function fill() {
    if (filled || !relief?.ready) return filled;
    for (let i = 0; i < NX * NZ; i++) hs[i] = pos[i * 3 + 1] = relief.height(pos[i * 3], pos[i * 3 + 2]) ?? 800;
    geo.attributes.position.needsUpdate = true;
    boxes.forEach((b, i) => { at.set([b.x, height(...b.at) + b.y, b.z, b.yaw], i * 4); size.set([b.w / 2, b.h, b.d / 2, 0], i * 4); });
    box.attributes.aAt.needsUpdate = box.attributes.aSize.needsUpdate = true; box.instanceCount = boxes.length;
    return (filled = true);
  }
  function height(x, z) {
    const u = Math.max(0, Math.min(NX - 1.001, (x - EXTENT.x0) / STEP)), v = Math.max(0, Math.min(NZ - 1.001, (z - EXTENT.z0) / STEP)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = j * NX + i;
    return (hs[a] * (1 - f) + hs[a + 1] * f) * (1 - g) + (hs[a + NX] * (1 - f) + hs[a + NX + 1] * f) * g;
  }
  /** The ground's middle height round a point: it moves softly under the camera. */
  function middle(x, z) { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) s += height(x + i * 260, z + j * 260); return s / 25; }

  // ---------------------------------------------------------------- a place without roads
  const waits = []; // pictures not yet on the card
  const models = new Map([['district', {group: moon, high: HIGH, cam: {yaw: 0.6, pitch: 0.8}, h0: middle, y: (x, z, up) => height(x, z) + up, ready: fill}]]);
  let base = 'district', cur = models.get('district');
  // A block as one cube; one that is wide on the glass (canvas units) has more points along it, or its straight side would leave the curve.
  const cubes = [new THREE.BoxGeometry(1, 1, 1, 6, 1, 6), new THREE.BoxGeometry(1, 1, 1)].map((q) => q.translate(0.5, 0.5, 0.5)), WIDE = 70;
  const sheet = (() => { // the ground under the camera, finer near its middle
    const n = 28, g = new THREE.PlaneGeometry(2, 2, n * 2, n * 2).rotateX(-Math.PI / 2), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const f = (v) => Math.sign(v) * Math.abs(v) ** 1.9; a.setXYZ(i, f(a.getX(i)), 0, f(a.getZ(i))); }
    return g;
  })();
  const leaf = new THREE.PlaneGeometry(1, 1, 36, 36).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5);

  /** The model of a place (town.mjs), made once when its data is ready. */
  function add(t) {
    if (models.has(t.id) || !t.ready) return models.has(t.id);
    const G = new THREE.Group(), sets = [], many = Math.max(1, t.boxes.length);
    G.visible = false;
    // Each block up to the height it is cut at now (aLow.w, and uLift more from afar); one that begins over it is not there.
    const look = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `${VIEW} attribute vec4 aLow, aHigh; uniform float uLift, uFoot; uniform vec4 uWin; varying vec2 vU; varying float vL, vB, vS, vH;
        void main() { float cap = aLow.w + uLift, top = min(aHigh.y, cap); vec2 a = max(aLow.xz, uWin.xy), b = min(aHigh.xz, uWin.zw);
          vB = position.y; vS = step(cap, aHigh.y); vL = normal.y > 0.5 ? 1.0 : 0.46 + 0.26 * dot(normal.xz, vec2(-0.7, 0.7)); vH = clamp((top - uFoot) / 260.0, 0.0, 1.0);
          if (top < aLow.y + 0.05 || a.x >= b.x || a.y >= b.y) { vU = vec2(0.5); vC = vec2(0.0); vI = 1.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 lo = aLow.xyz, hi = vec3(aHigh.x, top, aHigh.z), p = vec3(mix(a.x, b.x, position.x), mix(lo.y, top, position.y), mix(a.y, b.y, position.z)), f = (p - lo) / max(hi - lo, vec3(1e-3));
          vU = abs(normal.y) > 0.5 ? f.xz : abs(normal.x) > 0.5 ? f.zy : f.xy; gl_Position = onGlass(p); }`,
      fragmentShader: /* glsl */`uniform float uTone; varying vec2 vU; varying float vL, vB, vS, vH; ${CUT}
        void main() { cut(); vec2 f = max(fwidth(vU), vec2(1e-5)), e = min(vU, 1.0 - vU) / f; float line = (1.0 - smoothstep(0.6, 1.7, min(e.x, e.y))) * smoothstep(5.0, 18.0, 1.0 / max(f.x, f.y));
          // What is cut shows a darker inside: a wall of a plan, not a roof. A high roof is lighter than a low one.
          vec3 c = mix(vec3(0.044, 0.137, 0.177) * uTone * (0.72 + 0.62 * vH), vec3(0.0115, 0.036, 0.048), vS * step(0.99, vL)) * vL * (0.45 + 0.55 * vB);
          gl_FragColor = vec4(mist(c + vec3(0.07, 0.31, 0.40) * line * mix(0.42, 0.72, uTone)), uOn);
          ${END}
          gl_FragDepth = OWN_DEPTH(clamp(vD, 0.0, 0.999)); }`,
      transparent: true, depthWrite: true, toneMapped: false,
    });
    for (const cube of cubes) {
      const g = new THREE.InstancedBufferGeometry(), at = [0, 1].map(() => new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4));
      g.index = cube.index; for (const q of ['position', 'normal', 'uv']) g.setAttribute(q, cube.attributes[q]);
      for (const q of at) q.setUsage?.(THREE.DynamicDrawUsage);
      g.setAttribute('aLow', at[0]); g.setAttribute('aHigh', at[1]); g.instanceCount = 0;
      sets.push({n: 0, at, g, mesh: put(G, new THREE.Mesh(g, look), 49.5)});
    }
    // The ground: a grid of 100 m and of a kilometre, the clefts dark. In space only the grid hangs there.
    const N = Math.max(1, t.ground?.clefts.length ?? 0), own = {...uniforms, uY: {value: 0}, uReach: {value: 5000}, uFirm: {value: t.ground ? 1 : 0}, uCleft: {value: Array.from({length: N}, (_, i) => new THREE.Vector4(...(t.ground?.clefts[i]?.slice(0, 4) ?? [0, 0, 1, 0])))}, uWide: {value: Array.from({length: N}, (_, i) => t.ground?.clefts[i]?.[4] ?? 0)}};
    put(G, new THREE.Mesh(sheet, new THREE.ShaderMaterial({
      uniforms: own,
      vertexShader: `${VIEW} uniform float uY, uReach; varying vec2 vW; void main() { vec3 w = vec3(uAt.x + position.x * uReach, uY, uAt.z + position.z * uReach); gl_Position = onGlass(w); vW = position.xz * uReach * vI; }`,
      fragmentShader: /* glsl */`uniform vec4 uAt, uCleft[${N}]; uniform float uWide[${N}], uFirm; varying vec2 vW; ${CUT}
        float net(vec2 p) { vec2 q = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(1e-6)); return (1.0 - smoothstep(0.25, 1.2, min(q.x, q.y))) * (1.0 - smoothstep(0.12, 0.4, max(fwidth(p).x, fwidth(p).y))); }
        void main() { cut(); vec2 p = vW / vI + uAt.xz; float d = 1e6;
          for (int i = 0; i < ${N}; i++) { vec2 a = uCleft[i].xy, b = uCleft[i].zw - a; d = min(d, distance(p, a + b * clamp(dot(p - a, b) / max(dot(b, b), 1e-6), 0.0, 1.0)) - uWide[i]); }
          float px = max(fwidth(p.x), fwidth(p.y)), deep = 1.0 - smoothstep(0.0, 26.0, d + 26.0), brink = 1.0 - smoothstep(px, px * 2.4, abs(d));
          float g = net(p / 1000.0) * 0.9 + net(p / 100.0) * 0.38;
          vec3 c = mix(mix(vec3(0.0070, 0.0230, 0.0310), vec3(0.002, 0.006, 0.009), deep * uFirm) + vec3(0.013, 0.058, 0.077) * g * mix(1.0, 0.35, deep * uFirm) + vec3(0.05, 0.22, 0.29) * brink * uFirm, vec3(0.016, 0.070, 0.092), 1.0 - uFirm);
          gl_FragColor = vec4(mist(c), uOn * mix(g, 1.0, uFirm) * (1.0 - smoothstep(0.30, 0.52, vD)));
          ${END}
          gl_FragDepth = OWN_DEPTH(clamp(vD, 0.0, 0.999)); }`,
      transparent: true, depthWrite: !!t.ground, side: THREE.DoubleSide, toneMapped: false,
    })), 49.4);
    // The floors one walks: each part's picture lies at its own height.
    for (const q of t.parts) {
      if (!q.plate) continue;
      const map = new THREE.CanvasTexture(q.plate.canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.flipY = false;
      const m = put(G, new THREE.Mesh(leaf, new THREE.ShaderMaterial({
        uniforms: {...uniforms, uMap: {value: map}, uLie: {value: new THREE.Vector4(q.plate.x0, q.plate.z0, q.plate.w, q.plate.h)}, uY: {value: q.y + 0.15}},
        vertexShader: `${VIEW} uniform vec4 uLie; uniform float uY; varying vec2 vU; void main() { gl_Position = onGlass(vec3(uLie.x + position.x * uLie.z, uY, uLie.y + position.z * uLie.w)); vU = position.xz * vI; }`,
        fragmentShader: /* glsl */`uniform sampler2D uMap; varying vec2 vU; ${CUT}
          void main() { cut(); vec4 t = texture2D(uMap, vU / vI); if (t.a < 0.3) discard;
            gl_FragColor = vec4(mist(t.rgb), uOn * smoothstep(0.3, 0.6, t.a));
            ${END}
            gl_FragDepth = OWN_DEPTH(clamp(vD, 0.0, 0.999)); }`,
        transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: false,
      })), 49.6);
      q.mesh = m; waits.push(map);
    }
    group.add(G);
    const M = {group: G, high: 1, cam: {yaw: 0.5, pitch: 0.86}, town: t, own, sets, cap: new Float32Array(many), goals: new Float32Array(many), eye: null, still: true, rev: 0, key: '', deep: [Math.min(...t.boxes.map((b) => b.y0)), Math.max(...t.boxes.map((b) => b.y1))], turn: 1, level: t.main.y, goal: t.main.y, focus: null, h0: (x, z, last) => (last ? M.goal : M.level), y: (x, z, up) => up ?? M.goal, ready: () => true};
    models.set(t.id, M);
    focus(t.id, t.main, true);
    return true;
  }
  /** Look at a part of a place: its rooms lie open, the camera stands at its level. */
  function focus(id, part, now = false) {
    const M = models.get(id);
    if (!M?.town || !part || M.focus === part) return;
    M.focus = part; M.goal = part.y; M.was = M.level; M.turn = now ? 1 : 0;
    if (now) { M.level = M.goal; M.eye = null; } else M.again = true;
  }
  /** The blocks for the eye as it stands now: counted again when it has moved, and they grow or sink to it. */
  function carve(M) {
    if (now.high < 0.05) return; // from right above all is flat
    const F = FOCUS / now.k, eye = [now.cx - F * now.cp * now.sy, now.cz + F * now.cp * now.cy, now.h0 + F * now.sp / now.high], first = !M.eye;
    if (!first && !M.again && Math.hypot(eye[0] - M.eye[0], eye[1] - M.eye[1], (eye[2] - M.eye[2]) * now.high) < 0.02 * F) return;
    M.eye = eye; M.again = false;
    M.town.cuts(M.focus, eye, now.h0 + Math.min(ROOF, now.sp * 0.6) * F / now.high, M.goals);
    if (first) { M.cap.set(M.goals); M.rev++; } else M.still = false;
  }
  function grow(M, dt) {
    if (M.still) return;
    const f = 1 - Math.exp(-dt / 0.12);
    let most = 0;
    for (let i = 0; i < M.cap.length; i++) { const d = M.goals[i] - M.cap[i]; M.cap[i] += d * f; most = Math.max(most, Math.abs(d)); }
    if (most < 0.5) { M.cap.set(M.goals); M.still = true; }
    M.rev++; pick(M);
  }

  /** The blocks in the glass's sight now, up to the height each is cut at: the rest of the city costs nothing. */
  function pick(M) {
    const {x: x0, y: z0, z: x1, w: z1} = uniforms.uWin.value, up = uniforms.uLift.value, key = [x0, z0, x1, z1, up, M.rev].join();
    if (key === M.key) return;
    M.key = key; for (const S of M.sets) S.n = 0;
    M.town.boxes.forEach((b, i) => {
      if (b.x0 > x1 || b.x1 < x0 || b.z0 > z1 || b.z1 < z0 || Math.min(b.y1, M.cap[i] + up) < b.y0 + 0.05) return;
      const S = M.sets[Math.max(Math.min(b.x1, x1) - Math.max(b.x0, x0), Math.min(b.z1, z1) - Math.max(b.z0, z0)) * now.k > WIDE ? 0 : 1], [lo, hi] = S.at, q = S.n++ * 4;
      lo.array[q] = b.x0; lo.array[q + 1] = b.y0; lo.array[q + 2] = b.z0; lo.array[q + 3] = M.cap[i];
      hi.array[q] = b.x1; hi.array[q + 1] = b.y1; hi.array[q + 2] = b.z1;
    });
    for (const S of M.sets) { S.g.instanceCount = S.n; S.mesh.visible = S.n > 0; for (const q of S.at) { q.clearUpdateRanges?.(); q.addUpdateRange?.(0, S.n * 4); q.needsUpdate = true; } }
  }

  /** What the glass can show of the plane between two heights, with a little more round it: [x0, z0, x1, z1]. */
  function seen([low, high]) {
    const out = [Infinity, Infinity, -Infinity, -Infinity], F = FOCUS / now.k;
    for (const h of [Math.max(low, now.h0 - 2.6 * F), now.h0, Math.min(high, now.h0 + 0.45 * F)]) {
      const y = (h - now.h0) * now.high;
      for (const sy of [rect.y - 24, rect.y + rect.h + 24]) for (const sx of [rect.x - 24, rect.x + rect.w + 24]) {
        const v = sy - now.my, b = (v * (1 - y * now.sp / F) + y * now.cp * now.k) / (now.k * Math.max(0.1, now.sp + v * now.cp / FOCUS)), s = 1 / Math.max(0.04, 1 - (b * now.cp + y * now.sp) / F), a = (sx - now.mx) / (now.k * s);
        const x = now.cx + a * now.cy - b * now.sy, z = now.cz + a * now.sy + b * now.cy;
        out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], z); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], z);
      }
    }
    return out;
  }

  const now = {cx: 0, cz: 0, k: 0.1, h0: 0, cy: 1, sy: 0, cp: 0, sp: 1, high: 0, mx: 0, my: 0};
  return {
    group, add, focus,
    /** The yaw and the pitch of the model that is shown. */
    get cam() { return cur.cam; },
    /** Which model the camera, `px` and `inv` are for: 'district' or a place's id. */
    use(id) { base = models.has(id) ? id : 'district'; cur = models.get(base); },
    /** Can the model of a base be shown: is everything of it there? */
    has: (id) => !!models.get(id)?.ready(),
    get ready() { return cur.ready(); },
    /** A model that changes by itself (another part opens): true while it does. */
    animate(dt) {
      if (cur.town) grow(cur, dt); // under the canvas: nothing that is drawn on it stands on a roof
      if (cur.turn === undefined || cur.turn >= 1) return false;
      cur.turn = Math.min(1, cur.turn + dt / 0.45);
      const e = cur.turn * cur.turn * (3 - 2 * cur.turn), from = cur.was ?? cur.goal;
      cur.level = from + (cur.goal - from) * e;
      return true;
    },
    /** The camera for `px` and `inv`: the flat map's own, and how far it leans, 0…1. The meshes take it with `commit`. `last`: as it will be when the model has come to rest. */
    aim(cx, cz, k, tilt, last = false) {
      const e = tilt * tilt * (3 - 2 * tilt), yaw = cur.cam.yaw * e, pitch = Math.PI / 2 + (cur.cam.pitch - Math.PI / 2) * e;
      Object.assign(now, {cx, cz, k, h0: cur.h0(cx, cz, last), cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), high: cur.high * e, mx: rect.x + rect.w / 2, my: rect.y + rect.h * (0.5 + 0.05 * e)});
    },
    /** The meshes stand as the camera does now: called with each drawing of the canvas, so the two never part. */
    commit() {
      uniforms.uAt.value.set(now.cx, now.h0, now.cz, now.k); uniforms.uTurn.value.set(now.cy, now.sy, now.cp, now.sp); uniforms.uMid.value.set(now.mx, now.my, FOCUS); uniforms.uHigh.value = now.high;
      for (const [id, M] of models) M.group.visible = id === base;
      if (cur.town) {
        // From afar the houses stand as tall as they are; nearer they are cut lower and lower.
        const c = Math.max(0, Math.min(1, Math.log(now.k / 0.11) / Math.log(0.42 / 0.11)));
        uniforms.uLift.value = 1750 * (1 - c) ** 2.2; uniforms.uTone.value = 1 - 0.42 * c; uniforms.uFoot.value = cur.town.ground?.y ?? cur.town.main.y;
        uniforms.uWin.value.set(...seen(cur.deep)); carve(cur); pick(cur);
        cur.own.uReach.value = 5200 / now.k; cur.own.uY.value = cur.town.ground ? cur.town.ground.y - 0.9 : cur.level - 1.2;
      }
    },
    /** A point of the base → canvas units, `up` metres over the ground (in a place: its own height there). */
    px(x, z, up) {
      const dx = x - now.cx, dz = z - now.cz, y = (cur.y(x, z, cur.town ? up : up ?? 0) - now.h0) * now.high, a = dx * now.cy + dz * now.sy, b = dz * now.cy - dx * now.sy;
      const s = now.k * FOCUS / Math.max(FOCUS * 0.04, FOCUS - (b * now.cp + y * now.sp) * now.k);
      return [now.mx + a * s, now.my + (b * now.sp - y * now.cp) * s];
    },
    /** Canvas units → the point of the base at the middle height. */
    inv(sx, sy) {
      const v = sy - now.my, b = v * FOCUS / (now.k * Math.max(FOCUS * 0.12, now.sp * FOCUS + v * now.cp)), s = now.k * FOCUS / Math.max(FOCUS * 0.04, FOCUS - b * now.cp * now.k), a = (sx - now.mx) / s;
      return [now.cx + a * now.cy - b * now.sy, now.cz + a * now.sy + b * now.cy];
    },
    /** How much a circle on the ground is squeezed upright. */
    get squash() { return now.sp; },
    /** The turn of the view, for the compass. */
    get yaw() { return Math.atan2(now.sy, now.cy); },
    turn(dx, dy) { cur.cam.yaw += dx; cur.cam.pitch = Math.max(0.40, Math.min(1.25, cur.cam.pitch + dy)); },
    /** The ground's picture, painted again when the relief got better; true when it was. */
    paint() {
      if (!relief || !relief.ready || relief.version === painted) return false;
      painted = relief.version;
      if (canvas.width !== TEX) { canvas.width = TEX; canvas.height = Math.round(TEX * H / W); tex.dispose(); tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; uniforms.uMap.value = tex; }
      const c = canvas.getContext('2d', {willReadFrequently: true}), k = TEX / W;
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0a171e'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(k, 0, 0, k, -EXTENT.x0 * k, -EXTENT.z0 * k);
      relief.draw(c, k);
      tex.needsUpdate = true;
      return true;
    },
    /** One picture a call goes to the card before anyone looks; true when it did. */
    send(renderer) { const t = waits.shift(); if (t) renderer?.initTexture?.(t); return !!t; },
    show(on) { group.visible = on > 0.01; uniforms.uOn.value = on; },
  };
}
