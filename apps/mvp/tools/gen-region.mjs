// Generate crates/cascade-core/data/mvp-region-places.json: the places of the
// moon's district «Купол» with every point of use (GAMEPLAY.md, «Places of
// the district»). One module per place in tools/region/, the shared kit in
// tools/region/kit.mjs; src/region/places.mjs and src/region/look.mjs draw
// what comes out.
//
//   node tools/gen-region.mjs [--pkg=<folder of the wasm>] [--only=hub,farm] [--check]
//
// - Without `--pkg` the heights of the ground stay as they are in the file:
//   the answer is the same every time. After a node has moved, or for a new
//   place, give `--pkg=` a wasm core that was built BEFORE its place was
//   there (or with an empty mvp-region-places.json): the script asks it for
//   the natural ground under the disc and puts the place on its mean height.
// - `--only` takes the other places from the file as they are.
// - `--check` writes nothing and fails if the file would change.
//
// How to add to a place: open its module, use the methods of `Place`
// (building, door, porch, window, seat, bed, tap, table, shelf, locker, dock,
// park, npc, guard, terminal, solid, floor, deco, stairs, crates, pave,
// lane, portal, slide). Coordinates are the place's own: x right, y up, z
// back; the road comes in at [0, G]. All yaws are degrees as the body's: 0
// looks −z, + to the left.
//
// - `paved` [[x0, z0, x1, z1], …] and `lanes` [{w, pts}] are painted on the
//   ground by src/region/roads.mjs (the core drives on them as on a road);
//   let two rectangles overlap by some metres, or dust lies along the seam.
// - `portal` is the gate with the place's name over the road (`side`: one
//   post only), `slide` the rollers from a dock's port down into the hall.
// - What only looks, with no body, is `deco`: `zone` (a field on the floor:
//   `text`, `fill`, `planks`), `guide` (a coloured line to a door), `hang` (a
//   board under a ceiling), `sparks`, `floormark`, `stripe`, `waysign`
//   (`lines` with arrows; `k` its size; `hang` the height of the roof it
//   hangs from; one on legs gets hidden solids beside it). A kind or a
//   `style` is drawn in src/region/machines.mjs, halls.mjs, parts.mjs or
//   pieces.mjs; the life on the walls of a room comes by itself (walls.mjs).
//
// The script stops with a list of faults if
// - from the gate (or `entry`) a corridor 1 m wide does not lead to every
//   spot and terminal, on floors with steps of at most 0.36 m;
// - somebody stands without a floor or inside a solid; a seat's or a bed's
//   exit is blocked; a door is under 1.1 × 2.1 m or cannot be passed;
// - a truck (9.0 × 2.8 × 3.3 m) on a dock's `path` or `out` comes closer than
//   1.5 m to anything (0.55 m in the bay itself), turns tighter than 10.4 m,
//   or the way has points over 6.6 m apart or misses the gate or the dock,
//   or its wheels leave the slab of the yard;
// - a parked vehicle's box is not free; something stands on a road;
// - a place on the settlement's or the outpost's ground touches what stands
//   there already.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createGeo, checkPlace, roadLine, roundFrame, yardOf, v2, RAD} from './region/kit.mjs';
import {dress, dressed} from './region/daily.mjs';
import {bodies} from './region/bodies.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(here, '../../../crates/cascade-core/data');
const OUT = join(DATA, 'mvp-region-places.json');
const arg = (k) => { const a = process.argv.find((v) => v.startsWith(`--${k}`)); return a ? (a.split('=')[1] ?? true) : null; };
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));

const REGION = read(join(DATA, 'mvp-region.json'));
const BASE = read(join(DATA, 'mvp-places.json'));
const old = existsSync(OUT) ? read(OUT) : {version: 1};
const geo = createGeo(BASE.settlement.frame);
const only = arg('only') ? String(arg('only')).split(',') : null;

