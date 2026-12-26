// Things in the hands: the player's arms, what they hold, wear and carry
// (GAMEPLAY.md). The core says what is where (person.rs); this part moves the
// hands to it, takes, puts, drinks, wears, and draws every thing of the world.
//
// For the other parts:
//   R.hands.held() → {id, kind, group, data} | null — the thing in the hand
//   R.hands.busy — a movement plays now
//   R.hands.tools — the multitool and the long weapons, keys 1 and 2 (hands/tools.mjs)
//   R.hands.play(clip, {target, s, at, run, end, two}) — the hand goes to a
//     system point for real and comes back; clips: reach, take, put, press,
//     turn, pull, lever, insert, hold; `run` is called at the share `at`
//   R.hands.show(on) — off in a seat, at a turret, with locked hands
//   In a cab (region/cabin.mjs) the same hands take and put what rides there
//     and press what is on the dash; nothing is thrown or dropped there.
//   R.hands.addFocus(fn) — more things for the dot: fn(eye, out) pushes
//     {p, r, reach, kind, lines() → [a, b], press(code) → bool}
import * as THREE from 'three';
import {createRig, isTwo, V} from './hands/rig.mjs';
import {goClip} from './hands/clips.mjs';
import {takeMove, placeMove, awayMove, drinkMove, throwMove, keysMove, K, handQ} from './hands/moves.mjs';
import {createStore} from './hands/store.mjs';
import {createGhost} from './hands/ghost.mjs';
import {createTaps} from './hands/taps.mjs';
import {createUses} from './hands/uses.mjs';
import {createPack} from './hands/pack.mjs';
import {createLockers} from './hands/lockers.mjs';
import {createBoxes} from './hands/box.mjs';
import {createBeds} from './hands/bed.mjs';
import {createVend} from './hands/vend.mjs';
import {createTools} from './hands/tools.mjs';
import {createThirst} from './hands/thirst.mjs';
import {lookSurface, surfaceBelow, hidden, shapeHit} from './hands/ray.mjs';
import {thingMesh, thingShell, thingSize, levelWater} from './things.mjs';
import {addSounds} from './hands/sounds.mjs';
import {add, sub, mad, dot, dist, norm, qrot, qmul, qYawPitch, clamp} from '../game/math.mjs';

addSounds();
const comma = (x, n = 1) => x.toFixed(n).replace('.', ',');
/** Why this bag or box does not take that thing, whatever is in it: two lines for the player, or null (the core checks the same, person.rs `takes_not`). */
function wrong(d, bag) {
  if (bag.only?.length && !bag.only.includes(d.class)) return [`${bag.name}: сюда это не кладут`, 'только оружие и то, что к нему'];
  if (bag.cap_cm > 0 && (d.cm ?? 0) > bag.cap_cm) return [`Не войдёт по длине: ${d.cm} см`, `${bag.name} берёт до ${bag.cap_cm} см${d.fold_cm > 0 && !d.folded && d.fold_cm <= bag.cap_cm ? ' · сложите его' : ''}`];
  return null;
}
export const kg = (g) => (g < 1000 ? `${Math.round(g / 10) * 10} г` : `${comma(g / 1000, g < 9950 ? 1 : 0)} кг`);
export const litres = (v) => `${comma(v, Number.isInteger(Math.round(v * 10) / 10) ? 0 : 1)} л`;
/** How far a hand reaches from the eyes, m (the core checks 2.5). */
const REACH = 2.35;

