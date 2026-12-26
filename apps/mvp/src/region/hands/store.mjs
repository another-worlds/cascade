// Every thing of the world as a drawn object: one group per thing, the same
// one from the shelf to the hand and into the pack, so nothing jumps or
// blinks when it changes its place. The core says where each thing is; this
// part puts it there and plays the last centimetres (settling, an arc).
import * as THREE from 'three';
import {thingMesh, syncThing, dropThing, thingSize, thingBox, dressAgain, litThing, levelWater} from '../things.mjs';
import {goes} from '../../game/frames.mjs';
import {dist, mad, cross, qmul, qYawPitch} from '../../game/math.mjs';
import {LIES, SITS} from '../folk/wear.mjs';

const easeIO = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
/** How far a thing is drawn, m, by its size. */
const seeOf = (size) => (Math.max(...size) > 0.35 ? 60 : Math.max(...size) > 0.18 ? 40 : 26);

/** A weapon that was folded, or whose parts came off or are others, looks different now (region/gunkit.mjs). */
const swapped = (a, b) => { for (const s in b) if (a?.[s]?.id !== b[s].id || !!a[s].own !== !!b[s].own) return true; return false; };
const reshaped = (a, b) => !!a.folded !== !!b.folded || (!!b.module && (a.g !== b.g || a.module?.own !== b.module.own || swapped(a.module?.parts, b.module.parts)));

