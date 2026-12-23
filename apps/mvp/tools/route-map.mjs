// The bot of the map where there are no roads (src/wrist/map/town.mjs, walk.mjs;
// ADR 0087). It wakes in the flat over the port and opens the band by M: the
// model of the city, its parts, «вы здесь» at the right one. The keys go down
// the list to the terminal with the contracts, E leads there, and the bot goes
// by nothing but the line of the band, as a player does: through the door, down
// by the lift, over the court, until the band says that it is there. Then the
// stop at the gate: on foot to the platform, by the train, out of it. Then the
// moon's district and the stations from the city, «вы здесь» nowhere; a node of
// the moon as the target: first to the ship, and its drive takes the nearer
// port of the moon. From the ship in orbit every district opens; on the moon the
// way to a shop of the city leads to the ship by the road.
//
// Usage: node tools/route-map.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=home,gate,others,away,space,moon]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installMap() {
  const B = window.__bot, {M, G, g} = B, w = g.devices.wrist, map = w.map, m = w.model, X = w.X;
  const norm = (s) => s.replace(/\d+([,:]\d+)?/g, '0').replace(/[↑↗→↘↓↙←↖]/, '↑');
  Object.assign(B, {
    w, map, m, X,
    /** Everything written on the open page. */
    texts: () => { w.panel.ui.audit = []; w.redraw(); M.settle(1); const list = w.panel.ui.audit.map((t) => t.s); w.panel.ui.audit = null; return list; },
    /** The map by its key, and its town ready. */
    open: () => { if (!w.open && g.seated) { B.key('Tab'); B.wait(0.4); } if (!w.open || w.page !== 2) B.key('KeyM'); B.wait(0.5); return w.open; }, // in the seat M is the ship's own key: the band first
    shut: () => { if (w.open) B.key('Tab'); B.wait(0.4); return !w.open; },
    ready: (id) => { for (let i = 0; i < 400 && !map.volume.has(id); i++) { M.advance(1 / 30); map.prepare(8); } return map.volume.has(id); },
    /** The keys go down the list to a row. */
    down: (id) => { B.walked = [w.open, w.page]; for (let i = 0; i <= map.items.length; i++) { if (map.items[map.sel]?.id === id) return true; B.key('ArrowDown', 0.02); B.walked.push(map.sel); } return false; },
    state: () => ({scale: map.scale(), base: map.cam.base, part: map.cam.part?.name ?? null, here: map.here.place, items: map.items.length, target: m.target?.name ?? null, route: m.route && {base: m.route.base, via: m.route.via, len: Math.round(m.route.len), legs: m.route.legs?.map((l) => l.kind).join(' ') ?? null}}),
    /**
     * Along the line of the band until it says «На месте» (or, on the way to the
     * ship, until the ship is near): the eyes on the line a step ahead, W; a
     * shut door and the lift by E, the train by its doors.
     */
    follow: (max = 240) => {
      const t0 = g.t, said = new Set(), out = {legs: [], far: 0};
      const press = (on) => M.input({KeyW: on, ShiftLeft: on});
      const tick = (s = 0.1) => { M.advance(s, {dt: 1 / 30}); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); const v = M.visorLines().find((q) => q.startsWith('◎')); if (v) said.add(norm(v)); };
      const until = (f, s) => { for (let t = 0; t < s && !f(); t += 0.1) tick(); return f(); };
      let stuck = 0, last = null;
      const turn = (x, z) => { g.body.yaw = Math.atan2(-(x - g.body.pos[0]), -(z - g.body.pos[2])); g.body.pitch = 0; };
      while (m.target && g.t - t0 < max) {
        const r = m.route, p = X.at(r);
        if (!r || !p) { press(false); if (!until(() => X.at(m.route), 8)) return {...out, why: 'no way', said: [...said]}; continue; }
        const a = X.routes.along(r, p, r.at ?? 0), left = X.rest(), {leg, next, near} = left;
        out.far = Math.max(out.far, r.legs ? a.d : 0);
        if (out.legs.at(-1) !== (leg?.kind ?? 'road')) out.legs.push(leg?.kind ?? 'road');
        if (r.via && left.len < 9) { press(false); break; }
        const lift = leg?.kind === 'lift' ? leg : next?.kind === 'lift' && near < 0.8 ? next : null, ride = leg?.kind === 'ride' ? leg : next?.kind === 'ride' && near < 1.2 ? next : null;
        if (lift) {
          press(false); tick(0.2);
          const c = r.pts[lift.car[0]]; // the middle of the car: on its threshold the doors push one out
          if (!M.home.inCar() || Math.hypot(c[0] - g.body.pos[0], c[1] - g.body.pos[2]) > 1) { turn(c[0], c[1]); if (M.home.gaze()?.kind === 'call') { B.key('KeyE'); until(() => M.home.st.lift.phase === 'idle', 40); } press(true); tick(0.3); press(false); if (++stuck > 60) return {...out, why: 'the lift', said: [...said]}; continue; }
          const y = g.body.pos[1];
          if (M.home.gaze()?.kind !== 'lift-go') { tick(); if (++stuck > 60) return {...out, why: 'the lift does not go', gaze: M.home.gaze(), said: [...said]}; continue; }
          B.key('KeyE'); until(() => M.home.st.lift.phase === 'idle' && Math.abs(g.body.pos[1] - y) > 1, 60); out.lift = Math.round(g.body.pos[1] - y); stuck = 0; tick(0.4);
          continue;
        }
        if (ride && !G.tram.riding()) {
          press(false);
          const T = X.towns.get(r.base).line(), L = M.tram.of(r.base), q = T.line.stops[ride.at], c = Math.round(Math.cos(q.yaw ?? 0)), s = Math.round(Math.sin(q.yaw ?? 0)), at = (x, z) => [q.origin[0] + x * c + z * s, q.origin[2] - x * s + z * c];
          const go = (x, z, sec) => { const id = g.frame.id; for (let t = 0; t < sec && g.frame.id === id && Math.hypot(x - g.body.pos[0], z - g.body.pos[2]) > 0.25; t += 0.1) { turn(x, z); M.input({KeyW: true}); tick(); } M.input({KeyW: false}); tick(); };
          go(...at(4.3, 1.6), 12);
          if (!until(() => { const k = L.st.trains.findIndex((o) => o.stop === ride.at); return k >= 0 && L.st.trains[k].doors > 0.95; }, 120)) return {...out, why: 'no train', said: [...said]};
          out.waited = Math.round(g.t - t0); go(...at(4.3, -1.9), 6);
          if (g.frame.id !== 'tram') return {...out, why: 'not in the wagon', at: g.body.pos.slice(), said: [...said]};
          tick(1); out.aboard = {legs: m.route?.legs?.map((l) => l.kind).join(' ') ?? null, base: m.route?.base ?? null};
          continue;
        }
        if (G.tram.riding()) {
          press(false);
          const T = X.towns.get(r.base).line(), stop = (leg?.kind === 'ride' ? leg : next)?.stop, k = () => M.tram.of(r.base).st.trains[G.tram.st.train];
          if (stop === undefined) { tick(); if (++stuck > 100) return {...out, why: 'the ride has no stop', said: [...said]}; continue; }
          if (!until(() => k().stop === stop && k().doors > 0.95, 240)) return {...out, why: 'did not come to the stop', said: [...said]};
          const side = T.line.stops[stop].side, z = g.body.pos[2] < 0 ? -4 : 4;
          for (const [x, sec] of [[side * 0.6, 5], [side * 3.4, 5]]) for (let t = 0; t < sec && g.frame.id === 'tram' && Math.hypot(x - g.body.pos[0], z - g.body.pos[2]) > 0.25; t += 0.1) { turn(x, z); M.input({KeyW: true}); tick(); }
          M.input({KeyW: false}); tick(0.5); out.rode = r.base;
          if (g.frame.id === 'tram') return {...out, why: 'did not get off', said: [...said]};
          continue;
        }
        const q = X.routes.ahead(r, p, a.i, 1.1);
        turn(q[0], q[1]); press(true); tick();
        const b = g.body.pos.slice(); stuck = last && Math.hypot(b[0] - last[0], b[2] - last[2]) < 0.05 ? stuck + 1 : 0; last = b;
        if (stuck > 6 && M.home.gaze()?.kind === 'door' && M.home.st.doorTarget < 0.5) { press(false); B.key('KeyE'); tick(1.2); stuck = 0; }
        if (stuck > 60) { press(false); return {...out, why: 'stuck', at: b.map((v) => +v.toFixed(2)), ahead: q, said: [...said]}; }
      }
      press(false); tick(0.3);
      return {...out, s: Math.round(g.t - t0), done: !m.target, at: g.body.pos.map((v) => +v.toFixed(1)), place: g.frame.id, toast: g.toast?.a ?? null, said: [...said]};
    },
  });
}

