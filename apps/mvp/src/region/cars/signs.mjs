// The words and marks painted on the vehicles: one picture for all of them.
// The layout is shared with the modeller (which writes the places of the
// signs into the corners); the page draws the picture once at the start.
// Only the shape is in it (white on clear): the colour is a surface's.

export const W = 2048, H = 2048;
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

const items = {};
let x = 8, y = 8, row = 0;
function put(name, w, h, draw) {
  if (x + w + 8 > (y + h > H - 384 ? 1364 : W)) { x = 8; y += row + 10; row = 0; } // the plates lie in the lower right corner
  if (y + h > H) throw new Error('signs: the picture is full');
  items[name] = {x, y, w, h, uv: [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H], draw};
  x += w + 12; row = Math.max(row, h);
}
/** A word that fills its rectangle's height. */
const word = (name, text, w, h = 72, weight = 800) => put(name, w, h, (c) => {
  c.font = `${weight} ${h}px ${FONT}`;
  c.textBaseline = 'middle'; c.textAlign = 'center';
  const m = c.measureText(text).width;
  const k = Math.min(1, (w - 4) / m);
  c.translate(w / 2, h / 2); c.scale(k, 1);
  c.fillText(text, 0, h * 0.04);
});

for (let i = 1; i <= 6; i++) word(`n${i}`, String(i), 84, 120);
word('surok', 'СУРОК', 330, 84); word('vol', 'ВОЛ', 220, 84); word('rys', 'РЫСЬ', 260, 84); word('shakal', 'ШАКАЛ', 330, 84);
word('prokat', 'ПРОКАТ', 390, 84); word('voda', 'ВОДА', 290, 110); word('drink', 'ПИТЬЕВАЯ ВОДА · 6 SCU', 640, 56, 700);
word('pereval', 'ПЕРЕВАЛ', 470, 96); word('koleso', 'КОЛЕСО', 360, 72); word('ohrana', 'ОХРАНА', 390, 84); word('patrul', 'ПАТРУЛЬ', 420, 84);
word('kordon', 'КОРДОН', 390, 84); word('tishina', 'ТИШИНА', 380, 72);
word('battery', 'БАТАРЕЯ', 300, 52, 700); word('motor', 'МОТОР', 210, 52, 700); word('computer', 'КОМПЬЮТЕР', 380, 52, 700); word('cooler', 'ОХЛАДИТЕЛЬ', 400, 52, 700);
word('charge', 'ЗАРЯД', 200, 52, 700); word('pull', 'ТЯНИ', 160, 52, 700); word('press', 'НАЖМИ', 200, 52, 700); word('nostep', 'НЕ НАСТУПАТЬ', 420, 48, 700);
word('hook', 'БУКСИР', 220, 48, 700); word('load', 'МАКС. 6 SCU', 330, 52, 700); word('hoseword', 'РУКАВ', 200, 52, 700); word('fill', 'ЗАЛИВ', 200, 52, 700);
word('exit', 'ВЫХОД', 210, 52, 700); word('ammo', 'ЗАРЯДЫ 12 мм', 380, 48, 700); word('tyre', 'ШИНА БЕЗ ВОЗДУХА', 480, 40, 700); word('bravo', '07', 150, 120); word('unit', '21', 150, 120);
word('num3', '3', 84, 120); word('num9', '9', 84, 120);

