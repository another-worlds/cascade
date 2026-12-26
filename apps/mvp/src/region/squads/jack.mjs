// The jack at the roadside (ADR 0097): the hands do all of it. It lies in the
// armoured car's tool box; one takes it out, stands it before the bracket at
// the truck's corner, pushes it under, pumps the lever, and after the work
// opens the valve, pulls it out and puts it back. E holds, the mouse moves
// (hands/lead.mjs), nothing is done by itself. Where it is and how high the
// truck hangs on it is in the core (squads/jack.rs; `R.st.squads.convoy.jack`),
// the wheel itself is forge/repair.mjs and nodes/tire.mjs.
//
// The first shape is made of plain bodies in their true sizes; the parts for
// the models: docs/tasks/2026-12-24-cooler-and-kit-parts.md. Its frame,
// metres: zero is the middle of its underside, +y up, +z to the player (the
// lever), +x to his right.
import {THREE, Kit, C, PI, DEG, clamp, once, solid, lit, cyl, lathe, flatten} from '../nodes/common.mjs';
import {addThing, dressThing, bbox, P as THING} from '../things.mjs';
import {addHold, handQ} from '../hands/rig.mjs';
import {placeMove} from '../hands/moves.mjs';
import {createLead, createReach} from '../hands/lead.mjs';
import {createKnee, STEPS, RISE} from '../gunkit/knee.mjs';
import {add, sub, dot, qrot, qunrot} from '../../game/math.mjs';

/** Its height when it is down; the lever: its axle, where the hand holds it, how far down it goes; the valve's knob; the height of the closed thing. */
const REST = 0.40, AXLE = [0, 0.13, 0.095], HOLD = 0.33, DOWN = 70 * DEG, KNOB = [-0.07, 0.08, 0.085], TALL = 0.52;
/** Where the eyes are on the knee, metres of the truck; the angle of the eyes there, degrees. */
const EYE = [2.32, 0.9, -3.85], VIEW = 64;
/** Pixels of the mouse for a whole stroke; seconds for it: up, down, down under the load. */
const STROKE = 190, UP_S = 0.2, FREE_S = 0.24, LOAD_S = 0.42;
const REACH = 2.9, V = (...a) => new THREE.Vector3(...a);

