// The wheel at the roadside in the hands (the story «Конвой»): whatever else
// breaks on a vehicle is mended under its own cover (diag/module.mjs, ADR 0097).
// E held works a motion: the hand takes the handle and goes with it, the eyes
// keep it in sight, and a mouse that turns, pulls or pushes the way the handle
// goes makes it quicker (or holds it back). E that stays down goes on with the
// next motion. What the wheel is and how it goes is in nodes/tire.mjs, what is
// done says the core (squads/convoy.rs; `R.squads.mendCase()`).
import {THREE, FEEL, PI, clamp, lerp, ease, placeOf} from '../nodes/common.mjs';
import {dist, qYawPitch, qunrot, sub} from '../../game/math.mjs';
import {eyeOf} from '../../body.mjs';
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
  // The eyes go down to the mechanism and stay there while the hands work; the
  // view grows a little narrower, as when one looks closely (BODY-3). A step
  // brings them back to where the feet stand.
  let knee = null; // {x, pose, from, to, k, s, yaw, turn, tip, out, fov, go}
  const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
  function kneel(x, aim) {
    if (knee || g.pose || g.anim || g.seated) return false;
    const F = g.frame, from = eyeOf(g.body), at = sysOf(x, V.set(...x.rig.eye)), see = aim ?? lookSys(x), to = F.toLocal(at), a = F.toLocal(see);
    to[1] = clamp(to[1], g.body.pos[1] + 0.86, Math.max(from[1], g.body.pos[1] + 0.86));
    if (dist(from, to) > 2.7) return false;
    const yaw = Math.atan2(to[0] - a[0], to[2] - a[2]), tip = Math.atan2(a[1] - to[1], Math.hypot(a[0] - to[0], a[2] - to[2]));
    g.body.vel = [0, 0, 0];
    g.head = {yaw: 0, pitch: g.body.pitch};
    g.pose = {kind: 'kneel', eye: from.slice(), q: qYawPitch(g.body.yaw, 0), limits: {yaw: 1.35, up: 0.95, down: 1.3}};
    knee = {x, pose: g.pose, from, to, k: 0, s: 0.45 + 0.2 * dist(from, to), yaw: g.body.yaw, turn: wrap(yaw - g.body.yaw), tip: tip - g.body.pitch, out: false, go: false, fov: Math.max(60, R.view?.camera?.fov ?? 75)};
    R.sfx('rustle', {gain: 0.35});
    return true;
  }
  function rise() {
    if (!knee || knee.out) return;
    cancel();
    Object.assign(knee, {out: true, from: knee.pose.eye.slice(), to: eyeOf(g.body), k: 0, s: 0.5, turn: 0, tip: 0});
    R.sfx('rustle', {gain: 0.3});
  }
  function kneeStep(dt) {
    if (!knee) return;
    const p = knee.pose;
    if (g.pose !== p) { knee = null; cancel(); g.fovAdd = 0; return; }
    if (knee.k < 1) {
      const e0 = ease(knee.k); knee.k = Math.min(1, knee.k + dt / knee.s);
      const e = ease(knee.k);
      for (let i = 0; i < 3; i++) p.eye[i] = lerp(knee.from[i], knee.to[i], e);
      knee.yaw += knee.turn * (e - e0); p.q = qYawPitch(knee.yaw, 0);
      g.head.pitch = clamp(g.head.pitch + knee.tip * (e - e0), -1.4, 1.3);
      if (knee.k === 1 && knee.out) {
        g.body.yaw = knee.yaw + g.head.yaw; g.body.pitch = clamp(g.head.pitch, -1.4, 1.4);
        g.head = {yaw: 0, pitch: 0}; g.pose = null; g.fovAdd = 0; knee = null;
        R.sfx('step', {surface: 'dust', gain: 0.3, k: 0.4});
        return;
      }
    } else if (cases.get(knee.x.id) !== knee.x) rise();
    if (knee?.k === 1 && !knee.out && freely(knee.x, dt)) return;
    if (knee) g.fovAdd = Math.min(0, (knee.x.rig.def.view ?? VIEW) - knee.fov) * ease(knee.out ? 1 - knee.k : knee.k);
  }
  /** The free mouse (hands/free.mjs): the wheel is whole in the picture, on its axle and off it. */
  function freely(x, dt) {
    const body = carOf(x)?.m?.group;
    if (!body) return false;
    if (!x.whole) { const {S} = x, was = S.k; x.whole = []; for (const k of [1, 0]) { S.k = was.map(() => k); x.rig.pose(S); x.whole.push(...outline([x.rig.B.root], body)); } S.k = was; x.rig.pose(S); }
    return R.free.frame({key: x.id, home: knee.to, pts: x.whole.map((p) => sysOf(x, V.set(...p)))}, dt);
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
    if (knee) {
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
    if ((!g.keys.has('KeyE') && !falls) || (knee && (knee.out || knee.x !== a.x)) || !cases.has(a.x.id)) { cancel(); return; }
    if (knee && knee.k === 1) {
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
    if (act || !r || !g.keys.has('KeyE') || !knee || knee.out || knee.x !== x) { auto = null; return; }
    if (g.t < at || knee.k < 1) return;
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
    if (knee && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'].includes(code)) { rise(); return true; }
    if (knee && (knee.out || knee.k < 1)) return true;
    if (code !== 'KeyE' || (!look && !knee) || (!knee && !act && !R.mine('repair'))) return false;
    if (act) return true;
    // Nothing under the dot: the next motion, or up when all is done.
    if (!look) { if (caseOf(knee.x.id)) auto = {x: knee.x, at: g.t}; else rise(); return true; }
    const {x} = look, r = caseOf(x.id);
    if (!r || look.what === 'wait') return true;
    x.r = r;
    // Down to it first: the hands begin when the eyes are there.
    if (!knee && kneel(x, look.p)) { knee.go = true; return true; }
    return start(x, look.j);
  }
  function prompt() {
    if (act) return [cap(act.x.M[act.j].step.open), R.squares(clamp(act.t / act.s))];
    if (!knee && !R.mine('repair')) return null;
    const x = look?.x ?? (knee?.k === 1 && !knee.out ? knee.x : null), r = x && caseOf(x.id);
    if (!x) return null;
    if (!r) return ['Шаг или E — встать', ''];
    const n = done(r), up = knee ? 'шаг — встать' : '';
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
    const {eye} = R.eyeDir(), free = !g.seated && !g.anim && (!g.pose || (!!knee && knee.k === 1 && !knee.out)) && !R.screens.focus && !R.vehicles.riding, job = R.squads?.mendCase?.();
    if (job && !cases.has(job.id)) make(job);
    for (const x of [...cases.values()]) {
      const c = carOf(x), r = caseOf(x.id);
      // A vehicle that is drawn anew has another body (vehicles.mjs): the wheel is hung on it in the next step.
      if (!c || !r || c.m.group !== x.body) { drop(x); continue; }
      stand(x.root, hubOf(x.pivot)); x.r = r; x.S.y = grounds(x);
      const p = lookSys(x), n = done(r); x.d = dist(p, eye);
      if (x.d > 48) { drop(x); continue; }
      if (free && !act && r.kit && x.d < 3.6 && Math.abs(c.v ?? 0) < 0.5 && (knee || faces(x.root.matrix, false, toCar(x, eye, V)))) {
        const at = {p, r: x.rig.def.size, reach: 2.9, x}, e = r.wait ? {...at, what: 'wait'} : n < x.M.length ? {...at, what: 'step', j: n, grip: x.rig.B.grip.steps[n]} : null;
        if (e) look = R.gaze([e], 'repair');
      }
      if (x.d < 3.4 && (!knee || knee.x === x)) cur = x;
    }
    kneeStep(dt);
    // E held all the way down goes on as the work.
    if (knee?.go && knee.k === 1) { knee.go = false; if (g.keys.has('KeyE')) { if (look?.what === 'step') press('KeyE'); else auto = {x: knee.x, at: g.t}; } }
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
