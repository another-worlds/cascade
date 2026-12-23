// The things of the district «Купол»: whatever can be taken in a hand, hung on
// the belt, put in the pack, a box or a locker. `thingMesh(kind, data)` gives
// the drawn model of every kind in `things` of mvp-region.json.
//
// A model is made by numbers once per variant and shared by all its copies:
// one merged geometry with vertex colours (`color`), its surface in `aM`
// (roughness, metalness, glow) and labels out of one atlas, so a thing costs
// one draw call, a vessel three (body, water, glass). Origin: the middle of
// the underside, y up, the front at +z, the way the thing lies on a table.
//
// Water in a vessel is real: the drawn water is cut by the horizon, so it
// stays level when the hand tilts the bottle and goes down as it is drunk.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {dimAll} from './daily/dark.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

/** Surfaces: colour, roughness, metalness, glow. */
export const P = {
  white: {c: 0xe4e7ea, r: 0.5}, cream: {c: 0xe9e2d3, r: 0.42}, graph: {c: 0x2b3036, r: 0.5, m: 0.1}, slate: {c: 0x4b535c, r: 0.6, m: 0.02},
  dark: {c: 0x16191c, r: 0.55}, rubber: {c: 0x1f2327, r: 0.82}, steel: {c: 0x9da7b0, r: 0.32, m: 0.9}, brass: {c: 0xd2a75c, r: 0.3, m: 0.9},
  copper: {c: 0xc9713f, r: 0.32, m: 0.9}, orange: {c: 0xe8752a, r: 0.5}, yellow: {c: 0xf2c230, r: 0.5}, blue: {c: 0x2f7fc4, r: 0.45},
  green: {c: 0x3f9d63, r: 0.5}, red: {c: 0xc8402f, r: 0.45}, fabric: {c: 0x434d58, r: 0.92}, strap: {c: 0x262b30, r: 0.88}, carton: {c: 0xb9936a, r: 0.9},
  foil: {c: 0xc3c9cd, r: 0.28, m: 0.7}, olive: {c: 0x6d7358, r: 0.7}, pcb: {c: 0x1f6b4c, r: 0.45}, screen: {c: 0x0a1114, r: 0.2},
  on: {c: 0x62e08a, r: 0.4, g: 2.2}, amber: {c: 0xffb347, r: 0.4, g: 2.2}, off: {c: 0x31373d, r: 0.5}, cyan: {c: 0x7fe0ff, r: 0.4, g: 1.8},
};

// ---------- the atlas of labels ----------

const AT = 1024;
/** Cells of the atlas, px: [x, y, w, h]. The rows below 768 are for names written when needed. */
const CELL = {
  blank: [0, 0, 8, 8], water: [16, 0, 496, 150], ration: [512, 0, 384, 256], air: [16, 160, 320, 128], med: [16, 296, 256, 72],
  cell: [16, 376, 256, 128], box: [288, 376, 224, 96], parcel: [512, 264, 384, 256], fragile: [904, 0, 112, 112], up: [904, 120, 112, 112],
  card: [512, 528, 256, 164], chip: [776, 528, 160, 110], tester: [16, 512, 200, 240], canteen: [232, 512, 256, 96], ingot: [232, 616, 256, 80],
  pack: [352, 160, 144, 96], pistol: [776, 648, 160, 60],
  can_water: [276, 298, 166, 52], can_tonic: [232, 706, 166, 52], can_coffee: [512, 712, 166, 52], can_juice: [682, 712, 166, 52], can_broth: [852, 712, 166, 52],
};
/** The drinks of the vending machines (mvp-hands.json, `machine`): the word on the can, its paint, the darker one of the word. */
const DRINK = {water: ['ВОДА', 0x2f7fc4, '#1c4f80'], tonic: ['ТОНИК', 0x2f9e90, '#17645a'], coffee: ['КОФЕ', 0x6b442b, '#4a2c18'], juice: ['СОК', 0xe8842a, '#a8500d'], broth: ['БУЛЬОН', 0xb8402f, '#8a2417']};
let atlas = null;
const NAMES = new Map(); // text → cell of the lower rows

function drawAtlas(g) {
  const t = (s, x, y, px, col, w = 700, al = 'left') => { g.font = `${w} ${px}px ${FONT}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const cell = (id, bg, fn) => { const [x, y, w, h] = CELL[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, w, h); fn?.(w, h); g.restore(); };
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, AT, AT);
  cell('water', '#f4f7f9', (w, h) => {
    g.fillStyle = '#2f7fc4';
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, h - 38 - 9 * Math.sin(x / w * Math.PI * 4));
    g.lineTo(w, h); g.fill();
    for (const o of [0, w / 2]) { t('ВОДА', o + 124, 52, 60, '#1c4f80', 800, 'center'); t('питьевая · 0,5 л', o + 124, 98, 25, '#33485a', 600, 'center'); }
  });
  cell('ration', '#cfc9ae', (w, h) => {
    g.fillStyle = '#e8752a'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
    t('ПАЁК', 26, 66, 74, '#2a2d22', 800); t('рагу с чечевицей', 28, 124, 31, '#3a3e30', 600); t('620 ккал · греется сам', 28, 164, 27, '#4d523f', 600);
    g.fillStyle = '#2a2d22'; for (let i = 0; i < 38; i++) g.fillRect(28 + i * 5, 192, i % 3 === 0 ? 3 : 2, 34);
    t('потяни', w - 24, 210, 26, '#b6501a', 700, 'right');
  });
  cell('air', '#eef2f4', (w, h) => { g.fillStyle = '#2f7fc4'; g.fillRect(0, 0, 16, h); t('ВОЗДУХ', 34, 44, 54, '#17324a', 800); t('30 минут · 200 бар', 35, 92, 28, '#33485a', 600); });
  cell('med', '#ffffff', (w, h) => { g.fillStyle = '#3f9d63'; g.fillRect(0, 0, w, 10); g.fillRect(16, 24, 34, 34); g.fillStyle = '#fff'; g.fillRect(29, 29, 8, 24); g.fillRect(21, 37, 24, 8); t('АПТЕЧКА', 62, 42, 36, '#1d3a29', 800); });
  cell('cell', '#22272c', (w, h) => { g.fillStyle = '#e8752a'; g.fillRect(0, 0, 12, h); t('БАТАРЕЯ', 28, 40, 40, '#f1f4f6', 800); t('карабин · 36', 28, 84, 28, '#b9c3cb', 600); });
  cell('box', '#f2c230', (w, h) => { t('ЯЩИК', w / 2, 36, 44, '#1b1e21', 800, 'center'); t('55 л · до 40 кг', w / 2, 74, 25, '#1b1e21', 600, 'center'); });
  cell('parcel', '#f7f7f4', (w, h) => {
    t('ПОСЫЛКА', 20, 42, 46, '#1b1e21', 800); g.fillStyle = '#1b1e21'; g.fillRect(20, 72, w - 40, 4);
    t('район «Купол»', 20, 104, 31, '#1b1e21', 700); t('лично в руки', 20, 144, 28, '#3f464d', 600);
    for (let i = 0; i < 54; i++) if ((i * 7) % 5 !== 1) g.fillRect(20 + i * 6, 176, (i * 3) % 4 + 1.5, 56);
  });
  cell('fragile', '#f7f7f4', (w, h) => { g.strokeStyle = '#b3261e'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#b3261e'; g.beginPath(); g.moveTo(34, 24); g.lineTo(78, 24); g.lineTo(72, 52); g.quadraticCurveTo(56, 66, 40, 52); g.fill(); g.fillRect(52, 58, 8, 22); g.fillRect(38, 80, 36, 8); });
  cell('up', '#f7f7f4', (w, h) => { g.strokeStyle = '#1b1e21'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#1b1e21'; for (const x of [36, 76]) { g.beginPath(); g.moveTo(x, 22); g.lineTo(x + 16, 46); g.lineTo(x - 16, 46); g.fill(); g.fillRect(x - 5, 44, 10, 32); } g.fillRect(20, 82, 72, 8); });
  cell('card', '#eef1f3', (w, h) => {
    g.fillStyle = '#e8752a'; g.fillRect(0, 0, w, 34); t('ПРОПУСК', 14, 19, 25, '#1b1e21', 800);
    g.fillStyle = '#c2cad1'; g.fillRect(14, 48, 70, 88); g.fillStyle = '#6c7882'; g.beginPath(); g.arc(49, 80, 17, 0, 7); g.fill(); g.beginPath(); g.ellipse(49, 130, 30, 26, 0, Math.PI, 0); g.fill();
    t('Купол', 98, 66, 28, '#1b1e21', 800); t('служебный', 98, 98, 22, '#46525c', 600); g.fillStyle = '#d2a75c'; g.fillRect(190, 110, 44, 34);
  });
  cell('chip', '#17402f', (w, h) => { g.fillStyle = '#101417'; g.fillRect(44, 18, 72, 58); t('КЛЮЧ', 80, 47, 24, '#e8eef2', 800, 'center'); g.fillStyle = '#d8b46a'; for (let i = 0; i < 9; i++) g.fillRect(12 + i * 16, 86, 9, 20); });
  cell('tester', '#07141a', (w, h) => {
    g.strokeStyle = '#1e4552'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 24); g.lineTo(w, i * 24); g.stroke(); }
    g.strokeStyle = '#7fe0ff'; g.lineWidth = 6; g.beginPath(); for (let x = 8; x < w - 8; x += 4) g.lineTo(x, 72 - 38 * Math.sin(x / 16) * Math.exp(-(((x - 100) / 70) ** 2))); g.stroke();
    t('ГОТОВ', w / 2, 184, 48, '#62e08a', 800, 'center'); t('щуп к детали', w / 2, 222, 24, '#9fc6d3', 600, 'center');
  });
  cell('canteen', '#e8752a', (w, h) => { t('ФЛЯГА', w / 2, 36, 46, '#1b1e21', 800, 'center'); t('1,5 л', w / 2, 74, 28, '#1b1e21', 700, 'center'); });
  cell('ingot', '#ffffff', (w, h) => { g.globalAlpha = 0.55; t('КУПОЛ 6 кг', w / 2, h / 2, 40, '#22262a', 800, 'center'); g.globalAlpha = 1; });
  cell('pack', '#0a1114', (w, h) => { t('32 л', w / 2, 34, 40, '#7fe0ff', 800, 'center'); g.fillStyle = '#7fe0ff'; g.fillRect(18, 64, 70, 14); g.fillStyle = '#27424c'; g.fillRect(88, 64, 38, 14); });
  cell('pistol', '#22272c', (w, h) => t('Купол П-9', w / 2, h / 2, 28, '#c9d2d9', 700, 'center'));
  for (const [id, [word, , ink]] of Object.entries(DRINK)) cell(`can_${id}`, '#f4f7f9', (w, h) => {
    let px = 46; do g.font = `800 ${px}px ${FONT}`; while (g.measureText(word).width > w - 10 && --px > 20);
    t(word, w / 2, h / 2 + 2, px, ink, 800, 'center');
  });
}

function theAtlas() {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = c.height = AT;
  drawAtlas(c.getContext('2d', {willReadFrequently: true}));
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  atlas.flipY = true;
  return atlas;
}
/** The uv rectangle [u0, v0, u1, v1] of a cell. */
const uvOf = ([x, y, w, h]) => [x / AT, 1 - (y + h) / AT, (x + w) / AT, 1 - y / AT];
/** A cell with a name written now (module names and the like): two lines, 256 × 64. */
export function nameCell(a, b = '', accent = '#e8752a') {
  const key = `${a}|${b}|${accent}`;
  let i = NAMES.get(key);
  if (i == null) {
    i = NAMES.size % 16;
    NAMES.set(key, i);
    const g = theAtlas().image.getContext('2d', {willReadFrequently: true});
    const x = (i % 4) * 256, y = 768 + Math.floor(i / 4) * 64;
    g.fillStyle = '#eef1f3'; g.fillRect(x, y, 256, 64); g.fillStyle = accent; g.fillRect(x, y, 10, 64);
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#1b1e21';
    let px = 30; do { g.font = `800 ${px}px ${FONT}`; px--; } while (g.measureText(a).width > 228 && px > 12);
    g.fillText(a, x + 20, y + (b ? 24 : 33));
    if (b) { g.font = `600 20px ${FONT}`; g.fillStyle = '#46525c'; g.fillText(b, x + 20, y + 49); }
    atlas.needsUpdate = true;
  }
  return [(i % 4) * 256 + 1, 768 + Math.floor(i / 4) * 64 + 1, 254, 62];
}

// ---------- the materials ----------

const RIM = `
  { // the thing under the dot: a light along its edges and a little over all of it
    float hiF = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0), 2.0);
    totalEmissiveRadiance += uHi * (vec3(1.0, 0.72, 0.42) * (0.055 + 0.55 * hiF) + diffuseColor.rgb * 0.22);
  }`;
/** The one surface of all solid things (and of the gloves): colour by vertex, `aM` = roughness, metalness, glow. */
export function solidMaterial({map = theAtlas(), extra = null, key = ''} = {}) {
  const m = new THREE.MeshStandardMaterial({vertexColors: true, map, roughness: 1, metalness: 1});
  m.userData.uHi = {value: 0};
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHi = m.userData.uHi;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM;\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;\nuniform float uHi;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vM.z;${RIM}`);
    dimAll(sh); // in a room whose light is off only the lamps that still burn light a thing
    extra?.(sh, m);
  };
  m.customProgramCacheKey = () => (extra ? 'thing-solid' + key : 'thing-solid'); // the same code, the same program
  return m;
}
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const solid = solidMaterial(), hi = solidMaterial();
  hi.userData.uHi.value = 1;
  const glass = new THREE.MeshStandardMaterial({color: 0xcfe6f2, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.24, depthWrite: false});
  glass.onBeforeCompile = (sh) => dimAll(sh); glass.customProgramCacheKey = () => 'thing-glass';
  MAT = {solid, hi, glass};
  return MAT;
}
/** Water cut by the horizon: `userData.plane` is the surface in the vessel's own frame (normal, height). */
const WATER = 0x6fc3ea, TEA = 0x8a4413;
function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({color: WATER, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide});
  m.userData.plane = {value: new THREE.Vector4(0, 1, 0, 0)};
  m.userData.top = {value: new THREE.Color(0.75, 0.92, 1.0)};
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPlane = m.userData.plane; sh.uniforms.uTop = m.userData.top;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uPlane;\nvarying float vCut;\nvarying vec3 vUpV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = dot(position, uPlane.xyz) - uPlane.w;\nvUpV = normalize(normalMatrix * uPlane.xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTop;\nvarying float vCut;\nvarying vec3 vUpV;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCut > 0.0) discard;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (!gl_FrontFacing) { normal = normalize(vUpV); diffuseColor.rgb = mix(diffuseColor.rgb, uTop, 0.5); diffuseColor.a = 0.7; }');
    dimAll(sh);
  };
  m.customProgramCacheKey = () => 'thing-water';
  return m;
}

