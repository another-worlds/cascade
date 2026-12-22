// The four MVP places drawn from crates/cascade-core/data/mvp-places.json
// (written by tools/gen-places.mjs): the city by the river fork, the main
// station, the belt station and the moon settlement.
//
//   buildPlace(id, data) -> {group, colliders, anchors: {terminals, pads}, update(dt, cameraLocal), dispose()}
//
// `group` is in the place frame, metres, y up: the caller sets its position
// (floating origin) and its rotation (the frame axes). Repeated masses are
// instanced: one draw call per style. Surfaces are clean: light panels,
// graphite, warm metal, one orange accent for cargo; only lamps, windows and
// screens glow (ARCHITECTURE.md). Text lives on physical things: screens of
// consoles, numbers painted on floors and walls.
import * as THREE from 'three';
import {buildOutpostExtras} from './outpost.mjs';
import {buildLorville, lvLamp} from './lorville.mjs';
import {buildDock} from './dock.mjs';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const R_P = 1_000_000;
const CITY_Y = 20;

// ---------- palette ----------

export const C = {
  panel: 0xd9dee3,
  panelWarm: 0xe4ddd2,
  graphite: 0x30343a,
  graphiteDark: 0x1d2024,
  steel: 0x8a9098,
  warm: 0xb98a5e,
  orange: 0xe8752a,
  yellow: 0xf2c230,
  white: 0xf4f6f8,
  glass: 0x4a6478,
  stone: 0xc4c2bb,
  paving: 0xb9bcbc,
  pavingLight: 0xd3d3cd,
  grass: 0x4f6b3a,
  lamp: 0xfff1d6,
  lampCold: 0xdff1ff,
  screen: 0x0d1a22,
};

// ---------- materials ----------

const matCache = new Map();
export function cached(key, make) {
  if (!matCache.has(key)) matCache.set(key, make());
  return matCache.get(key);
}

/** Shared uniforms: the dusk factor lights windows, the blink drives nav lights. */
export const placeUniforms = {
  uDusk: {value: 0.55},
  uTime: {value: 0},
};

/** Light the windows: 0 at noon, 1 at night. */
export function setDusk(f) {
  placeUniforms.uDusk.value = f;
}

/**
 * A facade material for instanced unit boxes: window rows aligned to the
 * place frame, mullions, lit windows by a hash per cell, clean panel seams.
 * Anti-aliased by fwidth and faded to the average at distance.
 */
export function facadeMaterial(key, o) {
  return cached('facade:' + key, () => {
    const m = new THREE.MeshStandardMaterial({color: o.color ?? C.panel, roughness: o.rough ?? 0.62, metalness: o.metal ?? 0.08});
    const U = {
      uWin: {value: new THREE.Vector4(o.winW ?? 3, o.floorH ?? 3.6, o.mull ?? 0.12, o.sill ?? 0.28)},
      uHead: {value: o.head ?? 0.9},
      uGlass: {value: new THREE.Color(o.glass ?? C.glass)},
      uLit: {value: o.lit ?? 0.35},
      uLitColor: {value: new THREE.Color(o.litColor ?? 0xffc98a)},
      uLitInt: {value: o.litInt ?? 2.2},
      uMinH: {value: o.minH ?? 3},
      uRoof: {value: new THREE.Color(o.roof ?? C.graphite)},
      uSeam: {value: new THREE.Vector3(o.seamU ?? 6, o.seamV ?? (o.floorH ?? 3.6), o.seam ?? 0.12)},
      uWinOn: {value: o.windows === false ? 0 : 1},
      uOuter: {value: o.outer ? 1 : 0},
      uOMin: {value: new THREE.Vector3(...(o.outer?.min ?? [0, 0, 0]))},
      uOMax: {value: new THREE.Vector3(...(o.outer?.max ?? [0, 0, 0]))},
      uBand: {value: new THREE.Vector4(...(o.band ?? [0, 0, 0, 0]))},
      uBandColor: {value: new THREE.Color(o.bandColor ?? C.orange)},
      uDusk: placeUniforms.uDusk,
      uLitMin: {value: o.litMin ?? 0},
      uAO: {value: new THREE.Vector2(o.ao ?? 0, o.aoH ?? 4)},
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
varying vec3 vFacL; varying vec3 vFacW; varying vec3 vFacHalf; varying vec3 vFacN; flat varying float vFacId;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 fS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vFacL = position * fS; vFacHalf = fS * 0.5;
  vFacW = (instanceMatrix * vec4(position, 1.0)).xyz;
  vFacId = float(gl_InstanceID);
#else
  vFacL = position; vFacHalf = vec3(0.5); vFacW = position; vFacId = 0.0;
#endif
  vFacN = normal;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vFacL; varying vec3 vFacW; varying vec3 vFacHalf; varying vec3 vFacN; flat varying float vFacId;
uniform vec4 uWin; uniform float uHead; uniform vec3 uGlass; uniform float uLit; uniform vec3 uLitColor; uniform float uLitInt;
uniform float uMinH; uniform vec3 uRoof; uniform vec3 uSeam; uniform float uWinOn; uniform float uOuter; uniform vec3 uOMin; uniform vec3 uOMax;
uniform vec4 uBand; uniform vec3 uBandColor; uniform float uDusk; uniform float uLitMin; uniform vec2 uAO;
float facHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float facWin = 0.0; float facLit = 0.0;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 fn = normalize(vFacN);
    float isSide = 1.0 - step(0.6, abs(fn.y));
    float isTop = step(0.6, fn.y);
    float u = abs(fn.x) > 0.5 ? vFacW.z : vFacW.x;
    float lv = vFacL.y + vFacHalf.y;
    float top = vFacHalf.y * 2.0 - lv;
    vec2 g = vec2(u / uWin.x, vFacW.y / uWin.y);
    vec2 c = floor(g); vec2 f = fract(g);
    vec2 w = fwidth(g) + 1e-4;
    float mx = smoothstep(uWin.z - w.x, uWin.z + w.x, f.x) * (1.0 - smoothstep(1.0 - uWin.z - w.x, 1.0 - uWin.z + w.x, f.x));
    float my = smoothstep(uWin.w - w.y, uWin.w + w.y, f.y) * (1.0 - smoothstep(uHead - w.y, uHead + w.y, f.y));
    float far = smoothstep(0.14, 0.5, max(w.x, w.y));
    float avg = (1.0 - 2.0 * uWin.z) * (uHead - uWin.w);
    float m = mix(mx * my, avg, far);
    float keep = isSide * step(uMinH, lv) * step(1.0, top) * uWinOn;
    if (uOuter > 0.5) {
      float onB = 0.0;
      onB = max(onB, 1.0 - step(0.05, abs(vFacW.x - uOMin.x)));
      onB = max(onB, 1.0 - step(0.05, abs(vFacW.x - uOMax.x)));
      onB = max(onB, 1.0 - step(0.05, abs(vFacW.z - uOMin.z)));
      onB = max(onB, 1.0 - step(0.05, abs(vFacW.z - uOMax.z)));
      keep *= onB;
    }
    m *= keep;
    float fid = mod(floor(vFacId + 0.5), 997.0);
    float h = facHash(mod(c, 1000.0) + vec2(fid * 7.13, fid * 1.71));
    float lit = mix(step(1.0 - uLit * (0.35 + 0.65 * uDusk), h), uLit * (0.35 + 0.65 * uDusk) * 0.45, far);
    // Clean seams between panels.
    vec2 sg = vec2(u / uSeam.x, vFacW.y / uSeam.y);
    vec2 sw = fwidth(sg) + 1e-4;
    vec2 sd = abs(fract(sg - 0.5) - 0.5) / sw;
    float line = (1.0 - min(min(sd.x, sd.y), 1.0)) * (1.0 - smoothstep(0.15, 0.5, max(sw.x, sw.y)));
    if (isTop > 0.5) {
      vec2 tg = vFacW.xz / 8.0; vec2 tw = fwidth(tg) + 1e-4; vec2 td = abs(fract(tg - 0.5) - 0.5) / tw;
      line = (1.0 - min(min(td.x, td.y), 1.0)) * (1.0 - smoothstep(0.15, 0.5, max(tw.x, tw.y)));
    }
    diffuseColor.rgb *= 1.0 - uSeam.z * line * (1.0 - m);
    diffuseColor.rgb = mix(diffuseColor.rgb, uRoof, isTop);
    // A colour band (cargo orange, stripes) between two heights above the base.
    float band = isSide * step(uBand.x, lv) * (1.0 - step(uBand.y, lv)) * step(0.5, uBand.z + uBand.w + uBand.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, uBandColor, band * (1.0 - m));
    diffuseColor.rgb = mix(diffuseColor.rgb, uGlass, m);
    // Darker at the foot of walls: a cheap contact shadow.
    diffuseColor.rgb *= 1.0 - uAO.x * isSide * (1.0 - smoothstep(0.0, uAO.y, lv));
    facWin = m; facLit = lit * m;
  }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.24, facWin);`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  metalnessFactor = mix(metalnessFactor, 0.35, facWin);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += uLitColor * facLit * uLitInt * max(uLitMin, 0.04 + 0.96 * uDusk * uDusk);`);
    };
    m.customProgramCacheKey = () => 'facade:' + key;
    return m;
  });
}

export function std(key, color, rough = 0.6, metal = 0.1, extra = {}) {
  return cached('std:' + key, () => new THREE.MeshStandardMaterial({color, roughness: rough, metalness: metal, ...extra}));
}
export function glow(key, color, intensity = 1) {
  return cached('glow:' + key, () => {
    const c = new THREE.Color(color).multiplyScalar(intensity);
    return new THREE.MeshBasicMaterial({color: c, toneMapped: true});
  });
}

