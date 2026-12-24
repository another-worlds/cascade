// The rings against the city as it is drawn, ground and small parts included (the list of solids that rings.mjs reads is coarser):
//   node drawn.mjs BUILD_DIR MVP_DIR      BUILD_DIR: a ready build of the city; MVP_DIR: apps/mvp of the branch claude/2026-12-23-city
// The drawn triangles near the six bodies go into cells of 4 x 4 m with a bit for every 4 m of height; then the tube of both decks
// (7 m to each side of the middle, 13 m down, 5 m up) is led along each way. The far half is not checked. Headless, some 40 s.
import {createServer} from 'node:http'; import {once} from 'node:events'; import {readFile} from 'node:fs/promises'; import {readFileSync} from 'node:fs'; import {resolve, sep, extname, join} from 'node:path'; import {pathToFileURL} from 'node:url';
const [build, mvp] = process.argv.slice(2).map((p) => resolve(p)), load = (p) => import(pathToFileURL(join(mvp, p)).href), {launchBrowser} = await load('tools/browser.mjs'), {createLine} = await load('src/line.mjs');
const R = JSON.parse(readFileSync(new URL('./rings.json', import.meta.url), 'utf8')), types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'};
const server = createServer(async (q, r) => { const f = resolve(build, '.' + decodeURIComponent(q.url.split('?', 1)[0])); if (!f.startsWith(build + sep)) return r.writeHead(403).end(); try { const d = await readFile(f); r.writeHead(200, {'Content-Type': types[extname(f)] ?? 'application/octet-stream'}).end(d); } catch { r.writeHead(404).end(); } });
server.listen(0, '127.0.0.1'); await once(server, 'listening'); const browser = await launchBrowser(), B = {x0: -2500, z0: -2800, nx: 1220, nz: 900, c: 4, y0: -3.6}; let V;
try {
  const p = await browser.newPage({viewport: {width: 320, height: 180}}); await p.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`); await p.waitForFunction(() => window.__mvpReady === true, null, {timeout: 90000});
  await p.evaluate(() => __mvp.debug.jump('city-court')); await p.evaluate(() => __mvp.settle(4));
  const b64 = await p.evaluate((B) => {
    const G = __mvp.view.built.city.group, inv = G.matrixWorld.clone().invert(), V = new Uint32Array(B.nx * B.nz), X1 = B.x0 + B.nx * B.c, Z1 = B.z0 + B.nz * B.c;
    G.traverse((m) => { if (!m.isMesh || !m.geometry.attributes.position) return; let n = m, nm = ''; while (n && n !== G) { if (n.name) nm = n.name + '/' + nm; n = n.parent; } if (/^(tram|line)/.test(m.name) || /line:stop|tram|perron|people|crowd|traffic|flyer|sky/.test(nm)) return;
      const A = m.geometry.attributes.position, I = m.geometry.index, N = I ? I.count : A.count, many = m.isInstancedMesh ? m.count : 1, base = inv.clone().multiply(m.matrixWorld), v = m.position.clone(), T = new Float32Array(A.count * 3);
      for (let c = 0; c < many; c++) { const M = base.clone(); if (m.isInstancedMesh) { const L = base.clone(); m.getMatrixAt(c, L); M.multiply(L); } for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(M); T[3 * i] = v.x; T[3 * i + 1] = v.y; T[3 * i + 2] = v.z; }
        for (let t = 0; t < N; t += 3) { const a = 3 * (I ? I.getX(t) : t), b = 3 * (I ? I.getX(t + 1) : t + 1), d = 3 * (I ? I.getX(t + 2) : t + 2);
          if (Math.max(T[a + 1], T[b + 1], T[d + 1]) < -3.6 || Math.min(T[a + 1], T[b + 1], T[d + 1]) > 124 || Math.max(T[a], T[b], T[d]) < B.x0 || Math.min(T[a], T[b], T[d]) > X1 || Math.max(T[a + 2], T[b + 2], T[d + 2]) < B.z0 || Math.min(T[a + 2], T[b + 2], T[d + 2]) > Z1) continue;
          const big = Math.max(Math.abs(T[b] - T[a]) + Math.abs(T[b + 1] - T[a + 1]) + Math.abs(T[b + 2] - T[a + 2]), Math.abs(T[d] - T[a]) + Math.abs(T[d + 1] - T[a + 1]) + Math.abs(T[d + 2] - T[a + 2]), Math.abs(T[d] - T[b]) + Math.abs(T[d + 1] - T[b + 1]) + Math.abs(T[d + 2] - T[b + 2])); if (big > 4000) continue; const S = Math.max(1, Math.ceil(big / 3));
          for (let e = 0; e <= S; e++) for (let f = 0; f <= S - e; f++) { const g = S - e - f, y = (T[a + 1] * e + T[b + 1] * f + T[d + 1] * g) / S; if (y < -3.6 || y >= 124) continue; const x = Math.floor(((T[a] * e + T[b] * f + T[d] * g) / S - B.x0) / B.c), z = Math.floor(((T[a + 2] * e + T[b + 2] * f + T[d + 2] * g) / S - B.z0) / B.c); if (x < 0 || z < 0 || x >= B.nx || z >= B.nz) continue; V[z * B.nx + x] |= 1 << Math.floor((y - B.y0) / 4); } } }
      });
    const u8 = new Uint8Array(V.buffer); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s);
  }, B); V = new Uint32Array(new Uint8Array(Buffer.from(b64, "base64")).buffer);
} finally { await browser.close(); server.close(); }
const disc = (x, z, r) => { let b = 0; for (let i = Math.floor((x - r - B.x0) / 4); i <= Math.floor((x + r - B.x0) / 4); i++) for (let j = Math.floor((z - r - B.z0) / 4); j <= Math.floor((z + r - B.z0) / 4); j++) { if (i < 0 || j < 0 || i >= B.nx || j >= B.nz) continue; const cx = Math.max(B.x0 + i * 4 - x, 0, x - B.x0 - i * 4 - 4), cz = Math.max(B.z0 + j * 4 - z, 0, z - B.z0 - j * 4 - 4); if (Math.hypot(cx, cz) < r) b |= V[j * B.nx + i]; } return b >>> 0; };
const band = (lo, hi) => { let b = 0; for (let k = Math.max(0, Math.floor((lo - B.y0) / 4)); k <= Math.min(31, Math.floor((hi - B.y0) / 4)); k++) b |= 1 << k; return b >>> 0; };
let bad = 0; for (const r of R.rings) { const l = createLine({points: r.near, stops: [{at: [r.near[0][0], r.near[0][2]]}], trains: 1, speed: 40, accel: 1.2, side: 1.2, dwell: 45, bank: 0}); let n = 0, hit = 0, steep = 0;
  for (let s = 0; s < l.length; s += 10) { const p = l.pose(s).p, q = l.pose((s + 40) % l.length).p; n++; steep = Math.max(steep, Math.abs(q[1] - p[1]) / Math.hypot(q[0] - p[0], q[2] - p[2])); if (disc(p[0], p[2], 7) & band(p[1] - 13, p[1] + 5)) { hit++; console.log('  touches', p.map(Math.round).join()); } }
  bad += hit; console.log(`${r.name}: ${n} точек через 10 м, касаний ${hit}; самый крутой уклон ${(steep * 100).toFixed(1)} %`); }
process.exitCode = bad ? 1 : 0;
