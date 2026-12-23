// The rooms of the shops that stand in the city's and the station's big halls:
// walls, windows, the front with its name, the ceiling with its lamps, the
// counter. What stops a body is in the core's data (mvp-shops.json, `places`);
// each piece here is drawn inside its own box of that data, so nothing is
// where it is not. The light of the shop's own lamps is written into the
// shapes once (`bake`): a room stays lit whatever other lamps are near.
import * as THREE from 'three';
import {Kit, P, box as bevel} from '../forge/kit.mjs';
import {signArrow} from '../../places.mjs';
import {line, GLYPH} from './words.mjs';

const lamp = (c, g = 3.4) => ({c, r: 0.5, g});
const WARM = {
  deep: {c: 0x1a1a1b, r: 0.62, m: 0.1}, wall: {c: 0x727170, r: 0.62}, low: {c: 0x3a3b3d, r: 0.55, m: 0.05}, trim: {c: 0xe8752a, r: 0.45}, board: {c: 0xa09d98, r: 0.68}, line: {c: 0x242424, r: 0.5, m: 0.3},
  steel: {c: 0xa9adb0, r: 0.3, m: 0.75}, floor: {c: 0x4a4948, r: 0.56}, seam: {c: 0x151515, r: 0.6}, dark: {c: 0x282828, r: 0.5, m: 0.1}, mat: {c: 0x25282a, r: 0.9}, lamp: lamp(0xfff0dc), light: 0xffeedb,
  sign: {bg: '#15110d', fg: '#ffd49a', sub: '#c99c68', bar: '#e8752a', ink: '#15110d'},
};
const COLD = {
  deep: {c: 0x191c20, r: 0.6, m: 0.12}, wall: {c: 0x6d757d, r: 0.6}, low: {c: 0x3a4048, r: 0.52, m: 0.08}, trim: {c: 0xe8752a, r: 0.45}, board: {c: 0x9aa4ab, r: 0.66}, line: {c: 0x22272c, r: 0.5, m: 0.3},
  steel: {c: 0xaab3bb, r: 0.28, m: 0.8}, floor: {c: 0x474d54, r: 0.54}, seam: {c: 0x14171a, r: 0.6}, dark: {c: 0x272c31, r: 0.48, m: 0.12}, mat: {c: 0x23282c, r: 0.9}, lamp: lamp(0xf1f6ff), light: 0xeaf2ff,
  sign: {bg: '#0d0f12', fg: '#f4f6f8', sub: '#aebac4', bar: '#e8752a', ink: '#0d0f12'},
};
/** How each shop looks: the port's own are warm like the city, the station's cold like its works. */
export const STYLE = {
  city_arms: WARM,
  city_modules: {...COLD, trim: {c: 0xf2b929, r: 0.46}, wall: {c: 0x646d76, r: 0.6}, sign: {...WARM.sign, bar: '#f2b929'}},
  city_food: WARM,
  station_arms: COLD,
  station_modules: {...COLD, trim: {c: 0x2b8d92, r: 0.42}, sign: {...COLD.sign, bar: '#2b8d92', sub: '#9fd0d2'}},
  station_food: COLD,
  ring_noodle: WARM, ring_bar: WARM,
  ring_old: {...WARM, board: {c: 0x8a6a4b, r: 0.7}, wall: {c: 0x5d4a3a, r: 0.7}},
};

/** The thin way of a box (0: x, 2: z) and the long one. */
const thin = (s) => (s.max[0] - s.min[0] < s.max[2] - s.min[2] ? 0 : 2);
/** `put(a0, a1, y0, y1, c0, c1, paint, bevel)` along a box: a on its long way, c on its thin one. */
function along(k, s) {
  const t = thin(s), l = 2 - t;
  return (a0, a1, y0, y1, c0, c1, paint, b = 0.004) => { const mn = [0, y0, 0], mx = [0, y1, 0]; mn[l] = a0; mx[l] = a1; mn[t] = c0; mx[t] = c1; if (a1 - a0 > 0.001 && y1 - y0 > 0.001 && c1 - c0 > 0.001) k.box(mn, mx, paint, b); };
}