// Styles of boxes from the place data: material and per-instance tints.
const STYLE = {
  glass: () => facadeMaterial('glass', {color: 0x6f7c88, winW: 2.4, floorH: 3.8, mull: 0.06, sill: 0.08, head: 0.96, lit: 0.42, glass: 0x22364a, rough: 0.35, metal: 0.3, seam: 0.05, litColor: 0xffd9a8, ao: 0.3, aoH: 8}),
  tower: () => facadeMaterial('tower', {color: 0xc9ccce, winW: 2.0, floorH: 3.8, mull: 0.16, sill: 0.25, head: 0.88, lit: 0.38, seam: 0.14, ao: 0.35, aoH: 8}),
  dark: () => facadeMaterial('dark', {color: 0x40464e, winW: 2.8, floorH: 3.8, mull: 0.1, sill: 0.15, head: 0.9, lit: 0.45, seam: 0.1, glass: 0x162230, litColor: 0xffd9a8, roof: 0x2a2e34, ao: 0.3, aoH: 8}),
  crown: () => facadeMaterial('crown', {color: 0x9aa3ad, windows: false, seam: 0.2, seamU: 2, seamV: 2}),
  office: () => facadeMaterial('office', {color: 0x5d636b, winW: 1.8, floorH: 3.8, mull: 0.1, sill: 0.3, head: 0.86, lit: 0.34, seam: 0.12, glass: 0x2a3a48, roof: 0x3a3f46, ao: 0.35, aoH: 6, metal: 0.2}),
  res: () => facadeMaterial('res', {color: 0xc3b199, winW: 2.6, floorH: 3.2, mull: 0.24, sill: 0.34, head: 0.84, lit: 0.45, seam: 0.1, litColor: 0xffbf73, roof: 0x6e665c, ao: 0.4, aoH: 6, rough: 0.8}),
  podium: () => facadeMaterial('podium', {color: 0x7a6e62, winW: 6, floorH: 5, mull: 0.05, sill: 0.1, head: 0.9, lit: 0.6, minH: 0.2, seam: 0.1, litColor: 0xffe2b8, roof: 0x4d4842, ao: 0.4, aoH: 5}),
  shops: () => facadeMaterial('shops', {color: 0xb8ab98, winW: 5, floorH: 4.6, mull: 0.06, sill: 0.08, head: 0.8, lit: 0.7, minH: 0.2, seam: 0.1, litColor: 0xffe7c4, band: [4.6, 5.4, 1, 0], bandColor: 0x3a3f46, roof: 0x5a554e, ao: 0.35, aoH: 5}),
  warehouse: () => facadeMaterial('warehouse', {color: 0x8d9399, windows: false, seam: 0.18, seamU: 2.4, seamV: 50, band: [11, 12.6, 1, 0], bandColor: C.orange, roof: 0x50565d, ao: 0.35, aoH: 5}),
  containers: () => facadeMaterial('containers', {color: 0xffffff, windows: false, seam: 0.4, seamU: 2.44, seamV: 2.6, roof: 0x5b6168}),
  hab: () => STYLE.res(),
  // Stations: graphite hulls with rows of lit windows (lit in space too),
  // warm metal ribs and caps, light panels only on accents (arm heads,
  // the concourse), one orange accent.
  civil: () => STYLE.habt(),
  civil_core: () => facadeMaterial('civil_core', {color: 0xcfc8bb, winW: 3, floorH: 6, mull: 0.08, sill: 0.15, head: 0.85, lit: 0.7, seam: 0.1, seamU: 12, seamV: 12, litColor: 0xffe0b0, litInt: 3, litMin: 0.55, roof: 0x5a6068, metal: 0.2}),
  cargo: () => STYLE.hullg(),
  cargo_face: () => STYLE.hullg(),
  hullg: () => facadeMaterial('hullg', {color: 0x3b4047, winW: 3.2, floorH: 5, mull: 0.32, sill: 0.44, head: 0.6, lit: 0.4, minH: 4, seam: 0.35, seamU: 12, seamV: 10, litColor: 0xffd9b0, litInt: 2.4, litMin: 0.6, roof: 0x2e3238, rough: 0.5, metal: 0.35}),
  habt: () => facadeMaterial('habt', {color: 0x343940, winW: 2.6, floorH: 4, mull: 0.2, sill: 0.3, head: 0.78, lit: 0.45, minH: 4, seam: 0.3, seamU: 10, seamV: 12, glass: 0x1a2733, litColor: 0xffe2c0, litInt: 2.6, litMin: 0.6, roof: 0x2a2e34, rough: 0.45, metal: 0.35}),
  hullw: () => facadeMaterial('hullw', {color: 0x9a7756, windows: false, seam: 0.25, seamU: 6, seamV: 6, roof: 0x8a6a4c, rough: 0.38, metal: 0.65}),
  rib: () => facadeMaterial('rib', {color: 0xa8825c, windows: false, seam: 0.1, seamU: 3, seamV: 3, roof: 0x9a7756, rough: 0.35, metal: 0.7}),
  tank: () => facadeMaterial('tank', {color: 0xbfc3c8, windows: false, seam: 0.2, seamU: 10, seamV: 40, band: [24, 29, 1, 0], bandColor: C.orange, rough: 0.35, metal: 0.4}),
  truss: () => facadeMaterial('truss', {color: 0x2a2e33, windows: false, seam: 0.6, seamU: 4, seamV: 4, roof: 0x2a2e33, rough: 0.5, metal: 0.5}),
  frame: () => STYLE.truss(),
  box: () => STYLE.hullw(),
  ring: null, // drawn as a torus, the chords are only colliders
  district: (place) => facadeMaterial('district:' + place.id, {color: 0x585e66, winW: 4, floorH: 4, mull: 0.14, sill: 0.3, head: 0.78, lit: 0.4, minH: 3.5, seam: 0.2, seamU: 4, seamV: 4, outer: place.outer, glass: 0x1c2a36, litColor: 0xffe2c0, litInt: 1.8, litMin: 0.35, roof: 0x3a3f46, band: [-14, 0, 1, 0], bandColor: 0x2c3036, metal: 0.25}),
  spine: () => STYLE.hullg(),
  arm: () => facadeMaterial('arm', {color: 0x4a5058, windows: false, seam: 0.3, seamU: 4, seamV: 4, band: [9, 12, 1, 0], bandColor: C.orange, metal: 0.4}),
  arm_head: () => facadeMaterial('arm_head', {color: 0xc9ced3, winW: 3, floorH: 5, mull: 0.2, sill: 0.3, head: 0.7, lit: 0.8, minH: 14, seam: 0.15, seamU: 4, seamV: 4, band: [0, 4, 1, 0], bandColor: C.orange, litColor: 0xdff1ff, litMin: 0.6}),
  bridge: () => facadeMaterial('bridge', {color: 0x3b4047, winW: 2.5, floorH: 24, mull: 0.1, sill: 0.35, head: 0.7, lit: 0.95, minH: 0, seam: 0.2, seamU: 10, seamV: 24, litColor: 0xfff0d8, litInt: 3, litMin: 0.7, roof: 0x2e3238, metal: 0.35}),
  mast: () => facadeMaterial('mast', {color: 0x6d747c, windows: false, seam: 0.3, seamU: 6, seamV: 6, metal: 0.5}),
  radiator: () => facadeMaterial('radiator', {color: 0x30353c, windows: false, seam: 0.55, seamU: 2, seamV: 150, metal: 0.4}),
  belt: (place) => facadeMaterial('belt:' + place.id, {color: 0x4a5058, winW: 3, floorH: 6, mull: 0.25, sill: 0.35, head: 0.62, lit: 0.45, minH: 2, seam: 0.3, seamU: 12, seamV: 6, outer: place.outer, litColor: 0xffc27a, litMin: 0.55, roof: 0x353a41, band: [104, 112, 1, 0], bandColor: C.orange, metal: 0.3}),
  service: (place) => facadeMaterial('service:' + place.id, {color: 0xb8ad9c, winW: 3, floorH: 4, mull: 0.15, sill: 0.3, head: 0.8, lit: 0.65, litMin: 0.5, litInt: 2.6, minH: 1, seam: 0.12, seamU: 4, seamV: 4, outer: place.outer, roof: 0x5d574f, band: [0, 1.2, 1, 0], bandColor: C.orange, ao: 0.3, aoH: 2}),
  airlock: () => facadeMaterial('airlock', {color: C.panelWarm, windows: false, seam: 0.12, seamU: 3, seamV: 3, band: [0, 1.2, 1, 0], bandColor: C.orange}),
  greenhouse: () => facadeMaterial('greenhouse', {color: 0xbfd8c0, winW: 2, floorH: 10, mull: 0.04, sill: 0.05, head: 0.97, lit: 0.95, minH: 0, glass: 0x2f5a3a, litColor: 0xb8ffbc, litInt: 1.6, litMin: 0.6, seam: 0.05}),
  quay: () => facadeMaterial('quay', {color: 0x9a8f7e, windows: false, seam: 0.14, seamU: 3, seamV: 1.5, roof: 0x4f4943, rough: 0.95, metal: 0}),
  terrace: () => facadeMaterial('terrace', {color: 0xa59a88, windows: false, seam: 0.16, seamU: 1.2, seamV: 0.6, roof: 0x7a7366, ao: 0.3, aoH: 1.5, rough: 0.95, metal: 0}),
  pier: () => facadeMaterial('pier', {color: 0x6d737a, windows: false, seam: 0.15, seamU: 4, seamV: 2, roof: 0x5f656c, rough: 0.92, metal: 0}),
  bank: () => STYLE.quay(),
  pylon: () => STYLE.pier(),
  default: () => facadeMaterial('default', {color: C.panel, windows: false, seam: 0.12, seamU: 4, seamV: 4}),
  hangar: () => facadeMaterial('hangar', {color: 0xbfc4c9, windows: false, seam: 0.15, seamU: 4, seamV: 4, roof: 0x4b5057, band: [0, 1.5, 1, 0], bandColor: C.graphite, ao: 0.25, aoH: 3}),
  roof: () => facadeMaterial('hangar_roof', {color: 0x5a6068, windows: false, seam: 0.2, seamU: 6, seamV: 6, roof: 0x5a6068}),
  kiosk: () => std('graphite', C.graphite, 0.45, 0.4),
  pavilion: () => facadeMaterial('pavilion', {color: C.panel, winW: 3, floorH: 4.2, mull: 0.06, sill: 0.05, head: 0.75, lit: 0.9, minH: 0, seam: 0.08, litColor: 0xffe6c0}),
  railing: () => std('rail', 0x9da5ad, 0.35, 0.7),
  glassSolid: () => cached('glass-solid', () => new THREE.MeshStandardMaterial({color: 0x9fc4dc, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false})),
  crane: () => facadeMaterial('crane', {color: C.orange, windows: false, seam: 0.25, seamU: 3, seamV: 3, roof: 0xc2601f}),
  refinery: () => facadeMaterial('refinery', {color: 0x9a7b5c, windows: false, seam: 0.2, seamU: 3, seamV: 8, band: [8, 11, 1, 0], bandColor: C.orange, roof: 0x3a3f46, rough: 0.4, metal: 0.6}),
  ice: () => facadeMaterial('ice', {color: 0xe8eff5, windows: false, seam: 0.06, seamU: 6, seamV: 6}),
  water: () => facadeMaterial('water_tank', {color: 0xd9e4ec, windows: false, seam: 0.08, seamU: 4, seamV: 4, band: [2, 4, 1, 0], bandColor: 0x3d86c6}),
  conveyor: () => facadeMaterial('conveyor', {color: 0x6f767e, windows: false, seam: 0.25, seamU: 5, seamV: 14, band: [12, 14, 1, 0], bandColor: C.yellow}),
  dome: null, // drawn as a glass cap, the voxels are only colliders
  // The outpost on the moon (showcase stage 5): clean light panels with an
  // orange band and a strip of windows, graphite fittings, lit crates.
  outpost_module: (place) => facadeMaterial('outpost_module:' + place.id, {outer: place.outer, color: 0x9fa6ad, winW: 1.6, floorH: 5, mull: 0.5, sill: 0.42, head: 0.62, lit: 0.75, minH: 3.5, seam: 0.12, seamU: 3, seamV: 5, glass: 0x1b2833, litColor: 0xffe4c0, litInt: 2.2, litMin: 0.6, roof: 0x5a6068, band: [0, 0.9, 1, 0], bandColor: C.orange, ao: 0.25, aoH: 2, rough: 0.55, metal: 0.15}),
  outpost_dark: () => std('outpost_dark', 0x2c3036, 0.5, 0.35),
  outpost_crate: () => facadeMaterial('outpost_crate', {color: 0xc4c8cc, windows: false, seam: 0.25, seamU: 1.25, seamV: 1.25, roof: 0x9aa0a6, rough: 0.6, metal: 0.1}),
  outpost_tube: () => facadeMaterial('outpost_tube', {color: 0xb9bec4, windows: false, seam: 0.15, seamU: 2.5, seamV: 2.5, rough: 0.5, metal: 0.3}),
  outpost_screen: () => facadeMaterial('outpost_screen', {color: 0x74797f, windows: false, seam: 0.12, seamU: 1.5, seamV: 1, roof: 0x7d8187, band: [1.6, 1.75, 1, 0], bandColor: C.yellow, rough: 0.9, metal: 0}),
  // The Lorville-like city (showcase, 22.12): warm concrete, graphite and
  // Hurston khaki masses with sparse warm windows, the dark bronze tower.
  hab7: (ctx) => facadeMaterial('hab7', {color: 0xb4a083, winW: 1.8, floorH: 3.4, mull: 0.2, sill: 0.3, head: 0.82, lit: 0.5, seam: 0.14, seamU: 6, seamV: 3.4, outer: ctx.towerOuter, glass: 0x2a2824, litColor: 0xffc98a, roof: 0x3d3b38, band: [0, 6, 1, 0], bandColor: 0x4a4540, ao: 0.3, aoH: 6}),
  lv_block: () => facadeMaterial('lv_block', {color: 0x9c8f7a, winW: 2.2, floorH: 4.4, mull: 0.34, sill: 0.45, head: 0.72, lit: 0.42, seam: 0.16, seamU: 8, seamV: 4.4, glass: 0x26231f, litColor: 0xffbf73, roof: 0x5a5550, band: [0, 3.6, 1, 0], bandColor: 0x5d564c, ao: 0.35, aoH: 6, rough: 0.85}),
  lv_dark: () => facadeMaterial('lv_dark', {color: 0x4a4a4c, winW: 2.4, floorH: 4, mull: 0.18, sill: 0.35, head: 0.76, lit: 0.55, seam: 0.2, seamU: 6, seamV: 4, glass: 0x1d1c1a, litColor: 0xffc27a, roof: 0x2c2d30, band: [12, 13, 1, 0], bandColor: 0xc8782f, ao: 0.3, aoH: 8, metal: 0.25}),
  lv_tan: () => facadeMaterial('lv_tan', {color: 0xb39b76, winW: 6, floorH: 6, mull: 0.05, sill: 0.55, head: 0.7, lit: 0.5, seam: 0.15, seamU: 6, seamV: 6, glass: 0x2a2620, litColor: 0xffc98a, roof: 0x6a6258, ao: 0.3, aoH: 8, rough: 0.8}),
  lv_hab: () => facadeMaterial('lv_hab', {color: 0x7d7468, winW: 1.6, floorH: 3.2, mull: 0.18, sill: 0.3, head: 0.8, lit: 0.6, seam: 0.12, seamU: 9.6, seamV: 3.2, glass: 0x24211d, litColor: 0xffcf8a, roof: 0x3f3c38, ao: 0.3, aoH: 8}),
  lv_tower: () => facadeMaterial('lv_tower', {color: 0x45413c, winW: 2.0, floorH: 4, mull: 0.1, sill: 0.15, head: 0.9, lit: 0.5, seam: 0.1, glass: 0x2a2620, litColor: 0xffd29a, roof: 0x2f2d2a, ao: 0.25, aoH: 12, metal: 0.3, rough: 0.5}),
  lv_shops: () => facadeMaterial('lv_shops', {color: 0x8d8170, winW: 5, floorH: 4.6, mull: 0.06, sill: 0.08, head: 0.8, lit: 0.8, minH: 0.2, seam: 0.1, glass: 0x2a2620, litColor: 0xffe2b8, band: [4.6, 5.6, 1, 0], bandColor: 0xd27a30, roof: 0x4f4a44, ao: 0.35, aoH: 5}),
  hq: () => facadeMaterial('hq', {color: 0x3f3b36, winW: 1.4, floorH: 4.2, mull: 0.24, sill: 0.2, head: 0.86, lit: 0.55, seam: 0.2, seamU: 8.4, seamV: 8.4, glass: 0x231f1a, litColor: 0xffd7a0, litInt: 2.6, roof: 0x2a2724, metal: 0.35, rough: 0.5}),
  hq_base: () => facadeMaterial('hq_base', {color: 0x6e665a, winW: 6, floorH: 8, mull: 0.1, sill: 0.12, head: 0.88, lit: 0.75, minH: 0.5, seam: 0.15, seamU: 6, seamV: 8, glass: 0x3a3026, litColor: 0xffdcae, litInt: 2.2, litMin: 0.5, roof: 0x3a3632}),
  hqfin: () => facadeMaterial('hqfin', {color: 0x8a7458, windows: false, seam: 0.15, seamU: 3, seamV: 8.4, roof: 0x6a5842, rough: 0.35, metal: 0.65}),
  teasa: () => facadeMaterial('teasa', {color: 0x4d4b48, windows: false, seam: 0.22, seamU: 6, seamV: 3, roof: 0x3a3a3c, band: [10.6, 11.6, 1, 0], bandColor: 0xe0902f, metal: 0.2}),
  teasa_col: () => facadeMaterial('teasa_col', {color: 0x2f3134, windows: false, seam: 0.2, seamU: 1, seamV: 3, roof: 0x2f3134, band: [4, 4.3, 1, 0], bandColor: 0xe0902f, metal: 0.35}),
  stall: () => std('stall', 0x6b5a46, 0.6, 0.2),
  ctrl: () => facadeMaterial('ctrl', {color: 0x3b3d40, winW: 2, floorH: 10, mull: 0.05, sill: 0.1, head: 0.92, lit: 0.95, minH: 0, glass: 0x1d2a33, litColor: 0xdff1ff, litMin: 0.6, roof: 0x2a2c2f}),
  metro: () => facadeMaterial('metro', {color: 0x3d3f42, windows: false, seam: 0.2, seamU: 6, seamV: 1.4, roof: 0x4a4c50, metal: 0.4}),
  roofunit: () => facadeMaterial('roofunit', {color: 0x6d6a64, windows: false, seam: 0.3, seamU: 1, seamV: 1, roof: 0x55524d}),
  cooling: () => facadeMaterial('cooling', {color: 0xc9c1b3, windows: false, seam: 0.1, seamU: 6, seamV: 3, band: [44, 47, 1, 0], bandColor: 0xb06a3a, roof: 0x8a8378, rough: 0.9}),
  stack: () => facadeMaterial('stack', {color: 0xbab3a8, windows: false, seam: 0.12, seamU: 3, seamV: 6, band: [62, 68, 1, 0], bandColor: 0xc2552c, rough: 0.8}),
  lv_tank: () => facadeMaterial('lv_tank', {color: 0xd2cbbf, windows: false, seam: 0.15, seamU: 4, seamV: 6, band: [12, 14, 1, 0], bandColor: C.orange, rough: 0.45, metal: 0.3}),
  pipe: () => facadeMaterial('pipe', {color: 0x6a655e, windows: false, seam: 0.2, seamU: 8, seamV: 4, metal: 0.5, rough: 0.4}),
};
// A cooling tower: a hyperboloid of light concrete, open at the top (unit size).
const unitCooling = new THREE.LatheGeometry(Array.from({length: 13}, (_, i) => {
  const t = i / 12;
  const r = 0.5 * (0.62 + 0.38 * Math.pow((t - 0.74) / 0.74, 2)) * (t > 0.74 ? 1 + (t - 0.74) * 0.25 : 1);
  return new THREE.Vector2(Math.min(0.5, r), t - 0.5);
}), 28);

