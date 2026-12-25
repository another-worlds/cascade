// The two decks people work on: rails, hatches, light and things, by the thresholds Пл1…Пл8 (README.md, written before the first run): node decks.mjs
// Metres of the deck itself: x along the slit, y across it, z up from the floor of the deck. Writes decks.json for the models and the sheets.
import {writeFileSync} from 'node:fs';
import {P, great} from './plan.mjs';

const G = P.weight, L = P.lifts, W = 1.4, out = [], say = (id, ok, t) => out.push([ok, `${ok ? 'да ' : 'НЕТ'}  ${id}  ${t}`]);
const X = L.deck[0] / 2, Y = L.deck[1] / 2, both = (a) => a.flatMap((v) => [-v, v]).sort((p, q) => p - q);

// One grid of channels for all ships. An L cell stands 66 m from the middle, its beams 60: the ship has heels every 12 m and does not care.
export const CHAN = both([0, 1, 2, 3, 4].map((i) => G.beams.XL + i * G.beams.step)), HALF = 2.2;
export const RAIL = {h: 1.2, mid: 0.6, toe: 0.15, post: 2.4, y: 43.7, x: 129.6, move: 6, lamp: 350};
// The arm of the deck, the place of the drives and of the crew, its floor is 0.6 lower. The ledge of a great cell comes out to the deck and leaves room for the arms.
export const ARM = {x: [112, 129], y: [46, 74], floor: -0.6, top: 1.9}, LEDGE = {x: 111.5, y: Y + 0.5, t: 3}, HEEL = 2.5, LIFTUP = 1.6;
export const HATCH = {x: both([24, 48, 72, 96]).concat(0).sort((p, q) => p - q), y: 42.6, size: 1.3, gallery: -7.3};
export const MASTS = {x: 131.2, y: 47.8, h: 12, lm: 360000}, BEAMLIGHT = 1500;                       // lumens of a head; of a metre of a beam's side
export const CAR = {x: P.mast.car[0] / 2, y: [3.5, 34.95], rail: 35.35, room: [P.room.w, 19.5, P.room.l], at: [-P.mast.bay / 3, 0, P.mast.bay / 3], post: [10.55, 0.9], wall: 8};