/** The ground lies this much under a place's floors (y = 0), so that it never shows through them. */
const SINK = 0.06;
const ORDER = ['settlement', 'hub', 'icework', 'smelter', 'works', 'farm', 'outpost', 'camp', 'garrison', 'prison', 'raiders', 'hostel', 'garage', 'relay', 'stash'];

// ----- the natural ground
let ground = null;
if (arg('pkg')) {
  const pkg = resolve(process.cwd(), String(arg('pkg')));
  const m = await import(pathToFileURL(join(pkg, 'cascade_web.js')));
  await m.default({module_or_path: readFileSync(join(pkg, 'cascade_web_bg.wasm'))});
  const w = new m.MvpWorld(205);
  ground = (dirs) => w.terrain(1, new Float64Array(dirs.flat()));
}
/** The mean natural height of the ground under a disc at district (x, z). */
function groundAt(x, z, radius) {
  const dirs = [];
  for (const f of [0, 0.25, 0.5, 0.75, 1]) for (let i = 0; i < (f ? 24 : 1); i++) dirs.push(geo.dir(x + Math.cos(i * Math.PI / 12) * radius * f, z + Math.sin(i * Math.PI / 12) * radius * f));
  const h = ground(dirs);
  let s = 0; for (let i = 0; i < dirs.length; i++) s += h[i * 2];
  return Math.round(s / dirs.length * 1000) / 1000;
}

const nodes = Object.fromEntries([...REGION.nodes, ...REGION.subplaces].map((n) => [n.id, n]));
const sizes = Object.fromEntries(Object.entries(REGION.vehicles).map(([k, v]) => [k, [v.wid, v.len]]));
/** District [x, z] → the place's own. */
const local = (n, [x, z]) => { const c = Math.cos((n.yaw ?? 0) * RAD), s = Math.sin((n.yaw ?? 0) * RAD), dx = x - n.pos[0], dz = z - n.pos[1]; return [dx * c - dz * s, dx * s + dz * c]; };

function roadsOf(n) {
  return REGION.roads.map((r) => ({id: r.id, width: r.width ?? 8, pts: roadLine(r.pts).map((p) => local(n, p)).filter((p) => Math.hypot(...p) < 260)})).filter((r) => r.pts.length);
}

/** What stands already round a place on the settlement's ground, in the place's own coordinates. */
function neighbours(n, base, reach = 60) {
  const out = [];
  for (const s of base.solids) {
    const cs = [[s.min[0], s.min[2]], [s.max[0], s.min[2]], [s.max[0], s.max[2]], [s.min[0], s.max[2]]].map((p) => local(n, p));
    const a = [Math.min(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1]))], b = [Math.max(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[1]))];
    if (a[0] > reach || b[0] < -reach || a[1] > reach || b[1] < -reach) continue;
    out.push({id: `${n.node ?? n.id}:${s.id}`, kind: s.kind, min: [a[0], s.min[1], a[1]], max: [b[0], s.max[1], b[1]], ghost: s.ghost});
  }
  return out;
}

