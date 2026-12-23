// The everyday things of the places (`use` spots): light switches beside the
// doors, sinks and showers, hot water, stoves, fridges, drawers, medicine
// cabinets, fire extinguishers, radios, notes, bells, dice, pots with plants.
// gen-region.mjs calls `dress(P)` after a place's own module: whatever is not
// named by its point finds a free piece of wall by itself, off doors, windows,
// kiosks, furniture and people; if there is none, the generator stops.
//
//   {use, room, wall?: 'N' | 'S' | 'E' | 'W', u?: 0…1 along the wall (0.5),
//    at?: [x, y, z] the thing's foot, yaw?: degrees out of the wall, …data}
//
// The data of the spot: `use` its kind, `foot` the point of the wall (or of
// the table) under it, `yaw` out into the room, `pos` where the hand touches,
// `room` whose; the core reads `store` (litres: things can be put in and
// taken out, like a locker's), `price`, `stake`, `npc`, `note`, `aid`. Drawn by
// src/region/daily.mjs, run by crates/cascade-core/src/mvp/region/daily.rs.

/** w along the wall, d out of it, y its heights, at where the hand touches: [height, out]. `body`: what stops bodies. */
const FIX = {
  switch: {w: 0.14, d: 0.05, y: [1.12, 1.34], at: [1.23, 0.05], near: 0.1},
  sink: {w: 0.66, d: 0.50, y: [0, 1.95], at: [1.02, 0.30], body: [0, 0.92]},
  shower: {w: 1.0, d: 1.0, y: [0, 2.35], at: [1.12, 0.12], open: true},
  tea: {w: 0.80, d: 0.46, y: [0, 1.70], at: [1.10, 0.36], body: [0, 1.50]},
  stove: {w: 0.72, d: 0.56, y: [0, 1.35], at: [0.98, 0.30], body: [0, 0.92]},
  fridge: {w: 0.66, d: 0.64, y: [0, 1.80], at: [1.10, 0.66], body: [0, 1.76]},
  chest: {w: 0.82, d: 0.46, y: [0, 0.95], at: [0.66, 0.48], body: [0, 0.84]},
  medkit: {w: 0.50, d: 0.17, y: [1.18, 1.76], at: [1.46, 0.17]},
  fire: {w: 0.36, d: 0.24, y: [0.55, 1.75], at: [0.95, 0.13]},
  radio: {w: 0.40, d: 0.22, y: [1.20, 1.62], at: [1.42, 0.20]},
  note: {w: 0.26, d: 0.02, y: [1.24, 1.66], at: [1.45, 0.02], near: 0.14},
  stone: {w: 0.6, d: 0.5, y: [0, 0.16], at: [0.14, 0]},
  plant: {w: 0.52, d: 0.52, y: [0, 1.35], at: [0.62, 0.30], body: [0, 0.50]},
};
/** What stands on a table or a counter: its touch over the foot. */
const TOP = {bell: 0.06, dice: 0.03, note: 0.012, radio: 0.12, stove: 0.05, tea: 0.22};
const SIDES = {N: {ax: 2, s: -1, yaw: 180}, S: {ax: 2, s: 1, yaw: 0}, W: {ax: 0, s: -1, yaw: -90}, E: {ax: 0, s: 1, yaw: 90}};
const r2 = (v) => Math.round(v * 1000) / 1000;
const RAD = Math.PI / 180;

