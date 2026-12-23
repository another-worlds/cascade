// How long a frame takes on this machine's video card, at the points of the
// showcase's route: whole frames as the live page runs them, the card's own
// work included (a one-pixel read after each frame makes the browser wait).
//
// Usage: node apps/mvp/tools/frame-time.mjs DIST [--only=id,id] [--lite] [--frames=90]
// Needs PLAYWRIGHT and CHROME as the other tools (tools/browser.mjs); headless.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {resolve, extname} from 'node:path';
import {launchBrowser, rendererOf} from './browser.mjs';

const args = process.argv.slice(2);
const root = resolve(args.find((a) => !a.startsWith('--')) ?? 'apps/mvp/dist');
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const POINTS = opt('only', 'city-hab,city-home-window,city-lift-top,city-lobby,city-court,city-shaft,city-hall,city-engine,city-berth,city-pad-1,city-pad-1-seat,city-approach,orbit,station-d1-approach-500m,station-d1-gallery,station-d1-concourse,settlement-approach,settlement-pad-1,outpost-approach,outpost-fight,pirate-fight,stage-mining').split(',');
const N = Number(opt('frames', 90));
const types = {'.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => {
  try { const f = resolve(root, '.' + req.url.split('?')[0]); res.writeHead(200, {'Content-Type': types[extname(f)] ?? 'application/octet-stream'}).end(await readFile(f)); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser();
const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1${args.includes('--lite') ? '&lite=1' : ''}`);
await page.waitForFunction(() => window.__mvpReady, null, {timeout: 300_000});
console.log('renderer:', await rendererOf(page), '· 1920×1080' + (args.includes('--lite') ? ' · lite' : ''));
let worst = 0;
for (const id of POINTS) {
  const r = await page.evaluate(({id, N}) => {
    const api = window.__mvp;
    api.debug.jump(id);
    api.advance(0.5);
    api.settle(20);
    const gl = api.view.renderer.getContext(), px = new Uint8Array(4);
    const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    wait();
    const whole = [];
    for (let i = 0; i < N; i++) {
      const a = performance.now();
      api.liveFrame(1 / 60);
      wait();
      whole.push(performance.now() - a);
    }
    const q = (v, k) => v.slice().sort((x, y) => x - y)[Math.min(v.length - 1, Math.floor(v.length * k))];
    return {mid: q(whole, 0.5), p95: q(whole, 0.95), max: q(whole, 1), stats: api.view.stats()};
  }, {id, N});
  worst = Math.max(worst, r.mid);
  console.log(`${id.padEnd(26)} frame ${r.mid.toFixed(1).padStart(5)} ms · p95 ${r.p95.toFixed(1).padStart(5)} · max ${r.max.toFixed(1).padStart(5)} · calls ${r.stats.calls} · triangles ${(r.stats.triangles / 1000).toFixed(0)}k`);
}
console.log(`worst median ${worst.toFixed(1)} ms${errors.length ? ` · PAGE ERRORS: ${errors.join(' | ')}` : ''}`);
await browser.close();
server.close();
if (errors.length) process.exit(1);
