// The live model of the station: people, ships, cassettes, food, water and power run through the joints of system.json, minute by minute.
// It has no imports, so the dispatcher page takes this file as it is. run(D, {out: {road: 1}}) puts one channel of a joint out of work.
export const SHAPE = {
  port: [.62, .55, .5, .5, .6, .85, 1.1, 1.35, 1.43, 1.25, 1.05, .95, .95, 1, 1, 1.05, 1.15, 1.35, 1.43, 1.3, 1.1, .95, .8, .7],
  town: [.35, .22, .15, .15, .25, .6, 1.2, 1.85, 1.6, 1.0, .85, 1.0, 1.35, 1.2, .95, .95, 1.2, 1.75, 1.9, 1.6, 1.35, 1.15, .85, .55],
  shift: [.1, .05, .05, .05, .1, 2.6, 2.9, 1.0, .3, .2, .2, .2, .3, 2.6, 2.9, 1.0, .3, .2, .2, .2, .3, 2.6, 2.9, 1.0],
  meal: [.3, .3, .3, .4, .8, 1.5, 1.8, 1.5, 1.0, .8, 1.2, 1.7, 1.5, .9, .6, .8, 1.3, 1.8, 1.7, 1.2, .8, .6, .5, .4], flat: Array(24).fill(1),
};
const MEAN = Object.fromEntries(Object.entries(SHAPE).map(([k, a]) => [k, a.reduce((x, y) => x + y) / 24]));
export const rate = (f, h) => { const a = SHAPE[f.shape], i = Math.floor(h) % 24, t = h - Math.floor(h); return f.perDay / 24 * (a[i] * (1 - t) + a[(i + 1) % 24] * t) / MEAN[f.shape]; };          // an hour
export function start(D) {
  const J = {}, F = {}; for (const j of D.joints) J[j.id] = {q: {}, load: 0, wait: 0, through: 0}; for (const f of D.flows) F[f.id] = {pipe: f.path.map((_, i) => Array(Math.max(1, f.delay[i])).fill(0)), done: 0, stock: f.stock ? f.stock.days * f.perDay : null, short: 0};
  return {t: 0, J, F};
}
/** one minute. out: how many channels of a joint do not work */
export function step(D, S, out = {}) {
  const h = S.t / 60 % 24, want = {}, W = {}; for (const f of D.flows) for (const [id, n] of Object.entries(f.per ?? {})) W[f.id + id] = 1 / n;          // per: seventy people are one ship for the beam
  const wt = (id, key) => W[key.split(':')[0] + id] ?? 1, put = (id, key, v) => { S.J[id].q[key] = (S.J[id].q[key] ?? 0) + v; want[id] = (want[id] ?? 0) + v * wt(id, key); };
  for (const f of D.flows) { const s = S.F[f.id]; put(f.path[0], f.id + ':0', rate(f, h) / 60); for (let i = 1; i < f.path.length; i++) put(f.path[i], f.id + ':' + i, s.pipe[i - 1].shift()); const last = s.pipe[f.path.length - 1].shift(); s.done += last;
    for (const [id, share] of Object.entries(f.ends ?? {})) put(id, 'end:' + f.id, last * share);
    if (s.stock !== null) { const max = f.stock.days * f.perDay, use = rate(f, h) / 60; s.stock += last - use; if (s.stock > max) s.stock = max; if (s.stock < 0) { s.short += -s.stock; s.stock = 0; } } }
  for (const j of D.joints) { const s = S.J[j.id], n = Math.max(0, j.n - (out[j.id] ?? 0)), cap = n * j.cap / 60, sum = () => Object.entries(s.q).reduce((a, [k, b]) => a + b * wt(j.id, k), 0), all = sum(), go = Math.min(all, cap), part = all > 0 ? go / all : 0; s.through = go * 60; s.load = cap > 0 ? (want[j.id] ?? 0) / cap : (want[j.id] ? 9 : 0);
    for (const k of Object.keys(s.q)) { const v = s.q[k] * part; s.q[k] -= v; const [f, i] = k.split(':'); if (f !== 'end') S.F[f].pipe[+i].push(v); } for (const f of D.flows) f.path.forEach((id, i) => { if (id === j.id && S.F[f.id].pipe[i].length < Math.max(1, f.delay[i])) S.F[f.id].pipe[i].push(0); });
    const left = sum(); s.queue = left; s.wait = cap > 0 ? left / cap : left > 0 ? 999 : 0; }
  S.t++; return S;
}
/** a whole day after a day of warming up; the worst of everything */
export function run(D, {out = {}, from = 1440, to = 2880} = {}) {
  const S = start(D), W = Object.fromEntries(D.joints.map((j) => [j.id, {load: 0, wait: 0, queue: 0, at: 0}])); let low = Object.fromEntries(D.flows.filter((f) => f.stock).map((f) => [f.id, 1])), empty = {};
  while (S.t < to) { step(D, S, S.t >= from ? out : {}); if (S.t <= from) continue; for (const j of D.joints) { const s = S.J[j.id], w = W[j.id]; w.load = Math.max(w.load, s.load); if (s.wait > w.wait) { w.wait = s.wait; w.queue = s.queue; w.at = S.t / 60 % 24; } } for (const f of D.flows) if (f.stock) { const v = S.F[f.id].stock / (f.stock.days * f.perDay); low[f.id] = Math.min(low[f.id], v); if (v <= 0 && empty[f.id] === undefined) empty[f.id] = (S.t - from) / 60; } }
  return {joints: W, low, empty, S};
}
