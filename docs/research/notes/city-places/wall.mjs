// The wall of the living giant «Жилая 3», tier 41: how a house of rings grows by one ring, who is where, what every mark is for.
//   node wall.mjs              the limits С1…С8 of docs/design/city-update/wall.md
//   node wall.mjs marks        the table of the marks for the document
//   node wall.mjs bake FILE    the minute of the frame for the scene; a third word is the minute after 14:00
import {fileURLToPath} from 'node:url'; import {read, place, bench, bake, clock, n0, f1, far} from './place.mjs';
export const G = read('./wall.json', import.meta.url), W = G.wall, H = G.house, C = G.crane, D = G.life, P = G.place;
const main = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1], mode = main ? process.argv[2] ?? 'check' : 'lib', B = bench(main, mode), {say, judge} = B;
export const yOf = (n) => (n - (W.houses + 1) / 2) * W.step, tierZ = (t) => (t - W.no) * W.tier, long = (n) => H.back + (G.rings[n]?.length ?? 0) * H.ring + H.front, mid = H.floor + H.high / 2, gap0 = W.door + H.back + H.rings * H.ring;      // where the new ring goes: from gap0 on
// ---- the ring comes down on the jib: fast to three metres over its place, then two centimetres a second
export const ringAt = (t) => { const over = Math.max(0, C.land - t) * 60 * C.slow; return [gap0 + H.open / 2, yOf(H.no), mid + Math.min(over, 9.4)]; };
export const xyz = (a) => { const [k, ...q] = a; if (k === 'x') return q; if (k === 'g') { const [y, x = 1.9, h = 0] = q; return [x, y, h]; } if (k === 't') { const [t, y, x = 1.9, h = 0] = q; return [x, y, tierZ(t) + h]; } if (k === 'h') { const [n, o = 0, s = 0, h = 0] = q; return [W.door + o, yOf(n) + s, H.floor + h]; } const [o = 0, s = 0, h = 0] = q; return [C.at[0] + o, C.at[1] + s, C.at[2] + h]; };
const STAIR = -26.5, foot = (a) => a[0] === 'g' ? [W.no, a[1]] : a[0] === 't' ? [a[1], a[2]] : a[0] === 'h' ? [W.no, yOf(a[1])] : null;
const way = (a, b) => { const p = foot(a), q = foot(b), O = [xyz(a)], on = (t, y) => [1.9, y, tierZ(t)]; if (p && q && !(a[0] === 'h' && b[0] === 'h' && a[1] === b[1]) && far(xyz(a), xyz(b)) > 4) { O.push(on(...p)); if (p[0] !== q[0]) O.push(on(p[0], STAIR), on(q[0], STAIR)); O.push(on(...q)); } O.push(xyz(b)); return O; };
export const L = place(G, xyz, {way}); export {clock};

