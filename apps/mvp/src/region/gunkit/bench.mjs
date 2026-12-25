// The portable micro-bench where it stands (ADR 0091): a case that is unfolded
// by hand and holds a weapon by its rail while its units come off and go on
// one by one. The dot picks the real unit, the hand takes it by itself and
// moves it the way its joint allows (gunkit/ways.mjs); E is held as long as
// the hand works, let go too early it gives the unit back. The screen in the
// lid says the next step. What is on the weapon and what lies in the pack is
// the core's (crates/cascade-core/src/mvp/region/gunkit.rs): the page asks
// for one act at the end of each motion.
//
// Two frames: the case's own (gunkit/things.mjs: +z looks to the player) and
// the weapon's (−z the muzzle). In the clamps the weapon lies on its right
// side, the muzzle to the left, its top away from the player.
import * as THREE from 'three';
import {Kit, P, cyl, ring, solid, lit, once, ghostMaterial, low} from '../forge/kit.mjs';
import {takeMove, placeMove} from '../hands/moves.mjs';
import {easeIO, grip, isTwo, SMALL, PALM_Y, POSES} from '../hands/rig.mjs';
import {shapeHit} from '../hands/ray.mjs';
import {CASE, SCREEN, lieOf} from './things.mjs';
import {thingBox} from '../things.mjs';
import {createBenchScreen} from './screen.mjs';
import {createKnee, STEPS, RISE} from './knee.mjs';
import {WAYS, ORDER, BACK, wayM, gripOf} from './ways.mjs';
import {lookOf, unitOf, piecesOf, jointAt, restOf, ease, buttGeo} from './shapes.mjs';
import {wholeOf} from '../forge/parts.mjs';
import {dist, clamp} from '../../game/math.mjs';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), X = V(1, 0, 0);
const kOf = (w) => Math.exp(Math.log(SMALL) * (1 - Math.min(1, w * 1.15)));
/** Where the zero of a weapon is over the case, and how far its top leans up from lying flat. */
const LAY = {p: [0.12, 0.158, -0.01], tip: 14 * PI / 180};
const WEAPON = new THREE.Matrix4().makeBasis(V(0, -Math.cos(LAY.tip), -Math.sin(LAY.tip)), V(0, Math.sin(LAY.tip), -Math.cos(LAY.tip)), V(1, 0, 0)).setPosition(...LAY.p);
/** Where the two clamps hold each weapon: along it, the half of its thickness, the height of its rail. */
const HOLDS = {pistol: {z: [-0.066, 0.03], side: 0.0165, rail: 0.058}, smg: {z: [-0.19, -0.02], side: 0.031, rail: 0.078}};
const HOLD = {z: [-0.245, -0.03], side: 0.034, rail: 0.078};
/** The test at the right of the deck: its button, its three lamps. */
const BUTTON = [0.112, CASE.deck + 0.004, 0.1], LAMPS = [0.15, 0.17, 0.19].map((x) => [x, CASE.deck + 0.004, 0.106]), CHECK_S = 1.2;
/** The case lies lower than this over the feet: one kneels to it. */
const LOW = 0.55;
/** How the right hand lies on a unit, in the case's axes: where the fingers point and where the back of the hand looks. */
const ALONG = [[-0.10, -0.55, -0.83], [0.12, 0.83, -0.55]], ACROSS = [[-0.86, -0.50, -0.06], [-0.46, 0.88, 0.04]];

// ------------------------------------------------------------ what moves on the case

const clampBase = () => {
  const K = new Kit();
  K.box([-0.024, 0.003, -0.122], [0.024, 0.019, 0.036], P.white, 0.004);
  K.box([-0.0245, 0.006, -0.05], [0.0245, 0.0135, -0.033], P.graph, 0.001);
  for (const x of [-1, 1]) K.add(cyl(0.0045, 0.003, 0.0008, 12), P.dark, {p: [x * 0.016, 0.0178, 0.027]});
  // The knob that a hand would turn, and the sleeve of the hook at the far end.
  K.z([[0, 0], [0.0088, 0.0006], [0.0096, 0.003], [0.0096, 0.0115], [0.0082, 0.0142], [0, 0.0142]], P.orange, 0.034, [0, 0.011], 22);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; K.add(cyl(0.0012, 0.009, 0.0004, 6), P.graph, {r: [PI / 2, 0, 0], p: [Math.cos(a) * 0.0095, 0.011 + Math.sin(a) * 0.0095, 0.037]}); }
  K.box([-0.0125, 0.016, -0.121], [0.0125, 0.052, -0.099], P.graph, 0.003);
  return K.merge();
};
/** The cradle under a weapon: a tilted pad of rubber on two short posts. Its zero: the middle of the pad's top. */
const clampPad = () => {
  const K = new Kit();
  K.box([-0.021, -0.014, -0.045], [0.021, -0.004, 0.045], P.steel, 0.002); K.box([-0.0195, -0.0055, -0.0435], [0.0195, 0, 0.0435], P.rubber, 0.002);
  for (let i = 0; i < 5; i++) K.box([-0.0197, -0.0008, -0.036 + i * 0.0165], [0.0197, 0.0006, -0.0315 + i * 0.0165], P.mat, 0.0005);
  K.all({r: [LAY.tip, 0, 0]});
  for (const z of [-0.026, 0.022]) K.add(cyl(0.0062, 0.05, 0.0012, 16), P.steel, {p: [0, -0.058, z]});
  return K.merge();
};
/** The hook over the rail: a post, an arm to the viewer, a lip with rubber. Its zero: where the lip meets the rail. */
const clampHook = () => {
  const K = new Kit();
  K.box([-0.0095, -0.082, -0.028], [0.0095, 0.012, -0.012], P.steel, 0.002);
  K.box([-0.0125, -0.0015, -0.03], [0.0125, 0.017, -0.001], P.white, 0.003); K.box([-0.0125, 0.0125, -0.003], [0.0125, 0.017, 0.0095], P.white, 0.0018);
  K.box([-0.0115, 0.0005, -0.0015], [0.0115, 0.0125, 0.0012], P.rubber, 0.0008);
  K.box([-0.0085, 0.0166, -0.024], [0.0085, 0.0178, -0.008], P.orange, 0.0005);
  return K.merge();
};
/** The lamp's arm: two rods that slide out of the lid's edge, and the head on them. */
const lampRods = () => { const K = new Kit(); for (const x of [-1, 1]) K.z([[0, 0], [0.0042, 0], [0.0042, 0.168], [0.003, 0.17], [0, 0.17]], P.steel, -0.17, [x * 0.066, 0], 14); K.box([-0.082, -0.006, -0.008], [0.082, 0.006, 0.006], P.graph, 0.002); return K.merge(); };
const lampHead = () => {
  const K = new Kit();
  K.box([-0.118, -0.0075, 0], [0.118, 0.0075, 0.062], P.white, 0.004); K.box([-0.106, -0.0088, 0.012], [0.106, -0.0066, 0.05], P.lamp, 0.0008);
  for (const x of [-1, 1]) K.x([[0, 0], [0.0078, 0], [0.0078, 0.016], [0, 0.016]], P.graph, x * 0.066 - 0.008, [0, 0], 16);
  for (let i = 0; i < 9; i++) K.box([-0.084 + i * 0.0205, 0.0072, 0.014], [-0.076 + i * 0.0205, 0.0086, 0.05], P.panel, 0.0005);
  return K.merge();
};
const buttonRing = () => { const K = new Kit(); K.add(ring(0.0168, 0.021, 0.0052, 0.0012, 32), P.steel); return K.merge(); };
const buttonCap = (on) => { const K = new Kit(); K.add(cyl(0.0158, 0.0092, 0.0018, 30), on ? P.on : P.green); K.add(cyl(0.0105, 0.0006, 0.0002, 24), on ? P.white : {c: 0xcff5dd, r: 0.5}, {p: [0, 0.009, 0]}); return K.merge(); };
const lampDot = (on) => { const K = new Kit(); K.add(cyl(0.0058, 0.0032, 0.001, 18), P.graph); K.add(cyl(0.0042, 0.0042, 0.0012, 16), on ? P.on : P.off); return K.merge(); };

