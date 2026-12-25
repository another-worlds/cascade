// Three silhouettes of the city on the page of the samples (docs/design/city-update/silhouette.md).
// The rift, the port and its steps stay where the game has them; every other
// mass is taken away and models/make_sil.py's bodies stand instead. Nothing
// here is read by the game: these are samples to choose from.
import {buildMasses} from '../src/masses.mjs';
import {buildSteam} from '../src/lorville.mjs';

const R_P = 1_000_000, Y = 20, BANK = 24;
const drop = (x, z) => R_P + Y - Math.sqrt((R_P + Y) ** 2 - x * x - z * z);
const segDist = (a, b, x, z) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const rand = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** What a body stands on, in its own metres: [x0, z0, x1, z1]… */
export const FOOT = {
  a_lead: [[1900, -930, 3700, -640], [1600, -640, 3700, 640], [2000, 640, 3700, 920]],
  b_lead: [[0, 180, 3560, 760], [500, 760, 2800, 1130], [320, -830, 3870, -180], [1900, 900, 3700, 1180]],
  c_lead: [[-330, -330, 330, 330]], c_two: [[-230, -230, 230, 230]], c_three: [[-190, -190, 190, 190]],
  mid_store: [[-470, -230, 480, 230]], mid_homes: [[-430, -190, 430, 190]], mid_plant: [[-420, -240, 430, 240]], mid_office: [[-460, -170, 470, 170]], mid_stacks: [[-370, -110, 370, 110]],
  // The mountain (make_mount.py): two banks, two thresholds, the openings where ring 2 and line 3 go.
  mount: [[400, 170, 2440, 1010], [330, -830, 2440, -170], [-200, -390, 170, 390], [2550, -390, 2912, 390], [2430, -1000, 2560, 1000], [165, 380, 410, 900]],
  gate: [[-500, -700, 500, 700]], cascade: [[330, -350, 1500, 320]],
};
// The main rift runs from the port to the west, a little to the south; «Раскол» stands along it.
export const MAIN = {x: -1700, z: 141, yaw: Math.atan2(-750, -2100)};

// Rows of flues, the same in every variant; what smokes is in FLUES, in the body's metres (make_sil.py).
const STACKS = [[-4700, -500, .34], [-4300, 3100, .5], [900, 4300, -.2], [-4600, -4200, .2], [6300, -300, 1.3], [3000, -5200, -.7]].map(([x, z, t]) => ['mid_stacks', x, z, t, 1, 1]);
export const FLUES = {mid_stacks: [[-280, 430, 0], [-140, 560, 0], [0, 500, 0], [140, 610, 0], [280, 390, 0]], mid_plant: [[63, 640, -40], [144, 760, 20], [243, 560, -50], [320, 470, 30]]};

