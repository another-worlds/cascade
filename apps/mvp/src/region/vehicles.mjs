// Ground vehicles on the page: the models stand where the core says they are,
// the body gets in through a door and rides in the vehicle's own frame, the
// driver's hands become the core's `drive` numbers. Nothing here moves a
// vehicle (ADR 0001): the page sends input and draws the answer.
//
// Getting in (E at a door) and out (Y) is a way the eyes go, not a cut
// (BODY-1, WORLD-2): the door opens, the head goes through it to the seat.
// The driver reads speed, energy, damage and the way on the vehicle's own
// screens (BODY-3).
//
// For the other parts and the bots:
//   R.vehicles.riding            {i, car, id, kind, seat, t0} or null
//   .cars                        every vehicle as last read: {id, idx, kind, pos, q, v, flags, …}
//   .byId(id), .st(id)           one of them; its slow state (`region_state().vehicles`)
//   .toSys(id, p), .cellPos(id, cell), .partPoint(id, part) → {pos, normal}
//   .door(id, door, k)           open a door, a hood, a ramp or a side board (0…1)
//   .gunning, .park(on)          he is at the gun; the parking brake (no word: what it is now)
//   .jumpInto(id, seat), .drop() debugger and wake-ups: sit in, leave without a way
//   .autoTo(target, {speed, stop}) the bots' driver: {node} | {place, spot} | {x, z}; .auto its state
import * as THREE from 'three';
import {add, sub, mad, dot, len, dist, norm, clamp, lerp, qrot, qunrot, qmul, qconj, qYawPitch, yawPitchOf, D2R} from '../game/math.mjs';
import {makeFrame} from '../game/frames.mjs';
import {BODY} from '../body.mjs';
import {buildVehicle} from './vehicle-models.mjs';
import {VOICES} from '../audio/voices.mjs';
import {SHOTS} from '../audio/shots.mjs';
import {addCarSounds} from './cars/sounds.mjs';
import {createDriver} from './cars/driver.mjs';
import {createNav} from './cars/nav.mjs';
import {createSecond} from './cars/second.mjs';
import {createSeatHands} from './cars/arms.mjs';
import {containers, FAR} from './net/crates.mjs';

addCarSounds(VOICES, SHOTS);

const S = 24;
export const FLAG = {engine: 1, lights: 2, braking: 4, wreck: 8, mine: 16, road: 32, siren: 64, locked: 128, slip: 256, hidden: 512, air: 1024, horn: 2048, dark: 4096, hot: 8192, hand: 16384};
const SHOW = 9000;
const smooth = (k) => k * k * (3 - 2 * k);
const tq = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0]);
const slerp = (a, b, k) => { const q = tq(a).slerp(tq(b), k); return [q.w, q.x, q.y, q.z]; };

