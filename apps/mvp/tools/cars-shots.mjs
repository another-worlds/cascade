// Pictures of the ground vehicles on their bench (dev/cars-bench.mjs) and the
// cost of each one, without the whole game.
//
// Usage: node tools/cars-shots.mjs OUT_DIR [--only=PART,PART] [--kind=rover] [--plan=FILE.json] [--cost] [--check]
//   Without --plan it takes the standard set for each kind: from outside
//   (three sides near, one far), the night side, every seat, the works under
//   the bonnet, three states of damage. --only keeps the pictures whose name
//   contains one of the words; --cost prints draws and triangles; --check calls
//   the whole API of every kind and livery and looks for numbers cut on the
//   screens. These two take pictures only of a --plan.
// Environment: PLAYWRIGHT, CHROME, GPU (tools/browser.mjs). Always headless.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchBrowser} from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const out = resolve(args.find((a) => !a.startsWith('--')) ?? 'cars-shots');
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));

// ---- the standard pictures
const SIZE = {rover: 1, truck: 2, apc: 1.4, buggy: 1.05};
const SEATS = {rover: ['driver', 'passenger'], truck: ['driver', 'passenger'], apc: ['driver', 'gunner', 'rear'], buggy: ['driver', 'gunner']};
function standard(kind) {
  const k = SIZE[kind], c = (x, y, z) => [x * k, y * k, z * k], look = [0, 0.95 * Math.sqrt(k), 0];
  const base = {kind, look};
  const list = [
    {name: 'front', ...base, cam: c(-3.6, 1.7, -4.6), sun: [-70, 14], man: [2.2 * k, 0, -1], steer: 14, crates: [1, 1, 0, 1, 0, 1]},
    {name: 'side', ...base, cam: c(-6.2, 1.5, 0.2), sun: [-80, 25], fov: 38, crates: [1, 1, 0, 1, 0, 1]},
    {name: 'rear', ...base, cam: c(3.4, 1.9, 4.7), sun: [140, 16], crates: [0, 0, 1, 0, 0, 1]},
    {name: 'night', ...base, cam: c(-3.2, 1.5, -4.8), sun: [165, 3], lamps: {head: true, tail: true, work: true, beacon: true}},
    {name: 'far', ...base, cam: c(-26, 5, -30), sun: [-60, 10], fov: 12, crates: [1, 1, 1, 1, 1, 1]},
    {name: 'mid', ...base, cam: c(-3.6, 1.7, -4.6), dist: 100, sun: [-70, 14], crates: [1, 1, 0, 1, 0, 1]},
    {name: 'box', ...base, cam: c(-3.6, 1.7, -4.6), dist: 400, sun: [-70, 14], crates: [1, 1, 0, 1, 0, 1]},
    {name: 'hurt40', ...base, cam: c(-3.6, 1.7, -4.6), sun: [-70, 14], damage: 0.4, parts: {wheel_fl: 0, battery: 40}},
    {name: 'hurt80', ...base, cam: c(3.4, 1.9, -4.7), sun: [70, 14], damage: 0.8, parts: {battery: 0, motor: 10}, lamps: {head: true}},
    {name: 'wreck', ...base, cam: c(-3.6, 1.7, -4.6), sun: [-70, 14], damage: 1},
    {name: 'hood', ...base, cam: kind === 'truck' ? [-1.7, 2.1, -6.6] : c(-1.3, 1.8, -3.0), look: [0, 0.85, -1.4 * k], sun: [-50, 30], doors: {hood: 1}},
    {name: 'open', ...base, cam: c(-4.0, 1.8, -2.2), sun: [-80, 20], doors: {door_l: 1, door_r: 1, gate: 1, side_l: 1, side_r: 1, hatch: 1, ramp: 1}},
  ];
  for (const s of SEATS[kind]) {
    list.push({name: `seat-${s}`, kind, seat: s, sun: [-55, 20]});
    if (s === 'driver') list.push({name: 'seat-night', kind, seat: s, sun: [170, 3], lamps: {head: true}, steer: -18}, {name: 'seat-left', kind, seat: s, gaze: [-55, -14], sun: [-55, 20]}, {name: 'seat-right', kind, seat: s, gaze: [48, -16], sun: [-55, 20]}, {name: 'seat-down', kind, seat: s, gaze: [0, -48], sun: [-55, 25]});
  }
  if (kind === 'truck') list.push({name: 'water', kind, livery: 'water', look, cam: c(-3.4, 1.6, 4.2), sun: [-120, 16], man: [-3.4, 0, 1]}, {name: 'army', kind, livery: 'army', look, cam: c(3.4, 1.5, -4.4), sun: [80, 14]});
  if (kind === 'rover') list.push({name: 'guard', kind, livery: 'guard', look, cam: c(3.4, 1.5, -4.4), sun: [80, 14], lamps: {beacon: true}}, {name: 'rent', kind, livery: 'rent', look, cam: c(3.4, 1.5, -4.4), sun: [80, 14]});
  if (kind === 'apc') list.push({name: 'patrol', kind, livery: 'patrol', look, cam: c(3.4, 1.5, -4.4), sun: [80, 14], yaw: 25});
  if (kind === 'apc' || kind === 'buggy') list.push({name: 'fire', kind, look, cam: c(-3.4, 1.9, -4.0), sun: [-80, 12], yaw: 18, pitch: 6, flash: true, heat: 1});
  return list.map((s) => ({...s, name: `${kind}-${s.name}`}));
}
let plan = opt.plan ? JSON.parse(await readFile(opt.plan, 'utf8')) : (opt.kind ? String(opt.kind).split(',') : ['rover', 'truck', 'apc', 'buggy']).flatMap(standard);
if (opt.only) { const w = String(opt.only).split(','); plan = plan.filter((s) => w.some((x) => s.name.includes(x))); }