function styleOf(s) {
  if (s.kind === 'glass') return 'glassSolid';
  if (s.kind === 'dome') return 'dome';
  if (s.style && STYLE[s.style] !== undefined) return s.style;
  if (STYLE[s.kind] !== undefined) return s.kind;
  if (s.kind === 'hull') return 'belt';
  if (s.kind === 'deck') return 'pier';
  return 'default';
}

// ---------- canvas text and signs ----------

export const FONT = '"DejaVu Sans", "Noto Sans", "Segoe UI", Roboto, Arial, sans-serif';

export function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Pictograms of the kit, the same at every place (ТЗ 03). */
export function icon(g, kind, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = color; g.fillStyle = color;
  g.lineWidth = s * 0.09; g.lineJoin = 'round'; g.lineCap = 'round';
  const r = s / 2;
  if (kind === 'cargo') { // a crate
    g.strokeRect(-r * 0.8, -r * 0.65, r * 1.6, r * 1.3);
    g.beginPath(); g.moveTo(-r * 0.8, -r * 0.65); g.lineTo(r * 0.8, r * 0.65); g.moveTo(r * 0.8, -r * 0.65); g.lineTo(-r * 0.8, r * 0.65); g.stroke();
  } else if (kind === 'repair') { // a wrench
    g.rotate(-Math.PI / 4);
    g.fillRect(-r * 0.12, -r * 0.2, r * 0.24, r * 1.05);
    g.beginPath(); g.arc(0, -r * 0.45, r * 0.38, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.fillRect(-r * 0.13, -r * 0.95, r * 0.26, r * 0.5);
    g.globalCompositeOperation = 'source-over';
  } else if (kind === 'refinery') { // a drop in a gear
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, rr = i % 2 ? r * 0.72 : r * 0.9;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(0, -r * 0.42); g.quadraticCurveTo(r * 0.34, 0, r * 0.26, r * 0.16); g.arc(0, r * 0.16, r * 0.26, 0, Math.PI); g.quadraticCurveTo(-r * 0.34, 0, 0, -r * 0.42); g.fill();
  } else if (kind === 'contracts') { // a list
    g.strokeRect(-r * 0.65, -r * 0.85, r * 1.3, r * 1.7);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-r * 0.4, -r * 0.45 + i * r * 0.32); g.lineTo(r * 0.4, -r * 0.45 + i * r * 0.32); g.stroke(); }
  } else if (kind === 'shop') { // a bag
    g.strokeRect(-r * 0.7, -r * 0.35, r * 1.4, r * 1.15);
    g.beginPath(); g.arc(0, -r * 0.35, r * 0.35, Math.PI, 0); g.stroke();
  } else if (kind === 'bench') { // a vice
    g.fillRect(-r * 0.8, r * 0.35, r * 1.6, r * 0.2);
    g.fillRect(-r * 0.6, -r * 0.4, r * 0.3, r * 0.8); g.fillRect(r * 0.3, -r * 0.4, r * 0.3, r * 0.8);
    g.beginPath(); g.moveTo(-r * 0.3, -r * 0.1); g.lineTo(r * 0.3, -r * 0.1); g.stroke();
  } else if (kind === 'rent') { // a key
    g.beginPath(); g.arc(-r * 0.35, 0, r * 0.3, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.05, 0); g.lineTo(r * 0.8, 0); g.moveTo(r * 0.55, 0); g.lineTo(r * 0.55, r * 0.3); g.moveTo(r * 0.75, 0); g.lineTo(r * 0.75, r * 0.25); g.stroke();
  } else { // a dot
    g.beginPath(); g.arc(0, 0, r * 0.4, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

const KIND_RU = {contracts: 'Контракты', cargo: 'Груз', shop: 'Магазин', refinery: 'Переработка', bench: 'Верстак', repair: 'Ремонт', rent: 'Аренда', dispatch: 'Диспетчер'};
const KIND_LINES = {
  contracts: ['Доставка · добыча', 'Ремонт · сборка'],
  cargo: ['Груз — на жёлтый', 'квадрат платформы'],
  shop: ['Еда · инструмент', 'Модули · снаряжение'],
  refinery: ['Лёд → вода', 'Руда → металл'],
  bench: ['Сборка изделий', 'из металла и блоков'],
  repair: ['Диагностика', 'Замена блоков'],
  rent: ['Каюта и место', 'у площадки'],
};

/** A console screen, 0.6 × 0.375 m at 1067 px per metre: 36–44 px letters
 * read at 21–26 px on a 1080-line frame from 1.5 m (60° field of view,
 * 935 px focal length). */
function screenTexture(t) {
  return canvasTexture(640, 400, (g, w, h) => {
    g.fillStyle = '#0c1820'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#12303d'; g.fillRect(0, 0, w, 96);
    g.fillStyle = t.kind === 'cargo' ? '#f2c230' : '#e8752a'; g.fillRect(0, 96, w, 6);
    icon(g, t.kind, 54, 48, 64, '#dff3ff');
    g.fillStyle = '#eaf6ff';
    g.font = `600 44px ${FONT}`; g.textBaseline = 'middle';
    let name = KIND_RU[t.kind] ?? t.name;
    g.fillText(name, 104, 50);
    g.font = `38px ${FONT}`; g.fillStyle = '#b9d6e4';
    const lines = KIND_LINES[t.kind] ?? [t.name];
    lines.forEach((l, i) => g.fillText(l, 26, 158 + i * 60));
    g.fillStyle = '#5fd3a0'; g.font = `600 36px ${FONT}`;
    g.fillText('● готов', 26, 344);
    g.fillStyle = '#7f9bab'; g.textAlign = 'right'; g.font = `34px ${FONT}`;
    const sub = t.name.includes('·') ? t.name.split('·').pop().trim() : '';
    g.fillText(sub, w - 26, 344);
  });
}

/** A painted pad: border, corner marks, the big stencilled number, the name. */
function padTexture(p) {
  const W = 512, H = Math.round(512 * p.size[1] / p.size[0]);
  return canvasTexture(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    const s = W / p.size[0];
    g.strokeStyle = 'rgba(244,246,248,0.92)'; g.lineWidth = 0.45 * s;
    g.strokeRect(0.6 * s, 0.6 * s, W - 1.2 * s, H - 1.2 * s);
    // Hazard corners.
    g.fillStyle = '#f2c230';
    for (const [cx, cy, dx, dy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
      g.fillRect(cx + (dx < 0 ? -3.5 * s : 0), cy + (dy < 0 ? -0.6 * s : 0), 3.5 * s, 0.6 * s);
      g.fillRect(cx + (dx < 0 ? -0.6 * s : 0), cy + (dy < 0 ? -3.5 * s : 0), 0.6 * s, 3.5 * s);
    }
    // Ship outline guide: nose to −z (top of the texture).
    g.strokeStyle = 'rgba(244,246,248,0.55)'; g.lineWidth = 0.25 * s; g.setLineDash([1.2 * s, 0.9 * s]);
    g.strokeRect(W / 2 - 5 * s, H / 2 - 9 * s, 10 * s, 18 * s);
    g.setLineDash([]);
    // Arrow at the nose.
    g.fillStyle = 'rgba(244,246,248,0.85)';
    g.beginPath(); g.moveTo(W / 2, H / 2 - 12.5 * s); g.lineTo(W / 2 - 1.6 * s, H / 2 - 10.2 * s); g.lineTo(W / 2 + 1.6 * s, H / 2 - 10.2 * s); g.closePath(); g.fill();
    // The number, stencilled across the tail half.
    g.fillStyle = '#f4f6f8';
    const num = p.number ?? '';
    g.font = `800 ${Math.round((num.length > 1 ? 6.4 : 8.5) * s)}px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(num, W / 2, H / 2 + 3 * s);
    g.font = `700 ${Math.round(1.3 * s)}px ${FONT}`;
    g.fillText(p.name.toUpperCase(), W / 2, H - 2.6 * s);
  });
}

function signTexture(text, big, w, h) {
  const W = 1024, H = Math.max(64, Math.round(1024 * h / w));
  return canvasTexture(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = big ? 'rgba(244,246,248,0.95)' : '#f4f6f8';
    let size = H * 0.72;
    g.font = `700 ${size}px ${FONT}`;
    while (g.measureText(text).width > W * 0.96 && size > 10) { size *= 0.94; g.font = `700 ${size}px ${FONT}`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, W / 2, H * 0.54);
  });
}

function numberTexture(text, color = '#f4f6f8', bg = null) {
  return canvasTexture(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 256, 256); }
    g.fillStyle = color; g.font = `800 ${text.length > 1 ? 150 : 210}px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 140);
  });
}

function hazardTexture() {
  return cached('tex:hazard', () => canvasTexture(256, 32, (g) => {
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, 256, 32);
    g.fillStyle = '#1d2024';
    for (let x = -32; x < 288; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, 32); g.closePath(); g.fill(); }
  }));
}

function dropSquareTexture() {
  return cached('tex:drop', () => canvasTexture(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = '#f2c230'; g.lineWidth = 14;
    g.strokeRect(10, 10, 236, 236);
    g.fillStyle = 'rgba(242,194,48,0.18)'; g.fillRect(17, 17, 222, 222);
    icon(g, 'cargo', 128, 128, 120, '#f2c230');
  }));
}

// ---------- geometry helpers ----------

export const unitBox = new THREE.BoxGeometry(1, 1, 1);
export const unitCylY = new THREE.CylinderGeometry(0.5, 0.5, 1, 32, 1);
const unitCylX = unitCylY.clone().rotateZ(Math.PI / 2);
const unitSphere = new THREE.SphereGeometry(0.5, 32, 16);
const unitCone = new THREE.ConeGeometry(0.5, 1, 12, 1);
// A half cylinder along z, flat side down at y = 0, 1 wide, 1 high, 1 long.
const unitVaultZ = new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(0.5, 1, 1);

/** Collects boxes (or other unit shapes) per material and builds one InstancedMesh each. */
export class Batch {
  constructor() { this.sets = new Map(); }
  add(key, geom, mat, center, size, color = null) {
    let s = this.sets.get(key);
    if (!s) this.sets.set(key, s = {geom, mat, items: []});
    s.items.push({center, size, color});
  }
  box(key, mat, min, max, color = null) {
    this.add(key, unitBox, mat, [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], [max[0] - min[0], max[1] - min[1], max[2] - min[2]], color);
  }
  build(group, name) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [key, s] of this.sets) {
      const mesh = new THREE.InstancedMesh(s.geom, s.mat, s.items.length);
      mesh.name = `${name}:${key}`;
      s.items.forEach((it, i) => {
        p.set(...it.center); sc.set(...it.size);
        mesh.setMatrixAt(i, m4.compose(p, q, sc));
        if (it.color != null) mesh.setColorAt(i, it.color instanceof THREE.Color ? it.color : new THREE.Color(it.color));
      });
      if (mesh.instanceColor) {
        // Instances without a tint stay white.
        s.items.forEach((it, i) => { if (it.color == null) mesh.setColorAt(i, new THREE.Color(1, 1, 1)); });
        mesh.instanceColor.needsUpdate = true;
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.frustumCulled = true;
      group.add(mesh);
    }
  }
}

export function hash1(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/** A flat textured plate (a decal) at height y over a rectangle, facing up. */
export function floorDecal(tex, cx, y, cz, w, d, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false, ...opts});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(cx, y, cz);
  m.renderOrder = 2;
  return m;
}

/** A wall decal facing `facing` (a horizontal unit vector). */
export function wallDecal(tex, pos, facing, w, h, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false, ...opts});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(pos[0] + facing[0] * 0.03, pos[1], pos[2] + facing[2] * 0.03);
  m.rotation.y = Math.atan2(facing[0], facing[2]);
  m.renderOrder = 2;
  return m;
}

const DOCK_FLOORS = new Set(['station_d1_floor', 'station_gangway', 'station_d1_gallery']);

// ---------- the builder ----------

