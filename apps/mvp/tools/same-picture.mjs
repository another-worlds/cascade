// Is the picture the same when what no opening shows is not drawn (ADR 0081,
// src/region/seen.mjs)? Each view is drawn twice, with the whole world and
// with what the eyes can see, and the two pictures are compared dot by dot:
// in the middle of every room, on both sides of every door, shut and open,
// before every outer opening and round the place, in eight directions.
//
// Usage: node apps/mvp/tools/same-picture.mjs DIST [--places=prison,hub] [--rooms=cell_1,hall]
//        [--turns=8] [--doors=shut|open|both] [--shots=DIR] [--worst=6]
// Needs PLAYWRIGHT and CHROME as the other tools (tools/browser.mjs); headless.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, extname, join} from 'node:path';
import {launchBrowser, rendererOf} from './browser.mjs';

const args = process.argv.slice(2), root = resolve(args.find((a) => !a.startsWith('--')) ?? 'apps/mvp/dist');
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
/** Dots that may differ in one view (of two million): an edge of a far thing, half a tone. */
const ALLOWED = Number(opt('allowed', 60));
const types = {'.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => { try { const f = resolve(root, '.' + req.url.split('?')[0]); res.writeHead(200, {'Content-Type': types[extname(f)] ?? 'application/octet-stream'}).end(await readFile(f)); } catch { res.writeHead(404).end(); } });
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const browser = await launchBrowser(), page = await browser.newPage({viewport: {width: 1920, height: 1080}});
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`, {waitUntil: 'commit', timeout: 300_000});
await page.waitForFunction(() => window.__mvpReady, null, {timeout: 300_000});
console.log('renderer:', await rendererOf(page));
await page.evaluate(() => {
  const M = window.__mvp, V = M.view, gl = V.renderer.getContext();
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), D = new Uint8Array(W * H);
  const shot = (on, to) => { V.seen.on = on; V.render(); const calls = V.renderer.info.render.calls; gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, to); return calls; };
  const png = (from) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', {willReadFrequently: true}), d = x.createImageData(W, H); for (let y = 0; y < H; y++) d.data.set(from.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; x.putImageData(d, 0, 0); return c.toDataURL('image/png').split(',')[1]; };
  window.__same = {
    /** Points to look from: [name, x, y (feet), z]. */
    points(place) {
      const P = V.built[place].plan, out = [], steps = (V.built[place].look?.P?.solids ?? []).filter((s) => s.kind === 'stairs').map((s) => ({min: [s.min[0], s.min[2]], max: [s.max[0], s.max[2]], y: s.max[1]})), floors = [...V.built[place].colliders.filter((c) => c.type === 'floor' && !steps.some((s) => c.min[0] < s.max[0] && c.max[0] > s.min[0] && c.min[1] < s.max[1] && c.max[1] > s.min[1])), ...steps];
      if (!P) return out;
      // The feet stand on the floor that is there (a stair climbs through its room); null: nobody can stand there.
      const floor = (x, y0, y1, z) => { const v = floors.filter((f) => x > f.min[0] && x < f.max[0] && z > f.min[1] && z < f.max[1] && f.y > y0 - 0.5 && f.y < y1).map((f) => f.y); return v.length ? Math.max(...v) : null; };
      for (const r of P.rooms) { const c = r.min.map((v, i) => (v + r.max[i]) / 2), y = r.raw ? floor(c[0], r.min[1], r.max[1], c[2]) : r.min[1]; if (y === null) continue; out.push([r.id, c[0], y, c[2]]); if (!r.raw && r.max[0] - r.min[0] > 6) out.push([`${r.id} corner`, r.min[0] + 0.7, r.min[1], r.min[2] + 0.7], [`${r.id} far corner`, r.max[0] - 0.7, r.min[1], r.max[2] - 0.7]); }
      for (const w of P.ways) { if (w.ax === 1 || w.as === 'open') continue; const c = w.min.map((v, i) => (v + w.max[i]) / 2), win = w.as === 'window'; for (const s of [-1, 1]) { const p = c.slice(); p[w.ax] = s < 0 ? w.min[w.ax] - (win ? 1.4 : 0.8) : w.max[w.ax] + (win ? 1.4 : 0.8); const i = P.at([p[0], win ? c[1] : w.min[1] + 1, p[2]]); if (i < 0 && w.min[1] < -1) continue; const y = i >= 0 ? (P.rooms[i].raw ? floor(p[0], P.rooms[i].min[1], P.rooms[i].max[1], p[2]) : P.rooms[i].min[1]) : win ? 0 : w.min[1]; if (y !== null) out.push([`${w.as} ${w.i} ${s < 0 ? 'before' : 'behind'}`, p[0], y, p[2]]); } }
      const R = P.size + 6; for (let i = 0; i < 6; i++) out.push([`round ${i}`, Math.cos(i * 1.047) * R, 0, Math.sin(i * 1.047) * R]);
      return out;
    },
    doors(place, how) { for (const d of Object.values(V.built[place].doors ?? {})) { d.was ??= [d.lock, d.hold]; if (how === 'open') { d.lock = null; d.hold = 'open'; d.pair0 ??= d.pair; d.pair = null; } else { [d.lock, d.hold] = d.was; if (d.pair0) d.pair = d.pair0; } } M.advance(2.5); },
    at(place, x, y, z, yaw, pitch) {
      const g = M.game.g; g.seated = false; g.frame = g.frames[place]; const b = g.body; b.pos = [x, y, z]; b.vel = [0, 0, 0]; b.yaw = yaw; b.pitch = pitch; const P = V.built[place].plan, r = P?.rooms[P.at([x, y + 0.5, z], 0.1)], low = !!r && r.max[1] - r.min[1] < 1.7; b.crouch = low ? 1 : 0; g.crouch = low;
    },
    view(place, x, y, z, yaw, pitch) {
      this.at(place, x, y, z, yaw, pitch); M.liveFrame(1e-4);
      // Where no light comes from outside the sun is out too (seen.mjs): the whole picture is taken without it.
      V.seen.info.atOnce = true;
      const c1 = shot(true, B), dark = V.seen.info.dark, sees = V.seen.info.rooms.length, was = V.sun.intensity; if (dark) V.sun.intensity = 0;
      const c0 = shot(false, A); V.sun.intensity = was; V.seen.on = true;
      // A seam one dot wide between two pieces of a wall shows the light of what is behind it, or does not:
      // only a dot with all four neighbours different counts.
      let n = 0, soft = 0, seam = 0; D.fill(0);
      for (let i = 0, k = 0; i < A.length; i += 4, k++) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d > 10) { D[k] = 1; seam++; } else if (d > 2) soft++; }
      for (let k = W; seam && k < D.length - W; k++) if (D[k] && D[k - 1] && D[k + 1] && D[k - W] && D[k + W]) n++;
      return {n, soft, seam, whole: c0, seen: c1, dark, rooms: sees};
    },
    pictures: () => [png(A), png(B)],
  };
});
const dir = opt('shots', null); if (dir) await mkdir(dir, {recursive: true});
const wanted = opt('places', null)?.split(',') ?? await page.evaluate(() => Object.entries(__mvp.view.built).filter(([, b]) => b.plan).map(([id]) => id));
const only = opt('rooms', null)?.split(','), turns = Number(opt('turns', 8)), states = opt('doors', 'both') === 'both' ? ['shut', 'open'] : [opt('doors')];
let bad = 0, views = 0;
for (const place of wanted) {
  await page.evaluate((p) => { __mvp.debug.jump('look-garrison-yard'); __same.at(p, 0, 0, 0, 0, 0); __mvp.advance(0.5); __mvp.settle(20); }, place);
  const points = (await page.evaluate((p) => __same.points(p), place)).filter((p) => !only || only.some((o) => p[0].startsWith(o)));
  for (const state of states) {
    const rows = [];
    await page.evaluate(([p, s]) => __same.doors(p, s), [place, state]);
    let whole = 0, seen = 0;
    for (const [name, x, y, z] of points) for (let t = 0; t < turns; t++) {
      const yaw = t * Math.PI * 2 / turns + 0.13, pitch = [0, -0.35, 0, 0.3][t % 4];
      const r = await page.evaluate((a) => __same.view(...a), [place, x, y, z, yaw, pitch]);
      views++; whole += r.whole; seen += r.seen; rows.push({name, x, y, z, t, ...r});
      if (r.n > ALLOWED) { bad++; if (dir && r.n > ALLOWED) { const [a, b] = await page.evaluate(() => __same.pictures()); const f = `${place}-${state}-${name.replace(/[^\wа-я]+/gi, '_')}-${t}`; if (rows.filter((q) => q.n > ALLOWED).length <= Number(opt('worst', 6))) { await writeFile(join(dir, f + '-whole.png'), Buffer.from(a, 'base64')); await writeFile(join(dir, f + '-seen.png'), Buffer.from(b, 'base64')); } } }
    }
    const worst = rows.filter((r) => r.n > ALLOWED).sort((a, b) => b.n - a.n);
    console.log(`${place} · doors ${state}: ${rows.length} views, ${worst.length} differ · calls ${Math.round(whole / rows.length)} → ${Math.round(seen / rows.length)} · soft (3…10 of 255) at most ${Math.max(...rows.map((r) => r.soft))}`);
    for (const r of worst.slice(0, 14)) console.log(`   ${r.name} turn ${r.t} (${[r.x, r.y, r.z].map((v) => v.toFixed(1)).join(' ')}): ${r.n} dots, soft ${r.soft}, calls ${r.whole} → ${r.seen}${r.dark ? ', dark' : ''}`);
  }
  await page.evaluate((p) => __same.doors(p, 'shut'), place);
}
console.log(`${views} views, ${bad} differ by more than ${ALLOWED} dots of ${1920 * 1080}${errors.length ? ` · PAGE ERRORS ${errors.join(' | ')}` : ''}`);
await browser.close(); server.close();
if (bad || errors.length) process.exit(1);
