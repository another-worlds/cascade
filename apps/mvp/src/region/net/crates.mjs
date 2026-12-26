// What goods travel in, 1.16 m a side, seven kinds chosen by the good
// (`pack` in mvp-region.json, ADR 0069): a closed crate for what is made, an
// open bin for what is dug (its ore is seen), a tank in a frame for water, a
// white thermal container with a line of cold light, a graphite case with an
// orange seal, an open rack of batteries, a red box of charges. All have the
// same corner castings and the same header with a dark display, so clamps,
// beams and beds take them alike. The shapes come from Blender (src/cases.mjs,
// models/make_cases.py); here they get the good's colour, its name, a door
// that opens and goods behind it. The same shapes on the network's trucks, on
// belts and clamps, in the yard, in the piles on the floors (net/piles.mjs)
// and in the beam: a container stays itself all the way. Near ones are full,
// far ones plain; one instanced mesh a kind and a distance, the names in one
// texture. A container that a hand has opened is drawn by itself (`openCase`):
// the same body with a room inside and two leaves on hinges.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {whole, core, leaf, far as plain, dress} from '../../cases.mjs';
import {slimTexture} from '../slim.mjs';
import {FONT} from '../../places.mjs';

/** Half a side; the plane of a side; half the width between the beams: a leaf's hinge. */
export const H = 0.58, FRONT = 0.532, HALF = 0.48;
/** The display in the header of every side (region/tare/panels.mjs writes on it). */
export const PANEL = {w: 0.6, h: 0.139, y: 0.39, d: 0.5402};
/** The name on every side. */
const PLATE = {w: 0.56, h: 0.34, y: 0.09, d: 0.5362};
/** The tap of a tank, in a side's own axes (along it, up, out of it); what a vessel stands on. */
export const TAP = {nozzle: [0.31, -0.108, 0.497], foot: [0.31, -0.478, 0.497]};
/** The socket of a rack, in a side's own axes. */
export const SOCKET = [0.395, 0.39, 0.54];
/** The pull bars of the leaves: how far from the middle, how high. */
export const PULL = {x: 0.055, y: -0.21, z: 0.55};

const WHOLE = [0, 1, 2, 3], REST = [1, 2, 3];

/** The kinds with doors: how far a leaf swings, half the room's width, frost on what lies in it. */
const KIND = {crate: {swing: 1.95}, cold: {swing: 1.85, ice: true}, sealed: {swing: 1.75}, rack: {swing: 2.0, room: 0.385}, charge: {swing: 1.95}};
/** The room inside a kind: half its width, floor, ceiling, back, the shelf's top. */
export const roomOf = (pack) => { const x = KIND[pack]?.room ?? 0.455; return {x, y0: -0.46, y1: 0.285, z0: -x + 0.005, z1: 0.42, shelf: -0.1}; };