const FOOD = [['ration', 0, 0], ['ration', 0, 0], ['bottle', 0, 0]];
/** What stands where. `t`: things inside [kind, more]. */
const HOUSE = {
  hub: [
    {use: 'radio', room: 'hub_lobby', wall: 'N', u: 0.5}, {use: 'fire', room: 'hub_lobby', wall: 'S', u: 0.1}, {use: 'plant', room: 'hub_lobby', wall: 'E', u: 0.25}, {use: 'note', room: 'hub_lobby', note: 'hub_lost'},
    {use: 'sink', room: 'hub_lockers', wall: 'N', u: 0.5}, {use: 'shower', room: 'hub_lockers', wall: 'N', u: 0.95}, {use: 'note', room: 'hub_lockers', note: 'hub_locker'},
    {use: 'tea', room: 'hub_canteen', wall: 'S', u: 0.2, price: 1}, {use: 'stove', room: 'hub_canteen', wall: 'S', u: 0.12}, {use: 'fridge', room: 'hub_canteen', wall: 'W', u: 0.3, t: FOOD}, {use: 'medkit', room: 'hub_canteen'}, {use: 'fire', room: 'hub_canteen'}, {use: 'bell', at: [-54.2, 1.02, -40.85], yaw: 180, npc: 'hub_cook'},
    {use: 'tea', room: 'hub_control', wall: 'W', u: 0.5}, {use: 'chest', room: 'hub_control', t: [['battery'], ['chip', {name: 'Чип со сводкой смены'}]]}, {use: 'note', room: 'hub_control', note: 'hub_control'},
  ],
  icework: [
    {use: 'radio', room: 'office'}, {use: 'fire', room: 'office'}, {use: 'chest', room: 'office', t: [['wrench'], ['cup', {name: 'Синяя кружка', ml: 0, owner: 'player'}]]}, {use: 'note', room: 'office', note: 'ice_pump'},
    {use: 'tea', room: 'crew', wall: 'N', u: 0.75}, {use: 'stove', room: 'crew', wall: 'N', u: 0.9}, {use: 'fridge', room: 'crew', t: FOOD}, {use: 'sink', room: 'crew'}, {use: 'medkit', room: 'crew'}, {use: 'shower', room: 'crew'}, {use: 'note', room: 'crew', note: 'ice_crew'},
  ],
  smelter: [
    {use: 'chest', room: 'office', t: [['battery'], ['medpen']]}, {use: 'medkit', room: 'office'}, {use: 'note', room: 'office', note: 'smelter_office'},
    {use: 'tea', room: 'rest', wall: 'N', u: 0.45, price: 1}, {use: 'stove', room: 'rest', wall: 'N', u: 0.4}, {use: 'fridge', room: 'rest', wall: 'N', u: 0.55, t: FOOD}, {use: 'sink', room: 'rest', wall: 'E'}, {use: 'shower', room: 'rest', wall: 'N', u: 0.95}, {use: 'radio', room: 'rest'}, {use: 'fire', room: 'rest'}, {use: 'plant', room: 'rest'}, {use: 'note', room: 'rest', note: 'smelter_rest'},
  ],
  works: [
    {use: 'fire', room: 'fitters'}, {use: 'sink', room: 'fitters'}, {use: 'radio', room: 'fitters'}, {use: 'note', room: 'fitters', note: 'works_fitters'},
    {use: 'note', room: 'range', note: 'works_range'},
    {use: 'tea', room: 'crew', wall: 'W', u: 0.75, price: 1}, {use: 'stove', room: 'crew', wall: 'W', u: 0.65}, {use: 'fridge', room: 'crew', wall: 'W', u: 0.85, t: FOOD}, {use: 'medkit', room: 'crew'}, {use: 'chest', room: 'crew', t: [['part'], ['tester']]}, {use: 'plant', room: 'crew'}, {use: 'shower', room: 'crew', wall: 'E', u: 0.5}, {use: 'radio', room: 'crew'}, {use: 'note', room: 'crew', note: 'works_crew'},
  ],
  farm: [
    {use: 'fire', room: 'packing'}, {use: 'note', room: 'packing', note: 'farm_packing'},
    {use: 'sink', room: 'nursery'}, {use: 'plant', room: 'nursery'}, {use: 'plant', room: 'nursery', wall: 'S', u: 0.8}, {use: 'note', room: 'nursery', note: 'farm_nursery'},
    {use: 'tea', room: 'commons', wall: 'S', u: 0.5}, {use: 'stove', room: 'commons', at: [26.4, 0.95, -25.02], yaw: 180}, {use: 'fridge', room: 'commons', t: FOOD}, {use: 'radio', room: 'commons'}, {use: 'medkit', room: 'commons'}, {use: 'chest', room: 'commons', t: [['cup'], ['medpen']]}, {use: 'plant', room: 'commons'}, {use: 'note', room: 'commons', note: 'farm_commons'},
  ],
  camp: [
    {use: 'chest', room: 'sleep', t: [['battery'], ['bottle']]}, {use: 'sink', room: 'sleep'}, {use: 'note', room: 'sleep', note: 'camp_sleep'},
    {use: 'stove', room: 'mess', at: [-6.76, 0.9, -21.6], yaw: 90}, {use: 'tea', room: 'mess'}, {use: 'radio', room: 'mess'}, {use: 'medkit', room: 'mess'}, {use: 'fire', room: 'mess'}, {use: 'note', room: 'mess', note: 'camp_mess'}, {use: 'dice', room: 'mess', at: [-15.0, 0.76, -22.4], yaw: 0, npc: 'camp_player', stake: 10},
    {use: 'fire', room: 'tools'}, {use: 'note', room: 'tools', note: 'camp_tools'},
  ],
  garrison: [
    {use: 'bell', room: 'duty', at: [-8.55, 1.05, -27.4], yaw: -90, npc: 'duty_officer'}, {use: 'fire', room: 'duty'}, {use: 'note', room: 'duty', note: 'garrison_duty'},
    {use: 'medkit', room: 'armoury'}, {use: 'note', room: 'armoury', note: 'garrison_arms'},
    {use: 'stove', room: 'mess', at: [-31.6, 0.94, -32.4], yaw: -90}, {use: 'tea', room: 'mess'}, {use: 'radio', room: 'mess'}, {use: 'fridge', room: 'mess', t: FOOD}, {use: 'note', room: 'mess', note: 'garrison_mess'},
    {use: 'sink', room: 'cell'}, {use: 'note', room: 'cell', note: 'garrison_cell'},
    {use: 'sink', room: 'bunks'}, {use: 'shower', room: 'bunks'}, {use: 'chest', room: 'bunks', t: [['battery'], ['ration']]}, {use: 'radio', room: 'bunks'}, {use: 'note', room: 'bunks', note: 'garrison_bunks'},
    {use: 'fire', room: 'stores'}, {use: 'note', room: 'stores', note: 'garrison_stores'},
  ],
  prison: [
    {use: 'bell', room: 'gate_room', at: [-12.75, 1.05, 45.4], yaw: -90, npc: 'gate_clerk'}, {use: 'fire', room: 'gate_room'}, {use: 'note', room: 'gate_room', note: 'prison_gate'},
    {use: 'tea', room: 'hall'}, {use: 'note', room: 'hall', note: 'prison_hall'},
    {use: 'stove', room: 'guard_mess', at: [44.83, 1.05, -25.6], yaw: 90}, {use: 'tea', room: 'guard_mess'}, {use: 'fridge', room: 'guard_mess', t: FOOD}, {use: 'radio', room: 'guard_mess'}, {use: 'medkit', room: 'guard_mess'}, {use: 'note', room: 'guard_mess', note: 'prison_mess'},
    {use: 'sink', room: 'guard_bunks'}, {use: 'shower', room: 'guard_bunks'}, {use: 'chest', room: 'guard_bunks', t: [['battery'], ['cup']]},
    {use: 'chest', room: 'warden', t: [['chip', {name: 'Чип с личными делами'}], ['medpen']]}, {use: 'plant', room: 'warden'}, {use: 'note', room: 'warden', note: 'prison_warden'},
    ...[1, 2, 3, 4, 5, 6].map((i) => ({use: 'sink', room: `cell_${i}`})), ...[1, 2, 3, 4].map((i) => ({use: 'note', room: `cell_${i}`, note: `prison_cell_${i}`})),
    {use: 'radio', room: 'mess'}, {use: 'note', room: 'mess', note: 'prison_board'}, {use: 'stove', room: 'mess'},
    {use: 'sink', room: 'wash'}, {use: 'shower', room: 'wash'}, {use: 'shower', room: 'wash'},
    {use: 'chest', room: 'office', t: [['medpen'], ['battery']]}, {use: 'note', room: 'office', note: 'prison_office'},
  ],
  raiders: [
    {use: 'stove', room: 'den', at: [-42.88, 0.92, -38.0], yaw: -90}, {use: 'tea', room: 'den'}, {use: 'fridge', room: 'den', t: FOOD}, {use: 'radio', room: 'den'}, {use: 'chest', room: 'den', t: [['chip', {name: 'Чип с чужими маршрутами'}], ['medpen']]}, {use: 'note', room: 'den', note: 'raiders_den'}, {use: 'dice', room: 'den', at: [-34.0, 0.76, -36.0], yaw: 0, npc: 'raiders_player', stake: 25},
    {use: 'bell', room: 'market_room', at: [-20.0, 1.02, -39.35], yaw: 180, npc: 'raiders_fence'}, {use: 'fire', room: 'market_room'}, {use: 'note', room: 'market_room', note: 'raiders_hold'},
  ],
  hostel: [
    {use: 'note', room: 'bunks', note: 'hostel_bunks'},
    {use: 'stove', room: 'common', at: [5.55, 0.9, -4.9], yaw: 180}, {use: 'tea', room: 'common', at: [4.7, 0.9, -4.95], yaw: 180}, {use: 'medkit', room: 'common'}, {use: 'fire', room: 'common'}, {use: 'note', room: 'common', note: 'hostel_common'}, {use: 'radio', room: 'common'},
  ],
  garage: [
    {use: 'fire', wall: 'W', at: [14.4, 0, 7.9], yaw: 90}, {use: 'radio', at: [13.5, 0.9, -5.5], yaw: 0}, {use: 'note', at: [12.0, 0.9, -5.0], yaw: 180, note: 'garage_bench'}, {use: 'tea', at: [13.98, 0, -3.2], yaw: 90, free: true},
  ],
  // Under a flat stone behind the relay: what the note in the camp tells of.
  relay: [{use: 'note', at: [0.55, 1.6, -0.8], yaw: 180, pin: true, note: 'relay_box'}, {use: 'stone', at: [2.2, 0, -8.2], yaw: 180, t: [['battery'], ['medpen'], ['crystal', {good: 'crystal', quality: 720}]]}],
  stash: [
    {use: 'tea', room: 'stash_room'}, {use: 'radio', room: 'stash_room'}, {use: 'chest', room: 'stash_room', t: [['medpen'], ['battery']]}, {use: 'note', room: 'stash_room', note: 'stash_wall'}, {use: 'sink', room: 'stash_room'}, {use: 'fire', room: 'stash_store'},
  ],
};
/** Edges where the view is worth it (`lean` spots, src/region/lean.mjs): a point of the edge, where one looks, its name. */
export const VIEWS = {
  garrison: [{id: 'garrison_view', pos: [-40, 10.4, 36.075], yaw: 0, name: 'Вышка Кордона'}, {id: 'garrison_view_road', pos: [-36.075, 10.4, 38.4], yaw: -90, name: 'Вышка Кордона: дорога'}],
  prison: [{id: 'prison_view', pos: [-40, 12.4, 36.075], yaw: 0, name: 'Вышка «Тишины»'}, {id: 'prison_view_road', pos: [-36.075, 12.4, 38.4], yaw: -90, name: 'Вышка «Тишины»: дорога'}, {id: 'prison_well', pos: [20.8, 1.1, -38.55], yaw: 0, name: 'Колодец в карьер'}],
  relay: [{id: 'relay_view', pos: [0, 1.4, -5.95], yaw: 0, name: 'Релейная: весь район'}, {id: 'relay_view_w', pos: [-5.95, 1.4, 0], yaw: 90, name: 'Релейная: запад'}, {id: 'relay_view_e', pos: [5.95, 1.4, 0], yaw: -90, name: 'Релейная: восток'}],
};
/** What the looks draw on a wall and the data does not know (src/region/looks): [x0, z0, x1, z1]; a switch under a rib is not seen (tools/check-seen.mjs). */
const RIBS = {
  garrison: Array.from({length: 12}, (_, i) => -42.8 + i * 5.2).flatMap((x) => [[x - 0.16, -38, x + 0.16, -37.82], [x - 0.16, -35.78, x + 0.16, -35.6]]),
  raiders: [-24, -20, -16, -12].flatMap((x) => [[x - 0.11, -43.2, x + 0.11, -43.05], [x - 0.11, -30.95, x + 0.11, -30.8]]),
};
/** Whose the things in the fridges and drawers are (an organisation of the district). */
const OWNER = {hub: 'pereval', icework: 'kupol', smelter: 'pereval', works: 'pereval', farm: 'free', camp: 'free', garrison: 'garrison', prison: 'garrison', raiders: 'rust', hostel: 'kupol', garage: 'kupol', stash: 'rust'};