// ---------- shapes ----------

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const tmpC = new THREE.Color(), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E4 = new THREE.Euler();

/** A box with a bevel `b` on every edge; the normals bend only over the bevel. */
export function bbox(w, h, d, b = 0.004) {
  const H = [w / 2, h / 2, d / 2];
  b = Math.min(b, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
  const pos = [], nor = [], idx = [];
  const at = (s, a) => s * 3 + a;
  for (let s = 0; s < 8; s++) for (let a = 0; a < 3; a++) {
    for (let k = 0; k < 3; k++) { const sg = (s >> k) & 1 ? 1 : -1; pos.push(sg * (k === a ? H[k] : H[k] - b)); nor.push(k === a ? sg : 0); }
  }
  const tri = (i, j, k) => {
    const p = (n) => [pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]];
    const A = p(i), B = p(j), C = p(k);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const c = [A[0] + B[0] + C[0], A[1] + B[1] + C[1], A[2] + B[2] + C[2]];
    // Out from the middle, measured against the box's own size.
    const out = n[0] * c[0] / (H[0] * H[0]) + n[1] * c[1] / (H[1] * H[1]) + n[2] * c[2] / (H[2] * H[2]);
    if (out > 0) idx.push(i, j, k); else idx.push(i, k, j);
  };
  const quad = (a, b2, c, d2) => { tri(a, b2, c); tri(a, c, d2); };
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const sg of [0, 1]) {
      const s = (x, y) => (sg << a) | (x << u) | (y << v);
      quad(at(s(0, 0), a), at(s(1, 0), a), at(s(1, 1), a), at(s(0, 1), a));
    }
    // The edges along axis a, between the faces u and v.
    for (const su of [0, 1]) for (const sv of [0, 1]) {
      const s = (x) => (x << a) | (su << u) | (sv << v);
      quad(at(s(0), u), at(s(1), u), at(s(1), v), at(s(0), v));
    }
  }
  for (let s = 0; s < 8; s++) tri(at(s, 0), at(s, 1), at(s, 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(48), 2));
  g.setIndex(idx);
  return g;
}

/** A turned body: `prof` = [[r, y], …] from the underside up and round; long flats keep their normal, bevels bend it. */
export function lathe(prof, seg = 28, a0 = 0, a1 = Math.PI * 2) {
  const N = [];
  for (let i = 0; i + 1 < prof.length; i++) {
    const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1e-9;
    N.push([dy / l, -dr / l, l]);
  }
  const rows = []; // [r, y, nr, ny]
  const strips = [];
  for (let i = 0; i < N.length; i++) {
    const join = (j) => {
      const o = N[j];
      if (!o || o[0] * N[i][0] + o[1] * N[i][1] < 0.3) return N[i];
      const x = o[0] * o[2] + N[i][0] * N[i][2], y = o[1] * o[2] + N[i][1] * N[i][2], l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
    const a = join(i - 1), b = join(i + 1);
    strips.push([rows.length, rows.length + 1]);
    rows.push([prof[i][0], prof[i][1], a[0], a[1]], [prof[i + 1][0], prof[i + 1][1], b[0], b[1]]);
  }
  const pos = [], nor = [], uv = [], idx = [];
  const yMax = Math.max(...prof.map((p) => p[1])), yMin = Math.min(...prof.map((p) => p[1]));
  for (const [r, y, nr, ny] of rows) {
    for (let j = 0; j <= seg; j++) {
      const a = a0 + (a1 - a0) * j / seg, c = Math.cos(a), s = Math.sin(a);
      pos.push(r * c, y, r * s); nor.push(nr * c, ny, nr * s); uv.push(j / seg, (y - yMin) / (yMax - yMin || 1));
    }
  }
  const W = seg + 1;
  for (const [p, q] of strips) for (let j = 0; j < seg; j++) {
    const A = p * W + j, B = q * W + j;
    if (rows[p][0] > 1e-6) idx.push(A, B + 1, A + 1);
    if (rows[q][0] > 1e-6) idx.push(A, B, B + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/** A cylinder with bevelled rims, standing on y = 0. */
export const cyl = (r, h, b = 0.002, seg = 24) => lathe([[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b, h], [0, h]], seg);
/** A ring (washer) round the y axis. */
export const ring = (r0, r1, h, b = 0.0015, seg = 28) => lathe([[r0, b], [r0 + b, 0], [r1 - b, 0], [r1, b], [r1, h - b], [r1 - b, h], [r0 + b, h], [r0, h - b], [r0, b]], seg);
/** A round bar along points. */
export const tube = (pts, r, n = 14, seg = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3), closed), n, r, seg, closed);
/** An outline (x, y) pulled along z by `d`, bevelled. */
export function extr(pts, d, b = 0.0015, holes = []) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, {depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, steps: 1, curveSegments: 10});
  g.translate(0, 0, b - d / 2);
  return g;
}

