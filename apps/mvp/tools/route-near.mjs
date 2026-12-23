// The bot of the walls (mvp/near.rs, cockpit/near.mjs; ADR 0072): the ship by
// a pilot's keys beside everything it could strike.
//
//   pads       from every pad of the world the full thrust to each of the six
//              sides for five seconds, with the boost and without, empty and
//              with six tonnes in the hold: the hull stays whole, the ship
//              stands before what is there and goes back with one key
//   sound      the tone quickens toward a wall and is silent at rest
//   decoupled  nothing is held: the warning comes before the blow, one blow
//              wears once, to press on wears nothing
//   help       the landing help brings the ship out of a hangar's mouth in
//   feel       what the hands feel, in numbers: a take-off, a stop, a turn
//
// Usage: node tools/route-near.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=pads,sound,decoupled,help,feel] [--quick]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
function installNear() {
  const B = window.__bot, {M, G, g} = B, W = M.work.W;
  const S = () => G.ship, up = (k) => M.input(Object.fromEntries(k.map((x) => [x, true]))), off = (k) => M.input(Object.fromEntries(k.map((x) => [x, false])));
  /** The sides in the core's order: the key to it, the key back. */
  const SIDES = [['right', 'KeyD', 'KeyA'], ['left', 'KeyA', 'KeyD'], ['up', 'Space', 'KeyV'], ['down', 'KeyV', 'Space'], ['back', 'KeyS', 'KeyW'], ['ahead', 'KeyW', 'KeyS']];
  Object.assign(B, {
    S, SIDES, W,
    hull: () => Math.min(...W.st.systems.hull),
    keys: (k, s) => { up(k); M.advance(s); off(k); },
    seats: () => M.debug.list().map((e) => e.id ?? e).filter((id) => /pad(-\d+)?-seat$/.test(id)),
    coupled: (on) => { if (g.coupled !== on) B.key('KeyC'); },
    /** The full thrust to every side from one pad. */
    pad: (id, boost) => {
      const out = {met: 0, worst: 1e9, faults: []};
      for (let i = 0; i < 6; i++) {
        const [name, go, back] = SIDES[i];
        B.jump(id); B.coupled(true);
        B.keys(['Space'], 0.8);
        const more = boost ? ['ShiftLeft'] : [];
        B.keys([go, ...more], 5);
        if (S().free[i] < 6) B.keys([go, ...more], 3);
        const free = S().free[i], h = B.hull();
        if (h < 100) out.faults.push(`${name}: hull ${h}`);
        if (free > 2 || S().mode !== 1) continue;
        out.met++; out.worst = Math.min(out.worst, free);
        if (S().speed > 0.3) out.faults.push(`${name}: still ${S().speed.toFixed(2)} m/s`);
        if (free < 0.2) out.faults.push(`${name}: ${free.toFixed(2)} m left`);
        const p = S().pos.slice(); B.keys([back], 1.5);
        const went = Math.hypot(...S().pos.map((v, k) => v - p[k]));
        if (went < 1.5 && S().mode === 1) out.faults.push(`${name}: held, ${went.toFixed(2)} m back`);
        if (B.hull() < 100) out.faults.push(`${name}, back: hull ${B.hull()}`);
      }
      return out;
    },
  });
}
/* eslint-enable no-undef */

