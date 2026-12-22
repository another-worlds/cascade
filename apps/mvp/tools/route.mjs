// The route bot of stage 1 (ТЗ 01 «Почувствовать масштаб в полёте»): plays
// the whole route through window.__mvp with real input and no warps — wake
// in the apartment, coffee, the lift down (showcase, 22.12, tools/home-walk.mjs),
// walk down the street and through Терминал 1 to the ship, up the stair, into the
// seat, take off, climb over the river fork, quantum to the main station,
// land on Д1, walk out on the deck and back, quantum to the moon's near
// beacon, fly to the control rock, mark it, fly 45+ km away and back, quantum
// to the city approach, land on Площадка 1, walk out.
//
// It checks on every frame (the page counts): camera = eyes (BODY-1),
// |Δpos| ≤ v_max·Δt for the body and the ship (WORLD-2, quantum travel bounded
// by its own speed), no refused input after a quantum exit, the jump А→Г to
// the moon ≤ 30 s (target 10–20 s), and that the mark survives.
//
// Usage: node tools/route.mjs BUILD_DIR OUT_DIR [--until=PHASE] [--shots=0]
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/route.json.
// Environment: PLAYWRIGHT (path to the playwright package), CHROME (binary).
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
import {leaveHome} from './home-walk.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (!build || !outDir) { console.error('usage: node tools/route.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const SHOTS = opt.shots !== '0';
// Playwright: $PLAYWRIGHT, the cloud's copy, or the package installed next to
// the app (npm install --no-save playwright). Chromium: $CHROME, the cloud's
// binary, or Playwright's own (npx playwright install chromium).
const pw = process.env.PLAYWRIGHT ?? '/home/claude/tools/node_modules/playwright/index.mjs';
const chrome = process.env.CHROME ?? (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
const {chromium} = existsSync(pw) ? await import(pathToFileURL(resolve(pw)).href) : await import('playwright');
await mkdir(outDir, {recursive: true});

const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch({executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--use-gl=angle']});

const report = {started: new Date().toISOString(), steps: [], shots: [], checks: {}, pass: {}, errors: []};
const t0 = Date.now();
let page;
const ev = (fn, arg) => page.evaluate(fn, arg);
function log(name, data) {
  const line = {step: name, wall_s: +((Date.now() - t0) / 1000).toFixed(1), ...data};
  report.steps.push(line);
  console.log(JSON.stringify(line));
}
function fail(name, why) {
  report.errors.push({step: name, why});
  console.log('FAIL', name, why);
  throw new Error(`${name}: ${why}`);
}
async function shot(name, setup) {
  if (!SHOTS) return;
  if (setup) await ev(setup);
  const stats = await ev(() => __mvp.settle(8));
  const file = join(outDir, `${String(report.shots.length + 1).padStart(2, '0')}-${name}.png`);
  await page.screenshot({path: file});
  const st = await ev(() => { const s = __mvp.state(); return {visor: s.visor, frame: s.frame, mode: s.mode, t: s.t}; });
  report.shots.push({file, name, calls: stats.calls, triangles: stats.triangles, ...st});
  console.log('shot', file, JSON.stringify(stats));
}
async function walk(name, points, o = {}) {
  await ev(([p, oo]) => __mvp.autopilot.walk(p, oo), [points, o]);
  const r = await ev((m) => __mvp.runTask(m), o.max ?? 300);
  log(name, r);
  if (r.status?.failed) fail(name, r.status.failed);
  return r;
}
async function task(name, start, max = 600, arg) {
  await ev(start, arg);
  const r = await ev((m) => __mvp.runTask(m), max);
  log(name, r);
  if (r.status?.failed) fail(name, r.status.failed);
  return r;
}
async function until(name, expr, max = 120) {
  const r = await ev(([e, m]) => __mvp.runUntil(e, m), [expr, max]);
  log(name, r);
  if (!r.ok) fail(name, `not reached in ${max} s: ${expr}`);
  return r;
}
const phases = [];
const phase = (name, fn) => phases.push({name, fn});

// ---------------------------------------------------------------- the route

phase('start', async () => {
  await shot('wake');
});

phase('home', async () => {
  await leaveHome({ev, walk, until, log, fail, shot});
  report.checks.home = await ev(() => ({coffee: __mvp.home.st.coffee, lift_rides: __mvp.home.st.lift.rides, frame: __mvp.state().frame}));
});

phase('walk-to-ship', async () => {
  const walkPts = await ev(() => __mvp.places.city.walk.points);
  await shot('street-tower', () => __mvp.look(-88, 10));
  await walk('street', walkPts.slice(1), {run: false, max: 300});
  await shot('embankment-ship', () => { const s = __mvp.state(); const p = s.bodyPos; const pad = [-136, 0]; __mvp.look(Math.atan2(-(pad[0] - p[0]), -(pad[1] - p[2])) * 180 / Math.PI, -6); });
  // Round the nose to the stair foot (city pad: ship nose along −z).
  await walk('to-stair', [[-129, -13], [-136, -12.5], [-136, -9.6]]);
  await shot('stair-foot', () => __mvp.look(180, -14));
  await walk('stair-and-inside', [
    {frame: 'ship', p: [0, 0, -7.2]}, {frame: 'ship', p: [0, 0, -6.6]}, {frame: 'ship', p: [0.6, 0, -5.2]},
    {frame: 'ship', p: [0.45, 0, -3.6]}, {frame: 'ship', p: [-0.95, 0, -3.45]}, {frame: 'ship', p: [-0.95, 0, -0.45]},
    {frame: 'ship', p: [0.4, 0, -0.45]}, {frame: 'ship', p: [0.68, 0, -4.3]}, {frame: 'ship', p: [0.68, 0, -4.62]},
  ], {tol: 0.12});
  const s = await ev(() => __mvp.state());
  if (s.frame !== 'ship') fail('stair-and-inside', `body in ${s.frame}, not in the ship`);
});

phase('sit', async () => {
  // Look at the seat and press E.
  await ev(() => { const g = __mvp.game.g; const b = g.body; const d = [0 - b.pos[0], 0.55 - (b.pos[1] + 1.65), -5.12 - b.pos[2]]; __mvp.look(Math.atan2(-d[0], -d[2]) * 180 / Math.PI, Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180 / Math.PI); });
  await ev(() => __mvp.advance(0.1));
  const gaze = await ev(() => __mvp.game.gazeTarget()?.kind ?? null);
  if (gaze !== 'seat') fail('sit', `gaze on ${gaze}`);
  await ev(() => __mvp.input({KeyE: true}));
  await ev(() => __mvp.input({KeyE: false}));
  await until('seated', 'g.seated && s.mode === 0', 5);
  await until('stair-up', 'api.game.g.shipFrame && api.view.ship.state.stair < 0.005', 6);
  await shot('cockpit-city');
});

phase('take-off', async () => {
  // Up on the VTOL, then east of the fork at 2 km, nose down on the fork.
  await task('climb-2km', () => {
    const f = __mvp.game.g.frames.city;
    __mvp.autopilot.fly(f.toSys([1500, 2000, 400]), {face: f.dirToSys([-1, 0, -0.2]), up: f.dirToSys([0, 1, 0]), speed: 150, tol: 30, stopSpeed: 8, strafe: true});
  }, 160);
  // The new flight keys as a player presses them (Alex, 2026-12-22, as SC):
  // V — down (not Ctrl: Ctrl+W closes the tab), X — the space brake.
  const keys = await ev(() => {
    const m = __mvp, g = m.game.g;
    m.autopilot.stop(); g.flight.fill(0); g.flight[7] = 1;
    const h0 = m.game.ship.altitude;
    m.input({KeyV: true}); m.advance(1.5); m.input({KeyV: false});
    const h1 = m.game.ship.altitude;
    m.input({KeyD: true, ShiftLeft: true}); m.advance(3); m.input({KeyD: false, ShiftLeft: false});
    const v0 = m.game.ship.speed;
    m.input({KeyX: true}); m.advance(3); const v1 = m.game.ship.speed; const badge = g.flight[10]; m.input({KeyX: false});
    m.advance(0.3);
    return {down_m: +(h0 - h1).toFixed(1), slide_mps: +v0.toFixed(1), after_brake_mps: +v1.toFixed(2), brake_input: badge};
  });
  log('keys-down-brake', keys);
  report.checks.keys_down_brake = keys;
  if (!(keys.down_m > 5 && keys.slide_mps > 30 && keys.after_brake_mps < 1)) fail('keys', JSON.stringify(keys));
  await task('look-at-fork', () => {
    const f = __mvp.game.g.frames.city;
    const S = __mvp.game.ship;
    const to = f.toSys([-450, 20, 60]);
    const d = [to[0] - S.pos[0], to[1] - S.pos[1], to[2] - S.pos[2]];
    __mvp.autopilot.point(d, {up: f.dirToSys([0, 1, 0]), tol: 2, hold: 0.5});
  }, 30);
  await shot('river-fork-2km');
  await task('climb-4km', () => {
    const f = __mvp.game.g.frames.city;
    const S = __mvp.game.ship;
    const here = f.toLocal(S.pos);
    __mvp.autopilot.fly(f.toSys([here[0], 4200, here[2]]), {face: f.dirToSys([0, 1, -0.4]), up: f.dirToSys([0, 0.4, 1]), speed: 200, boost: true, tol: 60, stopSpeed: 15, strafe: true});
  }, 120);
});

async function quantum(name, dest, shots = {}) {
  await ev((d) => __mvp.autopilot.quantum(d), dest);
  // Run to the spool, then picture spool, calibration, travel.
  const r1 = await ev(() => __mvp.runUntil('s.mode === 2', 60));
  log(name + '-engaged', r1);
  if (!r1.ok) fail(name, 'no spool: ' + JSON.stringify(await ev(() => __mvp.autopilot.status())) + ' ' + JSON.stringify(await ev(() => __mvp.state().visor)));
  if (shots.spool) { await ev(() => __mvp.runUntil('s.spool > 3', 10)); await shot(shots.spool); }
  const r2 = await ev(() => __mvp.runUntil('s.mode === 3', 15));
  log(name + '-calibration', r2);
  if (shots.calib) { await ev(() => __mvp.runUntil('s.calib > 2', 10)); await shot(shots.calib); }
  const r3 = await ev(() => __mvp.runUntil('s.mode === 4', 15));
  log(name + '-travel', r3);
  if (!r3.ok) fail(name, 'no travel');
  if (shots.travel) { await ev(() => __mvp.runUntil('s.progress > 0.35', 20, {dt: 1 / 120})); await shot(shots.travel); }
  const r4 = await ev(() => __mvp.runUntil('s.mode === 1', 60, {dt: 1 / 60}));
  log(name + '-arrived', r4);
  // The first frames after the exit accept input.
  const r5 = await ev(() => { const a = __mvp.game.ship.speed; __mvp.autopilot.stop(); __mvp.game.g.flight.fill(0); const g = __mvp.game.g; g.keys.add('KeyW'); __mvp.advance(0.25); g.keys.delete('KeyW'); const b = __mvp.game.ship.speed; __mvp.advance(0.6); return {before: a, after: b}; });
  log(name + '-input-after-exit', r5);
  if (!(r5.after > r5.before + 1)) fail(name, `input not accepted after the exit: ${JSON.stringify(r5)}`);
  if (shots.arrive) await shot(shots.arrive);
  const qlog = await ev(() => JSON.parse(__mvp.core.log()).log);
  const trip = Math.max(...qlog.map((l) => l.trip));
  const ph = Object.fromEntries(qlog.filter((l) => l.trip === trip).map((l) => [l.phase, l]));
  const out = {dest, trip, A: ph['А']?.t_real, B: ph['Б']?.t_real, V: ph['В']?.t_real, G: ph['Г']?.t_real};
  out.A_G = out.G - out.A; out.A_B = out.B - out.A; out.B_V = out.V - out.B;
  report.checks[`qt_${dest}`] = out;
  log(name + '-times', out);
  return out;
}

phase('to-station', async () => {
  await quantum('qt-station', 'station', {travel: 'qt-to-station-travel', arrive: 'qt-station-exit-facing'});
  await task('face-station', () => {
    const f = __mvp.game.g.frames.station;
    const S = __mvp.game.ship;
    const to = f.toSys([0, -40, -500]);
    __mvp.autopilot.point([to[0] - S.pos[0], to[1] - S.pos[1], to[2] - S.pos[2]], {up: f.dirToSys([0, 1, 0]), tol: 2, hold: 0.3});
  }, 30);
  await shot('station-arrival-5km');
  // Fly in toward Д1 and land; nose along the station's −z.
  await task('approach-station', () => {
    const f = __mvp.game.g.frames.station;
    __mvp.autopilot.fly(f.toSys([0, 120, 260]), {face: 'target', up: f.dirToSys([0, 1, 0]), speed: 220, tol: 25, stopSpeed: 6});
  }, 200);
  await shot('station-approach');
  await task('land-D1', () => __mvp.autopilot.land('station', 'station_pad_1', {hover: 20}), 200);
  await until('landed-D1', 's.mode === 0', 5);
});

phase('station-deck', async () => {
  await ev(() => __mvp.input({KeyY: true}));
  await ev(() => __mvp.input({KeyY: false}));
  await until('stood-up', '!g.seated && !g.anim', 3);
  await until('stair-down', 'api.view.ship.state.stair > 0.995', 8);
  await walk('down-to-deck', [
    {frame: 'ship', p: [0.68, 0, -4.3]}, {frame: 'ship', p: [0.4, 0, -0.45]}, {frame: 'ship', p: [-0.95, 0, -0.45]},
    {frame: 'ship', p: [-0.95, 0, -3.45]}, {frame: 'ship', p: [0.45, 0, -3.6]}, {frame: 'ship', p: [0.3, 0, -5.6]},
    {frame: 'ship', p: [0, 0, -6.6]}, {frame: 'ship', p: [0, 0, -8.0]}, {frame: 'ship', p: [0, 0, -9.6]},
    {frame: 'station', p: [-4, 0, -14]}, {frame: 'station', p: [-6, 0, -22]},
  ], {tol: 0.15});
  const s = await ev(() => __mvp.state());
  if (s.frame !== 'station') fail('station-deck', `body in ${s.frame}`);
  await shot('station-deck', () => __mvp.look(200, 2));
  await shot('station-deck-ship', () => __mvp.look(-20, 4));
  await shot('wristband-station', () => { __mvp.look(160, -4); __mvp.wrist(true); __mvp.advance(0.6); });
  await ev(() => { __mvp.wrist(false); __mvp.advance(0.6); });
  await walk('back-in', [
    {frame: 'station', p: [0, 0, -12]}, {frame: 'ship', p: [0, 0, -9.6]}, {frame: 'ship', p: [0, 0, -7.2]}, {frame: 'ship', p: [0, 0, -6.6]},
    {frame: 'ship', p: [0.6, 0, -5.2]}, {frame: 'ship', p: [0.45, 0, -3.6]}, {frame: 'ship', p: [-0.95, 0, -3.45]}, {frame: 'ship', p: [-0.95, 0, -0.45]},
    {frame: 'ship', p: [0.4, 0, -0.45]}, {frame: 'ship', p: [0.68, 0, -4.3]}, {frame: 'ship', p: [0.68, 0, -4.62]},
  ], {tol: 0.12});
  await ev(() => __mvp.sit());
  await until('seated-again', 'g.seated', 3);
  await until('stair-up-2', 'api.view.ship.state.stair < 0.005', 6);
});

phase('to-moon', async () => {
  await task('lift-off-station', () => {
    const f = __mvp.game.g.frames.station;
    __mvp.autopilot.fly(f.toSys([0, 400, 0]), {face: f.dirToSys([0, 0, -1]), up: f.dirToSys([0, 1, 0]), speed: 80, tol: 15, stopSpeed: 5, strafe: true});
  }, 120);
  await task('clear-station', () => {
    const f = __mvp.game.g.frames.station;
    __mvp.autopilot.fly(f.toSys([0, 2600, 400]), {face: 'target', up: f.dirToSys([0, 0, 1]), speed: 220, tol: 60, stopSpeed: 20});
  }, 120);
  await quantum('qt-moon', 'moon_ny', {spool: 'qt-moon-spool', calib: 'qt-moon-calibration', travel: 'qt-moon-travel', arrive: 'qt-moon-arrival'});
});

phase('marker', async () => {
  const rock = await ev(() => { const S = __mvp.game.ship; return JSON.parse(__mvp.core.rocks_near(S.pos[0], S.pos[1], S.pos[2], 5000)).find((r) => r.id === 'marker'); });
  if (!rock) fail('marker', 'no marker rock near the beacon');
  report.checks.marker_rock = {id: rock.id, center: rock.center, radius: rock.radius};
  await task('fly-to-marker', ([c, r]) => {
    const S = __mvp.game.ship;
    const d = [c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]];
    const L = Math.hypot(...d);
    const stop = r + 260;
    __mvp.autopilot.fly([c[0] - d[0] / L * stop, c[1] - d[1] / L * stop, c[2] - d[2] / L * stop], {face: 'target', speed: 220, tol: 20, stopSpeed: 3});
  }, 120, [rock.center, rock.radius]);
  await ev(() => __mvp.autopilot.stop());
  // Point the nose at the rock and send the signal (L).
  await task('face-marker', (c) => { const S = __mvp.game.ship; __mvp.autopilot.point([c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]], {tol: 1.5, hold: 0.5}); }, 30, rock.center);
  await ev(() => { __mvp.input({KeyL: true}); __mvp.input({KeyL: false}); });
  const m = await ev(() => { const S = __mvp.game.ship; return JSON.parse(__mvp.core.rocks_near(S.pos[0], S.pos[1], S.pos[2], 2000)).find((r) => r.id === 'marker'); });
  log('mark', {marked: m?.marked, visor: await ev(() => __mvp.state().visor)});
  if (!m?.marked) fail('mark', 'the rock is not marked');
  await ev(() => __mvp.advance(0.5));
  await shot('marker-light');
  // Away 48 km and back.
  const away = await ev(() => { const S = __mvp.game.ship; return [S.pos[0] - 48_000, S.pos[1], S.pos[2]]; });
  await task('fly-away', (p) => __mvp.autopilot.fly(p, {face: 'target', speed: 1200, boost: true, brake: 12, tol: 400, stopSpeed: 40}), 400, away);
  const far = await ev((c) => Math.hypot(...__mvp.game.ship.pos.map((x, i) => x - c[i])), rock.center);
  log('away', {distance_m: far});
  report.checks.mark_far_m = far;
  await task('fly-back', ([c, r]) => {
    const S = __mvp.game.ship;
    const d = [c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]];
    const L = Math.hypot(...d);
    const stop = r + 260;
    __mvp.autopilot.fly([c[0] - d[0] / L * stop, c[1] - d[1] / L * stop, c[2] - d[2] / L * stop], {face: 'target', speed: 1200, boost: true, brake: 12, tol: 40, stopSpeed: 4});
  }, 400, [rock.center, rock.radius]);
  await task('face-marker-2', (c) => { const S = __mvp.game.ship; __mvp.autopilot.point([c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]], {tol: 1.5, hold: 0.5}); }, 30, rock.center);
  const m2 = await ev(() => { const S = __mvp.game.ship; return JSON.parse(__mvp.core.rocks_near(S.pos[0], S.pos[1], S.pos[2], 2000)).find((r) => r.id === 'marker'); });
  report.checks.mark_survives = !!m2?.marked;
  log('mark-after', {marked: m2?.marked});
  await shot('marker-light-after-50km');
  if (!m2?.marked) fail('mark-after', 'the mark is gone');
});

