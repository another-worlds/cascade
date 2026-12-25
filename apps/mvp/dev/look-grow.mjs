// Two silhouettes of the city side by side (docs/design/city-update/two-silhouettes.md):
//   one  «Расколотый каскад»: one mountain, steps from the port to the west, cut in two by the road of ships;
//        the business centre stands on the other side of the port, in the south-east (the port's own towers shut the east)
//   two  «Раскол» in the west and «Каскад» in the south, the business centre in the north (from the port's landing place
//        the towers of the port itself shut the east)
// The ground is no longer one carpet: every district has its tiles, its height, its grain and its light.
// Nothing here is read by the game: these are samples to choose from.
import {buildMasses} from '../src/masses.mjs';
import {buildSteam} from '../src/lorville.mjs';
import {hearths} from '../src/game/haze.mjs';
import {around, bodies, FIRE, G, ICE, light, setLights, traffic} from './look-mount.mjs';
import {FLUES, FOOT, MAIN, VIEWS} from './look-sil.mjs';

const R = 1_000_020, Y = 20, BANK = 24;
const drop = (x, z) => R - Math.sqrt(R * R - x * x - z * z);
const segDist = (a, b, x, z) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const rand = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, z) => { const a = Math.floor(x), b = Math.floor(z), f = x - a, g = z - b, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(a, b) * (1 - u) + h2(a + 1, b) * u) * (1 - v) + (h2(a, b + 1) * (1 - u) + h2(a + 1, b + 1) * u) * v; };

/** The first stretch of the main rift, from the bend back to the port: the low steps of the one mountain stand on it. */
const FIRST = {x: -1500, z: 70, yaw: Math.atan2(-70, -1254)};
const FOOT2 = {
  one: [[-160, 170, 2210, 1110], [-160, -930, 2210, -170]],
  one_steps: [[-1040, 200, 60, 840], [-1040, -760, 80, -200]],
  whole: [[-160, -1120, 2470, 1120]],
  two_low: [[300, -930, 2260, -640], [-50, -640, 2260, 640], [400, 640, 2260, 930]],
  t_blade: [[-130, -100, 130, 100]], t_twin: [[-120, -80, 120, 80]], t_hammer: [[-100, -84, 100, 84]], t_slabs: [[-110, -110, 110, 110]], t_wedge: [[-104, -90, 104, 90]], t_stack: [[-90, -90, 90, 90]], t_low: [[-140, -120, 140, 120]],
};

/**
 * The districts grew from the port. Each is a place, what stands there and which way its grain runs; a point belongs to the
 * nearest one, the borders are torn. `w`: how far it pushes the neighbours away, m.
 */
