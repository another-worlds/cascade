// The silhouette that follows from the network of schemes (docs/design/city-update/net.md and net-silhouette.md).
// The base is variant one of the two silhouettes (look-grow.mjs): «Расколотый каскад» by the port. New here: the land has
// steps, a ridge and a bank of slag; what stands on it is told by the plots of the drawing and by the schemes, not by hand;
// the business centre is a long crest with thin houses; five second centres; «Каскад» lies on a scarp in the north.
// Nothing here is read by the game: this is a sample to choose by.
import {buildMasses} from '../src/masses.mjs';
import {buildSteam} from '../src/lorville.mjs';
import {HEARTHS, hearths, warmMap} from '../src/game/haze.mjs';
import {around, bodies, FIRE, G, ICE, light, setLights, traffic} from './look-mount.mjs';
import {FLUES, FOOT, MAIN} from './look-sil.mjs';
import {buildRelief, buildWays, clamp, drop, ground, h2, noise, rift, segDist, wallAt, WALLS, zone} from './look-relief.mjs';
import D from './net-data.json';

const Y = 20, BANK = 24, S = 75, rand = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const {FOOT2, FIRST, LAND, BUSHES, HEAVY, MID, LIGHT, HIGH, EVEN, LOW, STORES, ONE} = around.stock;
const CASCADE = {at: D.cascade.at, box: D.cascade.box};
const FEET = {...FOOT, ...FOOT2, low: [[-480, -1150, 620, 1520], [-930, -1150, -480, 900], [620, -1150, 930, 700]], heat: [[-95, -95, 95, 95]]};

