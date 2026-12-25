// The bot of the rotating hangars (hangars.mjs, ADR 0098) and of the pilot's own
// hangar (ADR 0099): the pilot's way down and up, with the player's keys, body and eyes.
//
//   down:   in the seat on А1, T → the floor goes down with the ship, the pallet
//           takes it to the room, the room rides down the ring shaft into the deep
//           hangar (ADR 0104), all of it from the cockpit, no loading, no jump
//   stairs: out of the ship, over the balcony into the glass lift, up to the hall, up the
//           stairs, along the gallery, the people's lift to the technical passage, into А1
//   up:     «Наверх» on the ship terminal by the door → the ship comes up on its
//           pallet, the pilot climbs in and takes off
//   own:    at the terminal of the own hangar: a filter, another ship, «В ангар» →
//           the one on the stand goes to the store, the other one comes; the pilot
//           goes aboard and rides up in it; back down, «Убрать» → the stand is empty
//   room:   on foot: the panel of the room takes it up with whoever stands in it, and down again
//   crane:  crates come up by the freight lift, the crane of the deep hangar takes them all at
//           once and sets them down on the field
//   car:    the freight lift brings the pilot's rover, it drives over the hall, the ramp comes
//           down, up into the bay, out beside it, the door shuts; the ship goes up and flies with it
//   sky:    from 900 m, T → the port gives a gate → in through it, down on the
//           pallet, the clamps, down to the box
//   port:   twenty minutes of the port alone: ships land and leave, never more
//           than five in the sky, the stopwatch of the gates
//
// Usage: node tools/route-hangars.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=down,stairs,up,own,room,crane,car,sky,port]
// (`up` needs `down` before it: it is the same ship.)
import {runBot} from './region-bot.mjs';

/* eslint-disable no-undef */
function installHangars() {
  const B = window.__bot, {M, G, g} = B, P = M.hangars, PLAN = M.places.city;
  Object.assign(B, {
    jump: (id) => { if (!M.debugStart(id)) throw new Error(`no jump ${id}`); M.advance(0.3); const c = g.checks; B.since = [c.world2Body, c.world2Ship, c.log.length]; },
    me: () => P.st.data.player,
    /** Until `test()` is true; how long it took. `each` runs every tenth of a second. */
    till: (what, test, max, each = null) => { let t = 0; while (!test()) { if (t >= max) throw new Error(`${what}: not in ${max} s, ${JSON.stringify(P.st.data.player)}`); each?.(t); M.advance(0.1); t += 0.1; } return +t.toFixed(1); },
    /** Has the eye or the ship jumped (WORLD-2) since the bot's own debug warp, which is one itself? */
    whole: () => { const c = g.checks, [a, b, n] = B.since; return {body: c.world2Body - a, ship: c.world2Ship - b, log: c.log.slice(n).filter((l) => /world2/.test(l.ev)).slice(0, 3)}; },
    at: () => g.body.pos.map((v) => +v.toFixed(2)),
    ship: (...pts) => pts.map(([x, z]) => ({frame: 'ship', p: [x, 0, z]})),
    city: (...pts) => pts.map((p) => ({frame: 'city', p: p.length === 2 ? [p[0], 0, p[1]] : p})),
    PLAN,
    /** A direction of the system in the axes of a turn. */
    unrot: (q, v) => { const [w, x, y, z] = [q[0], -q[1], -q[2], -q[3]], t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; },
    /** A press on a ship terminal: the gaze on the button, E. */
    push: (id, button) => { const p = M.region.screens.pointOf(id, button); if (!p) throw new Error(`no button ${button} on ${id}: ${M.region.screens.buttons(id)}`); B.look(p); const said = M.visorLines(); B.key('KeyE'); return said; },
    own: () => M.hangars.terminals.fresh(0),
    /** The room: how far down and along, its doors. */
    room: () => M.hangars.deep.st,
    docked: () => M.hangars.deep.st.y === 140 && M.hangars.deep.st.z === 55.5,
    /** A people's lift (0 to the passage, 1 to the deep hangar): call it, step in, ride to the other end. */
    lift: (k, from, door, inside) => {
      const l = M.hangars.lifts[k], ready = () => l.car.phase === 'idle' && l.car.doors > 0.95;
      B.walk(B.city(door), {tol: 0.2}); B.look(g.frames.city.toSys([l.at[0], g.body.pos[1] + 1.4, l.at[1]])); const said = M.visorLines(); B.key('KeyE');
      const wait = B.till('the car', () => l.car.at === from && ready(), 60);
      B.walk(B.city(inside), {tol: 0.2}); const word = M.visorLines(), isIn = M.hangars.inCar(); B.key('KeyE');
      const ride = B.till('the other end', () => l.car.at === 1 - from && ready(), 60);
      return {said, wait, inside: isIn, word, ride, at: B.at()};
    },
  });
}
const OUT = [[0.68, -4.3], [0.4, -0.45], [-0.95, -0.45], [-0.95, -3.45], [0.45, -3.6], [0.3, -5.6], [0, -6.6], [0, -8], [0, -9.6]];

