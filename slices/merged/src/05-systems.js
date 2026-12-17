
// ================= sound: all synthesized, started on the first click =================
const A = { ctx: null, master: null, loops: {} };
function audioStart() {
  if (TEST || A.ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = A.ctx = new AC(); A.master = c.createGain(); A.master.gain.value = .55; A.master.connect(c.destination);
  // everything goes through one bus: dry to the master, plus two sends into generated rooms (a tight ship, a big hall)
  A.bus = c.createGain(); A.bus.connect(A.master);
  A.rooms = {};
  for (const [k, sec, dark] of [['ship', .45, 5200], ['hall', 2.6, 1800]]) {
    const cv = c.createConvolver(); cv.buffer = roomIR(c, sec, dark); const g = c.createGain(); g.gain.value = 0;
    A.bus.connect(g); g.connect(cv); cv.connect(A.master); A.rooms[k] = g;
  }
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  A.noise = nb;
  const loop = (name, type, freq, q, src) => {
    const g = c.createGain(); g.gain.value = 0; g.connect(name === 'shower' ? (A.showerPan = mkPan(c, V(0, -999, 0))) : A.bus); if (name === 'shower') A.showerPan.connect(A.bus);
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(g);
    let s; if (src === 'noise') { s = c.createBufferSource(); s.buffer = nb; s.loop = true; } else { s = c.createOscillator(); s.type = src; s.frequency.value = 50; }
    s.connect(f); s.start(); A.loops[name] = { g, f, s };
  };
  loop('hum', 'lowpass', 140, .7, 'noise');      // station air and machinery
  loop('eng', 'bandpass', 220, .9, 'noise');     // thrusters
  loop('engT', 'lowpass', 400, 1, 'sawtooth');   // engine tone
  loop('whoosh', 'highpass', 600, .5, 'noise');  // corridor
  loop('motor', 'lowpass', 600, 2, 'sawtooth');  // gantry, lift, cart
  loop('water', 'bandpass', 900, .6, 'noise');   // the water plant once it runs
  loop('shower', 'bandpass', 2600, .5, 'noise'); // the shower on board
}
// a generated impulse: decaying stereo noise, darker for the big hall
function roomIR(c, sec, dark) {
  const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
  let seed = 7;
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0; const a = Math.exp(-2 * Math.PI * dark / c.sampleRate);
    for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; const w = seed / 2147483647 * 2 - 1; lp = a * lp + (1 - a) * w; d[i] = lp * Math.pow(1 - i / n, 2.2) * (i < c.sampleRate * .004 ? i / (c.sampleRate * .004) : 1); }
  }
  return b;
}
// a point source heard through the head (HRTF): the same settings the probe in __dev measures
function mkPan(c, pos) {
  const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1.1; p.maxDistance = 60;
  if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
  return p;
}
const _af = V(), _au = V();
function setListener(c, o) {
  const L = c.listener; o.getWorldPosition(_au); const p = _au.clone();
  _af.set(0, 0, -1).applyQuaternion(o.quaternion); _au.set(0, 1, 0).applyQuaternion(o.quaternion);
  if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = _af.x; L.forwardY.value = _af.y; L.forwardZ.value = _af.z; L.upX.value = _au.x; L.upY.value = _au.y; L.upZ.value = _au.z; }
  else { L.setPosition(p.x, p.y, p.z); L.setOrientation(_af.x, _af.y, _af.z, _au.x, _au.y, _au.z); }
}
// once a frame: the ears follow the camera; inside the hull the tight room, outside the hall
function audioTick() {
  if (!A.ctx) return;
  setListener(A.ctx, camera);
  const l = SHIP.worldToLocal(camera.getWorldPosition(V())), inShip = Math.abs(l.x) < 3.9 && l.y > -.5 && l.y < 6.2 && l.z > -16 && l.z < 13;
  const t = A.ctx.currentTime; A.rooms.ship.gain.setTargetAtTime(inShip ? .22 : 0, t, .25); A.rooms.hall.gain.setTargetAtTime(inShip ? .05 : .3, t, .25);
}
function setLoop(n, gain, freq, ofreq) {
  const l = A.loops[n]; if (!l) return; const t = A.ctx.currentTime;
  l.g.gain.setTargetAtTime(gain, t, .08); if (freq) l.f.frequency.setTargetAtTime(freq, t, .1); if (ofreq && l.s.frequency) l.s.frequency.setTargetAtTime(ofreq, t, .1);
}
function tone(f0, f1, dur, type = 'sine', vol = .2, at = 0) {
  const c = A.ctx, t = c.currentTime + at + (A.delay || 0), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(A.dst || A.bus); o.start(t); o.stop(t + dur + .05);
}
function burst(dur, freq, vol = .3, type = 'bandpass', at = 0, q = 1) {
  const c = A.ctx, t = c.currentTime + at + (A.delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = A.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(A.dst || A.bus); s.start(t, Math.random()); s.stop(t + dur + .05);
}
// pos: a world point the sound comes from (heard through the head); at: seconds from now
function play(n, pos, at) {
  if (!A.ctx) return;
  if (pos) { A.dst = mkPan(A.ctx, pos); A.dst.connect(A.bus); }
  A.delay = at || 0;
  try { playRaw(n); } finally { A.dst = null; A.delay = 0; }
}
function playRaw(n) {
  switch (n) {
    case 'click': tone(1800, 1400, .05, 'square', .05); break;
    case 'deny': tone(300, 220, .18, 'square', .07); tone(300, 220, .18, 'square', .07, .2); break;
    case 'print': for (let i = 0; i < 6; i++) tone(1400 + i * 180, 1400 + i * 180, .04, 'sine', .04, i * .06); tone(2600, 2600, .08, 'sine', .05, .4); break;
    case 'paper': tone(1900, 2600, .07, 'sine', .05); burst(.06, 5200, .02, 'highpass', .02); break;
    case 'clunk': tone(90, 40, .35, 'sine', .5); burst(.12, 700, .25); break;
    case 'clamp': tone(160, 60, .3, 'square', .12); burst(.2, 500, .3); tone(70, 35, .5, 'sine', .5, .05); break;
    case 'mag': tone(220, 440, .25, 'sine', .12); tone(880, 880, .08, 'sine', .06, .25); break;
    case 'radio': burst(.12, 1800, .12, 'bandpass', 0, 2); tone(1200, 1200, .04, 'square', .03, .12); break;
    case 'radioEnd': burst(.15, 1600, .1, 'bandpass', 0, 2); break;
    case 'warn': for (let i = 0; i < 3; i++) tone(1320, 1320, .09, 'square', .07, i * .14); break;
    case 'lock': tone(700, 1400, 1.3, 'sawtooth', .05); break;
    case 'shot': burst(.25, 1400, .25, 'bandpass', 0, 1.5); tone(500, 120, .25, 'sawtooth', .08); break;
    case 'hit': tone(80, 30, .8, 'sine', .7); burst(.5, 400, .6, 'lowpass'); burst(.25, 2600, .2, 'bandpass', .05, 3); break;
    case 'jump': tone(60, 340, 3.4, 'sawtooth', .12); burst(3.4, 300, .05, 'bandpass'); break;
    case 'drop': tone(300, 50, 1.2, 'sawtooth', .15); burst(.8, 800, .25, 'lowpass'); break;
    case 'chime': tone(660, 660, .25, 'sine', .1); tone(990, 990, .4, 'sine', .08, .18); break;
    case 'scan': tone(400, 1600, 1.4, 'sine', .06); break;
    case 'step': burst(.07, 180 + Math.random() * 80, .12, 'lowpass'); break;
    case 'thud': tone(70, 28, .6, 'sine', .9); burst(.4, 300, .5, 'lowpass'); break;
    case 'seat': burst(.25, 500, .25, 'lowpass'); tone(140, 90, .2, 'sine', .15, .15); break;
    case 'door': burst(.5, 3800, .09, 'highpass'); tone(180, 120, .45, 'triangle', .05); tone(90, 70, .12, 'sine', .25, .4); break;
    case 'guard': tone(900, 700, .05, 'square', .04); burst(.05, 2200, .12, 'bandpass', 0, 3); break;
    case 'switch': tone(2400, 1800, .03, 'square', .09); burst(.04, 4000, .2, 'highpass'); tone(60, 50, .5, 'sine', .4, .05); break;
    case 'boot': tone(55, 110, 2.4, 'sawtooth', .05, .1); tone(220, 440, 1.8, 'sine', .04, .5); for (let i = 0; i < 6; i++) tone(1200 + i * 150, 1200 + i * 150, .05, 'square', .025, .6 + i * .32); tone(880, 880, .3, 'sine', .07, 2.8); tone(1320, 1320, .4, 'sine', .06, 3); break;
    case 'brew': tone(70, 75, 3.0, 'sawtooth', .025); for (let i = 0; i < 14; i++) burst(.12, 900 + Math.random() * 600, .08, 'bandpass', .4 + i * .19, 2); burst(.6, 3000, .05, 'highpass', 2.6); break;
    case 'sip': burst(.18, 700, .1, 'lowpass', .25); burst(.1, 400, .08, 'lowpass', .55); break;
    case 'locker': tone(240, 180, .15, 'square', .04); burst(.2, 900, .15, 'bandpass', .05, 2); break;
  }
}

// raw mouse (no OS acceleration) where the browser allows it, the ordinary lock otherwise
function lockMouse(fail) {
  if (!canvas.requestPointerLock) return fail && fail();
  const plain = () => { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => fail && fail()); } catch (err) { fail && fail(); } };
  try { const r = canvas.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(plain); else if (!r) {} } catch (err) { plain(); }
}
// ================= the player =================
const P = { pos: V(-11, 0, 15), yaw: 1.05, pitch: -.04, mode: 'walk', v: V(), bob: 0, step: 0, look: { yaw: 0, pitch: 0 } };
const EYE = 1.68;
const SEAT_EYE_LOCAL = V(0, 2.75, -14.08), SEAT_EYE = SEAT_EYE_LOCAL.clone().add(CK_OFF);   // the eye in the bridge's own frame (CKROOT, 02s) and in the ship's
const SEAT_REST = -.18, SEAT_DARK = -.72;   // dark board: the eyes go down to the screens and the switch strip under them   // the eyes rest a little low: the canopy, all four screens and the switch strip are in one frame
{
  const h = new T.Mesh(new T.BoxGeometry(1, 1.8, 1.2), new T.MeshBasicMaterial({ visible: false })); h.position.set(0, .9, 0); h.userData.pick = 'seat'; SH.seat.add(h);
  // rails for the pallets in the hold, so the port's cart can slide under them; the same rails on the port lift
  for (const L of [-1.75, 1.75]) for (const d of [-.9, .9]) { box(.16, .65, 13.4, M.steel, L + d, 1.25 + .325, 5, SHIP); box(.2, .05, 13.4, M.yellow, L + d, 1.9, 5, SHIP); }
  for (const d of [-.9, .9]) box(.16, .65, 5.6, M.steel, d, .325, 0, LIFT.g);
  // the cart is a low skate that fits between the rails
  CARTG.g.scale.set(.58, 1, 1);
}
// walkable floors and blockers, rebuilt each frame from where things are
const _w = V();
function wpos(o) { return o.getWorldPosition(_w).clone(); }
function shown(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function walkWorld() {
  const A2 = [], B = [];
  const hub = HUB.position, po = PORT.position, so = SHIP.position;
  A2.push({ o: hub, x0: BAY.x0 + .7, x1: BAY.x1 - .7, z0: BAY.z0 + .8, z1: BAY.z1 - .4, h: 0 });
  A2.push({ o: po, x0: -PG.x + .7, x1: PG.x - .7, z0: PG.z0 + .7, z1: 29.5, h: 0 });
  B.push({ o: hub, x0: -16.4, x1: -15.4, z0: 11.3, z1: 12.7, y0: -1, y1: 3 }, { o: hub, x0: -6.4, x1: -4.8, z0: 12.1, z1: 13.1, y0: -1, y1: 3 });
  B.push({ o: po, x0: 19.1 + PW, x1: 20.1 + PW, z0: 12.3, z1: 13.7, y0: -1, y1: 3 }, { o: po, x0: 17.7, x1: 18.3, z0: 19.2, z1: 19.8, y0: -1, y1: 3 });
  if (S.lift.y < -.05) B.push({ o: po, x0: 13.4, x1: 16.6, z0: 19, z1: 25, y0: -1, y1: 3 });
  if (S.clamped && V2.on) {   // the K-12 v2 being built (02s6): its own decks, walls and lifts instead of the old ship's
    for (const w of V2.walk) A2.push({ o: so, x0: w.x0, x1: w.x1, z0: w.z0, z1: w.z1, h: w.h });
    // from outside: the belly (its keel is 1-1.6 m up) and the nacelles' undersides; under the ramp's hinge the ramp itself
    B.push({ o: so, x0: -7.2, x1: 7.2, z0: -44, z1: 33.6, y0: -1, y1: .95 }, { o: so, x0: -24, x1: -14, z0: -16, z1: 42.2, y0: -1, y1: .95 }, { o: so, x0: 14, x1: 24, z0: -16, z1: 42.2, y0: -1, y1: .95 });
    for (const b of V2.sol) B.push({ o: so, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });
    for (const b of SOL) if ((b.ck || b.al) && !(b.door && b.door.open > .85)) B.push({ o: so, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });   // the bridge's consoles and dash (CKROOT)
    // the ramp, when it is down: from the hold's floor (2.7 at z 34) to the hangar floor at 20°
    if (SH.ramp > .98) A2.push({ o: so, x0: -3.0, x1: 3.0, z0: 33.9, z1: V2.anchor.rampFoot.z, h: (x, z) => Math.max(0, V2.D.low - (z - 34) * Math.tan(20 * Math.PI / 180)) });
    for (const L of V2.lifts) {
      A2.push({ o: so, x0: L.x - L.wx / 2 + .1, x1: L.x + L.wx / 2 - .1, z0: L.z - L.wz / 2 + .1, z1: L.z + L.wz / 2 - .1, h: L.y, prio: true });   // in the shaft the platform is the floor
      // the shaft is a hole on the deck the platform is not at
      for (const [y, at] of [[V2.D.up, L.y > V2.D.up - .05], [V2.D.low, L.y < V2.D.low + .05]]) if (!at) B.push({ o: so, x0: L.x - L.wx / 2, x1: L.x + L.wx / 2, z0: L.z - L.wz / 2, z1: L.z + L.wz / 2, y0: y - .05, y1: y + 1.0 });
    }
  } else if (S.clamped) {
    // the ship: hull from outside, hold, corridor and cockpit from inside, the ramp when it is down
    B.push({ o: so, x0: -4.6, x1: 4.6, z0: -18.7, z1: 12.25, y0: -1, y1: .95 });
    B.push({ o: so, x0: -7.1, x1: -4.1, z0: 3.8, z1: 13.2, y0: -1, y1: .95 }, { o: so, x0: 4.1, x1: 7.1, z0: 3.8, z1: 13.2, y0: -1, y1: .95 });
    // inside: one floor from the ramp to the dash; every wall and table is a solid box, the very one you see
    A2.push({ o: so, x0: -3.3, x1: 3.3, z0: DECK.fwd + .35, z1: 11.85, h: 1.25 });   // the lower deck, from engineering to the ramp (02s3)
    // the upper deck (02s3): the stair, the deck round its hole, the bridge (the old cockpit floor, carried by CKROOT)
    { const S2 = DECK.stair, U = DECK.up + .05;
      A2.push({ o: so, x0: S2.x0 + .05, x1: S2.x1 - .05, z0: S2.zt - .3, z1: S2.zb, h: (x, z) => stairH(z) });
      A2.push({ o: so, x0: -3.0, x1: 3.0, z0: DECK.bridge + .3, z1: DECK.lobby[0], h: U });
      A2.push({ o: so, x0: -3.0, x1: S2.x0 - .1, z0: DECK.lobby[0], z1: DECK.lobby[1], h: U }, { o: so, x0: S2.x1 + .1, x1: 3.0, z0: DECK.lobby[0], z1: DECK.lobby[1], h: U });
      A2.push({ o: so, x0: -3.0, x1: 3.0, z0: DECK.lobby[1], z1: -2.95, h: U });
      A2.push({ o: so, x0: -2.55, x1: 2.55, z0: -15.9 + CK_OFF.z, z1: -11.3 + CK_OFF.z, h: U });
      // nobody walks under the stair: a low block where its treads are over head height from the lobby floor
      B.push({ o: so, x0: S2.x0, x1: S2.x1, z0: S2.zt, z1: S2.zb - .5 / 3.2 * (S2.zb - S2.zt), y0: 1.0, y1: 1.5 }); }
    for (const b of SOL) if (!(b.door && b.door.open > .85)) B.push({ o: so, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });
    B.push({ o: so, x0: -.42, x1: .42, z0: -14.17, z1: -13.42, y0: 1, y1: 3 });
    // the ramp frame posts (02s, x ±3.0..4.3, z 12.0..12.3), padded 5 cm so the eye never comes within 30 cm of them
    B.push({ o: so, x0: 2.95, x1: 4.35, z0: 11.95, z1: 12.35, y0: -1, y1: 7 }, { o: so, x0: -4.35, x1: -2.95, z0: 11.95, z1: 12.35, y0: -1, y1: 7 });
    if (SH.ramp > .98) A2.push({ o: so, x0: -2.85, x1: 2.85, z0: 11.85, z1: 16.75, h: (x, z) => 1.25 * clamp((16.75 - z) / 4.75, 0, 1) });
  }
  for (const p of PAL.concat(BACK)) {
    if (!p.g.parent || !shown(p.g) || p === CART.load || p === TB.load) continue; const w = wpos(p.g);
    B.push({ o: w, x0: -1.1, x1: 1.1, z0: -2.3, z1: 2.3, y0: -.6, y1: 3 });
  }
  if (P.mode !== 'cart' && shown(CARTG.g)) { const w = wpos(CARTG.g); B.push({ o: w, x0: -1.05, x1: 1.05, z0: -2.8, z1: 3.0, y0: -.6, y1: 1.6 }); }
  return { A: A2, B };
}
function floorAt(W, x, z, y) {
  // a floor marked prio (a lift's platform) wins inside its footprint over any deck floor round it
  for (const a of W.A) if (a.prio) { const lx = x - a.o.x, lz = z - a.o.z; if (lx >= a.x0 && lx <= a.x1 && lz >= a.z0 && lz <= a.z1) { const h = a.o.y + a.h; if (h <= y + .5 && h >= y - 1.3) return h; } }
  let best = null;
  for (const a of W.A) {
    const lx = x - a.o.x, lz = z - a.o.z; if (lx < a.x0 || lx > a.x1 || lz < a.z0 || lz > a.z1) continue;
    const h = a.o.y + (typeof a.h === 'function' ? a.h(lx, lz) : a.h);
    if (h <= y + .5 && h >= y - 1.3 && (best === null || h > best)) best = h;
  }
  return best;
}
function blockedAt(W, x, z, y) {
  const r = .28;
  for (const b of W.B) { const lx = x - b.o.x, lz = z - b.o.z, ly = y - b.o.y; if (lx > b.x0 - r && lx < b.x1 + r && lz > b.z0 - r && lz < b.z1 + r && ly + .2 > b.y0 && ly < b.y1) return true; }
  return false;
}
function walk(dt) {
  const f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
  const sp = (K.ShiftLeft || K.ShiftRight) ? 5.4 : 3.1;
  const fw = V(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), rt = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const want = fw.multiplyScalar(f).add(rt.multiplyScalar(s)); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(sp);
  P.v.lerp(want, 1 - Math.exp(-dt * 10));
  const W = walkWorld();
  const tryMove = (dx, dz) => { const nx = P.pos.x + dx, nz = P.pos.z + dz, h = floorAt(W, nx, nz, P.pos.y); if (h === null || blockedAt(W, nx, nz, h)) return false; P.pos.x = nx; P.pos.z = nz; return true; };
  const dx = P.v.x * dt, dz = P.v.z * dt;
  if (!tryMove(dx, dz)) { if (!tryMove(dx, 0)) P.v.x = 0; if (!tryMove(0, dz)) P.v.z = 0; }
  const h = floorAt(W, P.pos.x, P.pos.z, P.pos.y);
  if (h !== null) P.pos.y = lerp(P.pos.y, h, 1 - Math.exp(-dt * 14));
  const v = Math.hypot(P.v.x, P.v.z);
  P.bob += v * dt * 2.2; P.step += v * dt; if (P.step > 1.6) { P.step = 0; play('step'); }
}

// ================= input =================
const K = {};
let locked = false, started = false;
const STICK = { x: 0, y: 0 };
function flying() { return P.mode === 'seat' && !S.clamped && !S.beam; }
if (!TEST) {
  addEventListener('keydown', e => {
    if (!started) return;
    if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'Tab'].includes(e.code)) e.preventDefault();
    if (!K[e.code]) onKey(e.code);
    K[e.code] = true;
  });
  addEventListener('keyup', e => { K[e.code] = false; });
  addEventListener('blur', () => { for (const k in K) K[k] = false; });
  // pointer lock first; if the frame refuses it, drag to look and a short click acts
  let lockFailed = false, down = null;
  const askLock = () => lockMouse(() => { lockFailed = true; });
  document.addEventListener('pointerlockerror', () => { if (!lockFailed) say('Браузер не дал захватить мышь: обзор перетаскиванием, короткий клик действует'); lockFailed = true; });
  canvas.addEventListener('mousedown', e => {
    if (!started) return;
    audioStart();
    if (!locked && !lockFailed) { askLock(); return; }
    if (locked && e.button === 0 && wristClick()) return;   // the band is up: the click is on its panel (06n)
    if (e.button === 2) { e.preventDefault(); if (FOOT.wristOn) return; if (seatFocus()) return; CK.rmb = true; return; }   // in F the right button focuses (06d)
    if (locked) { if (e.button === 0) { if (flying() && !freeLook()) FIRE.down = true; else click(); } return; }   // in flight the left button fires (06j)
    down = { x: e.clientX, y: e.clientY, b: e.button };
  });
  addEventListener('mouseup', e => { if (e.button === 2) CK.rmb = false; if (e.button === 0) FIRE.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { if (started && (wristWheel(e.deltaY) || seatWheel(e.deltaY))) e.preventDefault(); }, { passive: false });   // the band's tabs (06n)   // F: zoom by steps (06d)
  addEventListener('mouseup', e => {
    if (!down) return; const d = down; down = null;
    if (d.b === 0 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) click();
  });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; const lh = $('lockHint'); lh.textContent = 'Клик: вернуть обзор мышью'; lh.hidden = !(started && !locked && !S.ended); if (!locked && FOOT.wristOn) wristToggle(false); });   // Esc lowers the band (the browser takes Esc for the lock)
  document.addEventListener('mousemove', e => {
    if (!locked && !(lockFailed && (e.buttons & 3))) return;
    const mx = e.movementX || 0, my = e.movementY || 0;
    if (wristMouse(mx, my)) return;   // the band is up: the mouse moves its cursor, the view stays (06n)
    if (flying() && !freeLook()) { STICK.x = clamp(STICK.x + mx * .0028, -1, 1); STICK.y = clamp(STICK.y + my * .0028, -1, 1); return; }
    if (P.mode === 'seat') { seatMouse(mx, my); return; }   // the head or the F cursor (06d)
    if (P.mode === 'cart') { RCAM.yaw = clamp(RCAM.yaw - mx * .003, -1.3, 1.3); RCAM.pitch = clamp(RCAM.pitch - my * .004, -1.2, 1.5); return; }
    P.yaw -= mx * .0022; P.pitch = clamp(P.pitch - my * .0022, -1.45, 1.45);
  });
}