put('arrow', 90, 90, (c) => { c.beginPath(); c.moveTo(45, 6); c.lineTo(84, 50); c.lineTo(58, 50); c.lineTo(58, 84); c.lineTo(32, 84); c.lineTo(32, 50); c.lineTo(6, 50); c.closePath(); c.fill(); });
put('warn', 96, 90, (c) => {
  c.lineWidth = 9; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(48, 10); c.lineTo(88, 80); c.lineTo(8, 80); c.closePath(); c.stroke();
  c.fillRect(43, 32, 10, 24); c.fillRect(43, 62, 10, 9);
});
put('bolt', 60, 90, (c) => { c.beginPath(); c.moveTo(38, 4); c.lineTo(8, 50); c.lineTo(27, 50); c.lineTo(20, 86); c.lineTo(52, 36); c.lineTo(33, 36); c.closePath(); c.fill(); });
put('drop', 80, 100, (c) => { c.beginPath(); c.moveTo(40, 4); c.bezierCurveTo(56, 34, 74, 50, 74, 66); c.arc(40, 64, 34, 0.05, Math.PI - 0.05); c.bezierCurveTo(6, 50, 24, 34, 40, 4); c.fill(); });
put('gear', 100, 100, (c) => {
  c.translate(50, 50); c.beginPath();
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, r = i % 4 < 2 ? 47 : 37; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.arc(0, 0, 17, 0, Math.PI * 2, true); c.fill('evenodd');
});
// The lynx' head: two tufted ears over a wedge.
put('lynx', 120, 110, (c) => {
  c.beginPath();
  for (const [a, b] of [[14, 0], [30, 30], [60, 38], [90, 30], [106, 0], [110, 46], [96, 72], [74, 100], [60, 106], [46, 100], [24, 72], [10, 46]]) c.lineTo(a, b);
  c.closePath(); c.fill();
  c.globalCompositeOperation = 'destination-out';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(60 + s * 10, 66); c.lineTo(60 + s * 34, 54); c.lineTo(60 + s * 28, 68); c.closePath(); c.fill(); }
});
// The raiders' jackal: a long muzzle seen from the side, one eye.
put('jackal', 170, 110, (c) => {
  c.beginPath();
  for (const [a, b] of [[4, 78], [58, 50], [80, 30], [86, 2], [104, 26], [118, 6], [124, 36], [150, 58], [168, 104], [120, 100], [96, 82], [66, 88], [40, 86], [62, 96], [30, 100], [8, 88]]) c.lineTo(a, b);
  c.closePath(); c.fill();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath(); c.moveTo(84, 50); c.lineTo(104, 46); c.lineTo(98, 56); c.closePath(); c.fill();
});
put('hazard', 512, 40, (c) => { for (let i = -1; i < 14; i++) { c.beginPath(); c.moveTo(i * 40, 40); c.lineTo(i * 40 + 40, 0); c.lineTo(i * 40 + 60, 0); c.lineTo(i * 40 + 20, 40); c.closePath(); c.fill(); } });
put('chevrons', 300, 90, (c) => { for (let i = 0; i < 4; i++) { const a = 6 + i * 74; c.beginPath(); c.moveTo(a, 0); c.lineTo(a + 34, 0); c.lineTo(a + 66, 45); c.lineTo(a + 34, 90); c.lineTo(a, 90); c.lineTo(a + 32, 45); c.closePath(); c.fill(); } });
put('cross', 80, 80, (c) => { c.lineWidth = 8; c.beginPath(); c.arc(40, 40, 32, 0, 7); c.stroke(); c.fillRect(36, 0, 8, 80); c.fillRect(0, 36, 80, 8); });
put('solid', 32, 32, (c) => c.fillRect(-4, -4, 40, 40));
// Marks of the switches: the lamps, the motor, the brake that holds, a helmet.
put('iLamp', 90, 90, (c) => { c.lineWidth = 9; c.beginPath(); c.moveTo(46, 14); c.lineTo(52, 14); c.arc(52, 45, 31, -Math.PI / 2, Math.PI / 2); c.lineTo(46, 76); c.closePath(); c.stroke(); for (const b of [18, 36, 54, 72]) c.fillRect(4, b - 4, 28, 8); });
put('iPower', 90, 90, (c) => { c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(45, 49, 32, -Math.PI * 0.27, Math.PI * 1.27); c.stroke(); c.beginPath(); c.moveTo(45, 8); c.lineTo(45, 42); c.stroke(); });
put('iPark', 90, 90, (c) => { c.lineWidth = 8; c.beginPath(); c.arc(45, 45, 28, 0, 7); c.stroke(); c.beginPath(); c.arc(45, 45, 40, Math.PI * 0.75, Math.PI * 1.25); c.stroke(); c.beginPath(); c.arc(45, 45, 40, -Math.PI * 0.25, Math.PI * 0.25); c.stroke(); c.font = `800 42px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', 46, 48); });
put('iHelmet', 100, 90, (c) => { c.beginPath(); c.arc(50, 42, 38, 0, 7); c.fill(); c.fillRect(22, 74, 56, 12); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(24, 26, 52, 32, 13); c.fill(); c.fillRect(16, 70, 68, 4); });
word('jokeTruck', 'НЕ ДОРОГИ, А НАПРАВЛЕНИЯ', 910, 60, 700); word('air', 'ВОЗДУХ', 270, 56, 700);
word('jokeApc', 'БЫСТРО ПОЕДЕШЬ — МЕДЛЕННО ПОНЕСУТ', 1260, 60, 700);
word('jokeRover', 'ВЕРНИ МЕНЯ ЗАРЯЖЕННЫМ', 840, 60, 700); word('helmet', 'ШЛЕМ ЗАКРЫТ?', 480, 60, 700);
word('aid', 'АПТЕЧКА', 310, 56, 700); word('squad', 'ДЕСАНТ', 260, 56, 700); word('jokeBuggy', 'НЕ МАЖЬ!', 330, 64, 800);
// Notches of hits in fives, scratched by hand.
put('tally', 330, 70, (c) => { c.lineWidth = 6; c.lineCap = 'round'; for (let g = 0; g < 3; g++) { const n = g === 2 ? 3 : 4, a = 12 + g * 108; for (let i = 0; i < n; i++) { const q = a + i * 20, w = ((i * 7 + g * 5) % 5) - 2; c.beginPath(); c.moveTo(q + w, 8 + (i % 2) * 3); c.lineTo(q - w, 62 - (i % 3) * 3); c.stroke(); } if (n === 4) { c.beginPath(); c.moveTo(a - 8, 54); c.lineTo(a + 70, 17); c.stroke(); } } });

// What a skin is made with: rows of flush screws, a groove between plates,
// treads to step on, slots, the ribs of a lamp's glass, a pane's stamp.
export const SCREWS = 8;
put('screws', 160 * SCREWS, 48, (c) => { for (let i = 0; i < SCREWS; i++) { const a = 80 + i * 160; c.lineWidth = 5; c.globalAlpha = 0.75; c.beginPath(); c.arc(a, 24, 19, 0, 7); c.stroke(); c.globalAlpha = 0.95; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(a + Math.cos(k * 1.0472 + i) * 8.5, 24 + Math.sin(k * 1.0472 + i) * 8.5); c.closePath(); c.fill(); } });
put('seam', 256, 24, (c) => { for (const [a, h] of [[0.16, 20], [0.3, 13], [0.95, 6]]) { c.globalAlpha = a; c.fillRect(-2, 12 - h / 2, 260, h); } });
/** The treads' picture repeats every 40 points; 320 of them are a tile. */
const dashes = (c) => { for (let i = -1; i < 9; i++) for (let j = -1; j < 9; j++) for (const [a, b, q] of [[10, 10, 0.785], [30, 30, -0.785]]) { c.save(); c.translate(i * 40 + a, j * 40 + b); c.rotate(q); c.beginPath(); c.ellipse(0, 0, 13, 4.2, 0, 0, 7); c.fill(); c.restore(); } };
put('tread', 320, 320, (c) => { c.globalAlpha = 0.5; c.fillRect(-2, -2, 324, 324); c.globalAlpha = 0.9; dashes(c); });
put('plate_', 320, 320, (c) => { c.globalAlpha = 0.6; dashes(c); });
put('slots', 320, 110, (c) => { for (let i = 0; i < 7; i++) { c.beginPath(); c.roundRect(10 + i * 44, 6, 22, 98, 11); c.fill(); } });
put('lens', 192, 192, (c) => { c.beginPath(); c.arc(96, 96, 92, 0, 7); c.clip(); c.globalAlpha = 0.34; for (let i = 0; i < 9; i++) c.fillRect(6 + i * 22, 0, 4, 192); c.globalAlpha = 0.22; for (let i = 0; i < 4; i++) c.fillRect(0, 34 + i * 40, 192, 4); c.globalAlpha = 0.5; c.lineWidth = 8; c.beginPath(); c.arc(96, 96, 88, 0, 7); c.stroke(); });
put('lensBar', 320, 96, (c) => { c.globalAlpha = 0.34; for (let i = 0; i < 20; i++) c.fillRect(6 + i * 16, 0, 3.5, 96); c.globalAlpha = 0.45; c.lineWidth = 7; c.strokeRect(0, 0, 320, 96); });
word('jack', 'ДОМКРАТ', 320, 52, 700); word('clean', 'НЕ НАСТУПАТЬ', 420, 48, 700);
put('jackMark', 60, 52, (c) => { c.beginPath(); c.moveTo(30, 4); c.lineTo(58, 48); c.lineTo(2, 48); c.closePath(); c.fill(); });
put('pane', 330, 120, (c) => { c.globalAlpha = 0.75; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 50px ${FONT}`; c.fillText('ЛУНСТЕКЛО', 165, 32); c.font = `600 46px ${FONT}`; c.fillText('держит 40 кПа', 165, 90); });

