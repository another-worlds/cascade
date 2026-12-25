// The work bot of stages 2–5 (ТЗ 02, 04–07, 10): plays the professions end
// to end through window.__mvp with real input — walking, looking, keys, the
// mouse buttons and the wheel; the flight array in the seat comes from the
// same autopilot as stage 1 (src/game/autopilot.mjs). No warps by default:
// the chain starts where stage 1 ends, on foot in the city.
//
//   2 freight   city board → contract → crates on the lift → beam into the
//               cassette → F accept → quantum to the main station → beam onto
//               its lift → receipt
//   3 mining    quantum to the belt station → 8 km to the field → ping, scan,
//               green zone, fracture, collect → land in Ангар 1 → refinery:
//               unload, order, wait on world time, collect
//   4 craft     the bench: «Силовой блок» in four steps (hold E per part)
//   5 risk      contract D on the short line → loaded jump → interdiction,
//               hail, bolts, wear → escape past 12 km → jump again → deliver
//   4 repair    at the main station: diagnose, power off, the hatch: remove,
//               install the crafted block from storage, test
//
// It checks on every action: the core's money sum stays 0 (money is only
// moved), and every accepted action was done within its executor's reach
// (BODY-2: hands 2.5 m, beam 8 m, lift post 7 m, ship tools 120 m); and on
// every frame BODY-1 and WORLD-2 as stage 1 does.
//
// Usage: node tools/route-work.mjs BUILD_DIR OUT_DIR [--until=PHASE] [--shots=0]
// Debug starts (ADR 0038), each goes on to the end:
//   --from=mining  on Д1 beside the ship
//   --from=craft   at the bench with 90 kg of metal: the short way to the end
//   --from=risk    in the belt station's hangar; there is no crafted block, so
//                  nothing to install either: it ends with the delivery
// Writes OUT_DIR/*.png (1920 × 1080) and OUT_DIR/route-work.json.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {leaveHome} from './home-walk.mjs';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outDir] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (!build || !outDir) { console.error('usage: node tools/route-work.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
const SHOTS = opt.shots !== '0';
// The browser (Playwright, Chromium, the card or software): tools/browser.mjs.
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

const report = {started: new Date().toISOString(), steps: [], shots: [], checks: {}, pass: {}, errors: [], money: []};
const t0 = Date.now();
let page;
const ev = (fn, arg) => page.evaluate(fn, arg);
function log(name, data) {
  const line = {step: name, wall_s: +((Date.now() - t0) / 1000).toFixed(1), ...data};
  report.steps.push(line);
  console.log(JSON.stringify(line).slice(0, 400));
}
function fail(name, why) {
  report.errors.push({step: name, why});
  console.log('FAIL', name, why);
  throw new Error(`${name}: ${why}`);
}
async function shot(name, setup) {
  if (!SHOTS) return;
  if (setup) await ev(setup);
  const ts = Date.now();
  const stats = await ev(() => __mvp.settle(8));
  const file = join(outDir, `${String(report.shots.length + 1).padStart(2, '0')}-${name}.png`);
  const t1 = Date.now();
  await page.screenshot({path: file, timeout: 180000});
  console.log(`shot timing: settle ${((t1 - ts) / 1000).toFixed(1)} s, screenshot ${((Date.now() - t1) / 1000).toFixed(1)} s`);
  const st = await ev(() => { const s = __mvp.state(); return {visor: s.visor, frame: s.frame, mode: s.mode, t: s.t, money: s.money}; });
  report.shots.push({file, name, calls: stats.calls, ...st});
  console.log('shot', file, JSON.stringify(st.visor));
}
async function money(label) {
  const m = await ev(() => { const s = JSON.parse(__mvp.core.state()); return {wallet: s.wallet, sum: s.money_sum, t: +s.t.toFixed(1)}; });
  report.money.push({label, ...m});
  log('money', {label, ...m});
  if (m.sum !== 0) fail(label, `money sum ${m.sum}`);
  return m;
}
async function bot(fn, arg) {
  const r = await ev(([f, a]) => window.__bot[f](a), [fn, arg]);
  if (r && r.failed) fail(fn, r.failed);
  return r;
}
async function step(name, fn, arg) {
  const r = await bot(fn, arg);
  log(name, r ?? {});
  return r;
}
const phases = [];
const phase = (name, fn) => phases.push({name, fn});

// ---------------------------------------------------------------- the page side

