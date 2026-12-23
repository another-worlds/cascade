// The sounds of the chambers and of the curtains of air (region/locks.mjs).
// Air carries a sound: as it goes the hiss grows thin and high and dies, and
// what is left comes through the floor and the suit: the pump as a low beat,
// one's own breath. As it comes back, the roar swells out of nothing.
// Synthesized (decided by the agent after Star Citizen's stations, Лёша не
// смотрел).
import {ramp} from '../../audio/engine.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {SHOTS, out, tone, burst, metal} from '../../audio/shots.mjs';

Object.assign(VOICES, {
  /** Air that streams in the vents. p: air 0…1 (what carries it), k: how hard it streams, up: it comes in. */
  lock_air: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 7000, 0.5), hp = k.filt('highpass', 300, 0.6), hiss = k.filt('bandpass', 3400, 0.7), roar = k.gain(0.4);
    hp.connect(lp); lp.connect(g);
    k.chain(k.noise('white'), hiss, k.gain(0.75), hp); k.chain(k.noise('pink'), k.filt('bandpass', 620, 0.8), roar, hp);
    k.lfo(7.3, 260, hiss.frequency); k.lfo(0.9, 0.08, roar.gain);
    return {sources: k.sources, set(p, t, last) {
      const a = p.p ?? 1;
      // Thin air carries neither the lows nor, at the end, anything.
      ramp(lp.frequency, 900 + 8600 * Math.sqrt(a), t, 0.08, last, 'lp'); ramp(hp.frequency, 180 + 1500 * (1 - a), t, 0.08, last, 'hp');
      ramp(hiss.frequency, (p.up ? 2500 : 3300) + 2300 * (1 - a), t, 0.1, last, 'h'); ramp(roar.gain, (p.up ? 0.95 : 0.5) * a, t, 0.1, last, 'r');
    }};
  }},
  /** The pump under the floor: heard through the air, and through the boots when there is none (lp low). */
  lock_pump: {bus: 'sfx', make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 240, 0.8), m = k.gain(0.55); lp.connect(g);
    const a = k.osc('triangle', 47), b = k.osc('sawtooth', 94);
    k.chain(a, m, lp); k.chain(b, k.gain(0.13), lp); k.chain(k.noise('brown'), k.filt('bandpass', 130, 1.4), k.gain(0.7), lp); k.lfo(11.5, 0.22, m.gain);
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, p.lp ?? 240, t, 0.1, last, 'lp'); ramp(a.frequency, p.f ?? 47, t, 0.2, last, 'a'); ramp(b.frequency, 2 * (p.f ?? 47), t, 0.2, last, 'b'); }};
  }},
  /** One's own breath in the helmet, in and out, and the small fan of the suit. */
  lock_suit: {bus: 'sfx', make(E, g) {
    const k = kit(E), f = k.filt('bandpass', 900, 1.1), v = k.gain(0.34);
    k.chain(k.noise('pink'), f, v, g); k.lfo(0.27, 0.32, v.gain); k.lfo(0.27, 330, f.frequency);
    k.chain(k.noise('white'), k.filt('bandpass', 5200, 1.2), k.gain(0.018), g); k.chain(k.osc('sine', 212), k.gain(0.02), g);
    return {sources: k.sources};
  }},
  /** A curtain of air: a low even hum, a shimmer over it. k: how near one is to going through; worn: it falters. */
  lock_curtain: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 900, 0.7), m = k.gain(0.8), s = k.gain(0.05); lp.connect(g);
    k.chain(k.osc('sine', 98), k.gain(0.5), m, lp); k.chain(k.osc('sine', 147.3), k.gain(0.26), m); k.chain(k.osc('triangle', 196.8), k.gain(0.10), m);
    k.chain(k.noise('pink'), k.filt('bandpass', 1900, 3.2), s, g); k.lfo(0.31, 0.10, m.gain); k.lfo(5.7, 0.02, s.gain);
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, 700 + 2600 * (p.k ?? 0), t, 0.08, last, 'lp'); ramp(s.gain, 0.05 + 0.30 * (p.k ?? 0), t, 0.08, last, 's'); }};
  }},
});

