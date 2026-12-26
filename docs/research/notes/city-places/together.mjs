// Six places, one day: nobody is in two places at once, and the way between them can be gone in the minutes that are left.
//   node together.mjs           the limits Д1…Д4 of README.md, «One day for all»
import {read, bench, clock, f1, n0} from './place.mjs';
const J = read('./together.json', import.meta.url), {say, judge} = bench(true, 'check'), log = console.log;
console.log = () => {}; const R = await import('../city-people/rings.mjs'), M = await import('../city-mountain/mountain.mjs'); console.log = log; process.exitCode = 0;
const T = read('../city-local/local.json', import.meta.url), C = T.car, at = (p) => p.at ?? p, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const G = Object.fromEntries(Object.entries(J.places).map(([k, p]) => [k, read(p.file, import.meta.url)])), who = (k, id) => G[k].folk.find((p) => p.id === id);
// ---- the net: rings, lines, a full wait for the next train every time, so the way is never shorter than told
const E = new Map(), add = (a, b, t, by) => { for (const [x, y] of [[a, b], [b, a]]) { if (!E.has(x)) E.set(x, []); E.get(x).push([y, t, by]); } };
const run = (m) => { const reach = C.speed ** 2 / C.accel; return m > reach ? 2 * C.speed / C.accel + (m - reach) / C.speed : 2 * Math.sqrt(m / C.accel); };
for (const id of R.nodes.keys()) add(id, `${id}*`, R.P.headway, 'ждать');                                   // the platform and the train at it
for (const l of R.legs) add(`${l.a}*`, `${l.b}*`, l.run + R.P.dwell, `кольцо ${l.ring === 'K1' ? 1 : 2}`);
{ const [a, b] = R.R.transfer.between; add(a, b, T.steps.metres / T.steps.walk, 'дорожка «Ступеней»'); }
const door = M.toCity ? M.toCity([224, 420]) : [-1740, -88];
for (const l of T.lines) { const S = l.stops.map((s, i) => ({...s, id: `${l.id}.${i}`})); if (l.id === 'L3') S.splice(7, 0, {at: door, id: 'L3.trade', ring: 'trade'});   // the gallery past «Раскол» stops at «Торговый», mountain.json
  S.forEach((s, i) => { add(s.id, `${s.id}*`, T.shift.headway, 'ждать'); if (s.ring && R.nodes.has(s.ring)) add(s.id, s.ring, T.change.metres / T.walk, 'пересадка'); if (i) { const way = [S[i - 1].at, ...(s.via ?? []), s.at], m = way.slice(1).reduce((q, p, k) => q + gap(way[k], p), 0) * 1.04; add(`${S[i - 1].id}*`, `${s.id}*`, run(m) + C.dwell, l.name.split(',')[0].toLowerCase()); } }); }
const ways = (from) => { const D = new Map(Object.entries(J.places[from].stops).map(([s, m]) => [s, [m / J.walk, null, 'пешком']])), done = new Set(); for (;;) { let u, best = 1e9; for (const [k, [d]] of D) if (!done.has(k) && d < best) { best = d; u = k; } if (!u) return D; done.add(u); for (const [v, t, by] of E.get(u) ?? []) if (best + t < (D.get(v)?.[0] ?? 1e9)) D.set(v, [best + t, u, by]); } };
export const trip = (a, b) => { const P = J.places, out = (p) => (p.lifts ?? 0) * J.lift + (p.chair ?? 0) / J.chair / 60, D = ways(a), end = Object.entries(P[b].stops).map(([s, m]) => [D.get(s)?.[0] + m / J.walk, s]).sort((x, y) => x[0] - y[0])[0], by = []; for (let u = end[1]; u; u = D.get(u)[1]) if (by[0] !== D.get(u)[2]) by.unshift(D.get(u)[2]);
  if (a === J.fly.from && b === J.fly.to) { const f = T.shuttle, m = gap(G[a].place.city, G[b].place.city); return {min: (J.fly.pad / J.walk + f.wait + f.board + m / f.speed + f.land + Math.min(...Object.values(P[b].stops)) / J.walk) / 60 + (P[b].lifts ?? 0) * J.lift, by: 'челнок смены'}; }
  const d = J.direct.find((q) => q[0] === a && q[1] === b), foot = d ? d[2] / J.walk / 60 + d[3] * J.lift + (d[5] ?? 0) / J.chair / 60 : 1e9, ride = end[0] / 60 + out(P[a]) + out(P[b]); return foot < ride ? {min: foot, by: d[4]} : {min: ride, by: [...new Set(by.filter((q) => q !== 'ждать' && q !== 'пешком'))].join(', ')}; };