/** A wall: a dark core, panels on both sides with seams, a skirting, a line of the shop's colour. `blind`: the side (−1, 1) that nobody sees. */
function wall(k, s, st, blind = 0) {
  const t = thin(s), l = 2 - t, D = 0.016, put = along(k, s), a0 = s.min[l], a1 = s.max[l], c0 = s.min[t], c1 = s.max[t], y0 = s.min[1], y1 = s.max[1];
  put(a0, a1, y0, y1, c0 + D, c1 - D, st.deep, 0.002);
  const n = Math.max(1, Math.round((a1 - a0) / 1.1)), w = (a1 - a0) / n;
  for (const side of [-1, 1]) {
    if (blind === side) continue;
    const o = side < 0 ? [c0, c0 + D] : [c1 - D, c1], q = side < 0 ? [c0 - 0.004, c0 + D] : [c1 - D, c1 + 0.004];
    for (let i = 0; i < n; i++) for (const [p, u, v] of [[st.low, 0.135, 1.05], [st.wall, 1.10, 1.95], [st.wall, 1.956, y1 - y0 - 0.02]]) put(a0 + i * w + 0.005, a0 + (i + 1) * w - 0.005, y0 + u, y0 + v, ...o, p, 0.004);
    put(a0, a1, y0, y0 + 0.125, ...q, st.dark, 0.004); put(a0, a1, y0 + 1.058, y0 + 1.092, ...q, st.trim, 0.003);
  }
}

/** A shop window: a sill with a ledge, a frame, panes. */
function pane(k, glass, s, st) {
  const t = thin(s), l = 2 - t, put = along(k, s), a0 = s.min[l], a1 = s.max[l], c0 = s.min[t], c1 = s.max[t], y0 = s.min[1], y1 = s.max[1], F = 0.06, m = (c0 + c1) / 2, sill = y0 + 0.52;
  put(a0, a1, y0, sill - 0.02, c0 + 0.016, c1 - 0.016, st.deep, 0.003);
  const n = Math.max(1, Math.round((a1 - a0) / 1.2)), w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) for (const o of [[c0, c0 + 0.016], [c1 - 0.016, c1]]) put(a0 + i * w + 0.005, a0 + (i + 1) * w - 0.005, y0 + 0.11, sill - 0.05, ...o, st.low, 0.004);
  put(a0, a1, sill - 0.045, sill, c0 - 0.006, c1 + 0.006, st.trim, 0.004);
  for (let i = 0; i <= n; i++) { const x = Math.min(Math.max(a0 + i * w, a0 + F / 2), a1 - F / 2), f = i === 0 || i === n ? F / 2 : 0.018; put(x - f, x + f, sill, y1, c0 + 0.012, c1 - 0.012, st.line, 0.005); }
  put(a0, a1, y1 - F, y1, c0 + 0.012, c1 - 0.012, st.line, 0.005);
  const mn = [0, sill, 0], mx = [0, y1 - F, 0]; mn[l] = a0 + F; mx[l] = a1 - F; mn[t] = m - 0.005; mx[t] = m + 0.005;
  glass.push(bevel(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2], 0.001).translate(...mn.map((v, i) => (v + mx[i]) / 2)));
}

/** A counter: a kick, fronts by turns dark and coloured, a lit edge under a steel top. `yaw` looks at the buyer. */
function counter(k, s, st, lamps) {
  const t = thin(s), l = 2 - t, put = along(k, s), a0 = s.min[l], a1 = s.max[l], c0 = s.min[t], c1 = s.max[t], y0 = s.min[1], y1 = s.max[1];
  put(a0 + 0.03, a1 - 0.03, y0, y0 + 0.1, c0 + 0.05, c1 - 0.05, st.deep, 0.004);
  put(a0 + 0.012, a1 - 0.012, y0 + 0.1, y1 - 0.075, c0 + 0.018, c1 - 0.018, st.deep, 0.004);
  const n = Math.max(2, Math.round((a1 - a0) / 0.62)), w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) for (const o of [[c0 + 0.004, c0 + 0.02], [c1 - 0.02, c1 - 0.004]]) {
    const p = i === n - 2 ? st.trim : st.low;
    put(a0 + i * w + 0.007, a0 + (i + 1) * w - 0.007, y0 + 0.125, y1 - 0.1, ...o, p, 0.006);
  }
  for (const e of [a0, a1]) { const o = e === a0 ? [a0 + 0.002, a0 + 0.016] : [a1 - 0.016, a1 - 0.002]; put(...o, y0 + 0.125, y1 - 0.1, c0 + 0.03, c1 - 0.03, st.low, 0.004); }
  put(a0 + 0.02, a1 - 0.02, y1 - 0.082, y1 - 0.062, c0 + 0.006, c1 - 0.006, st.lamp, 0.002);
  put(a0 - 0.012, a1 + 0.012, y1 - 0.052, y1, c0 - 0.014, c1 + 0.014, st.steel, 0.008);
  void lamps;
}

