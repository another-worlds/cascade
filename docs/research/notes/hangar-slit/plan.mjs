// The slit under the strelka: every size and place, once. City metres: x along the wedge to the east, y up, z south.
// Drawings (draw.mjs), checks (check.mjs) and the frames read plan.json, which this file writes.
import {writeFileSync} from 'node:fs';

export const P = {
  about: 'The slit of the hangars (docs/design/hangar-slit). Metres and seconds. Written by plan.mjs.',
  slit: {x: [-60, 2940], y: [-1060, -60], half: 80},
  rift: {bed: -470, arms: [[[4600, -3500], [2500, -1600], [1250, -700], [620, -199], [-120, -199], [-246, 0]], [[4900, 3300], [2500, 1450], [1250, 620], [620, 199], [-120, 199], [-246, 0]]], half: 70, main: 150},
  storey: {y: -20.3, gates: [[2, 81], [72, 81]]},
  // The gates of the port: `side` 1 is the south bank, -1 the north; z is the middle of the floor. The first two are in the game, the other four are the choice of 25.12.2026.
  // The north ones stand before the bridge over the arm (x 264 to 304). `cycle`: seconds of a gate for one ship in and one out (measured in the game), `drop`: how a room goes down the shaft, `house`: half its width, its depth.
  ports: {cycle: 185, drop: {v: 12, a: 1.3}, house: [28, 40], list: [{id: 'А1', side: 1, x: 2, z: 81}, {id: 'А2', side: 1, x: 72, z: 81}, {id: 'А3', side: 1, x: 217, z: 62}, {id: 'Б1', side: -1, x: -18, z: -62}, {id: 'Б2', side: -1, x: 145, z: -62}, {id: 'Б3', side: -1, x: 217, z: -62}]},
  // `pairs`: the masts nearest to the port have two cars, the upper one gives way in a pocket; `ledge`: m/s of a room on the emergency ledge to the next mast.
  // Lanes across the slit: the middle one for giants, one at each wall for the rooms.
  lanes: {middle: 88, side: 36},
  mast: {first: 25, pitch: 96, bay: 64, car: [64, 36, 14], pairs: 20, ledge: 1.5, v: 12, a: 1.3, slide: {v: 3, a: 0.8}},
  room: {w: 19, l: 31, h: 12.5},
  // Three streets along the slit, each at its own height.
  streets: {rooms: {y: -84, v: 17, a: 1.3}, giants: {y: -384, v: 3, a: 0.1}, cargo: {y: -752, v: 8, a: 0.8}},
  lifts: {x: [620, 1620, 2570], deck: [260, 88, 18], tower: [15, 30], ends: 141, v: 4, a: 0.2, block: 2000, blocks: 28, gears: 1000, shift: {v: 1, a: 0.1}, own: 12000},
  // The small lift inside a solid bay: crates and parts from the lower street to the cells; the plate as in the game (ADR 0105).
  small: {plate: [11, 6], v: 4, a: 0.8},
  // How the great lift works. The deck and its counterweight move as a mirror: weight.y = mirror - deck.y. One step of 2000 t is four slabs of 500 t,
  // one in each tower. While a ship stands in a cell its slabs wait on the shelf of the tower at that mirrored height; the store of free slabs is opposite the road.
  // `beams`: a ship lies on beams, one each `step`; they ride along the road on end wheels and slide sideways in the channels of the deck. One grid for all: an L cell stands 66 m from the middle, its beams 60 (decks.mjs).
  // `load`: tonnes counted for one ship of a class (L is a guess, XL the heaviest we take).
  weight: {mirror: -1135, slab: {size: [4.6, 25, 0.56], pitch: 0.66}, carriage: 5, pinions: 8, screws: 4, load: {L: 6000, XL: 43896}, beams: {step: 24, w: 4, l: 84, XL: 12, L: 12, rail: 41}},
  // How a mast works, tonnes: the car, the room, a small ship, the car's own counterweight inside the outer posts; `niche`: where the upper of two cars waits;
  // `gaps`: metres between two cars: the dispatcher keeps the first, both slow at the second, emergency brakes (`hard`, m/s2) at the third, screws lock at the fourth.
  masts_: {car: 240, room: 120, ship: 40, weight: 320, power: 15, niche: -56, gaps: [150, 120, 75, 25], hard: 3},
  // The two lights that Alex compares: the haze per metre everywhere (s0), more of it to the bottom (sL, thinner by e each Hs metres up), the share of the wall's lamps that burn.
  light: {lit: {s0: 0.0019, sL: 0.0012, Hs: 170, on: 1}, dark: {s0: 0.0050, sL: 0.0110, Hs: 140, on: 0.1}},
  // The lock at the bow stands aside: the lane of the north wall stays free for the rooms, its south side is sunk into the wall.
  bow: {x: [-60, 250], y: [-392, -312], z: [-44, 100], gate: [136, 72], leaf_s: 90, bridge: {x: 262, y: -404}},
  // Cells: the opening along the wall and up, the depth, one step of height.
  cells: {
    S: {open: [21, 12.5], deep: 34, step: 16, per: 3},
    M: {open: [64, 21], deep: 42, step: 25, per: 1},
    L: {open: [132, 34], deep: 84, step: 44, per: 2},
    XL: {open: [264, 62], deep: 134, step: 80, per: 1},
  },
  // `shield`: the side the first gate rolls to, away from the window; `stage`: the deck of the neighbours, `lounge` and its window, in x; `locks`: seconds the room waits in the chamber: gate 1 shuts, gate 2 opens.
  own: {mast: 25, side: -1, y: -530, hall: [146, 58, 30], neck: 44, gates: [3, 2, 0.6], chamber: 35, locks: [3, 3], open: [21, 13.5], people: -20, lounge: [42, 54], window: [12, 1.4], shield: -1, stage: [-39, -8.2]},
  fleet: {people: 820000, per: 200, M: 260, L: 24, XL: 6, day: 0.2, peak: 0.1, L_h: 2, XL_h: 0.25, heaviest: {name: '890 Jump', t: 43896}},
};

