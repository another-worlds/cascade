// The first half of the story «Тишина» by a player's own hands, for every bot
// that needs it (route-law.mjs, story-prison.mjs): the farm's rover is driven
// off before the loader's eyes → he reports → the patrol comes by road → the
// driver gives up → cuffs → the rear seat → the ride → the prison's yard →
// after the guard through the intake → the cell. One page, one world.
//
//   import {storyToCell} from './law-way.mjs';
//   await storyToCell({ev: (f, a) => page.evaluate(f, a), log, check, shot});
//   … the player stands in the cell, `R.st.prison.phase` is 'held'
//
// `log(name, data)`, `check(what, ok, more)`, `shot(name)` belong to the bot;
// `sound(name, seconds, voices)` (region-bot.mjs) may be there too.
// In the page everything lives in `window.__law`; `window.__bot` is not touched.

/* eslint-disable no-undef */
/** In the page: the body, the eyes, the keys, the head in a seat. */
function install() {
  if (window.__law) return;
  const M = window.__mvp, G = M.game, g = G.g, R = M.region;
  const W = window.__law = {
    M, G, g, R,
    law: () => R.st.law,
    prison: () => R.st.prison ?? {},
    jumps: () => g.checks.world2Body,
    /** The world goes on for `s` seconds; doors move although nothing is drawn. */
    go: (s) => { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place(c.eye, c.q, G.ship, g.t); } },
    /** Some frames as the live loop draws them: the arms move only there. */
    live: (n = 30) => { for (let i = 0; i < n; i++) M.liveFrame(1 / 60); },
    /** What the player sees of their own arms now. */
    arms: () => { const r = R.hands.rig; return {right: r.R.mesh.visible, left: r.L.mesh.visible, clip: r.cur?.clip ?? null, band: !!R.devices.wrist.peeking}; },
    /** Go on until `test()` holds: the seconds it took, or null after `max`. */
    until: (test, max, each = null) => { let t = 0; while (!test()) { if (t >= max) return null; each?.(t); W.go(0.1); t += 0.1; } return +t.toFixed(1); },
    key: (code, hold = 0.1) => { M.input({[code]: true}); W.go(hold); M.input({[code]: false}); W.go(0.08); },
    /** The two lines on the visor now. */
    lines: () => { G.updateDevices?.(0, true); return g.toast && g.t < g.toast.until ? [g.toast.a, g.toast.b] : R.prompt(); },
    /** The eyes on a point `h` metres over somebody's feet. */
    look: (p, h = 0) => { const up = R.geo.axes(...R.geo.xz(p))[1], q = p.map((v, i) => v + up[i] * h); M.lookAt(q); W.go(0.05); M.lookAt(q); W.go(0.05); },
    /** Turn the head in a seat by the mouse. */
    sitLook: (sys) => {
      for (let i = 0; i < 40; i++) {
        const {eye, dir} = R.eyeDir(), want = sys.map((v, k) => v - eye[k]), L = Math.hypot(...want), f = R.vehicles.frame, a = f.dirToLocal(dir), b = f.dirToLocal(want.map((v) => v / L));
        const ya = Math.atan2(-a[0], -a[2]), yb = Math.atan2(-b[0], -b[2]), pa = Math.asin(a[1]), pb = Math.asin(b[1]);
        let d = yb - ya; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        if (Math.abs(d) < 0.01 && Math.abs(pb - pa) < 0.01) break;
        M.input({dx: -d / 0.0022 * 0.5, dy: -(pb - pa) / 0.0022 * 0.5}); M.advance(1 / 60);
      }
    },
    /** The steps of the story: [[id, done]…] and the one asked for now. */
    story: () => { R.refresh(); const s = R.st.story?.list?.find((x) => x.id === 'prison'); return s ? {status: s.status, now: s.steps.find((x) => x.now)?.id ?? null, done: s.steps.filter((x) => x.done).map((x) => x.id)} : null; },
  };
}

/** The same bot, but before a picture the arms come to where they are now. */
const live = (bot) => ({...bot, shot: async (name) => { await bot.ev(() => { window.__law.live(); }); await bot.shot(name); }});

