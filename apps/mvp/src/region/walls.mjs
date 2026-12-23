// What makes a room lived in: on the free runs of its walls boards with
// papers, cabinets, first aid, posters, clocks, grilles; a duct and a cable
// tray under the ceiling; in a hall pipes along the walls, numbers of the
// bays, painted ways on the floor. All of it is chosen by a seed from the
// room's place, stands off doors, windows, kiosks and tall furniture, and is
// thin enough to need no colliders.
import {register, OWN, PAT, cuts, lerp, clamp, rng, mix, runs} from './pieces.mjs';

const SIDES = [['N', 2, -1], ['S', 2, 1], ['W', 0, -1], ['E', 0, 1]];
const POSTERS = [
  ['ПРОВЕРЬ', 'ШЛЕМ', 'ДО ШЛЮЗА, А НЕ ПОСЛЕ', 0xd8542a], ['ВОЗДУХ', 'ОБЩИЙ', 'закрой за собой дверь', 0x2f7f9c], ['СМЕНА', 'ПО РОСТУ', 'не можешь — позови', 0x3f7a4e],
  ['РУКИ', 'ЦЕЛЫ?', 'выключи, потом чини', 0xb8862a], ['КУПОЛ', 'ДЕРЖИТСЯ', 'НА НАС', 0x4a5a78], ['ДОРОГА', 'ДО ДОМА', 'фары, уголь, рация', 0x6a4a78],
];
const INFO = [
  ['ПРАВИЛА СМЕНЫ', 'Шлем держи на поясе', 'Инструмент клади на место', 'Видишь течь — зови старшего', 'Чужой пост не трогай'],
  ['ЕСЛИ ЗАВЫЛА СИРЕНА', 'Надень шлем', 'Иди к двери с зелёным огнём', 'В шлюзе не беги', 'Отметься у старшего'],
  ['ДОРОГИ РАЙОНА', 'Главный тракт — Купол, Горн, Тишина', 'Северный проезд — Мехцех, Кордон', 'Ледовая дорога — Ледник, Семь ветров', 'Фары включай и днём'],
];
const PAPER = [0xf0efe8, 0xf4e6a6, 0xcfe3ee, 0xf0efe8, 0xd9ecc8];

