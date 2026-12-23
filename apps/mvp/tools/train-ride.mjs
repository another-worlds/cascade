// The robot that rides the train (showcase stage 10, ADR 0071): walks from the
// house to the platform with the keys a player has, runs against the shut
// doors, gets in, walks through the car, rides to the other stop, stands in
// the doorway when the doors shut, gets out, and comes back by the next train.
// Nothing is warped after the start; the page's own checks of BODY-1 and
// WORLD-2 have to stay at zero.
//
//   node apps/mvp/tools/train-ride.mjs BUILD_DIR OUT_DIR [--fps=60]
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join, resolve} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2), [build, out] = args.filter((a) => !a.startsWith('--'));
const FPS = Number(args.find((a) => a.startsWith('--fps='))?.slice(6) ?? 60);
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
  await page.evaluate((fps) => {
    const M = window.__mvp, g = M.game.g, dt = 1 / fps, T = M.tram, S = () => T.line.stops;
    const key = (k, on) => M.input({[k]: on});
    /** One step of the world; the body's biggest move in it, and whether it ever fell or left the floor. */
    const R = (window.R = {fell: 0, lowest: 1e9});
    const tick = () => { M.advance(dt, {dt}); const y = g.body.pos[1] - (g.frame.id === 'tram' ? 0 : S()[0].origin[1]); if (g.frame.id === 'tram' && y < -0.2) R.fell++; };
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
  }, FPS);
  const run = (f, a) => page.evaluate(f, a);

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
  must(errors.length === 0, `page errors: ${errors.join(' | ')}`);
} catch (e) { fails.push(e.message); console.log('ERR', e.message.slice(0, 400)); } finally { await browser.close(); server.close(); }
await writeFile(join(out, 'train-ride.json'), JSON.stringify({ok: !fails.length, fps: FPS, fails, errors, steps}, null, 1));
console.log(fails.length ? `FAIL (${fails.length})` : 'PASS');
process.exit(fails.length ? 1 : 0);
