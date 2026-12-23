// A place built from a drawing, on the page: the parts Blender lit
// (make_blueprint.py), one clean material with the reflections of the room the
// part stands in, and the paint: what the drawing writes on floors, walls and
// benches, drawn once into one sheet and lit by the light of its surface.
import * as THREE from 'three';
import {geometryOf, noiseTexture, bakedLight} from '../src/kit.mjs';
import {fileBytes} from '../src/files.mjs';
import {SOURCE} from '../src/game/lights.mjs';
import {Pen} from './pen.mjs';

const GLOW = {warm: 5, cold: 4.2, day: 4.2, amber: 3, red: 2.6, cyan: 1.6, window: 0.9, furnace: 5, pink: 4, green: 2.4, blue: 4};

export async function loadBaked(binUrl, webpUrl, head) {
  const [bytes, webp] = await Promise.all([fileBytes(binUrl), fileBytes(webpUrl)]);
  const bmp = await createImageBitmap(new Blob([webp], {type: 'image/webp'}), {imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
  const light = new THREE.Texture(bmp);
  light.flipY = false; light.generateMipmaps = false; light.minFilter = light.magFilter = THREE.LinearFilter; light.needsUpdate = true;
  return {bytes, light, head};
}

// ---------- the paint ----------

/** A canvas is needed until the card has its picture; after that it is only memory. */
export const spend = (t) => { t.onUpdate = () => { t.image.width = t.image.height = 0; t.onUpdate = null; }; return t; };

/** Every ink of the drawing on one sheet (`SHEET` texels wide): the texture and a table that says where each lies. */
export function paintSheet(inks, SHEET = 4096) {
  let k = 1, place;
  for (;;) {
    const list = inks.map((q) => ({q, w: Math.max(4, Math.ceil(q.w * q.ppm * k)), h: Math.max(4, Math.ceil(q.h * q.ppm * k))})).sort((a, b) => b.h - a.h);
    let x = 2, y = 2, row = 0, ok = true;
    place = new Map();
    for (const t of list) {
      if (t.w + 4 > SHEET) { ok = false; break; }
      if (x + t.w + 4 > SHEET) { x = 2; y += row + 4; row = 0; }
      if (y + t.h + 4 > SHEET) { ok = false; break; }
      place.set(t.q.id, [x, y, t.w, t.h]); x += t.w + 4; row = Math.max(row, t.h);
    }
    if (ok) break;
    k *= 0.93;
  }
  const c = document.createElement('canvas'); c.width = c.height = SHEET;
  const g = c.getContext('2d'), data = new Float32Array(Math.max(1, inks.length) * 16);
  inks.forEach((q, i) => {
    const [x, y, w, h] = place.get(q.id);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
    q.art(new Pen(g, w / q.w), q.w, q.h);
    g.restore();
    data.set([...q.p0, q.glow, ...q.u.map((v) => v / q.w), q.rough, ...q.v.map((v) => v / q.h), 0, (x + 0.5) / SHEET, (y + 0.5) / SHEET, (x + w - 0.5) / SHEET, (y + h - 0.5) / SHEET], i * 16);
  });
  const map = spend(new THREE.CanvasTexture(c));
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  const table = new THREE.DataTexture(data, 4, Math.max(1, inks.length), THREE.RGBAFormat, THREE.FloatType);
  table.needsUpdate = true;
  return {map, table, scale: k};
}

// ---------- the material ----------

const LIGHT = (range) => `
    vec2 lp = vLuv * vec2(textureSize(uKitLight, 0));
    float du = length(vec2(length(dFdx(lp)), length(dFdy(lp)))), dp = length(vec2(length(dFdx(vKp)), length(dFdy(vKp))));
    vec3 lm = texture2D(uKitLight, du > 170.0 * dp ? vLuvF : vLuv).rgb;
    lm = lm * lm * ${range.toFixed(1)};`;

/** The room's own picture as its reflection, corrected for where in the box the point is. */
const BOX = /* glsl */`
uniform vec3 uBoxLo, uBoxHi, uBoxAt;
vec3 inRoom(vec3 r) {
  vec3 q = clamp(vKp, uBoxLo + 0.01, uBoxHi - 0.01), s = mix(uBoxLo, uBoxHi, step(0.0, r)), t = (s - q) / (r + vec3(lessThan(abs(r), vec3(1e-5))) * 1e-5);
  return normalize(q + r * min(t.x, min(t.y, t.z)) - uBoxAt);
}`;

function boxed(text) {
  const from = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
  if (!chunk.includes(from)) throw new Error('bkit: three.js changed its reflection chunk');
  return text.replace('#include <envmap_physical_pars_fragment>', chunk.replace(from, `${from}\n\t\t\treflectVec = inRoom(reflectVec);`));
}
/** bakedLight() scales a borrowed reflection to the spot's light; the room's own picture is right as it is, only the dark corners hold it back. */
/** Lamps shine in the room's own picture: the few point lights that carry them for people and ships leave no spot of their own here. */
const noSpots = (text) => {
  const from = 'vec3 kDiff = reflectedLight.directDiffuse';
  if (!text.includes(from)) throw new Error('bkit: kit.mjs changed its baked light');
  return text.replace(from, `reflectedLight.directSpecular = vec3(0.0);\n${from}`);
};
/** The baked light holds every lamp already: the loops over the pool's lamps go out of the shader, and it compiles in a third of the time. */
export const noLamps = (text) => {
  const t = text.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin);
  if (!t.includes('NUM_POINT_LIGHTS') || !t.includes('NUM_SPOT_LIGHTS')) throw new Error('bkit: three.js changed its light chunk');
  return t.replace(/NUM_POINT_LIGHTS|NUM_SPOT_LIGHTS/g, '0');
};
const ownShine = (text) => {
  const from = 'radiance *= mix(vec3(lum), lm, 0.6) * (1.0);';
  if (!text.includes(from)) throw new Error('bkit: kit.mjs changed its baked light');
  return text.replace(from, 'radiance *= clamp(0.25 + lum * 7.0, 0.0, 1.0);');
};

const VERT = {
  common: 'attribute vec2 aLuv; attribute vec4 aMat;\nvarying vec3 vKp; varying vec2 vLuv; flat varying vec2 vLuvF; flat varying float vKm; flat varying float vKsun;',
  begin: '  vKp = position; vLuv = aLuv; vLuvF = aLuv; vKm = aMat.x; vKsun = aMat.y / 255.0;',
};
const FRAG = 'uniform float uCut; varying vec3 vKp; varying vec2 vLuv; flat varying vec2 vLuvF; flat varying float vKm; flat varying float vKsun;\nuniform sampler2D uKitLight;';

function solidMaterial(kit, room) {
  const {head, light} = kit, N = head.names, id = (...l) => l.map((n) => `mk == ${N.indexOf(n)}`).join(' || ');
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 1});
  m.name = 'bp:solid';
  const own = {
    uKitLight: {value: light}, uKitNoise: {value: noiseTexture()}, uKitEye: {value: new THREE.Vector3()}, uGloss: kit.gloss,
    uKitCol: {value: head.mats.map((q) => new THREE.Vector3(...q[0]))}, uKitPar: {value: head.mats.map((q, i) => new THREE.Vector3(q[1], q[2], q[3] ? GLOW[N[i]] ?? 1 : 0))},
    uBoxLo: {value: room.lo}, uBoxHi: {value: room.hi}, uBoxAt: {value: room.at}, uCut: kit.cut,
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT.common}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT.begin}`);
    sh.fragmentShader = noLamps(boxed(noSpots(ownShine(bakedLight(sh.fragmentShader, 'vKsun', LIGHT(head.range), '1.0')))))
      .replace('#include <common>', `#include <common>\n${FRAG}\nuniform sampler2D uKitNoise; uniform vec3 uKitEye; uniform float uGloss;\nuniform vec3 uKitCol[${N.length}]; uniform vec3 uKitPar[${N.length}];${BOX}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vKp.y > uCut) discard;
  int mk = int(vKm + 0.5);
  vec3 kf = normalize(cross(dFdx(vKp), dFdy(vKp))), kn = abs(kf);
  vec2 kq = kn.y > 0.6 ? vKp.xz : kn.x > kn.z ? vKp.zy : vKp.xy;
  float kRough = uKitPar[mk].x;
  vec3 kc = uKitCol[mk];
  if (${id('grate')}) {
    vec2 g = vec2(kq.x / 0.034, kq.y / 0.11), w = fwidth(g), f = abs(fract(g) - 0.5);
    float bar = max(smoothstep(0.27 - w.x, 0.27 + w.x, f.x), smoothstep(0.42 - w.y, 0.42 + w.y, f.y)), far = smoothstep(0.35, 1.1, max(w.x, w.y));
    if (mix(bar, 1.0, far) < 0.5) discard;
    kc *= mix(1.0, 0.5, far);
  } else if (${id('hazard')}) {
    float s = (kq.x + kq.y) / 0.2, w = fwidth(s), a = smoothstep(-w, w, abs(fract(s) - 0.5) - 0.25);
    kc = mix(vec3(0.02, 0.02, 0.022), kc, mix(a, 0.5, smoothstep(0.3, 1.0, w)));
  } else if (${id('wood')}) {
    float band = texture2D(uKitNoise, vec2(kq.x * 0.11, kq.y * 1.3)).y;
    kc *= 0.86 + 0.22 * band;
  }
  diffuseColor.rgb = kc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kRough, 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uKitPar[mk].y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uKitCol[mk] * uKitPar[mk].z;')
      // A coated floor leaves its shine out of the alpha: the mirror pass finds it there (game/air.mjs).
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n  // The lines lie under the same coat as the floor.
  if (${id('epoxy', 'floor_shop')} || vKp.y < 0.0031 && kn.y > 0.9) gl_FragColor.a = 1.0 - uGloss * (mk == ${N.indexOf('floor_shop')} ? 0.55 : 0.8) * smoothstep(0.9, 0.99, kn.y);`);
  };
  m.customProgramCacheKey = () => 'bp:solid';
  m.userData.own = own;
  return m;
}

function inkMaterial(kit, room, sheet) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false});
  m.name = 'bp:ink';
  Object.assign(m, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1});
  const own = {uKitLight: {value: kit.light}, uInk: {value: sheet.map}, uInkAt: {value: sheet.table}, uBoxLo: {value: room.lo}, uBoxHi: {value: room.hi}, uBoxAt: {value: room.at}, uCut: kit.cut};
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT.common}\nuniform highp sampler2D uInkAt; varying vec2 vInk; flat varying vec2 vInkP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT.begin}
  { int i = int(aMat.z + aMat.w * 256.0 + 0.5); vec4 a = texelFetch(uInkAt, ivec2(0, i), 0), b = texelFetch(uInkAt, ivec2(1, i), 0), c = texelFetch(uInkAt, ivec2(2, i), 0), r = texelFetch(uInkAt, ivec2(3, i), 0);
    vec3 q = position - a.xyz; vInk = vec2(mix(r.x, r.z, dot(q, b.xyz)), mix(r.w, r.y, dot(q, c.xyz))); vInkP = vec2(a.w, b.w); }`);
    sh.fragmentShader = noLamps(boxed(noSpots(ownShine(bakedLight(sh.fragmentShader, 'vKsun', LIGHT(kit.head.range), '1.0')))))
      .replace('#include <common>', `#include <common>\n${FRAG}\nuniform sampler2D uInk; varying vec2 vInk; flat varying vec2 vInkP;${BOX}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vKp.y > uCut) discard;
  vec4 ink = texture2D(uInk, vInk, -0.4);
  if (ink.a < 0.004) discard;
  ink.rgb /= ink.a;
  { // Close to the paint a texel covers many pixels: its edge is cut sharp, a thin wash stays a wash.
    vec2 tp = vInk * 4096.0; float near = 1.0 / max(max(length(dFdx(tp)), length(dFdy(tp))), 1e-4), g = fwidth(ink.a);
    ink.a = mix(ink.a, clamp((ink.a - 0.5) / max(g, 0.02) + 0.5, 0.0, 1.0), smoothstep(1.2, 2.2, near) * smoothstep(0.02, 0.05, g)); }
  diffuseColor.rgb = ink.rgb * (1.0 - 0.8 * min(vInkP.x, 1.0));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vInkP.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += ink.rgb * vInkP.x;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor = vec4(gl_FragColor.rgb, ink.a);')
      // Premultiplied last of all, after the haze.
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.rgb *= gl_FragColor.a;');
  };
  m.customProgramCacheKey = () => 'bp:ink';
  return m;
}

// ---------- the place ----------

/** @param boxes {room name: {lo, hi, at}} the box and the point its reflections are taken in; rooms without one take 'hall'. */
export function buildBaked(kit, group, {inks, boxes, env = null, px = 4096}) {
  const {head} = kit, root = new THREE.Group();
  kit.gloss = {value: 1}; kit.cut = {value: 1e3};
  root.name = `bp:${head.rooms[0].name}`;
  const ink = head.names.indexOf('ink'), sheet = paintSheet(inks, px), mats = {};
  const matsOf = (name) => { const key = boxes[name] ? name : 'hall', b = boxes[key]; if (!mats[key]) { const M = mats[key] = {solid: solidMaterial(kit, b), ink: inkMaterial(kit, b, sheet), key}; M.solid.envMap = M.ink.envMap = env; } return mats[key]; };
  const rooms = head.rooms.map((r, i) => {
    const g = geometryOf(kit, i), M = matsOf(r.name), a = g.attributes.aMat.array, idx = g.index.array, pos = g.attributes.position.array, solid = [], paint = [], lines = [];
    // Three kinds of triangle: things, words, and the lines painted on the floor.
    const flat = (v) => { const y = pos[v * 3 + 1]; return y > 0.0019 && y < 0.0031; };
    for (let k = 0; k < idx.length; k += 3) { const [p, q, s] = [idx[k], idx[k + 1], idx[k + 2]], m = a[p * 4]; (m === ink ? paint : head.names[m].startsWith('mark_') && flat(p) && flat(q) && flat(s) ? lines : solid).push(p, q, s); }
    const mesh = new THREE.Mesh(g, M.solid);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(solid), 1));
    mesh.name = `bp:${r.name}`;
    root.add(mesh);
    const part = (list, mat, name, order) => {
      if (!list.length) return null;
      const h = new THREE.BufferGeometry();
      for (const [n, v] of Object.entries(g.attributes)) h.setAttribute(n, v);
      h.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1)); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox;
      const q = new THREE.Mesh(h, mat); q.name = `bp:${r.name}:${name}`; q.renderOrder = order; q.userData.noCast = true; root.add(q);
      return q;
    };
    return {...r, mesh, words: part(paint, M.ink, 'ink', 2), lines: part(lines, M.solid, 'lines', 0), box: g.boundingBox.clone(), key: M.key};
  });
  const lights = head.lights.map(([x, y, z, color, power, reach, dx, dy, dz, from, to]) => {
    const l = new THREE.PointLight(color, power, reach, 2);
    l.position.set(x, y, z); l.layers.set(SOURCE);
    const r = rooms.filter((q) => q.box.containsPoint(l.position)).sort((p, q) => p.box.getSize(new THREE.Vector3()).length() - q.box.getSize(new THREE.Vector3()).length())[0];
    const b = r?.box, dir = dx === undefined ? null : [dx, dy, dz];
    if (b) l.userData.air = {room: r.name, min: b.min.toArray(), max: b.max.toArray(), dir, cone: dir ? 1 : 0.6, from: dir ? from : -0.1, to: dir ? to : 0.95};
    root.add(l);
    return l;
  });
  group.add(root);
  /** The baked light at a point, for what stands or walks there. */
  function light(x, y, z) {
    const out = {c: [0, 0, 0], d: [0, 0, 0], sun: 0};
    let w = 0;
    for (const s of head.probes) {
      const d2 = (s[1] - x) ** 2 + (s[2] - y) ** 2 * 0.3 + (s[3] - z) ** 2, k = 1 / (d2 + 0.3) ** 2;
      w += k; for (let a = 0; a < 3; a++) { out.c[a] += s[4 + a] * k; out.d[a] += s[7 + a] * k; } out.sun += (head.rooms[s[0]].sun ? 1 : 0) * k;
    }
    if (!w) return null;
    for (let a = 0; a < 3; a++) { out.c[a] /= w; out.d[a] /= w; }
    out.sun = out.sun / w > 0.5 ? 1 : 0;
    return out;
  }
  const at = (x, y, z) => { const p = new THREE.Vector3(x, y, z); return rooms.filter((r) => r.box.containsPoint(p)).sort((a, b) => a.box.getSize(new THREE.Vector3()).length() - b.box.getSize(new THREE.Vector3()).length())[0] ?? null; };
  /** The picture a room reflects. */
  const reflect = (key, tex) => { if (mats[key]) mats[key].solid.envMap = mats[key].ink.envMap = tex; };
  return {root, rooms, lights, light, at, reflect, sheet, gloss: kit.gloss, cut: kit.cut, keys: () => Object.keys(mats)};
}
