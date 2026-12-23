// «Ночлежка у шлюза»: one block of six bunks on two girders over the mine's
// shaft, five metres before the gallery (settlement z 350.5). The player wakes
// here, at the long window over the abyss. Its door is on the south side, a
// closed bridge leads from it through a gap in the gallery's net (mine.json).
import {Place} from './kit.mjs';

export function build() {
  const P = new Place('hostel', 'Ночлежка у шлюза', {flat: 0, radius: 12.5, walkable: 0, spawn: [2.4, 0, 1.4], entry: [[1.9, 0, 11.6]]});
  P.building('house', {box: [-7.4, -5.6, 7.4, 5], h: 3.8, style: 'pod', tint: 'sand'}, {
    bunks: {box: [-7, -5.2, 0.2, 4.6], h: 2.9, name: 'Спальня'},
    common: {box: [0.6, -5.2, 7, 4.6], h: 2.9, name: 'Общая комната'},
  }, [
    P.door('front_door', {side: 'S', at: 1.9, c: 5, wall: 0.4, w: 1.4}),
    P.gap(0.2, 0, -1.4, 0.6, 2.3, 0.6),
    P.window('field_window', {side: 'N', at: 3.9, c: -5.6, wall: 0.4, w: 3.4, y: 1, h: 1.4}),
    P.window('field_window_2', {side: 'E', at: -0.4, c: 7.4, wall: 0.4, w: 2.4, y: 1, h: 1.4}),
    P.window('bunk_window', {side: 'N', at: -3.35, c: -5.6, wall: 0.4, w: 6.5, y: 0.5, h: 1.95}),
  ]);
  // The first bunk lies along the window: who wakes there looks into the shaft (`gaze`: how the head lies on the pillow, rest.mjs). Three stand at the south wall, two at the west.
  const beds = [[-1.15, -4.68, -90, 1], [-1.2, 3.4, 180, 1], [-5.93, -0.6, 90, -1], [-5.93, -3.3, 90, -1], [-6.3, 3.4, 180, -1], [-3.8, 3.4, 180, 1]];
  beds.forEach(([x, z, yaw, side], i) => P.bed(`hostel_bed_${i + 1}`, x, z, yaw, {side, ...(i ? {} : {owner: 'player', gaze: {yaw: -62, pitch: -5, lift: 0.12}})}));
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
  P.solid('bench', [-6.95, 0, -5.2], [-2.1, 0.44, -4.72], {id: 'hostel_bench_n', style: 'bench'});
  for (const [i, x, z] of [[1, -2.5, 4.2], [2, -5.05, 4.2]]) P.solid('bench', [x - 0.4, 0, z], [x + 0.4, 0.46, z + 0.4], {id: `hostel_chest_${i}`, style: 'bench'});
  P.solid('bench', [-7, 0, -2.35], [-6.6, 0.46, -1.55], {id: 'hostel_chest_3', style: 'bench'});
  P.solid('locker', [-0.1, 0, -5.2], [0.2, 2.18, -4.13], {id: 'hostel_headboard', style: 'locker'});
  // The bridge: a deck between two nets under a canopy, closed on all sides; the gallery's floor and its net beside the gap, so that whoever stands there in this place's frame has them too.
  P.floor('hostel_bridge', 0.95, 4.98, 2.85, 10.2, 0);
  P.floor('hostel_gallery', -12.4, 10.2, 12.4, 13, 0);
  for (const [i, a, b] of [[1, [0.8, -0.1, 5], [0.95, 2.72, 9.98]], [2, [2.85, -0.1, 5], [3, 2.72, 9.98]], [3, [0.8, 2.72, 5], [3, 2.9, 10]], [4, [-13, -0.1, 9.96], [0.95, 4.2, 10.3]], [5, [2.85, -0.1, 9.96], [13, 4.2, 10.3]]]) P.solid('rail', a, b, {id: `hostel_net_${i}`, style: 'rail', ...(i > 3 ? {twin: true} : {})});
  for (const [i, x] of [[1, -6.7], [2, 7.3]]) P.solid('column', [x, 0, 10.7], [x + 1.2, 4.2, 11.9], {id: `hostel_column_${i}`, style: 'none', twin: true});
  P.sign('НОЧЛЕЖКА', [-3, 3.2, 5.05], 'S', 4.2, 0.62, {big: true});
  return P;
}
