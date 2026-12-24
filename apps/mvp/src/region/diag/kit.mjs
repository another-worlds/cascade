// The diagnostic case (ADR 0097): a thing that is carried by its handle, put
// down beside a machine and unfolded: three legs lift it, its lid becomes the
// screen of the laptop, a tray for old units folds out at its side. On its
// deck lie two probes on cables, a roll of tape and three nests, each with one
// spare: which ones is the player's choice (`module.nests` of the thing).
// The shapes here are the first ones, plain boxes in their true sizes; the
// list of parts for the models: docs/tasks/2026-12-24-cooler-and-kit-parts.md.
//
// Its frame, metres: zero is the middle of its underside as it lies, +z looks
// to the player (the handle), +y up; unfolded, all but the legs is `rise`
// higher.
import {addThing, dressThing, bbox, P as THING} from '../things.mjs';
import {addHold, handQ} from '../hands/rig.mjs';
import {THREE, Kit, C, PI, DEG, clamp, ease, line, handle, cyl, ring, print, once, solid, lit, lathe} from '../nodes/common.mjs';
import {createScreen, W, H} from './screen.mjs';
import {createLid, dressCard, CARD} from './lid.mjs';

export const CASE = {w: 0.46, d: 0.33, deck: 0.0705, lid: 0.04, rise: 0.46, turn: 108 * DEG, hinge: [0, 0.071, -0.163], handle: [0, 0.04, 0.197]};
export const SCREEN = {w: 0.405, h: 0.27, z: 0.166};
/** What lies where on the deck, counted from the case's own zero. */
const DOCK = {a: [-0.186, 0.084, 0.022], b: [-0.146, 0.084, 0.022]}, TAPE = [-0.062, 0.0725, 0.084];
const SPARE = [-0.14, 0, 0.14], SPARE_Z = -0.086, TRAY = [0.325, 0.058, 0.0], OLD = [-0.085, 0, 0.085];
const LEGS = [[[-0.17, 0.10], [-0.27, 0.24]], [[0.17, 0.10], [0.27, 0.24]], [[0, -0.13], [0, -0.30]]];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

