// The foundry of engines «Колокольная»: who is where, whether the metal is enough, whether the bell is cold when it is dug out, whether nobody stands where it hangs.
//   node hall.mjs              the limits З1…З8 of docs/design/city-update/hall.md
//   node hall.mjs marks        the table of the marks for the document
//   node hall.mjs bake FILE    the minute of the frame for the scene; a third word is the minute after 14:00
import {fileURLToPath} from 'node:url'; import {read, place, bench, bake, clock, n0, f1, far} from './place.mjs';
export const G = read('./hall.json', import.meta.url), H = G.hall, P = G.pits, B = G.bell, C = G.pour;
const main = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1], mode = main ? process.argv[2] ?? 'check' : 'lib', J = bench(main, mode), {say, judge} = J;
const rad = Math.PI / 180, polar = (d, r, h) => [r * Math.sin(d * rad), r * Math.cos(d * rad), h], cab = [-9.6, 9.6, 12.6];
export const xyz = (a) => { const [k, ...q] = a; return k === 'p' ? [P.at[q[0] - 1][0] + q[1], P.at[q[0] - 1][1] + q[2], q[3] ?? 0] : k === 'b' ? polar(q[0], q[1], q[2] ?? 0) : k === 'g' ? polar(q[0], 19.8, H.gallery + (q[1] ?? 0)) : k === 'k' ? [cab[0], cab[1], cab[2] + (q[0] ?? 0)] : [q[0], q[1], q[2] ?? 0]; };
// ---- a walk goes round the pits: by the ring at 17 m, and to the middle through one of four passages between the pits
const ang = (p) => Math.atan2(p[0], p[1]) / rad, dist = (p) => Math.hypot(p[0], p[1]), pass = (d) => Math.round(d / 90) * 90, arc = (a, b) => { let d = ((b - a + 540) % 360) - 180; const n = Math.max(1, Math.ceil(Math.abs(d) / 12)); return Array.from({length: n + 1}, (_, i) => polar(a + d * i / n, H.ring, 0)); };
const way = (a, b) => { const p = xyz(a), q = xyz(b); if (far(p, q) < 5 || a[0] === 'g' || a[0] === 'k') return [p, q]; const O = [p], inP = dist(p) < 7.5, inQ = dist(q) < 7.5; if (inP && inQ) return [p, q]; const from = inP ? pass(ang(p) + (((ang(q) - ang(p) + 540) % 360) - 180) * .25) : ang(p), to = inQ ? pass(ang(q) + (((ang(p) - ang(q) + 540) % 360) - 180) * .25) : ang(q); if (inP) O.push(polar(from, 6, 0)); O.push(...arc(from, to)); if (inQ) O.push(polar(to, 6, 0)); O.push(q); return O; };
export const L = place(G, xyz, {way}); export {clock};

