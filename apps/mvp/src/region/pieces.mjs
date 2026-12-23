// The common pieces of the district's places, drawn from the lists of
// mvp-region-places.json: buildings with rooms lit by their own lamps, doors
// that slide, windows, kiosks, masts, signs, people. src/region/parts.mjs has
// the furniture and the machines by `style`, src/region/dress.mjs what only
// one place has.
//
//   const B = new Look(id, P, theme); const built = B.build();
//   built = {group, colliders, anchors, doors, people, update(dt, eye), dispose()}
//
// To add a look: register({styles: {name(B, s, K)}, decor: {kind(B, d, K)},
// themes: {place: {…}}, dress: {place(B, K)}, own: {place(id, P, B)}}).
//   styles  draw a solid by its `style` (the kit already has the paint's light
//           set: the lamps of the room the solid stands in, or the yard's)
//   dress   is called at the end with the whole place
//   after   (one function) the same for every place, before its dress
//   own     draws the place's buildings, solids and decor itself; the doors,
//           kiosks, people, colliders and anchors still come from here
//
// Doors: built.doors[id] = {id, spot, k: 0 shut … 1 open, lock, hold}. `lock`
// (from the data, or set by a part) keeps it shut, `hold` 'open' | 'shut'
// orders it. The two doors of an airlock (`pair`) are never open together.
// People: built.people.show(id, false) hides the one who stands at a spot.
import * as THREE from 'three';
import {Kit, PAT, makeLight, placeMaterial, cuts, clamp, lerp, hash, rng, lin, mix, fixWords, dirOf} from './look.mjs';
import {makePeople} from '../people.mjs';
import {placeUniforms} from '../places.mjs';
import {planRooms, splitByRoom, OUTSIDE} from './seen.mjs';
import {roomsAir} from './air.mjs';

export {Kit, PAT, makeLight, placeMaterial, cuts, clamp, lerp, hash, rng, lin, mix, dirOf};

export const STYLES = {}, DECOR = {}, THEMES = {}, DRESS = {}, OWN = {}, AFTER = [], LIT = [];
/** styles, decor: how a solid or a decor looks; lit(B): adds lamps to the yard before it is lit; after(B): draws more when all else stands. */
export function register({styles, decor, themes, dress, own, lit, after}) {
  Object.assign(STYLES, styles); Object.assign(DECOR, decor); Object.assign(THEMES, themes); Object.assign(DRESS, dress); Object.assign(OWN, own);
  if (lit) LIT.push(lit);
  if (after) AFTER.push(after);
}

/** Colours of a place; a theme changes some of them. */
export const BASE = {
  shell: 0x9aa2aa, shell2: 0x747d86, trim: 0x2a2f35, accent: 0xe8752a, second: 0xf2c230,
  wall: 0xb4bac0, wall2: 0x878f97, floor: 0x5b6269, ceil: 0x7d858d, steel: 0x8b939b, dark: 0x1b1f24,
  pave: 0x6a6d70, lamp: [1, 0.92, 0.8], bay: [0.94, 0.97, 1], line: 0xfff0d8, screen: 0x0e2a34,
};
/** The colour of a good on its crates and tanks (kept close to mvp-region.json's). */
export const GOOD = {ice: 0x9fd3e6, water: 0x3f9fd0, ore_fe: 0x9a5a3c, ore_ti: 0x7c8796, ore_cu: 0xb5703c, ore_li: 0xb9a9c9, metal: 0x8f9aa6, alloy: 0x5f7fa8, parts: 0xc7a23a, cells: 0x4fae6a, modules: 0x7a5fb0, ammo: 0x6d7a3a, food: 0xc9a86a, meds: 0xd8dde2, slag: 0x4b4744};
export const GOOD_RU = {ice: 'ЛЁД', water: 'ВОДА', ore_fe: 'РУДА Fe', ore_ti: 'РУДА Ti', ore_cu: 'РУДА Cu', ore_li: 'РУДА Li', metal: 'МЕТАЛЛ', alloy: 'СПЛАВ', parts: 'ДЕТАЛИ', cells: 'ЯЧЕЙКИ', modules: 'МОДУЛИ', ammo: 'ПАТРОНЫ', food: 'ПРОДУКТЫ', meds: 'МЕДИКАМЕНТЫ'};

/** How a building looks outside, by its style. */
export const SHELL = {
  hall: {p: PAT.panel, q: 0, plinth: 1.2, band: [5.6, 6.0], upper: 6.0, fin: 8.6, finW: 0.6, finD: 0.32, cornice: 1.0, line: true, units: 7, lantern: 3},
  office: {p: PAT.panel, q: 1, plinth: 0.6, band: [3.7, 3.95], upper: 99, fin: 6.2, finW: 0.32, finD: 0.16, cornice: 0.6, line: true, units: 3},
  farm: {p: PAT.panel, q: 1, plinth: 0.6, band: [3.75, 3.95], upper: 99, fin: 6.2, finW: 0.32, finD: 0.16, cornice: 0.6, line: true, units: 4},
  porch: {p: PAT.panel, q: 1, plinth: 0.25, band: null, upper: 99, fin: 0, cornice: 0.32, line: true, units: 0, accent: true},
  building: {p: PAT.panel, q: 1, plinth: 0.4, band: null, upper: 99, fin: 5, finW: 0.24, finD: 0.12, cornice: 0.4, line: false, units: 1},
};

const SIDES = [['N', 2, -1], ['S', 2, 1], ['W', 0, -1], ['E', 0, 1]];
const mid = (o) => o.min.map((v, i) => (v + o.max[i]) / 2);
/** The parts of [a, b] that no block [p, q] covers. */
export function runs(a, b, blocks) {
  let out = [[a, b]];
  for (const [p, q] of blocks) out = out.flatMap(([x, y]) => (q <= x || p >= y ? [[x, y]] : [[x, p], [q, y]].filter(([m, n]) => n - m > 0.05)));
  return out;
}
/** The pavement of a yard lies a hand under the floors. */
export const YARD_Y = -0.03;

export class Look {
  constructor(id, P, theme = null) {
    this.id = id; this.P = P;
    this.T = {...BASE, ...(THEMES[id.split(':')[0]] ?? {}), ...(theme ?? {})};
    this.K = new Kit(id, this.T);
    this.group = new THREE.Group(); this.group.name = `place:${id}`;
    this.colliders = []; this.updates = []; this.doors = {}; this.yardLamps = []; this.lights = [];
    this.anchors = {terminals: [], pads: [], waysigns: []};
    this.buildings = (P.decor ?? []).filter((d) => d.kind === 'building');
    this.opens = this.buildings.flatMap((b) => b.opens.map((o) => ({...o, of: b.id})));
    this.rooms = Object.fromEntries((P.rooms ?? []).map((r) => [r.id, {...r, lamps: []}]));
    this.roomList = Object.values(this.rooms);
    this.insideR = 170;
  }

  // ----- light

