// The bench of the audit: worlds with their guesses shaken, and worlds with something new added. error.mjs asks it for many at once.
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from '../model.mjs';
export const WARM = 25, DAYS = 40, T = 1000, TAG = new Set(['игра', 'источник', 'посчитано', 'лист', 'догадка']), here = p => fileURLToPath(new URL(p, import.meta.url));
const R = JSON.parse(fs.readFileSync(here('ranges.json'), 'utf8')), tagged = v => Array.isArray(v) && v.length >= 2 && TAG.has(v[1]);
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Every guess of the large places moves by its own random share, as far as ranges.json allows. */
export function shake(raw, seed, built = true) { // built: whoever builds a place gives it power and fields enough for its people; false shows which guesses can kill the world
  const r = rng(seed * 7919), pick = ([a, b]) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * r()), P = id => raw.places.find(p => p.id === id), kw = pick(R.named.wares), moved = {};
  const walk = (o, path) => { if (tagged(o)) { const key = path.join('.'), last = path.at(-1); if (typeof o[0] !== 'number' || path.some(x => R.skip.includes(x)) || last === 'wares' || (built && R.follows.includes(path.slice(0, 3).join('.'))) || (built && path.includes('gens'))) return; const named = R.named[key]; if (named || o[1] === 'догадка') { const by = pick(named || R.guess); o[0] *= by; if (last === 'parts_kg') o[0] = Math.round(o[0]); moved[key] = by; } return; } if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, [...path, v?.id || k]); };
  for (const id of ['gate', 'city', 'land', 'arch', 'quarry']) walk(P(id), [id]);
  for (const p of raw.places) if (tagged(p.uses?.wares)) p.uses.wares[0] *= kw; const o = P('gate').lines.find(l => l.id === 'sort').out, both = o.wares[0] + o.cass_out[0]; o.wares[0] *= kw; o.cass_out[0] = both - o.wares[0];
  for (const id of ['gate', 'city', 'land', 'arch', 'quarry']) { const p = P(id); if (p.people) p.people[0] = Math.round(p.people[0]); for (const l of p.lines || []) { const a = Object.values(l.in || {}).reduce((x, y) => x + y[0], 0), b = Object.values(l.out || {}).reduce((x, y) => x + y[0], 0); if (a && a < b) for (const y of Object.values(l.in)) y[0] *= b / a; } } // nothing weighs less than what is made of it
  if (built) for (const p of raw.places) for (const g of p.power?.gens || []) if (p.body !== 'moon') g.mw[0] *= 1.6; moved.wares = kw; return moved;
}
/** Something new in the world: people at a node, a line at a node, or another planet. */
const NEW = {
  none() {},
  folk(raw, x) { const p = raw.places.find(q => q.id === x.at); p.people[0] += x.n; },
  line(raw, x) { const p = raw.places.find(q => q.id === x.at); p.lines.push(x.line); for (const [g, c] of Object.entries(x.stores || {})) (p.goods ??= {})[g] ??= { cap: [c, 'догадка', ''], fill: [0.5, 'догадка', ''] }; },
  farms(raw, x) { const l = raw.places.find(q => q.id === 'gate').lines.find(q => q.id === 'farms'); l.mw[0] *= x.t / l.t_day[0]; l.t_day[0] = x.t; },
  planet(raw, x) { // the food of the station comes through the gates, the rest of the planet shrinks
    const land = raw.places.find(q => q.id === 'land'), gate = raw.places.find(q => q.id === 'gate'), o = gate.lines.find(l => l.id === 'sort').out, k = x.k; land.people[0] *= k; for (const l of land.lines) if (['north', 'south'].includes(l.id)) l.t_day[0] *= x.fields; for (const g of Object.values(land.goods)) if (g.cap) g.cap[0] *= Math.max(k, 0.25);
    if (x.food) { o.food = [x.food, 'догадка', '']; o.cass_out[0] -= x.food; if (x.flex) (gate.lines.find(l => l.id === 'sort').flex ??= {}).food = [x.flex, 'догадка', 'другие системы шлют больше, когда еда здесь дорога']; if (x.store) gate.goods.food.cap[0] *= x.store; } const less = o.wares[0] * (1 - x.wares); o.wares[0] -= less; o.cass_out[0] += less; for (const p of raw.passengers) if (p.a === 'land') p.people_day[0] *= k; },
};
export function live({ seed, shook, add }) {
  const raw = read(); if (shook) shake(raw, seed, shook !== 'free'); for (const a of [add].flat()) if (a) NEW[a.kind](raw, a);
  const w = new World(raw, { seed }).warm(WARM).run(DAYS), L = w.ledger(), f = (a, b, g) => Object.entries(w.flow).reduce((s, [k, x]) => { const [way, good] = k.split(':'), [p, q] = way.split('>'); return s + (good === g && (!a || p === a) && (!b || q === b) ? x.kg / T / DAYS : 0); }, 0), made = (p, l) => w.P[p].lines.filter(x => x.id.startsWith(l)).reduce((a, x) => a + (x.sum || 0) / T / DAYS, 0), mw = id => w.day.reduce((a, d) => a + (d.mw[id]?.[0] || 0), 0) / DAYS;
  if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close ' + JSON.stringify({ seed, shook, add, gap: Object.entries(L.gap).filter(x => x[1]), money: L.money }));
  const trips = (ship, p) => Object.entries(w.trips).reduce((a, [k, x]) => a + (k.startsWith(ship + ':') && k.includes(p) ? x / DAYS : 0), 0), moon = new Set(w.d.places.filter(p => p.body === 'moon').map(p => p.id)), from = (set, b, g) => Object.entries(w.flow).reduce((s, [k, x]) => { const [way, good] = k.split(':'), [p, q] = way.split('>'); return s + (good === g && set.has(p) && q === b ? x.kg / T / DAYS : 0); }, 0);
  return {
    gate_cass_in: f('out', 'gate', 'cass_in'), gate_cass_out: f('gate', 'out', 'cass_out'), gate_water: f('arch', 'gate', 'water'), gate_ship_water: (w.P.gate.poured || 0) / T / DAYS, gate_food_in: f(null, 'gate', 'food'), gate_food_own: made('gate', 'farms'), gate_wares_out: f('gate', null, 'wares'), gate_metal_belt: f('arch', 'gate', 'metal'), gate_metal_moon: from(moon, 'gate', 'metal'), gate_alloy: f(null, 'gate', 'alloy'), gate_parts_in: f(null, 'gate', 'parts'), gate_parts_own: made('gate', 'shops'), gate_hull: made('gate', 'yard'), gate_mw: mw('gate'), gate_feeders: trips('feeder', 'gate') / 2, gate_giants: trips('giant', 'gate>'), gate_tankers: trips('tanker', '>gate'),
    city_ore: f('quarry', 'city', 'ore'), city_metal: made('city', 'smelt'), city_parts: made('city', 'works'), city_cells: made('city', 'cells'), city_wares: f(null, 'city', 'wares'), city_food_in: f(null, 'city', 'food'), city_food_own: made('city', 'green'), city_water: made('city', 'sea'), city_parts_out: f('city', null, 'parts'), city_mw: mw('city'), city_feeders: trips('feeder', 'city') / 2,
    land_food: made('land', 'north') + made('land', 'south'), land_wares: f(null, 'land', 'wares'), arch_ice: made('arch', 'cut'), moon_metal: made('gorn', 'fe'), moon_alloy: made('gorn', 'ti'),
    hungry_h: w.events.filter(e => e.kind === 'норма' && e.t > -1e9).reduce((a, e) => a + Math.max(0, (e.end ?? w.t) - Math.max(0, e.t)), 0), stops: w.events.filter(e => e.t > 0 && e.kind === 'линия встала').length, yard_run: made('gate', 'yard') / 1500, new_line: made('gate', 'drives'), alloy_short_h: w.events.filter(e => e.kind === 'нехватка' && e.at === 'gate' && e.good === 'alloy').reduce((a, e) => a + Math.max(0, (e.end ?? w.t) - Math.max(0, e.t)), 0), kupol_food: f(null, 'kupol', 'food'), kupol_water: f(null, 'kupol', 'water'), kupol_trips: ['truck', 'tank', 'boat'].reduce((a, x) => a + trips(x, 'kupol'), 0), kupol_hungry: w.events.filter(e => e.kind === 'норма' && e.at === 'kupol').reduce((a, e) => a + Math.max(0, (e.end ?? w.t) - Math.max(0, e.t)), 0), kupol_dark: w.events.filter(e => e.t > 0 && e.kind === 'ток режут' && e.at === 'kupol').length,
  };
}
if (process.send) process.on('message', jobs => process.send(jobs.map(live), () => process.disconnect()));
/** Many worlds at once, split over the processes. */
export async function many(jobs, procs = 24) {
  const parts = Array.from({ length: Math.min(procs, jobs.length) }, () => []); jobs.forEach((j, i) => parts[i % parts.length].push([i, j])); const out = [];
  await Promise.all(parts.map(p => new Promise((ok, no) => { const c = fork(here('lab.mjs')); c.on('message', x => { x.forEach((y, i) => out[p[i][0]] = y); ok(); }); c.on('error', no); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(p.map(x => x[1])); }))); return out;
}
