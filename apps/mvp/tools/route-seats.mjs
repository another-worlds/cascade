// The bot of the everyday outside the district. It sits down everywhere (src/region/seats.mjs): in the port and its
// flat, in both stations, in the night city of the ring, in the moon town and
// at the outpost. For every seat and every free capsule of seats.json: it comes
// to it on free floor, looks at it, reads the word, presses E, is on it, sees
// something but the inside of a wall, gets up and stands on free floor again.
// Then the train: it gets into a wagon with the keys, sits down by the window
// while the train stands, rides into the ring on the seat, gets up at the stop
// and walks out onto the platform.
// And it buys a can at every vending machine (src/region/vending.mjs): the dot on a
// shelf, E, the can falls into the tray, the dot on it, E, it is in the hand; the
// price is paid. One hot one it drinks to the bottom.
//
// Usage: node tools/route-seats.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=places,train,machines]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installSeats() {
  const B = window.__bot, {M, G, g, R} = B, start = R.daily.jumps.find((j) => j.id === 'touch_note');
  Object.assign(B, {
    stand: (place, feet, look) => { start.at = () => ({place, x: feet[0], z: feet[2], look, hint: feet[1]}); B.jump('touch_note'); B.wait(0.2); g.toast = null; },
    full: (f, p, r, y0, y1) => (f.colliders(p[0] - 1, p[2] - 1, p[0] + 1, p[2] + 1) ?? []).find((c) => {
      const a = c.type === 'box' ? c.min[1] : c.y0, b = c.type === 'box' ? c.max[1] : c.y1;
      if (c.type === 'floor' || b < p[1] + y0 || a > p[1] + y1) return false;
      if (c.type === 'obb') { const dx = p[0] - c.x, dz = p[2] - c.z; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r; }
      return p[0] + r > c.min[0] && p[0] - r < c.max[0] && p[2] + r > c.min[2] && p[2] - r < c.max[2];
    }),
    /** Down onto a spot by the dot and E, a look round, up again. Returns what was wrong, or null. */
    try: (q, f, stay = 0.4) => {
      const up = G.frameUp(f), y = q.spot.yaw / 57.29578, ax = q.kind === 'lie' ? f.dirToSys([-Math.sin(y), 0, -Math.cos(y)]) : [0, 0, 0], sys = f.toSys(q.spot.pos), H = R.hands;
      if (B.full(g.frame, g.body.pos, 0.285, 0.38, 1.7)) return ['comes to it in a solid', B.full(g.frame, g.body.pos, 0.285, 0.38, 1.7).id];
      for (let i = 0; i < 6 && H.focus?.id !== q.spot.id; i++) B.look(sys.map((v, k) => v + up[k] * ((i % 3) * 0.05) + ax[k] * [0, -0.5, 0.5, -0.65, 0, 0][i]));
      if (H.focus?.id !== q.spot.id) return ['the dot does not find it', H.focus?.id ?? null];
      let said = M.visorLines().join(' | ');
      // Other words may stand on these two lines first, five seconds at most: the law's of a weapon in the open, one's own cargo that gets warm.
      if (!/E — (сесть|лечь)/.test(said)) { B.wait(5.2); said = M.visorLines().join(' | '); }
      if (!/E — (сесть|лечь)/.test(said)) return ['the visor does not say it', said];
      const want = q.kind;
      B.key('KeyE');
      for (let t = 0; t < 3.4 && R.rest.state !== want; t += 0.1) B.wait(0.1);
      if (R.rest.state !== want) return [`does not ${want}`, R.rest.state];
      B.wait(stay);
      // The eyes are in no solid: over a seat; in a capsule its own box is round the head.
      const e = g.pose.eye, box = want === 'sit' ? B.full(g.frame, [e[0], e[1], e[2]], 0.05, -0.05, 0.05) : null;
      B.key('KeyW');
      for (let t = 0; t < 3 && g.pose; t += 0.1) B.wait(0.1);
      if (g.pose) return ['does not stand up'];
      if (box) return ['the eyes are in a solid', box.id];
      const c = B.full(g.frame, g.body.pos, 0.285, 0.38, 1.7);
      if (c) return ['the feet are in a solid', c.id];
      if (Math.hypot(g.body.pos[0] - q.spot.pos[0], g.body.pos[2] - q.spot.pos[2]) > 1.75) return ['thrown away from it', g.body.pos.map((v) => +v.toFixed(2))];
      B.wait(0.5);
      return g.body.grounded && Math.abs(g.body.pos[1] - q.spot.exit[1]) < 0.3 ? null : ['fell from it', g.body.pos.map((v) => +v.toFixed(2)), q.spot.exit];
    },
  });
}

