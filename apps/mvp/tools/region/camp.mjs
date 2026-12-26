// Лагерь «Семь ветров»: free prospectors under a wall of rock: veins at its
// foot, three pressure pods, a heater with seats round it, one bay.
import {Place} from './kit.mjs';

export function build() {
  const G = 50;
  const P = new Place('camp', 'Лагерь «Семь ветров»', {flat: 130, radius: 126, spawn: [0, 0, 40]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});

  // ----- the wall of rock and the veins at its foot
  for (const [i, [x0, x1, z0, z1, h]] of [
    [-46, 46, -64, -46, 7.5], [-54, 20, -80, -58, 15], [14, 56, -78, -57, 11], [-62, -44, -70, -40, 10], [44, 60, -68, -38, 8.5],
  ].entries()) P.solid('rock', [x0, 0, z0], [x1, h, z1], {id: `rock_${i + 1}`, style: 'rock', seed: 50 + i});
  [['ore_li', -38], ['ore_li', -31], ['ore_cu', -23], ['ore_li', -15], ['ore_ti', -7], ['ore_cu', 2], ['crystal', 11], ['ore_li', 30]].forEach(([good, x], i) => P.spot('face', `face_${i + 1}`, [x, 1.35, -46], {normal: [0, 0, 1], good, size: [2.4, 1.8]}));
  P.zone('mine', 'veins', [-44, 0, -46], [44, 6, -38]);

  // ----- three pods: sleep, table, tools
  P.building('pod_sleep', {box: [-38, -26, -25, -16], h: 3.6, style: 'pod', tint: 'sand'}, {sleep: {box: [-37.6, -25.6, -25.4, -16.4], h: 2.8, name: 'Спальный модуль'}},
    [P.porch('sleep_lock', {side: 'S', at: -31.5, c: -16, wall: 0.4, len: 2.2})]);
  P.bed('camp_bed_1', -36.9, -24.4, 0); P.bed('camp_bed_2', -34.2, -24.4, 0); P.bed('camp_bed_3', -29.8, -24.4, 0, {side: -1}); P.bed('camp_bed_4', -26.2, -24.4, 0, {side: -1});
  P.locker('camp_locker_1', -37.6, -18.6, -90, {owner: 'player'}); P.locker('camp_locker_2', -37.6, -17.9, -90);
  P.building('pod_mess', {box: [-20, -26, -6, -15], h: 3.8, style: 'pod', tint: 'orange'}, {mess: {box: [-19.6, -25.6, -6.4, -15.4], h: 3, name: 'Кают-компания'}},
    [P.porch('mess_lock', {side: 'S', at: -9, c: -15, wall: 0.4, len: 2.2}), P.window('trade_window', {side: 'S', at: -15.4, c: -15, wall: 0.4, w: 2.6, y: 1.1, h: 1.2})]);
  P.diner('camp_diner', -15, -22.4, {w: 1.7, d: 0.9, things: [['cup', 0.3, 0.1], ['ration', -0.4, -0.1]]});
  P.tap('camp_tap', -6.4, -23.4, 90, {price: 1.6});
  P.shelf('camp_shelf', -10.6, -25.6, 180, {w: 2.4, d: 0.5, name: 'Припасы', things: [['bottle', -0.8, 0], ['ration', 0, 0], ['air', 0.7, 0]]});
  P.solid('counter', [-7.1, 0, -22.3], [-6.4, 0.9, -19.7], {id: 'camp_stove', style: 'stove'});
  P.solid('sofa', [-19.6, 0, -22.0], [-18.7, 0.84, -19.4], {id: 'mess_sofa', style: 'sofa'});
  P.solid('table', [-17.95, 0, -21.1], [-17.25, 0.42, -20.3], {id: 'mess_low', style: 'crate'});
  P.diner('camp_supper', -11.9, -19.4, {w: 1.7, d: 0.9, things: [['cup', 0.5, 0.15], ['cup', -0.45, -0.1]]});
  P.npc('camp_cook', -7.75, -20.9, -90, 'work', 'кашеварка', 'Тётя Рут');
  P.npc('camp_player', -15.4, -23.19, 180, 'sit', 'старатель', 'Одноглазый Фин', {seat: 'camp_diner_1'});
  P.terminal('camp_market', 'market', [-18.6, 1.45, -14.7], 'S', 'Скупка руды', {wall: true});
  P.terminal('camp_jobs', 'jobs', [-12.4, 1.45, -14.7], 'S', 'Артель: наряды', {wall: true});
  P.npc('camp_trader', -16.6, -13.6, 160, 'folded', 'скупщик', 'Сёмка Весы', {suit: true});
  P.building('pod_tools', {box: [2, -28, 14, -18], h: 3.6, style: 'pod', tint: 'grey'}, {tools: {box: [2.4, -27.6, 13.6, -18.4], h: 2.8, name: 'Мастерская'}},
    [P.porch('tools_lock', {side: 'S', at: 8, c: -18, wall: 0.4, len: 2.2})]);
  P.table('camp_bench', 8, -26.9, [3.6, 0.9], {h: 0.9, style: 'steel', things: [['drill', -1, 0], ['wrench', 0.2, 0], ['tester', 0.9, 0.05]]});
  P.solid('stand', [7.2, 0, -23.0], [8.8, 1.5, -21.8], {id: 'tools_stand', style: 'stand'});
  P.shelf('camp_parts', 13.6, -22.6, 90, {w: 2.4, d: 0.5, name: 'Запчасти', things: [['part', 0, -0.7], ['part', 0, 0], ['battery', 0, 0.6]]});
  P.npc('camp_smith', 6.2, -25.6, 0, 'work', 'мастер', 'Кузьма Рей');
  P.store('camp_store', 11.7, -18.6, 0, {way: 25, name: 'Мастерская'});

  // ----- the heater and the seats round it
  P.solid('heater', [-5.5, 0, -4.5], [-4.5, 1.1, -3.5], {id: 'heater', style: 'heater'});
  for (let i = 0; i < 5; i++) { const a = (i * 72 + 18) * Math.PI / 180, x = -5 + Math.sin(a) * 2.4, z = -4 + Math.cos(a) * 2.4; P.seat(`fire_${i + 1}`, x, z, (i * 72 + 18), {style: 'crateseat', h: 0.42}); }
  P.npc('camp_old', -5 + Math.sin(18 * Math.PI / 180) * 2.4, -4 + Math.cos(18 * Math.PI / 180) * 2.4, 18, 'sit', 'старшая артели', 'Марфа Гейл', {suit: true, seat: 'fire_1'});
  P.npc('camp_young', -5 + Math.sin(162 * Math.PI / 180) * 2.4, -4 + Math.cos(162 * Math.PI / 180) * 2.4, 162, 'sit', 'старатель', 'Юрка Белый', {suit: true, seat: 'fire_3'});
  P.npc('camp_digger', -30, -44.6, 0, 'work', 'старатель', 'Гюнтер', {suit: true});
  P.npc('camp_walker_1', -12, -40, -95, 'walk', 'старатель', 'Осип Кельн', {suit: true, patrol: [[-12, -40], [16, -37.4]]});
  P.npc('camp_walker_2', -28.5, -10, -90, 'walk', 'механик', 'Тоня Бур', {suit: true, patrol: [[-28.5, -10], [-9, -11]]});
  P.solid('hopper', [16.4, 0, -42.4], [20, 1.1, -40], {id: 'ore_hopper', style: 'hopper'});
  P.spot('intake', 'camp_intake', [18.2, 1.1, -40], {goods: ['ore_li', 'ore_cu', 'ore_ti', 'crystal'], yaw: 180, name: 'Весы и бункер'});

  // What a camp of diggers leaves about: a drill on its feet by the veins, a
  // cart at the shut gallery, a trailer; seven flags, two poles with lamps.
  P.solid('rig', [-35.4, 0, -43.6], [-33.8, 1.8, -42.0], {id: 'camp_rig', style: 'rig'});
  P.solid('cart', [21.4, 0, -44.9], [23.4, 1.15, -43.5], {id: 'camp_cart', style: 'cart'});
  P.solid('trailer', [-31.4, 0, 8.6], [-28.4, 1.7, 15.4], {id: 'camp_trailer', style: 'trailer'});
  for (const [i, [x, z]] of [[-44, -22], [-41, 2], [-22.5, -29.5], [-2, -30.5], [18.5, -30], [31, -34], [44, -22]].entries()) P.solid('pole', [x - 0.2, 0, z - 0.2], [x + 0.2, 3, z + 0.2], {id: `flag_${i + 1}`, style: 'flag'});
  for (const [i, [x, z]] of [[-10.5, 3.5], [1.8, -5.5]].entries()) P.solid('pole', [x - 0.12, 0, z - 0.12], [x + 0.12, 3, z + 0.12], {id: `lamps_${i + 1}`, style: 'pole'});

  // ----- one bay
  P.yard({G, east: 50, top: -14, bays: [[25, 10]], first: 9, splay: 24, run: 12, last: 9});
  P.solid('console', [28, 0, 9.6], [28.5, 1.1, 10.4], {id: 'loader_1_post', style: 'post', yaw: 90});
  P.spot('loader', 'loader_1', [27.95, 0, 10], {dock: 'dock_1', yaw: 90, panel: [27.95, 1.05, 10], drop: [28.6, 0, 4], tail: [25, 1.2, 5.4]});
  P.crates('camp_ore', 30.4, 2, 2, 5, 2, ['ore_li', 'ore_cu', 'ore_ti'], {seed: 6});
  P.park('park_1', -16, 14, 180); P.park('park_2', -21, 14, 180);
  P.charge('charge_1', -18.5, 7.6, 180);
  P.solid('tank', [-26, 0, -6], [-22.4, 3.6, -2.4], {id: 'camp_water', style: 'tank', good: 'water', number: 1});
  for (const [x, z] of [[-10, 26], [38, -28], [16, 24]]) P.mast(`mast_${x}_${z}`, x, z, 8, 1);
  P.deco('waysign', {pos: [12, 0, 44], yaw: 180, lines: ['СЕМЬ ВЕТРОВ', 'Скупка руды', 'Вода — 1.6 ₡ за литр']});
  P.solid('waysign', [11.2, 0, 43.85], [12.8, 2.6, 44.15], {id: 'waysign_1', style: 'waysign', hidden: true});
  return P;
}