const lower = () => {
  const K = new Kit(), hw = CASE.w / 2, hd = CASE.d / 2, y = CASE.deck;
  K.box([-hw, 0.004, -hd], [hw, y - 0.002, hd], C.panel, 0.012);
  K.box([-hw + 0.014, y - 0.006, -hd + 0.014], [hw - 0.014, y, hd - 0.014], C.graph, 0.001);
  handle(K, [-0.06, 0.04, hd], [0.06, 0.04, hd], 0.032, 0.009, C.orange);
  for (const x of [-0.16, 0.16]) K.box([x - 0.02, 0.03, hd - 0.002], [x + 0.02, y - 0.004, hd + 0.006], C.steel, 0.002);
  K.mark(print('ДИАГНОСТИКА', {w: 460, h: 64, bg: '#cdd4d9', fg: '#1b2024'}), 0.115, 0.016, [0, 0.0145, hd + 0.0006]);
  // The nests of the spares, the beds of the probes, the seat of the tape.
  for (const x of SPARE) { K.box([x - 0.062, y - 0.001, SPARE_Z - 0.05], [x + 0.062, y + 0.004, SPARE_Z + 0.05], C.slate, 0.002); K.box([x - 0.055, y + 0.0035, SPARE_Z - 0.043], [x + 0.055, y + 0.0046, SPARE_Z + 0.043], C.rubber, 0.0004); }
  for (const [p, c] of [[DOCK.a, C.yellow], [DOCK.b, C.sky]]) { K.box([p[0] - 0.015, y - 0.001, p[2] + 0.008], [p[0] + 0.015, y + 0.005, p[2] + 0.108], C.rubber, 0.002); K.box([p[0] - 0.015, y - 0.001, p[2] + 0.11], [p[0] + 0.015, y + 0.004, p[2] + 0.12], c, 0.001); }
  K.box([TAPE[0] - 0.05, y - 0.001, TAPE[2] - 0.05], [TAPE[0] + 0.05, y + 0.002, TAPE[2] + 0.05], C.slate, 0.002);
  K.mark(print('СКРУТКА', {w: 170, h: 40, bg: '#2c3238', fg: '#ffd08a'}), 0.07, 0.0165, [TAPE[0], y + 0.0008, TAPE[2] + 0.06], 'y');
  K.mark(print('ЗАПАСНЫЕ', {w: 200, h: 40, bg: '#2c3238', fg: '#dfe7ec'}), 0.082, 0.0165, [0.14, y + 0.0008, SPARE_Z + 0.062], 'y');
  // Where the cables go in.
  K.box([0.03, y - 0.001, 0.03], [0.2, y + 0.012, 0.13], C.slate, 0.004); for (let i = 0; i < 7; i++) K.box([0.045 + i * 0.021, y + 0.0115, 0.045], [0.055 + i * 0.021, y + 0.0128, 0.115], C.dark, 0.0004);
  return K.merge();
};
const upper = () => {
  const K = new Kit(), hw = CASE.w / 2;
  K.box([-hw, 0, -0.002], [hw, CASE.lid, CASE.d - 0.002], C.panel, 0.01);
  K.box([-hw + 0.012, -0.002, 0.016], [hw - 0.012, 0.004, CASE.d - 0.016], C.dark, 0.001);
  for (const x of [-0.16, 0.16]) K.box([x - 0.018, -0.012, CASE.d - 0.004], [x + 0.018, 0.026, CASE.d + 0.008], C.orange, 0.003);
  K.box([-0.1, CASE.lid - 0.002, 0.1], [0.1, CASE.lid + 0.002, 0.23], C.slate, 0.002);
  K.mark(print('КЕЙС ДИАГНОСТА', {w: 460, h: 72, bg: '#46505a', fg: '#ffffff'}), 0.17, 0.0266, [0, CASE.lid + 0.0026, 0.165], 'y', undefined, PI); // read with the handle up, as it is carried and stands in its box
  for (const x of [-0.13, 0.13]) K.x([[0, 0], [0.007, 0], [0.007, 0.07], [0, 0.07]], C.steel, x - 0.035, [0, 0], 14);
  return K.merge();
};
const tray = () => {
  const K = new Kit();
  K.box([-0.085, -0.008, -0.13], [0.085, 0, 0.13], C.slate, 0.003); K.box([-0.078, -0.0005, -0.123], [0.078, 0.0012, 0.123], C.rubber, 0.0004);
  for (const s of [-1, 1]) { K.box([s * 0.085 - 0.003, -0.008, -0.13], [s * 0.085 + 0.003, 0.012, 0.13], C.gun, 0.002); K.box([-0.085, -0.008, s * 0.13 - 0.003], [0.085, 0.012, s * 0.13 + 0.003], C.gun, 0.002); }
  K.mark(print('СНЯТОЕ', {w: 170, h: 40, bg: '#1c2023', fg: '#dfe7ec'}), 0.06, 0.014, [0, 0.0016, 0.113], 'y');
  return K.merge();
};
export const probeGeo = (b) => once(`diag:probe${b ? 1 : 0}`, () => {
  const K = new Kit();
  K.z([[0, 0], [0.0022, 0.004], [0.003, 0.018], [0.0062, 0.02], [0.0062, 0.026], [0.0115, 0.03], [0.0125, 0.036], [0.0095, 0.044], [0.0095, 0.088], [0.0065, 0.1], [0, 0.101]], b ? C.sky : C.yellow, 0, [0, 0], 22);
  K.z([[0, -0.012], [0.0024, -0.009], [0.0024, 0.006], [0, 0.006]], C.brass, 0, [0, 0], 12);
  return K.merge();
});
export const tapeGeo = () => once('diag:tape', () => { const K = new Kit(); K.add(ring(0.018, 0.043, 0.026, 0.003, 40), C.steel); K.add(ring(0.0165, 0.0195, 0.028, 0.001, 30), C.orange, {p: [0, -0.001, 0]}); return K.merge(); });
const legGeo = () => { const K = new Kit(); K.add(cyl(0.011, 0.56, 0.001, 16), C.gun); K.add(lathe([[0, 0.5], [0.0085, 0.5], [0.0085, 0.985], [0, 0.985]], 16), C.steel); K.add(cyl(0.017, 0.02, 0.003, 16), C.rubber, {p: [0, 0.98, 0]}); return K.merge(); };

addThing('diagkit', (k) => { k.add(bbox(0.1, 0.05, 0.1, 0.01), THING.graph, {p: [0, 0.03, 0]}); return {size: [CASE.w + 0.01, CASE.deck + CASE.lid, CASE.d + 0.012], lid: {geo: bbox(0.1, 0.02, 0.1, 0.004), p: CASE.hinge}}; });
dressThing('diagkit', (group) => {
  const u = group.userData.thing, m = u?.model;
  if (!m) return;
  m.solid = u.body.geometry = once('diagkit:lower', lower); m.lid.geo = u.lid.geometry = once('diagkit:upper', upper);
  u.solid = solid(); u.hi = lit(); u.body.material = u.lid.material = u.solid;
});
addHold('diagkit', {type: 'grip', R: 0.0118, p: CASE.handle, b: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], rest: {w: [0.285, -0.315, -0.40], q: handQ([-0.06, -0.97, -0.22], [0.99, -0.04, -0.10])}});

