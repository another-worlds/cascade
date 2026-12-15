// Hangar T-3 played through the page, by the body, in Node: no browser, GPU or
// network. The same scene module and the same Rust core as the player; the
// renderer is a stub that counts draws. The body walks on its own legs (keys
// and physics), aims with its eyes and works with its hands: the field swap of
// the power module, then the bench route that opens the dead module layer by
// layer, finds the burnt power stage with the tester and replaces it.
//
// Usage: node apps/greybox/hangar-check.mjs [PKG]
//   PKG  directory with cascade_web.js and cascade_web_bg.wasm (apps/sim2d/build.sh)
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as REAL from 'three';

const pkg = resolve(process.argv[2] || 'apps/greybox/dist/pkg');
const core = await import(pathToFileURL(pkg + '/cascade_web.js').href);
core.initSync({ module: await readFile(pkg + '/cascade_web_bg.wasm') });

// ---------- a DOM and a renderer that only count ----------
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => null }) };
const stats = { draws: 0, frames: 0 };
class StubRenderer {
  constructor() { this.shadowMap = {}; }
  setPixelRatio() {} setSize() {}
  render(scene, camera) {
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    let draws = 0;
    scene.traverseVisible(o => { if (o.isMesh) draws++; });
    stats.draws = draws; stats.frames++;
  }
}
const THREE = { ...REAL, WebGLRenderer: StubRenderer };
const store = new Map();
const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
let notice = '';
const ui = { focus() {}, notice(t) { if (t) notice = t; } };
const { run } = await import('./hangar-scene.mjs');
const game = await run({ THREE, ServiceHall: core.ServiceHall, canvas: {}, ui, storage, size: () => [1280, 720] });
const A = game.api;
const V = () => A.V();
const dt = 1 / 60;
let now = 0;
const tick = (n = 1) => { for (let i = 0; i < n; i++) { now += 1000 * dt; game.frame(now); } };
tick(2);

