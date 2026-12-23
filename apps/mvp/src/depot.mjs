// The rooms of the district that are built and lit in Blender. The distribution
// centre «Перевал»: the hall, a yard of containers under a roof (models/make_depot.py,
// depot.json), its gate house (models/make_lobby.py, lobby.json), its canteen
// (models/make_canteen.py, canteen.json), its locker room
// (models/make_lockers.py, lockers.json) and the control room over the hall
// (models/make_control.py, control.json) with its map and its hall in light
// (holo.mjs). And the rooms of the works «Север»: the fitters' room
// (models/make_fitters.py, fitters.json) with the arc of its welding booth
// (weld.mjs), the firing range (models/make_range.py, range.json).
// The district (src/region/) draws the rest of the place and all that moves
// in these rooms: doors, belts, parcels, crates, slides, terminals, boards,
// people. They take the light from the specks of the same bake.
//
// The branch of the district plugs it in (src/region/places.mjs):
//
//   import * as depot from '../depot.mjs';
//   import {dark} from './air.mjs';
//   register({lit: depot.lit, after: depot.after});
//   depot.plug({dark, moving});
//
// and `breathe()` of pieces.mjs keeps the kits a place has already got.
// dark.of(place) → [{key: 'place/room', k: 0 lit … 1 dark}]: whose light a
// switch has put out. moving() → [[x, y, z, kind]]: what goes in the hall now, for
// the map and the light of the control room (holo.mjs).
import {addKit, buildKit} from './kit.mjs';
import {buildHolo} from './holo.mjs';
import {buildWeld} from './weld.mjs';
import hallParts from '../models/depot_parts.bin';
import hallLight from '../models/depot_light.webp';
import hallHead from '../models/depot_parts.json';
import lobbyParts from '../models/lobby_parts.bin';
import lobbyLight from '../models/lobby_light.webp';
import lobbyHead from '../models/lobby_parts.json';
import messParts from '../models/canteen_parts.bin';
import messLight from '../models/canteen_light.webp';
import messHead from '../models/canteen_parts.json';
import lockParts from '../models/lockers_parts.bin';
import lockLight from '../models/lockers_light.webp';
import lockHead from '../models/lockers_parts.json';
import ctrlParts from '../models/control_parts.bin';
import ctrlLight from '../models/control_light.webp';
import ctrlHead from '../models/control_parts.json';
import fitParts from '../models/fitters_parts.bin';
import fitLight from '../models/fitters_light.webp';
import fitHead from '../models/fitters_parts.json';
import rangeParts from '../models/range_parts.bin';
import rangeLight from '../models/range_light.webp';
import rangeHead from '../models/range_parts.json';

addKit('depot', [hallParts, hallLight, hallHead]);
addKit('lobby', [lobbyParts, lobbyLight, lobbyHead]);
addKit('canteen', [messParts, messLight, messHead]);
addKit('lockers', [lockParts, lockLight, lockHead]);
addKit('control', [ctrlParts, ctrlLight, ctrlHead]);
addKit('fitters', [fitParts, fitLight, fitHead]);
addKit('range', [rangeParts, rangeLight, rangeHead]);

/**
 * `mine`: what the model draws instead of the place's own pieces; `top`: its ceiling, when it is higher than the
 * room's box; `beds`: its trays, by the name of the bed (the plants in them stay the place's own), `earth`: how high
 * the earth lies in them, `ends`: how much of a tray's ends is taken by the model; `bare`: the place's boards and
 * floors the room does without; `sun`: how much of the sun comes in (only the hall has open gates: the sun stands low in
 * the south, and a wall whose lining is not drawn throws no shadow, so a closed room must take none); `more`: what
 * else moves in it, (group, hooks) → {update(dt, eye)}.
 */
const ROOMS = {
  hub: [
    {kit: 'depot', room: 'hub_hall', sun: 0.4, mine: (s) => s.style === 'rack' || /^(stack|mast|carrier)_/.test(s.id)},
    {kit: 'lobby', room: 'hub_lobby', top: 5.3, beds: /^lobby_green_/, earth: 0.53, mine: (s) => /^(lobby_green_\d|hub_lobby_\d_seat|gate_\w+)$/.test(s.id)},
    {kit: 'canteen', room: 'hub_canteen', top: 4.8, beds: /^canteen_green_/, earth: 0.7, ends: 0.32, bare: /^(hang|zone)$/, mine: (s) => /^(canteen_green_\d|hub_counter|hub_diner\d_(table_top|\d_seat)|mess_\w+)$/.test(s.id)},
    {kit: 'lockers', room: 'hub_lockers', top: 4.7, mine: (s) => (s.style === 'bench' && s.min[0] === -69.6) || /^lock_\w+$/.test(s.id)},
    {kit: 'control', room: 'hub_control', top: 8.8, more: buildHolo, mine: (s) => (s.style === 'cabinet' && s.min[0] === -62.4 && s.min[1] === 4.4) || /^(control_desk|control_seat_[12]_seat|ctrl_\w+)$/.test(s.id)},
  ],
  works: [
    {kit: 'fitters', room: 'fitters', top: 6.9, bare: /^floormark$/, more: buildWeld, mine: (s) => /^(fitters_table_top|fitters_stool_\d_seat|fitters_shelf_\d_rack|fit_\w+)$/.test(s.id)},
    {kit: 'range', room: 'range', top: 3.9, mine: (s) => /^(range_rest|rng_\w+)$/.test(s.id)},
  ],
};
/** The brightest thing these rooms mirror: they are dark, the page's one mirror room is not. */
const SHINE = 1.4;
/** From here on the rooms of a place are not drawn (region/pieces.mjs, insideR). */
const NEAR = 170;
const hooks = {dark: null, moving: null};
export function plug(o) { Object.assign(hooks, o); }