// ---- what the drawing and the schemes put where
const inside = (b, x, z) => Math.hypot(Math.max(b[1] - x, 0, x - b[3]), Math.max(b[2] - z, 0, z - b[4]));
/** The kind of ground at a point: the nearest plot of the drawing; heavy works where the scheme of dust sends them. */
export const plotAt = (x, z, reach = 180) => {
  const X = x + 190 * (noise(x / 420 + 3, z / 420) - .5), Z = z + 190 * (noise(x / 420, z / 420 + 8) - .5); let d = reach, k = -1;
  D.parcels.forEach((p, i) => { const q = inside(p, X, Z); if (q < d) { d = q; k = i; } });
  return k;
};
export const kindAt = (x, z, reach) => { const i = plotAt(x, z, reach); return i < 0 ? null : D.parcels[i][0]; };
/** How high a plot is built against its kin: the drawing's own height by rank, and some luck. A quarter is one hand, not one carpet. */
const RANK = {}; for (const k of new Set(D.parcels.map((p) => p[0]))) { const l = D.parcels.map((p, i) => [p[5], i]).filter(([, i]) => D.parcels[i][0] === k).sort((a, b) => a[0] - b[0]); l.forEach(([, i], n) => { RANK[i] = l.length > 1 ? n / (l.length - 1) : .5; }); }
const plotHigh = (i) => (i < 0 ? .5 : (.42 + 1.5 * RANK[i] ** 1.8) * (.78 + .5 * h2(i, 7)));
/** The road of ships from the port to «Каскад»: under it nothing is high. */
const LANE = [[-165, -70], [1480, -1950]], lane = (x, z) => segDist(...LANE, x, z) < 430;
/** The long crest of the business centre: a line on both sides of the port's steps, m, and how high it is there. */
const CREST = [[-420, 1060, 250], [100, 800, 400], [640, 900, 520], [1130, 660, 800], [1540, 720, 430], [1960, 260, 520], [1780, -330, 700], [1330, -900, 420], [2050, -950, 330]];
const line = (x, z) => { let best = [1e9, 0]; for (let i = 1; i < CREST.length; i++) { const a = CREST[i - 1], b = CREST[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best[0]) best = [d, a[2] + (b[2] - a[2]) * t]; } return best; };
const inCentre = (x, z) => line(x, z)[0] < 430 + 260 * (noise(x / 260, z / 260) - .5);
/** The second centres of the scheme: how many tall houses, the eldest's height. */
const SECOND = {'Восток 4': [4, 470], 'Запад 1': [3, 400], 'Северо-запад': [3, 430], 'Торговый 4': [2, 350], 'Торговый 3': [1, 300]};
const OWN = {t_twin: 760, t_slabs: 520, t_hammer: 590, t_wedge: 474, t_stack: 420, t_blade: 760, t_low: 206}, WIDE = {t_blade: 260, t_twin: 240, t_hammer: 200, t_slabs: 220, t_wedge: 208, t_stack: 180, t_low: 280};
const ALL = (...l) => [...new Set(l.flat())];
const TILES = {
  port: [[4, ['quay_a', 'quay_b', 'quay_c'], .7, 1.7], [2, ['bit_a', 'bit_b'], .15, .27], [1, ['bit_a', 'bit_b'], .09, .17]],
  heavy: [[8, HEAVY, .95, 1.5], [6, HEAVY, .8, 1.3], [4, ALL(MID, HEAVY), .6, 1.0], [2, ['bit_a', 'bit_b', 'bit_a', 'lot_d', 'lot_f'], .2, .36], [1, ['bit_a', 'bit_b', 'bit_a', 'lot_d', 'lot_e', 'lot_f'], .06, .16]],
  works: [[6, ALL(MID, LIGHT), .5, .95], [4, ALL(MID, LIGHT), .4, .85], [2, ['bit_a', 'bit_b', 'bit_a', 'bit_b', 'lot_d'], .13, .26], [1, ['bit_a', 'bit_b', 'bit_a', 'bit_b', 'lot_d', 'lot_e', 'lot_f'], .05, .13]],
  home: [[4, ALL(HIGH, EVEN, LOW), .75, 1.3], [2, ['h_low', 'home_a', 'h_stair', 'h_court'], .42, .7], [1, ['bit_a', 'bit_b', 'bit_a', 'bit_b', 'lot_c', 'lot_e'], .05, .15]],
  near: [[2, ['bit_near_a', 'bit_near_b'], .16, .26], [1, ['bit_a', 'bit_b', 'bit_near_a', 'bit_a', 'bit_b', 'bit_near_b'], .08, .18]],
  gap: [[2, ['bit_a', 'lot_a', 'lot_b', 'lot_c'], .07, .15], [1, ['lot_a', 'lot_b', 'lot_c', 'lot_a', 'lot_b'], .03, .10]],
  yard: [[6, STORES, .7, 1.1], [4, STORES, .5, .8], [2, ['yard_far', 'yard_b', 'bit_a', 'bit_b'], .3, .45], [1, ['bit_a', 'bit_b', 'lot_a', 'lot_b', 'lot_d'], .05, .1]],
  centre: [[4, ['deck_a', 'deck_b'], 1.2, 2.1], [2, ['deck_a', 'deck_b'], .8, 1.3], [1, ['bit_near_a', 'bit_near_b', 'bit_a', 'bit_b', 'bit_a', 'bit_b'], .14, .24]],
};
/** Far from the port the simple bodies do: nobody there sees the fine ones. */
const FAR = ['w_disc', 'tank_far', 'yard_far', 'home_b', 'yard_far', 'w_fins', 'w_portal', 'w_flat'];

