// The marks of the ship, taken from its drawing, module by module. A mark is one
// thing with its rule: `from` names the element of the drawing it speaks of
// (take the element away and the mark goes with it), `rule` says what is true
// there. ship-fit.mjs lays them on the real skin and stops at a clash or at a
// mark that hangs over a step; ship-marks.mjs draws what it found.
//
// Ship metres as in src/ship.mjs: −z nose, +x starboard, y up. A frame has the
// number of its metres from the nose (z + 9), so a person can measure with it.
import {INK} from './pen.mjs';
import {CARGO} from './ship-facts.mjs';

export const MODULES = {
  hull: {name: 'Каркас', z: [-9, 9]}, cab: {name: 'Кабина', z: [-9, -4.4]}, live: {name: 'Каюта', z: [-4.4, 1.45]}, hold: {name: 'Трюм', z: [1.55, 8.85]},
  drive: {name: 'Двигатели', z: [-7.3, 9]}, power: {name: 'Энергоблок', z: [0.28, 1.72]}, gear: {name: 'Шасси', z: [-6, 6]}, stair: {name: 'Трап', z: [-8.1, -7]},
};
export const NUMBER = 'УС-041';                       // our own assumption: the drawing has no number of the ship
/** The owner's colour: one parameter for the whole ship; never yellow, red or orange, those speak of danger and handles. */
export const OWNERS = {teal: [0.030, 0.150, 0.165], blue: [0.035, 0.085, 0.230], green: [0.045, 0.140, 0.070]};
/** Whole panels of the hull that carry it: what sticks out farthest. `at`: is the middle of a panel in them? */
export const OWNED = (c) => (Math.abs(c[0]) > 2.55 && c[2] < -4.6 && c[2] > -6.7) || (c[2] > 6.2 && c[1] > 1.75 && Math.abs(c[0]) > 1.55 && c[1] > 2.05 - 0.1 * (c[2] - 6.2));

const K = INK.black, W = INK.white, Y = INK.yellow, R = '#b5281a', O = '#e07428';

// ---------- the few arts ----------