await runBot('route-seats', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installSeats);

  if (part('places')) for (const place of await ev(() => Object.keys(__bot.R.seats.places))) {
    const r = await ev((place) => {
      const B = __bot, {R, g} = B, bad = [], n = {sit: 0, lie: 0};
      for (const q of R.seats.places[place]) {
        B.stand(place, q.spot.exit, q.spot.pos); R.hands.empty();
        if (g.frame.id !== place) { bad.push([q.spot.id, 'another place', g.frame.id]); continue; }
        const why = B.try(q, g.frame, 0.2);
        if (why) bad.push([q.spot.id, q.spot.pos, ...why]); else n[q.kind]++;
      }
      return {n, bad: bad.length, first: bad.slice(0, 12)};
    }, place);
    check(`${place}: every seat and every free capsule`, !r.bad && r.n.sit > 2, r);
  }

  if (part('machines')) {
    const all = await ev(() => {
      const B = __bot, {R, g, M} = B, out = {};
      R.vending.list.forEach((m, i) => {
        const q = out[m.place] ??= {ok: 0, bad: []}, row = i % R.vending.goods.length, want = R.vending.goods[row], no = (...why) => q.bad.push([m.id, ...why]);
        B.stand(m.place, m.feet, [0, 1, 2].map((k) => m.pos[k] + (k === 1 ? 1.2 : 0))); R.hands.empty();
        if (g.frame.id !== m.place) return no('another place', g.frame.id);
        const p = B.full(g.frame, g.body.pos, 0.285, 0.38, 1.7); if (p) return no('stands in a solid', p.id);
        for (let k = 0; k < 3 && R.hands.focus?.id !== `${m.id}/${row}`; k++) B.look(R.vending.pointOf(m, row));
        if (R.hands.focus?.id !== `${m.id}/${row}`) return no('the dot does not find the shelf', R.hands.focus?.id ?? null);
        const said = M.visorLines().join(' | '), w = R.wallet();
        if (!said.includes(want.name) || !said.includes(`${want.price} кр`) || !/E — купить/.test(said)) return no('the visor does not say it', said);
        B.key('KeyE'); B.wait(1.6);
        if (w - R.wallet() !== want.price) return no('the price', w - R.wallet());
        const cans = R.hands.store.list.filter((e) => e.kind === 'can' && Math.hypot(...e.sys.map((v, k) => v - m.sys[k])) < 1.5);
        if (cans.length !== 1 || cans[0].fly) return no('no can in the tray', cans.length);
        const e = cans[0], up = g.frame.dirToSys([0, 1, 0]);
        for (let k = 0; k < 3 && R.hands.focus?.e?.id !== e.id; k++) B.look(e.sys.map((v, a) => v + up[a] * (0.07 + 0.03 * k)));
        if (R.hands.focus?.e?.id !== e.id) return no('the dot does not find the can', R.hands.focus?.id ?? null);
        B.key('KeyE'); for (let t = 0; t < 3 && R.hands.held()?.id !== e.id; t += 0.1) B.wait(0.1);
        if (R.hands.held()?.id !== e.id) return no('it is not in the hand', M.visorLines());
        if (R.hands.held().data.name !== want.name) return no('another drink', R.hands.held().data.name);
        q.ok++;
      });
      R.hands.empty();
      return {out, far: B.reach?.().far ?? null};
    });
    for (const [place, q] of Object.entries(all.out)) check(`${place}: a can from every machine, by the body`, !q.bad.length && q.ok > 0, q);
    check('nothing was bought from out of reach', !all.far?.length, all.far);
    // The one in the ring: coffee, to the bottom.
    const cup = await ev(() => {
      const B = __bot, {R, g, M} = B, m = R.vending.list.find((q) => q.place === 'station' && q.pos[1] < -300), row = R.vending.goods.findIndex((q) => q.hot), out = {row};
      const thirst = () => R.st.person.water;
      B.stand(m.place, m.feet, [0, 1, 2].map((k) => m.pos[k] + (k === 1 ? 1.2 : 0))); R.hands.empty();
      for (let t = 0; t < 4000 && thirst() > 60; t += 10) M.advance(10, {dt: 0.1});
      out.water0 = thirst(); out.warm0 = R.st.daily?.warm_s ?? 0;
      for (let k = 0; k < 3; k++) B.look(R.vending.pointOf(m, row));
      B.key('KeyE'); B.wait(1.6);
      const e = R.hands.store.list.find((q) => q.kind === 'can'), up = g.frame.dirToSys([0, 1, 0]);
      for (let k = 0; k < 3; k++) B.look(e.sys.map((v, a) => v + up[a] * 0.08));
      B.key('KeyE'); B.wait(1.6); out.held = R.hands.held()?.data.name; out.shut = R.hands.held()?.group.userData.thing.key;
      for (let k = 0; k < 6 && (R.hands.held()?.data.ml ?? 0) > 0; k++) { B.key('KeyF', 3); B.wait(1.2); }
      out.name = R.hands.held()?.data.name; out.ml = R.hands.held()?.data.ml; out.open = R.hands.held()?.group.userData.thing.key; out.water = thirst(); out.warm = R.st.daily?.warm_s ?? 0; out.toast = g.toast?.a ?? null;
      return out;
    });
    log('a hot one', cup);
    check('hot coffee is drunk to the bottom: thirst goes, it warms, the empty can stays in the hand', cup.held === 'Кофе' && cup.ml === 0 && cup.name === 'Банка' && cup.water > cup.water0 + 5 && cup.warm > cup.warm0 && /shut$/.test(cup.shut) && /open$/.test(cup.open), cup);
  }

  if (part('train')) {
    const S = 'station';
    // The platform of the cargo district; the train's own robot (train-ride.mjs) walks there, this one starts there.
    const r = await ev((S) => {
      const B = __bot, {R, g, G, M} = B, L = M.tram.of(S), st = L.line.stops, d = 1 / 30;
      const at = (i) => { const q = st[i], c = Math.round(Math.cos(q.yaw ?? 0)), s = Math.round(Math.sin(q.yaw ?? 0)); return (x, z) => [q.origin[0] + x * c + z * s, q.origin[1], q.origin[2] - x * s + z * c]; };
      const walk = (x, z, max) => { M.input({KeyW: true}); let t = 0; const f0 = g.frame.id; while (t < max && g.frame.id === f0 && Math.hypot(x - g.body.pos[0], z - g.body.pos[2]) > 0.25) { g.body.yaw = Math.atan2(-(x - g.body.pos[0]), -(z - g.body.pos[2])); M.advance(d, {dt: d}); t += d; } M.input({KeyW: false}); M.advance(0.2, {dt: d}); return g.frame.id; };
      const until = (f, max) => { let t = 0; while (t < max && !f()) { M.advance(d, {dt: d}); t += d; } return f() ? +t.toFixed(1) : null; };
      const out = {}, p = at(0)(4.3, 1.6), look = at(0)(4.3, -2);
      B.stand(S, p, [look[0], look[1] + 1.4, look[2]]); R.hands.empty();
      out.waited = until(() => { const k = L.st.trains.findIndex((q) => q.stop === 0); return k >= 0 && L.st.trains[k].doors > 0.95 && L.st.trains[k].left > 6; }, 120);
      const door = at(0)(4.3, -1.9); out.in = walk(door[0], door[2], 6);
      if (out.in !== 'tram') return {...out, where: g.body.pos};
      const seat = R.seats.inWagon().filter((q) => Math.abs(q.z) < 2).sort((a, b) => Math.hypot(a.x - g.body.pos[0], a.z - g.body.pos[2]) - Math.hypot(b.x - g.body.pos[0], b.z - g.body.pos[2]))[0];
      out.seat = seat.spot.id;
      walk(seat.s * 0.45, seat.z, 5);
      const sys = () => g.frame.toSys(seat.spot.pos);
      for (let i = 0; i < 5 && R.hands.focus?.id !== seat.spot.id; i++) B.look(sys());
      out.said = M.visorLines();
      B.key('KeyE'); until(() => R.rest.state === 'sit', 4); out.sat = R.rest.state;
      const eye = g.pose?.eye.slice(), taken = R.seats.ride.filter((q) => !q.free[L.st.no]).length;
      out.taken = taken;
      // The whole way on the seat: past the station, through the gate, into the ring.
      let top = 0, off = 0;
      out.way = until(() => { const k = L.st.trains[L.st.train]; top = Math.max(top, k.v); if (R.rest.state !== 'sit' || g.frame.id !== 'tram') off++; else if (Math.hypot(...g.pose.eye.map((v, i) => v - eye[i])) > 0.1) off++; return k.stop === 1 && k.doors > 0.95; }, 240);
      out.top = +(top * 3.6).toFixed(0); out.off = off;
      B.key('KeyE'); until(() => !g.pose, 3); out.up = !g.pose && g.body.grounded;
      const side = st[1].side, z = g.body.pos[2] < 0 ? -4 : 4;
      walk(side * 0.6, z, 6); out.outside = walk(side * 3.4, z, 6);
      out.at = g.body.pos.map((v) => +v.toFixed(2)); out.ring = Math.abs(g.body.pos[1] - st[1].origin[1]) < 0.3;
      return out;
    }, S);
    log('train', r);
    check('into the wagon by the keys, a seat by the window, E', r.in === 'tram' && r.sat === 'sit' && /сесть/.test((r.said ?? []).join(' ')), r);
    check('on the seat all the way into the ring', r.way > 20 && r.top > 100 && r.off === 0, r);
    check('up at the stop and out onto the platform', r.up && r.outside === S && r.ring, r);
    await shot?.('01-platform');
  }
});