// What people leave in a machine: a child's drawing in two colours, a list on
// a board, a notice on which somebody has raised the reward himself.
const HAND = '"Segoe Print", "Comic Sans MS", "Marker Felt", cursive';
const line = (c, pts, w = 5) => { c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([a, b], i) => c.lineTo(a + Math.sin(i * 5.1 + b) * 1.4, b + Math.cos(i * 3.7 + a) * 1.4)); c.stroke(); };
const ring = (c, a, b, r, w = 5) => { c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 14; i++) { const q = i / 14 * 6.5, k = r * (1 + 0.05 * Math.sin(i * 2.3 + a)); c.lineTo(a + Math.cos(q) * k, b + Math.sin(q) * k); } c.stroke(); };
const written = (c, text, a, b, h, tilt = 0, font = HAND) => { c.save(); c.translate(a, b); c.rotate(tilt); c.font = `700 ${h}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 0); c.restore(); };
put('draw1', 290, 220, (c) => {
  line(c, [[6, 178], [80, 174], [150, 179], [220, 175], [286, 178]]);
  // Home under its dome with a flag, the truck with its horns, two that hold hands.
  line(c, Array.from({length: 13}, (_, i) => [52 - Math.cos(i / 12 * Math.PI) * 42, 176 - Math.sin(i / 12 * Math.PI) * 46])); ring(c, 52, 160, 13, 4); line(c, [[52, 130], [51, 104], [74, 111], [52, 119]], 4);
  line(c, [[178, 170], [178, 128], [198, 129], [208, 148], [207, 170]]); line(c, [[112, 170], [113, 146], [176, 147]]); line(c, [[118, 145], [118, 122], [141, 123], [141, 145]], 4); line(c, [[147, 145], [147, 124], [170, 123], [170, 145]], 4);
  for (const a of [126, 151, 193]) ring(c, a, 174, 11); line(c, [[184, 128], [179, 110]], 4); line(c, [[195, 128], [193, 109]], 4);
  ring(c, 238, 126, 11); line(c, [[238, 138], [238, 160], [231, 176]]); line(c, [[238, 160], [246, 176]]); line(c, [[238, 144], [252, 154], [264, 151]], 4); line(c, [[238, 146], [226, 158]], 4);
  ring(c, 268, 142, 8, 4); line(c, [[267, 151], [267, 165], [261, 176]], 4); line(c, [[267, 165], [273, 176]], 4); line(c, [[267, 154], [281, 142]], 4);
  written(c, 'ПАПЕ', 146, 203, 32, -0.03);
});
put('draw2', 290, 220, (c) => {
  // The planet with its ring, stars, a heart.
  c.beginPath(); c.arc(150, 52, 23, 0, 7); c.fill(); c.lineWidth = 6; c.beginPath(); c.ellipse(150, 52, 46, 11, -0.3, 0.2, 6.1); c.stroke();
  for (const [a, b] of [[24, 34], [74, 62], [218, 30], [264, 74], [100, 22]]) { line(c, [[a - 7, b], [a + 7, b]], 4); line(c, [[a, b - 7], [a, b + 7]], 4); }
  c.beginPath(); c.moveTo(214, 214); c.bezierCurveTo(190, 196, 202, 184, 214, 195); c.bezierCurveTo(226, 184, 238, 196, 214, 214); c.fill();
});
put('check', 230, 300, (c) => {
  c.fillRect(0, 0, 230, 58);
  c.save(); c.globalCompositeOperation = 'destination-out'; written(c, 'ПРОВЕРЬ', 115, 32, 42, 0, FONT); c.restore();
  ['ЛЮКИ', 'СВЯЗЬ', 'ШЛЕМЫ', 'БАШНЯ'].forEach((t, i) => {
    const b = 90 + i * 59;
    c.lineWidth = 4; c.strokeRect(12, b - 17, 34, 34); line(c, [[18, b], [28, b + 11], [50, b - 21]], 6);
    c.font = `700 38px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(t, 62, b + 2);
  });
});
put('wanted', 230, 300, (c) => {
  c.lineWidth = 5; c.strokeRect(8, 8, 214, 284);
  written(c, 'РОЗЫСК', 115, 42, 48, 0, FONT);
  c.save(); c.translate(24, 68); c.scale(1.06, 1.06); items.jackal.draw(c); c.restore();
  written(c, '500', 82, 216, 46, 0, FONT); line(c, [[34, 224], [84, 214], [132, 206]], 7);
  written(c, '900!', 146, 260, 50, -0.08);
});
put('fire', 90, 110, (c) => {
  c.beginPath(); c.moveTo(48, 2); c.bezierCurveTo(54, 30, 84, 44, 82, 74); c.bezierCurveTo(80, 98, 62, 108, 45, 108); c.bezierCurveTo(24, 108, 8, 94, 8, 72); c.bezierCurveTo(8, 56, 18, 46, 24, 34); c.bezierCurveTo(28, 44, 32, 50, 38, 52); c.bezierCurveTo(36, 34, 40, 16, 48, 2); c.fill();
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(47, 62); c.bezierCurveTo(50, 76, 62, 80, 60, 92); c.bezierCurveTo(58, 102, 34, 102, 33, 90); c.bezierCurveTo(33, 80, 43, 76, 47, 62); c.fill();
});

