// The bot of the story «Из камня в ствол» (docs/plans/gameplay/README.md):
// from the board of the prospectors' camp to three hits with a weapon of
// one's own, with the body, the eyes, E, the wheel, the left button and the
// wheel of the rover. No warps after the start.
//
//   the job on the board → four lumps of titanium off the vein → the rover to
//   «Горн» → the own melt, two ingots → the rover to «Север» → the big bench:
//   the machine makes the parts, the hands put them together → the range
//
// Usage: node tools/story-forge.mjs BUILD_DIR OUT_DIR [--shots=0] [--node]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';
import {installLabour} from './labour-kit.mjs';
import {install as installForge, enter, bench, range} from './forge-steps.mjs';

await runBot('story-forge', async (bot) => {
  const {log, check, shot, ev} = bot;
  await ev(installStory);
  await ev(installLabour);
  // The labour kit walks in the metres of the place it works at.
  await ev(() => { const B = __bot; for (const k of ['mine', 'gather', 'sell', 'melt']) { const f = B.labour[k]; B.labour[k] = (...a) => { const w = B.walk; B.walk = B.walkHere; try { return f(...a); } finally { B.walk = w; } }; } });
  await installForge(bot);

  await ev(() => { __bot.jump('story-forge'); __bot.wait(1); });
  const take = await ev(() => {
    const B = __bot;
    B.button('camp_jobs', 'Из камня'); B.wait(0.3);
    const b = B.button('camp_jobs', 'Взять'); B.wait(0.8);
    return {b, step: B.step(), hand: B.hand()?.kind, rover: !B.car('v_rover2').locked};
  });
  check('the job is taken: a drill in the hands, a rover open', take.step === 'mine' && take.hand === 'drill' && take.rover, take);
  await shot('board');

  const mine = await ev(() => {
    const B = __bot, L = B.labour, F = L.face('camp', 'face_5'), p = F.spot.pos, t0 = B.g.t;
    B.goTo([p[0] + F.n[0] * 1.7, p[2] + F.n[2] * 1.7]); B.wait(1);
    const out = [];
    for (let i = 0; i < 4; i++) { out.push(L.mine('camp', 'face_5')); L.gather(); }
    return {out, s: +(B.g.t - t0).toFixed(1), pack: L.carried('chunk', 'ore_ti'), step: B.step()};
  });
  check('four lumps of titanium in the pack', mine.pack.n >= 4 && mine.step === 'ride', mine);
  await shot('vein');

  const ride = await ev(() => {
    const B = __bot, c = B.car('v_rover2'), f = B.g.frames.camp.toLocal(c.pos);
    B.goTo([f[0] + 2.6, f[2]], {near: 1.2}); B.enter('v_rover2');
    const s = B.drive({place: 'smelter', spot: 'park_1'});
    return {s, step: B.step(), charge: B.car('v_rover2').energy};
  });
  check('by the roads to «Горн»', ride.step === 'melt', ride);
  await shot('foundry');

  const melt = await ev(() => {
    const B = __bot; B.leave(); B.wait(0.5);
    // The lock, the office, the door of the hall, the gap in the rail.
    B.goTo([41, 1]); B.goTo([41, -10]); B.goTo([26, -14.2]);
    const walk = B.goTo([0.75, -27.75], {near: 0.2});
    B.look(B.g.frames.smelter.toSys([0.4, 1.25, -29.1]));
    const m = B.labour.melt('smelter', 'smelter_2');
    return {walk, m, ingots: B.labour.carried('ingot'), step: B.step()};
  });
  check('the own melt: two ingots in the pack', melt.ingots.n >= 2 && melt.step === 'north', melt);
  await shot('ingots');

  const north = await ev(() => {
    const B = __bot, c = B.car('v_rover2'), f = B.g.frames.smelter.toLocal(c.pos);
    B.goTo([26, -14.2]); B.goTo([41, -10]); B.goTo([41, 1]);
    B.goTo([f[0] + 2.6, f[2]], {near: 1.2}); B.enter('v_rover2');
    const s = B.drive({place: 'works', spot: 'park_2'});
    return {s, step: B.step(), charge: B.car('v_rover2').energy};
  });
  check('by the roads to «Север»', north.step === 'make', north);
  await shot('works');

  await ev(() => { __bot.leave(); __bot.wait(0.5); });
  await enter(bot);
  const made = {...await bench(bot), step: await ev(() => __bot.step())};
  check('an own weapon from the own ingots', made.step === 'test', made);
  await shot('weapon');

  const hits = await range(bot);
  const test = await ev(() => { const B = __bot; B.wait(2); const s = B.story('forge'); return {status: s?.status, wallet: B.R.wallet(), visor: B.M.visorLines(), minutes: +(B.g.t / 60).toFixed(1)}; });
  log('the story', {minutes: test.minutes});
  check('three hits on the range, the story is done', test.status === 'done', {...test, hits});
  await shot('range');
});
