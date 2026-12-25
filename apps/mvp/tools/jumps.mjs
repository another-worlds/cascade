// The debugger's check (ADR 0038): opens the page with ?debug&fixed=1, and
// for every entry of the Esc menu's debugger clicks it as a player does,
// lets the world settle, checks that the body and the ship are where the
// entry says (frame, within 3 m, on the floor and not in a wall, the ship on
// its pad or at its point) and that a stage's state is ready (items, jobs,
// wear, modes), and saves a Full HD picture of each, plus one of the menu.
//
// Usage: node tools/jumps.mjs BUILD_DIR OUT_DIR [--only=id,id] [--shots=0] [--frames=4]
// Writes OUT_DIR/NN-<id>.png (1920 × 1080), OUT_DIR/00-menu.png and OUT_DIR/jumps.json;
// exits 1 if any entry fails.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (!build || !outDir) { console.error('usage: node tools/jumps.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const SHOTS = opt.shots !== '0';
const FRAMES = Number(opt.frames ?? 4);
const only = opt.only ? new Set(String(opt.only).split(',')) : null;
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
const browser = await launchBrowser();
const report = {started: new Date().toISOString(), entries: [], errors: []};
const t0 = Date.now();

/* eslint-disable no-undef */
/** In the page: the checks of the entry just jumped to. */
function check(id) {
  const M = window.__mvp, G = M.game, g = G.g, W = M.work.W;
  const e = M.debug.list().find((x) => x.id === id);
  const last = M.debug.last();
  const st = JSON.parse(M.core.state());
  const S = G.ship;
  const fails = [];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const ok = (cond, why) => { if (!cond) fails.push(why); };
  ok(st.money_sum === 0, `money sum ${st.money_sum}`);
  ok(g.warps === st.warps, `page warps ${g.warps} ≠ core ${st.warps}`);
  // Two places may share a floor (the inn over the town's shaft): the spot in the world decides, not the name of the frame.
  const spot = last.seated || !last.pos ? null : g.frames[last.frame]?.toSys(last.pos);
  const ride = M.region?.vehicles?.riding ?? null;
  if (!ride) ok(g.frame.id === last.frame || (spot && dist(g.frame.toSys(g.body.pos), spot) < 3), `frame ${g.frame.id}, want ${last.frame}`);
  ok(g.seated === !!last.seated, `seated ${g.seated}`);
  const out = {frame: g.frame.id, seated: g.seated, warps: st.warps, mode: S.mode};
  if (ride) {
    // In a vehicle the body goes with its seat: it must sit in it, wherever the road has led by now.
    out.ride = {car: ride.id, seat: ride.seat, v: +(ride.car.v ?? 0).toFixed(1)};
    ok(g.pose?.kind === 'ride', `in ${ride.id}, but not on a seat`);
    ok(dist(G.eyeWorld(), ride.car.pos) < 7, `the eyes are ${dist(G.eyeWorld(), ride.car.pos).toFixed(1)} m from ${ride.id}`);
  } else if (!last.seated) {
    const d = g.frame.id === last.frame || !spot ? dist(g.body.pos, last.pos) : dist(g.frame.toSys(g.body.pos), spot);
    out.body = g.body.pos.map((x) => +x.toFixed(2));
    out.moved = +d.toFixed(2);
    ok(d < 3, `the body is ${d.toFixed(2)} m from its spot`);
    ok(g.body.grounded, 'the body is not on a floor');
    // Not in a wall: no box overlaps the body between a step and the head.
    const b = g.body.pos, r = 0.3;
    const stuck = g.frame.colliders(b[0] - 1, b[2] - 1, b[0] + 1, b[2] + 1).filter((c) => c.type === 'box'
      && b[0] + r > c.min[0] && b[0] - r < c.max[0] && b[2] + r > c.min[2] && b[2] - r < c.max[2]
      && c.max[1] > b[1] + 0.36 && c.min[1] < b[1] + 1.78);
    ok(!stuck.length, `inside ${stuck.map((c) => c.id ?? 'a box').join(', ')}`);
  }
  if (e.expect.pad) {
    const [place, pad] = e.expect.pad;
    const f = g.frames[place];
    const c = f.toSys(f.data.pads.find((p) => p.id === pad).center);
    ok(S.mode === 0 && g.order[S.landedPlace] === place, `the ship is not landed at ${place}`);
    ok(dist(S.pos, c) < 6, `the ship is ${dist(S.pos, c).toFixed(1)} m from ${pad}`);
  }
  if (last.shipPos) {
    const d = dist(S.pos, last.shipPos);
    out.shipMoved = +d.toFixed(2);
    ok(d < 3, `the ship drifted ${d.toFixed(1)} m`);
  }
  if (e.expect.terminal) {
    const t = M.work.terminals.byId[e.expect.terminal];
    const [hand, far] = t?.kind === 'cargo' ? W.liftHand(t) : [];
    const tp = hand ?? (t ? W.termPos(t) : g.frames[last.frame].toSys(g.frames[last.frame].data.terminals.find((x) => x.id === e.expect.terminal).pos));
    const reach = far ?? 2.5;
    const d = dist(G.eyeWorld(), tp);
    out.terminal = +d.toFixed(2);
    ok(d <= reach, `${d.toFixed(2)} m from the terminal (reach ${reach})`);
  }
  // The stages.
  const items = st.items;
  const cells = st.ship.cells;
  const acc = st.contracts.filter((c) => c.status === 'accepted');
  const sc = e.expect.scenario;
  if (sc) out.result = last.result;
  if (sc === 'freight') {
    ok(acc.length === 1 && acc[0].from === 'station', 'no accepted contract from the station');
    const crates = items.filter((i) => i.contract === acc[0]?.id);
    ok(crates.length === 2 && crates.every((i) => i.loc.at === 'place' && i.loc.place === 'station'), 'the crates are not on the station lift');
    ok(W.tool === 'beam', 'no multitool');
    ok(g.cargoDoor === 1, 'the cargo door is shut');
  }
  if (sc === 'freight_loaded') {
    ok(cells[0] && cells[1], 'the cells are empty');
    ok(M.work.pendingCrates().length === 2, 'no crates to accept');
    ok(S.mode === 0, 'not landed');
  }
  if (sc === 'freight_deliver') {
    ok(cells[0] && cells[1], 'the cells are empty');
    ok(acc.length === 1 && acc[0].loaded.length === 2 && acc[0].to === 'city', 'the hold is not accepted');
    ok(W.tool === 'beam' && g.cargoDoor === 1, 'no multitool or the door shut');
  }
  if (sc === 'mining') {
    ok(M.work.mining.M.on, 'the mining mode is off');
    ok(M.work.mining.M.pinged.length > 0, 'no ping');
    ok(st.ship.storage.used_g === 0, 'the storage is not empty');
    const rocks = M.work.mining.M.rocks;
    const ore = rocks.find((r) => r.id === last.result.ore), ice = rocks.find((r) => r.id === last.result.ice);
    ok(ore && ore.state === 'intact' && !ore.scanned, 'the ore rock is not fresh');
    ok(ice && ice.state === 'intact', 'the ice rock is not here');
    out.aim = M.work.mining.M.aim?.id ?? null;
  }
  if (sc === 'refining') {
    const here = items.filter((i) => i.kind === 'batch' && i.loc.at === 'storage' && i.loc.place === 'belt_station');
    ok(here.length >= 2 && here.some((i) => i.mass_g === 800000) && here.some((i) => i.mass_g === 600000), 'the ore and the ice are not in storage');
    ok(S.mode === 0 && g.order[S.landedPlace] === 'belt_station', 'the ship is not in the hangar');
  }
  if (sc === 'refining_done') {
    ok(st.jobs.refinery.some((j) => j.place === 'belt_station' && j.status === 'done'), 'no finished job');
  }
  if (sc === 'craft') {
    const metal = items.filter((i) => i.kind === 'metal' && i.loc.at === 'storage' && i.loc.place === 'belt_station').reduce((s, i) => s + i.mass_g, 0);
    ok(metal >= 80000, `metal ${metal / 1000} kg`);
  }
  if (sc === 'repair') {
    const pb = st.ship.parts.find((p) => p.key === 'power_block');
    ok(pb.installed && pb.health === 55, `the block is ${pb.health}`);
    ok(items.some((i) => i.kind === 'power_block' && i.loc.at === 'storage' && i.loc.place === 'station'), 'no spare block');
    ok(M.work.mfd().left.symptom, 'no symptom on the left MFD');
  }
  if (sc === 'risk') {
    ok(S.mode === 3, `mode ${S.mode}, want calibration`);
    ok(cells[0] && cells[1], 'not loaded');
    ok(g.qtMode && g.dests[g.sel]?.id === 'station', 'the route is not on the main station');
    out.interruptions = JSON.parse(M.core.log()).interruptions.length;
  }
  if (sc === 'outpost') {
    const F = M.work.fight, o = F.F.data.outposts[0], m = F.F.data.missions[0];
    ok(m.status === 'accepted', `the contract is ${m.status}`);
    ok(o.left === 4 && !o.cleared, `gunmen left ${o.left}`);
    ok(F.F.data.fighter.health === 100 || id === 'outpost-fight', `health ${F.F.data.fighter.health}`);
    if (id === 'outpost-approach') ok(S.mode === 1 && S.altitude > 100 && S.altitude < 200, `mode ${S.mode}, ${Math.round(S.altitude)} m up`);
    else ok(F.carbineOn, 'no carbine in the hands');
    if (id === 'outpost-fight') ok(o.alarm, 'no alarm');
    out.gunmen = o.npcs.map((n) => n.state).join();
  }
  if (sc === 'pirate_fight') {
    const p = W.pirates.list[0], d = p ? dist(p.pos, S.pos) : 1e9;
    ok(p?.state === 'attack', `the interceptor is ${p?.state}`);
    ok(d > 1200 && d < 2600, `it is ${Math.round(d)} m away`);
    ok(M.work.mfd().right.hail, 'no call on the right MFD');
    ok((W.pirates.guns?.energy ?? 0) > 90, 'the guns are not charged');
  }
  out.visor = M.state().visor;
  return {ok: !fails.length, fails, ...out};
}

