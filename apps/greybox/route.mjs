// The route bot of «Первый день»: it plays the day by input, as a player does (keys, looking at a
// thing, E and F), at the fixed 60 Hz step of the page, and checks the rules on every step:
//   BODY-1  the camera is in the eyes of the body;
//   WORLD-1 nothing covers the view while the player plays (no curtain, no loading screen);
//   WORLD-2 the eyes move by at most v_max · dt in one step (no teleport);
//   WORLD-4 the route never leaves the page.
// Each check has a negative test in selfTest(): a bad frame must be refused, or the check is broken.
// Rules: docs/rules/body.md, docs/rules/world.md. Decision: docs/decisions/0029-the-route-bot.md.
// Run: CASCADE_PKG=<core> ROUTE=1 node measure.mjs day1.html node_modules/three/build/three.module.js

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

// mechanic: hire the mechanic of Б-16 at the terminal instead of repairing by hand.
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
  press('Пульт лифта', [56.34, 1.21, -27.96]);
  until(() => !G.cabin.moving && Math.abs(P.pos.y + 60) < 0.1, 30, 'the spaceport lift down to the repair floor');
  // ---------- booth Б-12: the repair by hand ----------
  walk(27.97, -29.3);
  walk(27.97, -25.0);
  here('booth');
  if (S.slot !== 'burnt' || S.fuse !== 'fuseBurnt') fail('The ship must start broken');
  if (mechanic) {
    press('Терминал бокса', [28.98, -58.73, -26], 'act');     // hire the mechanic, 450 кр
    if (!G.mech) fail('The mechanic was not hired');
    until(() => S.slot === 'fresh' && S.fuse === 'new', 180, () => 'the mechanic repairs the ship: ' + JSON.stringify(G.mech));
    until(() => !G.mech, 120, 'the mechanic goes back to Б-16');
  } else {
    press('Терминал бокса', [28.98, -58.73, -26]);              // order a module, 320 кр
    if (!S.order) fail('The terminal took no order');
    walk(24.0, -24.2);
    walk(17.6, -24.2);
    press('Ваш корабль', [17.6, -58.1, -22.4], 'use', 1.2);     // open the service hatch
    press('Силовой модуль', [17.6, -58.1, -22.12]);             // the burnt module into the hands
    if (G.held?.userData.kind !== 'burnt') fail('The burnt module is not in the hands');
    walk(27.0, -24.2);                                           // around the nose of the ship
    walk(27.0, -16.0);
    walk(27.5, -15.4);
    until(() => !S.order && !S.belt, 20, 'the new module on the conveyor');
    press('Приёмный порт', [27.5, -58.8, -12.91]);              // the burnt one goes back, +40 кр
    if (G.held) fail('The port did not take the burnt module');
    press('Силовой модуль', [27.5, -58.95, -14.2]);             // the new one into the hands
    if (G.held?.userData.kind !== 'fresh') fail('The new module is not in the hands');
    walk(27.0, -16.0);
    walk(27.0, -24.2);
    walk(17.6, -24.2);
    press('Ваш корабль', [17.6, -58.1, -22.4]);                 // into the slot
    if (S.slot !== 'fresh') fail('The new module is not in its slot');
    // the fuse, inside the ship: up the ramp at the stern
    walk(12.2, -24.2);                                           // to the foot of the ramp, past the bench
    walk(12.2, -21.6);
    walk(10.75, -21.6);
    walk(10.75, -19.9);
    walk(15.0, -19.9);
    walk(21.0, -20.4);
    press('Силовой щит', [21.32, -57.9, -21.64], 'use', 1.2);   // open the power panel
    press('Предохранитель', [21.8, -57.9, -21.63]);             // the burnt fuse into the hands
    putDown();
    press('Шкафчик корабля', [21.7, -58, -18.72], 'use', 1.2);  // open the locker
    press('Предохранитель', [21.7, -58.01, -18.4]);             // the spare fuse
    press('Силовой щит', [21.32, -57.9, -21.64]);               // into the panel
    walk(15.0, -19.9);                                         // down the ramp
    walk(10.75, -19.9);
    walk(10.75, -21.6);
    walk(12.2, -21.6);
    walk(12.2, -24.2);
  }
  if (!(S.slot === 'fresh' && S.fuse === 'new')) fail('The ship is not repaired');
  here('repaired');
  // ---------- the parts shop: a crate for the station, carried by hand into the cargo bay ----------
  walk(27.97, -25.0);
  walk(27.97, -29.3);
  walk(50.5, -28.4);
  const before = S.wallet;
  press('Ящик запчастей', [51.5, -58.8, -27.35]);
  if (G.held?.userData.kind !== 'crate' || S.wallet !== before - 60) fail('The crate was not bought');
  // the hand feels the mass the core keeps (the tactile slice: weight without a number)
  const crateKg = G.day.v.things.find(t => t.id === G.held.userData.id).mass_g / 1000;
  if (G.heldKg !== undefined && Math.abs(G.heldKg - crateKg) > 1e-9) fail(`The hand feels ${G.heldKg} kg, the core keeps ${crateKg} kg`);
  here('crate');
  walk(27.97, -29.3);
  walk(27.97, -24.2);
  walk(12.2, -24.2);                                           // to the ramp, as before
  walk(12.2, -21.6);
  walk(10.75, -21.6);
  walk(10.75, -19.9);
  walk(15.0, -19.9);
  press('Грузовой отсек', [14.4, -58.99, -19.9]);
  if (G.held || G.day.inSpot('ship_hold')?.id !== 6) fail('The crate is not in the cargo bay');
  walk(10.75, -19.9);
  walk(10.75, -21.6);
  walk(12.2, -21.6);
  walk(12.2, -24.2);
  here('loaded');
  // ---------- down to the hangar ----------
  walk(27.97, -25.0);
  press('Терминал бокса', [28.98, -58.73, -26]);
  until(() => S.plat === 'down', 20, 'the booth floor down in the hangar');
  here('hangar');
  // ---------- a walk into Hangar T-3: through the west door of hangar 12 and a corridor, in the same world ----------
  if (G.T3_AT) {
    const T = G.T3_AT, door = -25.7;
    walk(12.2, -24.2);
    walk(12.2, -21.6);                                         // past the bench of Б-12, down here with the floor
    walk(9.0, -21.6);
    walk(-22.0, door);                                         // across hangar 12 to its west door
    walk(-40.0, door);                                         // the corridor
    walk(T[0] + 26, door);                                     // through the east door of the hall
    if (!G.inHall) fail('The body did not pass into Hangar T-3');
    walk(T[0] + 10, T[2] + 12);
    walk(T[0] - 8, T[2] + 14);                                 // round the nose of «Стриж»
    walk(T[0] - 24, T[2] + 4);                                 // along the west wall, past the rack and the board
    walk(T[0] - 24, T[2] - 10.6);                              // the work order on its stand
    G.face(T[0] - 23.9, T[1] + 1.3, T[2] - 12);
    here('hangar-t3');
    walk(T[0] - 24, T[2] + 4);
    walk(T[0] - 8, T[2] + 14);
    walk(T[0] + 10, T[2] + 12);
    walk(T[0] + 26, door);
    walk(-40.0, door);
    if (G.inHall) fail('The body did not come back out of Hangar T-3');
    walk(-22.0, door);
    walk(9.0, -21.6);
    walk(12.2, -21.6);
    walk(12.2, -24.2);
  }
  // ---------- the first flight ----------
  walk(12.2, -24.2);                                           // to the foot of the ramp, past the bench
  walk(12.2, -21.6);
  walk(10.75, -21.6);
  walk(10.75, -19.9);
  walk(15.0, -19.9);
  walk(22.6, -19.9);
  press('Кресло пилота', [23.55, P.pos.y + 1.9, -19.9], 'act');
  if (!S.flight) fail('The pilot did not take off');
  here('takeoff');
  // ---------- the flight to station ST-400, in the same world, 405 km up ----------
  until(() => S.flight?.phase === 'docked', 400, () => 'landing on the pad of ST-400, now ' + S.flight?.phase);
  here('docked');
  G.act();                                                     // F: stand up from the seat
  until(() => !S.flight, 5, 'standing up');
  const D = G.DOCK;
  walk(D.x - 4.6, D.z);                                        // down the aisle to the cargo bay
  if (G.day.inSpot('ship_hold')?.id !== 6) fail('The crate did not fly with the ship');
  press('Ящик запчастей', [D.x - 5.2, D.y + 1.2, D.z]);
  if (G.held?.userData.kind !== 'crate') fail('The crate is not in the hands');
  walk(D.x - 8.85, D.z);                                       // down the ramp, onto the pad
  walk(D.x - 20, D.z);                                         // through the door of the hub
  walk(D.x - 29, D.z + 6.9);
  here('station');
  const paid = S.wallet;
  press('Приёмка грузов', [D.x - 29, D.y + 1.05, D.z + 8.7]);  // the station pays for the delivery
  if (G.held || S.wallet !== paid + 140) fail('The station did not take the crate or did not pay');
  here('delivered');
  // ---------- home: back in the seat, down to the hangar, stand up ----------
  walk(D.x - 20, D.z);
  walk(D.x - 8.85, D.z);
  walk(D.x - 4.6, D.z);
  walk(D.x + 2.6, D.z);
  press('Кресло пилота', [D.x + 3.95, D.y + 1.9, D.z], 'act');
  if (!S.flight?.home) fail('The pilot did not leave the station');
  until(() => S.flight?.phase === 'landed', 400, () => 'landing in the hangar, now ' + S.flight?.phase);
  here('landed');
  G.act();                                                     // F: stand up at home
  until(() => S.ended, 5, 'the end of the day');
  here('end');
  if (totals().join() !== start.join()) fail(`Money or mass changed: ${start} at the start, ${totals()} at the end`);
  // the debug teleport (ADR 0038) is for development only: a real play of the day has none
  if (G.day.v.warps) fail(`WORLD-2: the day used ${G.day.v.warps} debug teleports (Act::Warp)`);
  if (!G.day.v.ready || G.day.v.seated) fail('The core does not see a working ship and the pilot on foot');
  if (Math.hypot(G.ship.g.position.x - 19.6, G.ship.g.position.z + 19.9) > 0.01) fail('The ship is not back on the floor of Б-12');
  const over = overBudget(report.checkpoints);
  report.budget = {confirmed: BUDGET, over: over.all};
  if (over.strict.length) fail('Frame budget: ' + over.strict.join('; '));
  report.steps = step;
  report.wallet = S.wallet;
  report.core = {money: G.day.v.money, journal: JSON.parse(G.day.world.journal()).length};
  return report;
}