// ================= picking: a ray from the eye, screens answer with the button under the crosshair =================
const PICKS = [];
function collectPicks() { PICKS.length = 0; scene.traverse(o => { if (o.userData && o.userData.pick) PICKS.push(o); }); }
const ray = new T.Raycaster();
let FOCUS = null;
const BTN_NAME = { take: 'Взять заказ', load: 'Погрузить', clean: 'Принять без замечаний', clause: 'Принять с оговоркой', pay: 'Получить расчёт', back: 'Взять обратный груз' };
function pickUnder() {
  if (FOOT.wristOn || P.mode === 'cart' || (flying() && !freeLook())) return null;   // nothing in the world while the band is up (06n)   // in flight, only in F or while looking around (06d)
  if (TB.on && P.mode === 'walk') return TB.focus;
  // in F (06d) the ray goes from the cursor and reaches only as far as an arm (rule К-3); elsewhere from the centre
  if (fMode()) { ray.setFromCamera({ x: CKV.cx, y: CKV.cy }, camera); ray.far = 1.3; } else { ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = 3.6; }
  const hits = ray.intersectObjects(PICKS, false).filter(h => shown(h.object));
  if (!hits.length) return null;
  const h = hits[0], id = h.object.userData.pick;
  if (h.object.userData.tex && h.uv) {
    const t = h.object.userData.tex, px = h.uv.x * t.userData.w, py = (1 - h.uv.y) * t.userData.h;
    for (const r of BTN.get(t) || []) if (r.on && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return { id: 'btn:' + r.id, name: BTN_NAME[r.id] || r.id, obj: h.object };
  }
  return { id, name: pickName(id), obj: h.object };
}
function pickName(id) {
  if (LIFE_NAME[id]) return LIFE_NAME[id]();
  if (id.startsWith('seal:')) return 'Осмотреть пломбу ' + id.slice(5);
  return ({ kiosk: 'Терминал заказов', console: 'Пульт дока 2', portTerm: 'Терминал приёмки', seat: 'Сесть в кресло пилота', cart: 'Взяться за тележку',
    liftBtn: S.lift.busy ? 'Лифт в работе' : 'Кнопка лифта' })[id] || id;
}
