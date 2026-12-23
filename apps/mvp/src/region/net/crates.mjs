// What goods travel in, 1.16 m a side: a closed crate for what is made, an
// open bin for what is dug (its ore is seen), a tank in a frame for water.
// The same three on the network's trucks, on belts and clamps, in the yard
// and in the beam, so a crate stays itself all the way. The straps and the
// plate are in the colour of the good and the plate carries its name. One
// instanced mesh a kind; the names lie in one texture.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {P} from '../machine.mjs';
import {Lean} from './lean.mjs';
import {slimTexture} from '../slim.mjs';
import {FONT} from '../../places.mjs';

const H = 0.58, E = 0.1; // half a side, the frame's beam
const TINT = 1, FREE = 0;

/** Shapes to one geometry; `tint` says how much of the good's colour a face takes. */
function join(list) {
  const out = [];
  for (const [shape, tint] of list) for (const gs of shape.lists.values()) for (const g of gs) {
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(tint), 1));
    out.push(g);
  }
  return mergeGeometries(out);
}

/** The frame that all three share: beams, corner castings, feet, lifting eyes. */
function frame(s) {
  const c = H - E / 2, l = 2 * H - 0.26;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    s.box('paint', P.dark, [a * c, 0, b * c], [E, l, E], 0.014);
    s.box('paint', P.dark, [0, a * c, b * c], [l, E, E], 0.014).box('paint', P.dark, [a * c, b * c, 0], [E, E, l], 0.014);
    for (const y of [-1, 1]) s.box('paint', P.black, [a * (H - 0.07), y * (H - 0.07), b * (H - 0.07)], [0.142, 0.142, 0.142], 0.02);
    s.put('metal', P.iron, new THREE.CylinderGeometry(0.032, 0.032, 0.012, 10), [a * (H - 0.07), H, b * (H - 0.07)]);
  }
  return s;
}
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // the way each side looks: x, z
/** Put a box on every side: u along the side, y, d out of it. */
function sides(s, color, u, y, d, w, h, t, r = 0.008, list = SIDES) {
  for (const [nx, nz] of list) s.box('paint', color, [nx * d + nz * u, y, nz * d - nx * u], nx ? [t, h, w] : [w, h, t], r);
  return s;
}

function crate() {
  const s = frame(new Lean()), c = new Lean();
  sides(s, P.light, 0, 0, 0.505, 0.98, 0.98, 0.05, 0.01);
  s.box('paint', P.light, [0, 0.515, 0], [0.98, 0.05, 0.98], 0.01).box('paint', P.slate, [0, 0.543, 0], [0.62, 0.014, 0.62], 0.004).box('paint', P.slate, [0, -0.52, 0], [0.98, 0.04, 0.98], 0);
  for (const u of [-0.18, 0, 0.18]) sides(s, P.dark, u, -0.4, 0.532, 0.13, 0.05, 0.006, 0);
  // The straps, their buckles.
  sides(c, 0xffffff, 0, 0.435, 0.537, 0.98, 0.07, 0.03, 0.006);
  for (const u of [-0.38, 0.38]) sides(c, 0xffffff, u, 0, 0.532, 0.05, 0.98, 0.012, 0.002);
  for (const u of [-0.38, 0.38]) sides(s, P.steel, u, 0.3, 0.546, 0.085, 0.075, 0.02, 0);
  return join([[s, FREE], [c, TINT]]);
}

/** A small seeded random, for the lumps. */
function random(seed) { let q = seed; return () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; }

function bin() {
  const s = frame(new Lean()), c = new Lean(), r = random(5);
  sides(s, P.grey, 0, -0.05, 0.5, 0.98, 0.9, 0.04, 0.008);
  for (const u of [-0.42, -0.36, 0.36, 0.42]) sides(s, P.slate, u, -0.05, 0.527, 0.03, 0.86, 0.02, 0.004);
  s.box('paint', P.slate, [0, -0.52, 0], [0.98, 0.04, 0.98], 0);
  sides(c, 0xffffff, 0, 0.435, 0.534, 0.98, 0.06, 0.028, 0.006);
  // Lumps of what was dug, up to a hand below the rim.
  c.box('paint', 0x9a9a9a, [0, 0.3, 0], [0.95, 0.1, 0.95], 0);
  for (let i = 0; i < 34; i++) {
    const g = new THREE.IcosahedronGeometry(1, 0), k = 0.1 + r() * 0.09, v = 0.62 + r() * 0.5;
    c.put('paint', new THREE.Color(v, v, v), g, [(r() - 0.5) * 0.82, 0.33 + r() * 0.12, (r() - 0.5) * 0.82], new THREE.Euler(r() * 6, r() * 6, r() * 6), [k, k * (0.7 + r() * 0.4), k * (0.8 + r() * 0.4)]);
  }
  return join([[s, FREE], [c, TINT]]);
}