phase('to-city', async () => {
  await quantum('qt-city', 'city_approach', {travel: 'qt-city-travel', arrive: 'city-approach-30km'});
  // Down from 30 km: nose along the city's −z, upright, fast while NAV allows.
  await task('descend', () => {
    const f = __mvp.game.g.frames.city;
    __mvp.autopilot.fly(f.toSys([-136, 1500, 600]), {face: f.dirToSys([0, -0.25, -1]), up: f.dirToSys([0, 1, 0]), speed: 200, boost: true, brake: 4, tol: 60, stopSpeed: 10, strafe: true});
  }, 400);
  await shot('city-descent-1500m');
  await task('land-pad-1', () => __mvp.autopilot.land('city', 'city_pad_1', {hover: 30, speed: 120}), 300);
  await until('landed-city', 's.mode === 0', 5);
});

phase('city-walk-out', async () => {
  await ev(() => { __mvp.input({KeyY: true}); __mvp.input({KeyY: false}); });
  await until('stood-up-city', '!g.seated && !g.anim', 3);
  await until('stair-down-city', 'api.view.ship.state.stair > 0.995', 8);
  await walk('out-to-embankment', [
    {frame: 'ship', p: [0.68, 0, -4.3]}, {frame: 'ship', p: [0.4, 0, -0.45]}, {frame: 'ship', p: [-0.95, 0, -0.45]},
    {frame: 'ship', p: [-0.95, 0, -3.45]}, {frame: 'ship', p: [0.45, 0, -3.6]}, {frame: 'ship', p: [0.3, 0, -5.6]},
    {frame: 'ship', p: [0, 0, -6.6]}, {frame: 'ship', p: [0, 0, -8.0]}, {frame: 'ship', p: [0, 0, -9.6]},
    {frame: 'city', p: [-130, 0, -14]}, {frame: 'city', p: [-118, 0, -20]},
  ], {tol: 0.15});
  const s = await ev(() => __mvp.state());
  if (s.frame !== 'city') fail('city-walk-out', `body in ${s.frame}`);
  await shot('city-walked-out', () => __mvp.look(130, 2));
});