/** Everything that lives on the decks. where: deck (nothing over 0.15), arm, mast of light, strip (the islands between the tracks of a car), wall (in the lee of the carriages). */
export const THINGS = [
  // the great deck
  {id: 'rail', deck: 'большая', where: 'край', what: 'перила с сеткой до пола', h: 1.2, who: 'все', when: 'всегда, кроме места, где едет балка', hold: 'стойка в гнезде, замок с датчиком'},
  {id: 'lid', deck: 'большая', where: 'палуба', what: 'крышки пустых каналов', h: 0, who: 'машинист', when: 'в канале нет балки', hold: 'петли в кромке канала'},
  {id: 'hatch', deck: 'большая', where: 'палуба', what: 'люк в галерею, по одному между балками', h: 0.05, who: 'палубный', when: 'балки сейчас поедут', hold: 'крышка на пружине'},
  {id: 'reel', deck: 'большая', where: 'палуба', what: 'поводок: ток, вода, воздух для корабля', h: 0.1, who: 'палубный', when: 'корабль встал', hold: 'катушка под крышкой в полу'},
  {id: 'ring', deck: 'большая', where: 'палуба', what: 'кольцо в полу под цепь', h: 0, who: 'палубный', when: 'везут груз без балок', hold: 'утоплено'},
  {id: 'monitor', deck: 'большая', where: 'плечо', what: 'пожарный ствол и рукава', h: 1.3, arm: 'СЗ', who: 'палубный', when: 'горит или течёт', hold: 'основание на болтах'},
  {id: 'stretcher', deck: 'большая', where: 'плечо', what: 'носилки, маски, резак для люка', h: 1.4, arm: 'СЗ', who: 'палубный', when: 'человеку плохо, люк заклинило', hold: 'шкаф с дверцей'},
  {id: 'tools', deck: 'большая', where: 'плечо', what: 'стенд, где у каждого инструмента свой силуэт', h: 1.5, arm: 'ЮВ', who: 'механик', when: 'правят ролик, замок, шестерню', hold: 'защёлка и привязь'},
  {id: 'bench', deck: 'большая', where: 'плечо', what: 'верстак с тисками', h: 0.95, arm: 'ЮВ', who: 'механик', when: 'мелкий ремонт в пути', hold: 'болты'},
  {id: 'roller', deck: 'большая', where: 'плечо', what: 'два запасных ролика на козлах', h: 1.1, arm: 'ЮВ', who: 'механик', when: 'ролик заклинило', hold: 'ремни'},
  {id: 'cart', deck: 'большая', where: 'плечо', what: 'тележка с инструментом', h: 1.0, arm: 'ЮВ', who: 'механик', when: 'работа далеко от стенда', hold: 'упоры под колёса'},
  {id: 'grease', deck: 'большая', where: 'плечо', what: 'бочка смазки с насосом', h: 1.1, arm: 'ЮВ', who: 'механик', when: 'раз в смену шестерни и винт', hold: 'поддон и ремень'},
  {id: 'booth', deck: 'большая', where: 'плечо', what: 'будка: пульт, телефон, тепло', h: 1.9, arm: 'все', who: 'машинист, палубные', when: 'весь рейс', hold: 'приварена'},
  {id: 'table', deck: 'большая', where: 'плечо', what: 'стол, чайник, лавка из старого ролика', h: 0.9, arm: 'ЮЗ', who: 'бригада', when: 'ждут корабль', hold: 'болты, у кружек бортик'},
  {id: 'plants', deck: 'большая', where: 'плечо', what: 'помидоры в обрезке трубы', h: 1.3, arm: 'ЮЗ', who: 'старший', when: 'каждый день, он их поливает', hold: 'хомут на перилах'},
  {id: 'tally', deck: 'большая', where: 'плечо', what: 'засечки на будке: сколько кораблей свезли', h: 1.6, arm: 'ЮЗ', who: 'бригада', when: 'корабль съехал', hold: 'краска'},
  {id: 'flood', deck: 'большая', where: 'мачта света', what: 'восемь прожекторов на четырёх мачтах, вниз', h: 12, who: 'старший', when: 'на палубе работают', hold: 'за торцом, корабль туда не достаёт'},
  // the deck of a mast
  {id: 'crail', deck: 'средняя', where: 'край', what: 'перила с трёх сторон, на выносе', h: 1.2, who: 'все', when: 'всегда, в воротах порта лежат', hold: 'петля и замок'},
  {id: 'cgate', deck: 'средняя', where: 'край', what: 'калитки к стене, шире комнаты', h: 1.2, who: 'автомат', when: 'открыты, только пока лежит щиток', hold: 'сцеплены с щитком'},
  {id: 'cladder', deck: 'средняя', where: 'палуба', what: 'люк в кабину мачтовика между комнатами', h: 0.05, who: 'мачтовик', when: 'смена, обход', hold: 'крышка на пружине'},
  {id: 'ctools', deck: 'средняя', where: 'у стены', what: 'шкаф мачтовика с силуэтами', h: 2.1, who: 'мачтовик', when: 'осмотр стены и ворот ячеек', hold: 'приварен к каретке'},
  {id: 'cjib', deck: 'средняя', where: 'у стены', what: 'кран на 1 т, стрела сложена', h: 3.4, who: 'мачтовик', when: 'снять щит, вентилятор, лампу со стены', hold: 'штырь в сложенном виде'},
  {id: 'cspare', deck: 'средняя', where: 'полоса', what: 'трубы и доски для стены, под ремнями', h: 0.7, who: 'мачтовик', when: 'везут на ремонт', hold: 'ремни к кольцам'},
  {id: 'cbench', deck: 'средняя', where: 'полоса', what: 'лавка спиной к перилам', h: 0.9, who: 'пилот без корабля, сосед', when: 'едут вниз вместе с комнатой', hold: 'болты'},
  {id: 'crescue', deck: 'средняя', where: 'у стены', what: 'спасательный шкаф: верёвка, носилки, лестница', h: 2.1, who: 'мачтовик', when: 'на стене беда: больше туда никто не достанет', hold: 'пломба'},
  {id: 'cmonitor', deck: 'средняя', where: 'полоса', what: 'пожарный ствол в углу', h: 1.1, who: 'мачтовик', when: 'горит ячейка', hold: 'основание на болтах'},
  {id: 'cplants', deck: 'средняя', where: 'полоса', what: 'ящик с травой у лавки', h: 0.8, who: 'мачтовик этой мачты', when: 'каждая мачта сажает своё', hold: 'хомут на перилах'},
  {id: 'clamp', deck: 'средняя', where: 'у стены', what: 'рабочие лампы на каретках, вниз', h: 3.4, who: 'мачтовик', when: 'комната съезжает, ремонт', hold: 'приварены'},
];
const LIMIT = {палуба: 0.15, плечо: ARM.top - ARM.floor, полоса: 1.2, 'у стены': 3.6, край: RAIL.h, 'мачта света': 99};