/** What stands over a way in: a deep beam, a lamp under it, the name in light on the side of the hall. Under a large word on the roof the firm's name comes first. */
function front(k, s, st, out, words, shop) {
  const t = thin(s), l = 2 - t, put = along(k, s), a0 = s.min[l], a1 = s.max[l], c0 = s.min[t], c1 = s.max[t], y0 = s.min[1], y1 = s.max[1], len = a1 - a0;
  put(a0, a1, y0, y1, c0 + 0.01, c1 - 0.01, st.deep, 0.006);
  for (const y of [[y0, y0 + 0.05], [y1 - 0.05, y1]]) put(a0, a1, ...y, c0 - 0.004, c1 + 0.004, st.line, 0.006);
  const o = out < 0 ? [c0 - 0.03, c0 + 0.012] : [c1 - 0.012, c1 + 0.03], face = out < 0 ? c0 - 0.0325 : c1 + 0.0325, w = Math.min(len - 0.5, 5.3), h = y1 - y0 - 0.14, m = (a0 + a1) / 2;
  put(m - w / 2 - 0.02, m + w / 2 + 0.02, y0 + 0.055, y1 - 0.055, ...o, st.line, 0.006);
  const n = [0, 0, 0]; n[t] = out;
  const p = [0, (y0 + y1) / 2, 0]; p[l] = m; p[t] = face;
  const q = words.plate(at(p, n), w, h, Math.min(200, 1000 / w));
  // Beside the name plain panels.
  for (const [e0, e1] of [[a0 + 0.02, m - w / 2 - 0.035], [m + w / 2 + 0.035, a1 - 0.02]]) { const c = Math.max(1, Math.round((e1 - e0) / 1.1)); for (let i = 0; i < c; i++) put(e0 + (e1 - e0) * i / c + 0.004, e0 + (e1 - e0) * (i + 1) / c - 0.004, y0 + 0.07, y1 - 0.07, out < 0 ? c0 - 0.006 : c1 - 0.01, out < 0 ? c0 + 0.01 : c1 + 0.006, st.low, 0.004); }
  const above = SIGNS.some((x) => x.shop === shop.id && x.feet != null && !x.hall);
  return (redo = '') => words.paint(q, `sign${redo}`, (c, W, H) => (above ? signOf(c, W, H, st.sign, null, `«${shop.name}»`, shop.sub) : signOf(c, W, H, st.sign, shop.kind, shop.what.toUpperCase(), `«${shop.name}»`)));
}

/** A frame for a plate: its middle, the way it looks. */
export const at = (p, n, lean = 0) => { const m = new THREE.Matrix4().makeRotationY(Math.atan2(n[0], n[2])); if (lean) m.multiply(new THREE.Matrix4().makeRotationX(-lean)); return m.setPosition(p[0], p[1], p[2]); };

/** A lit name: a coloured square with what is sold, the word, the firm. */
export function signOf(c, W, H, s, glyph, big, small) {
  c.fillStyle = s.bg; c.fillRect(0, 0, W, H);
  c.fillStyle = s.bar; c.fillRect(0, H * 0.94, W, H * 0.06);
  const pad = H * 0.16, q = H * 0.62;
  let x = pad;
  if (glyph) { c.fillStyle = s.bar; c.fillRect(pad, (H * 0.94 - q) / 2, q, q); c.fillStyle = s.ink; GLYPH[glyph]?.(c, pad + q / 2, H * 0.47, q * 0.78); x += q + pad * 1.1; }
  const room = W - x - pad, sw = small ? Math.min(room * 0.42, small.length * H * 0.27) : 0;
  const w = line(c, big, x, H * 0.49, Math.round(H * 0.66), room - sw - (small ? pad : 0), s.fg, {weight: 800, min: 16});
  if (small) line(c, small, Math.min(x + w + pad * 1.4, W - pad - sw), H * 0.51, Math.round(H * 0.40), W - pad - Math.min(x + w + pad * 1.4, W - pad - sw), s.sub, {weight: 600});
}

/** A hall's own name, as the city writes it: white on dark, a yellow edge. */
export function hallOf(c, W, H, text) {
  c.fillStyle = '#1d2024'; c.fillRect(0, 0, W, H); c.fillStyle = '#f2c230'; c.fillRect(0, 0, 8, H);
  line(c, text, W / 2, H * 0.53, Math.round(H * 0.68), W - 60, '#f4f6f8', {weight: 800, align: 'center'});
}

