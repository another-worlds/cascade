// The bot of the hands (region/hands*.mjs, region/rest.mjs, region/person.rs):
// everything by the body — the eyes on a thing, E, F, G, X, I, the belt keys —
// and nothing warps but the starts of the debugger.
//
//   out of the bunk → the dry tap → a bottle from the vend's tray → drink →
//   the pack: three things out and back, one by one → the belt → a seat at the
//   table, a drink there, up → back into the bunk and out of it → the locker →
//   the running tap: the canteen fills → a box in both hands: carried, put,
//   opened, the canteen in and out, thrown → the same box by hand into the bed
//   of a truck, a ride, out of it and down on the ground → a crate by the beam
//   from the truck to the floor, into a cell and out → idle arms leave the
//   view of a device
//
// Usage: node tools/route-hands.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=story,pack,locker,tap,box,bed,crate,aside]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installHands() {
  const B = window.__bot, {M, G, g, R} = B, H = R.hands;
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  Object.assign(B, {
    H,
    held: () => H.held(),
    idle: (max = 6) => B.until(() => !H.busy, max, 'the hands come to rest'),
    /** The nearest thing of a kind that lies in the world. */
    lying: (kind) => R.st.person.world.filter((t) => t.kind === kind).sort((a, b) => far(a.pos, G.eyeWorld()) - far(b.pos, G.eyeWorld()))[0] ?? B.stop(`no ${kind} lies here`),
    /** The middle of a thing that is drawn. */
    mid: (id) => { const e = H.store.get(id) ?? B.stop(`nothing drawn for ${id}`), u = G.frameUp(g.frame); return e.mid ?? e.sys.map((v, i) => v + u[i] * e.size[1] * 0.5); },
    /** Points on a thing: its middle, then along its longest side (another thing may stand before the middle). */
    along: (id) => {
      const m = B.mid(id), e = H.store.get(id), i = e.size.indexOf(Math.max(...e.size)), v = e.group.position.clone().set(0, 0, 0).setComponent(i, e.size[i] / 2).applyQuaternion(e.q);
      return [0, 0.5, -0.5, 0.85, -0.85].map((k) => [m[0] + v.x * k, m[1] + v.y * k, m[2] + v.z * k]);
    },
    /** The eyes on a thing until it lights up, E: it comes into the hand. */
    grab: (id) => {
      for (const p of B.along(id)) { B.look(p); if (H.focus?.e?.id === id) break; }
      const said = M.visorLines();
      B.key('KeyE'); B.idle();
      if (B.held()?.id !== id) B.stop(`${id} did not come into the hand, the visor said ${JSON.stringify(said)}`);
      return said;
    },
    /** X with the eyes on a point: the thing stands there. */
    put: (sys) => {
      const id = B.held()?.id ?? B.stop('nothing in the hand');
      B.look(sys); B.wait(0.5); B.look(sys);
      B.key('KeyX'); B.idle();
      if (B.held()) B.stop(`it stayed in the hand: ${JSON.stringify(M.visorLines())}`);
      const t = R.st.person.world.find((x) => x.id === id);
      return t ? +far(t.pos, sys).toFixed(3) : B.stop(`${id} lies nowhere`);
    },
    /** The seat or bed `id`: the eyes on it, E, until the body rests there. */
    rest: (place, id, kind) => {
      const s = R.spot(place, id);
      B.look(s.sys); const said = M.visorLines();
      B.key('KeyE'); B.until(() => R.rest.state === kind, 5, `${kind} on ${id}, the visor said ${JSON.stringify(said)}`);
      return said;
    },
    up: (key) => { B.key(key); B.until(() => !g.pose && !g.anim, 5, 'on the feet'); B.wait(0.2); return g.body.pos.map((v) => +v.toFixed(2)); },
    /** A free seat of a place, the nearest. */
    seat: (place) => R.spots('seat').filter((s) => s.place === place && !H.ctx.occupied.has(s.spot.id)).sort((a, b) => far(a.sys, G.eyeWorld()) - far(b.sys, G.eyeWorld()))[0],
    /** A card of a long list: the wheel turns until it is there, then E on it. */
    card: (term, text) => {
      for (let i = 0; i < 12; i++) {
        if (R.screens.buttons(term).some((x) => x.includes(text))) return B.button(term, text);
        B.look(R.screens.pointAt(term, 640, 420)); M.wheel(1); B.wait(0.15);
      }
      return B.stop(`no card «${text}» on ${term}: ${R.screens.buttons(term)}`);
    },
    /** What lies in the open pack, locker or box (racks, hooks and drawers of the rooms show things too): [[id, kind]…]. */
    inside: () => H.store.placed.filter((e) => e.sys && ['pack', 'locker', 'box'].includes(e.tag)),
    open: () => __bot.inside().map((e) => [e.id, e.kind]),
    /** The eyes on the middle of the open pack or locker, away from its things. */
    lidOf: () => { const l = __bot.inside(); const c = l.reduce((a, e) => a.map((v, i) => v + e.sys[i] / l.length), [0, 0, 0]); return c; },
    count: () => { const p = R.st.person; return p.back.items.length; },
    /** A handbox from the hatch of the hub's vend, in both hands. */
    newBox: () => {
      B.jump('hands_box'); B.wait(0.3);
      const had = new Set(R.st.person.world.map((t) => t.id));
      const said = B.card('hub_vend', 'купить: Ручной ящик'); B.wait(1.6);
      const t = R.st.person.world.find((x) => x.kind === 'handbox' && !had.has(x.id)) ?? B.stop(`no box: ${JSON.stringify(R.log.at(-1))}`);
      B.grab(t.id);
      return {said, id: t.id, two: H.rig.two, wallet: R.wallet()};
    },
  });
}
/* eslint-enable no-undef */

