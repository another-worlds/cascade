// The capital of the manager bench is the megacity of «Первый день», copied whole and bound to its source:
// this script loads the page `day1.html` the way `measure.mjs` does (the page script in Node, real three.js,
// a stub DOM), walks the scene the page has built and writes what stands in it — every box, plate, sphere and
// column with its place, size and colour, the signs with their text, the walls the body meets and the names of
// the things — into one JSON file. `build.sh` runs it at every build, so the copy follows `day1.html` by
// itself; nothing of the city is typed by hand on the bench (Misha's slice; decision by voice, 16.12.2026).
//
// Usage (from apps/greybox, after npm ci): node capital-gen.mjs OUT.json [PKG]
//   PKG  the directory with the world core (cascade_web.js, cascade_web_bg.wasm), as for `build.sh`. The page
//        builds the service hall of Hangar Т-3 on the core, so only a copy made with PKG has the hall in it;
//        without PKG the copy says so (`hall: false`) and the bench shows the place of the hall empty.
//
// Not copied, and said so on the bench: what moves (the air traffic, the lifts and trains stand where the page
// left them), the outlines of the boxes, the sky, the lights and the devices on the body.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// A canvas of the page is a stub in Node. To keep the text of a sign and the tone of a painted texture, a
// canvas made by the page remembers what was written on it and the first colour it was filled with.
function rememberCanvases() {
  let doc;
  Object.defineProperty(globalThis, 'document', {configurable: true, get: () => doc, set(v) {
    const make = v.createElement;
    v.createElement = tag => {
      const e = make(tag);
      if (tag !== 'canvas') return e;
      const rec = {bg: null, texts: []};
      let style = '#000000';
      const ctx = new Proxy(function () {}, {
        get(t, k) {
          if (k === 'fillText') return s => { rec.texts.push({s: String(s), color: String(style)}); };
          if (k === 'fillRect') return () => { if (rec.bg === null) rec.bg = String(style); };
          return e[k];
        },
        set(t, k, val) { if (k === 'fillStyle') style = val; e[k] = val; return true; }
      });
      return new Proxy(e, {
        get(t, k) { return k === 'getContext' ? () => ctx : k === '__rec' ? rec : t[k]; },
        set(t, k, val) { t[k] = val; return true; }
      });
    };
    doc = v;
  }});
}

