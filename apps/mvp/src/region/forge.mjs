// The works «Север» on the page: the big bench (forge/bench.mjs) with its
// screen (forge/screen.mjs), and the debugger's starts of this part. What the
// acts mean and count is in the core: crates/cascade-core/src/mvp/region/forge.rs.
import './forge/sounds.mjs';
import {createBench} from './forge/bench.mjs';
import {createForgeScreen} from './forge/screen.mjs';
import {createRange} from './forge/range.mjs';
import {createRepair} from './forge/repair.mjs';

export function createForge(R) {
  const data = R.data.forge;
  if (!data || !R.places[data.place]) return {};
  const bench = createBench(R);
  createForgeScreen(R, bench);
  const range = createRange(R), repair = createRepair(R);
  const parts = [bench, range, repair].filter(Boolean);
  const first = (fn, ...a) => { for (const p of parts) { const v = p[fn]?.(...a); if (v) return v; } return null; };
  const at = (x, z, look) => ({place: data.place, x, z, look});
  return {
    bench, range, repair, data,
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
      {id: 'forge_range', label: 'Пристрелка со своим карабином', group: 'district', scenario: 'story_forge', stage: 'range', at: at(39.4, -58.2, [68.4, 1.4, -58.2])},
      {id: 'forge_stand', label: 'Стенд проверки', group: 'district', scenario: 'story_forge', stage: 'stand', at: at(56, -52.1, [56, 1.2, -53.6])},
    ],
  };
}