/** Things for a wall: how wide, and how they are drawn: bx(u0, v0, d0, u1, v1, d1, o) from the thing's middle, up from the floor, out of the wall; say(text, u, v, o). */
const THINGS = {
  board: {w: 1.7, n: 1, draw({K, T, R, bx}) {
    K.set({c: T.trim, r: 0.5, m: 0.2}); bx(-0.8, 1.1, 0, 0.8, 2.05, 0.03, {bevel: 0.01}); K.set({c: mix(T.accent, 0x4a5056, 0.72), r: 0.95}); bx(-0.76, 1.14, 0.03, 0.76, 2.01, 0.034);
    for (let i = 0; i < 9; i++) { const u = -0.62 + (i % 5) * 0.31 + (R() - 0.5) * 0.05, v = i < 5 ? 1.68 : 1.28, w = 0.09 + R() * 0.035, h = 0.13 + R() * 0.03; if (R() < 0.18) continue; K.set({c: PAPER[Math.floor(R() * PAPER.length)], r: 0.9}); bx(u - w, v - h / 2, 0.034, u + w, v + h, 0.038); K.set({c: 0x5b6268, r: 0.9}); for (let j = 0; j < 4; j++) bx(u - w * 0.78, v + h * 0.62 - j * 0.042, 0.038, u + w * (0.2 + R() * 0.55), v + h * 0.62 - j * 0.042 + 0.012, 0.0385); K.set({c: 0xd8341f, r: 0.4}); bx(u - 0.01, v + h - 0.035, 0.038, u + 0.01, v + h - 0.015, 0.046); }
  }},
  cabinet: {w: 1.0, n: 2, deep: true, draw({K, T, bx, say, R}) {
    K.set({c: T.shell, r: 0.45, m: 0.2}); bx(-0.42, 0.75, 0, 0.42, 1.95, 0.17, {bevel: 0.015}); K.set({c: T.shell2, r: 0.45, m: 0.3}); bx(-0.38, 0.79, 0.17, -0.01, 1.91, 0.182, {bevel: 0.006}); bx(0.01, 0.79, 0.17, 0.38, 1.91, 0.182, {bevel: 0.006});
    K.set({c: T.trim, r: 0.6, p: PAT.louvre}); bx(-0.33, 0.86, 0.182, -0.06, 1.08, 0.186); bx(0.06, 0.86, 0.182, 0.33, 1.08, 0.186); K.set({c: T.steel, r: 0.3, m: 0.8}); bx(-0.05, 1.3, 0.182, -0.03, 1.5, 0.205); bx(0.03, 1.3, 0.182, 0.05, 1.5, 0.205);
    [0x5dffa0, 0x5dffa0, 0xffb03a].forEach((c, i) => { K.set({c, g: 2.6}); bx(0.12 + i * 0.075, 1.72, 0.182, 0.15 + i * 0.075, 1.75, 0.19); }); say(`ЩС-${1 + Math.floor(R() * 9)}`, -0.2, 1.74, {h: 0.1, d: 0.184, color: '#20262b', glow: 0});
    K.set({c: T.steel, r: 0.4, m: 0.6}); for (const u of [-0.25, -0.12]) bx(u - 0.02, 1.95, 0.05, u + 0.02, 9, 0.09);
  }},
  aid: {w: 0.6, n: 1, draw({K, bx}) {
    K.set({c: 0xeef1f0, r: 0.4}); bx(-0.2, 1.35, 0, 0.2, 1.8, 0.13, {bevel: 0.02}); K.set({c: 0x2f9a58, r: 0.5}); bx(-0.035, 1.46, 0.13, 0.035, 1.69, 0.134); bx(-0.115, 1.54, 0.13, 0.115, 1.61, 0.1345);
  }},
  fire: {w: 0.7, n: 1, draw({K, T, bx, at, say}) {
    K.set({c: T.trim, r: 0.5}); bx(-0.17, 0.55, 0, 0.17, 1.2, 0.02); K.set({c: 0xc2281a, r: 0.35, m: 0.1}); K.cyl(at(0, 0.62, 0.11), at(0, 1.02, 0.11), 0.085, 0.085, 16); K.ball(at(0, 1.02, 0.11), 0.085, 16, 6, {t1: Math.PI / 2}); K.set({c: 0x15181b, r: 0.6}); K.cyl(at(0, 1.08, 0.11), at(0, 1.17, 0.11), 0.03, 0.02, 10); K.tube([at(0.02, 1.13, 0.11), at(0.12, 1.08, 0.12), at(0.12, 0.8, 0.12)], 0.013, 6);
    K.set({c: 0xc2281a, r: 0.5}); bx(-0.3, 1.4, 0, 0.3, 1.8, 0.008); K.set({c: 0xffffff, r: 0.5, g: 0.3}); bx(-0.045, 1.55, 0.008, 0.035, 1.7, 0.011); bx(-0.022, 1.7, 0.008, 0.012, 1.725, 0.011); bx(-0.03, 1.725, 0.008, 0.075, 1.74, 0.011); bx(0.06, 1.63, 0.008, 0.075, 1.725, 0.011); say('ОГНЕТУШИТЕЛЬ', 0, 1.465, {h: 0.075, w: 0.54, d: 0.012, glow: 0.6});
  }},
  poster: {w: 1.1, n: 2, draw({K, T, bx, say, R, taken}) {
    let i = Math.floor(R() * POSTERS.length); while (taken.has(i) && taken.size < POSTERS.length) i = (i + 1) % POSTERS.length; taken.add(i);
    const [a, b, c, col] = POSTERS[i]; K.set({c: T.trim, r: 0.5}); bx(-0.46, 0.98, 0, 0.46, 2.18, 0.018); K.set({c: col, r: 0.75}); bx(-0.44, 1.0, 0.018, 0.44, 2.16, 0.021); K.set({c: mix(col, 0xffffff, 0.82), r: 0.75}); bx(-0.44, 1.0, 0.021, 0.44, 1.3, 0.023);
    K.set({c: mix(col, 0xffffff, 0.35), r: 0.75}); K.cyl([0, 0, 0].map((_, k) => bx.at(0, 1.92, 0.021)[k]), bx.at(0, 1.92, 0.0235), 0.15, 0.15, 28);
    say(a, 0, 1.63, {h: 0.2, w: 0.78, d: 0.022, glow: 0.25}); say(b, 0, 1.44, {h: 0.2, w: 0.78, d: 0.022, glow: 0.25}); say(c, 0, 1.15, {h: 0.085, w: 0.8, d: 0.024, color: '#23292e', glow: 0});
  }},
  info: {w: 1.8, n: 1, draw({K, T, bx, R, say}) {
    const [title, ...rows] = INFO[Math.floor(R() * INFO.length)];
    K.set({c: T.trim, r: 0.4, m: 0.3}); bx(-0.82, 1.2, 0, 0.82, 2.2, 0.06, {bevel: 0.015}); K.set({c: 0x123247, r: 0.25, g: 0.5}); bx(-0.78, 1.24, 0.06, 0.78, 1.99, 0.063); K.set({c: T.accent, g: 0.7}); bx(-0.78, 2.0, 0.06, 0.78, 2.16, 0.063);
    say(title, 0, 2.08, {h: 0.11, w: 1.45, d: 0.066, color: '#ffffff', glow: 1.1}); rows.forEach((s, i) => say(s, 0, 1.88 - i * 0.175, {h: 0.095, w: 1.46, d: 0.066, color: '#d9f1ff', glow: 1.1}));
  }},
  clock: {w: 0.7, n: 1, high: true, draw({K, T, at}) {
    K.set({c: T.trim, r: 0.4, m: 0.3}); K.cyl(at(0, 2.3, 0), at(0, 2.3, 0.05), 0.19, 0.19, 30); K.set({c: 0xf2f3f0, r: 0.5, g: 0.35}); K.cyl(at(0, 2.3, 0.05), at(0, 2.3, 0.053), 0.165, 0.165, 30); K.set({c: 0x15181b, r: 0.5}); K.cyl(at(0, 2.3, 0.057), at(0.06, 2.38, 0.057), 0.009, 0.006, 4); K.cyl(at(0, 2.3, 0.057), at(-0.04, 2.17, 0.057), 0.007, 0.005, 4);
  }},
  grille: {w: 1.2, n: 3, high: true, draw({K, T, bx, h}) {
    const y = Math.min(h - 0.75, 2.9); K.set({c: T.shell2, r: 0.45, m: 0.3}); bx(-0.5, y, 0, 0.5, y + 0.42, 0.03, {bevel: 0.01}); K.set({c: T.trim, r: 0.6, p: PAT.louvre}); bx(-0.45, y + 0.05, 0.03, 0.45, y + 0.37, 0.034);
  }},
  riser: {w: 0.7, n: 1, draw({K, T, at, h}) {
    [[-0.14, 0.055, T.accent2 ?? 0x2f7f9c], [0.1, 0.075, T.steel]].forEach(([u, r, c]) => { K.set({c, r: 0.4, m: 0.4}); K.cyl(at(u, 0, 0.12), at(u, h, 0.12), r, r, 12, {caps: ''}); K.set({c: T.trim, r: 0.5, m: 0.4}); for (const v of [0.5, h * 0.5, h - 0.4]) K.cyl(at(u, v, 0.12), at(u, v + 0.05, 0.12), r + 0.02, r + 0.02, 12); });
    K.set({c: 0xc2281a, r: 0.4}); const c = at(-0.14, 1.25, 0.24); K.cyl(at(-0.14, 1.25, 0.12), c, 0.015, 0.015, 6); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283; K.cyl(at(-0.14 + Math.cos(a) * 0.09, 1.25 + Math.sin(a) * 0.09, 0.24), at(-0.14 + Math.cos(b) * 0.09, 1.25 + Math.sin(b) * 0.09, 0.24), 0.011, 0.011, 5, {caps: ''}); }
  }},
};
const DECK = ['board', 'poster', 'info', 'aid', 'cabinet', 'fire', 'grille', 'clock', 'poster', 'riser', 'cabinet', 'grille'];

