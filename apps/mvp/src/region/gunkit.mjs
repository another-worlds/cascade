// Weapons that fold, weapons in parts and the portable micro-bench (ADR 0091,
// GAMEPLAY.md). What a weapon is, how long it is and whether it fires is in the
// core: crates/cascade-core/src/mvp/region/gunkit.rs.
//   gunkit/shapes.mjs  a weapon as it is now: whole, folded, what is left of it
//   gunkit/things.mjs  the case and all of that as things of the world
//   gunkit/fold.mjs    folding and unfolding in the hands
//   gunkit/bench.mjs   the case where it stands: clamps, units, the test
//   gunkit/ways.mjs    how each unit goes to its place
//   gunkit/screen.mjs  the screen in the lid
//   gunkit/knee.mjs    down on one knee to it
//   gunkit/sounds.mjs  its sounds
// For the other parts: `R.gunkit.odd(held)` — is the weapon in the hand not
// ready (folded, moving in its joints, in parts), `R.gunkit.ready(id)` — it has
// just been unfolded and is up already, `R.gunkit.word(thing)` — «сложен», «в
// разборе», `R.gunkit.bench.next()` — what the bench asks for now.
import './gunkit/sounds.mjs';
import {useThings} from './gunkit/things.mjs';
import {createFold, CARBINE_HIP} from './gunkit/fold.mjs';
import {createBench} from './gunkit/bench.mjs';

export function createGunkit(R) {
  if (!R.data.gunkit || !R.data.forge || !R.hands) return {};
  useThings(R);
  const fold = createFold(R), bench = createBench(R), parts = [fold, bench];
  const first = (fn, ...a) => { for (const p of parts) { const v = p[fn]?.(...a); if (v) return v; } return null; };
  const lane = {place: 'works', x: -9.9, z: -71, look: [140.6, 1.9, -71]};
  return {
    fold, bench,
    /** Where a weapon is kept at the hip: [place, turn] or null (arms/held.mjs, work/fight.mjs). */
    hip: (kind) => (kind === 'carbine' ? CARBINE_HIP : R.arms?.held?.hip?.(kind) ?? null),
    /** The hands fold or unfold a weapon now: they do not go down before a screen. */
    get busy() { return !!fold.A.id; },
    odd: (h) => { if (!h) return false; if (fold.turning(h.id)) return true; const L = fold.look(h.data); return !!L && (L.folded || L.apart); },
    ready: (id) => fold.ready(id),
    /** «сложен», «в разборе» or nothing: what a line about a weapon adds (hands.mjs). */
    word: (d) => { const L = fold.look(d); return !L ? '' : L.folded ? 'сложен' : L.apart ? 'в разборе' : ''; },
    step(dt) { for (const p of parts) p.step(dt); },
    draw(eye, q, dt) { for (const p of parts) p.draw(eye, q, dt); },
    press: (code) => !!first('press', code),
    prompt: () => first('prompt'),
    voices(T, ear) { bench.voices(T, ear); },
    jumps: [
      {id: 'gunkit', label: 'Микроверстак в рюкзаке, винтовка в руке: I — достать, F — разложить', group: 'district', scenario: 'gunkit', stage: 'start', at: lane, after: () => R.refresh()},
      {id: 'gunkit_open', label: 'Микроверстак разложен, винтовка в зажимах', group: 'district', scenario: 'gunkit', stage: 'open', at: lane, after: () => R.refresh()},
      {id: 'gunkit_fold', label: 'Складное оружие: «Оса» в руке, F — сложить', group: 'district', scenario: 'gunkit', stage: 'fold', at: lane, after: () => R.refresh()},
    ],
  };
}