await runBot('route-hands', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installHands);

  if (part('story')) {
    // ---- out of the bunk, the dry tap
    await ev(() => { __bot.jump('story-water'); __bot.wait(0.8); });
    const bunk = await ev(() => ({rest: __bot.R.rest.state, said: __bot.M.visorLines(), water: __bot.person().water}));
    check('in the bunk: the first word is how to get up', bunk.rest === 'lie' && /встать/.test(bunk.said[0]), bunk);
    await shot('bunk');
    const up = await ev(() => { const B = __bot; B.key('KeyE'); B.until(() => !B.g.pose, 5, 'up'); B.wait(0.3); return B.g.body.pos.map((v) => +v.toFixed(2)); });
    check('up by E, on the floor beside the bunk', Math.abs(up[1]) < 0.05, up);
    const dry = await ev(() => {
      const B = __bot;
      B.walk([[-1.6, -1.6], [-1.2, -0.4], [1.6, -0.4], [5.6, -4.2]].map((at) => ({in: 'hostel', at})), {run: false, tol: 0.2});
      B.look(B.R.spot('hostel', 'hostel_tap').sys);
      const said = B.M.visorLines(), w0 = B.person().water;
      B.key('KeyE'); B.wait(2.2);
      return {said, visor: B.M.visorLines(), drank: B.person().water - w0, log: B.R.log.at(-1)};
    });
    check('the tap coughs and gives nothing', dry.drank < 0.5 && /сух|нет воды|пуст/i.test(dry.visor.join(' ')), dry);
    await shot('dry-tap');

    // ---- the vend: a bottle falls into the tray
    const buy = await ev(() => {
      const B = __bot, had = new Set(B.R.st.person.world.map((t) => t.id)), m0 = B.R.wallet();
      B.walk([{in: 'hostel', at: [2.25, -3.3]}], {run: false, tol: 0.15});
      const said = B.button('hostel_vend', 'купить: Бутылка воды'); B.wait(1.4);
      const t = B.R.st.person.world.find((x) => x.kind === 'bottle' && !had.has(x.id));
      return {said, id: t?.id, paid: m0 - B.R.wallet(), tray: B.H.vend.list.find((q) => q.t.id === 'hostel_vend').items};
    });
    check('the vend drops a bottle into its tray for its price', buy.id && buy.paid > 0 && buy.tray >= 1, buy);
    await shot('vend');
    const drink = await ev((id) => {
      const B = __bot, w0 = B.person().water, said = B.grab(id), ml = B.held().data.ml;
      B.key('KeyF', 3.2); B.idle();
      return {said, ml, left: B.held()?.data.ml, water: [w0, B.person().water].map((v) => +v.toFixed(1))};
    }, buy.id);
    check('F held: the bottle empties, the thirst goes', drink.left < drink.ml && drink.water[1] > drink.water[0] + 5, drink);
    await shot('drink');

    // ---- the pack: three things out and back
    const pack = await ev(() => {
      const B = __bot, out = [];
      B.key('KeyI'); B.until(() => B.H.pack.on && B.H.pack.st.phase === 'on', 4, 'the pack opens');
      const kind = B.held().kind, n0 = B.count();
      B.key('KeyG'); B.idle(); // the bottle goes in
      out.push([`${kind} in`, B.count() - n0, !B.held()]);
      const l = B.open().slice(0, 3);
      for (const [id, k] of l) { B.grab(id); out.push([`${k} out`, B.held()?.id === id]); B.key('KeyG'); B.idle(); out.push([`${k} back`, !B.held()]); }
      const n1 = B.count();
      B.key('KeyI'); B.until(() => !B.H.pack.on && !B.g.pose, 4, 'the pack closes'); B.wait(0.3);
      return {out, n: [n0, n1], pose: B.g.pose?.kind ?? null};
    });
    check('the pack in the hands: things go in, out and back', pack.out.every((x) => x.at(-1) === true) && pack.n[1] >= pack.n[0], pack);
    const belt = await ev(() => { const B = __bot; B.key('Digit3'); B.idle(); const k = B.held()?.kind, slot = B.person().belt[0]; B.key('KeyG'); B.idle(); return {k, empty: !slot, back: B.person().belt.map((x) => x?.kind ?? null), hand: B.held()?.kind ?? null}; });
    check('the belt: key 3 draws the canteen, G hangs it back', belt.k === 'canteen' && belt.empty && belt.back.includes('canteen') && !belt.hand, belt);

    // ---- sit, lie
    const sit = await ev(() => {
      const B = __bot;
      B.walk([{in: 'hostel', at: [2.6, 0.3]}, {in: 'hostel', at: [4.6, -0.05]}], {run: false, tol: 0.15});
      const s = B.seat('hostel'), said = B.rest('hostel', s.spot.id, 'sit');
      B.key('Digit3'); B.idle();
      const ml = B.held()?.data.ml; B.key('KeyF', 0.2); B.idle();
      const left = B.held()?.data.ml;
      B.key('KeyG'); B.idle();
      const eye = +B.g.pose.eye[1].toFixed(2), pos = B.up('KeyW');
      return {seat: s.spot.id, said, ml, left, eye, pos};
    });
    check('a seat at the table: down by E, a drink there, up by a step', sit.left < sit.ml && sit.eye > 1.05 && sit.eye < 1.4 && Math.abs(sit.pos[1]) < 0.05, sit);
    await shot('table');
    const lie = await ev(() => {
      const B = __bot;
      const out = B.R.spot('hostel', 'hostel_bed_1').spot.exit; // beside the bunk
      B.walk([[2.6, 0.3], [1.2, -0.4], [-1.2, -0.4], [out[0] - 0.4, (out[2] - 0.4) / 2], [out[0], out[2] + 0.15]].map((at) => ({in: 'hostel', at})), {run: false, tol: 0.2});
      const said = B.rest('hostel', 'hostel_bed_1', 'lie'); B.wait(1);
      return {said, eye: +B.g.pose.eye[1].toFixed(2), words: B.M.visorLines(), pos: B.up('KeyE')};
    });
    check('back into the bunk by E and out of it', lie.eye < 0.9 && Math.abs(lie.pos[1]) < 0.05, lie);
  }

  if (part('pack')) {
    const p = await ev(() => {
      const B = __bot; B.jump('hands_pack'); B.until(() => B.H.pack.on && B.H.pack.st.phase === 'on', 4, 'the pack opens'); B.wait(0.4);
      return {kinds: B.open().map((x) => x[1]), words: B.M.visorLines(), table: B.H.pack.st.table, seat: B.R.rest.at?.spot};
    });
    check('at the table of the canteen: the open pack on it shows ten different things', new Set(p.kinds).size >= 10 && p.table === true, p);
    await shot('pack');
    const w = await ev(() => { const B = __bot, id = B.open().find((x) => x[1] === 'wrench')[0]; B.grab(id); const a = B.held().kind; B.key('KeyW'); B.until(() => !B.H.pack.on, 4, 'a step closes the pack'); const still = B.held()?.kind, sits = B.g.pose?.kind ?? null; B.key('KeyG'); B.idle(); const up = B.up('KeyW'); return {a, still, sits, up}; });
    check('a step closes the pack, the wrench stays in the hand, the next step gets up', w.a === 'wrench' && w.still === 'wrench' && w.sits === 'sit', w);
  }

  if (part('pack')) {
    // He stands: it opens in his hands, he does not go down. Down with C: on the knee. A random player: it always opens and shuts, nothing is lost.
    const s = await ev(() => {
      const B = __bot, eye = () => B.M.game.camera().eye.slice(), H = B.H.pack, gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
      if (B.g.pose) { B.key('KeyS'); B.until(() => !B.g.pose, 4, 'he gets up'); } B.wait(0.4);
      const n0 = B.person().back.items.length, e0 = eye();
      B.key('KeyI'); B.until(() => H.on && H.st.phase === 'on', 4, 'the pack opens'); B.wait(0.3);
      const stands = {how: H.st.how, eye: gap(eye(), e0), left: !!B.H.rig?.seat, rooms: [...new Set(B.person().back.items.map((t) => H.lay.room(t.id)))].sort().join()};
      const id = B.open()[0][0]; B.grab(id); stands.took = B.held()?.id === id; B.key('KeyG'); B.idle(); stands.back = !B.held();
      B.key('KeyI'); B.until(() => !H.on && !B.g.pose, 4, 'the pack closes'); B.wait(0.3);
      B.key('KeyC'); B.wait(0.8); const e1 = eye(); B.key('KeyI'); B.until(() => H.on && H.st.phase === 'on', 4, 'the pack opens down there'); B.wait(0.2);
      const low = {how: H.st.how, eye: e0[1] - eye()[1], was: gap(e1, e0)};
      B.key('KeyI'); B.until(() => !H.on && !B.g.pose, 4, 'the pack closes again'); B.wait(0.3);
      let k = 4242; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; }, KEYS = ['KeyI', 'KeyI', 'KeyI', 'KeyE', 'KeyG', 'KeyC', 'KeyW', 'KeyA', 'Space'], hows = new Set();
      for (let i = 0; i < 160; i++) { B.key(KEYS[Math.floor(rnd() * KEYS.length)], 0.05 + rnd() * 0.3); if (rnd() < 0.4) { B.g.head.pitch = -0.2 - rnd() * 0.8; B.g.head.yaw = (rnd() - 0.5) * 0.8; } B.wait(rnd() * 0.6); if (H.on) hows.add(H.st.how); }
      B.idle(); if (H.on) B.key('KeyI'); B.wait(1); const P = B.person(), all = P.back.items.length + P.belt.filter(Boolean).length + (B.held() ? 1 : 0) + (P.world?.length ?? 0);
      return {stands, low, hows: [...hows], n0, all, on: H.on, pose: B.g.pose?.kind ?? null};
    });
    check('standing the pack opens in the hands and the eyes stay up, small things lie in its pockets', s.stands.how === 'hands' && s.stands.eye < 0.1 && s.stands.left && s.stands.took && s.stands.back && s.stands.rooms === 'far,main,near', s);
    check('down on the haunches it opens on the knee', s.low.how === 'knee', s.low);
    check('whatever keys a player presses, the pack shuts and nothing is lost', !s.on && s.all >= s.n0, s);
    await shot('pack-hands');
  }

  if (part('locker')) {
    const l = await ev(() => {
      const B = __bot; B.jump('hands_locker'); B.wait(0.3);
      const said = B.M.visorLines(); B.key('KeyE'); B.wait(1);
      const l0 = B.open(), id = l0.find((x) => x[1] === 'wrench')?.[0] ?? l0[0][0];
      B.grab(id);
      return {said, l0, id, hand: B.held().kind};
    });
    check('a locker opens by its door, a thing comes out', l.l0.length >= 5 && l.hand === 'wrench', l);
    await shot('locker');
    const back = await ev((id) => { const B = __bot; B.lookIn('hub', [-73.42, 1.72, -21]); B.key('KeyE'); B.idle(); const n = B.open().some((x) => x[0] === id); B.lookIn('hub', [-73.25, 0.55, -21]); B.wait(0.2); const said = B.M.visorLines(); B.key('KeyE'); B.wait(1); return {n, hand: B.held()?.kind ?? null, said, left: B.open().length}; }, l.id);
    check('it goes back on a shelf, the door closes', back.n && !back.hand && back.left === 0, back);
  }

  if (part('tap')) {
    const t = await ev(() => {
      const B = __bot; B.jump('hands_tap'); B.wait(0.3);
      const w0 = B.person().water; B.key('KeyE'); B.wait(2);
      const w1 = B.person().water;
      B.key('Digit3'); B.idle(); const m0 = B.held().data.ml;
      B.look(B.R.spot('farm', B.R.spots('tap').find((s) => s.place === 'farm').spot.id).sys);
      B.key('KeyE', 2.6); B.idle();
      const m1 = B.held().data.ml; B.key('KeyG'); B.idle();
      return {water: [w0, w1], ml: [m0, m1]};
    });
    check('a running tap: a mouthful, then the canteen fills', t.water[1] > t.water[0] && t.ml[1] > t.ml[0] + 500, t);
    await shot('tap');
  }

  if (part('box')) {
    // ---- a box in both hands
    const b = await ev(() => __bot.newBox());
    check('the box from the hatch comes into both hands', b.two, b);
    await shot('box');
    const carry = await ev(() => {
      const B = __bot, p = B.g.body.pos.slice(), n = B.g.frame, l = B.R.screens.byId.hub_vend.n;
      // The canteen's rail stands five metres off.
      const far = 2.6, to = [p[0] + l[0] * far, p[2] + l[2] * far];
      const s = B.walk([{in: 'hub', at: to}], {run: true, tol: 0.25});
      const v = +(far / s).toFixed(2);
      B.key('KeyI'); const packed = B.H.pack.on;
      const q = [to[0] + l[0] * 1.1, 0.02, to[1] + l[2] * 1.1], off = B.put(n.toSys(q));
      return {s, v, packed, off};
    });
    check('it is carried without a run and put where the eyes are', carry.v < 3.2 && !carry.packed && carry.off < 0.35, carry);
    await shot('box-put');
    const inside = await ev((id) => {
      const B = __bot, box = () => B.R.st.person.world.find((x) => x.id === id), out = [];
      B.look(B.mid(id)); out.push(B.M.visorLines());
      B.key('KeyF'); B.until(() => B.H.boxes.st.id === id && !B.H.busy, 4, 'the lid opens'); B.wait(0.5);
      B.key('Digit3'); B.idle(); const c = B.held().id;
      B.look(B.mid(id)); out.push(B.M.visorLines()); B.key('KeyE'); B.idle();
      const n = [box().items.length, box().g];
      B.grab(c); n.push(box().items.length); B.key('KeyG'); B.idle();
      B.look(B.mid(id)); B.key('KeyF'); B.until(() => !B.H.boxes.st.id && !B.H.busy, 4, 'the lid shuts');
      return {out, n, hand: B.held()?.kind ?? null};
    }, b.id);
    check('its lid opens by F, the canteen goes in and comes out', inside.n[0] === 1 && inside.n[2] === 0 && !inside.hand, inside);
    const thrown = await ev((id) => {
      const B = __bot, G = B.G; B.grab(id);
      const a = G.eyeWorld(); B.look(a.map((v, i) => v + B.g.frame.dirToSys([-Math.sin(B.g.body.yaw), 0.1, -Math.cos(B.g.body.yaw)])[i] * 5));
      B.key('KeyX', 1.1); B.wait(2.2);
      const t = B.R.st.person.world.find((x) => x.id === id), l = B.g.frame.toLocal(t.pos), e = B.g.body.pos;
      return {hand: B.held()?.kind ?? null, d: +Math.hypot(l[0] - e[0], l[2] - e[2]).toFixed(2), y: +l[1].toFixed(2)};
    }, b.id);
    check('held X throws it, it lies on the floor', !thrown.hand && thrown.d > 1.2 && Math.abs(thrown.y) < 0.6, thrown);
  }

  if (part('bed')) {
    // ---- by hand into the bed of a truck, a ride, out and down
    const w = await ev(() => {
      const B = __bot, {R, g} = B, V = R.vehicles, car = 'v_truck2', b = B.newBox();
      const p = g.frames.hub.toLocal(V.toSys(car, [0, 0, 4.75]));
      const s = B.walk([[-50.4, -26], [-54.8, -23.6], [-55.4, -20], [-55.4, -10], [-55.4, -3], [p[0], p[2] - 3], [p[0], p[2]]].map((q) => ({in: 'hub', at: q})), {run: false, tol: 0.22});
      const c = V.byId(car), n = c.def.cells.at(-1), bed = V.toSys(car, [n[0], n[1] - 0.44, n[2]]);
      B.look(bed); B.wait(0.2); const said = B.M.visorLines();
      B.key('KeyE'); B.idle();
      return {id: b.id, s, said, hand: B.held()?.kind ?? null, inBed: (R.st.person.cars[car] ?? []).map((t) => t.id)};
    });
    check('the box goes by hand into the bed of a truck', !w.hand && w.inBed.includes(w.id), w);
    await shot('bed');
    const ride = await ev((id) => {
      const B = __bot, {R, g, G} = B, V = R.vehicles, car = 'v_truck2', c = V.byId(car), a = c.pos.slice();
      const drawn = () => { const e = B.H.store.get(id); return +far(e.mid, V.toSys(car, c.def.cells.at(-1))).toFixed(2); };
      const far = (x, y) => Math.hypot(...x.map((v, i) => v - y[i]));
      // The truck is the garage's: rented at its desk beforehand (not what is tried here).
      const desk = R.places.garage.terminals.find((q) => q.kind === 'garage'), rent = R.act('vehicle_rent', {car, actor_pos: g.frames.garage.toSys(desk.pos)});
      if (!rent.ok) B.stop(`the truck is not rented: ${rent.reason}`);
      const at = [drawn()], seat = c.def.seats[0], f = (q) => g.frames.hub.toLocal(V.toSys(car, q)), e = f(seat.exit), side = Math.sign(seat.exit[0]) || 1;
      const t = f([side * 4.4, 0, 4.4]), u = f([side * 4.4, 0, seat.exit[2]]);
      B.walk([t, u, e].map((q) => ({in: 'hub', at: [q[0], q[2]]})), {run: false, tol: 0.3});
      B.look(V.toSys(car, [seat.eye[0], seat.eye[1] - 0.3, seat.eye[2]])); const said = B.M.visorLines();
      B.key('KeyE'); B.until(() => V.riding && !g.anim, 6, `in the seat, the visor said ${JSON.stringify(said)}`);
      B.key('KeyW', 2.4); at.push(drawn()); B.key('KeyS', 1.2); B.until(() => Math.abs(c.v) < 0.1, 8, 'it stands'); B.wait(0.5);
      const went = +far(a, c.pos).toFixed(1); at.push(drawn());
      B.key('KeyY'); B.until(() => !V.riding && !g.anim, 6, 'out of the seat'); B.wait(0.3);
      const r = [[side * 4.4, 0, seat.exit[2]], [side * 4.4, 0, 4.9], [0, 0, 4.75]].map((q) => g.frame.toLocal(V.toSys(car, q)));
      B.walk(r.map((q) => ({in: 'hub', at: [q[0], q[2]]})), {run: false, tol: 0.25});
      const words = B.grab(id), hand = B.held().kind, left = (R.st.person.cars[car] ?? []).length;
      const q = g.frame.toLocal(V.toSys(car, [1.1, 0, 5.5]));
      const off = B.put(g.frame.toSys([q[0], 0.02, q[2]])), l = g.frame.toLocal(R.st.person.world.find((x) => x.id === id).pos);
      void G;
      return {said, went, at, words, hand, left, off, y: +l[1].toFixed(3)};
    }, w.id);
    check('it rides with the truck, comes out by hand and stands on the ground', ride.went > 3 && ride.at.every((d) => d < 0.7) && ride.hand === 'handbox' && ride.left === 0 && ride.off < 0.4 && Math.abs(ride.y) < 0.1, ride);
    await shot('bed-out');
  }

  if (part('crate')) {
    // ---- a crate by the multitool's beam: floor → truck → floor (work/items.mjs)
    const c = await ev(() => {
      const B = __bot, {R, W} = B.M ? {R: B.R, W: B.M.work.W} : {}, box = (id) => W.st.items.find((i) => i.id === id);
      B.jump('net-market'); B.wait(1);
      const had = new Set(W.st.items.map((i) => i.id)), car = R.st.net.here.car;
      const good = 'food';
      B.press = (t, name) => { const p = R.screens.pointOf(t, name) ?? B.stop(`no ${name}: ${R.screens.buttons(t)}`); B.look(p); B.key('KeyE'); };
      B.press('hub_market_2', `good:${good}`); B.press('hub_market_2', 'buy1');
      B.until(() => W.st.items.some((i) => !had.has(i.id) && i.loc?.at === 'car') && !R.st.net.ops.length, 90, 'the loader');
      const id = W.st.items.find((i) => !had.has(i.id) && i.loc?.at === 'car').id;
      return {car, good, id, loc: box(id).loc, livery: R.vehicles.byId(car).livery};
    });
    log('a crate stands in the truck', c);
    const chain = await ev(({id, car}) => {
      const B = __bot, {R, G, g, M} = B, W = M.work.W, box = () => W.st.items.find((i) => i.id === id), out = [];
      const V = R.vehicles, c = V.byId(car), side = V.toSys(car, [4.3, 0, 1.4]), p = g.frame.toLocal(side);
      B.walk([[-50, 2], [-37, 14]].map((q) => ({in: 'hub', at: q})).concat([{in: 'hub', at: [p[0], p[2]]}]), {run: false, tol: 0.4});
      const floor = V.toSys(car, [3.0, 0.65, 4.6]);
      const beam = (to, near) => {
        const from = box().loc.at === 'car' ? V.cellPos(car, box().loc.cell) : box().loc.pos;
        B.look(from); M.input({Mouse0: true}); B.wait(0.3);
        if (W.beam.id !== id) { M.input({Mouse0: false}); B.stop(`the beam did not take it: ${JSON.stringify(M.visorLines())}`); }
        const e = G.eyeWorld(), d = Math.hypot(...to.map((v, i) => v - e[i])), n = Math.round((W.beam.dist - d) / 0.35);
        for (let i = 0; i < Math.abs(n); i++) M.wheel(Math.sign(n));
        B.look(to); B.wait(1.6); if (near) B.look(to);
        const snap = W.beam.car ? W.beam.car.cell : null;
        M.input({Mouse0: false}); B.wait(0.5);
        out.push({snap, loc: box().loc.at, cell: box().loc.cell ?? null, d: +Math.hypot(...(box().loc.pos ?? V.cellPos(car, box().loc.cell)).map((v, i) => v - to[i])).toFixed(2)});
      };
      B.key('Digit1'); B.wait(0.5);
      beam(floor); beam(V.cellPos(car, 5), true); beam(floor);
      B.key('Digit1');
      void c;
      return out;
    }, c);
    check('a crate goes by the beam from the truck to the floor, into a cell and out again', chain[0].loc === 'place' && chain[1].loc === 'car' && chain[1].cell === 5 && chain[2].loc === 'place', chain);
    await shot('crate');
  }

  if (part('aside')) {
    const a = await ev(() => {
      const B = __bot; B.jump('hands_box'); B.wait(0.3); B.key('Digit3'); B.idle();
      B.wait(0.8); const at = {quiet: B.H.quiet, low: B.H.rig.low};
      const up = B.G.eyeWorld(), l = B.R.screens.byId.hub_vend.n, f = B.g.frame;
      B.look(up.map((v, i) => v + f.dirToSys([l[0], 0, l[2]])[i] * 4)); B.wait(0.8);
      const away = {quiet: B.H.quiet, low: B.H.rig.low};
      return {hand: B.held()?.kind, at, away};
    });
    check('idle arms leave the view of a screen and come back after it', a.at.quiet && a.at.low === 1 && !a.away.quiet && a.away.low === 0, a);
  }

  const eyes = await ev(() => ({w2: __bot.g.checks.world2Body}));
  log('eyes', eyes);
  check('the eyes never jumped (WORLD-2)', eyes.w2 === 0, eyes);
});
