// The page as a player opens it, in real time: the start screen, a click on a
// card, the page's own loop, keys and the mouse. For every card: does it come
// to the right place, is there an error, how long are the frames. Then the way
// back: Esc, «Истории: начать другую», another card in a new world.
//
// The pointer is never taken: requestPointerLock is a stand-in (AGENTS: checks
// are headless and do not touch anybody's desktop).
//
// Usage: node apps/mvp/tools/live-start.mjs BUILD_DIR OUT_DIR [--only=day,water,forge,convoy,prison,shift] [--s=12]
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser, rendererOf} from './browser.mjs';

const args = process.argv.slice(2);
const [build, out] = args.filter((a) => !a.startsWith('--'));
if (!build || !out) { console.error('usage: node tools/live-start.mjs BUILD_DIR OUT_DIR [--only=…] [--s=12]'); process.exit(2); }
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const IDS = opt('only', 'day,water,forge,convoy,prison,shift').split(','), SECONDS = Number(opt('s', 12));
await mkdir(out, {recursive: true});
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'}, root = resolve(build);
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]).replace(/\/$/, '/index.html'));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file)); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await launchBrowser();
const report = {cards: {}, errors: []};
const check = (what, ok, more) => { console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : JSON.stringify(more ?? null).slice(0, 500)); if (!ok) report.errors.push({what, more: more ?? null}); };

async function open(query = '') {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', (d) => { errors.push(`a question of the browser: ${d.type()} ${d.message()}`); d.accept(); });
  await page.addInitScript(() => {
    let el = null;
    const tell = () => document.dispatchEvent(new Event('pointerlockchange'));
    Object.defineProperty(Document.prototype, 'pointerLockElement', {configurable: true, get: () => el});
    Element.prototype.requestPointerLock = function () { el = this; setTimeout(tell); return Promise.resolve(); };
    Document.prototype.exitPointerLock = function () { el = null; setTimeout(tell); };
    window.__frames = [];
    let last = 0;
    const beat = (t) => { if (last) window.__frames.push(t - last); last = t; requestAnimationFrame(beat); };
    requestAnimationFrame(beat);
  });
  const t0 = Date.now();
  await page.goto(url + query, {timeout: 240000});
  try { await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 300_000}); } catch (e) {
    console.log('the page did not open:', JSON.stringify(errors), await Promise.race([page.evaluate(() => document.body.innerText.slice(0, 300)), new Promise((r) => setTimeout(r, 5000, 'the page does not answer'))]));
    throw e;
  }
  return {page, errors, load_s: +((Date.now() - t0) / 1000).toFixed(1)};
}
const frames = (page) => page.evaluate(() => { const v = window.__frames.splice(0).sort((a, b) => a - b), q = (k) => +(v[Math.min(v.length - 1, Math.floor(v.length * k))] ?? 0).toFixed(1); return {n: v.length, mid: q(0.5), p95: q(0.95), max: q(1), over100: v.filter((x) => x > 100).length}; });
const where = (page) => page.evaluate(() => { const M = window.__mvp, R = M.region; R.refresh(); const s = R.st.story.list.find((x) => x.status === 'active'); return {frame: M.game.g.frame.id, at: M.game.g.body.pos.map((v) => +v.toFixed(1)), visor: M.visorLines(), story: s?.id ?? null, step: s?.steps.find((x) => x.now)?.text ?? null, start: M.start.shown, menu: M.game.g.menuOpen}; });

for (const id of IDS) {
  const {page, errors, load_s} = await open();
  if (id === IDS[0]) console.log('renderer:', await rendererOf(page));
  await page.waitForTimeout(1500);
  check(`${id}: the start screen is open`, (await where(page)).start, await where(page));
  if (id === IDS[0]) await page.screenshot({path: join(out, 'start.png')});
  await page.waitForTimeout(1500);
  await frames(page); // what was before the click (the load itself) is not the jump
  await page.click(`#start [data-story=${id}]`);
  await page.waitForTimeout(2500);
  const jump = await frames(page);
  await page.screenshot({path: join(out, `${id}-1.png`)});
  await frames(page);
  // Look round, get up or walk a little, as anybody does first.
  await page.keyboard.press('KeyE');
  for (let i = 0; i < 24; i++) { await page.evaluate(() => { const e = new MouseEvent('mousemove'); Object.defineProperty(e, 'movementX', {value: 24}); Object.defineProperty(e, 'movementY', {value: 0}); dispatchEvent(e); }); await page.waitForTimeout(50); }
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  await page.keyboard.press('Tab'); await page.waitForTimeout(1500); await page.screenshot({path: join(out, `${id}-2-band.png`)}); await page.keyboard.press('Tab');
  await page.waitForTimeout(Math.max(0, SECONDS * 1000 - 5700));
  const live = await frames(page), w = await where(page);
  report.cards[id] = {load_s, jump, live, ...w, errors};
  console.log(id, JSON.stringify({load_s, jump, live, step: w.step, visor: w.visor}));
  check(`${id}: it begins`, !w.start && !w.menu && (id === 'day' ? w.story === null : w.story === id), w);
  check(`${id}: no errors on the page`, errors.length === 0, errors);
  if (id === IDS.at(-1)) {
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForTimeout(400);
    await page.screenshot({path: join(out, 'menu.png')});
    check('Esc opens the menu', (await where(page)).menu, await where(page));
    await page.click('text=Выбрать');
    await page.waitForTimeout(400);
    await page.screenshot({path: join(out, 'again.png')});
    const other = id === 'shift' ? 'water' : 'shift';
    await Promise.all([page.waitForNavigation({timeout: 60_000}), page.click(`#start [data-story=${other}]`)]);
    await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 180_000});
    await page.waitForTimeout(1200);
    const n = await where(page);
    check('another story begins in a new world', !n.start && n.story === other, n);
    check('the browser asks no second question', errors.length === 0, errors);
  }
  await page.close();
}
await writeFile(join(out, 'live-start.json'), JSON.stringify(report, null, 1));
await browser.close();
server.close();
console.log(report.errors.length ? `FAILED ${report.errors.length}` : 'PASS');
process.exit(report.errors.length ? 1 : 0);