const LAND = [
  ['port', 0, 0, .34, 250],
  ['works', -2300, 1500, .34], ['works', -5200, 350, .34], ['works', -4600, 2700, .34], ['works', -2300, 3500, .1], ['works', -7600, 1500, .28], ['works', -6900, 3600, .28], ['works', -4200, 5300, -.1], ['works', 200, 3000, -.5],
  ['home', -2300, -2500, .7], ['home', -4600, -1300, .5], ['home', -3300, -4700, .8], ['home', -900, -6200, .1], ['home', 700, -4300, -.1], ['home', 1700, -2000, .5], ['home', -2100, 5900, -.2], ['home', 3500, 4500, -.6],
  ['yard', 2100, 2300, -.6], ['yard', 1400, 5200, -.5], ['yard', 5200, 2500, -.6], ['yard', 3100, -3700, .85], ['yard', 6000, 5000, -.7],
  ['tank', 7300, 300, 0], ['tank', 8300, -2300, .2], ['tank', 6000, -4400, .4], ['tank', -6900, -3300, .3],
];
/** Works by weight: heavy by the rift, light at the edge, as on Stuart Jennett's industry tiles of Hurston. One tall knot to a tile. */
const HEAVY = ['w_crown', 'w_kiln', 'w_frame', 'w_drum', 'w_portal', 'w_fins'], MID = ['w_vault', 'w_columns', 'w_table', 'mill_a', 'mill_b', 'mill_c'], LIGHT = ['w_disc', 'w_flat', 'mill_b'];
/** Homes by height: high at the stops of the rings and of the local lines, low between them. */
const HIGH = ['h_pair', 'h_wall', 'h_drums'], EVEN = ['h_court', 'h_stair', 'home_a', 'home_b', 'h_wall'], LOW = ['h_low', 'h_court', 'h_stair', 'home_b'], STORES = ['yard_a', 'yard_b', 'yard_c', 'yard_d'];
const ALL = (...l) => [...new Set(l.flat())];
/** Tiles by district: cells of 75 m in a side, the names, how high (a share of the tile as it was made). */
const TILES = {
  port: [[4, ['quay_a', 'quay_b', 'quay_c'], .7, 1.7], [2, ['bit_a', 'bit_b'], .15, .27], [1, ['bit_a', 'bit_b'], .09, .17]],
  works: [[8, ALL(HEAVY, MID, LIGHT), .8, 1.3], [6, ALL(MID, LIGHT, HEAVY), .65, 1.05], [4, ALL(MID, LIGHT), .5, .9], [2, ['bit_a', 'bit_b', 'bit_a', 'bit_b', 'bit_a', 'lot_d', 'lot_f'], .16, .3], [1, ['bit_a', 'bit_b', 'bit_a', 'bit_b', 'bit_a', 'bit_b', 'lot_d', 'lot_e', 'lot_f'], .05, .15]],
  home: [[4, ALL(HIGH, EVEN, LOW), .75, 1.3], [2, ['h_low', 'home_a', 'h_stair', 'h_court'], .42, .7], [1, ['bit_a', 'bit_b', 'bit_a', 'bit_b', 'lot_c', 'lot_e'], .05, .15]],
  yard: [[8, STORES, .8, 1.2], [6, STORES, .7, 1.1], [4, STORES, .5, .8], [2, ['yard_d', 'yard_b'], .3, .45], [1, ['bit_a', 'bit_b', 'bit_a', 'bit_b', 'lot_d'], .05, .1]],
  tank: [[8, ['tank_a', 'tank_b'], .9, 1.2], [4, ['tank_a', 'tank_b'], .45, .6], [2, ['yard_a'], .3, .4], [1, ['bit_a', 'bit_b', 'lot_d'], .06, .12]],
  centre: [[4, ['deck_a', 'deck_b'], 1.4, 2.3], [2, ['deck_a', 'deck_b'], .9, 1.4], [1, ['bit_near_a', 'bit_near_b'], .14, .24]],
};
/** The stops of the two rings (docs/research/notes/city-people/rings.json): homes are high near them. */
const STOPS = [[500, 0], [1290, -365], [1960, -304], [3226, -1850], [7381, -3300], [8330, -1760], [8900, -1050], [7700, -690], [6757, -100], [3582, 2284], [4268, 4100], [2927, 4450], [1960, 304], [1300, 352], [60, -114], [-1740, -88], [-1938, 5740], [-3170, 4900], [-3647, 3920], [-4266, 1077], [-4945, -250], [-4586, -1650], [-5400, -2954], [-3450, -4830], [-1150, -6450], [800, -6480], [-2075, -2330], [676, -740], [395, -118]];

/** The bushes of big bodies stand at the stops of the rings: one eldest and its younger kin. [body, x, z, turn, scale, height] */
const BUSHES = [
  ['mid_homes', -2150, -2480, .5, 1.25, 1.15], ['mid_homes', -2700, -2950, .75, 1, .8], ['mid_homes', -1560, -2900, .3, .9, .66],
  ['mid_homes', -4980, -700, .35, 1.2, 1.0], ['mid_homes', -4700, -1500, .5, 1, .74],
  ['mid_homes', -1050, -6350, .1, 1.2, 1.05], ['mid_homes', 250, -6500, 0, 1, .76],
  ['mid_plant', -3560, 3950, .3, 1.3, 1.0], ['mid_stacks', -4250, 3500, .4, 1.1, 1.1], ['mid_stacks', -3100, 3350, .2, .9, .82],
  ['mid_plant', -6150, -250, .34, 1.3, .9], ['mid_stacks', -6700, 520, .34, 1.1, .95],
  ['mid_store', 4250, 3950, -.6, 1.3, 1.15], ['mid_store', 3400, 3100, -.6, 1.1, .8],
  ['mid_stacks', 8200, -1700, .3, 1.3, .9], ['mid_plant', 7300, -900, 0, 1.2, .72],
  ['mid_store', 3500, -4300, .85, 1.2, .9], ['mid_plant', 1900, 3750, -.5, 1.2, .8], ['mid_homes', -1950, 5650, -.2, 1.1, .8],
];

