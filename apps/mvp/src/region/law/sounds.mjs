// How the law sounds: the patrol's two-tone siren, the witness's wristband
// that dials, a record that falls into the register, the loudspeaker, cuffs
// (decided by the agent, Лёша не смотрел).
import {ramp} from '../../audio/engine.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {SHOTS, out, tone, burst, beep, metal} from '../../audio/shots.mjs';

Object.assign(VOICES, {
  /** Two notes in turn, a fourth apart; `lp` is low when heard from inside the car. */
  law_siren: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 2400, 0.7); lp.connect(g);
    const a = k.osc('sawtooth', 507), b = k.osc('triangle', 1014), m = k.gain(0.2), m2 = k.gain(0.09);
    k.chain(a, m, lp); k.chain(b, m2, lp);
    k.lfo(0.72, 73, a.frequency, 'square'); k.lfo(0.72, 146, b.frequency, 'square');
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, p.lp ?? 2400, t, 0.2, last, 'lp'); }};
  }},
});

Object.assign(SHOTS, {
  /** A radio opens and somebody speaks through it. */
  lawRadio(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'bandpass', 2300, 2100, 1.6, 0.07, 0.22);
    beep(E, d, t + 0.09, 1046, 0.05, 0.05);
    for (let i = 0; i < 5; i++) { const f = 170 + 60 * Math.random(); tone(E, d, t + 0.17 + i * 0.115, 'sawtooth', f, f * (0.86 + 0.2 * Math.random()), 0.09, 0.035, 0.012); burst(E, d, t + 0.17 + i * 0.115, 'pink', 'bandpass', 900 + 900 * Math.random(), 1000, 3, 0.08, 0.10, 0.012); }
    burst(E, d, t + 0.8, 'white', 'highpass', 2600, 2600, 1, 0.05, 0.10);
  },
  /** The witness's wristband dials the post. */
  lawDial(E, t, o) { const d = out(E, t, o); [880, 1108, 1318].forEach((f, i) => beep(E, d, t + i * 0.1, f, 0.05, 0.13)); },
  /** Once a second while the report goes out. */
  lawTick(E, t, o) { const d = out(E, t, o); beep(E, d, t, 1318, 0.03, 0.08); },
  /** The register writes it down: two notes fall, a stamp. */
  lawRecord(E, t, o) {
    const d = out(E, t, {...o, wet: 0.2});
    tone(E, d, t, 'triangle', 466, 462, 0.32, 0.12, 0.006); tone(E, d, t + 0.17, 'triangle', 311, 308, 0.6, 0.13, 0.006);
    tone(E, d, t + 0.17, 'sine', 78, 46, 0.4, 0.55, 0.004); burst(E, d, t + 0.17, 'brown', 'lowpass', 700, 200, 0.8, 0.16, 0.5);
  },
  /** All is settled. */
  lawClear(E, t, o) { const d = out(E, t, o); beep(E, d, t, 659, 0.08, 0.08, 'triangle'); beep(E, d, t + 0.1, 988, 0.22, 0.08, 'triangle'); },
  /** The car's loudspeaker before the officer's words. */
  lawHail(E, t, o) {
    const d = out(E, t, {...o, wet: 0.35});
    tone(E, d, t, 'sawtooth', 420, 880, 0.16, 0.10, 0.02); tone(E, d, t + 0.16, 'sawtooth', 880, 520, 0.18, 0.09, 0.01);
    for (let i = 0; i < 6; i++) { const f = 128 + 40 * Math.random(); tone(E, d, t + 0.42 + i * 0.13, 'sawtooth', f, f * 0.9, 0.11, 0.09, 0.012); burst(E, d, t + 0.42 + i * 0.13, 'pink', 'bandpass', 700 + 900 * Math.random(), 850, 2.4, 0.1, 0.24, 0.015); }
  },
  /** The bracelets close: a ratchet, the lock. */
  lawCuffs(E, t, o) {
    const d = out(E, t, o);
    for (let i = 0; i < 6; i++) metal(E, d, t + i * 0.034, 2300 + 90 * i, 0.03, 0.10, [1, 1.7]);
    metal(E, d, t + 0.24, 1250, 0.12, 0.2, [1, 1.9, 3.1]); tone(E, d, t + 0.24, 'sine', 170, 90, 0.09, 0.4, 0.002);
    for (let i = 0; i < 6; i++) metal(E, d, t + 0.52 + i * 0.034, 2200 + 90 * i, 0.03, 0.10, [1, 1.7]);
    metal(E, d, t + 0.76, 1180, 0.14, 0.2, [1, 1.9, 3.1]); tone(E, d, t + 0.76, 'sine', 160, 85, 0.1, 0.4, 0.002);
  },
  /** Somebody is hit: a short cry by the helmet's radio, the knees on the slab. */
  lawHurt(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sawtooth', 290, 175, 0.26, 0.10, 0.015); tone(E, d, t, 'triangle', 580, 340, 0.22, 0.06, 0.015);
    burst(E, d, t + 0.02, 'pink', 'bandpass', 1100, 620, 2.2, 0.22, 0.14, 0.02);
    tone(E, d, t + 0.34, 'sine', 95, 50, 0.16, 0.4, 0.004); burst(E, d, t + 0.34, 'brown', 'lowpass', 600, 180, 0.8, 0.14, 0.4);
  },
  /** The patrol's cannon, one short round. */
  lawShot(E, t, o) { const d = out(E, t, {...o, wet: 0.3}); tone(E, d, t, 'sine', 210, 48, 0.2, 0.9, 0.002); burst(E, d, t, 'white', 'bandpass', 2600, 700, 0.8, 0.12, 0.7); burst(E, d, t + 0.02, 'brown', 'lowpass', 900, 160, 0.7, 0.5, 0.6); },
});
