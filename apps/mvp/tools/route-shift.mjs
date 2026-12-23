// The bot of the sorting shift at «Перевал» (region/shift.rs): with the body,
// the eyes and E it works a whole shift, makes one mistake on purpose and
// catches the parcel from the wrong belt; is paid by the clerk; gives the
// parcel without a label back; takes the paid shift on the board after the
// story and gives it back. The whole story from its start: story-shift.mjs.
//
// Usage: node tools/route-shift.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=shift|prize|again]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';
import {installShift, workShift, NET, WAYS} from './shift-kit.mjs';

await runBot('route-shift', async (bot) => {
  const {opt, log, check, shot, sound, ev} = bot;
  await ev(installStory);
  await ev(installShift, [NET, WAYS]);

  if (!opt.only || opt.only === 'shift') {
    const before = await ev(() => { const B = __bot; B.jump('sorter'); return {t: B.g.t, wallet: B.R.wallet(), stage: B.l().stage, visor: B.M.visorLines()}; });
    log('at the post', before);
    const done = await workShift(bot, async (n) => {
      if (n === 2) await shot('work');
      if (n === 11) await shot('half');
      if (n === 12) await sound('of the line', 4, ['line_run']);
    });
    // With the way to the hub, the walk to the post and the pay the story is 4 to 6 minutes.
    check('the norm itself takes 2 to 4 minutes', done.time >= 2 && done.time <= 4, done.time);
    await shot('done');
    const paid = await ev(() => {
      const B = __bot, f = B.g.frames.hub;
      B.jump('sorter-done');
      const due = B.l().due, w0 = B.R.wallet();
      // The clerk's face, not the board: both close the shift.
      B.hub([[-59.9, -18.4]]);
      const spot = B.R.spot('hub', 'hub_clerk').spot;
      B.look(f.toSys([spot.pos[0], 1.35, spot.pos[2]]));
      const seen = B.M.visorLines();
      B.key('KeyE'); B.M.advance(0.4);
      const story = B.story('shift')?.reward?.credits ?? 40; // «Смена на Перевале» ends here and pays its own thanks
      return {w0, due, story, seen, got: B.R.wallet() - w0, stage: B.l().stage};
    });
    log('the counter', paid);
    check('paid by the clerk', paid.got === paid.due + paid.story && paid.due > 0 && paid.stage !== 'done', paid);
  }
  if (!opt.only || opt.only === 'prize') {
    const prize = await ev(() => {
      const B = __bot, {M, R} = B;
      B.jump('sorter-prize');
      const id = B.l().prize, t = R.st.person.world.find((x) => x.id === id);
      if (!t) throw new Error('the parcel without a label is not on the table');
      B.take(id);
      const held = B.hand()?.id === id;
      B.hub([[-1.4, -26.4], [2.2, -24], [2.2, -15.4], [-46.4, -15], [-52, -15], [-55.4, -14.4], [-55.4, -11.6], [-58.6, -11.7]]);
      const spot = R.spot('hub', 'hub_parcel_man').spot;
      B.look(B.g.frames.hub.toSys([spot.pos[0], 1.35, spot.pos[2]]));
      const seen = M.visorLines();
      B.key('KeyE'); M.advance(0.4);
      return {held, seen, end: B.l().prize_end, hand: B.hand()?.id ?? null};
    });
    check('the parcel without a label is given back', prize.held && prize.end && !prize.hand, prize);
    await shot('prize');
  }
  if (!opt.only || opt.only === 'again') {
    const again = await ev(() => {
      const B = __bot, stage = () => { B.R.refresh(); return B.l().stage; };
      B.jump('sorter-paid'); B.wait(0.4);
      const row = B.button('hub_jobs', 'Смена на сортировке'); B.wait(0.3);
      const take = B.button('hub_jobs', 'Взять'); B.wait(0.4); const taken = stage();
      const drop = B.button('hub_jobs', 'Отказаться'); B.wait(0.4);
      return {row, take, taken, drop, free: stage()};
    });
    check('after the story the shift is paid work of the board: taken and given back', again.taken === 'taken' && again.free === 'free', again);
  }
});
