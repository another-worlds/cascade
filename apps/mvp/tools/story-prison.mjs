// The bot of the prison «Тишина» (region/prison.rs, src/region/prison.mjs):
// goes both ways out of the cell by real input: walking, looking, keys held.
//
//   escape  cell → the convict's hint for a cup of water → the grate while the
//           pump roars → the crawl, the well, the old lock → the jump, the
//           ledge, the squeeze, the fugitive's things → the haulage hall behind
//           the guard's back → the card in the office → the yard between the
//           beams → a guard's rover → the chase → the stash → a clean register
//   serve   cell → the desk → ore and the air machine → the time is out → the
//           things, the gate → the rover to «Купол»
//
// The guard, the beam and the pump are read as a player sees them: from what
// the page draws. Checks: the way ends as the story says, every act was within
// reach (BODY-2), the sum of all accounts is 0, no errors on the page.
//
//   led     from the gate after the guard to the cell; caught in the yard and
//           led back on foot
//   parts   every part of the escape from its own start of the debugger
//
// `--from=story` begins the ways `escape` and `serve` at the card «Тишина» of
// the start screen: the theft, the patrol, the ride and the intake are the
// law's half (law-way.mjs), all in one world.
//
// Usage: node apps/mvp/tools/story-prison.mjs BUILD_DIR OUT_DIR [--way=escape|serve|led|parts] [--shots=0] [--from=JUMP] [--node]
//   --node   without a browser and pictures (tools/node-page.mjs), faster than the clock
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/story-prison.json.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';
import {openNodePage} from './node-page.mjs';
import {storyToCell} from './law-way.mjs';
import {installLabour} from './labour-kit.mjs';

