// The bot of the containers (region/tare.mjs, net/crates.mjs, region/tare.rs):
// everything by the body — the eyes on a container, E held at its door, the
// things from its shelves into the hand, the tap, the socket, the beam, the
// wheel — and nothing warps but the starts of the debugger.
//
//   yard   seven kinds in a row: the crate opens, an ingot out and back; a
//          piece of ore off the heap; a flask and a canister at the tank's
//          tap; a ration out of the cold, eaten; the seal cut; a battery out
//          of the rack; the leaves shut
//   hand   a canister filled at the tank, poured into a flask both ways
//   give   the full canister carried to a tap where water is short
//   gun    the carbine filled up at an open rack
//   bag    a medpen in the thermal bag and one in the pack, ten minutes
//   hard   a module thrown bare and thrown in the hard case
//   rack   four kinds by road, all come whole; the rack charges the truck
//   cold   a thermal container bought, left in the yard, sold warm
//   jobs   a dangerous, a fragile and a cold freight in one round
//   seal   a foreign seal cut before a loader's eyes
//   charge a box of charges shot from twelve metres and from four
//
// Usage: node tools/route-cargo.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=yard,…]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installCargo() {
  const B = window.__bot, {M, G, g, R} = B, H = R.hands, T = R.tare, W = M.work.W;
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const rot = (q, v) => { const [w, x, y, z] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
  const inv = (q) => [q[0], -q[1], -q[2], -q[3]];
  // Every blow of the vehicle that one drives: a trip with one says nothing of careful driving.
  const heard = W.onFact, blows = [];
  W.onFact = (f) => { if (f.kind === 'vehicle_hit' && f.data.vehicle === R.vehicles.riding?.car.id) blows.push([f.data.by, f.data.damage, R.geo.xz(f.data.at).map(Math.round)]); heard?.(f); };
  Object.assign(B, {
    T, W, H, far,
    /** The blows since the last call. */
    blows: () => blows.splice(0),
    held: () => H.held(),
    idle: (max = 8) => B.until(() => !H.busy, max, 'the hands come to rest'),
    item: (id) => W.st.items.find((i) => i.id === id),
    can: (id) => T.list()[id] ?? null,
    /** The container of a good: the player's, the nearest. */
    find: (good, like = () => true) => {
      const e = G.eyeWorld();
      return Object.entries(T.list()).filter(([id, s]) => s.good === good && like(s, id)).map(([id]) => ({id, p: W.items.poseOf(B.item(id))?.p})).filter((x) => x.p).sort((a, b) => far(a.p, e) - far(b.p, e))[0]?.id ?? B.stop(`no container of ${good}: ${JSON.stringify(Object.values(T.list()).map((s) => s.good))}`);
    },
    /** A point of the side that looks at the eyes: along it, up, out of it. */
    face: (id, u = 0, y = 0, d = 0.56) => {
      const o = W.items.poseOf(B.item(id)), l = rot(inv(o.q), G.eyeWorld().map((v, i) => v - o.p[i]));
      const n = Math.abs(l[0]) > Math.abs(l[2]) ? (l[0] > 0 ? 1 : 3) : l[2] > 0 ? 0 : 2, S = [0, 1, 0, -1][n], C = [1, 0, -1, 0][n];
      return o.p.map((v, i) => v + rot(o.q, [d * S + u * C, y, d * C - u * S])[i]);
    },
    /** On foot before a container that stands on a place: `off` metres from its middle, on the side of the eyes. */
    before: (id, off = 1.55) => { const f = g.frame, o = f.toLocal(W.items.poseOf(B.item(id)).p); B.walkHere([[o[0], o[2] + off]], {tol: 0.12}); B.wait(0.2); },
    /** E held at the door until it is open. */
    open: (id) => {
      B.look(B.face(id, 0.055, -0.21));
      const said = M.visorLines();
      B.hold('KeyE', () => B.can(id)?.open, 6, `the door of ${id} opens`);
      B.idle(); B.wait(0.9);
      return said;
    },
    shut: (id) => { B.look(B.face(id, 0, 0.1)); const said = M.visorLines(); B.key('KeyF'); B.until(() => !B.can(id).open, 4, `the door of ${id} shuts`); B.idle(); B.wait(0.7); return said; },
    /** The things of the front row that are drawn. */
    row: (id) => H.store.placed.filter((e) => e.tag === 'tare' && e.take?.[1]?.item === id && e.sys),
    /** The eyes on the nearest thing of the row, E. */
    out: (id) => {
      const e = G.eyeWorld(), list = B.row(id).sort((a, b) => far(a.mid, e) - far(b.mid, e));
      if (!list.length) B.stop(`nothing on the shelves of ${id}: ${JSON.stringify(B.can(id))}`);
      const x = list[0], name = x.id;
      B.look(x.mid);
      const said = M.visorLines();
      B.key('KeyE'); B.idle();
      const h = B.held();
      if (!h || h.id === name) B.stop(`it did not come into the hand: ${JSON.stringify({said, hand: h?.id ?? null, log: R.log.slice(-2)})}`);
      return {said, kind: h.kind, name: h.data.name, g: h.data.g, id: h.id};
    },
    /** A button of a terminal by its id: the eyes on it, E. */
    press: (t, name) => { const p = R.screens.pointOf(t, name) ?? B.stop(`no ${name} on ${t}: ${R.screens.buttons(t)}`); B.look(p); B.key('KeyE'); },
    /** The nearest thing of a kind that stands in the world. */
    lies: (kind) => { const e = G.eyeWorld(); return R.st.person.world.filter((t) => t.kind === kind && t.pos).sort((a, b) => far(a.pos, e) - far(b.pos, e))[0] ?? B.stop(`no ${kind} lies here`); },
    mid: (id) => { const e = H.store.get(id) ?? B.stop(`nothing drawn of ${id}`), u = G.frameUp(g.frame); return e.mid ?? e.sys.map((v, i) => v + u[i] * e.size[1] * 0.5); },
    /** The eyes on a thing, E: it is in the hand, or in both. */
    grab: (id) => {
      B.look(B.mid(id));
      const said = M.visorLines();
      B.key('KeyE'); B.idle();
      if (B.held()?.id !== id) B.stop(`${id} did not come into the hand: ${JSON.stringify({said, hand: B.held()?.id ?? null, log: R.log.slice(-2)})}`);
      return said;
    },
    /** On foot to a point of the place; X with the eyes on a point of its ground. */
    to: (x, z, tol = 0.12) => { B.walkHere([[x, z]], {tol}); B.wait(0.2); },
    put: (x, z) => { B.look(g.frame.toSys([x, 0.02, z])); const said = M.visorLines(); B.key('KeyX'); B.idle(); B.wait(0.3); if (B.held()) B.stop(`it stays in the hand: ${JSON.stringify({said, log: R.log.slice(-2)})}`); },
    /** X held with the eyes along [x, up, z]: thrown. */
    fling: (x, z, up = 0.12) => { const e = G.eyeWorld(), d = g.frame.dirToSys([x, up, z]); B.look(e.map((v, i) => v + d[i] * 5)); B.key('KeyX', 1.1); B.wait(2.6); if (B.held()) B.stop(`it was not thrown: ${JSON.stringify(R.log.slice(-2))}`); },
    /** The lid of a box, a bag or a case: F with the eyes on it. */
    lid: (id, on) => { B.look(B.mid(id)); const said = M.visorLines(); B.key('KeyF'); B.until(() => (on ? H.boxes.st.id === id : !H.boxes.st.id) && !H.busy, 4, `the lid of ${id}`); B.wait(0.5); return said; },
    /** What the hand holds goes into the open one. */
    into: (id) => { B.look(B.mid(id)); const said = M.visorLines(); B.key('KeyE'); B.idle(); if (B.held()) B.stop(`it did not go in: ${JSON.stringify({said, log: R.log.slice(-2)})}`); return said; },
    /** The driver's way out of a dock, district points. */
    wayOut: (place, spot) => (R.spot(place, spot).spot.out ?? []).map((p) => R.geo.xz(g.frames[place].toSys([p[0], 0, p[1]]))),
    /** A row of a list on a terminal by its words, the wheel turns to it. */
    rowOf: (term, text) => {
      for (let i = 0; i < 14; i++) {
        const k = R.screens.buttons(term).findIndex((x) => x.includes(text));
        if (k >= 0) return B.button(term, text);
        B.look(R.screens.pointAt(term, 300, 420)); M.wheel(1); B.wait(0.15);
      }
      return B.stop(`no «${text}» on ${term}: ${R.screens.buttons(term)}`);
    },
    /** How a board names a freight that leaves here. */
    rowText: (j) => { const [a, b] = j.title.split(' — '); return `${a[0].toUpperCase()}${a.slice(1)} в ${b.split('→ ')[1]}`; },
    /** The tool's beam (1 is in the hand) takes a container and brings it to a point. */
    beam: (id, to, near = false) => {
      const loc = B.item(id).loc;
      B.look(loc.at === 'car' ? R.vehicles.cellPos(loc.car, loc.cell) : loc.pos); M.input({Mouse0: true}); B.wait(0.3);
      if (W.beam.id !== id) { M.input({Mouse0: false}); B.stop(`the beam did not take ${id}: ${JSON.stringify(M.visorLines())}`); }
      const n = Math.round((W.beam.dist - far(to, G.eyeWorld())) / 0.35);
      for (let i = 0; i < Math.abs(n); i++) M.wheel(Math.sign(n));
      B.look(to); B.wait(1.6); if (near) B.look(to);
      M.input({Mouse0: false}); B.wait(0.5);
      const q = B.item(id).loc;
      return {at: q.at, cell: q.cell ?? null};
    },
    /** From the side of a vehicle to its door, round the back when it is on the other side; in. */
    board: (car) => {
      const V = R.vehicles, c = V.byId(car), e = c.def.seats[0].exit, a = Math.sign(e[0]) || 1, l = c.toLocal ? c.toLocal(G.eyeWorld()) : rot(inv(c.q), G.eyeWorld().map((v, i) => v - c.pos[i])), b = Math.sign(l[0]) || 1;
      const way = [...(a === b ? [] : [[b * 4.3, 6.6], [a * 4.3, 6.6]]), [a * 2.55, 4.8], [a * 2.55, e[2]]]; // between the truck and the post of the loader
      B.walkHere(way.map(([x, z]) => { const p = g.frame.toLocal(V.toSys(car, [x, 0, z])); return [p[0], p[2]]; }), {tol: 0.3});
      return B.enter(car);
    },
    /** The docks of a node that no truck stands in or drives to, as its board of docks tells. */
    freeDocks: (node) => (R.st.net.nodes[node]?.docks ?? []).filter((d) => !d.truck && (!d.guest || d.guest === R.vehicles.riding?.car.id)).map((d) => d.id),
    /** By the wheel, quick: nothing is drawn. To a spot, or to a `dock` that is free: somebody may take it while we are on the way. */
    ride: (place, to, via = [], max = 1500) => {
      const any = to === 'dock'; let spot = any ? B.freeDocks(place)[0] ?? 'dock_1' : to;
      if (!R.vehicles.autoTo({place, spot}, {speed: 19, via})) B.stop('nobody at the wheel');
      const len = R.vehicles.auto.len, from = g.t;
      const seq = W.st.facts.at(-1)?.seq ?? 0;
      for (let t = 0; t < max && R.vehicles.auto && !R.vehicles.auto.done; t++) {
        M.advance(1, {render: false});
        const left = R.vehicles.auto?.left ?? 0, free = any && left > 90 && left < 320 ? B.freeDocks(place) : [];
        if (free.length && !free.includes(spot)) { spot = free[0]; R.vehicles.autoTo({place, spot}, {speed: 19}); }
      }
      if (!R.vehicles.auto) B.stop(`out of the seat on the way to ${place}: ${JSON.stringify({t: Math.round(g.t), frame: g.frame.id, health: W.fight.data.fighter.health, law: R.st.law.status, said: M.visorLines(), facts: W.st.facts.filter((f) => f.seq > seq).slice(-24).map((f) => [f.kind, Math.round(f.t ?? 0), JSON.stringify(f.data).slice(0, 130)])})}`);
      if (!R.vehicles.auto.done) {
        const a = R.vehicles.auto, c = R.vehicles.riding?.car, F = g.frames[place], at = (p) => F.toLocal(p).filter((_, i) => i !== 1).map((v) => +v.toFixed(1));
        const by = c && R.vehicles.cars.filter((o) => o && o !== c && !(o.flags & 512) && far(o.pos, c.pos) < 40).map((o) => [o.id, ...at(o.pos), +o.v.toFixed(1), o.flags, o.driver]);
        B.stop(`the way to ${place}, ${spot}, is not over: ${JSON.stringify({docks: R.st.net.nodes[place]?.docks, left: Math.round(a.left), len: Math.round(len), want: +a.v.toFixed(2), off: +a.off.toFixed(1), stuck: a.stuck, t: Math.round(g.t), at: c && at(c.pos), nose: c && at(R.vehicles.toSys(c.id, [0, 0, -c.def.len / 2])), by, energy: R.st.vehicles.find((q) => q.id === c?.id)?.energy})}`);
      }
      R.vehicles.autoStop(); B.wait(1);
      return {km: +(len / 1000).toFixed(1), s: Math.round(g.t - from)};
    },
    /** On foot to a terminal of the place the body is in, round everything. */
    atTerm: (place, kind) => {
      const t = R.places[place].terminals.find((x) => x.kind === kind) ?? B.stop(`no ${kind} in ${place}`), n = t.normal ?? [0, 0, 1];
      const p = g.frame.toLocal(g.frames[place].toSys([t.pos[0] + n[0] * 1.5, t.pos[1], t.pos[2] + n[2] * 1.5]));
      B.goTo([p[0], p[2]]); B.look(R.screens.pointAt(t.id, 640, 360));
      return t.id;
    },
    /** What its display says. */
    words: (id) => Object.values(T.words(T.list()[id])).join(' · '),
    /** F with the eyes away from everything: the thing in the hand is used. */
    use: (hold = 0.2) => { const e = G.eyeWorld(), u = G.frameUp(g.frame), d = R.eyeDir().dir; B.look(e.map((v, i) => v + d[i] + 1.4 * u[i])); const said = M.visorLines(); B.key('KeyF', hold); B.idle(); B.wait(0.4); return said; },
    /** What the pack or the belt or the hand lets go of: X with the eyes on the ground. */
    drop: (dx = 1.1) => { const e = g.body.pos, y = g.body.yaw, f = g.frame, p = f.toSys([e[0] - Math.sin(y) * dx, 0.02, e[2] - Math.cos(y) * dx]); B.look(p); B.wait(0.3); B.key('KeyX'); B.idle(); },
  });
}
/* eslint-enable no-undef */

