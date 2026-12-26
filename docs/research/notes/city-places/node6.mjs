// The node at stop 6 of line 3: what the city wants from this place. node node6.mjs [json]
// Nothing is typed twice: people from ../city-local, ground from ../city-fabric, tonnes from docs/world (node6.json names the version).
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {read, n0, f1} from './place.mjs';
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
if (main && asJson) say(JSON.stringify(R)); else if (main) {
  const v = [], judge = (id, ok, s) => { v.push([id, ok]); say(`${id} ${ok ? 'да' : 'НЕТ'}: ${s}`); };
  say(`Остановка ${P.stop + 1}: в пересменку ${n0(here.use)} человек в час, это ${R.rank}-е место с конца из ${R.of} остановок линии между кольцами`);
  say(`Вокруг, до ${P.near} м: мастерских ${n0(ha)} га, это ${n0(jobs)} мест, ${(share * 100).toFixed(1).replace('.', ',')} % лёгких цехов и мастерских города; клетки ${JSON.stringify(R.cells)}`);
  say(`До ближайшего: грузовая дорога ${n0(R.near.cargo)} м, склад ${n0(R.near.store)}, цех ${n0(R.near.works)}, печи ${n0(R.near.heavy)}, жилая громада ${n0(R.near.home)}, стоянка кораблей ${n0(R.near.ships)}`);
  say(`Доля мастерских узла в сутки: металла ${f1(tons.metal)} т, деталей ${f1(tons.parts)}, батарей ${f1(tons.cells)}; отслужившего ${f1(tons.worn)}, если делить так же [догадка]`);
  judge('У1', here.use > 0 && ha > 0 && share < .05, 'люди из city-local, земля из city-fabric, тонны из docs/world; догадка одна: какая доля отслужившего идёт через мастерские');
  judge('У2', R.busy <= G.shift.peak, `${n0(people)} человек в час вместе с мастерскими, было ${n0(here.use)}; один лифт берёт ${n0(one)}, занят ${Math.round(R.busy * 100)} %`);
  judge('У3', worst <= can * G.shift.peak, `в сутки ${n0(day)} ящиков, а со всем отслужившим ${n0(worst)}; одна шахта берёт ${n0(can)} за ${G.box.hours} часов`);
  say('У4…У8 проверяются на чертеже и на черновом кадре'); say(`\nИтог: ${v.map(([i, o]) => `${i} ${o ? 'да' : 'НЕТ'}`).join(', ')}`); process.exitCode = v.every((q) => q[1]) ? 0 : 1;
}
