// The sounds of shots on things, of broken lamps, screens and crates, and of
// the guards' drone: they join the sound's one-shots (audio/shots.mjs) and
// are fired by name through W.sfx, placed where they happen.
import {SHOTS, out, tone, burst, beep, metal} from '../audio/shots.mjs';

const r = (a, b) => a + Math.random() * (b - a);

Object.assign(SHOTS, {
  /** A bolt on metal: a crack and a ring; o.ric: it glances off with a falling whine. */
  hitMetal(E, t, o) {
    const d = out(E, t, o), k = o.big ? 0.55 : 1;
    burst(E, d, t, 'white', 'highpass', 2600 * k, 1500 * k, 0.8, 0.08, 0.42, 0.0005);
    metal(E, d, t, r(560, 980) * k, 0.4, 0.13, [1, 2.31, 4.17]);
    tone(E, d, t, 'sine', 190 * k, 70 * k, 0.12, 0.3, 0.001);
    if (o.ric) { const f = r(2300, 3900); tone(E, d, t + 0.012, 'sine', f, f * 0.24, r(0.4, 0.7), 0.055, 0.012); tone(E, d, t + 0.02, 'triangle', f * 0.74, f * 0.2, 0.5, 0.02, 0.02); }
  },
  /** On concrete or rock: a dry crack, then crumbs. */
  hitStone(E, t, o) {
    const d = out(E, t, o), k = o.big ? 0.5 : 1;
    burst(E, d, t, 'white', 'bandpass', 2900 * k, 1100 * k, 0.9, 0.07, 0.5, 0.0005);
    burst(E, d, t, 'brown', 'lowpass', 900 * k, 200, 0.8, 0.16, 0.55, 0.001);
    for (let i = 0; i < 5; i++) burst(E, d, t + 0.07 + i * r(0.03, 0.07), 'white', 'bandpass', r(2400, 5200), 2200, 2.4, 0.018, 0.09, 0.0005);
  },
  /** In regolith: a soft thump and falling dust. */
  hitDust(E, t, o) {
    const d = out(E, t, o), k = o.big ? 0.5 : 1;
    burst(E, d, t, 'brown', 'lowpass', 700 * k, 120, 0.7, 0.24, 0.8, 0.002);
    tone(E, d, t, 'sine', 120 * k, 46 * k, 0.2, 0.4, 0.002);
    burst(E, d, t + 0.05, 'pink', 'bandpass', 2600, 1500, 0.8, 0.5, 0.06, 0.05);
  },
  /** Glass: a bright snap and shards. */
  hitGlass(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 4200, 3000, 0.7, 0.06, 0.4, 0.0004);
    for (let i = 0; i < 9; i++) metal(E, d, t + 0.02 + i * r(0.015, 0.05), r(2300, 5200), 0.16, 0.035, [1, 1.62]);
  },
  /** A suit or a body: dull. */
  hitBody(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'brown', 'lowpass', 620, 160, 0.8, 0.16, 0.7, 0.001);
    burst(E, d, t, 'pink', 'bandpass', 1500, 800, 1.2, 0.06, 0.2, 0.001);
  },
  /** A lamp bursts: a pop, glass, the arc dies. */
  lampPop(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 1800, 900, 0.7, 0.05, 0.6, 0.0004);
    tone(E, d, t, 'sine', 320, 70, 0.09, 0.4, 0.001);
    for (let i = 0; i < 7; i++) metal(E, d, t + 0.05 + i * r(0.03, 0.09), r(2600, 5600), 0.13, 0.03, [1, 1.5]);
    for (let i = 0; i < 3; i++) burst(E, d, t + 0.12 + i * 0.09, 'white', 'bandpass', 5200, 3800, 2, 0.03, 0.14, 0.0005);
  },
  /** A screen dies: a crack, a short, a tone that sinks. */
  screenOut(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 3200, 1800, 0.7, 0.07, 0.45, 0.0005);
    for (let i = 0; i < 4; i++) beep(E, d, t + 0.05 + i * r(0.04, 0.09), 100, 0.025, 0.09, 'sawtooth');
    tone(E, d, t + 0.1, 'sine', 900, 60, 0.7, 0.09, 0.01);
  },
  /** It comes back: a relay and a rising chime. */
  screenBack(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 3000, 3000, 1, 0.02, 0.2, 0.0005);
    beep(E, d, t + 0.09, 660, 0.05, 0.05); beep(E, d, t + 0.18, 990, 0.06, 0.05); beep(E, d, t + 0.27, 1320, 0.1, 0.05);
  },
  /** A crate breaks open: boards of composite, its goods on the floor. */
  crateBreak(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'bandpass', 1500, 500, 0.8, 0.14, 0.7, 0.001);
    burst(E, d, t, 'brown', 'lowpass', 600, 90, 0.8, 0.45, 0.9, 0.002);
    for (let i = 0; i < 7; i++) metal(E, d, t + 0.1 + i * r(0.05, 0.12), r(300, 900), 0.2, 0.06, [1, 1.7, 2.9]);
  },
  /** The drone's bolt: short and clean. */
  droneShot(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sawtooth', 1700, 260, 0.12, 0.09, 0.001);
    burst(E, d, t, 'white', 'bandpass', 3800, 1600, 1, 0.07, 0.16, 0.0005);
  },
  /** The guards' speaker opens: three steps down, a hall behind it. */
  speaker(E, t, o) {
    const d = out(E, t, {...o, wet: 0.35});
    beep(E, d, t, 880, 0.16, 0.08); beep(E, d, t + 0.2, 698, 0.16, 0.08); beep(E, d, t + 0.4, 587, 0.28, 0.08);
    burst(E, d, t + 0.72, 'pink', 'bandpass', 1500, 1500, 3, 0.25, 0.05, 0.05);
  },
  /** People cry out and duck: a rustle and a murmur, no words. */
  crowdFear(E, t, o) {
    const d = out(E, t, {...o, wet: 0.25});
    for (let i = 0; i < 5; i++) { const f = r(260, 620), a = t + i * r(0.03, 0.14); tone(E, d, a, 'triangle', f, f * r(1.25, 1.7), 0.22, 0.03, 0.03); burst(E, d, a, 'pink', 'bandpass', f * 3.4, f * 2.6, 3, 0.26, 0.05, 0.03); }
    burst(E, d, t + 0.1, 'brown', 'lowpass', 500, 200, 0.8, 0.5, 0.25, 0.05);
  },
});
