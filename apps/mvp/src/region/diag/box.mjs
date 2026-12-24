// The service box on a vehicle (ADR 0097): every vehicle of its kind carries
// one, its door is hinged at the top, the diagnostic case stands in it on its
// edge. Where it is and how large comes from the core (`R.data.diag.box`),
// what lies in it too (`R.st.diag.cars`). The first shape: plain boxes.
import {THREE, Kit, C, PI, DEG, clamp, ease, handle, print, once, solid, lit} from '../nodes/common.mjs';
import {CASE} from './kit.mjs';
import {dist} from '../../game/math.mjs';

const WALL = 0.012, OPEN = 112 * DEG, FAR = 60;
/** Its own frame: zero is the middle of its underside, +z out of the vehicle, +x to the right of who stands before it. */
const shell = ([L, h, d]) => {
  const K = new Kit(), x = L / 2, z = d / 2;
  K.box([-x, 0, -z], [x, h, -z + WALL], C.slate, 0.003); K.box([-x, 0, -z], [x, WALL, z], C.slate, 0.003); K.box([-x, h - WALL, -z], [x, h, z - 0.004], C.slate, 0.003);
  for (const s of [-1, 1]) K.box([s > 0 ? x - WALL : -x, 0, -z], [s > 0 ? x : -x + WALL, h, z], C.slate, 0.003);
  // The seat of the case: two rails and a strap's plate.
  for (const s of [-1, 1]) K.box([s * 0.15 - 0.012, WALL, -z + WALL], [s * 0.15 + 0.012, WALL + 0.012, z - 0.03], C.rubber, 0.002);
  K.box([-0.05, h * 0.5, -z + WALL], [0.05, h * 0.62, -z + WALL + 0.012], C.orange, 0.002);
  return K.merge();
};
const door = ([L, h]) => {
  const K = new Kit(), x = L / 2;
  K.box([-x + 0.002, -h + 0.006, 0], [x - 0.002, 0, 0.014], C.panel, 0.004); K.box([-x + 0.05, -h + 0.13, 0.013], [x - 0.05, -0.05, 0.018], C.white, 0.003);
  handle(K, [-0.05, -h + 0.055, 0.014], [0.05, -h + 0.055, 0.014], 0.028, 0.008, C.orange);
  K.mark(print('ДИАГНОСТИКА', {w: 620, h: 96, bg: '#e6eaed', fg: '#1b2024', bar: '#e8752a'}), 0.31, 0.048, [0, -h * 0.42, 0.0186]);
  return K.merge();
};
const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)), STANDS = new THREE.Quaternion().setFromRotationMatrix(M);