/** Quads just before the sides: `list` of {q: side, u0, u1: a part of the width, dx, dz: another origin}, the picture cut the same way. */
export function sheets(list, {w, h, y, d}) {
  const pos = [], nor = [], uv = [], idx = [];
  list.forEach(({q = 0, u0 = -w / 2, u1 = w / 2, dx = 0, dz = d}, i) => {
    const a = q * Math.PI / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a));
    for (const [u, v] of [[u0, -1], [u1, -1], [u1, 1], [u0, 1]]) { const x = u + dx; pos.push(dz * s + x * c, y + v * h / 2, dz * c - x * s); nor.push(s, 0, c); uv.push(u / w + 0.5, (v + 1) / 2); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

let shared = null;
const N = 4; // plates in a row of the texture
/** A small sign of the kind beside the weight. */
const SIGN = {
  cold(x, s) { x.strokeStyle = '#2790cf'; x.lineWidth = s * 0.09; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { x.save(); x.rotate(i * Math.PI / 3); x.beginPath(); x.moveTo(0, -s * 0.46); x.lineTo(0, s * 0.46); for (const k of [-1, 1]) { x.moveTo(-s * 0.13, k * s * 0.42); x.lineTo(0, k * s * 0.27); x.lineTo(s * 0.13, k * s * 0.42); } x.stroke(); x.restore(); } },
  sealed(x, s) { x.fillStyle = '#b3261e'; x.beginPath(); x.moveTo(-s * 0.3, -s * 0.46); x.lineTo(s * 0.3, -s * 0.46); x.lineTo(s * 0.2, -s * 0.06); x.quadraticCurveTo(0, s * 0.16, -s * 0.2, -s * 0.06); x.fill(); x.fillRect(-s * 0.045, 0, s * 0.09, s * 0.36); x.fillRect(-s * 0.2, s * 0.34, s * 0.4, s * 0.1); },
  charge(x, s) { x.fillStyle = '#b3261e'; x.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? s * 0.2 : s * 0.5, a = i * Math.PI / 8; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); },
  rack(x, s) { x.fillStyle = '#1f8f4a'; x.beginPath(); x.moveTo(s * 0.1, -s * 0.48); x.lineTo(-s * 0.28, s * 0.08); x.lineTo(-s * 0.02, s * 0.08); x.lineTo(-s * 0.1, s * 0.48); x.lineTo(s * 0.28, -s * 0.1); x.lineTo(s * 0.02, -s * 0.1); x.fill(); },
};
function build(goods) {
  const ids = Object.keys(goods), canvas = document.createElement('canvas'), pw = 336, ph = 204;
  canvas.width = pw * N; canvas.height = ph * N;
  const x = canvas.getContext('2d', {willReadFrequently: true}), cap = (t) => t[0].toUpperCase() + t.slice(1);
  ids.forEach((id, i) => {
    const G = goods[id], x0 = (i % N) * pw, y0 = Math.floor(i / N) * ph, name = cap(G.short), sign = SIGN[G.pack];
    x.fillStyle = '#eef1f3'; x.fillRect(x0, y0, pw, ph);
    x.fillStyle = G.color; x.fillRect(x0, y0, pw, 22); x.fillRect(x0, y0 + ph - 10, pw, 10);
    x.fillStyle = '#181c20'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let s = 90; do { x.font = `700 ${s}px ${FONT}`; s -= 3; } while (s > 34 && x.measureText(name).width > pw - 24);
    x.fillText(name, x0 + pw / 2, y0 + 88);
    x.fillStyle = '#3a4148'; x.font = `600 44px ${FONT}`;
    const w = x.measureText(`${G.unit_kg} кг`).width;
    x.fillText(`${G.unit_kg} кг`, x0 + pw / 2 + (sign ? 36 : 0), y0 + 159);
    if (sign) { x.save(); x.translate(x0 + pw / 2 - w / 2 - 10, y0 + 157); sign(x, 58); x.restore(); }
  });
  const map = slimTexture(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const body = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.06});
  body.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tint;\nattribute float glow;\nvarying float vGlow;').replace('#include <color_vertex>', 'vGlow = glow;\nvColor = vec4( 1.0 );\n#ifdef USE_COLOR\n vColor.rgb *= color;\n#endif\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb *= tint > 1.5 ? mix( vec3( 0.125, 0.115, 0.105 ), instanceColor.rgb, smoothstep( 0.42, 0.6, dot( instanceColor.rgb, vec3( 0.333 ) ) ) ) : mix( vec3( 1.0 ), instanceColor.rgb, tint );\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
  };
  body.customProgramCacheKey = () => 'goods-body';
  dress(body);
  const face = new THREE.MeshStandardMaterial({map, roughness: 0.55, metalness: 0});
  face.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = ( cell + uv ) / ${N.toFixed(1)};\n#endif`);
  };
  face.customProgramCacheKey = () => 'goods-face';
  const at = Object.fromEntries(ids.map((id, i) => [id, [i % N, N - 1 - Math.floor(i / N)]]));
  const near = {}, far = {};
  for (const k of PACKS) { near[k] = whole(k); far[k] = plain(k); }
  return {near, far, plates: sheets(WHOLE.map((q) => ({q})), PLATE), body, face, at, goods, open: {}, cartons: {}};
}
export const PACKS = ['crate', 'bin', 'tank', 'cold', 'sealed', 'rack', 'charge'];
export const packOf = (goods, id) => { const p = goods[id]?.pack; return PACKS.includes(p) ? p : 'crate'; };
const Z = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
/** Beyond this a container is a few boxes, m. */
export const FAR = 38;

