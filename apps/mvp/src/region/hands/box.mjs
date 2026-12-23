// A hand box that stands somewhere opens for real (F): the lid goes up on its
// hinge, the things in it are the same things, seen from above; the dot takes
// one out, the hand puts one in. A shut box is carried in both hands with all
// that is in it (person.rs: `thing_put {into}`, the box's own litres).
import * as THREE from 'three';
import {placeMove} from './moves.mjs';
import {createLay} from './lay.mjs';
import {dist, clamp} from '../../game/math.mjs';
import {ROOMS} from '../tare/things.mjs';
import '../arms/bags.mjs'; // the case and the crate for weapons bring their rooms

/** Inside of the open one (tare/things.mjs): width, depth, height of its floor over the foot, height of its edge. */
let M = ROOMS.handbox;
const easeIO = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const opens = (kind) => kind in ROOMS;

export function createBoxes(ctx) {
  const {R, rig, store, g} = ctx;
  const st = {id: null, want: 0, k: 0, lay: null, seen: null};
  const v = new THREE.Vector3(), P0 = {p: new THREE.Vector3(), q: new THREE.Quaternion()};
  /** A point of the box (its own metres) in the system frame. */
  const sysOf = (e, p) => { v.set(p[0], p[1], p[2]).applyQuaternion(e.q); return [e.sys[0] + v.x, e.sys[1] + v.y, e.sys[2] + v.z]; };
  const items = (e) => e.data.items ?? [];
  const used = (e) => items(e).reduce((s, t) => s + (t.vol ?? 0), 0);
  const lid = (e) => e?.group.userData.thing?.lid ?? null;
  const now = () => (st.id ? store.get(st.id) : null);
  function standsAt(e, id) { const o = st.lay.pose(id, P0); return o && {p: sysOf(e, [o.p.x, o.p.y + M.floor, o.p.z]), q: new THREE.Quaternion().copy(e.q).multiply(o.q), mid: sysOf(e, [o.mid.x, o.mid.y + M.floor, o.mid.z]), r: o.r}; }

  function shutNow() { const l = lid(now()); if (l) l.rotation.x = 0; store.unplace('box'); st.id = null; st.want = 0; st.k = 0; st.seen = null; }
  function toggle(e, on) {
    if (on) { if (st.id && st.id !== e.id) shutNow(); if (!st.id) { st.id = e.id; st.k = 0; M = ROOMS[e.kind]; st.lay = createLay(M.w, M.d, {low: true, layers: 3, far: !!M.deep}); } st.seen = null; }
    st.want = on ? 1 : 0;
    R.sfx('hand_latch', {gain: 0.45, at: e.sys}); if (on) R.sfx('hand_hinge', {gain: 0.22, at: e.sys, delay: 0.06});
  }
  /** The hand goes to the lid's front edge and lifts it (or brings it down). */
  function pull(e, on) {
    if (rig.cur) return true;
    M = ROOMS[e.kind];
    const edge = () => { const a = st.id === e.id ? easeIO(st.k) * M.turn : 0, L = M.lid; return sysOf(e, [0.03, M.edge + 0.02 + Math.sin(a) * L, M.back + Math.cos(a) * L]); };
    ctx.leanFor(e.sys, 0.8);
    return ctx.play(ctx.clip('reach', {target: edge, s: on ? 0.6 : 0.5, at: 0.4, side: ctx.held ? -1 : 1, run: () => toggle(e, on)}));
  }
  function putIn(e) {
    const h = ctx.held;
    if (!h || rig.cur) return !!h;
    const vol = h.data.vol ?? 0, cap = e.data.cap ?? 55;
    const why = h.data.cap > 0 ? ['Сюда это не положить'] : ctx.wrong(h.data, e.data);
    if (why) { R.toast(...why); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    if (used(e) + vol > cap) { R.toast('Не помещается', `нужно ${ctx.litres(vol)}, свободно ${ctx.litres(cap - used(e))}`); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    st.lay.sync([...items(e), h.data]);
    const to = standsAt(e, h.id);
    ctx.leanFor(to.p, 0.9);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, to: () => to, s: 0.56,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('thing_put', {into: e.id, thing: h.id}, e.sys);
        if (r.ok) { st.seen = null; sync(); store.settle(h.id, m, 0.1); R.sfx('hand_set', {kind: h.kind, gain: 0.45, at: to.p}); } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
    }));
  }
  function sync() {
    const e = now();
    if (!e || st.seen === e.data) return;
    st.seen = e.data;
    if (st.k < 0.15) { store.unplace('box'); st.seen = null; return; }
    st.lay.sync(items(e));
    store.place('box', items(e).map((t) => ({d: t, ...standsAt(e, t.id)})));
  }
  const things = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'вещь' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'вещи' : 'вещей'}`;

  return {
    opens, st, toggle,
    /** The open one is shut by the hand. */
    shut() { const e = now(); return e && st.want ? pull(e, false) : false; },
    /** What the dot shows on a box, and its keys (hands.mjs adds it to the thing's own candidate). */
    focus(e) {
      const on = st.id === e.id && st.want;
      return {
        keys: ['KeyF', 'KeyX', 'KeyG'],
        lines: () => {
          const n = items(e).length, d = e.data;
          if (on) return [`${d.name} · ${ctx.litres(used(e))} из ${ctx.litres(d.cap ?? 55)}`, ctx.held ? 'E — положить сюда · F — закрыть' : 'F — закрыть'];
          return [`${d.name}${n ? ` · ${things(n)}` : ' · пусто'}`, ctx.held ? 'F — открыть' : 'E — взять двумя руками · F — открыть'];
        },
        press: (code) => {
          if (code === 'KeyF') return pull(e, !on);
          if (on && ctx.held && ['KeyE', 'KeyX', 'KeyG'].includes(code)) return putIn(e);
          if (code !== 'KeyE') return false;
          if (on) return pull(e, false);
          return ctx.held ? pull(e, true) : ctx.soon(() => ctx.takeThing(e));
        },
      };
    },
    step(dt) {
      const e = now();
      if (!st.id) return;
      // Carried off, or the player went away: it is shut.
      if (!e || e.where !== 'world') { shutNow(); return; }
      if (st.want && (dist(e.sys, R.game.eyeWorld()) > 3.4 || g.seated)) toggle(e, false);
      const k = st.k;
      st.k = clamp(st.k + (st.want ? dt / 0.42 : -dt / 0.30), 0, 1);
      if (k > 0.15 !== st.k > 0.15) st.seen = null;
      if (!st.want && st.k <= 0) { R.sfx('hand_latch', {gain: 0.4, at: e.sys}); shutNow(); return; }
      sync();
    },
    draw() { const l = lid(now()); if (l) l.rotation.x = -easeIO(st.k) * M.turn; },
  };
}
