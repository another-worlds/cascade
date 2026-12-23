// How the docks sound: the servo of the arm that climbs with its speed, the
// jaws on a crate, a crate set on the bed, the shutter in the wall, water in
// the filler's pipe (synthesized; decided by the agent, Лёша не смотрел).
import {VOICES, kit} from '../../audio/voices.mjs';
import {SHOTS, out, tone, burst, metal} from '../../audio/shots.mjs';
import {ramp} from '../../audio/engine.mjs';

Object.assign(SHOTS, {
  /** The jaws close on a crate: a hiss of air and two steel knocks. */
  dockGrab(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 2600, 4200, 0.7, 0.16, 0.10, 0.02);
    for (const q of [0.06, 0.11]) { tone(E, d, t + q, 'sine', 150, 82, 0.1, 0.45, 0.002); metal(E, d, t + q, 430, 0.12, 0.08, [1, 2.3, 4.1]); }
  },
  /** Half a ton comes down on the bed; the cell's lock snaps. */
  dockSet(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 74, 34, 0.34, 1.0, 0.003); burst(E, d, t, 'brown', 'lowpass', 900, 180, 0.8, 0.26, 0.9);
    metal(E, d, t + 0.01, 190, 0.3, 0.08, [1, 1.9, 3.1]);
    burst(E, d, t + 0.16, 'white', 'bandpass', 2300, 1700, 2.2, 0.03, 0.35); metal(E, d, t + 0.16, 610, 0.09, 0.08, [1, 2.4, 3.9]);
  },
  /** The shutter of the hatch runs up or down. */
  dockHatch(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'pink', 'bandpass', 700, 1250, 1.1, 0.42, 0.2, 0.05); tone(E, d, t, 'sawtooth', 70, 104, 0.4, 0.06, 0.06);
    tone(E, d, t + 0.42, 'sine', 120, 60, 0.12, 0.4, 0.003);
  },
  /** The pipe sits on the hatch of a tank, the valve opens. */
  dockValve(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 128, 66, 0.14, 0.5, 0.003); metal(E, d, t, 360, 0.2, 0.09, [1, 2.7, 4.6]);
    burst(E, d, t + 0.12, 'white', 'highpass', 1800, 900, 0.6, 0.5, 0.12, 0.08);
  },
});

Object.assign(VOICES, {
  /** The arm's motors: `v` is the speed of its clamp, `load` a crate in it. */
  dock_arm: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 1900, 0.7);
    lp.connect(g);
    const a = k.osc('sawtooth', 90), b = k.osc('triangle', 270), c = k.osc('sine', 541), band = k.filt('lowpass', 420, 1.1), ag = k.gain(0.4), bg = k.gain(0.2), cg = k.gain(0.06);
    k.chain(a, band, ag, lp); k.chain(b, bg, lp); k.chain(c, cg, lp);
    return {sources: k.sources, set(p, t, last) {
      const v = Math.min(1, (p.v ?? 0) / 6), m = p.load ? 0.86 : 1;
      ramp(a.frequency, (62 + 70 * v) * m, t, 0.07, last, 'a'); ramp(b.frequency, (190 + 330 * v) * m, t, 0.07, last, 'b'); ramp(c.frequency, (381 + 664 * v) * m, t, 0.07, last, 'c');
      ramp(ag.gain, 0.2 + 0.5 * v + (p.load ? 0.2 : 0), t, 0.08, last, 'ag'); ramp(bg.gain, 0.05 + 0.22 * v, t, 0.08, last, 'bg');
    }};
  }},
  /** Water that runs through the pipe into a tank: `full` lifts its tone. */
  dock_water: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), a = k.filt('bandpass', 900, 0.8), b = k.filt('bandpass', 260, 1.6), ag = k.gain(0.35), bg = k.gain(0.9);
    k.chain(k.noise('white'), a, ag, g); k.chain(k.noise('brown'), b, bg, g);
    k.lfo(6.1, 0.2, bg.gain); k.lfo(3.7, 0.12, ag.gain);
    return {sources: k.sources, set(p, t, last) { const f = p.full ?? 0; ramp(b.frequency, 200 + 330 * f, t, 0.1, last, 'b'); ramp(a.frequency, 760 + 700 * f, t, 0.1, last, 'a'); }};
  }},
});