/** The shade under a container that stands on a floor: dark by its foot, gone a hand's breadth further out. */
const SKIRT = 0.34;
let under = null;
function shade() {
  if (under) return under;
  const n = 64, px = new Uint8Array(n * n * 4), half = H + SKIRT, sm = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = Math.abs((i + 0.5) / n * 2 - 1) * half, v = Math.abs((j + 0.5) / n * 2 - 1) * half, d = Math.hypot(Math.max(0, u - H + 0.06), Math.max(0, v - H + 0.06));
    px[(j * n + i) * 4 + 3] = Math.round(255 * 0.62 * sm(1 - d / (SKIRT + 0.04)) ** 1.4);
  }
  const map = new THREE.DataTexture(px, n, n);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return under = {geo: new THREE.PlaneGeometry(2 * half, 2 * half).rotateX(-Math.PI / 2).translate(0, -H + 0.012, 0), mat: new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2})};
}
function pool(group, name, geo, mat, n, part, tint) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.name = `${name}:${part}`; m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.keep = true;
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, Z); if (tint) m.setColorAt(i, C.set(0xffffff)); }
  group.add(m);
  return m;
}

/**
 * Room for `n` containers: `begin()`, `add(matrix, good, far, named)` for each, `end()`.
 * `far` — the plain copy, `named` — with the good's name on its sides,
 * `floor` — it stands on one and shades it (`shaded` sets need it).
 * `group` holds the meshes; their positions are the caller's.
 */
export function containers(goods, n, name = 'goods', {shaded = false} = {}) {
  const S = (shared ??= build(goods)), group = new THREE.Group();
  group.name = name;
  const sets = {};
  for (const k of PACKS) { sets[k] = pool(group, name, S.near[k], S.body, n, k, true); sets[`${k}:far`] = pool(group, name, S.far[k], S.body, n, `${k}-far`, true); }
  const pg = S.plates.clone(), cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  pg.setAttribute('cell', cell);
  const face = pool(group, name, pg, S.face, n, 'plate', false), foot = shaded ? pool(group, name, shade().geo, shade().mat, n, 'shade', false) : null, all = [...Object.values(sets), face, ...(foot ? [foot] : [])];
  if (foot) foot.userData.noCast = true;
  let total = 0;
  return {
    group,
    get count() { return total; },
    begin() { total = 0; for (const m of all) m.count = 0; },
    add(matrix, good, far = false, named = !far, floor = false) {
      const G = S.goods[good], k = packOf(S.goods, good), m = sets[far ? `${k}:far` : k], i = m.count, j = face.count;
      if (i >= n) return;
      total++;
      m.setMatrixAt(i, matrix); m.setColorAt(i, C.set(G?.color ?? '#c9cfd4')); m.count++;
      if (floor && foot && foot.count < n) foot.setMatrixAt(foot.count++, matrix);
      if (!named || j >= n) return;
      face.setMatrixAt(j, matrix); const c = S.at[good] ?? [0, 0]; cell.setXY(j, c[0], c[1]); face.count++;
    },
    /** Only the shade: of a container that is drawn by itself (`openCase`). */
    stand(matrix, floor = true) { if (floor && foot && foot.count < n) foot.setMatrixAt(foot.count++, matrix); },
    end() {
      for (const m of all) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
      if (face.count) cell.needsUpdate = true;
    },
    /** Cull by a ball that holds all of them (in the group's metres). */
    ball(b) { for (const m of all) { m.boundingSphere = b; m.frustumCulled = true; } },
  };
}

/** The parts of an open container of a kind, built once. */
function opened(S, k, cut) { return S.open[`${k}${cut ? ':cut' : ''}`] ??= {core: S.open[k]?.core ?? core(k), L: leaf(k, -1, !cut), R: leaf(k, 1, !cut)}; }
/** The half of the name plate that a leaf carries, in the leaf's own axes. */
const halfPlate = (k) => sheets([{u0: k < 0 ? -PLATE.w / 2 : 0, u1: k < 0 ? 0 : PLATE.w / 2, dx: -k * HALF, dz: PLATE.d - FRONT}], PLATE);

