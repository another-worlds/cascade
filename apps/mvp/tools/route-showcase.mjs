// The showcase's route in one take (stage 6): the apartment, the city, the
// take-off, the quantum jump, the berth Д1 and the gallery over the planet,
// about five minutes, with real input through window.__mvp and no warps.
//
// Two ways to run it:
//   (default)  the world runs in fixed steps as fast as it can; pictures of
//              the named moments, and with --strip=N one every N seconds;
//              --fps=N runs it at a slow machine's frame length;
//   --live     the page's own loop in real time on this machine's video
//              card: how long the route takes on the clock, every frame's
//              length and where the long ones are; with --video also the
//              film with its sound (OUT_DIR/route.webm).
//
// Checks: each part's time and the whole (4:30–5:30), BODY-1 (the camera is
// the eyes), WORLD-2 (no unexplained step of the body or the ship), no
// warps, no page errors; live: the median frame and the share of long ones.
//
// Usage: node apps/mvp/tools/route-showcase.mjs BUILD_DIR OUT_DIR [--shots=0] [--strip=N] [--fps=N] [--live] [--video]
// Writes OUT_DIR/*.jpg and OUT_DIR/route-showcase.json; exits 1 on a failure.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createWriteStream} from 'node:fs';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser, rendererOf} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
if (!build || !outDir) { console.error('usage: node tools/route-showcase.mjs BUILD_DIR OUT_DIR [--shots=0] [--strip=N] [--fps=N] [--live] [--video]'); process.exit(2); }
const VIDEO = args.includes('--video');
const LIVE = VIDEO || args.includes('--live');
const SHOTS = !LIVE && !args.includes('--shots=0');
const STRIP = LIVE ? 0 : Number(args.find((a) => a.startsWith('--strip='))?.slice(8) ?? 0);
const FPS = Number(args.find((a) => a.startsWith('--fps='))?.slice(6) ?? 60);
await mkdir(outDir, {recursive: true});
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm'};
let film = null;
const server = createServer(async (req, res) => {
  // The film's pieces come here as they are, so the page spends no time on them.
  if (req.method === 'POST' && req.url === '/__film' && film) { for await (const b of req) film.write(b); return res.writeHead(204).end(); }
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file)); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser(LIVE ? ['--autoplay-policy=no-user-gesture-required'] : []);
const report = {started: new Date().toISOString(), live: LIVE, fps: LIVE ? null : FPS, parts: [], steps: [], shots: [], checks: {}, pass: {}, errors: []};
let page;
const ev = (fn, arg) => page.evaluate(fn, arg);

