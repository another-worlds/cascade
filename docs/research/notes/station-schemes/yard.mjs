// The first level of the wall by the order of a place (Alex, 25.12.2026, 21:13): the yard of the flyers, 640 m under the lip of the chasm. Sample first, then the drawing, the story, the path of everybody, the marks, the frame.
// The sample is a dry stack marina: boats live on shelves, the owner calls ahead, the crew takes the boat down and puts it on the water; back home he leaves it at the dock and goes, the crew rinses it, looks at it and puts it on its shelf
// (boats.com, "Dry stack storage", 2000: the owner asks 30 minutes ahead; rinse, flush of the engine, cover, back to the stack; work stands for the owner). Here the water is the air of the chasm.
// yardcheck.mjs asks whether it is possible, yard-sheets.mjs draws it, the scene takes the numbers from `node yard.mjs OUT.json`. Every number without a source is a guess by Claude.
// a: metres along the wall from y 1160 of the chasm; o: metres out of the wall line towards the gap (minus is into the wall); h: metres over the floor of the yard. t: seconds after 07:00.
import {LEVELS, RIBY, LIFTS, BRIDGES, CASCADE, TOWN, WALLS} from './chasm.mjs';
export const LIMITS = {walk: 1.3, load: .75, medic: 60, clear: 1.1, reader: 1, user: 1, call: 5, guard: 1, fire: 40, turn: .5, reach: 300, walkw: 4};          // m/s on foot; load of the stacker in the peak hour; s from the call to the medic in the air; m of a rail; readers of a mark and users of a thing, at least; min from the call of an owner to his flyer on the tongue; m between a walker and the lane of the stacker; s for a smoking battery to get into the bath. Fixed before the first run. After the independent review of 26.12 three more: m to spare when a flyer turns in the lane, m along the level to the nearest lift, m of the walk of people at its narrowest
const Z = LEVELS.find((q) => q.id === 'yard');
export const SITE = {name: 'Лётный двор', bank: -1, y0: 1160, long: 128, z: Z.z, back: -Z.back[0], edge: Z.out[0] - 4, wall: -LEVELS[LEVELS.indexOf(Z) - 1].back[0], niche: 32};          // the rock over the yard stands at `wall`; the yard is cut into it down to `back`, `niche` metres high
export const FLYER = {long: 7.4, wide: 4.4, high: 2.3, t: 1.1, seats: 2};          // two seats and a hold for a stretcher or a box; four fans in rings, the arms fold back on the shelf: wide 3.2
export const RACK = {a: [40, 116.8], o: [-30, -21.2], cols: 16, tiers: 4, w: 4.8, step: 4.6, h0: .5};
RACK.cells = RACK.cols * RACK.tiers; RACK.top = RACK.h0 + RACK.tiers * RACK.step;
export const STACKER = {lane: [-20.8, -12.2], rails: [-18.9, -14.1], o: -16.5, v: 2.2, up: .9, grab: 14, cart: 1.2};          // m/s along the wall, m/s up, s to take or to leave a flyer, m/s of the cart across the walk
export const ROOF = 29.6, MAST = 22.2;          // the top of the ribs of the hold over the yard, the top of the mast of the stacker
export const TONGUES = [
  {id: 'medic', name: 'С', a: [18, 28], o: [SITE.edge, 26], what: 'скорая: летун всегда стоит носом в пропасть'},
  {id: 'in', name: '1', a: [84, 94], o: [SITE.edge, 26], closed: [555, 705], what: 'прилетел: оставил летуна и пошёл'},
  {id: 'out', name: '2', a: [104, 114], o: [SITE.edge, 26], what: 'улетает: летуна уже выкатили'},
];
export const ZONES = [
  {id: 'medics', name: 'Дежурка скорой', a: [16, 31], o: [-13, -.5], why: 'два пилота-медика сидят в четырнадцати метрах от летуна'},
  {id: 'tea', name: 'Чайная у края', a: [1, 13], o: [-12, 2.5], why: 'хозяева ждут вызова, видно табло и все языки'},
  {id: 'parts', name: 'Окно запчастей', a: [30, 39], o: [-30, -23.6], why: 'кладовщик выдаёт батареи и кольца, старое принимает'},
  {id: 'bay1', name: 'Стапель 1', a: [42, 54], o: [-11.6, -2.6], why: 'летун разобран: всё снятое лежит по порядку'},
  {id: 'bay2', name: 'Стапель 2', a: [55, 67], o: [-11.6, -2.6], why: 'почти собран: крутят винт в клетке'},
  {id: 'own', name: 'Свой стапель', a: [68, 80], o: [-11.6, -2.6], why: 'час у станка дешевле мастера: хозяин чинит сам'},
  {id: 'wash', name: 'Мойка', a: [84, 94], o: [-11.6, -2.6], why: 'сажа и пыль уходят сразу, иначе они в кольцах'},
  {id: 'bath', name: 'Ванна', a: [37, 41.4], o: [-11.6, -5.6], why: 'задымившую батарею топят, пока не разгорелась; стоит поодаль от диспетчера'},
  {id: 'desk', name: 'Диспетчерская', a: [96, 102], o: [-4.1, -1.4], h: 3, why: 'видит языки, штабелёр и табло сразу'},
  {id: 'hold', name: 'Ожидание', a: [104, 114], o: [-11.6, -4.2], why: 'тележка с летуном ждёт хозяина здесь, а не на языке'},
];
export const WALK = {o: [-1.3, SITE.edge - .4], cross: [{a: 34.5, w: 3, why: 'к окну запчастей через дорожку штабелёра'}, {a: 89, w: 10, why: 'тележка из мойки'}, {a: 109, w: 10, why: 'тележка на язык 2'}]};          // the walk of people along the edge; where the paths of a man and of a machine meet: a bar and a chime
// ---------------------------------------------------------------- how much it can do
const mid = (r) => (r[0] + r[1]) / 2, cell = (c, t) => [RACK.a[0] + (c + .5) * RACK.w, RACK.h0 + t * RACK.step], tongue = (id) => TONGUES.find((q) => q.id === id), zone = (id) => ZONES.find((q) => q.id === id);
export const trip = (c, t, id) => { const [a, h] = cell(c, t), T = mid(tongue(id).a); return {lane: 2 * STACKER.grab + Math.max(Math.abs(a - T) / STACKER.v, h / STACKER.up) * 2, cart: (tongue(id).o[0] + 6 - STACKER.lane[1]) / STACKER.cart}; };          // the stacker goes there and back; the cart crosses the walk
const all = [...Array(RACK.cols)].flatMap((_, c) => [...Array(RACK.tiers)].flatMap((_, t) => ['in', 'out'].map((id) => trip(c, t, id))));
export const FLOW = {out: 13, back: 11};          // flyers in the peak hour, 07–08 [guess]
FLOW.each = all.reduce((s, q) => s + q.lane, 0) / all.length; FLOW.longest = Math.max(...all.map((q) => q.lane + q.cart)); FLOW.load = (FLOW.out + FLOW.back) * FLOW.each / 3600; FLOW.wait = (FLOW.each * FLOW.load / (2 * (1 - FLOW.load)) + FLOW.longest + 40) / 60;          // queue to one machine, then the longest trip, then 40 s to unfold and look
export const TURN = {need: Math.hypot(FLYER.long, FLYER.wide), gap: ZONES.find((q) => q.id === 'bay1').o[0] - RACK.o[1]};          // the flyer lies nose to the wall or out of it; the forks turn it nose to the chasm in the lane, with open arms at worst
export const TONGUE = {steps: [['тележка из ожидания к языку', Math.round((SITE.edge + 6 - mid(zone('hold').o)) / STACKER.cart)], ['хозяин раскрывает лучи, обходит кругом', 30], ['ремни, винты на полный, отрыв', 34], ['тележка назад', Math.round((SITE.edge + 6 - mid(zone('hold').o)) / STACKER.cart)]]}; TONGUE.each = TONGUE.steps.reduce((s, q) => s + q[1], 0); TONGUE.load = FLOW.out * TONGUE.each / 3600;          // the cart starts when the owner stands at the line, so a late owner holds the cart and not the tongue
export const TOWNWIDE = (() => { const yards = Math.floor((WALLS[1] - WALLS[0]) * .62 / SITE.long) * 2, cells = yards * RACK.cells; return {yards, cells, per: TOWN.people / cells}; })();          // if yards like this one took 62 % of both banks; the rest is ribs, lifts, bridges [guess]
export const MEDIC = {steps: [['встать из-за стола, взять сумку', 6], ['бегом 14 м по красной дорожке, сесть', 14], ['ремни, винты с нуля до полного; кабель на магните отходит сам', 27], ['отрыв', 6]]}; MEDIC.total = MEDIC.steps.reduce((s, q) => s + q[1], 0);
const run = (id) => Math.abs(mid(zone(id).a) - mid(zone('bath').a)) + (mid(zone(id).o) - STACKER.lane[1]) + (mid(zone('bath').o) - STACKER.lane[1]);          // from the middle of a stand to the track behind the stands, along it, into the bath
export const FIRE = {speed: 2.6, far: Object.fromEntries(['bay1', 'bay2', 'own', 'wash'].map((id) => [id, run(id)])), steps: [['дым виден датчику или человеку', 4], ['рычаг: батарея падает на тележку', 5], ['тележка до ванны от самого далёкого места', 0], ['крышка, сброс, вода закрывает', 7]], cell: [['датчик ячейки', 4], ['ток снят, вода из своей форсунки', 6]]}; FIRE.steps[2][1] = Math.max(...Object.values(FIRE.far)) / FIRE.speed; FIRE.total = FIRE.steps.reduce((s, q) => s + q[1], 0); FIRE.rack = FIRE.cell.reduce((s, q) => s + q[1], 0);
export const BREAK = 'Встал штабелёр: лапы опускают ручной лебёдкой на мачте, нижний ярус, шестнадцать летунов, выкатывают руками. Верхние ждут починки.';
export const REACH = {lift: Math.min(...LIFTS.filter((q) => q[0] < 0).map((q) => Math.max(SITE.y0 - q[1], q[1] - SITE.y0 - SITE.long))), stairs: Math.min(...RIBY.left.map((y) => Math.max(SITE.y0 - y, y - SITE.y0 - SITE.long)))};          // metres along the level to the nearest lift and to the stairs in a rib
// ---------------------------------------------------------------- the story
export const STORY = ['Стеллаж и крыша это внутренний каркас трюма «Первого»: он держал капсулы, пока летели. Капсулы сняли и сложили из них старый город, каркас подняли сюда. Ярус до сих пор равен поперечнику капсулы, 4,6 м. Наружные рёбра остались на корабле, под ними теперь улица.',
  'Штабелёр этого двора тоже с корабля. На мачте осталась цифра 3: третий кран трюма. Два других до сих пор висят на мосту кранов.',
  'Летун здесь рабочая вещь: скорая, почта, монтажники, сети. Остальные ездят лифтом и вагоном.',
  'В два часа ночи у почтового летуна задымила батарея. Её утопили за полминуты; в ванне она лежит двенадцать часов, на крышке бирка с часом.'];