// ---------- the body ----------
const where = () => `(${A.P.pos.x.toFixed(2)}, ${A.P.pos.y.toFixed(2)}, ${A.P.pos.z.toFixed(2)})`;
function face(x, z) { A.P.want = Math.atan2(-(x - A.P.pos.x), -(z - A.P.pos.z)); }
function walk(...points) {
  for (const [x, z] of points) {
    let i = 0;
    for (; i < 60 * 90; i++) {
      if (Math.hypot(x - A.P.pos.x, z - A.P.pos.z) < 0.15) break;
      face(x, z);
      // with the cart in hand, turn first, then walk
      const off = Math.abs(Math.atan2(Math.sin(A.P.want - A.P.yaw), Math.cos(A.P.want - A.P.yaw)));
      A.key('KeyW', off < 0.25); tick();
      if (process.env.DEBUG && A.cart.pushing && i % 30 === 0) console.log('  ', where(), A.P.yaw.toFixed(2), A.P.want.toFixed(2), A.cart.x.toFixed(2), A.cart.z.toFixed(2), A.cart.yaw.toFixed(2));
    }
    A.key('KeyW', false);
    assert.ok(i < 60 * 90, `the body did not reach (${x}, ${z}); it is at ${where()}`);
    A.P.vel.x = A.P.vel.z = 0;   // the player stops
    tick(5);
  }
}
function aim(x, y, z, type) {
  const h = A.aimAt(x, y, z);
  assert.ok(h, `nothing to aim at (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) from ${where()}`);
  if (type) assert.equal(h.t.type, type, `aimed at ${h.t.type} ${h.t.name || h.t.id}, not ${type}, from ${where()}`);
  return h;
}
function press(code = 'KeyE') { A.key(code, true); tick(); A.key(code, false); tick(); }
function use(x, y, z, type, ok = () => true, what = '') {
  const hv = aim(x, y, z, type);
  notice = '';
  press();
  tick(3);
  assert.ok(ok(), `${what}: ${notice || 'no change'} (aimed at ${hv.t.type} ${hv.t.id ?? hv.t.name}, from ${where()})`);
}
const pos = id => { const p = A.part(id).position; return [p.x, p.y, p.z]; };
// a power stage: aim beside its two screws, at its body
const body = id => { const [x, y, z] = pos(id); return [x + 0.05, y + 0.02, z]; };
const part = id => V().parts[id];
const tight = (asm, slot, n) => V().parts[asm].tight[slot][n];
function turn(asm, slot, n) {
  tick(30);   // what was just put in settles
  const f = A.fastener(asm, slot, n), p = f.hit.position;
  const h = A.aimAt(p.x, p.y, p.z);
  assert.ok(h?.t.type === 'fastener' && h.t.asm === asm && h.t.slot === slot && h.t.n === n,
    `fastener ${asm}:${slot}:${n} at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}) is hidden by ${h?.t.type} ${h?.t.name ?? h?.t.id} from ${where()}`);
  const was = tight(asm, slot, n);
  notice = '';
  A.key('KeyE', true);
  let i = 0;
  for (; i < 120 && tight(asm, slot, n) === was; i++) tick();
  A.key('KeyE', false);
  tick();
  assert.notEqual(tight(asm, slot, n), was, `fastener ${asm}:${slot}:${n}: ${notice || 'did not turn'} (from ${where()})`);
}
function turnAll(asm, slot) {
  const k = V().parts[asm].tight[slot].length;
  for (let n = 0; n < k; n++) turn(asm, slot, n);
}
const inHand = () => V().hand;
const toolAt = t => V().tools.find(x => x[0] === t)[1];
function takeTool(tool) {
  const h = A.toolHome(tool);
  use(h.x, h.y, h.z, 'tool', () => inHand()?.tool === tool, `take ${tool}`);
  press('KeyQ');
  assert.equal(toolAt(tool), 'belt');
}
function returnTool(tool) {
  const belt = V().tools.filter(x => x[1] === 'belt').map(x => x[0]);
  press('Digit' + (belt.indexOf(tool) + 1));
  assert.equal(inHand()?.tool, tool);
  const h = A.toolHome(tool);   // the painted outline on the board
  use(h.x - 0.07, h.y, h.z, 'tool', () => toolAt(tool) === 'board', `return ${tool}`);
}
function draw(tool) {
  const belt = V().tools.filter(x => x[1] === 'belt').map(x => x[0]);
  assert.ok(belt.includes(tool), `${tool} is not on the belt`);
  press('Digit' + (belt.indexOf(tool) + 1));
  assert.equal(inHand()?.tool, tool);
}
// the cart: grab the handle, walk, release at the mark
function pushCart(dock, stand, look, ...path) {
  const c = A.cart;
  walk(stand);
  const hx = c.x - Math.cos(c.yaw) * 0.78, hz = c.z + Math.sin(c.yaw) * 0.78;
  use(hx, 1.25, hz, 'cart', () => c.pushing, 'grab the cart');
  if (process.env.DEBUG) console.log('grab', where(), c.x.toFixed(2), c.z.toFixed(2), JSON.stringify(c.grip));
  walk(...path);
  face(...look);
  tick(150);   // the body turns with the cart in hand
  if (process.env.DEBUG) console.log('walked', where(), c.x.toFixed(2), c.z.toFixed(2), c.pushing, V().cart);
  tick(60);   // the cart catches up
  press();
  tick(90);
  assert.equal(V().dock, dock, `the cart is at ${V().cart}, not at ${dock}`);
}

const t0 = performance.now();
const ids = Object.fromEntries(V().parts.map(p => [p.name, p.id]));
const SHIP = 0, HATCH = ids['Панель сервисного люка'];
const M17 = ids['Силовой модуль СМ-4 №17'], M31 = ids['Силовой модуль СМ-4 №31'];
assert.ok(M17 && M31 && HATCH, 'parts by name');
const kid = (m, slot) => V().parts.find(p => p.place.at === 'slot' && p.place.asm === m && p.place.slot === slot).id;

