// One-shot sounds: footsteps by surface, chimes, clunks, the quantum boom,
// beeps. Each is scheduled at time t0 on the engine's context and cleans up
// by itself (sources stop at the end; nothing loops). o.gain scales it,
// o.pos (listener frame) pans it, o.wet sends it to the far hall reverb,
// o.bus picks the bus ('sfx' by default).
//
// Character as Star Citizen's (decided by the agent, Лёша не смотрел): short,
// soft-attack UI tones around 1–2 kHz; heavy low thumps for mechanisms; the
// quantum jump a deep falling boom with a crack on top.

function out(E, t0, o, dur) {
  const ac = E.ac;
  const g = E.gain(o.gain ?? 1);
  let tail = g;
  if (o.pos) {
    const p = ac.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.rolloffFactor = 0;
    const l = Math.hypot(...o.pos) || 1;
    p.positionX.value = o.pos[0] / l; p.positionY.value = o.pos[1] / l; p.positionZ.value = o.pos[2] / l;
    g.connect(p); tail = p;
  }
  tail.connect(E.buses[o.bus ?? 'sfx'].g);
  if (o.wet) { const w = E.gain(o.wet); tail.connect(w); w.connect(E.farSend); }
  return g;
}

/** An envelope gain: attack a, then an exponential fall to silence at a + d. */
function env(E, dest, t, peak, a, d) {
  const g = E.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(1e-4, t + a + d);
  g.connect(dest);
  return g;
}

/** A tone sweeping f0 → f1 over dur with attack a. */
function tone(E, dest, t, type, f0, f1, dur, peak, a = 0.005) {
  const o = E.ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  o.connect(env(E, dest, t, peak, a, dur));
  o.start(t); o.stop(t + a + dur + 0.05);
}

/** Filtered noise: filter f0 → f1 over dur. */
function burst(E, dest, t, kind, ftype, f0, f1, Q, dur, peak, a = 0.003) {
  const s = E.ac.createBufferSource();
  s.buffer = E.N[kind];
  const f = E.filt(ftype, f0, Q);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
  s.connect(f);
  f.connect(env(E, dest, t, peak, a, dur));
  s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05);
}

/** A held tone with a flat top (beeps): attack, hold, release. */
function beep(E, dest, t, f, hold, peak, type = 'sine') {
  const o = E.ac.createOscillator();
  o.type = type; o.frequency.value = f;
  const g = E.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.006);
  g.gain.setValueAtTime(peak, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + 0.03);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + hold + 0.06);
}

/** A struck metal: a few inharmonic partials. */
function metal(E, dest, t, f, dur, peak, partials = [1, 2.76, 5.4, 8.93]) {
  partials.forEach((m, i) => tone(E, dest, t, 'sine', f * m, f * m * 0.995, dur / (1 + i * 0.6), peak / (1 + i * 1.3), 0.002));
}

// For the parts of the district that bring their own sounds (GAMEPLAY.md).
// The cockpit's own sounds are made of the same pieces (cockpit/noises.mjs).
export {out, env, tone, burst, beep, metal};

