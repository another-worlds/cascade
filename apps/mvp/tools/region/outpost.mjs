// Рудник «Фотон-7»: the outpost of mvp-places.json with the raiders in it.
// Only lists are added here, all of them south-east of its apron, away from
// the fight: two bays for ore trucks, a stock of ore, an outcrop to mine by
// hand. The trucks go round clockwise: down the east side, up through a bay.
import {Place, roundPath} from './kit.mjs';

export function build() {
  const P = new Place('outpost', 'Рудник «Фотон-7»', {radius: 118, walkable: 160});
  P.spot('gate', 'gate', [44, 0, 34], {yaw: 180});
  P.pave([30, 36.5, 76, 101], [38, 33, 51, 43.5]);
  for (const [i, x] of [34, 44].entries()) {
    const way = roundPath([[46.3, 34], [46.3, 44], [70, 65], [70, 97], [x, 97], [x, 72]]);
    const out = i ? roundPath([[x, 72], [x, 50], [41.7, 34]]) : roundPath([[x, 72], [x, 57], [41.7, 45], [41.7, 34]]);
    P.dock(`dock_${i + 1}`, x, 72, way, out);
    P.solid('console', [x + 3, 0, 71.6], [x + 3.5, 1.1, 72.4], {id: `loader_${i + 1}_post`, style: 'post', yaw: 90});
    P.spot('loader', `loader_${i + 1}`, [x + 2.95, 0, 72], {dock: `dock_${i + 1}`, yaw: 90, panel: [x + 2.95, 1.05, 72], drop: [x + 3.4, 0, 77], tail: [x, 1.2, 76.6]});
    P.deco('stripe', {min: [x - 2.4, 65], max: [x - 2.2, 79]});
    P.deco('stripe', {min: [x + 2.2, 65], max: [x + 2.4, 79]});
  }
  P.crates('ore_stock', 53, 68, 5, 6, 2, ['ore_fe', 'ore_ti', 'ore_cu'], {seed: 21});
  P.solid('hopper', [55, 0, 80], [58.6, 1.1, 82.4], {id: 'ore_hopper', style: 'hopper'});
  P.spot('intake', 'ore_intake', [56.8, 1.1, 82.4], {goods: ['ore_fe', 'ore_ti', 'ore_cu'], yaw: 180, name: 'Приём руды'});
  // The outcrop: rock over a vein.
  for (const [i, [x0, x1, z0, z1, h]] of [[84, 99, 58, 94, 5.5], [90, 108, 52, 98, 9], [82, 92, 90, 100, 3.4]].entries()) P.solid('rock', [x0, 0, z0], [x1, h, z1], {id: `outcrop_${i + 1}`, style: 'rock', seed: 40 + i});
  [['ore_fe', 64], ['ore_fe', 69.5], ['ore_ti', 75], ['ore_ti', 80.5], ['ore_cu', 86]].forEach(([good, z], i) => P.spot('face', `face_${i + 1}`, [84, 1.35, z], {normal: [-1, 0, 0], good, size: [2.4, 1.8]}));
  P.park('park_1', 60, 43, 180); P.park('park_2', 65.4, 43, 180);
  P.mast('mast_ore', 62, 86, 11);
  return P;
}
