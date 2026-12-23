// What of a place's own look stands where a plate or a vent of a chamber hangs
// (ADR 0088). The generator (gen-locks.mjs) knows the solids and the things
// under the hand, not what only the look draws: a pipe, a map on the wall,
// rough rock. This goes through every triangle of the built places in Node and
// names what is in the way; the exceptions are written in gen-locks.mjs. The
// chambers are read from data/mvp-locks.json, so a changed plate needs no build.
//
// Usage: node tools/check-plates.mjs BUILD_DIR [--only=hub,prison]
import {readFileSync, writeFileSync, unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {openNodePage} from './node-page.mjs';

const [build] = process.argv.slice(2).filter((a) => !a.startsWith('--')), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
if (!build) { console.error('usage: node tools/check-plates.mjs BUILD_DIR [--only=hub,prison]'); process.exit(2); }
const DATA = JSON.parse(readFileSync(new URL('../../../crates/cascade-core/data/mvp-locks.json', import.meta.url), 'utf8'));
// The page lets its arrays go once the card has them (region/slim.mjs, seen.mjs): here they have to stay.
const kept = join(build, 'main-keep.js');
writeFileSync(kept, readFileSync(join(build, 'main.js'), 'utf8').replaceAll('this.array=null', '0'));
let page;
try { page = await openNodePage(build, undefined, 'main-keep.js'); } finally { unlinkSync(kept); }

/* eslint-disable no-undef */
const rows = await page.evaluate(([only, at]) => {
  const V = window.__mvp.view, out = [];
  for (const [place, list] of Object.entries(at)) {
    const root = V.built[place]?.group;
    if (!root || (only && !only.includes(place))) continue;
    const boxes = list.flatMap((c) => [...c.panels.map((q) => ({...q, id: `${place}/${c.id} ${q.at}`, w: 0.318, h: 0.288, d: 0.05})), ...c.vents.map((q, i) => ({...q, id: `${place}/${c.id} vent ${i}`, w: 0.25, h: 0.115, d: 0.034}))]).map((q) => {
      // What is flatter than the plate itself is behind its back.
      const n = q.n[0] ? 0 : 2, u = 2 - n, lo = q.pos.slice(), hi = q.pos.slice(), a = q.pos[n] + q.n[n] * q.d, z = q.pos[n] + q.n[n] * 0.3;
      lo[u] -= q.w; hi[u] += q.w; lo[1] -= q.h; hi[1] += q.h; lo[n] = Math.min(a, z); hi[n] = Math.max(a, z);
      return {id: q.id, lo, hi, hit: {}};
    });
    const meets = (lo, hi, b) => [0, 1, 2].every((i) => lo[i] < b.hi[i] && hi[i] > b.lo[i]);
    const span = (pts) => [[0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))), [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])))];
    const go = (o, m, path) => {
      if (/^locks:/.test(o.name)) return;
      if (o.matrixAutoUpdate) o.updateMatrix();
      const w = m ? m.clone().multiply(o.matrix) : o.matrix.clone().identity(), name = `${path}/${o.name || o.type}`, P = o.isMesh && o.geometry?.attributes?.position, I = o.geometry?.index;
      if (P?.array && (!I || I.array)) {
        const put = (e, x, y, z) => [0, 1, 2].map((k) => e[k] * x + e[k + 4] * y + e[k + 8] * z + e[k + 12]), sets = [w];
        if (o.isInstancedMesh) { sets.pop(); for (let i = 0; i < o.count; i++) { const q = w.clone(); o.getMatrixAt(i, q); sets.push(w.clone().multiply(q)); } }
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const {min: a, max: b} = o.geometry.boundingBox;
        for (const {elements: e} of sets) {
          const [l0, h0] = span([a.x, b.x].flatMap((x) => [a.y, b.y].flatMap((y) => [a.z, b.z].map((z) => put(e, x, y, z))))), some = boxes.filter((q) => meets(l0, h0, q));
          if (some.length) for (let i = 0, n = I ? I.count : P.count; i < n; i += 3) {
            const [lo, hi] = span([0, 1, 2].map((k) => { const j = I ? I.getX(i + k) : i + k; return put(e, P.getX(j), P.getY(j), P.getZ(j)); }));
            for (const q of some) if (meets(lo, hi, q)) { const h = (q.hit[name] ??= {n: 0, lo, hi}); h.n++; h.lo = h.lo.map((v, k) => Math.min(v, lo[k])); h.hi = h.hi.map((v, k) => Math.max(v, hi[k])); }
          }
        }
      }
      for (const c of o.children) go(c, w, name);
    };
    go(root, null, '');
    for (const b of boxes) out.push([b.id, Object.entries(b.hit).map(([k, h]) => `${k} ×${h.n} [${h.lo.map((v) => v.toFixed(2))}]…[${h.hi.map((v) => v.toFixed(2))}]`)]);
  }
  return out;
}, [only, DATA.at]);
const bad = rows.filter((r) => r[1].length);
for (const [id, l] of bad) console.log(`${id}\n${l.map((h) => `    ${h}`).join('\n')}`);
console.log(`${rows.length} plates and vents, ${bad.length} covered by the look of their places`);
process.exit(bad.length ? 1 : 0);
