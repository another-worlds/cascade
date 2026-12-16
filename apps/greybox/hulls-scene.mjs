// The hull shop of the mayor's town, in the world (Misha's slice, a proposal). The numbers are
// `district-model.mjs`'s (`d.hulls`); this file only draws them and reads them out.
// A STUB: the hall, the yard of metal, the rail with its train, the people and the transporter are not drawn yet.
import { LAND } from './town-kit.mjs';

// The way of a hull from the jig to the slip of the shuttle works: out of the west gate, along the north road, then
// down the lane of the gate of the shuttle works to the slip. In the jig the nose looks west; on the slip, north.
export const HULL_WAY = [[LAND.jig.x, LAND.jig.z], [LAND.slip.x, LAND.jig.z], [LAND.slip.x, LAND.slip.z]];

export function buildHullShop() {
  return {tick() {}, label() { return null; }, can() { return false; }, use() { return ''; }, place() { return null; }, boards() {}, WAY: HULL_WAY};
}