// ---------------------------------------------------------------- run

let ok = true;
try {
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push({console: m.text()}); });
  page.on('pageerror', (e) => report.errors.push({pageerror: e.message}));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?fixed=1`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 120000});
  for (const ph of phases) {
    log('phase', {name: ph.name});
    await ph.fn();
    if (opt.until === ph.name) break;
  }
} catch (e) {
  ok = false;
  report.errors.push({fatal: String(e.stack ?? e)});
  console.log('ERROR', e.message);
  try { if (SHOTS) await page.screenshot({path: join(outDir, 'zz-failure.png')}); } catch { /* ignore */ }
} finally {
  try {
    const st = await ev(() => __mvp.state());
    report.final = {frame: st.frame, mode: st.mode, t_world: st.t, warps: st.warps, money: st.money};
    const c = st.checks;
    report.checks.frames = c.frames;
    report.checks.world2_body_violations = c.world2Body;
    report.checks.world2_ship_violations = c.world2Ship;
    report.checks.world2_body_worst_ratio = +c.worstBody.toFixed(3);
    report.checks.world2_ship_worst_ratio = +c.worstShip.toFixed(3);
    report.checks.refused_after_exit = c.refusedAfterExit;
    report.checks.events = c.log.slice(0, 200);
    report.checks.body1 = await ev(() => {
      // BODY-1: the camera the view draws from is the eyes of the body.
      const cam = __mvp.game.camera();
      const e = __mvp.game.eyeWorld();
      return {camera_minus_eyes_m: Math.hypot(cam.eye[0] - e[0], cam.eye[1] - e[1], cam.eye[2] - e[2]), free_camera_in_code: false};
    });
    const m = report.checks.qt_moon_ny;
    report.pass = {
      route_complete: ok,
      body1: report.checks.body1.camera_minus_eyes_m === 0,
      world2: c.world2Body === 0 && c.world2Ship === 0,
      no_refused_input_after_exit: c.refusedAfterExit === 0,
      moon_A_G_le_30s: !!m && m.A_G <= 30,
      moon_A_G_in_10_20s: !!m && m.A_G >= 10 && m.A_G <= 20,
      mark_survives: report.checks.mark_survives === true,
      no_warps: st.warps === 0,
      home_coffee_lift: report.checks.home?.coffee === 'drunk' && report.checks.home?.lift_rides >= 1,
      keys_down_v_brake_x: !!report.checks.keys_down_brake && report.checks.keys_down_brake.after_brake_mps < 1 && report.checks.keys_down_brake.down_m > 5,
    };
  } catch (e) { report.errors.push({final: String(e)}); }
  report.wall_s = +((Date.now() - t0) / 1000).toFixed(1);
  await writeFile(join(outDir, 'route.json'), JSON.stringify(report, null, 1));
  console.log('PASS', JSON.stringify(report.pass));
  await browser.close();
  server.close();
  process.exit(ok && Object.values(report.pass).every(Boolean) ? 0 : 1);
}
