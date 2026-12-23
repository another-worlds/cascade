// The hall of the distribution centre «Перевал»: a yard of containers under a
// roof, built and lit in Blender (models/make_depot.py, models/depot.json).
// The district (src/region/) draws the rest of the place and all that moves
// in the hall: doors, belts, parcels, crates, slides, boards, people. They
// take the light of the hall from the specks of the same bake.
//
// The branch of the district plugs it in (src/region/places.mjs):
//
//   import * as depot from '../depot.mjs';
//   register({lit: depot.lit, after: depot.after});
//
// and `breathe()` of pieces.mjs keeps the kits a place has already got.
import {addKit, buildKit} from './kit.mjs';
import parts from '../models/depot_parts.bin';
import light from '../models/depot_light.webp';
import head from '../models/depot_parts.json';

addKit('depot', [parts, light, head]);

const PLACE = 'hub', ROOM = 'hub_hall';
/** What the model draws instead of the place's own pieces. */
const MINE = (s) => s.style === 'rack' || /^(stack|mast|carrier)_/.test(s.id);
/** From here on the rooms of a place are not drawn (region/pieces.mjs, insideR). */
const NEAR = 170;

/** Before the place is drawn: its hall gets the baked light and loses the plain walls, racks and lamps. */
export function lit(B) {
  if (B.id !== PLACE) return;
  const r = B.rooms[ROOM], kit = buildKit('depot', B.group, {sun: 0.4});
  const at = B.P.rooms.findIndex((q) => q.id === ROOM);
  kit.root.userData.room = at;
  // The sun comes in by the high windows; the walls of the place throw its shadow, the model none.
  for (const q of kit.rooms) { q.mesh.userData.noCast = true; q.mesh.userData.room = at; }
  for (const l of B.lights.filter((q) => B.roomAt(q.position.toArray()) === r)) l.parent.remove(l);
  B.lights = B.lights.filter((l) => l.parent);
  for (const l of kit.lights) if (l.userData.air) Object.assign(l.userData.air, {room: `${B.id}:${ROOM}`, min: r.min.slice(), max: r.max.slice()});
  r.lamps = [];
  r.style = {...r.style, skip: true};
  r.light = (x, y, z, nx, ny, nz, o) => {
    const q = kit.light(x, y, z);
    if (!q) { o[0] = 0.07; o[1] = 0.08; o[2] = 0.1; o[3] = 1; return; }
    const k = Math.max(0.12, 1 + q.d[0] * nx + q.d[1] * ny + q.d[2] * nz);
    for (let i = 0; i < 3; i++) o[i] = q.c[i] * k;
    o[3] = 1;
  };
  r.light.sun = true;
  B.P = {...B.P, solids: B.P.solids.map((s) => (MINE(s) ? {...s, hidden: true} : s))};
  // The dust of the hall is the district's (region/air.mjs); the kit adds its shafts and steam.
  kit.air = () => null;
  (B.anchors.kits ??= []).push(kit);
  B.updates.push((dt, eye) => { kit.root.visible = !eye || B.near < NEAR; if (eye && kit.root.visible) kit.update(dt, eye); });
  B.depot = kit;
}

/** When all else stands: the words on the model go to the place's sheet of letters. */
export function after(B) {
  if (!B.depot) return;
  B.K.in(B.rooms[ROOM].light, 'in');
  for (const s of B.depot.signs) if (s.color) B.K.word(s.text, {pos: s.pos, facing: s.facing, h: s.h, w: s.w, color: s.color, glow: s.glow ?? 0, yaw: s.yaw ?? 0, px: s.h > 1 ? 128 : 96});
}
