// Rotating hangars of the city: a small discrete-event model.
//   node run.mjs            the chosen layout against the criteria of README.md
//   node run.mjs size       the fewest gates, trolleys and boxes per place
// Times are seconds, rates are per hour. SRC: a source in the plan; GUESS: ours.

// ---- the physics of one lift: depth, speed, acceleration (GUESS: 2 m/s; a carrier's lift 0.6 m/s, a mine hoist up to 18 m/s, SRC)
const ride = (depth, v, a) => depth / v + v / a;
const S = {approach: 45, clamp: 10, ride: ride(40, 2, 0.5), swap: 12, leave: 35, clear: 20};
const L = {approach: 90, clamp: 20, ride: ride(60, 1.5, 0.3), swap: 25, leave: 60, clear: 120};
const HEADWAY = 60; // SRC: between small craft on one line (Gatwick, ПВ-057)
// ---- who flies: the stay in the box, the stay in a cell (GUESS)
const KIND = {
  shuttle: {box: 8 * 60, cell: 0}, // people off, people on
  cargo: {box: 30 * 60, cell: 0}, // four tonnes by the freight lift
  own: {box: 6 * 60, cell: 3 * 3600, out: 5 * 60}, // a player or a resident: out of the ship, then it is parked
  heavy: {box: 60 * 60, cell: 0},
};
// ---- arrivals per hour in an ordinary day hour, 140 in all (GUESS)
export const PLACES = {
  strelka: {name: 'Стрелка, под портом', in: {shuttle: 34, own: 13, cargo: 8}, gates: 6, ways: 3, trolleys: 10, boxes: 52, cells: 120},
  span2: {name: 'торговый корпус над расколом', in: {shuttle: 16, own: 2, cargo: 4}, gates: 3, ways: 2, trolleys: 5, boxes: 24, cells: 30},
  anvil3: {name: 'жилая громада', in: {shuttle: 20, own: 6}, gates: 3, ways: 2, trolleys: 5, boxes: 24, cells: 60},
  cascade0: {name: 'главный дом «Каскада»', in: {shuttle: 14, own: 4}, gates: 3, ways: 1, trolleys: 6, boxes: 22, cells: 40},
  slab0: {name: 'главный склад', in: {shuttle: 2, cargo: 8}, gates: 2, ways: 1, trolleys: 3, boxes: 20, cells: 10},
  gate0: {name: 'мегадок', in: {shuttle: 4, heavy: 5}, gates: 3, ways: 2, trolleys: 4, boxes: 26, cells: 10, big: true},
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pct = (v, p) => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** One place for `hours`; the first two hours only warm it up. rate(t) multiplies the arrivals. */
export function run(P, {seed = 1, hours = 12, rate = () => 1, gatesOut = 0, trolleysOut = 0, book = true, slow = 1} = {}) {
  const R = rng(seed), T = Object.fromEntries(Object.entries(P.big ? L : S).map(([k, v]) => [k, v * slow])), END = hours * 3600, WARM = 2 * 3600;
  const heap = []; let seq = 0, now = 0;
  const at = (t, f) => { heap.push([t, seq++, f]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] < heap[i][0] || (heap[p][0] === heap[i][0] && heap[p][1] < heap[i][1])) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const next = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; const less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); if (c + 1 < heap.length && less(heap[c + 1], heap[c])) c++; if (less(heap[i], heap[c])) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
  const G = P.gates - gatesOut, sky = [], ready = [], jobs = [], wayAt = Array(P.ways).fill(-1e9);
  const gate = Array.from({length: G}, (_, i) => ({way: i % P.ways, up: true, busy: false, stand: 0, out: 0, idleAt: 0}));
  let trolleys = P.trolleys - trolleysOut, boxes = P.boxes, cells = P.cells, booked = 0;
  const out = {wait: [], call: [], moves: 0, asked: 0, landed: 0, boxPeak: 0, cellPeak: 0, busy: 0, skyWait: 0}, log = (t) => t >= WARM && t < END;
  let last = 0; const count = () => { if (log(now)) out.moves++; if (now >= END - 3600 && now < END) last++; }; // `last`: moves of the last hour
  const mark = () => { out.boxPeak = Math.max(out.boxPeak, (P.boxes - boxes) / P.boxes); out.cellPeak = Math.max(out.cellPeak, (P.cells - cells) / P.cells); };
  const spin = (g, t, f) => { g.busy = true; if (log(now)) out.busy += t; at(now + t, () => { g.busy = false; f(); kick(); }); };
  // a trolley job: {need(): can it start, start(), time, done()}
  const drive = (time, need, start, done, first = false) => { jobs[first ? 'unshift' : 'push']({time, need, start, done}); };
  const near = () => 50 + 40 * R(), far = () => 70 + 60 * R(), BACK = 40;

  function toBox(s, g) { // from the lift's stand to a box
    drive(near(), () => boxes > 0, () => { boxes--; if (book) booked--; g.stand = 0; mark(); }, () => {
      const k = KIND[s.kind], stay = k.box * (0.7 + 0.6 * R());
      at(now + stay, () => { if (!k.cell) return toGate(s); drive(far(), () => cells > 0, () => { cells--; mark(); }, () => { boxes++; const lie = -Math.log(1 - R()) * k.cell; at(now + lie, () => { const call = now; drive(far(), () => boxes - booked > 0, () => { boxes--; mark(); }, () => { cells++; if (log(call)) out.call.push(now - call); at(now + k.out * (0.7 + 0.6 * R()), () => { toGate(s); kick(); }); }, true); kick(); }); }); kick(); });
    });
  }
  function toGate(s) { // from a box to the stand of the freest gate
    let g = null; const pick = () => { g = gate.filter((x) => x.out === 0).sort((a, b) => a.busy - b.busy || a.idleAt - b.idleAt)[0]; return !!g; };
    drive(near(), pick, () => { g.out = 1; }, () => { boxes++; g.out = 2; ready.push(s); });
  }
  function kick() {
    for (let i = 0; i < jobs.length && trolleys > 0;) { const j = jobs[i]; if (!j.need()) { i++; continue; } jobs.splice(i, 1); trolleys--; j.start(); at(now + j.time, () => { j.done(); kick(); }); at(now + j.time + BACK, () => { trolleys++; kick(); }); i = 0; }
    for (const g of gate) {
      if (g.busy) continue;
      const land = sky.length && (!book || boxes - booked > 0); // nobody can come down: let those who leave go
      if (g.up && land && wayAt[g.way] + HEADWAY <= now) { // a ship comes down: first the right to a box, then the way
        const s = sky.shift(); wayAt[g.way] = now; if (book) booked++; if (log(s.t)) { out.wait.push(now - s.t); out.landed++; }
        spin(g, T.approach + T.clamp + T.ride, () => { g.up = false; count(); g.load = s; });
      } else if (!g.up && g.load) { if (!g.stand) { const s = g.load; g.load = null; g.stand = 1; g.fresh = true; toBox(s, g); spin(g, T.swap, () => {}); } } // the stand must be free
      else if (!g.up && g.out === 2) spin(g, T.ride + T.leave + T.clear, () => { g.up = true; g.out = 0; g.idleAt = now; count(); });
      else if (!g.up && !(g.out === 1 && !land)) spin(g, T.ride, () => { g.up = true; g.idleAt = now; });
      else if (g.up && !land && g.out === 2) spin(g, T.ride + T.swap, () => { g.up = false; });
    }
    for (let w = 0; w < P.ways; w++) if (sky.length && wayAt[w] + HEADWAY > now && !(wake[w] > now)) { wake[w] = wayAt[w] + HEADWAY; at(wake[w], kick); }
  }
  const wake = Array(P.ways).fill(0);
  for (const [kind, n] of Object.entries(P.in)) { const top = 1.6; let t = 0; for (;;) { t += -Math.log(1 - R()) * 3600 / (n * top); if (t > END) break; if (R() < rate(t) / top) { const s = {kind, t}; at(t, () => { if (log(now)) out.asked++; sky.push(s); kick(); }); } } }
  while (heap.length && heap[0][0] <= END + 1800) { const [t, , f] = next(); now = t; f(); }
  const H = hours - 2;
  return {...out, perHour: out.moves / H, last, load: out.busy / (G * H * 3600), left: sky.length};
}

