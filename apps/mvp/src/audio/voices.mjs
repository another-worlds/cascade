// Continuous voices: recipes of oscillators and filtered noise. Each recipe
// builds into the voice's gain `g` and returns {sources, set(p, t, last)}:
// p holds the voice's parameters for this frame (pitch, lp, …) beside its
// gain. Levels inside a recipe are relative; the director sets the voice's
// gain (the mix lives there). The numbers follow Star Citizen's character:
// low, clean, filtered; nothing harsh (decided by the agent, Лёша не смотрел).
import {ramp} from './engine.mjs';

/** A tiny builder: keeps the sources for teardown. */
function kit(E) {
  const sources = [];
  return {
    sources,
    noise(kind, rate) { const s = E.noise(kind, rate); sources.push(s); return s; },
    osc(type, f) { const o = E.osc(type, f); sources.push(o); return o; },
    lfo(f, depth, param, type) { const l = E.lfo(f, depth, param, type); sources.push(l.o); return l; },
    filt: (...a) => E.filt(...a), gain: (v) => E.gain(v),
    /** Chain nodes a → b → c …; returns the last. */
    chain(...ns) { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; },
  };
}

export {kit};

/** An electric train on a beam; p: speed 0..1, pitch (doppler), lp. */
function tramVoice(E, g) {
  const k = kit(E);
  const lp = k.filt('lowpass', 3000, 0.6);
  lp.connect(g);
  const hum = k.noise('brown'), low = k.gain(0.4), air = k.gain(0), sing = k.gain(0.05);
  k.chain(hum, k.filt('lowpass', 190), low, lp);
  k.chain(k.noise('pink'), k.filt('bandpass', 760, 0.6), air, lp);
  const a = k.osc('triangle', 90), b = k.osc('sine', 181), tone = k.filt('lowpass', 1200, 0.8);
  k.chain(a, tone); k.chain(b, k.gain(0.6), tone);
  k.chain(tone, sing, lp);
  k.lfo(5.3, 0.012, sing.gain);
  return {sources: k.sources, set(p, t, last) {
    const v = p.speed ?? 0, q = p.pitch ?? 1;
    ramp(a.frequency, q * (62 + 300 * v), t, 0.15, last, 'a');
    ramp(b.frequency, q * (125 + 604 * v), t, 0.15, last, 'b');
    ramp(low.gain, 0.4 + 0.9 * v, t, 0.2, last, 'low');
    ramp(air.gain, 0.55 * v * v, t, 0.25, last, 'air');
    ramp(sing.gain, 0.05 + 0.05 * Math.sin(Math.PI * Math.min(1, v * 1.4)), t, 0.25, last, 'sing');
    ramp(lp.frequency, p.lp ?? 3000, t, 0.2, last, 'lp');
  }};
}