/* eslint-disable no-undef */
function installBot() {
  const M = window.__mvp, G = M.game, g = G.g, W = M.work.W;
  const CELLS = [[-0.7, -1.875, 3.0], [0.7, -1.875, 3.0], [-0.7, -1.875, 4.25], [0.7, -1.875, 4.25], [-0.7, -1.875, 5.5], [0.7, -1.875, 5.5]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const dist = (a, b) => len(sub(a, b));
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const qrot = (q, v) => {
    const [w, x, y, z] = q; const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
  };
  const shipSys = (p) => add(G.ship.pos, qrot(G.ship.q, p));
  const shipLocalPt = (p) => G.shipLocal(p);
  const frame = (id) => (id === 'ship' ? g.shipFrame : g.frames[id]);
  const key = (code, hold = 0.08) => { M.input({[code]: true}); M.advance(hold); M.input({[code]: false}); M.advance(0.05); };
  const look = (p) => { M.lookAt(p); M.advance(0.05); };
  const st = () => JSON.parse(M.core.state());
  const walk = (pts, o = {}) => { M.autopilot.walk(pts, o); const r = M.runTask(o.max ?? 240); return r.status?.failed ? {failed: `walk: ${r.status.failed}`} : {t: r.t, at: g.body.pos.map((x) => +x.toFixed(2)), frame: g.frame.id}; };
  const term = (id) => M.work.terminals.byId[id];
  /** A point in front of a terminal's screen, in its place frame (x, z). */
  const before = (id, d = 0.95) => { const t = term(id); return [t.center[0] + t.n[0] * d, 0, t.center[2] + t.n[2] * d]; };
  const B = {
    walk: ([pts, o]) => walk(pts, o),
    toTerminal: ([id, d, via]) => walk([...(via ?? []), before(id, d ?? 0.95)], {tol: 0.12}),
    /** Look at the row whose text has `text` and press E (or LMB). */
    clickRow: ([id, text, btn]) => {
      const t = term(id);
      const rows = M.work.terminals.build(t).rows;
      const i = rows.findIndex((r) => r.text.includes(text));
      if (i < 0) return {failed: `no row "${text}" on ${id}: ${rows.map((r) => r.text).join(' | ')}`};
      look(M.work.terminals.rowPoint(id, i));
      const f = M.work.terminals.focus;
      if (!f || f.t.id !== id || f.row !== i) return {failed: `gaze not on row ${i} of ${id}: ${f ? f.t.id + ':' + f.row : 'none'}`};
      key(btn ?? 'KeyE');
      const after = st();
      return {row: rows[i].text, wallet: after.wallet, note: t.note || null};
    },
    rows: (id) => M.work.terminals.build(term(id)).rows.map((r) => r.text),
    look: (p) => { look(p); return {ok: true}; },
    lookShip: (p) => { look(shipSys(p)); return {ok: true}; },
    lookPlace: ([id, p]) => { look(frame(id).toSys(p)); return {ok: true}; },
    key: ([code, hold]) => { key(code, hold); return {ok: true, visor: M.state().visor}; },
    advance: (s) => { M.advance(s); return {t: +g.t.toFixed(1)}; },
    tool: () => { if (W.tool !== 'beam') key('Digit1'); return {tool: W.tool}; },
    /** The crates (or things) of a contract, with where they are. */
    things: (contract) => st().items.filter((i) => !contract || i.contract === contract).map((i) => ({id: i.id, name: i.name, loc: i.loc, pos: i.pos})),
    grab: (id) => {
      const it = st().items.find((i) => i.id === id);
      const p = M.work.items.itemPos(it);
      look(p);
      M.input({Mouse0: true}); M.advance(0.1);
      const h = M.work.items.held;
      if (h.id !== id) { M.input({Mouse0: false}); return {failed: `beam did not take ${id}: ${M.state().visor.join(' / ')} (d ${dist(p, G.eyeWorld()).toFixed(2)})`}; }
      return {held: id, d: +h.dist.toFixed(2)};
    },
    wheelTo: (d) => { const h = M.work.items.held; let n = 0; while (Math.abs(h.dist - d) > 0.2 && n < 40) { M.wheel(h.dist > d ? 1 : -1); n++; } M.advance(0.05); return {dist: +h.dist.toFixed(2)}; },
    /** Bring the held thing to a cell (or a point), wait for the snap, let go. */
    putCell: (cell) => {
      const p = shipSys(CELLS[cell]);
      const h = M.work.items.held;
      const eye = G.eyeWorld();
      B.wheelTo(dist(eye, p));
      look(p);
      M.advance(1.2);
      const snap = h.snap;
      M.input({Mouse0: false}); M.advance(0.15);
      const it = st().items.find((i) => i.loc?.at === 'cell' && i.loc.cell === cell);
      return snap === cell && it ? {cell, item: it.id} : {failed: `no lock in cell ${cell}: snap ${snap}, visor ${M.state().visor.join(' / ')}`};
    },
    putAt: (p) => {
      const h = M.work.items.held;
      B.wheelTo(dist(G.eyeWorld(), p));
      look(p);
      M.advance(1.2);
      const id = h.id;
      const miss = h.pos ? +dist(h.pos, p).toFixed(2) : null;
      M.input({Mouse0: false}); M.advance(0.15);
      const it = st().items.find((i) => i.id === id);
      const lr = W.lastRelease;
      return {item: id, miss, dist: +h.dist.toFixed(2), released: lr && {pos: frame(g.frame.id).toLocal(lr.pos).map((x) => +x.toFixed(2)), rest: lr.rest && frame(g.frame.id).toLocal(lr.rest).map((x) => +x.toFixed(2))}, loc: it ? it.loc : 'delivered', wallet: st().wallet};
    },
    shipSys: (p) => shipSys(p),
    placeSys: ([id, p]) => frame(id).toSys(p),
    shipLocal: (p) => shipLocalPt(p),
    termPos: (id) => { const t = term(id); return frame(t.place).toSys(t.pos); },
    termLocal: (id) => { const t = term(id); return {pos: t.pos, center: t.center, n: t.n, place: t.place}; },
    sit: () => { M.sit(); const r = M.runUntil('g.seated', 4); return r.ok ? {ok: true} : {failed: 'no seat'}; },
    stand: () => { key('KeyY'); const r = M.runUntil('!g.seated && !g.anim', 3); M.runUntil('api.view.ship.state.stair > 0.995', 8); return r.ok ? {ok: true} : {failed: 'did not stand'}; },
    state: () => { const s = st(); return {wallet: s.wallet, sum: s.money_sum, t: s.t, contracts: s.contracts.map((c) => `${c.id}:${c.status}:${c.loaded.length}/${c.delivered.length}`), parts: s.ship.parts.map((p) => `${p.key}:${p.health}${p.installed ? '' : '(снят)'}`), storage: s.ship.storage.used_g, cells: s.ship.cells}; },
    checks: () => {
      const L = W.log;
      const reachBad = L.filter((e) => e.ok && e.reach > 0 && e.d != null && e.d > e.reach + 0.01);
      const sumBad = L.filter((e) => e.money_sum !== 0);
      const c = g.checks;
      return {actions: L.length, accepted: L.filter((e) => e.ok).length, refused: L.filter((e) => !e.ok).map((e) => `${e.kind}: ${e.reason}`).slice(0, 30),
        reach_checked: L.filter((e) => e.ok && e.reach > 0 && e.d != null).length, reach_violations: reachBad, money_violations: sumBad.length,
        worst_reach: L.filter((e) => e.ok && e.reach > 0 && e.d != null).map((e) => ({kind: e.kind, d: e.d, reach: e.reach})).sort((a, b) => b.d / b.reach - a.d / a.reach).slice(0, 5),
        frames: c.frames, world2Body: c.world2Body, world2Ship: c.world2Ship, world2Log: c.log.filter((x) => x.ev.startsWith('world2')).slice(0, 12), refusedAfterExit: c.refusedAfterExit, warps: g.warps,
        body1: (() => { const cam = G.camera(); const e = G.eyeWorld(); return Math.hypot(cam.eye[0] - e[0], cam.eye[1] - e[1], cam.eye[2] - e[2]); })()};
    },
  };
  window.__bot = B;
  return true;
}

// ---------------------------------------------------------------- the route

// Paths (place-local x, z) from the stage 1 bot and the place data.
/** A way through the belt station's rooms: models/belt.json, `paths`. */
const beltWay = (name) => ev((n) => __mvp.places.belt_station.paths[n].map(([x, z]) => [x, 0, z]), name);
const SHIP_OUT = [
  {frame: 'ship', p: [0.68, 0, -4.3]}, {frame: 'ship', p: [0.4, 0, -0.45]}, {frame: 'ship', p: [-0.95, 0, -0.45]},
  {frame: 'ship', p: [-0.95, 0, -3.45]}, {frame: 'ship', p: [0.45, 0, -3.6]}, {frame: 'ship', p: [0.3, 0, -5.6]},
  {frame: 'ship', p: [0, 0, -6.6]}, {frame: 'ship', p: [0, 0, -8.0]}, {frame: 'ship', p: [0, 0, -9.6]},
];
const SHIP_IN = [
  {frame: 'ship', p: [0, 0, -9.6]}, {frame: 'ship', p: [0, 0, -7.2]}, {frame: 'ship', p: [0, 0, -6.6]},
  {frame: 'ship', p: [0.6, 0, -5.2]}, {frame: 'ship', p: [0.45, 0, -3.6]}, {frame: 'ship', p: [-0.95, 0, -3.45]}, {frame: 'ship', p: [-0.95, 0, -0.45]},
  {frame: 'ship', p: [0.4, 0, -0.45]}, {frame: 'ship', p: [0.68, 0, -4.3]}, {frame: 'ship', p: [0.68, 0, -4.62]},
];
// Round the ship from its bow to the stern (ship-local, on the pad), and back.
const BOW_TO_STERN = [{frame: 'ship', p: [-6.2, 0, -10.5]}, {frame: 'ship', p: [-6.4, 0, 10.8]}, {frame: 'ship', p: [0, 0, 13.4]}, {frame: 'ship', p: [0, 0, 10.3]}];
const STERN_TO_BOW = [{frame: 'ship', p: [-6.4, 0, 10.8]}, {frame: 'ship', p: [-6.2, 0, -10.5]}, {frame: 'ship', p: [0, 0, -10.2]}];
/** Behind the open cargo door one stands on its ramp: round to its end, then up. */
const STERN = [{frame: 'ship', p: [0, 0, 13.6]}, {frame: 'ship', p: [0, 0, 10.3]}];

async function quantum(name, dest, opts = {}) {
  await ev((d) => __mvp.autopilot.quantum(d), dest);
  const r1 = await ev(() => __mvp.runUntil('s.mode === 2', 60));
  log(name + '-engaged', r1);
  if (!r1.ok) fail(name, 'no spool: ' + JSON.stringify(await ev(() => [__mvp.autopilot.status(), __mvp.state().visor])));
  const r3 = await ev(() => __mvp.runUntil('s.mode === 4', 25));
  if (!r3.ok) fail(name, 'no travel');
  if (opts.travelShot) { await ev(() => __mvp.runUntil('s.progress > 0.3', 20, {dt: 1 / 120})); await shot(opts.travelShot); }
  const r4 = await ev(() => __mvp.runUntil('s.mode === 1', 80));
  log(name + '-out', r4);
  await ev(() => { __mvp.autopilot.stop(); __mvp.game.g.flight.fill(0); __mvp.game.g.flight[7] = 1; });
  return r4;
}
async function task(name, fn, max, arg) {
  await ev(fn, arg);
  const r = await ev((m) => __mvp.runTask(m), max);
  log(name, r);
  if (r.status?.failed) fail(name, r.status.failed);
  return r;
}
async function takeOffFromPad(place, upLocal, outLocal) {
  await task(`lift-${place}`, ([pl, p]) => { const f = __mvp.game.g.frames[pl]; __mvp.autopilot.fly(f.toSys(p), {face: f.dirToSys([0, 0, -1]), up: f.dirToSys([0, 1, 0]), speed: 40, tol: 3, stopSpeed: 3, strafe: true}); }, 90, [place, upLocal]);
  if (outLocal) await task(`out-${place}`, ([pl, p]) => { const f = __mvp.game.g.frames[pl]; __mvp.autopilot.fly(f.toSys(p), {face: 'target', up: f.dirToSys([0, 1, 0]), speed: 150, tol: 40, stopSpeed: 15}); }, 120, [place, outLocal]);
}
async function landStation() {
  await task('face-station', () => { const f = __mvp.game.g.frames.station; const S = __mvp.game.ship; const to = f.toSys([0, -40, -500]); __mvp.autopilot.point([to[0] - S.pos[0], to[1] - S.pos[1], to[2] - S.pos[2]], {up: f.dirToSys([0, 1, 0]), tol: 3, hold: 0.3}); }, 30);
  await task('approach-station', () => { const f = __mvp.game.g.frames.station; __mvp.autopilot.fly(f.toSys([0, 120, 260]), {face: 'target', up: f.dirToSys([0, 1, 0]), speed: 220, tol: 25, stopSpeed: 6}); }, 200);
  await task('land-D1', () => __mvp.autopilot.land('station', 'station_pad_1', {hover: 20}), 200);
  const r = await ev(() => __mvp.runUntil('s.mode === 0', 5));
  if (!r.ok) fail('land-D1', 'not landed');
}
async function landBelt() {
  // Into Ангар 1 through its gate (12 m high, on the +z side), low and slow.
  await task('belt-face', () => { const f = __mvp.game.g.frames.belt_station; const S = __mvp.game.ship; const to = f.toSys([-380, 0, 131]); __mvp.autopilot.point([to[0] - S.pos[0], to[1] - S.pos[1], to[2] - S.pos[2]], {up: f.dirToSys([0, 1, 0]), tol: 3, hold: 0.3}); }, 30);
  await task('belt-approach', () => { const f = __mvp.game.g.frames.belt_station; __mvp.autopilot.fly(f.toSys([-380, 60, 420]), {face: 'target', up: f.dirToSys([0, 1, 0]), speed: 220, tol: 30, stopSpeed: 6}); }, 300);
  await task('belt-gate', () => { const f = __mvp.game.g.frames.belt_station; __mvp.autopilot.fly(f.toSys([-380, 6, 200]), {face: f.dirToSys([0, 0, -1]), up: f.dirToSys([0, 1, 0]), speed: 40, tol: 2, stopSpeed: 1.5, strafe: true}); }, 120);
  await task('belt-in', () => { const f = __mvp.game.g.frames.belt_station; __mvp.autopilot.fly(f.toSys([-380, 6, 131]), {face: f.dirToSys([0, 0, -1]), up: f.dirToSys([0, 1, 0]), speed: 12, tol: 1, stopSpeed: 0.8, strafe: true}); }, 120);
  await task('land-hangar-1', () => __mvp.autopilot.land('belt_station', 'belt_pad_1', {hover: 2.5, speed: 10}), 120);
  const r = await ev(() => __mvp.runUntil('s.mode === 0', 6));
  if (!r.ok) fail('land-hangar-1', 'not landed');
}
async function leaveBelt() {
  await task('belt-up', () => { const f = __mvp.game.g.frames.belt_station; __mvp.autopilot.fly(f.toSys([-380, 6, 131]), {face: f.dirToSys([0, 0, 1]), up: f.dirToSys([0, 1, 0]), speed: 6, tol: 0.8, stopSpeed: 0.8, strafe: true}); }, 60);
  await task('belt-out', () => { const f = __mvp.game.g.frames.belt_station; __mvp.autopilot.fly(f.toSys([-380, 6, 220]), {face: f.dirToSys([0, 0, 1]), up: f.dirToSys([0, 1, 0]), speed: 40, tol: 4, stopSpeed: 4, strafe: true}); }, 90);
  await task('belt-clear', () => { const f = __mvp.game.g.frames.belt_station; __mvp.autopilot.fly(f.toSys([-380, 900, 2400]), {face: 'target', up: f.dirToSys([0, 1, 0]), speed: 220, tol: 60, stopSpeed: 20}); }, 120);
}
/** Load contract crates from a lift into cells: grab from the plate edge, walk to the stern, lock. */
async function loadCrates(contract, liftEdge, cells, viaToStern = []) {
  const crates = (await bot('things', contract)).filter((x) => x.loc.at === 'place');
  for (let k = 0; k < crates.length; k++) {
    const c = crates[k];
    await step(`to-lift-${c.id}`, 'walk', [[...(k ? viaToStern : []), liftEdge], {tol: 0.2}]); // off the ramp first, not through the hold
    await step(`grab-${c.id}`, 'grab', c.id);
    await step(`carry-short-${c.id}`, 'wheelTo', 2.4);
    if (k === 0) await shot('freight-crate-in-beam', () => __mvp.advance(0.3));
    await step(`carry-${c.id}`, 'walk', [[...viaToStern, ...STERN], {tol: 0.15}]);
    if (k === 0) await shot('freight-beam-at-the-hold', () => { const b = window.__bot; b.lookShip([0, -1.9, 4.5]); __mvp.advance(0.4); });
    await step(`lock-${c.id}`, 'putCell', cells[k]);
  }
}

phase('freight', async () => {
  await shot('city-start');
  // The day starts in the apartment (showcase, 22.12): coffee, the lift down.
  if (!opt.from) {
    await leaveHome({
      ev, log, fail, shot,
      walk: (name, pts, o) => step(name, 'walk', [pts, o]),
      until: async (name, expr, max) => { const r = await ev(([e, m]) => __mvp.runUntil(e, m), [expr, max]); log(name, r); if (!r.ok) fail(name, `not reached in ${max} s: ${expr}`); return r; },
    });
  }
  // The wristband's map (Alex, 2026-12-22): Tab, page 3, the wheel to
  // «Контракты», E — the guide signs point there; walking up clears it.
  const map = await ev(() => {
    const m = __mvp;
    m.input({Tab: true}); m.input({Tab: false});
    m.input({Digit3: true}); m.input({Digit3: false});
    m.advance(0.3);
    let n = 0;
    while (m.nav.st.list[m.nav.st.sel]?.id !== 'city_contracts' && n++ < 30) m.wheel(1);
    m.input({KeyE: true}); m.input({KeyE: false});
    m.advance(0.3);
    const r = {target: m.nav.target?.id ?? null, signs: m.nav.signs().map((x) => x.text)};
    m.input({Tab: true}); m.input({Tab: false});
    m.advance(0.6);
    return r;
  });
  log('map-target', map);
  if (map.target !== 'city_contracts' || !map.signs.some((t) => t.includes('Контракты'))) fail('map', JSON.stringify(map));
  // To the contract board in Терминал 1 through the port's rooms, then close to its screen.
  const way = await ev(() => __mvp.places.city.walk.points.map(([x, z]) => [x, 0, z]));
  const hall = way.findIndex(([x]) => x < -60);
  await step('walk-to-board', 'walk', [[...way.slice(0, hall), [-59.75, 0, -14.4]], {tol: 0.3}]);
  await step('stand-at-board', 'toTerminal', ['city_contracts', 0.9]);
  const arrived = await ev(() => ({target: __mvp.nav.target?.id ?? null, signs: __mvp.nav.signs().length}));
  report.checks.map = {...map, arrived_clears: arrived.target === null && arrived.signs === 0};
  log('map-arrived', arrived);
  const rows = await bot('rows', 'city_contracts');
  log('board-rows', {rows});
  await step('open-contract', 'clickRow', ['city_contracts', '→ Главная станция']);
  await shot('freight-contract-board', () => { const b = window.__bot; const t = __mvp.work.terminals.byId.city_contracts; b.look(__mvp.work.terminals.pointOn(t, 320, 200)); __mvp.advance(0.1); });
  await step('accept-contract', 'clickRow', ['city_contracts', 'Принять контракт']);
  await money('contract accepted');
  await shot('wristband-task', () => { __mvp.wrist(true); __mvp.input({Digit1: true}); __mvp.input({Digit1: false}); __mvp.look(200, -8); __mvp.advance(0.7); });
  await ev(() => { __mvp.wrist(false); __mvp.advance(0.6); });
  // To the ship: the cargo door's button at the stern, the multitool, the lift.
  await step('walk-to-pad', 'walk', [[[-62, 0, -16.5], ...way.slice(hall), [-126, 0, -12], {frame: 'ship', p: [-6.2, 0, -10.5]}, {frame: 'ship', p: [-6.4, 0, 10.8]}, {frame: 'ship', p: [1.9, 0, 10.2]}], {tol: 0.2}]);
  await step('look-cargo-button', 'lookShip', [1.92, -1.95, 8.88]);
  await step('open-cargo-door', 'key', ['KeyE']);
  await ev(() => __mvp.advance(2.6));
  await step('multitool', 'tool');
  await ev(() => __mvp.advance(1.5));
  await shot('freight-crates-on-lift', () => { const b = window.__bot; b.lookPlace(['city', [-119, 20.6, 11]]); __mvp.advance(0.1); });
  const c2 = await ev(() => JSON.parse(__mvp.core.state()).contracts.find((c) => c.from === 'city').id);
  await loadCrates(c2, {frame: 'city', p: [-124.2, 0, 11]}, [0, 1], [{frame: 'ship', p: [6.6, 0, 11.2]}]);
  await shot('freight-crates-locked', () => { const b = window.__bot; b.lookShip([0, -1.9, 4.2]); __mvp.advance(0.2); });
  await step('to-button', 'walk', [[{frame: 'ship', p: [1.9, 0, 10.2]}], {tol: 0.15}]);
  await step('close-door', 'lookShip', [1.92, -1.95, 8.88]);
  await step('close-cargo-door', 'key', ['KeyE']);
  await step('tool-away', 'key', ['Digit1']);
  // Round to the stair, in, the seat; F accepts the hold (the loading is paid).
  await step('to-stair', 'walk', [[...STERN_TO_BOW, ...SHIP_IN], {tol: 0.12}]);
  await step('sit', 'sit');
  await ev(() => __mvp.runUntil('api.view.ship.state.stair < 0.005', 6));
  await shot('freight-accept-hold-mfd', () => { __mvp.game.g.head.pitch = -0.2; __mvp.game.g.keys.add('KeyZ'); __mvp.advance(0.05); __mvp.game.g.keys.delete('KeyZ'); });
  await step('accept-hold', 'key', ['KeyF']);
  await money('hold accepted');
  // Fly: straight up off the pad, the stage 1 climb, quantum to the main station, land on Д1.
  await takeOffFromPad('city', [-136, 90, 0]);
  await task('climb', () => { const f = __mvp.game.g.frames.city; __mvp.autopilot.fly(f.toSys([-136, 2500, 600]), {face: f.dirToSys([0, 1, -0.4]), up: f.dirToSys([0, 0.4, 1]), speed: 220, boost: true, tol: 80, stopSpeed: 20, strafe: true}); }, 200);
  await task('climb-4km', () => { const f = __mvp.game.g.frames.city; const S = __mvp.game.ship; const h = f.toLocal(S.pos); __mvp.autopilot.fly(f.toSys([h[0], 4300, h[2]]), {face: f.dirToSys([0, 1, -0.4]), up: f.dirToSys([0, 0.4, 1]), speed: 200, boost: true, tol: 60, stopSpeed: 15, strafe: true}); }, 120);
  await quantum('qt-station', 'station');
  await landStation();
  // Out, round to the stern, the crates onto the station's lift: the receipt pays.
  await step('stand', 'stand');
  await step('out', 'walk', [[...SHIP_OUT, ...BOW_TO_STERN.slice(0, 2), {frame: 'ship', p: [1.9, 0, 10.2]}], {tol: 0.15}]);
  await step('look-cargo-button-2', 'lookShip', [1.92, -1.95, 8.88]);
  await step('open-cargo-door-2', 'key', ['KeyE']);
  await ev(() => __mvp.advance(2.6));
  await step('multitool-2', 'tool');
  const mine = (await bot('things', c2)).filter((x) => x.loc.at === 'cell');
  for (let k = 0; k < mine.length; k++) {
    await step(`to-stern-${k}`, 'walk', [STERN, {tol: 0.15}]);
    await step(`grab-out-${k}`, 'grab', mine[k].id);
    await step(`short-${k}`, 'wheelTo', 2.4);
    await step(`carry-to-lift-${k}`, 'walk', [[{frame: 'station', p: [8, 0, 11]}, {frame: 'station', p: [13.4, 0, 10]}], {tol: 0.2}]);
    const drop = await bot('placeSys', ['station', [18 + (k ? 0.7 : -0.7), 0.7, 10]]);
    const r = await step(`drop-on-lift-${k}`, 'putAt', drop);
    if (r.loc !== 'delivered' && r.loc?.at !== 'delivered') log('not-delivered', r);
  }
  await money('delivered');
  await step('tool-away-2', 'key', ['Digit1']);
  await shot('freight-payment-wristband', () => { __mvp.wrist(true); __mvp.game.g.keys.clear(); __mvp.input({Digit2: true}); __mvp.input({Digit2: false}); window.__bot.lookPlace(['station', [18, 1.2, 10]]); __mvp.advance(0.7); });
  await ev(() => { __mvp.wrist(false); __mvp.advance(0.6); });
  const s = await bot('state');
  log('after-freight', s);
  if (!s.contracts.some((c) => c.startsWith(`${c2}:done`))) fail('freight', `contract not done: ${s.contracts}`);
});

phase('mining', async () => {
  // Back in through the bow, take off, jump to the belt station.
  const front = await ev(() => __mvp.game.shipLocal(__mvp.game.eyeWorld())[2] < 0);
  await step('back-in', 'walk', [front ? SHIP_IN : [{frame: 'station', p: [8, 0, 12]}, ...STERN_TO_BOW, ...SHIP_IN], {tol: 0.12}]);
  await step('sit-2', 'sit');
  await ev(() => __mvp.runUntil('api.view.ship.state.stair < 0.005', 6));
  await takeOffFromPad('station', [0, 400, 0], [0, 2600, 400]);
  await quantum('qt-belt', 'belt_station');
  await shot('wristband-map', () => { __mvp.wrist(true); __mvp.input({Digit3: true}); __mvp.input({Digit3: false}); __mvp.advance(0.7); });
  await ev(() => { __mvp.wrist(false); __mvp.advance(0.6); });
  // Mining mode, ping, to the nearest field rock (8 km).
  await step('mining-mode', 'key', ['KeyM']);
  await step('ping', 'key', ['KeyR']);
  const field = await ev(() => { const M = __mvp.work.mining.M; return M.pinged.filter((r) => r.id.startsWith('field_')).map((r) => ({id: r.id, kind: r.kind, center: r.center, radius: r.radius, d: Math.round(r.distance)})); });
  log('pinged-field', {field});
  if (!field.length) fail('ping', 'no field rocks');
  await shot('mining-ping-radar', () => { __mvp.game.g.head.pitch = -0.12; __mvp.game.g.keys.add('KeyZ'); __mvp.advance(0.05); __mvp.game.g.keys.delete('KeyZ'); });
  const ore = field.find((r) => r.kind === 'ore');
  const ice = field.find((r) => r.kind === 'ice');
  for (const [k, rock] of [[0, ore], [1, ice]]) {
    await task(`to-${rock.id}`, ([c, r]) => { const S = __mvp.game.ship; const d = [c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]]; const L = Math.hypot(...d); const stop = r + 55; __mvp.autopilot.fly([c[0] - d[0] / L * stop, c[1] - d[1] / L * stop, c[2] - d[2] / L * stop], {face: 'target', speed: 220, tol: 6, stopSpeed: 1.5}); }, 200, [rock.center, rock.radius]);
    await task(`face-${rock.id}`, (c) => { const S = __mvp.game.ship; __mvp.autopilot.point([c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]], {tol: 0.8, hold: 0.3}); }, 30, rock.center);
    // Scan: the nose on the rock for 2 s (the autopilot keeps it there).
    await ev((c) => { const S = __mvp.game.ship; __mvp.autopilot.point([c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]], {tol: 0.5, hold: 1e9, timeout: 1e9}); }, rock.center);
    const sc = await ev((id) => __mvp.runUntil(`api.work.mining.M.rocks.find((r) => r.id === '${id}')?.scanned`, 6), rock.id);
    log(`scan-${rock.id}`, sc);
    if (!sc.ok) fail('scan', `${rock.id} not scanned`);
    // Fire: LMB held; the wheel's power steered toward the middle of the green zone.
    await ev(() => {
      const W = __mvp.work.W;
      W.autoLaser = (S) => { const e = S.laserEnergy; const base = 0.36; return Math.max(0.05, Math.min(1, e < 40 ? 0.75 : base + (55 - e) * 0.02)); };
      __mvp.input({Mouse0: true});
    });
    const g1 = await ev(() => __mvp.runUntil('s.laserGreen > 1.6', 30));
    log(`green-${rock.id}`, g1);
    if (k === 0) await shot('mining-laser-green-zone');
    const fr = await ev((id) => __mvp.runUntil(`api.work.mining.M.rocks.find((r) => r.id === '${id}')?.state !== 'intact'`, 30), rock.id);
    await ev(() => { __mvp.input({Mouse0: false}); __mvp.work.W.autoLaser = null; });
    const stt = await ev((id) => __mvp.work.mining.M.rocks.find((r) => r.id === id)?.state, rock.id);
    log(`fracture-${rock.id}`, {...fr, state: stt});
    if (stt !== 'fractured') fail('fracture', `${rock.id} is ${stt}`);
    if (k === 0) await shot('mining-fracture', () => __mvp.advance(0.4));
    // Collect from the biggest fragment: nose on it, hold G.
    const frag = await ev((id) => { const r = __mvp.work.mining.M.rocks.find((x) => x.id === id); const f = [...r.fragments].sort((a, b) => b.mass_g - a.mass_g)[0]; return {id: f.id, center: f.center, radius: f.radius}; }, rock.id);
    await task(`near-frag-${k}`, ([c, r]) => { const S = __mvp.game.ship; const d = [c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]]; const L = Math.hypot(...d); const stop = r + 40; __mvp.autopilot.fly([c[0] - d[0] / L * stop, c[1] - d[1] / L * stop, c[2] - d[2] / L * stop], {face: 'target', speed: 30, tol: 4, stopSpeed: 1}); }, 60, [frag.center, frag.radius]);
    await ev((c) => { const S = __mvp.game.ship; __mvp.autopilot.point([c[0] - S.pos[0], c[1] - S.pos[1], c[2] - S.pos[2]], {tol: 0.5, hold: 1e9, timeout: 1e9}); }, frag.center);
    await ev(() => __mvp.advance(1.5));
    await ev(() => __mvp.input({KeyG: true}));
    const want = k === 0 ? 400_000 : 700_000;
    const col = await ev((w) => __mvp.runUntil(`s.storage >= ${w}`, 30), want);
    if (k === 1) await shot('mining-collect-tractor');
    await ev(() => { __mvp.input({KeyG: false}); __mvp.advance(0.2); __mvp.autopilot.stop(); });
    log(`collected-${k}`, {...col, kg: await ev(() => Math.round(__mvp.game.ship.storage / 1000))});
    if (!col.ok) fail('collect', 'storage did not fill');
  }
  await step('mining-off', 'key', ['KeyM']);
  // Back to the station: into Ангар 1.
  await landBelt();
  await step('stand-belt', 'stand');
  await step('out-belt', 'walk', [[...SHIP_OUT, {frame: 'belt_station', p: [-386, 0, 119]}, [-396, 0, 119], ...await beltWay('refinery')], {tol: 0.25}]);
  await step('at-refinery', 'toTerminal', ['belt_refinery', 0.9]);
  await step('unload', 'clickRow', ['belt_refinery', 'Разгрузить']);
  await money('unloaded');
  await step('order-ore', 'clickRow', ['belt_refinery', 'руда']);
  await shot('refinery-order', () => { const t = __mvp.work.terminals.byId.belt_refinery; window.__bot.look(__mvp.work.terminals.pointOn(t, 320, 200)); __mvp.advance(0.1); });
  await step('order-ore-fast', 'clickRow', ['belt_refinery', 'Быстро']);
  await step('order-ice', 'clickRow', ['belt_refinery', 'лёд']);
  await step('order-ice-water', 'clickRow', ['belt_refinery', 'Вода']);
  await money('refinery ordered');
  await shot('refinery-jobs', () => { const t = __mvp.work.terminals.byId.belt_refinery; window.__bot.look(__mvp.work.terminals.pointOn(t, 320, 200)); __mvp.advance(0.1); });
  // The jobs run on world time (60 s and 90 s on two machines).
  await ev(() => __mvp.advance(92));
  await step('collect-metal', 'clickRow', ['belt_refinery', 'Забрать: Металл']);
  await step('collect-water', 'clickRow', ['belt_refinery', 'Забрать: Вода']);
  await money('refinery collected');
  log('after-mining', await bot('state'));
});