export function buildPlace(placeId, data) {
  const place = data;
  const group = new THREE.Group();
  group.name = `place:${placeId}`;
  const colliders = [];
  const anchors = {terminals: [], pads: [], waysigns: []};
  const animated = [];
  const kiosks = [];
  const batch = new Batch();
  const detail = new THREE.Group(); // small things hidden from far away
  detail.name = 'detail';
  group.add(detail);
  const detailBatch = new Batch();
  const ctx = {id: placeId, outer: null, far: false};

  // Outer bounds of carved blocks: windows only on their outside faces.
  const outerOf = {station: {min: [-300, -14, -260], max: [300, 24, -60]}, belt_station: {min: [-475, -110, -150], max: [475, 30, 150]}, settlement: {min: [-90, 0, 402], max: [90, 18, 442]}, outpost: {min: [-9, 0, -24], max: [9, 5, -8]}};
  ctx.outer = outerOf[placeId] ?? null;
  ctx.towerOuter = (place.decor ?? []).find((d) => d.kind === 'apartment')?.tower ?? null;
  const lvAnchors = {};

  // --- solids ---
  for (const s of place.solids ?? []) {
    colliders.push({type: 'box', min: s.min.slice(), max: s.max.slice(), id: s.id});
    const st = styleOf(s);
    if (st === 'dome' || st === 'ring' || s.hidden) continue;
    if (placeId === 'city' && (s.kind === 'crane' || s.style === 'containers')) continue;
    const make = STYLE[st];
    const mat = make(ctx);
    let tint = null;
    const r = hash1(Number(String(s.id).replace(/\D/g, '')) || s.min[0] * 0.37 + s.min[2] * 0.11);
    if (['tower', 'office', 'res', 'glass', 'podium', 'civil', 'cargo', 'block', 'dark', 'hullg', 'habt', 'lv_block', 'lv_dark', 'lv_tan', 'lv_hab', 'lv_tower'].includes(st)) {
      const v = 0.86 + r * 0.2;
      tint = new THREE.Color(v, v * (0.99 + r * 0.02), v * (1.0 + (r - 0.5) * 0.04));
    } else if (st === 'containers') {
      const pal = [0xc74b2a, 0x2c6fa8, 0xd8a23a, 0x3c8a5e, 0xe8eaec, 0x7b4fa0, 0xe8752a];
      tint = new THREE.Color(pal[Math.floor(r * pal.length)]);
    } else if (st === 'outpost_crate') {
      const pal = [0x3a3f46, 0xe8752a, 0x2f6f86, 0x3a3f46, 0xd9dde1];
      tint = new THREE.Color(pal[Math.floor(r * pal.length)]);
    }
    if (s.shape === 'cyl_y') batch.add(st + ':cyl', unitCylY, mat, [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2], [s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]], tint);
    else if (s.shape === 'cyl_x') batch.add(st + ':cylx', unitCylX, mat, [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2], [s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]], tint);
    else if (s.shape === 'vault_z') batch.add(st + ':vault', unitVaultZ, mat, [(s.min[0] + s.max[0]) / 2, s.min[1], (s.min[2] + s.max[2]) / 2], [s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]], tint);
    else if (s.shape === 'cooling') batch.add(st + ':cool', unitCooling, mat, [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2], [s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]], tint);
    else if (s.shape === 'sphere') batch.add(st + ':sph', unitSphere, mat, [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2], [s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]], tint);
    else if (s.kind === 'railing') railing(detailBatch, mat, s.min, s.max);
    else batch.box(st, mat, s.min, s.max, tint);
  }

  // --- floors: paving plates over walkable areas ---
  const floorMat = std('floor', 0x7d776c, 0.95, 0);
  const deckMat = facadeMaterial('deckfloor', {color: 0x5c636b, windows: false, seam: 0.2, roof: 0x5f666e, rough: 0.9, metal: 0.05});
  for (const f of place.floors ?? []) {
    colliders.push({type: 'floor', min: f.min.slice(), max: f.max.slice(), y: f.y, id: f.id});
    const w = f.max[0] - f.min[0], d = f.max[1] - f.min[1];
    if (placeId === 'city' && f.id !== 'city_pier_deck') continue; // the stone top is the paving; rooms have their own floors
    if (placeId === 'settlement' && f.id === 'settlement_town') continue;
    if (placeId === 'outpost' && f.id !== 'outpost_apron') continue; // the rooms draw their own floors; the field is the ground
    // Berth Д1 draws its own deck, glass walkway and gallery floor (dock.mjs).
    if (placeId === 'station' && DOCK_FLOORS.has(f.id)) continue;
    const mat = placeId === 'city' ? floorMat : deckMat;
    detailBatch.box('floor:' + (placeId === 'city' ? 'paving' : 'deck'), mat, [f.min[0], f.y - 0.04, f.min[1]], [f.max[0], f.y + 0.012, f.max[1]]);
    void w; void d;
  }

  // --- pads: painted markings, edge lights ---
  for (const p of place.pads ?? []) {
    anchors.pads.push({id: p.id, name: p.name, number: p.number, center: p.center.slice(), size: p.size.slice(), hangar: p.hangar ?? null});
    colliders.push({type: 'floor', min: [p.center[0] - p.size[0] / 2, p.center[2] - p.size[1] / 2], max: [p.center[0] + p.size[0] / 2, p.center[2] + p.size[1] / 2], y: p.center[1], id: p.id});
    batch.box('padplate', std('padplate', 0x4f565e, 0.85, 0.1), [p.center[0] - p.size[0] / 2 - 1, p.center[1] - 0.06, p.center[2] - p.size[1] / 2 - 1], [p.center[0] + p.size[0] / 2 + 1, p.center[1] + 0.02, p.center[2] + p.size[1] / 2 + 1]);
    group.add(floorDecal(padTexture(p), p.center[0], p.center[1] + 0.03, p.center[2], p.size[0], p.size[1]));
    // Edge lights every 4 m round an open pad (a berth with a dispatcher has its own, dock.mjs).
    if (p.open && !p.dock) {
      const hx = p.size[0] / 2 + 0.6, hz = p.size[1] / 2 + 0.6;
      const per = [];
      for (let x = -hx; x <= hx + 0.01; x += (2 * hx) / 6) per.push([x, -hz], [x, hz]);
      for (let z = -hz + 4; z < hz - 0.01; z += 4) per.push([-hx, z], [hx, z]);
      for (const [x, z] of per) batch.box('padlight', glow('padlight', 0x9fe2ff, 2.2), [p.center[0] + x - 0.25, p.center[1], p.center[2] + z - 0.25], [p.center[0] + x + 0.25, p.center[1] + 0.12, p.center[2] + z + 0.25]);
      // Two light masts at the tail corners and a number panel: the pad reads from the ground far away.
      const y0 = p.center[1];
      for (const sx of [-1, 1]) {
        const mx = p.center[0] + sx * (hx + 2.2), mz = p.center[2] + hz + 1.5;
        batch.box('padmast', std('padmast', 0x4a5058, 0.45, 0.5), [mx - 0.2, y0, mz - 0.2], [mx + 0.2, y0 + 12, mz + 0.2]);
        batch.box('padmastlight', glow('padmastlight', 0xffb46a, 3), [mx - 0.35, y0 + 12, mz - 0.35], [mx + 0.35, y0 + 12.6, mz + 0.35]);
        batch.box('padmastband', glow('padlight', 0x9fe2ff, 2.2), [mx - 0.22, y0 + 6, mz - 0.22], [mx + 0.22, y0 + 6.4, mz + 0.22]);
        colliders.push({type: 'box', min: [mx - 0.2, y0, mz - 0.2], max: [mx + 0.2, y0 + 12, mz + 0.2], id: p.id + '_mast'});
        const panel = numberTexture(p.number ?? '', '#f4f6f8', '#e8752a');
        for (const f of [[0, 0, -1], [0, 0, 1]]) group.add(wallDecal(panel, [mx, y0 + 9.2, mz + f[2] * 0.21], f, 2.4, 2.4, {emissive: new THREE.Color(0xffffff), emissiveMap: panel, emissiveIntensity: 0.25}));
      }
    }
  }

  // --- hangars: gate frames, painted numbers, ceiling light strips ---
  for (const h of place.hangars ?? []) {
    const [cx, y0, cz] = h.center;
    const zFront = cz + h.size[1] / 2;
    const gw = h.gate[0], gh = h.gate[1];
    const hz = hazardTexture();
    // Hazard stripe frame round the gate.
    const frameMat = cached('mat:hazard', () => new THREE.MeshStandardMaterial({map: hz, roughness: 0.6}));
    for (const [a, b, c, d] of [[-gw / 2 - 0.6, gh, gw / 2 + 0.6, gh + 0.6], [-gw / 2 - 0.6, 0, -gw / 2, gh], [gw / 2, 0, gw / 2 + 0.6, gh]]) {
      const geo = new THREE.BoxGeometry(c - a, d - b, 0.3);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(c - a, d - b) / 4, uv.getY(i));
      const m = new THREE.Mesh(geo, frameMat);
      m.position.set(cx + (a + c) / 2, y0 + (b + d) / 2, zFront + 0.1);
      if (d - b > c - a) m.rotation.z = 0;
      group.add(m);
    }
    // The hangar number, painted large above the gate (outside) and on the back wall (inside).
    const num = h.label ?? String(h.n);
    group.add(wallDecal(numberTexture(num), [cx + gw / 2 + 6, y0 + 8, zFront], [0, 0, 1], 7, 7));
    group.add(wallDecal(numberTexture(num, '#1d2024'), [cx, y0 + 9, cz - h.size[1] / 2 + 1.5], [0, 0, 1], 9, 9));
    group.add(wallDecal(signTexture(h.name.toUpperCase(), false, 10, 1.4), [cx - gw / 2 - 6, y0 + 9, zFront], [0, 0, 1], 9, 1.3));
    // Light strips under the roof.
    for (let i = -2; i <= 2; i++) {
      batch.box('strip', glow('strip', C.lampCold, 1.6), [cx + i * 9 - 0.35, y0 + h.size[2] - 0.35, cz - h.size[1] / 2 + 4], [cx + i * 9 + 0.35, y0 + h.size[2] - 0.15, cz + h.size[1] / 2 - 4]);
    }
    // A floor stripe at the gate line.
    detail.add(floorDecal(hz, cx, y0 + 0.025, zFront - 2.2, gw, 0.6));
  }

  // --- rooms: ceiling lights ---
  for (const r of place.rooms ?? []) {
    if (['hangar', 'hangar_rec', 'apartment', 'home_corridor', 'home_lobby', 'hall'].includes(r.kind)) continue;
    const y = r.max[1] - 0.12;
    const w = r.max[0] - r.min[0], d = r.max[2] - r.min[2];
    if (w > d) {
      for (let z = r.min[2] + 3; z < r.max[2] - 1; z += 5) batch.box('roomlight', glow('roomlight', 0xfff4e0, 1.5), [r.min[0] + 1.5, y, z - 0.25], [r.max[0] - 1.5, y + 0.1, z + 0.25]);
    } else {
      for (let x = r.min[0] + Math.min(3, w / 2); x < r.max[0] - 0.5; x += 5) batch.box('roomlight', glow('roomlight', 0xfff4e0, 1.5), [x - 0.25, y, r.min[2] + 1], [x + 0.25, y + 0.1, r.max[2] - 1]);
    }
  }

  // --- terminals: consoles with screens, cargo lift platforms ---
  for (const t of place.terminals ?? []) {
    const f = t.facing;
    const yaw = Math.atan2(f[0], f[2]);
    if (t.kind === 'cargo') {
      const [pw, pd] = t.platform ?? [8, 6];
      const y = t.pos[1];
      const x0 = t.pos[0] - pw / 2, x1 = t.pos[0] + pw / 2, z0 = t.pos[2] - pd / 2, z1 = t.pos[2] + pd / 2;
      batch.box('liftplate', std('liftplate', 0x6c737b, 0.55, 0.35), [x0, y - 0.3, z0], [x1, y + 0.01, z1]);
      // Hazard border round the plate.
      // (The four strips are one mesh: one draw.)
      const hz = hazardTexture();
      const strips = [];
      let border = null;
      for (const [cx, cz, w, d] of [[t.pos[0], z0 + 0.2, pw, 0.4], [t.pos[0], z1 - 0.2, pw, 0.4], [x0 + 0.2, t.pos[2], 0.4, pd - 0.8], [x1 - 0.2, t.pos[2], 0.4, pd - 0.8]]) {
        const dec = floorDecal(hz, cx, y + 0.02, cz, w, d);
        if (d > w) dec.rotation.z = Math.PI / 2, dec.geometry = new THREE.PlaneGeometry(d, w);
        dec.updateMatrix();
        strips.push(dec.geometry.clone().applyMatrix4(dec.matrix));
        border = dec;
      }
      border.geometry = mergeGeometries(strips);
      border.position.set(0, 0, 0); border.rotation.set(0, 0, 0); border.scale.set(1, 1, 1);
      detail.add(border);
      detail.add(floorDecal(dropSquareTexture(), t.pos[0], y + 0.03, t.pos[2], 3.2, 3.2));
      // Railings on the side away from where people stand, posts at the corners.
      const back = [-f[0], -f[2]];
      const railMat = STYLE.railing();
      const rails = [];
      if (Math.abs(back[0]) > 0.5) rails.push([back[0] > 0 ? x1 - 0.08 : x0, z0, back[0] > 0 ? x1 : x0 + 0.08, z1]);
      else rails.push([x0, back[1] > 0 ? z1 - 0.08 : z0, x1, back[1] > 0 ? z1 : z0 + 0.08]);
      for (const [a, b, c, d] of rails) {
        detailBatch.box('rail', railMat, [a, y + 1.0, b], [c, y + 1.1, d]);
        detailBatch.box('rail', railMat, [a, y + 0.5, b], [c, y + 0.55, d]);
        colliders.push({type: 'box', min: [a, y, b], max: [c, y + 1.1, d], id: t.id + '_rail'});
      }
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) detailBatch.box('post', railMat, [x - 0.06, y, z - 0.06], [x + 0.06, y + 1.1, z + 0.06]);
      colliders.push({type: 'floor', min: [x0, z0], max: [x1, z1], y, id: t.id});
      // The control post with its screen, at the front-right corner, outside the plate.
      const side = [f[2], -f[0]];
      const extF = (Math.abs(f[0]) > 0.5 ? pw : pd) / 2, extS = (Math.abs(f[0]) > 0.5 ? pd : pw) / 2;
      const cpos = [t.pos[0] + f[0] * (extF + 0.7) + side[0] * (extS - 0.4), y, t.pos[2] + f[2] * (extF + 0.7) + side[1] * (extS - 0.4)];
      const screen = consoleAt(detail, detailBatch, t, [cpos[0], y + 1.25, cpos[2]], yaw, false);
      colliders.push({type: 'box', min: [cpos[0] - 0.35, y, cpos[2] - 0.35], max: [cpos[0] + 0.35, y + 1.2, cpos[2] + 0.35], id: t.id + '_post'});
      const kiosk = kioskAt(detail, colliders, t, {pos: [cpos[0], y + 1.25, cpos[2]], floor: y, f, onWall: false});
      kiosks.push(kiosk);
      anchors.terminals.push({id: t.id, kind: t.kind, name: t.name, pos: t.pos.slice(), facing: f.slice(), platform: [pw, pd], screen, kiosk});
      continue;
    }
    // Wall-mounted if a solid stands right behind the screen.
    const behind = [t.pos[0] - f[0] * 0.45, t.pos[1], t.pos[2] - f[2] * 0.45];
    const onWall = (place.solids ?? []).some((s) => behind.every((v, i) => v >= s.min[i] - 0.01 && v <= s.max[i] + 0.01));
    const screen = consoleAt(detail, detailBatch, t, t.pos, yaw, onWall);
    if (!onWall) {
      const p = [t.pos[0] - f[0] * 0.25, t.pos[2] - f[2] * 0.25];
      colliders.push({type: 'box', min: [p[0] - 0.4, t.pos[1] - 1.3, p[1] - 0.4], max: [p[0] + 0.4, t.pos[1] - 0.1, p[1] + 0.4], id: t.id + '_console'});
    }
    // The kiosk round the screen: housing, lamp hood, a lit name sign on top
    // (on a big board kiosk the sign stands on the board's roof).
    const wallSolid = onWall ? (place.solids ?? []).find((so) => behind.every((v, i) => v >= so.min[i] - 0.01 && v <= so.max[i] + 0.01)) : null;
    const floorY = Math.floor(t.pos[1] - 1.0 + 1e-6);
    const kiosk = kioskAt(detail, colliders, t, {pos: t.pos, floor: floorY, f, onWall, boardTop: wallSolid?.kind === 'kiosk' ? wallSolid.max[1] : null});
    kiosks.push(kiosk);
    anchors.terminals.push({id: t.id, kind: t.kind, name: t.name, pos: t.pos.slice(), facing: f.slice(), screen, kiosk});
  }

  // --- place-specific: the city's quays, lamps, trees; station lights; dome ---
  if (placeId === 'city') {
    buildCityExtras(place, group, batch, detailBatch, colliders, detail);
    const nav = buildLorville(place, group, batch, detailBatch, colliders, detail, animated, lvAnchors);
    if (nav.length) group.add(navLights(nav, {size: 1.4}));
    anchors.home = lvAnchors.home ?? null;
  }
  if (placeId === 'station') {
    buildStationExtras(place, group, batch, animated);
    const dk = (place.decor ?? []).find((d) => d.kind === 'dock');
    if (dk) buildDock(place, dk, {group, detail, batch, detailBatch, colliders, animated, uTime: placeUniforms.uTime});
  }
  if (placeId === 'belt_station') buildBeltExtras(place, group, batch, animated);
  if (placeId === 'settlement') buildSettlementExtras(place, group, batch, detailBatch, animated);
  if (placeId === 'outpost') anchors.outpost = buildOutpostExtras(place, {group, detail, batch, detailBatch, colliders, animated});
  for (const d of place.decor ?? []) {
    if (d.kind === 'navlights' && d.list.length) group.add(navLights(d.list));
    if (d.kind === 'sign') {
      const tex = signTexture(d.text, d.big, d.w, d.h);
      const m = wallDecal(tex, d.pos, d.facing, d.w, d.h, d.big ? {emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.9, emissiveMap: tex} : {});
      (d.big ? group : detail).add(m);
    }
    if (d.kind === 'waysign') {
      // A wall sign at a fork: arrow, place and distance, 0.16 m letters.
      const rows = d.lines.length, W = 1024, H = 128 * rows;
      const tex = canvasTexture(W, H, (g) => {
        g.fillStyle = '#1d2024'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#e8752a'; g.fillRect(0, 0, 10, H);
        g.textBaseline = 'middle';
        d.lines.forEach(([arrow, text], i) => {
          g.fillStyle = '#f2c230'; g.font = `700 84px ${FONT}`; g.fillText(arrow, 36, 64 + i * 128);
          g.fillStyle = '#f4f6f8'; g.font = `600 70px ${FONT}`; g.fillText(text, 150, 66 + i * 128);
        });
      });
      const w = 2.4, h = 0.3 * rows;
      const sign = wallDecal(tex, d.pos, d.facing, w, h, {emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0.35, side: THREE.DoubleSide});
      detail.add(sign);
      anchors.waysigns.push(waysignTarget(detail, d, w, h));
      if (d.hang || d.stand) {
        // A free sign: a graphite board with the face on it, on rods from the ceiling or on two posts.
        const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.06), std('graphite', C.graphite, 0.45, 0.4));
        back.position.set(d.pos[0] - d.facing[0] * 0.04, d.pos[1], d.pos[2] - d.facing[2] * 0.04);
        back.rotation.y = Math.atan2(d.facing[0], d.facing[2]);
        detail.add(back);
        const side = [d.facing[2], -d.facing[0]];
        for (const k of [-1, 1]) {
          const px = d.pos[0] + side[0] * k * (w / 2 - 0.2), pz = d.pos[2] + side[1] * k * (w / 2 - 0.2);
          if (d.hang) detailBatch.box('rod', std('graphite', C.graphite, 0.45, 0.4), [px - 0.02, d.pos[1] + h / 2, pz - 0.02], [px + 0.02, d.pos[1] + h / 2 + 1.2, pz + 0.02]);
          else {
            const fy = placeId === 'city' ? CITY_Y : 0;
            detailBatch.box('rod', std('graphite', C.graphite, 0.45, 0.4), [px - 0.05, fy, pz - 0.05], [px + 0.05, d.pos[1] - h / 2, pz + 0.05]);
            colliders.push({type: 'box', min: [px - 0.05, fy, pz - 0.05], max: [px + 0.05, d.pos[1] + h / 2, pz + 0.05], id: 'signpost'});
          }
        }
      }
    }
    if (d.kind === 'seats') {
      // Rows of seats: warm metal frames, graphite cushions.
      const [x0, z0, x1, z1] = d.rect;
      const alongX = Math.abs(d.facing[2]) > 0.5;
      const rows = alongX ? Math.floor((z1 - z0) / 2.4) : Math.floor((x1 - x0) / 2.4);
      for (let r = 0; r < rows; r++) {
        const a = (alongX ? z0 : x0) + 1.2 + r * 2.4;
        const lo = [alongX ? x0 : a - 0.3, d.y, alongX ? a - 0.3 : z0];
        const hi = [alongX ? x1 : a + 0.3, d.y + 0.45, alongX ? a + 0.3 : z1];
        detailBatch.box('seat', std('seat', 0x2c3138, 0.7, 0.1), lo, hi);
        detailBatch.box('seatframe', std('warm', C.warm, 0.35, 0.8), [lo[0] + (alongX ? 0 : 0.25), d.y + 0.45, lo[2] + (alongX ? 0.25 : 0)], [hi[0], d.y + 0.9, hi[2]]);
        colliders.push({type: 'box', min: lo, max: [hi[0], d.y + 0.9, hi[2]], id: 'seats'});
      }
    }
    if (d.kind === 'lamps') {
      const [[ax, az], [bx, bz]] = d.line;
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= L + 0.01; s += d.step) {
        const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L;
        if ((d.skip ?? []).some(([a, b]) => x >= a && x <= b)) continue;
        const y0 = d.y ?? (placeId === 'city' ? cityGround(x, z) : 0);
        if (d.style === 'lv') lvLamp(detailBatch, x, y0, z, d.h, z < -30 ? 1 : -1);
        else lampPost(detailBatch, x, y0, z, d.h);
      }
    }
  }

  batch.build(group, placeId);
  detailBatch.build(detail, placeId + ':detail');
  // Static small things (kiosks, consoles, furniture, frames) merged per
  // material: one draw each instead of one per box.
  mergeStatic(detail, placeId);

  // A few real lights near the walk, everything else glows by itself.
  addLocalLights(placeId, place, group);
  // One soft light that follows the kiosk nearest the eyes (a fixed count of
  // lights, so no shader is rebuilt while walking).
  const kioskLight = new THREE.PointLight(0xe6f4ff, 0, 7, 2);
  kioskLight.name = 'kiosk-light';
  group.add(kioskLight);

  let t = 0;
  const update = (dt, cameraLocal) => {
    t += dt;
    placeUniforms.uTime.value = t;
    for (const a of animated) a(t);
    if (cameraLocal) {
      let best = null, bd = 30;
      for (const k of kiosks) { const d = Math.hypot(k.light[0] - cameraLocal[0], k.light[1] - cameraLocal[1], k.light[2] - cameraLocal[2]); if (d < bd) { bd = d; best = k; } }
      if (best) { kioskLight.position.set(...best.light); kioskLight.intensity = 7; } else kioskLight.intensity = 0;
    }
    if (cameraLocal) {
      const d = Math.hypot(cameraLocal[0], cameraLocal[1], cameraLocal[2]);
      detail.visible = d < (placeId === 'city' ? 2500 : 3000);
      // The city seen from the main station (405 km) or farther is a few
      // pixels: its pieces are not drawn at all (berth Д1's draw budget, 22.12).
      if (placeId === 'city') {
        const far = d > 350_000;
        if (far !== ctx.far) {
          ctx.far = far;
          for (const c of group.children) {
            if (far) { c.userData.nearVisible = c.visible; c.visible = false; } else c.visible = c.userData.nearVisible ?? true;
          }
        }
      }
      const hu = anchors.home?.upper;
      if (hu) {
        const [ux, uy, uz] = anchors.home.upperAt;
        hu.visible = Math.abs(cameraLocal[1] - uy) < 12 && Math.hypot(cameraLocal[0] - ux, cameraLocal[2] - uz) < 90;
      }
    }
  };
  const dispose = () => {
    group.traverse((o) => {
      if (o.geometry && ![unitBox, unitCylY, unitCylX, unitSphere, unitVaultZ, unitCone].includes(o.geometry)) o.geometry.dispose();
      if (o.material?.map && !matCache.has('mat:hazard')) o.material.map.dispose?.();
    });
  };
  return {group, colliders, anchors, update, dispose};
}

