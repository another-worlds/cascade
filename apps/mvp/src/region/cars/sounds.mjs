// How the ground vehicles sound: electric wheel motors (a hum that climbs
// with the speed and thickens under load), the wheels on the slab or in the
// dust, doors, the horn, blows. In a vacuum one hears them through the seat
// and the suit; near ones are heard as in every film (decided by the agent,
// Лёша не смотрел).
import {ramp} from '../../audio/engine.mjs';
import {kit} from '../../audio/voices.mjs';
import {out, tone, burst, beep, metal} from '../../audio/shots.mjs';

const motor = {bus: 'sfx', spatial: true, make(E, g) {
  const k = kit(E);
  const lp = k.filt('lowpass', 1500, 0.6); lp.connect(g);
  const h1 = k.osc('sawtooth', 60), h2 = k.osc('sawtooth', 60.7), hb = k.filt('lowpass', 240, 1.1), hg = k.gain(0.5);
  h1.connect(hb); h2.connect(hb); k.chain(hb, hg, lp);
  // The inverter's whine and its fifth.
  const w1 = k.osc('triangle', 380), w2 = k.osc('sine', 572), wg = k.gain(0.12), wg2 = k.gain(0.05);
  k.chain(w1, wg, lp); k.chain(w2, wg2, lp);
  const air = k.filt('bandpass', 420, 0.8), ag = k.gain(0.15);
  k.chain(k.noise('pink'), air, ag, lp);
  return {sources: k.sources, set(p, t, last) {
    const r = p.rpm ?? 0, l = Math.min(1.3, p.load ?? 0), pit = p.pitch ?? 1, b = p.big ? 0.62 : 1;
    ramp(h1.frequency, (46 + 74 * r) * pit * b, t, 0.09, last, 'h1'); ramp(h2.frequency, (46.6 + 74.8 * r) * pit * b, t, 0.09, last, 'h2');
    ramp(hb.frequency, 170 + 330 * l + 200 * r, t, 0.1, last, 'hb'); ramp(hg.gain, 0.35 + 0.45 * l, t, 0.1, last, 'hg');
    ramp(w1.frequency, (240 + 900 * r) * pit * b, t, 0.08, last, 'w1'); ramp(w2.frequency, (362 + 1350 * r) * pit * b, t, 0.08, last, 'w2');
    ramp(wg.gain, 0.04 + 0.11 * r + 0.06 * l, t, 0.1, last, 'wg'); ramp(wg2.gain, 0.015 + 0.05 * r * l, t, 0.1, last, 'wg2');
    ramp(ag.gain, 0.08 + 0.3 * r, t, 0.15, last, 'ag');
    ramp(lp.frequency, p.lp ?? 1500, t, 0.15, last, 'lp');
  }};
}};
const roll = {bus: 'sfx', spatial: true, make(E, g) {
  const k = kit(E);
  const lp = k.filt('lowpass', 900, 0.6); lp.connect(g);
  const low = k.filt('lowpass', 150, 0.8), lg = k.gain(1.1);
  k.chain(k.noise('brown'), low, lg, lp);
  const grit = k.filt('bandpass', 1500, 0.7), gg = k.gain(0.1), shake = k.gain(0.5);
  k.chain(k.noise('pink'), grit, shake, gg, lp);
  const wob = k.lfo(7, 0.35, shake.gain);
  return {sources: k.sources, set(p, t, last) {
    const v = p.speed ?? 0, r = p.rough ?? 0;
    ramp(low.frequency, 90 + 9 * v + 60 * r, t, 0.1, last, 'low'); ramp(lg.gain, 0.8 + 0.7 * r, t, 0.1, last, 'lg');
    ramp(grit.frequency, 900 + 55 * v, t, 0.1, last, 'gr'); ramp(gg.gain, 0.06 + 0.34 * r, t, 0.1, last, 'gg');
    ramp(wob.o.frequency, 3 + 0.9 * v, t, 0.2, last, 'wob');
    ramp(lp.frequency, p.lp ?? 900, t, 0.15, last, 'lp');
  }};
}};