// ------------------------------------------------------------ the part

export function createBench(R) {
  const {g, view} = R, ctx = R.hands.ctx, {rig, store} = ctx, D = {forge: R.data.forge, kit: R.data.gunkit}, T = D.kit.bench;
  const knee = createKnee(R), cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

  // ---- one set of moving things for the bench that is worked on
  const root = new THREE.Group(), lidRoot = new THREE.Group(), gunRoot = new THREE.Group();
  root.name = 'gunkit'; lidRoot.name = 'gunkit:lid'; gunRoot.name = 'gunkit:gun';
  const add = (to, key, make) => { const m = new THREE.Mesh(once(`gunkit:${key}`, make), solid()); m.name = `gunkit:${key}`; to.add(m); return m; };
  const arms = [0, 1].map(() => { const a = new THREE.Group(); root.add(a); return {root: a, base: add(a, 'base', clampBase), pad: add(a, 'pad', clampPad), hook: add(a, 'hook', clampHook)}; });
  add(root, 'ring', buttonRing).position.set(...BUTTON);
  const button = add(root, 'cap0', () => buttonCap(false)); once('gunkit:cap1', () => buttonCap(true)); button.position.set(...BUTTON);
  const dots = LAMPS.map((p) => { const m = add(root, 'dot0', () => lampDot(false)); m.position.set(...p); return m; }); once('gunkit:dot1', () => lampDot(true));
  const rods = add(lidRoot, 'rods', lampRods), head = add(rods, 'head', lampHead);
  const screen = createBenchScreen(D, SCREEN.w, SCREEN.h);
  screen.mesh.position.set(...SCREEN.at); screen.mesh.rotation.x = PI / 2; lidRoot.add(screen.mesh);
  gunRoot.matrixAutoUpdate = false; gunRoot.matrix.copy(WEAPON); root.add(gunRoot);
  const none = once('gunkit:none', () => new Kit().box([-0.001, -0.001, -0.001], [0.001, 0.001, 0.001], P.dark, 0).merge());
  const ghost = new THREE.Mesh(none, ghostMaterial()); ghost.matrixAutoUpdate = false; ghost.visible = false; ghost.userData.noCast = true; gunRoot.add(ghost);
  const fly = new THREE.Mesh(none, solid()); fly.matrixAutoUpdate = false; fly.visible = false; gunRoot.add(fly);
  root.visible = lidRoot.visible = false; view.scene.add(root, lidRoot);
  let lampLight = null, lit0 = null; // the flash of the arms is borrowed for the work lamp: a light more would cost every surface of the world

  const S = {id: null, e: null, k: 0, on: false, gun: null, L: null, key: '', dir: 'off', jaw: 0, press: 0, lamps: 0, lampT: 0, joints: {stock: 0, front: 0, slide: 0}, open: null, wait: null, tap: null};
  let units = [], job = null;
  const st = () => R.st.gunkit ?? {benches: {}};
  const entries = () => store.list.filter((e) => e.kind === T.thing);
  const isOpen = (e) => !!e?.data.module?.open;

  // ---- frames
  const v = V(), v2 = V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), B = new THREE.Matrix4(), sc = V();
  const sysOf = (p, e = S.e) => { v.set(p[0], p[1], p[2]).applyQuaternion(e.q); return [e.sys[0] + v.x, e.sys[1] + v.y, e.sys[2] + v.z]; };
  const inCase = (s, e = S.e) => { v.set(s[0] - e.sys[0], s[1] - e.sys[1], s[2] - e.sys[2]).applyQuaternion(q0.copy(e.q).invert()); return [v.x, v.y, v.z]; };
  /** A point of the weapon in the case's axes. */
  const onCase = (p) => { v2.set(p[0], p[1], p[2]).applyMatrix4(WEAPON); return [v2.x, v2.y, v2.z]; };
  /** Where a weapon lies in the clamps as a thing: {p: the middle of its underside, zero: its own, both system points, q}. */
  const cradle = (d) => {
    M.copy(WEAPON).multiply(M2.copy(lieOf(d.kind)).invert()).decompose(v2, q1, sc);
    const zero = sysOf([v2.x, v2.y, v2.z]), c = thingBox(d.kind, d)?.mid;
    if (c) v2.add(v.set(...c).applyQuaternion(q1));
    return {p: sysOf([v2.x, v2.y, v2.z]), zero, q: S.e.q.clone().multiply(q1)};
  };
  const isLow = (e = S.e) => g.frame.toLocal(e.sys)[1] - g.body.pos[1] < LOW;
  /** Where the eyes go to over a case on the ground, and what they look at. */
  const kneelTo = (e) => knee.down(e.id, sysOf([-0.06, 0.74, 0.56], e), sysOf([0, 0.13, -0.02], e));

  // ---- names and what is where
  const slotName = (kind, slot) => (slot === 'stock' ? 'Приклад' : D.forge.weapons[kind]?.slots.find((s) => s.slot === slot)?.name ?? slot);
  const partOf = (slot) => S.L?.ps.find((p) => p.slot === slot)?.id;
  const onIt = (slot) => (slot === 'stock' ? !!S.L?.butt && !S.L.off : !!S.L?.on(slot));
  /** Put together here and checked: it only waits to be taken. */
  const whole = () => !!S.L && S.dir === 'on' && !S.L.loose && !missing().length;
  const missing = () => ORDER.filter((s) => (s === 'stock' ? S.L.off : T.need.includes(s) && !S.L.on(s)));
  /** What the player carries that fits a free place of this weapon: slot → thing. */
  function carried() {
    const out = new Map(), p = R.st.person ?? {}, L = S.L;
    if (!L) return out;
    const slots = D.forge.weapons[L.kind].slots;
    for (const d of [p.hand, ...(p.back?.items ?? [])]) {
      const m = d?.module;
      if (!m || d.kind !== 'part' || m.job) continue;
      let slot = null;
      if (m.type === 'piece') { if (L.off && m.of === L.body) slot = 'stock'; } else if (m.type === 'part' && !m.dead) { const s = D.forge.parts[m.part]?.slot; if (s && !L.on(s) && slots.some((x) => x.slot === s && x.opts.includes(m.part))) slot = s; }
      if (slot && !out.has(slot)) out.set(slot, d);
    }
    return out;
  }
  /** Why a unit cannot come off now, or go on; '' when it can (the core says the same). */
  function holdsOff(slot) {
    if (slot === 'stock') return '';
    if (slot === 'coil' && onIt('cell')) return 'сначала снимите ячейку: катушка под током';
    const x = S.L.ps.find((p) => p.slot !== slot && (D.forge.parts[p.id].needs ?? []).includes(slot));
    return x ? `сначала снимите ${WAYS[x.slot].acc}` : '';
  }
  function holdsOn(slot, d) {
    if (slot === 'stock') return '';
    const n = (D.forge.parts[d.module.part].needs ?? []).find((s) => !onIt(s));
    return n ? `сначала поставьте ${WAYS[n].acc}` : '';
  }
  /** The weapon that goes into the clamps: from the hand, else what is carried in parts, else from a mount, first the one that does not fold. */
  function weaponAtHand() {
    const p = R.st.person ?? {}, w = D.forge.weapons, may = (d) => d && w[d.kind] && !d.folded && !(d.owner && d.owner !== 'player' && !d.stolen);
    if (may(p.hand)) return {d: p.hand, from: 'hand'};
    const inPack = (p.back?.items ?? []).filter((d) => may(d) && lookOf(D, d)?.apart);
    if (inPack.length) return {d: inPack[0], from: 'pack'};
    const l = ['sling', 'sling2', 'hip'].filter((m) => may(p[m])).map((m) => ({d: p[m], from: m}));
    return l.find((x) => !lookOf(D, x.d).fold) ?? l[0] ?? null;
  }

  /**
   * What the bench asks for now: {do, unit, say, sub, tone}. One answer for
   * the screen, the visor and the bot.
   */
  function next() {
    if (!S.gun) { const w = weaponAtHand(); return {do: 'clamp', say: 'Поставьте оружие', sub: w ? 'E на зажимы' : 'возьмите оружие в руку'}; }
    const L = S.L, have = carried(), miss = missing();
    if (S.dir === 'off') {
      const cm = S.gun.cm ?? 0, room = R.st.person?.back?.cap_cm ?? 0, unit = BACK.find((s) => onIt(s) && !holdsOff(s));
      if (miss.length && room && cm <= room) return {do: 'take', say: 'Влезет в рюкзак', sub: 'E по корпусу: забрать', tone: 'good', also: unit};
      if (unit) return {do: 'off', unit, say: `Снимите ${WAYS[unit].acc}`, sub: 'держите E на узле'};
      return {do: 'take', say: 'Разобрано', sub: 'E по корпусу: забрать', tone: 'good'};
    }
    const unit = ORDER.find((s) => !onIt(s) && have.has(s) && !holdsOn(s, have.get(s)));
    if (unit) return {do: 'on', unit, say: `Поставьте ${WAYS[unit].acc}`, sub: WAYS[unit].say};
    if (miss.length) return {do: 'none', unit: miss[0], say: `Не хватает ${WAYS[miss[0]].gen}`, sub: 'этого узла у вас нет', tone: 'warn'};
    if (L.loose) return {do: 'check', say: 'Нажмите «Проверка»', sub: 'кнопка справа, держите E'};
    return {do: 'take', say: 'Готово: стреляет', sub: 'E по оружию: забрать', tone: 'good'};
  }

  // ---- the weapon in the clamps, every piece a mesh of its own
  const pool = [];
  function build() {
    const d = S.gun, L = d && lookOf(D, d), key = L ? L.key : '';
    if (key === S.key && (S.gunId ?? null) === (d?.id ?? null)) { S.L = L; return; }
    const fresh = (S.gunId ?? null) !== (d?.id ?? null);
    S.L = L; S.key = key; S.gunId = d?.id ?? null; units = [];
    const ps = L ? piecesOf(L) : [];
    while (pool.length < ps.length) { const m = new THREE.Mesh(none, solid()); m.matrixAutoUpdate = false; gunRoot.add(m); pool.push(m); }
    pool.forEach((m, i) => { m.visible = i < ps.length; });
    ps.forEach((p, i) => {
      const u = unitOf(D, L, p.slot, p.piece), m = pool[i];
      m.geometry = u.geo; m.name = `gunkit:${p.slot}${p.piece ? `:${p.piece}` : ''}`;
      units.push({slot: p.piece === 'stock' && L.butt ? 'stock' : p.slot, piece: p.piece, joint: p.joint, mesh: m, geo: u.geo, at: u.at, id: L.ps.find((x) => x.slot === p.slot).id});
    });
    if (fresh) { S.dir = L && (L.apart || L.loose) ? 'on' : 'off'; if (L) Object.assign(S.joints, restOf(L)); }
  }
  /** Long axis and thickness of a unit in the weapon's axes, for the dot: {a, b, r}. */
  function axisOf(slot, geo, at) {
    const b = geo.boundingBox, c = [0, 1, 2].map((i) => (b.min.getComponent(i) + b.max.getComponent(i)) / 2 + at[i]), h = [0, 1, 2].map((i) => (b.max.getComponent(i) - b.min.getComponent(i)) / 2);
    if (slot === 'barrel' || slot === 'muzzle' || slot === 'coil') { c[0] = 0; c[1] = 0.03; }
    if (slot === 'body') return {a: [0, 0.02, -0.27], b: [0, 0.0, 0.06], r: 0.034};
    const i = slot === 'cell' ? 1 : 2, r = clamp(Math.min(...[0, 1, 2].filter((k) => k !== i).map((k) => h[k])), 0.014, 0.034), a = c.slice(), e = c.slice();
    a[i] -= Math.max(0.004, h[i] - r); e[i] += Math.max(0.004, h[i] - r);
    return {a, b: e, r};
  }

  // ---- the hand on a unit
  /** A movement whose end the work decides: there in `on` s, back in `off` s when it is free. */
  function reach(o) {
    const c = {clip: 'bench', s: 1e4, at: 1, side: 1, both: false, stay: true, thing: o.thing, w: 0, free: false, end: o.end};
    const P = V(), Q = new THREE.Quaternion(), F = V();
    c.step = (_p, dt) => { c.w = c.free ? Math.max(0, c.w - dt / 0.26) : Math.min(1, c.w + dt / (o.on ?? 0.34)); if (c.free && c.w <= 0) c.t = c.s; };
    c.frame = (arm, _p, x) => {
      const h = o.at(P, Q); // P: the bar's middle, Q: the hand's turn, both in the camera's frame; the bar's radius
      if (!h || !S.e) return null;
      const w = easeIO(c.w);
      F.set(0, PALM_Y - h, -0.066).applyQuaternion(Q); P.sub(F);
      const lift = Math.sin(PI * w) * 0.03;
      x.W.lerp(P, w); x.Q.slerp(Q, w); x.W.y += lift;
      return {pose: c.w > 0.72 ? grip(h) : POSES.open, k: kOf(w), f: 0.4};
    };
    return c;
  }
  const A3 = new THREE.Matrix4(), HB = {along: basis(...ALONG), across: basis(...ACROSS)};
  function basis(f, b) { const z = V(-f[0], -f[1], -f[2]).normalize(), y = V(...b); y.addScaledVector(z, -y.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); }
  const camInv = new THREE.Quaternion();
  /** The hand's place on the unit of a job at the present share of its way. */
  function handAt(j, P, Q) {
    const w = wayM(j.slot, j.t, j.seat, j.axis, A3);
    v.set(...j.hold).applyMatrix4(j.m).applyMatrix4(WEAPON); // where its middle is now, on the case
    rig.toCam(sysOf([v.x, v.y, v.z]), P);
    Q.copy(j.slot === 'cell' ? HB.across : HB.along);
    if (w.tw) Q.premultiply(q1.setFromAxisAngle(X, w.tw));
    if (w.ry) Q.premultiply(q1.setFromAxisAngle(v.set(0, 0, 1), -w.ry * 0.45));
    Q.premultiply(S.e.q).premultiply(camInv.copy(rig.camQ).invert());
    return WAYS[j.slot].R;
  }

  // ---- the work itself
  /** From a unit's own axes to how it lies as a thing. */
  function lieFrom(slot, d) {
    const geo = d.module.type === 'piece' ? buttGeo(D, d) : wholeOf(D.forge, d.module);
    B.makeRotationY(PI / 2); B.setPosition(0, -geo.boundingBox.min.y, 0);
    return slot === 'stock' ? B.multiply(M2.makeTranslation(...unitAt(slot, d))) : B;
  }
  const unitAt = (slot, d) => unitOf(D, lookWith(slot, d), 'body', 'stock').at;
  /** The weapon as it will be with this unit on it. */
  function lookWith(slot, d) {
    if (slot === 'stock') return S.L.off ? lookOf(D, {...S.gun, module: {...S.gun.module, off: []}}) : S.L;
    return lookOf(D, {...S.gun, module: {...S.gun.module, parts: {...S.gun.module.parts, [slot]: {id: d.module.part, own: d.module.own}}}});
  }
  function busy() { return !!job || !!rig.cur || knee.moving || S.k < 1; }

  /** E held on a unit that is on the weapon. */
  function takeOff(slot) {
    const why = holdsOff(slot);
    S.dir = 'off'; // what the hand begins with is what the screen helps with
    if (why) return no(cap(why));
    const u = units.find((x) => x.slot === slot && (slot !== 'body'));
    if (!u) return true;
    if (ctx.held) { if (isTwo(ctx.held.kind)) return no('Руки заняты', 'X — поставить'); return ctx.stow({then: () => { if (!ctx.held && g.keys.has('KeyE')) takeOff(slot); }}); }
    const j = {what: 'off', slot, unit: u, seat: u.at, axis: [-u.at[0], 0.03 - u.at[1]], hold: gripOf(slot, u.geo), t: 1, m: new THREE.Matrix4(), mesh: u.mesh, done: false, back: false};
    wayM(slot, 1, j.seat, j.axis, j.m);
    return begin(j);
  }
  /** E held on a free place: the unit from the hand or out of the pack. */
  function putOn(slot) {
    const d = carried().get(slot);
    if (!d) return no(`${slotName(S.L.kind, slot)}: этого узла у вас нет`);
    const why = holdsOn(slot, d);
    S.dir = 'on';
    if (why) return no(cap(why));
    if (ctx.held?.id !== d.id) {
      if (ctx.held && isTwo(ctx.held.kind)) return no('Руки заняты', 'X — поставить');
      S.wait = {slot, id: d.id, t: g.t};
      return ctx.draw(d, {thing: d.id}, 'pack');
    }
    const L = lookWith(slot, d), u = slot === 'stock' ? unitOf(D, L, 'body', 'stock') : unitOf(D, L, slot);
    const j = {what: 'on', slot, d, seat: u.at, axis: [-u.at[0], 0.03 - u.at[1]], hold: gripOf(slot, u.geo), t: 0, m: new THREE.Matrix4(), mesh: fly, from: V(), fromQ: new THREE.Quaternion(), done: false, back: false};
    // From the palm: where it is drawn now, at its true size.
    const h = ctx.held.group; h.updateWorldMatrix(true, false); gunRoot.updateWorldMatrix(true, false);
    h.matrixWorld.decompose(j.from, j.fromQ, sc); j.from.divideScalar(sc.x);
    M.compose(j.from, j.fromQ, ONE).multiply(lieFrom(slot, d)).premultiply(M2.copy(gunRoot.matrixWorld).invert()).decompose(j.from, j.fromQ, sc);
    fly.geometry = u.geo;
    j.m.compose(j.from, j.fromQ, ONE);
    return begin(j);
  }
  function begin(j) {
    job = j; g.toast = null; ctx.leanFor(S.e.sys, 0.8);
    R.sfx('rustle', {gain: 0.14});
    j.clip = reach({at: (P, Q) => handAt(j, P, Q), thing: () => (j.what === 'on' && !j.gone ? 'hide' : false), end: () => { if (job === j) drop(); }});
    return ctx.play(j.clip);
  }
  /** The hand has gone: nothing of a job stays in the air. */
  function drop() {
    if (!job) return;
    if (job.what === 'off' && !job.gone && job.unit) wayM(job.slot, 1, job.seat, job.axis, job.unit.mesh.matrix);
    fly.visible = false; job = null;
  }
  const sy = V(), sq = new THREE.Quaternion();
  function work(dt) {
    const j = job, w = WAYS[j.slot], c = j.clip;
    if (!j.done && !j.back && !g.keys.has('KeyE')) { j.back = true; }
    const was = j.t;
    if (!c.free && c.w >= 1 && !j.done) {
      const way = (j.what === 'on' ? 1 : -1) * (j.back ? -2.2 : 1);
      j.t = clamp(j.t + way * dt / w.s, 0, 1);
      for (const [k, on, off] of w.cues) if ((was < k) !== (j.t < k)) { const s = j.t > was ? on : off; if (s) R.sfx(s, {gain: 0.6, at: sysOf(onCase(j.seat))}); }
    } else if (j.back && c.w < 1 && !c.free) c.free = true;
    const end = j.back ? (j.what === 'on' ? 0 : 1) : j.what === 'on' ? 1 : 0;
    if (!c.free && c.w >= 1 && Math.abs(j.t - end) < 1e-6) { if (j.back) c.free = true; else if (!j.done) finish(j); }
    // Where the unit is: on its way in the joint, or between the palm and the place before it.
    wayM(j.slot, j.t, j.seat, j.axis, j.m);
    if (j.what === 'on') {
      const k = easeIO(c.w);
      if (k < 1 && !j.gone) { j.m.decompose(sy, sq, sc); sy.lerpVectors(j.from, sy.clone(), k); sy.x -= Math.sin(PI * k) * 0.03; sq.copy(j.fromQ).slerp(q1.setFromRotationMatrix(j.m), k); j.m.compose(sy, sq, ONE); }
      fly.visible = !j.gone; fly.matrix.copy(j.m);
    } else if (!j.gone) j.unit.mesh.matrix.copy(j.m);
  }
  function finish(j) {
    j.done = true;
    const at = sysOf(onCase(j.seat)), bench = S.id;
    if (j.what === 'on') {
      const r = R.act('gunkit_on', {bench, thing: j.d.id}, at, T.reach);
      if (r.ok) { S.dir = 'on'; j.gone = true; fly.visible = false; ctx.adopt(false); store.sync(); look(); if (!missing().length && S.L.loose) R.sfx('forgeFine', {gain: 0.25, at}); } else { deny(); j.done = false; j.back = true; return; }
    } else {
      const r = R.act('gunkit_off', {bench, slot: j.slot}, at, T.reach);
      if (!r.ok) { deny(); j.done = false; j.back = true; return; }
      S.dir = 'off'; j.gone = true;
      // The thing it is now appears where the hand holds it, and goes with the hand.
      const d = R.st.person?.hand, e = d && store.entry(d);
      if (e) { gunRoot.updateWorldMatrix(true, false); place(e.group, M.copy(gunRoot.matrixWorld).multiply(j.m).multiply(lieFrom(j.slot, d).clone().invert())); }
      ctx.adopt(true); store.sync(); look();
    }
    j.clip.free = true;
  }
  /** A thing's group at a place of the scene, so the hand takes it from there. */
  function place(group, m) { view.scene.add(group); m.decompose(group.position, group.quaternion, group.scale); group.visible = true; group.updateMatrixWorld(true); }
  const deny = () => R.sfx('ui', {kind: 'deny', gain: 0.3});
  const no = (a, b = '') => { R.toast(a, b, 2.2); deny(); return true; };

  // ---- a weapon into the clamps and out of them
  function clampIt() {
    const w = weaponAtHand();
    if (!w) return no('Возьмите оружие в руку', 'целое или в разборе');
    if (ctx.held?.id !== w.d.id) {
      if (ctx.held && isTwo(ctx.held.kind)) return no('Руки заняты', 'X — поставить');
      S.wait = {clamp: w.d.id, t: g.t};
      return ctx.draw(w.d, {thing: w.d.id}, w.from === 'pack' ? 'pack' : w.from === 'hip' ? 'hip' : 'sling');
    }
    const h = ctx.held, L = lookOf(D, h.data);
    if (h.data.folded) return no('Сначала разложите оружие', 'F');
    S.jaw = Math.min(S.jaw, 0.01); S.jawTo = 0;
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, s: 0.72, to: () => cradle(h.data),
      run: () => {
        const r = R.act('gunkit_clamp', {bench: S.id, thing: h.id}, sysOf(onCase([0, 0, -0.1])), T.reach);
        if (!r.ok) return deny();
        S.dir = L?.apart || L?.loose ? 'on' : 'off'; S.jawTo = 1;
        ctx.adopt(false); store.sync(); look();
        R.sfx('hand_set', {kind: h.kind, gain: 0.4, at: S.e.sys}); R.sfx('gkClamp', {gain: 0.45, at: S.e.sys, delay: 0.05});
      },
    }));
  }
  function takeIt() {
    const L = S.L;
    if (L.loose && !missing().length) return no('Сначала проверка', 'кнопка справа, держите E');
    if (ctx.held) { if (isTwo(ctx.held.kind)) return no('Руки заняты', 'X — поставить'); return ctx.stow({then: () => { if (!ctx.held && S.gun) takeIt(); }}); }
    const gun = S.gun;
    S.jawTo = 0; R.sfx('gkClamp', {gain: 0.4, at: S.e.sys, s: 0.22});
    return ctx.play(takeMove(rig, {
      kind: gun.kind, data: gun, up: V(...ctx.upHere()), s: 0.62, share: 0.52, at: () => cradle(gun),
      run: () => {
        const at = cradle(gun), r = R.act('gunkit_take', {bench: S.id}, at.p, T.reach);
        if (!r.ok) { S.jawTo = 1; return deny(); }
        const d = R.st.person?.hand, e = d && store.entry(d), eye = rig.eye;
        if (e) place(e.group, M.compose(v2.set(at.zero[0] - eye[0], at.zero[1] - eye[1], at.zero[2] - eye[2]), at.q, ONE));
        ctx.adopt(true); store.sync(); look();
        R.sfx('hand_grab', {kind: gun.kind, gain: 0.5});
      },
    }));
  }
  // ---- the test
  function check() {
    const miss = missing();
    if (miss.length) return no(`Не хватает ${WAYS[miss[0]].gen}`);
    if (!S.L.loose) return no('Оружие проверено', 'E по оружию — забрать');
    const j = job = {what: 'check', t: 0, done: false};
    j.clip = ctx.clip('press', {target: () => sysOf([BUTTON[0], BUTTON[1] + 0.006 - 0.004 * S.press, BUTTON[2]]), s: 0.5, at: 0.45, loop: () => job === j && !j.done, end: () => { if (job === j) job = null; }});
    g.toast = null;
    return ctx.play(j.clip);
  }
  function checking(dt) {
    const j = job, down = j.clip.t >= j.clip.at * j.clip.s - 1e-4;
    if (!g.keys.has('KeyE') && !j.done) { j.done = true; S.lamps = 0; R.sfx('tick', {gain: 0.2, at: S.e.sys}); return; }
    if (!down || j.done) return;
    j.t += dt;
    const n = Math.min(3, Math.floor(j.t / CHECK_S * 3 + 0.35));
    if (n > S.lamps) { R.sfx('gkLamp', {gain: 0.4, k: n - 1, at: sysOf(BUTTON)}); S.lamps = n; S.lampT = g.t; }
    if (j.t < CHECK_S) return;
    j.done = true;
    const r = R.act('gunkit_check', {bench: S.id}, sysOf(BUTTON), T.reach);
    look();
    if (r.ok) { S.dir = 'on'; S.lampT = g.t; R.sfx('forgeCheck', {gain: 0.5, at: S.e.sys}); R.toast('Проверка пройдена', 'оружие стреляет: E — забрать', 3); } else { S.lamps = 0; deny(); }
  }

  // ---- the lid
  const edge = (e, k) => { const a = ease(k / 0.45) * CASE.turn, L = CASE.d - 0.01; return sysOf([0.03, CASE.hinge[1] + 0.03 * Math.cos(a) + Math.sin(a) * L, CASE.hinge[2] + Math.cos(a) * L + 0.03 * Math.sin(a)], e); };
  function toggle(e, on) {
    if (rig.cur || job) return true;
    if (on && !knee.on && isLow(e) && kneelTo(e)) { S.open = {id: e.id, t: g.t}; return true; }
    if (!on && S.gun) return no('Сначала заберите оружие', 'E по корпусу');
    if (on && S.id && S.id !== e.id) leave();
    ctx.leanFor(e.sys, 0.8);
    let go = false;
    return ctx.play(ctx.clip('reach', {
      target: () => edge(e, S.id === e.id ? S.k : on ? 0 : 1), s: 0.62, at: 0.42, side: ctx.held ? -1 : 1, low: true,
      loop: () => (on ? go && S.on && S.k < 0.42 : go && !S.on && S.id === e.id && S.k > 0.02),
      run: () => {
        const r = R.act(on ? 'gunkit_open' : 'gunkit_shut', {bench: e.id}, e.sys, T.reach);
        if (!r.ok) return deny();
        go = true;
        if (on) { take(e); S.k = 0; S.dir = 'off'; R.sfx('gkCase', {gain: 0.5, at: e.sys}); R.sfx('gkLid', {gain: 0.4, at: e.sys, delay: 0.1}); } else R.sfx('gkClamp', {gain: 0.35, at: e.sys, s: 0.3});
        store.sync(); S.on = on;
      },
      end: () => { if (!on && knee.on) knee.up(); },
    }));
  }
  /** This bench is the one that is worked on. */
  function take(e) {
    if (S.id === e.id) { S.e = e; return; }
    leave();
    S.id = e.id; S.e = e; S.on = isOpen(e); S.k = S.on ? 1 : 0; S.key = ''; S.gunId = null; S.jaw = S.jawTo = 0; S.lamps = 0;
    look(); S.jaw = S.jawTo = S.gun ? 1 : 0;
  }
  function leave() {
    if (job) { job = null; fly.visible = false; }
    S.id = null; S.e = null; S.gun = null; S.L = null; S.key = ''; S.gunId = null; units = []; S.k = 0; S.on = false; S.wait = S.tap = null;
    root.visible = lidRoot.visible = false; view.scene.add(root, lidRoot);
  }
  /** What the core says of this bench now. */
  function look() { S.gun = st().benches?.[S.id]?.gun ?? null; build(); }

  // ---- the dot
  const ro = V(), rd = V(), a3 = V(), b3 = V(), d3 = V();
  /** The point of a line a–b (the case's axes) that is nearest to the look. */
  function nearest(a, b) {
    a3.set(...a); b3.set(...b); d3.subVectors(b3, a3);
    const w = a3.clone().sub(ro), dd = d3.dot(d3), rdD = rd.dot(d3), den = dd - rdD * rdD;
    const s = den > 1e-9 ? clamp((rdD * w.dot(rd) - w.dot(d3)) / den, 0, 1) : 0.5;
    return [a3.x + d3.x * s, a3.y + d3.y * s, a3.z + d3.z * s];
  }
  /** Where the look meets the lower half or the open lid: a point of the case, or null. */
  function onShell() {
    let best = null;
    const lo = [-CASE.w / 2, 0, -CASE.d / 2], hi = [CASE.w / 2, CASE.deck, CASE.d / 2 + 0.03];
    let t0 = 0, t1 = 4; for (let i = 0; i < 3; i++) { const o = ro.getComponent(i), d = rd.getComponent(i); if (Math.abs(d) < 1e-6) { if (o < lo[i] || o > hi[i]) { t1 = -1; } continue; } const x = (lo[i] - o) / d, y = (hi[i] - o) / d; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); }
    if (t1 > t0) best = t0;
    // The lid as a plate that stands on the hinge.
    const n = V(0, -Math.cos(CASE.turn), Math.sin(CASE.turn)), h = V(...CASE.hinge), t = h.clone().sub(ro).dot(n) / rd.dot(n);
    if (t > 0 && (best == null || t < best)) { const p = ro.clone().addScaledVector(rd, t).sub(h), u = p.dot(V(0, Math.sin(CASE.turn), Math.cos(CASE.turn))); if (Math.abs(p.x) < CASE.w / 2 && u > 0 && u < CASE.d + 0.16) best = t; }
    return best == null ? null : [ro.x + rd.x * best, ro.y + rd.y * best, ro.z + rd.z * best];
  }
  /** What is drawn under the dot: the unit, or the free place that waits for one, whose own shape the look meets first; {what, slot, p} or null. */
  const gunInv = WEAPON.clone().invert(), go = V(), gd = V(), at0 = V();
  function met(spots) {
    let best = 1e9, on = null;
    go.copy(ro).applyMatrix4(gunInv); gd.copy(rd).transformDirection(gunInv);
    for (const s of spots) {
      const b = s.geo.boundingBox; at0.set(go.x - s.at[0], go.y - s.at[1], go.z - s.at[2]);
      let t0 = 0, t1 = 4;
      for (let i = 0; i < 3 && t1 >= t0; i++) { const p = at0.getComponent(i), d = gd.getComponent(i) || 1e-9, x = (b.min.getComponent(i) - p) / d, y = (b.max.getComponent(i) - p) / d; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); }
      if (t1 < t0 || t0 > best) continue;
      const t = shapeHit(s.geo, at0, gd);
      if (t >= 0 && t - s.near < best) { best = t - s.near; on = {what: s.what, slot: s.slot, p: [ro.x + rd.x * t, ro.y + rd.y * t, ro.z + rd.z * t]}; }
    }
    return on;
  }
  function targets(eye, out) {
    const e = S.e, o = inCase(eye), {dir} = R.eyeDir();
    ro.set(...o); rd.set(...dir).applyQuaternion(q0.copy(e.q).invert());
    const put = (what, p, r, bias, x = {}) => out.push({kind: 'gunkit', id: `${e.id}:${what}${x.slot ?? ''}`, what, e: null, p: sysOf(p), r, reach: T.reach, sure: true, bias, lines: () => lines(x.slot, what), press: (c) => act(c, what, x.slot), keys: ['KeyF'], ...x});
    if (o[2] > 0.02 && S.k >= 1) {
      if (S.gun) {
        const have = carried(), spots = units.map((u) => ({what: u.slot === 'body' ? 'body' : 'unit', slot: u.slot, geo: u.geo, at: u.at, near: 0})), seats = [];
        for (const u of units) if (!(u.slot === 'body' && u.piece !== 'bare')) { const s = axisOf(u.slot, u.geo, u.at); put(u.slot === 'body' ? 'body' : 'unit', nearest(onCase(s.a), onCase(s.b)), s.r, u.slot === 'body' ? -0.52 : -0.6, {slot: u.slot}); }
        for (const slot of ORDER) {
          if (onIt(slot) || (!have.has(slot) && !(slot === 'stock' ? S.L.off : T.need.includes(slot)))) continue;
          // While it comes apart the dot takes the body before an empty place in it; the place of what is in the hand, always.
          const d = have.get(slot), s = placeOf(slot, d), wanted = S.dir === 'on' || (d && d.id === ctx.held?.id);
          if (!s) continue;
          put('seat', nearest(onCase(s.a), onCase(s.b)), s.r, wanted ? -0.6 : -0.46, {slot});
          if (wanted && d) spots.push({what: 'seat', slot, geo: s.geo, at: s.at, near: 0.02});
        }
        // The one that is seen under the dot goes before those beside it.
        const on = met(spots), c = on && out.find((x) => x.kind === 'gunkit' && x.what === on.what && x.slot === on.slot);
        if (c) { c.p = sysOf(on.p); c.bias -= 0.25; }
        put('test', BUTTON, 0.026, -0.62);
      } else put('clamps', nearest([-0.16, 0.13, -0.03], [0.13, 0.13, -0.03]), 0.05, -0.55);
    }
    const p = onShell();
    if (p) put('case', p, 0.01, -0.36);
  }
  /** A free place: the line of the unit that would be there. */
  const places = new Map();
  function placeOf(slot, d) {
    const id = d?.module?.part ?? D.forge.weapons[S.L.kind].factory[slot], key = `${S.key}|${slot}|${id}`;
    if (!places.has(key)) {
      let s = null;
      if (slot === 'stock') { const u = unitOf(D, lookWith('stock', d), 'body', 'stock'); s = {...axisOf(slot, u.geo, u.at), geo: u.geo, at: u.at}; } else if (id) { const L = lookOf(D, {...S.gun, module: {...S.gun.module, parts: {...S.gun.module.parts, [slot]: {id, own: !!d?.module?.own}}}}), u = unitOf(D, L, slot); s = {...axisOf(slot, u.geo, u.at), geo: u.geo, at: u.at}; }
      places.set(key, s);
    }
    return places.get(key);
  }
  const focus = () => { const f = R.hands.focus; return f?.kind === 'gunkit' && S.id ? f : null; };

  function lines(slot, what) {
    if (S.k < 1) return ['Микроверстак', S.on ? 'раскладывается' : 'складывается'];
    const L = S.L, kind = L?.kind;
    switch (what) {
      case 'unit': {
        const n = slot === 'stock' ? D.kit.bodies[L.body]?.stock?.name : D.forge.parts[partOf(slot)]?.name;
        const why = holdsOff(slot), [left, full] = (slot === 'cell' && st().benches?.[S.id]?.cell) || [0, 0];
        return [`${n ?? slotName(kind, slot)}${left < full ? (left ? `, осталось ${left}` : ', пустая') : ''}`, whole() ? `E — забрать оружие${why ? '' : ' · держать E — снять'}` : why || 'держать E — снять'];
      }
      case 'seat': {
        const d = carried().get(slot);
        return [d?.name ?? `Место ${WAYS[slot].gen}`, d ? holdsOn(slot, d) || `держать E — ${WAYS[slot].inf}` : 'этого узла у вас нет'];
      }
      case 'body': {
        const name = D.forge.weapons[kind].name, miss = missing().length;
        if (L.loose && !miss) return [name, 'сначала проверка: кнопка справа'];
        return [`${name}${S.gun.cm ? ` · ${S.gun.cm} см` : ''}`, miss ? 'E — забрать то, что осталось' : 'E — забрать в руку'];
      }
      case 'test': { const miss = missing(); return ['Проверка', miss.length ? `не хватает ${WAYS[miss[0]].gen}` : L.loose ? 'держать E — ток через катушку' : 'уже пройдена']; }
      case 'clamps': { const w = weaponAtHand(); return ['Зажимы', `${w ? `E — поставить: ${low(D.forge.weapons[w.d.kind].name)}` : 'возьмите оружие в руку'} · F — сложить`]; }
      default: return ['Микроверстак', S.gun ? 'сначала заберите оружие из зажимов' : 'F — сложить'];
    }
  }
  function act(code, what, slot) {
    if (code === 'KeyF') { if (S.k < 1 || job) return true; return toggle(S.e, false); }
    if (code !== 'KeyE') return false;
    if (busy()) return true;
    // Down to it first: the hands begin when the eyes are there.
    if (!knee.on && isLow() && what !== 'case' && kneelTo(S.e)) { S.wait = {act: [what, slot], t: g.t}; return true; }
    switch (what) {
      case 'unit': if (whole()) { S.tap = {slot, t: g.t}; return true; } return takeOff(slot); // it is ready: a tap takes all of it
      case 'seat': return putOn(slot);
      case 'body': return takeIt();
      case 'test': return check();
      case 'clamps': return clampIt();
      default: if (knee.on) knee.up(); return true;
    }
  }

  // ---- what the bench adds to the dot of the hands
  ctx.addFocus((eye, out) => {
    for (let i = out.length - 1; i >= 0; i--) {
      const o = out[i], e = o.e;
      if (o.kind !== 'thing' || e?.kind !== T.thing || e.where !== 'world') continue;
      if (isOpen(e)) { if (e.id === S.id) out.splice(i, 1); else o.lines = () => ['Микроверстак', 'разложен']; continue; }
      o.keys = ['KeyF'];
      o.lines = () => [`${e.data.name} · ${ctx.kg(e.data.g)}`, ctx.held && isTwo(ctx.held.kind) ? 'F — разложить' : 'E — взять · F — разложить'];
      o.press = (c) => (c === 'KeyF' ? toggle(e, true) : c === 'KeyE' ? ctx.soon(() => ctx.takeThing(e)) : false);
    }
    if (S.id && S.e?.sys && S.e.where === 'world' && dist(S.e.sys, eye) < 3.2) targets(eye, out);
  });

  const heldCase = () => (ctx.held?.kind === T.thing ? ctx.held : null);
  const api = {
    S, knee, next, units: () => units, targets: () => { const l = []; if (S.id) targets(R.eyeDir().eye, l); return l; },
    get job() { return job; }, sysOf, onCase, carried, missing,
    press(code) {
      if (knee.on && STEPS.includes(code)) return true;
      if (knee.on && RISE.includes(code)) { if (job) { job = null; fly.visible = false; look(); rig.stop(); } S.wait = null; knee.up(); return true; }
      if (knee.on && knee.moving) return ['KeyE', 'KeyF', 'KeyI'].includes(code);
      if (knee.on && code === 'KeyI') { if (!job) { S.wait = {pack: true, t: g.t}; knee.up(); } return true; } // the pack is put down before who stands
      if (!ctx.free() || g.pose?.kind === 'ride') return false;
      const f = focus();
      if (f && (code === 'KeyE' || code === 'KeyF')) return act(code, f.what, f.slot);
      if (code === 'KeyF' && heldCase() && !R.W.tool) {
        // Out of the hand and open in one go.
        if (rig.cur) return true;
        S.set = {id: heldCase().id, t: g.t};
        return ctx.put();
      }
      if (code === 'KeyE' && knee.on && !f && !R.hands.focus && !rig.cur) { knee.up(); return true; }
      return false;
    },
    step(dt) {
      knee.step(dt, !job);
      // The nearest open one is worked on.
      let best = null, d1 = 70;
      const eye = R.game.eyeWorld();
      for (const e of entries()) { if (!e.sys || (!isOpen(e) && !(e.id === S.id && S.k > 0))) continue; const d = dist(e.sys, eye); if (d < d1) { d1 = d; best = e; } }
      if (best) take(best); else if (S.id) leave();
      for (const e of entries()) if (e.id !== S.id) { const l = e.group.userData.thing?.lid; if (l) l.rotation.x = isOpen(e) ? -CASE.turn : 0; }
      if (S.set) {
        const e = store.get(S.set.id);
        if (e?.where === 'world' && !rig.cur && !e.settle) { S.set = null; toggle(e, true); } else if (g.t - S.set.t > 3 || (!rig.cur && e?.where === 'hand' && g.t - S.set.t > 1)) S.set = null;
      }
      if (S.open && knee.ready) { const e = store.get(S.open.id); S.open = null; if (e?.where === 'world') toggle(e, true); } else if (S.open && g.t - S.open.t > 3) S.open = null;
      if (!S.id) return;
      S.on = isOpen(S.e);
      const was = S.k;
      S.k = clamp(S.k + (S.on ? dt : -dt) / T.open_s, 0, 1);
      if (S.on && was < 0.5 && S.k >= 0.5) R.sfx('gkClamp', {gain: 0.4, at: S.e.sys, s: 0.4});
      if (!S.on && was > 0.06 && S.k <= 0.06) R.sfx('gkCase', {gain: 0.5, at: S.e.sys});
      look();
      // Joints that answer to what is on the weapon: a butt that is pushed in, the leaf of the hinge.
      if (S.L) { const to = restOf(S.L); for (const j in to) S.joints[j] += clamp(to[j] - S.joints[j], -dt / 0.4, dt / 0.4); }
      S.jaw += clamp((S.jawTo ?? 0) - S.jaw, -dt / 0.24, dt / 0.34);
      S.press += clamp((job?.what === 'check' && !job.done && job.clip.t >= job.clip.at * job.clip.s - 0.03 ? 1 : 0) - S.press, -dt / 0.08, dt / 0.06);
      if (S.lamps && !(job?.what === 'check') && g.t - S.lampT > 4) S.lamps = 0;
      if (job?.what === 'check') checking(dt); else if (job) work(dt);
      if (S.tap) {
        const {slot, t} = S.tap, held = g.keys.has('KeyE');
        if (!held || g.t - t > 0.28) { S.tap = null; if (S.gun && !busy()) { if (held) takeOff(slot); else takeIt(); } }
      }
      // What waits for the knee or for a thing out of the pack.
      const w = S.wait;
      if (w && !rig.cur && !knee.moving) {
        if (w.pack) { S.wait = null; ctx.pack.open(); } else if (w.act) { S.wait = null; if (g.keys.has('KeyE') || whole() || !['unit', 'seat', 'test'].includes(w.act[0])) act('KeyE', ...w.act); } else if (w.clamp && ctx.held?.id === w.clamp) { S.wait = null; clampIt(); } else if (w.slot && ctx.held?.id === w.id) { S.wait = null; if (g.keys.has('KeyE')) putOn(w.slot); } else if (g.t - w.t > 3) S.wait = null;
      }
    },
    prompt() {
      if (!ctx.free() || g.pose?.kind === 'ride') return null;
      if (job?.what === 'check') return ['Проверка', job.done ? '' : R.squares(clamp(job.t / CHECK_S, 0, 1))];
      if (job) { const w = WAYS[job.slot], k = job.what === 'on' ? job.t : 1 - job.t; return [job.what === 'on' ? cap(w.say) : `Снимаете ${w.acc}`, R.squares(k)]; }
      const f = focus();
      if (f && !rig.cur) return f.lines();
      if (heldCase() && !rig.cur && !R.hands.focus) return ['Микроверстак', 'F — поставить и разложить · G — в рюкзак'];
      return null;
    },
    voices(A) { if (job?.what === 'check' && job.t > 0 && !job.done) A.forgeDriver = {gain: 0.12, k: 0.25 + 0.6 * clamp(job.t / CHECK_S, 0, 1)}; },
    draw(eye) {
      const e = S.e;
      if (!S.id || !e?.sys || e.group.parent == null) { dark(); return; }
      const lid = e.group.userData.thing?.lid, k = S.k;
      if (lid) lid.rotation.x = -ease(k / 0.45) * CASE.turn;
      if (root.parent !== e.group) e.group.add(root);
      if (lid && lidRoot.parent !== lid) lid.add(lidRoot);
      root.visible = k > 0.12; lidRoot.visible = k > 0.05;
      // The lamp out of the lid's edge, its head turned over the deck.
      const out = ease((k - 0.32) / 0.28), tilt = ease((k - 0.5) / 0.2);
      rods.position.set(0, 0.03, CASE.d - 0.012 + 0.155 * out); rods.visible = out > 0.02; head.rotation.x = 1.98 * tilt;
      const on = k > 0.52;
      // The clamps come up out of the deck and part along its slot.
      const up = ease((k - 0.45) / 0.3), part = ease((k - 0.66) / 0.3), H = HOLDS[S.L?.kind] ?? HOLD, c = Math.cos(LAY.tip), s = Math.sin(LAY.tip), jaw = ease(S.jaw);
      arms.forEach((a, i) => {
        const x = LAY.p[0] + H.z[i] + (i ? -1 : 1) * 0.055 * (1 - part);
        a.root.visible = up > 0.02; a.root.position.set(x, CASE.deck - 0.022 * (1 - up), 0);
        const py = LAY.p[1] - c * H.side - CASE.deck, pz = LAY.p[2] - s * H.side - c * 0.015;
        a.pad.position.set(0, py - 0.032 * (1 - up), pz);
        const hy = LAY.p[1] + s * H.rail - CASE.deck, hz = LAY.p[2] - c * H.rail;
        a.hook.position.set(0, hy - 0.058 * (1 - up), hz - 0.021 * (1 - jaw));
      });
      button.position.y = BUTTON[1] - 0.0042 * S.press; button.geometry = once(S.press > 0.5 || S.lamps === 3 ? 'gunkit:cap1' : 'gunkit:cap0');
      dots.forEach((m, i) => { m.geometry = once(i < S.lamps ? 'gunkit:dot1' : 'gunkit:dot0'); });
      // The weapon.
      const f = focus(), hot = !rig.cur && !job && f ? f.slot : null;
      for (const u of units) {
        const m = u.mesh, mine = job?.what === 'off' && job.unit?.mesh === m;
        if (!mine) { jointAt(D, S.L, u.joint, u.joint ? ease(S.joints[u.joint]) : 0, M); m.matrix.copy(M).multiply(M2.makeTranslation(...u.at)); }
        m.matrixWorldNeedsUpdate = true;
        m.material = hot && f.what !== 'seat' && u.slot === hot ? lit() : solid();
      }
      fly.matrixWorldNeedsUpdate = true;
      // The place that waits for a unit.
      const n = S.k >= 1 ? next() : null, show = f?.what === 'seat' ? f.slot : job?.what === 'on' ? job.slot : n?.do === 'on' ? n.unit : null;
      ghost.visible = !!(show && S.L && !onIt(show) && (carried().has(show) || job));
      if (ghost.visible) { const p = placeOf(show, job?.d ?? carried().get(show)); if (p) { ghost.geometry = p.geo; ghost.matrix.makeTranslation(...p.at); ghost.matrixWorldNeedsUpdate = true; ghost.material.uniforms.uA.value = 0.55 + 0.35 * Math.sin(g.t * 5); } else ghost.visible = false; }
      face(n, on);
      light(eye, on ? ease((k - 0.52) / 0.12) : 0);
    },
  };

  /** What the screen says. */
  function face(n, on) {
    if (!on) { screen.show({dark: true}); return; }
    const L = S.L;
    if (!n) { screen.show({say: S.on ? 'Раскладывается' : 'Складывается', sub: ''}); return; }
    const testing = job?.what === 'check' && !job.done, cm = S.gun?.cm, room = R.st.person?.back?.cap_cm ?? 0;
    screen.show({
      gun: S.gun, tag: L && cm ? `${cm} см` : null, tone: n.tone ?? (testing ? 'good' : undefined),
      say: testing ? 'Ток через катушку' : n.say, sub: testing ? 'держите E' : n.sub, next: n.unit ?? n.also ?? null, have: new Set(carried().keys()),
      lamps: S.lamps > 0 || n.do === 'check' ? S.lamps : null, blink: n.unit ? Math.floor(g.t * 2) % 2 === 0 : false, fits: !!(room && cm && cm <= room),
    });
  }
  // ---- the lamp's light
  function light(eye, k) {
    lampLight ??= view.scene.getObjectByName('arms-flash') ?? null;
    const l = lampLight;
    if (!l) return;
    if (l.intensity > 0 && l.intensity !== lit0?.now) return; // a shot goes off
    if (k <= 0) { dark(); return; }
    lit0 ??= {c: l.color.getHex(), d: l.distance, now: 0};
    const p = sysOf([0, 0.49, -0.07]);
    l.color.setHex(0xfff1dc); l.distance = 1.9; l.position.set(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]);
    l.intensity = lit0.now = 0.72 * k;
  }
  function dark() { if (lit0 && lampLight) { lampLight.color.setHex(lit0.c); lampLight.distance = lit0.d; if (lampLight.intensity === lit0.now) lampLight.intensity = 0; lit0 = null; } }
  return api;
}
