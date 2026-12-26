// The wristband's one visual language: the panel's size, the type scale, the
// colours and the line icons (drawn from paths on a 24 × 24 grid). Every app
// and the map use only what is here.
//
// The panel's canvas is 1600 × 1000 units and lands on about 1290 × 806 pixels
// of a 1920 × 1080 frame: one unit is 0.77 px in the middle and more at the
// sides, so the smallest text (T.xs, 29 units) reads as 22 px and more
// (tools/wrist-check.mjs measures it).

import {hourOf} from '../game/day.mjs';
import {Shape} from '../ui/sheet.mjs';

export const PW = 1600, PH = 1000;
/** The left rail of apps, the header and the footer. */
export const RAIL = 172, HEAD = 84, FOOT = 56;
/** The apps' area. */
export const BODY = {x: RAIL + 26, y: HEAD + 20, w: PW - RAIL - 52, h: PH - HEAD - 20 - FOOT};

export const T = {xs: 29, s: 32, m: 36, l: 46, xl: 62, xxl: 84};

export const C = {
  glassTop: 'rgb(9,22,30)', glassLow: 'rgb(5,13,19)',
  text: '#ecf5f9', soft: '#b4c7d0', dim: '#8ba3af', faint: '#75909c',
  cyan: '#58d9ff', cyanSoft: 'rgba(88,217,255,0.14)', cyanLine: 'rgba(88,217,255,0.42)', cyanHot: 'rgba(88,217,255,0.24)',
  card: 'rgba(140,205,228,0.055)', card2: 'rgba(140,205,228,0.10)', line: 'rgba(140,205,228,0.17)', hair: 'rgba(140,205,228,0.10)',
  green: '#62e2a2', amber: '#ffbb52', red: '#ff6f61', ink: '#06131a', track: 'rgba(140,205,228,0.13)',
  /** The route to the target, here and in the cockpit; nothing else is magenta. */
  route: '#ff5fd2',
};
/** A status colour by name, and a fill of it. */
export const tone = (s) => ({ok: C.green, run: C.green, short: C.amber, warn: C.amber, no_input: C.amber, full: C.soft, stopped: C.red, broken: C.red, captured: C.red, bad: C.red, dim: C.dim, info: C.cyan}[s] ?? C.dim);
export const alpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

// ---------------------------------------------------------------- words