/* eslint-disable no-undef */
/** In the page: wait for a condition in either way of running, turn the eyes smoothly, measure frames. */
function helpers({live, fps}) {
  const M = window.__mvp, g = M.game.g, ap = M.autopilot;
  const T = {turn: null, waits: [], frames: [], made: [0, 0, 0], part: 'home', from: performance.now()};
  const tick0 = ap.tick;
  // The bot's hook into each frame: the page calls autopilot.tick first.
  let last = 0;
  ap.tick = (dt) => {
    if (live) {
      const now = performance.now();
      // A long frame, and what the card had to make new in it: programs, textures, geometries.
      const i = M.view.renderer.info, made = [i.programs.length, i.memory.textures, i.memory.geometries];
      if (last) T.frames.push([+(now - last).toFixed(1), T.part, +g.t.toFixed(1), made.map((v, k) => v - T.made[k]), T.js]);
      T.made = made;
      last = now;
    }
    if (T.turn) {
      const r = T.turn;
      r.t = Math.min(r.dur, r.t + dt);
      const k = r.t / r.dur, s = k * k * (3 - 2 * k), o = g.seated ? g.head : g.body;
      o.yaw = r.y0 + (r.y1 - r.y0) * s; o.pitch = r.p0 + (r.p1 - r.p0) * s;
      if (r.t >= r.dur) T.turn = null;
    }
    if (live) for (const w of T.waits.slice()) {
      const ok = w.f(M.game.ship, g, M);
      if (ok || g.t - w.t0 >= w.max) { T.waits.splice(T.waits.indexOf(w), 1); w.done({ok: !!ok, t: +(g.t - w.t0).toFixed(2)}); }
    }
    return tick0(dt);
  };
  // How long the page's own code took in the frame: the rest of a long one is the browser, the card or the machine.
  const render0 = M.view.render;
  if (live) M.view.render = (...a) => { const r = render0.apply(M.view, a); T.js = +(performance.now() - last).toFixed(1); return r; };
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  window.__show = {
    T,
    /** Until the expression holds, `max` seconds of the world, or (fixed steps) until the next picture of the strip. */
    until: (expr, max, stopAt) => {
      const f = new Function('s', 'g', 'api', `return (${expr});`);
      const t0 = g.t;
      if (live) return new Promise((done) => T.waits.push({f, t0, max, done}));
      while (g.t - t0 < max && !(stopAt && g.t >= stopAt)) { M.advance(1 / fps, {dt: 1 / fps}); if (f(M.game.ship, g, M)) return {ok: true, t: +(g.t - t0).toFixed(2)}; }
      return {ok: false, t: +(g.t - t0).toFixed(2), strip: !!stopAt && g.t >= stopAt};
    },
    /** Turn the eyes to a point of a place (or by degrees from the nose in the seat) in `dur` seconds. */
    turn: ({place, p, yaw, pitch, dur = 0.8}) => {
      const o = g.seated ? g.head : g.body;
      let y = yaw != null ? yaw * Math.PI / 180 : 0, q = pitch != null ? pitch * Math.PI / 180 : 0;
      if (p) {
        const e = M.game.eyeWorld(), w = g.frames[place].toSys(p), d = g.frame.dirToLocal(w.map((v, i) => v - e[i])), L = Math.hypot(...d);
        y = Math.atan2(-d[0], -d[2]); q = Math.asin(d[1] / L);
      }
      T.turn = {t: 0, dur, y0: o.yaw, p0: o.pitch, y1: o.yaw + angle(y - o.yaw), p1: q};
    },
    press: (k) => { M.input({[k]: true}); M.input({[k]: false}); },
  };
}

// ---------------------------------------------------------------- helpers of the script

