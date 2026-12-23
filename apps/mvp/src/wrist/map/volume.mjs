// The district as a model on the glass: the same relief and the same camera as
// the flat map, seen from the side. The ground and the buildings are two
// meshes drawn under the panel's canvas, whose rectangle the page leaves
// clear; roads, marks, names and the way are drawn over them by the flat map's
// own code at the points `px` gives. At tilt 0 the two pictures are the same,
// so the map leans over without a cut.
import * as THREE from 'three';
import {EXTENT} from './relief.mjs';
import {PW, PH} from '../style.mjs';
import {OWN_DEPTH} from '../holo.mjs';

/** The mesh of the ground, m; its picture, px across; heights are shown HIGH times (the buildings' TALL); the focus of the view, canvas units. */
const STEP = 80, TEX = 2048, HIGH = 5.2, TALL = 3.4, FOCUS = 1500;
const W = EXTENT.x1 - EXTENT.x0, H = EXTENT.z1 - EXTENT.z0, NX = W / STEP + 1, NZ = H / STEP + 1;

const VIEW = /* glsl */`
  uniform vec4 uAt, uTurn, uGlass; uniform vec3 uMid; uniform float uHigh;
  varying vec2 vC; varying float vD;
  vec4 onGlass(vec3 w) {
    vec3 p = vec3(w.x - uAt.x, (w.y - uAt.y) * uHigh, w.z - uAt.z);
    float x = p.x * uTurn.x + p.z * uTurn.y, z = p.z * uTurn.x - p.x * uTurn.y;
    float far = uMid.z - (z * uTurn.z + p.y * uTurn.w) * uAt.w;
    vC = uMid.xy + vec2(x, z * uTurn.w - p.y * uTurn.z) * uAt.w * uMid.z / max(far, uMid.z * 0.04);
    vD = far / (uMid.z * 8.0);
    float a = (vC.x / ${PW}.0 - 0.5) * uGlass.x / uGlass.z;
    return projectionMatrix * modelViewMatrix * vec4(sin(a) * uGlass.z, (0.5 - vC.y / ${PH}.0) * uGlass.y, (1.0 - cos(a)) * uGlass.z, 1.0);
  }`;
const CUT = /* glsl */`${OWN_DEPTH}
  uniform vec4 uRect; uniform float uOn; varying vec2 vC; varying float vD;
  void cut() { if (vC.x < uRect.x || vC.y < uRect.y || vC.x > uRect.z || vC.y > uRect.w) discard; }
  vec3 mist(vec3 c) { return mix(c, vec3(0.004, 0.014, 0.020), 0.82 * smoothstep(0.135, 0.40, vD)); }`;

export function createVolume({band, relief, rect, boxes = []}) {
  const uniforms = {
    uAt: {value: new THREE.Vector4(0, 0, 0, 0.1)}, uTurn: {value: new THREE.Vector4(1, 0, 0, 1)}, uMid: {value: new THREE.Vector3(0, 0, FOCUS)}, uHigh: {value: 0},
    uGlass: {value: new THREE.Vector4(band.size[0], band.size[1], band.size[2], 0)}, uRect: {value: new THREE.Vector4(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)}, uOn: {value: 1}, uMap: {value: null},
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
      void main() { gl_FragColor = vec4(mix(vec3(0.0045, 0.0125, 0.0175), vec3(0.010, 0.034, 0.046), smoothstep(0.35, 1.0, vU.y)), uOn * 0.97);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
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
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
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
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragDepth = OWN_DEPTH(clamp(vD - 0.0004, 0.0, 0.999)); }`,
    transparent: true, depthWrite: true, toneMapped: false,
  }));
  const group = new THREE.Group();
  group.name = 'wrist-volume'; group.visible = false;
  [[back, 49.2], [ground, 49.4], [town, 49.5]].forEach(([m, o]) => { m.renderOrder = o; m.frustumCulled = false; group.add(m); });
  band.stage.add(group);

  // ---- heights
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

  const cam = {yaw: 0.6, pitch: 0.8}, now = {cx: 0, cz: 0, k: 0.1, h0: 0, cy: 1, sy: 0, cp: 0, sp: 1, high: 0, mx: 0, my: 0};
  return {
    group, cam,
    /** Can it be shown: are the heights there? */
    get ready() { return fill(); },
    /** The camera for `px` and `inv`: the flat map's own, and how far it leans, 0…1. The meshes take it with `commit`. */
    aim(cx, cz, k, tilt) {
      const e = tilt * tilt * (3 - 2 * tilt), yaw = cam.yaw * e, pitch = Math.PI / 2 + (cam.pitch - Math.PI / 2) * e;
      Object.assign(now, {cx, cz, k, h0: middle(cx, cz), cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), high: HIGH * e, mx: rect.x + rect.w / 2, my: rect.y + rect.h * (0.5 + 0.05 * e)});
    },
    /** The meshes stand as the camera does now: called with each drawing of the canvas, so the two never part. */
    commit() { uniforms.uAt.value.set(now.cx, now.h0, now.cz, now.k); uniforms.uTurn.value.set(now.cy, now.sy, now.cp, now.sp); uniforms.uMid.value.set(now.mx, now.my, FOCUS); uniforms.uHigh.value = now.high; },
    /** A district point → canvas units, `up` metres over the ground. */
    px(x, z, up = 0) {
      const dx = x - now.cx, dz = z - now.cz, y = (height(x, z) + up - now.h0) * now.high, a = dx * now.cy + dz * now.sy, b = dz * now.cy - dx * now.sy;
      const s = now.k * FOCUS / Math.max(FOCUS * 0.04, FOCUS - (b * now.cp + y * now.sp) * now.k);
      return [now.mx + a * s, now.my + (b * now.sp - y * now.cp) * s];
    },
    /** Canvas units → the district point at the middle height. */
    inv(sx, sy) {
      const v = sy - now.my, b = v * FOCUS / (now.k * Math.max(FOCUS * 0.12, now.sp * FOCUS + v * now.cp)), s = now.k * FOCUS / Math.max(FOCUS * 0.04, FOCUS - b * now.cp * now.k), a = (sx - now.mx) / s;
      return [now.cx + a * now.cy - b * now.sy, now.cz + a * now.sy + b * now.cy];
    },
    /** How much a circle on the ground is squeezed upright. */
    get squash() { return now.sp; },
    /** The turn of the view, for the compass. */
    get yaw() { return Math.atan2(now.sy, now.cy); },
    turn(dx, dy) { cam.yaw += dx; cam.pitch = Math.max(0.40, Math.min(1.25, cam.pitch + dy)); },
    /** The ground's picture, painted again when the relief got better; true when it was. */
    paint() {
      if (relief.version === painted) return false;
      painted = relief.version;
      if (canvas.width !== TEX) { canvas.width = TEX; canvas.height = Math.round(TEX * H / W); tex.dispose(); tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; uniforms.uMap.value = tex; }
      const c = canvas.getContext('2d', {willReadFrequently: true}), k = TEX / W;
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0a171e'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(k, 0, 0, k, -EXTENT.x0 * k, -EXTENT.z0 * k);
      relief.draw(c, k);
      tex.needsUpdate = true;
      return true;
    },
    show(on) { group.visible = on > 0.01; uniforms.uOn.value = on; },
  };
}
