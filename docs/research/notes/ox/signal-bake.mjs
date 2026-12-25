// How cheaply the signatures can be counted (docs/design/things/ox-signals-cheap.md): what is made ahead, what is asked on the road, what it costs.
// The ground is the real one of the moon's district (mvp-region.json and the height function of the core, branch claude/2026-12-25-world-model), not an invented one.
// Run: node docs/research/notes/ox/signal-bake.mjs HEIGHTS.bin REGION.json [OUT.json]    HEIGHTS.bin is written by district-heights.rs beside this file.
// Limits, fixed before the first run. If one breaks, the page says so:
const LIMIT = { wrong: 0.03, late95: 3, bytes: 1e6, ms: 0.1 }; // share of wrong answers of the table; seconds of error of «appeared / vanished», 95 of 100; bytes for the whole district; ms of work per second of the world with 100 machines
import { readFileSync, writeFileSync } from 'node:fs';
const [, , HB, RJ, OUT] = process.argv, n = (x, d = 0) => { const [a, b] = Math.abs(x).toFixed(d).split('.'); return (x < 0 ? '−' : '') + a.replace(/\B(?=(\d{3})+$)/g, ' ') + (b ? ',' + b : ''); }, say = (...a) => console.log(...a);
const G = { x0: -6200, z0: -1200, s: 10, nx: 1221, nz: 921 }, buf = readFileSync(HB), H = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4), R = JSON.parse(readFileSync(RJ)), RM = 300e3, V = 18, TALL = 3.2, DAY = 7200; // roof of «Вол», m; a game day is 120 minutes
if (H.length !== G.nx * G.nz) throw new Error('grid');
const hgt = (x, z) => { const u = (x - G.x0) / G.s, v = (z - G.z0) / G.s, i = Math.max(0, Math.min(G.nx - 2, u | 0)), j = Math.max(0, Math.min(G.nz - 2, v | 0)), a = u - i, b = v - j, k = j * G.nx + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + G.nx] * (1 - a) + H[k + G.nx + 1] * a) * b; };
let rays = 0, samples = 0;
/** the honest answer: walk along the line over the round moon and look whether the ground is in the way */
const see = (ax, az, ah, bx, bz, bh) => { rays++; const D = Math.hypot(bx - ax, bz - az), A = hgt(ax, az) + ah, B = hgt(bx, bz) + bh, m = Math.max(2, Math.ceil(D / G.s)); for (let i = 1; i < m; i++) { samples++; const t = i / m, s = t * D; if (hgt(ax + (bx - ax) * t, az + (bz - az) * t) > A + (B - A) * t - s * (D - s) / 2 / RM) return false; } return true; };
/** how tall a thing must stand at b to be seen from a: the number that is kept in the table */
const need = (ax, az, ah, bx, bz) => { const D = Math.hypot(bx - ax, bz - az), A = hgt(ax, az) + ah, g = hgt(bx, bz), m = Math.max(2, Math.ceil(D / G.s)); let top = 0; for (let i = 1; i < m; i++) { const t = i / m, s = t * D; top = Math.max(top, A + (hgt(ax + (bx - ax) * t, az + (bz - az) * t) + s * (D - s) / 2 / RM - A) / t - g); } return top; };

// ---- the places with a mast and the roads, a point every 10 m
const MAST = { garrison: 50 }, masts = R.nodes.filter(q => q.id !== 'raiders').map(q => ({ id: q.id, name: q.short, x: q.pos[0], z: q.pos[1], h: MAST[q.id] ?? 26 })); // 50 m: the world model, 26 m: «Рудный-7»; that every place has one is a guess
const roads = R.roads.map(q => { const P = []; let S = 0; for (let i = 1; i < q.pts.length; i++) { const [a, b] = [q.pts[i - 1], q.pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / G.s)); for (let j = 0; j < k; j++) P.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); S += L; } P.push(q.pts.at(-1)); return { id: q.id, name: q.name, danger: q.danger, P, L: S }; });
const pts = [], start = []; for (const r of roads) { start.push(pts.length); for (const p of r.P) pts.push(p); }
say(`Округ: мачт ${masts.length}, дорог ${roads.length}, ${n(roads.reduce((s, r) => s + r.L, 0) / 1000, 1)} км, точек через 10 м ${n(pts.length)}`);

