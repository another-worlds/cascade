// The voices of the new weapons and of what is thrown. Each is told from the
// others with closed eyes: the shotgun is a broad thump and a rattle of
// needles, the submachine gun a dry wooden tick, the rifle a whip with a long
// tail; the fore-end is worked in two strokes; smoke hisses, fragments crack
// and rain, a flash leaves a whistle in the ears.
import {SHOTS, out, env, tone, burst, metal} from '../../audio/shots.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {ramp} from '../../audio/engine.mjs';

/** A far one is dull: `o.far` 0 … 1 closes the filter. */
function open(E, t, o) {
  const d = out(E, t, {...o, wet: 0.12 + 0.35 * (o.far ?? 0)}), f = E.filt('lowpass', 700 + 12000 * Math.pow(1 - (o.far ?? 0), 2.2), 0.5);
  f.connect(d);
  return f;
}
const shotgun = (E, d, t, k) => {
  burst(E, d, t, 'white', 'lowpass', 5200 * k, 420, 0.7, 0.16, 0.9, 0.0006);
  tone(E, d, t, 'sine', 142 * k, 38, 0.26, 0.95, 0.001);
  burst(E, d, t + 0.006, 'brown', 'lowpass', 900, 130, 0.8, 0.42, 0.55, 0.004);
  for (let i = 0; i < 6; i++) burst(E, d, t + 0.012 + i * 0.009 + Math.random() * 0.006, 'pink', 'bandpass', 2600 + Math.random() * 2600, 1600, 3, 0.018, 0.16, 0.0006);
};
const smg = (E, d, t, k) => {
  burst(E, d, t, 'white', 'bandpass', 2900 * k, 1500, 1.5, 0.032, 0.7, 0.0005);
  tone(E, d, t, 'square', 420 * k, 150, 0.03, 0.16, 0.0008);
  tone(E, d, t, 'sine', 205 * k, 84, 0.055, 0.42, 0.0008);
  burst(E, d, t + 0.022, 'pink', 'bandpass', 5200, 3800, 3, 0.012, 0.18, 0.0006);
};
const rifle = (E, d, t, k) => {
  burst(E, d, t, 'white', 'highpass', 5200 * k, 1500, 0.8, 0.07, 0.85, 0.0004);
  tone(E, d, t, 'sawtooth', 1850 * k, 90, 0.10, 0.22, 0.0006);
  tone(E, d, t, 'sine', 118 * k, 34, 0.34, 0.85, 0.001);
  burst(E, d, t + 0.03, 'pink', 'bandpass', 1500, 260, 0.6, 1.25, 0.30, 0.02);
  burst(E, d, t + 0.34, 'brown', 'lowpass', 460, 90, 0.7, 1.1, 0.22, 0.12);
};

