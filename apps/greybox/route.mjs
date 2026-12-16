// The route bot of «Первый день»: it plays the day by input, as a player does (keys, looking at a
// thing, E and F), at the fixed 60 Hz step of the page, and checks the rules on every step:
//   BODY-1  the camera is in the eyes of the body;
//   WORLD-1 nothing covers the view while the player plays (no curtain, no loading screen);
//   WORLD-2 the eyes move by at most v_max · dt in one step (no teleport);
//   WORLD-4 the route never leaves the page.
// Each check has a negative test in selfTest(): a bad frame must be refused, or the check is broken.
// Rules: docs/rules/body.md, docs/rules/world.md. Decision: docs/decisions/0029-the-route-bot.md.
// Run: CASCADE_PKG=<core> ROUTE=1 node measure.mjs day1.html node_modules/three/build/three.module.js

import {hallHands, fieldSwap} from './hall-route.mjs';

const DT = 1 / 60;
// The frame budget, confirmed by Alex on 2026-12-15, measured by measure.mjs without a GPU at a
// 1080p image (ADR 0014): CPU time of the page's frame, draw calls (shadows apart) and triangles.
// The route fails over the counts; the CPU time depends on the machine that runs it, so it reports.
export const BUDGET = {cpuMsPerFrame: 8, draws: 600, shadowDraws: 800, tris: 1.5e6};
const STRICT = ['draws', 'shadowDraws', 'tris'];
// What goes over the budget at each checkpoint: all of it for the report, the counts to fail on.
export function overBudget(checkpoints) {
  const over = Object.entries(checkpoints).flatMap(([name, c]) =>
    Object.entries(BUDGET).filter(([k, most]) => c[k] > most).map(([k, most]) => ({k, text: `${name}: ${k} ${c[k]} > ${most}`})));
  return {all: over.map(o => o.text), strict: over.filter(o => STRICT.includes(o.k)).map(o => o.text)};
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const fmt = p => p.map(n => n.toFixed(2)).join(', ');

// One step of the world, as the bot saw it.
//   eye: the camera; head: the eyes of the body; before: the eyes one step earlier;
//   limit: the fastest the body may move now, m/s; page and startPage: the address now and at the start;
//   shield: whether something covers the view.
export function audit(f, step = 0) {
  const off = dist(f.eye, f.head);
  if (off > 1e-6) throw new Error(`BODY-1: the camera is ${off.toFixed(3)} m from the eyes at step ${step}, see docs/rules/body.md`);
  const jump = dist(f.head, f.before), most = f.limit * DT + 1e-3;
  if (jump > most) throw new Error(`WORLD-2: a jump of ${jump.toFixed(2)} m at step ${step} (at most ${most.toFixed(2)} m), see docs/rules/world.md`);
  if (f.page !== f.startPage) throw new Error(`WORLD-4: the route left the page at step ${step}: ${f.page}, see docs/rules/world.md`);
  if (f.shield) throw new Error(`WORLD-1: something covers the view at step ${step}, see docs/rules/world.md`);
}

// The bad examples of the rules, as frames. Each must be refused by its own rule.
export function selfTest() {
  const good = {eye: [0, 1.65, 0], head: [0, 1.65, 0], before: [0, 1.65, 0.05], limit: 6, page: 'a', startPage: 'a', shield: false};
  audit(good);
  const bad = [
    ['BODY-1', {eye: [-18, 6, 0]}],                // a view from outside the body
    ['WORLD-2', {before: [0, 1.65, -40]}],          // a teleport of 40 m in one step
    ['WORLD-4', {page: 'workshop.html'}],           // a separate page for one task
    ['WORLD-1', {shield: true}],                    // a curtain over the view
  ];
  for (const [rule, change] of bad) {
    let refused = null;
    try { audit({...good, ...change}); } catch (e) { refused = e.message; }
    if (!refused || !refused.startsWith(rule + ':')) throw new Error(`The check of ${rule} let a bad frame through: ${JSON.stringify(change)}`);
  }
  // the budget: a checkpoint with too many draw calls fails; a slow CPU alone only reports
  if (overBudget({good: {draws: 300, shadowDraws: 400, tris: 4e5, cpuMsPerFrame: 5}}).all.length) throw new Error('The budget refused a good checkpoint');
  if (!overBudget({bad: {draws: 900}}).strict.length) throw new Error('The budget let 900 draw calls through');
  if (overBudget({slow: {cpuMsPerFrame: 40}}).strict.length) throw new Error('The budget failed on the CPU time of the machine');
}

// mechanic: call the mechanic of Hangar Т-3 for 450 кр instead of swapping the module by hand (ADR 0046).
// stop: the name of a checkpoint to stop at, for looking at the scene there (a picture, a debugger).
export function walkDay(G, {measure = () => ({}), view = globalThis, mechanic = false, stop = null} = {}) {
  const {P, S} = G;
  const startPage = view.location.href;
  let step = 0;
  const report = {checkpoints: {}, steps: 0};
  const fail = message => { throw new Error(message + ` (body at ${fmt(P.pos.toArray())}, step ${step})`); };

  function tick() {
    // the limit is the one of the state the body starts the step in: sitting down is still on foot
    const before = G.head().toArray(), limit = G.limit();
    G.simulate(DT);
    step++;
    audit({eye: (G.eyes ? G.eyes() : G.camera.position).toArray(), head: G.head().toArray(), before, limit,
      page: view.location.href, startPage, shield: G.shield()}, step);
  }
  function until(done, seconds, what) {
    for (let i = 0; i < seconds / DT; i++) { if (done()) return; tick(); }
    if (!done()) fail(`Not reached in ${seconds} s: ${typeof what === 'function' ? what() : what}`);
  }
  const wait = seconds => { for (let i = 0; i < seconds / DT; i++) tick(); };
  // W held for whoever walks the body: this page, or Hangar T-3 inside its walls
  const hold = (code, down) => G.hold ? G.hold(code, down) : down ? G.keys.add(code) : G.keys.delete(code);
  function walk(x, z, margin = 0.15) {
    try {
      until(() => {
        if (Math.hypot(x - P.pos.x, z - P.pos.z) < margin) return true;
        G.face(x, P.pos.y + 1.65, z);
        hold('KeyW', true);
        return false;
      }, 40, `walking to ${x}, ${z}`);
    } finally { hold('KeyW', false); G.keys.clear(); }
    wait(0.25);
  }
  // The thing with this name nearest to a point, where it is now.
  function find(name, near) {
    let best = null, d = Infinity;
    const v = G.camera.position.clone();
    G.scene.traverse(o => {
      if (o.userData.thing?.name !== name || !o.visible) return;
      o.getWorldPosition(v);
      const k = near ? dist(v.toArray(), near) : 0;
      if (k < d) { d = k; best = v.toArray(); }
    });
    if (!best) fail(`No thing named ${name}`);
    return best;
  }
  // Look at the thing and press E (use) or F (act). The page decides whether it is in reach.
  function press(name, near, key = 'use', after = 0.15) {
    const p = find(name, near);
    G.face(...p);
    G.cull();
    G.aim();
    const h = G.hover;
    if (!h || h.type !== 'thing' || h.data.name !== name) fail(`Looking at ${fmt(p)}, the eyes meet ${h?.data?.name || 'nothing'} instead of ${name}`);
    if (!h.near) fail(`${name} is out of reach (BODY-2)`);
    G[key]();
    wait(after);
  }
  // E at nothing: the hands put down what they hold.
  function putDown() {
    G.face(P.pos.x + 0.5, P.pos.y + 0.2, P.pos.z + 0.6);
    G.cull();
    G.aim();
    G.use();
    wait(0.15);
    if (G.held) fail('The hands did not let go');
  }
  const here = name => {
    report.checkpoints[name] = {t: +S.clock.toFixed(1), wallet: S.wallet, ...measure()};
    if (name === stop) throw {stopped: name, report};
  };
  // The core keeps every credit and gram (ADR 0030): the totals at the end are those of the start.
  if (!G.day) fail('The page runs without the world of the day in the core');
  const totals = () => [G.day.v.money_total, G.day.v.mass_total];
  const start = totals();

  // ---------- the hab, the corridor, the outside lift ----------
  const H = G.HOME;
  here('hab');
  walk(H.x + 41.9, H.z - 6.9);
  walk(H.x + 41.9, H.z - 9.1);
  walk(H.x + 42.2, H.z - 28.55);
  walk(H.x + 43.0, H.z - 29.3);
  walk(H.x + 57.4, H.z - 29.3);
  press('Пульт лифта', [56.34, H.y + 1.21, H.z - 27.96]);
  until(() => !G.tlift.moving && Math.abs(P.pos.y - (H.y + G.HUB)) < 0.1, 40, 'the outside lift down to the hub');
  // ---------- the hub and the metro to the spaceport ----------
  walk(45.2, H.z - 29.3);
  walk(45.2, H.z - 43.2);
  walk(42.4, H.z - 43.2);
  here('metro');
  until(() => G.train.state === 'stop' && G.train.s > 1000 && G.train.open > 0.95, 100, 'the metro at the spaceport');
  walk(46.0, -50.2);
  walk(46.0, -29.3);
  walk(57.4, -29.3);
  press('Пульт лифта', [56.34, 1.21, -27.96]);                 // E: down a stop
  until(() => !G.cabin.moving && Math.abs(P.pos.y + 60) < 0.1, 30, 'the spaceport lift down to the repair floor');
  // ---------- the parts shop by the lift: a crate for the station, carried by hand ----------
  walk(53.0, -29.3);
  walk(50.5, -28.4);
  const before = S.wallet;
  press('Ящик запчастей', [51.5, -58.8, -27.35]);
  if (G.held?.userData.kind !== 'crate' || S.wallet !== before - 60) fail('The crate was not bought');
  // the hand feels the mass the core keeps (the tactile slice: weight without a number)
  const crateKg = G.day.v.things.find(t => t.id === 6).mass_g / 1000;
  if (G.heldKg !== undefined && Math.abs(G.heldKg - crateKg) > 1e-9) fail(`The hand feels ${G.heldKg} kg, the core keeps ${crateKg} kg`);
  here('crate');
  // ---------- down to the hangars (ADR 0042): the lift, a corridor, hangar 12, a corridor, Hangar T-3 ----------
  walk(53.0, -29.3);
  walk(57.4, -29.3);
  press('Пульт лифта', [56.34, -58.79, -27.96]);               // E: down a stop, to the hangars
  until(() => !G.cabin.moving && Math.abs(P.pos.y + 90) < 0.1, 30, 'the spaceport lift down to the hangars');
  walk(53.0, -29.3);
  walk(49.0, -29.3);                                           // through the east door of hangar 12
  walk(48.5, -26.0);
  here('hangar');
  const T = G.T3_AT, door = -25.7, L = (x, z) => [T[0] + x, T[2] + z];   // a point of the hall, in the world
  walk(-22.0, door);                                           // across hangar 12 to its west door
  walk(-40.0, door);                                           // the corridor
  walk(...L(26, door - T[2]));                                 // through the east door of the hall
  if (!G.inHall) fail('The body did not pass into Hangar T-3');
  // the crate up the ramp of «Стриж», into its hold
  walk(...L(12, 14.3));
  walk(...L(12, -17));
  walk(...L(0, -17));
  walk(...L(0, -15.2));
  walk(...L(0, -9.0));
  const bay = G.STRIZH.hold;
  press('Трюм «Стрижа»', [T[0] + bay[0], T[1] + 1.91, T[2] + bay[2]]);
  if (G.held || G.day.inSpot('ship_hold')?.id !== 6) fail('The crate is not in the hold of «Стриж»');
  here('loaded');
  // ---------- the work order, then the field swap of the power module by hand (hall-route.mjs) ----------
  walk(...L(0, -15.2));
  walk(...L(-12, -17));
  walk(...L(-24, -10.6));                                      // the work order on its stand
  G.face(T[0] - 23.9, T[1] + 1.3, T[2] - 12);
  here('hangar-t3');
  walk(...L(-20.6, -10.6));                                    // in front of the shadow board
  const hands = hallHands({A: G.t3.api, tick, heard: G.hallHeard, check: (ok, message) => { if (!ok) fail(message); }, look: () => G.cull()});
  if (mechanic) {
    // the mechanic of Т-3 for 450 кр does the same swap with his own hands (ADR 0046); the player stands aside
    hands.walk([-20.6, -6.4], [-18.6, -6.2], [-17.6, -7.15]);
    const paidBefore = S.wallet;
    hands.use(-16.87, 1.12, -8.4, 'hire', () => G.t3.api.V().mech_hired, 'call the mechanic');
    if (S.wallet !== paidBefore - 450) fail(`The mechanic was not paid 450: ${paidBefore} → ${S.wallet}`);
    hands.walk([-18.6, -6.2], [-20.6, -6.4], [-20.6, -10.6]);
    until(() => G.day.v.hall.cleared && !G.t3.api.V().mech_hired, 600, () => 'the mechanic swaps the module, at step ' + G.t3.api.mech.i + ': ' + JSON.stringify(G.t3.api.mech.plan[G.t3.api.mech.i]?.[0]) + ' ' + (G.t3.api.mech.why || ''));
    hands.walk([-20.6, -10.6], [-12, -17], [0, -15.2], [0, -7.4], [0, -4.9], [0, -3.4], [0, -2.2]);
  } else {
    // the port's swap (ADR 0050); all is well after it, no check is needed (vision 10.1); then into the ship
    fieldSwap(hands);
    hands.walk([-6, -16], [0, -15.2], [0, -7.4], [0, -4.9], [0, -3.4], [0, -2.2]);
  }
  if (!G.day.v.hall.cleared) fail('Hangar T-3 did not clear «Стриж»');
  here('ready');
  // ---------- the first flight: to the cockpit, into the seat, out through the gate of the hall ----------
  hands.walk([0, -2.2], [0, 2.0], [0, 3.6], [0.6, 4.1]);
  hands.use(0, 2.43, 4.9, 'seat', () => !!S.flight, 'the pilot sits down');
  // the port's dispatcher gave a window on the radio when the hall cleared the ship (ADR 0045)
  if (G.radioLog && !G.radioLog.some(t => /вылет разрешён/.test(t))) fail('The port dispatcher gave no window to leave');
  here('takeoff');
  // ---------- the flight to station ST-400, in the same world, 405 km up ----------
  until(() => S.flight?.phase === 'docked', 400, () => 'landing on the pad of ST-400, now ' + S.flight?.phase);
  here('docked');
  G.act();                                                     // F: stand up from the seat
  until(() => !S.flight, 5, 'standing up');
  const D = G.DOCK;
  walk(D.x, D.z + 3.6);                                        // out of the cockpit, aft through the living room
  walk(D.x, D.z + 2.0);
  walk(D.x, D.z - 3.5);
  walk(D.x, D.z - 5.0);                                        // the door of the hold
  if (G.day.inSpot('ship_hold')?.id !== 6) fail('The crate did not fly with the ship');
  press('Ящик запчастей', [D.x + bay[0], D.y + bay[1], D.z + bay[2]]);
  if (G.held?.userData.kind !== 'crate') fail('The crate is not in the hands');
  walk(D.x, D.z - 8.0);
  walk(D.x, D.z - 14.4);                                       // down the ramp, onto the pad
  walk(D.x - 12, D.z - 14.4);
  walk(D.x - 12, D.z);
  walk(D.x - 20, D.z);                                         // through the door of the hub
  walk(D.x - 29, D.z + 6.9);
  here('station');
  const paid = S.wallet;
  press('Приёмка грузов', [D.x - 29, D.y + 1.05, D.z + 8.7]);  // the station pays for the delivery
  if (G.held || S.wallet !== paid + 140) fail('The station did not take the crate or did not pay');
  here('delivered');
  // ---------- home: back in the seat, down into Hangar T-3, stand up ----------
  walk(D.x - 20, D.z);
  walk(D.x - 12, D.z);
  walk(D.x - 12, D.z - 14.4);
  walk(D.x, D.z - 14.4);
  walk(D.x, D.z - 8.0);                                        // up the ramp
  walk(D.x, D.z - 3.5);
  walk(D.x, D.z + 2.0);
  walk(D.x, D.z + 3.6);
  walk(D.x + 0.6, D.z + 4.1);
  press('Кресло пилота', [D.x, D.y + 2.43, D.z + 4.9], 'act');
  if (!S.flight?.home) fail('The pilot did not leave the station');
  until(() => S.flight?.phase === 'landed', 400, () => 'landing in Hangar T-3, now ' + S.flight?.phase);
  here('landed');
  G.act();                                                     // F: stand up at home
  until(() => S.ended, 5, 'the end of the day');
  here('end');
  if (totals().join() !== start.join()) fail(`Money or mass changed: ${start} at the start, ${totals()} at the end`);
  // the debug teleport (ADR 0038) is for development only: a real play of the day has none
  if (G.day.v.warps) fail(`WORLD-2: the day used ${G.day.v.warps} debug teleports (Act::Warp)`);
  if (!G.day.v.hall.cleared || G.day.v.seated) fail('The core does not see «Стриж» cleared and the pilot on foot');
  const c = G.craft.g.position;
  if (Math.hypot(c.x - T[0], c.y - T[1], c.z - T[2]) > 0.01 || G.t3.api.shipGroup.parent !== G.t3.api.group) fail('«Стриж» is not back in Hangar T-3');
  if (!G.inHall) fail('The body did not stand up in Hangar T-3');
  // S-12 stays in Б-12, unrepaired: the day flew «Стриж»
  if (G.day.v.ready) fail('S-12 was repaired, but the day does not lead to Б-12');
  const over = overBudget(report.checkpoints);
  report.budget = {confirmed: BUDGET, over: over.all};
  if (over.strict.length) fail('Frame budget: ' + over.strict.join('; '));
  report.steps = step;
  report.wallet = S.wallet;
  report.core = {money: G.day.v.money, journal: JSON.parse(G.day.world.journal()).length};
  return report;
}
