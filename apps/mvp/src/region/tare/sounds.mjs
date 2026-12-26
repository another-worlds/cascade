// How the containers sound: bolts and a leaf, the seal that snaps, the
// compressor of the cold, charges that heat up (synthesized; decided by the
// agent, Лёша не смотрел).
import {VOICES, kit} from '../../audio/voices.mjs';
import {SHOTS, out, tone, burst, metal} from '../../audio/shots.mjs';
import {ramp} from '../../audio/engine.mjs';

Object.assign(SHOTS, {
  /** Two bolts go back and the leaves swing. */
  tareOpen(E, t, o) {
    const d = out(E, t, o);
    for (const q of [0, 0.09]) { tone(E, d, t + q, 'sine', 170, 74, 0.09, 0.6, 0.002); metal(E, d, t + q, 520, 0.12, 0.1, [1, 2.2, 3.7]); }
    burst(E, d, t + 0.16, 'pink', 'bandpass', 420, 760, 1.6, 0.42, 0.14, 0.08);
    if (o.cold) burst(E, d, t + 0.05, 'white', 'highpass', 5200, 2300, 0.7, 0.7, 0.18, 0.03);
  },
  tareShut(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'pink', 'bandpass', 760, 420, 1.6, 0.3, 0.12, 0.05);
    tone(E, d, t + 0.32, 'sine', 120, 52, 0.18, 0.8, 0.002); metal(E, d, t + 0.33, 410, 0.16, 0.11, [1, 2.1, 3.9]);
  },
  /** The seal: a tooth of steel gives way. */
  tareSeal(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 3600, 2200, 0.8, 0.03, 0.9, 0.0008); metal(E, d, t, 980, 0.3, 0.22, [1, 1.7, 2.9, 4.4]);
    tone(E, d, t + 0.02, 'triangle', 1400, 480, 0.14, 0.24, 0.001); burst(E, d, t + 0.18, 'white', 'bandpass', 2600, 1700, 3, 0.05, 0.3);
  },
  /** One beep of a box that is about to go off; `k` 0 … 1 how soon. */
  tareFuse(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'square', 1250 + 500 * (o.k ?? 0), 1250 + 500 * (o.k ?? 0), 0.07, 0.3, 0.002); burst(E, d, t, 'white', 'highpass', 4200, 2600, 0.7, 0.3, 0.16, 0.02); },
  /** A blow on somebody's goods. */
  tareKnock(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'sine', 110, 46, 0.22, 0.9, 0.002); burst(E, d, t, 'brown', 'lowpass', 900, 200, 0.8, 0.2, 0.7); metal(E, d, t + 0.01, 300, 0.2, 0.1, [1, 2.4, 3.3]); },
  tarePlug(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'sine', 240, 110, 0.07, 0.5, 0.002); burst(E, d, t, 'white', 'bandpass', 2100, 1500, 2, 0.03, 0.5, 0.001); },
});
/** The compressor of a thermal container. */
VOICES.tare_cold ??= {bus: 'sfx', spatial: true, make(E, g) {
  const k = kit(E), a = k.filt('lowpass', 210, 0.9), b = k.filt('bandpass', 1500, 0.8), ag = k.gain(0.8), bg = k.gain(0.12);
  k.chain(k.osc('sawtooth', 50), a, ag, g); k.chain(k.noise('pink'), b, bg, g);
  return {sources: k.sources, set() {}};
}};
/** Current through a cable. */
VOICES.tare_charge ??= {bus: 'sfx', spatial: true, make(E, g) {
  const k = kit(E), a = k.filt('bandpass', 420, 2.2), ag = k.gain(0.6), o = k.osc('sawtooth', 100);
  k.chain(o, a, ag, g);
  return {sources: k.sources, set(p, t, last) { ramp(a.frequency, 320 + 900 * (p.k ?? 0), t, 0.1, last, 'a'); }};
}};