// ----- Пл1: the trip step by step: what stands beyond every metre of the edge, and is the rail up there
const cells = great().filter((c) => c.lift === 0), ledges = {}; for (const c of cells) (ledges[`${c.side}:${c.y}`] ??= []).push(c);
const steps = [{name: 'пустая едет к дороге'}, {name: 'корабль въезжает с дороги', road: true, end: 1}, {name: 'садится на ролики, замки', road: true}, {name: 'едет вниз'}, {name: 'балки едут в ячейку', cell: true, beams: true}, {name: 'порожняком назад'}];
let open = 0;
for (const key of Object.keys(ledges)) for (const st of steps) {
  const side = +key.split(':')[0];
  for (let x = -X + 0.5; x < X; x++) for (const s of [-1, 1]) {
    if (Math.abs(x) > ARM.x[0]) continue;                                                             // here the deck goes on as an arm with rails of its own
    const here = st.cell && s === side, floor = here && Math.abs(x) < LEDGE.x, gate = CHAN.some((c) => Math.abs(x - c) < HALF), up = !(st.beams && here && gate);
    if (!floor && !up) open++;
  }
  for (let y = -Y + 0.5; y < Y; y++) for (const e of [-1, 1]) { const up = st.end !== e; if (!st.road && !up) open++; }
}
// the deck of a mast: three sides with a rail for good, the wall side has a gate as wide as a room, open only while the flap lies on the sill
const [, , rl] = CAR.room, tail = CAR.rail - (CAR.room[1] + rl / 2);
say('Пл1', open === 0, `${Object.keys(ledges).length} уровней по ${steps.length} шагов: открытых метров над пустотой ${open}; перила опускаются только там, где едут`);
say('Пл1а', tail >= 0.3, `средняя платформа: с трёх сторон перила стоят всегда, к стене калитка сцеплена с щитком; от торца комнаты до передних перил ${tail.toFixed(2)} м, поэтому они на выносе`);

// ----- Пл2: what passes over a raised rail and over an arm
const arm = Math.max(...THINGS.filter((t) => t.where === 'плечо').map((t) => t.h + ARM.floor)), lane = L.deck[0];
say('Пл2', HEEL - RAIL.h >= 0.5 && HEEL - ARM.top >= 0.5 && arm <= ARM.top && MASTS.x - lane / 2 >= 0.5, `пятки на ${HEEL} м, перила ${RAIL.h}: просвет ${(HEEL - RAIL.h).toFixed(1)} м; на плече ничего выше ${ARM.top}, просвет ${(HEEL - ARM.top).toFixed(1)}; мачта света в ${(MASTS.x - lane / 2).toFixed(1)} м от носа корабля в 260 м`);

// ----- Пл3: away from the beams, with a beam on every channel
let far = null; const isle = (x) => CHAN.filter((c) => c < x).length;
for (let x = -X + 0.5; x < X; x++) for (let y = -Y + 2; y < Y - 1; y++) {
  if (CHAN.some((c) => Math.abs(x - c) < HALF)) continue;
  const to = HATCH.x.filter((h) => isle(h) === isle(x)).map((h) => Math.hypot(x - h, HATCH.y - Math.abs(y))); if (Math.abs(x) > CHAN.at(-1)) to.push(Math.hypot(Math.max(0, ARM.x[0] + 4 - Math.abs(x)), ARM.y[0] - Math.abs(y)));
  const d = Math.min(...to, 1e9); if (!far || d > far.d) far = {d, x, y};
}
const few = (() => { let m = 0; for (let y = 0; y < Y; y++) m = Math.max(m, Math.hypot(ARM.x[0] + 4, ARM.y[0] - y)); return m; })();
say('Пл3', far.d / W <= 45, `дальше всего из точки ${far.x.toFixed(0)}, ${far.y.toFixed(0)}: ${Math.round(far.d / W)} с до люка; люков ${HATCH.x.length * 2}. Без них пришлось бы бежать к плечу ${Math.round(few / W)} с и лезть через балки`);

