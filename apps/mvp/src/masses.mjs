// The big masses of a place (showcase stage 7): Blender models drawn many
// times over, and the rift between them. The place data says which model
// stands where (gen-places.mjs), the models come from models/make_masses.py
// (the city), models/make_station.py (the main station),
// models/make_works.py (the belt station) models/make_town.py (the moon town)
// and models/make_rudny.py (the outpost).
//
//   buildMasses(d, group)  one instanced mesh per model and sector
//   buildRift(place, d, group)  the haze that hides the rift's floor
//
// The faces are flat and carry no pictures: seams between panels and the
// darkness down in the rift are made in the shader from the place's metres.
import * as THREE from 'three';
import {placeUniforms, cached} from './places.mjs';
import {model} from './models.mjs';
import {HEARTHS, HEARTHS_GLSL, hearths} from './game/haze.mjs';

const R_P = 1_000_000, CITY_Y = 20;

/** The models' materials: seam step in metres [along, up], its strength, the glow. One shader draws them all. */
const MATS = {
  m_hull: [14, 9, 0.16], m_pale: [10, 6, 0.12], m_dark: [7, 7, 0.1], m_steel: [5, 5, 0.12], m_deck: [8, 8, 0.2],
  m_lamp: [1, 1, 0, 0xffb060, 3.2], m_cold: [1, 1, 0, 0xcfe4ff, 3.0], m_mouth: [1, 1, 0, 0xff9a48, 1.7],
  m_rose: [1, 1, 0, 0xff4a8f, 2.6], m_cyan: [1, 1, 0, 0x46dcff, 2.2],
  m_bronze: [9, 9, 0.12], m_paint: [6, 3, 0.1], m_blue: [6, 3, 0.1], m_ice: [40, 40, 0], m_ore: [40, 40, 0],
  // The mountain of the samples: fire, the light of a dock, walls that stand in the one and in the other.
  m_fire: [1, 1, 0, 0xff7a22, 7.0], m_dock: [1, 1, 0, 0xa6ccff, 3.4], m_washw: [6, 6, 0.1, 0xff6a24, 0.8], m_washc: [8, 6, 0.1, 0xa8c6e6, 0.34], m_line: [1, 1, 0, 0x86bcff, 2.4],
  // Rows of real windows, cold and warm: a floor each 4.2 m (the pattern is in the shader).
  m_winc: [8, 4.2, 0.1, 0xa9cdf6, 2.2], m_winw: [6, 3.1, 0.1, 0xffc890, 1.1],
  // The ground between the houses, lit by its own street: works, homes, the port and the centre.
  m_strw: [8, 8, 0.1, 0xff8a38, 2.2], m_strh: [8, 8, 0.1, 0xffa860, 0.7], m_strc: [8, 8, 0.1, 0x8cb4ee, 0.75],
  // The land itself on the page of the samples (dev/look-relief.mjs): rock in layers, slag.
  m_rock: [60, 60, 0], m_slag: [60, 60, 0],
};
const NAMES = Object.keys(MATS);

/** A model's parts as one geometry: `aMat` says which material a vertex has. */
function merged(node) {
  if (node.userData.merged) return node.userData.merged;
  const pos = [], mat = [], idx = [], look = {};
  node.traverse((o) => {
    if (!o.isMesh) return;
    const k = NAMES.indexOf(o.material.name);
    if (k < 0) throw new Error(`no material ${o.material.name}`);
    look[k] = o.material;
    const base = pos.length / 3, p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); mat.push(k); }
    for (const i of o.geometry.index.array) idx.push(base + i);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 1));
  g.setIndex(idx);
  return (node.userData.merged = {geometry: g, look});
}