/** Collects painted pieces and merges them into one geometry. */
export class Kit {
  constructor() { this.list = []; }
  /** `paint` from P (or {c, r, m, g}); `tr` = {p, r (Euler), s}; `cell` puts an atlas cell on the piece's uv. */
  add(geo, paint, tr = null, cell = null) {
    if (tr) {
      Q4.setFromEuler(E4.set(...(tr.r ?? [0, 0, 0])));
      const s = tr.s ?? [1, 1, 1];
      geo.applyMatrix4(M4.compose(V3(tr.p ?? [0, 0, 0]), Q4, V3(s)));
    }
    const n = geo.attributes.position.count;
    tmpC.set(paint.c ?? 0xffffff);
    const col = new Float32Array(n * 3), am = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const R = cell ? uvOf(cell) : null, W = uvOf([2, 2, 4, 4]), old = geo.attributes.uv;
    for (let i = 0; i < n; i++) {
      col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
      am[i * 3] = paint.r ?? 0.6; am[i * 3 + 1] = paint.m ?? 0; am[i * 3 + 2] = paint.g ?? 0;
      uv[i * 2] = R ? R[0] + old.getX(i) * (R[2] - R[0]) : (W[0] + W[2]) / 2;
      uv[i * 2 + 1] = R ? R[1] + old.getY(i) * (R[3] - R[1]) : (W[1] + W[3]) / 2;
    }
    if (!geo.index) geo.setIndex([...Array(n).keys()]);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal'].includes(k)) geo.deleteAttribute(k);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aM', new THREE.BufferAttribute(am, 3));
    geo.morphAttributes = {};
    this.list.push(geo);
    return geo;
  }
  /** A flat label facing +z (turn it by `tr.r`). */
  label(cell, w, h, tr, paint = {c: 0xffffff, r: 0.55}) { return this.add(new THREE.PlaneGeometry(w, h), paint, tr, cell); }
  /** A label round a turned body, `turns` of the circle wide, its middle at +z. */
  wrap(cell, r, y0, y1, part = 1, paint = {c: 0xffffff, r: 0.5}, at = Math.PI / 2) {
    // The angle runs against the reading direction as seen from outside: mirror u.
    const g = lathe([[r, y0], [r, y1]], Math.max(6, Math.round(32 * part)), at - Math.PI * part, at + Math.PI * part);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    return this.add(g, paint, null, cell);
  }
  merge() { const g = mergeGeometries(this.list, false); this.list.forEach((x) => x.dispose()); this.list = []; g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
  /** Turn and move everything added so far. */
  all(tr) { Q4.setFromEuler(E4.set(...(tr.r ?? [0, 0, 0]))); const m = new THREE.Matrix4().compose(V3(tr.p ?? [0, 0, 0]), Q4, V3(tr.s ?? [1, 1, 1])); for (const g of this.list) g.applyMatrix4(m); return this; }
}

// ---------- the kinds ----------

const PI = Math.PI;
/** The colour of a raw good or a metal: ore veins, ingots. */
const GOOD = {ice: 0xa9dcf5, ore_fe: 0xb0603c, ore_ti: 0x8f97a6, ore_cu: 0x4fae8c, ore_li: 0xe6d3ea, crystal: 0xb47bff, metal: 0xc3cad1, alloy: 0x9fb3d6, iron: 0xaab1b8, steel: 0xb9c1c9, copper: 0xd08050, titan: 0xa3aec0, gold: 0xe0b34e};
const METAL_OF = {ore_fe: 'iron', ore_cu: 'copper', ore_ti: 'titan', ore_li: 'metal', ice: 'metal', crystal: 'gold'};

/** Which drawing a «деталь» gets, from its `data.look` or its name. */
export function partLook(d = {}) {
  if (d.look) return d.look;
  const n = `${d.name ?? ''} ${d.good ?? ''}`.toLowerCase();
  const T = [['уплотн', 'ring'], ['прокл', 'ring'], ['кольц', 'ring'], ['крыльч', 'impeller'], ['ротор', 'impeller'], ['турбин', 'impeller'], ['плат', 'board'], ['датчик', 'board'], ['контрол', 'board'], ['клапан', 'valve'], ['вентил', 'valve'], ['подшип', 'bearing'], ['корпус', 'case'], ['кожух', 'case'], ['фильтр', 'cartridge'], ['картридж', 'cartridge'], ['обмотк', 'coil'], ['катушк', 'coil'], ['ствол', 'barrel'], ['труб', 'barrel'], ['шестер', 'gear'], ['колес', 'gear'], ['пруж', 'spring'], ['пластин', 'plate'], ['лист', 'plate']];
  return T.find(([w]) => n.includes(w))?.[1] ?? 'gear';
}
/** A number out of the core's id ("t12" → 12). */
const num = (id) => parseInt(String(id ?? 0).replace(/\D/g, ""), 10) || 0;
/** A can once drunk from is open for ever, though it was filled again at a tap (an emptied one is called «Банка»). */
export const canOpen = (d) => (d.ml ?? 500) < (d.ml_max ?? 500) || d.name === 'Банка';
/** Copies with the same key share their geometry. */
function keyOf(kind, d) {
  if (kind === 'battery') return `battery:${Math.max(0, Math.min(4, Math.round((d.charge ?? 100) / 25)))}`;
  if (kind === 'chunk') return `chunk:${d.good ?? 'ore_fe'}:${num(d.id) % 3}`;
  if (kind === 'ingot') return `ingot:${d.good ?? 'metal'}`;
  if (kind === 'part') return `part:${partLook(d)}`;
  if (kind === 'module') return `module:${d.name ?? 'Модуль'}`;
  if (kind === 'parcel') return `parcel:${num(d.id) % 2}`;
  if (kind === 'can') return `can:${d.good in DRINK ? d.good : 'tonic'}:${canOpen(d) ? 'open' : 'shut'}`;
  return kind;
}

