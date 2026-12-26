// The air of the district's closed rooms (showcase stage 9, ADR 0070, draws it:
// game/air.mjs; game/looks.mjs names the fields). Outside there is no air here:
// the sky is black and the shadows are sharp. Indoors people work, melt, saw
// and breathe: the dust of a room takes the light of the room, a lamp glows
// only in its own room, smoke stands over the furnaces, steam over the pumps.
// How dusty a room is says what is done in it: an office is not a mine.
//
//   roomsAir(id, {rooms, lampsOf, light, look}) → the same answer as a kit
//       gives (kit.mjs): {name, air(eye), beams, jets, glows, update, material}
//   shut(id, room)   what a real lamp of the room needs to stay in it
//   dark.of(id)      whose light is switched off now (daily.mjs, named by index.mjs)
//
// Numbers for the eye, chosen by the agent by pictures; the world is in the core.
import * as THREE from 'three';
import {LEAST, lightLeft} from './daily/dark.mjs';

/** The rooms of a place whose light is off: [{key, min, max, k: 0 lit … 1 dark}]. */
export const dark = {of: () => []};

const LOOK = {
  office: {dust: 0.0035, lampAir: 0.008, bloom: 0.07, shade: [0.94, 0.98, 1.05], contrast: 1.03, vignette: 0.18, exposure: 1},
  hall: {dust: 0.0055, lampAir: 0.013, bloom: 0.09, shade: [0.90, 0.98, 1.07], contrast: 1.05, vignette: 0.24, exposure: 1},
  // A container yard under a roof: the far end stands in blue air, the lamps have halos.
  depot: {dust: 0.0085, lampAir: 0.020, bloom: 0.11, shade: [0.84, 0.96, 1.12], contrast: 1.08, vignette: 0.28, exposure: 1},
  // The gate house under its pipes, the canteen with a high bay, the locker room, the control room: models too.
  gate: {dust: 0.0095, lampAir: 0.026, bloom: 0.11, shade: [0.90, 0.98, 1.08], contrast: 1.17, vignette: 0.28, exposure: 1.06},
  mess: {dust: 0.0062, lampAir: 0.022, bloom: 0.12, shade: [0.93, 0.98, 1.06], contrast: 1.13, vignette: 0.26, exposure: 1.10},
  dress: {dust: 0.0080, lampAir: 0.025, bloom: 0.11, shade: [0.89, 0.98, 1.09], contrast: 1.15, vignette: 0.28, exposure: 1.06},
  desk: {dust: 0.0070, lampAir: 0.024, bloom: 0.13, shade: [0.86, 0.97, 1.12], contrast: 1.16, vignette: 0.30, exposure: 1.10},
  // The fitters' room with its welding booth, the firing range with its lamps behind slanted plates.
  shop: {dust: 0.0075, lampAir: 0.020, bloom: 0.12, shade: [0.95, 1.03, 0.98], contrast: 1.14, vignette: 0.26, exposure: 1.08},
  lane: {dust: 0.0080, lampAir: 0.026, bloom: 0.12, shade: [0.90, 0.98, 1.08], contrast: 1.16, vignette: 0.28, exposure: 1.08},
  hot: {dust: 0.010, lampAir: 0.022, bloom: 0.12, shade: [0.98, 0.97, 0.98], contrast: 1.07, vignette: 0.30, exposure: 0.98},
  cold: {dust: 0.007, lampAir: 0.016, bloom: 0.10, shade: [0.86, 0.98, 1.10], contrast: 1.05, vignette: 0.26, exposure: 1},
  humid: {dust: 0.006, lampAir: 0.014, bloom: 0.10, shade: [0.94, 1.0, 1.02], contrast: 1.04, vignette: 0.22, exposure: 1},
  cell: {dust: 0.006, lampAir: 0.018, bloom: 0.09, shade: [0.88, 0.98, 1.08], contrast: 1.06, vignette: 0.30, exposure: 0.98},
  mine: {dust: 0.013, lampAir: 0.032, bloom: 0.11, shade: [0.90, 0.98, 1.07], contrast: 1.08, vignette: 0.34, exposure: 1},
  old: {dust: 0.012, lampAir: 0.036, bloom: 0.11, shade: [0.90, 0.98, 1.08], contrast: 1.05, vignette: 0.36, exposure: 1},
  // The places with baked light have a haze of their own in the paint (looks/material.mjs): here only the lamps glow.
  own: {dust: 0.0018, lampAir: 0.014, bloom: 0.09, shade: [0.95, 0.98, 1.04], contrast: 1.03, vignette: 0.22, exposure: 1},
};