/** All cases that stand unfolded near by. `shape(machine, unit, bad)`: the drawing of a unit. */
/** The outline of the open case for the one who chooses its place: on its tripod or without. */
export const outlineOf = (legs) => once(`diagkit:outline${legs ? 1 : 0}`, () => {
  const K = new Kit(), up = legs ? CASE.rise : 0, lid = new Kit();
  K.box([-CASE.w / 2, up + 0.004, -CASE.d / 2], [CASE.w / 2, up + CASE.deck, CASE.d / 2], C.panel, 0.01);
  lid.box([-CASE.w / 2, 0, 0], [CASE.w / 2, CASE.lid, CASE.d], C.panel, 0.01); lid.all({r: [-CASE.turn, 0, 0], p: [CASE.hinge[0], CASE.hinge[1] + up, CASE.hinge[2]]}); K.take(lid);
  K.box([TRAY[0] - 0.085, up + TRAY[1] - 0.008, -0.13], [TRAY[0] + 0.085, up + TRAY[1] + 0.012, 0.13], C.slate, 0.003);
  if (legs) for (const [[x, z], [fx, fz]] of LEGS) { const a = new THREE.Vector3(x, up + 0.006, z), d = new THREE.Vector3(fx, 0.004, fz).sub(a), l = d.length(); K.add(new THREE.CylinderGeometry(0.011, 0.014, l, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize())), C.gun, {p: [x + (fx - x) / 2, up / 2 + 0.005, z + (fz - z) / 2]}); }
  return K.merge();
});

