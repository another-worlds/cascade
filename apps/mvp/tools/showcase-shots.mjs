// Pictures of the showcase route (apartment, lift, street, hall, pad, take-off)
// from the real page in headless Chromium: one page, every picture through
// the debugger's jumps and window.__mvp, Full HD.
//
// Usage: node tools/showcase-shots.mjs BUILD_DIR OUT_DIR [--only=name,name]
// Writes OUT_DIR/<name>.jpg (or .png with --png) and prints draw calls per picture.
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
// Each picture: a jump (or none), then a setup run in the page.
const SHOTS = [
  {name: '01-wake', jump: 'city-home-wake', setup: () => { __mvp.advance(0.5); }},
  {name: '02-wake-sitting', jump: 'city-home-wake', setup: () => { __mvp.advance(2.2); }},
  {name: '03-apartment', jump: 'city-hab', setup: () => { __mvp.look(-160, -8); __mvp.advance(0.1); }},
  {name: '04-window', jump: 'city-home-window', setup: () => __mvp.advance(0.1)},
  {name: '05-kitchen', jump: 'city-hab', setup: () => { __mvp.look(100, -18); __mvp.advance(0.1); }},
  {name: '06-lift-top', jump: 'city-lift-top', setup: () => __mvp.advance(0.1)},
  {name: '07-lift-ride', jump: 'city-lift-top', setup: () => { __mvp.input({KeyE: true}); __mvp.input({KeyE: false}); __mvp.runUntil('api.home.st.lift.y < 90', 30); __mvp.look(-95, -14); __mvp.advance(0.05); }},
  {name: '08-lobby', jump: 'city-lobby', setup: () => __mvp.advance(0.1)},
  {name: '09-street-tower', jump: 'city-street', setup: () => __mvp.advance(0.1)},
  {name: '10-street-west', jump: 'city-street-west', setup: () => __mvp.advance(0.1)},
  {name: '11-street-mid', jump: 'city-street-west', setup: () => { const g = __mvp.game.g; g.body.pos[0] = -12; g.body.pos[2] = -26; __mvp.look(-120, 4); __mvp.advance(0.1); }},
  {name: '12-hall', jump: 'city-hall', setup: () => __mvp.advance(0.1)},
  {name: '13-pad-ship', jump: 'city-pad-1', setup: () => { __mvp.look(150, 6); __mvp.advance(0.1); }},
  {name: '14-takeoff-500m', jump: 'stage-scale-city', setup: () => {
    const f = __mvp.game.g.frames.city;
    __mvp.core.act(JSON.stringify({kind: 'debug_warp', pos: f.toSys([-500, 520, -300]), forward: f.dirToSys([1, -0.35, 0.25]), up: f.dirToSys([0, 1, 0]), name: 'shot'}));
    __mvp.game.step(0); __mvp.game.g.lastEye = null; __mvp.advance(0.05);
  }},
  {name: '15-takeoff-5km', jump: 'stage-scale-city', setup: () => {
    const f = __mvp.game.g.frames.city;
    __mvp.core.act(JSON.stringify({kind: 'debug_warp', pos: f.toSys([-3500, 5000, -3000]), forward: f.dirToSys([0.55, -0.62, 0.45]), up: f.dirToSys([0, 1, 0]), name: 'shot'}));
    __mvp.game.step(0); __mvp.game.g.lastEye = null; __mvp.advance(0.05);
  }},
  {name: '16-orbit', jump: 'orbit', setup: () => __mvp.advance(0.05)},
];

const browser = await chromium.launch({executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--use-gl=angle']});
const report = [];
try {
  const p = await browser.newPage({viewport: {width: 1920, height: 1080}});
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1&settle=${opt.settle ?? 4}`);
  await p.waitForFunction(() => window.__mvpReady === true, null, {timeout: 180000});
  for (const s of SHOTS) {
    if (only && !only.has(s.name)) continue;
    if (s.jump) {
      const r = await p.evaluate((id) => __mvp.debug.jump(id), s.jump);
      if (!r) { console.log('no jump', s.jump); continue; }
    }
    if (s.setup) await p.evaluate(s.setup);
    const ts = Date.now();
    const stats = await p.evaluate(() => __mvp.settle(Number(new URLSearchParams(location.search).get('settle') ?? 10)));
    console.log('  settle ms', Date.now() - ts);
    const file = join(outDir, `${s.name}.${opt.png ? 'png' : 'jpg'}`);
    const t0 = Date.now();
    await p.screenshot({path: file, timeout: 300000, ...(opt.png ? {} : {type: 'jpeg', quality: 88})});
    console.log('  shot ms', Date.now() - t0);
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
