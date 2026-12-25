// The mechanic in the yard of «Север» who teaches to mend (ADR 0103): a word
// with her by E, her look that follows who works, the debugger's starts of the
// day. What she asks and when is the core's (region/helper.rs); her words come
// as a voice on the visor (story.mjs).
import {dist} from '../game/math.mjs';

export function createHelper(R) {
  const {g} = R, S = () => R.st.helper;
  /** She as she is drawn, and the point of her head in the system frame. */
  function her() {
    const h = S();
    if (!h?.there) return null;
    const r = R.folk?.find?.(h.npc), F = g.frames.works;
    if (!r?.p || r.p.dead || r.p.gone || !F) return null;
    return {r, F, p: F.toSys([r.p.x, (r.y ?? 0) + 1.35, r.p.z])};
  }
  let aim = null, rest = null;
  const able = () => !g.seated && !g.anim && !g.pose && !R.diag?.engine?.knee?.on && !R.diag?.engine?.hold;
  const LINES = {
    take: 'E — взяться за работу: две поломки, 120 кр', teach: 'E — спросить, что дальше', alone: 'E — спросить', card: 'E — взять карточку', lid: 'E — спросить про карточку', done: 'E — поздороваться',
  };
  return {
    /** Asked before the hands: with a case in the hand one can talk to her too, and sees it. */
    ahead: 1,
    /** She is a person to talk to before she is anything else, but a vehicle's door may be nearer. */
    step(dt) {
      aim = null;
      const w = her();
      if (!w) return;
      const e = R.eyeDir().eye, d = dist(w.p, e);
      // Who is near is looked at: she turns, slowly, and back when nobody is there.
      rest ??= w.r.p.yaw;
      const l = w.F.toLocal(e), to = d < 9 ? Math.atan2(-(l[0] - w.r.p.x), -(l[2] - w.r.p.z)) : rest, off = Math.atan2(Math.sin(to - w.r.p.yaw), Math.cos(to - w.r.p.yaw));
      w.r.p.yaw += off * (1 - Math.exp(-dt * 2.2));
      if (able() && d < 3.1) aim = R.gaze([{p: w.p, r: 0.34, reach: 3.0}], 'helper');
    },
    press(code) {
      if (code !== 'KeyE' || !aim || !R.mine('helper')) return false;
      const v = R.act('helper_talk', {}, aim.p, 3.0);
      if (v.ok) { R.sfx(v.step === 'card' ? 'forgeTake' : 'soft', {gain: 0.4}); R.refresh(); }
      return true;
    },
    prompt() {
      if (!aim || !R.mine('helper')) return null;
      return [`${S().name ?? 'Механик'}, механик`, LINES[S().step] ?? ''];
    },
    jumps: [
      {id: 'helper', label: 'Помощник на день: механик во дворе мехцеха', stage: 'start'},
      {id: 'helper_second', label: 'Помощник на день: вторая поломка, без подсказок', stage: 'second'},
      {id: 'helper_card', label: 'Помощник на день: расчёт и карточка', stage: 'card'},
    ].map((j) => ({group: 'stories', scenario: 'helper', at: {place: 'works', x: -5.2, z: 19.8, look: [-7.4, 1.3, 16.6]}, after: () => R.refresh(), ...j})),
  };
}
