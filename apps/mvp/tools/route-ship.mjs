// The ship's bot: Alex's three complaints of 22 December 2026 and the
// cockpit, on the page itself, with the keys of a pilot.
//
//   rest      by the station with the hands off the ship stays where it is
//   corridor  out of the approach corridor: the countdown; back in time — nothing; out again — the fine
//   help      the landing help brings the ship down; the screens turn by themselves
//   start     the cockpit's power off and on, the quick start, the pips, the speed limit
//   shots     the carbine on the deck, on a tank and on the moon's dust: a mark for every shot, the guards' word
//   struck    the interceptor's bolts: the shield, the hull, the alarms, what fails
//
// Usage: node apps/mvp/tools/route-ship.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=rest,help]
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/route-ship.json.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser, rendererOf} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
if (!build || !outDir) { console.error('usage: node tools/route-ship.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null;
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
const report = {started: new Date().toISOString(), steps: {}, shots: [], pass: {}, errors: []};
const t0 = Date.now();
const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
page.on('pageerror', (e) => report.errors.push(e.stack ?? e.message));
page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });
async function shot(name) {
  if (!SHOTS) return;
  await page.evaluate(() => __mvp.settle(6));
  const file = `${String(report.shots.length + 1).padStart(2, '0')}-${name}.png`;
  await page.screenshot({path: join(outDir, file), timeout: 180_000});
  report.shots.push(file);
}

