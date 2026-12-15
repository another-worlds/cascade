// The sound of «Первый день», made in the browser (Web Audio), no files (ADR 0036). Layers as in the
// tactile slice: a click, a body, a low end, a tail. The grip sounds the same every time, the world
// varies. The hum of the hangar depends on its power: whole when the ship is powered, broken without.
// Sound comes before the screen: a refusal is heard as a dull knock. Everything starts only after the
// player's first click (the browser's rule); without Web Audio (tests, Node) every call does nothing.

export function createSound() {
  const C = globalThis.AudioContext || globalThis.webkitAudioContext;
  let ctx = null, master = null, bus = {};
  const noiseBuf = (kind) => {
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  };
  function loop(buf, type, f, q = 0.7) {
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(fl); fl.connect(g); g.connect(master); s.start();
    return {g, fl};
  }
  function osc(type, f, lp) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp;
    const g = ctx.createGain(); g.gain.value = 0;
    o.connect(fl); fl.connect(g); g.connect(master); o.start();
    return {o, g, fl};
  }
  // a short event: a band of noise and a falling tone, quick attack, a tail
  function hit(f, q, dur, gain, tone = 0) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = bus.white;
    const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
    if (tone) {
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * 0.5, t + dur);
      const og = ctx.createGain(); og.gain.setValueAtTime(gain * 0.6, t); og.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(og); og.connect(master); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  const set = (p, v, k = 0.25) => { if (p) p.setTargetAtTime(v, ctx.currentTime, k); };
  let stepAcc = 0, last = null;

  return {
    // after the first click: the context, the beds and the hums
    start() {
      if (ctx || !C) return;
      try { ctx = new C(); } catch { ctx = null; return; }
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      bus.white = noiseBuf('white'); bus.brown = noiseBuf('brown');
      bus.city = loop(bus.brown, 'lowpass', 420);             // the wind and the far roar of the city
      bus.traffic = loop(bus.white, 'bandpass', 900, 0.4);    // craft passing in the lanes
      bus.hum = osc('sawtooth', 50, 220);                     // the hangar's machinery, 50 Hz and up
      bus.hum2 = osc('sine', 100, 400);
      bus.rail = loop(bus.brown, 'lowpass', 160);             // the metro car on its rail
      bus.engine = osc('sawtooth', 70, 600);                  // the ship's drive
      bus.jet = loop(bus.white, 'bandpass', 600, 0.8);
      bus.giant = osc('sine', 31, 120);                       // the giant's low end
      bus.giantN = loop(bus.brown, 'lowpass', 90);
    },
    // every frame: s = {outdoors, hall, powered, metro, flight, speed, giantDist, moving, dt}
    update(s) {
      if (!ctx) return;
      const indoor = s.hall ? 0.25 : s.outdoors ? 1 : 0.45;
      set(bus.city.g.gain, 0.22 * indoor);
      set(bus.traffic.g.gain, 0.03 * indoor);
      // the hum is whole when the ship has power, broken (pulsing) without
      const pulse = s.powered ? 1 : 0.55 + 0.45 * Math.sin(ctx.currentTime * 7.3) * Math.sin(ctx.currentTime * 2.1);
      set(bus.hum.g.gain, (s.hall ? 0.08 : s.hangar ? 0.05 : 0.0) * pulse, 0.05);
      set(bus.hum2.g.gain, (s.hall ? 0.05 : s.hangar ? 0.03 : 0.0) * pulse, 0.05);
      set(bus.rail.g.gain, s.metro ? 0.45 : 0.0, 0.4);
      const v = s.flight ? Math.min(1, s.speed / 1500) : 0, q = s.flight ? Math.min(1, s.speed / 25000) : 0;
      set(bus.engine.g.gain, s.flight ? 0.07 + 0.05 * v : 0, 0.3);
      set(bus.engine.o.frequency, 70 + 160 * v + 500 * q, 0.5);
      set(bus.jet.g.gain, s.flight ? 0.05 + 0.12 * v : 0, 0.3);
      set(bus.jet.fl.frequency, 500 + 1800 * v + 3000 * q, 0.5);
      const gd = Math.max(0, 1 - s.giantDist / 4500);
      set(bus.giant.g.gain, 0.35 * gd * gd, 0.6);
      set(bus.giantN.g.gain, 0.4 * gd * gd, 0.6);
      // footsteps: a soft knock every 0.7 m walked
      if (s.moving > 0.3 && !s.flight) {
        stepAcc += s.moving * s.dt;
        if (stepAcc > 0.7) { stepAcc = 0; hit(s.hall ? 900 : 600, 1.2, 0.09, 0.12, 0); }
      }
    },
    // the hand did something: the core said yes, or no
    act(ok) { if (ok) { hit(3200, 3, 0.05, 0.22); hit(420, 1, 0.12, 0.12, 180); } else hit(180, 1.2, 0.22, 0.32, 90); },
    // the visor boots: a rising chirp; the wrist: a soft shimmer
    boot() { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1680, t + 0.6); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.85); },
    wrist() { hit(5200, 6, 0.18, 0.08, 0); },
    alarm() { hit(880, 8, 0.25, 0.18, 880); },
    get on() { return !!ctx; },
  };
}
