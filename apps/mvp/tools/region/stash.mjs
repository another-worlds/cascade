// Схрон «Ржавых»: an old survey adit between two rocks, off every road. A
// lock, one room with a desk that reads the register, a cot, a rack with a
// suit; a canopy where a rover stands out of sight. The fugitive's note in
// the old working of «Тишина» leads here.
import {Place} from './kit.mjs';

export function build() {
  const P = new Place('stash', 'Схрон «Ржавых»', {flat: 44, radius: 42, blend: 90, spawn: [0, 0, 24], entry: [[0, 0, 34]]});
  // ----- the rocks: a horseshoe open to the south
  for (const [i, [x0, x1, z0, z1, h]] of [
    [-27, -11, -24, 2, 9], [-14, 14, -36, -21, 12], [11, 27, -25, -6, 8], [-30, -21, 2, 14, 5], [22, 31, -6, 6, 4],
  ].entries()) P.solid('rock', [x0, 0, z0], [x1, h, z1], {id: `rock_${i + 1}`, style: 'pr_rock', seed: 140 + i});
  // ----- the hut that closes the adit's mouth
  P.building('stash_hut', {box: [-10.4, -20.6, 10.4, -8], h: 4.2, style: 'pr_hull', tint: 'rust'}, {
    stash_room: {box: [-9.6, -19.8, 3.4, -8.8], h: 3, name: 'Схрон'},
    stash_store: {box: [4, -19.8, 9.6, -8.8], h: 3, name: 'Кладовая'},
  }, [
    P.porch('stash_lock', {side: 'S', at: -2, c: -8, wall: 0.8, name: 'Схрон'}),
    P.window('stash_window', {side: 'S', at: -7.2, c: -8, wall: 0.8, w: 2.6, y: 1.2, h: 1.1}),
    P.door('store_door', {side: 'E', at: -14.4, c: 4, wall: 0.6}),
  ]);
  P.terminal('stash_registry', 'registry', [-6.2, 1.45, -19.5], 'S', 'Реестр Гарнизона', {wall: true});
  P.table('stash_box', -2.6, -19.2, [1.6, 0.8], {h: 0.8, style: 'steel', name: 'Ящик «Ржавых»', things: [['chip', -0.35, 0.05], ['canteen', 0.35, 0, {ml: 1500}]]});
  P.spot('hatch', 'stash_suit', [3.4, 1.3, -17.4], {normal: [-1, 0, 0], size: [0.9, 1.9], yaw: 90, name: 'Скафандр'});
  P.bed('stash_bed', -8.9, -10.6, 0, {});
  P.diner('stash_table', -1.4, -14.6, {n: 2, things: [['cup', 0.3, 0.1], ['ration', -0.3, 0]]});
  P.tap('stash_tap', -9.6, -15.4, -90, {price: 0});
  P.npc('stash_keeper', 1.8, -11.4, 130, 'lean', 'связная', 'Сова');
  P.shelf('stash_shelf', 9.6, -16, 90, {w: 3, d: 0.5, name: 'Полка', things: [['air', 0, -0.9], ['air', 0, -0.6], ['medpen', 0, 0], ['battery', 0, 0.6]]});
  P.crates('stash_crates', 5, -11.6, 2, 2, 2, ['water', 'food', 'parts'], {seed: 31});
  // ----- the canopy for a rover, beside the hut
  for (const x of [13.4, 21.4]) for (const z of [-3.6, 4.4]) P.solid('column', [x - 0.15, 0, z - 0.15], [x + 0.15, 3.9, z + 0.15], {id: `pole_${x}_${z}`, style: 'column'});
  P.solid('canopy', [12.6, 3.9, -4.4], [22.2, 4.1, 5.2], {id: 'stash_awning', style: 'pr_awning'});
  // Whoever drives here goes round the rocks and in from the south.
  P.park('park_1', 17.4, 0.4, 180, {for: 'rover', path: [[47, -34], [45, 8], [31, 27], [17.4, 19], [17.4, 0.6]]});
  P.charge('stash_charge', 14.4, -4.6, 180);
  P.solid('heater', [-4.4, 0, 2.6], [-3.4, 1.1, 3.6], {id: 'stash_heater', style: 'pr_heater'});
  P.mast('stash_mast', 9, 3, 5, 1);
  return P;
}
