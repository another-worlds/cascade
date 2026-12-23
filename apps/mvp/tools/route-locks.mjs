// The bot of the chambers and of the curtains of air (ADR 0088, src/region/locks.mjs).
// It walks through every chamber of the moon both ways with nothing but its
// feet: never two leaves open, the door ahead opens on a level pressure, the
// breath goes over to the suit and back, nobody stays shut in, and it takes
// seconds. Then the hand: the panel calls the chamber, turns it round, the
// lever opens it at once and the air is gone. Then the curtains: the gate of a
// hangar, the outpost's door, on foot; the air stays behind them.
//
// Usage: node tools/route-locks.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=all,hand,town,curtains]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installLocks() {
  const B = window.__bot, {M, G, g, R} = B, L = R.locks, start = L.jumps.find((j) => j.id === 'lock_in');
  const W = {two: [], early: [], tones: new Set(), p: [], said: new Set(), sfx: new Set()};
  Object.assign(B, {
    L, W,
    stand: (place, feet, look) => { start.at = () => ({place, x: feet[0], z: feet[2], look, hint: feet[1]}); B.jump('lock_in'); B.wait(0.3); g.toast = null; },
    /** A point of the chamber's floor `m` metres outside of its door `i`. */
    at: (c, i, m) => { const q = c.def.doors[i], p = [0, c.def.min[1], 0]; p[c.n] = c.plane[i] + c.out[i] * m; p[c.u] = (q.min[c.u] + q.max[c.u]) / 2; return p; },
    breath: () => R.st.person.breathing,
    /** What must hold at every moment; called after every small step. */
    watch: (c) => {
      const k = c.doors.map((d) => d.k), s = R.st.locks.find((x) => x.place === c.place && x.id === c.def.id);
      if (k[0] > 0.02 && k[1] > 0.02) W.two.push([c.key, ...k]);
      if (s && s.k[0] > 0 && s.k[1] > 0) W.two.push([c.key, 'core', ...s.k]);
      // The page's leaf comes to its stop a frame after the core's.
      for (const i of [0, 1]) if (k[i] > 0.08 && c.dump == null && Math.abs(c.p - (i ? 0 : 1)) > 0.08) W.early.push([c.key, i, k[i], c.p]);
      for (const d of c.doors) if (d.tone != null) W.tones.add(d.tone);
      for (const l of M.visorLines()) if (/Шлюз/.test(l)) W.said.add(l.replace(/\d+/g, 'N'));
      W.p.push(c.p);
    },
    /** Walks to a point of the place's floor, watching the chamber. Returns {t, stood}. */
    through: (c, pts, run = false, max = 40) => {
      const f = c.f.id, t0 = g.t;
      let stood = 0, was = g.body.pos.slice();
      M.autopilot.walk(pts.map((p) => ({frame: f, p})), {tol: 0.25, run, timeout: 120});
      while (!M.autopilot.done && g.t - t0 < max) {
        B.wait(0.05); B.watch(c);
        const p = g.body.pos; if (Math.hypot(p[0] - was[0], p[2] - was[2]) < 0.01) stood += 0.05; was = p.slice();
      }
      const why = M.autopilot.status()?.failed;
      return {ok: M.autopilot.done && !why, why: why ?? null, t: +(g.t - t0).toFixed(1), stood: +stood.toFixed(1), at: g.body.pos.map((v) => +v.toFixed(2)), breath: B.breath()};
    },
    /** The way through a chamber from door `i` to the other one; the town's has crates in it. */
    way: (c, i) => {
      if (c.place !== 'settlement') return [B.at(c, i, 0.6), B.at(c, 1 - i, -0.9), B.at(c, 1 - i, 0.6), B.at(c, 1 - i, 2.2)];
      const w = [[0.6, 0, 444], [1.4, 0, 441.3], [1.4, 0, 437], [1.4, 0, 430.6], [1.4, 0, 428]];
      return i ? w : w.reverse();
    },
  });
}

