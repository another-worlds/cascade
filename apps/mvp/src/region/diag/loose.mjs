// What is out of its place while a machine is mended (ADR 0097): the probes on
// their cables, the roll of tape, the units that came out and the new ones.
// The player takes each with the dot and E, carries it before his eyes and
// puts it where the dot is; X puts it back. Nothing appears out of the air: a
// thing goes from its nest to the hand and from the hand to its place.
//
// All of it lives in the frame of the vehicle that is worked at. `E` is the
// engine (module.mjs).
import {THREE, C, Cord, PI, lerp, ease, placeOf, solid, lit} from '../nodes/common.mjs';
import {surfaceBelow} from '../hands/ray.mjs';
import {createReach} from '../hands/lead.mjs';
import {probeGeo, tapeGeo} from './kit.mjs';
import {dist, mad} from '../../game/math.mjs';
import {out, bare} from './words.mjs';

export function createLoose(E) {
  const {R, ctx, kits} = E, {g} = R, items = new Set();
  const V = new THREE.Vector3(), W3 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E3 = new THREE.Euler(), Z1 = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), pt = [0, 0, 0];
  const flat = (q) => q.multiply(Q2.setFromEuler(E3.set(-PI / 2, 0, 0))); // it lies on its back

  // ------------------------------------------------------------ the hand
  const hand = createReach(R), reach = hand.to;
  const O1 = new THREE.Vector3(), D1 = new THREE.Vector3(), R1 = new THREE.Vector3();
  /** Before the eyes, low, on the side of the hand; in the vehicle's frame. */
  function inHand(x, p, q, far = 0.44) {
    const {eye, dir} = R.eyeDir(), s = ctx.held ? -1 : 1;
    E.toCar(x, eye, O1); E.toCar(x, mad(eye, dir, 1), D1).sub(O1).normalize(); R1.crossVectors(D1, UP).normalize();
    p.copy(O1).addScaledVector(D1, far).addScaledVector(R1, 0.1 * s); p.y -= 0.115;
    q.setFromUnitVectors(Z1, W3.copy(D1).negate()).multiply(Q2.setFromEuler(E3.set(0.35, 0.3 * s, 0)));
  }

  // ------------------------------------------------------------ the probes
  const wands = {};
  for (const w of ['a', 'b']) {
    const m = new THREE.Mesh(probeGeo(w === 'b'), solid()), wires = new THREE.Group();
    m.visible = false; wires.userData.noCast = m.userData.noCast = true; wires.name = `diag:probe:${w}`; wires.add(m);
    wands[w] = {m, wires, cord: new Cord(wires, 0.0032, w === 'b' ? C.sky : C.yellow, 22, 7), at: 'dock', t: 1, p0: new THREE.Vector3(), q0: new THREE.Quaternion(), x: null, kit: null, ask: 0, said: null};
  }
  function send(w, at) { const o = wands[w]; o.p0.copy(o.m.position); o.q0.copy(o.m.quaternion); Object.assign(o, {at, t: 0, said: null}); }
  function docked(x, k, w, p, q) { E.toCar(x, kits.sys(k, kits.at.probe(w)), p); E.kitTurn(x, k, q); }
  function socketAt(x, w, p, q) {
    const m = x.rig.B.grip[w];
    E.markCar(x, m, p); E.turnOf(x, m.o.parent, q);
    if (m.n) q.multiply(Q2.setFromUnitVectors(Z1, W3.set(...m.n))); // a socket that does not look along +z
    q.multiply(Q2.setFromEuler(E3.set(-0.3, w === 'a' ? -0.25 : 0.25, 0)));
  }
  /** Out of its bed or its socket, into the hand. */
  function pickProbe(x, w, kit) {
    const o = wands[w];
    if (o.at === 'dock' && o.t >= 1) { docked(x, kit, w, o.m.position, o.m.quaternion); x.body.add(o.wires); o.m.visible = true; }
    Object.assign(o, {x, kit}); kit.busy[w] = true; send(w, 'hand');
    const mine = E.hold = {what: 'probe', which: w, x, kit};
    reach(() => E.sysOf(x, V.set(0, 0, 0.066).applyQuaternion(o.m.quaternion).add(o.m.position)), () => E.hold === mine, 0.01);
    R.sfx('nodeGrip', {gain: 0.4, at: E.sysOf(x, o.m.position)});
  }
  const pa = [0, 0, 0], pb = [0, 0, 0], da = [0, 0.1, 0], db = [0, 0, 0];
  function stepWands(dt) {
    for (const w of ['a', 'b']) {
      const o = wands[w], {x, kit: k} = o;
      if (o.at === 'dock' && o.t >= 1) { if (o.wires.parent) { o.wires.removeFromParent(); o.m.visible = false; } if (k) { k.busy[w] = false; o.kit = null; } continue; }
      if (!x?.rig || !k || !kits.get(k.id)) { o.at = 'dock'; o.t = 1; if (E.hold?.what === 'probe' && E.hold.which === w) E.hold = null; continue; }
      // The cover comes down: the cables pull the probes home before it.
      if (o.at === 'socket' && (!bare(x, E.stateOf(x), w) || (E.act?.x === x && E.act.what === 'back' && E.act.j < (x.node.reads?.[w] ?? 0)))) { send(w, 'dock'); R.sfx('nodeGrip', {gain: 0.4, at: E.sysOf(x, o.m.position)}); }
      o.t = Math.min(1, o.t + dt / 0.28);
      if (o.at === 'hand') { inHand(x, P1, Q, 0.42); P1.addScaledVector(D1, 0.06); } else if (o.at === 'socket') socketAt(x, w, P1, Q); else docked(x, k, w, P1, Q);
      const e = ease(o.t);
      o.m.position.lerpVectors(o.p0, P1, e); o.m.quaternion.slerpQuaternions(o.q0, Q, e);
      // The cable: out of the case, over its edge, to the tail of the probe.
      E.toCar(x, kits.sys(k, kits.at.cable(w)), V).toArray(pa); V.set(0, 0, 0.1).applyQuaternion(o.m.quaternion).add(o.m.position).toArray(pb);
      V.set(0, 0, 1).applyQuaternion(o.m.quaternion);
      const l = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
      db[0] = V.x * 0.1; db[1] = V.y * 0.1 - l * 0.32; db[2] = V.z * 0.1; o.cord.set(pa, pb, da, db);
      if (o.at === 'socket' && o.t >= 1) measure(x, w, o);
    }
  }
  const stamp = (x, w) => { const r = E.stateOf(x); return `${r.live}|${r.cause}|${JSON.stringify(r.units)}|${r.none ? '' : r[w] == null}`; };
  /** A probe in its socket reads by itself: once, and again when the machine's state is another one. */
  function measure(x, w, o) {
    const r = E.stateOf(x);
    if (g.t < o.ask || r.test || o.said === stamp(x, w)) return;
    o.ask = g.t + 0.5;
    if (r.cause && r[w] != null) { o.said = stamp(x, w); return; }
    const at = E.markSys(x, x.rig.B.grip[w]), v = R.act('forge_repair_measure', {id: x.id, at: w}, at, 3.2, {quiet: true});
    o.said = stamp(x, w);
    if (!v.ok) return;
    x.last[w] = v.live ? v.value : null;
    R.sfx('forgeProbe', {gain: 0.5, at, bad: v.live && v.value !== v.norm});
    if (!v.live) R.toast('Прибор молчит', `ток снят: ${x.node.power.shut}`, 2.5);
  }

  // ------------------------------------------------------------ units
  const grabOf = (x, unit) => E.proto(x.kind).B.units[unit].hold.o.position;
  function free(it) { it.mesh.removeFromParent(); items.delete(it); if (it.kit && it.kind === 'new') it.kit.busy[it.nest] = false; if (E.hold?.item === it) E.hold = null; }
  /** A unit out of its seat or its nest, drawn at p, q (the vehicle's frame). */
  function item(x, unit, kind, bad, p, q) {
    const mesh = new THREE.Mesh(E.shape(x.kind, unit, bad), solid()), it = {x, unit, kind, bad, mesh, at: 'hand', kit: E.kitOf(x), nest: null, i: 0, t: 0, p0: p.clone(), q0: q.clone(), s0: x.s};
    mesh.scale.setScalar(x.s); mesh.position.copy(p); mesh.quaternion.copy(q); mesh.userData.noCast = true; x.body.add(mesh); items.add(it);
    return it;
  }
  const moveTo = (it, at) => { it.at = at; it.t = 0; it.p0.copy(it.mesh.position); it.q0.copy(it.mesh.quaternion); it.s0 = it.mesh.scale.x; };
  /** Where a hand holds a unit that stands at p, q. */
  const fist = (x, unit, p, q) => E.sysOf(x, V.copy(grabOf(x, unit)).multiplyScalar(x.s).applyQuaternion(q).add(p));
  /** On its way out of the seat (`w`: the share of it), in the vehicle's frame. */
  function mouth(x, unit, w, p, q) {
    const U = x.rig.B.units[unit]; placeOf(x.rig.B.root, U.parent, pt, [U.p[0] + U.way[0] * w, U.p[1] + U.way[1] * w, U.p[2] + U.way[2] * w]);
    p.set(pt[0], pt[1], pt[2]).applyMatrix4(x.mat); E.turnOf(x, U.parent, q).multiply(Q2.setFromEuler(E3.set(...U.r)));
  }
  const fistAtMouth = (x, unit, w) => { mouth(x, unit, w, P1, Q); return fist(x, unit, P1, Q); };
  /** In a nest or on the tray of a case; returns its size there. */
  function onCase(x, k, where, i, geo, p, q) { const b = kits.lying(where, i, geo, x.s); E.toCar(x, kits.sys(k, b.p), p); E.kitTurn(x, k, q).multiply(b.q); return b.s; }
  /** Where a unit lies: on the tray of the case, or on the ground beside the wheel. */
  function lies(it, p, q) {
    const {x} = it, k = it.kit && kits.get(it.kit.id);
    if (k) return onCase(x, k, 'tray', it.i, it.mesh.geometry, p, q);
    const s = E.sysAt(x, [-0.05 + it.i * 0.14, 0, 0.4]), f = g.frame, l = f.toLocal(s), y = surfaceBelow(f, l, 0.1, 2);
    E.toCar(x, y == null ? s : f.toSys([l[0], y + 0.012, l[2]]), p); flat(q.copy(x.far.quaternion));
    return x.s;
  }
  function take(it) {
    moveTo(it, 'hand');
    const mine = E.hold = {what: 'unit', item: it, x: it.x};
    reach(() => fist(it.x, it.unit, it.mesh.position, it.mesh.quaternion), () => E.hold === mine, 0.014);
  }
  /** Out of the machine: the motion ended, it is in the hand. */
  function out1(x, unit, bad) { mouth(x, unit, 1, P1, Q); take(item(x, unit, 'old', bad, P1, Q)); }
  function takeSpare(x, k, nest) {
    const unit = kits.nests(k)[nest].id, s = onCase(x, k, 'nest', nest, E.shape(x.kind, unit, false), P1, Q); k.busy[nest] = true;
    const it = item(x, unit, 'new', false, P1, Q); it.mesh.scale.setScalar(s); Object.assign(it, {kit: k, nest}); take(it);
  }
  const lying = (x, unit) => [...items].find((q) => q.x === x && q.unit === unit && q.at === 'tray') ?? null;
  /** A free place on the tray; a dead unit makes room when there is none. */
  function slot(it) {
    const on = [...items].filter((q) => q !== it && q.at === 'tray');
    for (let i = 0; i < 3; i++) if (!on.some((q) => q.i === i)) return i;
    const old = on.find((q) => q.bad) ?? on[0], i = old.i; free(old);
    return i;
  }
  function stepItems(dt) {
    for (const it of [...items]) {
      const {x} = it, r = E.stateOf(x), a = E.act?.item === it ? E.act : null;
      // A good one that is in its seat again by an act of somebody else is no longer here.
      if (!E.all.has(x.id) || !x.rig || (it.kind === 'old' && !it.bad && !a && !out(r, it.unit))) { free(it); continue; }
      it.t = Math.min(1, it.t + dt / 0.26);
      let s = x.s;
      if (a) mouth(x, it.unit, 1 - E.stick(a.p), P1, Q); else if (it.at === 'hand') inHand(x, P1, Q); else if (it.at === 'nest' && kits.get(it.kit?.id)) s = onCase(x, it.kit, 'nest', it.nest, it.mesh.geometry, P1, Q); else s = lies(it, P1, Q);
      const e = ease(it.t); it.mesh.scale.setScalar(lerp(it.s0, s, e));
      it.mesh.position.lerpVectors(it.p0, P1, e); it.mesh.quaternion.slerpQuaternions(it.q0, Q, e); it.mesh.material = E.look?.item === it ? lit() : solid();
      if (it.at === 'nest' && it.t >= 1) free(it);
    }
  }

  // ------------------------------------------------------------ the tape
  const roll = new THREE.Mesh(tapeGeo(), solid()); roll.userData.noCast = true;
  function takeRoll(x, k) {
    k.busy.tape = true; E.toCar(x, kits.sys(k, kits.at.tape()), roll.position); x.body.add(roll);
    const mine = E.hold = {what: 'tape', x, kit: k};
    reach(() => E.sysOf(x, roll.position), () => E.hold === mine, 0.03);
  }
  function stepRoll(dt) {
    const h = E.hold;
    if (h?.what !== 'tape' || !h.x.rig) return;
    if (E.act?.tape) E.toCar(h.x, E.act.aim(E.act.p), P1); else inHand(h.x, P1, Q);
    const k = 1 - Math.exp(-dt * 18); roll.position.lerp(P1, k); roll.quaternion.slerp(Q.multiply(Q2.setFromEuler(E3.set(PI / 2, 0, 0))), k);
  }

  /** What is in the hand goes back to where it is kept; `quick`: at once, the hand is needed or he walked away. */
  function back(quick = false) {
    const h = E.hold; E.hold = null;
    if (!h) return;
    if (h.what === 'unit') {
      const it = h.item, spare = it.kind === 'new';
      if (quick && spare) { free(it); return; }
      it.kit = spare ? it.kit : E.kitOf(it.x); it.i = spare ? 0 : slot(it); moveTo(it, spare ? 'nest' : 'tray');
      R.sfx('nodeShelf', {gain: 0.5, at: E.sysOf(it.x, it.mesh.position)});
    } else if (h.what === 'probe') { send(h.which, 'dock'); if (quick) wands[h.which].t = 1; } else { h.kit.busy.tape = false; roll.removeFromParent(); }
  }
  /** The case is folded: what belongs to it goes home, dead units go with it; false when a good unit lies on it. */
  function pack(id) {
    if ([...items].some((it) => it.kit?.id === id && it.kind === 'old' && !it.bad)) return false;
    if (E.hold) back();
    for (const w of ['a', 'b']) if (wands[w].kit?.id === id && wands[w].at !== 'dock') send(w, 'dock');
    return true;
  }
  return {
    items, wands, roll, reach, pickProbe, send, take, takeSpare, takeRoll, out: out1, lying, back, pack, free, moveTo, fistAtMouth,
    plugged: (x, w) => wands[w].at === 'socket' && wands[w].x === x,
    /** The dead units of a case are thrown away with it. */
    sweep(id) { for (const it of [...items]) if (it.kit?.id === id) free(it); },
    step(dt) { hand.step(dt); stepWands(dt); stepItems(dt); stepRoll(dt); },
  };
}
