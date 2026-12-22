// Pictures of the main station's berth Д1 (showcase stage 3, 22.12) from the
// real page in headless Chromium: the quantum exit, the approach with the
// dispatcher's clearance, the landing, the walk out over the glass walkway to
// the gallery window. One page, every picture through the debugger's jumps
// and window.__mvp, Full HD.
//
// Usage: node tools/dock-shots.mjs BUILD_DIR OUT_DIR [--only=name,name] [--breakdown] [--png]
// Writes OUT_DIR/<name>.jpg and OUT_DIR/shots.json; prints draw calls per picture.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (!build || !outDir) { console.error('usage: node tools/dock-shots.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const only = opt.only ? new Set(String(opt.only).split(',')) : null;
const pw = process.env.PLAYWRIGHT ?? '/home/claude/tools/node_modules/playwright/index.mjs';
const chrome = process.env.CHROME ?? (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
const {chromium} = existsSync(pw) ? await import(pathToFileURL(resolve(pw)).href) : await import('playwright');
await mkdir(outDir, {recursive: true});
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');

/* eslint-disable no-undef */
// Each picture: a jump, then a setup run in the page (look in degrees: yaw 0 = −z, −90 = +x).
const SHOTS = [
  {name: 'dk-01-qt-exit', jump: 'station-approach', setup: () => { __mvp.advance(0.3); }},
  {name: 'dk-02-approach-3km', jump: 'station-d1-approach-3km', setup: () => { __mvp.advance(1.5); }},
  {name: 'dk-02b-approach-3km-mfd', jump: 'station-d1-approach-3km', setup: () => { __mvp.advance(1.5); __mvp.look(18, -30); __mvp.advance(0.3); }},
  {name: 'dk-03-approach-500m', jump: 'station-d1-approach-500m', setup: () => { __mvp.advance(1.2); }},
  {name: 'dk-03b-approach-150m', jump: 'station-d1-approach-150m', setup: () => { __mvp.advance(1.2); }},
  {name: 'dk-04-landed-seat', jump: 'station-pad-1-seat', setup: () => { __mvp.advance(1.0); }},
  {name: 'dk-05-stair-foot', jump: 'station-d1-stair', setup: () => { __mvp.advance(0.4); }},
  {name: 'dk-05b-deck-lift', jump: 'station-d1-stair', setup: () => { __mvp.look(-140, -8); __mvp.advance(0.4); }},
  {name: 'dk-05c-deck-tower', jump: 'station-d1-stair', setup: () => { __mvp.look(70, 14); __mvp.advance(0.4); }},
  {name: 'dk-06-walkway', jump: 'station-d1-walkway', setup: () => { __mvp.advance(0.4); }},
  {name: 'dk-06b-walkway-ahead', jump: 'station-d1-walkway', setup: () => { __mvp.look(0, 2); __mvp.advance(0.4); }},
  {name: 'dk-07-gallery-window', jump: 'station-d1-gallery', setup: () => { __mvp.advance(0.4); }},
  {name: 'dk-07b-gallery-ship', jump: 'station-d1-gallery', setup: () => { __mvp.look(160, -10); __mvp.advance(0.4); }},
  {name: 'dk-08-concourse', jump: 'station-d1-concourse', setup: () => { __mvp.advance(0.4); }},
  {name: 'dk-09-flyby', jump: 'station-d1-flyby', setup: () => { __mvp.advance(0.4); }},
];

const browser = await chromium.launch({executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--use-gl=angle']});
const report = [];
try {
  const p = await browser.newPage({viewport: {width: 1920, height: 1080}});
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`);
  await p.waitForFunction(() => window.__mvpReady === true, null, {timeout: 180000});
  for (const s of SHOTS) {
    if (only && !only.has(s.name)) continue;
    const r = await p.evaluate((id) => (__mvp.debug.list().some((e) => e.id === id) ? __mvp.debug.jump(id) : null), s.jump);
    if (!r) { console.log('no jump', s.jump); continue; }
    if (s.setup) await p.evaluate(s.setup);
    const stats = await p.evaluate(() => __mvp.settle(Number(new URLSearchParams(location.search).get('settle') ?? 8)));
    const file = join(outDir, `${s.name}.${opt.png ? 'png' : 'jpg'}`);
    await p.screenshot({path: file, timeout: 300000, ...(opt.png ? {} : {type: 'jpeg', quality: 88})});
    const st = await p.evaluate(() => { const s = __mvp.state(); return {frame: s.frame, visor: s.visor, body: s.bodyPos.map((x) => +x.toFixed(2))}; });
    const bd = opt.breakdown ? await p.evaluate(() => __mvp.drawBreakdown(14)) : null;
    if (bd) console.log('  draws', JSON.stringify(bd.top));
    report.push({name: s.name, calls: stats.calls, triangles: stats.triangles, ...st});
    console.log(s.name, JSON.stringify({calls: stats.calls, tris: stats.triangles, ...st}));
  }
  for (const e of errors.slice(0, 20)) console.log('ERR', e);
  await writeFile(join(outDir, 'shots.json'), JSON.stringify(report, null, 1));
} finally {
  await browser.close();
  server.close();
}
