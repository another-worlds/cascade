// What the bots of the sorting post share (route-shift.mjs, story-shift.mjs):
// the ways round the post and one parcel worked as a careful person would: read
// the label on the console, press the road's button, take the torn ones in both
// hands to read the inner label, carry the leaking ones and those that weigh
// wrong to the table of returns.

/** Points of the hall round the post, [x, z] of the hub, and the ways between them. */
export const NET = {post: [3.1, -29.65], light: [4.62, -30.35], gap: [4.6, -29.4], table: [0.2, -27.95], a: [1.6, -31.9], west: [1.7, -30.2], hall: [-4.5, -26.5]};
export const WAYS = [['post', 'gap'], ['gap', 'light'], ['post', 'west'], ['west', 'a'], ['west', 'table'], ['post', 'table'], ['table', 'hall']];

/* eslint-disable no-undef */
/** Runs in the page after region-bot's `install` and story-kit's `installStory`. */
export function installShift([net, ways]) {
  const B = __bot, {M, R, g} = B, S = R.shift.sorter, walk = B.walk, go = B.go;
  const need = (ok, why) => { if (!ok) throw new Error(`${why} · ${JSON.stringify(R.log.slice(-2).map((l) => [l.kind, l.ok, l.reason]))} · focus ${S.focus?.kind ?? '-'} ${S.focus?.to ?? S.focus?.id ?? ''} · hand ${B.hand()?.id ?? '-'} · ${M.visorLines().join(' / ')}`); };
  const wait = (ok, s) => { let t = 0; while (!ok() && t < s) { M.advance(0.1); t += 0.1; } return ok(); };
  Object.assign(B, {
    l: () => R.st.shift.line,
    /** Between the points of the post at a walk. */
    to: (n) => {
      B.walk = (pts, o) => walk(pts.map((p) => ({in: 'hub', at: p})), {tol: 0.14, run: false, ...o});
      try { go(net, ways, n); } finally { B.walk = walk; }
    },
    /** Along points of the hub, running. */
    hub: (pts, o) => walk(pts.map((p) => ({in: 'hub', at: p})), {tol: 0.25, ...o}),
    eye: (what, id) => { B.look(S.point(what, id)); return S.focus; },
    press: (what, id) => { const f = B.eye(what, id); need(f, `the eyes find nothing at ${what} ${id ?? ''}`); B.key('KeyE'); return f; },
    /** One parcel, from the light to its place. Returns what was done. `trap`: a wrong button first, then it is caught. */
    one: ({trap}) => {
      need(wait(() => S.now || B.l().stage !== 'work', 25), 'no parcel came to the scanner');
      if (B.l().stage !== 'work') return {done: true};
      const p = {...S.now}, off = Math.abs(p.g - p.label_g) > 400;
      M.advance(1.2); // a person reads the label first
      const press = (k) => { B.to('post'); B.press(k); };
      const atLight = () => { need(wait(() => { const q = B.l().parcels.find((x) => x.id === p.id); return q && q.at === 'in' && q.s > 21.5; }, 25), 'it does not come to the light'); };
      const grab = () => { atLight(); B.to('light'); const f = B.eye('parcel', p.id); need(f?.kind === 'parcel' && f.id === p.id, `the eyes are not on the parcel ${p.id}: ${f?.kind} ${f?.id}`); const said = M.visorLines().join(' '); need(said.includes(p.to ?? 'порван') && said.includes('E — взять'), `the visor names another parcel: ${said}`); B.key('KeyE'); M.advance(0.5); need(S.held()?.id === p.id, `not in the hands: ${JSON.stringify(R.log.at(-1))}`); };
      /** Put it on the rollers when there is room; a press while the hands move does nothing. */
      const back = (z) => {
        B.look(g.frames.hub.toSys([6, 0.957, z]));
        need(S.focus?.kind === 'spot' && S.focus.to === 'in', `the rollers are not under the eyes: ${S.focus?.kind}`);
        need(wait(() => { if (!R.hands.busy) B.key('KeyE'); return !S.held(); }, 14), 'no room on the rollers');
      };
      if (p.kind === 'leak' || off) {
        grab(); B.to('post');
        // What is inside answers to a shake.
        M.advance(0.4); B.key('KeyF'); M.advance(0.9); B.inside = M.visorLines()[0]; M.advance(0.3);
        B.to('table');
        const f = B.eye('table'); need(f?.kind === 'spot' && f.to === 'table', `the table is not under the eyes: ${f?.kind} ${f?.to}`);
        B.key('KeyE'); M.advance(0.4); B.to('post');
        return {id: p.id, how: p.kind === 'leak' ? 'leak → table' : 'mass → table', inside: B.inside};
      }
      if (!p.to) {
        grab();
        const to = S.held().to, k = S.laneOf(to);
        if (k === 'a') { B.to('gap'); B.to('a'); const f = B.eye('belt', 'a'); need(f?.kind === 'spot' && f.to === 'a', `belt А is not under the eyes: ${f?.kind} ${f?.to}`); B.key('KeyE'); M.advance(0.4); B.to('post'); return {id: p.id, how: `torn: ${to} → by hand to А`}; }
        back(-30.9);
        need(wait(() => S.now?.id === p.id, 8), 'it is not the first again');
        press(k);
        return {id: p.id, how: `torn: ${to} → back, button ${k}`};
      }
      const right = S.laneOf(p.to);
      if (trap && !p.heavy && right !== 'a') {
        press('a'); B.to('west'); B.to('a');
        need(wait(() => { const q = B.l().parcels.find((x) => x.id === p.id); return q?.at === 'a' && q.verdict === false; }, 12), 'the reader said nothing');
        const said = B.l().last?.text;
        const f = B.eye('parcel', p.id); need(f?.id === p.id, `cannot see it on belt А: ${f?.kind}`);
        B.key('KeyE'); M.advance(0.4); need(S.held()?.id === p.id, `not caught: ${JSON.stringify(R.log.at(-1))}`);
        B.to('west'); B.to('post'); B.to('light');
        back(-29.4);
        B.to('post');
        return {id: p.id, how: `wrong button on purpose (${said}), caught on А, back on the rollers`, trapped: true};
      }
      press(right);
      return {id: p.id, how: `${p.to} → ${right}`};
    },
  });
}
/* eslint-enable no-undef */

