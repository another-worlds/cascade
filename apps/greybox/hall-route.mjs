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
  return {A, heard, check, V, ticks, where, face, walk, aim, press, use, pos, part, tight, turn, turnAll, inHand, toolAt, takeTool, returnTool, draw, pushCart};
}

// The field swap of the power module of «Стриж», from the shadow board to the check that clears the ship:
// the hatch panel off with the 8 mm key and onto the shelf, the bus off at the breaker in the ship, the
// clamps of the bay off with the 13 mm key, the dead module No. 17 out on the cart and to the bench, the
// spare No. 31 from the rack on the cart and into the bay, the clamps and the hatch back, the bus on, the
// check. Starts anywhere a straight walk reaches the board from; ends at the breaker, on the deck.
export function fieldSwap(h) {
  const {A, V, walk, use, press, draw, turnAll, takeTool, pushCart, pos, part, inHand, check} = h;
  const ids = Object.fromEntries(V().parts.map(p => [p.name, p.id]));
  const SHIP = 0, HATCH = ids['Панель сервисного люка'];
  const M17 = ids['Силовой модуль СМ-4 №17'], M31 = ids['Силовой модуль СМ-4 №31'];
  check(M17 && M31 && HATCH, 'parts by name');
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
  check(A.P.pos.y > 1.8, `the body is on the deck: ${h.where()}`);
  use(-2.5, 3.14, 1.22, 'breaker', () => !V().bus_on, 'the breaker off');
  walk([0, -2.2], [0, -3.4], [0, -4.9], [0, -7.4], [0, -15.2], [-6, -16], HATCH_SPOT);
  check(A.P.pos.y < 0.05, `back on the floor: ${h.where()}`);
  draw('socket13');
  turnAll(SHIP, 1);
  press('KeyQ');
  // too heavy for the hand
  h.heard.text = '';
  use(-3.55, 1.31, 1.2, 'part', () => true, 'try the module');
  check(/тележк/.test(h.heard.text), `the hand refuses 43 kg: ${h.heard.text}`);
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
  return {M17, M31, HATCH};
}
