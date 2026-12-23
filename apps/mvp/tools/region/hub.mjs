// РЦ «Перевал»: the distribution centre of the district. A long hall with a
// lit front, eight bays of trucks under a canopy, high racks and the sorting
// post inside, the crew's block in the west end, a landing pad and a yard of
// containers with a crane outside.
import {Place, rng} from './kit.mjs';

export const RAW = ['ice', 'ore_fe', 'ore_ti', 'ore_cu', 'ore_li'], MADE = ['metal', 'alloy', 'parts', 'cells', 'modules', 'ammo'], NEED = ['water', 'food', 'meds'];
const ALL = [...RAW, ...MADE, ...NEED];

export function build() {
  const G = 120.2;
  const P = new Place('hub', 'РЦ «Перевал»', {flat: 210, radius: 206, spawn: [0, 0, 104]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});
  P.pave([-84, -8, 88, 58], [-32, 50, 70, 108], [-14, 100, 20, 121.2], [81, -72, 140, 48], [-107, 30, -77, 38]);
  P.portal('gate_board', 113.2);

  // ----- the hall
  const lobby = [-62.4, -22, -48.4, -9], lockers = [-74, -22, -63, -9], canteen = [-74, -44, -48.4, -22.6];
  P.building('hall', {box: [-75, -72, 75, -8], h: 20, style: 'hall'}, {
    hub_hall: {box: [-47.4, -71, 74, -9], h: 18, kind: 'hall', name: 'Склад и сортировка'},
    hub_lobby: {box: lobby, h: 3.6, name: 'Проходная'},
    hub_lockers: {box: lockers, h: 3.6, name: 'Раздевалка'},
    hub_canteen: {box: canteen, h: 3.6, name: 'Столовая'},
    hub_control: {box: [-62.4, -40, -48.4, -22.6], y: 4.4, h: 3.2, name: 'Диспетчерская'},
  }, [
    P.porch('lobby_lock', {side: 'S', at: -55.4, c: -8, wall: 1, w: 3.2, name: 'Проходная'}),
    P.door('lobby_hall', {side: 'E', at: -15, c: -47.4, wall: 1, w: 1.8}),
    P.door('lobby_lockers', {side: 'W', at: -15, c: -63, wall: 0.6}),
    P.door('lobby_canteen', {side: 'N', at: -55.4, c: -22.6, wall: 0.6, w: 1.8}),
    P.door('control_door', {side: 'E', at: -38.4, c: -47.4, wall: 1, y: 4.4}),
    P.window('control_window', {side: 'E', at: -30, c: -47.4, wall: 1, w: 11, y: 5.3, h: 1.7}),
    P.window('canteen_window_1', {side: 'W', at: -29, c: -75, wall: 1, w: 7, y: 1, h: 1.8}),
    P.window('canteen_window_2', {side: 'W', at: -38.5, c: -75, wall: 1, w: 7, y: 1, h: 1.8}),
    P.window('lobby_window', {side: 'S', at: -51.2, c: -8, wall: 1, w: 2.6, y: 1, h: 1.7}),
    // A lit strip under the roof along the whole front.
    ...[-36, -12, 12, 36, 60].map((x, i) => P.window(`hall_window_${i + 1}`, {side: 'S', at: x, c: -8, wall: 1, w: 20, y: 13, h: 2.6})),
  ]);
  P.sign('РЦ «ПЕРЕВАЛ»', [0, 17.6, -7.9], 'S', 30, 2.6, {big: true});

  // ----- the lobby
  P.terminal('hub_jobs', 'jobs', [-59.6, 1.45, -21.7], 'S', 'Наряды', {wall: true});
  P.terminal('hub_market', 'market', [-51.2, 1.45, -21.7], 'S', 'Биржа «Перевал»', {wall: true});
  P.npc('hub_clerk', -61.2, -20.2, -150, 'tablet', 'нарядчица', 'Вера Лис');
  P.npc('hub_trader', -49.4, -20.4, 160, 'folded', 'приёмщик', 'Олег Стан');
  P.shelf('hub_parcels', -62.4, -11.6, -90, {w: 3, d: 0.6, things: [['parcel', -0.1, -1.1], ['parcel', 0.05, -0.4], ['parcel', -0.05, 0.35], ['parcel', 0.05, 1.05]]});
  P.npc('hub_parcel_man', -60.4, -10.2, -120, 'stand', 'кладовщик посылок', 'Тим Рохо');
  P.guard('hub_guard_1', -52.9, -9.9, 0, 'Пост проходной', {post: [-52.9, 0, -9.9]});
  P.store('hub_store', -52.87, -21.92, 180, {way: 160, name: 'Проходная'});
  P.seat('hub_lobby_1', -48.95, -11.2, 90, {style: 'bench'});
  P.seat('hub_lobby_2', -48.95, -12.1, 90, {style: 'bench'});

  // Green in the middle, lines to the doors.
  P.solid('plants', [-60.4, 0, -13.6], [-57.6, 0.6, -12.7], {id: 'lobby_green_1', style: 'plants', crop: 'herbs'});
  P.solid('plants', [-53.2, 0, -13.6], [-50.4, 0.6, -12.7], {id: 'lobby_green_2', style: 'plants', crop: 'herbs'});
  P.deco('guide', {pts: [[-55.4, -9.6], [-55.4, -21.4]], c: 0xe8752a, text: 'СТОЛОВАЯ', at: [-54.2, -20.6], yaw: 0});
  P.deco('guide', {pts: [[-55.1, -9.6], [-55.1, -15], [-48.6, -15]], c: 0x3f9fd0, text: 'СКЛАД', at: [-50.2, -14.4], yaw: 0});
  P.deco('guide', {pts: [[-55.7, -9.6], [-55.7, -15], [-61.4, -15]], c: 0x4fae6a, text: 'РАЗДЕВАЛКА', at: [-60, -14.4], yaw: 0});
  // The gate house and the canteen are models with baked light (models/lobby.json, canteen.json, src/depot.mjs): only the bodies are here.
  const drawn = (id, x0, y0, z0, x1, y1, z1, style = 'counter') => P.solid(style, [x0, y0, z0], [x1, y1, z1], {id, style});
  for (const [id, x0, z0, x1, z1, h] of [['counter', -62.4, -18.85, -60.45, -18.35, 1.05], ['arch_1', -56.85, -11.35, -56.55, -11.05, 2.3], ['arch_2', -54.25, -11.35, -53.95, -11.05, 2.3], ['desk', -53.5, -10.75, -52.3, -10.35, 0.95], ['post_1', -49.9, -16.78, -49.4, -16.5, 1.06], ['post_2', -49.9, -13.5, -49.4, -13.22, 1.06]]) drawn(`gate_${id}`, x0, 0, z0, x1, h, z1);

  // ----- the lockers
  for (let i = 0; i < 12; i++) P.locker(`hub_locker_${i + 1}`, -74, -21 + i * 0.72, -90, i ? {} : {owner: 'player'});
  P.solid('bench', [-69.6, 0, -20], [-69.1, 0.45, -13], {style: 'bench'});
  P.locker('hub_locker_13', -68.5, -9, 0); P.locker('hub_locker_14', -67.7, -9, 0);
  // The rest of the room is a model (models/lockers.json has the same numbers).
  for (const [id, ...q] of [['rack', -69.6, 0, -20.14, -69.1, 2.25, -12.86], ['stalls', -66.46, 0, -22, -64.18, 2.4, -20.92], ['sinks', -68.02, 0, -22, -66.62, 0.95, -21.56], ['cart', -70.66, 0, -21.95, -69.72, 1.0, -21.36], ['helmets', -63.18, 0, -20.62, -63, 2.3, -18.4], ['dryer', -63.46, 0, -13.25, -63, 1.12, -10.1]]) drawn(`lock_${id}`, ...q);
  P.npc('hub_changer', -71.6, -16.4, 90, 'stand', 'грузчик после смены', 'Ян Обер');

  // ----- the canteen
  [[-68, -28.6], [-62, -28.6], [-68, -35], [-62, -35], [-56, -35]].forEach(([x, z], i) => P.diner(`hub_diner${i + 1}`, x, z, {w: 1.7, d: 0.9, things: [[['cup', -0.4, 0.1], ['ration', 0.35, -0.15]], [['bottle', 0.2, 0.1]], [], [['cup', 0.3, -0.2], ['cup', -0.35, 0.2]], []][i]}));
  P.diner('hub_diner6', -56, -28.6, {w: 1.7, d: 0.9, things: [['cup', 0.4, 0.1]]});
  for (const [i, x] of [-69.8, -63.6, -57.4].entries()) P.solid('plants', [x - 1.8, 0, -32.2], [x + 1.8, 0.75, -31.4], {id: `canteen_green_${i + 1}`, style: 'plants', crop: ['herbs', 'tomato', 'herbs'][i]});
  P.deco('hang', {pos: [-59, 2.95, -39.9], w: 6, h: 0.62, along: 'x', text: 'РАЗДАЧА'});
  P.deco('zone', {min: [-72.4, -38.2], max: [-52.2, -25.4], fill: 0x9a7650, planks: true, line: 0.07, c: 0xe8752a});
  P.solid('counter', [-66, 0, -41.4], [-52, 1.02, -40.6], {id: 'hub_counter', style: 'counter'});
  P.npc('hub_cook', -60, -42.4, 180, 'work', 'повар', 'Мо Терещенко');
  P.tap('hub_tap', -49.9, -44, 180, {price: 1.2});
  P.terminal('hub_vend', 'vend', [-48.7, 1.45, -28], 'W', 'Автомат', {wall: true});
  P.npc('hub_eater', -62.4, -35.79, 180, 'sit', 'водитель', 'Ли Норд', {seat: 'hub_diner4_1'});
  P.npc('hub_eater_2', -68.4, -29.39, 180, 'sit', 'сортировщица', 'Ада Крель', {seat: 'hub_diner1_1'});
  for (const [id, ...q] of [['bar_1', -74, 0, -41.8, -73.3, 0.98, -35.2], ['bar_2', -74, 0, -32.3, -73.3, 0.98, -25.7], ['farm', -73.7, 0, -44, -66.9, 2.6, -43.2], ['wall_1', -66.7, 0, -24.35, -66.5, 1.5, -22.6], ['wall_2', -63.7, 0, -24.35, -63.5, 1.5, -22.6], ['wall_3', -60.7, 0, -24.35, -60.5, 1.5, -22.6], ['wall_4', -57.7, 0, -24.35, -57.5, 1.5, -22.6], ['sofa_1', -66.5, 0, -24.25, -65.92, 0.46, -22.6], ['sofa_2', -64.28, 0, -24.25, -63.7, 0.46, -22.6], ['sofa_3', -63.5, 0, -24.25, -62.92, 0.46, -22.6], ['sofa_4', -61.28, 0, -24.25, -60.7, 0.46, -22.6], ['sofa_5', -60.5, 0, -24.25, -59.92, 0.46, -22.6], ['sofa_6', -58.28, 0, -24.25, -57.7, 0.46, -22.6], ['booth_1', -65.48, 0, -24.1, -64.72, 0.74, -22.6], ['booth_2', -62.48, 0, -24.1, -61.72, 0.74, -22.6], ['booth_3', -59.48, 0, -24.1, -58.72, 0.74, -22.6], ['side_1', -72.5, 0, -23.18, -71.33, 0.92, -22.6], ['side_2', -70.53, 0, -23.18, -69.32, 0.92, -22.6], ['side_3', -68.44, 0, -23.18, -67.3, 0.92, -22.6], ['high_1', -51.72, 0, -37.02, -50.98, 1.08, -36.28], ['high_2', -51.72, 0, -31.92, -50.98, 1.08, -31.18], ['return', -49.2, 0, -40.3, -48.4, 2.3, -38.3], ['sill', -48.82, 0, -36.9, -48.4, 0.46, -32.5], ['cart', -71.9, 0, -41.7, -70.5, 1.1, -40.9], ['rail_1', -54.38, 0, -30.4, -54.26, 0.95, -26.8], ['rail_2', -54.38, 0, -36.8, -54.26, 0.95, -33.2]]) drawn(`mess_${id}`, ...q);
  // Three booths at the south wall: two sofas each, one leaves them by the aisle.
  for (const [i, [x, yaw]] of [[-66.21, -90], [-63.99, 90], [-63.21, -90], [-60.99, 90], [-60.21, -90], [-57.99, 90]].entries()) for (const [k, z] of [[1, -23.92], [2, -23.2]]) P.seat(`mess_booth_${i + 1}_${k}`, x, z, yaw, {solid: false, exit: [x - Math.sign(yaw) * 0.25, -24.85]});
  P.npc('hub_eater_3', -66.21, -23.92, -90, 'sit', 'грузчица', 'Рая Сомова', {seat: 'mess_booth_1_1'});
  P.npc('hub_eater_4', -63.99, -23.92, 90, 'sit', 'крановщик', 'Тойво Лехт', {seat: 'mess_booth_2_1'});
  P.npc('hub_eater_5', -60.99, -23.92, 90, 'sit', 'механик', 'Юн Ча', {seat: 'mess_booth_4_1'});
  P.npc('hub_eater_6', -60.21, -23.92, -90, 'sit', 'курьер', 'Стелла Бруно', {seat: 'mess_booth_5_1'});
  P.npc('hub_queue_1', -61.6, -39.95, 0, 'stand', 'оператор ленты', 'Пётр Вейс');
  P.npc('hub_queue_2', -56.8, -39.95, -20, 'talk', 'водительница', 'Ника Орлова');
  P.npc('hub_high_man', -51.35, -35.75, 0, 'call', 'учётчик', 'Грег Оуэн');

  // ----- the control room above it
  P.solid('platform', [-47.4, 4.1, -40.6], [-45.2, 4.4, -36.6], {id: 'control_landing', style: 'grate'});
  P.stairs('control_stairs', -46.3, 0, -36.6 + 26 * 0.36, 'N', 4.4, {w: 1.8});
  P.floor('control_landing_f', -47.4, -40.6, -45.2, -36.6, 4.4, {hidden: true});
  P.solid('desk', [-50.4, 4.4, -35], [-49.5, 5.18, -25], {id: 'control_desk', style: 'console', facing: 'E', screens: 4});
  P.terminal('hub_plant', 'plant', [-58, 5.85, -39.7], 'S', 'Пульт РЦ', {wall: true, floor: 4.4});
  P.seat('control_seat_1', -51.2, -32.4, -90, {y: 4.4, style: 'operator'});
  P.seat('control_seat_2', -51.2, -28, -90, {y: 4.4, style: 'operator'});
  P.npc('hub_dispatcher', -51.2, -32.4, -90, 'sit', 'диспетчер', 'Юна Ковач', {y: 4.4, seat: 'control_seat_1'});
  // The rest of the room is a model (models/control.json has the same numbers): the chief's chair and the sofa are to sit on.
  for (const [id, ...q] of [['racks', -62.4, 4.4, -38.6, -61.55, 6.6, -33.3], ['map', -56.95, 4.4, -40, -50.25, 5.32, -39.5], ['table', -57.75, 4.4, -32.15, -54.85, 5.22, -30.25], ['chief', -59.75, 4.4, -32.45, -58.95, 5.9, -29.95], ['chair', -60.65, 4.4, -31.5, -60.05, 5.35, -30.9], ['pillar', -56.85, 4.4, -26.75, -55.75, 8.8, -25.65], ['sofa', -53.9, 4.4, -23.45, -50.7, 5.29, -22.6], ['low', -52.95, 4.4, -24.8, -51.65, 4.86, -24.15], ['rail', -53.5, 4.4, -36.46, -50.7, 5.45, -36.34], ['strut_1', -49.45, 4.4, -34.76, -48.4, 5.4, -34.44], ['strut_2', -49.45, 4.4, -30.36, -48.4, 5.4, -30.04], ['strut_3', -49.45, 4.4, -25.96, -48.4, 5.4, -25.64]]) drawn(`ctrl_${id}`, ...q);
  P.seat('control_chief', -60.35, -31.2, -90, {y: 4.4, solid: false, exit: [-60.35, -30.35]});
  for (const [i, x] of [-53.3, -51.3].entries()) P.seat(`control_sofa_${i + 1}`, x, -23.05, 0, {y: 4.4, solid: false, exit: [x, -23.8]});
  P.solid('server', [-62.4, 4.4, -26], [-61.5, 6.5, -23], {style: 'cabinet'});

  // ----- the sorting: a belt in, a turntable, three belts out
  P.solid('belt', [5.3, 0, -31.6], [6.7, 0.9, -9.2], {id: 'belt_in', style: 'belt', dir: 'N'});
  P.solid('belt', [4.4, 0, -34.8], [7.6, 0.9, -31.6], {id: 'belt_turn', style: 'turntable'});
  P.solid('belt', [-16, 0, -33.9], [4.4, 0.9, -32.5], {id: 'belt_a', style: 'belt', dir: 'W'});
  P.solid('belt', [5.3, 0, -54], [6.7, 0.9, -34.8], {id: 'belt_b', style: 'belt', dir: 'N'});
  P.solid('belt', [7.6, 0, -33.9], [17, 0.9, -32.5], {id: 'belt_c', style: 'belt', dir: 'E'});
  P.solid('console', [2.3, 0, -31.3], [3.9, 1, -30.7], {id: 'sorter_console', style: 'desk', yaw: 180});
  P.spot('machine', 'hub_sorter', [3.1, 0, -31], {machine: 'hub_sorter', type: 'sorter', panel: [3.1, 1.1, -30.8], yaw: 180, in: [6, 1, -28], out: [0, 1, -33.2], outs: [[-15, 1, -33.2], [6, 1, -53], [16, 1, -33.2]], name: 'Пост сортировки'});
  P.table('hub_wrong', -0.6, -29.2, [2.4, 1.2], {h: 0.8, style: 'steel', things: [['parcel', -0.5, 0.1]], name: 'Не туда'});
  P.npc('hub_sorter_man', 9.4, -29.6, 60, 'tablet', 'старший сортировки', 'Гай Мерц');
  P.crates('out_a', -21, -36, 2, 4, 2, ALL, {seed: 2});
  P.crates('out_b', 3.4, -58, 5, 2, 2, ALL, {seed: 3});
  P.crates('out_c', 16.4, -26, 2, 4, 2, ALL, {seed: 4});
  // Racks: six rows 46 m long.
  for (let i = 0; i < 6; i++) P.solid('rack', [24 + i * 8.6, 0, -66], [26.4 + i * 8.6, 13.2, -20], {id: `rack_${i + 1}`, style: 'rack', seed: 11 + i, levels: 6, bay: 2.8, mark: `С${i + 1}`});
  for (let i = 0; i < 4; i++) P.solid('rack', [-42 + i * 7.6, 0, -69.6], [-37 + i * 7.6, 8.8, -67.4], {id: `rack_n${i + 1}`, style: 'rack', seed: 31 + i, levels: 4, bay: 2.5, along: 'x', mark: `М${i + 1}`});
  P.npc('hub_stacker', 20.4, -45, 0, 'walk', 'кладовщик', 'Рут Адлер');
  P.crates('hall_w', -39.4, -58, 4, 2, 2, [...MADE, ...NEED], {seed: 6});
  // The yard of containers: only the bodies, the look is the model of the hall (models/depot.json has the same numbers, src/depot.mjs).
  for (const [id, x0, z0, x1, z1, h] of [['stack_a', -11.5, -70.9, 17.8, -64.8, 13], ['stack_b', -47.2, -66, -41.1, -44, 13], ['stack_c', -32.9, -51.4, -26.8, -44.1, 7.8], ['stack_c1', -39, -51.4, -32.9, -44.1, 2.6], ['stack_d', 10.5, -62, 16.6, -52.2, 13], ['stack_e', -36.6, -38.6, -30.5, -36.2, 2.6], ['carrier_1', -15.8, -54.6, -8.4, -53.8, 7], ['carrier_2', -15.8, -50.6, -8.4, -49.8, 7]]) P.solid('stack', [x0, 0, z0], [x1, h, z1], {id, style: 'container'});
  for (const [i, [x, z]] of [[-20.6, -44.6], [11.4, -46.4], [-31.4, -58.6]].entries()) { P.solid('column', [x - 0.35, 0, z - 0.35], [x + 0.35, 0.55, z + 0.35], {id: `mast_${i + 1}`, style: 'column'}); P.solid('column', [x - 0.12, 0.55, z - 0.12], [x + 0.12, 7.6, z + 0.12], {id: `mast_${i + 1}_pole`, style: 'column'}); }

  // From the docks: a slide a bay, fields where the crates wait, stackers.
  for (let i = 0; i < 8; i++) P.slide(`slide_${i + 1}`, -31.5 + i * 9, -9, -13.3, {n: i + 1, ...([2, 6].includes(i) ? {shut: true} : {good: ALL[(i * 5 + 2) % ALL.length]})});
  for (let i = 0; i < 4; i++) P.deco('zone', {min: [-35 + i * 9, -27.4], max: [-28 + i * 9, -18.4], text: `ДОК ${i + 1}`, yaw: 0});
  P.crates('wait_1', -33.6, -26, 3, 2, 2, ALL, {seed: 12}); P.crates('wait_2', -24.6, -26, 2, 3, 2, NEED, {seed: 13}); P.crates('wait_4', -5.9, -26, 2, 1, 1, MADE, {seed: 14});
  P.deco('zone', {min: [-1.6, -37], max: [9.6, -26], text: 'ПОСТ СОРТИРОВКИ', yaw: 0, h: 0.8});
  P.solid('machine', [-14.2, 0, -24], [-12.9, 2.3, -20.6], {id: 'stacker_1', style: 'lift', yaw: 0, n: 1});
  P.solid('machine', [-44.6, 0, -40], [-41.2, 2.3, -38.7], {id: 'stacker_2', style: 'lift', yaw: 90, n: 2});
  P.solid('machine', [16.2, 0, -44.6], [17.5, 2.3, -41.2], {id: 'stacker_3', style: 'lift', yaw: 180, n: 3});
  P.deco('hang', {pos: [4, 6.2, -26.2], w: 9, h: 1.5, along: 'x', text: 'СОРТИРОВКА', sub: 'ярлык скажет, на какую ветку'});
  P.deco('hang', {pos: [-22.5, 7.2, -17.4], w: 9, h: 1.5, along: 'x', text: 'ДОКИ 1–4', sub: 'приёмка и отправка'});
  P.deco('hang', {pos: [22, 7.2, -17.4], w: 9, h: 1.5, along: 'x', text: 'СТЕЛЛАЖИ С1–С6', sub: 'проход по зелёной дорожке'});
  P.deco('hang', {pos: [-36, 6.2, -62], w: 7, h: 1.4, along: 'x', text: 'МЕЛКИЙ ГРУЗ', sub: 'посылки · детали · припасы'});

  // ----- the apron: eight bays under a canopy
  const bays = Array.from({length: 8}, (_, i) => [-31.5 + i * 9, 26]);
  P.yard({G, east: 62, top: 0, bays, splay: 32});
  for (let i = 0; i <= 8; i++) {
    const x = -36 + i * 9;
    P.solid('island', [x - 1.1, 0, 14], [x + 1.1, 0.16, 37], {id: `island_${i}`, style: 'kerb'});
    for (const z of [15, 36]) P.solid('column', [x - 0.35, 0.16, z - 0.35], [x + 0.35, 8.4, z + 0.35], {id: `canopy_c${i}_${z}`, style: 'column', of: 'canopy'});
  }
  P.solid('canopy', [-40, 8.4, 9], [40, 9.6, 39], {id: 'canopy', style: 'canopy'});
  for (let i = 0; i < 8; i++) {
    const x = bays[i][0];
    P.solid('console', [x + 3.55, 0.16, 25.6], [x + 4.05, 1.25, 26.4], {id: `loader_${i + 1}_post`, style: 'post', yaw: 90});
    P.spot('loader', `loader_${i + 1}`, [x + 3.5, 0.16, 26], {dock: `dock_${i + 1}`, yaw: 90, panel: [x + 3.5, 1.2, 26], drop: [x + 4.5, 0.16, 20], tail: [x, 1.2, 21.4]});
    P.deco('loader', {id: `loader_${i + 1}`, from: [x, 8.4, -8], to: [x, 8.4, 26], pos: [x, 8.2, 21.6]});
    P.sign(String(i + 1), [x, 9, 39.05], 'S', 2.4, 1.1, {big: true});
    P.deco('port', {pos: [x, 5.2, -8], size: [2.6, 2.2], side: 'S'});
  }
  P.terminal('hub_docks', 'plant', [-49.8, 1.45, -7.7], 'S', 'Погрузка', {wall: true});
  P.terminal('hub_market_2', 'market', [-61.4, 1.45, -7.7], 'S', 'Биржа для водителей', {wall: true});
  P.npc('hub_loader_man', -26.9, 22.4, 90, 'tablet', 'бригадир погрузки', 'Штефан Борн', {y: 0.16, suit: true});
  P.npc('hub_loader_man_2', 9.2, 30.4, -90, 'work', 'грузчик', 'Кай Лунд', {y: 0.16, suit: true});
  P.npc('hub_driver', -58.8, -4.6, 160, 'talk', 'водитель «Перевала»', 'Петра Гош', {suit: true});
  P.guard('hub_guard_2', -9, 100, 180, 'Пост ворот', {suit: true});
  P.solid('booth', [-13.4, 0, 98.6], [-10.6, 2.6, 101.4], {id: 'gate_booth', style: 'booth', yaw: -90});

  // ----- parks, the pad, the yard of containers
  for (let i = 0; i < 4; i++) P.park(`park_${i + 1}`, -53.5 - i * 5.4, 24, 180);
  for (let i = 0; i < 5; i++) P.deco('stripe', {min: [-50.9 - i * 5.4, 18.4], max: [-50.7 - i * 5.4, 29.6]});
  P.charge('charge_1', -56.2, 17.4, 180); P.charge('charge_2', -67, 17.4, 180);
  P.pad('hub_pad_1', [-124, 0, 34], [34, 40], 'Площадка РЦ', {number: '1', open: true});
  const R = rng(42);
  let n = 0;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) {
    const x = 96 + i * 7.4, z = -62 + j * 10.4 + (i % 2) * 0.6, up = Math.floor(R() * 4);
    if (!up) continue;
    P.solid('container', [x - 3.05, 0, z - 1.22], [x + 3.05, up * 2.6, z + 1.22], {id: `box_${++n}`, style: 'container', n: up, good: ALL[Math.floor(R() * ALL.length)]});
    if (R() > 0.35) P.solid('container', [x - 3.05, 0, z + 1.5], [x + 3.05, Math.max(1, up - 1) * 2.6, z + 3.94], {id: `box_${++n}`, style: 'container', n: Math.max(1, up - 1), good: ALL[Math.floor(R() * ALL.length)]});
  }
  for (const x of [89.5, 132.5]) for (const z of [-36, -24]) P.solid('crane', [x - 0.6, 0, z - 0.6], [x + 0.6, 17, z + 0.6], {id: `crane_${x}_${z}`, style: 'cranelegs'});
  P.solid('crane', [86, 17, -37], [136, 19, -23], {id: 'crane_beam', style: 'cranebeam', hidden: true});
  P.deco('gantry', {id: 'hub_crane', x: [89.5, 132.5], z: [-36, -24], h: 17});
  for (const [x, z] of [[-46, 52], [46, 56], [-84, 8], [84, 34], [-27, 92], [84, -70]]) P.mast(`mast_${x}_${z}`, x, z, 15);
  P.deco('waysign', {pos: [13, 0, 108], yaw: 180, lines: ['↑ Доки 1–8', '← Проходная, стоянка', '← Посадочная площадка']});
  P.solid('waysign', [12.2, 0, 107.85], [13.8, 2.6, 108.15], {id: 'waysign_1', style: 'waysign', hidden: true});
  return P;
}