phase('craft', async () => {
  if (opt.from !== 'craft') await step('to-bench', 'walk', [await beltWay('bench'), {tol: 0.25}]); // a debug start stands there
  await step('at-bench', 'toTerminal', ['belt_bench', 0.95]);
  await step('craft-start', 'clickRow', ['belt_bench', 'Силовой блок']);
  await money('craft started');
  const cradle = await ev(() => { const b = __mvp.work.benches.find((x) => x.place === 'belt_station'); return b.bench.cradle; });
  await step('to-cradle', 'walk', [[[cradle[0], 0, cradle[2] - 0.85]], {tol: 0.1}]);
  for (let i = 0; i < 4; i++) {
    await step(`look-cradle-${i}`, 'lookPlace', ['belt_station', cradle]);
    if (i === 1) await shot('bench-step-holder', () => __mvp.advance(0.1));
    await ev(() => __mvp.input({KeyE: true}));
    if (i === 1) await shot('bench-step-placing', () => __mvp.advance(0.7));
    await ev(() => __mvp.advance(1.4));
    await ev(() => { __mvp.input({KeyE: false}); __mvp.advance(0.2); });
  }
  const s = await ev(() => JSON.parse(__mvp.core.state()).jobs.bench);
  log('crafts', {crafts: s});
  if (!s.some((c) => c.done && c.recipe === 'power_block')) fail('craft', 'no power block');
  await shot('bench-done', () => { window.__bot.lookPlace(['belt_station', __mvp.work.benches.find((x) => x.place === 'belt_station').bench.cradle]); __mvp.advance(0.1); });
  await money('crafted');
});

