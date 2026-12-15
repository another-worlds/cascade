// Check the middle level in Node, without a browser or a GPU: first the model (manager-model.mjs), then the
// page itself (manager-scene.mjs) played by the body: it walks on its legs, aims with its eyes, chooses on
// the stack by hand, moves a figurine on the holotable, opens and folds the strategic view, walks down to the
// floor. The renderer is a stub; the 2D canvases are stubs that measure text.
// Usage (from apps/greybox, after npm ci): node manager-check.mjs
// Each check names what it proves; the exit code is not 0 if one fails.
import * as REAL from 'three';
import { createShop, dayOf } from './manager-model.mjs';

let failed = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' — ' + detail : ''}`); if (!ok) failed++; };
const run = (setup, days, seed = 7) => {
  const m = createShop(seed);
  setup(m);
  m.advance(24 * days);
  return m;
};
const good = m => m.s.days.map(d => d.good);
const avg = (m, k) => { const a = m.staff(); return a.reduce((x, p) => x + p[k], 0) / a.length; };

// 1. Without a decision the shop holds its old output, and the goal card waits on the stack.
const base = run(() => {}, 7);
const b = good(base);
check(b.every(x => x >= 19 && x <= 29), 'base: about 24 good modules a day with three shifts of 8 hours', b.join(' '));
check(base.openCards().some(c => c.id === 'goal'), 'base: the goal card is still on the stack');
check(base.s.goal.state === 'failed', 'base: the goal of 36 is not met by itself');

// 2. Overtime is fast, then fatigue eats it: output and scrap move the wrong way day after day.
const ot = run(m => m.decide('goal', 'overtime'), 7);
const o = good(ot);
check(o[0] >= 32, 'overtime: day 1 reaches about 36 at once', o.join(' '));
check(o[6] < o[1] - 5, 'overtime: by day 7 fatigue pulls output down', `${o[1]} → ${o[6]}`);
check(ot.s.days[6].scrap > ot.s.days[0].scrap, 'overtime: scrap grows with fatigue', `${ot.s.days[0].scrap} → ${ot.s.days[6].scrap}`);
check(avg(ot, 'fatigue') > 0.5 && avg(ot, 'mood') > 0.4, 'overtime: fatigue and discontent pile up', `fatigue ${avg(ot, 'fatigue').toFixed(2)}, discontent ${avg(ot, 'mood').toFixed(2)}`);
check(ot.openCards().some(c => c.kind === 'tired') || ot.s.cards.some(c => c.kind === 'tired'), 'overtime: the shift master puts «люди валятся с ног» on the stack');

// 3. Hiring is slow and costly, but it lasts; the newcomers come from the labour pool.
const total0 = createShop(7).total();
const hi = run(m => m.decide('goal', 'hire'), 7);
const h = good(hi);
const newcomers = hi.staff().filter(p => p.isNew);
check(h[0] <= 29, 'hire: day 1 has no new hands yet', String(h[0]));
check(newcomers.length === 6, 'hire: six newcomers are in the shop by day 7', String(newcomers.length));
check(h[6] > b[6] + 3, 'hire: by day 7 the shop makes more than without a decision', `${b[6]} → ${h[6]}`);
check(avg(hi, 'fatigue') < 0.2, 'hire: nobody is worn out', avg(hi, 'fatigue').toFixed(2));
check(hi.total() === total0 && hi.s.people.filter(p => p.state === 'pool').length === 6, 'hire: people are conserved, the pool gave six');
check(hi.s.fund < createShop(7).s.fund - 1800, 'hire: the search costs money at once');

// 4. The plan on the table takes effect from the next 06:00, not at once.
const pl = createShop(7);
const ira = pl.staff()[0];
pl.advance(2);
pl.plan(ira.id, 'B');
check(ira.shift === 'A' && ira.planShift === 'B', 'plan: the move waits for the turn of the day');
pl.advance(24);
check(ira.shift === 'B' && dayOf(pl.s.t) === 2, 'plan: from day 2 the person works shift B');
pl.plan(ira.id, 'rest');
pl.advance(24);
check(ira.off === true && ira.fatigue < 0.05, 'plan: a day off rests the person');

// 5. The choice has a good answer: hire and work long hours until the newcomers come, put a strong veteran
//    in the third shift as a mentor, go back to three shifts of 8 when the new people are in place.
const smart = createShop(7);
smart.decide('goal', 'both');
let mentored = false;
for (let h = 0; h < 24 * 7; h++) {
  smart.advance(1);
  const c = smart.openCards();
  for (const x of c) if (x.kind === 'back') smart.decide(x.id, 'yes');
  for (const x of c) if (x.kind === 'tired') smart.decide(x.id, 'rest');
  for (const x of c) if (x.kind === 'pay') smart.decide(x.id, 'pay');
  if (!mentored && smart.staff().some(p => p.isNew)) {
    const vets = smart.staff().filter(p => !p.isNew).sort((a, b) => b.skill - a.skill);
    smart.plan(vets[0].id, 'C'); smart.plan(vets[1].id, 'C'); mentored = true;
  }
}
const sm = good(smart);
check(smart.s.goal.state === 'done', 'a good plan meets the goal of 36 on day 7', sm.join(' '));
check(avg(smart, 'fatigue') < 0.35, 'a good plan leaves nobody worn out', avg(smart, 'fatigue').toFixed(2));

// 6. The same seed gives the same week.
check(JSON.stringify(good(run(m => m.decide('goal', 'both'), 7, 11))) === JSON.stringify(good(run(m => m.decide('goal', 'both'), 7, 11))), 'determinism: one seed, one week');

console.log(`\nbase ${b.join(' ')}\novertime ${o.join(' ')}\nhire ${h.join(' ')}\nboth ${good(run(m => m.decide('goal', 'both'), 7)).join(' ')}\n`);

// ---------- the page, played by the body ----------
function ctx2d() {
  const t = {font: '16px a'};
  return new Proxy(t, {
    get(o, k) {
      if (k === 'measureText') return s => ({width: String(s).length * (parseFloat((/(\d+(\.\d+)?)px/.exec(o.font) || [])[1]) || 16) * 0.55});
      if (k in o) return o[k];
      return () => {};
    },
    set(o, k, v) { o[k] = v; return true; },
  });
}
const makeCanvas = (w = 0, h = 0) => ({width: w, height: h, getContext: () => ctx2d()});
globalThis.document = {createElement: () => makeCanvas()};
const stats = {frames: 0, draws: 0};
class StubRenderer {
  setPixelRatio() {} setSize() {}
  render(scene, camera) {
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    let d = 0; scene.traverseVisible(o => { if (o.isMesh || o.isLine) d++; });
    stats.draws = d; stats.frames++;
  }
}
const THREE = {...REAL, WebGLRenderer: StubRenderer};
let crossOn = null;
const {run: runPage} = await import('./manager-scene.mjs');
const page = runPage({THREE, canvas: {}, ui: {cross(on) { crossOn = on; }}, size: () => [1280, 720], search: '?speed=1', makeCanvas});
const A = page.api;
let now = 0;
const dt = 1 / 60;
const tick = (n = 1) => { for (let i = 0; i < n; i++) { now += 1000 * dt; page.frame(now); } };
const press = code => { A.key(code, true); tick(); A.key(code, false); tick(); };
const eye = () => new REAL.Vector3(A.P.pos.x, A.P.pos.y + 1.65, A.P.pos.z);
function aimAt(p) {
  const e = eye(), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z;
  A.P.yaw = Math.atan2(-dx, -dz);
  A.P.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  tick(2);
}
function walk(...points) {
  for (const [x, z] of points) {
    for (let i = 0; i < 60 * 30 && Math.hypot(x - A.P.pos.x, z - A.P.pos.z) > 0.15; i++) {
      A.P.yaw = Math.atan2(-(x - A.P.pos.x), -(z - A.P.pos.z));
      A.keys.add('KeyW'); tick();
    }
    A.keys.delete('KeyW'); tick();
  }
}
const at = (x, z, d = 0.3) => Math.hypot(A.P.pos.x - x, A.P.pos.z - z) < d;
tick(3);

// 6. The camera is the eyes of the body, and the start is in the office at the table.
check(Math.abs(A.camera.position.y - (A.P.pos.y + 1.65)) < 1e-9 && A.P.pos.y === A.OF.y, 'body: the camera is in the eyes, the body stands on the office floor (BODY-1)');
check(stats.draws > 100 && stats.frames >= 3, 'page: the scene draws without errors', `${stats.draws} draws`);

// 7. The stack of decisions: look at an option on the top card and press E.
const zone = A.cardZones().find(z => z.key === 'both');
const cp = A.cardPanel;
const uv = {u: (zone.x + zone.w / 2) / cp.W, v: 1 - (zone.y + zone.h / 2) / cp.H};
const {width: cw, height: chh} = cp.mesh.geometry.parameters;
const local = new REAL.Vector3((uv.u - 0.5) * cw, (uv.v - 0.5) * chh, 0);
cp.mesh.updateWorldMatrix(true, false);
aimAt(cp.mesh.localToWorld(local));
check(A.gazeHit && A.gazeHit.kind === 'option' && A.gazeHit.z.key === 'both', 'stack: the eyes find the option «И то и другое» (hire and overtime) on the card', A.label || '');
press('KeyE');
const goal = A.shop.s.cards.find(c => c.id === 'goal');
check(goal.state === 'done' && goal.chosen === 'both' && A.shop.s.regime === '2x12', 'stack: E chooses it; the shop goes to two shifts of 12 hours');
check(A.shop.s.people.filter(p => p.state === 'coming').length === 6, 'stack: six people are on their way from the district pool');

// 8. The holotable: from across the office a figurine is out of reach; at the table, take the figurine of a
//    veteran of shift A and put it in sector C.
walk([-4.0, -10.5]);
const far = A.shop.staff().find(p => p.shift === 'A');
aimAt(A.figs.get(far.id).position);
check(!A.gazeHit && !/E —/.test(A.label || ''), 'table: 3 m away the eyes see the figurine but the hand does not reach it (BODY-2)', A.label || '');
walk([A.START.x, A.START.z]);
// the figurine of shift A nearest to the eyes: nothing stands in front of it
const vet = A.shop.staff().filter(p => p.shift === 'A').sort((a, b) => A.figs.get(a.id).position.distanceTo(eye()) - A.figs.get(b.id).position.distanceTo(eye()))[0];
aimAt(A.figs.get(vet.id).position);
check(A.gazeHit && A.gazeHit.kind === 'fig' && A.gazeHit.id === vet.id, 'table: the eyes find the figurine within reach', A.label || '');
press('KeyE');
check(A.held && A.held.id === vet.id, 'table: E takes it into the hand');
const cA = -Math.PI * 0.25 + 0.08;
aimAt(new REAL.Vector3(A.TB.x + Math.cos(cA) * 0.96, A.TB.top + 0.047, A.TB.z + Math.sin(cA) * 0.96));
press('KeyE');
check(!A.held && vet.planShift === 'C' && vet.shift === 'A', 'table: put on sector C, the plan changes now and the person waits for 06:00 (BODY-2, planning)');
check(A.place(vet) === 'C' && A.figs.get(vet.id).userData.mark.visible, 'table: the figurine stands in C with a mark «moved»');

// 9. The strategic view anywhere: V opens it, the eyes choose, a step folds it.
press('KeyV');
check(A.proj.on && crossOn === false, 'visor: V opens the projection; the world goes on behind it (WORLD-3)');
const t0 = A.shop.s.t;
tick(30);
check(A.shop.s.t > t0, 'visor: game time runs while the projection is open', `${(A.shop.s.t - t0).toFixed(3)} h`);
const yaw0 = A.P.yaw;
const target = A.zones().find(z => z.person && z.shift === 'rest');
A.proj.cx = (target.x + target.w / 2) / 1600; A.proj.cy = (target.y + target.h / 2) / 900; tick(2);
A.look(0, 0);
press('KeyE');
const restP = A.shop.s.people.find(p => p.id === target.person);
check(restP.planOff === true && A.P.yaw === yaw0, 'visor: the eyes point at «О» in the list, E gives a day off; the head did not turn');
A.keys.add('KeyW'); tick(); A.keys.delete('KeyW'); tick();
check(!A.proj.on && /Шаг/.test(A.proj.why), 'visor: a step folds the projection (the body is in the world)');

// 10. Down to the floor: through the door, the stairs, to a working person; the view opens anywhere and a person close folds it.
walk([4.8, -11.0], [7.0, -11.2], [14.3, -11.25]);
check(A.P.pos.y < 0.01 && at(14.3, -11.25), 'body: down the stairs on its legs', `(${A.P.pos.x.toFixed(2)}, ${A.P.pos.y.toFixed(2)}, ${A.P.pos.z.toFixed(2)})`);
walk([14.2, -9.0], [14.2, -1.5]);
press('KeyV');
check(A.proj.on, 'visor: the strategic view opens on the floor too');
press('KeyV');
const worker = [...A.people.entries()].map(([id, f]) => ({id, f})).filter(({f}) => f.state === 'bench' && !f.path.length && f.g.position.z < 2)
  .sort((a, b) => b.f.g.position.x - a.f.g.position.x)[0];
const wp = worker.f.g.position;
walk([wp.x + 1.4, wp.z - 1.2]);
walk([wp.x + 0.75, wp.z - 0.55]);
press('KeyV');
tick(2);
check(!A.proj.on && /Сигнал тела/.test(A.proj.why), 'visor: a person within a metre folds the projection', A.proj.why);

// 11. The result shows below after game time: the newcomers walk in through the gate in orange.
A.shop.advance(6 + 48 + 16.5 - A.shop.s.t); tick(2);   // day 3, 22:30: the night shift C comes in
for (let i = 0; i < 3; i++) { A.shop.advance(0.5); tick(60); }
const newOnFloor = [...A.people.entries()].filter(([id, f]) => f.isNew).length;
const arrived = A.shop.staff().filter(p => p.isNew).length;
check(arrived >= 4 && newOnFloor >= 1, 'floor: by the night of day 3 the newcomers have come in and work the night shift, in orange', `arrived ${arrived}, on the floor now ${newOnFloor}`);
const tiredOnes = A.shop.staff().filter(p => !p.isNew && p.fatigue > 0.2).length;
check(tiredOnes >= 4, 'floor: two shifts of 12 hours have tired the veterans', `${tiredOnes} with fatigue over 20 %`);
check(A.shop.openCards().length >= 1, 'stack: the shop itself puts new cards on the stack', A.shop.openCards().map(c => c.title).join('; '));
console.log(`\nscene: ${stats.frames} frames, ${stats.draws} draws in the last; ${JSON.stringify(A.stats())}`);
process.exit(failed ? 1 : 0);