const VARIANTS = {
  // The mountain of 25.12: what is round it stands as in «Раскол»; its own bodies are put by look-mount.mjs.
  mount: {
    lead: [], base: [['mount', MAIN.x, MAIN.z, MAIN.yaw]], gate: .5, spans: (x) => x > 0,
    mids: [['mid_office', 610, -900, .1, 1, 1], ['mid_store', 760, 1130, -.28, 1, 1.2], ['mid_homes', -300, -1250, .4, 1, .9], ['mid_homes', -380, 1500, -.4, 1, .8], ['mid_plant', 1950, -2300, .7, 1.2, .9],
      ['mid_store', 2100, 2500, -.55, 1.3, 1.1], ['mid_homes', 3600, -900, 1.2, 1.1, .85], ['mid_plant', 3700, 1000, -1.0, 1.2, .8], ['mid_office', 200, -2700, -.3, 1.3, .95], ['mid_store', -6100, 300, .34, 1.3, 1.1], ['mid_plant', -900, 2900, .3, 1.2, .85], ['mid_office', -3000, -2500, .34, 1.4, 1]],
  },
  a: {
    lead: [['a_lead', 0, 0, 0, 1, .95]], gate: 0, spans: () => false,
    // [body, x, z, turn, scale, height]
    mids: [['mid_office', 610, -900, .1, 1, 1], ['mid_store', 760, 1130, -.28, 1, 1.2], ['mid_homes', -1050, -900, .4, 1.1, .95], ['mid_homes', -980, 1240, -.5, 1, .85], ['mid_plant', -2350, -640, .34, 1.2, .95],
      ['mid_store', -2500, 1700, .34, 1.2, 1.2], ['mid_homes', 900, -2400, .7, 1.1, .85], ['mid_plant', 1300, 2350, -.6, 1.2, .9], ['mid_office', -700, 2700, -.3, 1.3, 1], ['mid_store', 4700, -900, 1.57, 1.3, 1.1], ['mid_plant', 4900, 1500, 1.1, 1.2, .85], ['mid_office', -1500, -2600, .6, 1.3, .95]],
  },
  b: {
    lead: [['b_lead', MAIN.x, MAIN.z, MAIN.yaw, 1, .955]], gate: .5, spans: (x) => x > 0,
    mids: [['mid_office', 610, -900, .1, 1, 1], ['mid_store', 760, 1130, -.28, 1, 1.2], ['mid_homes', -500, -1150, .4, 1, .9], ['mid_homes', -480, 1500, -.4, 1, .8], ['mid_plant', 1950, -2300, .7, 1.2, .9],
      ['mid_store', 2100, 2500, -.55, 1.3, 1.1], ['mid_homes', 3600, -900, 1.2, 1.1, .85], ['mid_plant', 3700, 1000, -1.0, 1.2, .8], ['mid_office', 200, -2700, -.3, 1.3, .95], ['mid_store', -6100, 300, .34, 1.3, 1.1], ['mid_plant', -900, 2900, .3, 1.2, .85], ['mid_office', -3000, -2300, .34, 1.4, 1]],
  },
  c: {
    lead: [['c_lead', 2900, -1962, .1, 1, 1], ['c_two', 2080, -1298, 0, 1, .87], ['c_three', 3700, -2686, .2, 1, .9]], gate: .5, spans: (x) => x > 0 && Math.abs(x - 3226) > 50, plume: true,
    mids: [['mid_office', 610, -900, .1, 1, 1], ['mid_store', 760, 1130, -.28, 1, 1.2], ['mid_homes', -1050, -900, .4, 1.1, .95], ['mid_homes', -980, 1240, -.5, 1, .85], ['mid_plant', 3350, -900, .7, 1.2, .95],
      ['mid_store', 1500, -2300, -.62, 1.3, 1.2], ['mid_plant', 2100, 2500, -.6, 1.2, .9], ['mid_store', -2500, 1700, .34, 1.2, 1.2], ['mid_plant', 4600, -1700, -.7, 1.2, .8], ['mid_office', -2400, -1500, .34, 1.3, 1], ['mid_homes', 400, 2700, -.3, 1.1, .85], ['mid_office', 4100, 1100, 1.1, 1.3, .95]],
  },
};

