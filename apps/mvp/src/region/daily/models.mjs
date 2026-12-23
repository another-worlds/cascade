// The everyday things of the places as drawn objects: what stands still is
// merged into one mesh a place, what moves (a rocker, a door, a drawer, a lid)
// is a piece of its own. Everything is laid out in the frame of a fixture:
// the origin at its foot (the point of the wall on the floor, or of the table
// under it), +x to the right of who stands before it, +y up, +z to him.
// Sizes are the generator's (tools/region/daily.mjs, FIX).
import * as THREE from 'three';
import {Kit, bbox, cyl, lathe, ring, tube, solidMaterial, P} from '../things.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const PI = Math.PI;

// ---------- the atlas: 2048 px, counted in 1024 ----------

/** [x, y, w, h] of a picture. The corner is white: whatever has no picture. */
export const CELL = {
  tea: [16, 0, 208, 92], fire: [232, 0, 176, 224], cross: [416, 0, 232, 128], scale: [656, 0, 320, 64], grille: [656, 72, 176, 128],
  save: [16, 100, 208, 64], hot: [16, 172, 208, 52], magnets: [16, 232, 176, 224], dial: [200, 232, 96, 96], drawer1: [304, 232, 176, 44], drawer2: [304, 284, 176, 44], drawer3: [304, 336, 176, 44],
  lamp: [200, 336, 72, 72], cold: [488, 232, 176, 64], pip1: [16, 470, 60, 60], pip2: [84, 470, 60, 60], pip3: [152, 470, 60, 60], pip4: [220, 470, 60, 60], pip5: [288, 470, 60, 60], pip6: [356, 470, 60, 60],
  hand: [16, 540, 150, 210], order: [174, 540, 150, 210], child: [332, 540, 150, 210], tablet: [490, 540, 210, 150], felt: [708, 540, 220, 160], soap: [488, 304, 90, 60], towel: [840, 72, 120, 160], tile: [672, 240, 160, 160], card: [488, 372, 176, 80],
};