const uMass = {
  uMassCol: {value: NAMES.map(() => new THREE.Color(1, 1, 1))},   // the base colour
  uMassGlow: {value: NAMES.map((n) => new THREE.Color(MATS[n][3] ?? 0).multiplyScalar(MATS[n][4] ?? 0))},
  uMassPar: {value: NAMES.map(() => new THREE.Vector2(0.8, 0))},  // roughness, metalness
  uMassSeam: {value: NAMES.map((n) => new THREE.Vector3(...MATS[n].slice(0, 3)))},
};

function massMaterial(depth) {
  return cached(`mass:${depth}`, () => {
    const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 1, flatShading: true});
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uMass, HEARTHS ? hearths : {});
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aMat; varying vec3 vMassP; flat varying float vMassId; flat varying float vMassM; flat varying float vMassG;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  vMassP = (instanceMatrix * vec4(position, 1.0)).xyz;
  vMassM = aMat;
  // The ground this copy stands on: on the page of the samples the land has steps.
  vMassG = ${HEARTHS ? 'instanceMatrix[3].y > 24.0 ? instanceMatrix[3].y : 20.0' : '20.0'};
  vMassId = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vMassP; flat varying float vMassId; flat varying float vMassM; flat varying float vMassG;
uniform vec3 uMassCol[${NAMES.length}]; uniform vec3 uMassGlow[${NAMES.length}]; uniform vec2 uMassPar[${NAMES.length}]; uniform vec3 uMassSeam[${NAMES.length}];
${HEARTHS_GLSL}
${HEARTHS ? `/** How hot the work is here (uHeMap: a map of 24 km, 1 as it was, 0 homes and offices, over 1 the furnaces). */\nvec3 massWarm(vec2 p) { float w = texture2D(uHeMap, p / 24000.0 + 0.5).r * 2.0; return mix(vec3(0.30, 0.25, 0.21), vec3(1.0, 0.44, 0.15), min(w, 1.0)) * max(w, 1.0); }` : ''}
float massHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 24634.6345); }
${depth ? `float massNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(massHash(i), massHash(i + vec2(1, 0)), f.x), mix(massHash(i + vec2(0, 1)), massHash(i + vec2(1, 1)), f.x), f.y); }
float massBar(float x, float r, float w) { return clamp((r + 0.5 * w - abs(x)) / w, 0.0, 1.0) * min(1.0, 2.0 * r / w); }
/** Small lamps on a wall: strings of them up a rib, slits of service decks. A kilometre reads by them. */
vec3 massLamps(vec2 p, vec2 w, float id) {
  float c = floor(p.x / 46.0), h = massHash(vec2(c, id * 97.0)), v = p.y / 9.0;
  float x = p.x - (c + 0.2 + 0.6 * fract(h * 13.0)) * 46.0;
  float from = 30.0 + 260.0 * fract(h * 31.0), len = 60.0 + 260.0 * fract(h * 57.0);
  float a = step(h, 0.20) * step(from, p.y) * step(p.y, from + len) * massBar(x, 0.35, w.x) * massBar((fract(v) - 0.5) * 9.0, 0.55, w.y);
  vec2 q = p / vec2(27.0, 14.0), i = floor(q);
  float g = massHash(i + id * 311.0);
  vec2 o = (fract(q) - 0.5) * vec2(27.0, 14.0);
  float b = step(g, 0.045) * massBar(o.x - 8.0 * (fract(g * 91.0) - 0.5), 1.7, w.x) * massBar(o.y, 0.2, w.y);
  vec3 warm = vec3(1.0, 0.60, 0.27), cold = vec3(0.70, 0.88, 1.0);
  return mix(warm, cold, step(0.8, fract(h * 71.0))) * a * 9.0 + mix(warm, cold, step(0.75, fract(g * 171.0))) * b * 8.0;
}` : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  int mk = int(vMassM + 0.5);
  {
    vec3 seam = uMassSeam[mk];
    vec3 gn = abs(normalize(cross(dFdx(vMassP), dFdy(vMassP))));
    // Seams between panels, and each panel a shade of its own; both melt into the mean with distance.
    vec2 q = gn.y > 0.7 ? vMassP.xz / seam.xx : vec2((gn.x > gn.z * 1.1 ? vMassP.z : vMassP.x) / seam.x, vMassP.y / seam.y);
    q.x += floor(q.y) * 0.5;
    vec2 w = fwidth(q) + 1e-4;
    float near = 1.0 - smoothstep(0.12, 0.45, max(w.x, w.y));
    vec2 e = abs(fract(q - 0.5) - 0.5) / w;
    float line = 1.0 - min(min(e.x, e.y), 1.0);
    float tone = massHash(floor(q)) - 0.5;
    diffuseColor.rgb = uMassCol[mk] * (1.0 - seam.z * line * near) * (1.0 + 0.10 * tone * near) * (0.9 + 0.2 * vMassId);
    ${depth ? `// Down in the rift the sky is a narrow strip: it gets dark with depth.
    diffuseColor.rgb *= mix(0.05, 1.0, smoothstep(-330.0, 25.0, vMassP.y));
    // Streaks of the weather down the big walls, darker at the foot.
    diffuseColor.rgb *= gn.y > 0.7 ? 0.9 : mix(0.62, 1.0, smoothstep(18.0, 120.0, vMassP.y - vMassG + 20.0)) * (0.86 + 0.28 * massNoise(vec2((gn.x > gn.z * 1.1 ? vMassP.z : vMassP.x) / 17.0, vMassP.y / 130.0) + vMassId * 50.0));` : ''}
    ${depth && HEARTHS ? `if (mk == ${NAMES.indexOf('m_rock')} || mk == ${NAMES.indexOf('m_slag')}) {
      // Rock lies in layers, a little bent; dust on what is level, bare stone on what is steep.
      bool slag = mk == ${NAMES.indexOf('m_slag')};
      float up = normalize(cross(dFdx(vMassP), dFdy(vMassP))).y, y = vMassP.y + 150.0 * massNoise(vMassP.xz / 900.0) + 34.0 * massNoise(vMassP.xz / 210.0) + 7.0 * massNoise(vMassP.xz / 45.0);
      float a = massHash(vec2(floor(y / 23.0), 3.0)), b = massHash(vec2(floor(y / 7.0), 9.0)), wide = fwidth(y);
      float layer = 1.0 + (0.30 * (a - 0.5) * (1.0 - smoothstep(8.0, 26.0, wide)) + 0.26 * (b - 0.5) * (1.0 - smoothstep(3.5, 10.0, wide))) * (slag ? 0.35 : 1.0);
      // Gullies run down the face: dark in them.
      vec3 stone = uMassCol[mk] * layer * (0.55 + 0.60 * massNoise(vec2(vMassP.x + vMassP.z, vMassP.y * 0.22) / 52.0) + 0.25 * massNoise(vec2(vMassP.x - vMassP.z, vMassP.y * 0.3) / 17.0));
      if (slag) {
        // Slag is poured down in tongues, each load its own shade; the newest are the palest.
        float run = vMassP.x * 0.6 + vMassP.z * 0.8, tongue = massNoise(vec2(run / 34.0, vMassP.y / 90.0)), grit = massNoise(vec2(run / 6.0, vMassP.y / 21.0));
        stone = uMassCol[mk] * (0.45 + 0.75 * tongue + 0.35 * grit) * mix(vec3(1.0), vec3(1.25, 1.12, 0.98), smoothstep(0.62, 0.85, massNoise(vMassP.xz / 210.0)));
      }
      vec3 dust = uMassCol[mk] * (slag ? vec3(1.05) : vec3(1.12, 1.02, 0.90)) * (0.70 + 0.5 * massNoise(vMassP.xz / 150.0));
      // Inside the city what is level is paved: dark slabs, stained, with roads between the quarters.
      float town = slag ? 0.0 : 1.0 - smoothstep(8200.0, 11800.0, length(vMassP.xz) + 1800.0 * massNoise(vMassP.xz / 1300.0));
      vec2 rd = abs(fract(vMassP.xz / vec2(310.0, 230.0) + 0.13 * massNoise(vMassP.xz / 700.0)) - 0.5) * vec2(310.0, 230.0);
      float road = max(clamp((8.0 - rd.x) / (fwidth(rd.x) + 1.0) + 0.5, 0.0, 1.0), clamp((8.0 - rd.y) / (fwidth(rd.y) + 1.0) + 0.5, 0.0, 1.0));
      vec3 slab = vec3(0.052, 0.050, 0.050) * (0.55 + 0.9 * massNoise(vMassP.xz / 90.0)) * (0.8 + 0.4 * massHash(floor(vMassP.xz / 62.0)));
      dust = mix(dust, mix(slab, vec3(0.020), road * 0.8), town * 0.92);
      diffuseColor.rgb = mix(stone, dust, smoothstep(0.72, 0.93, abs(up)));
    }` : ''}
  }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = uMassPar[mk].x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uMassPar[mk].y;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += uMassGlow[mk];
  ${depth && HEARTHS ? `{
    // Fire is never even: a white heart, an orange skin. A dock's wall is lit from its ceiling (the decks stand every 58 m).
    if (mk == ${NAMES.indexOf('m_fire')}) { float n = massNoise(vMassP.xy / 5.0 + vMassP.zz / 7.0) * 0.7 + 0.3 * massNoise(vMassP.zy / 1.7); totalEmissiveRadiance *= mix(vec3(0.35, 0.16, 0.10), vec3(1.6, 2.6, 3.4), n * n); }
    // A lit wall is a wall of rooms, not a pane as big as a house: frames every 3.4 m, floors every 4.2 m, some rooms dark.
    if (uHeFine > 0.5 && (mk == ${NAMES.indexOf('m_lamp')} || mk == ${NAMES.indexOf('m_mouth')} || mk == ${NAMES.indexOf('m_cold')})) {
      vec3 gn = abs(normalize(cross(dFdx(vMassP), dFdy(vMassP))));
      vec2 p = gn.y > 0.7 ? vMassP.xz : vec2(gn.x > gn.z ? vMassP.z : vMassP.x, vMassP.y), q = p / vec2(3.4, 4.2), w = fwidth(q) + 1e-4, f = abs(fract(q) - 0.5);
      vec2 pane = clamp((vec2(0.36, 0.30) - f) / w + 0.5, 0.0, 1.0);
      float room = 0.25 + 1.0 * massHash(floor(q) + vMassId * 77.0), near = 0.10 + pane.x * pane.y * room;
      totalEmissiveRadiance *= mix(near, 0.42, smoothstep(0.35, 1.1, max(w.x, w.y))) * (mk == ${NAMES.indexOf('m_mouth')} ? 0.4 : 1.0);
    }
    if (mk == ${NAMES.indexOf('m_winc')} || mk == ${NAMES.indexOf('m_winw')}) {
      bool cold = mk == ${NAMES.indexOf('m_winc')};
      vec3 gn = abs(normalize(cross(dFdx(vMassP), dFdy(vMassP))));
      vec2 st = cold ? vec2(3.4, 4.2) : vec2(4.6, 3.1), p = gn.y > 0.7 ? vMassP.xz : vec2(gn.x > gn.z ? vMassP.z : vMassP.x, vMassP.y), q = p / st, w = fwidth(q) + 1e-4, i = floor(q), f = abs(fract(q) - 0.5);
      float busy = 0.25 + 0.75 * massNoise(i / vec2(9.0, 3.0) + vMassId * 40.0), share = cold ? 0.62 : 0.34;
      // Offices and homes are lit by floors: a run of rooms along one floor, a dark room here and there.
      vec2 run = vec2(floor((i.x + 11.0 * massHash(vec2(i.y, 5.0))) / (cold ? 9.0 : 5.0)), i.y);
      float on = step(massHash(run + vMassId * 91.0), share * busy * 1.45) * step(massHash(i + 7.0), 0.88) * (0.45 + 0.8 * massHash(run * 1.7 + 3.0));
      vec2 pane = clamp((vec2(0.40, cold ? 0.30 : 0.26) - f) / w + 0.5, 0.0, 1.0);
      float near = on * pane.x * pane.y, mean = share * busy * 0.40, far = smoothstep(0.3, 1.1, max(w.x, w.y));
      totalEmissiveRadiance *= mix(near, mean, far);
      // A few rooms keep the other light.
      if (massHash(run + 17.0) > 0.90) totalEmissiveRadiance = mix(totalEmissiveRadiance.bgr, totalEmissiveRadiance, far);
    }
    if (mk >= ${NAMES.indexOf('m_strw')} && mk <= ${NAMES.indexOf('m_strc')}) {
      // Whole quarters are brighter than others, and no street is lit evenly.
      vec2 p = vMassP.xz;
      float n = massNoise(p / 260.0 + 3.0), m = massNoise(p / 31.0);
      if (uHeFine > 0.5) {
        // Pools of light under the lamps of a street, one every 26 m.
        vec2 q = (fract(p / 26.0) - 0.5) * 26.0;
        float far = smoothstep(6.0, 16.0, max(fwidth(p.x), fwidth(p.y)));
        totalEmissiveRadiance *= (0.12 + 1.1 * n * n) * mix(0.10 + 2.1 * exp(-dot(q, q) / 46.0) * step(0.25, massHash(floor(p / 26.0))), 0.42, far);
      } else totalEmissiveRadiance *= (0.12 + 1.1 * n * n) * (0.35 + 1.3 * m * m);
      // The streets of the furnaces burn, those of the light works hardly glow.
      if (mk == ${NAMES.indexOf('m_strw')}) { float w = texture2D(uHeMap, p / 24000.0 + 0.5).r * 2.0; totalEmissiveRadiance *= 0.1 + 0.9 * w * w; }
    }
    if (mk == ${NAMES.indexOf('m_washc')}) { float h = fract((vMassP.y + 58.0 * 9.0 - 299.0) / 58.0); totalEmissiveRadiance *= 0.10 + 1.25 * h * h; }
    // The great fires and the rows of docks on the walls round them; the banks of the cleft stop their light.
    vec3 hn = normalize(cross(dFdx(vMassP), dFdy(vMassP))), he = vec3(0.0);
    float side = abs(dot(vMassP.xz - uHeCleft.xy, uHeCleft.zw)), shut = 1.0 - smoothstep(230.0, 420.0, side);
    for (int i = 0; i < ${HEARTHS}; i++) {
      vec3 l = uHeAt[i].xyz - vMassP;
      float r2 = dot(l, l);
      he += uHeCol[i].rgb * mix(1.0, shut, uHeCol[i].w) * (0.12 + 0.88 * max(dot(hn, l) * inversesqrt(r2 + 1.0), 0.0)) / (r2 + uHeAt[i].w * uHeAt[i].w);
    }
    totalEmissiveRadiance += diffuseColor.rgb * he;
  }` : ''}
  ${depth ? `{
    vec3 gn = abs(normalize(cross(dFdx(vMassP), dFdy(vMassP))));
    vec2 p = vec2(gn.x > gn.z * 1.1 ? vMassP.z : vMassP.x, vMassP.y);
    if (mk < 5 && gn.y < 0.5) {
      totalEmissiveRadiance += massLamps(p, fwidth(p) + 1e-3, vMassId);
      // The light of the works stands at the feet of the walls and comes up from the rift.
      float spot = smoothstep(0.35, 0.9, massNoise(p.xx / vec2(90.0, 35.0) + vMassId * 30.0));
      ${HEARTHS ? `// Warm where they work and live, cold where they trade and where the ships stand.
      vec2 tw = (vMassP.xz - uHeTown.xy) / max(uHeTown.zw, vec2(1.0));
      float cool = uHeTown.z > 0.0 ? max(1.0 - smoothstep(0.85, 1.15, length(tw)), 1.0 - smoothstep(750.0, 1150.0, length(vMassP.xz))) : 0.0;
      totalEmissiveRadiance += diffuseColor.rgb * mix(massWarm(vMassP.xz), vec3(0.17, 0.21, 0.28), cool) * ((0.7 + 3.4 * spot) * exp(-abs(vMassP.y - vMassG) / 52.0)) + diffuseColor.rgb * vec3(1.0, 0.44, 0.15) * 0.5 * smoothstep(0.0, -260.0, vMassP.y);` : `totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.44, 0.15) * (1.1 * spot * exp(-abs(vMassP.y - 20.0) / 42.0) + 0.5 * smoothstep(0.0, -260.0, vMassP.y));`}
    }
  }` : ''}`);
    };
    m.customProgramCacheKey = () => `mass:${depth}`;
    return m;
  });
}

/** For the page of the samples: a mesh of one's own drawn with the same material. */
export const massKit = {material: massMaterial, id: (n) => NAMES.indexOf(n), colour(n, hex, rough, metal) { const k = NAMES.indexOf(n); uMass.uMassCol.value[k].set(hex); uMass.uMassPar.value[k].set(rough, metal); }};

const SECTOR = 3000;

/** d: {file, list: {model: [[x, y, z, yaw, sx, sy, sz]…]}}; `curved`: the ground bends away under the place; `sector`: how far apart copies may stand in one mesh. */
export function buildMasses(d, group, {curved = false, depth = false, sector = SECTOR} = {}) {
  const {parts} = model(d.file);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0), up = new THREE.Vector3();
  const root = new THREE.Group();
  root.name = `masses:${d.file}`;
  for (const [name, list] of Object.entries(d.list)) {
    const node = parts[name];
    if (!node) throw new Error(`no model ${name} in ${d.file}.glb`);
    // Copies far apart go into meshes of their own, so what is behind the camera is not drawn.
    const sectors = new Map();
    for (const it of list) {
      const key = list.length < 4 ? '' : `${Math.round(it[0] / sector)},${Math.round(it[2] / sector)}`;
      if (!sectors.has(key)) sectors.set(key, []);
      sectors.get(key).push(it);
    }
    const {geometry, look} = merged(node);
    for (const [k, src] of Object.entries(look)) {
      uMass.uMassCol.value[k].copy(src.color);
      uMass.uMassPar.value[k].set(src.roughness, src.metalness);
    }
    for (const its of sectors.values()) {
      const im = new THREE.InstancedMesh(geometry, massMaterial(depth), its.length);
      its.forEach(([x, y, z, yaw, sx, sy, sz], i) => {
        q.setFromAxisAngle(Y, yaw);
        if (curved) q.premultiply(t.setFromUnitVectors(Y, up.set(x, R_P + CITY_Y, z).normalize()));
        im.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz)));
      });
      im.computeBoundingSphere();
      im.name = `mass:${name}`;
      root.add(im);
    }
  }
  group.add(root);
  return root;
}

/**
 * A closed drum round the x axis (the ring of the main station, stage 11): its
 * sectors and spokes are models laid out flat, y away from the axis, z round it.
 * d: {file, centre: [x, y, z], n, sectors: [model…], spokes: {model, at: [degrees…]}}
 */
export function buildDrum(d, group) {
  const {parts} = model(d.file), root = new THREE.Group(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  root.name = 'station-ring';
  const lay = new Map();
  const put = (name, deg, flip) => {
    // 0 degrees is the bottom; the angle grows toward -z, as in ring.mjs.
    const t = deg * Math.PI / 180;
    Y.set(0, -Math.cos(t), -Math.sin(t)); Z.set(0, Math.sin(t), -Math.cos(t)); X.set(1, 0, 0);
    if (flip) { X.negate(); Z.negate(); }
    if (!lay.has(name)) lay.set(name, []);
    lay.get(name).push(m4.clone().makeBasis(X, Y, Z).setPosition(...d.centre));
  };
  for (let i = 0; i < d.n; i++) put(d.sectors[(i * 7 + (i % 5)) % d.sectors.length], (i + 0.5) * 360 / d.n, (i * 5) % 3 === 0);
  for (const a of d.spokes.at) put(d.spokes.model, a, false);
  for (const [name, list] of lay) {
    const {geometry, look} = merged(parts[name]);
    for (const [k, src] of Object.entries(look)) { uMass.uMassCol.value[k].copy(src.color); uMass.uMassPar.value[k].set(src.roughness, src.metalness); }
    const im = new THREE.InstancedMesh(geometry, massMaterial(false), list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere();
    im.name = `drum:${name}`;
    root.add(im);
  }
  group.add(root);
  return root;
}

/**
 * The rift's haze: sheets across it, each thicker than the one above, the
 * last one closed. Warm light comes up through it from the works below;
 * nobody sees a floor.
 */
export function buildRift(place, d, group) {
  const pos = [], uv = [], layer = [], idx = [];
  const LAYERS = [[-150, 0.16], [-215, 0.26], [-275, 0.4], [-330, 0.62], [-385, 1]];
  for (const [y, a] of LAYERS) for (const r of place.river) {
    const half = r.width / 2 + 3;
    // The strip bends at the line's points; its ends run past them.
    const P = r.points, n = P.length;
    let run = 0;
    for (let i = 0; i + 1 < n; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), k = Math.ceil(L / 500);
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let j = 0; j < k; j++) {
        const o = pos.length / 3;
        for (const [f, s] of [[j / k, -1], [j / k, 1], [(j + 1) / k, -1], [(j + 1) / k, 1]]) {
          const e = (f === 0 ? -half * 0.6 : f === 1 ? half * 0.6 : 0);
          const x = ax + (bx - ax) * f + ux * e - uz * s * half, z = az + (bz - az) * f + uz * e + ux * s * half;
          const fall = R_P + CITY_Y - Math.sqrt((R_P + CITY_Y) ** 2 - x * x - z * z);
          pos.push(x, d.y + y - fall, z); uv.push(run + L * f, s * half); layer.push(a);
        }
        idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
      run += L;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aLayer', new THREE.Float32BufferAttribute(layer, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute float aLayer; varying float vA; varying vec2 vQ; varying vec3 vP;
      void main() {
        vA = aLayer; vQ = uv; vP = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime; uniform float uDusk;
      varying float vA; varying vec2 vQ; varying vec3 vP;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = vP.xz + vec2(uTime * 1.6, vP.y * 3.0);
        float c = 0.6 * n(p / 95.0) + 0.3 * n(p / 38.0 + 7.0) + 0.1 * n(p / 15.0);
        float a = vA >= 0.99 ? 1.0 : clamp(vA * (0.25 + 1.6 * c), 0.0, 0.95);
        // Light from below comes in patches; by day the haze takes the sky's ochre.
        float warm = smoothstep(0.45, 0.85, n(vP.xz / 130.0 + 3.0));
        vec3 day = vec3(0.30, 0.205, 0.125), night = vec3(0.035, 0.026, 0.022);
        vec3 col = mix(day, night, uDusk) * (0.75 + 0.5 * c) * mix(1.0, 0.62, vA) + vec3(0.85, 0.36, 0.10) * warm * vA * vA * 0.34;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  });
  mat.uniforms.uTime = placeUniforms.uTime;
  mat.uniforms.uDusk = placeUniforms.uDusk;
  const m = new THREE.Mesh(g, mat);
  m.name = 'city:rift-haze';
  m.renderOrder = 5;
  group.add(m);
  return m;
}
