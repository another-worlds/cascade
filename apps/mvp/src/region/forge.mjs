// The works «Север» on the page: the big bench (forge/bench.mjs) with its
// screen (forge/screen.mjs), the firing lane and the test stand
// (forge/range.mjs), the weapon that was made in the hands (forge/gun.mjs),
// the deep repair of vehicles (forge/repair.mjs, nodes.mjs), modules on their
// places (forge/fit.mjs), and the debugger's starts of this part. What the
// acts mean and count is in the core: crates/cascade-core/src/mvp/region/forge.rs.
import './forge/sounds.mjs';
import './nodes/sounds.mjs';
import {createBench} from './forge/bench.mjs';
import {createForgeScreen} from './forge/screen.mjs';
import {createRange} from './forge/range.mjs';
import {createRepair} from './forge/repair.mjs';
import {createGun} from './forge/gun.mjs';
import {createFit} from './forge/fit.mjs';
import {createSidearm} from './forge/sidearm.mjs';
import {placeOn, KINDS} from './nodes.mjs';
import {low} from './forge/kit.mjs';

export function createForge(R) {
  const data = R.data.forge;
  if (!data || !R.places[data.place]) return {};
  const bench = createBench(R);
  createForgeScreen(R, bench);
  const range = createRange(R), repair = createRepair(R), gun = createGun(R), fit = createFit(R), sidearm = createSidearm(R);
  const parts = [gun, bench, range, repair, fit, sidearm].filter(Boolean);
  const first = (fn, ...a) => { for (const p of parts) { const v = p[fn]?.(...a); if (v) return v; } return null; };
  const at = (x, z, look) => ({place: data.place, x, z, look});
  /** Where the mechanism of a part is on a vehicle and which way it looks (nodes.mjs). */
  function mechanism(c, part) {
    const w = placeOn(data.nodes, c.kind, part, c.m.parts?.[part]?.node), a = (w?.yaw ?? 0) * Math.PI / 180;
    return w && {center: w.p, normal: [-Math.sin(a), 0, -Math.cos(a)]};
  }
  /** Before a part of a vehicle, a step and a half away, looking at it. */
  function beside(car, part, or) {
    R.vehicles?.fresh();
    const F = R.g.frames[data.place], s = R.st.vehicles?.find?.((v) => v.id === car), c = R.vehicles?.byId?.(car), p = part === 'fit' ? c?.m && fit.spot(c) : c?.m && mechanism(c, part);
    if (!p || !c.pos || !s) return or;
    const a = R.vehicles.toSys(c, p.center), b = R.vehicles.toSys(c, [p.center[0] + p.normal[0] * 1.6, p.center[1], p.center[2] + p.normal[2] * 1.6]);
    const l = F.toLocal(a), e = F.toLocal(b);
    return Number.isFinite(l[0]) && Math.hypot(l[0], l[2]) < 200 ? at(e[0], e[2], [l[0], l[1] + 0.35, l[2]]) : or;
  }
  /** Under the ship's service hatch, wherever it stands. */
  function hatch() {
    const S = R.g.shipFrame, h = S.toSys([4.6, 0, 1.0]), e = S.toSys([7.0, -3.4, 1.0]);
    let best = null;
    for (const [id, f] of Object.entries(R.g.frames)) { const p = f.toLocal?.(e), d = p && Math.hypot(...p); if (R.places[id] && d < (best?.d ?? 400)) best = {id, d, p, l: f.toLocal(h)}; }
    return best ? {place: best.id, x: best.p[0], z: best.p[2], look: best.l, hint: best.p[1]} : at(9.6, 14, [7.4, 0.8, 14]);
  }
  return {
    bench, range, repair, fit, sidearm, data,
    /** The dot is on a service box or a module's place: E is ours there. */
    busy: () => !!(repair.look || repair.knee || fit.look),
    step(dt) { for (const p of parts) p.step?.(dt); },
    draw(eye, q, dt) { for (const p of parts) p.draw?.(eye, q, dt); },
    press: (code) => !!first('press', code),
    release: (code) => { for (const p of parts) p.release?.(code); },
    wheel: (d) => !!first('wheel', d),
    prompt: () => first('prompt'),
    fact(f) { for (const p of parts) p.fact?.(f); },
    voices(T, ear) { for (const p of parts) p.voices?.(T, ear); },
    jumps: [
      {id: 'forge_make', label: 'Большой верстак: два своих слитка', group: 'district', scenario: 'story_forge', stage: 'make', at: {place: data.place, terminal: data.terminal}},
      {id: 'forge_build', label: 'Верстак: пять узлов на мате', group: 'district', scenario: 'story_forge', stage: 'build', at: at(67.45, -44.95, [68.38, 1.12, -44.95])},
      {id: 'forge_broken', label: 'Наряд: карабин охраны не стреляет', group: 'district', scenario: 'story_forge', stage: 'broken', at: at(67.45, -44.95, [68.38, 1.12, -44.95])},
      {id: 'forge_range', label: 'Пристрелка со своим карабином', group: 'district', scenario: 'story_forge', stage: 'range', at: at(39.4, -58.2, [68.4, 1.4, -58.2])},
      {id: 'forge_pistol', label: 'Пристрелка с пистолетом: катушка с кристаллом', group: 'district', scenario: 'story_forge', stage: 'pistol', at: at(39.4, -58.2, [68.4, 1.4, -58.2])},
      {id: 'forge_stand', label: 'Стенд проверки', group: 'district', scenario: 'story_forge', stage: 'stand', at: at(56, -52.1, [56, 1.2, -53.6])},
      {id: 'forge_truck', label: 'Раненый «Вол» у ворот цеха: починка', group: 'district', scenario: 'story_forge', stage: 'truck', at: (r) => beside(r?.car, 'wheel_ml', at(5.2, 91, [7.1, 0.8, 91]))},
      {id: 'forge_fit', label: 'Готовый модуль у своего вездехода', group: 'district', scenario: 'story_forge', stage: 'fit', at: (r) => beside(r?.car, 'fit', at(9.6, 14, [7.4, 0.8, 14]))},
      {id: 'forge_ship', label: 'Регулятор тяги у сервисного люка корабля', group: 'district', scenario: 'story_forge', stage: 'ship', at: hatch},
      {id: 'forge_garage', label: 'Наряд: вездеход заказчика', group: 'district', scenario: 'story_forge', stage: 'garage', at: (r) => beside(r?.car, 'wheel_rl', at(-1.2, 12.7, [-2.4, 0.6, 12.7]))},
      // One vehicle with one broken unit of each kind, the player before it.
      ...Object.keys(KINDS).map((id) => ({id: `forge_node_${id}`, label: `Сломанный узел: ${low(data.machines[id].name)}`, group: 'district', scenario: 'story_forge', stage: `node_${id}`, at: (r) => beside(r?.car, r?.part, at(8.5, 93, [8.5, 0.9, 90]))})),
    ],
  };
}
