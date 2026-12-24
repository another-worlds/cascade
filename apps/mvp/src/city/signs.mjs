// The signs of the city's walk: one family (city stage 1, ПВ-050 «Вывески»).
// A black panel with cut corners in a yellow frame, big white words, a yellow
// block with a number or an arrow, a band of hatching. A place tells its
// boards in Blender (City.board, models/city.py), lorville.mjs lays them all on
// one picture and asks this file to paint them.
//
//   c-name    the name of a door or a way: {text, tag?: a word or one of the pictures, arrow?}
//   c-board   a big board: {text, sub, tag, arrow, note}
//   c-food, c-menu   a kitchen's name and its prices
//   c-poster  a poster: {text, sub, tag: which picture}
//   c-shop    a shop's coloured plate: {text?, sub?, tag: 'yellow|gear'}: the ground and the picture; no text: the picture alone
//   c-led     a board of orange points: {text, sub: lines with «|» between them}
//   c-lines   the big yellow lightbox of a crossing: {text, sub, arrow, note}
//   c-dep     the board of departures: {text, sub: rows «time~where~pad~state» with «|» between them}
//   c-jobs    the head of the contract board: {text, sub: rows «what~where» with «|» between them}
//   c-news    a wide screen in a room: {text, sub}
//   c-way     the lit strip over a train's door: {text: the stop one is at, sub: the stops of the line with «|» between them}
//   c-sheet   a paper sheet on the wall of a flat: {text, sub, tag: which picture; 'words': the text alone}, painted as the lamp over it lights it
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const BLACK = '#0d0c0a', YELLOW = '#dd9a22', WHITE = '#e9e2d3', DIM = '#b39f78', RED = '#ff6a35';

/** The styles as lorville.mjs knows them: background, letters, the smaller line, a frame. */
export const CITY_SIGNS = Object.fromEntries(['c-name', 'c-board', 'c-food', 'c-menu', 'c-poster', 'c-shop', 'c-led', 'c-lines', 'c-dep', 'c-jobs', 'c-news', 'c-sheet', 'c-way'].map((k) => [k, [BLACK, WHITE, DIM, null]]));
/** Pixels in a metre: these are read from nearer than the rest. */
export const CITY_PX = 300;

/** A rectangle with its corners cut; `only`: which of them (top left, top right, bottom right, bottom left). */
function cut(g, x, y, w, h, c, only = [1, 1, 1, 1]) {
  const [a, b, d, e] = only.map((k) => k * c);
  g.beginPath();
  g.moveTo(x + a, y); g.lineTo(x + w - b, y); g.lineTo(x + w, y + b); g.lineTo(x + w, y + h - d); g.lineTo(x + w - d, y + h); g.lineTo(x + e, y + h); g.lineTo(x, y + h - e); g.lineTo(x, y + a);
  g.closePath();
}

function hatch(g, x, y, w, h, color, step) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = color;
  for (let a = x - h; a < x + w; a += step) { g.beginPath(); g.moveTo(a, y + h); g.lineTo(a + step / 2, y + h); g.lineTo(a + step / 2 + h, y); g.lineTo(a + h, y); g.closePath(); g.fill(); }
  g.restore();
}

/** A line of words, squeezed when it is too long. Returns its width. */
function words(g, t, x, y, size, max, color, {weight = 800, align = 'left', space = 0} = {}) {
  g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = align;
  if ('letterSpacing' in g) g.letterSpacing = `${space * size}px`;
  g.font = `${weight} ${size}px ${FONT}`;
  let w = g.measureText(t).width;
  if (w > max) { size *= max / w; g.font = `${weight} ${size}px ${FONT}`; w = max; }
  g.fillText(t, x, y);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}

/** A thick arrow in a square of side s about (x, y): < > ^ v. */
function arrow(g, x, y, s, way, color) {
  g.save(); g.translate(x, y); g.rotate({'>': 0, v: Math.PI / 2, '<': Math.PI, '^': -Math.PI / 2}[way] ?? 0);
  g.fillStyle = color; const r = s / 2;
  g.beginPath(); g.moveTo(-r, -r * 0.28); g.lineTo(r * 0.12, -r * 0.28); g.lineTo(-r * 0.36, -r * 0.80); g.lineTo(r * 0.22, -r * 0.80); g.lineTo(r, 0); g.lineTo(r * 0.22, r * 0.80); g.lineTo(-r * 0.36, r * 0.80); g.lineTo(r * 0.12, r * 0.28); g.lineTo(-r, r * 0.28);
  g.closePath(); g.fill(); g.restore();
}

function bowl(g, x, y, s, color) {
  g.strokeStyle = g.fillStyle = color; g.lineWidth = s * 0.07; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y + s * 0.02, s * 0.42, 0, Math.PI); g.closePath(); g.fill();
  g.fillRect(x - s * 0.18, y + s * 0.40, s * 0.36, s * 0.07);
  for (const q of [-0.18, 0, 0.18]) { g.beginPath(); g.moveTo(x + q * s, y - s * 0.10); g.bezierCurveTo(x + (q + 0.09) * s, y - s * 0.20, x + (q - 0.09) * s, y - s * 0.30, x + q * s, y - s * 0.42); g.stroke(); }
}