phase('risk', async () => {
  // Contract D: the short line to the main station (more pay; pirates seen).
  const board = await beltWay('board');
  // The way begins at the bench; a debug start (--from=risk) stands in the hangar behind the wall.
  await step('to-belt-board', 'walk', [opt.from === 'risk' ? [[-386, 0, 119], [-396, 0, 119], ...board.slice(3)] : board, {tol: 0.3}]);
  await step('at-belt-board', 'toTerminal', ['belt_contracts', 0.9]);
  await step('open-c4', 'clickRow', ['belt_contracts', '→ Главная станция']);
  await step('accept-c4', 'clickRow', ['belt_contracts', 'Принять контракт']);
  await money('c4 accepted');
  const c4 = await ev(() => JSON.parse(__mvp.core.state()).contracts.find((c) => c.from === 'belt_station' && c.to === 'station').id);
  // Load: the lift by Ангар 1, the stern of the ship.
  await step('walk-to-hangar', 'walk', [[...await beltWay('hangar'), [-396, 0, 119], [-366, 0, 119], [-364.6, 0, 124]], {tol: 0.25}]);
  await step('multitool-3', 'tool');
  await step('to-stern-door', 'walk', [[{frame: 'ship', p: [6.6, 0, 11.2]}, {frame: 'ship', p: [1.9, 0, 10.2]}], {tol: 0.2}]);
  await step('look-cargo-button-3', 'lookShip', [1.92, -1.95, 8.88]);
  await step('open-cargo-door-3', 'key', ['KeyE']);
  await ev(() => __mvp.advance(2.6));
  await loadCrates(c4, {frame: 'belt_station', p: [-364.6, 0, 124]}, [0, 1], [{frame: 'ship', p: [6.6, 0, 11.2]}]);
  // The crafted block goes too: up the lift from the post, into cell В1.
  const post = await bot('termLocal', 'belt_cargo');
  log('belt-cargo-post', post);
  await step('to-lift-post', 'walk', [[{frame: 'ship', p: [6.6, 0, 11.2]}, [-366, 0, 118]], {tol: 0.25}]);
  await step('at-lift-post', 'toTerminal', ['belt_cargo', 0.9]);
  if (opt.from !== 'risk') {
    await step('lift-up-block', 'clickRow', ['belt_cargo', 'Поднять: Силовой']);
    const block = (await bot('things')).find((x) => x.name.startsWith('Силовой') && x.loc.at === 'place');
    if (!block) fail('lift-up', 'no block on the plate');
    await step('to-plate', 'walk', [[[-364.6, 0, 124]], {tol: 0.2}]);
    await ev(() => __mvp.advance(1));
    await step('grab-block', 'grab', block.id);
    await step('short-block', 'wheelTo', 2.4);
    await step('carry-block', 'walk', [[{frame: 'ship', p: [6.6, 0, 11.2]}, ...STERN], {tol: 0.15}]);
    await step('lock-block', 'putCell', 4);
  } else await step('from-lift-post', 'walk', [[[-366, 0, 118], {frame: 'ship', p: [6.6, 0, 11.2]}], {tol: 0.2}]);
  await step('to-button-3', 'walk', [[{frame: 'ship', p: [1.9, 0, 10.2]}], {tol: 0.15}]);
  await step('close-door-3', 'lookShip', [1.92, -1.95, 8.88]);
  await step('close-cargo-door-3', 'key', ['KeyE']);
  await step('tool-away-3', 'key', ['Digit1']);
  await step('to-stair-3', 'walk', [[...STERN_TO_BOW, ...SHIP_IN], {tol: 0.12}]);
  await step('sit-3', 'sit');
  await ev(() => __mvp.runUntil('api.view.ship.state.stair < 0.005', 6));
  await step('accept-hold-3', 'key', ['KeyF']);
  await money('c4 loaded');
  await leaveBelt();
  // The loaded jump on the short line: the interdictor waits.
  await ev(() => __mvp.autopilot.quantum('station'));
  const r1 = await ev(() => __mvp.runUntil('s.mode === 4', 60));
  if (!r1.ok) fail('qt-short', 'no travel: ' + JSON.stringify(await ev(() => __mvp.state().visor)));
  const r2 = await ev(() => __mvp.runUntil('s.mode !== 4', 60));
  await ev(() => { __mvp.autopilot.stop(); __mvp.game.g.flight.fill(0); __mvp.game.g.flight[7] = 1; });
  const caught = await ev(() => ({inter: JSON.parse(__mvp.core.log()).interruptions, pirates: JSON.parse(__mvp.core.pirates()).pirates.map((p) => ({state: p.state, d: Math.round(p.distance_m), emitter: Math.round(p.emitter_m)}))}));
  log('interdicted', {...r2, ...caught});
  if (!caught.inter.length) fail('risk', 'no interdiction');
  report.checks.interdiction = caught;
  // Look at the pirate (free look), then the hail on the right MFD.
  await ev(() => __mvp.advance(1.0));
  await shot('risk-dropout-visor');
  await ev(() => __mvp.advance(3.4));
  await shot('risk-dropout-pirate', () => { const p = JSON.parse(__mvp.core.pirates()).pirates[0]; __mvp.game.g.keys.add('KeyZ'); __mvp.lookAt(p.pos); __mvp.advance(0.03); __mvp.lookAt(p.pos); });
  await ev(() => { __mvp.game.g.keys.delete('KeyZ'); __mvp.advance(0.2); });
  await shot('risk-hail-mfd', () => { __mvp.game.g.keys.add('KeyZ'); const g = __mvp.game.g; g.head.yaw = -0.5; g.head.pitch = -0.33; __mvp.advance(0.03); g.head.yaw = -0.5; g.head.pitch = -0.33; });
  await ev(() => { __mvp.game.g.keys.delete('KeyZ'); });
  // The contact marker on the canopy: the nose toward the pirate, the head a little aside.
  await shot('risk-contact-marker', () => {
    const p = JSON.parse(__mvp.core.pirates()).pirates[0]; const S = __mvp.game.ship;
    __mvp.autopilot.point([p.pos[0] - S.pos[0], p.pos[1] - S.pos[1], p.pos[2] - S.pos[2]], {tol: 1.5, hold: 0.2});
    __mvp.runTask(8); __mvp.autopilot.stop(); const g = __mvp.game.g; g.flight.fill(0); g.flight[7] = 1;
    g.keys.add('KeyZ'); g.head.yaw = 0.12; g.head.pitch = -0.05; __mvp.advance(0.03); g.head.yaw = 0.12; g.head.pitch = -0.05;
  });
  report.checks.contact_marker = await ev(() => __mvp.work.W.pirates.contact);
  await ev(() => { __mvp.game.g.keys.delete('KeyZ'); });
  // It fires: hold still a little (hits), then run: away from the emitter past 12 km.
  await ev(() => __mvp.runUntil('JSON.parse(api.core.pirates()).pirates[0].hits >= 6', 40));
  await shot('risk-under-fire-zoom', () => { const p = JSON.parse(__mvp.core.pirates()).pirates[0]; const g = __mvp.game.g; g.keys.add('KeyZ'); g.keys.add('Mouse2'); for (let i = 0; i < 40; i++) { __mvp.lookAt(p.pos); __mvp.advance(1 / 60); } __mvp.lookAt(p.pos); });
  await ev(() => { const g = __mvp.game.g; g.keys.delete('KeyZ'); g.keys.delete('Mouse2'); __mvp.advance(0.5); });
  const hit = await ev(() => ({pirate: JSON.parse(__mvp.core.pirates()).pirates[0], parts: JSON.parse(__mvp.core.state()).ship.parts.map((p) => `${p.key}:${p.health}`)}));
  log('hits', {shots: hit.pirate.shots, hits: hit.pirate.hits, parts: hit.parts});
  await shot('risk-symptom-left-mfd', () => { const g = __mvp.game.g; g.keys.add('KeyZ'); g.head.yaw = 0.45; g.head.pitch = -0.3; __mvp.advance(0.03); g.head.yaw = 0.45; g.head.pitch = -0.3; });
  await ev(() => __mvp.game.g.keys.delete('KeyZ'));
  const away = await ev(() => { const p = JSON.parse(__mvp.core.pirates()).pirates[0]; const S = __mvp.game.ship; const d = [S.pos[0] - p.home[0], S.pos[1] - p.home[1], S.pos[2] - p.home[2]]; const L = Math.hypot(...d); return [p.home[0] + d[0] / L * 14_500, p.home[1] + d[1] / L * 14_500, p.home[2] + d[2] / L * 14_500]; });
  await task('escape', (p) => __mvp.autopilot.fly(p, {face: 'target', speed: 1200, boost: true, brake: 10, tol: 300, stopSpeed: 60}), 200, away);
  const esc = await ev(() => { const p = JSON.parse(__mvp.core.pirates()).pirates[0]; return {emitter_km: +(p.emitter_m / 1000).toFixed(1), state: p.state, hits: p.hits, shots: p.shots}; });
  log('escaped', esc);
  report.checks.escape = esc;
  await shot('risk-escape', () => { __mvp.game.g.head.pitch = -0.42; __mvp.game.g.keys.add('KeyZ'); __mvp.advance(0.05); __mvp.game.g.keys.delete('KeyZ'); });
  await quantum('qt-station-again', 'station');
  await landStation();
  await money('arrived after the fight');
  // Deliver D crates; the block goes down into the station's storage.
  await step('stand-5', 'stand');
  await step('out-5', 'walk', [[...SHIP_OUT, ...BOW_TO_STERN.slice(0, 2), {frame: 'ship', p: [1.9, 0, 10.2]}], {tol: 0.15}]);
  await step('look-cargo-button-5', 'lookShip', [1.92, -1.95, 8.88]);
  await step('open-cargo-door-5', 'key', ['KeyE']);
  await ev(() => __mvp.advance(2.6));
  await step('multitool-5', 'tool');
  const inCells = (await bot('things')).filter((x) => x.loc.at === 'cell');
  for (let k = 0; k < inCells.length; k++) {
    await step(`to-stern-5-${k}`, 'walk', [STERN, {tol: 0.15}]);
    await step(`grab-5-${k}`, 'grab', inCells[k].id);
    await step(`short-5-${k}`, 'wheelTo', 2.4);
    await step(`carry-5-${k}`, 'walk', [[{frame: 'station', p: [8, 0, 11]}, {frame: 'station', p: [13.4, 0, 10]}], {tol: 0.2}]);
    const drop = await bot('placeSys', ['station', [18 + [-0.7, 0.7, 0][k], 0.7, 10 + [0, 0, -0.9][k]]]);
    await step(`drop-5-${k}`, 'putAt', drop);
  }
  await step('tool-away-5', 'key', ['Digit1']);
  await step('to-station-post', 'toTerminal', ['station_cargo', 0.9]);
  if (opt.from !== 'risk') await step('lift-down-block', 'clickRow', ['station_cargo', 'На склад']);
  await money('delivered after the fight');
  log('after-risk', await bot('state'));
});