/** The whole city of a variant: {file: 'city'|'sil', list}. */
export function cityOf(name, place) {
  const V = VARIANTS[name], old = place.decor.find((d) => d.kind === 'masses').list, keep = {}, sil = {}, blocks = [], rng = rand(name.charCodeAt(0) * 7919);
  const put = (n, x, z, yaw, s, sy) => { (sil[n] ??= []).push([x, Y - drop(x, z), z, yaw, s, sy, s]); };
  const rifts = place.river, bed = (x, z) => Math.min(...rifts.map((r) => { let d = 1e9; for (let i = 1; i < r.points.length; i++) d = Math.min(d, segDist(r.points[i - 1], r.points[i], x, z)); return d - r.width / 2; }));
  for (const [n, l] of Object.entries(old)) if (/^rift_|^strelka$|^cascade$/.test(n)) keep[n] = l;
  keep.span = old.span.filter(([x]) => V.spans(x)).map(([x, y, z, yaw, sx, sy, sz]) => [x, y, z, yaw, sx, sy * .8, sz]);
  blocks.push(...FOOT.cascade.map((f) => [f, 0, 0, 0, 1]), ...keep.span.map(([x, , z, yaw]) => [[-150, -150, 150, 150], x, z, yaw, 1]));
  if (V.gate) { keep.gate = old.gate.map(([x, y, z, yaw, sx, , sz]) => [x, y, z, yaw, sx, V.gate, sz]); for (const [x, , z, yaw] of keep.gate) blocks.push([FOOT.gate[0], x, z, yaw, 1]); }
  for (const [n, x, z, yaw, s, sy] of [...V.lead, ...V.mids, ...STACKS]) {
    put(n, x, z, yaw, s, sy);
    for (const f of FOOT[n]) blocks.push([f, x, z, yaw, s]);
    if (/^mid/.test(n)) for (const [a, b] of [[0, 1], [0, 3], [2, 1], [2, 3], [0, 0]]) { const f = FOOT[n][0], lx = f[a] * s, lz = f[b === 0 ? 1 : b] * s, c = Math.cos(yaw), q = Math.sin(yaw); if (bed(x + c * lx + q * lz, z - q * lx + c * lz) < BANK) { console.warn(`silhouette ${name}: ${n} at ${x},${z} stands in the rift`); break; } }
  }
  for (const [n, x, z, yaw] of V.base ?? []) for (const f of FOOT[n]) blocks.push([f, x, z, yaw, 1]);
  const inside = (x, z, m) => blocks.some(([f, bx, bz, yaw, s]) => { const dx = x - bx, dz = z - bz, c = Math.cos(yaw), q = Math.sin(yaw), lx = (c * dx - q * dz) / s, lz = (q * dx + c * dz) / s; return lx > f[0] + m && lx < f[2] - m && lz > f[1] + m && lz < f[3] - m; });
  // The carpet: cells of 75 m, the largest tile that fits is laid first, so no ground is left between them.
  // Its grain runs along the main rift; its edge is torn: it follows the rifts out and lets the plain in between them.
  const C = 75, N = 296, taken = new Uint8Array(N * N), T = MAIN.yaw, ct = Math.cos(T), st = Math.sin(T);
  const world = (i, j) => { const a = (i - N / 2) * C, b = (j - N / 2) * C; return [ct * a + st * b, -st * a + ct * b]; };
  const h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, z) => { const a = Math.floor(x), b = Math.floor(z), f = x - a, g = z - b, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(a, b) * (1 - u) + h2(a + 1, b) * u) * (1 - v) + (h2(a, b + 1) * (1 - u) + h2(a + 1, b + 1) * u) * v; };
  const EDGE = [44, 7];
  const edge = (x, z) => 7600 + 3900 * noise(x / 2600 + EDGE[0], z / 2600 + EDGE[1]) + 2600 * Math.exp(-Math.max(0, bed(x, z)) / 900);
  const rim = (x, z) => Math.min(11200, edge(x, z)) - Math.hypot(x, z);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, z] = world(i + .5, j + .5), r = Math.hypot(x, z);
    // The last three kilometres crumble: fewer, lower works out on the plain, no rim.
    if (rim(x, z) < 3400 * noise(x / 520 + 3, z / 520 + 5) ** 1.5 + 300 * h2(i >> 1, j >> 1) || (Math.abs(z) < 215 && x > -330 && x < 720) || (x > -330 && x < 0 && Math.abs(z) < 260) || bed(x, z) < BANK + 40 || inside(x, z, 30)) taken[j * N + i] = 1;
  }
  const leads = [...V.lead, ...V.base ?? []].map(([n, x, z, yaw]) => { const f = FOOT[n], cx = (Math.min(...f.map((q) => q[0])) + Math.max(...f.map((q) => q[2]))) / 2; return [x + Math.cos(yaw) * cx, z - Math.sin(yaw) * cx]; });
  for (const k of [16, 8, 4, 2, 1]) for (let j = 0; j + k <= N; j += k) for (let i = 0; i + k <= N; i += k) {
    const [x, z] = world(i + k / 2, j + k / 2), r = Math.hypot(x, z);
    if (k === 16 && (r < 5600 || bed(x, z) < 1500)) continue;
    let ok = true;
    for (let b = 0; b < k && ok; b++) for (let a = 0; a < k; a++) if (taken[(j + b) * N + i + a]) { ok = false; break; }
    if (!ok) continue;
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) taken[(j + b) * N + i + a] = 1;
    // Higher at the leader's foot and in ridges, flat at the edge; low by the port, so the flat and the pad keep their view.
    const near = Math.min(...leads.map(([a, b]) => Math.hypot(x - a, z - b))), hill = noise(x / 900 + 31, z / 900 + 7);
    // A works is squat: no tile is stretched into a tower, a tall one would read as a house of its own (Г-1).
    const wide = k * C / 600, h = Math.min(1.05 * wide + .12, r < 900 ? .24 + .14 * rng() : Math.max(.8, 2.1 - near / 3000) * (.5 + 1.6 * hill * hill + .35 * rng())) * Math.min(1, .3 + Math.max(0, rim(x, z)) / 4200);
    const fine = k >= 8 && (r < 2200 || x < 0 && r < 7600 && bed(x, z) < 500);
    const any = (l) => l[Math.floor(rng() * l.length)];
    const close = !fine && k <= 2 && (r < 1200 && bed(x, z) < 330 || x < 0 && r < 7600 && bed(x, z) < 130);
    put(fine ? `field_${any('ab')}` : k === 16 ? `field_big_${any('ab')}` : k === 8 ? any(['field_far_a', 'field_big_a']) : k === 4 ? 'field_far_b' : close ? `bit_near_${any('ab')}` : `bit_${any('ab')}`, x, z, T + Math.floor(rng() * 4) * (close ? Math.PI : Math.PI / 2), k * C / 600, h);
  }
  // Smoke: each flue that stands in the list; over the forges a trail some kilometres long, in steps down the wind.
  const plume = [];
  for (const [n, x, z, yaw, s, sy] of [...V.mids, ...STACKS]) for (const [lx, h, lz] of FLUES[n] ?? []) { const c = Math.cos(yaw), q = Math.sin(yaw), X = x + (c * lx + q * lz) * s, Z = z + (c * lz - q * lx) * s; for (const [d, r] of [[0, 32], [.7, 58], [1.7, 96]]) plume.push([X + 95 * d, Y - drop(x, z) + h * sy + 14 + 105 * d, Z + 40 * d, r, 1]); }
  if (V.plume) for (const [n, x, z, , , sy] of V.lead) { const q = n === 'c_lead' ? 1 : .6; for (let i = 0; i < 12; i++) plume.push([x + 60 * q * i ** 1.8, Y + {c_lead: 1985, c_two: 1080, c_three: 830}[n] * sy + 175 * q * i ** .8, z + 26 * q * i ** 1.6, (100 + 60 * i) * q, 1]); }
  return {keep, sil, plume};
}