const STEP = {
  concrete(E, d, t, k) {
    burst(E, d, t, 'white', 'bandpass', 1900, 1200, 1.1, 0.07, 0.32 * k);
    tone(E, d, t, 'sine', 115, 70, 0.09, 0.3 * k);
    burst(E, d, t + 0.012, 'pink', 'highpass', 3200, 3200, 0.7, 0.04, 0.05 * k);
  },
  stone(E, d, t, k) {
    burst(E, d, t, 'white', 'bandpass', 2600, 1700, 1.4, 0.06, 0.3 * k);
    tone(E, d, t, 'sine', 125, 75, 0.08, 0.26 * k);
  },
  wood(E, d, t, k) {
    tone(E, d, t, 'sine', 150, 92, 0.12, 0.42 * k);
    burst(E, d, t, 'pink', 'bandpass', 950, 700, 2, 0.05, 0.18 * k);
  },
  carpet(E, d, t, k) {
    burst(E, d, t, 'brown', 'lowpass', 420, 300, 0.7, 0.1, 0.35 * k, 0.01);
    burst(E, d, t, 'pink', 'lowpass', 1300, 900, 0.7, 0.06, 0.06 * k, 0.01);
  },
  metal(E, d, t, k) {
    burst(E, d, t, 'white', 'bandpass', 2500, 2000, 2, 0.04, 0.22 * k);
    metal(E, d, t, 410, 0.2, 0.08 * k);
    tone(E, d, t, 'sine', 125, 80, 0.08, 0.22 * k);
  },
  grate(E, d, t, k) {
    burst(E, d, t, 'white', 'bandpass', 3000, 2200, 1.5, 0.05, 0.2 * k);
    metal(E, d, t, 620, 0.14, 0.06 * k, [1, 2.4, 4.1]);
    tone(E, d, t, 'sine', 130, 85, 0.07, 0.2 * k);
  },
  dust(E, d, t, k) {
    burst(E, d, t, 'brown', 'lowpass', 650, 400, 0.7, 0.12, 0.3 * k, 0.01);
    burst(E, d, t + 0.01, 'pink', 'bandpass', 2600, 2000, 1.2, 0.08, 0.07 * k);
  },
};