const args = process.argv.slice(2);
const [build, out] = args.filter((a) => !a.startsWith('--'));
if (!build || !out) { console.error('usage: node tools/story-prison.mjs BUILD_DIR OUT_DIR [--way=escape|serve]'); process.exit(2); }
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), '1'] : [a.slice(2, i), a.slice(i + 1)]; }));
const WAYS = opt.way ? [opt.way] : ['escape', 'serve'];
await mkdir(out, {recursive: true});
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};
const root = resolve(build);
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { const body = await readFile(file); res.writeHead(200, {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream'}).end(body); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = opt.node ? null : await launchBrowser();
const report = {bot: 'story-prison', ways: {}, errors: [], page: []};
const wall = Date.now();
let page, way, shots = 0;
const check = (what, ok, more) => { report.ways[way].checks[what] = !!ok; if (!ok) { report.errors.push({way, what, more: more ?? null}); console.log('FAIL', what, JSON.stringify(more ?? null).slice(0, 700)); } else console.log('ok  ', what); return !!ok; };
async function step(name, fn, arg) {
  const r = await page.evaluate(async ([src, a]) => { try { return {ok: true, v: new Function('B', 'a', `return (${src})(B, a)`)(window.__bot, a), t: __mvp.game.g.t}; } catch (e) { return {ok: false, why: e.message, at: window.__bot.where()}; } }, [fn.toString(), arg]);
  report.ways[way].steps.push({name, t: +(r.t ?? 0).toFixed(1), wall_s: Math.round((Date.now() - wall) / 1000), ...(r.ok ? {v: r.v} : {why: r.why, at: r.at})});
  console.log(`${r.ok ? '    ' : 'STOP'} ${name}`, r.ok ? JSON.stringify(r.v ?? {}).slice(0, 300) : `${r.why} ${JSON.stringify(r.at)}`);
  if (!r.ok) { await shot(`stop-${name}`); throw new Error(`${name}: ${r.why}`); }
  return r.v;
}
async function shot(name) {
  if (page.node || (opt.shots === '0' && !name.startsWith('stop'))) return;
  await page.evaluate(() => __mvp.settle(6));
  await page.screenshot({path: join(out, `${way}-${String(++shots).padStart(2, '0')}-${name}.png`)});
}

/* eslint-disable no-undef */
/** In the page: the body, the eyes, the keys. */
function install() {
  const M = window.__mvp, G = M.game, g = G.g, R = M.region;
  const stop = (m) => { throw new Error(m); };
  const S = () => R.st.prison ?? {}, F = () => g.frame, place = (id) => g.frames[id];
  /** The world goes on for `s` seconds; the places move too (doors), though nothing is drawn. */
  const go = (s) => { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); } };
  const B = window.__bot = {
    M, G, g, R, S, stop, go,
    where: () => ({frame: g.frame.id, pos: g.body.pos.map((v) => +v.toFixed(2)), section: S().section, phase: S().phase, visor: M.visorLines?.()}),
    key: (code, hold = 0.1) => { M.input({[code]: true}); go(hold); M.input({[code]: false}); go(0.08); },
    /** The eyes on a point of a place. */
    look: (p, frame = g.frame.id) => { const s = place(frame).toSys(p); B.eyes(s); return s; },
    eyes: (s) => { M.lookAt(s); go(0.05); M.lookAt(s); go(0.05); },
    walk: (pts, o = {}) => {
      M.autopilot.walk(pts, {tol: 0.16, ...o});
      const t0 = g.t;
      while (!M.autopilot.done && g.t - t0 < (o.max ?? 120)) { go(0.05); if (o.stop?.()) { M.autopilot.stop(); return +(g.t - t0).toFixed(1); } }
      const why = M.autopilot.status()?.failed;
      if (why || !M.autopilot.done) stop(`walk to ${JSON.stringify(pts.at(-1))}: ${why ?? 'too long'}`);
      return +(g.t - t0).toFixed(1);
    },
    until: (f, max = 60, what = 'wait') => { const t0 = g.t; while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s`); go(0.05); } return +(g.t - t0).toFixed(2); },
    /** Hold a key until a condition holds. */
    holdE: (f, max = 30, what = 'hold') => { M.input({KeyE: true}); const t0 = g.t; try { while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s, the visor says ${JSON.stringify(R.prompt?.())}`); go(0.05); } } finally { M.input({KeyE: false}); } go(0.1); return +(g.t - t0).toFixed(2); },
    /** Take the thing of a kind that lies nearest: the eyes on it, E. */
    take: (kind) => {
      const e = G.eyeWorld(), d = (a) => Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]);
      const t = (R.st.person.world ?? []).filter((x) => x.kind === kind).sort((a, b) => d(a.pos) - d(b.pos))[0];
      if (!t) stop(`no ${kind} lies here`);
      B.eyes(t.pos);
      B.key('KeyE', 0.1); go(1.0);
      let by = 'hand';
      // Where the hands do not take things yet (region/hands.mjs), the core does it at the same reach.
      if (!B.has(kind)) { by = 'core'; const r = R.act('thing_take', {thing: t.id}, t.pos, 2.5, {quiet: true}); if (!r.ok) stop(`${kind}: ${r.reason}`); go(0.3); }
      if (!B.has(kind)) stop(`${kind} not taken at ${d(t.pos).toFixed(2)} m, the visor says ${JSON.stringify(R.prompt?.())}`);
      return {name: t.name, d: +d(t.pos).toFixed(2), by};
    },
    all: () => { const p = R.st.person; return [p.hand, p.hands, p.sling, p.hip, ...(p.belt ?? []), ...(p.back?.items ?? []), ...(p.pack?.items ?? (Array.isArray(p.pack) ? p.pack : []))].filter((x) => x?.kind); },
    has: (kind) => B.all().some((x) => x.kind === kind),
    /** Press a button of a terminal by its words: the eyes on it, E. */
    button: (id, text) => {
      const list = R.screens.buttons(id), i = list?.findIndex((x) => x.includes(text)) ?? -1;
      if (i < 0) stop(`no button «${text}» on ${id}: ${list?.join(' | ')}`);
      const t = R.screens.byId[id], hot = t.panel.hots[i], p = R.screens.pointOf(id, hot.id) ?? R.screens.pointOf(id, list[i]);
      if (!p) stop(`no point of «${text}»`);
      B.eyes(p);
      B.key('KeyE');
      return list[i];
    },
    /** Go after the guard who leads, in his own steps. */
    follow: (f, max = 260, what = 'the guard') => {
      const t0 = g.t, trail = [], q = () => S().guards.find((x) => x.id === S().guide), gaps = [];
      let i = 0, on = false;
      while (!f()) {
        if (g.t - t0 > max) stop(`${what}: not in ${max} s`);
        const a = q(), b = g.body.pos;
        if (a) {
          const l = trail.at(-1), gap = Math.hypot(a.pos[0] - b[0], a.pos[2] - b[2]);
          gaps.push(gap);
          // Beside him: from here on it is his new steps that count.
          if (gap < 3.4) { trail.length = i = 0; if (on) { M.autopilot.stop(); on = false; } }
          if (!l || Math.hypot(a.pos[0] - l[0], a.pos[2] - l[1]) > 0.6) trail.push([a.pos[0], a.pos[2]]);
          if (gap > 3.6 && i < trail.length && (!on || M.autopilot.done)) { M.autopilot.walk([trail[i++]], {tol: 0.35}); on = true; }
        }
        go(0.1);
      }
      M.autopilot.stop();
      return {t: +(g.t - t0).toFixed(1), farthest: +Math.max(0, ...gaps.slice(20)).toFixed(1)};
    },
    /** Out of the cell when the body is in it, else on along the corridor. */
    corridor: () => { const [x, , z] = g.body.pos; if (z < -39.6) B.walk([[-33.3, -41.4], [-33.3, -38.1]]); else if (Math.abs(z + 38.1) > 0.4) B.walk([[x, -38.1]]); },
    reach: () => R.log.filter((l) => l.ok && l.d != null && l.d > l.reach + 0.12),
    act: (kind) => R.log.filter((l) => l.kind === kind && l.ok).length,
    facts: () => R.facts?.map?.((f) => f.kind) ?? [],
  };
}
/* eslint-enable no-undef */

