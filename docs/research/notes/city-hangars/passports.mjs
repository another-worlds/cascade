// The check of the passports of six bodies: node passports.mjs
// It reads passports.json (numbers), passports.md (the seven lines) and the plan's
// own places in run.mjs, and prints what does not hold. «now»: the drawing and the
// game as they are; «need»: what the passports ask for. Exit code 1 when a passport
// breaks its own «need»; what fails «now» is printed and is the result, not a bug.
import {readFileSync} from 'node:fs';
process.argv[2] ??= 'quiet'; // run.mjs prints its whole report when it is started without a word
const {PLACES, run} = await import('./run.mjs');
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const D = JSON.parse(read('./passports.json')), page = read('../../../design/city-update/passports.md'), {city, guess: G, train, bodies} = D;
const n0 = (v) => Math.round(v).toLocaleString('ru-RU'), pad = (s, k) => String(s).padEnd(k), sum = (a) => a.reduce((x, y) => x + y, 0);
const bad = {now: [], need: []}, fail = (when, text) => { bad[when].push(text); return `НЕТ: ${text}`; };

// ---- people of the peak hour, both ways together
const perJob = city.commute / city.jobs, trips = city.commute + city.shop;
const lift = (() => { const g = G.lift, round = 2 * g.climb / g.speed + g.stops * g.stopSeconds + g.doorSeconds; return 3600 / round * g.people * 2; })();
const peopleOf = (b, P) => {
  const staff = b.jobs * perJob, home = b.residents / city.people * trips, shop = b.use === 'trade' ? city.shop * b.jobs / city.tradeJobs : 0;
  const byShip = 2 * ((P.in.shuttle ?? 0) * G.shuttleSeats + (P.in.own ?? 0) * G.ownSeats), best = 2 * ((P.in.shuttle ?? 0) * G.bigShuttleSeats + (P.in.own ?? 0) * G.ownSeats);
  const own = staff + home + shop; // a port's passengers come by ship and go on by train
  return {staff, home, shop, own, byShip, best, all: own + (b.transit ? 2 * byShip : 0), ground: b.transit ? own + byShip : own - byShip};
};
// ---- ships: how many a place can take at most (waiting ≤ 5 min for 95 %, all gates work)
const p95 = (P, o, n = 20) => { const w = Array.from({length: n}, (_, i) => run(P, {...o, seed: 11 + i * 7}).wait).flat().sort((a, b) => a - b); return w[Math.floor(w.length * 0.95)] / 60; };
const times = (P, m) => ({...P, in: Object.fromEntries(Object.entries(P.in).map(([k, v]) => [k, v * m]))});
const most = (P) => { let m = 1; while (m < 4 && p95(times(P, m + 0.1), {}, 6) <= 5) m += 0.1; return m; };
const sky = (arrivals) => 2 * arrivals * G.skyMinutes / 60;

