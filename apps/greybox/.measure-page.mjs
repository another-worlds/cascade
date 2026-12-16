import { run as runHall } from './hangar-scene.mjs';
import { DayLink, meshKind } from './day-core.mjs';
import { createDevices, createMfds } from './devices.mjs';
import { createMap } from './map.mjs';
import { createSound } from './sound.mjs';
import { createDrawRange } from './draw-range.mjs';
import { createWarpMenu } from './debug-warp.mjs';
import { V_SHIP, STATION, DOCK, WAY, APPROACH, BUILD_AT, PLANET_R, line, along } from './flight-path.mjs';
export default async function(THREE, init, Demo, DayWorld, ServiceHall) {











{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const NF = [];
const nf = (v, d = 0) => (NF[d] ||= new Intl.NumberFormat('ru-RU', {minimumFractionDigits: d, maximumFractionDigits: d})).format(Number(v));
const smooth = t => t * t * (3 - 2 * t);
const clamp01 = t => Math.min(1, Math.max(0, t));
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const tmp = new THREE.Object3D();
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- the person: metrics of the game (metres, seconds) ----------
const R = 0.3, H = 1.8, EYE = 1.65, STEP = 0.36, WALK = 2.8, RUN = 6.0, JUMP = 3.4, G = 9.81, REACH = 3.5;
// Heights from the floor of our hab, which is 240 m above the street.
const FLOOR_HEIGHT = 240, GROUND = -FLOOR_HEIGHT;
const DEPTH = 1500;    // the city has no bottom: towers go this far below the zero level into haze
const RF = -60;        // the repair floor
const HG = -90;        // the hangar floor
const HC = HG + 20;    // the hangar ceiling
const PAD = HG + 0.1;  // the booth floor when it is down in the hangar
const HOME = new THREE.Vector3(0, 320, -2000);  // our tower: 2 km south of the spaceport; the hab is 560 m over the zero level
const HUB = -240;      // the transport hub in the middle of our tower, in the hab's frame

// ---------- names from the core, as in the 2D pages ----------
const KIND = {water_purifier: 'Очиститель воды', brine_unit: 'Блок рассола', membrane: 'Мембрана', fan: 'Вентилятор', heater: 'Нагреватель', tank: 'Бак', pump: 'Насос', power_cell: 'Энергоячейка'};
const LEVEL = {material: 'материал', part: 'деталь', component: 'компонент', module: 'модуль', platform: 'платформа', room: 'помещение', object: 'объект', settlement: 'поселение'};
const LABEL = {measured: 'испытано', estimate: 'рассчитано', vision: 'заявлено'};
const RNAME = {recovery_bp: 'Возврат воды', throughput_l_day: 'Производительность', power_w: 'Мощность', life_h: 'Ресурс', capacity_l: 'Ёмкость', capacity_wh: 'Запас энергии', water_demand_l_day: 'Докупает воды', water_price: 'Цена воды'};
const HEAD = {water_purifier: 'water_demand_l_day', brine_unit: 'recovery_bp', membrane: 'recovery_bp', fan: 'power_w', heater: 'power_w', tank: 'capacity_l', pump: 'throughput_l_day', power_cell: 'capacity_wh'};
const order = p => Object.entries(p.ratings).sort(([a], [b]) => (b === HEAD[p.kind]) - (a === HEAD[p.kind]) || a.localeCompare(b));
const SIZE = {water_purifier: [1.2, 1.5, 0.8], tank: [0.8, 1.0, 0.8], brine_unit: [0.6, 0.55, 0.5], pump: [0.45, 0.4, 0.4], power_cell: [0.35, 0.55, 0.3], membrane: [0.5, 0.5, 0.04], fan: [0.42, 0.42, 0.12], heater: [0.45, 0.18, 0.3]};
function fmt(r) {
  const v = r.value;
  switch (r.unit) {
    case 'bp': return nf(v / 100, 2) + ' %';
    case 'cr/10kL': return nf(v / 10000, 4) + ' кр/л';
    case 'L/day': return nf(v) + ' л/сутки';
    case 'W': return nf(v) + ' Вт';
    case 'h': return nf(v) + ' ч';
    case 'L': return nf(v) + ' л';
    case 'Wh': return nf(v) + ' Вт·ч';
    default: return nf(v) + ' ' + r.unit;
  }
}
const lab = l => `<i class="lab ${esc(l)}">${esc(LABEL[l] || l)}</i>`;
const row = ([a, b]) => `<div class="row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`;

// ---------- renderer, scene, camera: a night in haze ----------
const view = $('#view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true});
} catch (e) {
  $('#err').hidden = false;
  $('#err').textContent = 'Браузер не дал включить 3D (WebGL): ' + (e.message || e);
  throw e;
}
// The 3D image is drawn at a fixed height and stretched to the window by the browser,
// so a 4K screen costs what a 1080p one does (ADR 0014). The text and buttons are HTML
// and stay at the screen's own resolution. Change RENDER_HEIGHT, or open the page with
// ?h=1440 to try another; it is never sharper than the screen itself.
const RENDER_HEIGHT = Number(new URLSearchParams(location.search).get('h')) || 1080;
// Hangar T-3, a guest of this world, and whether the body is in it (ADR 0033; see «Hangar T-3 in the world»).
let t3 = null, inHall = false;
// The devices on the body (visor, wrist) and the ship's MFDs (ADR 0034; see «the devices on the body»).
let dev = null, mfd = null;
// The map of every scale on the wrist (ADR 0039): from the room to the star system.
let map = null;
const mapEye = new THREE.Vector3(), mapLook = new THREE.Vector3();
let wheelT = 0;
// Zoom on Z (the tactile slice): hold Z and the eyes see 2 times nearer, the wheel sets 1.5 to 6 times; it is a
// narrower field of view, the camera never moves (BODY-3: «a narrower field of view or a tilted head»)
const zoom = {held: false, set: 2, now: 1, fov0: 72};
// The sound of the day, made in the browser (ADR 0036); it starts on the first click.
const snd = createSound();
function fitRender() {
  if (t3) t3.fit();
  const ratio = Math.min(window.devicePixelRatio || 1, RENDER_HEIGHT / Math.max(1, view.clientHeight));
  renderer.setPixelRatio(ratio);
  renderer.setSize(view.clientWidth, view.clientHeight);
}
fitRender();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
view.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const HAZE = new THREE.Color('#2E2A35');
scene.fog = new THREE.FogExp2(HAZE, 0.00014);
const camera = new THREE.PerspectiveCamera(72, view.clientWidth / view.clientHeight, 0.05, 1.6e6);
// Night. The hemisphere keeps interiors readable; the city itself is darkened in its
// own shader, so its windows, neon and traffic carry the picture. The moon follows the player.
const skyLight = new THREE.HemisphereLight('#9FB0CC', '#3A322C', 1.15);
scene.add(skyLight);
const SUN_OFF = new THREE.Vector3(-55, 38, 70);
const sun = new THREE.DirectionalLight('#A9BEE6', 0.8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 260});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004;
const fill = new THREE.DirectionalLight('#E6EDF2', 0.5);
fill.position.set(30, 20, -25);
scene.add(sun, sun.target, fill);
function followSun(p) { sun.target.position.copy(p); sun.position.copy(p).add(SUN_OFF); }

// ---------- materials ----------
function gridTexture(base, line, sub) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = sub; g.lineWidth = 2;
  g.beginPath();
  for (let i = 1; i < 4; i++) { g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); }
  g.stroke();
  g.strokeStyle = line; g.lineWidth = 6; g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const gridLight = gridTexture('#C7C9C8', '#7E8382', '#AEB2B1');
const gridDark = gridTexture('#9EA3A3', '#5F6566', '#8B9191');
const M = {
  wall: new THREE.MeshStandardMaterial({map: gridLight, roughness: 0.92}),
  floor: new THREE.MeshStandardMaterial({map: gridDark, roughness: 0.95}),
  prop: new THREE.MeshStandardMaterial({color: '#B9BEBF', roughness: 0.8}),
  soft: new THREE.MeshStandardMaterial({color: '#8C9AA6', roughness: 0.95}),
  door: new THREE.MeshStandardMaterial({color: '#8E9BA3', roughness: 0.6}),
  frame: new THREE.MeshStandardMaterial({color: '#5D676D', roughness: 0.7}),
  accent: new THREE.MeshStandardMaterial({color: '#E86A2A', roughness: 0.6}),
  dark: new THREE.MeshStandardMaterial({color: '#3A4246', roughness: 0.8}),
  hull: new THREE.MeshStandardMaterial({color: '#A9B2B5', roughness: 0.55, metalness: 0.1}),
  npc: new THREE.MeshStandardMaterial({color: '#C9AE8E', roughness: 0.7}),
  white: new THREE.MeshStandardMaterial({color: '#EEF0EE', roughness: 0.4}),
  glass: new THREE.MeshStandardMaterial({color: '#A9C7D1', transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false}),
  glassDoor: new THREE.MeshStandardMaterial({color: '#7FA6B4', transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false}),
  water: new THREE.MeshBasicMaterial({color: '#BFE6F5', transparent: true, opacity: 0.35, depthWrite: false}),
  field: new THREE.MeshBasicMaterial({color: '#9BD4FF', transparent: true, opacity: 0.07, depthWrite: false}),
  light: new THREE.MeshBasicMaterial({color: '#F5F7F6'}),
  warm: new THREE.MeshBasicMaterial({color: '#FFD9A8'}),
  path: new THREE.MeshBasicMaterial({color: '#FF8A3D'}),
  coffee: new THREE.MeshBasicMaterial({color: '#3B2416'}),
  facade: new THREE.MeshLambertMaterial({color: '#4A4C52'}),
  plant: new THREE.MeshStandardMaterial({color: '#4F7A52', roughness: 0.9}),
  edge: new THREE.LineBasicMaterial({color: '#4D5557', transparent: true, opacity: 0.55})
};
const MODMAT = {
  burnt: new THREE.MeshStandardMaterial({color: '#4B3B33', roughness: 0.9}),
  fresh: new THREE.MeshStandardMaterial({color: '#D8DEE0', roughness: 0.5}),
  scrap: new THREE.MeshStandardMaterial({color: '#8F8A7E', roughness: 0.85}),
  fuseBurnt: new THREE.MeshStandardMaterial({color: '#2E2622', roughness: 0.9}),
  fuse: new THREE.MeshStandardMaterial({color: '#E9C08D', roughness: 0.5})
};
const IM = {
  plate: new THREE.MeshStandardMaterial({color: '#B8C0C4', metalness: 0.5, roughness: 0.35}),
  copper: new THREE.MeshStandardMaterial({color: '#C9783A', metalness: 0.6, roughness: 0.35}),
  pcb: new THREE.MeshStandardMaterial({color: '#2F6B45', roughness: 0.6}),
  pcb2: new THREE.MeshStandardMaterial({color: '#2E4F7A', roughness: 0.6}),
  cap: new THREE.MeshStandardMaterial({color: '#D9B44A', roughness: 0.5}),
  capOld: new THREE.MeshStandardMaterial({color: '#9C7E3A', roughness: 0.8}),
  igbt: new THREE.MeshStandardMaterial({color: '#2B3135', roughness: 0.5}),
  soot: new THREE.MeshStandardMaterial({color: '#120F0D', roughness: 1}),
  red: new THREE.MeshStandardMaterial({color: '#B23A2E', roughness: 0.6}),
  black: new THREE.MeshStandardMaterial({color: '#1E2225', roughness: 0.6}),
  white: new THREE.MeshStandardMaterial({color: '#E8E6E0', roughness: 0.5}),
  wireR: new THREE.MeshStandardMaterial({color: '#B5473A', roughness: 0.7}),
  wireB: new THREE.MeshStandardMaterial({color: '#4D6E92', roughness: 0.7})
};
const NEON = ['#FF7A2A', '#59D2E0', '#FF5C8A', '#F4F1E8', '#FFB347'].map(c => new THREE.Color(c));

// The city material: lit windows drawn from the world position in the shader,
// the idea of Shamus Young's Pixel City (2009). Below the street it gets darker.
function cityMat(color, glow = 1) {
  const m = new THREE.MeshLambertMaterial({color});
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCP;\nvarying vec3 vCN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 cP = vec4(transformed, 1.0);
vec3 cN = objectNormal;
#ifdef USE_INSTANCING
cP = instanceMatrix * cP;
cN = mat3(instanceMatrix) * cN;
#endif
vCP = (modelMatrix * cP).xyz;
vCN = normalize(mat3(modelMatrix) * cN);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vCP;
varying vec3 vCN;
float cH(vec2 p) { return fract(sin(mod(dot(p, vec2(12.9898, 78.233)), 6283.18)) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 cGlow = vec3(0.0);
diffuseColor.rgb *= 0.13 * clamp(1.0 + (vCP.y - (${GROUND.toFixed(1)})) / 420.0, 0.28, 1.0);
if (abs(vCN.y) < 0.75) {
  float cu = abs(vCN.x) > abs(vCN.z) ? vCP.z : vCP.x;
  vec2 cg = vec2(cu / 3.2, vCP.y / 3.8);
  vec2 cc = floor(cg), cf = fract(cg);
  float cw = step(0.18, cf.x) * step(cf.x, 0.82) * step(0.28, cf.y) * step(cf.y, 0.86);
  float ch = cH(cc + floor(vCP.xz / 61.0) * 17.0);
  // far away a window is smaller than a pixel: fade to the average instead of shimmering
  vec2 fw = fwidth(cg);
  float aa = clamp(1.0 - max(fw.x, fw.y) * 1.5, 0.0, 1.0);
  float cLit = 0.3 + 0.45 * cH(floor(vCP.xz / 700.0) + 3.0), cCool = 0.55 + 0.42 * cH(floor(vCP.xz / 700.0) + 9.0);
  float cwA = mix(0.37, cw, aa), litA = mix(1.0 - cLit, step(cLit, ch), aa);
  diffuseColor.rgb *= 1.0 - 0.5 * cwA;
  // three tiers, each with its own light (Area18, Coruscant, Kowloon): the depths only sparse cold tubes,
  // the plaza warm and dense with a band of shop windows every 60 m, the top cold, far and sparse
  float tLow = step(vCP.y, ${GROUND.toFixed(1)}), tTop = step(${(GROUND + 320).toFixed(1)}, vCP.y), tMid = 1.0 - tLow - tTop;
  vec3 cCol = tLow * vec3(0.45, 0.70, 0.95)
    + tMid * mix(vec3(1.0, 0.70, 0.42), vec3(0.62, 0.86, 1.0), step(cCool + 0.25, ch) * aa)
    + tTop * mix(vec3(0.60, 0.82, 1.0), vec3(1.0, 0.78, 0.50), step(0.92, ch) * aa);
  float cB = tLow * 0.5 * mix(0.15, step(0.85, ch), aa) + tMid * 1.3 + tTop * 0.55 * mix(0.45, step(0.55, ch), aa);
  cGlow = cwA * litA * cCol * cB * ${glow.toFixed(2)} * mix(0.3, 1.0, aa);
  float shop = tMid * step(fract((vCP.y - (${GROUND.toFixed(1)})) / 60.0), 0.055) * step(0.35, cH(floor(vec2(cu / 14.0, vCP.y / 60.0))));
  cGlow += shop * vec3(1.25, 0.78, 0.48) * ${glow.toFixed(2)} * 0.9;
}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cGlow;')
      // below the zero level the city sinks into a warm haze that has no bottom
      .replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.17, 0.11, 0.09), 0.92 * smoothstep(0.0, 1300.0, (${GROUND.toFixed(1)}) - vCP.y));
#include <fog_fragment>`);
  };
  m.customProgramCacheKey = () => 'city-tiers' + glow;
  return m;
}
const CITY = cityMat('#FFFFFF', 1.3);

// A box whose UVs are in metres, so the grid texture shows 1 m squares on every face.
function metricBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  uv.needsUpdate = true;
  return geo;
}

// ---------- the kit: grey modules on a 0.05 m grid, each with a passport ----------
const colliders = [];  // boxes the player collides with
const solids = [];     // meshes that stop the aim
const pickables = [];  // meshes with a passport
const panes = [];      // glass: you see through it, you cannot reach through it
function thing(mesh, data) {
  mesh.userData.thing = data;
  const i = solids.indexOf(mesh);
  if (i >= 0) solids.splice(i, 1);
  if (!pickables.includes(mesh)) pickables.push(mesh);
  return mesh;
}
function addBox(x0, y0, z0, x1, y1, z1, mat, opt = {}) {
  const mesh = new THREE.Mesh(metricBox(x1 - x0, y1 - y0, z1 - z0), mat);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.castShadow = opt.shadow !== false && !mat.transparent;
  mesh.receiveShadow = true;
  if (opt.edges !== false) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), M.edge));
  scene.add(mesh);
  if (!opt.ghost) {
    const c = {min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1), on: true};
    colliders.push(c);
    mesh.userData.collider = c;
  }
  if (mat === M.glass || mat === M.field) panes.push(mesh);
  if (opt.kit) thing(mesh, opt.kit);
  else if (!opt.noPick) solids.push(mesh);
  return mesh;
}
const deco = (x0, y0, z0, x1, y1, z1, mat, opt = {}) => addBox(x0, y0, z0, x1, y1, z1, mat, {ghost: true, noPick: true, ...opt});
const lamp = (x0, z0, x1, z1, y, mat = M.light) => deco(x0, y - 0.04, z0, x1, y, z1, mat, {shadow: false, edges: false});
const glassPane = (x0, y0, z0, x1, y1, z1) => addBox(x0, y0, z0, x1, y1, z1, M.glass, {edges: false, noPick: true});
const solid = (x0, y0, z0, x1, y1, z1) => colliders.push({min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1), on: true});
// A part of the level is built in its own frame, then moved to where it stands in the city.
const markLevel = () => ({n: scene.children.length, c: colliders.length, m: movers.length, d: doors.length, s: sliders.length});
function moveLevel(k, off) {
  for (const o of scene.children.slice(k.n)) o.position.add(off);
  for (const c of colliders.slice(k.c)) { c.min.add(off); c.max.add(off); }
  for (const m of movers.slice(k.m)) { m.at += off.y; m.from += off.y; m.to += off.y; m.foot = [m.foot[0] + off.x, m.foot[1] + off.x, m.foot[2] + off.z, m.foot[3] + off.z]; }
  for (const d of doors.slice(k.d)) { d.base += off[d.axis]; d.bmin.add(off); d.bmax.add(off); }
  for (const s of sliders.slice(k.s)) s.base += off[s.axis];
}
// A box with rooms cut out of it, as a few boxes. From inside a box its faces do not draw,
// so a room inside a facade is seen from within; a hole lets the outside look in.
function carve(box, holes) {
  let out = [box];
  for (const h of holes) {
    const next = [];
    for (const b of out) {
      const [x0, y0, z0, x1, y1, z1] = b;
      if (h[0] >= x1 || h[3] <= x0 || h[1] >= y1 || h[4] <= y0 || h[2] >= z1 || h[5] <= z0) { next.push(b); continue; }
      if (h[0] > x0) next.push([x0, y0, z0, h[0], y1, z1]);
      if (h[3] < x1) next.push([h[3], y0, z0, x1, y1, z1]);
      const ax0 = Math.max(x0, h[0]), ax1 = Math.min(x1, h[3]);
      if (h[1] > y0) next.push([ax0, y0, z0, ax1, h[1], z1]);
      if (h[4] < y1) next.push([ax0, h[4], z0, ax1, y1, z1]);
      const ay0 = Math.max(y0, h[1]), ay1 = Math.min(y1, h[4]);
      if (h[2] > z0) next.push([ax0, ay0, z0, ax1, ay1, h[2]]);
      if (h[5] < z1) next.push([ax0, ay0, h[5], ax1, ay1, z1]);
    }
    out = next;
  }
  return out;
}
const FLOORP = {name: 'Плита пола', code: 'FP-1 v1', facts: [['Шаг сетки', '1 м, деления 25 см']]};
function label(text, x, y, z, size = 0.22, color = '#2B3033') {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = '600 64px "IBM Plex Sans", Arial, sans-serif';
  const w = Math.ceil(g.measureText(text).width) + 24;
  c.width = w; c.height = 84;
  g.font = '600 64px "IBM Plex Sans", Arial, sans-serif';
  g.fillStyle = color; g.textBaseline = 'middle';
  g.fillText(text, 12, 44);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, transparent: true}));
  s.scale.set(size * w / 84, size, 1);
  s.position.set(x, y, z);
  scene.add(s);
  return s;
}
// A mirror stands in as a polished panel: real reflections drew the scene twice.
const MIRROR = new THREE.MeshStandardMaterial({color: '#C9D3D8', metalness: 0.6, roughness: 0.18});
function mirror(w, h, x, y, z, yaw, data) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MIRROR);
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  scene.add(m);
  thing(m, data);
  return m;
}

// ---------- things that move up and down: the lift cabin and the booth floor ----------
const movers = [];
function makeMover(at, foot) { const m = {at, from: at, to: at, t: 1, dur: 1, moving: false, items: [], foot, done: null}; movers.push(m); return m; }
function mount(m, obj, c) { m.items.push({obj, c}); }
function sendMover(m, to, dur, done) { Object.assign(m, {from: m.at, to, t: 0, dur, moving: true, done}); }
const onFoot = (m, x, z, pad = 0) => x > m.foot[0] + pad && x < m.foot[1] - pad && z > m.foot[2] + pad && z < m.foot[3] - pad;
function updateMovers(dt) {
  for (const m of movers) {
    if (!m.moving) continue;
    m.t = Math.min(1, m.t + dt / m.dur);
    const y = m.from + (m.to - m.from) * smooth(m.t), dy = y - m.at;
    for (const it of m.items) {
      if (it.obj) it.obj.position.y += dy;
      if (it.c) { it.c.min.y += dy; it.c.max.y += dy; }
    }
    if (onFoot(m, P.pos.x, P.pos.z) && P.pos.y > m.at - 0.4 && P.pos.y < m.at + 4.5) P.pos.y += dy;
    m.at = y;
    if (m.t >= 1) { m.moving = false; const d = m.done; m.done = null; if (d) d(); }
  }
}

// ---------- doors: they slide into the wall when someone comes near ----------
const doors = [];
function addDoor(x0, y0, z0, x1, y1, z1, axis, slide, data, opt = {}) {
  const mesh = addBox(x0, y0, z0, x1, y1, z1, opt.mat || M.door, {noPick: true});
  thing(mesh, data);
  const c = mesh.userData.collider;
  const d = {mesh, c, axis, slide, base: mesh.position[axis], bmin: c.min.clone(), bmax: c.max.clone(), t: 0, locked: opt.locked || false, when: opt.when || null};
  doors.push(d);
  return d;
}
function updateDoors(dt) {
  for (const d of doors) {
    const cx = (d.bmin.x + d.bmax.x) / 2, cz = (d.bmin.z + d.bmax.z) / 2, y0 = d.bmin.y;
    const near = (x, y, z) => Math.hypot(x - cx, z - cz) < 1.8 && Math.abs(y - y0) < 1.5;
    const locked = typeof d.locked === 'function' ? d.locked() : d.locked;
    let want = (!locked && near(P.pos.x, P.pos.y, P.pos.z)) || (mech && near(mech.pos.x, RF, mech.pos.z));
    if (d.when && !d.when()) want = false;
    if (overlaps(P.pos.x, P.pos.y, P.pos.z, {on: true, min: d.bmin, max: d.bmax})) want = true;
    const target = want ? 1 : 0;
    d.t += Math.sign(target - d.t) * Math.min(Math.abs(target - d.t), dt * 2.4);
    d.mesh.position[d.axis] = d.base + smooth(d.t) * d.slide;
    d.c.on = d.t < 0.6;
  }
}
// Panels, cabinet doors and the like: E slides them open and shut.
const sliders = [];
function slider(mesh, axis, dist, data, opt = {}) {
  const s = {mesh, axis, dist, base: mesh.position[axis], t: 0, open: false};
  sliders.push(s);
  if (data) thing(mesh, {...data, hint: () => s.open ? 'E — закрыть' : 'E — открыть', use: () => toggleSlider(s)});
  return s;
}
function toggleSlider(s) { s.open = !s.open; }
function updateSliders(dt) {
  for (const s of sliders) {
    s.t += Math.sign((s.open ? 1 : 0) - s.t) * Math.min(Math.abs((s.open ? 1 : 0) - s.t), dt * 2.2);
    s.mesh.position[s.axis] = s.base + smooth(s.t) * s.dist;
  }
}

// ---------- the story state: one evening ----------
const S = {slot: 'burnt', fuse: 'fuseBurnt', order: null, belt: null, plat: 'up', scrap: 'locked', scrapT: 0, hacked: false, way: null, clock: 0, idle: 0,
  marks: {}, flight: null, seenShip: false, seenCity: false, ended: false, shutters: false, shutT: 0, lights: true, screen: false, suit: false, fridge: false, coffee: null, shower: 0, sink: 0, drank: false};
const fixed = () => (S.slot === 'fresh' || S.slot === 'scrap') && S.fuse === 'new';
let held = null, mech = null;
// The world of the day in the core (ADR 0030): the money, the modules and fuses, the eyes.
let day = null, dayTicks = 0;
Object.defineProperty(S, 'wallet', {get: () => day ? day.wallet : 600});
function setNote(text) { if (dev) dev.task(text); }
// Timing of the route: the first time each point is passed, for the end card.
function mark(k) { if (S.marks[k] === undefined) S.marks[k] = S.clock; }

// ========== THE LEVEL ==========
// x runs east, z north (out of the hab's window), y up.
// Our tower is built in the hab's frame (its north face is z = 0.25), then moved by HOME.
const habMark = markLevel();

// ---------- the hab: 6.4 × 8.4 m, ceiling 3 m ----------
const HAB = {x0: 40, x1: 46.4, z0: -8.4, z1: 0};
addBox(39.8, -0.2, -8.6, 46.6, 0, 0.2, M.floor, {kit: FLOORP});
addBox(39.8, 3.0, -8.6, 46.6, 3.2, 0.2, M.wall);
addBox(39.8, 0, -8.4, 40, 3, 0.2, M.wall);
addBox(46.4, 0, -8.4, 46.6, 3, 0.2, M.wall);
const WIN = {x0: 40.5, x1: 45.9, y0: 0.45, y1: 2.75};
addBox(39.8, 0, 0, 46.6, WIN.y0, 0.2, M.wall);
addBox(39.8, WIN.y1, 0, 46.6, 3, 0.2, M.wall);
addBox(39.8, WIN.y0, 0, WIN.x0, WIN.y1, 0.2, M.wall);
addBox(WIN.x1, WIN.y0, 0, 46.6, WIN.y1, 0.2, M.wall);
for (const x of [42.3, 44.1]) deco(x - 0.04, WIN.y0, 0.02, x + 0.04, WIN.y1, 0.18, M.frame);
glassPane(WIN.x0, WIN.y0, 0.08, WIN.x1, WIN.y1, 0.12);
// shutters: six slats that roll up into the ceiling
const SHUT = {name: 'Жалюзи', code: 'SH-6 v1', facts: [['Окно', '5,4 × 2,3 м'], ['Вид', 'на север, к космопорту, 560 м над нулевым уровнем']],
  hint: () => S.shutters ? 'E — закрыть жалюзи' : 'E — открыть жалюзи', use: () => { S.shutters = !S.shutters; if (S.shutters && !S.seenCity) { S.seenCity = true; setTimeout(() => toast('Город.', 2500), 1800); } }};
const slats = [];
for (let i = 0; i < 6; i++) {
  const y0 = WIN.y0 + i * (WIN.y1 - WIN.y0) / 6, y1 = y0 + (WIN.y1 - WIN.y0) / 6;
  slats.push(deco(WIN.x0, y0, -0.09, WIN.x1, y1 - 0.01, -0.03, M.soft, {kit: SHUT}));
}
addBox(40.0, 1.05, -1.35, 40.05, 1.3, -1.15, M.accent, {ghost: true, kit: {...SHUT, name: 'Выключатель жалюзи', code: 'у кровати'}});
// the wall with the door to the corridor
addBox(39.8, 0, -8.6, 41.4, 3, -8.4, M.wall);
addBox(42.4, 0, -8.6, 46.6, 3, -8.4, M.wall);
addBox(41.4, 2.1, -8.6, 42.4, 3, -8.4, M.wall);
deco(41.4, 2.16, -8.4, 42.4, 2.22, -8.36, M.path, {edges: false, shadow: false});
addDoor(41.4, 0, -8.55, 42.4, 2.1, -8.45, 'x', 1.0, {name: 'Дверь хаба', code: 'D-100 · хаб 1207', facts: [['Проём', '1,0 × 2,1 м'], ['Открывается', 'сама, когда вы рядом']]});
// the bed, by the window
const BED = {name: 'Кровать', code: 'BD-2 v1', facts: [['Размер', '1,6 × 2,2 м'], ['Зачем', 'здесь вы входите в игру и выходите из неё']], hint: () => 'E — лечь', use: () => toast('Здесь персонаж спит, пока вас нет в игре. Каждый день начинается отсюда.')};
addBox(40, 0, -3.3, 42.2, 0.5, -1.7, M.prop, {kit: BED});
deco(40.05, 0.5, -3.25, 42.1, 0.6, -1.75, M.soft, {kit: BED});
deco(40.1, 0.6, -3.1, 40.6, 0.72, -1.9, M.white, {kit: BED});
addBox(40, 0, -1.6, 40.5, 0.55, -1.1, M.prop, {kit: {name: 'Тумбочка', code: 'NS-1', facts: []}});
deco(40.15, 0.55, -1.45, 40.35, 0.8, -1.25, M.warm, {edges: false, shadow: false});
// the room light
const roomLight = new THREE.PointLight('#FFD9B0', 2.2, 11, 1.4);
roomLight.position.set(43.2, 2.6, -4.2);
scene.add(roomLight);
const habLamps = [lamp(41, -5.6, 45.4, -5.4, 3.0), lamp(41, -2.8, 45.4, -2.6, 3.0)];
addBox(40.95, 1.1, -8.4, 41.2, 1.35, -8.36, M.accent, {ghost: true, kit: {name: 'Выключатель света', code: 'у двери', facts: [],
  hint: () => S.lights ? 'E — выключить свет' : 'E — включить свет', use: () => setLights(!S.lights)}});
function setLights(on) { S.lights = on; roomLight.intensity = on ? 2.2 : 0; for (const l of habLamps) l.material = on ? M.light : M.dark; }
// the kitchen along the east wall: counter, coffee machine, cabinets, fridge
addBox(45.75, 0, -4.6, 46.4, 0.92, -1.2, M.prop, {kit: {name: 'Кухонная стойка', code: 'KC-3 v1', facts: [['Длина', '3,4 м'], ['Высота', '0,92 м']]}});
const COFFEE = {name: 'Кофемашина', code: 'CM-1', facts: () => [['Чашка', S.coffee ? (S.coffee.fill < 1 ? 'наливается' : 'готова') : 'нет']],
  hint: () => S.coffee ? (S.coffee.fill < 1 ? 'Наливается…' : '') : 'E — налить кофе', use: () => pourCoffee()};
addBox(46.0, 0.92, -2.45, 46.38, 1.38, -1.95, M.dark, {kit: COFFEE});
deco(45.92, 1.22, -2.26, 46.02, 1.3, -2.14, M.frame, {kit: COFFEE});
const coffeeStream = deco(45.955, 1.0, -2.215, 45.985, 1.22, -2.185, M.coffee, {edges: false, shadow: false});
coffeeStream.visible = false;
const CAB = {name: 'Шкафчик кухни', code: 'KW-1', facts: [['Внутри', 'чашки, еда, мелочи']]};
deco(46.36, 1.55, -4.4, 46.4, 2.25, -1.4, M.prop);
deco(46.02, 2.21, -4.4, 46.4, 2.25, -1.4, M.prop);
deco(46.02, 1.55, -4.4, 46.4, 1.59, -1.4, M.prop);
for (let i = 0; i < 3; i++) {
  const z0 = -4.4 + i, door = deco(45.98, 1.56, z0 + 0.02, 46.02, 2.24, z0 + 0.98, M.white, {});
  slider(door, 'y', 0.66, CAB);
  for (let k = 0; k < 3; k++) deco(46.1, 1.59, z0 + 0.2 + k * 0.25, 46.2, 1.72, z0 + 0.32 + k * 0.25, k % 2 ? M.accent : M.white);
}
// the fridge: hollow, so its shelves show when the door swings open
for (const b of [[46.36, 0, -5.6, 46.4, 2.0, -4.75], [45.7, 1.96, -5.6, 46.4, 2.0, -4.75], [45.7, 0, -5.6, 46.4, 0.05, -4.75], [45.7, 0, -5.6, 46.4, 2.0, -5.56], [45.7, 0, -4.79, 46.4, 2.0, -4.75], [45.7, 1.0, -5.56, 46.36, 1.03, -4.79]]) deco(...b, M.white, {edges: false});
solid(45.7, 0, -5.6, 46.4, 2.0, -4.75);
const fridgeDoor = new THREE.Group();
fridgeDoor.position.set(45.68, 0, -4.76);
scene.add(fridgeDoor);
{
  const d = new THREE.Mesh(metricBox(0.04, 1.98, 0.84), M.white);
  d.position.set(0, 1.0, -0.42);
  d.castShadow = true;
  d.add(new THREE.LineSegments(new THREE.EdgesGeometry(d.geometry), M.edge));
  fridgeDoor.add(d);
  thing(d, {name: 'Холодильник', code: 'FR-1', facts: [['Объём', '240 л']], hint: () => S.fridge ? 'E — закрыть' : 'E — открыть', use: () => { S.fridge = !S.fridge; }});
  deco(46.3, 1.7, -5.5, 46.34, 1.9, -4.85, M.warm, {edges: false, shadow: false});
  for (let k = 0; k < 5; k++) deco(45.9 + (k % 2) * 0.15, 1.03 + (k > 2 ? 0 : 0), -5.45 + k * 0.13, 46.0 + (k % 2) * 0.15, 1.3 + (k % 2) * 0.08, -5.35 + k * 0.13, k % 2 ? M.accent : M.glassDoor);
}
// the hygiene cell: toilet, shower, sink with a mirror
addBox(43.4, 0, -8.4, 43.6, 3, -5.8, M.wall);
addBox(43.6, 0, -6.0, 44.0, 3, -5.8, M.wall);
addBox(44.9, 0, -6.0, 46.4, 3, -5.8, M.wall);
addBox(44.0, 2.1, -6.0, 44.9, 3, -5.8, M.wall);
addDoor(44.0, 0, -5.95, 44.9, 2.1, -5.85, 'x', 0.9, {name: 'Дверь санблока', code: 'D-90', facts: [['Внутри', 'туалет, душ, умывальник']]});
lamp(44.2, -7.4, 45.8, -7.2, 3.0);
const WC = {name: 'Туалет', code: 'WC-1', facts: [], hint: () => 'E — воспользоваться', use: () => fadeOut('Готово. Ночь продолжается.')};
addBox(45.8, 0, -6.9, 46.4, 0.45, -6.35, M.white, {kit: WC});
deco(46.25, 0.45, -6.9, 46.4, 0.9, -6.35, M.white, {kit: WC});
const SHOWER = {name: 'Душ', code: 'SW-1', facts: [['Кабина', '1,3 × 1,3 м']], hint: () => S.shower > 0 ? 'E — выключить воду' : 'E — включить воду', use: () => { S.shower = S.shower > 0 ? 0 : 9; }};
deco(43.6, 0, -8.4, 44.9, 0.05, -7.1, M.white, {kit: SHOWER});
deco(44.1, 2.25, -7.85, 44.4, 2.32, -7.55, M.frame, {kit: SHOWER});
deco(43.6, 0.05, -7.12, 44.5, 2.2, -7.08, M.glassDoor, {edges: false, kit: SHOWER});
const showerWater = deco(44.16, 0.05, -7.8, 44.34, 2.25, -7.6, M.water, {edges: false, shadow: false});
showerWater.visible = false;
const SINK = {name: 'Умывальник', code: 'SK-1', facts: [], hint: () => 'E — умыться', use: () => { S.sink = 2.5; }};
addBox(45.95, 0.8, -8.0, 46.4, 0.9, -7.3, M.white, {kit: SINK});
const sinkWater = deco(46.12, 0.9, -7.68, 46.16, 1.15, -7.62, M.water, {edges: false, shadow: false});
sinkWater.visible = false;
mirror(0.7, 0.9, 46.37, 1.65, -7.65, -Math.PI / 2, {name: 'Зеркало', code: 'MR-1', facts: [['Размер', '0,7 × 0,9 м']], src: 'В сером прототипе зеркало — полированная панель, без отражений.'});
// the wardrobe with the work suit
deco(40, 0, -8.2, 40.05, 2.2, -6.4, M.prop);
deco(40, 2.15, -8.2, 40.65, 2.2, -6.4, M.prop);
deco(40, 0, -8.2, 40.65, 2.2, -8.15, M.prop);
deco(40, 0, -6.45, 40.65, 2.2, -6.4, M.prop);
solid(40, 0, -8.2, 40.65, 2.2, -6.4);
const suit = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.2, 6, 12), M.dark);
suit.position.set(40.32, 1.1, -7.65);
scene.add(suit);
const wardrobe = slider(deco(40.66, 0.02, -8.18, 40.7, 2.18, -6.42, M.white), 'z', 1.0, {name: 'Шкаф', code: 'WR-2', facts: [['Внутри', 'рабочий скафандр']]});
thing(suit, {name: 'Рабочий скафандр', code: 'SU-2', facts: [['Роль', 'снаряжение задаёт роль']], hint: () => wardrobe.open ? 'E — надеть' : '', use: () => { if (!wardrobe.open) return; suit.visible = false; pickables.splice(pickables.indexOf(suit), 1); S.suit = true; toast('Рабочий скафандр надет. В нём ходят в цех.'); }});
// the wall screen: city news and the message from the workshop
const screenCanvas = document.createElement('canvas');
screenCanvas.width = 512; screenCanvas.height = 288;
const screenTex = new THREE.CanvasTexture(screenCanvas);
screenTex.colorSpace = THREE.SRGBColorSpace;
function drawScreen(on) {
  const g = screenCanvas.getContext('2d');
  g.fillStyle = on ? '#12202B' : '#0A0D10';
  g.fillRect(0, 0, 512, 288);
  if (on) {
    g.fillStyle = '#F08A4B'; g.font = '600 30px "IBM Plex Sans", Arial'; g.fillText('КАНАЛ ГОРОДА', 24, 46);
    g.fillStyle = '#E8EEF2'; g.font = '400 22px "IBM Plex Sans", Arial';
    ['Подъёмник: окно к станции открыто до 23:40', 'Метро до космопорта: 70 с, по посадке', 'Воздушный коридор 4 перегружен'].forEach((t, i) => g.fillText(t, 24, 92 + i * 34));
    g.fillStyle = '#6DB3C0'; g.font = '600 22px "IBM Plex Sans", Arial';
    g.fillText('Почта · космопорт: ваш «Стриж» в Ангаре Т-3, наряд 12-0417', 24, 250);
  }
  screenTex.needsUpdate = true;
}
drawScreen(false);
{
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({map: screenTex}));
  s.position.set(40.02, 1.55, -4.4);
  s.rotation.y = Math.PI / 2;
  scene.add(s);
  thing(s, {name: 'Экран', code: 'TV-16', facts: [['Диагональ', '1,8 м']], hint: () => S.screen ? 'E — выключить' : 'E — включить', use: () => { S.screen = !S.screen; drawScreen(S.screen); }});
}
// a small table with a model of our ship
addBox(42.6, 0.7, -3.9, 43.5, 0.75, -3.0, M.prop, {kit: {name: 'Столик', code: 'TB-1', facts: []}});
deco(43.0, 0, -3.5, 43.1, 0.7, -3.4, M.frame);
deco(42.85, 0.75, -3.52, 43.25, 0.82, -3.38, M.hull, {kit: {name: 'Модель корабля', code: 'S-12 · масштаб 1 : 50', facts: [['Это', 'ваш корабль, только маленький']]}});
deco(43.15, 0.75, -3.5, 43.2, 0.79, -3.4, M.glassDoor, {edges: false});
const inHab = () => { const x = P.pos.x - HOME.x, z = P.pos.z - HOME.z; return x > HAB.x0 - 0.5 && x < HAB.x1 + 0.5 && z > HAB.z0 - 0.5 && z < HAB.z1 && Math.abs(P.pos.y - HOME.y) < 1; };

// ---------- the corridor of our floor, to the lift ----------
addBox(40.6, -0.2, -31.2, 44.4, 0, -8.6, M.floor, {kit: FLOORP});
addBox(44.4, -0.2, -31.2, 56, 0, -27.4, M.floor, {kit: FLOORP});
addBox(40.6, 3, -31.2, 44.4, 3.2, -8.4, M.wall);
addBox(44.4, 3, -31.2, 56, 3.2, -27.4, M.wall);
addBox(40.6, 0, -31.2, 40.8, 3, -8.6, M.wall);
addBox(44.2, 0, -27.6, 44.4, 3, -8.6, M.wall);
addBox(44.4, 0, -27.6, 55.8, 3, -27.4, M.wall);
addBox(40.6, 0, -31.4, 55.8, 3, -31.2, M.wall);
for (const [x0, z0, x1, z1, n] of [[40.8, -13.5, 40.83, -12.5, 1205], [40.8, -19.5, 40.83, -18.5, 1203], [44.17, -15.5, 44.2, -14.5, 1206], [44.17, -22.5, 44.2, -21.5, 1204], [48, -27.63, 49, -27.6, 1208], [51, -31.2, 52, -31.17, 1210]]) {
  deco(x0, 0, z0, x1, 2.1, z1, M.door, {kit: {name: 'Дверь соседей', code: 'D-100 · хаб ' + n, facts: [['Доступ', 'заперто: чужой хаб']]}});
}
for (let z = -28; z < -9; z += 5) lamp(42.3, z, 42.7, z + 2, 3);
lamp(46, -29.5, 54, -29.1, 3);
label('Лифт · транспортный узел и метро', 55.7, 2.55, -29.3, 0.15);
// the level number at every lift and platform, large, so the depth is felt (Coruscant's level 1313)
label('УРОВЕНЬ 160', 55.7, 3.25, -29.3, 0.42, '#FFB347');
label('Лифт · узел и метро →', 42.5, 2.6, -11, 0.15);

// ---------- the terrace under the hab window: our tower steps out 14 m lower ----------
{
  const T = -14, who = (name, job) => ({name, code: 'NPC · терраса', facts: [['Занят', job]], src: 'Статичный NPC: стоит на месте и занят своим делом.'});
  for (const [x0, x1] of [[-18, -6], [0, 12], [30, 38], [46, 54]]) {
    deco(x0, T, 9, x1, T + 0.8, 14.5, M.prop, {kit: {name: 'Сад на террасе', code: 'терраса', facts: [['Это', 'сад жильцов башни']]}});
    deco(x0 + 0.3, T + 0.8, 9.3, x1 - 0.3, T + 1.6, 14.2, M.soft, {edges: false});
  }
  for (const [x, z] of [[-12, 3], [2, 5], [50, 4]]) deco(x, T, z, x + 3.2, T + 2.2, z + 2.4, M.frame, {kit: {name: 'Вентиляция', code: 'HV-40', facts: [['Гонит', 'воздух всей башни']]}});
  deco(-20, T, 15.6, 56, T + 1.1, 16, M.frame, {edges: false});
  deco(-20, T + 1.1, 15.7, 56, T + 1.25, 15.9, M.warm, {edges: false, shadow: false});
  deco(16, T, 2, 28, T + 0.1, 12, M.dark, {edges: false});
  for (const [a, b, c, d] of [[16, 2, 28, 2.3], [16, 11.7, 28, 12], [16, 2, 16.3, 12], [27.7, 2, 28, 12]]) deco(a, T + 0.1, b, c, T + 0.13, d, M.path, {edges: false, shadow: false});
  deco(19.5, T + 0.6, 4.5, 22.1, T + 1.8, 10.5, M.accent, {kit: {name: 'Аэрокар соседа', code: 'AC-6', facts: [['Размер', '2,6 × 6 м']]}});
  deco(19.9, T + 1.8, 6.5, 21.7, T + 2.5, 8.5, M.glassDoor, {edges: false});
  npc(8, 7, Math.PI + 0.4, who('Сосед', 'смотрит на город'), false, T);
  npc(40, 12, 0.3, who('Соседка', 'говорит по связи'), false, T);
}

// ---------- the outside lift: a glass cabin on the east face, 240 m down to the transport hub ----------
const tlift = makeMover(0, [56.2, 59.8, -31.0, -27.6]);
const tliftAt = y => () => !tlift.moving && Math.abs(tlift.at - (HOME.y + y)) < 0.01;
const TLIFTP = {name: 'Пульт лифта', code: 'LF-24', facts: [['Ход', '240 м, по наружной стене'], ['Кабина', '3,6 × 3,4 м, стекло с трёх сторон']],
  hint: () => tlift.moving ? 'Едем…' : (tlift.at > HOME.y + HUB / 2 ? 'E — вниз, транспортный узел и метро' : 'E — вверх, жилой этаж'), use: () => rideTower()};
const TLDOOR = {name: 'Дверь лифта', code: 'LD-140 v1', facts: [['Проём', '1,4 × 2,2 м'], ['Открывается', 'когда кабина на этаже']]};
{
  const f = addBox(56.2, -0.2, -31.0, 59.8, 0, -27.6, M.floor, {kit: {name: 'Кабина лифта', code: 'LF-24', facts: [['Пол', '3,6 × 3,4 м']]}});
  mount(tlift, f, f.userData.collider);
  mount(tlift, deco(56.2, 2.8, -31.0, 59.8, 2.95, -27.6, M.frame));
  mount(tlift, lamp(57, -29.5, 59, -29.1, 2.8));
  for (const b of [[59.7, 0, -31.0, 59.8, 2.8, -27.6], [56.2, 0, -27.7, 59.8, 2.8, -27.6], [56.2, 0, -31.0, 59.8, 2.8, -30.9]]) {
    const gp = glassPane(...b);
    mount(tlift, gp, gp.userData.collider);
  }
  for (const [x, z] of [[59.75, -30.95], [59.75, -27.65]]) mount(tlift, deco(x - 0.05, 0, z - 0.05, x + 0.05, 2.8, z + 0.05, M.frame));
  mount(tlift, deco(56.2, 0.95, -30.95, 59.8, 1.0, -30.9, M.frame));
  mount(tlift, deco(59.7, 0.95, -31.0, 59.75, 1.0, -27.6, M.frame));
  mount(tlift, deco(56.2, -0.6, -31.0, 59.8, -0.2, -27.6, M.dark));
  mount(tlift, addBox(56.25, 0.95, -28.1, 56.45, 1.45, -27.75, M.accent, {ghost: true, kit: TLIFTP}));
  // the rails on the facade, from the hub to above the hab
  for (const z of [-31.6, -27.4]) deco(56, HUB - 1, z - 0.2, 56.6, 6, z + 0.2, M.frame, {shadow: false});
  deco(56, 3.6, -31.8, 60.4, 4.0, -26.8, M.frame);
  for (const y of [0, HUB]) {
    addBox(55.8, y, -31.4, 56, y + 3.2, -30.0, M.wall);
    addBox(55.8, y, -28.6, 56, y + 3.2, -27.2, M.wall);
    addBox(55.8, y + 2.2, -30.0, 56, y + 3.2, -28.6, M.wall);
    deco(55.72, y + 2.3, -30.0, 55.78, y + 2.38, -28.6, M.path, {edges: false, shadow: false});
    addDoor(55.85, y, -30.0, 55.95, y + 2.2, -28.6, 'z', -1.4, TLDOOR, {when: tliftAt(y)});
    deco(55.76, y + 1.1, -28.35, 55.8, y + 1.3, -28.15, M.accent, {kit: {name: 'Вызов лифта', code: y ? 'транспортный узел' : 'жилой этаж', facts: [], hint: () => 'E — вызвать лифт', use: () => callTower(y)}});
  }
}

// ---------- the transport hub in the middle of our tower: two platforms, the metro to the spaceport ----------
{
  const Y = HUB, who = (name, job) => ({name, code: 'NPC · узел башни', facts: [['Занят', job]], src: 'Статичный NPC: стоит на месте и занят своим делом.'});
  addBox(43.9, Y - 0.3, -64, 55.8, Y, -12, M.floor, {kit: FLOORP});
  addBox(32, Y - 0.3, -64, 38.6, Y, -12, M.floor, {kit: FLOORP});
  addBox(38.6, Y - 1.7, -64, 43.9, Y - 1.4, -12, M.dark);
  addBox(26, Y - 1.7, -64, 32, Y - 1.4, -12, M.dark);
  for (const [x0, x1] of [[43.8, 43.9], [38.6, 38.7], [31.9, 32]]) addBox(x0, Y - 1.4, -64, x1, Y - 0.3, -12, M.wall);
  for (const x of [41.2, 42.8, 28.2, 29.8]) deco(x - 0.08, Y - 1.4, -64, x + 0.08, Y - 1.25, -12, M.frame, {edges: false});
  addBox(25.8, Y - 1.7, -61, 26, Y + 10, -12, M.wall);
  addBox(25.8, Y + 3.5, -64, 26, Y + 10, -61, M.wall);   // over the door to the plaza
  addBox(25.8, Y - 1.7, -64, 26, Y - 0.3, -61, M.wall);
  addBox(25.8, Y - 1.7, -64.2, 56, Y + 10, -64, M.wall);
  addBox(55.8, Y, -64, 56, Y + 10, -31.4, M.wall);
  addBox(55.8, Y, -27.2, 56, Y + 10, -12, M.wall);
  addBox(55.8, Y + 3.2, -31.4, 56, Y + 10, -27.2, M.wall);
  addBox(25.8, Y - 1.7, -12, 39.2, Y + 10, -11.8, M.wall);
  addBox(44.8, Y - 1.7, -12, 56, Y + 10, -11.8, M.wall);
  addBox(39.2, Y + 3.8, -12, 44.8, Y + 10, -11.8, M.wall);
  addBox(25.8, Y + 10, -64.2, 56, Y + 10.2, -11.8, M.wall);
  for (let z = -60; z < -14; z += 6) { lamp(46, z, 54, z + 0.4, Y + 10); lamp(33, z, 37.5, z + 0.4, Y + 10); }
  // the tunnel to the north face: the line leaves the tower and runs over the city
  addBox(39.2, Y - 1.9, -11.8, 44.8, Y - 1.7, 16.2, M.dark);
  addBox(39.2, Y - 1.7, -11.8, 39.4, Y + 3.8, 16.2, M.wall);
  addBox(44.6, Y - 1.7, -11.8, 44.8, Y + 3.8, 16.2, M.wall);
  addBox(39.2, Y + 3.6, -11.8, 44.8, Y + 3.8, 16.2, M.wall);
  for (let z = -10; z < 15; z += 4) for (const x of [39.4, 44.55]) deco(x, Y + 0.6, z, x + 0.05, Y + 0.8, z + 2, M.path, {edges: false, shadow: false});
  // platform screen doors: they open only where the car stands with its doors open
  const trainHere = () => train.state === 'stop' && train.open > 0.9 && train.s < 1;
  const PSD = {name: 'Дверь платформы', code: 'PSD-1', facts: [['Открывается', 'когда поезд стоит и его двери открыты']]};
  // the south end of track 1 is never reached by the car (its tail stops at −50): the way to the plaza crosses there
  for (const [a, b] of [[-61, -44.0], [-42.4, -33.6], [-32.0, -12]]) { glassPane(43.95, Y, a, 44.05, Y + 2.0, b); deco(43.92, Y + 2.0, a, 44.08, Y + 2.15, b, M.frame); }
  for (const z0 of [-44.0, -33.6]) addDoor(43.95, Y, z0, 44.05, Y + 2.0, z0 + 1.6, 'z', -1.5, PSD, {when: trainHere, mat: M.glassDoor});
  glassPane(38.55, Y, -61, 38.65, Y + 2.0, -12);
  // the way to the car, lit: from the lift door along the platform
  deco(44.2, Y + 0.005, -62, 44.5, Y + 0.02, -14, M.path, {edges: false, shadow: false});
  deco(44.7, Y + 0.005, -29.6, 55.6, Y + 0.02, -29.0, M.path, {edges: false, shadow: false});
  deco(44.7, Y + 0.005, -43.4, 45.3, Y + 0.02, -29.6, M.path, {edges: false, shadow: false});
  label('Платформа 1 · метро до космопорта', 49, Y + 6.2, -40, 0.55, '#F3F1EC');
  label('Платформа 2 · центр города · ремонт пути', 35, Y + 6.2, -40, 0.45, '#B7C2CA');
  label('Лифт · жилые этажи', 54.6, Y + 3, -29.3, 0.25, '#F3F1EC');
  label('УРОВЕНЬ 91', 54.6, Y + 4.3, -29.3, 0.6, '#FFB347');
  // the departures board
  const bc = document.createElement('canvas');
  bc.width = 768; bc.height = 224;
  {
    const g = bc.getContext('2d');
    g.fillStyle = '#0C141B'; g.fillRect(0, 0, 768, 224);
    g.fillStyle = '#F08A4B'; g.font = '600 34px "IBM Plex Sans", Arial'; g.fillText('ОТПРАВЛЕНИЕ', 24, 48);
    g.font = '400 28px "IBM Plex Sans", Arial';
    [['Космопорт · ремонтные цеха', 'платф. 1 · по посадке', '#E8EEF2'], ['Центр города', 'платф. 2 · нет поездов', '#7D8B96'], ['Литейный', 'с пересадкой в центре', '#7D8B96']].forEach(([a, b, c], i) => { g.fillStyle = c; g.fillText(a, 24, 100 + i * 42); g.fillText(b, 430, 100 + i * 42); });
  }
  const bt = new THREE.CanvasTexture(bc);
  bt.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.75), new THREE.MeshBasicMaterial({map: bt}));
  board.position.set(55.7, Y + 4.6, -40);
  board.rotation.y = -Math.PI / 2;
  scene.add(board);
  thing(board, {name: 'Табло', code: 'узел башни', facts: [['Линия 1', 'наша башня — космопорт, 2 км, 70 с']]});
  for (const z of [-56, -48, -22, -16]) addBox(50, Y, z, 50.8, Y + 10, z + 0.8, M.wall);
  addBox(52.5, Y, -56, 54.5, Y + 0.45, -50, M.prop, {kit: {name: 'Скамья', code: 'BN-6', facts: []}});
  addBox(52.5, Y, -24, 54.5, Y + 0.45, -18, M.prop, {kit: {name: 'Скамья', code: 'BN-6', facts: []}});
  addBox(46, Y, -20, 49, Y + 2.6, -16, M.prop, {kit: {name: 'Киоск', code: 'узел башни', facts: [['Продаёт', 'кофе, лапшу, проездные']]}});
  deco(46, Y + 2.6, -20.2, 49, Y + 3.1, -15.8, M.warm, {edges: false, shadow: false});
  // a train of line 2 waits in the depot track
  addBox(27.2, Y - 0.9, -60, 30.8, Y + 0.9, -30, M.hull, {kit: {name: 'Поезд линии 2', code: 'MT-30', facts: [['Сейчас', 'стоит, путь в ремонте']]}});
  deco(27.25, Y + 0.9, -60, 30.75, Y + 2.5, -30, M.glassDoor, {edges: false});
  deco(27.2, Y + 2.5, -60, 30.8, Y + 2.8, -30, M.hull);
  deco(28.8, Y + 2.4, -59, 29.2, Y + 2.48, -31, M.warm, {edges: false, shadow: false});
  // people for scale
  for (const [x, z, yaw, job] of [[47, -50, 1.57, 'ждёт поезд'], [48.6, -47.5, 1.9, 'ждёт поезд'], [53, -52, -1.57, 'читает табло'], [46.5, -36, 1.57, 'ждёт поезд'], [49, -24, 3.1, 'стоит в очереди к киоску'], [51.5, -40, 0.4, 'говорит по связи'], [53.6, -20, -2, 'пьёт кофе'], [35, -50, 1.57, 'ждёт поезд, которого не будет'], [36, -30, 1.3, 'смотрит на ремонт пути'], [34, -20, 0, 'идёт к лифту']]) npc(x, z, yaw, who('Житель башни', job), true, Y);
}
// ---------- the plaza of level 91 (the tactile slice, wave 3; ADR 0035, «Not yet») ----------
// The top of the plaza tier: from platform 1 across both tracks at their south end, through a passage of
// 46 m in the tower, out onto a deck of 38 × 30 m on the west face, 320 m over the zero level: kiosks
// with lit fronts, benches to the view, people walking. Lit by its own glowing things, no new lamps.
const plazaWalkers = [];
{
  const Y = HUB, G0 = -63.8, G1 = -61;
  const who = (name, job) => ({name, code: 'NPC · плаза 91', facts: [['Занят', job]], src: 'NPC: ' + job + '.'});
  const rail = (x0, z0, x1, z1) => { glassPane(x0, Y, z0, x1, Y + 1.1, z1); deco(x0 - 0.03, Y + 1.1, z0 - 0.03, x1 + 0.03, Y + 1.18, z1 + 0.03, M.frame, {shadow: false}); };
  // the crossing over track 1 and track 2, a rail on the side of the open pit
  addBox(38.6, Y - 0.3, G0, 43.9, Y, G1, M.floor, {kit: FLOORP});
  addBox(26, Y - 0.3, G0, 32, Y, G1, M.floor, {kit: FLOORP});
  rail(38.6, G1, 43.9, G1 + 0.08); rail(26, G1, 32, G1 + 0.08);
  deco(26, Y + 0.005, G0 + 1.1, 55.6, Y + 0.02, G0 + 1.7, M.path, {edges: false, shadow: false});
  label('Плаза · уровень 91 →', 34.5, Y + 3.2, G0 + 0.3, 0.42, '#FFB347');
  // the passage through the tower
  addBox(-20, Y - 0.3, G0, 25.8, Y, G1, M.floor, {kit: FLOORP});
  addBox(-20, Y, G0 - 0.2, 25.8, Y + 3.5, G0, M.wall);
  addBox(-20, Y, G1, 25.8, Y + 3.5, G1 + 0.2, M.wall);
  deco(-20, Y + 3.5, G0 - 0.2, 25.8, Y + 3.7, G1 + 0.2, M.wall, {shadow: false});
  for (let x = -17; x < 25; x += 6) lamp(x, G0 + 0.9, x + 2, G1 - 0.9, Y + 3.5);
  deco(-20, Y + 0.005, G0 + 1.1, 25.8, Y + 0.02, G0 + 1.7, M.path, {edges: false, shadow: false});
  // the deck on the west face: 38 × 30 m, a glass rail on three sides
  const X0 = -58, X1 = -20, Z0 = -76, Z1 = -46;
  addBox(X0, Y - 0.6, Z0, X1, Y, Z1, M.floor, {kit: {name: 'Плаза уровня 91', code: 'верх яруса-площади', facts: [['Высота', '320 м над нулевым уровнем'], ['Ярус', 'площадь: тёплый свет, витрины']]}});
  deco(X0 + 1, Y - 2.6, Z0 + 1, X1, Y - 0.6, Z1 - 1, M.dark, {shadow: false});
  rail(X0, Z0, X0 + 0.08, Z1); rail(X0, Z0, X1, Z0 + 0.08); rail(X0, Z1 - 0.08, -26, Z1);   // the north rail opens onto the walkway
  // kiosks along the tower: a counter, a lit front, a sign over it
  const KIOSK = [['Кофе «Утро»', 'горячее с собой', -74, -70], ['Связь и карты', 'тарифы на браслет', -69, -65], ['Мелкий ремонт', 'предохранители, кабели', -58, -54], ['Лапша', 'открыто всю ночь', -52, -48]];
  for (const [name, what, za, zb] of KIOSK) {
    addBox(-24, Y, za, -20, Y + 3, zb, M.prop, {kit: {name, code: 'киоск · плаза 91', facts: [['Здесь', what], ['Касса', 'по браслету']]}});
    deco(-24.05, Y + 1.1, za + 0.3, -24, Y + 2.6, zb - 0.3, M.warm, {edges: false, shadow: false});
    deco(-25.2, Y + 3, za - 0.2, -20, Y + 3.15, zb + 0.2, M.frame, {shadow: false});
    label(name, -24.4, Y + 3.6, (za + zb) / 2, 0.32, '#FFD9A8');
  }
  // benches to the view, planters, lamp posts
  for (const z of [-71, -61, -51]) addBox(X0 + 3, Y, z - 1.2, X0 + 3.6, Y + 0.45, z + 1.2, M.soft, {kit: {name: 'Скамья', code: 'плаза 91', facts: [['Вид', 'кварталы и ярусы города']]}});
  for (const [x, z] of [[-40, -72], [-40, -50], [-30, -66], [-30, -56]]) { addBox(x - 0.8, Y, z - 0.8, x + 0.8, Y + 0.7, z + 0.8, M.frame); deco(x - 0.6, Y + 0.7, z - 0.6, x + 0.6, Y + 1.6, z + 0.6, M.plant, {edges: false}); }
  for (const [x, z] of [[-50, -74], [-50, -48], [-34, -74], [-34, -48], [X0 + 1, -61]]) { deco(x - 0.08, Y, z - 0.08, x + 0.08, Y + 3.2, z + 0.08, M.frame, {shadow: false}); deco(x - 0.25, Y + 3.2, z - 0.25, x + 0.25, Y + 3.35, z + 0.25, M.warm, {edges: false, shadow: false}); }
  label('ПЛАЗА · УРОВЕНЬ 91', -21, Y + 5.2, (G0 + G1) / 2, 1.0, '#FFB347');
  for (const [x, z, yaw, job] of [[-25.5, -72, -1.57, 'берёт кофе'], [-25.5, -50, -1.57, 'ждёт лапшу'], [X0 + 4.2, -61, 1.57, 'смотрит на город']]) npc(x, z, yaw, who('Житель плазы', job), true, Y);
  // the walkway along the west face to the overlook over the canyon on the north face (the canyon is north of
  // the tower: from the plaza the tower hides it); the overlook stands at the canyon's south end, by the tunnel
  addBox(-26, Y - 0.4, Z1, -20, Y, 16, M.floor, {kit: FLOORP});
  rail(-26.08, Z1, -26, 24);
  for (let z = Z1 + 6; z < 16; z += 12) { deco(-25.9, Y, z - 0.08, -25.74, Y + 3.2, z + 0.08, M.frame, {shadow: false}); deco(-26.05, Y + 3.2, z - 0.25, -25.55, Y + 3.35, z + 0.25, M.warm, {edges: false, shadow: false}); }
  addBox(-26, Y - 0.4, 16, 36, Y, 24, M.floor, {kit: {name: 'Смотровая над каньоном', code: 'уровень 91', facts: [['Внизу', 'мосты яруса-площади, монорельс линии 3'], ['Вверху', 'мосты верхнего яруса, корабли']]}});
  rail(-26, 23.92, 36, 24); rail(35.92, 16, 36, 24);
  for (const x of [-10, 6, 22]) addBox(x - 1.2, Y, 21.6, x + 1.2, Y + 0.45, 22.2, M.soft, {kit: {name: 'Скамья', code: 'смотровая 91', facts: [['Вид', 'каньон, мосты, метро и монорельс']]}});
  for (const x of [-18, 2, 30]) { deco(x - 0.08, Y, 23.5, x + 0.08, Y + 3.2, 23.66, M.frame, {shadow: false}); deco(x - 0.25, Y + 3.2, 23.3, x + 0.25, Y + 3.35, 23.8, M.warm, {edges: false, shadow: false}); }
  // the tower's faces are drawn, not solid: along the plaza, the walkway and the overlook they are walls (but the door)
  solid(-20, Y, Z0, -19.8, Y + 4, G0); solid(-20, Y, G1, -19.8, Y + 4, 16); solid(-20, Y, 15.8, 36, Y + 4, 16);
  label('КАНЬОН · СМОТРОВАЯ · УРОВЕНЬ 91', 5, Y + 4.4, 16.4, 0.7, '#FFB347');
  label('Смотровая над каньоном ↑', -23, Y + 3.0, Z1 + 1, 0.36, '#FFB347');
  for (const [x, yaw, job] of [[-4, 0, 'смотрит на монорельс'], [16, 0.3, 'фотографирует мосты']]) npc(x, 22.6, yaw, who('Житель плазы', job), true, Y);
  // people walking: slow loops over the deck (not solid; a greybox crowd)
  for (let i = 0; i < 6; i++) {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.36, 6, 16), M.npc);
    body.castShadow = true;
    scene.add(body);
    thing(body, who('Прохожий', 'гуляет по плазе'));
    plazaWalkers.push({mesh: body, cx: -40 + (i % 3 - 1) * 4, cz: i < 3 ? -66 : -56, rx: 5 + (i % 3), rz: 4 + (i % 2) * 3, w: (i % 2 ? 1 : -1) * (0.09 + i * 0.012), a: i * 1.3, y: Y});   // inside the deck, clear of the kiosks
  }
}
moveLevel(habMark, HOME);

// ---------- the lift: a glass cabin in a giant atrium (John Portman's atriums) ----------
const cabin = makeMover(0, [56.2, 59.8, -31.0, -27.6]);
// three stops: the metro, the repair floor with the parts shop (−60 m), the hangars (−90 m); E goes down a stop, F up
const LIFT_STOPS = [0, RF, HG], LIFT_NAME = ['метро', 'ремонтный цех и лавка (−60 м)', 'ангары (−90 м)'];
const liftStop = () => LIFT_STOPS.findIndex(y => Math.abs(cabin.at - y) < 0.01);
const LIFTP = {name: 'Пульт лифта', code: 'LF-2', facts: [['Ход', '90 м, три этажа'], ['Кабина', '3,6 × 3,4 м, стекло с трёх сторон']],
  hint: () => {
    if (cabin.moving) return 'Едем…';
    const i = liftStop(), down = LIFT_NAME[i + 1], up = i > 0 ? LIFT_NAME[i - 1] : null;
    return [down && `E — вниз, ${down}`, up && `F — вверх, ${up}`].filter(Boolean).join(' · ');
  }, use: () => rideCabin(1), act: () => rideCabin(-1)};
{
  const f = addBox(56.2, -0.2, -31.0, 59.8, 0, -27.6, M.floor, {kit: {name: 'Кабина лифта', code: 'LF-2', facts: [['Пол', '3,6 × 3,4 м']]}});
  mount(cabin, f, f.userData.collider);
  mount(cabin, deco(56.2, 2.8, -31.0, 59.8, 2.95, -27.6, M.frame));
  mount(cabin, lamp(57, -29.5, 59, -29.1, 2.8));
  for (const b of [[59.7, 0, -31.0, 59.8, 2.8, -27.6], [56.2, 0, -27.7, 59.8, 2.8, -27.6], [56.2, 0, -31.0, 59.8, 2.8, -30.9]]) {
    const gp = glassPane(...b);
    mount(cabin, gp, gp.userData.collider);
  }
  for (const [x, z] of [[59.75, -30.95], [59.75, -27.65]]) mount(cabin, deco(x - 0.05, 0, z - 0.05, x + 0.05, 2.8, z + 0.05, M.frame));
  mount(cabin, deco(56.2, 0.95, -30.95, 59.8, 1.0, -30.9, M.frame));
  mount(cabin, deco(59.7, 0.95, -31.0, 59.75, 1.0, -27.6, M.frame));
  mount(cabin, addBox(56.25, 0.95, -28.1, 56.45, 1.45, -27.75, M.accent, {ghost: true, kit: LIFTP}));
}
// the core behind the cabin: a wall with the two landings
const ATR = {x0: 60, x1: 140, z0: -90, z1: -10, y0: GROUND - 260, y1: 120};
addBox(55.8, ATR.y0, -31.4, 56, ATR.y1, -30.0, M.wall);
addBox(55.8, ATR.y0, -28.6, 56, ATR.y1, -27.2, M.wall);
addBox(55.8, ATR.y0, -30.0, 56, HG, -28.6, M.wall);
addBox(55.8, HG + 2.2, -30.0, 56, RF, -28.6, M.wall);
addBox(55.8, RF + 2.2, -30.0, 56, 0, -28.6, M.wall);
addBox(55.8, 2.2, -30.0, 56, ATR.y1, -28.6, M.wall);
deco(56, ATR.y0, -32, 60, ATR.y1, -31.4, M.frame, {shadow: false});
deco(56, ATR.y0, -27.2, 60, ATR.y1, -26, M.frame, {shadow: false});
addBox(56, ATR.y0 - 0.2, -31.4, 60, ATR.y0, -27.2, M.dark);
const cabinAt = y => () => !cabin.moving && Math.abs(cabin.at - y) < 0.01;
const LDOOR = {name: 'Дверь лифта', code: 'LD-140 v1', facts: [['Проём', '1,4 × 2,2 м'], ['Открывается', 'когда кабина на этаже']]};
addDoor(55.85, 0, -30.0, 55.95, 2.2, -28.6, 'z', -1.4, LDOOR, {when: cabinAt(0)});
for (const y of LIFT_STOPS) deco(55.72, y + 2.3, -30.0, 55.78, y + 2.38, -28.6, M.path, {edges: false, shadow: false});
addDoor(55.85, RF, -30.0, 55.95, RF + 2.2, -28.6, 'z', -1.4, LDOOR, {when: cabinAt(RF)});
addDoor(55.85, HG, -30.0, 55.95, HG + 2.2, -28.6, 'z', -1.4, LDOOR, {when: cabinAt(HG)});
deco(55.76, 1.1, -28.35, 55.8, 1.3, -28.15, M.accent, {kit: {name: 'Вызов лифта', code: 'платформа метро', facts: [], hint: () => 'E — вызвать лифт', use: () => callCabin(0)}});
deco(55.76, RF + 1.1, -28.35, 55.8, RF + 1.3, -28.15, M.accent, {kit: {name: 'Вызов лифта', code: 'ремонтный этаж', facts: [], hint: () => 'E — вызвать лифт', use: () => callCabin(RF)}});
deco(55.76, HG + 1.1, -28.35, 55.8, HG + 1.3, -28.15, M.accent, {kit: {name: 'Вызов лифта', code: 'уровень ангаров', facts: [], hint: () => 'E — вызвать лифт', use: () => callCabin(HG)}});

// ---------- the metro station inside the spaceport: the line comes in through the south face ----------
{
  const who = (name, job) => ({name, code: 'NPC · космопорт', facts: [['Занят', job]], src: 'Статичный NPC: стоит на месте и занят своим делом.'});
  addBox(43.9, -0.3, -96, 55.8, 0, -27.4, M.floor, {kit: FLOORP});
  addBox(38.2, -1.7, -100, 43.9, -1.4, -27.4, M.dark);
  addBox(43.8, -1.4, -96, 43.9, -0.3, -27.4, M.wall);
  for (const x of [41.2, 42.8]) deco(x - 0.08, -1.4, -100, x + 0.08, -1.25, -27.4, M.frame, {edges: false});
  addBox(38, -1.7, -100, 38.2, 8, -27.4, M.wall);
  addBox(38, -1.7, -27.4, 55.8, 8, -27.2, M.wall);
  addBox(38, -1.7, -100.2, 39.4, 8, -100, M.wall);
  addBox(44.6, -1.7, -100.2, 56, 8, -100, M.wall);
  addBox(39.4, 3.6, -100.2, 44.6, 8, -100, M.wall);
  addBox(43.9, -0.3, -96.2, 56, 8, -96, M.wall);
  addBox(55.8, 0, -96, 56, 8, -31.4, M.wall);
  addBox(38, 8, -100.2, 56, 8.2, -27.2, M.wall);
  for (let z = -92; z < -30; z += 6) lamp(46, z, 54, z + 0.4, 8);
  const trainHere = () => train.state === 'stop' && train.open > 0.9 && train.s > LINE.len - 1;
  const PSD = {name: 'Дверь платформы', code: 'PSD-1', facts: [['Открывается', 'когда поезд стоит и его двери открыты']]};
  for (const [a, b] of [[-96, -51.0], [-49.4, -40.6], [-39.0, -27.4]]) { glassPane(43.95, 0, a, 44.05, 2.0, b); deco(43.92, 2.0, a, 44.08, 2.15, b, M.frame); }
  for (const z0 of [-51.0, -40.6]) addDoor(43.95, 0, z0, 44.05, 2.0, z0 + 1.6, 'z', -1.5, PSD, {when: trainHere, mat: M.glassDoor});
  deco(44.2, 0.005, -94, 44.5, 0.02, -29, M.path, {edges: false, shadow: false});
  deco(44.7, 0.005, -50.4, 45.3, 0.02, -29.0, M.path, {edges: false, shadow: false});
  deco(44.7, 0.005, -29.6, 55.6, 0.02, -29.0, M.path, {edges: false, shadow: false});
  label('Космопорт · ремонтные цеха', 50, 6, -62, 0.6, '#F3F1EC');
  label('Лифт вниз · ремонтный цех, −60 м', 52.5, 3, -29.3, 0.26, '#F3F1EC');
  label('УРОВЕНЬ 69', 52.5, 4.2, -29.3, 0.6, '#FFB347');
  for (const [x, z, yaw, job] of [[48, -72, 1.57, 'ждёт поезд в башню'], [49.5, -69, 2.2, 'ждёт поезд в башню'], [52, -60, -1.2, 'проверяет груз'], [53.8, -33, -2.6, 'охраняет лифт'], [47, -84, 1.2, 'спит на сумке']]) npc(x, z, yaw, who('Пассажир', job), true, 0);
  addBox(50.5, 0, -61, 51.7, 1.1, -59.4, M.accent, {kit: {name: 'Багаж', code: 'контейнер 1 SCU', facts: []}});
  // the portal and the sign on the south face, seen from the hab window and from the car
  for (const [a, b, c, d] of [[38.6, -1.7, 39.4, 4.4], [44.6, -1.7, 45.4, 4.4], [38.6, 3.6, 45.4, 4.4]]) deco(a, b, -100.7, c, d, -100.2, M.path, {edges: false, shadow: false});
  deco(28, 13, -100.8, 66, 23, -100.3, M.dark, {noPick: false, kit: {name: 'Космопорт', code: 'ремонтные цеха, ангары, причалы', facts: [['Метро', 'линия 1, из нашей башни']]}});
  label('КОСМОПОРТ', 47, 18, -101.2, 6.5, '#FF8A3D');
}

// ---------- the atrium: 80 × 80 m and 620 m deep, workshops on every wall ----------
// Only a view: each workshop is a picture of a lit room, drawn once on a canvas.
function roomTex(kind) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const g = c.getContext('2d');
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
  const [bx0, by0, bx1, by1] = [58, 34, 198, 118];
  poly([[0, 0], [256, 0], [bx1, by0], [bx0, by0]], '#8E9296');
  poly([[0, 0], [bx0, by0], [bx0, by1], [0, 160]], '#B4B6B4');
  poly([[256, 0], [bx1, by0], [bx1, by1], [256, 160]], '#A9ABAA');
  poly([[0, 160], [256, 160], [bx1, by1], [bx0, by1]], '#6E7275');
  g.fillStyle = '#F1EDE4'; g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  g.fillStyle = '#FFF8E8'; for (let i = 0; i < 4; i++) g.fillRect(70 + i * 34, 8, 22, 5);
  g.fillStyle = '#3D4448';
  if (kind === 0) { poly([[70, 132], [186, 132], [204, 112], [160, 92], [96, 92], [52, 112]], '#4A5257'); g.fillStyle = '#E86A2A'; g.fillRect(118, 98, 20, 8); }
  else if (kind === 1) { g.fillRect(70, 86, 30, 34); g.fillRect(110, 70, 40, 50); g.fillRect(162, 92, 26, 28); g.fillStyle = '#E86A2A'; g.fillRect(110, 66, 40, 6); }
  else { for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#5D676D' : '#8A6A4E'; g.fillRect(72 + (i % 3) * 38, 96 - Math.floor(i / 3) * 24, 34, 22); } }
  g.strokeStyle = '#2E3438'; g.lineWidth = 6; g.strokeRect(0, 0, 256, 160);
  g.lineWidth = 3; for (const x of [64, 128, 192]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 160); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const atriumShops = [];
{
  const r = rng(5), panels = [[], [], [], []];
  const runs = [
    {axis: 'z', at: ATR.x0, from: ATR.z0, to: -32, yaw: Math.PI / 2}, {axis: 'z', at: ATR.x0, from: -26, to: ATR.z1, yaw: Math.PI / 2},
    {axis: 'z', at: ATR.x1, from: ATR.z0, to: ATR.z1, yaw: -Math.PI / 2},
    {axis: 'x', at: ATR.z1, from: ATR.x0, to: ATR.x1, yaw: Math.PI}, {axis: 'x', at: ATR.z0, from: ATR.x0, to: ATR.x1, yaw: 0}];
  const slabs = [], strips = [];
  let y = ATR.y0;
  while (y < ATR.y1 - 6) {
    const h = Math.min(ATR.y1 - y, 7 + Math.floor(r() * 4) * 4);
    for (const run of runs) {
      let s = run.from;
      while (s < run.to - 1) {
        const w = Math.min(run.to - s, 8 + r() * 22);
        const kind = r() < 0.68 ? Math.floor(r() * 3) : 3;
        const mid = s + w / 2, inset = 0.05;
        const x = run.axis === 'z' ? run.at + (run.yaw > 0 ? inset : -inset) : mid;
        const z = run.axis === 'z' ? mid : run.at + (run.yaw === 0 ? inset : -inset);
        const depth = clamp01((y - ATR.y0) / (ATR.y1 - ATR.y0));
        panels[kind].push({x, y: y + h / 2, z, w, h, yaw: run.yaw, tone: 0.45 + 0.55 * depth, warm: r()});
        s += w;
      }
      const len = run.to - run.from, mid = (run.from + run.to) / 2;
      slabs.push(run.axis === 'z' ? {x: run.at + (run.yaw > 0 ? 1.5 : -1.5), y, z: mid, w: 3, d: len} : {x: mid, y, z: run.at + (run.yaw === 0 ? 1.5 : -1.5), w: len, d: 3});
      strips.push(run.axis === 'z' ? {x: run.at + (run.yaw > 0 ? 2.9 : -2.9), y: y + 1.05, z: mid, w: 0.08, d: len} : {x: mid, y: y + 1.05, z: run.at + (run.yaw === 0 ? 2.9 : -2.9), w: len, d: 0.08});
    }
    y += h;
  }
  const plane = new THREE.PlaneGeometry(1, 1);
  const tints = [new THREE.Color('#FFE9C8'), new THREE.Color('#DDEBFF'), new THREE.Color('#FFD2B0')];
  panels.forEach((list, kind) => {
    const mat = kind < 3 ? new THREE.MeshBasicMaterial({map: roomTex(kind)}) : new THREE.MeshLambertMaterial({color: '#8F9496'});
    const mesh = new THREE.InstancedMesh(plane, mat, list.length);
    const c = new THREE.Color();
    list.forEach((p, i) => {
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(0, p.yaw, 0); tmp.scale.set(p.w, p.h, 1); tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
      c.copy(tints[Math.floor(p.warm * 3)]).multiplyScalar(kind < 3 ? p.tone : 0.6 + 0.4 * p.tone);
      mesh.setColorAt(i, c);
      atriumShops.push(p);
    });
    mesh.userData.atrium = list;
    scene.add(mesh);
    pickables.push(mesh);
  });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const slabMesh = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({color: '#A7ABAA'}), slabs.length);
  slabs.forEach((s, i) => { tmp.position.set(s.x, s.y - 0.3, s.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(s.w, 0.6, s.d); tmp.updateMatrix(); slabMesh.setMatrixAt(i, tmp.matrix); });
  scene.add(slabMesh);
  const stripMesh = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({color: '#BFE7F0'}), strips.length);
  strips.forEach((s, i) => { tmp.position.set(s.x, s.y, s.z); tmp.scale.set(s.w, 0.08, s.d); tmp.updateMatrix(); stripMesh.setMatrixAt(i, tmp.matrix); });
  scene.add(stripMesh);
  for (const by of [-18, -142, -233, -370]) {
    deco(ATR.x0, by - 0.8, -52, ATR.x1, by, -48, M.frame, {shadow: false});
    deco(ATR.x0, by + 1.0, -52.05, ATR.x1, by + 1.06, -51.95, M.light, {edges: false, shadow: false});
  }
  for (let x = ATR.x0; x <= ATR.x1; x += 10) deco(x - 0.3, ATR.y1, ATR.z0, x + 0.3, ATR.y1 + 0.6, ATR.z1, M.frame, {shadow: false, edges: false});
  deco(ATR.x0, ATR.y0 - 0.5, ATR.z0, ATR.x1, ATR.y0, ATR.z1, M.dark, {shadow: false});
}
// other glass cabins and service drones in the atrium
const atrCabins = [], drones = [];
{
  const r = rng(9);
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(metricBox(3.6, 2.8, 3.4), M.glassDoor);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 3.4), M.frame);
    fl.position.y = -1.4;
    const lt = new THREE.Mesh(new THREE.BoxGeometry(2, 0.05, 0.4), M.warm);
    lt.position.y = 1.35;
    g.add(box, fl, lt);
    const side = i % 3;
    const pos = side === 0 ? [ATR.x1 - 2, -80 + r() * 60] : side === 1 ? [70 + r() * 60, ATR.z1 - 2] : [70 + r() * 60, ATR.z0 + 2];
    g.position.set(pos[0], 0, pos[1]);
    scene.add(g);
    atrCabins.push({g, lo: ATR.y0 + 20 + r() * 200, hi: 20 + r() * 90, p: r() * 10, v: 0.05 + r() * 0.06});
  }
  const dm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.4, 0.8), new THREE.MeshBasicMaterial({color: '#FFFFFF'}), 40);
  dm.frustumCulled = false;
  const c = new THREE.Color();
  for (let i = 0; i < 40; i++) { drones.push({x: 68 + r() * 64, z: -84 + r() * 68, y0: ATR.y0 + r() * 560, a: 20 + r() * 80, v: 0.04 + r() * 0.1, p: r() * 7}); dm.setColorAt(i, c.set(i % 4 ? '#FFE2B8' : '#FF7A2A')); }
  scene.add(dm);
  drones.mesh = dm;
}

// ---------- the repair floor: a glass corridor of 84 m between booths of different sizes ----------
addBox(-28.2, RF - 0.3, -31.1, 56, RF, -26.9, M.floor, {kit: FLOORP});
addBox(-28.2, RF + 4, -31.1, 55.8, RF + 4.2, -26.9, M.wall);
for (let x = -24; x < 54; x += 6) lamp(x - 1.4, -29.1, x + 1.4, -28.9, RF + 4);
// the west end: a window into the city conveyor
addBox(-28.2, RF, -31.1, -28.0, RF + 0.6, -26.9, M.wall);
addBox(-28.2, RF + 3.0, -31.1, -28.0, RF + 4, -26.9, M.wall);
addBox(-28.2, RF + 0.6, -31.1, -28.0, RF + 3.0, -30.4, M.wall);
addBox(-28.2, RF + 0.6, -27.6, -28.0, RF + 3.0, -26.9, M.wall);
glassPane(-28.12, RF + 0.6, -30.4, -28.08, RF + 3.0, -27.6);
label('Конвейер города', -27.9, RF + 3.4, -29, 0.2);
label('УРОВЕНЬ 51', 55.2, RF + 3.3, -29.3, 0.5, '#FFB347');
const BOOTHS = [
  {code: 'Б-13', x0: -24, x1: 10, side: 1, title: 'печать детали'},
  {code: 'Б-12', x0: 10, x1: 30, side: 1, title: 'ваш бокс', z1: -12.9},
  {code: 'Б-11', x0: 30, x1: 52, side: 1, title: 'замена модуля'},
  {code: 'Б-16', x0: -14, x1: 8, side: -1, title: 'механик'},
  {code: 'Б-15', x0: 8, x1: 32, side: -1, title: 'свободен, лом'},
  {code: 'Б-14', x0: 32, x1: 52, side: -1, title: 'модуль на верстаке'}
];
const SIDE = {1: {z0: -26.9, z1: -3.1, glass: -27.0, back: [-3.1, -2.9], h: 14}, '-1': {z0: -44.9, z1: -31.1, glass: -31.1, back: [-45.1, -44.9], h: 8}};
for (const side of [1, -1]) {
  const sd = SIDE[side], list = BOOTHS.filter(b => b.side === side);
  const xa = Math.min(...list.map(b => b.x0)), xb = Math.max(...list.map(b => b.x1));
  for (const x of new Set(list.flatMap(b => [b.x0, b.x1]))) addBox(x - 0.15, RF, sd.z0, x + 0.15, RF + sd.h, sd.z1, M.wall);
  addBox(xa - 0.15, RF + sd.h, Math.min(sd.glass, sd.back[0]), xb + 0.15, RF + sd.h + 0.2, Math.max(sd.glass + 0.1, sd.back[1]), M.wall);
  addBox(xa - 0.15, RF, sd.back[0], xb + 0.15, RF + sd.h, sd.back[1], M.wall);
  addBox(xa - 0.15, RF + 4, sd.glass, xb + 0.15, RF + sd.h, sd.glass + 0.1, M.wall);
  addBox(-28.0, RF, sd.glass, xa - 0.15, RF + 4, sd.glass + 0.1, M.wall);
  addBox(xb + 0.15, RF, sd.glass, 55.8, RF + 4, sd.glass + 0.1, M.wall);
  for (const b of list) {
    if (b.code !== 'Б-12') addBox(b.x0 + 0.15, RF - 0.3, sd.z0, b.x1 - 0.15, RF, sd.z1, M.floor, {kit: FLOORP});
    const zc = (sd.z0 + (b.z1 || sd.z1)) / 2;
    for (let x = b.x0 + 4; x < b.x1 - 3; x += 7) lamp(x, zc - 0.2, x + 3, zc + 0.2, RF + sd.h);
  }
}
// The glass front of a booth, with a sliding glass door at its east end.
function boothFront(b, door) {
  const zg0 = SIDE[b.side].glass, zg1 = zg0 + 0.1, x0 = b.x0, x1 = b.x1;
  const d0 = x1 - 2.75, d1 = x1 - 1.35;
  for (const [a, c] of [[x0 + 0.15, d0], [d1, x1 - 0.15]]) {
    glassPane(a, RF, zg0 + 0.03, c, RF + 4, zg1 - 0.03);
    const n = Math.max(1, Math.round((c - a) / 3));
    for (let i = 0; i <= n; i++) { const x = a + (c - a) * i / n; deco(x - 0.05, RF, zg0, x + 0.05, RF + 4, zg1, M.frame); }
  }
  glassPane(d0, RF + 2.3, zg0 + 0.03, d1, RF + 4, zg1 - 0.03);
  deco(d0, RF + 2.26, zg0, d1, RF + 2.34, zg1, M.frame);
  label(`${b.code} · ${b.title}`, d0 - 3, RF + 3.4, b.side > 0 ? zg0 - 0.06 : zg1 + 0.06, 0.24);
  return addDoor(d0, RF, zg0 + 0.02, d1, RF + 2.3, zg1 - 0.02, 'x', -1.4, door.data, {...door, mat: M.glassDoor});
}
const booth = code => BOOTHS.find(b => b.code === code);
const shut = code => ({data: {name: 'Дверь бокса ' + code, code: 'чужой бокс', facts: [['Доступ', 'заперто']], hint: () => 'Чужой бокс: заперто'}, locked: true});

// Static people: a capsule of 1.8 m with a visor that shows where they look.
function npc(x, z, yaw, data, isSolid = true, y = RF) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.36, 6, 16), M.npc);
  body.position.y = 0.9;
  body.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.1), M.dark);
  visor.position.set(0, 1.6, -0.19);
  g.add(body, visor);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scene.add(g);
  thing(body, data);
  thing(visor, data);
  if (isSolid) solid(x - 0.25, y, z - 0.25, x + 0.25, y + 1.8, z + 0.25);
  return g;
}
const STATIC = 'Статичный NPC: стоит на месте и занят своим делом.';
const N = (name, code, job) => ({name, code: 'NPC · ' + code, facts: [['Занят', job]], src: STATIC});

// A compact ship of 12 m, so the walk around it is short. Nose to local +x.
// full: a hollow hull with a ramp, a cabin and a cockpit. Otherwise a solid shell.
function buildShip(x, y, z, data, opt = {}) {
  const g = new THREE.Group();
  g.rotation.order = 'YZX';
  g.position.set(x, y, z);
  const yaw = opt.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
  g.rotation.y = yaw;
  scene.add(g);
  const cols = [];
  const toWorld = (x0, y0, z0, x1, y1, z1) => {
    const xs = [], zs = [];
    for (const lx of [x0, x1]) for (const lz of [z0, z1]) { xs.push(x + lx * cs + lz * sn); zs.push(z - lx * sn + lz * cs); }
    return {min: new THREE.Vector3(Math.min(...xs), y + y0, Math.min(...zs)), max: new THREE.Vector3(Math.max(...xs), y + y1, Math.max(...zs)), on: true};
  };
  const part = (x0, y0, z0, x1, y1, z1, mat, o = {}) => {
    const m = new THREE.Mesh(metricBox(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = !mat.transparent;
    m.receiveShadow = true;
    if (o.edges !== false && !mat.transparent) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), M.edge));
    g.add(m);
    if (o.data !== null) thing(m, o.data || data);
    if (o.col) cols.push(m.userData.collider = toWorld(x0, y0, z0, x1, y1, z1));
    return m;
  };
  const full = !!opt.full, ref = {g, cols};
  // outside: wings above the windows, fins, engines, gear, nose
  for (const s of [-1, 1]) {
    part(-3.6, 2.8, s > 0 ? 2.0 : -5.0, 1.4, 3.0, s > 0 ? 5.0 : -2.0, M.hull);
    part(-5.8, 3.6, s * 1.6 - 0.08, -4.6, 4.8, s * 1.6 + 0.08, M.hull);
    const e = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.4, 16), M.frame);
    e.rotation.z = Math.PI / 2;
    e.position.set(-5.6, 1.9, s * 2.65);
    e.castShadow = true;
    g.add(e);
    thing(e, data);
    if (full) cols.push(toWorld(-6.8, 1.3, s > 0 ? 2.05 : -3.25, -4.4, 2.5, s > 0 ? 3.25 : -2.05));
    for (const gx of [-3.5, 3.4]) part(gx - 0.12, 0, s * 1.4 - 0.12, gx + 0.12, 0.62, s * 1.4 + 0.12, M.frame, {edges: false});
  }
  part(5.4, 0.7, -0.9, 6.4, 1.8, 0.9, M.hull, {col: full});
  if (!full) {
    part(-6.2, 0.6, -2.0, 5.4, 3.6, 2.0, M.hull);
    part(2.6, 3.6, -1.2, 5.0, 4.0, 1.2, M.glass, {edges: false});
    cols.push(toWorld(-6.8, 0, -2.0, 6.4, 3.6, 2.0));
    colliders.push(...cols);
    return ref;
  }
  // inside: one deck at 1.0 m, the cabin to x = 3.2, the cockpit to the nose
  part(-6.2, 0.6, -2.0, 5.4, 1.0, 2.0, M.hull, {col: true});
  part(-6.0, 0.98, -1.8, 5.3, 1.01, 1.8, M.floor, {edges: false, data: SHIP_IN});
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? 1.8 : -2.0, z1 = z0 + 0.2;
    const win = s > 0 ? [[-4.6, -2.6], [-1.6, 0.4]] : [[-4.6, -2.6], [-1.4, 0.6]];
    part(-6.2, 1.0, z0, 3.2, 2.0, z1, M.hull, {col: true});
    part(-6.2, 2.6, z0, 3.2, 3.4, z1, M.hull, {col: true});
    let a = -6.2;
    for (const [w0, w1] of win) {
      part(a, 2.0, z0, w0, 2.6, z1, M.hull, {col: true});
      part(w0, 2.0, z0 + 0.08, w1, 2.6, z1 - 0.08, M.glass, {edges: false, col: true});
      a = w1;
    }
    part(a, 2.0, z0, 3.2, 2.6, z1, M.hull, {col: true});
    part(3.2, 1.0, s > 0 ? 1.3 : -1.5, 5.4, 2.0, s > 0 ? 1.5 : -1.3, M.hull, {col: true});
    part(3.2, 2.0, s > 0 ? 1.4 : -1.5, 5.5, 3.0, s > 0 ? 1.5 : -1.4, M.glass, {edges: false, col: true});
    part(-6.2, 1.0, s > 0 ? 0.9 : -2.0, -6.0, 3.4, s > 0 ? 2.0 : -0.9, M.hull, {col: true});
    part(3.1, 1.0, s > 0 ? 0.6 : -2.0, 3.2, 3.4, s > 0 ? 2.0 : -0.6, M.hull, {col: true});
  }
  part(-6.2, 3.4, -2.0, 3.2, 3.6, 2.0, M.hull, {col: true});
  part(-6.2, 3.0, -0.9, -6.0, 3.4, 0.9, M.hull, {col: true});
  part(3.1, 3.0, -0.6, 3.2, 3.4, 0.6, M.hull, {col: true});
  part(3.2, 3.0, -1.5, 5.5, 3.1, 1.5, M.glass, {edges: false, col: true});
  part(5.4, 2.0, -1.4, 5.5, 3.0, 1.4, M.glass, {edges: false, col: true});
  part(5.3, 1.0, -1.3, 5.4, 2.0, 1.3, M.hull, {col: true});
  for (const lx of [-5, -2.4, 0.2]) part(lx, 3.36, -0.2, lx + 1.8, 3.4, 0.2, M.light, {edges: false, data: null});
  // the ramp: 9 steps of 10 cm
  ref.ramp = [];
  for (let i = 0; i < 9; i++) ref.ramp.push(part(-6.45 - 0.25 * i, 0, -0.9, -6.2 - 0.25 * i, 0.9 - 0.1 * i, 0.9, M.prop, {col: true, edges: i % 3 === 0, data: RAMP}));
  // the cockpit: the pilot's seat and the console
  part(4.0, 1.0, -0.4, 4.6, 1.45, 0.4, M.dark, {col: true, data: SEAT});
  part(3.9, 1.45, -0.4, 4.0, 2.3, 0.4, M.dark, {col: true, data: SEAT});
  part(4.9, 1.0, -1.1, 5.3, 1.85, 1.1, M.frame, {col: true, data: CONSOLE});
  ref.screen = part(4.86, 1.55, -0.75, 4.9, 1.85, 0.75, new THREE.MeshBasicMaterial({color: '#C2412F'}), {edges: false, data: CONSOLE});
  // the cabin: bunk, cargo, the locker with spares on the north wall, the power panel on the south wall
  part(-3.8, 1.0, 0.9, -1.7, 1.45, 1.8, M.soft, {col: true, data: {name: 'Койка', code: 'BK-1', facts: [['Сон', 'точка выхода из игры на корабле']]}});
  for (const b of [[1.6, 1.0, 1.76, 2.6, 3.0, 1.8], [1.6, 1.0, 1.2, 1.64, 3.0, 1.8], [2.56, 1.0, 1.2, 2.6, 3.0, 1.8], [1.6, 2.96, 1.2, 2.6, 3.0, 1.8], [1.6, 1.8, 1.2, 2.6, 1.84, 1.8]]) part(...b, M.prop, {edges: false, data: LOCKER});
  cols.push(toWorld(1.6, 1.0, 1.2, 2.6, 3.0, 1.8));
  ref.lockerDoor = part(1.6, 1.02, 1.16, 2.6, 2.98, 1.2, M.white, {data: LOCKER});
  part(-5.7, 1.0, -1.7, -4.7, 1.7, -0.95, M.prop, {col: true, data: {name: 'Груз', code: '1 SCU', facts: []}});
  part(-5.7, 1.0, 0.95, -4.9, 1.5, 1.7, M.accent, {col: true, data: {name: 'Груз', code: '1 SCU', facts: []}});
  for (const b of [[1.7, 1.6, -1.8, 2.7, 2.6, -1.78], [1.7, 1.6, -1.8, 1.74, 2.6, -1.68], [2.66, 1.6, -1.8, 2.7, 2.6, -1.68], [1.7, 2.56, -1.8, 2.7, 2.6, -1.68], [1.7, 1.6, -1.8, 2.7, 1.64, -1.68]]) part(...b, M.dark, {edges: false, data: PANEL});
  ref.panelDoor = part(1.7, 1.6, -1.68, 2.7, 2.6, -1.64, M.door, {data: PANEL});
  // inside the panel: laid out like an aircraft power distribution panel
  const was = 'Прообраз';
  part(1.78, 2.44, -1.775, 2.62, 2.48, -1.755, IM.copper, {edges: false, data: {name: 'Главная шина', code: 'S-12 · щит', facts: [['Что делает', 'раздаёт питание по линиям корабля'], [was, 'шина щитка распределения питания в самолёте']]}});
  const LINES = ['свет кабины', 'пульт', 'шлюз', 'насос', 'связь', 'обогрев', 'датчики', 'рампа', 'навигация', 'двигатель Л', 'двигатель П', 'резерв'];
  LINES.forEach((ln, i) => {
    const col = i % 6, row = Math.floor(i / 6), x = (col < 3 ? 1.79 : 2.33) + (col % 3) * 0.095, y = 2.3 - row * 0.12;
    const cb = {name: 'Автомат защиты · ' + ln, code: 'CB-5 · 5 А', facts: [['Что делает', 'выбивает при перегрузке линии; включают обратно нажатием'], [was, 'кнопочный автомат защиты сети в кабине самолёта']]};
    part(x, y, -1.775, x + 0.05, y + 0.06, -1.725, IM.black, {edges: false, data: cb});
    part(x + 0.013, y + 0.016, -1.725, x + 0.037, y + 0.044, -1.705, IM.white, {edges: false, data: cb});
  });
  part(1.78, 2.13, -1.772, 2.62, 2.145, -1.765, IM.white, {edges: false, data: {name: 'Бирки линий', code: 'S-12 · щит', facts: [['Это', 'каждая линия подписана, как в авиации']]}});
  part(1.79, 1.68, -1.775, 1.99, 1.86, -1.7, IM.black, {data: {name: 'Контактор', code: 'K-40', facts: [['Что делает', 'включает силовую линию модуля по команде пульта'], [was, 'контактор силовой шины самолёта']]}});
  part(2.1, 1.92, -1.78, 2.3, 2.28, -1.775, M.dark, {edges: false, data: {name: 'Держатель предохранителя', code: 'FU-40', facts: [['Что делает', 'держит предохранитель силовой линии'], [was, 'держатель токоограничителя в силовом щитке самолёта']], hint: () => panelHint(), use: () => panelUse()}});
  const harness = {name: 'Жгут проводов', code: 'S-12 · щит', facts: [['Что делает', 'провода связаны в жгут и подписаны'], [was, 'жгуты в щитках самолёта']]};
  for (const [x, mat] of [[2.44, IM.wireR], [2.47, IM.white], [2.5, IM.wireB], [2.53, IM.wireR], [1.72 + 0.3, IM.wireB]]) part(x, 1.66, -1.776, x + 0.02, 1.9, -1.762, mat, {edges: false, data: harness});
  // the service bay outside, on the south side between the windows: the power module sits in it
  part(-2.6, 1.4, -2.45, -1.4, 1.45, -2.0, M.accent);
  part(-2.6, 2.35, -2.45, -1.4, 2.4, -2.0, M.accent);
  part(-2.6, 1.45, -2.45, -2.55, 2.35, -2.0, M.accent);
  part(-1.45, 1.45, -2.45, -1.4, 2.35, -2.0, M.accent);
  part(-2.55, 1.45, -2.05, -1.45, 2.35, -2.0, M.dark, {edges: false});
  ref.hatch = part(-2.6, 1.4, -2.51, -1.4, 2.4, -2.45, M.door);
  cols.push(toWorld(-2.6, 1.4, -2.51, -1.4, 2.4, -2.0));
  colliders.push(...cols);
  return ref;
}

// ---------- Б-12: our booth. 20 × 14 m, a panel wall, the floor goes down to the hangar ----------
const SHIP = {x: 19.6, z: -19.9};
const SLOT = new THREE.Vector3(-2.0, 1.9, -2.22);    // the power module, in the ship's frame
const FUSE_AT = new THREE.Vector3(2.2, 2.1, -1.73);  // the fuse in the power panel
const B12 = booth('Б-12');
addBox(B12.x0, RF, B12.z1, B12.x1, RF + SIDE[1].h, B12.z1 + 0.2, M.wall);
const plat = makeMover(RF, [B12.x0 + 0.15, B12.x1 - 0.15, SIDE[1].z0, B12.z1]);
{
  const f = addBox(B12.x0 + 0.15, RF - 0.3, SIDE[1].z0, B12.x1 - 0.15, RF, B12.z1, M.floor, {kit: {name: 'Пол бокса Б-12', code: 'LP-20 v1', facts: [['Размер', '19,7 × 14 м'], ['Ход вниз', '30 м, в ангар']]}});
  mount(plat, f, f.userData.collider);
}
const SHIP_DATA = {name: 'Ваш корабль', code: 'S-12 v1',
  facts: () => [['Размер', '12 × 10 × 4,8 м'], ['Силовой модуль', S.slot ? MODS[S.slot].code : 'пусто'], ['Предохранитель', S.fuse === 'new' ? 'новый' : S.fuse ? 'сгорел' : 'пусто'], ['Состояние', fixed() ? 'исправен' : 'нет питания']],
  hint: () => shipHint(), use: () => shipUse()};
const SHIP_IN = {name: 'Палуба корабля', code: 'S-12 v1', facts: [['Высота кабины', '2,6 м']]};
const RAMP = {name: 'Рампа', code: 'S-12 v1', facts: [['Ступени', 'по 10 см']]};
// S-12 stays in Б-12 today: the day flies «Стриж» from Hangar Т-3 (ADR 0042)
const SEAT = {name: 'Кресло пилота', code: 'S-12 · кабина', facts: () => [['Корабль', fixed() ? 'исправен' : 'нет питания']],
  hint: () => 'Сегодня вы летите на «Стриже» из Ангара Т-3',
  act: () => toast('S-12 стоит в Б-12. Ваш вылет — на «Стриже» из Ангара Т-3: лифт вниз, уровень ангаров −90 м.')};
const CONSOLE = {name: 'Пульт корабля', code: 'S-12 · питание', facts: () => [['Силовой модуль', S.slot === 'burnt' ? 'сгорел' : S.slot ? 'в норме' : 'нет'], ['Предохранитель', S.fuse === 'new' ? 'в норме' : 'нет цепи']]};
const LOCKER = {name: 'Шкафчик корабля', code: 'S-12 · запчасти', facts: [['Внутри', 'запасной предохранитель']], hint: () => lockerS.open ? 'E — закрыть' : 'E — открыть',
  use: () => { if (!day || day.act({act: lockerS.open ? 'close' : 'open', cover: 'locker_door'})) toggleSlider(lockerS); }};
const PANEL = {name: 'Силовой щит', code: 'S-12 · внутри', facts: () => [['Предохранитель', S.fuse === 'new' ? 'новый' : S.fuse ? 'сгорел' : 'пусто']], hint: () => panelHint(), use: () => panelUse()};
const ship = buildShip(SHIP.x, RF, SHIP.z, SHIP_DATA, {full: true});
mount(plat, ship.g);
for (const c of ship.cols) mount(plat, null, c);
const lockerS = slider(ship.lockerDoor, 'x', -1.0, null);
const panelS = slider(ship.panelDoor, 'x', 1.0, null);
const hatchS = slider(ship.hatch, 'y', -1.0, null);
const TERM = {name: 'Терминал бокса', code: 'TB-12',
  facts: () => [['На счету', nf(S.wallet) + ' кр'], ['Модуль PM-3 v2', '320 кр, конвейером'], ['Механик из Б-16', '450 кр, всё сам']],
  hint: () => termHint(), use: () => termUse(), act: () => termAct()};
{
  const t = addBox(29.0, RF, -26.4, 29.7, RF + 1.05, -25.6, M.prop, {kit: TERM});
  mount(plat, t, t.userData.collider);
  mount(plat, deco(28.95, RF + 1.05, -26.35, 29.0, RF + 1.5, -25.65, new THREE.MeshBasicMaterial({color: '#8AD6E2'}), {kit: TERM, edges: false, shadow: false}));
}
const PORT = {name: 'Приёмный порт', code: 'конвейер · Б-12', facts: [['Привозит', 'заказанные детали'], ['Принимает', 'старые модули в возврат']],
  hint: () => held && held.userData.kind === 'burnt' ? 'E — сдать сгоревший модуль в возврат (+40 кр)' : '', use: () => returnBurnt()};
const BELT = {x: 27.5, z: B12.z1};
deco(BELT.x - 0.7, RF + 0.8, BELT.z - 0.03, BELT.x + 0.7, RF + 1.6, BELT.z + 0.01, M.dark, {kit: PORT, edges: false});
addBox(BELT.x - 0.6, RF + 0.55, BELT.z - 1.5, BELT.x + 0.6, RF + 0.8, BELT.z, M.frame, {kit: PORT});
label('Приёмный порт', BELT.x, RF + 1.9, BELT.z - 0.15, 0.18);
mirror(17, 8.5, 20, RF + 7.2, B12.z1 - 0.03, Math.PI, {name: 'Зеркальная стена', code: 'MW-17', facts: [['Размер', '17 × 8,5 м'], ['Зачем', 'бокс кажется больше']], src: 'В сером прототипе зеркало — полированная панель, без отражений.'});
deco(27.25, RF + 2.42, -27.14, 28.65, RF + 2.5, -27.08, M.path, {edges: false, shadow: false});
boothFront(B12, {data: {name: 'Дверь бокса Б-12', code: 'ваш бокс', facts: [['Доступ', 'открыт для вас']]}, when: () => S.plat === 'up'});
// the light on the critical path: the ship under a warm light, a lit strip from the lift to the booth door
{
  const l = new THREE.PointLight('#FFE2BC', 18, 30, 1.4);
  l.position.set(SHIP.x, RF + 11, SHIP.z);
  scene.add(l);
  deco(28.2, RF + 0.005, -29.3, 55.6, RF + 0.02, -28.9, M.path, {edges: false, shadow: false});
  deco(27.7, RF + 0.005, -29.3, 28.2, RF + 0.02, -27.2, M.path, {edges: false, shadow: false});
}
// the bench by the west wall: put a module on it and open it up
const BENCH = {x: 10.75, z: -24.5};
let benchMod = null;
const BENCH_DATA = {name: 'Верстак', code: 'WB-4 v1', facts: () => [['Столешница', '0,8 × 4 м'], ['На нём', benchMod ? MODS[benchMod.userData.kind].code : 'пусто']],
  hint: () => benchMod ? '' : held && !isFuse(held) && held.userData.kind !== 'cup' ? 'E — положить модуль на верстак' : 'Сюда кладут модуль, чтобы вскрыть', use: () => toBench()};
{
  const b = addBox(10.35, RF, -26.5, 11.15, RF + 0.9, -22.5, M.prop, {kit: BENCH_DATA});
  mount(plat, b, b.userData.collider);
  mount(plat, deco(10.15, RF + 2.6, -26.3, 10.4, RF + 2.7, -22.7, M.warm, {edges: false, shadow: false}));
  mount(plat, deco(10.15, RF + 1.2, -26.4, 10.25, RF + 2.4, -22.6, M.frame, {kit: {name: 'Стенд с инструментом', code: 'TW-4', facts: [['Уровень', 'мастерская']]}}));
}

// ---------- Б-11: a module swap under a bridge crane ----------
buildShip(41, RF, -15, {name: 'Корабль соседа', code: 'S-12 v1 · чужой', facts: [['Работа', 'меняют силовой модуль']]}, {yaw: Math.PI / 2});
const CRANE = {name: 'Кран-балка', code: 'CR-5 v1', facts: [['Грузоподъёмность', '5 т'], ['Пролёт', '23,8 м']]};
deco(37.5, RF + 12, -26.8, 38.5, RF + 12.6, -3.2, M.frame, {kit: CRANE});
deco(37.2, RF + 11.4, -16.4, 38.8, RF + 12, -14.6, M.accent, {kit: CRANE});
const hook = new THREE.Group();
{
  const load = new THREE.Mesh(metricBox(1.6, 1.1, 1.4), M.prop);
  load.castShadow = true;
  load.add(new THREE.LineSegments(new THREE.EdgesGeometry(load.geometry), M.edge));
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.06, 10, 0.06), M.frame);
  cable.position.y = 5.5;
  hook.add(load, cable);
  hook.position.set(38, RF + 7, -15.5);
  scene.add(hook);
  thing(load, {name: 'Силовой модуль', code: 'PM-5 v2 · на крюке', facts: [['Масса', '410 кг']]});
}
npc(36, -25.4, Math.PI, N('Техник', 'Б-11', 'принимает модуль с крана'));
npc(45.5, -25.6, Math.PI + 0.5, N('Техник', 'Б-11', 'держит люк'));
boothFront(booth('Б-11'), shut('Б-11'));

// ---------- Б-13: a machine prints a part ----------
const PRINTER = {name: 'Станок-печатник', code: 'MP-5 v1', facts: [['Печатает', 'кронштейн корпуса'], ['Размер станка', 'по сложности детали']]};
for (const [px, pz] of [[-18, -18], [-12, -18], [-18, -12], [-12, -12]]) addBox(px - 0.1, RF, pz - 0.1, px + 0.1, RF + 4.2, pz + 0.1, M.frame, {kit: PRINTER});
for (const pz of [-18, -12]) deco(-18.1, RF + 4.0, pz - 0.1, -11.9, RF + 4.2, pz + 0.1, M.frame, {kit: PRINTER});
addBox(-17.4, RF, -17.4, -12.6, RF + 1.0, -12.6, M.prop, {kit: PRINTER});
const gantry = deco(-18, RF + 3.6, -15.15, -12, RF + 3.8, -14.85, M.frame);
const head = deco(-15.3, RF + 3.0, -15.3, -14.7, RF + 3.6, -14.7, M.accent);
const printed = deco(-16, RF + 1.0, -16, -14, RF + 2.4, -14, M.hull, {kit: {name: 'Кронштейн', code: 'печатается', facts: [['Материал', 'сплав, порошок']]}});
addBox(-23.5, RF, -4.0, -17.5, RF + 3.0, -3.1, M.prop, {kit: {name: 'Стеллаж', code: 'SH-6 v1', facts: [['На полках', 'готовые детали']]}});
for (let i = 0; i < 8; i++) deco(-23.2 + i * 0.7, RF + 3.0, -3.9, -22.7 + i * 0.7, RF + 3.3 + (i % 3) * 0.15, -3.3, i % 2 ? M.hull : M.frame);
npc(-9.5, -19, Math.PI / 2, N('Оператор', 'Б-13', 'следит за печатью'));
boothFront(booth('Б-13'), shut('Б-13'));

// ---------- Б-14: a module opened on the bench ----------
addBox(36, RF, -43.6, 48, RF + 0.9, -42.4, M.prop, {kit: {name: 'Верстак', code: 'WB-12 v1', facts: [['Столешница', '12 × 1,2 м'], ['Высота', '0,9 м']]}});
const OPENED = {name: 'Силовой модуль', code: 'PM-3 v1 · вскрыт', facts: [['Уровень', 'обслуживание в мастерской'], ['Части', 'разложены по порядку']]};
[[0.5, 0.3], [0.4, 0.5], [0.7, 0.2], [0.3, 0.4], [0.6, 0.25]].forEach(([w, h], i) => deco(39.5 + i * 1.1, RF + 0.9, -43.2, 39.5 + i * 1.1 + w, RF + 0.9 + h, -43.2 + w, i % 2 ? M.frame : M.accent, {kit: OPENED}));
npc(42, -41.4, 0, N('Техник', 'Б-14', 'разбирает модуль'));
npc(44.5, -41.6, -0.4, N('Ученик', 'Б-14', 'смотрит и запоминает'));
boothFront(booth('Б-14'), shut('Б-14'));

// ---------- Б-15: empty, with scrap that nobody owns ----------
const SCRAP = {name: 'Лом', code: 'без хозяина', facts: [['Внутри', 'обломки корпусов, кабель, старые модули']]};
addBox(16, RF, -43.5, 24, RF + 0.15, -38, M.frame, {kit: SCRAP});
{
  const r = rng(7);
  for (let i = 0; i < 40; i++) {
    const w = 0.3 + r() * 1.4, h = 0.2 + r() * 1.6, x = 16.2 + r() * 6.8, z = -43.3 + r() * 3.6;
    deco(x, RF + 0.15, z, x + w, RF + 0.15 + h, z + w * (0.5 + r()), i % 4 ? M.frame : M.hull, {kit: SCRAP});
  }
  deco(10, RF, -44.5, 15, RF + 2.4, -40.5, M.hull, {kit: {name: 'Обломок корпуса', code: 'без хозяина', facts: [['Было', 'нос малого корабля']]}});
}
const SCRAP_DOOR = {name: 'Дверь бокса Б-15', code: 'бокс свободен',
  facts: () => [['Внутри', 'лом без хозяина'], ['Доступ', S.scrap === 'open' ? 'открыт' : 'заперто']],
  hint: () => scrapHint(), use: () => askPermission(), act: () => hackLock()};
boothFront(booth('Б-15'), {data: SCRAP_DOOR, locked: () => S.scrap !== 'open'});

// ---------- Б-16: the mechanic and his speeder ----------
addBox(-8, RF + 0.6, -40.5, -4.6, RF + 1.3, -39, M.hull, {kit: {name: 'Спидер', code: 'SP-2 v1 · на ремонте', facts: [['Размер', '3,4 × 1,5 м']]}});
deco(-6.8, RF + 1.3, -40.1, -5.8, RF + 1.7, -39.4, M.accent);
for (const sx of [-7.4, -5.2]) addBox(sx - 0.2, RF, -40.1, sx + 0.2, RF + 0.6, -39.4, M.frame, {noPick: true});
addBox(-12, RF + 1.0, -44.9, -2, RF + 3.2, -44.8, M.frame, {kit: {name: 'Стена инструментов', code: 'TW-10', facts: [['Уровень', 'полевой и мастерской']]}});
const MECH_HOME = {x: 0, z: -38.5, yaw: Math.PI / 2};
const MECH_DATA = {name: 'Механик', code: 'NPC · Б-16',
  facts: () => [['Работа', '450 кр, всё сам'], ['Сейчас', mech ? (mech.phase === 'work' ? 'чинит ваш корабль' : 'идёт') : 'чинит спидер']],
  src: 'Статичный NPC: стоит у спидера, пока его не позовут через терминал.'};
const mechMan = npc(MECH_HOME.x, MECH_HOME.z, MECH_HOME.yaw, MECH_DATA, false);
boothFront(booth('Б-16'), shut('Б-16'));

// ---------- the city conveyor: a shaft with platforms going up and down ----------
const CS = {x0: -36, x1: -28.2, z0: -37, z1: -21, y0: -130, y1: -14};
deco(CS.x0 - 0.2, CS.y0, CS.z0 - 0.2, CS.x0, CS.y1, CS.z1 + 0.2, M.wall, {noPick: false});
deco(CS.x0, CS.y0, CS.z1, CS.x1, CS.y1, CS.z1 + 0.2, M.wall, {noPick: false});
deco(CS.x0, CS.y0, CS.z0 - 0.2, CS.x1, CS.y1, CS.z0, M.wall, {noPick: false});
deco(CS.x0, CS.y0 - 0.2, CS.z0, CS.x1, CS.y0, CS.z1, M.wall, {noPick: false});
deco(CS.x0, CS.y1, CS.z0, CS.x1, CS.y1 + 0.2, CS.z1, M.wall, {noPick: false});
deco(-28.2, CS.y0, CS.z0, -28.0, CS.y1, -31.1, M.wall, {noPick: false});
deco(-28.2, CS.y0, -26.9, -28.0, CS.y1, CS.z1, M.wall, {noPick: false});
deco(-28.2, CS.y0, -31.1, -28.0, RF - 0.3, -26.9, M.wall, {noPick: false});
deco(-28.2, RF + 4.2, -31.1, -28.0, CS.y1, -26.9, M.wall, {noPick: false});
deco(CS.x0 + 0.01, CS.y0 + 2, -29.2, CS.x0 + 0.05, CS.y1 - 2, -28.8, M.light, {edges: false, shadow: false});
for (let y = CS.y0 + 6; y < CS.y1; y += 8) for (const z of [CS.z0 + 0.02, CS.z1 - 0.06]) deco(CS.x0 + 0.5, y, z, CS.x1 - 0.5, y + 0.06, z + 0.04, M.light, {edges: false, shadow: false});
const lanesC = [];
{
  const r = rng(11), tones = [M.prop, M.accent, M.hull, M.frame];
  for (const [z, up] of [[-31.4, true], [-26.6, false]]) for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(metricBox(3, 0.25, 3), M.frame);
    const s = 1 + r() * 1.3;
    const crate = new THREE.Mesh(metricBox(s, s * (0.6 + r() * 0.5), s), tones[i % 4]);
    crate.position.y = 0.125 + crate.geometry.parameters.height / 2;
    crate.add(new THREE.LineSegments(new THREE.EdgesGeometry(crate.geometry), M.edge));
    g.add(base, crate);
    g.position.set(-32.1, 0, z);
    scene.add(g);
    thing(crate, {name: 'Груз на конвейере', code: up ? 'вверх, к станции' : 'вниз, к складам', facts: [['Ход', '2,5 м/с']]});
    lanesC.push({g, up, s: i * 7});
  }
}

// ---------- the hangar under the booths, open to the city and its traffic ----------
const HX = [-24, 50], HZ = [-36, 0.2];
// Hangar T-3 (ADR 0027, 0033): the service hall west of hangar 12, at the core's anchor, on the hangar's
// floor; a corridor of 28 m from the door in hangar 12's west wall to the door in the hall's east wall.
const T3_AT = [-80, HG, -40], T3_DOOR = [-26.6, -24.8];
addBox(HX[0], HG - 0.3, HZ[0], HX[1], HG, HZ[1], M.floor, {kit: FLOORP});
{
  const [px0, px1, pz0, pz1] = [B12.x0 - 0.15, B12.x1 + 0.15, -27.1, B12.z1 + 0.2];
  addBox(HX[0], HC, HZ[0], px0, HC + 0.2, HZ[1], M.wall);
  addBox(px1, HC, HZ[0], HX[1], HC + 0.2, HZ[1], M.wall);
  addBox(px0, HC, HZ[0], px1, HC + 0.2, pz0, M.wall);
  addBox(px0, HC, pz1, px1, HC + 0.2, HZ[1], M.wall);
  addBox(px0, HC, pz0, px0 + 0.3, RF - 0.3, pz1, M.wall);
  addBox(px1 - 0.3, HC, pz0, px1, RF - 0.3, pz1, M.wall);
  addBox(px0, HC, pz0, px1, RF - 0.3, pz0 + 0.2, M.wall);
  addBox(px0, HC, pz1 - 0.2, px1, RF - 0.3, pz1, M.wall);
  for (const [a, b, c, d] of [[px0 - 0.3, pz0 - 0.3, px1 + 0.3, pz0], [px0 - 0.3, pz1, px1 + 0.3, pz1 + 0.3], [px0 - 0.3, pz0, px0, pz1], [px1, pz0, px1 + 0.3, pz1]]) deco(a, HG, b, c, HG + 0.01, d, M.accent, {edges: false});
}
// the west wall, with the door of the corridor to Hangar T-3 (ADR 0033)
addBox(HX[0] - 0.2, HG, HZ[0] - 0.2, HX[0], HC, T3_DOOR[0], M.wall);
addBox(HX[0] - 0.2, HG, T3_DOOR[1], HX[0], HC, HZ[1], M.wall);
addBox(HX[0] - 0.2, HG + 2.2, T3_DOOR[0], HX[0], HC, T3_DOOR[1], M.wall);
label('Ангар Т-3 · цех обслуживания', HX[0] + 0.05, HG + 2.9, (T3_DOOR[0] + T3_DOOR[1]) / 2, 0.3);
// the east wall, with the door of the corridor to the lift of the spaceport (ADR 0042)
addBox(HX[1], HG, HZ[0] - 0.2, HX[1] + 0.2, HC, -30.0, M.wall);
addBox(HX[1], HG, -28.6, HX[1] + 0.2, HC, HZ[1], M.wall);
addBox(HX[1], HG + 2.2, -30.0, HX[1] + 0.2, HC, -28.6, M.wall);
label('Лифт · ремонтный цех, метро', HX[1] - 0.05, HG + 2.9, -29.3, 0.3);
{
  // the corridor from the door to the lift's landing at −90 m, 5.6 m inside the spaceport's block
  const [x0, x1, z0, z1] = [HX[1] + 0.2, 55.8, -30.6, -28.0];
  addBox(x0, HG - 0.3, z0, x1, HG, z1, M.floor, {kit: FLOORP});
  addBox(x0, HG, z0 - 0.2, x1, HG + 2.8, z0, M.wall);
  addBox(x0, HG, z1, x1, HG + 2.8, z1 + 0.2, M.wall);
  addBox(x0, HG + 2.6, z0 - 0.2, x1, HG + 2.8, z1 + 0.2, M.wall);
  lamp(x0 + 1.6, z0 + 0.4, x1 - 1.6, z1 - 0.4, HG + 2.6);
  deco(x0, HG + 0.005, -29.5, x1, HG + 0.02, -29.1, M.path, {edges: false, shadow: false});
  label('УРОВЕНЬ АНГАРОВ · −90', x1 - 0.1, HG + 2.45, -29.3, 0.22, '#FFB347');
}
addBox(HX[0], HG, HZ[0] - 0.2, HX[1], HC, HZ[0], M.wall);
addBox(HX[0], HG, HZ[1] - 0.3, HX[1], HC, HZ[1] - 0.25, M.field, {edges: false, noPick: true});
for (let x = HX[0] + 4; x < HX[1]; x += 9) lamp(x, -34, x + 0.4, -1, HC);
for (let x = HX[0] + 6; x < HX[1] - 2; x += 12) for (let z = -6; z < 0; z += 2) lamp(x - 0.15, z, x + 0.15, z + 0.8, HG + 0.02, M.warm);
// full but cheap: parked ships, stacks of containers, carts, the crew
buildShip(-14, HG, -14, {name: 'Малый корабль', code: 'S-12 v1 · на стоянке', facts: [['Владелец', 'сосед по цеху']]}, {yaw: Math.PI / 2});
buildShip(40, HG, -14, {name: 'Малый корабль', code: 'S-12 v1 · на стоянке', facts: [['Владелец', 'сосед по цеху']]}, {yaw: -Math.PI / 2});
{
  const r = rng(3), cont = [], mats = [M.accent, M.prop, M.frame, M.hull, M.soft];
  const STACKS = [[-22, -35, 6], [32, -35, 6]];
  for (const [x0, z0, nx] of STACKS) for (let i = 0; i < nx; i++) {
    const stack = 1 + Math.floor(r() * 3);
    for (let k = 0; k < stack; k++) cont.push([x0 + i * 2.6, HG + k * 2.6, z0, mats[Math.floor(r() * 5)]]);
  }
  const box = new THREE.BoxGeometry(2.44, 2.59, 6.06);
  for (const mat of mats) {
    const list = cont.filter(c => c[3] === mat);
    const im = new THREE.InstancedMesh(box, mat, list.length);
    list.forEach(([x, y, z], i) => { tmp.position.set(x + 1.22, y + 1.3, z + 3.03); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix); });
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
    thing(im, {name: 'Контейнер', code: 'стандарт 2,4 × 2,6 × 6 м', facts: [['Стандарт', 'один на весь город']]});
  }
  for (const [x0, z0, nx] of STACKS) solid(x0, HG, z0, x0 + nx * 2.6, HG + 7.8, z0 + 6.2);
}
const carts = [];
for (let i = 0; i < 5; i++) carts.push({m: deco(0, 0, 0, 1.4, 0.8, 2.0, i % 2 ? M.accent : M.prop), r: 6 + i * 2.5, p: i * 1.3});
npc(-6, -3, 0, N('Диспетчер ангара', 'ангар 12', 'считает вылеты'), true, HG);
npc(33, -8, Math.PI / 2, N('Техник', 'ангар 12', 'заправляет корабль'), true, HG);
npc(-20, -20, -Math.PI / 2, N('Грузчик', 'ангар 12', 'ждёт контейнер'), true, HG);
deco(44, HG + 12, -30, 50, HG + 16, -24, M.glassDoor, {kit: {name: 'Будка диспетчера', code: 'ангар 12', facts: [['Видно', 'весь ангар и проём']]}});
deco(-24, HC - 1.2, -20, 50, HC - 0.6, -19, M.frame);
label('Ангар 12 · выход в город', 13, HC - 2.2, HZ[1] - 0.6, 0.5);
label('УРОВЕНЬ 43', 13, HC - 4.2, HZ[1] - 0.6, 1.1, '#FFB347');
label('Поле: люди не пройдут, корабли пройдут', 13, HG + 4, HZ[1] - 0.6, 0.3);

// ---------- the corridor to Hangar T-3, the hall's place in the building and its apron ----------
{
  const [z0, z1] = T3_DOOR, x0 = T3_AT[0] + 28, x1 = HX[0] - 0.2;
  addBox(x0, HG - 0.3, z0 - 0.2, x1, HG, z1 + 0.2, M.floor, {kit: FLOORP});
  addBox(x0, HG, z0 - 0.4, x1, HG + 2.8, z0 - 0.2, M.wall);
  addBox(x0, HG, z1 + 0.2, x1, HG + 2.8, z1 + 0.4, M.wall);
  addBox(x0, HG + 2.6, z0 - 0.4, x1, HG + 2.8, z1 + 0.4, M.wall);
  for (let x = x0 + 3; x < x1 - 2; x += 6) lamp(x, z0 + 0.3, x + 1.2, z1 - 0.3, HG + 2.6);
  deco(x0, HG + 0.005, (z0 + z1) / 2 - 0.2, x1, HG + 0.02, (z0 + z1) / 2 + 0.2, M.path, {edges: false, shadow: false});
  // the spaceport's block goes on west under the hall and its apron, and over the hall
  const f = {edges: false, shadow: false};
  deco(T3_AT[0] - 28.5, GROUND - DEPTH, T3_AT[2] - 20.5, -40, HG - 0.3, HZ[1], M.facade, f);
  deco(T3_AT[0] - 28.5, HG + 17.4, T3_AT[2] - 20.5, -40, 160, T3_AT[2] + 19.6, M.facade, f);
  // the apron before the door of the hall: a deck open to the city behind a field, as at hangar 12
  addBox(T3_AT[0] - 28, HG - 0.3, T3_AT[2] + 20, T3_AT[0] + 36, HG, HZ[1], M.floor, {kit: {name: 'Перрон Ангара Т-3', code: 'космопорт', facts: [['Отсюда', 'корабли уходят в город']]}});
  addBox(T3_AT[0] + 36, HG, T3_AT[2] + 20, T3_AT[0] + 36.2, HC, HZ[1], M.wall);
  addBox(T3_AT[0] - 28.2, HG, T3_AT[2] + 20, T3_AT[0] - 28, HC, HZ[1], M.wall);
  addBox(T3_AT[0] - 28, HG, HZ[1] - 0.3, T3_AT[0] + 36, HC, HZ[1] - 0.25, M.field, {edges: false, noPick: true});
}

// ---------- the spaceport building: blocks around all of this; open at the hangar, the atrium and the station ----------
{
  const T = {x0: -40, x1: 145, z0: -100, z1: 0.25}, f = {edges: false, shadow: false, noPick: false};
  deco(T.x0, GROUND - DEPTH, T.z0, ATR.x0, HG - 0.3, T.z1, M.facade, f);
  for (const b of carve([T.x0, HC + 0.2, T.z0, ATR.x0, 160, T.z1], [[38, -1.9, -100.6, 56.1, 8.4, -27.2]])) deco(...b, M.facade, f);
  deco(T.x0, HG - 0.3, T.z0, HX[0] - 0.2, HC + 0.2, T.z1, M.facade, f);
  deco(HX[1] + 0.2, HG - 0.3, T.z0, ATR.x0, HC + 0.2, T.z1, M.facade, f);
  deco(HX[0] - 0.2, HG - 0.3, T.z0, HX[1] + 0.2, HC + 0.2, HZ[0] - 0.2, M.facade, f);
  deco(ATR.x1, GROUND - DEPTH, T.z0, T.x1, 160, T.z1, M.facade, f);
  deco(ATR.x0, GROUND - DEPTH, T.z0, ATR.x1, 160, ATR.z0, M.facade, f);
  deco(ATR.x0, GROUND - DEPTH, ATR.z1, ATR.x1, 160, T.z1, M.facade, f);
  deco(ATR.x0, GROUND - DEPTH, ATR.z0, ATR.x1, ATR.y0 - 0.5, ATR.z1, M.facade, f);
}

// ---------- the metro: one car on an open line from our tower to the spaceport ----------
const LINE = {x: 42, z0: HOME.z - 38, z1: -45};   // where the car's centre stops
LINE.len = LINE.z1 - LINE.z0;
const RIDE_T = 70;
// level out of our tower at the hub, down 80 m over the city, level into the spaceport
function trackY(z) { const a = HOME.z + 220, b = -420; return HOME.y + HUB - (HOME.y + HUB) * smooth(clamp01((z - a) / (b - a))); }
const TRAIN_DATA = {name: 'Поезд метро', code: 'MT-24 · линия 1', facts: [['Длина', '24 м'], ['Маршрут', 'наша башня — космопорт, 2 км'], ['В пути', '70 с']]};
const train = {g: new THREE.Group(), cols: [], doorCols: [], doors: [], state: 'stop', s: 0, t: 0, from: 0, to: 0, open: 1, wait: 0, left: true, pos: new THREE.Vector3()};
{
  const g = train.g;
  scene.add(g);
  const part = (x0, y0, z0, x1, y1, z1, mat, o = {}) => {
    const m = new THREE.Mesh(metricBox(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = !mat.transparent;
    m.receiveShadow = true;
    if (o.edges !== false && !mat.transparent) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), M.edge));
    g.add(m);
    if (o.data !== null) thing(m, o.data || TRAIN_DATA);
    if (o.col) {
      const c = {min: new THREE.Vector3(), max: new THREE.Vector3(), on: true};
      colliders.push(c);
      (o.door ? train.doorCols : train.cols).push({c, lmin: new THREE.Vector3(x0, y0, z0), lmax: new THREE.Vector3(x1, y1, z1)});
    }
    return m;
  };
  part(-1.8, -0.9, -12, 1.8, 0, 12, M.hull, {col: true});
  part(-1.7, -0.01, -11.9, 1.7, 0.01, 11.9, M.floor, {edges: false});
  part(-1.8, 2.6, -12, 1.8, 2.85, 12, M.hull, {col: true});
  part(-1.8, 0, -12, -1.7, 0.9, 12, M.hull, {col: true});
  part(-1.79, 0.9, -12, -1.71, 2.6, 12, M.glass, {edges: false, col: true});
  for (let z = -12; z <= 12; z += 3) part(-1.82, 0.9, z - 0.06, -1.68, 2.6, z + 0.06, M.frame, {edges: false});
  for (const [a, b] of [[-12, -6], [-4.4, 4.4], [6, 12]]) {
    part(1.7, 0, a, 1.8, 0.9, b, M.hull, {col: true});
    part(1.71, 0.9, a, 1.79, 2.6, b, M.glass, {edges: false, col: true});
  }
  const DOOR = {name: 'Дверь поезда', code: 'MT-24', facts: [['Открывается', 'на остановке']]};
  for (const z0 of [-6, 4.4]) {
    part(1.7, 2.2, z0, 1.8, 2.6, z0 + 1.6, M.hull);
    for (const k of [0, 1]) {
      const m = part(1.72, 0, z0 + k * 0.8, 1.78, 2.2, z0 + 0.8 + k * 0.8, M.glassDoor, {edges: false, col: true, door: true, data: DOOR});
      train.doors.push({m, z: m.position.z, dir: k ? 1 : -1});
    }
    part(1.8, 2.25, z0, 1.86, 2.35, z0 + 1.6, M.path, {edges: false, data: null});
  }
  for (const sg of [-1, 1]) {
    const za = sg > 0 ? 11.9 : -12, zb = za + 0.1;
    part(-1.8, 0, za, 1.8, 0.9, zb, M.hull, {col: true});
    part(-1.8, 0.9, za, 1.8, 2.6, zb, M.glass, {edges: false, col: true});
    part(-1.4, -0.6, sg > 0 ? 12 : -12.06, 1.4, -0.35, sg > 0 ? 12.06 : -12, sg > 0 ? M.light : new THREE.MeshBasicMaterial({color: '#FF3B2F'}), {edges: false, data: null});
    part(sg * 1.8 - 0.03, -0.75, -12, sg * 1.8 + 0.03, -0.55, 12, new THREE.MeshBasicMaterial({color: '#59D2E0'}), {edges: false, data: null});
  }
  for (const [a, b] of [[-11, -7], [-3.5, 3.5], [7, 11]]) part(-1.7, 0, a, -1.25, 0.45, b, M.soft, {data: {name: 'Сиденье', code: 'MT-24', facts: []}});
  for (const z of [-8, -2, 2, 8]) part(-0.04, 0, z - 0.04, 0.04, 2.6, z + 0.04, M.frame, {edges: false, data: null});
  for (const z of [-9, -4.5, 0, 4.5, 9]) part(-0.15, 2.57, z - 1.1, 0.15, 2.6, z + 1.1, M.warm, {edges: false, data: null});
  for (const [x, z, yaw] of [[-1.0, -9, Math.PI / 2], [0.8, 3, 0.4]]) {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.36, 6, 16), M.npc);
    body.position.set(x, 0.9, z);
    body.rotation.y = yaw;
    g.add(body);
    thing(body, {name: 'Пассажир', code: 'NPC · метро', facts: [['Едет', 'в космопорт, на смену']], src: 'Статичный NPC: едет вместе с вами.'});
  }
  train.pos.set(LINE.x, trackY(LINE.z0), LINE.z0);
  g.position.copy(train.pos);
  for (const c of [...train.cols, ...train.doorCols]) { c.c.min.copy(c.lmin).add(train.pos); c.c.max.copy(c.lmax).add(train.pos); }
}
// the line: a beam over the city on pylons that go down into the haze, lit edges, a lamp every 50 m
{
  const seg = [], lampsL = [], pyl = [], z0 = HOME.z + 16, z1 = -100, n = Math.ceil((z1 - z0) / 20);
  for (let i = 0; i < n; i++) {
    const za = z0 + (z1 - z0) * i / n, zb = z0 + (z1 - z0) * (i + 1) / n, ya = trackY(za), yb = trackY(zb);
    seg.push([(za + zb) / 2, (ya + yb) / 2, Math.hypot(zb - za, yb - ya), Math.atan2(yb - ya, zb - za)]);
  }
  for (let z = z0 + 10; z < z1; z += 50) lampsL.push(z);
  for (let z = z0 + 104; z < z1 - 20; z += 120) pyl.push(z);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const beam = new THREE.InstancedMesh(box, M.frame, seg.length), edge = new THREE.InstancedMesh(box, M.path, seg.length * 2);
  seg.forEach(([z, y, len, a], i) => {
    tmp.rotation.set(-a, 0, 0);
    tmp.position.set(LINE.x, y - 1.6, z); tmp.scale.set(6.8, 1.4, len + 0.3); tmp.updateMatrix(); beam.setMatrixAt(i, tmp.matrix);
    for (const sg of [0, 1]) { tmp.position.set(LINE.x + (sg ? 3.3 : -3.3), y - 0.75, z); tmp.scale.set(0.3, 0.35, len + 0.3); tmp.updateMatrix(); edge.setMatrixAt(i * 2 + sg, tmp.matrix); }
  });
  const lm = new THREE.InstancedMesh(box, M.warm, lampsL.length * 2);
  lampsL.forEach((z, i) => { for (const sg of [0, 1]) { tmp.rotation.set(0, 0, 0); tmp.position.set(LINE.x + (sg ? 3.6 : -3.6), trackY(z) + 0.4, z); tmp.scale.set(0.9, 0.9, 0.9); tmp.updateMatrix(); lm.setMatrixAt(i * 2 + sg, tmp.matrix); } });
  const pm = new THREE.InstancedMesh(box, M.facade, pyl.length);
  pyl.forEach((z, i) => { const top = trackY(z) - 2.3, bot = GROUND - DEPTH; tmp.rotation.set(0, 0, 0); tmp.position.set(LINE.x, (top + bot) / 2, z); tmp.scale.set(3, top - bot, 3); tmp.updateMatrix(); pm.setMatrixAt(i, tmp.matrix); });
  const lineData = {name: 'Линия метро 1', code: 'наша башня — космопорт', level: 'объект', facts: [['Длина', '2 км'], ['Поезд', 'по посадке, 70 с в пути']]};
  for (const m of [beam, pm]) { m.userData.landmark = lineData; pickables.push(m); }
  scene.add(beam, edge, lm, pm);
}
// The spaceport roof, 400 m over the zero level: pads, parked ships, ships coming and going,
// and a beacon with a beam of light that the hab window sees 2 km away.
const portShips = [];
const beacon = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({color: '#FF8A3D'}));
{
  for (const [x, z] of [[0, -50], [100, -50]]) {
    deco(x - 20, 160, z - 20, x + 20, 160.4, z + 20, M.dark, {edges: false});
    for (const [a, b, c, d] of [[-20, -20, 20, -19], [-20, 19, 20, 20], [-20, -20, -19, 20], [19, -20, 20, 20]]) deco(x + a, 160.4, z + b, x + c, 160.6, z + d, M.path, {edges: false, shadow: false});
  }
  buildShip(0, 160.4, -50, {name: 'Корабль на площадке', code: 'S-12 v1 · космопорт', facts: [['Ждёт', 'груз']]}, {yaw: 0.6});
  for (const [x, z, ph] of [[100, -50, 0], [50, -20, 2.4]]) {
    const sh = buildShip(x, 160.4, z, {name: 'Корабль', code: 'S-12 v1 · взлёт и посадка', facts: [['Космопорт', 'ремонтные цеха, ангары']]}, {yaw: ph});
    sh.cols.forEach(c => { c.on = false; });
    portShips.push({g: sh.g, x, z, ph});
  }
  deco(48, 160, -52, 52, 232, -48, M.frame, {noPick: false, kit: {name: 'Маяк космопорта', code: 'BC-1', facts: [['Высота', '72 м над крышей'], ['Видно', 'из окна хаба, за 2 км']]}});
  beacon.position.set(50, 236, -50);
  scene.add(beacon);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9, 2400, 9), new THREE.MeshBasicMaterial({color: '#FFB36B', transparent: true, opacity: 0.3, depthWrite: false}));
  beam.position.set(50, 236 + 1200, -50);
  scene.add(beam);
}

// ========== THE MEGACITY ==========
// Area18: towers to the horizon, a crevasse bridged by walkways, levels down to
// the bottom. Lorville and Blade Runner: megastructures, haze, neon, traffic.
const CELL = 200, STREET = 24;
const CREV = {x0: -3000, x1: 3000, z0: 300, z1: 420, depth: 420};
const LIFT = {x: 3000, z: 22000, top: 400000};
const RING = {x: 900, z: 2600};
const SKY_HIGH = new THREE.Color('#16223A'), SPACE = new THREE.Color('#03060C'), WARM = new THREE.Color('#5A3A30'), DEEPC = new THREE.Color('#2A1A14');
{
  const R0 = 1e6;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(R0, 48, 32), new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false}));
  const pos = sky.geometry.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const e = pos.getY(i) / R0;
    if (e < 0) c.copy(HAZE).lerp(DEEPC, smooth(clamp01(-e / 0.4)));
    else { c.copy(WARM).lerp(HAZE, smooth(clamp01(e / 0.06))); c.lerp(SKY_HIGH, smooth(clamp01((e - 0.04) / 0.3))); c.lerp(SPACE, smooth(clamp01((e - 0.3) / 0.6))); }
    col.push(c.r, c.g, c.b);
  }
  sky.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sky.renderOrder = -1;
  scene.add(sky);
  const r = rng(31), stars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: '#DDE6F5', fog: false}), 1600);
  for (let i = 0; i < 1600; i++) {
    const az = r() * Math.PI * 2, el = 0.25 + r() * 1.3, R1 = 9e5;
    tmp.position.set(R1 * Math.cos(el) * Math.cos(az), R1 * Math.sin(el), R1 * Math.cos(el) * Math.sin(az)); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(900 + r() * 1400); tmp.updateMatrix();
    stars.setMatrixAt(i, tmp.matrix);
  }
  scene.add(stars);
}
// No ground: layers of haze below the zero level, so depth reads from above.
for (const [y, o] of [[-120, 0.05], [-420, 0.08], [-850, 0.11]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshBasicMaterial({color: '#6A4A3A', transparent: true, opacity: o, depthWrite: false, fog: false, side: THREE.DoubleSide}));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, GROUND + y, 8000);
  scene.add(m);
}
// Buildings by Pixel City's rules, in types of very different size: blocks with
// a wide base, towers on a stylobate, slabs, needles, low filler, and superblocks
// of four cells under one podium. Then megastructures after Blade Runner and Lorville.
const B = [];      // buildings, for their passports
const tiers = [];  // boxes: {x, z, w, d, y0, y1, b}
const signs = [], tops = [], antennas = [];
const rand = rng(42);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const lognorm = (m, s) => m * Math.min(3, Math.max(0.3, Math.exp(s * gauss())));
const HQ = {x: 4200, z: 7600}, WALL = {x0: 2900, x1: 5500, z0: 6300, z1: 8900};
const STACKS = [[3300, 6800], [3450, 6660], [5150, 8450], [5020, 8600], [3260, 8560]];
const MEGA = [  // rectangles the ordinary blocks keep out of
  [-200, -160, 300, 280], [RING.x - 250, RING.z - 250, RING.x + 250, RING.z + 250],
  [-4050, 5050, -2550, 6550], [-2200, 6500, -1200, 7500],
  [HQ.x - 420, HQ.z - 420, HQ.x + 420, HQ.z + 420],
  [WALL.x0 - 70, WALL.z0 - 70, WALL.x1 + 70, WALL.z0 + 70], [WALL.x0 - 70, WALL.z1 - 70, WALL.x1 + 70, WALL.z1 + 70],
  [WALL.x0 - 70, WALL.z0, WALL.x0 + 70, WALL.z1], [WALL.x1 - 70, WALL.z0, WALL.x1 + 70, WALL.z1],
  ...STACKS.map(([x, z]) => [x - 60, z - 60, x + 60, z + 60]),
  [-6500, 11800, -500, 12200], [1200, 9600, 1600, 10000]
];
// Our block around the hab's tower is packed tight, as in Area18; a canyon 64 m wide runs
// from it to the spaceport with the metro and two traffic lanes in it.
const NB = {x0: -480, x1: 560, z0: -2450, z1: -1300};
MEGA.push([NB.x0, NB.z0, NB.x1, NB.z1], [10, -1300, 74, -100]);
// the first flight leaves north and climbs toward the lift: towers along its line stay below it
function flightCap(x, z) {
  const ax = 12, az = 25, dx = 2588, dz = 15475;
  const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  if (Math.hypot(x - ax - t * dx, z - az - t * dz) > 450) return Infinity;
  const d = Math.hypot(x, z);
  return d < 1000 ? 150 : d < 2500 ? 280 : d < 5000 ? 520 : d < 8000 ? 720 : 1000;
}
const TYPE = {cluster: 'Башня города', wide: 'Квартальный блок', stylo: 'Башня на стилобате', slab: 'Пластина', needle: 'Игла', low: 'Малоэтажный дом', super: 'Суперблок'};
function crown(t, h) {
  const a = {x: t.x, z: t.z, y0: h, y1: h + 12 + rand() * 50, w: Math.max(1.2, t.w * 0.05)};
  antennas.push(a);
  tops.push({x: t.x, z: t.z, y: a.y1 + 1, red: true});
  for (const [sx, sz] of [[-1, -1], [1, 1]]) tops.push({x: t.x + sx * t.w / 2, z: t.z + sz * t.d / 2, y: h + 1});
}
function sign(base) {
  const face = Math.floor(rand() * 4), vert = rand() < 0.65;
  const hs = vert ? 10 + rand() * 30 : 3 + rand() * 3, ws = vert ? 3 + rand() * 3 : Math.min(base.w, base.d) * (0.4 + rand() * 0.4);
  const ys = Math.min(base.y1 - hs / 2 - 4, base.y0 + 18 + rand() * 120);
  if (ys < base.y0 + hs / 2 + 4) return;
  const off = [[base.w / 2 + 0.6, 0], [-base.w / 2 - 0.6, 0], [0, base.d / 2 + 0.6], [0, -base.d / 2 - 0.6]][face];
  const along = face < 2 ? 'z' : 'x';
  signs.push({x: base.x + off[0], z: base.z + off[1], y: ys, w: along === 'x' ? ws : 1, d: along === 'z' ? ws : 1, h: hs, c: Math.floor(rand() * NEON.length)});
}
// tiers that step back from y0 to h
function stepped(b, x, z, w, d, y0, h, n, shrink) {
  let y = y0, tw = w, td = d, tx = x, tz = z;
  for (let k = 0; k < n && y < h - 4; k++) {
    const y1 = k === n - 1 ? h : Math.min(h, y + (h - y) * (0.35 + rand() * 0.35));
    tiers.push({x: tx, z: tz, w: tw, d: td, y0: y, y1, b});
    y = y1;
    const nw = tw * (shrink + rand() * 0.2), nd = td * (shrink + rand() * 0.2);
    tx += (rand() - 0.5) * (tw - nw) * 0.8; tz += (rand() - 0.5) * (td - nd) * 0.8; tw = nw; td = nd;
  }
  if (y < h) tiers.push({x: tx, z: tz, w: tw, d: td, y0: y, y1: h, b});
}
function building(type, x, z, w, d, h) {
  const b = B.length, first = tiers.length;
  B.push({name: TYPE[type], h, w, d});
  if (type === 'wide') stepped(b, x, z, w, d, 0, h, 2 + Math.floor(rand() * 3), 0.55);
  else if (type === 'stylo') {
    const ph = 18 + rand() * 30, mh = ph + (h - ph) * (0.25 + rand() * 0.2);
    tiers.push({x, z, w, d, y0: 0, y1: ph, b}, {x, z, w: w * 0.6, d: d * 0.6, y0: ph, y1: mh, b}, {x, z, w: w * 0.34, d: d * 0.34, y0: mh, y1: h, b});
  } else if (type !== 'cluster') tiers.push({x, z, w, d, y0: 0, y1: h, b});
  else {
    const r = rand();
    if (r < 0.5) stepped(b, x, z, w, d, 0, h, 4, 0.6);
    else if (r < 0.75) { const ph = 14 + rand() * 30; tiers.push({x, z, w, d, y0: 0, y1: Math.min(ph, h), b}); if (h > ph + 10) tiers.push({x, z, w: w * 0.62, d: d * 0.62, y0: ph, y1: h, b}); }
    else tiers.push({x, z, w, d, y0: 0, y1: h, b});
  }
  if (h > 140) crown(tiers[tiers.length - 1], h);
  if (rand() < 0.4) sign(tiers[first]);
  B[b].t0 = first;
  B[b].t1 = tiers.length - 1;
  return b;
}
// Districts with a style of their own, the way each faction in Avorion builds in its
// own colours: a palette for the walls, a neon accent, how often towers wear light rings.
const STYLES = [
  {tones: ['#C9B49A', '#B8A48C', '#D6C3A6'], neon: 0, ring: 0.25}, {tones: ['#A7ABAE', '#9EA4A6', '#B5B8B8'], neon: 1, ring: 0.15},
  {tones: ['#5E6B78', '#4F5A66', '#6E7A86'], neon: 2, ring: 0.45}, {tones: ['#E6E4DE', '#DCDAD2', '#F0EEE8'], neon: 3, ring: 0.2},
  {tones: ['#7FA9AE', '#6E9AA0', '#8FB8BB'], neon: 1, ring: 0.35}, {tones: ['#9A6E55', '#8A5E48', '#A87C62'], neon: 4, ring: 0.2},
  {tones: ['#6A6A70', '#5C5C62', '#77777D'], neon: 0, ring: 0.4}];
const DIST = (() => { const r = rng(17); return Array.from({length: 18}, (_, i) => ({x: -6000 + r() * 12000, z: -2900 + r() * 15000, s: STYLES[i % STYLES.length]})); })();
const styleAt = (x, z) => { let best = DIST[0], bd = Infinity; for (const d of DIST) { const q = (x - d.x) ** 2 + (z - d.z) ** 2; if (q < bd) { bd = q; best = d; } } return best.s; };
const blocked = (x0, z0, x1, z1) => MEGA.some(([a, b, c, d]) => x1 > a && x0 < c && z1 > b && z0 < d);
const used = new Set();
// superblocks: four cells under one podium, across the street in the middle (never a traffic lane)
{
  let n = 0;
  for (let k = 0; k < 600 && n < 36; k++) {
    const gx = -18 + Math.floor(rand() * 36), gz = 2 + Math.floor(rand() * 44);
    if (((gx % 3) + 3) % 3 === 0 || gz % 3 === 0) continue;
    const cells = [[gx, gz], [gx + 1, gz], [gx, gz + 1], [gx + 1, gz + 1]];
    if (cells.some(([a, c]) => used.has(a + ',' + c))) continue;
    const cx = gx * CELL + CELL / 2, cz = gz * CELL + CELL / 2, W = 2 * CELL - STREET - 8;
    if (blocked(cx - W / 2, cz - W / 2, cx + W / 2, cz + W / 2)) continue;
    cells.forEach(([a, c]) => used.add(a + ',' + c));
    n++;
    const b = B.length, ph = 25 + rand() * 45, style = rand(), cap = flightCap(cx, cz);
    B.push({name: TYPE.super, h: ph, w: W, d: W});
    tiers.push({x: cx, z: cz, w: W, d: W, y0: 0, y1: ph, b});
    let top = ph;
    if (style < 0.35) {
      top = Math.min(cap, 220 + rand() * 420);
      const steps = 5 + Math.floor(rand() * 4);
      for (let i = 0; i < steps; i++) { const sz = W * 0.86 * (1 - i / steps * 0.8); tiers.push({x: cx, z: cz, w: sz, d: sz, y0: ph + (top - ph) * i / steps, y1: ph + (top - ph) * (i + 1) / steps, b}); }
      crown(tiers[tiers.length - 1], top);
    } else if (style < 0.75) {
      for (const [a, c] of cells) {
        if (rand() < 0.2) continue;
        const w = 45 + rand() * 65, d = w * (0.75 + rand() * 0.5), h = Math.min(cap, ph + lognorm(260, 0.4));
        stepped(b, a * CELL, c * CELL, w, d, ph, h, 1 + Math.floor(rand() * 3), 0.7);
        crown(tiers[tiers.length - 1], h);
        top = Math.max(top, h);
      }
    } else {
      const h = Math.min(cap, ph + 80 + rand() * 200);
      for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) tiers.push({x: cx + sx * W * 0.38, z: cz + sz * W * 0.38, w: sx ? 34 : W * 0.8, d: sz ? 34 : W * 0.8, y0: ph, y1: h, b});
      top = h;
    }
    B[b].h = top;
    if (rand() < 0.7) sign(tiers[tiers.length - 1]);
  }
}
for (let gx = -30; gx <= 30; gx++) for (let gz = -14; gz <= 60; gz++) {
  if (used.has(gx + ',' + gz)) continue;
  const cx = gx * CELL, cz = gz * CELL, dist = Math.hypot(cx - 50, cz + 50);
  if (rand() > (dist < 2500 ? 0.85 : dist < 7000 ? 0.62 : 0.42)) continue;
  const room = CELL - STREET - 8, made = [], zone = dist < 3000 ? 1.35 : dist < 8000 ? 1.1 : 0.7;
  const one = (type, w, d, h) => {
    const x = cx + (rand() - 0.5) * (room - w), z = cz + (rand() - 0.5) * (room - d);
    if (blocked(x - w / 2, z - d / 2, x + w / 2, z + d / 2)) return;
    h = Math.min(h, flightCap(x, z));
    made.push({b: building(type, x, z, w, d, h), x, z, h});
  };
  const pick = rand();
  if (pick < 0.12) one('wide', 110 + rand() * 55, 110 + rand() * 55, lognorm(90, 0.5) * zone);
  else if (pick < 0.26) { const s = 115 + rand() * 50; one('stylo', s, s * (0.8 + rand() * 0.2), Math.max(150, lognorm(330, 0.35) * zone)); }
  else if (pick < 0.38) { for (let i = 1 + (rand() < 0.5); i > 0; i--) rand() < 0.5 ? one('slab', 120 + rand() * 45, 22 + rand() * 14, lognorm(170, 0.4) * zone) : one('slab', 22 + rand() * 14, 120 + rand() * 45, lognorm(170, 0.4) * zone); }
  else if (pick < 0.5) { for (let i = 1 + Math.floor(rand() * 3); i > 0; i--) { const w = 14 + rand() * 14; one('needle', w, w, Math.max(180, lognorm(380, 0.35) * zone)); } }
  else for (let i = 2 + Math.floor(rand() * 3); i > 0; i--) {
    if (rand() < 0.3) one('low', 20 + rand() * 45, 20 + rand() * 45, 8 + rand() * 35);
    else one('cluster', 26 + rand() * 48, 26 + rand() * 48, lognorm(150, 0.55) * zone);
  }
  if (made.length >= 2 && made[0].h > 100 && made[1].h > 100 && rand() < 0.6) {
    const [a, b] = made, y = 40 + rand() * (Math.min(a.h, b.h) - 60);
    if (Math.abs(a.x - b.x) > Math.abs(a.z - b.z)) tiers.push({x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: Math.abs(a.x - b.x), d: 8, y0: y, y1: y + 6, b: a.b});
    else tiers.push({x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: 8, d: Math.abs(a.z - b.z), y0: y, y1: y + 6, b: a.b});
  }
}
// Our tower: 700 m over the zero level on a wide foundation. The hab, the corridor, the hub
// and the metro tunnel are cut out of it, so the outside lift and the car look into them.
{
  const b = B.length, Y = y => y + HOME.y - GROUND;
  B.push({name: 'Наша башня', h: Y(140), w: 76, d: 72});
  const holes = [[39.5, -0.3, -31.4, 56.3, 3.3, -27.2], [25.8, HUB - 1.9, -64.2, 56.3, HUB + 10.3, -11.8], [39.2, HUB - 1.9, -12, 44.8, HUB + 3.8, 16.5],
    [-20.5, HUB - 0.6, -64.2, 26, HUB + 3.9, -60.6]];   // the passage from the hub to the plaza on the west face
  for (const box of [[-20, -9999, -72, 56, 90, 0.25], [-20, -9999, 0.25, 56, -14, 16], [-70, -9999, -150, 110, -310, 120], [-4, 90, -56, 40, 140, -16]]) {
    for (const [x0, y0, z0, x1, y1, z1] of carve(box, holes)) tiers.push({x: HOME.x + (x0 + x1) / 2, z: HOME.z + (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y0: y0 < -9000 ? 0 : Y(y0), y1: Y(y1), b});
  }
  antennas.push({x: HOME.x + 18, z: HOME.z - 36, y0: Y(140), y1: Y(200), w: 3});
  tops.push({x: HOME.x + 18, z: HOME.z - 36, y: Y(202), red: true});
}
// the decks across the canyon, high and low: the people of the city walk on them (see «the people on the bridges»)
let CANYON_HIGH = [];
const CANYON_LOW = [];
// The block: rows of plots with narrow gaps, each plot a tower on a podium as wide as the plot.
// Next to the canyon the towers are taller than the hab, so the window looks into a street, not a void.
{
  const r = rng(61), CY = [6, 78], skipR = [-75, -2160, 115, -1875];
  const streets = [[-1880, -1852], [-1608, -1580]];
  const plot = (xa, xb, za, zb) => {
    if (xb - xa < 18 || zb - za < 18) return;
    if (xb > skipR[0] && xa < skipR[2] && zb > skipR[1] && za < skipR[3]) return;
    const w = xb - xa, d = zb - za, x = (xa + xb) / 2, z = (za + zb) / 2, near = Math.hypot(x - 42, z + 2000);
    let h = near < 520 ? Math.max(420, lognorm(620, 0.25)) : lognorm(420, 0.35);
    // on the canyon: tall towers set back behind their podiums, and lower blocks whose roofs the window looks down on
    const edge = xb > CY[0] - 2 && xa < CY[1] + 2 && z > -1990 && z < -1300, away = edge ? (x < 42 ? -1 : 1) : 0;
    if (edge) { const k = r(); h = k < 0.45 ? 640 + r() * 260 : k < 0.8 ? 300 + r() * 220 : 140 + r() * 120; }
    const bi = B.length, first = tiers.length, ph = Math.min(h, (edge ? 60 : 110) + r() * 170);
    B.push({name: 'Башня квартала', h, w, d});
    tiers.push({x, z, w, d, y0: 0, y1: ph, b: bi});
    if (h > ph + 20) {
      const k = r();
      if (k < 0.4) stepped(bi, x, z, w * 0.9, d * 0.9, ph, h, 3, 0.8);
      else if (k < 0.75 || edge) tiers.push({x: x + (edge ? away * w * 0.16 : (r() - 0.5) * w * 0.1), z: z + (r() - 0.5) * d * 0.1, w: w * (edge ? 0.66 : 0.82), d: d * 0.82, y0: ph, y1: h, b: bi});
      else {
        const sx = w > d;
        for (const sg of [-1, 1]) tiers.push({x: x + (sx ? sg * w * 0.25 : 0), z: z + (sx ? 0 : sg * d * 0.25), w: sx ? w * 0.42 : w * 0.8, d: sx ? d * 0.8 : d * 0.42, y0: ph, y1: sg > 0 ? h : ph + (h - ph) * 0.85, b: bi});
        const yl = ph + (h - ph) * (0.3 + r() * 0.4);
        tiers.push({x, z, w: sx ? w * 0.2 : 8, d: sx ? 8 : d * 0.2, y0: yl, y1: yl + 6, b: bi});
      }
    }
    if (h > 140) crown(tiers[tiers.length - 1], h);
    if (r() < 0.6) sign(tiers[first]);
    if (r() < 0.5) sign(tiers[tiers.length - 1]);
    B[bi].t0 = first;
    B[bi].t1 = tiers.length - 1;
  };
  let z = NB.z0;
  while (z < NB.z1 - 30) {
    let z1 = Math.min(NB.z1, z + 40 + r() * 50);
    const st = streets.find(([a, c]) => z1 > a && z < c);
    if (st && st[0] - z < 30) { z = st[1]; continue; }
    if (st) z1 = st[0];
    for (const [from, to, dir] of [[CY[0], NB.x0, -1], [CY[1], NB.x1, 1]]) {
      let x = from;
      while ((to - x) * dir > 25) {
        const w = Math.min(Math.abs(to - x), 30 + r() * 50), gap = 8 + r() * 8;
        plot(dir > 0 ? x : x - w, dir > 0 ? x + w : x, z, z1);
        x += dir * (w + gap);
      }
    }
    if (z1 < -2165) plot(CY[0] + 9, CY[1] - 9, z, z1);
    z = st ? st[1] : z1 + 10 + r() * 8;
  }
  // bridges across the canyon at many heights; a thicker one carries the canyon traffic
  const bb = B.length;
  B.push({name: 'Мост через каньон', h: 5, w: 72, d: 8});
  for (const [zb, yb, wb] of CANYON_HIGH = [[-1935, 520, 9], [-1890, 600, 7], [-1840, 430, 10], [-1770, 520, 8], [-1700, 660, 9], [-1640, 350, 12], [-1530, 560, 8], [-1450, 500, 10], [-1370, 610, 7]]) {
    tiers.push({x: 42, z: zb, w: 74, d: wb, y0: yb, y1: yb + 5, b: bb});
    signs.push({x: 42, z: zb, y: yb - 0.4, w: 74, d: 0.6, h: 0.35, c: 3});
  }
  // the plaza tier gets its own footbridges, warm-lit, clear of the metro line by more than 12 m (the slice:
  // «с плазы видна расщелина с мостами»; three layers of traffic: craft above, the monorail, people on bridges)
  const pb = B.length;
  B.push({name: 'Пешеходный мост яруса-площади', h: 4, w: 72, d: 6});
  for (const [zb, yb] of [[-1915, 150], [-1860, 230], [-1810, 290], [-1730, 190], [-1610, 260], [-1490, 120]]) {
    if (Math.abs(GROUND + yb + 2 - trackY(zb)) < 12) continue;
    tiers.push({x: 42, z: zb, w: 74, d: 6, y0: yb, y1: yb + 4, b: pb});
    signs.push({x: 42, z: zb - 3.1, y: yb + 4.6, w: 72, d: 0.3, h: 0.3, c: 4});
    signs.push({x: 42, z: zb + 3.1, y: yb + 4.6, w: 72, d: 0.3, h: 0.3, c: 4});
    CANYON_LOW.push([zb, yb, 6]);
  }
  const tb = B.length;
  B.push({name: 'Транспортный мост', h: 38, w: 72, d: 12});
  tiers.push({x: 42, z: -1560, w: 74, d: 12, y0: 366, y1: 404, b: tb});
  signs.push({x: 42, z: -1566.5, y: 385, w: 60, d: 1, h: 3, c: 0});
  // neon on the canyon walls, facing the window
  for (const [x, zs, y, d, h, c] of [[6.6, -1945, 545, 5, 34, 1], [77.4, -1918, 585, 4, 40, 2], [6.6, -1822, 470, 18, 5, 4], [77.4, -1760, 625, 6, 30, 0], [6.6, -1690, 600, 4, 26, 3], [77.4, -1640, 450, 22, 5, 1]]) signs.push({x, z: zs, y, w: 1, d, h, c});
}
// ---------- the people on the bridges, and a monorail through the towers (the slice's three layers) ----------
// Every deck across the canyon carries people walking both ways: one instanced crowd, one draw. A second
// line, a monorail at 210 m, crosses the canyon west to east through the towers, its car lit from inside.
const crowd = {list: [], mesh: null, m: new THREE.Matrix4()};
{
  const decks = [...CANYON_HIGH.map(([z, y, w]) => [z, y + 5, w]), ...CANYON_LOW.map(([z, y, w]) => [z, y + 4, w])];
  for (const [z, y, w] of decks) for (let i = 0; i < 7; i++) crowd.list.push({z: z + (i % 2 ? 1 : -1) * w * 0.25, y: GROUND + y, s: (i * 0.137) % 1, v: (i % 2 ? 1 : -1) * (1.1 + (i % 3) * 0.25) / 72});
  crowd.mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.3, 1.2, 2, 6), new THREE.MeshBasicMaterial({color: '#D8C2A4'}), crowd.list.length);
  crowd.mesh.frustumCulled = false;
  scene.add(crowd.mesh);
}
const MONO = {y: GROUND + 210, z: -1665, x0: -420, x1: 520, T: 95};
const mono = {car: null};
{
  const beam = new THREE.Mesh(new THREE.BoxGeometry(MONO.x1 - MONO.x0, 1.6, 2.2), M.frame);
  beam.position.set((MONO.x0 + MONO.x1) / 2, MONO.y - 2.6, MONO.z);
  scene.add(beam);
  const car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(34, 3.2, 3.4), M.hull);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(31, 1.0, 3.5), M.warm);
  glow.position.y = 0.4;
  car.add(body, glow);
  thing(body, {name: 'Монорельс линии 3', code: 'MR-3 · через каньон', facts: [['Высота', '210 м над нулевым уровнем'], ['Путь', 'сквозь башни с запада на восток']]});
  scene.add(car);
  mono.car = car;
}
function animateCity(time) {
  for (let i = 0; i < crowd.list.length; i++) {
    const p = crowd.list[i], u = ((p.s + time * p.v) % 1 + 1) % 1;
    crowd.m.makeTranslation(6 + 72 * u, p.y + 0.9, p.z);
    crowd.mesh.setMatrixAt(i, crowd.m);
  }
  crowd.mesh.instanceMatrix.needsUpdate = true;
  // the car runs there and back, slowing at each end
  const k = (time % (2 * MONO.T)) / MONO.T, u = k < 1 ? smooth(k) : smooth(2 - k);
  mono.car.position.set(MONO.x0 + 20 + (MONO.x1 - MONO.x0 - 40) * u, MONO.y, MONO.z);
}
// Blade Runner: a ziggurat "the size of a mountain"; the city's towers reach its foothills.
// Lit lift cabins climb its south face.
function ziggurat(x, z, base, h, steps, name) {
  const b = B.length;
  B.push({name, h, w: base, d: base});
  for (let k = 0; k < steps; k++) {
    const s = base * (1 - k / steps * 0.82), y1 = h * (k + 1) / steps;
    tiers.push({x, z, w: s, d: s, y0: h * k / steps, y1, b});
    for (const dx of [-0.2, 0.2]) signs.push({x: x + dx * s, z: z - s / 2 - 3, y: y1 - 6, w: 16, d: 4, h: 7, c: 4});
  }
  const top = base * 0.18;
  for (const sx of [-1, 1]) tiers.push({x: x + sx * top * 0.3, z, w: top * 0.3, d: top * 0.55, y0: h, y1: h + 70, b});
  tops.push({x, z, y: h + 74, red: true});
}
ziggurat(-3300, 5800, 1400, 1250, 14, 'Зиккурат корпорации');
ziggurat(-1700, 7000, 900, 800, 10, 'Зиккурат-близнец');
// Lorville: Central, the corporate tower that rules the skyline, with landing pads on it,
// inside a wall with gates and beacons; smokestacks of the works around.
{
  const {x, z} = HQ, b = B.length;
  B.push({name: 'Центральная башня', h: 2000, w: 700, d: 700});
  tiers.push({x, z, w: 700, d: 700, y0: 0, y1: 140, b});
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    tiers.push({x: x + sx * 250, z: z + sz * 250, w: 190, d: 190, y0: 140, y1: 620, b}, {x: x + sx * 230, z: z + sz * 230, w: 120, d: 120, y0: 620, y1: 940, b});
    tops.push({x: x + sx * 230, z: z + sz * 230, y: 944, blue: true});
  }
  tiers.push({x, z, w: 380, d: 380, y0: 140, y1: 1300, b});
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    tiers.push({x: x + sx * 250, z: z + sz * 250, w: sx ? 120 : 130, d: sz ? 120 : 130, y0: 1288, y1: 1300, b});
    tops.push({x: x + sx * 300, z: z + sz * 300, y: 1302});
  }
  tiers.push({x, z, w: 270, d: 270, y0: 1300, y1: 1720, b}, {x, z, w: 150, d: 150, y0: 1720, y1: 2000, b});
  antennas.push({x, z, y0: 2000, y1: 2140, w: 14});
  tops.push({x, z, y: 2144, red: true});
  const wb = B.length, T = 60, WH = 170;
  B.push({name: 'Стена Центра', h: WH, w: WALL.x1 - WALL.x0, d: WALL.z1 - WALL.z0});
  const side = (horiz, at, a0, a1, cuts) => {
    let a = a0;
    for (const c of [...cuts, a1 + 40]) {
      const e = Math.min(c - 40, a1);
      if (e > a) tiers.push(horiz ? {x: (a + e) / 2, z: at, w: e - a, d: T, y0: 0, y1: WH, b: wb} : {x: at, z: (a + e) / 2, w: T, d: e - a, y0: 0, y1: WH, b: wb});
      a = c + 40;
      if (c <= a1) for (const o of [-62, 62]) {
        const gx = horiz ? c + o : at, gz = horiz ? at : c + o;
        tiers.push({x: gx, z: gz, w: 34, d: 34, y0: 0, y1: 240, b: wb});
        tops.push({x: gx, z: gz, y: 243, blue: true});
      }
    }
  };
  side(true, WALL.z0, WALL.x0 - T / 2, WALL.x1 + T / 2, [3500, 4900]);
  side(true, WALL.z1, WALL.x0 - T / 2, WALL.x1 + T / 2, [3700, 4700]);
  side(false, WALL.x0, WALL.z0, WALL.z1, [7600]);
  side(false, WALL.x1, WALL.z0, WALL.z1, [7600]);
}
// Blade Runner 2049: brutalist slabs the size of a district
for (const [x, w, h] of [[-6000, 850, 520], [-4800, 780, 700], [-3600, 900, 460], [-2400, 820, 640], [-1200, 760, 420]]) {
  const b = B.length;
  B.push({name: 'Мегаблок-пластина', h: h + 30, w, d: 170});
  tiers.push({x, z: 12000, w, d: 170, y0: 0, y1: h, b}, {x, z: 12000, w: w * 0.9, d: 120, y0: h, y1: h + 30, b});
  tops.push({x: x - w * 0.45, z: 12000, y: h + 33, red: true}, {x: x + w * 0.45, z: 12000, y: h + 33, red: true});
}
function megaBlock(x, z, steps, name) {
  const b = B.length;
  B.push({name, h: steps[steps.length - 1][2], w: steps[0][0], d: steps[0][1]});
  let y = 0;
  for (const [w, d, y1] of steps) { tiers.push({x, z, w, d, y0: y, y1, b}); y = y1; }
  antennas.push({x, z, y0: y, y1: y + 40, w: 8});
  tops.push({x, z, y: y + 42, red: true});
}
megaBlock(-6400, 13500, [[1800, 1100, 520], [1200, 800, 1150], [560, 560, 1750]], 'Мегаблок «Литейный»');
megaBlock(1400, 9800, [[320, 320, 1700], [200, 200, 2600], [40, 40, 2900]], 'Аркология');
megaBlock(LIFT.x, LIFT.z, [[900, 900, 300], [520, 520, 900], [260, 260, 1500]], 'Опора подъёмника');
{ const b = B.length; B.push({name: 'Стена', h: 900, w: 18000, d: 400}); tiers.push({x: 0, z: 18200, w: 18000, d: 400, y0: 0, y1: 900, b}); }
const towerMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), CITY, tiers.length);
{
  const c = new THREE.Color();
  tiers.forEach((t, i) => {
    const y0 = t.y0 === 0 ? -DEPTH : t.y0;  // foundations go down into the haze
    tmp.position.set(t.x, GROUND + (y0 + t.y1) / 2, t.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(t.w, t.y1 - y0, t.d); tmp.updateMatrix();
    towerMesh.setMatrixAt(i, tmp.matrix);
    towerMesh.setColorAt(i, c.set(styleAt(t.x, t.z).tones[t.b % 3]));
  });
}
towerMesh.userData.towers = true;
{
  const glow = [], greeb = [], WARMW = new THREE.Color('#FFC27A'), SHAFT = new THREE.Color('#3E8C96'), PADL = new THREE.Color('#FFD39A'), COOLW = new THREE.Color('#BFE3F2');
  for (const bd of B) {
    if (bd.t0 === undefined || bd.h < 60) continue;
    const main = tiers[bd.t0], top = tiers[bd.t1], st = styleAt(main.x, main.z);
    const tierAt = y => { for (let i = bd.t0; i <= bd.t1; i++) if (y >= tiers[i].y0 && y < tiers[i].y1) return tiers[i]; return top; };
    if (rand() < st.ring) for (let k = 1, n = 2 + Math.floor(rand() * 4); k <= n; k++) { const y = bd.h * k / (n + 1), t = tierAt(y); glow.push([t.x, y, t.z, t.w + 1.2, 0.9, t.d + 1.2, rand() < 0.5 ? NEON[st.neon] : WARMW]); }
    if (rand() < 0.18) for (const [sx, sz] of [[-1, -1], [1, 1]]) glow.push([main.x + sx * main.w / 2, main.y1 / 2, main.z + sz * main.d / 2, 1, main.y1, 1, COOLW]);
    if (rand() < 0.22 && bd.h > 150) { const f = rand() < 0.5 ? 1 : -1; glow.push([main.x + f * (main.w / 2 + 1.5), main.y1 * 0.45, main.z, 3, main.y1 * 0.9, 4, SHAFT]); }
    for (let k = 2 + Math.floor(rand() * 3); k > 0; k--) { const sz = 3 + rand() * 7; greeb.push([top.x + (rand() - 0.5) * (top.w - sz), bd.h + sz * 0.3, top.z + (rand() - 0.5) * (top.d - sz), sz, sz * 0.6, sz * (0.6 + rand() * 0.8)]); }
    if (rand() < 0.3 && top.w > 20) {
      const px = top.x + (rand() < 0.5 ? 1 : -1) * (top.w / 2 + 8);
      greeb.push([px, bd.h - 2, top.z, 18, 1, 18]);
      glow.push([px, bd.h - 1.4, top.z, 18.4, 0.3, 18.4, PADL]);
      if (rand() < 0.6) greeb.push([px, bd.h, top.z, 3, 1.6, 7]);
    }
    if (rand() < 0.2 && main.y1 > 60) {
      const y = 30 + rand() * (main.y1 - 50), f = rand() < 0.5 ? 1 : -1, w = Math.min(main.w * 0.6, 24);
      greeb.push([main.x, y, main.z + f * (main.d / 2 + 4), w, 1, 8]);
      glow.push([main.x, y + 0.6, main.z + f * (main.d / 2 + 8), w, 0.25, 0.3, PADL]);
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const gm = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({color: '#FFFFFF'}), glow.length);
  glow.forEach(([x, y, z, w, h, d, col], i) => { tmp.position.set(x, GROUND + y, z); tmp.rotation.set(0, 0, 0); tmp.scale.set(w, h, d); tmp.updateMatrix(); gm.setMatrixAt(i, tmp.matrix); gm.setColorAt(i, col); });
  const rm = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({color: '#6A6E76'}), greeb.length);
  greeb.forEach(([x, y, z, w, h, d], i) => { tmp.position.set(x, GROUND + y, z); tmp.scale.set(w, h, d); tmp.updateMatrix(); rm.setMatrixAt(i, tmp.matrix); });
  scene.add(gm, rm);
}
scene.add(towerMesh);
pickables.push(towerMesh);
{
  const st = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.25, 1, 20), new THREE.MeshLambertMaterial({color: '#7E7A74'}), STACKS.length);
  const glow = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.05, 1.05, 1, 20), new THREE.MeshBasicMaterial({color: '#FF7A2A'}), STACKS.length);
  STACKS.forEach(([x, z], i) => {
    const h = 320 + i * 25;
    tmp.position.set(x, GROUND + (h - DEPTH) / 2, z); tmp.scale.set(26, h + DEPTH, 26); tmp.updateMatrix(); st.setMatrixAt(i, tmp.matrix);
    tmp.position.set(x, GROUND + h - 8, z); tmp.scale.set(27, 10, 27); tmp.updateMatrix(); glow.setMatrixAt(i, tmp.matrix);
  });
  st.userData.landmark = {name: 'Труба завода', code: 'Центр', level: 'объект', facts: [['Высота', 'около 350 м']]};
  scene.add(st, glow);
  pickables.push(st);
}
// the far city to the horizon: plain blocks, not pickable
{
  const far = [], r = rng(99);
  const skip = [[-9200, 17800, 9200, 18600], [LIFT.x - 700, LIFT.z - 700, LIFT.x + 700, LIFT.z + 700], [-7500, 12700, -5300, 14300]];
  for (let gx = -40; gx <= 40; gx++) for (let gz = -12; gz <= 60; gz++) {
    const x = gx * 600 + (r() - 0.5) * 300, z = gz * 600 + (r() - 0.5) * 300;
    if (Math.abs(x) < 6200 && z > -2900 && z < 12100) continue;
    if (r() > 0.55 || skip.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) continue;
    far.push([x, z, 60 + r() * 160, 60 + r() * 160, 40 + r() * (Math.hypot(x, z) < 15000 ? 500 : 260)]);
  }
  const fm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), CITY, far.length);
  far.forEach(([x, z, w, d, h], i) => { tmp.position.set(x, GROUND + (h - DEPTH) / 2, z); tmp.rotation.set(0, 0, 0); tmp.scale.set(w, h + DEPTH, d); tmp.updateMatrix(); fm.setMatrixAt(i, tmp.matrix); });
  scene.add(fm);
}
// neon, rooftop lights, antennas
{
  const sm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: '#FFFFFF'}), signs.length);
  signs.forEach((s, i) => { tmp.position.set(s.x, GROUND + s.y, s.z); tmp.scale.set(s.w, s.h, s.d); tmp.updateMatrix(); sm.setMatrixAt(i, tmp.matrix); sm.setColorAt(i, NEON[s.c]); });
  scene.add(sm);
  const tm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), new THREE.MeshBasicMaterial({color: '#FFFFFF'}), tops.length);
  const red = new THREE.Color('#FF3B2F'), wh = new THREE.Color('#FFF4DC'), blue = new THREE.Color('#5AB8FF');
  tops.forEach((t, i) => { tmp.position.set(t.x, GROUND + t.y, t.z); tmp.scale.setScalar(1); tmp.updateMatrix(); tm.setMatrixAt(i, tmp.matrix); tm.setColorAt(i, t.red ? red : t.blue ? blue : wh); });
  scene.add(tm);
  const am = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({color: '#59616A'}), antennas.length);
  antennas.forEach((a, i) => { tmp.position.set(a.x, GROUND + (a.y0 + a.y1) / 2, a.z); tmp.scale.set(a.w, a.y1 - a.y0, a.w); tmp.updateMatrix(); am.setMatrixAt(i, tmp.matrix); });
  scene.add(am);
}
// the landing ring
{
  const white = new THREE.MeshLambertMaterial({color: '#EEF1F1'}), sig = new THREE.MeshBasicMaterial({color: '#FF7A2A'});
  const land = {name: 'Посадочное кольцо', code: 'LR-1', level: 'объект', facts: [['Над нулевым уровнем', '300 м'], ['Диаметр', '280 м']]};
  const pylon = new THREE.Mesh(new THREE.CylinderGeometry(14, 22, 300 + DEPTH, 16), white);
  pylon.position.set(RING.x, GROUND + (300 - DEPTH) / 2, RING.z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(140, 9, 12, 64), white);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(RING.x, GROUND + 300, RING.z);
  for (const m of [pylon, ring]) { m.userData.landmark = land; scene.add(m); pickables.push(m); }
  for (let a = 0; a < 8; a++) { const b = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), sig); b.position.set(RING.x + 140 * Math.cos(a * Math.PI / 4), GROUND + 305, RING.z + 140 * Math.sin(a * Math.PI / 4)); scene.add(b); }
}
// The lift to the station: a tether from the ground to a station in orbit, 400 km up.
function airTint(geo, y0) {
  const pos = geo.attributes.position, col = [], c = new THREE.Color(), lit = new THREE.Color('#E9EEF3');
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) + y0 - GROUND;
    c.copy(HAZE).lerp(lit, clamp01((h - 300) / 6000));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
const climbers = new THREE.InstancedMesh(new THREE.BoxGeometry(90, 160, 90), new THREE.MeshLambertMaterial({color: '#F5F5F2', emissive: '#8A3A12', fog: false}), 10);
climbers.frustumCulled = false;
{
  const span = LIFT.top - GROUND, y0 = GROUND + span / 2;
  const liftData = {name: 'Подъёмник к станции', code: 'SE-1', level: 'платформа', facts: [['До станции', '400 км вверх'], ['Опора', '1,5 км'], ['Кабины', '10, вверх и вниз']]};
  const tether = new THREE.Mesh(airTint(new THREE.CylinderGeometry(40, 160, span, 16, 60), y0), new THREE.MeshLambertMaterial({vertexColors: true, fog: false}));
  tether.position.set(LIFT.x, y0, LIFT.z);
  tether.userData.landmark = liftData;
  scene.add(tether);
  pickables.push(tether);
  const stMat = new THREE.MeshLambertMaterial({color: '#E4E9EE', emissive: '#4F5C68', fog: false});
  const stData = {name: 'Орбитальная станция', code: 'ST-400', level: 'объект', facts: [['Высота', '400 км, в космосе'], ['Диаметр кольца', '60 км']]};
  const ST_R = 30000;
  const st = new THREE.Mesh(new THREE.TorusGeometry(ST_R, 1600, 16, 256), stMat);
  st.rotation.x = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), stMat);
  for (const m of [st, hub]) { m.position.set(LIFT.x, LIFT.top, LIFT.z); m.userData.landmark = stData; scene.add(m); pickables.push(m); }
  for (let a = 0; a < 6; a++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(500, 500, ST_R, 8), stMat);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = a * Math.PI / 3;
    spoke.position.set(LIFT.x + ST_R / 2 * Math.cos(a * Math.PI / 3), LIFT.top, LIFT.z - ST_R / 2 * Math.sin(a * Math.PI / 3));
    scene.add(spoke);
  }
  scene.add(climbers);
}
// ---------- the giant overhead (the slice: «раз в несколько минут над головой проходит огромный корабль») ----------
// A freighter of 670 m crosses the city every 240 s, 1.1 km up, above the no-fly height of the towers,
// south of the spaceport: seen from the hab window, the open metro line and the flight.
const giant = new THREE.Group();
{
  const hull = new THREE.MeshLambertMaterial({color: '#2a3036', emissive: '#07090b', fog: false});
  const parts = [[420, 46, 70, 0, 0, 0], [120, 30, 110, -110, -6, 0], [70, 60, 40, 150, 14, 0], [300, 10, 30, 0, -28, 0], [40, 30, 150, -40, 0, 0]];
  for (const [w, h, d, x, y, z] of parts) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hull); m.position.set(x, y, z); giant.add(m); }
  const lamp = (c, x, y, z, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({color: c, fog: false})); m.position.set(x, y, z); giant.add(m); return m; };
  giant.userData.blink = [lamp('#ff3a2a', -210, 26, 36, 3), lamp('#ff3a2a', -210, 26, -36, 3), lamp('#ffffff', 210, 26, 0, 3.5), lamp('#ffffff', -40, 0, 76, 2.5), lamp('#ffffff', -40, 0, -76, 2.5)];
  // the windows of its bridge and the glow of its engines
  for (let i = 0; i < 18; i++) lamp('#ffd9a8', 120 + (i % 6) * 9, 30 + Math.floor(i / 6) * 7, 21, 1.2);
  for (const z of [-24, 0, 24]) lamp('#9fd0ff', -212, -4, z, 9);
  giant.traverse(o => { o.frustumCulled = false; });
  giant.scale.setScalar(1.6);   // 670 m: at 3 km it must not read as a bridge between towers
  scene.add(giant);
}
const GIANT = {y: 1100, z: 1200, span: 22000, period: 240};
function moveGiant(time) {
  const u = ((time % GIANT.period) / GIANT.period);
  giant.position.set(-GIANT.span / 2 + u * GIANT.span, GIANT.y + 40 * Math.sin(u * Math.PI * 2), GIANT.z);
  const on = Math.floor(time * 1.25) % 2 === 0;
  giant.userData.blink.forEach((b, i) => { b.visible = i < 3 ? on : true; });
}

// Air traffic in lanes over the streets, at five heights, both ways (Area18).
// The lane right in front of our tower is at the hangar's height.
const lanes = [];
{
  const r = rng(13), alts = [90, 150, 230, 330, 480];
  let k = 0;
  for (let i = -12; i <= 12; i += 3) for (const dir of [1, -1]) lanes.push({axis: 'z', at: i * CELL + CELL / 2 + dir * 7, y: GROUND + alts[k++ % 5] + dir * 4, dir, v: 40 + r() * 35, n: 28, span: 9000, c0: 4600});
  for (let j = 0; j <= 30; j += 3) for (const dir of [1, -1]) lanes.push({axis: 'x', at: j * CELL + CELL / 2 + dir * 7, y: GROUND + (j === 0 ? 150 : alts[k++ % 5]) + dir * 4, dir, v: 40 + r() * 35, n: 28, span: 9000, c0: 0});
  for (const [z, y] of [[100, -150], [700, -320], [1900, -520]]) for (const dir of [1, -1]) lanes.push({axis: 'x', at: z + dir * 8, y: GROUND + y + dir * 3, dir, v: 30 + r() * 20, n: 24, span: 6000, c0: 0});
  for (const [z, y, dir] of [[-1870, 505, 1], [-1862, 525, -1], [-1598, 590, 1], [-1590, 615, -1]]) lanes.push({axis: 'x', at: z, y: GROUND + y, dir, v: 30 + r() * 25, n: 10, span: 1040, c0: 40});
  for (const [x, y, dir] of [[24, 375, 1], [60, 395, -1]]) lanes.push({axis: 'z', at: x, y: GROUND + y, dir, v: 35 + r() * 20, n: 12, span: 1455, c0: -827});
}
const craftCount = lanes.reduce((s, l) => s + l.n, 0);
// a craft is a few boxes with vertex shades; light strips are full white, so they glow
function craftGeo(parts) {
  const pos = [], col = [];
  for (const [w, h, d, x, y, z, k] of parts) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
      const v = k >= 1 ? 1 : k * (n.getY(i) > 0.5 ? 1.4 : n.getY(i) < -0.5 ? 0.55 : 1);
      col.push(v, v, v);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
const CRAFTS = [
  {name: 'Аэрокар', w: 0.45, parts: [[2.6, 1.2, 6, 0, 0, 0, 0.42], [1.6, 0.7, 2, 0, 0.9, 0.8, 0.6], [2, 0.25, 0.2, 0, 0, 3.05, 1], [2.4, 0.3, 0.2, 0, 0.1, -3.05, 1]]},
  {name: 'Скоростной катер', w: 0.15, parts: [[2.4, 1, 9, 0, 0, 0, 0.42], [9, 0.25, 3.5, 0, 0, -1.5, 0.38], [0.3, 1.6, 2.5, 0, 0.9, -3.5, 0.42], [1.2, 0.3, 0.2, 0, 0, 4.55, 1], [9.2, 0.2, 0.3, 0, 0, -3.2, 1]]},
  {name: 'Челнок', w: 0.2, parts: [[4, 2.6, 12, 0, 0, 0, 0.42], [4.08, 0.5, 9, 0, 0.4, 0, 1], [1, 1, 4, 0, 1.8, -3, 0.42], [3, 0.4, 0.2, 0, -0.4, 6.05, 1], [3.6, 0.4, 0.2, 0, 0, -6.05, 1]]},
  {name: 'Городской аэробус', w: 0.08, parts: [[4.2, 3.6, 17, 0, 0, 0, 0.42], [4.28, 0.7, 15, 0, 0.6, 0, 1], [3.8, 0.3, 0.2, 0, 1.3, 8.55, 1], [3.8, 0.5, 0.2, 0, -0.6, -8.55, 1]]},
  {name: 'Грузовоз', w: 0.12, parts: [[4, 3.5, 5, 0, 0, 9, 0.42], [5, 5, 18, 0, 0.5, -2.5, 0.38], [0.6, 5.2, 0.6, 0, 0.5, -11.6, 0.38], [3.4, 0.4, 0.2, 0, 0, 11.55, 1], [4.6, 0.4, 0.2, 0, -1.2, -11.55, 1]]}
];
const HULLS = ['#E8E4DA', '#E86A2A', '#3FB7C8', '#C8442F', '#E9C08D', '#8FA0AA', '#4E6E9E', '#F2D34B', '#B07AE0', '#5FCB8E'].map(c => new THREE.Color(c));
const craftT = new Uint8Array(craftCount), craftJ = new Uint32Array(craftCount), craftS = new Float32Array(craftCount), craftC = new Uint8Array(craftCount), craftL = new Uint8Array(craftCount);
{
  const r = rng(23), n = CRAFTS.map(() => 0);
  for (let i = 0; i < craftCount; i++) {
    let q = r(), t = 0;
    while (t < CRAFTS.length - 1 && q > CRAFTS[t].w) { q -= CRAFTS[t].w; t++; }
    craftT[i] = t; craftJ[i] = n[t]++; craftS[i] = 0.85 + r() * 0.5;
  }
  CRAFTS.forEach((k, t) => {
    // LOD 0 is the craft with its light strips; LOD 1, far away, is one box of its hull (ADR 0014)
    const box = new THREE.Box3();
    for (const [w, h, d, x, y, z] of k.parts) box.union(new THREE.Box3(new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2), new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2)));
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    k.radius = size.length() / 2;
    k.mesh = new THREE.InstancedMesh(craftGeo(k.parts), new THREE.MeshBasicMaterial({vertexColors: true}), n[t]);
    k.far = new THREE.InstancedMesh(craftGeo([[size.x, size.y, size.z, mid.x, mid.y, mid.z, 0.42]]), k.mesh.material, n[t]);
    k.far.count = 0;
    for (const m of [k.mesh, k.far]) {
      m.frustumCulled = false;
      m.userData.landmark = {name: k.name, code: 'воздушный трафик', level: 'объект', facts: [['Коридор', 'свой у каждой высоты']]};
      scene.add(m);
      pickables.push(m);
    }
  });
  for (let i = 0; i < craftCount; i++) craftC[i] = Math.floor(r() * HULLS.length);
}
const haulers = new THREE.InstancedMesh(new THREE.BoxGeometry(14, 9, 46), new THREE.MeshLambertMaterial({color: '#D9D6CF', emissive: '#8A6A40'}), 14);
haulers.frustumCulled = false;
scene.add(haulers);
// the people of the plaza walk their slow loops, facing where they go (in the tower's frame, moved by HOME)
function animatePlaza(time) {
  for (const w of plazaWalkers) {
    const a = w.a + time * w.w, x = w.cx + Math.cos(a) * w.rx, z = w.cz + Math.sin(a) * w.rz;
    w.mesh.position.set(HOME.x + x, HOME.y + w.y + 0.9, HOME.z + z);
    w.mesh.rotation.y = Math.atan2(Math.sin(a) * w.rx * Math.sign(w.w), -Math.cos(a) * w.rz * Math.sign(w.w));
  }
}
function animateWorld(time) {
  moveGiant(S.clock + 112);   // it crosses the canyon before the hab window some 8 s into the day
  let i = 0;
  const kpx = screenK(), near = CRAFTS.map(() => 0), far = CRAFTS.map(() => 0);
  for (const l of lanes) {
    const step = l.span / l.n;
    for (let k = 0; k < l.n; k++, i++) {
      const s = ((k * step + l.v * l.dir * time) % l.span + l.span) % l.span - l.span / 2 + l.c0;
      if (l.axis === 'z') { tmp.position.set(l.at, l.y, s); tmp.rotation.set(0, l.dir > 0 ? 0 : Math.PI, 0); }
      else { tmp.position.set(s, l.y, l.at); tmp.rotation.set(0, l.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0); }
      tmp.scale.setScalar(craftS[i]);
      tmp.updateMatrix();
      // LOD by size on screen, with a margin both ways so a craft does not flicker between levels
      const t = craftT[i], kind = CRAFTS[t], px = kind.radius * craftS[i] / Math.max(1, tmp.position.distanceTo(camera.position)) * kpx;
      if (craftL[i] === 0 && px < LOD.craftPx * (1 - LOD.margin)) craftL[i] = 1;
      else if (craftL[i] === 1 && px > LOD.craftPx * (1 + LOD.margin)) craftL[i] = 0;
      if (!range.sees(tmp.position, kind.radius * craftS[i])) continue;   // the light mode: outside the view or the radius (ADR 0037)
      const m = craftL[i] ? kind.far : kind.mesh, j = craftL[i] ? far[t]++ : near[t]++;
      m.setMatrixAt(j, tmp.matrix);
      m.setColorAt(j, HULLS[craftC[i]]);
    }
  }
  CRAFTS.forEach((k, t) => {
    k.mesh.count = near[t]; k.far.count = far[t];
    for (const m of [k.mesh, k.far]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  });
  for (let h = 0; h < 14; h++) {
    const s = ((h * 1400 + 18 * time) % 20000 + 20000) % 20000 - 10000;
    tmp.position.set(s * (h % 2 ? 1 : -1), GROUND + 620 + (h % 4) * 90, 3000 + h * 1100);
    tmp.rotation.set(0, Math.PI / 2, 0); tmp.updateMatrix();
    haulers.setMatrixAt(h, tmp.matrix);
  }
  haulers.instanceMatrix.needsUpdate = true;
  for (let c = 0; c < 10; c++) {
    let f = ((time * 0.004 + c / 10) % 1 + 1) % 1;
    if (c % 2) f = 1 - f;
    tmp.position.set(LIFT.x + (c % 2 ? 260 : -260), GROUND + 1500 + f * f * 80000, LIFT.z);
    tmp.rotation.set(0, 0, 0); tmp.updateMatrix();
    climbers.setMatrixAt(c, tmp.matrix);
  }
  climbers.instanceMatrix.needsUpdate = true;
}
// The workshop lives too: crane, printer, conveyor, the atrium, the hangar carts.
function animateShop(time) {
  hook.position.y = RF + 7.5 + 1.5 * Math.sin(time * 0.3);
  gantry.position.z = -15 + 2.2 * Math.sin(time * 0.7);
  head.position.set(-15 + 2.2 * Math.sin(time * 1.9), RF + 3.3, gantry.position.z);
  const grow = 0.12 + 0.88 * ((time / 26) % 1);
  printed.scale.y = grow;
  printed.position.y = RF + 1.0 + 0.7 * grow;
  for (const l of lanesC) {
    const k = ((l.s + time * 2.5) % 112 + 112) % 112;
    l.g.position.y = l.up ? CS.y0 + 2 + k : CS.y1 - 2 - k;
  }
  for (const c of atrCabins) c.g.position.y = c.lo + (c.hi - c.lo) * (0.5 + 0.5 * Math.sin(time * c.v + c.p));
  drones.forEach((d, i) => {
    tmp.position.set(d.x + 6 * Math.sin(time * d.v * 3 + d.p), d.y0 + d.a * Math.sin(time * d.v + d.p), d.z + 6 * Math.cos(time * d.v * 2 + d.p));
    tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix();
    drones.mesh.setMatrixAt(i, tmp.matrix);
  });
  drones.mesh.instanceMatrix.needsUpdate = true;
  for (const c of carts) { const a = c.p + time * 0.18; c.m.position.set(12.5 + c.r * Math.cos(a), HG + 0.4, -31.5 + 2.5 * Math.sin(a)); c.m.rotation.y = -a; }
  for (const p of portShips) { const c = (time / 50 + p.ph / 5) % 1, up = c < 0.5 ? smooth(clamp01(c * 2.4)) : smooth(clamp01((1 - c) * 2.4)); p.g.position.y = 160.4 + 260 * up * up; p.g.rotation.y = p.ph + up * 1.2; }
  beacon.scale.setScalar(Math.sin(time * 2.6) > 0.2 ? 1.25 : 0.7);
}

// ---------- the core: the water purifier in the hab is the same world as the 2D pages ----------
let demo = null;
const meshes = new Map();   // thing id in the core → its mesh
const PURIFIER = 'home_farm/purifier_a';
const nodes = new Map();
const PURIFIER_AT = new THREE.Vector3(42.8, 0.75, -6.6).add(HOME);
const ROOM_X = [HOME.x + 40.4, HOME.x + 46.0];
const nodeMat = () => new THREE.MeshStandardMaterial({color: '#AFC3C9', roughness: 0.55, metalness: 0.05, transparent: true});
function makeNodeMesh(item) {
  const [w, h, d] = SIZE[item.passport.kind] || [0.4, 0.4, 0.4];
  const geo = item.passport.kind === 'tank' ? new THREE.CylinderGeometry(w / 2, w / 2, h, 24) : metricBox(w, h, d);
  const mesh = new THREE.Mesh(geo, nodeMat());
  mesh.castShadow = true;
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), M.edge));
  mesh.userData.path = item.path;
  scene.add(mesh);
  pickables.push(mesh);
  return mesh;
}
function viewCore(path) { return JSON.parse(demo.view(path)); }
function setItem(item) { const n = nodes.get(item.path); if (n) n.item = item; }
function refresh(path) {
  const v = viewCore(path);
  v.crumbs.forEach(setItem);
  v.children.forEach(setItem);
  return v;
}
function spawnPurifier() {
  const v = viewCore(PURIFIER);
  const item = v.crumbs[v.crumbs.length - 1];
  const mesh = makeNodeMesh(item);
  mesh.position.copy(PURIFIER_AT);
  const [w, h, d] = SIZE.water_purifier;
  solid(PURIFIER_AT.x - w / 2, HOME.y, PURIFIER_AT.z - d / 2, PURIFIER_AT.x + w / 2, HOME.y + h, PURIFIER_AT.z + d / 2);
  nodes.set(item.path, {item, mesh, open: false, kids: [], parent: null});
}
function openNode(path) {
  const n = nodes.get(path);
  if (!n || n.open || n.item.leaf) return;
  const v = refresh(path);
  const base = n.to || n.mesh.position;
  const k = v.children.length, deep = n.parent ? 1 : 0;
  const spread = Math.min(deep ? 0.75 : 1.15, (ROOM_X[1] - ROOM_X[0]) / Math.max(1, k)), half = (k - 1) / 2 * spread;
  const cx = Math.min(Math.max(base.x, ROOM_X[0] + half), ROOM_X[1] - half);
  const z = deep ? base.z : base.z + 1.4;
  const y = deep ? base.y + 0.8 : HOME.y + 1.15;
  v.children.forEach((child, i) => {
    const mesh = makeNodeMesh(child);
    const from = n.mesh.position.clone();
    mesh.position.copy(from);
    mesh.scale.setScalar(0.2);
    nodes.set(child.path, {item: child, mesh, open: false, kids: [], parent: path, from, to: new THREE.Vector3(cx - half + i * spread, y, z), t: 0});
    n.kids.push(child.path);
  });
  n.open = true;
  n.mesh.material.opacity = 0.2;
  n.mesh.material.depthWrite = false;
  toast(`${KIND[n.item.passport.kind] || n.item.passport.name}: ${k} ${k === 1 ? 'часть' : k < 5 ? 'части' : 'частей'}. Данные о каждой — из ядра.`);
}
function closeNode(path) {
  const n = nodes.get(path);
  if (!n || !n.open) return;
  for (const kid of n.kids) {
    closeNode(kid);
    const k = nodes.get(kid);
    scene.remove(k.mesh);
    k.mesh.geometry.dispose();
    k.mesh.material.dispose();
    pickables.splice(pickables.indexOf(k.mesh), 1);
    nodes.delete(kid);
  }
  n.kids = [];
  n.open = false;
  n.mesh.material.opacity = 1;
  n.mesh.material.depthWrite = true;
}
function fitMembrane(path) {
  const n = nodes.get(path);
  const r = n.item.passport.ratings.recovery_bp;
  if (r.label === 'measured' && r.value >= 9800) { toast('Здесь уже стоит новая мембрана, испытанная на стенде.'); return; }
  const m0 = JSON.parse(demo.market());
  demo.fitMembrane(path);
  const m1 = JSON.parse(demo.market());
  refresh(path);
  for (const [p] of nodes) if (nodes.get(p).open) refresh(p);
  const pr = m => nf(m.price.value / 10000, 4);
  toast(`Мембрана 98 % испытана. Ферма докупает ${nf(m1.home_demand.value)} л/сутки вместо ${nf(m0.home_demand.value)}. Цена воды в поселении ${pr(m0)} → ${pr(m1)} кр/л.`, 7000);
}

// ========== THE EVENING: what happens in the scene ==========
const MODS = {
  burnt: {name: 'Силовой модуль', code: 'PM-3 v1 · сгорел', facts: [['Состояние', 'сгорел, обмотка оплавлена'], ['Размер', '0,6 × 0,5 × 0,35 м'], ['Масса', '38 кг']]},
  fresh: {name: 'Силовой модуль', code: 'PM-3 v2 · новый', facts: [['Мощность', '12 кВт'], ['Ресурс', '2 000 ч'], ['Цена', '320 кр']]},
  scrap: {name: 'Силовой модуль б/у', code: 'PM-3 v1 · из лома', facts: [['Мощность', '9 кВт'], ['Ресурс', 'осталось около 140 ч'], ['Цена', 'даром']]},
  fuseBurnt: {name: 'Предохранитель', code: 'FU-40 · сгорел', facts: [['Ток', '40 А'], ['Состояние', 'перегорел вместе с модулем']]},
  fuse: {name: 'Предохранитель', code: 'FU-40 · запасной', facts: [['Ток', '40 А']]}
};
function makeModule(kind) {
  const m = new THREE.Mesh(kind.startsWith('fuse') ? metricBox(0.16, 0.3, 0.08) : metricBox(0.6, 0.5, 0.35), MODMAT[kind].clone());
  m.castShadow = true;
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), M.edge));
  m.userData.kind = kind;
  thing(m, {...MODS[kind], hint: () => moduleHint(m), use: () => moduleUse(m), act: () => moduleAct(m)});
  return m;
}
// Inside the power module PM-3: laid out like the traction inverter of an electric car.
// A liquid-cooled plate; three IGBT half-bridges, one per phase; a film DC-link capacitor;
// a laminated busbar; the gate-driver board; the control board; current sensors on the phases.
function moduleInside(m) {
  const kind = m.userData.kind, g = new THREE.Group(), parts = [];
  const box = (x0, y0, z0, x1, y1, z1, mat, data) => {
    const p = new THREE.Mesh(metricBox(x1 - x0, y1 - y0, z1 - z0), mat);
    p.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    g.add(p);
    if (data) { p.userData.thing = data; parts.push(p); }
    return p;
  };
  const was = 'Прообраз', state = {burnt: 'сгорел', fresh: 'новый', scrap: 'старый, из лома'}[kind];
  const plate = {name: 'Охлаждающая плита', code: 'PM-3 · жидкостное охлаждение', facts: [['Что делает', 'уносит тепло ключей в контур с жидкостью'], [was, 'плита с каналами в инверторе электромобиля']]};
  box(-0.28, -0.24, -0.16, 0.28, -0.2, 0.16, IM.plate, plate);
  for (const z of [-0.09, 0.09]) box(0.28, -0.235, z - 0.02, 0.31, -0.205, z + 0.02, IM.plate, plate);
  ['U', 'V', 'W'].forEach((ph, i) => {
    const cx = -0.18 + i * 0.18, dead = kind === 'burnt' && ph === 'V';
    box(cx - 0.07, -0.2, -0.13, cx + 0.07, -0.165, 0.04, dead ? IM.soot : IM.igbt, {name: 'Силовой ключ · фаза ' + ph, code: 'полумост IGBT, 750 В',
      facts: [['Что делает', 'режет постоянный ток в переменный для своей фазы, тысячи раз в секунду'], [was, 'IGBT-модуль инвертора электромобиля'], ['Состояние', dead ? 'кристалл пробит, корпус треснул: отсюда и искры' : state]]});
    box(cx - 0.015, -0.165, -0.16, cx + 0.015, -0.155, -0.11, IM.copper, {name: 'Выход фазы ' + ph, code: 'медная шина', facts: [['Ведёт', 'к обмоткам двигателя корабля']]});
    box(cx - 0.035, -0.18, -0.152, cx + 0.035, -0.14, -0.128, IM.black, {name: 'Датчик тока · фаза ' + ph, code: 'датчик Холла', facts: [['Что делает', 'меряет ток фазы для платы управления'], [was, 'датчик тока на выходе инвертора']]});
    if (dead) box(cx - 0.1, -0.199, -0.15, cx + 0.12, -0.197, 0.08, IM.soot, {name: 'Нагар', code: 'фаза V', facts: [['Это', 'след дуги: ключ замкнуло, сгорел и предохранитель']]});
  });
  box(-0.26, -0.2, 0.06, 0.26, -0.05, 0.15, kind === 'scrap' ? IM.capOld : IM.cap, {name: 'Конденсатор звена постоянного тока', code: 'плёночный, 500 мкФ',
    facts: [['Что делает', 'держит напряжение ровным, пока ключи переключаются'], [was, 'плёночный DC-link конденсатор инвертора'], ['Состояние', kind === 'scrap' ? 'потемнел, ресурс на исходе' : 'в норме']]});
  box(-0.24, -0.165, 0.035, 0.24, -0.15, 0.06, IM.copper, {name: 'Шина постоянного тока', code: 'ламинированная медь', facts: [['Что делает', 'подводит ток от конденсатора к ключам'], [was, 'ламинированная шина инвертора']]});
  const drv = {name: 'Плата драйверов', code: 'PM-3 · DRV', facts: [['Что делает', 'открывает и закрывает ключи по команде, с развязкой от силовой части'], [was, 'плата драйверов IGBT']]};
  box(-0.27, -0.135, -0.14, 0.27, -0.125, 0.03, IM.pcb, drv);
  for (let i = 0; i < 6; i++) box(-0.22 + i * 0.085, -0.125, -0.08, -0.19 + i * 0.085, -0.11, -0.04, IM.black, drv);
  const ctl = {name: 'Плата управления', code: 'PM-3 · MCU', facts: [['Что делает', 'решает, когда переключать ключи; следит за током и температурой'], [was, 'контроллер тягового инвертора']]};
  for (const [x, z] of [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.08], [0.2, 0.08]]) box(x - 0.006, -0.125, z - 0.006, x + 0.006, -0.02, z + 0.006, IM.plate, ctl);
  box(-0.22, -0.02, -0.14, 0.22, -0.01, 0.1, IM.pcb2, ctl);
  box(-0.04, -0.01, -0.06, 0.04, 0.0, 0.02, IM.black, ctl);
  const dc = {name: 'Вход постоянного тока', code: 'клеммы + и −', facts: [['От', 'энергоячеек корабля, 400 В'], [was, 'силовые клеммы инвертора']]};
  box(-0.27, -0.2, 0.15, -0.21, -0.14, 0.175, IM.red, dc);
  box(-0.19, -0.2, 0.15, -0.13, -0.14, 0.175, IM.black, dc);
  box(0.19, -0.05, 0.13, 0.27, -0.01, 0.175, IM.black, {name: 'Разъём управления', code: '24 контакта', facts: [['Ведёт', 'к пульту корабля']]});
  const lid = box(-0.3, -0.015, -0.175, 0.3, 0.015, 0.175, MODMAT[kind], {...MODS[kind], code: MODS[kind].code + ' · вскрыт', hint: () => 'E — закрыть крышку', use: () => toggleModule(m)});
  lid.position.set(0, 0.3, 0.3);
  lid.rotation.x = -1.1;
  g.visible = false;
  return {g, parts};
}
function toggleModule(m) {
  if (!m.userData.inside) { m.userData.inside = moduleInside(m); m.add(m.userData.inside.g); }
  const open = m.userData.open = !m.userData.open, ins = m.userData.inside;
  ins.g.visible = open;
  m.material.transparent = open;
  m.material.opacity = open ? 0.14 : 1;
  m.material.depthWrite = !open;
  m.material.needsUpdate = true;
  for (const p of ins.parts) { const i = pickables.indexOf(p); if (open && i < 0) pickables.push(p); if (!open && i >= 0) pickables.splice(i, 1); }
  const i = pickables.indexOf(m);
  if (open && i >= 0) pickables.splice(i, 1);
  if (!open && i < 0) pickables.push(m);
  if (open && m === benchMod && !S.opened) { S.opened = true; toast('Внутри как у тягового инвертора электромобиля: три силовых ключа, конденсатор, платы. Наведите на любую часть.', 7000); }
}
function toBench() {
  if (!held || isFuse(held) || held.userData.kind === 'cup' || benchMod) return;
  if (day && !day.act({act: 'put', spot: 'bench'})) return;
  const m = held;
  held = null;
  m.quaternion.identity();
  m.position.set(BENCH.x, plat.at + 0.9 + 0.25, BENCH.z);
  pickables.push(m);
  mount(plat, m);
  benchMod = m;
  toast('Модуль на верстаке. E — вскрыть, F — взять обратно.');
}
function moduleAct(m) {
  if (m !== benchMod || m.userData.open) return;
  if (day && !day.act({act: 'take', thing: m.userData.id})) return;
  benchMod = null;
  pickUp(m, true);
}
let slotMesh = makeModule('burnt'), fuseMesh = makeModule('fuseBurnt');
const spareFuse = makeModule('fuse');
[slotMesh, fuseMesh, spareFuse].forEach((m, id) => { m.userData.id = id; meshes.set(id, m); });
ship.g.add(slotMesh, fuseMesh, spareFuse);
slotMesh.position.copy(SLOT);
fuseMesh.position.copy(FUSE_AT);
spareFuse.position.set(2.1, 1.99, 1.5);
{
  const sm = makeModule('scrap');
  sm.userData.id = 5;
  meshes.set(5, sm);
  sm.position.set(19.5, RF + 0.4, -38.3);
  scene.add(sm);
  const b14 = makeModule('burnt');
  b14.position.set(37.8, RF + 1.15, -43.0);
  scene.add(b14);
  toggleModule(b14);
}
// ---------- the parts shop of the spaceport, in the corridor by the lift (stage А, step А6) ----------
// A crate for station ST-400 is bought here, not taken: the core moves it off the counter only for
// money (ADR 0030). It is carried by hand to the cargo bay of the ship and flown to the station.
const CRATE_PRICE = 60;
addBox(49.5, RF, -27.62, 53.5, RF + 1.0, -27.02, M.prop, {kit: {name: 'Прилавок', code: 'лавка запчастей', facts: [['Продаёт', 'запчасти и заказы для станций']]}});
label('Лавка запчастей · космопорт', 51.5, RF + 1.9, -27.2, 0.2);
deco(49.5, RF + 2.45, -27.2, 53.5, RF + 2.5, -27.14, M.path, {edges: false, shadow: false});
const CRATE_DATA = {name: 'Ящик запчастей', code: 'заказ станции ST-400',
  facts: () => [['Масса', '18 кг'], ['Цена', CRATE_PRICE + ' кр'], ['Кому', 'станция ST-400, на орбите']],
  hint: m => held ? '' : onCounter(m) ? `E — купить, ${CRATE_PRICE} кр` : 'E — взять',
  use: m => { if (!onCounter(m)) { pickUp(m); return; } if (!day || day.act({act: 'buy', thing: 6})) { pickUp(m, true); toast('Ящик для станции ST-400 куплен. Отнесите его в трюм «Стрижа»: лифт вниз, к ангарам, в Ангар Т-3.'); } }};
const onCounter = m => day ? day.thing(m.userData.id)?.place.spot === 'market_counter' : m.parent === scene && Math.abs(m.position.z + 27.35) < 0.4;
const crate = new THREE.Mesh(metricBox(0.6, 0.4, 0.4), new THREE.MeshStandardMaterial({color: '#B08A5A', roughness: 0.85}));
crate.add(new THREE.LineSegments(new THREE.EdgesGeometry(crate.geometry), M.edge));
crate.position.set(51.5, RF + 1.2, -27.35);
crate.userData.kind = 'crate';
crate.userData.id = 6;
meshes.set(6, crate);
scene.add(crate);
thing(crate, CRATE_DATA);
// The hold of «Стриж» and its pilot's seat as things of the day (ADR 0042): a marked square on the deck at the top of
// the ramp, and the seat for the take-off from ST-400. They ride in the ship's group, built when the hall is.
const HOLD_DATA = {name: 'Трюм «Стрижа»', code: 'СТ-20 · 4 SCU',
  facts: () => [['Груз', day && day.inSpot('ship_hold') ? 'ящик для ST-400' : 'пусто']],
  hint: () => held && held.userData.kind === 'crate' ? 'E — поставить ящик' : '',
  use: () => {
    if (!held || held.userData.kind !== 'crate' || (day && !day.act({act: 'put', spot: 'ship_hold'}))) return;
    const m = held;
    held = null;
    t3.api.shipGroup.attach(m);
    m.position.set(...STRIZH.hold);
    m.rotation.set(0, 0, 0);
    pickables.push(m);
    toast('Ящик в трюме «Стрижа».');
    if (inHall) setNote('Ящик в трюме. Наряд — на стойке у западной стены.');
  }};
const STRIZH_SEAT = {name: 'Кресло пилота', code: '«Стриж» · кабина', facts: () => [['Допуск', day && day.v.hall.ship_ready ? 'проверка пройдена' : 'нет']],
  hint: () => S.flight ? '' : 'F — сесть и взлететь', act: () => sitInStrizh()};
function strizhThings(sg) {
  const mark = new THREE.Mesh(metricBox(1.1, 0.02, 1.1), M.path);
  mark.position.set(STRIZH.hold[0], 1.91, STRIZH.hold[2]);
  sg.add(mark);
  thing(mark, HOLD_DATA);
  const seat = new THREE.Mesh(metricBox(0.6, 0.06, 0.6), new THREE.MeshBasicMaterial({visible: false}));
  seat.position.set(0, 2.43, 4.9);
  sg.add(seat);
  thing(seat, STRIZH_SEAT);
}
const mechBusy = () => mech && mech.phase === 'work';
const isFuse = m => m.userData.kind.startsWith('fuse');
function moduleHint(m) {
  if (m === benchMod) return held ? '' : 'E — вскрыть · F — взять';
  if (m === slotMesh) return !hatchS.open ? '' : held ? 'Слот занят' : 'E — вынуть модуль';
  if (m === fuseMesh) return !panelS.open ? '' : held ? 'Гнездо занято' : 'E — вынуть предохранитель';
  if (m === spareFuse && m.parent === ship.g && !lockerS.open) return '';
  return held ? 'Руки заняты: E по пустому месту — положить' : 'E — взять';
}
function moduleUse(m) {
  if (mechBusy()) { toast('Механик работает, не мешайте.'); return; }
  if (m === benchMod) { if (!held) toggleModule(m); return; }
  if (m === slotMesh || m === fuseMesh) {
    if (m === slotMesh ? !hatchS.open : !panelS.open) return;
    if (held) { toast('Руки заняты.'); return; }
    if (day && !day.act({act: 'take', thing: m.userData.id})) return;
    if (m === slotMesh) { slotMesh = null; S.slot = null; } else { fuseMesh = null; S.fuse = null; }
    pickUp(m, true);
    toast(m.userData.kind === 'burnt' ? 'Сгоревший модуль у вас в руках. Обмотка оплавлена: это и искрило.' : m.userData.kind === 'fuseBurnt' ? 'Предохранитель перегорел вместе с модулем. Запасной есть в шкафчике корабля.' : 'В руках.');
    return;
  }
  if (m.userData.kind === 'scrap' && S.scrap !== 'open') { toast('Модуль за стеклом. Бокс Б-15 заперт.'); return; }
  if (m === spareFuse && m.parent === ship.g && !lockerS.open) return;
  pickUp(m);
}
// taken: the core has already accepted the take
function pickUp(m, taken = false) {
  if (held) { toast('Руки заняты. E по пустому месту — положить.'); return; }
  if (m.userData.kind !== 'cup' && !taken) {
    if (m.userData.id === undefined) { toast('Это не ваше.'); return; }
    if (day && !day.act({act: 'take', thing: m.userData.id})) return;
  }
  if (m.userData.open) toggleModule(m);
  if (S.belt && S.belt.mesh === m) S.belt = null;
  if (S.coffee && S.coffee.mesh === m) S.coffee = null;
  for (const mv of movers) mv.items = mv.items.filter(it => it.obj !== m);
  const i = pickables.indexOf(m);
  if (i >= 0) pickables.splice(i, 1);
  scene.attach(m);
  held = m;
  heldKg = massOf(m);
  camera.getWorldQuaternion(heldQ);
  heldSag = Math.min(0.06, heldKg * 0.003);   // the head nods under the weight, then comes back
}
function drop() {
  const m = held;
  const at = new THREE.Vector3(P.pos.x - Math.sin(P.yaw) * 0.75, P.pos.y + (m.userData.kind === 'cup' ? 0.05 : 0.25), P.pos.z - Math.cos(P.yaw) * 0.75);
  const onPlat = S.plat === 'up' && onFoot(plat, at.x, at.z) && Math.abs(P.pos.y - RF) < 3;
  if (m.userData.id !== undefined && day &&
      !day.act({act: 'put_down', frame: onPlat ? 'floor' : 'world', local: [at.x, at.y - (onPlat ? plat.at : 0), at.z]})) return;
  held = null;
  m.quaternion.identity();
  m.position.copy(at);
  pickables.push(m);
  if (onPlat) mount(plat, m);
}
function install(where) {
  if (day && !day.act({act: 'put', spot: where === 'slot' ? 'ship_slot' : 'ship_panel'})) return;
  const m = held;
  held = null;
  ship.g.attach(m);
  m.position.copy(where === 'slot' ? SLOT : FUSE_AT);
  m.rotation.set(0, 0, 0);
  pickables.push(m);
  if (where === 'slot') { slotMesh = m; S.slot = m.userData.kind; } else { fuseMesh = m; S.fuse = m.userData.kind === 'fuse' ? 'new' : 'fuseBurnt'; }
  if (fixed()) {
    // S-12 works again; the day still flies «Стриж» (its mark «fixed» is the hall's clearance, ADR 0042)
    setNote('S-12 исправен. Терминал бокса опустит его в ангар 12.');
    ship.screen.material.color.set('#3FB7C8');
    toast('Питание есть: пульт корабля ожил. Терминал бокса опустит корабль в ангар.', 6000);
  } else if (where === 'slot' && S.slot !== 'burnt') toast(S.fuse === 'new' ? 'Модуль на месте.' : 'Модуль на месте, но питания нет: цепь разорвана где-то внутри корабля.', 5000);
  else if (where === 'fuse' && S.fuse === 'new') toast(S.slot === 'burnt' || !S.slot ? 'Предохранитель на месте. Осталось заменить силовой модуль снаружи.' : 'Предохранитель на месте.');
}
// Weight in the hand (the tactile slice, wave 1): the mass comes from the core. A light thing sits in
// the hand; a heavy one hangs lower and closer and follows a turn of the head late, on a spring, so
// it is felt without a number (Amnesia, SOMA: the thing lags behind the motion). The lag is in the
// turn only: in the train or a lift the thing goes with the body. Picking up a heavy thing nods the
// head down a little, and a heavy load slows the walk.
let heldKg = 0, heldSag = 0;
const heldQ = new THREE.Quaternion();
function massOf(m) {
  const t = m.userData.id !== undefined && day ? day.v.things.find(t => t.id === m.userData.id) : null;
  return t ? t.mass_g / 1000 : m.userData.kind === 'cup' ? 0.3 : 2;
}
function updateHeld(dt = 0) {
  if (!held) return;
  const camera = eyesNow();   // in Hangar Т-3 the hall's eyes
  camera.updateMatrixWorld();
  camera.getWorldQuaternion(tmpQ);
  // the slower the heavier: a cup follows in a few hundredths of a second, the crate in about a fifth
  const k = dt > 0 ? 1 - Math.exp(-dt * 28 / (1 + heldKg / 3)) : 1;
  heldQ.slerp(tmpQ, k);
  const low = Math.min(0.14, heldKg / 130), near = Math.min(0.22, heldKg / 80);
  held.position.copy(tmpV.set(0.3 - near * 0.6, -0.34 - low, -0.85 + near).applyQuaternion(heldQ).add(camera.getWorldPosition(tmpV2)));
  held.quaternion.copy(heldQ);
  heldSag *= dt > 0 ? Math.exp(-dt / 0.35) : 0;
}
function returnBurnt() {
  if (!held || held.userData.kind !== 'burnt') return;
  if (day && !day.act({act: 'return'})) return;
  scene.remove(held);
  held = null;
  toast('Сгоревший модуль ушёл в возврат. На счёт пришло 40 кр за металл.');
}

// the hab: coffee, toilet
function pourCoffee() {
  if (S.coffee) return;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.1, 16), M.white);
  const fillM = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 16), M.coffee);
  cup.add(fillM);
  cup.position.set(45.97, 0.97, -2.2).add(HOME);
  cup.userData.kind = 'cup';
  scene.add(cup);
  S.coffee = {mesh: cup, fill: 0, fillM};
  thing(cup, {name: 'Чашка кофе', code: 'CUP-1', facts: () => [['Внутри', cup.userData.full ? 'горячий кофе' : 'пусто']], hint: () => held ? '' : 'E — взять', use: () => pickUp(cup)});
  toast('Кофемашина зашумела.');
}
function drink() {
  if (!held || held.userData.kind !== 'cup') return false;
  if (!held.userData.full) { toast('Чашка пустая.'); return true; }
  held.userData.full = false;
  held.children[0].visible = false;
  S.drank = true;
  toast('Горячий и горький. Теперь можно и в цех.');
  return true;
}
let fadeTimer = 0, fading = false;
function fadeOut(text) {
  const f = $('#fade');
  f.classList.add('on');
  fading = true;
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => { f.classList.remove('on'); fading = false; toast(text); }, 1300);
}

// the ship: outside bay, inside power panel, locker
function shipHint() {
  if (S.flight) return '';
  if (mechBusy()) return 'Механик работает';
  if (fixed() && S.plat === 'down') return 'Поднимитесь по рампе: кресло пилота в носу';
  if (S.plat !== 'up') return '';
  if (held && hatchS.open && !slotMesh && !isFuse(held)) return 'E — поставить модуль';
  return hatchS.open ? 'E — закрыть сервисный люк' : 'E — открыть сервисный люк';
}
function shipUse() {
  if (mechBusy()) { toast('Механик работает, не мешайте.'); return; }
  if (S.plat !== 'up') return;
  if (held && hatchS.open && !slotMesh && !isFuse(held)) install('slot');
  else {
    if (day && !day.act({act: hatchS.open ? 'close' : 'open', cover: 'hatch'})) return;
    toggleSlider(hatchS); if (hatchS.open && S.slot === 'burnt') toast('Люк открыт. Внутри силовой модуль: он и искрит.'); }
}
function panelHint() {
  if (held && panelS.open && !fuseMesh && isFuse(held)) return 'E — вставить предохранитель';
  return panelS.open ? 'E — закрыть щит' : 'E — открыть щит';
}
function panelUse() {
  if (mechBusy()) { toast('Механик работает, не мешайте.'); return; }
  if (held && panelS.open && !fuseMesh && isFuse(held)) install('fuse');
  else {
    if (day && !day.act({act: panelS.open ? 'close' : 'open', cover: 'panel_door'})) return;
    toggleSlider(panelS); if (panelS.open && S.fuse === 'fuseBurnt') toast('В щите чёрный, перегоревший предохранитель.'); }
}

// the terminal of the booth
function termHint() {
  if (S.plat === 'moving') return 'Пол уходит вниз…';
  if (S.plat === 'down') return '';
  if (fixed()) return 'E — опустить корабль в ангар';
  if (mech) return 'Механик уже занят вашим кораблём';
  if (S.order) return `Модуль в пути: ${Math.ceil(S.order.t)} с`;
  return 'E — заказать модуль, 320 кр · F — позвать механика, 450 кр';
}
function termUse() {
  if (S.plat !== 'up' || mech) return;
  if (fixed()) { lowerShip(); return; }
  if (S.order || S.belt) { toast('Модуль уже заказан.'); return; }
  if (day && !day.act({act: 'order'})) return;
  S.order = {t: 8, id: day ? day.onConveyor().id : 3};
  setNote('Заказан модуль PM-3 v2. Едет по конвейеру в приёмный порт бокса.');
  toast('Заказ принят: силовой модуль PM-3 v2, 320 кр. Конвейер привезёт его в приёмный порт за 8 с.');
}
function termAct() {
  if (S.plat !== 'up' || fixed() || mech) return;
  if (S.order || S.belt) { toast('Модуль уже едет. Поставить его можно самому.'); return; }
  if (day && !day.act({act: 'hire'})) return;
  mech = {phase: 'go', i: 0, pos: new THREE.Vector3(MECH_HOME.x, RF, MECH_HOME.z), t: 0, module: day ? day.onConveyor().id : 3, job: 0, step: 0};
  setNote('Механик из Б-16 идёт к вашему кораблю.');
  toast('Механик принял вызов: 450 кр, всё сделает сам. Он придёт из бокса Б-16.');
}
function lowerShip() {
  if (!(onFoot(plat, P.pos.x, P.pos.z, 0.4) && Math.abs(P.pos.y - plat.at) < 3)) { toast('Встаньте на пол бокса: он поедет вниз вместе с вами.'); return; }
  S.plat = 'moving';
  setNote('Пол бокса уходит вниз, к ангару.');
  sendMover(plat, PAD, 10, () => {
    S.plat = 'down';
    setNote('Ангар 12. S-12 стоит здесь; ваш вылет сегодня — на «Стриже» из Ангара Т-3, на запад по коридору.');
    toast('Ангар 12. Впереди город и поток трафика.');
  });
}

// the mechanic walks over from Б-16, fixes both, and walks back
// The mechanic of Б-16 does the job with his own hands: he takes the module he paid the supplier
// for from the port, swaps it at the hatch, goes up the ramp and changes the fuse with the spare
// from the locker. The core checks every act as done by his body (BODY-2, ADR 0030).
const MECH_DECK = RF + 1.0;
function mechY(x, z) {   // the floor under him: the booth, the ramp or the deck of the ship
  if (z > -20.8 && z < -19.0 && x > 11.15 && x < 13.4) return RF + 0.9 * (x - 11.15) / 2.25;
  if (z > -21.4 && z < -18.4 && x >= 13.4 && x < 25) return MECH_DECK;
  return RF;
}
const RAMP_UP = [[12.2, -24.2], [12.2, -21.6], [10.75, -21.6], [10.75, -19.9], [15.0, -19.9], [21.0, -20.4]];
function mechStages() {
  const m = mech.module, deck = MECH_DECK - RF;
  return [
    {path: [[5.95, -33.5], [5.95, -29], [27.95, -29], [27.95, -24.2], [27.0, -16.0], [27.5, -15.4]],
      until: () => day.inSpot('booth_port')?.id === m, acts: [{act: 'take', thing: m}]},
    {path: [[27.0, -24.2], [17.6, -24.2]],
      acts: [{act: 'put_down', frame: 'floor', local: [16.9, 0.25, -24.7]}, {act: 'open', cover: 'hatch'}, {act: 'take', thing: 0},
        {act: 'put_down', frame: 'floor', local: [18.3, 0.25, -24.7]}, {act: 'take', thing: m}, {act: 'put', spot: 'ship_slot'}]},
    {path: RAMP_UP,
      acts: [{act: 'open', cover: 'panel_door'}, {act: 'take', thing: 1}, {act: 'put_down', frame: 'floor', local: [20.6, deck + 0.05, -19.6]},
        {act: 'open', cover: 'locker_door'}, {act: 'take', thing: 2}, {act: 'put', spot: 'ship_panel'}]},
    {path: [...RAMP_UP].reverse().slice(1).concat([[27.95, -24.2], [27.95, -29], [5.95, -29], [5.95, -33.5], [MECH_HOME.x, MECH_HOME.z]]), acts: []},
  ];
}
// Put the mesh of a thing where the core says it is.
function placeMesh(id) {
  const t = day.thing(id), m = meshes.get(id);
  if (!t || !m) return;
  for (const mv of movers) mv.items = mv.items.filter(it => it.obj !== m);
  const i = pickables.indexOf(m);
  if (i >= 0) pickables.splice(i, 1);
  const p = t.place;
  m.rotation.set(0, 0, 0);
  if (p.at === 'hands') {
    if (p.who === 'mechanic') { mechMan.attach(m); m.position.set(0.3, 1.0, -0.35); m.rotation.set(0, 0, 0); }
    return;
  }
  if (p.at === 'spot' && (p.spot === 'scrapyard' || p.spot === 'supplier_stock')) { if (m.parent) m.parent.remove(m); return; }
  if (p.at === 'spot' && (p.spot === 'ship_slot' || p.spot === 'ship_panel')) {
    ship.g.attach(m);
    m.position.copy(p.spot === 'ship_slot' ? SLOT : FUSE_AT);
    m.rotation.set(0, 0, 0);
  } else {
    scene.attach(m);
    m.position.fromArray(t.at);
    m.rotation.set(0, 0, 0);
    if ((p.at === 'loose' && p.frame === 'floor') || (p.at === 'spot' && p.spot === 'bench')) mount(plat, m);
  }
  pickables.push(m);
}
const COVER_SLIDER = {hatch: () => hatchS, panel_door: () => panelS, locker_door: () => lockerS};
function updateMechanic(dt) {
  if (!mech) return;
  const stages = mechStages(), st = stages[mech.job];
  if (!st) { mech = null; mechMan.position.set(MECH_HOME.x, RF, MECH_HOME.z); mechMan.rotation.y = MECH_HOME.yaw; return; }
  if (mech.i < st.path.length) {
    const [tx, tz] = st.path[mech.i];
    const dx = tx - mech.pos.x, dz = tz - mech.pos.z, d = Math.hypot(dx, dz), step = 1.9 * dt;
    if (d > 1e-6) mechMan.rotation.y = Math.atan2(-dx, -dz);
    if (d <= step) { mech.pos.x = tx; mech.pos.z = tz; mech.i++; }
    else { mech.pos.x += dx / d * step; mech.pos.z += dz / d * step; }
    mechMan.position.set(mech.pos.x, mechY(mech.pos.x, mech.pos.z), mech.pos.z);
    return;
  }
  if (mech.step === 0 && st.until && !st.until()) return;   // wait for what the stage needs, then work
  mech.phase = st.acts.length ? 'work' : 'go';
  mech.t += dt;
  if (mech.t < 1.2) return;   // each act takes a moment of real time
  mech.t = 0;
  if (mech.step < st.acts.length) {
    const act = st.acts[mech.step++];
    const eye = [mech.pos.x, mechMan.position.y + EYE, mech.pos.z];
    if (!day.act(act, 'mechanic', eye)) { mech.job = stages.length - 1; mech.i = 0; mech.step = 0; mech.phase = 'go'; return; }
    if (act.act === 'open') COVER_SLIDER[act.cover]().open = true;
    for (const id of [0, 1, 2, mech.module]) placeMesh(id);
    syncS();
    if (act.act === 'put' && fixed()) {
      ship.screen.material.color.set('#3FB7C8');
      setNote('S-12 исправен. Терминал бокса опустит его в ангар 12.');
      toast('Механик: «Модуль новый, его я взял у поставщика. Предохранитель поставил из вашего шкафчика». Работа оплачена: 450 кр.', 7000);
    }
    return;
  }
  mech.job++;
  mech.i = 0;
  mech.step = 0;
  mech.phase = 'go';
}
// The page's names for the state of the ship, from the core.
function syncS() {
  if (!day) return;
  const m = day.inSpot('ship_slot'), f = day.inSpot('ship_panel');
  S.slot = m ? meshKind(m) : null;
  S.fuse = f ? (f.condition === 'sound' ? 'new' : 'fuseBurnt') : null;
  slotMesh = m ? meshes.get(m.id) || null : null;
  fuseMesh = f ? meshes.get(f.id) || null : null;
  // Hangar Т-3 cleared «Стриж»: the check passed (ADR 0042)
  if (day.v.hall.ship_ready && S.marks.fixed === undefined) {
    mark('fixed');
    S.way = 'hands';
    setNote('«Стриж» готов к вылету. Кресло пилота — в кабине, в носу.');
    toast('Проверка пройдена: «Стриж» допущен к вылету.', 6000);
  }
}

// the empty booth with scrap: ask the workshop, or break the lock
function scrapHint() {
  if (S.scrap === 'asking') return 'Цех рассматривает запрос…';
  if (S.scrap === 'hacking') return `Взлом замка: ${Math.round((1 - S.scrapT / 10) * 100)} %`;
  if (S.scrap === 'open') return '';
  return 'E — запросить разрешение · F — взломать замок';
}
function askPermission() { if (S.scrap !== 'locked' || (day && !day.act({act: 'permit'}))) return; S.scrap = 'asking'; S.scrapT = 4; toast('Запрос в цех отправлен: можно ли взять лом из свободного бокса Б-15.'); }
function hackLock() { if (S.scrap !== 'locked' || (day && !day.act({act: 'hack'}))) return; S.scrap = 'hacking'; S.scrapT = 10; toast('Взлом замка займёт 10 с. Охрана цеха это запишет.'); }

// the lift
// dir: +1 down a stop, −1 up a stop
function rideCabin(dir) {
  if (cabin.moving) return;
  if (!onFoot(cabin, P.pos.x, P.pos.z, 0.2) || P.pos.x < 56.45) { toast('Войдите в кабину целиком.'); return; }
  const i = liftStop(), to = LIFT_STOPS[i + dir];
  if (to === undefined) return;
  setNote(to === RF ? 'Атриум. Внизу и вокруг — сотни мастерских.' : to === HG ? 'Вниз, к ангарам космопорта.' : 'Наверх, к метро.');
  sendMover(cabin, to, Math.abs(to - cabin.at) / 60 * 11, () => {
    if (to === RF) { setNote('Ремонтный цех, −60 м. Лавка запчастей — у лифта.'); toast('Ремонтный цех. Лавка запчастей — прямо у лифта; ангары ниже, на −90 м.'); }
    if (to === HG) { setNote('Уровень ангаров, −90 м. Ангар 12 — за коридором, Ангар Т-3 — за ним, на запад.'); toast('Уровень ангаров. «Стриж» ждёт в Ангаре Т-3: через ангар 12 и коридор на запад.'); }
  });
}
function callCabin(y) { if (cabin.moving || Math.abs(cabin.at - y) < 0.01) return; sendMover(cabin, y, Math.abs(y - cabin.at) / 60 * 11); toast('Лифт едет.'); }

// the outside lift of our tower
const LIFT_T = 20;
function rideTower() {
  if (tlift.moving) return;
  if (!onFoot(tlift, P.pos.x, P.pos.z, 0.2) || P.pos.x < HOME.x + 56.45) { toast('Войдите в кабину целиком.'); return; }
  const down = tlift.at > HOME.y + HUB / 2;
  setNote(down ? 'Вниз по наружной стене башни. Впереди, за каньоном, маяк космопорта.' : 'Наверх, к хабу.');
  sendMover(tlift, HOME.y + (down ? HUB : 0), LIFT_T, () => {
    if (!down) return;
    mark('hub');
    setNote('Транспортный узел башни. Поезд до космопорта у платформы 1.');
    toast('Транспортный узел. Поезд до космопорта стоит у платформы 1, двери открыты.');
  });
}
function callTower(y) { if (tlift.moving || Math.abs(tlift.at - (HOME.y + y)) < 0.01) return; sendMover(tlift, HOME.y + y, LIFT_T); toast('Лифт едет.'); }

// the metro car: it leaves when you have stood inside for 3 s, and waits at the other end
const trainHas = p => Math.abs(p.x - train.pos.x) < 1.75 && Math.abs(p.z - train.pos.z) < 11.95 && p.y > train.pos.y - 0.6 && p.y < train.pos.y + 2.4;
function updateTrain(dt) {
  const T = train, inside = trainHas(P.pos);
  if (!inside) T.left = true;
  if (T.state === 'stop') {
    T.open = Math.min(1, T.open + dt / 1.2);
    T.wait = inside && T.left && started ? T.wait + dt : 0;
    if (T.wait > 3) { T.state = 'closing'; T.t = 0; toast(T.s < 1 ? 'Двери закрываются. Следующая станция — Космопорт.' : 'Двери закрываются. Следующая станция — наша башня.'); }
  } else if (T.state === 'closing') {
    T.t += dt;
    T.open = Math.max(0, T.open - dt / 1.2);
    if (!inside) T.state = 'stop';
    else if (T.t > 1.6) {
      T.state = 'run'; T.t = 0; T.from = T.s; T.to = T.s < 1 ? LINE.len : 0;
      if (T.to > 0) { mark('train'); setNote('Метро до космопорта, 70 с. За стеклом город, впереди маяк.'); }
    }
  } else {
    T.t += dt;
    const u = Math.min(1, T.t / RIDE_T);
    T.s = T.from + (T.to - T.from) * smooth(u);
    if (u >= 1) {
      T.state = 'stop'; T.left = false; T.wait = 0;
      if (T.to > 0) { mark('port'); setNote('Станция «Космопорт». Лифт в конце платформы: лавка (−60 м) и ангары (−90 м).'); toast('Станция «Космопорт». Ваш «Стриж» — в Ангаре Т-3, на лифте вниз до ангаров. По пути — лавка запчастей.'); }
      else setNote('Наша башня. Лифт наверх — к хабу.');
    }
  }
  for (const d of T.doors) d.m.position.z = d.z + d.dir * 0.8 * smooth(T.open);
  const z = LINE.z0 + T.s, y = trackY(z), dy = y - T.pos.y, dz = z - T.pos.z;
  T.pos.set(LINE.x, y, z);
  T.g.position.copy(T.pos);
  for (const c of T.cols) { c.c.min.copy(c.lmin).add(T.pos); c.c.max.copy(c.lmax).add(T.pos); }
  for (const c of T.doorCols) { c.c.min.copy(c.lmin).add(T.pos); c.c.max.copy(c.lmax).add(T.pos); c.c.on = T.open < 0.5; }
  if (inside) { P.pos.y += dy; P.pos.z += dz; }
}

// an acquaintance calls; he calls again when you stand still. B blocks him.
const CALLS = [
  'Привет! Слышал, тебе «Стриж» достался. Он в Ангаре Т-3 космопорта, на уровне ангаров. Метро идёт туда прямо из нашей башни, с узла посередине. Говорят, он пока не летает: силовой модуль.',
  'Ну что, нашёл? Модуль закажешь в терминале бокса. Только у таких кораблей вместе с модулем горит и предохранитель, щит внутри, в кабине. Механик из Б-16 сделает всё, но дороже.',
  'И не лезь в лом в пустом боксе без разрешения. Цех всё записывает.'
];
const C = {i: 0, ringing: false, t: 0, last: 0, first: false, blocked: false, missed: 0};
function showCall(on) { C.ringing = on; if (dev) dev.call(on); }
function answerCall() { if (!C.ringing) return; showCall(false); toast('Знакомый: ' + CALLS[C.i], 9000); C.i++; C.last = S.clock; }
function blockCall() { if (!C.ringing) return; showCall(false); C.blocked = true; toast('Знакомый заблокирован. Больше не позвонит.'); }
function updateCall(dt) {
  if (S.flight || C.blocked || C.i >= CALLS.length) { if (C.ringing) showCall(false); return; }
  if (C.ringing) {
    C.t += dt;
    if (C.t > 12) { showCall(false); C.last = S.clock; C.missed++; toast('Пропущенный вызов: знакомый.'); }
  } else if ((!C.first && S.clock > 20) || (C.first && S.idle > 10 && S.clock - C.last > 25)) { C.first = true; C.t = 0; showCall(true); }
}

// sparks: from the outside bay and from the power panel inside
const SPARKS = 64;
const sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({color: '#FFC47A'}), SPARKS);
sparkMesh.frustumCulled = false;
scene.add(sparkMesh);
const sparks = Array.from({length: SPARKS}, () => ({p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, floor: 0}));
const sparkLight = new THREE.PointLight('#FF9A40', 0, 7, 2);
scene.add(sparkLight);
const EMIT = [
  {on: () => S.slot === 'burnt', at: new THREE.Vector3(-2.0, 1.95, -2.55), dir: -1, floor: 0, t: 0.5},
  {on: () => S.fuse === 'fuseBurnt', at: new THREE.Vector3(2.2, 2.1, -1.6), dir: 1, floor: 1.0, t: 1.2}
];
function updateSparks(dt) {
  for (const e of EMIT) {
    e.t -= dt;
    if (!e.on() || S.flight || e.t > 0) continue;
    e.t = 0.4 + Math.random() * 1.5;
    ship.g.updateMatrixWorld(true);
    ship.g.localToWorld(tmpV.copy(e.at));
    let n = 8 + Math.floor(Math.random() * 10);
    for (const s of sparks) if (s.life <= 0 && n-- > 0) {
      s.p.copy(tmpV);
      s.v.set((Math.random() - 0.5) * 2.2, Math.random() * 2.2, e.dir * (0.6 + Math.random() * 2.2));
      s.life = 0.35 + Math.random() * 0.6;
      s.floor = ship.g.position.y + e.floor;
    }
    sparkLight.position.copy(tmpV);
    sparkLight.intensity = 6;
  }
  sparkLight.intensity *= Math.exp(-dt * 9);
  sparks.forEach((s, i) => {
    if (s.life > 0) {
      s.life -= dt;
      s.v.y -= G * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < s.floor) { s.p.y = s.floor; s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; }
    }
    tmp.position.copy(s.p); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(s.life > 0 ? 1 : 0); tmp.updateMatrix();
    sparkMesh.setMatrixAt(i, tmp.matrix);
  });
  sparkMesh.instanceMatrix.needsUpdate = true;
}

// The first flight: off the pad, out of the hangar into the traffic, over the
// crevasse, up toward the lift; at the end, look up at the station in orbit.
const FLY_P = [new THREE.Vector3(T3_AT[0], HG + 6, 25), new THREE.Vector3(T3_AT[0] + 50, GROUND + 300, 700), new THREE.Vector3(1800, GROUND + 1200, 9000), new THREE.Vector3(2600, GROUND + 1700, 15500)];
const FLY_TIME = 44;
const hermite = (u, a, b) => (u ** 3 - 2 * u ** 2 + u) * a + (3 * u ** 2 - 2 * u ** 3) + (u ** 3 - u ** 2) * b;
function bezier(t, out) {
  const k = 1 - t;
  return out.set(0, 0, 0).addScaledVector(FLY_P[0], k * k * k).addScaledVector(FLY_P[1], 3 * k * k * t).addScaledVector(FLY_P[2], 3 * k * t * t).addScaledVector(FLY_P[3], t * t * t);
}
function bezierDir(t, out) {
  const k = 1 - t;
  return out.subVectors(FLY_P[1], FLY_P[0]).multiplyScalar(3 * k * k)
    .add(tmpV.subVectors(FLY_P[2], FLY_P[1]).multiplyScalar(6 * k * t))
    .add(tmpV.subVectors(FLY_P[3], FLY_P[2]).multiplyScalar(3 * t * t));
}
// The flight (stage А, step А7, ADR 0031). The body sits down in the pilot's seat: the eyes move there
// in SIT_T seconds, not in one frame (WORLD-2), and stay there in flight; there is no view from outside
// (BODY-1). The ship flies legs in the one world: out of the hangar and over the city, up past station
// ST-400 with the quantum drive, over its pad, where it waits for clearance until the station is built
// (WORLD-1), and down onto the pad; the same legs home. Every leg starts and ends at rest.
const SIT_T = 0.8;
// «Стриж» flies the day (ADR 0042): the ship of Hangar Т-3 leaves the hall in a craft of this world. The flight
// is written for a nose to +x; «Стриж» sits in the craft turned a quarter, its nose (+z as built) to the craft's
// +x. At rest the craft faces south (REST_YAW), so «Стриж» stands as it was built, in the hall and on the pad of
// ST-400, and the core's frame of «Стриж» only moves (Frame::Strizh). Its points are given as built: x to port,
// z to the nose, y up from the floor under it.
const REST_YAW = -Math.PI / 2;
const STRIZH = {seat: [0, 3.65, 4.95], stand: [0.7, 1.9, 4.1], hold: [0, 2.1, -6.9], look: [0, 3.2, 85]};
const asCraft = ([x, y, z]) => new THREE.Vector3(z, y, -x);
const SEAT_EYE = asCraft(STRIZH.seat), STAND = asCraft(STRIZH.stand), LOOK = asCraft(STRIZH.look);
const craft = {g: new THREE.Group(), cols: [], ramp: [], hold: null};
craft.g.name = 'корабль «Стриж» в полёте';
craft.g.rotation.order = 'YZX';
craft.g.position.set(...T3_AT);
craft.g.rotation.y = REST_YAW;
scene.add(craft.g);
// What the body bumps into and stands on in «Стриж» on the pad of ST-400 (in the hall the hall walks it): the
// deck, the walls and doors, the cockpit, the hold's containers, the pod and the gear, the ramp in steps of 10 cm.
for (const b of [[-2.9, 0.9, -8.5, 2.9, 1.9, 7.4], [2.6, 1.9, -8.5, 2.9, 4.6, 7.4], [-2.9, 1.9, -8.5, -2.6, 4.6, 7.4], [-2.9, 4.3, -8.5, 2.9, 4.6, 7.4],
  [-2.9, 1.9, -8.6, -1.8, 4.6, -8.5], [1.8, 1.9, -8.6, 2.9, 4.6, -8.5], [-1.8, 4.1, -8.6, 1.8, 4.6, -8.5],
  [-2.6, 1.9, -4.25, -0.6, 4.3, -4.15], [0.6, 1.9, -4.25, 2.6, 4.3, -4.15], [-0.6, 4.0, -4.25, 0.6, 4.3, -4.15],
  [-2.6, 1.9, 2.95, -0.5, 4.3, 3.05], [0.5, 1.9, 2.95, 2.6, 4.3, 3.05], [-0.5, 4.0, 2.95, 0.5, 4.3, 3.05],
  [-2.17, 1.9, -8.22, -0.93, 3.15, -5.63], [0.93, 1.9, -8.22, 2.17, 3.15, -6.98],
  [1.65, 1.9, -3.9, 2.6, 2.45, -1.8], [1.4, 1.9, -1.6, 2.6, 4.3, -1.55], [-2.6, 1.9, -3.9, -2.05, 3.9, -2.25],
  [-0.3, 1.9, 4.6, 0.3, 2.4, 5.2], [-1.6, 1.9, 3.4, -1.1, 2.35, 3.9], [-2.3, 1.9, 6.4, 2.3, 2.9, 7.4], [-2.4, 2.9, 7.38, 2.4, 4.3, 7.4],
  [-2.4, 1.1, 7.4, 2.4, 3.1, 9.0], [-1.7, 1.3, 9.0, 1.7, 3.2, 10.2], [-4.0, 0.7, -1.2, -2.9, 2.2, 3.2],
  [-2.45, 0, -5.4, -1.95, 0.9, -4.6], [1.95, 0, -5.4, 2.45, 0.9, -4.6], [-0.2, 0, 5.7, 0.2, 0.9, 6.3],
  ...Array.from({length: 19}, (_, i) => [-1.8, 0, -14.1 + i * 5.6 / 19, 1.8, (i + 1) * 0.1, -14.1 + (i + 1) * 5.6 / 19])]) {
  const c = {min: new THREE.Vector3(), max: new THREE.Vector3(), on: false, at: b};
  craft.cols.push(c);
  colliders.push(c);
}
// at rest «Стриж» is not turned: its boxes are where it stands plus their place in it
function craftCols(on) {
  const p = craft.g.position;
  for (const c of craft.cols) { c.min.set(p.x + c.at[0], p.y + c.at[1], p.z + c.at[2]); c.max.set(p.x + c.at[3], p.y + c.at[4], p.z + c.at[5]); c.on = on; }
}
// «Стриж» into the craft at the take-off from Hangar Т-3, and back into the hall when it lands there
function strizhOut() {
  const sg = t3.api.shipGroup;
  craft.g.position.set(...T3_AT);
  craft.g.rotation.set(0, REST_YAW, 0);
  craft.g.add(sg);
  sg.position.set(0, 0, 0);
  sg.rotation.set(0, Math.PI / 2, 0);
  t3.api.away(true);
}
function strizhHome() {
  const sg = t3.api.shipGroup;
  t3.api.group.add(sg);
  sg.position.set(0, 0, 0);
  sg.rotation.set(0, 0, 0);
  t3.api.away(false);
}
const strizhHome0 = () => !!t3 && t3.api.shipGroup.parent === t3.api.group;
// ---------- the port dispatcher on the radio (ADR 0045) ----------
// The slice: a line of text and static, and the text fades by itself. Once the hall has cleared «Стриж» the
// dispatcher of the spaceport gives it a window to leave Hangar Т-3: three minutes open, a minute shut, and so
// on; seated outside a window, the ship waits on the floor of the hall for the next one.
const WINDOW = {open: 180, shut: 60};
const radioS = {from: null, phase: '', warned: false};
const radioLog = [];   // what the radio said, for the route bot
function radio(text, from = 'ДИСПЕТЧЕР ПОРТА', ms = 7000) { radioLog.push(text); if (!dev) return; dev.notice(text, ms, 'calm', from); snd.radio(); }
// whether the window is open now, and the seconds to its end (open) or to the next one (shut)
function portWindow() {
  if (radioS.from === null) return null;
  const k = (S.clock - radioS.from) % (WINDOW.open + WINDOW.shut);
  return k < WINDOW.open ? {open: true, left: WINDOW.open - k} : {open: false, left: WINDOW.open + WINDOW.shut - k};
}
function updateRadio() {
  if (!day || S.ended || !t3) return;
  if (radioS.from === null) {
    if (day.v.hall.ship_ready && strizhHome0()) {
      radioS.from = S.clock; radioS.phase = 'open';
      radio('«Стриж», борт 20-04, Ангар Т-3: вылет разрешён. Окно — три минуты: ворота, перрон, коридор 4.');
    }
    return;
  }
  if (!strizhHome0() || (S.flight && S.flight.phase !== 'sit' && S.flight.phase !== 'wait')) return;
  const w = portWindow(), phase = w.open ? 'open' : 'shut';
  if (phase !== radioS.phase) {
    radioS.phase = phase; radioS.warned = false;
    if (S.flight?.phase !== 'wait') radio(w.open ? '«Стриж», окно вылета открыто: три минуты.' : '«Стриж», окно закрыто. Следующее — через минуту, ждите.');
  } else if (w.open && w.left < 30 && !radioS.warned) { radioS.warned = true; radio('«Стриж», окно вылета закрывается через 30 секунд.'); }
}
// the pilot sits down: from the hall (its seat) or on the pad of ST-400 (the day's seat in the craft)
function sitInStrizh() {
  if (S.flight || !t3) return;
  if (held) { toast('Руки заняты.'); return; }
  if (day && !day.act({act: 'sit', seated: true})) return;
  startFlight();
}
// The fastest the body may move on foot, carried by a lift or the metro car, m/s.
const V_FOOT = 60;
const T_OUT = 8 + FLY_TIME;
const STATION_DELAY = Number(new URLSearchParams(location.search).get('stationDelay')) || 0;
const V3 = o => new THREE.Vector3(o.x, o.y, o.z);
const DOCK_V = V3(DOCK), WAY_V = V3(WAY), APPROACH_V = V3(APPROACH), STATION_V = V3(STATION);
let stationHall = null, stationAsked = -1;
// «Стриж» over the city on the way out of Hangar Т-3 (t from 0 to T_OUT): up 3 m off the floor, out through the
// gate (34 × 12 m) and over the apron's field into the city; flown back in time to come home.
function cityPos(t, out) {
  const [x, y, z] = T3_AT;
  if (t < 3) return out.set(x, y + 3 * smooth(t / 3), z);
  if (t < 8) { const u = (t - 3) / 5; return out.set(x, y + 3 + 3 * u, z + (25 - z) * u * u); }
  return bezier(hermite(Math.min(1, (t - 8) / FLY_TIME), 0.3, 0.5), out);
}
function startFlight() {
  const g = craft.g, home = g.position.distanceTo(DOCK_V) < 50;
  mark(home ? 'leave' : 'launch');
  // from the hall: the hall gives the body back, and «Стриж» leaves it in the craft
  const from = (inHall ? t3.api.camera : camera).getWorldPosition(new THREE.Vector3());
  if (inHall) leaveHallSeated();
  if (strizhHome0()) strizhOut();
  S.flight = {phase: 'sit', home, t: 0, sit: 0, from, eye: from.clone(),
    yaw: g.rotation.y, pitch: g.rotation.z, last: g.position.clone(), leg: null};
  craftCols(false);
  for (const m of t3.api.ramp) m.visible = false;
  if (held) { scene.remove(held); held = null; }
  hover = null;
  renderHover();
  $('#cross').hidden = true;
  setNote(home ? 'Отстыковка. Домой, в Ангар Т-3.' : 'Взлёт через ворота Ангара Т-3. Курс на станцию ST-400.');
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b, most) => a + Math.max(-most, Math.min(most, wrap(b - a)));
function flyLeg(f, dt, next) {
  f.t += dt;
  along(f.leg, f.t, craft.g.position);
  if (f.t >= f.leg.T) { f.t = 0; next(); }
}
function updateFlight(dt) {
  const f = S.flight, g = craft.g, p = g.position;
  if (f.phase === 'sit' || f.phase === 'stand') {
    f.sit = Math.min(1, f.sit + dt / SIT_T);
    g.updateMatrixWorld(true);
    const to = f.phase === 'sit' ? g.localToWorld(tmpV.copy(SEAT_EYE)) : g.localToWorld(tmpV.copy(STAND)).add(tmpV2.set(0, EYE, 0));
    f.eye.lerpVectors(f.from, to, smooth(f.sit));
    camera.position.copy(f.eye);
    camera.lookAt(g.localToWorld(tmpV2.copy(LOOK)));
    if (f.sit < 1) return;
    if (f.phase === 'stand') { landed(); return; }
    f.phase = f.home ? 'undock' : 'city';
    f.t = 0;
    // out of Hangar Т-3 only in a window of the port's dispatcher
    if (!f.home) {
      const w = portWindow();
      if (w && !w.open) { f.phase = 'wait'; radio(`«Стриж», ждите окна: ${Math.ceil(w.left)} с.`); setNote('Ждём окна вылета от диспетчера порта.'); }
      else radio('«Стриж», вижу вас. Коридор 4 свободен, счастливого пути.');
    }
    if (f.home) f.leg = line(DOCK_V, APPROACH_V, 12);
  }
  let level = false;   // the last part of a landing: «Стриж» turns to face south, level, as it was built
  switch (f.phase) {
    case 'wait':
      level = true;
      if (portWindow()?.open) { f.phase = 'city'; f.t = 0; radio('«Стриж», окно открыто, вижу вас. Коридор 4 свободен, счастливого пути.'); setNote('Взлёт через ворота Ангара Т-3. Курс на станцию ST-400.'); }
      break;
    case 'city': f.t += dt; cityPos(Math.min(f.t, T_OUT), p); if (f.t >= T_OUT) { f.phase = 'climb'; f.t = 0; f.leg = line(p.clone(), WAY_V, 36); } break;
    case 'climb': flyLeg(f, dt, () => { f.phase = 'over'; f.leg = line(WAY_V, APPROACH_V, 14); }); break;
    case 'over': flyLeg(f, dt, () => { f.phase = 'hold'; }); level = f.t > 7; break;
    case 'hold':
      level = true;
      if (stationHall) { f.phase = 'dock'; f.t = 0; f.leg = line(APPROACH_V, DOCK_V, 12); setNote('Посадка на площадку станции.'); }
      else setNote('Ждём разрешения на посадку: станция готовит площадку.');
      break;
    case 'dock': level = true; flyLeg(f, dt, () => { f.phase = 'docked'; mark('dock'); setNote('Станция ST-400. F — встать с кресла.'); toast('Посадка на станции ST-400.'); }); break;
    case 'undock': flyLeg(f, dt, () => { f.phase = 'leave'; f.leg = line(APPROACH_V, WAY_V, 14); }); break;
    case 'leave': flyLeg(f, dt, () => { f.phase = 'descend'; f.leg = line(WAY_V, cityPos(T_OUT, new THREE.Vector3()), 36); }); break;
    case 'descend': flyLeg(f, dt, () => { f.phase = 'back'; f.t = T_OUT; radio('«Стриж», Т-3 свободен. Заходите на посадку через ворота.'); }); break;
    case 'back':
      f.t = Math.max(0, f.t - dt); cityPos(f.t, p); level = f.t < 6;
      if (f.t <= 0) { f.phase = 'landed'; setNote('Ангар Т-3. F — встать с кресла.'); }
      break;
    default: level = true;   // docked or landed: the ship rests
  }
  // the nose follows the way the ship moves; it levels and faces south to land
  const v = tmpV2.subVectors(p, f.last), h = Math.hypot(v.x, v.z), speed = v.length() / Math.max(dt, 1e-6);
  f.lastSpeed = speed;
  f.last.copy(p);
  let yaw = f.yaw, pitch = f.pitch;
  if (level) { yaw = REST_YAW; pitch = 0; }
  else if (speed > 3) { if (h / Math.max(dt, 1e-6) > 3) yaw = Math.atan2(-v.z, v.x); pitch = Math.max(-1.2, Math.min(1.2, Math.atan2(v.y, h))); }
  f.yaw = toward(f.yaw, yaw, 1.0 * dt);
  f.pitch = toward(f.pitch, pitch, 0.8 * dt);
  g.rotation.set(0, f.yaw, f.pitch);
  g.updateMatrixWorld(true);
  f.eye.copy(g.localToWorld(tmpV.copy(SEAT_EYE)));
  camera.position.copy(f.eye);
  camera.lookAt(g.localToWorld(tmpV2.copy(LOOK)));
  if (f.lookYaw || f.lookPitch) { camera.rotateY(f.lookYaw || 0); camera.rotateX(f.lookPitch || 0); }
}
// ---------- the devices on the body and in the ship (BODY-3, ADR 0034) ----------
// The visor and the wrist device carry every interface; the core knows whether the visor is worn and
// the wrist is up. The ship's three MFDs stand on the console of S-12, before the pilot.
dev = createDevices({THREE, scene});
// The three MFDs stand on the console of «Стриж», either side of its own screen (built with the hall, in init).
const strizhMfds = sg => createMfds(THREE, sg, [-1.75, -1.2, 1.2].map(x => [x, 3.1, 6.45, Math.atan2(-x, -1.5), -0.42]));
const ACCOUNT = {player: 'Вы', supplier: 'Поставщик модулей', scrapyard: 'Приёмка лома', mechanic: 'Механик Б-16', workshop: 'Цех', market: 'Лавка запчастей', station: 'Станция ST-400'};
const CONTROLS = [['W A S D', 'идти'], ['Shift / Пробел', 'бегом / прыжок'], ['E', 'взять, открыть, нажать'], ['F', 'второе действие, сесть'], ['F держать', 'указатель: мышь, ЛКМ'], ['Q / B', 'ответить / заблокировать'], ['Tab · 1–5', 'браслет · его приложения'], ['− / = · колесо', 'масштаб карты'], ['Z держать · колесо', 'приблизить, 1,5–6 раз'], ['F8', 'багрепорт одним файлом'], ['Esc', 'меню (мир не встаёт)']];
// the character puts the visor on as the day starts; it boots (Star Citizen: the visor loads)
function wearVisor() {
  if (day && !day.v.visor && day.act({act: 'wear', visor: true})) { dev.wear(true); snd.boot(); dev.notice('Tab — браслет: задание, счёт, звёздная карта, груз.', 9000); }
}
function wristUp(up) {
  if (day && !day.act({act: 'wrist', up})) return;
  dev.wrist(up);
  snd.wrist();
}
// what the wrist shows, from the core
function wristData() {
  if (!day) return;
  const v = day.v;
  const cargo = v.things.filter(t => t.place.at === 'hands' || t.place.spot === 'ship_hold').map(t => [t.design, (t.mass_g / 1000).toFixed(1) + ' кг', t.place.at === 'hands' ? INK_CALM : null]);
  if (inHall && t3) cargo.unshift(...t3.api.wristRows());   // in Hangar Т-3: the hands and the belt of the hall
  dev.data({accounts: Object.fromEntries(Object.entries(v.money).map(([k, m]) => [ACCOUNT[k] || k, m])), cargo, controls: CONTROLS,
    map: {height: (S.flight ? craft.g.position.y : P.pos.y) - GROUND, label: S.flight ? 'в полёте' : 'на ногах'}});
}
const INK_CALM = '#8fd3e0';
// ---------- the debugging tool and the bug report (Alex's assignment, items 6 and 7) ----------
// Any step of the day: the page starts again with ?step=<checkpoint>, and the route bot walks the day to it
// in a few seconds of simulation, then gives the body back. Not on the body: Alex wants debugging off the
// visor and the wrist; it lives in the address and in the menu of ?debug.
const DEBUG_STEPS = [['hab', 'Квартира'], ['metro', 'Метро'], ['crate', 'Ящик куплен'], ['hangar', 'Ангар 12'], ['loaded', 'Ящик в трюме «Стрижа»'], ['hangar-t3', 'Наряд в Ангаре Т-3'],
  ['ready', '«Стриж» готов'], ['takeoff', 'Взлёт'], ['docked', 'Станция ST-400'], ['delivered', 'Груз сдан'], ['landed', 'Посадка дома']];
// the address keeps ?debug and ?lite, so the menu is there again after the jump
function jumpTo(step) { if (!step) return; const q = new URLSearchParams(location.search); q.set('step', step); location.assign(location.pathname + '?' + q); }
async function walkToStep(step) {
  const {walkDay} = await import('./route.mjs');
  window.__greybox.enter();
  try { walkDay(window.__greybox, {stop: step}); console.info('?step: the day is walked to «' + (DEBUG_STEPS.find(x => x[0] === step)?.[1] || step) + '»'); }
  catch (e) { if (!e.stopped) console.error('?step: the step was not reached: ' + e.message); }
  started = false;
  $('#start').hidden = false;
  $('#go').textContent = 'Продолжить';
}
// F8: everything needed to see and replay what happened, in one file
let shotWanted = null;
function bugReport() {
  const note = globalThis.prompt ? globalThis.prompt('Багрепорт: что случилось? (одна строка)') || '' : '';
  shotWanted = shot => {
    const report = {when: new Date().toISOString(), note, page: location.href, clock_s: +S.clock.toFixed(2),
      step: Object.keys(S.marks).at(-1) || 'start', marks: S.marks, body: {pos: P.pos.toArray(), yaw: P.yaw, pitch: P.pitch, inHall, flight: S.flight ? S.flight.phase : null},
      ship: craft.g.position.toArray(), wallet: S.wallet, visor: dev ? dev.log : [], core_journal: day ? JSON.parse(day.world.journal()) : [], screenshot: shot};
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 1)], {type: 'application/json'}));
    a.download = 'cascade-bug-' + report.when.replace(/[:.]/g, '-') + '.json';
    a.click();
    toast('Багрепорт сохранён: ' + a.download, 6000);
  };
}
let mfdAt = -1;
function paintMfds() {
  if (Math.abs(S.clock - mfdAt) < (S.flight ? 0.25 : 1.0)) return;
  mfdAt = S.clock;
  wristData();
  if (!mfd) return;
  const f = S.flight, p = craft.g.position;
  const hv = day ? day.v.hall : null, powered = !!hv && hv.bus_on;
  const atPort = strizhHome0() || (f && !f.home && (f.phase === 'sit' || f.phase === 'wait')), w = portWindow();
  const speed = f && f.lastSpeed ? f.lastSpeed : 0;
  const dist = Math.max(0, DOCK_V.distanceTo(p) - 1);
  mfd.paint({powered, phase: f ? f.phase : 'стоянка', speed, height: p.y - GROUND, dist, eta: f && speed > 1 ? Math.round(dist / Math.max(speed, 1)) : 0,
    module: hv && hv.ship_ready ? 'в норме' : 'не проверен', bus: powered ? 'в норме' : 'отключена',
    cargo: day && day.inSpot('ship_hold') ? 'ящик 18 кг' : 'пусто', clearance: stationHall ? 'посадка разрешена' : f && (f.phase === 'hold' || f.phase === 'over') ? 'ждите' : 'нет связи', t: S.clock,
    com: atPort ? {who: 'Диспетчер порта', where: 'Ворота Ангара Т-3', what: !w ? 'нет допуска' : w.open ? `окно: ${mmss(w.left)}` : `ждите: ${mmss(w.left)}`, sub: w ? 'коридор 4' : 'нужна проверка корабля'} : null});
}

// ---------- Hangar T-3 in the world (ADR 0033) ----------
// The hall is a guest of this world: built at T3_AT, its own core, its hands, tools and cart. While
// the body is inside it, the hall walks it and draws with its eyes; past its doors this page takes it
// back. The body is one: its place is always P, in the world's frame.
const hallUi = {
  // what the hall's eyes rest on: the label by gaze on the visor, a little ahead of the eyes
  focus(text, on) {
    if (held) return;   // the day's hands hold something: the day's eyes say what they rest on
    $('#cross').classList.toggle('on', !!on);
    if (!dev) return;
    if (!text) { dev.look(null); return; }
    const c = t3.api.camera, at = c.getWorldPosition(new THREE.Vector3()).add(c.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.3));
    const [title, ...rest] = String(text).split(' · ');
    dev.look({title, rows: [], hint: rest.join(' · '), at});
  },
  notice(text) { if (text) { hallHeard.text = text; toast(text, 5000); } },
};
// what the hall said last, for the route bot (hall-route.mjs)
const hallHeard = {text: ''};
function enterHall() {
  const x = P.pos.x - T3_AT[0], z = P.pos.z - T3_AT[2];
  if (!t3.api.inside(x, z)) return;
  inHall = true;
  mark('hall');
  t3.api.enter([x, P.pos.y - T3_AT[1], z], P.yaw, P.pitch);
  for (const k of [...keys]) t3.key(k, true);   // the keys held at the door stay held
  keys.clear();
  hover = null;
  renderHover();
  if (S.marks.fixed === undefined) setNote(held ? 'Ангар Т-3. Ящик — в трюм «Стрижа»: по рампе в корме.' : 'Ангар Т-3: цех обслуживания. Наряд — на стойке у западной стены.');
}
function stepHall(dt) {
  const H3 = t3.api.P;
  // under the roof of the hall the sky is shut out: the eyes adapt to the pools of light inside
  skyLight.intensity += (0.25 - skyLight.intensity) * Math.min(1, dt * 1.5);
  sun.intensity += (0.15 - sun.intensity) * Math.min(1, dt * 1.5);
  t3.api.step(dt);
  P.pos.set(H3.pos.x + T3_AT[0], H3.pos.y + T3_AT[1], H3.pos.z + T3_AT[2]);
  P.yaw = H3.yaw; P.pitch = H3.pitch;
  if (t3.api.inside(H3.pos.x, H3.pos.z)) return;
  // out through a door: this page walks the body again, from where it stands
  inHall = false;
  P.vel.set(0, 0, 0);
  for (const k of [...t3.api.keys]) { t3.key(k, false); keys.add(k); }
  keys.delete('Mouse0');
  hallUi.focus('', false);
  camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z);
  camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
}
// The body sits down in «Стриж» from the hall: the flight takes the eyes, the hall lets go of the keys.
function leaveHallSeated() {
  inHall = false;
  for (const k of [...t3.api.keys]) t3.key(k, false);
  keys.clear();
  hallUi.focus('', false);
}
// The eyes that draw now: the page's camera, or the hall's while the body is in the hall.
const eyesNow = () => inHall ? t3.api.camera : camera;

// F in the seat of a ship at rest: stand up.
function standUp() {
  const f = S.flight;
  if (!f || (f.phase !== 'docked' && f.phase !== 'landed')) return;
  if (day && !day.act({act: 'sit', seated: false})) return;
  f.phase = 'stand';
  f.sit = 0;
  f.from.copy(f.eye);
}
function landed() {
  const f = S.flight, g = craft.g;
  g.rotation.set(0, REST_YAW, 0);
  g.updateMatrixWorld(true);
  P.pos.copy(g.localToWorld(tmpV.copy(STAND)));
  P.vel.set(0, 0, 0);
  P.yaw = Math.PI; P.pitch = 0;   // to the nose, as the seat faced
  for (const m of t3.api.ramp) m.visible = true;
  $('#cross').hidden = false;
  const home = f.home;
  S.flight = null;
  if (home) {
    // back in Hangar Т-3: «Стриж» is the hall's again, and the hall walks the body on its deck
    strizhHome();
    enterHall();
    endDay();
  } else {
    craftCols(true);
    setNote('Станция ST-400. Выход по рампе в корме, хаб станции — на запад, за дверью у площадки.');
  }
}
// The planet under the city: a sphere, seen from high up. The city is a flat patch on its tangent plane
// (a greybox simplification, ADR 0031); below 20 km the sphere is hidden and the city ground is the ground.
const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R, 128, 64), new THREE.MeshLambertMaterial({color: '#34505F', emissive: '#0E171E', fog: false}));
planetMesh.position.set(0, GROUND - PLANET_R, 0);
planetMesh.frustumCulled = false;
planetMesh.visible = false;
scene.add(planetMesh);
// The hall of the station is built when a ship comes within BUILD_AT, and only then; with
// ?stationDelay=N it waits N more seconds, as a slow load would, and the ship waits over the pad.
function streamStation() {
  if (stationHall) return;
  const near = (S.flight ? craft.g.position : P.pos).distanceTo(STATION_V) < BUILD_AT;
  if (!near) return;
  if (stationAsked < 0) stationAsked = S.clock;
  if (S.clock - stationAsked >= STATION_DELAY) stationHall = buildStation();
}
function buildStation() {
  const x = DOCK.x, y = DOCK.y, z = DOCK.z, hall = {x0: x - 55, x1: x - 15, z0: z - 10, z1: z + 10};
  addBox(x - 15, y - 0.5, z - 15, x + 15, y, z + 15, M.floor, {kit: {name: 'Посадочная площадка', code: 'ST-400 · П-3', facts: [['Размер', '30 × 30 м'], ['Где', 'на верхушке хаба станции, 405 км над городом']]}});
  // rails round the pad, open to the west where the hall is
  addBox(x - 15, y, z - 15.1, x + 15, y + 1.1, z - 14.9, M.frame);
  addBox(x - 15, y, z + 14.9, x + 15, y + 1.1, z + 15.1, M.frame);
  addBox(x + 14.9, y, z - 15, x + 15.1, y + 1.1, z + 15, M.frame);
  addBox(x - 15.1, y, z - 15, x - 14.9, y + 1.1, z - 2.5, M.frame);
  addBox(x - 15.1, y, z + 2.5, x - 14.9, y + 1.1, z + 15, M.frame);
  // the hub hall: 40 × 20 m, 8 m high, a door of 4 m to the pad
  addBox(hall.x0, y - 0.5, hall.z0, hall.x1, y, hall.z1, M.floor, {kit: {name: 'Хаб станции ST-400', code: 'зал прибытия', facts: [['Размер', '40 × 20 × 8 м']]}});
  addBox(hall.x0, y + 8, hall.z0, hall.x1, y + 8.3, hall.z1, M.wall);
  addBox(hall.x0, y, hall.z0 - 0.3, hall.x1, y + 8, hall.z0, M.wall);
  addBox(hall.x0, y, hall.z1, hall.x1, y + 8, hall.z1 + 0.3, M.wall);
  addBox(hall.x0 - 0.3, y, hall.z0, hall.x0, y + 8, hall.z1, M.wall);
  addBox(hall.x1, y, hall.z0, hall.x1 + 0.3, y + 8, z - 2, M.wall);
  addBox(hall.x1, y, z + 2, hall.x1 + 0.3, y + 8, hall.z1, M.wall);
  addBox(hall.x1, y + 3, z - 2, hall.x1 + 0.3, y + 8, z + 2, M.wall);
  label('Хаб станции ST-400', hall.x1 + 0.35, y + 4.2, z, 0.5);
  for (let lx = hall.x0 + 4; lx < hall.x1 - 3; lx += 8) lamp(lx, z - 1, lx + 3, z + 1, y + 8);
  deco(hall.x1 - 0.5, y + 0.005, z - 0.4, x + 12, y + 0.02, z + 0.4, M.path, {edges: false, shadow: false});
  addBox(x - 32, y, z + 8.2, x - 26, y + 1.05, z + 9.2, M.prop, {kit: {name: 'Приёмка грузов', code: 'ST-400',
    facts: [['Принимает', 'заказы станции'], ['Платит', 'за доставку']],
    hint: () => held && held.userData.kind === 'crate' ? 'E — сдать ящик, станция заплатит 140 кр' : '',
    use: () => {
      if (!held || held.userData.kind !== 'crate' || (day && !day.act({act: 'deliver'}))) return;
      const m = held;
      held = null;
      scene.attach(m);
      m.position.set(x - 29, y + 1.25, z + 8.7);
      m.rotation.set(0, 0, 0);
      setNote('Груз сдан. «Стриж» ждёт на площадке: домой, в Ангар Т-3.');
      toast('Диспетчер: «Запчасти пришли, спасибо». Станция заплатила 140 кр.', 6000);
    }}});
  label('Приёмка грузов', x - 29, y + 2.2, z + 9.6, 0.25);
  npc(x - 29, z + 9.7, Math.PI, N('Диспетчер', 'ST-400', 'принимает грузы'), true, y);
  npc(x - 44, z - 6, Math.PI / 4, N('Пассажир', 'ST-400', 'ждёт рейс вниз'), true, y);
  npc(x - 47, z - 5, -Math.PI / 3, N('Пассажир', 'ST-400', 'смотрит в окно'), true, y);
  collectCullable();
  collectZones();
  radio('«Стриж», площадка П-3 свободна, посадка разрешена.', 'ДИСПЕТЧЕР ST-400');
  return hall;
}
// Each part of the route has a target time; the end card shows the real one next to it.
const SEGS = [['Утро в хабе', null, 'hab', 180], ['Коридор и наружный лифт', 'hab', 'hub', 60], ['Узел, посадка', 'hub', 'train', 45], ['Метро до космопорта', 'train', 'port', 75],
  ['Лавка и путь в Ангар Т-3', 'port', 'hall', 150], ['Наряд: замена модуля', 'hall', 'fixed', 420], ['В кресло и взлёт', 'fixed', 'launch', 60], ['Полёт к станции', 'launch', 'dock', 110], ['На станции', 'dock', 'leave', 150], ['Домой', 'leave', 'end', 110]];
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function timesHTML() {
  const rows = SEGS.map(([name, a, b, goal]) => {
    const t0 = a ? S.marks[a] : 0, t1 = S.marks[b], ok = t0 !== undefined && t1 !== undefined, t = ok ? t1 - t0 : 0;
    return `<tr><td>${esc(name)}</td><td>${ok ? mmss(t) : '—'}</td><td>${mmss(goal)}</td><td class="${!ok ? '' : t <= goal * 1.25 ? 'in' : 'over'}">${!ok ? '' : t <= goal * 1.25 ? 'в цели' : 'дольше'}</td></tr>`;
  }).join('');
  const total = SEGS.reduce((s, x) => s + x[3], 0);
  return `<table class="times"><thead><tr><th>Отрезок</th><th>Вы</th><th>Цель</th><th></th></tr></thead><tbody>${rows}<tr class="sum"><td>Весь день</td><td>${S.marks.end !== undefined ? mmss(S.marks.end) : '—'}</td><td>${mmss(total)}</td><td></td></tr></tbody></table>`;
}
function endDay() {
  S.ended = true;
  mark('end');
  $('#times').innerHTML = timesHTML();
  const how = {hands: 'своими руками в Ангаре Т-3: модуль сменён по наряду, проверка пройдена'}[S.way] || 'в Ангаре Т-3';
  const friend = C.blocked ? 'Знакомого вы заблокировали.' : C.i ? `Со знакомым поговорили ${C.i} раз.` : 'Знакомому вы так и не ответили.';
  const total = SEGS.reduce((n, x) => n + x[3], 0);
  dev.summary([`«Стриж» подготовлен ${how}.`, `На счету ${nf(S.wallet)} кр. ${S.drank ? 'Кофе выпит.' : ''}`, friend, 'Вы слетали на станцию ST-400 и вернулись в Ангар Т-3.',
    `Весь день: ${S.marks.end !== undefined ? mmss(S.marks.end) : '—'} (цель ${mmss(total)}).`, 'Esc — меню: там можно начать день сначала.']);
  wristUp(true);
  toast('День окончен. Итог — на браслете.', 8000);
}

function updateStory(dt) {
  updateSliders(dt);
  // shutters roll up one slat after another
  S.shutT += Math.sign((S.shutters ? 1 : 0) - S.shutT) * Math.min(Math.abs((S.shutters ? 1 : 0) - S.shutT), dt / 3.2);
  slats.forEach((s, i) => { const y0 = WIN.y0 + (i + 0.5) * (WIN.y1 - WIN.y0) / 6; s.position.y = HOME.y + y0 + smooth(clamp01(S.shutT * 1.6 - (5 - i) * 0.12)) * (3.3 - y0); });
  fridgeDoor.rotation.y += ((S.fridge ? 1.7 : 0) - fridgeDoor.rotation.y) * Math.min(1, dt * 5);
  if (S.coffee && S.coffee.fill < 1) {
    S.coffee.fill = Math.min(1, S.coffee.fill + dt / 3.5);
    coffeeStream.visible = S.coffee.fill < 1;
    S.coffee.fillM.scale.y = 1 + 7 * S.coffee.fill;
    S.coffee.fillM.position.y = -0.045 + 0.035 * S.coffee.fill;
    if (S.coffee.fill >= 1) { S.coffee.mesh.userData.full = true; toast('Кофе готов. E — взять чашку, F — выпить.'); }
  } else coffeeStream.visible = false;
  if (S.shower > 0) S.shower = Math.max(0, S.shower - dt);
  showerWater.visible = S.shower > 0;
  showerWater.scale.x = 1 + 0.15 * Math.sin(S.clock * 40);
  if (S.sink > 0) S.sink = Math.max(0, S.sink - dt);
  sinkWater.visible = S.sink > 0;
  if (S.order) {
    S.order.t -= dt;
    if (S.order.t <= 0) {
      const id = S.order.id;
      S.order = null;
      const m = makeModule('fresh');
      m.userData.id = id;
      meshes.set(id, m);
      m.position.set(BELT.x, RF + 1.05, BELT.z + 0.2);
      scene.add(m);
      S.belt = {mesh: m, t: 0};
      setNote('Модуль приехал в приёмный порт у задней стены бокса.');
      toast('Модуль в приёмном порту.');
    }
  }
  if (S.belt) {
    S.belt.t = Math.min(1, S.belt.t + dt / 2);
    S.belt.mesh.position.z = BELT.z + 0.2 - 1.5 * smooth(S.belt.t);
    if (S.belt.t >= 1) S.belt = null;
  }
  if (S.scrap === 'asking' || S.scrap === 'hacking') {
    S.scrapT -= dt;
    if (S.scrapT <= 0) {
      if (S.scrap === 'asking') { toast('Цех: бокс Б-15 пуст, лом без хозяина. Разрешение выдано, сбор 20 кр.', 6000); }
      else { S.hacked = true; toast('Замок открыт. Охрана цеха записала взлом: позже это всплывёт.', 6000); }
      S.scrap = 'open';
    }
  }
  updateMechanic(dt);
  if (started) updateCall(dt);
  if (started && !inHab()) mark('hab');
  if (!S.seenShip && onFoot(plat, P.pos.x, P.pos.z) && Math.abs(P.pos.y - RF) < 1) {
    S.seenShip = true;
    mark('booth');
    if (!fixed() && !mech && !S.order) setNote('S-12 в Б-12 без питания, его ремонт — потом. Сегодня ваш «Стриж» — в Ангаре Т-3.');
  }
  for (const n of nodes.values()) if (n.to && n.t < 1) {
    n.t = Math.min(1, n.t + dt * 2.2);
    const e = 1 - Math.pow(1 - n.t, 3);
    n.mesh.position.lerpVectors(n.from, n.to, e);
    n.mesh.scale.setScalar(0.2 + 0.8 * e);
  }
}

// ---------- the player ----------
// Start: in the hab, facing the closed shutters.
const START = {x: 43.6, z: -4.6, yaw: Math.PI - 0.25, pitch: 0};
const P = {pos: new THREE.Vector3(START.x, 0, START.z).add(HOME), vel: new THREE.Vector3(), yaw: START.yaw, pitch: START.pitch, ground: false};
const safe = P.pos.clone();
let safeT = 0;
const keys = new Set();
const touchMove = {x: 0, y: 0};
let jumpQueued = false;
function overlaps(x, y, z, c) {
  return c.on && x - R < c.max.x - 1e-4 && x + R > c.min.x + 1e-4 && z - R < c.max.z - 1e-4 && z + R > c.min.z + 1e-4 && y < c.max.y - 1e-4 && y + H > c.min.y + 1e-4;
}
const blockedAt = (x, y, z) => colliders.some(c => overlaps(x, y, z, c));
function moveAxis(axis, dist) {
  const p = P.pos;
  p[axis] += dist;
  for (const c of colliders) {
    if (!overlaps(p.x, p.y, p.z, c)) continue;
    const rise = c.max.y - p.y;
    if (P.ground && rise > 0 && rise <= STEP && !blockedAt(p.x, c.max.y + 0.001, p.z)) { p.y = c.max.y + 0.001; continue; }
    if (axis === 'x') p.x = dist > 0 ? c.min.x - R - 0.001 : c.max.x + R + 0.001;
    else p.z = dist > 0 ? c.min.z - R - 0.001 : c.max.z + R + 0.001;
    P.vel[axis] = 0;
  }
}
function moveY(dist) {
  const p = P.pos;
  p.y += dist;
  P.ground = false;
  for (const c of colliders) {
    if (!overlaps(p.x, p.y, p.z, c)) continue;
    if (dist <= 0) { p.y = c.max.y; P.ground = true; } else p.y = c.min.y - H - 0.001;
    P.vel.y = 0;
  }
}
function updatePlayer(dt) {
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + touchMove.y;
  const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + touchMove.x;
  S.idle = f || s ? 0 : S.idle + dt;
  const speed = ((keys.has('ShiftLeft') || keys.has('ShiftRight')) && !pointer.on ? RUN : WALK) / (held ? 1 + heldKg / 40 : 1);
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  let wx = fx * f + rx * s, wz = fz * f + rz * s;
  const len = Math.hypot(wx, wz);
  if (len > 1) { wx /= len; wz /= len; }
  const acc = P.ground ? 14 : 3;
  P.vel.x += (wx * speed - P.vel.x) * Math.min(1, acc * dt);
  P.vel.z += (wz * speed - P.vel.z) * Math.min(1, acc * dt);
  if (jumpQueued && P.ground) P.vel.y = JUMP;
  jumpQueued = false;
  P.vel.y -= G * dt;
  const dx = P.vel.x * dt, dz = P.vel.z * dt, dy = P.vel.y * dt;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dy)) / 0.08));
  for (let i = 0; i < n; i++) { moveAxis('x', dx / n); moveAxis('z', dz / n); moveY(dy / n); }
  safeT += dt;
  if (P.ground && safeT > 0.5 && !movers.some(m => m.moving) && train.state === 'stop') { safe.copy(P.pos); safeT = 0; }
  if (P.pos.y < GROUND + 10) { P.pos.copy(safe); P.vel.set(0, 0, 0); }
  camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z);
  camera.rotation.set(P.pitch - heldSag, P.yaw, 0, 'YXZ');
}

// ---------- looking at things ----------
const ray = new THREE.Raycaster();
const centre = new THREE.Vector2(0, 0);
let hover = null, frameNo = 0;
// The interaction mode (hold F, as in Star Citizen 3.0+; ADR 0040): a pointer on the visor that the mouse moves
// while the camera turns only a little (and fully at the edge of the frame); the crosshair stays in the
// centre, interaction points within reach are marked, the left button uses what is under the pointer,
// the body walks. A tap of F stays the second action. The pointer lock is never released for it.
const pointer = {on: false, held: false, since: 0, at: new THREE.Vector2(0, 0), marks: [], marksT: 0, moved: false};
function aim() {
  if (S.flight) return;
  // in the hall the hall's eyes find its things; the day's only while the day's hands hold something
  if (inHall && !held) { if (hover) { hover = null; renderHover(); } return; }
  const cam = eyesNow();
  cam.updateMatrixWorld();
  ray.setFromCamera(pointer.on ? pointer.at : centre, cam);
  ray.far = 1.2e6;
  const hits = ray.intersectObjects([...solids, ...pickables], false);
  let hit = hits[0];
  const isOpen = h => h.object.userData.path && nodes.get(h.object.userData.path)?.open;
  if (hit && isOpen(hit)) hit = hits.find(h => h.distance <= REACH && h.object.userData.path && !isOpen(h)) || hit;
  let h = null;
  if (hit) {
    const o = hit.object;
    const pane = hit.distance <= REACH ? ray.intersectObjects(panes, false)[0] : null;
    const near = hit.distance <= REACH && !(pane && pane.distance < hit.distance - 0.02);
    if (o.userData.path && near) h = {type: 'node', path: o.userData.path, mesh: o, point: hit.point.clone()};
    else if (o.userData.thing && hit.distance <= 12) h = {type: 'thing', data: o.userData.thing, mesh: o, near, point: hit.point.clone()};
    else if (o.userData.landmark) h = {type: 'far', data: o.userData.landmark, dist: hit.distance};
    else if (o.userData.atrium && hit.instanceId !== undefined) {
      const p = o.userData.atrium[o.userData.ids ? o.userData.ids[hit.instanceId] : hit.instanceId];
      h = {type: 'far', dist: hit.distance, data: {name: 'Мастерская атриума', code: 'только вид, без входа', level: 'помещение', facts: [['Уровень', nf(p.y - p.h / 2 + FLOOR_HEIGHT) + ' м от нулевого уровня'], ['Фронт', nf(p.w) + ' × ' + nf(p.h) + ' м']]}};
    } else if (o.userData.towers && hit.instanceId !== undefined) {
      const t = tiers[o.userData.ids ? o.userData.ids[hit.instanceId] : hit.instanceId], b = B[t.b];
      h = {type: 'far', dist: hit.distance, data: {name: b.name, code: 'TW-' + (1000 + t.b), level: 'объект', facts: [['Высота', nf(b.h) + ' м'], ['В плане', nf(b.w) + ' × ' + nf(b.d) + ' м']]}};
    }
  }
  if (hover && hover.type === 'node' && (!h || h.mesh !== hover.mesh)) hover.mesh.material.emissive.set('#000000');
  hover = h;
  if (h && h.type === 'node') h.mesh.material.emissive.set('#3B3020');
  renderHover();
}
// What the eyes rest on goes to the visor: one label by gaze, beside the thing, only within reach
// (Star Citizen 3.23: about 2 m, one at a time). The crosshair is the only HTML over the view.
// the reticle by what the hand can do now: take (E — взять, купить), use (another E or F), not now (a note only)
function crossKind(text) { return !text ? '' : /^E — (взять|купить)/.test(text) ? 'take' : /^[EF] —/.test(text) ? 'use' : 'no'; }
function setCross(kind) { const c = $('#cross'); for (const k of ['on', 'take', 'use', 'no']) c.classList.toggle(k, k === kind || (k === 'on' && !!kind && kind !== 'no')); }
function renderHover() {
  if (!hover || !dev) { setCross(''); if (dev) dev.look(null); return; }
  if (hover.type === 'node') {
    const n = nodes.get(hover.path);
    if (!n) { hover = null; renderHover(); return; }
    const p = n.item.passport;
    const r = p.ratings.recovery_bp;
    const canFit = p.kind === 'membrane' && !(r && r.label === 'measured' && r.value >= 9800);
    const hint = n.item.leaf ? (canFit ? 'F — поставить мембрану 98 %' : 'Деталь: глубже не разбирается') : (n.open ? 'E — собрать обратно' : 'E — разобрать');
    setCross(crossKind(hint));
    const rows = order(p).slice(0, 2).map(([k, v]) => [RNAME[k] || k, fmt(v)]);
    rows.push(['Сухая масса', nf(p.stock.dry_g / 1000, 1) + ' кг']);
    dev.look({title: KIND[p.kind] || p.name, code: p.design + ' · из ядра', rows,
      hint, at: hover.point});
  } else if (hover.type === 'thing' && hover.near) {
    const d = hover.data;
    const facts = typeof d.facts === 'function' ? d.facts() : (d.facts || []);
    const text = d.hint ? d.hint(hover.mesh) : '';
    setCross(crossKind(text));
    dev.look({title: d.name, code: d.code, rows: facts.slice(0, 3).map(([a, b]) => [a, b]), hint: text, at: hover.point});
  } else {
    setCross('');
    dev.look(null);
  }
}
function use() {
  if (!started || S.flight) return;
  if (hover && hover.type === 'node') {
    if (!demo) return;
    const n = nodes.get(hover.path);
    if (n.open) closeNode(hover.path); else openNode(hover.path);
  } else if (hover && hover.type === 'thing' && hover.near && hover.data.use) hover.data.use(hover.mesh);
  else if (held && inHall) toast('Ящик ставят в трюм «Стрижа»: по рампе в корме.');
  else if (held) drop();
  aim();
}
function act() {
  if (!started) return;
  if (S.flight) { standUp(); return; }
  if (hover && hover.type === 'node' && demo) {
    const n = nodes.get(hover.path);
    if (n.item.passport.kind === 'membrane') fitMembrane(hover.path);
  } else if (hover && hover.type === 'thing' && hover.near && hover.data.act) hover.data.act(hover.mesh);
  else drink();
  aim();
}
let toastTimer = 0;
function toast(text, ms = 4500) {
  if (!dev) return;
  const level = /не хватает|нельзя|закрыт|заперт|занят|прыгнул|далеко|рука достаёт|нет питания|не готов/i.test(text) ? 'attention' : 'calm';
  dev.notice(text, ms, level);
}

// ---------- input ----------
let locked = false, dragLook = false, dragging = false, started = false;
const canvas = renderer.domElement;
const look = (dx, dy) => {
  const k = 0.0022 / zoom.now;   // zoomed in, the same hand turns the eyes less, for precision
  P.yaw -= dx * k;
  P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - dy * k));
};
document.addEventListener('keydown', e => {
  if (!started) return;
  if (inHall) {
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    // the same devices in the hall: Tab raises the day's wrist; with the wrist up the digits are its apps
    if (e.code === 'Tab') { if (!e.repeat) wristUp(!dev.wristUp); return; }
    if (dev.wristUp && /^Digit[1-5]$/.test(e.code)) { dev.tab(Number(e.code.slice(5)) - 1); return; }
    // the day's hands hold something (the crate for ST-400): E and F are the day's, the hall's hands wait
    if (held && (e.code === 'KeyE' || e.code === 'KeyF')) { if (!e.repeat) (e.code === 'KeyE' ? use : act)(); return; }
    if (held && (e.code === 'KeyQ' || /^Digit[1-9]$/.test(e.code))) { toast('Руки заняты: сначала поставьте ящик.'); return; }
    if (!e.repeat) t3.key(e.code, true);
    return;
  }
  if (e.code === 'Tab') { e.preventDefault(); wristUp(!dev.wristUp); return; }
  if (dev && dev.wristUp && /^Digit[1-5]$/.test(e.code)) { dev.tab(Number(e.code.slice(5)) - 1); return; }
  if (map && dev.wristUp && dev.tabNow === 2 && /^(Minus|Equal|NumpadSubtract|NumpadAdd)$/.test(e.code)) { map.zoom(/Minus|Subtract/.test(e.code) ? 1 : -1); return; }
  if (e.code === 'F8') { e.preventDefault(); bugReport(); return; }
  keys.add(e.code);
  if (e.code === 'Space') { jumpQueued = true; e.preventDefault(); }
  if (e.code === 'KeyE') use();
  if (e.code === 'KeyZ') zoom.held = true;
  if (e.code === 'KeyF' && !e.repeat) { if (S.flight) act(); else { pointer.held = true; pointer.since = performance.now(); } }
  if (e.code === 'KeyQ') answerCall();
  if (e.code === 'KeyB') blockCall();
});
document.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (t3) t3.key(e.code, false);
  if (e.code === 'KeyZ') zoom.held = false;
  if (e.code === 'KeyF' && pointer.held) { pointer.held = false; if (pointer.on) interactMode(false); else if (started && !inHall) act(); }
});
// the interaction mode on and off; the marks of interaction points are found again twice a second
function interactMode(on) {
  pointer.on = on;
  pointer.at.set(0, 0);
  if (!on) { dev.pointer(false); aim(); return; }
  snd.wrist();
  markPoints(true);
  dev.pointer(true, 0, 0, pointer.marks);
}
const markV = new THREE.Vector3(), markE = new THREE.Vector3(), markF = new THREE.Vector3();
function markPoints(now) {
  if (!now && performance.now() - pointer.marksT < 500) return;
  pointer.marksT = performance.now();
  camera.getWorldPosition(markE); camera.getWorldDirection(markF);
  const found = [];
  for (const o of [...pickables, ...solids]) {
    const d = o.userData;
    if (!(d.path || (d.thing && (d.thing.use || d.thing.act || d.thing.hint))) || !o.visible) continue;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    markV.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const dist = markV.distanceTo(markE);
    if (dist > REACH * 2 || markV.clone().sub(markE).normalize().dot(markF) < 0.35) continue;
    found.push([dist, markV.clone()]);
  }
  pointer.marks = found.sort((a, b) => a[0] - b[0]).slice(0, 16).map(f => f[1]);
}
// the wheel scales the map while the wrist shows it: one scale a notch
document.addEventListener('wheel', e => {
  if (started && zoom.held && e.deltaY) { zoom.set = Math.max(1.5, Math.min(6, zoom.set * (e.deltaY < 0 ? 1.25 : 0.8))); return; }
  if (!started || !map || !dev.wristUp || dev.tabNow !== 2 || !e.deltaY) return;
  const now = performance.now();
  if (now - wheelT > 160) { map.zoom(Math.sign(e.deltaY)); wheelT = now; }
}, {passive: true});
window.addEventListener('blur', () => keys.clear());
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) lockFails = 0;
  if (!locked && started && !dragLook) { $('#start').hidden = false; $('#go').textContent = S.ended ? 'Начать сначала' : 'Продолжить'; keys.clear(); }
});
document.addEventListener('mousemove', e => {
  if (!(locked || (dragLook && dragging))) return;
  if (pointer.on && !S.flight && !inHall) { movePointer(e.movementX, e.movementY); return; }
  if (S.flight) headTurn(e.movementX, e.movementY);
  else (inHall ? t3.look : look)(e.movementX, e.movementY);
});
// ---------- the goal of the day, for the diamond on the visor (the tactile slice, wave 1) ----------
// From where the body is and what the core says is done: the lift, the platform, the booth, the shop,
// the cargo bay, the terminal, the pilot's seat; at the station the crate, the desk and the seat again.
// No diamond in flight (the MFDs guide), in the hall, or while the hands work inside booth Б-12.
const goalV = new THREE.Vector3();
function goalNow() {
  if (!started || !day || S.ended || S.flight || inHall) return null;
  const p = P.pos, H = HOME, near = (y, d = 8) => Math.abs(p.y - y) < d;
  const crate = day.v.things.find(t => t.id === 6), cs = crate && crate.place.spot;
  const crateHeld = !!(held && held.userData.kind === 'crate'), crateInHold = cs === 'ship_hold';
  const c = craft.g.position;
  if (p.y > 100000) {   // station ST-400
    if (crateInHold) return {name: 'Ящик в трюме', at: [c.x + STRIZH.hold[0], c.y + STRIZH.hold[1], c.z + STRIZH.hold[2]]};
    if (crateHeld) return {name: 'Приёмка грузов', at: [DOCK.x - 29, DOCK.y + 1.05, DOCK.z + 8.7]};
    return {name: 'Кресло пилота', at: [c.x, c.y + 2.4, c.z + 4.9]};
  }
  if (near(H.y)) return {name: 'Лифт', at: [56.34, H.y + 1.21, H.z - 27.96]};
  if (near(H.y + HUB) && p.z < -1500) return {name: 'Метро, платформа 1', at: [42.4, H.y + HUB + 1.6, H.z - 43.2]};
  if (near(0) && p.z > -400) return {name: 'Лифт вниз', at: [56.34, 1.21, -27.96]};
  // the way to «Стриж» (ADR 0042): the crate at the parts shop, the lift down to the hangars, hangar 12, the corridor
  if (near(RF, 6)) return cs === 'market_counter' ? {name: 'Лавка запчастей', at: [51.5, -58.8, -27.35]} : {name: 'Лифт вниз, к ангарам', at: [56.34, RF + 1.21, -27.96]};
  if (near(HG, 6) && strizhHome0()) return {name: 'Ангар Т-3', at: [T3_AT[0] + 28.2, HG + 1.6, -25.7]};
  return null;
}
// the ear of the sound is the eyes: where they are, and their right, up and back in the world
const earM = new THREE.Matrix4(), earP = new THREE.Vector3(), earQ = new THREE.Quaternion(), earS = new THREE.Vector3();
function earOf(cam) {
  cam.updateMatrixWorld(); cam.matrixWorld.decompose(earP, earQ, earS);
  earM.makeRotationFromQuaternion(earQ);
  const e = earM.elements;
  return {at: earP.toArray(), right: [e[0], e[1], e[2]], up: [e[4], e[5], e[6]], back: [e[8], e[9], e[10]]};
}
// the pointer moves over the frame; the head follows a little (parallax), and fully past the edge
function movePointer(dx, dy) {
  const w = Math.max(1, view.clientWidth) / 2, h = Math.max(1, view.clientHeight) / 2;
  const nx = pointer.at.x + dx / w, ny = pointer.at.y - dy / h;
  const cx = Math.max(-0.95, Math.min(0.95, nx)), cy = Math.max(-0.9, Math.min(0.9, ny));
  look(dx * 0.12 + (nx - cx) * w, dy * 0.12 - (ny - cy) * h);
  pointer.at.set(cx, cy);
  pointer.moved = true;   // what is under the pointer is found again on the next frame
  dev.pointer(true, cx, cy, pointer.marks);
}
// in the seat the head turns: to the side windows, down to the MFDs; the eyes stay where they are
function headTurn(dx, dy) {
  const f = S.flight;
  f.lookYaw = Math.max(-1.4, Math.min(1.4, (f.lookYaw || 0) - dx * 0.0022));
  f.lookPitch = Math.max(-0.9, Math.min(0.6, (f.lookPitch || 0) - dy * 0.0022));
}
canvas.addEventListener('mousedown', e => { dragging = true; if (inHall && locked && e.button === 0) t3.key('Mouse0', true); if (pointer.on && e.button === 0) use(); });
document.addEventListener('mouseup', e => { dragging = false; if (t3 && e.button === 0) t3.key('Mouse0', false); });
const coarse = matchMedia('(pointer: coarse)').matches;
function useDrag() {
  if (dragLook) return;
  dragLook = true;
  toast('Мышь не захватилась: смотрите вокруг, зажав левую кнопку.');
}
// A refused lock is not the end of it: Chrome refuses a request made within a second after the player
// left the lock with Esc, and the page used to fall back to dragging for good, the cursor over the view.
// Now a click on the view asks again; only a browser that refuses three times in a row gets dragging.
let lockFails = 0, lockFailT = 0;
function lockRefused() {
  const now = performance.now();
  if (now - lockFailT < 200) return;   // the promise and the event report the same refusal
  lockFailT = now;
  if (++lockFails >= 3) useDrag(); else toast('Щёлкните по виду, чтобы мышь снова вела взгляд.');
}
document.addEventListener('pointerlockerror', () => { if (started) lockRefused(); });
async function enter() {
  $('#start').hidden = true;
  snd.start();
  wearVisor();
  if (!started) setNote('Ночь. Жалюзи закрыты. «Стриж» ждёт в Ангаре Т-3 космопорта.');
  started = true;
  if (coarse) { $('#touch').hidden = false; return; }
  if (dragLook) return;
  // raw movement of the mouse, without the system's acceleration, where the browser can (the tactile
  // slice and Star Citizen: no smoothing, no acceleration); a browser that cannot gets the plain lock
  try {
    const r = canvas.requestPointerLock({unadjustedMovement: true});
    if (r && r.catch) await r.catch(e => {
      if (e && e.name !== 'NotSupportedError') { lockRefused(); return; }
      const plain = canvas.requestPointerLock();
      return plain && plain.catch ? plain.catch(lockRefused) : null;
    });
  } catch (e) { lockRefused(); }
}
$('#go').addEventListener('click', () => { if (S.ended) location.reload(); else enter(); });
// ---------- a debug teleport, only for development (ADR 0038) ----------
// With ?debug on the address the system menu lists the places of the route. It breaks WORLD-2 on
// purpose: the body is moved at once, and the core takes it as the act warp and counts it.
const WARP_PLACES = [
  {name: 'Хаб', at: () => [HOME.x + 43.6, HOME.y, HOME.z - 4.6], look: [HOME.x + 43.2, HOME.y + 1.6, HOME.z + 10]},
  {name: 'Наружный лифт', at: () => [HOME.x + 52, HOME.y, HOME.z - 29.3], look: [HOME.x + 58, HOME.y + 1.6, HOME.z - 29.3]},
  {name: 'Узел башни, метро', at: () => [45.2, HOME.y + HUB, HOME.z - 40], look: [35, HOME.y + HUB + 1.6, HOME.z - 43.2]},
  {name: 'Плаза уровня 91', at: () => [HOME.x - 30, HOME.y + HUB, HOME.z - 62.4], look: [HOME.x - 58, HOME.y + HUB + 1.4, HOME.z - 61]},
  {name: 'Смотровая над каньоном', at: () => [HOME.x + 5, HOME.y + HUB, HOME.z + 19], look: [42, HOME.y + HUB - 60, HOME.z + 260]},
  {name: 'Метро в космопорту', at: () => [46, 0, -40], look: [46, 1.6, -20]},
  {name: 'Ремонтный этаж', at: () => [40, RF, -29.3], look: [0, RF + 1.6, -29.3]},
  {name: 'Бокс Б-12', at: () => [27.97, plat.at, -25], look: [19.6, plat.at + 2, -19.9]},
  {name: 'Лавка запчастей', at: () => [50.5, RF, -28.4], look: [51.5, RF + 1.2, -27.35]},
  {name: 'Ангар 12', at: () => [0, HG, -23], look: [20, HG + 3, -20]},
  {name: 'Коридор к Ангару Т-3', at: () => [-40, HG, -25.7], look: [-60, HG + 1.6, -25.7]},
  {name: 'Станция ST-400', at: () => [DOCK.x - 20, DOCK.y, DOCK.z], look: [DOCK.x - 29, DOCK.y + 1.6, DOCK.z + 8.7]}
];
function warpTo(p) {
  if (S.flight) { toast('Отладочный телепорт — только пешком: сначала встаньте из кресла'); return false; }
  if (inHall) { toast('Отладочный телепорт — снаружи Ангара Т-3: сначала выйдите из зала'); return false; }
  const was = P.pos.clone(), [x, y, z] = p.at();
  P.pos.set(x, y + 0.05, z);
  if (day && !day.act({act: 'warp'})) { P.pos.copy(was); return false; }
  P.vel.set(0, 0, 0); safe.copy(P.pos);
  face(...p.look);
  toast('Отладка: телепорт — ' + p.name, 2500);
  return true;
}
createWarpMenu({search: location.search, menu: $('#start > div'), places: WARP_PLACES, warp: warpTo, resume: () => enter(),
  steps: DEBUG_STEPS.map(([key, name]) => ({name, go: () => jumpTo(key)}))});
$('#again').addEventListener('click', () => location.reload());
$('#ans').addEventListener('click', answerCall);
$('#blk').addEventListener('click', blockCall);
canvas.addEventListener('click', () => { if (started && !locked && !dragLook && !coarse && !S.ended) enter(); });
const stick = $('#stick'), knob = $('#knob');
let stickId = null, lookId = null, lastLook = null;
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !started) return;
  lookId = e.pointerId; lastLook = {x: e.clientX, y: e.clientY};
});
stick.addEventListener('pointerdown', e => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
stick.addEventListener('pointerup', () => { stickId = null; touchMove.x = touchMove.y = 0; knob.style.transform = ''; });
function moveStick(e) {
  const b = stick.getBoundingClientRect();
  let x = (e.clientX - b.left - b.width / 2) / (b.width / 2), y = (e.clientY - b.top - b.height / 2) / (b.height / 2);
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  touchMove.x = x; touchMove.y = -y;
  knob.style.transform = `translate(${x * 37}px, ${y * 37}px)`;
}
window.addEventListener('pointermove', e => {
  if (e.pointerId !== lookId || !lastLook || S.flight) return;
  look((e.clientX - lastLook.x) * 1.6, (e.clientY - lastLook.y) * 1.6);
  lastLook = {x: e.clientX, y: e.clientY};
});
window.addEventListener('pointerup', e => { if (e.pointerId === lookId) { lookId = null; lastLook = null; } });
$('#tJump').addEventListener('pointerdown', () => { jumpQueued = true; });
$('#tUse').addEventListener('pointerdown', use);
$('#tAct').addEventListener('pointerdown', act);
if (coarse) $('#keys').hidden = true;
window.addEventListener('resize', () => {
  fitRender();
  camera.aspect = view.clientWidth / view.clientHeight;
  camera.updateProjectionMatrix();
});

// ---------- the loop ----------
function step(dt) {
  if (started) S.clock += dt;
  if (dev) dev.tick(dt);
  updateMovers(dt);
  updateTrain(dt);
  streamStation();
  planetMesh.visible = (S.flight ? craft.g.position.y : P.pos.y) > 20000;
  if (S.flight) updateFlight(dt);
  else if (started && inHall) stepHall(dt);
  else if (started) {
    updatePlayer(dt);
    if (t3) enterHall();
    skyLight.intensity += (1.15 - skyLight.intensity) * Math.min(1, dt * 1.5);
    sun.intensity += (0.8 - sun.intensity) * Math.min(1, dt * 1.5);
  }
  else { camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z); camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ'); }
  if (started) updateRadio();
  if (t3 && !inHall && t3.api.mechBusy()) t3.api.tickMech(dt);   // the mechanic of Т-3 works on while you are away
  updateDoors(dt);
  updateStory(dt);
  // the eyes and the carriers go to the core four times a second (ADR 0030), after the body has moved in
  // this step: an act of the hall's hands in the same step carries the same eyes at the same time
  if (started && day && ++dayTicks % 15 === 0) day.tick();
}
// ---------- keep the frame light (ADR 0014) ----------
// Levels of detail, by size on screen in pixels of the 3D image (radius). One place to tune.
const LOD = {
  thingPx: 1,      // a room's thing under this is not drawn
  outlinePx: 8,    // a thing's outline under this is not drawn
  cityPx: 0.75,    // a city instance (tower tier, sign, strip, roof detail) under this is not drawn
  craftPx: 10,     // a craft under this is drawn as one box of its hull
  margin: 0.2      // a level changes back only 20 % past its threshold, so nothing flickers
};
// 0. The light test mode (ADR 0037): a draw distance with haze at its edge, and no traffic drawn
//    outside the view. Off unless the system menu or ?lite on the address turns it on.
//    With ?lite on the address the city is cut into tiles of twice the radius (1 to 4 km) instead of 4 km.
const range = createDrawRange({THREE, scene, haze: HAZE, search: location.search, menu: $('#start > div'), say: t => toast(t, 2500)});
// 1. The city is cut into tiles of 4 km, so what is behind the camera is not drawn,
//    and the aim tests a tile before its instances.
const DYNAMIC = new Set([...CRAFTS.flatMap(k => [k.mesh, k.far]), haulers, climbers, drones.mesh, sparkMesh]);
function tileInstances(mesh, cell) {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color(), buckets = new Map();
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const gr = mesh.geometry.boundingSphere.radius;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    const key = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(i);
  }
  if (buckets.size < 2) return 0;
  const parent = mesh.parent;
  const radius = id => { mesh.getMatrixAt(id, m); m.decompose(p, q, sc); return gr * Math.max(sc.x, sc.y, sc.z); };
  for (const unsorted of buckets.values()) {
    // largest first: a tile far away draws only its first instances (LOD by size on screen)
    const sized = unsorted.map(id => [radius(id), id]).sort((a, b) => b[0] - a[0]);
    const ids = sized.map(e => e[1]);
    const t = new THREE.InstancedMesh(mesh.geometry, mesh.material, ids.length);
    t.position.copy(mesh.position); t.quaternion.copy(mesh.quaternion); t.scale.copy(mesh.scale);
    t.castShadow = mesh.castShadow; t.receiveShadow = mesh.receiveShadow;
    t.renderOrder = mesh.renderOrder; t.frustumCulled = mesh.frustumCulled;
    t.userData = {...mesh.userData, ids: Int32Array.from(ids)};
    let big = 0;
    ids.forEach((id, j) => {
      mesh.getMatrixAt(id, m); t.setMatrixAt(j, m);
      m.decompose(p, q, sc); big = Math.max(big, gr * Math.max(sc.x, sc.y, sc.z));
      if (mesh.instanceColor) { mesh.getColorAt(id, col); t.setColorAt(j, col); }
    });
    t.computeBoundingSphere();
    t.userData.big = big;  // the largest instance in the tile: the tile goes when even it is under a pixel
    t.userData.radii = Float32Array.from(sized, e => e[0]);
    t.userData.full = ids.length;
    parent.add(t);
    for (const list of [solids, pickables]) if (list.includes(mesh)) list.push(t);
  }
  for (const list of [solids, pickables]) { const i = list.indexOf(mesh); if (i >= 0) list.splice(i, 1); }
  parent.remove(mesh);
  return buckets.size;
}
let cityTiles = 0;
for (const o of [...scene.children]) {
  if (o.isInstancedMesh && o.count >= 2000 && !DYNAMIC.has(o) && o.material.fog !== false) cityTiles += tileInstances(o, range.tile);
}
// 2. Small things far away are not drawn: a thing under a pixel, and its outline
//    under 8 pixels (the cull distances of Unreal, by size on screen). They move to
//    a layer the camera does not see; the shadow and the aim skip it too.
function screenK() { return view.clientHeight * renderer.getPixelRatio() / (camera.fov * Math.PI / 180); }
const FAR_LAYER = 7, cullV = new THREE.Vector3(), cullS = new THREE.Vector3(), cullP = new THREE.Vector3(), cullQ = new THREE.Quaternion();
const cullable = [];
function collectCullable() {
  cullable.length = 0;
  scene.traverse(o => {
    if (o.userData.keep) return;   // the devices on the body are always drawn
    if (o.isInstancedMesh && o.userData.big) cullable.push(o);
    else if ((o.isMesh && !o.isInstancedMesh) || o.isLineSegments) if (o.frustumCulled && o.geometry) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      cullable.push(o);
    }
  });
}
const cullE = new THREE.Vector3();
function cullSmall() {
  const k = screenK();
  // the size on screen is seen from the eyes that draw: in Hangar Т-3 the hall's (its bolts are 3 cm)
  const eye = eyesNow().getWorldPosition(cullE);
  for (const o of cullable) {
    if (!o.parent) continue;
    if (o.userData.big) {
      // a tile of the city: its largest instance, at the nearest point of the tile
      const bs = o.boundingSphere, d = Math.max(1, cullV.copy(bs.center).applyMatrix4(o.matrixWorld).distanceTo(eye) - bs.radius);
      // draw the instances whose radius is at least LOD.cityPx pixels at the tile's nearest point
      const rMin = LOD.cityPx * d / k, radii = o.userData.radii;
      let lo = 0, hi = radii.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (radii[mid] >= rMin) lo = mid + 1; else hi = mid; }
      if (lo > o.count || lo < o.count * (1 - LOD.margin)) o.count = lo;  // grow at once, shrink with a margin
      o.userData.far = o.count === 0;
      placeLayer(o);
      continue;
    }
    cullV.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    o.matrixWorld.decompose(cullP, cullQ, cullS);
    const r = o.geometry.boundingSphere.radius * Math.max(cullS.x, cullS.y, cullS.z);
    const px = r / Math.max(0.01, cullV.distanceTo(eye) - r) * k;
    o.userData.far = px < (o.isLineSegments ? LOD.outlinePx : LOD.thingPx);
    placeLayer(o);
  }
}
// One place decides a thing's layer: too small (FAR_LAYER: not drawn, no shadow, no aim),
// behind the walls of the room the camera is in (ZONE_LAYER: not drawn, no aim, still casts
// its shadow, so the light in the room does not change), or drawn (layer 0).
function placeLayer(o) {
  const L = o.userData.far ? FAR_LAYER : o.userData.zoneHidden ? ZONE_LAYER : 0;
  if (o.layers.mask !== 1 << L) o.layers.set(L);
}
// 4. Rooms and openings (portals and cells, as in the Source engine's areaportals,
//    Unity's occlusion portals and Godot 3's rooms and portals): when the camera is in a
//    closed room and no opening of that room to the outside is on screen, what is
//    outside the room is not drawn. A box per room, a rectangle per opening, and a test
//    whether the opening is open. If unsure, draw: no room, or any open opening in view.
const ZONE_LAYER = 6;
sun.shadow.camera.layers.enable(ZONE_LAYER);
const zoneBox = (x0, y0, z0, x1, y1, z1, off) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)).translate(off || new THREE.Vector3());
const ZONES = [
  {name: 'hab',  // the hab and the corridor of our floor
    boxes: [zoneBox(39.8, -0.2, -8.6, 46.6, 3.2, 0.2, HOME), zoneBox(40.6, -0.2, -31.4, 56, 3.2, -8.4, HOME)],
    portals: [
      {box: zoneBox(WIN.x0, WIN.y0, -0.1, WIN.x1, WIN.y1, 0.3, HOME), open: () => S.shutT > 0},  // the window, once the shutters move
      {box: zoneBox(55.6, -0.2, -31.2, 56.4, 3.2, -27.4, HOME), open: () => true}  // the door to the glass lift
    ]},
  {name: 'repair',  // the repair floor, its booths, and the conveyor shaft behind the west window
    boxes: [zoneBox(-28.2, RF - 0.3, -31.1, 56, RF + 4.2, -26.9), zoneBox(-24.2, RF - 0.3, -27.1, 52.2, RF + 14.2, -2.9),
      zoneBox(-14.2, RF - 0.3, -45.1, 52.2, RF + 8.2, -30.9), zoneBox(CS.x0 - 0.2, CS.y0 - 0.2, CS.z0 - 0.2, -28.0, CS.y1 + 0.2, CS.z1 + 0.2)],
    portals: [
      {box: zoneBox(55.6, RF - 0.3, -31.1, 56.4, RF + 4.2, -26.9), open: () => true},  // the east end, to the atrium
      {box: zoneBox(B12.x0, RF - 0.6, SIDE[1].z0, B12.x1, RF + 0.2, B12.z1), open: () => plat.moving || plat.at < RF - 0.01}  // the floor of Б-12 going down to the hangar
    ]}
];
for (const z of ZONES) z.has = p => z.boxes.some(b => b.containsPoint(p));
const zoneSph = new THREE.Sphere();
function zoneSphere(o) {
  if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); return zoneSph.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); }
  if (o.isSprite) { zoneSph.center.setFromMatrixPosition(o.matrixWorld); zoneSph.radius = Math.max(o.scale.x, o.scale.y); return zoneSph; }
  if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
  return zoneSph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
}
// what each room hides: every drawn thing that does not reach into the room
function collectZones() {
  if (zoneNow) for (const o of zoneNow.outside) { o.userData.zoneHidden = false; placeLayer(o); }
  scene.updateMatrixWorld();
  for (const z of ZONES) z.outside = [];
  scene.traverse(o => {
    if (!(o.isMesh || o.isLine || o.isSprite || o.isPoints) || !o.geometry || o.userData.keep) return;
    const s = zoneSphere(o);
    for (const z of ZONES) if (!z.boxes.some(b => b.intersectsSphere(s))) z.outside.push(o);
  });
  zoneNow = null;
}
let zoneNow = null;
const zoneFr = new THREE.Frustum(), zoneM = new THREE.Matrix4();
function cullZones() {
  // the room is the one of the eyes that draw: in Hangar Т-3 the hall's, not the page's camera left at its door
  const cam = eyesNow();
  cam.updateMatrixWorld();
  const p = cam.getWorldPosition(cullE.clone()), z = ZONES.find(z => z.has(p));
  let hide = null;
  if (z) {
    zoneFr.setFromProjectionMatrix(zoneM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if (!z.portals.some(q => q.open() && zoneFr.intersectsBox(q.box))) hide = z;
  }
  if (hide === zoneNow) return;
  if (zoneNow) for (const o of zoneNow.outside) { o.userData.zoneHidden = false; placeLayer(o); }
  if (hide) for (const o of hide.outside) { o.userData.zoneHidden = true; placeLayer(o); }
  zoneNow = hide;
}
// 3. The resolution is fixed: RENDER_HEIGHT, at the top of the page.
let hud = '';
let last = performance.now();
const t0 = last;
function frame(now) {
  // never a step back: the first frame can come before the page's own start (a browser, the measure in Node)
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  step(dt);
  range.begin(eyesNow());
  const time = (now - t0) / 1000;
  animateWorld(time);
  animatePlaza(time);
  animateCity(time);
  animateShop(time);
  updateHeld(dt);
  updateSparks(dt);
  followSun(camera.position);
  // the zoom eases in and out in about a tenth of a second
  const zt = zoom.held && !inHall ? zoom.set : 1;
  zoom.now += (zt - zoom.now) * Math.min(1, dt * 12);
  const fov = 2 * Math.atan(Math.tan(zoom.fov0 * Math.PI / 360) / zoom.now) * 180 / Math.PI;
  if (Math.abs(camera.fov - fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
  // hold F for a fifth of a second: the interaction mode; it ends in the seat and in the hall
  if (pointer.held && !pointer.on && started && !S.flight && !inHall && performance.now() - pointer.since > 220) interactMode(true);
  if (pointer.on && (S.flight || inHall)) interactMode(false);
  if (pointer.on) { markPoints(false); dev.pointer(true, pointer.at.x, pointer.at.y, pointer.marks); }
  if (frameNo % 3 === 0 || pointer.moved) { aim(); pointer.moved = false; }
  if (frameNo % 120 === 0) { collectCullable(); collectZones(); }
  if (frameNo % 4 === 0) cullSmall();
  cullZones();
  frameNo++;
  const v = S.flight ? 0 : Math.hypot(P.vel.x, P.vel.z);
  const alt = FLOOR_HEIGHT + (S.flight ? craft.g.position.y : P.pos.y);
  const text = `На счету <b>${nf(S.wallet)} кр</b> · высота <b>${nf(alt)} м</b>${S.flight ? '' : ` · скорость <b>${nf(v, 1)} м/с</b>`} · время <b>${mmss(S.clock)}</b>`;
  if (text !== hud) { hud = text; if (dev) dev.lens(text.replace(/<[^>]+>/g, '')); }
  if (dev && frameNo % 15 === 0) dev.goal(goalNow());
  if (dev) { dev.follow(eyesNow()); paintMfds(); }
  if (map) {
    const e = eyesNow(); e.getWorldPosition(mapEye); e.getWorldDirection(mapLook);
    // the scale the context asks for: the room on foot, the city on the climb, the orbit above 3 km
    const alt = (S.flight ? craft.g.position.y : P.pos.y) - GROUND;
    map.update({open: dev.mapOpen, eyes: mapEye, look: mapLook, here: S.flight ? 'Корабль' : 'Здесь', auto: S.flight && alt > 3000 ? 4 : S.flight && alt > 400 ? 3 : 0, dt});
  }
  if (snd.on) {
    const hp = P.pos, inHangar = hp.y < -80 && hp.y > -100 && hp.x > -110 && hp.x < 50 && hp.z > -62 && hp.z < 1;
    snd.update({outdoors: !zoneNow && !inHall && !inHangar, hall: inHall, hangar: inHangar,
      powered: inHall ? !!t3.api.V().ship_ready : fixed(),
      metro: train.state !== 'stop' && Math.abs(hp.x - LINE.x) < 3 && hp.y > HOME.y + HUB - 300 && hp.y < 40,
      flight: !!S.flight, speed: S.flight ? S.flight.lastSpeed || 0 : 0,
      giantDist: eyesNow().getWorldPosition(tmpV).distanceTo(giant.position), moving: Math.hypot(P.vel.x, P.vel.z), dt,
      ear: earOf(eyesNow()), giantAt: giant.position.toArray(), carAt: train.pos.toArray(), carMoving: train.state !== 'stop',
      repair: Math.abs(hp.y - RF) < 6, focus: pointer.on || (!!hover && hover.type === 'node')});
  }
  if (t3 && inHall) t3.api.renderBay(renderer, scene);   // the bay camera of «Стриж», before the frame (ADR 0044)
  renderer.render(scene, eyesNow());
  range.end(renderer, now);
  if (shotWanted) { const take = shotWanted; shotWanted = null; take(renderer.domElement.toDataURL('image/jpeg', 0.8)); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// For automatic tests: the same scene stepped at a fixed 60 Hz without drawing.
function simulate(seconds) {
  for (let i = Math.round(seconds * 60); i > 0; i--) step(1 / 60);
  updateHeld();
  scene.updateMatrixWorld();
}
function face(x, y, z) {
  // in the hall its eyes turn at once and look again, as the hall's own check aims
  if (inHall) { const H3 = t3.api.P; t3.api.aimAt(x - T3_AT[0], y - T3_AT[1], z - T3_AT[2]); P.yaw = H3.yaw; P.pitch = H3.pitch; return; }
  const dx = x - P.pos.x, dy = y - (P.pos.y + EYE), dz = z - P.pos.z;
  P.yaw = Math.atan2(-dx, -dz);
  P.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z);
  camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
}
// ---------- the map of every scale on the wrist (ADR 0039) ----------
// Its places: each with the scales it is labelled at (powers of ten of the map's width, map.mjs STOPS).
{
  const L = l => `ур. ${l}`;
  const metro = [];
  for (let i = 0; i <= 24; i++) { const z = LINE.z0 + (LINE.z1 - LINE.z0) * i / 24; metro.push([LINE.x, trackY(z) + 2, z]); }
  const places = [
    {name: 'Квартира', sub: L(160) + ' · хаб башни', at: [HOME.x + 43, HOME.y + 1.6, HOME.z - 4], range: [1.2, 3.9]},
    {name: 'Транспортный узел', sub: L(91) + ' · лифты, метро', at: [HOME.x + 48, HOME.y + HUB + 1.6, HOME.z - 35], range: [1.2, 3.9]},
    {name: 'Плаза', sub: L(91) + ' · киоски, вид на город', at: [HOME.x - 40, HOME.y + HUB + 1.6, HOME.z - 61], range: [1.2, 3.9]},
    {name: 'Смотровая', sub: L(91) + ' · каньон, мосты', at: [HOME.x + 5, HOME.y + HUB + 1.6, HOME.z + 20], range: [1.2, 3.6]},
    {line: metro, range: [2.2, 4.9]},
    {name: 'Метро · линия 1', sub: 'башня — космопорт, 2 км', at: metro[12], range: [2.9, 4.9], color: INK_CALM},
    {name: 'Космопорт', sub: L(69) + ' · ремонтные цеха', at: [50, 1.6, -50], range: [1.2, 4.6]},
    {name: 'Бокс Б-12', sub: L(51) + ' · ваш бокс', at: [20, RF + 1.6, -15], range: [1.2, 3.2]},
    {name: 'Бокс Б-15', sub: L(51) + ' · лом', at: [20, RF + 1.6, -38], range: [1.2, 2.9]},
    {name: 'Ангар 12', sub: L(43) + ' · выход в город', at: [13, HG + 1.6, -6], range: [1.2, 3.2]},
    {name: 'Ангар Т-3', sub: L(43) + ' · «Стриж», верстак', at: [T3_AT[0], T3_AT[1] + 1.6, T3_AT[2]], range: [1.2, 3.6]},
    {name: 'Ваш корабль «Стриж»', sub: 'в Ангаре Т-3 или на площадке ST-400', at: () => S.flight ? null : [craft.g.position.x, craft.g.position.y + 3, craft.g.position.z], range: [1.2, 3.4], color: INK_CALM},
    {name: 'Грузовой гигант', sub: '670 м · раз в 4 минуты', at: () => giant.position.toArray(), range: [2.9, 4.9], color: INK_CALM},
  ];
  const route = [];
  for (let i = 0; i <= 16; i++) route.push(bezier(i / 16, new THREE.Vector3()).toArray());   // the climb out of the city, then the legs to the pad
  route.push([WAY.x, WAY.y, WAY.z], [APPROACH.x, APPROACH.y, APPROACH.z], [DOCK.x, DOCK.y, DOCK.z]);
  map = createMap({THREE, renderer, scene, layers: [0, ZONE_LAYER], ground: GROUND, planetR: PLANET_R, station: STATION,
    sunDir: [SUN_OFF.x, SUN_OFF.y, SUN_OFF.z], places, route, size: [0.65, 0.377], at: [0, -0.017]});
  dev.attachMap(map.root);
}
window.__greybox = {P, S, C, keys, zones: ZONES, zoneNow: () => zoneNow, placeLayer, nodes, doors, cabin, plat, ship, use, act, aim, simulate, face, HOME, HUB, tlift, train, LINE, answer: answerCall, block: blockCall,
  jump: () => { jumpQueued = true; }, open: openNode, close: closeNode,
  crafts: CRAFTS, range, warp: warpTo, warpPlaces: WARP_PLACES,
  counts: {tiers: tiers.length, buildings: B.length, craft: craftCount, signs: signs.length, shops: atriumShops.length, colliders: colliders.length},
  enter: () => { $('#start').hidden = true; started = true; wearVisor(); },
  get dev() { return dev; }, get map() { return map; }, wrist: up => wristUp(up),
  interact: on => interactMode(on), movePointer, pointer, goal: () => goalNow(), zoom, get hover() { return hover; }, get heldKg() { return held ? heldKg : 0; }, updateHeld,
  headTurn: (yaw, pitch) => { if (S.flight) { S.flight.lookYaw = yaw; S.flight.lookPitch = pitch; } },
  // For the route bot (route.mjs): where the eyes of the body are, what may cover the view, and how
  // fast the body may move now. The camera must be at head() in every frame (BODY-1).
  camera, scene, DOCK, T3_AT, giant, sound: snd,
  // the eyes that draw now, in the world (BODY-1); the hall and whether the body is in it
  eyes: () => eyesNow().getWorldPosition(new THREE.Vector3()),
  // hold or let go of a key, for whoever walks the body now
  hold: (code, down) => { if (inHall) t3.key(code, down); else if (down) keys.add(code); else keys.delete(code); },
  get t3() { return t3; }, get inHall() { return inHall; }, hallHeard, craft, STRIZH, radioLog, portWindow, radioS,
  get flight() { return S.flight; },
  head: () => S.flight ? S.flight.eye.clone() : new THREE.Vector3(P.pos.x, P.pos.y + EYE, P.pos.z),
  shield: () => started && (fading || !$('#start').hidden),
  limit: () => S.flight && S.flight.phase !== 'sit' && S.flight.phase !== 'stand' ? V_SHIP : V_FOOT,   // seated in a flying ship, or on foot and carried
  // what the frame does before it looks: hide what is too small to see (ADR 0014) and the rooms you are not in (ADR 0015)
  cull: () => { collectCullable(); collectZones(); cullSmall(); cullZones(); },
  get hover() { return hover; }, get held() { return held; }, get mech() { return mech; }, get demo() { return demo; }, get day() { return day; }};

try {
  await init();
  demo = new Demo(42);
  spawnPurifier();
  day = new DayLink(DayWorld, {
    clock: () => S.clock,
    head: () => (S.flight ? S.flight.eye : new THREE.Vector3(P.pos.x, P.pos.y + EYE, P.pos.z)).toArray(),
    frames: () => ({floor: [0, plat.at, 0], ship: ship.g.position.toArray(), strizh: craft.g.position.toArray()}),
    say: text => { toast(text.replace(/^(BODY|WORLD)-\d+: /, '')); snd.act(false, hover && hover.point ? hover.point.toArray() : null); },
    changed: (act, by) => { syncS(); if (by === 'player' && act.act !== 'wear' && act.act !== 'wrist') snd.act(true, hover && hover.point ? hover.point.toArray() : null); },
  });
  // Hangar Т-3 is built on the day's core: one journal, one wallet, one clock (ADR 0027 in ADR 0030)
  t3 = await runHall({THREE, ServiceHall, canvas: null, ui: hallUi, storage: null,
    size: () => [view.clientWidth || 16, view.clientHeight || 9], host: {scene, origin: T3_AT, hall: day.hallPort(T3_AT), sit: () => sitInStrizh()}});
  strizhThings(t3.api.shipGroup);
  mfd = strizhMfds(t3.api.shipGroup);
  syncS();
  const STEP = new URLSearchParams(location.search).get('step');
  if (STEP) await walkToStep(STEP);
} catch (e) {
  toast('Ядро мира не загрузилось: ' + (e && e.message ? e.message : e), 9000);
}
}

}
