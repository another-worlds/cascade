// Hand things in the bed of a vehicle: the last cargo cell of a rover or a
// truck takes boxes, modules, bottles (person.rs: `thing_put {car}`,
// `person.cars`). They lie on its floor side by side, ride with it and come
// out by the hand. The big crates of the beam have the cells to themselves.
import * as THREE from 'three';
import {placeMove} from './moves.mjs';
import {createLay} from './lay.mjs';
import {add, dist, qrot} from '../../game/math.mjs';

/** Side of a cargo cell and the clear square on its floor, m; what it holds, litres. */
const CELL = 1.25, W = 1.16, CAP = 480;
/** What the box of spares leaves of it (region/bay.mjs): how deep, and how far to the cab the middle is. */
const LEFT = 0.72, FWD = 0.235;

export function createBeds(ctx) {
  const {R, rig, store, g} = ctx;
  const lays = new Map(); // car id → lay
  const v = new THREE.Vector3(), cq = new THREE.Quaternion(), P0 = {p: new THREE.Vector3(), q: new THREE.Quaternion()};
  const things = (id) => R.st.person?.cars?.[id] ?? [];
  const used = (id) => things(id).reduce((s, t) => s + (t.vol ?? 0), 0);
  const cellOf = (c) => (c && c.def.cells.length && c.livery !== 'water' ? c.def.cells[c.def.cells.length - 1] : null);
  const bay = (id) => !!R.bay?.has?.(id), capOf = (id) => CAP - (bay(id) ? R.bay.litres : 0);
  const layOf = (id) => { const key = bay(id) ? `${id}+` : id; let l = lays.get(key); if (!l) lays.set(key, (l = createLay(W, bay(id) ? LEFT : W, {low: true, layers: 3, gap: 0.012}))); return l; };
  /** The middle of the bed's floor at that cell, in the car's metres. */
  const floor = (c) => { const p = cellOf(c); return [p[0], p[1] - CELL / 2 + 0.012, p[2] - (bay(c.id) ? FWD : 0)]; };
  const sysOf = (c, p) => add(c.pos, qrot(c.q, p));
  function standsAt(c, id, out = {}) {
    const o = layOf(c.id).pose(id, P0), f = floor(c);
    if (!o) return null;
    out.p = sysOf(c, [f[0] + o.p.x, f[1] + o.p.y, f[2] + o.p.z]);
    out.q = (out.q ?? new THREE.Quaternion()).copy(cq.set(c.q[1], c.q[2], c.q[3], c.q[0])).multiply(o.q);
    out.mid = sysOf(c, [f[0] + o.mid.x, f[1] + o.mid.y, f[2] + o.mid.z]); out.r = o.r;
    return out;
  }
  const shown = new Set();
  let seen = null;
  const tmp = {q: new THREE.Quaternion()};
  function sync() {
    const p = R.st.person;
    if (!p) return;
    if (seen !== p) {
      seen = p;
      const cars = p.cars ?? {};
      for (const id of [...shown]) if (!cars[id]) { store.unplace(`car:${id}`); shown.delete(id); }
      for (const [id, list] of Object.entries(cars)) {
        const c = R.vehicles.byId(id);
        if (!cellOf(c)) continue;
        layOf(id).sync(list); shown.add(id);
        store.place(`car:${id}`, list.map((t) => ({d: t, ...standsAt(c, t.id)})));
      }
    }
    // The bed moves: what lies in it goes with it.
    if (!shown.size) return;
    for (const e of store.placed) {
      if (!e.tag?.startsWith('car:')) continue;
      const c = R.vehicles.byId(e.tag.slice(4)), s = c && standsAt(c, e.id, tmp);
      if (s) { e.sys = s.p; e.q.copy(s.q); e.mid = s.mid; }
    }
  }
  function putIn(c) {
    const h = ctx.held;
    if (!h || rig.cur) return !!h;
    const vol = h.data.vol ?? 0;
    if (used(c.id) + vol > capOf(c.id)) { R.toast('Не помещается', `свободно ${ctx.litres(capOf(c.id) - used(c.id))}`); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    layOf(c.id).sync([...things(c.id), h.data]);
    const to = () => standsAt(c, h.id), at = to();
    ctx.leanFor(at.p, 1);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, to, s: ctx.two(h.kind) ? 0.85 : 0.56,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('thing_put', {car: c.id, thing: h.id}, sysOf(c, floor(c)));
        if (r.ok) { sync(); store.settle(h.id, m, 0.12); R.sfx('hand_set', {kind: h.kind, gain: 0.6, at: at.p}); } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
    }));
  }
  ctx.addFocus((eye, out) => {
    if (!ctx.held || g.pose || g.seated) return;
    for (const c of R.vehicles.cars) {
      if (!c || dist(c.pos, eye) > 8 || Math.abs(c.v) > 0.3 || !cellOf(c)) continue;
      const f = floor(c);
      out.push({kind: 'bed', id: c.id, p: sysOf(c, [f[0], f[1] + 0.18, f[2]]), r: 0.58, reach: 3.0, bias: 0.2, sure: true, keys: ['KeyX', 'KeyG'], lines: () => [`Кузов · ${c.def.name} · ${ctx.litres(used(c.id))} из ${capOf(c.id)} л`, 'E — положить в кузов'], press: (code) => (['KeyE', 'KeyX'].includes(code) ? putIn(c) : false)});
    }
  });
  return {things, used, cellOf, sync, step: sync};
}
