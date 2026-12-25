// The game: one body in one frame at a time (a place or the ship), the ship
// from the core, Star Citizen controls in the seat, quantum travel, devices.
// The page never changes the world itself: it sends input and actions to the
// core (ADR 0001) and draws what the core says.
import * as THREE from 'three';
import {createBody, stepBody, eyeOf, BODY} from '../body.mjs';
import {EYE, GEAR_Y} from '../ship.mjs';

const RAMP_TOP = -2.5; // the main deck, where the ramp begins
import {readShip, makeFrame, placeFrames, placeOrder, MODE} from './frames.mjs';
import {add, sub, mad, norm, len, dist, dot, clamp, qrot, qunrot, qmul, qYawPitch, lookDir, yawPitchOf, angle, D2R, lerp} from './math.mjs';
import {shipPage, routePage, fmtDist, fmtTime} from '../devices.mjs';

const ZONE = {x: 2.45, y0: -3.75, y1: 2.6, z0: -8.55, z1: 8.95};
const RATE = 60 * D2R;
/** Order of destinations on the route page: places first, then the moon's near beacon. */
const DEST_ORDER = ['station', 'city_approach', 'moon_ny', 'settlement', 'outpost', 'belt_station'];

export function createGame({core, places, view, devices, settings, params}) {
  let work = null;
  const extras = {nav: null, home: null, region: null, tram: null, hangars: null};
  const order = placeOrder(places);
  const frames = placeFrames(places, view.built, {planet: view.planet, moon: view.moon});
  const ship = view.ship;
  let S = readShip(core.ship());
  const shipFrame = makeFrame('ship', 'ship', S.pos.slice(), S.q.slice(), {
    name: 'Судно', gravity: 9.81,
    colliders(x0, z0, x1, z1) {
      const own = ship.activeColliders(), more = extras.region?.ground?.around?.(x0, z0, x1, z1, this); // a vehicle in the bay
      return more?.length ? own.concat(more) : own;
    },
    ground: null,
  });

  // ---- the body
  const city = frames.city;
  const spawn = city.data.spawn;
  const body = createBody([spawn[0], spawn[1] - 1.8, spawn[2]], 0, -0.05);
  // Face the way to the ship: toward the pad, past the wayfinding sign.
  {
    const pad = city.data.pads?.[0]?.center ?? [-136, 20, 0];
    body.yaw = Math.atan2(-(pad[0] - spawn[0]), -(pad[2] - spawn[2] + 60));
  }
  const g = {
    core, places, frames, order, view, devices, settings, params,
    S, shipFrame, body,
    frame: city, // the frame the body stands in
    seated: false, anim: null, // seat transitions
    head: {yaw: 0, pitch: 0}, // free look in the seat
    keys: new Set(), mouse: {dx: 0, dy: 0, wheel: 0},
    rateCmd: [0, 0], coupled: true,
    stairTarget: 1, gearTarget: 1, gearAuto: true,
    qtMode: false, dests: [], sel: -1, selInfo: null, bHeld: 0, bFired: false, lastReason: null,
    flight: new Float64Array(12),
    t: 0, frameNo: 0, warps: 0,
    lastEye: null, lastShipPos: S.pos.slice(), lastShipSpeed: 0,
    checks: {frames: 0, body1: 0, body1Max: 0, world2Body: 0, world2Ship: 0, worstBody: 0, worstShip: 0, refusedAfterExit: 0, log: []},
    toast: null, // {a, b, until}
    hintUntil: 1e9, movedSinceStart: 0,
    marked: null,
    cargoDoor: 0, stern: {want: 0, x: 0, drop: 1, held: 0, why: ''},
    // Riding, sitting, lying: the eyes at a point of the frame, {kind, eye, q} (region/).
    pose: null,
  };
  g.flight[7] = 1;

  // ---- destinations
  function loadDests() {
    const list = JSON.parse(core.beacons());
    const rank = (d) => { const i = DEST_ORDER.indexOf(d.id); return i < 0 ? 100 + (d.kind === 'beacon' ? 0 : 1) : i; };
    list.sort((a, b) => rank(a) - rank(b));
    g.dests = list.map((d) => ({id: d.id, name: shortName(d), distance: d.distance_m, pos: d.pos, ok: true}));
  }
  function shortName(d) {
    if (d.id === 'moon_ny') return 'Луна · ближний маяк';
    if (d.id === 'city_approach') return 'Город · подход';
    return d.name.replace('Планета · ', 'Планета: ').replace('Луна · ', 'Луна: ');
  }
  loadDests();

  // ---- small helpers
  const shipLocal = (sysP) => qunrot(S.q, sub(sysP, S.pos));
  function frameUp(f) { return qrot(f.q, [0, 1, 0]); }
  function eyeLocal() {
    if (g.anim) return g.anim.eye;
    if (g.seated) return g.sway ? add(EYE, g.sway.p) : EYE.slice(); // the head gives way to the acceleration (cockpit/controls.mjs)
    if (g.pose) return g.pose.eye;
    const e = eyeOf(body);
    return g.lean ? add(e, g.lean) : e; // the body gives a little after the hand (region/hands.mjs)
  }
  /** Eyes and look in the system frame. */
  function eyeWorld() { return g.frame.toSys(eyeLocal()); }
  function lookLocalQ() {
    if (g.anim) return g.anim.q;
    if (g.seated) return g.sway ? qmul(g.sway.q, qYawPitch(g.head.yaw, g.head.pitch)) : qYawPitch(g.head.yaw, g.head.pitch);
    if (g.pose) return g.pose.q ? qmul(g.pose.q, qYawPitch(g.head.yaw, g.head.pitch)) : qYawPitch(g.head.yaw, g.head.pitch);
    return qYawPitch(body.yaw, body.pitch);
  }
  function cameraQ() { return qmul(g.frame.q, lookLocalQ()); }
  function lookDirLocal() { return qrot(lookLocalQ(), [0, 0, -1]); }

  // ---- switching frames (no jump of the eyes: the same system point)
  function switchFrame(to) {
    if (to === g.frame) return;
    const from = g.frame;
    const feetSys = from.toSys(body.pos);
    const dirSys = from.dirToSys(lookDir(body.yaw, body.pitch));
    const velSys = from.dirToSys(body.vel);
    body.pos = to.toLocal(feetSys);
    const d = to.dirToLocal(dirSys);
    const yp = yawPitchOf(d);
    body.yaw = yp.yaw; body.pitch = yp.pitch;
    body.vel = to.dirToLocal(velSys);
    g.frame = to;
    g.checks.log.push({t: +g.t.toFixed(2), ev: 'frame', from: from.id, to: to.id});
  }

  // ---- the ship's colliders in a place frame (when it stands there)
  function shipCollidersIn(frame) {
    const out = [];
    const toPlace = (p) => frame.toLocal(add(S.pos, qrot(S.q, p)));
    for (const c of ship.activeColliders()) {
      let corners;
      if (c.type === 'box') {
        corners = [];
        for (const x of [c.min[0], c.max[0]]) for (const y of [c.min[1], c.max[1]]) for (const z of [c.min[2], c.max[2]]) corners.push(toPlace([x, y, z]));
      } else {
        corners = [];
        for (const x of [c.min[0], c.max[0]]) for (const z of [c.min[1], c.max[1]]) corners.push(toPlace([x, c.y, z]));
      }
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (const p of corners) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); }
      out.push(c.type === 'box' ? {type: 'box', min: mn, max: mx, id: 'ship:' + c.id} : {type: 'floor', min: [mn[0], mn[2]], max: [mx[0], mx[2]], y: (mn[1] + mx[1]) / 2, id: 'ship:' + c.id});
    }
    return out;
  }
  const landedPlaceId = () => (S.mode === MODE.landed && S.landedPlace >= 0 ? order[S.landedPlace] : null);

  function inZone(p, m = 0) {
    return Math.abs(p[0]) <= ZONE.x + m && p[1] >= ZONE.y0 - m && p[1] <= ZONE.y1 + m && p[2] >= ZONE.z0 - m && p[2] <= ZONE.z1 + m;
  }

  /** On the ramp of the open cargo door one is in the ship's frame already. */
  const onRamp = (p, m = 0) => g.stern.x > 0.99 && Math.abs(p[0]) < 1.5 + m && p[2] > 8.6 - m && p[2] < 12.3 + m && p[1] > RAMP_TOP - g.stern.drop - 0.3 - m && p[1] < RAMP_TOP + 0.6;
  const aboard = (p, m = 0) => inZone(p, m) || onRamp(p, m);

  function updateFrames() {
    shipFrame.origin = S.pos.slice();
    shipFrame.q = S.q.slice();
    // Behind the legs the ground is where the ramp ends: the floor of the riding room lies lower than the pallet.
    shipFrame.ground = S.mode === MODE.landed ? (x, z) => (z > 9.35 && g.stern.x > 0.5 ? RAMP_TOP - g.stern.drop : GEAR_Y) : null;
    for (const f of Object.values(frames)) f.extra = [];
    const lp = landedPlaceId();
    if (lp && frames[lp] && g.frame === frames[lp] && dist(g.frame.toSys(body.pos), S.pos) < 60) frames[lp].extra = shipCollidersIn(frames[lp]);
    // On the open ground of the moon (region/ground.mjs) or in another place's frame.
    if (g.frame !== shipFrame && g.frame !== frames[lp]) g.frame.extra = S.mode === MODE.landed && dist(g.frame.toSys(body.pos), S.pos) < 60 ? shipCollidersIn(g.frame) : [];
  }

  function maybeSwitch() {
    if (g.seated || g.anim || g.pose) return;
    // Through the doors of a wagon and back (tram.mjs).
    if (extras.tram?.cross()) return;
    if (g.frame !== shipFrame) {
      const feet = g.frame.toSys(body.pos);
      if (S.mode === MODE.landed && aboard(shipLocal(feet))) { switchFrame(shipFrame); return; }
      const to = extras.region?.ground.want(feet);
      if (to) switchFrame(to);
    } else {
      if (S.mode !== MODE.landed || aboard(body.pos, 0.25)) return;
      const lp = landedPlaceId();
      if (lp && frames[lp]) { switchFrame(frames[lp]); return; }
      // Landed on the open ground of the moon: out onto it.
      const feet = shipFrame.toSys(body.pos);
      const to = extras.region?.ground.want(feet);
      if (to) switchFrame(to);
    }
  }

  // ---- interactions (gaze + E)
  const STAIR_PANELS = [[0.62, -1.25, -6.96], [0.85, -2.55, -7.04]];
  function gazeTarget() {
    if (g.seated || g.anim || g.pose) return null;
    // Everything here is in the ship frame.
    const eye = shipLocal(eyeWorld());
    const dir = qunrot(S.q, g.frame.dirToSys(lookDirLocal()));
    const cands = [];
    if (g.frame === shipFrame) cands.push({kind: 'seat', p: [0, -0.2 + 0.75, -5.12], r: 0.55, reach: 2.4});
    for (const p of STAIR_PANELS) cands.push({kind: 'stair', p, r: 0.3, reach: 2.2});
    let best = null;
    for (const c of cands) {
      const v = sub(c.p, eye);
      const d = dot(v, dir);
      if (d < 0.2 || len(v) > c.reach) continue;
      const perp = len(sub(v, mad([0, 0, 0], dir, d)));
      if (perp > c.r + d * Math.tan(6 * D2R)) continue;
      if (!best || d < best.d) best = {...c, d};
    }
    return best;
  }

  function act() {
    if (extras.home?.act()) return true;
    if (extras.hangars?.act()) return true;
    const tgt = gazeTarget();
    if (!tgt) return false;
    if (tgt.kind === 'seat') return sit();
    if (tgt.kind === 'stair') {
      if (S.mode !== MODE.landed) { toast('Трап открывается только на земле'); return false; }
      g.stairTarget = g.stairTarget > 0.5 ? 0 : 1;
      return true;
    }
    return false;
  }

  // ---- seat
  function sit() {
    if (g.seated || g.anim) return false;
    if (g.frame !== shipFrame) switchFrame(shipFrame);
    const fromEye = eyeOf(body), fromQ = qYawPitch(body.yaw, body.pitch);
    g.anim = {kind: 'sit', t: 0, dur: 0.9, fromEye, fromQ, toEye: EYE.slice(), toQ: qYawPitch(0, 0), eye: fromEye, q: fromQ};
    g.head = {yaw: 0, pitch: 0};
    g.stairTarget = 0;
    return true;
  }
  function stand() {
    if (!g.seated || g.anim) return false;
    const exit = ship.anchors.seatExit;
    const toEye = [exit[0], exit[1] + BODY.eye, exit[2]];
    g.anim = {kind: 'stand', t: 0, dur: 0.7, fromEye: EYE.slice(), fromQ: qYawPitch(g.head.yaw, g.head.pitch), toEye, toQ: qYawPitch(-35 * D2R, -0.1), eye: EYE.slice(), q: qYawPitch(0, 0)};
    g.seated = false;
    g.qtMode = false;
    for (let i = 0; i < 7; i++) g.flight[i] = 0;
    g.flight[10] = 0;
    return true;
  }
  function stepAnim(dt) {
    const a = g.anim;
    if (!a) return;
    if (a.step) { a.step(dt); return; } // an animation with its own path (waking up, home.mjs)
    a.t += dt;
    const k = clamp(a.t / a.dur, 0, 1), s = k * k * (3 - 2 * k);
    a.eye = [lerp(a.fromEye[0], a.toEye[0], s), lerp(a.fromEye[1], a.toEye[1], s), lerp(a.fromEye[2], a.toEye[2], s)];
    a.q = new THREE.Quaternion(a.fromQ[1], a.fromQ[2], a.fromQ[3], a.fromQ[0]).slerp(new THREE.Quaternion(a.toQ[1], a.toQ[2], a.toQ[3], a.toQ[0]), s);
    a.q = [a.q.w, a.q.x, a.q.y, a.q.z];
    if (k >= 1) {
      if (a.kind === 'sit') { g.seated = true; g.seatHintUntil = g.t + 12; }
      else {
        const exit = ship.anchors.seatExit;
        body.pos = exit.slice(); body.vel = [0, 0, 0]; body.grounded = true;
        body.yaw = -35 * D2R; body.pitch = -0.1;
        if (S.mode === MODE.landed) g.stairTarget = 1;
      }
      g.anim = null;
    }
  }

  // ---- toasts on the visor
  function toast(a, b = '', s = 3) { g.toast = {a, b, until: g.t + s}; }

  // ---- quantum
  function selectDest(i) {
    if (!g.dests.length) return;
    g.sel = ((i % g.dests.length) + g.dests.length) % g.dests.length;
    const d = g.dests[g.sel];
    const r = JSON.parse(core.qt_select(d.id));
    g.selInfo = r;
    d.ok = !!r.ok;
    g.lastReason = r.ok ? null : r.reason;
  }
  function selectById(id) {
    const i = g.dests.findIndex((d) => d.id === id);
    if (i >= 0) selectDest(i);
    return g.selInfo;
  }
  function engage() {
    if (g.sel < 0) { toast('Цель не выбрана', 'колесо мыши или [ ] — выбрать'); return null; }
    selectDest(g.sel);
    const r = JSON.parse(core.qt_engage());
    if (!r.ok) { g.lastReason = r.reason; toast('Квант: ' + r.reason); }
    else g.lastReason = null;
    return r;
  }
  function cancel() { return JSON.parse(core.qt_cancel()); }

  // ---- mark the nearest rock (the signal)
  function mark() {
    const rocks = JSON.parse(core.rocks_near(S.pos[0], S.pos[1], S.pos[2], 1000));
    if (!rocks.length) { toast('Метка: в 1 км нет камня'); return {ok: false, reason: 'нет камня в 1 км'}; }
    const r = rocks[0];
    const res = JSON.parse(core.act(JSON.stringify({kind: 'mark_toggle', actor: 'ship', actor_pos: S.pos, rock: r.id})));
    if (res.ok) {
      view.belt.refresh();
      g.marked = res.marked ? r.id : null;
      toast(res.marked ? `Метка поставлена: ${r.id === 'marker' ? 'контрольный камень' : 'камень'}` : 'Метка снята');
    } else toast('Метка: ' + res.reason);
    return {...res, rock: r.id};
  }

  // ---- flight input from the keys and the mouse (Star Citizen defaults)
  function pilotInput(dt) {
    const k = g.keys;
    const f = g.flight;
    const free = k.has('KeyZ') || k.has('AltLeft');
    const ax = (a, b) => (k.has(a) ? 1 : 0) - (k.has(b) ? 1 : 0);
    f[0] = ax('KeyD', 'KeyA');
    // Up Space, down V (Star Citizen's Left Ctrl would make Ctrl+W, which
    // closes the browser tab; X is the space brake, C coupled/decoupled).
    f[1] = (k.has('Space') ? 1 : 0) - (k.has('KeyV') ? 1 : 0);
    f[2] = ax('KeyS', 'KeyW');
    f[5] = ax('KeyE', 'KeyQ');
    f[6] = k.has('ShiftLeft') || k.has('ShiftRight') ? 1 : 0;
    f[7] = g.coupled ? 1 : 0;
    // The space brake (SC's X): held, the core stops the ship in the local frame.
    f[10] = k.has('KeyX') ? 1 : 0;
    const sens = settings.sens ?? 1;
    const inv = settings.invertY ? -1 : 1;
    if (free) {
      g.head.yaw = clamp(g.head.yaw - g.mouse.dx * 0.0022 * sens, -110 * D2R, 110 * D2R);
      g.head.pitch = clamp(g.head.pitch - inv * g.mouse.dy * 0.0022 * sens, -60 * D2R, 70 * D2R);
      g.rateCmd = [0, 0];
    } else {
      // Relative mouse: the mouse's speed sets the turn rate (600 px/s = 60°/s at sensitivity 1).
      const ddt = Math.max(dt, 1 / 240);
      const yawT = clamp(g.mouse.dx / ddt / 600 * sens, -1, 1);
      const pitchT = clamp(-inv * g.mouse.dy / ddt / 600 * sens, -1, 1);
      const kk = Math.min(1, dt / 0.05);
      g.rateCmd[0] += (pitchT - g.rateCmd[0]) * kk;
      g.rateCmd[1] += (yawT - g.rateCmd[1]) * kk;
      const back = Math.min(1, dt / 0.25);
      g.head.yaw += (0 - g.head.yaw) * back;
      g.head.pitch += (0 - g.head.pitch) * back;
    }
    f[3] = g.rateCmd[0];
    f[4] = g.rateCmd[1];
  }

  // ---- the cargo door and its ramp: the core moves them (mvp/stern.rs), the page says what is wanted (g.cargoDoor)
  function stepStern(now = false) {
    const want = g.cargoDoor > 0.5 ? 1 : 0, a = core.stern(now ? 2 + want : want !== g.stern.want ? want : -1), was = g.stern.why;
    g.stern = {want: a[0], x: a[1], drop: a[2], held: a[3], why: a[1] > 0 && a[1] < 1 || a[0] < a[1] ? core.stern_why() : ''};
    g.cargoDoor = a[0]; // the core may shut it by itself: the pilot pulls up, the pallet goes
    if (g.stern.why && g.stern.why !== was) toast('Рампа не поднимается', g.stern.why, 5);
  }

  // ---- the frame step
  function step(dt, ext = {}) {
    dt = Math.min(0.1, Math.max(0, dt));
    g.t += dt;
    g.frameNo++;
    const prevMode = S.mode;
    const prevShipPos = S.pos.slice(), prevShip = g.shipNo;
    const prevSpeed = S.speed, prevQt = S.qtSpeed;
    const prevEye = eyeWorld();

    // Inputs: the pilot's, or nobody at the controls (the ship holds).
    const auto = ext.autopilot;
    if (g.seated && !g.anim) {
      if (auto?.flight) { for (let i = 0; i < 9; i++) g.flight[i] = auto.flight[i] ?? g.flight[i]; g.flight[10] = auto.flight[10] ?? 0; }
      else if (!g.menuOpen) pilotInput(dt);
      else { for (let i = 0; i < 7; i++) g.flight[i] = 0; g.flight[10] = 0; }
      // No take-off with the stair down.
      if (S.mode === MODE.landed && ship.state.stair > 0.01) g.flight[1] = Math.min(0, g.flight[1]);
    } else {
      for (let i = 0; i < 7; i++) g.flight[i] = 0;
      g.flight[10] = 0;
    }
    g.mouse.dx = 0; g.mouse.dy = 0;
    // The gear out is the landing mode of the core: finer speeds, a soft sink, levelling.
    g.flight[11] = g.gearTarget > 0.5 ? 1 : 0;

    // Quantum key B: tap toggles the mode or cancels a spool; hold 1 s engages.
    if (g.seated) {
      if (g.keys.has('KeyB')) {
        g.bHeld += dt;
        if (!g.bFired && g.bHeld >= 1.0 && S.mode === MODE.flight && g.qtMode) { g.bFired = true; engage(); }
      }
    }

    const before = S.mode;
    extras.region?.before(dt);
    core.step(g.flight, dt);
    S = g.S = readShip(core.ship());
    stepStern();
    if (g.settle) S.pos = mad(S.pos, qrot(S.q, [0, 1, 0]), -g.settle); // the legs give at the touch (cockpit/controls.mjs)
    // Refused input after a quantum exit: the core moves to flight at once.
    if (prevMode === MODE.travel && S.mode !== MODE.travel) {
      g.checks.log.push({t: +g.t.toFixed(2), ev: 'qt-exit', mode: S.mode});
      if (S.mode !== MODE.flight) g.checks.refusedAfterExit++;
      g.qtMode = false;
      loadDests();
    }
    void before;

    updateFrames();
    extras.region?.vehicles.moved?.(dt);

    // The apartment's lift and door move (and the car carries the body).
    extras.home?.step(dt);
    // The trains of the city go where the clock says (and carry the body).
    extras.tram?.step(dt);
    // The hangars' floors go up and down, and what stands on them with them.
    extras.hangars?.step(dt);
    // The body: seated, in a transition, or on its feet.
    if (g.anim) stepAnim(dt);
    else if (g.pose) { /* the frame carries the body: a seat, a bed, a vehicle */ }
    else if (!g.seated) {
      // `g.lead`: somebody leads the person by the arm (region/law); the eyes stay free.
      const intent = g.lead ?? (extras.hangars?.crane.on && !ext.walk ? {} : ext.walk ? {crouch: !!g.crouch, ...ext.walk} : g.menuOpen ? {crouch: !!g.crouch} : walkIntent());
      if (!ext.walk && !g.lead) extras.region?.hands?.gait?.(intent, dt); // load and thirst slow the body
      if (g.crouch && (intent.jump || intent.run)) g.crouch = false;
      const env = {colliders: (a, b, c, d) => g.frame.colliders(a, b, c, d), ground: g.frame.ground, g: g.frame.gravity};
      const p0 = body.pos.slice();
      stepBody(body, dt, intent, env);
      g.movedSinceStart += Math.hypot(body.pos[0] - p0[0], body.pos[2] - p0[2]);
      maybeSwitch();
    }

    // Gear and lights (the core has no gear: it is the ship's look).
    if (g.gearAuto) {
      const h = heightOverLanding();
      if (S.mode === MODE.landed) g.gearTarget = 1;
      else if (h < 40 && S.speed < 40) g.gearTarget = 1;
      else if (h > 60) g.gearTarget = 0;
    }
    const thrustMain = Math.max(0, -g.flight[2]) * (S.mode === MODE.flight || S.mode === MODE.spool || S.mode === MODE.calib ? 1 : 0);
    const vtol = S.mode === MODE.landed ? 0 : clamp(0.35 + 0.65 * Math.max(0, g.flight[1]), 0, 1) * (S.altitude < 3000 ? 1 : 0.3);
    ship.set({stair: g.stairTarget, gear: g.gearTarget, cargoDoor: g.stern.x, drop: g.stern.drop, bayDoor: 1, thrust: {main: thrustMain, vtol}, landingLights: g.gearTarget > 0.5 && S.mode !== MODE.landed ? 1 : 0.2, interiorLights: 1}, dt);

    // Checks: BODY-1 (camera = eyes) and WORLD-2 (no teleport).
    const eye = eyeWorld();
    if (prevEye && g.frameNo > 1) {
      const d = dist(eye, prevEye);
      const vShip = Math.max(prevSpeed, S.speed, prevQt, S.qtSpeed);
      const vRide = Math.max(g.rideSpeed ?? 0, g.ridePrev ?? 0);
      g.ridePrev = g.rideSpeed ?? 0;
      const bound = (BODY.vMax + Math.max(vShip * 1.02, vRide * 1.02, g.frame.speed ?? 0)) * dt + 0.06;
      const r = d / Math.max(bound, 1e-9);
      g.checks.worstBody = Math.max(g.checks.worstBody, r);
      if (d > bound) { g.checks.world2Body++; g.checks.log.push({t: +g.t.toFixed(2), ev: 'world2-body', d, bound}); }
      const ds = g.shipNo === prevShip ? dist(S.pos, prevShipPos) : 0; // another ship of the pilot lives now (hangars/own.mjs): nothing jumped
      const bs = Math.max(prevSpeed, S.speed, prevQt, S.qtSpeed) * 1.02 * dt + 0.06;
      g.checks.worstShip = Math.max(g.checks.worstShip, ds / Math.max(bs, 1e-9));
      if (ds > bs) { g.checks.world2Ship++; g.checks.log.push({t: +g.t.toFixed(2), ev: 'world2-ship', d: ds, bound: bs, mode: S.mode}); }
    }
    g.checks.frames++;
    g.lastEye = eye;
    return eye;
  }

  function walkIntent() {
    const k = g.keys;
    const ax = (a, b) => (k.has(a) ? 1 : 0) - (k.has(b) ? 1 : 0);
    // Reading the band: slowly, no running.
    if (devices.wrist.open) return {fwd: ax('KeyW', 'KeyS') * 0.6, right: ax('KeyD', 'KeyA') * 0.6, crouch: !!g.crouch};
    return {fwd: ax('KeyW', 'KeyS'), right: ax('KeyD', 'KeyA'), run: k.has('ShiftLeft') || k.has('ShiftRight'), jump: k.has('Space'), crouch: !!g.crouch && !k.has('Space')};
  }

  /** Height of the gear over the nearest pad (within 60 m sideways) or the ground. */
  function heightOverLanding() {
    let best = S.altitude - 3.5;
    for (const f of Object.values(frames)) {
      if (dist(f.origin, S.pos) > 20_000) continue;
      const p = f.toLocal(S.pos);
      for (const pad of f.data.pads ?? []) {
        if (Math.hypot(p[0] - pad.center[0], p[2] - pad.center[2]) < 60) best = Math.min(best, p[1] - 3.5 - pad.center[1]);
      }
    }
    return best;
  }

  // ---- mouse look on foot
  function look(dx, dy) {
    if (devices.wrist.look?.(dx, dy)) return; // the raised band: the mouse moves the cursor on its panel
    const sens = (settings.sens ?? 1) * (g.lookK ?? 1), inv = settings.invertY ? -1 : 1; // lookK: slower behind a strong scope
    if (g.seated || g.anim) { g.mouse.dx += dx; g.mouse.dy += dy; return; }
    if (g.pose) {
      if (extras.region?.free?.look(dx, dy, sens)) return; // the free mouse at a broken unit: the dot goes, the look stands
      const L = g.pose.limits ?? {yaw: 115 * D2R, up: 70 * D2R, down: 60 * D2R};
      g.head.yaw = clamp(g.head.yaw - dx * 0.0022 * sens, -L.yaw, L.yaw);
      g.head.pitch = clamp(g.head.pitch - inv * dy * 0.0022 * sens, -L.down, L.up);
      return;
    }
    body.yaw -= dx * 0.0022 * sens;
    body.pitch = clamp(body.pitch - inv * dy * 0.0022 * sens, -85 * D2R, 85 * D2R);
  }

  // ---- what the devices show
  let mfdClock = 0;
  function updateDevices(dt, force) {
    mfdClock -= dt;
    const eye = g.lastEye ?? eyeWorld();
    const s = S;
    // Visor lines: toast, then gaze, then quantum prompts, then the start hint.
    let a = '', b = '';
    const tgt = gazeTarget();
    const wp = work ? work.prompt() : null;
    const wm = work ? work.mfd() : null;
    const nl = extras.nav?.visorLine(); // the way to the map's target: it takes a free line below
    let rgp = null;
    if (g.startOpen) { /* the start screen is over the view (start.mjs) */ }
    else if (g.awaitClick) { a = 'Щёлкните мышью по игре, чтобы начать'; b = 'WASD — идти · мышь — смотреть · E — действовать'; }
    else if (g.toast && g.t < g.toast.until) { a = g.toast.a; b = g.toast.b; }
    else if (tgt) {
      a = tgt.kind === 'seat' ? 'E — сесть в кресло пилота' : g.stairTarget > 0.5 ? 'E — поднять трап' : 'E — опустить трап';
    } else if (!g.seated && extras.home?.prompt()) {
      a = extras.home.prompt();
    } else if (!g.seated && extras.tram?.prompt()) {
      a = extras.tram.prompt();
    } else if (!g.seated && extras.hangars?.prompt()) {
      a = extras.hangars.prompt(); b = extras.hangars.prompt2() ?? b;
    } else if (!g.seated && (rgp = extras.region?.prompt())) {
      [a, b] = rgp;
    } else if (wp && !(g.seated && s.mode >= MODE.spool && s.mode <= MODE.travel)) {
      [a, b] = wp;
    } else if (g.seated) {
      if (s.mode === MODE.spool) { a = `Квант: раскрутка ${Math.round(100 * s.spool / Math.max(1, s.spoolTotal))} %`; b = 'держите нос на метке · B — отмена'; }
      else if (s.mode === MODE.calib) { a = s.aligned ? 'Квант: калибровка — нос на метке' : 'Квант: наведите нос на метку'; b = `${(s.calib).toFixed(1)} из 5 с · B — отмена`; }
      else if (s.mode === MODE.travel) { a = `Квантовый прыжок · ${g.dests[g.sel]?.name ?? ''}`; b = `${Math.round(s.progress * 100)} %`; }
      else if (g.qtMode) {
        const d = g.dests[g.sel];
        a = d ? `Квант: ${d.name} · ${fmtDist(dist(d.pos, s.pos))}` : 'Квант: выберите цель колесом мыши';
        b = g.lastReason ? g.lastReason : d ? 'удерживайте B — прыжок' : '';
      } else if (s.mode === MODE.landed && ship.state.stair > 0.01) { a = 'Трап поднимается'; }
      else { const l = extras.hangars?.lines(); if (l) [a, b] = l; }
    } else if (g.t < g.hintUntil && g.movedSinceStart < 25 && !extras.region?.vehicles.riding) {
      a = 'WASD — идти · мышь — смотреть · E — действовать';
      b = nl ? '' : '1 — мультитул · Tab — браслет · Esc — меню';
    }
    // News of a story, a voice on the radio: only where nothing else is written.
    const news = g.awaitClick || g.startOpen ? null : extras.region?.story.line?.(!a);
    // A voice near by leaves the key of what the hands do in the second line.
    if (news) { if (news.voice && (a || b)) { b = b || a; a = `${news.a} ${news.b}`; } else { a = news.a; b = news.b; } }
    // When stuck on foot: one line toward the wristband (hints.mjs); a map
    // target: the arrow from the eyes (nav.mjs), on a free line.
    if (g.nudge && !g.seated) { if (!a) a = g.nudge; else if (!b || !rgp) b = g.nudge; } // never over the key of what the eyes are on
    if (nl && !g.awaitClick) { if (!a) a = nl; else if (!b) b = nl; }
    devices.visor.set(a, b);
    const inSeat = g.seated || g.anim?.kind === 'sit';
    // At a vehicle's wheel too: its dash is where the lines stand on foot.
    devices.visor.seated(inSeat || (!!extras.region?.vehicles.riding && !g.anim));
    // Never over a screen: looking down at the MFDs fades the lines out.
    { const f = extras.region?.free; devices.visor.dot(!devices.wrist.open, f?.on ? [f.x, f.y] : null); }
    devices.visor.fade(devices.wrist.open ? 0 : inSeat ? clamp((g.head.pitch + 0.32) / 0.12, 0, 1) : 1); // the band's own footer shows them

    // Quantum marker on the canopy.
    let port = null;
    const d = g.dests[g.sel];
    if (g.seated && d && (g.qtMode || s.mode === MODE.spool || s.mode === MODE.calib)) {
      let dir = norm(qunrot(s.q, sub(d.pos, s.pos)));
      const ang = angle(dir, [0, 0, -1]);
      const max = 24 * D2R;
      let edge = false;
      if (ang > max) {
        const side = norm([dir[0], dir[1], 0]);
        dir = [Math.sin(max) * side[0], Math.sin(max) * side[1], -Math.cos(max)];
        edge = true;
      }
      view.marker.show(mad(eyeLocal(), dir, 1.0), eyeLocal(), s.aligned && (s.mode === MODE.calib || s.mode === MODE.spool), edge);
    } else if (g.seated && wm?.marker) {
      // Mining: the nearest pinged rock on the canopy (as SC's scan markers).
      let dir = norm(qunrot(s.q, sub(wm.marker.center, s.pos)));
      const ang = angle(dir, [0, 0, -1]);
      const max = 24 * D2R;
      let edge = false;
      if (ang > max) {
        const side = norm([dir[0], dir[1], 0]);
        dir = [Math.sin(max) * side[0], Math.sin(max) * side[1], -Math.cos(max)];
        edge = true;
      }
      view.marker.show(mad(eyeLocal(), dir, 1.0), eyeLocal(), ang < 1.5 * D2R, edge);
    } else if (g.seated && (port = extras.hangars?.marker())) {
      // The hangar that waits for the ship, or the buoy to wait at.
      let dir = norm(qunrot(s.q, sub(port, s.pos)));
      const ang = angle(dir, [0, 0, -1]), max = 24 * D2R, edge = ang > max;
      if (edge) { const side = norm([dir[0], dir[1], 0]); dir = [Math.sin(max) * side[0], Math.sin(max) * side[1], -Math.cos(max)]; }
      view.marker.show(mad(eyeLocal(), dir, 1.0), eyeLocal(), ang < 1.5 * D2R, edge);
    } else view.marker.hide();

    // Speed streaks in quantum travel.
    const k = s.mode === MODE.travel ? clamp(s.qtSpeed / 3e6, 0.15, 1) : 0;
    view.streaks.update(norm(s.vel[0] || s.vel[1] || s.vel[2] ? s.vel : qrot(s.q, [0, 0, -1])), k, sub(s.pos, eye), dt);

    const scr = ship.screens;
    if (!force) for (const k of ['left', 'right', 'top', 'bottom']) if (scr[k].flush()) break;
    if (mfdClock > 0 && !force) return;
    mfdClock = 0.25;
    const put = force ? 'show' : 'offer';
    scr.left[put]({...shipPage(s, g.gearTarget > 0.5, s.nav), coupled: g.coupled, brake: g.seated && g.flight[10] > 0.5 && s.mode !== MODE.landed, ...(wm?.left ?? {})});
    for (const x of g.dests) x.distance = dist(x.pos, s.pos);
    const rp = routePage(g.dests, g.dests[g.sel]?.id, s, g.lastReason, g.qtMode);
    rp.armed = g.qtMode || s.mode === MODE.spool || s.mode === MODE.calib;
    if (wm?.right?.hail && !rp.armed) rp.hail = wm.right.hail;
    if (wm?.right?.laser && !rp.armed) rp.laser = wm.right.laser;
    scr.right[put](rp);
    scr.bottom[put]({cells: [null, null, null, null, null, null], laser: {on: false, energy: 0}, storage: s.storage / 1e6, ...(wm?.bottom ?? {})});
    const radar = radarData();
    if (wm?.top?.blips?.length) { radar.blips.push(...wm.top.blips); if (wm.top.range) radar.range = wm.top.range; }
    scr.top[put](radar);
    scr.buttons_left?.light([...(s.powerOn ? ['ПИТ', 'ДВГ'] : []), ...(g.gearTarget > 0.5 ? ['ШАС'] : [])]);
    scr.buttons_right?.light([...(rp.armed ? ['КВТ'] : []), 'РАД', ...(wm?.lit ?? [])]);
    // Wristband.
    if (devices.wrist.open || force) {
      const nav = extras.nav;
      devices.wrist.draw({clock: fmtTime(s.t), ...(work ? work.wrist() : {money: JSON.parse(core.state()).wallet}), mapDraw: nav ? (c, W, H, t, m) => nav.drawMap(c, W, H, t, m) : null});
    }
  }

  function nearestPlaceName() {
    let best = null, bd = Infinity;
    for (const f of Object.values(frames)) { const d = dist(f.origin, S.pos); if (d < bd) { bd = d; best = f; } }
    if (bd < 50_000) return `${best.name} · ${fmtDist(bd)}`;
    const dp = len(S.pos) - 1_000_000, dm = dist(S.pos, [0, 60_000_000, 0]) - 300_000;
    return dp < dm ? `Планета · выс ${fmtDist(dp)}` : `Луна · выс ${fmtDist(dm)}`;
  }

  function radarData() {
    const range = S.altitude < 3000 || S.mode === MODE.landed ? 2000 : 8000;
    const blips = [];
    for (const f of Object.values(frames)) {
      if (dist(f.origin, S.pos) > range * 4) continue;
      for (const pad of f.data.pads ?? []) {
        const l = shipLocal(f.toSys(pad.center));
        blips.push({x: l[0], y: l[1], z: l[2], kind: 'place'});
      }
    }
    if (S.mode !== MODE.travel) {
      try {
        const rocks = JSON.parse(core.rocks_near(S.pos[0], S.pos[1], S.pos[2], range));
        for (const r of rocks.slice(0, 30)) { const l = shipLocal(r.center); blips.push({x: l[0], y: l[1], z: l[2], kind: r.marked ? 'beacon' : 'rock'}); }
      } catch { /* no rocks */ }
    }
    const fwd = qrot(S.q, [0, 0, -1]);
    return {range, blips, heading: ((Math.atan2(fwd[0], -fwd[2]) / D2R) + 360) % 360};
  }

  // ---- camera for the view
  function camera() {
    const q = cameraQ();
    return {eye: eyeWorld(), q: new THREE.Quaternion(q[1], q[2], q[3], q[0])};
  }

  g.seatHintUntil = 0;
  const api = {
    g, step, camera, look, act, sit, stand, engage, cancel, selectDest, selectById, mark, toast, loadDests, updateDevices,
    eyeWorld, eyeLocal, shipLocal, switchFrame, gazeTarget, heightOverLanding, frameUp,
    /** Debug: the cargo door with its ramp open or shut at once. */
    setStern(open) { g.cargoDoor = open ? 1 : 0; stepStern(true); ship.set({cargoDoor: g.stern.x, drop: g.stern.drop}); },
    get ship() { return S; },
    get frame() { return g.frame; },
    toggleQt() {
      if (!g.seated) return;
      if (S.mode === MODE.spool || S.mode === MODE.calib) { cancel(); return; }
      g.qtMode = !g.qtMode;
      if (g.qtMode) { loadDests(); if (g.sel < 0) selectDest(0); else selectDest(g.sel); }
    },
    cycle(d) { if (g.seated && g.qtMode) selectDest(g.sel + d); },
    toggleGear() { g.gearAuto = false; g.gearTarget = g.gearTarget > 0.5 ? 0 : 1; },
    toggleCoupled() { g.coupled = !g.coupled; toast(g.coupled ? 'Связанный полёт' : 'Свободный полёт (без связи)'); },
    onSat() { g.seatHintUntil = g.t + 12; },
    setWork(w) { work = w; },
    setNav(n) { extras.nav = n; },
    setHome(h) { extras.home = h; },
    setRegion(r) { extras.region = r; },
    setTram(t) { extras.tram = t; },
    setHangars(h) { extras.hangars = h; },
    get hangars() { return extras.hangars; },
    get tram() { return extras.tram; },
    shipCollidersIn,
  };
  return api;
}