const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const over = (a, b, e = 0) => [0, 1, 2].every((i) => a.min[i] < b.max[i] - e && a.max[i] > b.min[i] + e);

/** What the fixtures must keep clear of in a place. */
function sceneOf(P) {
  const walls = P.solids.filter((s) => !s.ghost && s.kind !== 'glass'), stands = [], keep = [];
  for (const t of P.terminals) {
    const f = t.facing, y = t.floor ?? 0, w = [Math.abs(f[2]) * 0.86, Math.abs(f[0]) * 0.86], a = [t.pos[0] - f[0] * 0.6, t.pos[2] - f[2] * 0.6], b = [t.pos[0] + f[0] * 0.9, t.pos[2] + f[2] * 0.9];
    keep.push({min: [Math.min(a[0], b[0]) - w[0], y, Math.min(a[1], b[1]) - w[1]], max: [Math.max(a[0], b[0]) + w[0], y + 2.3, Math.max(a[1], b[1]) + w[1]], who: t.id});
  }
  for (const s of P.spots) {
    const p = s.pos, box = (r, y0, y1) => ({min: [p[0] - r, y0, p[2] - r], max: [p[0] + r, y1, p[2] + r], who: s.id});
    if (s.kind === 'npc' || s.kind === 'guard') stands.push({p, r: 0.52, who: s.id});
    else if (s.kind === 'door') { const x = s.axis === 'x'; keep.push({min: [s.min[0] - (x ? 0.12 : 1.0), s.min[1], s.min[2] - (x ? 1.0 : 0.12)], max: [s.max[0] + (x ? 0.12 : 1.0), s.max[1], s.max[2] + (x ? 1.0 : 0.12)], who: s.id, door: true}); }
    else if (s.kind === 'seat' || s.kind === 'bed') stands.push({p: s.exit, r: 0.42, who: s.id});
    else if (['tap', 'locker', 'bench', 'stand', 'hatch', 'shelf', 'machine', 'intake', 'loader'].includes(s.kind)) { const f = [-Math.sin((s.yaw ?? 0) * RAD), -Math.cos((s.yaw ?? 0) * RAD)], c = [p[0] + f[0] * 0.35, 0, p[2] + f[1] * 0.35]; keep.push({min: [c[0] - 0.42, p[1] - 1.4, c[2] - 0.42], max: [c[0] + 0.42, p[1] + 0.8, c[2] + 0.42], who: s.id}); void box; }
  }
  for (const [x0, z0, x1, z1] of RIBS[P.id] ?? []) keep.push({min: [x0, 0, z0], max: [x1, 2.64, z1], who: 'a rib of the wall'});
  return {walls, stands, keep, own: []};
}

