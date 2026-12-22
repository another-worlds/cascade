// Open a page of the MVP build in headless Chromium (WebGL through
// SwiftShader) and save Full HD pictures.
//
// Usage: node tools/shot.mjs BUILD_DIR PAGE OUT.png [--wait=MS] [--eval=JS] [--w=1920 --h=1080]
//   PAGE is a path inside BUILD_DIR with its query, e.g. "index.html?scene=orbit".
//   --eval runs in the page after the wait and may return a promise; its
//   result is printed. Repeatable: --shot=MS:FILE takes more pictures later.
// Environment: PLAYWRIGHT (path to the playwright package), CHROME (binary).
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {resolve, sep, extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';

const args = process.argv.slice(2);
const [build, page, out] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const shots = args.filter((a) => a.startsWith('--shot=')).map((a) => a.slice(7).split(':'));
// Playwright: $PLAYWRIGHT, the cloud's copy, or the package installed next to
// the app (npm install --no-save playwright). Chromium: $CHROME, the cloud's
// binary, or Playwright's own (npx playwright install chromium).
const pw = process.env.PLAYWRIGHT ?? '/home/claude/tools/node_modules/playwright/index.mjs';
const chrome = process.env.CHROME ?? (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
const {chromium} = existsSync(pw) ? await import(pathToFileURL(resolve(pw)).href) : await import('playwright');
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch({executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--use-gl=angle']});
try {
  const w = Number(opt.w ?? 1920), h = Number(opt.h ?? 1080);
  const p = await browser.newPage({viewport: {width: w, height: h}});
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); else if (opt.log) console.log('page:', m.text()); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/${page}`);
  await p.waitForTimeout(Number(opt.wait ?? 4000));
  if (opt.eval) console.log('eval:', JSON.stringify(await p.evaluate(opt.eval)));
  if (out) await p.screenshot({path: out});
  let t = Number(opt.wait ?? 4000);
  for (const [ms, file] of shots) { await p.waitForTimeout(Math.max(0, Number(ms) - t)); t = Number(ms); await p.screenshot({path: file}); }
  for (const e of errors) console.log(e);
} finally {
  await browser.close();
  server.close();
}
