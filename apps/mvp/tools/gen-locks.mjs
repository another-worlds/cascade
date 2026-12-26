// The chambers between the air and the vacuum, and the curtains of air
// (ADR 0088): where each stands, its doors, its panels and levers, its vents.
// The chambers of the district are found in the places' own data (two doors that
// name each other, `porch()` of tools/region/kit.mjs); only the chamber of the
// moon town and the curtains are written here. The panels look for a free piece
// of wall by the door themselves; one that finds none stops the generator.
//
//   node tools/gen-locks.mjs [--check] [--list]        (run in apps/mvp)
//
// Writes crates/cascade-core/data/mvp-locks.json: the core reads the rules and
// the boxes (region/locks.rs), the page builds the look by the same numbers
// (src/region/locks.mjs).
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), data = resolve(here, '../../../crates/cascade-core/data');
const OUT = resolve(data, 'mvp-locks.json'), has = (n) => process.argv.includes(`--${n}`);
const read = (f) => JSON.parse(readFileSync(resolve(data, f), 'utf8'));
const listOf = (D) => Object.fromEntries(Array.isArray(D.places) ? D.places.map((p) => [p.id, p]) : Object.entries(D.places ?? D));
const REGION = listOf(read('mvp-region-places.json')), TOWN = listOf(read('mvp-places.json'));
const r3 = (v) => Math.round(v * 1000) / 1000, v3 = (p) => p.map(r3);

// ----- the rules

/** Seconds of a cycle by the volume; `guard_s`: the garrison's key, on the run. */
const CYCLE = {base_s: 3.6, per_m3: 0.045, min_s: 4, max_s: 6, guard_s: 2.2, refill_k: 1.8, dump_s: 0.7};
/** The old lock in the drift of «Тишина» is a riddle of its own (a lever, no pumps). */
const PUZZLES = [{place: 'prison', door: 'old_lock_in'}, {place: 'prison', door: 'old_lock_out'}];
const NAMES = {
  'hub/lobby_lock': 'Шлюз проходной', 'icework/main_lock': 'Шлюз водокачки', 'smelter/main_lock': 'Шлюз литейной', 'works/main_lock': 'Шлюз цеха',
  'works/range_lock': 'Шлюз стрельбища', 'farm/main_lock': 'Шлюз фермы', 'camp/sleep_lock': 'Шлюз спального модуля', 'camp/mess_lock': 'Шлюз столовой',
  'camp/tools_lock': 'Шлюз мастерской', 'garrison/main_lock': 'Шлюз заставы', 'prison/gate_lock': 'Шлюз караульной', 'prison/main_lock': 'Главный шлюз',
  'prison/far_lock': 'Шлюз забоя', 'raiders/main_lock': 'Шлюз базы', 'stash/stash_lock': 'Шлюз схрона',
};
/** A panel and the lever beside it on one plate, metres. */
const PLATE = {w: 0.64, h: 0.58, y: 1.36};
/** What only the look draws (pipes, a map, a shelf of bottles) is not in the data: here the other hand, other vents;
 *  a plate on rough rock or over a pilaster stands `off` the wall on a bracket. Found by tools/check-plates.mjs. */
const OTHER_HAND = ['hub/lobby_lock/room', 'garrison/main_lock/room', 'prison/far_lock/out'], FARTHER = {'raiders/main_lock/room': 0.8, 'works/range_lock/room': 0.56}, VENTS_AT = {'prison/far_lock': [0.12, 0.86]};
const OFF = {'prison/far_lock/room': 0.2, 'prison/far_lock/out': 0.2, 'works/range_lock/out': 0.125, 'hub/lobby_lock/room': 0.11};
/** A face of a door that is a model of its own has a jamb, a beam and a sign where the light would hang (models/hard.py, `doorway`): the light lies
 *  on them. `jamb`: metres outside of the opening, out of the wall, over the floor; `bars`: along, up, width, height, out of the wall. */
const TRIM = {'hub/lobby_lock/room': {jamb: [0.128, 0.108, 0.46], bars: [[0, 2.35, 1.96, 0.034, 0.318], [-0.9, 2.585, 0.13, 0.25, 0.306], [0.9, 2.585, 0.13, 0.25, 0.306]]}};

