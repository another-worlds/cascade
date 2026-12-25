// What moves at 15:00, the change of the second shift, and the joints where one service hands over to another:  node rush.mjs [json]
// Numbers: fabric.json; loads of rings and lines from ../city-local/local.mjs, of freight, power and water from ../city-net/net.mjs. Nothing is typed twice.
import {execFileSync} from 'node:child_process'; import {fileURLToPath} from 'node:url'; import {writeFileSync} from 'node:fs';
import {F, G, L, R, N, at, flat, moved, nodes, plots, sum, use, way, got, homes, bases, people, lines, baked} from './fabric.mjs';
const run = (f) => JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL(f, import.meta.url)), 'json'], {maxBuffer: 1 << 27})); export const X = run('../city-net/net.mjs'), W = run('../city-local/local.mjs'), Q = F.rush;
const len = (P) => sum(P.slice(1).map((q, i) => flat(P[i], q))), toBox = (p, b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
// ---- who still needs the shuttle of the shift
const far = (b) => Math.min(...nodes.map((n) => toBox(n.at, b))) > Q.shift.near, box0 = new Map(moved.map((m) => [m.id, m])), works = plots.filter((p) => ['works', 'heavy'].includes(p.kind));
const oldBox = (p) => { const m = box0.get(p.id); if (!m) return p.box; const w = (p.box[2] - p.box[0]) / 2, d = (p.box[3] - p.box[1]) / 2; return [m.from[0] - w, m.from[1] - d, m.from[0] + w, m.from[1] + d]; };
const j0 = sum(works.filter((p) => far(oldBox(p))).map((p) => p.jobs)), j1 = sum(works.filter((p) => far(p.box)).map((p) => p.jobs)); export const shift = {before: j0, after: j1, share: j1 / j0, trips: Q.shift.trips * j1 / j0, flights: Q.shift.flights * j1 / j0, air: Q.shift.air * j1 / j0, lines: 1 + Q.shift.trips * (1 - j1 / j0) / Q.shift.lines};
// ---- trains and cars
const ring = R.rings.map((r) => { const P = [...r.stops, r.stops[0]].map((s) => s.at), m = len(P) * 1.08, t = m / R.platform.far + r.stops.length * R.platform.dwell; return {id: r.id, metres: m, trains: 2 * Math.round(t / R.platform.headway)}; }), cars = sum(W.lines.map((l) => l.trains));
// ---- ships
const small = Q.small.of * Q.small.trips * Q.small.peak, orbit = Q.orbit.day / 24 * Q.orbit.peak * 2, haul = X.gates.ships * 2; const cleft = len(N.wall ? [[-10500, 2700], [-6400, 1900], [-3600, 820], [-1500, 70], [-246, 0]] : []);
const bargeDay = Math.max(X.ore, X.spoil) / Q.barge.tons * 2, bargeWay = len([[-10500, 2700], [-6400, 1900], [-3600, 820]]), cartDay = (X.led.metal.come + X.led.parts.come + X.out + X.led.metal.own) / 3.2 / Q.cart.boxes, cartWay = way.filter((w) => w === 'cargo').length * G * .18;
export const flows = [
  {id: 'orbit', name: Q.orbit.name, hour: orbit, air: orbit * Q.orbit.minutes / 60, where: 'ущелье'}, {id: 'haul', name: Q.haul.name, hour: haul, air: haul * Q.haul.minutes / 60, where: 'ущелье и север'}, {id: 'queue', name: Q.queue.name, hour: haul / 2, air: Q.queue.ships, where: 'над морем'},
  {id: 'small', name: Q.small.name, hour: small, air: small * Q.small.minutes / 60, where: 'над улицами'}, {id: 'guard', name: Q.guard.name, hour: 0, air: Q.guard.ships, where: 'по кругу'}, {id: 'shift', name: Q.shift.name, hour: shift.flights, air: shift.air, where: 'от колец к дальним цехам'},
  {id: 'train', name: 'поезда двух колец', hour: 4 * 3600 / R.platform.headway, air: sum(ring.map((r) => r.trains)), where: 'над улицами'}, {id: 'car', name: 'вагоны местных линий', hour: 5 * 2 * 3600 / L.shift.headway, air: cars, where: 'над улицами'},
  {id: 'barge', name: Q.barge.name, hour: bargeDay / 24, air: bargeDay * bargeWay / Q.barge.speed / 86400, where: 'раскол, запад'}, {id: 'cart', name: Q.cart.name, hour: cartDay * 1.43 / 14, air: cartDay * 1.43 / 14 * cartWay / Q.cart.speed / 3600, where: 'грузовая дорога'}];
export const sky = sum(flows.filter((f) => ['orbit', 'haul', 'queue', 'small', 'guard'].includes(f.id)).map((f) => f.air));
// ---- joints: load with one channel broken
const cross = (() => { const seen = new Set(); let n = 0; use.forEach((u, i) => { if (u !== 'rift' || way[i] !== 'street' || seen.has(i)) return; n++; const q = [i]; seen.add(i); while (q.length) { const c = q.pop(); for (const j of [c - 1, c + 1, c - 240, c + 240, c - 241, c + 241, c - 239, c + 239]) if (use[j] === 'rift' && way[j] === 'street' && !seen.has(j)) { seen.add(j); q.push(j); } } }); return n; })();
const markets = nodes.length - R.rings.flatMap((r) => r.stops).filter((s) => s.line).length, J = (name, between, n, need, one, unit, border, who, fail) => ({name, between, n, need, one, unit, load: need / one / n, broken: need / one / Math.max(1, n - 1), border, who, fail});
const cars1 = sum(flows.filter((f) => ['orbit', 'haul', 'small'].includes(f.id)).map((f) => f.hour)) * .55, topLine = Math.max(...W.lines.map((l) => l.top)) * shift.lines, stopUse = W.lines.flatMap((l) => l.stops.map((s) => (R.rings.some((r) => r.stops.some((q) => flat(q.at, s.at) < 60)) ? 0 : homes.some((h) => toBox(s.at, h.box) < 250) ? -s.use : s.use * shift.lines))), stopTop = Math.max(...stopUse), stopHome = -Math.min(...stopUse), trade = X.led.food.come + X.led.food.own + people * 1.1 / 1000;
export const joints = [
  J('Вход кораблей', 'небо / ущелье', 4, cars1, 120, 'кораблей в час', 'разрыв стены: ниже кромки раскола летят по дорожкам, две внутрь, две наружу', 'диспетчер стены: держит между кораблями полминуты', 'корабли встают кругом над морем, в порту пусто'),
  J('Гавани громад', 'корабли / грузовая дорога', 2, X.gates.inn + X.gates.out, 560, 'тонн в час', 'жёлтая черта у края палубы: под стрелу без спроса не входят', 'стропальщик: ловит ящик направляющей', 'корабли ждут над морем, цеха берут из запаса'),
  J('Досмотр порта', 'челноки / улица', 6, orbit / 2 * 70 * 1.25, 500, 'людей в час', 'рамы: за ними уже город', 'досмотрщик: смотрит в сумку, пока лента стоит', 'толпа в зале, смена с «Ворот» опоздала'),
  J('Рудный причал', 'баржа / лента', 3, X.ore / 24, 1000, 'тонн в час', 'край раскола: внизу вода и баржи, наверху цеха', 'крановщица: выбирает ковшом угол трюма', 'баржи стоят хвостом до стены, печи стынут'),
  J('Лента руды', 'раскол / печи', 2, X.ore / 24, 1800, 'тонн в час', 'закрытая галерея над улицей: пыль внутри', 'обходчик: слушает ролики', 'печь держит жар четыре часа, потом её гасят'),
  J('Насыпь отвала', 'баржа / стена', 3, X.spoil / 24, 1000, 'тонн в час', 'подошва стены: дальше только машины', 'машинист отвала: сыплет на сторону пустыни', 'шлак некуда деть, баржи не уходят за рудой'),
  J('Ворота цеха', 'грузовая дорога / двор', works.length, cartDay * 1.43 / 14, 4, 'поездов тележек в час', 'шлагбаум двора: дорога общая, двор свой', 'кладовщик: сверяет номер ящика с биркой', 'готовое копится во дворе, цех встаёт к вечеру'),
  J('Грузовой этаж плиты', 'грузовая дорога / деловой район', 8, trade * .36 * 1.43 / 14 / 3.2, 6, 'ящиков в час', 'нулевой уровень базы: тележки ниже, люди выше', 'лифтёр: отправляет рыбу раньше мебели', 'к обеду в столовых центра меню из двух строк'),
  J('Улица под линией', 'вагон / улица', stopTop > stopHome / 2 ? 2 : 3, stopTop > stopHome / 2 ? stopTop : stopHome, 2700, 'людей в час на самой людной', 'опора с двумя лифтами, у жилой громады с тремя: наверху ветер, внизу лавки', 'дежурный: держит дверь для коляски', 'на перрон идут по лестнице, 40 м вверх'),
  J('Перегон линии', 'дом / цех', 1, topLine, 9040, 'людей в час в одну сторону', 'балка над крышами', 'наладчик на тележке: меняет ролик', 'в обход по другой линии или челноком'),
  J('Ступени', 'кольцо / кольцо', 12, 40975, 5200, 'людей в час', 'перрон между двумя поездами', 'дежурная: разводит встречные потоки', 'пересадка вдвое дольше, смена опаздывает'),
  J('Вестибюль громады', 'улица / дом', 14, Math.max(...homes.map((h) => h.people)) * .7 * .2, 600, 'людей в час', 'стеклянная стена: снаружи пыль, внутри чисто', 'вахтёр: принимает посылку с тележки', 'очередь к лифтам выходит на улицу'),
  J('Мосты через раскол', 'север / юг', cross, 22866, 11300, 'людей в час', 'пропасть 200 м, под мостом корабли', 'мостовик: натягивает сетку под перилами', 'поезд разворачивается на краю, пешком по соседнему'),
  J('Рынок у остановки', 'теплицы и склады / дома', nodes.length, trade * 1000 / 14 * 1.43, 2400, 'килограммов в час', 'навес: телега дальше не едет', 'торговка: режет пломбу на ящике, считает дыни', 'идут на соседний рынок, 8 минут'),
  J('Водовод', 'баки / дома', 2, X.water.day / 24 * 1.8, 1.5 * 7000 / 24 * 1.333, 'тонн в час', 'задвижка у подошвы уступа', 'обходчик: крутит задвижку руками', 'верхние этажи без воды через шесть суток'),
  J('Кольцо тока', 'станции / город', 3, X.power.load * 1000, 2200, 'мегаватт', 'подстанция: забор и чистая полоса', 'электрик: ставит заземление', 'гаснут витрины, потом печи; поезда едут на батареях'),
  J('Площадка смены', 'кольцо / дальний цех', 4, 43 * shift.share, 24, 'рейсов в час на самой занятой', 'крыша станции, жёлтый круг', 'старший бригады: считает людей по каскам', 'бригада едет вагоном, плюс 12 минут')];
export const T8 = {n: joints.length, worst: joints.slice().sort((a, b) => b.broken - a.broken)[0]}; export {ring, cars, cleft, bargeDay, cartDay, cross, markets};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = (v, n = 1) => v.toFixed(n).replace('.', ',');
  const of = (id) => flows.find((q) => q.id === id).air;
  if (process.argv[2] === 'bake') { writeFileSync(process.argv[3], JSON.stringify({...baked(), rush: {shift: shift.air, trains: of('train'), cars: of('car'), carts: Math.round(of('cart')), ringLegs: R.rings.reduce((n, r) => n + r.stops.length, 0)}})); console.log('записано'); process.exit(); }
  if (process.argv[2] === 'json') console.log(JSON.stringify({shift, flows, sky, ring, cars, joints, cross}));
  else { console.log(`Челнок смены: рабочих дальше ${Q.shift.near} м от остановки было ${Math.round(j0)}, стало ${Math.round(j1)}; рейсов ${Math.round(shift.flights)} в час, в воздухе ${f(shift.air)}; линиям в ${f(shift.lines, 2)} раза больше людей, самый тесный перегон ${f(.45 * shift.lines * 100, 0)} % просторных мест`);
    for (const q of flows) console.log(`  ${q.name}: ${f(q.hour, 0)} в час, сразу ${f(q.air)} (${q.where})`); console.log(`Настоящих кораблей в небе и в ущелье: ${f(sky)}`);
    console.log(`Т8 ${joints.length >= 12 && joints.every((j) => j.broken <= 1) ? 'да' : 'НЕТ'}: стыков ${joints.length}`); for (const j of joints) console.log(`  ${j.name} (${j.between}): ${j.n} по ${f(j.one, 0)} ${j.unit}, надо ${f(j.need, 0)}: ${f(j.load * 100, 0)} %, без одного ${f(j.broken * 100, 0)} %`); }
}
