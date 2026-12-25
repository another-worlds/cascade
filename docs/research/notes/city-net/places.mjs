// Where things stand and why: dust, the place of «Каскад», centres that grow by themselves, how high the houses are.
//   node places.mjs [json]   about twenty seconds. The numbers with their reasons: net.json. Read by net.mjs and draw.mjs.
import {readFileSync} from 'node:fs'; import {execFileSync} from 'node:child_process'; import {fileURLToPath} from 'node:url';
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), read = (f) => JSON.parse(readFileSync(here(f), 'utf8'));
export const N = read('./net.json'), R = read('../city-people/rings.json'), L = read('../city-local/local.json'), PP = read('../city-people/people.json');
export const CITY = JSON.parse(execFileSync('git', ['show', `${N.drawing}:apps/mvp/blueprint/city/city.json`], {maxBuffer: 1 << 28, cwd: here('.')}));
export const sum = (a) => a.reduce((x, y) => x + y, 0), flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mid = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const segDist = (a, b, x, z) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
/** Metres to the edge of the rift; `arm`: 0 north-east, 1 south-east, 2 west. */
export const rift = (x, z) => { let d = 1e9, arm = 0; CITY.rift.forEach(([half, P], k) => { for (let i = 1; i < P.length; i++) { const q = segDist(P[i - 1], P[i], x, z) - half; if (q < d) { d = q; arm = k; } } }); return {d, arm}; };
export const homes = CITY.parcels.filter((p) => p.use === 'home').map((p) => ({id: p.id, at: mid(p.box), box: p.box, high: p.high, people: p.people}));
const byId = new Map(CITY.parcels.map((p) => [p.id, p])), people = sum(homes.map((h) => h.people));

// ---------- 1. dust: who breathes what the heavy works let out ----------
const W = N.wind, wind = [Math.cos(W.to), Math.sin(W.to)];
/** Ground-level share of a source at a point: the plume of Pasquill and Gifford, neutral air, Briggs' numbers for open land; `h`: how high it leaves. */
const puff = (from, to, h, w) => { const dx = to[0] - from[0], dz = to[1] - from[1], x = dx * w[0] + dz * w[1], y = -dx * w[1] + dz * w[0]; if (x < 60) return 0; const sy = .08 * x / Math.sqrt(1 + 1e-4 * x) + 80, sz = .06 * x / Math.sqrt(1 + 1.5e-3 * x) + 15; return Math.exp(-y * y / 2 / sy / sy) * Math.exp(-h * h / 2 / sz / sz) / (Math.PI * W.speed * sy * sz); };
const rose = W.rose.map(([turn, share]) => { const a = W.to + turn * Math.PI / 180; return [[Math.cos(a), Math.sin(a)], share]; });
export const breath = (from, to, h) => sum(rose.map(([w, s]) => s * puff(from, to, h, w)));
/** People × share for a source: how much of it is breathed by the whole city. */
const harm = (at, h) => sum(homes.map((o) => o.people * breath(at, o.at, h)));
export const heavy = CITY.parcels.filter((p) => p.use === 'power').map((p) => ({id: p.id, at: mid(p.box), h: p.high * .5, jobs: p.jobs, area: (p.box[2] - p.box[0]) * (p.box[3] - p.box[1])}));
const sites = CITY.parcels.filter((p) => ['power', 'works'].includes(p.use) && !N.dust.taken.some((b) => b[0] < p.box[2] && b[2] > p.box[0] && b[1] < p.box[3] && b[3] > p.box[1])).map((p) => ({id: p.id, at: mid(p.box), now: p.use === 'power', area: (p.box[2] - p.box[0]) * (p.box[3] - p.box[1]), high: p.high}));
const gates = [[mid(byId.get('strelka0').box), 1 / 7], [mid(byId.get('gate0').box), 6 / 7]];
const D = N.dust, haul = (at) => Math.min(...gates.map(([g]) => flat(g, at))), stack = D.stack;
for (const s of sites) { s.harm = harm(s.at, stack); s.haul = haul(s.at); s.rift = rift(...s.at); }
const nowHeavy = heavy.map((h) => ({...h, now: true, harm: harm(h.at, stack), haul: haul(h.at)})), want = sum(nowHeavy.map((s) => s.area));
/** Takes the best places until the floor of the heavy works is there; `k`: how dear a kilometre of the way is against dust. */
const choose = (k) => { const hm = sum(sites.map((s) => s.harm)) / sites.length, hh = sum(sites.map((s) => s.haul)) / sites.length, out = []; let a = 0; for (const s of [...sites].sort((p, q) => (p.harm / hm + k * p.haul / hh) - (q.harm / hm + k * q.haul / hh))) { if (a >= want) break; out.push(s); a += s.area; } return out; };
const mean = (l, f) => sum(l.map((s) => s[f] * s.area)) / sum(l.map((s) => s.area));
export const dust = {now: {harm: mean(nowHeavy, 'harm'), haul: mean(nowHeavy, 'haul')}, tries: D.ways.map((k) => { const l = choose(k); return {k, n: l.length, harm: mean(l, 'harm'), haul: mean(l, 'haul'), l}; })};
dust.best = dust.tries.filter((t) => t.haul <= dust.now.haul * 1.25).sort((a, b) => a.harm - b.harm)[0] ?? dust.tries.at(-1); dust.moved = dust.best.l.filter((s) => !s.now).length;
const SIDE = ['восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад', 'север', 'северо-восток']; export const side = ([x, z]) => SIDE[Math.round(Math.atan2(z, x) / (Math.PI / 4) + 8) % 8];
const bySide = (l) => { const o = {}; for (const s of l) o[side(s.at)] = (o[side(s.at)] ?? 0) + s.area / sum(l.map((q) => q.area)); return o; }; dust.sidesNow = bySide(nowHeavy); dust.sides = bySide(dust.best.l);
export const homeDust = homes.map((h) => ({id: h.id, at: h.at, people: h.people, now: sum(nowHeavy.map((s) => s.area * breath(s.at, h.at, stack))), then: sum(dust.best.l.map((s) => s.area * breath(s.at, h.at, stack)))}));