// ---- how often a ring is needed, who sets them, how much slag they take
const homes = P.home[1] / D.home, all = D.people / D.home, perDay = (h) => h * (1 / D.change + H.rings / D.wear) / 365, round = Math.PI * (H.wide + H.high) / 2 * 1.04, mass = round * H.ring * H.thick * H.dense / 1000, jobs = perDay(homes), busy = jobs * (C.job + C.move) / 60 / (C.crews * C.hours);
const face = Math.floor((P.roof - P.foot) / W.tier), onFace = face * (W.houses - Object.keys(G.empty).length); export const flow = {homes, all, jobs, city: perDay(all), mass, busy, share: perDay(all) * mass / D.slag, face, onFace, up: tierZ(W.no) + W.no * W.tier};
say(`Громада: ${n0(P.home[1])} человек, ${n0(homes)} домов по ${f1(D.home)} человека; на этой стене ${face} ярусов и около ${n0(onFace)} домов`);
say(`   колец ставят ${f1(jobs)} в сутки, на весь город ${n0(flow.city)}; одно кольцо ${f1(mass)} т, это ${f1(flow.share * 100)} % шлака; галерея 41 в ${n0(W.no * W.tier)} м над улицей`);
const r = ringAt(G.now); say(`   в ${clock(G.now)} кольцо висит в ${f1(r[2] - mid)} м над своим местом, встанет в ${clock(C.land)}; дом раздвинут на ${f1(H.open)} м, кольцо ${f1(H.ring)} м: по ${n0((H.open - H.ring) / 2 * 100)} см с каждой стороны`);
const f = L.folk(); judge('С1', !f.length, f.length ? f.join('; ') : `${G.folk.length} человек, шагов от ${Math.min(...G.folk.map((p) => p.steps.length))} до ${Math.max(...G.folk.map((p) => p.steps.length))}, у каждого откуда, куда, след и посильный шаг`);
const th = L.things(3.2); judge('С2', !th.length, th.length ? th.join('; ') : `вещей ${Object.keys(G.things).length}, каждую берут в каком-то шаге; ещё ${G.frame.length} частей стены, у каждой записана причина`);
const m = L.marks(); judge('С3', !m.length, m.length ? m.join('; ') : `${G.marks.length} видов меток, у каждой читатель, дело и буква по расстоянию`);
// ---- while the ring hangs nobody but the crew stands within five metres of its line, on this tier or under it
const crew = new Set(['crane', 'joint', 'seal', 'kiln', 'owner']); let close = [9e9, ''], own = [9e9, '']; for (let t = 118; t <= C.land; t += .25) { const q = ringAt(t); for (const p of G.folk) { const a = L.whereIs(p, t).at; if (a[2] > q[2]) continue; const d = Math.hypot(Math.max(0, Math.abs(a[0] - q[0]) - H.ring / 2), Math.max(0, Math.abs(a[1] - q[1]) - H.wide / 2)); if (crew.has(p.id)) { if (d < own[0]) own = [d, p.name]; } else if (d < close[0]) close = [d, p.name]; } }
judge('С4', close[0] >= 5 && own[0] > .2 && mass <= C.lift, `пока кольцо висит, чужие не ближе ${f1(close[0])} м от его тени (${close[1]}), из бригады ближе всех ${own[1]}, ${f1(own[0])} м; ${f1(mass)} т при пределе ${C.lift} т`);
// ---- the gallery: what is left beside a cart; the rush of the tier through one lift
const wide = W.gallery[1] - W.gallery[0], left = wide - .8, tierMen = (W.houses - Object.keys(G.empty).length) * D.home, rush = tierMen * .7 / 2 / 20; judge('С5', left >= 1.5 && rush <= 3, `мимо тележки остаётся ${f1(left)} м; на ярусе ${n0(tierMen)} человек, в пересменку к лифту подходят ${f1(rush)} в минуту`);
judge('С6', G.marks.length >= 50, `видов ${G.marks.length}: ${L.by(9)}; чем говорят: ${L.by(3)}`);
judge('С7', busy <= .8, `${C.crews} ползуна заняты ${n0(busy * 100)} % смены в ${C.hours} часов: ${f1(jobs)} кольца по ${C.job} минут и ${C.move} на переезд`);
const sig = Object.entries(G.rings).map(([n, q]) => [n, q.join('-')]), twin = sig.filter(([n, q]) => sig.some(([k, w]) => k !== n && w === q)); judge('С8', !twin.length, twin.length ? `одинаковые: ${twin.map((q) => q[0]).join(', ')}` : `у ${sig.length} домов яруса свой набор колец, от ${Math.min(...sig.map((q) => q[1].split('-').length))} до ${Math.max(...sig.map((q) => q[1].split('-').length))}`);
// ---- the minute of the frame
export const crowd = (t) => G.folk.map((p) => { const q = L.whereIs(p, t); return {id: p.id, at: q.at, walk: q.walk, to: q.to, do: p.steps[q.step][2]}; });
if (main && mode === 'marks') console.log(L.table({macro: 'Издалека', mezo: 'С галереи', micro: 'У руки'}));
if (main && mode === 'bake') { const t = +(process.argv[4] ?? G.now); bake(process.argv[3], 'wall.mjs', {now: t, place: P, wall: W, house: H, crane: C, rings: G.rings, empty: G.empty, ring: ringAt(t), gap0, mid, crowd: crowd(t), things: Object.fromEntries(Object.entries(G.things).map(([k, q]) => [k, xyz(q[1])])), marks: G.marks.map(([id, s, on, , from, h, at]) => ({id, s, on, from, h, at: xyz(at)}))}); console.log(`${G.folk.length} people at ${clock(t)}`); }
B.end();