/** 12 500 with thin spaces. */
export const groups = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const credits = (n) => `${groups(n)} кр`;
export function dist(m) {
  if (!Number.isFinite(m)) return '—';
  if (m < 1000) return `${Math.round(m)} м`;
  if (m < 10_000) return `${(m / 1000).toFixed(1).replace('.', ',')} км`;
  return `${groups(m / 1000)} км`;
}
/** Seconds in words: 45 с, 12 мин, 1 ч 05 мин. */
export function span(s) {
  if (!Number.isFinite(s)) return '—';
  s = Math.max(0, Math.round(s));
  if (s < 60) return `${s} с`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} мин`;
  return `${Math.floor(m / 60)} ч ${String(m % 60).padStart(2, '0')} мин`;
}
/** How long ago, in words. */
export const ago = (s) => (!Number.isFinite(s) ? '' : s < 45 ? 'сейчас' : `${span(s)} назад`);
/** The devices' clock: the day starts at 07:30 and lasts two hours of the player (game/day.mjs). */
export function clock(t) {
  const s = Math.floor(hourOf(t) * 3600 + 1e-6);
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
}
export const kg = (g) => (g >= 100_000 ? `${Math.round(g / 1000)} кг` : `${(g / 1000).toFixed(1).replace('.', ',').replace(',0', '')} кг`);
export const litres = (v) => `${(Math.round(v * 10) / 10).toString().replace('.', ',')} л`;
/** 1 место, 2 места, 5 мест. */
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
}
export const cap1 = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

// ---------------------------------------------------------------- icons

const c = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
function gear() {
  let p = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16, r = i % 4 < 2 ? 8.8 : 6.6;
    p += `${i ? 'L' : 'M'}${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`;
  }
  return p + 'Z' + c(12, 12, 2.7);
}
const SHIELD = 'M12 3L19 6V11.5C19 16 16 19.2 12 21C8 19.2 5 16 5 11.5V6Z';
const PATHS = {
  home: 'M4 11L12 4L20 11V20H14.5V14.5H9.5V20H4Z',
  tasks: 'M5 4H19V20H5ZM8.5 8.7H15.5M8.5 12.2H15.5M8.5 15.7H13',
  map: 'M3.5 6.5L9 4.5L15 6.5L20.5 4.5V17.5L15 19.5L9 17.5L3.5 19.5ZM9 4.5V17.5M15 6.5V19.5',
  net: c(5.5, 7, 2.3) + c(18.5, 6, 2.3) + c(12, 18, 2.3) + 'M7.8 6.8L16.2 6.2M6.6 9L10.9 16M17.4 8L13.2 16',
  things: 'M7 10a5 5 0 0 1 10 0V19a1.5 1.5 0 0 1-1.5 1.5H8.5A1.5 1.5 0 0 1 7 19ZM9.6 5.6V3.5h4.8V5.6M9.6 13.6h4.8v3.6h-4.8Z',
  ship: 'M12 3L14.4 9L20.5 15V18L14 16.3V20.3H10V16.3L3.5 18V15L9.6 9Z',
  law: SHIELD + 'M8.8 12l2.4 2.4L15.4 10',
  comm: 'M4 5H20V16H11.5L7.5 20V16H4ZM8 9H16M8 12.3H13',
  water: 'M12 3.5C15.5 8 18 11 18 14.5A6 6 0 0 1 6 14.5C6 11 8.5 8 12 3.5Z',
  air: 'M9 3.5H15M10 3.5V6.5C8 7.5 7.5 9 7.5 11V19A1.5 1.5 0 0 0 9 20.5H15A1.5 1.5 0 0 0 16.5 19V11C16.5 9 16 7.5 14 6.5V3.5M7.5 13.5H16.5',
  heart: 'M12 20C6 15.5 3.5 12.5 3.5 9A4.4 4.4 0 0 1 12 7.3A4.4 4.4 0 0 1 20.5 9C20.5 12.5 18 15.5 12 20Z',
  credit: c(12, 12, 8.6) + 'M14.9 9.2A4 4 0 1 0 14.9 14.8M12 6V8M12 16V18',
  clock: c(12, 12, 8.6) + 'M12 7V12L15.5 14',
  pin: 'M12 21C7.5 15.5 5.5 12.6 5.5 9.5A6.5 6.5 0 0 1 18.5 9.5C18.5 12.6 16.5 15.5 12 21Z' + c(12, 9.5, 2.2),
  truck: 'M2.5 6.5H13.5V16H2.5ZM13.5 9.5H18L21.5 13V16H13.5' + c(7, 17.3, 2) + c(17.3, 17.3, 2),
  rover: 'M3 15.5V12L6.5 11L9 7H15.5L18 11L21 12V15.5M9.5 11H16' + c(7, 16.8, 2.2) + c(17, 16.8, 2.2),
  apc: 'M3 14.6L5 10H17.5L21 13V14.6ZM9 10V7.3H14V10M14 8.6H20' + c(6.4, 17, 2) + c(12, 17, 2) + c(17.6, 17, 2),
  buggy: 'M3 14.5L7 13L9.5 7.5H16L17.5 13L21 14.5M9.5 7.5L8.5 13H17.5M16 7.5L12.5 13' + c(6.5, 17, 2.4) + c(17.5, 17, 2.4),
  settlement: 'M3 18.5H21M4.8 18.5A7.2 8.5 0 0 1 19.2 18.5M12 10V18.5M8.3 11.2C7.6 13.5 7.5 16 7.5 18.5M15.7 11.2C16.4 13.5 16.5 16 16.5 18.5M12 10V6.5',
  hub: 'M3 9.5L12 4.5L21 9.5V20H3ZM7 20V12.7H17V20M7 16.3H17',
  ice: 'M12 3V21M4.2 7.5L19.8 16.5M4.2 16.5L19.8 7.5M9.4 4.4L12 7L14.6 4.4M9.4 19.6L12 17L14.6 19.6',
  furnace: 'M12 3C13 7 17.7 8.7 17.7 14.2A5.7 5.7 0 0 1 6.3 14.2C6.3 11.7 7.8 10.7 8.3 8.5C9.9 9.6 10.5 10.7 10.7 12C12 9.7 12.3 6.7 12 3Z',
  gear: gear(),
  leaf: 'M5.5 18.5C4 10 9 4.8 20 4C20.5 14 15.5 19.8 8 17.6M5 20.5C7.5 15 11 11.5 15 9',
  pick: 'M4.5 9.5C8.5 4.8 15 3.6 20.3 6M12.3 5.2L15.4 9.4M13.8 7.4L5 20.3',
  tent: 'M3 19.5L12 5.5L21 19.5ZM12 5.5V3.3M9 19.5L12 13.5L15 19.5',
  shield: SHIELD + 'M12 3V21M5 11.5H19',
  bars: 'M5 4H19V20H5ZM9.6 4V20M14.4 4V20M5 12H19',
  skull: 'M6 15C4.5 13.8 4 12.2 4 10.5A8 7 0 0 1 20 10.5C20 12.2 19.5 13.8 18 15V18H6ZM10 18V20.5M14 18V20.5' + c(9, 11.2, 1.5) + c(15, 11.2, 1.5),
  antenna: 'M12 11V21M8.5 21H15.5M8.7 6.7A4.8 4.8 0 0 0 8.7 13.3M15.3 6.7A4.8 4.8 0 0 1 15.3 13.3M5.8 4.2A8.3 8.3 0 0 0 5.8 15.8M18.2 4.2A8.3 8.3 0 0 1 18.2 15.8' + c(12, 10, 1.1),
  bed: 'M3 18.5V7M3 15H21V18.5M21 15V12.4A2.4 2.4 0 0 0 18.6 10H10.2V15' + c(6.6, 11.6, 1.6),
  wheel: c(12, 12, 8.6) + c(12, 12, 3) + 'M12 3.4V9M12 15V20.6M3.4 12H9M15 12H20.6',
  contracts: 'M5 4H19V20H5ZM8.5 8.7H15.5M8.5 12.2H15.5M8.5 15.7H13',
  shop: 'M5 8.5H19L18 20H6ZM8.5 8.5V7A3.5 3.5 0 0 1 15.5 7V8.5',
  rent: c(7.5, 12, 3.6) + 'M11.1 12H20.5V15.6M16.6 12V14.6',
  refinery: 'M9 3.5H15M10.4 3.5V9L5 18.8A1.1 1.1 0 0 0 6 20.5H18A1.1 1.1 0 0 0 19 18.8L13.6 9V3.5M7.5 14.5H16.5',
  bench: 'M3 9.5H21V12.5H3ZM5.5 12.5V20M18.5 12.5V20M8 9.5V5H13.5V9.5',
  repair: 'M14.8 5.8A4.4 4.4 0 0 0 9.5 11.6L3.8 17.3L6.7 20.2L12.4 14.5A4.4 4.4 0 0 0 18.2 9.2L15.4 12L12 8.6Z',
  cargo: 'M4 7.5L12 3.5L20 7.5V16.5L12 20.5L4 16.5ZM4 7.5L12 11.5L20 7.5M12 11.5V20.5',
  market: 'M4 20H20M6.3 16.5V11.5M10.4 16.5V7M14.6 16.5V9.5M18.7 16.5V4.5',
  jobs: 'M3.5 8H20.5V19.5H3.5ZM9 8V5H15V8M3.5 13H20.5',
  vend: 'M6 3.5H18V20.5H6ZM9 7H15V12H9ZM9 16.3H15',
  garage: c(12, 12, 8.6) + c(12, 12, 3) + 'M12 3.4V9M12 15V20.6M3.4 12H9M15 12H20.6',
  forge: 'M3 8.2H8M8 7H20.5C20.5 10 17.7 11.6 14.6 12V15H17.6V18.5H7.4V15H10.4V12C9 11.5 8 10 8 7',
  prison: 'M5 4H19V20H5ZM9.6 4V20M14.4 4V20M5 12H19',
  plant: 'M4 5H20V15H4ZM7.5 12L10 9L12.5 11.5L16.5 7.5M9 19.5H15M12 15V19.5',
  dispatch: 'M4.5 13.5V12A7.5 7.5 0 0 1 19.5 12V13.5M4.5 13.5H7.5V18H4.5ZM16.5 13.5H19.5V18H16.5ZM18 18C18 20 16 20.5 13 20.5',
  warn: 'M12 4L21 20H3ZM12 10V14.6M12 17V17.3',
  raid: c(12, 12, 6.6) + 'M12 2.6V7.4M12 16.6V21.4M2.6 12H7.4M16.6 12H21.4',
  star: 'M12 3.5L14.5 9L20.5 9.7L16 13.7L17.2 19.6L12 16.7L6.8 19.6L8 13.7L3.5 9.7L9.5 9Z',
  door: 'M6 3.5H18V20.5H6ZM14.6 11.5V13.3',
  tap: 'M3.5 8.2H13A3.4 3.4 0 0 1 16.4 11.6V13.4H12.8V11.8H3.5ZM8.4 8.2V5M5.8 5H11M14.6 16.4V18.6',
  right: 'M5 12H19M13 6L19 12L13 18',
  back: 'M15 5L8 12L15 19',
  next: 'M9 5L16 12L9 19',
  plus: 'M12 5V19M5 12H19', minus: 'M5 12H19',
  lock: 'M6 11H18V20.5H6ZM8.5 11V8A3.5 3.5 0 0 1 15.5 8V11',
  bolt: 'M13 3L5.5 13.5H11L10 21L18 10H12.5Z',
  battery: 'M3 8H18.5V16H3ZM18.5 10.5H21V13.5H18.5',
  walk: c(13, 4.4, 1.7) + 'M12.5 8.2L10.6 14L13.2 17V21M10.6 14L8.6 21M12.5 8.2L15.8 11.4H18.4M12.5 8.2L8.6 10V13.2',
  station: c(12, 12, 3) + 'M3 12H9M15 12H21M5 8.4V15.6M19 8.4V15.6M12 9V4M12 15V20',
  beacon: 'M12 3.5L20.5 12L12 20.5L3.5 12Z' + c(12, 12, 1.5),
  target: c(12, 12, 8.2) + c(12, 12, 3.2),
  check: 'M4.8 12.6L10 17.6L19.4 7',
  cross: 'M6 6L18 18M18 6L6 18',
  layers: 'M12 4L21 9L12 14L3 9ZM4.6 13L12 17.2L19.4 13M4.6 16.6L12 20.8L19.4 16.6',
  me: 'M12 3L19 20L12 16.2L5 20Z',
  route: c(6, 18.4, 2.1) + 'M8.1 18.4H15.5A3.4 3.4 0 0 0 15.5 11.6H8.5A3.4 3.4 0 0 1 8.5 4.8H20M17 2.2L20 4.8L17 7.4',
  danger: 'M12 4L21 20H3ZM12 10V14.6M12 17V17.3',
  stock: 'M4 20H20V9.5L12 4.5L4 9.5ZM8 20V13H16V20',
  drill: 'M3.5 8H13V13H3.5ZM13 9L20.5 10.5L13 12M6 13V19H9.5V13',
  hand: 'M8 12V5.6A1.5 1.5 0 0 1 11 5.6V11M11 10.5V4.4A1.5 1.5 0 0 1 14 4.4V11M14 10.8V5.8A1.5 1.5 0 0 1 17 5.8V14.5C17 18.5 15 20.5 11.8 20.5C8.8 20.5 7.4 18.8 6.2 16.4L4.4 12.8A1.4 1.4 0 0 1 6.8 11.4L8 13.2',
  gun: 'M3 8.5H20.5V11.5H14L12.8 14.5H9.5L8.5 19H5L6.5 11.5H3ZM17 8.5V6.5',
  pill: 'M9 3.5H15V9H20.5V15H15V20.5H9V15H3.5V9H9Z',
  chat: 'M4 5H20V16H11.5L7.5 20V16H4Z',
  crystal: 'M12 3L17.5 9L12 21L6.5 9ZM6.5 9H17.5M12 3L9.8 9L12 21L14.2 9Z',
  ore: 'M4 15L7 8L12.5 5.5L18 8.5L20.5 14.5L16.5 19H8ZM7 8L11.5 12L18 8.5M11.5 12L10.5 19',
  box: 'M4 7.5L12 3.5L20 7.5V16.5L12 20.5L4 16.5ZM4 7.5L12 11.5L20 7.5M12 11.5V20.5',
  food: 'M5 12H19A7 7 0 0 1 5 12ZM8 20.5H16M9 8.8C9 7.3 10.5 7.3 10.5 5.5M13.5 8.8C13.5 7.3 15 7.3 15 5.5',
  glass: 'M7 3.5H17C17 9 15.2 11.6 12 11.6C8.8 11.6 7 9 7 3.5ZM12 11.6V19.6M8.3 20.3H15.7',
  star_full: 'M12 3.5L14.5 9L20.5 9.7L16 13.7L17.2 19.6L12 16.7L6.8 19.6L8 13.7L3.5 9.7L9.5 9Z',
  door_open: 'M6 3.5H18V20.5H6Z',
  train: 'M7 4H17A2.5 2.5 0 0 1 19.5 6.5V14.5A2.5 2.5 0 0 1 17 17H7A2.5 2.5 0 0 1 4.5 14.5V6.5A2.5 2.5 0 0 1 7 4ZM4.5 11H19.5M12 4V11M8 17L5.8 20.6M16 17L18.2 20.6M8 14.1V14.2M16 14.1V14.2',
  lift: 'M5 3.5H19V20.5H5ZM8.8 10.4L12 6.8L15.2 10.4M8.8 13.6L12 17.2L15.2 13.6',
  view: 'M2.8 12C6 7.2 9 5.6 12 5.6C15 5.6 18 7.2 21.2 12C18 16.8 15 18.4 12 18.4C9 18.4 6 16.8 2.8 12Z' + c(12, 12, 2.9),
};
const SOLID = new Set(['me', 'star_full']);
const cache = new Map();
/** A line icon of `s` units with its centre at (x, y). */
export function icon(g, name, x, y, s, color, w = 1.8) {
  let p = cache.get(name);
  if (!p) { p = new Shape(PATHS[name] ?? c(12, 12, 4), [0, 0, 24, 24]); cache.set(name, p); }
  g.save();
  g.translate(x - s / 2, y - s / 2);
  g.scale(s / 24, s / 24);
  if (SOLID.has(name)) { g.fillStyle = color; g.fill(p); } else {
    g.strokeStyle = color; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round';
    g.stroke(p);
  }
  g.restore();
}

/** The icon of a node, by its id first, then by its kind. */
const NODE_ICON = {settlement: 'settlement', hub: 'hub', icework: 'ice', smelter: 'furnace', works: 'gear', farm: 'leaf', outpost: 'pick', camp: 'tent', garrison: 'shield', prison: 'bars', raiders: 'skull', hostel: 'bed', garage: 'wheel', relay: 'antenna'};
const KIND_ICON = {settlement: 'settlement', hub: 'hub', plant: 'gear', works: 'gear', mine: 'pick', camp: 'tent', post: 'shield', prison: 'bars', raiders: 'skull'};
export const nodeIcon = (n) => NODE_ICON[n?.id] ?? KIND_ICON[n?.kind] ?? 'pin';
/** The icon of a good, by its id. */
const GOOD_ICON = {ice: 'ice', water: 'water', food: 'food', meds: 'pill', cells: 'battery', ammo: 'gun', modules: 'plant', parts: 'gear', crystal: 'crystal', metal: 'box', alloy: 'box'};
export const goodIcon = (id) => GOOD_ICON[id] ?? (String(id).startsWith('ore') ? 'ore' : 'box');
const THING_ICON = {drink: 'water', food: 'food', air: 'air', med: 'pill', ammo: 'battery', bag: 'things', box: 'box', weapon: 'gun', throw: 'danger', tool: 'repair', ore: 'ore', ingot: 'box', part: 'gear', module: 'plant', key: 'rent', goods: 'box'};
export const thingIcon = (cls) => THING_ICON[cls] ?? 'box';
