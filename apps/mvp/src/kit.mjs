// Interiors made of simple parts with light baked in Blender (stage 7,
// models/kit.py). The file holds parts (boxes with cut edges, tubes, balls),
// not triangles: the page builds the same geometry the light was baked on.
//
//   loadKits()               unpack the files, before the first frame
//   buildKit(name, group, {at}) one mesh per room; returns {rooms, lights, signs, update}
//
// One material draws everything: what a surface is made of comes with the
// vertex, its grain is made in the shader from the place's metres, its light
// is read from the baked map. The page's own lights add only what a map
// cannot hold: the sun in the open rooms and the glints of the lamps.
import * as THREE from 'three';
import {cached} from './places.mjs';
import {CONES, SOURCE} from './game/lights.mjs';
import {fileBytes} from './files.mjs';
import hubParts from '../models/hub_parts.bin';
import hubLight from '../models/hub_light.webp';
import hubHead from '../models/hub_parts.json';
import homeParts from '../models/home_parts.bin';
import homeLight from '../models/home_light.webp';
import homeHead from '../models/home_parts.json';
import dockParts from '../models/dock_parts.bin';
import dockLight from '../models/dock_light.webp';
import dockHead from '../models/dock_parts.json';
import bayParts from '../models/bay_parts.bin';
import bayLight from '../models/bay_light.webp';
import bayHead from '../models/bay_parts.json';
import beltParts from '../models/belt_parts.bin';
import beltLight from '../models/belt_light.webp';
import beltHead from '../models/belt_parts.json';
import mineParts from '../models/mine_parts.bin';
import mineLight from '../models/mine_light.webp';
import mineHead from '../models/mine_parts.json';
import postParts from '../models/post_parts.bin';
import postLight from '../models/post_light.webp';
import postHead from '../models/post_parts.json';
import cabinParts from '../models/cabin_parts.bin';
import cabinLight from '../models/cabin_light.webp';
import cabinHead from '../models/cabin_parts.json';
import stopParts from '../models/stop_parts.bin';
import stopLight from '../models/stop_light.webp';
import stopHead from '../models/stop_parts.json';
import tramParts from '../models/tram_parts.bin';
import tramLight from '../models/tram_light.webp';
import tramHead from '../models/tram_parts.json';
import ringcityParts from '../models/ringcity_parts.bin';
import ringcityLight from '../models/ringcity_light.webp';
import ringcityHead from '../models/ringcity_parts.json';

import haltParts from '../models/halt_parts.bin';
import haltLight from '../models/halt_light.webp';
import haltHead from '../models/halt_parts.json';
import quarterParts from '../models/quarter_parts.bin';
import quarterLight from '../models/quarter_light.webp';
import quarterHead from '../models/quarter_parts.json';

const FILES = {hub: [hubParts, hubLight, hubHead], home: [homeParts, homeLight, homeHead], dock: [dockParts, dockLight, dockHead], bay: [bayParts, bayLight, bayHead], belt: [beltParts, beltLight, beltHead], mine: [mineParts, mineLight, mineHead], post: [postParts, postLight, postHead], cabin: [cabinParts, cabinLight, cabinHead], stop: [stopParts, stopLight, stopHead], tram: [tramParts, tramLight, tramHead], ringcity: [ringcityParts, ringcityLight, ringcityHead], halt: [haltParts, haltLight, haltHead], quarter: [quarterParts, quarterLight, quarterHead]};
const kits = {};
/** A model that comes with its own module (depot.mjs): call it before loadKits(). files: [parts, light, head]. */
export function addKit(name, files) { FILES[name] = files; }

/** How bright the page shows a glowing material (the bake has its own strength for it). */
const GLOW = {warm: 5, cold: 4.5, amber: 3, red: 2.6, cyan: 1.6, window: 0.8, furnace: 5, pink: 4, neon: 3.2, green: 2.4, blue: 4, frost: 1.3, signw: 0.85, signo: 1.1, signg: 0.9, signb: 1.1, duty: 2.6, dim: 0.9, back: 0.75, flood: 2.2, grow: 1.9};
/** What a light switch puts out with the baked light; signs, screens and the duty lamps at the doors burn on. */
const LAMPS = ['warm', 'cold', 'flood', 'dim', 'back', 'frost'];