Object.assign(SHOTS, {
  /** The leaves meet and are drawn into their seals. */
  lock_seal(E, t, o) { const d = out(E, t, o, 0.1); tone(E, d, t, 'sine', 84, 46, 0.22, 0.75, 0.003); metal(E, d, t, 310, 0.10, 0.16, [1, 1.47, 2.2]); burst(E, d, t + 0.05, 'white', 'highpass', 4200, 2600, 0.7, 0.20, 0.20, 0.01); },
  /** The pressure is level: the valve stops, the bolts go back, two soft notes. */
  lock_level(E, t, o) { const d = out(E, t, o, 0.1); burst(E, d, t, 'white', 'highpass', 3600, 1800, 0.7, 0.16, 0.26, 0.004); metal(E, d, t + 0.04, 420, 0.08, 0.14, [1, 1.52, 2.3]); if (!o.mute) { tone(E, d, t + 0.10, 'sine', 659, 659, 0.12, 0.12, 0.01); tone(E, d, t + 0.22, 'sine', 988, 988, 0.22, 0.12, 0.01); } },
  /** The same through the boots, when there is no air: a dull knock. */
  lock_knock(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'sine', 74, 44, 0.16, 0.6, 0.004); burst(E, d, t, 'brown', 'lowpass', 260, 110, 0.8, 0.09, 0.4, 0.004); },
  /** The panel answers a hand. */
  lock_press(E, t, o) { const d = out(E, t, o, 0.02); burst(E, d, t, 'white', 'bandpass', 2300, 1500, 2, 0.02, 0.28, 0.001); tone(E, d, t + 0.015, 'sine', 780, 780, 0.07, 0.13, 0.004); tone(E, d, t + 0.09, 'sine', 1170, 1170, 0.09, 0.11, 0.004); },
  /** The lever is torn out of its clip. */
  lock_lever(E, t, o) { const d = out(E, t, o, 0.08); metal(E, d, t, 520, 0.12, 0.34, [1, 1.38, 2.06, 2.9]); tone(E, d, t + 0.02, 'sine', 120, 62, 0.16, 0.5, 0.003); burst(E, d, t + 0.10, 'white', 'bandpass', 1500, 700, 1.4, 0.10, 0.28, 0.004); },
  /** All the air of the chamber at once: a blow, a gale, and it is over. */
  lock_blow(E, t, o) {
    const d = out(E, t, o, 0.15), s = o.s ?? 0.9;
    tone(E, d, t, 'sine', 66, 28, 0.5, 0.95, 0.004); burst(E, d, t, 'pink', 'bandpass', 420, o.up ? 900 : 2600, 0.6, s, 1.0, 0.02); burst(E, d, t, 'white', 'highpass', 900, o.up ? 1200 : 5200, 0.6, s * 0.8, 0.65, 0.01);
  },
  /** Two tones of warning while the lever's door is open. */
  lock_alarm(E, t, o) { const d = out(E, t, o, 0.1); for (const q of [0, 0.36, 0.72]) { tone(E, d, t + q, 'square', 740, 740, 0.15, 0.07, 0.008); tone(E, d, t + q + 0.17, 'square', 554, 554, 0.15, 0.07, 0.008); } },
  /** Through a curtain of air: a soft zip over the whole body, the hum bends. */
  lock_pass(E, t, o) { const d = out(E, t, o, 0.05); burst(E, d, t, 'white', 'bandpass', 700, 4200, 1.1, 0.24, 0.42, 0.05); burst(E, d, t + 0.05, 'pink', 'bandpass', 2600, 600, 0.9, 0.30, 0.30, 0.06); tone(E, d, t, 'sine', 98, 132, 0.34, 0.34, 0.05); tone(E, d, t + 0.02, 'triangle', 392, 294, 0.22, 0.05, 0.04); },
});
