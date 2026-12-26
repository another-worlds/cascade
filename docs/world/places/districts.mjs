// The two anchors by districts: people, work, what comes and goes, power, waste, what runs out first. Every total must equal the whole. Run: node docs/world/places/districts.mjs
// The districts of the station are groups of its own thirty sections (docs/research/notes/station-schemes/nets.mjs of branch claude/2026-12-23-station-structure);
// the districts of the city are the places of net.md, fabric.md and passports.md (branch claude/2026-12-25-city-schemes).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read, plain } from '../model.mjs';
const here = p => fileURLToPath(new URL(p, import.meta.url)), W = plain(read()), RUN = JSON.parse(fs.readFileSync(here('../run.json'), 'utf8')), FL = JSON.parse(fs.readFileSync(here('../anchors/flows.json'), 'utf8')).chance, m = k => FL[k][1];
export const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '), big = x => x >= 1e6 ? n(x / 1e6, 2) + ' млн' : x >= 1e4 ? n(x / 1e3) + ' тыс.' : x >= 10 ? n(x) : n(x, 1);
const P = id => W.places.find(p => p.id === id), L = (p, l) => P(p).lines.find(x => x.id === l), sum = o => Object.values(o).reduce((a, b) => a + b, 0), way = (a, b, g) => RUN.flow.filter(x => x.a === a && x.b === b && x.good === g).reduce((s, x) => s + x.t_day, 0);
/** Whole number q shared out by weights, to the last unit. */
const share = (q, w) => { const all = sum(w), out = Object.fromEntries(Object.entries(w).map(([k, x]) => [k, Math.floor(q * x / all)])); let left = Math.round(q) - sum(out); for (const k of Object.keys(w).sort((a, b) => w[b] - w[a])) { if (left <= 0) break; if (w[k]) { out[k]++; left--; } } return out; };
const add = (D, k, what, q) => { for (const [id, x] of Object.entries(q)) if (x) (D[id][k][what] = (D[id][k][what] || 0) + x); };
const days = (p, g, used) => P(p).goods[g].cap * P(p).goods[g].fill / used * 24, eaten = (p, g) => P(p).people * (P(p).uses?.[g] || 0) / 1000; // hours of a usual store by the use of a usual day