await runBot('route-locks', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installLocks);

  if (part('all')) {
    const keys = await ev(() => __bot.L.chambers.map((c) => c.key));
    check('sixteen chambers stand on the moon', keys.length === 16, keys);
    const rows = [];
    for (const key of keys) {
      const r = await ev((key) => {
        const B = __bot, c = B.L.of(key), feet = c.place === 'settlement' ? [0.4, 0, 446.5] : B.at(c, 1, 4), n0 = B.W.two.length + B.W.early.length;
        B.stand(c.place, feet, c.f.toSys ? B.at(c, 1, 0).map((v, i) => v + (i === 1 ? 1.5 : 0)) : null);
        if (B.g.frame.id !== c.place) return {key, bad: `stands in ${B.g.frame.id}`};
        const out0 = B.breath(), a = B.through(c, B.way(c, 1), true), mid = a.breath;
        // A look round inside, then back out.
        B.wait(1); const b = B.through(c, B.way(c, 0));
        return {key, s: +c.def.vol.toFixed(0), in_: a, out: b, breath: [out0, mid, b.breath], bad: !a.ok ? `in: ${a.why}` : !b.ok ? `out: ${b.why}` : B.W.two.length + B.W.early.length > n0 ? 'a door opened too early' : null};
      }, key);
      rows.push(r); log(`chamber ${key}`, r);
    }
    check('through every chamber and back on foot', rows.every((r) => !r.bad), rows.filter((r) => r.bad));
    check('outside from the suit, inside the air of the rooms', rows.every((r) => r.breath?.join() === 'suit,room,suit'), rows.map((r) => [r.key, r.breath]));
    check('one stands no longer than a cycle and a bit', rows.every((r) => (r.in_?.stood ?? 99) < 7.6 && (r.out?.stood ?? 99) < 13), rows.map((r) => [r.key, r.in_?.stood, r.out?.stood]));
    const w = await ev(() => ({two: __bot.W.two.slice(0, 4), early: __bot.W.early.slice(0, 4), tones: [...__bot.W.tones].sort(), said: [...__bot.W.said], low: Math.min(...__bot.W.p), high: Math.max(...__bot.W.p)}));
    check('never two leaves open, none before its pressure', !w.two.length && !w.early.length, w);
    check('the lamps went red, green, amber and dark between', w.tones.join() === '0,1,2,3', w.tones);
    check('the visor says it while one waits', w.said.some((l) => /наддув/.test(l)) && w.said.some((l) => /откачка/.test(l)), w.said);
    check('the air went out to nothing and came back', w.low === 0 && w.high === 1, [w.low, w.high]);
  }

  if (part('hand')) {
    const r = await ev(() => {
      const B = __bot, {L, G, g, R, M} = B, c = L.of('hub/lobby_lock'), out = {};
      const look = (p) => { B.look(p); B.look(p); };
      // From inside of the hall: the chamber stands at the void; the panel calls it.
      B.stand('hub', B.at(c, 0, 2.9), c.def.panels.find((p) => p.at === 'room').pos);
      const q = c.def.panels.find((p) => p.at === 'room');
      B.walkHere([[q.pos[0], q.pos[2] + q.n[2] * 0.9]]);
      look(L.target(c, 'room'));
      out.focus = R.hands.focus?.id ?? null; out.word = M.visorLines();
      out.asked = c.side;
      B.wait(6.5); out.came = [c.phase, c.p];
      // In: the panel sends it out, turns it back in the middle.
      B.walkHere([[B.at(c, 0, 0)[0], B.at(c, 0, 1.2)[2]], [B.at(c, 0, 0)[0], B.at(c, 0, -1.7)[2]]]);
      B.wait(2.2); out.mid = [c.phase, +c.p.toFixed(2)];
      look(L.target(c, 'in')); out.inWord = M.visorLines(); out.inFocus = R.hands.focus?.id ?? null;
      B.key('KeyE'); B.wait(0.6); out.back = [c.phase, +c.p.toFixed(2)];
      B.wait(5.5); out.rest = [c.phase, c.p];
      // The lever: hold E.
      look(L.handle(c, 'in')); out.leverWord = M.visorLines(); out.leverFocus = R.hands.focus?.id ?? null;
      const n = JSON.parse(M.core.state()).facts?.length ?? 0, p0 = g.body.pos.slice();
      B.key('KeyE', 1.0); B.wait(1.6);
      out.blown = [c.phase, +c.p.toFixed(2), c.doors.map((d) => +d.k.toFixed(2)), g.toast?.a ?? g.toast?.[0] ?? null]; out.moved = +Math.hypot(g.body.pos[0] - p0[0], g.body.pos[2] - p0[2]).toFixed(2); out.n = n;
      out.lack = R.st.locks.find((x) => x.id === 'lobby_lock')?.lack; out.breath = B.breath();
      out.log = R.log.filter((l) => /^lock_/.test(l.kind)).map((l) => [l.kind, l.ok, l.d]);
      return out;
    });
    log('hand', r);
    check('the dot finds the panel, the visor says what E does', /lobby_lock\/room/.test(r.focus ?? '') && r.word.some((l) => /Шлюз/.test(l)), r.word);
    check('it came to who stood by the door', r.came[0] === 'air' && r.came[1] === 1, r.came);
    check('inside it goes out, the panel turns it back', r.mid[0] === 'down' && r.back[0] === 'up' && r.back[1] > r.mid[1] - 0.35, [r.mid, r.back]);
    check('the lever says its price', r.leverWord.some((l) => /рычаг/i.test(l)) && r.leverWord.some((l) => /кг/.test(l)), r.leverWord);
    check('the lever: the outer door is open at once, the air is gone, it pushed', r.blown[1] === 0 && r.blown[2][1] > 0.6 && r.moved > 0.3 && r.breath === 'suit' && r.lack > 0.9, r);
    await shot('lever');
  }

  if (part('curtains')) {
    // The station has air everywhere in the core still (person.rs, `air_at`).
    for (const [id, from, to, breath] of [['town_a1', [-62, 0, 450], [-62, 0, 432], ['suit', 'room']], ['post_door', [0, 0, -4], [0, 0, -11], ['suit', 'room']], ['station_d1', [0, 0, -18], [0, 0, -31], ['room', 'room']]]) {
      const r = await ev(([id, from, to]) => {
        const B = __bot, c = B.L.curtains.find((x) => x.id === id);
        B.stand(c.place, from, [to[0], 1.6, to[2]]); B.wait(0.4);
        const a = B.breath(), n = c.passed ?? 0, T = {}; B.R.locks.voices(T, {toEar: (p) => p, fall: (d, r, f) => (d > f ? 0 : 1)});
        B.walkHere([[to[0], to[2]]], {run: false}); B.wait(0.4);
        const b = B.breath(), n1 = c.passed ?? 0; B.walkHere([[from[0], from[2]]]); B.wait(0.4);
        return {a, b, back: B.breath(), passed: [n1 - n, (c.passed ?? 0) - n1], hum: !!T.lock_curtain};
      }, [id, from, to]);
      log(`curtain ${id}`, r);
      check(`curtain ${id}: the air is behind it, one walks through`, r.a === breath[0] && r.b === breath[1] && r.back === breath[0] && r.passed.join() === '1,1', r);
    }
  }
});