let nextStrip = 0;
async function strip() {
  const t = await ev(() => __mvp.game.g.t);
  nextStrip = t + STRIP;
  await ev(() => __mvp.settle(4));
  await page.screenshot({path: join(outDir, `strip-${String(Math.round(t)).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 80});
}
async function until(name, expr, max = 60) {
  let left = max, spent = 0;
  for (;;) {
    const r = await ev(([e, m, s]) => window.__show.until(e, m, s), [expr, left, STRIP ? nextStrip : 0]);
    left -= r.t; spent += r.t;
    if (r.strip) { await strip(); if (left > 0) continue; }
    report.steps.push({name, t: +spent.toFixed(2), ok: r.ok});
    return {ok: r.ok, t: +spent.toFixed(2)};
  }
}
async function must(name, expr, max) {
  const r = await until(name, expr, max);
  if (!r.ok) throw new Error(`${name}: not in ${max} s (${expr}); ${JSON.stringify(await ev(() => __mvp.brief()))}`);
  return r;
}
const wait = (s, name = 'look') => until(name, 'false', s);
async function task(name, fn, arg, max = 200) {
  await ev(fn, arg);
  const r = await must(name, 'api.autopilot.done', max);
  const st = await ev(() => __mvp.autopilot.status());
  if (st?.failed) throw new Error(`${name}: ${st.failed}`);
  return r;
}
const walk = (name, pts, o = {}) => task(name, ([p, q]) => __mvp.autopilot.walk(p, q), [pts, o]);
const turn = async (o) => { await ev((x) => window.__show.turn(x), o); await wait((o.dur ?? 0.8) + 0.05, 'turn'); };
const press = (k) => ev((x) => window.__show.press(x), k);
async function shot(name) {
  if (!SHOTS) return;
  const stats = await ev(() => __mvp.settle(10));
  const file = `rt-${String(report.shots.length + 1).padStart(2, '0')}-${name}.jpg`;
  await page.screenshot({path: join(outDir, file), type: 'jpeg', quality: 84});
  report.shots.push({file, calls: stats.calls, t: await ev(() => +__mvp.game.g.t.toFixed(1))});
}
async function part(id, title, fn) {
  const t0 = await ev((p) => { window.__show.T.part = p; return __mvp.game.g.t; }, id);
  const w0 = Date.now();
  await fn();
  const t1 = await ev(() => __mvp.game.g.t);
  const row = {id, title, from: +t0.toFixed(1), seconds: +(t1 - t0).toFixed(1), clock: +((Date.now() - w0) / 1000).toFixed(1)};
  report.parts.push(row);
  console.log(`${id.padEnd(9)} ${String(row.seconds).padStart(5)} s  ${title}${LIVE ? `  (clock ${row.clock} s)` : ''}`);
}
const ship = (...pts) => pts.map(([x, z]) => ({frame: 'ship', p: [x, 0, z]}));
const at = (frame, ...pts) => pts.map(([x, z]) => ({frame, p: [x, 0, z]}));
const SHIP_IN = ship([0, -7.2], [0, -6.6], [0.6, -5.2], [0.45, -3.6], [-0.95, -3.45], [-0.95, -0.45], [0.4, -0.45], [0.68, -4.3], [0.68, -4.62]);
const SHIP_OUT = ship([0.68, -4.3], [0.4, -0.45], [-0.95, -0.45], [-0.95, -3.45], [0.45, -3.6], [0.3, -5.6], [0, -6.6], [0, -8.0], [0, -9.6]);

// ---------------------------------------------------------------- the route

async function route() {
  const C = await ev(() => { const c = __mvp.places.city, h = (c.decor ?? []).find((d) => d.kind === 'gate'); return {home: c.home, walk: c.walk.points, tower: [h.x, h.z]}; });
  const H = C.home, tower = (y) => ({place: 'city', p: [C.tower[0], y, C.tower[1]]});
  if (STRIP) await strip();

  await part('home', 'квартира: пробуждение, окно, кофе', async () => {
    await must('wake', '!g.anim && api.home.st.woke', 12);
    await walk('to-window', [[64.2, -75.2]], {tol: 0.2});
    await turn({...tower(200), dur: 0.9});
    await wait(1.6);
    await shot('window');
    await walk('to-kitchen', [[56.6, -77.0]], {tol: 0.2});
    await turn({place: 'city', p: [H.coffee[0], H.coffee[1] + 0.25, H.coffee[2]], dur: 0.4});
    await press('KeyE');
    await must('coffee', "api.home.st.coffee === 'ready'", 6);
    await turn({place: 'city', p: [H.cup[0], H.cup[1] + 0.05, H.cup[2]], dur: 0.4});
    await shot('coffee');
    await press('KeyE');
    await walk('to-door', [[57.4, -73.2], [57.8, -70.4]], {tol: 0.2});
    await turn({place: 'city', p: H.door.panel, dur: 0.4});
    await press('KeyE');
    await must('door', 'api.home.st.door > 0.9', 3);
  });

  await part('lift', 'коридор и стеклянный лифт, 120 м вниз', async () => {
    await walk('to-lift', [[57.8, -67.7], [65.2, -67.7], [67.8, -67.7]], {tol: 0.2});
    await press('KeyE');
    await turn({...tower(260), dur: 1.0});
    await must('riding', 'api.home.st.lift.y < 95', 20);
    await shot('lift');
    await must('down', 'api.home.st.lift.at === 0 && api.home.st.lift.phase === "idle"', 40);
  });

  await part('port', 'вестибюль, двор, колодец, терминал', async () => {
    await walk('lobby', H.walk_down.slice(1), {tol: 0.3, run: true});
    await shot('court');
    const at = (x) => C.walk.findIndex((p) => p[0] < x);
    await walk('to-shaft', C.walk.slice(1, at(3) + 1), {tol: 0.4, run: true});
    await shot('shaft');
    await walk('to-hall', C.walk.slice(at(3) + 1, at(-33) + 1), {tol: 0.4, run: true});
    await shot('hall');
    await walk('to-berth', C.walk.slice(at(-33) + 1), {tol: 0.4, run: true});
    await shot('berth');
    await walk('to-stair', at('city', [-129, -13], [-136, -12.5], [-136, -9.6]), {tol: 0.25, run: true});
  });

  await part('board', 'трап, кресло пилота', async () => {
    await walk('aboard', SHIP_IN, {tol: 0.12});
    await turn({place: 'city', p: await ev(() => { const g = __mvp.game.g; return g.frames.city.toLocal(g.shipFrame.toSys([0, 0.55, -5.12])); }), dur: 0.4});
    await press('KeyE');
    await must('seated', 'g.seated && s.mode === 0', 5);
    await must('stair-up', 'api.view.ship.state.stair < 0.01', 6);
    await shot('cockpit');
  });

  await part('takeoff', 'взлёт над городом', async () => {
    // Up off the pad, then a climbing arc with the tower and the wall in the glass.
    await task('lift-off', () => {
      const f = __mvp.game.g.frames.city;
      __mvp.autopilot.fly(f.toSys([-136, 150, 0]), {face: f.dirToSys([0, 0, -1]), up: f.dirToSys([0, 1, 0]), speed: 60, tol: 25, stopSpeed: 70, strafe: true});
    });
    await task('turn-to-tower', ([x, z]) => {
      const f = __mvp.game.g.frames.city;
      __mvp.autopilot.fly(f.toSys([-330, 520, 120]), {face: f.dirToSys([x + 330, -60, z - 120].map((v) => v / 1500)), up: f.dirToSys([0, 1, 0]), speed: 120, tol: 60, stopSpeed: 130, strafe: true});
    }, C.tower);
    await shot('city-from-above');
    await task('climb', ([x, z]) => {
      const f = __mvp.game.g.frames.city;
      // Quantum starts above 3 km (the core refuses it lower).
      __mvp.autopilot.fly(f.toSys([-700, 3350, 200]), {face: f.dirToSys([x + 700, -1300, z - 200].map((v) => v / 2300)), up: f.dirToSys([0, 1, 0]), speed: 200, boost: true, brake: 10, tol: 250, stopSpeed: 80, strafe: true});
    }, C.tower);
    await shot('city-3km');
  });

  await part('jump', 'квантовый прыжок к главной станции', async () => {
    await ev(() => __mvp.autopilot.quantum('station'));
    await must('spool', 's.mode === 2', 30);
    await must('calibration', 's.mode === 3', 15);
    await until('aligned', 's.calib > 2.5', 6);
    await shot('calibration');
    await must('travel', 's.mode === 4', 15);
    await must('arrived', 's.mode === 1', 60);
  });

  await part('approach', 'подлёт к станции, заход и посадка на Д1', async () => {
    await task('face-station', () => {
      const f = __mvp.game.g.frames.station, S = __mvp.game.ship, to = f.toSys([0, -40, -500]);
      __mvp.autopilot.point(to.map((v, i) => v - S.pos[i]), {up: f.dirToSys([0, 1, 0]), tol: 2, hold: 0.3});
    });
    await shot('station');
    await task('glide', () => {
      const f = __mvp.game.g.frames.station;
      __mvp.autopilot.fly(f.toSys([0, 120, 260]), {face: 'target', up: f.dirToSys([0, 1, 0]), speed: 220, tol: 25, stopSpeed: 6});
    });
    await shot('berth');
    await task('land', () => __mvp.autopilot.land('station', 'station_pad_1', {hover: 20}));
    await must('landed', 's.mode === 0', 5);
    await shot('landed');
  });

  await part('station', 'трап, стеклянный переход, галерея над планетой', async () => {
    await press('KeyY');
    await must('stood', '!g.seated && !g.anim', 3);
    await must('stair-down', 'api.view.ship.state.stair > 0.99', 8);
    await walk('ashore', [...SHIP_OUT, ...at('station', [0.9, -12.6])], {tol: 0.15});
    await walk('to-walkway', at('station', [0.6, -24]), {tol: 0.3});
    await shot('walkway');
    // Out onto the apron, right, and in by the gallery's open north side, round the bench.
    await walk('to-gallery', at('station', [0.6, -41.5], [8.4, -42], [8.6, -34.5], [13.5, -32.6]), {tol: 0.4});
    await turn({place: 'station', p: [80, -22, -14], dur: 1.2});
    await wait(4);
    await shot('gallery');
  });
}

// ---------------------------------------------------------------- run

let ok = true;
const wall0 = Date.now();
try {
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => report.errors.push('page: ' + e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html${LIVE ? '' : '?fixed=1'}`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 120_000});
  report.renderer = await rendererOf(page);
  await ev(helpers, {live: LIVE, fps: FPS});
  if (VIDEO) await startVideo();
  // The first click of a player: the game starts (and the sound with it).
  if (LIVE) await ev(() => { __mvp.audioStart(); __mvp.game.g.awaitClick = false; });
  await route();
} catch (e) {
  ok = false;
  report.errors.push(String(e.stack ?? e));
  console.log('ERROR', e.message);
  if (!LIVE) await page?.screenshot({path: join(outDir, 'zz-failure.png')}).catch(() => {});
}
if (VIDEO) await stopVideo().catch((e) => { ok = false; report.errors.push('video: ' + e.message); });

/** Record the canvas with the visor's lines over it, and the sound. */
async function startVideo() {
  const out = createWriteStream(join(outDir, 'route.webm'));
  film = out;
  await ev(() => {
    const M = window.__mvp, src = M.view.renderer.domElement;
    const c = document.createElement('canvas'); c.width = 1920; c.height = 1080;
    const x = c.getContext('2d', {alpha: false});
    const render0 = M.view.render;
    M.view.render = (...a) => {
      const r = render0.apply(M.view, a);
      x.drawImage(src, 0, 0, 1920, 1080);
      // The visor is page text over the canvas: the dot and two short lines.
      const [l1, l2] = M.game.g.awaitClick ? ['', ''] : M.visorLines(), box = document.querySelector('#visor').children[1].style;
      x.fillStyle = 'rgba(238,243,246,0.85)'; x.beginPath(); x.arc(960, 540, 2, 0, 7); x.fill();
      x.globalAlpha = Number(box.opacity || 1); x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 5;
      const y = box.top && box.top !== 'auto' ? 134 : 993;
      x.font = '600 22px "Segoe UI", sans-serif';
      if (l1) { x.fillStyle = '#eef3f6'; x.fillText(l1, 960, y); }
      if (l2) { x.fillStyle = '#b9c6cc'; x.fillText(l2, 960, y + 30); }
      x.globalAlpha = 1; x.shadowBlur = 0;
      return r;
    };
    // The sound goes to the film as well as to the (muted) speakers.
    const connect = AudioNode.prototype.connect;
    let tap = null;
    AudioNode.prototype.connect = function (d, ...a) {
      if (d === this.context.destination && !(this.context instanceof OfflineAudioContext)) { tap ??= this.context.createMediaStreamDestination(); connect.call(this, tap); }
      return connect.call(this, d, ...a);
    };
    M.audioStart();
    const stream = c.captureStream(30);
    if (tap) stream.addTrack(tap.stream.getAudioTracks()[0]);
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, {mimeType: type, videoBitsPerSecond: 9_000_000, audioBitsPerSecond: 160_000});
    window.__rec = {rec, last: Promise.resolve()};
    rec.ondataavailable = (e) => {
      window.__rec.last = window.__rec.last.then(() => fetch('/__film', {method: 'POST', body: e.data}));
    };
    rec.start(2000);
  });
  report.video = {file: 'route.webm', out};
}
async function stopVideo() {
  await ev(async () => { const r = window.__rec; await new Promise((d) => { r.rec.onstop = d; r.rec.stop(); }); await r.last; });
  const {out} = report.video;
  await new Promise((d) => out.end(d));
  report.video = {file: 'route.webm', bytes: out.bytesWritten};
}