/** Noise for the rocks: three octaves of value noise. */
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t);
  const u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash3(X + i, Y + j, Z + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

function gearShape(r0, r1, n) {
  const p = [];
  for (let i = 0; i < n; i++) for (const [k, r] of [[0, r0], [0.18, r1], [0.5, r1], [0.68, r0]]) { const a = (i + k) / n * PI * 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return p;
}
const circle = (r, n = 20, cx = 0, cy = 0) => Array.from({length: n}, (_, i) => [cx + Math.cos(-i / n * PI * 2) * r, cy + Math.sin(-i / n * PI * 2) * r]);

/**
 * A can of a drink, half a litre, its label's middle at +z: in the hand, and (`low`)
 * one of those that stand on a machine's shelves (vending.mjs), lit there by `g`.
 */
export function canOf(good, {low = false, open = false, g = 0} = {}) {
  const k = new Kit(), id = good in DRINK ? good : 'tonic', [, c, ink] = DRINK[id], seg = low ? 14 : 32;
  const tin = {...P.steel, c: 0xc6ccd1, r: 0.34, m: low ? 0.4 : 0.85, g: g * 0.6}, paint = {c, r: 0.34, m: 0.18, g}, white = {c: 0xf4f7f9, r: 0.4, g};
  // On a shelf it is straight down to its foot: it covers the can of the model there.
  k.add(lathe([...(low ? [[0.0327, 0], [0.0335, 0.0008]] : [[0, 0.005], [0.0213, 0.0025], [0.0246, 0], [0.0272, 0.0012], [0.0321, 0.0062], [0.0335, 0.0105]]), [0.0335, 0.1465], [0.0327, 0.1500], [0.0288, 0.1535]], seg), paint);
  k.add(lathe(low ? [[0.0288, 0.1535], [0.0288, 0.158], [0.0262, 0.158], [0.0258, 0.1545], [0, 0.1545]] : [[0.0288, 0.1535], [0.0277, 0.1526], [0.0277, 0.1535], [0.0290, 0.1547], [0.0290, 0.1568], [0.0280, 0.1580], [0.0268, 0.1572], [0.0260, 0.1524], [0.0238, 0.1520], [0, 0.1528]], seg), tin);
  // A white belt with the name before and behind, a thin line over and under.
  k.add(lathe([[0.0335, 0.0640], [0.0338, 0.0643], [0.0338, 0.0937], [0.0335, 0.0940]], seg), white);
  for (const at of low ? [PI / 2] : [PI / 2, -PI / 2]) k.wrap(CELL[`can_${id}`], 0.0342, 0.0678, 0.0902, 0.34, white, at);
  for (const y of low ? [] : [0.0615, 0.0949]) k.add(lathe([[0.0335, y], [0.0338, y + 0.0003], [0.0338, y + 0.0013], [0.0335, y + 0.0016]], seg), {...white, c: ink});
  if (low) return k;
  // The mouth is at −x: a line round the leaf, and the hole when it is pushed in.
  k.add(ring(0.0066, 0.0074, 0.0007, 0.0002, 22), {...tin, r: 0.5}, {p: [-0.0142, 0.1523, 0], s: [1, 1, 1.2]});
  if (open) k.add(cyl(0.0067, 0.0009, 0.0002, 22), {c: 0x0a0c0d, r: 0.95}, {p: [-0.0142, 0.1523, 0], s: [1, 1, 1.2]});
  k.add(cyl(0.0027, 0.0022, 0.0006, 12), tin, {p: [0, 0.1522, 0]});
  return k;
}

const BUILD = {
  can(k, d, key) {
    const [, good, state] = key.split(':'), C = new Kit(), ear = [];
    k.list.push(...canOf(good, {open: state === 'open'}).list);
    // The ring of its lid lies over the rivet to +x and is lifted at a drink.
    for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI; ear.push([0.0086 + Math.cos(a) * 0.0118, Math.sin(a) * 0.0082]); }
    C.add(extr(ear, 0.0015, 0.0004, [circle(0.0052, 16, 0.0126)]), {...P.steel, r: 0.3}, {r: [-PI / 2, 0, 0], p: [0, 0.0008, 0]});
    return {size: [0.067, 0.158, 0.067], cap: {geo: C.merge(), p: [0, 0.1544, 0], sip: true, turn: 1.05}};
  },
  bottle(k) {
    k.add(lathe([[0.0125, 0.186], [0.0168, 0.187], [0.0168, 0.191], [0.0125, 0.192]], 20), P.orange);
    // The cap on its hinge: open at a tap; one drinks through its spout.
    const C = new Kit();
    C.add(cyl(0.0165, 0.019, 0.0022, 20), P.orange);
    for (let i = 0; i < 20; i++) C.add(bbox(0.0014, 0.0125, 0.0014, 0.0003), P.orange, {p: [Math.cos(i / 20 * 2 * PI) * 0.0166, 0.008, Math.sin(i / 20 * 2 * PI) * 0.0166], r: [0, -i / 20 * 2 * PI, 0]});
    C.add(lathe([[0.0072, 0.018], [0.0072, 0.025], [0.0055, 0.028], [0.0060, 0.033], [0.0042, 0.035], [0, 0.035]], 16), P.white);
    C.all({p: [0.0175, 0, 0]});
    k.add(bbox(0.0045, 0.008, 0.011, 0.0012), P.orange, {p: [-0.0172, 0.1915, 0]});
    k.wrap(CELL.water, 0.0347, 0.070, 0.117, 1);
    return {
      size: [0.07, 0.228, 0.07], cap: {geo: C.merge(), p: [-0.0175, 0.1935, 0]},
      glass: lathe([[0, 0.006], [0.02, 0.004], [0.026, 0], [0.0325, 0.004], [0.0345, 0.012], [0.0345, 0.052], [0.0325, 0.057], [0.0325, 0.061], [0.0345, 0.066], [0.0345, 0.121], [0.0325, 0.126], [0.0325, 0.13], [0.0345, 0.135], [0.0335, 0.146], [0.028, 0.164], [0.019, 0.18], [0.0145, 0.187], [0.0145, 0.194]], 28),
      water: {geo: lathe([[0, 0.007], [0.024, 0.004], [0.032, 0.012], [0.032, 0.14], [0.026, 0.163], [0.013, 0.184], [0, 0.186]], 24), y0: 0.004, y1: 0.176, r: 0.031, ml: 500},
    };
  },
  canteen(k) {
    const S = [1, 1, 0.62];
    k.add(lathe([[0, 0], [0.06, 0], [0.071, 0.006], [0.075, 0.018], [0.075, 0.168], [0.069, 0.188], [0.05, 0.205], [0.03, 0.2125], [0, 0.214]], 32), {...P.steel, r: 0.36}, {s: S});
    // The neck, open above; the cap is a flip-top on a pin behind it.
    k.add(lathe([[0.0245, 0.2075], [0.0215, 0.213], [0.0205, 0.219], [0.0205, 0.2305], [0.0195, 0.232], [0.0178, 0.232], [0.0168, 0.2305], [0.0168, 0.216]], 24), {...P.steel, r: 0.3}); k.add(cyl(0.0169, 0.001, 0.0002, 20), P.dark, {p: [0, 0.2158, 0]});
    k.add(ring(0.0203, 0.0245, 0.005, 0.0012, 24), P.graph, {p: [0, 0.2185, 0]}); k.add(cyl(0.0021, 0.026, 0.0005, 10), P.steel, {p: [-0.029, 0.2265, -0.013], r: [PI / 2, 0, 0]});
    for (const s of [-1, 1]) k.add(bbox(0.0125, 0.0125, 0.004, 0.0012), P.graph, {p: [-0.0262, 0.2225, s * 0.0105]});
    // The cover: cloth with a bound edge above and below, a window in front.
    k.add(lathe([[0.0755, 0.026], [0.0785, 0.028], [0.079, 0.034], [0.079, 0.15], [0.0785, 0.156], [0.0755, 0.158]], 32), P.fabric, {s: S});
    for (const y of [0.028, 0.15]) k.add(lathe([[0.0785, y], [0.0805, y + 0.001], [0.0805, y + 0.007], [0.0785, y + 0.008]], 32), P.strap, {s: S});
    k.add(bbox(0.026, 0.106, 0.006, 0.0025), P.dark, {p: [0.03, 0.09, 0.0455], r: [0, 0.18, 0]});
    k.add(bbox(0.013, 0.092, 0.003, 0.001), P.off, {p: [0.0305, 0.09, 0.0484], r: [0, 0.18, 0]});
    k.label(CELL.canteen, 0.056, 0.021, {p: [-0.022, 0.116, 0.0484], r: [0, -0.13, 0]});
    const C = new Kit();
    C.add(cyl(0.0265, 0.026, 0.003, 24), P.orange); C.add(cyl(0.0166, 0.006, 0.001, 20), P.rubber, {p: [0, -0.0055, 0]});
    for (let i = 0; i < 18; i++) if (i !== 9) C.add(bbox(0.0022, 0.017, 0.0022, 0.0005), P.orange, {p: [Math.cos(i / 18 * 2 * PI) * 0.0266, 0.013, Math.sin(i / 18 * 2 * PI) * 0.0266], r: [0, -i / 18 * 2 * PI, 0]});
    C.add(bbox(0.012, 0.0055, 0.018, 0.002), P.graph, {p: [0.031, 0.0055, 0]}); C.add(bbox(0.007, 0.008, 0.016, 0.0018), P.orange, {p: [-0.0275, 0.004, 0]});
    C.all({p: [0.029, 0, 0]});
    for (const s of [-1, 1]) k.add(tube([[s * 0.077, 0.15, 0], [s * 0.088, 0.164, 0], [s * 0.084, 0.178, 0], [s * 0.071, 0.182, 0]], 0.003, 10, 7), P.steel);
    return {size: [0.17, 0.252, 0.1], cap: {geo: C.merge(), p: [-0.029, 0.2265, 0], sip: true}, gauge: {p: [0.0305, 0.044, 0.0502], r: [0, 0.18, 0], w: 0.009, h: 0.092, ml: 1500}};
  },
  cup(k) {
    k.add(lathe([[0, 0.003], [0.026, 0.003], [0.028, 0], [0.033, 0], [0.0365, 0.004], [0.039, 0.016], [0.0415, 0.05], [0.0425, 0.086], [0.0425, 0.0905]], 32), P.cream);
    k.add(lathe([[0.0425, 0.0905], [0.042, 0.0938], [0.0408, 0.0948], [0.0396, 0.0938], [0.0392, 0.0905]], 32), P.orange);
    k.add(lathe([[0.0392, 0.0905], [0.0385, 0.05], [0.036, 0.016], [0.033, 0.008], [0, 0.007]], 32), P.cream);
    k.add(tube([[0.040, 0.078, 0], [0.056, 0.08, 0], [0.069, 0.066, 0], [0.069, 0.044, 0], [0.056, 0.028, 0], [0.038, 0.027, 0]], 0.0052, 20, 9), P.cream, {s: [1, 1, 1.25]});
    return {size: [0.114, 0.095, 0.086], water: {geo: lathe([[0, 0.008], [0.032, 0.009], [0.0355, 0.017], [0.038, 0.05], [0.0387, 0.088], [0, 0.088]], 28), y0: 0.008, y1: 0.084, r: 0.037, ml: 300}};
  },
  ration(k) {
    // A tray of three dishes under a film with the label; the hands peel the film and take the bar (hands/uses.mjs).
    const O = P.olive, I = {c: 0x6b7159, r: 0.6}, lid = new Kit(), bite = new Kit();
    k.add(bbox(0.152, 0.006, 0.102, 0.0025), O, {p: [0, 0.003, 0]}); k.add(bbox(0.146, 0.002, 0.096, 0.0008), I, {p: [0, 0.0068, 0]});
    for (const s of [-1, 1]) {
      k.add(bbox(0.158, 0.033, 0.006, 0.0025), O, {p: [0, 0.0175, s * 0.051]}); k.add(bbox(0.006, 0.033, 0.108, 0.0025), O, {p: [s * 0.076, 0.0175, 0]});
      k.add(bbox(0.172, 0.004, 0.0125, 0.0015), P.foil, {p: [0, 0.0342, s * 0.0545]}); k.add(bbox(0.0125, 0.004, 0.122, 0.0015), P.foil, {p: [s * 0.0798, 0.0342, 0]});
      k.add(bbox(0.1, 0.02, 0.004, 0.002), {...O, c: 0x5d634b}, {p: [0, 0.016, s * 0.0535]});
    }
    k.add(bbox(0.004, 0.024, 0.098, 0.0012), O, {p: [-0.012, 0.018, 0]}); k.add(bbox(0.086, 0.024, 0.004, 0.0012), O, {p: [0.032, 0.018, 0.004]});
    // Stew with pieces in it, green peas, two bars of bread.
    k.add(bbox(0.080, 0.014, 0.044, 0.005), {c: 0x8a4422, r: 0.38}, {p: [0.031, 0.0145, -0.0215]});
    for (let i = 0; i < 9; i++) k.add(bbox(0.011, 0.008, 0.010, 0.0025), i % 3 ? {c: 0x6d3218, r: 0.5} : {c: 0xc9772f, r: 0.5}, {p: [0.001 + (i % 5) * 0.0145, 0.0225, -0.034 + (i * 7 % 4) * 0.0085], r: [0.2, i * 1.3, 0.1]});
    for (let i = 0; i < 32; i++) k.add(cyl(0.0043, 0.0076, 0.0028, 8), {c: i % 4 ? 0x6f9f3a : 0x86b548, r: 0.45}, {p: [-0.003 + (i % 8) * 0.0098 + (i >> 3) % 2 * 0.004, 0.0105 + (i * 5 % 3) * 0.0016, 0.0125 + (i >> 3) * 0.0097]});
    const B = {c: 0xc08a4c, r: 0.8}, bar = (kk, x) => { kk.add(bbox(0.026, 0.017, 0.084, 0.0055), B, {p: [x, 0.0175, 0]}); for (let i = 0; i < 4; i++) kk.add(bbox(0.018, 0.0022, 0.004, 0.0009), {c: 0x8d5a28, r: 0.85}, {p: [x, 0.0262, -0.027 + i * 0.018], r: [0, 0.5, 0]}); };
    bar(k, -0.0585); bar(bite, 0);
    // The film turns about its far edge; the tab to pull is at the near left corner.
    lid.add(bbox(0.170, 0.0016, 0.120, 0.0007), P.foil, {p: [0, 0.0008, 0.060]});
    lid.label(CELL.ration, 0.146, 0.0975, {p: [0.001, 0.0022, 0.060], r: [-PI / 2, 0, 0]});
    lid.add(bbox(0.020, 0.0022, 0.028, 0.001), P.orange, {p: [-0.062, 0.0005, 0.121], r: [0.10, 0, 0]});
    return {size: [0.18, 0.04, 0.124], lid: {geo: lid.merge(), p: [0, 0.0366, -0.060]}, bite: {geo: bite.merge(), p: [-0.0285, 0, 0]}};
  },
  air(k) {
    k.add(lathe([[0, 0], [0.034, 0], [0.048, 0.006], [0.0545, 0.02], [0.0555, 0.034], [0.0555, 0.2], [0.053, 0.219], [0.043, 0.237], [0.026, 0.247], [0.018, 0.249], [0.018, 0.255], [0, 0.255]], 32), P.white);
    k.add(lathe([[0.0555, 0.018], [0.0575, 0.02], [0.0575, 0.034], [0.0555, 0.036]], 32), P.rubber);
    k.add(lathe([[0.0553, 0.176], [0.0562, 0.177], [0.0562, 0.197], [0.0553, 0.198]], 32), P.blue);
    k.wrap(CELL.air, 0.0561, 0.082, 0.146, 0.44);
    k.add(bbox(0.036, 0.034, 0.036, 0.004), P.steel, {p: [0, 0.27, 0]});
    k.add(cyl(0.019, 0.02, 0.003, 18), P.orange, {p: [0.016, 0.27, 0], r: [0, 0, -PI / 2]});
    for (let i = 0; i < 8; i++) k.add(bbox(0.016, 0.004, 0.004, 0.001), P.orange, {p: [0.027, 0.27 + Math.sin(i / 8 * 2 * PI) * 0.0185, Math.cos(i / 8 * 2 * PI) * 0.0185]});
    k.add(cyl(0.009, 0.014, 0.0015, 16), P.brass, {p: [-0.016, 0.27, 0], r: [0, 0, PI / 2]});
    k.add(cyl(0.0125, 0.01, 0.002, 20), P.dark, {p: [0, 0.27, 0.016], r: [PI / 2, 0, 0]});
    k.add(cyl(0.0098, 0.0015, 0.0004, 20), P.cyan, {p: [0, 0.27, 0.0255], r: [PI / 2, 0, 0]});
    k.add(tube([[-0.02, 0.284, 0], [-0.02, 0.312, 0], [0, 0.32, 0], [0.02, 0.312, 0], [0.02, 0.284, 0]], 0.0036, 18, 8), P.graph);
    return {size: [0.115, 0.322, 0.115]};
  },
  medpen(k) {
    // Lies along x: the needle end at −x under a green cap.
    k.add(lathe([[0, 0], [0.0095, 0], [0.0118, 0.003], [0.0118, 0.04], [0.013, 0.043], [0.013, 0.112], [0.0115, 0.116], [0.0115, 0.138], [0.0095, 0.142], [0, 0.142]], 24), P.white, {p: [0.062, 0.0135, 0], r: [0, 0, PI / 2]});
    k.add(lathe([[0, 0], [0.0085, 0], [0.0122, 0.004], [0.0132, 0.012], [0.0132, 0.034], [0.0118, 0.036]], 24), P.green, {p: [-0.08, 0.0135, 0], r: [0, 0, -PI / 2]});
    k.add(cyl(0.0078, 0.012, 0.0015, 18), P.orange, {p: [0.062, 0.0135, 0], r: [0, 0, -PI / 2]});
    k.label(CELL.med, 0.06, 0.0168, {p: [0.012, 0.0268, 0.0012], r: [-PI / 2, 0, 0]});
    k.add(bbox(0.05, 0.0035, 0.004, 0.0012), P.steel, {p: [0.036, 0.0262, -0.009], r: [0, 0, 0.02]});
    return {size: [0.16, 0.028, 0.028]};
  },
  battery(k, d, key) {
    const lit = Number(key.split(':')[1] ?? 4);
    k.add(bbox(0.13, 0.036, 0.062, 0.005), P.graph, {p: [0, 0.019, 0]});
    for (const s of [-1, 1]) k.add(bbox(0.018, 0.04, 0.066, 0.005), P.orange, {p: [s * 0.055, 0.02, 0]});
    k.label(CELL.cell, 0.058, 0.029, {p: [-0.006, 0.0373, 0.008], r: [-PI / 2, 0, 0]});
    for (let i = 0; i < 4; i++) k.add(bbox(0.009, 0.002, 0.005, 0.0008), i < lit ? (lit > 1 ? P.on : P.amber) : P.off, {p: [-0.021 + i * 0.0125, 0.0375, -0.018]});
    for (const z of [-0.014, 0, 0.014]) k.add(bbox(0.004, 0.012, 0.008, 0.001), P.brass, {p: [0.0655, 0.02, z]});
    return {size: [0.135, 0.04, 0.066]};
  },
  backpack(k) {
    const F = P.fabric, D = {c: 0x37404a, r: 0.92};
    k.add(bbox(0.32, 0.4, 0.15, 0.045), F, {p: [0, 0.205, 0]});
    k.add(bbox(0.33, 0.075, 0.175, 0.03), D, {p: [0, 0.415, 0.004], r: [0.06, 0, 0]});
    k.add(bbox(0.305, 0.14, 0.03, 0.012), D, {p: [0, 0.355, 0.083], r: [0.05, 0, 0]});
    k.add(bbox(0.235, 0.165, 0.05, 0.02), D, {p: [0, 0.125, 0.09]});
    k.add(bbox(0.215, 0.02, 0.012, 0.005), P.strap, {p: [0, 0.196, 0.112]});
    for (const s of [-1, 1]) {
      k.add(bbox(0.05, 0.19, 0.1, 0.02), D, {p: [s * 0.17, 0.125, 0.006]});
      k.add(bbox(0.022, 0.3, 0.006, 0.0025), P.strap, {p: [s * 0.095, 0.3, 0.1], r: [0.02, 0, 0]});
      k.add(bbox(0.032, 0.024, 0.012, 0.004), P.orange, {p: [s * 0.095, 0.262, 0.107]});
      k.add(tube([[s * 0.075, 0.4, -0.07], [s * 0.09, 0.37, -0.118], [s * 0.105, 0.22, -0.125], [s * 0.115, 0.07, -0.085]], 0.013, 18, 9), P.strap, {s: [1, 1, 1]});
      k.add(bbox(0.016, 0.02, 0.016, 0.004), P.steel, {p: [s * 0.108, 0.14, -0.118]});
    }
    k.add(tube([[-0.05, 0.445, -0.045], [-0.035, 0.478, -0.045], [0.035, 0.478, -0.045], [0.05, 0.445, -0.045]], 0.0085, 16, 9), P.strap);
    k.add(bbox(0.3, 0.012, 0.13, 0.005), P.rubber, {p: [0, 0.006, 0]});
    k.add(bbox(0.07, 0.048, 0.006, 0.0025), P.dark, {p: [0.085, 0.415, 0.0935], r: [0.06, 0, 0]});
    k.label(CELL.pack, 0.062, 0.041, {p: [0.085, 0.4151, 0.0968], r: [0.06, 0, 0]}, {c: 0xffffff, r: 0.3, g: 1.1});
    return {size: [0.38, 0.485, 0.27]};
  },
  handbox(k) {
    const B = {c: 0x5c6771, r: 0.55, m: 0.05}, D = {c: 0x3a434b, r: 0.6};
    // A hollow body and a lid on a hinge at its far edge (hands/box.mjs opens it).
    const I = {c: 0x8a959e, r: 0.7, m: 0.02}, lid = new Kit();
    k.add(bbox(0.5, 0.016, 0.34, 0.006), B, {p: [0, 0.0155, 0]}); k.add(bbox(0.466, 0.004, 0.306, 0.0015), I, {p: [0, 0.0235, 0]});
    for (const s of [-1, 1]) {
      k.add(bbox(0.016, 0.262, 0.34, 0.006), B, {p: [s * 0.242, 0.139, 0]}); k.add(bbox(0.5, 0.262, 0.016, 0.006), B, {p: [0, 0.139, s * 0.162]});
      k.add(bbox(0.0025, 0.24, 0.306, 0.001), I, {p: [s * 0.2328, 0.144, 0]}); k.add(bbox(0.466, 0.24, 0.0025, 0.001), I, {p: [0, 0.144, s * 0.1528]});
      k.add(bbox(0.05, 0.02, 0.016, 0.004), P.steel, {p: [s * 0.15, 0.262, -0.174]});
    }
    lid.add(bbox(0.52, 0.040, 0.36, 0.012), D, {p: [0, 0.0225, 0.172]}); lid.add(bbox(0.44, 0.012, 0.28, 0.006), B, {p: [0, 0.045, 0.172]}); lid.add(bbox(0.462, 0.004, 0.302, 0.0015), I, {p: [0, 0.0015, 0.172]});
    lid.add(bbox(0.10, 0.012, 0.022, 0.004), P.rubber, {p: [0, 0.012, 0.357]});
    for (const x of [-1, 1]) for (const z of [-1, 1]) { k.add(bbox(0.046, 0.262, 0.046, 0.008), D, {p: [x * 0.232, 0.139, z * 0.152]}); k.add(bbox(0.06, 0.02, 0.06, 0.007), P.rubber, {p: [x * 0.226, 0.01, z * 0.146]}); }
    for (const y of [0.075, 0.15]) for (const z of [-1, 1]) k.add(bbox(0.4, 0.014, 0.008, 0.003), D, {p: [0, y, z * 0.1705]});
    for (const s of [-1, 1]) {
      // A real handle on each end: a bar on two brackets.
      for (const z of [-0.062, 0.062]) k.add(bbox(0.03, 0.026, 0.018, 0.004), P.steel, {p: [s * 0.262, 0.215, z]});
      k.add(cyl(0.0105, 0.142, 0.003, 16), P.orange, {p: [s * 0.272, 0.215, -0.071], r: [PI / 2, 0, 0]});
      k.add(bbox(0.05, 0.058, 0.014, 0.004), P.steel, {p: [s * 0.13, 0.268, 0.178]});
      k.add(bbox(0.036, 0.024, 0.01, 0.003), P.orange, {p: [s * 0.13, 0.252, 0.188]});
    }
    k.label(CELL.box, 0.13, 0.0557, {p: [0, 0.2, 0.1712]});
    return {size: [0.565, 0.325, 0.385], handles: {x: 0.272, y: 0.215}, lid: {geo: lid.merge(), p: [0, 0.27, -0.172]}};
  },
  carbine(k) {
    // Modelled aiming at −z, then laid on its side.
    k.add(bbox(0.05, 0.085, 0.3, 0.008), P.graph, {p: [0, 0, 0]});
    k.add(bbox(0.044, 0.05, 0.2, 0.008), P.slate, {p: [0, -0.004, -0.23]});
    k.add(cyl(0.0125, 0.18, 0.002, 18), P.steel, {p: [0, 0.006, -0.3], r: [-PI / 2, 0, 0]});
    k.add(cyl(0.019, 0.052, 0.003, 18), P.dark, {p: [0, 0.006, -0.45], r: [-PI / 2, 0, 0]});
    k.add(bbox(0.03, 0.02, 0.26, 0.005), P.dark, {p: [0, 0.05, -0.04]});
    k.add(bbox(0.036, 0.04, 0.07, 0.008), P.graph, {p: [0, 0.075, 0.0]});
    k.add(cyl(0.0125, 0.002, 0.0005, 18), P.cyan, {p: [0, 0.077, 0.0365], r: [PI / 2, 0, 0]});
    k.add(bbox(0.034, 0.1, 0.045, 0.01), P.rubber, {p: [0, -0.085, 0.1], r: [0.3, 0, 0]});
    k.add(bbox(0.036, 0.1, 0.066, 0.006), P.orange, {p: [0, -0.085, -0.03], r: [-0.12, 0, 0]});
    k.add(bbox(0.036, 0.07, 0.15, 0.012), P.slate, {p: [0, -0.012, 0.215]});
    k.add(bbox(0.04, 0.115, 0.024, 0.008), P.rubber, {p: [0, -0.024, 0.298]});
    k.all({r: [0, 0, PI / 2], p: [0.02, 0.0255, 0.06]}).all({r: [0, PI / 2, 0]});
    return {size: [0.8, 0.052, 0.24]};
  },
  pistol(k) {
    k.add(bbox(0.028, 0.036, 0.185, 0.005), P.graph, {p: [0, 0, 0]});
    k.add(bbox(0.026, 0.022, 0.12, 0.004), P.slate, {p: [0, -0.026, -0.028]});
    k.add(cyl(0.0082, 0.016, 0.0015, 16), P.steel, {p: [0, 0.002, -0.09], r: [-PI / 2, 0, 0]});
    k.add(bbox(0.027, 0.1, 0.044, 0.008), P.rubber, {p: [0, -0.07, 0.062], r: [0.22, 0, 0]});
    k.add(tube([[0, -0.036, 0.03], [0, -0.062, 0.022], [0, -0.062, -0.01], [0, -0.036, -0.018]], 0.0032, 14, 7), P.graph);
    k.add(bbox(0.006, 0.02, 0.008, 0.002), P.orange, {p: [0, -0.044, 0.012], r: [0.2, 0, 0]});
    k.add(bbox(0.012, 0.006, 0.03, 0.002), P.cyan, {p: [0, 0.02, 0.06]});
    k.label(CELL.pistol, 0.06, 0.0225, {p: [-0.0143, 0, 0.012], r: [0, -PI / 2, 0]});
    k.all({r: [0, 0, -PI / 2], p: [-0.03, 0.0145, 0]}).all({r: [0, PI / 2, 0]});
    return {size: [0.21, 0.03, 0.15]};
  },
  drill(k) {
    k.add(lathe([[0, 0], [0.05, 0], [0.058, 0.008], [0.058, 0.16], [0.052, 0.176], [0.034, 0.2], [0.034, 0.238], [0.024, 0.246], [0, 0.246]], 28), P.graph, {p: [0.09, 0.062, 0], r: [0, 0, PI / 2]});
    for (const x of [0.06, 0.03, 0]) k.add(ring(0.0575, 0.0615, 0.01, 0.002), P.orange, {p: [x, 0.062, 0], r: [0, 0, PI / 2]});
    // The bit: a rod with a screw thread and a hard tip.
    k.add(cyl(0.011, 0.24, 0.002, 14), P.steel, {p: [-0.15, 0.062, 0], r: [0, 0, PI / 2]});
    const turn = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 14; turn.push([-0.165 - i / 60 * 0.2, 0.062 + Math.cos(a) * 0.0145, Math.sin(a) * 0.0145]); }
    k.add(tube(turn, 0.0042, 150, 6), P.steel);
    k.add(lathe([[0, 0], [0.006, 0.006], [0.017, 0.03], [0.012, 0.036], [0, 0.036]], 6), P.brass, {p: [-0.412, 0.062, 0], r: [0, 0, -PI / 2]});
    // A closed grip behind and a side handle.
    k.add(tube([[0.09, 0.105, 0], [0.16, 0.11, 0], [0.19, 0.075, 0], [0.18, 0.03, 0], [0.09, 0.022, 0]], 0.0135, 26, 10), P.rubber);
    k.add(bbox(0.016, 0.02, 0.012, 0.003), P.orange, {p: [0.166, 0.082, 0]});
    k.add(cyl(0.013, 0.1, 0.004, 16), P.rubber, {p: [-0.03, 0.062, 0.055], r: [PI / 2, 0, 0]});
    k.add(cyl(0.017, 0.008, 0.002, 16), P.orange, {p: [-0.03, 0.062, 0.153], r: [PI / 2, 0, 0]});
    k.add(bbox(0.05, 0.012, 0.03, 0.003), P.dark, {p: [0.03, 0.124, 0]});
    k.add(bbox(0.036, 0.002, 0.012, 0.0008), P.on, {p: [0.03, 0.1308, 0]});
    return {size: [0.62, 0.135, 0.22]};
  },
  tester(k) {
    k.add(bbox(0.08, 0.028, 0.158, 0.007), P.graph, {p: [0, 0.015, 0]});
    for (const s of [-1, 1]) k.add(bbox(0.088, 0.032, 0.028, 0.008), P.orange, {p: [0, 0.016, s * 0.068]});
    k.add(bbox(0.066, 0.003, 0.078, 0.0012), P.dark, {p: [0, 0.0295, -0.014]});
    k.label(CELL.tester, 0.058, 0.0696, {p: [0, 0.0313, -0.014], r: [-PI / 2, 0, 0]}, {c: 0xffffff, r: 0.25, g: 0.9});
    for (let i = 0; i < 3; i++) k.add(cyl(0.0065, 0.005, 0.0015, 16), i === 1 ? P.orange : P.slate, {p: [-0.02 + i * 0.02, 0.028, 0.04]});
    k.add(cyl(0.008, 0.02, 0.0015, 14), P.steel, {p: [-0.02, 0.015, -0.08], r: [-PI / 2, 0, 0]});
    k.add(cyl(0.008, 0.02, 0.0015, 14), P.red, {p: [0.02, 0.015, -0.08], r: [-PI / 2, 0, 0]});
    return {size: [0.09, 0.034, 0.185]};
  },
  wrench(k) {
    // Lies along x, the jaw at −x.
    k.add(bbox(0.2, 0.016, 0.024, 0.005), P.steel, {p: [0.03, 0.013, 0]});
    k.add(bbox(0.125, 0.024, 0.032, 0.009), P.orange, {p: [0.085, 0.013, 0]});
    for (let i = 0; i < 5; i++) k.add(bbox(0.006, 0.0262, 0.0345, 0.004), P.rubber, {p: [0.045 + i * 0.02, 0.0132, 0]});
    k.add(cyl(0.017, 0.026, 0.003, 20), P.graph, {p: [-0.045, 0, 0]});
    const J = [[-0.028, -0.02], [0.006, -0.03], [0.036, -0.03], [0.05, -0.018], [0.05, -0.011], [0.02, -0.0125], [0.012, 0], [0.02, 0.0125], [0.05, 0.011], [0.05, 0.018], [0.036, 0.03], [0.006, 0.03], [-0.028, 0.02]].map(([x, y]) => [-x, y]);
    k.add(extr(J.reverse(), 0.022, 0.002), P.steel, {p: [-0.09, 0.013, 0], r: [-PI / 2, 0, 0]});
    return {size: [0.31, 0.027, 0.064]};
  },
  chunk(k, d, key) {
    const [, good, vr] = key.split(':'), seed = Number(vr) * 7.3 + 1.7;
    const g = new THREE.IcosahedronGeometry(1, 7);
    const p = g.attributes.position, v = new THREE.Vector3();
    const ice = good === 'ice';
    const base = new THREE.Color(ice ? 0xbfe2f2 : 0x5d5955), vein = new THREE.Color(GOOD[good] ?? 0xb0603c), col = new Float32Array(p.count * 3), am = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      // Flat cuts of a broken rock: the surface is the nearest of a few planes.
      let r = 1.0;
      for (let j = 0; j < 17; j++) { const a = hash3(j, seed, 1) * PI * 2, z = hash3(j, seed, 2) * 2 - 1, q = Math.sqrt(1 - z * z); const c = v.x * q * Math.cos(a) + v.y * z + v.z * q * Math.sin(a); const D = 0.70 + 0.17 * hash3(j, seed, 3); if (c > 0.05) r = Math.min(r, D / c); }
      r *= 1.04 + 0.035 * noise3(v.x * 7 + seed, v.y * 7, v.z * 7);
      p.setXYZ(i, v.x * r * 0.105, v.y * r * 0.082, v.z * r * 0.094);
    }
    g.computeVertexNormals();
    for (let t = 0; t < p.count; t += 3) {
      const x = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 0.3, y = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 0.3, z = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 0.3;
      const n = noise3(x * 3.1 + seed, y * 3.1 + 5, z * 3.1), w = noise3(x * 9 + 3, y * 9, z * 9 + seed);
      const on = ice ? 0.3 * w : THREE.MathUtils.smoothstep(n, 0.52, 0.6);
      const c = base.clone().lerp(vein, on).multiplyScalar(0.8 + 0.4 * w);
      for (let e = 0; e < 3; e++) { col.set([c.r, c.g, c.b], (t + e) * 3); am.set(ice ? [0.18, 0, 0.04] : [0.86 - 0.45 * on, on * (good === 'ore_li' ? 0 : 0.35), 0], (t + e) * 3); }
    }
    g.translate(0, 0.068, 0);
    k.add(g, {});
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aM', new THREE.BufferAttribute(am, 3));
    if (good === 'crystal') for (let i = 0; i < 7; i++) {
      const a = i / 7 * PI * 2 + seed, h = 0.04 + 0.05 * hash3(i, seed, 9);
      k.add(lathe([[0, 0], [0.012, 0], [0.011, h], [0, h + 0.018]], 6), {c: 0xb47bff, r: 0.12, g: 0.55}, {p: [Math.cos(a) * 0.035, 0.105, Math.sin(a) * 0.032], r: [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]});
    }
    return {size: [0.2, 0.15, 0.18]};
  },
  ingot(k, d, key) {
    const good = key.split(':')[1], c = GOOD[METAL_OF[good] ?? good] ?? 0xb9c1c9, m = {c, r: 0.3, m: 0.92};
    // A cast bar: narrower on top, bevelled.
    const g = bbox(0.19, 0.046, 0.078, 0.005), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.046 + 0.5; p.setX(i, p.getX(i) * (1 - 0.09 * t)); p.setZ(i, p.getZ(i) * (1 - 0.2 * t)); }
    k.add(g, m, {p: [0, 0.023, 0]});
    k.label(CELL.ingot, 0.12, 0.0375, {p: [0, 0.0465, 0], r: [-PI / 2, 0, 0]}, m);
    return {size: [0.19, 0.047, 0.078]};
  },
  part(k, d, key) {
    const look = key.split(':')[1];
    if (look === 'ring') {
      k.add(new THREE.TorusGeometry(0.058, 0.0085, 12, 40), P.rubber, {p: [0, 0.0085, 0], r: [PI / 2, 0, 0]});
      k.add(new THREE.TorusGeometry(0.058, 0.0035, 8, 40), P.orange, {p: [0, 0.0145, 0], r: [PI / 2, 0, 0]});
      return {size: [0.134, 0.018, 0.134]};
    }
    if (look === 'impeller') {
      k.add(ring(0.012, 0.062, 0.006), P.steel); k.add(ring(0.0095, 0.02, 0.034, 0.003), P.steel);
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; const pts = []; for (let j = 0; j <= 8; j++) { const r = 0.018 + 0.043 * j / 8, b = a + j / 8 * 0.9; pts.push([Math.cos(b) * r, Math.sin(b) * r]); } const back = pts.map(([x, y]) => [x * 0.985 - y * 0.05, y * 0.985 + x * 0.05]).reverse(); k.add(extr([...pts, ...back], 0.022, 0), P.steel, {p: [0, 0.016, 0], r: [-PI / 2, 0, 0]}); }
      k.add(cyl(0.007, 0.003, 0.0008, 6), P.orange, {p: [0, 0.033, 0]});
      return {size: [0.126, 0.037, 0.126]};
    }
    if (look === 'board') {
      k.add(bbox(0.13, 0.0045, 0.085, 0.0012), P.pcb, {p: [0, 0.006, 0]});
      k.add(bbox(0.032, 0.008, 0.032, 0.0015), P.dark, {p: [-0.022, 0.0115, -0.004]}); k.add(bbox(0.02, 0.005, 0.028, 0.001), P.dark, {p: [0.028, 0.01, -0.012]});
      for (let i = 0; i < 5; i++) k.add(cyl(0.0042, 0.012, 0.0008, 12), i % 2 ? P.blue : P.steel, {p: [0.012 + i * 0.0105, 0.008, 0.024]});
      for (let i = 0; i < 12; i++) k.add(bbox(0.005, 0.0052, 0.011, 0.0005), P.brass, {p: [-0.0525 + i * 0.0095, 0.006, 0.0395]});
      for (const x of [-1, 1]) k.add(ring(0.003, 0.0055, 0.0055, 0.0005, 14), P.brass, {p: [x * 0.057, 0.0035, -0.035]});
      k.add(bbox(0.005, 0.004, 0.005, 0.001), P.on, {p: [0.05, 0.0098, -0.03]});
      return {size: [0.13, 0.021, 0.09]};
    }
    if (look === 'valve') {
      k.add(cyl(0.017, 0.12, 0.003, 22), P.steel, {p: [0.06, 0.03, 0], r: [0, 0, PI / 2]});
      for (const s of [-1, 1]) k.add(lathe([[0, 0], [0.026, 0], [0.029, 0.003], [0.029, 0.015], [0.026, 0.018], [0, 0.018]], 6), P.brass, {p: [s * 0.045 + 0.009, 0.03, 0], r: [0, 0, PI / 2]});
      k.add(cyl(0.015, 0.03, 0.002, 18), P.brass, {p: [0, 0.03, 0]}); k.add(cyl(0.005, 0.024, 0.001, 12), P.steel, {p: [0, 0.058, 0]});
      k.add(new THREE.TorusGeometry(0.026, 0.0045, 9, 26), P.red, {p: [0, 0.08, 0], r: [PI / 2, 0, 0]});
      for (const r of [0, PI / 2]) k.add(bbox(0.05, 0.004, 0.006, 0.0012), P.red, {p: [0, 0.08, 0], r: [0, r, 0]});
      return {size: [0.12, 0.086, 0.062]};
    }
    if (look === 'bearing') {
      k.add(ring(0.045, 0.06, 0.026, 0.002, 40), P.steel); k.add(ring(0.02, 0.032, 0.026, 0.002, 32), P.steel); k.add(ring(0.032, 0.045, 0.012, 0.001, 32), P.dark, {p: [0, 0.007, 0]});
      for (let i = 0; i < 11; i++) k.add(new THREE.SphereGeometry(0.0072, 12, 9), {...P.steel, r: 0.15}, {p: [Math.cos(i / 11 * 2 * PI) * 0.0385, 0.017, Math.sin(i / 11 * 2 * PI) * 0.0385]});
      return {size: [0.12, 0.027, 0.12]};
    }
    if (look === 'case') {
      k.add(bbox(0.15, 0.058, 0.1, 0.01), P.slate, {p: [0, 0.029, 0]}); k.add(bbox(0.13, 0.006, 0.08, 0.003), P.graph, {p: [0, 0.06, 0]});
      for (const x of [-1, 1]) { k.add(bbox(0.02, 0.012, 0.06, 0.003), P.slate, {p: [x * 0.082, 0.008, 0]}); for (const z of [-1, 1]) k.add(cyl(0.0048, 0.004, 0.001, 6), P.steel, {p: [x * 0.056, 0.0615, z * 0.031]}); }
      return {size: [0.184, 0.066, 0.1]};
    }
    if (look === 'cartridge') {
      k.add(cyl(0.042, 0.018, 0.003, 28), P.orange); k.add(cyl(0.042, 0.018, 0.003, 28), P.graph, {p: [0, 0.1, 0]}); k.add(cyl(0.031, 0.086, 0.001, 28), P.white, {p: [0, 0.016, 0]});
      for (let i = 0; i < 26; i++) k.add(bbox(0.0035, 0.084, 0.008, 0.001), P.white, {p: [Math.cos(i / 26 * 2 * PI) * 0.034, 0.059, Math.sin(i / 26 * 2 * PI) * 0.034], r: [0, -i / 26 * 2 * PI + PI / 2, 0]});
      return {size: [0.084, 0.118, 0.084]};
    }
    if (look === 'coil') {
      k.add(cyl(0.017, 0.092, 0.002, 20), P.steel); for (const y of [0.004, 0.082]) k.add(cyl(0.04, 0.007, 0.002, 28), P.dark, {p: [0, y, 0]});
      for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(0.031, 0.0043, 8, 30), P.copper, {p: [0, 0.0155 + i * 0.0077, 0], r: [PI / 2, 0, 0]});
      return {size: [0.08, 0.093, 0.08]};
    }
    if (look === 'barrel') {
      k.add(lathe([[0.008, 0.002], [0.01, 0], [0.018, 0], [0.02, 0.002], [0.02, 0.05], [0.0155, 0.056], [0.0155, 0.2], [0.018, 0.203], [0.018, 0.22], [0.016, 0.222], [0.01, 0.222], [0.008, 0.22], [0.008, 0.002]], 26), P.steel, {p: [0.111, 0.02, 0], r: [0, 0, PI / 2]});
      return {size: [0.222, 0.04, 0.04]};
    }
    if (look === 'spring') {
      const t = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * PI * 14; t.push([-0.06 + i / 90 * 0.12, 0.024 + Math.cos(a) * 0.02, Math.sin(a) * 0.02]); }
      k.add(tube(t, 0.0032, 220, 7), P.steel);
      return {size: [0.126, 0.048, 0.048]};
    }
    if (look === 'plate') {
      k.add(bbox(0.17, 0.007, 0.11, 0.0025), P.steel, {p: [0, 0.0035, 0]}); for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(ring(0.0038, 0.0075, 0.003, 0.0006, 16), P.graph, {p: [x * 0.07, 0.006, z * 0.04]});
      return {size: [0.17, 0.009, 0.11]};
    }
    k.add(extr(gearShape(0.052, 0.061, 18), 0.022, 0.0015, [circle(0.013)]), P.steel, {p: [0, 0.011, 0], r: [-PI / 2, 0, 0]});
    k.add(ring(0.0128, 0.026, 0.029, 0.002), P.steel); for (let i = 0; i < 5; i++) k.add(cyl(0.006, 0.0232, 0.0008, 14), P.dark, {p: [Math.cos(i / 5 * 2 * PI) * 0.038, 0, Math.sin(i / 5 * 2 * PI) * 0.038]});
    return {size: [0.122, 0.029, 0.122]};
  },
  module(k, d) {
    const B = {c: 0x39424b, r: 0.5, m: 0.15};
    k.add(bbox(0.36, 0.2, 0.24, 0.012), B, {p: [0, 0.122, 0]});
    for (const s of [-1, 1]) {
      k.add(bbox(0.03, 0.236, 0.27, 0.009), P.steel, {p: [s * 0.178, 0.12, 0]});
      k.add(tube([[s * 0.192, 0.178, -0.062], [s * 0.222, 0.182, -0.056], [s * 0.226, 0.182, 0], [s * 0.222, 0.182, 0.056], [s * 0.192, 0.178, 0.062]], 0.0098, 22, 10), P.orange);
      for (const z of [-0.1, 0.1]) k.add(bbox(0.05, 0.02, 0.05, 0.006), P.rubber, {p: [s * 0.16, 0.01, z]});
    }
    for (let i = 0; i < 6; i++) k.add(bbox(0.3, 0.008, 0.19, 0.003), P.steel, {p: [0, 0.228 - 0.001, 0], s: [1, 1, 0.055 / 0.19 * 0.35], r: [0, 0, 0]}) && k.list.at(-1).translate(0, 0, -0.08 + i * 0.032);
    k.add(bbox(0.27, 0.12, 0.012, 0.004), P.graph, {p: [0, 0.125, 0.121]});
    k.label(nameCell(String(d.name ?? 'Модуль').slice(0, 26), d.quality ? `качество ${d.quality}` : ''), 0.19, 0.0464, {p: [-0.022, 0.146, 0.1278]});
    for (let i = 0; i < 3; i++) k.add(cyl(0.009, 0.014, 0.002, 16), P.brass, {p: [-0.09 + i * 0.032, 0.093, 0.12], r: [PI / 2, 0, 0]});
    k.add(bbox(0.034, 0.012, 0.006, 0.002), P.on, {p: [0.107, 0.093, 0.127]});
    return {size: [0.47, 0.24, 0.275], handles: {x: 0.225, y: 0.182}};
  },
  keycard(k) {
    k.add(bbox(0.086, 0.0024, 0.054, 0.001), P.white, {p: [0, 0.0012, 0]});
    k.label(CELL.card, 0.083, 0.0525, {p: [0, 0.00255, 0], r: [-PI / 2, 0, 0]});
    return {size: [0.086, 0.003, 0.054]};
  },
  chip(k) {
    k.add(bbox(0.062, 0.007, 0.046, 0.002), P.graph, {p: [0, 0.0035, 0]});
    k.add(bbox(0.05, 0.004, 0.034, 0.001), P.pcb, {p: [0, 0.0085, 0]});
    k.label(CELL.chip, 0.049, 0.0335, {p: [0, 0.0107, 0], r: [-PI / 2, 0, 0]});
    return {size: [0.062, 0.011, 0.046]};
  },
  parcel(k, d, key) {
    const v = key.endsWith('1'), W = v ? 0.25 : 0.3, H = v ? 0.2 : 0.15, D = v ? 0.2 : 0.22;
    k.add(bbox(W, H, D, 0.005), P.carton, {p: [0, H / 2, 0]});
    k.add(bbox(0.05, H + 0.0014, D + 0.0014, 0.005), P.orange, {p: [0, H / 2, 0]});
    k.add(bbox(W * 0.98, 0.0012, 0.003, 0.0004), {...P.carton, c: 0x8f6f4d}, {p: [0, H + 0.0004, 0]});
    k.label(CELL.parcel, 0.1, 0.0667, {p: [-W / 4 - 0.012, H + 0.0018, D / 4 - 0.012], r: [-PI / 2, 0, 0]});
    k.label(CELL.fragile, 0.04, 0.04, {p: [W / 4 + 0.012, H / 2, D / 2 + 0.0018]}); k.label(CELL.up, 0.04, 0.04, {p: [W / 4 + 0.054, H / 2, D / 2 + 0.0018]});
    k.label(CELL.parcel, 0.075, 0.05, {p: [-W / 4 - 0.012, H / 2, D / 2 + 0.0018]});
    return {size: [W, H, D]};
  },
};
/** A plain tagged box for a kind that has no model of its own yet. */
function crateFor(k, d) {
  k.add(bbox(0.16, 0.1, 0.12, 0.006), P.slate, {p: [0, 0.05, 0]});
  k.add(bbox(0.162, 0.02, 0.122, 0.006), P.orange, {p: [0, 0.074, 0]});
  k.label(nameCell(String(d.name ?? 'Вещь').slice(0, 26)), 0.12, 0.0293, {p: [0, 0.036, 0.0605]});
  return {size: [0.16, 0.1, 0.12]};
}

