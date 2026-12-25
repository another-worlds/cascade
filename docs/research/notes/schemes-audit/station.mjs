// The audit of the station's schemes: node station.mjs [commit]
// Reads the files of the branch claude/2026-12-23-station-structure with «git show» at a fixed commit and changes nothing there.
// It asks what the station's own checks do not: the way of a worker, the night, one thing broken, another random day.
// Speeds, stops, staff and hours are the station's own numbers; thresholds are in README.md next to this file, written before the first run.
import {execFile, execFileSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const AT = process.argv[2] ?? '704feb89', here = fileURLToPath(new URL('.', import.meta.url)), DIR = 'docs/research/notes/station-schemes';
const show = (f) => execFileSync('git', ['show', `${AT}:${DIR}/${f}`], {cwd: here, encoding: 'utf8', maxBuffer: 1e8});
const D = JSON.parse(show('services.json')), ST = JSON.parse(show('stations.json')), G = ST.gate, T = G.train, WALK = ST.common.walk;
const ru = (v, d = 0) => v.toLocaleString('ru-RU', {maximumFractionDigits: d}), sum = (a) => a.reduce((x, y) => x + y, 0), say = (t = '') => console.log(t);
const verdict = (t, good) => say(`  ${good ? 'да ' : 'НЕТ'}  ${t}`);
const S = new Map(D.services.map((s) => [s.id, s])), stops = D.trainStops.map((s) => s[1]), near = (km) => stops.reduce((a, b) => (Math.abs(b - km) < Math.abs(a - km) ? b : a));

// ---- where people work. Where the sheets show several places the staff is split evenly; docks and reactors are read off services-plan.svg
const D_GATES = [18.9, 19.5, 20.1, 20.7, 21.9, 22.1, 22.5, 22.7, 23.1, 23.3, 24.9, 26.1, 26.7, 20.2, 20.8, 22.8, 22.65, 23.4, 23.25, 24.0, 23.85, 25.0, 26.8, 27.4], E_PLACES = Array.from({length: 16}, (_, i) => 18.9 + (i >> 1) * 1.2);
const PLACES = {
  cargo: [...D_GATES, ...E_PLACES], docks: [5.2, 6, 7.3, 9.2, 10.7, 12.1], terminals: [8, 9.4, 10.8, 13.7, 15.1, 16.5], yard: [34.3, 36.4, 38.5, 41.8, 43.9, 46.0], works: [35], power: [54.4, 55.8, 57.1, 58.5], cool: [56.5],
  fuel: [29.4, 30, 30.2, 31.2], rescue: [4, 17.2, 31.5, 46.4, 55], repair: Array.from({length: 28}, (_, i) => 60 * (i + 0.5) / 28), trucks: Array.from({length: 30}, (_, i) => 2 * i + 1), train: stops,
};
const jobs = D.services.filter((s) => s.staff).flatMap((s) => { const P = PLACES[s.id] ?? s.at.map((a) => a[0]); return P.map((km) => ({id: s.id, name: s.name, group: s.group, km, n: s.staff / P.length})); });
const FIXED = new Set(['repair', 'trucks', 'train', 'rescue']); // spread along the station, counted apart

say(`СТАНЦИЯ «ВОРОТА», коммит ${AT}: служб в данных ${D.services.length}`);
say('\n1. КТО РАБОТАЕТ ПО ПОЯСАМ');
const aftAll = jobs.filter((j) => j.km >= 28), aftFixed = aftAll.filter((j) => !FIXED.has(j.id));
say(`  за 28-м км по адресам ${ru(sum(aftFixed.map((j) => j.n)))}; ещё обход, дорога, поезд и спасатели, если разложить их ровно: ${ru(sum(aftAll.map((j) => j.n)) - sum(aftFixed.map((j) => j.n)))}`);
const shiftsOf = (s) => D.shiftStart[s.group] ?? [6, 14, 22]; // three shifts = a third at any hour; the city has two and sleeps at night
const NIGHT = {sky: 1, food: 0, trade: 0, school: 0, hospital: 0.1, train: 0.5, recycle: 1}; // share of a shift at 3:00 for the services of the city, a guess by their own hours in the table
for (const [, name, a, b] of D.zones) { const z = jobs.filter((j) => j.km >= a && j.km < b), day = sum(z.map((j) => j.n)), night = sum(z.map((j) => j.n / (shiftsOf(j).length === 2 ? 2 : 3) * (j.group === 'city' ? NIGHT[j.id] ?? 0 : 1))); say(`  ${name.padEnd(16)} ${a}–${b} км: всего ${ru(day).padStart(7)}, в 3:00 около ${ru(night)}`); }

say('\n2. ДОРОГА НА РАБОТУ');
const ride = (a, b) => { const [i, j] = [stops.indexOf(a), stops.indexOf(b)].sort((x, y) => x - y); return i === j ? 0 : (sum(Array.from({length: j - i}, (_, k) => (stops[i + k + 1] - stops[i + k]) * 1000 / T.speed + T.speed / T.pull)) + (j - i - 1) * T.stopSeconds) / 60; };
const foot = (km) => Math.abs(near(km) - km) * 1000, minutes = (m) => m / WALK / 60;
const share = (L, q) => { const A = [...L].sort((a, b) => a[0] - b[0]), all = sum(A.map((x) => x[1])); let c = 0; for (const [v, n] of A) { c += n; if (c >= all * q) return v; } return A.at(-1)[0]; };
const homes = Array.from({length: 31}, (_, i) => 2.9 + 15.1 * i / 30); // «homes are at km 2.9–18», services.mjs
const door = (km, h) => minutes(foot(h)) + T.interval / 120 + ride(near(h), near(km)) + minutes(foot(km));
const cargoJobs = jobs.filter((j) => j.id === 'cargo');
for (const [name, L] of [['груз, 18–28 км', cargoJobs], ['за 28-м км', aftFixed]]) {
  const F = L.map((j) => [foot(j.km), j.n]), W = L.flatMap((j) => homes.map((h) => [door(j.km, h), j.n])), far = sum(F.filter(([m]) => m > 800).map((x) => x[1])), all = sum(F.map((x) => x[1]));
  verdict(`${name}: от остановки вдоль станции у 95 % ${ru(share(F, .95))} м, дальше всех ${ru(Math.max(...F.map((x) => x[0])))} м (порог 400 и 800); дальше 800 м работают ${ru(far)} из ${ru(all)}`, share(F, .95) <= 400 && Math.max(...F.map((x) => x[0])) <= 800);
  verdict(`${name}: от двери до двери у половины ${ru(share(W, .5))} мин, у 90 % ${ru(share(W, .9))} (порог 37)`, share(W, .9) <= 37);
}
say('  поперёк ещё до 3 км: где идёт поезд по ширине, на листах не сказано. Числа выше считают только путь вдоль, это снизу');
for (const j of [['ворота верфи 3', 45], ['док у 38,5 км', 38.5], ['место Е13, Е14', 26.1], ['реактор у 58,5 км', 58.5]]) say(`    ${j[0]}: до ближайшей остановки ${ru(foot(j[1]) / 1000, 1)} км, пешком ${ru(minutes(foot(j[1])))} мин`);

say('\n3. ЕДА, ВРАЧ');
const KITCHEN = 15.2; // the kindest case: a kitchen right at the stop «Вокзал Г», the last one in the town; the sheets show the kitchen of quarter 6, a stop further
for (const [name, km] of [['цеха у самой остановки', 35], ['верфь, док у 41,8 км', 41.8], ['верфь, док у 38,5 км', 38.5], ['энергия, реактор у 57,1 км', 57.1]]) { const one = minutes(foot(km)) + T.interval / 120 + ride(near(km), near(KITCHEN)) + minutes(foot(KITCHEN)); verdict(`${name}: до ближайшей кухни и обратно ${ru(2 * one)} мин из перерыва в 45`, 2 * one <= 45); }
const posts = PLACES.rescue, HOSP = S.get('hospital').at[0][0];
for (const km of [35, 45, 56]) { const p = Math.min(...posts.map((q) => Math.abs(q - km))), come = (60 + p * 10 + 10) / 60, back = (Math.abs(km - HOSP) * 10 + 10) / 60; verdict(`врач: ${km}-й км, катер спасателей через ${ru(come, 1)} мин, до больницы ещё ${ru(back, 1)}; без погрузки раненого всего ${ru(come + back, 1)} (порог 15)`, come + back <= 15); }

say('\n4. ЧТО ДОВЕДЕНО ДО ПОЯСОВ');
for (const k of ['drink', 'food', 'oxygen']) say(`  ${D.resources[k].name}: берут ${D.services.filter((s) => s.in[k]).map((s) => `${s.name.toLowerCase()} (${s.at[0][0]} км)`).join(', ')}`);
say(`  из служб с местом за 18-м км воду, еду или воздух берёт: ${D.services.filter((s) => s.at[0][0] >= 18 && ['drink', 'food', 'oxygen'].some((k) => s.in[k])).map((s) => s.name).join(', ') || 'никто'}`);
const fwd = D.services.filter((s) => s.at[0][0] < 28.4 && s.id !== 'power'), mw = sum(fwd.map((s) => s.in.power ?? 0)); say(`  ток: вся энергия на 56-м км; через пояс топлива к носу идёт ${ru((mw + D.ships.power) / 1000, 1)} из 10 ГВт (службы ${ru(mw / 1000, 1)}, корабли 5)`);
say(`  одно место на всю станцию: ${D.services.filter((s) => s.at.length === 1 && s.staff && !['repair', 'trucks', 'train', 'food', 'trade', 'school'].includes(s.id)).map((s) => `${s.name.toLowerCase()} ${s.at[0][0]}`).join(', ')}`);

say('\n5. ПОЕЗД ПО ПЕРЕГОНАМ, смена приезжает за час');
const line = 3600 / T.interval * T.people, loads = (town) => { const load = {}; // people an hour past every leg, both directions; town: the share of the people of the city services who ride
for (const j of jobs) { const H = shiftsOf(j), n = j.n / H.length * (j.group === 'city' ? town : 1), to = stops.indexOf(near(j.km)); for (const h of homes) { const from = stops.indexOf(near(h)), k = n / homes.length; if (from === to) continue; for (const [a, b, hour] of H.flatMap((t) => [[from, to, (t + 23) % 24], [to, from, t % 24]])) { const s = Math.sign(b - a); for (let i = a; i !== b; i += s) { const key = `${hour}|${s > 0 ? i : i - 1}|${s}`; load[key] = (load[key] ?? 0) + k; } } } } return Object.entries(load).map(([k, n]) => { const [h, i, s] = k.split('|').map(Number); return {h, i, s, n}; }).sort((a, b) => b.n - a.n); };
const air = sum(Object.values(G.peoplePerDay)) / 24 * ST.common.peak, legs = loads(1);
const nm = (i) => `${D.trainStops[i][0]} — ${D.trainStops[i + 1][0]}`; for (const l of [legs[0], legs.find((q) => q.i >= 9)]) say(`  ${nm(l.i)}, ${l.h}–${l.h + 1} ч, к ${l.s > 0 ? 'корме' : 'носу'}: ${ru(l.n)} на работу; одна линия везёт ${ru(line)}`);
const top = legs[0].n; verdict(`самый тесный перегон с пассажирами кораблей (${ru(air)}): две линии заняты на ${ru(100 * (top + air) / line / 2)} % (порог 85)`, (top + air) / line / 2 <= .85); verdict(`то же без одной линии: ${ru(100 * (top + air) / line)} % (порог 100)`, (top + air) <= line);
verdict(`смена приехала за полчаса, как считает сама станция, две линии: ${ru(100 * (2 * top + air) / line / 2)} % (порог 100)`, (2 * top + air) / line / 2 <= 1);
for (const q of [.5, 0]) { const l = loads(q)[0]; say(`    если из городских служб едет ${q ? 'половина' : 'никто'}: самый тесный ${nm(l.i)}, ${l.h}–${l.h + 1} ч, ${ru(l.n)}; две линии ${ru(100 * (l.n + air) / line / 2)} %, одна ${ru(100 * (l.n + air) / line)} %`); }
say('    сама станция: 10 298 в час против 10 286 у одной линии, и поток смены в её расчёте поделён на два без объяснения');

say('\n6. ДРУГОЙ СЛУЧАЙНЫЙ ДЕНЬ И ПОЛОМКИ КОРАБЛЬНЫХ МЕСТ');
const tmp = mkdtempSync(join(tmpdir(), 'schemes-audit-')), src = show('traffic.mjs'); writeFileSync(join(tmp, 'stations.json'), show('stations.json'));
const change = (t, a, b) => { if (!t.includes(a)) throw new Error(`traffic.mjs changed: no «${a}»`); return t.replace(a, b); };
const run = (name, text) => new Promise((ok) => { const f = join(tmp, `${name}.mjs`); writeFileSync(f, text); execFile(process.execPath, [f], {encoding: 'utf8', maxBuffer: 1e8}, (e, out) => ok({name, red: !!e, out})); });
const pool = async (L, n) => { const R = []; for (let i = 0; i < L.length; i += n) R.push(...await Promise.all(L.slice(i, i + n).map((f) => f()))); return R; };
const SEEDS = Array.from({length: 40}, (_, i) => i + 1), days = await pool(SEEDS.map((s) => () => run(`day${s}`, change(src, 'rng(2512)', `rng(${s})`))), 8);
const red = days.filter((r) => r.red), why = {}; for (const r of red) for (const w of (r.out.match(/НЕ СХОДИТСЯ: (.*)/)?.[1] ?? 'ошибка').split('; ')) why[w] = (why[w] ?? 0) + 1;
verdict(`40 других дней: проверка станции краснеет в ${red.length}`, !red.length); for (const [w, n] of Object.entries(why).sort((a, b) => b[1] - a[1])) say(`    ${n} из 40: ${w}`);
const close = {}; for (const r of days) for (const m of r.out.matchAll(/НЕТ  (\S+ \S+ и \S+ \S+): ([\d\s]+) м, надо ([\d\s]+); ([^;]+); точка ([^\n]+)/g)) (close[`${m[1]}, надо ${m[3].trim()} м`] ??= []).push([Number(m[2].replace(/\s/g, '')), r.name.slice(3), m[4], m[5]]);
for (const [k, L] of Object.entries(close)) { L.sort((a, b) => a[0] - b[0]); say(`    ближе порога, ${k}: ${L.length} дней, ${L.map((x) => ru(x[0])).join(', ')} м; хуже всего день ${L[0][1]}, ${L[0][2]}, точка ${L[0][3]}`); }
const least = days.map((r) => Number(r.out.match(/shuttle in и shuttle out: ([\d\s]+) м/)?.[1].replace(/\s/g, '') ?? NaN)).filter(Number.isFinite); say(`    челнок и челнок, ближе всего: от ${Math.min(...least)} до ${Math.max(...least)} м, порог 150`);
const sh = "shuttle: [1, -1].map((s) => Array.from", sm = "small: [1, -1].map((s) => gatesOf", fd = 'feeder: [1, -1].map((s) => gatesOf', cut = [['закрыт вокзал Г', sh, sh.replace('[1, -1]', '[1]'), 'челноки'], ['закрыт вокзал В', sh, sh.replace('[1, -1]', '[-1]'), 'челноки'], ['закрыт причал А', sm, sm.replace('[1, -1]', '[-1]'), 'малые корабли'], ['закрыт причал Б', sm, sm.replace('[1, -1]', '[1]'), 'малые корабли'], ['закрыты фидерные ворота левого борта', fd, fd.replace('[1, -1]', '[1]'), 'фидеры']];
for (const r of await pool(cut.map(([n, a, b, who], i) => () => run(`cut${i}`, change(src, a, b)).then((q) => ({...q, n, who}))), 5)) { const m = r.out.match(new RegExp(`${r.who}.*?ждут в среднем ([\\d,\\s]+), 95 % до ([\\d,\\s]+);`)), p = Number(m?.[2].replace(/\s/g, '').replace(',', '.')); verdict(`${r.n} на сутки: ${r.who} ждут в среднем ${m?.[1].trim()} мин, 95 % до ${m?.[2].trim()}`, p <= (r.who === 'фидеры' ? G.berths.feeder.waitMinutes : 5)); }
rmSync(tmp, {recursive: true, force: true});

say('\n6а. ПРЕДЛОЖЕНИЕ: местная линия за 18-м км, как в городе (остановка каждые 800 м, 22 м/с, стоянка 25 с, вагон раз в 90 с)');
const CAR = {step: 800, v: 22, stop: 25, every: 90, pull: 1}, ST_LOCAL = Array.from({length: Math.floor(42000 / CAR.step) + 1}, (_, i) => 18 + i * CAR.step / 1000), local = (km) => { const s = ST_LOCAL.reduce((a, b) => (Math.abs(b - km) < Math.abs(a - km) ? b : a)); return {walk: minutes(Math.abs(s - km) * 1000), m: Math.abs(s - km) * 1000, go: (from) => { const n = Math.round(Math.abs(s - from) * 1000 / CAR.step); return n ? (CAR.every / 2 + 60 / WALK + n * (CAR.step / CAR.v + CAR.v / CAR.pull) + (n - 1) * CAR.stop) / 60 : 0; }}; };
const door2 = (km, h) => minutes(foot(h)) + T.interval / 120 + Math.min(...stops.filter((s) => s >= 18).map((s) => ride(near(h), s) + local(km).go(s) + local(km).walk));
for (const [name, L] of [['груз, 18–28 км', cargoJobs], ['за 28-м км', aftFixed]]) { const F = L.map((j) => [local(j.km).m, j.n]), W = L.flatMap((j) => homes.map((h) => [Math.min(door(j.km, h), door2(j.km, h)), j.n])), W0 = L.flatMap((j) => homes.map((h) => [Math.min(door(j.km, h), door2(j.km, h)) - minutes(foot(h)) + Math.min(5, minutes(foot(h))), j.n]));
  verdict(`${name}: до остановки у 95 % ${ru(share(F, .95))} м, дальше всех ${ru(Math.max(...F.map((x) => x[0])))}`, share(F, .95) <= 400 && Math.max(...F.map((x) => x[0])) <= 800); verdict(`${name}: от двери до двери у половины ${ru(share(W, .5))} мин, у 90 % ${ru(share(W, .9))}`, share(W, .9) <= 37); verdict(`${name}: то же, если и дома до поезда не больше 5 минут: ${ru(share(W0, .5))} и ${ru(share(W0, .9))}`, share(W0, .9) <= 37); }
// one of the two lines skips stops: the way with a change from the slow train, homes no more than 5 minutes from a stop
const EXPRESS = [9.8, 15.2, 23, 35, 41, 49, 56], fast = (a, b, v) => { const [i, j] = [EXPRESS.indexOf(a), EXPRESS.indexOf(b)].sort((x, y) => x - y); return i === j ? 0 : (sum(Array.from({length: j - i}, (_, k) => (EXPRESS[i + k + 1] - EXPRESS[i + k]) * 1000 / v + v / T.pull)) + (j - i - 1) * T.stopSeconds) / 60; };
const door3 = (km, h, v) => Math.min(5, minutes(foot(h))) + T.interval / 120 + Math.min(...EXPRESS.slice(0, 2).flatMap((e) => EXPRESS.filter((s) => s >= 18).map((s) => ride(near(h), e) + (near(h) === e ? 0 : 2) + fast(e, s, v) + local(km).go(s) + local(km).walk)));
for (const [v, no] of [[50, 'та же скорость, 50 м/с'], [70, '70 м/с']]) { const W = aftFixed.flatMap((j) => homes.map((h) => [Math.min(door3(j.km, h, v), door2(j.km, h) - minutes(foot(h)) + Math.min(5, minutes(foot(h)))), j.n])); verdict(`за 28-м км: местная линия, дома у остановок и скорый поезд, ${no}: у половины ${ru(share(W, .5))} мин, у 90 % ${ru(share(W, .9))} (порог 37)`, share(W, .9) <= 37); }
{ const near2 = aftFixed.filter((j) => j.km < 47), W = near2.flatMap((j) => homes.map((h) => [Math.min(door3(j.km, h, 50), door2(j.km, h) - minutes(foot(h)) + Math.min(5, minutes(foot(h)))), j.n])); say(`    без энергии и холода, только до верфи: у 90 % ${ru(share(W, .9))} мин при 50 м/с`); }
const back = PLACES.repair.filter((k) => k >= 28), nightAft = sum(jobs.filter((j) => j.km >= 28).map((j) => j.n / 3)); say(`  узлы смены на постах обхода: за 28-м км их ${back.length}, ночью там около ${ru(nightAft)} человек, в среднем ${ru(nightAft / back.length)} на пост`);
const life = ['homes', 'air', 'water', 'gravity', 'hospital', 'train', 'rescue', 'comms', 'sky']; say(`  ток для жизни: ${life.map((k) => `${S.get(k).name.toLowerCase()} ${S.get(k).in.power}`).join(', ')}; всего ${ru(sum(life.map((k) => S.get(k).in.power)))} МВт, это ${ru(sum(life.map((k) => S.get(k).in.power)) / 1250, 1)} реактора из восьми`);

say('\n7. СМЕНА МЕХАНИКА');
const P = JSON.parse(show('posts.json')), mech = P.people[0], meal = mech.day.find((d) => /ест/.test(d[2])), hm = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }, has = hm(meal[1]) - hm(meal[0]); say(`  «${meal[2]}» ${meal[0]}–${meal[1]}: ${has} мин. На его же листе шлюз и скафандр 14 мин, а от квартала до вокзала В поездом 8`);
verdict(`есть остаётся ${has - 16} мин, если скафандр снимать не надо, и ${has - 16 - 28} мин, если надо туда и обратно`, has - 44 >= 15);
say(`  все пятеро: ${P.people.map((p) => `${p.who.toLowerCase()} ${ru(p.km, 1)} км, смена ${p.shift.join('–')}`).join('; ')}`);