const many = (P, o, n = 20) => { const r = Array.from({length: n}, (_, i) => run(P, {...o, seed: 11 + i * 7})); const w = r.flatMap((x) => x.wait), c = r.flatMap((x) => x.call); return {mean: mean(w), p95: pct(w, 0.95), max: Math.max(0, ...w), call: pct(c, 0.95), callMean: mean(c), perHour: mean(r.map((x) => x.perHour)), load: mean(r.map((x) => x.load)), box: pct(r.map((x) => x.boxPeak), 0.95), cell: pct(r.map((x) => x.cellPeak), 0.95), pass: mean(r.map((x) => x.landed)) / mean(r.map((x) => x.asked)), left: mean(r.map((x) => x.left)), w, c}; };

// the peak of 400/h is held for ten hours: harder than one hour of it
if (process.argv[2] === 'size') {
  const only = process.argv[3];
  for (const [id, P] of Object.entries(PLACES)) {
    if (only && id !== only) continue;
    const ok = (p) => { const a = many(p, {}, 8); if (!(a.mean <= 60 && a.p95 <= 180 && a.call <= 180)) return false; const c = many(p, {rate: () => 1.43}, 8); if (!(c.p95 <= 300 && Math.max(c.box, c.cell) <= 0.9)) return false; return many(p, {gatesOut: 1}, 8).p95 <= 300; };
    const fit = (p, k, step) => { while (p[k] > step && ok({...p, [k]: p[k] - step})) p = {...p, [k]: p[k] - step}; return p; };
    let p = null; for (let g = 2; g <= 12 && !p; g++) { const q = {...P, gates: g, ways: Math.min(P.ways, g), trolleys: 30, boxes: 60, cells: 300}; if (ok(q)) p = q; }
    if (!p) { console.log(id, 'no fit'); continue; }
    p = fit(p, 'boxes', 1); p = fit(p, 'cells', 10); const boxes = p.boxes; p = fit({...p, boxes: Math.ceil(boxes * 1.15)}, 'trolleys', 1);
    console.log(`${id}: gates ${p.gates}, boxes ${p.boxes} (${boxes} with plenty of trolleys), cells ${p.cells}, trolleys ${p.trolleys}`);
  }
} else if (process.argv[2] === 'jam') { // is the promise of a box needed?
  for (const boxes of [18, 22, 26, 30]) for (const book of [false, true]) { const r = Array.from({length: 40}, (_, i) => run({...PLACES.strelka, boxes}, {seed: 5 + i, rate: () => 1.43, book})); console.log(`boxes ${boxes} booking ${book ? 'yes' : 'no '}: stopped dead in ${r.filter((x) => x.last === 0).length} runs of 40, moves/h ${mean(r.map((x) => x.perHour)).toFixed(0)}`); }
} else if (process.argv[2] === 'slow') { // our times are guesses: what if the gate works slower
  for (const slow of [1, 1.33, 1.5, 2]) for (const [c, o] of [['plateau', {}], ['one gate out', {gatesOut: 1}], ['peak', {rate: () => 1.43}]]) { const r = Object.entries(PLACES).map(([id, P]) => [id, many(P, {...o, slow}, 8)]), w = r.flatMap(([, x]) => x.w); console.log(`slower x${slow} ${c}: p95 ${(pct(w, 0.95) / 60).toFixed(1)} min, worst place ${r.map(([id, x]) => [id, x.p95 / 60]).sort((a, b) => b[1] - a[1])[0].map((v) => (v.toFixed ? v.toFixed(1) : v)).join(' ')}`); }
} else if (process.argv[2] === 'steps') { // how many ships in the sky each step of the building can feed: K1 and K3
  const mix = {shuttle: 0.64, own: 0.18, cargo: 0.18}, most = (gates, ways) => { let best = 0, full = 0; for (let n = 4; n < 200; n += 2) { const P = {in: Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, v * n])), gates, ways, trolleys: 40, boxes: 120, cells: 600}, a = many(P, {}, 8), b = many(P, {gatesOut: 1}, 8); if (a.mean > 60 || a.p95 > 180) break; full = n; if (b.p95 > 300) continue; best = n; } return [best, full]; };
  for (const [g, w] of [[2, 1], [3, 2], [4, 2], [6, 3], [8, 3]]) { const [n, all] = most(g, w); console.log(`gates ${g}, ways ${w}: with a gate to spare ${2 * n} moves/h, ${(2 * n * 6.43 / 60).toFixed(1)} ships in the sky; all gates needed ${2 * all} moves/h, ${(2 * all * 6.43 / 60).toFixed(1)}`); }
} else if (!process.argv[2]) {
  const f = (x) => (x / 60).toFixed(1);
  for (const [c, o] of Object.entries({'plateau 280/h': () => ({}), 'peak 400/h': () => ({rate: () => 1.43}), 'one gate out': () => ({gatesOut: 1}), 'half the trolleys out': (P) => ({trolleysOut: Math.floor(P.trolleys / 2)}), 'peak without booking': () => ({rate: () => 1.43, book: false})})) {
    console.log(`\n${c}`); const all = [], calls = []; let sum = 0;
    for (const [id, P] of Object.entries(PLACES)) { const r = many(P, o(P)); all.push(...r.w); calls.push(...r.c); sum += r.perHour; console.log(`  ${id.padEnd(9)} moves/h ${r.perHour.toFixed(0).padStart(4)}  wait mean ${f(r.mean)} p95 ${f(r.p95)} max ${f(r.max)} min  call p95 ${f(r.call)}  gate load ${(r.load * 100).toFixed(0)}%  box ${(r.box * 100).toFixed(0)}% cell ${(r.cell * 100).toFixed(0)}%  landed ${(r.pass * 100).toFixed(0)}%`); }
    console.log(`  all       moves/h ${sum.toFixed(0)}  wait mean ${f(mean(all))} p95 ${f(pct(all, 0.95))} min  call p95 ${f(pct(calls, 0.95))} min`);
  }
}