const MODELS = new Map();
function model(kind, d) {
  const key = keyOf(kind, d);
  let m = MODELS.get(key);
  if (!m) {
    const k = new Kit();
    const info = (BUILD[kind] ?? crateFor)(k, d, key);
    m = {key, kind, ...info, solid: k.merge()};
    MODELS.set(key, m);
  }
  return m;
}

/** Another part gives a kind its drawing (labour/carry.mjs), before the first `thingMesh` of it. */
export const addThing = (kind, build) => { BUILD[kind] = build; };
const DRESS = new Map();
/** Another part draws a made thing by its passport (forge/sidearm.mjs): `fn(group, data)` after the common drawing. */
export const dressThing = (kind, fn) => { DRESS.set(kind, fn); };
/** The same drawn thing after its passport changed (hands/store.mjs). */
export const dressAgain = (group, data) => { const u = group.userData.thing; if (u) DRESS.get(u.kind)?.(group, {kind: u.kind, ...data}); };
const BOX = new Map();
/** Another part knows the true box of a kind by its passport (gunkit/things.mjs): `fn(data)` → {size, mid} or null; `mid`: the middle of its underside from its own zero. */
export const boxThing = (kind, fn) => { BOX.set(kind, fn); };
export const thingBox = (kind, data = {}) => BOX.get(kind)?.({kind, ...data}) ?? null;
/** Kinds this module draws with a model of their own. */
export const KINDS = Object.keys(BUILD);
/** Bounding size [w, h, d] of a thing as it lies, m. */
export const thingSize = (kind, data = {}) => thingBox(kind, data)?.size ?? model(kind, data).size;
/** Where the two hands hold a big thing: ±x and y, or null. */
export const thingHandles = (kind, data = {}) => model(kind, data).handles ?? null;

