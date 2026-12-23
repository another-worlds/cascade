// What one hears when a weapon folds, comes apart and goes together: every
// joint has two sounds, the way (a slide, a thread, a hinge) and the end of
// it (a click that says «locked»), so the work can be done with the eyes shut.
import {SHOTS, out, tone, burst, metal} from '../../audio/shots.mjs';

/** A click with a body: `f` its pitch, `d` how heavy it is. */
const click = (E, o, t, f, d = 1) => {
  burst(E, o, t, 'white', 'bandpass', f * 1.5, f * 0.8, 1.8, 0.02, 0.62 * d, 0.0005);
  tone(E, o, t, 'sine', f * 0.13, f * 0.05, 0.075, 0.5 * d, 0.001);
  metal(E, o, t + 0.002, f * 0.62, 0.12, 0.08 * d, [1, 1.72, 2.6]);
};
const slide = (E, o, t, a, b, s, g) => burst(E, o, t, 'pink', 'bandpass', a, b, 1.3, s, g, 0.014);

Object.assign(SHOTS, {
  /** The two latches of the case, one after the other. */
  gkCase(E, t, o) { const d = out(E, t, o); click(E, d, t, 1900, 0.8); click(E, d, t + 0.085, 2150, 0.8); },
  /** The lid on its hinge: air goes in under it. */
  gkLid(E, t, o) { const d = out(E, t, o); slide(E, d, t, 380, 760, 0.42, 0.2); slide(E, d, t + 0.05, 1900, 2700, 0.3, 0.035); },
  /** The clamps: a small servo that ends on a soft stop. */
  gkClamp(E, t, o) {
    const d = out(E, t, o), s = o.s ?? 0.32;
    tone(E, d, t, 'sawtooth', 190, 330, s, 0.075, 0.02); tone(E, d, t, 'triangle', 380, 660, s, 0.06, 0.02);
    burst(E, d, t + s, 'brown', 'lowpass', 700, 200, 0.9, 0.06, 0.5, 0.002); tone(E, d, t + s, 'sine', 170, 80, 0.07, 0.34, 0.001);
  },
  /** The barrel goes in, and turns until it locks. */
  gkBarrel(E, t, o) { const d = out(E, t, o); slide(E, d, t, 900, 2300, 0.3, 0.3); metal(E, d, t + 0.26, 1250, 0.16, 0.09, [1, 1.6, 2.5]); },
  gkLock(E, t, o) { const d = out(E, t, o); slide(E, d, t, 2600, 1500, 0.06, 0.22); click(E, d, t + 0.03, 2300, 1); },
  /** The coil block is pressed home. */
  gkCoil(E, t, o) { const d = out(E, t, o); click(E, d, t, 1650, 1.25); tone(E, d, t + 0.02, 'sine', 620, 940, 0.09, 0.05, 0.01); },
  /** One turn of the wrist on a thread. */
  gkThread(E, t, o) { const d = out(E, t, o); for (let i = 0; i < 4; i++) burst(E, d, t + i * 0.034, 'white', 'bandpass', 3300 + i * 160, 2500, 4, 0.013, 0.15, 0.0008); slide(E, d, t, 1700, 2300, 0.14, 0.09); },
  /** The butt's tongue goes in; its latch shuts. */
  gkTongue(E, t, o) { const d = out(E, t, o); slide(E, d, t, 700, 1300, 0.12, 0.3); burst(E, d, t + 0.1, 'brown', 'lowpass', 900, 260, 0.8, 0.05, 0.4, 0.001); },
  gkLatch(E, t, o) { const d = out(E, t, o); click(E, d, t, 1450, 1.15); metal(E, d, t + 0.012, 1500, 0.22, 0.07, [1, 1.62, 2.4]); },
  /** A hinge that swings. */
  gkSwing(E, t, o) { const d = out(E, t, o); slide(E, d, t, 420, 900, 0.3, 0.17); burst(E, d, t + 0.02, 'white', 'highpass', 4600, 3400, 0.8, 0.2, 0.035, 0.03); },
  /** Something goes back where the hand cannot be stopped: the hold lets go. */
  gkFree(E, t, o) { const d = out(E, t, o); click(E, d, t, 2050, 0.75); },
  /** The current of the test: three lamps, each a step higher. */
  gkLamp(E, t, o) { const d = out(E, t, o), f = [880, 1108, 1318][o.k ?? 0] ?? 880; tone(E, d, t, 'sine', f, f, 0.12, 0.16, 0.003); tone(E, d, t, 'triangle', f * 2, f * 2, 0.05, 0.05, 0.002); },
});
