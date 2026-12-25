// The hands in Hangar T-3, played by input as a player does: the body walks on its own legs (W held, the
// body turned toward a point), aims with its eyes at a point and works with its hands (E, Q, the digits of
// the belt; the cart by its handle). One script for two checks: the hall alone (hangar-check.mjs) and the
// hall inside «Первый день» (route.mjs, ADR 0042), so the field swap the route bot plays is the one the
// hall's own check plays.
//
//   A      the hall's api (hangar-scene.mjs): P, V(), aimAt, key, cart, part, fastener, toolHome
//   tick   one step of the world, 1/60 s (the hall's frame alone, or the whole day with its audit)
//   heard  {text}: the last thing the hall said (its notice line)
//   check  (ok, message): stop the check when ok is false
//   look   what the page does before the eyes look (the day culls what is too small to see; ADR 0014)
// Points are in the hall's frame (metres, origin at the centre of the floor, the ship's nose to +z).
export function hallHands({A, tick, heard, check, look = () => {}}) {
  const V = () => A.V();
  const ticks = (n = 1) => { for (let i = 0; i < n; i++) tick(); };
  const where = () => `(${A.P.pos.x.toFixed(2)}, ${A.P.pos.y.toFixed(2)}, ${A.P.pos.z.toFixed(2)})`;
  const face = (x, z) => { A.P.want = Math.atan2(-(x - A.P.pos.x), -(z - A.P.pos.z)); };
  function walk(...points) {
    for (const [x, z] of points) {
      let i = 0;
      for (; i < 60 * 90; i++) {
        if (Math.hypot(x - A.P.pos.x, z - A.P.pos.z) < 0.15) break;
        face(x, z);
        // with the cart in hand, turn first, then walk
        const off = Math.abs(Math.atan2(Math.sin(A.P.want - A.P.yaw), Math.cos(A.P.want - A.P.yaw)));
        A.key('KeyW', off < 0.25); tick();
      }
      A.key('KeyW', false);
      check(i < 60 * 90, `the body did not reach (${x}, ${z}); it is at ${where()}`);
      A.P.vel.x = A.P.vel.z = 0;   // the player stops
      ticks(5);
    }
  }
  function aim(x, y, z, type) {
    look();
    const h = A.aimAt(x, y, z);
    check(h, `nothing to aim at (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) from ${where()}`);
    if (type) check(h.t.type === type, `aimed at ${h.t.type} ${h.t.name || h.t.id}, not ${type}, from ${where()}`);
    return h;
  }
  function press(code = 'KeyE') { A.key(code, true); tick(); A.key(code, false); tick(); }
  function use(x, y, z, type, ok = () => true, what = '') {
    const hv = aim(x, y, z, type);
    heard.text = '';
    press();
    ticks(3);
    check(ok(), `${what}: ${heard.text || 'no change'} (aimed at ${hv.t.type} ${hv.t.id ?? hv.t.name}, from ${where()})`);
  }
  const pos = id => { const p = A.part(id).position; return [p.x, p.y, p.z]; };
  const part = id => V().parts[id];
  const tight = (asm, slot, n) => V().parts[asm].tight[slot][n];
  function turn(asm, slot, n) {
    ticks(30);   // what was just put in settles
    const f = A.fastener(asm, slot, n), p = f.hit.position;
    look();
    const h = A.aimAt(p.x, p.y, p.z);
    check(h?.t.type === 'fastener' && h.t.asm === asm && h.t.slot === slot && h.t.n === n,
      `fastener ${asm}:${slot}:${n} at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}) is hidden by ${h?.t.type} ${h?.t.name ?? h?.t.id} from ${where()}`);
    const was = tight(asm, slot, n);
    heard.text = '';
    A.key('KeyE', true);
    for (let i = 0; i < 120 && tight(asm, slot, n) === was; i++) tick();
    A.key('KeyE', false);
    tick();
    check(tight(asm, slot, n) !== was, `fastener ${asm}:${slot}:${n}: ${heard.text || 'did not turn'} (from ${where()})`);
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
    check(toolAt(tool) === 'belt', `${tool} is not on the belt`);
  }
  function returnTool(tool) {
    const belt = V().tools.filter(x => x[1] === 'belt').map(x => x[0]);
    press('Digit' + (belt.indexOf(tool) + 1));
    check(inHand()?.tool === tool, `${tool} is not in the hand`);
    const h = A.toolHome(tool);   // the painted outline on the board
    use(h.x - 0.07, h.y, h.z, 'tool', () => toolAt(tool) === 'board', `return ${tool}`);
  }
  function draw(tool) {
    const belt = V().tools.filter(x => x[1] === 'belt').map(x => x[0]);
    check(belt.includes(tool), `${tool} is not on the belt`);
    press('Digit' + (belt.indexOf(tool) + 1));
    check(inHand()?.tool === tool, `${tool} is not in the hand`);
  }
  // the cart: grab the handle, walk, release at the mark
  function pushCart(dock, stand, look, ...path) {
    const c = A.cart;
    walk(stand);
    const hx = c.x - Math.cos(c.yaw) * 0.78, hz = c.z + Math.sin(c.yaw) * 0.78;
    use(hx, 1.25, hz, 'cart', () => c.pushing, 'grab the cart');
    walk(...path);
    face(...look);
    ticks(150);   // the body turns with the cart in hand
    ticks(60);    // the cart catches up
    press();
    ticks(90);
    check(V().dock === dock, `the cart is at ${V().cart}, not at ${dock}: ${heard.text}`);
  }
  return {A, heard, check, tick, V, ticks, where, face, walk, aim, press, use, pos, part, tight, turn, turnAll, inHand, toolAt, takeTool, returnTool, draw, pushCart};
}

