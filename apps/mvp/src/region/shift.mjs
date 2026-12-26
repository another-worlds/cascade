// Work at machines (GAMEPLAY.md): the main pump at «Ледник» (pump.mjs) and the
// sorting line at «Перевал» (sorter.mjs). The page's side of the core's part
// `shift`; here are their keys in one order and the debugger's starts.
import {createPump} from './pump.mjs';
import {createSorter} from './sorter.mjs';
import {addMachineSounds} from './machine-sounds.mjs';
import {createCarry} from './carry.mjs';

export async function createShift(R) {
  addMachineSounds();
  const carry = createCarry(R), pump = createPump(R, carry);
  await R.pause?.();
  const sorter = createSorter(R, carry);
  const parts = [pump, sorter].filter(Boolean);
  const first = (fn, ...a) => { for (const p of parts) { const v = p[fn]?.(...a); if (v) return v; } return null; };

  // The debugger's starts (scenario `story_shift` of the core). `at` says
  // where the body stands: metres in the place's frame.
  const jumps = [
    {id: 'pump-filter', label: 'Насос: забит фильтр (история «Сухой кран»)', stage: 'pump_filter'},
    {id: 'pump-valve', label: 'Насос: застрял клапан', stage: 'pump_valve'},
    {id: 'pump-coupling', label: 'Насос: порвана муфта', stage: 'pump_coupling'},
  ].map((j) => ({...j, group: 'stories', scenario: 'story_shift', at: {place: 'icework', x: -32.2, z: -14.85, look: [-32.2, 1.5, -16.2]}}));
  jumps.push({id: 'pump-paid', label: 'Насос снова встал: платный ремонт с доски', group: 'district', scenario: 'story_shift', stage: 'pump_paid', at: {place: 'icework', terminal: 'ice_jobs'}});
  jumps.push(
    {id: 'sorter', label: 'Перевал: пост сортировки, смена взята', group: 'stories', scenario: 'story_shift', stage: 'sorter', at: {place: 'hub', x: 3.1, z: -29.7, look: [3.75, 1.45, -31.4]}},
    {id: 'sorter-work', label: 'Перевал: смена идёт', group: 'stories', scenario: 'story_shift', stage: 'sorter_work', at: {place: 'hub', x: 3.1, z: -29.7, look: [3.75, 1.45, -31.4]}},
    {id: 'sorter-done', label: 'Перевал: норма сделана, расчёт', group: 'stories', scenario: 'story_shift', stage: 'sorter_done', at: {place: 'hub', terminal: 'hub_jobs'}},
    {id: 'sorter-paid', label: 'Перевал: платная смена с доски', group: 'district', scenario: 'story_shift', stage: 'sorter_paid', at: {place: 'hub', terminal: 'hub_jobs'}},
    {id: 'sorter-prize', label: 'Перевал: посылка без ярлыка на столе возврата', group: 'stories', scenario: 'story_shift', stage: 'prize', at: {place: 'hub', x: -0.7, z: -27.8, look: [-1.0, 0.95, -29.1]}},
  );

  return {
    pump, sorter, carry, jumps,
    step(dt) {
      for (const p of parts) p.step?.(dt);
      // What the hands can do here is worth more than the word that one has arrived.
      const g = R.g;
      if (g.toast?.a.startsWith('На месте') && first('prompt')) g.toast = null;
    },
    animate(dt) { for (const p of parts) p.animate?.(dt); carry.animate(dt); },
    press: (code) => !!first('press', code),
    release(code) { for (const p of parts) p.release?.(code); },
    wheel: (d) => !!first('wheel', d),
    prompt: () => first('prompt'),
    voices(T, ear) { for (const p of parts) p.voices?.(T, ear); },
    fact(f) { if (f.kind === 'shift_lost') R.toast(`Уехало по ленте: ${(f.data?.name ?? 'вещь').toLowerCase()}`, 'привезут на стол возврата', 5); },
  };
}