// ---- the houses of the business centre: a crest, foothills, an edge. [house, x, z, turn, scale, height] by the middle of the centre
const CREST = [['t_blade', 0, 0, 0, 1.25, 1.05], ['t_twin', 330, -330, .1, 1.2, 1.0], ['t_twin', -120, 400, -.15, 1.15, .92], ['t_hammer', -330, -170, 0, 1.2, 1.08], ['t_slabs', 420, 130, .05, 1.2, 1.1], ['t_hammer', 260, 420, .3, 1.1, .92], ['t_slabs', -40, -480, -.1, 1.1, .98]];

const VARIANTS = {
  one: {
    // The megadock's ships go to the docks of the mountain.
    centre: {x: 950, z: 1250, rx: 1750, rz: 1250, crest: [620, 1180], face: 0, most: 104},
    // Where the second variant has its centre, here is a middle one of homes.
    more: [['mid_homes', 1900, -2050, .5, 1.15, .95], ['mid_homes', 2350, -2650, .3, .9, .66]],
    blocks: [['one', MAIN.x, MAIN.z, MAIN.yaw], ['one_steps', FIRST.x, FIRST.z, FIRST.yaw]],
    gate: 0, foot: [-2300, 700],
    hill: {big: ['one_north', 'one_south'], north: [[440, 805], [820, 1215], [1230, 1650], [1665, 2200]], south: [[-150, 170], [185, 530], [545, 940], [955, 1390], [1405, 1810], [1825, 2200]], from: 440, to: 2190, sills: [2731], port: [1700, 2170], stop: false},
    lights: [[300, 60, -110], [900, 60, -110], [1500, 60, -110], [2060, 60, -110]], docks: [[800, 415, 140], [1420, 415, 140], [1980, 415, 140]], brow: [[1624, 1800, -60], [2246, 1800, -60]],
  },
  two: {
    centre: {x: -60, z: -1560, rx: 1500, rz: 1080, crest: [-230, -1120], face: 0, scale: 1, most: 104},
    blocks: [['mount', MAIN.x, MAIN.z, MAIN.yaw]], gate: 0, low: [120, 1180, -Math.PI / 2], foot: [-3000, 600],
    hill: undefined,
    lights: [[620, 60, -110], [1130, 60, -110], [1640, 60, -110], [2160, 60, -110]], docks: [[800, 415, 140], [1420, 415, 140], [2040, 415, 140]], brow: [[1110, 1800, -60], [1710, 1800, -60]],
  },
};

