// The wheel at the roadside in the hands (the story «Конвой»): whatever else
// breaks on a vehicle is mended under its own cover (diag/module.mjs, ADR 0097).
// E held works a motion: the hand takes the handle and goes with it, the eyes
// keep it in sight, and a mouse that turns, pulls or pushes the way the handle
// goes makes it quicker (or holds it back). E that stays down goes on with the
// next motion. What the wheel is and how it goes is in nodes/tire.mjs, what is
// done says the core (squads/convoy.rs; `R.squads.mendCase()`).
import {THREE, FEEL, PI, clamp, lerp, ease, placeOf} from '../nodes/common.mjs';
import {dist, qunrot, sub} from '../../game/math.mjs';
import {createKnee, STEPS, RISE} from '../gunkit/knee.mjs';
import {Kit, P, solid, lit, once} from './kit.mjs';
import {JOBS, hubOf, makeNode, stand, motionsOf, faces} from '../nodes.mjs';
import {CUES} from '../nodes/sounds.mjs';
import {outline} from '../hands/free.mjs';

/** VIEW: the angle of the eyes that look closely, degrees; MOUSE: radians of a turn per pixel. */
const VIEW = 52, MOUSE = 0.0022;
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

export function createRepair(R) {
  const {g} = R, nodes = R.data.forge.nodes;
  const cases = new Map(); // id → the mechanism on its vehicle: one at the most
  const lamp = new THREE.PointLight(0xfff0d8, 0, 1.7, 2);
  const ring = new THREE.Mesh(once('node:hint', () => { const k = new Kit(); k.z([[0.85, 0], [1, 0], [1, 0.05], [0.85, 0.05], [0.85, 0]], P.cyan, 0, [0, 0], 40); return k.merge(); }), solid());
  ring.visible = false; ring.userData.noCast = true;
  let look = null, act = null, cur = null, auto = null, lit1 = null;
  const caseOf = (id) => { const r = R.squads?.mendCase?.(); return r?.id === id ? r : null; };
  const carOf = (x) => R.vehicles?.byId?.(x.car) ?? null;
  const done = (r) => r.steps.reduce((a, b) => a + b, 0);

  // ------------------------------------------------------------ on the vehicle
  function make(r) {
    const car = R.vehicles?.byId?.(r.car), node = nodes.jobs[r.machine], pivot = car?.m?.parts?.[r.part]?.node;
    if (!car?.m?.group || !node || !pivot) return;
    const rig = makeNode(r.machine, JOBS[r.machine].machine, hubOf(pivot), r.more), M = motionsOf(node), n = done(r);
    const x = {id: r.id, r, M, rig, root: rig.root, car: r.car, body: car.m.group, kind: r.machine, pivot, d: 99, kept: null, S: {k: M.map((_, j) => (j < n ? 1 : 0)), y: null}};
    x.root.name = `forge-node-${r.id}`; car.m.group.add(x.root); cases.set(r.id, x);
    x.S.y = grounds(x);
  }
  function drop(x) {
    if (lamp.parent === x.root) lamp.removeFromParent();
    ring.removeFromParent(); x.root.removeFromParent(); cases.delete(x.id);
    if (cur === x) cur = null;
  }

  const V = new THREE.Vector3(), Z1 = new THREE.Vector3(0, 0, 1), P1 = new THREE.Vector3(), pt = [0, 0, 0], INV = new THREE.Matrix4();
  const sysOf = (x, v) => R.vehicles.toSys(x.car, [v.x, v.y, v.z]);
  /** A mark of the mechanism, in the vehicle's metres and in the system frame. */
  const markCar = (x, grip, to = V) => { placeOf(x.rig.B.root, grip.o, pt); return to.set(pt[0], pt[1], pt[2]).applyMatrix4(x.root.matrix); };
  const markSys = (x, grip) => sysOf(x, markCar(x, grip));
  const lookSys = (x) => sysOf(x, V.set(...x.rig.look));
  const toCar = (x, p, to) => { const c = carOf(x), v = qunrot(c.q, sub(p, c.pos)); return to.set(v[0], v[1], v[2]); };
  /** How high the ground is under the places that the wheel asks for, in its own metres: the corner goes up on the jack, the ground does not. */
  const grounds = (x) => x.rig.def.stands.map(([a, b]) => { const [u, v] = R.geo.xz(sysOf(x, V.set(a, 0, b).applyMatrix4(x.root.matrix))); return toCar(x, R.geo.point(u, v, 0), V).applyMatrix4(INV.copy(x.root.matrix).invert()).y; });

  // ------------------------------------------------------------ on one knee
  // The eyes go down to the wheel and stay with it while the hands work
  // (gunkit/knee.mjs); the view grows a little narrower, as when one looks
  // closely (BODY-3).
  const knee = createKnee(R), wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
  let fov0 = 75, go = false, narrow = false;
  function kneel(x, aim) {
    fov0 = Math.max(60, R.view?.camera?.fov ?? 75);
    return knee.down(x.id, sysOf(x, V.set(...x.rig.eye)), aim ?? lookSys(x));
  }
  function rise() { cancel(); knee.up(); }
  function kneeStep(dt) {
    knee.step(dt, !act);
    if (!knee.on) { if (narrow) { narrow = false; g.fovAdd = 0; } go = false; if (act) cancel(); return; }
    const x = cases.get(knee.id());
    if (!x && !knee.moving) rise();
    if (x && knee.ready && freely(x, dt)) { narrow = true; return; }
    if (x) { g.fovAdd = lerp(g.fovAdd ?? 0, Math.min(0, (x.rig.def.view ?? VIEW) - fov0), 1 - Math.exp(-dt * 5)); narrow = true; }
  }
  /** The free mouse (hands/free.mjs): the wheel is whole in the picture, on its axle and off it. */
  function freely(x, dt) {
    const body = carOf(x)?.m?.group;
    if (!body) return false;
    if (!x.whole) { const {S} = x, was = S.k; x.whole = []; for (const k of [1, 0]) { S.k = was.map(() => k); x.rig.pose(S); x.whole.push(...outline([x.rig.B.root], body)); } S.k = was; x.rig.pose(S); }
    return R.free.frame({key: x.id, home: knee.home, pts: x.whole.map((p) => sysOf(x, V.set(...p)))}, dt);
  }
  /** Where a point is for the eyes on the knee: [yaw, pitch, distance]. */
  function angles(p, to) {
    const a = g.frame.toLocal(p), e = g.pose.eye, dx = e[0] - a[0], dz = e[2] - a[2], flat = Math.hypot(dx, dz);
    to[0] = wrap(Math.atan2(dx, dz) - knee.yaw); to[1] = Math.atan2(a[1] - e[1], flat); to[2] = Math.hypot(flat, a[1] - e[1]);
    return to;
  }

  // ------------------------------------------------------------ the hand
  // One hand goes from handle to handle while the work lasts, and leaves when
  // it is over; the other one takes over what lies far to the left, or all of
  // it when the right one holds something.
  const arm = {clip: null, side: 1, from: null, k: 1, last: null, spot: null, on: null};
  function armAt() {
    const p = arm.on() ? arm.spot() : null;
    if (!p) return arm.last;
    if (arm.k < 1 && arm.from) { const e = ease(arm.k); for (let i = 0; i < 3; i++) p[i] = lerp(arm.from[i], p[i], e); }
    return (arm.last = p);
  }
  function reach(spot, on, left) {
    if (!R.hands?.play) return;
    const p = spot(), side = left || R.hands.held?.() ? -1 : 1, c = arm.clip;
    if (!p) return;
    const goes = c && !c.dead && c.t < c.at * c.s + 0.04 && arm.side === side && arm.last && dist(arm.last, p) < 0.8;
    Object.assign(arm, {spot, on, side, from: goes ? arm.last : null, k: goes ? 0 : 1});
    if (goes) return;
    arm.last = p;
    arm.clip = R.hands.play('hold', {target: armAt, s: 0.8, at: 0.5, side, grab: 0.016, loop: () => arm.on()});
  }

  // ------------------------------------------------------------ the work of the hands
  const A1 = [0, 0, 0], target = (a) => markSys(a.x, a.grip);
  /** E held for `s` seconds on the handle of motion `j`; a motion that was left goes on from where it was. */
  function start(x, j) {
    const s = x.M[j].step, c = CUES[x.kind]?.[s.id], kept = x.kept?.j === j ? x.kept.t : -0.14;
    x.kept = null;
    const mine = act = {x, j, grip: x.rig.B.grip.steps[j], focus: x.rig.B.grip.marks?.[j] ?? null, s: s.s, t: kept, push: 0, v: 0, tan: [0, 0], feel: FEEL[x.rig.def.feel[s.id]] ?? FEEL.screw, cues: c?.there, voice: c?.voice, ci: 0, last: [0, 0, 0], yaw: g.head?.yaw ?? 0, pitch: g.head?.pitch ?? 0};
    g.toast = null;
    let left = false;
    if (knee.on) {
      angles(target(act), act.last); left = act.last[0] > 0.17;
      // The way of the handle at the start, as the eyes see it: a look at the pose a little further on.
      const S = x.S, was = S.k[j]; S.k[j] = 0.45; x.rig.pose(S); tangent(act, act.last, angles(target(act), A1), 1); S.k[j] = was; x.rig.pose(S);
    }
    reach(() => target(mine), () => act === mine, left);
    return true;
  }
  /** The way of the handle on the view: [right, up]; along the view, away is up and to oneself is down. */
  function tangent(a, p, q, k) {
    const x = -wrap(q[0] - p[0]) * q[2] * Math.cos(q[1]), y = (q[1] - p[1]) * q[2] + (q[2] - p[2]), l = Math.hypot(x, y);
    if (l < 2e-4) return;
    a.tan[0] = lerp(a.tan[0], x / l, k); a.tan[1] = lerp(a.tan[1], y / l, k);
  }
  function work(dt) {
    const a = act;
    if (!a) return;
    // What falls falls to the end without the hand.
    const falls = a.t / a.s >= (a.x.rig.def.falls?.[a.x.M[a.j].step.id] ?? 9);
    if ((!g.keys.has('KeyE') && !falls) || (knee.on && (knee.moving || knee.id() !== a.x.id)) || !cases.has(a.x.id)) { cancel(); return; }
    if (knee.ready) {
      // What the mouse did since the last step is the hand's push, not a look round.
      const free = R.free.on, [mx, my] = free ? R.free.take() : [-(g.head.yaw - a.yaw) / MOUSE, (g.head.pitch - a.pitch) / MOUSE], push = (mx * a.tan[0] + my * a.tan[1]) / Math.max(dt, 1e-3) / 480, p = target(a);
      a.push += (clamp(push, -0.85, 3) - a.push) * (1 - Math.exp(-dt * 14));
      angles(p, A1); tangent(a, a.last, A1, 0.3); a.last[0] = A1[0]; a.last[1] = A1[1]; a.last[2] = A1[2];
      if (a.focus) angles(markSys(a.x, a.focus), A1);
      const k = (1 - Math.exp(-dt * (a.t < 0 ? 7 : 4.5))) * 0.85;
      a.yaw = clamp(a.yaw + (A1[0] - a.yaw) * k, -1.35, 1.35); a.pitch = clamp(a.pitch + (A1[1] - a.pitch) * k, -1.3, 0.95);
      if (free) R.free.to(p, dt); else { g.head.yaw = a.yaw; g.head.pitch = a.pitch; }
    }
    const was = clamp(a.t / a.s);
    a.t += dt * (a.t < 0 ? 1 : clamp(1 + a.push, 0.15, 4));
    const p = clamp(a.t / a.s); a.v = (p - was) / Math.max(dt, 1e-3) * a.s;
    while (a.cues && a.ci < a.cues.length && p >= a.cues[a.ci][0]) { const [, name, gain] = a.cues[a.ci++]; if (name === 'dust') puff(a.x, gain); else R.sfx(name, {gain, at: target(a), back: false}); }
    if (a.t >= a.s) { act = null; if (R.act('squad_mend', {}, a.x.r.at, 2.9).ok) auto = {x: a.x, at: g.t + 0.28}; }
  }
  /** Let go before the end: it stays as it is. */
  function cancel() {
    const a = act; act = null; auto = null;
    if (a && a.t > 0) a.x.kept = {j: a.j, t: a.t, s: a.s, feel: a.feel};
  }
  /** E that stays down goes on with the next motion, the eyes go there with the hand. */
  function onward() {
    if (!auto) return;
    const {x, at} = auto, r = caseOf(x.id);
    if (act || !r || !g.keys.has('KeyE') || !knee.on || knee.id() !== x.id) { auto = null; return; }
    if (g.t < at || knee.moving) return;
    auto = null;
    if (!r.kit || r.wait || done(r) >= x.M.length) return;
    x.r = r; start(x, done(r)); if (act.t < 0) act.t = -0.3;
  }
  /** Dust under what falls or is set down: `n` puffs. */
  function puff(x, n) {
    const at = (p) => sysOf(x, V.set(...p).applyMatrix4(x.root.matrix)), p = at(x.rig.under), u = at([0, 1, 0]), z = at([0, 0, 0]);
    R.dust?.emit?.({p, v: [0, 1, 2].map((i) => (u[i] - z[i]) * 0.45), n, spread: n > 9 ? 1.5 : 0.6, size: 0.3, life: 1.7, kind: 'dust', jitter: n > 9 ? 0.5 : 0.2});
  }

  // ------------------------------------------------------------ keys and words
  function press(code) {
    if (knee.on && STEPS.includes(code)) return true;
    if (knee.on && RISE.includes(code)) { rise(); return true; }
    if (knee.moving) return true;
    if (code !== 'KeyE' || (!look && !knee.on) || (!knee.on && !act && !R.mine('repair'))) return false;
    if (act) return true;
    // Nothing under the dot: the next motion, or up when all is done.
    if (!look) { const x = cases.get(knee.id()); if (x && caseOf(x.id)) auto = {x, at: g.t}; else rise(); return true; }
    const {x} = look, r = caseOf(x.id);
    if (!r || look.what === 'wait') return true;
    x.r = r;
    // Down to it first: the hands begin when the eyes are there.
    if (!knee.on && kneel(x, look.p)) { go = true; return true; }
    return start(x, look.j);
  }
  function prompt() {
    if (act) return [cap(act.x.M[act.j].step.open), R.squares(clamp(act.t / act.s))];
    if (!knee.on && !R.mine('repair')) return null;
    const x = look?.x ?? (knee.ready ? cases.get(knee.id()) : null), r = x && caseOf(x.id);
    if (!x) return null;
    if (!r) return ['C или E — встать', ''];
    const n = done(r), up = knee.on ? 'C — встать' : '';
    if (!r.kit) return ['Нужен ключ', up];
    if (r.wait || n >= x.M.length) return [r.wait || 'Колесо на месте', up];
    return [`Держите E — ${x.M[n].step.open}`, look ? `${n + 1} из ${x.M.length}` : up];
  }

  // ------------------------------------------------------------ each step
  function pose(x, r, dt) {
    const {S} = x, a = act?.x === x ? act : null, n = r ? done(r) : 0;
    for (let j = 0; j < S.k.length; j++) { const to = j < n ? 1 : 0, v = S.k[j]; S.k[j] = x.kept?.j === j ? x.kept.feel(clamp(x.kept.t / x.kept.s)) : a?.j === j ? a.feel(clamp(a.t / a.s)) : Math.abs(to - v) < 1e-3 ? to : v + (to - v) * (1 - Math.exp(-dt * 11)); }
    x.rig.pose(S);
  }
  /** What the dot is on lights up; the place of the next motion blinks, its ring looks at the eyes. */
  function marks(x, r) {
    const m = act || look?.what !== 'step' ? null : look.grip.mesh;
    if (lit1 && lit1 !== m) lit1.material = solid();
    lit1 = m?.isMesh ? m : null;
    if (lit1) lit1.material = lit();
    const n = r ? done(r) : 0, G = x?.rig.B.grip, grip = x && r && !act && r.kit && !r.wait && n < x.M.length ? G.marks?.[n] ?? G.steps[n] : null;
    ring.visible = !!grip && Math.sin(R.g.t * 6) > -0.35;
    if (!grip) return;
    if (ring.parent !== x.body) x.body.add(ring);
    markCar(x, grip, ring.position); toCar(x, R.eyeDir().eye, P1).sub(ring.position).normalize();
    ring.position.addScaledVector(P1, 0.03); ring.quaternion.setFromUnitVectors(Z1, P1); ring.scale.setScalar(clamp(grip.r ?? 0.05, 0.026, 0.07) * (1 + 0.06 * Math.sin(R.g.t * 6)));
  }
  function step(dt) {
    look = null; cur = null;
    if (!R.vehicles?.byId) return;
    if (arm.k < 1) arm.k = Math.min(1, arm.k + dt / 0.18);
    const {eye} = R.eyeDir(), free = !g.seated && !g.anim && (!g.pose || knee.ready) && !R.screens.focus && !R.vehicles.riding, job = R.squads?.mendCase?.();
    if (job && !cases.has(job.id)) make(job);
    for (const x of [...cases.values()]) {
      const c = carOf(x), r = caseOf(x.id);
      // A vehicle that is drawn anew has another body (vehicles.mjs): the wheel is hung on it in the next step.
      if (!c || !r || c.m.group !== x.body) { drop(x); continue; }
      stand(x.root, hubOf(x.pivot)); x.r = r; x.S.y = grounds(x);
      const p = lookSys(x), n = done(r); x.d = dist(p, eye);
      if (x.d > 48) { drop(x); continue; }
      if (free && !act && r.kit && x.d < 3.6 && Math.abs(c.v ?? 0) < 0.5 && (knee.on || faces(x.root.matrix, false, toCar(x, eye, V)))) {
        const at = {p, r: x.rig.def.size, reach: 2.9, x}, e = r.wait ? {...at, what: 'wait'} : n < x.M.length ? {...at, what: 'step', j: n, grip: x.rig.B.grip.steps[n]} : null;
        if (e) look = R.gaze([e], 'repair');
      }
      if (x.d < 3.4 && (!knee.on || knee.id() === x.id)) cur = x;
    }
    kneeStep(dt);
    // E held all the way down goes on as the work.
    if (go && knee.ready) { go = false; const x = cases.get(knee.id()); if (g.keys.has('KeyE') && x) { if (look?.what === 'step') press('KeyE'); else auto = {x, at: g.t}; } }
    onward();
    work(dt);
    for (const x of cases.values()) pose(x, caseOf(x.id), dt);
    marks(cur, cur && caseOf(cur.id));
    if (cur && lamp.parent !== cur.root) { const [a, b, c, far] = cur.rig.def.lamp; cur.root.add(lamp); lamp.position.set(a, b, c); lamp.distance = far; }
    lamp.intensity = cur ? 0.7 : 0;
  }

  return {
    step, press, prompt, cases, rise,
    voices(T1, ear) { if (act?.voice && act.t > 0) T1[act.voice] = {gain: 0.34 * clamp((act.v ?? 0) + 0.35), k: clamp(act.v ?? 0), pos: ear.toEar(target(act))}; },
    /** Where a piece of the mechanism stands, for the one who keeps it after the work: {p, q} in the system frame. */
    placed(id, o) {
      const x = cases.get(id), c = x && carOf(x), q = new THREE.Quaternion();
      if (!c) return null;
      placeOf(x.rig.B.root, o, pt); const p = sysOf(x, V.set(pt[0], pt[1], pt[2]).applyMatrix4(x.root.matrix));
      for (let m = o; m && m !== x.rig.B.root; m = m.parent) q.premultiply(m.quaternion);
      return {p, q: new THREE.Quaternion(c.q[1], c.q[2], c.q[3], c.q[0]).multiply(x.root.quaternion).multiply(q)};
    },
    get look() { return look; }, get act() { return act; }, get knee() { return knee; }, get cur() { return cur; },
  };
}