/** All of it: {root, lever, knob, pose(height of the head, turn of the lever, turn of the knob)}. */
function build() {
  const root = new THREE.Group();
  const put = (key, fn, p = null) => { const m = new THREE.Mesh(once(`jack:${key}`, () => { const k = new Kit(); fn(k); return k.merge(); }), solid()); if (p) m.position.set(...p); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  put('body', (k) => {
    k.box([-0.08, 0, -0.11], [0.08, 0.022, 0.11], C.gun, 0.005);
    k.add(lathe([[0, 0.02], [0.062, 0.02], [0.062, 0.05], [0.055, 0.057], [0.055, 0.30], [0.058, 0.304], [0.058, 0.322], [0.05, 0.33], [0.036, 0.33], [0.036, 0.31]], 32), C.orange);
    k.box([-0.026, 0.022, 0.045], [0.026, 0.1, 0.112], C.gun, 0.004);
    for (const s of [-1, 1]) k.box([s * 0.02 - 0.005, 0.09, 0.078], [s * 0.02 + 0.005, 0.146, 0.112], C.steel, 0.002);
    k.x([[0, 0], [0.008, 0], [0.008, 0.064], [0, 0.064]], C.steel, -0.032, [AXLE[1], AXLE[2]], 14);
    k.box([-0.074, 0.06, 0.02], [-0.03, 0.1, 0.062], C.gun, 0.004);
  });
  const s1 = put('stem1', (k) => k.add(cyl(0.034, 0.25, 0.002, 26), C.steel, {p: [0, -0.25, 0]})), s2 = put('stem2', (k) => k.add(cyl(0.024, 0.25, 0.002, 22), C.steel, {p: [0, -0.25, 0]}));
  const head = put('head', (k) => { k.box([-0.05, -0.03, -0.05], [0.05, -0.006, 0.05], C.gun, 0.004); k.box([-0.044, -0.007, -0.044], [0.044, 0, 0.044], C.rubber, 0.001); });
  const lever = put('lever', (k) => {
    k.add(cyl(0.013, 0.05, 0.002, 16), C.gun); k.add(cyl(0.0095, 0.25, 0.001, 16), C.steel, {p: [0, 0.03, 0]});
    k.add(cyl(0.014, 0.12, 0.004, 20), C.rubber, {p: [0, 0.27, 0]}); k.add(cyl(0.0155, 0.012, 0.003, 20), C.orange, {p: [0, 0.383, 0]});
  }, AXLE);
  const knob = put('knob', (k) => { k.z([[0, -0.03], [0.007, -0.03], [0.007, 0], [0.022, 0.002], [0.024, 0.006], [0.024, 0.016], [0.02, 0.02], [0, 0.02]], C.red, 0, [0, 0], 18); k.box([-0.005, 0.012, 0.014], [0.005, 0.024, 0.0215], C.white, 0.001); }, KNOB);
  return {root, lever, knob, pose(top, a, v) { const e = Math.max(0, top - REST); s1.position.y = 0.335 + e / 2; s2.position.y = 0.372 + e; head.position.y = REST + e; lever.rotation.x = a; knob.rotation.z = v; }};
}

addThing('jack', (k) => { k.add(bbox(0.1, 0.3, 0.1, 0.01), THING.orange, {p: [0, 0.16, 0]}); return {size: [0.17, TALL, 0.23]}; });
dressThing('jack', (group) => {
  const u = group.userData.thing, m = u?.model;
  if (!m) return;
  m.solid = u.body.geometry = flatten('jack', () => { const j = build(); j.pose(REST, 0, 0); return j.root; });
  u.solid = solid(); u.hi = lit(); u.body.material = u.solid;
});
// It is carried by the end of its lever, as one carries a stick.
addHold('jack', {type: 'grip', R: 0.014, p: [0, AXLE[1] + HOLD, AXLE[2]], rest: {w: [0.25, -0.165, -0.37], q: handQ([-0.28, 0.16, -0.95], [0.95, 0.10, -0.26])}});

/** `wheel`: the tool box and the ground at the truck (squads/wheel.mjs). */
export function createJack(R, wheel) {
  const {g, view} = R, ctx = R.hands.ctx, {store, rig} = ctx, knee = createKnee(R), lead = createLead(R), hand = createReach(R);
  const own = build(), ring = new THREE.Mesh(once('node:hint', () => { const k = new Kit(); k.z([[0.85, 0], [1, 0], [1, 0.05], [0.85, 0.05], [0.85, 0]], {c: 0x7fe0ff, r: 0.4, g: 2.0}, 0, [0, 0], 40); return k.merge(); }), solid());
  own.root.name = 'jack'; ring.userData.noCast = true; own.root.visible = ring.visible = false; view.scene.add(own.root, ring);
  /** How it lies in the tool box: on its back along the car, the lever up; metres of the box. */
  const LIES = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0)), FOOT = [0, -0.005, 0.262];
  /** s: how far it is under the bracket; top: how high the head is; a: how far the lever is down; v: the valve; P: its places on the ground; lent: the drawn thing is the store's. */
  const S = {s: 0, top: REST, touch: false, a: 0, v: 0, P: null, lent: null, box: '', then: null, rise: 0, sank: false, narrow: false, fov: 75, slip: null};
  let J = null, truck = null, act = null, look = null;
  const conv = () => R.st.squads?.convoy;

  // ------------------------------------------------------------ places
  /** Before the bracket and under it: on the ground as it lies there. */
  function places() {
    const [x, , z] = J.pad, on = (a, b) => wheel.ground(truck, a, b).p, p0 = on(x + J.out, z), p1 = on(x, z);
    const Z = V(...sub(p0, p1)).normalize(), X = V(...sub(on(x + J.out / 2, z - 0.3), on(x + J.out / 2, z + 0.3))), Y = V().crossVectors(Z, X).normalize(); X.crossVectors(Y, Z);
    return {p0, p1, up: Y.toArray(), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z))};
  }
  /** A point of it in the system frame, at a share of the way under the bracket. */
  const at = (l, s = S.s) => { const v = V(...l).applyQuaternion(S.P.q), {p0, p1} = S.P; return [0, 1, 2].map((i) => p0[i] + (p1[i] - p0[i]) * s + v.getComponent(i)); };
  const fist = (a) => [0, AXLE[1] + HOLD * Math.cos(a * DOWN), AXLE[2] + HOLD * Math.sin(a * DOWN)];
  /** The height of the bracket over the place under it. */
  const gap = () => dot(sub(R.vehicles.toSys(truck.id, J.pad), S.P.p1), S.P.up);
  const box = () => ({p: add(wheel.BOX, FOOT), q: LIES, mid: wheel.BOX, f: wheel.frame});
  const boxSys = () => wheel.frame.toSys(wheel.BOX);

  // ------------------------------------------------------------ what the dot is on
  const HELD = () => ctx.held?.kind === J.thing.kind, able = () => !g.seated && !g.anim && !R.screens.focus && !R.vehicles.riding && !R.devices.wrist?.open && !ctx.pack?.on && (!g.pose || knee.ready);
  function targets() {
    const to = [], put = (what, p, r, bias = 0) => to.push({what, p, r, reach: REACH, bias});
    if (wheel.frame && J.at === 'box' && S.box) put('box', boxSys(), 0.24);
    if (HELD()) { if (wheel.frame) put('stow', boxSys(), 0.3); if (truck && !J.fixed) put('set', at([0, 0.2, 0], 0), 0.42, -0.3); }
    if (J.at !== 'truck' || !truck || S.lent) return to;
    const lever = at(fist(S.a));
    if (!J.under) put(J.fixed ? 'take' : 'in', lever, 0.15, -0.1);
    else if (J.fixed && J.n === 0) put(J.sinks ? 'sinks' : 'out', lever, 0.15, -0.1);
    else {
      if (!J.fixed && J.n < J.all) put('pump', lever, 0.15, -0.1);
      if (J.n > 0 && ![2, 3].includes(conv().mend?.job)) put('down', at(KNOB), J.fixed ? 0.1 : 0.03, J.fixed ? -0.1 : -0.2);
    }
    return to;
  }

  // ------------------------------------------------------------ the motions
  const go = (kind, extra = {}) => R.act(kind, extra, at([0, 0.35, 0]), REACH, {quiet: kind === 'jack_pump'});
  const slide = (what) => (p) => at(fist(0), what === 'in' ? p : 1 - p);
  function begin(what) {
    g.toast = null;
    const o = {in: () => ({min: 0.6, aim: slide('in')}), out: () => ({min: 0.6, aim: slide('out')}), down: () => ({min: 0.35, along: [-1, 0], travel: 170, aim: (p) => at([KNOB[0] + 0.02 * Math.sin(-p * PI), KNOB[1] + 0.02 * Math.cos(p * PI), KNOB[2] + 0.02])})}[what];
    act = o ? lead.begin({what, ...o()}) : lead.hold({what, want: S.a, acc: 0});
    const mine = act;
    hand.to(() => (what === 'pump' ? at(fist(S.a)) : mine.aim(mine.p)), () => act === mine, what === 'down' ? 0.01 : 0.014);
    R.sfx('nodeGrip', {gain: 0.4, at: at(fist(S.a))});
    return true;
  }
  /** The motion is made: the core hears of it. */
  function made(a) {
    act = null;
    if (a.what === 'down') {
      if (!go('jack_down').ok) return;
      R.sfx('nodePin', {gain: 0.5, at: at(KNOB)}); R.sfx('nodeSteam', {gain: 0.5, at: at(KNOB)}); S.sank = true;
      return;
    }
    const on = a.what === 'in';
    if (!go('jack_slide', {on}).ok) return;
    S.s = on ? 1 : 0; R.sfx('nodeStop', {gain: 0.4, at: at([0, 0.02, 0])});
    if (on && g.keys.has('KeyE')) begin('pump'); // E that stays down goes on
  }
  /** The lever: a stroke down gives oil by quarters, a stroke up is empty. */
  function pump(a, dt) {
    const [, my] = lead.moved(a), load = J.n >= J.free, was = S.a;
    a.want = clamp(clamp(a.want - my / STROKE), was - 0.35, was + 0.35);
    S.a = clamp(was + clamp(a.want - was, -dt / UP_S, dt / (load ? LOAD_S : FREE_S)));
    a.acc = Math.min(0.5, a.acc + Math.max(0, S.a - was));
    if (a.acc < 0.25) return;
    const r = go('jack_pump');
    if (!r.ok) return; // the oil is not through yet: the same quarter in the next step
    a.acc -= 0.25; R.sfx(load ? 'nodeOil' : 'nodeTooth', {gain: load ? 0.35 : 0.22, at: at(AXLE)});
    if (r.touch) R.sfx('nodeStop', {gain: 0.6, at: at([0, S.top, 0])});
    if (r.up) { act = null; S.rise = g.t + 0.7; R.sfx('nodeLock', {gain: 0.8, at: at(AXLE)}); R.toast('Колесо висит', 'теперь его можно снять', 3); }
  }
  function work(dt) {
    const a = act;
    if (!a) return;
    if (!knee.on || knee.moving || J.at !== 'truck') { act = null; return; }
    if (a.auto) { a.p = clamp(a.p + a.auto * dt); if (a.p >= 1) made(a); else if (a.p <= 0) act = null; return; }
    if (!g.keys.has('KeyE')) {
      lead.back(a);
      // Let go: past the middle it slides on, before it comes back.
      if (a.what === 'in' || a.what === 'out') a.auto = a.p > 0.55 ? 2.8 : -3.2; else act = null;
      return;
    }
    if (a.what === 'pump') pump(a, dt); else { lead.push(a, lead.moved(a), dt); if (a.p >= 0.985) made(a); }
    // The eyes stay on the jack while the lever goes, the free dot goes with the hand.
    lead.follow(a, a.what === 'pump' ? (R.free.on ? at(fist(S.a)) : at([0, 0.42, 0.05])) : a.aim(a.p), dt);
  }
  function kneel(then) {
    S.fov = Math.max(60, view.camera?.fov ?? 75);
    if (!knee.down('jack', R.vehicles.toSys(truck.id, EYE), at([0, 0.32, 0.05]))) { R.toast('Подойдите ближе'); return true; }
    S.then = then;
    return true;
  }
  /** Where the drawn thing was let go: ours comes to rest from there. */
  function slip(m) {
    const p = V(), q = new THREE.Quaternion(), eye = R.game.camera().eye; m.decompose(p, q, V());
    S.slip = {p: [p.x + eye[0], p.y + eye[1], p.z + eye[2]], q, t: 0};
  }
  /** Out of the hand to its place before the bracket. */
  function set() {
    const h = ctx.held;
    if (!h || rig.cur) return true;
    return ctx.play(placeMove(rig, {kind: h.kind, data: h.data, release: true, to: () => ({p: S.P.p0, q: S.P.q}), s: 0.8, run: () => {
      h.group.updateWorldMatrix(true, false);
      const m = h.group.matrixWorld.clone(), ok = R.act('jack_set', {}, S.P.p0, REACH).ok;
      ctx.adopt(false); store.sync();
      if (!ok) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return; }
      Object.assign(S, {s: 0, a: 0, v: 0, top: REST, touch: false}); slip(m);
      R.sfx('hand_set', {kind: h.kind, gain: 0.6, at: S.P.p0}); R.sfx('nodeThump', {gain: 0.25, at: S.P.p0});
      if (g.keys.has('KeyE')) S.then = 'in';
    }}));
  }
  /** From the ground into the hand: for that moment it is drawn as a thing. */
  function take() {
    if (rig.cur) return true;
    store.place('jacktruck', [{d: J.thing, p: S.P.p0, q: S.P.q, mid: at([0, 0.3, 0.04], 0), r: 0.2, may: true, take: ['jack_take', {}], say: () => ['Домкрат', 'E — взять']}]);
    S.lent = g.t;
    return ctx.takeThing(store.get(J.thing.id));
  }
  function stow() {
    const h = ctx.held;
    if (!h || rig.cur) return true;
    const to = () => { const b = box(), f = b.f; return {p: f.toSys(b.p), q: new THREE.Quaternion(f.q[1], f.q[2], f.q[3], f.q[0]).multiply(b.q)}; };
    return ctx.play(placeMove(rig, {kind: h.kind, data: h.data, release: true, to, s: 0.8, run: () => {
      h.group.updateWorldMatrix(true, false);
      const m = h.group.matrixWorld.clone(), ok = R.act('jack_stow', {}, boxSys(), REACH).ok;
      ctx.adopt(false); store.sync();
      if (!ok) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return; }
      J = conv()?.jack ?? J;
      store.rename(h.id, J.thing.id); fill(true); store.settle(J.thing.id, m, 0.16);
      R.sfx('hand_set', {kind: h.kind, gain: 0.6, at: boxSys()});
    }}));
  }

  // ------------------------------------------------------------ keys and words
  const HANDS = ['KeyE', 'KeyF', 'KeyX', 'KeyG'];
  const mine = () => knee.on || R.mine('jack');
  function press(code) {
    if (!J) return false;
    if (knee.on && STEPS.includes(code)) return true;
    if (knee.on && RISE.includes(code)) { act = S.then = null; knee.up(); return true; }
    if (knee.on && (knee.moving || act)) return HANDS.includes(code);
    const l = look;
    if (!l) return knee.on && code === 'KeyE';
    if (!mine()) return false;
    if (code === 'KeyF' && l.what === 'in') return take();
    if (code === 'KeyF' && l.what === 'pump' && J.n === 0) { if (!knee.on) return kneel('back'); begin('out'); act.auto = 2; return true; }
    if (code !== 'KeyE' && !(code === 'KeyX' && ['set', 'stow'].includes(l.what))) return false;
    if (ctx.held && ctx.two(ctx.held.kind)) { R.toast('Руки заняты', 'X — поставить'); return true; }
    switch (l.what) {
      case 'box': { const e = store.get(J.thing.id); return e?.where === 'placed' ? ctx.soon(() => ctx.takeThing(e)) : true; }
      case 'stow': return stow();
      case 'set': return knee.on ? set() : kneel('set');
      case 'take': return take();
      case 'in': case 'pump': case 'down': case 'out': return knee.on ? begin(l.what) : kneel(l.what);
      default: return true;
    }
  }
  function prompt() {
    if (!J) return null;
    if (act) {
      if (act.what === 'pump') return [J.n < J.free ? 'Качайте: головка идёт к скобе' : 'Качайте: машина поднимается', `мышь ↓ и ↑ · ${R.squares(J.n / J.all)}`];
      return {in: ['Под скобу', 'мышь от себя ↑'], out: ['Из-под машины', 'мышь к себе ↓'], down: ['Клапан', 'мышь ←']}[act.what];
    }
    if (!look) return knee.ready ? [J.sinks ? 'Машина опускается' : 'Домкрат', 'C — встать'] : null;
    if (!mine()) return null;
    return {
      box: ['E — взять домкрат', 'поднять угол машины'], stow: ['E — вернуть домкрат в ящик', ''], take: ['E — забрать домкрат', 'его место в ящике «Рыси»'],
      set: ['E — поставить домкрат', 'перед скобой, впереди колеса'], in: ['Держите E — задвинуть под скобу', 'F — забрать'],
      pump: ['Держите E — качать рычаг', J.n > 0 ? R.squares(J.n / J.all) : 'мышь вниз и вверх · F — вытянуть'], down: ['Держите E — открыть клапан', J.fixed ? 'машина встанет на колесо' : 'машина опустится'],
      out: ['Держите E — вытянуть домкрат', ''], sinks: ['Машина опускается', ''],
    }[look.what];
  }

  // ------------------------------------------------------------ each step
  /** What of it lies in the open tool box. */
  function fill(now = false) {
    const id = wheel.frame && J?.at === 'box' && (now || wheel.open > 0.05) ? J.thing.id : '';
    if (id === S.box) return;
    S.box = id;
    store.place('jackbox', id ? [{d: J.thing, ...box(), r: 0.2, may: true, take: ['jack_take', {was: id}], say: () => ['Домкрат', 'E — взять']}] : []);
  }
  function stand(dt) {
    const to = J.under ? 1 : 0;
    if (act && act.what !== 'pump' && act.what !== 'down') S.s = act.what === 'in' ? act.p : 1 - act.p; else S.s += clamp(to - S.s, -dt * 3, dt * 3);
    if (act?.what !== 'pump') S.a = Math.max(0, S.a - dt / 0.3);
    S.v = act?.what === 'down' ? act.p : J.sinks ? 1 : Math.max(0, S.v - dt * 3);
    // The head goes to the bracket, then the truck goes with it; the valve lets both down.
    const h = Math.max(REST, gap()), load = J.under && (J.n >= J.free || J.sinks), want = load ? h : J.under ? REST + (h - REST) * J.n / J.free : REST;
    if (!load) S.touch = false;
    if (S.touch) S.top = h; else { S.top += clamp(want - S.top, -dt * 0.3, dt * 0.6); if (load && Math.abs(want - S.top) < 0.004) S.touch = true; }
    if (S.sank && !J.sinks) {
      S.sank = false; R.sfx('nodeThump', {gain: 0.7, at: at([0, 0.1, 0])});
      if (J.fixed && knee.ready && !act && g.keys.has('KeyE')) begin('out');
    }
  }
  /** The free mouse: the jack at both its places, its lever down and the bracket over it are whole in the picture. */
  function freely(dt) {
    const pts = [];
    for (const x of [-0.14, 0.14]) for (const y of [0, 0.74]) for (const z of [-0.1, J.out + 0.12]) pts.push(at([x, y, z], 1));
    return R.free.frame({key: 'jack', home: knee.home, pts}, dt);
  }
  // While it is in the hand its places are something under the dot: no outline of where X would put it.
  ctx.addFocus((eye, to) => { if (J && look && ['set', 'stow'].includes(look.what)) to.push({kind: 'jackplace', id: look.what, p: look.p, r: look.r, reach: REACH, sure: true, lines: prompt, press}); });

  return {
    press, prompt, knee,
    get look() { return look; }, get act() { return act; }, get state() { return S; },
    /** What the one at the wheel has to do with it first, in words; '' when nothing. `up`: this job needs the wheel to hang. */
    wants(up, over) {
      const j = conv()?.jack;
      if (!j) return '';
      if (up && !j.holds) return {box: 'Сначала домкрат: он в ящике «Рыси»', hand: 'Домкрат — под скобу на углу, впереди колеса', away: 'Сначала домкрат: вы его где-то оставили'}[j.at] ?? (j.under ? 'Поднимите машину: качайте домкрат' : 'Задвиньте домкрат под скобу');
      return over ? (j.n > 0 ? 'Колесо на месте: опустите домкрат' : j.under ? 'Вытяните домкрат из-под машины' : j.at === 'truck' ? 'Заберите домкрат' : 'Колесо на месте') : '';
    },
    step(dt) {
      const c = conv();
      J = c?.jack ?? null; look = null; knee.step(dt, !act); hand.step(dt);
      const id = c?.mend && c.trucks.find((t) => t.hurt)?.car;
      truck = (id && R.vehicles.byId(id)) || null;
      if (!J) { fill(); if (S.lent != null) store.unplace('jacktruck'); S.P = S.lent = act = null; if (knee.on) knee.up(); return; }
      if (truck && (J.at !== 'truck' || !S.P)) S.P = places();
      if (S.lent != null && (J.at !== 'truck' || (!R.hands.busy && g.t - S.lent > 0.3))) { S.lent = null; store.unplace('jacktruck'); }
      fill();
      if (knee.on && !truck) knee.up();
      if (J.at === 'truck' && truck) stand(dt);
      if (able() && !act) { const t = targets(); if (t.length) look = R.gaze(t, 'jack'); }
      if (S.then && !knee.on) S.then = null;
      if (S.then && knee.ready && !rig.cur) {
        const what = S.then; S.then = null;
        if (what === 'set') set(); else if (what === 'back') { begin('out'); act.auto = 2; } else if (g.keys.has('KeyE') && J.at === 'truck') begin(what);
      }
      if (truck) work(dt); else act = null;
      if (S.rise && g.t > S.rise) { S.rise = 0; if (knee.on) knee.up(); }
      if (knee.ready && !act && J.at === 'hand' && !rig.cur && !S.then && J.fixed) knee.up();
      if (knee.ready && truck && freely(dt)) S.narrow = true;
      else if (knee.on) { g.fovAdd = (g.fovAdd ?? 0) + (Math.min(0, VIEW - S.fov) - (g.fovAdd ?? 0)) * (1 - Math.exp(-dt * 5)); S.narrow = true; } else if (S.narrow) { S.narrow = false; g.fovAdd = 0; }
      own.lever.material = look && ['in', 'pump', 'out', 'take'].includes(look.what) ? lit() : solid(); own.knob.material = look?.what === 'down' ? lit() : solid();
      if (S.slip && (S.slip.t += dt / 0.16) >= 1) S.slip = null;
    },
    draw(eye) {
      const on = !!J && !!truck && !!S.P && J.at === 'truck' && S.lent == null, G = own.root;
      G.visible = on;
      if (on) {
        const p = at([0, 0, 0]), s = S.slip, k = s ? s.t * s.t * (3 - 2 * s.t) : 1;
        G.position.set(...p.map((v, i) => (s ? s.p[i] + (v - s.p[i]) * k : v) - eye[i])); G.quaternion.copy(S.P.q); if (s) G.quaternion.slerpQuaternions(s.q, S.P.q, k);
        own.pose(S.top, S.a * DOWN, S.v * PI * 0.9);
      }
      // The place of the next move blinks, its ring looks at the eyes.
      const m = conv()?.mend, need = !!m?.kit && !!J, p = !need || act || !S.P || !truck ? null
        : J.at === 'box' ? (!J.fixed && S.box ? boxSys() : null) : J.at === 'hand' ? (J.fixed ? boxSys() : at([0, 0.03, 0], 0))
          : J.at !== 'truck' || S.lent != null || J.sinks || (J.holds && !J.fixed) ? null : J.fixed && J.n > 0 ? at(KNOB) : at(fist(S.a));
      const v = p && sub(eye, p), d = v ? Math.hypot(...v) : 99;
      ring.visible = d < 7 && Math.sin(g.t * 6) > -0.35;
      if (!ring.visible) return;
      const n = V(...v).normalize();
      ring.position.set(-v[0], -v[1], -v[2]).addScaledVector(n, 0.05); ring.quaternion.setFromUnitVectors(V(0, 0, 1), n); ring.scale.setScalar((J.at === 'hand' || J.at === 'box' ? 0.09 : 0.034) * (1 + 0.06 * Math.sin(g.t * 6)));
    },
    /** For the bots: what comes next with it, where to look, and how the mouse goes. */
    next() {
      const c = conv();
      if (!J || !c) return null;
      const what = J.at === 'box' ? (J.fixed ? 'done' : 'box') : J.at === 'hand' ? (J.fixed ? 'stow' : 'set') : J.at !== 'truck' ? 'away' : !J.under ? (J.fixed ? 'take' : 'in') : J.sinks ? 'sinks' : J.fixed ? (J.n > 0 ? 'down' : 'out') : J.holds ? 'holds' : 'pump';
      const lies = J.at === 'away' && store.list.find((e) => e.kind === J.thing.kind);
      const p = {away: lies && (() => lies.mid ?? lies.sys), box: boxSys, stow: boxSys, set: () => at([0, 0.2, 0], 0), down: () => at(KNOB)}[what] ?? (S.P && J.at === 'truck' ? () => at(fist(S.a)) : null);
      return {what, p: p?.() ?? null, act: act?.what ?? null, way: act?.chord ?? null, a: S.a, n: J.n, all: J.all, top: +S.top.toFixed(3), gap: truck && S.P ? +gap().toFixed(3) : null};
    },
  };
}