// ----- the chamber that no place's data has

const OWN = {
  settlement: [{
    // The passage «Шлюз» of the moon town was open to the field (models/mine.json): the leaves stand in its two
    // outer portals. The side towards the town is its room.
    id: 'town_lock', name: 'Шлюз города', own: true, leaf_s: 0.9, axis: 2, min: [-2.5, 0, 430.6], max: [2.5, 3.2, 441.3],
    doors: [
      {id: 'town_lock_in', min: [-2, 0, 430.52], max: [2, 2.8, 430.68], faces: [430.1, 431.1]},
      {id: 'town_lock_out', min: [-2, 0, 441.22], max: [2, 2.8, 441.38], faces: [440.8, 441.8]},
    ],
    panels: [
      {at: 'room', pos: [2.5, 1.36, 428.9], n: [-1, 0, 0]},
      {at: 'in', pos: [2.5, 1.36, 436.4], n: [-1, 0, 0], off: 0.06}, // on the front of the cupboards
      {at: 'out', pos: [2.95, 1.36, 442.1], n: [0, 0, 1]},
    ],
    // The portals are collars in the passage: bodies meet them only here.
    walls: [430.1, 440.8].flatMap((z) => [{min: [-2.5, 0, z], max: [-2, 3.2, z + 1]}, {min: [2, 0, z], max: [2.5, 3.2, z + 1]}, {min: [-2, 2.8, z], max: [2, 3.2, z + 1]}]),
    // A stack of crates stands by the west wall up to z 435.4.
    vents: [{pos: [-2.5, 0.34, 437], n: [1, 0, 0]}, {pos: [-2.5, 0.34, 439.4], n: [1, 0, 0]}, {pos: [2.5, 2.28, 433], n: [-1, 0, 0]}, {pos: [2.5, 2.28, 439.2], n: [-1, 0, 0]}],
  }],
};

// ----- curtains: `n` the axis they stand across, `air` the way to the side with the air, `hold` air up to them

/** The hangar's gate (models/bay.json, `gate`): the field stands 0.25 m inside of its outer edge. */
const BAY = {x: 15, h: 12, z: 39.85};
const bay = (place, id, name, [x, y, z]) => ({id, place, name, n: 2, air: -1, kind: 'gate', min: [x - BAY.x, y, z + BAY.z], max: [x + BAY.x, y + BAY.h, z + BAY.z]});
/** The way for people beside a gate that stands open (models/bay.json, `doors.front`). */
const front = (place, id, name, [x, y, z]) => ({id, place, name, n: 2, air: -1, kind: 'door', min: [x - 24.5, y, z + BAY.z], max: [x - 22.5, y + 2.6, z + BAY.z]});
const CURTAINS = [
  bay('settlement', 'town_a1', 'Завеса ангара А1', [-62, 0, 402]), bay('settlement', 'town_a2', 'Завеса ангара А2', [62, 0, 402]),
  bay('station', 'station_d2', 'Завеса ангара Д2', [-172, 0, -100]), bay('station', 'station_d3', 'Завеса ангара Д3', [-92, 0, -100]),
  bay('station', 'station_d4', 'Завеса ангара Д4', [92, 0, -100]), bay('station', 'station_d5', 'Завеса ангара Д5', [172, 0, -100]),
  // The main station's own ways out into the open (models/dock.json): the glass way to the berth, the lock's two side doors, the doors of the docks.
  {id: 'station_d1', place: 'station', name: 'Завеса причала Д1', n: 2, air: -1, kind: 'door', min: [-3, 0, -24.2], max: [3, 3.4, -24.2]},
  {id: 'station_west', place: 'station', name: 'Завеса выхода к докам Д2 и Д3', n: 0, air: 1, kind: 'door', min: [-4.25, 0, -59.4], max: [-4.25, 2.6, -57]},
  {id: 'station_east', place: 'station', name: 'Завеса выхода к докам Д4 и Д5', n: 0, air: -1, kind: 'door', min: [4.25, 0, -59.4], max: [4.25, 2.6, -57]},
  ...[[2, -172], [3, -92], [4, 92], [5, 172]].map(([k, x]) => front('station', `station_d${k}_door`, `Завеса двери дока Д${k}`, [x, 0, -100])),
  bay('belt_station', 'belt_1', 'Завеса ангара 1', [-380, 0, 110]), bay('belt_station', 'belt_2', 'Завеса ангара 2', [-310, 0, 110]), bay('belt_station', 'belt_3', 'Завеса ангара 3', [-240, 0, 110]),
  {id: 'post_door', place: 'outpost', name: 'Завеса двери поста', n: 2, air: -1, kind: 'door', min: [-1.2, 0, -7.62], max: [1.2, 2.6, -7.62], hold: {min: [-1.2, 0, -9.05], max: [1.2, 2.6, -7.62]}},
];
/** Single doors of the district that people run through: the leaf stays, a curtain stands before it. */
const DOOR_CURTAINS = [
  {place: 'prison', door: 'hut_door', name: 'Завеса будки'},
  {place: 'prison', door: 'haulage_door', name: 'Завеса откатки', worn: true},
];

