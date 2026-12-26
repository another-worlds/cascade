// The everyday things of the district (`use` spots, GAMEPLAY.md): switches,
// sinks and showers, hot tea, stoves, fridges, drawers, cabinets, radios,
// notes, bells, dice, plants, extinguishers. The hand really goes to the
// thing, the thing answers with a movement and a sound, and what changed is
// kept by the core (region/daily.rs): everybody would see the same.
//
//   R.daily.list — every fixture: {id: 'place/spot', place, spot, use, sys, sysOf(p)}
//   R.daily.use(x) — what E does with it; R.daily.dark(place, room) → 0 … 1
//   R.daily.fire.heatOf(car) — what is left of a burning vehicle's fire
//
// Their drawing is in daily/models.mjs, a room without light in daily/dark.mjs.
import * as THREE from 'three';
import {Kit, thingMesh, thingSize, syncThing, canOpen} from './things.mjs';
import {slimGeometry} from './slim.mjs';
import {takeMove, placeMove, keysMove, camUp} from './hands/moves.mjs';
import {POSES, handQ, V, gripMatrix} from './hands/rig.mjs';
import {createLay} from './hands/lay.mjs';
import * as M from './daily/models.mjs';
import {setDark} from './daily/dark.mjs';
import {createWater} from './daily/water.mjs';
import {addSounds, tuneNote} from './daily/sounds.mjs';
import {createNotes} from './daily/notes.mjs';
import {createDice} from './daily/dice.mjs';
import {createFire} from './daily/fire.mjs';
import {createToss} from './daily/toss.mjs';
import {add, mad, dist, qmul, qrot, qYawPitch, clamp, D2R} from '../game/math.mjs';

addSounds();
const QT = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0]);
const ONE = V(1, 1, 1);
/** What a tray of each holds in height, m; `low`: bottles lie on their side there. */
const ROOM = {fridge: {h: 0.33, layers: 2}, medkit: {h: 0.15, layers: 1}, chest: {h: 0.16, layers: 2, low: true}, stone: {h: 0.12, layers: 1, low: true}};
const WALK = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'];
const mins = (s) => `${Math.max(1, Math.round(s / 60))} мин`;

