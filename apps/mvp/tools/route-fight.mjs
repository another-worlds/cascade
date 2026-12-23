// The fight bot of showcase stage 5: plays the outpost contract and the space
// fight end to end with real input (walking, looking, keys, mouse buttons;
// the flight array in the seat comes from src/game/autopilot.mjs).
//
//   contract  «Купол»: walk to the board, take «Освободить «Рудный-7»»
//   flight    to the ship, take off, 6.5 km over the moon, land at the outpost
//   fight     the carbine: four gunmen from cover, reloads, the pay
//   death     (a new page) stand in the open: the body wakes on the bunk of the inn (EX-4)
//   pirate    (a new page) the nose on the lead ring, the guns: the bounty
//
// Checks: the core's money sum stays 0, the pay comes from the outpost's
// account once, every accepted action was within its reach (BODY-2), no
// unexplained step of the body or the ship (WORLD-2), the eyes are the
// camera (BODY-1), one debug warp a page (the starting point, ADR 0038).
//
// Usage: node apps/mvp/tools/route-fight.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=outpost|death|pirate]
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/route-fight.json.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser, rendererOf} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
if (!build || !outDir) { console.error('usage: node tools/route-fight.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const only = args.find((a) => a.startsWith('--only='))?.slice(7) ?? null;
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
  console.log(step, JSON.stringify(data).slice(0, 360));
  if (data.failed) throw new Error(`${step}: ${data.failed}`);
  return data;
}
async function shot(name) {
  if (!SHOTS) return;
  const stats = await ev(() => __mvp.settle(12));
  const file = join(outDir, `${String(report.shots.length + 1).padStart(2, '0')}-${name}.png`);
  await page.screenshot({path: file, timeout: 180_000});
  report.shots.push({file: file.split(/[\\/]/).pop(), calls: stats.calls});
}
async function open(jump) {
  await page?.close();
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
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
  const M = window.__mvp, G = M.game, g = G.g, W = M.work.W, F = M.work.fight;
  const key = (code, hold = 0.08) => { M.input({[code]: true}); M.advance(hold); M.input({[code]: false}); M.advance(0.05); };
  const st = () => JSON.parse(M.core.state());
  const run = (max) => { const r = M.runTask(max); return r.status?.failed ? {failed: r.status.failed, at: r.brief} : {t: r.t}; };
  const fr = (id) => g.frames[id];
  const fighter = () => F.F.data.fighter;
  const B = window.__bot = {
    walk: (pts, o = {}) => { M.autopilot.walk(pts, o); return {...run(o.max ?? 240), at: g.body.pos.map((x) => +x.toFixed(1))}; },
    row: (id, text) => {
      const t = M.work.terminals.byId[id];
      const rows = M.work.terminals.build(t).rows;
      const i = rows.findIndex((r) => r.text.includes(text));
      if (i < 0) return {failed: `no row «${text}»: ${rows.map((r) => r.text).join(' | ')}`};
      M.lookAt(M.work.terminals.rowPoint(id, i)); M.advance(0.05);
      key('KeyE');
      return {row: rows[i].text, note: t.note || null};
    },
    beforeTerminal: (id, d = 0.95) => { const t = M.work.terminals.byId[id]; return {p: [t.center[0] + t.n[0] * d, 0, t.center[2] + t.n[2] * d]}; },
    mission: () => { const m = F.F.data.missions[0]; return {id: m.id, status: m.status, reward: m.reward, wallet: st().wallet, sum: st().money_sum}; },
    sit: () => { M.sit(); const r = M.runUntil('g.seated', 6); return r.ok ? {t: r.t} : {failed: 'no seat'}; },
    stand: () => { key('KeyY'); const r = M.runUntil('!g.seated && !g.anim', 4); M.runUntil('api.view.ship.state.stair > 0.995', 8); return r.ok ? {frame: g.frame.id} : {failed: 'did not stand'}; },
    fly: (place, p, o = {}) => {
      const f = fr(place);
      M.autopilot.fly(f.toSys(p), {tol: 20, stopSpeed: 6, speed: 220, ...o, face: o.nose ? f.dirToSys(o.nose) : 'target', up: f.dirToSys([0, 1, 0])});
      return {...run(o.max ?? 240), alt: Math.round(G.ship.altitude)};
    },
    land: (place, pad) => {
      M.autopilot.land(place, pad, {hover: 20});
      const r = run(240);
      const l = M.runUntil('s.mode === 0', 6);
      return l.ok ? r : {failed: `not landed: ${JSON.stringify(r)}`};
    },
    draw: () => { if (!F.carbineOn) key('Digit2'); M.advance(0.6); return F.carbineOn ? {battery: fighter().battery} : {failed: 'no carbine'}; },
    /**
     * Take a gunman down from `peek`: fire while he is up and in range,
     * reload when empty; under 45 health walk back to `cover` until healed.
     */
    engage: (id, peek, cover, max = 150) => {
      const f0 = F.F.shots, hits0 = F.F.hitsTaken, t1 = g.t;
      let retreats = 0;
      M.input({Mouse2: true});
      while (g.t - t1 < max) {
        const n = F.targets().find((x) => x.id === id);
        if (F.F.deaths) return {failed: 'the player died'};
        if (!n) { M.input({Mouse2: false}); return {t: +(g.t - t1).toFixed(1), shots: F.F.shots - f0, hits_taken: F.F.hitsTaken - hits0, retreats, health: fighter().health, left: F.targets().length}; }
        if (fighter().health < 45 && cover) {
          retreats++;
          M.input({Mouse2: false});
          const a = B.walk([cover], {tol: 0.2, run: true}); if (a.failed) return a;
          while (fighter().health < 95 && !F.F.deaths) M.advance(0.5);
          const b = B.walk([peek], {tol: 0.2}); if (b.failed) return b;
          M.input({Mouse2: true});
          continue;
        }
        M.lookAt(n.chest);
        if (fighter().battery < 3) key('KeyR');
        const up = n.standing && n.d < 39;
        M.input({Mouse0: up}); M.advance(1 / 60); M.input({Mouse0: false});
      }
      return {failed: `${id} is still up after ${max} s: ${JSON.stringify(F.targets().map((x) => [x.id, x.phase, +x.d.toFixed(1)]))}, shots ${F.F.shots - f0}`};
    },
    aimAt: (id) => { const n = F.targets().find((x) => x.id === id); M.input({Mouse2: true}); M.lookAt(n.chest); M.advance(0.4); const r = M.runUntil(`api.work.fight.targets().find((x) => x.id === '${id}')?.phase === 'aim'`, 8); M.advance(0.3); const m = F.targets().find((x) => x.id === id); M.lookAt(m.chest); return {phase: m.phase, waited: r.t}; },
    outpost: () => { const o = F.F.data.outposts[0]; return {cleared: o.cleared, alarm: o.alarm, left: o.left, mast: M.view.built.outpost.anchors.outpost.state}; },
    /** Stand in the open and do nothing until the body wakes elsewhere. */
    die: () => {
      const before = st().wallet;
      const r = M.runUntil('api.work.fight.F.deaths > 0', 120);
      if (!r.ok) return {failed: 'alive after 120 s in the open'};
      M.advance(0.5);
      return {t: r.t, frame: g.frame.id, pose: g.pose?.kind ?? null, body: g.body.pos.map((x) => +x.toFixed(1)), health: fighter().health, wallet: [before, st().wallet], claimed: st().facts.filter((f) => f.kind === 'death').map((f) => f.data.ship_claimed)};
    },
    /** E gets the body up from the bunk, two steps prove that the legs work. */
    getUp: () => {
      M.input({KeyE: true}); M.advance(0.2); M.input({KeyE: false}); M.advance(2.5);
      const a = g.body.pos.slice(), pose = g.pose?.kind ?? null;
      let walked = 0;
      for (const yaw of [0, 90, 180, 270]) { M.look(yaw, 0); M.input({KeyW: true}); M.advance(0.8); M.input({KeyW: false}); M.advance(0.2); walked = Math.max(walked, Math.hypot(g.body.pos[0] - a[0], g.body.pos[2] - a[2])); }
      return {pose, walked: +walked.toFixed(2), frame: g.frame.id};
    },
    /** The nose follows the lead ring; fire while it is within the gimbal. */
    dogfight: (max = 180) => {
      const P = W.pirates, t1 = g.t, before = st().wallet;
      let fired = 0;
      while (g.t - t1 < max) {
        const p = P.list.find((x) => !['idle', 'destroyed'].includes(x.state));
        if (!p || W.guns.destroyed) break;
        // The lead ring as the page draws it (a bolt flies 1400 m/s).
        const S = G.ship;
        let aim = p.pos;
        for (let i = 0; i < 4; i++) { const tof = Math.hypot(...aim.map((v, k) => v - S.pos[k])) / 1400; aim = p.pos.map((v, k) => v + (p.vel[k] - S.vel[k]) * tof); }
        const d = aim.map((v, k) => v - S.pos[k]), L = Math.hypot(...d);
        // The nose follows with a lag of about 0.45 s: turn to where the ring will be, as a hand does.
        M.autopilot.point(d.map((v, k) => v + (p.vel[k] - S.vel[k]) * 0.45), {tol: 0.2, hold: 99, timeout: 99});
        const nose = [0, 0, -1], [w, x, y, z] = S.q;
        const tx = 2 * (y * nose[2] - z * nose[1]), ty = 2 * (z * nose[0] - x * nose[2]), tz = 2 * (x * nose[1] - y * nose[0]);
        const f = [nose[0] + w * tx + (y * tz - z * ty), nose[1] + w * ty + (z * tx - x * tz), nose[2] + w * tz + (x * ty - y * tx)];
        const on = (f[0] * d[0] + f[1] * d[1] + f[2] * d[2]) / L > Math.cos(4 * Math.PI / 180) && L < 2500;
        M.input({Mouse0: on}); M.advance(0.05); fired += on ? 1 : 0;
      }
      M.input({Mouse0: false}); M.autopilot.stop();
      if (!W.guns.destroyed) return {failed: `the interceptor flies on after ${max} s: ${JSON.stringify(P.list.map((x) => [x.state, x.shield_pct, x.hull_pct]))}, shots ${W.guns.shots}, hits ${W.guns.hits}`};
      return {t: +(g.t - t1).toFixed(1), shots: W.guns.shots, hits: W.guns.hits, taken: P.hits, wallet: [before, st().wallet], sum: st().money_sum};
    },
    checks: () => {
      const L = W.log, c = g.checks, cam = G.camera(), e = G.eyeWorld();
      return {
        actions: L.length, accepted: L.filter((x) => x.ok).length,
        reach_violations: L.filter((x) => x.ok && x.reach > 0 && x.d != null && x.d > x.reach + 0.01).length,
        money_violations: L.filter((x) => x.money_sum !== 0).length, sum: st().money_sum, wallet: st().wallet,
        world2Body: c.world2Body, world2Ship: c.world2Ship, warps: g.warps,
        body1: Math.hypot(cam.eye[0] - e[0], cam.eye[1] - e[1], cam.eye[2] - e[2]),
      };
    },
  };
}
/* eslint-enable no-undef */

async function outpost() {
  await open('settlement-pad-1');
  const start = await bot('mission-open', 'mission');
  // «Купол»: from the pad through the lock to the board, and back.
  const at = (await ev(() => window.__bot.beforeTerminal('settlement_contracts'))).p;
  const way = (await ev(() => __mvp.places.settlement.paths.board)).map(([x, z]) => [x, 0, z]); // models/mine.json
  await bot('to-board', 'walk', [[3, 0, 455], ...way.slice(0, -1), at], {tol: 0.2, run: true});
  await bot('open-contract', 'row', 'settlement_contracts', 'Рудный');
  await shot('contract');
  await bot('accept', 'row', 'settlement_contracts', 'Принять');
  const m = await bot('mission-accepted', 'mission');
  if (m.status !== 'accepted') log('mission', {failed: m.status});
  await bot('to-ship', 'walk', [...way.slice(0, -1).reverse(), [3, 0, 455]], {tol: 0.3, run: true});
  await bot('aboard', 'walk', SHIP_IN, {tol: 0.15});
  await bot('sit', 'sit');
  await bot('lift', 'fly', 'settlement', [0, 60, 470], {nose: [0, 0, 1], speed: 30, tol: 4, strafe: true});
  await bot('climb', 'fly', 'settlement', [-60, 320, 640], {speed: 120});
  await bot('cross', 'fly', 'outpost', [0, 130, 520], {speed: 300, tol: 40, max: 300});
  await shot('approach');
  await bot('final', 'fly', 'outpost', [0, 45, 150], {speed: 80, tol: 8});
  await shot('final');
  await bot('land', 'land', 'outpost', 'outpost_pad_1');
  await bot('stand', 'stand');
  await bot('down-the-stair', 'walk', SHIP_OUT, {tol: 0.15});
  await bot('draw', 'draw');
  // To the first concrete screen; the fight goes from its edge.
  const cover = [-6.5, 0, 40.3], peek = [-4.1, 0, 40.3];
  await bot('to-screen', 'walk', [[-6.5, 0, 44], cover], {tol: 0.3});
  await shot('at-the-screen');
  await bot('peek', 'walk', [peek], {tol: 0.15});
  await bot('aim-1', 'aimAt', 'npc_1');
  await shot('aim');
  await bot('gunman-1', 'engage', 'npc_1', peek, cover);
  await bot('gunman-2', 'engage', 'npc_2', peek, cover);
  await shot('yard-clear');
  const cover3 = [21.2, 0, 16.2], peek3 = [18.6, 0, 16.2];
  await bot('to-crates', 'walk', [[3, 0, 34], [15, 0, 22], cover3], {tol: 0.3, run: true});
  await bot('peek-3', 'walk', [peek3], {tol: 0.15});
  await bot('gunman-3', 'engage', 'npc_3', peek3, cover3);
  await bot('to-door', 'walk', [[14, 0, 12], [4, 0, 5], [4, 0, -3]], {tol: 0.3});
  const cover4 = [3.4, 0, -5], peek4 = [0.4, 0, -3.5];
  await bot('peek-4', 'walk', [peek4], {tol: 0.15});
  await bot('gunman-4', 'engage', 'npc_4', peek4, cover4);
  await ev(() => __mvp.advance(1.5));
  const o = await bot('outpost', 'outpost');
  const end = await bot('mission-done', 'mission');
  await ev(() => { __mvp.look(0, 12); });
  await bot('to-yard', 'walk', [[-2, 0, 4], [-6, 0, 10], [-6, 0, 16]], {tol: 0.4});
  await ev(() => { const f = __mvp.game.g.frames.outpost; __mvp.lookAt(f.toSys([-10, 9, -4])); });
  await shot('outpost-free');
  const c = await bot('checks', 'checks');
  report.outpost = {start, end, outpost: o, checks: c};
  Object.assign(report.pass, {
    outpost_cleared: o.cleared && o.left === 0 && !o.alarm,
    mission_paid_once: end.status === 'done' && end.wallet - start.wallet === start.reward,
    outpost_rules: c.sum === 0 && c.money_violations === 0 && c.reach_violations === 0 && c.world2Body === 0 && c.world2Ship === 0 && c.body1 === 0 && c.warps === 1,
  });
}
// The way through the ship (its own frame): the seat, the inner stair, the airstair at the bow.
const inShip = (...pts) => pts.map(([x, z]) => ({frame: 'ship', p: [x, 0, z]}));
const SHIP_IN = inShip([0, -10.2], [0, -9.6], [0, -7.2], [0, -6.6], [0.6, -5.2], [0.45, -3.6], [-0.95, -3.45], [-0.95, -0.45], [0.4, -0.45], [0.68, -4.3], [0.68, -4.62]);
const SHIP_OUT = inShip([0.68, -4.3], [0.4, -0.45], [-0.95, -0.45], [-0.95, -3.45], [0.45, -3.6], [0.3, -5.6], [0, -6.6], [0, -8.0], [0, -9.6], [0, -10.6]);

async function death() {
  await open('outpost-fight');
  await bot('to-the-open', 'walk', [[-2, 0, 30]], {tol: 0.4});
  const d = await bot('death', 'die');
  await shot('woke-on-the-bunk');
  const up = await bot('up', 'getUp');
  const c = await bot('checks', 'checks');
  report.death = {...d, checks: c};
  report.pass.death_wakes_in_bed = d.frame === 'hostel' && d.pose === 'lie' && d.health === 100 && d.wallet[0] === d.wallet[1] && c.sum === 0;
  report.pass.gets_up_after_it = up.pose === null && up.walked > 0.5;
}

async function pirate() {
  await open('pirate-fight');
  await shot('pirate-contact');
  await ev(() => { __mvp.advance(6); });
  const r = await bot('dogfight', 'dogfight');
  await ev(() => __mvp.advance(0.35));
  await shot('pirate-explosion');
  const c = await bot('checks', 'checks');
  report.pirate = {...r, checks: c};
  Object.assign(report.pass, {
    bounty_paid: r.wallet[1] - r.wallet[0] === 250,
    pirate_rules: c.sum === 0 && c.money_violations === 0 && c.reach_violations === 0 && c.world2Ship === 0 && c.warps === 1,
  });
}

let ok = true;
try {
  for (const [name, fn] of Object.entries({outpost, death, pirate})) if (!only || only === name) await fn();
} catch (e) {
  ok = false;
  report.errors.push(String(e.stack ?? e));
  console.log('ERROR', e.message);
  try { if (SHOTS) await page.screenshot({path: join(outDir, 'zz-failure.png')}); } catch { /* the page is gone */ }
}
report.pass.complete = ok && report.errors.length === 0;
report.wall_s = +((Date.now() - t0) / 1000).toFixed(1);
await writeFile(join(outDir, 'route-fight.json'), JSON.stringify(report, null, 1));
console.log(report.renderer, '· errors', report.errors.length, report.errors.slice(0, 3));
const pass = Object.values(report.pass).every(Boolean);
console.log(pass ? 'PASS' : 'FAIL', JSON.stringify(report.pass), `${report.wall_s} s`);
await browser.close();
server.close();
process.exit(pass ? 0 : 1);
