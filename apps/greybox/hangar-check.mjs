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
const heard = { text: '' };
const ui = { focus() {}, notice(t) { if (t) heard.text = t; } };
const { run } = await import('./hangar-scene.mjs');
const game = await run({ THREE, ServiceHall: core.ServiceHall, canvas: {}, ui, storage, size: () => [1280, 720] });
const A = game.api;
const V = () => A.V();
const dt = 1 / 60;
let now = 0;
const tick = (n = 1) => { for (let i = 0; i < n; i++) { now += 1000 * dt; game.frame(now); } };
tick(2);

// ---------- the body: the hands of the hall, shared with the route bot of «Первый день» ----------
const { hallHands, fieldSwap, fieldSwapFrontier } = await import('./hall-route.mjs');
const h = hallHands({ A, tick: () => tick(), heard, check: (ok, message) => assert.ok(ok, message) });
const { walk, use, press, draw, turnAll, takeTool, returnTool, pos, part, inHand } = h;
// a power stage: aim beside its two screws, at its body
const body = id => { const [x, y, z] = pos(id); return [x + 0.05, y + 0.02, z]; };
const kid = (m, slot) => V().parts.find(p => p.place.at === 'slot' && p.place.asm === m && p.place.slot === slot).id;

const t0 = performance.now();
// ---------- field: swap the module at an ordinary port, the first day (hall-route.mjs, ADR 0050) ----------
const { M17 } = fieldSwap(h);
const field = { seconds: Math.round(V().time_ms / 1000), commands: V().commands };

// ---------- bench: open the dead module in layers ----------
walk([-8, -1.5], [-12, -3], [-20.6, -6.4]);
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

// ---------- the frontier: a damaged bay raises the port a step; the manual swap of ADR 0043 still plays ----------
const store2 = new Map();
const storage2 = { getItem: k => store2.get(k) ?? null, setItem: (k, v) => store2.set(k, String(v)), removeItem: k => store2.delete(k) };
const far = await run({ THREE, ServiceHall: core.ServiceHall, canvas: {}, ui, storage: storage2, size: () => [1280, 720], conditions: { bay_damaged: true } });
let now2 = 0;
const tick2 = () => { now2 += 1000 * dt; far.frame(now2); };
tick2(); tick2();
assert.equal(far.api.V().profile, 'frontier', 'a damaged bay is the frontier');
const h2 = hallHands({ A: far.api, tick: tick2, heard, check: (ok, message) => assert.ok(ok, message) });
fieldSwapFrontier(h2);
const frontier = { seconds: Math.round(far.api.V().time_ms / 1000), commands: far.api.V().commands };
console.log(JSON.stringify({
  field, bench: { seconds: Math.round(V().time_ms / 1000) - field.seconds, commands: V().commands - field.commands }, frontier,
  meshesDrawn: stats.draws, frames: stats.frames, counts: A.counts(), wallMs: Math.round(performance.now() - t0)
}, null, 2));
