// The node at stop 6 of line 3: what the city wants from this place, who is where, what every mark is for.
//   node node6.mjs [json]      the limits У1…У7 of docs/design/city-update/node6.md
//   node node6.mjs marks       the table of the marks for the document
// Nothing is typed twice: people from ../city-local, ground from ../city-fabric, tonnes from docs/world (node6.json names the version).
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {read, place, clock, n0, f1} from './place.mjs';
export const G = read('./node6.json', import.meta.url);
const main = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href, asJson = process.argv[2] === 'json', say = console.log;
const run = (f) => JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL(f, import.meta.url)), 'json'], {maxBuffer: 1 << 27}));
console.log = () => {}; const F = await import('../city-fabric/fabric.mjs'), M = await import('../city-people/rings.mjs'); console.log = say; process.exitCode = 0;
const X = run('../city-local/local.mjs'), local = read('../city-local/local.json', import.meta.url), W = G.world, P = G.place, c = P.at;
const line = X.lines.find((l) => l.id === P.line), stops = line.stops.map((s, i) => ({n: i + 1, use: s.use, ring: !!s.ring})), own = stops.filter((s) => !s.ring), here = stops[P.stop];
const cells = (kind, r) => F.use.reduce((n, u, i) => { const q = F.at(i); return n + (u === kind && Math.hypot(q[0] - c[0], q[1] - c[1]) <= r ? 1 : 0); }, 0), nearest = (kind) => F.use.reduce((d, u, i) => (u === kind ? Math.min(d, Math.hypot(F.at(i)[0] - c[0], F.at(i)[1] - c[1])) : d), 1e9);
const ha = cells('craft', P.near) * F.G * F.G / 1e4, jobs = ha * 1e4 / G.craft.m2, share = jobs / W.jobs;
const people = here.use + jobs * M.perJob, one = X.mast.one;
const tons = {metal: W.metal * share, parts: W.parts * share, cells: W.cells * share, worn: W.worn * share}, box = (t) => t / G.box.tons, day = box(tons.metal + tons.parts + tons.cells), worst = box(tons.metal + tons.parts + tons.cells + tons.worn), can = G.box.hours * 3600 / (2 * P.platform / 2 + 2 * G.box.lift);
export const R = {ha, jobs, share, people, old: here.use, rank: own.slice().sort((a, b) => a.use - b.use).findIndex((s) => s.n === P.stop + 1) + 1, of: own.length, one, busy: people / one, tons, day, worst, can, cells: Object.fromEntries(['craft', 'street', 'store', 'cargo', 'works', 'heavy', 'trade'].map((k) => [k, cells(k, P.near)])), near: Object.fromEntries(['cargo', 'store', 'works', 'heavy', 'home', 'ships', 'farm'].map((k) => [k, nearest(k)]))};
// ---- people, things, marks. Between two levels a person goes by the lift in the mast (a ride), along the deck round the mast and the window
const DOOR = (z) => [2, -4.4, z], D = G.deck, inBox = (p, [a, b, u, w]) => p[0] > a && p[0] < b && p[1] > u && p[1] < w, cuts = (p, q, box) => { for (let i = 1; i < 40; i++) if (inBox([p[0] + (q[0] - p[0]) * i / 40, p[1] + (q[1] - p[1]) * i / 40], box)) return true; return false; };
const MAST = [-G.mast.x / 2, G.mast.x / 2, -G.mast.y / 2, G.mast.y / 2], round = (p, q, box, m = .8) => { const c = [[box[0] - m, box[2] - m], [box[1] + m, box[2] - m], [box[1] + m, box[3] + m], [box[0] - m, box[3] + m]], len = (P) => P.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - P[i][0], v[1] - P[i][1]), 0); let best = null; for (let i = 0; i < 4; i++) for (const dir of [1, 3]) for (let n = 1; n <= 3; n++) { const via = Array.from({length: n}, (_, k) => [...c[(i + k * dir) % 4], p[2]]), P = [p, ...via, q]; if (P.slice(1).some((v, k) => cuts(P[k], v, box))) continue; if (!best || len(P) < len(best)) best = P; } return best ?? [p, q]; };
export const xyz = (p) => p, way = (p, q) => { if (Math.abs(p[2] - q[2]) > 1) return [p, DOOR(p[2]), DOOR(q[2]), q]; if (p[2] !== D.z) return [p, q]; for (const box of [MAST, D.hole]) if (cuts(p, q, box)) return round(p, q, box); return [p, q]; };
export const PL = place(G, xyz, {way}), crowd = (t) => G.folk.map((f) => { const w = PL.whereIs(f, t); return {id: f.id, name: f.name, at: w.at, walk: w.walk, do: f.steps[w.step][2]}; });
// ---- the four struts take the whole deck, the mast helps nothing: kg/m2 of steel and of people, tonnes on the stands, a round tube [diameter, wall]
export const STRUT = (() => { const area = (D.x[1] - D.x[0]) * (D.y[1] - D.y[0]) - (D.hole[1] - D.hole[0]) * (D.hole[3] - D.hole[2]), force = (area * (D.dead + D.live) + D.things * 1000) * 9.81 / 4, d = [D.reach[0] - G.mast.x / 2, D.reach[1] - G.mast.y / 2, D.z - D.thick - D.foot], long = Math.hypot(...d), N = force * long / d[2], [o, w] = D.tube, A = Math.PI / 4 * (o ** 2 - (o - 2 * w) ** 2), I = Math.PI / 64 * (o ** 4 - (o - 2 * w) ** 4); return {area, long, N, stress: N / A / 1e6, share: N / A / 1e6 / D.steel, buckle: Math.PI ** 2 * 210e9 * I / long ** 2 / N}; })();
const hours = G.box.hours; export const use = G.stands.map((s) => ({...s, tons: s.kg * s.day / 1000, busy: s.day * s.min / 60 / hours / s.n, one: s.n > 1 ? s.day * s.min / 60 / hours / (s.n - 1) : null}));
if (main && asJson) say(JSON.stringify(R)); else if (main && process.argv[2] === 'marks') say(PL.table({macro: 'Издалека', mezo: 'На палубе и на острове', micro: 'У руки'})); else if (main) {
  const v = [], judge = (id, ok, s) => { v.push([id, ok]); say(`${id} ${ok ? 'да' : 'НЕТ'}: ${s}`); };
  say(`Остановка ${P.stop + 1}: в пересменку ${n0(here.use)} человек в час, это ${R.rank}-е место с конца из ${R.of} остановок линии между кольцами`);
  say(`Вокруг, до ${P.near} м: мастерских ${n0(ha)} га, это ${n0(jobs)} мест, ${(share * 100).toFixed(1).replace('.', ',')} % лёгких цехов и мастерских города; клетки ${JSON.stringify(R.cells)}`);
  say(`До ближайшего: грузовая дорога ${n0(R.near.cargo)} м, склад ${n0(R.near.store)}, цех ${n0(R.near.works)}, печи ${n0(R.near.heavy)}, жилая громада ${n0(R.near.home)}, стоянка кораблей ${n0(R.near.ships)}`);
  say(`Доля мастерских узла в сутки: металла ${f1(tons.metal)} т, деталей ${f1(tons.parts)}, батарей ${f1(tons.cells)}; отслужившего ${f1(tons.worn)}, если делить так же [догадка]`);
  judge('У1', here.use > 0 && ha > 0 && share < .05, 'люди из city-local, земля из city-fabric, тонны из docs/world; догадка одна: какая доля отслужившего идёт через мастерские');
  judge('У2', R.busy <= G.shift.peak, `${n0(people)} человек в час вместе с мастерскими, было ${n0(here.use)}; один лифт берёт ${n0(one)}, занят ${Math.round(R.busy * 100)} %`);
  judge('У3', worst <= can * G.shift.peak, `в сутки ${n0(day)} ящиков, а со всем отслужившим ${n0(worst)}; одна шахта берёт ${n0(can)} за ${G.box.hours} часов`);
  const tonsDay = use.reduce((a, s) => a + s.tons, 0); judge('У3б', use.every((s) => s.busy <= G.shift.peak && (s.one ?? 0) <= G.shift.peak) && tonsDay >= R.tons.worn, `стенды открывают ${f1(tonsDay)} т в сутки, приходит до ${f1(R.tons.worn)}: ${use.map((s) => `${s.name} заняты на ${Math.round(s.busy * 100)} %${s.one ? `, без одного на ${Math.round(s.one * 100)} %` : ''}`).join('; ')}`);
  const fk = PL.folk(), tg = PL.things(3); judge('У4', !fk.length && !tg.length, [...fk, ...tg].join('; ') || `${G.folk.length} человек, шагов от ${Math.min(...G.folk.map((p) => p.steps.length))} до ${Math.max(...G.folk.map((p) => p.steps.length))}; вещей ${Object.keys(G.things).length}, каждую берут`);
  const mk = PL.marks(), lv = ['macro', 'mezo', 'micro'].map((k) => G.marks.filter((q) => q[9] === k).length); judge('У5', !mk.length && lv.every((n) => n >= 8), mk.join('; ') || `${G.marks.length} видов: издалека ${lv[0]}, на палубе ${lv[1]}, у руки ${lv[2]}; ${PL.by(3)}`);
  judge('У6', STRUT.share <= .5 && STRUT.buckle >= 3, `палуба ${n0(STRUT.area)} м², подкос ${f1(STRUT.long)} м держит ${f1(STRUT.N / 1e6)} МН: ${n0(STRUT.stress)} МПа из ${D.steel}, до потери устойчивости запас ${f1(STRUT.buckle)}; как попасть на каждый уровень, показано на разрезе`);
  say('У7 и У8 проверяются на черновом кадре'); say(`\nИтог: ${v.map(([i, o]) => `${i} ${o ? 'да' : 'НЕТ'}`).join(', ')}`); process.exitCode = v.every((q) => q[1]) ? 0 : 1;
}
