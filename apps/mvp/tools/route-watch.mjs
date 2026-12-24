// What a place sees and minds, by a player's own hands (keys, eyes, feet;
// GAMEPLAY.md «What a place sees and minds», ADR 0094):
//   court    «Двор 7» of the city: a carbine on the back is nobody's business;
//            in the hand: people step back, a voice, five seconds; put away in
//            time: thanked for; kept: a fine, a record, the port's drone; paid
//   aim      the sights on somebody for a second: a threat, hands up or away
//   station  the cupboard in the lobby, the frame behind it, back again
//   post     the station's guard is shot: the frame rings and nobody asks
//   frame    «Перевал»: a pistol in the bag, the frame rings, the bag on the
//            desk; the same again and back out of the door: no record
//   round    the lever of the camera box, past the frame, nobody saw
//   prison   the gate room: the cupboard at the door, then the frame
//   blind    the technical way: a cloth on the lens, a weapon out before it
//   gate     the city's «Досмотр»: a chip in the bag, a word with the guard
//   yard     among trucks: a carbine out beside one; a truck comes at a man at
//            his post and across a guard's round, another stands on it: nobody
//            is under the wheels, and all go on afterwards
//
// Usage: node tools/route-watch.mjs BUILD_DIR OUT_DIR [--only=court] [--shots=0]
// Out: OUT_DIR/route-watch.json and pictures; exit code 1 when a check fails.
import {runBot} from './region-bot.mjs';