export async function loadKits() {
  await Promise.all(Object.entries(FILES).map(async ([name, [binUrl, webpUrl, head]]) => {
    const [bin, webp] = await Promise.all([fileBytes(binUrl), fileBytes(webpUrl)]);
    const bmp = await createImageBitmap(new Blob([webp], {type: 'image/webp'}), {imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
    const light = new THREE.Texture(bmp);
    light.flipY = false;
    light.generateMipmaps = false;
    light.minFilter = light.magFilter = THREE.LinearFilter;
    light.needsUpdate = true;
    kits[name] = {bytes: bin, light, head};
  }));
}

// ---------- parts to triangles (the twin of kit.py) ----------

const BOX = 0, TUBE = 1, SHEET = 3, REC = 112;
const FACES = [];
for (let a = 0; a < 3; a++) for (const s of [1, -1]) FACES.push([a, s, (a + 1) % 3, (a + 2) % 3]);
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * The triangles of a cut box (half sizes `h`) with some of its faces: made once per set of faces and order of sizes.
 * A cut edge and a corner take their light from the largest face they touch: a small one often lies in the
 * dark against a neighbour or under a lamp, and a panel got black and white slivers at its corners.
 */
const templates = new Map();
function boxTemplate(mask, h) {
  const larger = (a, b) => h[a] < h[b] || (h[a] === h[b] && a < b); // is the face across axis a larger than the one across b?
  const key = mask | larger(0, 1) << 6 | larger(1, 2) << 7 | larger(0, 2) << 8;
  if (templates.has(key)) return templates.get(key);
  const slot = new Array(6).fill(-1), P = [];
  let n = 0;
  FACES.forEach(([a, s, u, v], i) => {
    if (!(mask >> i & 1)) return;
    slot[i] = n; n += 4;
    for (const [cu, cv] of CORNERS) { const p = [0, 0, 0]; p[a] = s * 1.2; p[u] = cu; p[v] = cv * s; P.push(p); }
  });
  const idx = [];
  /** A triangle turned to look away from the box's middle. */
  const tri = (i, j, k, to = idx) => {
    const [A, B, C] = [P[i], P[j], P[k]];
    const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    if (x[0] * (A[0] + B[0] + C[0]) + x[1] * (A[1] + B[1] + C[1]) + x[2] * (A[2] + B[2] + C[2]) >= 0) to.push(i, j, k);
    else to.push(i, k, j);
  };
  /** The vertex of face i at the corner of the box with these three signs. */
  const at = (i, sg) => { const [, s, u, v] = FACES[i]; return slot[i] + CORNERS.findIndex(([cu, cv]) => cu === sg[u] && cv * s === sg[v]); };
  for (let i = 0; i < 6; i++) if (slot[i] >= 0) { const o = slot[i]; tri(o, o + 1, o + 2); tri(o, o + 2, o + 3); }
  const faces = n / 4;
  const flat = idx.length, edges = [];
  // The last vertex of a triangle gives an edge its texel (the flat varying): one for both halves.
  const last = (t, v) => { while (t[2] !== v) t.push(t.shift()); idx.push(...t); };
  for (let p = 0; p < 6; p++) for (let q = p + 1; q < 6; q++) {
    if (FACES[p][0] === FACES[q][0] || slot[p] < 0 || slot[q] < 0) continue;
    const [i, j] = larger(FACES[p][0], FACES[q][0]) ? [p, q] : [q, p], [a, sa] = FACES[i], [b, sb] = FACES[j];
    const c = 3 - a - b, g0 = [0, 0, 0], g1 = [0, 0, 0];
    g0[a] = g1[a] = sa; g0[b] = g1[b] = sb; g0[c] = -1; g1[c] = 1;
    const u = at(i, g0), a1 = [], a2 = [];
    tri(u, at(i, g1), at(j, g1), a1); tri(u, at(j, g1), at(j, g0), a2);
    edges.push({at: idx.length, axis: c, v: [u, at(i, g1), at(j, g1), at(j, g0)]});
    last(a1, u); last(a2, u);
  }
  for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) if (slot[x] >= 0 && slot[y] >= 0 && slot[z] >= 0) {
    const g = [FACES[x][1], FACES[y][1], FACES[z][1]], c = [];
    tri(at(x, g), at(y, g), at(z, g), c);
    last(c, at(larger(0, 1) && larger(0, 2) ? x : larger(1, 2) && !larger(0, 1) ? y : z, g));
  }
  const t = {slot, idx, flat, faces, edges};
  templates.set(key, t);
  return t;
}

/** Geometry of the parts of one room. */
function geometryOf(kit, room) {
  const {bytes, head} = kit;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const [W, H] = head.size, sun = head.rooms[room].sun ? 255 : 0;
  const pos = [], nor = [], uv = [], mat = [], idx = [];
  const F = (o, i) => dv.getFloat32(o + i * 4, true);
  const sheets = new Map((head.sheets ?? []).map(([i, at, rows]) => [i, {at, rows}]));
  for (let o = 0; o < (head.parts ?? bytes.byteLength); o += REC) {
    if (F(o, 2) !== room) continue;
    const kind = F(o, 0), m = F(o, 1);
    const c = [F(o, 4), F(o, 5), F(o, 6)], h = [F(o, 7), F(o, 8), F(o, 9)], qx = F(o, 10), qy = F(o, 11), qz = F(o, 12), qw = F(o, 13), k = F(o, 14), mask = F(o, 15);
    const turned = qx || qy || qz;
    const turn = (x, y, z) => {
      if (!turned) return [x, y, z];
      const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx];
    };
    const put = (p, n, u, v) => {
      const q = turn(p[0], p[1], p[2]), w = turn(n[0], n[1], n[2]);
      pos.push(q[0] + c[0], q[1] + c[1], q[2] + c[2]);
      nor.push(w[0] * 127, w[1] * 127, w[2] * 127, 0);
      uv.push(u / W * 65535, v / H * 65535);
      mat.push(m, sun, 0, 0);
    };
    /** The atlas tile of a slot: from the middle of its first texel to the middle of its last. */
    const tile = (s) => [0, 1, 2, 3].map((i) => dv.getUint16(o + 64 + s * 8 + i * 2, true));
    const base = pos.length / 3;
    if (kind === BOX) {
      const t = boxTemplate(mask, h);
      FACES.forEach(([a, s, u, v], i) => {
        if (t.slot[i] < 0) return;
        const [x, y, w, d] = tile(i), n = [0, 0, 0];
        n[a] = s;
        for (const [cu, cv] of CORNERS) {
          const p = [0, 0, 0];
          p[a] = s * h[a]; p[u] = cu * (h[u] - k); p[v] = cv * s * (h[v] - k);
          put(p, n, x + (cu > 0 ? w - 0.5 : 0.5), y + (cv > 0 ? d - 0.5 : 0.5));
        }
      });
      const n = k > 0.0005 ? t.idx.length : t.flat, from = idx.length;
      for (let i = 0; i < n; i++) idx.push(base + t.idx[i]);
      // Along a long edge the light changes: it takes the whole rim of its larger face.
      if (n > t.flat) for (const e of t.edges) {
        if (h[e.axis] < 0.35) continue;
        const o2 = pos.length / 3, own = e.v.map((v, q) => {
          const p = base + v, l = base + (q === 1 || q === 2 ? e.v[1] : e.v[0]);
          pos.push(pos[p * 3], pos[p * 3 + 1], pos[p * 3 + 2]); nor.push(nor[p * 4], nor[p * 4 + 1], nor[p * 4 + 2], 0);
          uv.push(uv[l * 2], uv[l * 2 + 1]); mat.push(m, sun, 0, 0);
          return o2 + q;
        });
        for (let i = 0; i < 6; i++) { const w = e.v.indexOf(t.idx[e.at + i]); idx[from + e.at + i] = own[w]; }
      }
      continue;
    }
    const [x, y, w, d] = tile(0), n = k, rows = kind === TUBE ? 1 : Math.max(4, Math.floor(n / 2));
    if (kind === SHEET) {
      // A soft thing: a net of points, its normals from the neighbours.
      const {at, rows: R} = sheets.get(mask);
      const P = (r, i) => { const q = at + (r * (n + 1) + i) * 6; return [0, 1, 2].map((a) => dv.getInt16(q + a * 2, true) / 32767 * h[a]); };
      const ring = Math.hypot(...P(0, 0).map((v, a) => v - P(0, n)[a])) < 1e-3 && Math.hypot(...P(R >> 1, 0).map((v, a) => v - P(R >> 1, n)[a])) < 1e-3;
      const near = (i) => (ring ? (i + n) % n : Math.max(0, Math.min(n, i)));
      for (let r = 0; r <= R; r++) for (let i = 0; i <= n; i++) {
        const a = P(r, near(i - 1)), b = P(r, near(i + 1)), c0 = P(Math.max(0, r - 1), i), c1 = P(Math.min(R, r + 1), i);
        const u = b.map((v, q) => v - a[q]), v = c1.map((s, q) => s - c0[q]);
        const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1;
        put(P(r, i), N.map((s) => s / l), x + 0.5 + (w - 1) * i / n, y + 0.5 + (d - 1) * r / R);
      }
      for (let r = 0; r < R; r++) for (let i = 0; i < n; i++) {
        const p = base + r * (n + 1) + i, q = p + n + 1;
        idx.push(p, p + 1, q + 1, p, q + 1, q);
      }
      continue;
    }
    for (let r = 0; r <= rows; r++) for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, b = r / rows, sa = Math.sin(a), ca = Math.cos(a);
      if (kind === TUBE) {
        const R = h[0] + (h[2] - h[0]) * b, sl = (h[0] - h[2]) / (2 * h[1]), l = Math.hypot(1, sl);
        put([sa * R, (2 * b - 1) * h[1], ca * R], [sa / l, sl / l, ca / l], x + 0.5 + (w - 1) * i / n, y + 0.5 + (d - 1) * b);
      } else {
        const f = Math.PI * (b - 0.5), cf = Math.cos(f), sf = Math.sin(f);
        put([sa * cf * h[0], sf * h[1], ca * cf * h[2]], [sa * cf, sf, ca * cf], x + 0.5 + (w - 1) * i / n, y + 0.5 + (d - 1) * b);
      }
    }
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const p = base + r * (n + 1) + i, q = p + n + 1;
      idx.push(p, p + 1, q + 1, p, q + 1, q);
    }
    if (kind === TUBE) for (const [bit, s, R] of [[2, 1, h[2]], [4, -1, h[0]]]) {
      if (!(mask & bit) || R < 0.004) continue;
      const o2 = pos.length / 3, v = s > 0 ? y + d - 0.5 : y + 0.5;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; put([Math.sin(a) * R, s * h[1], Math.cos(a) * R], [0, s, 0], x + 0.5 + (w - 1) * i / n, v); }
      for (let i = 1; i + 1 < n; i++) s > 0 ? idx.push(o2, o2 + i, o2 + i + 1) : idx.push(o2, o2 + i + 1, o2 + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true));
  g.setAttribute('aLuv', new THREE.BufferAttribute(new Uint16Array(uv), 2, true));
  g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(mat), 4, false));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// ---------- the material ----------