const say = (s, size, o = {}) => (p, w, h) => { const l = [].concat(s), n = l.length; l.forEach((q, i) => { const z = i ? size * (o.sub ?? 1) : size; p.text(o.align === 'center' ? w / 2 : o.align === 'right' ? w - 0.005 : 0.005, h / 2 + (i - (n - 1) / 2) * size * 1.55, q, z, {color: o.color ?? K, weight: o.weight ?? 600, track: o.track ?? 0.03, align: o.align ?? 'left', max: w * 0.985}); }); };
/** Yellow and black stripes: keep off. At least seven parts, or it is not read as stripes. */
const hazard = (p, w, h) => { p.fill(0, 0, w, h, Y); p.hatch(0, 0, w, h, Math.min(h * 1.5, Math.max(w, h) / 3.5), Math.min(h * 0.75, Math.max(w, h) / 7), K); };
const tick = (n, color) => (p, w, h) => { p.fill(0, 0, 0.012, h, color); p.text(0.026, h * 0.52, String(n), h * 0.62, {color, weight: 500}); };
const band = (color) => (p, w, h) => p.fill(0, 0, w, h, color);
const ring = (color, r, t, s, size) => (p, w, h) => { p.circle(w / 2, w / 2, r + t / 2, t, color); if (s) p.text(w / 2, h - size * 0.75, s, size, {align: 'center', color: K, weight: 600, max: w}); };
/** Corners of a place that is cut open, or kept: red outside, the same inside. */
const cutHere = (words, size, color) => (p, w, h) => {
  const L = 0.13, t = 0.032;
  for (const [x, s] of [[0, 1], [w, -1]]) for (const [y, q] of [[0, 1], [h, -1]]) { p.fill(Math.min(x, x + s * L), Math.min(y, y + q * t), L, t, color); p.fill(Math.min(x, x + s * t), Math.min(y, y + q * L), t, L, color); }
  p.fill(w / 2 - 0.05, 0, 0.1, t, color); p.fill(w / 2 - 0.05, h - t, 0.1, t, color); p.fill(0, h / 2 - 0.05, t, 0.1, color); p.fill(w - t, h / 2 - 0.05, t, 0.1, color);
  [].concat(words).forEach((q, i, l) => p.text(w / 2, h / 2 + (i - (l.length - 1) / 2) * size * 1.5, q, size, {align: 'center', color, weight: 700, max: w - 0.14}));
};
const arrowTo = (s, size, color, way, sub) => (p, w, h) => {      // words with an arrow at the end they point to
  const a = h * 0.55, x = way > 0 ? w - a * 0.75 : a * 0.75; p.arrow(x, h / 2, a * 1.4, h * 0.62, color, way > 0 ? 0 : Math.PI);
  const l = [s, sub].filter(Boolean); l.forEach((q, i) => p.text(way > 0 ? w - a * 1.65 : a * 1.65, h / 2 + (i - (l.length - 1) / 2) * size * 1.5, q, i ? size * 0.62 : size, {color, weight: 700, align: way > 0 ? 'right' : 'left', max: w - a * 1.75}));
};
const stop = (s, size) => (p, w, h) => { const b = Math.min(h, 0.16); p.fill(0, 0, w, h, Y, 0.006); p.fill(0.008, 0.008, w - 0.016, h - 0.016, K, 0.004); [].concat(s).forEach((q, i, l) => p.text(w / 2, h / 2 + (i - (l.length - 1) / 2) * size * 1.5, q, size, {align: 'center', color: Y, weight: 700, max: w - b * 0.3})); };
const triangle = (s, size) => (p, w, h) => { const a = Math.min(w, h - size * 1.9), x = w / 2; p.poly([[x, 0], [x + a * 0.56, a], [x - a * 0.56, a]], K); p.poly([[x, a * 0.15], [x + a * 0.43, a * 0.92], [x - a * 0.43, a * 0.92]], Y); p.fill(x - a * 0.035, a * 0.38, a * 0.07, a * 0.3, K); p.fill(x - a * 0.035, a * 0.74, a * 0.07, a * 0.08, K); p.text(x, h - size * 0.7, s, size, {align: 'center', color: K, weight: 600, max: w}); };
const tag = (s, back, color) => (p, w, h) => { p.fill(0, 0, w, h, back, h * 0.1); p.text(w / 2, h / 2, s, h * 0.5, {align: 'center', color, weight: 700, track: 0.04, max: w * 0.9}); };
/** The hoses a lid takes, in the colours of the pits on the hangar's floor. */
const FILL = [['Т', '#7a4a20'], ['К', '#1f5f9f'], ['О', '#23743f']];
const fill = (p, w, h) => { p.text(0.02, h * 0.27, 'ЗАПРАВКА', h * 0.3, {color: K, weight: 700}); FILL.forEach(([s, c], i) => { const r = h * 0.2, x = 0.02 + r + i * r * 2.5; p.circle(x, h * 0.74, r, 0, c, {fill: c}); p.text(x, h * 0.74, s, r * 1.05, {align: 'center', color: W, weight: 700}); }); };

// ---------- the marks ----------