  roomAt(p, e = 0.05) { return this.roomList.find((r) => [0, 1, 2].every((i) => p[i] > r.min[i] - e && p[i] < r.max[i] + e)) ?? null; }
  /** A lamp of the yard: `i` the light at 1 m. */
  lamp(p, i, {c = this.T.lamp, r = 30, d = null, point = false} = {}) { this.yardLamps.push({p, c, i, r, d}); if (point) this.point(p, i, c, r); }
  /** A source for the pool of real lights (game/lights.mjs): it lights what others draw. */
  point(p, i, c = this.T.lamp, r = 14, parent = this.group) {
    const l = new THREE.PointLight(new THREE.Color(...c), i * Math.PI, r, 2);
    l.position.set(...p); parent.add(l); this.lights.push(l);
    return l;
  }
  /** The lamps of a room on its ceiling, their strength set so that the floor under them has `level`. */
  planLamps(r) {
    const [w, h, d] = r.max.map((v, i) => v - r.min[i]), T = this.T, o = {...(ROOM[r.kind] ?? ROOM.room), ...(T.rooms?.[r.id] ?? T.roomKinds?.[r.kind] ?? {})};
    r.style = o;
    const tall = h > 7, S = o.spacing ?? (tall ? clamp(h * 0.62, 8, 12) : 3.6);
    const nx = Math.max(1, Math.round(w / S)), nz = Math.max(1, Math.round(d / S)), y = r.max[1] - (tall ? o.drop ?? 1.7 : 0.08);
    const c = o.lamp ?? (tall ? T.bay : T.lamp);
    r.lamps = o.lamps ? (typeof o.lamps === 'function' ? o.lamps(r) : o.lamps).map((l) => ({c, ...l})) : [];
    if (!o.lamps) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) r.lamps.push({p: [r.min[0] + (i + 0.5) * w / nx, y, r.min[2] + (j + 0.5) * d / nz], c, i: 1, r: Math.max(S * 2.4, h * 1.9), ...(tall ? {d: [0, -1, 0]} : {}), tall});
    // The strength from the middle of the room.
    const probe = makeLight(r.lamps, {reach: 60}), a = [0, 0, 0, 1], at = tall ? r.min[1] : r.min[1] + 0.8;
    probe(lerp(r.min[0], r.max[0], 0.5), at, lerp(r.min[2], r.max[2], 0.5), 0, 1, 0, a);
    const k = (o.level ?? 0.5) / Math.max(1e-6, Math.max(...a.slice(0, 3)));
    for (const l of r.lamps) if (!l.own) l.i *= k;
    const amb = (o.level ?? 0.5) * (o.amb ?? 0.34), extra = (typeof o.extra === 'function' ? o.extra(r) : o.extra) ?? [];
    r.light = makeLight([...r.lamps, ...extra], {box: r, amb: c.map((v) => v * amb), ao: o.ao ?? 0.42});
    r.light.sun = !!o.sun; // the sun comes in by its windows
    // One real source for each few lamps.
    const every = Math.max(1, Math.ceil(r.lamps.length / (tall ? 6 : 1)));
    r.lamps.forEach((l, i) => { if (i % every === (every >> 1)) this.point([l.p[0], l.p[1] - (l.low ?? (tall ? 2 : 0.5)), l.p[2]], l.i * Math.min(every, 3), l.c, (l.r ?? 14) * 1.2); });
  }

  // ----- buildings

  /** The openings and the neighbours a wall face touches: rectangles on it. */
  holesOn(ax, s, c, box, {inside = false, self = null} = {}) {
    const u = ax === 0 ? 2 : 0, out = [];
    const rect = (o, as) => { const r = {u0: Math.max(o.min[u], box.min[u]), u1: Math.min(o.max[u], box.max[u]), v0: Math.max(o.min[1], box.min[1]), v1: Math.min(o.max[1], box.max[1]), as, o}; if (r.u1 - r.u0 > 0.02 && r.v1 - r.v0 > 0.02) out.push(r); };
    const e = 0.03;
    for (const o of this.opens) {
      // Outside: the opening comes from within up to the face. Inside a room: it leaves from the face.
      const k = inside ? s : -s;
      if (k > 0 ? o.min[ax] <= c + e && o.max[ax] > c + e : o.max[ax] >= c - e && o.min[ax] < c - e) rect(o, o.as);
    }
    if (!inside) for (const b of this.buildings) if (b !== self && (s > 0 ? b.min[ax] <= c + 0.06 && b.max[ax] > c + 0.06 : b.max[ax] >= c - 0.06 && b.min[ax] < c - 0.06)) rect(b, 'near');
    return out;
  }
  /** A box on a wall: along u0…u1, up v0…v1, out of it d0…d1. */
  wbox(ax, s, c, u0, u1, v0, v1, d0, d1, o = {}) {
    const a = [0, v0, 0], b = [0, v1, 0], u = ax === 0 ? 2 : 0;
    a[u] = u0; b[u] = u1; a[ax] = c + s * d0; b[ax] = c + s * d1;
    this.K.box(a, b, {faces: 'NSEWTB', ...o});
    return this;
  }
  shell(b) {
    const {K, T} = this, S = {...(SHELL[b.style ?? b.kind] ?? SHELL[b.name ? 'porch' : 'building'] ?? SHELL.building), ...(T.shells?.[b.id] ?? {})};
    if (S.skip) return;
    const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max, H = y1 - y0;
    const c1 = S.c ?? (S.accent ? T.accent : T.shell), c2 = S.c2 ?? T.shell2;
    // The lit strip under the crown washes the wall below it.
    const yard = K.yard, strip = lin(T.line), fall = Math.max(3.2, H * 0.32), wash = (x, y, z, nx, ny, nz, o) => {
      yard(x, y, z, nx, ny, nz, o);
      const t = y1 - S.cornice - y; if (ny > 0.5 || ny < -0.5 || t < -0.05) return;
      const k = (S.wash ?? T.wash ?? 0.26) * (0.24 + 0.76 * Math.exp(-t / fall)); for (let i = 0; i < 3; i++) o[i] += strip[i] * k;
    };
    K.out('shell', S.line ? wash : null);
    for (const [side, ax, s] of SIDES) {
      const u = ax === 0 ? 2 : 0, c = s > 0 ? b.max[ax] : b.min[ax], holes = this.holesOn(ax, s, c, b, {self: b});
      const us = cuts(b.min[u], b.max[u], 3.2, holes.flatMap((h) => [h.u0, h.u1])), vs = cuts(y0, y1, 3, [y0 + S.plinth, ...(S.band ?? []).map((v) => y0 + v), y0 + S.upper, ...holes.flatMap((h) => [h.v0, h.v1])].filter((v) => v < y1));
      const skip = (p, q) => holes.some((h) => p > h.u0 && p < h.u1 && q > h.v0 && q < h.v1);
      K.grid(ax === 0 ? 'x' : 'z', s, c, us, vs, {skip, u0: b.min[u], v0: y0 + S.plinth, style: (p, q) => (q - y0 < S.upper ? {c: c1, r: 0.55, m: 0.12, p: S.p, q: S.q} : {c: c2, r: 0.5, m: 0.3, p: PAT.rib, q: 0})});
      const at = (v0, v1, m = 0.0, only = null) => holes.filter((h) => h.v0 < v1 && h.v1 > v0 && (!only || only(h))).map((h) => [h.u0 - m, h.u1 + m]);
      const near = holes.filter((h) => h.as === 'near');
      // The plinth, the band of colour, the crown.
      K.set({c: T.trim, r: 0.7, m: 0.1});
      for (const [p, q] of runs(b.min[u] - 0.08, b.max[u] + 0.08, at(y0, y0 + S.plinth, 0.14))) this.wbox(ax, s, c, p, q, y0, y0 + S.plinth, 0, 0.08, {bevel: 0.025, faces: 'NSEWT', step: 6});
      if (S.band && y0 + S.band[1] < y1 - 0.3) { K.set({c: T.accent, r: 0.45, m: 0.1}); for (const [p, q] of runs(b.min[u] - 0.05, b.max[u] + 0.05, at(y0 + S.band[0], y0 + S.band[1], 0.12))) this.wbox(ax, s, c, p, q, y0 + S.band[0], y0 + S.band[1], 0, 0.05, {bevel: 0.015, step: 6}); }
      if (S.cornice) {
        const free = runs(b.min[u] - 0.22, b.max[u] + 0.22, near.filter((h) => h.v1 > y1 - 0.2).map((h) => [h.u0 - 0.3, h.u1 + 0.3]));
        K.set({c: S.accent ? T.trim : T.shell2, r: 0.5, m: 0.25});
        for (const [p, q] of free) this.wbox(ax, s, c, p, q, y1 - S.cornice, y1 + 0.35, -0.3, 0.22, {bevel: 0.05, step: 6});
        if (S.line) { K.set({c: T.line, g: 1.7}); for (const [p, q] of free) this.wbox(ax, s, c, p + 0.3, q - 0.3, y1 - S.cornice - 0.07, y1 - S.cornice, 0.05, 0.16, {faces: 'NSEWB'}); }
      }
      // Fins every few metres; they pass before wide windows and stop at doors and big signs.
      const signs = (this.P.decor ?? []).filter((d) => d.kind === 'sign' && d.big && d.facing[ax] * s > 0.9 && Math.abs(d.pos[ax] - c) < 0.6).map((d) => ({u0: d.pos[u] - d.w / 2 - 0.2, u1: d.pos[u] + d.w / 2 + 0.2, v0: d.pos[1] - d.h / 2, v1: d.pos[1] + d.h / 2}));
      if (S.fin) {
        const L = b.max[u] - b.min[u], n = Math.max(1, Math.round(L / S.fin));
        for (let i = 0; i <= n; i++) {
          const m = b.min[u] + L * i / n, w = S.finW * (i === 0 || i === n ? 1.25 : 1) / 2;
          const cut = [...holes.filter((h) => !(h.as === 'window' && h.u1 - h.u0 > 12)), ...signs].filter((h) => m + w > h.u0 - 0.2 && m - w < h.u1 + 0.2).map((h) => [h.v0 - 0.25, h.v1 + 0.25]);
          K.set({c: T.shell2, r: 0.5, m: 0.25});
          for (const [p, q] of runs(y0, y1 - S.cornice, cut)) if (q - p > 0.6) this.wbox(ax, s, c, m - w, m + w, p, q, 0, S.finD, {bevel: 0.04, faces: 'NSEWTB'});
        }
      }
    }
    K.out('shell');
    // The roof: slabs, lanterns with light in their sides, machines.
    const over = this.buildings.filter((o) => o !== b && o.max[1] > y1 && o.min[1] <= y1);
    K.set({c: T.shell2, r: 0.8, m: 0.05, p: PAT.panel, q: 2}).grid('y', 1, y1, cuts(x0, x1, 6), cuts(z0, z1, 6), {u0: x0, v0: z0, skip: (p, q) => over.some((o) => p > o.min[0] && p < o.max[0] && q > o.min[2] && q < o.max[2])});
    const R = rng(Math.round(x0 * 31 + z0 * 17 + 5)), w = x1 - x0, d = z1 - z0;
    if (S.lantern && w > 30) for (let i = 0; i < S.lantern; i++) {
      const cx = x0 + w * (i + 0.5) / S.lantern, lw = Math.min(5, w / S.lantern * 0.3), a = z0 + d * 0.14, e = z1 - d * 0.14;
      K.set({c: T.shell, r: 0.5, m: 0.2, p: PAT.panel, q: 0}).box([cx - lw, y1, a], [cx + lw, y1 + 2.2, e], {bevel: 0.12});
      K.set({c: T.line, g: 1.1}); for (const q of [-1, 1]) K.box([cx + q * lw, y1 + 0.9, a + 1], [cx + q * (lw + 0.03), y1 + 1.6, e - 1], {faces: 'NSEWTB'});
      K.set({c: T.trim, r: 0.6, m: 0.2}); for (let z = a + 3; z < e - 1; z += 4) for (const q of [-1, 1]) K.box([cx + q * lw, y1 + 0.2, z - 0.1], [cx + q * (lw + 0.12), y1 + 2.0, z + 0.1], {faces: 'NSEWTB'});
    }
    for (let i = 0; i < S.units; i++) {
      const ux = lerp(x0 + 3, x1 - 3, (i + 0.5) / S.units), uz = lerp(z0 + 2.5, z1 - 2.5, 0.12 + 0.76 * R()), k = 0.7 + R() * 0.6;
      if (S.lantern && w > 30) { const g = ((ux - x0) / w * S.lantern) % 1; if (Math.abs(g - 0.5) < 0.24) continue; }
      if (over.some((o) => ux > o.min[0] - 2 && ux < o.max[0] + 2 && uz > o.min[2] - 2 && uz < o.max[2] + 2)) continue;
      K.set({c: T.steel, r: 0.45, m: 0.5, p: PAT.louvre, q: 1}).box([ux - 1.5 * k, y1, uz - 1.1 * k], [ux + 1.5 * k, y1 + 1.5 * k, uz + 1.1 * k], {bevel: 0.05});
      K.set({c: T.trim, r: 0.5, m: 0.4}).cyl([ux - 0.6 * k, y1 + 1.5 * k, uz], [ux - 0.6 * k, y1 + 1.5 * k + 0.18, uz], 0.5 * k, 0.5 * k, 14); K.cyl([ux + 0.7 * k, y1 + 1.5 * k, uz], [ux + 0.7 * k, y1 + 1.5 * k + 0.18, uz], 0.5 * k, 0.5 * k, 14);
    }
  }
  /** The walls, floor and ceiling of a room, its lamps. */
  lining(r) {
    const {K, T} = this, o = r.style;
    if (o.skip) return;
    const [x0, y0, z0] = r.min, [x1, y1, z1] = r.max, h = y1 - y0, tall = h > 7, col = {...T, ...(o.colors ?? {})};
    const st = tall ? 4 : 1.8;
    K.in(r.light, 'in');
    const bands = o.wall?.(col, h) ?? (tall
      ? [[0.35, {c: col.trim, r: 0.6, m: 0.1}], [3.4, {c: col.wall2, r: 0.55, m: 0.08, p: PAT.panel, q: 0}], [3.62, {c: col.accent, r: 0.5}], [99, {c: col.wall, r: 0.6, m: 0.15, p: PAT.rib, q: 1}]]
      : [[0.14, {c: col.trim, r: 0.6, m: 0.1}], [1.12, {c: col.wall2, r: 0.55, m: 0.05, p: PAT.panel, q: 1}], [1.19, {c: col.accent, r: 0.5}], [99, {c: col.wall, r: 0.6, m: 0.03, p: PAT.panel, q: 7}]]);
    const paint = (q) => bands.find(([v]) => q - y0 < v)[1];
    for (const [side, ax, s] of SIDES) {
      const u = ax === 0 ? 2 : 0, c = s > 0 ? r.max[ax] : r.min[ax], holes = this.holesOn(ax, s, c, r, {inside: true});
      const us = cuts(r.min[u], r.max[u], st, holes.flatMap((q) => [q.u0, q.u1]), 1), vs = cuts(y0, y1, st, [...bands.map(([v]) => y0 + v).filter((v) => v < y1), ...holes.flatMap((q) => [q.v0, q.v1])], 1);
      K.grid(ax === 0 ? 'x' : 'z', -s, c, us, vs, {skip: (p, q) => holes.some((g) => p > g.u0 && p < g.u1 && q > g.v0 && q < g.v1), style: (p, q) => paint(q), u0: r.min[u], v0: y0});
      // Upright beams of a hall, a frame round each opening.
      if (tall && !o.plain) {
        const L = r.max[u] - r.min[u], n = Math.max(1, Math.round(L / 8.6));
        K.set({c: col.steel, r: 0.5, m: 0.4});
        for (let i = 1; i < n; i++) {
          const m = r.min[u] + L * i / n, cut = holes.filter((g) => m + 0.3 > g.u0 - 0.2 && m - 0.3 < g.u1 + 0.2).map((g) => [g.v0 - 0.2, g.v1 + 0.2]);
          for (const [p, q] of runs(y0, y1, cut)) if (q - p > 1) this.wbox(ax, -s, c, m - 0.22, m + 0.22, p, q, 0, 0.36, {bevel: 0.03, step: 4});
        }
      }
      for (const g of holes) if (g.as !== 'near') this.frame(ax, -s, c, g, r.light, 'in', tall ? col.accent : col.trim);
    }
    // A way down through the ground: no floor over it, no ceiling under it, its four sides between the two.
    const pits = (this.P.cuts ?? []).filter((q) => q[0] < x1 - 0.1 && q[2] > x0 + 0.1 && q[1] < z1 - 0.1 && q[3] > z0 + 0.1), inPit = (p, q) => pits.some((k) => p > k[0] && p < k[2] && q > k[1] && q < k[3]);
    const holed = (y) => (pits.length && y > -1.5 && y < 0.3 ? {x: pits.flatMap((k) => [k[0], k[2]]), z: pits.flatMap((k) => [k[1], k[3]]), skip: inPit} : {x: [], z: [], skip: null}), low = holed(y0), top = holed(y1);
    const fl = o.floor ?? (tall ? {c: col.floor, r: 0.42, m: 0.05, p: PAT.pave, q: 0} : {c: col.floor, r: 0.4, m: 0.03, p: PAT.tile, q: 0});
    K.set(fl).grid('y', 1, y0, cuts(x0, x1, tall ? 2.6 : 1.4, low.x, 1), cuts(z0, z1, tall ? 2.6 : 1.4, low.z, 1), {u0: x0, v0: z0, skip: low.skip});
    const ce = o.ceil ?? (tall ? {c: mix(col.dark, col.wall2, 0.42), r: 0.8, m: 0.1, p: PAT.rib, q: 1} : {c: col.ceil, r: 0.8, p: PAT.panel, q: 6});
    // It goes on into the walls: no thread of sun comes in under its edge.
    const wide = (a, b, e) => [a - 0.18, ...cuts(a, b, tall ? 6 : 1.4, e, 1), b + 0.18];
    K.set(ce).grid('y', -1, y1, wide(x0, x1, top.x), wide(z0, z1, top.z), {u0: x0, v0: z0, skip: top.skip});
    if (top.skip && y1 < -0.05) for (const [a, b, c, d] of pits) {
      const xs = cuts(a, c, st), zs = cuts(b, d, st), v = {u0: a, v0: y1};
      K.set({c: col.trim, r: 0.6, m: 0.1}).grid('x', 1, a, zs, [y1, 0], v).grid('x', -1, c, zs, [y1, 0], v).grid('z', 1, b, xs, [y1, 0], v).grid('z', -1, d, xs, [y1, 0], v);
    }
    if (tall && !o.plain) {
      // Trusses across the short way.
      const alongX = x1 - x0 > z1 - z0, u = alongX ? 0 : 2, L = r.max[u] - r.min[u], n = Math.max(1, Math.round(L / 8.6)), [p0, p1] = alongX ? [z0, z1] : [x0, x1];
      const bx = (m, w, a, e, q0, q1) => { const A = alongX ? [m - w, a, q0] : [q0, a, m - w], E = alongX ? [m + w, e, q1] : [q1, e, m + w]; K.box(A, E, {faces: 'NSEWTB', step: 5}); };
      K.set({c: col.steel, r: 0.5, m: 0.4});
      for (let i = 1; i < n; i++) {
        const m = r.min[u] + L * i / n;
        bx(m, 0.14, y1 - 0.26, y1, p0, p1); bx(m, 0.1, y1 - 1.35, y1 - 1.17, p0, p1);
        const k = Math.max(2, Math.round((p1 - p0) / 2.6));
        for (let j = 0; j <= k; j++) { const q = lerp(p0 + 0.15, p1 - 0.15, j / k); bx(m, 0.05, y1 - 1.3, y1 - 0.2, q - 0.05, q + 0.05); }
      }
    }
    // Lamps.
    for (const l of r.lamps) {
      if (l.hidden) continue;
      const [x, y, z] = l.p;
      if (tall) {
        K.set({c: col.trim, r: 0.5, m: 0.4}).box([x - 0.6, y, z - 0.6], [x + 0.6, y + 0.16, z + 0.6], {bevel: 0.04}); K.box([x - 0.03, y + 0.16, z - 0.03], [x + 0.03, y1, z + 0.03]); K.cyl([x, y + 0.16, z], [x, y + 0.42, z], 0.34, 0.16, 12);
        K.set({c: hexOf(l.c), g: 3.4}).box([x - 0.52, y - 0.03, z - 0.52], [x + 0.52, y, z + 0.52], {faces: 'NSEWB'});
      } else {
        const lx = x1 - x0 > z1 - z0, a = lx ? 0.75 : 0.13, b = lx ? 0.13 : 0.75;
        K.set({c: col.trim, r: 0.6}).box([x - a - 0.05, y1 - 0.07, z - b - 0.05], [x + a + 0.05, y1, z + b + 0.05], {faces: 'NSEWB'});
        K.set({c: hexOf(l.c), g: 2.6}).box([x - a, y1 - 0.085, z - b], [x + a, y1 - 0.07, z + b], {faces: 'NSEWB'});
      }
    }
  }
  /** A frame round an opening on a wall face. */
  frame(ax, s, c, h, light, chunk, colour) {
    const {K, T} = this, w = h.as === 'window' ? 0.1 : 0.14, d = 0.05, foot = h.as !== 'window';
    K.with(null, () => {
      if (chunk === 'in') K.in(light, 'in'); else K.out(chunk);
      K.set({c: colour, r: 0.45, m: 0.2});
      const o = {bevel: 0.015, step: 6};
      this.wbox(ax, s, c, h.u0 - w, h.u0, h.v0 - (foot ? 0 : w), h.v1 + w, 0, d, o); this.wbox(ax, s, c, h.u1, h.u1 + w, h.v0 - (foot ? 0 : w), h.v1 + w, 0, d, o);
      this.wbox(ax, s, c, h.u0, h.u1, h.v1, h.v1 + w, 0, d, o);
      if (!foot) this.wbox(ax, s, c, h.u0, h.u1, h.v0 - w, h.v0, 0, d + 0.04, o);
    });
  }
  /** The insides of the openings, frames outside, panes with their bars. */
  openings() {
    const {K, T} = this;
    for (const o of this.opens) {
      const ax = this.thin(o), u = ax === 0 ? 2 : 0, m = mid(o);
      const a = m.slice(), b = m.slice(); a[ax] = o.min[ax] - 0.3; b[ax] = o.max[ax] + 0.3;
      const ra = this.roomAt(a), rb = this.roomAt(b), light = (ra ?? rb)?.light ?? null;
      if (ra || rb) K.in(light, 'in'); else K.out('shell');
      K.set({c: o.as === 'window' ? T.wall : T.trim, r: 0.5, m: 0.15});
      const A = ax === 0 ? 'x' : 'z', U = ax === 0 ? 'z' : 'x', w = cuts(o.min[ax], o.max[ax], 0.6), L = cuts(o.min[u], o.max[u], 2.4);
      const vs = [o.min[1], o.max[1]];
      K.grid(U, 1, o.min[u], w, vs); K.grid(U, -1, o.max[u], w, vs);
      const X = ax === 0 ? w : L, Z = ax === 0 ? L : w;
      K.grid('y', -1, o.max[1], X, Z); if (o.as === 'window') K.grid('y', 1, o.min[1], X, Z);
      // Outside.
      for (const s of [-1, 1]) {
        const r = s < 0 ? ra : rb;
        if (r) continue;
        const c = s < 0 ? o.min[ax] : o.max[ax];
        this.frame(ax, s, c, {u0: o.min[u], u1: o.max[u], v0: o.min[1], v1: o.max[1], as: o.as}, null, 'shell', o.as === 'window' ? T.trim : T.accent);
        if (o.as === 'window') this.farWindow(ax, s, c - s * 0.1, o, u);
      }
      void A;
    }
  }
  /** The way through a wall: the axis on which the opening is as thick as the wall. */
  thin(o) {
    if (o.ax !== undefined) return o.ax;
    const b = this.buildings.find((q) => q.id === o.of), d = [0, 2].map((i) => o.max[i] - o.min[i]);
    const touch = (i) => Math.abs(o.max[i] - b.max[i]) < 0.02 || Math.abs(o.min[i] - b.min[i]) < 0.02;
    if (touch(0) !== touch(2)) return (o.ax = touch(0) ? 0 : 2);
    return (o.ax = d[0] < d[1] ? 0 : 2);
  }
  /** Seen from afar, where the rooms are not drawn, a window is a lit pane. */
  farWindow(ax, s, c, o, u) {
    this.K.with({c: 0xffe2b8, r: 0.5, m: 0, p: 0, g: 0.55}, () => {
      this.K.chunk = 'far';
      this.K.grid(ax === 0 ? 'x' : 'z', s, c, [o.min[u], o.max[u]], [o.min[1], o.max[1]]);
    });
  }
  pane(s) {
    const {K, T} = this, ax = s.max[0] - s.min[0] < s.max[2] - s.min[2] ? 0 : 2, u = ax === 0 ? 2 : 0, c = (s.min[ax] + s.max[ax]) / 2;
    const L = s.max[u] - s.min[u], H = s.max[1] - s.min[1], n = Math.max(1, Math.round(L / (H > 2.2 ? 2.6 : 1.7)));
    const m = mid(s), a = m.slice(), b = m.slice(); a[ax] -= 1.2; b[ax] += 1.2;
    const r = this.roomAt(a) ?? this.roomAt(b);
    if (r) K.in(r.light, 'in'); else K.out('shell');
    K.set({c: 0x8fb4c4, r: 0.05, m: 0}).grid(ax === 0 ? 'x' : 'z', 1, c, [s.min[u], s.max[u]], [s.min[1], s.max[1]], {kind: 'glass'});
    K.set({c: T.trim, r: 0.45, m: 0.35});
    for (let i = 1; i < n; i++) { const q = s.min[u] + L * i / n; this.wbox(ax, 1, c, q - 0.03, q + 0.03, s.min[1], s.max[1], -0.05, 0.05, {step: 4}); }
    if (H > 2.2) this.wbox(ax, 1, c, s.min[u], s.max[u], s.min[1] + H * 0.5 - 0.03, s.min[1] + H * 0.5 + 0.03, -0.045, 0.045, {step: 4});
    for (const v of [s.min[1], s.max[1] - 0.05]) this.wbox(ax, 1, c, s.min[u], s.max[u], v, v + 0.05, -0.05, 0.05, {step: 4});
  }

  // ----- doors

  /** Two leaves a door, one instanced mesh a size, a small lamp on each side. */
  makeDoors() {
    const T = this.T, sizes = new Map(), all = [];
    for (const s of this.P.spots ?? []) {
      if (s.kind !== 'door') continue;
      const ax = s.axis === 'x' ? 0 : 2, nx = 2 - ax, w = s.max[ax] - s.min[ax], h = s.max[1] - s.min[1], c = mid(s);
      const col = {type: 'box', min: s.min.slice(), max: s.max.slice(), id: `${s.id}_leaf`};
      const d = {id: s.id, spot: s, ax, nx, w, h, c, k: 0, lock: s.lock ?? null, hold: null, pair: s.pair ?? null, col, near: 0, at: s.min[1], to: s.max[1]};
      this.colliders.push(col);
      this.doors[s.id] = d; all.push(d);
      const key = `${w.toFixed(2)}:${h.toFixed(2)}`;
      (sizes.get(key) ?? sizes.set(key, []).get(key)).push(d);
    }
    if (!all.length) return;
    for (const d of all) d.pair = d.pair ? this.doors[d.pair] ?? null : null;
    const M = new THREE.Matrix4(), root = new THREE.Group(); root.name = 'doors'; root.userData.keep = true;
    for (const [key, list] of sizes) {
      const {w, h} = list[0], k = new Kit(`${this.id}:door`, T), hw = w / 2, big = w > 3;
      // A half leaf: x from 0 (the middle of the door) to hw, y from 0 to h.
      k.in((x, y, z, nx, ny, nz, o) => { const v = 0.24 + 0.1 * y / h + 0.05 * ny; o[0] = v; o[1] = v * 0.97; o[2] = v * 0.92; o[3] = 0.8; }, 'leaf'); k.inside = 0;
      k.set({c: T.shell2, r: 0.42, m: 0.35}).box([0.012, 0, -0.045], [hw, h, 0.045], {bevel: 0.012, faces: 'NSEWTB'});
      k.set({c: T.trim, r: 0.6}).box([0, 0, -0.05], [0.03, h, 0.05], {faces: 'NSEWTB'});
      const q = big ? 0.3 : 0.09;
      for (const f of [-1, 1]) {
        const z = f * 0.045;
        k.set({c: T.door ?? T.shell, r: 0.45, m: 0.2, p: big ? PAT.ribh : 0, q: 1}).box([0.06, q, z], [hw - 0.06, h - q, z + f * 0.02], {bevel: 0.01, faces: 'NSEWTB'});
        k.set({c: T.accent, r: 0.45}).box([0.06, h * 0.42, z + f * 0.018], [hw - 0.06, h * 0.42 + 0.11, z + f * 0.026], {faces: 'NSEWTB'});
        if (!big) { k.set({c: T.dark, r: 0.12, m: 0.2}).box([0.12, h * 0.56, z + f * 0.018], [0.27, h * 0.84, z + f * 0.028], {bevel: 0.005, faces: 'NSEWTB'}); k.set({c: T.steel, r: 0.3, m: 0.8}).box([0.07, h * 0.36, z + f * 0.02], [0.1, h * 0.54, z + f * 0.05], {bevel: 0.008, faces: 'NSEWTB'}); }
      }
      const tmp = new THREE.Group(); k.build(tmp);
      const mesh = new THREE.InstancedMesh(tmp.children[0].geometry, placeMaterial('solid'), list.length * 2);
      mesh.name = `${this.id}:doors:${key}`; mesh.frustumCulled = false; mesh.userData.keep = true;
      root.add(mesh);
      list.forEach((d, i) => { d.set = () => {
        const s = d.k * d.k * (3 - 2 * d.k), off = s * (d.w / 2 - 0.05);
        for (const f of [0, 1]) {
          const a = (d.ax === 0 ? 0 : -Math.PI / 2) + (f ? Math.PI : 0), p = d.c.slice(); p[d.ax] += (f ? -1 : 1) * off; p[1] = d.spot.min[1];
          M.makeRotationY(a); M.setPosition(p[0], p[1], p[2]); mesh.setMatrixAt(i * 2 + f, M);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }; d.set(); });
    }
    const lampGeo = new THREE.BoxGeometry(0.34, 0.05, 0.03), lamps = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({color: 0xffffff}), all.length * 2), q = new THREE.Color();
    lamps.name = `${this.id}:door-lamps`; lamps.frustumCulled = false; lamps.userData.keep = lamps.userData.noCast = true;
    all.forEach((d, i) => {
      const wall = this.wallAt(d);
      for (const f of [0, 1]) { const p = d.c.slice(); p[1] = d.spot.max[1] + 0.24; p[d.nx] = f ? wall[1] + 0.03 : wall[0] - 0.03; M.makeRotationY(d.ax === 0 ? 0 : Math.PI / 2); M.setPosition(p[0], p[1], p[2]); lamps.setMatrixAt(i * 2 + f, M); lamps.setColorAt(i * 2 + f, q.setRGB(1, 1, 1)); }
      d.colour = -1;
      d.show = () => {
        const v = d.tone ?? (d.lock || d.hold === 'shut' ? 0 : d.k > 0.05 || !(d.pair && d.pair.k > 0.05) ? 1 : 2); // tone: locks.mjs, 3 is dark
        if (v === d.colour) return;
        d.colour = v; for (const f of [0, 1]) lamps.setColorAt(i * 2 + f, v === 0 ? q.setRGB(1.05, 0.016, 0.01) : v === 1 ? q.setRGB(0.0, 0.62, 0.10) : v === 2 ? q.setRGB(1.15, 0.40, 0.0) : q.setRGB(0.10, 0.055, 0.015));
        lamps.instanceColor.needsUpdate = true;
      };
      d.show();
    });
    root.add(lamps);
    this.group.add(root);
    this.doorRoot = root;
    // Which doors open for the one who stands at `e` (his feet's side does not matter, only how far he is).
    const across = (d, e) => Math.abs(e[d.nx] - d.c[d.nx]), along = (d, e) => Math.max(0, Math.abs(e[d.ax] - d.c[d.ax]) - d.w / 2);
    this.updates.push((dt, eye) => {
      root.visible = !eye || this.near < 160;
      if (!root.visible) return;
      for (const d of all) {
        const reach = d.w > 3 ? 7 : 2.3, up = eye ? eye[1] - d.spot.min[1] : -9, on = eye && up > -0.5 && up < d.h + 1.5;
        let want = on && across(d, eye) < reach && along(d, eye) < (d.w > 3 ? 2.5 : 1.1) ? 1 : 0;
        if (d.pair && on) {
          // In the chamber the door he is at opens, then the other one.
          const a = across(d, eye), b = across(d.pair, eye), L = Math.abs(d.c[d.nx] - d.pair.c[d.nx]), in_ = a < L && b < L && along(d, eye) < 2;
          if (in_) { if (a < 0.85) d.last = d.pair.last = d.id; const at = d.last === d.id; want = at ? (a < 0.85 ? 1 : 0) : (d.last ? (b < 0.85 ? 0 : 1) : a < b ? 1 : 0); }
        }
        if (d.lock || d.hold === 'shut') want = 0;
        if (d.hold === 'open') want = 1;
        if (want && d.pair && d.pair.k > 0.02 && d.k < 0.02) want = 0;
        // Nobody is shut in the way.
        if (!want && d.k > 0.02 && on && across(d, eye) < 0.55 && along(d, eye) < 0.15) want = 1;
        const k = clamp(d.k + (want ? 1 : -1) * dt / (d.w > 3 ? 1.6 : 0.42));
        if (k !== d.k) {
          if (d.k === 0 || (d.k === 1 && !want)) this.onDoor?.(d, !!want);
          d.k = k; d.set();
          const open = k > 0.62; d.col.min[1] = open ? -999 : d.at; d.col.max[1] = open ? -998 : d.to;
        }
        d.show();
      }
    });
  }
  /** The two faces of the wall a door is in, along its normal. */
  wallAt(d) {
    const o = this.opens.find((q) => [0, 1, 2].every((i) => d.c[i] > q.min[i] - 0.01 && d.c[i] < q.max[i] + 0.01));
    return o ? [o.min[d.nx], o.max[d.nx]] : [d.c[d.nx] - 0.2, d.c[d.nx] + 0.2];
  }

  // ----- kiosks

  kiosk(t) {
    const {K, T} = this, f = t.facing, y0 = t.floor ?? 0, wall = !!t.wall, X = [f[2], 0, -f[0]], p = t.pos;
    const at = (x, y, z) => [p[0] + X[0] * x + f[0] * z, y0 + y, p[2] + X[2] * x + f[2] * z];
    const bx = (x0, a, z0, x1, b, z1, o) => K.box(at(x0, a, z0), at(x1, b, z1), {faces: 'NSEWTB', ...o});
    const r = this.roomAt([p[0] + f[0] * 0.4, y0 + 1, p[2] + f[2] * 0.4]), cy = p[1] - y0 + 0.05, back = wall ? -0.3 : -0.42;
    if (r) K.in(r.light, 'in'); else K.out('out');
    K.set({c: T.trim, r: 0.5, m: 0.3}); bx(-0.72, 0.06, back, 0.72, 2.02, -0.03, {bevel: 0.03, step: 0.6});
    K.set({c: T.dark, r: 0.6}); bx(-0.68, 0, back + 0.02, 0.68, 0.06, -0.06);
    K.set({c: T.shell, r: 0.45, m: 0.15}); bx(-0.62, 0.16, -0.03, 0.62, 0.92, -0.012, {bevel: 0.012}); bx(-0.69, cy - 0.45, -0.03, 0.69, cy + 0.45, 0, {bevel: 0.015});
    K.set({c: 0x05080a, r: 0.2, m: 0.1}); bx(-0.665, cy - 0.425, 0, 0.665, cy + 0.425, 0.004);
    K.set({c: T.screen, g: 0.55, r: 0.3}); bx(-0.64, cy - 0.4, 0.004, 0.64, cy + 0.4, 0.008);
    // A ledge for the hands with light under it, strips down the sides.
    K.set({c: T.steel, r: 0.35, m: 0.6}); bx(-0.5, 0.96, -0.02, 0.5, 1.0, 0.09, {bevel: 0.012});
    K.set({c: T.accent, g: 1.5}); bx(-0.46, 0.945, 0.02, 0.46, 0.957, 0.07); for (const s of [-1, 1]) bx(s * 0.722, 0.2, -0.12, s * 0.732, 1.95, -0.07);
    K.set({c: T.trim, r: 0.5, m: 0.3}); bx(-0.76, 2.06, back, 0.76, 2.5, 0.05, {bevel: 0.025});
    K.set({c: T.accent, r: 0.4, g: 0.9}); bx(-0.74, 2.05, back, 0.74, 2.064, 0.045);
    K.word(t.name, {pos: at(0, 2.285, 0.05), facing: f, h: 0.3, w: 1.42, color: '#ffffff', glow: 1.15});
    K.set({c: 0xe6f3ff, g: 2.6}); bx(-0.6, 2.035, -0.01, 0.6, 2.05, 0.03);
    const q = [at(-0.72, 0, back), at(0.72, 0, 0.02)], x = q.map((v) => v[0]), z = q.map((v) => v[2]);
    K.foot(Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z), r ? y0 : YARD_Y, 0.3, 0.5);
    this.colliders.push({type: 'box', min: [Math.min(...x), y0, Math.min(...z)], max: [Math.max(...x), y0 + 2.2, Math.max(...z)], id: `${t.id}_kiosk`});
    this.anchors.terminals.push({id: t.id, kind: t.kind, name: t.name, pos: p.slice(), facing: f.slice(), screen: {center: at(0, cy, 0.009), normal: f.slice(), size: [1.28, 0.8]}, kiosk: {light: at(0, 2.2, 0.9), sign: {center: at(0, 2.285, 0.06), w: 1.42, h: 0.4, em: 0.21, facing: f.slice(), name: t.name}}});
  }

  // ----- people

  /** The light at a point for a figure: its mean colour and where it comes from. */
  bodyLight() {
    const o = [0, 0, 0, 1], cache = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    return (y) => (x, h, z) => {
      const r = this.roomAt([x, y + 1, z], 0.3), fn = r?.light ?? this.yard, v = cache.map((n) => { fn(x, y + h, z, ...n, o); return [o[0], o[1], o[2]]; });
      const c = [0, 1, 2].map((i) => v.reduce((s, q) => s + q[i], 0) / 6), l = (q) => q[0] * 0.3 + q[1] * 0.55 + q[2] * 0.15, m = l(c) * 2 + 1e-4;
      return {c: c.map((q) => q + (r ? 0 : 0.012)), d: [(l(v[0]) - l(v[1])) / m, (l(v[2]) - l(v[3])) / m, (l(v[4]) - l(v[5])) / m], sun: r ? 0 : 1};
    };
  }
  makePeopleOf() {
    const all = (this.P.spots ?? []).filter((s) => (s.kind === 'npc' || s.kind === 'guard') && !s.unseen), sets = new Map(), byId = {}, light = this.bodyLight(), suits = [];
    if (!all.length) return;
    const root = new THREE.Group(); root.name = 'folk'; root.userData.keep = true; this.group.add(root);
    for (const s of all) { const out = !this.roomAt([s.pos[0], s.pos[1] + 1, s.pos[2]], 0.3), y = s.pos[1] === 0 && out ? YARD_Y : s.pos[1]; (sets.get(y) ?? sets.set(y, []).get(y)).push(s); }
    const ups = [];
    for (const [y, list] of sets) {
      const stand = [], walk = [];
      for (const s of list) {
        const a = (s.yaw ?? 0) * Math.PI / 180, fig = s.figure ?? figureOf(s);
        // A sitter's figure is made for a seat 0.46 m high; a walker goes along his free way and back.
        const way = s.patrol ?? (s.pose === 'walk' ? this.strollOf(s) : null);
        if (way) walk.push({a: way[0], b: way[1], n: 1, v: 1.15, figure: fig, s}); else stand.push([s.pos[0], s.pos[2], a, s.pose ?? 'stand', fig, s]);
      }
      const p = makePeople({stand, walk}, root, {y, light: light(y)});
      if (!p) continue;
      ups.push(p);
      stand.forEach((q, i) => { byId[q[5].id] = {spot: q[5], person: p.list?.[i], y}; }); walk.forEach((q, i) => { byId[q.s.id] = {spot: q.s, person: p.list?.[stand.length + i], y}; });
      list.forEach((s) => { if (s.suit) suits.push(byId[s.id]); });
    }
    const wear = suits.length ? this.makeSuits(suits, root) : null;
    this.people = {
      byId, root,
      /** Hide (or show again) the one at a spot: somebody else draws him now. */
      show: (id, on) => { const b = byId[id]; if (!b) return false; b.off = !on; const p = b.person; if (p) { if (!on && p.x !== undefined && p.hx === undefined) { p.hx = p.x; p.x = 1e6; } else if (on && p.hx !== undefined) { p.x = p.hx; delete p.hx; } if (p.way) p.gone = !on; } return true; },
    };
    this.updates.push((dt, eye) => {
      root.visible = !eye || this.near < 90;
      if (!root.visible) return;
      const t = placeUniforms.uTime.value;
      for (const p of ups) p.update(t, eye, this.unseen);
      wear?.(eye);
    });
  }
  /** Where one who walks at a spot goes: 4 m along his look. */
  strollOf(s) { const a = (s.yaw ?? 0) * Math.PI / 180, L = 5; return [[s.pos[0], s.pos[2]], [s.pos[0] - Math.sin(a) * L, s.pos[2] - Math.cos(a) * L]]; }
  /** Helmets, collars and packs of those who stand in the vacuum. */
  makeSuits(list, root) {
    const T = this.T, k = new Kit(`${this.id}:suit`, T);
    // The figure looks along −z, its neck at 1.5 m.
    k.out('suit', (x, y, z, nx, ny, nz, o) => { o[0] = o[1] = o[2] = 0.03; o[3] = 1; });
    k.set({c: 0xc9ced2, r: 0.35, m: 0.05}).ball([0, 1.655, 0], 0.185, 20, 14); k.set({c: 0x2a1c08, r: 0.06, m: 0.9}).ball([0, 1.665, -0.032], 0.168, 20, 12, {t0: 0.75, t1: 2.15});
    k.set({c: T.accent, r: 0.5}).cyl([0, 1.485, 0.005], [0, 1.53, 0.005], 0.17, 0.175, 20); k.set({c: 0x2e3338, r: 0.5, m: 0.3}).cyl([0, 1.46, 0.005], [0, 1.487, 0.005], 0.18, 0.18, 20);
    k.set({c: 0xb9bfc4, r: 0.45, m: 0.1}).box([-0.19, 0.98, 0.12], [0.19, 1.5, 0.29], {bevel: 0.035, faces: 'NSEWTB'}); k.set({c: T.accent, r: 0.5}).box([-0.12, 1.32, 0.288], [0.12, 1.4, 0.296], {faces: 'NSEWTB'});
    k.set({c: 0x2e3338, r: 0.5, m: 0.4}).cyl([-0.1, 1.0, 0.31], [-0.1, 1.28, 0.31], 0.05, 0.05, 10); k.cyl([0.1, 1.0, 0.31], [0.1, 1.28, 0.31], 0.05, 0.05, 10);
    k.set({c: 0xfff2dc, g: 2.2}).box([-0.03, 1.8, -0.15], [0.03, 1.83, -0.1], {faces: 'NSEWTB'});
    const tmp = new THREE.Group(); k.build(tmp);
    const m = new THREE.InstancedMesh(tmp.children[0].geometry, placeMaterial('solid'), list.length); m.name = `${this.id}:suits`; m.frustumCulled = false; m.userData.noCast = true; root.add(m);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
    return (eye) => {
      let n = 0;
      for (const b of list) {
        const p = b.person;
        if (!p || b.off || (eye && Math.hypot(eye[0] - p.x, eye[2] - p.z) > 75)) continue;
        const bend = b.spot.pose === 'work' ? 0.05 : 0;
        q.setFromAxisAngle(up, p.yaw);
        M.compose(v.set(p.x - Math.sin(p.yaw) * bend, b.y, p.z - Math.cos(p.yaw) * bend), q, s.set(p.k, p.k, p.k));
        m.setMatrixAt(n++, M);
      }
      m.count = n; m.instanceMatrix.needsUpdate = true;
    };
  }

  // ----- the yard

  /**
   * The light of the yard's lamps on its slabs and on what is painted on them:
   * the slabs themselves are paint in the moon's shader, which knows no lamps.
   * A little of it lies everywhere (`amb`: from the lit walls around), so that
   * a yard in the shadow of its houses is dark ground and not a black hole.
   */
  pool(rects, albedo = this.T.pool ?? 0.32, amb = this.T.poolAmb ?? 0.16) {
    if (!this.yardLamps.length) return;
    const X = rects.flatMap((r) => [r[0], r[2]]), Z = rects.flatMap((r) => [r[1], r[3]]), step = 2.2, xs = cuts(Math.min(...X), Math.max(...X), step, X), zs = cuts(Math.min(...Z), Math.max(...Z), step, Z);
    const o = [0, 0, 0, 1], pos = [], col = [], idx = [], id = new Map(), y = YARD_Y + 0.012;
    const own = this.buildings.filter((b) => b.min[1] < 1 && b.max[1] > 0.5); // a mine under the yard has the yard over it
    const at = (i, j) => {
      const k = i * 65536 + j; let n = id.get(k);
      if (n === undefined) { n = pos.length / 3; id.set(k, n); pos.push(xs[i], y, zs[j]); this.yard(xs[i], y, zs[j], 0, 1, 0, o); col.push((o[0] + amb) * albedo, (o[1] + amb) * albedo, (o[2] + amb * 1.08) * albedo); }
      return n;
    };
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
      if (!rects.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]) || own.some((b) => x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2])) continue;
      if (!amb) { this.yard(x, y, z, 0, 1, 0, o); if (Math.max(o[0], o[1], o[2]) < 0.012) continue; }
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); idx.push(a, d, b, b, d, c);
    }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    // Light on light: a bright place takes less of it (the canvas holds finished colours).
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}));
    m.name = `${this.id}:pool`; m.renderOrder = 2; m.userData.noCast = true; this.group.add(m); (this.pools ??= []).push(m);
    this.updates.push(() => { m.visible = !(this.far > 700); });
  }
  /** A landing pad: a slab with its number, a ring, lamps along the edges. */
  pad(p) {
    const {K, T} = this, [x, y, z] = p.center, [w, d] = p.size, hw = w / 2, hd = d / 2;
    K.with(null, () => {
      K.out('shell');
      K.set({c: 0x686d72, r: 0.8, p: PAT.pave, q: 0}).box([x - hw, y - 0.3, z - hd], [x + hw, y, z + hd], {bevel: 0.04, step: 5});
      const l = (a, b, e, f, c = 0xf2c230, k = 0.004) => K.set({c, r: 0.75}).grid('y', 1, y + k, cuts(a, e, 6), cuts(b, f, 6));
      for (const q of [-1, 1]) { l(x - hw + 0.7, z + q * (hd - 0.95) - 0.17, x + hw - 0.7, z + q * (hd - 0.95) + 0.17); l(x + q * (hw - 0.95) - 0.17, z - hd + 1.12, x + q * (hw - 0.95) + 0.17, z + hd - 1.12); }
      // The ring and the number: the nose of a ship comes over it.
      const R = Math.min(hw, hd) * 0.52, n = 56; K.set({c: 0xe9ebe8, r: 0.75});
      for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, q = (t, r) => [x + Math.cos(t) * r, y + 0.004, z + Math.sin(t) * r]; if (i % 14 === 13) continue; K.quad([q(a, R - 0.35), q(b, R - 0.35), q(b, R), q(a, R)], [0, 1, 0]); }
      K.word(p.number ?? '1', {pos: [x, y + 0.006, z], facing: 'T', yaw: 0, h: R * 1.25, color: '#e9ebe8', px: 128});
      K.set({c: T.trim, r: 0.5, m: 0.4}); const N = [Math.round(w / 5.6), Math.round(d / 5.6)], lamps = [];
      for (let i = 0; i <= N[0]; i++) for (const q of [-1, 1]) lamps.push([lerp(x - hw + 0.35, x + hw - 0.35, i / N[0]), z + q * (hd - 0.35), i % N[0] === 0]);
      for (let j = 1; j < N[1]; j++) for (const q of [-1, 1]) lamps.push([x + q * (hw - 0.35), lerp(z - hd + 0.35, z + hd - 0.35, j / N[1]), false]);
      for (const [a, b, c] of lamps) { K.set({c: T.trim, r: 0.5, m: 0.4}).cyl([a, y, b], [a, y + 0.09, b], 0.15, 0.13, 12); K.set({c: c ? 0xffb03a : 0x5dffa0, g: 3.2}).cyl([a, y + 0.09, b], [a, y + 0.15, b], 0.09, 0.07, 10); }
    });
  }

  // ----- the whole place

  /** Colliders and anchors every place has, whoever draws it. */
  base() {
    const {P} = this;
    for (const s of P.solids ?? []) if (!s.ghost) this.colliders.push({type: 'box', min: s.min.slice(), max: s.max.slice(), id: s.id});
    for (const f of P.floors ?? []) this.colliders.push({type: 'floor', min: f.min.slice(), max: f.max.slice(), y: f.y, id: f.id});
    for (const p of P.pads ?? []) {
      this.anchors.pads.push({id: p.id, name: p.name, number: p.number, center: p.center.slice(), size: p.size.slice(), hangar: null});
      this.colliders.push({type: 'floor', min: [p.center[0] - p.size[0] / 2, p.center[2] - p.size[1] / 2], max: [p.center[0] + p.size[0] / 2, p.center[2] + p.size[1] / 2], y: p.center[1], id: p.id});
    }
  }
  drawAll() {
    const {P, K, T} = this;
    for (const b of this.buildings) this.shell(b);
    for (const r of this.roomList) this.lining(r);
    this.openings();
    for (const f of P.floors ?? []) {
      if (f.hidden || f.in) continue;
      const m = [(f.min[0] + f.max[0]) / 2, f.y + 0.5, (f.min[1] + f.max[1]) / 2], r = this.roomAt(m, 0.9);
      if (r) K.in(r.light, 'in'); else K.out('out');
      if (f.sill) K.set({c: T.steel, r: 0.4, m: 0.5, p: PAT.grate}).grid('y', 1, f.y, [f.min[0], f.max[0]], [f.min[1], f.max[1]]);
      else K.set({c: T.floor, r: 0.6, p: PAT.tile}).box([f.min[0], f.y - 0.05, f.min[1]], [f.max[0], f.y, f.max[1]]);
    }
    for (const p of P.pads ?? []) this.pad(p);
    for (const s of P.solids ?? []) {
      if (s.hidden || s.of) continue;
      const style = s.style ?? s.kind, r = this.roomAt(mid(s), 0.3);
      if (r) K.in(r.light, 'in'); else K.out(FAR_STYLES.has(style) ? 'shell' : 'out');
      this.room = r;
      const fn = STYLES[style];
      if (fn) fn(this, s, K); else { K.set({c: T.wall2, r: 0.55, m: 0.1, p: PAT.panel, q: 1}).box(s.min, s.max, {bevel: 0.03}); if (s.min[1] < 0.3) K.foot(s.min[0], s.min[2], s.max[0], s.max[2], r ? r.min[1] : YARD_Y); }
    }
    for (const d of P.decor ?? []) {
      const fn = DECOR[d.kind];
      if (!fn) continue;
      const at = d.pos ?? d.at ?? null, r = at ? this.roomAt(at, 0.2) : null;
      if (r) K.in(r.light, 'in'); else K.out('out');
      this.room = r;
      fn(this, d, K);
    }
  }
  /** The air of its rooms (region/air.mjs): the lamps that are drawn glow in it, the sources of the pool only light. */
  breathe() {
    if (!this.roomList.length) return;
    const out = [0, 0, 0, 1];
    const light = (x, y, z) => { const r = this.roomAt([x, y, z]); if (!r?.light) return null; r.light(x, y, z, 0, 1, 0, out); return out; };
    // A greenhouse draws its own rows of lamps (machines.mjs), not the planned ones.
    const lampsOf = (r) => (r.kind === 'vault' ? [] : this.rooms[r.id].lamps);
    this.anchors.kits = [roomsAir(this.id, {rooms: this.roomList, lampsOf, light}), ...(this.anchors.kits ?? [])];
    for (const l of this.lights) if (this.roomAt(l.position.toArray())) l.userData.air = {unseen: true};
  }
  build() {
    const {P, K} = this, base = this.id.split(':')[0], own = OWN[this.id] ?? null;
    this.base();
    for (const r of this.roomList) this.planLamps(r);
    for (const d of P.decor ?? []) LAMPS[d.kind]?.(this, d);
    for (const s of P.solids ?? []) if (!s.hidden) LAMPS[s.style]?.(this, s);
    // Every outer door throws a warm pool of light on the ground before it: one sees from afar where to go.
    for (const s of P.spots ?? []) if (s.kind === 'door' && !own) { const f = [-Math.sin(s.yaw * Math.PI / 180), -Math.cos(s.yaw * Math.PI / 180)], p = [s.pos[0] + f[0] * 1.2, s.max[1] + 0.35, s.pos[2] + f[1] * 1.2]; if (!this.roomAt([p[0], s.min[1] + 1, p[2]], 0.2)) this.lamp(p, 3, {c: WARM, r: 12}); }
    for (const fn of LIT) fn(this);
    this.yard = K.yard = makeLight(this.yardLamps, {amb: [0, 0, 0]});
    if (own) own(this.id, P, this); else this.drawAll();
    for (const t of P.terminals ?? []) this.kiosk(t);
    for (const fn of AFTER) fn(this);
    DRESS[this.id]?.(this, K);
    const chunks = K.build(this.group);
    fixWords(K, Object.values(chunks).flat().filter((m) => m.name.endsWith(':word')));
    // One mesh a room: a room that is not seen is not drawn (seen.mjs).
    const plan = planRooms(this.id, P);
    if (plan) for (const k of ['in', 'deep', 'shell', 'out']) if (chunks[k]) chunks[k] = chunks[k].flatMap((m) => splitByRoom(m, plan, k === 'shell' || k === 'out'));
    this.chunks = chunks;
    if (P.paved?.length) this.pool(P.paved);
    this.makeDoors();
    this.makePeopleOf();
    this.breathe();
    const boxes = this.buildings.length ? this.buildings : [{min: [-1, 0, -1], max: [1, 1, 1]}];
    this.near = 0;
    const set = (k, v) => { for (const m of chunks[k] ?? []) m.visible = v; };
    const update = (dt, eye) => {
      if (eye) {
        this.near = Math.min(...boxes.map((b) => Math.hypot(...[0, 1, 2].map((i) => Math.max(b.min[i] - eye[i], 0, eye[i] - b.max[i])))));
        const far = Math.hypot(eye[0], eye[1], eye[2]), i = this.near < this.insideR;
        set('in', i); set('far', !i); set('out', far < 900);
        this.far = far;
      }
      for (const fn of this.updates) fn(dt, eye);
      for (const m of K.moving) if (this.far === undefined || this.far < 500) m(dt, eye);
    };
    void base;
    return {group: this.group, colliders: this.colliders, anchors: this.anchors, doors: this.doors, people: this.people ?? null, look: this, update, dispose() {}, plan: plan?.hang(this.doors) ?? null, ...halves(chunks, this.pools)};
  }
}

