// Check the middle level in Node, without a browser or a GPU: first the models (manager-model.mjs for the shop,
// district-model.mjs for the mayor one post above), then the
// page itself (manager-scene.mjs) played by the body: it walks on its legs, aims with its eyes, chooses on
// the stack by hand, moves a figurine on the holotable, opens and folds the strategic view, walks down to the
// floor. The renderer is a stub; the 2D canvases are stubs that measure text.
// Usage (from apps/greybox, after npm ci): node manager-check.mjs
// Each check names what it proves; the exit code is not 0 if one fails.
import * as REAL from 'three';
import { createShop, dayOf } from './manager-model.mjs';
import { createDistrict, DOCK_CAP } from './district-model.mjs';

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

// ---------- one post above: the mayor of the district ----------
// A week as the mayor: who takes the chair, what the governor's card gets, and how the mayor answers what rises.
function week(style, gov, o = {}) {
  const D = createDistrict(o.seed || 7);
  D.setPost('mayor');
  D.decide(D.openCards().find(c => c.kind === 'chair').id, 'p' + D.cand.find(c => c.style === style).id);
  D.decide('gov', gov);
  const seen = new Set();
  for (let h = 0; h < 24 * 7 + 1; h++) {
    D.advance(1);
    for (const c of D.openCards()) {
      seen.add(c.kind);
      if (c.kind === 'payask') D.decide(c.id, 'give');
      else if (c.kind === 'alarm') D.decide(c.id, o.alarm || 'leave');
      else if (c.kind === 'dockfull') D.decide(c.id, o.dock || 'wait');
      else if (c.kind === 'chair') D.decide(c.id, 'p' + D.cand.find(x => x.style === o.then).id);
    }
  }
  return {D, seen, made: D.d.days.map(x => x.made), shipped: D.d.days.map(x => x.shipped)};
}
// 6a. Taking the mayor's chair: the goal of the shop is the mayor's to send, and the manager's chair is empty.
{
  const D = createDistrict(7);
  check(D.openCards().length === 0 && D.decide('gov', 'both') === false, 'mayor: as the shop manager you have no district stack and cannot decide for the mayor');
  check(D.setPost('mayor') && D.shop.s.goal.state === 'none' && D.shop.openCards().length === 0, 'mayor: the shop waits for its goal from the mayor');
  check(D.openCards().at(-1).kind === 'chair' && D.openCards().some(c => c.kind === 'gov'), 'mayor: on the stack are the governor\'s goal and «Ваше кресло в цеху пусто»');
  const who = D.cand.find(c => c.style === 'smart'), n0 = D.shop.staff().length, total = D.shop.total();
  D.appoint(who.id);
  check(D.d.chair === null && D.shop.staff().length === n0, 'mayor: an appointment is an order, the person is still at the bench');
  D.advance(1.1);
  check(D.d.chair === who.id && D.shop.staff().length === n0 - 1 && D.shop.s.people.find(p => p.id === who.id).state === 'manager', 'mayor: an hour later he holds the chair, and the shop has one pair of hands less');
  check(D.shop.s.people.filter(p => p.state === 'coming').length === 1 && D.shop.total() === total, 'mayor: the shop looks for one person for the empty bench; people are conserved');
  D.decide('gov', 'push');
  check(D.shop.openCards().some(c => c.id === 'goal' && c.from === 'Мэр поселения'), 'mayor: the goal goes down to the shop as a card from the mayor');
  D.advance(1.5);
  const g = D.shop.s.cards.find(c => c.id === 'goal');
  check(g.state === 'done' && g.chosen === 'both', 'mayor: how to meet it, the manager decides himself', g.chosen);
  const P2 = createDistrict(7); P2.shop.decide('goal', 'hire');
  check(P2.setPost('mayor') === false, 'mayor: the post is chosen before the first decision, not in the middle of a week');
}
// 6b. The same choice one step up: press the one below (fast, free), pay for capacity (slow, costly), or both.
const good7 = week('smart', 'both');
check(good7.D.d.goal.state === 'done' && good7.shipped[6] >= 36, 'mayor: the right person and a second dock crew meet the governor\'s goal', `shipped ${good7.shipped.join(' ')}`);
check(good7.D.avg('fatigue') < 0.35 && good7.D.shop.s.quits === 0, 'mayor: and nobody in the shop is worn out');
const noDock = week('smart', 'push');
check(noDock.made[6] >= 36 && noDock.shipped[6] === DOCK_CAP && noDock.D.d.goal.state === 'failed' && noDock.D.d.dock.stock >= 10,
  'mayor: without the dock the shop makes enough, the fleet does not get it, the rest lies at the gate', `made ${noDock.made.join(' ')}; at the gate ${noDock.D.d.dock.stock}`);