/** The whole city of a variant: lists for buildMasses by file. */
function cityOf(name, place) {
  const V = VARIANTS[name], C = V.centre, old = place.decor.find((d) => d.kind === 'masses').list, keep = {}, sil = {}, grow = {}, blocks = [], rng = rand(name === 'one' ? 90001 : 70001), tall = [];
  const put = (list, n, x, z, yaw, s, sy) => { (list[n] ??= []).push([x, Y - drop(x, z), z, yaw, s, sy, s]); };
  const FEET = {...FOOT, ...FOOT2}, block = (n, x, z, yaw, s = 1) => { for (const f of FEET[n]) blocks.push([f, x, z, yaw, s]); };
  const rifts = place.river, bed = (x, z) => { let d = 1e9; for (const r of rifts) for (let i = 1; i < r.points.length; i++) d = Math.min(d, segDist(r.points[i - 1], r.points[i], x, z) - r.width / 2); return d; };
  for (const [n, l] of Object.entries(old)) if (/^rift_|^strelka$|^cascade$/.test(n)) keep[n] = l;
  block('cascade', 0, 0, 0);
  if (V.gate) { keep.gate = old.gate.map(([x, y, z, yaw, sx, , sz]) => [x, y, z, yaw, sx, V.gate, sz]); for (const [x, , z, yaw] of keep.gate) block('gate', x, z, yaw); }
  for (const [n, x, z, yaw] of V.blocks) block(n, x, z, yaw);
  if (V.hill) put(grow, 'one_steps', FIRST.x, FIRST.z, FIRST.yaw, 1, 1);
  // «Каскад» climbs from the port to the south: its steps face the port, its cliff the open side.
  if (V.low) { const [x, z, yaw] = V.low; put(grow, 'two_low', x, z, yaw, 1, .955); block('two_low', x, z, yaw); }
  const hits = (x, z, m) => blocks.some(([f, bx, bz, yaw, s]) => { const dx = x - bx, dz = z - bz, c = Math.cos(yaw), q = Math.sin(yaw), lx = (c * dx - q * dz) / s, lz = (q * dx + c * dz) / s; return lx > f[0] - m && lx < f[2] + m && lz > f[1] - m && lz < f[3] + m; });
  const inC = (x, z, k = 1) => ((x - C.x) / C.rx) ** 2 + ((z - C.z) / C.rz) ** 2 < k * k;
  const clear = (n, x, z, yaw, s) => { const f = FEET[n][0], c = Math.cos(yaw), q = Math.sin(yaw); return [[0, 1], [2, 1], [0, 3], [2, 3], [0, 0]].every(([a, b], i) => { const lx = i === 4 ? 0 : f[a] * s, lz = i === 4 ? 0 : f[b] * s, X = x + c * lx + q * lz, Z = z - q * lx + c * lz; return bed(X, Z) > BANK && !hits(X, Z, 4); }); };

  // The houses. The crest is drawn by hand; round it they are let in one by one, each keeps its distance and is lower the farther it stands.
  const house = (n, x, z, yaw, s, sy) => { if (!clear(n, x, z, yaw, s) || tall.some((t) => Math.hypot(t[0] - x, t[1] - z) < 80 * (s + t[2]))) return false; put(grow, n, x, z, yaw, s, sy); block(n, x, z, yaw, s); tall.push([x, z, s, sy]); return true; };
  const k0 = C.scale ?? 1;
  let lost = 0;
  for (const [n, x, z, yaw, s, sy] of CREST) if (![[0, 0], [90, 0], [-90, 60], [0, -120], [160, 90], [-160, -90], [240, 0], [0, 240]].some(([a, b]) => house(n, C.crest[0] + x + a, C.crest[1] + z + b, yaw + C.face, s, sy * k0))) lost++;
  const kinds = ['t_twin', 't_slabs', 't_hammer', 't_wedge', 't_stack', 't_slabs', 't_wedge', 't_stack', 't_low'];
  for (let i = 0; i < 6000 && tall.length < C.most; i++) {
    const a = rng() * Math.PI * 2, q = Math.sqrt(rng()), x = C.x + C.rx * q * Math.cos(a), z = C.z + C.rz * q * Math.sin(a), r = Math.hypot(x - C.crest[0], z - C.crest[1]) / Math.max(C.rx, C.rz);
    const n = r > .86 ? (rng() < .6 ? 't_low' : 't_stack') : kinds[Math.min(8, Math.floor(rng() * 4 + r * 6))], own = {t_twin: 760, t_slabs: 520, t_hammer: 590, t_wedge: 474, t_stack: 420, t_low: 206}[n];
    // The hill the houses follow, and how far a neighbour may stray from it.
    const want = k0 * (190 + 620 * Math.exp(-((r / .52) ** 2))) * (.68 + .7 * rng());
    house(n, x, z, C.face + Math.floor(rng() * 4) * Math.PI / 2 + (rng() - .5) * .12, 1.05 + .45 * rng(), Math.max(.42, Math.min(1.35, want / own)));
  }
  for (const [n, x, z, yaw, s, sy] of [...BUSHES, ...V.more ?? []]) if (!inC(x, z, 1.1) && clear(n, x, z, yaw, s)) { put(sil, n, x, z, yaw, s, sy); block(n, x, z, yaw, s); } else console.warn(`${name}: ${n} at ${x},${z} has no room`);

  // ---- the ground
  const edge = (x, z) => 7600 + 3900 * noise(x / 2600 + 44, z / 2600 + 7) + 2600 * Math.exp(-Math.max(0, bed(x, z)) / 900), rim = (x, z) => Math.min(11200, edge(x, z)) - Math.hypot(x, z);
  const whose = (x, z) => {
    if (inC(x + 260 * (noise(x / 300, z / 300) - .5), z + 260 * (noise(x / 300 + 9, z / 300) - .5))) return -1;
    let best = 0, d0 = 1e9; const X = x + 900 * (noise(x / 900 + 3, z / 900) - .5), Z = z + 900 * (noise(x / 900, z / 900 + 8) - .5);
    LAND.forEach(([, a, b, , w = 0], i) => { const d = Math.hypot(X - a, Z - b) - w; if (d < d0) { d0 = d; best = i; } });
    return best;
  };
  const S = 75, tiles = [], count = {};
  for (let i = -1; i < LAND.length; i++) {
    // Each district has a net of its own: its grain is not the neighbour's.
    const [kind, cx, cz, turn] = i < 0 ? ['centre', C.x, C.z, C.face] : LAND[i], c = Math.cos(turn), q = Math.sin(turn), N = kind === 'port' ? 60 : 88, used = new Uint8Array(N * N), world = (a, b) => { const u = (a - N / 2) * S, v = (b - N / 2) * S; return [cx + c * u + q * v, cz - q * u + c * v]; };
    const set = TILES[kind];
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const [x, z] = world(a + .5, b + .5);
      if (whose(x, z) !== i || rim(x, z) < 3400 * noise(x / 520 + 3, z / 520 + 5) ** 1.5 + 300 * h2(a >> 1, b >> 1) || (Math.abs(z) < 215 && x > -330 && x < 720) || (x > -330 && x < 0 && Math.abs(z) < 260) || bed(x, z) < BANK + 20 || hits(x, z, 26)) used[b * N + a] = 1;
    }
    for (const [k, names, lo, hi] of set) for (let b = 0; b + k <= N; b += 1) for (let a = 0; a + k <= N; a += 1) {
      if (used[b * N + a]) continue;
      let ok = true;
      for (let v = 0; v < k && ok; v++) for (let u = 0; u < k; u++) if (used[(b + v) * N + a + u]) { ok = false; break; }
      if (!ok) continue;
      for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) used[(b + v) * N + a + u] = 1;
      const [x, z] = world(a + k / 2, b + k / 2), r = Math.hypot(x, z), wide = k * S / 600, hill = noise(x / 900 + 31, z / 900 + 7), low = Math.min(1, .3 + Math.max(0, rim(x, z)) / 4200);
      // What class stands here: works are heavy by the rift, homes are high by a stop. One in five does not ask.
      const free = rng() < .2, near = Math.min(...STOPS.map(([p, q]) => Math.hypot(p - x, q - z))), by = kind === 'works' ? (bed(x, z) < 900 ? HEAVY : bed(x, z) < 2200 ? MID : LIGHT) : kind === 'home' ? (near < 750 ? HIGH : near < 1500 ? EVEN : LOW) : names;
      const fit = names.filter((n) => free || k < 4 || by.includes(n)), pool = (fit.length ? fit : names).map((n) => { let d = 1e9; if (k >= 4) for (const t of tiles) if (t[1] === n) d = Math.min(d, Math.hypot(t[2] - x, t[3] - z)); return [d + 420 * rng(), n]; }).sort((a, b) => b[0] - a[0]);
      // Of those that fit, the one whose like stands farthest away.
      const n0 = k >= 4 ? pool[0][1] : names[Math.floor(rng() * names.length)], close = kind === 'port' ? r < 760 : kind === 'works' && k <= 2 && bed(x, z) < 330 && r < 1200;
      const kin = r > 4200 && /^(tank)_/.test(n0) ? 'tank_far' : r > 5600 && n0 === 'yard_a' ? 'yard_far' : r > 2600 && /^bit_[ab]$/.test(n0) && k === 1 ? n0.replace('bit', 'lot') : n0, n = close && /^(bit|lot)_/.test(kin) ? (rng() < .5 ? 'bit_near_a' : 'bit_near_b') : kin;
      put(/^(deck|yard|tank|home|quay|mill|lot|w|h)_/.test(n) ? grow : sil, n, x, z, turn + Math.floor(rng() * 4) * (/^(home|mill|h)_/.test(n) ? Math.PI : Math.PI / 2), /^(deck|home|quay|h)_/.test(n) ? k * S / 300 : wide, (lo + (hi - lo) * (.45 * hill + .55 * rng())) * low * (kind === 'home' && k === 4 ? (near < 750 ? 1.55 : near < 1500 ? 1 : .75) : 1));
      count[kind] = (count[kind] ?? 0) + 1; tiles.push([kind, n, x, z, k]);
    }
  }
  const plume = [];
  for (const [n, x, z, yaw, s, sy] of [...BUSHES, ...V.more ?? []]) for (const [lx, h, lz] of FLUES[n] ?? []) { const c = Math.cos(yaw), q = Math.sin(yaw), X = x + (c * lx + q * lz) * s, Z = z + (c * lz - q * lx) * s; for (const [d, r] of [[0, 32], [.7, 58], [1.7, 96]]) plume.push([X + 95 * d, Y - drop(x, z) + h * sy + 14 + 105 * d, Z + 40 * d, r, 1]); }
  // The cleft between the banks belongs to the mountain too.
  const giants = [...V.blocks.flatMap(([n, x, z, yaw]) => /steps/.test(n) ? [[n, x, z, yaw]] : [[n, x, z, yaw], ['whole', x, z, yaw]]), ...(V.low ? [['two_low', ...V.low]] : [])];
  const giant = (x, z) => giants.some(([n, bx, bz, yaw]) => FEET[n].some((f) => { const dx = x - bx, dz = z - bz, c = Math.cos(yaw), q = Math.sin(yaw), lx = c * dx - q * dz, lz = q * dx + c * dz; return lx > f[0] - 30 && lx < f[2] + 30 && lz > f[1] - 30 && lz < f[3] + 30; }));
  return {keep, sil, grow, plume, tall, count, lost, whose, inC, giant, tiles};
}

