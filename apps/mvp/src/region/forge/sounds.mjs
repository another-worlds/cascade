// The sounds of the big bench, the range and the repair: short and dry, metal
// on metal, a small motor; the same grain as the page's own (audio/shots.mjs).
import {SHOTS} from '../../audio/shots.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {ramp} from '../../audio/engine.mjs';

function out(E, o) {
  const g = E.gain(o.gain ?? 1);
  let tail = g;
  if (o.pos) {
    const p = E.ac.createPanner(), l = Math.hypot(...o.pos) || 1;
    p.panningModel = 'equalpower'; p.rolloffFactor = 0;
    p.positionX.value = o.pos[0] / l; p.positionY.value = o.pos[1] / l; p.positionZ.value = o.pos[2] / l;
    g.connect(p); tail = p;
  }
  tail.connect(E.buses[o.bus ?? 'sfx'].g);
  return g;
}
function env(E, dest, t, peak, a, d) {
  const g = E.gain(0);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + a + d);
  g.connect(dest);
  return g;
}
function tone(E, dest, t, type, f0, f1, dur, peak, a = 0.003) {
  const o = E.ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  o.connect(env(E, dest, t, peak, a, dur)); o.start(t); o.stop(t + a + dur + 0.05);
}
function hiss(E, dest, t, type, f0, f1, Q, dur, peak, a = 0.002, kind = 'white') {
  const s = E.ac.createBufferSource();
  s.buffer = E.N[kind] ?? E.N.pink;
  const f = E.filt(type, f0, Q);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
  s.connect(f); f.connect(env(E, dest, t, peak, a, dur));
  s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
}
/** Struck metal: a few bright partials that die at their own pace. */
function ping(E, d, t, f, peak, dur) { for (const [k, a, l] of [[1, 1, 1], [2.76, 0.5, 0.6], [5.4, 0.28, 0.35], [8.9, 0.12, 0.2]]) tone(E, d, t, 'sine', f * k, f * k, dur * l, peak * a, 0.0015); }

export {out, tone, hiss, ping}; // the mechanisms of broken units speak with the same grain (nodes/sounds.mjs)

Object.assign(SHOTS, {
  /** A part leaves the table or lies down on it. */
  forgeTake(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 2600, 900, 1.2, 0.07, 0.3); ping(E, d, t, 1300, 0.05, 0.12); },
  forgeLay(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 170, 80, 0.09, 0.34); hiss(E, d, t, 'bandpass', 900, 500, 0.9, 0.06, 0.3); ping(E, d, t + 0.004, 900, 0.05, 0.16); },
  /** One notch of the turn. */
  forgeTurn(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 3800, 3000, 3, 0.018, 0.22); tone(E, d, t, 'square', 210, 180, 0.012, 0.05); },
  /** The seat takes the part: a heavy two-step clack. */
  forgeSeat(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 230, 66, 0.13, 0.55); hiss(E, d, t, 'bandpass', 2300, 1100, 1.4, 0.04, 0.5); hiss(E, d, t + 0.045, 'bandpass', 3400, 1700, 1.6, 0.05, 0.46); ping(E, d, t + 0.046, 1720, 0.08, 0.34); },
  /** A latch goes over. */
  forgeLatch(E, t, o) { const d = out(E, o); hiss(E, d, t, 'bandpass', 3000, 1500, 2, 0.03, 0.55); tone(E, d, t, 'sine', 320, 120, 0.07, 0.4); ping(E, d, t + 0.01, 2250, 0.09, 0.26); },
  /** The clutch of the driver: three quick clicks. */
  forgeClutch(E, t, o) { const d = out(E, o); for (let i = 0; i < 3; i++) { hiss(E, d, t + i * 0.04, 'bandpass', 2700, 2200, 3, 0.016, 0.5); tone(E, d, t + i * 0.04, 'square', 260, 210, 0.012, 0.08); } },
  /** An exact pull: a small clear bell. */
  forgeFine(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 1568, 1568, 0.3, 0.13); tone(E, d, t + 0.06, 'sine', 2349, 2349, 0.4, 0.11); },
  /** Material falls into the hopper. */
  forgeDrop(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', 120, 52, 0.2, 0.7); ping(E, d, t, 640, 0.2, 0.5); ping(E, d, t + 0.13, 760, 0.11, 0.4); hiss(E, d, t, 'lowpass', 1200, 300, 0.7, 0.14, 0.5); },
  /** The machine starts and lets go. */
  forgeStart(E, t, o) { const d = out(E, o); tone(E, d, t, 'sawtooth', 48, 190, 0.7, 0.13, 0.1); hiss(E, d, t, 'bandpass', 500, 2600, 1.2, 0.7, 0.2, 0.2); tone(E, d, t, 'sine', 90, 60, 0.12, 0.5); },
  forgeOut(E, t, o) { const d = out(E, o); tone(E, d, t, 'triangle', 880, 880, 0.12, 0.13); tone(E, d, t + 0.13, 'triangle', 1318, 1318, 0.26, 0.13); hiss(E, d, t, 'bandpass', 1500, 400, 0.8, 0.5, 0.22, 0.05, 'pink'); },
  /** The three lamps of the check, the last one is the answer. */
  forgeCheck(E, t, o) { const d = out(E, o); [660, 880, 1320].forEach((f, i) => tone(E, d, t + i * 0.2, 'triangle', f, f, i === 2 ? 0.5 : 0.12, 0.17)); tone(E, d, t + 0.4, 'sine', 110, 110, 0.5, 0.2, 0.03); },
  forgeServo(E, t, o) { const d = out(E, o); tone(E, d, t, 'sawtooth', 320, 540, 0.22, 0.035, 0.03); tone(E, d, t + 0.24, 'sawtooth', 540, 300, 0.2, 0.03, 0.02); },
  /** A bolt meets the steel target: a bright ring with the distance in it. */
  forgeDing(E, t, o) { const d = out(E, o); ping(E, d, t, 1180 + (o.k ?? 0) * 260, 0.34, 1.1); hiss(E, d, t, 'bandpass', 4200, 2000, 1.2, 0.04, 0.4); },
  /** The pistol: a short dry snap, a charged one lower and longer. */
  forgePistol(E, t, o) { const d = out(E, o), k = o.k ? 1.7 : 1; hiss(E, d, t, 'bandpass', 3600 / k, 900, 0.8, 0.055 * k, 0.75); tone(E, d, t, 'square', 980 / k, 190, 0.06 * k, 0.16); tone(E, d, t, 'sine', 170, 58, 0.1 * k, 0.6); ping(E, d, t + 0.01, 1900 / k, 0.05, 0.2); },
  /** A tester's probe: the reading comes. */
  forgeProbe(E, t, o) { const d = out(E, o); tone(E, d, t, 'sine', o.bad ? 740 : 988, o.bad ? 520 : 988, 0.16, 0.16); },
  forgeSpark(E, t, o) { const d = out(E, o); hiss(E, d, t, 'highpass', 3000, 5200, 0.7, 0.05, 0.6); hiss(E, d, t + 0.05, 'bandpass', 5200, 2600, 2, 0.03, 0.35); },
});

