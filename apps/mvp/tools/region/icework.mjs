// Водозавод «Ледник»: a wall of old ice cut in benches, a belt to the
// crusher, the pump hall with the big pump and its three service hatches,
// four tanks and a filling gantry over two bays.
import {Place} from './kit.mjs';

export function build() {
  const G = 70.3;
  const P = new Place('icework', 'Водозавод «Ледник»', {flat: 170, radius: 166, spawn: [0, 0, 58]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});
  P.pave([-70, -8, 66, 52], [-24, 45, 40, 60], [-14, 53, 20, 71.3], [32, -41, 46, -1], [-50, -72, 50, -34]);
  P.portal('gate_board', 63.3);

  // ----- the building: the pump hall, the office and the crew's room
  P.building('plant', {box: [-66, -34, -20, -8], h: 11.4, style: 'hall'}, {
    pump_hall: {box: [-51, -33, -21, -9], h: 9.6, kind: 'hall', name: 'Насосный зал'},
    office: {box: [-65.2, -20, -51.6, -9], h: 3.4, name: 'Контора'},
    crew: {box: [-65.2, -33, -51.6, -20.6], h: 3.4, name: 'Бытовка'},
  }, [
    P.porch('main_lock', {side: 'S', at: -58, c: -8, wall: 1, name: 'Ледник'}),
    P.door('office_hall', {side: 'E', at: -14.5, c: -51, wall: 0.6, w: 1.6}),
    P.door('office_crew', {side: 'N', at: -61, c: -20.6, wall: 0.6}),
    P.window('office_window_1', {side: 'S', at: -63, c: -8, wall: 1, w: 3, y: 1, h: 1.5}),
    P.window('office_window_2', {side: 'W', at: -14.5, c: -66, wall: 0.8, w: 5, y: 1, h: 1.5}),
    P.window('hall_window_1', {side: 'S', at: -43, c: -8, wall: 1, w: 9, y: 5.4, h: 2.4}),
    P.window('hall_window_2', {side: 'S', at: -30, c: -8, wall: 1, w: 9, y: 5.4, h: 2.4}),
  ]);
  P.sign('ЛЕДНИК', [-36.5, 9.6, -7.9], 'S', 14, 2, {big: true});

  // ----- the pump: a big body with the panel and two hatches in front, one behind
  P.solid('machine', [-43.5, 0, -25], [-29.5, 0.4, -17], {id: 'pump_base', style: 'plinth'});
  P.solid('machine', [-42.5, 0.4, -24], [-34, 5.2, -18], {id: 'pump_body', style: 'pump'});
  P.solid('machine', [-34, 0.4, -23.2], [-30.2, 3.6, -18.8], {id: 'pump_motor', style: 'motor'});
  P.solid('console', [-33.2, 0, -16.4], [-31.2, 1.05, -15.7], {id: 'pump_desk', style: 'desk', yaw: 180});
  P.spot('machine', 'icework_pump', [-32.2, 0, -16], {machine: 'icework_pump', type: 'pump', panel: [-32.2, 1.2, -15.9], yaw: 180, in: [-46.5, 1, -29], out: [-24, 1, -21], name: 'Главный насос'});
  P.spot('hatch', 'pump_hatch_1', [-41, 1.5, -18], {normal: [0, 0, 1], size: [0.9, 0.8], tool: 'wrench', name: 'Фильтр', reach: 1.9});
  P.spot('hatch', 'pump_hatch_2', [-37.4, 1.5, -18], {normal: [0, 0, 1], size: [0.9, 0.8], tool: 'wrench', name: 'Клапан', reach: 1.9});
  P.spot('hatch', 'pump_hatch_3', [-38.5, 1.5, -24], {normal: [0, 0, -1], size: [0.9, 0.8], tool: 'wrench', name: 'Муфта', reach: 1.9});
  P.shelf('pump_shelf', -51, -28.5, -90, {w: 3, d: 0.6, name: 'Запчасти насоса', things: [['part', 0, -1.1], ['part', 0.05, -0.5], ['part', -0.05, 0.1], ['wrench', 0.05, 0.75], ['tester', -0.05, 1.2]]});
  // The crusher takes the ice from the belt through the north wall.
  P.solid('machine', [-49.6, 0, -32.8], [-44, 4.6, -29.8], {id: 'crusher', style: 'crusher'});
  for (const [i, z] of [-30.5, -26.6, -14].entries()) P.solid('pipe', [-23.2, 0, z - 0.5], [-22.2, 9.6, z + 0.5], {id: `riser_${i + 1}`, style: 'riser'});
  P.npc('ice_operator', -34.6, -14.6, 160, 'tablet', 'оператор насоса', 'Инга Соль');
  P.npc('ice_fitter', -27, -27.6, 40, 'work', 'слесарь', 'Борис Кант');

  // ----- the office and the crew's room
  P.terminal('ice_plant', 'plant', [-64.9, 1.45, -18.3], 'E', 'Пульт завода', {wall: true});
  P.terminal('ice_jobs', 'jobs', [-54.4, 1.45, -19.7], 'S', 'Наряды', {wall: true});
  P.table('ice_desk', -56.6, -11.6, [1.8, 0.8], {style: 'desk', things: [['cup', 0.6, -0.1], ['tester', -0.6, 0.1]]});
  P.seat('ice_desk_seat', -56.6, -10.6, 0, {style: 'operator', exit: [-55.4, -10.4]});
  P.npc('ice_chief', -56.6, -10.6, 0, 'sit', 'начальник смены', 'Марта Ильм', {seat: 'ice_desk_seat'});
  P.tap('ice_tap', -65.2, -11, -90, {free: true});
  P.seat('ice_bench_1', -58.4, -19.6, 180, {style: 'bench'});
  P.seat('ice_bench_2', -57.4, -19.6, 180, {style: 'bench'});
  P.diner('ice_diner', -58.6, -24.6, {w: 1.7, d: 0.9, things: [['ration', 0.4, 0.1], ['cup', -0.4, -0.15]]});
  P.npc('ice_eater', -58.2, -25.39, 180, 'sit', 'проходчик', 'Том Вейл', {seat: 'ice_diner_2'});
  for (let i = 0; i < 4; i++) P.locker(`ice_locker_${i + 1}`, -65.2, -32 + i * 0.72, -90, i ? {} : {owner: 'player'});
  P.bed('ice_bed_1', -52.2, -30.8, 0, {side: -1});
  P.bed('ice_bed_2', -52.2, -27.2, 0, {side: -1});
  P.table('ice_shelf_food', -58, -32.6, [2.6, 0.6], {h: 0.95, style: 'counter', things: [['ration', -0.9, 0], ['ration', -0.5, 0.05], ['bottle', 0.3, 0], ['bottle', 0.6, -0.05]]});

  // ----- the quarry: benches of ice, the first one 6 m high
  for (const [i, [x0, x1, z0, z1, h]] of [
    [-54, 54, -86, -72, 6.2], [-62, 62, -98, -83, 12], [-68, 68, -116, -95, 18],
    [-62, -47, -86, -62, 7.5], [47, 62, -86, -60, 8.5], [58, 72, -100, -52, 13], [-74, -58, -100, -54, 12],
  ].entries()) P.solid('ice', [x0, 0, z0], [x1, h, z1], {id: `ice_${i + 1}`, style: 'ice', seed: i + 3});
  [-33, -24, -15, -6, 6, 15, 24, 33].forEach((x, i) => P.spot('face', `face_${i + 1}`, [x, 1.35, -72], {normal: [0, 0, 1], good: 'ice', size: [2.6, 2]}));
  P.solid('hopper', [-40.6, 0, -66], [-37, 1.1, -62.4], {id: 'ice_hopper', style: 'hopper'});
  P.spot('intake', 'ice_intake', [-40.6, 1.1, -64.2], {goods: ['ice'], yaw: 90, name: 'Приём льда'});
  P.deco('incline', {id: 'ice_belt', from: [-38.8, 0.9, -61.5], to: [-46.5, 7.4, -33.6], w: 1.5});
  for (const k of [0.4, 0.62, 0.84]) { const x = -38.8 - 7.7 * k, z = -61.5 + 27.9 * k, h = 0.9 + 6.5 * k; P.solid('column', [x - 0.2, 0, z - 0.2], [x + 0.2, h - 0.5, z + 0.2], {id: `belt_leg_${k}`, style: 'column'}); }
  P.solid('belt', [-39.9, 0, -62.4], [-37.7, 2.2, -56], {id: 'ice_belt_foot', style: 'beltbox', hidden: true});
  P.solid('rig', [-2.6, 0, -70.8], [1, 3.2, -66.4], {id: 'ice_rig', style: 'rig'});
  P.npc('ice_miner_1', -24.6, -70.6, 0, 'work', 'ледоруб', 'Ким Арно', {suit: true});
  P.npc('ice_miner_2', 13.4, -70.6, 0, 'work', 'ледорубка', 'Лея Турк', {suit: true});
  P.guard('ice_guard', -6, 52, 180, 'Пост ворот', {suit: true});

  // ----- tanks, the filling gantry, the bays
  [-9, 2.5, 14, 25.5].forEach((x, i) => P.solid('tank', [x - 4.3, 0, -25.3], [x + 4.3, 12.5, -16.7], {id: `tank_${i + 1}`, style: 'tank', good: 'water', number: i + 1}));
  P.deco('pipes', {id: 'main_pipes', runs: [[[-20, 3.2, -28], [30.6, 3.2, -28]], [[-20, 4, -28], [30.6, 4, -28]], [[30.6, 3.2, -28], [30.6, 3.2, -14.6]], [[30.6, 4, -28], [30.6, 4, -13.4]], [[30.6, 3.2, -14.6], [30.6, 7, -14.6]], [[30.6, 7, -14.6], [20, 7, -14.6]], [[20, 7, -14.6], [20, 7, 22]]], r: 0.24, legs: true});
  P.yard({G, east: 54, top: -5, bays: [[14, 22], [26, 22]], first: 14, splay: 30, run: 14, last: 14});
  P.solid('island', [18.4, 0, 8], [21.6, 0.16, 34], {id: 'fill_island', style: 'kerb'});
  for (const z of [10, 32]) P.solid('column', [19.6, 0.16, z - 0.4], [20.4, 7.6, z + 0.4], {id: `fill_c_${z}`, style: 'column'});
  P.solid('gantry', [11, 6.2, 21], [29, 7.4, 23], {id: 'fill_gantry', style: 'gantry'});
  P.solid('gantry', [19.4, 6.2, 9], [20.6, 7.4, 33], {id: 'fill_spine', style: 'gantry'});
  [[14, 'loader_1', 1, 18.9, -90], [26, 'loader_2', 2, 21.1, 90]].forEach(([x, id, i, px, yaw]) => {
    P.solid('console', [px - 0.3, 0.16, 25.6], [px + 0.3, 1.25, 26.4], {id: `${id}_post`, style: 'post', yaw: yaw + 180});
    P.spot('loader', id, [px, 0.16, 26], {dock: `dock_${i}`, yaw: yaw + 180, type: 'filler', panel: [px, 1.2, 26], drop: [px, 0.16, 18], tail: [x, 1.2, 17.4]});
    P.deco('fillarm', {id, pos: [x, 6.2, 22], side: i === 1 ? -1 : 1});
    P.sign(String(i), [x, 6.8, 23.05], 'S', 1.8, 1, {big: true});
  });
  P.npc('ice_filler', 20, 28.6, -90, 'tablet', 'заправщица цистерн', 'Нора Свен', {y: 0.16, suit: true});

  P.park('park_1', -16, 34, 180); P.park('park_2', -21.4, 34, 180); P.park('park_3', -26.8, 34, 180);
  for (let i = 0; i < 4; i++) P.deco('stripe', {min: [-13.4 - i * 5.4, 28.4], max: [-13.2 - i * 5.4, 39.6]});
  for (const [x, z] of [[-12, 46], [44, 45], [-44, 14], [-20, -56], [34, -52]]) P.mast(`mast_${x}_${z}`, x, z, 13);
  P.deco('waysign', {pos: [12, 0, 62], yaw: 180, lines: ['↑ Налив, доки 1–2', '← Контора', '↑ Карьер']});
  P.solid('waysign', [11.2, 0, 61.85], [12.8, 2.6, 62.15], {id: 'waysign_1', style: 'waysign', hidden: true});
  P.crates('ice_stock', -8, -10.6, 3, 2, 2, ['ice'], {seed: 9});
  P.zone('mine', 'quarry', [-50, 0, -72], [50, 8, -50]);
  return P;
}