const out = {version: 1, generator: 'apps/mvp/tools/gen-region.mjs'};
for (const id of ORDER) {
  const n = nodes[id];
  if (only && !only.includes(id)) { if (old[id]) out[id] = old[id]; continue; }
  const file = join(here, 'region', `${id}.mjs`);
  if (!existsSync(file)) { console.error(`${id}: no module yet`); continue; }
  const P = (await import(pathToFileURL(file))).build();
  const exists = !!BASE[id];
  const onBase = !exists && !!n.node && !n.flat ? BASE[n.node] : exists ? BASE[id] : null;
  const extra = onBase ? neighbours(exists ? {...n, pos: [0, 0], yaw: 0} : n, onBase, P.radius ?? 60) : [];
  // Nothing of ours may touch what stands there (`twin`: a copy of it for the bodies in this place's frame).
  const touch = [];
  for (const s of P.solids) for (const e of extra) if (!s.ghost && !s.twin && !e.ghost && [0, 1, 2].every((i) => s.min[i] < e.max[i] - 0.02 && s.max[i] > e.min[i] + 0.02)) touch.push(`${s.id} touches ${e.id}`);
  if (touch.length) throw new Error(`${id}:\n  ${touch.slice(0, 20).join('\n  ')}`);
  P.paved ??= yardOf(P);
  const about = {flat: P.walkable ?? n.flat ?? P.flat, roads: roadsOf(n), sizes, extraSolids: extra};
  // The everyday things (switches, sinks, stoves, notes…) find their walls where somebody can walk.
  if (dressed(id)) dress(P, checkPlace(P, {...about, quiet: true}));
  bodies(P, id);
  checkPlace(P, about);
  const lists = {pads: P.pads, solids: P.solids, floors: P.floors, terminals: P.terminals, rooms: P.rooms, zones: P.zones, spots: P.spots, decor: P.decor, ...(P.cuts.length ? {cuts: P.cuts} : {}), ...(P.paved.length ? {paved: P.paved} : {}), ...(P.lanes?.length ? {lanes: P.lanes} : {})};
  if (exists) {
    // `r` marks what is ours: src/region/places.mjs draws it, not the old builder.
    out[id] = {...(P.extra?.(BASE[id]) ?? {}), ...Object.fromEntries(Object.entries(lists).filter(([, v]) => v.length).map(([k, v]) => [k, ['spots', 'zones', 'paved', 'lanes'].includes(k) ? v : v.map((o) => ({...o, r: 1}))]))};
    continue;
  }
  const at = `${n.pos.join(' ')} ${n.flat}`, was = old[id];
  let h = onBase ? BASE[n.node].ground : null;
  if (h === null) {
    if (ground) h = groundAt(n.pos[0], n.pos[1], n.flat);
    else if (was?.ground !== undefined && was.ground_at === at) h = was.ground;
    else throw new Error(`${id}: the ground is not known at ${at}: run with --pkg=<wasm core without this place>`);
  }
  out[id] = {
    name: n.name, region: true, ...(n.node ? {node: n.node} : {}),
    // On the settlement's ground a place lies in the settlement's own plane, or its floors would not meet the field's.
    frame: roundFrame(onBase ? geo.planeAt(n.pos[0], n.pos[1], n.yaw ?? 0) : geo.frameAt(n.pos[0], n.pos[1], h, n.yaw ?? 0)),
    gravity: 1.62, spawn: v2(P.spawn), ground: h, ground_at: at, radius: P.radius,
    ...(n.flat ? {flatten: {radius: n.flat, blend: P.blend ?? Math.max(220, n.flat * 1.7), height: Math.round((h - SINK) * 1000) / 1000, plane: true}} : {}),
    ...lists,
  };
}

// Compact JSON: one entry of a list per line.
function write(o) {
  const place = (p) => '{\n' + Object.entries(p).map(([k, v]) => `    ${JSON.stringify(k)}: ` + (Array.isArray(v) && v.length && typeof v[0] === 'object' ? '[\n' + v.map((x) => '      ' + JSON.stringify(x)).join(',\n') + '\n    ]' : JSON.stringify(v))).join(',\n') + '\n  }';
  return '{\n' + Object.entries(o).map(([k, v]) => `  ${JSON.stringify(k)}: ` + (v && typeof v === 'object' ? place(v) : JSON.stringify(v))).join(',\n') + '\n}\n';
}
const text = write(out);
if (arg('check')) {
  if (readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') !== text) { console.error('mvp-region-places.json is not what the generator makes: run tools/gen-region.mjs'); process.exit(1); }
  console.error('mvp-region-places.json is up to date');
} else { writeFileSync(OUT, text); console.error(`written: ${(text.length / 1024).toFixed(0)} KB`); }
