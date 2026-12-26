// Locks and boxes of the small ships' docks: a small discrete-event model.
//   node run.mjs          the chosen docks against the criteria of stations.json
//   node run.mjs size     the fewest locks, boxes and trolleys per dock
//   node run.mjs slow     what if our seconds are wrong: the lock works slower
// The engine is the city's: docs/research/notes/city-hangars/run.mjs, branch
// claude/2026-12-24-city-hangars. New here: there is no air outside, so the gate
// is a lock. A ship on its way down waits for the roof and the air, on its way up
// for the pumps. Times are seconds, rates per hour; every number is a GUESS.
import {pathToFileURL} from 'node:url';

export const TIMES = {approach: 45, clamp: 10, roof: 12, fill: 30, pump: 75, depth: 40, speed: 2, pull: 0.5, swap: 12, leave: 35, clear: 20};
const ride = TIMES.depth / TIMES.speed + TIMES.speed / TIMES.pull;
export const S = {approach: TIMES.approach, clamp: TIMES.clamp, down: TIMES.roof + TIMES.fill + ride, up: ride + TIMES.pump + TIMES.roof, swap: TIMES.swap, leave: TIMES.leave, clear: TIMES.clear, ride};
/** one ship in, another out */
export const CYCLE = S.approach + S.clamp + S.down + S.swap + S.up + S.leave + S.clear;
const HEADWAY = 60; // between small craft on one line, as in the city
// ---- the stay in the box, the stay in the garage
const KIND = {
  own: {box: 6 * 60, cell: 3 * 3600, out: 5 * 60}, // out of the ship, then it is parked
  cargo: {box: 40 * 60, cell: 0}, // one cassette of 32 SCU off, one on
  shuttle: {box: 15 * 60, cell: 0}, // 40 seats, only in the Port
};
// ---- arrivals per hour in an ordinary hour
export const PLACES = {
  A: {name: 'причал А (Б такой же)', in: {own: 15, cargo: 7.5}, gates: 6, ways: 2, trolleys: 6, boxes: 36, cells: 800},
  port: {name: 'причал «Порта»', in: {own: 5, cargo: 3, shuttle: 1}, gates: 4, ways: 1, trolleys: 3, boxes: 20, cells: 40},
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pct = (v, p) => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** One place for `hours`; the first two hours only warm it up. rate(t) multiplies the arrivals. */
export function run(P, {seed = 1, hours = 12, rate = () => 1, gatesOut = 0, trolleysOut = 0, book = true, slow = 1} = {}) {
  const R = rng(seed), T = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v * slow])), END = hours * 3600, WARM = 2 * 3600;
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
        spin(g, T.approach + T.clamp + T.down, () => { g.up = false; count(); g.load = s; });
      } else if (!g.up && g.load) { if (!g.stand) { const s = g.load; g.load = null; g.stand = 1; g.fresh = true; toBox(s, g); spin(g, T.swap, () => {}); } } // the stand must be free
      else if (!g.up && g.out === 2) spin(g, T.up + T.leave + T.clear, () => { g.up = true; g.out = 0; g.idleAt = now; count(); });
      else if (!g.up && !(g.out === 1 && !land)) spin(g, T.up, () => { g.up = true; g.idleAt = now; });
      else if (g.up && !land && g.out === 2) spin(g, T.down + T.swap, () => { g.up = false; });
    }
    for (let w = 0; w < P.ways; w++) if (sky.length && wayAt[w] + HEADWAY > now && !(wake[w] > now)) { wake[w] = wayAt[w] + HEADWAY; at(wake[w], kick); }
  }
  const wake = Array(P.ways).fill(0);
  for (const [kind, n] of Object.entries(P.in)) { const top = 1.6; let t = 0; for (;;) { t += -Math.log(1 - R()) * 3600 / (n * top); if (t > END) break; if (R() < rate(t) / top) { const s = {kind, t}; at(t, () => { if (log(now)) out.asked++; sky.push(s); kick(); }); } } }
  while (heap.length && heap[0][0] <= END + 1800) { const [t, , f] = next(); now = t; f(); }
  const H = hours - 2;
  return {...out, perHour: out.moves / H, last, load: out.busy / (G * H * 3600), left: sky.length};
}