export async function capture(pkg = '') {
  rememberCanvases();
  if (pkg) process.env.CASCADE_PKG = path.resolve(pkg);
  process.argv[2] = path.join(here, 'day1.html');
  process.argv[3] = path.join(here, 'node_modules/three/build/three.module.js');
  const log = console.log;
  console.log = () => {};
  try { await import(pathToFileURL(path.join(here, 'measure.mjs')).href); } finally { console.log = log; }
  const THREE = await import(pathToFileURL(process.argv[3]).href);
  const G = globalThis.__greybox, scene = G.scene;
  scene.updateMatrixWorld(true);

  const f32 = [];                       // all numbers of the copy, one after another
  const groups = new Map();             // geometry + material -> the things drawn as one
  const mats = [], matKey = new Map(), geos = [], geoKey = new Map();
  const labels = [], things = [], colliders = [];
  const skipped = {moving: 0, sky: 0, other: 0, outlines: 0};
  const hex = c => '#' + c.getHexString();
  const round = (x, k = 1000) => Math.round(x * k) / k;

  function matOf(o) {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const rec = m.map && m.map.image && m.map.image.__rec;
    const spec = {type: m.type, color: rec && rec.bg ? rec.bg : hex(m.color), painted: !!m.map};
    if (m.transparent) { spec.transparent = true; spec.opacity = round(m.opacity); }
    if (m.depthWrite === false) spec.depthWrite = false;
    if (m.fog === false) spec.fog = false;
    if (m.side !== THREE.FrontSide) spec.side = m.side;
    if (m.emissive && m.emissive.getHex()) spec.emissive = hex(m.emissive);
    if (m.roughness !== undefined) { spec.roughness = round(m.roughness); spec.metalness = round(m.metalness); }
    const k = JSON.stringify(spec);
    if (!matKey.has(k)) { matKey.set(k, mats.length); mats.push(spec); }
    return matKey.get(k);
  }
  // A geometry and the scale that makes a unit shape of it, so the same shapes are drawn together.
  function geoOf(g) {
    const p = g.parameters || {};
    let spec = null, s = [1, 1, 1];
    if (g.type === 'BoxGeometry') { spec = {shape: 'box'}; s = [p.width, p.height, p.depth]; }
    else if (g.type === 'PlaneGeometry') { spec = {shape: 'plane'}; s = [p.width, p.height, 1]; }
    else if (g.type === 'SphereGeometry') { spec = {shape: 'sphere'}; s = [p.radius, p.radius, p.radius]; }
    else if (g.type === 'CylinderGeometry' && p.radiusTop === p.radiusBottom) { spec = {shape: 'column', sides: p.radialSegments}; s = [p.radiusTop, p.height, p.radiusTop]; }
    else if (g.type === 'CylinderGeometry') spec = {shape: 'cone', top: p.radiusTop, bottom: p.radiusBottom, height: p.height, sides: p.radialSegments};
    else if (g.type === 'CapsuleGeometry') spec = {shape: 'capsule', radius: p.radius, height: p.height ?? p.length};
    else if (g.type === 'TorusGeometry') spec = {shape: 'ring', radius: p.radius, tube: p.tube, arc: round(p.arc ?? Math.PI * 2, 1e6)};
    else return null;
    const k = JSON.stringify(spec);
    if (!geoKey.has(k)) { geoKey.set(k, geos.length); geos.push(spec); }
    return {id: geoKey.get(k), s};
  }
  const M = new THREE.Matrix4(), S = new THREE.Matrix4(), I = new THREE.Matrix4(), box = new THREE.Box3(), col = new THREE.Color();
  function put(geo, mat, m, color) {
    const e = m.elements;
    // no turn and no shear: the place and the size are enough
    const plain = [1, 2, 4, 6, 8, 9].every(i => Math.abs(e[i]) < 1e-9) && e[0] > 0 && e[5] > 0 && e[10] > 0;
    const k = `${geo}|${mat}|${plain ? 'ps' : 'm'}|${color ? 'c' : ''}`;
    let g = groups.get(k);
    if (!g) groups.set(k, g = {geo, mat, kind: plain ? 'ps' : 'm', n: 0, at: [], color: color ? [] : null});
    g.n++;
    if (plain) g.at.push(e[12], e[13], e[14], e[0], e[5], e[10]); else g.at.push(...e);
    if (color) g.color.push(color.r, color.g, color.b);
  }
  // The sky of the page is not a part of the city: its dome and its stars stay there, the bench has its own sky
  // by the hour. The stars of «Первый день» are instanced boxes without fog hundreds of kilometres away; taken as
  // bodies they stood over the bench as white dots at noon.
  const SKY_FAR = 200000;
  function isStars(o, m) {
    if (!o.isInstancedMesh || m.type !== 'MeshBasicMaterial' || m.fog !== false || !o.instanceMatrix.count) return false;
    for (let i = 0; i < o.instanceMatrix.count; i++) {   // every one of them, so a far lamp of the city is never taken for a star
      o.getMatrixAt(i, I); M.multiplyMatrices(o.matrixWorld, I);
      if (Math.hypot(M.elements[12], M.elements[13], M.elements[14]) < SKY_FAR) return false;
    }
    return true;
  }
  function walk(o) {
    if (!o.visible || o.isCamera || o.isLight || o.userData.keep) return;
    // the freighter that crosses over the city moves; the bench flies its own (settlement-scene.mjs)
    if (o === G.giant) { skipped.moving++; return; }
    if (o.isLine || o.isPoints) skipped.outlines++;
    else if (o.isSprite) {
      const rec = o.material.map && o.material.map.image && o.material.map.image.__rec;
      const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
      if (rec && rec.texts.length) labels.push({s: rec.texts[0].s, color: rec.texts[0].color, at: p.toArray().map(x => round(x)), h: round(o.scale.y)});
    } else if (o.isMesh) {
      const g = geoOf(o.geometry), m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!g) skipped[o.geometry.type === 'BufferGeometry' && m.vertexColors ? 'moving' : 'other']++;
      else if (m.side === THREE.BackSide && o.geometry.type === 'SphereGeometry') skipped.sky++;
      else if (isStars(o, m)) skipped.sky++;
      else {
        const mat = matOf(o);
        S.makeScale(...g.s);
        if (o.isInstancedMesh) {
          // every instance the page made, not only those it draws at this distance
          const n = o.instanceMatrix.count;
          for (let i = 0; i < n; i++) {
            o.getMatrixAt(i, I);
            M.multiplyMatrices(o.matrixWorld, I).multiply(S);
            put(g.id, mat, M, o.instanceColor ? col.fromArray(o.instanceColor.array, i * 3) : null);
          }
        } else put(g.id, mat, M.multiplyMatrices(o.matrixWorld, S), null);
        if (!o.isInstancedMesh) {
          const c = o.userData.collider, t = o.userData.thing;
          if (c && c.on) colliders.push([c.min.x, c.min.y, c.min.z, c.max.x, c.max.y, c.max.z].map(x => round(x)));
          if (t && t.name) {
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
            things.push({name: t.name, code: t.code || '', box: [...box.min.toArray(), ...box.max.toArray()].map(x => round(x))});
          }
        }
      }
    }
    for (const c of o.children) walk(c);
  }
  walk(scene);

  const out = [];
  for (const g of groups.values()) {
    const row = {geo: g.geo, mat: g.mat, kind: g.kind, n: g.n, at: f32.length};
    for (const x of g.at) f32.push(x);
    if (g.color) { row.color = f32.length; for (const x of g.color) f32.push(x); }
    out.push(row);
  }
  const page = fs.readFileSync(process.argv[2]);
  const {createHash} = await import('node:crypto');
  return {
    source: 'apps/greybox/day1.html', core: !!pkg, hall: !!(G.t3 && G.t3.api), sha: createHash('sha256').update(page).digest('hex').slice(0, 16),
    home: G.HOME.toArray(), t3: [...G.T3_AT], fog: scene.fog ? {color: hex(scene.fog.color), density: scene.fog.density} : null,
    counts: {...G.counts, drawn: out.reduce((a, g) => a + g.n, 0), groups: out.length, labels: labels.length, things: things.length, walls: colliders.length},
    skipped, geos, mats, groups: out, labels, things, colliders,
    data: Buffer.from(new Float32Array(f32).buffer).toString('base64')
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const to = process.argv[2];
  if (!to) { console.error('usage: node capital-gen.mjs OUT.json'); process.exit(2); }
  const c = await capture(process.argv[3] || '');
  fs.writeFileSync(to, JSON.stringify(c));
  console.log(`capital: ${c.counts.drawn} things in ${c.counts.groups} groups, ${c.counts.labels} signs, ${c.counts.walls} walls, ${c.hall ? 'with' : 'without'} the hall of Hangar Т-3, from ${c.source} ${c.sha} → ${to} (${Math.round(fs.statSync(to).size / 1024)} KB)`);
  process.exit(0);
}