let failed = 0;
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push({console: m.text()}); });
  page.on('pageerror', (e) => report.errors.push({pageerror: e.message}));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 300_000});
  const list = await page.evaluate(() => __mvp.debug.list());
  console.log(`${list.length} entries`);
  report.count = list.length;
  // Every start that the player's list names is there (README.md, the tables with «Точка»).
  const known = new Set(list.map((e) => e.id)), lost = [];
  let col = -1, named = 0;
  for (const l of (await readFile(new URL('../README.md', import.meta.url), 'utf8')).split(/\r?\n/)) {
    const cells = l.startsWith('|') ? l.split('|').slice(1, -1).map((x) => x.trim()) : null;
    if (!cells) { col = -1; continue; }
    if (cells.includes('Точка')) { col = cells.indexOf('Точка'); continue; }
    if (col >= 0) for (const [, id] of (cells[col] ?? '').matchAll(/`([\w-]+)`/g)) { named++; if (!known.has(id)) lost.push(id); }
  }
  console.log(`${lost.length ? 'FAIL' : 'ok  '} ${named} starts are named in README.md${lost.length ? `, these are not there: ${lost}` : ''}`);
  if (lost.length || !named) { failed++; report.errors.push({lost, named}); }
  // A group of the menu may name starts of the others («Новое»): each is there.
  const refs = (await page.evaluate(() => __mvp.debug.groups())).flatMap((x) => x.refs ?? []), gone = refs.filter((id) => !known.has(id));
  console.log(`${gone.length ? 'FAIL' : 'ok  '} ${refs.length} starts stand in the first group too${gone.length ? `, these are not there: ${gone}` : ''}`);
  if (gone.length) { failed++; report.errors.push({gone}); }
  // The menu itself, on the stages group.
  if (SHOTS) {
    await page.evaluate(() => { __mvp.menu(true); for (let i = 0; i < 5; i++) __mvp.debug.key('ArrowRight'); __mvp.debug.key('ArrowDown'); __mvp.settle(2); });
    await page.screenshot({path: join(outDir, '00-menu.png'), timeout: 180000});
    await page.evaluate(() => { __mvp.debug.key('ArrowLeft'); __mvp.debug.key('ArrowLeft'); __mvp.debug.key('ArrowLeft'); __mvp.debug.key('ArrowLeft'); __mvp.settle(1); });
    await page.screenshot({path: join(outDir, '00-menu-station.png'), timeout: 180000});
    await page.evaluate(() => __mvp.menu(false));
  }
  // Every shader is built before the first frame (ADR 0057): one more later, and the live picture stands still.
  const programs = () => page.evaluate(() => __mvp.view.renderer.info.programs.length);
  let built = await programs();
  let n = 0;
  for (const e of list) {
    n++;
    if (only && !only.has(e.id)) continue;
    const ts = Date.now();
    const warps0 = await page.evaluate(() => JSON.parse(__mvp.core.state()).warps);
    let res;
    try {
      const r = await page.evaluate((id) => { const x = __mvp.debug.click(id); return x ? {ok: true} : {ok: false}; }, e.id);
      if (!r.ok) throw new Error('the click did nothing');
      const menuOpen = await page.evaluate(() => __mvp.game.g.menuOpen);
      await page.evaluate(() => __mvp.advance(0.4));
      res = await page.evaluate(check, e.id);
      if (menuOpen) res.fails.push('the menu stayed open');
      const warps1 = await page.evaluate(() => JSON.parse(__mvp.core.state()).warps);
      if (warps1 !== warps0 + 1) res.fails.push(`warps ${warps0} → ${warps1}`);
      if (SHOTS) {
        await page.evaluate((k) => __mvp.settle(k), FRAMES);
        const now = await programs();
        if (now > built) res.fails.push(`${now - built} shaders were built after the warm-up`);
        built = now;
        await page.screenshot({path: join(outDir, `${String(n).padStart(2, '0')}-${e.id}.png`), timeout: 180000});
      }
      if (e.expect.scenario === 'risk') {
        const r2 = await page.evaluate((i0) => { const x = __mvp.runUntil(`JSON.parse(api.core.log()).interruptions.length > ${i0}`, 6); return {ok: x.ok, t: x.t}; }, res.interruptions);
        res.dropout_s = r2.t;
        if (!r2.ok) res.fails.push('no drop-out within 6 s');
        if (SHOTS) {
          await page.evaluate(() => { __mvp.advance(1.2); __mvp.settle(4); });
          await page.screenshot({path: join(outDir, `${String(n).padStart(2, '0')}-${e.id}-dropout.png`), timeout: 180000});
        }
      }
      res.ok = !res.fails.length;
    } catch (err) {
      res = {ok: false, fails: [String(err.message ?? err)]};
    }
    if (!res.ok) failed++;
    const line = {id: e.id, group: e.group, label: e.label, wall_s: +((Date.now() - ts) / 1000).toFixed(1), ...res};
    report.entries.push(line);
    console.log(`${res.ok ? 'ok  ' : 'FAIL'} ${e.id.padEnd(28)} ${res.fails.join('; ')} ${JSON.stringify({frame: res.frame, moved: res.moved, terminal: res.terminal, ship: res.shipMoved, visor: res.visor})}`);
  }
  // Route bots' rule: the old ?start= names still open.
  report.aliases = await page.evaluate(() => ['seat', 'station-deck', 'belt-pad', 'city-pad'].map((a) => ({alias: a, ok: !!__mvp.debug.jump(a)})));
  if (report.aliases.some((a) => !a.ok)) failed++;
} catch (err) {
  failed++;
  report.errors.push({fatal: String(err.stack ?? err)});
  console.log('ERROR', err.message);
} finally {
  report.failed = failed;
  report.wall_s = +((Date.now() - t0) / 1000).toFixed(1);
  await writeFile(join(outDir, 'jumps.json'), JSON.stringify(report, null, 1));
  console.log(failed ? `FAIL ${failed}` : `PASS ${report.entries.length} entries`);
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
}
