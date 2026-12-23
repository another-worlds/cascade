// How long the page takes to open and to draw a frame, on either card of a
// laptop with two. Headless, as every check here.
//
// Usage: node blueprint/perf.mjs [--card=intel|nvidia] [--query="a=1&b=2"] [--views=bench,hangar] [--frames=40] [--size=1920x1200] [--dpr=2]
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const {chromium} = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT)).href);
const card = opt('card', 'intel'), [w, h] = opt('size', '1920x1200').split('x').map(Number);
const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', ...(card === 'nvidia' ? ['--force_high_performance_gpu'] : [])]});
// Its own deadline: a killed Node would leave its browser running.
setTimeout(async () => { console.log('deadline'); await Promise.race([browser.close(), new Promise((q) => setTimeout(q, 20000))]); process.exit(1); }, Number(opt('limit', 300)) * 1000).unref();
const page = await browser.newPage({viewport: {width: w, height: h}, deviceScaleFactor: Number(opt('dpr', 2))});
page.setDefaultTimeout(400_000); page.setDefaultNavigationTimeout(400_000);
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
page.on('crash', () => console.log('PAGE CRASHED'));
page.on('console', (m) => { if (/lost|perf:/i.test(m.text())) console.log(m.text().slice(0, 300)); });
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1);
await page.goto(`${opt('url', 'http://127.0.0.1:8150/')}?${opt('query', '')}`);
await page.waitForFunction(() => document.body.dataset.ready === '1');
console.log(`ready ${at()} s ·`, await page.evaluate(() => { const gl = __bp.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return `${gl.getParameter(x.UNMASKED_RENDERER_WEBGL)} · ${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`; }));
await page.waitForFunction(() => __bp.frames > 2);
if (!process.argv.includes('--hall')) { await page.waitForFunction(() => __bp.cityUp !== false); console.log(`city ${at()} s`); }
console.log(`third frame ${at()} s`);
await page.evaluate(() => { __bp.hold = true; });
const N = Number(opt('frames', 40));
for (const v of opt('views', 'bench,hangar,above,gate,tower').split(',')) {
  const r = await page.evaluate(({v, N}) => {
    const gl = __bp.renderer.getContext(), px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), all = [];
    __bp.go(v, false); for (let i = 0; i < 3; i++) { __bp.tick(performance.now()); wait(); }
    const until = performance.now() + 20000;
    for (let i = 0; i < N && performance.now() < until; i++) { const a = performance.now(); __bp.tick(a); wait(); all.push(performance.now() - a); }
    all.sort((x, y) => x - y); return {mid: all[all.length >> 1], p95: all[Math.floor(all.length * 0.95)], n: all.length, lost: gl.isContextLost(), ...__bp.info()};
  }, {v, N});
  console.log(`${v.padEnd(9)} ${r.mid.toFixed(1).padStart(6)} ms · p95 ${r.p95.toFixed(1).padStart(6)} · ${r.calls} calls · ${(r.tris / 1000).toFixed(0)}k tris${r.lost ? ' · CONTEXT LOST' : ''} · ${at()} s`);
}
await Promise.race([browser.close(), new Promise((q) => setTimeout(q, 20000))]);
process.exit();
