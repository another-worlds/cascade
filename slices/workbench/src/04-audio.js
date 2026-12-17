
// ---------- audio: everything synthesized, no files ----------
const AU = { ctx: null, master: null, verb: null, on: false };
function audioInit() {
  if (TEST || AU.ctx) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const ctx = AU.ctx = new C(); AU.master = ctx.createGain(); AU.master.gain.value = .55; AU.master.connect(ctx.destination);
  const conv = ctx.createConvolver(), len = ctx.sampleRate * 1.6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  conv.buffer = buf; AU.verb = ctx.createGain(); AU.verb.gain.value = .25; AU.verb.connect(conv); conv.connect(AU.master);
  // room tone: ventilation hum
  const n = noiseSrc(true), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; const g = AU.room = ctx.createGain(); g.gain.value = .05; n.connect(lp); lp.connect(g); g.connect(AU.master); n.start();
  AU.on = true;
}
let noiseBuf = null;
function noiseSrc(loop) { const ctx = AU.ctx; if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop; return s; }
function out(node, wet = .3, vol = 1) { const g = AU.ctx.createGain(); g.gain.value = vol; node.connect(g); g.connect(AU.master); if (wet) { const w = AU.ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(AU.verb); } return g; }
function env(param, t, a, peak, d, end = .0001) { param.cancelScheduledValues(t); param.setValueAtTime(.0001, t); param.exponentialRampToValueAtTime(peak, t + a); param.exponentialRampToValueAtTime(end, t + a + d); }
function burst(t, f, q, type, peak, dur, wet, vol, rate = 1) {
  const ctx = AU.ctx, n = noiseSrc(); n.playbackRate.value = rate; const bp = ctx.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q;
  const g = ctx.createGain(); n.connect(bp); bp.connect(g); out(g, wet, vol); env(g.gain, t, .002, peak, dur); n.start(t); n.stop(t + dur + .05);
}
function tone(t, f0, f1, type, peak, dur, wet, vol, a = .003) {
  const ctx = AU.ctx, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); o.connect(g); out(g, wet, vol); env(g.gain, t, a, peak, dur); o.start(t); o.stop(t + dur + a + .05);
}
function sfx(name, v = 1) {
  if (!AU.on) return; const t = AU.ctx.currentTime + .005;
  switch (name) {
    case 'click': burst(t, 3200, 4, 'bandpass', .5 * v, .03, .1, .6); break;
    case 'clack': burst(t, 2400, 3, 'bandpass', .9 * v, .05, .25, .7); tone(t, 1900, 1700, 'sine', .25 * v, .12, .3, .5); burst(t + .035, 1500, 3, 'bandpass', .5 * v, .04, .2, .6); break;
    case 'thud': tone(t, 90, 45, 'sine', .9 * v, .25, .2, .9); burst(t, 400, 1, 'lowpass', .6 * v, .12, .2, .7); break;
    case 'ratchet': for (let i = 0; i < 6; i++) burst(t + i * .045, 2800, 5, 'bandpass', .35 * v, .02, .1, .5); break;
    case 'shot': burst(t, 1400, .7, 'bandpass', 1, .09, .5, 1); burst(t, 220, 1, 'lowpass', 1, .16, .4, .9); tone(t, 140, 60, 'sine', .8, .12, .3, .7); burst(t + .08, 900, .6, 'bandpass', .25, .5, .8, .5); break;
    case 'crack': burst(t, 6000, .5, 'highpass', 1, .05, .4, 1); tone(t, 70, 30, 'sine', 1, .5, .3, 1); tone(t, 3100, 2200, 'triangle', .35, .9, .6, .5); burst(t + .02, 1800, .8, 'bandpass', .6, .7, .9, .6); break;
    case 'dud': burst(t, 600, 1, 'lowpass', .7, .15, .3, .7); tone(t, 300, 120, 'sine', .3, .2, .2, .5); break;
    case 'ap': burst(t, 700, .6, 'bandpass', 1, .1, .5, 1); tone(t, 75, 38, 'sine', 1, .22, .4, 1); break;
    case 'boom': tone(t, 55, 24, 'sine', 1, 1.4, .5, 1.2); burst(t, 3500, .4, 'highpass', .9, .08, .6, .9); burst(t, 260, .7, 'lowpass', 1, 1.1, .9, 1); tone(t, 2400, 1500, 'triangle', .3, 1.6, .8, .4); break;
    case 'stamp': tone(t, 110, 55, 'sine', 1, .3, .3, 1); burst(t, 2600, 6, 'bandpass', .8, .04, .4, .7); tone(t, 2600, 2550, 'sine', .3, 1.1, .6, .4); tone(t, 3900, 3880, 'sine', .15, .9, .6, .3); break;
    case 'hiss': burst(t, 4500, .6, 'highpass', .5 * v, .6, .3, .6); break;
    case 'beep': tone(t, 880, 880, 'sine', .3, .12, .2, .6); break;
    case 'ok': tone(t, 660, 660, 'sine', .3, .12, .2, .6); tone(t + .13, 990, 990, 'sine', .3, .2, .3, .6); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .1, f, f, 'triangle', .25, .35, .5, .6)); break;
    case 'error': tone(t, 240, 170, 'square', .15, .22, .1, .5); break;
    case 'spark': for (let i = 0; i < 4; i++) burst(t + i * .03 * Math.random(), 5000 + Math.random() * 3000, 3, 'bandpass', .25, .03, .3, .5); break;
    case 'pick': burst(t, 1800, 2, 'bandpass', .35 * v, .05, .1, .6); tone(t, 600, 900, 'sine', .08, .06, .1, .4); break;
    case 'heavy': tone(t, 60, 40, 'sine', 1, .4, .3, 1); burst(t, 300, 1, 'lowpass', .8, .3, .4, .8); burst(t + .05, 1200, 4, 'bandpass', .5, .2, .5, .6); break;
    case 'fail': tone(t, 50, 22, 'sine', 1, 1.2, .5, 1.1); burst(t, 1500, .5, 'bandpass', 1, .5, .8, 1); tone(t + .1, 600, 90, 'sawtooth', .3, .7, .6, .5); break;
    case 'slide': burst(t, 1200 + 800 * v, 2, 'bandpass', .25, .18, .1, .5, .6); break;
    case 'snap_mount': burst(t, 2600, 4, 'bandpass', .9 * v, .04, .25, .8); tone(t, 520, 380, 'triangle', .35 * v, .09, .3, .6); burst(t + .05, 900, 2, 'bandpass', .5 * v, .06, .2, .6); break;
    case 'snap_heavy': tone(t, 80, 50, 'sine', 1, .35, .3, 1); burst(t, 1800, 3, 'bandpass', .8, .06, .4, .8); burst(t + .08, 600, 2, 'bandpass', .5, .12, .4, .7); break;
    case 'snap_power': burst(t, 3800, 6, 'bandpass', .7 * v, .02, .1, .7); tone(t + .02, 100, 100, 'sawtooth', .12, .18, .1, .5); tone(t + .02, 50, 50, 'sine', .25, .2, .1, .6); break;
    case 'snap_heat': burst(t, 700, 1.5, 'bandpass', .5, .08, .15, .6); burst(t + .05, 5000, .7, 'highpass', .25, .25, .2, .5); break;
    case 'snap_signal': burst(t, 5200, 8, 'bandpass', .6 * v, .015, .05, .6); tone(t, 2400, 2400, 'sine', .08, .05, .05, .4); break;
    case 'unplug': burst(t, 2000, 3, 'bandpass', .5, .03, .1, .6); tone(t, 900, 500, 'sine', .1, .06, .05, .4); break;
    case 'stop': burst(t, 4200, 9, 'bandpass', .8, .012, .04, .6); burst(t + .018, 1800, 4, 'bandpass', .5, .02, .06, .5); break;   // the driver's breakaway click at green
    case 'grind': for (let i = 0; i < 9; i++) burst(t + i * .033, 900 + i * 140 + Math.random() * 300, 2.5, 'bandpass', .55 - i * .04, .04, .05, .5); break;   // 300 ms of thread tearing
    case 'tick': burst(t, 2600 + 2400 * v, 7, 'bandpass', .45, .012, .05, .5); break;
    case 'seat': burst(t, 3400, 5, 'bandpass', .7, .02, .1, .7); tone(t, 1500, 1500, 'sine', .18, .07, .1, .5); break;
    case 'strip': burst(t, 1500, .8, 'bandpass', .9, .18, .2, .8); for (let i = 0; i < 5; i++) burst(t + .02 + i * .025, 4000, 3, 'bandpass', .35, .015, .1, .5); break;
    case 'dry': burst(t, 3000, 5, 'bandpass', .7, .015, .05, .7); burst(t + .03, 1400, 4, 'bandpass', .3, .02, .05, .6); break;
    case 'vise': for (let i = 0; i < 4; i++) burst(t + i * .06, 1900, 4, 'bandpass', .35, .03, .1, .6); tone(t + .26, 300, 200, 'sine', .3, .1, .2, .6); break;
    case 'detent': burst(t, 2200, 6, 'bandpass', .5, .02, .1, .6); tone(t, 1300, 1200, 'sine', .08, .05, .1, .4); break;
    case 'reload': burst(t, 1600, 3, 'bandpass', .5, .05, .1, .6); burst(t + .35, 2400, 4, 'bandpass', .8, .04, .2, .7); tone(t + .35, 700, 600, 'triangle', .2, .08, .2, .5); break;
    case 'whine': tone(t, 400, 4000, 'sine', .12, .5, .2, .4); break;
    case 'zap': burst(t, 3000, 1, 'bandpass', .5, .08, .2, .6); tone(t, 1800, 400, 'sawtooth', .15, .1, .2, .4); break;
  }
}
// a sustained sound with a handle: set(p) moves pitch and level, stop() fades out
function loop(kind) {
  if (!AU.on) return { set() {}, stop() {} };
  const ctx = AU.ctx, t = ctx.currentTime, g = ctx.createGain(); g.gain.value = .0001; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000; lp.connect(g); out(g, .25, 1);
  const oscs = []; let noise = null;
  const osc = (type, f, vol) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f; og.gain.value = vol; o.connect(og); og.connect(lp); o.start(t); oscs.push(o); return o; };
  let base = 1, target = .2;
  if (kind === 'lathe') { osc('sawtooth', 110, .2); osc('sine', 330, .2); noise = noiseSrc(true); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3500; bp.Q.value = 2; const ng = ctx.createGain(); ng.gain.value = .25; noise.connect(bp); bp.connect(ng); ng.connect(lp); noise.start(t); lp.frequency.value = 4000; target = .12; }
  else if (kind === 'mill') { osc('sawtooth', 160, .25); osc('square', 480, .05); noise = noiseSrc(true); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1; const ng = ctx.createGain(); ng.gain.value = .3; noise.connect(bp); bp.connect(ng); ng.connect(lp); noise.start(t); lp.frequency.value = 3000; target = .1; }
  else if (kind === 'wind') { osc('triangle', 90, .4); osc('sine', 180, .2); lp.frequency.value = 900; target = .14; }
  else if (kind === 'charge') { osc('sawtooth', 120, .25); osc('sine', 240, .4); lp.frequency.value = 700; target = .2; }
  else if (kind === 'laser') { osc('sawtooth', 190, .3); osc('sine', 2300, .08); osc('square', 95, .1); lp.frequency.value = 2600; target = .16; }
  else if (kind === 'hoist') { osc('sawtooth', 70, .3); osc('sine', 420, .15); lp.frequency.value = 900; target = .12; }
  else if (kind === 'door') { osc('sawtooth', 48, .4); noise = noiseSrc(true); const ng = ctx.createGain(); ng.gain.value = .3; noise.connect(ng); ng.connect(lp); noise.start(t); lp.frequency.value = 400; target = .25; }
  base = oscs.map(o => o.frequency.value);
  g.gain.exponentialRampToValueAtTime(target, t + .15);
  return {
    set(p, vol) { const now = ctx.currentTime; oscs.forEach((o, i) => o.frequency.setTargetAtTime(base[i] * (1 + p * (kind === 'charge' ? 9 : 1.5)), now, .05)); if (kind === 'charge') lp.frequency.setTargetAtTime(700 + p * 5000, now, .05); if (vol !== undefined) g.gain.setTargetAtTime(Math.max(.0001, target * vol), now, .05); },
    stop() { const now = ctx.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(.0001, now, .08); oscs.forEach(o => o.stop(now + .5)); if (noise) noise.stop(now + .5); },
  };
}

// gamepad rumble (critique §4.8): latch 40 ms 0.3, seat 25 ms 0.5, strip 120 ms 0.9; silent where there is no pad
function rumble(ms, k) {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
  for (const g of navigator.getGamepads()) { const a = g && g.vibrationActuator; if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: Math.min(1, k * 1.2) }).catch(() => {}); }
}

// a touch ducks the room tone for half a second, so the click of the hand is heard first (tactile slice)
function duck() { if (!AU.on || !AU.room) return; const t = AU.ctx.currentTime, g = AU.room.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.018, t + .03); g.linearRampToValueAtTime(.05, t + .6); }