/** What belongs to the rooms and what stands outside, for seen.mjs. */
function halves(chunks, pools = []) {
  const all = [...Object.values(chunks).flat(), ...pools], out = (m) => m.userData.room === OUTSIDE || m.userData.room === undefined && !/:(in|deep):/.test(m.name);
  return {inner: all.filter((m) => !out(m)), outer: all.filter(out)};
}

/** Linear [r, g, b] → a hex the paint takes. */
export function hexOf(c) { return new THREE.Color(...c.map((v) => Math.min(1, v))).getHex(); }

const FIG = [[/повар|кок/, 'stoker'], [/слесар|механик|фрезер|токар|сборщ|мастер|штамп|горнов|сталевар|формов|разлив|оператор/, 'mechanic'], [/груз|кладов|бригад|стро|налив|заправ|ледоруб|проход|шахт|док/, 'docker'], [/нарядч|диспетч|приём|снабж|клерк|начальн|дежурн/, 'clerk'], [/води|курьер|путник/, 'coat']];
/** Which figure suits the one at a spot. */
export function figureOf(s) {
  if (s.kind === 'guard') return 'docker';
  const r = (s.role ?? '').toLowerCase(), f = FIG.find(([q]) => q.test(r))?.[1];
  if (/(ица|щица|ка|ья)$/.test(r) && !['mechanic', 'docker', 'stoker'].includes(f)) return 'woman';
  return f ?? (hash(s.pos[0], s.pos[2]) > 0.5 ? 'traveller' : 'mechanic');
}

