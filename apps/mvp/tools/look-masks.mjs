// The city as a black shape from eight sides and from above (dev/look-bench.mjs, look.mask), for dev/look-skyline.py.
//
// Usage: node tools/look-masks.mjs BUILD_DIR OUT_DIR --scene=NAME [--centre=x,z] [--name=PREFIX]
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2), [build, out] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
await mkdir(out, {recursive: true});
const root = resolve(build), types = {'.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { const data = await readFile(file); res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(data); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser(), scene = opt.scene ?? 'raft', name = opt.name ?? scene, [cx, cz] = String(opt.centre ?? '0,0').split(',').map(Number);
try {
  const p = await browser.newPage({viewport: {width: 640, height: 360}});
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/look.html?fixed=1&scene=${scene}`);
  await p.waitForFunction(() => window.lookReady === true, null, {timeout: 120000});
  const save = async (file, o) => writeFile(join(out, file), Buffer.from((await p.evaluate((o) => look.mask(o), o)).split(',')[1], 'base64'));
  for (let az = 0; az < 360; az += 45) await save(`${name}-${String(az).padStart(3, '0')}.png`, {az, centre: [cx, 20, cz]});
  await save(`${name}-top.png`, {top: true, wide: 12000, px: 2400, centre: [cx, 20, cz]});
  console.log(name, 'nine shapes');
} finally { await browser.close(); server.close(); }