export async function createHands(R) {
  const {g, view, game} = R;
  const rig = createRig(view.scene);
  await R.pause?.();
  const store = createStore(R);
  const ghost = createGhost(view.scene);
  view.prepare?.(thingMesh('bottle')); // no bottle stands in the world at the start, and glass is a program of its own
  let shown = true, held = null, force = null;
  let yaw0 = 0, pitch0 = 0;
  let focus = null, takenT = -1e9, lastAway = null;
  const extra = [];
  const after = []; // movements that wait for the one that plays
  let tools = null;

  const person = () => R.st.person ?? {};
  const heldData = () => force ?? person().hands ?? person().hand ?? null;
  const onFeet = () => !g.seated && !g.anim && (!g.pose || g.pose.kind === 'sit' || g.pose.kind === 'lie' || g.pose.kind === 'kneel' || g.pose.kind === 'lean' || inCab());
  /** In a seat with free hands: not at the gun. */
  const inCab = () => g.pose?.kind === 'ride' && !!R.vehicles.riding && !R.vehicles.gunning;
  const free = () => shown && onFeet() && !R.devices.wrist?.open && R.st.law?.status !== 'arrest';
  const upHere = () => game.frameUp(g.frame);

  /** Follow the core: what the hand holds now. `slide`: it comes from where it is drawn. */
  function adopt(slide = false) {
    const d = heldData();
    if ((d?.id ?? null) === (held?.id ?? null)) { if (held && d && d !== held.data) { held.data = d; store.entry(d); } return; }
    if (held) {
      const e = store.get(held.id);
      if (e && e.where === 'hand') e.where = null;
      if (held.group.parent === rig.holder) held.group.removeFromParent();
    }
    held = null;
    if (d) { const e = store.entry(d); e.where = 'hand'; held = {id: d.id, kind: d.kind, group: e.group, data: d}; takenT = g.t; }
    rig.take(held, slide);
  }
  /** An action that moves things, and the drawing right after it. */
  function send(kind, extraA, at, {slide = false, quiet = false} = {}) {
    const r = R.act(kind, extraA, at, 2.5, {quiet});
    if (r.ok && extraA.was && r.thing) store.rename(extraA.was, r.thing); // out of a container: the drawn one goes on under its own name
    adopt(slide); store.sync();
    return r;
  }
  const play = (m) => { tools?.low(); rig.play(m); return true; };
  /**
   * Free hands at a waking and at a debugger's start: a small thing goes to the
   * belt or the pack, a big one (or one without room) is left at the feet.
   */
  function empty() {
    rig.stop(); after.length = 0; X.t = -1;
    const big = !!person().hands;
    if (!big && !person().hand) return;
    if (big || !R.act('thing_stow', {}, null, 2.5, {quiet: true}).ok) R.act('thing_drop', {}, null, 2.5, {quiet: true});
    adopt(false); store.sync();
  }
  /** Now, or right after the movement that plays. */
  const soon = (fn) => { if (!rig.cur) fn(); else if (after.length < 1) after.push(fn); return true; };

  // ---- the camera gives a little: eyes follow the hand to what is far or low
  const lean = [0, 0, 0], leanTo = [0, 0, 0];
  function leanFor(sys, k = 1) {
    if (g.pose || !sys) { leanTo.fill(0); return; }
    const f = g.frame, e = f.toLocal(game.eyeWorld()), t = f.toLocal(sys), v = sub(sub(t, e), lean.map((x) => -x));
    const h = Math.hypot(v[0], v[2]), fwd = clamp((h - 0.55) * 0.45, 0, 0.24) * k, down = clamp((-v[1] - 0.85) * 0.75, 0, 0.55) * k * (g.body.crouch > 0.5 ? 0.3 : 1);
    leanTo[0] = h > 0.01 ? v[0] / h * fwd : 0; leanTo[1] = -down; leanTo[2] = h > 0.01 ? v[2] / h * fwd : 0;
  }
  function stepLean(dt) {
    if (!rig.cur || rig.cur.t > rig.cur.at * rig.cur.s + 0.05) { if (!rig.cur?.stay) leanTo.fill(0); }
    const k = 1 - Math.exp(-dt * 11);
    let n = 0;
    for (let i = 0; i < 3; i++) { lean[i] += (leanTo[i] - lean[i]) * k; n += Math.abs(lean[i]); }
    g.lean = n > 1e-4 ? lean : null;
  }

  // ---- what is under the dot
  const occupied = new Set();
  for (const P of Object.values(R.places)) for (const s of P?.spots ?? []) if (s.kind === 'npc' && s.seat) occupied.add(s.seat);
  const cands = [], ro = V(), rd = V(), rq = new THREE.Quaternion();
  /** The look in the thing's own frame. */
  function turnTo(e, eye, dir) {
    rq.copy(e.q).invert();
    ro.set(eye[0] - e.sys[0], eye[1] - e.sys[1], eye[2] - e.sys[2]).applyQuaternion(rq);
    rd.set(dir[0], dir[1], dir[2]).applyQuaternion(rq);
  }
  /** How far along the look the box of a thing is met; -1: the dot is beside it. */
  function met(e, eye, dir) {
    turnTo(e, eye, dir);
    let a = 0, b = REACH + 0.5;
    for (let i = 0; i < 3; i++) {
      const h = e.size[i] / 2 + 0.003, o = ro.getComponent(i) - (i === 1 ? e.size[1] / 2 : 0), d = rd.getComponent(i);
      if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) return -1; continue; }
      const k = Math.sign(d) * h;
      a = Math.max(a, (-k - o) / d); b = Math.min(b, (k - o) / d);
      if (a > b) return -1;
    }
    return a;
  }
  function pick() {
    cands.length = 0;
    const {eye, dir} = R.eyeDir();
    for (const e of store.list) {
      if (e.fly || !e.sys) continue;
      const d = dist(e.sys, eye);
      if (d > REACH + 0.5) continue;
      const u = qrot([e.q.w, e.q.x, e.q.y, e.q.z], [0, 1, 0]);
      cands.push({kind: 'thing', e, p: e.mid ?? mad(e.sys, u, e.size[1] * 0.5), r: clamp(Math.max(...e.size) * 0.45, 0.045, 0.30), reach: REACH, ...(boxes.opens(e.kind) ? boxes.focus(e) : null)});
    }
    // With something in the hand an open pack or locker is a place to put it.
    if (!held || boxes.laid) for (const e of store.placed) if (e.sys && !e.cab && (!held || e.tag === 'box') && dist(e.sys, eye) < REACH + 0.3) cands.push({kind: 'thing', e, p: e.mid ?? e.sys, r: e.r ?? 0.05, reach: REACH, sure: true, bias: -0.15, ...(e.say ? {lines: e.say} : null)});
    // Among things that lie close together the one that the dot is really on: by
    // their boxes, and where several boxes are met by their drawn shapes.
    let on = null, near = 1e9, n = 0;
    for (const c of cands) {
      c.t = c.e.id === boxes.st.id ? -1 : met(c.e, eye, dir); // an open box: what lies in it
      if (c.t >= 0) { n++; if (c.t < near) { near = c.t; on = c; } }
    }
    if (n > 1) {
      let first = null, t1 = 1e9;
      for (const c of cands) {
        if (c.t < 0) continue;
        turnTo(c.e, eye, dir);
        if (c.e.off) { ro.x += c.e.off[0]; ro.y += c.e.off[1]; ro.z += c.e.off[2]; } // it lies by its middle, its shape has its zero at the grip
        const t = shapeHit(thingShell(c.e.group), ro, rd);
        if (t >= 0 && t < t1) { t1 = t; first = c; }
      }
      if (first) { on = first; near = t1; }
    }
    if (on) { on.p = mad(eye, dir, Math.max(0.06, near)); on.bias = (on.bias ?? 0) - 0.25; }
    for (const fn of extra) fn(eye, cands);
    if (!cands.length) return null;
    for (let i = 0; i < 4; i++) {
      const b = R.gaze(cands);
      if (!b) return null;
      if (b.sure || !hidden(R, b.p, b.slack ?? 0.18)) return b;
      const j = cands.findIndex((c) => c.p === b.p);
      if (j < 0) return null;
      cands.splice(j, 1);
    }
    return null;
  }
  // ---- idle arms (these and the wristband's) go down out of the view of a device
  // that the player stands at or reads; they are back when he walks or acts.
  let quietT = -1e9;
  /** A screen of the district under the dot, near enough to read its lines. */
  function board() {
    const {eye, dir} = R.eyeDir();
    for (const t of R.screens.list) {
      if (!t.mesh.visible) continue;
      const f = g.frames[t.place], c = f.toSys(t.center);
      if (dist(c, eye) > 6.5) continue;
      const n = f.dirToSys(t.n), dn = dot(dir, n);
      if (dn > -0.2) continue;
      const v = sub(mad(eye, dir, dot(sub(c, eye), n) / dn), c), u = Math.abs(dot(v, f.dirToSys(t.xa))) / t.size[0], w = Math.abs(dot(v, f.dirToSys(t.ya))) / t.size[1];
      if (u < 0.62 && w < 0.72) return true;
    }
    return false;
  }
  function atDevice() {
    if (board() || R.work?.terminals?.focus) return true;
    if (held && (isTwo(held.kind) || held.kind === 'pistol' || R.arms?.armed)) return false; // a box in both hands is what one works with there, a pistol speaks for itself
    const by = g.t - (R.askedT ?? -1e9) < 2.5 ? R.asker : null;
    if (by && [R.shift, R.forge, R.labour, R.prison].includes(by)) return true;
    return !!g.toast && g.t < g.toast.until && g.toast.a.startsWith('На месте');
  }
  /** Both hands on the carbine, or the pistol before the eye: the wristband's arm waits. */
  const armed = () => !!R.W?.fight?.carbine || (R.forge?.sidearm?.S.aim ?? 0) > 0.15 || !!R.arms?.armed;
  function stepAside(dt, v) {
    const idle = !rig.cur && !R.gunkit?.busy && v < 0.5 && !pack.on && !g.pose && !g.seated && focus?.kind !== 'thing';
    if (!idle) quietT = -1e9; else if (atDevice()) quietT = g.t;
    const quiet = g.t - quietT < 0.35;
    api.quiet = quiet || armed();
    rig.low = clamp(rig.low + (quiet ? dt : -dt) / 0.25, 0, 1);
  }
  const same = (a, b) => (a && b ? a.kind === b.kind && (a.e?.id ?? a.id) === (b.e?.id ?? b.id) : a === b);

  // ---- take
  function takeThing(e, then = null) {
    const d = e.data;
    if (held) {
      if (isTwo(held.kind)) { R.toast('Руки заняты', 'X — поставить'); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
      // First the thing in the hand goes where such things go.
      const was = held;
      return stow({then: () => { if (!held) takeThing(e, then); else if (held !== was) return; }});
    }
    const up = qrot([e.q.w, e.q.x, e.q.y, e.q.z], [0, 1, 0]);
    leanFor(e.sys);
    R.sfx('rustle', {gain: 0.16});
    return play(takeMove(rig, {
      kind: e.kind, data: d, up: V(...up), at: () => ({p: e.sys, q: e.q}),
      run: () => {
        const r = send(e.take?.[0] ?? 'thing_take', e.take?.[1] ?? {thing: e.id}, e.sys, {slide: true});
        if (r.ok) { R.sfx('hand_grab', {kind: e.kind, gain: 0.5}); if (r.away) lastAway = r.away; } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
      end: () => { if (held?.id === e.id) then?.(); },
    }));
  }

  // ---- put away and take out
  const whereOf = (loc) => (loc?.at === 'belt' ? 'belt' : loc?.at === 'hip' ? 'hip' : loc?.at === 'sling' || loc?.at === 'sling2' ? 'sling' : 'pack');
  /** Where the thing in the hand would go (the core decides; this only picks the movement). */
  function placeFor(d) {
    const p = person();
    if (d.slot === 'belt' && (p.belt ?? []).some((x) => !x)) return 'belt';
    if (d.slot === 'hip' && !p.hip) return 'hip';
    if (d.slot === 'sling' && !R.gunkit?.odd?.({id: d.id, data: d}) && (!p.sling || !p.sling2)) return 'sling'; // folded or in parts it goes into the pack
    return 'pack';
  }
  /** The same in words for the visor; nothing when G would not put it away. */
  function goesTo(d) {
    const where = d.slot === 'back' ? (person().back ? null : 'sling') : placeFor(d);
    return !where || (where === 'pack' && !person().back) ? '' : ` · G — ${{belt: 'на пояс', hip: 'на бедро', sling: 'на спину', pack: 'в рюкзак'}[where]}`;
  }
  function stow({then = null, slot = null, to = null} = {}) {
    if (!held) return false;
    const h = held, where = slot != null ? 'belt' : to === 'pack' ? 'pack' : placeFor(h.data);
    if (isTwo(h.kind)) { R.toast('Это носят в руках', 'X — поставить'); return true; }
    if (where === 'pack' && h.data.slot !== 'back') {
      const p = person(), long = h.data.slot === 'sling';
      const why = !p.back ? [long ? 'Оба крепления на спине заняты' : 'Рюкзака на спине нет', 'X — поставить'] : wrong(h.data, p.back);
      if (why) { R.toast(long && p.back ? `Оба крепления заняты, ${why[0].toLowerCase()}` : why[0], why[1]); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    }
    return play(awayMove(rig, {
      where, both: h.data.slot === 'back',
      run: () => {
        const r = send('thing_stow', {...(slot != null ? {slot} : {}), ...(to ? {to} : {})}, null);
        if (r.ok) { lastAway = h.id; R.sfx('hand_stow', {where: whereOf(r.to), gain: 0.5}); } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
      end: () => then?.(),
    }));
  }
  function draw(d, extraA, where) {
    if (held && isTwo(held.kind)) { R.toast('Руки заняты', 'X — поставить'); return true; }
    return play(awayMove(rig, {
      where, s: held ? 0.62 : undefined,
      run: () => {
        const r = send('thing_draw', extraA, null);
        if (r.ok) { if (r.away) lastAway = r.away; R.sfx('hand_stow', {where, gain: 0.45, out: true}); } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
    }));
  }
  function belt(n) {
    const d = person().belt?.[n];
    if (d) return tools.bring(d);
    if (held && held.data.slot === 'belt') return stow({slot: n});
    R.toast(`На поясе ${n + 1}-е место пусто`, held ? 'это на пояс не вешают' : '');
    return true;
  }
  /** The last thing put away, back into the hand; or away with what is in it. */
  function quick() {
    const p = person(), all = [...(p.belt ?? []), p.hip, p.sling, p.sling2, ...(p.back?.items ?? [])].filter(Boolean);
    const d = all.find((x) => x.id === lastAway) ?? (p.belt ?? []).find(Boolean);
    if (!d) { if (held) return stow(); R.toast('На поясе ничего нет'); return true; }
    return tools.bring(d);
  }

  // ---- put down
  let turn = 0;
  /** Where the held thing would stand: {p, q, yaw, ok, why, into?}. */
  function spotFor(d) {
    const own = R.diag?.spotFor?.(d, turn); // the diagnostic case may stand on a vehicle
    if (own) return own;
    const s = lookSurface(R, 2.55), f = g.frame, [w, h, dd] = thingSize(d.kind, d), r = Math.max(w, dd) * 0.5;
    if (!s) return null;
    let l = s.l.slice(), why = null;
    if (!s.top) {
      // On a wall: at its foot, or on what stands before it.
      const n = [s.n[0], 0, s.n[2]], L = Math.hypot(n[0], n[2]);
      if (L < 0.3) return null;
      l = mad(l, [n[0] / L, 0, n[2] / L], r + 0.03);
      const y = surfaceBelow(f, l, 0.02, 2.4);
      if (y == null) return null;
      l[1] = y;
    } else {
      // Not over the edge: the four sides of the thing need the same surface.
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = [l[0] + x * r * 0.75, l[1], l[2] + z * r * 0.75], y = surfaceBelow(f, q, 0.06, 0.12);
        if (y == null) { l[0] -= x * r * 0.55; l[2] -= z * r * 0.55; }
      }
      const y = surfaceBelow(f, l, 0.12, 0.3);
      if (y == null) why = 'край'; else l[1] = y;
    }
    const p = f.toSys(l), eye = game.eyeWorld();
    if (dist(p, eye) > 2.45) return null;
    for (const e of store.list) {
      if (!e.sys || dist(e.sys, p) > 1) continue;
      const q = f.toLocal(e.sys);
      if (Math.abs(q[1] - l[1]) > 0.25) continue;
      if (Math.hypot(q[0] - l[0], q[2] - l[2]) < r * 0.8 + Math.max(e.size[0], e.size[2]) * 0.42) why = 'занято';
    }
    // It looks at the player; the wheel turns it.
    const yaw0 = g.body.yaw + (g.pose ? g.head.yaw : 0) + turn;
    const sysQ = qmul(f.q, qYawPitch(yaw0, 0));
    // The core keeps the yaw in the frame of the place the thing lies in.
    const pl = f === g.shipFrame ? null : R.ground.placeAt(p, 0), base = pl ? pl.frame.q : f.q;
    const fw = qrot([base[0], -base[1], -base[2], -base[3]], qrot(sysQ, [0, 0, 1]));
    return {p, yaw: Math.atan2(fw[0], fw[2]), q: new THREE.Quaternion(sysQ[1], sysQ[2], sysQ[3], sysQ[0]), ok: !why, why, h, shape: R.diag?.outline?.(d) ?? null};
  }
  /** The core knows no train: what is left in a wagon would lie on the track. */
  function onTrain() {
    if (g.frame.id !== 'tram') return false;
    R.toast('В поезде вещь не оставить', 'он уедет, а она останется на пути'); R.sfx('ui', {kind: 'deny', gain: 0.3});
    return true;
  }
  function put(at = null) {
    if (!held) return false;
    if (onTrain()) return true;
    const h = held, s = at ?? spotFor(h.data);
    let t = s;
    if (!t) {
      // Nothing under the dot: at the feet, a step before the body.
      const f = g.frame, b = g.pose ? f.toLocal(game.eyeWorld()) : g.body.pos, yw = g.body.yaw;
      const l = [b[0] - Math.sin(yw) * 0.65, (g.pose ? b[1] - 0.4 : b[1] + 1.0), b[2] - Math.cos(yw) * 0.65], y = surfaceBelow(f, l, 0.1, 6);
      if (y == null) { R.toast('Здесь это не поставить'); return true; }
      l[1] = y;
      const q = qmul(f.q, qYawPitch(yw, 0));
      t = {p: f.toSys(l), q: new THREE.Quaternion(q[1], q[2], q[3], q[0]), yaw: yw, ok: true};
    }
    if (!t.ok) { R.toast({занято: 'Здесь уже что-то стоит', штатив: 'Штатив здесь не встанет', неровно: 'Здесь кейс не ляжет ровно', узел: 'Кейс закроет крышку узла', крышка: 'Крышке кейса некуда откинуться', едет: 'Машина едет'}[t.why] ?? 'Здесь оно упадёт', t.why === 'штатив' ? 'R — без штатива' : 'посмотрите рядом'); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    leanFor(t.p);
    const to = store.still(t.p, t.q);
    return play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, to,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), up = upHere();
        const p = to().p, r = t.act ? send(...t.act, p) : send('thing_drop', {pos: add(p, [up[0] * 0.02, up[1] * 0.02, up[2] * 0.02]), yaw: t.yaw}, p);
        if (r.ok) { store.settle(h.id, m, 0.10); R.sfx('hand_set', {kind: h.kind, gain: 0.6, at: p}); turn = 0; }
      },
    }));
  }

  // ---- throw: hold X
  const X = {t: -1, power: 0};
  function throwIt() {
    const h = held;
    if (!h || onTrain()) return;
    X.power = 0.25;
    play(throwMove(rig, {
      kind: h.kind, data: h.data, hold: () => g.keys.has('KeyX'),
      let: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), {eye, dir} = R.eyeDir(), up = upHere();
        const v = 2.2 + 6.3 * X.power, d = norm(add(dir, [up[0] * 0.18, up[1] * 0.18, up[2] * 0.18]));
        const body = g.frame.dirToSys(g.pose ? [0, 0, 0] : g.body.vel);
        const r = send('thing_throw', {vel: add(d.map((x) => x * v), body), pos: mad(eye, dir, 0.45), yaw: g.body.yaw}, null);
        if (!r.ok) return;
        store.settle(h.id, m, 0.08);
        store.fly(h.id, r.path, r.dt, null); R.daily.toss.sounds(h.id, r.path, r.dt, 0, r.spilled_ml, r.place === 'ship' ? g.shipFrame : null);
        R.sfx('hand_throw', {gain: 0.4});
      },
    }));
  }

  const ctx = {R, rig, store, game, g, play, soon, send, adopt, stow, draw, wrong, takeThing, put, leanFor, free, person, upHere, addFocus: (fn) => extra.push(fn), get held() { return held; }, get focus() { return focus; }, occupied, kg, litres, REACH, two: isTwo, K, handQ, keys: keysMove, clip: (name, o) => goClip(rig, name, o), api: null};
  const uses = createUses(ctx);
  const taps = createTaps(ctx);
  const boxes = createBoxes(ctx), beds = createBeds(ctx), lockers = createLockers(ctx), pack = createPack(ctx);
  await R.pause?.();
  const vend = createVend(ctx), thirst = createThirst(ctx);
  Object.assign(ctx, {taps, uses, lockers, boxes, beds, pack, vend, thirst, whereOf});

  // A finger on every screen of the district: the hand goes to the button that was pressed.
  const pressScreen = R.screens.press;
  R.screens.press = (code) => {
    const f = R.screens.focus, r = pressScreen(code);
    if (r && f && code !== 'ArrowUp' && code !== 'ArrowDown' && free() && !rig.cur && !pack.on && !(held && isTwo(held.kind))) rig.play(goClip(rig, 'press', {target: R.screens.pointAt(f.t.id, ...f.cursor), s: 0.34, at: 0.34, side: held ? -1 : 1}));
    return r;
  };

  /** Two lines about a thing: what it is, what the keys do with it. */
  function describe(d) {
    const bits = [d.name];
    if (d.ml_max > 0) bits.push(d.ml > 0 ? `${d.ml} мл` : d.kind === 'seedtray' ? 'сухая' : 'пусто');
    if (d.quality && !(d.quality >= 1000 && d.module?.from === 'crate')) bits.push(`качество ${Math.round(d.quality)}`);
    if (d.kind === 'battery' && d.charge != null) bits.push(`заряд ${Math.round(d.charge)} %`);
    if (d.kind === 'extinguisher' && d.charge < 100) bits.push(`баллон ${Math.round(d.charge)} %`);
    const odd = R.gunkit?.word?.(d); if (odd) bits.push(odd); // a weapon folded or in parts
    bits.push(kg((d.items ?? []).reduce((s, x) => s + (x.g ?? 0), d.g ?? 0)));
    return bits.join(' · ');
  }
  const keysOf = (d) => {
    const u = uses.word(d);
    return isTwo(d.kind) ? 'X — поставить · держать X — бросить' : `${u ? `F — ${u} · ` : ''}G — убрать · X — поставить`;
  };
  ctx.describe = describe;
  ctx.away = (id) => { lastAway = id; };
  ctx.tools = tools = createTools(ctx);

  const api = ctx.api = {
    rig, store, thingMesh, ctx, uses, taps, lockers, boxes, beds, pack, vend, thirst, tools,
    /** A picture of a kind of thing for a screen (a canvas 256 × 256), or null. */
    picture: (kind) => vend.shots.get(kind),
    held: () => held,
    get busy() { return !!rig.cur || after.length > 0; },
    /** Both hands carry a big thing: no wheel, no ladder, no other thing. */
    get full() { return !!held && isTwo(held.kind); },
    get focus() { return focus; },
    /** The player stands at a device or reads a board: nothing idle may cover it (the wristband asks too). */
    quiet: false,
    play(clip, o = {}) { if (o.target) leanFor(typeof o.target === 'function' ? o.target() : o.target, 0.8); return rig.play(goClip(rig, clip, o)); },
    show(on) { shown = !!on; },
    /** Load and thirst slow the walk that the keys ask for (play.mjs calls it). */
    gait: (intent, dt) => thirst.gait(intent, dt),
    addFocus: ctx.addFocus,
    /** For pictures: hold a thing that the core does not know. */
    force(d) { force = d; adopt(false); },
    jumps: [
      {id: 'hands_pack', label: 'Рюкзак: одиннадцать разных вещей, открыт на столе', group: 'district', scenario: 'hands', stage: 'pack', at: {place: 'hub', x: -61.6, z: -33.4, look: [-61.6, 0.9, -35]}, after: () => { R.refresh(); R.rest.sitIn('hub', 'hub_diner4_4'); pack.open(); }},
      {id: 'hands_locker', label: 'Ваш шкафчик на перевале, с вещами', group: 'district', scenario: 'hands', stage: 'locker', at: {place: 'hub', x: -72.05, z: -20.85, look: [-73.4, 1.25, -21]}},
      {id: 'hands_tap', label: 'Кран на ферме течёт: напиться, налить флягу', group: 'district', at: {place: 'farm', x: 22.98, z: -22.4, look: [21.8, 1.02, -22.4]}},
      {id: 'hands_vend', label: 'Автомат в ночлежке: вода падает в лоток', group: 'district', at: {place: 'hostel', x: 2.2, z: -3.3, look: [0.9, 1.4, -3.3]}},
      {id: 'hands_box', label: 'Автомат на «Перевале»: ящик в двух руках, рюкзак, инструмент', group: 'district', at: {place: 'hub', terminal: 'hub_vend'}},
    ],
    /** The hands let go of a thing by themselves (an arrest, a death). */
    sync() { adopt(false); store.sync(); },
    empty,

    press(code) {
      if (!free()) return false;
      if (pack.press(code)) return true;
      if (code === 'KeyE') {
        if (focus?.press) return !!focus.press(code);
        if (focus?.kind === 'thing') { const e = focus.e; return soon(() => takeThing(e)); }
        return false;
      }
      if (focus?.keys?.includes(code) && focus.press(code)) return true;
      if (code === 'KeyF' && !held && focus?.e?.tag === 'box') return boxes.shut();
      if (code === 'KeyF' && !held && focus?.e?.shut) return focus.e.shut();
      if (code === 'KeyG') {
        if (focus?.kind === 'thing' && !isTwo(focus.e.kind) && !held) { const e = focus.e; return soon(() => takeThing(e, () => stow({}))); }
        if (held) return pack.on ? pack.putIn() : soon(() => stow({}));
        return quick();
      }
      if (code === 'KeyF' || code === 'Mouse0') {
        if (held && !R.W.tool) { if (rig.cur) { if (!['drink', 'eat', 'air', 'med', 'ammo', 'spray'].includes(rig.cur.clip)) soon(() => held && uses.use(held.data, code)); return true; } return uses.use(held.data, code); }
        return false;
      }
      if (code === 'KeyX' && inCab()) return held ? soon(() => R.cabin?.down()) : false;
      if (code === 'KeyX') { if (held && !rig.cur) { X.t = 0; return true; } return !!held; }
      if (code === 'KeyQ') return soon(quick);
      if (/^Digit[3-6]$/.test(code)) { const n = +code[5] - 3; return soon(() => belt(n)); }
      return tools.press(code);
    },
    release(code) {
      if (code === 'KeyX' && X.t >= 0) { const t = X.t; X.t = -1; if (t < 0.35 && held && !rig.cur) put(); }
    },
    wheel(d) { if (!held || !ghost.on) return false; turn += d * 15 * Math.PI / 180; return true; },
    prompt() {
      if (!free()) return null;
      if (rig.cur && rig.cur.clip === 'throw') return [`Бросок: ${R.squares(X.power)}`, 'отпустите X'];
      const says = rig.cur?.says?.();
      if (says) return says;
      if (focus && !rig.cur) {
        if (focus.lines) return focus.lines();
        const d = focus.e.data, two = isTwo(d.kind);
        const own = d.owner && d.owner !== 'player' && !d.stolen && !focus.e.may;
        if (focus.e.where === 'placed') return [describe(d) + (own ? ' · чужое' : ''), `E — взять${own || focus.e.foreign ? ' (это кража)' : ''}${(focus.e.tag === 'box' && !boxes.laid) || focus.e.shut ? ' · F — закрыть' : ''}`];
        return [describe(d) + (own ? ' · чужое' : ''), own ? 'E — взять (это кража)' : two ? 'E — взять двумя руками' : `E — взять${goesTo(d)}`];
      }
      if (held && g.t - takenT < 5 && !R.W.tool && !R.arms?.armed) return [describe(held.data), inCab() ? keysOf(held.data).replace('X — поставить', 'X — на место в кабине') : keysOf(held.data)];
      return pack.prompt();
    },
    step(dt) {
      rig.show = shown && onFeet() && !R.W.tool && !(R.devices.wrist?.open); rig.sits = g.pose?.kind === 'ride';
      g.handsFull = !!held || !!rig.cur || pack.on; // no idle nudge of the wristband then (hints.mjs)
      adopt(false); store.sync(); store.follow(); tools.step();
      if (X.t >= 0) { X.t += dt; if (X.t > 0.35 && held && !rig.cur) { X.t = -1; throwIt(); } }
      if (rig.cur?.clip === 'throw' && g.keys.has('KeyX')) X.power = Math.min(1, X.power + dt * 0.9);
      const v = g.pose ? 0 : Math.hypot(g.body.vel[0], g.body.vel[2]);
      const yw = g.pose ? g.head.yaw : g.body.yaw, pt = g.pose ? g.head.pitch : g.body.pitch;
      const tn = [(yw - yaw0) / Math.max(dt, 1e-3) / 4, (pt - pitch0) / Math.max(dt, 1e-3) / 4];
      yaw0 = yw; pitch0 = pt;
      rig.step(dt, v, [clamp(tn[0], -1, 1), clamp(tn[1], -1, 1)]);
      if (!rig.cur && after.length) after.shift()();
      stepLean(dt);
      store.step(dt);
      const f = !free() ? null : R.vehicles.riding ? (inCab() ? R.cabin?.pick() ?? null : null) : pick();
      if (!same(f, focus)) { if (f?.kind === 'thing') R.sfx('tick', {gain: 0.05}); }
      focus = f;
      store.light(focus?.kind === 'thing' && !rig.cur ? focus.e.id : null);
      stepAside(dt, v);
      uses.step(dt); taps.step(dt); lockers.step(dt); boxes.step(dt); beds.step(dt); pack.step(dt); vend.step(dt); thirst.step(dt);
      // The outline of where X puts it: when the player stands and looks at a surface.
      const want = held && !rig.cur && free() && !inCab() && !R.W.tool && (!focus || (focus.kind === 'bed' && R.diag?.outline?.(held.data))) && !pack.on && v < 0.6 && Math.abs(tn[0]) + Math.abs(tn[1]) < 0.5;
      ghost.still = want ? ghost.still + dt : 0;
      if (want && ghost.still > 0.3) { const s = spotFor(held.data); if (s && s.p) ghost.set(held, s); else ghost.set(null); }
      else if (!want) ghost.set(null);
      ghost.step(dt);
    },
    voices(T, ear) { taps.voices(T, ear); thirst.voices(T, ear); },
    draw(eye, camQ, dt) {
      rig.place(eye, camQ, dt);
      store.draw(eye);
      ghost.draw(eye);
      taps.draw(eye); lockers.draw(eye); boxes.draw(); pack.draw(eye); thirst.draw(eye, camQ, dt);
      if (held) { held.group.getWorldQuaternion(tq).invert(); const u = upHere(); levelWater(held.group, tv.set(u[0], u[1], u[2]).applyQuaternion(tq)); }
    },
  };
  const tq = new THREE.Quaternion(), tv = V();
  return api;
}
