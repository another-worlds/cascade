// The sounds of hands and things, synthesized: cloth, a grip, a thing set
// down on a table, a swallow, a tap, a zip.
import {SHOTS, out, tone, burst} from '../../audio/shots.mjs';

/** Noise through a filter, and a tone that slides. */
const T = {
  noise: (E, d, t, type, f0, f1, q, len, gain, att = 0.004) => burst(E, d, t, 'white', type, f0, f1, q, len, gain, att),
  tone: (E, d, t, type, f0, f1, len, gain, att = 0.003) => tone(E, d, t, type, f0, f1, len, gain, att),
};

/** What is carried in both hands. */
const HEAVY = ['handbox', 'module', 'canister', 'coolbag', 'hardcase'];

export function addSounds() {
  if (SHOTS.hand_gulp) return;
  Object.assign(SHOTS, {
    /** A glove closes on a thing. */
    hand_grab(E, t, o) {
      const d = out(E, t, o);
      T.noise(E, d, t, 'bandpass', 900, 500, 1.1, 0.09, 0.30);
      T.tone(E, d, t + 0.02, 'sine', HEAVY.includes(o.kind) ? 110 : 190, 90, 0.07, 0.25);
    },
    /** Set down: soft for a light thing, a knock for a heavy one. */
    hand_set(E, t, o) {
      const d = out(E, t, o), heavy = HEAVY.includes(o.kind) || ['ingot', 'parcel', 'chunk', 'drill', 'carbine', 'shotgun', 'smg', 'rifle'].includes(o.kind), glass = ['bottle', 'cup', 'canteen'].includes(o.kind);
      T.tone(E, d, t, 'sine', heavy ? 95 : 210, heavy ? 48 : 120, heavy ? 0.16 : 0.08, heavy ? 0.7 : 0.4);
      T.noise(E, d, t, 'lowpass', heavy ? 900 : 1800, 300, 0.7, 0.06, 0.35);
      if (glass) { T.tone(E, d, t, 'triangle', 1450, 1380, 0.09, 0.10); T.tone(E, d, t, 'sine', 2630, 2600, 0.06, 0.05); }
      if (o.kind === 'can') { T.tone(E, d, t, 'triangle', 1180, 1160, 0.10, 0.13); T.tone(E, d, t, 'triangle', 2090, 2060, 0.07, 0.07); T.tone(E, d, t, 'sine', 3320, 3290, 0.05, 0.04); }
      if (o.hard) { T.tone(E, d, t + 0.10, 'sine', heavy ? 90 : 230, 70, 0.07, 0.25); T.noise(E, d, t + 0.10, 'lowpass', 1200, 300, 0.7, 0.05, 0.2); }
    },
    /** Into a clip of the belt, or the pack's flap. */
    hand_stow(E, t, o) {
      const d = out(E, t, o);
      T.noise(E, d, t, 'bandpass', o.out ? 700 : 1500, o.out ? 1700 : 600, 1.2, 0.14, 0.32, 0.02);
      if (o.where === 'belt' || o.where === 'hip' || o.where === 'sling') { T.noise(E, d, t + 0.09, 'highpass', 3200, 2600, 0.8, 0.016, 0.5, 0.001); T.tone(E, d, t + 0.09, 'square', 980, 700, 0.018, 0.10, 0.001); }
      else T.noise(E, d, t + 0.10, 'bandpass', 420, 260, 0.9, 0.16, 0.35, 0.02);
    },
    hand_throw(E, t, o) { const d = out(E, t, o); T.noise(E, d, t, 'bandpass', 500, 1500, 1.4, 0.16, 0.4, 0.05); },
    /** A swallow: two soft knocks in the throat, water over them. */
    hand_gulp(E, t, o) {
      const d = out(E, t, o, 0.02), k = o.k ?? 0.5;
      T.noise(E, d, t, 'bandpass', 700 + 200 * k, 380, 3, 0.13, 0.30, 0.03);
      T.tone(E, d, t + 0.13, 'sine', 300 + 40 * k, 130, 0.09, 0.55, 0.008);
      T.tone(E, d, t + 0.25, 'sine', 210, 105, 0.07, 0.35, 0.008);
      T.noise(E, d, t + 0.32, 'bandpass', 1300, 800, 2, 0.10, 0.08, 0.03);
    },
    hand_bite(E, t, o) {
      const d = out(E, t, o, 0.02);
      for (let i = 0; i < 3; i++) T.noise(E, d, t + i * 0.13 + (o.k ?? 0) * 0.03, 'bandpass', 1500 - i * 250, 600, 1.4, 0.06, 0.34 - i * 0.07, 0.004);
      T.noise(E, d, t, 'highpass', 4000, 2600, 0.7, 0.03, 0.18);
    },
    hand_hiss(E, t, o) { const d = out(E, t, o); T.noise(E, d, t, 'highpass', 5200, 2400, 0.7, o.s ?? 0.6, 0.30, 0.03); T.noise(E, d, t, 'bandpass', 2600, 1200, 2, (o.s ?? 0.6) * 0.9, 0.18, 0.03); },
    hand_inject(E, t, o) { const d = out(E, t, o, 0.05); T.noise(E, d, t, 'highpass', 2600, 2600, 0.8, 0.014, 0.6, 0.001); T.tone(E, d, t, 'square', 420, 200, 0.03, 0.2, 0.001); T.noise(E, d, t + 0.03, 'highpass', 6000, 3500, 0.8, 0.42, 0.20, 0.02); },
    /** The tap's handle: a dry squeak. */
    hand_squeak(E, t, o) { const d = out(E, t, o); T.tone(E, d, t, 'sawtooth', 720, 910, 0.10, 0.05, 0.02); T.tone(E, d, t + 0.09, 'sawtooth', 860, 640, 0.09, 0.04, 0.01); T.noise(E, d, t, 'bandpass', 1800, 1300, 5, 0.18, 0.12, 0.02); },
    /** A dry pipe coughs: air knocks through it, then nothing. */
    hand_cough(E, t, o) {
      const d = out(E, t, o, 0.25);
      for (const [dt, k] of [[0, 1], [0.24, 0.8], [0.41, 0.5], [0.80, 0.7]]) { T.noise(E, d, t + dt, 'bandpass', 420, 170, 1.6, 0.15, 0.55 * k, 0.01); T.tone(E, d, t + dt, 'sine', 92, 58, 0.12, 0.5 * k, 0.008); T.noise(E, d, t + dt, 'highpass', 3000, 1800, 0.7, 0.09, 0.10 * k, 0.01); }
    },
    hand_drop(E, t, o) { const d = out(E, t, o, 0.3); T.tone(E, d, t, 'sine', 900, 1900, 0.045, 0.30, 0.002); T.tone(E, d, t + 0.05, 'sine', 1300, 700, 0.05, 0.10, 0.002); },
    hand_zip(E, t, o) { const d = out(E, t, o, 0.05), n = 16; for (let i = 0; i < n; i++) T.noise(E, d, t + i * (o.s ?? 0.34) / n, 'bandpass', (o.shut ? 3000 - i * 80 : 1700 + i * 90), 2200, 3, 0.022, 0.22, 0.002); },
    hand_latch(E, t, o) { const d = out(E, t, o, 0.25); T.noise(E, d, t, 'highpass', 2400, 1800, 0.8, 0.02, 0.4, 0.001); T.tone(E, d, t, 'sine', 160, 90, 0.08, 0.5, 0.002); T.tone(E, d, t + 0.02, 'triangle', 620, 580, 0.12, 0.10, 0.002); },
    hand_hinge(E, t, o) { const d = out(E, t, o, 0.3); T.tone(E, d, t, 'sawtooth', 210, 260, 0.38, 0.018, 0.06); T.noise(E, d, t, 'bandpass', 600, 900, 2, 0.4, 0.10, 0.08); },
    /** A dry swallow in the helmet: the player is thirsty. */
    hand_drygulp(E, t, o) { const d = out(E, t, o, 0.02); T.noise(E, d, t, 'bandpass', 1100, 700, 2.4, 0.16, 0.10, 0.05); T.tone(E, d, t + 0.17, 'sine', 170, 95, 0.08, 0.30, 0.01); T.noise(E, d, t + 0.5, 'bandpass', 900, 1500, 1.2, 0.5, 0.06, 0.2); },
    /** The vend: a motor, a thing falls into the tray. */
    hand_vend(E, t, o) { const d = out(E, t, o, 0.25); T.tone(E, d, t, 'sawtooth', 120, 150, 0.55, 0.05, 0.05); T.noise(E, d, t, 'bandpass', 800, 1100, 2, 0.55, 0.10, 0.05); T.tone(E, d, t + 0.62, 'sine', 170, 70, 0.14, 0.8, 0.003); T.noise(E, d, t + 0.62, 'lowpass', 1700, 400, 0.7, 0.10, 0.5, 0.002); T.tone(E, d, t + 0.72, 'sine', 210, 90, 0.08, 0.3, 0.003); },
  });
}