check(noDock.seen.has('dockfull'), 'mayor: the dock puts «Модули лежат у ворот цеха» on the stack');
const onlyDock = week('smart', 'dock');
check(onlyDock.D.d.goal.state === 'failed' && onlyDock.made[6] < 30, 'mayor: a dock crew alone changes nothing: the shop was given no goal', onlyDock.made.join(' '));
// 6c. Who runs the shop shows only in work.
const hard = week('push', 'both');
check(hard.made[0] >= 30 && hard.made[6] < hard.made[0] - 10 && hard.D.shop.s.quits >= 1, 'mayor: a manager who presses gives output at once, then people wear out and leave',
  `made ${hard.made.join(' ')}; quit ${hard.D.shop.s.quits}`);
check(hard.seen.has('alarm') && !hard.D.d.log.some(l => /держ|отказ/i.test(l.text)), 'mayor: he does not report it; the clinic and the labour exchange do, later');
const soft = week('care', 'both');
check(soft.D.avg('fatigue') < 0.2 && soft.D.shop.s.quits === 0 && soft.D.d.goal.state === 'failed' && soft.shipped[6] >= 30,
  'mayor: a careful manager keeps the people and comes close, but late', `shipped ${soft.shipped.join(' ')}`);
// 6d. What the mayor can do when it goes wrong: a rule for the whole district, or another person in the chair.
const ruled = week('push', 'both', {alarm: 'rule8'});
check(ruled.D.d.rule8 && ruled.D.shop.s.regime === '3x8' && ruled.D.avg('fatigue') < 0.2 && ruled.D.shop.s.quits === 0, 'mayor: the rule «смены до 8 часов» saves the people; the goal is lost',
  `made ${ruled.made.join(' ')}`);
const swapped = week('push', 'both', {alarm: 'replace', then: 'care'});
const boss = swapped.D.shop.s.people.find(p => p.id === swapped.D.d.chair);
check(boss.name === 'Ольга Ким' && swapped.D.shop.s.people.find(p => p.name === 'Геннадий Климов').state === 'staff' && swapped.D.shop.s.regime === '3x8',
  'mayor: another person in the chair: the old one is back at the bench, the shop is back to 8 hours');
check(swapped.seen.has('payask') && swapped.D.d.budget === 6000 - 1500 - 600, 'mayor: her request for extra pay rises as a card and is paid from the district budget', `budget ${swapped.D.d.budget}`);
check(JSON.stringify(week('smart', 'both', {seed: 11}).shipped) === JSON.stringify(week('smart', 'both', {seed: 11}).shipped), 'mayor: determinism, one seed, one week');
console.log(`\nmayor: smart+both ${good7.shipped.join(' ')} | smart, no dock ${noDock.shipped.join(' ')} | push ${hard.made.join(' ')} | care ${soft.shipped.join(' ')}\n`);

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
const open = search => runPage({THREE, canvas: {}, ui: {cross(on) { crossOn = on; }}, size: () => [1280, 720], search, makeCanvas});
let page = open('?speed=1');
let A = page.api;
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