export const buildCity = (layout) => buildPlace('city', layout);
export const buildStation = (layout) => buildPlace('station', layout);
export const buildBeltStation = (layout) => buildPlace('belt_station', layout);
export const buildSettlement = (layout) => buildPlace('settlement', layout);

// ---------- the waysigns lead to the map's target (Alex, 2026-12-22) ----------

/** The arrow a reader facing a sign sees toward `v` (place x, z from the sign). */
export function signArrow(facing, v) {
  const fwd = [-facing[0], -facing[2]], right = [-fwd[1], fwd[0]];
  const a = Math.atan2(v[0] * right[0] + v[1] * right[1], v[0] * fwd[0] + v[1] * fwd[1]);
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

/**
 * A row for the target picked on the wristband's map: a cyan plate on the
 * sign (above it, or below a hanging one) with the arrow from this sign, the
 * target's name and its distance. Hidden while there is no target.
 */
function waysignTarget(group, d, w, h) {
  const W = 1024, H = 128;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const ph = 0.3;
  const y = d.hang ? d.pos[1] - h / 2 - ph / 2 - 0.04 : d.pos[1] + h / 2 + ph / 2 + 0.04;
  const mesh = wallDecal(tex, [d.pos[0], y, d.pos[2]], d.facing, w, ph, {emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0.45, roughness: 0.9, side: THREE.DoubleSide, transparent: false});
  mesh.visible = false;
  mesh.name = 'waysign-target';
  group.add(mesh);
  let shown = '';
  return {
    pos: d.pos.slice(), facing: d.facing.slice(), mesh, canvas: cv,
    get text() { return mesh.visible ? shown : ''; },
    /** Point at a target {name, pos} in the place frame, or hide (null). */
    set(target) {
      if (!target) { mesh.visible = false; shown = ''; return; }
      const v = [target.pos[0] - d.pos[0], target.pos[2] - d.pos[2]];
      const dist = Math.hypot(v[0], v[1]);
      const arrow = dist < 3 ? '●' : signArrow(d.facing, v);
      const text = `${target.name} · ${Math.round(dist)} м`;
      if (`${arrow}${text}` === shown) { mesh.visible = true; return; }
      shown = `${arrow}${text}`;
      g.fillStyle = '#04161d'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#4fd6ff'; g.fillRect(0, 0, 10, H);
      g.textBaseline = 'middle';
      g.fillStyle = '#4fd6ff'; g.font = `700 84px ${FONT}`; g.fillText(arrow, 36, 64);
      g.fillStyle = '#eaf9ff'; g.font = `600 66px ${FONT}`;
      let tx = text;
      while (tx.length > 2 && g.measureText(tx).width > W - 170) tx = tx.slice(0, -2) + '…';
      g.fillText(tx, 150, 66);
      tex.needsUpdate = true;
      mesh.visible = true;
    },
  };
}

// ---------- kiosks: terminals you find from across a hall (Alex, 2026-12-22) ----------

/** Kiosk height, m; the name on its sign: letters of SIGN_EM m (18.6 px at 25 m on a 1080-line frame at 75°). */
export const KIOSK_H = 2.2;
export const SIGN_EM = 0.66;
export const SIGN_H = 0.86;
const SIGN_FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const SIGN_NAME = {...KIND_RU, cargo: 'Груз', repair: 'Ремонт', rent: 'Аренда'};

/** The lit header sign of a kiosk kind: a canvas texture and its width in metres. */
function headerSign(kind) {
  return cached('tex:header:' + kind, () => {
    const H = 256, pxm = H / SIGN_H;
    const name = SIGN_NAME[kind] ?? kind;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `700 ${Math.round(SIGN_EM * pxm)}px ${SIGN_FONT}`;
    const tw = probe.measureText(name).width;
    const W = Math.ceil(36 + H * 0.82 + 30 + tw + 46);
    const accent = kind === 'cargo' ? '#f2c230' : '#e8752a';
    const tex = canvasTexture(W, H, (g) => {
      g.fillStyle = '#15191d'; g.fillRect(0, 0, W, H);
      g.fillStyle = accent; g.fillRect(0, H - 14, W, 14);
      const s = H * 0.72;
      g.fillStyle = accent;
      g.beginPath(); g.roundRect(30, (H - 14 - s) / 2, s, s, 22); g.fill();
      icon(g, kind, 30 + s / 2, (H - 14) / 2, s * 0.78, '#15191d');
      g.fillStyle = '#f4f6f8';
      g.font = `700 ${Math.round(SIGN_EM * pxm)}px ${SIGN_FONT}`;
      g.textBaseline = 'middle';
      g.fillText(name, 30 + s + 34, (H - 14) / 2 + 6);
    });
    return {tex, w: W / pxm, name};
  });
}

/**
 * A kiosk round a terminal's screen: a graphite housing 2.2 m tall behind the
 * screen (on a wall it stands against the wall), glowing side strips in the
 * accent colour, a lamp hood over the screen with a lit underside, and the
 * lit name sign with the kind's pictogram on top. `boardTop`: the terminal
 * stands at a big board kiosk already; the sign goes on its roof. Returns
 * {light (the lamp's point, place frame), sign: {center, w, h, facing}}.
 */
function kioskAt(group, colliders, t, {pos, floor, f, onWall, boardTop = null}) {
  const yaw = Math.atan2(f[0], f[2]);
  const holder = new THREE.Group();
  holder.position.set(pos[0], floor, pos[2]);
  holder.rotation.y = yaw;
  holder.name = `kiosk:${t.id}`;
  const accent = glow('accent:' + t.kind, t.kind === 'cargo' ? C.yellow : C.orange, 1.3);
  const graphite = std('graphite', C.graphite, 0.45, 0.4);
  const warm = std('warm', C.warm, 0.35, 0.8);
  // Local frame: +z toward the reader, the screen at (0, pos.y − floor, 0).
  const back = onWall ? -0.5 : -0.62, front = onWall ? -0.045 : -0.27;
  const box = (mat, c, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...sz), mat); m.position.set(...c); holder.add(m); return m; };
  const local = [];
  if (boardTop == null) {
    box(graphite, [0, KIOSK_H / 2, (front + back) / 2], [1.1, KIOSK_H, front - back]);
    local.push([[-0.55, 0, back], [0.55, KIOSK_H, front]]);
    for (const sx of [-1, 1]) box(accent, [sx * 0.565, KIOSK_H / 2 + 0.05, front - 0.02], [0.03, KIOSK_H - 0.4, 0.04]);
    // The hood over the screen, its underside a lamp.
    box(warm, [0, KIOSK_H + 0.04, front + 0.14 - 0.1], [1.22, 0.08, 0.38]);
    box(glow('kiosk-lamp', C.lampCold, 2.6), [0, KIOSK_H - 0.005, front + 0.1], [1.0, 0.015, 0.2]);
  }
  const sign = headerSign(t.kind);
  const base = boardTop != null ? boardTop - floor + 0.1 : KIOSK_H + 0.14;
  const sw = sign.w, sh = SIGN_H;
  box(graphite, [0, base + sh / 2, front - 0.03], [sw + 0.1, sh + 0.1, 0.05]);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), cached('mat:header:' + t.kind, () => new THREE.MeshStandardMaterial({map: sign.tex, emissive: 0xffffff, emissiveMap: sign.tex, emissiveIntensity: 0.95, roughness: 0.5, metalness: 0})));
  face.position.set(0, base + sh / 2, front + 0.0);
  face.name = `kiosk-sign:${t.id}`;
  holder.add(face);
  if (boardTop != null) {
    // A lamp bar along the sign's top edge.
    box(glow('kiosk-lamp', C.lampCold, 2.6), [0, base + sh + 0.08, front + 0.02], [Math.min(sw, 1.6), 0.04, 0.06]);
  }
  group.add(holder);
  // Colliders (axis-aligned in the place frame; the facings are axis-aligned).
  const toPlace = ([x, y, z]) => [pos[0] + x * Math.cos(yaw) + z * Math.sin(yaw), floor + y, pos[2] - x * Math.sin(yaw) + z * Math.cos(yaw)];
  for (const [a, b] of local) {
    const ps = [toPlace(a), toPlace([b[0], a[1], a[2]]), toPlace([a[0], a[1], b[2]]), toPlace(b)];
    colliders.push({type: 'box', min: [Math.min(...ps.map((p) => p[0])), floor, Math.min(...ps.map((p) => p[2]))], max: [Math.max(...ps.map((p) => p[0])), floor + KIOSK_H, Math.max(...ps.map((p) => p[2]))], id: t.id + '_kiosk'});
  }
  const light = toPlace([0, boardTop != null ? base + sh + 0.3 : KIOSK_H - 0.25, front + 0.95]);
  return {light, sign: {center: toPlace([0, base + sh / 2, front]), w: sw, h: sh, em: SIGN_EM, facing: f.slice(), name: sign.name}};
}