// ----- finding

const mid = (b, i) => (b.min[i] + b.max[i]) / 2;
const holds = (b, p, e = 0.02) => [0, 1, 2].every((i) => p[i] > b.min[i] - e && p[i] < b.max[i] + e);
const cuts = (b, lo, hi) => [0, 1, 2].every((i) => b.max[i] > lo[i] + 1e-6 && b.min[i] < hi[i] - 1e-6);

/** The faces of the wall that a door is in, along its normal. */
function facesOf(P, s, n) {
  const c = [0, 1, 2].map((i) => mid(s, i));
  for (const b of P.decor ?? []) for (const o of b.kind === 'building' ? b.opens ?? [] : []) if (o.as === 'door' && holds(o, c)) return [r3(o.min[n]), r3(o.max[n])];
  throw new Error(`no opening for the door ${s.id}`);
}

/** A free piece of wall for a plate: `n` out of the wall, `at(u)` the point of its face at u metres.
 *  `off`: it stands out of the wall by so much, over the rough of the rock; a body that is this rough itself is not in its way. */
function plate(P, n, at, us, off = 0) {
  const na = n[0] ? 0 : 2, ua = 2 - na, sg = n[na], solid = (P.solids ?? []).filter((s) => !s.ghost);
  const doors = (P.spots ?? []).filter((s) => s.kind === 'door' && s.min), uses = (P.spots ?? []).filter((s) => s.kind === 'use' && s.pos);
  for (const u of us) {
    const p = at(u), lo = p.slice(), hi = p.slice();
    // Behind it a wall, no pane and no gap.
    const back = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => { const q = p.slice(); q[ua] += a * PLATE.w * 0.5; q[1] += b * PLATE.h * 0.5; q[na] -= sg * 0.04; return solid.some((s) => s.kind !== 'glass' && holds(s, q, 0.001)); });
    if (!back) continue;
    // Before it nothing for an arm's length, down to the knee.
    lo[ua] -= PLATE.w / 2 + 0.02; hi[ua] += PLATE.w / 2 + 0.02; hi[1] = p[1] + PLATE.h / 2;
    lo[1] = p[1] - 0.85;
    lo[na] = Math.min(p[na] + sg * 0.01, p[na] + sg * 0.6); hi[na] = Math.max(p[na] + sg * 0.01, p[na] + sg * 0.6);
    const rough = (s) => off > 0 && s.kind === 'body' && Math.max(sg * (s.min[na] - p[na]), sg * (s.max[na] - p[na])) < off + 0.12;
    if (solid.some((s) => cuts(s, lo, hi) && !rough(s)) || doors.some((s) => cuts(s, lo, hi))) continue;
    // Nor on a switch, a radio, a hook.
    if (uses.some((s) => { const h = s.use === 'switch' ? 0.08 : 0.3; return Math.abs(s.pos[na] - p[na]) < 0.5 && Math.abs(s.pos[ua] - p[ua]) < PLATE.w / 2 + h && Math.abs(s.pos[1] - p[1]) < PLATE.h / 2 + h; })) continue;
    return {pos: v3(p), n};
  }
  return null;
}

