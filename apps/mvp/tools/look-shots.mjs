// Pictures of the samples of the ring lines' look (dev/look-bench.mjs).
//
// Usage: node tools/look-shots.mjs BUILD_DIR OUT_DIR --scene=raft [--views=1,2] [--city] [--w=1920 --h=1080] [--t=S]
//        [--at=x,y,z,tx,ty,tz[,fov]]   free pictures, several with «;» between them, in the city's metres
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2), [build, outDir] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
await mkdir(outDir, {recursive: true});
const root = resolve(build), types = {'.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { const data = await readFile(file); res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(data); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser(), scene = opt.scene ?? 'raft';
try {
  const p = await browser.newPage({viewport: {width: Number(opt.w ?? 1920), height: Number(opt.h ?? 1080)}});
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/look.html?fixed=1&scene=${scene}&t=${opt.t ?? 0}${opt.city ? '&city=1' : ''}`);
  await Promise.race([p.waitForFunction(() => window.lookReady === true, null, {timeout: 420000}), new Promise((_, no) => p.on('pageerror', no))]).catch((e) => errors.push(e.message));
  if (errors.length) { for (const e of errors.slice(0, 12)) console.log('ERR', e); if (!await p.evaluate(() => window.lookReady === true)) throw new Error('the page did not open'); }
  const shots = opt.at ? String(opt.at).split(';').map((s, i) => [`at${i + 1}`, s.split(',').map(Number)])
    : (opt.views ? String(opt.views).split(',').map(Number) : await p.evaluate(() => look.SCENES[new URLSearchParams(location.search).get('scene')].views.map((_, i) => i + 1))).map((n) => [`${n}`, n]);
  if (opt.eval) console.log(await p.evaluate(String(opt.eval)));
  for (const [n, s] of shots) {
    await p.evaluate((s) => { if (Array.isArray(s)) look.at(s.slice(0, 3), s.slice(3, 6), s[6] ?? 75); else look.go(s - 1); look.shoot(8); }, s);
    const st = await p.evaluate(() => look.shoot(3, 0));
    await p.screenshot({path: join(outDir, `${scene}-${n}.jpg`), type: 'jpeg', quality: 90});
    console.log(scene, n, JSON.stringify(st));
  }
  for (const e of errors.slice(0, 12)) console.log('ERR', e);
} finally { await browser.close(); server.close(); }
