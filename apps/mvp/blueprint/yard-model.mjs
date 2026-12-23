// From the day's cargo to the sizes of a port: a pure function, one step after
// another, in the order the Russian norm for terminals asks for (СП 316, 6.2.4):
// flows → storage → machines → gates → people. Every step says what it was
// counted from. The links are in the review ПВ-051 (docs/research/).
//
//   chain({boxes, world})   boxes: containers of 40 feet a day; world: 'core' | 'middle' | 'frontier'

/** How a world handles its cargo: the richer the machines, the smaller and the higher the yard. */
export const WORLDS = {
  core: {name: 'Основной мир', machine: 'козловой кран-автомат', m2: 8, tiers: 5, mean: 3.5, step: 3, crew: 0.1, src: 'UNCTAD, §121–124: 16 000 м² на 2 000 TEU'},
  middle: {name: 'Средний мир', machine: 'портальный погрузчик', m2: 15, tiers: 3, mean: 2, step: 4, crew: 1, src: 'UNCTAD, §121–124: 30 000 м² на 2 000 TEU'},
  frontier: {name: 'Фронтир', machine: 'вилочный погрузчик', m2: 36, tiers: 2, mean: 1.5, step: 5, crew: 1, src: 'UNCTAD, §121–124: 72 000 м² на 2 000 TEU'},
};
/** What no norm gives: our own numbers of the port, each changed in one place. */
export const OWN = {stay: 3, hoist: 20, load: 24, turn: 0.7, small: 0.3, clear: 5, open: 10, dock: 2, ships: 30, service: 1.3};

/** Waiting in parts of the service time (Sakasegawa's formula; 0.72 brings it to UNCTAD's table VIII within 0.03 at a half load). */
export const waiting = (n, load) => (load >= 1 ? Infinity : 0.72 * load ** (Math.sqrt(2 * (n + 1)) - 1) / (n * (1 - load)));
/** The fewest posts that keep the queue under 0.3 of the service (UNCTAD, §120). */
export function posts(work, most = 0.3) { let n = Math.max(1, Math.ceil(work + 1e-9)); while (waiting(n, work / n) > most) n++; return n; }

export function chain({boxes = 100, world = 'core'} = {}) {
  const W = WORLDS[world], O = OWN, steps = [], out = {boxes, world, W};
  const step = (id, name, value, calc, src = null) => { out[id] = value; steps.push({id, name, value, calc, src}); return value; };
  const ru = (v) => Math.round(v).toLocaleString('ru');
  const landings = step('landings', 'Посадок лихтера в сутки', Math.ceil(boxes / O.load), `${boxes} контейнеров по ${O.load} за рейс`);
  const stand = O.load / O.hoist + O.turn;
  const berths = step('berths', 'Посадочных столов', posts(landings * stand / 24), `стоянка ${stand.toFixed(1)} ч, очередь короче 0,3 стоянки`, 'UNCTAD, §120 и табл. VIII');
  const teu = step('teu', 'Лежит на площадке, TEU', boxes * 2 * O.stay, `${boxes} × 2 TEU × ${O.stay} суток`, 'СП 316, ф. Г.24');
  const area = step('area', 'Площадка, м²', teu * W.m2 * 1.25, `${ru(teu)} × ${W.m2} м² + 25 % запаса`, W.src);
  step('slots', 'Мест на полу', Math.ceil(teu / 2 * 1.25 / W.mean), `штабель до ${W.tiers} ярусов, в среднем ${W.mean}`, 'UNCTAD, §128');
  const machines = step('machines', `Машин: ${W.machine}`, Math.max(2, Math.ceil(boxes * 1.3 * W.step * 4 / (20 * 60))), `${boxes} × 1,3 × ${W.step} перестановки × 4 мин за 20 ч`, 'СП 316, ф. Г.25');
  const small = Math.max(4, Math.round(boxes * O.small));
  const docks = step('docks', 'Ворот склада', Math.max(3, Math.ceil(small * O.dock * 1.3 / O.open)), `${small} контейнеров мелкого груза × ${O.dock} ч за ${O.open} ч`, 'Bartholdi и Hackman, §2.5');
  const store = step('store', 'Склад, м²', small * 2 * O.stay * 29 / 2 * 1.4 * 1.25, `${ru(small * 2 * O.stay)} TEU × 29 м³ в 2 м высоты, проходы 40 %, запас 25 %`, 'UNCTAD, §136');
  const trucks = (boxes - small) * 2;
  const lanes = step('lanes', 'Полос на воротах', Math.max(2, Math.ceil(trucks * O.clear / (O.open * 60))), `${trucks} машин × ${O.clear} мин за ${O.open} ч`, 'СП 316, прил. Б');
  step('parking', 'Мест отстоя машин', Math.ceil(trucks * 0.3 * 2.5 / O.open), `30 % суточных машин по 2,5 ч`, 'СП 316, 7.1.12');
  step('hangars', 'Ангаров малых кораблей', posts(O.ships * O.service / 24, 0.35), `${O.ships} кораблей в сутки по ${O.service} ч`, 'та же очередь');
  const people = step('people', 'Людей в смене', Math.round(machines * W.crew + docks * (world === 'core' ? 1 : 3) + lanes * (world === 'core' ? 0 : 1) + berths * (world === 'core' ? 2 : 6) + 12), `машины, ворота, столы и 12 на порт`);
  step('seats', 'Мест в столовой', Math.ceil(people / 4), `одно на четверых`, 'СП 44, 5.48');
  step('showers', 'Душевых', Math.ceil(people / 5), `одна на пятерых, работа на улице`, 'СП 44, табл. 2');
  return {...out, steps, trucks, small, stand};
}