/** The pictures of the shops, in a square of side s about (x, y): c the shape, b what is cut out of it. */
const MARK = {
  gear(g, s, c, b) {
    g.fillStyle = c;
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-s * 0.10, -s * 0.48, s * 0.20, s * 0.2); g.restore(); }
    g.beginPath(); g.arc(0, 0, s * 0.35, 0, 7); g.fill();
    g.fillStyle = b; g.beginPath(); g.arc(0, 0, s * 0.15, 0, 7); g.fill();
  },
  // A cut stone: the pawnshop.
  stone(g, s, c, b) {
    g.fillStyle = c; g.beginPath(); g.moveTo(-s * 0.26, -s * 0.34); g.lineTo(s * 0.26, -s * 0.34); g.lineTo(s * 0.46, -s * 0.08); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.46, -s * 0.08); g.closePath(); g.fill();
    g.strokeStyle = b; g.lineWidth = s * 0.045; g.beginPath(); g.moveTo(-s * 0.46, -s * 0.08); g.lineTo(s * 0.46, -s * 0.08); g.moveTo(-s * 0.26, -s * 0.34); g.lineTo(-s * 0.14, -s * 0.08); g.lineTo(0, s * 0.42); g.lineTo(s * 0.14, -s * 0.08); g.lineTo(s * 0.26, -s * 0.34); g.stroke();
  },
  cup(g, s, c) {
    g.fillStyle = g.strokeStyle = c; g.lineWidth = s * 0.08; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * 0.36, -s * 0.06); g.lineTo(s * 0.22, -s * 0.06); g.lineTo(s * 0.16, s * 0.34); g.quadraticCurveTo(s * 0.12, s * 0.42, s * 0.02, s * 0.42); g.lineTo(-s * 0.16, s * 0.42); g.quadraticCurveTo(-s * 0.26, s * 0.42, -s * 0.30, s * 0.34); g.closePath(); g.fill();
    g.beginPath(); g.arc(s * 0.24, s * 0.12, s * 0.12, -1.3, 1.5); g.stroke();
    g.lineWidth = s * 0.055;
    for (const q of [-0.2, 0.0]) { g.beginPath(); g.moveTo(q * s, -s * 0.16); g.bezierCurveTo((q + 0.1) * s, -s * 0.26, (q - 0.1) * s, -s * 0.34, q * s, -s * 0.44); g.stroke(); }
  },
  tank(g, s, c, b) {
    for (const q of [-0.2, 0.2]) {
      g.fillStyle = c; g.beginPath(); g.roundRect(s * (q - 0.15), -s * 0.24, s * 0.30, s * 0.72, s * 0.13); g.fill();
      g.fillRect(s * (q - 0.05), -s * 0.36, s * 0.10, s * 0.14); g.fillRect(s * (q - 0.11), -s * 0.44, s * 0.22, s * 0.09);
      g.fillStyle = b; g.fillRect(s * (q - 0.15), s * 0.02, s * 0.30, s * 0.07);
    }
  },
  // The cross of a gun sight.
  sight(g, s, c) {
    g.strokeStyle = g.fillStyle = c; g.lineWidth = s * 0.09; g.beginPath(); g.arc(0, 0, s * 0.29, 0, 7); g.stroke();
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.fillRect(-s * 0.045, -s * 0.48, s * 0.09, s * 0.32); g.restore(); }
    g.beginPath(); g.arc(0, 0, s * 0.06, 0, 7); g.fill();
  },
  cross(g, s, c) { g.fillStyle = c; g.fillRect(-s * 0.14, -s * 0.42, s * 0.28, s * 0.84); g.fillRect(-s * 0.42, -s * 0.14, s * 0.84, s * 0.28); },
  // A helmet with its visor: suits and gear.
  helmet(g, s, c, b) {
    g.fillStyle = c; g.beginPath(); g.arc(0, -s * 0.04, s * 0.38, Math.PI * 0.86, Math.PI * 2.14); g.lineTo(s * 0.30, s * 0.34); g.lineTo(-s * 0.30, s * 0.34); g.closePath(); g.fill();
    g.fillRect(-s * 0.40, s * 0.30, s * 0.80, s * 0.12);
    g.fillStyle = b; g.beginPath(); g.moveTo(-s * 0.24, -s * 0.14); g.lineTo(s * 0.24, -s * 0.14); g.lineTo(s * 0.28, s * 0.04); g.lineTo(s * 0.16, s * 0.18); g.lineTo(-s * 0.16, s * 0.18); g.lineTo(-s * 0.28, s * 0.04); g.closePath(); g.fill();
  },
  wrench(g, s, c, b) {
    g.save(); g.rotate(Math.PI / 4); g.fillStyle = c; g.fillRect(-s * 0.075, -s * 0.24, s * 0.15, s * 0.56);
    for (const y of [-0.32, 0.36]) { g.beginPath(); g.arc(0, y * s, s * 0.17, 0, 7); g.fill(); }
    g.fillStyle = b; g.fillRect(-s * 0.065, -s * 0.52, s * 0.13, s * 0.22); g.beginPath(); g.arc(0, s * 0.36, s * 0.075, 0, 7); g.fill(); g.restore();
  },
  // A ship from above, its nose up.
  ship(g, s, c, b) {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, -s * 0.46); g.lineTo(s * 0.11, -s * 0.16); g.lineTo(s * 0.42, s * 0.20); g.lineTo(s * 0.42, s * 0.34); g.lineTo(s * 0.13, s * 0.25); g.lineTo(s * 0.10, s * 0.42); g.lineTo(-s * 0.10, s * 0.42); g.lineTo(-s * 0.13, s * 0.25); g.lineTo(-s * 0.42, s * 0.34); g.lineTo(-s * 0.42, s * 0.20); g.lineTo(-s * 0.11, -s * 0.16); g.closePath(); g.fill();
    g.fillStyle = b; g.beginPath(); g.moveTo(0, -s * 0.30); g.lineTo(s * 0.045, -s * 0.12); g.lineTo(-s * 0.045, -s * 0.12); g.closePath(); g.fill();
  },
  // The front of a train on its rails.
  train(g, s, c, b) {
    g.fillStyle = c; g.beginPath(); g.roundRect(-s * 0.31, -s * 0.44, s * 0.62, s * 0.70, s * 0.13); g.fill();
    g.fillStyle = b; g.beginPath(); g.roundRect(-s * 0.21, -s * 0.31, s * 0.42, s * 0.25, s * 0.05); g.fill();
    for (const q of [-1, 1]) {
      g.fillStyle = b; g.beginPath(); g.arc(q * s * 0.18, s * 0.11, s * 0.055, 0, 7); g.fill();
      g.fillStyle = c; g.beginPath(); g.moveTo(q * s * 0.12, s * 0.30); g.lineTo(q * s * 0.22, s * 0.30); g.lineTo(q * s * 0.38, s * 0.48); g.lineTo(q * s * 0.26, s * 0.48); g.closePath(); g.fill();
    }
    g.fillStyle = c; g.fillRect(-s * 0.24, s * 0.355, s * 0.48, s * 0.055);
  },
  // Up and down between two posts.
  lift(g, s, c) {
    g.fillStyle = c; for (const q of [-1, 1]) g.fillRect(q * s * 0.42 - s * 0.035, -s * 0.44, s * 0.07, s * 0.88);
    for (const q of [-1, 1]) { g.beginPath(); g.moveTo(-s * 0.24, q * s * 0.08); g.lineTo(s * 0.24, q * s * 0.08); g.lineTo(0, q * s * 0.42); g.closePath(); g.fill(); }
  },
  // A half mask with two filters.
  mask(g, s, c, b) {
    g.fillStyle = c; g.beginPath(); g.moveTo(-s * 0.12, -s * 0.40); g.lineTo(s * 0.12, -s * 0.40); g.lineTo(s * 0.30, s * 0.08); g.quadraticCurveTo(s * 0.24, s * 0.40, 0, s * 0.42); g.quadraticCurveTo(-s * 0.24, s * 0.40, -s * 0.30, s * 0.08); g.closePath(); g.fill();
    for (const q of [-1, 1]) { g.fillStyle = b; g.beginPath(); g.arc(q * s * 0.30, s * 0.14, s * 0.21, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(q * s * 0.30, s * 0.14, s * 0.165, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(q * s * 0.30, s * 0.14, s * 0.07, 0, 7); g.fill(); }
    g.fillStyle = b; g.fillRect(-s * 0.07, s * 0.20, s * 0.14, s * 0.05);
  },
  // A box with a band.
  parcel(g, s, c, b) {
    g.fillStyle = c; g.fillRect(-s * 0.40, -s * 0.18, s * 0.80, s * 0.56); g.beginPath(); g.moveTo(-s * 0.40, -s * 0.22); g.lineTo(-s * 0.28, -s * 0.42); g.lineTo(s * 0.28, -s * 0.42); g.lineTo(s * 0.40, -s * 0.22); g.closePath(); g.fill();
    g.fillStyle = b; g.fillRect(-s * 0.07, -s * 0.42, s * 0.14, s * 0.44);
  },
  key(g, s, c, b) {
    g.save(); g.rotate(-Math.PI / 4); g.fillStyle = c; g.beginPath(); g.arc(-s * 0.24, 0, s * 0.22, 0, 7); g.fill(); g.fillRect(-s * 0.10, -s * 0.055, s * 0.58, s * 0.11); g.fillRect(s * 0.24, 0, s * 0.08, s * 0.19); g.fillRect(s * 0.38, 0, s * 0.08, s * 0.16);
    g.fillStyle = b; g.beginPath(); g.arc(-s * 0.27, 0, s * 0.085, 0, 7); g.fill(); g.restore();
  },
  // A container under a hook.
  freight(g, s, c, b) {
    g.fillStyle = c; g.fillRect(-s * 0.42, -s * 0.02, s * 0.84, s * 0.42);
    g.fillStyle = b; for (let i = 0; i < 5; i++) g.fillRect(-s * 0.33 + i * s * 0.155, s * 0.06, s * 0.05, s * 0.26);
    g.strokeStyle = c; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(-s * 0.36, -s * 0.02); g.lineTo(0, -s * 0.24); g.lineTo(s * 0.36, -s * 0.02); g.moveTo(0, -s * 0.24); g.lineTo(0, -s * 0.46); g.stroke();
  },
};
const SHOP = {yellow: ['#d49b1b', BLACK], olive: ['#8c7a1f', '#fff0c4'], teal: ['#1c6a6d', '#eef3ea'], red: ['#a2301a', '#ffe9c8'], green: ['#25774a', '#f0f6e8'], white: ['#d9d2c0', BLACK], orange: ['#d36a19', BLACK], black: [BLACK, YELLOW]};

/** The pictures of the posters: flat shapes, as on a stamp. */
const PICTURE = {
  // A tower crane over the docks, the sun behind it.
  crane(g, w, h) {
    g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(w * 0.70, h * 0.34, h * 0.20, 0, 7); g.fill();
    g.fillStyle = '#1a120c';
    g.fillRect(w * 0.30, h * 0.16, w * 0.035, h * 0.6); g.fillRect(w * 0.12, h * 0.20, w * 0.62, h * 0.045); g.fillRect(w * 0.13, h * 0.24, w * 0.08, h * 0.10);
    g.beginPath(); g.moveTo(w * 0.317, h * 0.04); g.lineTo(w * 0.74, h * 0.20); g.lineTo(w * 0.72, h * 0.215); g.lineTo(w * 0.317, h * 0.07); g.lineTo(w * 0.14, h * 0.21); g.lineTo(w * 0.12, h * 0.20); g.closePath(); g.fill();
    g.fillRect(w * 0.615, h * 0.24, w * 0.008, h * 0.20); g.fillRect(w * 0.55, h * 0.44, w * 0.14, h * 0.13);
    g.fillStyle = '#7c2a14'; for (const [x, y, k] of [[0.02, 0.62, 0.22], [0.44, 0.60, 0.20], [0.66, 0.65, 0.34]]) g.fillRect(w * x, h * y, w * k, h * 0.2);
  },
  // The gate of the city and a ship that leaves through it.
  gate(g, w, h) {
    g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(w * 0.5, h * 0.52, h * 0.26, 0, 7); g.fill();
    g.fillStyle = '#1a120c';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w * (0.5 + s * 0.46), h * 0.8); g.lineTo(w * (0.5 + s * 0.24), h * 0.8); g.lineTo(w * (0.5 + s * 0.24), h * 0.26); g.lineTo(w * (0.5 + s * 0.38), h * 0.12); g.closePath(); g.fill(); }
    g.fillRect(w * 0.12, h * 0.10, w * 0.76, h * 0.09);
    g.beginPath(); g.moveTo(w * 0.5, h * 0.34); g.lineTo(w * 0.60, h * 0.55); g.lineTo(w * 0.5, h * 0.50); g.lineTo(w * 0.40, h * 0.55); g.closePath(); g.fill();
  },
  // Water: a drop over three waves.
  water(g, w, h) {
    g.fillStyle = '#d8f3f2'; g.beginPath(); g.moveTo(w * 0.5, h * 0.08); g.bezierCurveTo(w * 0.66, h * 0.32, w * 0.66, h * 0.52, w * 0.5, h * 0.53); g.bezierCurveTo(w * 0.34, h * 0.52, w * 0.34, h * 0.32, w * 0.5, h * 0.08); g.fill();
    g.strokeStyle = '#0c2c33'; g.lineWidth = h * 0.035;
    for (const y of [0.62, 0.70, 0.78]) { g.beginPath(); for (let i = 0; i <= 24; i++) g[i ? 'lineTo' : 'moveTo'](w * i / 24, h * (y + 0.018 * Math.sin(i * 1.05 + y * 9))); g.stroke(); }
  },
};
const GROUND = {crane: ['#d98d1c', '#a93a12'], gate: ['#c4501f', '#601b10'], water: ['#1a6a70', '#0a313b']};