runBot('route-watch', async ({opt, log, check, shot, ev}) => {
  /** One story; when it breaks off the others are still tried. */
  const part = async (n, run) => {
    if (opt.only && !opt.only.split(',').includes(n)) return;
    try { await run(); } catch (e) { check(`${n}: came to its end`, false, String(e.message ?? e).split('\n').slice(0, 3)); }
  };
  await ev(() => {
    const B = window.__bot, {M, R, g} = B;
    B.w = () => R.st.watch;
    B.crimes = () => (R.st.law.crimes ?? []).map((c) => c.kind);
    /** Run the world until `test()` is true; seconds it took, or null after `max`. */
    B.until = (test, max, each = null) => { let t = 0; while (!test()) { if (t >= max) return null; each?.(t); M.advance(0.1); t += 0.1; } return +t.toFixed(1); };
    B.lines = () => { R.game.updateDevices?.(0, true); const p = R.prompt(); return g.toast && g.t < g.toast.until ? [g.toast.a, g.toast.b] : p; };
    B.own = () => { const t = g.toast; g.toast = null; const p = R.watch.prompt(); g.toast = t; return p; };
    B.facts = [];
    const was = R.watch.fact; R.watch.fact = (f) => { if (/^(watch|camera|guard)_/.test(f.kind)) B.facts.push({k: f.kind, ...f.data}); was(f); };
    B.said = (k) => B.facts.filter((f) => f.k === k);
    /** A start of the debugger: nothing heard before it counts. */
    B.start = (id) => { const r = B.jump(id); B.facts.length = 0; M.advance(0.6); R.refresh(); g.toast = null; return r; };
    /** The long weapon into the hands by its key; by the core where the page has no such key yet. */
    B.arm = (up) => {
      if (!!B.w().drawn === up) return 'as it is';
      B.key(up ? 'Digit2' : 'KeyG'); const t = B.until(() => !!B.w().drawn === up, 1.6);
      if (t != null) return `key ${t} s`;
      const r = R.act(up ? 'thing_draw' : 'thing_stow', up ? {from: R.st.person.sling ? 'sling' : 'hip'} : {}); if (!r.ok) throw new Error(`${up ? 'draw' : 'stow'}: ${r.reason}`);
      M.advance(0.3);
      return 'core';
    };
    B.hold = (s) => { M.input({KeyE: true}); M.advance(s); M.input({KeyE: false}); M.advance(0.3); };
    B.sys = (place, p) => g.frames[place].toSys(p);
    /** Lay the places out as a drawn frame does: doors and those who walk up and down move only there. */
    B.show = () => { const c = M.game.camera(); M.view.place(c.eye, c.q, M.game.ship, g.t); };
    B.go = (s) => { for (let t = 0; t < s; t += 0.1) { M.advance(0.1); B.show(); } };
    /** Straight on with W towards a point of a place; a chamber on the way takes its seconds. */
    B.pass = (place, to, done, max = 45) => {
      M.input({KeyW: true}); const t = B.until(done, max, () => { B.show(); M.lookAt(B.sys(place, to)); }); M.input({KeyW: false}); M.advance(0.2);
      if (t == null) throw new Error(`no way through at ${g.body.pos.map((v) => v.toFixed(2))} in ${g.frame.id}`);
      return t;
    };
  });

  await part('court', async () => {
    const a = await ev(() => { const B = window.__bot, {M, R} = B; B.start('watch-court'); M.advance(5); const w = B.w(); return {rule: w.rule?.id, name: w.rule?.name, open: w.open, drawn: w.drawn, breach: w.breach, cams: w.cams.map((c) => [c[0], c[3], c[4]]), warned: B.said('watch_warn').length, crimes: B.crimes(), drawnCams: R.watch.eyes.cams.filter((c) => c.turnY.visible).length}; });
    log('the court, a carbine on the back', a);
    check('on the back a weapon is nobody\'s business in the city', a.rule === 'carried' && !!a.open && !a.drawn && !a.warned && !a.crimes.length && a.cams.length > 0, a);
    const b = await ev(() => { const B = window.__bot, {M, R} = B; const how = B.arm(true), t = B.until(() => B.w().breach, 6); M.advance(0.4); const l1 = B.own(); M.advance(1.6); return {how, t, warn: B.said('watch_warn')[0], l1, l2: B.own(), acts: R.watch.men.acts.size, left: B.w().breach?.left_s}; });
    log('it is in the hands', b);
    check('somebody minds it within seconds, says so and those near step back', b.t != null && !!b.warn?.says && b.acts > 0 && !!b.l1 && !!b.l2, b);
    await shot('court-warned');
    const c = await ev(() => { const B = window.__bot, {M} = B; const how = B.arm(false); M.advance(0.6); const said = B.lines(); M.advance(5); return {how, ok: B.said('watch_ok')[0], said, crimes: B.crimes(), breach: B.w().breach}; });
    log('put away in time', c);
    check('put away in time: no record', !!c.ok && !c.ok.done && !c.crimes.length && !c.breach, c);
    const d = await ev(() => { const B = window.__bot, {R} = B; B.arm(true); const t = B.until(() => B.w().breach?.done, 14), l = B.own(), t2 = B.until(() => B.crimes().length, 12); const drone = B.until(() => (R.W.fight?.data?.guard?.drones ?? R.W.st.guard?.drones ?? []).length > 0 || R.W.st.guard?.said, 10); return {t, t2, l, crimes: B.crimes(), fine: R.st.law.fine, level: R.st.law.level, guard: R.W.st.guard?.said ?? null, drone}; });
    log('kept in the hands', d);
    check('kept in the hands: a record and a fine, the guard speaks', d.t != null && d.t2 != null && d.crimes.includes('brandish') && d.fine >= 40, d);
    await shot('court-fined');
    const e = await ev(() => { const B = window.__bot, {M, R} = B; B.arm(false); M.advance(3); const had = R.W.st.wallet, r = R.act('law_pay', {}); M.advance(0.5); const back = R.watch.men.acts.size; M.advance(12); return {ok: r.ok, paid: had - R.W.st.wallet, fine: R.st.law.fine, back, still: R.watch.men.acts.size, hp: R.W.st.person?.health ?? null}; });
    log('put away and paid by the wristband', e);
    check('the fine is paid, people are back at their places', e.ok && e.paid >= 40 && !e.fine && e.still === 0, e);
  });

  await part('aim', async () => {
    const a = await ev(() => {
      const B = window.__bot, {M, R, g} = B; B.start('watch-court');
      const near = R.watch.men.of('city').filter((x) => Math.abs(x.y - 20) < 0.1 && !x.p.way).sort((q, w) => Math.hypot(q.p.x - 44, q.p.z + 42) - Math.hypot(w.p.x - 44, w.p.z + 42)).slice(0, 8);
      B.arm(true); M.input({Mouse2: true});
      // Some of them stand behind the tank: the first one the sights rest on.
      let k = 0, t = null, p = null, at = null;
      for (const x of near) {
        p = x; at = () => B.sys('city', [p.p.x, p.y + 1.35, p.p.z]);
        const look = () => { M.lookAt(at()); k = Math.max(k, B.w().aim?.k ?? 0); };
        if (B.until(() => B.w().aim || B.said('watch_aimed').length, 0.6, look) != null) { t = B.until(() => B.said('watch_aimed').length, 3, look); if (t != null) break; }
      }
      const f = B.said('watch_aimed')[0], line = B.lines(); M.input({Mouse2: false}); M.advance(1.0);
      return {t, k, f, line, hands: +(p.p.hands ?? 0).toFixed(2), acts: R.watch.men.acts.size};
    });
    log('the sights on somebody', a);
    check('a second in the sights is a threat: hands up, or away from here', a.t != null && !!a.f?.says && (a.f.how === 'run' || a.hands > 0.9), a);
    await shot('aimed');
    const b = await ev(() => { const B = window.__bot, {R} = B; B.arm(false); const t = B.until(() => B.crimes().includes('threat'), 14); return {t, crimes: B.crimes(), level: R.st.law.level}; });
    log('written down', b);
    check('it is written down', b.t != null, b);
  });

  await part('station', async () => {
    const a = await ev(() => {
      const B = window.__bot, {M, R, g} = B; B.start('watch-station');
      const l = R.watch.gates.byId('station_arms'); B.walk([[-3.4, -46.4], [-5.2, -46.35]]); B.look(l.sys); const line = B.own(); B.key('KeyE'); M.advance(0.5);
      return {line, kept: B.w().lockers.station_arms, open: B.w().open, hinge: +l.k.toFixed(2)};
    });
    log('the cupboard in the lobby', a);
    check('the cupboard takes the weapon', a.kept?.includes('carbine') && !a.open && a.hinge > 0.1, a);
    await shot('station-locker');
    const b = await ev(() => { const B = window.__bot, {M, g} = B; B.walk([[0.65, -49.5], [0.65, -55.2]]); M.advance(1.2); return {pass: B.said('watch_pass')[0], state: B.w().frames.station_gate, rule: B.w().rule, crimes: B.crimes(), at: g.body.pos}; });
    log('through the frame', b);
    check('through the frame without it: nobody stops, behind it the rule is stricter', !!b.pass && b.rule?.id === 'packed' && !b.crimes.length, b);
    const c = await ev(() => { const B = window.__bot, {M, R} = B; B.walk([[0.65, -49.5], [-3.4, -46.4], [-5.2, -46.35]]); B.look(R.watch.gates.byId('station_arms').sys); const line = B.own(); B.key('KeyE'); M.advance(0.5); return {line, kept: B.w().lockers.station_arms, open: B.w().open, drawn: B.w().drawn}; });
    log('back at the cupboard', c);
    check('it gives the weapon back', !c.kept?.length && !!(c.open || c.drawn), c);
  });

  await part('post', async () => {
    const a = await ev(() => {
      const B = window.__bot, {M, R} = B; B.start('watch-station'); B.walk([[0.65, -49.8]]);
      const m = R.watch.men.men.find((x) => x.id === 'station_duty'), at = () => B.sys('station', [m.p.x, m.y + ((m.p.duck ?? 0) > 0.5 ? 0.75 : 1.3), m.p.z]);
      B.arm(true);
      let n = 0;
      while (n < 9 && !m.p.dead) { B.look(at()); M.advance(0.15); B.look(at()); M.input({Mouse0: true}); M.advance(1 / 60); M.input({Mouse0: false}); M.advance(0.5); n++; }
      M.advance(1.5); B.arm(false);
      return {n, dead: m.p.dead ?? 0, fall: +(m.p.fall ?? 0).toFixed(2), duty: B.w().duty.find((x) => x.id === 'station_duty')?.st, lies: !!R.folk.lying(R.folk.find('station', 'station_duty')?.thing), hp: R.W.st.person?.health ?? null};
    });
    log('the station\'s guard is shot', a);
    check('the man on duty can be killed and lies there', a.dead > 0 && a.fall === 1 && a.duty === 'down' && a.lies, a);
    await shot('post-dead');
    const b = await ev(() => { const B = window.__bot, {M, g} = B; B.walk([[0.65, -49.5], [0.65, -54.6]]); M.advance(1.2); const r = B.said('watch_ring')[0]; return {ring: r ? {by: r.by} : null, state: B.w().frames.station_gate, ask: B.w().ask, crimes: B.crimes(), at: g.body.pos.map((v) => +v.toFixed(2))}; });
    log('the carbine on the back, through the frame', b);
    check('the frame rings and nobody is there to ask', !!b.ring && !b.ring.by && !b.ask, b);
  });

  await part('frame', async () => {
    const go = (out) => ev((out) => {
      const B = window.__bot, {M, R} = B; B.start('watch-frame');
      const quiet = B.said('watch_ring').length; B.walk([[-55.4, -12.2]]);
      const t = B.until(() => B.w().ask, 4); M.advance(0.3); // the facts come a moment after the state
      const l = B.own(), ring = B.said('watch_ring')[0], light = R.watch.gates.byId('hub_gate').painted;
      if (out) { B.walk([[-55.4, -9.8]]); M.advance(0.8); return {t, back: B.said('watch_back')[0], ask: B.w().ask, crimes: B.crimes(), pistol: R.st.person.back?.items?.some((x) => x.kind === 'pistol')}; }
      return {quiet, t, ring, l, light, ask: B.w().ask};
    }, out);
    const a = await go(false);
    log('a pistol in the bag, through the frame', a);
    check('the frame rings and the guard asks for the bag', a.t != null && !!a.ring && a.ask?.what === 'ask' && /сумк/.test(a.l?.join(' ') ?? ''), a);
    await shot('frame-rings');
    const b = await ev(() => { const B = window.__bot, {M, R} = B; B.walk([[-54.3, -12.4]]); const l = B.own(); B.key('KeyE'); M.advance(0.4); const said = B.lines(); return {l, said, shown: B.said('watch_shown')[0], crimes: B.crimes(), hip: R.st.person.hip?.kind ?? null, fine: R.st.law.fine}; });
    log('the bag on the desk', b);
    check('shown: a small record, the pistol goes on view', !!b.shown && b.crimes.includes('hidden_arms') && b.hip === 'pistol', b);
    await shot('frame-shown');
    const c = await go(true);
    log('the same again and back', c);
    check('back out of the frame: no record, the pistol stays', !!c.back && !c.ask && !c.crimes.length && c.pistol, c);
  });

  await part('round', async () => {
    const a = await ev(() => { const B = window.__bot, {M, R} = B; B.start('watch-round'); const b = R.watch.eyes.byId('hub_box'); B.look(b.sys); const line = B.own(); M.input({KeyE: true}); M.advance(1.2); const mid = B.own(), open = +b.open.toFixed(2); M.advance(1.7); M.input({KeyE: false}); M.advance(0.6); return {line, mid, open, off: B.w().off, cams: B.w().cams.map((c) => [c[0], c[4]]), fact: B.said('camera_off')[0]?.how, crimes: B.crimes()}; });
    log('the lever of the camera box', a);
    check('the box is opened by hand and its cameras go dark', a.off.includes('hub_box') && a.open > 0.8 && a.cams.filter((c) => c[1] === 'power').length >= 2 && !a.crimes.length, a);
    await shot('box-cut');
    const b = await ev(() => {
      const B = window.__bot, {M, R, g} = B; B.walk([[-60, -3.4], [-55.4, -3.4]]);
      B.pass('hub', [-55.4, 1.6, -14], () => g.body.pos[2] < -9.4);
      const at = g.body.pos.map((v) => +v.toFixed(2)); B.walk([[-58.2, -9.45], [-61.25, -9.45], [-61.25, -13.4]]); M.advance(1.0);
      return {at, end: g.body.pos.map((v) => +v.toFixed(2)), round: B.said('watch_round')[0], rings: B.said('watch_ring').length, ask: B.w().ask, crimes: B.crimes(), line: B.lines()};
    });
    log('past the frame', b);
    check('round the frame, unseen: nobody knows', !!b.round && !b.round.seen && !b.rings && !b.ask && !b.crimes.length, b);
    await shot('round');
    const c = await ev(() => { const B = window.__bot; const t = B.until(() => !B.w().off.includes('hub_box'), 160); return {t, on: B.said('camera_on').length}; });
    log('the box is put right by somebody later', c);
    check('it is noticed late and put right', c.t != null && c.t > 20, c);
  });

  await part('prison', async () => {
    const a = await ev(() => {
      const B = window.__bot, {M, R, g} = B; B.start('watch-prison'); B.walk([[-14.5, 32.6]]); B.pass('prison', [-14.5, 1.6, 44], () => g.body.pos[2] > 39.2);
      const l = R.watch.gates.byId('prison_arms'); B.walk([[-12.4, 40.2]]); B.look(l.sys); const line = B.own(); B.key('KeyE'); M.advance(0.5);
      const kept = B.w().lockers.prison_arms; B.walk([[-14.5, 40.4], [-14.5, 43.2]]); M.advance(0.8);
      return {line, kept, rule: B.w().rule, pass: B.said('watch_pass')[0], ask: B.w().ask, crimes: B.crimes()};
    });
    log('the gate room of the prison: the cupboard, then the frame', a);
    check('the weapon stays in the cupboard and the frame lets one in', a.kept?.includes('carbine') && a.rule?.id === 'packed' && !!a.pass && !a.crimes.length, a);
  });

  await part('blind', async () => {
    const a = await ev(() => {
      const B = window.__bot, {M, R} = B; B.start('watch-blind'); const c = R.watch.eyes.byId('city_service'), head = c.turnY.visible, t = B.until(() => c.see > 0, 14);
      B.walk([[-30.4, -3.6]]); B.look(c.sys); const line = B.own(); B.hold(1.5); M.advance(0.3);
      return {t, head, line, off: c.off, cloth: c.cover.visible, crimes: B.crimes(), fact: B.said('camera_off')[0]?.how};
    });
    log('a cloth on the lens', a);
    check('the camera saw the player, then it is covered by hand', a.head && a.t != null && a.off === 'cover' && a.cloth, a);
    await shot('covered');
    // One passer-by walks up and down here, a witness like any other: the
    // weapon comes out behind her back, right before the lens. Then it stays
    // in the hands until she turns round: people still have eyes.
    const b = await ev(() => {
      const B = window.__bot, {M, R, g} = B; B.walk([[-30.6, 0]]);
      const her = R.watch.men.of('city').find((x) => x.way0 && Math.abs(x.way0.a[0] + 31.6) < 0.1 && x.way0.a[1] === -8), ahead = () => her.p.z - g.body.pos[2];
      const wait = B.until(() => ahead() > 0.6 && ahead() < 1.8 && Math.cos(her.p.yaw) < -0.9, 45, B.show);
      const how = B.arm(true); B.go(5);
      const r = {wait, how, warned: B.said('watch_warn').length, breach: B.w().breach, crimes: B.crimes(), cam: B.w().cams.find((c) => c[0] === 'city_service'), ahead: +ahead().toFixed(1)};
      r.turned = B.until(() => B.said('watch_warn').length, 14, B.show); r.by = B.said('watch_warn')[0]?.by ?? null; B.arm(false); M.advance(1); r.after = B.crimes();
      return r;
    });
    log('a weapon out before the dark lens', b);
    check('what it would have seen nobody knows', b.wait != null && !b.warned && !b.breach && !b.crimes.includes('brandish'), b);
    check('a passer-by who turns round minds it all the same', b.turned != null && b.by === 'npc' && !b.after.includes('brandish'), b);
    const c = await ev(() => { const B = window.__bot, {M, R} = B; const m = R.watch.men.men.find((x) => x.id === 'city_duty'); let far = 0; const t = B.until(() => R.watch.eyes.byId('city_service').off === '', 200, () => { const q = B.w().duty.find((x) => x.id === 'city_duty'); if (q) far = Math.max(far, Math.hypot(q.pos[0] + 81.2, q.pos[2] + 18.5)); }); return {t, far: +far.toFixed(1), said: B.said('watch_duty').map((x) => x.what + ': ' + x.says), man: m ? [m.p.x, m.p.z].map((v) => +v.toFixed(1)) : null, near: +Math.hypot(m.p.x + 30.6, m.p.z + 6.6).toFixed(1)}; });
    log('who is on duty comes to look', c);
    check('the man on duty walks there and takes the cloth off', c.t != null && c.far > 40, c);
    await shot('duty');
  });

  await part('gate', async () => {
    const a = await ev(() => { const B = window.__bot; B.start('watch-gate'); B.walk([[-85.2, -16.5]]); const t = B.until(() => B.w().ask, 4); return {t, ask: B.w().ask, line: B.own()}; });
    log('the city\'s frame, a chip in the bag', a);
    check('the guard of «Досмотр» asks and there is a price', a.t != null && a.ask?.price === 60, a);
    await shot('gate-asks');
    const b = await ev(() => { const B = window.__bot, {M, R} = B; const had = R.W.st.wallet; B.hold(1.4); const paid = had - R.W.st.wallet, r = {paid, taken: B.said('watch_bribe').length, refused: B.said('watch_refused').length, said: B.lines()}; if (r.refused) { g_wait(); } function g_wait() { M.advance(0.5); B.key('KeyE'); M.advance(0.4); r.shown = B.said('watch_shown')[0]; r.crimes = B.crimes(); } return r; });
    log('a word with the guard', b);
    check('he takes the money or he does not', (b.taken === 1 && b.paid === 60) || (b.refused === 1 && b.paid === 0 && !!b.shown), b);
  });

  await part('yard', async () => {
    const a = await ev(() => {
      const B = window.__bot, {M, R, g} = B; B.start('net-loader');
      const r = R.folk.find('hub/hub_loader_man'), f = g.frames.hub, from = [r.p.x, r.p.z];
      g.body.pos = [r.p.x - 3, r.y + 0.05, r.p.z + 1]; g.body.vel = [0, 0, 0]; M.advance(0.5); M.lookAt(B.sys('hub', [r.p.x, r.y + 1.4, r.p.z]));
      const beside = f.colliders(r.p.x - 2, r.p.z - 2, r.p.x + 2, r.p.z + 2).filter((c) => c.type === 'obb').length;
      const how = B.arm(true), t = B.until(() => B.w().breach, 6); M.advance(1.5);
      const x = {beside, how, t, acts: R.watch.men.acts.size, step: +Math.hypot(r.p.x - from[0], r.p.z - from[1]).toFixed(2)};
      B.arm(false); M.advance(8); return x;
    });
    log('a carbine out beside a truck', a);
    check('beside a truck they step back too', a.beside > 0 && a.t != null && a.acts > 0 && a.step > 0.3, a);
    const b = await ev(() => {
      const B = window.__bot, {M, R, g} = B; B.start('arms_armoury');
      const f = g.frames.garrison, real = R.vehicles, def = R.data.vehicles.truck, acts = R.folk.road.acts, away = f.toSys([0, 0, 900]);
      g.body.pos = [-3, 0.05, 6]; g.body.vel = [0, 0, 0]; M.advance(0.3);
      // A truck of the bot's own: it goes where it is told and stops for nobody.
      const car = {id: 'bot', idx: 999, kind: 'truck', pos: away, q: f.q.slice(), v: 0, vel: [0, 0, 0], flags: 1, def, d: 40, driver: 1, m: {colliders: []}};
      R.vehicles = Object.create(real, {cars: {get: () => [...real.cars, car]}});
      const gapTo = (r, x, z) => Math.hypot(Math.max(0, Math.abs(r.p.x - x) - def.wid / 2), Math.max(0, Math.abs(r.p.z - z) - def.len / 2));
      const drive = (r, x, from, to, v) => {
        let gap = 1e9, heeded = false; const at = [r.p.x, r.p.z];
        for (let z = from; z > to; z -= v * 0.05) {
          car.pos = f.toSys([x, 0, z]); car.vel = f.dirToSys([0, 0, -v]); M.advance(0.05); B.show();
          gap = Math.min(gap, gapTo(r, x, z)); heeded ||= acts.has(r);
        }
        car.pos = away; car.vel = [0, 0, 0];
        const t = B.until(() => !acts.has(r), 15, B.show);
        return {gap: +gap.toFixed(2), heeded, t, off: +Math.hypot(r.p.x - at[0], r.p.z - at[1]).toFixed(2), way: !!r.p.way};
      };
      const post = R.folk.find('garrison/guard_gate_2'), round = R.folk.find('garrison/guard_yard'), out = {};
      out.post = drive(post, post.p.x, 80, 10, 8);
      B.show(); out.wait = B.until(() => round.p.x > 8.2 && round.p.x < 9 && Math.sin(round.p.yaw) > 0.5, 90, B.show);
      out.round = drive(round, 4, 54, 0, 8);
      // One that stands on the round.
      let box = {type: 'obb', x: 4, z: 29, hx: def.wid / 2, hz: def.len / 2, cos: 1, sin: 0, y0: 0, y1: 3, id: 'car:bot'}, near = 1e9, low = 1e9, high = -1e9;
      R.ground.addColliders((x0, z0, x1, z1, fr) => (fr === f && box ? [box] : null));
      B.until(() => round.p.x > 12, 90, B.show);
      for (let t = 0; t < 60; t += 0.1) { M.advance(0.1); B.show(); near = Math.min(near, gapTo(round, 4, 29)); low = Math.min(low, round.p.x); high = Math.max(high, round.p.x); }
      out.stands = {near: +near.toFixed(2), low: +low.toFixed(1), high: +high.toFixed(1)};
      box = null; R.vehicles = real;
      return out;
    });
    log('a truck comes', b);
    check('who stands where it goes is out of its way in time and comes back', b.post.heeded && b.post.gap > 0.3 && b.post.t != null && b.post.off < 0.1, b.post);
    check('who walks waits until it is by and goes on', b.wait != null && b.round.heeded && b.round.gap > 0.3 && b.round.t != null && b.round.way, b.round);
    check('before one that stands he turns round', b.stands.near > 0.1 && b.stands.low > 4 && b.stands.high > 15, b.stands);
  });
});
