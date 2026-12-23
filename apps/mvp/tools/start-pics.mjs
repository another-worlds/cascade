// Takes the pictures behind the cards of the start screen (src/start.mjs) in
// the game itself: models/start/<story>.webp, 1600 × 900. Run it again when the
// places look different, then build.
//
// Usage: node tools/start-pics.mjs BUILD_DIR [--only=id,id]
// Environment: PLAYWRIGHT, CHROME, GPU (tools/browser.mjs).
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchBrowser} from './browser.mjs';

/** Where each picture is taken: a start of the debugger, seconds of the world after it, and what else to do (`M` is window.__mvp). */
const VIEWS = {
  day: ['city-pad-1', 12],
  water: ['net-filler', 12],
  forge: ['look-camp-fire', 3],
  convoy: ['convoy-driver', 3],
  prison: ['look-prison-haulage', 2],
  shift: ['look-hub-hall', 12],
};
const args = process.argv.slice(2), build = args.find((a) => !a.startsWith('--'));
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? Object.keys(VIEWS);
if (!build) { console.error('usage: node tools/start-pics.mjs BUILD_DIR [--only=id,id]'); process.exit(2); }
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'models', 'start'), root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  let body;
  try { body = await readFile(file); } catch { return res.writeHead(404).end(); }
  res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(body);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
await mkdir(out, {recursive: true});
const browser = await launchBrowser();
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`, {waitUntil: 'commit', timeout: 300_000});
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 600_000});
  for (const id of only) {
    const [jump, s, js = ''] = VIEWS[id];
    // The canvas alone: no dot, no lines of the visor.
    const url = await page.evaluate(`(() => {
      const M = window.__mvp;
      M.debug.jump(${JSON.stringify(jump)}); M.advance(${s}); ${js};
      M.settle(8);
      const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900;
      M.settle(1); cv.getContext('2d').drawImage(M.view.renderer.domElement, 0, 0, 1600, 900);
      return cv.toDataURL('image/webp', 0.74);
    })()`);
    const body = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    await writeFile(join(out, `${id}.webp`), body);
    console.log(id, jump, Math.round(body.length / 1024) + ' KB');
  }
} finally {
  // A browser that does not close is put away with the program after half a minute.
  setTimeout(() => process.exit(), 30_000).unref();
  await browser.close(); server.close();
}