export function shipMarks() {
  const L = [], add = (mod, rank, from, words, rule, o) => L.push({id: L.length, mod, rank, from, say: words, rule, part: 'hull', ppm: 420, ...o});
  /** The side of a pod or of the hull seen by a person who stands beside it. */
  const side = (s, x, y, z) => ({at: [s * x, y, z], dir: [-s, 0, 0], right: [0, 0, -s]});
  const top = (x, y, z, right) => ({at: [x, y, z], dir: [0, -1, 0], right});
  const nose = (x, y) => ({at: [x, y, -7.02], dir: [0, 0, 1], right: [-1, 0, 0]}), tail = (x, y, z = 8.87) => ({at: [x, y, z], dir: [0, 0, -1], right: [1, 0, 0]});
  const B = {starboard: 1, port: -1}, letter = (s) => (s > 0 ? 'П' : 'Л');

  for (const s of [B.starboard, B.port]) {
    const b = letter(s), H = (x, y, z) => side(s, x, y, z);
    // Граница: the frames, a ruler along the whole ship. A number is its metres from the nose.
    for (let z = -4; z <= 4; z++) add('hull', 'граница', `шпангоут ${z + 9}`, `${z + 9}`, `Шпангоут ${z + 9}: ${z + 9} м от носа, здесь корпус держит груз`, {...H(4.62, -1.075, z - s * 0.05), w: 0.124, h: 0.06, art: tick(z + 9, K)});
    for (const z of [-3, -1, 1, 3, 5, 7]) add('hull', 'граница', `шпангоут ${z + 9}`, `${z + 9}`, `Шпангоут ${z + 9}: ${z + 9} м от носа, здесь корпус держит груз`, {...H(2.3, 0.735, z - s * 0.075), w: 0.18, h: 0.08, art: tick(z + 9, K), tol: 0.03});

    // Запрет: what blows, sucks, burns or gives way under a foot.
    add('drive', 'запрет', 'вход двигателя', 'полоса', 'Перед входом работающий двигатель втягивает', {...H(4.55, -0.2, -6.42), w: 0.12, h: 0.5, art: (p, w, h) => { p.fill(0, 0, w, h, Y); p.hatch(0, 0, w, h, 0.13, 0.065, K); }, tol: 0.03});
    add('drive', 'запрет', 'вход двигателя', 'ВСАСЫВАЕТ', 'Перед входом работающий двигатель втягивает', {...H(4.6, 0.13, -5.62), w: 0.86, h: 0.12, art: arrowTo('ВСАСЫВАЕТ', 0.06, W, s), tol: 0.03});
    add('drive', 'запрет', 'сопло двигателя', 'черта жара', 'За чертой металл горячий, пока двигатель не остыл', {...H(4.45, -0.27, 7.92), w: 0.035, h: 0.36, art: band(R), tol: 0.03});
    add('drive', 'запрет', 'сопло двигателя', 'СОПЛО', 'Двигатель греет сопло и толкает струю за корму', {...H(4.5, -0.25, 7.28), w: 0.86, h: 0.2, art: arrowTo('СОПЛО', 0.075, R, -s, 'НЕ КАСАТЬСЯ'), tol: 0.035});
    for (const z of [-4.27, -2.54, 2.34, 4.07]) {
      const dz = Math.sign((z < 0 ? -3.4 : 3.2) - z);
      add('drive', 'запрет', 'подъёмный вентилятор', 'полоса', 'Дальше решётка вентилятора: человека она не держит', {...top(s * 3.6, 0.7, z, [1, 0, 0]), w: 1.1, h: 0.13, art: hazard});
      if (Math.abs(z) < 3) add('drive', 'запрет', 'подъёмный вентилятор', 'НЕ НАСТУПАТЬ', 'Дальше решётка вентилятора: человека она не держит', {...top(s * 3.6, 0.7, z - dz * 0.155, [-dz, 0, 0]), w: 1.1, h: 0.11, art: say('НЕ НАСТУПАТЬ', 0.07, {align: 'center', weight: 700})});
    }
    add('hull', 'запрет', 'радиатор', 'ГОРЯЧО', 'Радиатор сбрасывает тепло корабля: на него не встают и не кладут', {at: [s * 0.84, 2.62, 3.05], dir: [-s * 0.77, -0.64, 0], right: [0, 0, -s], w: 1.9, h: 0.1, art: say('РАДИАТОР · НЕ НАСТУПАТЬ', 0.062, {align: 'center', color: R, weight: 700}), tol: 0.03});
    add('hull', 'запрет', 'радиатор', 'ГОРЯЧО', 'Радиатор сбрасывает тепло корабля: на него не встают и не кладут', {at: [s * 0.84, 2.64, -1.25], dir: [-s * 0.77, -0.64, 0], right: [0, 0, -s], w: 1.9, h: 0.1, art: say('РАДИАТОР · НЕ НАСТУПАТЬ', 0.062, {align: 'center', color: R, weight: 700}), tol: 0.03});
    for (const [z, d] of [[-3.75, 0.52], [5.75, -0.52]]) add('hull', 'запрет', 'маневровые сопла', 'ДЮЗЫ', 'Маневровые сопла дают струю без предупреждения', {at: [s * 1.86, 2.02, z + d], dir: [-s * 0.72, -0.7, 0], right: [0, 0, -s], w: 0.3, h: 0.32, art: triangle('ДЮЗЫ', 0.045), tol: 0.03});

    // Место: ports, lids, hold-downs, each with the address of its frame.
    for (const z of [-4.15, 1.75, 4.15]) add('hull', 'место', 'такелажный узел', 'КРЕПИТЬ', 'Узел держит ремень или трос', {...H(4.62, -0.785, z), w: 0.3, h: 0.055, art: say('КРЕПИТЬ', 0.036, {align: 'center'})});
    for (const [i, z] of [-6, -2.9, 0, 2.9, 7.7].entries()) add('gear', 'место', 'опора под днищем', `ОПОРА ${i + 1}`, 'Под этой меткой корабль ставят на подъёмник', {...H(2.42, -2.02, z), w: 0.36, h: 0.085, art: (p, w, h) => { p.poly([[0.01, h * 0.1], [h * 0.8, h * 0.1], [h * 0.4 + 0.005, h * 0.9]], K); p.text(h, h / 2, `ОПОРА ${i + 1}`, 0.04, {color: K}); }, tol: 0.03});
    for (const [i, z] of [-5.5, 5.5].entries()) add('gear', 'место', 'стойка шасси', `Ш${(s > 0 ? 2 : 1) + i * 2}`, 'Стойка выходит и уходит сюда: в ниши руку не суют', {at: [s * 4.46, -1.27, z], dir: [-s * 0.72, 0.69, 0], right: [0, 0, -s], w: 0.62, h: 0.12, art: (p, w, h) => { hazard(p, 0.2, h); p.text(0.31, h / 2, `Ш${(s > 0 ? 2 : 1) + i * 2}`, 0.07, {align: 'center', color: W, weight: 700}); const {g, k} = p; g.save(); g.translate(0.42 * k, 0); hazard(p, 0.2, h); g.restore(); }, tol: 0.05});
    add('live', 'место', 'слив', 'СЛИВ', 'Сюда надевают шланг станции «Отходы»', {...H(2.44, -1.79, -3), w: 0.28, h: 0.06, art: say('СЛИВ', 0.042, {align: 'center'}), tol: 0.03});

    // Lids: the address is the module, the side and the frame.
    const lid = (mod, code, x, y, z, w, h, o = {}) => add(mod, 'место', `крышка ${code}·${b}${Math.round(z + 9)}`, `${code}·${b}${Math.round(z + 9)}`, 'Адрес крышки: узел, борт, шпангоут', {...H(x, y - h / 2 + 0.06, z + s * (w / 2 - 0.19)), w: 0.27, h: 0.05, art: say(`${code}·${b}${Math.round(z + 9)}`, 0.03, {weight: 500}), ...o});
    if (s > 0) { lid('drive', 'ДВ', 4.62, -0.17, 3.62, 1.0, 0.46); lid('drive', 'ДВ', 4.6, -0.17, -5.55, 0.62, 0.36, {tol: 0.03}); }
    lid('drive', 'ДВ', 4.6, -0.17, 5.70, 0.7, 0.36, {tol: 0.03}); lid('drive', 'ДВ', 4.62, -0.88, -2.85, 0.9, 0.3); lid('hold', 'ТР', 2.3, 1.06, 3.55, 1.1, 0.5, {tol: 0.03});

    // Слово: the ship's number, on the hull and on every pod: a pod comes off, its number stays with it.
    add('hull', 'слово', 'корпус', NUMBER, 'Имя корабля для диспетчера и для соседей', {...H(2.3, 1.33, s > 0 ? -2.75 : -2.28), w: 1.62, h: 0.46, art: say(NUMBER, 0.4, {weight: 700, align: 'center', track: 0.02}), ppm: 260, tol: 0.03});
    add('drive', 'слово', 'гондола', `${NUMBER} · ДВ-${b}`, 'Гондола снимается целиком: её номер остаётся с ней', {...H(4.62, -0.08, -3.15), w: 1.5, h: 0.3, art: (p, w, h) => { p.text(0.01, h * 0.36, NUMBER, 0.17, {color: K, weight: 700}); p.text(0.01, h * 0.84, `ДВИГАТЕЛЬ ${s > 0 ? 'ПРАВЫЙ' : 'ЛЕВЫЙ'}`, 0.06, {color: K, weight: 500, track: 0.05}); }, ppm: 340});
  }

  // Starboard: the power block and everything a person needs to change it.
  {
    const H = (y, z) => side(1, 4.63, y, z);
    add('power', 'место', 'люк энергоблока', 'БЛОК ПИТАНИЯ', `Здесь корабль берёт энергию: блок до ${CARGO.block} кг, руками его не держат`, {...H(-0.02, -0.52), w: 1.36, h: 0.36, art: (p, w, h) => { const a = 0.15; p.arrow(a * 0.7, h * 0.34, a * 1.3, a * 0.95, K, Math.PI); p.text(a * 1.65, h * 0.33, 'БЛОК ПИТАНИЯ', 0.12, {color: K, weight: 700, max: w - a * 1.7}); p.text(a * 1.65, h * 0.82, `ДО ${CARGO.block} КГ · ТОЛЬКО С ТЕЛЕЖКИ`, 0.052, {color: K, weight: 500, max: w - a * 1.7}); }});
    add('power', 'место', 'ручка люка', 'ТЯНИ', 'Ручка открывает крышку люка', {...side(1, 4.66, 0.385, 1.55), w: 0.2, h: 0.075, art: say('ТЯНИ', 0.05, {align: 'center', weight: 700}), tol: 0.03});
    add('power', 'место', 'упор площадки', 'ПЛОЩАДКА', `Под люком ставят площадку: ${CARGO.stand.toFixed(1).replace('.', ',')} м над полом, иначе до блока не достать`, {...H(-0.86, 0.45), w: 1.62, h: 0.13, art: (p, w, h) => { for (const x of [0, w - 0.24]) { p.fill(x, 0, 0.24, h, K, 0.01); p.poly([[x + 0.07, h * 0.72], [x + 0.17, h * 0.72], [x + 0.12, h * 0.24]], W); } p.text(w / 2, h / 2, `ПЛОЩАДКА ${CARGO.stand.toFixed(1).replace('.', ',')} М`, 0.075, {align: 'center', color: K, weight: 700, max: w - 0.54}); }});
    add('power', 'слово', 'люк энергоблока', 'ОТКЛЮЧАТЬ ЗДЕСЬ', 'Спасатель снимает питание корабля через этот люк', {...H(0.17, 2.42), w: 1.16, h: 0.21, art: (p, w, h) => { p.fill(0, 0, w, h, R, 0.012); arrowTo('ПИТАНИЕ ОТКЛЮЧАТЬ ЗДЕСЬ', 0.058, W, 1)(p, w - 0.03, h); }});
  }
  // Port: the lids over the pits of the hangar's floor.
  add('drive', 'место', 'крышка заправки', 'ЗАПРАВКА', 'Топливо, кислород, охлаждение: шланг из колодца того же цвета', {...side(-1, 4.63, -0.17, 3.62), w: 0.72, h: 0.26, art: fill});
  add('drive', 'место', 'крышка питания', '400 В', 'Питание с пола, пока двигатели стоят', {...side(-1, 4.6, -0.17, -5.55), w: 0.46, h: 0.2, art: (p, w, h) => { p.text(w / 2, h * 0.3, 'ПИТАНИЕ', 0.05, {align: 'center', color: W, weight: 600}); p.text(w / 2, h * 0.74, '400 В', 0.075, {align: 'center', color: W, weight: 700}); }, tol: 0.03});
  add('live', 'граница', 'пустой борт каюты', 'РЕЗАТЬ ЗДЕСЬ', 'За этим местом нет ни каркаса, ни труб, ни проводов: здесь спасатели режут борт', {...side(-1, 2.3, 1.2, -3.8), w: 0.8, h: 0.8, art: cutHere(['РЕЗАТЬ', 'ЗДЕСЬ'], 0.085, R), ppm: 320, tol: 0.03});

  // The nose: the way in.
  add('stair', 'путь', 'дверь экипажа', 'ВХОД', 'Трап опущен: вход для экипажа, груз сюда не носят', {...nose(1.36, -1.12), w: 0.72, h: 0.17, art: arrowTo('ВХОД', 0.09, K, 1), tol: 0.02});
  add('live', 'место', 'кнопка трапа', 'ТРАП', 'Кнопка опускает и поднимает трап: под ним не стоят', {...nose(1.27, -1.42), w: 0.3, h: 0.12, art: say(['ТРАП', 'НЕ СТОЯТЬ ПОД НИМ'], 0.045, {sub: 0.6}), tol: 0.02});
  add('hull', 'место', 'гнездо земли', 'ЗЕМЛЯ', 'Без этого провода заправка не начинается', {...nose(-1.42, -1.27), w: 0.3, h: 0.07, art: say('ЗЕМЛЯ', 0.045, {align: 'center'}), tol: 0.02});

  // The tail: the cargo door, what it opens to, and where it goes.
  add('hold', 'слово', 'проём трюма', 'ПРОЁМ', `Больше ${CARGO.door.map((v) => v.toFixed(1).replace('.', ',')).join(' × ')} м в трюм не войдёт`, {...tail(0, -0.58), w: 1.86, h: 0.13, art: say(`ПРОЁМ ${CARGO.door.map((v) => v.toFixed(1).replace('.', ',')).join(' × ')} М · ${CARGO.cells} МЕСТ`, 0.075, {align: 'center', weight: 700}), tol: 0.03});
  add('hull', 'слово', 'корпус', NUMBER, 'Имя корабля для диспетчера и для соседей', {...tail(1.4, 1.02), w: 0.6, h: 0.17, art: say(NUMBER, 0.13, {weight: 700, align: 'center'}), tol: 0.02});
  add('hull', 'место', 'гнездо земли', 'ЗЕМЛЯ', 'Без этого провода заправка не начинается', {...tail(1.94, -0.975), w: 0.2, h: 0.06, art: say('ЗЕМЛЯ', 0.04, {align: 'center'}), tol: 0.03});
  for (const s of [-1, 1]) {
    add('hold', 'запрет', 'кромка грузовой двери', 'полоса', 'Дверь идёт вверх и вниз: под кромкой прижмёт', {...tail(s * 0.76, -2.04), part: 'cargo-door', w: 1.16, h: 0.1, art: hazard});
    add('hold', 'путь', 'грузовая дверь', 'ВВЕРХ', 'Дверь открывается вверх, под ней не стоят', {...tail(s * 0.76, -1.5), part: 'cargo-door', w: 1.0, h: 0.34, art: (p, w, h) => { for (const x of [0.1, w - 0.1]) p.arrow(x, h / 2, h * 0.9, 0.14, K, -Math.PI / 2); p.text(w / 2, h * 0.34, 'ДВЕРЬ ИДЁТ ВВЕРХ', 0.062, {align: 'center', color: K, weight: 700, max: w - 0.44}); p.text(w / 2, h * 0.72, 'ПОД НЕЙ НЕ СТОЯТЬ', 0.05, {align: 'center', color: K, weight: 500, max: w - 0.44}); }});
  }
  inside(add);
  return L;
}

