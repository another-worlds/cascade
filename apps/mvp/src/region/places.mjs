// The places of the district drawn from crates/cascade-core/data/
// mvp-region-places.json (tools/gen-region.mjs): the same answer as
// places.mjs's buildPlace, {group, colliders, anchors, update, dispose}, and
// {doors, people, look} (src/region/pieces.mjs says how to use them).
//
//   look.mjs      the material and the kit that builds and lights meshes
//   pieces.mjs    buildings, rooms, doors, kiosks, people; register()
//   parts.mjs     furniture and docks by `style`
//   machines.mjs  what stands in the halls, vaults and quarries, the marks of the yards
//   walls.mjs     what hangs on the walls and under the ceilings of any room
//   halls.mjs     slides from the docks, boards, zones, stackers, sparks
//   look2.mjs     the places with their own look (baked light): the inn, the garrison…
import {Look, register} from './pieces.mjs';
import './parts.mjs';
import './machines.mjs';
import './sever.mjs';
import './trouble.mjs';
import './walls.mjs';
import './halls.mjs';
import {LOOKS2, buildLook2} from './look2.mjs';
import * as depot from '../depot.mjs';
import {dark} from './air.mjs';

// The hall, the gate house and the canteen of «Перевал» are models with baked light (models/make_depot.py, make_lobby.py, make_canteen.py).
register({lit: depot.lit, after: depot.after});
depot.plug({dark});

const LISTS = ['solids', 'floors', 'terminals', 'pads', 'rooms', 'decor', 'spots'];
/**
 * Any place of the world: the district's own by buildRegionPlace, the others
 * by the old builder. What the district adds to an old place (the freight
 * yard of the settlement, the bays of the outpost) is marked `r` and drawn here.
 */
export function buildAnyPlace(id, P, buildPlace) {
  if (P.region) return buildRegionPlace(id, P);
  const ours = {...P}, theirs = {...P};
  // Spots are only the district's: the old builder knows none.
  for (const k of LISTS) if (P[k] && k !== 'spots') { ours[k] = P[k].filter((o) => o.r); theirs[k] = P[k].filter((o) => !o.r); }
  // The showcase's strip from the settlement's gate: the way there is a lane now, painted with the roads.
  if (id === 'settlement' && ours.lanes?.length) theirs.decor = theirs.decor?.filter((d) => d.kind !== 'road');
  const b = buildPlace(id, theirs);
  if (!LISTS.some((k) => ours[k]?.length)) return b;
  const more = buildRegionPlace(`${id}:yard`, ours), was = b.update;
  // The district's own yards are sunk 6 cm into the ground (tools/gen-region.mjs, SINK), and their paint and light
  // lie just over it. The outpost's ground is at its zero: there they would lie under it, dark and without a line.
  if (id === 'outpost') more.group.position.y = 0.055;
  b.group.add(more.group);
  b.colliders.push(...more.colliders);
  for (const [k, list] of Object.entries(more.anchors)) (b.anchors[k] ??= []).push(...list);
  b.update = (dt, cameraLocal, ...a) => { was?.(dt, cameraLocal, ...a); more.update(dt, cameraLocal); };
  return Object.assign(b, {doors: more.doors, people: more.people, look: more.look});
}

export function buildRegionPlace(id, P) { return LOOKS2[id] ? buildLook2(id, P) : new Look(id, P).build(); }