export const VOICES = {
  // ---- ambience (the «Музыка и эмбиент» bus)
  /** Apartment room tone: a soft air hush and the hab's 60 Hz hum. */
  room: {bus: 'amb', make(E, g) {
    const k = kit(E);
    k.chain(k.noise('pink'), k.filt('lowpass', 380), k.gain(0.5), g);
    k.chain(k.osc('sine', 60), k.gain(0.08), g);
    k.chain(k.osc('sine', 120.4), k.gain(0.03), g);
    return {sources: k.sources};
  }},
  /** The city: wind between the towers, far industrial drones, the low roar; muffled by walls (lp). */
  city: {bus: 'amb', make(E, g) {
    const k = kit(E);
    const muffle = k.filt('lowpass', 6000, 0.5);
    muffle.connect(g);
    const windBp = k.filt('bandpass', 520, 0.55);
    const windG = k.gain(0.55);
    k.chain(k.noise('pink'), windBp, windG, muffle);
    k.lfo(0.071, 0.28, windG.gain);
    k.lfo(0.043, 180, windBp.frequency);
    const drone = k.filt('lowpass', 170, 1.2);
    k.chain(drone, k.gain(0.5), muffle);
    for (const [f, a] of [[43.65, 0.5], [65.4, 0.35], [87.6, 0.12]]) k.chain(k.osc('sawtooth', f), k.gain(a), drone);
    k.chain(k.noise('brown'), k.filt('lowpass', 260), k.gain(0.9), muffle);
    return {sources: k.sources, set(p, t, last) { ramp(muffle.frequency, p.lp ?? 6000, t, 0.25, last, 'lp'); }};
  }},
  /** The spaceport hall: a murmur of people (no words) and the hall's air. */
  hall: {bus: 'amb', make(E, g) {
    const k = kit(E);
    const am = k.gain(0.45);
    k.chain(k.noise('pink'), k.filt('bandpass', 620, 1.1), am, g);
    k.lfo(3.1, 0.15, am.gain); k.lfo(4.7, 0.1, am.gain); k.lfo(0.37, 0.12, am.gain);
    k.chain(k.noise('pink'), k.filt('bandpass', 1350, 2.5), k.gain(0.12), g);
    k.chain(k.noise('brown'), k.filt('lowpass', 200), k.gain(0.6), g);
    return {sources: k.sources};
  }},
  /** A station deck: air handlers, the deck's low hum. */
  station: {bus: 'amb', make(E, g) {
    const k = kit(E);
    const lp = k.filt('lowpass', 700, 0.9);
    k.chain(k.noise('pink'), lp, k.gain(0.55), g);
    k.lfo(0.11, 120, lp.frequency);
    k.chain(k.noise('brown'), k.filt('lowpass', 150), k.gain(0.7), g);
    k.chain(k.osc('sine', 119.8), k.gain(0.07), g);
    k.chain(k.osc('sine', 180.3), k.gain(0.03), g);
    k.chain(k.osc('triangle', 59.9), k.gain(0.06), g);
    return {sources: k.sources};
  }},
  /** The bar's music: a slow beat, a bass on two notes, a soft chord that breathes; through a wall only the beat (lp). */
  club: {bus: 'amb', spatial: true, make(E, g) {
    const k = kit(E), lp = k.filt('lowpass', 900, 0.7), beat = 1.6;
    lp.connect(g);
    const kick = k.gain(0.5), bass = k.gain(0.28), hat = k.gain(0.035), pad = k.gain(0.1), b = k.osc('triangle', 55);
    k.chain(k.osc('sine', 46), kick, lp);
    k.lfo(beat, 0.5, kick.gain, 'sawtooth');
    k.chain(b, k.filt('lowpass', 240, 2), bass, lp);
    k.lfo(beat * 2, 0.2, bass.gain, 'square');
    k.lfo(beat / 8, 6.2, b.frequency, 'square');
    k.chain(k.noise('white'), k.filt('highpass', 6500), hat, lp);
    k.lfo(beat * 2, 0.035, hat.gain, 'sawtooth');
    for (const f of [220, 261.6, 329.6, 392]) k.chain(k.osc('triangle', f), pad);
    k.chain(pad, k.filt('lowpass', 1500, 0.6), lp);
    k.lfo(beat / 16, 0.06, pad.gain);
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, p.lp ?? 900, t, 0.25, last, 'lp'); }};
  }},
  /** Hangar machinery: a slow heavy drone, hydraulic breathing. */
  hangar: {bus: 'amb', make(E, g) {
    const k = kit(E);
    k.chain(k.osc('sawtooth', 55), k.filt('lowpass', 150, 1.5), k.gain(0.35), g);
    const hyd = k.gain(0.25);
    k.chain(k.noise('pink'), k.filt('bandpass', 240, 3.5), hyd, g);
    k.lfo(0.27, 0.22, hyd.gain);
    k.chain(k.noise('white'), k.filt('bandpass', 3800, 1.2), k.gain(0.04), g);
    return {sources: k.sources};
  }},
  /** The moon settlement: a generator's hum. */
  settle: {bus: 'amb', make(E, g) {
    const k = kit(E);
    k.chain(k.osc('square', 50), k.filt('lowpass', 160, 0.9), k.gain(0.22), g);
    k.chain(k.noise('brown'), k.filt('lowpass', 120), k.gain(0.6), g);
    k.chain(k.noise('pink'), k.filt('bandpass', 900, 0.8), k.gain(0.08), g);
    return {sources: k.sources};
  }},

  // ---- effects (the «Эффекты» bus)
  /** The ship's cabin: life support fans and the electrics. */
  cabin: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    k.chain(k.noise('pink'), k.filt('lowpass', 900, 0.6), k.gain(0.45), g);
    k.chain(k.osc('sine', 110), k.gain(0.08), g);
    k.chain(k.osc('sine', 220.6), k.gain(0.035), g);
    k.chain(k.osc('sine', 1480), k.gain(0.004), g);
    return {sources: k.sources};
  }},
  /** A terminal's hum (as before: 98 Hz, a slow beat, low-passed). */
  term: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    const lp = k.filt('lowpass', 420, 0.7);
    lp.connect(g);
    for (const [f, a] of [[98, 0.6], [196.6, 0.3], [294.2, 0.08]]) k.chain(k.osc('sine', f), k.gain(a), lp);
    return {sources: k.sources};
  }},
  /** A steam vent in the street: a soft hiss and its low breath. */
  vent: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    const lp = k.filt('lowpass', 9000);
    lp.connect(g);
    const hiss = k.gain(0.5);
    k.chain(k.noise('white'), k.filt('highpass', 900), k.filt('bandpass', 2600, 0.45), hiss, lp);
    k.lfo(0.4, 0.12, hiss.gain);
    k.chain(k.noise('brown'), k.filt('lowpass', 180), k.gain(0.5), lp);
    return {sources: k.sources, set(p, t, last) { ramp(lp.frequency, p.lp ?? 9000, t, 0.2, last, 'lp'); }};
  }},
  /** The metro train on the elevated track: rumble, the motor's whine, wheel clacks. */
  train: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    const lp = k.filt('lowpass', 4000, 0.6);
    lp.connect(g);
    const rumble = k.noise('brown');
    k.chain(rumble, k.filt('lowpass', 420), k.gain(0.9), lp);
    const motor = k.osc('sawtooth', 160);
    const mbp = k.filt('bandpass', 480, 3);
    k.chain(motor, mbp, k.gain(0.12), lp);
    const clack = k.gain(0);
    k.chain(k.noise('white'), k.filt('bandpass', 2600, 1.2), clack, lp);
    const cl = k.lfo(3, 0.22, clack.gain, 'square');
    return {sources: k.sources, set(p, t, last) {
      const pit = p.pitch ?? 1;
      ramp(motor.frequency, 160 * pit * (0.6 + 0.4 * (p.speed ?? 1)), t, 0.1, last, 'f');
      ramp(mbp.frequency, 480 * pit, t, 0.1, last, 'bp');
      ramp(rumble.playbackRate, pit, t, 0.1, last, 'r');
      ramp(cl.o.frequency, Math.max(0.1, 3.2 * (p.speed ?? 1)), t, 0.2, last, 'cl');
      const cd = 0.22 * Math.min(1, (p.speed ?? 1) * 1.5);
      ramp(cl.g.gain, cd, t, 0.2, last, 'cg');
      ramp(clack.gain, cd, t, 0.2, last, 'cb');
      ramp(lp.frequency, p.lp ?? 4000, t, 0.15, last, 'lp');
    }};
  }},
  /** A train of the line, inside: the motors' two tones that climb with the speed, the rollers' low hum, the air along the hull. */
  tram: {bus: 'amb', make: tramVoice},
  /** The same train going by. */
  tramPass: {bus: 'sfx', spatial: true, make: tramVoice},
  /** A flying car passing over the roofs: a turbine whoosh with doppler. */
  car: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    const lp = k.filt('lowpass', 5000, 0.6);
    lp.connect(g);
    const air = k.noise('pink');
    const bp = k.filt('bandpass', 650, 0.8);
    k.chain(air, bp, k.gain(0.8), lp);
    const whine = k.osc('triangle', 330);
    k.chain(whine, k.filt('lowpass', 1200), k.gain(0.1), lp);
    return {sources: k.sources, set(p, t, last) {
      const pit = p.pitch ?? 1;
      ramp(bp.frequency, 650 * pit, t, 0.05, last, 'bp');
      ramp(whine.frequency, 330 * pit, t, 0.05, last, 'w');
      ramp(lp.frequency, p.lp ?? 5000, t, 0.1, last, 'lp');
    }};
  }},
  /** The glass lift's motor: a low hum rising with speed, the cable's air. */
  lift: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const m = k.osc('sawtooth', 70);
    k.chain(m, k.filt('lowpass', 260, 1.2), k.gain(0.35), g);
    const m2 = k.osc('sine', 140);
    k.chain(m2, k.gain(0.12), g);
    k.chain(k.noise('pink'), k.filt('bandpass', 1100, 0.7), k.gain(0.18), g);
    return {sources: k.sources, set(p, t, last) {
      ramp(m.frequency, 70 * (p.pitch ?? 1), t, 0.1, last, 'f');
      ramp(m2.frequency, 140 * (p.pitch ?? 1), t, 0.1, last, 'f2');
    }};
  }},
  /** The ship's main engines: a low rumble and a turbine whine (pitch with speed). */
  engine: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    const lp = k.filt('lowpass', 2400, 0.5);
    lp.connect(g);
    const rlp = k.filt('lowpass', 180, 0.9);
    const rg = k.gain(0.9);
    k.chain(k.noise('brown'), rlp, rg, lp);
    const w1 = k.osc('sawtooth', 280), w2 = k.osc('sawtooth', 283.4);
    const wbp = k.filt('bandpass', 560, 2.2);
    const wg = k.gain(0.06);
    w1.connect(wbp); w2.connect(wbp);
    k.chain(wbp, wg, lp);
    const tur = k.osc('sine', 1680);
    const tg = k.gain(0.006);
    k.chain(tur, tg, lp);
    const hiss = k.gain(0.1);
    k.chain(k.noise('pink'), k.filt('bandpass', 1400, 0.6), hiss, lp);
    return {sources: k.sources, set(p, t, last) {
      const thr = p.thr ?? 0, pit = p.pitch ?? 1;
      ramp(rlp.frequency, 140 + 520 * thr, t, 0.12, last, 'rlp');
      ramp(rg.gain, 0.55 + 0.6 * thr, t, 0.12, last, 'rg');
      ramp(w1.frequency, 280 * pit, t, 0.15, last, 'w1');
      ramp(w2.frequency, 283.4 * pit, t, 0.15, last, 'w2');
      ramp(wbp.frequency, 560 * pit, t, 0.15, last, 'wbp');
      ramp(wg.gain, 0.05 + 0.05 * thr, t, 0.15, last, 'wg');
      ramp(tur.frequency, 1680 * pit, t, 0.15, last, 'tur');
      ramp(hiss.gain, 0.06 + 0.3 * thr, t, 0.1, last, 'hiss');
      ramp(lp.frequency, p.lp ?? 2400, t, 0.2, last, 'lp');
    }};
  }},
  /** The VTOL thrusters in the air: a broad low roar. */
  vtol: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const bp = k.filt('bandpass', 220, 0.6);
    k.chain(k.noise('pink'), bp, k.gain(0.7), g);
    k.chain(k.noise('brown'), k.filt('lowpass', 95), k.gain(0.7), g);
    return {sources: k.sources, set(p, t, last) { ramp(bp.frequency, 180 + 260 * (p.k ?? 0), t, 0.15, last, 'bp'); }};
  }},
  /** Manoeuvring thrusters: a hiss with the rotation and strafe input, from the side of the jet that works. */
  rcs: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    k.chain(k.noise('white'), k.filt('highpass', 1600), k.filt('bandpass', 3400, 0.7), k.gain(0.7), g);
    k.chain(k.noise('pink'), k.filt('bandpass', 700, 1), k.gain(0.25), g);
    return {sources: k.sources};
  }},
  /** Air rushing over the hull: band rises with speed, scaled by air density. */
  wind: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const bp = k.filt('bandpass', 400, 0.5);
    const wg = k.gain(0.8);
    k.chain(k.noise('pink'), bp, wg, g);
    k.lfo(0.23, 0.15, wg.gain);
    const hs = k.gain(0.05);
    k.chain(k.noise('white'), k.filt('highpass', 3200), hs, g);
    return {sources: k.sources, set(p, t, last) {
      ramp(bp.frequency, p.f ?? 400, t, 0.2, last, 'f');
      ramp(hs.gain, 0.03 + 0.12 * (p.hiss ?? 0), t, 0.2, last, 'hs');
    }};
  }},
  /** The space brake (X): all thrusters against the motion, a deep whoosh. */
  brake: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const bp = k.filt('bandpass', 900, 1.4);
    k.chain(k.noise('pink'), bp, k.gain(0.8), g);
    k.chain(k.noise('brown'), k.filt('lowpass', 160), k.gain(0.5), g);
    return {sources: k.sources, set(p, t, last) { ramp(bp.frequency, p.f ?? 900, t, 0.1, last, 'f'); }};
  }},
  /** Motors of the gear, the stair and the cargo door (spatial on the hull). */
  servo: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    const m = k.osc('sawtooth', 120);
    k.chain(m, k.filt('bandpass', 520, 2.5), k.gain(0.3), g);
    const m2 = k.osc('sine', 60);
    k.chain(m2, k.gain(0.2), g);
    k.chain(k.noise('pink'), k.filt('bandpass', 1800, 2), k.gain(0.1), g);
    return {sources: k.sources, set(p, t, last) {
      ramp(m.frequency, 120 * (p.pitch ?? 1), t, 0.1, last, 'f');
      ramp(m2.frequency, 60 * (p.pitch ?? 1), t, 0.1, last, 'f2');
    }};
  }},
  /** The quantum drive: spool whine (rising), calibration's trembling tone. */
  qt: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const tr = k.gain(1);
    tr.connect(g);
    const trem = k.lfo(6, 0, tr.gain);
    const a = k.osc('sawtooth', 180), b = k.osc('sawtooth', 181.7);
    const bp = k.filt('bandpass', 360, 3.5);
    a.connect(bp); b.connect(bp);
    k.chain(bp, k.gain(0.35), tr);
    const sub = k.osc('sine', 45);
    const sg = k.gain(0.2);
    k.chain(sub, sg, tr);
    const sh = k.osc('sine', 1440);
    const shg = k.gain(0.02);
    k.chain(sh, shg, tr);
    return {sources: k.sources, set(p, t, last) {
      const f = p.f ?? 180;
      ramp(a.frequency, f, t, 0.08, last, 'a');
      ramp(b.frequency, f * 1.0094, t, 0.08, last, 'b');
      ramp(bp.frequency, f * 2, t, 0.08, last, 'bp');
      ramp(sub.frequency, Math.max(30, f / 4), t, 0.08, last, 's');
      ramp(sg.gain, 0.1 + 0.3 * (p.sub ?? 0), t, 0.1, last, 'sg');
      ramp(sh.frequency, f * 8, t, 0.08, last, 'sh');
      ramp(trem.g.gain, p.trem ?? 0, t, 0.1, last, 'td');
      ramp(trem.o.frequency, p.tremF ?? 6, t, 0.1, last, 'tf');
    }};
  }},
  /** Quantum travel: a deep tunnel hum, a slow airy whoosh and a faint shimmer. */
  tunnel: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    k.chain(k.osc('sine', 41), k.gain(0.5), g);
    k.chain(k.osc('sine', 61.7), k.gain(0.25), g);
    const wg = k.gain(0.5);
    const bp = k.filt('bandpass', 1500, 2.5);
    k.chain(k.noise('pink'), bp, wg, g);
    k.lfo(0.13, 0.3, wg.gain);
    k.lfo(0.09, 600, bp.frequency);
    k.chain(k.noise('brown'), k.filt('lowpass', 240), k.gain(0.7), g);
    for (const f of [1760, 2637]) k.chain(k.osc('sine', f), k.gain(0.006), g);
    return {sources: k.sources};
  }},
  /** The multitool's tractor beam: a soft, wavering two-tone hum. */
  beam: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const am = k.gain(0.8);
    am.connect(g);
    k.lfo(6.3, 0.18, am.gain);
    const o1 = k.osc('sine', 220), o2 = k.osc('sine', 330.8), o3 = k.osc('triangle', 661);
    k.chain(o1, k.gain(0.5), am); k.chain(o2, k.gain(0.3), am); k.chain(o3, k.gain(0.05), am);
    k.lfo(5.1, 3, o1.frequency);
    k.chain(k.noise('pink'), k.filt('bandpass', 1300, 6), k.gain(0.15), am);
    return {sources: k.sources, set(p, t, last) {
      const pit = p.pitch ?? 1;
      ramp(o1.frequency, 220 * pit, t, 0.08, last, 'a');
      ramp(o2.frequency, 330.8 * pit, t, 0.08, last, 'b');
      ramp(o3.frequency, 661 * pit, t, 0.08, last, 'c');
    }};
  }},
  /** The mining laser: a buzzing tone (pitch with power) and crackle with energy. */
  laser: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const s = k.osc('sawtooth', 300);
    const bp = k.filt('bandpass', 600, 4);
    k.chain(s, bp, k.gain(0.4), g);
    const q = k.osc('square', 150);
    k.chain(q, k.filt('lowpass', 700), k.gain(0.08), g);
    const cr = k.gain(0.05);
    k.chain(k.noise('white'), k.filt('highpass', 3500), cr, g);
    return {sources: k.sources, set(p, t, last) {
      const f = p.f ?? 300;
      ramp(s.frequency, f, t, 0.06, last, 's');
      ramp(bp.frequency, f * 2, t, 0.06, last, 'bp');
      ramp(q.frequency, f / 2, t, 0.06, last, 'q');
      ramp(cr.gain, 0.03 + 0.25 * (p.heat ?? 0), t, 0.1, last, 'cr');
    }};
  }},
  /** The refinery's machine: heavy rhythmic thumps, a motor and a little steam. */
  refinery: {bus: 'sfx', spatial: true, make(E, g) {
    const k = kit(E);
    const th = k.gain(0.4);
    k.chain(k.noise('brown'), k.filt('lowpass', 150), th, g);
    k.lfo(1.25, 0.4, th.gain, 'square');
    k.chain(k.osc('sawtooth', 73), k.filt('lowpass', 380), k.gain(0.12), g);
    k.chain(k.noise('pink'), k.filt('bandpass', 2200, 1), k.gain(0.06), g);
    return {sources: k.sources};
  }},
  /** Hand tools: the bench's servo arms and a ratchet (bench, service hatch). */
  tool: {bus: 'sfx', make(E, g) {
    const k = kit(E);
    const m = k.osc('sawtooth', 380);
    k.chain(m, k.filt('bandpass', 900, 3), k.gain(0.2), g);
    const rt = k.gain(0.35);
    k.chain(k.noise('white'), k.filt('highpass', 2000), rt, g);
    k.lfo(14, 0.35, rt.gain, 'square');
    return {sources: k.sources, set(p, t, last) { ramp(m.frequency, 380 * (p.pitch ?? 1), t, 0.1, last, 'f'); }};
  }},
};
