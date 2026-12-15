// BODY-3 in a real browser: count the HTML drawn over the 3D view of «Первый день».
// Every interface must have a carrier in the world or on the body; HTML over the view has none.
// Allowed: the crosshair (#cross) and the menus of the exceptions EX-1 and EX-2 (#start), and the
// error line that says WebGL did not start (#err). Everything else visible over the view is a layer.
// Until stage А moves the interface onto devices (step А9), the check reports; with LAYERS_STRICT=1
// it fails when a layer is found. Rule: docs/rules/body.md. Decision: docs/decisions/0029-the-route-bot.md.
//
// Usage: node apps/greybox/layers.browser.mjs BUILD PLAYWRIGHT_MODULE CHROME
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {resolve, sep, extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const [build, playwright, chromiumPath] = process.argv.slice(2);
assert.ok(build && playwright && chromiumPath, 'Usage: node layers.browser.mjs BUILD PLAYWRIGHT_MODULE CHROME');
const {chromium} = await import(pathToFileURL(resolve(playwright)).href);
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm'};
const server = createServer(async (request, response) => {
  const file = resolve(root, '.' + decodeURIComponent(request.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep)) return response.writeHead(403).end();
  try {
    const body = await readFile(file);
    response.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(body);
  } catch { response.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/`;
const ALLOWED = ['cross', 'start', 'err'];

const browser = await chromium.launch({headless: true, executablePath: chromiumPath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const report = {};
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const errors = [];
  // Never take the real mouse: on a developer's desktop a pointer lock would trap the cursor.
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () { return Promise.resolve(); }; });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**', route => route.abort());
  // the page builds a city and the hall before its load event: on a slow runner that took over the default 30 s
  // once (CI of #93); the check itself is unchanged
  await page.goto(url + 'day1.html', {timeout: 120000});
  await page.waitForFunction(() => !!window.__greybox?.demo, undefined, {polling: 100, timeout: 60000});
  await page.click('#go');
  // [name, body x, y, z, look at x, y, z]; the hab is in the frame of our tower (HOME)
  const places = [
    ['hab', null],
    ['booth Б-12', [17.6, -60, -24.2, 17.6, -58.1, -22.4]],
    ['hangar', [20, -90, -20, 20, -88, 40]],
  ];
  for (const [name, at] of places) {
    if (at) await page.evaluate(([x, y, z, lx, ly, lz]) => {
      const G = window.__greybox; G.P.pos.set(x, y, z); G.P.vel.set(0, 0, 0); G.face(lx, ly, lz);
    }, at);
    await page.waitForTimeout(2000);   // the page aims every third frame; a software GPU draws slowly
    report[name] = await page.evaluate((allowed) => {
      const canvas = document.querySelector('#view canvas').getBoundingClientRect();
      const over = (b) => b.right > canvas.left && b.left < canvas.right && b.bottom > canvas.top && b.top < canvas.bottom;
      const layers = [];
      for (const e of document.body.querySelectorAll('*')) {
        if (e.closest('#view') || allowed.some(id => e.closest('#' + id))) continue;
        const s = getComputedStyle(e);
        if (s.position !== 'fixed' && s.position !== 'absolute') continue;
        if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || e.closest('[hidden]')) continue;
        const b = e.getBoundingClientRect();
        if (b.width * b.height < 16 || !over(b)) continue;
        if (layers.some(l => l.el.contains(e))) continue;
        layers.push({el: e, id: e.id || e.className || e.tagName.toLowerCase(), text: (e.innerText || '').trim().slice(0, 50).replace(/\s+/g, ' ')});
      }
      return layers.map(({id, text}) => ({id, text}));
    }, ALLOWED);
  }
  assert.deepEqual(errors, [], 'no errors in the page');
} finally {
  await browser.close();
  server.close();
}
const total = Object.values(report).reduce((n, l) => n + l.length, 0);
console.log(JSON.stringify({layers: total, places: report}, null, 1));
if (total > 0) {
  const message = `BODY-3: ${total} HTML layers over the view, see docs/rules/body.md`;
  if (process.env.LAYERS_STRICT) { console.error(message); process.exit(1); }
  console.log('report only (LAYERS_STRICT is off until step А9): ' + message);
}