function tank() {
  const s = frame(new Lean()), c = new Lean();
  s.cyl('paint', P.white, [0, 0.0, 0], 0.485, 1.0, 'y', {seg: 28, ch: 0.07}).cyl('paint', P.slate, [0, 0.515, 0], 0.17, 0.05, 'y', {seg: 20}).cyl('metal', P.steel, [0, 0.545, 0], 0.09, 0.03, 'y', {seg: 16});
  s.box('paint', P.slate, [0, -0.52, 0], [0.98, 0.04, 0.98], 0);
  for (const y of [-0.3, 0.3]) c.cyl('paint', 0xffffff, [0, y, 0], 0.495, 0.05, 'y', {seg: 28, ch: 0.004});
  sides(s, P.dark, 0, -0.36, 0.51, 0.3, 0.2, 0.05, 0.01, [SIDES[0], SIDES[2]]);
  for (const a of [-1, 1]) s.cyl('metal', P.steel, [0, -0.36, a * 0.55], 0.055, 0.05, 'z', {seg: 18});
  return join([[s, FREE], [c, TINT]]);
}

/** The four plates with the name, just before the sides. */
function plates(w = 0.56, h = 0.4, y = 0.05, d = 0.541) {
  const pos = [], nor = [], uv = [], idx = [];
  SIDES.forEach(([nx, nz], q) => {
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(nx * d + nz * u * w / 2, y + v * h / 2, nz * d - nx * u * w / 2); nor.push(nx, 0, nz); uv.push((u + 1) / 2, (v + 1) / 2); }
    idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

let shared = null;
const N = 4; // plates in a row of the texture
function build(goods) {
  const ids = Object.keys(goods), canvas = document.createElement('canvas'), pw = 320, ph = 228;
  canvas.width = pw * N; canvas.height = ph * N;
  const x = canvas.getContext('2d', {willReadFrequently: true}), cap = (t) => t[0].toUpperCase() + t.slice(1);
  ids.forEach((id, i) => {
    const G = goods[id], x0 = (i % N) * pw, y0 = Math.floor(i / N) * ph, name = cap(G.short);
    x.fillStyle = '#eef1f3'; x.fillRect(x0, y0, pw, ph);
    x.fillStyle = G.color; x.fillRect(x0, y0, pw, 34); x.fillRect(x0, y0 + ph - 12, pw, 12);
    x.fillStyle = '#181c20'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let s = 92; do { x.font = `700 ${s}px ${FONT}`; s -= 4; } while (s > 34 && x.measureText(name).width > pw - 28);
    x.fillText(name, x0 + pw / 2, y0 + 104);
    x.fillStyle = '#3a4148'; x.font = `600 42px ${FONT}`; x.fillText(`${G.unit_kg} кг`, x0 + pw / 2, y0 + 176);
  });
  const map = slimTexture(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const body = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.06});
  body.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tint;').replace('#include <color_vertex>', 'vColor = vec4( 1.0 );\n#ifdef USE_COLOR\n vColor.rgb *= color;\n#endif\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, tint );\n#endif');
  };
  body.customProgramCacheKey = () => 'goods-body';
  const face = new THREE.MeshStandardMaterial({map, roughness: 0.55, metalness: 0});
  face.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = ( cell + uv ) / ${N.toFixed(1)};\n#endif`);
  };
  face.customProgramCacheKey = () => 'goods-face';
  const at = Object.fromEntries(ids.map((id, i) => [id, [i % N, N - 1 - Math.floor(i / N)]]));
  return {shapes: {crate: crate(), bin: bin(), tank: tank()}, plates: plates(), body, face, at, goods};
}
const kindOf = (id, G) => (id === 'water' ? 'tank' : G?.class === 'raw' ? 'bin' : 'crate');
const Z = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();

/**
 * Room for `n` containers: `begin()`, `add(matrix, good)` for each, `end()`.
 * `group` holds the meshes; their positions are the caller's.
 */
export function containers(goods, n, name = 'goods') {
  const S = (shared ??= build(goods)), group = new THREE.Group();
  group.name = name;
  const make = (geo, mat, part) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.name = `${name}:${part}`; m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.keep = true;
    for (let i = 0; i < n; i++) m.setMatrixAt(i, Z);
    group.add(m);
    return m;
  };
  const sets = Object.fromEntries(Object.entries(S.shapes).map(([k, geo]) => { const m = make(geo, S.body, k); for (let i = 0; i < n; i++) m.setColorAt(i, C.set(0xffffff)); return [k, m]; }));
  const pg = S.plates.clone(), cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  pg.setAttribute('cell', cell);
  const face = make(pg, S.face, 'plate'), all = [...Object.values(sets), face];
  return {
    group,
    get count() { return face.count; },
    begin() { for (const m of all) m.count = 0; },
    add(matrix, good) {
      const G = S.goods[good], m = sets[kindOf(good, G)], i = m.count, j = face.count;
      if (i >= n || j >= n) return;
      m.setMatrixAt(i, matrix); m.setColorAt(i, C.set(G?.color ?? '#c9cfd4')); m.count++;
      face.setMatrixAt(j, matrix); const c = S.at[good] ?? [0, 0]; cell.setXY(j, c[0], c[1]); face.count++;
    },
    end() {
      for (const m of all) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
      if (face.count) cell.needsUpdate = true;
    },
    /** Cull by a ball that holds all of them (in the group's metres). */
    ball(b) { for (const m of all) { m.boundingSphere = b; m.frustumCulled = true; } },
  };
}

/** One container as a thing of its own (the yard, the beam, the player's cells). */
export function container(goods, good) {
  const c = containers(goods, 1, `goods-${good}`);
  c.begin(); c.add(new THREE.Matrix4(), good); c.end();
  c.ball(new THREE.Sphere(new THREE.Vector3(), 1.05));
  return c.group;
}
