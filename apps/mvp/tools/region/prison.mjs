// Тюрьма «Тишина»: a walled yard on the surface; under it, 8 m down, the
// convicts' level: intake, cells, mess, wash room, the mine gallery. The way
// out for one who dares (docs/research, the ten sections): the grate in the
// wash room → a crawlway → a well 5 m down, one way → an old airlock → an
// airless working with a gap, a ledge, a squeeze and a dead end → the haulage
// hall with ore carts → steps up to the guards' office with a keycard →
// steps up to the yard → from cover to cover to a guard's rover → the gate.
import {Place, roundPath} from './kit.mjs';

export const LEVEL = -8, OLD = -13, OFFICE = -3.4;
/** Where the main stairs end at the top: 14.08 + 47 steps of 0.34 m. */
const HEAD = 30.06;

export function build() {
  const G = 80;
  const P = new Place('prison', 'Тюрьма «Тишина»', {flat: 170, radius: 166, spawn: [0, 0, 66]});
  P.spot('gate', 'gate', [0, 0, G], {yaw: 0});

  // ===== the surface =====
  const W = 52, N = -56, S = 50, h = 6, t = 1.2;
  P.solid('fort', [-W, 0, S - t], [-7.6, h, S], {id: 'wall_s1', style: 'pr_fort'});
  P.solid('fort', [7.6, 0, S - t], [W, h, S], {id: 'wall_s2', style: 'pr_fort'});
  P.solid('fort', [-W, 0, N], [W, h, N + t], {id: 'wall_n', style: 'pr_fort'});
  P.solid('fort', [-W, 0, N + t], [-W + t, h, S - t], {id: 'wall_w', style: 'pr_fort'});
  P.solid('fort', [W - t, 0, N + t], [W, h, S - t], {id: 'wall_e', style: 'pr_fort'});
  for (const x of [-8.6, 7.6]) P.solid('fort', [x, 0, S - 2], [x + 1, 7.6, S + 0.6], {id: `gate_post_${x < 0 ? 'l' : 'r'}`, style: 'pr_gatepost'});
  P.solid('fort', [-8.6, 7.6, S - 1.8], [8.6, 8.8, S + 0.3], {id: 'gate_beam', style: 'pr_gatebeam'});
  P.sign('ТИШИНА', [0, 8.2, S + 0.35], 'S', 8, 0.95, {big: true});
  P.spot('hatch', 'yard_gate', [0, 1.6, S - 0.6], {normal: [0, 0, 1], size: [15.2, 5.2], leaf: {min: [-7.6, 0, S - 0.8], max: [7.6, 5.2, S - 0.4]}, open: true, name: 'Ворота', reach: 9});
  // The gatehouse beside the gate, the patrol's dock in the yard behind it.
  P.building('gatehouse', {box: [-20, 38, -9, 48.6], h: 4, style: 'pr_guard'}, {gate_room: {box: [-19.4, 38.6, -9.6, 48], h: 3, name: 'Проходная'}},
    [P.porch('gate_lock', {side: 'N', at: -14.5, c: 38, wall: 0.6}), P.window('gate_window', {side: 'E', at: 43.6, c: -9, wall: 0.6, w: 4, y: 1.1, h: 1.3})]);
  P.terminal('prison_law', 'law', [-19.1, 1.45, 43.6], 'E', 'Проходная: дело', {wall: true});
  P.npc('gate_clerk', -11.2, 46.2, 90, 'tablet', 'дежурный проходной', 'Отто Крамм', {figure: 'docker', staff: true});
  P.solid('counter', [-13.1, 0, 44.6], [-12.4, 1.05, 47.95], {id: 'gate_counter', style: 'counter'});
  P.solid('shelf', [-18.7, 0, 47.46], [-14.1, 2.2, 47.98], {id: 'gate_bags', style: 'pr_bags', yaw: 0});
  P.solid('bench', [-18.9, 0, 38.64], [-16.5, 0.86, 39.2], {id: 'gate_row', style: 'pr_row', yaw: 180});
  P.pave([-W + 1.2, N + 1.2, W - 1.2, S - 1.2], [-8, S - 1.2, 8, G + 1]);
  P.mast('mast_drop', 15.6, 24.6, 9); P.mast('mast_way', 1.4, 13.6, 9);
  const way = roundPath([[2.3, G], [2.3, 46], [37, 20], [37, 0], [10, 0], [10, 18]]), out = roundPath([[10, 18], [10, 32], [-2.3, 47], [-2.3, G]]);
  P.dock('dock_1', 10, 18, way, out);
  P.solid('console', [13, 0, 17.6], [13.5, 1.1, 18.4], {id: 'loader_1_post', style: 'post', yaw: 90});
  P.spot('loader', 'loader_1', [12.95, 0, 18], {dock: 'dock_1', yaw: 90, panel: [12.95, 1.05, 18], drop: [13.6, 0, 12], tail: [10, 1.2, 13.4]});
  // Where a patrol car stops with an arrested person, and where a rover waits for one let go.
  P.spot('mark', 'gate_yard', [4.6, 0, 26], {yaw: 0, name: 'Высадка'});
  P.spot('mark', 'free_rover', [-9.5, 0, 63], {yaw: 180, name: 'Вездеход до «Купола»'});
  P.locker('gate_things', -19.4, 40.4, -90, {owner: 'player', name: 'Выдача вещей'});
  P.park('park_1', -16, 28, 180); P.park('park_2', -21.4, 28, 180);
  P.charge('charge_1', -18.7, 21.6, 180);
  // The tower with the searchlight.
  for (const [x, z] of [[-43, 37], [-37, 37], [-43, 43], [-37, 43]]) P.solid('column', [x - 0.3, 0, z - 0.3], [x + 0.3, 11, z + 0.3], {id: `tower_leg_${x}_${z}`, style: 'column'});
  P.solid('platform', [-44, 11, 36], [-36, 11.3, 44], {id: 'tower_deck', style: 'grate'});
  for (const [id, a, b] of [['n', [-44, 36], [-36, 36.15]], ['s', [-44, 43.85], [-36, 44]], ['w', [-44, 36.15], [-43.85, 43.85]], ['e', [-36.15, 36.15], [-36, 41]]]) P.solid('rail', [a[0], 11.3, a[1]], [b[0], 12.4, b[1]], {id: `tower_rail_${id}`, style: 'pr_parapet'});
  P.solid('platform', [-44.4, 14, 35.6], [-35.6, 14.3, 44.4], {id: 'tower_roof', style: 'canopy'});
  P.spot('ladder', 'tower_ladder', [-35.6, 0, 42.4], {top: [-36.6, 11.3, 42.4], yaw: 90});
  P.deco('searchlight', {id: 'tower_light', pos: [-36.6, 12.6, 36.6], yaw: -140});
  P.guard('guard_tower', -40, 38, -40, 'Вышка', {y: 11.3, suit: true, tower: true});
  // Cover in the yard, every 12–15 m from the hut to the rovers.
  for (const [i, [x, z, w, d, hh]] of [[21, 6.4, 3.4, 1.4, 1.5], [0, -8, 6, 2.4, 2.6], [-10, 6, 3.4, 1.6, 1.5], [-26, -6, 6, 2.4, 2.6], [-26, 14, 1.8, 3.6, 1.5], [-3, 20, 3.2, 1.6, 1.5], [24, 10, 1.6, 3, 1.5]].entries()) P.solid('cover', [x - w / 2, 0, z - d / 2], [x + w / 2, hh, z + d / 2], {id: `cover_${i + 1}`, style: hh > 2 ? 'container' : 'pr_block', n: 1, good: 'ore_fe'});

  // ----- the guards' hall: the stairs down start in it
  P.building('guards', {box: [10, -50, 46, -20], h: 5, style: 'pr_guard'}, {
    hall: {box: [10.8, -41.8, 32, -20.8], h: 3.6, name: 'Караульная', floor: false},
    guard_mess: {box: [32.6, -34, 45.2, -20.8], h: 3.4, name: 'Дежурка'},
    guard_bunks: {box: [32.6, -49.2, 45.2, -34.6], h: 3.4, name: 'Казарма караула'},
    warden: {box: [10.8, -49.2, 32, -42.4], h: 3.4, name: 'Начальник'},
  }, [
    P.porch('main_lock', {side: 'S', at: 16, c: -20, wall: 0.8, name: 'Караульная'}),
    P.door('hall_mess', {side: 'E', at: -26, c: 32.6, wall: 0.6}),
    P.door('mess_bunks', {side: 'N', at: 39, c: -34.6, wall: 0.6}),
    P.door('hall_warden', {side: 'N', at: 11.65, w: 1.2, c: -42.4, wall: 0.6, lock: 'garrison'}),
    P.window('hall_window', {side: 'S', at: 26, c: -20, wall: 0.8, w: 6, y: 1.1, h: 1.4}),
    P.window('guard_window', {side: 'E', at: -27, c: 46, wall: 0.8, w: 6, y: 1.1, h: 1.4}),
  ]);
  // The floor round the open stairwell [12.6…30.06, −41…−38.6]: its rails end where the steps do, and before them lies a landing two metres deep.
  P.floor('hall_f1', 10.8, -38.6, 32, -20.8, 0, {in: 'hall'}); P.floor('hall_f2', 10.8, -41.8, 32, -41, 0, {in: 'hall'});
  P.floor('hall_f3', HEAD, -41, 32, -38.6, 0, {in: 'hall'}); P.floor('hall_f4', 10.8, -41, 12.6, -38.6, 0, {in: 'hall'});
  P.solid('rail', [12.6, 0, -38.6], [HEAD, 1.1, -38.5], {id: 'well_rail_s', style: 'pr_rail'}); P.solid('rail', [12.5, 0, -41.1], [12.6, 1.1, -38.5], {id: 'well_rail_w', style: 'pr_rail'});
  P.solid('rail', [12.6, 0, -41.1], [HEAD, 1.1, -41], {id: 'well_rail_n', style: 'pr_rail'});
  P.cuts.push([12.6, -41, HEAD, -38.6]);
  P.solid('counter', [24, 0, -30.6], [28, 1.05, -29.8], {id: 'guard_desk', style: 'counter'});
  // Behind the desk a wall of screens, over it a low ceiling on two posts; an arch at the door; lockers and seats along the walls.
  P.solid('partition', [23.5, 0, -33.05], [28.5, 2.75, -32.85], {id: 'guard_back', style: 'pr_screens', yaw: 180});
  for (const x of [23.2, 28.5]) P.solid('column', [x, 0, -29.5], [x + 0.3, 2.75, -29.2], {id: `guard_post_${x < 25 ? 'w' : 'e'}`, style: 'pr_post'});
  for (const x of [14.82, 16.94]) P.solid('column', [x, 0, -23.7], [x + 0.24, 2.4, -23.2], {id: `arch_${x < 16 ? 'w' : 'e'}`, style: 'pr_post'});
  P.solid('locker', [10.84, 0, -37.6], [11.36, 2, -30.04], {id: 'hall_lockers', style: 'pr_lockers', yaw: -90});
  P.solid('bench', [10.86, 0, -28.6], [11.42, 0.86, -26.2], {id: 'hall_row_1', style: 'pr_row', yaw: -90}); P.solid('bench', [10.86, 0, -25.6], [11.42, 0.86, -23.2], {id: 'hall_row_2', style: 'pr_row', yaw: -90});
  P.solid('shelf', [18.4, 0, -21.4], [22.4, 1.36, -20.84], {id: 'hall_files', style: 'pr_files', yaw: 0});
  // Their mess and bunks.
  P.solid('counter', [44.48, 0, -29.3], [45.18, 1.05, -24.7], {id: 'guard_kitchen', style: 'counter'});
  P.diner('guard_diner2', 36.4, -31, {things: []});
  P.solid('bench', [38.8, 0, -21.42], [41.6, 0.86, -20.86], {id: 'guard_row', style: 'pr_row', yaw: 0});
  P.solid('locker', [32.62, 0, -46.4], [33.14, 2, -38.84], {id: 'bunk_lockers', style: 'pr_lockers', yaw: -90});
  P.solid('bench', [36, 0, -41.3], [41, 0.46, -40.9], {id: 'bunk_bench', style: 'bench', yaw: 180});
  for (const [i, x] of [[4, 35.2], [5, 43]]) P.bed(`guard_bed_${i}`, x, -35.8, 180, {side: i === 4 ? -1 : 1});
  // The warden's desk before his files.
  P.solid('desk', [26.2, 0, -47.1], [27.1, 0.76, -44.5], {id: 'warden_desk', style: 'desk', yaw: 90});
  P.solid('shelf', [31.4, 0, -48.4], [31.96, 1.36, -43.6], {id: 'warden_files', style: 'pr_files', yaw: 90});
  P.npc('prison_officer', 26, -31.6, 180, 'tablet', 'старший караула', 'лейтенант Хольм', {figure: 'mechanic', staff: true});
  P.diner('guard_diner', 38.6, -28, {things: [['cup', 0.3, 0.1]]});
  P.tap('guard_tap', 45.2, -32.6, 90, {price: 0});
  for (let i = 0; i < 3; i++) P.bed(`guard_bed_${i + 1}`, 34.2 + i * 4, -47.9, 0, {side: i % 2 ? -1 : 1});
  P.shelf('guard_weapons', 32, -30, 90, {w: 4, d: 0.5, name: 'Стойка караула', things: [['carbine', 0, -1.2], ['carbine', 0, -0.4], ['battery', 0, 0.6]]});
  P.npc('prison_warden', 28.2, -45.8, 90, 'folded', 'начальник тюрьмы', 'Вальтер Рау', {figure: 'coat', staff: true});
  P.zone('restricted', 'guards_zone', [10.8, 0, -49.2], [45.2, 3.6, -20.8], {org: 'garrison'});

  // ===== the convicts' level, 8 m down =====
  const L = LEVEL, top = -3.9;
  const cells = Array.from({length: 6}, (_, i) => [-35.6 + i * 5.4, -31 + i * 5.4]);
  P.building('under', {box: [-66, -48, 12, 46], y: L - 0.4, h: top - L + 0.4, style: 'rock_in', kind: 'rockmass'}, {
    intake: {box: [-2.4, -45, 11.2, -34], y: L, h: 3.4, name: 'Приёмная'},
    corridor: {box: [-36, -39.6, -3, -36.6], y: L, h: 3, name: 'Тюремный коридор'},
    ...Object.fromEntries(cells.map(([a, b], i) => [`cell_${i + 1}`, {box: [a, -45.4, b, -40.2], y: L, h: 2.8, name: `Камера ${i + 1}`}])),
    mess: {box: [-36, -36, -12, -24], y: L, h: 3.4, name: 'Столовая'},
    wash: {box: [-46, -44, -36.6, -34], y: L, h: 3, name: 'Душевая и насосная'},
    gallery: {box: [-32, -23.4, -22, 16], y: L, h: 4, name: 'Забой', kind: 'mine'},
    far_lock: {box: [-29, 16.6, -25, 20], y: L, h: 2.8, name: 'Шлюз забоя', kind: 'airlock'},
    far_vein: {box: [-34, 20.6, -20, 45], y: L, h: 4, name: 'Дальняя жила', kind: 'mine', air: false},
  }, [
    P.door('intake_stairs', {side: 'E', at: -39.8, c: 12, wall: 0.8, y: L, w: 1.8, lock: 'garrison'}),
    P.door('intake_corridor', {side: 'W', at: -38.1, c: -3, wall: 0.6, y: L, w: 1.6, lock: 'garrison'}),
    ...cells.map(([a], i) => P.door(`cell_door_${i + 1}`, {side: 'S', at: a + 2.3, c: -39.6, wall: 0.6, y: L, w: 1.2})),
    P.door('mess_door', {side: 'N', at: -24, c: -36.6, wall: 0.6, y: L, w: 2}),
    P.door('wash_door', {side: 'W', at: -38.1, c: -36.6, wall: 0.6, y: L}),
    P.door('gallery_door', {side: 'S', at: -27, c: -23.4, wall: 0.6, y: L, w: 2.4}),
    P.door('far_in', {side: 'S', at: -27, c: 16.6, wall: 0.6, y: L, pair: 'far_out'}),
    P.door('far_out', {side: 'S', at: -27, c: 20.6, wall: 0.6, y: L, pair: 'far_in'}),
    // The crawlway from the grate to the well: 0.9 × 1.3 m, only crouched.
    P.gap(-61, L, -39.55, -46, L + 1.3, -38.65, 'crawl'),
    // The well goes on down: no sill across it.
    {...P.gap(-64, L - 0.4, -40.6, -61, L + 1.9, -37.6, 'well'), walk: false},
  ]);
  P.floor('crawl_floor', -61, -39.55, -46, -38.65, L, {in: 'crawl'});
  P.zone('cell', 'cells_zone', [-36, L, -45.4], [-3, L + 3, -36.6]);
  P.zone('mine', 'gallery_zone', [-32, L, -23.4], [-22, L + 4, 16]); P.zone('mine', 'far_zone', [-34, L, 20.6], [-20, L + 4, 45]);
  // The way down from the guards' hall: 17 m of steps between rock.
  P.building('stairwell', {box: [12, -42, 32, -37.6], y: L - 0.4, h: 7.8, style: 'rock_in', kind: 'rockmass'}, {
    stairwell_room: {box: [12, -41, 31, -38.6], y: L, h: 7.4, name: 'Лестница', air: false},
  }, []);
  P.stairs('down_stairs', 14.08, L, -39.8, 'E', 8, {w: 2.4, run: 0.34});
  P.zone('air', 'stairwell_air', [12, L, -41], [31, 0, -38.6]);
  // Intake: the desk where a sentence is read, the box for the prisoner's things.
  P.solid('counter', [2, L, -38.4], [6, L + 1.05, -37.6], {id: 'intake_desk', style: 'counter'});
  P.npc('intake_guard', 4, -36.6, 0, 'tablet', 'приёмщик', 'капрал Освальд', {y: L, figure: 'docker', staff: true});
  P.locker('intake_locker', -2.4, -36, -90, {y: L, owner: 'player', name: 'Изъятое'}); P.locker('intake_locker_2', -2.4, -35.3, -90, {y: L});
  P.solid('shelf', [6.3, L, -34.56], [10.9, L + 2.2, -34.02], {id: 'intake_bags', style: 'pr_bags', yaw: 0}); P.solid('shelf', [-1.7, L, -34.56], [1.9, L + 2.2, -34.02], {id: 'intake_bags_2', style: 'pr_bags', yaw: 0});
  P.solid('bench', [5.2, L, -44.98], [8.6, L + 0.86, -44.42], {id: 'intake_row', style: 'pr_row', yaw: 180});
  P.solid('shelf', [-2.36, L, -44.6], [-1.84, L + 1.9, -42.2], {id: 'intake_robes', style: 'pr_robes', yaw: -90});
  P.solid('partition', [-0.5, L, -44.98], [-0.42, L + 2.05, -43.2], {id: 'intake_cabin', style: 'partition'});
  P.spot('stand', 'intake_mark', [2.6, L, -42], {yaw: 180, name: 'Встать на отметку'});
  // Cells: a bed and a shelf in each.
  cells.forEach(([a, b], i) => { P.bed(`prison_bed_${i + 1}`, a + 0.55, -44.2, 0, {y: L, ...(i ? {} : {owner: 'player'})}); P.solid('shelf', [b - 0.5, L, -45.3], [b - 0.05, L + 1, -44], {id: `cell_shelf_${i + 1}`, style: 'shelf', yaw: 90, top: 1.4}); });
  // The mess: tables, water, the inmate's desk, the vendor.
  P.diner('prison_diner1', -31, -31, {y: L, w: 2, d: 0.9, things: [['cup', 0.5, 0.1], ['ration', -0.4, 0]]});
  P.diner('prison_diner2', -31, -27, {y: L, w: 2, d: 0.9, things: [['cup', -0.5, 0.1]]});
  P.diner('prison_diner3', -24.4, -31, {y: L, w: 2, d: 0.9, things: [['ration', 0.4, 0]]});
  P.diner('prison_diner4', -24.4, -27, {y: L, w: 2, d: 0.9, things: [['cup', 0.5, 0.1], ['ration', -0.4, 0]]});
  P.diner('prison_diner5', -18.6, -31, {y: L, w: 2, d: 0.9, things: [['cup', -0.4, -0.1]]});
  P.diner('prison_diner6', -19, -27, {y: L, w: 2, d: 0.9, things: []});
  P.tap('prison_tap', -36, -34, -90, {y: L, price: 0.5});
  P.terminal('prison_desk', 'prison', [-12.3, L + 1.45, -33], 'W', 'Стол заключённого', {wall: true, floor: L});
  P.terminal('prison_vend', 'prison', [-12.3, L + 1.45, -29.6], 'W', 'Ларёк', {wall: true, floor: L});
  P.solid('counter', [-16.4, L, -27.4], [-13, L + 1.05, -26.6], {id: 'vendor_counter', style: 'counter'});
  P.solid('counter', [-35.9, L, -31.6], [-35.2, L + 1.05, -26.2], {id: 'mess_line', style: 'counter'});
  P.solid('shelf', [-22, L, -24.56], [-19.4, L + 1.9, -24.04], {id: 'mess_rack', style: 'pr_robes', yaw: 0, kit: 'trays'});
  P.npc('prison_vendor', -14.6, -25.4, 0, 'folded', 'ларёчник', 'дядя Мих', {y: L, figure: 'mechanic', convict: true});
  P.npc('convict_1', -31.4, -31.79, 180, 'sit', 'заключённый', 'Рыжий Эд', {y: L, seat: 'prison_diner1_1', figure: 'mechanic', convict: true});
  P.npc('convict_2', -24.8, -30.21, 0, 'sit', 'заключённая', 'Вера Шип', {y: L, seat: 'prison_diner3_3', figure: 'woman', convict: true});
  P.npc('convict_6', -19, -31.79, 180, 'sit', 'заключённый', 'Профессор', {y: L, seat: 'prison_diner5_1', figure: 'mechanic', convict: true});
  P.npc('convict_7', -24.8, -26.21, 0, 'sit', 'заключённый', 'Братец Тук', {y: L, seat: 'prison_diner4_3', figure: 'mechanic', convict: true});
  P.npc('convict_3', -30.4, 1, 90, 'work', 'заключённый', 'Молчун', {y: L, figure: 'stoker', convict: true});
  P.npc('convict_4', -23.6, 8, -90, 'work', 'заключённый', 'Тощий Гай', {y: L, figure: 'mechanic', convict: true});
  P.npc('convict_5', -37.4, -42.6, 100, 'lean', 'заключённый', 'Старик Лом', {y: L, figure: 'mechanic', convict: true});
  // The mine: veins on both sides, the hopper by the door.
  [[-32, -12, 1], [-32, 1, 1], [-32, 12, 1], [-22, -6, -1], [-22, 8, -1]].forEach(([x, z, s], i) => P.spot('face', `face_${i + 1}`, [x, L + 1.35, z], {normal: [s, 0, 0], good: 'ore_fe', size: [2.4, 1.8]}));
  [[-34, 27, 1], [-34, 35, 1], [-20, 31, -1], [-20, 40, -1]].forEach(([x, z, s], i) => P.spot('face', `far_face_${i + 1}`, [x, L + 1.35, z], {normal: [s, 0, 0], good: 'ore_ti', size: [2.4, 1.8], rich: true}));
  P.solid('hopper', [-31.6, L, -22.6], [-29, L + 1.1, -19.2], {id: 'prison_hopper', style: 'pr_hopper'});
  P.spot('intake', 'prison_intake', [-29, L + 1.1, -20.9], {goods: ['ore_fe', 'ore_ti'], yaw: -90, name: 'Сдать руду'});
  P.shelf('prison_tools', -22, -20.4, 90, {y: L, w: 2.4, d: 0.5, name: 'Инструмент', things: [['drill', 0, -0.6], ['drill', 0, 0.3]]});
  P.shelf('prison_air', -29, 18.2, -90, {y: L, w: 1.6, d: 0.4, name: 'Баллоны', things: [['air', 0, -0.4], ['air', 0, 0.2]]});
  // The wash room: pipes, a noisy pump, the grate low in the west wall.
  P.solid('machine', [-45.6, L, -43.6], [-42.4, L + 1.9, -41.6], {id: 'wash_pump', style: 'pr_motor'});
  P.solid('partition', [-41, L, -36], [-40.9, L + 2.1, -34], {id: 'shower_1', style: 'partition'}); P.solid('partition', [-39, L, -36], [-38.9, L + 2.1, -34], {id: 'shower_2', style: 'partition'});
  P.spot('hatch', 'prison_grate', [-46, L + 0.7, -39.1], {normal: [1, 0, 0], size: [0.9, 1.3], tool: 'wrench', screws: 3, leaf: {min: [-46.08, L, -39.55], max: [-46, L + 1.3, -38.65]}, name: 'Решётка', leads: 'crawl'});
  // The convicts' air machine at the end of the gallery: it stops every few minutes.
  P.solid('machine', [-23.1, L, 11.6], [-22, L + 2.1, 14.2], {id: 'air_machine', style: 'pr_motor'});
  P.spot('hatch', 'prison_airbox', [-23.14, L + 1.2, 12.9], {normal: [-1, 0, 0], size: [1.2, 0.8], yaw: 90, name: 'Воздушная машина'});
  P.guard('guard_corridor', -12, -38.1, 90, 'Обход коридора', {y: L, pose: 'walk', post: [-12, L, -38.1], patrol: [[-34, -38.1], [-5, -38.1]]});
  P.guard('guard_gallery', -27, -16, 180, 'Обход забоя', {y: L, pose: 'walk', post: [-27, L, -16], patrol: [[-27, -18], [-27, 13]]});

  // ===== the old working, 13 m down =====
  const O = OLD;
  P.building('old', {box: [-82, -42, 34, 42], y: O - 5, h: L - 0.4 - O + 5, style: 'rock_in', kind: 'rockmass'}, {
    old_lock: {box: [-64, -36.8, -61, -34.4], y: O, h: 2.4, name: 'Старый шлюз', kind: 'airlock', air: false},
    old_way_1: {box: [-65, -34, -61, -14], y: O, h: 3, name: 'Старая выработка', air: false},
    old_pit: {box: [-65, -14, -61, -8], y: O - 4, h: 7, name: 'Провал', air: false},
    old_way_2: {box: [-65, -8, -61, 2], y: O, h: 3, air: false},
    old_ledge: {box: [-65, 2, -61, 11], y: O - 4, h: 7, name: 'Карниз', air: false},
    old_way_3: {box: [-65, 11, -61, 31], y: O, h: 3, air: false},
    old_dead_end: {box: [-80, 19, -65, 22], y: O, h: 2.8, name: 'Тупик', air: false},
    old_way_4: {box: [-61, 28, -6.6, 31], y: O, h: 3, air: false},
    haulage: {box: [-6, 22, 21, 38], y: O, h: 4.6, name: 'Откаточный зал', kind: 'hall'},
    foot: {box: [21, 26, 27.4, 31], y: O, h: 3, name: 'Подножие лестницы'},
  }, [
    P.gap(-64, O, -40.6, -61, L - 0.4, -37.4, 'well'),
    P.door('old_lock_in', {side: 'S', at: -62.5, c: -36.8, wall: 0.6, y: O, w: 1.2, pair: 'old_lock_out'}),
    P.door('old_lock_out', {side: 'S', at: -62.5, c: -34, wall: 0.4, y: O, w: 1.2, pair: 'old_lock_in'}),
    P.door('haulage_door', {side: 'W', at: 29.5, c: -6.6, wall: 0.6, y: O}),
    P.gap(24.6, O, 15, 27.4, L - 0.4, 26, 'shaft'),
  ]);
  P.spot('hatch', 'old_lever', [-61, O + 1.25, -35.6], {normal: [-1, 0, 0], size: [0.3, 0.5], yaw: 90, name: 'Рычаг шлюза'});
  P.zone('air', 'crawl_air', [-64, O, -40.6], [-46, L + 1.9, -37.4]);
  // The pit and its way back: steps on the west side, up to the near edge.
  P.stairs('pit_steps', -64.4, O - 4, -8.4 - 0, 'N', 0.34, {w: 1.2, rail: false, step: 0.34, run: 0.4});
  P.ids.delete('solid:pit_steps_s1'); P.solids.pop();
  for (let i = 0; i < 12; i++) P.solid('stairs', [-65, O - 4, -8.6 - i * 0.44], [-64, O - 4 + (i + 1) * 0.31, -8.2 - i * 0.44], {id: `pit_step_${i + 1}`, style: 'pr_step'});
  // The ledge 0.75 m wide along the east wall; under it the same drop with steps back.
  P.solid('ledge', [-61.8, O - 4, 2], [-61, O, 11], {id: 'ledge', style: 'pr_ledge'});
  for (let i = 0; i < 12; i++) P.solid('stairs', [-65, O - 4, 7.8 - i * 0.44], [-64, O - 4 + (i + 1) * 0.31, 8.2 - i * 0.44], {id: `ledge_step_${i + 1}`, style: 'pr_step'});
  // The squeeze: rubble leaves 1.05 m between.
  P.solid('rubble', [-65, O, 13.4], [-63.6, O + 3, 16.6], {id: 'rubble_1', style: 'pr_rubble', seed: 4}); P.solid('rubble', [-62.5, O, 13.4], [-61, O + 3, 16.6], {id: 'rubble_2', style: 'pr_rubble', seed: 5});
  P.spot('npcdead', 'old_fugitive', [-78, O, 20.6], {yaw: 60, name: 'Беглец', note: 'Дверь в зал не заперта. Караульный ходит кругом.'});
  P.shelf('old_fugitive_things', -80, 20.4, -90, {y: O, w: 1.2, d: 0.5, h: 0.4, top: 0.4, name: 'Вещи беглеца', things: [['air', 0, -0.2], ['chip', 0.05, 0.3]]});
  P.zone('mine', 'old_zone', [-80, O - 4, -34], [-6.6, O + 3, 31]);
  // Steel frames where the branches leave the main way.
  const prop = (id, a, b) => P.solid('prop', a, b, {id, style: 'pr_prop'});
  prop('prop_dead_n', [-65.3, O, 19], [-65, O + 2.2, 19.22]); prop('prop_dead_s', [-65.3, O, 21.78], [-65, O + 2.2, 22]); prop('prop_dead_top', [-65.3, O + 2.2, 19], [-65, O + 2.8, 22]);
  prop('prop_way_n', [-61, O, 28], [-60.7, O + 2.2, 28.22]); prop('prop_way_s', [-61, O, 30.78], [-60.7, O + 2.2, 31]); prop('prop_way_top', [-61, O + 2.2, 28], [-60.7, O + 3, 31]);
  // The haulage hall: ore carts on rails as cover, a guard with a lamp.
  for (const [i, [x, z]] of [[-1, 26.4], [5.4, 33.4], [12, 26.6], [18, 33.2]].entries()) P.solid('cart', [x - 1.6, O, z - 0.95], [x + 1.6, O + 1.5, z + 0.95], {id: `cart_${i + 1}`, style: 'pr_cart', good: 'ore_fe'});
  P.solid('shelf', [9.6, O, 37.3], [14.2, O + 1.9, 37.94], {id: 'haul_rack', style: 'pr_robes', yaw: 0, kit: 'tools'});
  P.solid('shelf', [-0.6, O, 22.06], [4, O + 1.9, 22.7], {id: 'haul_rack_2', style: 'pr_robes', yaw: 180, kit: 'tools'});
  P.solid('drums', [15.4, O, 36.2], [18.4, O + 1.02, 37.8], {id: 'haul_drums', style: 'pr_drums'}); P.solid('drums', [6.2, O, 22.1], [9.2, O + 1.02, 23.3], {id: 'haul_drums_2', style: 'pr_drums'});
  P.guard('guard_haulage', 9, 30, 90, 'Караул откатки', {y: O, pose: 'walk', post: [9, O, 30], patrol: [[-3, 30], [18, 30]], lamp: true});
  P.zone('restricted', 'haulage_zone', [-6, O, 22], [21, O + 4.6, 38], {org: 'garrison'});
  // Up to the guards' office and out into the yard.
  P.building('up', {box: [20, -5.2, 33, 28], y: L - 0.4, h: 7.8, style: 'rock_in', kind: 'rockmass'}, {
    office: {box: [21, -4, 32, 4.6], y: OFFICE, h: 2.7, name: 'Нижний кабинет'},
  }, [
    // The shaft's own steps are its floor: a flat one across it would stop who goes back down.
    {...P.gap(24.6, L - 0.4, 5.2, 27.4, OFFICE + 2.7, 26, 'shaft'), walk: false},
    P.gap(25.2, OFFICE, 4.6, 26.8, OFFICE + 2.3, 5.2, 'door'), P.gap(25, OFFICE, -5.2, 27, OFFICE + 2.7, -4, 'gap')]);
  P.zone('air', 'shaft_air', [24.6, O, 5.2], [27.4, OFFICE + 2.7, 31]);
  P.stairs('up_stairs', 26, O, 25.36, 'N', OFFICE - O, {w: 2.6, base: O - 0.3});
  P.table('office_desk', 23.4, -0.6, [0.9, 2], {y: OFFICE, style: 'desk', things: [['keycard', 0.1, 0.3], ['cup', -0.1, -0.6]], name: 'Стол караула'});
  P.seat('office_seat', 22.4, -0.6, -90, {y: OFFICE, style: 'operator', exit: [22.4, 1.2]});
  P.solid('shelf', [21.06, OFFICE, 4.02], [24.28, OFFICE + 1.36, 4.58], {id: 'office_files', style: 'pr_files', yaw: 0});
  P.solid('table', [28.5, OFFICE, -1.5], [30.9, OFFICE + 0.92, 0.9], {id: 'office_plan', style: 'pr_plan'});
  P.solid('counter', [27.9, OFFICE, -3.98], [30.9, OFFICE + 0.88, -3.42], {id: 'office_side', style: 'pr_side', yaw: 180});
  P.locker('office_locker', 32, 2.6, 90, {y: OFFICE}); P.locker('office_locker_2', 32, 1.9, 90, {y: OFFICE});
  P.zone('restricted', 'office_zone', [21, OFFICE, -4], [32, OFFICE + 2.7, 4.6], {org: 'garrison'});
  // The hut over the last steps, its door to the yard.
  P.building('hut', {box: [24, -15.2, 28, -5.2], h: 3, style: 'pr_guard', y: 0}, {hut_room: {box: [24.6, -14.6, 27.4, -5.2], y: 0, h: 2.5, name: 'Выход', floor: false, air: false}},
    [P.door('hut_door', {side: 'W', at: -13.4, c: 24, wall: 0.6, lock: 'keycard'})]);
  P.solid('hutwall', [24.6, 0, -5.2], [27.4, 3, -4.8], {id: 'hut_back', style: 'pr_wall'});
  P.building('hut_under', {box: [24, -13, 28, -5.2], y: OFFICE - 0.4, h: -OFFICE + 0.4, style: 'rock_in', kind: 'rockmass'}, {hut_steps: {box: [24.6, -12.4, 27.4, -5.2], y: OFFICE, h: -OFFICE, air: false}}, []);
  P.stairs('hut_stairs', 26, OFFICE, -5.2, 'N', -OFFICE, {w: 2.7});
  P.floor('hut_floor', 24.6, -14.6, 27.4, -12.4, 0, {in: 'hut_room'});
  P.zone('air', 'hut_air', [24.6, OFFICE, -14.6], [27.4, 2.5, -5.2]);
  P.cuts.push([24.6, -12.4, 27.4, -5.2]);

  // The one-way drops and the jump.
  P.drops.push({from: [-45.3, L, -39.1], to: [-62.5, O, -39]}, {from: [-63, O, -14.6], to: [-63, O, -7.4]}, {from: [-63, O, -7.4], to: [-63, O - 4, -11]});
  P.guard('guard_gate', 6.2, 53, 180, 'Пост ворот', {suit: true});
  P.guard('guard_yard', 40, -12, 180, 'Обход двора', {suit: true, pose: 'walk', post: [40, 0, -12], patrol: [[40, -12], [40, 36], [-4, 40]]});
  for (const [x, z] of [[46, 44], [-46, -50], [46, -14], [-46, -2]]) P.mast(`mast_${x}_${z}`, x, z, 13);
  P.deco('waysign', {pos: [11, 0, 70], yaw: 180, lines: ['ТЮРЬМА «ТИШИНА»', 'Стой. Предъяви наряд.']});
  P.solid('waysign', [10.2, 0, 69.85], [11.8, 2.6, 70.15], {id: 'waysign_1', style: 'waysign', hidden: true});
  return P;
}