/** Everything that stands: lists for buildMasses by file. */
function cityOf(place) {
  const old = place.decor.find((d) => d.kind === 'masses').list, lists = {city: {}, sil: {}, grow: {}, net: {}}, blocks = [], rng = rand(40009), tall = [], base = (x, z) => Y - drop(x, z) + ground(x, z);
  const fileOf = (n) => (/^n_/.test(n) ? 'net' : /^(t|deck|yard|tank|home|quay|mill|lot|w|h|two|one)_/.test(n) ? 'grow' : 'sil');
  const put = (n, x, z, yaw, s, sy, y = base(x, z)) => { (lists[fileOf(n)][n] ??= []).push([x, y, z, yaw, s, sy, s]); };
  const block = (n, x, z, yaw, s = 1) => { for (const f of FEET[n]) blocks.push([f, x, z, yaw, s, Math.max(...f.map(Math.abs)) * 1.45 * s]); };
  for (const [n, l] of Object.entries(old)) if (/^rift_|^strelka$|^cascade$/.test(n)) lists.city[n] = l;
  block('cascade', 0, 0, 0);
  for (const [n, x, z, yaw] of ONE.blocks) block(n, x, z, yaw);
  put('one_steps', FIRST.x, FIRST.z, FIRST.yaw, 1, 1);
  block('low', ...CASCADE.at, 0);
  if (globalThis.LOOK_OLD_CASCADE) put('two_low', CASCADE.at[0], CASCADE.at[1] + 1100, Math.PI / 2, 1, 1, Y); else put('n_cascade', ...CASCADE.at, 0, 1, 1, Y - drop(...CASCADE.at));
  const hits = (x, z, m) => blocks.some(([f, bx, bz, yaw, s, far]) => { const dx = x - bx, dz = z - bz; if (Math.abs(dx) > far + m || Math.abs(dz) > far + m) return false; const c = Math.cos(yaw), q = Math.sin(yaw), lx = (c * dx - q * dz) / s, lz = (q * dx + c * dz) / s; return lx > f[0] - m && lx < f[2] + m && lz > f[1] - m && lz < f[3] + m; });
  /** The corners of a body on the ground. */
  const feet = (n, x, z, yaw, s) => { const f = FEET[n][0], c = Math.cos(yaw), q = Math.sin(yaw); return [[0, 1], [2, 1], [0, 3], [2, 3]].map(([a, b]) => { const lx = f[a] * s, lz = f[b] * s; return [x + c * lx + q * lz, z - q * lx + c * lz]; }).concat([[x, z]]); };
  const clear = (n, x, z, yaw, s, steep = 25) => { const P = feet(n, x, z, yaw, s), h = P.map((p) => ground(...p)); return Math.max(...h) - Math.min(...h) < steep && P.every(([a, b]) => rift(a, b) > BANK && !hits(a, b, 4) && wallAt(a, b) > 330); };
  const low = (n, x, z, yaw, s) => Math.min(...feet(n, x, z, yaw, s).map(([a, b]) => Y - drop(a, b) + ground(a, b)));

  // ---- thin houses: a man's size next to the giants. [name, place, turn, width m, height m]
  const house = (n, x, z, yaw, wide, high, gap = 1.25, why = 'centre') => {
    const s = wide / WIDE[n]; if (lane(x, z) || !clear(n, x, z, yaw, s) || tall.some((t) => Math.hypot(t.x - x, t.z - z) < gap * (wide + t.wide) / 2)) return false;
    put(n, x, z, yaw, s, high / OWN[n], low(n, x, z, yaw, s) - 2); block(n, x, z, yaw, s); tall.push({n, x, z, wide, high, why}); return true;
  };
  const kinds = ['t_twin', 't_slabs', 't_hammer', 't_blade', 't_wedge', 't_stack'];
  for (let i = 0; i < 9000 && tall.length < 50; i++) {
    const t = rng() * (CREST.length - 1), k = Math.floor(t), a = CREST[k], b = CREST[k + 1], u = t - k, side = (rng() + rng() + rng() - 1.5) * 420, l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / l * side, z = a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / l * side;
    // Near the line they are high, away from it low; one in four does not care.
    const top = a[2] + (b[2] - a[2]) * u, want = top * Math.exp(-((side / 380) ** 2)) * (rng() < .25 ? .35 + .5 * rng() : .72 + .42 * rng()), high = clamp(want, 120, 800), slim = 3.4 + 2.6 * rng();
    // The scheme's two sides of the centre, a hundred and fifty metres of play.
    if (!((x > -650 && x < 2550 && z > 100 && z < 2450) || (x > 350 && x < 2250 && z > -1200 && z < 850))) continue;
    house(high < 200 ? kinds[4 + Math.floor(rng() * 2)] : kinds[Math.floor(rng() * 6)], x, z, Math.floor(rng() * 4) * Math.PI / 2 + (rng() - .5) * .5, clamp(high / slim, 44, 96), high, high > 400 ? 1.5 : 1.9);
  }
  for (const [name, x, z] of D.seconds) { const [n, high] = SECOND[name]; let got = 0; for (let i = 0; i < 400 && got < n; i++) { const a = rng() * 6.283, r = 30 + 190 * Math.sqrt(rng()) * (1 + i / 160), h = high * (got ? .45 + .4 * rng() : 1); if (house(kinds[Math.floor(rng() * 6)], x + r * Math.cos(a), z + r * Math.sin(a), rng() * 3.14, h / (4 + 1.6 * rng()), h, 2.4, name)) got++; } }
  // Single ones by the stops of rings and lines: homes, a school, a watch over the works. None within a kilometre of another.
  const stops = D.stops.map((p) => [h2(p[0], p[1]), p]).sort((a, b) => a[0] - b[0]);
  let single = 0; for (const [, [x, z]] of stops) { if (single >= 17) break; if (Math.hypot(x, z) < 2300 || tall.some((t) => Math.hypot(t.x - x, t.z - z) < 950)) continue; const h = 150 + 230 * rng() ** 1.4; for (let i = 0; i < 40; i++) if (house(kinds[Math.floor(rng() * 6)], x + 500 * (rng() - .5), z + 500 * (rng() - .5), rng() * 3.14, h / (4 + 1.4 * rng()), h, 2.4, 'single')) { single++; break; } }

  // Heat towers of the three stations, tanks on the ridge and behind «Каскад».
  for (const [x, z] of D.heat) { put('n_heat', x, z, 0, 1, 1); block('heat', x, z, 0); }
  for (const [x, z] of D.tanks) for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 150 * Math.sqrt(i), X = x + r * Math.cos(a), Z = z + r * Math.sin(a); put('n_tank', X, Z, a, .8 + .3 * h2(i, 3), .8 + .5 * h2(i, 5)); }
  // Machines on the bank of slag: they pour it out on the side away from the homes.
  for (const [w, t, turn] of [[0, .22, 0], [0, .63, 0], [1, .5, 0]]) { const L = WALLS[w], i = Math.floor(L.length * t), [x, z] = L[i], [p, q] = L[i + 1]; put('n_spread', x, z, Math.atan2(-(q - z), p - x) + turn, 1, 1, Y - drop(x, z) + ground(x, z) + D.wall.high - 3); }
  const lost = [];
  for (const [n, x, z, yaw, s, sy] of [...BUSHES, ...ONE.more]) { const k = kindAt(x, z); if ((/homes/.test(n) ? k === 'home' : /store/.test(n) ? k === 'yard' || k === 'works' : k === 'heavy' || k === 'works') && !inCentre(x, z) && clear(n, x, z, yaw, s, 60)) { put(n, x, z, yaw, s, sy * (1 - ground(x, z) / 950), low(n, x, z, yaw, s)); block(n, x, z, yaw, s); } else lost.push(n); }

  // ---- the ground: every district keeps its own net, the scheme says what stands on it
  const whose = (x, z) => { let best = 0, d0 = 1e9; const X = x + 900 * (noise(x / 900 + 3, z / 900) - .5), Z = z + 900 * (noise(x / 900, z / 900 + 8) - .5); LAND.forEach(([, a, b, , w = 0], i) => { const d = Math.hypot(X - a, Z - b) - w; if (d < d0) { d0 = d; best = i; } }); return best; };
  const tiles = [], count = {}, KIND = new Map(), kind = (x, z) => (inCentre(x, z) ? 'centre' : Math.hypot(x, z) < 520 ? 'port' : kindAt(x, z));
  LAND.forEach(([, cx, cz, turn], i) => {
    const c = Math.cos(turn), q = Math.sin(turn), N = 92, used = new Uint8Array(N * N), high = new Float32Array(N * N), plot = new Int16Array(N * N), of = new Array(N * N).fill(null), world = (a, b) => { const u = (a - N / 2) * S, v = (b - N / 2) * S; return [cx + c * u + q * v, cz - q * u + c * v]; };
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const [x, z] = world(a + .5, b + .5), j = b * N + a;
      if (whose(x, z) !== i || (Math.abs(z) < 215 && x > -330 && x < 720) || (x > -330 && x < 0 && Math.abs(z) < 260) || rift(x, z) < BANK + 20 || wallAt(x, z) < 330 || hits(x, z, 26)) { used[j] = 1; continue; }
      // Between the plots: low yards and sheds, with bare places among them; by the rift the yards of the barges.
      plot[j] = plotAt(x, z); of[j] = kind(x, z) ?? (rift(x, z) < 420 && Math.hypot(x, z) < 9000 ? 'yard' : kindAt(x, z, 620) && noise(x / 310 + 2, z / 310) + .35 * h2(a >> 1, b >> 1) > .52 ? 'gap' : null); if (!of[j]) { used[j] = 1; continue; }
      high[j] = ground(x, z);
      // A cliff stays bare rock.
      if (Math.abs(ground(x + 30, z) - ground(x - 30, z)) + Math.abs(ground(x, z + 30) - ground(x, z - 30)) > 30) used[j] = 1;
    }
    for (const step of [8, 6, 4, 2, 1]) for (let b = 0; b + step <= N; b++) for (let a = 0; a + step <= N; a++) {
      const j0 = b * N + a; if (used[j0]) continue;
      const jm = (b + (step >> 1)) * N + a + (step >> 1), under = lane(...world(a + step / 2, b + step / 2)); if (under && step > 2) continue; const m0 = under && of[jm] !== 'port' ? 'gap' : of[jm] ?? of[j0], mid = m0 === 'gap' && (Math.hypot(...world(a + .5, b + .5)) < 1500 || (under && rng() < .4)) ? 'near' : m0, set = TILES[mid].find((t) => t[0] === step); if (!set) continue;
      let ok = true, lo = 1e9, hi = -1e9;
      for (let v = 0; v < step && ok; v++) for (let u = 0; u < step; u++) { const j = (b + v) * N + a + u; if (used[j]) { ok = false; break; } lo = Math.min(lo, high[j]); hi = Math.max(hi, high[j]); }
      if (!ok || hi - lo > 5 + 5 * step) continue;
      for (let v = 0; v < step; v++) for (let u = 0; u < step; u++) used[(b + v) * N + a + u] = 1;
      const [, names, from, to] = set, [x, z] = world(a + step / 2, b + step / 2), r = Math.hypot(x, z), wide = step * S / 600, hill = noise(x / 900 + 31, z / 900 + 7), thin = clamp(1.25 - r / 14000, .45, 1) * (/centre|port|gap|near/.test(mid) ? 1 : plotHigh(plot[jm])) * (under ? .5 : 1);
      const free = rng() < .2, near = Math.min(...D.stops.map(([p, w]) => Math.hypot(p - x, w - z))), by = r > 5600 && step >= 4 && /works|heavy/.test(mid) ? FAR : mid === 'home' ? (near < 500 ? HIGH : near < 1100 ? EVEN : LOW) : names;
      const far = by === FAR, fit = far ? FAR.slice(0, mid === 'heavy' ? 8 : 5) : names.filter((n) => (free || step < 4 || by.includes(n)) && (n !== 'w_table' || r < 3600)), pool = (fit.length ? fit : names).map((n) => { let d = 1e9; if (step >= 4) for (const t of tiles) if (t[1] === n) d = Math.min(d, Math.hypot(t[2] - x, t[3] - z)); return [d + 420 * rng(), n]; }).sort((p, w) => w[0] - p[0]);
      const n1 = step >= 4 ? pool[0][1] : names[Math.floor(rng() * names.length)], n0 = n1 === 'lot_f' && r < 3600 ? 'bit_a' : n1, close = mid === 'port' ? r < 760 : step <= 2 && rift(x, z) < 200 && r < 1000;
      const kin = r > 5600 && n0 === 'yard_a' ? 'yard_far' : r > 2600 && /^bit_[ab]$/.test(n0) && step === 1 ? n0.replace('bit', 'lot') : n0, n = close && /^(bit|lot)_/.test(kin) ? (rng() < .5 ? 'bit_near_a' : 'bit_near_b') : kin;
      put(n, x, z, turn + Math.floor(rng() * 4) * (/^(home|mill|h)_/.test(n) ? Math.PI : Math.PI / 2), /^(deck|home|quay|h)_/.test(n) ? step * S / 300 : wide, (from + (to - from) * (.45 * hill + .55 * rng())) * thin * (n === 'lot_f' ? .42 : 1) * (mid === 'home' && step === 4 ? (near < 500 ? 1.5 : near < 1100 ? 1 : .72) : 1), Y - drop(x, z) + lo - 1);
      count[mid] = (count[mid] ?? 0) + step * step * S * S / 1e6; tiles.push([mid, n, x, z, step, lo]);
    }
  });
  const plume = [];
  for (const [n, l] of Object.entries(lists.sil)) for (const [x, y, z, yaw, s, sy] of l) for (const [lx, h, lz] of FLUES[n] ?? []) { const c = Math.cos(yaw), q = Math.sin(yaw), X = x + (c * lx + q * lz) * s, Z = z + (c * lz - q * lx) * s; for (const [d, r] of [[0, 32], [.7, 58], [1.7, 96]]) plume.push([X + 95 * d, y + h * sy + 14 + 105 * d, Z + 40 * d, r, 1]); }
  void KIND;
  return {lists, plume, tall, count, lost, tiles, inGiant: (x, z) => hits(x, z, -20)};
}