/**
 * The drawn thing: a THREE.Group with its origin at the middle of its
 * underside. `data` is the thing as the core gives it ({id, kind, name, ml,
 * charge, good, quality…}). `syncThing(group, data)` shows a new state,
 * `litThing(group, on)` lights the thing under the dot.
 */
export function thingMesh(kind, data = {}) {
  const m = model(kind, data), M = mats();
  const g = new THREE.Group();
  g.name = `thing:${kind}`;
  const body = new THREE.Mesh(m.solid, M.solid);
  body.name = `thing:${kind}:body`;
  g.add(body);
  const u = {kind, key: m.key, size: m.size, body, water: null, glass: null, gauge: null, lid: null, ml: 0, model: m};
  if (m.lid) { u.lid = new THREE.Mesh(m.lid.geo, M.solid); u.lid.position.set(...m.lid.p); u.lid.castShadow = body.castShadow; g.add(u.lid); }
  if (m.bite) { u.bite = new THREE.Mesh(m.bite.geo, M.solid); u.bite.position.set(...m.bite.p); g.add(u.bite); }
  if (m.cap) { u.cap = new THREE.Mesh(m.cap.geo, M.solid); u.cap.position.set(...m.cap.p); g.add(u.cap); }
  if (m.water) {
    u.water = new THREE.Mesh(m.water.geo, waterMaterial());
    u.water.renderOrder = 1;
    g.add(u.water);
  }
  if (m.glass) {
    u.glass = new THREE.Mesh(m.glass, M.glass);
    u.glass.renderOrder = 2;
    g.add(u.glass);
  }
  if (m.gauge) {
    const q = m.gauge, h = new THREE.Group();
    h.position.set(...q.p); h.rotation.set(...q.r);
    u.gauge = new THREE.Mesh(gaugeGeo(), M.solid);
    u.gauge.scale.set(q.w, q.h, 1);
    h.add(u.gauge); g.add(h);
  }
  g.userData.thing = u;
  syncThing(g, data);
  DRESS.get(kind)?.(g, {kind, ...data});
  return g;
}
let GAUGE = null;
function gaugeGeo() { if (!GAUGE) { const k = new Kit(); k.add(new THREE.PlaneGeometry(1, 1), {c: 0x4fc6f5, r: 0.3, g: 0.8}, {p: [0, 0.5, 0]}); GAUGE = k.merge(); } return GAUGE; }