// ---------------------------------------------------------------- the people at 07:10. path: [t, a, o, h] ; do: what the hands are at; uses: ids of THINGS; next: where he goes
const P = (id, who, act, uses, path, next) => ({id, who, act, uses, path, next});
export const PEOPLE = [
  P('stack', 'штабелёрщица', 'в кабине на мачте: сняла летуна почты с ячейки 11-3 и везёт вниз', ['stacker', 'mail'], [[569, 78, -16.5, 1.2], [579, 90.4, -16.5, 9.7], [593, 90.4, -16.5, 9.7], [600, 104.6, -16.5, 7.4], [607, 109, -16.5, 1.2], [621, 109, -16.5, 1.2]], 'за следующим'),
  P('desk', 'диспетчер двора', 'на мостике: держит язык 1 закрытым, пока на нём человек', ['desk', 'board', 'lamps'], [[420, 99, -2.6, 3], [900, 99, -2.6, 3]], 'до 11:00 здесь'),
  P('mech', 'механик', 'держит кольцо винта, ищет трещину против лампы', ['bay1', 'lamp', 'mat'], [[420, 46.5, -4.6, 0], [560, 49, -4, 0], [780, 49, -4, 0]], 'к окну за новым кольцом'),
  P('girl', 'ученица', 'кладёт болты на полотно по номерам, сверяет с листом', ['mat', 'bay1'], [[420, 51.5, -3.8, 0], [900, 51.5, -3.8, 0]], 'зовёт механика проверить'),
  P('fan', 'наладчик', 'слушает винт в клетке, пульт в руке', ['bay2', 'cage'], [[420, 58, -3.6, 0], [900, 58, -3.6, 0]], 'пишет обороты на борт мелом'),
  P('own', 'монтажник мостов', 'чинит свой летун сам: лежит под брюхом на тележке', ['own', 'tools'], [[300, 73.4, -6.4, 0], [1500, 73.4, -6.4, 0]], 'в 07:40 на мост кранов'),
  P('son', 'его сын', 'подаёт ключ, сидит на ящике', ['own', 'tools'], [[300, 75.6, -4.6, 0], [1500, 75.6, -4.6, 0]], 'в школу к 08:00'),
  P('wash', 'мойщик', 'ведёт воздушную дугу по кольцам, в маске', ['wash', 'arch'], [[560, 90, -3.4, 0], [600, 87, -3.4, 0], [680, 91.5, -3.4, 0]], 'открывает створку к дорожке'),
  P('came', 'сетевик', 'прилетел две минуты назад, шлем под мышкой', ['cups'], [[500, 89, 12, 0], [512, 82.6, 5.5, 0], [576, 9.8, 5.5, 0], [582, 8.6, .6, 0], [900, 8.6, .6, 0]], 'пьёт чай и спит до обеда'),
  P('mail', 'почтальонша', 'ждёт у черты языка 2, сумка у ног: её летун уже в воздухе над дорожкой', ['tongue2', 'line'], [[480, 60, 1.6, 0], [540, 102.6, 3.2, 0], [645, 102.6, 3.2, 0], [655, 108, 11, 0]], 'улетает в 07:12'),
  P('med1', 'пилот скорой', 'начало смены: рука на кольце, слушает, как идёт винт', ['tongueS', 'medfly'], [[540, 24, 12, 0], [660, 24, 12, 0]], 'за стол'),
  P('med2', 'медик', 'у стола, перебирает сумку', ['medtable', 'bags'], [[420, 25, -1.5, 0], [900, 25, -1.5, 0]], 'до вызова здесь'),
  P('store', 'кладовщик', 'в окне: старую батарею ставит на весы', ['window'], [[420, 34.5, -24.4, 0], [900, 34.5, -24.4, 0]], 'до 15:00 здесь, в 14:00 к ванне'),
  P('help', 'подсобный', 'с батареей на тележке ждёт у шлагбаума, пока проедет штабелёр', ['trolley', 'bar'], [[540, 34.5, -22.2, 0], [625, 34.5, -22.2, 0], [634, 34.5, -11.6, 0], [643, 35.2, -1.2, 0], [662, 58.4, -1.2, 0]], 'к стапелю 2'),
  P('tea1', 'хозяйка чайной', 'наливает', ['urn', 'cups'], [[420, 4, -8.4, 0], [900, 4, -8.4, 0]], 'здесь'),
  P('tea2', 'монтажник', 'пьёт чай у перил, смотрит на табло', ['rail', 'board'], [[420, 5, 6.9, 0], [900, 5, 6.9, 0]], 'его номер третий'),
  P('tea3', 'монтажница', 'рядом, показывает вниз на «Первого»', ['rail'], [[420, 6.4, 6.9, 0], [900, 6.4, 6.9, 0]], 'вместе с ним'),
  P('net', 'осмотрщица сетей', 'на поясе, у края закрытого языка 1, считает целые ячейки', ['net', 'belt'], [[560, 85.4, 21, 0], [700, 85.4, 21, 0]], 'к языку 2, когда улетит почта'),
];
/** where a person is at second t: [a, o, h] */
export const where = (p, t) => { const L = p.path; if (t <= L[0][0]) return L[0].slice(1); for (let i = 1; i < L.length; i++) if (t <= L[i][0]) { const k = (t - L[i - 1][0]) / (L[i][0] - L[i - 1][0]); return [1, 2, 3].map((j) => L[i - 1][j] + (L[i][j] - L[i - 1][j]) * k); } return L.at(-1).slice(1); };
// ---------------------------------------------------------------- things: [id, name, a, o, h, what it is left by or waits for]
export const THINGS = [
  ['stacker', 'Штабелёр: мачта, лапы, кабина', 104.6, -16.5, 0, 'цифра 3 с корабля'], ['mail', 'Летун почты на лапах', 104.6, -16.5, 6, 'везут к языку 2'], ['desk', 'Пульт с тремя языками', 99, -3.2, 3, 'три ряда ламп, как языки за окном'], ['lamps', 'Огни языков', 83, 7, 4.7, 'красный: занят человеком, зелёный: садись, рыжий: жди'], ['board', 'Табло вызовов', 64, -6.5, 11, 'номер, имя, язык, минута'],
  ['bay1', 'Летун на стапеле 1, разобран', 48, -6.6, 0, 'кольцо снято, батарея вынута'], ['mat', 'Полотно с деталями по порядку', 51.8, -5.4, 0, 'каждая деталь в своём контуре'], ['lamp', 'Лампа на просвет', 48.6, -3.1, 0, 'трещину видно только против света'], ['bay2', 'Летун на стапеле 2', 61, -6.6, 0, 'три кольца новые, одно старое'], ['cage', 'Клетка вокруг винта', 58, -5.3, 0, 'винт крутится, рука не достанет'],
  ['own', 'Летун монтажника на своём стапеле', 74, -6.6, 0, 'краска трёх цветов: собран из трёх'], ['tools', 'Ящик с инструментом', 76, -3.7, 0, 'ключи по росту, одного нет'], ['wash', 'Прилетевший летун в мойке', 89, -7.2, 0, 'в саже до колец'], ['arch', 'Воздушная дуга', 89, -6, 0, 'ездит по рельсу над летуном'],
  ['bath', 'Ванна с батареей почты', 39.2, -8.4, 0, 'бирка: не открывать до 14:00'], ['cellwater', 'Форсунка в каждой ячейке', 78, -22.6, 4, 'красная труба вдоль яруса'], ['tongueS', 'Язык скорой', 23, 16, 0, 'кабель на магните до самого вылета'], ['tongue2', 'Язык 2', 109, 16, 0, 'пустой, тележка под лапами'], ['medfly', 'Летун скорой', 23, 16, 0, 'носом в пропасть'],
  ['medtable', 'Стол дежурных', 25, -2.6, 0, 'две кружки, карта секций'], ['bags', 'Две сумки на крючках', 21, -1, 0, 'открыты: их проверяют в начале смены'], ['window', 'Окно и весы', 34.5, -23.6, 0, 'старую батарею меняют на новую по весу'], ['trolley', 'Тележка с батареей', 34.5, -21.4, 0, 'крючок под рычаг ванны'], ['bar', 'Шлагбаумы с колокольчиком: у запчастей и у обеих тележек', 34.5, -20.9, 0, 'закрыт, пока едет машина'],
  ['urn', 'Самовар', 4, -9.2, 0, 'медь протёрта у крана'], ['cups', 'Полка кружек', 7, -11.6, 1.5, 'кружки с номерами ячеек'], ['rail', 'Перила у края', 6, 7.6, 0, 'полка для локтей и кружки'], ['net', 'Сети под тремя языками', 89, 14, -7, 'в ней ключ и чья-то перчатка'], ['belt', 'Пояс и трос на рельсе языка', 85, 21, 0, 'без него за черту нельзя'], ['line', 'Черта ожидания', 104, 4, 0, 'пока хозяин не встал у черты, тележка не едет'],
];
// ---------------------------------------------------------------- marks: [id, what, example, who reads it and what he does, places]
export const MARKS = [
  ['cellno', 'Номер ячейки', '1-1 … 16-4: ряд и ярус', 'stack: ставит лапы под нужную', [...Array(RACK.cols)].flatMap((_, c) => [...Array(RACK.tiers)].map((_, t) => [cell(c, t)[0], -21, cell(c, t)[1] + .4]))],
  ['tongueno', 'Номер языка на полу и на столбе', '1, 2, С', 'came, mail: идёт к своему', TONGUES.map((q) => [mid(q.a), SITE.edge + 3, 0])],
  ['board', 'Табло', '07:12 · 11-3 · Почта · язык 2', 'tea2: видит, что он третий, и допивает чай', [[64, -6.5, 11]]],
  ['hatch', 'Косая жёлтая полоса', 'край дорожки штабелёра', 'help: стоит за ней, пока закрыт шлагбаум', [[34.5, -20.9, 0], [34.5, -12.1, 0], [89, -12.1, 0], [109, -12.1, 0]]],
  ['wait', 'Белая черта у языка', 'ждать здесь', 'mail: встаёт на черту, и тележка едет', TONGUES.slice(1).map((q) => [q.a[0] - 1, SITE.edge - 4, 0])],
  ['red', 'Красная дорожка к языку скорой', 'не ставить ничего', 'med1, med2: бегут, не глядя под ноги', [[25, 3, 0]]],
  ['nose', 'Контур летуна на языке', 'нос в пропасть, четыре круга под кольца', 'desk: видит с пульта, что летун встал ровно', TONGUES.map((q) => [mid(q.a), 17, 0])],
  ['mat', 'Контуры деталей на полотне', 'номер и силуэт', 'girl, mech: пустой контур значит, что детали нет', [[51.8, -5.4, 0]]],
  ['fan', 'Мел на кольце', '«1840, не трогать, В.»', 'fan: пишет; mech: читает и не разбирает снова', [[61, -5.6, 1.6]]],
  ['fire', 'Рычаг батареи, красный', 'тяни до упора', 'own, mech, fan: сбрасывает батарею на тележку', [[44, -3, 1.2], [57, -3, 1.2], [70, -3, 1.2]]],
  ['tag', 'Бирка на крышке ванны', '«07 · почта · до 14:00»', 'help: проходит мимо и не открывает; store: придёт за ней в 14:00', [[39.2, -5.5, 1.3]]],
  ['belt', 'Знак пояса у края языка', 'человек на тросе', 'net: пристёгивается', TONGUES.map((q) => [q.a[1] - 1, SITE.edge + 1, 0])],
  ['cup', 'Номер на кружке', '3-2', 'tea1: знает, чей летун готов, и окликает', [[4, -9.2, 1.4]]],
  ['mast', 'Цифра 3 на мачте', 'старая краска корабля', 'son: спрашивает отца, где первые два крана', [[104.6, -16.5, 13]]],
];
export const EYES = {          // three frames: from the air, from the edge of tongue 2, from the stand; the scene looks from the same points
  fly: {at: [12, 40, 10], to: [52.9, -3.9, 2.6], fov: 68, who: 'тот, кто подлетает', what: 'весь двор: скорая, стеллаж, стапели, языки', must: ['med1', 'net', 'mail']},
  call: {at: [113.6, 11, 2], to: [102.4, -5.6, 3.9], fov: 62, who: 'хозяин у языка 2', what: 'штабелёр снял летуна почты и везёт вниз', must: ['stack', 'mail', 'desk']},
  open: {at: [54.9, -1.8, 1.9], to: [48.6, -6.4, .95], fov: 68, who: 'сосед со стапеля 2', what: 'летун разобран, каждая деталь в своём контуре', must: ['mech', 'girl']},
};
export const USED = {ribs: RIBY.left, lifts: LIFTS.filter((q) => q[0] < 0).map((q) => q[1]), falls: CASCADE.filter((q) => q[0] < 0).map((q) => q[1]), bridges: BRIDGES.filter((q) => q.z === Z.z).map((q) => [q.y, q.w])};
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('yard.mjs')) {
  const o = {LIMITS, SITE, FLYER, RACK, STACKER, TONGUES, ZONES, WALK, FLOW, TOWNWIDE, MEDIC, FIRE, TURN, TONGUE, REACH, BREAK, STORY, PEOPLE: PEOPLE.map((p) => ({...p, now: where(p, 600)})), THINGS, MARKS, EYES};
  if (process.argv[2]) (await import('node:fs')).writeFileSync(process.argv[2], JSON.stringify(o)); else console.log(JSON.stringify({FLOW, TOWNWIDE, medic: MEDIC.total, fire: FIRE.total}, null, 1));
}