/** A console: a slim graphite pedestal with a tilted screen, or a framed screen on a wall. Returns the screen's anchor. */
function consoleAt(group, batch, t, pos, yaw, onWall) {
  const tex = screenTexture(t);
  const sw = 0.6, sh = 0.375;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
  const frame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.08, sh + 0.08, 0.06), std('graphite', C.graphite, 0.45, 0.4));
  const holder = new THREE.Group();
  holder.position.set(...pos);
  holder.rotation.y = yaw;
  const tilt = onWall ? 0 : -0.3;
  const head = new THREE.Group();
  head.rotation.x = tilt;
  head.add(frame);
  scr.position.z = 0.032;
  head.add(scr);
  holder.add(head);
  if (!onWall) {
    // Pedestal from the floor to the screen.
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.34, pos[1] - (pos[1] - 1.3), 0.26), std('graphite', C.graphite, 0.45, 0.4));
    ped.position.set(0, -0.68, -0.12);
    holder.add(ped);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), std('warm', C.warm, 0.35, 0.8));
    foot.position.set(0, -1.27, -0.1);
    holder.add(foot);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.025, 0.02), glow('accent:' + t.kind, t.kind === 'cargo' ? C.yellow : C.orange, 1.3));
    accent.position.set(0, -sh / 2 - 0.06, 0.03);
    head.add(accent);
  } else {
    const accent = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.08, 0.025, 0.03), glow('accent:' + t.kind, t.kind === 'cargo' ? C.yellow : C.orange, 1.3));
    accent.position.set(0, -sh / 2 - 0.07, 0.02);
    head.add(accent);
  }
  group.add(holder);
  void batch;
  const n = [Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)];
  return {center: [pos[0] + n[0] * 0.035, pos[1] + n[1] * 0.035, pos[2] + n[2] * 0.035], normal: n, size: [sw, sh]};
}

/** A railing drawn as a top rail, a mid rail and posts every 1.5 m inside its collider box. */
function railing(batch, mat, min, max) {
  const alongX = max[0] - min[0] >= max[2] - min[2];
  const [a0, a1] = alongX ? [min[0], max[0]] : [min[2], max[2]];
  const c = alongX ? (min[2] + max[2]) / 2 : (min[0] + max[0]) / 2;
  const y0 = min[1], y1 = max[1];
  const box = (p0, p1, q0, q1, h0, h1) => batch.box('railing', mat, alongX ? [p0, h0, q0] : [q0, h0, p0], alongX ? [p1, h1, q1] : [q1, h1, p1]);
  box(a0, a1, c - 0.05, c + 0.05, y1 - 0.07, y1);
  box(a0, a1, c - 0.02, c + 0.02, y0 + 0.5, y0 + 0.54);
  const n = Math.max(1, Math.round((a1 - a0) / 1.5));
  for (let i = 0; i <= n; i++) {
    const p = a0 + (a1 - a0) * i / n;
    box(p - 0.035, p + 0.035, c - 0.035, c + 0.035, y0, y1);
  }
}

function lampPost(batch, x, y, z, h) {
  batch.box('lamppost', std('lamppost', 0x6a7078, 0.4, 0.6), [x - 0.06, y, z - 0.06], [x + 0.06, y + h, z + 0.06]);
  batch.box('lamphead', glow('lamphead', C.lamp, 2.4), [x - 0.35, y + h, z - 0.18], [x + 0.35, y + h + 0.12, z + 0.18]);
}

function cityGround(x, z) {
  return Math.sqrt((R_P + CITY_Y) ** 2 - x * x - z * z) - R_P;
}

// ---------- the city ----------

