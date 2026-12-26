// The debugger's screen «Мир» (ADR 0111): it opens, the world lives an hour
// and a quarter while it is shown, a fault can be followed to its first cause,
// the fitter is at the pump that he mends, and «Перейти» puts the body on its
// feet at every place that an event can have. Then silence: the world must not
// be quiet for two minutes.
//
// Usage: node tools/route-world.mjs BUILD_DIR OUT_DIR
// Writes OUT_DIR/world.json; exits 1 if anything fails.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';

const [build, out] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!build || !out) { console.error('usage: node tools/route-world.mjs BUILD_DIR OUT_DIR'); process.exit(2); }
await mkdir(out, {recursive: true});
const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file)); } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await launchBrowser();
const errors = [];

/* eslint-disable no-undef */
async function walk() {
  const M = window.__mvp, w = M.world, g = M.game.g, fails = [], log = [];
  const ok = (cond, why) => { if (!cond) fails.push(why); return cond; };
  // From the start screen too: it must not stay over the place.
  M.start.open(true);
  w.show(true);
  ok(w.open, 'the screen does not open');
  w.run(4260);
  for (let k = 0; w.busy && k < 6000; k++) await new Promise((r) => setTimeout(r, 20));
  const d = w.data();
  ok(d.t > 4200, `the world lived ${d.t} s`);
  ok(d.silence <= 120, `silence of ${d.silence} s`);
  const by = new Map(d.list.map((e) => [e.id, e]));
  const farm = d.list.find((e) => e.place === 'farm' && e.kind === 'broke');
  const chain = [];
  for (let e = farm; e && chain.length < 9; e = by.get(e.why)) chain.push(`${e.name}: ${e.text}`);
  log.push(chain);
  ok(chain.length > 2 && chain.at(-1).startsWith('Ледник'), `the dead seedlings go back to ${chain.at(-1)}`);
  // The fitter.
  const crew = d.list.filter((e) => e.kind === 'crew' && e.place === 'icework').at(-1);
  if (ok(crew, 'nobody mends the pump')) {
    w.goTo(crew.id);
    ok(!w.open && g.frame.id === 'icework', `at ${g.frame.id}`);
    ok(!M.start.shown && !g.menuOpen, 'the start screen stays over the place');
    M.advance(20);
    const c = M.region.crew, p = c.man?.p, e = g.body.pos;
    if (ok(p && c.at >= 0, 'the fitter is not at a hatch')) ok(Math.hypot(p.x - e[0], p.z - e[2]) < 9, `he is ${Math.hypot(p.x - e[0], p.z - e[2]).toFixed(1)} m away`);
    M.advance(230);
    ok(M.region.st.shift.pump.works ?? M.region.st.life.pump.crew === false, 'the pump does not run');
  }
  // Every place.
  const places = [['node', 'settlement', 'water'], ['node', 'settlement', 'food'], ['node', 'hub', 'food'], ['node', 'icework', 'water'], ['node', 'smelter', 'ore_fe'], ['node', 'smelter', 'ore_ti'],
    ['node', 'works', 'metal'], ['node', 'works', 'ammo'], ['node', 'farm', 'water'], ['node', 'outpost', ''], ['node', 'camp', 'parts'], ['node', 'garrison', 'ammo'], ['node', 'prison', 'meds'], ['node', 'raiders', 'food'],
    ['port', 'city', 'metal'], ['port', 'station', 'water'], ['port', 'belt_station', 'food'], ['port', 'settlement', 'alloy']];
  for (const [level, place, good] of places) {
    const at = w.target({level, place, good, kind: 'short'});
    if (!ok(at, `${level} ${place}: nowhere to stand`)) continue;
    const r = w.travel(at, `world:${place}`);
    M.advance(0.5);
    const b = g.body, drop = Math.abs(b.pos[1] - (r?.pos?.[1] ?? 1e9));
    ok(r && b.grounded && (drop < 1.5 || at.xz), `${level} ${place}: ${JSON.stringify(at)} on the floor ${b.grounded}, ${drop.toFixed(1)} m`);
    log.push(`${place} ${good} ${r?.frame}`);
  }
  // A truck on the road, if one stands now.
  w.show(true);
  const stuck = w.data().list.filter((e) => e.kind === 'stuck' && !e.over).at(-1);
  if (stuck) { w.goTo(stuck.id); M.advance(0.5); ok(g.body.grounded, 'on the road in the air'); log.push(stuck.text); }
  w.show(false);
  ok(JSON.parse(M.core.state()).money_sum === 0, 'the money does not add up');
  return {fails, log};
}

const page = await browser.newPage({viewport: {width: 1280, height: 720}});
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1&jump=garage_shelf`);
await page.waitForFunction(() => window.__mvpReady, null, {timeout: 240_000});
const r = await page.evaluate(walk);
r.fails.push(...errors.map((e) => `page: ${e}`));
await writeFile(join(out, 'world.json'), JSON.stringify(r, null, 1));
for (const f of r.fails) console.log(`FAIL ${f}`);
console.log(r.fails.length ? `${r.fails.length} failed` : `the world: ok, ${r.log.length} notes`);
await browser.close();
server.close();
process.exit(r.fails.length ? 1 : 0);
