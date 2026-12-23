// The bot of the containers (region/tare.mjs, net/crates.mjs, region/tare.rs):
// everything by the body — the eyes on a container, E held at its door, the
// things from its shelves into the hand, the tap, the socket, the beam, the
// wheel — and nothing warps but the starts of the debugger.
//
//   yard   seven kinds in a row: the crate opens, an ingot out and back; a
//          piece of ore off the heap; a flask and a canister at the tank's
//          tap; a ration out of the cold, eaten; the seal cut; a battery out
//          of the rack; the leaves shut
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
  Object.assign(B, {
    T, W, H, far,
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
      return {said, a, left, back, hand: B.held()?.kind ?? null, g: [g0, B.can(id).g]};
    });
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

  const eyes = await ev(() => ({w2: __bot.g.checks.world2Body}));
  log('eyes', eyes);
  check('the eyes never jumped (WORLD-2)', eyes.w2 === 0, eyes);
});