/** Over the open ground there is no air: a lamp hardly glows, and only in the glass of the visor (game/looks.mjs). */
const OPEN = {lampAir: 0.0008};

/** Which air a room has: by the place and the room, or by the kind of the room. */
const KIND = {hall: 'hall', vault: 'humid', mine: 'mine', tunnel: 'mine', room: 'office', airlock: 'office'};
const ROOMS = {
  hub: {hub_hall: 'depot', hub_lobby: 'gate', hub_canteen: 'mess', hub_lockers: 'dress', hub_control: 'desk'},
  smelter: {melt_hall: 'hot'},
  icework: {pump_hall: 'cold'},
  works: {fitters: 'shop', range: 'lane'},
  farm: {packing: 'humid', nursery: 'humid'},
  prison: {'*under': 'cell', '*stairwell': 'cell', '*old': 'old', gallery: 'mine', far_vein: 'mine', haulage: 'mine', wash: 'humid'},
  stash: {'*stash_hut': 'cell'},
};
const airOf = (id, r) => { const m = ROOMS[id] ?? {}; return m[r.id] ?? m[`*${r.of}`] ?? KIND[r.kind] ?? 'office'; };

/**
 * Steam and smoke: [x, y, z, foot radius, ax, ay, az (axis × length), top radius,
 * r, g, b (its light), density, r, g, b (the glow at the foot), speed].
 */
const smoke = (x, y, z, h, {foot = 0.5, top = 2.4, lean = [0, 0], c = [0.30, 0.25, 0.21], k = 0.42, glow = [0, 0, 0], v = 1.1} = {}) => [x, y, z, foot, lean[0], h, lean[1], top, ...c, k, ...glow, v];
const JETS = {
  // Over the tapholes and where the metal is poured; the hood over the launders does not catch it all.
  smelter: [
    smoke(-30, 2.0, -32.6, 9, {foot: 0.7, top: 2.6, lean: [0.5, 1.2], glow: [1.10, 0.42, 0.12]}), smoke(-4, 2.0, -32.6, 9, {foot: 0.7, top: 2.6, lean: [-0.5, 1.2], glow: [1.10, 0.42, 0.12]}),
    smoke(-30, 1.0, -18.8, 7, {foot: 0.5, top: 2.0, lean: [0.8, -0.6], glow: [0.90, 0.34, 0.10], k: 0.36}), smoke(-4, 1.0, -18.8, 7, {foot: 0.5, top: 2.0, lean: [-0.8, -0.6], glow: [0.90, 0.34, 0.10], k: 0.36}),
  ],
  // Cold breath of the ice: it falls from the mouth of the crusher and creeps along the floor.
  icework: [
    smoke(-46.8, 4.4, -30.2, -4.2, {foot: 0.5, top: 1.9, lean: [1.2, 2.2], c: [0.34, 0.40, 0.45], k: 0.40, v: 0.7}),
    smoke(-44.6, 0.5, -28.8, 0.7, {foot: 0.5, top: 1.5, lean: [6.0, 2.4], c: [0.30, 0.36, 0.41], k: 0.26, v: 0.5}),
  ],
  // The ovens of the batteries are never quite shut.
  works: [
    smoke(-18.8, 3.0, -23.6, 4.6, {foot: 0.35, top: 1.4, lean: [0.4, 0.9], k: 0.30, glow: [0.30, 0.12, 0.04]}), smoke(20, 2.6, -23.6, 4.6, {foot: 0.35, top: 1.4, lean: [-0.4, 0.9], k: 0.26}),
  ],
  // Mist over the beds: it falls from the pipes.
  farm: [-16, 9, 34].flatMap((x) => [-70, -44].map((z) => smoke(x, 3.6, z, -2.8, {foot: 0.25, top: 1.7, lean: [0, 1.6], c: [0.42, 0.47, 0.46], k: 0.20, v: 0.6}))),
  prison: [
    // The showers; a pipe of the old pump that has leaked for years.
    smoke(-39.4, -5.4, -36.0, -2.3, {foot: 0.3, top: 1.1, lean: [0.2, 0.3], c: [0.30, 0.34, 0.36], k: 0.34, v: 0.8}), smoke(-43.2, -6.0, -41.2, 0.9, {foot: 0.06, top: 0.5, lean: [0.7, 1.3], c: [0.34, 0.36, 0.38], k: 1.1, v: 1.9}),
    // Dust at the face of the gallery and of the far vein.
    smoke(-27, -7.8, 14.4, 2.6, {foot: 0.9, top: 1.8, lean: [0.6, -2.4], c: [0.26, 0.23, 0.19], k: 0.26, v: 0.5}), smoke(-27, -7.8, 43.4, 2.6, {foot: 0.9, top: 1.8, lean: [-0.6, -2.4], c: [0.20, 0.22, 0.24], k: 0.26, v: 0.5}),
  ],
  hub: [smoke(-49.9, 1.5, -43.2, 0.5, {foot: 0.05, top: 0.20, c: [0.5, 0.5, 0.5], k: 0.7, v: 0.35})],
};