await runBot('route-hangars', async ({page, opt, log, check, shot, ev}) => {
  await page.evaluate(installHangars);
  const only = opt.only ? new Set(String(opt.only).split(',')) : null, part = (id) => !only || only.has(id);

  if (part('down')) {
    await ev(() => { __bot.jump('city-hangar-1-pad-seat'); __bot.M.advance(1); });
    await shot('on-top');
    const a = await ev(() => {
      const B = __bot, {M, g} = B, y0 = B.G.eyeWorld(), said = M.visorLines();
      B.key('KeyT');
      const t = B.till('the floor goes', () => M.hangars.poses()[2] < 10, 20);
      return {said, t, seated: g.seated, frame: g.frame.id, fell: +Math.hypot(...y0.map((v, i) => v - B.G.eyeWorld()[i])).toFixed(1)};
    });
    check('T on top: the floor goes down with the ship, the pilot sits', a.seated && a.fell > 9, a);
    await shot('going-down');
    const b = await ev(() => {
      const B = __bot, {M, g} = B;
      // The take-off is refused on the lift: the pilot pulls up, the ship stays on its pallet.
      M.input({Space: true}); M.advance(2); M.input({Space: false});
      const S = B.G.ship; return {mode: S.mode, gate: M.hangars.poses()[2 + 11], at: B.me().at, buried: M.view.buried, y: g.frames.city.toLocal(S.pos)[1]};
    });
    check('no taking off from a lift on its way', b.mode === 0 && b.at === 'pallet', b);
    const c = await ev(() => { const B = __bot, t = B.till('the pallet rolls', () => B.me().at === 'roll', 90); B.M.advance(12); return {t, v: B.M.hangars.lines()}; });
    log('rolling', c);
    await shot('rolling');
    const d = await ev(() => { const B = __bot, t = B.till('the room', () => B.me().at === 'box', 120), p = B.g.frames.city.toLocal(B.G.ship.pos); return {t, p: p.map((v) => +v.toFixed(2)), whole: B.whole()}; });
    check('the pallet rolls into the room, which waits for it on top', Math.abs(d.p[1] + 16.5) < 0.05 && Math.abs(d.p[2] - 1) < 0.1 && !d.whole.body && !d.whole.ship, d);
    await shot('in-the-room');
    const w = await ev(() => { const B = __bot, t = B.till('the ring shaft', () => B.room().y > 60, 60); return {t, lines: B.M.hangars.lines(), buried: B.M.view.buried, seated: B.g.seated, y: +B.G.eyeWorld()[1].toFixed(0)}; });
    check('the room goes down the ring shaft with the pilot in the seat', w.seated && /едет вниз/.test(w.lines?.[0] ?? ''), w);
    await shot('in-the-ring-shaft');
    await ev(() => { const B = __bot; B.till('the bridge', () => B.room().z > 14, 60); });
    await shot('on-the-bridge');
    const w2 = await ev(() => { const B = __bot, t = B.till('the deep hangar', () => B.docked() && B.room().back > 0.99, 60), p = B.g.frames.city.toLocal(B.G.ship.pos); return {t, p: p.map((v) => +v.toFixed(2)), whole: B.whole(), refused: (() => { B.M.input({Space: true}); B.M.advance(1.5); B.M.input({Space: false}); return B.G.ship.mode; })()}; });
    check('the ship stands in the deep hangar, nobody jumped, nothing was loaded', Math.abs(w2.p[1] + 156.5) < 0.05 && Math.abs(w2.p[2] + 54.5) < 0.1 && !w2.whole.body && !w2.whole.ship && w2.refused === 0, w2);
    log('from the room to the deep hangar', {t: +(w.t + w2.t).toFixed(1)});
    await shot('in-the-deep-hangar');

    if (part('stairs')) {
      const e = await ev((OUT) => {
        const B = __bot, {M, g} = B; B.key('KeyY'); M.runUntil('!g.seated && !g.anim', 4); M.runUntil('api.view.ship.state.stair > 0.995', 8);
        B.walk([...B.ship(...OUT), ...B.city([33.2, -43.6], [38.4, -46.5], [38.4, -52])], {tol: 0.2, max: 120});
        return {frame: g.frame.id, at: B.at()};
      }, OUT);
      check('out of the ship and out of the room, onto the floor of the deep hangar', e.frame === 'city' && Math.abs(e.at[1] + 160.3) < 0.05, e);
      await ev(() => { const B = __bot; B.look(B.g.frames.city.toSys([25.3, -157, -56])); });
      await shot('beside-the-ship');
      const l = await ev(() => { const B = __bot; B.walk(B.city([41, -44.4], [47.6, -41], [47.6, -31]), {tol: 0.25}); return B.lift(1, 1, [47.6, -26.8], [47.6, -24]); });
      check('the glass lift takes a person from the deep hangar to the hall', l.inside && Math.abs(l.at[1] + 20.3) < 0.05, l);
      await shot('lift-in-the-hall');
      const f = await ev(() => { const B = __bot; B.walk(B.city([47.6, -28], [53, -28], [53, -16], [50, -12.9], [43, -12], [42.4, 8], [41, 15.9], [37.9, 15.7], [37.9, 10]), {tol: 0.25, max: 120}); return {at: B.at()}; });
      await shot('stairs');
      const h = await ev(() => { const B = __bot; B.walk(B.city([37.9, 4.6], [36.1, 4.6], [36.1, 15.6], [37, 18.5], [37, 30]), {tol: 0.2, max: 90}); return {at: B.at(), t: B.g.t}; });
      check('up the stairs to the gallery', Math.abs(h.at[1] + 10.5) < 0.05, {f, h});
      await ev(() => { const B = __bot; B.look(B.g.frames.city.toSys([8, -18, 48])); });
      await shot('gallery');
      const k = await ev(() => { const B = __bot; B.walk(B.city([37, 50]), {tol: 0.2}); return B.lift(0, 1, [37, 55], [37, 58.6]); });
      check('the lift takes a person from the gallery to the passage', k.inside && Math.abs(k.at[1] - 20) < 0.05, k);
      await shot('lift-at-the-passage');
    }
    if (part('up')) {
      const m = await ev(() => {
        const B = __bot, {M, g} = B;
        if (!M.hangars || g.seated) { B.key('KeyY'); M.advance(1.5); }
        if (g.frame.id !== 'city' || g.body.pos[1] < 19) { B.jump('city-storey-lift'); }
        const door = [-14, 59]; B.walk(B.city([37, 54], [door[0], 54], [door[0], 64.5], [-17.3, 64.4]), {tol: 0.2, max: 120});
        B.look(M.region.screens.pointOf('ships_a1', 'go:top')); const said = M.visorLines();
        return {said, at: B.at(), ships: B.own().ships.map((s) => [s.name, s.where])};
      });
      await shot('terminal-a1');
      const n = await ev(() => {
        const B = __bot, {M} = B; B.push('ships_a1', 'go:top'); const me = {wait_s: B.own().order?.wait_s, order: B.own().order}; let low = false;
        const t = B.till('the ship on top', () => B.me().at === 'pallet' && B.me().gate && M.hangars.st.data.gates.some((q) => q.name === B.me().gate && q.stage === 'keep'), 600, () => { low ||= M.hangars.poses()[2] < 0 || M.hangars.poses()[14] < 0; });
        return {me, t, low, gate: B.me().gate, promised: me.wait_s};
      });
      check('ordered at the terminal, the ship comes up on its pallet', n.low && n.t < (n.promised ?? 300) * 1.3, {m, n});
      await ev(() => { const B = __bot; B.look(B.G.ship.pos); });
      await shot('ship-on-top');
      const q = await ev((OUT) => {
        const B = __bot, {M, g} = B, G2 = B.me().gate === 'А2' ? 72 : 2;
        if (G2 === 72) B.walk(B.city([-14, 64.4], [-14, 54], [56, 54], [56, 64.5]), {tol: 0.25, max: 200});
        // The disc has turned it: the ship stands with its nose to the gate, the stair is on that side.
        B.walk(B.city([G2 - 12.4, 65.5], [G2 - 8, 68], [G2 - 8, 92]), {tol: 0.25, max: 60});
        B.walk(B.ship(...OUT.slice().reverse(), [0.68, -4.62]), {tol: 0.18, max: 90});
        M.sit(); M.runUntil('g.seated && !g.anim', 4); M.runUntil('api.view.ship.state.stair < 0.01', 10); M.advance(0.5);
        const said = M.visorLines();
        M.input({Space: true}); M.advance(4); M.input({Space: false}); M.advance(0.5);
        return {gate: B.me().gate, said, mode: B.G.ship.mode, up: +B.g.frames.city.toLocal(B.G.ship.pos)[1].toFixed(1), whole: B.whole()};
      }, OUT);
      check('the pilot climbs in and takes off from the hangar', q.mode === 1 && q.up > 24, q);
      const r = await ev(() => {
        const B = __bot, {M, g} = B, x = B.g.frames.city.toLocal(B.G.ship.pos)[0], f = g.frames.city, up = f.dirToSys([0, 1, 0]);
        for (const p of [[x, 28, 84], [x, 28, 130], [x, 60, 220]]) { M.autopilot.fly(f.toSys(p), {speed: 10, face: f.dirToSys([0, 0, 1]), up, tol: 4}); M.runTask(60); }
        const t = B.till('the gate goes on', () => M.hangars.st.data.gates.every((q) => q.on === null || q.on.name !== 'ваше судно'), 60);
        return {t, at: B.me().at, gates: M.hangars.st.data.gates.map((q) => [q.name, q.stage])};
      });
      check('out of the hangar the ship is gone from the port’s list', r.at === 'away', r);
    }
  }

  if (part('own')) {
    const a = await ev(() => {
      const B = __bot, {M} = B; B.jump('city-own-terminal'); M.advance(0.5);
      B.push('ships_home', 'filter:care'); const care = M.region.screens.buttons('ships_home').filter((s) => /^(Кречет|Сапсан|Беркут)$/.test(s));
      B.push('ships_home', 'filter:all'); const said = B.push('ships_home', 'ship:2');
      return {care, said, before: B.own().ships.map((s) => s.where), fuel: B.own().ships.map((s) => s.fuel_kg)};
    });
    check('the filter leaves the ship that wants care, the cards open a ship', a.care.length === 1 && a.care[0] === 'Беркут', a);
    await shot('own-terminal');
    const b = await ev(() => {
      const B = __bot, {M, g} = B; B.push('ships_home', 'go:stand'); const o = B.own().order, eye = B.at(); let open = 0;
      const t = B.till('the other ship on the stand', () => !B.own().order, 140, () => { open = Math.max(open, B.room().back); });
      const s = B.own().ships;
      return {promised: o?.wait_s, t, open, moved: Math.hypot(...B.at().map((v, i) => v - eye[i])), now: s.map((x) => x.where), fuel: s.map((x) => x.fuel_kg), whole: B.whole(), y: +g.frames.city.toLocal(B.G.ship.pos)[1].toFixed(2)};
    });
    check('the ships change places over the lane of the hall, nobody is moved', b.open > 0.99 && b.now[2] === 'личный ангар' && /^хранилище/.test(b.now[0]) && b.moved < 0.01 && !b.whole.body && !b.whole.ship && b.t < b.promised * 1.3 + 3, b);
    log('the swap', {promised: b.promised, took: b.t});
    check('each ship keeps its own fuel', a.fuel.every((v, i) => Math.abs(v - b.fuel[i]) < 0.2), {before: a.fuel, now: b.fuel});
    await ev(() => { const B = __bot; B.look(B.G.ship.pos); });
    await shot('the-other-ship');
    const c = await ev((OUT) => {
      const B = __bot, {M, g} = B;
      // The ship has let its stair down for the pilot.
      B.walk(B.city([40, -45.6], [38.4, -46.5], [33.2, -43.6], [26, -42.6]), {tol: 0.25, max: 60}); const stair = M.view.ship.state.stair;
      B.walk(B.ship(...OUT.slice().reverse(), [0.68, -4.62]), {tol: 0.18, max: 90});
      M.sit(); M.runUntil('g.seated && !g.anim', 4); M.runUntil('api.view.ship.state.stair < 0.01', 10); M.advance(0.5);
      const said = M.visorLines(), low = g.frames.city.toLocal(B.G.ship.pos)[1]; B.key('KeyT'); M.advance(0.6); const promised = M.hangars.st.data.player.up_s, glass = M.hangars.lines();
      const t = B.till('up with the pilot in it', () => B.me().at === 'pallet' && M.hangars.st.data.gates.some((q) => q.name === B.me().gate && q.stage === 'keep'), 300);
      return {stair, said, promised, glass, low: +low.toFixed(1), t, seated: g.seated, up: +g.frames.city.toLocal(B.G.ship.pos)[1].toFixed(1), active: B.own().active, whole: B.whole()};
    }, OUT);
    check('the pilot goes aboard over the stair and rides up in the other ship', c.stair > 0.99 && c.seated && c.active === 2 && c.up > 20 && !c.whole.body && !c.whole.ship, c);
    log('up from the own hangar', {promised: c.promised, took: c.t, glass: c.glass});
    check('the glass in the seat says when the ship is on top, and it is', Math.abs(c.t - c.promised) < 20 && /наверху через \d:\d\d/.test(c.glass?.[0] ?? ''), {promised: c.promised, t: c.t, glass: c.glass});
    await shot('up-in-the-other');
    const d = await ev(() => {
      const B = __bot, {M} = B; B.key('KeyT'); const t = B.till('home again', () => B.me().at === 'box' && B.docked(), 260); const whole = B.whole();
      B.jump('city-own-terminal'); const k = B.own().active, before = B.own().berths.filter((x) => x === null).length; B.push('ships_home', `ship:${k}`); B.push('ships_home', 'go:store');
      const away = B.till('in the store', () => B.own().ships.every((s) => s.at === 'stow'), 140);
      return {t, whole, away, free: [before, B.own().berths.filter((x) => x === null).length], refused: M.region.screens.buttons('ships_home').filter((s) => /уже/.test(s))};
    });
    log('down home, then away to the store', {down: d.t, away: d.away});
    check('«Убрать» leaves the stand empty, all three ships are in the store', !d.whole.body && !d.whole.ship && d.free[1] === 2, d);
    await ev(() => { const B = __bot; B.look(B.g.frames.city.toSys([25.3, -157, -54.5])); });
    await shot('empty-stand');
  }

  if (part('room')) {
    const a = await ev(() => {
      const B = __bot, {M, g} = B; B.jump('city-own-terminal'); M.advance(0.5); const L = M.hangars;
      B.walk(B.city([40, -45.6], [38.4, -56], [36.8, -58.4], [32.6, -58.4]), {tol: 0.25, max: 60});
      const at = L.deep.at(), press = () => { const q = L.deep.at(), p = L.deep.panel; B.look(g.frames.city.toSys([q[0] + p[0] - 0.1, q[1] + p[1], q[2] + p[2]])); const said = L.gaze()?.text; B.key('KeyE'); return said; };
      const said = press(), own = [g.body.pos[0] - at[0], g.body.pos[2] - at[2]]; let fast = 0, was = B.at();
      const up = B.till('on top', () => B.room().y === 0 && B.room().side > 0.99, 90, () => { const p = B.at(); fast = Math.max(fast, Math.hypot(...p.map((v, i) => v - was[i])) / 0.1); was = p; });
      const q = L.deep.at(), slid = Math.hypot(g.body.pos[0] - q[0] - own[0], g.body.pos[2] - q[2] - own[1]);
      return {said, up, slid: +slid.toFixed(3), fast: +fast.toFixed(1), at: B.at(), whole: B.whole(), ship: +g.frames.city.toLocal(B.G.ship.pos)[1].toFixed(1)};
    });
    check('the panel takes the room up with the ship and a person on its floor, nobody slides', /платформа наверх/.test(a.said ?? '') && a.slid < 0.05 && Math.abs(a.at[1] + 20.3) < 0.05 && a.ship === -16.5 && !a.whole.body, a);
    await shot('room-on-top');
    const b = await ev(() => {
      const B = __bot, {M, g} = B; B.walk(B.city([32.8, -8.9], [38.4, -8.9]), {tol: 0.25, max: 30}); const out = B.at();
      const t = B.till('it goes home by itself', () => B.docked(), 200);
      B.look(g.frames.city.toSys([35.2, -18.8, -8.9])); return {out, t, said: M.hangars.gaze()?.text, at: B.at()};
    });
    check('through the door into the hall of the stairs; the room goes home by itself', b.out[0] > 38 && Math.abs(b.at[1] + 20.3) < 0.05 && /вызвать платформу/.test(b.said ?? ''), b);
    await shot('the-empty-shaft');
  }

  if (part('crane')) {
    const a = await ev(() => {
      const B = __bot, {M, g} = B; B.jump('city-own-field'); M.advance(0.5);
      const f = g.frames.city, C = M.hangars.crane, P_CRANE = {v: 3, a: 1.2}, items = () => M.region.W.st.items.filter((i) => i.loc?.at === 'place' && i.loc.place === 'city');
      // The jump leaves four crates of the pilot on the plate of the freight lift, as an order from the store does.
      M.region.W.refresh(); const before = items().length;
      B.walk(B.city([59, -52.7]), {tol: 0.2, max: 60}); B.look(f.toSys([59, -159.2, -53.9]));
      const said = M.hangars.gaze()?.text; B.key('KeyE');
      const keys = (...k) => { M.input(Object.fromEntries(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyV'].map((c) => [c, k.includes(c)]))); };
      // One axis after the other: the lever over for as long as half the way needs, off, and wait till the crane stands.
      const to = (x, z) => {
        for (let n = 0; n < 24; n++) {
          const [cx, , cz] = C.st.at, dx = x - cx, dz = z - cz;
          if (Math.abs(dx) < 0.12 && Math.abs(dz) < 0.12) break;
          const wide = Math.abs(dx) >= 0.12, d = Math.abs(wide ? dx : dz), stop = P_CRANE.v * P_CRANE.v / P_CRANE.a;
          keys(wide ? dx > 0 ? 'KeyD' : 'KeyA' : dz > 0 ? 'KeyS' : 'KeyW'); M.advance(d > stop ? P_CRANE.v / P_CRANE.a + (d - stop) / P_CRANE.v : Math.sqrt(d / P_CRANE.a));
          keys(); B.till('the crane stands', () => C.st.speed < 0.005, 6);
        }
        M.advance(1);
      };
      const fall = () => { let last = 1e9; for (let i = 0; i < 300; i++) { keys('KeyV'); M.advance(0.1); if (i > 12 && Math.abs(C.st.at[1] - last) < 1e-4) break; last = C.st.at[1]; } keys(); M.advance(1); };
      return Object.assign(window.__crane = {keys, to, fall, items}, {before, said, on: C.on, at: B.at()});
    });
    check('E at the stand takes the levers of the crane, the feet stay', a.on && /взять пульт/.test(a.said ?? ''), {on: a.on, said: a.said, before: a.before});
    const b = await ev(() => {
      const B = __bot, {M, g} = B, X = window.__crane, C = M.hangars.crane, feet = B.at(); X.to(87.5, -67); X.fall();
      B.key('KeyE'); const lifted = C.st.data.load.length, t0 = g.t; X.keys('Space'); M.advance(3); X.keys(); M.advance(1); const up = C.st.data.up;
      return {lifted, up, t0, slid: Math.hypot(...B.at().map((v, i) => v - feet[i])), why: C.st.data.why, at: C.st.at};
    });
    check('the gripper takes the four crates at once', b.lifted === 4 && b.up > 2 && b.slid < 0.01, b);
    await ev(() => { const B = __bot, c = B.M.hangars.crane.st.at; B.look(B.g.frames.city.toSys(c)); });
    await shot('crane-with-a-load');
    const c = await ev(() => {
      const B = __bot, {M, g} = B, X = window.__crane, C = M.hangars.crane, f = g.frames.city; X.to(56, -66); X.fall(); B.key('KeyE'); const left = C.st.data.load.length; M.region.W.refresh();
      const down = (window.__p = X.items().map((i) => f.toLocal(i.loc.pos))).filter((p) => Math.abs(p[0] - 56) < 1.6 && Math.abs(p[2] + 66) < 1.6 && Math.abs(p[1] + 160.3 - 0.625) < 0.02).length;
      B.key('KeyY'); B.walk(B.city([57, -51.6]), {tol: 0.3}); return {left, down, on: C.on, at: B.at(), crates: window.__p, hook: C.st.at, why: C.st.data.why};
    });
    check('it sets them down on the field, Y lets go of the levers', c.left === 0 && c.down === 4 && !c.on, c);
    await ev(() => { const B = __bot; B.look(B.g.frames.city.toSys([56, -159, -66])); });
    await shot('crane-has-set-down');
  }

  if (part('car')) {
    const a = await ev(() => {
      const B = __bot, {M, g} = B; B.jump('city-own-lift'); M.advance(0.5);
      const T = M.work.terminals, f = g.frames.city, V = M.region.vehicles, car = () => V.byId('own_rover'), F = () => M.hangars.deep.freight.st;
      const press = () => { B.look(T.rowPoint('city_cargo_b1', 0)); const said = M.visorLines(); B.key('KeyE'); return said; };
      /** Drive with the keys to a point of the place, or of the ship (`ship`), at most `v` m/s. */
      const keys = (...k) => M.input(Object.fromEntries(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].map((c) => [c, k.includes(c)])));
      const drive = (to, v, {ship = false, max = 60, slow = 0.7} = {}) => {
        for (let i = 0; i < max * 20; i++) {
          const c = car(), p = ship ? g.shipFrame.toSys(to) : f.toSys(to), d = p.map((x, k) => x - c.pos[k]), q = c.q, r = B.unrot(q, d);
          if (r[2] > -slow && Math.abs(r[0]) < 2) { keys('Space'); M.advance(0.6); keys(); return true; }
          const a = Math.atan2(r[0], -r[2]), k = [];
          if (a > 0.035) k.push('KeyD'); else if (a < -0.035) k.push('KeyA');
          const near = Math.min(v, 0.8 + Math.max(0, -r[2] - slow) * 0.8);
          if (c.v < near) k.push('KeyW'); else if (c.v > near + 0.8) k.push('KeyS');
          keys(...k); M.advance(0.05);
        }
        keys(); throw new Error(`the rover does not reach ${to}: ${f.toLocal(car().pos).map((x) => x.toFixed(1))}, in the ship ${g.shipFrame.toLocal(car().pos).map((x) => x.toFixed(1))}`);
      };
      Object.assign(window.__car = {}, {press, drive, car, F, V, f, inShip: () => g.shipFrame.toLocal(car().pos)});
      const said = press(); M.advance(0.3); return {said, on: F().on || F().rail > 0, hidden: !!(car().flags & 512)};
    });
    check('E at the kiosk of the freight lift calls the rover', a.on && a.hidden, a);
    await ev(() => { const B = __bot; B.M.advance(4); B.look(__car.f.toSys([86, -162, -67])); });
    await shot('car-the-plate-sinks');
    const b = await ev(() => {
      const B = __bot, {M, g} = B, X = __car; const t = B.till('the plate is up', () => !X.F().on, 40), p = X.f.toLocal(X.car().pos);
      B.walk(B.city([80, -62.6], [86, -62.6], [87.4, -65.0]), {tol: 0.25, max: 40}); B.look(X.V.toSys('own_rover', X.V.handle(X.car(), 0)));
      const said = M.visorLines(); return {t, p: p.map((v) => +v.toFixed(2)), said, at: B.at()};
    });
    check('it brings it up to the floor of the hall', b.t < 20 && Math.abs(b.p[1] + 160.3) < 0.05 && /за руль/.test(String(b.said)), b);
    await shot('car-on-the-plate');
    const c = await ev(() => {
      const B = __bot, {M, g} = B, X = __car; B.key('KeyE'); M.advance(2); const sat = X.V.riding?.seat, t0 = g.t;
      for (const p of [[70, -160.3, -67], [50, -160.3, -78], [34, -160.3, -87], [26.2, -160.3, -85]]) X.drive(p, 5);
      const t = +(g.t - t0).toFixed(1), y = X.f.toLocal(X.car().pos)[1]; return {sat, t, y, hull: X.car().hull, at: X.f.toLocal(X.car().pos).map((v) => +v.toFixed(1))};
    });
    check('at the wheel, over the whole hall to the ship’s stern', c.sat === 0 && Math.abs(c.y + 160.3) < 0.05 && c.hull === 1, c);
    await shot('car-in-the-hall');
    const d = await ev(() => {
      const B = __bot, {M, g} = B, X = __car; B.key('KeyY'); M.advance(2); const out = g.frame.id;
      B.walk(B.city([23.2, -79], [23.2, -65.2]), {tol: 0.25, max: 40}); B.look(g.shipFrame.toSys([1.92, -1.95, 8.88])); const said = M.visorLines(); B.key('KeyE');
      const t = B.till('the ramp', () => g.stern.x === 1, 8); return {out, said, t, drop: g.stern.drop};
    });
    check('out of it; the button in the stern lowers the ramp to the floor of the platform', d.out === 'city' && d.t <= 4.5 && Math.abs(d.drop - 1.3) < 0.02, d);
    await ev(() => { const B = __bot; B.walk(B.city([20.5, -68]), {tol: 0.3, max: 20}); B.look(B.g.shipFrame.toSys([0, -2.4, 9])); });
    await shot('car-the-ramp');
    const e = await ev(() => {
      const B = __bot, {M, g} = B, X = __car, c = X.car(), door = X.f.toLocal(X.V.toSys(c, [-1.6, 0, -0.1]));
      B.walk(B.city([20.5, -76], [door[0], door[2]]), {tol: 0.25, max: 40}); B.look(X.V.toSys(c, X.V.handle(c, 0))); B.key('KeyE'); M.advance(2);
      if (!X.V.riding) throw new Error(`not in the seat: ${M.visorLines()}, at ${B.at()}, the door ${door}`);
      // Back a little, onto the line of the ship, up the ramp.
      const steps = [[25.33, -160.3, -80], [25.33, -160.3, -72]]; const near = X.f.toLocal(X.car().pos);
      if (Math.abs(near[0] - 25.33) > 0.6 || near[2] > -84) steps.shift();
      for (const p of steps) X.drive(p, 2.5);
      for (const z of [11, 8.5, 7.2]) X.drive([0, -2.5, z], 1.6, {ship: true, slow: 0.4});
      X.drive([0, -2.5, 5.2], 1.2, {ship: true, slow: 0.4});
      const p = X.inShip(); M.advance(1.6); return {p: p.map((v) => +v.toFixed(2)), held: X.V.st('own_rover').held, hull: X.car().hull, said: M.visorLines(), whole: B.whole()};
    });
    check('up the ramp into the bay, the locks of the deck take it', e.held === 'ship' && Math.abs(e.p[1] + 2.5) < 0.05 && e.hull === 1, e);
    await shot('car-in-the-bay-seat');
    const f = await ev(() => {
      const B = __bot, {M, g} = B, X = __car; B.key('KeyY'); M.advance(2.2); const at = [g.frame.id, ...B.at()];
      B.walk(B.ship([-1.75, 7.7]), {tol: 0.25, max: 20}); B.look(g.shipFrame.toSys([-2.0, -1.25, 8.67])); const said = M.visorLines(); B.key('KeyE');
      const t = B.till('the door', () => g.stern.x === 0, 8); return {at, said, t, p: X.inShip().map((v) => +v.toFixed(3))};
    });
    check('out of it onto the deck of the bay, the button inside shuts the door', f.at[0] === 'ship' && f.t <= 4.5 && /закрыть/.test(String(f.said)), f);
    await ev(() => { const B = __bot; B.look(B.g.shipFrame.toSys([0, -1.6, 4])); });
    await shot('car-in-the-shut-bay');
    const h = await ev(() => {
      const B = __bot, {M, g} = B, X = __car, was = X.inShip();
      B.walk(B.ship([-1.75, 6.5], [-1.75, 2.1], [0, 1.95], [0, 0.6], [0.45, -3.6], [-0.95, -3.45], [-0.95, -0.45], [0.4, -0.45], [0.68, -4.3], [0.68, -4.62]), {tol: 0.18, max: 60});
      M.sit(); M.runUntil('g.seated && !g.anim', 4); B.key('KeyT');
      const t = B.till('the ship on top', () => B.me().at === 'pallet' && B.me().gate && M.hangars.st.data.gates.some((q) => q.name === B.me().gate && q.stage === 'keep'), 600);
      const y0 = g.frames.city.toLocal(B.G.ship.pos)[1]; g.stairTarget = 0; M.advance(3); M.input({Space: true}); M.advance(5); M.input({Space: false}); M.advance(0.5);
      return {t, mode: B.G.ship.mode, up: +(g.frames.city.toLocal(B.G.ship.pos)[1] - y0).toFixed(1), slid: Math.hypot(...X.inShip().map((v, i) => v - was[i])), held: g.stern.held, whole: B.whole()};
    });
    check('the ship goes up to the deck and flies, the rover with it', h.mode === 1 && h.up > 3 && h.slid < 0.01 && h.held === 1 && h.whole.body === 0, h);
    await shot('car-under-way');
  }

  if (part('sky')) {
    const a = await ev(() => { const B = __bot; B.jump('city-port-approach'); B.M.advance(1); const said = B.M.visorLines(); B.key('KeyT'); return {said, me: B.me(), toast: B.M.visorLines()}; });
    check('T in the sky by the port: a hangar is promised or given', a.me.asked, a);
    await ev(() => { const B = __bot; B.g.toast = null; B.M.advance(0.5); });
    await shot('asked');
    const b = await ev(() => {
      const B = __bot, {M, g} = B, f = g.frames.city, up = f.dirToSys([0, 1, 0]);
      const w = B.me().wait_at; M.autopilot.fly(f.toSys([w[0], w[1], w[2] + 25]), {speed: 60, up, tol: 6, timeout: 600});
      const promised = B.me().wait_s, t = B.till('a gate', () => B.me().granted, 600);
      return {promised, t, gate: B.me().granted, sky: M.hangars.st.data.sky, near: +B.M.hangars.poses()[2].toFixed(1)};
    });
    check('the port gives a gate, about when it said', b.gate && b.t < (b.promised ?? 60) * 1.3 + 20, b);
    const c = await ev((gate) => {
      const B = __bot, {M, g} = B, f = g.frames.city, x = gate === 'А2' ? 72 : 2, up = f.dirToSys([0, 1, 0]), fwd = f.dirToSys([0, 0, -1]);
      M.autopilot.fly(f.toSys([x, 60, 235]), {speed: 45, up, face: fwd, tol: 4}); M.runTask(120);
      M.autopilot.fly(f.toSys([x, 28, 160]), {speed: 15, up, face: fwd, tol: 1.5}); M.runTask(120);
      return {me: B.me(), at: f.toLocal(B.G.ship.pos).map((v) => +v.toFixed(1)), said: M.visorLines()};
    }, b.gate);
    await shot('before-the-gate');
    const d = await ev((gate) => {
      const B = __bot, {M, g} = B, f = g.frames.city, x = gate === 'А2' ? 72 : 2, up = f.dirToSys([0, 1, 0]), fwd = f.dirToSys([0, 0, -1]);
      M.autopilot.fly(f.toSys([x, 27, 83]), {speed: 6, up, face: fwd, tol: 1}); M.runTask(90);
      M.autopilot.land('city', gate === 'А2' ? 'city_hangar_2_pad' : 'city_hangar_1_pad', {hover: 3, speed: 5}); M.runTask(60);
      const t0 = g.t; M.advance(1); const said = M.visorLines(), mode = B.G.ship.mode;
      const t = B.till('the box', () => B.me().at === 'box', 200);
      return {mode, said, box: B.me().box, touch_to_box: +(g.t - t0).toFixed(1), t, whole: B.whole()};
    }, b.gate);
    check('landed on the pallet, clamped, taken down to the own hangar by itself', d.mode === 0 && !!d.box && !d.whole.body && !d.whole.ship, {c, d});
  }

  if (part('port')) {
    const p = await ev(() => {
      const B = __bot, {M, g} = B; B.jump('city-storey'); let most = 0, near = 1e9;
      const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      for (let t = 0; t < 1200; t += 0.5) {
        M.advance(0.5, {dt: 1 / 30}); const q = M.hangars.poses(), up = [];
        for (let i = 1; i < q[1]; i++) { const o = 2 + q[0] * 12 + i * 14; if (q[o] === 1 || q[o] === 6) up.push([q[o + 1], q[o + 2], q[o + 3]]); }
        most = Math.max(most, up.length); for (let i = 0; i < up.length; i++) for (let j = 0; j < i; j++) near = Math.min(near, far(up[i], up[j]));
      }
      const d = M.hangars.st.data; return {most, near: +near.toFixed(1), sky: d.sky, watch: d.watch, pallets: d.pallets, whole: B.whole(), at: B.at(), t: +g.t.toFixed(0)};
    });
    log('the port for twenty minutes', p);
    check('never more than five ships in the sky, none near another', p.most <= 5 && p.most >= 1 && p.near > 25, p);
    check('the stopwatch has the round of the gates', p.watch.cycle?.n >= 3 && p.watch.cycle.mean < 260, p.watch.cycle);
    check('no pallet is lost', p.pallets.now === p.pallets.all, p.pallets);
  }
});
