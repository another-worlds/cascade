// Кордон «Поворот»: a walled post of the garrison by the turn of the mine
// road: a gate, a watchtower, the barracks block (duty desk, armoury, bunks,
// mess, a holding cell), a shed for armoured cars, one bay.
import {Place, roundPath} from './kit.mjs';

export function build() {
  const G = 70;
  const P = new Place('garrison', 'Кордон «Поворот»', {flat: 160, radius: 156, spawn: [0, 0, 60]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});

  // ----- the wall 4.4 m high with the gate in its south side
  const W = 48, N = -52, S = 48, h = 4.4, t = 1.1;
  P.solid('fort', [-W, 0, S - t], [-7.6, h, S], {id: 'wall_s1', style: 'fort'});
  P.solid('fort', [7.6, 0, S - t], [W, h, S], {id: 'wall_s2', style: 'fort'});
  P.solid('fort', [-W, 0, N], [W, h, N + t], {id: 'wall_n', style: 'fort'});
  P.solid('fort', [-W, 0, N + t], [-W + t, h, S - t], {id: 'wall_w', style: 'fort'});
  P.solid('fort', [W - t, 0, N + t], [W, h, S - t], {id: 'wall_e', style: 'fort'});
  for (const x of [-8.6, 7.6]) P.solid('fort', [x, 0, S - 2], [x + 1, 6.4, S + 0.6], {id: `gate_post_${x < 0 ? 'l' : 'r'}`, style: 'gatepost'});
  P.solid('fort', [-8.6, 6.4, S - 1.6], [8.6, 7.4, S + 0.2], {id: 'gate_beam', style: 'gatebeam'});
  P.sign('КОРДОН', [0, 6.9, S + 0.25], 'S', 7, 0.8, {big: true});
  // Concrete blocks before the gate, off the lane.
  for (const [i, [x, z]] of [[-10, 58], [10, 58], [-10, 63], [10, 63]].entries()) P.solid('block', [x - 1.2, 0, z - 0.5], [x + 1.2, 1, z + 0.5], {id: `block_${i + 1}`, style: 'block'});

  // ----- the watchtower in the corner by the gate
  for (const [x, z] of [[-43, 37], [-37, 37], [-43, 43], [-37, 43]]) P.solid('column', [x - 0.3, 0, z - 0.3], [x + 0.3, 9, z + 0.3], {id: `tower_leg_${x}_${z}`, style: 'column'});
  P.solid('platform', [-44, 9, 36], [-36, 9.3, 44], {id: 'tower_deck', style: 'grate'});
  for (const [id, a, b] of [['n', [-44, 36], [-36, 36.15]], ['s', [-44, 43.85], [-36, 44]], ['w', [-44, 36.15], [-43.85, 43.85]], ['e', [-36.15, 36.15], [-36, 41]]]) P.solid('rail', [a[0], 9.3, a[1]], [b[0], 10.4, b[1]], {id: `tower_rail_${id}`, style: 'parapet'});
  P.solid('platform', [-44.4, 12, 35.6], [-35.6, 12.3, 44.4], {id: 'tower_roof', style: 'canopy'});
  P.spot('ladder', 'tower_ladder', [-35.6, 0, 42.4], {top: [-36.6, 9.3, 42.4], yaw: 90});
  P.deco('searchlight', {id: 'tower_light', pos: [-37, 10.6, 37], yaw: -140});

  // ----- the barracks block
  P.building('barracks', {box: [-44, -48, 20, -24], h: 5.2, style: 'garrison'}, {
    duty: {box: [-14, -35, 4, -25], h: 3.6, name: 'Дежурная часть'},
    armoury: {box: [4.6, -35, 19.2, -25], h: 3.6, name: 'Оружейная'},
    corridor: {box: [-43.2, -38, 19.2, -35.6], h: 3, name: 'Коридор'},
    mess: {box: [-32, -35, -14.6, -25], h: 3.6, name: 'Столовая'},
    cell: {box: [-43.2, -35, -32.6, -25], h: 3.2, name: 'Камера'},
    bunks: {box: [-43.2, -47.2, -14, -38.6], h: 3.4, name: 'Казарма'},
    stores: {box: [-13.4, -47.2, 19.2, -38.6], h: 3.4, name: 'Склад'},
  }, [
    P.porch('main_lock', {side: 'S', at: -2, c: -24, wall: 1, name: 'Кордон'}),
    P.door('duty_corridor', {side: 'N', at: -5, c: -35.6, wall: 0.6, w: 1.6}),
    P.door('armoury_door', {side: 'N', at: 12, c: -35.6, wall: 0.6, lock: 'garrison'}),
    P.door('mess_door', {side: 'N', at: -23, c: -35.6, wall: 0.6}),
    P.door('cell_door', {side: 'N', at: -38, c: -35.6, wall: 0.6, lock: 'cell'}),
    P.door('bunks_door', {side: 'N', at: -28, c: -38.6, wall: 0.6}),
    P.door('stores_door', {side: 'N', at: 3, c: -38.6, wall: 0.6}),
    P.gap(4, 1.05, -32, 4.6, 2.4, -28, 'window'),
    P.window('duty_window', {side: 'S', at: -10, c: -24, wall: 1, w: 4, y: 1.1, h: 1.4}),
    P.window('mess_window', {side: 'S', at: -23, c: -24, wall: 1, w: 8, y: 1.1, h: 1.4}),
  ]);
  P.terminal('garrison_jobs', 'jobs', [-10.6, 1.45, -34.7], 'S', 'Наряды кордона', {wall: true});
  P.terminal('garrison_law', 'law', [-13.7, 1.45, -29.6], 'E', 'Дежурный: штрафы', {wall: true});
  P.solid('counter', [-9, 0, -30.6], [-8.2, 1.05, -26.6], {id: 'duty_desk', style: 'counter'});
  P.npc('duty_officer', -10.2, -28.6, -90, 'tablet', 'дежурный', 'сержант Анна Рид');
  P.terminal('garrison_vend', 'vend', [3.7, 1.45, -26.3], 'W', 'Снаряжение', {wall: true});
  P.solid('counter', [4.05, 0.95, -31.9], [4.55, 1.05, -28.1], {id: 'armoury_counter', style: 'counter'});
  P.npc('armourer', 6, -30, 90, 'folded', 'оружейник', 'старшина Брок');
  P.shelf('armoury_shelf', 19.2, -30, 90, {w: 5, d: 0.6, name: 'Стойка', things: [['carbine', 0, -1.8], ['carbine', 0, -0.9], ['pistol', 0, 0.3], ['battery', 0, 1.1], ['battery', 0, 1.6]]});
  P.diner('garrison_diner1', -27, -30, {w: 1.7, d: 0.9, things: [['cup', 0.4, 0.1]]});
  P.diner('garrison_diner2', -20, -30, {w: 1.7, d: 0.9, things: [['ration', -0.3, 0.1]]});
  P.tap('garrison_tap', -14.6, -33, 90, {price: 1});
  P.npc('garrison_eater', -20.4, -30.79, 180, 'sit', 'боец', 'рядовой Чен', {seat: 'garrison_diner2_1'});
  for (let i = 0; i < 6; i++) P.bed(`garrison_bed_${i + 1}`, -41.6 + i * 4, -46, 0, {side: i % 2 ? -1 : 1});
  for (let i = 0; i < 4; i++) P.locker(`garrison_locker_${i + 1}`, -43.2, -41.8 + i * 0.72, -90, i ? {} : {owner: 'player'});
  P.npc('garrison_rest', -16.6, -42, 100, 'lean', 'капрал', 'капрал Нуари');
  P.bed('cell_bed', -42.4, -29, 0);
  P.zone('cell', 'cell_zone', [-43.2, 0, -35], [-32.6, 3.2, -25]);
  P.zone('restricted', 'armoury_zone', [4.6, 0, -35], [19.2, 3.6, -25], {org: 'garrison'});
  P.crates('garrison_store', -11, -46, 8, 2, 2, ['ammo', 'food', 'meds', 'parts'], {seed: 4});

  // ----- the shed of the armoured cars: open to the yard
  P.solid('canopy', [24, 5, -50.9], [46.9, 6, -26], {id: 'shed_roof', style: 'canopy'});
  for (const x of [24.4, 31.6, 38.8, 46.4]) P.solid('column', [x - 0.3, 0, -26.8], [x + 0.3, 5, -26.2], {id: `shed_c_${x}`, style: 'column'});
  for (let i = 0; i < 3; i++) P.park(`park_${i + 1}`, 28 + i * 7.2, -38, 180);

  P.charge('charge_1', 31.6, -44.6, 180); P.charge('charge_2', 38.8, -44.6, 180);

  // ----- one bay inside the wall
  const way = roundPath([[2.3, G], [2.3, 40], [38, 14], [38, -14], [12, -14], [12, 8]]), out = roundPath([[12, 8], [12, 24], [-2.3, 40], [-2.3, G]]);
  P.dock('dock_1', 12, 8, way, out);
  P.solid('console', [15, 0, 7.6], [15.5, 1.1, 8.4], {id: 'loader_1_post', style: 'post', yaw: 90});
  P.spot('loader', 'loader_1', [14.95, 0, 8], {dock: 'dock_1', yaw: 90, panel: [14.95, 1.05, 8], drop: [15.6, 0, 2], tail: [12, 1.2, 3.4]});
  P.crates('garrison_yard', 18, 0, 2, 5, 2, ['ammo', 'food', 'water'], {seed: 12});
  P.pad('garrison_pad', [-26, 0, 6], [22, 30], 'Площадка кордона', {number: '1', open: true});

  // ----- the guards' posts
  P.guard('guard_gate_1', -5.9, 50.4, 180, 'Пост ворот', {suit: true});
  P.guard('guard_gate_2', 5.9, 44, 150, 'Пост ворот', {suit: true});
  P.guard('guard_door', -5.4, -19.4, 180, 'Пост у входа', {suit: true});
  P.guard('guard_yard', 20, 26, 120, 'Обход двора', {pose: 'walk', suit: true});
  P.npc('garrison_mechanic', 32, -32.4, 0, 'work', 'техник', 'Йорг Вайс', {suit: true});
  for (const [x, z] of [[42, 42], [-44, -18], [43, -20]]) P.mast(`mast_${x}_${z}`, x, z, 12);
  return P;
}
