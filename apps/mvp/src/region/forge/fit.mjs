// A finished module goes where it works: a vehicle's one is fixed to the
// vehicle's side with both hands, a ship's one goes into the service hatch by
// the ramp, a suit's one is put on at the bench's screen. What stands on a
// vehicle is seen there and comes off the same way (`forge_fit`,
// `forge_unfit`; what it changes is counted in region/forge.rs).
import * as THREE from 'three';
import {solid, lit, low} from './kit.mjs';
import {wholeOf} from './parts.mjs';
import {effectOf} from './screen.mjs';

/** A drawn module on its place of a vehicle (`places.<kind>.fit` of data/mvp-nodes.json: {p, yaw} as a mechanism's, `up`: it lies on its back, not on a side): its lid looks out. */
export function hangModule(mesh, q) {
  mesh.position.set(...q.p); mesh.rotation.set(0, q.yaw * Math.PI / 180 + Math.PI, 0, 'YXZ');
  if (!q.up) mesh.rotateX(Math.PI / 2);
  return mesh;
}

export function createFit(R) {
  const {g} = R, data = R.data.forge, HATCH = [4.6, 0, 1.0];
  const mounts = new Map(); // thing → {mesh, car}
  let look = null;
  const st = () => R.st.forge ?? {};
  const held = () => { const p = R.st.person ?? {}; return [p.hand, p.hands].find((t) => t?.module?.type === 'module' && ['car', 'ship'].includes(data.modules[t.module.module]?.target)) ?? null; };
  /**
   * Every kind of module has a place of its own on every kind of vehicle, away
   * from the mechanisms and the wheels (`fits` of data/mvp-nodes.json): what is
   * mended is never under a module (tools/check-nodes.mjs, ADR 0097).
   */
  const place = (car, slot) => data.nodes.fits[car?.kind]?.[slot] ?? null;
  const slotOf = (t) => data.modules[t?.module?.module ?? t?.module]?.slot;
  function step() {
    look = null;
    const v = R.vehicles;
    if (!v?.byId) return;
    const fitted = (st().fitted ?? []).filter((f) => f.target.startsWith('car:'));
    for (const [id, m] of mounts) if (!fitted.some((f) => f.thing === id) || !v.byId(m.car)) { m.mesh.removeFromParent(); mounts.delete(id); }
    for (const f of fitted) {
      const id = f.target.slice(4), car = v.byId(id), q = place(car, slotOf(f.module));
      if (!car?.m?.group || !q) continue;
      let m = mounts.get(f.thing);
      if (!m) {
        const geo = wholeOf(data, f.module);
        if (!geo) continue;
        const mesh = new THREE.Mesh(geo, solid());
        mesh.userData.noCast = true;
        m = {mesh, car: id}; mounts.set(f.thing, m);
      }
      if (m.mesh.parent !== car.m.group) car.m.group.add(m.mesh); // a spare vehicle that comes back as another one is drawn anew (vehicles.mjs)
      m.at = q.p; hangModule(m.mesh, q);
    }
    if (g.seated || g.anim || g.pose || R.screens.focus || v.riding) return;
    const {eye} = R.eyeDir(), t = held(), c = [];
    const near = v.near?.(eye, 6) ?? [];
    if (t && data.modules[t.module.module].target === 'car') for (const x of near) { const car = x.car ?? x, q = place(car, slotOf(t.module)); if (q) c.push({p: v.toSys(car, q.p), r: 0.34, reach: 2.6, bias: -1.5, what: 'fit', car: car.id, name: car.def.name, thing: t}); }
    if (t && data.modules[t.module.module].target === 'ship' && g.shipFrame) c.push({p: g.shipFrame.toSys(HATCH), r: 0.7, reach: 3.2, what: 'fit', name: 'корабль', thing: t});
    if (!t) for (const [id, m] of mounts) { const car = v.byId(m.car); if (car && m.at) c.push({p: v.toSys(car, m.at), r: 0.13, reach: 2.5, what: 'off', thing: {id, name: (st().fitted ?? []).find((f) => f.thing === id)?.name ?? 'модуль'}}); }
    look = c.length ? R.gaze(c, 'fit') : null;
    for (const [id, m] of mounts) m.mesh.material = look?.what === 'off' && look.thing.id === id ? lit() : solid();
  }
  const key = () => `fit:${look?.what}:${look?.thing?.id}`;
  return {
    step,
    press(code) {
      if (code !== 'KeyE' || !look || !R.mine('fit')) return false;
      const l = look, k = key();
      return R.hold(k, l.what === 'fit' ? 1.6 : 1.0, () => {
        const r = l.what === 'fit' ? R.act('forge_fit', {thing: l.thing.id, ...(l.car ? {car: l.car} : {})}, l.p, 3.2) : R.act('forge_unfit', {thing: l.thing.id}, l.p, 3.2);
        if (r.ok) { R.sfx('forgeSeat', {gain: 0.8, at: l.p}); R.sfx('forgeClutch', {gain: 0.6, at: l.p}); R.toast(l.thing.name, l.what === 'fit' ? `стоит: ${l.name}` : 'снят', 4); }
      }, {keep: () => key() === k});
    },
    prompt() {
      if (!look || !R.mine('fit')) return null;
      const k = R.holdK(key()), n = low(look.thing.name);
      return [look.what === 'fit' ? `Держите E — поставить: ${n}` : `Держите E — снять: ${n}`, k ? R.squares(k) : look.what === 'fit' ? `${look.name}: ${effectOf(data, look.thing.module, 1)}` : ''];
    },
    get look() { return look; },
    /** Where the next module of a vehicle goes: {center, normal} in its frame. */
    spot(car, slot = slotOf(held() ?? {})) { const q = place(car, slot) ?? place(car, 'motor'); return {center: q.p, normal: [Math.sign(q.p[0]), 0, 0]}; },
    pointOf(what, id) {
      if (id === 'ship') return g.shipFrame?.toSys(HATCH) ?? null;
      const v = R.vehicles, m = [...mounts.values()].find((x) => x.car === id), car = v.byId(id);
      return !car ? null : what === 'fit' ? v.toSys(car, (place(car, slotOf(held() ?? {})) ?? place(car, 'motor')).p) : m?.at ? v.toSys(car, m.at) : null;
    },
  };
}