// ---- the page
const {buildSync} = await import('esbuild');
const dist = join(out, '.page');
await mkdir(dist, {recursive: true});
buildSync({entryPoints: [join(here, '../dev/cars-bench.mjs')], bundle: true, format: 'esm', target: 'es2022', loader: {'.glb': 'file', '.bin': 'file', '.webp': 'file'}, assetNames: 'models/[name]-[hash]', outfile: join(dist, 'cars-bench.js'), logLevel: 'warning'});
const types = {'.html': 'text/html', '.js': 'text/javascript'};
const server = createServer(async (req, res) => {
  const name = decodeURIComponent(req.url.split('?', 1)[0]).slice(1) || 'cars-bench.html';
  const file = resolve(name.endsWith('.html') ? join(here, '../dev', name) : join(dist, name));
  if (!file.startsWith(resolve(here, '../dev') + sep) && !file.startsWith(dist + sep)) return res.writeHead(403).end();
  let body;
  try { body = await readFile(file); } catch { return res.writeHead(404).end(); }
  res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(body);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser();
let bad = 0;
try {
  const page = await browser.newPage({viewport: {width: Number(opt.w ?? 1920), height: Number(opt.h ?? 1080)}});
  const errors = [];
  // ANGLE's notes on compiled shaders are no errors.
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/Program Info Log/.test(m.text())) errors.push(m.text().slice(0, 900)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack ?? e.message)));
  await page.goto(`http://127.0.0.1:${server.address().port}/cars-bench.html`);
  try { await page.waitForFunction(() => window.__ready === true, null, {timeout: 60_000}); } catch { console.log('the bench did not start:\n' + errors.join('\n')); process.exitCode = 1; }
  if (!process.exitCode) {
    if (opt.check) {
      const f = await page.evaluate(() => window.__bench.fleet());
      console.log(`fleet: ${f.n} vehicles built in ${f.ms} ms, the longest ${f.most} ms`);
      const wrong = await page.evaluate(() => window.__bench.check());
      console.log(wrong.length ? wrong.slice(0, 30).join('\n') : 'check: every kind and livery answers the whole API, no number is cut on a screen');
      bad += wrong.length;
    }
    if (opt.plan || (!opt.cost && !opt.check)) for (const s of plan) {
      try {
        const r = await page.evaluate((o) => window.__bench.shot(o), s);
        await page.screenshot({path: join(out, s.name + '.png')});
        console.log(s.name.padEnd(20), `${r.calls} draws with shadows, ${r.triangles} triangles`);
      } catch (e) { bad++; console.log('FAILED', s.name, e.message.split('\n').slice(0, 5).join('\n')); }
    }
    if (opt.cost || (!opt.only && !opt.check)) for (const kind of new Set(plan.map((s) => s.kind))) {
      const L = await page.evaluate((k) => window.__bench.LIVERIES[k], kind);
      for (const l of kind === 'truck' ? L.slice(0, 2) : L.slice(0, 1)) {
        const m = await page.evaluate(([k, v]) => window.__bench.measure(k, v), [kind, l]);
        console.log('cost', (kind + '/' + l).padEnd(14), Object.entries(m).map(([k, v]) => `${k} ${v.draws} draws ${v.triangles} tris`).join(' · '));
      }
    }
  }
  for (const e of [...new Set(errors)].slice(0, 12)) { bad++; console.log(e); }
} finally {
  await browser.close();
  server.close();
}
if (bad) process.exitCode = 1;