/** The whole norm from the green button to the last parcel; `on(n)` after each. Returns how it ended. */
export async function workShift({ev, log, check}, on = async () => {}) {
  await ev(() => __bot.press('start'));
  const start = await ev(() => ({stage: __bot.l().stage, n: __bot.l().parcels.length}));
  check('the green button starts the shift', start.stage === 'work' && start.n >= 4, start);
  let trapped = false, inside = '';
  for (let n = 0; n < 60; n++) {
    const r = await ev((trap) => __bot.one({trap}), !trapped && n > 4);
    if (r.done) break;
    trapped ||= !!r.trapped; inside += r.inside ?? '';
    const s = await ev(() => { const l = __bot.l(); return {ok: l.ok, bad: l.bad, due: l.due, speed: +l.speed.toFixed(2)}; });
    log(`parcel ${r.id}`, {...r, ...s});
    await on(n);
  }
  const done = await ev(() => { const l = __bot.l(); return {stage: l.stage, norm: l.norm, ok: l.ok, bad: l.bad, hand: l.hand, due: l.due, clean: l.clean, time: +(l.time / 60).toFixed(1), t: __bot.g.t}; });
  log('the end of the shift', done);
  check('the norm is done', done.stage === 'done' && done.ok >= done.norm, done);
  check('a parcel shaken in the hands tells what is wrong with it', /плещется/.test(inside) && /полупусто|доверху/.test(inside), inside);
  check('a caught mistake is not a mistake', trapped && done.bad === 0 && done.clean, done);
  return done;
}