/** Closed boxes of the same goods, behind the row that a hand takes from: a carton, a band in the good's colour. */
function carton(K) {
  return mergeGeometries([[[1, 1, 1], K.ice ? 0xdfe8ee : 0xb9976f, 0, 0.22], [[0.2, 1.004, 1.004], 0xffffff, 1, 0]].map(([size, color, tint, glow]) => {
    const b = new THREE.BoxGeometry(...size), n = b.attributes.position.count, c = new THREE.Color(color), put = (name, v, k) => b.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * k).map((_, i) => v[i % k]), k));
    b.deleteAttribute('uv'); put('color', [c.r, c.g, c.b], 3); put('tint', [tint], 1); put('glow', [glow], 1);
    return b;
  }));
}
/**
 * One container by itself with a door that opens: `set(k, side)` turns the
 * leaves (0 shut … 1 open) on that side (0 its +z, 1 +x, 2 −z, 3 −x).
 * `inside` turns with the side: what stands on the shelf hangs there.
 */
export function openCase(goods, good, cut = false) {
  const S = (shared ??= build(goods)), k = packOf(goods, good), group = new THREE.Group(), inside = new THREE.Group();
  group.name = `open-${good}`; group.add(inside);
  const T = opened(S, k, cut), color = new THREE.Color(goods[good]?.color ?? '#c9cfd4'), I = new THREE.Matrix4();
  const one = (geo, mat, part, to) => { const m = pool(to, group.name, geo, mat, 1, part, mat === S.body); m.setMatrixAt(0, I); if (mat === S.body) m.setColorAt(0, color); m.count = 1; m.visible = true; m.frustumCulled = true; return m; };
  const face = (sheet, to, part) => { const g = sheet.clone(); g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(S.at[good] ?? [0, 0]), 2)); return one(g, S.face, part, to); };
  one(T.core, S.body, 'core', inside);
  face(S.rest ??= sheets(REST.map((q) => ({q})), PLATE), inside, 'plates');
  const hinges = [-1, 1].map((s, i) => {
    const h = new THREE.Group();
    h.position.set(s * HALF, 0, FRONT); inside.add(h);
    one(i ? T.R : T.L, S.body, i ? 'right' : 'left', h);
    face((S.halves ??= [halfPlate(-1), halfPlate(1)])[i], h, 'plate');
    return h;
  });
  const M = roomOf(k), stock = pool(inside, group.name, S.cartons[k] ??= carton(KIND[k]), S.body, 8, 'stock', true), PV = new THREE.Vector3(), SV = new THREE.Vector3(), Q0 = new THREE.Quaternion();
  for (let i = 0; i < 8; i++) stock.setColorAt(i, color);
  stock.frustumCulled = true;
  let had = '';
  return {
    group, inside, pack: k, good, cut,
    /** `part` 0 … 1 of the full load stands behind the front row, which begins at `z`. */
    fill(part, z) {
      const n = Math.max(0, Math.min(8, Math.ceil(part * 8 - 1e-6))), key = `${n}|${z.toFixed(3)}`;
      if (key === had) return;
      had = key; stock.count = n; stock.visible = n > 0;
      const w = 2 * M.x / 4, d = z - M.z0 - 0.01;
      if (d < 0.04) { stock.visible = false; return; }
      for (let i = 0; i < n; i++) {
        const low = i < 4, y0 = low ? M.y0 : M.shelf, y1 = low ? M.shelf - 0.03 : M.y1, h = (y1 - y0) * 0.84;
        stock.setMatrixAt(i, I.clone().compose(PV.set(((i % 4) - 1.5) * w, y0 + h / 2 + 0.001, M.z0 + 0.005 + d / 2), Q0, SV.set(w - 0.012, h, d)));
      }
      stock.instanceMatrix.needsUpdate = true; stock.boundingSphere = null;
    },
    set(open, side) { inside.rotation.y = side * Math.PI / 2; const a = open * KIND[k].swing; hinges[0].rotation.y = -a; hinges[1].rotation.y = a; },
  };
}
