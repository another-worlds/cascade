// «Оранжереи»: three long glass vaults over planted beds, water tanks
// between them, a row of rooms in front (packing, the planter's post, the
// settlers' room), two bays. The road to the prison leaves north-west.
import {Place} from './kit.mjs';

export function build() {
  const G = 70;
  const P = new Place('farm', 'Оранжереи', {flat: 170, radius: 166, spawn: [0, 0, 58]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});
  P.pave([-32, -12, 66, 52], [-8, 45, 44, 61], [-14, 54, 20, 71]);
  P.portal('gate_board', 63, {x: 0, w: 7.4, side: 1});

  P.building('row', {box: [-28, -26, 52, -12], h: 5.4, style: 'farm'}, {
    packing: {box: [-27.4, -25.4, -4, -13], h: 4.2, name: 'Фасовка'},
    nursery: {box: [-3.4, -25.4, 21, -13], h: 4.2, name: 'Рассадная'},
    commons: {box: [21.6, -25.4, 51.4, -13], h: 3.8, name: 'Общая комната'},
  }, [
    P.porch('main_lock', {side: 'S', at: 9, c: -12, wall: 1, name: 'Оранжереи'}),
    P.door('nursery_packing', {side: 'W', at: -17, c: -4, wall: 0.6, w: 1.6}),
    P.door('nursery_commons', {side: 'E', at: -17, c: 21.6, wall: 0.6, w: 1.6}),
    P.door('vault_1_door', {side: 'N', at: -16, c: -26, wall: 0.6, w: 1.8}),
    P.door('vault_2_door', {side: 'N', at: 9, c: -26, wall: 0.6, w: 1.8}),
    P.door('vault_3_door', {side: 'N', at: 34, c: -26, wall: 0.6, w: 1.8}),
    P.window('packing_window', {side: 'S', at: -16, c: -12, wall: 1, w: 9, y: 1, h: 1.7}),
    P.window('nursery_window', {side: 'S', at: 0.6, c: -12, wall: 1, w: 5, y: 1, h: 1.7}),
    P.window('commons_window_1', {side: 'S', at: 29, c: -12, wall: 1, w: 8, y: 1, h: 1.7}),
    P.window('commons_window_2', {side: 'S', at: 43, c: -12, wall: 1, w: 8, y: 1, h: 1.7}),
  ]);
  P.sign('ОРАНЖЕРЕИ', [9, 4.75, -11.9], 'S', 13, 1.1, {big: true});

  // ----- the vaults: 14 × 60 m, glass on a low wall
  for (const [i, cx] of [-16, 9, 34].entries()) {
    const id = `vault_${i + 1}`, z0 = -88, z1 = -26, hw = 7;
    P.solid('sill', [cx - hw - 0.4, 0, z0], [cx - hw, 0.9, z1], {id: `${id}_l`, style: 'sill'});
    P.solid('sill', [cx + hw, 0, z0], [cx + hw + 0.4, 0.9, z1], {id: `${id}_r`, style: 'sill'});
    P.solid('sill', [cx - hw - 0.4, 0, z0 - 0.4], [cx + hw + 0.4, 0.9, z0], {id: `${id}_e`, style: 'sill'});
    P.solid('glass', [cx - hw - 0.4, 0.9, z0], [cx - hw, 4.6, z1], {id: `${id}_gl`, style: 'vault', hidden: true});
    P.solid('glass', [cx + hw, 0.9, z0], [cx + hw + 0.4, 4.6, z1], {id: `${id}_gr`, style: 'vault', hidden: true});
    P.solid('glass', [cx - hw - 0.4, 0.9, z0 - 0.4], [cx + hw + 0.4, 9.6, z0], {id: `${id}_ge`, style: 'vault', hidden: true});
    P.solid('glass', [cx - hw - 0.4, 9, z0], [cx + hw + 0.4, 9.8, z1 - 0.02], {id: `${id}_top`, style: 'vault', hidden: true});
    P.solid('glass', [cx - hw - 0.4, 5.4, z1 - 0.3], [cx + hw + 0.4, 9.6, z1], {id: `${id}_gs`, style: 'vault', hidden: true});
    P.deco('vault', {id, x: cx, z: [z0, z1], hw, sill: 0.9, h: 9.6});
    P.room(id, 'vault', [cx - hw, 0, z0], [cx + hw, 9, z1], {name: `Оранжерея ${i + 1}`});
    P.zone('air', `${id}_air`, [cx - hw, 0, z0], [cx + hw, 9, z1]);
    P.floor(`${id}_floor`, cx - hw, z0, cx + hw, z1, 0, {in: id});
    // Beds in three rows, two halves each with a cross way in the middle.
    for (const [j, dx] of [-4.9, 0, 4.9].entries()) for (const [k, [a, b]] of [[-86, -59], [-55.6, -31]].entries()) {
      const w = j === 1 ? 2.2 : 1.7;
      P.solid('bed_plants', [cx + dx - w / 2, 0, a], [cx + dx + w / 2, 0.75, b], {id: `${id}_b${j + 1}${k + 1}`, style: 'plants', crop: ['lettuce', 'tomato', 'wheat', 'herbs', 'beans', 'potato'][(i * 2 + j + k) % 6]});
    }
  }
  P.npc('farm_gardener_1', 11.6, -47, 180, 'work', 'агроном', 'Мия Осон');
  P.npc('farm_gardener_2', -18.9, -66, 0, 'work', 'садовод', 'Фёдор Линь');
  P.npc('farm_gardener_3', 36.6, -38, 0, 'walk', 'садовница', 'Зоя Кент');

  // ----- water between the vaults
  for (const [i, [x, z]] of [[-3.5, -36], [-3.5, -46], [21.5, -36], [21.5, -46]].entries()) P.solid('tank', [x - 3, 0, z - 3], [x + 3, 6.4, z + 3], {id: `water_${i + 1}`, style: 'tank', good: 'water', number: i + 1});
  P.deco('pipes', {id: 'farm_pipes', runs: [[[-3.5, 0.6, -33], [-3.5, 0.6, -26.2]], [[21.5, 0.6, -33], [21.5, 0.6, -26.2]], [[-3.5, 3, -49], [-3.5, 3, -92], [21.5, 3, -92], [21.5, 3, -49]]], r: 0.16, legs: true});

  // ----- the planter's post
  P.solid('table', [2.2, 0, -21.4], [7.4, 0.9, -19.6], {id: 'seed_table', style: 'plants', crop: 'seedling'});
  P.solid('console', [8.2, 0, -21], [9.8, 1.05, -20.3], {id: 'planter_desk', style: 'desk', yaw: 180});
  P.spot('machine', 'farm_planter', [9, 0, -20.6], {machine: 'farm_planter', type: 'planter', panel: [9, 1.2, -20.5], yaw: 180, in: [5, 1, -19.6], out: [12.6, 1, -19.4], name: 'Посадочный пост'});
  P.table('seed_out', 12.6, -20.4, [2.6, 1.4], {h: 0.9, style: 'steel', name: 'Кассеты', things: [['cup', -0.9, 0.4]]});
  P.shelf('farm_seeds', -3.4, -22.6, -90, {w: 3, d: 0.6, name: 'Семена и питание', things: [['bottle', 0, -1], ['bottle', 0.05, -0.7], ['tester', 0, 0.2]]});
  P.npc('farm_planter_man', 14.6, -18.6, 30, 'tablet', 'рассадница', 'Кора Ши');
  // ----- packing
  P.solid('belt', [-25, 0, -20.4], [-9, 0.85, -19], {id: 'pack_line', style: 'belt', dir: 'W', load: 'food'});
  P.table('pack_table', -10, -23.6, [3.2, 1], {h: 0.9, style: 'steel', name: 'Фасовка', things: [['ration', -1.2, 0.1], ['ration', -0.8, -0.1], ['ration', -0.4, 0.1], ['ration', 0.1, 0], ['ration', 0.5, 0.15]]});
  P.crates('food_stock', -26, -15.6, 5, 1, 2, ['food', 'meds'], {seed: 3});
  P.npc('farm_packer', -14, -18.2, 0, 'work', 'фасовщица', 'Лана Реш');

  // ----- the settlers' room
  P.terminal('farm_plant', 'plant', [51.1, 1.45, -22], 'W', 'Пульт оранжерей', {wall: true});
  P.terminal('farm_jobs', 'jobs', [40, 1.45, -25.1], 'S', 'Наряды', {wall: true});
  P.terminal('farm_market', 'market', [45, 1.45, -25.1], 'S', 'Лавка поселенцев', {wall: true});
  P.npc('farm_elder', 38.2, -24, 200, 'folded', 'старшая общины', 'Агния Вест');
  P.npc('farm_trader', 46.8, -24, 160, 'stand', 'лавочник', 'Пётр Лоу');
  P.tap('farm_tap', 21.6, -22.4, -90, {free: true});
  P.store('farm_store', 42.5, -25.2, 180, {way: 60, name: 'Общая комната'});
  P.solid('counter', [24, 0, -25.4], [30, 0.95, -24.7], {id: 'farm_kitchen', style: 'counter'});
  P.diner('farm_diner1', 28, -19.4, {w: 2.2, d: 1, things: [['cup', -0.7, 0.2], ['ration', 0.2, -0.1], ['bottle', 0.8, 0.2]]});
  P.diner('farm_diner2', 34.6, -16.4, {w: 1.7, d: 0.9, things: [['cup', 0.3, 0.1]]});
  P.npc('farm_eater', 27.6, -18.56, 0, 'sit', 'поселенец', 'Илай Гром', {seat: 'farm_diner1_3'});
  P.npc('farm_child_teacher', 34.2, -17.19, 180, 'sit', 'поселенка', 'Сара Гром', {seat: 'farm_diner2_1'});
  P.seat('farm_sofa_1', 46, -13.5, 0, {style: 'bench'}); P.seat('farm_sofa_2', 47, -13.5, 0, {style: 'bench'});
  P.locker('farm_locker_1', 51.4, -15.6, 90, {owner: 'player'}); P.locker('farm_locker_2', 51.4, -16.3, 90);

  // ----- two bays, parks
  P.yard({G, east: 56, top: 0, bays: [[20, 25], [30, 25]], first: 12, splay: 28, run: 15, last: 12});
  for (let i = 0; i <= 2; i++) {
    const x = 15 + i * 10;
    P.solid('island', [x - 1.2, 0, 13], [x + 1.2, 0.16, 33], {id: `island_${i}`, style: 'kerb'});
    for (const z of [14, 32]) P.solid('column', [x - 0.35, 0.16, z - 0.35], [x + 0.35, 6.8, z + 0.35], {id: `canopy_c${i}_${z}`, style: 'column', of: 'canopy'});
  }
  P.solid('canopy', [12, 6.8, 10], [38, 7.8, 35], {id: 'canopy', style: 'canopy'});
  for (let i = 0; i < 2; i++) {
    const x = 20 + i * 10;
    P.solid('console', [x + 3.95, 0.16, 24.6], [x + 4.45, 1.25, 25.4], {id: `loader_${i + 1}_post`, style: 'post', yaw: 90});
    P.spot('loader', `loader_${i + 1}`, [x + 3.9, 0.16, 25], {dock: `dock_${i + 1}`, yaw: 90, panel: [x + 3.9, 1.2, 25], drop: [x + 5, 0.16, 19], tail: [x, 1.2, 20.4]});
    P.deco('loader', {id: `loader_${i + 1}`, from: [x, 6.8, -12], to: [x, 6.8, 25], pos: [x, 6.6, 20.6]});
    P.sign(String(i + 1), [x, 7.3, 35.05], 'S', 2.2, 0.95, {big: true});
  }
  P.npc('farm_loader', 25.2, 28.6, 90, 'work', 'грузчик', 'Бен Ортега', {y: 0.16, suit: true});
  for (let i = 0; i < 3; i++) P.park(`park_${i + 1}`, -3 - i * 5.4, 22, 180);
  for (let i = 0; i < 4; i++) P.deco('stripe', {min: [-0.4 - i * 5.4, 16.4], max: [-0.2 - i * 5.4, 27.6]});
  for (const [x, z] of [[-6, 44], [46, 40], [60, -8], [-20, 2]]) P.mast(`mast_${x}_${z}`, x, z, 12);
  P.deco('waysign', {pos: [14, 0, 62], yaw: 180, lines: ['↑ Доки 1–2', '↑ Община, лавка', '← Стоянка']});
  P.solid('waysign', [13.2, 0, 61.85], [14.8, 2.6, 62.15], {id: 'waysign_1', style: 'waysign', hidden: true});
  return P;
}
