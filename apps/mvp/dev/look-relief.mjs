// The ground of the city as the network of schemes has it (docs/design/city-update/net.md, sheets 7 and 4):
// steps beside the rift, a border ridge in the north, a bank of slag behind the homes in the west.
// The numbers are baked in net-data.json; here they only get a rough edge. Samples only: the game does not read it.
import * as THREE from 'three';
import {massKit} from '../src/masses.mjs';
import D from './net-data.json';

const R = 1_000_020;
export const drop = (x, z) => R - Math.sqrt(R * R - x * x - z * z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
export const segDist = (a, b, x, z) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export const noise = (x, z) => { const a = Math.floor(x), b = Math.floor(z), u = ease(x - a), v = ease(z - b); return (h2(a, b) * (1 - u) + h2(a + 1, b) * u) * (1 - v) + (h2(a, b + 1) * (1 - u) + h2(a + 1, b + 1) * u) * v; };
/** Sharp crests: 1 on a crest, 0 in a gully. */
const crest = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);

/** Metres to the edge of the rift. */
export const rift = (x, z) => { let d = 1e9; for (const [half, P] of D.rift) for (let i = 1; i < P.length; i++) d = Math.min(d, segDist(P[i - 1], P[i], x, z) - half); return d; };
const armZ = (P, x) => { const Q = P[0][0] > P.at(-1)[0] ? [...P].reverse() : P; if (x <= Q[0][0]) return Q[0][1]; for (let i = 1; i < Q.length; i++) if (x <= Q[i][0]) return Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * (x - Q[i - 1][0]) / (Q[i][0] - Q[i - 1][0]); const a = Q.at(-2), b = Q.at(-1); return b[1] + (b[1] - a[1]) / (b[0] - a[0]) * (x - b[0]); };
const [NE, SE, WEST] = D.rift.map((r) => r[1]);
export const zone = (x, z) => (x < -246 ? (z < armZ(WEST, x) ? 'north' : 'south') : z < armZ(NE, x) ? 'north' : z > armZ(SE, x) ? 'south' : 'wedge');

const F = D.relief, wob = (x, z, k) => Math.sin(x / F.wave + k * 2.1) * Math.cos(z / F.wave * .8 - k) * F.bend;
/** A scarp is two cliffs and a ledge between them, not a wave. */
const cliff = (t) => (t < .4 ? .55 * ease(t / .4) : t < .6 ? .55 : .55 + .45 * ease((t - .6) / .4));
/** Height of the ground over the port's deck, metres. */
export function ground(x, z) {
  const s = zone(x, z), d = rift(x, z), r = Math.hypot(x, z);
  if (d < 500) return 0;
  const rough = d + 210 * (noise(x / 430 + 5, z / 430) - .5) + 90 * (crest(x / 150, z / 150 + 3) - .5);
  let h = 0;
  F.steps.forEach((q, k) => {
    if (q.only && q.only !== s) return;
    const e = q.at * (s === 'wedge' ? 1.35 : 1) + wob(x, z, k), t = clamp((rough - e) / (q.wide * (q.only ? 1.5 : .62)));
    h += q.rise * F.side[s] * (q.only ? ease(t) * (.8 + .5 * noise(x / 2300 + 9, z / 2300)) : cliff(t));
    // The border ridge: gullies down its face, a torn top.
    if (q.only && t > 0) h += ease(t) * (420 * (crest(x / 1500 + 1, z / 1500) - .55) + 230 * (crest(x / 620 + 7, z / 620) - .5) + 90 * (crest(x / 230, z / 230) - .5));
  });
  // Beyond the city the steps go down into the land.
  const far = clamp((r - 11200 + 1600 * (noise(x / 1900, z / 1900 + 5) - .5)) / (s === 'north' ? 6500 : 3600));
  return Math.max(0, h * (1 - ease(far)));
}