/** Smooth noise in four channels, 256 texels that tile: every grain is read from it. */
function noiseTexture() {
  return cached('tex:kit-noise', () => {
    const N = 256, px = new Uint8Array(N * N * 4);
    let s = 9973;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let ch = 0; ch < 4; ch++) {
      const acc = new Float32Array(N * N);
      for (const [cells, w] of [[[8, 0.5], [16, 0.3], [32, 0.2]], [[32, 0.5], [64, 0.35], [128, 0.15]], [[64, 0.5], [128, 0.5]], [[256, 1]]][ch]) {
        const g = new Float32Array(cells * cells).map(rnd), st = N / cells;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const fx = x / st, fy = y / st, i = Math.floor(fx), j = Math.floor(fy);
          let u = fx - i, v = fy - j;
          u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
          const q = (a, b) => g[(b % cells) * cells + (a % cells)];
          acc[y * N + x] += w * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v);
        }
      }
      for (let i = 0; i < N * N; i++) px[i * 4 + ch] = Math.round(acc[i] * 255);
    }
    const t = new THREE.DataTexture(px, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  });
}

/**
 * The baked light instead of the page's own (a fragment shader's text): `code`
 * makes vec3 lm, irradiance over pi. The lamps' straight light is in it: from
 * the lights that follow the eyes only the glint stays, and the sun's where
 * the float `sun` is 1.
 */
