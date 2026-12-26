// The model of the whole world: it reads world.json and lives by itself, without a player.
// Mass is whole kilograms, money is whole credits. Nothing appears or leaves outside a named
// source or sink; ledger() proves it. How to run and what it shows: README.md beside this file.
const fs = globalThis.process?.versions?.node ? (await import('node:fs')).default : null; // pult.html runs this file in a browser

export const TAGS = ['игра', 'источник', 'посчитано', 'лист', 'догадка'];
const isTagged = v => Array.isArray(v) && v.length >= 2 && typeof v[1] === 'string' && TAGS.includes(v[1]);
/** [value, tag, note] -> value, everywhere in the tree. */
export function plain(v) {
  if (isTagged(v)) return v[0];
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}
/** Every number with its tag: [{path, value, tag, note}]; tag is null for a number without one. */
export function numbers(v, path = '', out = []) {
  if (isTagged(v)) { out.push({ path, value: v[0], tag: v[1], note: v[2] || '' }); return out; }
  if (typeof v === 'number') out.push({ path, value: v, tag: null, note: '' });
  else if (Array.isArray(v)) v.forEach((x, i) => numbers(x, `${path}[${x && x.id ? x.id : i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) numbers(x, path ? `${path}.${k}` : k, out);
  return out;
}
export const read = (file = new URL('./world.json', import.meta.url)) => JSON.parse(fs.readFileSync(file, 'utf8'));

function rng(seed) { // mulberry32: the same seed gives the same life
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f_goods = v => v.f.carries;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const T = 1000; // kg in a tonne

export class World {
  /** shocks: [{day, kind: 'break'|'close'|'rate', at, line?, days?, name}] */
  constructor(raw, { seed = 1, shocks = [], hazards = true } = {}) {
    const d = this.d = plain(raw);
    this.r = rng(seed); this.hazards = hazards; this.shocks = shocks.map(s => ({ ...s }));
    this.h = d.rules.step_h; this.t = 0; this.events = []; this.open = new Map(); this.ended = new Map();
    this.goods = Object.fromEntries(d.goods.map(g => [g.id, g])); this.G = d.goods.map(g => g.id);
    const zero = () => Object.fromEntries(this.G.map(g => [g, 0]));
    this.zero = zero;
    this.led = { dug: zero(), made: zero(), eaten: zero(), used: zero(), burnt: zero(), lost: zero(), imported: zero(), exported: zero() };
    this.sink = {}; // waste by its name, kg
    this.money = {}; this.loot = zero(); this.P = {}; this.ships = []; this.lanes = new Map(); this.trips = {}; this.day = []; this.flow = {};
    for (const p of d.places) this.P[p.id] = this.place(p);
    const burn = dv => Math.exp(dv / d.rules.ve_km_s) - 1; // Tsiolkovsky: tonnes of water for a tonne of ship and load
    for (const l of d.lanes) { this.lanes.set(l.a + '>' + l.b, { ...l, from: l.a, to: l.b, fuel: burn(l.dv_ab) }); this.lanes.set(l.b + '>' + l.a, { ...l, from: l.b, to: l.a, fuel: burn(l.dv_ba) }); }
    this.roads = this.drive(d.roads);
    for (const f of d.fleets) for (let i = 0; i < f.n; i++) this.ships.push({ id: `${f.id}-${i + 1}`, name: f.names?.[i] || `${f.name} ${i + 1}`, f, at: f.homes[i % f.homes.length], st: 'idle', left: this.r() * (f.round_h || 6), cargo: null, idle: 0, busy: 0, trips: 0 });
    this.start = this.held(); this.moneyEvery();
  }
  /** All pairs of the places on the roads by the shortest way. */
  drive(R) {
    if (!R) return []; const ids = [...new Set(R.list.flatMap(r => [r.a, r.b]))], D = {}, keys = [];
    for (const a of ids) for (const b of ids) D[a + '>' + b] = a === b ? [0, 0] : [Infinity, 0];
    for (const r of R.list) D[r.a + '>' + r.b] = D[r.b + '>' + r.a] = [r.km, r.danger];
    for (const k of ids) for (const a of ids) for (const b of ids) { const x = D[a + '>' + k], y = D[k + '>' + b]; if (x[0] + y[0] < D[a + '>' + b][0]) D[a + '>' + b] = [x[0] + y[0], x[1] + y[1]]; }
    for (const a of ids) for (const b of ids) if (a !== b) { const [km, danger] = D[a + '>' + b]; keys.push(a + '>' + b); this.lanes.set(a + '>' + b, { a, b, from: a, to: b, km, h: km / R.km_h, danger: danger * R.danger_trip, fuel: 0, road: true }); }
    return keys;
  }
  place(p) {
    const s = { ...p, stock: this.zero(), cap: this.zero(), price: {}, owe: this.zero(), coming: this.zero(), promised: this.zero(), rate: this.zero(), made: new Set(), busy: {}, queue: {}, strain: 0, ration: {} };
    for (const [g, x] of Object.entries(p.goods || {})) { s.cap[g] = Math.round(x.cap * T); s.stock[g] = Math.round(x.cap * T * (x.fill ?? 0.55)); }
    s.lines = (p.lines || []).flatMap(l => Array.from({ length: l.n || 1 }, (_, i) => l.n > 1 ? { ...l, id: `${l.id}${i + 1}`, name: `${l.name}, связка ${i + 1}` } : l)).map(l => {
      const i = Object.values(l.in || {}).reduce((a, b) => a + b, 0), o = Object.values(l.out).reduce((a, b) => a + b, 0);
      return { ...l, in: l.in || {}, waste: Math.max(0, i - o), dig: !Object.keys(l.in || {}).length, ok: true, eff: 1, due: 0, run: 1, state: 'run', did: 0 };
    });
    for (const l of s.lines) for (const g of Object.keys(l.out)) s.made.add(g);
    s.gens = (p.power?.gens || []).map(g => ({ ...g, ok: true, owe: 0 }));
    for (const g of this.G) s.price[g] = p.price?.[g] ?? this.goods[g].base;
    s.loops = (p.loops || []).map(l => ({ ...l, ok: true }));
    s.needs = this.zero(); s.under = {}; for (const g of this.G) s.needs[g] = this.needOf(s, g);
    s.folk = this.zero(); for (const g of this.G) s.folk[g] = s.people * ((s.uses?.[g] || 0) + s.loops.reduce((a, l) => a + (l.good === g ? l.kg_day * (1 - l.back) : 0), 0));
    s.gives = {}; for (const g of s.made) s.gives[g] = s.lines.reduce((a, l) => a + (l.out[g] || 0) * l.t_day * T, 0) > s.needs[g] * 1.15;
    this.money[p.id] = 0;
    return s;
  }
  /** What a place takes of a good in a day when all is well, kg. */
  need(s, g) { return s.needs[g]; }
  needOf(s, g) {
    let q = s.people * (s.uses?.[g] || 0);
    for (const l of s.lines) q += (l.in[g] || 0) * l.t_day * T;
    for (const l of s.loops) if (l.good === g) q += s.people * l.kg_day * (1 - l.back);
    for (const x of s.gens) if (x.fuel === g) q += x.mw * 24 * x.kg_mwh * (x.share ?? 1);
    return q + (s.bunker?.[g] || 0) * T;
  }
  moneyEvery() { for (const k of ['перевозчики', 'казна', 'внешний рынок', '«Ржавые»']) this.money[k] ??= 0; }
  pay(from, to, sum) { sum = Math.round(sum); this.money[from] -= sum; this.money[to] += sum; const t = this.turn ??= {}; t[from] = (t[from] || 0) + sum; t[to] = (t[to] || 0) + sum; }
  held() { const h = { ...this.loot }; for (const p of Object.values(this.P)) for (const g of this.G) h[g] += p.stock[g]; for (const s of this.ships) if (s.cargo?.on) for (const i of s.cargo.items) h[i.g] += i.kg; return h; }

  // ----- the journal -----
  say(kind, at, text, { cause = null, key = null, people = 0, good = null, data = {} } = {}) {
    text = text.replace(/(\d)\.(\d)/g, '$1,$2');
    const e = { id: this.events.length + 1, t: +this.t.toFixed(2), kind, at, text, cause, people, good, ...data };
    this.events.push(e); if (key) this.open.set(key, e.id); return e.id;
  }
  close(key, kind, at, text, extra = {}) { const c = this.open.get(key); if (!c) return null; this.open.delete(key); this.ended.set(key, { id: c, t: this.t }); const e = this.events[c - 1]; e.end = +this.t.toFixed(2); return this.say(kind, at, text, { ...extra, cause: c }); }
  /** Who really sends this good here: somebody's ship carries it on that way. */
  sources(s, g) {
    if (!this.ways) { this.ways = new Map(); for (const f of this.d.fleets) for (const m of this.menu(f)) for (const x of m.goods) { const k = m.b.id + ':' + x.g; (this.ways.get(k) || this.ways.set(k, new Set()).get(k)).add(m.a); } }
    return [...(this.ways.get(s.id + ':' + g) || [])];
  }
  /** The open cut of power that this place lives under: its own or that of its network. */
  cutOf(s) { const at = s.gens.length ? s : Object.values(this.P).find(p => p.power?.grid); return at ? this.open.get(`dark:${at.id}`) || null : null; }
  /** Who waits for the good that this place makes: the shortage that makes a crew hurry. */
  asks(s, g, deep = 0) {
    const own = this.open.get(`low:${s.id}:${g}`); if (own) return own;
    for (const p of Object.values(this.P)) if (!p.outside && this.sources(p, g).includes(s)) { const x = this.open.get(`low:${p.id}:${g}`) || (deep < 2 && p.hub?.includes(g) ? this.asks(p, g, deep + 1) : null); if (x) return x; }
    return null;
  }
  /** Why does this place have too little of the good? Follow it back along its way: an open trouble first, then one that ended not long ago. */
  why(s, g, seen = new Set()) {
    if (seen.has(s.id)) return null; seen.add(s.id);
    const hit = k => this.open.get(k) || (this.ended.get(k)?.t > this.t - this.d.rules.echo_h ? this.ended.get(k).id : null);
    const at = p => { const y0 = hit(`closed:${p.id}`) || hit(`taken:${p.id}`); if (y0) return y0; const all = p.lines.reduce((a, l) => a + (l.out[g] || 0) * l.t_day, 0); for (const l of p.lines) if ((l.out[g] || 0) * l.t_day > all * 0.25) { const x = hit(`stop:${p.id}:${l.id}`); if (x) return x; } for (const x of p.gens) { const y = hit(`gen:${p.id}:${x.id}`); if (y && p.lines.some(l => l.out[g])) return y; } if (!p.gens.length && p.lines.some(l => l.out[g] && this.grid?.f[l.shed ?? 0] < 0.7)) return this.cutOf(p); return null; };
    let x = null; for (const p of [s, ...this.sources(s, g)]) if ((x = hit(`closed:${p.id}`) || hit(`taken:${p.id}`))) return x;
    if ((x = hit(`late:${s.id}:${g}`) || at(s))) return x;
    for (const l of s.loops) if (l.good === g && (x = hit(`loop:${s.id}:${l.id}`))) return x;
    if ((x = hit(`raid:${s.id}:${g}`) || (this.served?.[g]?.includes(s.id) && hit(`fleet:${g}`)))) return x;
    const from = this.sources(s, g);
    for (const p of from) if ((x = at(p) || this.open.get(`low:${p.id}:${g}`) || this.open.get(`dry:${p.id}`))) return x;
    for (const p of from) if (p.hub?.includes(g) && (x = this.why(p, g, seen))) return x;
    for (const p of [s, ...from]) for (const q of Object.keys(p.berths || {})) if ((x = this.open.get(`queue:${p.id}:${q}`))) return x;
    return null;
  }

  // ----- one step -----
  step() {
    const h = this.h, day = h / 24;
    for (const x of this.shocks) if (!x.done && this.t >= x.day * 24) { x.done = true; this.shock(x); }
    if (this.hazards) for (const x of this.d.weather || []) if (this.r() < day / x.every_days) { const s = this.P[x.at], days = +(x.days[0] + this.r() * (x.days[1] - x.days[0])).toFixed(1); if (!s.closed || x.kind === 'break') this.shock({ ...x, days }); }
    for (const s of Object.values(this.P)) if (s.fleet && this.t >= s.fleet.until) { this.close(`fleet:${s.fleet.good}`, 'суда вернулись', s.id, `${s.name}: суда снова ходят`); s.fleet = null; }
    for (const s of Object.values(this.P)) if (s.closed && this.t >= s.closed) { s.closed = 0; this.close(`closed:${s.id}`, 'порт открыт', s.id, `${s.name}: дорога снова открыта`); }
    for (const s of Object.values(this.P)) if (!s.outside) this.live(s, h, day);
    this.fly(h); this.dispatch(); this.t += h;
    if (Math.abs(this.t % 24) < h / 2 || Math.abs(this.t % 24 - 24) < h / 2) this.endDay();
  }
  shock(x) {
    const s = this.P[x.at];
    if (x.kind === 'ships') { const g = this.ships.filter(v => v.f.id === x.fleet).slice(0, x.n); for (const v of g) v.held = this.t + x.days * 24; this.say('суда стоят', x.at, `${s.name}: ${x.name}`, { key: `fleet:${x.good}`, good: x.good, people: s.people }); s.fleet = { until: this.t + x.days * 24, good: x.good }; (this.served ??= {})[x.good] = this.d.fleets.find(f => f.id === x.fleet).routes.map(r => r.split('>')[1]); return; }
    if (x.kind === 'break') { const l = s.lines.find(l => l.id === x.line) || s.loops.find(l => l.id === x.line) || s.gens.find(l => l.id === x.line); this.broke(s, l, x.name, x.days); }
    if (x.kind === 'close') { s.closed = this.t + x.days * 24; this.say('закрыт порт', s.id, `${s.name}: дорога закрыта, ${x.name}`, { key: `closed:${s.id}`, people: s.people, data: { days: x.days } }); }
  }
  broke(s, l, why, days = null) {
    if (!l || !l.ok) return; const r = this.d.rules;
    l.ok = false; l.mend = (days ?? r.mend_days * (0.5 + this.r())) * 24; l.wants = l.parts_kg ?? r.mend_parts_kg; l.waits = false;
    const isLoop = s.loops.includes(l), isGen = s.gens.includes(l);
    const key = isLoop ? `loop:${s.id}:${l.id}` : isGen ? `gen:${s.id}:${l.id}` : `stop:${s.id}:${l.id}`;
    if (this.open.has(key)) this.open.delete(key);
    l.key = key; const tired = l.run > 1.05 ? this.open.get(`push:${s.id}:${l.id}`) || null : null;
    this.say('поломка', s.id, `${s.name}: «${l.name}», остановка, ${why}`, { key, cause: tired, people: s.people, data: { line: l.id } });
  }
  mend(s, l, h) {
    if (l.ok) return;
    if (l.wants > 0) { const q = Math.min(l.wants, s.stock.parts); s.stock.parts -= q; this.led.used.parts += q; l.wants -= q;
      if (l.wants > 0) { if (!l.waits) { l.waits = true; this.say('ремонт ждёт', s.id, `${s.name}: на «${l.name}» нет ${Math.round(l.wants)} кг деталей`, { cause: this.why(s, 'parts') || this.open.get(l.key), good: 'parts' }); } return; } }
    l.mend -= h; if (l.mend <= 0) { l.ok = true; l.run = 0.5; this.close(l.key, 'починили', s.id, `${s.name}: «${l.name}» снова в работе`); }
  }

  live(s, h, day) {
    const R = this.d.rules, led = this.led;
    // power: people first, then the lines by their order
    let mw = 0;
    for (const g of s.gens) { this.mend(s, g, h); if (!g.ok) continue; const want = g.mw * h * (g.kg_mwh || 0) * (s.load ?? 1); let part = 1;
      if (g.fuel) { g.owe += want; const q = Math.min(Math.floor(g.owe), s.stock[g.fuel]); part = want > 0 ? clamp(q / Math.max(1, Math.floor(g.owe)), 0, 1) : 1; g.owe = part < 1 ? 0 : g.owe - q; s.stock[g.fuel] -= q; led.burnt[g.fuel] += q; }
      mw += g.mw * part; }
    const grid = this.grid ??= { f: [1, 1, 1, 1], by: [0, 0, 0, 0], mw: 0 }, onNet = !s.gens.length; if (onNet) mw = Infinity;
    const house = s.people * (s.power?.kw_person || 0) / 1000; let left = mw - house; const work = 1 - 0.6 * s.strain;
    let asked = house;
    const dark = `dark:${s.id}`;
    for (const l of s.lines) {
      this.mend(s, l, h); l.did = 0; if (!l.ok || s.taken) { l.avg = (l.avg ?? 1) * (1 - h / 24); continue; }
      // how hard it is pushed: a full store slows it, an empty one makes people hurry
      const out = l.main || Object.keys(l.out)[0], fill = s.cap[out] ? s.stock[out] / s.cap[out] : 0;
      const goal = l.steady ? 1 : fill > 0.9 ? 0.15 : l.hold ? l.hold : (l.can ?? 1) < 0.5 ? 1 : fill > 0.7 ? 1 - (fill - 0.7) * 4.2 : fill < 0.3 ? l.most ?? R.push : 1; // l.most: a foreman who does not want to hurry, l.hold: one who drives it whatever the store says (outpost.mjs)
      l.run += ((l.out.hull ? goal * (s.thrift ?? 1) : goal) - l.run) * Math.min(1, h / R.crew_h); // the yard builds for its own money
      const pk = `push:${s.id}:${l.id}`;
      if (l.run > 1.1 && !this.open.has(pk)) this.say('работа через силу', s.id, `${s.name}: «${l.name}» идёт на ${Math.round(l.run * 100)} % от нормы`, { key: pk, good: out, cause: this.asks(s, out) });
      if (l.run < 1.04) this.open.delete(pk);
      const full = l.mw * l.run * work, need = full * (l.can ?? 1); asked += need; if (onNet) grid.by[l.shed ?? 0] += need; const pw = onNet ? grid.f[l.shed ?? 0] : full > 0 ? clamp(left / (need || full), 0, 1) : 1; left -= need * pw; // a line asks for power only for the work it has material for
      const w = l.run * work * pw; l.due += l.t_day * T * day * w; let q = Math.floor(l.due), lack = null;
      for (const [g, k] of Object.entries(l.in)) { const can = Math.max(0, Math.floor((s.stock[g] - (this.goods[g].vital ? s.folk[g] : 0)) / k)); if (can < q) { q = can; lack = g; } } // the last day of water and food is for people
      for (const [g, k] of Object.entries(l.out)) { if (l.spill?.includes(g)) continue; const can = Math.floor((s.cap[g] - s.stock[g]) / k); if (can < q) { q = Math.max(0, can); lack = 'full'; } }
      const base = l.t_day * T * day; l.due = Math.min(l.due - q, base * 2); l.did = q / Math.max(1, base); if (!lack) l.can = 1; else if (w > 0) l.can = clamp(q / Math.max(1, base * w), 0, 1);
      let i = 0, o = 0;
      for (const [g, k] of Object.entries(l.in)) { const m = Math.round(q * k); const x = Math.min(m, s.stock[g]); s.stock[g] -= x; led.eaten[g] += x; i += x; }
      const outs = Object.entries(l.out); outs.forEach(([g, k]) => { if (l.flex?.[g]) k *= 1 + l.flex[g] * (1 - 2 * s.stock[g] / s.cap[g]); let m = Math.round(q * k); if (!l.dig) m = Math.min(m, i - o); if (l.spill?.includes(g)) m = Math.max(0, Math.min(m, s.cap[g] - s.stock[g])); s.stock[g] += m; o += m; (l.dig ? led.dug : led.made)[g] += m; });
      if (!l.dig) this.sink[l.sink || 'отходы'] = (this.sink[l.sink || 'отходы'] || 0) + (i - o);
      l.sum = (l.sum || 0) + o; l.avg = (l.avg ?? 1) * (1 - h / 24) + l.did * h / 24;
      const k = `stop:${s.id}:${l.id}`, isOpen = this.open.has(k);
      if (!isOpen && l.avg < 0.35 && lack && lack !== 'full') this.say('линия встала', s.id, `${s.name}: «${l.name}» стоит, нет: ${this.goods[lack].name}`, { key: k, good: lack, cause: this.open.get(`low:${s.id}:${lack}`) || this.why(s, lack), people: s.people, data: { line: l.id } });
      else if (!isOpen && l.avg < 0.35 && !lack && pw < 0.5 && l.run > 0.5 && (l.can ?? 1) > 0.5) this.say('линия встала', s.id, `${s.name}: «${l.name}» стоит, нет тока`, { key: k, cause: this.cutOf(s), people: s.people, data: { line: l.id } });
      else if (isOpen && l.ok && (l.avg > 0.6 || (pw > 0.9 && this.events[this.open.get(k) - 1]?.text.endsWith('нет тока')))) this.close(k, 'линия пошла', s.id, `${s.name}: «${l.name}» снова в работе`);
      if (this.hazards && l.hazard !== 0) { const p = R.hazard_day * (l.hazard ?? 1) * day * (l.run > 1.05 ? R.push_risk : 1); if (this.r() < p) this.broke(s, l, l.run > 1.05 ? 'гнали сверх нормы' : R.accidents[Math.floor(this.r() * R.accidents.length)]); }
    }
    if (onNet) grid.by[0] += house; else if (s.power.grid) { let have = mw - asked; grid.by.forEach((q, i) => { asked += q; grid.f[i] = clamp(have / Math.max(1, q), 0, 1); have = Math.max(0, have - q); grid.by[i] = 0; }); grid.mw = mw; } // shed 0 is cut last (people, water, food), 3 first
    s.mw = mw; s.asked = asked; { const q = s.meter ??= [0, 0, 1]; q[0]++; q[1] += asked; if (asked > 0) q[2] = Math.min(q[2], mw / asked); } // the meter of the day: steps, what was asked, the worst share given
    if (asked > mw * 1.001 && !this.open.has(dark)) this.say('ток режут', s.id, `${s.name}: нужно ${Math.round(asked)} МВт, есть ${Math.round(mw)}`, { key: dark, people: s.people, cause: s.gens.map(g => this.open.get(`gen:${s.id}:${g.id}`)).find(Boolean) || this.why(s, s.gens[0]?.fuel) });
    else if (asked < mw * 0.98) this.close(dark, 'ток есть', s.id, `${s.name}: тока снова хватает`);
    if (s.yard && s.stock.hull >= s.yard.launch_t * T) { const kg = s.yard.launch_t * T; s.stock.hull -= kg; led.exported.hull += kg; this.pay('внешний рынок', s.id, kg / T * this.goods.hull.base); this.say('спуск', s.id, `${s.name}: со стапеля сошёл новый гигант, ${s.yard.launch_t.toLocaleString('ru')} т`, { people: s.people }); }
    // people
    const wave = 1 + 0.25 * Math.sin((this.t % 24 - 8) / 24 * 2 * Math.PI); let hard = 0;
    const take = (g, q) => { s.owe[g] += q; const x = Math.min(Math.floor(s.owe[g]), s.stock[g]); s.stock[g] -= x; led.used[g] += x; s.owe[g] -= Math.floor(s.owe[g]); return x; };
    for (const l of s.loops) { this.mend(s, l, h); const back = l.ok ? l.back : l.back_bad; const lost = s.people * l.kg_day * (1 - back) * day * wave; take(l.good, lost * this.cut(s, l.good));
      if (this.hazards && l.ok && this.r() < R.hazard_day * (l.hazard ?? 1) * day) this.broke(s, l, 'забились мембраны'); }
    for (const [g, k] of Object.entries(s.uses || {})) take(g, s.people * k * day * wave * this.cut(s, g));
    for (const g of R.vital) if (s.ration[g]) hard = 1;
    s.strain = clamp(s.strain + (hard ? 1 : -1) * h / R.strain_h, 0, 1);
    // stores, prices, words about them
    for (const g of this.G) {
      if (!s.cap[g]) continue; const fill = s.stock[g] / s.cap[g], b = this.goods[g];
      const goal = b.base * (1 + b.swing * (1 - 2 * fill)) * (b.flat ? 1 : s.made.has(g) ? R.maker : s.needs[g] > 0 ? R.taker : 1); s.price[g] += (goal - s.price[g]) * h / R.price_h;
      const need = this.need(s, g); if (need <= 0) continue; const days = s.stock[g] / need, k = `low:${s.id}:${g}`;
      const low = Math.min(b.low_days ?? R.low_days, 0.35 * s.cap[g] / need);
      s.under[g] = days < low ? (s.under[g] || 0) + h : 0;
      if (!this.open.has(k) && s.under[g] > 6) this.say('нехватка', s.id, `${s.name}: ${b.name}, ${days < 1 / 24 ? 'запас кончился' : 'осталось на ' + (days < 1 ? Math.round(days * 24) + ' ч' : days.toFixed(1) + ' сут')}, цена ${s.price[g] >= b.base ? '+' : '−'}${Math.abs(Math.round((s.price[g] / b.base - 1) * 100))} %`, { key: k, good: g, people: s.people, cause: this.why(s, g), data: { days: +days.toFixed(2), price: Math.round(s.price[g]) } });
      else if (this.open.has(k) && days > low * 1.8) this.close(k, 'запас вернулся', s.id, `${s.name}: ${b.name}, запас снова на ${days.toFixed(1)} сут`, { good: g, people: s.people });
    }
  }
  /** People save water and food when the store runs dry: the rule of the game, softened. */
  cut(s, g) {
    if (!this.d.rules.vital.includes(g)) return s.stock[g] > 0 ? (g === 'meds' ? 1 : s.thrift ?? 1) : 0; // a place without money lives more simply, but not without its medicine
    const days = s.stock[g] / Math.max(1, s.folk[g]), lim = this.d.rules.ration_days, k = `ration:${s.id}:${g}`;
    if (days < lim && !s.ration[g]) { s.ration[g] = true; this.say('норма', s.id, `${s.name}: ${this.goods[g].name} по норме, ${s.people.toLocaleString('ru')} чел.`, { key: k, good: g, people: s.people, cause: this.open.get(`low:${s.id}:${g}`) || this.why(s, g) }); }
    if (days > lim * 2 && s.ration[g]) { s.ration[g] = false; this.close(k, 'норму сняли', s.id, `${s.name}: ${this.goods[g].name} снова без нормы`, { good: g, people: s.people }); }
    return s.ration[g] ? clamp(days / lim, 0.25, 0.8) : 1;
  }

  // ----- ships -----
  fly(h) {
    for (const v of this.ships) {
      if (v.st === 'idle') { v.idle += h; v.left -= h; continue; }
      v.busy += h; if (v.st === 'ask') { this.enter(v, true); if (v.st === 'ask') continue; }
      v.left -= h; let guard = 0;
      while (v.left <= 1e-9 && v.st !== 'ask' && guard++ < 24) { if (v.st !== 'idle') this.next(v); else if (v.left < -0.01) { const left = v.left; this.pick(v); if (v.st === 'idle') break; if (v.st !== 'ask') v.left += left; } else break; }
    }
  }
  /** The giants belong to other systems: what they earn leaves with them. */
  owner(v) { return v.f.foreign ? 'внешний рынок' : 'перевозчики'; }
  /** A ship waits its turn for a berth of its kind. */
  enter(v) {
    const s = this.P[v.at], kind = v.f.berth; if (s.outside) return this.berthed(v, s);
    const q = s.queue[kind] ??= []; if (!q.includes(v)) { q.push(v); v.since = this.t; }
    if (s.closed || q[0] !== v || (s.busy[kind] || 0) >= (s.berths[kind] || 1)) { this.queued(s, kind, q); return; }
    q.shift(); s.busy[kind] = (s.busy[kind] || 0) + 1; v.wait = (v.wait || 0) + this.t - v.since;
    if (!q.length) this.close(`queue:${s.id}:${kind}`, 'очередь прошла', s.id, `${s.name}: очереди нет, ${v.f.name}`);
    this.berthed(v, s);
  }
  /** A berth is free: the next one comes in at once. */
  leave(s, kind) { s.busy[kind]--; const n = s.queue[kind]?.[0]; if (n && !s.closed) this.enter(n); }
  berthed(v, s) {
    const c = v.cargo, th = v.f.th, own = this.owner(v);
    if (v.go === 'load') { // the ship buys what is there, fills its tanks and loads
      const to = this.P[c.to]; let all = 0;
      for (const i of c.items) {
        const kg = s.outside ? i.kg : Math.min(i.kg, s.stock[i.g]);
        if (!s.outside) s.promised[i.g] -= i.kg; if (!to.outside) to.coming[i.g] += kg - i.kg; i.kg = kg; all += kg;
        if (s.outside) this.led.imported[i.g] += kg; else s.stock[i.g] -= kg;
        this.pay(own, s.outside ? 'внешний рынок' : s.id, kg / T * s.price[i.g]); if (s.fee?.[i.g]) this.pay(own, s.id, kg / T * s.fee[i.g]);
      }
      c.items = c.items.filter(i => i.kg > 0); c.kg = all; c.on = true;
      v.thirst = Math.round((v.f.dry_t * T + all) * this.lanes.get(c.from + '>' + c.to).fuel + (v.f.both_ways ? v.f.dry_t * T * this.lanes.get(c.to + '>' + c.from).fuel : 0)); this.tank(v, s); v.st = 'load';
    } else v.st = 'unload';
    v.left += c.kg / T / th + v.f.dock_h;
  }
  queued(s, kind, q) {
    const k = `queue:${s.id}:${kind}`, long = Math.max(3, Math.ceil((s.berths[kind] || 1) * 0.5)), first = this.t - q[0].since;
    if (q.length >= long && first >= (kind === 'truck' ? 1 : 6) && !this.open.has(k)) this.say('очередь', s.id, `${s.name}: ${q.length} судов ждут причала, ${q[0].f.name}`, { key: k, cause: this.open.get(`closed:${s.id}`) || null, people: 0 });
  }
  /** Water is what ships push themselves with: they fill up where they load. */
  tank(v, s) {
    const kg = v.thirst, g = 'water'; if (s.outside) v.thirst = 0; if (!v.thirst) return;
    const keep = Math.round(s.folk[g] * 2), q = Math.max(0, Math.min(kg, s.stock[g] - keep));
    s.stock[g] -= q; this.led.burnt[g] += q; this.pay(this.owner(v), s.id, q / T * s.price[g]); s.poured = (s.poured || 0) + q; v.thirst -= q;
    if (v.thirst > 0) { v.dry = (v.dry || 0) + 1; if (!this.open.has(`dry:${s.id}`)) this.say('нет воды кораблям', s.id, `${s.name}: «${v.name}» ждёт воду в баки`, { key: `dry:${s.id}`, good: g, cause: this.open.get(`low:${s.id}:${g}`) || this.why(s, g) }); }
    else if (this.open.has(`dry:${s.id}`) && !this.ships.some(x => x.thirst && x.at === s.id)) this.close(`dry:${s.id}`, 'вода кораблям есть', s.id, `${s.name}: баки снова наливают без ожидания`);
  }
  next(v) {
    const c = v.cargo, R = this.d.rules, own = this.owner(v);
    if (v.st === 'empty') { v.at = c.from; v.go = 'load'; v.st = 'ask'; return this.enter(v); }
    if (v.st === 'load') {
      const s = this.P[v.at]; if (v.thirst) { this.tank(v, s); if (v.thirst) { v.left = this.h; return; } } if (!s.outside) this.leave(s, v.f.berth); const lane = this.lanes.get(c.from + '>' + c.to);
      v.left += lane.h + (v.f.extra_h || 0); v.st = 'full'; v.at = null; this.raid(v, lane); this.stall(v); return;
    }
    if (v.st === 'full') { if (v.stalled) { if (this.open.has(v.stalled)) this.close(v.stalled, 'дошёл', c.to, `${this.P[c.to].short}: «${v.name}» дошёл`); v.stalled = null; } v.at = c.to; v.go = 'unload'; v.st = 'ask'; return this.enter(v); }
    if (v.st === 'unload') {
      const s = this.P[c.to];
      for (const i of c.items) {
        if (s.outside) this.led.exported[i.g] += i.kg;
        else { const room = Math.min(i.kg, s.cap[i.g] - s.stock[i.g]); s.coming[i.g] -= room; s.stock[i.g] += room; i.rest = i.kg - room; i.kg = room; }
        const sum = Math.round(i.kg / T * s.price[i.g]); this.pay(s.outside ? 'внешний рынок' : s.id, own, sum); if (!s.outside) this.pay(own, 'казна', sum * R.dues);
        const f = this.flow[`${c.from}>${c.to}:${i.g}`] ??= { kg: 0, by: {} }; f.kg += i.kg; f.by[v.f.id] = (f.by[v.f.id] || 0) + i.kg;
      }
      const rest = c.items.filter(i => i.rest > 0);
      if (rest.length) { c.items = rest.map(i => ({ g: i.g, kg: i.rest })); c.kg = c.items.reduce((a, i) => a + i.kg, 0); v.left = this.h; v.full = (v.full || 0) + this.h; const k = `full:${s.id}:${rest[0].g}`; if (v.full > 6 && !this.open.has(k)) this.say('склад полон', s.id, `${s.name}: «${v.name}» не может выгрузиться, ${this.goods[rest[0].g].name}`, { key: k, good: rest[0].g }); return; }
      if (v.full > 6) for (const g of f_goods(v)) this.close(`full:${s.id}:${g}`, 'место есть', s.id, `${s.name}: «${v.name}» выгрузился`); v.full = 0;
      if (!s.outside) this.leave(s, v.f.berth); s.inb[v.f.berth]--;
      const k = `${v.f.id}:${c.from}>${c.to}`; this.trips[k] = (this.trips[k] || 0) + 1; v.trips++; v.cargo = null; v.st = 'idle'; v.left = Math.min(0, v.left);
    }
  }
  /** A ship breaks down on its way: the load comes, but late. */
  stall(v) {
    const p = (v.f.break_day ?? this.d.rules.ship_break_day) / Math.max(0.05, this.trips_day(v)); if (!this.hazards || this.r() >= p || !v.cargo.items.length) return;
    const c = v.cargo, g = c.items.reduce((a, b) => a.kg > b.kg ? a : b).g, h = this.d.rules.ship_mend_h * (0.5 + this.r()), to = this.P[c.to]; v.left += h;
    v.stalled = c.kg > (to.needs?.[g] + (to.through?.[g] || 0) * T) * 0.1 ? `late:${c.to}:${g}` : `slow:${v.id}`; this.say('сломан в пути', c.to, `${this.P[c.from].short} — ${to.short}: «${v.name}» встал на ${Math.round(h)} ч, везёт ${Math.round(c.kg / T).toLocaleString('ru')} т, ${this.goods[g].name}`, { key: v.stalled, good: g, people: to.people, data: { ship: v.id } });
  }
  /** 0.2 when the purse of the gang is full, 3 when it is empty. */
  hunger() { const G = this.d.gang; return clamp(3 - 2.8 * this.money['«Ржавые»'] / (G.people * G.cr_day * G.rest_days), 0.2, 3); }
  trips_day(v) { return this.t > 48 ? v.trips / (this.t / 24) : 24 / (v.f.round_h || 12) * 2; }
  raid(v, lane) {
    const R = this.d.rules, c = v.cargo; if (!this.hazards || !lane.danger || v.f.guarded || !c.items.length) return;
    const greed = Math.min(3, c.items.reduce((a, i) => a + i.kg / T * this.goods[i.g].base, 0) / this.d.gang.fat_cr);
    if (this.r() >= lane.danger * this.hunger() * greed * (v.tip > this.t ? 8 : 1)) return; /* v.tip: somebody told the gang when it goes, outpost.mjs */ const i = c.items.reduce((a, b) => a.kg > b.kg ? a : b), kg = Math.round(i.kg * R.raid_part), to = this.P[c.to];
    i.kg -= kg; c.kg -= kg; to.coming[i.g] -= kg; this.loot[i.g] += kg; this.robbed = (this.robbed || 0) + kg; v.left += R.raid_h * (lane.road ? 0.2 : 1);
    const key = `raid:${c.to}:${i.g}`;
    const id = this.say('налёт', c.to, `${this.P[c.from].short} — ${to.short}: ограбили «${v.name}», отняли ${(kg / T).toFixed(1)} т, ${this.goods[i.g].name}`, { good: i.g, people: to.people, key: kg > (to.needs[i.g] + (to.through?.[i.g] || 0) * T || to.cap[i.g] * 0.4) * 0.05 ? key : null, data: { ship: v.id } });
    if (lane.road) (this.robs ??= []).push({ day: this.t / 24, id }); this.raids = (this.raids || 0) + 1; (this.fresh ??= []).push({ t: this.t, key });
  }
  /** Each free ship takes the haul that pays best for its hour; what people drink and eat goes first. */
  dispatch() {
    const R = this.d.rules; this.fresh = (this.fresh || []).filter(x => { if (this.t - x.t < 24) return true; if (this.open.has(x.key)) { this.ended.set(x.key, { id: this.open.get(x.key), t: this.t }); this.open.delete(x.key); } return false; });
    for (const v of this.ships) if (v.st === 'idle' && v.left <= 0) this.pick(v);
  }
  /** Water for a trip without a load, kg. */
  empty(v, to) { return v.f.both_ways ? 0 : Math.round(v.f.dry_t * T * this.lanes.get(v.at + '>' + to).fuel); }
  /** What a kind of ship may carry and where: this never changes, so it is found once. */
  menu(f) {
    if (f.menu) return f.menu; const out = [];
    for (const key of f.routes === 'roads' ? this.roads : f.routes) {
      const lane = this.lanes.get(key); if (!lane) throw new Error('no lane ' + key); const a = this.P[lane.from], b = this.P[lane.to], goods = [];
      for (const g of f.carries) {
        if (a.outside ? !a.sells.includes(g) : !(a.gives[g] || a.hub?.includes(g))) continue;
        if (b.outside ? !b.buys.includes(g) : !b.cap[g] || b.gives[g]) continue;
        if (b.hub?.includes(g) && (a.hub?.includes(g) || (!lane.road && b.needs[g] <= 0))) continue; // a hub gathers from its own roads
        const need = b.outside ? 1 : b.needs[g] + (b.through?.[g] || 0) * T; if (need > 0) if (!f.never?.includes(`${key}:${g}`)) goods.push({ g, need });
      }
      if (goods.length) out.push({ lane, a, b, goods });
    }
    return f.menu = out;
  }
  pick(v) {
    if (v.held > this.t) { v.left = 1; return; }
    const R = this.d.rules; {
      let best = null; const f = v.f, full = f.cap_t * T;
      for (const { lane, a, b, goods } of this.menu(f)) {
        if (a.closed || b.closed || a.taken || b.taken || (!b.outside && (b.inb?.[f.berth] || 0) >= (b.berths[f.berth] || 1) * 2 + 1)) continue;
        const back = v.at === a.id ? 0 : (this.lanes.get(v.at + '>' + a.id)?.h ?? null); if (back === null || (f.liner && back > 0)) continue; if (back > 0) { const s = this.P[v.at]; const fuel = s.outside ? 0 : this.empty(v, a.id); if (fuel > 0 && fuel > s.stock.water - s.folk.water * 2) continue; }
        const list = []; let vital = false, soon = false;
        for (const { g, need } of goods) {
          const want = b.outside ? Infinity : b.cap[g] * 0.92 + (b.strict ? 0 : need * (lane.h + (f.extra_h || 0) + full / T / f.th) / 24) - b.stock[g] - b.coming[g]; if (want < 1) continue; // strict: a store that uses nothing itself orders only what fits today (hub.mjs)
          const can = a.outside ? Infinity : a.stock[g] - a.promised[g] - Math.min(a.needs[g] * R.keep_days, a.cap[g] * 0.45); if (can < 1) continue;
          const cover = b.outside ? 99 : (b.stock[g] + b.coming[g]) / need, o = this.goods[g], urge = Math.max(0, 1 - cover / R.urgent_days);
          const worth = b.price[g] - a.price[g] + o.base * urge * (o.vital ? 4 : 1); if (worth <= 0) continue;
          if (b.needs[g] > 0 && cover < Math.min(R.urgent_days / 2, 0.4 * b.cap[g] / need)) { // a small store is not an emergency by itself
            soon = true; if (o.vital) vital = true; }
          list.push({ g, kg: Math.floor(Math.min(want, can, o.vital || b.outside ? Infinity : Math.max(need * 6, full * 0.2))), worth });
        }
        if (!list.length) continue; list.sort((x, y) => y.worth - x.worth); let left = full, sum = 0; const items = [];
        for (const x of list) { const kg = Math.min(left, x.kg); if (kg < 1) continue; items.push({ g: x.g, kg }); left -= kg; sum += kg / T * x.worth; if (left < 1) break; }
        const kg = full - left; if (kg < full * (vital ? 0.02 : soon ? 0.1 : f.min_load ?? R.min_load)) continue;
        const time = back + lane.h + (f.extra_h || 0) + 2 * (f.dock_h + kg / T / f.th) + 0.05, score = (sum - (f.dry_t + kg / T) * lane.fuel * (a.outside ? 0 : a.price.water)) / time * (soon ? 4 : 1);
        if (score > 0 && (!best || score > best.score)) best = { score, lane, items, kg, back };
      }
      if (!best) { v.left = f.cap_t < 30 ? this.h : 1; return; }
      const { lane, items, kg, back } = best; v.cargo = { from: lane.from, to: lane.to, items, kg, on: false }; v.left = 0; { const b = this.P[lane.to]; (b.inb ??= {})[f.berth] = (b.inb[f.berth] || 0) + 1; }
      for (const i of items) { if (!this.P[lane.from].outside) this.P[lane.from].promised[i.g] += i.kg; if (!this.P[lane.to].outside) this.P[lane.to].coming[i.g] += i.kg; }
      if (back > 0) { v.thirst = this.empty(v, lane.from); this.tank(v, this.P[v.at]); v.left = back; v.st = 'empty'; } else { v.go = 'load'; v.st = 'ask'; this.enter(v); }
    }
  }
  /** The gang takes a mine when it has robbed well and the post is short of charges; the post takes it back when it has them. */
  gang() {
    const G = this.d.gang; if (!G || !this.hazards) return; this.fence(G); const m = this.P[G.takes], post = this.P[G.post], day = this.t / 24; this.robs = (this.robs || []).filter(x => day - x.day < 10);
    if (!m.taken && this.r() < G.chance_day * this.robs.length * (this.hunger() > 1 ? 1.5 : 1) * (post.stock.ammo < G.fight_t * T ? 3 : 1)) { m.taken = true; const c = post.stock.ammo < G.fight_t * T ? this.open.get(`low:${post.id}:ammo`) : null; this.say('захват', m.id, `${m.name}: захвачен «Ржавыми» после ${this.robs.length} налётов за десять суток`, { key: `taken:${m.id}`, people: m.people, cause: c || this.robs.at(-1)?.id || null }); }
    else if (m.taken && post.stock.ammo >= G.fight_t * T && this.r() < G.win_day) { post.stock.ammo -= G.fight_t * T; this.led.used.ammo += G.fight_t * T; m.taken = false; this.close(`taken:${m.id}`, 'отбили', m.id, `${m.name}: «Кордон» отбил рудник, ушло ${G.fight_t} т зарядов`); }
  }
  /** Loot is sold through the market of the settlement at half price; the gang spends what it needs a day there too. */
  fence(G) {
    const s = this.P[G.fence]; this.pay('«Ржавые»', s.id, Math.min(this.money['«Ржавые»'], G.people * G.cr_day));
    for (const g of this.G) { const kg = Math.min(this.loot[g], Math.max(0, s.cap[g] - s.stock[g])); if (kg <= 0) continue; this.loot[g] -= kg; s.stock[g] += kg; this.pay(s.id, '«Ржавые»', kg / T * s.price[g] * G.half); const f = this.flow[`rust>${s.id}:${g}`] ??= { kg: 0, by: {} }; f.kg += kg; f.by.rust = (f.by.rust || 0) + kg; }
  }
  /** Money that goes by itself every day: the profit to the owner, the wages of those who fly to work. */
  payday() {
    for (const s of Object.values(this.P)) { if (s.owner && this.money[s.id] > 0) this.pay(s.id, s.owner, this.money[s.id]); if (s.kept_by && this.money[s.id] < 0) this.pay(s.kept_by, s.id, -this.money[s.id]); }
    for (const p of this.d.passengers) this.pay(p.b, p.a, p.people_day * p.wage_cr);
  }
  /** What a place has of its own: the money and the transit in its stores, which it only passes on. */
  own(s) { return this.money[s.id] + this.G.reduce((a, g) => a + (this.goods[g].flat ? s.stock[g] / T * this.goods[g].base : 0), 0); }
  /** No money, and people buy fewer things and the yard builds more slowly; what they drink and eat is not touched. Those who have an owner or a keeper live on his purse. */
  budgets() {
    const R = this.d.rules; if (!R.budget_days) return;
    for (const s of Object.values(this.P)) {
      if (s.outside || s.owner || s.kept_by) continue; const spend = this.G.reduce((a, g) => a + (this.goods[g].flat ? 0 : s.needs[g] / T * this.goods[g].base), 0), own = this.own(s); s.saved ??= own - R.budget_reserve * spend; const purse = own - s.saved, k = `poor:${s.id}`;
      s.thrift = clamp(1 + purse / (R.budget_days * spend), R.budget_floor, 1);
      if (s.thrift < 0.9 && !this.open.has(k)) this.say('денег нет', s.id, `${s.name}: денег нет, берут на ${Math.round((1 - s.thrift) * 100)} % меньше`, { key: k, people: s.people, cause: this.open.get('closed:out') || this.open.get('closed:arch') || this.open.get(`closed:${s.id}`) || this.ended.get('closed:out')?.id || this.ended.get('closed:arch')?.id || null });
      else if (s.thrift > 0.97) this.close(k, 'деньги есть', s.id, `${s.name}: деньги снова есть`, { people: s.people });
    }
  }
  endDay() {
    this.payday(); this.budgets(); this.gang();
    // what the carriers earned over their reserve goes to the towns by their people, the treasury too
    const all = Object.values(this.P).filter(p => !p.outside), n = all.reduce((a, p) => a + p.people, 0);
    for (const who of ['перевозчики', 'казна']) { const m = Math.trunc(this.money[who] * 0.1); if (m === 0) continue; let left = m; all.forEach((p, i) => { const x = i === all.length - 1 ? left : Math.trunc(m * p.people / n); left -= x; this.pay(who, p.id, x); }); }
    const row = { day: Math.round(this.t / 24), stock: {}, price: {}, money: { ...this.money }, trips: { ...this.trips }, mw: {}, run: {} };
    for (const p of all) { row.strain ??= {}; if (p.strain > 0) row.strain[p.id] = +p.strain.toFixed(2); row.stock[p.id] = {}; row.price[p.id] = {}; for (const g of this.G) if (p.cap[g]) { row.stock[p.id][g] = p.stock[g]; row.price[p.id][g] = Math.round(p.price[g]); } { const q = p.meter || [1, 0, 1]; row.mw[p.id] = [Math.round(q[1] / q[0]), Math.round(p.mw), +Math.min(1, q[2]).toFixed(3)]; p.meter = null; } for (const l of p.lines) row.run[`${p.id}.${l.id}`] = +(l.avg ?? 0).toFixed(2); }
    this.day.push(row);
  }
  /** Live for some days first, then call the moment day 0 and open the books anew. */
  warm(days) {
    const shocks = this.shocks; this.shocks = []; this.run(days); this.shocks = shocks; const old = new Set(this.open.values()), keep = this.events.filter(e => old.has(e.id)), ids = new Map(keep.map((e, i) => [e.id, i + 1]));
    this.before = keep.length; this.events = keep.map(e => ({ ...e, id: ids.get(e.id), t: +(e.t - this.t).toFixed(2), cause: ids.get(e.cause) || null })); for (const [k, v] of this.open) this.open.set(k, ids.get(v));
    this.ended.clear(); this.robs = []; for (const x of this.fresh || []) x.t -= this.t; for (const p of Object.values(this.P)) { p.saved = p.thrift = undefined; /* the purse is counted from day 0 */ if (p.closed) p.closed -= this.t; for (const q of Object.values(p.queue)) for (const v of q) v.since -= this.t; for (const l of p.lines) l.sum = 0; p.poured = 0; }
    this.t = 0; this.start = this.held(); for (const k in this.led) this.led[k] = this.zero(); this.sink = {}; this.flow = {}; this.trips = {}; this.day = []; this.raids = 0; this.robbed = 0; this.turn = {}; const purse = this.money['«Ржавые»']; for (const k in this.money) this.money[k] = 0; this.money['«Ржавые»'] = purse; this.money['внешний рынок'] = -purse; for (const v of this.ships) { v.busy = v.idle = v.trips = 0; v.wait = 0; v.dry = 0; }
    return this;
  }
  run(days) { const n = Math.round(days * 24 / this.h); for (let i = 0; i < n; i++) this.step(); return this; }

  /** Every kilogram: what was and came against what is and went. All zeros, or the model lies. */
  ledger() {
    const now = this.held(), L = this.led, gap = {};
    for (const g of this.G) gap[g] = this.start[g] + L.dug[g] + L.made[g] + L.imported[g] - L.eaten[g] - L.used[g] - L.burnt[g] - L.lost[g] - L.exported[g] - now[g];
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    return { gap, waste: sum(L.eaten) - sum(L.made) - sum(this.sink), money: sum(this.money) };
  }
}
