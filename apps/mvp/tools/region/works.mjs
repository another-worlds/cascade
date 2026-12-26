// Мехцех «Север»: presses, an assembly line with arms and a battery line in
// the machine hall; the fitters' room with the big bench and the test stand,
// a firing lane behind it; the crew's room; three bays in front. The road to
// the camp leaves north-west past the hall.
import {RAIL} from '../../src/region/sever-chain.mjs';
import {readFileSync} from 'node:fs';
import {Place} from './kit.mjs';

const TARGETS = JSON.parse(readFileSync(new URL('../../../../crates/cascade-core/data/mvp-forge.json', import.meta.url), 'utf8')).targets;

export function build() {
  const G = 69.3;
  const P = new Place('works', 'Мехцех «Север»', {flat: 170, radius: 166, spawn: [0, 0, 58]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});
  P.pave([-22, -12, 82, 56], [-8, 49, 40, 61], [-14, 54, 20, 70.3], [70, -40, 84, -5]);
  P.portal('gate_board', 62.3, {x: -2, w: 7.4, side: -1});

  P.building('shop', {box: [-22, -62, 70, -12], h: 14, style: 'hall'}, {
    machine_hall: {box: [-21, -61, 34, -13], h: 12, kind: 'hall', name: 'Станочный зал'},
    fitters: {box: [35, -54, 69, -33], h: 4.4, name: 'Слесарная'},
    range: {box: [35, -61, 69, -54.6], h: 3.2, name: 'Пристрелка'},
    crew: {box: [35, -32.4, 69, -13], h: 3.8, name: 'Бытовка и контора'},
  }, [
    P.porch('main_lock', {side: 'S', at: 52, c: -12, wall: 1, name: 'Север'}),
    P.door('crew_hall', {side: 'W', at: -22, c: 34, wall: 1, w: 1.8}),
    P.door('crew_fitters', {side: 'N', at: 52, c: -33, wall: 0.6, w: 1.6}),
    P.door('fitters_hall', {side: 'W', at: -44, c: 34, wall: 1, w: 1.8}),
    P.door('fitters_range', {side: 'N', at: 38, c: -54.6, wall: 0.6}),
    P.porch('range_lock', {side: 'N', at: 37.2, c: -62, wall: 1, w: 2.2, name: 'Стрельбище'}),
    P.window('crew_window_1', {side: 'S', at: 41, c: -12, wall: 1, w: 7, y: 1, h: 1.6}),
    P.window('crew_window_2', {side: 'S', at: 62, c: -12, wall: 1, w: 7, y: 1, h: 1.6}),
    P.window('fitters_window', {side: 'E', at: -36, c: 70, wall: 1, w: 3.6, y: 1.2, h: 1.6}),
    ...[-10, 6, 22].map((x, i) => P.window(`shop_window_${i + 1}`, {side: 'S', at: x, c: -12, wall: 1, w: 13, y: 6.4, h: 3})),
  ]);
  P.sign('МЕХЦЕХ «СЕВЕР»', [6, 11.6, -11.9], 'S', 24, 2.2, {big: true});

  // ----- the hall by groups of one work (docs/design/workshop-sever of the art session, 2026-12-26): one thing goes round on a
  // chain from the bar to the stand; the bodies and the chain are drawn by src/region/sever.mjs
  const S1 = (id, style, min, max, group, o = {}) => P.solid('machine', min, max, {id, style, ...(group ? {group} : {}), ...o});
  S1('sever_bars', 'sv_bars', [25, 0, -17.4], [31.5, 2.6, -14.4], 'bar', {yaw: 0});
  S1('sever_saw', 'sv_saw', [20, 0, -17.6], [23, 1.9, -15], 'bar', {yaw: 0});
  S1('sever_heater', 'sv_heater', [11.5, 0, -17.6], [17, 2.1, -15.2], 'heat', {yaw: 0});
  for (const [i, x] of [4.6, -5.4].entries()) {
    P.solid('machine', [x - 3, 0, -20.3], [x + 3, 0.5, -14.4], {id: `press_${i + 1}_base`, style: 'plinth'});
    P.solid('machine', [x - 2.6, 0.5, -20.2], [x + 2.6, 7.4, -14.8], {id: `press_${i + 1}`, style: 'press', n: i + 1, back: true, group: 'heat'});
  }
  P.solid('console', [2.1, 0, -21.55], [3.5, 1.05, -20.9], {id: 'press_desk', style: 'desk', yaw: 0});
  P.spot('machine', 'works_press', [2.9, 0, -21.3], {machine: 'works_press', type: 'press', panel: [2.9, 1.2, -21.4], yaw: 0, in: [6.2, 1, -20.6], out: [0.3, 1, -20.6], name: 'Пресс 1'});
  P.spot('intake', 'press_in', [6.2, 1, -20.6], {goods: ['metal', 'ore_cu'], yaw: 0, machine: 'works_press', name: 'Заготовки'});
  P.table('press_out', -0.6, -21.2, [1.6, 0.9], {h: 0.85, style: 'steel', name: 'Детали', things: [['part', -0.5, 0.1], ['part', 0.1, -0.15], ['part', 0.55, 0.15]]});
  S1('sever_cool', 'sv_cool', [-20.2, 0, -19.6], [-11, 1.5, -15], 'cool', {yaw: 0});
  S1('sever_lathe_1', 'sv_lathe', [-20.4, 0, -25.6], [-17.4, 2.1, -20.6], 'chip', {yaw: 270, n: 1});
  S1('sever_lathe_2', 'sv_lathe', [-20.4, 0, -32.2], [-17.4, 2.1, -27.2], 'chip', {yaw: 270, n: 2});
  S1('sever_borer', 'sv_borer', [-20.4, 0, -38.2], [-17.2, 3.1, -34.6], 'chip', {yaw: 270});
  S1('sever_harden', 'sv_harden', [-20.2, 0, -46], [-16.8, 2.9, -42.4], 'tint', {yaw: 270});
  S1('sever_grinder', 'sv_grinder', [-13.6, 0, -46.2], [-10, 2.2, -43.4], 'tint', {yaw: 180});
  S1('sever_winder_1', 'sv_winder', [-7, 0, -46.2], [-3.6, 1.9, -43.4], 'wire', {yaw: 180, n: 1});
  S1('sever_winder_2', 'sv_winder', [-1.8, 0, -46.2], [1.6, 1.9, -43.4], 'wire', {yaw: 180, n: 2});
  S1('sever_coils', 'sv_coils', [-7, 0, -49.2], [1.6, 2.2, -48.1], 'wire', {yaw: 180});
  S1('sever_table_l', 'sv_table', [6, 0, -47.4], [7.2, 0.95, -43.2], 'hand', {yaw: 180, part: 'l'});
  S1('sever_table', 'sv_table', [7.2, 0, -47.4], [13.8, 0.95, -46.2], 'hand', {yaw: 180, part: 'm'});
  S1('sever_table_r', 'sv_table', [13.8, 0, -47.4], [15, 0.95, -43.2], 'hand', {yaw: 180, part: 'r'});
  S1('sever_stand', 'sv_stand', [19.6, 0, -47], [25, 3.3, -43.2], 'spin', {yaw: 180});
  S1('sever_shelf', 'sv_shelf', [31, 0, -38.6], [33.4, 3, -32.6], 'spin', {yaw: 90});
  // The battery line behind its low wall, the rounds behind a thick one with one door.
  P.solid('belt', [-17, 0, -56.2], [5, 0.85, -54.8], {id: 'battery_line', style: 'belt', dir: 'E', load: 'cells'});
  P.solid('machine', [-20.6, 0, -57.6], [-17, 3, -53.4], {id: 'cell_oven', style: 'oven'});
  P.solid('machine', [5, 0, -57.6], [9, 2.6, -53.4], {id: 'cell_packer', style: 'oven'});
  P.table('ammo_table', 22, -56.2, [8, 1.6], {h: 0.95, style: 'steel', name: 'Снаряжение'});
  P.solid('rack', [28, 0, -60.6], [33, 2.4, -58.8], {id: 'ammo_rack', style: 'rack', seed: 8, levels: 1, bay: 2.5, along: 'x'});
  for (const [i, [min, max]] of [[[-21, 0, -50.2], [10.4, 2.6, -49.9]], [[13, 0, -61], [13.5, 5, -49.9]], [[13.5, 0, -50.2], [24, 5, -49.7]], [[26.2, 0, -50.2], [34, 5, -49.7]]].entries()) P.solid('wall', min, max, {id: `sever_wall_${i + 1}`, style: 'sv_wall'});
  // Along the hot stretch nobody passes under the chain.
  P.solid('rail', [-11.4, 0, -24.3], [17.4, 1.08, -24.2], {id: 'sever_rail', style: 'sv_rail'});
  // Where the chain hangs low, what it carries stops a person; one passes where it rises.
  const low = RAIL.map(([x, y, z]) => ({x, y, z})), runs = [];
  for (let i = 1; i < low.length; i++) {
    const a = low[i - 1], b = low[i]; if (a.y > 2.9 || b.y > 2.9) continue;
    const r = runs.at(-1), dir = Math.abs(b.z - a.z) < 0.01 ? 'x' : Math.abs(b.x - a.x) < 0.01 ? 'z' : null;
    if (r && r.to === i - 1 && dir && r.dir === dir) Object.assign(r, {b, to: i}); else runs.push({a, b, dir, to: i});
  }
  runs.forEach(({a, b, dir}, i) => {
    const w = dir ? 0.12 : 0.05, lo = (k) => +(Math.min(a[k], b[k]) - (dir === k ? 0 : w)).toFixed(2), hi = (k) => +(Math.max(a[k], b[k]) + (dir === k ? 0 : w)).toFixed(2);
    P.solid('body', [lo('x'), 1.12, lo('z')], [hi('x'), 1.62, hi('z')], {id: `sever_low_${i + 1}`, style: 'none', hidden: true});
  });
  // The middle: the master's deck, the slab of what was spoilt, the dies, the tools, the bench of modules.
  S1('sever_master', 'sv_master', [7, 0, -35], [14, 0.18, -30.6], null, {yaw: 0});
  S1('sever_misfits', 'sv_misfits', [-3.6, 0, -32.8], [2.4, 0.9, -31.6], null, {yaw: 180});
  P.solid('rack', [-10.6, 0, -30.4], [-5.8, 2.2, -28.4], {id: 'sever_dies', style: 'sv_dies', yaw: 0});
  P.solid('rack', [18.6, 0, -30.6], [23.4, 2.4, -28.8], {id: 'sever_tools', style: 'sv_tools', yaw: 0});
  S1('sever_mods', 'sv_table', [17, 0, -36.4], [24, 0.95, -34.6], 'mods', {yaw: 180, part: 'mods'});
  P.deco('bridgecrane', {id: 'shop_crane', x: [-21, 34], z: [-60, -14], y: 9.6});
  P.npc('works_presser', -5.4, -21.5, 180, 'work', 'штамповщик', 'Глеб Орт');
  P.npc('works_assembler', 10.5, -45.2, 0, 'work', 'сборщица', 'Нина Флор');
  P.npc('works_battery', -6, -53.7, 0, 'tablet', 'мастер батарей', 'Хуан Ро');

  // ----- the fitters' room: the big bench on the east wall
  P.spot('bench', 'works_bench', [69, 0, -45], {yaw: 90, size: [4, 2.2], name: 'Большой верстак'});
  P.terminal('works_forge', 'forge', [68.7, 1.45, -41.4], 'W', 'Верстак', {wall: true});
  // Only its body for the feet: the bench is drawn whole by src/region/forge/bench.mjs.
  P.solid('bench', [67.9, 0, -47.12], [69, 0.955, -42.9], {id: 'forge_bench', style: 'bench', hidden: true});
  P.solid('machine', [68.1, 0.955, -47.12], [69, 2.12, -45.98], {id: 'forge_machine', style: 'oven', hidden: true});
  P.deco('floormark', {min: [64, -48], max: [69, -42], color: 'accent'});
  P.solid('stand', [54.6, 0, -54], [57.4, 0.95, -53.1], {id: 'test_stand', style: 'teststand'});
  P.spot('stand', 'works_stand', [56, 1, -53.4], {yaw: 180, name: 'Стенд проверки модулей'});
  P.shelf('fitters_shelf_1', 45, -54, 180, {w: 3.2, d: 0.6, name: 'Инструмент', things: [['wrench', -1.2, 0], ['tester', -0.5, 0.05], ['drill', 0.5, 0]]});
  P.shelf('fitters_shelf_2', 49.4, -54, 180, {w: 3.2, d: 0.6, name: 'Детали', things: [['part', -1.2, 0], ['part', -0.7, 0.05], ['part', -0.2, 0], ['battery', 0.5, 0], ['battery', 0.9, 0.05]]});
  P.shelf('fitters_shelf_3', 62, -54, 180, {w: 3.2, d: 0.6, name: 'Готовые модули', things: [['module', -0.8, 0], ['module', 0.6, 0]]});
  P.table('fitters_table', 52, -44, [2.6, 1.2], {h: 0.9, style: 'steel', things: [['part', -0.7, 0.2], ['wrench', 0.2, -0.1], ['cup', 1, 0.3]]});
  P.seat('fitters_stool_1', 51.4, -42.9, 0, {style: 'stool'});
  P.seat('fitters_stool_2', 52.6, -45.1, 180, {style: 'stool'});
  for (let i = 0; i < 5; i++) P.locker(`works_locker_${i + 1}`, 38 + i * 0.72, -33, 0, i ? {} : {owner: 'player'});
  P.npc('works_fitter', 53.4, -45.1, 180, 'work', 'слесарь-сборщик', 'Рия Штольц');
  P.npc('works_master', 60.6, -39.6, -60, 'folded', 'мастер верстака', 'Аким Доу');

  // The rest of the room is a model (models/fitters.json has the same numbers, src/depot.mjs): machines, posts, an engine under the crane.
  const drawn = (id, x0, y0, z0, x1, y1, z1) => P.solid('counter', [x0, y0, z0], [x1, y1, z1], {id, style: 'counter'});
  for (const [n, x] of [40.4, 47, 53.8, 59.8, 66].entries()) { drawn(`fit_col_n${n + 1}`, x, 0, -51.2, x + 0.4, 4.4, -50.8); drawn(`fit_col_s${n + 1}`, x, 0, -36.2, x + 0.4, 4.4, -35.8); }
  for (const [id, ...q] of [['engine', 42.3, 0, -41.5, 49.3, 3.1, -37.7], ['mill_1', 41.3, 0, -50, 45.3, 2.5, -47.2], ['mill_2', 48.1, 0, -50, 52.1, 2.5, -47.2], ['booth', 55, 0, -49.9, 59.4, 2.9, -46.7], ['maker', 42.3, 0, -34, 45.9, 2.46, -33], ['probe', 62.3, 0, -39.1, 65.3, 2.3, -37.3], ['rods', 35, 0, -41.25, 35.65, 2.3, -37.55], ['gas', 64.6, 0, -54, 67.2, 1.75, -53.3], ['arms', 54.2, 0, -33.46, 61.7, 1, -33], ['chest', 50.1, 0, -39.5, 50.8, 1.1, -38.1], ['bin', 39.3, 0, -48.6, 40.3, 0.95, -47.5]]) drawn(`fit_${id}`, ...q);

  // ----- the firing lane: 27 m from the rest to the target
  P.zone('range', 'range_zone', [35, 0, -61], [69, 3.2, -54.6]);
  P.solid('counter', [40, 0, -60.4], [40.7, 1, -56], {id: 'range_rest', style: 'counter'});
  P.spot('stand', 'works_range', [40.35, 1.05, -58.2], {yaw: -90, target: [68, 1.4, -58.2], name: 'Пристрелка'});
  P.deco('target', {pos: [68.4, 1.4, -58.2], facing: 'W', size: 1.6});
  // The corner behind the rest is a model as well (models/range.json has the same numbers).
  for (const [id, ...q] of [['bench', 35, 0, -59.3, 35.5, 0.46, -56.7], ['cells', 35, 0, -56.4, 35.6, 1.92, -54.8], ['ears', 35, 0, -60.3, 35.42, 1.92, -59.45], ['post_n', 40.2, 0, -60.56, 40.5, 2.8, -60.4], ['post_s', 40.2, 0, -56, 40.5, 2.8, -55.84]]) drawn(`rng_${id}`, ...q);
  // The open range behind the hall: a stand under a roof, targets at 50, 100
  // and 150 m to the east (src/region/forge/range.mjs draws them), a bank of
  // ground behind the last one. What flies on over it troubles nobody.
  P.zone('range', 'range_open', [-21, -8, -130], [430, 80, -62.3], {stand: {min: [-21, -0.6, -78], max: [-8, 3.6, -64]}});
  P.pave([-21, -78, -7.6, -64]);
  P.lane(2.4, [[-10, -66.6], [37.2, -66.6]]);
  P.solid('counter', [-9.4, 0, -74.4], [-8.7, 1, -71], {id: 'lane_rest', style: 'counter'}); P.solid('counter', [-9.4, 0, -71], [-8.7, 1, -67.6], {id: 'lane_rest_2', style: 'counter'}); // a longer one is drawn as a canteen's
  P.spot('stand', 'works_lane', [-9.05, 1.05, -71], {yaw: -90, target: [140.5, 1.9, -71], name: 'Открытое стрельбище'});
  P.solid('canopy', [-20.4, 3.4, -77.4], [-8.2, 3.75, -64.6], {id: 'lane_roof', style: 'canopy'});
  for (const [x, z] of [[-19.9, -76.9], [-19.9, -65.1], [-8.7, -76.9], [-8.7, -65.1]]) P.solid('column', [x - 0.16, 0, z - 0.16], [x + 0.16, 3.4, z + 0.16], {id: `lane_c_${x}_${z}`, style: 'column', of: 'lane_roof'});
  P.solid('rock', [142.5, -0.4, -78], [147, 4.4, -64], {id: 'lane_bank', style: 'rock', seed: 41});
  // The boards and the open lane's readout (drawn by forge/targets.mjs) stop a
  // body. Their boxes begin behind the paper: a bolt meets the target first.
  for (const {id, c: [x, y, z], r} of TARGETS) {
    if (id === 'm28') continue; // it hangs on the end wall
    const b = r * 1.09 + 0.045, out = id[0] === 'l';
    P.solid('body', [x + 0.004, out ? -0.15 : y - b, z - b], [x + (out ? 0.15 : 0.05), out ? y + b + 0.12 : Math.min(y + b, 3), z + b], {id: `board_${id}`, style: 'none', hidden: true});
  }
  P.solid('body', [-9.25, 1, -72.3], [-8.6, 1.6, -71.62], {id: 'lane_readout', style: 'none', hidden: true});
  P.sign('СТРЕЛЬБИЩЕ  50 · 100 · 150 м', [37.2, 3.62, -65.2], 'N', 5.4, 0.5);

  // ----- the crew's room
  P.terminal('works_plant', 'plant', [68.7, 1.45, -28.4], 'W', 'Пульт цеха', {wall: true});
  P.terminal('works_jobs', 'jobs', [47, 1.45, -32.1], 'S', 'Наряды', {wall: true});
  P.terminal('works_market', 'market', [57, 1.45, -32.1], 'S', 'Закупка и сбыт', {wall: true});
  P.terminal('works_arms', 'arms', [62.6, 1.45, -32.1], 'S', 'Скупка: оружие и модули', {wall: true});
  P.npc('works_clerk', 45.2, -31, 200, 'tablet', 'нарядчица', 'Ида Вулф');
  P.npc('works_buyer', 59, -31, 160, 'stand', 'снабженец', 'Марк Теллер');
  P.tap('works_tap', 35, -28, -90, {price: 0.8});
  P.store('works_store', 40.5, -32.2, 180, {way: 45, name: 'Бытовка'});
  P.diner('works_diner1', 41, -20, {things: [['cup', 0.4, 0.1], ['ration', -0.3, -0.1]]});
  P.diner('works_diner2', 41, -25.4, {things: [['bottle', 0.1, 0.1]]});
  P.npc('works_eater', 40.6, -19.26, 0, 'sit', 'токарь', 'Свен Аар', {seat: 'works_diner1_3'});
  // A boarded floor at the tables, green between them and the way through, the clerk's desk.
  P.deco('zone', {min: [37.2, -28], max: [45, -17.2], fill: 0x8f7050, planks: true, line: 0.07, c: 0xe39a1f});
  P.solid('plants', [47, 0, -27.4], [47.9, 0.75, -22.6], {id: 'crew_green_1', style: 'plants', crop: 'herbs'});
  P.solid('plants', [47, 0, -21.4], [47.9, 0.75, -17.4], {id: 'crew_green_2', style: 'plants', crop: 'tomato'});
  P.table('works_desk', 58, -21.4, [2.4, 1.1], {style: 'desk', things: [['cup', 0.8, 0.2], ['tester', -0.7, 0.1]]});
  P.seat('works_desk_seat', 58, -20.2, 0, {style: 'operator'});
  P.seat('works_sofa_1', 57.4, -14.2, 180, {style: 'bench'}); P.seat('works_sofa_2', 58.4, -14.2, 180, {style: 'bench'});
  // The clerks' corner: a carpet, low walls round the desk, shelves; more shelves where the walls were bare.
  P.deco('zone', {min: [54.4, -24.6], max: [62.2, -18.6], fill: 0x35495b, line: 0.07, c: 0xe39a1f});
  P.solid('screenwall', [54.4, 0, -24.8], [62.2, 1.4, -24.6], {id: 'office_screen_1', style: 'partition'});
  P.solid('screenwall', [54.2, 0, -24.8], [54.4, 1.4, -19.6], {id: 'office_screen_2', style: 'partition'});
  P.solid('shelf', [59.6, 0, -24.56], [62.0, 1.05, -24.06], {id: 'office_shelf', style: 'shelf', yaw: 180, top: 1.6});
  P.solid('shelf', [45.5, 0, -13.56], [48.7, 1.05, -13.04], {id: 'crew_shelf_1', style: 'shelf', yaw: 0});
  P.solid('shelf', [68.44, 0, -26.9], [68.96, 1.05, -23.5], {id: 'crew_shelf_2', style: 'shelf', yaw: 90});
  P.bed('works_bed_1', 68.4, -15.2, 0, {side: -1});
  P.bed('works_bed_2', 68.4, -19.4, 0, {side: -1});
  P.solid('screenwall', [64, 0, -22.4], [69, 2.2, -22.2], {id: 'bunk_screen', style: 'partition'});
  P.solid('screenwall', [64, 0, -22.4], [64.2, 2.2, -15.6], {id: 'bunk_screen_2', style: 'partition'});

  // ----- three bays
  P.yard({G, east: 72, top: -2, bays: [[24, 24], [34, 24], [44, 24]], first: 12, splay: 27, run: 17, last: 12});
  for (let i = 0; i <= 3; i++) {
    const x = 19 + i * 10;
    P.solid('island', [x - 1.2, 0, 11], [x + 1.2, 0.16, 32], {id: `island_${i}`, style: 'kerb'});
    for (const z of [12, 31]) P.solid('column', [x - 0.35, 0.16, z - 0.35], [x + 0.35, 7.2, z + 0.35], {id: `canopy_c${i}_${z}`, style: 'column', of: 'canopy'});
  }
  P.solid('canopy', [16, 7.2, 8], [52, 8.3, 34], {id: 'canopy', style: 'canopy'});
  for (let i = 0; i < 3; i++) {
    const x = 24 + i * 10;
    P.solid('console', [x + 3.95, 0.16, 23.6], [x + 4.45, 1.25, 24.4], {id: `loader_${i + 1}_post`, style: 'post', yaw: 90});
    P.spot('loader', `loader_${i + 1}`, [x + 3.9, 0.16, 24], {dock: `dock_${i + 1}`, yaw: 90, panel: [x + 3.9, 1.2, 24], drop: [x + 5, 0.16, 18], tail: [x, 1.2, 19.4]});
    P.deco('loader', {id: `loader_${i + 1}`, from: [x, 7.2, -12], to: [x, 7.2, 24], pos: [x, 7, 19.6]});
    P.deco('port', {pos: [x, 4.8, -12], size: [2.6, 2.2], side: 'S'});
    P.sign(String(i + 1), [x, 7.75, 34.05], 'S', 2.4, 1, {big: true});
  }
  P.npc('works_loader', 29.2, 29.4, 90, 'work', 'грузчица', 'Оля Брандт', {y: 0.16, suit: true});
  P.guard('works_guard', 7.6, 60, 180, 'Пост ворот', {suit: true});
  P.park('park_1', 2, 14, 180); P.park('park_2', 7.4, 14, 180); P.park('park_3', -3.4, 14, 180);
  // The fourth place of the row: a vehicle that waits for its turn, the mechanic who teaches at its nose, her case beside her (helper.rs).
  P.park('park_4', -8.8, 14, 180);
  P.npc('works_teacher', -6.9, 17.2, 0, 'folded', 'механик', 'Дина Сойка', {suit: true});
  P.spot('kit', 'works_teacher_kit', [-6.1, 0, 17.9], {yaw: 0});
  for (let i = -1; i < 4; i++) P.deco('stripe', {min: [-6.2 + i * 5.4, 8.4], max: [-6 + i * 5.4, 19.6]});
  P.charge('charge_1', 4.7, 7.6, 180);
  P.crates('yard_stock', 76, -30, 2, 5, 2, ['metal', 'ore_cu', 'ore_li'], {seed: 15});
  for (const [x, z] of [[0, 36], [64, 46], [-14, 4], [80, -10], [-26, -58]]) P.mast(`mast_${x}_${z}`, x, z, 13);
  P.deco('waysign', {pos: [14.6, 0, 60.6], yaw: 180, lines: ['↑ Доки 1–3', '↑ Мастерская и верстак', '← Дорога в лагерь']});
  P.solid('waysign', [13.8, 0, 60.45], [15.4, 2.6, 60.75], {id: 'waysign_1', style: 'waysign', hidden: true});
  return P;
}