/** From «Оранжереи» to the record: the rover is taken before the loader's eyes. */
export async function crime(bot, tag = 'story') {
  const {ev, log, check, shot} = live(bot);
  await ev(install);
  // What the first look says, then the door's own words.
  const first = await ev(() => { const W = window.__law; W.go(0.3); return {lines: W.lines(), status: W.law().status, story: W.story(), frame: W.g.frame.id}; });
  log(`${tag}: the first look`, first);
  check('the first look says what to do and who asks', /вездеход/.test(first.lines?.join(' ') ?? '') && first.status === 'free', first);
  await shot('first-look');
  const a = await ev(() => { const W = window.__law, t = W.until(() => /угнать/.test(W.lines()?.[0] ?? ''), 9); return {t, lines: W.lines(), door: W.R.vehicles.riding}; });
  log(`${tag}: at the door`, a);
  check('the farm\'s rover is one key away and the door names the crime', a.t != null && /Тишина/.test(a.lines?.[1] ?? ''), a);
  await shot('farm');
  const b = await ev(() => {
    const W = window.__law, {R, g} = W;
    W.key('KeyE'); W.go(1.6);
    const t = W.until(() => W.law().report, 6);
    return {t, riding: R.vehicles.riding?.id, seat: R.vehicles.riding?.seat, report: W.law().report, lines: W.lines(), calls: [...R.law.cast.calls.keys()], g: !!g.anim};
  });
  log(`${tag}: the theft is seen`, b);
  check('the loader sees it and reports', b.riding === 'v_farm1' && b.report?.witness === 'Бен Ортега' && b.calls.includes('farm_loader'), b);
  await ev(() => { const W = window.__law, q = W.law().report; W.sitLook(q.pos); W.M.input({Mouse2: true}); W.go(0.7); });
  await shot('witness-from-the-seat');
  const c = await ev(() => {
    const W = window.__law, {M} = W;
    M.input({Mouse2: false});
    const t = W.until(() => W.law().crimes.length, 16);
    W.go(0.3);
    const l = W.law();
    return {t, crime: l.crimes[0], level: l.level, status: l.status, patrol: l.patrol, rep: l.rep.kupol, story: W.story(), lines: W.lines()};
  });
  log(`${tag}: written down`, c);
  check('a report becomes a record of the second level', c.crime?.kind === 'car_theft' && c.level === 2 && c.status === 'wanted' && c.rep < 0, c);
  check('the story goes on from the record', c.story?.done.includes('crime') && c.story.now === 'arrest', c.story);
  check('the patrol sets off', c.patrol?.state === 'call' && c.patrol.eta_s > 5, c.patrol);
  await ev(() => { window.__law.go(0.4); });
  await shot('recorded');
}

/** Wait at the wheel for the patrol and give up with R. */
export async function giveUp(bot, tag = 'story') {
  const {ev, log, check, shot, sound} = live(bot);
  const d = await ev(() => {
    const W = window.__law, {R} = W, t = W.until(() => ['order', 'arrest'].includes(W.law().patrol?.state), 170);
    W.go(0.5);
    const c = R.vehicles.byId(W.law().patrol.cars[0]);
    W.sitLook(R.vehicles.toSys(c, [0, 1.2, 0])); W.go(0.4);
    return {t, state: W.law().patrol?.state, dist: W.law().patrol?.dist, siren: !!(c.flags & 64), lines: W.lines()};
  });
  log(`${tag}: the order`, d);
  check('the patrol comes by road with the siren and orders to stop', d.t != null && d.siren && /остановите|стойте|вас видит|Не двигайтесь/i.test(d.lines?.[0] ?? ''), d);
  await shot('order');
  const e = await ev(() => {
    const W = window.__law, {M} = W;
    M.input({KeyR: true}); W.go(1.7); M.input({KeyR: false}); W.go(0.3);
    return {status: W.law().status, last: W.R.log.filter((x) => x.kind === 'law_surrender').at(-1)};
  });
  check('R held at the wheel gives up', e.status === 'arrest' && e.last?.ok, e);
  await sound?.('of the patrol', 1.2, ['law_siren']);
}