const eyes = (own, over) => [
  {name: 'подлёт с запада, шесть километров', eye: G(6900, 900, -1700), to: G(1300, 760, 0), fov: 36, fly: true},
  {name: 'с площадки порта, на запад', eye: [-150, 21.7, 8], to: [-1250, 420, 90], fov: 78, fly: true},
  ...own,
  {name: 'из окна квартиры', eye: [58, 141.65, -106], to: [-1300, 330, -420], fov: 75, fly: true},
  ...over,
  {name: 'с одиннадцати километров, с юго-запада', eye: [-9800, 1500, 6900], to: [0, 560, -200], fov: 46, fly: true},
  {name: 'с юга, вся дуга города', eye: [-400, 1300, 9200], to: [-200, 560, 0], fov: 60, fly: true},
  {name: 'с востока, из-за города', eye: [9800, 1500, 5200], to: [300, 520, -100], fov: 46, fly: true},
  {name: 'подлёт с орбиты', eye: [-19000, 5200, 10000], to: [-200, 300, 0], fov: 36, fly: true},
];

function scene(name, title, text) {
  const V = VARIANTS[name];
  return {
    name: title, text, city: true, views: eyes(PAD[name], OVER[name]), light,
    build(group, {city, off, place}) {
      for (const c of city.group.children) if (/^masses:|^city:steam|^city:gate-name|nav-?lights/.test(c.name)) off.add(c);
      const X = cityOf(name, place), hill = bodies(V.hill), mount = {}, grow = X.grow;
      for (const [n, l] of Object.entries(hill)) (/^one_/.test(n) ? grow : mount)[n] = l;
      for (const [file, list] of [['city', X.keep], ['sil', X.sil], ['grow', grow], ['mount', mount]]) buildMasses({file, list}, group, {curved: true, depth: true, sector: file === 'mount' ? 900 : 7000});
      buildSteam(X.plume, group);
      setLights([...V.lights.map((p) => [...p, 70, ...FIRE.map((v) => v * 13000), 1]), ...V.docks.map((p) => [...p, 90, ...ICE.map((v) => v * 6500), 1]), ...V.brow.map((p) => [...p, 60, ...ICE.map((v) => v * 1500), 0])]);
      hearths.uHeTown.value.set(V.centre.x, V.centre.z, V.centre.rx, V.centre.rz);
      const fly = traffic(group, 26, [name === 'one' ? 1935 : 1410, 1795, -95]); fly(0);
      window.growth = {name, tall: X.tall, count: X.count, lost: X.lost, measure: () => measure(X, V.centre)};
      return {floors: () => [], update(dt, t) { fly(t); }, see() {}};
    },
  };
}

