// The bot of living in the ship (region/aboard.mjs, mvp/hab.rs; ADR 0080):
// everything by the body — the eyes on a thing, E, F, G, X — and nothing warps
// but the starts of the debugger.
//
//   galley  tea out of the ship's own tank, a swallow, the cup back; a flask
//           under the spout; a ration on the warm plate, eaten hot on the bunk
//   tank    on a pad the toggle is held: whole grams for whole credits; what a
//           refusal says
//   locker  both doors, a thing out, a thing in, shut again
//   clamps  the extinguisher, the air bottle, the wrench, the tester: off and back
//   suits   the suit's air out of the ship's oxygen
//   bunk    lie down, sit on its edge, get up
//   lean    on the stair's rail and on the console at the glass
//   flight  far from everything, under way: up from the seat, a drink, the
//           locker, the bunk, a thing thrown and picked up, back at the stick;
//           the ship and the world went on
//
// Usage: node tools/route-aboard.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=galley,tank,locker,clamps,suits,bunk,lean,flight]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installAboard() {
  const B = window.__bot, {M, G, g, R} = B, H = R.hands, A = R.aboard;
  Object.assign(B, {
    H, A,
    hab: () => R.st.hab,
    held: () => H.held(),
    idle: (max = 12) => B.until(() => !H.busy, max, () => `the hands come to rest from ${H.rig.cur?.clip}`),
    /** The things in a locker or a clamp of the ship. */
    has: (id) => (R.st.person.lockers[`ship/${id}`] ?? []).map((t) => t.kind),
    /** On the feet to [x, z] of the ship's deck by the free way round the stair's well. */
    to: (x, z) => {
      const b = g.body.pos;
      if (Math.hypot(b[0] - x, b[2] - z) < 0.12) return;
      const via = [];
      // Past the seat of the pilot, never through it.
      if (b[2] < -4.4 && z > -4.4) via.push([0.72, -4.4]);
      if (b[2] > -4.4 && z < -4.4) via.push([Math.sign(x || 1) * 0.9, -4.3]);
      B.walkHere([...via, [x, z]], {tol: 0.08, max: 25});
    },
    /** The eyes on a point of the ship until the dot has it. */
    see: (id) => {
      const want = `ship/${id}`;
      for (let i = 0; i < 4 && H.focus?.id !== want; i++) { M.lookAt(A.at(id)); B.wait(0.1); }
      if (H.focus?.id !== want) B.stop(`the dot does not find ${id}: ${JSON.stringify(H.focus && {kind: H.focus.kind, id: H.focus.id ?? H.focus.e?.id})}, the body ${JSON.stringify(g.body.pos.map((v) => +v.toFixed(2)))}`);
      return M.visorLines();
    },
    /** Eyes on it, a key, the hands come to rest: what the visor said and what the core answered. */
    use: (id, code = 'KeyE') => { const said = B.see(id), n = R.log.length; B.key(code); B.idle(); B.wait(0.15); return {said, visor: M.visorLines(), log: R.log.slice(n).map((l) => `${l.kind}${l.ok ? '' : ': ' + l.reason}`)}; },
    /** A drawn thing of a tag: the eyes on it, E. */
    grab: (kind, tag) => {
      const e = H.store.placed.find((q) => q.kind === kind && (!tag || q.tag === tag)) ?? B.stop(`no ${kind} in ${tag}: ${JSON.stringify(H.store.placed.map((q) => [q.tag, q.kind]))}`);
      for (let i = 0; i < 4 && H.focus?.e?.id !== e.id; i++) { M.lookAt(e.mid ?? e.sys); B.wait(0.1); }
      if (H.focus?.e?.id !== e.id) B.stop(`the dot does not find the ${kind}: ${JSON.stringify(H.focus && {kind: H.focus.kind, id: H.focus.id ?? H.focus.e?.kind})}`);
      const said = M.visorLines(); B.key('KeyE'); B.idle(); B.wait(0.1);
      if (B.held()?.id !== e.id) B.stop(`${kind} is not in the hand: ${JSON.stringify(M.visorLines())}`);
      return said;
    },
    /** Off its clamp: the model's own piece first, then the thing as it is drawn. */
    off: (id, kind) => (A.clamps.find((x) => x.id === id).fresh ? B.use(id) : {said: B.grab(kind, `ship:${id}`)}),
    /** From the pack or the belt into the hand. */
    fromPack: (kind) => { const t = [...R.st.person.belt.filter(Boolean), ...(R.st.person.back?.items ?? [])].find((x) => x.kind === kind); if (!t) B.stop(`no ${kind} in the pack`); const r = R.act('thing_draw', {thing: t.id}); H.sync(); B.wait(0.2); return r.ok; },
    /** The free hand, whatever it holds: G. */
    away: () => { if (B.held()) { B.key('KeyG'); B.idle(); } },
    /** Both doors of the locker, by their leaves. */
    shut: () => { for (const l of A.lockers) if (l.want) { B.use(`${l.id}_door`); B.wait(0.8); } },
    /** Before an edge: still, the eyes on it, E, and later a step away from it. */
    lean: (at, look) => {
      B.to(...at); M.lookAt(g.shipFrame.toSys(look)); B.wait(1);
      const said = M.visorLines(); B.key('KeyE'); B.wait(1);
      const o = {said, state: R.lean.state, eye: g.pose?.eye?.map((v) => +v.toFixed(2)) ?? null, mode: R.st.person?.mode ?? null};
      B.key('KeyS'); B.until(() => !g.pose, 3, 'upright again'); B.wait(0.3);
      return {...o, up: g.body.pos.map((v) => +v.toFixed(2)), frame: g.frame.id};
    },
    /** Into the pilot's seat: from beside it, the eyes on the cushion, E. */
    seat: () => { B.to(0.68, -4.3); B.to(0.68, -4.62); M.lookAt(g.shipFrame.toSys([0, 0.3, -5.14])); B.wait(0.2); const said = M.visorLines(); B.key('KeyE'); B.until(() => g.seated, 4, `at the stick, the visor said ${JSON.stringify(said)}`); return said; },
    warps: () => ({body: g.checks.world2Body, ship: g.checks.world2Ship, warps: g.warps}),
  });
}
/* eslint-enable no-undef */