const inside = (r, p, e = 0) => [0, 1, 2].every((i) => p[i] > r.min[i] - e && p[i] < r.max[i] + e);
const nameOf = (id, r) => `${id}:${r.id}`;
/** For `userData.air` of a real lamp: it glows in its room only. */
export const shut = (id, r, q = {}) => ({room: nameOf(id, r), min: r.min.slice(), max: r.max.slice(), dir: null, cone: 0.6, ...q});

/**
 * @param rooms    the place's closed rooms (the core's): {id, kind, of, min, max}
 * @param lampsOf  the lamps of a room that are drawn: [{p, c: [r, g, b], i, r, d}], `i` is the light at 1 m
 * @param light    (x, y, z) → [r, g, b], the light of a point in the room
 * @param look     one air for all the rooms (the places with a look of their own)
 */
export function roomsAir(id, {rooms, lampsOf = () => [], light, look = null}) {
  if (!rooms?.length) return null;
  const list = rooms.map((r) => ({...r, look: LOOK[look ?? airOf(id, r)], name: nameOf(id, r)}));
  // The dust ends where the rooms round the eyes end: all the rooms of one building.
  const shutOf = (r) => {
    const of = r.of ? list.filter((q) => q.of === r.of) : [r];
    return [[0, 1, 2].map((i) => Math.min(...of.map((q) => q.min[i]))), [0, 1, 2].map((i) => Math.max(...of.map((q) => q.max[i])))];
  };
  const glows = [], seen = new Set();
  for (const r of list) {
    r.box = shutOf(r);
    for (const l of lampsOf(r)) {
      const key = l.p.map((v) => v.toFixed(1)).join();
      if (seen.has(key) || !inside(r, l.p, 0.12)) continue;
      seen.add(key);
      const k = l.i * Math.PI, down = !!l.d;
      glows.push([...l.p, (l.r ?? 14) * 1.1, l.c[0] * k, l.c[1] * k, l.c[2] * k, shut(id, r, down ? {dir: l.d, cone: 1, from: 0.35, to: 0.92} : {})]);
    }
  }
  /** The light its dust is lit by: the mean of the room at a man's height. */
  const lit = (r) => {
    if (r.c) return r.c;
    const c = [0, 0, 0], at = (i, k) => r.min[i] + (r.max[i] - r.min[i]) * k;
    let n = 0;
    for (const a of [0.2, 0.5, 0.8]) for (const b of [0.2, 0.5, 0.8]) { const q = light(at(0, a), r.min[1] + 1.5, at(2, b)); if (q) { n++; for (let i = 0; i < 3; i++) c[i] += q[i]; } }
    return r.c = n ? c.map((v) => v / n) : [0.2, 0.19, 0.17];
  };
  // Over each bed of a greenhouse hangs a row of grow lamps (machines.mjs, vault): a curtain of light falls from it.
  for (const r of list) {
    if (r.kind !== 'vault') continue;
    const x = (r.min[0] + r.max[0]) / 2;
    r.beams = [-4.9, 0, 4.9].map((q) => [x + q - 1, 0.7, r.min[2] + 1, x + q + 1, q ? 3.35 : 4.6, r.max[2] - 3.8, 0, 0, 0.45, 0.35, 1, 0.84, 0.92, 0.035, 0, 0]);
  }
  const answers = new Map(), none = [], jets = (JETS[id] ?? []).map((q) => q.slice());
  let now = null, was = '';
  // What a switch puts out: a lamp stops glowing, dust, shafts and smoke keep what comes through the doors.
  const lamps = glows.map((q) => ({q, full: q.slice(4, 7), p: [0, 1, 2].map((i) => Math.min(q[7].max[i] - 0.1, Math.max(q[7].min[i] + 0.1, q[i])))}));
  const clouds = jets.map((q) => ({q, full: q.slice(8, 11)})), shafts = list.flatMap((r) => (r.beams ?? []).map((q) => ({q, full: q[13], p: [(r.min[0] + r.max[0]) / 2, r.min[1] + 1, (r.min[2] + r.max[2]) / 2]})));
  function follow(off) {
    const key = off.map((r) => `${r.key} ${r.k.toFixed(2)}`).join();
    if (key === was) return;
    was = key;
    const burns = (p) => Math.max(0, (lightLeft(off, p) - LEAST) / (1 - LEAST));
    for (const {q, full, p} of lamps) { const k = burns(p); for (let i = 0; i < 3; i++) q[4 + i] = full[i] * k; }
    for (const {q, full, p} of shafts) q[13] = full * burns(p);
    for (const {q, full} of clouds) { const k = lightLeft(off, q); for (let i = 0; i < 3; i++) q[8 + i] = full[i] * k; }
  }
  /** What the eyes at a point of the place breathe: null outside the rooms. */
  function air(eye) {
    const r = now = list.find((q) => inside(q, eye, 0.3)) ?? null, off = dark.of(id);
    follow(off);
    if (!r) return null;
    if (!answers.has(r)) answers.set(r, {kit: id, look: r.look, room: r.name, name: r.id, sun: false, box: r.box, light: {c: lit(r)}});
    const a = answers.get(r), k = off.length ? lightLeft(off, eye) : 1;
    a.light.c = k > 0.999 ? lit(r) : lit(r).map((v) => v * k);
    return a;
  }
  return {name: `rooms:${id}`, air, open: OPEN, get beams() { return now?.beams ?? none; }, jets, glows, update() {}, material: {}, root: new THREE.Object3D()};
}