export function createDaily(R) {
  const {g, view, game} = R, D = R.data.daily ?? {}, ctx = R.hands.ctx, {rig, store} = ctx, mat = M.material();
  const S = () => R.st.daily ?? {};

  // ---------- the fixtures ----------
  const list = R.spots('use').map(({place, spot, sys}) => {
    const f = R.frameOf(place), q = qYawPitch(((spot.yaw ?? 0) + 180) * D2R, 0);
    const x = {id: `${place}/${spot.id}`, place, spot, use: spot.use, sys, f, q, foot: spot.foot, top: spot.on === 'top', d: 1e9};
    x.at = (p) => add(x.foot, qrot(q, p)); x.sysOf = (p) => f.toSys(x.at(p)); x.outL = qrot(q, [0, 0, 1]);
    const s = qmul(f.q, q); x.Q = QT(s); // its turn in the world
    x.arg = {place, spot: spot.id};
    return x;
  });
  const byId = new Map(list.map((x) => [x.id, x]));
  const byPlace = new Map();
  for (const x of list) { if (!byPlace.has(x.place)) byPlace.set(x.place, {all: [], near: new THREE.Group()}); const B = byPlace.get(x.place); B.all.push(x); x.group = B.near; }
  const mount = (x, geo, p, name) => { const m = new THREE.Mesh(geo, mat); m.position.set(...x.at(p)); m.quaternion.copy(QT(x.q)); m.name = `daily:${x.use}:${name}`; m.castShadow = m.receiveShadow = true; x.group.add(m); return m; };
  const cup = thingMesh('cup', {ml: 0}).userData.thing.body;
  const rackOf = (x, i) => (x.top ? M.RACK.teaTop : M.RACK.tea)[i];
  for (const [place, B] of byPlace) {
    const root = view.built[place].group, k = new Kit();
    for (const x of B.all) M.addStill(k.list, x.use, x.spot);
    if (k.list.length) {
      const still = new THREE.Mesh(slimGeometry(k.merge()), mat);
      still.name = `daily:${place}`; still.castShadow = still.receiveShadow = true;
      root.add(still);
    }
    B.near.name = `daily:${place}:near`; root.add(B.near);
    const teas = B.all.filter((x) => x.use === 'tea');
    if (teas.length) {
      B.cups = new THREE.InstancedMesh(cup.geometry, cup.material, teas.length * 6);
      B.cups.name = `daily:cups:${place}`; B.cups.frustumCulled = false; B.cups.castShadow = B.cups.receiveShadow = true; B.near.add(B.cups);
      teas.forEach((x, i) => { x.cups = {mesh: B.cups, i: i * 6, n: -1}; });
    }
    for (const x of B.all) {
      if (x.use === 'switch') { x.m = mount(x, M.rocker(true), [0, 1.222, 0.014], 'rocker'); x.tilt = 0.16; }
      if (x.use === 'shower') x.m = mount(x, M.knob(), [0, 1.12, 0.026], 'knob');
      if (x.use === 'bell') { x.m = mount(x, M.button(), [0, 0.054, 0], 'button'); x.in = 0; }
      if (x.use === 'radio') {
        const y = x.top ? 0 : 1.335, z = x.top ? 0 : 0.105;
        x.box = [0, y + 0.09, z + 0.05]; x.knobAt = [0.112, y + 0.078, z + 0.056]; x.m = mount(x, M.dial(), x.knobAt, 'dial');
        const s = new Kit(); s.label(M.CELL.scale, 0.150, 0.030, {p: [-0.02, 0, 0]}, {c: 0xffffff, r: 0.4, g: 1.3}); s.add(new THREE.BoxGeometry(0.0022, 0.026, 0.002), {c: 0xff5a1f, r: 0.4, g: 2}, {p: [0.02, 0, 0.0012]});
        x.lit = mount(x, (radioLit ??= s.merge()), [0, y + 0.040, z + 0.0592], 'scale'); x.lit.visible = false; x.lit.castShadow = false;
      }
      if (x.use === 'stove') { x.pl = x.top ? M.PLATES.stoveTop : M.PLATES.stove; x.glow = x.pl.map((p) => { const m = mount(x, M.heat(x.top ? 0.098 : 0.112), [p[0], p[1] - 0.0034, p[2]], 'heat'); m.visible = m.castShadow = false; return m; }); x.on = [null, null]; x.done = new Set(); }
      if (M.HOLDS[x.use]) {
        const H = x.H = M.HOLDS[x.use], r = ROOM[x.use];
        x.m = mount(x, M.leaf(x.use), H.hinge, 'leaf'); x.base = x.m.position.clone(); x.bq = x.m.quaternion.clone();
        x.a = 0; x.v = 0; x.lays = H.trays.map((t) => createLay(t[3], t[4], {layers: r.layers, low: !!r.low})); x.shelfOf = new Map();
      }
      if (x.use === 'plant') { const p = M.plantGeo(); x.leaves = p; x.m = mount(x, p.g, [0, 0.35, 0.26], 'leaves'); x.wet = 0; x.drawn = -1; }
    }
  }
  const notes = createNotes(R, list), dice = createDice(R, list), water = createWater(R), fire = createFire(R, water), toss = createToss(R);

  // ---------- rooms and their light ----------
  const rooms = new Map();
  for (const x of list) if (x.use === 'switch') {
    const key = `${x.place}/${x.spot.room}`;
    if (!rooms.has(key)) rooms.set(key, {key, place: x.place, f: x.f, min: x.spot.box[0], max: x.spot.box[1], k: 0, off: false, t: 9, mid: x.f.toSys([0, 1, 2].map((i) => (x.spot.box[0][i] + x.spot.box[1][i]) / 2))});
    x.lightOf = rooms.get(key);
  }
  const lamps = new Map();
  /** The real lamps of a place with their own strength (the pool copies them each frame). */
  function lampsOf(place) {
    if (!lamps.has(place)) {
      const root = view.built[place].group, out = [], p = V();
      root.updateWorldMatrix(true, true);
      root.traverse((l) => { if ((l.isPointLight || l.isSpotLight) && l.userData.full !== 0) { l.getWorldPosition(p); root.worldToLocal(p); out.push({l, full: (l.userData.full ??= l.intensity), p: [p.x, p.y, p.z]}); } });
      lamps.set(place, out);
    }
    return lamps.get(place);
  }
  const inBox = (r, p, e) => p.every((v, i) => v > r.min[i] - e && v < r.max[i] + e);
  let offSeen = null; const off = new Set();
  function stepRooms(dt) {
    const s = S();
    if (offSeen !== s) { offSeen = s; off.clear(); for (const k of s.off ?? []) off.add(k); }
    for (const r of rooms.values()) {
      const want = off.has(r.key);
      if (want !== r.off) { r.off = want; r.t = 0; }
      r.t += dt;
      const was = r.k;
      // A lamp that comes back blinks twice before it burns.
      if (want) r.k = Math.min(1, r.k + dt / 0.13); else if (r.k > 0) { if (r.t < 0.05) r.k = 0.3; else if (r.t < 0.12) r.k = 0.95; else if (r.t < 0.17) r.k = 0.35; else r.k = Math.max(0, Math.min(r.k, 0.6) - dt / 0.22); }
      if (r.k === was) continue;
      for (const q of lampsOf(r.place)) if (inBox(r, q.p, 0.35)) q.l.intensity = q.full * (1 - 0.96 * r.k);
    }
  }
  const darkNow = [];
  function drawRooms(eye, camQ) {
    darkNow.length = 0;
    let at = null, near = 1e9;
    for (const r of rooms.values()) if (r.k > 0.002) { r.d = dist(r.mid, eye); if (r.d < near) { near = r.d; at = r.place; } }
    if (at) { for (const r of rooms.values()) if (r.k > 0.002 && r.place === at) darkNow.push(r); darkNow.sort((a, b) => a.d - b.d); }
    setDark(darkNow, at ? R.frameOf(at) : g.frame, eye, camQ);
  }

  // ---------- helpers of the hands ----------
  const full = () => !!ctx.held && ctx.two(ctx.held.kind), side = () => (ctx.held ? -1 : 1);
  const deny = () => R.sfx('ui', {kind: 'deny', gain: 0.3});
  const busy = () => { R.toast('Руки заняты', 'X — поставить'); deny(); return true; };
  const upCam = () => { const u = ctx.upHere(); return camUp(rig, V(u[0], u[1], u[2])); };
  /** A finger or a hand to a point, then `run`. */
  const reach = (clip, p, run, o = {}) => { ctx.leanFor(typeof p === 'function' ? p() : p, 0.7); return ctx.play(ctx.clip(clip, {target: p, side: side(), run, ...o})); };
  const isDry = (x) => R.st.person?.taps?.[x.place] === false;
  function cough(x, p, text) { R.sfx('hand_cough', {gain: 0.6, at: x.sysOf(p)}); R.toast(text ?? 'Воды нет', '', 3.5); }
  const drink = () => (ctx.held?.data.ml_max ? ctx.held : null);

  // ---------- light ----------
  function toggleLight(x) {
    const p = x.sysOf([0, 1.215, 0.022]), run = () => { const r = R.act('use_switch', x.arg, x.sys, 2.6); if (r.ok) R.sfx('daily_switch', {on: r.on, gain: 0.55, at: p}); };
    if (full()) { R.sfx('rustle', {gain: 0.25}); run(); return true; } // both hands carry something: the elbow does it
    return reach('press', p, run, {s: 0.40, at: 0.48});
  }

  // ---------- water ----------
  function wash(x) {
    if (full()) return busy();
    const N = x.sysOf(M.NOZZLE.sink), one = !!ctx.held, c = V(), u = V();
    const fR = V(-0.78, -0.16, -0.60).normalize(), bR = V(0.10, 0.92, -0.38), fL = V(0.78, -0.10, -0.62).normalize(), bL = V(-0.05, -0.95, 0.30);
    const qR = handQ(fR.toArray(), bR.toArray()), qL = handQ(fL.toArray(), bL.toArray());
    let ph = 0, res = null, rub = 0;
    const mid = () => { rig.toCam(N, c); return c.addScaledVector(u.copy(upCam()), -0.17); };
    const under = (F, b, q, k) => ({q, pose: k > 0 ? POSES.flat : POSES.palm, k: 1, w: () => { const s = Math.sin(ph * 10.5) * 0.026 * k; return V().copy(mid()).addScaledVector(F, -0.088 + s).addScaledVector(b, k > 0 ? 0.030 : 0.026); }});
    const keys = (K0) => [{t: 0, rest: true}, {t: 0.22, ...K0}, {t: 0.82, ...K0}, {t: 1, rest: true}];
    ctx.leanFor(N, 0.8);
    return ctx.play(keysMove({
      clip: 'wash', s: isDry(x) ? 1.5 : 2.3, at: 0.24, ...(one ? {} : {R: keys(under(fR, bR, qR, 1))}), L: keys(under(fL, bL, qL, -1)),
      run: () => {
        res = R.act('use_wash', x.arg, x.sys, 2.6);
        if (res.ok && res.dry) { R.sfx('hand_squeak', {gain: 0.25, at: N}); cough(x, M.NOZZLE.sink, res.text); } else if (res.ok) R.sfx('daily_splash', {gain: 0.35, at: N});
      },
      step: (t, dt) => {
        ph += dt; rub += dt;
        if (!res?.ok || res.dry) return;
        if (t < 0.80) { water.run(N, x.f, 0.165); if (rub > 0.3) { rub = 0; R.sfx('daily_rub', {gain: 0.4}); } } else water.stop();
      },
      end: () => { water.stop(); if (res?.done) R.toast('Вы умылись', `раны заживают быстрее: ${mins(res.clean_s)}`); },
    }));
  }
  const sh = {x: null, due: 0, left: 0, done: false, n: 0, away: 0};
  const HEAD = M.NOZZLE.shower;
  function shower(x) {
    if (full()) return busy();
    const p = x.sysOf([0, 1.12, 0.05]);
    return reach('turn', p, () => { R.sfx('hand_squeak', {gain: 0.22, at: p}); if (sh.x === x) dryOff(); else { if (sh.x) dryOff(); Object.assign(sh, {x, due: 0, left: 0, done: false, n: 0, away: 0}); } }, {s: 0.72, at: 0.42, R: 0.026, turn: 0.7});
  }
  function dryOff() { sh.x = null; water.dry(); }
  function stepShower(dt) {
    const x = sh.x;
    if (!x) return;
    const e = x.f.toLocal(game.eyeWorld()), h = x.at(HEAD), away = Math.hypot(e[0] - h[0], e[2] - h[2]) > 1.25 || g.seated;
    sh.due -= dt;
    if (sh.done) { if ((sh.left -= dt) <= 0) dryOff(); return; }
    sh.away = away ? sh.away + dt : 0;
    if (sh.away > 0.9) { dryOff(); R.toast('Душ выключился', sh.n ? 'вода общая: под ней надо стоять' : 'встаньте под воду', 2.5); return; }
    if (sh.due > 0 || away && sh.n) return;
    const r = R.act('use_wash', x.arg, x.sys, 2.6, {quiet: true});
    if (!r.ok || r.dry) { cough(x, HEAD, r.dry ? r.text : r.reason); dryOff(); return; }
    if (!sh.n) water.shower(x.sysOf(HEAD), x.f, HEAD[1] - 0.02);
    sh.n = r.n; sh.due = 1.3;
    if (r.done) { sh.done = true; sh.left = 1.4; R.toast('Вы помылись', `раны заживают быстрее: ${mins(r.clean_s)}`, 4); }
  }

  // ---------- tea ----------
  const cupsAt = (x) => S().cups?.[x.id] ?? D.tea?.rack ?? 6;
  const NZ = (x) => (x.top ? M.NOZZLE.teaTop : M.NOZZLE.tea), GR = (x) => (x.top ? M.GRATE.teaTop : M.GRATE.tea);
  const cupQ = new THREE.Quaternion();
  const cupTurn = (x, i) => cupQ.copy(x.Q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.6 + ((i * 7) % 5) * 0.16));
  function tea(x) {
    if (full()) return busy();
    const v = drink();
    if (v && v.data.ml < v.data.ml_max) return pour(x, true);
    if (v) { R.toast(v.kind === 'can' ? 'Банка ещё не пуста' : v.data.tea ? 'Чай ещё не выпит' : 'Полная', 'F — пить'); return true; }
    const n = cupsAt(x);
    if (n <= 0) { R.toast('Кружек нет', 'верните пустую на полку: G'); return deny(), true; }
    const i = n - 1, go = () => {
      const p = x.sysOf(rackOf(x, i)), q = cupTurn(x, i).clone();
      let got = null;
      ctx.leanFor(p, 0.8);
      ctx.play(takeMove(rig, {
        kind: 'cup', data: {kind: 'cup', ml: 0}, up: V(...ctx.upHere()), at: () => ({p, q}), s: 0.58,
        run: () => {
          const r = ctx.send('use_tea', x.arg, x.sys);
          if (!r.ok) { deny(); return; }
          if (r.dry) { cough(x, NZ(x), r.text); return; }
          got = r; blank(r.thing); R.sfx('clink', {gain: 0.35, at: p});
        },
        end: () => { if (got) pour(x, false, got); },
      }));
    };
    if (ctx.held) return ctx.stow({then: () => { if (!ctx.held) go(); }});
    go(); return true;
  }
  /** The water in it as drawn starts from nothing (the core has filled it already). */
  function blank(id, ml = 0) { const e = store.get(id); if (e) { e.ml = ml; syncThing(e.group, {...e.data, ml}); } }
  function pour(x, act, got = null) {
    const h = ctx.held;
    if (!h) return true;
    const id = h.id, was = act ? h.data.ml ?? 0 : 0, tall = thingSize(h.kind, h.data)[1];
    let r = got, over = false, clock = 0, need = 0;
    const to = {p: x.sysOf(GR(x)), q: x.Q.clone()};
    if (tall > NZ(x)[1] - GR(x)[1] - 0.02) to.q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.42)); // a bottle leans under a low tap
    ctx.leanFor(to.p, 0.8);
    return ctx.play(placeMove(rig, {
      clip: 'fill', kind: h.kind, data: h.data, s: 1.0, share: 0.45, to: () => to,
      loop: () => !over && ctx.held?.id === id,
      step: (p, dt) => {
        if (p < 0.44) { if (got) blank(id, 0); return; }
        if (over) { water.stop(); return; }
        if (!r) {
          r = ctx.send('use_tea', x.arg, x.sys);
          if (!r.ok || r.dry) { over = true; if (r.dry) cough(x, NZ(x), r.text); else deny(); return; }
          blank(id, was);
        }
        if (!need) { need = (r.ml ?? 0) / 260 + 0.12; R.sfx('hand_squeak', {gain: 0.12, at: x.sysOf(NZ(x))}); }
        clock += dt;
        water.st.full = clock / need;
        water.run(x.sysOf(NZ(x)), x.f, Math.max(0.03, NZ(x)[1] - GR(x)[1] - tall * 0.45), {tea: true});
        if (clock >= need) { over = true; water.stop(); }
      },
      end: () => { water.stop(); if (r?.ok && !r.dry) { R.sfx('clink', {gain: 0.15}); R.toast(r.price ? `Чай, ${r.price} кр` : 'Чай', 'F — пить, пока горячий', 3); } },
    }));
  }
  function rack(x) {
    const h = ctx.held;
    if (h?.kind !== 'cup') return false;
    const i = clamp(cupsAt(x), 0, 5), p = x.sysOf(rackOf(x, i)), q = cupTurn(x, i).clone();
    ctx.leanFor(p, 0.8);
    return ctx.play(placeMove(rig, {
      kind: 'cup', data: h.data, release: true, s: 0.62, to: () => ({p, q}),
      run: () => { const r = ctx.send('use_rack', x.arg, x.sys); if (!r.ok) { deny(); return; } store.forget(h.id); R.sfx('clink', {gain: 0.4, at: p}); if (g.toast?.a?.startsWith('Чай')) g.toast = null; if (r.home) R.toast('Синяя кружка дома', 'чай на «Перевале» теперь даром', 5); },
    }));
  }
  function stepCups(x) {
    const n = clamp(cupsAt(x), 0, 6);
    if (x.cups.n === n) return;
    x.cups.n = n;
    const m = new THREE.Matrix4(), b = QT(x.q);
    for (let i = 0; i < 6; i++) { m.compose(V(...x.at(rackOf(x, i))), cupQ.copy(b).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.6 + ((i * 7) % 5) * 0.16)), i < n ? ONE : V(1e-4, 1e-4, 1e-4)); x.cups.mesh.setMatrixAt(x.cups.i + i, m); }
    x.cups.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- the stove ----------
  const food = () => (ctx.held?.data.class === 'food' ? ctx.held : null);
  const onStove = (x) => S().stove?.[x.id] ?? [];
  function plateOf(x, id) { let i = x.on.indexOf(id); if (i < 0) { i = x.on.indexOf(null); if (i < 0) i = 0; x.on[i] = id; } return i; }
  function lay(x) {
    const h = food();
    if (!h) { R.toast('Плита', 'нужен паёк в руке'); return true; }
    if (h.data.hot) { R.toast('Паёк ещё горячий', 'F — есть'); return true; }
    if (onStove(x).length >= 2) { R.toast('Обе конфорки заняты'); return true; }
    const free = x.on.indexOf(null) < 0 ? 0 : x.on.indexOf(null), p = x.sysOf(x.pl[free]), q = x.Q.clone();
    ctx.leanFor(p, 0.8);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, s: 0.6, to: () => ({p, q}),
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('use_stove', x.arg, x.sys);
        if (!r.ok) { deny(); return; }
        x.on[free] = h.id; stepStove(x); store.settle(h.id, m, 0.1);
        R.sfx('hand_set', {kind: h.kind, gain: 0.5, at: p}); R.sfx('daily_switch', {on: true, gain: 0.25, at: p, delay: 0.12});
      },
    }));
  }
  function stepStove(x) {
    const it = onStove(x), ids = it.map((o) => o.thing.id);
    if (!ids.length && x.on[0] == null && x.on[1] == null) return;
    x.on = x.on.map((id) => (ids.includes(id) ? id : null));
    store.place('stove:' + x.id, it.map((o) => { const p = x.pl[plateOf(x, o.thing.id)]; return {d: o.thing, p: x.sysOf(p), q: x.Q, mid: x.sysOf([p[0], p[1] + 0.03, p[2]]), r: 0.09, take: ['use_stove', {...x.arg, thing: o.thing.id}]}; }));
    x.glow.forEach((m, i) => { m.visible = x.on[i] != null; });
    for (const o of it) if (o.s >= (D.stove?.cook_s ?? 8) && !x.done.has(o.thing.id)) { x.done.add(o.thing.id); R.sfx('daily_beep', {gain: 0.5, at: x.sys}); }
    for (const id of x.done) if (!ids.includes(id)) x.done.delete(id);
  }
  const cooking = (x) => { const o = onStove(x)[0]; if (!o) return null; const left = (D.stove?.cook_s ?? 8) - o.s; return left > 0 ? `Паёк греется: ${Math.ceil(left)} с` : o.s > 60 ? 'Паёк вот-вот подгорит' : 'Паёк горячий'; };

  // ---------- what opens: a fridge, a drawer, a cabinet, a stone ----------
  const items = (x) => R.st.person?.lockers?.[x.id] ?? [];
  const used = (x) => items(x).reduce((s, t) => s + (t.vol ?? 0), 0);
  const isOpen = (x) => !!S().open?.includes(x.id);
  const qa = new THREE.Quaternion(), axis = {y: V(0, 1, 0), x: V(1, 0, 0)}, vh = V();
  /** The leaf where its angle says; the handle goes with it. */
  function poseLeaf(x) {
    const H = x.H;
    if (H.turn === 'z') x.m.position.copy(x.base).add(vh.set(0, 0, x.a).applyQuaternion(x.bq));
    else x.m.quaternion.copy(x.bq).multiply(qa.setFromAxisAngle(axis[H.turn], -x.a));
  }
  function handle(x) {
    const H = x.H;
    if (H.turn === 'z') return x.sysOf([H.handle[0], H.handle[1], H.handle[2] + x.a]);
    vh.set(...H.handle).applyAxisAngle(axis[H.turn], -x.a);
    return x.sysOf([H.hinge[0] + vh.x, H.hinge[1] + vh.y, H.hinge[2] + vh.z]);
  }
  function open(x, on) {
    if (full()) return busy();
    return ctx.play(ctx.clip('reach', {target: () => handle(x), s: x.use === 'stone' ? 0.9 : 0.6, at: 0.42, side: side(), grab: x.use === 'stone' ? 0.03 : 0.012, low: x.use === 'stone', run: () => {
      const r = R.act('use_open', {...x.arg, open: on}, handle(x), 2.6);
      if (!r.ok) return deny();
      x.v = on ? x.H.max * 1.3 : -x.H.max * 0.9;
      const at = handle(x);
      if (on) R.sfx(x.use === 'fridge' ? 'daily_seal' : x.use === 'chest' ? 'daily_drawer' : x.use === 'stone' ? 'hand_set' : 'hand_latch', {gain: 0.5, at, kind: 'chunk'}); else if (x.use === 'chest') R.sfx('daily_drawer', {shut: true, gain: 0.45, at});
    }}));
  }
  function stepLeaf(x, dt) {
    const H = x.H, on = isOpen(x);
    if (!on && x.a === 0) return;
    if (on && x.a === H.max && x.v === 0) return;
    // A weight on a spring: it swings past, knocks at its stop and comes to rest.
    x.v += (on ? (H.max - x.a) * 30 - x.v * 5.4 : -x.a * 24 - H.max * 1.2 - x.v * 3.4) * dt;
    x.a += x.v * dt;
    const k = Math.abs(x.v) / H.max;
    if (x.a >= H.max) { x.a = H.max; if (on && k > 0.5) R.sfx('hand_hinge', {gain: Math.min(0.3, k * 0.10), at: handle(x)}); x.v = k > 0.35 ? -x.v * 0.24 : 0; } else if (on && k < 0.004 && H.max - x.a < 0.004 * H.max) { x.a = H.max; x.v = 0; }
    if (x.a <= 0) { x.a = 0; if (k > 0.15) R.sfx('daily_shut', {k: clamp(k / 5, 0.15, 1), gain: x.use === 'medkit' ? 0.3 : 0.5, at: handle(x)}); x.v = !on && k > 2.2 ? -x.v * 0.10 : 0; }
    poseLeaf(x);
    x.moved = true;
  }
  const P0 = {p: V(), q: new THREE.Quaternion()};
  /** Each thing keeps its tray; a new one takes the first with room (`want` first). */
  function trays(x, its, want = 0) {
    const ids = new Set(its.map((t) => t.id)), max = ROOM[x.use].h;
    for (const id of x.shelfOf.keys()) if (!ids.has(id)) x.shelfOf.delete(id);
    for (const t of its) {
      if (x.shelfOf.has(t.id)) continue;
      let to = null;
      for (const s of [want, ...x.lays.keys()]) { x.lays[s].sync([...its.filter((y) => x.shelfOf.get(y.id) === s), t]); const a = x.lays[s].at.get(t.id); if (a && a.layer === 0 && a.f.h <= max) { to = s; break; } }
      x.shelfOf.set(t.id, to ?? want);
    }
    x.lays.forEach((l, s) => l.sync(its.filter((t) => x.shelfOf.get(t.id) === s)));
  }
  function standsAt(x, id) {
    const s = x.shelfOf.get(id), o = x.lays[s]?.pose(id, P0), t = x.H.trays[s];
    if (!o) return null;
    const z = t[2] + (x.H.turn === 'z' ? x.a : 0);
    return {p: x.sysOf([t[0] + o.p.x, t[1] + o.p.y, z + o.p.z]), q: new THREE.Quaternion().copy(x.Q).multiply(o.q), mid: x.sysOf([t[0] + o.mid.x, t[1] + o.mid.y, z + o.mid.z]), r: o.r};
  }
  const hurt = () => (R.st.person?.health ?? 100) < 60;
  function stepHold(x) {
    const show = x.a > 0.05 * x.H.max;
    if (!show) { if (x.shown) { x.shown = false; store.unplace('use:' + x.id); } return; }
    if (x.shown && x.seen === R.st.person && !x.moved) return;
    x.shown = true; x.seen = R.st.person; x.moved = false;
    const its = items(x);
    trays(x, its, x.last ?? 0);
    store.place('use:' + x.id, its.map((t) => ({d: t, ...standsAt(x, t.id), may: !!x.spot.aid && t.kind === 'medpen' && hurt()})));
  }
  function putIn(x) {
    const h = ctx.held;
    if (!h) return false;
    if (full()) return busy();
    const vol = h.data.vol ?? 0, cap = x.spot.store ?? 0;
    if (used(x) + vol > cap) { R.toast('Не помещается', `нужно ${ctx.litres(vol)}, свободно ${ctx.litres(Math.max(0, cap - used(x)))}`); return deny(), true; }
    const {eye, dir} = R.eyeDir(), hit = x.f.toLocal(mad(eye, dir, Math.max(0.3, dist(eye, x.sysOf([0, x.H.trays[0][1], 0.3])))));
    x.last = x.H.trays.map((t, i) => [Math.abs(x.foot[1] + t[1] + 0.10 - hit[1]), i]).sort((a, b) => a[0] - b[0])[0][1];
    trays(x, [...items(x), h.data], x.last);
    const to = standsAt(x, h.id);
    ctx.leanFor(to.p, 0.8);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, s: 0.6, to: () => to,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('thing_put', {...x.arg, thing: h.id}, x.sys);
        if (r.ok) { x.seen = null; stepHold(x); store.settle(h.id, m, 0.1); R.sfx('hand_set', {kind: h.kind, gain: 0.5, at: to.p}); } else { trays(x, items(x), x.last); deny(); }
      },
    }));
  }

  // ---------- the extinguisher's hook ----------
  function stepHook(x) {
    if (x.seen === R.st.person) return;
    x.seen = R.st.person;
    store.place('use:' + x.id, items(x).slice(0, 1).map((t) => ({d: t, p: x.sysOf(M.HOOK), q: x.Q, mid: x.sysOf([0, 0.92, 0.11]), r: 0.12})));
  }
  function hang(x) {
    const h = ctx.held, to = {p: x.sysOf(M.HOOK), q: x.Q.clone()};
    ctx.leanFor(to.p, 0.8);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, s: 0.7, to: () => to,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('thing_put', {...x.arg, thing: h.id}, x.sys);
        if (r.ok) { x.seen = null; stepHook(x); store.settle(h.id, m, 0.1); R.sfx('hand_latch', {gain: 0.4, at: to.p}); } else deny();
      },
    }));
  }

  // ---------- the radio, the bell ----------
  function turnRadio(x) {
    if (full()) return busy();
    const p = x.sysOf(x.knobAt);
    return reach('turn', p, () => {
      const r = R.act('use_radio', x.arg, x.sys, 2.6);
      if (!r.ok) return;
      x.turn = (x.turn ?? 0) + 1; R.sfx('daily_tune', {gain: 0.4, at: p});
      if (r.station) R.toast(r.name, r.line, 4); else R.toast('Радио молчит', '', 1.5);
    }, {s: 0.8, at: 0.45, R: 0.010, turn: 0.6});
  }
  function ring(x) {
    if (full()) return busy();
    const p = x.sysOf([0, 0.058, 0]);
    return reach('press', p, () => { x.in = 1; R.sfx('daily_bell', {gain: 0.6, at: p}); R.act('use_bell', x.arg, x.sys, 2.6); }, {s: 0.42, at: 0.46});
  }
  let beat = -1;
  function stepMusic() {
    const n = Math.floor(g.t / 0.62);
    if (n === beat) return;
    beat = n;
    const x = near.find((q) => q.use === 'radio' && S().radio?.[q.id]?.station === 2 && q.d < 16);
    if (!x) return;
    const note = tuneNote(Math.floor(n / 3), n % 3, Math.floor(g.t / 84));
    if (note) R.sfx('daily_note', {f: note[0], s: note[1], gain: 0.16, at: x.sys});
  }

  // ---------- dice and plants ----------
  function play(x) {
    if (full()) return busy();
    if (x.dice.some((d) => d.fly) || x.told) return true;
    return dice.throwIt(x, ctx, (r) => {
      if (!r.ok) return deny();
      const a = r.mine[0] + r.mine[1], b = r.his[0] + r.his[1];
      R.toast(r.won > 0 ? `Ваши ${a} против ${b}: +${r.stake} кр` : r.won < 0 ? `Ваши ${a} против ${b}: −${r.stake} кр` : `${a} и ${b}: ничья`, r.line, 4);
      R.sfx('ui', {kind: r.won > 0 ? 'ok' : 'tick', gain: 0.25});
    });
  }
  const g1 = new THREE.Matrix4(), g2 = new THREE.Matrix4(), dA = V(), dB = V(), dC = V(), sc = V();
  /** The wrist that holds a vessel tilted by `tilt` with its mouth `h` over a point. */
  function pouring(kind, data, sysP, h, tilt) {
    const P = rig.toCam(sysP, V()), U = upCam(), F = V(P.x, P.y, P.z); F.addScaledVector(U, -F.dot(U)).normalize();
    const L = dA.crossVectors(U, F).normalize(), y = dB.copy(U).multiplyScalar(Math.cos(tilt)).addScaledVector(L, Math.sin(tilt)), z = dC.copy(F).negate(); z.addScaledVector(y, -z.dot(y)).normalize();
    g1.makeBasis(V().crossVectors(y, z), y, z);
    const m = V(0, thingSize(kind, data)[1] * 0.96, 0).applyMatrix4(g1);
    g1.setPosition(P.addScaledVector(U, h).sub(m)).multiply(g2.copy(gripMatrix(kind, g2)).invert());
    const w = V(), q = new THREE.Quaternion(); g1.decompose(w, q, sc);
    return {w, q};
  }
  function drip(x) {
    const h = drink();
    if (!h || h.data.ml < (D.plant?.ml ?? 100) || h.data.tea) { R.toast('Герань сухая', h?.data.tea ? 'цветам нужна простая вода' : 'нужна вода в руке: бутылка или фляга'); return true; }
    const soil = x.sysOf([0.02, 0.36, 0.30]), at = (hh, t) => ({w: () => pouring(h.kind, h.data, soil, hh, t).w, q: () => pouring(h.kind, h.data, soil, hh, t).q, k: 1});
    let r = null;
    ctx.leanFor(soil, 0.7);
    return ctx.play(keysMove({
      clip: 'pour', s: 2.5, at: 0.46, R: [{t: 0, rest: true}, {t: 0.26, ...at(0.30, 0.7)}, {t: 0.42, ...at(0.22, 1.95)}, {t: 0.70, ...at(0.22, 2.05)}, {t: 0.82, ...at(0.30, 0.6)}, {t: 1, rest: true}],
      run: () => { r = ctx.send('use_plant', x.arg, x.sys); if (!r.ok) deny(); else R.sfx('daily_splash', {gain: 0.16, at: soil}); },
      step: (t) => { if (r?.ok && t > 0.44 && t < 0.72) water.run(x.sysOf([0.02, 0.58, 0.30]), x.f, 0.22); else water.stop(); },
      end: () => { water.stop(); if (r?.ok) R.toast('Вы полили герань', r.thanks ? 'хозяева это заметят' : 'она поднимает листья', 3); },
    }));
  }
  function stepPlant(x, dt) {
    const want = clamp((S().plants?.[x.id] ?? 0) * 2.2, 0, 1);
    x.wet += clamp(want - x.wet, -dt * 0.4, dt * 0.22);
    if (Math.abs(x.wet - x.drawn) < 0.012) return;
    x.drawn = x.wet;
    const {g: geo, P0: P, w} = x.leaves, p = geo.attributes.position, d = 1 - x.wet;
    for (let i = 0; i < w.length; i++) { const k = w[i] * d; p.array[i * 3] = P[i * 3] * (1 + 0.10 * k); p.array[i * 3 + 1] = P[i * 3 + 1] * (1 - 0.10 * d) - 0.17 * k; p.array[i * 3 + 2] = P[i * 3 + 2] * (1 + 0.10 * k); }
    p.needsUpdate = true;
  }

  // ---------- what is under the dot ----------
  const own = (x) => (x.spot.owner && x.spot.owner !== 'player' ? ' · чужое' : '');
  const paid = (x) => (x.spot.price > 0 && !(S().mug && x.spot.id === 'hub_canteen_tea') ? ` · ${x.spot.price} кр` : '');
  const DOES = {
    switch: {p: () => [0, 1.222, 0.02], r: 0.075, reach: 2.2, lines: (x) => (x.lightOf.off ? ['Темно', 'E — включить свет'] : ['Свет в комнате', 'E — погасить']), e: toggleLight},
    sink: {p: () => [0, 1.02, 0.24], r: 0.16, lines: (x) => [isDry(x) ? 'Умывальник · воды нет' : drink() && !drink().data.tea ? 'Умывальник · вода не для питья' : 'Умывальник', 'E — умыться'], e: wash},
    shower: {p: () => [0, 1.12, 0.05], r: 0.13, lines: (x) => (sh.x === x ? ['Душ · стойте под водой', 'E — выключить'] : [isDry(x) ? 'Душ · воды нет' : 'Душ', 'E — включить']), e: shower},
    tea: {
      p: (x) => [0, NZ(x)[1] - 0.05, NZ(x)[2]], r: 0.15, keys: ['KeyG'],
      lines: (x) => { const v = drink(), full_ = v && v.data.ml >= v.data.ml_max, back = v?.kind === 'cup'; return [`Чай${paid(x)}${isDry(x) ? ' · воды нет' : ''}`, `${full_ ? 'F — пить' : v ? `E — налить в «${v.data.name}»` : cupsAt(x) > 0 ? 'E — взять кружку и налить' : 'кружек нет'}${back ? ' · G — кружку на полку' : ''}`]; },
      e: tea, g: rack,
    },
    stove: {p: (x) => [0, x.pl[0][1] + 0.03, x.pl[0][2]], r: 0.17, lines: (x) => [cooking(x) ?? 'Плита', food() && !food().data.hot && onStove(x).length < 2 ? 'E — разогреть паёк' : onStove(x).length ? (ctx.held ? 'освободите руку: G' : 'E — взять') : 'нужен паёк в руке'], e: stove},
    fire: {p: () => [0, 0.95, 0.12], r: 0.15, when: (x) => fire.held() && !items(x).length, lines: () => ['Крюк огнетушителя', 'E — повесить'], e: hang},
    radio: {p: (x) => x.box, r: 0.13, lines: (x) => { const s = S().radio?.[x.id]; return s ? [`${s.name}: ${s.line}`, 'E — другая волна'] : ['Радио', 'E — включить']; }, e: turnRadio},
    note: {p: (x) => x.lp && null, r: 0.10, lines: (x) => [x.note.title, x.note.style === 'scratch' ? '' : 'E — прочитать'], e: (x) => (x.note.style === 'scratch' ? true : ctx.held && full() ? busy() : notes.take(x, ctx))},
    bell: {p: () => [0, 0.04, 0], r: 0.075, lines: () => ['Звонок', 'E — позвонить'], e: ring},
    dice: {p: () => [0, 0.03, 0], r: 0.16, lines: (x) => [`Кости · ставка ${x.spot.stake} кр`, 'E — бросить'], e: play},
    plant: {p: () => [0, 0.50, 0.26], r: 0.20, when: (x) => (S().plants?.[x.id] ?? 0) < 0.15 || !!drink(), lines: (x) => ((S().plants?.[x.id] ?? 0) >= 0.15 ? ['Герань', 'земля ещё влажная'] : ['Герань · сухая', drink() && !drink().data.tea && drink().data.ml >= 100 ? 'E — полить' : 'нужна вода в руке']), e: drip},
  };
  const store_ = {
    r: 0.20, keys: ['KeyX', 'KeyG'],
    lines: (x) => { const o = isOpen(x), n = `${x.H.name}${own(x)}`; return !o ? [n, 'E — открыть'] : [`${x.H.name} · ${ctx.litres(used(x))} из ${x.spot.store} л`, ctx.held ? 'E — положить сюда' : 'E — закрыть']; },
    e: (x) => (!isOpen(x) ? open(x, true) : ctx.held ? putIn(x) : open(x, false)),
  };
  for (const u of ['fridge', 'chest', 'medkit', 'stone']) DOES[u] = store_;
  function stove(x) {
    const it = onStove(x);
    if (food() && !food().data.hot && it.length < 2) return lay(x);
    if (it.length && !ctx.held) { const e = store.get(it[0].thing.id); if (e) return ctx.takeThing(e); }
    return lay(x);
  }
  for (const x of list) {
    const T = DOES[x.use];
    if (!T || (x.use === 'note' && !x.note)) continue;
    const at = x.use === 'note' ? x.wp : T.p ? x.sysOf(T.p(x)) : null;
    x.does = T;
    x.c = {kind: `use:${x.use}`, id: x.id, x, p: at, r: T.r, reach: T.reach ?? 2.35, bias: x.H ? 0.25 : -0.05, slack: 0.55, keys: T.keys, lines: () => T.lines(x),
      press: (code) => { if (rig.cur) return true; if (code === 'KeyE') return T.e(x) ?? true; if (code === 'KeyG' && T.g) return T.g(x); if (x.H && ctx.held && isOpen(x) && (code === 'KeyX' || code === 'KeyG')) return putIn(x); return false; }};
  }
  R.hands.addFocus((eye, out) => {
    if (notes.reading) return;
    for (const x of near) {
      if (x.d > 3.2 || !x.does || (x.does.when && !x.does.when(x))) continue;
      if (x.H) x.c.p = isOpen(x) && ctx.held ? x.sysOf([0, x.H.trays[0][1], x.H.trays[0][2]]) : handle(x);
      out.push(x.c);
      // Who looks into what stands open shuts it from there; the things in it come first.
      if (x.H && isOpen(x) && !ctx.held) {
        x.in_ ??= {...x.c, id: x.id + ':in', r: x.use === 'chest' ? 0.30 : 0.24, bias: 0.6, slack: 0.7};
        let best = null, m = 1e9;
        const dir = R.eyeDir().dir;
        for (const t of x.H.trays) { const p = x.sysOf([t[0], t[1] + 0.08, t[2] + (x.H.turn === 'z' ? x.a : 0)]), l = dist(p, eye), k = l - ((p[0] - eye[0]) * dir[0] + (p[1] - eye[1]) * dir[1] + (p[2] - eye[2]) * dir[2]); if (k < m) { m = k; best = p; } }
        x.in_.p = best; out.push(x.in_);
      }
    }
  });

  // ---------- the clocks ----------
  let near = [], due = 0, warm = 0;
  function stepNear(dt) {
    due -= dt;
    if (due > 0) return;
    due = 0.25;
    const e = game.eyeWorld(), was = near;
    near = [];
    for (const x of list) { x.d = dist(x.sys, e); if (x.d < 32) near.push(x); }
    for (const [, B] of byPlace) B.near.visible = B.all.some((x) => x.d < 32);
    for (const x of was) if (x.d >= 32) { store.unplace('use:' + x.id); if (x.use === 'stove') { store.unplace('stove:' + x.id); x.on = [null, null]; } x.seen = null; x.shown = false; }
  }
  const HOT = [];
  /** A hot thing steams; a can only when it is open. */
  const steams = (e) => !!e?.data.hot && (e.kind !== 'can' || canOpen(e.data));
  function steam(eye) {
    HOT.length = 0;
    const h = ctx.held;
    if (steams(h) && rig.holder.visible) {
      const s = thingSize(h.kind, h.data), v = vh.set(0, s[1] * 0.9, 0).applyMatrix4(rig.holder.matrixWorld);
      if (v.length() > 0.05) water.steam([eye[0] + v.x, eye[1] + v.y, eye[2] + v.z], 0.20 * rig.k, 0.055 * rig.k, 0.34);
    }
    for (const L of [store.placed, store.list]) for (const e of L) if (steams(e) && e.sys && dist(e.sys, eye) < 5) HOT.push(e);
    for (const e of HOT) { const u = ctx.upHere(); water.steam(mad(e.sys, u, e.size[1] * 0.8), 0.20, 0.06, 0.26); }
    for (const x of near) if (x.use === 'stove' && x.d < 5) for (const o of onStove(x)) if (o.s > 3) water.steam(x.sysOf(add(x.pl[plateOf(x, o.thing.id)], [0, 0.04, 0])), 0.22, 0.07, 0.12 + Math.min(0.2, (o.s - 3) * 0.03));
  }

  const stand = (place, id, d = 0.95, look = null) => { const x = byId.get(`${place}/${id}`), o = x.outL, p = x.foot; return {place, x: p[0] + o[0] * d, z: p[2] + o[2] * d, look: look ?? x.spot.pos, hint: p[1] - (x.top ? 0.9 : 0)}; };
  return {
    // A note before the eyes is put away before anything else happens.
    ahead: 2, list, byId: (id) => byId.get(id), notes, dice, water, fire, toss, rooms, handle, isOpen, items, cupsAt, stand, shower: sh,
    use: (x) => x.c.press('KeyE'),
    dark: (place, room) => rooms.get(`${place}/${room}`)?.k ?? 0,
    jumps: [
      {id: 'touch_canteen', label: 'Быт: чай, плита, холодильник в столовой «Перевала»', group: 'district', scenario: 'touch', stage: 'canteen', at: () => stand('hub', 'hub_canteen_tea', 1.15)},
      {id: 'touch_fire', label: 'Быт: у «Колеса» горит машина, огнетушитель на стене', group: 'district', scenario: 'touch', stage: 'fire', at: () => stand('garage', 'garage_fire', 1.2)},
      {id: 'touch_wash', label: 'Быт: душ и умывальник на «Перевале»', group: 'district', scenario: 'touch', stage: 'wash', at: () => stand('hub', 'hub_lockers_shower', 1.5)},
      {id: 'touch_dice', label: 'Быт: кости с Фином в лагере', group: 'district', at: () => stand('camp', 'camp_mess_dice', 1.4)},
      {id: 'touch_note', label: 'Быт: записка и герань в питомнике', group: 'district', at: () => stand('farm', 'farm_nursery_note', 0.6)},
      {id: 'touch_dark', label: 'Быт: столовая с погашенным светом', group: 'district', at: () => stand('hub', 'hub_canteen_switch_1', 0.9), after: () => { R.refresh(); R.act('use_switch', {place: 'hub', spot: 'hub_canteen_switch_1'}, null, 2.6, {quiet: true}); }},
    ],
    press(code) {
      if (notes.reading) { if (['KeyE', 'KeyF', 'KeyX', 'KeyG', 'KeyQ', 'Mouse0'].includes(code)) { notes.back(); return true; } if (WALK.includes(code)) notes.back(); }
      return false;
    },
    prompt() { return notes.reading ? [notes.read.x.note.title, 'E — вернуть на место'] : null; },
    step(dt) {
      stepNear(dt); stepRooms(dt); stepShower(dt); stepMusic();
      if (notes.reading && WALK.some((k) => g.keys.has(k))) notes.back();
      for (const x of near) {
        if (x.use === 'switch') { const on = !x.lightOf.off, a = on ? 0.16 : -0.16; if (x.tilt !== a) { x.tilt = Math.abs(a - x.tilt) < 0.02 ? a : x.tilt + (a - x.tilt) * Math.min(1, dt * 30); x.m.quaternion.copy(QT(x.q)).multiply(qa.setFromAxisAngle(axis.x, x.tilt)); x.m.geometry = M.rocker(on); } }
        else if (x.H) { stepLeaf(x, dt); stepHold(x); }
        else if (x.use === 'fire') stepHook(x);
        else if (x.use === 'stove') stepStove(x);
        else if (x.use === 'tea') stepCups(x);
        else if (x.use === 'plant') stepPlant(x, dt);
        else if (x.use === 'bell') { if (x.in > 0) { x.in = Math.max(0, x.in - dt * 6); x.m.position.set(...x.at([0, 0.054 - 0.005 * Math.sin(Math.PI * Math.min(1, x.in)), 0])); } }
        else if (x.use === 'radio') { const s = S().radio?.[x.id]?.station ?? 0; x.lit.visible = s > 0; const a = (x.turn ?? 0) * 1.1; if (x.da !== a) { x.da = x.da == null ? a : Math.abs(a - x.da) < 0.01 ? a : x.da + (a - x.da) * Math.min(1, dt * 9); x.m.quaternion.copy(QT(x.q)).multiply(qa.setFromAxisAngle(vh.set(0, 0, 1), -x.da)); } }
        else if (x.use === 'shower') { const a = sh.x === x ? 1.5 : 0; if ((x.ka ?? 0) !== a) { x.ka = Math.abs(a - (x.ka ?? 0)) < 0.02 ? a : (x.ka ?? 0) + (a - (x.ka ?? 0)) * Math.min(1, dt * 8); x.m.quaternion.copy(QT(x.q)).multiply(qa.setFromAxisAngle(vh.set(0, 0, 1), -x.ka)); } }
        else if (x.use === 'note' && x.note?.style === 'scratch') { // read where it is, by the eyes alone
          x.look = R.hands.focus?.id === x.id && x.d < 1.9 ? (x.look ?? 0) + dt : 0;
          if (x.look > 1.2 && !S().read?.includes(x.spot.note)) { x.look = -5; R.act('use_note', x.arg, x.sys, 2.6, {quiet: true}); }
        }
      }
      notes.step(dt); dice.step(dt); water.step(dt); fire.step(dt); toss.step(dt);
      const w = S().warm_s ?? 0;
      if (w > warm + 60) R.toast(ctx.held?.kind === 'can' ? 'Горячее питьё' : 'Горячий чай', `тепло на ${mins(w)}: раны заживают быстрее, пить хочется реже`, 4);
      warm = w;
    },
    draw(eye, camQ, dt) { drawRooms(eye, camQ); steam(eye); water.draw(eye); notes.draw(eye, camQ); fire.draw(eye, camQ, dt); },
    voices(T, ear) {
      water.voices(T, ear); fire.voices(T);
      let r = null, f = null;
      for (const x of near) { if (x.use === 'radio' && S().radio?.[x.id] && x.d < 16 && (!r || x.d < r.d)) r = x; if (x.use === 'fridge' && x.d < 6 && (!f || x.d < f.d)) f = x; }
      if (r) { const pos = ear.toEar(r.sys); T.daily_wave = {gain: 0.05, pos}; if (S().radio[r.id].station !== 2) T.daily_talk = {gain: 0.13, pos}; }
      if (f) T.daily_hum = {gain: isOpen(f) ? 0.07 : 0.035, pos: ear.toEar(f.sys)};
    },
    fact(f) {
      fire.fact(f); toss.fact(f);
      const d = f.data ?? f;
      if (f.kind === 'light' && d.by !== 'player') { const x = list.find((q) => q.use === 'switch' && q.place === d.place && q.spot.room === d.room); if (x && x.d < 30) R.sfx('daily_switch', {on: d.on, gain: 0.5, at: x.sys}); }
      if (f.kind === 'burnt') { const x = near.find((q) => q.use === 'stove' && q.on.includes(d.thing)); if (x) { R.sfx('hand_cough', {gain: 0.3, at: x.sys}); if (x.d < 12) R.toast('Паёк подгорел', 'есть ещё можно', 3); } }
    },
  };
}
let radioLit = null;
