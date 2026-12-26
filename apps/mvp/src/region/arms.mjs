// Weapons of the hands beyond the carbine and the pistol (GAMEPLAY.md): the
// shotgun, the submachine gun and the rifle in the hands (arms/held.mjs), what
// is thrown (arms/throws.mjs), the racks and the desk where weapons are
// bought and sold (arms/racks.mjs, desk.mjs), their voices (arms/sounds.mjs).
// What everything means is in the core: crates/cascade-core/src/mvp/region/arms.
import './arms/sounds.mjs';
import {dressLong} from './arms/shapes.mjs';
import {createHeld} from './arms/held.mjs';
import {createThrows} from './arms/throws.mjs';
import {createRacks} from './arms/racks.mjs';
import {createDesk} from './arms/desk.mjs';
import {mad} from '../game/math.mjs';

export function createArms(R) {
  if (!R.data.arms || !R.data.forge) return {};
  dressLong(R.data.forge);
  createDesk(R);
  if (!R.W?.fight?.bolt || !R.hands) return {};
  const held = createHeld(R), throws = createThrows(R), racks = createRacks(R), parts = [throws, held, racks], {g} = R;
  const first = (fn, ...a) => { for (const p of parts) { const v = p[fn]?.(...a); if (v) return v; } return null; };
  const at = (place, x, z, look) => ({place, x, z, look});
  // The weapon of the fallen that lies under the dot: what is left in it.
  R.hands.addFocus((eye, out) => {
    const c = R.st.arms?.cells; if (!c) return;
    for (const o of out) {
      if (o.kind !== 'thing' || o.lines || !o.e || c[o.e.id] == null || o.e.where !== 'world') continue;
      const d = o.e.data, w = R.data.forge.weapons[d.kind]; if (!w) continue;
      const own = d.owner && d.owner !== 'player' && !d.stolen;
      o.lines = () => { const n = R.st.arms?.cells?.[d.id] ?? 0, q = d.quality ?? null, odd = R.gunkit?.word?.(d); return [`${d.name}${odd ? ` · ${odd}` : ''}${q ? ` · качество ${Math.round(q)}` : ''} · в ячейке ${n}${own ? ' · чужое' : ''}`, own ? 'E — взять (это кража)' : 'E — взять']; };
    }
  });
  return {
    held, throws, racks,
    get zoom() { return held.zoom; },
    /** What the glass of the sight says now: {name, dist, v}, or null. */
    get seen() { return held.seen; },
    /** Both hands are busy with a weapon or a throw: the wristband's arm waits. */
    get armed() { return held.armed || throws.busy; },
    step(dt) { for (const p of parts) p.step?.(dt); },
    draw(eye, q, dt) { for (const p of parts) p.draw?.(eye, q, dt); },
    press: (code) => !!first('press', code),
    release(code) { for (const p of parts) p.release?.(code); },
    prompt: () => first('prompt'),
    fact(f) {
      if (f.kind === 'arms_hot' && held.S.id) R.sfx('armHot', {gain: 0.6});
      if (f.kind === 'arms_dropped' && f.data?.at) R.sfx('armTok', {gain: 0.25, at: mad(f.data.at, [0, 0, 0], 0)});
      for (const p of parts) p.fact?.(f);
    },
    voices(T, ear) { for (const p of parts) p.voices?.(T, ear); void g; },
    jumps: [
      {id: 'arms_bench', label: 'Верстак: дробовик, пистолет-пулемёт, винтовка', group: 'district', scenario: 'arms', stage: 'bench', at: {place: 'works', terminal: 'works_forge'}},
      {id: 'arms_range', label: 'Стрельбище: пистолет-пулемёт в руках, дробовик за спиной', group: 'district', scenario: 'arms', stage: 'range', at: at('works', 39.4, -58.2, [68.4, 1.4, -58.2])},
      {id: 'arms_lane', label: 'Открытое стрельбище: винтовка, щиты 50, 100, 150 м', group: 'district', scenario: 'arms', stage: 'lane', at: at('works', -9.9, -71, [140.6, 1.9, -71])},
      {id: 'arms_armoury', label: 'Оружейная «Кордона»: стойка и терминал', group: 'district', scenario: 'arms', stage: 'armoury', at: at('garrison', 17.2, -30.4, [19.2, 1.5, -30.4])},
      {id: 'arms_market', label: 'Чёрный рынок «Ржавой»: стойка с оружием', group: 'district', scenario: 'arms', stage: 'market', at: at('raiders', -20.8, -32.9, [-20.8, 1.5, -30.8])},
      {id: 'arms_sell', label: 'Скупка «Севера»: продать своё оружие', group: 'district', scenario: 'arms', stage: 'sell', at: {place: 'works', terminal: 'works_arms'}},
      {id: 'arms_throw', label: 'Гранаты на стрельбище: 3 — дым, 4 и 6 — осколочная, 5 — вспышка', group: 'district', scenario: 'arms', stage: 'throw', at: at('works', -9.9, -71, [6, 0.6, -71])},
      {id: 'arms_raid', label: 'Налёт на дороге: дым и гранаты на поясе (3–6)', group: 'district', scenario: 'arms', stage: 'raid', at: (r) => R.squads.jumps.find((j) => j.id === 'raid-now').at(r)},
    ],
  };
}