/* eslint-disable no-undef */
function installBot() {
  const M = window.__mvp, G = M.game, g = G.g, W = M.work.W, K = M.cockpit;
  const live = (s) => { for (let i = 0; i < s * 30; i++) M.liveFrame(1 / 30); };
  const key = (code, hold = 0.08) => { M.input({[code]: true}); M.advance(hold); M.input({[code]: false}); M.advance(0.05); };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const jump = (id) => { M.input(Object.fromEntries([...g.keys].map((k) => [k, false]))); M.autopilot.stop?.(); M.debug.jump(id); M.advance(0.6); };
  const pages = () => Object.fromEntries(['left', 'top', 'right', 'bottom'].map((n) => [n, K.screens.page(n)]));
  const S = () => G.ship;
  const lane = () => { const b = K.traffic.info.berth, k = Math.hypot(1, b.slope); return (s) => g.frames[b.place].toSys([b.from[0], b.from[1] + b.slope * (b.z0 + s / k), b.z0 + s / k]); };
  window.__bot = {
    rest: () => {
      const out = {};
      for (const id of ['station-d1-approach-3km', 'station-d1-approach-500m', 'station-d1-flyby', 'station-d1-approach-150m']) {
        jump(id); M.advance(2);
        const p = S().pos.slice(); M.advance(8);
        out[id] = +dist(p, S().pos).toFixed(3);
      }
      // Strafe right and left, up and down: the same answer within 2 %.
      const push = {};
      for (const k of ['KeyA', 'KeyD', 'Space', 'KeyV']) {
        jump('station-d1-approach-3km'); M.advance(1);
        const p = S().pos.slice(); M.input({[k]: true}); M.advance(2); M.input({[k]: false});
        const v = S().speed; M.advance(6);
        push[k] = {v: +v.toFixed(2), rest: +S().speed.toFixed(3), way: +dist(p, S().pos).toFixed(2)};
      }
      const ways = Object.values(push).map((x) => x.way);
      return {drift: out, push, spread: +(Math.max(...ways) / Math.min(...ways)).toFixed(3)};
    },
    corridor: () => {
      jump('station-d1-approach-500m'); M.advance(1);
      const at = lane(), money = W.st.wallet, a0 = W.st.atc.phase, f = g.frames.station;
      // Into the corridor, then out of it to port: the shuttles fly level with it to starboard, lower to port.
      M.autopilot.fly(at(W.st.atc.s - 40), {tol: 3, stopSpeed: 3, speed: 40, strafe: true, up: f.dirToSys([0, 1, 0])});
      M.runTask(20); M.autopilot.stop?.(); M.advance(1);
      const inside = W.st.atc.phase;
      M.input({KeyA: true});
      const w = M.runUntil("api.work.W.st.atc.phase === 'warned'", 25); M.input({KeyA: false});
      live(0.6);
      const warned = {ok: w.ok, t: w.t, alerts: K.alerts.list.map((x) => x.text), page: K.screens.page('right'), out: +W.st.atc.out.toFixed(1)};
      return {before: a0, inside, money, warned, s: W.st.atc.s, axis: at(W.st.atc.s), up: f.dirToSys([0, 1, 0])};
    },
    back: (c) => {
      M.autopilot.fly(c.axis, {tol: 4, stopSpeed: 4, speed: 60, strafe: true, up: c.up});
      const r = M.runUntil("api.work.W.st.atc.phase !== 'warned'", 12); M.autopilot.stop?.(); M.advance(0.5);
      return {t: r.t, left: +(W.st.atc.deadline - S().t).toFixed(1), phase: W.st.atc.phase, money: W.st.wallet - c.money, violations: W.st.atc.violations};
    },
    leave: (c) => {
      const said = [];
      const m0 = W.st.wallet; M.advance(2);
      M.input({KeyA: true}); M.advance(3); M.input({KeyA: false});
      const r = M.runUntil("api.work.W.st.atc.phase === 'withdrawn'", 30); live(0.8);
      said.push(...M.visorLines());
      return {ok: r.ok, t: r.t, phase: W.st.atc.phase, fine: m0 - W.st.wallet, written: W.st.atc.last_fine, violations: W.st.atc.violations, said, page: K.screens.page('right'), sum: W.st.money_sum};
    },
    help: () => {
      jump('station-d1-approach-150m');
      if (!['cleared', 'corridor'].includes(W.st.atc.phase)) { key('KeyT'); M.advance(0.5); }
      const v0 = W.st.atc.violations; key('KeyG');
      const on = S().assist, seen = new Set();
      let t = 0;
      while (S().mode !== 0 && t < 90) { M.advance(0.25); live(0.04); t += 0.29; seen.add(K.screens.page('top')); }
      return {on, t: +t.toFixed(1), landed: S().mode === 0, pad: S().landedPlace, violations: W.st.atc.violations - v0, seen: [...seen], hull: Math.min(...W.st.systems.hull), pages: pages()};
    },
    start: () => {
      const L = () => ({live: +K.C.live.toFixed(2), boot: +K.C.boot.toFixed(2), lit: ['left', 'top', 'right', 'bottom'].map((n) => K.C.screenOn(n) >= 1)});
      const a = L(); key('KeyU'); live(0.3); const off = L();
      M.input({Space: true}); M.advance(1); M.input({Space: false}); const held = S().mode === 0;
      key('KeyU'); live(0.2); const quick = L(); M.advance(1.2); live(0.1); const ready = L();
      // Up from the seat and back: the long start.
      M.stand(); M.runUntil('!g.anim && !g.seated', 4); M.advance(2.2); const asleep = L();
      M.sit(); M.advance(1.6); live(0.1); const half = L(); M.advance(3); live(0.1); const awake = L();
      return {a, off, held, quick, ready, asleep, half, awake};
    },
    hands: () => {
      jump('station-d1-approach-3km'); M.advance(1);
      const top = S().limitFwd; key('Digit1'); key('Digit1'); const pips = S().pips.slice(), gain = W.st.systems.gain.thrust;
      for (let i = 0; i < 4; i++) M.wheel(1);
      const limit = K.C.limit; M.input({KeyW: true}); M.advance(8); const v = S().speed; M.input({KeyW: false}); M.advance(4);
      for (let i = 0; i < 40; i++) M.wheel(-1);
      const free = K.C.limit; key('Digit4');
      return {top, pips, gain, limit, v: +v.toFixed(2), free, even: S().pips.slice()};
    },
    shots: () => {
      let seq = 0, shots = 0;
      const mats = {}, fire = (yaw, pitch, n) => {
        M.look(yaw, pitch); M.advance(0.1);
        for (let i = 0; i < n; i++) {
          M.input({Mouse0: true}); live(0.05); M.input({Mouse0: false}); live(0.3); // one round: the next comes after 0.1 s
          for (const f of W.st.facts) if (f.seq > seq) { seq = f.seq; if (f.kind === 'shot' && f.data.by === 'player') shots++; if (f.kind === 'impact') { const k = `${f.data.on}:${f.data.mat}`; mats[k] = (mats[k] ?? 0) + 1; } }
        }
      };
      const at = (id) => { jump(id); if (W.tool !== 'carbine') key('Digit2'); M.advance(1.2); seq = Math.max(0, ...W.st.facts.map((f) => f.seq)); return K.impacts.marks.length; };
      // The station's deck and tank, then the dust of the moon at the outpost.
      const n0 = at('station-d1-deck'); fire(0, -40, 4); fire(148, 1, 4); live(0.8);
      const deck = {marks: K.impacts.marks.length - n0, guard: W.st.guard?.state, said: W.st.guard?.said?.a ?? null};
      const n1 = at('outpost-entrance'); fire(0, -25, 2); live(0.5);
      return {shots, ...deck, moon: K.impacts.marks.length - n1, mats, shown: K.impacts.S.shown};
    },
    struck: () => {
      jump('pirate-fight');
      const h0 = Math.min(...W.st.systems.hull), seen = new Set(), t1 = g.t;
      let shield = 100, shell = false;
      while (g.t - t1 < 90 && Math.min(...W.st.systems.hull) > 60) { M.advance(0.2); live(0.07); for (const x of K.alerts.list) seen.add(x.id); shield = Math.min(shield, ...W.st.systems.shield); shell ||= K.harm.shell.visible; }
      return {t: +(g.t - t1).toFixed(1), h0, hull: W.st.systems.hull, shield, shell, alarms: [...seen], hits: W.st.systems.struck.n, power: S().power, pages: pages()};
    },
    checks: () => ({sum: W.st.money_sum, reach: W.log.filter((x) => x.ok && x.reach > 0 && x.d != null && x.d > x.reach + 0.01).length, body: g.checks.world2Body, ship: g.checks.world2Ship, warps: g.warps}),
  };
}
/* eslint-enable no-undef */
const bot = async (name, ...a) => { const r = await page.evaluate(([f, x]) => window.__bot[f](...x), [name, a]); report.steps[name] = r; console.log(name, JSON.stringify(r).slice(0, 700)); return r; };
const want = (n) => !only || only.includes(n);
const P = report.pass;
let ok = true;
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?fixed=1&debug`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 120_000});
  report.renderer = await rendererOf(page);
  await page.evaluate(installBot);
  if (want('rest')) {
    const r = await bot('rest');
    P.stays_at_rest = Object.values(r.drift).every((d) => d < 0.05);
    P.same_answer_every_way = r.spread < 1.03 && Object.values(r.push).every((x) => x.rest < 0.05);
  }
  if (want('corridor')) {
    const c = await bot('corridor'); await shot('corridor-warned');
    P.corridor_warns = c.warned.ok && c.warned.alerts.some((x) => x.startsWith('КОРИДОР')) && c.warned.page === 'comms';
    const b = await bot('back', c);
    P.back_in_time_is_free = ['corridor', 'cleared'].includes(b.phase) && b.money === 0 && b.violations === 0;
    const l = await bot('leave', c); await shot('corridor-withdrawn');
    P.leaving_costs = l.ok && l.fine > 0 && l.fine === l.written && l.violations === 1 && l.sum === 0;
  }
  if (want('help')) {
    const h = await bot('help'); await shot('landed-by-the-help');
    P.help_lands = h.on && h.landed && h.violations === 0 && h.hull === 100 && h.seen.includes('landing');
    if (want('start')) {
      const s = await bot('start'); await shot('cockpit-awake');
      P.cockpit_sleeps_and_starts = s.off.live === 0 && s.held && s.ready.live === 1 && s.asleep.live === 0 && s.half.boot > 0 && s.half.boot < 1 && s.awake.live === 1 && s.awake.lit.every(Boolean);
    }
  }
  if (want('hands')) {
    const h = await bot('hands');
    P.pips_and_limit = h.pips[0] === 4 && h.gain > 1.1 && h.limit > 0 && Math.abs(h.v - h.limit) < 0.5 && h.free === 0 && h.even.join() === '2,2,2';
  }
  if (want('shots')) {
    const s = await bot('shots'); await shot('marks-of-the-carbine');
    P.shots_leave_marks = s.shots === 10 && s.marks === 8 && s.moon === 2 && s.mats['wall:metal'] === 8 && Object.keys(s.mats).length > 1 && s.guard !== 'calm' && !!s.said;
  }
  if (want('struck')) {
    const s = await bot('struck'); await shot('struck');
    P.hits_show = s.hits > 1 && s.shield < 100 && s.shell && s.alarms.includes('fire') && Math.min(...s.hull) < s.h0;
  }
  const c = await bot('checks');
  // Every jump of the body or of the ship is one of the debugger's own.
  P.rules = c.sum === 0 && c.reach === 0 && c.body <= c.warps && c.ship <= c.warps;
} catch (e) {
  ok = false;
  report.errors.push(String(e.stack ?? e));
  console.log('ERROR', e.message);
}
P.complete = ok && report.errors.length === 0;
report.wall_s = +((Date.now() - t0) / 1000).toFixed(1);
await writeFile(join(outDir, 'route-ship.json'), JSON.stringify(report, null, 1));
console.log(report.renderer, '· errors', report.errors.length, report.errors.slice(0, 3));
const pass = Object.values(P).every(Boolean);
console.log(pass ? 'PASS' : 'FAIL', JSON.stringify(P), `${report.wall_s} s`);
await browser.close();
server.close();
process.exit(pass ? 0 : 1);
