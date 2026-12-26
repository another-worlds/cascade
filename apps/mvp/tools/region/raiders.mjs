// Стоянка «Ржавая»: a hidden camp between rocks: the hull of an old hauler
// lies here and is lived in, painted canopies stand between its ribs. A black
// market, a hacker's desk, bunks, one bay.
import {Place} from './kit.mjs';

export function build() {
  const G = 49.5;
  const P = new Place('raiders', 'Стоянка «Ржавая»', {flat: 120, radius: 116, spawn: [0, 0, 38]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});

  // ----- rocks round the camp: the way in is between two of them
  for (const [i, [x0, x1, z0, z1, h]] of [
    [-74, -52, -40, 30, 14], [-60, -20, -70, -52, 16], [-24, 40, -76, -58, 11], [36, 74, -70, -44, 15], [66, 84, -46, 20, 12],
    [-46, -24, 34, 48, 9], [58, 78, 24, 44, 10],
  ].entries()) P.solid('rock', [x0, 0, z0], [x1, h, z1], {id: `rock_${i + 1}`, style: 'rock', seed: 70 + i});

  // ----- the hull: a long body on its belly, two rooms
  P.building('hull', {box: [-44, -44, -8, -30], h: 6.4, style: 'hull', tint: 'rust'}, {
    den: {box: [-43.2, -43.2, -27, -30.8], h: 3.4, name: 'Кубрик'},
    market_room: {box: [-26.4, -43.2, -8.8, -30.8], h: 3.4, name: 'Трюм'},
  }, [
    P.porch('main_lock', {side: 'S', at: -17, c: -30, wall: 0.8, name: 'Трюм'}),
    P.door('den_door', {side: 'W', at: -37, c: -27, wall: 0.6}),
    P.window('den_window', {side: 'S', at: -35, c: -30, wall: 0.8, w: 3, y: 1.3, h: 1.1}),
  ]);
  P.terminal('raiders_market', 'market', [-22.6, 1.45, -42.9], 'S', 'Чёрный рынок', {wall: true});
  P.terminal('raiders_jobs', 'jobs', [-13, 1.45, -42.9], 'S', 'Дела', {wall: true});
  P.terminal('raiders_registry', 'registry', [-9.1, 1.45, -37.4], 'W', 'Реестр: взлом', {wall: true});
  P.npc('raiders_fence', -20.6, -41.9, 160, 'folded', 'барыга', 'Мадам Зейн');
  P.npc('raiders_hacker', -10.2, -35.4, -60, 'tablet', 'хакерша', 'Искра');
  P.solid('counter', [-24.6, 0, -39.8], [-19, 1.02, -39.1], {id: 'fence_counter', style: 'counter'});
  // The rack of the black market (region/arms/shop.rs hangs it, src/region/arms/rack.mjs draws it) and its desk.
  P.solid('shelf', [-23.0, 0, -31.34], [-18.6, 0.96, -30.8], {id: 'raiders_rack_box', style: 'shelf', hidden: true});
  P.spot('rack', 'raiders_rack', [-20.8, 1.4, -31.1], {yaw: 0, name: 'Товар'});
  P.terminal('raiders_arms', 'arms', [-26.1, 1.45, -34.9], 'E', 'Оружие: купить, сдать', {wall: true});
  P.diner('raiders_diner', -34, -36, {w: 1.8, d: 0.9, things: [['cup', 0.3, 0.1], ['bottle', -0.4, 0], ['ration', 0, -0.2]]});
  P.npc('raiders_player', -34.4, -36.79, 180, 'sit', 'стрелок', 'Косой Пит', {seat: 'raiders_diner_1'});
  for (let i = 0; i < 4; i++) P.bed(`raiders_bed_${i + 1}`, -41.6 + i * 3.4, -42, 0, {side: i % 2 ? -1 : 1});
  P.tap('raiders_tap', -43.2, -33, -90, {price: 2});
  P.locker('raiders_locker_1', -29.2, -30.8, 0, {owner: 'player'}); P.locker('raiders_locker_2', -28.4, -30.8, 0);
  // What fills the hold: a stolen engine on a hoist, a map table, a sofa round a
  // cable drum, a stack under a net; the den: a kitchen, a sofa, a cabinet of arms.
  P.solid('engine', [-16.2, 0, -37.7], [-14.6, 2.0, -36.5], {id: 'hold_engine', style: 'engine'});
  P.solid('table', [-20.6, 0, -35.3], [-18.8, 0.86, -34.1], {id: 'hold_map', style: 'maptable'});
  P.solid('sofa', [-25.9, 0, -31.9], [-23.5, 0.84, -31.0], {id: 'hold_sofa', style: 'sofa'});
  P.solid('table', [-25.1, 0, -33.2], [-24.3, 0.46, -32.6], {id: 'hold_drum', style: 'drum'});
  P.solid('crate', [-12.7, 0, -32.7], [-9.2, 2.1, -31.0], {id: 'hold_stack', style: 'stack'});
  P.solid('counter', [-43.2, 0, -40.0], [-42.55, 0.92, -36.9], {id: 'den_kitchen', style: 'kitchen'});
  P.solid('sofa', [-41.6, 0, -31.9], [-39.0, 0.84, -31.0], {id: 'den_sofa', style: 'sofa'});
  P.solid('cabinet', [-27.6, 0, -34.7], [-27.0, 2.0, -32.6], {id: 'den_arms', style: 'cabinet'});
  P.solid('bike', [-31.75, 0, -39.15], [-29.35, 1.15, -38.25], {id: 'den_bike', style: 'bike'});
  P.solid('bag', [-28.75, 0.5, -41.35], [-28.25, 1.9, -40.85], {id: 'den_bag', style: 'bag'});

  // ----- ribs of the hauler and the canopies between them
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) P.solid('rib', [2 + i * 7 - 0.4, 0, -38 + s * 7 - 0.5], [2 + i * 7 + 0.4, 7.5, -38 + s * 7 + 0.5], {id: `rib_${i + 1}_${s < 0 ? 'a' : 'b'}`, style: 'rib', side: s});
  P.solid('canopy', [0.5, 5.2, -44], [31.5, 5.6, -32], {id: 'awning', style: 'awning'});
  P.park('park_1', 9, -38, 180); P.park('park_2', 16, -38, 180);
  P.table('raiders_bench', 25.4, -41.6, [3.6, 1], {h: 0.9, style: 'steel', name: 'Мастерская', things: [['wrench', -1, 0], ['part', 0, 0.1], ['part', 0.5, -0.1], ['tester', 1.2, 0]]});
  P.npc('raiders_mechanic', 25.4, -40.4, 0, 'work', 'механик', 'Гайка', {suit: true});
  for (const [i, [x, z, yaw]] of [[-4, -14, 0], [-1.6, -11.6, 90], [-6.4, -11.6, -90]].entries()) P.seat(`raiders_fire_${i + 1}`, x, z, yaw + 180, {style: 'crateseat', h: 0.42});
  P.solid('heater', [-4.5, 0, -11.9], [-3.5, 1.1, -10.9], {id: 'heater', style: 'heater'});

  // ----- one bay, the loot beside it
  P.yard({G, east: 52, top: -18, bays: [[24, 4]], first: 8, splay: 26, run: 14, last: 9});
  P.solid('console', [27, 0, 3.6], [27.5, 1.1, 4.4], {id: 'loader_1_post', style: 'post', yaw: 90});
  P.spot('loader', 'loader_1', [26.95, 0, 4], {dock: 'dock_1', yaw: 90, panel: [26.95, 1.05, 4], drop: [27.6, 0, -2], tail: [24, 1.2, -0.6]});
  P.crates('loot', 30, -4, 2, 5, 2, ['water', 'food', 'modules', 'ammo', 'metal'], {seed: 8});

  // ----- the guards' posts
  P.guard('raiders_guard_1', 8.2, 43.6, 180, 'Дозор у входа', {suit: true}); // behind the shields, out of the trucks' way
  P.guard('raiders_guard_2', -19.4, -24.6, 180, 'Дозор у трюма', {suit: true});
  P.guard('raiders_guard_3', 44, -34, 140, 'Дозор у стоянки', {suit: true, pose: 'walk', patrol: [[44, -34], [39, -14]]});
  P.npc('raiders_walker_1', -32, -23, -90, 'walk', 'стрелок', 'Рваный Йон', {suit: true, patrol: [[-32, -23], [-2, -24.5]]});
  P.npc('raiders_walker_2', 2, -26, -90, 'walk', 'механик', 'Болт', {suit: true, patrol: [[2, -26], [34, -25]], figure: 'docker'});
  P.guard('raiders_guard_4', -36, 8, 200, 'Дозор у скал', {suit: true});
  for (const [x, z] of [[-18, 4], [38, -24]]) P.mast(`mast_${x}_${z}`, x, z, 7, 1);
  P.zone('restricted', 'den_zone', [-43.2, 0, -43.2], [-27, 3.4, -30.8], {org: 'rust'});
  return P;
}
