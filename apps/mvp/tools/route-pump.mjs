// The bot of the pump at «Ледник» (the story «Сухой кран»): with the body,
// the eyes, E and the wheel it mends the machine for each of the three
// causes, and once opens the red bypass instead. After the story the same is
// paid work: taken and paid on the board of the lobby.
//
//   test run at the desk → the cause by the needles, as the table on the desk
//   says → the tester at that hatch agrees → the mark on the desk → mains off,
//   the inlet shut → four bolts, the lid, the broken node out → the spare from
//   the shelf, turned mark to mark, in → the lid, the inlet, the mains, the
//   lever → the pump runs, the needles stand in the green
//
// Usage: node tools/route-pump.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=filter|valve|coupling|bypass|paid]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

const CAUSES = ['filter', 'valve', 'coupling'];
const NET = {desk: [-32.2, -14.9], front: [-36.2, -13.3], lane: [-39.2, -14.6], wheel: [-35.3, -16.2], h0: [-41, -16.3], h1: [-37.4, -16.3], h2: [-38.5, -25.7], bypass: [-43, -16.25], nw: [-45.4, -15.2], sw: [-45.4, -26.8], shelf: [-49.3, -28.5]};
const WAYS = [['desk', 'front'], ['front', 'lane'], ['lane', 'wheel'], ['lane', 'h0'], ['lane', 'h1'], ['lane', 'bypass'], ['lane', 'nw'], ['nw', 'bypass'], ['nw', 'sw'], ['sw', 'h2'], ['sw', 'shelf']];