/** The sheets people put up at home: the ground, the ink, the second colour, the picture. */
const SHEET = {
  // A band of the lower city: a mask, sound round it.
  mask: ['#c9b98f', '#17130f', '#a8341c', (g, w, h, a, b, c) => {
    g.save(); g.translate(w * 0.5, h * 0.40);
    g.strokeStyle = c; g.lineWidth = w * 0.022;
    for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { g.beginPath(); g.arc(0, 0, w * (0.30 + i * 0.062), q < 0 ? Math.PI * 0.80 : -Math.PI * 0.20, q < 0 ? Math.PI * 1.20 : Math.PI * 0.20); g.stroke(); }
    MARK.mask(g, w * 0.62, b, a);
    g.fillStyle = b; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(q * w * 0.105, -w * 0.33, w * 0.052, w * 0.024, q * 0.25, 0, 7); g.fill(); }
    g.restore();
  }],
  // Ships between the walls of the rift.
  race: ['#1f4a50', '#e2d3a8', '#d9792a', (g, w, h, a, b, c) => {
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const k = i / 5; g.fillStyle = `rgba(10,26,30,${0.30 + 0.14 * (4 - i)})`; g.beginPath(); g.moveTo(w * (0.5 + q * 0.5), 0); g.lineTo(w * (0.5 + q * (0.10 + 0.34 * (1 - k))), h * 0.02); g.lineTo(w * (0.5 + q * (0.05 + 0.18 * (1 - k))), h * (0.30 + 0.09 * i)); g.lineTo(w * (0.5 + q * 0.5), h * (0.52 + 0.08 * i)); g.closePath(); g.fill(); }
    for (const [x, y, z, r, m] of [[0.47, 0.44, 0.40, 0.22, c], [0.62, 0.24, 0.17, 0.10, b], [0.40, 0.17, 0.10, 0.05, b]]) {
      g.save(); g.translate(w * x, h * y); g.rotate(r);
      const t = g.createLinearGradient(0, 0, 0, w * z * 1.9); t.addColorStop(0, m); t.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = t; g.globalAlpha = 0.5; g.fillRect(-w * z * 0.07, 0, w * z * 0.14, w * z * 1.9); g.globalAlpha = 1;
      MARK.ship(g, w * z, m, a); g.restore();
    }
  }],
  // The ring of the station at night.
  ring: ['#1b1832', '#e7ddc6', '#d85f8a', (g, w, h, a, b, c) => {
    g.fillStyle = b; for (let i = 0; i < 46; i++) { g.globalAlpha = 0.3 + 0.6 * ((i * 0.37) % 1); g.fillRect(((i * 0.618) % 1) * w, ((i * 0.755) % 1) * h * 0.72, w * 0.007, w * 0.007); } g.globalAlpha = 1;
    g.save(); g.translate(w * 0.5, h * 0.38); g.rotate(-0.5);
    for (const [r, l, m] of [[0.36, 0.105, '#0c0a18'], [0.36, 0.070, c], [0.36, 0.022, b]]) { g.strokeStyle = m; g.lineWidth = w * l; g.beginPath(); g.ellipse(0, 0, w * r, w * r * 0.52, 0, 0, 7); g.stroke(); }
    g.strokeStyle = b; g.lineWidth = w * 0.010; for (const q of [0.4, 2.0, 3.5, 5.1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(q) * w * 0.35, Math.sin(q) * w * 0.18); g.stroke(); }
    g.fillStyle = b; g.beginPath(); g.arc(0, 0, w * 0.055, 0, 7); g.fill(); g.restore();
  }],
  words: ['#b5562a', '#15100c', '#15100c', null],
};