const UP = new THREE.Vector3(0, 1, 0), nTmp = new THREE.Vector3();
/** Show the thing's state: how much water, how much charge. */
export function syncThing(group, data) {
  const u = group.userData.thing;
  if (!u) return;
  if (u.kind === 'battery' || u.kind === 'can') { const m = model(u.kind, data); if (m.key !== u.key) { u.key = m.key; u.body.geometry = m.solid; } }
  if (data.ml != null || u.water || u.gauge) {
    u.ml = data.ml ?? 0;
    if (u.gauge) { const f = Math.max(0, Math.min(1, u.ml / u.model.gauge.ml)); u.gauge.visible = f > 0.005; u.gauge.scale.y = u.model.gauge.h * Math.max(0.01, f); }
    if (u.water) {
      const w = u.water.material, tea = !!data.tea;
      if (w.userData.tea !== tea) { w.userData.tea = tea; w.color.setHex(tea ? TEA : WATER); w.opacity = tea ? 0.93 : 0.62; w.userData.top.value.setRGB(...(tea ? [0.42, 0.17, 0.05] : [0.75, 0.92, 1.0])); }
      u.water.visible = u.ml > 2; levelWater(group, null);
    }
  }
}
/** The water's surface in the vessel: `up` is the way up in the vessel's own frame (null — it stands). */
export function levelWater(group, up = null) {
  const u = group.userData.thing, w = u?.model.water;
  if (!w) return;
  const n = up ? nTmp.copy(up).normalize() : UP;
  const f = Math.max(0, Math.min(1, u.ml / w.ml));
  const ext = (w.y1 - w.y0) * Math.abs(n.y) + 2 * w.r * Math.sqrt(Math.max(0, 1 - n.y * n.y));
  u.water.material.userData.plane.value.set(n.x, n.y, n.z, n.y * (w.y0 + w.y1) / 2 + (f - 0.5) * ext);
}
/** Light the thing under the dot (or stop). */
export function litThing(group, on) {
  const u = group.userData.thing, M = mats();
  if (u) { u.body.material = on ? u.hi ?? M.hi : u.solid ?? M.solid; if (u.lid) u.lid.material = u.body.material; if (u.bite) u.bite.material = u.body.material; if (u.cap) u.cap.material = u.body.material; }
}
/** All of a thing as one shell, its cap and lid shut: the outline where it would stand. */
export function thingShell(group) {
  const u = group.userData.thing, m = u.model;
  if (u.body.geometry !== m.solid) return u.body.geometry; // dressed by another part
  if (!m.shell) {
    const bits = [[m.solid], [m.glass], [m.lid?.geo, m.lid?.p], [m.bite?.geo, m.bite?.p], [m.cap?.geo, m.cap?.p]].filter(([g]) => g);
    m.shell = bits.length === 1 ? m.solid : mergeGeometries(bits.map(([g, p]) => { const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) c.setAttribute(k, g.attributes[k].clone()); c.setIndex(g.index.clone()); return p ? c.translate(...p) : c; }), false);
  }
  return m.shell;
}
/** Free what belongs to this copy alone (the water's material). */
export function dropThing(group) { group.userData.thing?.water?.material.dispose(); group.removeFromParent(); }