// 5a. Two posts, two places: you start at the shop table; the mayor stands at his own, 150 m over the settlement.
check(A.kit.position.lengthSq() === 0 && A.mayorFig.g.visible && A.mayorFig.g.position.y === A.S.OFF.y, 'posts: the shop manager sits over the shop; the mayor stands at his table in the town hall', `mayor at y ${A.mayorFig.g.position.y}`);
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
// ---------- the same page with the mayor's chair ----------
page = open('?speed=1&post=mayor');
A = page.api;
tick(3);
const DD = A.district, dd = DD.d;
const wpos = o => o.getWorldPosition(new REAL.Vector3());
// 11a. Two posts, two places: the mayor starts in the town hall, 150 m over the settlement; the live table came with him.
check(!A.mayorFig.g.visible, 'mayor page: the figure of the mayor is not drawn: the mayor is you');
check(A.P.pos.y === A.S.OFF.y && A.kit.position.equals(A.KO) && Math.hypot(A.P.pos.x - A.S.OFF.x, A.P.pos.z - A.S.OFF.z) < 3, 'mayor page: the mayor starts at his table in the town hall, 150 m up', `at (${A.P.pos.x.toFixed(1)}, ${A.P.pos.y}, ${A.P.pos.z.toFixed(1)})`);
check(A.S.CITY.z >= 12000 && A.S.stats().tiers > 300 && A.camera.far > A.S.CITY.z + 15000, 'mayor page: the megacity stands on the horizon, more than ten kilometres away', `${A.S.CITY.z / 1000} km, ${A.S.stats().tiers} blocks`);
const aimPanel = (z) => {
  const p = A.cardPanel, {width, height} = p.mesh.geometry.parameters;
  p.mesh.updateWorldMatrix(true, false);
  aimAt(p.mesh.localToWorld(new REAL.Vector3(((z.x + z.w / 2) / p.W - 0.5) * width, (0.5 - (z.y + z.h / 2) / p.H) * height, 0)));
};
// 12. The table at the scale of the district, the chair on the lectern.
check(A.scale === 'district' && dd.post === 'mayor', 'mayor page: the table shows the district');
check(A.cardZones().length === 3 && A.cardZones().every(z => /^p\d+$/.test(z.key)), 'mayor page: the top card asks who takes your chair in the shop', A.cardZones().map(z => z.label).join(', '));
// 13. The appointment by hand: a candidate's figurine onto «Кресло цеха».
const ahm = DD.cand.find(c => c.style === 'smart');
aimAt(wpos(A.dfigs.get(ahm.id)));
check(A.gazeHit && A.gazeHit.kind === 'dfig', 'mayor page: the eyes find the figurine of a person from the benches', A.label || '');
press('KeyE');
aimAt(new REAL.Vector3(A.TB.x, A.TB.top + 0.047, A.TB.z - 0.96).add(A.kit.position));
check(/назначить начальником цеха/.test(A.label || ''), 'mayor page: over the chair the visor says what the hand will do', A.label || '');
press('KeyE');
check(!A.held && dd.next && dd.next.id === ahm.id && dd.chair === null, 'mayor page: put on the chair, the order is given; he takes over in an hour (BODY-2, planning)');
check(A.cardZones().some(z => z.key === 'both') && !A.cardZones().some(z => /^p\d+$/.test(z.key)), 'mayor page: the chair card is closed, the governor\'s goal is on top');
DD.advance(1.1); tick(3);
const boss2 = A.people.get(ahm.id);
check(dd.chair === ahm.id && boss2 && boss2.g.position.y === A.OF.y && Math.hypot(boss2.g.position.x - A.MGR.x, boss2.g.position.z - A.MGR.z) < 0.01, 'mayor page: the manager stands at the table in the office, not at his bench');
// 14. The governor's card on the lectern, then the manager decides for the shop himself.
aimPanel(A.cardZones().find(z => z.key === 'both'));
check(A.gazeHit && A.gazeHit.kind === 'option', 'mayor page: the eyes find «И то и другое» on the governor\'s card', A.label || '');
press('KeyE');
check(dd.dock.crewAt != null && A.shop.s.goal.state === 'open' && A.shop.openCards().some(c => c.id === 'goal'), 'mayor page: E sends the goal to the shop and orders a second dock crew');
DD.advance(1.5); tick(3);
check(A.shop.s.cards.find(c => c.id === 'goal').state === 'done' && A.shop.s.regime === '2x12', 'mayor page: the shop\'s card was decided by its manager, not by you');
// 15. The lever turns the table to the shop; there the mayor only looks.
aimAt(wpos(A.knob));
check(A.gazeHit && A.gazeHit.kind === 'knob', 'mayor page: the eyes find the lever of the scale on the edge of the table', A.label || '');
press('KeyE');
check(A.scale === 'shop', 'mayor page: E turns the hologram to the shop');
const anyFig = A.shop.staff().filter(p => p.shift === 'A').sort((a, b) => wpos(A.figs.get(a.id)).distanceTo(eye()) - wpos(A.figs.get(b.id)).distanceTo(eye()))[0];
aimAt(wpos(A.figs.get(anyFig.id)));
check(!A.gazeHit && /смены ставит начальник цеха/.test(A.label || ''), 'mayor page: the shifts are the manager\'s: the mayor sees the figurine and cannot take it', A.label || '');
aimAt(wpos(A.knob)); press('KeyE');
check(A.scale === 'district', 'mayor page: the lever turns it back to the district');
// 16. The visor: the district view is yours, the shop view is for looking.
press('KeyV');
check(A.proj.on && A.proj.view === 'district', 'mayor page: V opens the view of the district');
const tabShop = A.zones().find(z => z.tab === 'shop');
A.proj.cx = (tabShop.x + tabShop.w / 2) / 1600; A.proj.cy = (tabShop.y + tabShop.h / 2) / 900; tick(2);
press('KeyE'); tick(12);
check(A.proj.view === 'shop' && !A.zones().some(z => z.person || z.card), 'mayor page: the shop view opens, with nothing to choose in it');
press('KeyV');
// 16a. Down to the street on the lift: the cabin carries the body, metre by metre.
walk([-24, 103.8], [-20.2, 103.8]);
aimAt(wpos(A.S.pick[0]));
check(A.gazeHit && A.gazeHit.kind === 'lift', 'lift: in the cabin the eyes find its panel', A.label || '');
press('KeyE');
let rideFrames = 0, longest = 0, prevY = A.P.pos.y;
while (A.S.L.y > 0 && rideFrames++ < 60 * 90) { tick(); longest = Math.max(longest, Math.abs(A.P.pos.y - prevY)); prevY = A.P.pos.y; }
check(A.P.pos.y === 0 && longest < 0.2 && rideFrames > 60 * 10 && Math.abs(A.camera.position.y - 1.65) < 1e-9, 'lift: the body rides 150 m down in the cabin, with no jump (no teleport, BODY-1)', `${(rideFrames / 60).toFixed(0)} s, the longest step ${longest.toFixed(2)} m`);
// 16b. On foot down the avenue and in through the shop gate: the turnstile is a passage now.
walk([-16, 103.8], [-8, 60], [0, 30], [0, 13], [0, 9]);
check(at(0, 9, 0.4) && A.P.pos.y === 0, 'gate: the body walks from the town hall down the avenue and in through the shop gate', `at (${A.P.pos.x.toFixed(1)}, ${A.P.pos.z.toFixed(1)})`);
walk([0, 16]);
check(A.P.pos.z > 15, 'gate: and out again, to the settlement');
// 16c. The shift goes home by the shift tram: out of the gate, onto the platform, and the tram takes them to the housing blocks.
check(A.S.dock.crews[0][0].g.visible && !A.S.dock.crews[1][0].g.visible, 'dock: one crew stands at the transport until the second is hired and has come');
const nextChange = () => { const h = A.shop.s.t % 24; return [6, 14, 18, 22, 30].map(b => b - h).filter(d => d > 0.2).sort((a, b) => a - b)[0]; };
DD.advance(nextChange() - 0.05); tick(30);
check(A.S.TRAM.here, 'tram: it stands at the works when the shift changes');
const onDutyBefore = new Set([...A.people.keys()]);
let boarded = 0, sawOutside = 0, farthest = 0, back = false;
for (let i = 0; i < 60 * 50; i++) {
  tick();
  const outside = [...A.people.values()].filter(f => f.state === 'none' && f.g.position.z > 13).length;
  sawOutside = Math.max(sawOutside, outside);
  farthest = Math.max(farthest, A.S.TRAM.z);
  if (farthest > 180 && A.S.TRAM.here) { back = true; break; }
}
boarded = [...onDutyBefore].filter(id => !A.people.has(id)).length;
check(sawOutside >= 2 && boarded >= 3, 'people: after the shift they walk out of the gate and get on the tram at the platform', `${sawOutside} on the platform at once, ${boarded} went home`);
check(farthest > 180 && back, 'tram: it runs to the housing blocks and is back at the works before the next shift', `as far as z ${farthest.toFixed(0)} m`);
// 16d. The sky keeps the clock of the bench.
const dayAt = h => { A.S.setDay(h); return A.S.sky.day; };
check(dayAt(12.5) === 1 && dayAt(2) === 0 && dayAt(19) > 0.2 && dayAt(19) < 0.7, 'sky: noon is light, two at night is dark, seven in the evening is dusk');
// 17. The mayor's own result on the floor: what the dock did not take lies by the gate.
DD.advance(6 + 48 + 0.5 - A.shop.s.t); tick(60);
const lying = A.crates.filter(m => m.visible).length;
check(dd.dock.stock > 0 && lying === Math.min(40, dd.dock.stock), 'mayor page: on day 3 crates lie by the gate, as many as the dock left', `${lying} crates; days ${dd.days.map(x => x.made + '/' + x.shipped).join(' ')}`);
DD.advance(3); tick(5);
check(dd.dock.crew && A.S.dock.crews[1][0].g.visible, 'dock: the second crew the mayor hired stands at the transport from day 3');
console.log(`\nscene: ${stats.frames} frames, ${stats.draws} draws in the last; ${JSON.stringify(A.stats())}`);
process.exit(failed ? 1 : 0);
