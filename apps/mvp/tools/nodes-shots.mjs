// Pictures of the mechanisms of broken units (dev/nodes-bench.mjs), without
// the whole game.
//
// Usage: node tools/nodes-shots.mjs OUT_DIR [--only=WORD,WORD] [--plan=FILE.json] [--sheet=2] [--cost] [--w=1920 --h=1080]
//   Without --plan it takes the standard set: every kind of unit shut, broken,
//   half open and open, from the eyes of the man who mends it. --sheet=N puts
//   the pictures together, N × N on a sheet, their names over them. An entry
//   of the plan without a `part` is a whole vehicle (`car` of the bench).
// Environment: PLAYWRIGHT, CHROME, GPU (tools/browser.mjs). Always headless.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchBrowser} from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const out = resolve(args.find((a) => !a.startsWith('--')) ?? 'nodes-shots');
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const ON = {battery: ['truck', 'battery'], wheel: ['rover', 'wheel_rl'], motor: ['buggy', 'motor'], cooler: ['truck', 'cooler'], computer: ['apc', 'computer'], gun: ['buggy', 'gun'], steer: ['rover', 'steer']};
const standard = () => Object.entries(ON).flatMap(([id, [kind, part]]) => [
  {name: `${id}-1-shut`, kind, part, state: {}}, {name: `${id}-2-hurt`, kind, part, state: {hurt: 1, flow: 0.1}},
  {name: `${id}-3-half`, kind, part, state: {k: 'half', on: id === 'computer' ? 1 : 0}}, {name: `${id}-4-open`, kind, part, state: {k: 'open', on: id === 'computer' ? 1 : 0}},
]);
let plan = opt.plan ? JSON.parse(await readFile(opt.plan, 'utf8')) : standard();
if (opt.only) { const w = String(opt.only).split(','); plan = plan.filter((s) => w.some((x) => s.name.includes(x))); }

const {buildSync} = await import('esbuild');
const dist = join(out, '.page');
await mkdir(dist, {recursive: true});
buildSync({entryPoints: [join(here, '../dev/nodes-bench.mjs')], bundle: true, format: 'esm', target: 'es2022', loader: {'.glb': 'file', '.bin': 'file', '.webp': 'file'}, assetNames: 'models/[name]-[hash]', outfile: join(dist, 'nodes-bench.js'), logLevel: 'warning'});
const types = {'.html': 'text/html', '.js': 'text/javascript'};
const server = createServer(async (req, res) => {
  const name = decodeURIComponent(req.url.split('?', 1)[0]).slice(1) || 'nodes-bench.html', file = resolve(name.endsWith('.html') ? join(here, '../dev', name) : join(dist, name));
  if (!file.startsWith(resolve(here, '../dev') + sep) && !file.startsWith(dist + sep)) return res.writeHead(403).end();
  let body;
  try { body = await readFile(file); } catch { return res.writeHead(404).end(); }
  res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(body);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser();
/** A picture may take long on a busy machine, ms. */
const SLOW = 150_000;
let bad = 0;
try {
  const page = await browser.newPage({viewport: {width: Number(opt.w ?? 1920), height: Number(opt.h ?? 1080)}}), errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/Program Info Log/.test(m.text())) errors.push(m.text().slice(0, 900)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack ?? e.message)));
  await page.goto(`http://127.0.0.1:${server.address().port}/nodes-bench.html`);
  try { await page.waitForFunction(() => window.__ready === true, null, {timeout: 60_000}); } catch { console.log('the bench did not start:\n' + errors.join('\n')); process.exitCode = 1; }
  if (!process.exitCode) {
    if (opt.cost) for (const [id, [kind, part]] of Object.entries(ON)) { const c = await page.evaluate((o) => window.__bench.cost(o), {kind, part}); console.log(`cost ${id.padEnd(9)} ${c.draws} draws, ${c.triangles} triangles`); }
    else { const taken = [], per = Number(opt.sheet ?? 0) ** 2; for (const s of plan) {
      try {
        const r = await page.evaluate((o) => window.__bench[o.cam && !o.part ? 'car' : 'shot'](o), s);
        const shot = await page.screenshot(per ? {type: 'jpeg', quality: 88, timeout: SLOW} : {path: join(out, s.name + '.png'), timeout: SLOW});
        if (per) taken.push({name: s.name, url: 'data:image/jpeg;base64,' + shot.toString('base64')});
        console.log(s.name.padEnd(22), `${r.calls} draws with shadows, ${r.triangles} triangles`);
      } catch (e) { bad++; console.log('FAILED', s.name, e.message.split('\n').slice(0, 5).join('\n')); }
    }
    for (let i = 0; per && i < taken.length; i += per) {
      const p = await browser.newPage({viewport: {width: 1920, height: 1080}}), n = Math.sqrt(per);
      await p.setContent(`<style>body{margin:0;background:#000;display:grid;grid-template-columns:repeat(${n},1fr);gap:4px;font:600 20px sans-serif;color:#fff}div{position:relative}img{width:100%;display:block}b{position:absolute;left:8px;top:6px;background:#000a;padding:2px 8px}</style>` + taken.slice(i, i + per).map((x) => `<div><img src="${x.url}"><b>${x.name}</b></div>`).join(''));
      try { await p.screenshot({path: join(out, `sheet-${opt.tag ?? ''}${i / per + 1}.png`), timeout: SLOW}); } catch (e) { bad++; console.log('FAILED sheet', i / per + 1, e.message.split('\n')[0]); }
      await p.close();
    }
    }
  }
  for (const e of [...new Set(errors)].slice(0, 12)) { bad++; console.log(e); }
} finally { await browser.close(); server.close(); }
if (bad) process.exitCode = 1;