/** Where the work is hot: heavy works and the south bank of «Раскол» warm, homes and offices not. */
function warm() {
  const n = 128, k = 24000 / n, v = new Float32Array(n * n), out = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * k - 12000, z = (j + .5) * k - 12000, q = kindAt(x, z); v[j * n + i] = q === 'heavy' ? 1.9 : q === 'works' ? (x > 1500 && z > -1500 ? .7 : .34) : q === 'yard' ? .4 : q === 'home' ? .22 : .1; if (Math.abs(x + 2300) < 1300 && z > armSouth(x) && z < armSouth(x) + 1100) v[j * n + i] = 1.4; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= n || J >= n) continue; const g = Math.exp(-(a * a + b * b) / 2.4); s += g * v[J * n + I]; w += g; } out[j * n + i] = s / w; }
  return [out, n];
}
const armSouth = (x) => 70 + 750 * clamp((-1500 - x) / 2100) + 150;

const PADW = [-150, 21.7, 8], PADS = [-160, 21.7, 50], PADN = [-165, 21.7, -70];
const VIEWS = [
  {name: 'подлёт с запада, шесть километров', eye: G(6900, 900, -1700), to: G(1300, 760, 0), fov: 36, fly: true},
  {name: 'с площадки порта, на запад', eye: PADW, to: [-1250, 420, 90], fov: 78, fly: true},
  {name: 'с площадки порта, на юго-восток', eye: PADS, to: [500, 440, 1100], fov: 78, fly: true},
  {name: 'с площадки порта, на север, к «Каскаду»', eye: PADN, to: [800, 560, -2300], fov: 70, fly: true},
  {name: 'из окна квартиры', eye: [58, 141.65, -106], to: [-1300, 330, -1500], fov: 75, fly: true},
  {name: 'над портом, на запад', eye: [1000, 520, -330], to: [-2300, 560, 160], fov: 58, fly: true},
  {name: 'над портом, на север, к «Каскаду»', eye: [-700, 620, 500], to: [1350, 620, -2900], fov: 50, fly: true},
  {name: 'с одиннадцати километров, с юго-запада', eye: [-9800, 1500, 6900], to: [0, 560, -200], fov: 46, fly: true},
  {name: 'с юга, вся дуга города', eye: [-400, 1300, 9200], to: [-200, 560, 0], fov: 60, fly: true},
  {name: 'с востока, из-за города', eye: [9800, 1500, 5200], to: [300, 520, -100], fov: 46, fly: true},
  {name: 'подлёт с орбиты', eye: [-19000, 5200, 10000], to: [-200, 300, 0], fov: 36, fly: true},
  {name: 'стена и разрыв, с запада', eye: [-8300, 470, 500], to: [-5200, 420, 850], fov: 42, fly: true},
  {name: '«Каскад», полтора километра', eye: [640, 420, -930], to: [1480, 560, -3000], fov: 60, fly: true},
];