// ---------- 2. the net of rings and lines: minutes from stop to stop ----------
const nodes = [...R.rings.flatMap((r) => r.stops.map((s) => ({id: s.id, at: s.at, name: s.name, ring: r.id}))), ...L.lines.flatMap((l) => l.stops.map((s, i) => ({...s, i, line: l.id, id: `${l.id}.${i}`, name: `${l.id.slice(1)}-${i + 1}`})))];
const run = (m, v, a) => (m > v * v / a ? 2 * v / a + (m - v * v / a) / v : 2 * Math.sqrt(m / a)), idx = new Map(nodes.map((n, i) => [n.id, i])), T = nodes.map(() => new Float64Array(nodes.length * 2).fill(Infinity));
{ // Two layers by node: on the platform (i) and on board (i + n); a change goes through the platform and pays the wait.
  const n = nodes.length, P = R.platform, C = L.car, adj = Array.from({length: 2 * n}, () => []), add = (a, b, t) => adj[a].push([b, t]);
  nodes.forEach((s, i) => { add(i, i + n, (s.ring ? P.headway : L.shift.headway) / 2); add(i + n, i, (s.ring ? P.dwell : C.dwell) / 2); });
  for (const r of R.rings) r.stops.forEach((s, i) => { const t = r.stops[(i + 1) % r.stops.length], v = run(flat(s.at, t.at) * 1.08, s.near && t.near ? P.near : P.far, P.accel) + P.dwell, a = idx.get(s.id) + n, b = idx.get(t.id) + n; add(a, b, v); add(b, a, v); });
  for (const l of L.lines) l.stops.slice(1).forEach((s, i) => { const v = run(flat(l.stops[i].at, s.at) * 1.04, C.speed, C.accel) + C.dwell, a = idx.get(`${l.id}.${i}`) + n, b = idx.get(`${l.id}.${i + 1}`) + n; add(a, b, v); add(b, a, v); });
  const link = (a, b, t) => { add(a, b, t); add(b, a, t); }; link(idx.get('steps'), idx.get('steps2'), L.steps.metres / L.steps.walk); for (const s of nodes) if (s.line && s.ring === undefined) continue; for (const l of L.lines) l.stops.forEach((s, i) => { if (s.ring) link(idx.get(`${l.id}.${i}`), idx.get(s.ring), L.change.metres / L.walk); });
  for (let s = 0; s < n; s++) { const dist = T[s], done = new Uint8Array(2 * n); dist[s] = 0; for (;;) { let u = -1; for (let k = 0; k < 2 * n; k++) if (!done[k] && dist[k] < Infinity && (u < 0 || dist[k] < dist[u])) u = k; if (u < 0) break; done[u] = 1; for (const [v, t] of adj[u]) if (dist[u] + t < dist[v]) dist[v] = dist[u] + t; } }
}
export {nodes}; const toBox = (p, b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
/** Minutes from a home to a stop, door to platform included. */
export const reach = homes.map((h) => { const from = nodes.map((s, i) => [i, toBox(s.at, h.box)]).filter(([, m]) => m <= 800); if (!from.length) from.push(nodes.map((s, i) => [i, toBox(s.at, h.box)]).sort((a, b) => a[1] - b[1])[0]); return nodes.map((_, j) => Math.min(...from.map(([i, m]) => 150 + m / R.walk + T[i][j])) / 60); });
export const minutes = (a, b) => T[idx.get(a)][idx.get(b)] / 60;

// ---------- 3. centres: Harris and Wilson, 1978: a place grows while more come than it can serve ----------
const H = N.centres, group = []; // stops within a walk of each other are one place
nodes.forEach((s, i) => { const g = group.find((q) => flat(q.at, s.at) < H.near); if (g) g.of.push(i); else group.push({at: s.at, of: [i], name: s.name}); });
for (const g of group) { const r = g.of.map((i) => nodes[i]).find((s) => s.name && !s.line); g.name = r?.name ?? g.name; const f = rift(...g.at); g.rift = f.d; }
const cost = homes.map((_, i) => group.map((g) => Math.min(...g.of.map((k) => reach[i][k])))), workAt = group.map((g) => sum(CITY.parcels.filter((p) => p.use !== 'home').map((p) => (toBox(g.at, p.box) < 800 ? p.jobs : 0))) + sum(CITY.yards.map(([x, z, j]) => (flat([x, z], g.at) < 800 ? j : 0))));
export function grow(seed, {alpha = H.alpha, beta = H.beta, start = null, push = null, steps = H.years} = {}) {
  const rnd = rand(seed), Wt = start ? [...start] : group.map((g) => H.first * (.5 + rnd()) * (g.at[0] ** 2 + g.at[1] ** 2 < 1.6e6 ? H.port : 1)), O = homes.map((h) => h.people * H.want), line = [];
  if (push) push(O, Wt);
  const all = sum(O) + sum(workAt) * H.lunch;
  for (let y = 0; y < steps; y++) {
    const Dj = group.map((_, j) => workAt[j] * H.lunch);
    homes.forEach((h, i) => { const u = group.map((_, j) => Wt[j] ** alpha * Math.exp(-beta * cost[i][j])), s = sum(u); u.forEach((v, j) => { Dj[j] += O[i] * v / s; }); });
    Wt.forEach((w, j) => { Wt[j] = Math.max(1, w + H.speed * (Dj[j] - w) + (start ? 0 : (rnd() - .5) * H.luck * w)); });
    const k = all / sum(Wt); if (!push) for (let j = 0; j < Wt.length; j++) Wt[j] *= k; line.push([...Wt]);
  }
  return {W: Wt, line};
}
export const histories = Array.from({length: 20}, (_, s) => grow(101 + s).W), order = (w) => w.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map((q) => q[1]);
/** The core: everything within `core` metres of the biggest place, it is one centre round the Main house. The second centres are counted outside of it. */
{ const lead = order(group.map((_, j) => sum(histories.map((w) => w[j]))))[0]; for (const g of group) g.core = flat(g.at, group[lead].at) <= H.core; }
export const centres = group.map((g, j) => ({name: g.name, at: g.at, rift: g.rift, core: g.core, work: workAt[j], mean: sum(histories.map((w) => w[j])) / 20, spread: [Math.min(...histories.map((w) => w[j])), Math.max(...histories.map((w) => w[j]))], top: histories.filter((w) => order(w)[0] === j).length / 20, second: histories.filter((w) => order(w).filter((i) => !group[i].core).slice(0, H.seconds).includes(j)).length / 20})).sort((a, b) => b.mean - a.mean);
export const core = {share: sum(centres.filter((c) => c.core).map((c) => c.mean)) / sum(centres.map((c) => c.mean)), lead: Math.max(...centres.map((c) => c.top)), seconds: centres.filter((c) => !c.core).sort((a, b) => b.second - a.second || b.mean - a.mean).slice(0, H.seconds)};
export {group};

// ---------- 4. relief: the steps beside the rift, and the wall ----------
const F = N.relief, wob = (x, z, k) => Math.sin(x / F.wave + k * 2.1) * Math.cos(z / F.wave * .8 - k) * F.bend;
/** Height of the ground over the port's deck: the north side is broken into high steps, the south is a gentle slope, the wedge in the east is lowest. */
export function ground(x, z) { const {d} = rift(x, z), s = zone(x, z); return sum(F.steps.map((q, k) => { if (q.only && q.only !== s) return 0; const e = q.at * (s === 'wedge' ? 1.35 : 1) + wob(x, z, k), t = clamp((d - e) / q.wide, 0, 1); return q.rise * F.side[s] * t * t * (3 - 2 * t); })); }
export const zone = (x, z) => { const a = Math.atan2(z, x) * 180 / Math.PI; return a > -37 && a < 33 ? 'wedge' : a <= -37 || a > 175 ? 'north' : 'south'; };

// ---------- 5. the place of «Каскад» ----------
const K = N.cascade, main = [-2400, 420], centre0 = centres[0].at, metal = dust.best.l.map((s) => [s.at, s.area]), stores = CITY.parcels.filter((p) => p.use === 'store').map((p) => [mid(p.box), p.jobs]);
const angle = (a, b) => { const t = Math.abs(Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])) * 180 / Math.PI; return Math.min(t, 360 - t); };
const keepUse = new Set(['port', 'desk', 'trade', 'store', 'home']), keep = CITY.parcels.filter((p) => keepUse.has(p.use) && p.id !== 'gate0'), way1 = R.rings.map((r) => r.near), beams = L.lines.flatMap((l) => l.stops.slice(1).map((s, i) => [l.stops[i].at, ...(s.via ?? []), s.at])).flatMap((w) => w.slice(1).map((q, k) => [w[k], q]));
const along = (a, b, step, f) => { const n = Math.max(1, Math.ceil(flat(a, b) / step)); let m = 0; for (let i = 0; i <= n; i++) if (f([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])) m += step; return m; };
/** Is the top of a body at `at` shut from the landing place of the port: by the port's own towers in the east (30-45°, measured on the samples page) or by the business centre in front of it. */
export const shut = (at) => { const eye = K.eye, far = flat(at, eye), up = Math.atan2(K.deck, far), east = zone(...at) === 'wedge' && Math.abs(Math.atan2(at[1], at[0])) < .45 && up < .6; if (east) return true; if (process.env.NET_NO_SHUT) return false; let n = 0; for (let i = 0; i <= 40; i++) { const p = [eye[0] + (at[0] - eye[0]) * i / 40, eye[1] + (at[1] - eye[1]) * i / 40], b = K.centre; if (p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3] && Math.atan2(K.centreHigh, flat(p, eye)) > up) n++; } return n > 2; };
export const cands = []; for (let x = -9000; x <= 9000; x += 250) for (let z = -9000; z <= 9000; z += 250) for (const [way, dx, dz] of [['на юг', 0, 1], ['на север', 0, -1], ['на запад', -1, 0], ['на восток', 1, 0]]) {
  // The steps go down along (dx, dz): the high back is behind.
  const at = [x, z], r = flat(at, [0, 0]); if (r > 8500 || r < 1300) continue;
  const hx = dx ? K.long : K.half, hz = dz ? K.long : K.half, box = [x - hx, z - hz, x + hx, z + hz], inBox = (p, m = 0) => p[0] > box[0] - m && p[0] < box[2] + m && p[1] > box[1] - m && p[1] < box[3] + m, meet = (b, m) => b[0] < box[2] + m && b[2] > box[0] - m && b[1] < box[3] + m && b[3] > box[1] - m, no = [];
  if (box[0] < 720 && box[2] > -720 && box[1] < 330 && box[3] > -330) no.push('порт');
  if (meet([main[0] - 900, main[1] - 1250, main[0] + 1000, main[1] + 1250], 700)) no.push('гора'); if (meet(K.centre, 0)) no.push('деловой центр'); if (CITY.rift.some(([half, P]) => P.slice(1).some((q, i) => along(P[i], q, 100, (p) => inBox(p, half + 40))))) no.push('раскол');
  const hit = keep.filter((p) => meet(p.box, p.use === 'home' ? K.quiet : 40)); if (hit.length) no.push(hit.map((p) => p.id).join(' ')); if (way1.some((w) => w.some((p) => inBox([p[0], p[2]], 40)))) no.push('кольцо');
  const beam = sum(beams.map(([a, b]) => along(a, b, 25, (p) => inBox(p)))), stop = nodes.map((s) => [toBox(s.at, box), s]).sort((a, b) => a[0] - b[0])[0]; if (stop[0] > 400) no.push('остановка');
  if (no.length && r > 4000) continue;
  const f = rift(x, z), up = ground(x - dx * K.long, z - dz * K.long) - ground(x + dx * K.long, z + dz * K.long), toStore = [Math.sign(330 - x), Math.sign(-720 - z)];
  const cost = {haul: sum(metal.map(([q, a]) => a * flat(q, at))) / sum(metal.map((q) => q[1])) / 1000, stores: sum(stores.map(([q, a]) => a * flat(q, [x + dx * K.long, z + dz * K.long]))) / sum(stores.map((q) => q[1])) / 1000, noise: harm([x - dx * K.long / 2, z - dz * K.long / 2], K.deck) * 1e6, work: sum(homes.map((h, i) => h.people * reach[i][idx.get(stop[1].id)])) / people, slope: Math.max(0, K.drop - up), look: Math.max(0, 75 - angle(at, main)) + (shut(at) ? 45 : 0), ship: f.d / 1000, beam: beam / 1000};
  cands.push({at, way, box, no, cost, up, stop: stop[1].name ?? stop[1].id, stopId: stop[1].id, far: Math.round(stop[0])});
}
const ok = cands.filter((c) => !c.no.length), keys = Object.keys(K.weights), span = Object.fromEntries(keys.map((k) => { const v = ok.map((c) => c.cost[k]).sort((a, b) => a - b); return [k, [v[0], v[Math.floor(v.length * .9)] - v[0] || 1]]; }));
const score = (c, w) => sum(keys.map((k) => w[k] * (c.cost[k] - span[k][0]) / span[k][1])); for (const c of ok) c.score = score(c, K.weights); ok.sort((a, b) => a.score - b.score);
const rnd = rand(7), wins = new Map(); for (let t = 0; t < 200; t++) { const w = Object.fromEntries(keys.map((k) => [k, K.weights[k] * 2 ** (rnd() * 2 - 1)])), b = ok.reduce((a, c) => (score(c, w) < score(a, w) ? c : a)); wins.set(b, (wins.get(b) ?? 0) + 1); }
/** Places by regions: one place is everything within a kilometre of its best cell. */
export const cascade = {ok: ok.length, best: ok[0], next: [], wins: 0}; for (const c of ok) if ([ok[0], ...cascade.next].every((q) => flat(q.at, c.at) > 1500)) { cascade.next.push(c); if (cascade.next.length === 4) break; }
for (const c of [ok[0], ...cascade.next]) c.share = sum([...wins].map(([b, n]) => (flat(b.at, c.at) <= 1000 ? n : 0))) / 200;
{ const g = cands.filter((c) => flat(c.at, [1930, 0]) < 200)[0]; if (g) cascade.old = {...g, why: g.no}; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n0 = (v) => Math.round(v).toLocaleString('ru-RU'), pc = (v) => `${Math.round(v * 100)} %`, S = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v)}`).join(', ');
  console.log(`пыль: чертёж ${dust.now.harm.toExponential(2)} везти ${n0(dust.now.haul)} м; ${dust.tries.map((t) => `вес пути ${t.k}: ${pc(t.harm / dust.now.harm)} пыли, ${n0(t.haul)} м`).join('; ')}`); console.log(`взято ${dust.best.k}: на новых местах ${dust.moved} из ${dust.best.n}; было ${S(dust.sidesNow)}; стало ${S(dust.sides)}`);
  console.log('дома с самой большой пылью:', homeDust.sort((a, b) => b.now - a.now).slice(0, 6).map((h) => `${h.id} ${side(h.at)} ${pc(h.then / h.now)}`).join(', '));
  console.log('центры:', centres.slice(0, 18).map((c) => `${c.name} [${c.at}] ${n0(c.mean)} главный ${pc(c.top)} ${c.core ? 'ядро' : `второй ${pc(c.second)}`}, от ${n0(c.spread[0])} до ${n0(c.spread[1])}`).join('\n   '));
  const row = (c) => `[${c.at}] ступени ${c.way}, уступ ${c.up.toFixed(0)} м, ${c.stop} ${c.far} м; ${c.score?.toFixed(2)}; побед ${pc(c.share ?? 0)}; ${keys.map((k) => `${k} ${c.cost[k].toFixed(1)}`).join(' ')} ${c.no.join()}`; console.log(`«Каскад»: годных клеток ${cascade.ok}\n  ` + [cascade.best, ...cascade.next].map(row).join('\n  ') + (cascade.old ? '\n  прежний мегадок ' + row(cascade.old) : ''));
}