const view = (id, label, place, x, z, look, hint = 0) => ({id: `look-${id}`, label, group: 'district', at: {place, x, z, look, hint}});
/** Where the air of the halls is seen best, for the debugger's list. */
export const JUMPS = [
  view('hub-hall', '«Перевал»: зал склада и сортировки', 'hub', -45.8, -18.4, [10, 4, -36]),
  view('hub-canteen', '«Перевал»: столовая', 'hub', -51.4, -25, [-66, 1.2, -40]),
  view('melt-hall', '«Горн»: плавильный зал', 'smelter', 12, -26, [-20, 3.5, -32]),
  view('pump-hall', '«Ледник»: насосный зал', 'icework', -25.4, -12, [-44, 2.5, -28]),
  view('works-hall', '«Север»: станочный зал', 'works', -16.4, -23.4, [20, 2.5, -46]),
  view('vault', '«Оранжереи»: под сводом', 'farm', 11.6, -29.5, [7, 1.6, -70]),
  view('prison-mess', 'Тишина: тюремная столовая', 'prison', -14.8, -34.8, [-33, -7, -28], -8),
  view('prison-wash', 'Тишина: душевая и старый насос', 'prison', -38.4, -36, [-44, -7, -42], -8),
  view('prison-gallery', 'Тишина: забой', 'prison', -26.5, -20.4, [-27, -6.6, 14], -8),
  view('prison-haulage', 'Тишина: откаточный зал', 'prison', 16.5, 29.5, [-6, -11, 30], -13),
];