const PAINT = {
  'c-sheet'(g, w, h, s) {
    const [a, b, c, draw] = SHEET[s.tag] ?? SHEET.words, m = Math.min(w, h) * 0.07;
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    if (draw) {
      draw(g, w, h, a, b, c);
      const y = h - w * 0.34;
      g.fillStyle = a; g.fillRect(0, y, w, h - y); g.fillStyle = b; g.fillRect(m, y + m * 0.2, w - 2 * m, Math.max(1.5, w * 0.010));
      words(g, s.text, m, y + w * 0.125, w * 0.135, w - 2 * m, b, {weight: 900, space: 0.02});
      if (s.sub) words(g, s.sub, m, y + w * 0.245, w * 0.052, w - 2 * m, c, {weight: 800, space: 0.04});
    } else words(g, s.text, w / 2, h * 0.53, h * 0.50, w * 0.92, b, {weight: 900, align: 'center', space: 0.03});
    // The folds of a sheet that came in the post; then the light: the lamp is over it.
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(w * 0.5, 0, Math.max(1, w * 0.005), h); if (draw) g.fillRect(0, h * 0.5, w, Math.max(1, w * 0.005));
    g.save(); g.globalCompositeOperation = 'multiply';
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#c9ced4'); f.addColorStop(1, draw ? '#7d8084' : '#a5a9ad');
    g.fillStyle = f; g.fillRect(0, 0, w, h); g.restore();
  },
  'c-name'(g, w, h, s) {
    g.fillStyle = BLACK; g.fillRect(0, 0, w, h);
    const b = h * 0.62, x = h * 0.16, y = h * 0.13;
    g.fillStyle = YELLOW;
    if (s.tag || s.arrow) {
      cut(g, x, y, b, b, b * 0.2, [1, 0, 1, 0]); g.fill();
      if (s.arrow) arrow(g, x + b / 2, y + b / 2, b * 0.66, s.arrow, BLACK);
      else if (MARK[s.tag]) { g.save(); g.translate(x + b / 2, y + b / 2); MARK[s.tag](g, b * 0.78, BLACK, YELLOW); g.restore(); }
      else words(g, s.tag, x + b / 2, y + b * 0.54, b * 0.84, b * 0.8, BLACK, {weight: 900, align: 'center'});
    } else hatch(g, x, y, b * 0.72, b, YELLOW, b * 0.36);
    const tx = x + (s.tag || s.arrow ? b : b * 0.72) + h * 0.2;
    words(g, s.text, tx, h * 0.46, h * 0.54, w - tx - h * 0.2, WHITE, {space: 0.03});
    g.fillStyle = YELLOW; g.beginPath(); g.moveTo(x, h * 0.86); g.lineTo(w - h * 0.16, h * 0.86); g.lineTo(w - h * 0.23, h * 0.93); g.lineTo(x, h * 0.93); g.closePath(); g.fill();
  },
  'c-board'(g, w, h, s) {
    // The yellow plate, the black panel on it, a foot with small type.
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#e3a02a'); f.addColorStop(1, '#cf8616');
    g.fillStyle = f; g.fillRect(0, 0, w, h);
    const m = h * 0.055, ph = h * 0.62, pw = w - 2 * m;
    g.fillStyle = BLACK; cut(g, m, m, pw, ph, h * 0.10, [0, 1, 0, 1]); g.fill();
    let x = m + h * 0.08;
    if (s.tag) {
      const tw = words(g, s.tag, x + h * 0.02, m + ph * 0.52, ph * 0.86, h * 0.62, WHITE, {weight: 900});
      x += tw + h * 0.10; g.fillStyle = YELLOW; g.fillRect(x, m + ph * 0.16, h * 0.016, ph * 0.68); x += h * 0.08;
    }
    const right = w - m - h * 0.10 - (s.arrow ? h * 0.36 : 0);
    words(g, s.text, x, m + ph * (s.sub ? 0.36 : 0.5), h * 0.19, right - x, WHITE, {space: 0.02});
    if (s.sub) words(g, s.sub, x, m + ph * 0.68, h * 0.098, right - x, YELLOW, {weight: 700, space: 0.02});
    if (s.arrow) arrow(g, w - m - h * 0.24, m + ph * 0.5, h * 0.28, s.arrow, YELLOW);
    const y0 = m * 2 + ph, fh = h - y0 - m;
    if (s.note) words(g, s.note, m + h * 0.03, y0 + fh * 0.52, fh * 0.52, w * 0.62, BLACK, {weight: 800, space: 0.04});
    hatch(g, w * 0.74, y0, w * 0.26 - m, fh, BLACK, fh * 0.62);
  },
  'c-food'(g, w, h, s) {
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#160906'); f.addColorStop(1, '#4a1208');
    g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.save(); g.shadowColor = RED; g.shadowBlur = h * 0.16; g.strokeStyle = RED; g.lineWidth = h * 0.045; cut(g, h * 0.09, h * 0.09, w - h * 0.18, h * 0.82, h * 0.2); g.stroke(); g.stroke(); g.restore();
    bowl(g, h * 0.66, h * 0.50, h * 0.62, '#ffd9a4');
    words(g, s.text, h * 1.16, h * 0.53, h * 0.52, w - h * 1.5, '#fff0d6', {space: 0.03});
  },
  'c-menu'(g, w, h, s) {
    g.fillStyle = BLACK; g.fillRect(0, 0, w, h);
    const list = s.text.split(' · '), step = (w - h * 0.4) / list.length;
    list.forEach((t, i) => {
      const x = h * 0.3 + i * step, k = t.lastIndexOf(' ');
      const tw = words(g, t.slice(0, k), x, h * 0.52, h * 0.42, step * 0.62, WHITE, {weight: 700});
      words(g, t.slice(k + 1), x + tw + h * 0.18, h * 0.52, h * 0.5, step * 0.3, YELLOW, {weight: 800});
      if (i) { g.fillStyle = '#5b4a24'; g.fillRect(x - h * 0.2, h * 0.22, h * 0.03, h * 0.6); }
    });
  },
  'c-shop'(g, w, h, s) {
    const [ground, mark] = String(s.tag ?? 'black|gear').split('|'), [a, b] = SHOP[ground] ?? SHOP.black, draw = MARK[mark] ?? MARK.gear;
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    // The lamps behind the plate: lighter in the middle.
    const v = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.55); v.addColorStop(0, 'rgba(255,244,214,0.20)'); v.addColorStop(1, 'rgba(0,0,0,0.30)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    if (!s.text) {
      const m = Math.min(w, h);
      g.strokeStyle = b; g.lineWidth = m * 0.03; cut(g, m * 0.07, m * 0.07, w - m * 0.14, h - m * 0.14, m * 0.14, [1, 0, 1, 0]); g.stroke();
      g.save(); g.translate(w / 2, h / 2); draw(g, m * 0.66, b, a); g.restore();
      return;
    }
    // The picture on a plate of its own, then the name; small type under it.
    g.fillStyle = b; cut(g, h * 0.10, h * 0.10, h * 0.80, h * 0.80, h * 0.16, [1, 0, 1, 0]); g.fill();
    g.save(); g.translate(h * 0.5, h * 0.5); draw(g, h * 0.62, a, b); g.restore();
    const x = h * 1.08, max = w - x - h * 0.24;
    words(g, s.text, x, h * (s.sub ? 0.40 : 0.53), h * (s.sub ? 0.46 : 0.56), max, b, {weight: 900, space: 0.03});
    if (s.sub) words(g, s.sub, x, h * 0.78, h * 0.19, max, b, {weight: 700, space: 0.06});
  },
  'c-led'(g, w, h, s) {
    g.fillStyle = '#0a0705'; g.fillRect(0, 0, w, h);
    const lines = s.sub ? s.sub.split('|') : [], top = lines.length ? h * 0.46 : h, amber = '#ff8a2a';
    g.save(); g.shadowColor = '#ff5a10'; g.shadowBlur = h * 0.05;
    words(g, s.text, h * 0.10, top * 0.54, top * 0.78, (w - h * 0.2) * (s.note ? 0.62 : 1), amber, {weight: 900, space: 0.05});
    if (s.note) words(g, s.note, w - h * 0.10, top * 0.54, top * 0.60, w * 0.32, amber, {weight: 800, align: 'right'});
    lines.forEach((t, i) => {
      const y = top + (h - top) * (i + 0.45) / lines.length, z = (h - top) / lines.length * 0.66, [a, b] = t.split('~');
      words(g, a, h * 0.10, y, z, w * 0.68, amber, {weight: 700, space: 0.04});
      if (b) words(g, b, w - h * 0.10, y, z, w * 0.24, '#ffd08a', {weight: 700, align: 'right'});
    });
    g.restore();
    // The points of the board: a dark net over the words.
    const q = Math.max(4, Math.round(h / 58));
    g.fillStyle = 'rgba(8,5,3,0.62)';
    for (let x = 0; x < w; x += q) g.fillRect(x, 0, Math.max(1, q * 0.3), h);
    for (let y = 0; y < h; y += q) g.fillRect(0, y, w, Math.max(1, q * 0.3));
  },
  'c-way'(g, w, h, s) {
    // A milky lightbox in a yellow frame: the line in black with a bend before each stop, the stop one stands at in yellow.
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#fff3d6'); f.addColorStop(1, '#f2d9a6');
    g.fillStyle = YELLOW; g.fillRect(0, 0, w, h);
    const e = h * 0.07; g.fillStyle = f; cut(g, e, e, w - 2 * e, h - 2 * e, h * 0.16, [1, 0, 1, 0]); g.fill();
    g.fillStyle = BLACK; cut(g, e * 2, e * 2, h * 1.7, h - 4 * e, h * 0.12, [1, 0, 1, 0]); g.fill();
    g.save(); g.translate(h * 0.60, h * 0.5); MARK.train(g, h * 0.62, YELLOW, BLACK); g.restore();
    words(g, '1', h * 1.36, h * 0.53, h * 0.62, h * 0.5, WHITE, {weight: 900, align: 'center'});
    const all = s.sub.split('|'), x0 = h * 2.5, x1 = w - h * 1.0, y = h * 0.66, up = h * 0.17;
    const at = all.map((_, i) => x0 + (x1 - x0) * (i + 0.18) / (all.length - 0.42));
    g.strokeStyle = BLACK; g.lineWidth = h * 0.065; g.lineJoin = 'round'; g.beginPath(); g.moveTo(h * 1.95, y + up * 0.7);
    for (const x of at) { g.lineTo(x - h * 0.62, y + up * 0.7); g.lineTo(x - h * 0.36, y); g.lineTo(x + (x1 - x0) * 0.27, y); g.lineTo(x + (x1 - x0) * 0.27 + h * 0.2, y + up * 0.7); }
    g.lineTo(w - h * 0.62, y + up * 0.7); g.stroke();
    arrow(g, w - h * 0.50, y + up * 0.7, h * 0.30, '>', BLACK);
    all.forEach((t, i) => {
      const me = t === s.text;
      g.fillStyle = BLACK; g.beginPath(); g.arc(at[i], y, h * (me ? 0.165 : 0.12), 0, 7); g.fill();
      g.fillStyle = me ? '#ff9a1e' : '#fff3d6'; g.beginPath(); g.arc(at[i], y, h * (me ? 0.105 : 0.06), 0, 7); g.fill();
      words(g, t.toUpperCase(), at[i] - h * 0.12, h * 0.32, h * 0.24, (x1 - x0) * 0.42, BLACK, {weight: me ? 900 : 700, space: 0.03});
      if (me) words(g, 'ВЫ ЗДЕСЬ', at[i] + h * 0.30, y + h * 0.13, h * 0.13, h * 1.4, BLACK, {weight: 700, space: 0.06});
    });
  },
  'c-lines'(g, w, h, s) {
    // A yellow box of light over the whole wall: arrows at both sides, two framed pictures, a black foot with the way.
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#f0b43a'); f.addColorStop(0.5, '#e3a02a'); f.addColorStop(1, '#c97f14');
    g.fillStyle = f; g.fillRect(0, 0, w, h);
    const foot = h * 0.27, top = h - foot, way = s.arrow ?? '<', sgn = way === '<' ? -1 : 1;
    const chev = (x, y, z) => { g.fillStyle = BLACK; for (const d of [0, 1]) { const o = x + d * z * 0.52 * sgn; g.beginPath(); g.moveTo(o - sgn * z * 0.28, y - z * 0.5); g.lineTo(o - sgn * z * 0.02, y - z * 0.5); g.lineTo(o + sgn * z * 0.36, y); g.lineTo(o - sgn * z * 0.02, y + z * 0.5); g.lineTo(o - sgn * z * 0.28, y + z * 0.5); g.lineTo(o + sgn * z * 0.10, y); g.closePath(); g.fill(); } };
    const side = Math.min(w * 0.17, h * 0.6), z = Math.min(top * 0.52, side * 0.72);
    for (const x of [side * 0.5, w - side * 0.5]) chev(x - sgn * z * 0.30, top * 0.5, z);
    const box = (x0, x1, mark, t) => {
      g.strokeStyle = BLACK; g.lineWidth = h * 0.022; cut(g, x0, top * 0.12, x1 - x0, top * 0.76, h * 0.09, [1, 0, 1, 0]); g.stroke();
      const z = top * 0.54; g.save(); g.translate(x0 + z * 0.72, top * 0.5); MARK[mark](g, z, BLACK, '#e3a02a'); g.restore();
      const [a, b] = t.split('|');
      words(g, a, x0 + z * 1.38, top * (b ? 0.41 : 0.51), top * 0.26, x1 - x0 - z * 1.52, BLACK, {weight: 900, space: 0.02});
      if (b) words(g, b, x0 + z * 1.38, top * 0.67, top * 0.15, x1 - x0 - z * 1.52, BLACK, {weight: 800, space: 0.02});
    };
    const [a, b] = String(s.sub ?? 'СУДА|ПЛОЩАДКИ 1-9;ГРУЗ|АНГАРЫ А1 А2').split(';'), m = w * 0.5;
    box(side + h * 0.02, m - h * 0.03, 'ship', a); box(m + h * 0.03, w - side - h * 0.02, 'freight', b);
    g.fillStyle = BLACK; g.fillRect(0, top, w, foot);
    arrow(g, way === '<' ? foot * 0.62 : w - foot * 0.62, top + foot * 0.52, foot * 0.62, way, YELLOW);
    words(g, s.text, way === '<' ? foot * 1.15 : foot * 0.3, top + foot * 0.54, foot * 0.62, w * 0.5, WHITE, {space: 0.03});
    if (s.note) words(g, s.note, way === '<' ? w - foot * 1.5 : w - foot * 1.3, top + foot * 0.54, foot * 0.46, w * 0.22, YELLOW, {weight: 700, align: 'right'});
    hatch(g, way === '<' ? w - foot * 1.2 : 0, top + foot * 0.18, foot * 0.95, foot * 0.66, YELLOW, foot * 0.44);
  },
  'c-dep'(g, w, h, s) {
    // A yellow head with the word and the hall, then the rows: the hour, the place, the pad in a frame, the state in its colour.
    g.fillStyle = BLACK; g.fillRect(0, 0, w, h);
    const head = h * 0.23, m = h * 0.07, rows = String(s.sub ?? '').split('|'), z = (h - head - m * 0.6) / (rows.length + 0.55);
    g.fillStyle = YELLOW; g.fillRect(0, 0, w, head);
    g.fillStyle = BLACK; cut(g, m * 0.6, head * 0.14, head * 0.86, head * 0.72, head * 0.16, [1, 0, 1, 0]); g.fill();
    g.save(); g.translate(m * 0.6 + head * 0.43, head * 0.5); g.rotate(Math.PI / 4); MARK.ship(g, head * 0.56, YELLOW, BLACK); g.restore();
    words(g, s.text, m * 0.6 + head * 1.12, head * 0.54, head * 0.66, w * 0.5, BLACK, {weight: 900, space: 0.05});
    words(g, 'ТЕРМИНАЛ 1', w - m, head * 0.54, head * 0.44, w * 0.3, BLACK, {weight: 800, align: 'right', space: 0.05});
    const X = [m, w * 0.20, w * 0.56, w * 0.67];
    ['ВРЕМЯ', 'КУДА', 'ПЛ.', 'СОСТОЯНИЕ'].forEach((t, i) => words(g, t, X[i], head + z * 0.32, z * 0.24, w * 0.24, DIM, {weight: 700, space: 0.08}));
    rows.forEach((t, i) => {
      const [hour, place, pad, state] = t.split('~'), y = head + z * (i + 1.02), c = i === 0 ? '#ffb347' : i === 1 ? '#9fe3e0' : WHITE;
      if (i % 2 === 0) { g.fillStyle = 'rgba(221,154,34,0.10)'; g.fillRect(m * 0.5, y - z * 0.45, w - m, z * 0.9); }
      words(g, hour, X[0], y, z * 0.60, w * 0.17, YELLOW, {weight: 800});
      words(g, place, X[1], y, z * 0.60, w * 0.34, WHITE, {weight: 800, space: 0.02});
      g.strokeStyle = YELLOW; g.lineWidth = z * 0.045; cut(g, X[2], y - z * 0.33, z * 0.66, z * 0.66, z * 0.14, [1, 0, 1, 0]); g.stroke();
      words(g, pad, X[2] + z * 0.33, y + z * 0.02, z * 0.46, z * 0.6, YELLOW, {weight: 900, align: 'center'});
      words(g, state, X[3], y, z * 0.46, w * 0.31, c, {weight: 700, space: 0.03});
    });
  },
  'c-jobs'(g, w, h, s) {
    g.fillStyle = BLACK; g.fillRect(0, 0, w, h);
    const head = h * 0.36, m = h * 0.09, rows = String(s.sub ?? '').split('|'), z = (h - head - m * 0.5) / rows.length;
    g.fillStyle = YELLOW; cut(g, 0, 0, w, head, head * 0.34, [0, 0, 1, 0]); g.fill();
    words(g, s.text, m, head * 0.54, head * 0.58, w * 0.76, BLACK, {weight: 900, space: 0.03});
    hatch(g, w * 0.82, head * 0.24, w * 0.12, head * 0.52, BLACK, head * 0.34);
    rows.forEach((t, i) => {
      const [a, b] = t.split('~'), y = head + z * (i + 0.56);
      g.fillStyle = YELLOW; g.fillRect(m, y - z * 0.24, z * 0.12, z * 0.48);
      words(g, a, m + z * 0.34, y, z * 0.50, w * 0.56, WHITE, {weight: 800, space: 0.02});
      if (b) words(g, b, w - m, y, z * 0.40, w * 0.32, YELLOW, {weight: 700, align: 'right', space: 0.02});
      if (i) { g.fillStyle = '#4a3c1f'; g.fillRect(m, y - z * 0.54, w - 2 * m, Math.max(1, h * 0.006)); }
    });
  },
  'c-news'(g, w, h, s) {
    // The ring of the main station over the rim of a planet; the words of the hour on a dark band.
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0a1626'); f.addColorStop(1, '#1d466b');
    g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6e8ff';
    for (let i = 0; i < 70; i++) { g.globalAlpha = 0.25 + 0.6 * ((i * 0.37) % 1); g.fillRect(((i * 0.61803) % 1) * w, ((i * 0.7549) % 1) * h * 0.7, h * 0.006, h * 0.006); }
    g.globalAlpha = 1;
    const p = g.createRadialGradient(w * 0.20, h * 1.30, h * 0.5, w * 0.20, h * 1.30, h * 0.95); p.addColorStop(0, '#0f3a57'); p.addColorStop(0.9, '#4f9cc4'); p.addColorStop(1, '#bfe6f5');
    g.fillStyle = p; g.beginPath(); g.arc(w * 0.20, h * 1.30, h * 0.95, 0, 7); g.fill();
    g.save(); g.translate(w * 0.62, h * 0.36); g.rotate(-0.22);
    g.strokeStyle = '#5b6d7e'; g.lineWidth = h * 0.016; for (const a of [0.5, 2.1, 3.7, 5.3]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w * 0.24, Math.sin(a) * h * 0.13); g.stroke(); }
    g.strokeStyle = '#33424f'; g.lineWidth = h * 0.085; g.beginPath(); g.ellipse(0, 0, w * 0.25, h * 0.145, 0, 0, 7); g.stroke();
    g.strokeStyle = '#dbe6ef'; g.lineWidth = h * 0.050; g.beginPath(); g.ellipse(0, -h * 0.008, w * 0.25, h * 0.145, 0, 0, 7); g.stroke();
    g.fillStyle = '#ffcf7a'; for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; if (i % 5) g.fillRect(Math.cos(a) * w * 0.25 - h * 0.005, Math.sin(a) * h * 0.145 - h * 0.008, h * 0.010, h * 0.010); }
    g.fillStyle = '#c3d2de'; g.beginPath(); g.ellipse(0, 0, w * 0.045, h * 0.05, 0, 0, 7); g.fill(); g.restore();
    const y = h * 0.70;
    g.fillStyle = 'rgba(8,10,14,0.88)'; g.fillRect(0, y, w, h - y);
    g.fillStyle = YELLOW; cut(g, w * 0.03, y - h * 0.075, w * 0.23, h * 0.13, h * 0.03, [1, 0, 1, 0]); g.fill();
    words(g, 'НОВОСТИ', w * 0.05, y - h * 0.006, h * 0.082, w * 0.19, BLACK, {weight: 900, space: 0.05});
    words(g, s.text, w * 0.03, y + h * 0.13, h * 0.115, w * 0.94, WHITE, {weight: 900, space: 0.02});
    if (s.sub) words(g, s.sub, w * 0.03, y + h * 0.235, h * 0.052, w * 0.94, '#9fd4ee', {weight: 700, space: 0.03});
  },
  'c-poster'(g, w, h, s) {
    const name = s.tag in PICTURE ? s.tag : 'crane', [a, b] = GROUND[name];
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, a); f.addColorStop(1, b);
    g.fillStyle = f; g.fillRect(0, 0, w, h);
    // A tall poster has its picture over the words, a wide one behind them.
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    if (h > w * 1.15) { g.translate(0, h * 0.08); PICTURE[name](g, w, Math.min(h * 0.72, w * 1.05)); } else PICTURE[name](g, w, h);
    g.restore();
    // A lamp behind the sheet: brighter in the middle, darker at the rim; a thin frame, a line of small type.
    const v = g.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.hypot(w, h) * 0.56); v.addColorStop(0, 'rgba(255,236,190,0.16)'); v.addColorStop(0.55, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(20,12,6,0.55)'; g.lineWidth = Math.max(1.5, Math.min(w, h) * 0.008); const q = Math.min(w, h) * 0.035; cut(g, q, q, w - 2 * q, h - 2 * q, q * 2.2, [1, 0, 0, 1]); g.stroke();
    words(g, 'КАСКАД · ГОРОДСКАЯ СЛУЖБА', q * 3.2, q * 2.6, Math.min(w, h) * 0.034, w * 0.7, 'rgba(20,12,6,0.8)', {weight: 700, space: 0.08});
    const fh = Math.min(h * 0.30, w * 0.36), y = h - fh;
    g.fillStyle = BLACK; cut(g, 0, y, w, fh + 4, fh * 0.28, [0, 1, 0, 0]); g.fill();
    const m = Math.min(w, h) * 0.07;
    words(g, s.text, m, y + fh * (s.sub ? 0.38 : 0.52), fh * 0.46, w - 2.4 * m, WHITE, {space: 0.03});
    if (s.sub) words(g, s.sub, m, y + fh * 0.76, fh * 0.19, w - 2.4 * m, YELLOW, {weight: 700, space: 0.05});
  },
};

/** Paint a board of this family into w x h pixels at the canvas's origin; false: it is not one of ours. */
export function paintCity(g, w, h, s) {
  const paint = PAINT[s.style];
  if (!paint) return false;
  paint(g, w, h, s);
  return true;
}
