// What a thirsty or loaded body feels: a dry swallow, heavy breath, dusty
// edges of the view, runs that end after a few seconds. No bars over the view;
// the numbers are on the wristband (BODY-3). The core counts the water and
// says how fast the body goes (person.rs: slow, can_run, dry_run).
import {SHOTS, out, burst} from '../../audio/shots.mjs';
import {clamp} from '../../game/math.mjs';

/** From here the throat is dry; from here the run comes in bursts. */
const DRY = 40, VERY = 20, BURST = 8, REST = 6;

SHOTS.hand_breath ??= (E, t, o) => {
  // In through the nose, out through the mouth, in the helmet.
  const d = out(E, t, o, 0.04), k = o.k ?? 0.5, s = o.s ?? 1;
  burst(E, d, t, 'white', 'bandpass', 900, 1900 + 500 * k, 1.5, 0.62 * s, 0.13 + 0.12 * k, 0.28 * s);
  burst(E, d, t + 0.74 * s, 'white', 'bandpass', 1250 + 250 * k, 480, 1.1, 0.80 * s, 0.20 + 0.20 * k, 0.10 * s);
  burst(E, d, t + 0.74 * s, 'pink', 'lowpass', 520, 260, 0.8, 0.60 * s, 0.16 + 0.10 * k, 0.12 * s);
};

export function createThirst(ctx) {
  const {R, g} = ctx;
  const el = document.createElement('div');
  Object.assign(el.style, {position: 'fixed', inset: '0', pointerEvents: 'none', opacity: '0', background: 'radial-gradient(ellipse 74% 78% at center, rgba(206,170,118,0) 58%, rgba(196,156,104,0.34) 82%, rgba(150,112,72,0.72) 100%)'});
  document.body.appendChild(el);
  let shown = -1, swallow = 20, breath = 1, band = null, ran = 0, tired = 0, puff = 0, edge = 0;
  const water = () => R.st.person?.water ?? 100;
  const bandOf = (w) => (w <= 0 ? 3 : w < VERY ? 2 : w < DRY ? 1 : 0);
  const mine = () => { const p = R.st.person ?? {}; return [p.hand, ...(p.belt ?? []), ...(p.back?.items ?? [])].find((t) => t?.ml > 0) ?? null; };
  const hint = () => { const t = mine(); return t ? (ctx.held?.id === t.id ? 'F — выпить' : `${t.name}: ${R.st.person.belt?.some((x) => x?.id === t.id) ? `клавиша ${3 + R.st.person.belt.findIndex((x) => x?.id === t.id)}, потом F` : 'в рюкзаке'}`) : 'кран, автомат или чужая фляга'; };

  return {
    /** The body's own limits on the walk asked for by the keys (play.mjs). */
    gait(intent, dt) {
      const p = R.st.person;
      if (!p) return intent;
      const w = water(), two = !!(ctx.held && ctx.two(ctx.held.kind));
      const moving = Math.hypot(intent.fwd ?? 0, intent.right ?? 0) > 0.1;
      if (p.can_run === false || two || w <= 0) intent.run = false;
      if (w < VERY && intent.run && moving) {
        if (tired > 0) intent.run = false;
        else if ((ran += dt) > BURST) { tired = REST; ran = 0; }
      } else ran = Math.max(0, ran - dt * 1.3);
      if (tired > 0) tired -= dt;
      let k = clamp(p.slow ?? 1, 0.5, 1) * (two ? 0.82 : 1);
      if (w < VERY && intent.run) k *= 0.80;
      if (w <= 0) k *= 0.85;
      intent.slow = k;
      return intent;
    },
    step(dt) {
      const p = R.st.person;
      if (!p) return;
      const w = water(), b = bandOf(w), lying = g.pose?.kind === 'lie';
      if (band == null) band = b;
      if (b > band && !lying) R.toast(b === 1 ? 'Хочется пить' : b === 2 ? 'Очень хочется пить' : 'Вода в теле кончилась', hint(), 5);
      if (b !== band) { if (b > band) swallow = 0.8; band = b; }
      if (b >= 1 && (swallow -= dt) <= 0) { R.sfx('hand_drygulp', {gain: b > 1 ? 0.55 : 0.4}); swallow = b === 1 ? 170 + Math.random() * 40 : 45 + Math.random() * 30; }
      // The breath: after a run always a little, with a dry throat always and loud.
      const v = g.pose || g.seated ? 0 : Math.hypot(g.body.vel[0], g.body.vel[2]);
      puff = clamp(puff + (v > 3 ? dt / (b > 1 ? 4 : 16) : -dt / 9), 0, 1);
      const loud = Math.max(b > 1 ? 0.35 + 0.5 * puff : 0, b === 1 ? 0.55 * puff : 0, tired > 0 ? 0.9 : 0, puff > 0.55 ? (puff - 0.45) * 0.8 : 0);
      if (loud > 0.05 && (breath -= dt) <= 0) { const s = 1.05 - 0.45 * Math.max(puff, tired > 0 ? 1 : 0); R.sfx('hand_breath', {gain: 0.22 + 0.5 * loud, k: loud, s}); breath = (2.35 * s) * (b > 1 ? 1 : 1.15); }
      const want = b === 0 ? 0 : b === 1 ? 0.10 + 0.22 * (DRY - w) / (DRY - VERY) : 0.42 + 0.5 * (VERY - w) / VERY;
      edge += (want - edge) * (1 - Math.exp(-dt * 1.2));
      const k = edge * (0.90 + 0.10 * Math.sin(g.t * 2.1)) * (R.devices?.wrist?.open ? 0.4 : 1);
      if (Math.abs(k - shown) > 0.006) { shown = k; el.style.opacity = k < 0.012 ? '0' : k.toFixed(3); }
    },
    voices() {},
    draw() {},
    get band() { return band ?? 0; },
    get tired() { return tired > 0; },
    hint,
  };
}