const LINES = ['Что делает', 'Кто приходит', 'Что входит и выходит', 'Места', 'Если сломается', 'Форма из работы', 'Видно издалека'];
const ring = 3600 / (train.lap / train.trains) * train.people, rows = [];
let skyDay = 0, skyMost = 0, arrivals = 0;
for (const [id, b] of Object.entries(bodies)) {
  const P = PLACES[b.plan], H = peopleOf(b, P), out = [], part = page.split(/^### /m).find((s) => s.includes(`\`${id}\``)) ?? '';
  // 1. seven lines
  const lost = LINES.filter((l) => !new RegExp(`\\| \\*\\*${l}\\*\\* \\| \\S.{8,}\\|`).test(part)); out.push(`1 семь строк: ${lost.length ? fail('need', `${id}: нет строк ${lost.join(', ')}`) : 'да'}`);
  // 2. ships as in the plan
  const ships = sum(Object.values(P.in)); arrivals += ships; out.push(`2 кораблей в час: ${ships === b.ships && P.gates === b.gates ? `${ships}, как в плане` : fail('need', `${id}: в паспорте ${b.ships} и ${b.gates} ворот, в плане ${ships} и ${P.gates}`)}`);
  // 3. the sky they feed against the gates
  const m = most(P), feeds = sky(ships), allow = sky(ships * m); skyDay += feeds; skyMost += allow;
  out.push(`3 небо: день ${feeds.toFixed(1)}, пик ${(feeds * G.peak).toFixed(1)}, ворота позволяют ${allow.toFixed(1)}: ${feeds * G.peak <= allow ? 'да' : fail('need', `${id}: небо в пик ${(feeds * G.peak).toFixed(1)} больше, чем позволяют ворота`)}`);
  // 4. one gate, one lift, one entrance, one line out
  const day = p95(P, {gatesOut: 1}), top = p95(P, {gatesOut: 1, rate: () => G.peak}), [k, w] = b.need.entrances, width = H.ground / 3600 / G.flowPerMetre;
  out.push(`4 без одних ворот: день ${day.toFixed(1)} мин ${day <= 5 ? 'да' : fail('need', `${id}: без одних ворот ждать ${day.toFixed(1)} мин`)}, пик ${top.toFixed(1)} мин ${top <= 5 ? 'да' : fail('now', `${id}: без одних ворот в час пик ждать ${top.toFixed(1)} мин при пороге 5`)}`);
  out.push(`  лифтов сейчас ${b.now.lifts}: ${b.now.lifts > 1 ? 'да' : fail('now', `${id}: лифтов для людей в чертеже нет`)}; нужно ${(H.all / lift).toFixed(1)}, в паспорте ${b.need.lifts}, без одного ${(b.need.lifts - 1) * lift >= H.all ? 'проходит' : fail('need', `${id}: без одного лифта не проходит`)}`);
  out.push(`  входов сейчас ${b.now.entrances}: ${b.now.entrances > 1 ? 'да' : fail('now', `${id}: вход один`)}; ширина ${width.toFixed(1)} м, в паспорте ${k} по ${w} м, без одного ${(k - 1) * w >= width && w >= G.leastEntrance ? 'проходит' : fail('need', `${id}: без одного входа не проходит`)}`);
  // 5. people in = people carried
  const foot = b.now.nearestHome <= G.walkMetres ? H.own * 0.12 : 0, byTrain = train.nearestHome <= G.walkMetres && b.now.stopMetres <= G.walkMetres ? Math.min(H.ground, ring) : 0, left = H.ground - foot - byTrain;
  out.push(`5 люди в 15:00: всего ${n0(H.all)}; кораблями ${n0(H.byShip)} (${(H.byShip / H.all * 100).toFixed(1)} %), пешком от жилья ${n0(foot)}, нынешним поездом ${n0(byTrain)}, остались ${n0(left)}: ${left <= H.all * 0.01 ? 'да' : fail('now', `${id}: ${n0(left)} человек в час не на чем ехать`)}`);
  // cargo: what the place eats against what its own gates take
  const cargo = (P.in.cargo ?? 0) * G.cargoShipTons + (P.in.heavy ? G.heavyTonsPerHour : 0), eats = b.eats / G.workHours;
  out.push(`  груз: съедает ${eats.toFixed(1)} т/ч, свои ворота ${cargo} т/ч: ${cargo >= eats ? 'да' : fail('now', `${id}: ${(eats - cargo).toFixed(1)} т груза в час приходит неизвестно как`)}`);
  rows.push({id, b, H}); console.log(`\n${id} (${P.name}): сотрудники ${n0(H.staff)}, жители ${n0(H.home)}, покупатели ${n0(H.shop)}\n  ${out.join('\n  ')}`);
}
// ---- the stations: the bodies that share one, one line of two is out
console.log('\nСтанции, людей в час в одну сторону');
for (const s of new Set(rows.map((r) => r.b.need.station))) {
  const r = rows.filter((x) => x.b.need.station === s), one = sum(r.map((x) => x.H.ground)) / 2, lines = Math.min(...r.map((x) => x.b.need.lines));
  console.log(`  ${pad(s, 26)} ${n0(one)}; нынешний поезд весь ${n0(ring)}; без одной линии ${(lines - 1) * G.lineOneWay >= one ? 'проходит' : fail('need', `${s}: без одной линии не проходит`)} (линия 40 тысяч, догадка)`);
}
const total = (k) => sum(rows.map((r) => r.H[k]));
console.log(`\nВсе шесть: прилётов ${arrivals} в час, небо днём ${skyDay.toFixed(1)}, ворота позволяют ${skyMost.toFixed(1)}; людей ${n0(total('all'))}, кораблями ${n0(total('byShip'))} (${(total('byShip') / total('all') * 100).toFixed(1)} %), с челноками на 40 мест было бы ${n0(total('best'))} (${(total('best') / total('all') * 100).toFixed(0)} %)`);
console.log(`Город: в 7:00 едут ${n0(city.morning)}, в 15:00 ${n0(trips)}; лифт возит ${n0(lift)} в час; грузовик чертежа везёт ${(city.cargoPerDay / city.trucksPerDay).toFixed(2)} т; привозят ${n0((city.cargoPerDay - city.madePerDay) / G.workHours)} т/ч`);
if (Math.abs(skyDay - 30) > 1.5) fail('need', `небо ${skyDay.toFixed(1)}, а цель 30`);
console.log(`\nНЕ СХОДИТСЯ СЕЙЧАС (${bad.now.length}):\n  ${bad.now.join('\n  ')}\n\nПАСПОРТА НЕ ДЕРЖАТ СВОЁ (${bad.need.length}):\n  ${bad.need.join('\n  ') || 'ничего'}`);
process.exitCode = bad.need.length ? 1 : 0;
