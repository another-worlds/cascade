// Рудник «Рудный-7»: the outpost of mvp-places.json with the raiders in it.
// Only lists are added here, all of them east of its machine, away from the
// fight: the end of the ore road, two bays for ore trucks, a stock of ore, an
// outcrop to mine by hand, a paved walk from the road to the yard's gate.
//
// The road comes in from the east, between the field of solar panels (drawn by
// models/make_rudny.py, z < -18) and the outcrop. Trucks keep to the right and
// never cross each other's way: west along the road, south beside the works,
// round behind the bays, up through a bay with the nose north, out to the east.
//
// The whole of it lies on the floor of a small crater (Alex: the outpost's
// ground is too vast): 120 m from the middle its wall begins, the quarry is
// cut into the foot of that wall, the road comes through a pass.
import {Place, roundPath} from './kit.mjs';

/** The end of the road, the lane beside the works, the depth of the turn; after it 16 m straight, or a truck stands askew in its bay. */
const G = [86, 37], LANE = 49, DEEP = 92.5, DOCK = 66;
/** The flat floor of the crater, and its wall; the pass lies along the ore road (`r5` of mvp-region.json). */
const FLOOR = 120, WALL = {height: 15, crest: 166, fall: 44, pass: 17, ways: [[[86, 37], [129, 41], [150, 40], [171, 33], [210, 13], [248, -12], [300, -50]]]};

export function build() {
  const P = new Place('outpost', 'Рудник «Рудный-7»', {radius: 112, walkable: FLOOR - 4});
  P.extra = (base) => ({radius: FLOOR + 6, flatten: {...base.flatten, radius: FLOOR, blend: 190, rim: WALL}});
  P.spot('gate', 'gate', [G[0], 0, G[1]], {yaw: -90});
  P.pave([45.5, 32.5, 87, 41.5], [45.5, 41.5, 73, 97], [34.5, 67, 45.5, 97], [73, 41.5, 84, 56], [61, 20.5, 76.4, 32.5]);
  // On foot from the road and the cars to the gate of the yard: past the corner of the works, along the wall.
  P.pave([37, 32.5, 45.5, 39.9], [12.6, 36.5, 37, 39.9]);
  P.mast('mast_walk_1', 41.6, 33.6, 6.6, 1);
  // Who walks must get to the yard's gate, into the yard and to the pad.
  P.reach = [[1.1, 0, 41], [0, 0, 30], [0, 0, 52]];
  for (const [i, x] of [LANE + 10.5, LANE + 21].entries()) {
    // The near bay needs a wider turn: first aside, under the works.
    const u = i ? LANE : LANE - 10.5, aside = i ? [] : [[LANE, 67], [u, 75.8]];
    const way = [...roundPath([[G[0], G[1] - 2], [LANE, G[1] - 2], ...aside, [u, DEEP - 10.5]]), ...roundPath([[u, DEEP - 10.5], [u, DEEP], [x, DEEP], [x, DOCK]], 10.5).slice(1)];
    const out = roundPath([[x, DOCK], [x, G[1] + 2], [G[0], G[1] + 2]]);
    P.dock(`dock_${i + 1}`, x, DOCK, way, out);
    P.solid('console', [x - 3.5, 0, DOCK - 0.4], [x - 3, 1.1, DOCK + 0.4], {id: `loader_${i + 1}_post`, style: 'post', yaw: -90});
    P.spot('loader', `loader_${i + 1}`, [x - 2.95, 0, DOCK], {dock: `dock_${i + 1}`, yaw: -90, panel: [x - 2.95, 1.05, DOCK], drop: [x - 3.4, 0, DOCK + 5], tail: [x, 1.2, DOCK + 4.6]});
    // The number of the bay, on the loader's column (src/region/net/arms.mjs draws it there): for who drives in and who walks from the road.
    for (const [z, side] of [[DOCK + 3.24, 'S'], [DOCK + 2.76, 'N']]) P.sign(`${i + 1}`, [x - 2.95, 3.05, z], side, 0.95, 0.95);
  }
  P.crates('ore_stock', 52.9, 47.6, 2, 7, 2, ['ore_fe', 'ore_ti', 'ore_cu'], {seed: 21});
  // The scales of the quarry, between the outcrop and the road.
  P.solid('hopper', [77, 0, 47.5], [80.6, 1.1, 49.9], {id: 'ore_hopper', style: 'hopper'});
  P.spot('intake', 'ore_intake', [78.8, 1.1, 49.9], {goods: ['ore_fe', 'ore_ti', 'ore_cu'], yaw: 180, name: 'Приём руды'});
  // The outcrop: rock over a vein, at the foot of the crater's wall.
  for (const [i, [x0, x1, z0, z1, h]] of [[78, 93, 58, 94, 5.5], [84, 106, 50, 94, 9], [76, 86, 90, 100, 3.4]].entries()) P.solid('rock', [x0, 0, z0], [x1, h, z1], {id: `outcrop_${i + 1}`, style: 'rock', seed: 40 + i});
  [['ore_fe', 64], ['ore_fe', 69.5], ['ore_ti', 75], ['ore_ti', 80.5], ['ore_cu', 86]].forEach(([good, z], i) => P.spot('face', `face_${i + 1}`, [78, 1.35, z], {normal: [-1, 0, 0], good, size: [2.4, 1.8]}));
  // More of the wall's rock comes through the ground at its foot, so that the crater has a shape from the yard.
  for (const [i, [x0, x1, z0, z1, h]] of [[84, 101, -66, -47, 5], [-22, 8, -116, -100, 6.5], [-100, -84, -72, -50, 4.4], [-119, -101, 2, 32, 7], [-96, -80, 66, 88, 5], [36, 60, 104, 119, 4.6]].entries()) P.solid('rock', [x0, 0, z0], [x1, h, z1], {id: `foot_${i + 1}`, style: 'rock', seed: 60 + i});
  P.park('park_1', 66, 26.5, 180); P.park('park_2', 71.4, 26.5, 180);
  P.mast('mast_ore', 54.2, 79, 11); P.mast('mast_road', 82.4, 46.6, 11); P.mast('mast_cars', 77.6, 30.6, 9);
  // For whoever comes by road, and for whoever comes from the pad.
  P.deco('waysign', {pos: [90, 0, 28.6], yaw: -90, k: 1.8, lines: ['РУДНЫЙ-7', '← Доки 1–2, карьер', '↑ Ворота рудника']});
  P.solid('waysign', [89.8, 0, 25.4], [90.2, 5, 31.8], {id: 'waysign_1', style: 'waysign', hidden: true});
  P.sign('Карьер и доки →', [29, 2.5, 36.5], 'S', 6, 0.7);
  P.sign('← Ворота рудника', [36.72, 3.3, 28.6], 'E', 10, 1.35);
  return P;
}