// ---------------------------------------------------------------- the station
const G = P('gate'), SEC = { gate: 1, under: 3, bazaar: 1, piers: 1, town: 3, cargo: 5, tanks: 2, yard: 7, spare: 3, power: 4 }, HOME = { gate: 2000, under: 974400, bazaar: 324800, piers: 324800, town: 840500, cargo: 10000, tanks: 4000, yard: 14000, spare: 1500, power: 4000 }; // town: 640 800 below and 200 000 on the podium
const gate = {
  gate: { name: 'Вход', km: '0–2', what: 'карантин, буксиры, спасатели', fail: ['встал луч досмотра на кольце м1', 'места на подходе, корабли копятся перед носом', 1, 'system.md, стыки; час это догадка'] },
  under: { name: 'Нижний город, носовая часть', km: '2–8', what: 'дома под крышей, пит-стоп и гаражи, террасы, пропасть и рынок', fail: ['сломалась чистка воды секции', 'места в баках для стоков', 12, 'nets.md: стоков полсуток, воды и воздуха трое'] },
  bazaar: { name: 'Базар', km: '8–10', what: '24 площадки торговцев, весы, дома под ними', fail: ['встали весы', 'свободные площадки: торговец стоит 40 минут', 0.7, 'system.md: площадка на 40 минут'] },
  piers: { name: 'Пирсы', km: '10–12', what: '28 мест челноков, вокзал, личные ангары, дома под ними', fail: ['порвались сразу обе нитки воды', 'запасы воды у мест челноков', 10, 'nets.md: бак на 10 часов; одна нитка из двух держит всё'] },
  town: { name: 'Верхний город', km: '12–18', what: 'подиум, дома под большим кольцом, город на стене, фермы, диспетчерская', fail: ['встали грузовые ворота города', 'товары и еда в лавках', 48, 'system.md: запас на двое суток'] },
  cargo: { name: 'Груз', km: '18–28', what: '16 мест гигантов, рвы, сортировка, высотный склад, ворота фидеров', fail: ['порвались сразу обе нитки воды', 'запасы воды у места гиганта', 6, 'nets.md: бак на 6 часов; одна нитка из двух держит всё'] },
  tanks: { name: 'Баки', km: '28–32', what: 'двенадцать шаров воды, два места танкеров', fail: ['не пришли танкеры', 'запасы воды кораблям', () => days2('water'), 'запас модели, трое суток: так решил Лёша 26 декабря; на листе станции 30'] },
  yard: { name: 'Верфь и заводы', km: '32–46', what: 'три корпуса гигантов, цеха, слипы, кольцо Б', fail: ['не пришли суда с металлом', 'запасы металла', () => days('gate', 'metal', m('gate_hull') * L('gate', 'yard').in.metal + m('gate_parts_own') * L('gate', 'shops').in.metal + eaten('gate', 'metal')), 'запас модели; титанового сплава хватает на двое с половиной суток'] },
  spare: { name: 'Запас', km: '46–52', what: 'голые рамы: сюда станция растёт', fail: null },
  power: { name: 'Энергия', km: '52–60', what: 'реакторы, холод, крылья, через которые уходит жар', fail: ['отказало одно плечо', 'ничего: второе держит всё', null, 'nets.md; в более ранней system.md гаснет половина станции'] },
};
const days2 = () => G.goods.water.cap * G.goods.water.fill / m('gate_ship_water') * 24;
const blank = D => { for (const d of Object.values(D)) Object.assign(d, { homes: 0, jobs: {}, inn: {}, out: {}, mw: {}, waste: {} }); };
blank(gate); for (const k in gate) gate[k].homes = HOME[k]; if (sum(HOME) !== G.people) throw new Error('homes of the station ' + sum(HOME));
const only = (...k) => Object.fromEntries(Object.keys(gate).map(x => [x, k.includes(x) ? 1 : 0])), mix = o => Object.fromEntries(Object.keys(gate).map(x => [x, o[x] || 0]));
const jobs = Object.fromEntries(fs.readFileSync(here('../people.md'), 'utf8').split('\n').filter(x => /^\| [^|]+ \| \d[\d\s]* \|/.test(x)).map(x => x.split('|').map(y => y.trim())).map(x => [x[1].split(':')[0], +x[4].replace(/\D/g, '') || 0]));
const WHERE = { // who works where: by the homes they serve, by sections that live by themselves, or in one place
  homes: ['Торг и мастерские', 'Школы и управа', 'Больницы', 'Уборка и переработка', 'Чистая вода и стоки', 'Воздух', 'Гарнизон и стража'], sections: ['Поезд и лифты', 'Связь и приборы', 'Тяжесть и насосы шлюзов'], both: ['Обход и ремонт', 'Спасатели'],
  at: { 'Еда': { ...share(80, HOME), town: 20 + share(80, HOME).town }, 'Груз': { cargo: 1 }, 'Верфь': { yard: 1 }, 'Цеха': { yard: 1 }, 'Энергия': { power: 1 }, 'Холод': { power: 1 }, 'Причалы А и Б': { under: 1, bazaar: 1 }, 'Вокзалы В и Г': { piers: 1 }, 'Досмотр и карантин': { gate: 1, town: 1 }, 'Грузовая дорога': { cargo: 7, town: 3 }, 'Склад запчастей': { cargo: 1 }, 'Топливо и вода': { tanks: 1 }, 'Патруль, оборона, арсенал': { gate: 1 }, 'Лоцманы и буксиры': { gate: 1 }, 'Диспетчер неба': { town: 1 } },
};
for (const [s, q] of Object.entries(jobs)) { const w = WHERE.homes.includes(s) ? HOME : WHERE.sections.includes(s) ? SEC : WHERE.at[s] ? mix(WHERE.at[s]) : WHERE.both.includes(s) ? null : undefined; if (w === undefined) throw new Error('no place for the service ' + s); if (w) add(gate, 'jobs', s, share(q, w)); else { add(gate, 'jobs', s, share(q / 2, HOME)); add(gate, 'jobs', s, share(q - Math.round(q / 2), SEC)); } }
const name = Object.fromEntries(W.goods.map(g => [g.id, g.name]));
const eat = { wares: 'товары', food: 'еда', parts: 'детали', cells: 'батареи', metal: 'металл', modules: 'модули', meds: 'лекарства' };
for (const [g, t] of Object.entries(eat)) { const q = G.people * (G.uses[g] || 0) / 1000; if (!q) continue; add(gate, 'inn', t, share(q, HOME)); if (g !== 'food' && g !== 'meds') add(gate, 'waste', 'отслужившие вещи', share(q, HOME)); }
add(gate, 'inn', 'долив питья', share(G.people * 0.214 * 0.02, HOME)); add(gate, 'waste', 'стоки, вернутся водой', share(G.people * 0.214 * 0.98, HOME));
const ships = { giants: 790000, feeders: 19200, shuttles: 10800, own: 1440, traders: 720, tugs: 260 }, sw = m('gate_ship_water') / sum(ships); // nets.mjs: calls a day and tonnes a call
add(gate, 'out', 'вода кораблям', mix({ cargo: (ships.giants + ships.feeders) * sw, piers: ships.shuttles * sw, under: ships.own * 0.75 * sw, bazaar: (ships.own * 0.25 + ships.traders) * sw, gate: ships.tugs * sw }));
add(gate, 'inn', 'вода танкерами', mix({ tanks: m('gate_water') })); add(gate, 'inn', 'кассеты с гигантов', mix({ cargo: m('gate_cass_in') })); add(gate, 'out', 'кассеты на гиганты', mix({ cargo: m('gate_cass_out') })); add(gate, 'out', 'товары планете, городу и поясу', mix({ cargo: m('gate_wares_out') }));
add(gate, 'inn', 'металл', mix({ yard: m('gate_hull') * L('gate', 'yard').in.metal + m('gate_parts_own') * L('gate', 'shops').in.metal })); add(gate, 'out', 'детали и модули', mix({ yard: m('gate_parts_own') + RUN.lines.filter(x => x.at === 'gate' && x.line === 'modules').reduce((a, x) => a + x.t_day, 0) })); { const up = m('gate_food_in') + m('gate_parts_in') + m('gate_metal_belt') + m('gate_metal_moon') + m('gate_alloy'); add(gate, 'inn', 'еда, металл и детали снизу, с Луны и из пояса', mix({ cargo: up })); add(gate, 'out', 'то же районам станции', mix({ cargo: up })); }
add(gate, 'inn', 'титановый сплав', mix({ yard: m('gate_alloy') })); add(gate, 'inn', 'детали', mix({ yard: m('gate_hull') * L('gate', 'yard').in.parts })); add(gate, 'out', 'корпуса', mix({ yard: m('gate_hull') })); add(gate, 'out', 'еда с ферм', mix({ town: m('gate_food_own') }));
add(gate, 'mw', 'дома', share(G.people * G.power.kw_person / 1000, HOME)); add(gate, 'mw', 'сортировка', mix({ cargo: L('gate', 'sort').mw })); add(gate, 'mw', 'фермы', mix({ town: L('gate', 'farms').mw })); add(gate, 'mw', 'верфь и цеха', mix({ yard: L('gate', 'yard').mw + L('gate', 'shops').mw + L('gate', 'modules').mw }));

