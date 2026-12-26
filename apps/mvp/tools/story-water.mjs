// The bot of the story «Сухой кран» (docs/plans/gameplay/README.md): from the
// bunk of the hostel to a running tap, with the body, the eyes, E, the wheel
// of the mouse and the wheel of the truck. No warps after the start.
//
//   out of the bunk → the tap is dry → the job on the board → on foot to the
//   garage → the water truck by the roads to «Ледник», into the dock of the
//   filler → the pump: the cause by the needles, the tester, four bolts, the
//   spare, the start → the filler fills the truck → back by the roads, the
//   loader takes the water → the tap runs
//
// Usage: node tools/story-water.mjs BUILD_DIR OUT_DIR [--shots=0]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';
import {TOWN, FIELD, YARD} from './route-town.mjs';

const CAUSES = ['filter', 'valve', 'coupling'];
const NET = {door: [-49, -14.6], desk: [-32.2, -14.9], front: [-36.2, -13.3], lane: [-39.2, -14.6], wheel: [-35.3, -16.2], h0: [-41, -16.3], h1: [-37.4, -16.3], h2: [-38.5, -25.7], nw: [-45.4, -15.2], sw: [-45.4, -26.8], shelf: [-49.3, -28.5]};
const WAYS = [['door', 'nw'], ['desk', 'front'], ['front', 'lane'], ['lane', 'wheel'], ['lane', 'h0'], ['lane', 'h1'], ['lane', 'nw'], ['nw', 'sw'], ['sw', 'h2'], ['sw', 'shelf']];