function buildCityExtras(place, group, batch, detailBatch, colliders, detail) {
  // Quays: the stone wall at the waterline, the bank fill up to the plaza
  // level, a light promenade strip with a glass balustrade, lamps every 30 m.
  const wallPos = [], wallIdx = [];
  const fillPos = [], fillIdx = [];
  const promPos = [], promIdx = [];
  const railPos = [], railIdx = [];
  let lampCount = 0;
  const lamps = [];
  // Where the quays stop, out in the plain, they narrow to nothing over 500 m.
  const far = Math.max(1, ...(place.quays ?? []).flatMap((q) => q.points.map(([x, z]) => Math.hypot(x, z))));
  for (const q of place.quays ?? []) {
    const pts = q.points;
    const n = pts.length;
    // Resample to ≤ 12 m segments so the curvature of the ground follows.
    const rs = [];
    for (let i = 0; i + 1 < n; i++) {
      const [ax, az, aw] = pts[i], [bx, bz, bw] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.ceil(L / 12));
      for (let j = 0; j < k; j++) rs.push([ax + (bx - ax) * j / k, az + (bz - az) * j / k, aw + (bw - aw) * j / k]);
    }
    rs.push(pts[n - 1]);
    const side = q.side;
    const N = [];
    for (let i = 0; i < rs.length; i++) {
      const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)];
      const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
      N.push([-tz / l * side, tx / l * side]);
    }
    const base = wallPos.length / 3, fbase = fillPos.length / 3, pbase = promPos.length / 3, rbase = railPos.length / 3;
    let acc = 0;
    for (let i = 0; i < rs.length; i++) {
      const [x, z, w] = rs[i];
      const [nx, nz] = N[i];
      const g = cityGround(x, z);
      const k = Math.min(1, Math.max(0, (far - 8 - Math.hypot(x, z)) / 500)), taper = k * k * (3 - 2 * k);
      wallPos.push(x, -5, z, x, g + 0.25 * taper, z);
      const fw = Math.max(w + 6, 20) * taper;
      fillPos.push(x + nx * 0.02, g + 0.02, z + nz * 0.02, x + nx * fw, cityGround(x + nx * fw, z + nz * fw) + 0.02, z + nz * fw);
      promPos.push(x + nx * 0.02, g + 0.06, z + nz * 0.02, x + nx * 12 * taper, g + 0.06, z + nz * 12 * taper);
      railPos.push(x + nx * 0.35, g, z + nz * 0.35, x + nx * 0.35, g + 1.1, z + nz * 0.35);
      if (i > 0) acc += Math.hypot(x - rs[i - 1][0], z - rs[i - 1][1]);
      if (acc >= 30) { acc = 0; lamps.push([x + nx * 1.2, g, z + nz * 1.2]); lampCount++; }
      if (i > 0) {
        const a = i - 1, b = i;
        wallIdx.push(base + a * 2, base + b * 2, base + a * 2 + 1, base + b * 2, base + b * 2 + 1, base + a * 2 + 1);
        fillIdx.push(fbase + a * 2, fbase + a * 2 + 1, fbase + b * 2, fbase + b * 2, fbase + a * 2 + 1, fbase + b * 2 + 1);
        promIdx.push(pbase + a * 2, pbase + a * 2 + 1, pbase + b * 2, pbase + b * 2, pbase + a * 2 + 1, pbase + b * 2 + 1);
        railIdx.push(rbase + a * 2, rbase + b * 2, rbase + a * 2 + 1, rbase + b * 2, rbase + b * 2 + 1, rbase + a * 2 + 1);
      }
    }
  }
  const mk = (pos, idx, mat, name) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    group.add(m);
    return m;
  };
  mk(wallPos, wallIdx, cached('quaywall', () => new THREE.MeshStandardMaterial({color: 0x857b6d, roughness: 0.8, side: THREE.DoubleSide})), 'city:quay-wall');
  mk(fillPos, fillIdx, cached('quayfill', () => new THREE.MeshStandardMaterial({color: 0x8c908e, roughness: 0.92, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})), 'city:quay-fill');
  mk(promPos, promIdx, cached('quayprom', () => new THREE.MeshStandardMaterial({color: 0x857d70, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3})), 'city:promenade');
  const rail = mk(railPos, railIdx, cached('balustrade', () => new THREE.MeshStandardMaterial({color: 0x9fc0d4, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false})), 'city:balustrade');
  rail.renderOrder = 3;
  for (const [x, y, z] of lamps) lampPost(detailBatch, x, y, z, 6);

  // The square and the promenades: light paving patterns.
  for (const d of place.decor ?? []) {
    if (d.kind === 'square' || d.kind === 'promenade') {
      const [x0, z0, x1, z1] = d.rect;
      const tex = cached('tex:paving:' + d.kind, () => {
        const t = canvasTexture(256, 256, (g) => {
          g.fillStyle = d.kind === 'square' ? '#58524a' : '#8a8376'; g.fillRect(0, 0, 256, 256);
          // Stone setts in a running bond, a few darker slabs.
          for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < 256; x += 64) {
            const k = ((x * 7 + y * 13) % 5) / 5;
            g.fillStyle = `rgba(60,56,50,${0.05 + 0.08 * k})`; g.fillRect(x + 2, y + 2, 60, 28);
          }
          g.strokeStyle = 'rgba(70,66,60,0.45)'; g.lineWidth = 2;
          for (let i = 0; i <= 256; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
          if (d.kind === 'square') { g.fillStyle = 'rgba(30,28,26,0.6)'; g.fillRect(120, 0, 16, 256); g.fillRect(0, 120, 256, 16); g.fillStyle = 'rgba(232,150,70,0.35)'; g.fillRect(126, 0, 4, 256); }
        });
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
      });
      const tt = tex.clone(); tt.needsUpdate = true; tt.repeat.set((x1 - x0) / 16, (z1 - z0) / 16);
      group.add(floorDecal(tt, (x0 + x1) / 2, CITY_Y + 0.02, (z0 + z1) / 2, x1 - x0, z1 - z0, {transparent: false, depthWrite: true, roughness: 0.95}));
    }
    if (d.kind === 'trees') {
      const [x0, z0, x1, z1] = d.rect;
      for (let x = x0 + d.step / 2; x < x1; x += d.step) for (let z = z0 + d.step / 2; z < z1; z += d.step) {
        const k = hash1(x * 3.1 + z * 7.7);
        const tx = x + (k - 0.5) * 3, tz = z + (hash1(k * 91) - 0.5) * 3;
        const y = d.y ?? cityGround(tx, tz);
        const h = 6 + k * 4;
        detailBatch.box('planter', std('planter', 0x4d5157, 0.7, 0.1), [tx - 1.4, y, tz - 1.4], [tx + 1.4, y + 0.5, tz + 1.4]);
        detailBatch.box('trunk', std('trunk', 0x5a4636, 0.9, 0), [tx - 0.15, y + 0.5, tz - 0.15], [tx + 0.15, y + h * 0.45, tz + 0.15]);
        const tint = new THREE.Color().setHSL(0.25 + k * 0.07, 0.34, 0.22 + k * 0.08);
        if (hash1(k * 17.3) < 0.3) detailBatch.add('crown2', unitCone, std('leaves', 0x4c7a3c, 0.85, 0), [tx, y + h * 0.62, tz], [h * 0.38, h * 0.95, h * 0.38], tint);
        else {
          detailBatch.add('crown', unitSphere, std('leaves', 0x4c7a3c, 0.85, 0), [tx, y + h * 0.62, tz], [h * 0.55, h * 0.6, h * 0.55], tint);
          detailBatch.add('crown', unitSphere, std('leaves', 0x4c7a3c, 0.85, 0), [tx + h * 0.12, y + h * 0.8, tz - h * 0.08], [h * 0.36, h * 0.4, h * 0.36], tint);
        }
        colliders.push({type: 'box', min: [tx - 1.4, y, tz - 1.4], max: [tx + 1.4, y + 0.5, tz + 1.4], id: 'planter'});
      }
    }
    if (d.kind === 'benches') {
      for (const [x, z] of d.points) {
        const by = d.y ?? CITY_Y;
        detailBatch.box('bench', std('warm', C.warm, 0.35, 0.8), [x - 1.2, by + 0.42, z - 0.3], [x + 1.2, by + 0.5, z + 0.3]);
        detailBatch.box('benchleg', std('graphite', C.graphite, 0.45, 0.4), [x - 1.0, by, z - 0.25], [x + 1.0, by + 0.42, z + 0.25]);
        colliders.push({type: 'box', min: [x - 1.2, by, z - 0.3], max: [x + 1.2, by + 0.5, z + 0.3], id: 'bench'});
      }
    }
    if (d.kind === 'bollards') {
      for (const [x, z] of d.points) {
        detailBatch.add('bollard', unitCylY, std('graphite', C.graphite, 0.45, 0.4), [x, d.y + 0.45, z], [0.26, 0.9, 0.26]);
        detailBatch.add('bollardcap', unitCylY, std('warm', C.warm, 0.35, 0.8), [x, d.y + 0.93, z], [0.28, 0.06, 0.28]);
        colliders.push({type: 'box', min: [x - 0.13, d.y, z - 0.13], max: [x + 0.13, d.y + 0.9, z + 0.13], id: 'bollard'});
      }
    }
    if (d.kind === 'markings') {
      const MC = [std('mark:white', 0xe9e7e1, 0.8, 0), std('mark:yellow', 0xe0b22a, 0.75, 0)];
      for (const [x0, z0, x1, z1, c] of d.list) detailBatch.box('mark' + c, MC[c] ?? MC[0], [x0, d.y + 0.005, z0], [x1, d.y + 0.03, z1]);
    }
    if (d.kind === 'planters') {
      for (const [x, z, w, dd] of d.list) {
        detailBatch.box('planter', std('planter', 0x4d5157, 0.7, 0.1), [x - w / 2, d.y, z - dd / 2], [x + w / 2, d.y + 0.6, z + dd / 2]);
        detailBatch.box('shrub', std('shrub', 0x3f6a34, 0.9, 0), [x - w / 2 + 0.15, d.y + 0.6, z - dd / 2 + 0.15], [x + w / 2 - 0.15, d.y + 1.1, z + dd / 2 - 0.15], new THREE.Color().setHSL(0.27, 0.35, 0.26));
        colliders.push({type: 'box', min: [x - w / 2, d.y, z - dd / 2], max: [x + w / 2, d.y + 0.6, z + dd / 2], id: 'planter'});
      }
    }
    if (d.kind === 'cranes') {
      // Ship-to-shore gantries: four legs, sill beams, a portal girder and a
      // boom out over the water, all thin members in the cargo orange.
      const om = std('crane', C.orange, 0.5, 0.3);
      const gm = std('graphite', C.graphite, 0.45, 0.4);
      for (const c of d.list) {
        const y = cityGround(c.x, c.z);
        const x0 = c.x - 9, x1 = c.x + 9, z0 = c.z, z1 = c.z + 30;
        for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) batch.box('crane', om, [x - 0.8, y, z - 0.8], [x + 0.8, y + 46, z + 0.8]);
        for (const z of [z0, z1]) batch.box('crane', om, [x0 - 0.8, y + 44, z - 0.9], [x1 + 0.8, y + 47, z + 0.9]);
        for (const x of [x0, x1]) {
          batch.box('crane', om, [x - 0.7, y + 44, z0 - 44], [x + 0.7, y + 47, z1 + 14]);
          batch.box('crane', om, [x - 0.5, y + 14, z0], [x + 0.5, y + 15, z1]);
          batch.box('crane', gm, [x - 1.2, y, z0 - 1.6], [x + 1.2, y + 1.6, z1 + 1.6]);
        }
        batch.box('crane', om, [c.x - 1.2, y + 47, c.z + 6], [c.x + 1.2, y + 62, c.z + 9]);
        detailBatch.box('cab', gm, [c.x - 2.5, y + 40, c.z - 6], [c.x + 2.5, y + 44, c.z - 1]);
        batch.box('cranelight', glow('cranelight', 0xff4a3a, 3), [c.x - 0.7, y + 62, c.z + 6.8], [c.x + 0.7, y + 63.4, c.z + 8.2]);
      }
    }
  }
  // Container stacks: single 40-foot boxes in rows and tiers.
  const pal = [0xc74b2a, 0x2c6fa8, 0xd8a23a, 0x3c8a5e, 0xe8eaec, 0x7b8794, 0xe8752a, 0x2f3f5c];
  const cm = facadeMaterial('container', {color: 0xffffff, windows: false, seam: 0.35, seamU: 0.6, seamV: 2.6, roof: 0x9aa0a6});
  for (const so of place.solids ?? []) {
    if (so.style !== 'containers') continue;
    const tiers = Math.round((so.max[1] - so.min[1]) / 2.6);
    let k = so.seed ?? 1;
    for (let x = so.min[0] + 0.3; x + 12.2 <= so.max[0]; x += 12.5) for (let z = so.min[2] + 0.2; z + 2.44 <= so.max[2]; z += 2.6) {
      const h = Math.max(1, tiers - Math.floor(hash1(k++) * 2.2));
      for (let t = 0; t < h; t++) batch.box('container', cm, [x, so.min[1] + t * 2.6, z], [x + 12.2, so.min[1] + t * 2.6 + 2.59, z + 2.44], new THREE.Color(pal[Math.floor(hash1(k++ * 1.7) * pal.length)]));
    }
  }
  // The contract board's big face: a wide screen over the kiosk.
  const board = (place.solids ?? []).find((s) => s.id === 'city_board');
  if (board) {
    const tex = canvasTexture(1024, 400, (g, w, h) => {
      g.fillStyle = '#0c1820'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8752a'; g.fillRect(0, 0, w, 10);
      icon(g, 'contracts', 70, 80, 90, '#eaf6ff');
      g.fillStyle = '#eaf6ff'; g.font = `700 64px ${FONT}`; g.textBaseline = 'middle';
      g.fillText('ДОСКА КОНТРАКТОВ', 140, 82);
      g.font = `40px ${FONT}`; g.fillStyle = '#a9c9d8';
      ['Доставка на Главную станцию', 'Лёд с пояса → вода в город', 'Ремонт · сборка · добыча'].forEach((l, i) => g.fillText(l, 60, 200 + i * 62));
    });
    const w = board.max[0] - board.min[0] - 0.2;
    detail.add(wallDecal(tex, [(board.min[0] + board.max[0]) / 2, CITY_Y + 2.95, board.min[2]], [0, 0, -1], w, w * 400 / 1024, {emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0.8}));
  }
}

// ---------- the main station ----------

function buildStationExtras(place, group, batch, animated) {
  const lineMat = glow('stationline', 0xdff1ff, 3.2);
  for (const s of place.solids ?? []) {
    if (s.kind === 'bridge') batch.box('stationline', lineMat, [s.min[0] - 0.5, s.min[1] - 0.6, s.min[2]], [s.max[0] + 0.5, s.min[1] - 0.1, s.max[2]]);
  }
  // Pilasters and a light cornice give the district's face a rhythm.
  const pil = std('pilaster', 0x8a6a4c, 0.4, 0.6);
  for (let x = -296; x <= 296; x += 24) {
    if ([-172, -92, 92, 172].some((c) => Math.abs(x - c) < 17) || Math.abs(x) < 3 || Math.abs(x - 32) < 3 || Math.abs(x + 34) < 3) continue;
    batch.box('pilaster', pil, [x - 0.5, 0, -60], [x + 0.5, 24, -59.4]);
  }
  batch.box('cornice', glow('cornice', 0xdff1ff, 2.2), [-300, 22.6, -59.4], [300, 23.2, -59.0]);
  batch.box('cornice', glow('cornice', 0xdff1ff, 2.2), [-300, 0.0, -40.0], [300, 0.12, -39.8]);
  // The deck's outer edge: a lit kerb under the railing, so the drop reads.
  batch.box('kerb', glow('kerb', 0xffb46a, 1.6), [25.6, -0.4, -24], [26.05, -0.1, 26]);
  batch.box('kerb', glow('kerb', 0xffb46a, 1.6), [-26.05, -0.4, -24], [-25.6, -0.1, 26]);
  batch.box('kerb', glow('kerb', 0xffb46a, 1.6), [-26, -0.4, 25.6], [26, -0.1, 26.05]);
  // Floodlight masts on the apron and around Д1 light the deck.
  for (const x of [-290, -130, -50, 50, 130, 290]) {
    batch.box('floodpost', std('graphite', C.graphite, 0.45, 0.4), [x - 0.3, 0, -41.6], [x + 0.3, 14, -41]);
    batch.box('flood', glow('flood', 0xfff6e8, 3), [x - 1.4, 14, -42], [x + 1.4, 14.8, -40.6]);
  }
  // Д1's floodlights stand on its pylons (dock.mjs).
  // Under-deck trusses of Д1 and the gangway, so the platform reads as hung out over space.
  for (const x of [-24, -8, 8, 24]) batch.box('truss', std('graphite', C.graphite, 0.45, 0.4), [x - 0.6, -9, -24], [x + 0.6, -3, 26]);
  batch.box('truss', std('graphite', C.graphite, 0.45, 0.4), [-1, -12, -60], [1, -3, -24]);
  for (const z of [-20, 0, 20]) batch.box('truss', std('graphite', C.graphite, 0.45, 0.4), [-24, -9, z - 0.5], [24, -8, z + 0.5]);
  // The gangway is Д1's glass walkway (dock.mjs).
  for (const d of place.decor ?? []) {
    if (d.kind === 'ring') group.add(ringMesh(d));
    if (d.kind === 'stencils') group.add(stencilMesh(d.list));
  }
  void animated;
}

/** The habitat ring: a graphite torus with two lit window lines and a warm rim. */
function ringMesh(d) {
  const g = new THREE.Group();
  g.name = 'station-ring';
  const tube = new THREE.Mesh(new THREE.TorusGeometry(d.R, d.r, 20, 240), std('ringhull', 0x4a5058, 0.4, 0.45));
  const lit = glow('ringlit', 0xffd29c, 2.4);
  const lines = new THREE.Mesh(mergeTori([[d.R, 1.3, d.r + 0.4], [d.R, 1.3, -d.r - 0.4], [d.R + d.r * 0.75, 0.9, d.r * 0.66], [d.R + d.r * 0.75, 0.9, -d.r * 0.66]]), lit);
  const rim = new THREE.Mesh(mergeTori([[d.R - d.r - 1, 3, 0]]), std('rib', 0xa8825c, 0.35, 0.7));
  g.add(tube, lines, rim);
  // Torus axis is local z: turn it to x.
  g.rotation.y = Math.PI / 2;
  g.position.set(...d.center);
  return g;
}