// The field swap of «Стриж» at an ordinary port, the first day (vision 10.3, ADR 0050): a new module ordered at the
// bench terminal first (it comes up the freight lift in 5 s); the hatch panel off its quick latches by hand, which
// cuts the bay's power by itself, onto the shelf; the cart onto the latch at the hatch and the dead module No. 17
// rolled out onto it by hand (the bed lets it go), to the bench; the cart to the freight lift and the new No. 31
// onto it, back to the hatch; rolled in until the bay's magnets take it over the last 15 cm, fix it and connect
// it; the panel back, the power back by itself. Starts anywhere a straight walk reaches the board from; ends at
// the hatch, on the floor.
export function fieldSwap(h) {
  const {A, V, walk, use, pushCart, pos, part, inHand, check, ticks} = h;
  const ids = Object.fromEntries(V().parts.map(p => [p.name, p.id]));
  const HATCH = ids['Панель сервисного люка'];
  const M17 = ids['Силовой модуль СМ-4 №17'], M31 = ids['Силовой модуль СМ-4 №31'];
  check(M17 && M31 && HATCH, 'parts by name');
  check(V().profile === 'port', `the bay is not an ordinary port: ${V().profile}`);
  function hold(x, y, z, type, ok, what) {
    h.aim(x, y, z, type);
    h.heard.text = '';
    A.key('KeyE', true);
    for (let i = 0; i < 60 * 12 && !ok(); i++) h.tick();
    A.key('KeyE', false);
    ticks(5);
    check(ok(), `${what}: ${h.heard.text || 'not done'} (from ${h.where()})`);
  }
  walk([-20.6, -6.4], [-18.6, -6.2], [-17.0, -7.15]);
  use(-16.54, 1.12, -8.4, 'order', () => V().order_at != null, 'order a module');
  const HATCH_SPOT = [-5.0, 1.0];
  walk([-18.6, -6.2], [-20.6, -6.4], [-20.6, -10.6], [-8, -10.6], HATCH_SPOT);
  // the panel off by hand: the power of the bay goes off by itself
  use(-4.03, 1.45, 1.4, 'part', () => inHand()?.part === HATCH, 'take the hatch panel off its latches');
  check(!V().powered, 'the hatch is open but the bay still has power');
  walk([-8, -1.5], [-18.7, -4.2]);
  use(-20.1, 1.4, -4.4, 'place', () => part(HATCH).place.at === 'shelf', 'the panel on the shelf');
  // the cart onto the latch at the hatch; the dead module out onto it, the bed lets it go
  pushCart('bay', [-16.0, 0.6], [-5, 1], [-14, 1.0], [-6.25, 1.0]);
  check(V().cart_latched, 'the cart is on the latch at the hatch');
  hold(-3.55, 1.31, 1.0, 'part', () => part(M17).place.at === 'cart' && !V().slide, 'roll the dead module out');
  pushCart('bench', [-6.25, 1.0], [-17, -6.6], [-12, -3], [-14.5, -5.2], [-15.75, -6.1]);
  use(...pos(M17).map((v, i) => v + [0, 0.41, 0][i] + [0.1, 0, 0][i]), 'part', () => part(M17).place.at === 'bench', 'the module onto the bench');
  // the new module from the freight lift
  check(part(M31).place.at === 'lift', `the ordered module is not on the freight lift: ${part(M31).place.at}`);
  pushCart('lift', [-15.75, -6.1], [-26, 6.0], [-15.8, -4.5], [-16.5, 3.0], [-21.0, 6.0], [-23.3, 6.0]);
  walk([-23.6, 7.3], [-25.4, 7.2]);
  use(-26.6, 0.5, 6.0, 'part', () => part(M31).place.at === 'cart', 'the new module from the lift onto the cart');
  walk([-23.6, 7.3]);
  pushCart('bay', [-22.8, 6.0], [-5, 1], [-20.0, 5.0], [-14.0, 1.0], [-6.25, 1.0]);
  // in along the rollers: the guide takes it as it comes, the magnets the last 15 cm
  hold(-5.0, 1.41, 1.0, 'part', () => part(M31).place.at === 'slot', 'roll the new module in');
  check(V().fixed && V().plugged, 'the bed did not fix and connect the module');
  // the panel back: the power comes back by itself
  walk([-8, -1.5], [-18.7, -4.2]);
  use(...pos(HATCH), 'part', () => inHand()?.part === HATCH, 'the panel from the shelf');
  walk([-8, -1.5], [-6.2, -1.0], [-5.0, -0.3]);
  use(-4.0, 1.45, 1.0, 'hole', () => part(HATCH).place.at === 'slot', 'the panel into the opening');
  check(V().powered, 'the hatch is closed but the bay has no power');
  check(!V().ship_problems.length, `«Стриж» has problems after the swap: ${V().ship_problems.join('; ')}`);
  return {M17, M31, HATCH};
}