// ---- the bell: a wall of revolution from the throat to the mouth, the riser on top
const prof = (u) => B.throat / 2 + (B.mouth - B.throat) / 2 * Math.sqrt(u); let area = 0; for (let i = 0; i < 400; i++) { const a = i / 400, b = (i + 1) / 400, r = prof((a + b) / 2), d = Math.hypot((b - a) * B.high, prof(b) - prof(a)); area += 2 * Math.PI * r * d; }
export const bell = area * B.wall * B.ribs * B.dense / 1000, riser = Math.PI / 4 * B.riser[0] ** 2 * B.riser[1] * B.dense / 1000, melt = (bell + riser) * C.loss, share = C.day * melt / 1167;
say(`Колокол: ${f1(B.mouth)} м в раструбе, ${f1(B.high)} м в высоту, стенка ${n0(B.wall * 1000)} мм: ${f1(bell)} т и прибыль ${f1(riser)} т; металла в ковш ${f1(melt)} т`);
// ---- how long it cools in the sand: both sides of the wall give heat to a half-space of sand
const b = Math.sqrt(.6 * 1600 * 1100), heat = B.dense * B.wall * (700 * (C.hot - C.cool) + 270000) / 2, drive = (C.hot + C.cool) / 2 - 60; // a slab in endless sand would need half of this: the core inside the bell is warmed from every side and gives nothing away
export const coolH = 2 * Math.PI * (heat / (2 * b * drive)) ** 2 / 3600, lay = (1440 - C.before + C.dug) / 60;
say(`   залит вчера в 17:28, вынут сегодня в ${clock(C.dug)}: лежал ${f1(lay)} ч, а до ${C.cool}° остывает за ${f1(coolH)} ч`);
const cycle = 2, cap = P.at.length / cycle; say(`   городу нужно ${f1(C.day)} двигателя в сутки, это ${f1(share * 100)} % его металла`);
const f = L.folk(); judge('З1', !f.length, f.length ? f.join('; ') : `${G.folk.length} человек, шагов от ${Math.min(...G.folk.map((p) => p.steps.length))} до ${Math.max(...G.folk.map((p) => p.steps.length))}, у каждого откуда, куда, след и посильный шаг`);
const th = L.things(3.2); judge('З2', !th.length, th.length ? th.join('; ') : `вещей ${Object.keys(G.things).length}, каждую берут в каком-то шаге; ещё ${G.frame.length} частей зала, у каждой записана причина`);
const m = L.marks(); judge('З3', !m.length, m.length ? m.join('; ') : `${G.marks.length} видов меток, у каждой читатель, дело и буква по расстоянию`);
const lift = C.crane / (C.ladle + C.empty); judge('З4', melt <= C.ladle && lift >= 1.5, `нужно ${f1(melt)} т, в ковше ${C.ladle}; полный ковш весит ${C.ladle + C.empty} т, кран берёт ${C.crane}: запас ${f1(lift)}`);
judge('З5', coolH <= lay && cap >= C.day, `остывает ${f1(coolH)} ч, лежал ${f1(lay)}; яма занята двое суток, четыре ямы дают ${f1(cap)} колокола в сутки при нужных ${f1(C.day)}`);
judge('З6', G.marks.length >= 50, `видов ${G.marks.length}: ${L.by(9)}; чем говорят: ${L.by(3)}`);
// ---- while the bell hangs only its own people come near; while metal runs only three stand by the pit
const own = new Set(['master', 'ear', 'sling', 'appr', 'insp']), three = new Set(['master', 'ladle', 'moulder']); let near = [9e9, ''], hot = [9e9, '']; const cup = xyz(['p', 1, 0, 0, 0]);
const from4 = xyz(['p', 4, 0, 0, 0]), way4 = Math.hypot(from4[0], from4[1]), hangs = (t) => { const k = Math.max(0, 1 - Math.max(0, t - 139) * 30 / way4); return [from4[0] * k, from4[1] * k]; };   // out of the pit at 16:08, half a metre a second to the middle from 16:19
for (let t = C.dug; t <= 168; t += .25) for (const p of G.folk) { const a = L.whereIs(p, t).at; if (a[2] > 5) continue; const h = hangs(t), d = Math.hypot(a[0] - h[0], a[1] - h[1]) - B.mouth / 2, e = Math.hypot(a[0] - cup[0], a[1] - cup[1]); if (!own.has(p.id) && !(p.id === 'mech' && t > 153) && t < 162 && d < near[0]) near = [d, `${p.name} в ${clock(t)}`]; if (t >= C.at && !three.has(p.id) && e < hot[0]) hot = [e, `${p.name} в ${clock(t)}`]; }
judge('З7', near[0] >= G.quiet.white && hot[0] >= 5, `с 16:08 к висящему колоколу чужие, кроме бортмеханика после креста, не ближе ${f1(near[0])} м (${near[1]}); к струе в ${clock(C.at)} не ближе ${f1(hot[0])} м (${hot[1]})`);
// ---- the minute of the frame
export const crowd = (t) => G.folk.map((p) => { const k = L.whereIs(p, t); return {id: p.id, at: k.at, walk: k.walk, to: k.to, do: p.steps[k.step][2]}; });
if (main && mode === 'marks') console.log(L.table({macro: 'Издалека и через весь зал', mezo: 'С пола', micro: 'У руки'}));
if (main && mode === 'bake') { const t = +(process.argv[4] ?? G.now); bake(process.argv[3], 'hall.mjs', {now: t, place: G.place, hall: H, pits: P, bell: B, cab, crowd: crowd(t), things: Object.fromEntries(Object.entries(G.things).map(([k, v]) => [k, xyz(v[1])])), marks: G.marks.map(([id, s, o, , from, h, at]) => ({id, s, on: o, from, h, at: xyz(at)}))}); console.log(`${G.folk.length} people at ${clock(t)}`); }
J.end();