/** The parts of a wall where something may hang: no opening, kiosk or tall thing within `m`. */
function free(B, r, ax, s, c, from = 1.0) {
  const u = ax === 0 ? 2 : 0, y = r.min[1], blocks = B.holesOn(ax, s, c, r, {inside: true}).map((h) => [h.u0 - 0.3, h.u1 + 0.3]);
  for (const q of B.P.solids ?? []) {
    if (q.of || q.max[1] < y + from || q.min[1] > y + 2.4 || Math.max(q.min[0], r.min[0]) > Math.min(q.max[0], r.max[0]) + 0.05 || Math.max(q.min[2], r.min[2]) > Math.min(q.max[2], r.max[2]) + 0.05) continue;
    if (s > 0 ? q.max[ax] > c - 0.9 : q.min[ax] < c + 0.9) blocks.push([q.min[u] - 0.12, q.max[u] + 0.12]);
  }
  for (const s0 of B.P.spots ?? []) if (['shelf', 'bench', 'stand', 'tap', 'locker'].includes(s0.kind) && Math.abs(s0.pos[1] - y) < 2 && Math.abs(s0.pos[ax] - c) < 1.0 && s0.pos[u] > r.min[u] - 0.1 && s0.pos[u] < r.max[u] + 0.1) { const w = s0.size ? Math.max(...s0.size) / 2 : 0.4; blocks.push([s0.pos[u] - w - 0.1, s0.pos[u] + w + 0.1]); }
  for (const t of B.P.terminals ?? []) if (Math.abs((t.floor ?? 0) - y) < 1 && Math.abs(t.pos[ax] - c) < 1.1) blocks.push([t.pos[u] - 0.95, t.pos[u] + 0.95]);
  return runs(r.min[u] + 0.25, r.max[u] - 0.25, blocks);
}

