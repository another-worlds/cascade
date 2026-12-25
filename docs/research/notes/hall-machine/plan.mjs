// The machine that carries things inside the pilot's hall: every size and speed once. Metres of the hall as in the game: x east, z south, y up from its floor.
import {readFileSync} from 'node:fs';
const json = (p) => JSON.parse(readFileSync(new URL('../../../../' + p, import.meta.url), 'utf8')), PORT = json('crates/cascade-core/data/mvp-hangars.json'), DEEP = json('apps/mvp/models/deep.json'), OWN = PORT.private;

export const HALL = {x: [DEEP.hall[0], DEEP.hall[2]], z: [DEEP.hall[1], DEEP.hall[3]], h: DEEP.h, truss: DEEP.h - 3.4, pipes: DEEP.h - 4.1, shelf: DEEP.shelf, field: DEEP.field, bay: DEEP.bay, things: DEEP.things};
export const PALLET = {w: PORT.pallet.w, l: PORT.pallet.l, h: PORT.pallet.h};
export const PLACE = {
  room: [25.33, -54.2], table: [25.33, -81.5], field: [59, -68], ramp: [59, -85.4], plate: [OWN.freight.at[0], OWN.freight.at[2]], bench: [63.6, -92.6], pod: [62.6, -65],
  // From the plate to the ramp round the cart of the workshop and the corner of the ship's pallet.
  way: [[OWN.freight.at[0], OWN.freight.at[2]], [OWN.freight.at[0], -79.6], [68.5, -79.6], [68.5, -85.4], [59, -85.4]],
  berths: OWN.vault.berths.map((x) => [x, OWN.vault.row - OWN.room.along]),
};
// Tonnes: the ship as the core flies it, its pallet and the rover; the module of an engine is a guess.
export const MASS = {ship: 40, pallet: 12, rover: 1.4, tray: 0.8, module: 2.2, crate: 1.25};
export const PEOPLE = [{name: 'мастерская', box: [57, -96, 80, -91.4]}, {name: 'тёплый угол', box: DEEP.shelf.slice(0, 4)}, {name: 'комната отдыха', box: [42, -44, 54, -38]}, {name: 'своя дверь', box: [-23, -41, -17, -38]}];
/** Four ways to do it. v, a of a move along x and z, of a lift; seconds to take hold and to let go. */
export const WAYS = {
  top: {name: 'Сверху: два моста на рельсах у стен', heavy: {x: {v: 1.5, a: 0.3}, z: {v: 1, a: 0.3}, y: {v: 0.4, a: 0.3}, hold: 6, off: 4, lift: 0.8, reach: 12}, light: {x: OWN.crane.pace, z: OWN.crane.pace, y: OWN.crane.hoist, hold: 3, off: 2, lift: 1.5, reach: 12}},
  side: {name: 'С боков: лапы из стен', arm: 14, light: {x: {v: 2, a: 0.8}, z: {v: 1, a: 0.5}, y: {v: 1, a: 0.8}, hold: 3, off: 2, lift: 1}},
  floor: {name: 'В полу: зажим в щели', shuttle: {v: 1.2, a: 0.3}, turn: 12, hold: 5, off: 3, slot: 0.35},
  room: {name: 'Вся комната ездит в своём прямоугольнике', box: [19, 31, 12.5], mass: 120, move: {v: 1, a: 0.2}, hold: 8, off: 8},
};
/** The push of the riding room (sheet 10 of the slit): the pallet out from under its roof. */
export const PUSH = {v: 1.5, a: 0.4};
export const MACHINE = {
  rail: {y: 21, h: 1.2}, heavy: {span: 58, gauge: 14, girder: 3.2, trolley: [13.5, 21], masts: {x: 4.4, z: 10, pocket: 0.52}, sections: 4, retracted: 6.2, cap: 90, own: 110, home: -44},
  light: {gauge: 4.4, girder: 2.4, mast: 5.6, cap: 20, own: 38, arm: 3.2, home: 88}, margin: 2, gaps: [24, 14, 7, 1.5], hard: 1.2, battery: 40,
};
export const CELL = {w: 21, h: 12.5, deep: 34, rail: 10.4, girder: 0.9, mast: 1.1, cap: 4, reach: [8.6, 14.5]};
