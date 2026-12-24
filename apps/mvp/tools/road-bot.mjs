// The hands of the road bots (story-convoy.mjs, raid-road.mjs): the page in a
// browser or in Node, steps with a report, and what a player does with the
// keys and the mouse: walk round things, press buttons, sit down, shoot.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {pathToFileURL} from 'node:url';

/** `BUILD_DIR OUT_DIR --key=value …` of the command line. */
export function argsOf(usage) {
  const args = process.argv.slice(2), [build, out] = args.filter((a) => !a.startsWith('--'));
  if (!build || !out) { console.error(usage); process.exit(2); }
  return {build, out, opt: Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), '1'] : [a.slice(2, i), a.slice(i + 1)]; }))};
}

/** The page, the steps, the checks, the report of one bot. */
export async function createBot({build, out, opt, name, info = {}}) {
  await mkdir(out, {recursive: true});
  const wall = Date.now(), report = {bot: name, ...info, steps: [], checks: {}, errors: []};
  let page, close = async () => {}, shots = 0;
  const old = []; // errors of the worlds before this one
  async function open() {
    if (opt.node) {
      const {openNodePage} = await import(process.env.NODE_PAGE ? pathToFileURL(resolve(process.env.NODE_PAGE)).href : './node-page.mjs');
      page = await openNodePage(resolve(build), '?debug&fixed=1');
    } else {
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
    await page.evaluate(install);
    return page;
  }
  /** The same start again: a new world. */
  async function fresh() {
    old.push(...(page.errors ?? [])); if (page.errors) page.errors.length = 0;
    if (opt.node) { await page.close?.(); await open(); return page; }
    await page.reload(); await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 180_000}); await page.evaluate(install);
    return page;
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
  /** Runs the bot's play, then writes the report and ends the process. */
  async function run(play) {
    try { await open(); await play(page); } catch (e) { report.errors.push({what: String(e.message).slice(0, 900)}); process.exitCode = 1; }
    const bad = [...old, ...(page?.errors ?? [])];
    check('страница без ошибок', bad.length === 0, bad.slice(0, 4));
    report.wall_s = Math.round((Date.now() - wall) / 1000);
    await writeFile(join(out, `${name}.json`), JSON.stringify(report, null, 1));
    await close();
    console.log(report.errors.length ? `FAILED: ${report.errors.length}` : 'PASS', join(out, `${name}.json`), JSON.stringify(report.end ?? {}));
    process.exit(report.errors.length ? 1 : 0);
  }
  return {run, step, check, shot, report, fresh};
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
    /** The eyes on a point; with the free mouse (region/hands/free.mjs) the dot goes there and the look stands. */
    eyes: (s) => {
      if (!R.free?.on) { M.lookAt(s); go(0.05); M.lookAt(s); go(0.05); return; }
      for (let i = 0; i < 4; i++) { const w = R.free.onView(s); if (!w || Math.abs(w[0]) > 1 || Math.abs(w[1]) > 1) stop(`not on the picture: ${JSON.stringify(w)}`); M.input({dx: (w[0] - R.free.x) * innerWidth / 2, dy: -(w[1] - R.free.y) * innerHeight / 2}); go(0.05); }
    },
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
      const aim = (t) => { const L = len(sub(t.p, o)); return {L, qv: sub(t.p.map((v, i) => v + (t.v[i] - c.vel[i]) * L / 380), o)}; };
      // Not through the own trucks.
      const shut = ({L, qv}) => { const dir = qv.map((v) => v / len(qv)); return (C()?.trucks ?? []).some((x) => { const w = V.byId(x.car), k = sub(w.pos, o), along = k[0] * dir[0] + k[1] * dir[1] + k[2] * dir[2]; return along > 0 && along < L + 4 && len(sub(k, dir.map((v) => v * along))) < 3.4; }); };
      const t = T.map(aim).find((x) => !shut(x));
      if (!t) { M.input({Mouse0: false}); return null; }
      const {L, qv} = t, l = R.helpers.qrot(inv, qv);
      const yaw = Math.atan2(-l[0], -l[2]), pitch = Math.atan2(l[1], Math.hypot(l[0], l[2]));
      const n = () => (Math.random() - 0.5) * 0.007, dy = wrap(yaw - g.head.yaw) + n(), dp = pitch - g.head.pitch + n(), max = 0.16;
      M.input({dx: -Math.max(-max, Math.min(max, dy)) / 0.0022, dy: -Math.max(-max, Math.min(max, dp)) / 0.0022});
      const on = Math.abs(dy) < 0.010 && Math.abs(dp) < 0.010 && (R.st.vehicles.find((v) => v.idx === c.idx)?.heat ?? 0) < 0.9;
      M.input({Mouse0: on}); if (on) B.firing++;
      return L;
    },
    /** No vehicle beside the eyes stands between them and a point: nobody fires into his own cover. */
    clear: (a, b) => {
      const c = R.vehicles.byId(R.st.squads?.raids?.[0]?.truck ?? ''), {qunrot, sub} = R.helpers;
      if (!c) return true;
      const p = qunrot(c.q, sub(a, c.pos)), q = qunrot(c.q, sub(b, c.pos)), lo = [-c.def.wid / 2 - 0.15, -0.5, -c.def.len / 2 - 0.15], hi = [c.def.wid / 2 + 0.15, c.def.hei, c.def.len / 2 + 0.15];
      let t0 = 0, t1 = 1;
      for (let i = 0; i < 3; i++) {
        const d = q[i] - p[i] || 1e-9, u = (lo[i] - p[i]) / d, v = (hi[i] - p[i]) / d;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      return t0 > t1;
    },
    /** One moment on foot with the carbine (key 2): the mouse brings the sight to a raider, the button fires. */
    rifle: (max = 62) => {
      const F = M.work.W.fight, fi = F.data?.fighter, eye = G.camera().eye, f = g.frame, o = f.toLocal(eye);
      if (g.seated || g.anim || !F.carbine) return null;
      if (fi && fi.battery < 3 && !fi.reload_until) { M.input({Mouse0: false}); B.key('KeyR', 0.05); return 'reload'; }
      const T = R.squads.people.list.filter((m) => m.side > 0.5 && m.pose !== 7 && m.pose !== 8 && m.d < max).map((m) => { const up = R.geo.axes(...R.geo.xz(m.pos))[1], h = [4, 6].includes(m.pose) ? 0.78 : m.car >= 0 ? 0.5 : 1.15; return {m, p: m.pos.map((v, i) => v + up[i] * h), d: m.d - ([1, 2, 3, 5].includes(m.pose) ? 25 : 0)}; }).filter((x) => B.clear(eye, x.p)).sort((a, b) => a.d - b.d);
      if (!T.length) { M.input({Mouse0: false}); return null; }
      const t = T[0], q = f.toLocal(t.p), l = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], n = () => (Math.random() - 0.5) * 0.006;
      const dy = wrap(Math.atan2(-l[0], -l[2]) - g.body.yaw) + n(), dp = Math.atan2(l[1], Math.hypot(l[0], l[2])) - g.body.pitch + n(), k = 0.16;
      M.input({dx: -Math.max(-k, Math.min(k, dy)) / 0.0022, dy: -Math.max(-k, Math.min(k, dp)) / 0.0022, Mouse2: true, Mouse0: Math.abs(dy) < 0.011 && Math.abs(dp) < 0.011});
      return t.m.d;
    },
    raid: () => S().raids?.[0], health: () => M.work.W.fight.data?.fighter?.health,
    said: (from) => (R.st.story?.says ?? []).filter((x) => !from || x.who === from).map((x) => x.text),
    reach: () => R.log.filter((l) => l.ok && l.d != null && l.d > l.reach + 0.15),
    acts: (kind) => R.log.filter((l) => l.kind === kind && l.ok).length,
  };
}