// ---- the bank of slag: a line behind the homes, its height over the ground, its benches
const W = D.wall, HALF = W.top / 2 + W.high * W.slope;
const smooth = (P) => { const out = []; for (let i = 0; i + 1 < P.length; i++) { const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 45); for (let k = 0; k < n; k++) { const t = k / n, f = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([f(0), f(1)]); } } out.push(P.at(-1)); return out; };
export const WALLS = W.of.map(smooth);
/** Metres to the middle line of the bank. */
export const wallAt = (x, z) => { let d = 1e9; for (const P of W.of) for (let i = 1; i < P.length; i++) d = Math.min(d, segDist(P[i - 1], P[i], x, z)); return d; };

const geometry = (pos, mat, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 1)); g.setIndex(idx); return g; };
function mesh(name, g, group) { const m = new THREE.InstancedMesh(g, massKit.material(true), 1); m.setMatrixAt(0, new THREE.Matrix4()); m.computeBoundingSphere(); m.name = name; m.userData.noCast = true; group.add(m); return m; }

/** The relief as one mesh: big flat plates where the ground is level, 20 to 40 m facets where it is a cliff. */
export function buildRelief(group) {
  const {id, colour} = massKit;
  colour('m_rock', 0x443f39, .95, 0); colour('m_slag', 0x36322e, .95, 0);
  const pos = [], mat = [], idx = [], S = 160, N = 220, rock = id('m_rock'), o0 = -N / 2 * S, H = new Float32Array((N + 1) ** 2);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = ground(o0 + i * S, o0 + j * S);
  let fine = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = o0 + i * S, z = o0 + j * S, c = [H[j * (N + 1) + i], H[j * (N + 1) + i + 1], H[(j + 1) * (N + 1) + i], H[(j + 1) * (N + 1) + i + 1], ground(x + S / 2, z + S / 2)], lo = Math.min(...c), hi = Math.max(...c);
    // Under the port and over the rift there is no land of ours; elsewhere it lies just over the planet's.
    const r = Math.hypot(x + S / 2, z + S / 2); if (r > 16500 || (hi <= 0 && (r < 760 || rift(x + S / 2, z + S / 2) < -S * .75))) continue;
    const edge = hi <= 0 && rift(x + S / 2, z + S / 2) < S * .75 + 24, k = edge ? 3 : hi - lo < 1.5 ? 1 : r > 6200 || hi > 480 ? 2 : r > 4200 ? 3 : 4, base = pos.length / 3;
    if (k > 1) fine += k * k * 2;
    for (let b = 0; b <= k; b++) for (let a = 0; a <= k; a++) { const X = x + S * a / k, Z = z + S * b / k, h = ground(X, Z); pos.push(X, 20 - drop(X, Z) + (h > 0 ? h : hi > 0 && hi - lo >= 1.5 ? -.4 : .25), Z); mat.push(rock); }
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { if (edge && rift(x + S * (a + .5) / k, z + S * (b + .5) / k) < 40) continue; const p = base + b * (k + 1) + a; idx.push(p, p + k + 1, p + 1, p + 1, p + k + 1, p + k + 2); }
  }
  mesh('mass:relief', geometry(pos, mat, idx), group);

  // The bank: benches of 35 m with a road on each, ends poured out round.
  const P = [[-1, 0]], STEPS = [.24, .58, .80, 1], B = 4, slag = id('m_slag'), lamp = id('m_lamp'), wp = [], wm = [], wi = [];
  for (let b = 0; b < B; b++) { const y1 = STEPS[b], run = HALF - W.top / 2, at = (y) => -(W.top / 2 + run * (1 - y)); P.push([at(y1 - .04) - 9, y1], [at(y1) + 7, y1]); }
  const prof = [[-HALF, -.05], ...P.slice(1).map(([a, y]) => [a, y]), ...P.slice(1).map(([a, y]) => [-a, y]).reverse(), [HALF, -.05]];
  for (const L of WALLS) {
    const base = wp.length / 3, n = L.length;
    L.forEach(([x, z], i) => {
      const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, end = Math.min(i, n - 1 - i) * 45, k = ease(clamp(end / 420 + .04)) * (.74 + .42 * noise(i / 11, 5)), g = ground(x, z);
      prof.forEach(([u, y], q) => { const v = u * (.35 + .65 * k) * (1 + (y < 1 ? .22 : .05) * (noise(i / 3, q * 3.1) - .5)), X = x + nx * v, Z = z + nz * v, top = y * W.high * k * (1 + .16 * (noise(i / 9 + 4, 1) - .5)) - (y > 0 && y < 1 ? 13 * crest(i / 2.3 + q * .7, q * 1.7) : 0); wp.push(X, 20 - drop(X, Z) + (y < 0 ? Math.min(ground(X, Z), g) - 25 : g + top), Z); wm.push(slag); });
    });
    const m = prof.length;
    for (let i = 0; i + 1 < n; i++) for (let q = 0; q + 1 < m; q++) { const p = base + i * m + q; wi.push(p, p + 1, p + m, p + 1, p + m + 1, p + m); }
    // Lamps along the road on the top and on one bench: the dark bank has a thread of light, and a man's size.
    L.forEach(([x, z], i) => { if (i % 2 || i < 6 || i > n - 7) return; const a = L[i - 1], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const [u, y] of [[-W.top / 2 + 4, 1], [HALF * .56, .5]]) { const X = x + nx * u, Z = z + nz * u, Y = 20 - drop(X, Z) + ground(x, z) + y * W.high + 9, o = wp.length / 3; for (const [p, q, r] of [[-1.6, -1, 0], [1.6, -1, 0], [0, -1, 1.6], [0, 1, 0]]) { wp.push(X + p, Y + q, Z + r); wm.push(lamp); } wi.push(o, o + 1, o + 3, o + 1, o + 2, o + 3, o + 2, o, o + 3); } });
  }
  mesh('mass:bank', geometry(wp, wm, wi), group);
  return {fine, all: idx.length / 3, bank: wi.length / 3};
}