phase('repair', async () => {
  if (opt.from === 'risk') { log('repair', {skipped: 'no crafted block after this debug start'}); return; }
  // The left MFD's symptom first (from the seat), then the repair shop: the way there is models/dock.json, `paths`.
  const toRepair = await ev(() => __mvp.places.station.paths.repair.map(([x, z]) => [x, 0, z]));
  await step('walk-to-repair', 'walk', [[[9, 0, 4], [8, 0, -14], ...toRepair], {tol: 0.3}]);
  await step('at-repair', 'toTerminal', ['station_repair_shop', 0.9]);
  await step('diagnose', 'clickRow', ['station_repair_shop', 'Диагностика']);
  await shot('repair-diagnosis', () => { const t = __mvp.work.terminals.byId.station_repair_shop; window.__bot.look(__mvp.work.terminals.pointOn(t, 320, 200)); __mvp.advance(0.1); });
  await step('diag-back', 'clickRow', ['station_repair_shop', 'Назад']);
  await step('power-off', 'clickRow', ['station_repair_shop', 'Выключить питание']);
  await money('diagnosed');
  // To the hatch on the starboard pod; hold E: the block out; hold E: the crafted one in; E: test.
  await step('to-hatch', 'walk', [[...toRepair.toReversed(), {frame: 'ship', p: [6.6, 0, -9]}, {frame: 'ship', p: [6.0, 0, 1.0]}], {tol: 0.2}]);
  await step('look-hatch', 'lookShip', [4.6, 0, 1.0]);
  await ev(() => __mvp.input({KeyE: true}));
  await ev(() => __mvp.advance(1.5));
  await ev(() => { __mvp.input({KeyE: false}); __mvp.advance(1.2); });
  const out = await bot('state');
  log('block-out', out);
  if (!out.parts.some((p) => p.startsWith('power_block') && p.includes('снят'))) fail('remove', 'the block is still in');
  await step('step-back-from-hatch', 'walk', [[{frame: 'ship', p: [7.6, 0, 1.6]}], {tol: 0.15}]);
  await shot('repair-hatch-block-out', () => { window.__bot.lookShip([5.2, -1.3, 1.0]); __mvp.advance(0.3); });
  await step('back-to-hatch', 'walk', [[{frame: 'ship', p: [6.0, 0, 1.0]}], {tol: 0.15}]);
  await step('look-hatch-2', 'lookShip', [4.6, 0, 1.0]);
  await ev(() => __mvp.input({KeyE: true}));
  await ev(() => __mvp.advance(1.8));
  await ev(() => { __mvp.input({KeyE: false}); __mvp.advance(1.5); });
  await step('test', 'key', ['KeyE', 0.1]);
  const fin = await bot('state');
  log('after-repair', fin);
  if (!fin.parts.some((p) => p === 'power_block:100')) fail('repair', `block not new: ${fin.parts}`);
  await money('repaired');
  await shot('repair-done-wristband', () => { __mvp.wrist(true); __mvp.input({Digit5: true}); __mvp.input({Digit5: false}); window.__bot.lookShip([4.6, 0, 1.0]); __mvp.advance(0.7); });
  await ev(() => { __mvp.wrist(false); __mvp.advance(0.3); });
  // The symptom is gone from the left MFD.
  await step('back-in-6', 'walk', [[{frame: 'ship', p: [6.3, 0, -9]}, {frame: 'ship', p: [0, 0, -10.2]}, ...SHIP_IN], {tol: 0.12}]);
  await step('sit-6', 'sit');
  await shot('repair-mfd-clear', () => { __mvp.advance(0.5); });
});

