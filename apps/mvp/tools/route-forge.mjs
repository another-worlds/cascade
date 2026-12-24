// The bot of the big bench, the range and the deep repair: does with real
// input (walking, looking, E, the wheel, the mouse) what a player does.
//
//   texts   every page of the bench's screen: no line is cut or leaves it
//   bench   two own ingots → the carbine is chosen on the screen, the ingots
//           go into the machine, five parts are taken, turned, seated and
//           fastened, the lamps, the weapon in the hands (story: own_made)
//   range   walks to the range next door, three hits (story: own_tested)
//   stand   the weapon on the stand, its measured numbers
//   arrive  on foot out to the yard and in again with two ingots in the pack,
//           then the bench and the range: what the story's bot does
//   pistol  the pistol from the bench in the hand, three hits
//   module  a module with a crystal on its board, put together by the arm for
//           the fee, worn in the suit; the carbine on the bench again, its
//           barrel off, another one from the shelf
//   weapon  a customer's carbine that does not fire: the two gauges, the dead
//           unit off, a new one from the shelf, the check, the pay
//   fit     a ready module onto the own rover and off again
//   ship    a ready thrust governor into the ship's service hatch
//           (--mouse: with the free mouse)
//   nodes   every kind of a broken unit: its own motions, the refusal of a
//           motion out of order, the two readings, the unit, the test run; and
//           a battery with E held down and nothing else (--kinds=wheel,gun)
//   truck   a wounded truck: the same on the convoy's own vehicle
//   garage  the customer's rover: a patch, then the whole unit; the pay
//
// Checks: the core's money sum stays 0, every accepted action was within its
// reach (BODY-2), the story's keys come, no error on the page.
//
// Usage: node apps/mvp/tools/route-forge.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=texts,bench,range,stand,arrive,pistol,module,weapon,fit,ship,nodes,truck,garage]
// --node: the page in Node without a browser (node-page.mjs), no pictures.
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/route-forge.json.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {IN, installForge, one, enter, bench, range, stand} from './forge-steps.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
if (!build || !outDir) { console.error('usage: node tools/route-forge.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null;
const want = (k) => !only || only.includes(k);
const one1 = args.find((a) => a.startsWith('--kinds='))?.slice(8).split(',') ?? null; // some of the mechanisms only
const MOUSE = args.includes('--mouse'); // the mechanisms with the free mouse
const NODE = args.includes('--node'), SHOTS = !NODE && !args.includes('--shots=0');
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
const {launchBrowser, rendererOf} = NODE ? {} : await import('./browser.mjs');
const browser = NODE ? null : await launchBrowser();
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
  if (NODE) {
    const {openNodePage} = await import('./node-page.mjs');
    page = await openNodePage(root, '?fixed=1&debug');
    page.errors.length = 0;
    await ev(installForge); await ev((on) => { window.__freeMouse = on; }, MOUSE);
    await ev((j) => { __mvp.debug.jump(j); __mvp.advance(0.5); }, jump);
    return;
  }
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?fixed=1&debug`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 120_000});
  report.renderer ??= await rendererOf(page);
  await ev(installForge); await ev((on) => { window.__freeMouse = on; }, MOUSE);
  await ev((j) => { __mvp.debug.jump(j); __mvp.advance(0.5); }, jump);
}
/** The next place in the same page, as one who plays with the debugger goes there. */
const go = (jump) => (page ? ev((j) => { __mvp.debug.jump(j); __mvp.advance(0.5); }, jump) : open(jump));
/** Mend a unit by the moves that its mechanism asks for; `at`: pictures at its stages, `wrong`: a motion out of order first. */
async function mend(id, {at = {}, wrong = false} = {}) {
  const moves = [], shown = new Set(), pic = async (k) => { if (at[k] && !shown.has(k)) { shown.add(k); await shot(at[k]); } };
  let bad = null;
  for (let i = 0; i < 60; i++) {
    const q = await bot('move', 'move', id);
    if (q.over) return {over: true, moves, wrong: bad};
    moves.push(`${q.what}${q.did && !q.did.endsWith('ok') ? '!' : ''}`);
    if (q.edge) { const e = (report.edges ??= {})[id] ??= [0, 0, q.fov]; e[0] = Math.max(e[0], q.edge[0]); e[1] = Math.max(e[1], q.edge[1]); }
    if (q.what === 'see' && wrong) bad = await bot('out of order', 'wrong', id);
    const c = (await bot('state', 'eval', `(F.repair.cases.get(${JSON.stringify(id)})?.r ?? null) && {n: F.repair.cases.get(${JSON.stringify(id)}).r.steps.reduce((x, y) => x + y, 0), of: F.repair.cases.get(${JSON.stringify(id)}).M.length, a: F.repair.cases.get(${JSON.stringify(id)}).r.a, b: F.repair.cases.get(${JSON.stringify(id)}).r.b}`));
    if (c.a != null && c.b != null) await pic('measured');
    if (q.what === 'step' && c.n > 0 && c.n < c.of) await pic('half');
    if (q.what === 'step' && c.n === c.of) { await bot('it settles', 'advance', 0.5); await pic('open'); }
    if (q.what === 'pull') { await bot('before the eyes', 'advance', 0.6); await pic('out'); }
    if (q.what === 'put') { await bot('it sits', 'advance', 0.6); await pic('back'); }
  }
  throw new Error(`${id} was not mended in 60 moves: ${moves.join(' ')}`);
}
/** What the steps of forge-steps.mjs want: the page, the log, the camera. */
const B = {ev, log, shot};
const bot = (name, fn, ...a) => one(B, name, fn, ...a);

let failed = null;
try {
  if (want('texts')) {
    await open('forge_make');
    const heavy = {body: 'body_heavy', coil: 'coil_strong', barrel: 'barrel_long', cell: 'cell_big', sight: 'sight_x3', muzzle: 'silencer'};
    const d = await ev(() => ({modules: Object.keys(__mvp.region.forge.data.modules), start: Object.fromEntries(Object.entries(__mvp.region.forge.data.weapons).map(([k, w]) => [k, w.start]))}));
    const pages = {list: {tab: 'make'}, carbine: {tab: 'make', recipe: 'carbine', opts: d.start.carbine}, heavy: {tab: 'make', recipe: 'carbine', opts: heavy}, pistol: {tab: 'make', recipe: 'pistol', opts: d.start.pistol}, items: {tab: 'items'}, jobs: {tab: 'jobs'}};
    for (const id of d.modules) for (const board of ['board', 'board_x']) pages[`${id}, ${board}`] = {tab: 'make', recipe: id, opts: {board}};
    const free = await bot('the pages', 'texts', pages);
    await bot('an order', 'press', 'works_forge', 'r:carbine');
    await bot('an order', 'press', 'works_forge', 'go');
    const load = await bot('the page of an order', 'texts', {load: {tab: 'make'}});
    report.pass.texts = free.lines > 200 && !free.bad.length && !load.bad.length;
  }
  if (want('bench')) {
    await open('forge_make');
    await shot('screen');
    const h = await bench(B);
    report.pass.bench = h.own?.barrel?.own === true && Math.abs(h.sum) < 1e-6 && h.far.length === 0 && h.story?.steps?.length > 0;
  }
  if (want('range')) {
    if (!want('bench')) await open('forge_range');
    const f = await range(B);
    report.pass.range = f.hits >= 3 && !f.wanted && Math.abs(f.sum) < 1e-6 && f.far.length === 0;
  }
  if (want('stand')) {
    if (!want('range') && !want('bench')) await open('forge_stand');
    const r = await stand(B);
    report.pass.stand = (r.rows?.length ?? 0) >= 4 && r.far.length === 0;
  }
  if (want('arrive')) {
    // Out of the works to the yard and in again, as from a rover; then the
    // whole bench and the lane.
    await open('forge_make');
    await bot('out to the yard', 'walk', [...IN[0][2]].reverse().concat([[52, 0, 4], [12, 0, 10]]), {tol: 0.3, max: 240});
    await shot('yard');
    await enter(B);
    const h = await bench(B), f = await range(B);
    report.pass.arrive = h.own?.barrel?.own === true && f.hits >= 3 && f.story?.status !== 'active' && f.far.length === 0;
  }
  if (want('pistol')) {
    await open('forge_pistol');
    await bot('at the lane', 'advance', 0.8);
    await shot('pistol');
    const f = await bot('three bolts', 'fire', [68.38, 1.4, -58.2], 3);
    await shot('pistol-shot');
    const s = await bot('sums', 'sums');
    report.pass.pistol = f.hits >= 3 && f.battery < 20 && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
  }
  if (want('module')) {
    await open('forge_make');
    await bot('the recycler', 'press', 'works_forge', 'r:recycler');
    await bot('a crystal on its board', 'press', 'works_forge', 'o:board:board_x');
    await shot('module-page');
    await bot('order a module', 'press', 'works_forge', 'go');
    await bot('to the shelf', 'walk', [[67.3, 0, -43], [67.35, 0, -45.6]], {tol: 0.12});
    await bot('steel', 'use', 'bin', 'metal');
    await bot('into the machine', 'use', 'hopper');
    await bot('a crystal', 'use', 'bin', 'crystal');
    await bot('into the machine too', 'use', 'hopper');
    await bot('start the case', 'use', 'start');
    await bot('the case is made', 'wait', 'case');
    await bot('the board is made', 'wait', 'board');
    await bot('to the arm', 'walk', [[67.5, 0, -44.0]], {tol: 0.1});
    await bot('the arm', 'use', 'arm');
    await bot('it works', 'advance', 5);
    await ev(() => { __mvp.lookAt(__mvp.region.forge.bench.pointOf('whole')); __mvp.advance(0.1); });
    await shot('arm');
    await bot('assembled', 'ready', 'ready');
    await bot('take the module', 'use', 'whole');
    const m = await bot('the module', 'hands');
    await bot('back to the screen', 'walk', [[67.3, 0, -43], [67.5, 0, -41.4]], {tol: 0.12});
    await bot('mine', 'press', 'works_forge', 'tab:items');
    await shot('items');
    const w = await bot('things', 'eval', '({list: R.st.forge.items.map((x) => [x.id, x.kind, x.name])})');
    const mod = w.list.find((x) => x[1] === 'module'), gun = w.list.find((x) => x[1] === 'weapon');
    await bot('put it on', 'press', 'works_forge', `fit:${mod?.[0]}`);
    const b = await bot('what it changes', 'eval', '({bonus: R.st.forge.bonus, fitted: R.st.forge.fitted.map((x) => [x.name, x.target])})');
    // The old barrel off, a short one from the shelf.
    await bot('the weapon on the bench', 'press', 'works_forge', `open:${gun?.[0]}`);
    await bot('to the cradle', 'walk', [[67.42, 0, -44.95]], {tol: 0.08});
    await bot('the barrel off', 'hold', 'strip', 'barrel', 1.4);
    await shot('strip');
    await bot('to the screen again', 'walk', [[67.5, 0, -41.4]], {tol: 0.12});
    await shot('service');
    await bot('a short one', 'press', 'works_forge', 's:barrel:barrel_short');
    await bot('to the cradle again', 'walk', [[67.42, 0, -44.95]], {tol: 0.08});
    await bot('the short barrel', 'seat', 'barrel');
    await shot('short');
    await bot('check it', 'use', 'whole');
    await bot('lamps again', 'advance', 0.8);
    await bot('take it', 'use', 'whole');
    const h = await bot('the short one in the hands', 'hands');
    const s = await bot('sums', 'sums');
    report.pass.module = !!m.hand && b.bonus?.suit?.thirst < 0.55 && b.bonus.suit.pack < 1 && h.gun?.range === 28 && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
  }
  if (want('weapon')) {
    await open('forge_make');
    await bot('the orders', 'press', 'works_forge', 'tab:jobs');
    await shot('orders');
    await bot('the guard\'s carbine', 'press', 'works_forge', 'take:fix_carbine');
    await shot('gauges');
    const lines = await bot('its pages', 'texts', {service: {tab: 'make'}, jobs: {tab: 'jobs'}});
    const was = (await bot('sums before', 'sums')).wallet;
    const id = (await bot('what the gauges say', 'eval', '(() => { const g = R.st.forge.bench.gauge; return {id: F.data.machines.carbine.causes.find((c) => c.a === g.was[0] && c.b === g.was[1])?.id, a: g.a, b: g.b, symptom: g.symptom, next: F.bench.next()}; })()')).id;
    const off = {coil: ['barrel', 'cell', 'coil'], cell: ['cell'], barrel: ['barrel']}[id];
    await bot('to its cradle', 'walk', [[67.42, 0, -44.95]], {tol: 0.08});
    for (const s of off) await bot(`${s} off`, 'hold', 'strip', s, 1.6);
    await shot('dead-unit');
    await bot('to the shelf on the screen', 'walk', [[67.5, 0, -41.4]], {tol: 0.12});
    await shot('new-unit');
    const free = await bot('its page now', 'texts', {free: {tab: 'make'}});
    await bot('a new one', 'press', 'works_forge', `s:${id}:${id}_std`);
    await bot('back to the cradle', 'walk', [[67.42, 0, -44.95]], {tol: 0.08});
    await bot(`the new ${id}`, 'seat', id);
    for (const s of off.filter((x) => x !== id)) { await bot(`${s} on the mat`, 'use', 'mat'); await bot(`${s} back`, 'seat', s); }
    await shot('in-norm');
    const ok = await bot('the gauges again', 'eval', '({...R.st.forge.bench.gauge, next: F.bench.next()})');
    await bot('close it', 'use', 'whole');
    await bot('its lamps', 'advance', 0.8);
    await bot('to the screen for the pay', 'walk', [[67.5, 0, -41.4]], {tol: 0.12});
    await shot('hand-in');
    await bot('hand it in', 'press', 'works_forge', 'hand');
    const s = await bot('sums', 'sums'), left = await bot('nothing stays', 'eval', '({order: R.st.forge.bench.order, job: R.st.forge.jobs.find((j) => j.id === "fix_carbine").status, items: R.st.forge.items.length})');
    report.pass.weapon = ok.ok === true && left.order === null && left.job === 'done' && s.wallet > was + 60 && s.wallet < was + 160 && Math.abs(s.sum) < 1e-6 && s.far.length === 0 && !lines.bad.length && !free.bad.length;
  }
  if (want('fit')) {
    await open('forge_fit');
    await bot('at the rover', 'advance', 0.6);
    const car = (await bot('own rover', 'eval', '({id: R.st.vehicles.find((x) => x.owner === "player")?.id ?? R.vehicles.near(R.eyeDir().eye, 6)[0]?.id})')).id;
    await shot('fit');
    const on = await bot('on', 'mount', 'fit', car);
    await shot('fitted');
    const off = await bot('off', 'mount', 'off', car);
    const s = await bot('sums', 'sums');
    report.pass.fit = on.fitted.length === 1 && on.bonus?.[`car:${car}`]?.vmax > 1.15 && off.fitted.length === 0 && s.far.length === 0;
  }
  if (want('ship')) {
    await open('forge_ship');
    await bot('under the hatch', 'advance', 0.6);
    await shot('hatch');
    const on = await bot('into the hatch', 'mount', 'fit', 'ship');
    await shot('ship');
    const s = await bot('sums', 'sums');
    report.pass.ship = on.fitted.length === 1 && on.bonus?.ship?.thrust > 1.1 && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
  }
  if (want('garage')) {
    await open('forge_garage'); // a world of its own: the whole unit is dear, the parts before have spent the wallet
    await bot('at the customer', 'advance', 0.6);
    const l = await bot('what is broken', 'repairs');
    const id = l.list.map((x) => x.split(' ')[0]).find((x) => x.endsWith('wheel_rl'));
    if (!id) throw new Error('no broken wheel near');
    await shot('garage');
    await bot('look', 'box', id, 'see');
    await bot('the patch', 'box', id, 'tape', 0, 0.8);
    await bot('twenty seconds', 'advance', 21);
    const half = await bot('patched', 'car', id.split('/')[0]);
    await shot('patched');
    await bot('the whole unit', 'box', id, 'tag', 0, 1.4);
    await bot('it runs', 'advance', 2);
    const c = await bot('the wheel', 'car', id.split('/')[0]);
    const s = await bot('sums', 'sums');
    const jobs = await bot('the job', 'eval', '({jobs: R.st.forge.jobs.map((j) => [j.id, j.status])})');
    report.pass.garage = half.parts?.wheel_rl === 40 && c.parts?.wheel_rl === 100 && jobs.jobs.find((j) => j[0] === 'fix_rover')?.[1] === 'done' && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
  }
  if (want('nodes')) {
    // Every kind of a broken unit, mended by the moves that its tester asks for.
    const kinds = one1 ?? (await (async () => { await go('forge_node_wheel'); return Object.keys((await bot('the kinds', 'eval', 'F.data.nodes.kinds'))); })());
    report.nodes = {};
    for (const kind of kinds) {
      await go(`forge_node_${kind}`);
      await bot(`${kind}: before it`, 'advance', 0.6);
      const l = await bot('what is broken', 'repairs'), id = l.list.find((x) => x.split(' ')[1] === kind)?.split(' ')[0];
      if (!id) throw new Error(`no broken ${kind} near`);
      const was = (await bot('sums', 'sums')).wallet;
      await shot(`${kind}-hurt`);
      const m = await mend(id, {wrong: true, at: {measured: `${kind}-probes`, half: `${kind}-half`, open: `${kind}-open`, out: `${kind}-out`}});
      await shot(`${kind}-mended`);
      const [car, part] = id.split('/'), c = await bot('the part', 'car', car), s = await bot('sums', 'sums');
      report.nodes[kind] = {moves: m.moves, health: c.parts?.[part], paid: +(was - s.wallet).toFixed(2), refused: m.wrong?.reason};
      report.pass[kind] = m.over && c.parts?.[part] === 100 && m.wrong?.ok === false && m.wrong.same && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
    }
    // E held down and nothing else: it goes as far as the choice, and closes by itself.
    await go('forge_node_battery');
    await bot('before it', 'advance', 0.6);
    const id = (await bot('what is broken', 'repairs')).list.find((x) => x.includes(' battery '))?.split(' ')[0];
    await bot('look', 'move', id);
    const h = await bot('E held', 'alone', id, 16);
    report.pass.held = h.did.filter((x) => x.startsWith('step')).length >= 1 && h.did.filter((x) => x.startsWith('measure')).length === 2 && h.did.every((x) => x.endsWith(' ok'));
  }
  if (want('truck')) {
    await go('forge_truck');
    await bot('at the truck', 'advance', 0.6);
    const l = await bot('what is broken', 'repairs');
    const id = l.list.map((x) => x.split(' ')[0]).find((x) => x.endsWith('wheel_ml'));
    if (!id) throw new Error('no broken wheel near');
    await shot('truck');
    const m = await mend(id, {at: {measured: 'probe', half: 'half', open: 'open', out: 'pulled', back: 'new'}});
    await shot('mended');
    const c = await bot('the wheel', 'car', id.split('/')[0]);
    const s = await bot('sums', 'sums');
    report.pass.truck = m.over && c.parts?.wheel_ml === 100 && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
  }
} catch (e) { failed = e.message; console.error('FAILED', e.message); try { await shot('failed'); } catch { /* the page is gone */ } } finally {
  if (NODE) report.errors.push(...(page?.errors ?? []));
  report.failed = failed;
  report.ok = !failed && report.errors.length === 0 && Object.values(report.pass).every(Boolean);
  await writeFile(join(outDir, 'route-forge.json'), JSON.stringify(report, null, 1));
  console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors.slice(0, 5));
  await browser?.close();
  server.close();
  if (NODE) process.exit(report.ok ? 0 : 1);
  if (!report.ok) process.exitCode = 1;
}
