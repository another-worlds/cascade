// The settlement's freight yard: only lists are added to the settlement of
// mvp-places.json. It lies south-west of the landing field, just behind the
// end of the field's west wall (x −150…−76, z 566…652): low, away from the
// pads and from the ships' way. Trucks come from the gate at [0, 760], go
// north along the east side, round before the wall, and stop with the nose
// to the south.
import {Place, roundPath} from './kit.mjs';

export function build() {
  const P = new Place('settlement', 'Грузовой двор', {radius: 900, walkable: 1300});
  // The ground becomes the plane of the settlement's floors: a truck drives
  // from the field to the road without a step (0.7 m at 640 m before).
  P.extra = (base) => ({flatten: {...base.flatten, height: Math.round((base.ground - 0.06) * 1000) / 1000, plane: true}});
  P.spot('gate', 'gate', [0, 0, 760], {yaw: 34});
  P.pave([-150, 566, -76, 634], [-102, 627, -76, 652]); P.lane(9.4, [[0, 760], [-87.6, 646.4]]); P.lane(12, [[0, 566], [0, 760]]);
  for (const [i, x] of [-122, -111].entries()) {
    const way = roundPath([[1.9, 758.7], [-85, 646], [-85, 573], [x, 573], [x, 600]]);
    const out = roundPath([[x, 600], [x, 617 + i * 3], [-94, 634], [-85.1, 655], [-1.9, 761.3]]);
    P.dock(`dock_${i + 1}`, x, 600, way, out);
  }
  for (const [i, x] of [-127.6, -116.5].entries()) P.solid('island', [x - 1.1, 0, 589], [x + 1.1, 0.16, 611], {id: `yard_island_${i + 1}`, style: 'kerb'});
  for (const [i, x, type] of [[1, -127.6], [2, -116.5, 'filler']]) {
    P.solid('console', [x + 0.5, 0.16, 599.6], [x + 1, 1.25, 600.4], {id: `loader_${i}_post`, style: 'post', yaw: -90});
    P.spot('loader', `loader_${i}`, [x + 1.05, 0.16, 600], {dock: `dock_${i}`, yaw: -90, ...(type ? {type} : {}), panel: [x + 1.05, 1.2, 600], drop: [x, 0.16, 593.6], tail: [x + 5.6, 1.2, 595.4]});
    P.sign(String(i), [x + 5.6, 0.02, 607.6], 'S', 2, 2, {ground: true});
  }
  // The water for the second bay: a tank and an arm on a column.
  P.solid('column', [-116.9, 0.16, 594.6], [-116.1, 5.3, 595.4], {id: 'yard_filler', style: 'column'});
  P.deco('fillarm', {id: 'loader_2', pos: [-111, 5, 595], side: -1});
  P.solid('tank', [-142.5, 0, 578], [-137.5, 4.6, 583], {id: 'yard_tank', style: 'tank', good: 'water', number: 1});
  P.deco('pipes', {id: 'yard_pipes', runs: [[[-140, 0.4, 583], [-140, 0.4, 586], [-116.5, 0.4, 586], [-116.5, 0.4, 594.6]]], rad: 0.12, legs: false});
  P.solid('pipe', [-137.5, 0, 585.8], [-128.8, 0.3, 586.2], {id: 'yard_pipe_guard', style: 'kerb'});
  // A shelter with the board and the exchange, crates beside the first bay.
  P.solid('wall', [-148, 0, 605.4], [-137, 3.3, 606], {id: 'yard_back', style: 'garagewall'});
  P.solid('canopy', [-148.4, 3.3, 605], [-136.6, 3.8, 611.4], {id: 'yard_roof', style: 'canopy'});
  for (const x of [-147.8, -137.4]) P.solid('column', [x - 0.15, 0, 610.6], [x + 0.15, 3.3, 610.9], {id: `yard_c_${x}`, style: 'column'});
  P.terminal('settlement_jobs', 'jobs', [-145, 1.45, 606.3], 'S', 'Наряды', {wall: true});
  P.terminal('settlement_market', 'market', [-140, 1.45, 606.3], 'S', 'Биржа «Купола»', {wall: true});
  P.terminal('settlement_law', 'law', [-147.05, 1.45, 606.3], 'S', 'Гарнизон: штрафы', {wall: true});
  P.npc('yard_foreman', -142.4, 607.6, 160, 'tablet', 'начальник двора', 'Клим Садко', {suit: true});
  P.npc('yard_loader', -130.4, 597, -90, 'work', 'грузчик', 'Ася Дром', {suit: true});
  P.crates('yard_stock', -133.6, 588, 2, 5, 2, ['food', 'parts', 'meds', 'metal'], {seed: 33});
  // Paint: the walkers' way from the shelter to the bays, the crates' field, the name at the way in.
  P.deco('zone', {min: [-148, 612], max: [-128.7, 613.8], fill: 0x2f5a40, line: 0.12});
  P.deco('zone', {min: [-134.6, 586.9], max: [-128.9, 593.8], text: 'ГРУЗ', yaw: 0, h: 0.8});
  P.deco('zone', {min: [-99, 584], max: [-93, 597], text: 'СТОЯНКА', yaw: 0, h: 0.9});
  P.deco('zone', {min: [-94, 624], max: [-80, 628], line: 0, text: 'ГРУЗОВОЙ ДВОР', yaw: 0, h: 1.5, ink: '#dfe3e6'});
  P.park('park_1', -96, 590, 180); P.charge('charge_1', -96, 582.6, 180);
  for (const [x, z] of [[-131, 615], [-104, 584], [-90, 618]]) P.mast(`yard_mast_${x}`, x, z, 5.6, 1);
  P.deco('waysign', {pos: [-22, 0, 752], yaw: 146, lines: ['ГРУЗОВОЙ ДВОР', 'Доки 1–2, вода']});
  P.solid('waysign', [-22.6, 0, 751.7], [-21.4, 2.6, 752.3], {id: 'yard_waysign', style: 'waysign', hidden: true});
  // Signs for those who come out of the town on foot: two hang under the roof before the lock (its underside is at 3.7 m),
  // two large ones stand where the ways turn round the ends of the field's walls.
  P.deco('waysign', {pos: [-2.35, 0, 449.3], yaw: 0, hang: 3.7, k: 0.72, lines: ['→ Грузовой двор', '→ Наряды и биржа']});
  P.deco('waysign', {pos: [2.35, 0, 449.3], yaw: 0, hang: 3.7, k: 0.72, lines: ['← Гараж «Колесо»', '← Аренда машин']});
  for (const [id, x, z, yaw, lines] of [['yard', -72, 572, -43, ['→ ГРУЗОВОЙ ДВОР', '→ Наряды и биржа']], ['garage', 96, 573, 46, ['← ГАРАЖ «КОЛЕСО»', '← Аренда машин']]]) {
    P.deco('waysign', {pos: [x, 0, z], yaw, k: 1.8, lines});
    const a = yaw * Math.PI / 180;
    for (let i = 0; i < 7; i++) { const u = (i - 3) * 0.92, cx = x - Math.cos(a) * u, cz = z + Math.sin(a) * u; P.solid('waysign', [cx - 0.42, 0, cz - 0.42], [cx + 0.42, 4, cz + 0.42], {id: `walk_sign_${id}_${i + 1}`, style: 'waysign', hidden: true}); }
  }
  return P;
}