// ---------- field: swap the module ----------
walk([-20.6, -8.4]);
takeTool('socket8');
takeTool('socket13');
const HATCH_SPOT = [-5.0, 1.0];
walk([-20.6, -10.6], [-8, -10.6], HATCH_SPOT);
draw('socket8');
turnAll(SHIP, 0);
press('KeyQ');
use(-4.03, 1.45, 1.4, 'part', () => inHand()?.part === HATCH, 'pick the hatch panel');
walk([-8, -1.5], [-18.7, -4.2]);
use(-20.1, 1.4, -4.4, 'place', () => part(HATCH).place.at === 'shelf', 'the panel on the shelf');
// into the ship: ramp, hold, the door to the systems room, the breaker
walk([-14, -5], [-12, -17], [0, -15.2], [0, -7.4], [0, -4.9], [0, -3.4], [0, -2.2], [-1.7, 1.0]);
assert.ok(A.P.pos.y > 1.8, `the body is on the deck: ${where()}`);
use(-2.5, 3.14, 1.22, 'breaker', () => !V().bus_on, 'the breaker off');
walk([0, -2.2], [0, -3.4], [0, -4.9], [0, -7.4], [0, -15.2], [-6, -16], HATCH_SPOT);
assert.ok(A.P.pos.y < 0.05, 'back on the floor');
draw('socket13');
turnAll(SHIP, 1);
press('KeyQ');
// too heavy for the hand
use(-3.55, 1.31, 1.2, 'part', () => true, 'try the module');
assert.match(notice, /тележк/, 'the hand refuses 43 kg');
// the cart from the rack to the hatch, the dead module onto it, to the bench
pushCart('bay', [-16.0, 0.6], [-5, 1], [-14, 1.0], [-6.25, 1.0]);
use(-3.55, 1.31, 1.2, 'part', () => part(M17).place.at === 'cart', 'the module onto the cart');
pushCart('bench', [-6.25, 1.0], [-17, -6.6], [-12, -3], [-14.5, -5.2], [-15.75, -6.1]);
use(...pos(M17).map((v, i) => v + [0, 0.41, 0][i] + [0.1, 0, 0][i]), 'part', () => part(M17).place.at === 'bench', 'the module onto the bench');
// the spare module from the rack into the ship
pushCart('rack', [-15.75, -6.1], [-17.8, 0.6], [-15.8, -4.5], [-17.8, -2.2], [-17.8, -0.65]);
use(-19.4, 1.3, 0.6, 'part', () => part(M31).place.at === 'cart', 'the spare onto the cart');
pushCart('bay', [-17.8, -0.65], [-5, 1], [-14, 1.0], [-6.25, 1.0]);
use(...pos(M31).map((v, i) => v + [0, 0.41, 0][i] + [0.1, 0, 0][i]), 'part', () => part(M31).place.at === 'slot', 'the spare from the cart into the bay');
walk([-6.4, -0.4], [-4.8, -0.4]);   // beside the cart, at the opening
draw('socket13');
turnAll(SHIP, 1);
press('KeyQ');
// the panel back from the shelf, bolted
walk([-8, -1.5], [-18.7, -4.2]);
use(...pos(HATCH), 'part', () => inHand()?.part === HATCH, 'the panel from the shelf');
walk([-8, -1.5], [-6.2, -1.0], [-5.0, -0.3]);
use(-4.0, 1.45, 1.0, 'hole', () => part(HATCH).place.at === 'slot', 'the panel into the opening');
draw('socket8');
turnAll(SHIP, 0);
press('KeyQ');
// the bus on, the check from the panel in the ship
walk([-6, -16], [0, -15.2], [0, -7.4], [0, -4.9], [0, -3.4], [0, -2.2], [-1.7, 1.0]);
use(-2.5, 3.14, 1.22, 'breaker', () => V().bus_on, 'the breaker on');
use(-2.51, 3.11, 1.49, 'check', () => V().ship_ready, 'the ship check');
const field = { seconds: Math.round(V().time_ms / 1000), commands: V().commands };