const high = THINGS.filter((t) => t.h > LIMIT[t.where] + 1e-9); say('Пл4', !high.length, `на палубе ничего выше ${LIMIT.палуба * 100} см${high.length ? ', нарушают: ' + high.map((t) => `${t.id} ${t.h}`).join(', ') : ''}`);

// ----- Пл5: lumens that reach the floor over its area; the share is a guess
const share = 0.45, path = RAIL.lamp * share / (RAIL.post * 2), deck = 8 * MASTS.lm * share / (4 * X * Y), under = 2 * 80 * BEAMLIGHT * share / (G.beams.step * 2 * Y);
say('Пл5', path >= 30 && deck >= 50 && under >= 50, `дорожка у перил ${path.toFixed(0)} лк, палуба ${deck.toFixed(0)}, под кораблём от ламп в балках ${under.toFixed(0)}; все лампы вниз`);
const empty = THINGS.filter((t) => !t.who || !t.when || !t.hold); say('Пл6', !empty.length, `${THINGS.length} вещей, пустых клеток ${empty.length}`);

// ----- Пл7: the crew of a lift: one in charge, one at the controls, four of the deck
const ends = CHAN.length * 2 / 4, walk = (CHAN.at(-1) - CHAN[5]) / W + ends * 6, look = ends * 3 + 6, flag = 0.35;
say('Пл7', look <= 30 && flag >= 50 / 200, `обойти ${CHAN.length * 2} замков ногами: ${Math.round(walk)} с, и 95 % гигантов ждали бы до 31:36 вместо 28:47 (очередь из check.mjs); флажок замка ${flag} м виден с 50 м, и четверо смотрят с места за ${look} с из тех 30, что уже стоят в рейсе; дорога домой не меняется`);

// ----- Пл8: the joint with a cell and with the road, and the way of a beam past the arms
const gap = LEDGE.y - Y, clear = LIFTUP - 1.45, hit = CHAN.filter((c) => Math.abs(c) + HALF > ARM.x[0]), over = [[126.5, 66, 60], [243, 0, 0], [150, 0, 0]].map(([len, ship, beams]) => { const at = CHAN.filter((c) => Math.abs(c - ship) < len / 2 - 4 && (beams ? c > 0 : true)); return Math.max(at[0] - (ship - len / 2), ship + len / 2 - at.at(-1)); });
say('Пл8', gap <= 0.5 && clear >= 0.1 && !hit.length && Math.max(...over) <= G.beams.step, `до порога ячейки ${gap.toFixed(1)} м; по дороге балка привстаёт и идёт на ${clear.toFixed(2)} м выше пола; через плечо не едет ни одна; свес Carrack, Idris, «Востока» ${over.map((v) => v.toFixed(0)).join(', ')} м`);
const cellAt = [-1, 0, 1].map((i) => i * P.mast.bay / P.cells.S.per), miss = Math.max(...cellAt.map((c, i) => Math.abs(c - CAR.at[i]))), side = CAR.post[0] - CAR.post[1] - P.room.w / 2, strip = CAR.at[2] - P.room.w;
say('Пл9', miss < 0.05 && side >= 0.1 && strip >= 2, `три пути платформы стоят точно против трёх ячеек пролёта (промах ${miss.toFixed(2)} м); комната проходит мимо каретки в ${(side * 100).toFixed(0)} см; между путями островок ${strip.toFixed(1)} м`);
out.push([true, `СПРАВКА каналов ${CHAN.length}, было 20; перил ${Math.round(4 * (X + Y))} м, калиток над каналами ${CHAN.length * 2}`]);

if (process.argv[1]?.endsWith('decks.mjs')) {
  writeFileSync(new URL('./decks.json', import.meta.url), JSON.stringify({CHAN, HALF, RAIL, ARM, LEDGE, HEEL, LIFTUP, HATCH, MASTS, CAR, THINGS}, null, 1) + '\n');
  console.log(out.map((x) => x[1]).join('\n')); process.exitCode = out.some((x) => !x[0]) ? 1 : 0;
}