function mergeTori(list) {
  const pos = [], nor = [], idx = [];
  for (const [R, r, off] of list) {
    const t = new THREE.TorusGeometry(R, r, 6, 240);
    t.translate(0, 0, off);
    const base = pos.length / 3;
    pos.push(...t.attributes.position.array); nor.push(...t.attributes.normal.array);
    for (const i of t.index.array) idx.push(i + base);
    t.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Big painted numbers on hulls: one atlas, one mesh, one draw call. */
function stencilMesh(list) {
  const cols = 4, rows = Math.ceil(list.length / cols) || 1, CW = 256, CH = 128;
  const tex = canvasTexture(cols * CW, rows * CH, (g) => {
    g.clearRect(0, 0, cols * CW, rows * CH);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    list.forEach((s, i) => {
      const cx = (i % cols) * CW + CW / 2, cy = Math.floor(i / cols) * CH + CH / 2;
      g.fillStyle = '#e9e4d8';
      g.font = `800 104px ${FONT}`;
      g.fillText(s.text, cx, cy + 4, CW - 16);
    });
  });
  const pos = [], uv = [], idx = [];
  list.forEach((s, i) => {
    const w = s.h * 2, h = s.h;
    const f = s.facing, side = [f[2], 0, -f[0]];
    const c = [s.pos[0] + f[0] * 0.25, s.pos[1], s.pos[2] + f[2] * 0.25];
    const u0 = (i % cols) / cols, u1 = u0 + 1 / cols, v1 = 1 - Math.floor(i / cols) / rows, v0 = v1 - 1 / rows;
    const b = pos.length / 3;
    for (const [sx, sy, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
      pos.push(c[0] + side[0] * sx * w / 2, c[1] + sy * h / 2, c[2] + side[2] * sx * w / 2);
      uv.push(u, v);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.06}));
  m.name = 'stencils';
  m.renderOrder = 2;
  return m;
}

/**
 * Navigation lights as screen-space sprites with a halo, so they read from
 * kilometres away: [x, y, z, colour (0 red, 1 green, 2 white strobe, 3 amber), phase].
 * One draw call for a whole place.
 */
export function navLights(list, opts = {}) {
  const n = list.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n * 2);
  const COL = [[1, 0.16, 0.1], [0.15, 1, 0.4], [1, 1, 1], [1, 0.6, 0.15], [1, 0.55, 0.12]];
  list.forEach(([x, y, z, c, p], i) => {
    pos.set([x, y, z], i * 3);
    col.set(COL[c] ?? COL[2], i * 3);
    ph.set([p ?? 0, c === 2 ? 1 : c === 4 ? 2 : 0], i * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPh', new THREE.BufferAttribute(ph, 2));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 10;
  const mat = new THREE.ShaderMaterial({
    uniforms: {uTime: opts.time ?? placeUniforms.uTime, uSize: {value: opts.size ?? 1}},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 aCol; attribute vec2 aPh;
      uniform float uTime; uniform float uSize;
      varying vec3 vCol; varying float vOn;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = length(mv.xyz);
        // Strobes flash briefly every 2 s; side lights pulse every 1.2 s.
        float t = uTime + aPh.x * 2.0;
        float on = aPh.y > 1.5 ? 0.8 + 0.2 * sin(uTime * 9.0 + aPh.x * 20.0) : aPh.y > 0.5 ? step(mod(t, 2.0), 0.12) : 0.25 + 0.75 * step(mod(t, 1.2), 0.45);
        vOn = on; vCol = aCol;
        gl_PointSize = uSize * clamp(6.0 + 9000.0 / max(d, 1.0), 6.0, 46.0) * (0.55 + 0.45 * on);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vCol; varying float vOn;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(q, q);
        if (r2 > 1.0) discard;
        float core = exp(-r2 * 40.0) * 6.0;
        float halo = exp(-r2 * 5.0) * 0.9;
        float flare = exp(-abs(q.x) * 30.0) * exp(-abs(q.y) * 3.0) + exp(-abs(q.y) * 30.0) * exp(-abs(q.x) * 3.0);
        vec3 c = vCol * (core + halo + flare * 0.5) * vOn + vec3(core * 0.4 * vOn);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.name = 'navlights';
  pts.renderOrder = 8;
  return pts;
}

function buildBeltExtras(place, group, batch, animated) {
  const lineMat = glow('beltline', 0xffd9a0, 3);
  for (const s of place.solids ?? []) {
    if (s.style === 'refinery' && s.shape === 'cyl_y') {
      const c = [(s.min[0] + s.max[0]) / 2, (s.min[2] + s.max[2]) / 2], r = (s.max[0] - s.min[0]) / 2;
      // Glowing rings on the towers.
      for (let y = s.min[1] + 20; y < s.max[1] - 4; y += 26) batch.add('beltring', unitCylY, lineMat, [c[0], y, c[1]], [r * 2 + 0.8, 1.2, r * 2 + 0.8]);
      batch.box('nav:w', glow('beltnav', 0xff5040, 4), [c[0] - 1.2, s.max[1], c[1] - 1.2], [c[0] + 1.2, s.max[1] + 2.4, c[1] + 1.2]);
    }
  }
  // Hull light lines along the long sides and over the hangar gates.
  batch.box('beltline', lineMat, [-470, 24, 150], [470, 26, 150.6]);
  batch.box('beltline', lineMat, [-470, 24, -150.6], [470, 26, -150]);
  batch.box('beltline', lineMat, [-470, -60, 150], [470, -58, 150.6]);
  // Struts holding the ice spheres.
  for (const s of place.solids ?? []) {
    if (s.shape === 'sphere') {
      const c = [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2];
      batch.box('strut', std('graphite', C.graphite, 0.45, 0.4), [c[0] - 2, c[1] - 2, c[2]], [c[0] + 2, c[1] + 2, -150]);
    }
  }
  // Ice chunks in the intake bay.
  for (const d of place.decor ?? []) {
    if (d.kind === 'ice_chunks') {
      const [x0, z0, x1, z1] = d.rect;
      for (let i = 0; i < d.n; i++) {
        const a = hash1(i * 3.3), b = hash1(i * 7.1), c = hash1(i * 1.9);
        const s = 2 + c * 6;
        batch.add('icechunk', unitSphere, std('icechunk', 0xdbeaf5, 0.25, 0.05), [x0 + a * (x1 - x0), d.y + s * 0.3, z0 + b * (z1 - z0)], [s * 1.2, s * 0.8, s]);
      }
    }
  }
  void animated; void group;
}

function buildSettlementExtras(place, group, batch, detailBatch, animated) {
  const dome = (place.decor ?? []).find((d) => d.kind === 'dome');
  if (dome) {
    // The glass cap and its ribs.
    const theta = Math.asin(dome.a / dome.rho);
    const capGeo = new THREE.SphereGeometry(dome.rho, 96, 24, 0, Math.PI * 2, 0, theta);
    const cap = new THREE.Mesh(capGeo, cached('domeglass', () => new THREE.MeshStandardMaterial({color: 0xaecde0, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, emissive: 0xffc890, emissiveIntensity: 0.05})));
    cap.position.y = dome.cy;
    cap.renderOrder = 5;
    group.add(cap);
    const ribMat = std('rib', 0x3a3f46, 0.5, 0.5);
    const rib = new THREE.TorusGeometry(dome.rho, 0.9, 6, 160, theta * 2);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(rib, ribMat);
      m.position.y = dome.cy;
      m.rotation.set(0, i / 24 * Math.PI, Math.PI / 2 - theta);
      group.add(m);
    }
    for (let k = 1; k <= 5; k++) {
      const a = theta * k / 6;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(dome.rho * Math.sin(a), 0.8, 6, 160), ribMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = dome.cy + dome.rho * Math.cos(a);
      group.add(ring);
    }
    const foot = new THREE.Mesh(new THREE.TorusGeometry(dome.a, 3, 8, 180), std('panelwarm', C.panelWarm, 0.6, 0.1));
    foot.rotation.x = Math.PI / 2; foot.position.y = 1.5;
    group.add(foot);
    // Lights along the foot ring.
    for (let i = 0; i < 64; i++) {
      const a = i / 64 * Math.PI * 2;
      batch.box('footlight', glow('footlight', 0xffe0b0, 2.5), [Math.cos(a) * (dome.a + 3.5) - 0.6, 3.2, Math.sin(a) * (dome.a + 3.5) - 0.6], [Math.cos(a) * (dome.a + 3.5) + 0.6, 3.8, Math.sin(a) * (dome.a + 3.5) + 0.6]);
    }
  }
  // The floor inside the dome: a light plaza disc and green beds.
  const disc = new THREE.Mesh(new THREE.CircleGeometry(dome ? dome.a - 2 : 398, 96), std('domefloor', 0xb9b6ae, 0.85, 0.02));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03;
  group.add(disc);
  for (const d of place.decor ?? []) {
    if (d.kind === 'solar') {
      const [x0, z0, x1, z1] = d.rect;
      for (let x = x0; x < x1; x += d.step) for (let z = z0; z < z1; z += 10) {
        batch.box('solar', std('solar', 0x1b2a44, 0.25, 0.6), [x, 2.4, z], [x + d.step - 4, 2.6, z + 6]);
        detailBatch.box('solarleg', std('graphite', C.graphite, 0.45, 0.4), [x + d.step / 2 - 2.2, 0, z + 2.8], [x + d.step / 2 - 1.8, 2.4, z + 3.2]);
      }
    }
    if (d.kind === 'heaps') {
      for (const [x, z, r] of d.list) batch.add('heap', new THREE.ConeGeometry(0.5, 1, 9), std('ore', 0x6b5e55, 0.95, 0.05), [x, r * 0.3, z], [r * 2, r * 0.6, r * 2]);
    }
    if (d.kind === 'field_lights') {
      const [x0, z0, x1, z1] = d.rect;
      batch.box('fieldslab', facadeMaterial('fieldslab', {color: 0x8d9298, windows: false, seam: 0.15, roof: 0x9a9fa5}), [x0, -1, z0], [x1, 0.01, z1]);
      // Taxi lines from the pad to both hangar gates and round the field.
      const lm = glow('taxiline', C.yellow, 0.9);
      batch.box('taxi', lm, [-0.3, 0.012, 442], [0.3, 0.03, 455]);
      for (const sx of [-1, 1]) {
        batch.box('taxi', lm, [sx > 0 ? 11 : -62 * 1, 0.012, 469.7], [sx > 0 ? 62 : -11, 0.03, 470.3]);
        batch.box('taxi', lm, [sx * 62 - 0.3, 0.012, 442], [sx * 62 + 0.3, 0.03, 470.3]);
      }
      batch.box('taxi', glow('fieldedge', 0xf4f6f8, 0.8), [x0 + 2, 0.012, z1 - 3], [x1 - 2, 0.03, z1 - 2.4]);
      for (let x = x0; x <= x1; x += 20) for (const z of [z0 + 1, z1 - 1]) batch.box('fieldlight', glow('fieldlight', 0x9fe2ff, 2.5), [x - 0.4, 0, z - 0.4], [x + 0.4, 0.4, z + 0.4]);
      for (let z = z0; z <= z1; z += 20) for (const x of [x0 + 1, x1 - 1]) batch.box('fieldlight', glow('fieldlight', 0x9fe2ff, 2.5), [x - 0.4, 0, z - 0.4], [x + 0.4, 0.4, z + 0.4]);
    }
    if (d.kind === 'road') {
      for (let i = 0; i + 1 < d.line.length; i++) {
        const [a, b] = [d.line[i], d.line[i + 1]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, L), std('road', 0x7a7e83, 0.9, 0.05));
        m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI;
        m.position.set((a[0] + b[0]) / 2, 0.05, (a[1] + b[1]) / 2);
        group.add(m);
      }
    }
  }
  // Green beds on the town floor.
  for (let i = 0; i < 6; i++) batch.box('bed', std('bed', 0x4f7a3c, 0.9, 0), [-300 + i * 40, 0.03, 60], [-270 + i * 40, 0.6, 180]);
  void animated;
}

function addLocalLights(placeId, place, group) {
  const add = (pos, color, intensity, distance) => {
    const l = new THREE.PointLight(color, intensity, distance, 2);
    l.position.set(...pos);
    group.add(l);
  };
  if (placeId === 'station') {
    add([0, 3.4, -75], 0xfff1dc, 120, 40);
    // Д1: the floodlights on the pad; the walkway and the gallery.
    add([0, 11, 2], 0xfff1dc, 160, 52);
    add([8, 3.2, -34], 0xe6f4ff, 40, 16);
  }
  if (placeId === 'belt_station') {
    add([-398, 3.4, 55], 0xfff1dc, 120, 40);
    add([-380, 13, 130], 0xe0f0ff, 300, 50);
    // The workshop (the bench room): two warm ceiling lights under its strips.
    add([-370, 3.6, 70], 0xffe9c8, 110, 26);
    add([-358, 3.6, 70], 0xffe9c8, 110, 26);
  }
  if (placeId === 'settlement') {
    add([0, 10, 470], 0xe0f0ff, 300, 60);
    add([0, 3, 420], 0xfff1dc, 100, 40);
  }
  void place;
}

/**
 * Merge the plain meshes under `root` (no texture, not transparent, not
 * instanced, not marked userData.keep) into one mesh per material, with
 * their transforms baked in. Moving things keep their own meshes.
 */
function mergeStatic(root, name) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const sets = new Map();
  const drop = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return;
    const m = o.material;
    if (Array.isArray(m) || m.map || m.transparent || m.isShaderMaterial || !o.geometry.index) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.keep) return;
    const attrs = Object.keys(o.geometry.attributes).sort().join(',');
    if (attrs !== 'normal,position,uv') return;
    const key = m.uuid;
    if (!sets.has(key)) sets.set(key, {mat: m, geos: []});
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    sets.get(key).geos.push(g);
    drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  for (const {mat, geos} of sets.values()) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = `${name}:merged`;
    root.add(mesh);
  }
}

/** A coarse grid over box colliders for the body: query(x0, z0, x1, z1) → colliders overlapping that rectangle. */
export function colliderGrid(colliders, cell = 32) {
  const grid = new Map();
  const key = (i, j) => i * 73856093 ^ j * 19349663;
  colliders.forEach((c) => {
    const [x0, z0, x1, z1] = c.type === 'box' ? [c.min[0], c.min[2], c.max[0], c.max[2]] : [c.min[0], c.min[1], c.max[0], c.max[1]];
    if ((x1 - x0) / cell * (z1 - z0) / cell > 4096) { (grid.get('big') ?? grid.set('big', []).get('big')).push(c); return; }
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) {
      const k = key(i, j);
      (grid.get(k) ?? grid.set(k, []).get(k)).push(c);
    }
  });
  return (x0, z0, x1, z1) => {
    const out = new Set(grid.get('big') ?? []);
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) for (const c of grid.get(key(i, j)) ?? []) out.add(c);
    return [...out];
  };
}
