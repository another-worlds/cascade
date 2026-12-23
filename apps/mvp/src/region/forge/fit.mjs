// A finished module goes where it works: a vehicle's one is fixed to the
// vehicle's side with both hands, a ship's one goes into the service hatch by
// the ramp, a suit's one is put on at the bench's screen. What stands on a
// vehicle is seen there and comes off the same way (`forge_fit`,
// `forge_unfit`; what it changes is counted in region/forge.rs).
import * as THREE from 'three';
import {solid, lit, low} from './kit.mjs';
import {wholeOf} from './parts.mjs';
import {effectOf} from './screen.mjs';

export function createFit(R) {
  const {g} = R, data = R.data.forge, HATCH = [4.6, 0, 1.0];
  const mounts = new Map(); // thing → {mesh, car}
  let look = null;
  const st = () => R.st.forge ?? {};
  const held = () => { const p = R.st.person ?? {}; return [p.hand, p.hands].find((t) => t?.module?.type === 'module' && ['car', 'ship'].includes(data.modules[t.module.module]?.target)) ?? null; };
  /** Where the n-th module of a vehicle hangs: on its side, behind the middle. */
  function place(car, n) {
    const p = car.m?.parts?.motor ?? car.m?.parts?.battery;
    const side = Math.sign(p?.center[0] || -1) || -1, d = car.def;
    return {pos: [side * (d.wid / 2 + 0.02), Math.max(0.75, d.hei * 0.46), d.len * (0.12 + n * 0.12)], yaw: side * Math.PI / 2};
  }
  function step() {
    look = null;
    const v = R.vehicles;
    if (!v?.byId) return;
    const fitted = (st().fitted ?? []).filter((f) => f.target.startsWith('car:')), count = {};
    for (const [id, m] of mounts) if (!fitted.some((f) => f.thing === id) || !v.byId(m.car)) { m.mesh.removeFromParent(); mounts.delete(id); }
    for (const f of fitted) {
      const id = f.target.slice(4), car = v.byId(id), n = (count[id] = (count[id] ?? -1) + 1);
      if (!car?.m?.group) continue;
      let m = mounts.get(f.thing);
      if (!m) {
        const geo = wholeOf(data, f.module);
        if (!geo) continue;
        const mesh = new THREE.Mesh(geo, solid());
        mesh.userData.noCast = true;
        m = {mesh, car: id}; mounts.set(f.thing, m);
      }
      if (m.mesh.parent !== car.m.group) car.m.group.add(m.mesh); // a spare vehicle that comes back as another one is drawn anew (vehicles.mjs)
      const q = place(car, n);
      m.at = q.pos; m.mesh.position.set(...q.pos);
      // The lid looks out: up of the module becomes the vehicle's side.
      m.mesh.rotation.set(0, q.yaw, 0, 'YXZ'); m.mesh.rotateX(Math.PI / 2);
    }
    if (g.seated || g.anim || g.pose || R.screens.focus || v.riding) return;
    const {eye} = R.eyeDir(), t = held(), c = [];
    const near = v.near?.(eye, 6) ?? [];
    if (t && data.modules[t.module.module].target === 'car') for (const x of near) { const car = x.car ?? x, q = car?.def && place(car, count[car.id] == null ? 0 : count[car.id] + 1); if (q) c.push({p: v.toSys(car, q.pos), r: 0.34, reach: 2.6, what: 'fit', car: car.id, name: car.def.name, thing: t}); }
    if (t && data.modules[t.module.module].target === 'ship' && g.shipFrame) c.push({p: g.shipFrame.toSys(HATCH), r: 0.7, reach: 3.2, what: 'fit', name: 'корабль', thing: t});
    if (!t) for (const [id, m] of mounts) { const car = v.byId(m.car); if (car && m.at) c.push({p: v.toSys(car, m.at), r: 0.13, reach: 2.5, what: 'off', thing: {id, name: (st().fitted ?? []).find((f) => f.thing === id)?.name ?? 'модуль'}}); }
    look = c.length ? R.gaze(c) : null;
    for (const [id, m] of mounts) m.mesh.material = look?.what === 'off' && look.thing.id === id ? lit() : solid();
  }
  const key = () => `fit:${look?.what}:${look?.thing?.id}`;
  return {
    step,
    press(code) {
      if (code !== 'KeyE' || !look) return false;
      const l = look, k = key();
      return R.hold(k, l.what === 'fit' ? 1.6 : 1.0, () => {
        const r = l.what === 'fit' ? R.act('forge_fit', {thing: l.thing.id, ...(l.car ? {car: l.car} : {})}, l.p, 3.2) : R.act('forge_unfit', {thing: l.thing.id}, l.p, 3.2);
        if (r.ok) { R.sfx('forgeSeat', {gain: 0.8, at: l.p}); R.sfx('forgeClutch', {gain: 0.6, at: l.p}); R.toast(l.thing.name, l.what === 'fit' ? `стоит: ${l.name}` : 'снят', 4); }
      }, {keep: () => key() === k});
    },
    prompt() {
      if (!look) return null;
      const k = R.holdK(key()), n = low(look.thing.name);
      return [look.what === 'fit' ? `Держите E — поставить: ${n}` : `Держите E — снять: ${n}`, k ? R.squares(k) : look.what === 'fit' ? `${look.name}: ${effectOf(data, look.thing.module, 1)}` : ''];
    },
    get look() { return look; },
    /** Where the next module of a vehicle goes: {center, normal} in its frame. */
    spot(car) { const q = place(car, 0); return {center: q.pos, normal: [Math.sign(q.pos[0]), 0, 0]}; },
    pointOf(what, id) {
      if (id === 'ship') return g.shipFrame?.toSys(HATCH) ?? null;
      const v = R.vehicles, m = [...mounts.values()].find((x) => x.car === id), car = v.byId(id);
      return !car ? null : what === 'fit' ? v.toSys(car, place(car, 0).pos) : m?.at ? v.toSys(car, m.at) : null;
    },
  };
}