/** The places on the port's pad from where the sky is open: its south-west corner, its north-west corner. */
const SOUTH = [-160, 21.7, 50], NORTH = [-165, 21.7, -70];
const PAD = {
  one: [{name: 'с площадки порта, на юго-восток', eye: SOUTH, to: [500, 440, 1100], fov: 78, fly: true}, {name: 'с площадки порта, на север', eye: NORTH, to: [-300, 420, -1000], fov: 78, fly: true}],
  two: [{name: 'с площадки порта, на юг', eye: SOUTH, to: [60, 400, 1000], fov: 78, fly: true}, {name: 'с площадки порта, на север', eye: NORTH, to: [-150, 460, -1000], fov: 78, fly: true}],
};
const OVER = {
  one: [{name: 'над портом, на запад', eye: [1000, 520, -330], to: [-2300, 560, 160], fov: 58, fly: true}, {name: 'над портом, на юго-восток', eye: [-1500, 480, -500], to: [900, 420, 1250], fov: 58, fly: true}],
  two: [{name: 'над портом, на запад', eye: [1050, 470, 620], to: [-2300, 560, 160], fov: 58, fly: true}, {name: 'над портом, на юг', eye: [-1500, 480, -500], to: [260, 400, 2000], fov: 58, fly: true}],
};