function paint(g) {
  const t = (s, x, y, px, col, w = 700, al = 'left', max = 1e9) => { g.font = `${w} ${px}px ${FONT}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
  const cell = (id, bg, fn) => { const [x, y, w, h] = CELL[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, w, h); fn?.(w, h); g.restore(); };
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1024, 1024);
  cell('tea', '#22282d', (w) => { t('ЧАЙ', 16, 36, 46, '#f3efe4', 800); t('кружку верните', w - 14, 74, 21, '#e8a35a', 600, 'right'); });
  cell('hot', '#f3efe4', (w, h) => { t('ГОРЯЧО', w / 2, h / 2, 32, '#b3261e', 800, 'center'); });
  cell('save', '#eef3f5', (w) => { t('Вода общая', w / 2, 22, 27, '#1c4f80', 800, 'center'); t('закрой за собой', w / 2, 47, 21, '#46606f', 600, 'center'); });
  cell('fire', '#c2281a', (w, h) => {
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, 22);
    g.bezierCurveTo(w / 2 + 50, 66, w / 2 + 52, 92, w / 2 + 34, 126); g.bezierCurveTo(w / 2 + 22, 146, w / 2 - 22, 146, w / 2 - 36, 124); g.bezierCurveTo(w / 2 - 50, 98, w / 2 - 34, 84, w / 2 - 22, 66); g.bezierCurveTo(w / 2 - 16, 84, w / 2 - 4, 84, w / 2 - 6, 60); g.bezierCurveTo(w / 2 - 8, 44, w / 2 - 2, 32, w / 2, 22); g.fill();
    g.fillStyle = '#c2281a'; g.beginPath(); g.ellipse(w / 2 + 2, 120, 13, 17, 0, 0, 7); g.fill();
    t('ОГОНЬ', w / 2, 176, 37, '#fff', 800, 'center'); t('целить под корпус', w / 2, 206, 18, '#ffe2dc', 600, 'center');
  });
  cell('cross', '#ffffff', (w, h) => { g.fillStyle = '#2f9a58'; g.fillRect(18, 48, 72, 26); g.fillRect(41, 25, 26, 72); t('АПТЕЧКА', 104, 48, 25, '#1d3a29', 800); t('кому худо', 104, 80, 21, '#46606f', 600); void h; });
  cell('scale', '#1a1408', (w, h) => { g.fillStyle = '#ffd99a'; for (let i = 0; i <= 40; i++) g.fillRect(10 + i * 7.5, h - (i % 5 ? 16 : 26), 2, i % 5 ? 8 : 18); for (let i = 0; i < 8; i++) t(String(88 + i * 3), 14 + i * 38, 20, 21, '#ffd99a', 700, 'center'); });
  cell('grille', '#3b3f42', (w, h) => { g.fillStyle = '#101214'; for (let y = 0; y < 11; y++) for (let x = 0; x < 15; x++) { g.beginPath(); g.arc(12 + x * 10.9 + (y % 2) * 5, 11 + y * 10.8, 3.3, 0, 7); g.fill(); } void w; void h; });
  cell('magnets', '#e3e7e8', (w, h) => {
    g.fillStyle = '#fff'; g.fillRect(22, 26, 86, 110); t('Не ешь', 65, 52, 22, '#23303a', 800, 'center'); t('чужое!', 65, 76, 22, '#23303a', 800, 'center'); g.strokeStyle = '#9aa7b0'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(34, 98 + i * 11); g.lineTo(96, 98 + i * 11); g.stroke(); }
    g.fillStyle = '#e8752a'; g.beginPath(); g.arc(65, 28, 9, 0, 7); g.fill(); g.fillStyle = '#2f7fc4'; g.fillRect(124, 60, 34, 24); g.fillStyle = '#f2c230'; g.beginPath(); g.arc(140, 130, 13, 0, 7); g.fill();
    g.fillStyle = '#cfe3ee'; g.save(); g.translate(96, 176); g.rotate(0.08); g.fillRect(-48, -26, 96, 52); t('чай — 6', 0, 0, 22, '#33485a', 700, 'center'); g.restore(); void w; void h;
  });
  cell('dial', '#d7dcdf', (w, h) => { g.strokeStyle = '#2b3036'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { const a = PI * 0.8 + i / 8 * PI * 1.4; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 34, h / 2 + Math.sin(a) * 34); g.lineTo(w / 2 + Math.cos(a) * 44, h / 2 + Math.sin(a) * 44); g.stroke(); } });
  [['drawer1', 'разное'], ['drawer2', 'бумаги'], ['drawer3', 'ветошь']].forEach(([id, s]) => cell(id, '#f0ead8', (w, h) => { g.strokeStyle = '#8c8068'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); t(s, w / 2, h / 2 + 1, 27, '#3a352a', 700, 'center'); }));
  cell('lamp', '#e9ecee', (w, h) => { g.strokeStyle = '#4b535c'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, 30, 16, PI * 0.75, PI * 2.25); g.lineTo(w / 2 + 7, 54); g.lineTo(w / 2 - 7, 54); g.closePath(); g.stroke(); g.fillStyle = '#4b535c'; g.fillRect(w / 2 - 7, 58, 14, 5); void h; });
  cell('cold', '#dfe5e8', (w, h) => { t('холод', w / 2, h / 2, 34, '#2f7fc4', 800, 'center'); });
  const pips = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]};
  for (let n = 1; n <= 6; n++) cell(`pip${n}`, '#ffffff', (w, h) => { g.fillStyle = '#0d0f11'; for (const [x, y] of pips[n]) { g.beginPath(); g.arc(w / 2 + x * 15, h / 2 + y * 15, n === 1 ? 9 : 6.4, 0, 7); g.fill(); } });
  const scrawl = (x, y, w, rows, dy, col, lw = 2.2) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; for (let i = 0; i < rows; i++) { let u = x; const end = x + w * (i === rows - 1 ? 0.55 : 0.86 + 0.14 * Math.sin(i * 7.7)); g.beginPath(); g.moveTo(u, y + i * dy); while (u < end) { u += 5; g.lineTo(u, y + i * dy + 3.4 * Math.sin(u * 1.9 + i) * Math.sin(u * 0.63 + i * 2)); } g.stroke(); } };
  cell('hand', '#f3ecd4', (w) => { t('Записка', 16, 26, 22, '#26324f', 700); scrawl(16, 56, w - 32, 8, 17, '#33426b'); });
  cell('order', '#f6f6f2', (w, h) => { g.fillStyle = '#23292e'; g.fillRect(0, 0, w, 9); t('ОБЪЯВЛЕНИЕ', 16, 30, 17, '#23292e', 800); g.fillStyle = '#5a646c'; for (let i = 0; i < 8; i++) g.fillRect(16, 52 + i * 15, (w - 32) * (i % 3 === 2 ? 0.6 : 0.95), 5); g.strokeStyle = '#2f5fa8'; g.lineWidth = 3; g.globalAlpha = 0.75; g.beginPath(); g.arc(w - 40, h - 34, 20, 0, 7); g.stroke(); g.globalAlpha = 1; });
  cell('child', '#fbf7ea', (w, h) => { g.fillStyle = '#58a84e'; g.fillRect(w / 2 - 3, 60, 6, 60); g.fillStyle = '#e0503a'; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 16, 48 + Math.sin(a) * 16, 10, 0, 7); g.fill(); } g.fillStyle = '#f2c230'; g.beginPath(); g.arc(w / 2, 48, 9, 0, 7); g.fill(); g.fillStyle = '#a5663a'; g.fillRect(w / 2 - 22, 118, 44, 26); scrawl(16, 164, w - 32, 3, 16, '#3c7ad1', 3); void h; });
  cell('tablet', '#0c161b', (w) => { t('ЗАПИСЬ', 14, 22, 19, '#7fe0ff', 800); g.fillStyle = '#5f97a8'; for (let i = 0; i < 6; i++) g.fillRect(14, 44 + i * 16, (w - 28) * (i % 3 === 1 ? 0.62 : 0.94), 5); });
  cell('felt', '#1f5a40', (w, h) => { g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 900; i++) g.fillRect((i * 73.7) % w, (i * 41.3) % h, 1.4, 1.4); g.strokeStyle = 'rgba(255,240,200,0.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, 12); g.lineTo(w / 2, h - 12); g.stroke(); });
  cell('towel', '#c9d6dc', (w, h) => { g.fillStyle = '#3f7fa8'; g.fillRect(0, 16, w, 9); g.fillRect(0, 30, w, 4); g.fillRect(0, h - 28, w, 9); });
  cell('soap', '#dfe9df', (w, h) => { t('МЫЛО', w / 2, h / 2, 24, '#8fa691', 800, 'center'); });
  cell('tile', '#dfe6e6', (w, h) => { g.strokeStyle = '#a4afb0'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } });
  cell('card', '#f0ead8', (w) => { t('Плита', w / 2, 24, 27, '#3a352a', 800, 'center'); t('жди писка', w / 2, 56, 22, '#6b5f48', 600, 'center'); });
}

let atlas = null, mat = null;
export function theAtlas() {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.scale(2, 2); paint(g);
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 8; atlas.flipY = true;
  return atlas;
}
/** The one material of all everyday things. */
export const material = () => (mat ??= solidMaterial({map: theAtlas(), key: 'daily'}));

// ---------- paints ----------

const E = {
  white: {c: 0xdfe3e4, r: 0.42}, body: {c: 0xc9cfd2, r: 0.46, m: 0.04}, edge: {c: 0x8a949b, r: 0.45, m: 0.3}, in: {c: 0xeef2f3, r: 0.5}, dark: {c: 0x2a2f34, r: 0.55, m: 0.1}, black: {c: 0x121517, r: 0.6},
  steel: {c: 0xaab3b9, r: 0.28, m: 0.85}, chrome: {c: 0xd3dade, r: 0.14, m: 0.95}, wood: {c: 0x8a5f3a, r: 0.6}, wood2: {c: 0x6f4a2c, r: 0.62}, red: {c: 0xb8281b, r: 0.35, m: 0.1}, cloth: {c: 0xc9d6dc, r: 0.95},
  soil: {c: 0x3a2a1e, r: 0.98}, pot: {c: 0xa8573a, r: 0.75}, leaf: {c: 0x4f8f45, r: 0.7}, leaf2: {c: 0x3f7a3b, r: 0.72}, bloom: {c: 0xd6455a, r: 0.6}, bloom2: {c: 0xe8788a, r: 0.6}, rock: {c: 0x77736c, r: 0.96}, felt: {c: 0xffffff, r: 0.95},
  glow: {c: 0xfff0d6, r: 0.4, g: 1.9}, on: {c: 0x59d987, r: 0.4, g: 1.1}, amber: {c: 0xffa23a, r: 0.4, g: 2.6},
};
const PIC = {c: 0xffffff, r: 0.55};

// ---------- what stands still ----------

/** A tap with a bent neck: from (0, y0, z0) up and out to a nozzle at (0, yn, zn). */
function spout(k, y0, z0, yn, zn, r = 0.011) {
  const top = Math.max(y0, yn) + 0.075;
  k.add(tube([[0, y0, z0], [0, top - 0.03, z0], [0, top, z0 + (zn - z0) * 0.35], [0, top - 0.012, z0 + (zn - z0) * 0.8], [0, yn, zn]], r, 26, 12), E.chrome);
  k.add(ring(r * 0.72, r * 1.25, 0.012, 0.002, 18), E.steel, {p: [0, yn - 0.006, zn]});
  k.add(cyl(r * 2.1, 0.016, 0.004, 20), E.steel, {p: [0, y0 - 0.008, z0]});
}
/** An open box of five boards; the front looks to +z. */
function shell(k, w, y0, y1, d, t, out, inn) {
  const h = y1 - y0;
  k.add(bbox(w, h, t, 0.004), out, {p: [0, y0 + h / 2, t / 2]});
  for (const s of [-1, 1]) k.add(bbox(t, h, d, 0.008), out, {p: [s * (w - t) / 2, y0 + h / 2, d / 2]});
  for (const y of [y0 + t / 2, y1 - t / 2]) k.add(bbox(w, t, d, 0.008), out, {p: [0, y, d / 2]});
  k.add(bbox(w - 2 * t, h - 2 * t, 0.004, 0.001), inn, {p: [0, y0 + h / 2, t + 0.003]});
}

/** Where the water comes out, by the kind of fixture and whether it stands on a table. */
export const NOZZLE = {sink: [0, 1.14, 0.235], shower: [0, 2.08, 0.42], tea: [0, 1.085, 0.335], teaTop: [0, 0.205, 0.045]};
/** Where the cup stands under the urn. */
export const GRATE = {tea: [0, 0.922, 0.335], teaTop: [0, 0.022, 0.045]};
/** The cups' rack: the six places of a cup's foot. */
export const RACK = {
  tea: Array.from({length: 6}, (_, i) => [-0.29 + i * 0.116, 1.392, 0.115]),
  teaTop: Array.from({length: 6}, (_, i) => [0.20 + (i % 2) * 0.105, 0.012 + (i >> 1) * 0.096, -0.075 + (i % 2) * 0.012]),
};
/** The two plates of a stove (the top of the plate). */
export const PLATES = {stove: [[-0.17, 0.925, 0.30], [0.17, 0.925, 0.30]], stoveTop: [[-0.145, 0.062, 0], [0.145, 0.062, 0]]};
/** What holds things: the trays inside, their middle and size; the leaf that opens it. */
export const HOLDS = {
  fridge: {trays: [[0, 1.105, 0.30, 0.55, 0.44], [0, 0.735, 0.30, 0.55, 0.44], [0, 0.365, 0.30, 0.55, 0.44]], hinge: [-0.325, 0, 0.590], max: 1.78, handle: [0.60, 1.10, 0.052], turn: 'y', name: 'Холодильник', w: 0.65},
  medkit: {trays: [[0, 1.462, 0.072, 0.37, 0.085], [0, 1.292, 0.072, 0.37, 0.085]], hinge: [-0.215, 0, 0.146], max: 1.9, handle: [0.385, 1.46, 0.026], turn: 'y', name: 'Аптечка на стене', w: 0.43},
  chest: {trays: [[0, 0.585, 0.165, 0.68, 0.24]], hinge: [0, 0, 0], max: 0.335, handle: [0, 0.672, 0.475], turn: 'z', name: 'Комод', w: 0.8},
  stone: {trays: [[0, 0.004, 0, 0.44, 0.34]], hinge: [0, 0.0, -0.24], max: 1.32, handle: [0, 0.115, 0.46], turn: 'x', name: 'Плоский камень', w: 0.6},
};
/** The hook of the extinguisher: its foot. */
export const HOOK = [0, 0.66, 0.105];

export const STILL = {
  switch(k) {
    k.add(bbox(0.088, 0.128, 0.011, 0.005), E.white, {p: [0, 1.23, 0.0055]}); k.add(bbox(0.056, 0.082, 0.004, 0.0015), E.dark, {p: [0, 1.222, 0.0122]});
    k.label(CELL.lamp, 0.018, 0.018, {p: [0, 1.280, 0.0113]}, PIC);
  },
  sink(k) {
    // A steel basin on a bracket, a tap over it, a mirror with a lamp, a towel, soap.
    k.add(bbox(0.60, 0.030, 0.440, 0.012), E.steel, {p: [0, 0.905, 0.232]});
    k.add(bbox(0.50, 0.012, 0.330, 0.006), E.dark, {p: [0, 0.9205, 0.250]});
    k.add(lathe([[0, 0.0], [0.05, 0.002], [0.16, 0.03], [0.205, 0.10], [0.212, 0.132]], 36), {...E.steel, r: 0.3}, {p: [0, 0.795, 0.250], s: [1.16, 1, 0.76]});
    k.add(lathe([[0.212, 0.1318], [0.202, 0.1318], [0.196, 0.10], [0.15, 0.036], [0.05, 0.012], [0, 0.010]], 36), {c: 0xc8d0d4, r: 0.22, m: 0.8}, {p: [0, 0.7965, 0.250], s: [1.16, 1, 0.76]});
    k.add(ring(0.204, 0.216, 0.006, 0.002, 36), E.chrome, {p: [0, 0.925, 0.250], s: [1.16, 1, 0.76]});
    k.add(cyl(0.018, 0.004, 0.001, 18), E.black, {p: [0, 0.8075, 0.250]});
    k.add(tube([[0, 0.79, 0.25], [0, 0.66, 0.25], [0, 0.60, 0.22], [0, 0.635, 0.16], [0, 0.62, 0.07], [0, 0.62, 0.0]], 0.019, 30, 12), E.steel);
    for (const s of [-1, 1]) k.add(bbox(0.022, 0.18, 0.30, 0.005), E.edge, {p: [s * 0.24, 0.80, 0.155], r: [0.32, 0, 0]});
    k.add(bbox(0.62, 0.22, 0.012, 0.004), E.in, {p: [0, 1.02, 0.006]});
    spout(k, 0.930, 0.070, ...NOZZLE.sink.slice(1));
    k.label(CELL.save, 0.125, 0.0385, {p: [-0.205, 1.075, 0.0128]}, PIC);
    k.add(bbox(0.082, 0.024, 0.052, 0.010), {c: 0xdfe9df, r: 0.35}, {p: [0.215, 0.940, 0.115]}); k.add(bbox(0.10, 0.008, 0.07, 0.003), E.steel, {p: [0.215, 0.924, 0.115]});
    // The mirror: polished steel in a frame, a lamp along its top.
    k.add(bbox(0.46, 0.60, 0.018, 0.006), E.edge, {p: [0, 1.52, 0.009]}); k.add(bbox(0.43, 0.57, 0.004, 0.0015), {c: 0xe6edf0, r: 0.07, m: 1}, {p: [0, 1.52, 0.0195]});
    k.add(bbox(0.40, 0.030, 0.045, 0.010), E.white, {p: [0, 1.855, 0.028]}); k.add(bbox(0.36, 0.010, 0.030, 0.004), E.glow, {p: [0, 1.838, 0.030]});
    // A towel on a rail beside it.
    k.add(cyl(0.006, 0.13, 0.001, 10), E.chrome, {p: [0.315, 1.30, 0.03], r: [0, 0, PI / 2]}); k.add(bbox(0.112, 0.40, 0.016, 0.006), E.cloth, {p: [0.315, 1.108, 0.032]}); k.label(CELL.towel, 0.108, 0.38, {p: [0.315, 1.104, 0.0405]}, PIC);
  },
  shower(k) {
    // Tiles, a pipe with a head, a knob, a grate for the feet.
    for (let y = 0; y < 5; y++) for (let x = 0; x < 2; x++) k.label(CELL.tile, 0.48, 0.44, {p: [-0.24 + x * 0.48, 0.23 + y * 0.44, 0.0062]}, {c: 0xffffff, r: 0.28});
    k.add(bbox(0.98, 2.24, 0.006, 0.002), E.edge, {p: [0, 1.13, 0.002]});
    k.add(tube([[0, 1.18, 0.045], [0, 1.9, 0.045], [0, 2.17, 0.06], [0, 2.20, 0.16], [0, 2.17, 0.32], [0, 2.13, 0.42]], 0.0125, 40, 12), E.chrome);
    k.add(lathe([[0.016, 0.045], [0.022, 0.036], [0.085, 0.014], [0.092, 0.006], [0.092, 0], [0, 0]], 30), E.chrome, {p: [0, 2.085, 0.42]});
    k.add(cyl(0.080, 0.003, 0.001, 30), E.dark, {p: [0, 2.0825, 0.42]});
    for (const y of [1.24, 1.86]) k.add(bbox(0.05, 0.022, 0.05, 0.006), E.steel, {p: [0, y, 0.022]});
    k.add(cyl(0.050, 0.022, 0.006, 26), E.steel, {p: [0, 1.12, 0.006], r: [PI / 2, 0, 0]});
    k.label(CELL.save, 0.16, 0.049, {p: [0.24, 1.40, 0.0075]}, PIC);
    k.add(bbox(0.22, 0.012, 0.10, 0.004), E.steel, {p: [-0.28, 1.12, 0.055]}); k.add(bbox(0.082, 0.026, 0.05, 0.010), {c: 0xdfe9df, r: 0.35}, {p: [-0.31, 1.139, 0.055]});
    k.add(bbox(0.92, 0.012, 0.92, 0.004), E.edge, {p: [0, 0.006, 0.50]});
    for (let i = 0; i < 15; i++) k.add(bbox(0.84, 0.006, 0.030, 0.002), {c: 0x59636b, r: 0.5, m: 0.4}, {p: [0, 0.0125, 0.10 + i * 0.057]});
  },
  tea(k, o) {
    const top = o.on === 'top';
    if (!top) {
      // A narrow counter with a shelf of cups over it.
      k.add(bbox(0.80, 0.030, 0.460, 0.008), E.wood, {p: [0, 0.885, 0.230]});
      k.add(bbox(0.76, 0.78, 0.400, 0.010), E.body, {p: [0, 0.480, 0.205]}); k.add(bbox(0.72, 0.09, 0.340, 0.004), E.black, {p: [0, 0.045, 0.190]});
      for (const s of [-1, 1]) { k.add(bbox(0.355, 0.70, 0.014, 0.005), E.white, {p: [s * 0.186, 0.490, 0.410]}); k.add(bbox(0.014, 0.12, 0.018, 0.005), E.steel, {p: [s * 0.030, 0.70, 0.424]}); }
      k.add(bbox(0.80, 0.40, 0.012, 0.004), E.in, {p: [0, 1.10, 0.006]});
      k.add(bbox(0.78, 0.018, 0.200, 0.005), E.wood, {p: [0, 1.380, 0.105]}); for (const s of [-1, 1]) k.add(bbox(0.020, 0.090, 0.180, 0.004), E.steel, {p: [s * 0.34, 1.33, 0.095]});
      k.add(bbox(0.78, 0.010, 0.010, 0.003), E.steel, {p: [0, 1.420, 0.200]}); for (const s of [-1, 0, 1]) k.add(bbox(0.010, 0.045, 0.010, 0.003), E.steel, {p: [s * 0.385, 1.402, 0.200]});
      k.label(CELL.tea, 0.205, 0.0907, {p: [-0.285, 1.105, 0.0128]}, PIC);
    } else {
      // On a table: the urn on a tray, the cups in a wire rack beside it.
      k.add(bbox(0.250, 0.012, 0.270, 0.004), E.dark, {p: [0, 0.006, -0.020]});
      k.add(bbox(0.235, 0.010, 0.115, 0.004), E.steel, {p: [0.252, 0.005, -0.068]});
      for (const x of [0.140, 0.365]) for (const z of [-0.122, -0.015]) k.add(cyl(0.0035, 0.31, 0.001, 8), E.steel, {p: [x, 0.005, z]});
      for (const y of [0.106, 0.202]) for (const z of [-0.122, -0.068, -0.015]) k.add(cyl(0.0028, 0.225, 0.0008, 8), E.steel, {p: [0.365, y, z], r: [0, 0, PI / 2]});
    }
    // The urn itself: a steel body on a base, a lid, a sight glass, a tap over a drip tray.
    const y0 = top ? 0.012 : 0.900, z0 = top ? -0.095 : 0.195, r = top ? 0.095 : 0.118, h = top ? 0.30 : 0.36, u = {p: [0, y0, z0]};
    k.add(lathe([[0, 0], [r * 1.02, 0], [r * 1.02, 0.028], [r * 0.95, 0.034]], 36), E.dark, u);
    k.add(lathe([[r * 0.95, 0.034], [r, 0.040], [r, h - 0.02], [r * 0.985, h - 0.008], [r * 0.9, h]], 36), E.steel, u);
    k.add(lathe([[r * 1.01, 0], [r * 1.03, 0.004], [r * 1.01, 0.014], [r * 0.72, 0.034], [r * 0.2, 0.044], [0, 0.045]], 36), {...E.steel, r: 0.36}, {p: [0, y0 + h - 0.004, z0]});
    k.add(lathe([[0, 0], [0.012, 0], [0.010, 0.012], [0.019, 0.020], [0.019, 0.030], [0.010, 0.036], [0, 0.037]], 18), P.graph, {p: [0, y0 + h + 0.038, z0]});
    for (const s of [-1, 1]) k.add(tube([[s * r * 0.98, y0 + h * 0.80, z0], [s * (r + 0.035), y0 + h * 0.80, z0], [s * (r + 0.035), y0 + h * 0.62, z0], [s * r * 0.98, y0 + h * 0.62, z0]], 0.0065, 18, 9), P.graph);
    k.add(bbox(0.014, h * 0.50, 0.010, 0.003), E.dark, {p: [r * 0.62, y0 + h * 0.52, z0 + r * 0.80], r: [0, 0.65, 0]}); k.add(bbox(0.007, h * 0.34, 0.004, 0.001), {c: 0xb8702a, r: 0.2, g: 0.25}, {p: [r * 0.645, y0 + h * 0.44, z0 + r * 0.835], r: [0, 0.65, 0]});
    k.label(CELL.hot, top ? 0.075 : 0.092, top ? 0.0188 : 0.023, {p: [-r * 0.30, y0 + h * 0.74, z0 + r * 0.965], r: [0, -0.31, 0]}, PIC);
    const nz = top ? NOZZLE.teaTop : NOZZLE.tea, ty = nz[1] + 0.022, tz = z0 + r * 0.95;
    k.add(cyl(0.013, nz[2] - tz + 0.012, 0.002, 16), E.chrome, {p: [0, ty, tz], r: [PI / 2, 0, 0]});
    k.add(cyl(0.0085, 0.030, 0.0015, 14), E.chrome, {p: [0, nz[1], nz[2]]});
    k.add(cyl(0.005, 0.030, 0.001, 10), E.steel, {p: [0, ty + 0.010, nz[2]]}); k.add(bbox(0.012, 0.009, 0.050, 0.004), E.red, {p: [0, ty + 0.042, nz[2] + 0.010]});
    const gr = top ? GRATE.teaTop : GRATE.tea;
    k.add(bbox(0.150, 0.016, 0.130, 0.005), E.dark, {p: [0, gr[1] - 0.012, gr[2]]}); for (let i = 0; i < 6; i++) k.add(bbox(0.130, 0.003, 0.009, 0.001), E.steel, {p: [0, gr[1] - 0.003, gr[2] - 0.048 + i * 0.019]});
  },
  stove(k, o) {
    const top = o.on === 'top';
    if (!top) {
      k.add(bbox(0.70, 0.86, 0.500, 0.012), E.body, {p: [0, 0.450, 0.262]}); k.add(bbox(0.66, 0.070, 0.440, 0.004), E.black, {p: [0, 0.035, 0.240]});
      k.add(bbox(0.72, 0.032, 0.560, 0.008), E.steel, {p: [0, 0.896, 0.280]});
      k.add(bbox(0.56, 0.40, 0.016, 0.008), {c: 0x1a1e21, r: 0.16, m: 0.2}, {p: [0, 0.420, 0.516]}); k.add(cyl(0.009, 0.50, 0.003, 14), E.chrome, {p: [0.25, 0.665, 0.548], r: [0, 0, PI / 2]}); for (const s of [-1, 1]) k.add(bbox(0.014, 0.014, 0.035, 0.003), E.steel, {p: [s * 0.22, 0.665, 0.530]});
      k.add(bbox(0.72, 0.30, 0.012, 0.004), E.steel, {p: [0, 1.06, 0.006]}); k.label(CELL.card, 0.16, 0.0727, {p: [0.22, 1.10, 0.0128]}, PIC);
      // The hood.
      k.add(bbox(0.70, 0.05, 0.38, 0.012), E.steel, {p: [0, 1.325, 0.190]}); k.add(bbox(0.40, 0.012, 0.05, 0.004), E.glow, {p: [0, 1.296, 0.30]});
      for (const s of [-1, 1]) { k.label(CELL.dial, 0.070, 0.070, {p: [s * 0.17, 0.795, 0.5135]}, PIC); }
    } else {
      k.add(bbox(0.60, 0.038, 0.360, 0.012), E.body, {p: [0, 0.027, 0]}); for (const x of [-0.26, 0.26]) for (const z of [-0.14, 0.14]) k.add(cyl(0.016, 0.010, 0.002, 14), P.rubber, {p: [x, 0, z]});
      for (const s of [-1, 1]) k.label(CELL.dial, 0.030, 0.030, {p: [s * 0.145, 0.026, 0.1808]}, PIC);
    }
    const pl = top ? PLATES.stoveTop : PLATES.stove;
    for (const [x, y, z] of pl) { k.add(cyl(top ? 0.098 : 0.112, 0.012, 0.004, 40), E.black, {p: [x, y - 0.012 - 0.004, z]}); k.add(ring(top ? 0.098 : 0.112, top ? 0.106 : 0.121, 0.009, 0.002, 40), E.steel, {p: [x, y - 0.019, z]}); }
    for (const [x, , z] of pl) { const ky = top ? 0.026 : 0.795, kz = top ? 0.186 : 0.518; k.add(cyl(top ? 0.0125 : 0.021, 0.018, 0.004, 22), E.dark, {p: [x, ky, kz - 0.006], r: [PI / 2, 0, 0]}); k.add(bbox(0.004, top ? 0.012 : 0.022, 0.004, 0.001), P.orange, {p: [x, ky + (top ? 0.004 : 0.008), kz + 0.013]}); void z; }
  },
  fridge(k) {
    shell(k, 0.65, 0.05, 1.755, 0.580, 0.038, E.white, E.in);
    k.add(bbox(0.61, 0.05, 0.52, 0.004), E.black, {p: [0, 0.025, 0.27]});
    for (const [x, y, z, w, d] of HOLDS.fridge.trays) { k.add(bbox(w + 0.02, 0.010, d + 0.04, 0.003), {c: 0xcfe0e6, r: 0.18, m: 0.1}, {p: [x, y - 0.006, z - 0.004]}); k.add(bbox(w + 0.02, 0.020, 0.008, 0.003), E.steel, {p: [x, y - 0.002, z + d / 2 + 0.016]}); }
    k.add(bbox(0.40, 0.010, 0.030, 0.003), {c: 0xf4fbff, r: 0.4, g: 1.7}, {p: [0, 1.712, 0.46]}); k.add(bbox(0.02, 0.60, 0.012, 0.003), {c: 0xf4fbff, r: 0.4, g: 1.2}, {p: [-0.278, 1.35, 0.10]});
    // A pan, a jar and a piece of cheese below: somebody eats here.
    k.add(lathe([[0, 0], [0.09, 0], [0.098, 0.006], [0.10, 0.075], [0.104, 0.078]], 28), E.steel, {p: [-0.13, 0.092, 0.27]}); k.add(lathe([[0.104, 0], [0.09, 0.012], [0, 0.020]], 28), E.steel, {p: [-0.13, 0.170, 0.27]}); k.add(cyl(0.013, 0.018, 0.004, 14), P.graph, {p: [-0.13, 0.188, 0.27]});
    k.add(lathe([[0, 0], [0.040, 0], [0.043, 0.004], [0.043, 0.09], [0.036, 0.104]], 22), {c: 0xa9552a, r: 0.12}, {p: [0.08, 0.092, 0.33]}); k.add(cyl(0.039, 0.016, 0.003, 22), P.orange, {p: [0.08, 0.194, 0.33]}); k.add(bbox(0.10, 0.045, 0.07, 0.012), {c: 0xe9c46a, r: 0.5}, {p: [0.20, 0.115, 0.28], r: [0, 0.4, 0]});
  },
  chest(k) {
    k.add(bbox(0.82, 0.026, 0.460, 0.008), E.wood, {p: [0, 0.827, 0.230]});
    for (const s of [-1, 1]) k.add(bbox(0.022, 0.76, 0.420, 0.005), E.wood2, {p: [s * 0.394, 0.435, 0.215]});
    k.add(bbox(0.79, 0.76, 0.014, 0.003), E.wood2, {p: [0, 0.435, 0.010]}); k.add(bbox(0.79, 0.055, 0.390, 0.004), E.wood2, {p: [0, 0.055, 0.205]}); k.add(bbox(0.77, 0.012, 0.400, 0.003), E.wood2, {p: [0, 0.555, 0.210]});
    // The two lower drawers never open: rags and papers.
    for (const [y, c] of [[0.435, 'drawer2'], [0.200, 'drawer3']]) { k.add(bbox(0.760, 0.222, 0.022, 0.006), E.wood, {p: [0, y, 0.424]}); k.label(CELL[c], 0.092, 0.023, {p: [0, y + 0.050, 0.4356]}, PIC); pull(k, y - 0.012, 0.436); }
    // On its top: a lamp, two books.
    k.add(bbox(0.20, 0.030, 0.14, 0.005), {c: 0x7a3b35, r: 0.7}, {p: [-0.24, 0.856, 0.20], r: [0, 0.2, 0]}); k.add(bbox(0.185, 0.024, 0.13, 0.005), {c: 0x3f5a6b, r: 0.7}, {p: [-0.235, 0.883, 0.20], r: [0, -0.1, 0]});
    k.add(cyl(0.055, 0.014, 0.004, 24), P.graph, {p: [0.26, 0.840, 0.18]});
  },
  medkit(k) {
    shell(k, 0.43, 1.235, 1.695, 0.140, 0.014, E.white, E.in);
    for (const [x, y, z, w, d] of HOLDS.medkit.trays) k.add(bbox(w, 0.006, d + 0.02, 0.002), {c: 0xd5e2e2, r: 0.3}, {p: [x, y - 0.004, z]});
    for (let i = 0; i < 4; i++) k.add(bbox(0.075, 0.030, 0.06, 0.006), i % 2 ? {c: 0xf2f2ec, r: 0.8} : {c: 0xbfd8c6, r: 0.8}, {p: [-0.14 + i * 0.092, 1.268, 0.06]});
  },
  fire(k) {
    k.add(bbox(0.19, 0.60, 0.014, 0.005), E.edge, {p: [0, 0.95, 0.007]});
    k.add(bbox(0.13, 0.018, 0.120, 0.005), E.dark, {p: [0, HOOK[1] - 0.011, 0.085]}); k.add(ring(0.062, 0.068, 0.022, 0.002, 30), E.steel, {p: [0, 0.90, HOOK[2]]}); k.add(bbox(0.030, 0.022, 0.035, 0.004), E.steel, {p: [0, 0.911, 0.028]});
    k.add(bbox(0.215, 0.268, 0.008, 0.003), E.white, {p: [0, 1.51, 0.004]}); k.label(CELL.fire, 0.20, 0.2545, {p: [0, 1.51, 0.0088]}, PIC);
  },
  radio(k, o) {
    const top = o.on === 'top', y = top ? 0 : 1.335, z = top ? 0 : 0.105;
    if (!top) { k.add(bbox(0.40, 0.018, 0.210, 0.006), E.wood, {p: [0, 1.326, 0.105]}); for (const s of [-1, 1]) k.add(bbox(0.016, 0.075, 0.170, 0.004), E.steel, {p: [s * 0.15, 1.283, 0.088]}); }
    k.add(bbox(0.300, 0.172, 0.110, 0.022), {c: 0xb4552d, r: 0.4}, {p: [0, y + 0.092, z]}); k.add(bbox(0.276, 0.148, 0.010, 0.006), {c: 0xe8dcc0, r: 0.5}, {p: [0, y + 0.092, z + 0.052]});
    k.label(CELL.grille, 0.130, 0.0945, {p: [-0.065, y + 0.108, z + 0.0575]}, {c: 0xffffff, r: 0.7});
    k.add(bbox(0.264, 0.030, 0.004, 0.0015), E.black, {p: [0, y + 0.040, z + 0.0565]}); for (const x of [-0.11, 0.11]) k.add(cyl(0.010, 0.008, 0.002, 14), P.rubber, {p: [x, y, z]});
    k.add(tube([[-0.12, y + 0.176, z], [-0.115, y + 0.206, z], [0, y + 0.214, z], [0.115, y + 0.206, z], [0.12, y + 0.176, z]], 0.007, 24, 10), E.dark);
    k.add(cyl(0.0024, 0.27, 0.0006, 8), E.chrome, {p: [0.125, y + 0.17, z - 0.03], r: [0, 0, -0.35]});
    k.add(cyl(0.016, 0.018, 0.004, 24), E.dark, {p: [0.052, y + 0.078, z + 0.052], r: [PI / 2, 0, 0]});
  },
  note(k, o) { void k; void o; },
  bell(k) {
    k.add(cyl(0.043, 0.010, 0.003, 30), E.dark, {}); k.add(lathe([[0.036, 0.013], [0.0365, 0.016], [0.034, 0.030], [0.024, 0.043], [0.010, 0.049], [0, 0.050]], 30), {c: 0xd9b45a, r: 0.2, m: 0.95}); k.add(cyl(0.0035, 0.006, 0.001, 10), E.steel, {p: [0, 0.049, 0]});
  },
  dice(k) {
    k.add(bbox(0.36, 0.010, 0.26, 0.003), E.wood2, {p: [0, 0.005, 0]}); k.label(CELL.felt, 0.33, 0.23, {p: [0, 0.0108, 0], r: [-PI / 2, 0, 0]}, {c: 0xffffff, r: 0.95});
    for (const s of [-1, 1]) { k.add(bbox(0.36, 0.024, 0.014, 0.004), E.wood, {p: [0, 0.018, s * 0.123]}); k.add(bbox(0.014, 0.024, 0.26, 0.004), E.wood, {p: [s * 0.173, 0.018, 0]}); }
  },
  plant(k) {
    k.add(lathe([[0, 0], [0.135, 0], [0.142, 0.006], [0.178, 0.30], [0.19, 0.305], [0.194, 0.335], [0.186, 0.345], [0.172, 0.345], [0.168, 0.33]], 36), E.pot, {p: [0, 0.03, 0.26]});
    k.add(cyl(0.170, 0.012, 0.003, 36), E.soil, {p: [0, 0.345, 0.26]}); k.add(lathe([[0, 0], [0.19, 0], [0.205, 0.006], [0.215, 0.028], [0.208, 0.030], [0.198, 0.012], [0, 0.010]], 36), {...E.pot, c: 0x8d4a32}, {p: [0, 0.004, 0.26]});
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.04 + (i % 3) * 0.045; k.add(bbox(0.022, 0.014, 0.018, 0.006), E.soil, {p: [Math.cos(a) * r, 0.360, 0.26 + Math.sin(a) * r], r: [0.3, a, 0.2]}); }
  },
  stone(k) {
    // A shallow hollow in the ground, lined with a cloth.
    k.add(bbox(0.50, 0.006, 0.40, 0.002), {c: 0x5c6a4f, r: 0.95}, {p: [0, 0.002, 0]});
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; k.add(bbox(0.09, 0.035, 0.07, 0.014), {...E.rock, c: 0x6d6a63}, {p: [Math.cos(a) * 0.30, 0.008, Math.sin(a) * 0.25], r: [0.2 * Math.sin(i * 3), a, 0.15]}); }
  },
};
function pull(k, y, z) { for (const s of [-1, 1]) k.add(bbox(0.014, 0.014, 0.026, 0.003), E.steel, {p: [s * 0.062, y, z + 0.010]}); k.add(cyl(0.0055, 0.146, 0.002, 12), E.chrome, {p: [0.073, y, z + 0.024], r: [0, 0, PI / 2]}); }

// ---------- what moves ----------

const made = new Map();
const once = (key, make) => { if (!made.has(key)) { const k = new Kit(); make(k); made.set(key, k.merge()); } return made.get(key); };
/** The leaves that open, in the frame of their hinge (HOLDS[use].hinge). */
export const leaf = (use) => once(`leaf:${use}`, (k) => {
  if (use === 'fridge') {
    k.add(bbox(0.65, 1.700, 0.046, 0.012), E.white, {p: [0.325, 0.905, 0.023]}); k.add(bbox(0.56, 1.60, 0.012, 0.004), E.in, {p: [0.325, 0.905, -0.003]});
    for (const y of [0.45, 0.85]) { k.add(bbox(0.52, 0.060, 0.070, 0.006), {c: 0xd6e4e8, r: 0.2}, {p: [0.325, y, -0.040]}); }
    k.add(bbox(0.022, 0.42, 0.018, 0.007), E.chrome, {p: [0.605, 1.10, 0.083]}); for (const y of [0.92, 1.28]) k.add(bbox(0.018, 0.022, 0.034, 0.004), E.steel, {p: [0.605, y, 0.062]});
    k.label(CELL.magnets, 0.21, 0.267, {p: [0.30, 1.42, 0.0467]}, PIC); k.label(CELL.cold, 0.11, 0.04, {p: [0.33, 1.66, 0.0467]}, PIC); k.add(bbox(0.64, 0.010, 0.048, 0.003), E.edge, {p: [0.325, 0.62, 0.0235]});
  } else if (use === 'medkit') {
    k.add(bbox(0.43, 0.46, 0.014, 0.006), E.white, {p: [0.215, 1.465, 0.007]}); k.add(bbox(0.40, 0.43, 0.004, 0.001), E.in, {p: [0.215, 1.465, -0.001]});
    k.label(CELL.cross, 0.29, 0.16, {p: [0.200, 1.52, 0.0148]}, PIC); k.add(bbox(0.012, 0.085, 0.020, 0.005), E.steel, {p: [0.388, 1.46, 0.022]});
  } else if (use === 'chest') {
    // A real drawer: a front, a bottom, sides; it slides along z.
    k.add(bbox(0.760, 0.222, 0.022, 0.006), E.wood, {p: [0, 0.684, 0.424]}); k.label(CELL.drawer1, 0.092, 0.023, {p: [0, 0.734, 0.4356]}, PIC); pull(k, 0.672, 0.436);
    k.add(bbox(0.720, 0.008, 0.392, 0.002), E.wood2, {p: [0, 0.580, 0.222]}); for (const s of [-1, 1]) k.add(bbox(0.010, 0.150, 0.392, 0.003), E.wood2, {p: [s * 0.355, 0.650, 0.222]}); k.add(bbox(0.720, 0.150, 0.010, 0.003), E.wood2, {p: [0, 0.650, 0.030]});
  } else if (use === 'stone') {
    k.add(bbox(0.60, 0.115, 0.50, 0.045), E.rock, {p: [0, 0.070, 0.24]}); k.add(bbox(0.42, 0.05, 0.36, 0.022), {...E.rock, c: 0x827e76}, {p: [0.05, 0.120, 0.22], r: [0.03, 0.3, -0.02]}); k.add(bbox(0.16, 0.06, 0.14, 0.025), {...E.rock, c: 0x6b675f}, {p: [-0.22, 0.095, 0.40], r: [0.2, 0.7, 0]});
  }
});
/** The rocker of a switch: its lamp glows green while the light is on, amber in the dark. */
export const rocker = (on) => once(`rocker:${on}`, (k) => { k.add(bbox(0.046, 0.070, 0.012, 0.005), {c: 0xf3f5f5, r: 0.35}, {}); k.add(bbox(0.016, 0.0045, 0.003, 0.001), on ? {...E.on, g: 0.5} : E.amber, {p: [0, -0.020, 0.0062]}); });
export const knob = () => once('knob', (k) => { k.add(lathe([[0, 0.034], [0.024, 0.034], [0.030, 0.028], [0.032, 0.006], [0.030, 0]], 24), E.chrome, {r: [PI / 2, 0, 0]}); k.add(bbox(0.010, 0.058, 0.010, 0.004), P.blue, {p: [0, 0, 0.036]}); });
export const button = () => once('button', (k) => k.add(cyl(0.0085, 0.008, 0.002, 16), E.chrome));
export const dial = () => once('dial', (k) => { k.add(cyl(0.013, 0.014, 0.003, 22), E.chrome, {r: [PI / 2, 0, 0]}); k.add(bbox(0.003, 0.010, 0.003, 0.0008), P.orange, {p: [0, 0.006, 0.014]}); });
/** A hot plate's own light: a ring that glows. */
export const heat = (r) => once(`heat:${r}`, (k) => { for (const q of [0.35, 0.62, 0.88]) k.add(ring(r * q - 0.006, r * q + 0.006, 0.0016, 0.0005, 40), {c: 0xff5a1f, r: 0.5, g: 2.2}); });
const FACE = [['pip1', [0, 1, 0], [-PI / 2, 0, 0]], ['pip6', [0, -1, 0], [PI / 2, 0, 0]], ['pip2', [0, 0, 1], [0, 0, 0]], ['pip5', [0, 0, -1], [0, PI, 0]], ['pip3', [1, 0, 0], [0, PI / 2, 0]], ['pip4', [-1, 0, 0], [0, -PI / 2, 0]]];
/** A die 18 mm: 1 up, 2 to +z, 3 to +x; opposite faces give seven. */
export const die = (dark) => once(`die:${dark}`, (k) => { const s = 0.018, c = {c: dark ? 0xd0604a : 0xf4f1e6, r: 0.35}; k.add(bbox(s, s, s, 0.0028), c); for (const [id, n, r] of FACE) k.label(CELL[id], s * 0.76, s * 0.76, {p: n.map((v) => v * (s / 2 + 0.0003)), r}, c); });
/** The turn of a die that shows `n`. */
export const dieUp = {1: [0, 0, 0], 2: [-PI / 2, 0, 0], 3: [0, 0, PI / 2], 4: [0, 0, -PI / 2], 5: [PI / 2, 0, 0], 6: [PI, 0, 0]};

/** A geranium: stems, round leaves, blooms. `userData.w`: how far each point hangs when it is dry. */
export function plantGeo() {
  const k = new Kit(), rnd = (() => { let a = 77; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const at = [];
  const mark = (n0, base, h) => at.push([n0, base, h]);
  const count = () => k.list.reduce((s, g) => s + g.attributes.position.count, 0);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996, r = 0.05 + 0.13 * Math.sqrt((i + 0.5) / 13), h = 0.24 + 0.20 * (1 - i / 13) + 0.05 * rnd(), x = Math.cos(a) * r * 1.35, z = Math.sin(a) * r * 1.35, n0 = count();
    k.add(tube([[Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03], [x * 0.45, h * 0.55, z * 0.45], [x, h, z]], 0.0042, 12, 7), {c: 0x6f8f4a, r: 0.7});
    const leafs = i % 4 === 0 ? 2 : 3;
    for (let j = 0; j < leafs; j++) {
      const b = a + (j - 1) * 1.7 + rnd() * 0.4, q = 0.045 + 0.03 * rnd(), y = h * (0.72 + 0.16 * j), cx = x * (0.7 + 0.14 * j) + Math.cos(b) * 0.055, cz = z * (0.7 + 0.14 * j) + Math.sin(b) * 0.055;
      k.add(lathe([[0, 0.004], [q * 0.4, 0.0], [q * 0.75, 0.006], [q, 0.016], [q * 0.97, 0.018], [q * 0.72, 0.009], [q * 0.38, 0.003], [0, 0.006]], 9), j % 2 ? E.leaf : E.leaf2, {p: [cx, y, cz], r: [0.35 * Math.sin(b), 0, -0.35 * Math.cos(b)]});
    }
    if (i % 4 === 0) for (let j = 0; j < 9; j++) { const t = j * 2.4, u = 0.016 * Math.sqrt(j); k.add(lathe([[0, 0], [0.010, 0.004], [0.012, 0.010], [0.004, 0.012], [0, 0.011]], 6), j % 3 ? E.bloom : E.bloom2, {p: [x + Math.cos(t) * u, h + 0.012 - u * 0.4, z + Math.sin(t) * u], r: [Math.sin(t) * 0.6, 0, -Math.cos(t) * 0.6]}); }
    mark(n0, [x, z], h);
  }
  const g = k.merge(), n = g.attributes.position.count, P0 = g.attributes.position.array.slice(), w = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2]; w[i] = Math.min(1, y / 0.4) ** 1.6 * (0.5 + 2.6 * Math.hypot(x, z)); }
  g.userData.keep = true;
  return {g, P0, w};
}

/** The still parts of a fixture, turned into the place's frame, added to the place's list. */
export function addStill(list, use, spot) {
  const k = new Kit();
  STILL[use]?.(k, spot);
  if (!k.list.length) return;
  k.all({p: spot.foot, r: [0, ((spot.yaw ?? 0) + 180) * PI / 180, 0]});
  list.push(...k.list);
}
