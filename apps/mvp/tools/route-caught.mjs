// What follows a capture on the way out of «Тишина» (region/prison/next.rs),
// by keys and gaze: at every step of the escape the player is caught or dies,
// and each time the bot asks the same: where does one come to oneself, what is
// kept, what is shut, and does the next step (the story's words, its mark, the
// wristband's task, the visor) lead to something that can be reached now?
//
//   showers  at the grate with four screws when the guard looks in
//   shaft    without air in the old working: a death, the bed in the cell
//   hall     before the guard of the haulage hall, led back on foot
//   office   with the keycard from the desk, caught beside it
//   yard     in the searchlight; runs from the escort and is caught again
//   road     gives up behind the gate and rides back in the guard's rover
//   stash    a death at the register: the inn, the key, the same register
//   patrol   the law's patrol a second time: a new term, the hint still known
//
// The second way out from the cell to a clean register is `story-prison.mjs
// --way=again`.
//
// Usage: node apps/mvp/tools/route-caught.mjs BUILD_DIR OUT_DIR [--only=hall,yard] [--shots=0] [--node]
import {runBot} from './region-bot.mjs';
import {installPrison} from './prison-kit.mjs';
import {toTheGate, toTheCell} from './law-way.mjs';

/* eslint-disable no-undef */
runBot('route-caught', async (bot) => {
  const {opt, log, check, shot, ev} = bot;
  const on = (name) => !opt.only || String(opt.only).split(',').includes(name);
  await ev(installPrison, '__jail');
  const jump = (id) => ev((x) => { const B = window.__jail, r = B.M.debug.jump(x); B.go(0.6); B.R.refresh(); B.g.toast = null; return {ok: r?.ok ?? true, left: B.S().left_s, ...B.told()}; }, id);
  /** A hand on the shoulder is waited for: who, where, what was taken. */
  const caught = (max = 60) => ev((s) => { const B = window.__jail, t = B.until(() => B.S().phase === 'escort', s, 'a hand on the shoulder'); B.go(0.3); return {t, left: B.S().left_s, card: B.S().card, by: B.S().guide, screws: B.S().screws.length, open: B.S().grate.open, lever: B.S().lever.open, section: B.S().section, prompt: B.R.prompt?.() ?? null, ...B.told()}; }, max);
  const guide = (n, x) => check(`${n}: the next step is to go back after the guard, the mark walks with him`, x.step === 'choice' && x.to === 'guide' && /^Вернуться/.test(x.text ?? '') && x.far != null && x.far < 40 && /камеру/.test(x.prompt?.[0] ?? '') && /Вернуться/.test(x.task ?? ''), x);
  const shut = (n, x) => check(`${n}: the grate stands again with four screws, the card is gone`, x.screws === 4 && !x.open && !x.card, x);
  /** After the guard to the cell, then to the point the mark names, as far as the hand can reach it. */
  const home = async (n, rooms = ['corridor', 'cell']) => {
    const a = await ev(() => { const B = window.__jail, r = B.follow(() => B.S().phase === 'held', 320); B.go(0.5); return {...r, ...B.told(), section: B.S().section, at: B.g.body.pos.map((v) => +v.toFixed(1))}; });
    log(`${n}: in the cell`, a);
    check(`${n}: led on foot all the way to the cell`, a.phase === 'held' && rooms.includes(a.section) && a.farthest < 25, a);
    return grate(n);
  };
  const grate = async (n) => {
    const b = await ev(() => { const B = window.__jail, t = B.told(); B.corridor(); B.walk([[-33.3, -38.1], [-39, -38.1], [-42, -38.6], [-44.5, -39.1]]); B.look([-46, -7.3, -39.2]); const m = B.told(); return {...t, near: m.far, prompt: B.R.prompt?.()}; });
    log(`${n}: at the mark`, b);
    check(`${n}: the mark is on the grate and can be reached, four screws are left`, b.step === 'choice' && b.to === 'prison_grate' && /4 винта/.test(b.text ?? '') && b.near < 2.5 && /винт 1 из 4/.test(b.prompt?.[0] ?? '') && /винта/.test(b.task ?? ''), b);
    return b;
  };

  if (on('showers')) {
    const a = await jump('prison-caught');
    log('showers: after a first try', a);
    check('showers: the start stands in the cell with four screws to go', a.phase === 'held' && a.to === 'prison_grate' && /4 винта/.test(a.text ?? ''), a);
    const b = await ev(() => {
      const B = window.__jail;
      // Aside until the pump roars, then at the grate through the whole of it and on.
      B.corridor(); B.walk([[-33.3, -38.1], [-39, -38.1], [-41, -37]]);
      B.until(() => !B.S().pump.loud, 40, 'silence'); const aside = B.S().phase; B.until(() => B.S().pump.loud, 40, 'the pump');
      B.walk([[-42, -38.6], [-44.5, -39.1]]); B.look([-46, -7.3, -39.2]);
      B.until(() => B.S().pump.left_s < 3, 20, 'the end of the roar'); const warn = B.R.prompt?.(), free = B.S().phase;
      const t = B.until(() => B.S().phase === 'escort' || B.S().peek?.now, 20, 'he looks in'), look = B.R.prompt?.(), at = B.S().guards.find((q) => q.id === 'guard_corridor').pos;
      return {aside, free, warn, look, t, at};
    });
    log('showers: he looks in', b);
    check('showers: the visor says in time that he comes', /заглянет/.test(b.warn?.[1] ?? '') && b.free === 'held' && b.aside === 'held' && b.t > 2.5, b);
    await shot('showers-looks-in');
    const c = await caught(20);
    log('showers: caught', c);
    guide('showers', c);
    check('showers: a second capture costs no more time', c.left <= a.left, {before: a.left, after: c.left});
    await shot('showers-caught');
    // From the showers it is a few steps: he lets go before the cell's door.
    await home('showers', ['wash', 'corridor', 'cell']);
    await shot('showers-four-screws');
  }

  if (on('shaft')) {
    const a = await jump('prison-tunnel');
    check('shaft: the mark leads through the old working', a.step === 'tunnel' && a.to === 'haulage_door', a);
    const b = await ev(() => { const B = window.__jail; const t = B.until(() => B.S().section === 'cell', 320, 'the last breath'); B.go(1.5); return {t, tries: B.S().tries, left: B.S().left_s, screws: B.S().screws.length, open: B.S().grate.open, lever: B.S().lever.open, ...B.told(), frame: B.g.frame.id, at: B.g.body.pos.map((v) => +v.toFixed(1))}; });
    log('shaft: awake', b);
    check('shaft: who runs out of air wakes in the cell, held, three minutes more', b.phase === 'held' && b.frame === 'prison' && b.at[1] < -7 && b.tries === 1 && b.left > a.left - b.t + 170, {before: a.left, ...b});
    shut('shaft', {...b, card: false});
    check('shaft: the old lock that was opened stays open', b.lever, b);
    await shot('shaft-awake');
    await grate('shaft');
  }

  if (on('hall')) {
    const a = await jump('prison-office');
    check('hall: the mark is the card on the desk', a.to === 'office_desk' && a.step === 'tunnel', a);
    await ev(() => { const B = window.__jail; B.walk([[26, 4.4], [26, 27.4], [24.4, 28.8]], {tol: 0.3}); B.look([8, -11.6, 29.6]); });
    const c = await caught(80);
    log('hall: caught', c);
    guide('hall', c); shut('hall', c);
    check('hall: three minutes more, once', c.left > a.left + 60, {before: a.left, after: c.left});
    await shot('hall-caught');
    await home('hall');
    await shot('hall-grate');
  }

  if (on('office')) {
    await jump('prison-office');
    const a = await ev(() => { const B = window.__jail; B.walk([[24.6, 0.2]], {tol: 0.15}); const t = B.take('keycard'); B.go(0.4); return {t, card: B.S().card, ...B.told()}; });
    log('office: the card', a);
    check('office: with the card the mark goes on to the yard', a.card && a.to === 'hut_door', a);
    const c = await (async () => {
      await ev(() => { const B = window.__jail; B.walk([[26, 3], [26, 27.4], [24.4, 28.8]], {tol: 0.3, stop: () => B.S().alarm}); B.look([8, -11.6, 29.6]); B.until(() => B.S().alarm, 80, 'seen'); B.walk([[26, 26.6], [26, 5], [26, 2]], {tol: 0.4, run: true, stop: () => B.S().phase === 'escort'}); });
      return caught(40);
    })();
    log('office: caught', c);
    guide('office', c); shut('office', c);
    const d = await ev(() => { const B = window.__jail, f = B.g.frames.prison, t = (B.R.st.person.world ?? []).find((x) => x.kind === 'keycard'), p = t && f.toLocal(t.pos); return {card: p?.map((v) => +v.toFixed(1)) ?? null}; });
    check('office: the card lies on its desk again', d.card && Math.abs(d.card[1] + 2.6) < 0.6 && Math.hypot(d.card[0] - 24, d.card[2]) < 3, d);
    await shot('office-caught');
    await home('office');
  }

  if (on('yard')) {
    const a = await jump('prison-yard');
    await ev(() => { const B = window.__jail; B.walk([[22.4, -13.4], [13, -4]], {tol: 0.4, stop: () => B.S().alarm}); B.until(() => B.S().alarm, 40, 'the alarm'); });
    const c = await caught(60);
    log('yard: caught', c);
    guide('yard', c); shut('yard', c);
    await shot('yard-caught');
    const d = await ev(() => {
      const B = window.__jail, left = B.S().left_s;
      B.walk([[4, 4], [-6, 14], [-16, 24], [-16, 10]], {tol: 0.6, run: true, stop: () => B.S().phase === 'held'});
      const free = B.until(() => B.S().phase === 'held', 20, 'he shouts');
      return {free, left, visor: B.R.prompt?.(), ...B.told()};
    });
    log('yard: runs from the escort', d);
    const e = await caught(60);
    check('yard: who runs from the escort is caught again, no more minutes', e.left <= d.left, {before: d.left, after: e.left});
    guide('yard, the second time', e);
    await home('yard');
    void a;
  }

  if (on('road')) {
    const a = await jump('prison-chase');
    log('road: at the wheel', a);
    const b = await ev(() => {
      const B = window.__jail, V = B.R.vehicles;
      V.autoTo({place: 'stash', spot: 'park_1'}, {speed: 14, safe: false});
      B.until(() => B.S().phase === 'escaped' && B.S().chase?.cars.length, 60, 'the chase'); B.go(3);
      const run = B.told();
      V.autoStop();
      const t = B.until(() => B.S().chase?.stop, 90, 'they stop beside');
      return {run, t, ...B.told(), prompt: B.R.prompt?.()};
    });
    log('road: they stand beside', b);
    check('road: while they chase the mark is the stash', b.run.to === 'stash_registry' && /погони/.test(b.run.text ?? ''), b.run);
    check('road: the visor says how to give up', /Патруль рядом/.test(b.prompt?.[0] ?? ''), b);
    await shot('road-beside');
    const c = await ev(() => {
      const B = window.__jail, V = B.R.vehicles;
      V.leave(); B.go(2.5);
      const me = B.G.eyeWorld(), cars = B.S().chase.cars.map((id) => V.byId(id)).sort((p, q) => Math.hypot(...p.pos.map((v, i) => v - me[i])) - Math.hypot(...q.pos.map((v, i) => v - me[i])));
      const c = cars[0], seat = c.def.seats.findIndex((s, i) => i > 0), at = V.toSys(c, c.def.seats[seat].exit);
      B.walk([{sys: at}], {tol: 0.5});
      B.eyes(V.toSys(c, V.handle(c, seat)));
      const visor = B.R.prompt?.();
      B.key('KeyE'); B.go(2.5);
      if (!V.riding) B.stop(`not in their rover: ${JSON.stringify(visor)}`);
      const t = B.until(() => B.S().chase?.ride, 8, 'they drive');
      return {visor, seat: V.riding.seat, t, ...B.told()};
    });
    log('road: in their rover', c);
    check('road: on the way back the words and the mark say so', c.to === 'gate_yard' && /везут назад/i.test(c.text ?? ''), c);
    await shot('road-ride');
    const d = await ev(() => {
      const B = window.__jail, V = B.R.vehicles, c = V.riding.car, f = B.g.frames.prison;
      const t = B.until(() => { const p = f.toLocal(c.pos); return Math.abs(c.v) < 0.3 && p[2] < 40 && Math.abs(p[0]) < 50; }, 200, 'the yard');
      B.key('KeyY'); B.go(2.5);
      return {t, riding: !!V.riding, status: B.R.st.law?.status};
    });
    log('road: in the yard', d);
    const e = await caught(30);
    log('road: the officer of the gate', e);
    guide('road', e); shut('road', e);
    await home('road');
    const f = await ev(() => ({status: window.__jail.R.st.law?.status, patrol: window.__jail.R.st.law?.patrol?.state ?? null}));
    check('road: the law looks for nobody else meanwhile', f.status === 'prison' && !f.patrol, f);
  }

  if (on('stash')) {
    const a = await jump('prison-stash');
    check('stash: with the key the mark is the register', a.step === 'clean' && a.to === 'stash_registry' && a.phase === 'escaped', a);
    // Out through the lock without a full tank, as somebody lost would.
    const b = await ev(() => {
      const B = window.__jail, at = (x, z) => ({frame: 'stash', p: [x, 0, z]});
      B.walk([at(-5, -14), at(-2, -10.4), at(-2, -6.6), at(-2, 0), at(-2, 8)], {tol: 0.3});
      const t = B.until(() => B.g.frame.id !== 'stash' && Math.hypot(...B.g.frames.stash.toLocal(B.G.eyeWorld())) > 200, 400, 'the last breath');
      B.go(1.5);
      return {t, chip: B.has('chip'), frame: B.g.frame.id, ...B.told()};
    });
    log('stash: a death outside', b);
    check('stash: who dies there wakes free, not in the cell', b.phase === 'escaped' && b.frame !== 'prison', b);
    check('stash: the next step is still the register, by way of its key when it is lost', b.step === 'clean' && b.to === (b.chip ? 'stash_registry' : 'stash_box') && b.at !== null, b);
  }

  if (on('patrol')) {
    const a = await jump('prison-stash');
    log('patrol: at the stash', a);
    const b = await ev(() => {
      const B = window.__jail, {R, M, g} = B;
      const before = {tries: B.S().tries, hinted: B.S().hinted};
      // The body goes to where the garrison's posts see it; nothing else of the world changes.
      M.debug.jump('look-garrison-yard'); B.go(0.5);
      const t = B.until(() => ['order', 'arrest', 'call', 'search'].includes(R.st.law?.patrol?.state), 60, 'the patrol');
      const t2 = B.until(() => ['order', 'arrest'].includes(R.st.law?.patrol?.state), 200, 'the order');
      const said = R.prompt?.();
      M.input({KeyR: true}); B.go(1.8); M.input({KeyR: false}); B.go(0.3);
      return {before, t, t2, said, status: R.st.law?.status, toast: g.toast && [g.toast.a, g.toast.b]};
    });
    log('patrol: gives up', b);
    check('patrol: the law takes the fugitive a second time', b.status === 'arrest', b);
    await toTheGate({...bot, check: (n, ok, more) => (/^again: (the officer|led on foot|a real ride|out in the yard|the hands)/.test(n) ? check(n, ok, more) : ok)}, 'again');
    const c = await ev(() => { const B = window.__jail; return {tries: B.S().tries, screws: B.S().screws.length, hinted: B.S().hinted, lever: B.S().lever.open, chip: B.has('chip'), ...B.told()}; });
    log('patrol: a new term', c);
    check('patrol: a new term begins with the way after the guard; the hint is still known', c.phase === 'intake' && c.to === 'guide' && c.step === 'cell' && c.screws === 4 && c.hinted, c);
    await toTheCell({...bot, check: () => true}, 'again');
    await grate('patrol');
  }
});
/* eslint-enable no-undef */
