// «Ночлежка у шлюза»: one block of six bunks inside the settlement's dome,
// by the gate to the landing field. The player wakes here. Its door is on
// the place's south side: the settlement's axis, east in the district.
import {Place} from './kit.mjs';

export function build() {
  const P = new Place('hostel', 'Ночлежка у шлюза', {flat: 0, radius: 13, walkable: 22, spawn: [2.4, 0, 1.4], entry: [[1.6, 0, 9]]});
  P.building('house', {box: [-7.4, -5.6, 7.4, 5], h: 3.8, style: 'pod', tint: 'sand'}, {
    bunks: {box: [-7, -5.2, 0.2, 4.6], h: 2.9, name: 'Спальня'},
    common: {box: [0.6, -5.2, 7, 4.6], h: 2.9, name: 'Общая комната'},
  }, [
    P.door('front_door', {side: 'S', at: 1.9, c: 5, wall: 0.4, w: 1.4}),
    P.gap(0.2, 0, -1.4, 0.6, 2.3, 0.6),
    P.window('field_window', {side: 'N', at: 3.9, c: -5.6, wall: 0.4, w: 3.4, y: 1, h: 1.4}),
    P.window('field_window_2', {side: 'E', at: -0.4, c: 7.4, wall: 0.4, w: 2.4, y: 1, h: 1.4}),
    P.window('bunk_window', {side: 'W', at: -0.3, c: -7.4, wall: 0.4, w: 2.2, y: 1.3, h: 1}),
  ]);
  // Six bunks along the side walls, the first one by the way to the table.
  const beds = [[-1.2, 3.4, 180, 1], [-1.2, -4, 0, -1], [-3.7, -4, 0, -1], [-6.3, -4, 0, 1], [-6.3, 3.4, 180, -1], [-3.8, 3.4, 180, 1]];
  beds.forEach(([x, z, yaw, side], i) => P.bed(`hostel_bed_${i + 1}`, x, z, yaw, {side, ...(i ? {} : {owner: 'player'})}));
  // The table, the water, the lockers.
  P.diner('hostel_diner', 4.2, -1.6, {w: 1.6, d: 0.8, things: [['cup', 0.45, 0.12], ['ration', -0.3, -0.1], ['bottle', -0.5, 0.2]]});
  P.tap('hostel_tap', 7, -4.3, 90, {free: true});
  for (let i = 0; i < 4; i++) P.locker(`hostel_locker_${i + 1}`, 3.6 + i * 0.68, 4.6, 0, i ? {} : {owner: 'player'});
  P.shelf('hostel_shelf', 0.6, 2.7, -90, {w: 1.2, d: 0.4, h: 0.95, name: 'Полка', things: [['canteen', 0, -0.35], ['air', 0, 0.15]]});
  P.terminal('hostel_jobs', 'jobs', [6.7, 1.45, 2], 'W', 'Наряды', {wall: true});
  P.terminal('hostel_vend', 'vend', [0.9, 1.45, -3.3], 'E', 'Автомат', {wall: true});
  P.npc('hostel_keeper', 5.7, 0.7, 140, 'folded', 'смотрительница', 'Баба Лёля');
  P.npc('hostel_guest', 3.8, -2.34, 180, 'sit', 'водитель', 'Артём Сизый', {seat: 'hostel_diner_1'});
  // What the look stands in the rooms (looks/hostel.mjs): the kitchen, the benches under the windows, the chests between the berths.
  P.solid('counter', [1.96, 0, -5.2], [6.28, 0.9, -4.55], {id: 'hostel_kitchen', style: 'counter'});
  P.solid('bench', [6.46, 0, -1.62], [7, 0.44, 0.38], {id: 'hostel_bench_e', style: 'bench'});
  P.solid('bench', [-7, 0, -1.35], [-6.58, 0.48, 0.75], {id: 'hostel_bench_w', style: 'bench'});
  for (const [i, x, z] of [[1, -2.5, 4.2], [2, -5.05, 4.2], [3, -2.45, -5.2], [4, -5.0, -5.2]]) P.solid('bench', [x - 0.4, 0, z], [x + 0.4, 0.46, z + 0.4], {id: `hostel_chest_${i}`, style: 'bench'});
  P.sign('НОЧЛЕЖКА', [-3, 3.2, 5.05], 'S', 4.2, 0.62, {big: true});
  return P;
}