Object.assign(SHOTS, {
  armShotgun(E, t, o) { const d = open(E, t, o.quiet ? {...o, gain: (o.gain ?? 1) * 0.4} : o); shotgun(E, d, t, 0.97 + Math.random() * 0.06); },
  armSmg(E, t, o) { const d = open(E, t, o.quiet ? {...o, gain: (o.gain ?? 1) * 0.45} : o); smg(E, d, t, 0.97 + Math.random() * 0.06); },
  armRifle(E, t, o) { const d = open(E, t, o.quiet ? {...o, gain: (o.gain ?? 1) * 0.5} : o); rifle(E, d, t, 0.98 + Math.random() * 0.04); },
  /** The fore-end: back, then home. */
  armPump(E, t, o) {
    const d = out(E, t, o), k = o.k ? 1 : 0;
    burst(E, d, t, 'pink', 'bandpass', k ? 1300 : 1900, k ? 2300 : 1100, 1.6, 0.075, 0.42, 0.006);
    burst(E, d, t + 0.07, 'white', 'bandpass', k ? 2500 : 3300, 1400, 1.8, 0.022, 0.75, 0.0006); tone(E, d, t + 0.07, 'sine', k ? 240 : 310, 92, 0.07, 0.5, 0.001);
    metal(E, d, t + 0.072, k ? 1150 : 1500, 0.14, 0.09, [1, 1.7, 2.6]);
  },
  armCellOut(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 2600, 1500, 2, 0.02, 0.6, 0.0006); tone(E, d, t, 'sine', 300, 130, 0.05, 0.35, 0.001); burst(E, d, t + 0.03, 'pink', 'bandpass', 1500, 800, 1.4, 0.11, 0.3, 0.01); },
  armCellIn(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'pink', 'bandpass', 900, 1700, 1.4, 0.07, 0.32, 0.01); burst(E, d, t + 0.075, 'white', 'bandpass', 3000, 1300, 1.8, 0.026, 0.8, 0.0006); tone(E, d, t + 0.075, 'sine', 215, 78, 0.10, 0.6, 0.001); metal(E, d, t + 0.078, 1720, 0.16, 0.08, [1, 1.8, 2.9]); },
  armDry(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'bandpass', 3600, 2600, 3, 0.014, 0.55, 0.0005); tone(E, d, t, 'sine', 380, 260, 0.03, 0.2, 0.001); },
  /** The coil is full: a small clear note, a second above it. */
  armFull(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'sine', 1760, 1760, 0.12, 0.2, 0.002); tone(E, d, t + 0.04, 'sine', 2637, 2637, 0.2, 0.12, 0.002); },
  /** The barrel is too hot: a hiss of vented gas, three low notes. */
  armHot(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'white', 'highpass', 3600, 2100, 0.7, 1.5, 0.22, 0.02); for (const k of [0, 0.14, 0.28]) tone(E, d, t + k, 'square', 520, 500, 0.07, 0.05, 0.004); },
  // ---- the three that are thrown
  armPin(E, t, o) { const d = out(E, t, o); metal(E, d, t, 3100, 0.12, 0.16, [1, 1.5, 2.2]); burst(E, d, t, 'white', 'highpass', 5200, 3900, 1, 0.03, 0.3, 0.0008); },
  armLever(E, t, o) { const d = out(E, t, o); metal(E, d, t, 2300, 0.22, 0.2, [1, 1.62, 2.4, 3.3]); burst(E, d, t + 0.03, 'white', 'bandpass', 4200, 3000, 3, 0.03, 0.34, 0.001); burst(E, d, t + 0.05, 'pink', 'highpass', 4600, 4200, 0.8, 0.4, 0.06, 0.01); },
  armSwing(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'pink', 'bandpass', 420, 1500, 1.2, 0.2, 0.38, 0.05); },
  armTok(E, t, o) { const d = open(E, t, o), k = 0.92 + Math.random() * 0.16; metal(E, d, t, 980 * k, 0.14, 0.16, [1, 1.57, 2.34]); tone(E, d, t, 'sine', 260 * k, 120, 0.05, 0.3, 0.001); },
  armBeep(E, t, o) { const d = out(E, t, o); tone(E, d, t, 'square', 1960, 1960, 0.03, 0.10, 0.002); },
  armFrag(E, t, o) {
    const d = open(E, t, o);
    burst(E, d, t, 'white', 'highpass', 2600, 420, 0.7, 0.18, 0.9, 0.0006);
    burst(E, d, t, 'brown', 'lowpass', 980, 60, 0.7, 1.15, 1.0, 0.003); tone(E, d, t, 'sine', 104, 27, 0.75, 0.95, 0.002);
    for (let i = 0; i < 14; i++) metal(E, d, t + 0.06 + Math.random() * 0.75, 1900 + Math.random() * 3600, 0.05, 0.07, [1, 1.7]);
  },
  armSmoke(E, t, o) { const d = open(E, t, o); burst(E, d, t, 'white', 'bandpass', 2400, 900, 0.9, 0.05, 0.6, 0.001); burst(E, d, t + 0.02, 'pink', 'bandpass', 3400, 1300, 0.6, 3.4, 0.42, 0.06); },
  armFlash(E, t, o) { const d = open(E, t, o); burst(E, d, t, 'white', 'highpass', 1700, 6200, 0.6, 0.10, 1.0, 0.0004); tone(E, d, t, 'square', 2300, 190, 0.06, 0.4, 0.0004); burst(E, d, t + 0.01, 'brown', 'lowpass', 1400, 140, 0.7, 0.5, 0.75, 0.002); },
  // ---- the rack and the desk
  armHook(E, t, o) { const d = out(E, t, o); burst(E, d, t, 'pink', 'bandpass', 1700, 900, 1.2, 0.05, 0.35, 0.002); metal(E, d, t + 0.02, o.k ? 820 : 1040, 0.26, 0.10, [1, 1.52, 2.4]); tone(E, d, t + 0.02, 'sine', 180, 80, 0.07, 0.3, 0.001); },
  armPaid(E, t, o) { const d = out(E, t, o); [784, 1047, 1568].forEach((f, i) => tone(E, d, t + i * 0.075, 'triangle', f, f, 0.16 + i * 0.05, 0.13, 0.004)); },
  // ---- others' weapons, heard from afar
  sqShotgun(E, t, o) { shotgun(E, open(E, t, o), t, 0.9 + Math.random() * 0.08); },
  sqSmg(E, t, o) { smg(E, open(E, t, o), t, 0.88 + Math.random() * 0.1); },
  sqMarksman(E, t, o) { rifle(E, open(E, t, o), t, 0.86 + Math.random() * 0.06); },
});

Object.assign(VOICES, {
  /** After a flash: a thin whistle that slowly goes. */
  armRing: {bus: 'sfx', make(E, g) {
    const k = kit(E), a = k.osc('sine', 5480), b = k.osc('sine', 5512), n = k.filt('bandpass', 5500, 18);
    k.chain(a, k.gain(0.10), g); k.chain(b, k.gain(0.07), g); k.chain(k.noise('white'), n, k.gain(0.12), g);
    return {sources: k.sources, set(p, t, last) { ramp(a.frequency, 5480 - 500 * (1 - (p.k ?? 1)), t, 0.2, last, 'a'); }};
  }},
  /** A canister that gives smoke. */
  armHiss: {bus: 'sfx', make(E, g) {
    const k = kit(E), f = k.filt('bandpass', 2600, 0.8);
    k.chain(k.noise('pink'), f, k.gain(0.6), g); k.lfo(6.1, 500, f.frequency);
    return {sources: k.sources, set() {}};
  }},
});
