// How a place that watches sounds (ADR 0094): the camera's small motor and the
// click with which it stops on somebody, the frame's buzzer and its green
// light, the lever of the camera box, the cover on a lens, the steel cupboard
// for weapons, the loudspeaker before its words, a crowd that draws its breath
// (decided by the agent, Лёша не смотрел).
import {ramp} from '../../audio/engine.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {SHOTS, out, tone, burst, beep, metal} from '../../audio/shots.mjs';

Object.assign(VOICES, {
  /** A camera's motor while it turns: a thin whirr, heard only near. */
  watch_motor: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), bp = k.filt('bandpass', 1450, 5); bp.connect(g);
    const a = k.osc('sawtooth', 210), b = k.osc('triangle', 1420), m = k.gain(0.28), m2 = k.gain(0.05);
    k.chain(a, m, bp); k.chain(b, m2, g);
    k.lfo(23, 14, a.frequency);
    return {sources: k.sources, set(p, t, last) { ramp(a.frequency, p.f ?? 210, t, 0.15, last, 'f'); }};
  }},
});

Object.assign(SHOTS, {
  /** The camera stops on somebody: two dry clicks and a thin note. */
  watchSees(E, t, o) { const d = out(E, t, o, 0.08); metal(E, d, t, 3100, 0.02, 0.10, [1, 1.6]); metal(E, d, t + 0.06, 2600, 0.03, 0.10, [1, 1.7]); beep(E, d, t + 0.13, 1760, 0.05, 0.06); },
  /** It has let go. */
  watchLost(E, t, o) { const d = out(E, t, o, 0.08); metal(E, d, t, 2300, 0.03, 0.07, [1, 1.7]); beep(E, d, t + 0.05, 1175, 0.05, 0.035); },
  /** A camera goes dark: the motor runs down, the relay drops. */
  watchDark(E, t, o) { const d = out(E, t, o, 0.15); tone(E, d, t, 'sawtooth', 240, 42, 0.55, 0.05, 0.01); burst(E, d, t, 'white', 'highpass', 4200, 2400, 0.8, 0.05, 0.10, 0.001); metal(E, d, t + 0.42, 1500, 0.05, 0.08, [1, 1.9]); },
  /** It wakes up: the relay, the motor runs up. */
  watchWakes(E, t, o) { const d = out(E, t, o, 0.12); metal(E, d, t, 1800, 0.05, 0.09, [1, 1.8]); tone(E, d, t + 0.05, 'sawtooth', 70, 230, 0.4, 0.035, 0.03); beep(E, d, t + 0.5, 1318, 0.05, 0.05); },
  /** The frame rings: a buzzer of two notes, three times (a real one gives 85 dB at arm's length). */
  watchRing(E, t, o) {
    const d = out(E, t, {...o, wet: 0.22});
    for (let i = 0; i < 3; i++) { tone(E, d, t + i * 0.24, 'square', 988, 980, 0.11, 0.075, 0.003); tone(E, d, t + i * 0.24, 'triangle', 1976, 1960, 0.11, 0.06, 0.003); tone(E, d, t + i * 0.24 + 0.115, 'square', 740, 735, 0.10, 0.075, 0.003); }
  },
  /** Nothing found: one soft note and the green light's relay. */
  watchClean(E, t, o) { const d = out(E, t, o, 0.16); metal(E, d, t, 2100, 0.02, 0.05, [1, 1.7]); beep(E, d, t + 0.02, 784, 0.12, 0.05, 'triangle'); beep(E, d, t + 0.13, 1046, 0.16, 0.045, 'triangle'); },
  /** The loudspeaker before a warning: three notes down, then a voice that is only a rhythm. */
  watchVoice(E, t, o) {
    const d = out(E, t, {...o, wet: 0.32});
    [784, 659, 523].forEach((f, i) => tone(E, d, t + i * 0.13, 'triangle', f, f, 0.2, 0.10, 0.006));
    for (let i = 0; i < 7; i++) { const f = 150 + 45 * Math.random(); tone(E, d, t + 0.5 + i * 0.12, 'sawtooth', f, f * 0.9, 0.1, 0.05, 0.012); burst(E, d, t + 0.5 + i * 0.12, 'pink', 'bandpass', 800 + 900 * Math.random(), 950, 2.4, 0.09, 0.16, 0.015); }
  },
  /** Somebody calls out: a short rough voice. */
  watchCall(E, t, o) {
    const d = out(E, t, {...o, wet: 0.24}), f = 175 + 90 * Math.random();
    for (const [at, k, s] of [[0, 1, 0.16], [0.2, 1.22, 0.2], [0.46, 0.94, 0.14]]) { tone(E, d, t + at, 'sawtooth', f * k, f * k * 0.86, s, 0.07, 0.016); burst(E, d, t + at, 'pink', 'bandpass', 1300 * k, 900, 2.2, s, 0.18, 0.016); }
  },
  /** The lever of the camera box: the spring, the heavy contact, a little fire. */
  watchLever(E, t, o) { const d = out(E, t, o, 0.12); metal(E, d, t, 900, 0.06, 0.14, [1, 1.8, 2.7]); tone(E, d, t + 0.03, 'sine', 130, 62, 0.12, 0.5, 0.002); burst(E, d, t + 0.04, 'white', 'highpass', 3600, 1800, 0.7, o?.off ? 0.16 : 0.05, 0.16, 0.001); },
  /** The box's door on its hinge. */
  watchDoor(E, t, o) { const d = out(E, t, o, 0.12); metal(E, d, t, 1250, 0.05, 0.10, [1, 1.7, 2.6]); tone(E, d, t + 0.05, 'sawtooth', 310, 420, 0.16, 0.018, 0.03); burst(E, d, t, 'brown', 'lowpass', 500, 220, 0.8, 0.10, 0.25, 0.004); },
  /** Cloth on the lens, or off it. */
  watchCloth(E, t, o) { const d = out(E, t, o, 0.06); burst(E, d, t, 'pink', 'bandpass', 1900, 1100, 0.9, 0.22, 0.20, 0.03); burst(E, d, t + 0.16, 'pink', 'bandpass', 900, 700, 0.9, 0.12, 0.16, 0.01); },
  /** The steel cupboard: the lock's bolts, the door, the thing on its hooks. */
  watchLocker(E, t, o) {
    const d = out(E, t, o, 0.16);
    metal(E, d, t, 1500, 0.04, 0.12, [1, 1.9, 2.8]); tone(E, d, t + 0.02, 'sine', 150, 82, 0.1, 0.4, 0.002);
    metal(E, d, t + 0.42, 760, 0.12, 0.14, [1, 2.1, 3.3]); burst(E, d, t + 0.42, 'brown', 'lowpass', 620, 210, 0.8, 0.12, 0.35, 0.003);
    metal(E, d, t + 0.92, 1350, 0.05, 0.13, [1, 1.9]); tone(E, d, t + 0.92, 'sine', 120, 70, 0.12, 0.45, 0.002);
  },
  /** A bag is opened on the desk: the zip, the things are moved. */
  watchBag(E, t, o) { const d = out(E, t, o, 0.08); burst(E, d, t, 'white', 'bandpass', 1500, 4200, 1.6, 0.34, 0.12, 0.02); burst(E, d, t + 0.42, 'pink', 'bandpass', 700, 500, 1, 0.2, 0.18, 0.02); metal(E, d, t + 0.66, 1700, 0.04, 0.07, [1, 1.8]); },
});
