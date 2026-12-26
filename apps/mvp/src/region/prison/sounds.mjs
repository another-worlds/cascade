// The sounds of «Тишина»: the pump that covers the noise of a wrench, the
// breath of the ventilation, the siren of the alarm, screws, bars, air let
// out (decided by the agent, Лёша не смотрел).
import {ramp} from '../../audio/engine.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {SHOTS, out, tone, burst, beep, metal} from '../../audio/shots.mjs';

Object.assign(VOICES, {
  /** The pump: an idle hum, then a labouring roar with a knock in it (`load` 0…1). */
  prison_pump: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 900, 0.7); lp.connect(g);
    const h = k.osc('sawtooth', 49), h2 = k.osc('sawtooth', 73.6), hb = k.filt('lowpass', 210, 1.2), hg = k.gain(0.35);
    h.connect(hb); h2.connect(hb); k.chain(hb, hg, lp);
    const roar = k.gain(0), rb = k.filt('bandpass', 330, 0.8); k.chain(k.noise('brown'), rb, roar, lp);
    const knock = k.gain(0), am = k.gain(0.5); k.chain(k.noise('pink'), k.filt('bandpass', 950, 2.2), am, knock, lp); k.lfo(7.4, 0.5, am.gain, 'square');
    return {sources: k.sources, set(p, t, last) {
      const l = p.load ?? 0;
      ramp(h.frequency, 47 + 13 * l, t, 0.5, last, 'h'); ramp(h2.frequency, 70.6 + 20 * l, t, 0.5, last, 'h2'); ramp(hb.frequency, 190 + 420 * l, t, 0.4, last, 'hb');
      ramp(hg.gain, 0.3 + 0.6 * l, t, 0.4, last, 'hg'); ramp(roar.gain, 2.6 * l, t, 0.35, last, 'ro'); ramp(knock.gain, 0.5 * l, t, 0.3, last, 'kn');
      ramp(lp.frequency, p.lp ?? 900, t, 0.25, last, 'lp');
    }};
  }},
  /** The level itself: far ventilation, a low rock hum. */
  prison_air: {bus: 'amb', make(E, g) {
    const k = kit(E);
    k.chain(k.noise('pink'), k.filt('lowpass', 300, 0.6), k.gain(0.5), g); k.chain(k.noise('brown'), k.filt('lowpass', 90), k.gain(0.9), g);
    const q = k.gain(0.05); k.chain(k.noise('pink'), k.filt('bandpass', 760, 3), q, g); k.lfo(0.09, 0.045, q.gain);
    k.chain(k.osc('sine', 41.2), k.gain(0.1), g);
    return {sources: k.sources};
  }},
  /** The siren of the alarm: two slow notes, far and wide. */
  prison_siren: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 1500, 0.7); lp.connect(g);
    const a = k.osc('sawtooth', 392), b = k.osc('sawtooth', 395), m = k.gain(0.22); a.connect(m); b.connect(m); m.connect(lp);
    k.lfo(0.42, 74, a.frequency, 'triangle'); k.lfo(0.42, 74, b.frequency, 'triangle');
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, p.lp ?? 1500, t, 0.3, last, 'lp'); }};
  }},
});

Object.assign(SHOTS, {
  /** A quarter turn of a tight screw. */
  screwTurn(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 2700, 1900, 5, 0.09, 0.30, 0.02); tone(E, d, t, 'sawtooth', 210, 172, 0.10, 0.05, 0.02); for (let i = 0; i < 3; i++) burst(E, d, t + 0.03 * i, 'white', 'bandpass', 4200, 3900, 6, 0.012, 0.25); },
  screwOut(E, t, o) { const d = out(E, t, o); metal(E, d, t, 1900, 0.16, 0.12, [1, 1.51, 2.7]); metal(E, d, t + 0.19, 2300, 0.1, 0.06, [1, 1.4, 2.3]); metal(E, d, t + 0.27, 2200, 0.07, 0.03, [1, 1.4]); },
  gratOff(E, t, o) { const d = out(E, t, {...o, wet: 0.12}); burst(E, d, t, 'brown', 'lowpass', 900, 300, 0.8, 0.3, 0.8, 0.02); metal(E, d, t + 0.05, 240, 0.5, 0.2, [1, 2.2, 3.7, 5.6]); metal(E, d, t + 0.52, 310, 0.4, 0.16, [1, 1.9, 3.3]); tone(E, d, t + 0.52, 'sine', 90, 48, 0.2, 0.5); },
  /** Air let out of a chamber: loud at first, then nothing, as the ear loses it. */
  airOut(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 5200, 900, 0.8, 2.6, 0.5, 0.05); burst(E, d, t, 'pink', 'lowpass', 1600, 200, 0.7, 3.2, 0.6, 0.1); metal(E, d, t, 180, 0.6, 0.18, [1, 2.3, 3.9]); },
  leverMove(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'pink', 'bandpass', 620, 480, 3, 0.24, 0.35, 0.05); tone(E, d, t, 'sawtooth', 86, 74, 0.22, 0.09, 0.05); },
  crankTurn(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'sawtooth', 120, 190, 0.18, 0.07, 0.04); burst(E, d, t + 0.05, 'white', 'bandpass', 3100, 2700, 4, 0.03, 0.2); },
  airRuns(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'triangle', 90, 420, 1.1, 0.16, 0.2); burst(E, d, t + 0.3, 'pink', 'lowpass', 400, 1500, 0.7, 1.0, 0.4, 0.3); beep(E, d, t + 1.0, 880, 0.08, 0.07); beep(E, d, t + 1.14, 1175, 0.12, 0.07); },
  /** The bell of the loudspeaker: a meal, a count. */
  bell(E, t, o) { const d = out(E, t, {...o, wet: 0.12}); for (const k of [0, 0.38]) metal(E, d, t + k, 620, 0.8, 0.15, [1, 2.01, 2.74, 5.4]); },
  merit(E, t, o) { const d = out(E, t, o); beep(E, d, t, 988, 0.05, 0.08); beep(E, d, t + 0.09, 1319, 0.09, 0.08); },
  caught(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'sine', 120, 52, 0.25, 0.9, 0.003); burst(E, d, t, 'brown', 'lowpass', 1100, 260, 0.8, 0.2, 0.9); metal(E, d, t + 0.35, 1450, 0.18, 0.14, [1, 1.7, 2.9]); metal(E, d, t + 0.5, 1650, 0.14, 0.12, [1, 1.7, 2.9]); },
  bitStream(E, t, o) { const d = out(E, t, o); for (let i = 0; i < 3; i++) beep(E, d, t + i * 0.035, 1500 + 700 * Math.random(), 0.014, 0.03, 'square'); },
});