/** From the arrest to the prison's yard: the same way after any arrest. */
export async function toTheGate(bot, tag = 'story') {
  const {ev, log, check, shot} = live(bot);
  await ev(install);
  // The sergeant gets out and comes nearer.
  await ev(() => {
    const W = window.__law, {M, g, R} = W, o = () => W.law().patrol?.officer;
    const out = () => { M.input({KeyY: !!R.vehicles.riding && o()?.act === 'out' && !g.anim}); };
    W.until(() => o()?.pos && !R.vehicles.riding && !g.anim, 40, out);
    M.input({KeyY: false});
    if (o()?.pos) W.look(o().pos, 1.35);
  });
  await shot(`${tag}-officer`);
  const a = await ev(() => {
    const W = window.__law, {M, g, R} = W, w0 = W.jumps();
    const t = W.until(() => W.law().patrol?.state === 'board', 60, () => { if (R.vehicles.riding && W.law().patrol?.officer?.act === 'out' && !g.anim) M.input({KeyY: true}); else M.input({KeyY: false}); });
    M.input({KeyY: false});
    return {t, status: W.law().status, sentence: W.law().sentence_s, mode: R.law.cast.mode, story: W.story()?.done, jumps: W.jumps() - w0};
  });
  log(`${tag}: cuffed`, a);
  check(`${tag}: the officer walks up and cuffs`, a.t != null && a.mode === 'cuffed' && a.jumps === 0, a);
  await ev(() => { window.__law.go(1.2); });
  await shot(`${tag}-cuffed`);
  await ev(() => { const W = window.__law; W.go(1.6); if (W.law().patrol?.door) W.look(W.law().patrol.door, 0.2); });
  await shot(`${tag}-led`);
  const b = await ev(() => {
    const W = window.__law, {g, R} = W, w0 = W.jumps(), e0 = W.G.eyeWorld();
    const t = W.until(() => R.vehicles.riding?.seat === 2 && !g.anim, 50);
    const e = W.G.eyeWorld();
    W.go(0.5);
    return {t, walked: +Math.hypot(...e.map((v, i) => v - e0[i])).toFixed(1), car: R.vehicles.riding?.car?.id, status: W.law().status, jumps: W.jumps() - w0};
  });
  log(`${tag}: in the car`, b);
  check(`${tag}: led on foot to the rear door and seated`, b.t != null && b.status === 'transport' && b.jumps === 0, b);
  const no = await ev(() => { const W = window.__law; W.key('KeyY'); return {riding: !!W.R.vehicles.riding, last: W.R.log.at(-1)}; });
  check(`${tag}: the door is locked on the way`, no.riding && no.last.kind === 'vehicle_leave' && !no.last.ok, no);
  await shot(`${tag}-ride`);
  await ev(() => {
    const W = window.__law, {R} = W;
    Object.assign(W, {w0: W.jumps(), far: 0, was: R.vehicles.riding.car.pos.slice(), top: 0, t: 0});
    W.ride = (test, max) => { const t = W.until(() => W.law().status !== 'transport' || test(), max, () => {
      const c = R.vehicles.riding?.car; if (!c) return;
      W.far += Math.hypot(...c.pos.map((v, i) => v - W.was[i])); W.was = c.pos.slice(); W.top = Math.max(W.top, Math.abs(c.v));
    }); W.t += t ?? max; return t; };
    // The sergeant says what for and how long.
    W.ride(() => W.M.visorLines?.()?.[0]?.startsWith?.('Сержант'), 30); W.ride(() => false, 1.5);
  });
  await shot(`${tag}-ride-word`);
  // Out of the side window, then ahead to the gate.
  await ev(() => { const W = window.__law; W.ride(() => false, 12); const c = W.R.vehicles.riding.car; W.sitLook(W.R.vehicles.toSys(c, [30, 0.6, -14])); });
  await shot(`${tag}-window`);
  await ev(() => { const W = window.__law; W.ride(() => W.law().patrol?.way_left_m < 105, 230); const c = W.R.vehicles.riding?.car; if (c) W.sitLook(W.R.vehicles.toSys(c, [0, 1.6, -30])); });
  await shot(`${tag}-gate`);
  const c = await ev(() => {
    const W = window.__law;
    W.ride(() => false, 230);
    return {t: +W.t.toFixed(1), metres: Math.round(W.far), top: +W.top.toFixed(1), status: W.law().status, state: W.law().patrol?.state, jumps: W.jumps() - W.w0};
  });
  log(`${tag}: the ride`, c);
  check(`${tag}: a real ride by road to the prison`, c.t != null && c.t < 200 && c.metres > 200 && c.status === 'prison' && c.jumps === 0, c);
  const d = await ev(() => {
    const W = window.__law, {R, g} = W, w0 = W.jumps();
    const t = W.until(() => !R.vehicles.riding && !g.anim, 9);
    W.go(0.6); W.live(60);
    // The guard who takes over stands in the first look out of the car.
    const q = W.prison().guards?.find((x) => x.id === W.prison().guide), {eye, dir} = R.eyeDir(), to = q && g.frames.prison.toSys([q.pos[0], q.pos[1] + 1.5, q.pos[2]]).map((v, i) => v - eye[i]), L = to && Math.hypot(...to);
    return {t, frame: g.frame.id, at: g.body.pos.map((v) => +v.toFixed(1)), prison: W.prison().phase, left: Math.round(W.prison().left_s ?? 0), jumps: W.jumps() - w0, mode: R.law.cast.mode, arms: W.arms(), guard: to && {d: +L.toFixed(1), off: Math.round(Math.acos(Math.min(1, to.reduce((s, v, i) => s + v * dir[i], 0) / L)) * 57.3)}, story: W.story()?.done, lines: W.lines()};
  });
  log(`${tag}: in the yard`, d);
  check(`${tag}: out in the yard, the prison takes over`, d.t != null && d.prison === 'intake' && d.jumps === 0 && !d.mode, d);
  check(`${tag}: the hands are free again and the guard is in view`, !d.arms.left && !d.arms.right && d.guard?.off < 40, {arms: d.arms, guard: d.guard});
  await shot(`${tag}-yard`);
}

