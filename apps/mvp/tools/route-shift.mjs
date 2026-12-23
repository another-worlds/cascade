// The bot of the sorting shift at «Перевал» (the story «Смена на Перевале»):
// with the body, the eyes and E it works a whole shift as a careful person
// would: reads the label on the console, presses the road's button, takes the
// torn ones in both hands to read the inner label, carries the leaking ones
// and those that weigh wrong to the table of returns; makes one mistake on
// purpose and catches the parcel from the wrong belt; is paid at the counter;
// gives the parcel without a label back.
//
// Usage: node tools/route-shift.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=shift|prize]
import {runBot} from './region-bot.mjs';

const NET = {post: [3.1, -29.65], light: [4.62, -30.35], gap: [4.6, -29.4], table: [0.2, -27.95], a: [1.6, -31.9], west: [1.7, -30.2], hall: [-4.5, -26.5]};
const WAYS = [['post', 'gap'], ['gap', 'light'], ['post', 'west'], ['west', 'a'], ['west', 'table'], ['post', 'table'], ['table', 'hall']];

await runBot('route-shift', async ({opt, log, check, shot, sound, ev}) => {
  await ev(([net, ways]) => {
    const B = __bot, {M, R, g} = B, S = R.shift.sorter;
    const need = (ok, why) => { if (!ok) throw new Error(`${why} · ${JSON.stringify(R.log.slice(-2).map((l) => [l.kind, l.ok, l.reason]))} · focus ${S.focus?.kind ?? '-'} ${S.focus?.to ?? S.focus?.id ?? ''} · hand ${B.hand()?.id ?? '-'} · ${M.visorLines().join(' / ')}`); };
    Object.assign(B, {
      l: () => R.st.shift.line,
      to: (n) => B.go(net, ways, n),
      eye: (what, id) => { B.look(S.point(what, id)); return S.focus; },
      press: (what, id) => { const f = B.eye(what, id); need(f, `the eyes find nothing at ${what} ${id ?? ''}`); B.key('KeyE'); return f; },
      told: [],
      /** One parcel, from the light to its place. Returns what was done. */
      one: ({trap}) => {
        const wait = (ok, s) => { let t = 0; while (!ok() && t < s) { M.advance(0.1); t += 0.1; } return ok(); };
        need(wait(() => S.now || B.l().stage !== 'work', 25), 'no parcel came to the scanner');
        if (B.l().stage !== 'work') return {done: true};
        const p = {...S.now}, off = Math.abs(p.g - p.label_g) > 400;
        M.advance(1.2); // a person reads the label first
        const press = (k) => { B.to('post'); B.press(k); };
        const atLight = () => { need(wait(() => { const q = B.l().parcels.find((x) => x.id === p.id); return q && q.at === 'in' && q.s > 21.5; }, 25), 'it does not come to the light'); };
        const grab = () => { atLight(); B.to('light'); const f = B.eye('parcel', p.id); need(f?.kind === 'parcel' && f.id === p.id, `the eyes are not on the parcel ${p.id}: ${f?.kind} ${f?.id}`); B.key('KeyE'); M.advance(0.5); need(S.held()?.id === p.id, `not in the hands: ${JSON.stringify(R.log.at(-1))}`); };
        if (p.kind === 'leak' || off) {
          grab(); B.to('post'); B.to('table'); const f = B.eye('table'); need(f?.kind === 'spot' && f.to === 'table', `the table is not under the eyes: ${f?.kind} ${f?.to}`);
          B.key('KeyE'); M.advance(0.4); B.to('post');
          return {id: p.id, how: p.kind === 'leak' ? 'leak → table' : 'mass → table'};
        }
        if (!p.to) {
          grab();
          const to = S.held().to, k = S.laneOf(to);
          if (k === 'a') { B.to('gap'); B.to('a'); const f = B.eye('belt', 'a'); need(f?.kind === 'spot' && f.to === 'a', `belt А is not under the eyes: ${f?.kind} ${f?.to}`); B.key('KeyE'); M.advance(0.4); B.to('post'); return {id: p.id, how: `torn: ${to} → by hand to А`}; }
          // Back on the scales, then the button.
          const f = B.eye('parcel', p.id) ?? null; void f;
          B.look(g.frames.hub.toSys([6, 0.957, -30.9])); need(S.focus?.kind === 'spot' && S.focus.to === 'in', `the rollers are not under the eyes: ${S.focus?.kind}`);
          need(wait(() => { if (!R.hands.busy) B.key('KeyE'); return !S.held(); }, 8), 'no room on the rollers');
          need(wait(() => S.now?.id === p.id, 8), 'it is not the first again');
          press(k);
          return {id: p.id, how: `torn: ${to} → back, button ${k}`};
        }
        const right = S.laneOf(p.to);
        if (trap && !p.heavy && right !== 'a') {
          // The wrong button on purpose, then the parcel is caught on belt А.
          press('a'); B.to('west'); B.to('a');
          need(wait(() => { const q = B.l().parcels.find((x) => x.id === p.id); return q?.at === 'a' && q.verdict === false; }, 12), 'the reader said nothing');
          const said = B.l().last?.text;
          const f = B.eye('parcel', p.id); need(f?.id === p.id, `cannot see it on belt А: ${f?.kind}`);
          B.key('KeyE'); M.advance(0.4); need(S.held()?.id === p.id, `not caught: ${JSON.stringify(R.log.at(-1))}`);
          B.to('west'); B.to('post'); B.to('light'); B.look(g.frames.hub.toSys([6, 0.957, -29.4]));
          need(S.focus?.kind === 'spot' && S.focus.to === 'in', 'no rollers under the eyes');
          need(wait(() => { if (!R.hands.busy) B.key('KeyE'); return !S.held(); }, 14), 'no room on the rollers');
          B.to('post');
          return {id: p.id, how: `wrong button on purpose (${said}), caught on А, back on the rollers`, trapped: true};
        }
        press(right);
        return {id: p.id, how: `${p.to} → ${right}`};
      },
    });
  }, [NET, WAYS]);

  if (!opt.only || opt.only === 'shift') {
    const before = await ev(() => { const B = __bot; B.jump('sorter'); return {t: B.g.t, wallet: B.R.wallet(), stage: B.l().stage, visor: B.M.visorLines()}; });
    log('at the post', before);
    await ev(() => __bot.press('start'));
    const start = await ev(() => ({stage: __bot.l().stage, n: __bot.l().parcels.length}));
    check('the green button starts the shift', start.stage === 'work' && start.n >= 4, start);
    let trapped = false, n = 0;
    for (; n < 60; n++) {
      const r = await ev((trap) => __bot.one({trap}), !trapped && n > 4);
      if (r.done) break;
      trapped ||= !!r.trapped;
      const s = await ev(() => { const l = __bot.l(); return {ok: l.ok, bad: l.bad, due: l.due, speed: +l.speed.toFixed(2)}; });
      log(`parcel ${r.id}`, {...r, ...s});
      if (n === 2) await shot('work');
      if (n === 11) await shot('half');
      if (n === 12) await sound('of the line', 4, ['line_run']);
    }
    const done = await ev(() => { const l = __bot.l(); return {stage: l.stage, ok: l.ok, bad: l.bad, hand: l.hand, due: l.due, clean: l.clean, time: +(l.time / 60).toFixed(1), t: __bot.g.t}; });
    log('the end of the shift', done);
    check('the norm is done', done.stage === 'done' && done.ok >= 20, done);
    check('a caught mistake is not a mistake', trapped && done.bad === 0 && done.clean, done);
    // With the way to the hub, the walk to the post and the pay the story is 4 to 6 minutes.
    check('the norm itself takes 2 to 4 minutes', done.time >= 2 && done.time <= 4, done.time);
    await shot('done');
    const paid = await ev(() => {
      const B = __bot, w = B.R.wallet(), f = B.g.frames.hub;
      B.jump('sorter-done');
      const l = B.l(), due = l.due, w0 = B.R.wallet();
      // The counter: the face of Вера Лис, or the board beside her.
      B.walk([[-59.9, -18.4]]);
      const spot = B.R.spot('hub', 'hub_clerk').spot;
      B.look(f.toSys([spot.pos[0], 1.35, spot.pos[2]]));
      const seen = B.M.visorLines();
      B.key('KeyE'); B.M.advance(0.4);
      const story = B.R.st.story?.list?.find((s) => s.id === 'shift')?.reward?.credits ?? 40; // «Смена на Перевале» ends here and pays its own thanks
      return {w, w0, due, story, seen, got: B.R.wallet() - w0, stage: B.l().stage};
    });
    log('the counter', paid);
    check('paid at the counter', paid.got === paid.due + paid.story && paid.due > 0 && paid.stage !== 'done', paid);
  }
  if (!opt.only || opt.only === 'prize') {
    const prize = await ev(() => {
      const B = __bot, {M, R} = B;
      B.jump('sorter-prize');
      const id = B.l().prize, t = R.st.person.world.find((x) => x.id === id);
      if (!t) throw new Error('the parcel without a label is not on the table');
      B.take(id);
      const held = B.hand()?.id === id;
      B.walk([[-3.2, -27.5], [-9, -27.5], [-9.4, -18.2], [-40, -18], [-46.4, -15], [-52, -15], [-55.4, -14.4], [-55.4, -11.6], [-58.6, -11.7]], {max: 160, run: true});
      const spot = R.spot('hub', 'hub_parcel_man').spot;
      B.look(B.g.frames.hub.toSys([spot.pos[0], 1.35, spot.pos[2]]));
      const seen = M.visorLines();
      B.key('KeyE'); M.advance(0.4);
      return {held, seen, end: B.l().prize_end, hand: B.hand()?.id ?? null};
    });
    check('the parcel without a label is given back', prize.held && prize.end && !prize.hand, prize);
    await shot('prize');
  }
});