export function addCarSounds(VOICES, SHOTS) {
  for (const k of ['mot', 'mot_b', 'mot_c']) { VOICES[k] ??= motor; VOICES[k + '_roll'] ??= roll; }
  Object.assign(SHOTS, {
    /** A door on its servo: a latch and a pull, or a soft heavy close. */
    carDoor(E, t, o) {
      const d = out(E, t, o);
      if (o.open) {
        burst(E, d, t, 'white', 'bandpass', 2300, 1500, 2.2, 0.04, 0.35); metal(E, d, t, 520, 0.09, 0.10, [1, 2.3, 3.9]);
        tone(E, d, t + 0.03, 'sawtooth', 96, 150, 0.34, 0.06, 0.05); burst(E, d, t + 0.03, 'pink', 'bandpass', 900, 1500, 1.2, 0.34, 0.10, 0.06);
      } else {
        burst(E, d, t, 'pink', 'bandpass', 1300, 700, 1.1, 0.16, 0.12, 0.05);
        tone(E, d, t + 0.15, 'sine', 105, 52, 0.2, 0.8, 0.003); burst(E, d, t + 0.15, 'brown', 'lowpass', 900, 260, 0.7, 0.13, 0.7); metal(E, d, t + 0.155, 330, 0.12, 0.08, [1, 2.1, 3.7]);
        burst(E, d, t + 0.27, 'white', 'highpass', 3600, 3600, 0.8, 0.08, 0.05, 0.02);
      }
    },
    carLocked(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 1800, 1400, 2, 0.03, 0.4); tone(E, d, t, 'sine', 190, 120, 0.07, 0.35); beep(E, d, t + 0.1, 430, 0.07, 0.14); beep(E, d, t + 0.22, 330, 0.12, 0.14); },
    carStart(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 2600, 1900, 2, 0.03, 0.22); tone(E, d, t + 0.05, 'sawtooth', 42, 96, 0.55, 0.10, 0.12); tone(E, d, t + 0.1, 'triangle', 190, 560, 0.6, 0.09, 0.2); beep(E, d, t + 0.62, 880, 0.06, 0.07); beep(E, d, t + 0.74, 1320, 0.09, 0.07); },
    carStop(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'triangle', 520, 120, 0.7, 0.09, 0.02); tone(E, d, t, 'sawtooth', 90, 38, 0.6, 0.08, 0.02); burst(E, d, t + 0.5, 'white', 'bandpass', 1800, 1500, 2, 0.03, 0.16); },
    /** The body struck something: a dull blow, the frame rings. */
    carBump(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'sine', 92, 36, 0.32, 1.0, 0.002); burst(E, d, t, 'brown', 'lowpass', 1300, 220, 0.8, 0.24, 1.0); metal(E, d, t + 0.004, 210, 0.38, 0.16, [1, 1.83, 2.9, 4.4]); burst(E, d, t + 0.05, 'pink', 'bandpass', 2600, 1200, 1, 0.18, 0.14, 0.02); },
    /** A shot on the plates. */
    carHit(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 3600, 1500, 1.4, 0.07, 0.7); metal(E, d, t, 740 + 260 * Math.random(), 0.32, 0.22, [1, 1.62, 2.71, 4.1]); tone(E, d, t, 'sine', 140, 60, 0.12, 0.6, 0.002); },
    carWreck(E, t, o) { const d = out(E, t, {...o, wet: 0.3}); tone(E, d, t, 'sine', 78, 24, 1.1, 1.3, 0.004); burst(E, d, t, 'brown', 'lowpass', 2400, 120, 0.7, 1.0, 1.4); burst(E, d, t, 'white', 'bandpass', 2200, 500, 0.8, 0.35, 0.6); for (let i = 0; i < 5; i++) metal(E, d, t + 0.12 + 0.17 * i * (0.7 + 0.6 * Math.random()), 260 + 420 * Math.random(), 0.25, 0.10, [1, 1.9, 3.3]); },
    /** A big one backs up: a dull beep once a second, so that nobody stays behind it. */
    carBack(E, t, o) { const d = out(E, t, o), lp = E.filt('lowpass', o.own ? 1000 : 2600, 0.7); lp.connect(d); beep(E, lp, t, 1120, 0.34, 0.30, 'triangle'); beep(E, lp, t, 2240, 0.34, 0.05); },
    horn(E, t, o) {
      const d = out(E, t, o), f = o.big ? [174.6, 220, 261.6] : [349.2, 440];
      for (const x of f) { const q = E.ac.createOscillator(), l = E.filt('lowpass', 1500, 0.7), g = E.gain(0); q.type = 'sawtooth'; q.frequency.value = x; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.03); g.gain.setValueAtTime(0.16, t + 0.42); g.gain.linearRampToValueAtTime(0, t + 0.52); q.connect(l); l.connect(g); g.connect(d); q.start(t); q.stop(t + 0.6); }
    },
  });
}