// ---------- inside ----------

const LOW = -2.5, UP = -0.2;
/** The six cells, named as the game names them (anchors.cassetteCells): a row from the nose, then 1 to port, 2 to starboard. */
export const CELLS = [3.0, 4.25, 5.5].flatMap((z, i) => [{id: `${'АБВ'[i]}1`, x: -0.7, z}, {id: `${'АБВ'[i]}2`, x: 0.7, z}]);

function inside(add) {
  const floor = (x, z, right, y = LOW) => ({at: [x, y + 0.02, z], dir: [0, -1, 0], right, part: 'cabin'});
  const wall = (s, x, y, z) => ({at: [s * x, y, z], dir: [s, 0, 0], right: [0, 0, s], part: 'cabin'});
  const fore = (x, y, z) => ({at: [x, y, z], dir: [0, 0, -1], right: [1, 0, 0], part: 'cabin'}), aft = (x, y, z) => ({at: [x, y, z], dir: [0, 0, 1], right: [-1, 0, 0], part: 'cabin'});
  const PALE = '#e6e4dc';
  // The hold. A cell holds its box only in the frame of its rails, so its address stands on its floor and over it.
  for (const c of CELLS) {
    const s = Math.sign(c.x);
    add('hold', 'место', `клетка ${c.id}`, c.id, `Клетка ${c.id}: один контейнер до ${CARGO.cell} кг, замки держат только в сетке`, {...floor(c.x, c.z - 0.06, [1, 0, 0]), w: 0.6, h: 0.5, art: (p, w, h) => { p.text(w / 2, h * 0.42, c.id, 0.24, {align: 'center', color: PALE, weight: 700}); p.text(w / 2, h * 0.88, `ДО ${CARGO.cell} КГ`, 0.05, {align: 'center', color: PALE, weight: 500}); }, ppm: 300});
    add('hold', 'место', `клетка ${c.id}`, c.id, `Клетка ${c.id}: один контейнер до ${CARGO.cell} кг, замки держат только в сетке`, {...wall(s, 2.0, 0.02, c.z + (c.z > 5 ? 0.02 : c.z > 4 ? 0.36 : 0.28)), w: 0.36, h: 0.2, art: say(c.id, 0.15, {align: 'center', weight: 700}), ppm: 360, tol: 0.03});
  }
  add('hold', 'запрет', 'порог грузовой двери', 'полоса', 'Дверь закрывается сюда: на пороге не стоят и не оставляют груз', {...floor(0, 8.62, [1, 0, 0]), w: 2.8, h: 0.2, art: hazard, ppm: 260});
  add('hold', 'граница', 'место тележки', 'НЕ ЗАНИМАТЬ', 'Место тележки: пока оно занято, груз не выйдет', {...floor(0, 7.3, [1, 0, 0]), w: 2.7, h: 1.74, ppm: 200, tol: 0.02, joints: 0.16, art: (p, w, h) => {
    const t = 0.05, L = 0.42; for (const [x, s] of [[0, 1], [w, -1]]) for (const [y, q] of [[0, 1], [h, -1]]) { p.fill(Math.min(x, x + s * L), Math.min(y, y + q * t), L, t, PALE); p.fill(Math.min(x, x + s * t), Math.min(y, y + q * L), t, L, PALE); }
    p.text(w / 2, h * 0.46, 'МЕСТО ТЕЛЕЖКИ', 0.13, {align: 'center', color: PALE, weight: 700}); p.text(w / 2, h * 0.60, 'ГРУЗ НЕ СТАВИТЬ', 0.075, {align: 'center', color: PALE, weight: 500});
  }});
  add('hold', 'слово', 'переборка', 'КОРИДОР', 'Имя комнаты, в которую входишь', {...fore(0, -0.34, 1.75), w: 0.8, h: 0.064, art: say('КОРИДОР · ВЫХОД', 0.044, {align: 'center', color: PALE}), tol: 0.03});
  // The corridor: the way out, and the rooms at its ends.
  add('live', 'слово', 'переборка', 'ТРЮМ', 'Имя комнаты, в которую входишь', {...aft(0, -0.35, 1.3), w: 0.5, h: 0.052, art: say('ТРЮМ', 0.04, {align: 'center', color: PALE}), tol: 0.03});
  const path = '#59c07a';
  for (const [z, L] of [[-0.75, 1.5], [-3.2, 1.5], [-5.5, 1.2]]) add('live', 'путь', 'путь к выходу', 'ВЫХОД', 'Линия ведёт к двери экипажа, на ней ничего не ставят', {...floor(0.3, z, [1, 0, 0]), w: 0.34, h: L, ppm: 260, tol: 0.02, art: (p, w, h) => { p.arrow(w / 2, 0.16, 0.3, 0.26, path, -Math.PI / 2); p.fill(w / 2 - 0.02, 0.36, 0.04, h - 0.36, path); }});
  add('live', 'слово', 'дверь экипажа', 'ВЫХОД', 'Дверь экипажа: трап за ней должен быть опущен', {...fore(1.0, -0.72, -6.75), w: 0.5, h: 0.13, art: (p, w, h) => { p.fill(0, 0, w, h, '#1f6b3c', 0.01); p.text(w / 2, h / 2, 'ВЫХОД', 0.07, {align: 'center', color: W, weight: 700}); }, tol: 0.03});
  add('live', 'путь', 'лестница', 'КАЮТА', 'Лестница в каюту и кабину', {...floor(-0.74, -3.62, [-1, 0, 0]), w: 0.5, h: 0.6, tol: 0.02, art: (p, w, h) => { p.arrow(w / 2, h * 0.27, h * 0.5, 0.26, PALE, -Math.PI / 2); p.text(w / 2, h * 0.68, 'КАЮТА', 0.075, {align: 'center', color: PALE, weight: 700}); p.text(w / 2, h * 0.88, 'КАБИНА', 0.06, {align: 'center', color: PALE, weight: 500}); }});
  // The upper deck: nothing by the bunk or the pilot's seat but this.
  add('live', 'слово', 'переборка', 'МАШИНЫ', 'За дверью машины корабля: тепло и ток', {...aft(0.5, 1.80, 1.2), w: 0.6, h: 0.08, art: say('МАШИННЫЙ ОТСЕК', 0.045, {align: 'center'}), tol: 0.03});
  add('live', 'граница', 'пустой борт каюты', 'НЕ ЗАГОРАЖИВАТЬ', 'Снаружи здесь режут борт: у стены ничего не крепят', {...wall(-1, 1.6, 1.24, -3.83), w: 0.62, h: 0.46, art: cutHere(['НЕ', 'ЗАГОРАЖИВАТЬ'], 0.045, R), tol: 0.03});
}