/** The chambers of one place of the district. */
function chambers(id, P) {
  const spots = Object.fromEntries((P.spots ?? []).filter((s) => s.kind === 'door').map((s) => [s.id, s])), out = [];
  for (const s of Object.values(spots)) {
    if (!s.pair || !s.id.endsWith('_in') || PUZZLES.some((q) => q.place === id && q.door === s.id)) continue;
    const o = spots[s.pair], n = s.axis === 'x' ? 2 : 0, u = 2 - n, name = s.id.slice(0, -3).replace(/^far$/, 'far_lock');
    const c = [0, 1, 2].map((i) => (mid(s, i) + mid(o, i)) / 2);
    const box = (P.rooms ?? []).find((r) => r.kind === 'airlock' && holds(r, c)) ?? (P.zones ?? []).find((z) => z.kind === 'air' && holds(z, c));
    if (!box) throw new Error(`${id}/${s.id}: no room between its doors`);
    const y = s.min[1], L = box.max[n] - box.min[n], vol = L * (box.max[u] - box.min[u]) * (box.max[1] - box.min[1]);
    const doors = [s, o].map((d) => ({id: d.id, min: v3(d.min), max: v3(d.max), faces: facesOf(P, d, n)}));
    const panels = [], sg = doors.map((d, i) => Math.sign(mid(d, n) - mid(doors[1 - i], n)));
    // By each door outside of the chamber, on the right hand of who comes to it, then on the left.
    for (const i of [0, 1]) {
      const d = doors[i], face = d.faces[sg[i] > 0 ? 1 : 0], right = n === 2 ? sg[i] : -sg[i], half = (d.max[u] - d.min[u]) / 2;
      const at = (k) => { const p = [0, y + PLATE.y, 0]; p[n] = face; p[u] = mid(d, u) + k * right; return p; }, nv = [0, 0, 0]; nv[n] = sg[i];
      const side = i ? 'out' : 'room', near = [0.46, 0.56, 0.66, 0.42, 0.8, 1, 1.25, 1.5, 1.8].filter((q) => q >= (FARTHER[`${id}/${name}/${side}`] ?? 0)).map((q) => half + q), off = OFF[`${id}/${name}/${side}`] ?? 0;
      const q = plate(P, nv, at, near.flatMap((k) => (OTHER_HAND.includes(`${id}/${name}/${side}`) ? [-k] : [k, -k])), off);
      if (!q) throw new Error(`${id}/${name}: no free wall by the door ${d.id}`);
      if (off) { q.pos = v3(q.pos.map((v, a) => v + nv[a] * off)); q.off = off; }
      const trim = TRIM[`${id}/${name}/${side}`];
      if (trim) d.trim = sg[i] > 0 ? [null, trim] : [trim, null];
      panels.push({at: side, ...q});
    }
    // Inside: on the side wall, right of who comes in from the vacuum.
    const cm = mid(box, n), right = n === 2 ? sg[1] : -sg[1];
    for (const side of [right, -right]) {
      const at = (k) => { const p = [0, y + PLATE.y, 0]; p[n] = cm + k; p[u] = side > 0 ? box.max[u] : box.min[u]; return p; }, nv = [0, 0, 0]; nv[u] = -side;
      const q = plate(P, nv, at, [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45]);
      if (q) { panels.splice(1, 0, {at: 'in', ...q}); break; }
    }
    if (panels.length !== 3) throw new Error(`${id}/${name}: no free wall inside`);
    out.push({id: name, name: NAMES[`${id}/${name}`] ?? 'Шлюз', leaf_s: 0.42, axis: n, min: v3(box.min), max: v3(box.max), vol: r3(vol), doors, panels});
  }
  return out;
}