async function open(jump) {
  // Without a browser one page serves every start: the debugger begins a new world.
  if (opt.node) { if (!page || !jump) { await page?.close(); page = await openNodePage(build); report.page = page.errors; await page.evaluate(install); } return jump && start(jump); }
  await page?.close();
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
  page.on('console', (m) => { if (m.type() === 'error' && !/Program Info Log/.test(m.text())) report.page.push(m.text()); });
  page.on('pageerror', (e) => report.page.push(e.stack ?? e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 120_000});
  await page.evaluate(install);
  if (jump) await start(jump);
}
/** To the cell: from the debugger's start or, with --from=story, all the way from the start screen. */
async function toTheCell() {
  if (opt.from !== 'story') return open('prison-cell');
  await open(null);
  const t0 = await page.evaluate(() => __mvp.game.g.t), steps = report.ways[way].steps;
  await storyToCell({ev: (f, a) => page.evaluate(f, a), check, shot, log: (name, v) => { steps.push({name, v}); console.log('    ', name, JSON.stringify(v ?? {}).slice(0, 300)); }});
  report.ways[way].story_s = +((await page.evaluate(() => __mvp.game.g.t)) - t0).toFixed(1);
}
async function start(jump) {
  await step(`start ${jump}`, (B, j) => { const r = B.M.debug.jump(j); B.go(0.6); B.R.refresh(); B.g.toast = null; return {ok: r?.ok ?? true, ...B.where()}; }, jump);
}
const L = -8, O = -13;