await runBot('route-map', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installMap);

  if (part('home')) {
    const a = await ev(() => { const B = __bot; B.jump('city-hab'); B.open(); const ok = B.ready('city'); B.wait(0.8); const t = B.texts(); return {ok, ...B.state(), page: B.w.page, first: B.map.items[0]?.name, mine: B.map.items.filter((i) => i.mine).map((i) => i.name), here: t.filter((s) => /вы здесь/i.test(s)), ids: B.map.items.map((i) => i.id)}; });
    log('the map in the flat', a);
    check('M opens the map at once, on the district of the city, and says where one is', a.ok && a.page === 2 && a.scale === 'district' && a.base === 'city' && a.mine.length === 1 && a.first === a.mine[0] && a.here.length > 0, a);
    check('the list has the home, the ship, a stop, a shop, a terminal and the pads', ['home', 'ship'].every((id) => a.ids.includes(id)) && a.ids.some((id) => id.startsWith('stop:')) && a.ids.some((id) => /shop/.test(id)) && a.ids.some((id) => /contracts/.test(id)), a.ids);
    await shot('flat');
    const s = await ev(() => { const B = __bot, there = B.down('ship'); B.key('KeyE'); B.wait(0.4); const r = B.state(); B.map.clearTarget(true); return {there, ...r}; });
    check('the way to one\'s own ship on its pad is found as well', s.there && s.route?.base === 'city' && !s.route.via && /walk lift walk/.test(s.route.legs), s);
    const b = await ev(() => { const B = __bot, id = B.map.items.find((i) => i.kind === 'contracts').id, there = B.down(id); B.key('KeyE'); B.wait(0.4); return {there, ...B.state(), goal: B.m.target?.pos, eta: B.X.rest()?.s, chips: B.texts().filter((s) => /^(\d|[+−])/.test(s)).slice(0, 12)}; });
    log('lead to the contracts', b);
    check('E on its row leads there: on foot, by the lift, on foot', b.there && b.route?.base === 'city' && !b.route.via && /walk lift walk/.test(b.route.legs) && b.eta > 20 && b.eta < 400, b);
    await shot('lead');
    const c = await ev(() => { const B = __bot, goal = B.m.target.pos; B.shut(); const r = B.follow(260); return {...r, d: Math.hypot(r.at?.[0] - goal[0], r.at?.[2] - goal[2])}; });
    log('went by the line', c);
    check('the line of the band brings to the terminal through the door and by the lift', c.done && c.d < 4.5 && c.lift < -100 && /На месте/.test(c.toast ?? '') && c.far < 9, c);
    check('the visor names the lift, then the distance', c.said?.some((s) => /к лифту/.test(s)) && c.said?.some((s) => /на лифте вниз/.test(s)), c.said);
    await shot('there');
  }

  if (part('gate')) {
    const a = await ev(() => { const B = __bot; B.jump('city-court'); B.open(); B.ready('city'); B.wait(0.6); const stops = B.map.items.filter((i) => i.kind === 'stop'), far = stops.sort((p, q) => q.d - p.d)[0]; const there = B.down(far.id); B.key('KeyE'); B.wait(0.4); return {there, name: far.name, d: Math.round(far.d), ...B.state(), goal: B.m.target?.pos, walked: there ? null : [far.id, ...B.walked]}; });
    log('lead to the gate', a);
    check('to the far stop: on foot to the platform, by the train', a.there && /walk ride/.test(a.route?.legs ?? ''), a);
    await shot('gate-lead');
    const b = await ev((goal) => { const B = __bot; B.shut(); const r = B.follow(420); return {...r, d: Math.hypot(r.at?.[0] - goal[0], r.at?.[2] - goal[2])}; }, a.goal);
    log('went by train', b);
    check('the train brings there, the band leads on after it', b.done && b.rode === 'city' && b.d < 9 && b.place === 'city', b);
    check('in the wagon the way is the ride, and the visor says when to get off', /^ride/.test(b.aboard?.legs ?? '') && b.said?.some((s) => /поезд через|поезд стоит/.test(s)) && b.said?.some((s) => /выйти через/.test(s)), {aboard: b.aboard, said: b.said});
  }

  if (part('others')) {
    // He has stood still for so long that the band blinks at him; M is the map all the same.
    const n = await ev(() => { const B = __bot, idle = B.M.hints.idle; B.jump('city-court'); idle.last = B.g.t - 60; idle.lastNudge = -1e9; B.wait(0.2); const nudged = idle.on; B.open(); return {nudged, open: B.w.open, page: B.w.page}; });
    check('M opens the map for one who stood still as well', n.nudged && n.open && n.page === 2, n);
    const a = await ev(() => {
      const B = __bot, out = {}; B.ready('city');
      for (const id of ['district', 'station', 'belt_station', 'city']) {
        B.ready(id); const clicked = B.w.click(`base:${id}`); B.wait(0.9); const t = B.texts();
        out[id] = {clicked, ...B.state(), here: t.filter((s) => /вы здесь/i.test(s)).length, me: t.find((s) => /^Вы: /.test(s)) ?? null, title: t.filter((s) => /Купол|Каскад|станция|Пояс/i.test(s)).slice(0, 3)};
      }
      return out;
    });
    log('the other districts', a);
    for (const [id, q] of Object.entries(a)) check(`${id}: opens from the city as a model${id === 'city' ? ', with «вы здесь»' : ', without «вы здесь»'}`, q.clicked && q.base === id && q.scale === 'district' && q.items > 5 && (id === 'city' ? q.here > 0 : q.here === 0 && !!q.me), q);
    const z = await ev(() => {
      const B = __bot, at = [__bot.map.rect.x + 480, __bot.map.rect.y + 430], out = [];
      const wheel = (d, n) => { for (let i = 0; i < n; i++) { B.map.zoom(d, at); B.wait(0.12); } B.wait(0.5); };
      B.map.openBase('city'); B.wait(0.7); wheel(-1, 14); out.push(B.map.scale()); wheel(1, 30); out.push(B.map.scale(), B.map.cam.base); B.wait(0.4);
      B.map.enter('station'); B.wait(0.9); out.push(B.map.scale(), B.map.cam.base);
      return out;
    });
    check('the wheel goes on into the plan and out into the system, a point of the system opens its model', z[0] === 'place' && z[1] === 'system' && z[3] === 'district' && z[4] === 'station', z);
  }

  if (part('away')) {
    const a = await ev(() => { const B = __bot; B.jump('city-court'); B.open(); B.ready('city'); B.ready('district'); B.w.click('base:district'); B.wait(0.8); const it = B.map.items.find((i) => i.kind === 'node' && i.id === 'smelter') ?? B.map.items.find((i) => i.kind === 'node'), there = B.down(it.id); B.key('KeyE'); B.wait(0.4); const xz = B.m.target?.xz ?? [0, 0], far = (id) => { const p = B.m.xz(B.g.frames[id].origin); return Math.hypot(p[0] - xz[0], p[1] - xz[1]); }; return {there, node: it.name, nearer: far('settlement') < far('outpost') ? 'settlement' : 'outpost', ...B.state(), toast: B.g.toast, dest: B.g.dests[B.g.sel]?.id ?? null, elsewhere: B.map.elsewhere(B.m.target)}; });
    log('a node of the moon from the city', a);
    check('a target on the moon leads to the ship first, and its drive has the nearer port there', a.there && a.route?.via === 'ship' && a.route.base === 'city' && a.dest === a.nearer && a.elsewhere === 'Луна', a);
    const b = await ev(() => { const B = __bot, f = B.g.frames.city, S = f.toLocal(B.G.ship.pos); B.shut(); const r = B.follow(300); return {...r, d: Math.round(Math.hypot(r.at?.[0] - S[0], r.at?.[2] - S[2])), target: B.m.target?.name}; });
    log('to the ship', b);
    check('the line brings to the ship and the target stays', !b.why && b.d < 22 && !!b.target && b.said?.some((s) => /К судну/.test(s)), b);
    await ev(() => __bot.map.clearTarget(true));
  }

  if (part('space')) {
    const a = await ev(() => { const B = __bot, out = {}; B.jump('orbit'); B.open(); B.key('KeyM'); B.wait(0.5); out.first = B.map.scale(); for (const id of ['city', 'station', 'belt_station', 'district']) B.ready(id); B.w.click('scale:district'); B.wait(0.8); out.near = B.state(); for (const id of ['district', 'city', 'belt_station', 'station']) { const ok = B.w.click(`base:${id}`); B.wait(0.7); out[id] = ok && B.map.cam.base === id && B.map.scale() === 'district' && !B.texts().some((s) => /вы здесь/i.test(s)); } return out; });
    log('from the ship in orbit', a);
    check('from the flying ship every district opens, «вы здесь» nowhere', a.first === 'system' && a.near.scale === 'district' && a.district && a.city && a.belt_station && a.station, a);
  }

  if (part('moon')) {
    const a = await ev(() => { const B = __bot; B.jump('settlement-hab'); B.open(); B.wait(0.6); const own = B.state(); B.ready('city'); B.w.click('scale:district'); B.wait(0.6); B.w.click('base:city'); B.wait(0.8); const it = B.map.items.find((i) => i.kind === 'shop') ?? B.map.items.find((i) => i.kind === 'contracts'), there = B.down(it.id); B.key('KeyE'); B.wait(0.4); const o = {own, there, ...B.state(), dest: B.g.dests[B.g.sel]?.id ?? null, visor: null}; B.shut(); o.visor = M_lines(B); return o; function M_lines(b) { return b.M.visorLines().find((s) => s.startsWith('◎')) ?? null; } });
    log('from the moon to a shop of the city', a);
    check('on the moon the way to the city is the ship too', a.there && a.dest === 'city_approach' && !!a.visor, a);
    await ev(() => __bot.map.clearTarget(true));
  }
});
