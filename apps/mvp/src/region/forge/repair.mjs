// Deep repair in the hands. Every broken unit of a vehicle is a mechanism of
// its own (../nodes.mjs, ADR 0093): it hangs in its place on the body, bent
// and smoking in its own way, and is opened by its own motions. E held works
// a motion: the hand takes the handle and goes with it, the eyes keep it in
// sight, and a mouse that turns, pulls or pushes the way the handle goes
// makes it quicker (or holds it back). E that stays down goes on with the
// next plain move by itself; it stops where one has to choose. Beside the
// mechanism hangs the player's tester: two readings, the next move, a shelf
// for what is out, the tape for a patch and the workshop's order for a new
// unit. What is broken, which motions there are and what they need is in the
// core (region/forge/repair.rs, region/nodes.rs; `R.st.forge.repairs`,
// `R.data.forge.nodes`).
import {THREE, FEEL, PI, clamp, lerp, ease, placeOf, flatten, inPieces} from '../nodes/common.mjs';
import {dist, qYawPitch, qunrot, sub} from '../../game/math.mjs';
import {eyeOf} from '../../body.mjs';
import {Kit, P, solid, lit, once, low} from './kit.mjs';
import {KINDS, JOBS, placeOn, hubOf, makeNode, stand, motionsOf, faces} from '../nodes.mjs';
import {createTester} from '../nodes/tester.mjs';
import {createSigns, bandGeo} from '../nodes/signs.mjs';
import {CUES, KICK} from '../nodes/sounds.mjs';
import {outline} from '../hands/free.mjs';

/** Beyond FAR metres a mechanism is one still body; VIEW: the angle of the eyes that look closely, degrees; MOUSE: radians of a turn per pixel. */
const FAR = 9, VIEW = 52, MOUSE = 0.0022;
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

