// The bot of the story «Конвой» (region/squads/convoy.rs): it does with the
// keys and the mouse what a player does. The board of the garrison → the
// armoured car → the road → the fight at the bend → the wheel at the
// roadside → the works → the pay. The world is never paused and nothing is
// given to it: the debugger only puts the body at the board.
//
// Usage: node apps/mvp/tools/story-convoy.mjs BUILD_DIR OUT_DIR [--seat=gunner|driver] [--from=board|ambush] [--shots=0] [--node]
//   --from=ambush  starts in the car 200 m before the bend (a quick check)
//   --node         without a browser and pictures (tools/node-page.mjs; NODE_PAGE: its other path)
// Writes OUT_DIR/convoy-<seat>.json and pictures; exits 1 when something is wrong.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {pathToFileURL} from 'node:url';

const args = process.argv.slice(2);
const [build, out] = args.filter((a) => !a.startsWith('--'));
if (!build || !out) { console.error('usage: node tools/story-convoy.mjs BUILD_DIR OUT_DIR [--seat=gunner|driver] [--from=board|ambush]'); process.exit(2); }
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), '1'] : [a.slice(2, i), a.slice(i + 1)]; }));
const seat = opt.seat === 'driver' ? 0 : 1, from = opt.from ?? 'board', name = `convoy-${seat ? 'gunner' : 'driver'}`;
await mkdir(out, {recursive: true});
const wall = Date.now();
const report = {bot: 'story-convoy', seat: seat ? 'gunner' : 'driver', from, steps: [], checks: {}, errors: []};
let page, close = async () => {}, shots = 0;

