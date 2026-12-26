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
  /** The cockpit's own voice, by kind: warnings, keys, the start, faults. */
  cockpit(E, t, o) {
    const d = out(E, t, o);
    switch (o.kind) {
      // Red: two falling tones, hard; amber: one soft pair.
      case 'red': for (let i = 0; i < 2; i++) { beep(E, d, t + i * 0.17, 988, 0.075, 0.075, 'square'); beep(E, d, t + 0.08 + i * 0.17, 740, 0.075, 0.075, 'square'); } break;
      case 'amber': beep(E, d, t, 660, 0.12, 0.07); beep(E, d, t + 0.17, 660, 0.16, 0.05); break;
      case 'hot': for (let i = 0; i < 3; i++) beep(E, d, t + i * 0.12, 520 - i * 70, 0.1, 0.08, 'triangle'); burst(E, d, t, 'pink', 'bandpass', 2600, 900, 0.8, 0.9, 0.12, 0.05); break;
      // A wall comes nearer (o.k 0…1): short, higher as it comes.
      case 'near': beep(E, d, t, 1180 + 420 * (o.k ?? 0.5), 0.04, 0.05, 'triangle'); break;
      // Keys and wheels.
      case 'pip': beep(E, d, t, 620 + 160 * (o.n ?? 1), 0.035, 0.07); burst(E, d, t, 'white', 'highpass', 3600, 3000, 1, 0.012, 0.12, 0.0005); break;
      case 'page': burst(E, d, t, 'white', 'bandpass', 2600, 2200, 1.4, 0.018, 0.3, 0.0005); beep(E, d, t + 0.012, 1180, 0.03, 0.035); break;
      case 'tick': burst(E, d, t, 'white', 'bandpass', 3400, 2800, 2, 0.01, 0.42, 0.0004); break;
      case 'tickFree': burst(E, d, t, 'white', 'bandpass', 2000, 1600, 2, 0.02, 0.4, 0.0004); beep(E, d, t + 0.02, 880, 0.05, 0.04); break;
      case 'deny': beep(E, d, t, 220, 0.09, 0.08, 'square'); beep(E, d, t + 0.12, 196, 0.13, 0.08, 'square'); break;
      case 'helpOn': beep(E, d, t, 523, 0.09, 0.06); beep(E, d, t + 0.11, 784, 0.16, 0.06); break;
      case 'helpOff': beep(E, d, t, 784, 0.09, 0.07); beep(E, d, t + 0.11, 523, 0.16, 0.07); break;
      // The start: a relay for each screen that lights, a short tone when it is ready, a chord at the end.
      case 'relay': burst(E, d, t, 'white', 'bandpass', 1500, 900, 1.2, 0.022, 0.6, 0.0004); metal(E, d, t, 1300, 0.09, 0.05, [1, 2.3]); break;
      case 'ok': beep(E, d, t, 1046, 0.05, 0.045); break;
      case 'ready': [523, 659, 784].forEach((f, i) => beep(E, d, t + i * 0.07, f, 0.32 - i * 0.04, 0.05)); break;
      // Faults and hits, heard from inside.
      case 'spark': for (let i = 0; i < 6; i++) burst(E, d, t + i * r(0.015, 0.07), 'white', 'bandpass', r(3000, 6500), 2600, 1.6, 0.025, 0.4, 0.0004); break;
      case 'shield': tone(E, d, t, 'sine', 420, 150, 0.4, 0.22, 0.004); burst(E, d, t, 'pink', 'bandpass', 1500, 500, 1.4, 0.35, 0.3, 0.004); break;
      case 'hull': burst(E, d, t, 'brown', 'lowpass', 420, 90, 0.8, 0.5, 1, 0.001); metal(E, d, t, 180, 0.9, 0.2, [1, 1.47, 2.09, 3.1]); tone(E, d, t, 'sine', 90, 38, 0.35, 0.6, 0.002); break;
      // The legs take the ground (o.hard 0…1 by the speed): a dull knock through the hull, the
      // oil in the struts, and only a hard touch rings the metal.
      case 'touch': {
        const h = o.hard ?? 0.4;
        tone(E, d, t, 'sine', 74 + 26 * h, 31, 0.24 + 0.14 * h, 0.55 + 0.4 * h, 0.003);
        burst(E, d, t, 'brown', 'lowpass', 210 + 220 * h, 60, 0.8, 0.26 + 0.2 * h, 0.8, 0.002);
        burst(E, d, t + 0.05, 'pink', 'bandpass', 620, 240, 0.9, 0.5, 0.1 + 0.08 * h, 0.05);
        burst(E, d, t + 0.52, 'pink', 'bandpass', 300, 520, 0.9, 0.55, 0.06, 0.12);
        if (h > 0.55) { metal(E, d, t + 0.015, 132, 0.6, 0.2 * h, [1, 1.6, 2.7]); for (let i = 0; i < 4; i++) burst(E, d, t + 0.05 + i * r(0.03, 0.08), 'white', 'bandpass', r(1500, 3200), 1200, 2, 0.02, 0.12 * h, 0.0005); }
        break;
      }
      default: beep(E, d, t, 800, 0.05, 0.05);
    }
  },
});
