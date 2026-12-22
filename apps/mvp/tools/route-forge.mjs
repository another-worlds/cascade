// The bot of the big bench, the range and the deep repair: does with real
// input (walking, looking, E, the wheel, the mouse) what a player does.
//
//   bench   two own ingots → the carbine is chosen on the screen, the ingots
//           go into the machine, five parts are taken, turned, seated and
//           fastened, the lamps, the weapon in the hands (story: own_made)
//   range   walks to the range next door, three hits (story: own_tested)
//   stand   the weapon on the stand, its measured numbers
//   module  a module by the arm for the fee, worn in the suit; the carbine on
//           the bench again, its barrel off, another one from the shelf
//   fit     a ready module onto the own rover and off again
//   truck   a wounded truck: tester, power, hatch, the unit, the test run
//   garage  the customer's rover: a patch, then the whole unit; the pay
//
// Checks: the core's money sum stays 0, every accepted action was within its
// reach (BODY-2), the story's keys come, no error on the page.
//
// Usage: node apps/mvp/tools/route-forge.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=bench,range,stand,module,fit,truck,garage]
// --node: the page in Node without a browser (node-page.mjs), no pictures.
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/route-forge.json.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
if (!build || !outDir) { console.error('usage: node tools/route-forge.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null;
const want = (k) => !only || only.includes(k);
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
    await ev(installBot);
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
    ready: (phase, max = 60) => { const t = g.t; while (g.t - t < max && order()?.phase !== phase) M.advance(0.25); return order()?.phase === phase ? {t: +(g.t - t).toFixed(1)} : {failed: `not ${phase}: ${JSON.stringify(order())?.slice(0, 200)}`}; },
    /** Hold E on a point of the bench. */
    hold: (what, slot, s) => {
      const p = F.bench.pointOf(what, slot);
      if (!p) return {failed: `no point ${what} ${slot ?? ''}`};
      M.lookAt(p); M.advance(0.12);
      const pr = R.prompt?.();
      M.input({KeyE: true}); M.advance(s); M.input({KeyE: false}); M.advance(0.3);
      const last = R.log.at(-1);
      return {prompt: pr, act: last && `${last.kind} ${last.ok ? 'ok' : last.reason}`, hand: R.st.person?.hand?.name ?? null};
    },
    /** Hold E on a vehicle's side: the module on or off. */
    mount: (what, car) => {
      const p = F.fit.pointOf(what, car);
      if (!p) return {failed: `no place on ${car}`};
      M.lookAt(p); M.advance(0.12);
      const pr = R.prompt?.(), seen = F.fit.look?.what;
      M.input({KeyE: true}); M.advance(1.9); M.input({KeyE: false}); M.advance(0.3);
      const f = st().fitted.map((x) => `${x.name} ${x.target}`), last = R.log.at(-1);
      return {seen, prompt: pr, act: last && `${last.kind} ${last.ok ? 'ok' : last.reason}`, fitted: f, bonus: st().bonus};
    },
    advance: (s) => { M.advance(s); return {}; },
    /** Take a part, turn it with the wheel, bring it to the seat with the dot. */
    seat: (slot) => {
      const t = g.t, b = F.bench;
      for (let i = 0; i < 60 && !b.pointOf('part', slot); i++) M.advance(0.05);
      M.lookAt(b.pointOf('part', slot)); M.advance(0.12); key('KeyE');
      if (b.held?.slot !== slot) return {failed: `did not take ${slot}: ${JSON.stringify(b.look && {what: b.look.what, slot: b.look.slot})} at ${JSON.stringify(b.pointOf('part', slot) && works().toLocal(b.pointOf('part', slot)).map((x) => +x.toFixed(2)))} ${JSON.stringify(order()?.parts.map((p) => `${p.slot}:${p.state}`))} ${why()}`};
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
    /** Aim with the right button and fire one bolt at a point of the works. */
    fire: (at, n = 3) => {
      const W2 = R.W;
      if (!W2.fight.carbine) { key('Digit2'); M.advance(0.7); }
      const out = [];
      for (let i = 0; i < n; i++) {
        M.lookAt(works().toSys(at)); M.input({Mouse2: true}); M.advance(0.5);
        const f0 = st().range.fired;
        key('Mouse0', 0.05); M.advance(0.45);
        const r = st().range;
        if (r.fired === f0) return {failed: `shot ${i + 1} did not leave: ${why()} ${JSON.stringify(W2.fight.data?.fighter ?? null)}`};
        out.push(r.shots.at(-1)?.ring ?? 'miss');
      }
      M.input({Mouse2: false}); M.advance(0.3);
      const r = st().range;
      return {rings: out, hits: r.hits, fired: r.fired, group_cm: r.group_cm, tested: R.st.person?.sling?.module?.tested ?? null, crimes: (JSON.parse(M.core.state()).facts ?? []).filter((f) => f.kind === 'crime').length};
    },
    holster: () => { if (R.W.fight.carbine) key('Digit2'); M.advance(0.5); return {carbine: R.W.fight.carbine}; },
    stand: () => {
      M.lookAt(F.range.pointOf('stand')); M.advance(0.15);
      const pr = R.prompt?.();
      key('KeyE'); M.advance(0.4);
      return {prompt: pr, stand: st().stand && {name: st().stand.name, done: st().stand.done}, note: why()};
    },
    rows: () => ({rows: st().stand?.rows?.map((r) => `${r.name}: ${r.factory} → ${r.measured} ${r.unit}`)}),
    /** Press or hold E on a point of a service box until its work is done. */
    box: (id, what, k, hold = 0) => {
      // Down on the knee first.
      for (let i = 0; i < 60 && F.repair.knee && F.repair.knee.k < 1; i++) M.advance(0.05);
      M.advance(0.05);
      const p = F.repair.pointOf(id, what, k);
      if (!p) return {failed: `no box ${id}: ${JSON.stringify([...F.repair.boxes.keys()])}`};
      M.lookAt(p); M.advance(0.12);
      const pr = R.prompt?.(), seen = F.repair.look?.what;
      if (!hold) key('KeyE'); else { M.input({KeyE: true}); M.advance(hold + 0.15); M.input({KeyE: false}); M.advance(0.1); }
      const c = st().repairs.find((x) => x.id === id), last = R.log.at(-1);
      return {seen, prompt: pr, act: last && `${last.kind} ${last.ok ? 'ok' : last.reason}`, a: c?.a, b: c?.b, live: c?.live, open: c?.open, units: c?.units, health: c?.health};
    },
    repairs: () => ({list: st().repairs.map((r) => `${r.id} ${r.machine} ${r.health}`), at: g.body.pos.map((x) => +x.toFixed(2)), boxes: [...F.repair.boxes.keys()]}),
    /** What the two readings mean, by the table a player reads on the box. */
    cause: (id) => { const c = st().repairs.find((x) => x.id === id), m = F.data.machines[c.machine], q = m.causes.find((x) => x.a === c.a && x.b === c.b); return q ? {cause: q.id, bolts: m.units.find((u) => u.id === q.id).bolts, s: m.units.find((u) => u.id === q.id).s} : {failed: `the readings ${c.a}/${c.b} fit nothing`}; },
    car: (id) => { const v = R.st.vehicles?.find((x) => x.id === id); return v ? {parts: v.parts, name: v.name} : {failed: `no car ${id}`}; },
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
  if (want('range')) {
    if (!want('bench')) await open('forge_range');
    else await bot('to the range', 'walk', [[66.4, 0, -46], [66.4, 0, -52.4], [38, 0, -52.6], [38, 0, -56], [39.35, 0, -58.2]], {tol: 0.15});
    await shot('range');
    const f = await bot('three shots', 'fire', [68.38, 1.4, -58.2], 3);
    await shot('target');
    const s = await bot('sums', 'sums');
    report.pass.range = f.hits >= 3 && f.crimes === 0 && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
    await bot('holster', 'holster');
  }
  if (want('stand')) {
    if (want('range') || want('bench')) await bot('to the stand', 'walk', [[38, 0, -56], [38, 0, -52.4], [56, 0, -52.0]], {tol: 0.15});
    else await open('forge_stand');
    await bot('on the stand', 'stand');
    await bot('the run', 'advance', 5);
    await shot('stand-run');
    await bot('to the end', 'advance', 6);
    const r = await bot('measured', 'rows');
    await shot('stand');
    const t = await bot('off the stand', 'stand');
    report.pass.stand = (r.rows?.length ?? 0) >= 4 && !t.stand;
  }
  if (want('module')) {
    await open('forge_make');
    await bot('the recycler', 'press', 'works_forge', 'r:recycler');
    await shot('module-page');
    await bot('order a module', 'press', 'works_forge', 'go');
    await bot('to the shelf', 'walk', [[67.3, 0, -43], [67.35, 0, -45.6]], {tol: 0.12});
    await bot('steel', 'use', 'bin', 'metal');
    await bot('into the machine', 'use', 'hopper');
    await bot('start the case', 'use', 'start');
    await bot('the case is made', 'wait', 'case');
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
    report.pass.module = !!m.hand && b.bonus?.suit?.thirst < 1 && h.gun?.range === 28 && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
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
  if (want('garage')) {
    await open('forge_garage');
    await bot('at the customer', 'advance', 0.6);
    const l = await bot('what is broken', 'repairs');
    const id = l.list.map((x) => x.split(' ')[0]).find((x) => x.endsWith('wheel_rl'));
    if (!id) throw new Error('no broken wheel near');
    await shot('garage');
    await bot('look', 'box', id, 'see');
    await bot('the patch', 'box', id, 'patch');
    await bot('twenty seconds', 'advance', 21);
    const half = await bot('patched', 'car', id.split('/')[0]);
    await shot('patched');
    await bot('the whole unit', 'box', id, 'swap');
    await bot('it runs', 'advance', 2);
    const c = await bot('the wheel', 'car', id.split('/')[0]);
    const s = await bot('sums', 'sums');
    const jobs = await bot('the job', 'eval', '({jobs: R.st.forge.jobs.map((j) => [j.id, j.status])})');
    report.pass.garage = half.parts?.wheel_rl === 40 && c.parts?.wheel_rl === 100 && jobs.jobs.find((j) => j[0] === 'fix_rover')?.[1] === 'done' && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
  }
  if (want('truck')) {
    await open('forge_truck');
    await bot('at the truck', 'advance', 0.6);
    const l = await bot('what is broken', 'repairs');
    const id = l.list.map((x) => x.split(' ')[0]).find((x) => x.endsWith('wheel_ml'));
    if (!id) throw new Error('no broken wheel near');
    await shot('truck');
    await bot('look', 'box', id, 'see');
    await bot('probe A', 'box', id, 'a', 0, 1);
    await shot('probe');
    await bot('probe B', 'box', id, 'b', 0, 1);
    const q = await bot('the cause', 'cause', id);
    await bot('power off', 'box', id, 'lever', 0, 0.5);
    await bot('open', 'box', id, 'cover', 0, 0.8);
    await bot('it falls', 'advance', 0.6);
    await shot('open');
    for (let i = 0; i < q.bolts; i++) await bot(`bolt ${i + 1}`, 'box', id, 'bolt', i, 0.75);
    await bot('pull', 'box', id, 'unit', q.cause, q.s);
    await bot('in the hand', 'advance', 0.5);
    await shot('pulled');
    await bot('laid down', 'advance', 1.2);
    await bot('put', 'box', id, 'unit', q.cause, q.s * 0.7);
    await bot('it sits', 'advance', 0.6);
    await shot('new');
    await bot('close', 'box', id, 'close', 0, 0.7);
    await bot('it shuts', 'advance', 0.5);
    await bot('power on', 'box', id, 'lever', 0, 0.5);
    await bot('test', 'box', id, 'test');
    await bot('three seconds', 'advance', 3.4);
    await shot('mended');
    const c = await bot('the wheel', 'car', id.split('/')[0]);
    const s = await bot('sums', 'sums');
    report.pass.truck = c.parts?.wheel_ml === 100 && Math.abs(s.sum) < 1e-6 && s.far.length === 0;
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
