// The sounds of the everyday things, synthesized: a switch, a bell, a drawer,
// a fridge, dice, paper, a beep of the stove, foam, and what a small radio
// plays (a voice behind the noise, a slow old tune).
import {SHOTS, out, tone, burst} from '../../audio/shots.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';

const noise = (E, d, t, type, f0, f1, q, len, gain, att = 0.004) => burst(E, d, t, 'white', type, f0, f1, q, len, gain, att);

export function addSounds() {
  if (SHOTS.daily_switch) return;
  Object.assign(SHOTS, {
    daily_switch(E, t, o) { const d = out(E, t, o, 0.12); noise(E, d, t, 'highpass', 2600, 2000, 0.8, 0.014, 0.6, 0.001); tone(E, d, t, 'square', o.on ? 520 : 390, 210, 0.022, 0.22, 0.001); tone(E, d, t + 0.028, 'sine', 170, 120, 0.05, 0.35, 0.002); },
    /** A desk bell: a clean strike that rings on. */
    daily_bell(E, t, o) { const d = out(E, t, o, 0.35); noise(E, d, t, 'highpass', 5200, 4200, 0.8, 0.010, 0.4, 0.001); for (const [f, l, k] of [[2093, 1.5, 0.30], [4186 * 1.004, 0.9, 0.16], [5588, 0.5, 0.10], [2093 * 0.502, 0.6, 0.08]]) tone(E, d, t, 'sine', f, f * 0.999, l, k, 0.002); },
    daily_drawer(E, t, o) { const d = out(E, t, o, 0.2); noise(E, d, t, 'bandpass', o.shut ? 480 : 360, o.shut ? 330 : 520, 1.6, 0.34, 0.24, 0.05); noise(E, d, t, 'bandpass', 1500, 1900, 3, 0.3, 0.07, 0.06); },
    /** A leaf meets its frame: `k` how hard. */
    daily_shut(E, t, o) { const d = out(E, t, o, 0.25), k = o.k ?? 0.5; tone(E, d, t, 'sine', 130 - 40 * k, 52, 0.12 + 0.08 * k, 0.45 + 0.6 * k, 0.002); noise(E, d, t, 'lowpass', 1500, 400, 0.7, 0.05, 0.3 + 0.4 * k, 0.002); noise(E, d, t + 0.012, 'highpass', 2400, 1700, 0.8, 0.018, 0.28 * k, 0.001); },
    /** The rubber of a fridge lets go. */
    daily_seal(E, t, o) { const d = out(E, t, o, 0.1); noise(E, d, t, 'bandpass', 320, 900, 1.4, 0.09, 0.5, 0.01); tone(E, d, t, 'sine', 88, 140, 0.09, 0.35, 0.01); },
    daily_dice(E, t, o) { const d = out(E, t, o, 0.15); for (let i = 0; i < 7; i++) { const a = t + [0, 0.05, 0.13, 0.2, 0.31, 0.42, 0.56][i], k = 0.5 * 0.78 ** i; tone(E, d, a, 'triangle', 1250 + (i * 337) % 700, 700, 0.022, k, 0.001); noise(E, d, a, 'bandpass', 2100, 1500, 1.5, 0.02, k * 0.7, 0.001); } },
    daily_shake(E, t, o) { const d = out(E, t, o, 0.05); for (let i = 0; i < 5; i++) { tone(E, d, t + i * 0.075, 'triangle', 1500 + (i * 211) % 500, 900, 0.016, 0.16, 0.001); noise(E, d, t + i * 0.075, 'bandpass', 2600, 1900, 2, 0.014, 0.14, 0.001); } },
    daily_paper(E, t, o) { const d = out(E, t, o, 0.05); for (const [dt, k] of [[0, 0.5], [0.05, 0.3], [0.13, 0.4]]) noise(E, d, t + dt, 'bandpass', 3400, 5200, 0.9, 0.05, 0.22 * k, 0.01); },
    /** The ration is hot: two beeps. */
    daily_beep(E, t, o) { const d = out(E, t, o, 0.1); for (const dt of [0, 0.19, 0.38]) tone(E, d, t + dt, 'square', 1760, 1760, 0.09, 0.07, 0.004); },
    daily_note(E, t, o) { const d = out(E, t, o, 0.2), f = o.f ?? 330; tone(E, d, t, 'triangle', f, f, o.s ?? 0.9, 0.16, 0.006); tone(E, d, t, 'sine', f * 2.001, f * 2, (o.s ?? 0.9) * 0.5, 0.06, 0.004); noise(E, d, t, 'bandpass', 2300, 1800, 2, 0.012, 0.05, 0.001); },
    daily_tune(E, t, o) { const d = out(E, t, o, 0.05); noise(E, d, t, 'bandpass', 700, 2600, 6, 0.32, 0.22, 0.03); tone(E, d, t + 0.05, 'sine', 640, 1900, 0.2, 0.05, 0.04); },
    daily_foam_end(E, t, o) { const d = out(E, t, o, 0.2); noise(E, d, t, 'bandpass', 2400, 500, 0.8, 0.35, 0.35, 0.004); },
    daily_fire_out(E, t, o) { const d = out(E, t, o, 0.4); noise(E, d, t, 'highpass', 3600, 900, 0.7, 1.4, 0.5, 0.02); noise(E, d, t, 'bandpass', 500, 160, 0.9, 1.0, 0.4, 0.02); },
    daily_splash(E, t, o) { const d = out(E, t, o, 0.3); noise(E, d, t, 'bandpass', 1500, 600, 0.9, 0.22, 0.5, 0.004); for (let i = 0; i < 4; i++) tone(E, d, t + 0.05 + i * 0.07, 'sine', 700 + i * 160, 1500, 0.04, 0.14, 0.002); },
    /** Something small and round rolls to its rest. */
    daily_roll(E, t, o) { const d = out(E, t, o, 0.12); for (let i = 0; i < 6; i++) noise(E, d, t + i * 0.034 * (1 + i * 0.16), 'bandpass', 760 - i * 40, 520, 3.2, 0.03, 0.16 * 0.82 ** i, 0.006); },
    /** A bullet goes through a light thing. */
    daily_hit(E, t, o) { const d = out(E, t, o, 0.25); noise(E, d, t, 'highpass', 3000, 1600, 0.8, 0.03, 0.7, 0.001); tone(E, d, t, 'triangle', 1900, 820, 0.05, 0.4, 0.001); tone(E, d, t + 0.01, 'sine', 3120, 3050, 0.16, 0.08, 0.001); },
    daily_rub(E, t, o) { const d = out(E, t, o, 0.05); noise(E, d, t, 'bandpass', 900, 1600, 1.1, 0.13, 0.12, 0.04); },
  });
  /** Somebody speaks on the radio: no words, a voice through a small speaker. */
  VOICES.daily_talk ??= {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E), sp = k.filt('bandpass', 1250, 0.7), am = k.gain(0.4), cut = k.filt('highpass', 320);
    cut.connect(sp); sp.connect(g);
    const voice = k.osc('sawtooth', 118); k.lfo(0.83, 14, voice.frequency); k.lfo(3.1, 9, voice.frequency);
    const f1 = k.filt('bandpass', 560, 4.5), f2 = k.filt('bandpass', 1350, 5); k.lfo(2.3, 210, f1.frequency); k.lfo(1.7, 420, f2.frequency);
    k.chain(voice, f1, am); k.chain(voice, f2, am); k.chain(am, cut);
    k.lfo(4.3, 0.3, am.gain); k.lfo(0.61, 0.25, am.gain);
    k.chain(k.noise('white'), k.filt('bandpass', 2600, 0.6), k.gain(0.035), g);
    return {sources: k.sources};
  }};
  /** A radio between the notes: a soft crackle. */
  VOICES.daily_wave ??= {bus: 'sfx', spatial: true, make(E, g) { const k = kit(E); k.chain(k.noise('pink'), k.filt('bandpass', 1900, 0.8), k.gain(0.10), g); return {sources: k.sources}; }};
  /** The jet of an extinguisher. */
  VOICES.daily_foam ??= {bus: 'sfx', make(E, g) { const k = kit(E); k.chain(k.noise('white'), k.filt('bandpass', 2100, 0.5), k.gain(0.7), g); const b = k.gain(0.5); k.chain(k.noise('pink'), k.filt('lowpass', 420), b, g); k.lfo(13, 0.2, b.gain); return {sources: k.sources}; }};
  /** A fridge hums to itself. */
  VOICES.daily_hum ??= {bus: 'sfx', spatial: true, make(E, g) { const k = kit(E); k.chain(k.osc('sine', 100), k.gain(0.5), g); k.chain(k.osc('triangle', 50), k.gain(0.3), g); k.chain(k.osc('sine', 200.7), k.gain(0.10), g); return {sources: k.sources}; }};
}

/** The old record: a slow waltz in a minor key, by numbers. */
const SCALE = [220, 246.9, 261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3, 587.3, 659.3];
export function tuneNote(bar, beat, song) {
  const root = [0, 3, 4, 0, 5, 3, 4, 0][(bar + song) % 8], h = (n) => { const s = Math.sin((bar * 3 + beat) * 12.9 + song * 78.2 + n * 37.7) * 43758.5; return s - Math.floor(s); };
  if (beat === 0) return [SCALE[root] / 2, 1.1];
  if (h(1) < 0.18) return null;
  return [SCALE[Math.min(11, root + [2, 4, 7, 5][Math.floor(h(2) * 4)])], beat === 2 && h(3) > 0.6 ? 0.4 : 0.8];
}
