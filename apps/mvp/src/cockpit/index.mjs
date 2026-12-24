// The cockpit's half of the page (gameplay, 2026-12-23): instruments,
// controls and the ship's answers. The world is the core's (ADR 0001); every
// interface here is a device in the ship (BODY-3). The hull and the
// cockpit's shape are ship.mjs.
//
//   hud.mjs       the main flight display on a combiner glass (vector.mjs draws its strokes)
//   screens.mjs   which page each of the four screens shows; pages.mjs draws them
//   alerts.mjs    the warnings by priority
//   near.mjs      how close the walls are: marks on the glass, tones (the brake itself is the core's)
//   controls.mjs  stick, throttle, pedals, the head's sway
//   harm.mjs      what hits and broken parts do in the cockpit; dust under the ship
//   atc.mjs       the dispatcher: calls, the berth's lights
//   traffic.mjs   the shuttles beside the corridor, the berth's turrets
//   impacts.mjs   what shots do to the world (particles, marks, drone, noises)
//   geo.mjs       painted pieces gathered into one mesh
//
// Keys in the seat: 1 2 3 — a pip of power to the engines, the weapons, the
// systems; 4 — evenly; 5 6 7 8 — the next page of the left, top, right,
// bottom screen (or look with Z and click it); G — the landing help; U — the
// cockpit's power (during the start: at once); T — the dispatcher; the wheel —
// the speed limit.
import {createTraffic} from './traffic.mjs';
import {createImpacts} from './impacts.mjs';
import {createAlerts} from './alerts.mjs';
import {createHud} from './hud.mjs';
import {createScreens, ORDER} from './screens.mjs';
import {createControls} from './controls.mjs';
import {createHarm} from './harm.mjs';
import {createNear} from './near.mjs';
import {MODE, MOON_C, R_P, R_M} from '../game/frames.mjs';
import {sub, dot, norm, len, dist, qrot, qunrot, clamp, D2R} from '../game/math.mjs';

/** The start of the cockpit, shares of its time: each screen lights, then is ready. */
const BOOT = {left: [0.04, 0.42], top: [0.16, 0.56], right: [0.28, 0.7], bottom: [0.38, 0.8], hud: [0.74, 0.92]};
const START_S = 3.5;