// ---- 1. made ahead: mast by road point, one byte in quarters of a metre
let t0 = performance.now(); const TAB = new Uint8Array(masts.length * pts.length); masts.forEach((m, i) => pts.forEach((p, j) => { TAB[i * pts.length + j] = Math.min(255, Math.ceil(4 * need(m.x, m.z, m.h, p[0], p[1]))); })); const tMast = performance.now() - t0;
const seen = (i, j, h = TALL) => TAB[i * pts.length + j] <= 4 * h;
// road point by road point, every 20 m, one bit: a truck and a truck, both 3.2 m
const FAR = Array.from({ length: 13 }, () => [0, 0]), half = pts.map((p, i) => i).filter(i => i % 2 === 0), N2 = half.length, BIT = new Uint8Array(Math.ceil(N2 * N2 / 8)); t0 = performance.now(); // no cut by the horizon of a smooth moon: the ground of the district goes up and down by 600 m, and two trucks on two slopes see each other much farther
for (let a = 0; a < N2; a++) for (let b = a; b < N2; b++) { const p = pts[half[a]], q = pts[half[b]], d = Math.hypot(p[0] - q[0], p[1] - q[1]), k0 = Math.min(12, d / 500 | 0); FAR[k0][0]++; if (see(p[0], p[1], TALL, q[0], q[1], TALL)) { FAR[k0][1]++; for (const k of [a * N2 + b, b * N2 + a]) BIT[k >> 3] |= 1 << (k & 7); } } const tPair = performance.now() - t0;
const pair = (a, b) => { const k = (a >> 1) * N2 + (b >> 1); return (BIT[k >> 3] >> (k & 7)) & 1; };
say(`1. Заранее: мачта и точка дороги ${n(TAB.length / 1024)} КБ за ${n(tMast)} мс; точка и точка ${n(BIT.length / 1024)} КБ за ${n(tPair / 1000, 1)} с. Вместе ${n((TAB.length + BIT.length) / 1024)} КБ, предел ${n(LIMIT.bytes / 1024)}`);
const cover = masts.map((m, i) => { let c = 0; for (let j = 0; j < pts.length; j++) c += seen(i, j); return c / pts.length; }), any = pts.filter((p, j) => masts.some((m, i) => seen(i, j))).length / pts.length;
say(`   дорог видно: ${masts.map((m, i) => `${m.name} ${n(cover[i] * 100)} %`).join(', ')}; хоть кому-то ${n(any * 100)} %`);
const by = roads.map((r, k) => ({ name: r.name, danger: r.danger, seen: r.P.filter((_, j) => masts.some((m, i) => seen(i, start[k] + j))).length / r.P.length, kordon: r.P.filter((_, j) => seen(masts.findIndex(m => m.id === 'garrison'), start[k] + j)).length / r.P.length })); by.forEach(q => say(`   ${q.name}, опасность ${q.danger}: видно ${n(q.seen * 100)} %, «Кордону» ${n(q.kordon * 100)} %`));

say(`   «Вол» видит «Вола»: ${FAR.map(([a, b], i) => a > 500 ? `${n(i / 2, 1)} км ${n(b / a * 100)} %` : '').filter(Boolean).join(', ')}`);
const NEST = R.ambushes.map(q => { const r = roads.findIndex(x => x.id === q.road), S = pts.map((p, j) => [see(q.pos[0] + q.side[0] * 60, q.pos[1] + q.side[1] * 60, 1.8, p[0], p[1], TALL), Math.hypot(p[0] - q.pos[0], p[1] - q.pos[1]), j]).filter(x => x[0]), own = S.filter(x => x[2] >= start[r] && x[2] < start[r] + roads[r].P.length); return { ...q, all: S.length / pts.length, far: Math.max(...S.map(x => x[1])), own: own.length / roads[r].P.length, ownFar: Math.max(...own.map(x => x[1])) }; });
NEST.forEach(q => say(`   засада «${q.name}», глаз 1,8 м в 60 м от дороги: своей дороги видно ${n(q.own * 100)} %, до ${n(q.ownFar / 1000, 1)} км; самая дальняя точка дорог ${n(q.far / 1000, 1)} км`));

// ---- 2. is the table right: a truck in its lane, 3.5 m aside, between the points
let rnd = 7; const rand = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648; let bad = 0, all = 0;
const lane = (k, s) => { const P = roads[k].P, u = Math.min(P.length - 1.001, s / G.s), i = u | 0, a = P[i], b = P[i + 1], f = u - i, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * f - (b[1] - a[1]) / L * 3.5, a[1] + (b[1] - a[1]) * f + (b[0] - a[0]) / L * 3.5, start[k] + Math.round(u)]; };
for (let q = 0; q < 40000; q++) { const i = rand() * masts.length | 0, k = rand() * roads.length | 0, p = lane(k, rand() * roads[k].L), m = masts[i]; all++; bad += see(m.x, m.z, m.h, p[0], p[1], TALL) !== seen(i, p[2]); }
let bad2 = 0, all2 = 0; for (let q = 0; q < 40000; q++) { const k = rand() * roads.length | 0, l = rand() < .5 ? k : rand() * roads.length | 0, a = lane(k, rand() * roads[k].L), b = lane(l, rand() * roads[l].L); all2++; bad2 += see(a[0], a[1], TALL, b[0], b[1], TALL) !== !!pair(a[2], b[2]); }
say(`2. Таблица ошибается: мачта ${n(bad / all * 100, 1)} % ответов, машина и машина ${n(bad2 / all2 * 100, 1)} % (${n(all2)} пар); предел ${n(LIMIT.wrong * 100)} %`);
// when it appears and vanishes: every road, every mast, by the ray each 0.1 s against the table; a flash shorter than 2 s is not an event for either
const runs = f => { const o = []; let a = null; for (const [t, v] of f) { if (v && a == null) a = t; if (!v && a != null) { o.push([a, t]); a = null; } } if (a != null) o.push([a, f.at(-1)[0]]); const m = []; for (const r of o) m.length && r[0] - m.at(-1)[1] < 2 ? m.at(-1)[1] = r[1] : m.push([...r]); return m.filter(r => r[1] - r[0] >= 2); };
const off = []; let miss = 0, events = 0; roads.forEach((r, k) => masts.forEach((m, i) => { const T = r.L / V, A = [], B = []; for (let t = 0; t < T; t += 0.1) { const p = lane(k, t * V); A.push([t, see(m.x, m.z, m.h, p[0], p[1], TALL)]); B.push([t, seen(i, p[2])]); } const a = runs(A), b = runs(B); events += b.length * 2; for (const x of a) { const y = b.find(q => q[0] < x[1] && q[1] > x[0]); if (!y) { miss++; continue; } off.push(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1])); } })); off.sort((a, b) => a - b);
say(`   появился и пропал: ошибка у 95 из 100 не больше ${n(off[off.length * .95 | 0], 1)} с, половина до ${n(off[off.length >> 1], 1)} с, самая большая ${n(off.at(-1), 1)} с; пропущено коротких окон ${miss} из ${off.length / 2 + miss}; предел ${LIMIT.late95} с`);