/** After the guard, in his own steps, through the intake to the cell. */
export async function toTheCell(bot, tag = 'story') {
  const {ev, log, check, shot} = live(bot);
  await ev(install);
  const a = await ev(() => {
    const W = window.__law, {M, g} = W, S = W.prison, w0 = W.jumps(), t0 = g.t, trail = [], gaps = [];
    const guide = () => S().guards?.find((x) => x.id === S().guide);
    let i = 0, on = false;
    while (S().phase !== 'held' && g.t - t0 < 260) {
      const q = guide(), b = g.body.pos;
      if (q && g.frame.id === 'prison') {
        const l = trail.at(-1), gap = Math.hypot(q.pos[0] - b[0], q.pos[2] - b[2]);
        gaps.push(gap);
        // Beside him it stands; then it goes on by all his steps, never straight to him: a rail may be between them.
        // In a chamber he waits by the far door: the visor calls one in (region/locks.mjs).
        const by = W.lines().some((x) => /войдите в шлюз/i.test(x)) ? 1.6 : 3.4;
        if (gap < by && on) { if (!M.autopilot.done) i--; M.autopilot.stop(); on = false; }
        if (!l || Math.hypot(q.pos[0] - l[0], q.pos[2] - l[1]) > 0.6) trail.push([q.pos[0], q.pos[2]]);
        for (let k = trail.length - 1; k > i; k--) if (Math.hypot(trail[k][0] - b[0], trail[k][1] - b[2]) < 0.6) { i = k; break; }
        if (gap > by + 0.2 && i < trail.length && (!on || M.autopilot.done)) { M.autopilot.walk([trail[i++]], {tol: 0.35}); on = true; }
      }
      W.go(0.1);
    }
    M.autopilot.stop();
    W.go(0.5);
    return {t: +(g.t - t0).toFixed(1), farthest: +Math.max(0, ...gaps.slice(20)).toFixed(1), frame: g.frame.id, at: g.body.pos.map((v) => +v.toFixed(1)), section: S().section, phase: S().phase, left_s: Math.round(S().left_s ?? 0), jumps: W.jumps() - w0, story: W.story(), lines: W.lines()};
  });
  log(`${tag}: in the cell`, a);
  check(`${tag}: after the guard to the cell`, a.phase === 'held' && a.jumps === 0, a);
  await shot(`${tag}-cell`);
  return a;
}

/** Open the story as a player does, by its card on the start screen. */
export async function openStory({ev, log, check, shot}) {
  await ev(install);
  await ev(() => { __mvp.start.open(true); });
  await shot('start-screen');
  const a = await ev(() => {
    const M = window.__mvp, W = window.__law, picked = M.start.pick('prison');
    W.go(0.6); W.R.refresh();
    return {picked, shown: M.start.shown, frame: W.g.frame.id, story: W.story(), lines: W.lines(), visor: M.visorLines?.()};
  });
  log('the card «Тишина»', a);
  check('the card of the start screen begins the story at its first step', a.picked && !a.shown && a.story?.status === 'active' && a.story.now === 'crime', a);
  return a;
}

/** The whole way in one page: from the start screen's card (or the debugger's start) to the cell. */
export async function storyToCell(bot, {from = 'start'} = {}) {
  if (from === 'start') await openStory(bot);
  await crime(bot);
  await giveUp(bot);
  await toTheGate(bot);
  const end = await toTheCell(bot);
  bot.check('the steps crime, arrest and cell are done', ['crime', 'arrest', 'cell'].every((s) => end.story?.done.includes(s)) && end.story.now === 'choice', end.story);
  return end;
}
/* eslint-enable no-undef */
