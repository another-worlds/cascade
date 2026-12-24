// The bot of the rotating hangars (hangars.mjs, ADR 0098) and of the pilot's own
// hangar (ADR 0099): the pilot's way down and up, with the player's keys, body and eyes.
//
//   down:   in the seat on А1, T → the floor goes down with the ship, the pallet
//           takes it to the pilot's own hangar, all of it from the cockpit, no loading, no jump
//   stairs: out of the ship, up the stairs, along the gallery, the people's lift
//           to the technical passage, into А1
//   up:     «Наверх» on the ship terminal by the door → the ship comes up on its
//           pallet, the pilot climbs in and takes off
//   own:    at the terminal of the own hangar: a filter, another ship, «В ангар» →
//           the one on the stand goes to the store, the other one comes; the pilot
//           goes aboard and rides up in it; back down, «Убрать» → the stand is empty
//   sky:    from 900 m, T → the port gives a gate → in through it, down on the
//           pallet, the clamps, down to the box
//   port:   twenty minutes of the port alone: ships land and leave, never more
//           than five in the sky, the stopwatch of the gates
//
// Usage: node tools/route-hangars.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=down,stairs,up,own,sky,port]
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
    /** A press on a ship terminal: the gaze on the button, E. */
    push: (id, button) => { const p = M.region.screens.pointOf(id, button); if (!p) throw new Error(`no button ${button} on ${id}: ${M.region.screens.buttons(id)}`); B.look(p); const said = M.visorLines(); B.key('KeyE'); return said; },
    own: () => M.hangars.terminals.fresh(0),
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
    const d = await ev(() => { const B = __bot, t = B.till('the box', () => B.me().at === 'box', 120), S = B.G.ship, p = B.g.frames.city.toLocal(S.pos); return {t, p: p.map((v) => +v.toFixed(2)), whole: B.whole(), lines: B.M.hangars.lines(), refused: (() => { B.M.input({Space: true}); B.M.advance(1.5); B.M.input({Space: false}); return B.G.ship.mode; })()}; });
    check('the ship stands in the own hangar, nobody jumped, nothing was loaded', Math.abs(d.p[1] + 16.5) < 0.05 && Math.abs(d.p[2] - 1) < 0.1 && !d.whole.body && !d.whole.ship && d.refused === 0, d);
    await shot('in-the-own-hangar');

    if (part('stairs')) {
      const e = await ev((OUT) => {
        const B = __bot, {M, g} = B; B.key('KeyY'); M.runUntil('!g.seated && !g.anim', 4); M.runUntil('api.view.ship.state.stair > 0.995', 8);
        B.walk([...B.ship(...OUT), ...B.city([32.6, -8.8], [33.4, 6], [33.6, 15.9])], {tol: 0.2, max: 120});
        return {frame: g.frame.id, at: B.at()};
      }, OUT);
      check('out of the ship on the floor of the own hangar', e.frame === 'city' && Math.abs(e.at[1] + 20.3) < 0.05, e);
      await ev(() => { const B = __bot; B.look(B.g.frames.city.toSys([25.3, -17, 2])); });
      await shot('beside-the-ship');
      const f = await ev(() => { const B = __bot; B.walk(B.city([36, 15.9], [37.9, 15.7], [37.9, 10]), {tol: 0.2}); return {at: B.at()}; });
      await shot('stairs');
      const h = await ev(() => { const B = __bot; B.walk(B.city([37.9, 4.6], [36.1, 4.6], [36.1, 15.6], [37, 18.5], [37, 30]), {tol: 0.2, max: 90}); return {at: B.at(), t: B.g.t}; });
      check('up the stairs to the gallery', Math.abs(h.at[1] + 10.5) < 0.05, {f, h});
      await ev(() => { const B = __bot; B.look(B.g.frames.city.toSys([8, -18, 48])); });
      await shot('gallery');
      const k = await ev(() => {
        const B = __bot, {M} = B, L = M.hangars; B.walk(B.city([37, 55]), {tol: 0.2});
        B.look(B.g.frames.city.toSys([37, -9.2, 57])); const said = M.visorLines(); B.key('KeyE');
        const wait = B.till('the car', () => L.car.at === 1 && L.car.phase === 'idle' && L.car.doors > 0.95, 40);
        B.walk(B.city([37, 58.6]), {tol: 0.2}); const inside = L.inCar(), word = M.visorLines(); B.key('KeyE');
        const ride = B.till('up', () => L.car.at === 0 && L.car.phase === 'idle' && L.car.doors > 0.95, 40);
        return {said, wait, inside, word, ride, at: B.at()};
      });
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
      const t = B.till('the other ship on the stand', () => !B.own().order, 90, () => { const P = M.hangars.poses(), n = 2 + P[0] * 12 + P[1] * 14; open = Math.max(open, P[n + 1]); });
      const s = B.own().ships;
      return {promised: o?.wait_s, t, open, moved: Math.hypot(...B.at().map((v, i) => v - eye[i])), now: s.map((x) => x.where), fuel: s.map((x) => x.fuel_kg), whole: B.whole(), y: +g.frames.city.toLocal(B.G.ship.pos)[1].toFixed(2)};
    });
    check('the ships change places through the gate of the store, nobody is moved', b.open > 0.99 && b.now[2] === 'личный ангар' && /^хранилище/.test(b.now[0]) && b.moved < 0.01 && !b.whole.body && !b.whole.ship && b.t < b.promised * 1.3 + 3, b);
    log('the swap', {promised: b.promised, took: b.t});
    check('each ship keeps its own fuel', a.fuel.every((v, i) => Math.abs(v - b.fuel[i]) < 0.2), {before: a.fuel, now: b.fuel});
    await ev(() => { const B = __bot; B.look(B.G.ship.pos); });
    await shot('the-other-ship');
    const c = await ev((OUT) => {
      const B = __bot, {M, g} = B;
      // The ship has let its stair down for the pilot.
      B.walk(B.city([32.9, -13]), {tol: 0.2, max: 40}); const stair = M.view.ship.state.stair;
      B.walk(B.ship(...OUT.slice().reverse(), [0.68, -4.62]), {tol: 0.18, max: 90});
      M.sit(); M.runUntil('g.seated && !g.anim', 4); M.runUntil('api.view.ship.state.stair < 0.01', 10); M.advance(0.5);
      const said = M.visorLines(), low = g.frames.city.toLocal(B.G.ship.pos)[1]; B.key('KeyT'); M.advance(0.6); const promised = M.hangars.st.data.player.up_s, glass = M.hangars.lines();
      const t = B.till('up with the pilot in it', () => B.me().at === 'pallet' && M.hangars.st.data.gates.some((q) => q.name === B.me().gate && q.stage === 'keep'), 300);
      return {stair, said, promised, glass, low: +low.toFixed(1), t, seated: g.seated, up: +g.frames.city.toLocal(B.G.ship.pos)[1].toFixed(1), active: B.own().active, whole: B.whole()};
    }, OUT);
    check('the pilot goes aboard over the stair and rides up in the other ship', c.stair > 0.99 && c.seated && c.active === 2 && c.up > 20 && !c.whole.body && !c.whole.ship, c);
    log('up from the own hangar', {promised: c.promised, took: c.t, glass: c.glass});
    check('the glass in the seat says when the ship is on top, and it is', Math.abs(c.t - c.promised) < 25 && /наверху через \d:\d\d/.test(c.glass?.[0] ?? ''), {promised: c.promised, t: c.t, glass: c.glass});
    await shot('up-in-the-other');
    const d = await ev(() => {
      const B = __bot, {M} = B; B.key('KeyT'); const t = B.till('home again', () => B.me().at === 'box', 200); const whole = B.whole();
      B.jump('city-own-terminal'); const k = B.own().active, before = B.own().berths.filter((x) => x === null).length; B.push('ships_home', `ship:${k}`); B.push('ships_home', 'go:store');
      const away = B.till('in the store', () => B.own().ships.every((s) => s.at === 'stow'), 90);
      return {t, whole, away, free: [before, B.own().berths.filter((x) => x === null).length], refused: M.region.screens.buttons('ships_home').filter((s) => /уже/.test(s))};
    });
    log('down home, then away to the store', {down: d.t, away: d.away});
    check('«Убрать» leaves the stand empty, all three ships are in the store', !d.whole.body && !d.whole.ship && d.free[1] === 2, d);
    await ev(() => { const B = __bot; B.look(B.g.frames.city.toSys([25.3, -17, 1])); });
    await shot('empty-stand');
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
