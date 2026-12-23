// The ground vehicles «Сурок», «Вол», «Рысь» and «Шакал»: builds their shapes
// and writes them into one compact file for the page.
//
//   node apps/mvp/vehicles/make.mjs [kind …]      (from the repository's root;
//                                                  without kinds: all of them)
//   --near   only the light of corners that are new since the last time is
//            measured: seconds instead of ten minutes after a small change
//   --fast   no light at all, for a look at the shapes; never to be committed
//   none     instead of a kind: everything stays, only the triangles get the
//            order of order.mjs
//
// How it works: each kind has its own module (rover.mjs …) that puts it
// together from shapes with cut edges (solid.mjs) and shared parts (parts.mjs:
// wheels, arms, seats, yokes, lamps). The same code is run three times: the
// full model, a simple one for 30…250 m and a few boxes for further. For every
// corner the light that reaches it is measured with rays (light.mjs) and kept
// with it: the darkness under a seat, behind a wheel, the light of the cabin's
// lamps on the walls, the shade on the ground cost nothing in the page.
// vehicles.bin holds the numbers, vehicles.json what they mean: nodes
// (moving parts), doors, links of the suspension, lamps, screens, parts for
// the repair, boxes for feet and shots. src/region/vehicle-models.mjs reads
// both. How to look at them: apps/mvp/tools/cars-shots.mjs.
import {writeFileSync, readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {Solid} from './solid.mjs';
import {INDEX} from '../src/region/cars/surfaces.mjs';
import {light, lamps, ground, even} from './light.mjs';
import {arrange} from './order.mjs';
import {rover} from './rover.mjs';
import {truck} from './truck.mjs';
import {apc} from './apc.mjs';
import {buggy} from './buggy.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const KINDS = {rover, truck: (s) => truck(s, 'cargo'), tanker: (s) => truck(s, 'water'), apc, buggy};
/** Metres to a whole number: a quarter of a millimetre. */
const SCALE = 4000;

const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const fast = process.argv.includes('--fast'); // no rays: for a quick look
const jsonFile = join(here, 'vehicles.json'), binFile = join(here, 'vehicles.bin');
const old = existsSync(jsonFile) && (only.length || process.argv.includes('--near')) ? {head: JSON.parse(readFileSync(jsonFile, 'utf8')), bin: readFileSync(binFile)} : null;
const near = process.argv.includes('--near') && !fast && old && !old.head.fast;
/** The light of a corner as the last file has it: (layer, L, i) → [sky, lamps] or undefined. */
function before(kind) {
  if (!near || !old.head.kinds[kind]) return null;
  const key = (p, n, i) => `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]},${n[i * 3]},${n[i * 3 + 1]},${n[i * 3 + 2]}`, all = {};
  for (const [name, m] of Object.entries(old.head.kinds[kind].models)) {
    const get = ([o, n], T) => new T(new Uint8Array(old.bin.subarray(o, o + n)).buffer);
    const p = get(m.pos, Int16Array), n = get(m.nor, Int8Array), t = get(m.tag, Uint8Array);
    all[name] = new Map(Array.from({length: m.n}, (_, i) => [key(p, n, i), [t[i * 4 + 1], t[i * 4 + 3]]]));
  }
  const P = [0, 0, 0], N = [0, 0, 0];
  return (name, L, i) => {
    for (let k = 0; k < 3; k++) { P[k] = Math.round(L.pos[i * 3 + k] * SCALE); N[k] = Math.round(L.nor[i * 3 + k] * 127); }
    return all[name]?.get(key(P, N, 0));
  };
}

const chunks = [];
let at = 0;
function put(arr) {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const pad = (4 - at % 4) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; }
  const o = at;
  chunks.push(b); at += b.length;
  return o;
}
/** The driver is not always there: his triangles stand apart (order.mjs), his shape gives no shade (light.mjs). */
const DRIVER = /^(crew|legs)/;
/** Puts the triangles of a layer in order and says so in its head. */
function ordered(m, name, L, nodes) {
  if (name !== 'ext' && name !== 'int') return L.idx;
  const o = arrange(L, (i) => DRIVER.test(nodes[i].name), SCALE);
  m.crew = o.crew; m.sizes = o.sizes;
  return o.idx;
}
const head = {scale: SCALE, ...(fast || (only.length && old?.head.fast) ? {fast: true} : {}), kinds: {}};
for (const [kind, make] of Object.entries(KINDS)) {
  if (old && only.length && !only.includes(kind) && old.head.kinds[kind]) {
    // Keep what was made before.
    const K = structuredClone(old.head.kinds[kind]);
    for (const [name, m] of Object.entries(K.models)) {
      const get = ([o, n], T) => new T(new Uint8Array(old.bin.subarray(o, o + n)).buffer);
      const idx = ordered(m, name, {pos: get(m.pos, Int16Array), tag: get(m.tag, Uint8Array), idx: get(m.idx, m.n > 65535 ? Uint32Array : Uint16Array)}, K.nodes);
      for (const f of ['pos', 'nor', 'tag', 'uv', 'idx']) if (m[f]) { const [o, n] = m[f]; m[f] = [put(f === 'idx' ? idx : Buffer.from(old.bin.subarray(o, o + n))), n]; }
    }
    if (K.ground) { const [o, n] = K.ground.at; K.ground.at = [put(Buffer.from(old.bin.subarray(o, o + n))), n]; }
    head.kinds[kind] = K;
    continue;
  }
  const t0 = Date.now();
  const K = {models: {}}, known = before(kind);
  for (const detail of [0, 1, 2]) {
    const s = new Solid(INDEX, detail);
    make(s);
    if (detail === 0) s.split(['lining', 'floor'], 0.32);
    const layers = s.pack(), guest = (n) => DRIVER.test(K.nodes[n].name);
    if (detail === 0) {
      Object.assign(K, s.meta);
      K.nodes = s.nodes; K.screens = s.screens;
      const {data, ...g} = ground(layers, {fast, guest});
      K.ground = {...g, at: [put(data), data.byteLength]};
    } else {
      // One mesh: everything solid in it.
      const all = {pos: [], nor: [], mat: [], node: [], uv: [], idx: []};
      for (const n of ['ext', 'int']) {
        const L = layers[n];
        if (!L || (n === 'int' && detail === 2)) continue;
        const o = all.pos.length / 3;
        for (const f of ['pos', 'nor', 'mat', 'node', 'uv']) for (const v of L[f]) all[f].push(v);
        for (const i of L.idx) all.idx.push(i + o);
      }
      for (const k of Object.keys(layers)) delete layers[k];
      layers[detail === 1 ? 'mid' : 'far'] = all;
      // The simple models use the nodes of the full one.
      all.node = all.node.map((i) => { const j = K.nodes.findIndex((x) => x.name === s.nodes[i].name); return j < 0 ? 0 : j; });
    }
    const ao = light(layers, K.nodes, {fast, detail, known, guest}), glow = lamps(detail === 0 ? layers : {}, INDEX.cabin, {known, guest});
    if (detail === 0 && K.charm) for (const l of [ao, glow]) even(layers.int, l.int, K.nodes.findIndex((n) => n.name === K.charm.node));
    for (const [name, L] of Object.entries(layers)) {
      const n = L.pos.length / 3;
      if (!L.idx.length) continue;
      const pos = new Int16Array(n * 3), nor = new Int8Array(n * 3), tag = new Uint8Array(n * 4);
      for (let i = 0; i < n * 3; i++) { const v = Math.round(L.pos[i] * SCALE); if (Math.abs(v) > 32767) throw new Error(`${kind}: a corner ${L.pos[i]} m out`); pos[i] = v; nor[i] = Math.round(L.nor[i] * 127); }
      for (let i = 0; i < n; i++) tag.set([L.mat[i], ao[name][i], L.node[i], glow[name]?.[i] ?? 0], i * 4);
      const m = {n, tris: L.idx.length / 3, pos: [put(pos), pos.byteLength], nor: [put(nor), nor.byteLength], tag: [put(tag), tag.byteLength]};
      if (name === 'decal') { const uv = new Uint16Array(n * 2); for (let i = 0; i < n * 2; i++) uv[i] = Math.round(L.uv[i] * 65535); m.uv = [put(uv), uv.byteLength]; }
      const idx = ordered(m, name, {pos, tag, idx: n > 65535 ? new Uint32Array(L.idx) : new Uint16Array(L.idx)}, K.nodes);
      m.idx = [put(idx), idx.byteLength];
      K.models[name] = m;
    }
  }
  const round = (v) => (typeof v === 'number' ? +v.toFixed(5) : Array.isArray(v) ? v.map(round) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : v);
  head.kinds[kind] = round(K);
  console.log(kind.padEnd(7), Object.entries(K.models).map(([n, m]) => `${n} ${m.tris}`).join(' · '), `· nodes ${K.nodes.length} · ${Date.now() - t0} ms`);
}
writeFileSync(binFile, Buffer.concat(chunks));
writeFileSync(jsonFile, JSON.stringify(head) + '\n');
console.log(`vehicles.bin ${(at / 1024).toFixed(0)} KB, vehicles.json ${(JSON.stringify(head).length / 1024).toFixed(0)} KB`);