/** Why a fixture cannot hang there, or null. */
function clash(P, S, r, side, F, u, solid) {
  const {ax, s} = SIDES[side], ua = ax === 0 ? 2 : 0, c = s > 0 ? r.max[ax] : r.min[ax], y = r.min[1], hw = F.w / 2;
  if (u - hw < r.min[ua] + 0.02 || u + hw > r.max[ua] - 0.02) return 'the corner';
  const box = (u0, u1, y0, y1, d0, d1) => { const min = [0, y + y0, 0], max = [0, y + y1, 0]; min[ua] = u0; max[ua] = u1; const a = c - s * d0, b = c - s * d1; min[ax] = Math.min(a, b); max[ax] = Math.max(a, b); return {min, max}; };
  // A whole wall behind it.
  const n = Math.max(2, Math.ceil(F.w / 0.12)), q = [0, 0, 0];
  for (let i = 0; i <= n; i++) for (const v of [F.y[0] + 0.03, (F.y[0] + F.y[1]) / 2, F.y[1] - 0.03]) {
    q[ua] = u - hw + F.w * i / n; q[1] = y + v; q[ax] = c + s * 0.04;
    if (!S.walls.some((w) => [0, 1, 2].every((k) => q[k] >= w.min[k] - 1e-6 && q[k] <= w.max[k] + 1e-6))) return 'no wall';
  }
  const m = F.near ?? 0.06, body = box(u - hw - m, u + hw + m, F.y[0], F.y[1], 0.012, F.d + 0.02);
  const front = F.open ? box(u - 0.3, u + 0.3, 0.4, 1.75, F.d - 0.1, F.d + 0.5) : box(u - 0.31, u + 0.31, 0.4, 1.75, F.d + 0.02, F.d + 0.66);
  for (const w of S.walls) { if (over(body, w, 0.008)) return w.id; if (over(front, w, 0.008)) return `${w.id} before it`; }
  for (const k of S.keep) { if (over(body, k, 0.01)) return k.who; if (solid && k.door && over(front, k, 0.5)) return k.who; }
  const at = [0, 0, 0]; at[ua] = u;
  for (const k of S.stands) {
    if (Math.abs(k.p[1] - y) > 1.2) continue;
    const du = Math.max(0, Math.abs(k.p[ua] - u) - hw), dd = Math.abs(k.p[ax] - c), dv = Math.max(0, dd - F.d);
    if (Math.hypot(du, dv) < k.r * (solid ? 1 : 0.35)) return k.who;
    if (Math.hypot(k.p[ua] - u, dd - F.d - 0.34) < 0.42) return `${k.who} before it`;
  }
  // Somebody can come and stand before it.
  const fr = [0, 0]; fr[ua ? 1 : 0] = u; fr[ax ? 1 : 0] = c - s * (F.open ? F.d - 0.15 : F.d + 0.45);
  let come = false;
  for (let i = -2; i <= 2 && !come; i++) for (let j = -2; j <= 2 && !come; j++) come = (S.walk.seen.get((Math.round(fr[0] / S.walk.S) + i) * 65536 + Math.round(fr[1] / S.walk.S) + j) ?? []).some((h) => Math.abs(h - y) < 0.1);
  if (!come) return 'nobody comes there';
  for (const o of S.own) { if (over(body, o.body, 0)) return o.id; if (o.solid && over(front, o.body, 0.01)) return `${o.id} before it`; if (solid && over(body, o.front, 0.01)) return `before ${o.id}`; }
  return {body, front, c, ua, ax, s, y}; // it fits
}