const ORDER = ['cell', 'grate', 'tunnel', 'office', 'yard', 'stash'];
/** The escape from one of its starts to the end; `one`: only to the next start. */
async function escape(from = opt.from ?? 'cell', one = false) {
  const k = Math.max(0, ORDER.indexOf(from)), on = (i) => (one ? i === k : i >= k);
  if (k || one) await open(`prison-${from}`); else await toTheCell();
  const t0 = await page.evaluate(() => __mvp.game.g.t);
  if (on(0)) {
    await shot('cell');
    await step('to the desk', (B) => { B.corridor(); B.walk([[-24, -38.1], [-24, -35], [-15.4, -33]]); B.look([-12.3, -6.55, -33]); return {left_s: B.S().left_s, day: B.S().day}; });
    await shot('desk');
    await step('a cup of water', (B) => {
      B.walk([[-24, -34], [-27.6, -33], [-28.8, -31.6]]);
      const own = B.all().find((x) => x.kind === 'cup'), c = own ? {own: own.name} : B.take('cup');
      B.walk([[-28.4, -33.6], [-34.6, -34]]);
      B.look([-36, -6.75, -34]); B.go(0.3);
      const cup = () => B.all().find((x) => x.kind === 'cup'), ml = () => cup()?.ml ?? 0;
      let by = 'hand';
      B.M.input({KeyE: true}); B.go(3); B.M.input({KeyE: false}); B.go(0.2);
      // Where the hands do not answer to the tap yet, the core pours by itself.
      if (ml() < 200) {
        by = 'core';
        const at = B.g.frames.prison.toSys([-36, -6.9, -34]);
        if (B.R.st.person.hand?.id !== cup().id) B.R.act('thing_draw', {thing: cup().id}, null, 2.6, {quiet: true});
        for (let i = 0; i < 80 && ml() < 200; i++) { const r = B.R.act('thing_fill', {place: 'prison', spot: 'prison_tap', thing: cup().id}, at, 2.6, {quiet: true}); if (!r.ok) B.stop(`the tap: ${r.reason}`); B.go(0.1); }
      }
      if (ml() < 200) B.stop(`the cup holds ${ml()} ml`);
      return {cup: c, by, ml: ml()};
    });
    await step('the hint', (B) => {
      B.walk([[-28.4, -34], [-24, -35], [-24, -38.1], [-33.3, -38.1], [-39, -38.1], [-38.6, -41]]);
      B.look([-37.4, -6.7, -42.6]);
      B.key('KeyE'); B.go(0.5);
      if (!B.S().hinted) B.stop(`no hint: ${JSON.stringify(B.R.prompt?.())}, the hand ${JSON.stringify(B.R.st.person.hand)}`);
      return {hinted: B.S().hinted, visor: B.M.visorLines()};
    });
    await shot('hint');
    await step('to the grate', (B) => { B.walk([[-40.6, -39.6], [-44.5, -39.1]]); B.look([-46, -7.3, -39.2]); return {pump: B.S().pump}; });
  }
  if (on(1)) {
    await step('the pump roars', (B) => { B.look([-46, -7.3, -39.2]); return {waited: B.until(() => B.S().pump.loud, 40, 'the pump')}; });
    await shot('grate');
    await step('three screws and the grate', (B) => ({held_s: B.holdE(() => B.S().grate.open, 80, 'the grate'), alarm: B.S().alarm}));
    await step('the crawl', (B) => {
      B.key('KeyC');
      B.walk([[-46.6, -39.1], [-53, -39.1]], {tol: 0.12});
      return {crouch: B.g.crouch, ...B.where()};
    });
    await shot('crawl');
    await step('the well', (B) => { B.walk([[-60.4, -39.1], [-62.5, -39.1]]); B.until(() => B.g.body.grounded && B.g.body.pos[1] < -12.5, 12, 'the bottom'); if (B.g.crouch) B.key('KeyC'); B.go(0.4); return B.where(); });
    await shot('well');
    await step('the old lock', (B) => {
      B.walk([[-62.5, -38.2], [-62.5, -35.6]]);
      B.look([-61, -11.75, -35.6]);
      return {held_s: B.holdE(() => B.S().lever.open, 12, 'the lever'), air_s: B.S().air_s};
    });
    await step('to the gap', (B) => { B.go(1.2); B.walk([[-62.5, -33.4], [-63, -30], [-63, -22]]); B.look([-63, -11.8, -8]); return {air_s: B.R.st.person.air_s, ...B.where()}; });
  }
  if (on(2)) {
    await shot('tunnel');
    await step('the jump', (B) => {
      B.look([-63, -12.2, 0]);
      B.M.input({KeyW: true, ShiftLeft: true});
      B.until(() => B.g.body.pos[2] > -14.5, 6, 'the run');
      B.M.input({Space: true}); B.go(0.1); B.M.input({Space: false});
      B.until(() => B.g.body.grounded || B.g.body.pos[1] < -14, 6, 'the landing');
      B.M.input({KeyW: false, ShiftLeft: false}); B.go(0.3);
      if (B.g.body.pos[1] < -13.6) B.stop('fell into the gap');
      return B.where();
    });
    await step('the ledge', (B) => { B.walk([[-61.42, 0.6], [-61.42, 6], [-61.42, 11.8]], {tol: 0.1}); if (B.g.body.pos[1] < -13.6) B.stop('fell from the ledge'); return B.where(); });
    await shot('ledge');
    await step('the squeeze', (B) => { B.walk([[-63.05, 12.8], [-63.05, 17.4]], {tol: 0.1}); return B.where(); });
    await step('the fugitive', (B) => {
      B.walk([[-64, 20.5], [-76.2, 20.7]]);
      B.look([-78.62, -12.58, 19.74]); B.key('KeyE'); B.go(0.5);
      return {note: B.S().note, visor: B.M.visorLines()};
    });
    await shot('fugitive');
    await step('his things', (B) => { B.walk([[-78.9, 21.3]], {tol: 0.2}); const a = B.take('chip'); return {a, note: B.S().note}; });
    await step('to the hall', (B) => { B.walk([[-66, 20.5], [-63, 23], [-63, 29.5], [-40, 29.5], [-9.4, 29.5]], {run: true}); return {air_s: B.R.st.person.air_s, ...B.where()}; });
    await shot('door');
    await step('behind his back', (B) => {
      const q = () => B.S().guards.find((x) => x.id === 'guard_haulage');
      // He walks away: in, and behind the first cart.
      B.until(() => { const a = q(); return a.duty === 'post' && a.pos[0] > 4 && a.v > 0 && Math.sin(a.yaw) < -0.5; }, 60, 'his back');
      B.walk([[-5, 29.5], [-4.4, 24.6], [-1, 24.3]], {tol: 0.2});
      B.key('KeyC');
      // He comes back and passes.
      B.until(() => { const a = q(); return a.duty === 'post' && a.pos[0] < 1.5 && Math.sin(a.yaw) > 0.5; }, 60, 'he passes');
      B.key('KeyC');
      B.walk([[8, 24], [15.4, 24.2], [20, 27.6], [24, 28.6]], {tol: 0.3});
      return {alarm: B.S().alarm, guard: q().duty, meter: q().meter, ...B.where()};
    });
    await step('up the steps', (B) => { B.walk([[26, 27.4], [26, 4.4], [25.4, 1]], {tol: 0.2}); return B.where(); });
  }
  if (on(3)) {
    await shot('office');
    await step('the card', (B) => { B.walk([[24.6, 0.2]], {tol: 0.15}); return B.take('keycard'); });
    await step('to the yard', (B) => { B.walk([[26, -2.6], [26, -5], [26, -13.2], [25.2, -13.4]], {tol: 0.15}); B.until(() => B.R.view.built.prison.doors.hut_door.k > 0.8, 8, 'the door'); return {card: B.S().card, ...B.where()}; });
  }
  if (on(4)) {
    await step('the yard', (B) => {
      const run = (pts) => B.walk(pts, {tol: 0.4, run: true}), beam = () => B.R.prison.W.beamAt();
      const near = (p, r) => { const b = beam(); return Math.hypot(b[0] - p[0], b[1] - p[1]) < r; };
      const seen = () => { top = Math.max(top, B.S().light ?? 0); };
      let top = 0;
      // From the door after the beam, into the middle that it never touches; on to the bay when it has gone by.
      B.until(() => { seen(); return near([12, -2], 4); }, 20, 'the beam goes by');
      run([[22.4, -13.4], [10, -6], [-4, 18]]); seen();
      B.until(() => { seen(); return near([-18, 26], 4); }, 20, 'the beam goes by the bay');
      run([[-13.6, 24]]); seen();
      return {alarm: B.S().alarm, light: +top.toFixed(2), ...B.where()};
    });
  }
  if (on(4)) {
    await shot('rover');
    await step('into the rover', (B) => {
      const V = B.R.vehicles, c = V.byId('v_rover3'), door = V.toSys(c, V.handle(c, 0)), at = V.toSys(c, c.def.seats[0].exit), p = B.g.frame.toLocal(at);
      B.walk([[p[0], p[2]]], {tol: 0.3});
      B.eyes(door);
      B.until(() => !(c.flags & V.FLAG.locked), 6, 'the lock of the rover');
      const visor = B.R.prompt();
      B.key('KeyE'); B.go(2.5);
      if (!V.riding) B.stop(`not in the seat: ${JSON.stringify(visor)}`);
      return {riding: V.riding.id, visor};
    });
    await step('through the gate and away', (B) => {
      // From the bay round the gatehouse and through the gate, as anyone would turn the wheel.
      const via = [[-10.5, 32.5], [-4.5, 37.5], [-1, 46], [0, 60]].map(([x, z]) => B.R.geo.xz(B.g.frames.prison.toSys([x, 0, z])));
      B.R.vehicles.autoTo({place: 'stash', spot: 'park_1'}, {speed: 21, safe: false, via});
      B.until(() => B.S().phase === 'escaped', 60, 'outside');
      return {phase: B.S().phase, alarm: B.S().alarm};
    });
    await shot('outside');
    await step('the chase', (B) => { const far = B.g.frames.prison, t = B.until(() => !B.S().chase, 300, 'the chase'); return {t, from_prison: Math.round(Math.hypot(...far.toLocal(B.G.eyeWorld()))), left: Math.round(B.R.vehicles.auto?.left ?? 0), rep: B.R.st.law?.rep}; });
    await shot('away');
    await step('to the stash', (B) => { const t = B.until(() => B.R.vehicles.auto?.done, 400, 'the way'); B.R.vehicles.leave(); B.go(2.5); return {t, ...B.where()}; });
    await step('in', (B) => { B.walk([{frame: 'stash', p: [-2, 0, 0]}, {frame: 'stash', p: [-2, 0, -6.6]}, {frame: 'stash', p: [-2, 0, -10.4]}, {frame: 'stash', p: [-5, 0, -14]}, {frame: 'stash', p: [-6.2, 0, -18.1]}], {tol: 0.25}); return B.where(); });
  }
  if (!on(5)) return;
  await shot('stash');
  // One who passed by the old fugitive has the key already; another takes it from the box here.
  await step('the key', (B) => {
    if (B.R.prison.P.chip()) return {had: true};
    B.walk([{frame: 'stash', p: [-3.4, 0, -17.9]}], {tol: 0.25});
    const a = B.take('chip');
    B.walk([{frame: 'stash', p: [-6.2, 0, -18.1]}], {tol: 0.25});
    return {a};
  });
  await step('the register', (B) => {
    const n = [];
    for (let i = 0; i < 6 && B.S().records.length; i++) {
      B.button('stash_registry', 'стереть');
      B.go(0.3);
      const t0 = B.g.t;
      while (B.S().hack) {
        if (B.g.t - t0 > 60) B.stop('the signal does not hold');
        const h = B.S().hack, s = B.R.screens.byId.stash_registry, p = B.R.prison.P.bandPoint(s, h.band[0]);
        B.M.lookAt(p); B.M.input({KeyE: true}); B.go(0.05);
      }
      B.M.input({KeyE: false}); B.go(0.4);
      n.push(+(B.g.t - t0).toFixed(1));
    }
    return {seconds: n, left: B.S().records.length, erased: B.S().erased};
  });
  await shot('clean');
  const end = await page.evaluate(() => ({t: __mvp.game.g.t, p: __mvp.region.st.prison, story: __mvp.region.st.stories?.active ?? null}));
  report.ways[way].game_s = +(end.t - t0).toFixed(1);
  check('out of the walls and the register is clean', end.p.phase === 'none' && end.p.erased > 0 && !end.p.records.length, {phase: end.p.phase, erased: end.p.erased, records: end.p.records, story: end.story});
}