/** The districts in numbers, by the roofs seen from above (limits С3-С5 of two-silhouettes.md). A tower: what stands over 150 m by itself. */
function measure(X, C) {
  const {n, step, half, out} = look.roofs(), kinds = ['centre', 'port', 'works', 'home', 'yard', 'tank'], of = new Int8Array(n * n).fill(-1), D = kinds.map(() => ({cells: 0, sum: 0, sq: 0, towers: 0, ground: 0})), near = {cells: 0, sum: 0}, seen = new Uint8Array(n * n);
  let peak = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) * step - half, z = (j + .5) * step - half, h = out[j * n + i];
    if (Math.hypot(x, z) > half - 200) continue;
    const w = X.whose(x, z), k = w < 0 ? 0 : kinds.indexOf(LAND[w][0]);
    if (k === 0) peak = Math.max(peak, h);
    if (h > 4) { const a = Math.sqrt(((x - C.x) / C.rx) ** 2 + ((z - C.z) / C.rz) ** 2), over = (a - 1) * Math.min(C.rx, C.rz); if (k !== 0 && over > 0 && over < 1000) { near.cells++; near.sum += h; } }
    if (X.giant(x, z)) continue;
    of[j * n + i] = k; D[k].ground++;
    if (h > 4) { D[k].cells++; D[k].sum += h; D[k].sq += h * h; }
  }
  for (let q = 0; q < n * n; q++) {
    if (seen[q] || out[q] < 150 || of[q] < 0) continue;
    const stack = [q]; let size = 0; seen[q] = 1;
    while (stack.length) { const c = stack.pop(); size++; for (const d of [c - 1, c + 1, c - n, c + n]) if (d >= 0 && d < n * n && !seen[d] && out[d] >= 150) { seen[d] = 1; stack.push(d); } }
    if (size >= 4) D[of[q]].towers++;
  }
  // How different the heights are: the highest thing of every 150 m square, the ninth tenth of them against the first (С14); how many constructions stand within a kilometre (С13).
  const cell = Math.round(150 / step), tops = kinds.map(() => []);
  for (let j = 0; j + cell <= n; j += cell) for (let i = 0; i + cell <= n; i += cell) { const k = of[(j + (cell >> 1)) * n + i + (cell >> 1)]; if (k < 0) continue; let h = 0; for (let v = 0; v < cell; v++) for (let u = 0; u < cell; u++) h = Math.max(h, out[(j + v) * n + i + u]); if (h > 12) tops[k].push(h); }
  const spread = Object.fromEntries(kinds.map((k, i) => { const t = tops[i].sort((a, b) => a - b), q = (f) => t[Math.floor(f * (t.length - 1))]; return [k, [Math.round(q(.1)), Math.round(q(.5)), Math.round(q(.9)), +(q(.9) / q(.1)).toFixed(1)]]; }));
  const near1 = (k) => { const l = X.tiles.filter((t) => t[0] === k && t[4] >= 4), c = l.map(([, , x, z]) => new Set(l.filter((o) => Math.hypot(o[2] - x, o[3] - z) < 1000).map((o) => o[1])).size).sort((a, b) => a - b); return c.length ? [c[Math.floor(c.length * .1)], c[Math.floor(c.length / 2)]] : [0, 0]; }, many = {works: near1('works'), home: near1('home'), yard: near1('yard')};
  const rows = Object.fromEntries(kinds.map((k, i) => { const d = D[i], m = d.sum / d.cells; return [k, {km2: +(d.ground * step * step / 1e6).toFixed(1), built: Math.round(d.cells / d.ground * 100), mean: +m.toFixed(1), spread: +Math.sqrt(d.sq / d.cells - m * m).toFixed(1), towers: +(d.towers / (d.ground * step * step / 1e6)).toFixed(2)}]; })), around = near.sum / near.cells, pairs = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = rows[kinds[i]], b = rows[kinds[j]], r = ['mean', 'spread', 'towers'].map((k) => Math.max(a[k], b[k]) / Math.max(.05, Math.min(a[k], b[k]))); pairs.push([kinds[i] + '/' + kinds[j], +Math.max(...r).toFixed(2)]); }
  pairs.sort((a, b) => a[1] - b[1]);
  return {rows, around: +around.toFixed(1), c3: +(rows.centre.mean / around).toFixed(2), peak: Math.round(peak), c4: +(peak / around).toFixed(2), c5: pairs.slice(0, 4), spread, many};
}

Object.assign(around, {cityOf, VARIANTS, stock: {FOOT2, FIRST, LAND, BUSHES, HEAVY, MID, LIGHT, HIGH, EVEN, LOW, STORES, ONE: VARIANTS.one}});

export const GROWTH = {
  one: scene('one', 'Силуэт 1 · «Расколотый каскад»', '<p><b>Моё предложение.</b> Гора поднимается от порта ступенями на запад и расколота надвое дорогой кораблей. Груз сходит вниз по двум светлым спускам.</p><p><b>По другую сторону порта</b> деловой центр, рядом с Главным домом. Тёплая гора, холодный центр, порт между ними.</p>'),
  two: scene('two', 'Силуэт 2 · «Раскол» и «Каскад»', '<p><b>Две громады в разных местах.</b> «Раскол» на западе главный, «Каскад» на юге ниже.</p><p><b>Деловой центр</b> на севере, порт между всеми тремя.</p>'),
};
void VIEWS;