export const dressed = (id) => !!HOUSE[id];
/** `walk`: what checkPlace answered for the place without them: the cells one can come to. */
export function dress(P, walk) {
  const list = HOUSE[P.id];
  const rooms = Object.fromEntries(P.rooms.map((r) => [r.id, r]));
  const S = {...sceneOf(P), walk}, count = {}, faults = [];
  const put = (o, r, side, u, got) => {
    const F = FIX[o.use], yaw = SIDES[side].yaw, foot = [0, got.y, 0], id = o.id;
    foot[got.ua] = u; foot[got.ax] = got.c;
    const out = [0, 0, 0]; out[got.ax] = -got.s;
    add(o, id, foot, yaw, [foot[0] + out[0] * F.at[1], got.y + F.at[0], foot[2] + out[2] * F.at[1]], r.id);
    if (F.body) P.solid('fixture', [got.body.min[0] + (got.ua === 0 ? 0.06 : 0), got.y + F.body[0], got.body.min[2] + (got.ua === 2 ? 0.06 : 0)], [got.body.max[0] - (got.ua === 0 ? 0.06 : 0), got.y + F.body[1], got.body.max[2] - (got.ua === 2 ? 0.06 : 0)], {id: `${id}_body`, style: 'none', hidden: true});
    S.own.push({id, body: got.body, front: got.front, solid: !!F.body || F.open});
  };
  const add = (o, id, foot, yaw, pos, room) => {
    const {use, room: _r, wall: _w, u: _u, at: _a, id: _i, yaw: _y, t, ...more} = o, own = OWNER[P.id];
    const store = {fridge: 90, chest: 60, medkit: 12, stone: 14, fire: 6}[use];
    P.spot('use', id, pos, {use, foot: foot.map(r2), yaw, ...(room ? {room} : {}), ...(store ? {store, ...(use === 'stone' || use === 'fire' ? {} : {owner: own}), things: (t ?? (use === 'medkit' ? [['medpen'], ['medpen']] : use === 'fire' ? [['extinguisher']] : [])).map(([kind, x]) => ({kind, ...(x && typeof x === 'object' ? x : {})}))} : {}), ...(use === 'medkit' ? {aid: true} : {}), ...more});
  };
  const name = (o) => { const k = `${o.room ?? P.id}_${o.use}`; count[k] = (count[k] ?? 0) + 1; return `${P.id === 'prison' || !o.room || o.room.startsWith(P.id) ? '' : `${P.id}_`}${k}${count[k] > 1 ? `_${count[k]}` : ''}`; };
  // Light switches: inside every room with walls, beside its doors, at the hand's height.
  for (const r of P.rooms) {
    if (r.kind !== 'room' || P.id === 'prison' && /^old_|stair|steps|foot|cell|corridor/.test(r.id)) continue;
    const doors = P.spots.filter((s) => s.kind === 'door' && Math.abs(s.min[1] - r.min[1]) < 0.3);
    let n = 0;
    for (const [side, {ax, s}] of Object.entries(SIDES)) {
      const c = s > 0 ? r.max[ax] : r.min[ax], ua = ax === 0 ? 2 : 0;
      for (const d of doors) {
        if (Math.abs(d.pos[ax] - c) > 0.7 || d.pos[ua] < r.min[ua] || d.pos[ua] > r.max[ua] || (d.axis === 'x') !== (ua === 0) || n >= 2) continue;
        let done = false;
        for (let k = 0; k < 12 && !done; k++) for (const q of [1, -1]) {
          const u = (q > 0 ? d.max[ua] : d.min[ua]) + q * (0.24 + k * 0.08), got = clash(P, S, r, side, FIX.switch, u, false);
          if (typeof got === 'string') continue;
          put({use: 'switch', box: [r.min.map(r2), r.max.map(r2)], id: `${P.id === 'prison' ? 'pr_' : ''}${r.id.startsWith(P.id) || P.id === 'prison' ? '' : `${P.id}_`}${r.id}_switch_${++n}`}, r, side, u, got); done = true; break;
        }
      }
    }
    // A room without a door of its own (the hostel's bedroom): beside its gap, given by hand below.
    if (!n && !P.noSwitch?.includes(r.id)) (P.dark ??= []).push(r.id);
  }
  for (const o0 of list ?? []) {
    const o = {...o0}; o.id ??= name(o);
    if (o.at) {
      const F = FIX[o.use], f = [-Math.sin(o.yaw * RAD), -Math.cos(o.yaw * RAD)], top = TOP[o.use];
      const pos = o.pin ? o.at : top !== undefined && o.at[1] > 0.3 ? [o.at[0], o.at[1] + top, o.at[2]] : [o.at[0] + f[0] * F.at[1], o.at[1] + F.at[0], o.at[2] + f[1] * F.at[1]];
      const {pin, ...rest} = o;
      add({...rest, on: pin ? 'wall' : o.at[1] > 0.3 ? 'top' : 'floor'}, o.id, o.at, o.yaw, pos, o.room);
      if (F?.body && o.at[1] < 0.3) { const a = Math.abs(f[0]) > 0.5, w = F.w / 2, c = [o.at[0] + f[0] * F.d / 2, o.at[2] + f[1] * F.d / 2]; P.solid('fixture', [c[0] - (a ? F.d / 2 : w), o.at[1], c[1] - (a ? w : F.d / 2)], [c[0] + (a ? F.d / 2 : w), o.at[1] + F.body[1], c[1] + (a ? w : F.d / 2)], {id: `${o.id}_body`, style: 'none', hidden: true}); }
      continue;
    }
    const r = rooms[o.room], F = FIX[o.use];
    if (!r) throw new Error(`${P.id}: no room ${o.room} for ${o.use}`);
    const h = hash(o.id), all = o.wall ? [o.wall] : ['N', 'E', 'S', 'W'].map((_, i, a) => a[(i + h) % 4]);
    let done = false, why = [];
    for (const side of all) {
      const ua = SIDES[side].ax === 0 ? 2 : 0, L = r.max[ua] - r.min[ua], mid = r.min[ua] + L * (o.u ?? 0.15 + 0.7 * ((h >> 5) % 97) / 96);
      for (let k = 0; k * 0.1 < L && !done; k++) for (const q of k ? [1, -1] : [1]) {
        const got = clash(P, S, r, side, F, mid + q * k * 0.1, !!F.body || !!F.open);
        if (typeof got === 'string') { why.push(got); continue; }
        put(o, r, side, r2(mid + q * k * 0.1), got); done = true; break;
      }
      if (done) break;
    }
    if (!done) faults.push(`${o.id}: no free wall in ${o.room} (${[...new Set(why)].slice(0, 6).join(', ')})`);
  }
  // Edges with a view: the edge is there, and somebody can come and stand before it.
  for (const v of VIEWS[P.id] ?? []) {
    const o = [Math.sin(v.yaw * RAD), Math.cos(v.yaw * RAD)], at = [v.pos[0] + o[0] * 0.42, v.pos[2] + o[1] * 0.42], near = (a, i) => a.min[i] - 0.1 < v.pos[i] && a.max[i] + 0.1 > v.pos[i];
    if (!P.solids.some((s) => !s.ghost && Math.abs(s.max[1] - v.pos[1]) < 0.02 && near(s, 0) && near(s, 2))) faults.push(`${v.id}: no edge at ${v.pos}`);
    let come = false;
    for (let i = -2; i <= 2 && !come; i++) for (let j = -2; j <= 2 && !come; j++) come = (walk.seen.get((Math.round(at[0] / walk.S) + i) * 65536 + Math.round(at[1] / walk.S) + j) ?? []).some((h) => v.pos[1] - h > 0.8 && v.pos[1] - h < 1.25);
    if (!come) faults.push(`${v.id}: nobody comes there`);
    P.spot('lean', v.id, v.pos, {yaw: v.yaw, name: v.name});
  }
  if (faults.length) throw new Error(`${P.id}:\n  ${faults.join('\n  ')}`);
}
