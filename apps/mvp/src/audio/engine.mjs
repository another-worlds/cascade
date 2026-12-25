// The sound engine (WebAudio, no files): buses, reverb from a generated
// impulse, looping noise buffers made once, and lazily built voices.
//
// The engine works on any BaseAudioContext: the live AudioContext (after the
// first click) or an OfflineAudioContext (audio checks render a mix to WAV,
// tools/audio-check.mjs). Everything is synthesized: oscillators, filtered
// noise, envelopes (decided by the agent as Star Citizen sounds, Лёша не
// смотрел).
//
// Graph: voice → [panner] → bus (ambient | effects) → limiter → master → out;
// each bus also feeds a small room and a big hall reverb by send gains that
// follow the place the ears are in (director.mjs sets them).

/** Make a stereo impulse response: decaying noise with a soft early part. */
function impulse(ac, seconds, decay, bright) {
  const n = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buf = ac.createBuffer(2, n, ac.sampleRate);
  let seed = 9001;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ac.sampleRate;
      // Darker as it decays (air absorbs the highs first).
      const k = bright * Math.exp(-t * 3);
      lp += (rnd() - lp) * Math.max(0.05, k);
      const pre = Math.min(1, t / 0.012);
      d[i] = lp * pre * Math.exp(-t * decay) * 0.6;
    }
  }
  return buf;
}

/** Looping noise: white, pink (Voss-like filter) and brown, 2 s, mono. */
function noises(ac) {
  const n = Math.floor(ac.sampleRate * 2);
  const mk = () => ac.createBuffer(1, n, ac.sampleRate);
  const white = mk(), pink = mk(), brown = mk();
  const w = white.getChannelData(0), p = pink.getChannelData(0), b = brown.getChannelData(0);
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const x = rnd();
    w[i] = x * 0.5;
    b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
    p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + x * 0.5362) * 0.09;
    last = (last + 0.02 * x) / 1.02;
    b[i] = last * 3.2;
  }
  // Smooth the loop seam: crossfade the last 20 ms into the start.
  const m = Math.floor(ac.sampleRate * 0.02);
  for (const d of [w, p, b]) for (let i = 0; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i] * (1 - k) + d[i] * k; }
  return {white, pink, brown};
}

export function createEngine(ac, settings) {
  const N = noises(ac);
  const out = ac.createGain();
  out.gain.value = 0;
  // A gentle limiter keeps peaks under the full scale whatever plays at once.
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -12; lim.knee.value = 8; lim.ratio.value = 10; lim.attack.value = 0.004; lim.release.value = 0.25;
  const pre = ac.createGain(); pre.gain.value = 1;
  pre.connect(lim); lim.connect(out); out.connect(ac.destination);
  const reverbs = {};
  for (const [id, sec, decay, bright] of [['room', 0.7, 7, 0.55], ['hall', 2.8, 1.9, 0.45]]) {
    const conv = ac.createConvolver();
    conv.normalize = false;
    conv.buffer = impulse(ac, sec, decay, bright);
    const ret = ac.createGain(); ret.gain.value = id === 'room' ? 0.7 : 0.55;
    conv.connect(ret); ret.connect(pre);
    reverbs[id] = conv;
  }
  const buses = {};
  for (const id of ['amb', 'sfx']) {
    const g = ac.createGain();
    g.gain.value = 1;
    g.connect(pre);
    const sends = {};
    for (const r of ['room', 'hall']) { const s = ac.createGain(); s.gain.value = 0; g.connect(s); s.connect(reverbs[r]); sends[r] = s; }
    buses[id] = {g, sends};
  }
  // A dry path straight into the hall for far one-shots (clanks, announcements).
  const farSend = ac.createGain(); farSend.gain.value = 1; farSend.connect(reverbs.hall);

  const vol = (k, d) => Math.max(0, Math.min(1, (settings[k] ?? d) / 100));
  const lastLv = {};
  /** The menu's sliders: master «Громкость», «Музыка и эмбиент», «Эффекты». */
  function levels(tc = 0.05) {
    const t = ac.currentTime;
    ramp(out.gain, 0.9 * vol('volume', 60), t, tc, lastLv, 'm');
    ramp(buses.amb.g.gain, vol('volAmb', 80), t, tc, lastLv, 'a');
    ramp(buses.sfx.g.gain, vol('volSfx', 90), t, tc, lastLv, 's');
  }
  levels(0.001);

  const E = {
    ac, N, out, pre, buses, reverbs, farSend, voices: new Map(),
    levels,
    /** A looping noise source (started at a random point), not yet connected. */
    noise(kind, rate = 1) {
      const s = ac.createBufferSource();
      s.buffer = N[kind]; s.loop = true; s.playbackRate.value = rate;
      s.start(ac.currentTime, Math.random() * 1.9);
      return s;
    },
    osc(type, f) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(ac.currentTime); return o; },
    filt(type, f, Q = 0.707) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; return b; },
    gain(v = 1) { const g = ac.createGain(); g.gain.value = v; return g; },
    /** A sine LFO into an AudioParam: param += depth·sin(2πft). */
    lfo(f, depth, param, type = 'sine') { const o = this.osc(type, f); const g = this.gain(depth); o.connect(g); g.connect(param); return {o, g}; },
    /** Reverb amounts of the buses (the place the ears are in). */
    setReverb(room, hall, tc = 0.4) {
      const t = ac.currentTime;
      for (const b of Object.values(buses)) {
        b.sends.room.gain.setTargetAtTime(room, t, tc);
        b.sends.hall.gain.setTargetAtTime(hall, t, tc);
      }
    },
  };
  return E;
}

