// The multitool and the long weapons are things like any other (ADR 0090): key
// 1 takes the multitool from where it is worn, key 2 what hangs on the two
// mounts beside the pack. What the core says is in the hand decides what works:
// `W.tool` is 'beam' while the hand holds the multitool, 'carbine' while it
// holds the carbine, and null when it holds something else, when the player
// sits at a wheel, is taken by the law, has the pack open, or while the arm
// carries the tool itself (put down, thrown, on its way to the back).
//
//   R.hands.tools.raise(kind) — into the hand at once ('multitool', 'carbine')
//   R.hands.tools.rest() — what works in the hand goes where it is worn, at once
//   R.hands.tools.long(on) — the carbine up or away (work/fight.mjs, `toggle`)
const TOOL = {multitool: 'beam', carbine: 'carbine'};
const SAYS = {
  beam: ['Мультитул: луч', 'ЛКМ (держать) — взять · колесо — дальше/ближе · R — повернуть'],
  carbine: ['Карабин в руках', 'ЛКМ — огонь · ПКМ — прицел · R — перезарядка'],
};

export function createTools(ctx) {
  const {R, rig, g} = ctx, W = R.W;
  const S = {low: false, id: null, last: null, used: [], round: 0, seat: false};
  const person = () => ctx.person();
  const worn = () => { const p = person(); return [p.sling, p.sling2].filter(Boolean); };
  const inPack = () => person().back?.items ?? [];
  const isLong = (d) => d?.slot === 'sling';
  const deny = (a, b = '') => { R.toast(a, b); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; };
  const riding = () => !!R.vehicles?.riding;

  /** What works in the hand now. */
  function want() {
    const h = ctx.held;
    if (!h || !TOOL[h.kind] || h.data.folded || R.gunkit?.odd?.(h) || S.low || ctx.pack?.on) return null; // folded, moving in its joints, in parts: a thing (gunkit/fold.mjs)
    if (g.seated || riding() || R.st.law?.status === 'arrest') return null;
    if (rig.cur && S.id !== h.id) return null; // it comes up when the arm that took it is back
    return TOOL[h.kind];
  }
  function set(w, say) {
    if (W.tool === w) return;
    if (W.tool === 'beam' && W.items?.held.id) W.items.release();
    W.tool = w;
    if (W.fight) W.fight.carbine = w === 'carbine';
    if (!w) return;
    if (say) { R.toast(SAYS[w][0], SAYS[w][1] + (R.gunkit?.fold?.folds(ctx.held.data) ? ' · F — сложить' : ''), 2.5); if (w === 'carbine') W.sfx?.('draw', {gain: 0.6}); else R.sfx('hand_stow', {where: 'belt', gain: 0.45, out: true}); }
  }
  /** Follow the hand. */
  function step() {
    if (S.low && !rig.cur) S.low = false;
    const h = ctx.held, w = want(), fresh = !!w && S.id !== h.id;
    set(w, fresh);
    if (!h || !TOOL[h.kind]) S.id = null; else if (w) S.id = h.id;
    if (h && isLong(h.data) && S.last !== h.id) { S.last = h.id; S.used = [...S.used.filter((x) => x !== h.id), h.id].slice(-6); }
    if (!h || !isLong(h.data)) S.round = 0;
    // Who sits down at a helm or in a car has free hands: the tool goes where it is worn.
    const sits = g.seated || riding();
    if (sits && !S.seat && h && (TOOL[h.kind] || h.data.class === 'weapon')) ctx.send('thing_stow', {}, null, {quiet: true});
    S.seat = sits;
  }

  /** At once, without the arm's way to the back or the belt: the tool itself comes up. */
  function take(d) {
    S.low = false;
    const r = ctx.send('thing_draw', {thing: d.id}, null);
    if (r.ok) { if (r.away) ctx.away(r.away); step(); }
    return r.ok;
  }
  function away() {
    const was = W.tool, h = ctx.held;
    if (!was) return ctx.stow({});
    const r = ctx.send('thing_stow', {}, null);
    if (!r.ok) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    ctx.away(h.id); S.round = 0; step();
    R.toast(was === 'carbine' ? 'Карабин убран' : 'Мультитул убран', '', 2.5);
    if (was === 'carbine') W.sfx?.('holster', {gain: 0.6}); else R.sfx('hand_stow', {where: ctx.whereOf(r.to), gain: 0.5});
    return true;
  }
  const full = () => ctx.held && ctx.two(ctx.held.kind);
  const find = (kind) => { const p = person(); return [...(p.belt ?? []), p.hip, ...worn(), ...inPack()].find((d) => d?.kind === kind) ?? null; };
  /** A quick one comes up by itself, the others are brought by the arm; in a cab nothing works in the hand, so all of them are. */
  const bring = (d) => (TOOL[d.kind] && !d.folded && !ctx.pack.on && !full() && !riding() ? (take(d), true) : ctx.draw(d, {thing: d.id}, ctx.whereOf(d.loc)));

  /** Key 1: the multitool, from wherever it is on the person. */
  function multitool() {
    if (full()) return deny('Руки заняты', 'X — поставить');
    if (ctx.held?.kind === 'multitool') return away();
    const d = find('multitool');
    if (!d) return deny('Мультитула при себе нет', 'он лежит там, где вы его оставили, или его продают в лавке');
    return bring(d);
  }
  /**
   * Key 2: the long one used last, again — the other one, again — free hands.
   * With one in the hand and one on each mount there is no place to put the
   * third: then the key goes round the three, the one longest out of the hand first.
   */
  function long() {
    if (full()) return deny('Руки заняты', 'X — поставить');
    const h = ctx.held, has = isLong(h?.data) ? h : null, on = worn();
    if (has) {
      if (!on.length) return away();
      if (S.round > on.length) {
        const bag = person().back;
        if (on.length < 2 || (bag && !ctx.wrong(has.data, bag))) return away();
        S.round = 1;
      }
      S.round = Math.max(1, S.round) + 1;
      return bring(on.reduce((a, b) => (S.used.indexOf(b.id) < S.used.indexOf(a.id) ? b : a)));
    }
    const all = [...on, ...inPack().filter(isLong)], d = all.find((x) => x.id === S.last) ?? all[0];
    if (!d) return deny('Длинного оружия при себе нет', person().hip ? 'на бедре пистолет: Q' : '');
    S.round = 1;
    return bring(d);
  }
  return {
    S, step, find, bring,
    rest() {
      if (!ctx.held || !TOOL[ctx.held.kind]) return true;
      const was = W.tool, r = ctx.send('thing_stow', {}, null, {quiet: true});
      if (r.ok && was === 'carbine') W.sfx?.('holster', {gain: 0.6});
      step();
      return r.ok;
    },
    /** The arm itself carries what it holds: the tool is a thing for as long. */
    low() { if (ctx.held && TOOL[ctx.held.kind]) { S.low = true; set(null); } },
    press(code) {
      if (code !== 'Digit1' && code !== 'Digit2') return false;
      return ctx.soon(code === 'Digit1' ? multitool : long);
    },
    /** For the debugger and other parts: this one is in the hand now, or it is not on the person (false). */
    raise(kind) {
      if (ctx.held?.kind === kind) { S.low = false; step(); return true; }
      const d = find(kind);
      return !!d && take(d);
    },
    /** The carbine up (true) or away (false). */
    long(on) {
      const up = ctx.held?.kind === 'carbine';
      if (on === up) return up;
      if (up) return away();
      return this.raise('carbine') || deny('Карабина при себе нет');
    },
  };
}