export const many = (P, o, n = 20) => { const r = Array.from({length: n}, (_, i) => run(P, {...o, seed: 11 + i * 7})); const w = r.flatMap((x) => x.wait), c = r.flatMap((x) => x.call); return {mean: mean(w), p95: pct(w, 0.95), max: Math.max(0, ...w), call: pct(c, 0.95), callMean: mean(c), perHour: mean(r.map((x) => x.perHour)), load: mean(r.map((x) => x.load)), box: pct(r.map((x) => x.boxPeak), 0.95), cell: pct(r.map((x) => x.cellPeak), 0.95), pass: mean(r.map((x) => x.landed)) / mean(r.map((x) => x.asked)), left: mean(r.map((x) => x.left)), w, c}; };

const f = (x) => (x / 60).toFixed(1), PEAK = 1.43;
const CASES = {'обычный час': () => ({}), 'час пик': () => ({rate: () => PEAK}), 'один шлюз стоит': () => ({gatesOut: 1}), 'пара шлюзов стоит': () => ({gatesOut: 2}), 'шлюз стоит в час пик': () => ({gatesOut: 1, rate: () => PEAK}), 'половина тележек стоит': (P) => ({trolleysOut: Math.floor(P.trolleys / 2)}), 'час пик без брони': () => ({rate: () => PEAK, book: false})};
/** every case of one dock, minutes and shares */
export const report = (P, n = 20) => Object.fromEntries(Object.entries(CASES).map(([c, o]) => { const r = many(P, o(P), n); return [c, {mean: r.mean / 60, p95: r.p95 / 60, call: r.call / 60, load: r.load, box: r.box, pass: r.pass, perHour: r.perHour}]; }));
const ok = (p) => { const a = many(p, {}, 8); if (!(a.mean <= 60 && a.p95 <= 180 && a.call <= 180)) return false; const c = many(p, {rate: () => PEAK}, 8); return c.p95 <= 300 && c.box <= 0.9 && many(p, {gatesOut: 1}, 8).p95 <= 300; };
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const word = process.argv[2];
  if (word === 'size') for (const [id, P] of Object.entries(PLACES)) {
    const fit = (p, k) => { while (p[k] > 1 && ok({...p, [k]: p[k] - 1})) p = {...p, [k]: p[k] - 1}; return p; };
    let p = null; for (let g = 1; g <= 12 && !p; g++) { const q = {...P, gates: g, ways: Math.min(P.ways, g), trolleys: 30, boxes: 60}; if (ok(q)) p = q; }
    if (!p) { console.log(id, 'no fit'); continue; }
    p = fit(p, 'boxes'); const boxes = p.boxes; p = fit({...p, boxes: Math.ceil(boxes * 1.15)}, 'trolleys');
    console.log(`${id}: locks ${p.gates}, boxes ${p.boxes} (${boxes} with plenty of trolleys), trolleys ${p.trolleys}`);
  } else if (word === 'slow') for (const slow of [1, 1.25, 1.5, 2]) for (const [id, P] of Object.entries(PLACES)) console.log(`x${slow} ${id}: p95 ${f(many(P, {slow}, 8).p95)} min, one lock out ${f(many(P, {slow, gatesOut: 1}, 8).p95)}, peak ${f(many(P, {slow, rate: () => PEAK}, 8).p95)}`);
  else { console.log(`cycle ${CYCLE} s, ${(3600 / CYCLE).toFixed(1)} ships in and out per lock per hour`); for (const [id, P] of Object.entries(PLACES)) { console.log(`\n${id}, ${P.name}`); for (const [c, r] of Object.entries(report(P))) console.log(`  ${c.padEnd(24)} wait mean ${r.mean.toFixed(1)} p95 ${r.p95.toFixed(1)} min  call p95 ${r.call.toFixed(1)}  lock ${(r.load * 100).toFixed(0)}%  boxes ${(r.box * 100).toFixed(0)}%  landed ${(r.pass * 100).toFixed(0)}%`); } }
}
