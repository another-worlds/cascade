// The law by a player's own hands (keys, eyes, feet; docs/plans/gameplay):
//   theft   from «Оранжереи»: the farm's rover is driven off before the
//           loader's eyes, he reports, the patrol comes by road, the driver
//           gives up, is cuffed, led to the car, rides to «Тишина» for real
//           and is handed over at its gate
//   foot    on foot: hands up with H, the same arrest
//   hush    out of the rover and to the witness in time: money, no record
//   desk    at the law's desk: one record paid, then the rest, the reputation
//   run     drives on when told to stop: shots at the wheels
//
// Usage: node tools/route-law.mjs BUILD_DIR OUT_DIR [--only=theft] [--shots=0]
// Out: OUT_DIR/route-law.json and pictures; exit code 1 when a check fails.
import {runBot} from './region-bot.mjs';

runBot('route-law', async ({opt, log, check, shot, ev}) => {
  const on = (n) => !opt.only || opt.only.split(',').includes(n);
  await ev(() => {
    const B = window.__bot, {M, R, g} = B;
    B.law = () => R.st.law;
    /** Run the world until `test()` is true; seconds it took, or null after `max`. */
    B.until = (test, max, each = null) => { let t = 0; while (!test()) { if (t >= max) return null; each?.(t); M.advance(0.1); t += 0.1; } return +t.toFixed(1); };
    B.lines = () => { R.game.updateDevices?.(0, true); const p = R.prompt(); return g.toast && g.t < g.toast.until ? [g.toast.a, g.toast.b] : p; };
    B.jumps0 = () => g.checks.world2Body;
    B.sitLook = (sys) => { // turn the head in a seat by the mouse
      for (let i = 0; i < 40; i++) {
        const {eye, dir} = R.eyeDir(), want = sys.map((v, k) => v - eye[k]), L = Math.hypot(...want), f = R.vehicles.frame, a = f.dirToLocal(dir), b = f.dirToLocal(want.map((v) => v / L));
        const ya = Math.atan2(-a[0], -a[2]), yb = Math.atan2(-b[0], -b[2]), pa = Math.asin(a[1]), pb = Math.asin(b[1]);
        let d = yb - ya; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        if (Math.abs(d) < 0.01 && Math.abs(pb - pa) < 0.01) break;
        M.input({dx: -d / 0.0022 * 0.5, dy: -(pb - pa) / 0.0022 * 0.5}); M.advance(1 / 60);
      }
    };
  });

  /** From the cuffs to the prison's gate: the same way after any arrest. */
  async function toTheGate(tag) {
    const a = await ev(() => {
      const B = window.__bot, {M, g, R} = B, w0 = B.jumps0();
      const t = B.until(() => B.law().patrol?.state === 'board', 60, () => { if (R.vehicles.riding && B.law().patrol?.officer?.act === 'out' && !g.anim) M.input({KeyY: true}); else M.input({KeyY: false}); });
      M.input({KeyY: false});
      return {t, status: B.law().status, sentence: B.law().sentence_s, mode: R.law.cast.mode, carried: (R.st.person?.belt ?? []).filter(Boolean).length, jumps: B.jumps0() - w0};
    });
    log(`${tag}: cuffed`, a);
    check(`${tag}: the officer walks up and cuffs`, a.t != null && a.mode === 'cuffed' && a.jumps === 0, a);
    await ev(() => { window.__bot.M.advance(1.2); });
    await shot(`${tag}-cuffed`);
    const b = await ev(() => {
      const B = window.__bot, {M, g, R} = B, w0 = B.jumps0(), e0 = B.G.eyeWorld();
      const t = B.until(() => R.vehicles.riding?.seat === 2 && !g.anim, 50);
      const e = B.G.eyeWorld();
      M.advance(0.5);
      const c = R.vehicles.riding?.car;
      return {t, walked: +Math.hypot(...e.map((v, i) => v - e0[i])).toFixed(1), car: c?.id, status: B.law().status, jumps: B.jumps0() - w0};
    });
    log(`${tag}: in the car`, b);
    check(`${tag}: led on foot to the rear door and seated`, b.t != null && b.status === 'transport' && b.jumps === 0, b);
    const no = await ev(() => { const B = window.__bot; B.key('KeyY'); return {riding: !!B.R.vehicles.riding, last: B.R.log.at(-1)}; });
    check(`${tag}: the door is locked on the way`, no.riding && no.last.kind === 'vehicle_leave' && !no.last.ok, no);
    await shot(`${tag}-ride`);
    const c = await ev(() => {
      const B = window.__bot, {M, R, g} = B, w0 = B.jumps0(), said = [];
      let far = 0, was = R.vehicles.riding.car.pos.slice(), top = 0, n0 = B.M.facts?.length;
      void n0;
      const t = B.until(() => B.law().status !== 'transport', 230, () => {
        const c = R.vehicles.riding?.car; if (!c) return;
        far += Math.hypot(...c.pos.map((v, i) => v - was[i])); was = c.pos.slice(); top = Math.max(top, Math.abs(c.v));
        const l = g.toast && g.t < g.toast.until ? g.toast.a : null;
        void l;
        const m = R.story.line?.name; void m;
      });
      void said;
      return {t, metres: Math.round(far), top: +top.toFixed(1), status: B.law().status, state: B.law().patrol?.state, jumps: B.jumps0() - w0};
    });
    log(`${tag}: the ride`, c);
    check(`${tag}: a real ride by road to the prison`, c.t != null && c.t < 200 && c.metres > 200 && c.status === 'prison' && c.jumps === 0, c);
    const d = await ev(() => {
      const B = window.__bot, {M, R, g} = B, w0 = B.jumps0();
      const t = B.until(() => !R.vehicles.riding && !g.anim, 9);
      M.advance(1);
      return {t, frame: g.frame.id, at: g.body.pos.map((v) => +v.toFixed(1)), prison: R.st.prison?.phase, left: Math.round(R.st.prison?.left_s ?? 0), jumps: B.jumps0() - w0, mode: R.law.cast.mode};
    });
    log(`${tag}: at the gate`, d);
    check(`${tag}: out at the gate, the prison takes over`, d.t != null && d.prison === 'intake' && d.jumps === 0 && !d.mode, d);
    await shot(`${tag}-gate`);
  }

  if (on('theft')) {
    const a = await ev(() => {
      const B = window.__bot, {R} = B;
      B.jump('story-prison');
      const lines = B.lines();
      return {lines, status: B.law().status};
    });
    log('at the farm', a);
    check('the farm\'s rover is one key away', /за руль/.test(a.lines?.[0] ?? ''), a);
    await shot('farm');
    const b = await ev(() => {
      const B = window.__bot, {M, R, g} = B;
      B.key('KeyE'); M.advance(1.6);
      const t = B.until(() => B.law().report, 6);
      return {t, riding: R.vehicles.riding?.id, seat: R.vehicles.riding?.seat, report: B.law().report, lines: B.lines(), calls: [...R.law.cast.calls.keys()], g: !!g.anim};
    });
    log('the theft is seen', b);
    check('the loader sees it and reports', b.riding === 'v_farm1' && b.report?.witness === 'Бен Ортега' && b.calls.includes('farm_loader'), b);
    await ev(() => { const B = window.__bot, q = B.law().report; B.sitLook(q.pos); B.M.input({Mouse2: true}); B.M.advance(0.7); });
    await shot('witness-from-the-seat');
    const c = await ev(() => {
      const B = window.__bot, {M, R} = B;
      M.input({Mouse2: false});
      const t = B.until(() => B.law().crimes.length, 16);
      M.advance(0.3);
      const l = B.law();
      return {t, crime: l.crimes[0], level: l.level, status: l.status, patrol: l.patrol, rep: l.rep.kupol, story: R.st.story?.list?.find((s) => s.id === 'prison')?.steps?.map((s) => [s.id, s.done])};
    });
    log('written down', c);
    check('a report becomes a record of the second level', c.crime?.kind === 'car_theft' && c.level === 2 && c.status === 'wanted' && c.rep < 0, c);
    check('the patrol sets off', c.patrol?.state === 'call' && c.patrol.eta_s > 5, c.patrol);
    await ev(() => { window.__bot.M.advance(0.4); });
    await shot('recorded');
    const d = await ev(() => {
      const B = window.__bot, {M, R} = B, t = B.until(() => ['order', 'arrest'].includes(B.law().patrol?.state), 170);
      M.advance(0.5);
      const c = R.vehicles.byId(B.law().patrol.cars[0]);
      B.sitLook(R.vehicles.toSys(c, [0, 1.2, 0])); M.advance(0.4);
      return {t, state: B.law().patrol?.state, dist: B.law().patrol?.dist, siren: !!(c.flags & 64), lines: B.lines()};
    });
    log('the order', d);
    check('the patrol comes by road with the siren and orders to stop', d.t != null && d.siren && /остановите|стойте|вас видит|Не двигайтесь/i.test(d.lines?.[0] ?? ''), d);
    await shot('order');
    const e = await ev(() => {
      const B = window.__bot, {M} = B;
      M.input({KeyR: true}); M.advance(1.7); M.input({KeyR: false}); M.advance(0.3);
      return {status: B.law().status, last: B.R.log.filter((x) => x.kind === 'law_surrender').at(-1)};
    });
    check('R held at the wheel gives up', e.status === 'arrest' && e.last?.ok, e);
    await toTheGate('theft');
  }

  if (on('foot')) {
    const a = await ev(() => { const B = window.__bot, {M} = B; const r = B.jump('law-arrest'); const t = B.until(() => B.law().patrol?.yield, 30); M.advance(0.3); return {r: r?.frame, t, lines: B.lines(), state: B.law().patrol?.state}; });
    log('the patrol is near', a);
    check('the patrol sees a person on foot', a.t != null, a);
    const b = await ev(() => {
      const B = window.__bot, {M, R} = B;
      M.input({KeyH: true}); M.advance(1.0);
      return {mode: R.law.cast.mode, lines: B.lines()};
    });
    check('H lifts both hands', b.mode === 'up', b);
    await shot('hands-up');
    const c = await ev(() => { const B = window.__bot, {M, R} = B; M.advance(0.8); M.input({KeyH: false}); M.advance(0.3); const t = B.until(() => B.law().patrol?.officer, 30); M.advance(1.5); const o = B.law().patrol?.officer; if (o?.pos) B.look([o.pos[0], o.pos[1], o.pos[2]].map((v, i) => v + (R.geo.axes(...R.geo.xz(o.pos))[1][i]) * 1.4)); return {status: B.law().status, t, officer: o}; });
    log('surrendered', c);
    check('H held gives up', c.status === 'arrest' && !!c.officer, c);
    await shot('officer');
    await toTheGate('foot');
  }

  if (on('hush')) {
    const a = await ev(() => {
      const B = window.__bot, {M, R, g} = B;
      B.jump('story-prison');
      const w0 = R.wallet();
      B.key('KeyE'); M.advance(1.6);
      const t = B.until(() => B.law().report, 6);
      B.key('KeyY'); M.advance(1.4);
      // Run to him: his own frame, one straight line across the yard.
      const q = B.law().report, f = g.frames.farm, me = f.toLocal(B.G.eyeWorld()), p = f.toLocal(q.pos), L = Math.hypot(p[0] - me[0], p[2] - me[2]), k = (L - 1.9) / L;
      B.walk([[me[0] + (p[0] - me[0]) * k, me[2] + (p[2] - me[2]) * k]], {run: true, tol: 0.4, max: 14});
      B.look(B.law().report?.pos ?? q.pos);
      return {t, left: B.law().report?.left_s, price: B.law().report?.price, lines: B.lines(), w0};
    });
    log('at the witness', a);
    check('the witness can be reached before the report is through', a.left > 0 && /заплатить/.test(a.lines?.[0] ?? ''), a);
    await shot('hush');
    const b = await ev(() => { const B = window.__bot, {M, R} = B; B.key('KeyE', 0.15); M.advance(0.5); const w = R.wallet(); M.advance(14); return {wallet: w, crimes: B.law().crimes.length, status: B.law().status, said: B.law().said}; });
    log('paid', b);
    check('money buys silence, no record', b.wallet === a.w0 - a.price && b.crimes === 0 && b.status === 'free', b);
  }

  if (on('desk')) {
    const a = await ev(() => { const B = window.__bot, {M, R} = B; const r = B.jump('law-records'); M.advance(0.4); return {r, wallet: R.wallet(), buttons: R.screens.buttons(r.result.terminal), desk: r.result.terminal, crimes: B.law().crimes.map((c) => c.id)}; });
    log('at the desk', a);
    check('two records wait at the desk', a.crimes.length === 2 && a.buttons.some((b) => b.startsWith('Оплатить всё')), a);
    await shot('desk');
    const b = await ev((desk) => {
      const B = window.__bot, {M, R} = B, id = B.law().crimes[0].id;
      B.look(R.screens.pointOf(desk, `pay:${id}`)); B.key('KeyE'); M.advance(0.3);
      const one = {wallet: R.wallet(), status: B.law().crimes.find((c) => c.id === id).status};
      return {one, id};
    }, a.desk);
    await shot('desk-one-paid');
    const c = await ev((desk) => {
      const B = window.__bot, {M, R} = B;
      B.look(R.screens.pointOf(desk, 'pay:all')); B.key('KeyE'); M.advance(0.3);
      return {wallet: R.wallet(), open: B.law().crimes.filter((c) => !c.closed).length, level: B.law().level};
    }, a.desk);
    log('paid at the desk', {b, c});
    check('one record paid, then the rest', b.one.wallet === a.wallet - 48 && b.one.status === 'paid' && c.wallet === a.wallet - 128 && c.open === 0 && c.level === 0, {b, c});
    await ev((desk) => { const B = window.__bot, {M, R} = B; B.look(R.screens.pointOf(desk, 'tab:rep')); B.key('KeyE'); M.advance(5); }, a.desk);
    await shot('reputation');
  }

  if (on('run')) {
    const a = await ev(() => {
      const B = window.__bot, {M, R, g} = B;
      B.jump('story-prison');
      B.key('KeyE'); M.advance(1.6);
      B.until(() => B.law().patrol?.state === 'call', 25);
      const t = B.until(() => B.law().patrol?.state === 'order', 170);
      // Away past them over the open ground, by the keys: W held, A and D to the next point.
      const way = [[-2203, 1236], [-2150, 1220], [-1900, 1222], [-1400, 1232], [-900, 1240]];
      B.flee = () => {
        const c = R.vehicles.riding?.car; if (!c) return M.input({KeyW: false, KeyA: false, KeyD: false});
        const me = R.geo.xz(c.pos), f = R.vehicles.toSys(c, [0, 0, -10]), h = R.geo.xz(f);
        while (way.length > 1 && Math.hypot(way[0][0] - me[0], way[0][1] - me[1]) < 16) way.shift();
        let a = Math.atan2(way[0][0] - me[0], me[1] - way[0][1]) - Math.atan2(h[0] - me[0], me[1] - h[1]);
        while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
        M.input({KeyW: Math.abs(a) < 0.5 || c.v < 6, KeyD: a > 0.06, KeyA: a < -0.06});
      };
      const c = B.until(() => B.law().patrol?.state === 'chase', 40, B.flee);
      const s0 = R.vehicles.riding?.car, w0 = s0 ? {...R.vehicles.st(s0.id).parts} : null;
      const s = B.until(() => { const c = R.vehicles.riding?.car; return !c || Object.entries(R.vehicles.st(c.id).parts).some(([k, v]) => k.startsWith('wheel') && v < 70); }, 60, B.flee);
      return {t, c, s, crimes: B.law().crimes.map((x) => x.kind), w0, parts: R.vehicles.riding ? R.vehicles.st(R.vehicles.riding.id).parts : null, lines: B.lines(), v: R.vehicles.riding?.car.v, dist: B.law().patrol?.dist, g: g.frame.id};
    });
    log('drives on', a);
    check('who drives on is written down and shot at the wheels', a.c != null && a.crimes.includes('resist') && a.s != null && !!a.parts, a);
    // A look back over the shoulder.
    await ev(() => { const B = window.__bot, {M, R} = B, c = R.vehicles.byId(B.law().patrol.cars[0]); B.sitLook(R.vehicles.toSys(c, [0, 1.4, 0])); M.advance(0.1); });
    await shot('chase');
    const b = await ev(() => {
      const B = window.__bot, {M, R} = B;
      const t = B.until(() => !R.vehicles.riding || B.law().status !== 'wanted', 150, B.flee);
      M.input({KeyW: false, KeyA: false, KeyD: false});
      return {t, status: B.law().status, parts: R.vehicles.riding ? R.vehicles.st(R.vehicles.riding.id).parts : null, v: R.vehicles.riding?.car.v, lines: B.lines()};
    });
    log('the end of the run', b);
    check('they stop the car: wheels, then the motor', b.t != null && b.status === 'arrest', b);
  }
});
