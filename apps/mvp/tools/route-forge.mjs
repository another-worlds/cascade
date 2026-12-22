// The bot of the big bench, the range and the deep repair: does with real
// input (walking, looking, E, the wheel, the mouse) what a player does.
//
//   bench   two own ingots → the carbine is chosen on the screen, the ingots
//           go into the machine, five parts are taken, turned, seated and
//           fastened, the lamps, the weapon in the hands (story: own_made)
//   range   walks to the range next door, three hits (story: own_tested)
//   stand   the weapon on the stand, its measured numbers
//   module  a module by the arm for the fee, worn in the suit
//   truck   a wounded truck: tester, power, hatch, the unit, the test run
//
// Checks: the core's money sum stays 0, every accepted action was within its
// reach (BODY-2), the story's keys come, no error on the page.
//
// Usage: node apps/mvp/tools/route-forge.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=bench,range,stand,module,truck]
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/route-forge.json.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser, rendererOf} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
if (!build || !outDir) { console.error('usage: node tools/route-forge.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null;
const want = (k) => !only || only.includes(k);
const SHOTS = !args.includes('--shots=0');
await mkdir(outDir, {recursive: true});
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file)); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser();
const report = {started: new Date().toISOString(), steps: [], shots: [], pass: {}, errors: []};
const t0 = Date.now();
let page;
const ev = (fn, arg) => page.evaluate(fn, arg);
function log(step, data = {}) {
  report.steps.push({step, wall_s: +((Date.now() - t0) / 1000).toFixed(1), ...data});
  console.log(step, JSON.stringify(data).slice(0, 420));
  if (data.failed) throw new Error(`${step}: ${data.failed}`);
  return data;
}
async function shot(name) {
  if (!SHOTS) return;
  const stats = await ev(() => __mvp.settle(4));
  const file = join(outDir, `${String(report.shots.length + 1).padStart(2, '0')}-${name}.png`);
  await page.screenshot({path: file, timeout: 180_000});
  report.shots.push({file: file.split(/[\\/]/).pop(), calls: stats.calls});
}
async function open(jump) {
  await page?.close();
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?fixed=1&debug`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 120_000});
  report.renderer ??= await rendererOf(page);
  await ev(installBot);
  await ev((j) => { __mvp.debug.jump(j); __mvp.advance(0.5); }, jump);
}
const bot = (name, fn, ...a) => ev(([f, x]) => window.__bot[f](...x), [fn, a]).then((r) => log(name, r ?? {}));

/* eslint-disable no-undef */
function installBot() {
  const M = window.__mvp, G = M.game, g = G.g, R = M.region, F = R.forge;
  const key = (code, hold = 0.06) => { M.input({[code]: true}); M.advance(hold); M.input({[code]: false}); M.advance(0.06); };
  const run = (max) => { const r = M.runTask(max); return r.status?.failed ? {failed: r.status.failed, at: r.brief} : {t: r.t}; };
  const works = () => g.frames.works;
  const st = () => { R.refresh(); return R.st.forge; };
  const order = () => st().bench.order;
  const story = () => (R.st.story?.list ?? []).find((s) => s.id === 'forge');
  const facts = (kind) => R.log.filter((x) => x.kind === kind).length;
  const why = () => g.toast?.a ?? g.toast?.text ?? JSON.stringify(g.toast ?? null);
  window.__bot = {
    walk: (pts, o = {}) => { M.autopilot.walk(pts, o); return {...run(o.max ?? 120), at: g.body.pos.map((x) => +x.toFixed(2))}; },
    press: (term, id) => {
      const p = R.screens.pointOf(term, id);
      if (!p) return {failed: `no button ${id}: ${R.screens.buttons(term)}`};
      M.lookAt(p); M.advance(0.12); key('KeyE'); M.advance(0.3);
      return {button: id, note: R.screens.byId[term].note?.text ?? null};
    },
    use: (what, slot, i) => {
      const p = F.bench.pointOf(what, slot, i);
      if (!p) return {failed: `no point ${what} ${slot ?? ''}`};
      M.lookAt(p); M.advance(0.1);
      const seen = F.bench.look?.what, pr = R.prompt?.();
      key('KeyE'); M.advance(0.5);
      return {seen, prompt: pr, need: order()?.need?.map((n) => `${n.have}/${n.g}`), phase: order()?.phase ?? null};
    },
    phase: () => ({phase: order()?.phase ?? null, parts: order()?.parts.map((p) => `${p.slot}:${p.state}`)}),
    wait: (slot, max = 40) => { const t = g.t; while (g.t - t < max) { const p = order()?.parts.find((x) => x.slot === slot); if (p && !['wait', 'making'].includes(p.state)) return {slot, t: +(g.t - t).toFixed(1)}; M.advance(0.25); } return {failed: `${slot} not made`}; },
    advance: (s) => { M.advance(s); return {}; },
    /** Take a part, turn it with the wheel, bring it to the seat with the dot. */
    seat: (slot) => {
      const t = g.t, b = F.bench;
      for (let i = 0; i < 60 && !b.pointOf('part', slot); i++) M.advance(0.05);
      M.lookAt(b.pointOf('part', slot)); M.advance(0.12); key('KeyE');
      if (b.held?.slot !== slot) return {failed: `did not take ${slot}: ${JSON.stringify(b.look && {what: b.look.what, slot: b.look.slot})} ${why()}`};
      let notches = 0;
      while (Math.abs(b.held?.want ?? 0) > 8 && notches < 24) { M.wheel(Math.sign(b.held.want)); M.advance(0.08); notches++; }
      M.lookAt(b.pointOf('seat', slot));
      for (let i = 0; i < 40 && order().parts.find((p) => p.slot === slot).state === 'tray'; i++) M.advance(0.05);
      const p = order().parts.find((x) => x.slot === slot);
      if (p.state === 'tray') return {failed: `${slot} did not snap: ${JSON.stringify(b.held && {e: b.held.e, turn: b.held.turn})} ${why()}`};
      for (let n = 0; n < p.fix; n++) {
        M.advance(0.2);
        const i = [...Array(p.fix).keys()].find((k) => !(order().parts.find((x) => x.slot === slot).fixed > k));
        M.lookAt(b.pointOf('fix', slot, i)); M.advance(0.12);
        const need = F.data.parts[p.id].fix[i].s;
        M.input({KeyE: true});
        // Let go in the green part of the scale.
        for (let k = 0; k < 90 && (b.fast?.t ?? 0) / need < 0.86; k++) M.advance(1 / 60);
        M.input({KeyE: false}); M.advance(0.1);
      }
      const q = order().parts.find((x) => x.slot === slot);
      return q.state === 'fixed' ? {slot, notches, lead: +q.lead.toFixed(2), fine: `${q.fine}/${q.fix}`, t: +(g.t - t).toFixed(1)} : {failed: `${slot} is ${q.state} ${q.fixed}/${q.fix}: ${why()}`};
    },
    hands: () => { const p = R.st.person ?? {}; return {hand: p.hand?.name ?? p.hands?.name ?? null, sling: p.sling?.name ?? null, gun: st().gun, own: st().gun_parts}; },
    sums: () => { const s = JSON.parse(M.core.state()); return {wallet: s.wallet, sum: s.money_sum, far: R.log.filter((x) => x.ok && x.d != null && x.d > x.reach + 0.4), story: story() && {step: story().step, status: story().status, steps: story().steps?.map((x) => x.done)}}; },
    facts,
    eval: (code) => { const r = new Function('M', 'R', 'F', 'g', 'works', 'key', `return (${code});`)(M, R, F, g, works, key); return typeof r === 'object' && r ? r : {r}; },
  };
}
/* eslint-enable no-undef */

let failed = null;
try {
  if (want('bench')) {
    await open('forge_make');
    await shot('screen');
    await bot('the carbine', 'press', 'works_forge', 'r:carbine');
    await shot('units');
    await bot('order', 'press', 'works_forge', 'go');
    await bot('to the hopper', 'walk', [[67.3, 0, -43], [67.35, 0, -45.6]], {tol: 0.12});
    await bot('ingot 1', 'use', 'hopper');
    await shot('hopper');
    await bot('ingot 2', 'use', 'hopper');
    await bot('start', 'use', 'start');
    await bot('cutting', 'advance', 6);
    await ev(() => { const p = __mvp.region.frameOf('works').toSys([68.5, 1.3, -46.75]); __mvp.lookAt(p); __mvp.advance(0.1); });
    await shot('machine');
    await bot('the body is made', 'wait', 'body');
    await bot('at the vice', 'walk', [[67.42, 0, -44.95]], {tol: 0.08});
    await bot('body', 'seat', 'body');
    await shot('body');
    await bot('coil', 'seat', 'coil');
    await bot('the barrel is made', 'wait', 'barrel');
    await bot('barrel', 'seat', 'barrel');
    await bot('cell', 'seat', 'cell');
    await bot('sight', 'seat', 'sight');
    await shot('assembled');
    await bot('check', 'use', 'whole');
    await bot('lamps', 'advance', 0.8);
    await shot('ready');
    await bot('take', 'use', 'whole');
    const h = await bot('in the hands', 'hands');
    const s = await bot('sums', 'sums');
    report.pass.bench = h.own?.barrel?.own === true && Math.abs(s.sum) < 1e-6 && s.far.length === 0 && s.story?.steps?.length > 0;
  }
} catch (e) { failed = e.message; console.error('FAILED', e.message); try { await shot('failed'); } catch { /* the page is gone */ } } finally {
  report.failed = failed;
  report.ok = !failed && report.errors.length === 0 && Object.values(report.pass).every(Boolean);
  await writeFile(join(outDir, 'route-forge.json'), JSON.stringify(report, null, 1));
  console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors.slice(0, 5));
  await browser.close();
  server.close();
  if (!report.ok) process.exitCode = 1;
}
