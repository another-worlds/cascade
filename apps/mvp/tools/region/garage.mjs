// Гараж «Колесо»: an open hangar for rovers and trucks on the edge of the
// settlement's landing field: three places with chargers, a corner with
// tools, the desk where a machine is rented.
import {Place} from './kit.mjs';

export function build() {
  const P = new Place('garage', 'Гараж «Колесо»', {flat: 0, radius: 32, walkable: 34, spawn: [0, 0, 16]});
  P.spot('gate', 'gate', [0, 0, 32], {yaw: 0});
  // The back wall, two side walls, a roof on columns; open to the road.
  P.solid('wall', [-15, 0, -9.6], [15, 6.4, -9], {id: 'back', style: 'garagewall'});
  P.solid('wall', [-15, 0, -9], [-14.4, 6.4, 6], {id: 'left', style: 'garagewall'});
  P.solid('wall', [14.4, 0, -9], [15, 6.4, 2], {id: 'right', style: 'garagewall'});
  P.solid('canopy', [-15.6, 6.4, -10.2], [15.6, 7.3, 9], {id: 'roof', style: 'canopy'});
  for (const x of [-14.7, -5, 4.7, 14.7]) P.solid('column', [x - 0.3, 0, 7.6], [x + 0.3, 6.4, 8.2], {id: `column_${x}`, style: 'column'});
  P.floor('garage_floor', -15, -9, 15, 9, 0, {style: 'deck'});
  P.sign('ГАРАЖ «КОЛЕСО»', [0, 6.85, 9.05], 'S', 12, 0.75, {big: true});
  P.park('park_1', -9.8, -1.6, 180, {for: 'truck'}); P.park('park_2', 0, -1.6, 180, {for: 'truck'}); P.park('park_3', 6, -1.6, 180, {for: 'truck'});
  // The vehicle of the repairman before the garage, and the shelf of spares at the back wall (aid.rs, region/shelf.mjs).
  P.park('aid_stand', -6, 17, -90);
  P.solid('body', [-8.85, 0, -9], [-5.35, 2.1, -8.55], {id: 'spares', style: 'none', hidden: true});
  P.spot('spares', 'garage_spares', [-7.1, 0, -8.98], {yaw: 180});
  P.terminal('garage_jobs', 'jobs', [-10.5, 1.45, -8.95], 'S', 'Наряды', {wall: true});
  for (const [i, x] of [-13.6, -3.4, 8.6].entries()) {
    P.charge(`charge_${i + 1}`, x, -7.6, 180);
    P.deco('cable', {from: [x, 1.2, -7.3], to: [[-10.4, 0.9, -5.4], [-0.8, 1, -5.8], [6.6, 1, -5.8]][i]});
  }
  P.terminal('garage_desk', 'garage', [14.1, 1.45, -1.2], 'W', 'Аренда и зарядка', {wall: true});
  P.shelf('garage_tools', 12.2, -9, 180, {w: 3.4, d: 0.6, name: 'Инструмент', things: [['wrench', -1.2, 0], ['tester', -0.5, 0.05], ['wrench', 0.2, 0], ['battery', 0.9, 0], ['battery', 1.3, 0.05]]});
  P.table('garage_bench', 12.6, -5.2, [2.6, 1], {h: 0.9, style: 'steel', name: 'Верстак', things: [['part', -0.7, 0.1], ['cup', 0.9, 0.2]]});
  P.seat('garage_seat', 12.6, -3.9, 0, {style: 'stool', exit: [11.8, -3.1]});
  P.npc('garage_master', 12.9, 0.4, 120, 'tablet', 'хозяин гаража', 'Гоша Колесо', {suit: true});
  P.npc('garage_fitter', -5.6, -4.4, 90, 'work', 'механик', 'Юля Таран', {suit: true});
  P.npc('garage_walker', -12, 10.4, -90, 'walk', 'грузчик', 'Савва Норд', {suit: true, patrol: [[-12, 10.4], [8, 10.4]], figure: 'docker'});
  P.solid('tyres', [-14.2, 0, -8.6], [-12, 1.8, -6.6], {id: 'wheels', style: 'wheels'});
  P.mast('mast_gate', 10.6, 20, 9, 1);
  P.deco('waysign', {pos: [7.4, 0, 27], yaw: 180, lines: ['ГАРАЖ «КОЛЕСО»', 'Вездеход — 25 ₡', 'Грузовик — по наряду']});
  P.solid('waysign', [6.6, 0, 26.85], [8.2, 2.6, 27.15], {id: 'waysign_1', style: 'waysign', hidden: true});
  return P;
}