export function createVehicles(R) {
  const {g, game, core, view, data} = R;
  const defs = data.vehicles;
  const cars = [];
  const idx = new Map(); // id → index
  let me = null; // the ride: {i, seat, t0, …}
  const frame = makeFrame('car', 'car', [0, 0, 0], [1, 0, 0, 0], {name: 'Машина', data: {pads: []}, gravity: 1.62, extra: [], colliders() { return []; }, ground: null});

  // ---- reading the core
  function grow(i, f) {
    const def = defs[f.kind];
    const m = buildVehicle(f.kind, f.livery);
    m.setPlate(i);
    m.group.name = `car-${f.id}`;
    view.scene.add(m.group);
    const c = {id: f.id, idx: i, kind: f.kind, livery: f.livery, owner: f.owner, def, m, pos: [0, 0, 0], q: [1, 0, 0, 0], v: 0, steer: 0, turn: 0, travel: [0, 0, 0, 0], energy: 100, hull: 1, flags: FLAG.hidden, turret: [0, 0], driver: 0, crates: 0, vel: [0, 0, 0], d: 1e9, door: {}, want: {}, look: '', dustT: 0, bump: 0};
    cars[i] = c;
    idx.set(f.id, i);
    return c;
  }
  (data.fleet ?? []).forEach((f, i) => grow(i, f));

  function read() {
    const a = core.vehicles(), n = a.length / S;
    for (let i = 0; i < n; i++) {
      let c = cars[i];
      if (!c) { const s = R.st.vehicles?.find((x) => x.idx === i); if (!s) continue; c = grow(i, s); }
      const o = i * S;
      c.pos = [a[o], a[o + 1], a[o + 2]]; c.q = [a[o + 3], a[o + 4], a[o + 5], a[o + 6]];
      c.v = a[o + 7]; c.steer = a[o + 8]; c.turn = a[o + 9];
      for (let k = 0; k < 4; k++) c.travel[k] = a[o + 10 + k];
      c.energy = a[o + 14]; c.hull = a[o + 15]; c.flags = a[o + 16] | 0; c.turret[0] = a[o + 17]; c.turret[1] = a[o + 18];
      c.driver = a[o + 19]; c.crates = a[o + 20]; c.vel = [a[o + 21], a[o + 22], a[o + 23]];
    }
  }
  read();
  const st = (id) => R.st.vehicles?.find((x) => x.id === id) ?? null;
  const byId = (id) => cars[idx.get(id)] ?? null;
  const toSys = (c, p) => add(c.pos, qrot(c.q, p));
  const has = (c, f) => (c.flags & f) !== 0;

  // ---- the head on its neck: a spring that lags behind the seat
  const neck = {p: [0, 0, 0], v: [0, 0, 0], roll: 0, yaw: 0, vel: null, acc: [0, 0, 0], fov: 0};
  function stepNeck(c, dt) {
    if (dt <= 0) return;
    const vl = qunrot(c.q, c.vel);
    if (neck.vel) {
      const a = sub(vl, neck.vel).map((x) => clamp(x / dt, -30, 30));
      const k = Math.min(1, dt * 14);
      neck.acc = neck.acc.map((x, i) => x + (a[i] - x) * k);
    }
    neck.vel = vl;
    const want = [clamp(-neck.acc[0] * 0.006, -0.05, 0.05), clamp(-neck.acc[1] * 0.004, -0.045, 0.045), clamp(-neck.acc[2] * 0.008, -0.06, 0.06)];
    for (let i = 0; i < 3; i++) {
      neck.v[i] += ((want[i] - neck.p[i]) * 190 - neck.v[i] * 20) * dt;
      neck.p[i] = clamp(neck.p[i] + neck.v[i] * dt, -0.09, 0.09);
    }
    neck.roll += (clamp(-neck.acc[0] * 0.006, -0.05, 0.05) - neck.roll) * Math.min(1, dt * 5);
    const turn = me?.seat === 0 ? clamp(c.steer * 0.32, -0.16, 0.16) * clamp(Math.abs(c.v) / 6, 0, 1) : 0;
    neck.yaw += (turn - neck.yaw) * Math.min(1, dt * 4);
    neck.fov += (clamp((Math.abs(c.v) - 9) / 20, 0, 1) * 7 - neck.fov) * Math.min(1, dt * 2);
  }
  const calm = () => { neck.p = [0, 0, 0]; neck.v = [0, 0, 0]; neck.roll = 0; neck.yaw = 0; neck.vel = null; neck.acc = [0, 0, 0]; neck.fov = 0; g.fovAdd = 0; };

  /** The eyes of a seat in the vehicle's frame, the head at rest. */
  function seatEye(c, seat) {
    const s = c.m.seats[seat] ?? c.def.seats[seat];
    const e = (s.eye ?? c.def.seats[seat].eye).slice();
    if (s.node === 'yaw' && c.def.turret) {
      const p = c.def.turret.pivot, a = c.turret[0], x = e[0] - p[0], z = e[2] - p[2];
      return [p[0] + x * Math.cos(a) + z * Math.sin(a), e[1], p[2] - x * Math.sin(a) + z * Math.cos(a)];
    }
    return e;
  }
  /** The screens are lit for who sees them: everybody in front and the gunner. */
  const sees = (c, seat) => c.def.seats[seat]?.id !== 'rear';
  const gunner = (c, seat) => !!c.def.turret && (c.def.seats[seat]?.id === 'gunner');
  function limits(c, seat) {
    if (gunner(c, seat)) return {yaw: Infinity, up: 42 * D2R, down: 12 * D2R};
    return {yaw: 150 * D2R, up: 70 * D2R, down: 65 * D2R};
  }
  function setPose(c, seat) {
    const eye = seatEye(c, seat);
    g.pose = {kind: 'ride', eye: add(eye, neck.p), q: qmul(qYawPitch(gunner(c, seat) ? 0 : neck.yaw, 0), [Math.cos(neck.roll / 2), 0, 0, Math.sin(neck.roll / 2)]), limits: limits(c, seat), car: c.id};
  }

  // ---- getting in and out
  /** The handle of a seat's door, in the vehicle's metres. */
  function handle(c, seat) {
    const e = c.def.seats[seat].exit, y = c.kind === 'truck' ? 1.55 : 1.12;
    if (Math.abs(e[0]) > 0.5) return [Math.sign(e[0]) * (c.def.wid / 2 + 0.02), y, e[2]];
    return [0, y, Math.sign(e[2]) * (c.def.len / 2)];
  }
  const doorOf = (c, seat) => {
    const e = c.def.seats[seat].exit;
    const id = Math.abs(e[0]) > 0.5 ? (e[0] < 0 ? 'door_l' : 'door_r') : 'ramp';
    return c.m.doors.some((d) => d.id === id) ? id : null;
  };
  const seatName = {driver: 'за руль', passenger: 'на место пассажира', gunner: 'к орудию', rear: 'в десантный отсек'};

  let door = null;
  function doorAt() {
    if (g.seated || g.anim || g.pose || me || g.frame === g.shipFrame) return null;
    if (R.forge?.busy?.() || R.diag?.busy?.()) return null; // the hands are at a broken part or hold a module for it
    const eye = game.eyeWorld(), cands = [];
    for (const c of cars) {
      if (!c || has(c, FLAG.hidden) || dist(c.pos, eye) > 9) continue;
      c.def.seats.forEach((s, seat) => cands.push({c, seat, p: toSys(c, handle(c, seat)), r: 0.62, reach: 2.5}));
    }
    return R.gaze(cands);
  }

  /** A path for the eyes in the vehicle's frame: a curve through the door. */
  function through(c, seat, from, to, out) {
    const e = c.def.seats[seat].exit, eye = seatEye(c, seat), side = Math.abs(e[0]) > 0.5;
    const a = side ? [Math.sign(e[0]) * (c.def.wid / 2 + 0.42), Math.max(1.62, eye[1] - 0.25), e[2]] : [0, Math.max(1.62, eye[1] - 0.15), Math.sign(e[2]) * (c.def.len / 2 + 0.7)];
    const b = side ? [Math.sign(e[0]) * (c.def.wid / 2 - 0.28), eye[1] + 0.03, eye[2] + 0.06] : [eye[0] * 0.5, eye[1] + 0.02, Math.sign(e[2]) * (c.def.len / 2 - 0.7)];
    const pts = out ? [from, b, a, to] : [from, a, b, to];
    // Catmull–Rom through the four points.
    return (k) => {
      const n = pts.length - 1, u = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), t = u - i;
      const P = (j) => pts[clamp(j, 0, n)];
      return [0, 1, 2].map((d) => {
        const p0 = P(i - 1)[d], p1 = P(i)[d], p2 = P(i + 1)[d], p3 = P(i + 2)[d];
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      });
    };
  }
  const setFrame = (c) => { frame.origin = c.pos.slice(); frame.q = c.q.slice(); frame.name = c.def.name; };

  function enter(c, seat, force = false) {
    const r = R.act('vehicle_enter', {car: c.id, seat, ...(force ? {force: true} : {})}, toSys(c, handle(c, seat)), 3.2);
    if (!r.ok) { R.sfx('carLocked', {gain: 0.5, at: toSys(c, handle(c, seat))}); return false; }
    read();
    const cam = game.camera();
    setFrame(c);
    const from = frame.toLocal(cam.eye), fromQ = qmul(qconj(c.q), [cam.q.w, cam.q.x, cam.q.y, cam.q.z]);
    game.switchFrame(frame);
    g.crouch = false;
    me = {i: c.idx, id: c.id, seat, t0: g.t};
    calm();
    const door = doorOf(c, seat), to = seatEye(c, seat), path = through(c, seat, from, to, false);
    const pitch = (c.m.seats[seat]?.look ?? -6) * D2R, toQ = qYawPitch(0, pitch), dur = (c.kind === 'truck' ? 1.45 : 1.15) + (door ? 0.15 : 0);
    if (door) { c.want[door] = 1; R.sfx('carDoor', {gain: 0.5, open: true, at: toSys(c, handle(c, seat))}); }
    let t = 0, shut = false;
    const a = {
      kind: 'ride', eye: from, q: fromQ,
      step(dt) {
        t += dt;
        const k = clamp((t - (door ? 0.18 : 0)) / dur, 0, 1), s = smooth(k);
        a.eye = path(s);
        a.q = slerp(fromQ, toQ, smooth(clamp(k * 1.15, 0, 1)));
        if (!shut && k > 0.82) { shut = true; if (door) { c.want[door] = 0; R.sfx('carDoor', {gain: 0.55, open: false, delay: 0.32}); } R.sfx('seat', {gain: 0.4}); }
        if (k >= 1) {
          g.anim = null;
          g.head = {yaw: 0, pitch};
          setPose(c, seat);
          me.t0 = g.t;
          c.m.dash.wake(sees(c, seat));
          if (seat === 0) R.sfx('carStart', {gain: 0.5});
          else if (gunner(c, seat)) { g.head.yaw = c.turret[0]; g.head.pitch = c.turret[1]; R.squads?.onGunner?.(true, c); }
        }
      },
    };
    g.anim = a;
    return true;
  }

  /** Get out; `look` = a system point the eyes end on, or a function that gives it (else along the machine). */
  function leave(look = null) {
    if (!me || g.anim) return false;
    const c = cars[me.i], seat = me.seat;
    const r = R.act('vehicle_leave', {});
    if (!r.ok) return false;
    read();
    if (gunner(c, seat)) R.squads?.onGunner?.(false, c);
    driver.stop();
    const from = g.pose?.eye?.slice() ?? seatEye(c, seat), fromQ = g.pose ? qmul(g.pose.q ?? [1, 0, 0, 0], qYawPitch(g.head.yaw, g.head.pitch)) : [1, 0, 0, 0];
    const feet = r.feet, up = norm(sub(feet, [0, 60_000_000, 0]));
    const door = doorOf(c, seat);
    if (door) { c.want[door] = 1; R.sfx('carDoor', {gain: 0.5, open: true}); }
    g.pose = null;
    const end = () => frame.toLocal(mad(feet, up, BODY.eye));
    const path = through(c, seat, from, end(), true);
    // Out of the door one looks along the machine, half away from it.
    const e = c.def.seats[seat].exit;
    const ahead = () => {
      const p = typeof look === 'function' ? look() : look, v = p && frame.dirToLocal(norm(sub(p, frame.toSys(end()))));
      return v ? qYawPitch(Math.atan2(-v[0], -v[2]), clamp(Math.asin(v[1]), -0.5, 0.3)) : qYawPitch(Math.abs(e[0]) > 0.5 ? -Math.sign(e[0]) * 0.75 : Math.PI, -0.08);
    };
    let t = 0, shut = false;
    const dur = c.kind === 'truck' ? 1.25 : 0.95;
    const a = {
      kind: 'ride', eye: from, q: fromQ,
      step(dt) {
        t += dt;
        const k = clamp((t - (door ? 0.16 : 0)) / dur, 0, 1), s = smooth(k);
        const p = path(s);
        // The vehicle may still roll: the last stretch ends at the feet's own point.
        a.eye = add(p, sub(end(), path(1)).map((x) => x * s));
        a.q = slerp(fromQ, ahead(), s);
        if (!shut && k >= 1) {
          shut = true;
          const d = frame.dirToSys(qrot(a.q, [0, 0, -1]));
          g.anim = null;
          me = null; calm(); g.rideSpeed = 0;
          c.m.dash.wake(false);
          const f = R.ground.want(feet) ?? R.ground.lay(feet);
          const b = g.body, yp = yawPitchOf(f.dirToLocal(d));
          g.frame = f;
          b.pos = f.toLocal(feet); b.vel = [0, 0, 0]; b.yaw = yp.yaw; b.pitch = yp.pitch; b.grounded = true; b.air = 0;
          g.checks.log.push({t: +g.t.toFixed(2), ev: 'frame', from: 'car', to: f.id});
          if (door) { c.want[door] = 0; R.sfx('carDoor', {gain: 0.5, open: false, delay: 0.3}); }
        }
      },
    };
    g.anim = a;
    return true;
  }

  function changeSeat() {
    if (!me || g.anim) return false;
    const c = cars[me.i], was = me.seat;
    const r = R.act('vehicle_seat', {});
    if (!r.ok || r.seat === was) { if (r.ok) R.toast('Свободных мест нет'); return true; }
    const from = g.pose.eye.slice(), fromQ = qmul(g.pose.q ?? [1, 0, 0, 0], qYawPitch(g.head.yaw, g.head.pitch));
    if (gunner(c, was)) R.squads?.onGunner?.(false, c);
    me.seat = r.seat;
    const gun = gunner(c, r.seat), to = seatEye(c, r.seat), pitch = gun ? c.turret[1] : (c.m.seats[r.seat]?.look ?? -6) * D2R, yaw = gun ? c.turret[0] : 0;
    const toQ = qYawPitch(yaw, pitch), low = Math.min(from[1], to[1]) - 0.18;
    g.pose = null;
    let t = 0;
    const a = {kind: 'ride', eye: from, q: fromQ, step(dt) {
      t += dt;
      const k = clamp(t / 0.9, 0, 1), s = smooth(k);
      a.eye = from.map((v, i) => lerp(v, to[i], s));
      a.eye[1] = lerp(lerp(from[1], low, Math.min(1, s * 2)), lerp(low, to[1], Math.max(0, s * 2 - 1)), s);
      a.q = slerp(fromQ, toQ, s);
      if (k >= 1) {
        g.anim = null; g.head = {yaw, pitch}; calm(); setPose(c, me.seat);
        c.m.dash.wake(sees(c, me.seat));
        if (gun) R.squads?.onGunner?.(true, c);
      }
    }};
    g.anim = a;
    R.sfx('seat', {gain: 0.4});
    return true;
  }

  /** Out of the ride with no way of the eyes (the debugger, a death, an arrest). */
  function drop() {
    if (!me) return;
    const c = cars[me.i];
    if (gunner(c, me.seat)) R.squads?.onGunner?.(false, c);
    c.m.dash.wake(false);
    driver.stop();
    me = null; calm(); g.rideSpeed = 0;
    if (g.pose?.kind === 'ride') g.pose = null;
    if (g.anim?.kind === 'ride') g.anim = null;
    if (R.st.vehicles?.some((v) => v.player != null)) JSON.parse(core.act(JSON.stringify({kind: 'vehicle_leave', force: true, actor_pos: game.eyeWorld()})));
    R.refresh();
  }
  /** The debugger's start: in the seat at once. */
  function jumpInto(id, seat = 0) {
    drop();
    R.refresh(); read(); slowLook(); // a spare that has just become this one is drawn anew before anybody sits in it
    const c = byId(id);
    if (!c) throw new Error(`нет машины ${id}`);
    const door = toSys(c, [c.def.seats[seat].exit[0], 1.2, c.def.seats[seat].exit[2]]);
    const r = JSON.parse(core.act(JSON.stringify({kind: 'vehicle_enter', car: id, seat, force: true, actor_pos: door})));
    if (!r.ok) throw new Error(`${id}: ${r.reason}`);
    read(); R.refresh();
    g.seated = false; g.anim = null;
    setFrame(c);
    g.frame = frame;
    me = {i: c.idx, id, seat, t0: g.t};
    calm();
    const gun = gunner(c, seat);
    g.head = gun ? {yaw: c.turret[0], pitch: c.turret[1]} : {yaw: 0, pitch: (c.m.seats[seat]?.look ?? -6) * D2R};
    setPose(c, seat);
    c.m.dash.wake(sees(c, seat));
    if (gun) R.squads?.onGunner?.(true, c);
    return {frame: 'car', pos: g.pose.eye.slice(), seated: false, car: id};
  }

  // ---- the driver's input
  const driver = createDriver(R, {cars, byId, defs});
  const input = new Float64Array(8);
  function before(dt) {
    input.fill(0);
    const c = me && cars[me.i];
    if (c && g.pose?.kind === 'ride') {
      const k = g.keys, quiet = !!g.menuOpen;
      const ax = (a, b) => (quiet ? 0 : (k.has(a) ? 1 : 0) - (k.has(b) ? 1 : 0));
      const auto = driver.tick(dt, c, me.seat);
      if (auto) input.set(auto);
      else if (me.seat === 0) {
        input[0] = ax('KeyW', 'KeyS'); input[1] = ax('KeyD', 'KeyA');
        input[3] = !quiet && (k.has('ShiftLeft') || k.has('ShiftRight')) ? 1 : 0;
        if (input[0]) me.park = false; // the parking brake lets go when one drives off
        input[6] = me.park || (!quiet && k.has('Space')) ? 1 : 0;
      } else input[6] = 0;
      if (gunner(c, me.seat)) {
        input[4] = g.head.yaw; input[5] = g.head.pitch;
        input[7] = !quiet && !g.awaitClick && !R.game.wristOpen && k.has('Mouse0') ? 1 : 0;
      }
    } else if (c) input[6] = 1; // getting in or out: the brake holds
    core.drive(input);
  }

  /** After the core's step: where everything is now, the ride with it. */
  function moved(dt = 1 / 60) {
    read();
    if (!me) return;
    const c = cars[me.i], q0 = frame.q;
    setFrame(c);
    if (g.pose?.kind === 'ride') { stepNeck(c, dt); setPose(c, me.seat); }
    // How fast the eyes may go: the vehicle's speed and its turn.
    const dq = qmul(qconj(q0), c.q), ang = 2 * Math.acos(clamp(Math.abs(dq[0]), 0, 1)) / Math.max(dt, 1e-3);
    g.rideSpeed = len(c.vel) + Math.min(12, ang) * (len(seatEye(c, me.seat)) + 0.2);
    g.fovAdd = neck.fov;
  }

  // ---- drawing
  function wheels(c) {
    const W = c.m.wheels, n = W.length, r = c.def.radius, t = c.travel;
    for (let i = 0; i < n; i++) {
      const w = W[i], x = i < 2 ? t[i] : t[2 + (i % 2)];
      w.pivot.position.y = r + x;
      if (i < 2) w.pivot.rotation.y = c.steer;
      w.spin.rotation.x = -(c.turn % (Math.PI * 2));
    }
  }
  function doors(c, dt) {
    for (const d of c.m.doors) {
      const w = c.want[d.id] ?? 0, k = c.door[d.id] ?? 0;
      if (w === k) continue;
      const v = d.id === 'ramp' || d.id.startsWith('side') || d.id === 'gate' ? 1.1 : 2.9;
      c.door[d.id] = w > k ? Math.min(w, k + v * dt) : Math.max(w, k - v * dt);
      d.set(c.door[d.id]);
    }
  }
  function slowLook() {
    for (const s of R.st.vehicles ?? []) {
      const c = cars[s.idx];
      if (!c) continue;
      c.owner = s.owner; c.name = s.name;
      if (c.livery !== s.livery || c.kind !== s.kind) {
        // A spare that came back as something else.
        second.free(c); c.m.dispose(); idx.delete(c.id);
        const n = grow(s.idx, s); Object.assign(n, {pos: c.pos, q: c.q, flags: c.flags});
        continue;
      }
      const key = `${s.hull}|${s.wreck}|${Object.values(s.parts).join()}`;
      if (key !== c.look) { c.look = key; c.m.damage(s.wreck ? 1 : Math.min(0.99, 1 - s.hull / s.hull_max), s.parts); }
      if (s.kind === 'truck' && s.livery === 'water') c.m.fill((s.cells ?? []).filter((x, i) => x ?? s.load?.[i]).length / 6);
    }
  }
  const limitOf = (c) => { const r = R.roads.here; return c && r && r.edge < 1 ? (r.road.class === 'main' ? 20 : r.road.class === 'side' ? 15 : 9) : 0; };
  function dash(c, dt) {
    void dt;
    const s = st(c.id);
    if (!s) return;
    const [, up, south] = R.geo.axes(s.x, s.z), f = qrot(c.q, [0, 0, -1]), r = qrot(c.q, [1, 0, 0]);
    const east = R.geo.axes(s.x, s.z)[0];
    const heading = Math.atan2(dot(f, east), -dot(f, south)) / D2R;
    const here = R.roads.here;
    const P = s.parts ?? {}, warn = [], ill = [], codes = R.data.diag?.codes ?? {}, gone = R.st.diag?.cleared?.[c.id];
    if (s.energy <= 0) warn.push('Батарея пуста'); else if (s.energy < 12) warn.push('Заряд на исходе');
    if (s.hull / s.hull_max < 0.35) warn.push('Корпус повреждён');
    for (const [k, n] of [['cooler', 'Охлаждение: неисправность'], ['motor', 'Мотор: неисправность'], ['battery', 'Батарея: неисправность'], ['computer', 'Компьютер: неисправность'], ['steer', 'Руль: неисправность'], ['gun', 'Привод башни: неисправность']]) {
      if ((P[k] ?? 100) >= 25) continue;
      // A machine gives the code that its laptop shows, and what to do about it (region/diag.mjs).
      if (codes[k]) ill.push(codes[k]); else warn.push(n);
    }
    if (codes.wheel && Object.entries(P).some(([k, v]) => k.startsWith('wheel') && v < 25)) ill.push(codes.wheel);
    warn.push(...ill.map((q) => `${q.code} · ${q.sign}`));
    if (ill.length) warn.push(ill.length > 1 ? ill[0].drive : `${ill[0].code} · ${ill[0].drive}`);
    // What it cannot do now, whatever the reason: a unit is out, the current is off (region/vehicle/able.rs).
    if (s.dead) warn.unshift(`Не едет: ${{battery: 'нет тока', motor: 'нет тяги', steer: 'нет руля', wheel: 'два колеса без тяги'}[s.dead] ?? s.dead}`);
    else if (has(c, FLAG.hot)) warn.unshift((s.temp ?? 0) >= 99 || c.wasHot ? 'Перегрев: тяга снижена, дайте остыть' : 'Мотор греется: сбавьте ход');
    c.wasHot = has(c, FLAG.hot) && ((s.temp ?? 0) >= 99 || c.wasHot);
    if (R.vehicles_warn) warn.push(...R.vehicles_warn(c, s));
    const good = gone ? `${gone.code} снят · ${gone.name}: норма` : '', note = R.cabin?.note(c) ?? '';
    const goods = data.goods, items = R.W.st.items ?? [];
    const cargo = (s.cells ?? []).map((x, i) => { const id = x ?? s.load?.[i]; if (!id) return null; const it = items.find((y) => y.id === id); return goods[it?.good ?? id]?.color ?? '#e8752a'; });
    const guide = R.game.g.devices.wrist.guide?.() ?? null;
    const hot = R.cabin?.hot(c) ?? null, mk = second.mark, mine = R.geo.xz(c.pos);
    second.step(c, s, me.seat, hot);
    c.m.dash.draw(c.told = {
      speed: c.v, limit: limitOf(c), energy: s.energy, hull: 100 * s.hull / s.hull_max, parts: P,
      throttle: Math.abs(input[0]), brake: input[0] < 0 && c.v > 0.8 ? 1 : input[2], reverse: c.v < -0.3, handbrake: input[6] > 0.5, lights: has(c, FLAG.lights), engine: has(c, FLAG.engine),
      pitch: Math.asin(clamp(dot(f, up), -1, 1)), roll: Math.asin(clamp(dot(r, up), -1, 1)), heading,
      road: here && here.edge < 2 ? here.road.name : has(c, FLAG.road) ? yard(s) : '', cargo, cargo_t: (s.load_g ?? 0) / 1e6, temp: 36 + 0.86 * (s.temp ?? 0) + Math.abs(c.v) * 0.25, dark: has(c, FLAG.dark), hand: has(c, FLAG.hand),
      dest: guide ? {name: guide.name, dist: guide.dist, turn: bearing(c, guide, s), next: guide.turn} : null,
      map: c.def.turret ? null : {...nav.state(c, s, guide), mark: mk && mk.x !== null ? {x: mk.x, z: mk.z} : null}, // a gun's glass and heat keep that place
      turret: c.def.turret ? {heat: s.heat ?? 0, target: R.squads?.aimAt?.(c) ?? null} : null, warn, good, note, t: g.t, page: R.cabin?.page(c, P) ?? null, hot,
      range: c.def.km ? Math.round((s.energy ?? 0) / 100 * c.def.km) : null,
      mark: mk && {...mk, age: Math.floor(g.t - mk.t), dist: mk.x === null ? mk.dist : Math.hypot(mk.x - mine[0], mk.z - mine[1])},
    });
  }
  const nav = createNav(R), second = createSecond(R);
  const yard = (s) => { let b = null, bd = 260; for (const n of data.nodes) { const d = Math.hypot(n.pos[0] - s.x, n.pos[1] - s.z); if (d < bd) { bd = d; b = n; } } return b ? `Двор: ${b.short ?? b.name}` : ''; };
  /** Where to turn, degrees from the nose (+ right): the next bend when it is near, else the target's way. */
  function bearing(c, guide, s) {
    const t = guide.turn ?? {};
    if (t.dir === 'left' || t.dir === 'right') return t.in < 160 ? clamp((t.angle ?? 0) / D2R, -150, 150) : 0;
    if (t.dir === 'arrive' && guide.at) { const f = qrot(c.q, [0, 0, -1]), [e, , so] = R.geo.axes(s.x, s.z), a = Math.atan2(guide.at[0] - s.x, -(guide.at[1] - s.z)), b = Math.atan2(dot(f, e), -dot(f, so)); let d = (a - b) / D2R; while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
    return 0;
  }

  // His own hands on the yoke or on the gun (cars/arms.mjs).
  const seatHands = createSeatHands(() => R.hands?.rig, () => R.devices?.wrist?.open);
  // Whose wheel is taken by one of the core's people, whom squads/people.mjs draws.
  const manned = new Set();

  // The goods that a truck of the network carries are no things of the player's: all of them in a few draws (net/crates.mjs).
  const crates = containers(data.goods, 72, 'truck-loads', {shaded: true});
  view.scene.add(crates.group);
  const M4 = new THREE.Matrix4(), One = new THREE.Vector3(1, 1, 1), Pv = new THREE.Vector3();
  function drawLoads(eye) {
    crates.begin();
    for (const s of R.st.vehicles ?? []) {
      const c = cars[s.idx];
      if (!c || !s.load?.some(Boolean) || has(c, FLAG.hidden) || c.d > 1500 || (s.kind === 'truck' && s.livery === 'water')) continue;
      s.load.forEach((good, i) => {
        if (!good || s.cells?.[i]) return;
        crates.add(M4.compose(Pv.set(...sub(toSys(c, c.def.cells[i]), eye)), tq(c.q), One), good, c.d > FAR, c.d <= FAR, c.d < 45);
      });
    }
    crates.end();
  }

  function dust(c, dt) {
    if (c.d > 260 || has(c, FLAG.air) || has(c, FLAG.hidden)) return;
    const v = Math.abs(c.v), slip = has(c, FLAG.slip), road = has(c, FLAG.road);
    if (v > 1.4 || slip) {
      const rate = (road ? 5 : 34) * clamp(v / 11, 0.1, 1.6) * (slip ? 2 : 1) * (c.d > 90 ? 0.5 : 1);
      c.dustT += rate * dt;
      const back = qrot(c.q, [0, 0, 1]), up = qrot(c.q, [0, 1, 0]), dir = Math.sign(c.v || 1);
      while (c.dustT > 1) {
        c.dustT -= 1;
        const a = c.m.anchors.dust, p = a[(Math.random() * a.length) | 0];
        const k = road ? 0.45 : 1;
        R.dust.emit({p: toSys(c, p), v: add(add(c.vel.map((x) => x * 0.45), back.map((x) => x * dir * v * 0.12)), up.map((x) => x * (0.35 + v * 0.10) * k)), spread: 0.25 + v * 0.035, size: (road ? 0.16 : 0.3) + v * 0.012, life: 0.9 + v * 0.07});
      }
    }
    // It boils: steam where the cooler sits.
    if (has(c, FLAG.hot) && !has(c, FLAG.wreck) && c.d < 160) {
      c.steamT = (c.steamT ?? 0) + dt * 9;
      const at = self.partPoint(c.id, 'cooler')?.pos ?? toSys(c, c.m.anchors.smoke);
      while (c.steamT > 1) { c.steamT -= 1; const up = qrot(c.q, [0, 1, 0]); R.dust.emit({p: at, v: add(c.vel.map((x) => x * 0.7), up.map((x) => x * 1.3)), spread: 0.35, size: 0.2, life: 1.5, kind: 'steam'}); }
    }
    const hurt = 1 - c.hull;
    if (hurt > 0.55 || has(c, FLAG.wreck)) {
      c.smokeT = (c.smokeT ?? 0) + dt * (has(c, FLAG.wreck) ? 9 : 16 * (hurt - 0.45));
      while (c.smokeT > 1) { c.smokeT -= 1; const up = qrot(c.q, [0, 1, 0]); R.dust.emit({p: toSys(c, c.m.anchors.smoke), v: add(c.vel.map((x) => x * 0.8), up.map((x) => x * 1.5)), spread: 0.3, size: 0.42, life: 2.4, kind: 'smoke'}); }
    }
  }

  function draw(eye, camQ, dt) {
    manned.clear();
    for (const p of R.squads?.people?.list ?? []) if (p.car >= 0 && p.seat === 0) manned.add(p.car);
    for (const c of cars) {
      if (!c) continue;
      const rel = sub(c.pos, eye);
      c.d = len(rel);
      const on = !has(c, FLAG.hidden) && c.d < SHOW;
      if (on !== !!c.m.group.parent) { if (on) view.scene.add(c.m.group); else c.m.group.removeFromParent(); }
      if (!on) continue;
      c.m.group.position.set(rel[0], rel[1], rel[2]);
      c.m.group.quaternion.set(c.q[1], c.q[2], c.q[3], c.q[0]);
      c.m.lod(me?.i === c.idx ? 0 : c.d);
      if (c.d < 400) wheels(c);
      doors(c, dt);
      if (c.m.turret) { c.m.turret.yaw.rotation.y = c.turret[0]; c.m.turret.pitch.rotation.x = c.turret[1]; }
      const auto = c.auto = !!st(c.id)?.auto, s = auto && !has(c, FLAG.dark) && !st(c.id)?.dead; // its own battery is out: no light, no sound
      const wreck = has(c, FLAG.wreck);
      c.m.lamps.head(has(c, FLAG.lights) && !wreck); c.m.lamps.tail((has(c, FLAG.lights) || has(c, FLAG.engine)) && !wreck);
      c.m.lamps.brake(has(c, FLAG.braking) && (has(c, FLAG.engine) || s) && !wreck);
      const back = c.v < -0.3 && (has(c, FLAG.engine) || s) && !wreck;
      c.m.lamps.reverse(back);
      if (back && (c.kind === 'truck' || c.kind === 'apc') && c.d < 70 && (g.t >= (c.beeps ?? 0) || c.beeps > g.t + 2)) {
        c.beeps = g.t + 0.95; const own = me?.i === c.idx; R.sfx('carBack', own ? {gain: 0.16, own} : {gain: 0.34, at: c.pos});
      }
      c.m.lamps.beacon((has(c, FLAG.siren) || (s && c.kind === 'truck')) && !has(c, FLAG.dark) && !wreck);
      c.m.engine((has(c, FLAG.engine) || s) && !wreck);
      // At the wheel: the player's own legs, or a driver.
      c.m.crew?.(me?.i === c.idx && me.seat === 0 ? (g.anim ? 0 : 2) : c.driver === 1 && !manned.has(c.idx) ? 1 : 0);
    }
    if (me && !g.anim) dash(cars[me.i], dt);
    second.rest(me ? cars[me.i] : null, (c) => !!st(c.id)?.wreck);
    const sat = me && !g.anim ? cars[me.i] : null;
    seatHands.hold(sat?.m.grips?.[sat.def.seats[me.seat].id] ?? null, dt);
    drawLoads(eye);
    R.dust.draw(eye);
  }

  let slowT = -1;
  function step(dt) {
    if (g.t - slowT > 0.2 || g.t < slowT) { slowT = g.t; slowLook(); }
    door = doorAt(); // the machines of a vehicle hang beside its doors: the nearer one has the dot (diag/module.mjs)
    const lies = R.hands?.focus; // what lies at the foot of the door and is nearer to the dot is taken first
    if (door && lies?.kind === 'thing' && lies.e?.where === 'world' && lies.score < door.score) door = null;
    // Not only when it is drawn: what is near stops the body.
    const eye = game.eyeWorld();
    for (const c of cars) if (c) c.d = dist(c.pos, eye);
    // The core took the person out (a death, an arrest): the page follows.
    if (me && !g.anim && R.st.vehicles && !R.st.vehicles.some((v) => v.idx === me.i && v.player != null) && g.t - me.t0 > 0.5) {
      const c = cars[me.i], feet = toSys(c, c.def.seats[me.seat].exit);
      drop();
      if (g.frame === frame) { const f = R.ground.want(feet) ?? R.ground.lay(feet); g.frame = f; g.body.pos = f.toLocal(feet); g.body.pos[1] = Math.max(g.body.pos[1], f.ground?.(g.body.pos[0], g.body.pos[2]) ?? g.body.pos[1]) + 0.02; g.body.vel = [0, 0, 0]; }
    }
    for (const c of cars) if (c?.shuts && (g.t > c.shuts[1] || g.t < c.shuts[1] - 9)) { c.want[c.shuts[0]] = 0; c.shuts = null; }
    for (const c of cars) if (c && c.d < 260) dust(c, dt);
    R.dust.step(dt);
  }

  // ---- the body walks round them
  R.ground.addColliders((x0, z0, x1, z1, f) => {
    let out = null;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.hypot(x1 - x0, z1 - z0) / 2 + 6;
    for (const c of cars) {
      if (!c || has(c, FLAG.hidden) || c.d > 120 || me?.i === c.idx) continue;
      const o = f.toLocal(c.pos);
      if (Math.abs(o[0] - cx) > r || Math.abs(o[2] - cz) > r) continue;
      const q = qmul(qconj(f.q), c.q), fw = qrot(q, [0, 0, -1]), yaw = Math.atan2(-fw[0], -fw[2]), cos = Math.cos(yaw), sin = Math.sin(yaw);
      for (const b of c.m.colliders) {
        if (b.kind === 'cell') continue; // the crate in it has its own box
        const m = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2], p = add(o, qrot(q, m)), hy = (b.max[1] - b.min[1]) / 2;
        (out ??= []).push({type: 'obb', x: p[0], z: p[2], hx: (b.max[0] - b.min[0]) / 2, hz: (b.max[2] - b.min[2]) / 2, cos, sin, y0: p[1] - hy, y1: p[1] + hy, id: `car:${c.id}`});
      }
    }
    return out;
  });

  // ---- keys and words
  function press(code) {
    if (me) {
      if (g.anim) return true;
      const c = cars[me.i];
      if (code === 'KeyY') { leave(); return true; }
      if (code === 'KeyV') { changeSeat(); return true; }
      if (code === 'KeyH' && me.seat === 0) { R.act('vehicle_horn', {}, null, 9, {quiet: true}); return true; }
      if (code === 'KeyL' && me.seat === 0) { const r = R.act('vehicle_lights', {}, null, 9, {quiet: true}); R.sfx('ui', {kind: 'select', gain: 0.4}); if (r.ok && r.on) c.lit = true; return true; }
      if (code === 'KeyR' && me.seat === 0) { const r = R.act('vehicle_engine', {}); if (r.ok) R.sfx(r.on ? 'carStart' : 'carStop', {gain: 0.5}); return true; }
      return false;
    }
    if (code !== 'KeyE') return false;
    const h = doorAt();
    if (!h || R.diag?.nearer?.(h)) return false;
    if (R.hands?.full) { R.toast('Руки заняты', 'X — поставить, или в кузов'); return true; }
    if (driven(h) && !R.squads?.mates(h.c.id)) {
      const c = h.c, at = game.eyeWorld();
      return R.hold(`oust:${c.id}`, R.law?.armed ? 0.35 : 0.9, () => {
        const r = R.act('vehicle_oust', {car: c.id, armed: !!R.law?.armed}, at, 3);
        if (!r.ok) return;
        const d = doorOf(c, h.seat); if (d) c.want[d] = 1;
        R.sfx('carDoor', {gain: 0.6, at: c.pos}); R.refresh(); if (d) c.shuts = [d, g.t + 2.6];
      }, {tap: () => R.toast('За рулём водитель', 'держите E, чтобы выгнать'), keep: () => { const n = doorAt(); return n?.c === c && n.seat === h.seat; }});
    }
    enter(h.c, h.seat);
    return true;
  }
  /** Somebody of the world sits at this wheel; one with a weapon does not get out. */
  const driven = (h) => h.c.def.seats[h.seat].id === 'driver' && h.c.driver === 1 && !has(h.c, FLAG.wreck);
  const armedCrew = (c, s) => ['garrison', 'raiders', 'prison'].includes(s?.owner) || manned.has(c.idx);
  function prompt() {
    if (me) {
      if (g.anim) return null;
      if (R.law?.locked) return R.law.lines();
      if (R.hands?.focus || R.hands?.held()) return null; // the hands say what they do in the cab
      const c = cars[me.i], left = g.t - me.t0;
      if (left < 12 && !driver.auto) {
        if (left > 7 && !gunner(c, me.seat) && sees(c, me.seat)) return ['В кабине: посмотрите и E', c.kind === 'rover' ? 'кейс, бутылка, оружие под потолком, экраны, тумблеры' : 'кейс, экраны, тумблеры'];
        if (me.seat === 0) return ['W S — ход · A D — руль · Пробел — тормоз', 'Y — выйти · V — пересесть · L — фары · H — гудок'];
        if (gunner(c, me.seat)) return ['Мышь — навести · левая кнопка — огонь', 'Y — выйти · V — пересесть'];
        return ['Y — выйти · V — пересесть', ''];
      }
      return null;
    }
    const h = doorAt();
    if (!h || R.diag?.nearer?.(h)) return null;
    const s = st(h.c.id), seat = h.c.def.seats[h.seat], mine = s?.rented || s?.owner === 'player';
    if (!s || s.wreck) return [`${h.c.def.name}: разбит`, ''];
    // The convoy's soldier makes room for the player, nobody else does.
    const mate = s.seats[h.seat] && R.squads?.mates(h.c.id) ? s.seats[h.seat] : '';
    if (!mate && driven(h)) return armedCrew(h.c, s) ? ['За рулём вооружённый', 'из кабины он не выйдет'] : Math.abs(h.c.v) > 1 ? [`${h.c.def.short}: за рулём водитель`, 'дождитесь, пока остановится'] : ['E держать — выгнать водителя', R.law?.armed ? 'под оружием выйдет сразу · это угроза, он расскажет' : 'вытащить руками · это нападение, он вызовет патруль'];
    if (s.seats[h.seat] && !mate) return [`${h.c.def.short}: место занято`, ''];
    // The car that brought a prisoner is shut: nothing to offer.
    if (s.locked && !mine && R.st.law?.status === 'prison' && s.owner !== 'prison') return null;
    if (s.locked && !mine) return [`${h.c.def.name}: заперт`, s.id === R.st.helper?.car && R.st.helper.step === 'take' ? 'ключ у механика, она рядом' : s.owner === 'garage' ? 'аренда — у стойки гаража' : s.owner === 'prison' ? 'откроет пропуск караула' : 'чужая машина'];
    // A truck that broke down (region/calls.rs): its driver stands by it.
    if (seat.id === 'driver' && (R.st.calls?.men ?? []).some((m) => m.car === h.c.id && m.status !== 'out')) return [`${h.c.def.name}: не заводится`, 'водитель рядом, ждёт починки'];
    // Another's wheel: the crime is named before it is done (law.rs, `car_theft`).
    if (seat.id === 'driver' && !mine && !['player', 'raiders', ''].includes(s.owner ?? '')) return [`E — угнать чужой ${{rover: 'вездеход', truck: 'грузовик', apc: 'броневик', buggy: 'багги'}[h.c.kind] ?? 'вездеход'}`, ['prison', 'escaped'].includes(R.st.law?.status) ? 'караул услышит мотор' : 'увидят — патруль и срок на каторге «Тишина»'];
    return [`E — ${seatName[seat.id] ?? 'сесть'}`, mate ? `${mate} уступит место` : `${h.c.def.name} · заряд ${Math.round(s.energy)} %`];
  }

  // ---- what happened, and how it sounds
  function fact(f) {
    if (f.kind === 'vehicle_hit') {
      const c = byId(f.vehicle);
      if (!c) return;
      const at = f.at ?? c.pos, k = clamp((f.damage ?? 5) / 30, 0.15, 1);
      const shot = !!f.by && !['удар', 'жёсткое приземление'].includes(f.by);
      R.sfx(shot ? 'carHit' : 'carBump', {gain: 0.35 + 0.5 * k, at});
      R.dust.emit({p: at, v: [0, 0, 0], n: Math.round(4 + 12 * k), spread: 1.6 + 2 * k, size: 0.05, life: 0.7, kind: 'spark'});
      if (me?.i === c.idx) { neck.v[0] += (Math.random() - 0.5) * 2 * k; neck.v[1] += 0.9 * k; neck.v[2] += (Math.random() - 0.5) * 2 * k; }
    } else if (f.kind === 'vehicle_wreck') {
      const c = byId(f.vehicle), at = c?.pos ?? f.at;
      if (!at) return;
      R.sfx('carWreck', {gain: 1, at});
      const up = norm(sub(at, [0, 60_000_000, 0]));
      R.dust.emit({p: mad(at, up, 1), v: up.map((x) => x * 4), n: 70, spread: 5, size: 0.09, life: 2.6, kind: 'spark'});
      R.dust.emit({p: mad(at, up, 1), v: up.map((x) => x * 3), n: 60, spread: 3, size: 0.9, life: 3.2, kind: 'smoke'});
      R.dust.emit({p: at, v: up.map((x) => x * 2), n: 60, spread: 4, size: 0.6, life: 2.6});
    } else if (f.kind === 'horn') { const c = byId(f.vehicle); if (c) R.sfx('horn', {gain: me?.i === c.idx ? 0.5 : 0.8, at: me?.i === c.idx ? null : c.pos, big: c.kind === 'truck' || c.kind === 'apc'}); }
  }
  function voices(T, ear) {
    const near = cars.filter((c) => c && !has(c, FLAG.hidden) && c.idx !== me?.i && c.d < 420 && (has(c, FLAG.engine) || c.auto)).sort((a, b) => a.d - b.d).slice(0, 2);
    const voice = (key, c, mine) => {
      const v = Math.abs(c.v), load = mine ? Math.max(Math.abs(input[0]), input[3] ? 1.2 : 0) : clamp(v / 14, 0.15, 0.8);
      const big = c.kind === 'truck' || c.kind === 'apc';
      const k = mine ? 1 : ear.fall(c.d, 7, 420, 1.25), pos = mine ? null : ear.toEar(c.pos), pit = mine ? 1 : ear.doppler('car:' + c.idx, c.d, ear.dt);
      if (k < 0.003) return;
      T[key] = {gain: (mine ? 0.11 : 0.3) * k * (0.4 + 0.6 * clamp(v / 12, 0, 1) + 0.35 * load), rpm: clamp(v / (c.def.road || 25), 0, 1.3), load, big: big ? 1 : 0, pitch: pit, lp: mine ? 1500 : 4200, ...(pos ? {pos} : {}), d: +c.d.toFixed(1)};
      if (v > 0.6 && !has(c, FLAG.air)) T[key + '_roll'] = {gain: (mine ? 0.15 : 0.22) * k * clamp(v / 16, 0, 1.1) * (has(c, FLAG.road) ? 0.55 : 1) * (has(c, FLAG.slip) ? 1.5 : 1), rough: has(c, FLAG.road) ? 0 : 1, speed: v, lp: mine ? 900 : 2600, ...(pos ? {pos} : {})};
    };
    if (me && has(cars[me.i], FLAG.engine)) voice('mot', cars[me.i], true);
    near.forEach((c, i) => voice(i ? 'mot_c' : 'mot_b', c, false));
  }

  // ---- the garage's desk
  R.screen('garage', {
    title: 'Гараж «Купол»',
    build(ui, t) {
      const list = (R.st.vehicles ?? []).filter((v) => v.owner === 'garage'), at = R.geo.xz(g.frames[t.place].toSys(t.pos));
      ui.text('Аренда на сутки. Верните машину к любому узлу.', 34, 156, 34, ui.COL.dim, {weight: 500});
      ui.list('cars', 28, 184, ui.w - 56, ui.h - 214, list, 196, (v, x, y, w) => {
        const def = defs[v.kind], d = Math.hypot(v.x - at[0], v.z - at[1]), hurt = v.hull / v.hull_max, rent = R.law?.fair?.('kupol', def.rent) ?? def.rent;
        ui.rect(x, y + 6, w, 184, v.rented ? ui.COL.panel2 : ui.COL.panel, 10);
        if (v.rented) ui.rect(x, y + 14, 8, 168, ui.COL.orange, 3);
        ui.text(def.name + (v.livery === 'water' ? ' · водовоз' : ''), x + 30, y + 58, 44, ui.COL.text, {weight: 700, max: w - 460});
        ui.text(`${def.seats.length} места · ${def.cells.length ? `${def.cells.length} SCU` : 'без груза'} · до ${Math.round(def.road * 3.6)} км/ч`, x + 30, y + 104, 34, ui.COL.dim, {weight: 500});
        ui.text('Заряд', x + 30, y + 156, 32, ui.COL.dim); ui.bar(x + 130, y + 134, 190, 22, v.energy / 100, v.energy > 25 ? ui.COL.cyan : ui.COL.amber);
        ui.text('Корпус', x + 350, y + 156, 32, ui.COL.dim); ui.bar(x + 470, y + 134, 190, 22, hurt, hurt > 0.6 ? ui.COL.green : ui.COL.amber);
        const bx = x + w - 372;
        ui.text(d < 60 ? 'стоит у гаража' : `в ${(d / 1000).toFixed(1).replace('.', ',')} км`, bx + 356, y + 52, 34, ui.COL.dim, {align: 'right', weight: 500});
        if (v.wreck) ui.text('Разбит', bx + 356, y + 130, 44, ui.COL.red, {align: 'right', weight: 700});
        else ui.button({id: `rent:${v.id}`, x: bx, y: y + 78, w: 356, h: 92, text: v.rented ? 'Вернуть' : 'Взять', right: v.rented ? '' : `${rent} кр`, rightColor: R.wallet() >= rent ? ui.COL.green : ui.COL.red, size: 42, accent: !v.rented, disabled: !v.rented && R.wallet() < rent, hint: v.rented ? `Вернуть: ${def.short}` : `Взять: ${def.short}, ${rent} кр`,
          onPress: () => { const r = R.act('vehicle_rent', {car: v.id}, g.frames[t.place].toSys(t.pos), 2.8, {quiet: true}); if (r.ok) { R.sfx('ui', {kind: 'confirm', gain: 0.5}); R.screens.note(t, r.rented ? `${def.short} ваш: стоит ${d < 60 ? 'на площадке' : 'у своего узла'}, двери открыты` : 'Машина принята, спасибо', true); } return r; }});
      });
    },
  });

  const self = {
    cars, FLAG, byId, st, handle, seatEye, frame, enter, leave, changeSeat, drop, jumpInto, before, moved, step, draw, press, prompt, fact, voices,
    /** Every vehicle as the core has it at this moment: a start of the debugger has just made or moved one. */
    fresh() { R.refresh(); read(); slowLook(); },
    get gunning() { return !!me && gunner(cars[me.i], me.seat); },
    nav, second,
    park(on = null) { if (me && on !== null) me.park = !!on; return !!me?.park; },
    /** A vehicle as a frame for what stands on it. */
    asFrame(id) { const c = () => cars.find((q) => q?.id === id) ?? null, last = {pos: [0, 0, 0], q: [1, 0, 0, 0]}, at = () => { const k = c(); if (k?.pos) { last.pos = k.pos; last.q = k.q; } return last; }; return {get q() { return at().q; }, toSys: (p) => { const k = at(); return add(k.pos, qrot(k.q, p)); }, toLocal: (p) => { const k = at(); return qunrot(k.q, sub(p, k.pos)); }}; },
    /** The door under the dot, `score` as R.gaze counts it. */
    get doorAt() { return door; },
    get riding() { return me ? {...me, car: cars[me.i], kind: cars[me.i].kind} : null; },
    toSys(id, p) { const c = typeof id === 'string' ? byId(id) : id; return c ? toSys(c, p) : null; },
    cellPos(id, cell) { const c = byId(id); return c && c.def.cells[cell] ? toSys(c, c.def.cells[cell]) : null; },
    partPoint(id, part) { const c = byId(id), p = c?.m.parts[part]; return p ? {pos: toSys(c, p.center), normal: qrot(c.q, p.normal), local: p.center} : null; },
    door(id, door, k = 1) { const c = byId(id); if (c) c.want[door] = k; },
    /** Vehicles within `r` metres of a system point, the nearest first. */
    near(p, r = 8) { return cars.filter((c) => c && !has(c, FLAG.hidden) && dist(c.pos, p) < r).sort((a, b) => dist(a.pos, p) - dist(b.pos, p)); },
    /** A push to the head in the seat (a hit, a blast near), m/s in the vehicle's axes. */
    kick(v) { if (me) for (let i = 0; i < 3; i++) neck.v[i] += v[i]; },
    autoTo: (target, o) => driver.go(target, o), autoStop: () => driver.stop(),
    get auto() { return driver.auto; },
    input,
    jumps: [
      {id: 'car-rover', label: 'За рулём вездехода «Сурок» у гаража', group: 'roads', scenario: 'region', stage: 'rover', at: {car: 'v_rover1', seat: 0}},
      {id: 'car-truck', label: 'За рулём водовоза «Вол» у гаража', group: 'roads', scenario: 'region', stage: 'truck', at: {car: 'v_truck1', seat: 0}},
      {id: 'car-apc', label: 'За рулём броневика «Рысь» на Кордоне', group: 'roads', scenario: 'region', stage: 'apc', at: {car: 'v_apc1', seat: 0}},
      {id: 'car-gun', label: 'У орудия броневика «Рысь»', group: 'roads', scenario: 'region', stage: 'apc', at: {car: 'v_apc1', seat: 1}},
      {id: 'garage', label: 'Гараж: стойка аренды', group: 'roads', at: {place: 'garage', terminal: 'garage_desk'}},
    ],
  };
  return self;
}