export function bakedLight(text, sun, code, shine = '1.3') {
  const begin = THREE.ShaderChunk.lights_fragment_begin;
  const spot = '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', dir = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', rect = '#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )';
  for (const q of [spot, dir, rect]) if (begin.split(q).length !== 2) throw new Error(`kit: three.js changed its light chunk: ${q}`);
  return text
    .replace('#include <lights_fragment_begin>', begin
      .replace(spot, `reflectedLight.directDiffuse = vec3(0.0);\n${spot}`)
      .replace(/(#if \( NUM_SPOT_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?RE_Direct\( directLight[^;]*;)/, (q) => `${q}
		if ( i < ${CONES} ) reflectedLight.directDiffuse = vec3(0.0); // lamps are a loop: game/lamp-loop.mjs
`)
      .replace(dir, `vec3 kDiff = reflectedLight.directDiffuse, kSpec = reflectedLight.directSpecular;\n${dir}`)
      .replace(rect, `reflectedLight.directDiffuse = mix(kDiff, reflectedLight.directDiffuse, ${sun});\nreflectedLight.directSpecular = mix(kSpec, reflectedLight.directSpecular, ${sun});\n${rect}`))
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  {
${code}
    irradiance = lm * PI;
    iblIrradiance = vec3(0.0);
    // What shines on a surface is about as bright as what lights it.
    float lum = dot(lm, vec3(0.3, 0.55, 0.15));
    radiance *= mix(vec3(lum), lm, 0.6) * (${shine});
  }`);
}

/** Boxes of a kit's metres that are left out of the picture, [min, max]: the gap in the gallery's net where the inn's bridge starts (mine.json has the same gap for the bodies; region/looks/hostel.mjs frames it). */
const HOLES = {mine: [[-12.95, 0.012, 349.7], [-11.05, 3.79, 350.8]]};
/** The same as a test in the shader; a kit that stands in many places may have a hole of its own (`hole` of buildKit). */
const holeTest = (h) => `if (all(greaterThan(vKp, vec3(${h[0].map((v) => v.toFixed(3)).join(', ')}))) && all(lessThan(vKp, vec3(${h[1].map((v) => v.toFixed(3)).join(', ')})))) discard;`;

/** @param turned the parts are drawn many times, turned: the eyes are found for each of them in the shader, not by the page. */
/** @param cut a test in the shader of a point `q` of the place (`userData.cut`: from the scene to the place's metres; `userData.cutOn`: `uKitCutOn` in the test, for a part of it that holds only sometimes): what it holds for is left out, so that parts which stand many times end at the wall of another room. */
function kitMaterial(name, turned = false, {rooms = 1, sun = 1, shine = 1e3, hole = null, cut = ''} = {}) {
  const cutOut = [HOLES[name], hole].filter(Boolean);
  const {head, light} = kits[name], N = head.names;
  const id = (...l) => l.map((n) => `mk == ${N.indexOf(n)}`).join(' || ');
  const uniforms = {
    uKitEye: {value: new THREE.Vector3()}, uKitStreet: {value: 1}, uKitRooms: {value: rooms}, uKitSun: {value: sun},
    uKitLight: {value: light}, uKitDim: {value: 1}, uKitOff: {value: 0}, uKitMost: {value: shine}, uKitGloss: {value: 0.75}, uKitNoise: {value: noiseTexture()},
    uKitCut: {value: new THREE.Matrix4()}, uKitCutOn: {value: 0},
    uKitCol: {value: head.mats.map((m) => new THREE.Vector3(...m[0]))},
    uKitPar: {value: head.mats.map((m, i) => new THREE.Vector3(m[1], m[2], m[3] ? GLOW[N[i]] ?? 1 : 0))},
  };
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 1});
  m.name = `kit:${name}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aLuv; attribute vec4 aMat;
varying vec3 vKp; varying vec2 vLuv; flat varying vec2 vLuvF; flat varying float vKm; flat varying float vKsun;${turned ? '\nflat varying vec3 vKeye;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  vKp = position; vLuv = aLuv; vLuvF = aLuv; vKm = aMat.x; vKsun = aMat.y / 255.0;${turned ? '\n  vKeye = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz);' : ''}`);
    sh.fragmentShader = bakedLight(sh.fragmentShader, '(vKsun * uKitSun)', `
    // On a cut edge the map's coordinate runs from one tile to another: there the edge takes one texel.
    vec2 lp = vLuv * vec2(textureSize(uKitLight, 0));
    float du = length(vec2(length(dFdx(lp)), length(dFdy(lp)))), dp = length(vec2(length(dFdx(vKp)), length(dFdy(vKp))));
    vec3 lm = texture2D(uKitLight, du > 90.0 * dp ? vLuvF : vLuv).rgb;
    lm = lm * lm * ${head.range.toFixed(1)} * uKitDim * (1.0 - 0.89 * uKitOff);
    // The lamps of the page's one mirror room stand in the east: a dark room is not lit by them.
    radiance = min(radiance, vec3(uKitMost));`, `(${id('plate', 'stone', 'field')}) ? 0.2 : 1.1`)
      .replace('#include <common>', `#include <common>
varying vec3 vKp; varying vec2 vLuv; flat varying vec2 vLuvF; flat varying float vKm; flat varying float vKsun;
uniform sampler2D uKitLight; uniform sampler2D uKitNoise;
${turned ? 'flat varying vec3 vKeye; uniform float uKitStreet;\n#define uKitEye vKeye\n' : 'uniform vec3 uKitEye;'} uniform float uKitDim; uniform float uKitOff; uniform float uKitMost; uniform float uKitGloss; uniform float uKitRooms; uniform float uKitSun;
/** A lit room behind a pane, drawn on the pane: the ray goes on into a box and takes the colour of what it hits. */
vec3 kitRoom(vec3 p, vec3 d, vec3 n) {
  vec3 U = abs(n.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec2 q = vec2(dot(p, U), p.y) / vec2(2.3, 2.7), cell = floor(q), f = fract(q);
  vec3 r = vec3(dot(d, U) / 2.3, d.y / 2.7, max(-dot(d, n), 0.02) / 2.6);
  // Straight along an axis the ray keeps its sign, or the pane gets a white line there.
  r.xy = mix(r.xy, vec2(r.x > 0.0 ? 1e-4 : -1e-4, r.y > 0.0 ? 1e-4 : -1e-4), vec2(lessThan(abs(r.xy), vec2(1e-4))));
  vec3 t = vec3(((r.x > 0.0 ? 1.0 : 0.0) - f.x) / r.x, ((r.y > 0.0 ? 1.0 : 0.0) - f.y) / r.y, 1.0 / r.z);
  float k = min(t.x, min(t.y, t.z));
  vec3 h = vec3(f, 0.0) + r * k;
  vec4 id = texture2D(uKitNoise, (cell + 0.5) / 256.0 * 7.0);
  if (abs(f.x - 0.5) > 0.488) return vec3(0.03);
  vec3 tint = mix(vec3(1.0, 0.70, 0.40), vec3(0.72, 0.86, 1.0), step(0.62, id.w)) * (id.z > 0.35 ? 1.0 : 0.16);
  float shade;
  if (k == t.z) {
    // The back wall: shelves with things, a darker foot.
    vec2 s = vec2(h.x * 9.0, h.y * 5.0), c = floor(s);
    float thing = texture2D(uKitNoise, (c + cell * 11.0 + 0.5) / 256.0).w;
    shade = h.y < 0.72 ? (fract(s.y) < 0.62 * thing + 0.2 && fract(s.x) > 0.12 ? 0.22 + 0.4 * thing : 0.5) : 0.72;
    shade *= mix(0.55, 1.0, h.y);
  } else if (k == t.y) shade = r.y > 0.0 ? (abs(h.x - 0.5) < 0.16 && h.z > 0.2 && h.z < 0.8 ? 2.6 : 0.6) : 0.28;
  else shade = 0.5 * mix(0.5, 1.0, h.y);
  // Blinds are down in some of them.
  if (id.y > 0.55) shade = mix(shade, 0.42, step(0.35, fract(p.y / 0.07)) * step(1.0 - (id.y - 0.4) * 1.5, f.y));
  return tint * shade * mix(1.0, 0.55, h.z);
}
uniform vec3 uKitCol[${N.length}]; uniform vec3 uKitPar[${N.length}];`)
      .replace('#include <color_fragment>', `#include <color_fragment>${cutOut.map((h) => `
  ${holeTest(h)}`).join('')}
  int mk = int(vKm + 0.5);
  vec3 kn = abs(normalize(cross(dFdx(vKp), dFdy(vKp))));
  vec2 kq = kn.y > 0.6 ? vKp.xz : kn.x > kn.z ? vKp.zy : vKp.xy;
  float kfw = max(length(fwidth(kq)), 1e-5), kNear = 1.0 - smoothstep(0.004, 0.02, kfw);
  vec4 kn1 = texture2D(uKitNoise, kq * 0.31);
  float kRough = uKitPar[mk].x;
  vec3 kc = uKitCol[mk];
  if (${id('grate')}) {
    // Bars with holes between them; far away the holes melt into a darker sheet.
    vec2 g = vec2(kq.x / 0.034, kq.y / 0.11);
    vec2 w = fwidth(g), f = abs(fract(g) - 0.5);
    float bar = max(smoothstep(0.27 - w.x, 0.27 + w.x, f.x), smoothstep(0.42 - w.y, 0.42 + w.y, f.y));
    float far = smoothstep(0.35, 1.1, max(w.x, w.y));
    if (mix(bar, 1.0, far) < 0.5) discard;
    kc *= mix(1.0, 0.5, far);
  } else if (${id('plate', 'field')}) {
    // A floor plate: clean, a little matter than the metal round it.
    kRough = max(kRough, 0.58);
  } else if (${id('hazard')}) {
    float s = (kq.x + kq.y) / 0.17, w = fwidth(s);
    float a = smoothstep(-w, w, abs(fract(s) - 0.5) - 0.25);
    kc = mix(vec3(0.02, 0.02, 0.022), kc, mix(a, 0.5, smoothstep(0.3, 1.0, w)));
  } else if (${id('concrete')}) {
    kc *= 0.97 + 0.05 * kn1.x;
  } else if (${id('steel', 'brass')}) {
    // Clean metal: only its shine tells it from paint.
    kRough = max(kRough, 0.40);
  } else if (${id('wood')}) {
    // Veneer: long soft bands and a fine streak, along the longer way of the boards of a place.
    float band = texture2D(uKitNoise, vec2(kq.x * 0.11, kq.y * 1.3)).y, st = texture2D(uKitNoise, vec2(kq.x * 0.7, kq.y * 14.0)).z;
    kc *= 0.86 + 0.22 * band + 0.08 * (st - 0.5) * kNear;
  } else if (${id('cloth', 'linen', 'blanket')}) {
    kRough = 0.95;
  } else if (${id('leaf')}) {
    kc *= 0.6 + 0.9 * kn1.y;
  } else if (!(${id('black')})) {
    // Paint is paint: one clean colour (Alex, 22.12: good textures or none).
    kRough = max(kRough, 0.45);
  }
  diffuseColor.rgb = kc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kRough, 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uKitPar[mk].y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (${id('window')}) { vec3 q = normalize(cross(dFdx(vKp), dFdy(vKp))); if (dot(q, uKitEye - vKp) < 0.0) q = -q; vec3 room = kitRoom(vKp, normalize(vKp - uKitEye), q);${turned ? `
    // Far away a room is one light, farther a wall of windows is one tone: nothing crawls.
    vec4 rid = texture2D(uKitNoise, (floor(vec2(kq.x, vKp.y) / vec2(2.3, 2.7)) + 0.5) / 256.0 * 7.0);
    vec3 one = mix(vec3(1.0, 0.70, 0.40), vec3(0.72, 0.86, 1.0), step(0.62, rid.w)) * (rid.z > 0.35 ? 0.42 : 0.07);
    room = mix(mix(room, one, smoothstep(0.12, 0.4, kfw)), vec3(0.27, 0.20, 0.13), smoothstep(0.9, 2.2, kfw));` : ''}
    totalEmissiveRadiance += room * uKitRooms; }
  else totalEmissiveRadiance += uKitCol[mk] * uKitPar[mk].z * uKitDim * (${id(...LAMPS)} ? 1.0 - 0.97 * uKitOff : 1.0)${N.includes('frost') ? `
    // Frosted glass: the light behind it is stronger at the top, and never even.
    * (${id('frost')} ? (0.42 + 0.85 * smoothstep(0.2, 2.7, vKp.y)) * (0.72 + 0.6 * texture2D(uKitNoise, kq * vec2(0.037, 0.021) + 0.21).y) : 1.0)` : ''};${turned ? `
  // The streets are full of light and steam: it climbs the feet of the houses (y counts from the street).
  { vec4 sn = texture2D(uKitNoise, vKp.xz * 0.006 + 0.37); totalEmissiveRadiance += mix(vec3(0.215, 0.108, 0.050), vec3(0.165, 0.050, 0.110), smoothstep(0.42, 0.62, sn.x)) * (0.5 + 0.9 * sn.y) * exp(-max(vKp.y, 0.0) / 11.0) * uKitStreet; }` : ''}`)
      // A polished floor leaves its shine out of the alpha: the mirror pass finds it there (game/air.mjs).
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  if (${id('plate', 'stone', 'field')}) gl_FragColor.a = 1.0 - uKitGloss * smoothstep(0.9, 0.99, normalize(cross(dFdx(vKp), dFdy(vKp))).y * (gl_FrontFacing ? 1.0 : 1.0));`);

    if (cut) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vKw = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKw; uniform mat4 uKitCut; uniform float uKitCutOn;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n  { vec3 q = (uKitCut * vec4(vKw, 1.0)).xyz; if (${cut}) discard; }`);
    }
  };
  m.userData.eye = uniforms.uKitEye.value;
  m.userData.dim = uniforms.uKitDim;
  m.userData.off = uniforms.uKitOff;
  m.userData.cut = uniforms.uKitCut.value;
  m.userData.cutOn = uniforms.uKitCutOn;
  m.customProgramCacheKey = () => `kit:${name}${hole ? `:${hole.flat()}` : ''}${cut && `:${cut}`}`;
  return m;
}