Object.assign(VOICES, {
  /** The machine makes a part: a singing head, a cooled cut. `k`: how hard it works. */
  forgeMachine: {bus: 'sfx', make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 3200, 0.6);
    lp.connect(g);
    const a = k.osc('sawtooth', 118), b = k.osc('sawtooth', 236.6), h = k.filt('bandpass', 1900, 1.6);
    k.chain(a, k.gain(0.10), lp); k.chain(b, k.gain(0.055), lp);
    k.chain(k.noise('white'), h, k.gain(0.17), lp); k.chain(k.noise('brown'), k.filt('lowpass', 210), k.gain(0.5), lp);
    k.lfo(5.3, 420, h.frequency); k.lfo(0.7, 9, a.frequency);
    return {sources: k.sources, set(p, t, last) { ramp(a.frequency, 96 + 40 * (p.k ?? 0.5), t, 0.1, last, 'a'); ramp(b.frequency, 193 + 81 * (p.k ?? 0.5), t, 0.1, last, 'b'); }};
  }},
  /** The driver in the hand: its pitch climbs with the pull. */
  forgeDriver: {bus: 'sfx', make(E, g) {
    const k = kit(E), o = k.osc('sawtooth', 140), f = k.filt('bandpass', 900, 1.1);
    k.chain(o, f, k.gain(0.5), g); k.chain(k.noise('pink'), k.filt('bandpass', 2400, 2), k.gain(0.12), g);
    return {sources: k.sources, set(p, t, last) { ramp(o.frequency, 130 + 210 * (p.k ?? 0), t, 0.03, last, 'o'); ramp(f.frequency, 800 + 900 * (p.k ?? 0), t, 0.03, last, 'f'); }};
  }},
  /** The stand holds a weapon to it: a low hum with a slow beat. */
  forgeStandHum: {bus: 'sfx', make(E, g) {
    const k = kit(E), am = k.gain(0.5);
    k.chain(k.osc('sine', 100), am, g); k.chain(k.osc('sine', 201.5), k.gain(0.2), am); k.chain(k.noise('pink'), k.filt('bandpass', 620, 2), k.gain(0.25), g);
    k.lfo(1.6, 0.2, am.gain);
    return {sources: k.sources};
  }},
});