await runBot('route-pump', async ({opt, log, check, shot, sound, ev}) => {
  await ev(([net, ways]) => {
    const B = __bot, {M, R} = B, P = R.shift.pump;
    const need = (ok, why) => { if (!ok) throw new Error(why); };
    Object.assign(B, {
      p: () => R.st.shift.pump,
      to: (n) => B.go(net, ways, n),
      at: (what, i, k) => { B.look(P.point(what, i, k)); return P.focus; },
      press: (what, i, k, hold) => {
        const f = B.at(what, i, k);
        need(f, `the eyes find nothing at ${what} ${i ?? ''} ${k ?? ''}`);
        B.key('KeyE', hold);
        return f;
      },
      /** The player's reading of the desk's table. */
      guess: () => {
        const d = R.data.shift.pump, [p1, , , amps, vib] = B.p().peak;
        if (amps < d.gauges[3].norm[0] / 2 && vib > d.gauges[4].norm[1]) return 'coupling';
        if (amps > d.gauges[3].norm[1]) return 'valve';
        return p1 > d.gauges[0].norm[1] ? 'filter' : null;
      },
    });
  }, [NET, WAYS]);

  for (const cause of CAUSES.filter((c) => !opt.only || opt.only === c)) {
    const i = CAUSES.indexOf(cause);
    const started = await ev((c) => { __bot.jump(`pump-${c}`); return {t: __bot.g.t, step: __bot.p().step, next: __bot.p().next}; }, cause);
    log(`${cause}: at the desk`, started);
    await ev(() => { const B = __bot; B.press('lever'); B.M.advance(4.2); });
    await sound(`${cause}: the sick run`, 3, ['pump_run']);
    const peak = await ev(() => { const B = __bot; B.M.advance(2); return {peak: B.p().peak, guess: B.guess()}; });
    log(`${cause}: test run`, peak);
    check(`${cause}: the needles name the cause`, peak.guess === cause, peak);
    await shot(`${cause}-needles`);
    const tools = await ev(() => { const B = __bot; B.to('shelf'); for (const x of ['tester', 'wrench']) if (!B.has(x)) B.take(x); return B.person().belt; });
    log(`${cause}: tools`, {belt: tools?.map?.((x) => x?.name)});
    const probe = await ev((k) => { const B = __bot; B.to(`h${k}`); B.draw('tester'); B.press('socket', k, 0, 1.0); return {r: B.p().reading, visor: B.M.visorLines()}; }, i);
    log(`${cause}: the tester`, probe);
    check(`${cause}: the tester agrees`, probe.r?.hatch === i && probe.r.ok === false, probe);
    const off = await ev((k) => { const B = __bot; B.to('desk'); B.press('mark', k); const found = B.p().found; B.press('main'); return {found, main: B.p().main, next: B.p().next}; }, i);
    check(`${cause}: marked, the mains off`, off.found && !off.main, off);
    const dry = await ev(() => { const B = __bot; B.to('wheel'); B.press('wheel', 0, 0, 1.3); B.M.advance(4); return {valve: B.p().valve, press: B.p().press}; });
    check(`${cause}: the inlet shut, no pressure`, !dry.valve && dry.press < 0.2, dry);
    const open = await ev((k) => {
      const B = __bot;
      B.to(`h${k}`); B.draw('wrench');
      for (let b = 0; b < 4; b++) B.press('bolt', k, b, 0.95);
      B.press('hatch', k); B.M.advance(1.4);
      return {h: B.p().hatches[k], visor: B.M.visorLines()};
    }, i);
    check(`${cause}: the hatch is open, the node is broken`, open.h.open && open.h.node?.bad, open);
    await ev((k) => __bot.at('node', k), i);
    await shot(`${cause}-broken`);
    const spare = await ev((k) => {
      const B = __bot, name = B.R.data.shift.pump.nodes[k].name;
      B.press('node', k); B.M.advance(0.8);
      const empty = B.p().hatches[k].empty;
      B.to('shelf'); B.take(name); B.to(`h${k}`); B.draw(name); B.at('node', k);
      return {empty, hold: B.p().hold, angle: B.R.shift.pump.angle, visor: B.M.visorLines()};
    }, i);
    log(`${cause}: the spare`, spare);
    check(`${cause}: the right spare in the hand`, spare.empty && spare.hold?.node === cause && !spare.hold.bad, spare);
    await shot(`${cause}-spare`);
    const fixed = await ev((k) => {
      const B = __bot, P = B.R.shift.pump;
      for (let n = 0; n < 30 && Math.min(P.angle, 360 - P.angle) > 8; n++) { B.M.wheel(P.angle > 180 ? 1 : -1); B.M.advance(0.12); }
      const lines = B.M.visorLines();
      B.press('node', k); B.M.advance(0.8);
      const seated = B.p().hatches[k].node;
      B.press('lid', k); B.M.advance(1);
      return {angle: P.angle, lines, seated, h: B.p().hatches[k], next: B.p().next};
    }, i);
    check(`${cause}: mark to mark, in its seat, the hatch shut`, fixed.seated && !fixed.seated.bad && !fixed.h.open, fixed);
    const run = await ev(() => {
      const B = __bot;
      B.to('wheel'); B.press('wheel', 0, 0, 1.3); B.to('desk'); B.press('main'); B.press('lever'); B.M.advance(14);
      return {works: B.p().works, gauges: B.p().gauges, tank: B.p().tank, next: B.p().next, t: B.g.t};
    });
    log(`${cause}: the start`, {...run, minutes: +((run.t - started.t) / 60).toFixed(1)});
    const norms = await ev(() => __bot.R.data.shift.pump.gauges.map((x) => x.norm));
    check(`${cause}: the pump runs, every needle in the green`, run.works && run.gauges.every((v, k) => v >= norms[k][0] - 0.05 && v <= norms[k][1] + 0.05), run);
    await shot(`${cause}-runs`);
    await sound(`${cause}: the sound run`, 2.5, ['pump_run', 'pump_flow']);
  }
  if (!opt.only || opt.only === 'bypass') {
    const by = await ev(() => {
      const B = __bot;
      B.jump('pump-valve'); B.to('bypass');
      const a = B.at('bypass')?.kind;
      B.key('KeyE', 8); const half = B.p().bypass_s;
      B.at('bypass'); B.key('KeyE', 13); B.M.advance(6);
      return {a, half, open: B.p().bypass, works: B.p().works, rate: B.p().power, visor: B.M.visorLines()};
    });
    check('the red bypass: 20 s by hand, the pump runs on a part of its power', by.half > 6 && by.open && by.works, by);
    await shot('bypass');
  }
  if (!opt.only || opt.only === 'paid') {
    await ev(installStory);
    const paid = await ev(() => {
      const B = __bot, ice = (pts) => B.walk(pts.map((p) => ({in: 'icework', at: p})), {run: false, tol: 0.15}), P = B.R.shift.pump;
      B.jump('pump-paid'); B.wait(0.4);
      const row = B.button('ice_jobs', 'Ремонт насоса'); B.wait(0.3);
      const take = B.button('ice_jobs', 'Взять'); B.wait(0.4);
      B.R.refresh(); const taken = B.st().jobs.find((j) => j.id === 'shift_pump')?.status;
      ice([[-54.4, -14.6], [-49, -14.6], [-45.4, -15.2], [-43, -16.25]]);
      B.look(P.point('bypass')); B.key('KeyE', 21); B.wait(6);
      const works = B.p().works;
      ice([[-45.4, -15.2], [-49, -14.6], [-54.4, -14.6], [-54.4, -18.1]]);
      const w0 = B.R.wallet();
      B.button('ice_jobs', 'Расчёт за насос'); B.wait(0.3);
      const get = B.button('ice_jobs', 'Получить'); B.wait(0.4);
      return {row, take, taken, works, get, got: B.R.wallet() - w0, due: B.R.data.shift.pump.pay_bypass};
    });
    check('after the story the repair is paid work of the board, by the bypass a part of the pay', paid.taken === 'taken' && paid.works && paid.got === paid.due, paid);
  }
});