/** Set an AudioParam toward v, skipping tiny changes (fewer automation events). */
export function ramp(param, v, t, tc, last, key) {
  if (!Number.isFinite(v)) return;
  if (last && Math.abs((last[key] ?? -1e9) - v) < 1e-4 * Math.max(1, Math.abs(v))) return;
  if (last) last[key] = v;
  param.setTargetAtTime(v, t, tc);
}

/**
 * A continuous voice: built on first need from a recipe, faded by its gain,
 * optionally placed by a panner (positions in the listener's frame: x right,
 * y up, −z ahead), torn down after 3 s of silence (keeps the CPU light).
 */
export class Voice {
  constructor(eng, name, def) {
    this.eng = eng; this.name = name; this.def = def;
    this.n = null; this.silent = 0; this.last = {};
  }
  build() {
    const E = this.eng, ac = E.ac;
    const g = E.gain(0);
    let tail = g;
    let pan = null;
    if (this.def.spatial) {
      pan = ac.createPanner();
      pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.rolloffFactor = 0; pan.refDistance = 1;
      pan.positionZ.value = -1;
      g.connect(pan); tail = pan;
    }
    tail.connect(E.buses[this.def.bus ?? 'sfx'].g);
    const r = this.def.make(E, g);
    this.n = {g, pan, r};
    this.last = {};
  }
  apply(p, dt) {
    const want = (p?.gain ?? 0) > 1e-4;
    if (want && !this.n) this.build();
    if (!this.n) return;
    const t = this.eng.ac.currentTime, last = this.last;
    ramp(this.n.g.gain, want ? p.gain : 0, t, p?.tc ?? this.def.tc ?? 0.08, last, 'gain');
    if (want) {
      if (this.n.pan && p.pos) {
        // Direction only (the director made the level): a unit vector.
        const l = Math.hypot(p.pos[0], p.pos[1], p.pos[2]) || 1;
        ramp(this.n.pan.positionX, p.pos[0] / l, t, 0.05, last, 'px');
        ramp(this.n.pan.positionY, p.pos[1] / l, t, 0.05, last, 'py');
        ramp(this.n.pan.positionZ, p.pos[2] / l, t, 0.05, last, 'pz');
      }
      this.n.r.set?.(p, t, last);
      this.silent = 0;
    } else {
      this.silent += dt;
      if (this.silent > 3) this.dispose();
    }
  }
  dispose() {
    if (!this.n) return;
    const {g, pan, r} = this.n;
    for (const s of r.sources ?? []) { try { s.stop(); } catch { /* stopped */ } try { s.disconnect(); } catch { /* gone */ } }
    try { g.disconnect(); } catch { /* gone */ }
    try { pan?.disconnect(); } catch { /* gone */ }
    this.n = null;
  }
}