/** The ways of the rings and of the local lines over the land: a slim beam on legs, a thread of light. lines: [[x, z]…]… */
export function buildWays(lines, group, skip = () => false) {
  const {id} = massKit, pos = [], mat = [], idx = [], STEP = 90, body = id('m_pale'), leg = id('m_hull'), lamp = id('m_lamp');
  const bar = (a, b, w, h, m) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2, o = pos.length / 3; for (const p of [a, b]) for (const [s, u] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(p[0] + s * nx, p[1] + u * h, p[2] + s * nz); mat.push(m); } for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(o + i, o + 4 + i, o + j, o + j, o + 4 + i, o + 4 + j); } };
  let km = 0;
  for (const P of lines) {
    const at = []; P.slice(1).forEach((b, i) => { const a = P[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); for (let k = 0; k < n; k++) at.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); at.push(P.at(-1));
    // The beam climbs slowly: the mean of the land for half a kilometre both ways, never lower than a house over it.
    const g = at.map(([x, z]) => ground(x, z)), high = g.map((_, i) => { let s = 0, n = 0; for (let k = -6; k <= 6; k++) if (g[i + k] !== undefined) { s += g[i + k]; n++; } return Math.max(s / n + 44, g[i] + 20); });
    for (let i = 0; i + 1 < at.length; i++) {
      const [x, z] = at[i], [X, Z] = at[i + 1]; if (skip((x + X) / 2, (z + Z) / 2)) continue; km += STEP / 1000;
      const a = [x, 20 - drop(x, z) + high[i], z], b = [X, 20 - drop(X, Z) + high[i + 1], Z]; bar(a, b, 9, 4.5, body); bar([a[0], a[1] + 4.6, a[2]], [b[0], b[1] + 4.6, b[2]], 1.6, .9, lamp);
      if (rift(x, z) > 6) { const o = pos.length / 3, d = high[i] - g[i] + 4; for (const y of [-d, 0]) for (const [p, q] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) { pos.push(x + p * (y ? 1.3 : 1), a[1] + y, z + q * (y ? 1.3 : 1)); mat.push(leg); } for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; idx.push(o + k, o + 4 + k, o + j, o + j, o + 4 + k, o + 4 + j); } }
    }
  }
  mesh('mass:ways', geometry(pos, mat, idx), group);
  return Math.round(km);
}