// ---------------------------------------------------------------- run

let ok = true;
try {
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push({console: m.text()}); });
  page.on('pageerror', (e) => report.errors.push({pageerror: e.message}));
  const from = opt.from ?? null;
  const q = from === 'craft' ? '&debug&start=stage-craft' : from === 'risk' ? '&debug&start=belt-pad' : from === 'mining' ? '&debug&start=station-deck' : '';
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?fixed=1${q}`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 300_000});
  await ev(installBot);
  let on = !from;
  for (const ph of phases) {
    if (!on && ph.name === from) on = true;
    if (!on) continue;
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
    const c = await ev(() => window.__bot.checks());
    report.checks.actions = c;
    const st = await ev(() => { const s = JSON.parse(__mvp.core.state()); return {wallet: s.wallet, sum: s.money_sum, t: s.t, accounts: s.accounts}; });
    report.final = st;
    report.pass = {
      chain_complete: ok,
      money_conserved: st.sum === 0 && c.money_violations === 0 && report.money.every((m) => m.sum === 0),
      body2_reach: c.reach_violations.length === 0 && c.reach_checked > 0,
      body1: c.body1 === 0,
      world2: c.world2Body === 0 && c.world2Ship === 0,
      no_warps: c.warps === (opt.from ? 1 : 0),
      map_target_guides: opt.from ? true : report.checks.map?.target === 'city_contracts' && report.checks.map.arrived_clears === true,
    };
  } catch (e) { report.errors.push({final: String(e)}); }
  report.wall_s = +((Date.now() - t0) / 1000).toFixed(1);
  await writeFile(join(outDir, 'route-work.json'), JSON.stringify(report, null, 1));
  console.log('PASS', JSON.stringify(report.pass));
  await browser.close();
  server.close();
  process.exit(ok && Object.values(report.pass).every(Boolean) ? 0 : 1);
}