export function createKits(R, shape) {
  const {store} = R.hands.ctx, D = R.data.diag, T = D.kit, all = new Map(), opening = new Set();
  dressCard(R);
  /** What the nests of a case hold, in their order: the unit and whose it is, or null. */
  const read = new Map(), nests = (k) => (k.e.data.module?.nests ?? []).map((key) => {
    if (!read.has(key)) { const [machine, id] = key.split('/'), u = R.data.forge.machines[machine]?.units.find((q) => q.id === id); read.set(key, u ? {...u, machine} : null); }
    return read.get(key);
  });
  /**
   * How a unit lies in a bed `l` by `w` metres: its face up (its flattest side,
   * when it is a thin thing), its length along x, no larger than the bed.
   */
  const lain = new WeakMap();
  function bed(geo, l, w, s0) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    let b = lain.get(geo);
    if (!b) {
      const {min, max} = geo.boundingBox, d = max.clone().sub(min).toArray(), up = d[2] <= 1.5 * Math.min(...d) ? 2 : d.indexOf(Math.min(...d)), rest = [0, 1, 2].filter((i) => i !== up).sort((i, j) => d[j] - d[i]), ax = (i, n = 1) => V(...[0, 1, 2].map((j) => (j === i ? n : 0)));
      // The rows of the turn: what of the unit looks along x, up and to the player.
      const X = ax(rest[0]), Y = ax(up), Z = X.clone().cross(Y), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z).transpose());
      const c = min.clone().add(max).multiplyScalar(0.5).applyQuaternion(q);
      lain.set(geo, b = {q, l: d[rest[0]], w: d[rest[1]], c, low: c.y - d[up] / 2});
    }
    const s = Math.min(s0, l / b.l, w / b.w);
    return {q: b.q, s, p: [-b.c.x * s, -b.low * s, -b.c.z * s]};
  }
  const isOpen = (e) => !!e?.data.module?.open, hasCard = (k) => !!k.e.data.module?.card;
  const q0 = new THREE.Quaternion(), a = V(), b = V(), v = V();

  function dress(e) {
    const top = new THREE.Group(), k = {id: e.id, e, k: opening.delete(e.id) ? 0 : 1, top, busy: {}, hot: null};
    const add = (geo, p, parent = top, r = null) => { const m = new THREE.Mesh(geo, solid()); m.position.set(...p); if (r) m.rotation.set(...r); m.userData.noCast = true; parent.add(m); return m; };
    k.legs = LEGS.map(() => add(once('diagkit:leg', legGeo), [0, 0, 0], e.group));
    k.probes = {a: add(probeGeo(false), DOCK.a), b: add(probeGeo(true), DOCK.b)};
    k.tape = add(tapeGeo(), TAPE);
    k.tray = add(once('diagkit:tray', tray), [0.23, TRAY[1], 0]);
    k.spares = SPARE.map(() => add(tapeGeo(), [0, 0, 0]));
    k.screen = createScreen(SCREEN.w, SCREEN.h); k.screen.mesh.position.set(0, -0.0032, SCREEN.z); k.screen.mesh.rotation.x = PI / 2;
    { const l = e.group.userData.thing?.lid; if (l) k.lid = createLid(R, l); }
    e.group.add(top); all.set(e.id, k);
    return k;
  }
  function strip(k) {
    const l = k.e.group.userData.thing?.lid;
    k.top.removeFromParent(); for (const m of k.legs) m.removeFromParent();
    k.screen.free(); k.lid?.free(); all.delete(k.id);
    if (l) { l.rotation.x = 0; l.position.set(...CASE.hinge); }
    k.e.group.userData.thing?.body.position.set(0, 0, 0);
  }
  const inNest = (geo, s = 0.78) => bed(geo, 0.122, 0.096, s), onTray = (geo, s) => bed(geo, 0.158, 0.09, s);
  /** Without its tripod it opens where it lies. */
  const flat = (k) => k.e.data.module?.legs === false, drop = (k) => (flat(k) ? CASE.rise : 0);
  const lift = (k) => (CASE.rise - drop(k)) * ease(line(k.k, 0, 0.55)), turn = (k) => CASE.turn * ease(line(k.k, 0.4, 0.95));
  function pose(k) {
    const u = k.e.group.userData.thing, up = lift(k), open = turn(k), out = ease(line(k.k, 0.62, 1));
    if (!u?.lid) return;
    u.body.position.y = up; u.lid.position.set(CASE.hinge[0], CASE.hinge[1] + up, CASE.hinge[2]); u.lid.rotation.x = -open;
    k.top.position.y = up; k.top.visible = open > 0.12;
    if (k.screen.mesh.parent !== u.lid) u.lid.add(k.screen.mesh);
    k.screen.mesh.visible = open > 0.12; k.lid?.pose(k.k, hasCard(k));
    k.legs.forEach((m, i) => {
      const [[x, z], [fx, fz]] = LEGS[i], s = up / CASE.rise;
      a.set(x, up + 0.006, z); b.set(x + (fx - x) * s, 0.004, z + (fz - z) * s);
      v.subVectors(b, a); const l = v.length();
      m.visible = l > 0.03; m.position.copy(a); m.quaternion.setFromUnitVectors(UP, v.normalize()); m.scale.y = l;
    });
    k.tray.position.x = 0.14 + (TRAY[0] - 0.14) * out; k.tray.visible = out > 0.02;
    const have = nests(k);
    k.spares.forEach((m, i) => {
      const n = have[i]; m.visible = !!n && k.busy[i] !== true;
      if (!m.visible) return;
      const geo = shape(n.machine, n.id, false); m.material = k.hot === `spare:${i}` ? lit() : solid();
      if (m.geometry !== geo) { const b = inNest(geo); m.geometry = geo; m.position.set(SPARE[i] + b.p[0], CASE.deck + 0.0046 + b.p[1], SPARE_Z + b.p[2]); m.quaternion.copy(b.q); m.scale.setScalar(b.s); }
    });
    for (const w of ['a', 'b']) { k.probes[w].visible = !k.busy[w]; k.probes[w].material = k.hot === `probe:${w}` ? lit() : solid(); }
    k.tape.visible = !k.busy.tape; k.tape.material = k.hot === 'tape' ? lit() : solid();
  }
  /** A point of the case in the system frame; `at` counts it on its legs. */
  const sys = (k, p) => raw(k, [p[0], p[1] - drop(k), p[2]]);
  /** The same for a point that was measured on this very case. */
  const raw = (k, p) => { v.set(p[0], p[1], p[2]).applyQuaternion(k.e.q); return [k.e.sys[0] + v.x, k.e.sys[1] + v.y, k.e.sys[2] + v.z]; };
  /** Where things are on it, in its own metres. */
  const at = {
    probe: (w) => [DOCK[w][0], DOCK[w][1] + CASE.rise, DOCK[w][2]], cable: (w) => [0.07 + (w === 'b' ? 0.09 : 0), CASE.deck + 0.012 + CASE.rise, 0.08],
    tape: () => [TAPE[0], TAPE[1] + CASE.rise + 0.013, TAPE[2]], spare: (i) => [SPARE[i] ?? 0, CASE.deck + CASE.rise + 0.02, SPARE_Z],
    old: (i) => [TRAY[0], TRAY[1] + CASE.rise + 0.004, OLD[i % 3]], tray: () => [TRAY[0], TRAY[1] + CASE.rise, 0], body: () => [0, CASE.rise + 0.05, 0.12],
    /** A point of the lid's inside, `d` metres from its hinge. */
    lid: (lx, d) => { const s = Math.sin(CASE.turn), c = Math.cos(CASE.turn); return [lx, CASE.hinge[1] + CASE.rise + s * d - c * 0.0032, CASE.hinge[2] + c * d + s * 0.0032]; },
    /** A point of the screen, px from its left top corner. */
    screen: (x, y) => at.lid((x / W - 0.5) * SCREEN.w, SCREEN.z + (0.5 - y / H) * SCREEN.h),
    /** The clip at its side, or the card under it. */
    card: (k) => at.lid(CARD.x + (hasCard(k) ? CARD.w / 2 : 0.02), CARD.z),
  };
  /** How a unit lies in a nest or on the tray: {p, q, s} in the case's own metres; `s0`: its size on the vehicle. */
  function lying(where, i, geo, s0) {
    const b = where === 'nest' ? inNest(geo, Math.min(s0, 0.78)) : onTray(geo, s0), [x, y, z] = where === 'nest' ? [SPARE[i], CASE.deck + CASE.rise + 0.0046, SPARE_Z] : at.old(i);
    return {p: [x + b.p[0], y + b.p[1], z + b.p[2]], q: b.q, s: b.s};
  }
  /** Where a look meets the screen: [x, y] px, or null. */
  function onScreen(k, eye, dir) {
    if (k.k < 1) return null;
    q0.copy(k.e.q).invert(); a.set(eye[0] - k.e.sys[0], eye[1] - k.e.sys[1], eye[2] - k.e.sys[2]).applyQuaternion(q0); a.y += drop(k); b.set(...dir).applyQuaternion(q0);
    const o = at.screen(0, 0), X = at.screen(W, 0), Y = at.screen(0, H), n = V(0, -Math.cos(CASE.turn), Math.sin(CASE.turn)), t = v.set(o[0] - a.x, o[1] - a.y, o[2] - a.z).dot(n) / b.dot(n);
    if (!(t > 0) || b.dot(n) >= 0) return null;
    v.copy(a).addScaledVector(b, t).sub(V(...o));
    const u = v.dot(V(X[0] - o[0], X[1] - o[1], X[2] - o[2])) / SCREEN.w ** 2, w = v.dot(V(Y[0] - o[0], Y[1] - o[1], Y[2] - o[2])) / SCREEN.h ** 2;
    return u >= 0 && u <= 1 && w >= 0 && w <= 1 ? [u * W, w * H] : null;
  }
  /** Are the eyes before the lid, not behind its back? */
  const before = (k, eye) => { q0.copy(k.e.q).invert(); a.set(eye[0] - k.e.sys[0], eye[1] - k.e.sys[1], eye[2] - k.e.sys[2]).applyQuaternion(q0); a.y += drop(k); const o = at.screen(W / 2, H / 2); return (a.y - o[1]) * -Math.cos(CASE.turn) + (a.z - o[2]) * Math.sin(CASE.turn) > 0.05; };
  return {
    all, nests, sys, raw, at, lying, onScreen, before, isOpen, hasCard, T,
    entries: () => store.list.filter((e) => e.kind === T.thing),
    get: (id) => all.get(id) ?? null,
    /** The hands unfold it now: it rises, it does not stand there at once. */
    opens(id) { opening.add(id); },
    step(dt) {
      for (const e of store.list) if (e.kind === T.thing && isOpen(e) && !all.has(e.id)) dress(e);
      for (const k of [...all.values()]) {
        const e = store.get(k.id);
        if (!e || e !== k.e || e.where === 'hand') { strip(k); continue; }
        const was = k.k, on = isOpen(e);
        k.k = clamp(k.k + (on ? dt / 0.95 : -dt / 0.8));
        if (on && was < 0.55 && k.k >= 0.55) R.sfx('gkClamp', {gain: 0.4, at: e.sys, s: 0.4});
        if (!on && was > 0.05 && k.k <= 0.05) R.sfx('gkCase', {gain: 0.5, at: e.sys});
        if (!on && k.k === 0) { strip(k); continue; }
        pose(k);
      }
    },
  };
}
