// The words and marks painted on the vehicles: one picture for all of them.
// The layout is shared with the modeller (which writes the places of the
// signs into the corners); the page draws the picture once at the start.
// Only the shape is in it (white on clear): the colour is a surface's.

export const W = 2048, H = 1024;
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

const items = {};
let x = 8, y = 8, row = 0;
function put(name, w, h, draw) {
  if (x + w + 8 > W) { x = 8; y += row + 10; row = 0; }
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
  const c = cv.getContext('2d');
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