export function createBoxes(R) {
  const ctx = R.hands.ctx, {store, g} = ctx, D = R.data.diag, all = new Map(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const st = (id) => R.st.diag?.cars?.[id] ?? null;
  function make(c, def) {
    const root = new THREE.Group(), [, h, d] = def.size;
    root.name = `diag-box-${c.id}`; root.position.set(...def.p); root.rotation.y = def.yaw * DEG + PI; root.updateMatrix();
    const body = new THREE.Mesh(once(`diag:box:${def.size}`, () => shell(def.size)), solid()), lid = new THREE.Mesh(once(`diag:door:${def.size}`, () => door(def.size)), solid());
    lid.position.set(0, h - 0.003, d / 2 - 0.006); root.add(body, lid); c.m.group.add(root);
    const b = {id: c.id, group: c.m.group, def, root, lid, k: st(c.id)?.open ? 1 : 0, tag: `bay:${c.id}`, shown: null};
    all.set(c.id, b);
    return b;
  }
  function drop(b) { b.root.removeFromParent(); store.unplace(b.tag); all.delete(b.id); }
  /** A point of the box in the system frame. */
  const sys = (b, p) => { v.set(...p).applyMatrix4(b.root.matrix); return R.vehicles.toSys(b.id, [v.x, v.y, v.z]); };
  /** How the case stands in it: {p, q, mid}. */
  function stands(b) {
    const c = R.vehicles.byId(b.id);
    q.set(c.q[1], c.q[2], c.q[3], c.q[0]).multiply(b.root.quaternion).multiply(STANDS);
    return {p: sys(b, [0, WALL + 0.014 + CASE.d / 2, -0.06]), q: q.clone(), mid: sys(b, [0, 0.2, 0])};
  }
  const act = (b, kind, extra) => R.act(kind, {car: b.id, ...extra}, sys(b, [0, b.def.size[1] / 2, 0]), D.kit.reach);
  function door1(b, on) {
    if (ctx.rig.cur) return true;
    ctx.play(ctx.clip('reach', {target: () => sys(b, on ? [0, 0.06, 0.12] : [0, b.def.size[1] - 0.06, 0.34]), s: 0.55, at: 0.45, side: ctx.held ? -1 : 1, run: () => { const r = act(b, 'diag_box', {on}); R.sfx(r.ok ? 'nodeSnap' : 'nodeDead', {gain: 0.5, at: sys(b, [0, 0.05, 0.1])}); }}));
    return true;
  }
  /** The case out of the hand into its place. */
  function stow(b) {
    const h = ctx.held;
    if (ctx.rig.cur) return true;
    return ctx.play(ctx.clip('put', {target: () => sys(b, [0, 0.26, 0.06]), s: 0.6, at: 0.5, run: () => {
      h.group.updateWorldMatrix(true, false);
      const m = h.group.matrixWorld.clone(), r = R.act('diag_stow', {car: b.id}, sys(b, [0, 0.2, 0]), D.kit.reach);
      ctx.adopt(false); store.sync();
      if (r.ok) { b.shown = null; place(b); store.settle(h.id, m, 0.16); R.sfx('hand_set', {kind: 'diagkit', gain: 0.6, at: sys(b, [0, 0.1, 0])}); }
    }}));
  }
  function place(b) {
    const s = st(b.id), kit = b.k > 0.12 ? s?.kit : null;
    if (kit) {
      const o = stands(b);
      if (b.shown !== kit) { b.shown = kit; store.place(b.tag, [{d: kit, ...o, r: 0.2, may: true, say: () => [kit.name, 'E — достать']}]); } else { const e = store.get(kit.id); if (e?.where === 'placed' && e.tag === b.tag) { e.sys = o.p; e.q.copy(o.q); e.mid = o.mid; } }
    } else if (b.shown) { b.shown = null; store.unplace(b.tag); }
  }
  ctx.addFocus((eye, out) => {
    if (g.seated || g.anim) return;
    for (const b of all.values()) {
      const c = R.vehicles.byId(b.id), s = st(b.id), h = b.def.size[1];
      if (!c || !s || Math.abs(c.v) > 0.3 || dist(sys(b, [0, h / 2, 0]), eye) > 2.6) continue;
      const mine = ctx.held?.kind === D.kit.thing, put = (id, p, r, bias, lines, press) => out.push({kind: 'diagbox', id: `${b.id}:${id}`, p: sys(b, p), r, reach: 2.5, sure: true, bias, lines: () => lines, press: (k) => (k === 'KeyE' ? press() : false)});
      if (!s.open) put('door', [0, h * 0.45, 0.1], 0.2, -0.3, ['Ящик диагностики', 'E — открыть'], () => door1(b, true));
      else {
        if (mine && !s.kit) put('in', [0, h * 0.45, 0], 0.22, -0.4, ['Ящик диагностики', 'E — убрать кейс на место'], () => stow(b));
        else if (!s.kit) put('in', [0, h * 0.45, 0], 0.2, 0.1, ['Ящик диагностики пуст', 'E — закрыть'], () => door1(b, false));
        put('lid', [0, h + 0.09, 0.26], 0.13, -0.1, ['Дверца ящика', 'E — закрыть'], () => door1(b, false));
      }
    }
  });
  return {
    all, sys,
    step(dt) {
      const {eye} = R.eyeDir();
      for (const c of R.vehicles.cars) {
        const def = c && D.box[c.kind];
        if (!def || !c.m?.group) continue;
        const b = all.get(c.id), near = !(c.flags & R.vehicles.FLAG.hidden) && dist(c.pos, eye) < FAR;
        if (b && (!near || b.group !== c.m.group)) drop(b); else if (!b && near) make(c, def);
      }
      for (const b of all.values()) {
        if (!R.vehicles.byId(b.id)) { drop(b); continue; }
        const on = !!st(b.id)?.open;
        b.k = clamp(b.k + (on ? dt : -dt) / 0.45); b.lid.rotation.x = -OPEN * ease(b.k);
        const f = R.hands.focus; b.lid.material = f?.kind === 'diagbox' && f.id.startsWith(`${b.id}:`) && !f.id.endsWith(':in') && !ctx.rig.cur ? lit() : solid();
        place(b);
      }
    },
  };
}