export function createStore(R) {
  const {view, g} = R;
  const root = new THREE.Group();
  root.name = 'things';
  view.scene.add(root);
  const all = new Map(); // id → entry
  let seen = null;

  /** The place frame's turn at a system point, for a thing's yaw. */
  function turnAt(sys, yaw) {
    const pl = R.ground.placeAt(sys, 0);
    const base = pl ? pl.frame.q : g.frame !== g.shipFrame && dist(g.frame.origin, sys) < 400 ? g.frame.q : [1, 0, 0, 0];
    const q = qmul(base, qYawPitch(yaw ?? 0, 0));
    return new THREE.Quaternion(q[1], q[2], q[3], q[0]);
  }
  /** Where a thing of the world is drawn: on its foot, or on its side after a fall. */
  function lie(e, d) {
    e.tip = !!d.tip;
    const o = rest(e, d.pos, turnAt(d.pos, d.yaw));
    e.sys = o.p; e.q.copy(o.q); e.mid = o.mid;
  }
  /** The same in a frame of its own: `p` under its foot, `q` its turn there. */
  function rest(e, p, q) {
    if (!e.tip) return {p, q, mid: null};
    const h = e.size[1] / 2, r = Math.min(e.size[0], e.size[2]) / 2;
    tmpV.set(0, 1, 0).applyQuaternion(q);
    const mid = [p[0] + tmpV.x * r, p[1] + tmpV.y * r, p[2] + tmpV.z * r];
    q.multiply(tmpQ.setFromAxisAngle(tmpV.set(1, 0, 0), Math.PI / 2));
    tmpV.set(0, h, 0).applyQuaternion(q);
    return {p: [mid[0] - tmpV.x, mid[1] - tmpV.y, mid[2] - tmpV.z], q, mid};
  }

  /** A body has no picture of its own: under the dot it is the one who lies there (region/folk.mjs). */
  function lain(e) {
    const l = R.folk?.lying(e.id);
    if (!l) return;
    const up = l.up ?? R.game.frameUp(g.frame), x = cross(up, l.to);
    e.size = l.sit ? SITS : LIES; e.sys = l.sit ? l.feet : mad(l.feet, l.to, 0.85);
    e.q.setFromRotationMatrix(tmpM.set(x[0], up[0], l.to[0], 0, x[1], up[1], l.to[1], 0, x[2], up[2], l.to[2], 0, 0, 0, 0, 1));
  }
  /** What is in a frame that moves (the ship) goes with it: `e.f` the frame, `e.l` {p, q, mid} its place there. */
  function carry(e) {
    const f = e.f;
    e.sys = f.toSys(e.l.p); e.q.set(f.q[1], f.q[2], f.q[3], f.q[0]).multiply(e.l.q);
    if (e.l.mid) e.mid = f.toSys(e.l.mid);
  }
  function follow() { for (const L of [S.list, S.placed]) for (const e of L) if (e.f) carry(e); }

  function entry(d) {
    let e = all.get(d.id);
    if (e && e.kind !== d.kind) { dropThing(e.group); all.delete(d.id); e = null; }
    if (!e) {
      const group = thingMesh(d.kind, d), size = thingSize(d.kind, d);
      e = {id: d.id, kind: d.kind, data: d, group, size, see: d.kind === 'body' ? 0 : seeOf(size), where: null, sys: null, q: new THREE.Quaternion(), yaw: 0, ml: d.ml ?? 0, fly: null, settle: null, lit: false, water: !!group.userData.thing?.model.water, off: thingBox(d.kind, d)?.mid ?? null};
      all.set(d.id, e);
    } else if (e.data !== d) {
      if (reshaped(e.data, d)) { dressAgain(e.group, d); e.size = thingSize(d.kind, d); e.see = seeOf(e.size); e.off = thingBox(d.kind, d)?.mid ?? null; }
      if (d.charge !== e.data.charge || (d.ml == null) !== (e.data.ml == null)) syncThing(e.group, {...d, ml: e.ml});
      e.data = d;
    }
    return e;
  }

  const S = {
    root, all, entry, turnAt,
    get: (id) => all.get(id) ?? null,
    /** The things that lie in the world near the eyes. */
    list: [],
    /** Things inside something open: a pack, a locker, a box ({mid, r, take} more). */
    placed: [],
    /** Show these things inside `tag`: [{d, p: system point, q, mid?, r?, take?, may?, say?, f?}] (`cab`: in a vehicle's cab, only for who sits there; `may`: not a theft although it is somebody's; `say()` gives the visor's lines; `f`: a frame that moves, then p, q and mid are its own). What is gone is put away. */
    place(tag, items) {
      const ids = new Set();
      for (const it of items) {
        if (!it.p) continue;
        const e = entry(it.d);
        if (e.where === 'hand') continue;
        ids.add(it.d.id);
        e.where = 'placed'; e.tag = tag; e.f = it.f ?? null; e.sys = it.p; e.q.copy(it.q); e.mid = it.mid ?? null; e.r = it.r ?? null; e.take = it.take ?? null; e.may = !!it.may; e.cab = !!it.cab; e.shut = it.shut ?? null; e.foreign = !!it.foreign; e.say = it.say ?? null;
        if (e.f) { e.l = {p: it.p, q: it.q.clone(), mid: it.mid ?? null}; carry(e); }
        if (e.group.parent !== root) { root.add(e.group); e.group.scale.set(1, 1, 1); }
      }
      for (const [id, e] of all) if (e.where === 'placed' && e.tag === tag && !ids.has(id)) { if (e.group.parent === root) { dropThing(e.group); all.delete(id); } }
      S.placed = [...all.values()].filter((e) => e.where === 'placed');
    },
    unplace(tag) { S.place(tag, []); },
    /** After a new state of the core. */
    sync() {
      const p = R.st.person;
      if (!p || seen === p) return;
      seen = p;
      S.list.length = 0;
      const live = new Set();
      for (const d of p.world ?? []) {
        const e = entry(d);
        live.add(d.id);
        if (e.where !== 'world' || !e.sys || e.yaw !== d.yaw || e.f || d.aboard || e.tip !== !!d.tip || dist(e.at, d.pos) > 1e-4) {
          (e.q0 ??= new THREE.Quaternion()).copy(e.q); e.sys0 = e.sys;
          e.at = d.pos; e.yaw = d.yaw; e.f = d.aboard ? g.shipFrame : null;
          if (d.on && R.vehicles?.byId(d.on.car)) { const [w, x, y, z] = d.on.turn; e.f = R.vehicles.asFrame(d.on.car); e.mid = null; e.tip = false; e.l = {p: d.on.pos, q: new THREE.Quaternion(x, y, z, w), mid: null}; carry(e); } else if (e.f) { const q = qYawPitch(d.yaw ?? 0, 0); e.mid = null; e.tip = !!d.tip; e.l = rest(e, d.aboard, new THREE.Quaternion(q[1], q[2], q[3], q[0])); carry(e); } else lie(e, d);
          if (e.group.parent !== root) { root.add(e.group); e.group.scale.set(1, 1, 1); }
        }
        // What it was in a pack or a box is over: it is taken as a thing of the world again.
        if (e.where !== 'world') { e.take = e.shut = e.say = e.r = null; e.may = e.foreign = e.cab = false; }
        if (e.kind === 'body') lain(e);
        e.where = 'world';
        S.list.push(e);
      }
      // What is no longer near, and not in a hand, a pack or a locker that is drawn.
      for (const [id, e] of all) {
        if (live.has(id) || e.where !== 'world') continue;
        if (e.group.parent === root) { dropThing(e.group); all.delete(id); } else e.where = null;
      }
    },
    /** The core gave a drawn thing its real name (region/tare.mjs). */
    rename(was, id) { const e = all.get(was); if (e && !all.has(id)) { all.delete(was); e.id = id; all.set(id, e); } },
    /** Free the drawn copy of a thing that nobody holds any more. */
    forget(id) { const e = all.get(id); if (e) { dropThing(e.group); all.delete(id); } },
    /** It was let go at this drawn place: it comes to rest by itself in `s` seconds. */
    settle(id, m, s = 0.12) {
      const e = all.get(id);
      if (!e) return;
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      m.decompose(p, q, sc);
      const eye = R.game.camera().eye;
      if (e.off) p.add(tmpV.set(...e.off).applyQuaternion(q).multiplyScalar(sc.x));
      const from = [p.x + eye[0], p.y + eye[1], p.z + eye[2]], f = e.f;
      e.settle = {from: f ? f.toLocal(from) : from, q: f ? new THREE.Quaternion(f.q[1], f.q[2], f.q[3], f.q[0]).invert().multiply(q) : q, k: sc.x, t: 0, s};
    },
    follow,
    /** A point and a turn that stay where they are in the frame of the body, though it flies: a function for a movement of the hand. */
    still(p, q) {
      const f = g.frame;
      if (!goes(f)) return () => ({p, q});
      const l = f.toLocal(p), k = new THREE.Quaternion(f.q[1], f.q[2], f.q[3], f.q[0]).invert().multiply(q);
      return () => ({p: f.toSys(l), q: new THREE.Quaternion(f.q[1], f.q[2], f.q[3], f.q[0]).multiply(k)});
    },
    /** It flies along these points (aboard a ship: its own), one every `dt` seconds; unseen before `wait` is over, or (`stay`) seen where it stood. */
    fly(id, path, dt, end, {wait = 0, spin = null, stay = false} = {}) { const e = all.get(id); if (e) e.fly = {path, dt, t: -wait, end, stay, axis: new THREE.Vector3(Math.random() - 0.5, 0.2, Math.random() - 0.5).normalize(), w: spin ?? 5 + Math.random() * 3}; },
    light(id) { for (const L of [S.list, S.placed]) for (const e of L) { const on = e.id === id; if (e.lit !== on) { e.lit = on; litThing(e.group, on); } } },
    step(dt) {
      for (const e of all.values()) {
        const ml = e.data.ml;
        if (ml != null && e.ml !== ml) { const d = ml - e.ml, m = Math.max(260, Math.abs(d) * 3) * dt; e.ml = Math.abs(d) <= m ? ml : e.ml + Math.sign(d) * m; syncThing(e.group, {...e.data, ml: e.ml}); }
        if (e.settle && (e.settle.t += dt) >= e.settle.s) e.settle = null;
        if (e.fly) { e.fly.t += dt; if (e.fly.t >= (e.fly.path.length - 1) * e.fly.dt) { const end = e.fly.end; e.fly = null; end?.(e); } }
      }
    },
    draw(eye) {
      const Q = tmpQ, up = R.game.frameUp(g.frame);
      follow();
      for (const L of [S.list, S.placed]) for (const e of L) {
        const G = e.group;
        if (G.parent !== root) continue;
        let p = e.sys;
        Q.copy(e.q);
        if (e.fly) {
          if (e.fly.t < 0 && !e.fly.stay) { G.visible = false; continue; }
          const f = e.fly, x = Math.max(0, Math.min(f.path.length - 1.0001, f.t / f.dt)), i = Math.floor(x), k = x - i, a = f.path[i], b = f.path[i + 1], left = (f.path.length - 1) * f.dt - Math.max(0, f.t);
          p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
          if (e.f) p = e.f.toSys(p);
          if (f.t < 0) { p = e.sys0 ?? p; Q.copy(e.q0 ?? e.q); } else {
            Q.multiply(tmpQ2.setFromAxisAngle(f.axis, f.w * left * Math.min(1, left * 2)));
            if (f.stay && f.t < 0.16 && e.q0) Q.slerp(e.q0, 1 - f.t / 0.16);
            // The last steps bring it onto its side or its foot exactly.
            if (left < 0.2) { const w = 1 - left / 0.2; p = [p[0] + (e.sys[0] - p[0]) * w, p[1] + (e.sys[1] - p[1]) * w, p[2] + (e.sys[2] - p[2]) * w]; }
          }
        } else if (e.settle) {
          const s = e.settle, k = easeIO(s.t / s.s), o = e.f ? e.f.toSys(s.from) : s.from;
          p = [o[0] + (p[0] - o[0]) * k, o[1] + (p[1] - o[1]) * k, o[2] + (p[2] - o[2]) * k];
          if (e.f) Q.set(e.f.q[1], e.f.q[2], e.f.q[3], e.f.q[0]).multiply(s.q); else Q.copy(s.q);
          Q.slerp(e.q, k);
        }
        const x = p[0] - eye[0], y = p[1] - eye[1], z = p[2] - eye[2], d2 = x * x + y * y + z * z;
        G.visible = d2 < e.see * e.see;
        if (!G.visible) continue;
        G.position.set(x, y, z); G.quaternion.copy(Q);
        if (e.off) G.position.sub(tmpV.set(...e.off).applyQuaternion(Q)); // its zero is at the grip, it lies by its middle
        // The water stays level in what lies on its side or flies.
        if (e.water && d2 < 36 && (e.where === 'placed' || e.fly || e.settle)) levelWater(G, tmpV.set(up[0], up[1], up[2]).applyQuaternion(tmpQ2.copy(Q).invert()));
      }
    },
  };
  const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpM = new THREE.Matrix4();
  return S;
}
