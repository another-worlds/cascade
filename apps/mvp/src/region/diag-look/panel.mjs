// The diagnostic panel (docs/tasks/2026-12-24-cooler-and-kit-parts.md): the one
// thing that is the same in every machine, and it is seen only under a cover.
// Its petrol colour is the band of the diagnostic case: what belongs together
// is found at a glance. Yellow and blue are two thin rings, not two discs.
import {slab, plateOf, heads} from '../nodes/common.mjs';
import {L, words} from './paint.mjs';

/** Zero in the middle of the plate, on the floor under it; the face is at z 0.026, a probe goes in at z 0.030. */
export function diag_panel(k) {
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.z([[0, 0], [0.0058, 0], [0.0058, 0.0175], [0, 0.0175]], L.cast, 0, [s * 0.0325, t * 0.0565], 12);
  slab(k, plateOf(0.082, 0.13, 0.011), 0.016, 0.026, L.petrol, 0.002); slab(k, plateOf(0.070, 0.098, 0.007, 0, -0.003), 0.0250, 0.0264, L.ink, 0.0004);
  heads(k, [[-0.0325, 0.0565], [0.0325, 0.0565], [-0.0325, -0.0565], [0.0325, -0.0565]], 0.0252, 0.0036);
  for (const [y, letter, ring, ink] of [[0.025, 'А', 'yellow', '#f2c230'], [-0.031, 'Б', 'sky', '#6fb4ee']]) {
    const at = [-0.015, y];
    k.z([[0.0062, 0], [0.0088, 0], [0.0088, 0.0034], [0.0070, 0.0034], [0.0062, 0.0026], [0.0062, 0]], L.steel, 0.026, at, 22); k.z([[0, 0], [0.0063, 0], [0.0063, 0.0006], [0, 0.0006]], L.bore, 0.0262, at, 18); k.z([[0, 0], [0.0030, 0], [0.0030, 0.0012], [0, 0.0012]], L.brass, 0.0264, at, 12);
    k.z([[0.0088, 0], [0.0110, 0], [0.0110, 0.0034], [0.0104, 0.0040], [0.0088, 0.0040]], L[ring], 0.026, at, 26);
    k.mark(words(letter, 0.022, 0.022, '#1d2226', ink, {size: 84, weight: 800}), 0.022, 0.022, [0.017, y, 0.0267]);
  }
}