// ---------- bench: open the dead module in layers ----------
walk([0, -2.2], [0, -3.4], [0, -4.9], [0, -7.4], [0, -15.2], [-12, -17], [-20.6, -10.6], [-20.6, -6.4]);
returnTool('socket8');
returnTool('socket13');
for (const t of ['torx_t20', 'socket10', 'tester', 'probe']) takeTool(t);
const BENCH = [-17.0, -7.15];
walk([-18.6, -6.2], BENCH);
const cover = kid(M17, 0), driver = kid(M17, 1), busbar = kid(M17, 2);
const stages = [3, 4, 5].map(s => kid(M17, s));
draw('torx_t20');
turnAll(M17, 0);
press('KeyQ');
use(...pos(cover), 'part', () => inHand()?.part === cover, 'the cover');
use(-19.2, 1.675, -7.9, 'place', () => part(cover).place.at === 'stand', 'the cover on the stand');
// the bank still holds charge or not: the probe makes it safe either way
draw('probe');
use(...pos(driver), 'part', () => part(M17).charge_mv <= 50000, 'discharge');
press('KeyQ');
tick(40);
use(...pos(driver), 'part', () => inHand()?.part === driver, 'the gate driver (clips)');
use(-19.2, 1.315, -7.6, undefined, () => part(driver).place.at === 'stand', 'the driver on the stand');
draw('socket10');
turnAll(M17, 2);
press('KeyQ');
use(...pos(busbar), 'part', () => inHand()?.part === busbar, 'the busbar');
use(-19.2, 1.315, -7.2, undefined, () => part(busbar).place.at === 'stand', 'the busbar on the stand');
// the tester finds the burnt stage
draw('tester');
for (const s of stages) use(...body(s), 'part', () => part(s).measured, 'measure a stage');
press('KeyQ');
const bad = stages.filter(s => part(s).damaged);
assert.equal(bad.length, 1, 'one stage is burnt');
const burnt = bad[0], slot = part(burnt).place.slot;
draw('torx_t20');
turnAll(M17, slot);
press('KeyQ');
use(...body(burnt), 'part', () => inHand()?.part === burnt, 'the burnt stage');
use(-15.3, 0.4, -7.1, 'place', () => part(burnt).place.at === 'bin', 'into the scrap bin');
const spare = V().parts.find(p => p.kind === 'power_stage' && p.place.at === 'shelf').id;
walk([-18.6, -6.0], [-18.7, -4.6]);
use(...pos(spare), 'part', () => inHand()?.part === spare, 'the spare stage from the shelf');
walk([-18.6, -6.2], BENCH);
use(-17.0, 1.03, -7.71, 'part', () => part(spare).place.at === 'slot', 'the spare into the module');
draw('torx_t20');
turnAll(M17, slot);
press('KeyQ');
// and back together, outer layer last
use(...pos(busbar), 'part', () => inHand()?.part === busbar, 'the busbar from the stand');
use(-17.0, 1.03, -7.71, 'part', () => part(busbar).place.at === 'slot', 'the busbar in');
draw('socket10');
turnAll(M17, 2);
press('KeyQ');
use(...pos(driver), 'part', () => inHand()?.part === driver, 'the driver from the stand');
use(-17.0, 1.03, -7.71, 'part', () => part(driver).place.at === 'slot', 'the driver in');
use(...pos(cover), 'part', () => inHand()?.part === cover, 'the cover from the stand');
use(-17.0, 1.03, -7.71, 'part', () => part(cover).place.at === 'slot', 'the cover on');
draw('torx_t20');
turnAll(M17, 0);
press('KeyQ');
use(-15.425, 1.125, -8.405, 'benchtest', () => part(M17).certified, 'the bench test');

// ---------- the menu lets go of held keys; the world goes on ----------
A.key('KeyW', true);
game.release();
assert.equal(A.input.f, 0, 'the menu lets go of W');
const before = A.hall.time();
A.step(0.05, 2);   // a slow or hidden frame: physics takes 50 ms, the world all 2 s
assert.ok(A.hall.time() - before >= 1999, 'the world clock takes the whole frame');

// ---------- the shift keeps: a reload replays the journal and the time since ----------
tick(60);
const saved = store.get('cascade.hangar-t3.v1');
const kept = Number(store.get('cascade.hangar-t3.v1.clock'));
assert.ok(kept > JSON.parse(saved).at(-1).at_ms, 'the time after the last act is kept');
const reload = await run({ THREE, ServiceHall: core.ServiceHall, canvas: {}, ui, storage, size: () => [1280, 720] });
const again = new core.ServiceHall(saved);
again.advance(kept);
assert.equal(reload.api.hall.view(), again.view(), 'a reload is the same hall at the kept time');
tick(30);
console.log(JSON.stringify({
  field, bench: { seconds: Math.round(V().time_ms / 1000) - field.seconds, commands: V().commands - field.commands },
  meshesDrawn: stats.draws, frames: stats.frames, counts: A.counts(), wallMs: Math.round(performance.now() - t0)
}, null, 2));