await runBot('story-water', async ({log, check, shot, ev}) => {
  await ev(installStory);
  await ev(([net, ways]) => {
    const B = __bot, {M, R} = B, P = R.shift.pump;
    Object.assign(B, {
      p: () => R.st.shift.pump,
      to: (n) => B.go(net, ways, n),
      go: B.go,
      at: (what, i, k) => { B.look(P.point(what, i, k)); return P.focus; },
      press: (what, i, k, hold) => { const f = B.at(what, i, k); if (!f) B.stop(`the eyes find nothing at ${what} ${i ?? ''} ${k ?? ''}`); B.key('KeyE', hold); return f; },
      guess: () => {
        const d = R.data.shift.pump, [p1, , , amps, vib] = B.p().peak;
        if (amps < d.gauges[3].norm[0] / 2 && vib > d.gauges[4].norm[1]) return 2;
        if (amps > d.gauges[3].norm[1]) return 1;
        return p1 > d.gauges[0].norm[1] ? 0 : -1;
      },
    });
    void M;
  }, [NET, WAYS]);
  // The walker of region-bot knows only one frame: inside the hall it is enough.
  await ev(() => { const B = __bot, w = B.walk; B.go = ((net, ways, to) => { const p = B.g.body.pos, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); const names = Object.keys(net); const from = names.sort((a, b) => d(net[a], [p[0], p[2]]) - d(net[b], [p[0], p[2]]))[0]; const best = {[from]: 0}, prev = {}, open = new Set([from]); while (open.size) { const at = [...open].sort((a, b) => best[a] - best[b])[0]; open.delete(at); for (const [a, b] of ways) { const n = a === at ? b : b === at ? a : null; if (!n) continue; const c = best[at] + d(net[at], net[n]); if (best[n] == null || c < best[n] - 1e-9) { best[n] = c; prev[n] = at; open.add(n); } } } if (best[to] == null) B.stop(`no way to ${to}`); const path = [to]; while (path[0] !== from) path.unshift(prev[path[0]]); return w((path.length > 1 && d(net[from], [p[0], p[2]]) < 0.4 ? path.slice(1) : path).map((n) => ({in: 'icework', at: net[n]})), {tol: 0.16, run: false}); }); });

  const t0 = await ev(() => { __bot.jump('story-water'); return __bot.g.t; });
  const bed = await ev(() => { const B = __bot; B.wait(1); return {rest: B.R.rest.state, water: B.person().water, step: B.step(), wallet: B.R.wallet(), visor: B.M.visorLines()}; });
  log('in the bunk', bed);
  check('the story begins in the bunk, thirsty', bed.rest === 'lie' && bed.water < 30 && bed.step === 'wake', bed);
  await shot('bunk');
  const up = await ev(() => { const B = __bot; B.key('KeyE'); B.until(() => !B.g.pose && !B.g.anim, 6, 'up'); B.wait(0.4); return {step: B.step(), pos: B.g.body.pos.map((v) => +v.toFixed(2))}; });
  check('up by E', up.step === 'tap', up);
  const dry = await ev(() => {
    const B = __bot;
    B.walk([{in: 'hostel', at: [-2.6, 1]}, {in: 'hostel', at: [-1.2, -0.4]}, {in: 'hostel', at: [1.6, -0.4]}, {in: 'hostel', at: [5.6, -4.2]}], {run: false, tol: 0.2});
    const s = B.R.spot('hostel', 'hostel_tap').sys;
    B.look(s); const said = B.M.visorLines();
    B.key('KeyE'); B.wait(2.6);
    return {said, step: B.step(), visor: B.M.visorLines()};
  });
  check('the tap is dry', dry.step === 'take', dry);
  await shot('tap-dry');
  const take = await ev(() => {
    const B = __bot;
    // Round the keeper of the inn: whoever stands there stops the body (folk.mjs).
    B.walk([[5.3, -0.3], [5.0, 0.15], [5.0, 1.35], [5.4, 2.1]].map((at) => ({in: 'hostel', at})), {run: false, tol: 0.12});
    const row = B.button('hostel_jobs', 'Сухой кран'); B.wait(0.4);
    const b = B.button('hostel_jobs', 'Взять'); B.wait(0.8);
    return {row, b, step: B.step()};
  });
  check('the job is taken on the board', take.step === 'truck', take);
  await shot('board');
  const garage = await ev(({TOWN, FIELD}) => {
    const B = __bot;
    const s = B.walk([{in: 'hostel', at: [3.2, 1.6]}, {in: 'hostel', at: [1.9, 3.4]}, ...TOWN, ...FIELD, {in: 'garage', at: [3.2, 14]}, {in: 'garage', at: [3.2, 4]}], {tol: 0.6});
    return {s, frame: B.g.frame.id, air: B.person().air_s};
  }, {TOWN, FIELD, YARD});
  log('on foot to the garage', garage);
  await shot('garage');
  const seat = await ev(() => { const B = __bot; const said = B.enter('v_truck1'); B.wait(0.6); return {said, step: B.step(), car: B.R.vehicles.riding?.id}; });
  check('at the wheel of the water truck', seat.step === 'drive', seat);
  await shot('cab');
  const way = await ev(() => { const B = __bot; const s = B.drive({place: 'icework', spot: 'dock_1'}); return {s, step: B.step(), charge: B.car('v_truck1').energy, auto: B.R.vehicles.auto}; });
  check('the way to «Ледник» by the roads', way.step === 'find', way);
  await shot('icework');
  const hall = await ev(() => {
    const B = __bot; B.leave();
    const s = B.walk([{in: 'icework', at: [9.6, 14]}, {in: 'icework', at: [-20, 4]}, {in: 'icework', at: [-57.9, -1.6]}, {in: 'icework', at: [-57.9, -6.6]}, {in: 'icework', at: [-58.4, -9.8]}, {in: 'icework', at: [-59.6, -11]}, {in: 'icework', at: [-59.2, -13.6]}, {in: 'icework', at: [-55, -14.5]}, {in: 'icework', at: [-49, -14.6]}], {tol: 0.3});
    return {s, pos: B.g.body.pos.map((v) => +v.toFixed(1)), frame: B.g.frame.id};
  });
  log('to the pump hall', hall);
  await shot('hall');
  const cause = await ev(() => { const B = __bot; B.to('desk'); B.press('lever'); B.wait(9.4); return {peak: B.p().peak, k: B.guess()}; });
  check('the needles name the cause', cause.k >= 0, cause);
  await shot('needles');
  const fixed = await ev((k) => {
    const B = __bot, {R, M} = B, P = R.shift.pump;
    B.to('shelf'); for (const x of ['tester', 'wrench']) if (!B.has(x)) B.take(x);
    B.to(`h${k}`); B.draw('tester'); B.press('socket', k, 0, 1.0);
    const reading = B.p().reading;
    B.to('desk'); B.press('mark', k); B.press('main');
    const found = B.step();
    B.to('wheel'); B.press('wheel', 0, 0, 1.3); B.wait(4);
    B.to(`h${k}`); B.draw('wrench');
    for (let b = 0; b < 4; b++) B.press('bolt', k, b, 0.95);
    B.press('hatch', k); B.wait(1.4);
    const name = R.data.shift.pump.nodes[k].name;
    B.press('node', k); B.wait(0.8);
    B.to('shelf'); B.take(name); B.to(`h${k}`); B.draw(name); B.at('node', k);
    for (let n = 0; n < 30 && Math.min(P.angle, 360 - P.angle) > 8; n++) { M.wheel(P.angle > 180 ? 1 : -1); B.wait(0.12); }
    B.press('node', k); B.wait(0.8);
    B.press('lid', k); B.wait(1);
    return {reading, found, step: B.step(), h: B.p().hatches[k]};
  }, cause.k);
  check('the broken node is found and replaced', fixed.found === 'fix' && fixed.step === 'run', fixed);
  const run = await ev(() => { const B = __bot; B.to('wheel'); B.press('wheel', 0, 0, 1.3); B.to('desk'); B.press('main'); B.press('lever'); B.wait(14); return {works: B.p().works, gauges: B.p().gauges, step: B.step()}; });
  check('the pump runs', run.works && run.step === 'fill', run);
  await shot('runs');
  const fill = await ev(() => {
    const B = __bot;
    B.walk([{in: 'icework', at: [-36.2, -13.3]}, {in: 'icework', at: [-39.2, -14.6]}, {in: 'icework', at: [-49, -14.6]}, {in: 'icework', at: [-55, -14.5]}, {in: 'icework', at: [-59.2, -13.6]}, {in: 'icework', at: [-59.6, -11]}, {in: 'icework', at: [-58.4, -9.8]}, {in: 'icework', at: [-57.9, -6.6]}, {in: 'icework', at: [-57.9, -1.6]}, {in: 'icework', at: [-20, 4]}, {in: 'icework', at: [9.6, 14]}, {in: 'icework', at: [18.2, 14.4]}, {in: 'icework', at: [20, 26]}], {tol: 0.4});
    // On foot the panel of the filler starts it; from the cab it pours by itself.
    const l = B.step() === 'fill' ? B.loader('icework', 'dock_1', 240) : 0;
    B.until(() => B.step() === 'back', 120, 'the water is in the truck');
    return {l, step: B.step(), visor: B.M.visorLines(), cells: B.car('v_truck1').cells};
  });
  check('the filler fills the truck', fill.step === 'back', fill);
  await shot('filled');
  const back = await ev(() => { const B = __bot; B.walk([{in: 'icework', at: [18.2, 14.4]}, {in: 'icework', at: [11.4, 14.4]}], {tol: 0.5}); B.enter('v_truck1'); const s = B.drive({place: 'settlement', spot: 'dock_2'}); return {s, charge: B.car('v_truck1').energy}; });
  log('back to the settlement', back);
  await shot('dock');
  const home = await ev((YARD) => {
    const B = __bot; B.leave();
    B.walk([YARD[0]], {tol: 0.4});
    // The loader of the yard takes the council's water by itself.
    const l = B.until(() => B.step() === 'drink', 120, 'the water is in the tank');
    return {l, step: B.step(), visor: B.M.visorLines()};
  }, YARD);
  check('the water is in the tank of the settlement', home.step === 'drink', home);
  await shot('delivered');
  const end = await ev(({TOWN, YARD}) => {
    const B = __bot;
    const w0 = B.person().water, c0 = B.R.wallet();
    const s = B.walk([...YARD, ...TOWN.slice().reverse(), {in: 'hostel', at: [1.9, 3.4]}, {in: 'hostel', at: [2.2, 0.6]}, {in: 'hostel', at: [2.2, -3.6]}, {in: 'hostel', at: [5.6, -4.2]}], {tol: 0.5});
    B.look(B.R.spot('hostel', 'hostel_tap').sys);
    B.key('KeyE'); B.wait(0.9);
    return {s, w0, c0};
  }, {TOWN, FIELD, YARD});
  await shot('tap-runs');
  const last = await ev(() => { const B = __bot; B.wait(3); const s = B.story('water'); return {status: s?.status, water: B.person().water, wallet: B.R.wallet(), t: B.g.t, visor: B.M.visorLines()}; });
  check('the tap runs, the story is done and paid', last.status === 'done' && last.water > end.w0 && last.wallet > end.c0 - 1, {...last, ...end});
  log('the story', {minutes: +((last.t - t0) / 60).toFixed(1)});
});
