// The sound of «Первый день», made in the browser (Web Audio), no files (ADR 0036). Layers as in the
// tactile slice: a click, a body, a low end, a tail. The grip sounds the same every time, the world
// varies. The hum of the hangar depends on its power: whole when the ship is powered, broken without.
// Sound comes before the screen: a refusal is heard as a dull knock. Everything starts only after the
// player's first click (the browser's rule); without Web Audio (tests, Node) every call does nothing.
// Sounds of things have a place (ADR 0036, «Later»): the ear is the eyes, and the giant and the metro car
// are heard from where they are, through a binaural (HRTF) panner, placed relative to the ear so that the
// 400 km to the station never cost the precision of Web Audio's numbers.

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
  // a short event; at: where in the world it sounds (through the panner), or none (in the head)
  function hit(f, q, dur, gain, tone = 0, at = null) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = at ? spot(at, dur) : master;
    const s = ctx.createBufferSource(); s.buffer = bus.white;
    const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.05);
    if (tone) {
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * 0.5, t + dur);
      const og = ctx.createGain(); og.gain.setValueAtTime(gain * 0.6, t); og.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(og); og.connect(out); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  // a value that is not a number is skipped: a sound must never stop the frame
  const set = (p, v, k = 0.25) => { if (p && Number.isFinite(v)) p.setTargetAtTime(v, ctx.currentTime, k); };
  // a source with a place: its gain goes through a panner; the loudness by distance stays our own law
  function placed(src) {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.rolloffFactor = 0;
    src.g.disconnect(); src.g.connect(p); p.connect(master);
    return Object.assign(src, {p});
  }
  // where a source is, as seen from the ear: x to the right, y up, z behind, in metres (the listener at 0)
  const ear = {r: [1, 0, 0], u: [0, 1, 0], b: [0, 0, 1], at: [0, 0, 0]};
  // a one-shot panner at a place of the world, gone after the sound; the far ones are quieter and duller
  function spot(w, dur) {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2; p.rolloffFactor = 1;
    const d = [w[0] - ear.at[0], w[1] - ear.at[1], w[2] - ear.at[2]];
    const dot = a => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
    if (p.positionX) { p.positionX.value = dot(ear.r); p.positionY.value = dot(ear.u); p.positionZ.value = dot(ear.b); }
    else p.setPosition(dot(ear.r), dot(ear.u), dot(ear.b));
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(700, 9000 / (1 + Math.hypot(...d) / 12));
    p.connect(lp); lp.connect(master);
    bus.spots = (bus.spots || 0) + 1;
    setTimeout(() => { try { p.disconnect(); lp.disconnect(); } catch { /* gone already */ } }, (dur + 0.3) * 1000);
    return p;
  }
  // the hall's rare events: a far clank of metal from a random side every 9–21 s (the tactile slice)
  let clankAt = 12;
  function put(src, w) {
    if (!src.p || !w) return;
    const d = [w[0] - ear.at[0], w[1] - ear.at[1], w[2] - ear.at[2]];
    const dot = a => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
    const k = 1 / Math.max(1, Math.hypot(...d));   // only the direction matters to the panner here
    const x = dot(ear.r) * k, y = dot(ear.u) * k, z = dot(ear.b) * k;
    if (src.p.positionX) { set(src.p.positionX, x, 0.05); set(src.p.positionY, y, 0.05); set(src.p.positionZ, z, 0.05); }
    else src.p.setPosition(x, y, z);   // older browsers
  }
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
      bus.giant = placed(osc('sine', 31, 120));               // the giant's low end, from where it is
      bus.giantN = placed(loop(bus.brown, 'lowpass', 90));
      bus.car = placed(loop(bus.brown, 'lowpass', 220));       // the metro car heard from the platform
      bus.car2 = placed(osc('sawtooth', 58, 180));
    },
    // every frame: s = {outdoors, hall, powered, metro, flight, speed, giantDist, moving, dt,
    //   ear: {at, right, up, back} of the eyes in the world, giantAt, carAt, carMoving}
    update(s) {
      if (!ctx) return;
      if (s.ear) { ear.at = s.ear.at; ear.r = s.ear.right; ear.u = s.ear.up; ear.b = s.ear.back; }
      // where the hands work, the hall steps back: the beds go to about half (the slice's focus)
      bus.focus = s.focus ? 0.5 : 1;
      // a far clank in the hangars and the halls, every 9 to 21 s, 25–60 m away on a random side
      if ((s.hangar || s.hall || s.repair) && s.ear) {
        clankAt -= s.dt || 0;
        if (clankAt <= 0) {
          clankAt = 9 + Math.random() * 12;
          const a = Math.random() * Math.PI * 2, r = 25 + Math.random() * 35;
          const w = [ear.at[0] + Math.cos(a) * r, ear.at[1] + 2 + Math.random() * 8, ear.at[2] + Math.sin(a) * r];
          hit(900 + Math.random() * 900, 4, 0.5, 0.3, 0, w); hit(240, 1.5, 0.35, 0.25, 0, w);
        }
      }
      put(bus.giant, s.giantAt); put(bus.giantN, s.giantAt);
      put(bus.car, s.carAt); put(bus.car2, s.carAt);
      // the car from outside: louder as it comes, from its side of the line; inside, the rail bed above takes over
      const cd = s.carAt && s.ear ? Math.hypot(s.carAt[0] - ear.at[0], s.carAt[1] - ear.at[1], s.carAt[2] - ear.at[2]) : 1e9;
      const ck = s.carMoving && !s.metro ? Math.max(0, 1 - cd / 400) : 0;
      set(bus.car.g.gain, 0.5 * ck * ck, 0.3);
      set(bus.car2.g.gain, 0.04 * ck * ck, 0.3);
      const indoor = (s.hall ? 0.25 : s.outdoors ? 1 : 0.45) * (bus.focus ?? 1);
      set(bus.city.g.gain, 0.22 * indoor);
      set(bus.traffic.g.gain, 0.03 * indoor);
      // the hum is whole when the ship has power, broken (pulsing) without
      const pulse = s.powered ? 1 : 0.55 + 0.45 * Math.sin(ctx.currentTime * 7.3) * Math.sin(ctx.currentTime * 2.1);
      set(bus.hum.g.gain, (s.hall ? 0.08 : s.hangar ? 0.05 : 0.0) * pulse * (bus.focus ?? 1), 0.05);
      set(bus.hum2.g.gain, (s.hall ? 0.05 : s.hangar ? 0.03 : 0.0) * pulse * (bus.focus ?? 1), 0.05);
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
    // the hand did something: the core said yes (a click and a body from the thing's place) or no (a dull knock)
    act(ok, at = null) { if (ok) { hit(3200, 3, 0.05, 0.22, 0, at); hit(420, 1, 0.12, 0.12, 180, at); } else hit(180, 1.2, 0.22, 0.32, 90, at); },
    // the visor boots: a rising chirp; the wrist: a soft shimmer
    boot() { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1680, t + 0.6); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.85); },
    wrist() { hit(5200, 6, 0.18, 0.08, 0); },
    // the radio: a squelch of static and a short tone before the words (ADR 0045)
    radio() { hit(1700, 0.7, 0.38, 0.06, 0); hit(2600, 5, 0.07, 0.04, 1150); },
    alarm() { hit(880, 8, 0.25, 0.18, 880); },
    get on() { return !!ctx; },
    // for the tests: where the placed sources are heard from (x right, y up, z behind), and the car's gain
    peek() { if (!ctx) return null; const v = q => q.p.positionX ? [q.p.positionX.value, q.p.positionY.value, q.p.positionZ.value] : null; return {giant: v(bus.giant), car: v(bus.car), carGain: bus.car.g.gain.value, spots: bus.spots || 0, focus: bus.focus ?? 1, clankIn: clankAt}; },
  };
}