const V = ONE;
export const NET = {
  net: {
    name: 'Силуэт из схем', city: true, views: VIEWS, light: (v, t, e) => light(v, t, e, {...around.day, thick: 1 / 2800, high: 500}),
    text: '<p><b>Место каждой вещи взято из схем города.</b> «Расколотый каскад» остался у порта. «Каскад» стоит на уступе на севере, к нему грузу ближе всего и он никого не закрывает.</p><p><b>Земля ступенями:</b> три уступа вдоль раскола, на севере гряда, на западе стена из отвала с разрывом для барж.</p><p><b>Центр</b> тянется гребнем по обе стороны порта, ещё пять малых центров стоят у пересадок.</p>',
    build(group, {city, off, place}) {
      for (const c of city.group.children) if (/^masses:|^city:steam|^city:gate-name|nav-?lights/.test(c.name)) off.add(c);
      const X = cityOf(place), hill = bodies(V.hill), mount = {}, land = buildRelief(group);
      land.ways = buildWays(D.ways, group, (x, z) => X.inGiant(x, z));
      for (const [n, l] of Object.entries(hill)) (/^one_/.test(n) ? X.lists.grow : mount)[n] = l;
      // Great ships in the harbours of «Каскад», freighters over its decks and on their way in.
      const [kx, kz] = CASCADE.at, ship = (n, x, y, z, turn, s = 1) => (mount[n] ??= []).push([kx + x, Y - drop(kx, kz) + y, kz + z, turn, s, s, s]);
      for (const [x, y, z, turn] of [[190, 704, -190, .03], [-330, 468, 330, 0], [330, 220, 760, -.12], [1500, 380, 1500, .5]]) ship('barge', x, y, z, turn);
      for (const [x, y, z, turn, s] of [[-420, 712, -400, .1, 1], [420, 712, -560, 3.0, 1], [-180, 905, -600, 1.4, 1.1], [300, 905, -980, 1.7, 1], [-420, 230, 560, 0, 1], [60, 230, 660, 3.1, 1], [420, 230, 470, .1, 1], [80, 474, 180, 3, 1], [-800, 960, 700, .5, 1.1], [-1300, 900, 1500, .45, 1], [500, 1040, 900, 2.9, 1], [-300, 1080, 1700, .3, 1.1], [1500, 700, -200, 1.5, 1]]) ship('hauler', x, y, z, turn, s);
      for (const [file, list] of [...Object.entries(X.lists), ['mount', mount]]) if (Object.keys(list).length) buildMasses({file, list}, group, {curved: true, depth: true, sector: file === 'mount' ? 900 : 7000});
      buildSteam(X.plume, group); warmMap(...warm()); hearths.uHeFine.value = 1;
      setLights([...V.lights.map((p) => [...p, 70, ...FIRE.map((v) => v * 13000), 1]), ...V.docks.map((p) => [...p, 90, ...ICE.map((v) => v * 6500), 1]), ...V.brow.map((p) => [...p, 60, ...ICE.map((v) => v * 1500), 0])]);
      hearths.uHeTown.value.set(1000, 150, 1250, 1150);
      // The harbours of «Каскад»: cold light from under three decks.
      [[-120, 742, -400, 1], [60, 505, 170, 1.1], [-60, 262, 660, 1]].forEach(([x, y, z, k], i) => { const j = (HEARTHS - 3 + i) * 4; if (j < 36) return; hearths.uHeAt.value.set([kx + x, Y - drop(kx, kz) + y, kz + z, 130], j); hearths.uHeCol.value.set([...ICE.map((v) => v * 10500 * k), 0], j); });
      const fly = traffic(group, 26, [1935, 1795, -95]); fly(0);
      window.growth = {name: 'net', lists: {...X.lists, mount}, tall: X.tall, count: X.count, lost: X.lost, land, tiles: X.tiles, ground, zone, kindAt};
      return {floors: () => [], update(dt, t) { fly(t); }, see() { }};
    },
  },
};