async function open() {
  if (opt.node) {
    const {openNodePage} = await import(process.env.NODE_PAGE ? pathToFileURL(resolve(process.env.NODE_PAGE)).href : './node-page.mjs');
    page = await openNodePage(resolve(build), '?debug&fixed=1');
    return;
  }
  const {launchBrowser} = await import('./browser.mjs');
  const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'}, root = resolve(build);
  const server = createServer(async (req, res) => {
    const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
    if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
    try { const body = await readFile(file); res.writeHead(200, {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream'}).end(body); } catch { res.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const browser = await launchBrowser();
  page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/Program Info Log/.test(m.text())) page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(e.stack ?? e.message));
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`);
  await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 180_000});
  close = async () => { await browser.close(); server.close(); };
}
const check = (what, ok, more) => { report.checks[what] = !!ok; if (!ok) { report.errors.push({what, more: more ?? null}); console.log('FAIL', what, JSON.stringify(more ?? null).slice(0, 600)); } else console.log('ok  ', what); return !!ok; };
async function step(label, fn, arg) {
  const r = await page.evaluate(async ([src, a]) => { try { return {ok: true, v: new Function('B', 'a', `return (${src})(B, a)`)(window.__bot, a), t: window.__mvp.game.g.t}; } catch (e) { return {ok: false, why: e.stack ?? e.message, at: window.__bot?.where?.()}; } }, [fn.toString(), arg]);
  report.steps.push({name: label, t: +(r.t ?? 0).toFixed(1), wall_s: Math.round((Date.now() - wall) / 1000), ...(r.ok ? {v: r.v} : {why: r.why, at: r.at})});
  console.log(`${r.ok ? '    ' : 'STOP'} ${label}`, r.ok ? `${(r.t ?? 0).toFixed(0)} s ${JSON.stringify(r.v ?? {}).slice(0, 420)}` : `${r.why} ${JSON.stringify(r.at)}`);
  if (!r.ok) { await shot(`stop-${label}`); throw new Error(`${label}: ${r.why}`); }
  return r.v;
}
async function shot(what) {
  if (page.node || (opt.shots === '0' && !what.startsWith('stop'))) return;
  await page.evaluate(() => window.__mvp.settle(6));
  await page.screenshot({path: join(out, `${name}-${String(++shots).padStart(2, '0')}-${what.replace(/[^\wа-яё-]+/gi, '-')}.png`)});
}

/* eslint-disable no-undef */
/** In the page: the body, the eyes, the keys, the gun. */
function install() {
  const M = window.__mvp, G = M.game, g = G.g, R = M.region, V = R.vehicles;
  const stop = (m) => { throw new Error(m); };
  const S = () => R.st.squads ?? {}, C = () => S().convoy, story = () => R.st.story.list.find((s) => s.id === 'convoy');
  const go = (s) => { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); } };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a);
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const B = window.__bot = {
    M, G, g, R, S, C, story, stop, go, hits: 0, firing: 0,
    where: () => ({frame: g.frame.id, pos: g.body.pos.map((v) => +v.toFixed(2)), riding: V.riding && V.riding.id + '/' + V.riding.seat, phase: C()?.phase, story: story()?.status, visor: M.visorLines?.()}),
    key: (code, hold = 0.1) => { M.input({[code]: true}); go(hold); M.input({[code]: false}); go(0.08); },
    eyes: (s) => { M.lookAt(s); go(0.05); M.lookAt(s); go(0.05); },
    until: (f, max, what, each) => { const t0 = g.t; while (!f()) { if (g.t - t0 > max) stop(`${what}: not in ${max} s: ${JSON.stringify(B.where())} ${JSON.stringify(C())}`); each?.(); go(0.1); } return +(g.t - t0).toFixed(1); },
    /** The way on foot round everything that stops the body: a grid over the frame's own boxes. */
    way: (goal, near = 0.35) => {
      const f = g.frame, P = g.body.pos, L = 0.4, x0 = Math.min(P[0], goal[0]) - 16, z0 = Math.min(P[2], goal[2]) - 16, nx = Math.ceil((Math.max(P[0], goal[0]) + 16 - x0) / L), nz = Math.ceil((Math.max(P[2], goal[2]) + 16 - z0) / L);
      const block = new Uint8Array(nx * nz), pad = 0.42;
      for (const c of f.colliders(x0, z0, x0 + nx * L, z0 + nz * L)) {
        const lo = c.type === 'box' ? c.min[1] : c.y0 ?? -9, hi = c.type === 'box' ? c.max[1] : c.y1 ?? 9;
        // A leaf of a door stands there only until somebody comes near.
        if (hi < P[1] + 0.45 || lo > P[1] + 1.9 || /_leaf$/.test(c.id ?? '')) continue;
        const r = c.type === 'box' ? [c.min[0], c.min[2], c.max[0], c.max[2]] : c.type === 'obb' ? (() => { const h = Math.hypot(c.hx, c.hz); return [c.x - h, c.z - h, c.x + h, c.z + h]; })() : [c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r];
        for (let i = Math.max(0, Math.floor((r[0] - pad - x0) / L)); i <= Math.min(nx - 1, Math.ceil((r[2] + pad - x0) / L)); i++) for (let j = Math.max(0, Math.floor((r[1] - pad - z0) / L)); j <= Math.min(nz - 1, Math.ceil((r[3] + pad - z0) / L)); j++) {
          const x = x0 + i * L, z = z0 + j * L;
          let inside;
          if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z, u = dx * c.cos - dz * c.sin, w = dx * c.sin + dz * c.cos; inside = Math.abs(u) < c.hx + pad && Math.abs(w) < c.hz + pad; } else if (c.type === 'box') inside = x > c.min[0] - pad && x < c.max[0] + pad && z > c.min[2] - pad && z < c.max[2] + pad; else inside = Math.hypot(x - c.x, z - c.z) < c.r + pad;
          if (inside) block[i * nz + j] = 1;
        }
      }
      const cell = (p) => [Math.round((p[0] - x0) / L), Math.round((p[2] - z0) / L)], [si, sj] = cell(P), [gi, gj] = cell(goal);
      const key = (i, j) => i * nz + j, came = new Map([[key(si, sj), -1]]), cost = new Map([[key(si, sj), 0]]), open = [[0, si, sj]];
      let end = null;
      while (open.length) {
        let b = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[b][0]) b = k;
        const [, i, j] = open.splice(b, 1)[0];
        if (Math.hypot(i - gi, j - gj) * L <= near + L * 0.7) { end = [i, j]; break; }
        for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const p = i + a, q = j + c;
          if (p < 0 || q < 0 || p >= nx || q >= nz || (block[key(p, q)] && !(p === gi && q === gj))) continue;
          const d = cost.get(key(i, j)) + Math.hypot(a, c);
          if (d < (cost.get(key(p, q)) ?? 1e9)) { cost.set(key(p, q), d); came.set(key(p, q), key(i, j)); open.push([d + Math.hypot(p - gi, q - gj), p, q]); }
        }
      }
      if (!end) stop(`no way on foot to ${goal.map((v) => v.toFixed(1))}`);
      const pts = []; let k = key(...end);
      while (k !== -1) { pts.unshift([x0 + Math.floor(k / nz) * L, P[1], z0 + (k % nz) * L]); k = came.get(k); }
      return pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1);
    },
    /** Walk to a point of the frame, round what stands there. */
    walk: (goal, near, run = true) => {
      for (let tries = 0; tries < 4; tries++) {
        const pts = B.way(goal, near);
        M.autopilot.walk(pts, {tol: 0.3, run, timeout: 60});
        const t0 = g.t;
        while (!M.autopilot.done && g.t - t0 < 60) go(0.05);
        const bad = M.autopilot.status()?.failed;
        if (!bad && Math.hypot(g.body.pos[0] - goal[0], g.body.pos[2] - goal[2]) < near + 0.9) return +(g.t - t0).toFixed(1);
      }
      stop(`walk to ${goal.map((v) => v.toFixed(1))}: stands at ${g.body.pos.map((v) => v.toFixed(1))}`);
    },
    button: (id, text) => {
      const list = R.screens.buttons(id), i = list?.findIndex((x) => x.includes(text)) ?? -1;
      if (i < 0) stop(`no button «${text}» on ${id}: ${list?.join(' | ')}`);
      const p = R.screens.pointOf(id, R.screens.byId[id].panel.hots[i].id) ?? R.screens.pointOf(id, list[i]);
      if (!p) stop(`no point of «${text}»`);
      B.eyes(p); B.key('KeyE');
      return list[i];
    },
    /** Into a seat of a vehicle by its door; V when another seat was nearer. */
    sit: (id, seat) => {
      const f = g.frame, c = V.byId(id), door = f.toLocal(V.toSys(id, [c.def.seats[seat].exit[0], 0, c.def.seats[seat].exit[2]])), walk = B.walk(door, 0.5);
      const at = V.toSys(id, [c.def.seats[seat].exit[0] * 0.55, 1.1, c.def.seats[seat].exit[2]]);
      B.eyes(at); B.key('KeyE', 0.12);
      B.until(() => V.riding && !g.anim, 12, `sit in ${id}`);
      for (let k = 0; V.riding.seat !== seat && k < 5; k++) { B.key('KeyV'); go(1.2); }
      if (V.riding.seat !== seat) stop(`seat ${V.riding.seat}, wanted ${seat}`);
      return {walk, seat: V.riding.seat};
    },
    out: () => { B.key('KeyY'); B.until(() => !V.riding && !g.anim, 12, 'out of the car'); go(0.3); return g.body.pos.map((v) => +v.toFixed(1)); },
    /** One moment at the gun: the mouse brings the sight to the best target, the button fires. */
    gun: () => {
      if (!V.riding || g.anim || V.riding.seat !== 1) return null;
      const c = V.cars[V.riding.i], o = V.toSys(c.id, c.def.turret.pivot), inv = [c.q[0], -c.q[1], -c.q[2], -c.q[3]];
      const T = [];
      for (const m of R.squads.people.list) if (m.side > 0.5 && m.pose !== 7 && m.pose !== 8 && m.d < 330) { const up = R.geo.axes(...R.geo.xz(m.pos))[1], h = [4, 6].includes(m.pose) ? 0.75 : m.car >= 0 ? 0.4 : 1.1; T.push({p: m.pos.map((v, i) => v + up[i] * h), d: m.d - (m.car >= 0 ? 25 : 0) - ([1, 2, 3, 5].includes(m.pose) ? 20 : 0), v: m.car >= 0 ? V.cars[m.car].vel : [0, 0, 0]}); }
      T.sort((a, b) => a.d - b.d);
      const t = T[0];
      if (!t) { M.input({Mouse0: false}); return null; }
      const L = len(sub(t.p, o)), qv = sub(t.p.map((v, i) => v + (t.v[i] - c.vel[i]) * L / 380), o), l = R.helpers.qrot(inv, qv);
      const yaw = Math.atan2(-l[0], -l[2]), pitch = Math.atan2(l[1], Math.hypot(l[0], l[2]));
      const n = () => (Math.random() - 0.5) * 0.007, dy = wrap(yaw - g.head.yaw) + n(), dp = pitch - g.head.pitch + n(), max = 0.16;
      M.input({dx: -Math.max(-max, Math.min(max, dy)) / 0.0022, dy: -Math.max(-max, Math.min(max, dp)) / 0.0022});
      // Not through the own trucks.
      const dir = qv.map((v) => v / len(qv)), mine = (C()?.trucks ?? []).some((x) => { const w = V.byId(x.car), k = sub(w.pos, o), along = k[0] * dir[0] + k[1] * dir[1] + k[2] * dir[2]; return along > 0 && along < L + 4 && len(sub(k, dir.map((v) => v * along))) < 3.4; });
      const on = !mine && Math.abs(dy) < 0.010 && Math.abs(dp) < 0.010 && (R.st.vehicles.find((v) => v.idx === c.idx)?.heat ?? 0) < 0.9;
      M.input({Mouse0: on}); if (on) B.firing++;
      return L;
    },
    reach: () => R.log.filter((l) => l.ok && l.d != null && l.d > l.reach + 0.15),
    acts: (kind) => R.log.filter((l) => l.kind === kind && l.ok).length,
  };
}

try {
  await open();
  await page.evaluate(install);
  const before = await page.evaluate(() => ({wallet: window.__mvp.region.wallet()}));
  if (from === 'board') {
    await step('у доски заставы', (B) => { B.M.debug.jump('story-convoy'); B.go(1); return B.where(); });
    await shot('board');
    await step('наряд взят', (B) => {
      const id = 'garrison_jobs', list = B.R.screens.buttons(id);
      B.button(id, list.find((x) => x.includes('Конвой')) ?? 'Конвой');
      if (B.story().status !== 'active') { const more = B.R.screens.buttons(id), take = more.find((x) => /взять/i.test(x)); if (!take) B.stop(`no «взять»: ${more.join(' | ')}`); B.button(id, take); }
      if (B.story().status !== 'active') B.stop('the story did not begin');
      return {pressed: B.R.log.at(-1), at: B.where()};
    });
    await step('в броневике', (B, a) => B.sit('v_apc1', a), seat);
    await shot('seat');
  } else {
    await step('в броневике, 200 м до засады', (B, a) => { B.M.debug.jump(a ? 'convoy-ambush' : 'convoy-driver'); B.go(1); return B.where(); }, seat);
    await shot('seat');
  }
  await step('колонна идёт', (B) => { const t = B.until(() => B.C()?.phase === 'road', 90, 'the column starts'); return {t, trucks: B.C().trucks.map((x) => x.crates)}; });
  if (seat === 0) await step('за рулём', (B) => { B.R.vehicles.autoTo({place: 'works', spot: 'dock_1'}, {speed: 12.5}); return true; });
  await step('дорога до Излучины', (B) => { const t = B.until(() => B.C()?.phase !== 'road', 420, 'the way to the bend'); return {t, phase: B.C()?.phase, step: B.story().steps?.find((x) => x.now)?.id}; });
  await shot('ambush');
  if (seat === 0) await step('к пулемёту', (B) => { B.R.vehicles.autoStop?.(); B.go(1.5); B.key('KeyV'); B.go(1.3); return {seat: B.R.vehicles.riding?.seat}; });
  const fight = await step('бой, первые 12 секунд', (B) => { const t0 = B.g.t; while (B.g.t - t0 < 12 && B.C()?.phase === 'fight') { B.gun(); B.go(0.05); } return {foes: B.C()?.foes, hits: B.S().turret?.hits, fired: B.firing}; });
  void fight;
  await shot('fight');
  await step('засада разбита', (B) => { const t = B.until(() => B.C()?.phase !== 'fight', 300, 'the fight', () => { B.gun(); }); B.M.input({Mouse0: false}); return {t, phase: B.C()?.phase, foes: B.C()?.foes, hits: B.S().turret?.hits, trucks: B.C()?.trucks, health: B.M.work.W.fight?.data?.fighter?.health}; });
  await shot('clear');
  const mend = await step('у колеса', (B) => {
    if (B.C()?.phase !== 'mend') return {phase: B.C()?.phase};
    B.out();
    const f = B.g.frame, m = B.C().mend, kit = f.toLocal(m.kit_at), w = f.toLocal(m.at);
    const a = B.walk([kit[0], kit[1], kit[2]], 1.3);
    B.eyes(B.C().mend.kit_at); B.key('KeyE'); B.go(0.4);
    if (!B.C().mend.kit) B.stop('no kit in the hands');
    const b = B.walk([w[0], w[1], w[2]], 1.2);
    B.eyes(B.C().mend.at);
    return {a, b, visor: B.M.visorLines?.() ?? null, prompt: B.R.prompt()};
  });
  await shot('wheel');
  if (mend.phase !== 'on') {
    for (const job of [0, 1, 2]) {
      await step(`работа ${job + 1}`, (B, a) => {
        const m = B.C()?.mend;
        if (!m) return 'the driver did it';
        B.eyes(m.at); B.M.input({KeyE: true});
        const t = B.until(() => (B.C()?.mend?.job ?? 9) > a, 12, `job ${a + 1}`);
        B.M.input({KeyE: false}); B.go(0.3);
        return {t};
      }, job);
      if (job < 2) await shot(`job-${job + 1}`);
    }
  }
  await step('снова в броневике', (B, a) => B.sit('v_apc1', a), seat);
  if (seat === 0) await step('снова за рулём', (B) => { B.go(3); B.R.vehicles.autoTo({place: 'works', spot: 'dock_1'}, {speed: 12.5}); return true; });
  await step('до мехцеха', (B) => { const t = B.until(() => B.story().status === 'done' || B.story().status === 'open', 600, 'the arrival'); return {t, story: B.story().status, came: B.C()?.came, paid: B.C()?.paid}; });
  await shot('works');
  const end = await page.evaluate(() => { const B = window.__bot; B.go(4); return {story: B.story(), wallet: B.R.wallet(), convoy: B.C(), reach: B.reach(), money: JSON.parse(B.M.core.state()).money_sum, warps: B.g.warps, t: B.g.t}; });
  check('история выполнена', end.story.status === 'done', end.story);
  check('ящики доехали', (end.convoy?.came ?? 0) >= 6, end.convoy);
  check('плата за ящики пришла', end.wallet - before.wallet >= 90, {before: before.wallet, after: end.wallet});
  check('руки не длиннее рук (BODY-2)', end.reach.length === 0, end.reach);
  check('деньги сходятся', end.money === 0, end.money);
  report.end = {t: +end.t.toFixed(0), wallet: end.wallet - before.wallet, came: end.convoy?.came, paid: end.convoy?.paid};
} catch (e) { report.errors.push({what: String(e.message).slice(0, 900)}); process.exitCode = 1; }
check('страница без ошибок', (page?.errors?.length ?? 0) === 0, page?.errors?.slice(0, 4));
report.wall_s = Math.round((Date.now() - wall) / 1000);
await writeFile(join(out, `${name}.json`), JSON.stringify(report, null, 1));
await close();
console.log(report.errors.length ? `FAILED: ${report.errors.length}` : 'PASS', join(out, `${name}.json`), JSON.stringify(report.end ?? {}));
process.exit(report.errors.length ? 1 : 0);