// ---------------------------------------------------------------- the city
const K = P('city'), CH = { port: 0, rift: 0, cascade: 0, store: 0, centre: 0, second: 0, homes: 483000, west: 173000, far: 15000, heavy: 0, light: 0, ridge: 0, wall: 0 };
const city = {
  port: { name: 'Порт «Стрелка»', km: 'у раскола', what: 'челноки, малые корабли, «Площадка 1», квартира игрока', fail: ['закрыты ворота порта', 'места, корабли ждут в стороне', 1, 'README города, ОГ-5; час это догадка'] },
  rift: { name: '«Раскол»', km: 'запад', what: 'баржи с рудой, плавка, верхний порт, восточная дверь, станция тока в щели', fail: ['не пришли баржи', 'запасы руды у печей', () => days('city', 'ore', m('city_ore')), 'запас модели'] },
  cascade: { name: '«Каскад»', km: 'север, 3,4 км от порта', what: 'мегадок на 36 мест, сортировка, груз сходит по ступеням', fail: ['закрыт «Каскад»', 'ничего: «Раскол» кормит город один, занят на 67 %', null, 'net.md, Н3'] },
  store: { name: 'Главный склад', km: 'у станции «Порт»', what: 'запас города на трое суток', fail: ['встал грузовой поезд', 'товары на рынках у остановок', 24, 'догадка: рынок держит сутки'] },
  centre: { name: 'Деловой центр', km: 'у «Ступеней»', what: '62 % лавок и контор, Главный дом, пересадка двух колец', fail: ['встали «Ступени»', 'терпение и время: смена опаздывает', 0.5, 'догадка о минутах; transit.md: одна пересадка на два кольца'] },
  second: { name: 'Вторые центры', km: 'у пересадок', what: 'ещё 38 % лавок и контор: «Северо-запад», «Восток 4», «Запад 1», «Торговый 4»', fail: ['встал грузовой поезд', 'товары на рынках', 24, 'догадка: рынок держит сутки'] },
  homes: { name: 'Жилые громады города', km: 'внутри колец', what: '19 громад, люди живут узким поясом', fail: ['погасла одна станция тока из трёх', 'ничего: две держат всё, заняты на 79 %', null, 'net.md, Н4'] },
  west: { name: 'Дома за стеной', km: 'запад', what: 'шесть домов за отвалом: ветра осталось 39–67 %', fail: ['встал грузовой поезд', 'товары на рынках', 24, 'догадка: рынок держит сутки; без одной трубы из двух воды хватает, net.md, Н6'] },
  far: { name: 'Дальний дом', km: 'линия 7', what: 'одна громада в конце линии', fail: ['встала линия 7', 'дороги на работу: линия одна', 0.1, 'догадка о минутах; local.md: линия одна, при аварии возят челноки'] },
  heavy: { name: 'Тяжёлые цеха', km: 'восток, юго-восток, юг', what: '43 корпуса с подветренной стороны', fail: ['встала плавка', 'запасы металла', () => days('city', 'metal', m('city_metal')), 'запас модели'] },
  light: { name: 'Лёгкие цеха и мастерские', km: 'по всему городу', what: '177 корпусов: детали, батареи, ремонт', fail: ['встала плавка', 'запасы металла', () => days('city', 'metal', m('city_metal')), 'запас модели'] },
  ridge: { name: 'Вода и теплицы', km: 'гряда на севере и море на западе', what: 'опреснение у моря, верхние баки на 1 090 м, откуда вода идёт сама, теплицы', fail: ['встало опреснение', 'запасы воды в баках', () => days('city', 'water', m('city_water')), 'запас модели; баков города из net.md хватило бы на четверо суток'] },
  wall: { name: 'Стена', km: 'запад и юго-запад', what: 'отвал: 15 км в 140 м высотой, наверху машины', fail: null },
};
blank(city); if (sum(CH) !== K.people) throw new Error('homes of the city ' + sum(CH)); for (const k in city) city[k].homes = CH[k];
const cmix = o => Object.fromEntries(Object.keys(city).map(x => [x, o[x] || 0])), AREA = { heavy: 13.0, light: 58.0 + 8.7 }, JC = { all: 325000, works: 148500, trade: 80000, port: 5200, cascade: 9000, store: 5616, rift: 13500 }, rest = JC.all - JC.works - JC.trade - JC.port - JC.cascade - JC.store - JC.rift;
add(city, 'jobs', 'цеха', share(JC.works, cmix({ heavy: 24435, light: 27789 + 113000 }))); add(city, 'jobs', 'лавки и конторы', share(JC.trade, cmix({ centre: 62, second: 38 }))); for (const k of ['port', 'cascade', 'store', 'rift']) add(city, 'jobs', 'порт и груз', cmix({ [k]: JC[k] }));
add(city, 'jobs', 'вода, теплицы, ток, отвал', cmix({ ridge: 3000, rift: 1500, wall: 500 })); add(city, 'jobs', 'школы, врачи, поезда, службы', share(rest - 5000, CH));
const CUSE = { wares: 'товары', food: 'еда', parts: 'детали', cells: 'батареи', modules: 'модули', metal: 'металл', meds: 'лекарства', water: 'вода' };
for (const [g, t] of Object.entries(CUSE)) { const q = K.people * (K.uses[g] || 0) / 1000; if (!q) continue; add(city, 'inn', t, share(q, CH)); if (g === 'water') add(city, 'waste', 'пар и стоки', share(q, CH)); else if (g !== 'food' && g !== 'meds') add(city, 'waste', 'отслужившие вещи, на стену', share(q, CH)); }
const metal = m('city_metal'), cellsMade = m('city_cells'), partsMade = m('city_parts'), wk = share(partsMade, cmix({ heavy: 24435, light: 27789 + 113000 }));
add(city, 'inn', 'вода теплицам', cmix({ ridge: m('city_food_own') * L('city', 'green').in.water })); add(city, 'inn', 'бедная руда', cmix({ rift: m('city_ore') })); add(city, 'out', 'металл', cmix({ rift: metal })); add(city, 'waste', 'шлак, на стену', cmix({ rift: m('city_ore') - metal })); add(city, 'inn', 'шлак и отслужившее', cmix({ wall: m('city_ore') - metal + sum(Object.fromEntries(Object.entries(CUSE).filter(([g]) => !['water', 'food', 'meds'].includes(g)).map(([g]) => [g, K.people * (K.uses[g] || 0) / 1000]))) }));
add(city, 'inn', 'металл', cmix({ heavy: wk.heavy * L('city', 'works').in.metal, light: wk.light * L('city', 'works').in.metal + cellsMade * L('city', 'cells').in.metal })); add(city, 'out', 'детали', wk); add(city, 'out', 'батареи', cmix({ light: cellsMade }));
add(city, 'inn', 'ввоз: товары', cmix({ cascade: m('city_wares') })); add(city, 'inn', 'ввоз: еда', cmix({ cascade: m('city_food_in') })); add(city, 'out', 'вывоз: детали и батареи', cmix({ cascade: m('city_parts_out') + ['gate', 'arch', 'land', 'quarry', 'kupol'].reduce((a, b) => a + way('city', b, 'cells'), 0) })); add(city, 'out', 'своя еда', cmix({ ridge: m('city_food_own') }));
const mart = m('city_wares') + m('city_food_in'); add(city, 'inn', 'товары и еда с «Каскада»', cmix({ store: mart })); add(city, 'out', 'товары и еда на рынки', cmix({ store: mart })); add(city, 'out', 'вода кораблям', cmix({ port: RUN.ship_water_t_day.city })); add(city, 'inn', 'вода', cmix({ port: RUN.ship_water_t_day.city }));
for (const [k, w] of [['centre', 0.62], ['second', 0.38]]) { add(city, 'inn', 'товары и еда домам', cmix({ [k]: mart * w })); add(city, 'out', 'покупки людей', cmix({ [k]: mart * w })); }
// the same goods pass the port, the store and the shops; only the homes count them as used
 add(city, 'out', 'вода из моря', cmix({ ridge: m('city_water') }));
