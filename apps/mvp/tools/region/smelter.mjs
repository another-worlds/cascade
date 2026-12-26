// Литейная «Горн»: a tall hall with two furnaces, a line of glowing moulds
// and a ladle crane, chimneys over the roof, a slag chute behind, the office
// at the side, three bays in front.
import {Place} from './kit.mjs';

export function build() {
  const G = 120;
  const P = new Place('smelter', 'Литейная «Горн»', {flat: 170, radius: 166, spawn: [0, 0, 104]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});
  P.pave([-56, -6, 74, 66], [-24, 59, 62, 108], [-14, 101, 20, 121]);
  P.portal('gate_board', 111, {x: 0, w: 7.4});

  P.building('foundry', {box: [-46, -54, 28.6, -6], h: 23, style: 'hall'}, {
    melt_hall: {box: [-45, -53, 27.6, -7], h: 21, kind: 'hall', name: 'Плавильный зал'},
  }, [
    P.door('hall_office', {side: 'E', at: -14, c: 28.6, wall: 1, w: 1.8}),
    ...[-34, -14, 6].map((x, i) => P.window(`melt_window_${i + 1}`, {side: 'S', at: x, c: -6, wall: 1, w: 14, y: 9, h: 5})),
  ]);
  P.building('smelter_office', {box: [28.6, -34, 54, -6], h: 7.6, style: 'office'}, {
    office: {box: [29.2, -20, 53.4, -7], h: 3.4, name: 'Контора'},
    rest: {box: [29.2, -33.4, 53.4, -20.6], h: 3.4, name: 'Комната отдыха'},
  }, [
    P.gap(28.6, 0, -14.9, 29.2, 2.3, -13.1),
    P.porch('main_lock', {side: 'S', at: 41, c: -6, wall: 1, name: 'Горн'}),
    P.door('office_rest', {side: 'N', at: 41, c: -20.6, wall: 0.6}),
    P.window('office_window_1', {side: 'S', at: 34, c: -6, wall: 1, w: 5, y: 1, h: 1.5}),
    P.window('office_window_2', {side: 'S', at: 48.6, c: -6, wall: 1, w: 5, y: 1, h: 1.5}),
    P.window('rest_window', {side: 'E', at: -27, c: 54, wall: 0.6, w: 6, y: 1, h: 1.5}),
  ]);
  P.sign('ГОРН', [-14, 17.6, -5.9], 'S', 12, 3, {big: true});

  // ----- the furnaces
  for (const [i, x, goods, name] of [[1, -30, ['ore_fe'], 'Печь 1: железо'], [2, -4, ['ore_ti', 'ore_cu'], 'Печь 2: титан']]) {
    P.solid('machine', [x - 6, 0, -44], [x + 6, 1, -32], {id: `furnace_${i}_base`, style: 'plinth'});
    P.solid('machine', [x - 4.6, 1, -42.6], [x + 4.6, 12, -33.4], {id: `furnace_${i}`, style: 'furnace', n: i});
    P.solid('chimney', [x - 1.4, 23, -39.4], [x + 1.4, 40, -36.6], {id: `chimney_${i}`, style: 'chimney'});
    P.deco('flue', {id: `flue_${i}`, x, z: -38, y: [12, 21], r: 1.3});
    P.solid('machine', [x - 0.9, 0, -32], [x + 0.9, 1.9, -19.4], {id: `launder_${i}`, style: 'launder', n: i});
    P.solid('console', [x + 3, 0, -29.4], [x + 5, 1.05, -28.7], {id: `furnace_${i}_desk`, style: 'desk', yaw: 180});
    P.spot('machine', `smelter_${i}`, [x + 4, 0, -29], {machine: `smelter_${i}`, type: 'furnace', panel: [x + 4, 1.2, -28.9], yaw: 180, in: [x - 4, 1.1, -29.4], out: [x + 7, 0.95, -15], name});
    P.solid('hopper', [x - 5.2, 0, -31.6], [x - 2.8, 1.1, -29.4], {id: `ore_hopper_${i}`, style: 'hopper'});
    P.spot('intake', `ore_in_${i}`, [x - 4, 1.1, -29.4], {goods, yaw: 180, machine: `smelter_${i}`, name: `Загрузка печи ${i}`});
  }
  // ----- the casting line: moulds run east to the cooling table
  P.solid('belt', [-40, 0, -19.4], [20, 0.85, -17.2], {id: 'casting', style: 'casting', dir: 'E'});
  P.table('ingots', 23.6, -18.3, [2.2, 2.6], {h: 0.85, style: 'steel', name: 'Слитки', things: [['ingot', -0.5, -0.7], ['ingot', -0.5, 0], ['ingot', -0.5, 0.7], ['ingot', 0.3, -0.35], ['ingot', 0.3, 0.4]]});
  P.crates('ingot_stock', -42, -11, 5, 2, 2, ['metal', 'alloy'], {seed: 3});
  P.deco('bridgecrane', {id: 'ladle', x: [-45, 27.6], z: [-52, -8], y: 15.5, ladle: true});
  P.solid('machine', [11, 0, -46], [18, 7, -38], {id: 'dust_filter', style: 'filter'});
  P.solid('rack', [20.6, 0, -52.4], [27, 5.4, -50.4], {id: 'mould_rack', style: 'rack', seed: 5, levels: 3, bay: 2.1, along: 'x'});
  P.shelf('smelter_tools', 27.6, -40, 90, {w: 3, d: 0.6, name: 'Инструмент', things: [['wrench', 0, -1], ['tester', 0.05, -0.3], ['part', 0, 0.4], ['part', 0.05, 1]]});
  // Life at the furnaces: sparks where the metal runs, slides from the docks, ingots in piles.
  for (const x of [-30, -4]) { P.deco('sparks', {pos: [x, 2.0, -33.2]}); P.deco('sparks', {pos: [x, 1.5, -19.3]}); }
  for (let i = 0; i < 3; i++) P.slide(`slide_${i + 1}`, 2 + i * 10, -7, -11.4, {y: 3.9, n: i + 1, ...(i === 1 ? {shut: true} : {good: ['ore_fe', 'ore_ti', 'ore_cu'][i]})});
  for (const [i, [x, z, g, h]] of [[-22, -9.6, 'metal', 1.0], [-20.4, -9.6, 'metal', 0.86], [-18.8, -9.6, 'alloy', 1.12], [-12.6, -9.6, 'metal', 0.74], [-11, -9.6, 'alloy', 1.0]].entries()) P.solid('crate', [x - 0.6, 0, z - 0.6], [x + 0.6, h, z + 0.6], {id: `ingot_pile_${i + 1}`, style: 'ingots', good: g});
  P.deco('zone', {min: [-23.4, -11.2], max: [-9.8, -8], text: 'СЛИТКИ', yaw: 0, h: 0.7});
  P.solid('machine', [-6.6, 0, -11.4], [-3.2, 2.3, -10.1], {id: 'stacker', style: 'lift', yaw: 90, n: 1});
  P.deco('hang', {pos: [-17, 6.4, -14.4], w: 9, h: 1.5, along: 'x', text: 'РАЗЛИВКА', sub: 'без щитка за жёлтую линию не ходи'});
  P.solid('chute', [-41, 0, -62], [-35, 6, -54], {id: 'slag_chute', style: 'chute'});
  P.solid('slag', [-48, 0, -78], [-28, 3.4, -63], {id: 'slag_heap', style: 'slag', seed: 4});
  P.npc('smelter_man_1', -24, -27.2, 0, 'tablet', 'сталевар', 'Дарья Коваль');
  P.npc('smelter_man_2', 2.6, -26.6, 30, 'work', 'горновой', 'Пак Мин');
  P.npc('caster', 9.6, -15.8, 0, 'folded', 'разливщик', 'Руф Галло');

  // ----- the office and the rest room
  P.terminal('smelter_plant', 'plant', [29.5, 1.45, -9.4], 'E', 'Пульт литейной', {wall: true});
  P.terminal('smelter_jobs', 'jobs', [35, 1.45, -19.7], 'S', 'Наряды', {wall: true});
  P.terminal('smelter_market', 'market', [47, 1.45, -19.7], 'S', 'Закупка и сбыт', {wall: true});
  P.npc('smelter_clerk', 33.4, -18.6, 200, 'tablet', 'нарядчик', 'Эльза Морн');
  P.npc('smelter_buyer', 49, -18.6, 160, 'stand', 'снабженец', 'Рамон Диас');
  P.table('smelter_desk', 50.6, -11.6, [0.8, 1.8], {style: 'desk', things: [['cup', 0.1, 0.5]]});
  P.seat('smelter_desk_seat', 51.6, -11.6, 90, {style: 'operator', exit: [51.6, -10.2]});
  P.tap('smelter_tap', 53.4, -31.6, 90, {price: 0.8});
  P.diner('smelter_diner1', 37, -29.4, {things: [['ration', 0.3, 0.1], ['cup', -0.4, -0.1]]});
  P.diner('smelter_diner2', 45, -29.4, {things: [['bottle', -0.2, 0.15]]});
  P.npc('smelter_eater', 36.6, -28.66, 0, 'sit', 'формовщик', 'Саша Репин', {seat: 'smelter_diner1_3'});
  for (let i = 0; i < 6; i++) P.locker(`smelter_locker_${i + 1}`, 29.2, -31.6 + i * 0.72, -90, i ? {} : {owner: 'player'});
  P.solid('bench', [31.4, 0, -31.6], [31.9, 0.45, -28.4], {style: 'bench'});

  // ----- three bays
  P.yard({G, east: 60, top: 6, bays: [[2, 32], [12, 32], [22, 32]], splay: 34});
  for (let i = 0; i <= 3; i++) {
    const x = -3 + i * 10;
    P.solid('island', [x - 1.2, 0, 19], [x + 1.2, 0.16, 43], {id: `island_${i}`, style: 'kerb'});
    for (const z of [20, 42]) P.solid('column', [x - 0.35, 0.16, z - 0.35], [x + 0.35, 7.6, z + 0.35], {id: `canopy_c${i}_${z}`, style: 'column', of: 'canopy'});
  }
  P.solid('canopy', [-6, 7.6, 16], [30, 8.7, 45], {id: 'canopy', style: 'canopy'});
  for (let i = 0; i < 3; i++) {
    const x = 2 + i * 10;
    P.solid('console', [x + 3.95, 0.16, 31.6], [x + 4.45, 1.25, 32.4], {id: `loader_${i + 1}_post`, style: 'post', yaw: 90});
    P.spot('loader', `loader_${i + 1}`, [x + 3.9, 0.16, 32], {dock: `dock_${i + 1}`, yaw: 90, panel: [x + 3.9, 1.2, 32], drop: [x + 5, 0.16, 26], tail: [x, 1.2, 27.4]});
    P.deco('loader', {id: `loader_${i + 1}`, from: [x, 7.6, -6], to: [x, 7.6, 32], pos: [x, 7.4, 27.6]});
    P.deco('port', {pos: [x, 5, -6], size: [2.6, 2.2], side: 'S'});
    P.sign(String(i + 1), [x, 8.15, 45.05], 'S', 2.4, 1.05, {big: true});
  }
  P.npc('smelter_loader', 7.2, 37.4, 90, 'work', 'грузчик', 'Джо Абара', {y: 0.16, suit: true});
  P.guard('smelter_guard', -8, 98, 180, 'Пост ворот', {suit: true});
  // Ore bins: open boxes of rock by the wall.
  for (const [i, g] of ['ore_fe', 'ore_ti', 'ore_cu'].entries()) P.solid('bin', [-40 + i * 9, 0, 4], [-33 + i * 9, 2.4, 11], {id: `bin_${g}`, style: 'bin', good: g});
  for (let i = 0; i < 3; i++) P.park(`park_${i + 1}`, -14 - i * 5.4, 34, 180);
  for (let i = 0; i < 4; i++) P.deco('stripe', {min: [-11.4 - i * 5.4, 28.4], max: [-11.2 - i * 5.4, 39.6]});
  for (const [x, z] of [[-12, 58], [44, 48], [66, -4], [-52, 12], [-10, 84], [-50, -62]]) P.mast(`mast_${x}_${z}`, x, z, 15);
  P.deco('waysign', {pos: [13, 0, 107], yaw: 180, lines: ['↑ Доки 1–3', '↑ Контора', '← Стоянка']});
  P.solid('waysign', [12.2, 0, 106.85], [13.8, 2.6, 107.15], {id: 'waysign_1', style: 'waysign', hidden: true});
  return P;
}