export function createRepair(R) {
  const {g} = R, data = R.data.forge, nodes = data.nodes, T = data.repair;
  const cases = new Map(); // id → a mechanism on a vehicle
  const tester = createTester(), signs = createSigns(R), lamp = new THREE.PointLight(0xfff0d8, 0, 1.7, 2);
  const ring = new THREE.Mesh(once('node:hint', () => { const k = new Kit(); k.z([[0.85, 0], [1, 0], [1, 0.05], [0.85, 0.05], [0.85, 0]], P.cyan, 0, [0, 0], 40); return k.merge(); }), solid());
  ring.visible = false; ring.userData.noCast = true;
  let look = null, act = null, cur = null, born = 0, auto = null;
  /** What is broken near by; the convoy's wheel at the roadside is a guest among them: its state is in squads/convoy.rs. */
  const list = () => { const a = (R.st.forge?.repairs ?? []).filter((r) => !r.house), b = R.squads?.mendCase?.(); /* `house`: diag/module.mjs */ return b ? [...a, b] : a; };
  const now = () => (R.st.forge?.t ?? 0) + Math.max(0, g.t - R.stT);
  const caseOf = (id) => list().find((r) => r.id === id) ?? null;
  const carOf = (x) => R.vehicles?.byId?.(x.car) ?? null;

  // ------------------------------------------------------------ on the vehicle
  /** A mechanism with no vehicle, and its still and bent body for the distance. */
  const bare = (id) => makeNode(id, data.machines[id], {p: [0, 0, 0], yaw: 180, s: 1});
  const farOf = (id) => flatten(id, () => { const y = bare(id); y.pose({k: motionsOf(nodes.kinds[id]).map(() => 0), on: 1, l: [0, 0, 0], u: {}, hurt: 1, live: true, t: 1, flow: 0}); return y.B.root; });
  // The shapes of all kinds are made little by little after the start.
  const todo = Object.keys(KINDS).filter((id) => data.machines[id] && nodes.kinds[id]).flatMap((id) => [...inPieces(() => { for (const u of Object.values(bare(id).B.units)) u.shape(true); }), () => farOf(id)]);
  let beat = 0;
  function make(r) {
    const car = R.vehicles?.byId?.(r.car), m = data.machines[r.machine] ?? JOBS[r.machine]?.machine, node = nodes.kinds[r.machine] ?? nodes.jobs[r.machine];
    if (!car?.m?.group || !m || !node) return null;
    const pivot = r.part.startsWith('wheel') ? car.m.parts?.[r.part]?.node : null, rig = makeNode(r.machine, m, r.guest ? hubOf(pivot) : placeOn(nodes, car.kind, r.part, pivot), r.more);
    if (!rig) return null;
    const M = motionsOf(node), n = done(r);
    const x = {id: r.id, r, m, node, M, rig, root: rig.root, car: r.car, body: car.m.group, part: r.part, kind: r.machine, pivot, d: 99, speed: 0, done: null, tried: 0, wait: 0.4, junk: [], bands: [], kick: null, near: true, units: new Map(),
      S: {k: M.map((_, j) => (j < n ? 1 : 0)), on: r.live ? 1 : 0, l: rig.B.grip.locks.map((_, i) => (i < r.bolts ? 1 : 0)), u: {}, hurt: 1, live: r.live, t: Math.random() * 9, flow: 1}};
    // How many motions in a unit and a socket lie: the core counts them by steps.
    const upTo = (k) => node.steps.slice(0, k).reduce((q, e) => q + e.n, 0);
    x.reads = {a: upTo(node.reads?.a ?? 0), b: upTo(node.reads?.b ?? 0)}; x.deep = Object.fromEntries(m.units.map((u) => [u.id, upTo(node.units[u.id]?.open ?? node.steps.length)]));
    m.units.forEach((u, i) => x.units.set(u.id, {u, i, U: rig.B.units[u.id], at: 'seat', way: 0, bad: null, fly: null, junk: null}));
    x.root.name = `forge-node-${r.id}`;
    if (!rig.def.always) { x.far = new THREE.Mesh(farOf(r.machine), solid()); x.far.visible = false; x.root.add(x.far); }
    car.m.group.add(x.root);
    cases.set(r.id, x);
    if (rig.def.stands) x.S.y = rig.def.stands.map(([a, b]) => groundAt(x, a, b));
    if (g.t - born > 4 && !r.guest) signs.burst(x, (p) => sysAt(x, p));
    return x;
  }
  function drop(x) {
    if (tester.node === x.rig) tester.hang(null);
    if (lamp.parent === x.root) lamp.removeFromParent();
    ring.removeFromParent();
    x.root.removeFromParent();
    for (const u of x.units.values()) u.U.mesh.removeFromParent();
    for (const j of x.junk) j.removeFromParent();
    cases.delete(x.id);
    if (cur === x) cur = null;
  }

  const V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E3 = new THREE.Euler(), Z1 = new THREE.Vector3(0, 0, 1), pt = [0, 0, 0];
  const sysOf = (x, v) => R.vehicles.toSys(x.car, [v.x, v.y, v.z]);
  /** A point of the mechanism in the system frame. */
  const sysAt = (x, p) => sysOf(x, V.set(p[0], p[1], p[2]).applyMatrix4(x.root.matrix));
  /** A mark of the mechanism, in the vehicle's metres and in the system frame. */
  const markCar = (x, grip, out = V) => { placeOf(x.rig.B.root, grip.o, pt); return out.set(pt[0], pt[1], pt[2]).applyMatrix4(x.root.matrix); };
  const markSys = (x, grip) => sysOf(x, markCar(x, grip));
  const lookSys = (x) => sysOf(x, V.set(...x.rig.look));
  /** How high the ground is under a place before a mechanism, in its own metres. */
  const INV = new THREE.Matrix4();
  function groundAt(x, a, b) { const [u, v] = R.geo.xz(sysOf(x, V.set(a, 0, b).applyMatrix4(x.root.matrix))); return toCar(x, R.geo.point(u, v, 0), V).applyMatrix4(INV.copy(x.root.matrix).invert()).y; }
  /** How a piece of the mechanism is turned, in the vehicle's frame. */
  const turnOf = (x, o, out) => { out.identity(); for (let q = o; q && q !== x.rig.B.root; q = q.parent) out.premultiply(q.quaternion); return out.premultiply(x.root.quaternion); };
  const toCar = (x, p, out) => { const c = carOf(x), v = qunrot(c.q, sub(p, c.pos)); return out.set(v[0], v[1], v[2]); };

  // ------------------------------------------------------------ the state in words
  function done(r) { return (r.steps ?? []).reduce((a, b) => a + b, 0); }
  const news = (r) => Object.values(r.units).filter((v) => v === 'new').length;
  /** A new unit is in and nothing was tried with it yet. */
  const fresh = (x, r) => news(r) > (r.passed === false ? x.tried : 0);
  const lockNeed = (x) => Math.max(0, ...x.m.units.map((u) => u.bolts));

  /**
   * The next move: {what, say, j?, i?, unit?, which?, secret?}. `secret`: it
   * tells which unit is to blame, that is for the player to read off the table.
   */
  function plan(x, r) {
    const n = done(r), {M, node, m} = x, W = node.power;
    if (r.guest) return r.kit && !r.wait && n < M.length ? {what: 'step', j: n, say: cap(M[n].step.open)} : {what: 'wait', say: r.kit ? r.wait || 'Колесо на месте' : 'Нужен ключ'};
    if (!r.seen) return {what: 'see', say: 'Осмотрите узел: клавиша E'};
    if (r.test) return {what: 'wait', say: 'Идёт проверка: три секунды'};
    if (r.patch) return {what: 'wait', say: `Скрутка схватывается: ещё ${Math.max(0, Math.ceil(r.patch - now()))} с`};
    const gone = m.units.find((u) => r.units[u.id] === 'out');
    if (gone) return {what: 'put', unit: gone.id, say: x.units.get(gone.id).bad === false ? 'Этот целый: верните его на место' : `Поставьте новый: ${low(gone.name)}`};
    const power = (on) => ({what: 'power', say: cap(on ? W.shut : W.open)});
    const motion = (j, back) => { const s = M[j].step; return s.power === 'off' && r.live ? power(false) : s.power === 'on' && !r.live ? power(true) : {what: back ? 'back' : 'step', j, say: cap(back ? s.shut : s.open)}; };
    if (fresh(x, r)) return n > 0 ? motion(n - 1, true) : r.live ? {what: 'test', say: 'Проверка начнётся сама'} : power(true);
    const miss = r.a == null ? 'a' : r.b == null ? 'b' : null;
    if (miss) {
      if (n < x.reads[miss]) return motion(n, false);
      if (!r.live) return M.slice(0, n).some(({step: s}) => s.power === 'off') ? motion(n - 1, true) : power(true);
      return {what: 'probe', which: miss, say: `Вставьте щуп в гнездо ${miss === 'a' ? 'А' : 'Б'}`};
    }
    const cause = m.causes.find((c) => c.a === r.a && c.b === r.b)?.id ?? m.units[0].id, u = m.units.find((q) => q.id === cause);
    const q = n < x.deep[cause] ? motion(n, false) : r.live ? power(false) : r.bolts < u.bolts ? {what: 'lock', i: r.bolts, say: cap(node.lock.open)} : {what: 'pull', unit: cause, say: `Выньте: ${low(u.name)}`};
    return q.what !== 'power' && m.units.some((w) => x.deep[w.id] <= n) ? {...q, secret: true, say: 'Сверьте приборы с таблицей: что менять?'} : q;
  }
  /** The grip of a planned move: {…plan, x, grip}. */
  function linkOf(x, q) {
    const G = x.rig.B.grip, u = q.unit ? x.units.get(q.unit)?.U : null;
    const grip = {step: () => G.steps[q.j], back: () => G.steps[q.j], power: () => G.power, lock: () => G.locks[q.i], probe: () => G[q.which], pull: () => u?.hold, put: () => u?.seat}[q.what]?.() ?? null;
    return {...q, x, grip};
  }

  // ------------------------------------------------------------ what the dot is on
  function candidates(x, r, out) {
    const G = x.rig.B.grip, s = x.rig.s, n = done(r), {M, node} = x;
    const put = (grip, e) => { if (grip) out.push({p: markSys(x, grip), r: (grip.r ?? 0.05) * s, reach: 2.9, x, grip, ...e}); };
    const all = (what) => out.push({p: lookSys(x), r: x.rig.def.size * s, reach: 2.9, x, what});
    if (r.guest) { if (r.kit && r.wait) all('wait'); else if (r.kit && n < M.length) out.push({p: lookSys(x), r: x.rig.def.size, reach: 2.9, x, grip: G.steps[n], what: 'step', j: n}); return; }
    if (!r.seen) return all('see');
    if (r.patch || r.test) return all('wait');
    const shut = fresh(x, r), gone = x.m.units.some((u) => r.units[u.id] === 'out');
    if (!gone) {
      const s = M[n]?.step, barred = !!s && ((s.power === 'off' && r.live) || (s.power === 'on' && !r.live));
      if (s) put(G.steps[n], {what: 'step', j: n, bias: shut ? 0.1 : barred ? 0.03 : -0.04});
      if (n > 0) put(G.steps[n - 1], {what: 'back', j: n - 1, bias: shut ? -0.04 : 0.1});
      if (n >= x.reads.a) put(G.a, {what: 'probe', which: 'a'});
      if (n >= x.reads.b) put(G.b, {what: 'probe', which: 'b'});
    }
    put(G.power, {what: 'power'});
    for (const u of x.units.values()) {
      if (n < x.deep[u.u.id]) continue;
      if (r.units[u.u.id] === 'out') put(u.U.seat, {what: 'put', unit: u.u.id, bias: -0.08});
      else if (u.u.bolts > r.bolts) { put(G.locks[r.bolts], {what: 'lock', i: r.bolts, bias: -0.06}); put(u.U.hold, {what: 'held', unit: u.u.id}); }
      else put(u.U.hold, {what: 'pull', unit: u.u.id, bias: -0.02});
    }
    if (tester.node === x.rig) {
      const on = (what, spot, rad) => out.push({p: sysOf(x, tester.point(spot, V)), r: rad, reach: 2.9, x, what});
      if (!r.patched && r.health < T.patch_to) on('patch', 'tape', 0.05);
      if (r.shop) on('swap', 'tag', 0.055);
      if (n === 0 && r.live) on('test', 'screen', 0.08);
    }
    // Where two handles are close to each other the next move has the dot.
    const q = plan(x, r);
    if (!q.secret) for (const c of out) if (c.x === x && c.what === q.what && ['j', 'i', 'unit', 'which'].every((k) => c[k] === q[k])) c.bias = (c.bias ?? 0) - 0.08;
    return null;
  }

  // ------------------------------------------------------------ on one knee
  // The eyes go down to the mechanism and stay there while the hands work; the
  // view grows a little narrower, as when one looks closely (BODY-3). A step
  // brings them back to where the feet stand.
  let knee = null; // {x, pose, from, to, k, s, yaw, turn, tip, out, fov, go}
  const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
  function kneel(x, aim) {
    if (knee || g.pose || g.anim || g.seated) return false;
    const F = g.frame, from = eyeOf(g.body), at = sysOf(x, V.set(...x.rig.eye)), see = aim ?? lookSys(x);
    if (!at || !see) return false;
    const to = F.toLocal(at), a = F.toLocal(see);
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
  /** The free mouse (hands/free.mjs): the mechanism, open, and the tester beside it are both whole in the picture. */
  function freely(x, dt) {
    const body = carOf(x)?.m?.group;
    if (!body) return false;
    if (!x.whole) { const {S} = x, was = S.k; x.whole = []; for (const k of [1, 0]) { S.k = was.map(() => k); x.rig.pose(S); x.whole.push(...outline([x.rig.B.root], body)); } S.k = was; x.rig.pose(S); }
    const t = tester.node === x.rig ? (x.beside ??= outline([tester.root], body)) : [];
    return R.free.frame({key: `${x.id}:${t.length}`, home: knee.to, pts: [...x.whole, ...t].map((p) => sysOf(x, V.set(...p)))}, dt);
  }
  /** Where a point is for the eyes on the knee: [yaw, pitch, distance]. */
  function angles(p, out) {
    const a = g.frame.toLocal(p), e = g.pose.eye, dx = e[0] - a[0], dz = e[2] - a[2], flat = Math.hypot(dx, dz);
    out[0] = wrap(Math.atan2(dx, dz) - knee.yaw); out[1] = Math.atan2(a[1] - e[1], flat); out[2] = Math.hypot(flat, a[1] - e[1]);
    return out;
  }

  // ------------------------------------------------------------ the hand
  // One hand goes from handle to handle while the work lasts, and leaves when
  // it is over; the other one takes over what lies far to the left, or all of
  // it when the right one holds something.
  const arm = {clip: null, side: 1, from: null, k: 1, last: null, spot: null, on: null, t: 0};
  function armAt() {
    const p = arm.on() ? arm.spot() : null;
    if (!p) return arm.last;
    if (arm.k < 1 && arm.from) { const e = ease(arm.k); for (let i = 0; i < 3; i++) p[i] = lerp(arm.from[i], p[i], e); }
    return (arm.last = p);
  }
  function reach(spot, on, {left = false, grab = 0.016} = {}) {
    if (!R.hands?.play) return;
    const p = spot(), side = left || R.hands.held?.() ? -1 : 1, c = arm.clip;
    if (!p) return;
    const goes = c && !c.dead && c.t < c.at * c.s + 0.04 && arm.side === side && arm.last && dist(arm.last, p) < 0.8;
    Object.assign(arm, {spot, on, side, from: goes ? arm.last : null, k: goes ? 0 : 1});
    if (goes) return;
    arm.last = p;
    arm.clip = R.hands.play('hold', {target: armAt, s: 0.8, at: 0.5, side, grab, loop: () => arm.on()});
  }

  // ------------------------------------------------------------ the work of the hands
  const go = (x, kind, extra = {}) => (x.r.guest ? R.act('squad_mend', {}, x.r.at, 2.9) : R.act(kind, {id: x.id, ...extra}, sysAt(x, [0, 0, 0.08]), 3.2));
  const A0 = [0, 0, 0], A1 = [0, 0, 0];
  /** Where the hand is now. */
  const target = (a) => (a.spot ? a.spot() : a.grip ? markSys(a.x, a.grip) : null);
  /** E held for `s` seconds on a handle, then `run`. */
  function begin(x, l, s, run, o = {}) {
    const q = plan(x, x.r), kept = x.kept?.j === l.j && l.what === 'step' ? x.kept.t : -0.14;
    x.kept = null;
    act = {x, focus: x.rig.B.grip.marks?.[l.j] ?? null, what: l.what, j: l.j, i: l.i, unit: l.unit, which: l.which, grip: l.grip, spot: l.spot ?? null, s, run, t: kept, push: 0, v: 0, tan: [0, 0], feel: FEEL.screw, cues: null, ci: 0, last: [0, 0, 0], yaw: g.head?.yaw ?? 0, pitch: g.head?.pitch ?? 0, ...o,
      planned: l.what === 'pull' || (!q.secret && ['what', 'j', 'i', 'unit', 'which'].every((k) => q[k] === l[k]))};
    g.toast = null;
    const mine = act;
    let left = false;
    if (knee) { const p = target(act); if (p) { angles(p, act.last); left = act.last[0] > 0.17; } o.toward?.(act); }
    reach(() => target(mine), () => act === mine, {left, grab: o.grab});
    return true;
  }
  /** The way of the handle at the start, as the eyes see it: a look at the pose a little further on. */
  const toward = (j, back) => (a) => {
    const S = a.x.S, was = S.k[j]; S.k[j] = back ? 0.55 : 0.45; a.x.rig.pose(S);
    const p = target(a); if (p) { angles(p, A1); tangent(a, a.last, A1, 1); }
    S.k[j] = was; a.x.rig.pose(S);
  };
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
    const falls = a.t / a.s >= (a.x.rig.def.falls?.[a.j != null ? a.x.M[a.j].step.id : ''] ?? 9);
    if ((!g.keys.has('KeyE') && !falls) || (knee && (knee.out || knee.x !== a.x)) || !cases.has(a.x.id)) { cancel(); return; }
    if (knee && knee.k === 1) {
      // What the mouse did since the last step is the hand's push, not a look round.
      const free = R.free.on, [mx, my] = free ? R.free.take() : [-(g.head.yaw - a.yaw) / MOUSE, (g.head.pitch - a.pitch) / MOUSE], push = (mx * a.tan[0] + my * a.tan[1]) / Math.max(dt, 1e-3) / 480;
      a.push += (clamp(push, -0.85, 3) - a.push) * (1 - Math.exp(-dt * 14));
      const p = target(a);
      if (p) {
        angles(p, A1); tangent(a, a.last, A1, 0.3); a.last[0] = A1[0]; a.last[1] = A1[1]; a.last[2] = A1[2];
        if (a.focus) angles(markSys(a.x, a.focus), A1);
        const k = (1 - Math.exp(-dt * (a.t < 0 ? 7 : 4.5))) * 0.85;
        a.yaw = clamp(a.yaw + (A1[0] - a.yaw) * k, -1.35, 1.35); a.pitch = clamp(a.pitch + (A1[1] - a.pitch) * k, -1.3, 0.95);
      }
      if (free) R.free.to(p, dt); else { g.head.yaw = a.yaw; g.head.pitch = a.pitch; }
    }
    const was = clamp(a.t / a.s);
    a.t += dt * (a.t < 0 ? 1 : clamp(1 + a.push, 0.15, 4));
    const p = clamp(a.t / a.s); a.v = (p - was) / Math.max(dt, 1e-3) * a.s;
    while (a.cues && a.ci < a.cues.length && p >= a.cues[a.ci][0]) { const [, name, gain] = a.cues[a.ci++]; if (name === 'dust') puff(a.x, gain); else R.sfx(name, {gain, at: target(a), back: a.what === 'back'}); }
    if (a.t >= a.s) { act = null; a.run(a); if (!act && (a.planned || a.what === 'lock')) auto = {x: a.x, at: g.t + 0.28, held: a.what === 'lock'}; }
  }
  /** Let go before the end: the mechanism springs back. */
  function cancel() {
    const a = act; act = null; auto = null;
    if (!a) return;
    if (a.x.rig.def.keeps && a.what === 'step' && a.t > 0) a.x.kept = {j: a.j, t: a.t, s: a.s, feel: a.feel};
    if (a.put) lose(a.x, a.put, a.how);
    if (a.what === 'probe' && caseOf(a.x.id)?.[a.which] == null) tester.wands[a.which].want = 0;
  }
  /** The same motion again while E stays down: the second latch, the next turn of the lock. */
  function again(x, a) {
    if (!g.keys.has('KeyE')) return;
    const r = caseOf(x.id), n = r ? done(r) : 0, G = x.rig.B.grip;
    if (!r) return;
    x.r = r;
    if (a.what === 'step' && x.M[n]?.step === x.M[a.j].step) start(x, r, {what: 'step', j: n, grip: G.steps[n]});
    else if (a.what === 'back' && n > 0 && x.M[n - 1].step === x.M[a.j].step) start(x, r, {what: 'back', j: n - 1, grip: G.steps[n - 1]});
    else if (a.what === 'lock' && r.bolts < lockNeed(x)) start(x, r, {what: 'lock', i: r.bolts, grip: G.locks[r.bolts]});
  }
  /** E that stays down goes on with the next plain move, the eyes go there with the hand. */
  function onward() {
    if (!auto) return;
    const x = auto.x, r = caseOf(x.id);
    if (act || !r || !g.keys.has('KeyE') || !knee || knee.out || knee.x !== x) { auto = null; return; }
    if (g.t < auto.at || knee.k < 1 || [...x.units.values()].some((u) => u.fly)) return;
    // The locks were turned for one unit: it is the next to come out.
    const held = auto.held && x.m.units.find((u) => u.bolts > 0 && u.bolts <= r.bolts && r.units[u.id] !== 'out'), q = held && !fresh(x, r) ? {what: 'pull', unit: held.id} : plan(x, r); auto = null;
    if (q.secret || ['see', 'wait', 'test'].includes(q.what)) return;
    x.r = r; start(x, r, linkOf(x, q));
    if (act) act.t = -0.3;
  }
  /** The mechanism does not yield: a small start and a kick back. */
  function refuse(x, l) {
    x.kick = {j: l.j ?? null, t: 0}; auto = null;
    const p = target({x, ...l}) ?? sysAt(x, [0, 0, 0.1]), k = x.kind;
    R.sfx(KICK[k], {gain: 0.7, at: p});
    if (k === 'cooler') spit(x, p, 'steam', 5); else if (k === 'steer') spit(x, p, 'water', 6); else if (k === 'battery' || k === 'motor' || k === 'gun') spit(x, p, 'spark', 8);
  }
  function spit(x, p, kind, n) {
    const o = sysAt(x, [0, 0.5, 1]), z = sysAt(x, [0, 0, 0]);
    if (p && o && z) R.dust?.emit?.({p, v: [0, 1, 2].map((i) => (o[i] - z[i]) * 1.1), n, spread: kind === 'spark' ? 1.1 : 0.35, size: kind === 'spark' ? 0.02 : kind === 'steam' ? 0.09 : 0.016, life: kind === 'steam' ? 0.7 : 0.5, kind});
  }

  /** Dust under what falls or is set down: `n` puffs. */
  function puff(x, n) {
    const p = sysAt(x, x.rig.under), u = sysAt(x, [0, 1, 0]), z = sysAt(x, [0, 0, 0]);
    if (p && u && z) R.dust?.emit?.({p, v: [0, 1, 2].map((i) => (u[i] - z[i]) * 0.45), n, spread: n > 9 ? 1.5 : 0.6, size: 0.3, life: 1.7, kind: 'dust', jitter: n > 9 ? 0.5 : 0.2});
  }

  /** Begin what the dot is on (or what comes next); false when it is no work. */
  function start(x, r, l) {
    const {node, M} = x, W = node.power, cue = (id) => CUES[x.kind]?.[id], feel = (id) => FEEL[x.rig.def.feel[id]] ?? FEEL.screw, at = () => target({x, ...l});
    switch (l.what) {
      case 'step': case 'back': {
        const back = l.what === 'back', s = M[l.j].step, c = cue(s.id);
        if ((s.power === 'off' && r.live) || (s.power === 'on' && !r.live)) { if (!go(x, 'forge_repair_step', {step: s.id, back}).ok) refuse(x, l); return true; }
        return begin(x, l, s.s * (back ? 0.85 : 1), (a) => { if (go(x, 'forge_repair_step', {step: s.id, back}).ok) again(x, a); }, {feel: feel(s.id), cues: back ? c?.back : c?.there, voice: c?.voice, toward: toward(l.j, back)});
      }
      case 'power': {
        const on = !r.live, c = cue('power');
        // Over an open mechanism the core says why it does not come back.
        if (on && (M.slice(0, done(r)).some(({step: s}) => s.power === 'off') || Object.values(r.units).includes('out'))) { if (!go(x, 'forge_repair_power', {on}).ok) R.sfx('nodeDead', {gain: 0.6, at: at()}); return true; }
        return begin(x, l, W.s, () => go(x, 'forge_repair_power', {on}), {feel: feel('power'), cues: on ? c?.back : c?.there, voice: c?.voice});
      }
      case 'lock': {
        if (r.live) { go(x, 'forge_repair_bolt'); refuse(x, l); return true; }
        return begin(x, l, node.lock.s, (a) => { if (go(x, 'forge_repair_bolt').ok) again(x, a); }, {feel: feel('lock'), cues: cue('lock')?.there});
      }
      case 'probe': {
        const w = l.which, wand = tester.wands[w];
        if (tester.node !== x.rig) return true;
        wand.want = 1;
        return begin(x, {...l, spot: () => sysOf(x, V.set(0, 0, 0.066).applyQuaternion(wand.m.quaternion).add(wand.m.position))}, T.touch_s, () => {
          const v = go(x, 'forge_repair_measure', {at: w});
          if (!v.ok) { wand.want = 0; return; }
          R.sfx('forgeProbe', {gain: 0.5, at: at(), bad: v.value !== v.norm});
          if (!v.live) R.toast('Прибор молчит', `сначала: ${W.shut}`, 2.5);
        }, {grab: 0.01, cues: [[0.02, 'nodeGrip', 0.3]]});
      }
      case 'pull': {
        const u = x.units.get(l.unit);
        if (r.live) { go(x, 'forge_repair_pull', {unit: l.unit}); refuse(x, l); return true; }
        return begin(x, l, u.u.s, () => {
          const p = at(), v = go(x, 'forge_repair_pull', {unit: u.u.id});
          if (!v.ok) return;
          u.bad = v.bad; u.U.mesh.geometry = u.U.shape(v.bad); fly(x, u);
          R.sfx('forgeTake', {gain: 0.8, at: p});
          R.toast(v.bad ? `${v.name}: вот причина` : `${v.name}: целый`, v.bad ? 'поставьте новый' : 'верните на место', 3.5);
        }, {feel: FEEL.pull, cues: [[0.03, 'nodeGrip', 0.5], [0.42, 'nodeFree', 0.6]]});
      }
      case 'put': {
        const u = x.units.get(l.unit), how = u.bad === false ? 'old' : 'new';
        // No unit to put: the core says so before the hand goes for it.
        if (how === 'new' && !r.shop && !(r.kit > 0) && !u.own) { const v = go(x, 'forge_repair_put', {unit: u.u.id, how}); if (v.ok) seated(x, u, v); else auto = null; return true; }
        const enter = carry(x, u, how);
        return begin(x, {...l, spot: () => sysOf(x, holdOf(x, u, V))}, Math.max(0.7, u.u.s * 0.7), () => {
          const v = go(x, 'forge_repair_put', {unit: u.u.id, how});
          if (v.ok) seated(x, u, v); else lose(x, u, how);
        }, {put: u, how, enter});
      }
      case 'patch': return begin(x, {...l, spot: () => sysOf(x, tester.point('tape', V))}, 0.5, () => { if (go(x, 'forge_repair_patch').ok) R.sfx('nodeTape', {gain: 0.7, at: sysAt(x, [0, 0, 0.1])}); }, {grab: 0.03, cues: [[0.02, 'nodeGrip', 0.4]]});
      case 'swap': return begin(x, {...l, spot: () => sysOf(x, tester.point('tag', V))}, 1.2, () => { const v = go(x, 'forge_repair_swap'); if (v.ok) { R.sfx('forgeSeat', {gain: 0.9, at: sysAt(x, [0, 0, 0.1])}); R.toast('Стоит новый узел', `${v.paid} кр`, 4); } }, {cues: [[0.02, 'nodeGrip', 0.4]]});
      case 'test': { if (go(x, 'forge_repair_test').ok) R.sfx('forgeStart', {gain: 0.45, at: sysAt(x, [0, 0, 0.1])}); return true; }
      default: return false;
    }
  }
  /** The core took a unit: it slides home, and what it cost is said once. */
  function seated(x, u, v) {
    u.at = 'seat'; u.fly = null; u.U.mesh.geometry = u.U.shape(false); u.bad = null; settle(x, u);
    if (v.new) { if (v.paid) R.toast(`${u.u.name}: ${v.paid} кр`, 'со склада мастерской', 3); else R.toast(u.u.name, v.from === 'own' ? 'ваша деталь' : 'из ремкомплекта машины', 3); }
    R.sfx('forgeSeat', {gain: 0.7, at: markSys(x, u.U.seat)});
  }

  // ------------------------------------------------------------ units in the hand and on the shelf
  const P1 = new THREE.Vector3(), O1 = new THREE.Vector3(), D1 = new THREE.Vector3();
  /** Where the hand holds a unit, in the vehicle's metres. */
  function holdOf(x, u, out) {
    const mesh = u.U.mesh;
    if (mesh.parent === u.U.parent) return markCar(x, u.U.hold, out);
    mesh.updateMatrix(); return out.copy(u.U.hold.o.position).applyMatrix4(mesh.matrix);
  }
  /** Its place at the mouth of the seat (`w` of the way out), in the vehicle's frame. */
  function mouth(x, u, w, p, q) {
    const {U} = u; placeOf(x.rig.B.root, U.parent, pt, [U.p[0] + U.way[0] * w, U.p[1] + U.way[1] * w, U.p[2] + U.way[2] * w]);
    p.set(pt[0], pt[1], pt[2]).applyMatrix4(x.root.matrix); turnOf(x, U.parent, q).multiply(Q2.setFromEuler(E3.set(...U.r)));
  }
  /** The eyes and where they look, in the vehicle's frame. */
  function sight(x) { const {eye, dir} = R.eyeDir(); toCar(x, eye, O1); toCar(x, [eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]], D1).sub(O1).normalize(); }
  /** Before the eyes, turned over a little, as one looks at a thing. */
  function show(x, u, p, q, t) {
    sight(x); p.copy(O1).addScaledVector(D1, 0.4 + u.U.big * x.rig.s * 1.6); p.y -= 0.05;
    q.setFromUnitVectors(Z1, D1.negate()).multiply(Q2.setFromEuler(E3.set(0.25, Math.sin(t * 2.4) * 0.7, 0)));
  }
  /** Down by the player's side: where new ones come from. */
  function bag(x, u, p, q) { sight(x); p.copy(O1).addScaledVector(D1, 0.3); p.y -= 0.45; q.copy(x.root.quaternion); }
  function lie(x, u, p, q) { tester.slot(u.i, p); tester.slotQ(q).multiply(Q2.setFromEuler(E3.set(...u.U.lie))); p.y += u.U.big * x.rig.s * 0.35; }
  /** Off the mechanism, into the vehicle's own frame, where it stands now. */
  function loose(x, u) {
    const mesh = u.U.mesh, group = carOf(x).m.group;
    if (mesh.parent === group) return;
    mouth(x, u, u.way, V, Q); group.add(mesh); mesh.position.copy(V); mesh.quaternion.copy(Q); mesh.scale.setScalar(x.rig.s); mesh.visible = true;
  }
  /** Back into its seat, a little out: it slides home. */
  function settle(x, u) { const {U} = u; U.parent.add(U.mesh); U.mesh.scale.setScalar(1); U.mesh.rotation.set(...U.r); u.way = 0.45; }
  /** Out of its seat: before the eyes, then on the shelf. */
  function fly(x, u) {
    u.way = 0.45; loose(x, u); u.at = 'shelf';
    const m = u.U.mesh;
    u.fly = {legs: [{to: show, s: 0.4, hold: u.bad ? 1.1 : 0.8}, {to: lie, s: 0.42}], i: 0, t: 0, P: m.position.clone(), Q: m.quaternion.clone(), end: () => R.sfx('nodeShelf', {gain: 0.6, at: sysOf(x, m.position)})};
    const mine = u.fly;
    reach(() => sysOf(x, holdOf(x, u, V)), () => u.fly === mine, {left: arm.side < 0, grab: 0.014});
  }
  /** While a unit is being put: a new one comes from the bag, a good one from the shelf. */
  function carry(x, u, how) {
    const m = u.U.mesh; loose(x, u); u.fly = null; u.at = 'shelf';
    if (how === 'new') {
      if (u.bad) { const j = new THREE.Mesh(u.U.shape(true), solid()); lie(x, u, j.position, j.quaternion); j.scale.setScalar(x.rig.s); carOf(x).m.group.add(j); x.junk.push(j); u.junk = j; }
      m.geometry = u.U.shape(false); bag(x, u, m.position, m.quaternion);
    }
    return {P: m.position.clone(), Q: m.quaternion.clone()};
  }
  /** It was not put: a new one goes back into the bag, a good one on its shelf. */
  function lose(x, u, how) {
    const m = u.U.mesh;
    u.fly = {legs: [{to: how === 'new' ? bag : lie, s: 0.3}], i: 0, t: 0, P: m.position.clone(), Q: m.quaternion.clone(), end: () => { if (u.junk) { u.junk.removeFromParent(); x.junk = x.junk.filter((j) => j !== u.junk); u.junk = null; } m.geometry = u.U.shape(!!u.bad); }};
  }
  function stepUnit(x, r, u, dt, a, open) {
    const {U} = u, m = U.mesh, gone = r?.units[u.u.id] === 'out';
    if (a?.put === u) {
      // In the hand, on its way to the seat.
      const p = clamp(a.t / a.s), k = ease(clamp(p / 0.72)); mouth(x, u, lerp(1, 0.45, ease(clamp((p - 0.6) / 0.4))), P1, Q);
      m.position.lerpVectors(a.enter.P, P1, k); m.position.y += Math.sin(PI * k) * 0.05; m.quaternion.slerpQuaternions(a.enter.Q, Q, k); m.visible = true;
      return;
    }
    if (u.at === 'shelf' && r && !gone) seat0(x, u); // put by an act that did not come from these hands
    if (u.at === 'seat' && gone) { loose(x, u); u.at = 'shelf'; if (u.bad == null) { u.bad = r.cause === u.u.id; m.geometry = U.shape(u.bad); } }
    if (u.at === 'seat') {
      const pulling = a?.what === 'pull' && a.unit === u.u.id ? FEEL.pull(clamp(a.t / a.s)) * 0.45 : 0;
      u.way = pulling || u.way + (0 - u.way) * (1 - Math.exp(-dt * 16));
      const j = pulling > 0.004 && pulling < 0.05 ? Math.sin(x.S.t * 60) * 0.0014 : 0;
      m.position.set(U.p[0] + U.way[0] * u.way + j, U.p[1] + U.way[1] * u.way, U.p[2] + U.way[2] * u.way);
      m.visible = open > x.deep[u.u.id] - 1 + 0.02;
      return;
    }
    const f = u.fly;
    if (!f) { m.visible = tester.node === x.rig; if (m.visible) lie(x, u, m.position, m.quaternion); return; }
    const L = f.legs[f.i]; f.t += dt; L.to(x, u, P1, Q, f.t);
    const e = ease(clamp(f.t / L.s));
    m.position.lerpVectors(f.P, P1, e); m.quaternion.slerpQuaternions(f.Q, Q, e); m.visible = true;
    if (f.t >= L.s + (L.hold ?? 0)) { f.P.copy(m.position); f.Q.copy(m.quaternion); f.i++; f.t = 0; if (f.i >= f.legs.length) { u.fly = null; f.end?.(); } }
  }
  function seat0(x, u) { u.at = 'seat'; u.fly = null; u.bad = null; u.U.mesh.geometry = u.U.shape(false); settle(x, u); }

  // ------------------------------------------------------------ keys and words
  function press(code) {
    if (knee && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'].includes(code)) { rise(); return true; }
    if (knee && (knee.out || knee.k < 1)) return true;
    if (code !== 'KeyE' || (!look && !knee) || (!knee && !act && !R.mine('repair'))) return false;
    if (act) return true;
    if (!look) {
      // Nothing under the dot: the next plain move, or up when all is done.
      if (caseOf(knee.x.id)) auto = {x: knee.x, at: g.t}; else rise();
      return true;
    }
    const {x} = look, r = caseOf(x.id), l = look;
    if (!r) return true;
    x.r = r;
    if (l.what === 'see') {
      const v = go(x, 'forge_repair_look');
      if (v.ok) { R.sfx('forgeCheck', {gain: 0.35, at: l.p}); R.toast(v.symptom, 'два прибора скажут, почему', 5); if (kneel(x)) knee.go = true; }
      return true;
    }
    if (l.what === 'held') { R.toast(x.units.get(l.unit).u.name, `сначала: ${x.node.lock.open}`, 2.5); return true; }
    if (l.what === 'wait') return true;
    // Down to it first: the hands begin when the eyes are there.
    if (!knee && kneel(x, l.p)) { knee.go = true; return true; }
    return start(x, r, l);
  }

  function prompt() {
    if (act) {
      const {x, what} = act, r = caseOf(x.id), W = x.node.power, bar = R.squares(clamp(act.t / act.s));
      if (!r) return null;
      const s = act.j != null ? x.M[act.j].step : null, name = act.unit ? low(x.units.get(act.unit).u.name) : '';
      const say = {step: () => cap(s.open), back: () => cap(s.shut), power: () => cap(r.live ? W.open : W.shut), lock: () => `${cap(x.node.lock.open)}: ${act.i + 1} из ${lockNeed(x)}`, probe: () => `Щуп в гнезде ${act.which === 'a' ? 'А' : 'Б'}`, pull: () => `Вынуть: ${name}`, put: () => `Поставить: ${name}`, patch: () => 'Скрутка', swap: () => 'Новый узел целиком'}[what]?.() ?? '';
      return [say, bar];
    }
    if (!knee && !R.mine('repair')) return null;
    if (!look) {
      if (!knee || knee.k < 1 || knee.out) return null;
      const r = caseOf(knee.x.id), q = r ? plan(knee.x, r) : null;
      return !q ? ['Шаг или E — встать', ''] : q.secret || q.what === 'wait' || q.what === 'test' ? [q.say, 'шаг — встать'] : [`Держите E — ${q.say[0].toLowerCase()}${q.say.slice(1)}`, 'шаг — встать'];
    }
    const {x, what} = look, r = caseOf(x.id), {m, node} = x;
    if (!r) return null;
    const name = (id) => low(x.units.get(id).u.name), W = node.power;
    switch (what) {
      case 'see': return [`E — осмотреть: ${low(m.name)}`, `исправность ${r.health} %`];
      case 'wait': return r.guest ? [r.wait, knee ? 'шаг — встать' : ''] : r.test ? ['Идёт проверка', R.squares(clamp(1 - (r.test - now()) / T.test_s))] : ['Скрутка схватывается', `ещё ${Math.max(0, Math.ceil(r.patch - now()))} с`];
      case 'probe': { const q = m[look.which]; return [`Держите E — щуп в гнездо ${look.which === 'a' ? 'А' : 'Б'}`, r.live ? `${low(q.name)}, норма ${q.norm} ${q.unit}` : 'питание снято: прибор промолчит']; }
      case 'power': return [`Держите E — ${r.live ? W.open : W.shut}`, r.live ? 'снять питание' : 'вернуть питание'];
      case 'step': case 'back': {
        const s = x.M[look.j].step, bars = (s.power === 'off' && r.live) || (s.power === 'on' && !r.live);
        return [`Держите E — ${what === 'back' ? s.shut : s.open}`, r.guest ? `${look.j + 1} из ${x.M.length}` : bars ? `сначала: ${s.power === 'off' ? W.open : W.shut}` : ''];
      }
      case 'lock': return [`Держите E — ${node.lock.open}`, `${look.i + 1} из ${lockNeed(x)}`];
      case 'held': return [x.units.get(look.unit).u.name, `держит: ${low(node.lock.name)}`];
      case 'pull': return [`Держите E — вынуть: ${name(look.unit)}`, r.live ? `сначала: ${W.open}` : r.units[look.unit] === 'new' ? 'этот уже новый' : ''];
      case 'put': {
        const u = x.units.get(look.unit);
        if (u.bad === false) return [`Держите E — вернуть: ${name(look.unit)}`, 'он целый'];
        return [`Держите E — новый: ${name(look.unit)}`, r.shop ? `${u.u.price} кр со склада` : r.kit > 0 ? `в ремкомплекте ещё ${r.kit}` : 'нужна деталь: ремкомплект пуст'];
      }
      case 'test': return ['E — проверка, три секунды', ''];
      case 'patch': return ['Держите E — скрутка: 20 секунд', 'держит 40 %, до мастерской доедет'];
      case 'swap': return [`Держите E — новый узел целиком, ${m.swap} кр`, 'быстро и дорого'];
      default: return null;
    }
  }

  // ------------------------------------------------------------ each step
  const spring = (v, to, k, dt) => (Math.abs(to - v) < 1e-3 ? to : v + (to - v) * (1 - Math.exp(-dt * k)));
  function pose(x, r, dt) {
    const S = x.S, a = act?.x === x ? act : null, p = a ? clamp(a.t / a.s) : 0, n = r ? done(r) : 0, live = r ? r.live : true;
    S.t += dt; S.live = live;
    for (let j = 0; j < S.k.length; j++) S.k[j] = x.kept?.j === j ? x.kept.feel(clamp(x.kept.t / x.kept.s)) : a && a.j === j && a.what === 'step' ? a.feel(p) : a && a.j === j && a.what === 'back' ? 1 - a.feel(p) : spring(S.k[j], j < n ? 1 : 0, 11, dt);
    S.on = a?.what === 'power' ? (live ? 1 - a.feel(p) : a.feel(p)) : spring(S.on, live ? 1 : 0, 14, dt);
    for (let i = 0; i < S.l.length; i++) S.l[i] = a?.what === 'lock' && a.i === i ? a.feel(p) : spring(S.l[i], r && i < r.bolts ? 1 : 0, 10, dt);
    const open = S.k.reduce((s, v) => s + v, 0);
    // Bent while it is broken and shut; the first motion sets it straight.
    S.hurt = spring(S.hurt, r && !r.patched && !fresh(x, r) && n === 0 && !(a && a.what === 'step') ? clamp(1.35 - r.health / 60, 0.55, 1) : 0, 5, dt);
    S.flow = !r || fresh(x, r) ? 1 : r.cause === 'filter' ? 0.22 : r.cause === 'sensor' ? 1 : r.seen ? 0 : 0.12;
    if (x.kick && (x.kick.t += dt / 0.32) >= 1) x.kick = null;
    const j = x.kick?.j ?? null, was = j != null ? S.k[j] : 0;
    if (j != null) S.k[j] = clamp(was + (was > 0.5 ? -1 : 1) * Math.sin(PI * x.kick.t) * 0.07 * (1 - x.kick.t), 0, 1);
    x.rig.pose(S);
    if (j != null) S.k[j] = was;
    for (const u of x.units.values()) stepUnit(x, r, u, dt, a, open);
    for (const q of x.junk) q.visible = tester.node === x.rig;
    // The tape goes on band by band.
    const tape = r?.patch ? clamp(1 - (r.patch - now()) / T.patch_s) : r?.patched && n === 0 ? 1 : 0;
    if (tape > 0 && !x.bands.length) {
      const {w, d, at = [0, 0, 0]} = x.rig.def.tape;
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(bandGeo(w, d), solid()); b.position.set(...at); if (x.rig.def.flat) b.rotation.set(-PI / 2, 0, i * 1.05); else { b.position.y += (i - 1) * 0.085; b.rotation.z = (i - 1) * 0.09; } b.userData.noCast = true; x.root.add(b); x.bands.push(b); }
    }
    x.bands.forEach((b, i) => { const k = ease(clamp(tape * 3 - i)); b.visible = k > 0.02; b.scale.set(k, 1, k); });
  }
  const HOT = new Set();
  /** What the dot is on lights up. */
  function lights() {
    for (const m of HOT) m.material = solid();
    HOT.clear();
    const m = act ? null : look?.grip?.mesh;
    if (m?.isMesh && look.what !== 'put') { m.material = lit(); HOT.add(m); }
    tester.light(act ? null : look?.what === 'patch' ? 'tape' : look?.what === 'swap' ? 'tag' : null);
  }
  /** The place of the next move blinks, its ring looks at the eyes. */
  function hint(x, r, t) {
    const q = r && !act && r.seen ? plan(x, r) : null, grip = !q || q.secret ? null : x.rig.B.grip.marks?.[q.j] ?? linkOf(x, q).grip;
    ring.visible = !!grip && Math.sin(t * 6) > -0.35;
    if (!grip) return;
    const group = carOf(x).m.group; if (ring.parent !== group) group.add(ring);
    markCar(x, grip, ring.position); toCar(x, R.eyeDir().eye, P1).sub(ring.position).normalize();
    ring.position.addScaledVector(P1, 0.03 * x.rig.s); ring.quaternion.setFromUnitVectors(Z1, P1); ring.scale.setScalar(clamp((grip.r ?? 0.05) * x.rig.s, 0.026, 0.07) * (1 + 0.06 * Math.sin(t * 6)));
  }
  function screen(x, r) {
    const d = !r, q = d ? null : plan(x, r), bad = !d && r.passed === false && !r.test && !fresh(x, r);
    tester.show({m: x.m, name: x.m.name, health: d ? 100 : r.health, tone: d ? 'ok' : bad ? 'bad' : 'warn', a: d ? x.m.a.norm : r.a, b: d ? x.m.b.norm : r.b, busy: !!r?.test, tape: !d && !r.patched && r.health < T.patch_to, shop: !d && r.shop,
      line: d ? 'приборы в норме' : bad ? 'не помогло: причина в другом узле' : r.patched ? 'скрутка держит до мастерской' : low(r.symptom ?? ''), say: d ? 'Исправно. Можно ехать' : q.say});
  }
  const goal = {p: new THREE.Vector3(), q: new THREE.Quaternion()}, N1 = new THREE.Vector3();
  /** Where a probe goes: into its socket, a little askew, as hands do it. */
  function socketOf(which) {
    const m = cur?.rig.B.grip[which];
    if (!m) return null;
    markCar(cur, m, goal.p); N1.set(...(m.n ?? [0, 0, 1]));
    turnOf(cur, m.o.parent, goal.q).multiply(Q2.setFromUnitVectors(Z1, N1)).multiply(Q2.setFromEuler(E3.set(-0.3, which === 'a' ? -0.25 : 0.25, 0)));
    return goal;
  }

  function step(dt) {
    look = null;
    const v = R.vehicles;
    if (!v?.byId) return;
    if (!born) born = g.t;
    if (todo.length && g.t - born > 2 && ++beat % 3 === 0) todo.shift()();
    if (arm.k < 1) arm.k = Math.min(1, arm.k + dt / 0.18);
    const {eye} = R.eyeDir(), t = now(), free = !g.seated && !g.anim && (!g.pose || (!!knee && knee.k === 1 && !knee.out)) && !R.screens.focus && !v.riding;
    for (const r of list()) if (r.car !== 'ship' && !cases.has(r.id)) make(r);
    const cands = [];
    let best = null;
    for (const x of [...cases.values()]) {
      const c = carOf(x);
      // A spare vehicle that comes back as another one is drawn anew (vehicles.mjs): what hung on its old body is hung on the new one in the next step.
      if (!c || c.m.group !== x.body) { drop(x); continue; }
      if (x.pivot) stand(x.root, x.r.guest ? hubOf(x.pivot) : placeOn(nodes, c.kind, x.part, x.pivot));
      if (x.r.guest && x.rig.def.stands) x.S.y = x.rig.def.stands.map(([a, b]) => groundAt(x, a, b)); // the corner goes up on the jack, the ground does not
      const p = lookSys(x), r = caseOf(x.id);
      x.d = Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]); x.speed = Math.abs(c.v ?? 0); x.vel = c.vel;
      if (r) { x.r = r; x.done = null; } else if (x.r.guest) { drop(x); continue; } else x.done ??= {t: g.t};
      if (x.d > 48 || (x.done && (x.d > 30 || g.t - x.done.t > 240))) { drop(x); continue; }
      if (r && free && !act && x.d < 3.6 && x.speed < 0.5 && (knee || faces(x.root.matrix, x.rig.def.flat, toCar(x, eye, V)))) candidates(x, r, cands);
      if (x.d < 3.4 && (r?.seen || x.done) && (knee ? knee.x === x : !best || x.d < best.d)) best = x;
      if (r && !r.guest && !r.patched && done(r) === 0) signs.step(x, r, dt, (q) => sysAt(x, q));
    }
    if (cands.length) look = R.gaze(cands, 'repair');
    // The tester goes with him from one mechanism to another.
    if (best && !best.r.guest && tester.node !== best.rig) { tester.hang(carOf(best).m.group, best.rig); R.sfx('nodeTester', {gain: 0.5, at: sysOf(best, tester.root.position)}); } else if ((!best || best.r.guest) && tester.node) tester.hang(null);
    cur = best;
    kneeStep(dt);
    // E held all the way down goes on as the work.
    if (knee?.go && knee.k === 1) { knee.go = false; if (g.keys.has('KeyE')) { if (look && !['see', 'wait', 'held'].includes(look.what)) press('KeyE'); else auto = {x: knee.x, at: g.t}; } }
    onward();
    work(dt);
    for (const x of cases.values()) {
      const near = x.d < FAR || !x.far || act?.x === x;
      if (near !== x.near) { x.near = near; x.rig.B.root.visible = near; x.far.visible = !near; }
      if (near) pose(x, caseOf(x.id), dt);
    }
    if (cur?.r.guest) hint(cur, caseOf(cur.id), t);
    else if (cur) {
      const r = caseOf(cur.id), n = r ? done(r) : 0;
      screen(cur, r);
      // Shut, live, with a new unit in it: the test begins by itself.
      if (r && !act && free && fresh(cur, r) && n === 0 && r.live && !r.test && !Object.values(r.units).includes('out')) { cur.wait -= dt; if (cur.wait <= 0) { cur.wait = 2; start(cur, r, {what: 'test'}); } } else cur.wait = 0.45;
      // A probe stays in its socket while the socket is bare.
      for (const k of ['a', 'b']) {
        const own = act?.what === 'probe' && act.which === k, need = cur.reads[k];
        if (tester.wands[k].want && !own && (!r || n < need || (act?.what === 'back' && act.j < need) || r[k] == null)) tester.wands[k].want = 0;
      }
      tester.step(dt, socketOf);
      hint(cur, r, t);
    } else ring.visible = false;
    lights();
    // One lamp for the mechanism in the hands.
    if (cur && lamp.parent !== cur.root) { const [a, b, c, far] = cur.rig.def.lamp ?? [0, 0.5, 0.75, 1.7]; cur.root.add(lamp); lamp.position.set(a, b, c); lamp.distance = far; }
    lamp.intensity = cur ? 0.7 : 0;
  }
  function fact(f) {
    const d = f.data ?? f, x = cases.get(d.id);
    if (!x) return;
    const at = sysAt(x, [0, 0, 0.1]);
    if (f.kind === 'repair_done') {
      R.sfx('forgeFine', {gain: 0.7, at});
      R.toast(d.how === 'patch' ? 'Скрутка держит' : `${x.m.name}: исправно`, d.how === 'patch' ? '40 %, до мастерской доедет' : 'приборы в норме', 5);
    } else if (f.kind === 'repair_tested' && !d.ok) {
      x.tried = news(caseOf(d.id) ?? {units: {}});
      R.sfx('forgeProbe', {gain: 0.7, at, bad: true});
      R.toast('Не помогло', 'причина в другом узле: сверьте приборы', 4);
    }
  }

  return {
    step, press, prompt, fact, cases, tester, rise,
    voices(T1, ear) {
      if (act?.voice && act.t > 0) { const p = target(act); if (p) T1[act.voice] = {gain: 0.34 * clamp((act.v ?? 0) + 0.35), k: clamp(act.v ?? 0), pos: ear.toEar(p)}; }
      if (cur && cur.d < 8 && caseOf(cur.id)?.live) {
        const pos = ear.toEar(sysAt(cur, [0, 0, 0]));
        T1.nodeIll = {gain: 0.09 * ear.fall(cur.d, 1, 8), pos};
        if (cur.kind === 'cooler') T1.nodeFlow = {gain: 0.16 * ear.fall(cur.d, 1, 8), k: cur.S.flow, pos};
      }
    },
    /** Where a piece of a mechanism stands, for the one who keeps it after the work: {p, q} in the system frame. */
    placed(id, o) {
      const x = cases.get(id), c = x && carOf(x);
      if (!c) return null;
      placeOf(x.rig.B.root, o, pt); const p = sysOf(x, V.set(pt[0], pt[1], pt[2]).applyMatrix4(x.root.matrix)), q = turnOf(x, o, new THREE.Quaternion());
      return {p, q: new THREE.Quaternion(c.q[1], c.q[2], c.q[3], c.q[0]).multiply(q)};
    },
    get look() { return look; }, get act() { return act; }, get knee() { return knee; }, get cur() { return cur; },
    /** The next move at a mechanism with the cause in it, for the bots: {what, say, j?, i?, unit?, which?, p: where to look, s: how long E is held}. */
    next(id) {
      const x = cases.get(id), r = caseOf(id);
      if (!x || !r) return null;
      const q = linkOf(x, plan(x, r)), {node} = x;
      const s = {step: () => x.M[q.j].step.s, back: () => x.M[q.j].step.s, power: () => node.power.s, lock: () => node.lock.s, probe: () => T.touch_s, pull: () => x.units.get(q.unit).u.s, put: () => Math.max(0.7, x.units.get(q.unit).u.s)}[q.what]?.() ?? 0;
      return {what: q.what, say: q.say, j: q.j, i: q.i, unit: q.unit, which: q.which, secret: !!q.secret, s, busy: [...x.units.values()].some((u) => u.fly), p: q.grip ? markSys(x, q.grip) : lookSys(x)};
    },
    /** A place of a mechanism in the system frame: a motion's handle by its number, a unit by its id, `power`, `a`, `b`, `tape`, `tag`, `screen`. */
    pointOf(id, what, k = 0) {
      const x = cases.get(id);
      if (!x) return null;
      const G = x.rig.B.grip;
      if (what === 'tape' || what === 'tag' || what === 'screen') return tester.node === x.rig ? sysOf(x, tester.point(what, V)) : null;
      const grip = {power: G.power, a: G.a, b: G.b, step: G.steps[k], lock: G.locks[k], unit: x.units.get(k)?.U.hold, seat: x.units.get(k)?.U.seat}[what];
      return grip ? markSys(x, grip) : lookSys(x);
    },
  };
}