/** Before the place is drawn: its rooms get the baked light and lose the plain walls, racks and lamps. */
export function lit(B) {
  const list = (ROOMS[B.id] ?? []).filter((q) => B.rooms[q.room]);
  if (!list.length) return;
  B.depot = list.map((q) => room(B, q));
  // The crops grow from the earth of the model's trays, a hand from its edge (region/machines.mjs, sow).
  for (const s of B.P.solids) for (const q of list) if (s.crop && q.beds?.test(s.id)) ((B.beds ??= {})[s.crop] ??= []).push({...s, min: [s.min[0] + (q.ends ?? 0), s.min[1], s.min[2]], max: [s.max[0] - (q.ends ?? 0), q.earth + 0.05, s.max[2]]});
  const bare = (d) => list.some((q) => q.bare?.test(d.kind) && holds(B.rooms[q.room], d));
  B.P = {...B.P, solids: B.P.solids.map((s) => (list.some((q) => q.mine(s)) ? {...s, hidden: true} : s)), decor: B.P.decor.filter((d) => !bare(d))};
}

/** Whether a board or a field of the floor belongs to a room. */
function holds(r, d) {
  const [x, z] = d.pos ? [d.pos[0], d.pos[2]] : [(d.min[0] + d.max[0]) / 2, (d.min[1] + d.max[1]) / 2];
  return x > r.min[0] && x < r.max[0] && z > r.min[2] && z < r.max[2];
}

function room(B, {kit: name, room: id, sun = 0, top, more}) {
  const r = B.rooms[id], kit = buildKit(name, B.group, {sun, shine: SHINE}), at = B.P.rooms.findIndex((q) => q.id === id), max = [r.max[0], top ?? r.max[1], r.max[2]];
  kit.root.userData.room = at;
  // The sun comes in by the windows; the walls of the place throw its shadow, the model none.
  for (const q of kit.rooms) { q.mesh.userData.noCast = true; q.mesh.userData.room = at; }
  for (const l of B.lights.filter((q) => B.roomAt(q.position.toArray()) === r)) l.parent.remove(l);
  B.lights = B.lights.filter((l) => l.parent);
  for (const l of kit.lights) if (l.userData.air) Object.assign(l.userData.air, {room: `${B.id}:${id}`, min: r.min.slice(), max: max.slice()});
  r.lamps = [];
  r.style = {...r.style, skip: true};
  r.light = (x, y, z, nx, ny, nz, o) => {
    const q = kit.light(x, y, z);
    if (!q) { o[0] = 0.07; o[1] = 0.08; o[2] = 0.1; o[3] = 1; return; }
    const k = Math.max(0.12, 1 + q.d[0] * nx + q.d[1] * ny + q.d[2] * nz);
    for (let i = 0; i < 3; i++) o[i] = q.c[i] * k;
    o[3] = 1;
  };
  r.light.sun = sun > 0;
  // The dust of the rooms is the district's (region/air.mjs); the kit adds its shafts and steam.
  kit.air = () => null;
  (B.anchors.kits ??= []).push(kit);
  const off = switched(kit, r.max[1]), extra = more?.(kit.root, {moving: () => hooks.moving?.(B.id)});
  B.updates.push((dt, eye) => {
    kit.root.visible = !eye || B.near < NEAR;
    if (!eye || !kit.root.visible) return;
    off(hooks.dark?.of(B.id).find((q) => q.key === `${B.id}/${id}`)?.k ?? 0);
    kit.update(dt, eye);
    extra?.update(dt, eye);
  });
  return {kit, r};
}

/** What a switch does to a kit: k 0 lit … 1 dark. The district itself dims the lamps under its own ceiling. */
function switched(kit, ceiling) {
  const shafts = kit.beams.map((q) => q[13]), steam = kit.jets.map((q) => q.slice(8, 11)), high = kit.lights.filter((l) => l.position.y > ceiling + 0.3).map((l) => [l, l.intensity]);
  let was = 0;
  return (k) => {
    if (k === was) return;
    was = k;
    kit.material.userData.off.value = k;
    kit.beams.forEach((q, i) => { q[13] = shafts[i] * (1 - k); });
    kit.jets.forEach((q, i) => { for (let a = 0; a < 3; a++) q[8 + a] = steam[i][a] * (1 - 0.89 * k); });
    for (const [l, full] of high) l.intensity = full * (1 - 0.96 * k);
  };
}

/** When all else stands: the words on the models go to the place's sheet of letters. */
export function after(B) {
  for (const {kit, r} of B.depot ?? []) {
    B.K.in(r.light, 'in');
    for (const s of kit.signs) if (s.color) B.K.word(s.text, {pos: s.pos, facing: s.facing, h: s.h, w: s.w, color: s.color, glow: s.glow ?? 0, yaw: s.yaw ?? 0, px: s.h > 1 ? 128 : 96});
  }
}
