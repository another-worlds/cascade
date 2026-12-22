// «Ретранслятор»: a lattice mast 40 m high on a slope off the roads, a deck
// with the service cabinet at its foot.
import {Place} from './kit.mjs';

export function build() {
  const P = new Place('relay', 'Ретранслятор', {flat: 40, radius: 38, blend: 90, spawn: [0, 0, 22], entry: [[0, 0, 30]]});
  P.solid('platform', [-6, 0, -6], [6, 0.3, 6], {id: 'deck', style: 'deck'});
  for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) P.solid('column', [x - 0.35, 0.3, z - 0.35], [x + 0.35, 4, z + 0.35], {id: `leg_${x}_${z}`, style: 'column', hidden: true});
  P.solid('mast', [-1, 4, -1], [1, 40, 1], {id: 'mast', style: 'lattice', hidden: true});
  P.deco('lattice', {id: 'relay_mast', x: 0, z: 0, y: 0.3, h: 40, w0: 5.2, w1: 1.2, dishes: [[12, 160, 1.6], [18, 40, 1.2], [26, 200, 2.2], [32, -60, 1.4]]});
  P.solid('cabinet', [-0.8, 0.3, -1.6], [0.8, 2.3, -0.8], {id: 'relay_cabinet', style: 'cabinet'});
  P.spot('hatch', 'relay_box', [0, 1.5, -0.8], {normal: [0, 0, 1], size: [1, 1.2], tool: 'tester', name: 'Щит ретранслятора', yaw: 180});
  // A rail round the deck, open to the south.
  for (const [id, a, b] of [['n', [-6, -6], [6, -5.9]], ['w', [-6, -5.9], [-5.9, 6]], ['e', [5.9, -5.9], [6, 6]], ['s1', [-5.9, 5.9], [-1.6, 6]], ['s2', [1.6, 5.9], [5.9, 6]]]) P.solid('rail', [a[0], 0.3, a[1]], [b[0], 1.4, b[1]], {id: `rail_${id}`, style: 'rail'});
  P.solid('stairs', [-1.5, 0, 6], [1.5, 0.15, 6.5], {id: 'step', style: 'step'});
  P.park('park_1', 14, 14, 180, {for: 'rover'});
  P.mast('mast_deck', -8, 8, 6, 1);
  return P;
}