// The frontier's swap (ADR 0043, 0050: a damaged bay, no gravity or a non-standard module raise the port a step),
// by hand from the shadow board to the check
// that clears the ship: a new module ordered at the bench terminal first (it comes up the freight lift in
// 5 s); the hatch panel off with the 8 mm key and onto the shelf; in the ship the cover of the breaker up
// and the bus off; at the bed the connector out, then the fixator open; the cart onto the latch at the
// hatch and the dead module No. 17 rolled out onto it by hand, to the bench; the cart to the freight lift
// and the new No. 31 onto it, back to the hatch; square behind it and rolled into the bed; the fixator,
// the connector, the hatch back, the bus on, the cover down, the check. Starts anywhere a straight walk
// reaches the board from; ends at the breaker, on the deck.
// opts.check: press «Проверка» at the end (optional when all is well, vision 10.1)
export function fieldSwapFrontier(h, {check: pressCheck = true} = {}) {
  const {A, V, walk, use, press, draw, turnAll, takeTool, pushCart, pos, part, inHand, check, ticks} = h;
  const ids = Object.fromEntries(V().parts.map(p => [p.name, p.id]));
  const SHIP = 0, HATCH = ids['Панель сервисного люка'];
  const M17 = ids['Силовой модуль СМ-4 №17'], M31 = ids['Силовой модуль СМ-4 №31'];
  check(M17 && M31 && HATCH, 'parts by name');
  // E held at a thing until it is done: the module along the rollers
  function hold(x, y, z, type, ok, what) {
    h.aim(x, y, z, type);
    h.heard.text = '';
    A.key('KeyE', true);
    for (let i = 0; i < 60 * 12 && !ok(); i++) h.tick();
    A.key('KeyE', false);
    ticks(5);
    check(ok(), `${what}: ${h.heard.text || 'not done'} (from ${h.where()})`);
  }
  // stand square behind the module, on the axis of the bay (z = 1.0), a side step at a time
  function square() {
    for (let i = 0; i < 200 && Math.abs(A.P.pos.z - 1.0) > 0.012; i++) {
      const code = A.P.pos.z < 1.0 ? 'KeyD' : 'KeyA';
      A.key(code, true); h.tick(); A.key(code, false); ticks(12);
    }
    check(Math.abs(A.P.pos.z - 1.0) <= 0.012, `the body is not on the axis of the bay: ${h.where()}`);
  }
  walk([-20.6, -8.4]);
  takeTool('socket8');
  // the new module first: ordered at the bench terminal, it comes up the freight lift while the work goes on
  walk([-20.6, -6.4], [-18.6, -6.2], [-17.0, -7.15]);
  use(-16.54, 1.12, -8.4, 'order', () => V().order_at != null, 'order a module');
  const HATCH_SPOT = [-5.0, 1.0];
  walk([-18.6, -6.2], [-20.6, -6.4], [-20.6, -10.6], [-8, -10.6], HATCH_SPOT);
  draw('socket8');
  turnAll(SHIP, 0);
  press('KeyQ');
  use(-4.03, 1.45, 1.4, 'part', () => inHand()?.part === HATCH, 'pick the hatch panel');
  walk([-8, -1.5], [-18.7, -4.2]);
  use(-20.1, 1.4, -4.4, 'place', () => part(HATCH).place.at === 'shelf', 'the panel on the shelf');
  // into the ship: ramp, hold, the door to the systems room; the breaker in two movements
  walk([-14, -5], [-12, -17], [0, -15.2], [0, -7.4], [0, -4.9], [0, -3.4], [0, -2.2], [-1.7, 1.0]);
  check(A.P.pos.y > 1.8, `the body is on the deck: ${h.where()}`);
  use(-2.45, 3.14, 1.22, 'guard', () => V().guard_open, 'the cover of the breaker up');
  use(-2.5, 3.14, 1.22, 'breaker', () => !V().bus_on, 'the breaker off');
  walk([0, -2.2], [0, -3.4], [0, -4.9], [0, -7.4], [0, -15.2], [-6, -16], HATCH_SPOT);
  check(A.P.pos.y < 0.05, `back on the floor: ${h.where()}`);
  // the connector out, then the fixator open; the module is no load for one hand
  use(-3.9, 1.12, 0.75, 'connector', () => !V().plugged, 'the connector out');
  use(-3.97, 1.31, 1.62, 'fixator', () => !V().fixed, 'the fixator open');
  use(-3.84, 1.2, 1.0, 'part', () => true, 'try the module');
  check(/тележк/.test(h.heard.text), `the module goes out on the cart: ${h.heard.text}`);
  // the cart from the rack to the hatch, onto the latch; the dead module rolled out onto it, to the bench
  pushCart('bay', [-16.0, 0.6], [-5, 1], [-14, 1.0], [-6.25, 1.0]);
  check(V().cart_latched, 'the cart is on the latch at the hatch');
  hold(-3.55, 1.31, 1.0, 'part', () => part(M17).place.at === 'cart' && !V().slide, 'roll the dead module out');
  pushCart('bench', [-6.25, 1.0], [-17, -6.6], [-12, -3], [-14.5, -5.2], [-15.75, -6.1]);
  use(...pos(M17).map((v, i) => v + [0, 0.41, 0][i] + [0.1, 0, 0][i]), 'part', () => part(M17).place.at === 'bench', 'the module onto the bench');
  // the new module from the freight lift
  check(part(M31).place.at === 'lift', `the ordered module is not on the freight lift: ${part(M31).place.at}`);
  pushCart('lift', [-15.75, -6.1], [-26, 6.0], [-15.8, -4.5], [-16.5, 3.0], [-21.0, 6.0], [-23.3, 6.0]);
  walk([-23.6, 7.3], [-25.4, 7.2]);
  use(-26.6, 0.5, 6.0, 'part', () => part(M31).place.at === 'cart', 'the new module from the lift onto the cart');
  walk([-23.6, 7.3]);
  pushCart('bay', [-22.8, 6.0], [-5, 1], [-20.0, 5.0], [-14.0, 1.0], [-6.25, 1.0]);
  // square behind it, and into the bed along the rollers: the ghost goes yellow in the guides, green in the bed
  square();
  hold(-5.0, 1.41, 1.0, 'part', () => part(M31).place.at === 'slot', 'roll the new module into the bed');
  use(-4.26, 1.13, 1.62, 'fixator', () => V().fixed, 'the fixator closed');
  use(-3.97, 1.5, 0.3, 'connector', () => V().plugged, 'the connector in');
  // the panel back from the shelf, bolted
  walk([-8, -1.5], [-18.7, -4.2]);
  use(...pos(HATCH), 'part', () => inHand()?.part === HATCH, 'the panel from the shelf');
  walk([-8, -1.5], [-6.2, -1.0], [-5.0, -0.3]);
  use(-4.0, 1.45, 1.0, 'hole', () => part(HATCH).place.at === 'slot', 'the panel into the opening');
  draw('socket8');
  turnAll(SHIP, 0);
  press('KeyQ');
  // the bus on, the cover down, the check from the panel in the ship
  walk([-6, -16], [0, -15.2], [0, -7.4], [0, -4.9], [0, -3.4], [0, -2.2], [-1.7, 1.0]);
  use(-2.5, 3.14, 1.22, 'breaker', () => V().bus_on, 'the breaker on');
  use(-2.36, 3.42, 1.22, 'guard', () => !V().guard_open, 'the cover of the breaker down');
  if (pressCheck) use(-2.51, 3.11, 1.49, 'check', () => V().ship_ready, 'the ship check');
  check(V().cleared, `«Стриж» is not cleared after the swap: ${V().ship_problems.join('; ')}`);
  return {M17, M31, HATCH};
}
