// Hangar T-3 in a real browser: the built page loads with WebGL and the core,
// the menu opens the shift, the scene draws, and the views a reviewer looks at
// are saved as pictures.
//
// Usage: node apps/greybox/hangar.browser.mjs BUILD PLAYWRIGHT_MODULE CHROME [SHOTS_DIR]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir, readFile} from 'node:fs/promises';
import {resolve, join, sep, extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const [build, playwright, chromiumPath, shots] = process.argv.slice(2);
assert.ok(build && playwright && chromiumPath, 'Usage: node hangar.browser.mjs BUILD PLAYWRIGHT_MODULE CHROME [SHOTS_DIR]');
const {chromium} = await import(pathToFileURL(resolve(playwright)).href);
// A plain static server for the build: the debugger's server only knows Day One.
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
assert.ok(url);
const browser = await chromium.launch({headless: true, executablePath: chromiumPath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const failures = [];
  // Never take the real mouse: on a developer's desktop a pointer lock would trap the cursor.
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () { return Promise.resolve(); }; });
  page.on('pageerror', e => failures.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) failures.push(m.text()); });
  await page.route('https://**', route => route.abort());
  const response = await page.goto(url + 'hangar.html');
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => !!window.__hangar, undefined, {polling: 100, timeout: 30000});
  assert.equal(await page.isVisible('#start'), true, 'the menu greets the player');
  await page.click('#go');
  assert.equal(await page.isVisible('#start'), false, 'the shift starts');
  // world time moves with the frames; a software GPU draws the first ones slowly
  await page.waitForFunction(() => window.__hangar.V().time_ms > 0, undefined, {polling: 200, timeout: 60000});
  const state = await page.evaluate(() => {
    const h = window.__hangar, v = h.V();
    return {parts: v.parts.length, time: v.time_ms, counts: h.counts()};
  });
  assert.ok(state.parts > 20 && state.time > 0, JSON.stringify(state));
  assert.deepEqual(failures, [], 'no errors in the page');
  if (shots) {
    await mkdir(shots, {recursive: true});
    // [name, body x, z, look at x, y, z]
    const views = [
      ['1-start-work-order', -22.6, -12.7, -23.9, 1.3, -12.0],
      ['2-hall-and-ship', -21.0, 14.0, 2.0, 3.0, -4.0],
      ['3-service-hatch', -6.6, 2.6, -3.9, 1.3, 0.9],
      ['4-bench-stand-board', -15.2, -5.4, -18.4, 1.1, -8.2],
      ['5-ramp-into-the-hold', 1.0, -15.0, 0.0, 2.4, -4.0],
      ['6-systems-room-breaker', 0.4, -1.8, -2.5, 3.2, 1.2],
      ['7-cockpit', 0.0, 4.0, 0.0, 3.3, 10.0],
      ['8-door-and-city', 9.0, 14.0, 0.0, 8.0, 160.0],
      ['9-exposed-frame-from-platform', 4.2, 5.8, 2.9, 3.4, 1.6],
    ];
    const sizes = {};
    for (const [name, x, z, lx, ly, lz] of views) {
      await page.evaluate(([x, z, lx, ly, lz]) => {
        const h = window.__hangar;
        const floor = (x > -2.6 && x < 2.6 && z > -8.5 && z < 7.4) ? 1.9 : (x > 2.95 && x < 5 && z > -0.4 && z < 6.8) ? 3.0 : 0;
        h.P.pos.set(x, floor, z); h.P.vel.set(0, 0, 0);
        h.aimAt(lx, ly, lz);
      }, [x, z, lx, ly, lz]);
      await page.waitForTimeout(400);
      const png = await page.screenshot({path: join(shots, name + '.png')});
      // a blank or one-colour frame compresses to a few kilobytes
      sizes[name] = png.length;
      assert.ok(png.length > 20000, `${name} looks empty: ${png.length} bytes`);
      // Agents that cannot download CI artifacts read the pictures from the log.
      if (process.env.HANGAR_PICTURES_IN_LOG) {
        const jpeg = await page.screenshot({type: 'jpeg', quality: 70});
        console.log('PICTURE ' + name + ' ' + jpeg.toString('base64'));
      }
    }
    state.pictures = sizes;
  }
  console.log(JSON.stringify(state));
} finally {
  await browser.close();
  server.close();
}