/** Tiles over the hall's own floor: the shop's ground. */
function ground(k, a, y, st) {
  const [x0, z0, x1, z1] = a, n = Math.round((x1 - x0) / 0.86), m = Math.max(1, Math.round((z1 - z0) / 0.86)), w = (x1 - x0) / n, d = (z1 - z0) / m;
  k.box([x0, y - 0.004, z0], [x1, y + 0.0015, z1], st.seam, 0.0005);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.box([x0 + i * w + 0.004, y - 0.002, z0 + j * d + 0.004], [x0 + (i + 1) * w - 0.004, y + 0.0045, z0 + (j + 1) * d - 0.004], (i + j) % 2 ? st.floor : {...st.floor, r: st.floor.r + 0.06}, 0.0015);
}

/** The ceiling: panels between beams, rows of lamps; each lamp goes to `lamps`. */
function roof(k, s, st, lamps) {
  const [x0, y, z0] = s.min, [x1, , z1] = s.max, w = x1 - x0, d = z1 - z0;
  k.box([x0, y + 0.02, z0], [x1, s.max[1], z1], st.deep, 0.006);
  const n = Math.round(w / 1.1), m = Math.max(2, Math.round(d / 1.2)), rows = d > 3.3 ? 2 : 1, cols = Math.max(2, Math.round(w / 2.2));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.box([x0 + i * w / n + 0.006, y + 0.004, z0 + j * d / m + 0.006], [x0 + (i + 1) * w / n - 0.006, y + 0.024, z0 + (j + 1) * d / m - 0.006], st.low, 0.004);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = x0 + (i + 0.5) * w / cols, z = z0 + (j + 0.5) * d / rows, L = 0.62;
    k.box([x - L - 0.03, y - 0.055, z - 0.085], [x + L + 0.03, y + 0.01, z + 0.085], st.line, 0.008);
    k.box([x - L, y - 0.0585, z - 0.055], [x + L, y - 0.05, z + 0.055], st.lamp, 0.001);
    for (const e of [-0.42, 0, 0.42]) lamps.push({p: [x + e, y - 0.07, z], k: 0.50, down: true});
  }
}

/** The room of a shop from its boxes; returns what paints its name. `lamps` are filled for `bake`. */
export function buildRoom(k, glass, words, shop, solids, st, lamps) {
  const paints = [], r = solids.find((s) => s.look === 'roof'), c = r && [0, 1, 2].map((i) => (r.min[i] + r.max[i]) / 2);
  if (r) {
    const y = shop.till.at[1] - 1.04;
    roof(k, r, st, lamps);
    ground(k, [r.min[0], r.min[2], r.max[0], r.max[2]], y, st);
  }
  for (const s of solids) {
    if (s.look === 'wall') wall(k, s, st, /_back$/.test(s.id) ? Math.sign((s.min[thin(s)] + s.max[thin(s)]) / 2 - c[thin(s)]) : 0);
    if (s.look === 'window') pane(k, glass, s, st);
    if (s.look === 'counter') counter(k, s, st, lamps);
    if (s.look === 'front') { const t = thin(s); paints.push(front(k, s, st, Math.sign((s.min[t] + s.max[t]) / 2 - c[t]), words, shop)); }
  }
  return () => paints.forEach((f) => f());
}

/**
 * The light of a shop's lamps on its shapes: `lamps` [{p, k (at one metre), down}], `sky` what comes
 * from all sides, `y` the floor. Written as the surface's own glow (aM.z), so lamps themselves stay.
 */
export function bake(geo, lamps, {sky = 0.10, y = -1e9} = {}) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, am = geo.attributes.aM;
  for (let i = 0; i < pos.count; i++) {
    if (am.getZ(i) > 0) continue;
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i), nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    let e = sky * (0.75 + 0.25 * ny);
    for (const L of lamps) {
      const dx = L.p[0] - px, dy = L.p[1] - py, dz = L.p[2] - pz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 60) continue;
      const d = Math.sqrt(d2), cos = (dx * nx + dy * ny + dz * nz) / d;
      if (cos <= 0) continue;
      e += L.k * cos * (L.down ? Math.max(0.06, dy / d) : 1) / (d2 + 0.10);
    }
    const h = py - y;
    if (ny < 0.5 && h > -0.01 && h < 0.8) e *= 1 - 0.42 * Math.exp(-h / 0.14);
    am.setZ(i, e * (1 - 0.55 * am.getY(i)));
  }
  return geo;
}