add(city, 'mw', 'дома', share(K.people * K.power.kw_person / 1000, CH)); add(city, 'mw', 'цеха', share(L('city', 'works').mw, cmix({ heavy: AREA.heavy * 3, light: AREA.light }))); add(city, 'mw', 'батареи', cmix({ light: L('city', 'cells').mw })); add(city, 'mw', 'плавка', cmix({ rift: L('city', 'smelt').mw })); add(city, 'mw', 'теплицы и вода', cmix({ ridge: L('city', 'green').mw + L('city', 'sea').mw }));

// ---------------------------------------------------------------- the totals must be the whole
const total = (D, k, what) => Object.values(D).reduce((a, d) => a + (what ? d[k][what] || 0 : typeof d[k] === 'number' ? d[k] : sum(d[k])), 0), CHECK = [], same = (t, a, b, by = 1) => { CHECK.push([t, a, b]); if (Math.abs(a - b) > by) throw new Error(`the districts do not add up: ${t} ${a} ${b}`); };
same('Станция, люди', total(gate, 'homes'), G.people, 0); same('Станция, работа', total(gate, 'jobs'), sum(jobs), 0); same('Станция, ток на полной мощности, МВт', total(gate, 'mw'), G.people * G.power.kw_person / 1000 + G.lines.reduce((a, l) => a + l.mw * (l.n || 1), 0), 1);
same('Станция, еда, т', total(gate, 'inn', 'еда'), G.people * G.uses.food / 1000); same('Станция, товары, т', total(gate, 'inn', 'товары'), G.people * G.uses.wares / 1000); same('Станция, вода кораблям, т', total(gate, 'out', 'вода кораблям'), m('gate_ship_water'));
same('Город, люди', total(city, 'homes'), K.people, 0); same('Город, работа', total(city, 'jobs'), JC.all, 0); same('Город, ток на полной мощности, МВт', total(city, 'mw'), K.people * K.power.kw_person / 1000 + K.lines.reduce((a, l) => a + l.mw * (l.n || 1), 0), 1); same('Город, детали, т', total(city, 'out', 'детали'), partsMade, 1); same('Город, вода из моря, т', total(city, 'out', 'вода из моря'), m('city_water')); same('Город, руда = металл и шлак, т', total(city, 'inn', 'бедная руда'), total(city, 'out', 'металл') + total(city, 'waste', 'шлак, на стену')); same('Город, вывоз деталей и батарей, т', total(city, 'out', 'вывоз: детали и батареи'), m('city_parts_out') + RUN.flow.filter(x => x.a === 'city' && x.good === 'cells').reduce((a, x) => a + x.t_day, 0));
same('Город, еда, т', total(city, 'inn', 'еда'), K.people * K.uses.food / 1000);
export { gate, city, CHECK, total, sum };

