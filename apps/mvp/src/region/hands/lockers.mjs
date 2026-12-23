// The lockers of the district: a real door on every steel box (`locker`
// spots), it swings open, the things stand on the shelves and come out one by
// one. The player's own opens; the others' doors only rattle.
import * as THREE from 'three';
import {Kit, bbox, cyl, solidMaterial, P, nameCell} from '../things.mjs';
import {placeMove} from './moves.mjs';
import {createLay} from './lay.mjs';
import {add, dist, dot, sub, qmul, qrot, qYawPitch, D2R} from '../../game/math.mjs';

const W = 0.6, D = 0.52, T = 0.022;
/** Shelves by height over the floor, m: the eyes' one first. */
const SHELF = [1.105, 0.635, 1.60, 0.10], ROOM = [0.42, 0.42, 0.36, 0.48];
const CAP = 120;
/** Whose shelf is whose when the locker is first seen: food and water before the eyes, the heavy below, small tools above. */
const HOME = {air: 1, battery: 1, canteen: 1, ingot: 1, chunk: 1, part: 1, handbox: 3, canister: 3, coolbag: 3, hardcase: 3, module: 3, parcel: 3, backpack: 3, drill: 3, carbine: 3, gunpack: 3, guncase: 3, guncrate: 3, overalls: 3, jacket: 3, vest: 3, helmet: 3, gloves: 2, multitool: 2, tester: 2, wrench: 2, medpen: 2, keycard: 2, chip: 2, pistol: 2};

function doorGeo(mine) {
  const k = new Kit(), h = 1.875, w = W - 0.012, C = {c: mine ? 0x6d7a86 : 0x5d6670, r: 0.42, m: 0.25}, L = {c: 0x3d454d, r: 0.5, m: 0.2};
  // Hinge at x = 0, the leaf goes to −x; the outside looks to −z.
  k.add(bbox(w, h, T, 0.006), C, {p: [-w / 2, h / 2, 0]});
  k.add(bbox(w - 0.09, h - 0.62, 0.006, 0.003), L, {p: [-w / 2, h / 2 - 0.10, -T / 2 - 0.001]});
  k.add(bbox(w - 0.11, h - 0.64, 0.006, 0.003), C, {p: [-w / 2, h / 2 - 0.10, -T / 2 - 0.004]});
  for (let i = 0; i < 4; i++) k.add(bbox(0.26, 0.012, 0.010, 0.004), L, {p: [-w / 2, h - 0.17 - i * 0.032, -T / 2 - 0.002]});
  // The handle: a bar on two feet in a dark recess, at the free edge.
  k.add(bbox(0.075, 0.24, 0.008, 0.004), {c: 0x22272c, r: 0.6}, {p: [-w + 0.075, h * 0.53, -T / 2 - 0.004]});
  for (const y of [-0.075, 0.075]) k.add(bbox(0.018, 0.018, 0.03, 0.004), P.steel, {p: [-w + 0.075, h * 0.53 + y, -T / 2 - 0.018]});
  k.add(cyl(0.0095, 0.19, 0.004, 14), mine ? P.orange : P.steel, {p: [-w + 0.075, h * 0.53 - 0.095, -T / 2 - 0.034]});
  k.add(bbox(0.03, 0.012, 0.006, 0.002), mine ? P.on : P.off, {p: [-w + 0.075, h * 0.53 + 0.145, -T / 2 - 0.004]});
  if (mine) k.label(nameCell('ВАШ', 'шкафчик', '#e8752a'), 0.17, 0.075, {p: [-w / 2, h - 0.36, -T / 2 - 0.0085], r: [0, Math.PI, 0]}, {c: 0xffffff, r: 0.5});
  // Inside of the door: a lining and two hooks.
  k.add(bbox(w - 0.07, h - 0.10, 0.006, 0.003), {c: 0x8b96a0, r: 0.6, m: 0.05}, {p: [-w / 2, h / 2, T / 2 + 0.002]});
  for (const y of [0.45, 1.0, 1.45]) k.add(bbox(w - 0.14, 0.022, 0.010, 0.004), {c: 0x6a747d, r: 0.5, m: 0.2}, {p: [-w / 2, y, T / 2 + 0.008]});
  for (const x of [0.16, 0.30, 0.44]) { k.add(bbox(0.016, 0.05, 0.008, 0.003), P.steel, {p: [-x, h - 0.17, T / 2 + 0.008]}); k.add(bbox(0.012, 0.010, 0.036, 0.004), P.steel, {p: [-x, h - 0.188, T / 2 + 0.026], r: [-0.35, 0, 0]}); }
  return k.merge();
}
function innerGeo() {
  const k = new Kit(), S = {c: 0x8b96a0, r: 0.55, m: 0.05};
  for (const y of [SHELF[0], SHELF[1]]) { k.add(bbox(W - 0.055, 0.016, D - 0.07, 0.004), S, {p: [0, y - 0.018, 0.02]}); k.add(bbox(W - 0.06, 0.028, 0.010, 0.003), {c: 0x59636c, r: 0.5}, {p: [0, y - 0.022, -D / 2 + 0.055]}); }
  // A strip of light under each shelf.
  for (const y of [SHELF[0], SHELF[1], 1.555]) k.add(bbox(W - 0.14, 0.006, 0.012, 0.002), {c: 0xfff1d8, r: 0.4, g: 2.4}, {p: [0, y - 0.034, -D / 2 + 0.085]});
  return k.merge();
}