// ---------- the ways ----------

/** Large words where a shop has no room of its own for them: [place, over which box or point, …]. */
export const SIGNS = [
  // On the roof's edge, towards the hall.
  {shop: 'city_arms', pos: [8.55, 23.22 + 0.50, -26.03], n: [0, 0, -1], w: 5.4, h: 0.92, big: 'ОРУЖИЕ', feet: 23.22},
  {shop: 'station_arms', pos: [-20.72, 3.1 + 0.42, -67.86], n: [0, 0, -1], w: 4.4, h: 0.74, big: 'ОРУЖИЕ', feet: 3.02},
  // The hall's own name on the wall behind would look out over this roof by half.
  {shop: 'city_modules', pos: [-51, 23.15 + 0.41, -13.79], n: [0, 0, -1], w: 6.4, h: 0.68, big: 'ТЕРМИНАЛ 1', feet: 23.07, hall: true},
  // The side wall that looks at the passage from the pads.
  {shop: 'city_arms', pos: [4.572, 21.98, -24.2], n: [-1, 0, 0], w: 2.6, h: 0.5, big: 'ОРУЖИЕ', small: '«Калибр»'},
  // The side walls that look at the door of the works.
  {shop: 'station_arms', pos: [-16.352, 1.98, -66.35], n: [1, 0, 0], w: 2.2, h: 0.5, big: 'ОРУЖИЕ', small: '«Затвор»'},
  {shop: 'station_modules', pos: [-19.972, 1.98, -77.1], n: [1, 0, 0], w: 2.6, h: 0.5, big: 'МОДУЛИ', small: '«Форсаж»'},
  // Over the door of the works, in the sorting hall.
  {shop: 'station_arms', pos: [-10.955, 3.86, -70.7], n: [1, 0, 0], w: 3.2, h: 0.46, big: 'ОРУЖИЕ · МОДУЛИ'},
];
/** Boards at the forks: over (or under) a waysign of the place, the same look; the arrow and the metres are counted. */
export const WAYS = [
  {place: 'city', pos: [39, 23.89, -41.5], n: [1, 0, 0], to: ['city_arms', 'city_modules']},
  {place: 'city', pos: [2.5, 23.89, -36], n: [0, 0, -1], to: ['city_arms', 'city_modules']},
  {place: 'city', pos: [-32.9, 24.12, -16], n: [1, 0, 0], to: ['city_modules']},
  // The other side of the same post: for who comes from the pads.
  {place: 'city', pos: [-32.97, 24.27, -16], n: [-1, 0, 0], to: ['city_arms', 'city_food']},
  {place: 'station', pos: [0, 3.71, -49.6], n: [0, 0, 1], to: ['station_arms', 'station_modules']},
];
const WORD = {arms: 'Оружие', modules: 'Модули', food: 'Еда'};
/** The board of a fork in the place's metres: its kit pieces and a painter. */
export function buildWay(k, words, way, shops) {
  const st = COLD, rows = way.to.map((id) => shops.find((s) => s.id === id)).filter(Boolean), w = 2.4, h = 0.3 * rows.length, [x, y, z] = way.pos, n = way.n, t = n[0] ? 0 : 2, mn = [x - (w + 0.08) / 2, y - (h + 0.08) / 2, z - (w + 0.08) / 2], mx = [x + (w + 0.08) / 2, y + (h + 0.08) / 2, z + (w + 0.08) / 2];
  mn[t] = way.pos[t] - 0.03; mx[t] = way.pos[t] + 0.03;
  k.box(mn, mx, {c: 0x2b3036, r: 0.45, m: 0.4}, 0.008);
  const q = words.put(words.cell(1000, 125 * rows.length), at([x + n[0] * 0.0315, y, z + n[2] * 0.0315], n), w, h);
  return () => words.paint(q, 'way', (c, W, H) => {
    c.fillStyle = '#1d2024'; c.fillRect(0, 0, W, H); c.fillStyle = '#e8752a'; c.fillRect(0, 0, 10, H);
    rows.forEach((s, i) => {
      const v = [s.stand.at[0] - x, s.stand.at[1] - z], m = H / rows.length * (i + 0.5);
      line(c, signArrow(n, v), 34, m, 82, 90, '#f2c230');
      line(c, `${WORD[s.kind]} · «${s.name}» · ${Math.round(Math.hypot(...v) / 5) * 5} м`, 146, m + 2, 68, W - 170, '#f4f6f8', {weight: 600});
    });
  });
}
export {Kit, P};