function low(B, r) {
  const {K} = B, T = {...B.T, ...(r.style.colors ?? {})}, h = r.max[1] - r.min[1], R = rng(Math.round(r.min[0] * 71 + r.min[2] * 37 + r.min[1] * 11 + 9)), left = Object.fromEntries(Object.entries(THINGS).map(([k, t]) => [k, t.n])), taken = new Set();
  const area = (r.max[0] - r.min[0]) * (r.max[2] - r.min[2]); let deck = Math.floor(R() * 3), sum = 0; const most = clamp(area / 9, 3, 11);
  K.in(r.light, 'in');
  for (const [, ax, s] of SIDES) {
    const u = ax === 0 ? 2 : 0, c = s > 0 ? r.max[ax] : r.min[ax], n = [0, 0, 0]; n[ax] = -s;
    for (const [a, b] of free(B, r, ax, s, c)) {
      let m = a + 0.25 + R() * 0.5;
      while (m < b && sum < most) {
        let name = null; for (let i = 0; i < DECK.length && !name; i++) { const k = DECK[(deck + i) % DECK.length]; if (left[k] > 0 && THINGS[k].w <= b - m) { name = k; deck += i + 1; } }
        if (!name) break;
        const t = THINGS[name], mid = m + t.w / 2, y = r.min[1], sign = ax === 2 ? -s : s; // the thing's right along the wall
        const at = (p, v, d) => { const q = [0, y + v, 0]; q[u] = mid + p * sign; q[ax] = c - s * d; return q; };
        const bx = (p0, v0, d0, p1, v1, d1, o) => { const e = at(p0, v0, d0), f = at(p1, Math.min(v1, h), d1); K.box(e.map((q, i) => Math.min(q, f[i])), e.map((q, i) => Math.max(q, f[i])), {faces: 'NSEWTB', ...o}); }; bx.at = at;
        const say = (text, p, v, {d = 0.03, ...o} = {}) => K.word(text, {pos: at(p, v, d - 0.01), facing: n, h: 0.12, ...o});
        left[name]--; sum++; t.draw({K, T, R, bx, at, say, h, taken}); m += t.w + 0.5 + R() * 1.6;
      }
    }
  }
  // Under the ceiling: a duct with grilles along one wall, a tray with cables along the other.
  if (h < 2.9 || area < 18) return;
  const lx = r.max[0] - r.min[0] > r.max[2] - r.min[2], a = (lx ? r.min[0] : r.min[2]) + 0.02, e = (lx ? r.max[0] : r.max[2]) - 0.02, w0 = lx ? r.min[2] : r.min[0], w1 = lx ? r.max[2] : r.max[0], y = r.max[1];
  const p = (m, v, q) => (lx ? [m, v, q] : [q, v, m]);
  K.set({c: T.steel, r: 0.4, m: 0.5}).cyl(p(a, y - 0.27, w0 + 0.42), p(e, y - 0.27, w0 + 0.42), 0.17, 0.17, 18, {caps: '', rings: Math.max(2, Math.round((e - a) / 1.5))});
  for (let m = a + 1.4; m < e - 0.6; m += 2.8) { K.set({c: T.shell2, r: 0.4, m: 0.5}).cyl(p(m, y - 0.27, w0 + 0.42), p(m + 0.06, y - 0.27, w0 + 0.42), 0.185, 0.185, 18); K.set({c: T.trim, r: 0.6, p: PAT.louvre}); const f = p(m + 0.5, y - 0.45, w0 + 0.34), g = p(m + 1.0, y - 0.43, w0 + 0.5); K.box(f.map((q, i) => Math.min(q, g[i])), f.map((q, i) => Math.max(q, g[i])), {faces: 'NSEWB'}); K.set({c: T.trim, r: 0.5}); const f2 = p(m, y - 0.12, w0 + 0.405), g2 = p(m + 0.03, y, w0 + 0.435); K.box(f2.map((q, i) => Math.min(q, g2[i])), f2.map((q, i) => Math.max(q, g2[i]))); }
  K.set({c: T.shell2, r: 0.5, m: 0.4}); for (const q of [w1 - 0.52, w1 - 0.24]) { const f = p(a, y - 0.3, q), g = p(e, y - 0.22, q + 0.02); K.box(f, g, {faces: 'NSEWTB', step: 3}); } for (let m = a + 0.3; m < e; m += 0.6) { const f = p(m, y - 0.3, w1 - 0.5), g = p(m + 0.03, y - 0.28, w1 - 0.24); K.box(f.map((q, i) => Math.min(q, g[i])), f.map((q, i) => Math.max(q, g[i])), {faces: 'NSEWB'}); }
  [[T.accent, 0.018], [0x15181b, 0.024], [0x2f5f86, 0.016]].forEach(([c, q], i) => K.set({c, r: 0.6}).cyl(p(a, y - 0.255, w1 - 0.45 + i * 0.07), p(e, y - 0.255, w1 - 0.45 + i * 0.07), q, q, 7, {caps: ''}));
}

