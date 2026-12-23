// Full HD pictures of any moment of the build, for looking at one's work.
//
// Usage: node tools/pic.mjs BUILD_DIR OUT.png [--jump=ID] [--eval=JS] [--settle=6] [--w=1920 --h=1080] [--query=lite=1]
//        node tools/pic.mjs BUILD_DIR OUT_DIR --plan=FILE.json
//   One picture: jump to a debugger's entry (optional), run JS in the page
//   (optional; `M` is window.__mvp, it may return a promise; the result is
//   printed), let the pictures converge, save.
//   A plan: [{"out": "name.png", "jump": "id", "eval": "JS", "settle": 6}, …],
//   all in one page, one after another.
// The world stands still (?fixed=1) unless the JS runs it: M.advance(seconds).
// Environment: PLAYWRIGHT, CHROME, GPU (tools/browser.mjs).
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join, dirname} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2);
const [build, out] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (!build || !out) { console.error('usage: node tools/pic.mjs BUILD_DIR OUT.png [--jump=ID] [--eval=JS] | OUT_DIR --plan=FILE.json'); process.exit(2); }
const plan = opt.plan ? JSON.parse(await readFile(opt.plan, 'utf8')) : [{out: null, jump: opt.jump, eval: opt.eval, settle: opt.settle}];
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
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
  // Never ask for the pointer: the page may run on somebody's desktop.
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
  const errors = [];
  page.on('console', (m) => { if (/Program Info Log/.test(m.text()) && !/Shader Error/.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); else if (opt.log) console.log('page:', m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack ?? e.message)));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1${opt.query ? '&' + opt.query : ''}`, {waitUntil: 'commit', timeout: 300_000}); // a busy machine starts slowly
  try { await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 600_000}); }
  catch (e) { console.log('the page did not start:', errors.join('\n') || e.message); process.exitCode = 1; }
  if (!process.exitCode) for (const s of plan) {
    const file = opt.plan ? join(out, s.out) : out;
    await mkdir(dirname(resolve(file)), {recursive: true});
    try {
      if (s.jump) {
        const r = await page.evaluate((id) => { const x = window.__mvp.debug.jump(id); window.__mvp.advance(0.1); return x ?? null; }, s.jump);
        if (opt.log) console.log('jump', s.jump, JSON.stringify(r));
      }
      if (s.eval) console.log(s.out ?? 'eval', JSON.stringify(await page.evaluate(`(async () => { const M = window.__mvp; return (${s.eval}); })()`)));
      await page.evaluate((n) => { window.__mvp.advance(1 / 60); window.__mvp.settle(n); }, Number(s.settle ?? 6));
      await page.waitForTimeout(60);
      await page.evaluate(() => window.__mvp.settle(1));
      await page.screenshot({path: file});
      console.log('saved', file);
    } catch (e) { bad++; console.log('FAILED', s.out ?? '', e.message.split('\n').slice(0, 6).join('\n')); }
  }
  for (const e of [...new Set(errors)].slice(0, 20)) console.log(e);
  if (errors.length) bad++;
} finally {
  await browser.close();
  server.close();
}
if (bad) process.exitCode = 1;