await runBot('route-near', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installNear);

  if (part('pads')) {
    const seats = await ev(() => __bot.seats());
    check('the pads of the world', seats.length === 15, seats);
    for (const loaded of [false, true]) {
      if (loaded) { const c = await ev(() => { const B = __bot; B.jump('stage-freight-loaded'); return {cargo: B.W.st.cargo ?? null, items: (B.W.st.items ?? []).filter((x) => x.loc?.at === 'cell').length}; }); log('loaded', c); }
      for (const boost of [false, true]) {
        const bad = []; let met = 0, worst = 1e9;
        for (const id of seats) {
          if (opt.quick && !/hangar-1|^(city|settlement|outpost|station)-pad-1/.test(id)) continue;
          const r = await ev(([a, b]) => __bot.pad(a, b), [id, boost]);
          met += r.met; worst = Math.min(worst, r.worst); bad.push(...r.faults.map((f) => `${id} ${f}`));
        }
        check(`full thrust ${boost ? 'with the boost' : 'without the boost'}, ${loaded ? 'loaded' : 'empty'}: the hull is whole, the ship gets out`, !bad.length && met > 20, bad);
        log('stood before something', {boost, loaded, met, nearest: +worst.toFixed(2)});
      }
    }
  }

  if (part('sound')) {
    const s = await ev(() => {
      const B = __bot, {M, S} = B, N = M.cockpit.near;
      B.jump('station-hangar-1-pad-seat'); B.coupled(true); B.keys(['Space'], 1); M.advance(2);
      const n0 = N.beeps; M.advance(3); const still = N.beeps - n0;
      // To the starboard wall: the gaps between the tones.
      const at = []; let n = N.beeps, t = 0; M.input({KeyD: true});
      for (; t < 6; t += 1 / 60) { M.advance(1 / 60); if (N.beeps !== n) { n = N.beeps; at.push([+t.toFixed(2), +S().free[0].toFixed(1)]); } }
      M.input({KeyD: false}); M.advance(1); const n1 = N.beeps; M.advance(4);
      return {still, at, rest: N.beeps - n1, free: S().free[0]};
    });
    const gap = (i) => s.at[i][0] - s.at[i - 1][0];
    check('the tone quickens toward a wall, silent at rest', s.still === 0 && s.at.length > 5 && gap(1) > 1.6 * gap(s.at.length - 1) && s.rest === 0 && s.free < 0.8, s);
    await shot('wall');
  }

  if (part('decoupled')) {
    const d = await ev(() => {
      const B = __bot, {M, S} = B;
      B.jump('station-hangar-1-pad-seat'); B.coupled(true); B.keys(['Space'], 1); M.advance(1); B.coupled(false);
      let t = 0, warned = null; const said = new Set();
      M.input({Space: true});
      while (B.hull() >= 100 && t < 6) { M.advance(1 / 60); t += 1 / 60; for (const a of M.cockpit.alerts.list) { said.add(a.text); if (a.id === 'strike' && warned == null) warned = t; } }
      const hull = B.hull(), hit = t; M.advance(6); M.input({Space: false});
      const after = B.hull(); B.coupled(true); B.keys(['KeyS'], 4);
      return {warned, hit, hull, after, said: [...said], out: S().free[4], mode: S().mode};
    });
    check('decoupled: warned before the blow, one blow wears once', d.warned != null && d.hit - d.warned > 0.3 && d.hull < 100 && d.hull > 50 && d.after === d.hull, d);
  }

  if (part('help')) {
    const h = await ev(() => {
      const B = __bot, {M, S} = B, out = {};
      for (const id of ['station-hangar-2-pad-seat', 'city-hangar-1-pad-seat', 'settlement-hangar-1-pad-seat']) {
        B.jump(id); B.coupled(true); B.keys(['Space'], 1.2);
        // Out by the open side (the ship stands nose in), and up a little.
        B.keys(['KeyS'], 6); M.advance(2);
        const far = S().clear; B.key('KeyG'); const on = S().assist; let t = 0;
        while (S().mode !== 0 && t < 90) { M.advance(0.25); t += 0.25; }
        out[id] = {on, t, landed: S().mode === 0, hull: B.hull(), far};
      }
      return out;
    });
    check('the landing help brings the ship in from outside', Object.values(h).every((x) => x.on && x.landed && x.hull === 100), h);
  }

  if (part('feel')) {
    const f = await ev(() => {
      const B = __bot, {M, S, g} = B, dt = 1 / 60, f1 = (v) => +v.toFixed(2), dir = (v) => g.shipFrame.dirToSys(v);
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], out = {};
      const run = (k, s, ax) => { const p = S().pos.slice(), r = []; M.input(Object.fromEntries(k.map((x) => [x, true]))); for (let i = 0; i < s * 60; i++) { M.advance(dt); r.push([(i + 1) * dt, dot(S().pos.map((v, j) => v - p[j]), ax), dot(S().vel, ax)]); } M.input(Object.fromEntries(k.map((x) => [x, false]))); return r; };
      for (const load of [false, true]) {
        const o = out[load ? 'loaded' : 'empty'] = {};
        B.jump(load ? 'stage-freight-loaded' : 'station-hangar-1-pad-seat');
        B.jump('station-hangar-1-pad-seat'); B.coupled(true); M.advance(1);
        const u = run(['Space'], 5, dir([0, 1, 0])); let a = 0; for (let i = 1; i < u.length; i++) a = Math.max(a, (u[i][2] - u[i - 1][2]) / dt);
        o.takeoff = {first_mm: Math.round(u[0][1] * 1000), t_10cm: f1(u.find((x) => x[1] > 0.1)[0]), t_1m: f1(u.find((x) => x[1] > 1)[0]), top: f1(Math.max(...u.map((x) => x[2]))), push: f1(a), under_ceiling: f1(S().free[2])};
        for (const [n, key] of [['hands off', null], ['the space brake', 'KeyX']]) {
          B.jump('orbit'); B.coupled(true); M.advance(0.3);
          const ax = dir([0, 0, -1]), v = run(['KeyW'], 12, ax).at(-1)[2], b = run(key ? [key] : [], 22, ax), e = b.find((x) => x[2] < 0.3);
          o[n] = {from: f1(v), s: f1(e[0]), m: Math.round(e[1])};
        }
        B.jump('orbit'); M.advance(0.3);
        let last = dir([0, 0, -1]); const w = [];
        for (let i = 0; i < 180; i++) { if (i < 90) M.input({dx: 10}); M.advance(dt); const n = dir([0, 0, -1]); w.push(Math.acos(Math.min(1, dot(n, last))) * 180 / Math.PI / dt); last = n; }
        const top = Math.max(...w); o.turn = {deg_s: f1(top), t_90: f1((w.findIndex((x) => x > top * 0.9) + 1) * dt), runs_on_deg: f1(w.slice(90).reduce((x, y) => x + y * dt, 0))};
      }
      return out;
    });
    log('feel', f);
    const e = f.empty, l = f.loaded;
    check('a take-off begins without a hop and softly', e.takeoff.first_mm <= 2 && e.takeoff.push < 7 && e.takeoff.t_1m > 0.6 && e.takeoff.t_1m < 1.3 && e.takeoff.under_ceiling > 0.3 && e.takeoff.under_ceiling < 0.8, f);
    check('it stops from the full speed by itself and twice as soon with X', e['hands off'].s < 18 && e['the space brake'].s < 0.6 * e['hands off'].s && l['the space brake'].s < 1.25 * e['the space brake'].s, f);
    check('it turns as asked and stops turning', e.turn.deg_s > 55 && e.turn.t_90 < 0.4 && e.turn.runs_on_deg < 10 && l.turn.runs_on_deg < 12, f);
  }
});