await runBot('route-aboard', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installAboard);
  const w0 = await ev(() => { __bot.jump('hands_pack'); __bot.key('KeyI'); __bot.wait(0.8); __bot.jump('ship_galley'); return __bot.warps(); });

  if (part('galley')) {
    const tea = await ev(() => {
      const B = __bot, {R} = B, w = B.hab().water_g, m = R.wallet(), n = B.A.cups(), r = B.use('ship_tea');
      return {...r, held: B.held()?.data, drawn: B.H.store.get(B.held()?.id)?.ml, cups: [n, B.A.cups()], paid: m - R.wallet(), tank: w - B.hab().water_g};
    });
    check('tea aboard: a cup off its hook, 300 g out of the ship’s own tank, free', tea.held?.kind === 'cup' && tea.held.ml === 300 && tea.held.hot && tea.cups[0] - tea.cups[1] === 1 && tea.paid === 0 && tea.tank === 300 && tea.drawn > 290, tea);
    await shot('tea');
    const back = await ev(() => { const B = __bot; B.key('KeyF', 0.6); B.idle(); const ml = B.held().data.ml, n = B.A.cups(), r = B.use('ship_tea', 'KeyG'); return {...r, ml, held: B.held()?.kind ?? null, cups: [n, B.A.cups()]}; });
    check('a swallow, and the cup is back on its hook', back.ml < 300 && !back.held && back.cups[1] - back.cups[0] === 1, back);

    const flask = await ev(() => {
      const B = __bot, {R, M, H} = B;
      B.fromPack('canteen');
      const ml = B.held().data.ml, max = B.held().data.ml_max, w = B.hab().water_g;
      const t = H.taps.list.find((x) => x.place === 'ship');
      if (ml === max) { B.key('KeyF', 0.6); B.idle(); }
      const was = B.held().data.ml, w1 = B.hab().water_g;
      for (let i = 0; i < 4 && H.focus?.id !== t.id; i++) { M.lookAt(t.sys); B.wait(0.1); }
      const said = M.visorLines(); B.hold('KeyE', () => (B.held()?.data.ml ?? 0) >= max, 14, 'the flask is full'); B.idle();
      return {ml, max, was, now: B.held()?.data.ml, said, tank: w1 - B.hab().water_g, w: w - w1, visor: M.visorLines(), focus: t.id};
    });
    check('a flask under the spout: as many grams as millilitres', flask.now === flask.max && flask.tank === flask.now - flask.was && flask.w === 0, flask);
    await shot('flask');

    const cook = await ev(() => {
      const B = __bot, {R, H, M} = B;
      B.away(); B.to(0.35, 0.05);
      B.shut(); const open = B.use('ship_locker_1'); B.wait(0.8);
      const said = B.grab('ration', 'ship:ship_locker_1'), id = B.held().id;
      B.to(0.95, -2.3);
      const laid = B.use('ship_heater'), on = R.st.daily.stove['ship/ship_heater']?.length, empty = !B.held();
      B.wait(1); const during = B.see('ship_heater'); B.wait(8.2); const ready = B.see('ship_heater');
      B.key('KeyE'); B.idle();
      return {open: open.log, said, laid: laid.log, on, empty, during, ready, held: B.held()?.data, same: B.held()?.id === id, visor: M.visorLines()};
    });
    check('a ration out of the locker, on the plate, hot in eight seconds', cook.on === 1 && cook.empty && /греется/.test(cook.during[0]) && /горяч/i.test(cook.ready[0]) && cook.held?.hot && cook.same, cook);
    await shot('hot-ration');
    const eat = await ev(() => {
      const B = __bot, {R, M, g} = B;
      B.to(0.45, -0.35);
      const f = g.shipFrame, at = () => f.toSys([-0.42, 0.42, 0.72]);
      for (let i = 0; i < 4 && B.H.focus?.id !== 'ship_nook'; i++) { M.lookAt(at()); B.wait(0.1); }
      const said = M.visorLines(); B.key('KeyE'); B.until(() => R.rest.state === 'sit', 5, `on the edge of the bunk, the visor said ${JSON.stringify(said)}`);
      B.key('KeyF'); B.idle();
      const r = {said, fed: R.st.person.fed_s, held: B.held()?.kind ?? null, visor: M.visorLines()};
      B.key('KeyW'); B.until(() => !g.pose, 5, 'up'); return {...r, frame: g.frame.id};
    });
    check('eaten hot on the edge of the bunk', eat.fed > 4000 && !eat.held && eat.frame === 'ship', eat);
  }

  if (part('tank')) {
    const fill = await ev(() => {
      const B = __bot, {R, M} = B;
      B.jump('ship_galley'); B.to(1.0, -0.95);
      const h0 = {...B.hab()}, w = R.wallet(), said = B.see('ship_valve');
      M.input({KeyE: true}); B.wait(3); const during = B.A.panel(), some = B.hab().water_g; M.input({KeyE: false}); B.idle(); B.wait(0.4);
      const half = {g: B.hab().water_g - h0.water_g, paid: w - R.wallet()}, w1 = R.wallet();
      B.see('ship_valve'); M.input({KeyE: true}); B.until(() => !B.A.valve.on && B.H.busy === false && B.hab().water_g === 60000, 30, 'the tank is full'); M.input({KeyE: false}); B.idle();
      const h = B.hab(), again = B.use('ship_valve');
      return {said, during, h0, some, half, h, paid: w - R.wallet(), second: w1 - R.wallet(), again: again.visor, panel: B.A.panel(), facts: R.log.filter((l) => l.kind === 'hab_water').length};
    });
    const got = fill.h.water_g - fill.h0.water_g;
    check('the toggle held: water runs out of the pad’s line, whole grams', fill.half.g > 0 && fill.half.g % 1 === 0 && fill.h.water_g === 60000 && fill.h.oxy_g === 1500 && /идёт вода/.test(fill.during) && /полные/.test(fill.panel + fill.again.join(' ')), fill);
    check('each started ten litres cost their price', fill.paid === fill.h0.line.price * (Math.ceil(fill.half.g / 10000) + Math.ceil((got - fill.half.g) / 10000)), {got, ...fill.half, paid: fill.paid, price: fill.h0.line.price});
    await shot('tank');
  }

  if (part('locker')) {
    const lock = await ev(() => {
      const B = __bot, {H} = B;
      B.jump('ship_bunk'); B.to(0.35, 0.3); B.shut();
      const a = B.use('ship_locker_1'); B.wait(0.8);
      const b = B.use('ship_locker_2'); B.wait(0.8);
      const seen = H.store.placed.map((e) => [e.tag, e.kind]);
      B.fromPack('canteen');
      const id = B.held().id, put = B.use('ship_locker_2'), inside = B.has('ship_locker_2');
      const again = B.grab('canteen', 'ship:ship_locker_2'), same = B.held()?.id === id;
      B.away();
      return {a: a.said, b: b.said, seen, put: put.log, said: put.said, inside, again, same};
    });
    check('two doors: what is inside stands on the shelves', lock.seen.some((x) => x[0] === 'ship:ship_locker_1') && lock.seen.some((x) => x[1] === 'battery'), lock);
    check('a thing goes in and comes out again', lock.put.join() === 'thing_put' && lock.inside.includes('canteen') && lock.same, lock);
    await shot('locker');
    const shut = await ev(() => { const B = __bot; const one = B.use('ship_locker_1_door'); B.wait(0.8); const w = B.A.lockers.map((l) => l.open); B.to(0.4, -2.6); B.wait(1); return {one: one.said, w, after: B.A.lockers.map((l) => l.open), left: B.H.store.placed.filter((e) => /locker/.test(e.tag)).length}; });
    check('one door by the hand, the other by itself behind the back', shut.w[0] === 0 && shut.after.every((x) => x === 0) && !shut.left, shut);
  }

  if (part('clamps')) {
    const up = await ev(() => {
      const B = __bot, {A} = B, out = {};
      B.jump('ship_galley'); B.to(1.15, -4.9);
      for (const [id, kind] of [['ship_fire_1', 'extinguisher'], ['ship_air_1', 'air']]) {
        const x = A.clamps.find((q) => q.id === id), was = B.has(id).join(), take = B.off(id, kind), held = B.held()?.kind ?? null, empty = !B.has(id).length, gone = !x.fresh && !x.m.visible;
        const back = B.use(id), now = B.has(id).join();
        out[id] = {was, held, empty, gone, take: take.said, back: back.said, log: back.log, now, free: !B.held(), kind};
      }
      return out;
    });
    check('an extinguisher and an air bottle off the wall and back', Object.values(up).every((x) => x.was === x.kind && x.held === x.kind && x.empty && x.gone && x.now === x.kind && x.free), up);
    const low = await ev(() => {
      const B = __bot, out = {};
      B.jump('ship_suits'); B.to(0.55, -2.0);
      for (const [id, kind] of [['ship_wrench', 'wrench'], ['ship_tester', 'tester']]) {
        const was = B.has(id).join(), take = B.off(id, kind), held = B.held()?.kind ?? null, back = B.use(id);
        out[id] = {was, held, take: take.said, back: back.said, log: back.log, now: B.has(id).join(), free: !B.held(), kind};
      }
      return out;
    });
    check('the wrench and the tester off the bench and back', Object.values(low).every((x) => x.was === x.kind && x.held === x.kind && x.now === x.kind && x.free), low);
    await shot('tools');
  }

  if (part('suits')) {
    const suit = await ev(() => {
      const B = __bot, {R} = B;
      // Out of the hatch of the moon's pad and back: the suit has breathed.
      B.jump('settlement-pad-1'); B.wait(45);
      const low = R.st.person.air_s;
      B.jump('ship_suits'); B.to(0.55, -6.1);
      const o = B.hab().oxy_g, a = B.use('ship_suit_1');
      return {low, max: R.st.person.air_max_s, now: R.st.person.air_s, used: o - B.hab().oxy_g, a};
    });
    check('the suit is filled out of the ship’s oxygen, a gram a minute', suit.low < suit.max - 5 && suit.now > suit.max - 3 && suit.used === Math.ceil((suit.max - suit.low) / 60 - 1e-6), suit);
    await shot('suit');
  }

  if (part('bunk')) {
    const bunk = await ev(() => {
      const B = __bot, {R, M, g} = B;
      B.jump('ship_bunk'); B.to(-0.3, 0.1);
      const f = g.shipFrame;
      for (let i = 0; i < 4 && B.H.focus?.id !== 'ship_bunk'; i++) { M.lookAt(f.toSys([-1.1, 0.4, 1.0])); B.wait(0.1); }
      const said = M.visorLines(); B.key('KeyE'); B.until(() => R.rest.state === 'lie', 6, `in the bunk, the visor said ${JSON.stringify(said)}`);
      B.wait(1);
      return {said, eye: f.toLocal(B.G.eyeWorld()).map((v) => +v.toFixed(2)), visor: M.visorLines(), at: R.rest.at};
    });
    check('the bunk: one lies in it, the eyes on the pillow', bunk.at?.spot === 'ship_bunk' && bunk.eye[1] > 0.38 && bunk.eye[1] < 0.9 && bunk.eye[0] < -1.4, bunk);
    await shot('bunk');
    const up = await ev(() => { const B = __bot, {g} = B; B.key('KeyW'); B.until(() => !g.pose, 6, 'up'); B.wait(0.3); return {pos: g.body.pos.map((v) => +v.toFixed(2)), frame: g.frame.id}; });
    check('and gets up onto the deck', up.frame === 'ship' && Math.abs(up.pos[1] + 0.2) < 0.03, up);
  }

  if (part('lean')) {
    const lean = await ev(() => {
      const B = __bot, out = {};
      B.jump('ship_galley');
      out.rail = B.lean([-0.02, -2.1], [-0.47, 0.75, -2.1]);
      B.to(1.17, -4.8); // between the seat's side console and the wall
      out.dash = B.lean([1.17, -5.75], [1.17, 0.72, -6.4]);
      B.to(1.17, -4.8);
      return out;
    });
    const {rail, dash} = lean;
    check('leaning on the stair’s rail and on the console at the glass', rail.state === 'edge' && dash.state === 'edge' && /Перила/.test(rail.said[0]) && /стекл/.test(dash.said[0]) && rail.eye[0] < -0.2 && dash.eye[2] < -5.9 && rail.up[1] === -0.2 && dash.frame === 'ship', lean);
    await shot('lean');
  }

  if (part('flight')) {
    const fly = await ev(() => {
      const B = __bot, {R, M, g, G, H} = B, S = () => G.ship, out = {};
      B.jump('orbit'); B.wait(0.5);
      if (!g.coupled) B.key('KeyC');
      // Decoupled: the ship goes on by itself at the speed it has.
      M.input({KeyW: true}); B.wait(3); M.input({KeyW: false});
      B.key('KeyC'); B.wait(0.2);
      const p0 = S().pos.slice(), t0 = g.t; out.v0 = S().speed; out.mode = S().mode;
      B.key('KeyY'); B.until(() => !g.seated && !g.anim, 4, 'out of the seat'); B.wait(0.3);
      out.frame = g.frame.id;
      B.to(0.95, -2.3);
      const tea = B.use('ship_tea'); out.tea = [B.held()?.kind, B.held()?.data.ml]; void tea;
      B.key('KeyF', 0.6); B.idle(); out.back = B.use('ship_tea', 'KeyG').log;
      B.to(0.35, 0.3); B.shut(); B.use('ship_locker_2'); B.wait(0.8);
      B.grab('battery', 'ship:ship_locker_2'); const id = B.held().id;
      // Put down on the deck and thrown aft: it stays aboard.
      const f = g.shipFrame; M.lookAt(f.toSys([0.5, -0.2, -0.9])); B.wait(0.3);
      B.key('KeyX', 0.1); B.idle(); B.wait(0.4);
      const e = H.store.get(id); out.down = {held: B.held()?.kind ?? null, at: e?.sys && f.toLocal(e.sys).map((v) => +v.toFixed(2)), where: e?.where};
      B.wait(4); const e2 = H.store.get(id); out.stays = e2?.sys && f.toLocal(e2.sys).map((v) => +v.toFixed(2));
      M.lookAt(e2.sys); B.wait(0.1); M.lookAt(H.store.get(id).sys); B.wait(0.1); B.key('KeyE'); B.idle(); out.again = B.held()?.id === id;
      out.put = B.use('ship_locker_2').log;
      B.to(-0.3, 0.1);
      for (let i = 0; i < 4 && H.focus?.id !== 'ship_bunk'; i++) { M.lookAt(f.toSys([-1.1, 0.4, 1.0])); B.wait(0.1); }
      B.key('KeyE'); B.until(() => R.rest.state === 'lie', 6, 'in the bunk'); B.wait(2);
      B.key('KeyW'); B.until(() => !g.pose, 6, 'up');
      out.v1 = S().speed; out.way = Math.hypot(...S().pos.map((v, i) => v - p0[i])); out.s = g.t - t0;
      out.seat = B.seat();
      B.key('KeyC'); B.wait(0.2); out.coupled = g.coupled; B.until(() => S().speed < 0.2, 30, 'the ship stops'); out.rest = S().speed;
      return out;
    });
    check('under way the pilot drinks, uses the locker, lies down and comes back', fly.frame === 'ship' && fly.tea[0] === 'cup' && fly.again && fly.put.join() === 'thing_put' && fly.coupled && fly.rest < 0.2, fly);
    check('what lies on the deck flies with the ship', fly.down.where === 'world' && !fly.down.held && fly.stays.every((v, i) => Math.abs(v - fly.down.at[i]) < 0.02), fly);
    check('the world went on: the ship flew all that time', fly.v0 > 20 && Math.abs(fly.v1 - fly.v0) < 1 && Math.abs(fly.way / fly.s - fly.v0) < fly.v0 * 0.05, {v0: fly.v0, v1: fly.v1, way: fly.way, s: fly.s});
  }
  const w1 = await ev(() => __bot.warps());
  check('the body and the ship never jumped (WORLD-2)', w1.body - w0.body <= w1.warps - w0.warps && w1.ship - w0.ship <= w1.warps - w0.warps, {w0, w1});
  log('warps', {w0, w1});
});