function tall(B, r) {
  const {K, T} = B, y = r.min[1];
  K.in(r.light, 'in');
  // Pipes and a tray along the walls over the heads, cut at the openings.
  for (const [, ax, s] of SIDES) {
    const u = ax === 0 ? 2 : 0, c = s > 0 ? r.max[ax] : r.min[ax], at = (m, v, d) => { const q = [0, y + v, 0]; q[u] = m; q[ax] = c - s * d; return q; };
    const cut = (v0, v1) => runs(r.min[u] + 0.1, r.max[u] - 0.1, B.holesOn(ax, s, c, r, {inside: true}).filter((h) => h.v0 < y + v1 + 0.2 && h.v1 > y + v0 - 0.2).map((h) => [h.u0 - 0.5, h.u1 + 0.5]));
    // None where the slides of the docks come through.
    if (!(B.P.decor ?? []).some((d) => d.kind === 'slide' && ax === 2 && Math.abs(d.z[0] - c) < 0.6)) [[4.35, 0.13, T.accent2 ?? 0x2f7f9c], [4.72, 0.085, T.steel]].forEach(([v, q, col]) => { for (const [a, b] of cut(v - q, v + q)) if (b - a > 3) { K.set({c: col, r: 0.4, m: 0.4}).cyl(at(a, v, 0.52), at(b, v, 0.52), q, q, 12, {rings: Math.max(2, Math.round((b - a) / 4))}); K.set({c: T.trim, r: 0.5, m: 0.4}); for (let m = a + 1; m < b; m += 4.3) { const e = at(m - 0.03, v - q - 0.06, 0), f = at(m + 0.03, v - q, 0.68); K.box(e.map((w, i) => Math.min(w, f[i])), e.map((w, i) => Math.max(w, f[i])), {faces: 'NSEWTB'}); } } });
    // The numbers of the bays.
    const L = r.max[u] - r.min[u], n = Math.max(1, Math.round(L / 8.6)), g = [0, 0, 0]; g[ax] = -s;
    for (let i = 1; i < n; i++) { const m = r.min[u] + L * i / n; if (!cut(2.3, 2.9).some(([a, b]) => m > a && m < b)) continue; const e = at(m - 0.24, 2.35, 0.36), f = at(m + 0.24, 2.83, 0.385); K.set({c: T.trim, r: 0.5}).box(e.map((w, k) => Math.min(w, f[k])), e.map((w, k) => Math.max(w, f[k])), {faces: 'NSEWTB'}); K.word(`${'СЮЗВ'[SIDES.findIndex((q) => q[1] === ax && q[2] === s)]}${i}`, {pos: at(m, 2.59, 0.385), facing: g, h: 0.3, color: '#ffffff', glow: 0.4}); }
  }
  // Ways on the floor.
  for (const [x0, z0, x1, z1] of B.T.aisles?.[r.id] ?? []) {
    const x = x1 - x0 > z1 - z0; K.set({c: mix(T.floor, 0x3f7a4e, 0.42), r: 0.55}).grid('y', 1, y + 0.003, cuts(x0, x1, 2.6), cuts(z0, z1, 2.6));
    K.set({c: 0xe3b92e, r: 0.6}); for (const q of [0, 1]) if (x) K.grid('y', 1, y + 0.005, cuts(x0, x1, 2.6), [q ? z1 - 0.1 : z0, q ? z1 : z0 + 0.1]); else K.grid('y', 1, y + 0.005, [q ? x1 - 0.1 : x0, q ? x1 : x0 + 0.1], cuts(z0, z1, 2.6));
    for (let m = (x ? x0 : z0) + 4; m < (x ? x1 : z1) - 2; m += 11) { const o = x ? (z0 + z1) / 2 : (x0 + x1) / 2; for (const q of [-1, 1]) { const a = m + q * 1.1, P = (d, w) => (x ? [a + d * q, y + 0.006, o + w] : [o + w, y + 0.006, a + d * q]); K.set({c: 0xe9ebe8, r: 0.6}).quad([P(0.55, 0), P(0, 0.3), P(0.14, 0), P(0, -0.3)], [0, 1, 0]); } }
  }
}

register({after(B) {
  if (OWN[B.id]) return;
  for (const r of B.roomList) { if (!r.light || r.style?.skip || r.style?.bare || ['airlock', 'tunnel', 'corridor', 'cell'].includes(r.kind)) continue; if (r.max[1] - r.min[1] > 7) tall(B, r); else low(B, r); }
}});
void lerp;