say('\n8. ЖИЗНЬ СМЕНЫ ПО НОРМАМ ПВ-070, пороги ЖС-1…ЖС-3 в README');
{ const aft = jobs.filter((j) => j.km >= 18), toKitchen = (km) => Math.min(minutes(Math.abs(km - KITCHEN) * 1000), minutes(foot(km)) + T.interval / 120 + ride(near(km), near(KITCHEN)) + minutes(foot(KITCHEN)));
  const L1 = aft.map((j) => [toKitchen(j.km), j.n]), in5 = (L) => sum(L.filter(([v]) => v <= 5).map((x) => x[1])) / sum(L.map((x) => x[1])) * 100;
  verdict(`ЖС-1. за 18-м км до кухни в городе в одну сторону: у половины ${ru(share(L1, .5))} мин, у 95 % ${ru(share(L1, .95))}; за 5 минут успевают ${ru(in5(L1))} % людей (порог 95)`, in5(L1) >= 95);
  const at = PLACES.repair, L2 = aft.map((j) => [minutes(Math.min(...at.map((k) => Math.abs(k - j.km))) * 1000), j.n]);
  verdict(`ЖС-2. кухни на 28 постах обхода, пешком вдоль: у половины ${ru(share(L2, .5), 1)} мин, у 95 % ${ru(share(L2, .95), 1)}; за 5 минут успевают ${ru(in5(L2))} % (порог 95)`, in5(L2) >= 95);
  const step = 2 * 5 * 60 * WALK, rooms = Math.ceil(42000 / step); say(`       чтобы любой за 18-м км дошёл пешком за 5 минут, место, где едят, нужно через каждые ${ru(step)} м, это ${rooms} мест вдоль одного борта`);
  const g = (c) => sum(D.services.filter((s) => s.group === 'city' === c).map((s) => s.staff)), round = g(false), city = g(true), kids = 38000, guests = G.peoplePerDay?.['рабочие с планеты'] ?? 14000, people = G.residents ?? 200000;
  const need = round * 5.37 / 3 + city * 7 / 5, have = people - kids + guests;
  verdict(`ЖС-3. мест ${ru(round + city)}: круглосуточным ${ru(round)} нужно ×1,79, городским ${ru(city)} только с выходными ×1,4, вместе ${ru(need)}; взрослых и приезжих рабочих ${ru(have)}`, need <= have);
  say(`       если числа станции это уже все люди по списку, а не места, их хватает, но тогда в каждой смене людей меньше трети: ${ru((round * 3 / 5.37 + city * 5 / 7))} на работе в сутки вместо ${ru(round + city)}`); }