/** Vents: two low and two high on the walls beside the way, off the panel. */
function vents(c, [a, b] = [0.24, 0.76]) {
  const n = c.axis, u = 2 - n, L = c.max[n] - c.min[n], y0 = c.min[1], out = [], inner = c.panels.find((p) => p.at === 'in');
  const wall = inner.n[u] < 0 ? 1 : -1; // the panel's own wall
  for (const [side, k, y] of [[-wall, a, 0.34], [-wall, b, 0.34], [wall, 0.14, 2.28], [wall, 0.86, 2.28]]) {
    const p = [0, y0 + y, 0], q = [0, 0, 0]; p[n] = c.min[n] + L * k; p[u] = side > 0 ? c.max[u] : c.min[u]; q[u] = -side;
    out.push({pos: v3(p), n: q});
  }
  return out;
}

// ----- all together

const at = {};
for (const [id, P] of Object.entries(REGION)) { const l = P?.spots ? chambers(id, P) : []; if (l.length) at[id] = l; }
for (const [id, l] of Object.entries(OWN)) at[id] = [...(at[id] ?? []), ...l.map((c) => ({...c, vol: r3((c.max[0] - c.min[0]) * (c.max[1] - c.min[1]) * (c.max[2] - c.min[2]))}))];
for (const [place, l] of Object.entries(at)) for (const c of l) c.vents ??= vents(c, VENTS_AT[`${place}/${c.id}`]);
const curtains = [...CURTAINS];
for (const {place, door, name, ...more} of DOOR_CURTAINS) {
  const P = REGION[place], s = P.spots.find((q) => q.id === door), n = s.axis === 'x' ? 2 : 0, f = facesOf(P, s, n);
  // The side with the air is where a zone of air begins behind the wall.
  const c = [0, 1, 2].map((i) => mid(s, i)), air = [-1, 1].find((sg) => { const q = c.slice(); q[n] = f[sg > 0 ? 1 : 0] + sg * 0.5; return P.zones.some((z) => z.kind === 'air' && holds(z, q)); });
  const out = f[air > 0 ? 0 : 1] + air * 0.05, min = s.min.slice(), max = s.max.slice(); min[n] = max[n] = out;
  const lo = min.slice(), hi = max.slice(); lo[n] = Math.min(out, f[air > 0 ? 1 : 0]) - (air < 0 ? 0.02 : 0); hi[n] = Math.max(out, f[air > 0 ? 1 : 0]) + (air > 0 ? 0.02 : 0);
  curtains.push({id: door.replace('_door', '_air'), place, name, n, air, kind: 'door', min: v3(min), max: v3(max), hold: {min: v3(lo), max: v3(hi)}, door, ...more});
}
void TOWN;

const doc = {version: 1, generator: 'apps/mvp/tools/gen-locks.mjs', cycle: CYCLE, puzzles: PUZZLES, at, curtains};
// One chamber, one curtain a line: a change is one line of the difference.
const row = (v) => JSON.stringify(v);
const text = `{\n "version": ${doc.version},\n "generator": ${row(doc.generator)},\n "cycle": ${row(doc.cycle)},\n "puzzles": ${row(doc.puzzles)},\n "at": {\n${Object.entries(at).map(([k, l]) => `  ${row(k)}: [\n${l.map((c) => `   ${row(c)}`).join(',\n')}\n  ]`).join(',\n')}\n },\n "curtains": [\n${curtains.map((c) => `  ${row(c)}`).join(',\n')}\n ]\n}\n`;
if (has('list')) for (const [k, l] of Object.entries(at)) for (const c of l) console.log(k, c.id, `${c.vol} m³`, c.panels.map((p) => `${p.at} [${p.pos.join(', ')}] n ${p.n.join(' ')}`).join(' · '));
if (has('check')) {
  let old = ''; try { old = readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n'); } catch { /* none yet */ }
  if (old !== text) { console.error('mvp-locks.json is not what tools/gen-locks.mjs writes: run it'); process.exit(1); }
  console.log(`ok: ${Object.values(at).flat().length} chambers, ${curtains.length} curtains`);
} else { writeFileSync(OUT, text); console.log(`${Object.values(at).flat().length} chambers, ${curtains.length} curtains → ${OUT}`); }