// ---- 3. what a second of the world costs: every machine asks every mast and every other machine, once a second
const RES = []; for (const M of [16, 100, 500]) {
  const C = Array.from({ length: M }, () => { const k = rand() * roads.length | 0; return lane(k, rand() * roads[k].L); }); let s = 0;
  const run = (f, k) => { f(); const t = performance.now(); for (let i = 0; i < k; i++) f(); return (performance.now() - t) / k; };
  rays = samples = 0; const slow = run(() => { for (const c of C) for (const m of masts) s += see(m.x, m.z, m.h, c[0], c[1], TALL); for (let a = 0; a < M; a++) for (let b = a + 1; b < M; b++) s += see(C[a][0], C[a][1], TALL, C[b][0], C[b][1], TALL); }, M > 100 ? 2 : 10), kr = rays / (M > 100 ? 3 : 11);
  const fast = run(() => { for (const c of C) for (let i = 0; i < masts.length; i++) s += seen(i, c[2]); for (let a = 0; a < M; a++) for (let b = a + 1; b < M; b++) s += pair(C[a][2], C[b][2]); }, 2000);
  RES.push({ M, rays: kr, slow, fast }); say(`3. Машин ${M}: лучей ${n(kr)}; честно ${n(slow, 2)} мс на секунду мира, по таблице ${n(fast, 3)}, в ${n(slow / fast)} раз быстрее${s < 0 ? s : ''}`);
}
say(`   предел ${n(LIMIT.ms, 1)} мс при 100 машинах; считано в Node на этом компьютере, в одном потоке`);

// ---- 4. the machines nobody looks at: only the moments when something changes
const trips = 729, mean = roads.reduce((s, r) => s + r.L, 0) / roads.length / V, ev = events / roads.length; // trips a day on the nine main roads: signals.mjs
say(`4. Вдали от игрока: рейс идёт ${n(mean)} с, событий «увидели и потеряли» на рейс ${n(ev, 1)}, в сутки ${n(trips * ev)}; по секунде и по мачте было бы ${n(trips * mean * masts.length)} вопросов, в ${n(mean * masts.length / ev)} раз больше; сразу едет ${n(trips * mean / DAY)} машин`);

// ---- 5. heat and echo: tables of a class of machine and one formula
const PARTS = ['радиатор', 'узлы', 'ступицы', 'кабина', 'борт', 'груз'], heat = PARTS.length * 120 * 2, echo = 36 * 3; say(`5. На класс машины: тепло ${n(heat)} байт (${PARTS.length} частей, 120 минут суток, солнце слева или справа), отражение ${n(echo)} байт (36 сторон, 3 высоты взгляда)`);
const ok = { wrong: Math.max(bad / all, bad2 / all2) <= LIMIT.wrong, late: off[off.length * .95 | 0] <= LIMIT.late95, bytes: TAB.length + BIT.length <= LIMIT.bytes, ms: RES[1].fast <= LIMIT.ms }; say('Пределы:', Object.entries(ok).map(([k, v]) => `${k} ${v ? 'выдержан' : 'НЕ ВЫДЕРЖАН'}`).join(', '));
if (OUT) writeFileSync(OUT, JSON.stringify({ masts, by, cover, any, RES, NEST, FAR, off95: off[off.length * .95 | 0], bad: bad / all, bad2: bad2 / all2, ev, roads: roads.map((r, k) => ({ id: r.id, name: r.name, danger: r.danger, P: r.P, need: r.P.map((_, j) => masts.map((m, i) => TAB[i * pts.length + start[k] + j] / 4)) })) }));