if (process.argv[1]?.endsWith('districts.mjs')) {
  const list = (o, k = 5) => { const r = Object.entries(o).sort((a, b) => b[1] - a[1]), rest = r.slice(k); return [...r.slice(0, k).map(([t, q]) => `${t} ${big(q)}`), ...(rest.length ? [`ещё ${rest.length} на ${big(rest.reduce((a, x) => a + x[1], 0))}`] : [])].join(', ') || '–'; }, hrs = h => h == null ? '–' : h < 1 ? `${n(h * 60)} мин` : h < 48 ? `${n(h)} ч` : `${n(h / 24, 1)} сут`, game = h => h == null ? '–' : h * 5 < 1.5 ? 'сразу' : h * 5 < 90 ? `${n(h * 5)} мин` : `${n(h / 12, 1)} ч`;
  const at = d => d.fail && (typeof d.fail[2] === 'function' ? d.fail[2]() : d.fail[2]), table = D => Object.values(D).map(d => `| **${d.name}**, ${d.km}${/^\d/.test(d.km) ? ' км' : ''}: ${d.what} | ${d.homes ? n(d.homes) : '–'} | ${n(sum(d.jobs))} | ${list(d.inn)} | ${list(d.out)} | ${sum(d.mw) ? n(sum(d.mw)) : '–'} | ${list(d.waste)} |`).join('\n');
  const first = D => Object.values(D).filter(d => d.fail).map(d => ({ d, h: at(d) })).sort((a, b) => (a.h ?? 1e9) - (b.h ?? 1e9)).map(({ d, h }) => `| ${d.name} | ${d.fail[0]} | ${d.fail[1]} | ${hrs(h)} | ${game(h)} | ${d.fail[3]} |`).join('\n'), hd = '| Район | Живут | Работают | Приходит, т в сутки | Уходит, т в сутки | Ток, МВт | Отходы, т в сутки |\n| --- | --- | --- | --- | --- | --- | --- |', hf = '| Район | Что сломалось | Что кончается первым | Через сколько | В игре, сутки за два часа | Откуда |\n| --- | --- | --- | --- | --- | --- |';
  const thing = total(gate, 'waste', 'отслужившие вещи');
  fs.writeFileSync(here('README.md'), `# «Ворота» и город по районам

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`districts.mjs\`, руками не править. Лёша, 25 декабря, 23:34: «наибольший уровень детализации, чтобы был на
городе и главной станции». Районы взяты с принятых страниц, числа из модели. Сумма районов равна целому, иначе скрипт падает.

## Станция «Ворота»

Районы это её же тридцать секций, собранные по работе ([план](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-station-structure/docs/design/main-station/system.md)). Жители по секциям взяты из расчёта поездов
станции: 2,3 млн внутри и 200 тысяч наверху.

${hd}
${table(gate)}

**Что видно.** Почти все живут в носовой трети: ${n((HOME.under + HOME.bazaar + HOME.piers + HOME.town) / G.people * 100, 1)} % людей на 16 километрах из 60. Дальше к корме идёт работа без домов. Порт, ради которого станция построена, это
${n((gate.cargo.jobs['Груз'] + gate.cargo.jobs['Грузовая дорога'] + gate.cargo.jobs['Склад запчастей']) / 1000)} тысячи человек у груза из ${n(sum(jobs) / 1e6, 2)} млн работающих.

### Чего не хватает первым

Одна поломка на район. Время до того, как это заметят люди. Короче всех запас у тепла: его нет вовсе, и секция без насосов сразу сбавляет работу (nets.md). Он один для всех, поэтому в
таблице его нет.

${hf}
${first(gate)}

## Город Каскад

${hd}
${table(city)}

**Что видно.** Дома, работа и груз стоят в разных местах, поэтому город живёт поездами: в деловом центре ${n(sum(city.centre.jobs) / 1000)} тысяч рабочих мест и ни одного жителя. Товары и еда проходят «Каскад», склад и
лавки, поэтому одни и те же тонны стоят в трёх строках, а съедают и изнашивают их только дома. Стена растёт на ${big(total(city, 'inn', 'шлак и отслужившее'))} т в сутки: это всё, что город не
смог превратить в металл, и всё, что износил.

### Чего не хватает первым

${hf}
${first(city)}

## Люди и места рядом

Кто здесь живёт по именам, чего хочет и что меняет: [порты](ports.md) станции и города, [остров «Архипелага»](island.md), [город под «Рудным-7»](rudny.md) и [двадцать его людей](mine.md), [все сорок шесть в одном мире](everyone.md).

## Что взять в игру

За 20–60 минут игры человек на месте застанет беду там, где запас от четырёх до двенадцати часов жизни: **стоки нижнего города** после одной поломки, **вода у места гиганта и у пирсов,** если порвались обе нитки. Всё
остальное или сразу (весы, пересадка, линия 7), или не за один вечер.

## Суммы

| Что | По районам | Целое |
| --- | --- | --- |
${CHECK.map(([t, a, b]) => `| ${t} | ${n(a)} | ${n(b)} |`).join('\n')}

## Где догадка и где спор

- **Отслужившие вещи станции девать некуда.** Их ${big(thing)} т в сутки, это ${n(thing / 22)} кассет: сколько товаров пришло, столько и износилось. На листах сказано только про 45 т старых узлов: они идут на переплав. Что с остальным, [не решено](../waste.md).
  Моё предложение: металл и детали на верфь в переплавку, остальное в пустых кассетах на гиганты. В модели этого пока нет.
- **Рабочие места у работы без домов.** В расчёте поездов станции верфь 238 тысяч, груз 130, энергия 44, баки 28; у меня ${n(sum(gate.yard.jobs) / 1000)}, ${n(sum(gate.cargo.jobs) / 1000)}, ${n(sum(gate.power.jobs) / 1000)} и ${n(sum(gate.tanks.jobs) / 1000)}. Я считаю от тонн: три корпуса в
  работе, 46 т на человека в год, как в Ульсане, и груз на автоматах, как в Сингапуре.
- **У «Груза» пришло на ${n((m('gate_cass_in') / (m('gate_cass_out') + m('gate_wares_out')) - 1) * 100, 1)} % больше, чем ушло.** Числа взяты серединами по мирам, каждое отдельно, поэтому приход и уход сходятся не до тонны.
  До килограмма сходится сама модель.
- **Весь ввоз города записан на «Каскад».** По расчёту города «Раскол» принимает столько же. Поделить их по товарам пока не из чего.
- **Люди цехов** поделены по чертежу города: 24 тысячи в тяжёлых, 28 в лёгких, 113 во дворах цехов; дворы отнесены к лёгким.
- **Рынок у остановки держит сутки, подход к носу час:** это догадки, источника нет.
- **Главный дом** в чертеже города даёт 53 тысячи мест, а весь деловой центр по прогону 50 тысяч. Взят прогон.
- Люди одного района работают в другом. Кто куда ездит, здесь не посчитано: это в [поездах города](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-city-schemes/docs/design/city-update/transit.md).
`);
  console.log(CHECK.length + ' sums equal the whole');
}
