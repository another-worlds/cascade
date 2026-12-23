// The bot of the story «Смена на Перевале» (docs/plans/gameplay/README.md):
// from its card on the start screen to the pay, with the body, the eyes and E.
// No warps after the start.
//
//   at the board of the hub's lobby → the job by E on its screen → along the
//   yellow line on the floor to the post → the green button → the norm of
//   twenty: buttons, torn labels, leaks, a wrong mass, one own mistake caught
//   in time → back along the line → the pay on the board → the story is done,
//   the wallet and the trust of «Перевал» are up, the shift is paid work now
//
// Usage: node tools/story-shift.mjs BUILD_DIR OUT_DIR [--shots=0]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';
import {installShift, workShift, NET, WAYS} from './shift-kit.mjs';

/** The painted line from the board to the post (region/sorter-body.mjs draws it). */
const LINE = [[-59.6, -18.6], [-51.6, -18.4], [-51.2, -15.2], [-46.4, -15.1], [2.2, -15.4], [2.2, -27.4]];

await runBot('story-shift', async (bot) => {
  const {log, check, shot, ev} = bot;
  await ev(installStory);
  await ev(installShift, [NET, WAYS]);
  // Everything the visor has said on the way.
  await ev(() => {
    const B = __bot, wait = B.wait;
    B.said = [];
    B.note = () => { const s = B.M.visorLines().filter(Boolean).join(' / '); if (s && !B.said.includes(s)) B.said.push(s); };
    B.wait = (s) => { for (let t = s; t > 1e-6; t -= 0.1) { wait(Math.min(0.1, t)); B.note(); } };
    B.trust = () => B.R.st.law?.rep?.pereval ?? null;
  });

  const first = await ev(() => {
    const B = __bot, {start} = B.M;
    // As a player begins it: the card of the start screen.
    start.open(true); const card = start.pick('shift'), shut = !start.shown;
    B.M.advance(0.4); B.R.refresh(); B.wait(1);
    return {card, shut, t: B.g.t, step: B.step(), stage: B.l().stage, buttons: B.R.screens.buttons('hub_jobs'), said: B.said, wallet: B.R.wallet(), trust: B.trust(), pos: B.g.body.pos.map((v) => +v.toFixed(1)), frame: B.g.frame.id}; });
  log('at the board', first);
  check('the story begins before the board, the job is not taken yet', first.step === 'take' && first.stage === 'free' && first.frame === 'hub', first);
  await shot('board');
  const take = await ev(() => {
    const B = __bot; B.said.length = 0;
    const row = B.button('hub_jobs', 'Смена на Перевале'); B.wait(0.4);
    const b = B.button('hub_jobs', 'Взять'); B.wait(1);
    return {row, b, step: B.step(), stage: B.l().stage};
  });
  check('the job is taken by E on the board', take.step === 'start' && take.stage === 'taken', take);
  await shot('taken');
  const way = await ev(([line]) => {
    const B = __bot;
    const s = B.hub(line.slice(0, 3)); B.look(B.g.frames.hub.toSys([-40, 1.2, -15.4]));
    return {s, said: B.said};
  }, [LINE]);
  log('through the lobby', way);
  await shot('door');
  const hall = await ev(([line]) => { const B = __bot; const s = B.hub(line.slice(3)); B.look(B.R.shift.sorter.point('start')); B.wait(0.3); return {s, said: B.said, pos: B.g.body.pos.map((v) => +v.toFixed(1))}; }, [LINE]);
  log('at the end of the yellow line', hall);
  check('the visor names the place and the line that leads there', hall.said.some((x) => /больш\S+ зал/i.test(x) && /линии/.test(x)), hall.said);
  await shot('post');
  const mine = await ev(() => { const B = __bot; B.to('post'); B.eye('start'); return {visor: B.M.visorLines()}; });
  check('at the post the eyes find the green button', mine.visor.some((x) => /E — начать/.test(x)), mine);
  const done = await workShift(bot, async (n) => { if (n === 3) await shot('work'); });
  const step = await ev(() => __bot.step());
  check('the story asks for the pay now', step === 'pay', step);
  await shot('done');
  const back = await ev(([line]) => {
    const B = __bot; B.said.length = 0;
    B.to('table'); const s = B.hub([[2.2, -26.6], ...line.slice(0, 5).reverse(), [-59.6, -20.1]]);
    return {s, said: B.said, w: B.R.wallet(), trust: B.trust()};
  }, [LINE]);
  log('back at the board', back);
  const paid = await ev(() => {
    const B = __bot;
    const row = B.button('hub_jobs', 'Расчёт за смену'); B.wait(0.4);
    const b = B.button('hub_jobs', 'Получить'); B.wait(1);
    const s = B.story('shift');
    return {row, b, w: B.R.wallet(), trust: B.trust(), status: s?.status, reward: s?.reward?.credits, t: B.g.t};
  });
  await shot('paid');
  log('the pay', {...paid, minutes: +((paid.t - first.t) / 60).toFixed(1)});
  check('the story is done', paid.status === 'done', paid);
  check('the wallet is up by the pay and the thanks', paid.w === back.w + done.due + (paid.reward ?? 0) && done.due > 0, {had: back.w, due: done.due, ...paid});
  check('«Перевал» trusts more', paid.trust > back.trust, {had: back.trust, ...paid});
  check('the whole story takes 3 to 8 minutes', (paid.t - first.t) / 60 > 3 && (paid.t - first.t) / 60 < 8, (paid.t - first.t) / 60);
  const next = await ev(() => { const B = __bot; B.wait(6); return {buttons: B.R.screens.buttons('hub_jobs'), said: B.said}; });
  log('after it', next);
  check('the shift is plain paid work now', next.buttons.some((x) => x.includes('Смена на сортировке')), next.buttons);
});
