// The settlement's freight yard: only lists are added to the settlement of
// mvp-places.json. It lies west of the landing corridor (x −150…−80, z
// 540…640): low, away from the pads and from the ships' way. Trucks come from
// the gate at [0, 760], go north along the east side, round, and stop with
// the nose to the south.
import {Place, roundPath} from './kit.mjs';

export function build() {
  const P = new Place('settlement', 'Грузовой двор', {radius: 900, walkable: 1300});
  // The ground becomes the plane of the settlement's floors: a truck drives
  // from the field to the road without a step (0.7 m at 640 m before).
  P.extra = (base) => ({flatten: {...base.flatten, height: Math.round((base.ground - 0.06) * 1000) / 1000, plane: true}});
  P.spot('gate', 'gate', [0, 0, 760], {yaw: 34});
  P.pave([-150, 546, -76, 622], [-102, 615, -76, 640]); P.lane(9.4, [[0, 760], [-87.6, 634.4]]); P.lane(12, [[0, 640], [0, 760]]);
  for (const [i, x] of [-122, -111].entries()) {
    const way = roundPath([[1.9, 758.7], [-85, 634], [-85, 550], [x, 550], [x, 588]]);
    const out = roundPath([[x, 588], [x, 605 + i * 3], [-94, 622], [-85.1, 643], [-1.9, 761.3]]);
    P.dock(`dock_${i + 1}`, x, 588, way, out);
  }
  for (const [i, x] of [-127.6, -116.5].entries()) P.solid('island', [x - 1.1, 0, 577], [x + 1.1, 0.16, 599], {id: `yard_island_${i + 1}`, style: 'kerb'});
  for (const [i, x, type] of [[1, -127.6], [2, -116.5, 'filler']]) {
    P.solid('console', [x + 0.5, 0.16, 587.6], [x + 1, 1.25, 588.4], {id: `loader_${i}_post`, style: 'post', yaw: -90});
    P.spot('loader', `loader_${i}`, [x + 1.05, 0.16, 588], {dock: `dock_${i}`, yaw: -90, ...(type ? {type} : {}), panel: [x + 1.05, 1.2, 588], drop: [x, 0.16, 581.6], tail: [x + 5.6, 1.2, 583.4]});
    P.sign(String(i), [x + 5.6, 0.02, 595.6], 'S', 2, 2, {ground: true});
  }
  // The water for the second bay: a tank and an arm on a column.
  P.solid('column', [-116.9, 0.16, 582.6], [-116.1, 5.3, 583.4], {id: 'yard_filler', style: 'column'});
  P.deco('fillarm', {id: 'loader_2', pos: [-111, 5, 583], side: -1});
  P.solid('tank', [-142.5, 0, 566], [-137.5, 4.6, 571], {id: 'yard_tank', style: 'tank', good: 'water', number: 1});
  P.deco('pipes', {id: 'yard_pipes', runs: [[[-140, 0.4, 571], [-140, 0.4, 574], [-116.5, 0.4, 574], [-116.5, 0.4, 582.6]]], rad: 0.12, legs: false});
  P.solid('pipe', [-137.5, 0, 573.8], [-128.8, 0.3, 574.2], {id: 'yard_pipe_guard', style: 'kerb'});
  // A shelter with the board and the exchange, crates beside the first bay.
  P.solid('wall', [-148, 0, 593.4], [-137, 3.3, 594], {id: 'yard_back', style: 'garagewall'});
  P.solid('canopy', [-148.4, 3.3, 593], [-136.6, 3.8, 599.4], {id: 'yard_roof', style: 'canopy'});
  for (const x of [-147.8, -137.4]) P.solid('column', [x - 0.15, 0, 598.6], [x + 0.15, 3.3, 598.9], {id: `yard_c_${x}`, style: 'column'});
  P.terminal('settlement_jobs', 'jobs', [-145, 1.45, 594.3], 'S', 'Наряды', {wall: true});
  P.terminal('settlement_market', 'market', [-140, 1.45, 594.3], 'S', 'Биржа «Купола»', {wall: true});
  P.npc('yard_foreman', -142.4, 595.6, 160, 'tablet', 'начальник двора', 'Клим Садко', {suit: true});
  P.npc('yard_loader', -130.4, 585, -90, 'work', 'грузчик', 'Ася Дром', {suit: true});
  P.crates('yard_stock', -133.6, 576, 2, 5, 2, ['food', 'parts', 'meds', 'metal'], {seed: 33});
  // Paint: the walkers' way from the shelter to the bays, the crates' field, the name at the way in.
  P.deco('zone', {min: [-148, 600], max: [-128.7, 601.8], fill: 0x2f5a40, line: 0.12});
  P.deco('zone', {min: [-134.6, 574.9], max: [-128.9, 581.8], text: 'ГРУЗ', yaw: 0, h: 0.8});
  P.deco('zone', {min: [-99, 572], max: [-93, 585], text: 'СТОЯНКА', yaw: 0, h: 0.9});
  P.deco('zone', {min: [-94, 612], max: [-80, 616], line: 0, text: 'ГРУЗОВОЙ ДВОР', yaw: 0, h: 1.5, ink: '#dfe3e6'});
  P.park('park_1', -96, 578, 180); P.charge('charge_1', -96, 570.6, 180);
  for (const [x, z] of [[-131, 603], [-104, 572], [-90, 606]]) P.mast(`yard_mast_${x}`, x, z, 5.6, 1);
  P.deco('waysign', {pos: [-22, 0, 752], yaw: 146, lines: ['ГРУЗОВОЙ ДВОР', 'Доки 1–2, вода']});
  P.solid('waysign', [-22.6, 0, 751.7], [-21.4, 2.6, 752.3], {id: 'yard_waysign', style: 'waysign', hidden: true});
  return P;
}