export const SHOTS = {
  /** A footstep: o.surface, o.run, o.k (variation). */
  step(E, t, o) {
    const d = out(E, t, o, 0.3);
    (STEP[o.surface] ?? STEP.concrete)(E, d, t, (o.run ? 1.3 : 1) * (0.85 + 0.3 * (o.k ?? 0.5)));
  },
  /** Landing after a jump. */
  land(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 95, 55, 0.18, 0.5);
    (STEP[o.surface] ?? STEP.concrete)(E, d, t, 1.4);
  },
  /** Bed sheets, getting up. */
  rustle(E, t, o) {
    const d = out(E, t, o);
    for (let i = 0; i < 4; i++) burst(E, d, t + i * 0.32 + Math.random() * 0.1, 'pink', 'bandpass', 1400, 900, 0.8, 0.35, 0.09, 0.08);
  },
  /** Coffee machine: grind, then pour, then the ready beeps (3 s in all). */
  coffee(E, t, o) {
    const d = out(E, t, o);
    // Grind: a burr's buzz.
    const s = E.ac.createBufferSource(); s.buffer = E.N.white;
    const bp = E.filt('bandpass', 1700, 1.4);
    const am = E.gain(0.5);
    const lf = E.ac.createOscillator(); lf.type = 'sawtooth'; lf.frequency.value = 38;
    const lg = E.gain(0.4); lf.connect(lg); lg.connect(am.gain);
    s.connect(bp); bp.connect(am);
    const ge = E.gain(0);
    ge.gain.setValueAtTime(0, t); ge.gain.linearRampToValueAtTime(0.35, t + 0.08);
    ge.gain.setValueAtTime(0.35, t + 1.05); ge.gain.linearRampToValueAtTime(0, t + 1.2);
    am.connect(ge); ge.connect(d);
    s.start(t); s.stop(t + 1.25); lf.start(t); lf.stop(t + 1.25);
    tone(E, d, t, 'sawtooth', 95, 90, 1.1, 0.04, 0.05);
    // Pour: bubbling liquid.
    const p = E.ac.createBufferSource(); p.buffer = E.N.pink;
    const pf = E.filt('bandpass', 1100, 3);
    const lf2 = E.ac.createOscillator(); lf2.frequency.value = 9;
    const lg2 = E.gain(500); lf2.connect(lg2); lg2.connect(pf.frequency);
    const pe = E.gain(0);
    const t1 = t + 1.35;
    pe.gain.setValueAtTime(0, t1); pe.gain.linearRampToValueAtTime(0.3, t1 + 0.15);
    pe.gain.setValueAtTime(0.3, t1 + 1.3); pe.gain.linearRampToValueAtTime(0, t1 + 1.55);
    p.connect(pf); pf.connect(pe); pe.connect(d);
    p.start(t1); p.stop(t1 + 1.6); lf2.start(t1); lf2.stop(t1 + 1.6);
    tone(E, d, t1, 'sine', 70, 60, 1.4, 0.05, 0.1);
    beep(E, d, t + 3.0, 1318, 0.07, 0.08);
    beep(E, d, t + 3.14, 1760, 0.1, 0.08);
  },
  /** A cup set down / lifted. */
  clink(E, t, o) { const d = out(E, t, o); metal(E, d, t, 2400, 0.25, 0.06, [1, 1.47, 2.1]); },
  /** A sliding door (apartment, lift): a soft pneumatic whoosh and a stop. */
  door(E, t, o) {
    const d = out(E, t, o);
    const dur = o.dur ?? 0.8;
    burst(E, d, t, 'pink', 'bandpass', 380, 950, 1.2, dur, 0.3, 0.12);
    burst(E, d, t, 'white', 'highpass', 2500, 4000, 0.7, 0.25, 0.04, 0.02);
    tone(E, d, t + dur, 'sine', 90, 60, 0.12, 0.25);
    burst(E, d, t + dur, 'brown', 'lowpass', 300, 200, 0.7, 0.08, 0.25);
  },
  /** The lift arrives: a two-note bell. */
  chime(E, t, o) {
    const d = out(E, t, o);
    for (const [f, dt] of [[1046.5, 0], [783.99, 0.28]]) {
      tone(E, d, t + dt, 'sine', f, f, 1.3, 0.12, 0.004);
      tone(E, d, t + dt, 'sine', f * 2.01, f * 2.01, 0.5, 0.025, 0.004);
    }
  },
  /** The spaceport's PA: a three-note chime before an announcement. */
  pa(E, t, o) {
    const d = out(E, t, o);
    [[659.3, 0], [523.3, 0.42], [784, 0.84]].forEach(([f, dt]) => {
      tone(E, d, t + dt, 'sine', f, f, 1.6, 0.11, 0.01);
      tone(E, d, t + dt, 'triangle', f * 2, f * 2, 0.6, 0.02, 0.01);
    });
  },
  /** A distant announcement as a voice-like tone: no words, only cadence. */
  announce(E, t, o) {
    const d = out(E, t, o);
    const lp = E.filt('lowpass', 1500, 0.7); lp.connect(d);
    const dur = 2.6;
    const s = E.ac.createOscillator(); s.type = 'sawtooth';
    s.frequency.setValueAtTime(150, t);
    for (let i = 0; i < 6; i++) s.frequency.linearRampToValueAtTime(140 + 25 * Math.sin(i * 2.1), t + 0.4 * (i + 1));
    const f1 = E.filt('bandpass', 700, 4), f2 = E.filt('bandpass', 1200, 5);
    const am = E.gain(0);
    // Syllables: on/off at about 4 per second.
    for (let i = 0; i < 10; i++) {
      const a = t + 0.05 + i * 0.25;
      am.gain.setValueAtTime(0, a); am.gain.linearRampToValueAtTime(0.5 + 0.4 * ((i * 7) % 3) / 2, a + 0.05);
      am.gain.linearRampToValueAtTime(0.1, a + 0.2);
      f1.frequency.setValueAtTime(550 + (i * 173) % 400, a);
    }
    am.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(f1); s.connect(f2); f1.connect(am); f2.connect(am); am.connect(lp);
    s.start(t); s.stop(t + dur + 0.1);
  },
  /** A distant industrial clank (clean, far, reverberant). */
  clank(E, t, o) {
    const d = out(E, t, o);
    const lp = E.filt('lowpass', 2200, 0.7); lp.connect(d);
    const f = o.f ?? 180;
    metal(E, lp, t, f, 1.4, 0.3, [1, 2.31, 3.87, 6.11]);
    burst(E, lp, t, 'brown', 'lowpass', 500, 200, 0.7, 0.2, 0.4);
  },
  /** A relay's click. */
  relay(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 1500, 1500, 0.7, 0.012, 0.35, 0.001);
    tone(E, d, t, 'sine', 1200, 900, 0.03, 0.08, 0.001);
    tone(E, d, t, 'sine', 160, 120, 0.05, 0.15, 0.001);
  },
  /** The pilot sits: the ship powers up (a rising whine, relays, an «online» tone). */
  powerUp(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 70, 45, 0.4, 0.4);
    const lp = E.filt('lowpass', 2400, 0.8); lp.connect(d);
    tone(E, lp, t + 0.1, 'sawtooth', 110, 1150, 2.5, 0.07, 1.2);
    tone(E, lp, t + 0.1, 'sawtooth', 111.5, 1160, 2.5, 0.05, 1.2);
    for (const dt of [0.15, 0.6, 1.15, 1.7, 2.1]) SHOTS.relay(E, t + dt, {gain: 0.8 * (o.gain ?? 1), pos: o.pos});
    beep(E, d, t + 2.55, 880, 0.09, 0.09);
    beep(E, d, t + 2.7, 1318.5, 0.16, 0.09);
  },
  /** The pilot leaves the seat: the whine falls. */
  powerDown(E, t, o) {
    const d = out(E, t, o);
    const lp = E.filt('lowpass', 2000); lp.connect(d);
    tone(E, lp, t, 'sawtooth', 1000, 90, 1.8, 0.07, 0.02);
    SHOTS.relay(E, t, {gain: 0.8 * (o.gain ?? 1)});
    beep(E, d, t + 0.05, 1318.5, 0.07, 0.06);
    beep(E, d, t + 0.17, 880, 0.1, 0.06);
  },
  /** The seat: leather and its small servo. */
  seat(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'pink', 'bandpass', 600, 400, 1, 0.3, 0.25, 0.04);
    tone(E, d, t + 0.1, 'sawtooth', 220, 260, 0.45, 0.02, 0.05);
  },
  /** MFD / UI beeps: kind 'select', 'on', 'off', 'confirm', 'deny'. */
  ui(E, t, o) {
    const d = out(E, t, o);
    const k = o.kind ?? 'select';
    if (k === 'select') beep(E, d, t, 1568, 0.035, 0.07);
    else if (k === 'on') { beep(E, d, t, 1175, 0.04, 0.07); beep(E, d, t + 0.06, 1568, 0.05, 0.07); }
    else if (k === 'off') { beep(E, d, t, 1568, 0.04, 0.07); beep(E, d, t + 0.06, 1175, 0.05, 0.07); }
    else if (k === 'confirm') { beep(E, d, t, 1318, 0.05, 0.08); beep(E, d, t + 0.08, 1760, 0.09, 0.08); }
    else if (k === 'deny') { beep(E, d, t, 440, 0.08, 0.08, 'triangle'); beep(E, d, t + 0.12, 392, 0.12, 0.08, 'triangle'); }
    else if (k === 'press') { beep(E, d, t, 2093, 0.02, 0.05); beep(E, d, t + 0.025, 1568, 0.025, 0.04); }
  },
  /** The wristband up / down (o.open). */
  wrist(E, t, o) {
    const d = out(E, t, o);
    if (o.open) tone(E, d, t, 'sine', 1180, 1760, 0.09, 0.08, 0.01);
    else tone(E, d, t, 'sine', 1660, 1050, 0.09, 0.06, 0.01);
    burst(E, d, t, 'pink', 'bandpass', 2400, 1800, 1, 0.06, 0.03, 0.01);
  },
  /** A soft chime (key hints on the dash, the wristband's nudge). */
  soft(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 1046.5, 1046.5, 0.7, 0.05, 0.02);
    tone(E, d, t + 0.09, 'sine', 1568, 1568, 0.6, 0.035, 0.02);
  },
  /** The ship touches down (o.k impact 0..1). */
  touch(E, t, o) {
    const d = out(E, t, o);
    const k = o.k ?? 0.5;
    tone(E, d, t, 'sine', 75, 38, 0.45, 0.6 * (0.4 + k));
    burst(E, d, t, 'brown', 'lowpass', 260, 120, 0.7, 0.35, 0.6 * (0.4 + k));
    metal(E, d, t + 0.02, 140, 0.4, 0.05 * (0.4 + k));
    burst(E, d, t + 0.25, 'pink', 'bandpass', 1500, 600, 1, 0.5, 0.05, 0.05); // a hiss of the struts
  },
  /** End stop of a mechanism (gear locked, stair down, door shut). */
  clunk(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 110, 65, 0.16, 0.4);
    burst(E, d, t, 'brown', 'lowpass', 700, 300, 0.8, 0.1, 0.5);
    metal(E, d, t, 260, 0.22, 0.05, [1, 2.7, 4.6]);
  },
  /** A crate locked into a cell / set on a plate: a heavy magnetic clamp. */
  lock(E, t, o) {
    const d = out(E, t, o);
    SHOTS.clunk(E, t, o);
    tone(E, d, t + 0.04, 'square', 60, 60, 0.12, 0.05);
    beep(E, d, t + 0.18, 1760, 0.04, 0.04);
  },
  /** Quantum: the drive engages (a clamp and a rising tone). */
  qtArm(E, t, o) {
    const d = out(E, t, o);
    SHOTS.relay(E, t, o);
    tone(E, d, t, 'sine', 55, 90, 0.6, 0.3, 0.05);
    beep(E, d, t + 0.05, 1175, 0.06, 0.06);
  },
  /** Calibration tick. */
  tick(E, t, o) {
    const d = out(E, t, o);
    beep(E, d, t, o.f ?? 2093, 0.012, 0.05);
    burst(E, d, t, 'white', 'highpass', 4000, 4000, 0.7, 0.01, 0.04, 0.001);
  },
  /** The jump: a deep falling boom with a crack and an upward «whoomp». */
  boom(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 90, 26, 2.2, 0.75, 0.01);
    tone(E, d, t, 'sine', 180, 52, 1.2, 0.25, 0.01);
    burst(E, d, t, 'brown', 'lowpass', 900, 70, 0.8, 2.2, 0.8, 0.005);
    burst(E, d, t, 'white', 'highpass', 2500, 6000, 0.7, 0.18, 0.25, 0.001);
    burst(E, d, t + 0.05, 'pink', 'bandpass', 200, 3500, 1.5, 0.9, 0.25, 0.3);
  },
  /** Leaving quantum: a falling whoosh and a thump. */
  qtExit(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'pink', 'bandpass', 3600, 180, 1.2, 1.1, 0.4, 0.05);
    tone(E, d, t + 0.35, 'sine', 70, 34, 0.8, 0.55, 0.01);
    burst(E, d, t + 0.35, 'brown', 'lowpass', 400, 90, 0.7, 0.6, 0.45);
    tone(E, d, t, 'sawtooth', 1200, 140, 1.2, 0.03, 0.05);
  },
  /** The spool cancelled: the whine falls away. */
  qtCancel(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sawtooth', o.f ?? 600, 80, 1.2, 0.05, 0.01);
    SHOTS.ui(E, t, {kind: 'deny', gain: o.gain});
  },
  /** The mining ping: a sonar-like sweep out. */
  ping(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 2200, 700, 0.9, 0.09, 0.005);
    tone(E, d, t, 'sine', 330, 160, 0.6, 0.15, 0.005);
    burst(E, d, t, 'pink', 'bandpass', 3000, 900, 3, 0.7, 0.05, 0.01);
  },
  /** Warning beep (laser energy over 65) and the alarm (over 85). */
  warn(E, t, o) { beep(E, out(E, t, o), t, 1760, 0.07, 0.07, 'square'); },
  alarm(E, t, o) {
    const d = out(E, t, o);
    const lp = E.filt('lowpass', 3000); lp.connect(d);
    beep(E, lp, t, 988, 0.1, 0.07, 'square');
    beep(E, lp, t + 0.12, 740, 0.1, 0.07, 'square');
  },
  /** A rock cracks into fragments. */
  crack(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 500, 300, 0.7, 0.5, 0.45, 0.002);
    tone(E, d, t, 'sine', 62, 34, 1.3, 0.6, 0.005);
    burst(E, d, t, 'brown', 'lowpass', 600, 100, 0.7, 1.0, 0.55);
    for (let i = 0; i < 7; i++) burst(E, d, t + 0.08 + i * 0.06 + Math.random() * 0.05, 'white', 'bandpass', 3000 + i * 300, 2000, 2, 0.03, 0.15, 0.001);
  },
  /** A rock bursts (too much energy). */
  burst(E, t, o) {
    SHOTS.crack(E, t, {...o, gain: (o.gain ?? 1) * 1.2});
    SHOTS.boom(E, t + 0.05, {...o, gain: (o.gain ?? 1) * 0.5});
  },
  /** The cargo lift raising or lowering crates (3 s). */
  cargoLift(E, t, o) {
    const d = out(E, t, o);
    const s = E.ac.createOscillator(); s.type = 'sawtooth'; s.frequency.value = 85;
    const lp = E.filt('lowpass', 380, 1.2);
    const g = E.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.4);
    g.gain.setValueAtTime(0.25, t + 2.6); g.gain.linearRampToValueAtTime(0, t + 3);
    s.connect(lp); lp.connect(g); g.connect(d);
    s.start(t); s.stop(t + 3.05);
    SHOTS.clunk(E, t + 3, o);
  },
  /** A machine starts (refinery order, bench arm). */
  machine(E, t, o) {
    const d = out(E, t, o);
    SHOTS.relay(E, t, o);
    tone(E, d, t + 0.05, 'sawtooth', 60, 140, 0.8, 0.08, 0.2);
    SHOTS.clunk(E, t + 0.6, {...o, gain: (o.gain ?? 1) * 0.6});
  },
  /** The pirate's hail: a comm chirp and a burst of static. */
  hail(E, t, o) {
    const d = out(E, t, o);
    for (let i = 0; i < 3; i++) tone(E, d, t + i * 0.16, 'square', 620, 1240, 0.11, 0.05, 0.005);
    burst(E, d, t + 0.5, 'white', 'bandpass', 2100, 1600, 1.5, 0.35, 0.08, 0.02);
  },
  /** A friendly call on the comms (the dispatcher): two soft tones and a breath of static. */
  comm(E, t, o) {
    const d = out(E, t, o);
    beep(E, d, t, 1046.5, 0.06, 0.06);
    beep(E, d, t + 0.09, 1396.9, 0.09, 0.06);
    burst(E, d, t + 0.2, 'white', 'bandpass', 2400, 1800, 1.5, 0.22, 0.04, 0.02);
  },
  /** A laser bolt (enemy fire). */
  bolt(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 1900, 240, 0.26, 0.3, 0.002);
    tone(E, d, t, 'sawtooth', 950, 160, 0.2, 0.05, 0.002);
    burst(E, d, t, 'white', 'bandpass', 4000, 1500, 1, 0.12, 0.08, 0.001);
  },
  /** A hit on the hull (o.shield: absorbed by the shield). */
  hit(E, t, o) {
    const d = out(E, t, o);
    if (o.shield) {
      tone(E, d, t, 'sine', 380, 2100, 0.25, 0.12, 0.002);
      burst(E, d, t, 'white', 'highpass', 2500, 5000, 0.7, 0.4, 0.2, 0.002);
      tone(E, d, t, 'sine', 90, 60, 0.3, 0.25);
    } else {
      burst(E, d, t, 'brown', 'lowpass', 900, 150, 0.8, 0.4, 0.8, 0.002);
      tone(E, d, t, 'sine', 95, 42, 0.5, 0.6, 0.002);
      metal(E, d, t, 330, 0.6, 0.12, [1, 2.33, 3.9]);
    }
  },
  /** A thruster puff (RCS onset). */
  puff(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 2200, 1600, 0.7, 0.14, 0.22, 0.005);
    burst(E, d, t, 'pink', 'bandpass', 600, 400, 1, 0.1, 0.12, 0.005);
  },
  /** A beam starts or stops (o.on). */
  beamToggle(E, t, o) {
    const d = out(E, t, o);
    if (o.on) tone(E, d, t, 'sine', 160, 230, 0.15, 0.12, 0.01);
    else tone(E, d, t, 'sine', 230, 120, 0.18, 0.1, 0.01);
  },

  // ---- the fight (showcase stage 5, as Star Citizen's energy weapons)
  /** The carbine comes up or goes away: cloth, a latch, a rising hum. */
  draw(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'pink', 'bandpass', 1200, 800, 1.2, 0.12, 0.12, 0.01);
    beep(E, d, t + 0.08, 1320, 0.03, 0.06, 'square');
    tone(E, d, t + 0.1, 'sine', 300, 900, 0.3, 0.06, 0.02);
  },
  holster(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sine', 800, 260, 0.25, 0.05, 0.01);
    burst(E, d, t + 0.1, 'pink', 'bandpass', 900, 600, 1.2, 0.12, 0.1, 0.01);
  },
  /** A carbine bolt: a sharp zap falling fast, a crack, a low thump. */
  carbine(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'sawtooth', 2400, 280, 0.16, 0.16, 0.001);
    tone(E, d, t, 'sine', 1400, 180, 0.22, 0.3, 0.001);
    burst(E, d, t, 'white', 'bandpass', 5200, 2600, 1.2, 0.07, 0.22, 0.0005);
    tone(E, d, t, 'sine', 120, 55, 0.18, 0.35, 0.002);
  },
  /** An empty battery: a dry click and a low buzz. */
  dry(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 3500, 3500, 1, 0.02, 0.2, 0.0005);
    beep(E, d, t + 0.04, 220, 0.12, 0.05, 'square');
  },
  /** Reload: the battery out (latch, slide), in (slide, clunk), the charge whine. */
  reload(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 3000, 3000, 1, 0.025, 0.25, 0.0005);
    burst(E, d, t + 0.05, 'pink', 'bandpass', 1500, 600, 2, 0.25, 0.12, 0.01);
    burst(E, d, t + 0.75, 'pink', 'bandpass', 700, 1500, 2, 0.22, 0.12, 0.01);
    burst(E, d, t + 0.98, 'white', 'highpass', 2500, 2500, 1, 0.03, 0.3, 0.0005);
    tone(E, d, t + 1.0, 'sine', 110, 70, 0.12, 0.25, 0.002);
    tone(E, d, t + 1.05, 'sine', 400, 2200, 0.5, 0.05, 0.02);
  },
  /** The battery is charged: two short rising beeps. */
  reloadDone(E, t, o) {
    const d = out(E, t, o);
    beep(E, d, t, 1760, 0.04, 0.05);
    beep(E, d, t + 0.07, 2349, 0.05, 0.05);
  },
  /** A gunman's shot: lower and harsher than ours, from where he stands. */
  npcShot(E, t, o) {
    const d = out(E, t, o);
    tone(E, d, t, 'square', 900, 140, 0.24, 0.09, 0.001);
    tone(E, d, t, 'sine', 700, 120, 0.3, 0.22, 0.001);
    burst(E, d, t, 'white', 'bandpass', 3000, 1200, 1, 0.1, 0.14, 0.0005);
  },
  /** A bolt on a wall or a crate: a crackle and a hiss. */
  impact(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'white', 'highpass', 1800, 900, 0.8, 0.2, 0.3, 0.0005);
    tone(E, d, t, 'sine', 240, 90, 0.12, 0.15, 0.001);
  },
  /** A hit on the suit: armour (a ring and a sizzle) or the body (a dull thud). */
  playerHit(E, t, o) {
    const d = out(E, t, o);
    if (o.armour) {
      metal(E, d, t, 520, 0.35, 0.14, [1, 2.1, 3.3]);
      burst(E, d, t, 'white', 'highpass', 3000, 6000, 0.8, 0.25, 0.18, 0.001);
    } else {
      burst(E, d, t, 'brown', 'lowpass', 500, 120, 0.8, 0.3, 0.9, 0.002);
      tone(E, d, t, 'sine', 70, 40, 0.35, 0.6, 0.002);
    }
    beep(E, d, t + 0.12, 660, 0.06, 0.035, 'square');
  },
  /** A gunman hit: a crunch of armour. */
  npcHit(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t, 'pink', 'bandpass', 900, 400, 1.5, 0.15, 0.4, 0.001);
    metal(E, d, t, 410, 0.25, 0.08, [1, 2.4]);
  },
  /** A gunman goes down: a body and his rifle on the ground. */
  npcDown(E, t, o) {
    const d = out(E, t, o);
    burst(E, d, t + 0.45, 'brown', 'lowpass', 400, 120, 0.8, 0.35, 0.7, 0.005);
    metal(E, d, t + 0.62, 760, 0.3, 0.07, [1, 1.8, 2.7]);
  },
  /** The outpost's alarm: a two-tone klaxon (one cycle). */
  siren(E, t, o) {
    const d = out(E, t, o);
    const lp = E.filt('lowpass', 2400); lp.connect(d);
    beep(E, lp, t, 587, 0.35, 0.08, 'square');
    beep(E, lp, t + 0.4, 440, 0.35, 0.08, 'square');
  },
  /** The outpost is free: a rising three-tone chime. */
  cleared(E, t, o) {
    const d = out(E, t, o);
    beep(E, d, t, 659, 0.12, 0.07); beep(E, d, t + 0.15, 880, 0.12, 0.07); beep(E, d, t + 0.3, 1318, 0.25, 0.07);
  },
  /** The ship's nose gun: a deep pulse (o.side pans it a little). */
  guns(E, t, o) {
    const d = out(E, t, {...o, pos: o.pos ?? [o.side ? 0.35 : -0.35, -0.2, -1]});
    tone(E, d, t, 'square', 620, 110, 0.14, 0.12, 0.001);
    tone(E, d, t, 'sine', 180, 60, 0.2, 0.4, 0.001);
    burst(E, d, t, 'white', 'bandpass', 2600, 900, 1, 0.08, 0.18, 0.0005);
  },
  /** Our bolt lands on the target: the shield's ring or the hull's thump, far away. */
  targetHit(E, t, o) {
    const d = out(E, t, o);
    if (o.shield) tone(E, d, t, 'sine', 900, 1800, 0.18, 0.06, 0.003);
    else burst(E, d, t, 'brown', 'lowpass', 700, 200, 0.8, 0.25, 0.35, 0.003);
  },
  /** The interceptor explodes: a white crack, a long low boom, debris rattling. */
  explosion(E, t, o) {
    const d = out(E, t, {...o, wet: 0.4});
    burst(E, d, t, 'white', 'highpass', 1200, 300, 0.7, 0.6, 0.6, 0.001);
    burst(E, d, t, 'brown', 'lowpass', 900, 60, 0.7, 3.2, 1.0, 0.01);
    tone(E, d, t, 'sine', 70, 24, 2.5, 0.9, 0.01);
    for (let i = 0; i < 9; i++) metal(E, d, t + 0.4 + i * 0.18 + Math.random() * 0.1, 500 + Math.random() * 900, 0.3, 0.05, [1, 2.2]);
  },
};