/** From the gate to the cell after the guard, and once more after being caught. */
async function led() {
  await open('prison-intake');
  await step('after the guard to the cell', (B) => ({...B.follow(() => B.S().phase === 'held'), ...B.where(), robe: B.S().robe, things: Object.keys(B.R.st.person.lockers ?? {}).map((k) => [k, B.R.st.person.lockers[k].length])}));
  await shot('corridor');
  await open('prison-yard');
  await step('into the light', (B) => { const left = B.S().left_s; B.walk([[22.4, -13.4], [13, -4]], {tol: 0.4, stop: () => B.S().alarm}); B.until(() => B.S().alarm, 40, 'the alarm'); return {left, alarm: B.S().alarm, ...B.where()}; });
  await shot('light');
  await step('caught', (B) => { const t = B.until(() => B.S().phase === 'escort', 60, 'a hand on the shoulder'); return {t, caught: B.S().caught, left_s: B.S().left_s, card: B.S().card, by: B.S().guide}; });
  await shot('caught');
  await step('back to the cell on foot', (B) => ({...B.follow(() => B.S().phase === 'held'), ...B.where(), grate: B.S().grate}));
}

async function serve() {
  await toTheCell();
  const t0 = await page.evaluate(() => __mvp.game.g.t);
  await step('the air machine', (B) => {
    B.corridor();
    B.walk([[-24, -38.1], [-24, -35], [-27.6, -33], [-27.2, -25], [-27, -20], [-27, 12.9], [-24.4, 12.9]]);
    B.look([-23.1, -6.8, 12.9]);
    const s0 = B.S().left_s;
    return {held_s: B.holdE(() => B.S().mend.runs, 30, 'the machine'), before: s0, after: B.S().left_s};
  });
  await shot('machine');
  await page.evaluate(installLabour);
  await step('a drill from the shelf', (B) => { B.walk([[-27, 12], [-27, -19], [-23.6, -20.6]], {tol: 0.2}); const d = B.take('drill'); B.go(0.6); return {d, visor: B.M.visorLines()}; });
  await step('two chunks of ore', (B) => {
    B.walk([[-26, -16], [-30.2, -12]], {tol: 0.2});
    const out = [];
    for (let i = 0; i < 2; i++) { out.push(B.labour.mine('prison', 'face_1')); B.labour.gather(); }
    return out;
  });
  await shot('face');
  await step('into the hopper', (B) => {
    B.walk([[-28, -17], [-27.6, -20.9]], {tol: 0.2});
    const before = B.S().left_s, sold = B.labour.sell('prison');
    return {before, after: B.S().left_s, merits: B.S().merits, receipt: sold.receipt};
  });
  await shot('hopper');
  await step('the time runs out', (B) => { const t = B.until(() => B.S().phase !== 'held', 700, 'the sentence'); return {t, phase: B.S().phase}; });
  await step('to the things', (B) => { B.walk([[-27, -20.9], [-27.2, -25], [-27.6, -33], [-24, -35], [-24, -38.1], [-4.4, -38.1], [-1.2, -38], [-1.2, -36]]); B.look([-2.4, -6.8, -36]); B.key('KeyE'); B.go(0.4); return {back: B.S().things_back, ...B.where()}; });
  await shot('things');
  await step('up and out', (B) => { B.walk([[-1, -41.4], [2.6, -41.4], [10.4, -39.8], [13.4, -39.8], [30.8, -39.8], [31.4, -37], [20.6, -33.6], [16, -22.6], [16, -18.8], [16, -15], [14.6, -8], [5.6, 11], [4.6, 26], [2.3, 47], [2.3, 56]], {tol: 0.3, max: 240}); return {phase: B.S().phase, ...B.where()}; });
  await shot('gate');
  await step('the rover home', (B) => {
    const V = B.R.vehicles, law = () => B.R.st.law, at = B.g.frames.prison.toSys(B.R.spot('prison', 'free_rover').spot.pos), c = V.near(at, 7)[0];
    if (!c) B.stop('no rover waits at the gate');
    const p = B.g.frame.toLocal(V.toSys(c, c.def.seats[0].exit)), crimes = law().crimes?.length ?? 0;
    B.walk([[p[0], p[2]]], {tol: 0.3});
    B.eyes(V.toSys(c, V.handle(c, 0)));
    const visor = B.R.prompt();
    B.key('KeyE'); B.go(2.5);
    if (!V.riding) B.stop(`not in the seat: ${JSON.stringify(visor)}`);
    V.autoTo({node: 'settlement'}, {speed: 21, safe: false});
    B.go(25);
    if ((law().crimes?.length ?? 0) > crimes || c.pos.every((v, k) => Math.abs(v - at[k]) < 60)) B.stop(`the way home: ${JSON.stringify([law().status, law().crimes, V.auto?.left])}`);
    return {riding: V.riding.id, visor, left: Math.round(V.auto?.left ?? 0), status: law().status};
  });
  const end = await page.evaluate(() => ({t: __mvp.game.g.t, p: __mvp.region.st.prison}));
  report.ways[way].game_s = +(end.t - t0).toFixed(1);
  check('served, the gate opened, the things are back', end.p.phase === 'none' && end.p.things_back !== false, end.p);
}