/** How a room looks inside, by its kind: `level` the light on the floor (1: white in the sun). */
export const ROOM = {
  room: {level: 0.5}, hall: {level: 0.42, amb: 0.3}, airlock: {level: 0.42, spacing: 2.6, floor: {c: 0x3d4349, r: 0.5, m: 0.4, p: PAT.grate}}, vault: {skip: true, level: 0.5, sun: true}, tunnel: {level: 0.25}, corridor: {level: 0.4},
};
/** Outside solids that are seen from afar. */
export const FAR_STYLES = new Set(['canopy', 'column', 'chimney', 'tank', 'cranelegs', 'container', 'ice', 'rock', 'slag', 'chute', 'garagewall', 'gantry', 'bin', 'sill', 'fort', 'gatepost', 'gatebeam']);
/** What brings light to the yard, by a decor's kind or a solid's style. */
const WARM = [1, 0.86, 0.66];
export const LAMPS = {
  portal(B, d) {
    const lo = d.side > 0 ? -0.35 : -1, hi = d.side < 0 ? 0.35 : 1;
    for (const k of [0.22, 0.78]) B.lamp([d.pos[0] + d.w * (lo + (hi - lo) * k), d.h - 1.65, d.pos[2]], 0.22 * (d.h - 1.65) ** 2, {c: WARM, r: 16, d: [0, -1, 0]});
  },
  mast(B, d) {
    const a = (d.yaw ?? 180) * Math.PI / 180, f = [-Math.sin(a), -Math.cos(a)], h = d.h;
    B.lamp([d.pos[0] + f[0] * 0.8, h - 0.2, d.pos[2] + f[1] * 0.8], 0.44 * h * h, {r: h * 2.6, d: [0, -1, 0], point: true});
  },
  canopy(B, s) {
    const w = s.max[0] - s.min[0], d = s.max[2] - s.min[2], y = s.min[1] - 0.15, st = Math.max(5, (s.min[1]) * 1.05), nx = Math.max(1, Math.round(w / st)), nz = Math.max(1, Math.round(d / st));
    s.lamps = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const p = [s.min[0] + (i + 0.5) * w / nx, y, s.min[2] + (j + 0.5) * d / nz]; s.lamps.push(p); B.lamp(p, 0.26 * s.min[1] ** 2, {r: s.min[1] * 2.6, d: [0, -1, 0], c: B.T.bay, point: (i + j) % 3 === 1}); }
  },
};
