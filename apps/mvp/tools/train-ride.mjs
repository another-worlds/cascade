// The robot that rides the train (showcase stage 10, ADR 0071): walks from the
// house to the platform with the keys a player has, runs against the shut
// doors, gets in, walks through the car, rides to the other stop, stands in
// the doorway when the doors shut, gets out, and comes back by the next train.
// With --line=station it is the line of the main station (stage 11, ADR 0072):
// from the cargo district through open space into the ring, a walk through the
// quarter to a lookout and the noodle bar, and back from the other platform.
// Nothing is warped after the start; the page's own checks of BODY-1 and
// WORLD-2 have to stay at zero.
//
//   node apps/mvp/tools/train-ride.mjs BUILD_DIR OUT_DIR [--fps=60] [--line=station]
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join, resolve} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2), [build, out] = args.filter((a) => !a.startsWith('--'));
const FPS = Number(args.find((a) => a.startsWith('--fps='))?.slice(6) ?? 60);
const LINE = args.find((a) => a.startsWith('--line='))?.slice(7) ?? 'city';
if (!build || !out) { console.error('usage: node tools/train-ride.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
await mkdir(out, {recursive: true});
const types = {'.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm'};
const server = createServer(async (q, r) => {
  try { const f = resolve(build, '.' + q.url.split('?')[0]), d = await readFile(f); r.writeHead(200, {'Content-Type': types[extname(f)] ?? 'application/octet-stream'}).end(d); } catch { r.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser();
const steps = [], fails = [], errors = [];
const log = (name, o) => { steps.push({name, ...o}); console.log(`${name} ${JSON.stringify(o)}`); };
const must = (ok, why) => { if (!ok) { fails.push(why); console.log(`FAIL ${why}`); } };

/* eslint-disable no-undef */
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`, {timeout: 300000});
  await page.waitForFunction(() => window.__mvpReady, null, {timeout: 300000});
  const shot = async (name) => { await page.evaluate(() => __mvp.settle(6)); await page.screenshot({path: join(out, `${name}.png`)}); };
  await page.evaluate(([fps, LINE]) => {
    const M = window.__mvp, g = M.game.g, dt = 1 / fps, T = M.tram.of(LINE), S = () => T.line.stops;
    const key = (k, on) => M.input({[k]: on});
    /** One step of the world; the body's biggest move in it, and whether it ever fell or left the floor. */
    const R = (window.R = {fell: 0, lowest: 1e9});
    const tick = () => { M.advance(dt, {dt}); if (g.frame.id === 'tram' ? g.body.pos[1] < -0.2 : LINE === 'station' && S().every((q) => Math.abs(g.body.pos[1] - q.origin[1]) > 0.3)) R.fell++; };
    R.T = T;
    /** A stop's own metres: x along the platform, z from its edge into it. */
    R.out = (i, x, z) => { const q = S()[i], c = Math.round(Math.cos(q.yaw ?? 0)), s = Math.round(Math.sin(q.yaw ?? 0)); return [q.origin[0] + x * c + z * s, q.origin[2] - x * s + z * c]; };
    R.own = (i, p = g.body.pos) => { const q = S()[i], c = Math.round(Math.cos(q.yaw ?? 0)), s = Math.round(Math.sin(q.yaw ?? 0)), x = p[0] - q.origin[0], z = p[2] - q.origin[2]; return [x * c - z * s, p[1] - q.origin[1], x * s + z * c].map((v) => +v.toFixed(2)); };
    R.standing = (i) => { const k = R.at(i); return k >= 0 && T.st.trains[k].doors > 0.95; };
    R.mine = () => T.st.trains[T.st.train];
    /** Walk to a point of the frame [x, z] with W down; stops at `max` seconds. */
    R.walk = (frame, x, z, {tol = 0.25, max = 30, run = false} = {}) => {
      let t = 0;
      key('KeyW', true); if (run) key('ShiftLeft', true);
      while (t < max && g.frame.id === frame && Math.hypot(g.body.pos[0] - x, g.body.pos[2] - z) > tol) {
        g.body.yaw = Math.atan2(-(x - g.body.pos[0]), -(z - g.body.pos[2])); g.body.pitch = 0;
        tick(); t += dt;
      }
      key('KeyW', false); if (run) key('ShiftLeft', false);
      for (let i = 0; i < 12; i++) tick();
      return {t: +t.toFixed(1), frame: g.frame.id, pos: g.body.pos.map((v) => +v.toFixed(2))};
    };
    R.until = (f, max) => { let t = 0; while (t < max && !f()) { tick(); t += dt; } return {t: +t.toFixed(1), ok: f()}; };
    R.at = (i) => T.st.trains.findIndex((q) => q.stop === i);
    R.brief = () => ({frame: g.frame.id, pos: g.body.pos.map((v) => +v.toFixed(2)), warps: g.warps, body1: g.checks.body1, world2: g.checks.world2Body, worst: +g.checks.worstBody.toFixed(3), fell: R.fell});
  }, [FPS, LINE]);
  const run = (f, a) => page.evaluate(f, a);
  if (LINE === 'station') await rideStation(run, shot); else await rideCity(run, shot);
  must(errors.length === 0, `page errors: ${errors.join(' | ')}`);
} catch (e) { fails.push(e.message); console.log('ERR', e.message.slice(0, 400)); } finally { await browser.close(); server.close(); }
await writeFile(join(out, 'train-ride.json'), JSON.stringify({ok: !fails.length, line: LINE, fps: FPS, fails, errors, steps}, null, 1));
console.log(fails.length ? `FAIL (${fails.length})` : 'PASS');
process.exit(fails.length ? 1 : 0);

async function rideCity(run, shot) {

  // ---- from the house to the platform
  await run(() => { __mvp.debug.jump('city-to-train'); __mvp.advance(0.4); });
  const start = await run(() => R.brief());
  const o0 = await run(() => __mvp.tram.line.stops[0].origin), o1 = await run(() => __mvp.tram.line.stops[1].origin);
  log('passage', await run((o) => R.walk('city', o[0] + 13.3, o[2] + 5, {max: 40}), o0));
  log('platform', await run((o) => R.walk('city', o[0] + 4.3, o[2] + 1.6), o0));
  await shot('01-platform');
  // The doors are shut: running against them must not bring the body on the track.
  await run(() => R.until(() => R.at(0) < 0, 40));
  const shut = await run((o) => R.walk('city', o[0] + 4.3, o[2] - 3, {max: 3, run: true}), o0);
  log('shut-doors', shut);
  must(shut.frame === 'city' && shut.pos[2] > o0[2] - 0.05, `went through the shut doors: ${shut.pos}`);
  await run((o) => R.walk('city', o[0] + 4.3, o[2] + 1.6), o0);
  // ---- into the car
  const came = await run(() => R.until(() => { const k = R.at(0); return k >= 0 && __mvp.tram.st.trains[k].doors > 0.95; }, 60));
  must(came.ok && came.t < 45, `no train in ${came.t} s`);
  await shot('02-doors-open');
  const inside = await run((o) => R.walk('city', o[0] + 4.3, o[2] - 1.9, {max: 6}), o0);
  log('boarded', {waited: came.t, ...inside});
  must(inside.frame === 'tram', `not in the car: ${inside.frame}`);
  log('front', await run(() => R.walk('tram', 0, -9, {max: 12})));
  const nose = await run(() => R.brief());
  must(Math.abs(nose.pos[2]) < 7.7, `through the front wall: ${nose.pos}`);
  await run(() => R.until(() => __mvp.tram.st.trains[__mvp.tram.st.train].v > 20, 40));
  // Walking and running about in the moving car: the walls hold.
  const about = await run(() => { const p = []; for (const [x, z] of [[2.5, -4], [-2.5, -4], [2.5, 4], [-2.5, 0], [0, 9], [0, 0]]) p.push(R.walk('tram', x, z, {max: 2.5, run: true}).pos); return p; });
  log('about', {about, ...await run(() => R.brief())});
  must(about.every((p) => Math.abs(p[0]) < 1.5 && Math.abs(p[2]) < 7.9 && Math.abs(p[1]) < 0.1), 'left the moving car');
  await run(() => { __mvp.look(35, -4); });
  await shot('03-ride');
  // ---- the other stop: the doors on the left; wait in the doorway until they shut, be put back, ride on? no: get out in time
  const arrive = await run(() => R.until(() => { const q = __mvp.tram.st.trains[__mvp.tram.st.train]; return q.stop === 1 && q.doors > 0.95; }, 140));
  must(arrive.ok, 'did not come to the other stop');
  const side = await run(() => __mvp.tram.line.stops[1].side);
  await run((s) => R.walk('tram', s * 0.6, 4, {max: 5}), side);
  await run((s) => R.walk('tram', s * 3.4, 4, {max: 5}), side);
  const off = await run((o) => R.walk('city', __mvp.game.g.body.pos[0], o[2] + 1.5, {max: 5}), o1);
  log('got-off', {after: arrive.t, ...off});
  must(off.frame === 'city' && Math.abs(off.pos[1] - o1[1]) < 0.1 && off.pos[2] - o1[2] > 0.2, `not on the platform of the gate: ${JSON.stringify(off)}`);
  await shot('04-gate');
  await run((o) => R.walk('city', o[0] - 15, o[2] + 3.3, {max: 20}), o1);
  const view = await run((o) => R.walk('city', o[0] - 20.5, o[2] + 3.3, {max: 10}), o1);
  log('lookout', view);
  must(Math.abs(view.pos[0] - o1[0] + 20.5) < 0.6, `did not reach the lookout: ${view.pos}`);
  await run(() => __mvp.look(0, -6));
  await shot('05-lookout');
  // ---- the doorway when the doors shut: on the platform's side and on the car's
  await run((o) => R.walk('city', o[0] - 4.3, o[2] + 1.5, {max: 20}), o1);
  await run(() => R.until(() => { const k = R.at(1); return k >= 0 && __mvp.tram.st.trains[k].doors > 0.95; }, 60));
  await run((o) => R.walk('city', o[0] - 4.3, o[2] - 0.02, {max: 4, tol: 0.06}), o1);
  const caught = await run((o) => { R.until(() => R.at(1) < 0, 30); return {...R.brief(), z: +(__mvp.game.g.body.pos[2] - (__mvp.game.g.frame.id === 'city' ? o[2] : 0)).toFixed(2)}; }, o1);
  log('doorway', caught);
  must(caught.frame === 'city' ? caught.z > 0.2 : Math.abs(caught.pos[0]) < 1.3, `caught by the doors: ${JSON.stringify(caught)}`);
  // ---- back home by the next train
  if (caught.frame === 'city') {
    await run((o) => R.walk('city', o[0] - 4.3, o[2] + 1.5, {max: 5}), o1);
    log('next-train', await run(() => ({...R.until(() => { const k = R.at(1); return k >= 0 && __mvp.tram.st.trains[k].doors > 0.95; }, 60), trains: __mvp.tram.st.trains.map((q) => [q.stop, +q.doors.toFixed(2)]), near: __mvp.game.g.frames.city.colliders(__mvp.game.g.body.pos[0] - 1, __mvp.game.g.body.pos[2] - 2, __mvp.game.g.body.pos[0] + 1, __mvp.game.g.body.pos[2] + 1).map((c) => c.id ?? c.type)})));
    log('boarded-back', await run((o) => R.walk('city', o[0] - 4.3, o[2] - 1.9, {max: 6}), o1));
  }
  const home = await run(() => R.until(() => { const q = __mvp.tram.st.trains[__mvp.tram.st.train]; return q.stop === 0 && q.doors > 0.95; }, 140));
  must(home.ok, 'did not come home');
  const z = await run(() => (__mvp.game.g.body.pos[2] < 0 ? -4 : 4));
  await run((d) => R.walk('tram', 0.3, d, {max: 5}), z);
  await run((d) => R.walk('tram', 3.4, d, {max: 5}), z);
  const back = await run((o) => R.walk('city', __mvp.game.g.body.pos[0], o[2] + 1.5, {max: 5}), o0);
  log('home', back);
  must(back.frame === 'city' && Math.abs(back.pos[1] - o0[1]) < 0.1, `not on the platform at home: ${JSON.stringify(back)}`);
  log('passage-back', await run((o) => R.walk('city', o[0] + 13.3, o[2] + 5, {max: 20}), o0));
  const end = await run(() => ({...R.brief(), rides: __mvp.tram.st.rides}));
  log('end', end);
  must(end.warps === start.warps, `warps ${end.warps} ≠ ${start.warps}`);
  must(end.world2 === 0 && end.body1 === 0, `BODY-1 ${end.body1}, WORLD-2 ${end.world2}`);
  must(end.fell === 0, `fell ${end.fell}`);
}

async function rideStation(run, shot) {
  const F = 'station';
  /** Walk to a point given in a stop's own metres. */
  const to = (i, x, z, o = {}) => run(([i, x, z, o]) => ({...R.walk('station', ...R.out(i, x, z), o), own: R.own(i)}), [i, x, z, o]);
  /** The world outside and the one inside are never drawn together: what is seen has to go with where the eyes are. */
  const seen = () => run(() => { __mvp.settle(2); return {sealed: __mvp.view.sealed, calls: __mvp.view.stats().calls}; });
  // ---- from the hall to the platform
  await run(() => { __mvp.debug.jump('station-to-train'); __mvp.advance(0.4); });
  const start = await run(() => R.brief());
  await run((F) => R.walk(F, 13.3, -134.6, {max: 40}), F);
  const p0 = await to(0, 4.3, 1.6);
  log('platform', p0);
  must(Math.abs(p0.own[2] - 1.6) < 0.4 && Math.abs(p0.own[1]) < 0.1, `not on the platform: ${p0.own}`);
  await shot('01-halt');
  // The shut doors hold a runner.
  await run(() => R.until(() => R.at(0) < 0, 60));
  const shut = await to(0, 4.3, -3, {max: 3, run: true});
  log('shut-doors', shut);
  must(shut.frame === F && shut.own[2] > -0.05, `went through the shut doors: ${shut.own}`);
  await to(0, 4.3, 1.6);
  const came = await run(() => R.until(() => R.standing(0), 90));
  must(came.ok && came.t < 60, `no train in ${came.t} s`);
  await shot('02-doors-open');
  const inside = await to(0, 4.3, -1.9, {max: 6});
  log('boarded', {waited: came.t, ...inside});
  must(inside.frame === 'tram', `not in the car: ${inside.frame}`);
  log('front', await run(() => R.walk('tram', 0, -9, {max: 12})));
  must(Math.abs((await run(() => R.brief())).pos[2]) < 7.7, 'through the front wall');
  await run(() => R.until(() => R.mine().v > 20, 60));
  const about = await run(() => { const p = []; for (const [x, z] of [[2.5, -4], [-2.5, -4], [2.5, 4], [-2.5, 0], [0, 9], [0, -5]]) p.push(R.walk('tram', x, z, {max: 2, run: true}).pos); return p; });
  log('about', {about, ...await run(() => R.brief())});
  must(about.every((p) => Math.abs(p[0]) < 1.5 && Math.abs(p[2]) < 7.9 && Math.abs(p[1]) < 0.1), 'left the moving car');
  await run(() => { __mvp.look(0, 2); });
  const open = await seen();
  await shot('03-space');
  // ---- through the hull: the eyes change worlds once
  const gate = await run(() => { let n = 0, was = __mvp.view.sealed; const r = R.until(() => { __mvp.settle(1); const s = __mvp.view.sealed; if (s !== was) n++; was = s; return s || R.mine().stop === 1; }, 60); return {...r, changes: n}; });
  const city = await seen();
  log('gate', {...gate, open, city});
  must(!open.sealed && city.sealed && gate.changes === 1, `worlds: outside ${open.sealed}, inside ${city.sealed}, changes ${gate.changes}`);
  await run(() => R.until(() => false, 3));
  await shot('04-ring');
  // ---- the quarter
  const arrive = await run(() => R.until(() => { const q = R.mine(); return q.stop === 1 && q.doors > 0.95; }, 200));
  must(arrive.ok, 'did not come to the ring');
  const side = await run(() => R.T.line.stops[1].side);
  await run((s) => R.walk('tram', s * 0.6, 4, {max: 5}), side);
  await run((s) => R.walk('tram', s * 3.4, 4, {max: 5}), side);
  const off = await run(() => { const p = R.own(1); R.walk('station', ...R.out(1, p[0], 1.6), {max: 5}); return {...R.brief(), own: R.own(1)}; });
  log('got-off', {after: arrive.t, ...off});
  must(off.frame === F && Math.abs(off.own[1]) < 0.1 && off.own[2] > 0.2, `not on the platform of the ring: ${JSON.stringify(off)}`);
  const way = async (name, pts) => { let r; for (const [x, z] of pts) r = await run(([x, z]) => R.walk('station', x, z - 1570, {max: 40}), [x, z]); log(name, r); const [x, z] = pts.at(-1); must(r.frame === F && Math.hypot(r.pos[0] - x, r.pos[2] + 1570 - z) < 0.6, `did not reach ${name}: ${r.pos}`); };
  await way('lookout', [[21.4, 4.3], [21.4, -0.5], [4, -0.5], [3.2, -3.4], [0, -4.6], [0, -30.4], [1.6, -34.6]]);
  await run(() => __mvp.look(0, 4));
  await shot('05-lookout');
  await way('noodle', [[0, -30.4], [0, -10], [3.35, -10], [3.35, -14]]);
  await shot('06-noodle');
  await way('platform-back', [[3.35, -10], [0, -10], [0, -4.6], [-3.4, 0.5], [-21.4, 0.5], [-21.4, 4.3]]);
  // ---- the doorway when the doors shut
  await to(2, 4.3, 1.5);
  await run(() => R.until(() => R.standing(2), 90));
  await to(2, 4.3, -0.02, {max: 4, tol: 0.06});
  const caught = await run(() => { R.until(() => R.at(2) < 0, 40); return {...R.brief(), own: R.own(2)}; });
  log('doorway', caught);
  must(caught.frame === F ? caught.own[2] > 0.2 : Math.abs(caught.pos[0]) < 1.3, `caught by the doors: ${JSON.stringify(caught)}`);
  if (caught.frame === F) {
    await to(2, 4.3, 1.5, {max: 5});
    log('next-train', await run(() => R.until(() => R.standing(2), 90)));
    const b = await to(2, 4.3, -1.9, {max: 6});
    log('boarded-back', b);
    must(b.frame === 'tram', `not in the car on the way back: ${b.frame}`);
  }
  const home = await run(() => R.until(() => { const q = R.mine(); return q.stop === 0 && q.doors > 0.95; }, 240));
  must(home.ok, 'did not come home');
  must(!(await seen()).sealed, 'the ring is still drawn at home');
  const s0 = await run(() => R.T.line.stops[0].side), z = await run(() => (__mvp.game.g.body.pos[2] < 0 ? -4 : 4));
  await run(([s, d]) => R.walk('tram', s * 0.3, d, {max: 5}), [s0, z]);
  await run(([s, d]) => R.walk('tram', s * 3.4, d, {max: 5}), [s0, z]);
  const back = await run(() => { const p = R.own(0); R.walk('station', ...R.out(0, p[0], 1.6), {max: 5}); return {...R.brief(), own: R.own(0)}; });
  log('home', back);
  must(back.frame === F && Math.abs(back.own[1]) < 0.1 && back.own[2] > 0.2, `not on the platform at home: ${JSON.stringify(back)}`);
  const end = await run(() => ({...R.brief(), rides: R.T.st.rides}));
  log('end', end);
  must(end.warps === start.warps, `warps ${end.warps} ≠ ${start.warps}`);
  must(end.world2 === 0 && end.body1 === 0, `BODY-1 ${end.body1}, WORLD-2 ${end.world2}`);
  must(end.fell === 0, `fell ${end.fell}`);
}