try {
  const st = await ev(() => {
    const M = window.__mvp, c = M.game.g.checks, cam = M.game.camera(), e = M.game.eyeWorld();
    return {t: M.game.g.t, warps: M.game.g.warps, log: c.log.filter((x) => x.ev.startsWith('world2')).slice(0, 10), body: c.world2Body, ship: c.world2Ship, body1: Math.hypot(...cam.eye.map((v, i) => v - e[i])), frame: M.game.g.frame.id, frames: window.__show?.T.frames ?? []};
  });
  const total = report.parts.reduce((a, p) => a + p.seconds, 0);
  report.total_s = +total.toFixed(1);
  report.checks = {frame: st.frame, warps: st.warps, world2_body: st.body, world2_ship: st.ship, world2_log: st.log, body1: st.body1};
  report.pass = {
    complete: ok && st.frame === 'station',
    about_five_minutes: total >= 270 && total <= 330,
    body1: st.body1 === 0, world2: st.body === 0 && st.ship === 0, no_warps: st.warps === 0,
    no_errors: report.errors.length === 0,
  };
  if (LIVE) {
    // The first second is the page still warming up its shaders.
    const fr = st.frames.filter((f) => f[2] > 1).map((f) => f[0]).sort((a, b) => a - b);
    const q = (k) => fr[Math.min(fr.length - 1, Math.floor(fr.length * k))];
    const long = st.frames.filter((f) => f[2] > 1 && f[0] > 34);
    report.frames = {count: fr.length, median_ms: q(0.5), p95_ms: q(0.95), p99_ms: q(0.99), max_ms: q(1), over_34ms: long.length, page_max_ms: Math.max(...st.frames.filter((f) => f[2] > 1).map((f) => f[4] ?? 0)), long: long.sort((a, b) => b[0] - a[0]).slice(0, 40)};
    report.pass.smooth = q(0.5) <= 17.5 && long.length <= fr.length * 0.01;
    // Nothing on the way may stop the picture (WORLD-1, no hidden loading).
    report.pass.no_freeze = q(1) < 250;
    console.log('frames', JSON.stringify({...report.frames, long: report.frames.long.slice(0, 12)}));
  }
} catch (e) { ok = false; report.errors.push('final: ' + String(e)); report.pass.complete = false; }
report.wall_s = +((Date.now() - wall0) / 1000).toFixed(1);
await writeFile(join(outDir, 'route-showcase.json'), JSON.stringify(report, null, 1));
const pass = Object.values(report.pass).every(Boolean);
console.log(`${report.renderer} · whole route ${Math.floor(report.total_s / 60)}:${String(Math.round(report.total_s % 60)).padStart(2, '0')} · errors ${report.errors.length}`, report.errors.slice(0, 3));
console.log(pass ? 'PASS' : 'FAIL', JSON.stringify(report.pass), `${report.wall_s} s`);
await browser.close();
server.close();
process.exit(pass ? 0 : 1);