export const VIEWS = [
  {name: 'подлёт с орбиты', eye: [-19000, 4200, 9000], to: [-200, 300, 0], fov: 38, fly: true},
  {name: 'с одиннадцати километров', eye: [-9800, 1300, 4900], to: [0, 620, -200], fov: 46, fly: true},
  {name: 'вдоль раскола к порту', eye: [-7600, 420, 2330], to: [-1500, 560, 60], fov: 58, fly: true},
  {name: 'с востока', eye: [9200, 1500, 5200], to: [600, 560, -200], fov: 46, fly: true},
  {name: 'с севера, против солнца', eye: [-600, 900, -8200], to: [200, 620, 0], fov: 54, fly: true},
  {name: 'над портом, на запад', eye: [380, 190, 60], to: [-1500, 420, 40], fov: 72, fly: true},
  {name: 'над портом, на восток', eye: [-560, 150, 30], to: [1900, 520, 0], fov: 72, fly: true},
  {name: 'с площадки порта', eye: [-150, 21.7, 8], to: [-1100, 330, 60], fov: 78, fly: true},
  {name: 'от окна квартиры', eye: [58, 141.65, -106], to: [-1300, 330, -260], fov: 75, fly: true},
  {name: 'с юга, вплотную', eye: [-3300, 260, 2600], to: [-2300, 900, 200], fov: 74, fly: true},
];

function scene(name, title, text, lead = []) {
  return {
    name: title, text, city: true, views: [...VIEWS.slice(0, 9), ...(lead.length ? lead : [VIEWS[9]])],
    build(group, {city, off, place}) {
      if (name) {
        for (const c of city.group.children) if (/^masses:|^city:steam|^city:gate-name|nav-?lights/.test(c.name)) off.add(c);
        const {keep, sil, plume} = cityOf(name, place);
        for (const [file, list] of [['city', keep], ['sil', sil]]) buildMasses({file, list}, group, {curved: true, depth: true, sector: 3800});
        if (plume.length) buildSteam(plume, group);
      }
      return {floors: () => [], update() {}, see() {}};
    },
  };
}

export const SILHOUETTES = {
  cleft: scene('b', 'Силуэт Б · «Раскол»', '<p><b>Главное.</b> Гора, расколотая надвое. Половины стоят по берегам раскола, корабли летят в щель к порту.</p><p><b>Работа.</b> Раскол это главная дорога кораблей, к ней жмутся ворота, склады и жильё.</p>'),
  cascade: scene('a', 'Силуэт А · «Каскад»', '<p><b>Главное.</b> Гора из уступов: от порта поднимается к мегадоку, сзади обрыв.</p><p><b>Работа.</b> Корабли садятся наверху, груз сходит вниз по уступам к порту.</p>', [{name: 'с юга, вплотную', eye: [3250, 260, 2050], to: [2500, 900, 200], fov: 74, fly: true}]),
  forges: scene('c', 'Силуэт В · «Горны»', '<p><b>Главное.</b> Трубы-радиаторы встают из раскола.</p><p><b>Работа.</b> На дне раскола плавят руду, жар уходит вверх.</p>', [{name: 'над северным рукавом, вплотную', eye: [1330, 210, -800], to: [2700, 900, -1800], fov: 74, fly: true}]),
  today: scene(null, 'Город как сейчас', '<p>Для сравнения: город, каким он стоит в игре.</p>'),
};