export function createLockers(ctx) {
  const {R, rig, store, g} = ctx;
  const root = new THREE.Group();
  root.name = 'things:lockers';
  R.view.scene.add(root);
  const mat = solidMaterial({key: 'locker'}), geo = {mine: doorGeo(true), other: doorGeo(false), inner: innerGeo()};
  const list = [], byPlace = new Map();
  for (const {place, spot, sys} of R.spots('locker')) {
    const f = R.frameOf(place), box = R.places[place].solids?.find((s) => s.id === `${spot.id}_box`);
    if (!box) continue;
    const yaw = (spot.yaw ?? 0) * D2R, c = [(box.min[0] + box.max[0]) / 2, box.min[1], (box.min[2] + box.max[2]) / 2];
    const l = {id: `${place}/${spot.id}`, place, spot, sys, f, c, yaw, q: qYawPitch(yaw, 0), mine: spot.owner === 'player', open: 0, want: 0, i: 0, rattle: 0, lays: SHELF.map(() => createLay(W - 0.07, D - 0.10, {layers: 2})), shelfOf: new Map(), last: 0};
    list.push(l);
    if (!byPlace.has(place)) byPlace.set(place, {f, all: []});
    byPlace.get(place).all.push(l);
  }
  for (const [place, B] of byPlace) {
    const G = new THREE.Group();
    G.name = `things:lockers:${place}`; G.visible = false;
    B.group = G; B.near = false;
    for (const key of ['mine', 'other', 'inner']) {
      const of = B.all.filter((l) => (key === 'inner' ? l.mine : l.mine === (key === 'mine')));
      if (!of.length) continue;
      const m = new THREE.InstancedMesh(geo[key], mat, of.length);
      m.castShadow = key !== 'inner'; m.receiveShadow = true; m.frustumCulled = false; m.name = `lockers:${key}`;
      G.add(m); B[key] = m;
      of.forEach((l, i) => { if (key === 'inner') l.k = i; else { l.i = i; l.mesh = m; } });
    }
    root.add(G);
    B.r = R.places[place].radius ?? 120;
    B.dirty = true;
  }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), qd = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
  const local = (l, p) => add(l.c, qrot(l.q, p));
  /** The system point of a point of the locker (x — the viewer's left, y up, z into the wall). */
  const sysOf = (l, p) => l.f.toSys(local(l, p));
  function writeDoor(l) {
    // The hinge stands at the viewer's left; the leaf swings out to 104°.
    const a = -(l.open * 1.82 + (l.rattle > 0 ? Math.sin(l.rattle * 60) * 0.012 * l.rattle : 0));
    q4.set(l.q[1], l.q[2], l.q[3], l.q[0]);
    const p = local(l, [W / 2 - 0.006, 0.09, -D / 2 - T / 2 - 0.002]);
    m4.compose(v3.set(...p), q4.multiply(qd.setFromAxisAngle(Y, a)), one);
    l.mesh.setMatrixAt(l.i, m4); l.mesh.instanceMatrix.needsUpdate = true;
  }
  for (const B of byPlace.values()) for (const l of B.all) { writeDoor(l); if (l.mine) { q4.set(l.q[1], l.q[2], l.q[3], l.q[0]); m4.compose(v3.set(...local(l, [0, 0, 0])), q4, one); B.inner.setMatrixAt(l.k, m4); B.inner.instanceMatrix.needsUpdate = true; } }

  const items = (l) => R.st.person?.lockers?.[l.id] ?? [];
  const used = (l) => items(l).reduce((s, t) => s + (t.vol ?? 0), 0);
  /** Where a thing stands in the locker: its shelf's lay (a new one goes to the shelf `want` first). */
  function lay(l, list_, want = 0) {
    const ids = new Set(list_.map((t) => t.id));
    for (const id of l.shelfOf.keys()) if (!ids.has(id)) l.shelfOf.delete(id);
    for (const t of list_) {
      if (l.shelfOf.has(t.id)) continue;
      const order = [l.seen ? want : HOME[t.kind] ?? 0, 0, 1, 2, 3].filter((x, i, a) => a.indexOf(x) === i);
      let to = null;
      for (const s of order) {
        l.lays[s].sync([...list_.filter((x) => l.shelfOf.get(x.id) === s), t]);
        const a = l.lays[s].at.get(t.id);
        if (a && a.layer === 0 && a.f.h <= ROOM[s]) { to = s; break; }
      }
      l.shelfOf.set(t.id, to ?? want);
    }
    SHELF.forEach((_, s) => l.lays[s].sync(list_.filter((t) => l.shelfOf.get(t.id) === s)));
    l.seen = true;
  }
  const P0 = {p: new THREE.Vector3(), q: new THREE.Quaternion()};
  function standsAt(l, id) {
    const s = l.shelfOf.get(id), o = l.lays[s]?.pose(id, P0);
    if (!o) return null;
    // The tray's +z looks at the viewer: that is −z of the locker; its x turns too.
    const p = sysOf(l, [-o.p.x, SHELF[s] - 0.008 + o.p.y, 0.02 - o.p.z]);
    const q = qmul(l.f.q, qmul(l.q, qYawPitch(Math.PI, 0)));
    return {p, q: new THREE.Quaternion(q[1], q[2], q[3], q[0]).multiply(o.q), mid: sysOf(l, [-o.mid.x, SHELF[s] - 0.008 + o.mid.y, 0.02 - o.mid.z]), r: o.r};
  }
  let shownOf = null, seen = null;
  function show(l) {
    // Only the open one shows its things.
    if (shownOf && shownOf !== l) store.unplace('locker');
    shownOf = l; seen = null;
  }
  function sync() {
    if (!shownOf || seen === R.st.person) return;
    seen = R.st.person;
    const it = items(shownOf);
    lay(shownOf, it, shownOf.last);
    store.place('locker', it.map((t) => ({d: t, ...standsAt(shownOf, t.id)})));
  }

  function toggle(l, on) {
    if (on && !l.mine) { l.rattle = 1; R.sfx('hand_latch', {gain: 0.4, at: l.sys}); R.toast('Шкафчик чужой', 'заперт'); return true; }
    if (on) { for (const o of list) if (o !== l && o.want) toggle(o, false); show(l); }
    l.want = on ? 1 : 0;
    R.sfx('hand_latch', {gain: 0.45, at: l.sys}); R.sfx('hand_hinge', {gain: 0.4, at: l.sys, delay: 0.08});
    return true;
  }
  /** How high over the locker's foot the look meets its face. */
  function lookY(l, eye) {
    const {dir} = R.eyeDir(), n = l.f.dirToSys(qrot(l.q, [0, 0, 1])), k = dot(dir, n);
    if (k < 0.05) return 1.1;
    const t = dot(sub(sysOf(l, [0, 0, -D / 2]), eye), n) / k;
    return l.f.toLocal(add(eye, dir.map((x) => x * t)))[1] - l.c[1];
  }
  /** The door's handle now. */
  const handle = (l) => { const a = -l.open * 1.82, x = -(W - 0.012) + 0.075, z = -T / 2 - 0.034; return sysOf(l, [W / 2 - 0.006 + x * Math.cos(a) + z * Math.sin(a), 0.09 + 1.875 * 0.53, -D / 2 - T / 2 - x * Math.sin(a) + z * Math.cos(a)]); };
  function pull(l, on) {
    if (rig.cur) return true;
    if (ctx.held && ctx.two(ctx.held.kind)) { R.toast('Руки заняты', 'X — поставить'); return true; }
    return ctx.play(ctx.clip('reach', {target: () => handle(l), s: on ? 0.62 : 0.5, at: 0.4, side: ctx.held ? -1 : 1, grab: 0.011, run: () => toggle(l, on)}));
  }

  /** Put the held thing on the shelf the dot is on. */
  function putIn(l) {
    const h = ctx.held;
    if (!h) return false;
    const vol = h.data.vol ?? 0;
    if (used(l) + vol > CAP) { R.toast('Не помещается', `нужно ${ctx.litres(vol)}, свободно ${ctx.litres(CAP - used(l))}`); return true; }
    const y = lookY(l, R.eyeDir().eye);
    l.last = SHELF.map((s, i) => [Math.abs(s + 0.12 - y), i]).sort((a, b) => a[0] - b[0])[0][1];
    lay(l, [...items(l), h.data], l.last);
    const to = standsAt(l, h.id);
    ctx.leanFor(to.p, 0.8);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, to: () => to, s: 0.6,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('thing_put', {place: l.place, spot: l.spot.id, thing: h.id}, l.sys);
        if (r.ok) { sync(); store.settle(h.id, m, 0.1); R.sfx('hand_set', {kind: h.kind, gain: 0.5, at: to.p}); } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
    }));
  }

  ctx.addFocus((eye, out) => {
    for (const l of list) {
      if (dist(l.sys, eye) > 2.7) continue;
      // All of its height counts: the point of its face nearest to the look.
      const y = Math.max(0.2, Math.min(1.8, lookY(l, eye)));
      out.push({kind: 'locker', id: l.id, l, p: sysOf(l, [0, y, l.want ? -0.05 : -D / 2]), r: 0.27, reach: 2.45, bias: l.want && ctx.held ? -0.3 : 0.45, slack: 0.7, keys: ['KeyX', 'KeyG'], lines: () => lines(l), press: (code) => press(l, code)});
    }
  });
  function lines(l) {
    if (!l.mine) return ['Шкафчик · чужой', ''];
    const n = items(l).length, a = `Ваш шкафчик · ${ctx.litres(used(l))} из ${CAP} л`;
    if (!l.want) return [n ? a : 'Ваш шкафчик · пусто', 'E — открыть'];
    return [a, ctx.held ? 'E — положить сюда' : 'E — закрыть'];
  }
  function press(l, code) {
    if (code === 'KeyE') { if (!l.want) return pull(l, true); if (ctx.held && l.mine) return rig.cur ? true : putIn(l); return pull(l, false); }
    if (code === 'KeyX' && l.want && ctx.held) return rig.cur ? true : putIn(l);
    return false;
  }

  return {
    list, toggle, items, get open() { return shownOf; },
    byId: (id) => list.find((l) => l.id === id),
    sync,
    step(dt) {
      const eye = R.game.eyeWorld();
      for (const l of list) {
        if (l.want && dist(l.sys, eye) > 3.6) toggle(l, false);
        if (l.open === l.want && l.rattle <= 0) continue;
        const d = Math.sign(l.want - l.open) * dt / (l.want ? 0.55 : 0.42);
        l.open = Math.abs(l.want - l.open) <= Math.abs(d) ? l.want : l.open + d;
        l.rattle = Math.max(0, l.rattle - dt * 2.6);
        if (l.open === 0 && l.want === 0 && shownOf === l) { store.unplace('locker'); shownOf = null; R.sfx('hand_latch', {gain: 0.4, at: l.sys}); }
        writeDoor(l);
      }
      sync();
    },
    draw(eye) {
      for (const B of byPlace.values()) {
        const o = B.f.origin, x = o[0] - eye[0], y = o[1] - eye[1], z = o[2] - eye[2];
        B.group.visible = x * x + y * y + z * z < (B.r + 40) ** 2;
        if (!B.group.visible) continue;
        B.group.position.set(x, y, z); B.group.quaternion.set(B.f.q[1], B.f.q[2], B.f.q[3], B.f.q[0]);
      }
    },
  };
}