// ---- Д1: one body, one place
const bad = [], tight = [];
for (const p of J.folk) for (let i = 1; i < p.steps.length; i++) { const [[a, ai], [b, bi]] = [p.steps[i - 1], p.steps[i]], A = who(a, ai), B = who(b, bi); if (!A || !B) { bad.push(`${p.name}: нет ${ai} или ${bi}`); continue; } const t0 = A.steps.at(-1)[0], t1 = B.steps[0][0], w = trip(a, b), left = t1 - t0; say(`${p.name}: ${G[a].name ?? a} ${clock(t0)} → ${b} ${clock(t1)}, есть ${f1(left)} мин, нужно ${f1(w.min)}: ${w.by}`); (left < w.min ? bad : tight).push(`${p.name}, ${a} → ${b}: есть ${f1(left)}, нужно ${f1(w.min)}`); }
judge('Д1', !bad.length, bad.length ? bad.join('; ') : `${J.folk.length} человек живут в нескольких местах, все успевают`);
// ---- Д2: what the data of two places say of one man; every quote stands in the data word for word
const text = (k, id) => { if (id === '*') return JSON.stringify(G[k]);   // a sign of the place and not a man
   const p = who(k, id); return p ? [p.name, p.who, p.from, p.goes, ...p.steps.map((s) => s[2] ?? '')].join(' | ') : ''; }, lost = (say) => say.filter(([k, id, q]) => !text(k, id).includes(q)).map(([k, id, q]) => `${k}, ${id}: нет слов «${q}»`);
const l2 = J.same.flatMap((q) => lost(q.say)); judge('Д2', !l2.length, l2.length ? l2.join('; ') : `${J.same.length} общих факта сказаны одинаково: ${J.same.map((q) => q.what).join('; ')}`);
// ---- Д3: a thing is given before it is taken, and the way fits in between
const b3 = J.things.flatMap((g) => g.hands.slice(1).flatMap(([k, id, t], i) => { const [pk, pid, pt] = g.hands[i], need = pk === k ? 0 : trip(pk, k).min, has = [[pk, pid, pt], [k, id, t]].filter(([a, b, m]) => !who(a, b)?.steps.some((s) => s[0] === m)); return has.length ? [`${g.what}: нет шага ${has[0].join(' ')}`] : t - pt < need ? [`${g.what}: ${pk} → ${k}, есть ${f1(t - pt)} мин, нужно ${f1(need)}`] : []; }));
judge('Д3', !b3.length, b3.length ? b3.join('; ') : `вещи переходят из рук в руки вовремя, их ${J.things.length}: ${J.things.map((g) => g.what).join(', ')}`);
// ---- Д4: one event, one minute
const b4 = J.clock.flatMap((c) => [...lost(c.say), ...c.say.flatMap(([k, id, q]) => { const m = q.match(/\d\d:\d\d/)?.[0], s = who(k, id)?.steps.find((s) => s[2] === q); return m && m !== clock(c.at) ? [`${c.what}: ${k} говорит ${m}, а надо ${clock(c.at)}`] : s && s[0] !== c.at ? [`${c.what}: у ${k} шаг в ${clock(s[0])}, а надо ${clock(c.at)}`] : []; })]);
judge('Д4', !b4.length, b4.length ? b4.join('; ') : `событий, у которых одна минута везде, ${J.clock.length}: ${J.clock.map((c) => `${c.what} в ${clock(c.at)}`).join('; ')}`);
