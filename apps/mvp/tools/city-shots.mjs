// Pictures of the city's main walk (flat, corridor, lift, house, court, well,
// passage, terminal, berth, train, the city outside) from the same points in
// every build: «было» and «стало» are two runs of this tool.
//
// Usage: node tools/city-shots.mjs BUILD_DIR OUT_DIR [--only=court,well] [--w=1920 --h=1080] [--jpg]
//        [--at=x,y,z,tx,ty,tz[,fov]]   free pictures, several with «;» between them: the eyes and what they look at, in the city's metres
//        [--every=S,N]   N pictures of each view, S seconds of the world between them: what moves there
// Prints the draw calls of every picture. Headless; Playwright as in tools/browser.mjs.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const Y = 20, FY = 140, E = 1.65;
/** name: {jump} a debugger's point, or {eye, to} in the city's metres; `jump` before `eye` opens the place first. */
const SHOTS = {
  flat: {jump: 'city-home-kitchen'}, window: {jump: 'city-home-window'}, corridor: {jump: 'city-home-corridor'}, 'lift-top': {jump: 'city-lift-top'},
  lobby: {jump: 'city-lobby'}, 'lobby-door': {jump: 'city-lobby', eye: [47, Y + E, -57.5], to: [47, Y + 1.7, -45]},
  court: {jump: 'city-court'}, 'court-house': {jump: 'city-court', eye: [47, Y + E, -47], to: [45.6, Y + 2.3, -36]},
  'court-back': {jump: 'city-court', eye: [39.4, Y + E, -38.4], to: [48.5, Y + 3.2, -47.5]}, 'court-up': {jump: 'city-court', eye: [42.2, Y + E, -35.4], to: [47, Y + 9.5, -45]},
  pass1: {jump: 'city-court', eye: [37, Y + E, -41.6], to: [16, Y + 1.7, -41.6]}, well: {jump: 'city-shaft'}, 'well-back': {jump: 'city-shaft', eye: [2.2, Y + E, -24], to: [12, Y + 1.2, -44]},
  passage: {jump: 'city-passage'}, crossing: {jump: 'city-crossing'}, hall: {jump: 'city-hall'}, engine: {jump: 'city-engine'}, gate: {jump: 'city-gate'}, berth: {jump: 'city-berth'},
  'to-train': {jump: 'city-to-train'}, platform: {jump: 'city-stop'}, lookout: {jump: 'city-lookout'}, car: {jump: 'city-tram'},
  roofs: {jump: 'city-court', eye: [-260, Y + 150, -190], to: [260, Y + 40, -20], far: true},
};
const names = opt.at ? [] : Object.keys(SHOTS).filter((n) => !opt.only || String(opt.only).split(',').includes(n));
if (opt.at) String(opt.at).split(';').forEach((q, i, all) => { const v = q.split(',').map(Number), n = all.length > 1 ? `at${i + 1}` : 'at'; SHOTS[n] = {jump: opt.jump ?? 'city-court', eye: v.slice(0, 3), to: v.slice(3, 6), fov: v[6]}; names.push(n); });
await mkdir(outDir, {recursive: true});
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { const data = await readFile(file); res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(data); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser();
try {
  const p = await browser.newPage({viewport: {width: Number(opt.w ?? 1920), height: Number(opt.h ?? 1080)}});
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`);
  await p.waitForFunction(() => window.__mvpReady === true, null, {timeout: 240000});
  const [gap, times] = opt.every ? String(opt.every).split(',').map(Number) : [0, 1];
  for (const n of names) {
    const s = SHOTS[n];
    const ok = await p.evaluate((id) => __mvp.debug.jump(id), s.jump);
    if (!ok) { console.log(`no point ${s.jump}`); continue; }
    // No help lines over the picture.
    await p.evaluate(() => { const g = __mvp.game.g; g.hintUntil = -1; g.toast = null; });
    if (s.fov) await p.evaluate((f) => __mvp.setFov(f), s.fov);
    if (s.eye) {
      await p.evaluate(({eye, to}) => {
        const b = __mvp.game.g.body, d = to.map((v, i) => v - eye[i]), l = Math.hypot(...d);
        b.pos[0] = eye[0]; b.pos[1] = eye[1] - 1.65; b.pos[2] = eye[2]; b.vel.fill(0);
        b.yaw = Math.atan2(-d[0], -d[2]); b.pitch = Math.asin(d[1] / l);
      }, s);
    }
    if (!s.far && !s.eye) await p.evaluate(() => __mvp.advance(0.1));
    for (let i = 0; i < times; i++) {
      if (i) await p.evaluate(({eye, dt}) => { const b = __mvp.game.g.body, at = [b.yaw, b.pitch]; for (let k = 0; k < dt * 10; k++) __mvp.liveFrame(0.1); if (eye) { b.pos[0] = eye[0]; b.pos[1] = eye[1] - 1.65; b.pos[2] = eye[2]; b.vel.fill(0); } [b.yaw, b.pitch] = at; }, {eye: s.eye, dt: gap});
      if (i) await p.evaluate(() => { const g = __mvp.game.g; g.hintUntil = -1; g.toast = null; });
      const st = await p.evaluate(() => __mvp.settle(4));
      const file = join(outDir, `${n}${times > 1 ? `-${String(i).padStart(2, '0')}` : ''}.${opt.jpg ? 'jpg' : 'png'}`);
      await p.screenshot({path: file, ...(opt.jpg ? {type: 'jpeg', quality: 90} : {})});
      if (!i) console.log(n, JSON.stringify({calls: st.calls, triangles: st.triangles, body: await p.evaluate(() => __mvp.game.g.body.pos.map((v) => +v.toFixed(2)))}));
    }
  }
  for (const e of errors.slice(0, 20)) console.log('ERR', e);
} finally {
  await browser.close();
  server.close();
}