await runBot('route-cargo', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installCargo);

  if (part('yard')) {
    const start = await ev(() => {
      const B = __bot; B.jump('cargo_yard'); B.wait(0.8);
      return {list: Object.fromEntries(Object.entries(B.T.list()).filter(([, s]) => s.mine).map(([id, s]) => [s.good, [id, s.pack, s.cond, s.n]])), at: B.g.body.pos.map((v) => +v.toFixed(1)), closed: B.T.closed.count};
    });
    log('the row in the yard', start);
    check('seven kinds of containers stand in the yard, whole', Object.keys(start.list).length === 7 && Object.values(start.list).every((x) => x[2] === 100), start);
    await shot('yard');
    const crate = await ev(() => {
      const B = __bot, id = B.find('metal');
      B.before(id);
      const g0 = B.can(id).g, opened = B.open(id), n = B.row(id).length, a = B.out(id), left = g0 - B.can(id).g;
      const words = B.M.visorLines();
      B.look(B.face(id, 0, 0.1)); const back = B.M.visorLines(); B.key('KeyE'); B.idle(); B.wait(0.4);
      return {opened, n, a, left, words, back, hand: B.held()?.kind ?? null, g: [g0, B.can(id).g], shut: B.shut(id), panel: B.words(id)};
    });
    check('the crate opens by E held; an ingot comes out and goes back', crate.n > 0 && crate.a.kind === 'ingot' && crate.left === crate.a.g && !crate.hand && crate.g[0] === crate.g[1], crate);
    const bin = await ev(() => {
      const B = __bot, id = B.find('ore_cu');
      B.before(id, 1.35);
      const g0 = B.can(id).g; B.look(B.face(id, 0, 0.3)); const said = B.M.visorLines(), a = B.out(id);
      const left = g0 - B.can(id).g; B.look(B.face(id, 0, 0.2)); const back = B.M.visorLines(); B.key('KeyE'); B.idle(); B.wait(0.3);
      return {said, a, left, back, next: B.can(id).next, hand: B.held()?.kind ?? null, g: [g0, B.can(id).g]};
    });
    log('the bin', bin);
    check('a piece of ore comes off the heap of the bin and goes back', bin.a.kind === 'chunk' && bin.left === bin.a.g && !bin.hand && bin.g[0] === bin.g[1], bin);
    const tank = await ev(() => {
      const B = __bot, id = B.find('water');
      B.before(id, 1.5);
      B.key('Digit3'); B.idle(); const h = B.held(), ml0 = h.data.ml;
      B.look(B.face(id, 0.31, -0.108)); const said = B.M.visorLines(), g0 = B.can(id).g;
      B.key('KeyE', 2.4); B.idle(); const ml = B.held().data.ml, left = B.can(id).g;
      B.key('KeyG'); B.idle();
      return {kind: h.kind, said, ml: [ml0, ml], took: g0 - left, words: B.words(id)};
    });
    check('a flask fills under the tap of the tank, and the tank has less', tank.ml[1] > tank.ml[0] + 300 && tank.took === tank.ml[1] - tank.ml[0], tank);
    const food = await ev(() => {
      const B = __bot, {R, g} = B, id = B.find('food');
      B.before(id); const opened = B.open(id), a = B.out(id), said = B.M.visorLines();
      const hp0 = B.M.work.W.fight.data.fighter.health;
      const use = B.use(), eaten0 = !B.held(), shut = B.shut(id); B.wait(1.5);
      return {opened, a, said, use, eaten0, eaten: !B.held(), hp: [hp0, B.M.work.W.fight.data.fighter.health], shut, temp: B.can(id).temp, fed: B.can(id).fed, words: B.words(id), log: R.log.slice(-4).map((l) => [l.kind, l.ok, l.reason])};
    });
    check('a ration out of the cold container is eaten', food.a.kind === 'ration' && food.eaten, food);
    check('in the yard the container lives by its own battery', food.fed === false && /холод ещё/.test(food.words), food);
    const mod = await ev(() => {
      const B = __bot, id = B.find('modules');
      B.before(id); const share = B.can(id).share, opened = B.open(id), a = B.out(id);
      B.look(B.face(id, 0, 0.1)); B.key('KeyE'); B.idle(); B.wait(0.3);
      return {opened, a, share: [share, B.can(id).share], cut: B.can(id).cut, hand: B.held()?.kind ?? null, shut: B.shut(id), words: B.words(id)};
    });
    check('the seal is cut, the case is worth 60 %', mod.cut && mod.share[0] > 1.6 * mod.share[1] && !mod.hand, mod);
    const rack = await ev(() => {
      const B = __bot, id = B.find('cells');
      B.before(id); B.look(B.face(id, 0.395, 0.39)); const socket = B.M.visorLines(); const opened = B.open(id), a = B.out(id);
      B.look(B.face(id, 0, 0.1)); B.key('KeyE'); B.idle(); B.wait(0.3);
      return {socket, opened, a, hand: B.held()?.kind ?? null, shut: B.shut(id)};
    });
    check('a battery comes out of the rack and goes back', rack.a.kind === 'battery' && !rack.hand, rack);
    const ammo = await ev(() => {
      const B = __bot, id = B.find('ammo'), W = B.W;
      B.before(id); const opened = B.open(id), a = B.out(id), sp0 = W.fight.data.fighter.spares;
      const said = B.use();
      return {opened, a, said, spares: [sp0, W.fight.data.fighter.spares], shut: B.shut(id)};
    });
    check('a charge out of the red box becomes a spare battery', ammo.a.kind === 'battery' && ammo.spares[1] === ammo.spares[0] + 1, ammo);
  }

  if (part('hand')) {
    const can = await ev(() => {
      const B = __bot, {R, g} = B;
      B.jump('cargo_hand'); B.wait(0.8);
      const c = B.lies('canister'), id = c.id, tank = B.find('water'), [x, , z] = g.frame.toLocal(c.pos);
      B.to(x, z + 1.4); const word = B.grab(id), two = B.H.rig.two;
      B.before(tank, 1.5); B.look(B.face(tank, 0.31, -0.108));
      const said = B.M.visorLines(), g0 = B.can(tank).g, s = B.hold('KeyE', () => B.held()?.data.ml >= 20000, 16, 'the canister fills'); B.idle();
      const ml = B.held().data.ml, took = g0 - B.can(tank).g;
      B.to(x, z + 1.0); B.put(x + 0.9, z + 0.6);
      const lies = () => R.st.person.world.find((t) => t.id === id);
      B.key('Digit3'); B.idle(); if (!B.held()) B.stop(`no flask by 3: ${JSON.stringify({belt: R.st.person.belt, said: B.M.visorLines(), log: R.log.slice(-3), toast: R.toasts?.slice?.(-2)})}`); const f0 = B.held().data.ml;
      B.look(B.mid(id)); const pour = B.M.visorLines(); B.key('KeyE', 1.3); B.idle();
      if (!lies()) B.stop(`the canister was taken instead of poured: ${JSON.stringify({pour, hand: B.held()?.kind, log: R.log.slice(-3)})}`); const f1 = B.held().data.ml, c1 = lies().ml;
      B.key('KeyG'); B.idle();
      B.grab(id); const tilt = B.use(1.3), c2 = B.held().data.ml, f2 = (R.st.person.belt ?? []).find((t) => t && t.ml_max > 0 && t.kind !== 'canister')?.ml ?? null;
      B.put(x + 0.9, z + 0.6);
      return {word, two, said, s, ml, took, pour, flask: [f0, f1, f2], left: [ml, c1, c2], tilt};
    });
    log('the canister', can);
    check('twenty litres run into the canister, and the tank has as much less', can.two && can.ml === 20000 && can.took === 20000, can);
    check('it fills a flask, standing and out of both hands', can.flask[1] > can.flask[0] && can.left[0] - can.left[1] === can.flask[1] - can.flask[0] && can.left[1] - can.left[2] === can.flask[2] - can.flask[1], can);
  }

  if (part('give')) {
    const give = await ev(() => {
      const B = __bot, {R, M, g} = B;
      B.jump('cargo_hand'); B.wait(0.8);
      const c = B.lies('canister'), id = c.id, tank = B.find('water'), [x, , z] = g.frame.toLocal(c.pos), short = R.st.tare.hand.short.hub ?? null;
      if (!short) B.stop(`the hub has water enough: ${JSON.stringify(R.st.tare.hand.short)}`);
      B.to(x, z + 1.4); B.grab(id); B.before(tank, 1.5); B.look(B.face(tank, 0.31, -0.108));
      B.hold('KeyE', () => B.held()?.data.ml >= 20000, 16, 'the canister fills'); B.idle();
      const {spot} = R.spot('hub', 'hub_tap'), w = R.wallet(), n = spot.normal ?? [0, 0, 1];
      B.goTo([spot.pos[0], spot.pos[2] + 1.2 * (n[2] || 1)]); B.wait(0.3);
      B.look(g.frames.hub.toSys([spot.pos[0], spot.pos[1] - 0.1, spot.pos[2]]));
      const said = M.visorLines(); B.key('KeyE'); B.idle(); B.wait(0.4);
      return {short, said, hand: B.held()?.kind ?? null, left: B.held()?.data.ml ?? null, income: R.wallet() - w, log: R.log.slice(-1).map((l) => [l.kind, l.ok, l.reason ?? null]), at: g.body.pos.map((v) => +v.toFixed(1))};
    });
    log('twenty litres where water is short', give);
    check('a dry tap takes the canister and pays for it', give.left === 0 && give.income > 0, give);
  }

  if (part('gun')) {
    const gun = await ev(() => {
      const B = __bot, {W, M} = B, f = () => W.fight.data.fighter;
      B.jump('cargo_yard'); B.wait(0.8);
      const id = B.find('cells'), b0 = f().battery, j0 = B.can(id).juice;
      B.before(id); B.open(id); B.look(B.face(id, 0.395, 0.39));
      const said = M.visorLines(); B.key('KeyE'); B.idle(); B.wait(0.3);
      return {said, battery: [b0, f().battery], juice: [j0, B.can(id).juice], shut: B.shut(id)};
    });
    log('the carbine at the rack', gun);
    check('an open rack fills the carbine up', gun.battery[1] > gun.battery[0] && gun.juice[1] < gun.juice[0], gun);
  }

  if (part('bag')) {
    const bag = await ev(() => {
      const B = __bot, {R, g} = B; B.jump('cargo_hand'); B.wait(0.8);
      const cold = B.find('meds'), c = B.lies('coolbag'), id = c.id, [x, , z] = g.frame.toLocal(c.pos);
      const kept = () => R.st.tare.hand.bags?.[id] ?? null, inside = () => R.st.person.world.find((t) => t.id === id)?.items ?? [];
      B.before(cold); B.open(cold); const pen = B.out(cold);
      B.to(x, z + 1.2); const words = [B.lid(id, true), B.into(id)]; B.lid(id, false);
      B.before(cold); const other = B.out(cold); B.key('KeyG'); B.idle(); B.shut(cold);
      // A while in the yard: the bag gives its cold away, the open door gives it back.
      B.M.advance(150, {render: false}); const had = kept();
      B.before(cold); B.open(cold); B.to(x, z + 1.2); B.grab(id);
      B.before(cold); B.look(B.face(cold, 0, 0.1)); words.push(B.M.visorLines()); B.key('KeyE'); B.idle(); B.wait(0.3); const now = kept();
      B.to(x, z + 1.2); B.put(x, z); B.before(cold); B.shut(cold);
      B.M.advance(620, {render: false});
      const all = [...(R.st.person.belt ?? []), ...(R.st.person.back?.items ?? [])].filter(Boolean);
      return {words, pen: pen.kind, had, now, inBag: inside().map((t) => [t.kind, t.quality]), inPack: all.filter((t) => t.id === other.id).map((t) => [t.kind, t.quality])};
    });
    log('the thermal bag', bag);
    check('an open thermal container gives the bag its cold back', bag.now > bag.had, bag);
    check('a medpen in the bag stays good, one in the pack gets worse', bag.inBag.length === 1 && bag.inPack.length === 1 && bag.inBag[0][1] > bag.inPack[0][1], bag);
  }

  if (part('hard')) {
    const hard = await ev(() => {
      const B = __bot, {R, g} = B; B.jump('cargo_hand'); B.wait(0.8);
      const box = B.find('modules'), c = B.lies('hardcase'), id = c.id, [x, , z] = g.frame.toLocal(c.pos);
      const world = (k) => R.st.person.world.find((t) => t.id === k);
      B.before(box); B.open(box);
      const a = B.out(box), q0 = B.held().data.quality; B.to(x - 1.1, z + 1.6); B.fling(0, 1); const q1 = world(a.id)?.quality ?? null, log = R.log.slice(-2);
      B.before(box); const b = B.out(box), p0 = B.held().data.quality;
      B.to(x, z + 1.2); const words = [B.lid(id, true), B.into(id)]; B.lid(id, false);
      B.grab(id); B.to(x - 1.1, z + 1.6); B.fling(0, 1);
      const p1 = world(id)?.items?.find((t) => t.id === b.id)?.quality ?? null;
      return {kind: a.kind, bare: [q0, q1], cased: [p0, p1], words, log};
    });
    log('the hard case', hard);
    check('a module thrown bare gets worse, in the hard case it does not', hard.bare[1] < hard.bare[0] && hard.cased[1] === hard.cased[0], hard);
    await shot('hand');
  }

  if (part('rack')) {
    const trip = (late) => ev((late) => {
      const B = __bot, {R} = B, car = 'v_truck2';
      B.jump('cargo_truck'); B.wait(1 + late); B.blows();
      const v = () => R.st.vehicles.find((x) => x.id === car);
      const mine = () => Object.fromEntries(Object.entries(B.T.list()).filter(([, s]) => s.mine).map(([id, s]) => [s.good, [id, s.cond, s.temp ?? null, s.fed ?? null]]));
      const before = mine(), e0 = v().energy, s = B.drive({place: 'settlement', spot: 'dock_2'}, {via: B.wayOut('hub', 'dock_1')});
      return {s, before, after: mine(), energy: [e0, v().energy], hull: v().hull, blows: B.blows()};
    }, late);
    let road = await trip(0);
    log('the road to the settlement with four kinds aboard', road);
    // Two wide ones do not pass in the bend before the settlement: a driver who has met the patrol's carrier there starts later.
    for (let k = 1; k < 4 && road.blows.length; k++) { road = await trip(k * 20); log(`once more, ${k * 20} s later`, road); }
    check('careful driving costs nothing: every container comes at 100 %, the bed feeds the cold one', !road.blows.length && ['food', 'modules', 'ammo', 'cells'].every((k) => road.after[k]?.[1] === 100) && road.after.food[3] === true, road);
    const plug = await ev(() => {
      const B = __bot, {R, g} = B, V = R.vehicles, car = 'v_truck2', c = V.byId(car), v = () => R.st.vehicles.find((x) => x.id === car);
      const id = B.find('cells'), cell = c.def.cells[B.item(id).loc.cell], e = c.def.seats[0].exit, a = Math.sign(e[0]) || 1, b = Math.sign(cell[0]) || 1;
      B.leave();
      const way = a === b ? [[b * 2.7, cell[2]]] : [[a * 2.9, 6.2], [b * 2.9, 6.2], [b * 2.7, cell[2]]];
      B.walkHere(way.map(([x, z]) => { const p = g.frame.toLocal(V.toSys(car, [x, 0, z])); return [p[0], p[2]]; }), {tol: 0.2});
      B.look(B.face(id, 0.395, 0.39));
      const said = B.M.visorLines(), e0 = v().energy, j0 = B.can(id).juice;
      const s = B.hold('KeyE', () => v().energy >= 99.5, 60, 'the truck charges'); B.idle();
      return {said, s, energy: [e0, v().energy], juice: [j0, B.can(id).juice]};
    });
    log('the socket of the rack', plug);
    check('the rack in its bed charges the truck', plug.energy[1] > plug.energy[0] && plug.juice[1] < plug.juice[0], plug);
    await shot('rack');
  }

  if (part('cold')) {
    const buy = await ev(() => {
      const B = __bot, {R, W} = B, t = 'hub_market_2';
      // This start clears the bed of what the earlier parts have left in it.
      B.jump('cargo_seal'); B.wait(0.5); B.jump('net-market'); B.wait(1);
      const car = R.st.net.here.car, had = new Set(W.st.items.map((i) => i.id)), w = R.wallet();
      B.rowOf(t, 'Медикаменты'); B.press(t, 'buy1');
      const mine = () => W.st.items.find((i) => !had.has(i.id) && i.loc?.at === 'car' && i.loc.car === car);
      B.until(() => mine() && !R.st.net.ops.length, 90, 'the loader');
      const id = mine().id, s = B.can(id);
      return {car, id, paid: w - R.wallet(), state: [s.pack, s.cond, s.temp, s.fed], to: R.st.net.here.offers.meds?.to?.[0]?.node ?? null};
    });
    log('a thermal container of medicines, bought', buy);
    check('the thermal container stands in the truck, cold, on its power', buy.paid > 0 && buy.state[0] === 'cold' && buy.state[1] === 100 && buy.state[3] === true, buy);
    const warm = await ev(({id, car}) => {
      const B = __bot, {R, M, g} = B, V = R.vehicles, p = g.frames.hub.toLocal(V.toSys(car, [4.3, 0, 3.4]));
      B.walk([[-50, 2], [-37, 14], [p[0], p[2]]].map((q) => ({in: 'hub', at: q})), {run: false, tol: 0.4});
      B.key('Digit1'); B.wait(0.5);
      const down = B.beam(id, V.toSys(car, [3.4, 0.65, 7.2])); B.key('Digit1'); B.wait(0.5);
      const s0 = {...B.can(id)}, way = [];
      let s = 0;
      while (B.can(id).cond > 78 && s < 1800) { M.advance(10, {render: false}); s += 10; if (s % 120 === 0) way.push([s, B.can(id).temp, Math.round(B.can(id).power_s), B.can(id).cond]); }
      B.look(B.face(id)); const said = M.visorLines(), panel = B.words(id), cond = B.can(id).cond;
      B.key('Digit1'); B.wait(0.5);
      const up = B.beam(id, V.cellPos(car, 1), true); B.key('Digit1'); B.wait(0.5);
      return {down, fed: s0.fed, power: s0.power_s, s, way, said, panel, cond, up};
    }, buy);
    log('it stands in the yard without power', warm);
    check('the cold holds for minutes, then it warms and gets worse', warm.down.at === 'place' && warm.fed === false && warm.s > 300 && warm.cond < 90 && warm.up.at === 'car', warm);
    const sale = await ev(({id, car, to}) => {
      const B = __bot, {R} = B, node = to ?? 'settlement';
      B.board(car);
      const way = B.ride(node, 'dock', B.wayOut('hub', 'dock_1')), after = {...B.can(id)};
      B.leave();
      const t = B.atTerm(node, 'market'), h = R.st.net.here, worn = h.worn?.meds ?? null, w = R.wallet(), price = h.offers.meds.sell1;
      B.rowOf(t, 'Медикаменты'); B.press(t, 'sell1');
      B.until(() => !R.st.net.ops.length, 60, 'the loader takes it'); B.wait(0.5);
      return {node, way, after: [after.temp, after.cond, after.fed], worn, price, income: R.wallet() - w};
    }, buy);
    log('sold warm', sale);
    check('on the road the truck cools it again; it is sold for what it is worth', sale.after[0] < 80 && sale.after[2] === true && sale.worn?.[0]?.cond < 90 && sale.income === sale.price && sale.income > 0, sale);
    await shot('cold-sold');
  }

  if (part('jobs')) {
    // What the hub's board has of the three goes into the bed first; the boards change with the hours, so the rest is fetched where it is.
    const start = await ev(() => {
      const B = __bot, {R, g} = B, t = 'hub_jobs', V = R.vehicles;
      B.jump('cargo_seal'); B.wait(0.5); B.jump('net-jobs'); B.wait(1);
      const car = R.st.net.here.car, got = [];
      for (const care of ['danger', 'cold', 'fragile']) {
        const j = got.length < 2 && R.st.net.jobs.find((x) => x.status === 'open' && x.care === care && x.from === 'hub');
        if (!j) continue;
        B.rowOf(t, B.rowText(j)); B.wait(0.3); B.press(t, 'take'); B.wait(0.4);
        got.push({id: j.id, care, title: j.title, to: j.to, units: j.units, pay: j.pay, status: R.st.net.jobs.find((x) => x.id === j.id)?.status});
      }
      const s = got.length ? B.until(() => got.every((q) => R.st.net.jobs.find((x) => x.id === q.id).aboard >= q.units) && !R.st.net.ops.length, 200, 'the loader puts the freights in') : 0;
      const p = g.frames.hub.toLocal(V.toSys(car, [4.3, 0, 3.4]));
      B.walk([[-55.4, -20], [-55.4, -10], [-55.4, -3], [-37, 14], [p[0], p[2]]].map((q) => ({in: 'hub', at: q})), {run: true, tol: 0.4});
      B.board(car);
      return {got, car, s, boards: R.st.net.jobs.filter((x) => x.status === 'open' && x.care).map((x) => [x.care, x.from, x.to])};
    });
    log('the hub\'s board', start);
    check('freights with character are taken at the board and loaded', start.got.every((j) => j.status === 'taken'), start);
    await shot('jobs-board');
    /** To the nearest board that has such a freight; it is taken and loaded. */
    const fetch = (care) => ev(({care, car}) => {
      const B = __bot, {R, g} = B, V = R.vehicles, gate = (n) => R.data.nodes.find((q) => q.id === n).gate, far = (a, b) => Math.hypot(gate(a)[0] - gate(b)[0], gate(a)[1] - gate(b)[1]), way = [];
      for (let k = 0; k < 4; k++) {
        const here = R.st.net.here, node = here.node, open = () => R.st.net.jobs.filter((x) => x.status === 'open' && x.care === care), cost = (x) => far(node, x.from) + far(x.from, x.to);
        const j0 = open().sort((a, b) => cost(a) - cost(b))[0] ?? B.stop(`no ${care} freight on the boards: ${JSON.stringify(R.st.net.jobs.map((x) => [x.id, x.care, x.from, x.to]))}`);
        if (j0.from !== node) way.push(B.ride(j0.from, 'dock', B.wayOut(node, here.dock)));
        const j = open().find((x) => x.id === j0.id) ?? open().find((x) => x.from === j0.from);
        if (!j) continue; // somebody was quicker
        B.leave(); const t = B.atTerm(j.from, 'jobs'), job = () => R.st.net.jobs.find((x) => x.id === j.id) ?? null;
        if (job()) { B.rowOf(t, B.rowText(j)); B.wait(0.3); if (job()) B.press(t, 'take'); B.wait(0.4); }
        const got = job()?.status === 'taken', back = () => { const c = V.byId(car), e = c.def.seats[0].exit, p = g.frame.toLocal(V.toSys(car, [Math.sign(e[0]) * 3.4, 0, e[2]])); B.goTo([p[0], p[2]]); B.enter(car); };
        // The goods went while it walked to the board: into the truck again and on to the next one.
        if (!got && (!job() || /уже нет|уже забрали/.test(R.log.at(-1)?.reason ?? ''))) { way.push(`${j.title}: gone at the board`); back(); continue; }
        if (!got) B.stop(`the board does not give it: ${JSON.stringify({log: R.log.slice(-3), t, buttons: R.screens.buttons(t)})}`);
        B.until(() => job()?.aboard >= j.units && !R.st.net.ops.length, 200, () => `the loader: ${JSON.stringify(job())}`);
        back();
        return {id: j.id, care, title: j.title, from: j.from, to: j.to, units: j.units, pay: j.pay, way};
      }
      return B.stop(`no ${care} freight could be taken`);
    }, {care, car: start.car});
    const bring = (j) => ev((j) => {
      const B = __bot, {R} = B, w = R.wallet(), job = () => R.st.net.jobs.find((x) => x.id === j.id) ?? null, here = R.st.net.here, before = job(), said = B.M.visorLines();
      B.blows();
      const way = B.ride(j.to, 'dock', B.wayOut(here.node, here.dock));
      B.until(() => !job() || job().status === 'done', 120, () => `the freight is handed over: ${JSON.stringify(job())}`); B.wait(1);
      return {title: j.title, care: j.care, way, said, temp: before?.temp ?? null, cond: before?.cond ?? null, pay: j.pay, paid: R.wallet() - w, blows: B.blows()};
    }, j);
    const done = [];
    for (const j of start.got) { done.push(await bring(j)); log('handed over', done.at(-1)); }
    // One of each without a blow on the road.
    const of = (care) => done.find((d) => d.care === care && !d.blows.length), full = (d) => !!d && d.paid === d.pay && d.pay > 0;
    for (const care of ['danger', 'fragile', 'cold']) for (let k = 0; k < 3 && !of(care); k++) {
      const j = await fetch(care); log('taken on the way', j);
      done.push(await bring(j)); log('handed over', done.at(-1));
    }
    check('the dangerous freight is paid in full', full(of('danger')), of('danger') ?? done);
    check('the fragile freight comes whole and is paid in full', full(of('fragile')), of('fragile') ?? done);
    check('the cold chain holds to the end, paid in full', full(of('cold')) && of('cold').temp < 80, of('cold') ?? done);
    await shot('jobs-done');
  }

  if (part('seal')) {
    const s = await ev(() => {
      const B = __bot, {R} = B;
      B.jump('cargo_seal'); B.wait(1);
      const id = B.find('modules', (x) => x.owner), n0 = R.st.law.crimes.length;
      B.look(B.face(id, 0.055, -0.21)); const words = B.M.visorLines();
      B.open(id); const panel = B.words(id);
      let said = null;
      const t = B.until(() => { const q = R.st.law.said; if (q?.who) said ??= [q.who, q.a, q.b]; return R.st.law.crimes.length > n0; }, 40, () => `the report: ${JSON.stringify({said, law: R.st.law.status})}`);
      return {words, panel, said, t, before: R.st.law.crimes.slice(0, n0).map((c) => [c.kind, c.how, c.place]), crime: R.st.law.crimes.at(-1), status: R.st.law.status, cut: B.can(id).cut};
    });
    log('a foreign seal', s);
    check('a seal cut on a foreign case is seen and reported as theft', s.cut && /преступление/.test(s.words.join(' ')) && s.crime?.kind === 'theft', s);
    await shot('seal');
  }

  if (part('charge')) {
    const blast = async (z) => ev((stand) => {
      const B = __bot, {M, g} = B, W = B.W, f = () => W.fight.data.fighter;
      B.jump('cargo_charge'); B.wait(0.8);
      const ammo = B.find('ammo'), metal = B.find('metal'), aim = W.items.poseOf(B.item(ammo)).p;
      if (stand != null) B.to(g.body.pos[0], stand);
      B.key('Digit2'); B.wait(1.2);
      const tool = W.tool, hp0 = f().health, m0 = B.can(metal).cond;
      let shots = 0;
      M.input({Mouse2: true}); B.look(aim); B.wait(0.5);
      while (B.can(ammo) && B.can(ammo).fuse == null && shots < 40) { M.lookAt(aim); M.input({Mouse0: true}); B.wait(0.1); M.input({Mouse0: false}); B.wait(0.25); shots++; }
      M.input({Mouse2: false});
      const cond = B.can(ammo)?.cond ?? null, said = M.visorLines(), panel = B.can(ammo) ? B.words(ammo) : null;
      const s = B.until(() => !B.can(ammo), 9, () => `the blast: ${JSON.stringify({tool, shots, state: B.can(ammo)})}`); B.wait(0.6);
      const e = g.body.pos;
      return {tool, shots, cond, said, panel, s, health: [hp0, f().health], metal: [m0, B.can(metal)?.cond ?? null], at: e.map((v) => +v.toFixed(1))};
    }, z);
    const far = await blast(null);
    log('a box of charges, from twelve metres', far);
    check('shot below 45 %, it warns for seconds and goes off; the crate beside it is hurt, the one who stands off is not', far.cond != null && far.cond < 45 && far.s > 2 && far.metal[1] < far.metal[0] && far.health[1] === far.health[0], far);
    await shot('blast');
    const near = await blast(-2.4);
    log('the same from four metres', near);
    check('who stands four metres off is hurt', near.health[1] < near.health[0], near);
  }

  const eyes = await ev(() => ({w2: __bot.g.checks.world2Body}));
  log('eyes', eyes);
  check('the eyes never jumped (WORLD-2)', eyes.w2 === 0, eyes);
});
