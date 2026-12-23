// What the bots of the district's machines share (route-pump.mjs,
// route-shift.mjs): the build on a local port, one headless page, the
// player's body, eyes, keys and wheel inside it, pictures and the report.
// Nothing here moves the world but the input (docs/plans/mvp/README.md).
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};

/** Run `story(bot)`; the exit code is 1 when anything failed. */
export async function runBot(name, story) {
  const args = process.argv.slice(2);
  const [build, out] = args.filter((a) => !a.startsWith('--'));
  if (!build || !out) { console.error(`usage: node tools/${name}.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=NAME]`); process.exit(2); }
  const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
  await mkdir(out, {recursive: true});
  const root = resolve(build);
  const server = createServer(async (req, res) => {
    const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
    if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
    let body;
    try { body = await readFile(file); } catch { return res.writeHead(404).end(); }
    res.writeHead(200, {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream'}).end(body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  // --node: without a browser and pictures, faster than the clock (tools/node-page.mjs).
  const node = opt.node ? await import(process.env.NODE_PAGE ?? './node-page.mjs') : null;
  const browser = node ? null : await launchBrowser();
  const report = {bot: name, steps: [], checks: {}, errors: [], page: []};
  const t0 = Date.now();
  const log = (step, data = {}) => { report.steps.push({step, wall_s: +((Date.now() - t0) / 1000).toFixed(1), ...data}); console.log(step, JSON.stringify(data).slice(0, 460)); };
  const check = (what, ok, more) => { report.checks[what] = !!ok; if (!ok) { report.errors.push({what, more: more ?? null}); console.log('FAIL', what, JSON.stringify(more ?? null).slice(0, 600)); } else console.log('ok  ', what); return !!ok; };
  let shots = 0;
  try {
    const page = node ? await node.openNodePage(build) : await browser.newPage({viewport: {width: 1920, height: 1080}});
    if (node) report.page = page.errors;
    else {
      await page.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
      page.on('console', (m) => { if (m.type() === 'error' && !/Program Info Log/.test(m.text())) report.page.push(m.text()); });
      page.on('pageerror', (e) => report.page.push(e.stack ?? e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`, {timeout: 180_000});
      await page.waitForFunction(() => window.__mvpReady === true, null, {timeout: 120_000});
    }
    await page.evaluate(install);
    // Once every lamp that hangs in the scene stayed dark: the start hid them for its first pictures and forgot them (view.mjs, warm).
    const dark = await page.evaluate(() => __mvp.view.scene.children.filter((o) => o.isLight && !o.visible).map((o) => o.name || o.type));
    check('the start leaves no lamp of the scene hidden', !dark.length, dark);
    const shot = async (file) => {
      if (node || opt.shots === '0') return;
      await page.evaluate(() => __mvp.settle(6));
      await page.screenshot({path: join(out, `${String(++shots).padStart(2, '0')}-${file}.png`)});
    };
    /** The world goes on for `s` seconds and its mix is measured (as tools/audio-check.mjs does): `must` = [voices and one-shots that have to sound]. */
    const sound = async (id, s, must = []) => {
      if (node) { await page.evaluate((x) => { __mvp.advance(x); }, s); return null; }
      const r = await page.evaluate((x) => __mvp.audioRender({seconds: x, sampleRate: 32000}), s);
      const names = new Set((r.snaps ?? []).flatMap((q) => [...q.voices.filter((v) => v.gain > 0.0005).map((v) => v.name), ...q.events.map((e) => e.name)]));
      const row = {peak: r.peak, rms: r.rms, clip: r.clip, nan: r.nan, sounds: [...names]};
      log(`sound ${id}`, row);
      check(`sound ${id}: no clipping, not silent, ${must.join(' ') || 'as it is'}`, !r.error && r.peak < 0.9 && !r.clip && !r.nan && r.rms > 0.002 && r.rms < 0.3 && must.every((x) => names.has(x)), {...row, error: r.error ?? null, step: r.errors?.slice(0, 2)});
      return row;
    };
    await story({page, opt, log, check, shot, sound, ev: (fn, arg) => page.evaluate(fn, arg)});
    const reach = await page.evaluate(() => __bot.reach());
    check('every accepted act was within reach (BODY-2)', !reach.far.length, reach.far);
    const sum = await page.evaluate(() => JSON.parse(__mvp.core.state()).money_sum);
    check('the sum of all accounts is 0', sum === 0, sum);
    report.by_core = reach.byCore;
  } catch (e) {
    check('the bot came to its end', false, (e.message ?? String(e)).split('\n').slice(0, 5));
    if (/undefined|null|not a function|not defined/.test(e.message ?? '')) log('where', String(e.stack).split('\n').slice(1, 9).map((l) => l.trim().replace(/file:.*?gp-dist\w*\//, '')));
  }
  check('no errors on the page', !report.page.length, report.page.slice(0, 6));
  report.pass = report.errors.length === 0;
  await writeFile(join(out, `${name}.json`), JSON.stringify(report, null, 1));
  await browser?.close();
  server.close();
  console.log(report.pass ? 'PASS' : 'FAILED', name, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(report.pass ? 0 : 1);
}

/* eslint-disable no-undef */
/** In the page: the player's body, eyes and keys. */
export function install() {
  const M = window.__mvp, G = M.game, g = G.g, R = M.region;
  const byCore = [];
  const err = (m) => { throw new Error(m); };
  const B = {
    M, G, g, R,
    st: () => R.st.shift,
    person: () => R.st.person,
    hand: () => { const p = R.st.person; return p.hands?.id ? p.hands : p.hand?.id ? p.hand : null; },
    /** Press a key for `hold` seconds, then let the world go on a little. */
    key: (code, hold = 0.1) => { M.input({[code]: true}); M.advance(hold); M.input({[code]: false}); M.advance(0.08); },
    look: (sys) => { M.lookAt(sys); M.advance(0.04); M.lookAt(sys); M.advance(0.04); },
    /** Turn the head as a person would: the points of the way are walked. */
    walk: (pts, o = {}) => {
      M.autopilot.walk(pts, {tol: 0.14, ...o});
      const r = M.runTask(o.max ?? 90);
      if (r.status?.failed || !M.autopilot.done) err(`walk to ${JSON.stringify(pts.at(-1))}: ${r.status?.failed ?? 'too long'} at ${g.body.pos.map((v) => v.toFixed(1))}`);
    },
    /** The shortest way over named points: `net` = {name: [x, z]}, `ways` = [[a, b]…]. */
    go: (net, ways, to, o) => {
      const p = g.body.pos, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const from = Object.keys(net).sort((a, b) => d(net[a], [p[0], p[2]]) - d(net[b], [p[0], p[2]]))[0];
      const best = {[from]: 0}, prev = {}, open = new Set([from]);
      while (open.size) {
        const at = [...open].sort((a, b) => best[a] - best[b])[0];
        open.delete(at);
        for (const [a, b] of ways) {
          const n = a === at ? b : b === at ? a : null;
          if (!n) continue;
          const c = best[at] + d(net[at], net[n]);
          if (best[n] == null || c < best[n] - 1e-9) { best[n] = c; prev[n] = at; open.add(n); }
        }
      }
      if (best[to] == null) err(`no way from ${from} to ${to}`);
      const path = [to]; while (path[0] !== from) path.unshift(prev[path[0]]);
      B.walk((path.length > 1 && d(net[from], [p[0], p[2]]) < 0.4 ? path.slice(1) : path).map((n) => net[n]), o);
    },
    /** Is it already on the belt, in the pack or in the hand? */
    has: (like) => { const p = R.st.person, is = (x) => x && (x.kind === like || x.name === like); return is(B.hand()) || (p.belt ?? []).some(is) || (p.pack?.items ?? (Array.isArray(p.pack) ? p.pack : [])).some(is); },
    /** Take the thing `like` (a name or a kind) that lies nearest: the eyes on it, E. */
    take: (like) => {
      const f = g.frame, e = G.eyeWorld();
      const dist = (a) => Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]);
      const t = R.st.person.world.filter((x) => x.kind === like || x.name === like || x.id === like).sort((a, b) => dist(a.pos) - dist(b.pos))[0];
      if (!t) err(`nothing like ${like} lies here (${f.id})`);
      B.look(t.pos);
      B.key('KeyE', 0.1); M.advance(0.9);
      if (B.hand()?.id !== t.id) {
        const r = R.act('thing_take', {thing: t.id}, t.pos);
        if (!r.ok) err(`${like}: ${r.reason}`);
        byCore.push(`take ${t.name}`);
        M.advance(0.3);
      }
      return t;
    },
    /** What the belt or the pack holds, into the hand. */
    draw: (like) => {
      if (B.hand()?.kind === like || B.hand()?.name === like) return;
      const p = R.st.person, all = [...(p.belt ?? []), ...(p.pack?.items ?? p.pack ?? [])].filter(Boolean);
      const slot = (p.belt ?? []).findIndex((x) => x && (x.kind === like || x.name === like));
      const t = all.find((x) => x.kind === like || x.name === like) ?? err(`not carried: ${like}`);
      if (slot >= 0) { B.key(`Digit${slot + 3}`); M.advance(0.9); }
      if (B.hand()?.id !== t.id) { const r = R.act('thing_draw', {thing: t.id}); if (!r.ok) err(`${like}: ${r.reason}`); byCore.push(`draw ${t.name}`); M.advance(0.3); }
    },
    jump: (id) => { const r = M.debug.jump(id); M.advance(0.4); R.refresh(); g.toast = null; return r; },
    reach: () => ({byCore, far: R.log.filter((l) => l.ok && l.d != null && l.d > l.reach + 0.12)}),
  };
  window.__bot = B;
}
