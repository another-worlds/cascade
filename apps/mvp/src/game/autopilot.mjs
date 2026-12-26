// A simple autopilot for the route bot: it drives the same inputs a player
// does (walk keys and look on foot; the flight input array in the seat), with
// P/PD control. No warps: everything moves through the core and the body.
import {sub, add, norm, len, dot, qrot, qunrot, clamp, D2R, yawPitchOf, dist} from './math.mjs';
import {MODE} from './frames.mjs';
import {detour, leaning} from './detour.mjs';

export function createAutopilot(game) {
  const g = game.g;
  let task = null;
  const flight = new Float64Array(10);
  flight[7] = 1;

  /** Walk through points [{frame: id|'ship', p: [x, y?, z]}], {sys: a system point} or [x, z] in the current frame. */
  function walk(points, opts = {}) {
    const pts = points.map((p) => (Array.isArray(p) ? {frame: null, p: p.length === 2 ? [p[0], 0, p[1]] : p} : p));
    task = {kind: 'walk', pts, i: 0, run: !!opts.run, tol: opts.tol ?? 0.25, t: 0, timeout: opts.timeout ?? 180, done: false, stuck: 0, last: null, aside: [], tried: new Map()};
  }

  function targetLocal(pt) {
    const f = g.frame;
    if (pt.sys) return f.toLocal(pt.sys);
    if (!pt.frame || pt.frame === f.id) return pt.p;
    const src = pt.frame === 'ship' ? g.shipFrame : g.frames[pt.frame];
    return f.toLocal(src.toSys(pt.p));
  }

  /** Fly to a system point; opts: {speed, face: 'target'|[dir]|null, up, tol, stopSpeed, nav, limit}. */
  function fly(target, opts = {}) {
    task = {kind: 'fly', target, opts, t: 0, timeout: opts.timeout ?? 900, done: false};
  }
  /** Land on a pad: {place, pad}; heading along the place's −z. */
  function land(place, padId, opts = {}) {
    task = {kind: 'land', place, padId, opts, t: 0, timeout: opts.timeout ?? 300, done: false, phase: 'over'};
  }
  /** Hold attitude toward a direction (system) until aligned, or for `hold` seconds. */
  function point(dir, opts = {}) {
    task = {kind: 'point', dir, opts, t: 0, timeout: opts.timeout ?? 60, done: false, hold: opts.hold ?? 0, ok: 0};
  }
  /** Run a quantum jump to the selected destination: align, engage, keep the nose on target. */
  function quantum(destId, opts = {}) {
    const r = game.selectById(destId);
    task = {kind: 'qt', destId, opts, t: 0, timeout: opts.timeout ?? 120, done: false, engaged: false, sel: r, phase: 'align'};
  }
  function stop() { task = null; }

  // ---- attitude: rate commands toward a forward and an up (system)
  function attitude(fwd, up) {
    const S = game.ship;
    const f = norm(qunrot(S.q, fwd));
    // The pitch by the height of the aim: a turn to what lies behind is flat, not a loop.
    const pe = Math.atan2(f[1], Math.hypot(f[0], f[2]));
    const ye = Math.atan2(f[0], -f[2]);
    let re = 0;
    if (up) {
      const u = qunrot(S.q, up);
      re = Math.atan2(u[0], u[1]);
      // Do not fight a big pitch/yaw error with roll.
      if (Math.abs(pe) > 0.6 || Math.abs(ye) > 0.6) re *= 0.3;
    }
    const kp = 2.2;
    flight[3] = clamp(kp * pe / (60 * D2R), -1, 1);
    flight[4] = clamp(kp * ye / (60 * D2R), -1, 1);
    flight[5] = clamp(kp * re / (90 * D2R), -1, 1);
    return Math.max(Math.abs(pe), Math.abs(ye));
  }

  // ---- translation: a desired system velocity through the coupled hold
  function velocity(vWorld, boost) {
    const S = game.ship;
    const v = qunrot(S.q, vWorld);
    // The core's own limits (they fall near the ground, a pad and a station).
    const fwdMax = Math.max(1, boost ? (S.limitFwd > 220 ? S.limitFwd : 300) : Math.min(220, S.limitFwd));
    const other = Math.max(1, S.limitOther);
    flight[0] = clamp(v[0] / other, -1, 1);
    flight[1] = clamp(v[1] / other, -1, 1);
    // A ship on its pad has the limits of its last flight: it lifts off first.
    if (S.mode === MODE.landed && v[1] > 0.1) flight[1] = Math.max(flight[1], 0.2);
    flight[2] = clamp(v[2] < 0 ? v[2] / fwdMax : v[2] / other, -1, 1);
    flight[6] = boost ? 1 : 0;
    flight[8] = 0;
  }

  function approachVel(to, vmax, aBrake = 6, k = 0.9) {
    const S = game.ship;
    const d = sub(to, S.pos);
    const L = len(d);
    const v = Math.min(vmax, Math.sqrt(2 * aBrake * L), k * L);
    return L > 1e-6 ? d.map((x) => (x / L) * v) : [0, 0, 0];
  }

  function tick(dt) {
    if (!task || task.done) return null;
    task.t += dt;
    if (task.t > task.timeout) { task.done = true; task.failed = 'timeout'; return null; }
    const S = game.ship;
    if (task.kind === 'walk') {
      if (g.seated) { task.done = true; return null; }
      const goal = task.pts[task.i], pt = task.aside[0] ?? goal;
      if (!goal) { task.done = true; return {walk: {}}; }
      const tl = targetLocal(pt);
      const p = g.body.pos;
      const dx = tl[0] - p[0], dz = tl[2] - p[2];
      const dd = Math.hypot(dx, dz);
      if (dd < task.tol && task.aside.length) { task.aside.shift(); return {walk: {fwd: 0}}; }
      if (dd < task.tol) {
        task.i++;
        if (task.i >= task.pts.length) { task.done = true; return {walk: {}}; }
        return {walk: {fwd: 0.0}};
      }
      // Turn toward the point at a bounded rate (like the mouse), walk when facing it.
      const want = Math.atan2(-dx, -dz);
      let err = want - g.body.yaw;
      while (err > Math.PI) err -= 2 * Math.PI;
      while (err < -Math.PI) err += 2 * Math.PI;
      const turn = clamp(err, -6 * dt, 6 * dt);
      g.body.yaw += turn;
      g.body.pitch += (-0.12 - g.body.pitch) * Math.min(1, dt * 3);
      // Stuck detection.
      if (task.last && Math.hypot(p[0] - task.last[0], p[2] - task.last[2]) < 0.002 * (task.run ? 2 : 1)) task.stuck += dt; else task.stuck = 0;
      task.last = p.slice();
      if (g.waits) task.stuck = 0; // a chamber takes its time (region/locks.mjs)
      if (task.stuck > 0.6) { // a vehicle on the way: round it
        const way = detour(g.frame, p, targetLocal(goal), task.tried);
        if (way) { task.aside = way.map(([x, z]) => ({frame: g.frame.id, p: [x, p[1], z]})); task.stuck = 0; }
      }
      if (task.stuck > 4) { task.done = true; task.failed = `stuck at ${p.map((x) => x.toFixed(2))} in ${g.frame.id} by ${leaning(g.frame, p)}, to ${tl.map((x) => x.toFixed(1))}`; return {walk: {}}; }
      return {walk: {fwd: Math.abs(err) < 0.6 ? Math.min(1, dd / 0.4 + 0.2) : 0, run: task.run && dd > 2}};
    }
    if (!g.seated) return null;
    flight.fill(0); flight[7] = 1;
    if (task.kind === 'point') {
      const err = attitude(task.dir, task.opts.up ?? null);
      velocity([0, 0, 0], false);
      if (err < (task.opts.tol ?? 1.0) * D2R) task.ok += dt; else task.ok = 0;
      if (task.ok >= Math.max(0.3, task.hold)) task.done = true;
      return {flight};
    }
    if (task.kind === 'fly') {
      const o = task.opts;
      const v = approachVel(task.target, o.speed ?? 220, o.brake ?? 6);
      const d = dist(task.target, S.pos);
      let fwd = o.face === 'target' || !o.face ? (d > 30 ? norm(sub(task.target, S.pos)) : qrot(S.q, [0, 0, -1])) : o.face;
      const up = o.up ?? norm(sub(S.pos, S.body === 1 ? [0, 60_000_000, 0] : [0, 0, 0]));
      const err = attitude(fwd, up);
      // Forward flight only once the nose is roughly on the line (SC: you fly where you look).
      const boost = !!o.boost && err < 10 * D2R;
      velocity(err < 25 * D2R || d < 400 || o.strafe ? v : v.map((x) => x * 0.15), boost);
      // There, and turned the way that was asked: the next leg may lead through a gate.
      if (d < (o.tol ?? 20) && S.speed < (o.stopSpeed ?? 5) && (!Array.isArray(o.face) || err < 10 * D2R)) task.done = true;
      return {flight};
    }
    if (task.kind === 'land') {
      const f = g.frames[task.place];
      const pad = f.data.pads.find((p) => p.id === task.padId);
      const up = qrot(f.q, [0, 1, 0]);
      const fwd = qrot(f.q, [0, 0, -1]);
      attitude(fwd, up);
      const local = f.toLocal(S.pos);
      const over = [pad.center[0], pad.center[1] + 3.5 + (task.opts.hover ?? 25), pad.center[2]];
      if (S.mode === MODE.landed) { task.done = true; velocity([0, 0, 0], false); return {flight}; }
      const horiz = Math.hypot(local[0] - pad.center[0], local[2] - pad.center[2]);
      if (task.phase === 'over') {
        const v = approachVel(f.toSys(over), task.opts.speed ?? 150, 5);
        velocity(v, false);
        if (horiz < 1.5 && Math.abs(local[1] - over[1]) < 2 && S.speed < 1.5) task.phase = 'down';
      } else {
        // Descend straight down, slower near the deck; correct drift sideways.
        const h = local[1] - 3.5 - pad.center[1];
        const vDown = h > 8 ? 6 : 2.2;
        const side = [(pad.center[0] - local[0]) * 0.8, 0, (pad.center[2] - local[2]) * 0.8];
        const vl = [side[0], -vDown, side[2]];
        velocity(f.dirToSys(vl), false);
      }
      return {flight};
    }
    if (task.kind === 'qt') {
      const dest = g.dests.find((d) => d.id === task.destId);
      if (!dest) { task.done = true; task.failed = 'no dest'; return null; }
      const dir = norm(sub(dest.pos, S.pos));
      const up = norm(sub(S.pos, S.body === 1 ? [0, 60_000_000, 0] : [0, 0, 0]));
      const upUse = Math.abs(dot(dir, up)) > 0.9 ? null : up;
      const err = attitude(dir, upUse);
      velocity([0, 0, 0], false);
      if (task.phase === 'align') {
        if (!g.qtMode) { game.toggleQt(); game.selectById(task.destId); }
        if (err < 1.5 * D2R && S.mode === MODE.flight) {
          // Hold B for a second, as the player does.
          g.keys.add('KeyB');
          task.phase = 'holdB';
          task.holdT = 0;
        }
      } else if (task.phase === 'holdB') {
        task.holdT += dt;
        if (S.mode === MODE.spool || task.holdT > 1.6) {
          g.keys.delete('KeyB'); g.bHeld = 0; g.bFired = false;
          task.phase = S.mode === MODE.spool ? 'spool' : 'align';
          if (task.phase === 'align') task.retry = (task.retry ?? 0) + 1;
          if ((task.retry ?? 0) > 3) { task.done = true; task.failed = 'engage refused: ' + (g.lastReason ?? ''); }
        }
      } else if (task.phase === 'spool') {
        if (S.mode === MODE.travel) task.phase = 'travel';
        if (S.mode === MODE.flight && task.t > 2) { task.done = true; task.failed = 'dropped to flight before travel'; }
      } else if (task.phase === 'travel') {
        if (S.mode !== MODE.travel) task.done = true;
      }
      return {flight};
    }
    return null;
  }

  return {
    walk, fly, land, point, quantum, stop, tick,
    get task() { return task; },
    get done() { return !task || task.done; },
    status() { return task ? {kind: task.kind, done: task.done, failed: task.failed ?? null, phase: task.phase ?? null, t: +task.t.toFixed(1), i: task.i} : null; },
  };
}
export {yawPitchOf, add};