// Number plates: twelve, one under another; the page shifts to its own.
export const PLATES = ['К 104 ПР', 'К 217 ПР', 'М 033 ВЛ', 'О 518 КУ', 'П 742 ПР', 'Р 009 ГР', 'С 361 КУ', 'Т 156 ПР', 'У 820 ВЛ', 'Х 475 КУ', 'Е 290 ПР', 'А 611 ГР'];
export const PLATE_STEP = 62;
{
  x = 8; y += row + 10; row = 0;
  // Two columns of six.
  const px = W - 2 * 330 - 16, py = H - 6 * PLATE_STEP - 4;
  PLATES.forEach((t, i) => {
    const X = px + (i < 6 ? 0 : 330), Y = py + (i % 6) * PLATE_STEP;
    items[`plate${i}`] = {x: X, y: Y, w: 310, h: 56, uv: [X / W, 1 - (Y + 56) / H, (X + 310) / W, 1 - Y / H], draw: (c) => {
      c.font = `800 52px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(t, 155, 30);
    }};
  });
}
/** How far plate i is from plate 0 in the picture (u, v). */
export const plateShift = (i) => [(items[`plate${i}`].x - items.plate0.x) / W, -(items[`plate${i}`].y - items.plate0.y) / H];

export const SIGNS = items;

/** The picture itself (in the page). */
export function drawSigns() {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.clearRect(0, 0, W, H);
  for (const it of Object.values(items)) {
    c.save();
    c.translate(it.x, it.y);
    c.beginPath(); c.rect(-2, -2, it.w + 4, it.h + 4); c.clip();
    c.fillStyle = '#fff'; c.strokeStyle = '#fff';
    it.draw(c);
    c.restore();
  }
  return cv;
}
