// Numbers the ship's marks tell. The doorway, the cells and the hatch are of
// src/ship.mjs; the limits are of this drawing (hangar.mjs: the lift takes
// 4 t in six boxes, the shop's hoist a block of 125 kg).
export const CARGO = {
  cells: 6, cell: 650,          // kg a cell: 4 000 kg of the lift over six, down to a round number
  block: 125,                   // kg, the heaviest block the shop takes
  door: [2.9, 1.6],             // m, the cargo doorway
  stand: 2.3,                   // m: the hatch at 3.5 m less the height hands work at, 1.2 m
};