/** The rock between a point and the nearest arm of the rift, metres; under its bed there is only rock. */
export function rock(x, y, z) {
  if (y < P.rift.bed) return Math.min(999, P.rift.bed - y + 1);
  let best = 1e9;
  for (const arm of P.rift.arms) for (let i = 1; i < arm.length; i++) { const [a, c] = arm[i - 1], [e, f] = arm[i], u = e - a, v = f - c, t = Math.max(0, Math.min(1, ((x - a) * u + (z - c) * v) / (u * u + v * v))); best = Math.min(best, Math.hypot(x - a - t * u, z - c - t * v) - P.rift.half); }
  return best;
}
const inLift = (x, m = 0) => P.lifts.x.some((c) => Math.abs(x - c) < P.lifts.ends + m);
export const masts = [];
for (const side of [-1, 1]) for (let x = P.mast.first; x < P.slit.x[1] - 32; x += P.mast.pitch) if (!inLift(x, 32 + P.lifts.tower[0])) masts.push({side, x});

/** One column of cells at a mast, from the top street down. What stands where has a reason, not a dice roll: see `why`. */
export function column({side, x}) {
  const out = [], {S, M} = P.cells, k = Math.round((x - P.mast.first) / P.mast.pitch), own = P.own;
  const deepAt = (y) => { let d = 12; while (d < 140 && [-40, 0, 40].every((q) => [y + 10, y - 26].every((h) => rock(x + q, h, side * (P.slit.half + d)) > 14))) d += 2; return d - 2; };
  // Under the lock the south wall has no way for a room: the plant of air and power stands there.
  const end = side > 0 && x < P.bow.x[1] + 34 ? P.bow.y[1] + 6 : P.slit.y[0] + 24;
  let y = P.streets.rooms.y - 14, n = 0;
  while (y - S.step > end) {
    const crosses = [P.streets.giants.y, P.streets.cargo.y].find((s) => y > s - 16 && y - S.step < s + 16);
    if (crosses) { y = crosses - 16; continue; }
    if (x === own.mast && side === own.side && y > own.y && y - 34 < own.y + 30 && y - 34 < own.y) { out.push({kind: 'own', y: own.y, h: 34}); y = own.y - 4; continue; }
    const d = deepAt(y - 8);
    // Halls to work in: where it is quiet, under the bed of the rift, every tenth step. Medium ships: where the rock is deep enough for them.
    if (y < P.rift.bed - 34 && y > P.streets.cargo.y + 60 && (n + k * 2 + (side > 0 ? 3 : 0)) % 11 === 0) { out.push({kind: 'hall', y: y - 34, h: 34}); y -= 34; n++; continue; }
    if (d >= M.deep && (n * 3 + k + (side > 0 ? 2 : 0)) % 19 < 2) { out.push({kind: 'M', y: y - M.step, h: M.step}); y -= M.step; n++; continue; }
    if (d >= S.deep) out.push({kind: 'S', y: y - S.step, h: S.step}); else out.push({kind: 'gate', y: y - S.step, h: S.step});
    y -= S.step; n++;
  }
  return out;
}
/** The great cells at the three lifts: only where the rock behind the wall is deep enough. */
export function great() {
  const out = [];
  for (const [i, x] of P.lifts.x.entries()) for (const side of [-1, 1]) {
    let y = P.streets.giants.y + 260;
    while (y - 44 > P.slit.y[0] + 24) {
      const street = [P.streets.giants.y, P.streets.cargo.y].find((s) => y > s - 24 && y - 44 < s + 24);
      if (street) { y = street - 24; continue; }
      const free = (deep) => [-130, 0, 130].every((q) => rock(x + q, y, side * (P.slit.half + deep)) > 12);
      const big = (out.filter((c) => c.lift === i && c.side === side).length + i + (side > 0 ? 1 : 0)) % 3 === 1;
      if (big && y - 80 > P.slit.y[0] + 24 && free(P.cells.XL.deep) && ![P.streets.cargo.y].some((s) => y > s - 24 && y - 80 < s + 24)) { out.push({kind: 'XL', lift: i, side, x, y: y - 80}); y -= 80; continue; }
      if (free(P.cells.L.deep)) { out.push({kind: 'L', lift: i, side, x: x - 66, y: y - 44}, {kind: 'L', lift: i, side, x: x + 66, y: y - 44}); }
      y -= 44;
    }
  }
  return out;
}
const count = {};
for (const m of masts) for (const c of column(m)) count[c.kind] = (count[c.kind] ?? 0) + (P.cells[c.kind]?.per ?? 1);
for (const c of great()) count[c.kind] = (count[c.kind] ?? 0) + 1;
if (process.argv[1]?.endsWith('plan.mjs')) {
  writeFileSync(new URL('./plan.json', import.meta.url), JSON.stringify({...P, masts: masts.map((m) => ({...m, cells: column(m)})), great: great(), count}, null, 1).replace(/\n {4,}/g, ' ') + '\n');
  console.log(`masts ${masts.length}`, count);
}
export {count};