/** The rooms of a kit as plain geometry and its material, for code that sets them up itself (ringcity.mjs). */
export function kitRooms(name, {turned = false, cut = ''} = {}) {
  const kit = kits[name];
  return {head: kit.head, material: kitMaterial(name, turned, {cut}), rooms: kit.head.rooms.map((r, i) => ({name: r.name, geometry: (kit.made ??= [])[i] ??= geometryOf(kit, i)}))};
}

// ---------- the place ----------

/** The rooms seen from far away: only the ones under the open sky. */
const SEEN = 90;

/** rooms: how bright the rooms behind its panes are, sun: how much of the sun gets in, shine: the brightest thing its paint and metal mirror, hole: a box [min, max] of its own metres that is not drawn. */
export function buildKit(name, group, {at = [0, 0, 0], env = null, rooms: behind = 1, sun: open = 1, shine, hole = null} = {}) {
  const kit = kits[name], {head} = kit;
  const mat = kitMaterial(name, false, {rooms: behind, sun: open, shine, hole});
  mat.envMap = env;
  const root = new THREE.Group();
  root.name = `kit:${name}`;
  root.position.set(...at);
  root.userData.keep = true;
  const rooms = head.rooms.map((r, i) => {
    const mesh = new THREE.Mesh((kit.made ??= [])[i] ??= geometryOf(kit, i), mat);
    mesh.name = `kit:${r.name}`;
    mesh.userData.noCast = !r.sun;
    root.add(mesh);
    return {...r, mesh, box: mesh.geometry.boundingBox.clone()};
  });
  const lights = head.lights.map(([x, ly, z, color, power, reach]) => {
    const l = new THREE.PointLight(color, power, reach, 2);
    l.position.set(x, ly, z);
    // A source from its first frame: one lamp more in the scene, and every shader is built again (lights.mjs).
    l.layers.set(SOURCE);
    root.add(l);
    return l;
  });
  // What moves: a freight platform, a crane, the engine's rings.
  const movers = head.moving.map((m) => {
    const mesh = rooms[m.room].mesh;
    if (m.kind === 'spin') {
      // The geometry is shared between the copies of a kit: it is moved to its own middle once.
      if (!mesh.geometry.userData.centred) { mesh.geometry.translate(-m.at[0], -m.at[1], -m.at[2]); mesh.geometry.userData.centred = true; }
      mesh.position.set(...m.at);
    }
    return {...m, mesh, axis: m.axis && new THREE.Vector3(...m.axis), span: m.move && Math.hypot(m.move[0] - m.back[0], m.move[1] - m.back[1], m.move[2] - m.back[2])};
  });
  group.add(root);
  // The air (game/air.mjs): a lamp shines in the air of its own room, the dust
  // of the closed rooms ends where they end.
  const moves = new Set(movers.map((m) => m.mesh));
  const still = rooms.map((r, i) => ({...r, i})).filter((r) => !moves.has(r.mesh)).map((r) => ({...r, vol: (r.box.max.x - r.box.min.x) * (r.box.max.y - r.box.min.y) * (r.box.max.z - r.box.min.z)})).sort((a, b) => a.vol - b.vol);
  const v3 = new THREE.Vector3(), abs = (v) => [v.x + at[0], v.y + at[1], v.z + at[2]];
  const roomAt = (v) => still.find((r) => r.box.containsPoint(v)) ?? null;
  lights.forEach((l, i) => {
    // A lamp of the list may have a direction: [.., x, y, z, cosine at the edge, cosine where it is full].
    const r = roomAt(l.position), q = head.lights[i], dir = q.length > 6 ? q.slice(6, 9) : null;
    if (r) l.userData.air = {room: `${name}:${r.i}`, min: abs(r.box.min), max: abs(r.box.max), dir, cone: dir ? 1 : 0.6, from: dir ? q[9] : -0.1, to: dir ? q[10] : 0.95};
  });
  const closed = new THREE.Box3();
  for (const r of still) if (!r.sun) closed.union(r.box);
  const shut = closed.isEmpty() ? null : [abs(closed.min), abs(closed.max)];
  const move = (q) => q.map((v, i) => v + (i < 3 ? at[i] : 0));
  const beams = (head.beams ?? []).map((q) => q.map((v, i) => v + (i < 6 ? at[i % 3] : 0))), jets = (head.jets ?? []).map(move);
  /** What the eyes at a point of the place breathe: null when it is not in one of these rooms. */
  function air(eye) {
    const r = roomAt(v3.set(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]));
    return r && {kit: name, room: `${name}:${r.i}`, name: r.name, sun: !!r.sun, box: r.sun ? null : shut, light: light(eye[0], eye[1] - at[1], eye[2])};
  }
  let time = 0;
  const p = new THREE.Vector3();
  function update(dt, eye) {
    p.set(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]);
    mat.userData.eye.copy(p);
    for (const r of rooms) if (!r.moved) r.mesh.visible = r.box.distanceToPoint(p) < (r.sun ? 2500 : SEEN);
    time += dt;
    for (const m of movers) {
      if (!m.mesh.visible) continue;
      if (m.kind === 'spin') { m.mesh.quaternion.setFromAxisAngle(m.axis, (time * m.speed) % (Math.PI * 2)); continue; }
      // A row of equal things: one step on, and it is the same row again.
      if (m.kind === 'loop') { const f = (time * m.speed / m.span) % 1; m.mesh.position.set(...[0, 1, 2].map((i) => m.back[i] + (m.move[i] - m.back[i]) * f)); continue; }
      // There, a wait, back, a wait; the ends are soft.
      const leg = m.span / m.speed, T = 2 * (leg + m.wait), t = time % T;
      let f = t < leg ? t / leg : t < leg + m.wait ? 1 : t < 2 * leg + m.wait ? 1 - (t - leg - m.wait) / leg : 0;
      f = f * f * (3 - 2 * f);
      m.mesh.position.set(...[0, 1, 2].map((i) => m.back[i] + (m.move[i] - m.back[i]) * f));
    }
  }
  // The light of a spot, from the nearest specks that caught it in the bake.
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
  for (const s of head.probes ?? []) { const c = key(s[1], s[3]); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(s); }
  function light(px, h, pz) {
    const x = px - at[0], z = pz - at[2];
    const out = {c: [0, 0, 0], d: [0, 0, 0], sun: 0};
    let w = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of cells.get(key(x + i * 6, z + j * 6)) ?? []) {
      const d2 = (s[1] - x) ** 2 + (s[2] - h) ** 2 * 0.3 + (s[3] - z) ** 2;
      if (d2 > 36) continue;
      const k = 1 / (d2 + 0.25) ** 2;
      w += k;
      for (let a = 0; a < 3; a++) { out.c[a] += s[4 + a] * k; out.d[a] += s[7 + a] * k; }
      out.sun += (head.rooms[s[0]].sun ? 1 : 0) * k;
    }
    if (!w) return null;
    for (let a = 0; a < 3; a++) { out.c[a] /= w; out.d[a] /= w; }
    out.sun = out.sun / w > 0.5 ? 1 : 0;
    return out;
  }
  return {name, root, rooms, lights, signs: head.signs ?? [], update, light, air, beams, jets, material: mat};
}