for (way of WAYS) {
  console.log(`--- ${way}`);
  shots = 0;
  report.ways[way] = {steps: [], checks: {}};
  try {
    if (way === 'parts') {
      // Every part of the escape from its own start: all that is broken in one run.
      const bad = [];
      for (const from of opt.from ? opt.from.split(',') : ORDER) try { console.log(`  · ${from}`); await escape(from, true); } catch (e) { bad.push(`${from}: ${String(e.message ?? e).split('\n')[0]}`); }
      if (bad.length) throw new Error(bad.join('\n'));
    } else await (way === 'serve' ? serve() : way === 'led' ? led() : escape());
    const far = await page.evaluate(() => window.__bot.reach());
    check('every accepted act was within reach (BODY-2)', !far.length, far);
    const sum = await page.evaluate(() => JSON.parse(__mvp.core.state()).money_sum);
    check('the sum of all accounts is 0', sum === 0, sum);
  } catch (e) { check('the bot came to its end', false, String(e.message ?? e).split('\n').slice(0, 8)); }
}
way = WAYS[0];
check('no errors on the page', !report.page.length, report.page.slice(0, 6));
report.pass = !report.errors.length;
await writeFile(join(out, 'story-prison.json'), JSON.stringify(report, null, 1));
await browser?.close();
server.close();
console.log(report.pass ? 'PASS' : 'FAILED', `${((Date.now() - wall) / 1000).toFixed(0)} s`, JSON.stringify(Object.fromEntries(Object.entries(report.ways).map(([k, v]) => [k, v.game_s]))));
process.exit(report.pass ? 0 : 1);
