// What the city hangs along the line of the trains (showcase stage 10): the
// supports of the beam and the lamps, ribs, pipes, decks and signs on the
// walls that the train passes. Everything is found by rays against the city as
// the page draws it, so a thing sits on a wall that is there; the same city
// gives the same list. Run it again when the line or the masses change:
//
//   node apps/mvp/tools/line-dress.mjs <built page>      (apps/mvp/build.sh)
//
// Writes models/line-dress.json, which src/line-walls.mjs draws. The city in
// the core stays as it is: these are things of the picture, out of reach.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchBrowser} from './browser.mjs';
import {createLine} from '../src/line.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(process.argv[2] ?? 'dist');
const line = createLine(JSON.parse(readFileSync(resolve(here, '../models/line.json'), 'utf8')));
const city = JSON.parse(readFileSync(resolve(here, '../../../crates/cascade-core/data/mvp-places.json'), 'utf8')).city;
const REACH = 170, CELL = 20;

// ---- the city's triangles near the line, from the page
async function triangles() {
  const types = {'.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm'};
  const server = createServer(async (q, r) => {
    try { const f = resolve(root, '.' + q.url.split('?')[0]), d = await readFile(f); r.writeHead(200, {'Content-Type': types[extname(f)] ?? 'application/octet-stream'}).end(d); } catch { r.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const browser = await launchBrowser();
  const pts = [];
  for (let s = 0; s < line.length; s += 40) pts.push(line.pose(s).p);
  try {
    const p = await browser.newPage({viewport: {width: 320, height: 180}});
    await p.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`, {timeout: 300000});
    await p.waitForFunction(() => window.__mvpReady, null, {timeout: 300000});
    const b64 = await p.evaluate(([pts, R]) => {
      const M = window.__mvp;
      M.debug.jump('city-court'); M.advance(0.3); M.settle(3);
      const G = M.view.built.city.group;
      G.updateMatrixWorld(true);
      const M4 = G.matrixWorld.constructor, V = G.position.constructor, inv = G.matrixWorld.clone().invert(), out = [], q = [new V(), new V(), new V()];
      const near = (lo, hi) => pts.some((c) => [0, 1, 2].every((i) => c[i] > lo[i] - R && c[i] < hi[i] + R));
      G.traverse((m) => {
        if (!m.isMesh || !m.visible || m.material.transparent || m.material.blending === 2 || /^(tram|line|kit)|people|train|traffic|rift-haze|steam/.test(m.name)) return;
        const g = m.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
        if (!g.boundingBox) g.computeBoundingBox();
        for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
          const w = new M4();
          if (m.isInstancedMesh) { m.getMatrixAt(k, w); w.premultiply(m.matrixWorld); } else w.copy(m.matrixWorld);
          w.premultiply(inv);
          const B = g.boundingBox.clone().applyMatrix4(w);
          if (!near(B.min.toArray(), B.max.toArray())) continue;
          for (let t = 0; t < n; t += 3) {
            q.forEach((v, j) => v.fromBufferAttribute(P, I ? I.getX(t + j) : t + j).applyMatrix4(w));
            const lo = [0, 1, 2].map((i) => Math.min(...q.map((v) => v.getComponent(i)))), hi = [0, 1, 2].map((i) => Math.max(...q.map((v) => v.getComponent(i))));
            if (near(lo, hi)) for (const v of q) out.push(v.x, v.y, v.z);
          }
        }
      });
      const u = new Uint8Array(new Float32Array(out).buffer);
      let s = '';
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(s);
    }, [pts, REACH]);
    const b = Buffer.from(b64, 'base64');
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  } finally { await browser.close(); server.close(); }
}
const T = await triangles(), N = T.length / 9;
console.log(`${N} triangles near the line`);

// ---- rays
const cells = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
for (let t = 0; t < N; t++) {
  const lo = [0, 1, 2].map((i) => Math.floor(Math.min(T[t * 9 + i], T[t * 9 + 3 + i], T[t * 9 + 6 + i]) / CELL)), hi = [0, 1, 2].map((i) => Math.floor(Math.max(T[t * 9 + i], T[t * 9 + 3 + i], T[t * 9 + 6 + i]) / CELL));
  for (let x = Math.max(lo[0], -500); x <= Math.min(hi[0], 500); x++) for (let y = Math.max(lo[1], -40); y <= Math.min(hi[1], 60); y++) for (let z = Math.max(lo[2], -500); z <= Math.min(hi[2], 500); z++) {
    const k = key(x, y, z), c = cells.get(k);
    if (c) c.push(t); else cells.set(k, [t]);
  }
}
/** The first thing on the way from o along the unit d: {d, p, n} or null. */
function ray(o, d, far) {
  const c = o.map((v) => Math.floor(v / CELL)), step = d.map(Math.sign), dt = d.map((v) => Math.abs(CELL / (v || 1e-12)));
  const next = d.map((v, i) => (v ? ((c[i] + (v > 0 ? 1 : 0)) * CELL - o[i]) / v : Infinity));
  let best = far, hit = -1, at = 0;
  while (at <= best) {
    for (const t of cells.get(key(c[0], c[1], c[2])) ?? []) {
      const a = t * 9, e1 = [T[a + 3] - T[a], T[a + 4] - T[a + 1], T[a + 5] - T[a + 2]], e2 = [T[a + 6] - T[a], T[a + 7] - T[a + 1], T[a + 8] - T[a + 2]];
      const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (Math.abs(det) < 1e-9) continue;
      const r = [o[0] - T[a], o[1] - T[a + 1], o[2] - T[a + 2]], u = (r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) / det;
      if (u < 0 || u > 1) continue;
      const q = [r[1] * e1[2] - r[2] * e1[1], r[2] * e1[0] - r[0] * e1[2], r[0] * e1[1] - r[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
      if (v < 0 || u + v > 1) continue;
      const w = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
      if (w > 1e-3 && w < best) { best = w; hit = a; }
    }
    const i = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
    at = next[i]; next[i] += dt[i]; c[i] += step[i];
  }
  if (hit < 0) return null;
  const e1 = [T[hit + 3] - T[hit], T[hit + 4] - T[hit + 1], T[hit + 5] - T[hit + 2]], e2 = [T[hit + 6] - T[hit], T[hit + 7] - T[hit + 1], T[hit + 8] - T[hit + 2]];
  let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const l = Math.hypot(...n) || 1, s = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0 ? -1 : 1;
  n = n.map((v) => s * v / l);
  return {d: best, p: o.map((v, i) => v + d[i] * best), n};
}
const mad = (p, ...l) => { const o = p.slice(); for (let i = 0; i < l.length; i += 2) for (let a = 0; a < 3; a++) o[a] += l[i][a] * l[i + 1]; return o; };
const flat = (v) => { const l = Math.hypot(v[0], v[2]) || 1; return [v[0] / l, 0, v[2] / l]; };
const U = [0, 1, 0], round = (v, k = 100) => Math.round(v * k) / k;
const rnd = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const apart = (s, q) => Math.abs(((s - q + line.length * 1.5) % line.length) - line.length / 2);

// ---- the supports: a pylon from below, an arm from a wall, or a gallows from above, every 48 m
const supports = [], kinds = {down: 0, side: 0, up: 0, deep: 0, ground: 0, none: 0};
/** Metres from the rift's edge at (x, z): below zero is over the drop. */
const rift = (x, z) => Math.min(...city.river.flatMap((r) => r.points.slice(1).map((b, i) => {
  const a = r.points[i], ux = b[0] - a[0], uz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)));
  return Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k) - r.width / 2;
})));
const ground = (x, z) => 20 - (x * x + z * z) / 2e6;
for (let s = 0; s < line.length - 30; s += 48) {
  if (line.stops.some((q) => apart(s, q.s) < 30)) continue;
  const o = line.pose(s), F = flat(o.f), R = [-F[2], 0, F[0]], foot = mad(o.p, o.u, -2.6);
  const down = [[-1.4, -2], [1.4, -2], [-1.4, 2], [1.4, 2], [0, 0]].map(([x, z]) => ray(mad(foot, R, x, F, z), [0, -1, 0], 74));
  if (down.every((h) => h && h.n[1] > 0.9 && h.d > 3 && Math.abs(h.p[1] - down[4].p[1]) < 0.4)) { supports.push({s, k: 'down', to: down[4].p.map((v) => round(v))}); kinds.down++; continue; }
  const side = [-1, 1].map((e) => { const a = [-1.4, 0, 1.4].map((f) => ray(mad(foot, U, -0.4, F, f), R.map((v) => v * e), 58)); return a.every((h) => h && Math.abs(h.n[1]) < 0.3 && Math.abs(h.d - a[1].d) < 1.5) && a[1].d > 2.4 ? a[1] : null; }).filter(Boolean).sort((a, b) => a.d - b.d)[0];
  if (side) { supports.push({s, k: 'side', to: side.p.map((v) => round(v))}); kinds.side++; continue; }
  const up = [-2.2, 2.2].map((x) => ray(mad(o.p, o.r, x, o.u, 5), U, 44));
  if (up.every((h) => h && h.n[1] < -0.7) && Math.abs(up[0].p[1] - up[1].p[1]) < 3) { supports.push({s, k: 'up', to: up[0].p.map((v) => round(v))}); kinds.up++; continue; }
  // Nothing near: the ground of the port, or a pylon that comes up out of the rift's haze.
  const [x, y, z] = foot, e = rift(x, z);
  if (e > 6 && y - ground(x, z) > 3 && !city.pads.some((q) => Math.hypot(x - q.center[0], z - q.center[2]) < 46)) { supports.push({s, k: 'down', to: [x, ground(x, z), z].map((v) => round(v))}); kinds.ground++; continue; }
  if (e < -9 && (s / 48) % 2 === 0 && [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]].every(([a, b]) => !ray(mad(foot, R, a, F, b), [0, -1, 0], 420))) { supports.push({s, k: 'deep', to: [round(x), -395, round(z)]}); kinds.deep++; continue; }
  kinds.none++;
}
console.log('supports', JSON.stringify(kinds));

// ---- the walls
const walls = {sign: [], deck: [], rib: [], lamp: [], pipes: [], vent: [], slit: []}, taken = [];
/** Is the wall flat and free behind w × (y0..y1) round the hit, seen from `out` metres before it? */
function free(h, w, y0, y1, out) {
  const n = flat(h.n), t = [n[2], 0, -n[0]], m = Math.max(3, Math.ceil((y1 - y0) / 6) + 1);
  for (let i = 0; i < 3; i++) for (let j = 0; j < m; j++) {
    const o = mad(h.p, n, out, t, (i / 2 - 0.5) * w, U, y0 + (y1 - y0) * j / (m - 1)), q = ray(o, n.map((v) => -v), out + 0.6);
    if (!q || Math.abs(q.d - out) > 0.35 + h.d * 0.012) return false;
  }
  return !taken.some((b) => Math.abs((b.p[0] - h.p[0]) * n[0] + (b.p[2] - h.p[2]) * n[2]) < 4 && Math.abs((b.p[0] - h.p[0]) * t[0] + (b.p[2] - h.p[2]) * t[2]) < (b.w + w) / 2 + 0.3 && b.p[1] + b.y0 < h.p[1] + y1 && b.p[1] + b.y1 > h.p[1] + y0);
}
/** Nothing may reach into the way of the cars, the stops are built already. */
const clear = (p, r) => { for (let s = 0; s < line.length; s += 3) { const o = line.pose(s).p; if (Math.hypot(p[0] - o[0], p[2] - o[2]) < r && Math.abs(p[1] - o[1]) < 40 && Math.hypot(p[0] - o[0], p[2] - o[2]) < 3.4) return false; } return true; };
function put(kind, h, k, w, y0, y1, more = [], out = 1.2) {
  if (h.d < 3.4 + out * 0.8 || !free(h, w, y0, y1, Math.min(h.d - 0.6, 2.2 + out)) || !clear(mad(h.p, flat(h.n), out), 4)) return false;
  const n = flat(h.n);
  taken.push({p: h.p, w, y0, y1});
  walls[kind].push([...h.p.map((v) => round(v)), round(n[0], 1000), round(n[2], 1000), round(k), ...more]);
  return true;
}
const fan = (s, e, pitch, far) => {
  const o = line.pose(s), F = flat(o.f), R = [-F[2] * e, 0, F[0] * e], a = pitch * Math.PI / 180, h = ray(mad(o.p, U, 1.6), [R[0] * Math.cos(a), Math.sin(a), R[2] * Math.cos(a)], far);
  return h && Math.abs(h.n[1]) < 0.25 ? h : null;
};
const every = (kind, step, off, f) => { for (let i = 0; i < line.length / step; i++) for (const e of [-1, 1]) { const s = (i * step + (e > 0 ? off : off + step / 2)) % line.length; f(s, e, rnd(i + 17 * kind.length, e + kind.charCodeAt(0))); } };
const K = (d, a, lo, hi) => Math.max(lo, Math.min(hi, d / a));
// The big things first: they need the most room.
every('sign', 170, 40, (s, e, r) => { for (const ds of [0, 12, 24, 36, 48]) { const h = fan(s + ds, e, 0, 90); if (h && h.d > 9) { const k = K(h.d, 18, 0.7, 3); if (put('sign', {...h, p: mad(h.p, U, 2.5 * k)}, k, 13.4 * k, -2 * k, 2 * k, [Math.floor(r * 8)], 0.5)) return; } } });
every('deck', 90, 10, (s, e, r) => { for (const ds of [0, 10, 20, 30]) { const h = fan(s + ds, e, r < 0.4 ? -8 : r < 0.7 ? 0 : 9, 130); if (h && h.d > 8) { const k = K(h.d, 40, 1, 2); if (put('deck', h, k, 12.6 * k, -0.6 * k, 4.4 * k, [Math.floor(r * 4)], 2.2 * k)) return; } } });
every('rib', 9, 0, (s, e, r) => { const h = fan(s, e, 0, 130); if (!h || rnd(Math.floor(s / 90), e) > 0.62) return; const k = K(h.d, 26, 1, 3); if (Math.round(s / 9) % Math.round(k)) return; for (const y of [20, 12, 7]) if (put('rib', h, k, 1.5 * k, (-y - 2) * k, y * k, [y], 0.8 * k)) return; void r; });
let tries = 0, hung = 0;
every('lamp', 18, 6, (s, e, r) => { let seen = false; for (const ds of [0, 4, 8, 12]) { const h = fan(s + ds, e, 0, 60); if (!h) continue; seen = true; const k = K(h.d, 11, 0.8, 3); for (const y of [3.2 * k + 1, 1.2 * k, 6 * k + 1, -2 * k]) if (put('lamp', {...h, p: mad(h.p, U, y)}, k, 4 * k, -5 * k, 0.5, [r < 0.76 ? 0 : 1], 0.9 * k)) { tries++; hung++; return; } } if (seen) tries++; });
console.log(`lamps at the eyes' height: ${hung} of ${tries} places that have a wall`);
for (const pitch of [-24, -11, 13, 27]) every('lamp', 34, 6 + Math.abs(pitch), (s, e, r) => { for (const ds of [0, 6, 12, 18, 24]) { const h = fan(s + ds, e, pitch, 160); if (h && h.d > 12) { const k = K(h.d, 18, 1, 5); if (put('lamp', h, k, 4 * k, -5 * k, 0.5, [r < 0.76 ? 0 : 1], 0.9 * k)) return; } } });
every('pipes', 34, 14, (s, e, r) => { const h = fan(s + r * 8, e, 0, 120), k = h && K(h.d, 30, 1, 2.5); if (h) for (const y of [18, 9, 5]) if (put('pipes', h, k, 3.4 * k, -y * k, y * k, [y, Math.floor(r * 3)], 0.9 * k)) return; });
every('vent', 26, 3, (s, e, r) => { const h = fan(s + r * 6, e, r < 0.5 ? -5 : 6, 50); if (h) put('vent', h, K(h.d, 20, 0.8, 1.6), 5.2, -2.6, 2.6, [Math.floor(r * 9)], 0.9); });
for (const pitch of [-18, -6, 8, 20]) every('slit', 30, 9 + Math.abs(pitch), (s, e, r) => { const h = fan(s + r * 10, e, pitch, 160); if (h && h.d > 7) { const k = K(h.d, 30, 0.8, 3); put('slit', h, k, 7 * k, -0.6 * k, 0.6 * k, [r < 0.7 ? 0 : 1], 0.3); } });
const out = {comment: 'Made by tools/line-dress.mjs from the city as it is drawn; never edit by hand. walls: [x, y, z of the wall, its normal x and z, size, ...].', supports, walls};
const text = JSON.stringify(out).replace('"supports"', '\n"supports"').replace('"walls"', '\n"walls"').replace(/"(deck|rib|lamp|pipes|vent|slit)":/g, '\n"$1":');
writeFileSync(resolve(here, '../models/line-dress.json'), text + '\n');
console.log(Object.entries(walls).map(([k, v]) => `${k} ${v.length}`).join(', '), `· ${Math.round(text.length / 1024)} KB`);