export function createCockpit({core, game, view, devices, work}) {
  const g = game.g, W = work.W;
  /** What the instruments share: the display's light, the flight as the pilot feels it. */
  const C = {
    live: 1, flicker: 1, boot: 1, limit: 0, pipLit: -1, pipT: -9, traffic: null, alerts: null,
    flight: {up: null, height: null, vs: 0, v: [0, 0, 0], a: [0, 0, 0], tilt: 0, heading: 0, pad: null, padNear: null, nearName: null, nearD: 0},
    screenOn(name) {
      const S = game.ship;
      if (!S.powerOn) return name === 'left' ? 1 : 0; // the damage page lives on the battery
      const [a, b] = BOOT[name], k = C.boot;
      return k >= b ? 1 : k <= a ? 0 : (k - a) / (b - a) * 0.999;
    },
  };
  const traffic = C.traffic = createTraffic({core, game, view, work});
  const impacts = createImpacts({core, game, view, work});
  const sound = (kind, gain = 0.5, o = {}) => W.sfx?.('cockpit', {kind, gain, ...o});
  const near = C.near = createNear({game, C, sound});
  const alerts = C.alerts = createAlerts({W, game, C});
  const screens = createScreens({game, view, work, C});
  const hud = createHud({game, view, work, C});
  const controls = createControls({game, view, C});
  const harm = createHarm({game, view, work, C, screens, controls, impacts});
  C.onTouch = (sink) => { sound('touch', clamp(0.3 + sink * 0.13, 0.35, 0.95), {hard: clamp((sink - 0.4) / 3.6, 0, 1)}); harm.touch(sink); };
  const say = (r, name) => { if (!r.ok) { W.toast(name, r.reason, 3); sound('deny'); } return r; };
  const ship = (kind, extra) => W.act(kind, extra, null, 0, 'ship');

  // ---- keys
  /** Keys in the seat; true when one was taken. */
  function press(code) {
    if (devices.wrist.open && /^Digit/.test(code)) return false;
    const pip = {Digit1: 0, Digit2: 1, Digit3: 2}[code];
    if (pip != null) { ship('power_pip', {to: ['engines', 'weapons', 'systems'][pip]}); C.pipLit = pip; C.pipT = g.t; sound('pip', 0.4, {n: pip}); return true; }
    if (code === 'Digit4') { ship('power_balance', {}); C.pipT = g.t; sound('pip', 0.4, {n: 1}); return true; }
    const page = {Digit5: 'left', Digit6: 'top', Digit7: 'right', Digit8: 'bottom'}[code];
    if (page) return screens.next(page);
    if (code === 'KeyT') return api.port?.press() || askDispatcher(); // in the city's port T is the word to its hangars (hangars.mjs)
    if (code === 'KeyU') return power();
    // The gear carries the ship on the ground: it does not fold under the weight.
    if (code === 'KeyN' && game.ship.mode === MODE.landed) { W.toast('Шасси под нагрузкой', 'убираются только в воздухе', 3); sound('deny'); return true; }
    if (code === 'KeyG' && !work.mining.M.on) return help();
    if (code === 'Mouse0') return touchScreen();
    return false;
  }

  /** T: ask the dispatcher for the pad, or give it back. */
  function askDispatcher() {
    const a = W.st.atc;
    if (!a) return true;
    if (a.phase === 'warned') { W.toast('Вернитесь в коридор', 'заход отменяют внутри него', 3); sound('deny'); return true; }
    const held = a.phase === 'cleared' || a.phase === 'corridor';
    const r = ship(held ? 'atc_cancel' : 'atc_request', {});
    if (!r.ok) { W.toast('Диспетчер Д1: отказ', r.reason, 4); W.sfx?.('ui', {kind: 'deny', gain: 0.7}); }
    return true;
  }

  /** G: the landing help; it needs the gear out (the core's landing mode). */
  function help() {
    const on = !game.ship.assist;
    const r = say(ship('autoland', {on}), 'Помощь посадки');
    if (r.ok && on) { g.gearAuto = false; g.gearTarget = 1; sound('helpOn'); W.toast(`Помощь посадки: ${r.name || 'площадка'}`, 'коснитесь ручек — управление ваше', 4); }
    return true;
  }

  /** U: the cockpit's power; during the start — at once, the shield later. */
  let offByHand = false;
  function power() {
    const S = game.ship;
    if (S.start > 1) { ship('cockpit_power', {on: true, quick: true}); return true; }
    const on = S.start < 0;
    const r = say(ship('cockpit_power', {on, quick: on}), 'Кабина');
    if (r.ok) offByHand = !on;
    return true;
  }

  /** A look to the side (Z) and a click: the page of that screen turns. */
  function touchScreen() {
    if (!(g.keys.has('KeyZ') || g.keys.has('AltLeft'))) return false;
    const cp = Math.cos(g.head.pitch), d = [-Math.sin(g.head.yaw) * cp, Math.sin(g.head.pitch), -Math.cos(g.head.yaw) * cp];
    for (const name of ORDER) {
      const m = view.ship.screens[name].mesh, p = m.position, o = game.eyeLocal();
      const l = [p.x - o[0], p.y - o[1], p.z - o[2]], far = Math.hypot(...l), k = dot(d, l) / far;
      if (k < Math.cos(12 * D2R)) continue;
      // Left of its middle — the page before, right — the next.
      const x = [1, 0, 0], q = m.quaternion, side = qrot([q.w, q.x, q.y, q.z], x);
      const off = dot(sub(d.map((v) => v * far / k), l), side);
      screens.next(name, off < 0 ? -1 : 1);
      g.keys.delete('Mouse0');
      return true;
    }
    return false;
  }

  /** The wheel in flight: the speed limit, by round steps; true when taken. */
  function wheel(d) {
    const S = game.ship;
    if (!g.seated || g.qtMode || S.mode !== MODE.flight || C.boot < 1) return false;
    const top = Math.max(1, Math.round(S.limitFwd)), v = C.limit > 0 ? Math.min(C.limit, top) : top;
    const down = d > 0, x = down ? v - 0.01 : v;
    const s = x < 10 ? 1 : x < 50 ? 5 : x < 200 ? 10 : x < 500 ? 25 : 100;
    const to = down ? Math.max(1, (Math.ceil(v / s) - 1) * s) : (Math.floor(v / s) + 1) * s;
    C.limit = to >= top ? 0 : to;
    sound(C.limit ? 'tick' : 'tickFree', 0.3);
    return true;
  }

  // ---- the flight as the pilot feels it
  const F = C.flight, frames = Object.values(g.frames), ups = new Map(), last = {v: null, t: 0};
  const padsOf = new Map();
  for (const f of frames) {
    ups.set(f, qrot(f.q, [0, 1, 0]));
    padsOf.set(f, (f.data.pads ?? []).map((p) => ({...p, corners: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => f.toSys([p.center[0] + x * p.size[0] / 2, p.center[1], p.center[2] + z * p.size[1] / 2]))})));
  }
  function sense(dt) {
    const S = game.ship, travel = S.mode === MODE.travel;
    let near = null, bd = Infinity;
    for (const f of frames) { const d = dist(f.origin, S.pos); if (d < bd) { bd = d; near = f; } }
    const dP = len(S.pos) - R_P, dM = dist(S.pos, MOON_C) - R_M, moon = dM < dP, low = Math.min(dP, dM);
    F.up = bd < 8_000 ? ups.get(near) : low < 150_000 ? norm(moon ? sub(S.pos, MOON_C) : S.pos) : null;
    F.nearName = bd < 60_000 ? near.name : moon ? 'Луна' : 'Планета';
    F.nearD = bd < 60_000 ? bd : low;
    // The height: over the pad below, else over the ground.
    F.pad = null; F.padNear = null;
    const landed = S.mode === MODE.landed;
    let best = 95, over = null;
    if (bd < 8_000 && !travel) for (const f of frames) {
      const pads = padsOf.get(f);
      if (!pads.length || dist(f.origin, S.pos) > 3_000) continue;
      const l = f.toLocal(S.pos);
      for (const p of pads) {
        const h = Math.hypot(l[0] - p.center[0], l[2] - p.center[2]), y = l[1] - 3.5 - p.center[1];
        if (h >= best || y < -4 || y > 400) continue;
        best = h; over = y; F.padNear = p; F.up = ups.get(f);
        F.pad = Math.abs(l[0] - p.center[0]) < p.size[0] / 2 + 1 && Math.abs(l[2] - p.center[2]) < p.size[1] / 2 + 1 ? p.number : null;
      }
    }
    // …or over the roof that is right under the ship.
    F.height = landed ? 0 : S.over >= 0 || S.altitude < 100_000 ? Math.min(S.clear, S.free[3]) : S.free[3] < 60 ? S.free[3] : over;
    const v = qunrot(S.q, S.vel);
    F.v[0] = v[0]; F.v[1] = v[1]; F.v[2] = v[2];
    F.vs = F.up && !travel ? dot(S.vel, F.up) : 0;
    const fwd = qrot(S.q, [0, 0, -1]);
    F.tilt = F.up ? Math.acos(clamp(dot(qrot(S.q, [0, 1, 0]), F.up), -1, 1)) / D2R : 0;
    const h = bd < 8_000 ? near.dirToLocal(fwd) : fwd;
    F.heading = (Math.atan2(h[0], -h[2]) / D2R + 360) % 360;
    // The acceleration that the body feels, from the speed itself.
    if (dt > 0) {
      const a = last.v && !travel && !last.travel ? qunrot(S.q, sub(S.vel, last.v)).map((x) => x / dt) : [0, 0, 0];
      const k = 1 - Math.exp(-dt * 14);
      for (let i = 0; i < 3; i++) F.a[i] += (clamp(a[i], -60, 60) - F.a[i]) * k;
      last.v = S.vel.slice(); last.travel = travel;
    }
  }

  // ---- the start and the sleep of the cockpit
  let away = 0, wasBoot = 1, asked = -9;
  function wake(dt) {
    const S = game.ship, inSeat = g.seated || g.anim?.kind === 'sit';
    if (inSeat) {
      away = 0;
      if (S.start < 0 && S.powerOn && !offByHand && g.t - asked > 1) { asked = g.t; ship('cockpit_power', {on: true}); }
    } else {
      offByHand = false;
      away += dt;
      // Nobody in the seat of a landed ship: the screens go to sleep.
      if (away > 1.5 && S.mode === MODE.landed && S.start >= 0 && g.t - asked > 1) { asked = g.t; ship('cockpit_power', {on: false}); }
    }
    const total = W.st.systems?.quick ? 1 : START_S;
    C.boot = S.start < 0 ? 0 : S.start > 0 ? clamp(1 - S.start / total, 0, 1) : 1;
    if (C.boot > 0 && C.boot < 1 && inSeat) for (const n of [...ORDER, 'hud']) for (const [i, k] of BOOT[n].entries()) if (wasBoot < k && C.boot >= k) sound(i ? (n === 'hud' ? 'ready' : 'ok') : 'relay', 0.4);
    wasBoot = C.boot;
    const [a, b] = BOOT.hud;
    C.live = S.powerOn ? clamp((C.boot - a) / (b - a), 0, 1) : 0;
  }

  function step(dt) {
    wake(dt);
    sense(dt);
    if (g.t - C.pipT > 1.2 || g.t < C.pipT) C.pipLit = -1;
    if (g.seated) g.flight[8] = C.limit;
    for (const f of impacts.fresh) {
      const d = f.data ?? {};
      if (f.kind === 'autoland' && !d.on && g.seated) { sound('helpOff'); if (d.why !== 'посадка завершена') W.toast('Управление ваше', d.why === 'снята' ? 'помощь посадки снята' : d.why, 3); }
      if (f.kind === 'heat' && d.hot) sound('hot', 0.6);
    }
    impacts.fresh = [];
    near.step();
    screens.step(dt);
    harm.step(dt);
    alerts.step(dt);
    controls.step(dt);
  }
  function draw(eye, camQ, dt) {
    traffic.draw(eye, dt);
    impacts.draw(eye, dt);
    harm.draw(eye, dt);
    hud.draw();
  }
  const api = {press, wheel, step, draw, traffic, impacts, screens, hud, alerts, near, controls, harm, C, port: null};
  return api;
}
