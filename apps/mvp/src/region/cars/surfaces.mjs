// What the vehicles are made of: one list of surfaces for the modeller
// (apps/mvp/vehicles/make.mjs, which writes a surface's number into every
// corner) and for the page (vehicle-models.mjs, which turns the numbers into
// colours: a livery is only another set of colours).

/**
 * name: [colour, roughness, metalness, {cabin, lamp}].
 * cabin: the share of the cabin's own light that falls on it (inside only);
 * lamp: the number of the lamp that makes it glow.
 */
export const LAMPS = ['none', 'headL', 'headR', 'tailL', 'tailR', 'beacon', 'work', 'cabin', 'marker', 'battery', 'motor', 'computer', 'cooler',
  'swLight', 'swEngine', 'swBrake', 'swWarn', 'dash', 'reverse', 'level', 'heat', 'sight', 'spark'];
const L = (n) => LAMPS.indexOf(n);

export const SURFACES = {
  // outside
  paint: ['#d9d7d0', 0.42, 0.06], paint2: ['#3a4047', 0.5, 0.12], accent: ['#e8752a', 0.42, 0.04],
  dark: ['#2b3036', 0.6, 0.18], black: ['#121417', 0.82, 0.02], metal: ['#a9b0b7', 0.34, 0.72], steel: ['#6a727a', 0.42, 0.65],
  warm: ['#a88c6a', 0.38, 0.7], tyre: ['#1d1f22', 0.88, 0.0], rim: ['#c3c8cc', 0.36, 0.55], frit: ['#0b0d0f', 0.35, 0.0],
  hose: ['#23282d', 0.7, 0.05], cable: ['#e08a35', 0.55, 0.0], tank: ['#e7eaec', 0.3, 0.15],
  patch1: ['#c8542f', 0.45, 0.05], patch2: ['#5f8fa3', 0.45, 0.05], patch3: ['#d8c9a0', 0.48, 0.04], patch4: ['#6d7a4a', 0.5, 0.04],
  board: ['#eceeec', 0.5, 0.0],
  glassDark: ['#0d1419', 0.12, 0.3],
  glass: ['#1c2a33', 0.06, 0.1],
  // signs (the atlas gives the shape)
  ink: ['#f2f3f1', 0.5, 0.0], inkDark: ['#1b1f23', 0.55, 0.0], inkAccent: ['#e8752a', 0.5, 0.0], plate: ['#1b1f23', 0.55, 0.0],
  // inside
  dash: ['#2c3238', 0.78, 0.02, {cabin: 1}], trim: ['#b4b1a8', 0.62, 0.03, {cabin: 1}], lining: ['#8f8e89', 0.8, 0.02, {cabin: 0.9}],
  seat: ['#3b4650', 0.86, 0.0, {cabin: 1}], seat2: ['#e08a43', 0.8, 0.0, {cabin: 1}], floor: ['#4b5258', 0.85, 0.05, {cabin: 0.8}],
  grip: ['#16191c', 0.72, 0.0, {cabin: 1}], inmetal: ['#aeb4b9', 0.36, 0.6, {cabin: 1}], inaccent: ['#e8752a', 0.5, 0.02, {cabin: 1}],
  screenOff: ['#07090b', 0.12, 0.1, {cabin: 0.3}], inink: ['#e9eef0', 0.6, 0.0, {cabin: 1.2}],
  // lamps: the colour when off; what they shine is in the page
  headL: ['#e9eef2', 0.15, 0.1, {lamp: L('headL')}], headR: ['#e9eef2', 0.15, 0.1, {lamp: L('headR')}],
  tailL: ['#6d1512', 0.25, 0.0, {lamp: L('tailL')}], tailR: ['#6d1512', 0.25, 0.0, {lamp: L('tailR')}],
  beacon: ['#a2611c', 0.25, 0.0, {lamp: L('beacon')}], work: ['#dfe4e6', 0.2, 0.1, {lamp: L('work')}],
  cabin: ['#d9d3c6', 0.6, 0.0, {lamp: L('cabin')}], marker: ['#b46a1e', 0.3, 0.0, {lamp: L('marker')}],
  lampBattery: ['#30363a', 0.4, 0.0, {lamp: L('battery')}], lampMotor: ['#30363a', 0.4, 0.0, {lamp: L('motor')}],
  lampComputer: ['#30363a', 0.4, 0.0, {lamp: L('computer')}], lampCooler: ['#30363a', 0.4, 0.0, {lamp: L('cooler')}],
  swLight: ['#3a4147', 0.5, 0.0, {cabin: 0.8, lamp: L('swLight')}], swEngine: ['#3a4147', 0.5, 0.0, {cabin: 0.8, lamp: L('swEngine')}],
  swBrake: ['#3a4147', 0.5, 0.0, {cabin: 0.8, lamp: L('swBrake')}], swWarn: ['#3a4147', 0.5, 0.0, {cabin: 0.8, lamp: L('swWarn')}],
  dashLamp: ['#20262a', 0.5, 0.0, {cabin: 0.6, lamp: L('dash')}], reverse: ['#cfd4d6', 0.3, 0.0, {lamp: L('reverse')}],
  level: ['#16323f', 0.15, 0.0, {lamp: L('level')}], heat: ['#5b4a42', 0.4, 0.4, {lamp: L('heat')}],
  sight: ['#0c1216', 0.2, 0.0, {cabin: 0.4, lamp: L('sight')}],
  inkHull: ['#f2f3f1', 0.5, 0.0], // numbers on the hull's own paint
  alarm: ['#b5301d', 0.42, 0.02, {cabin: 1}], // what is taken in a hurry: the extinguisher, a way out
  // the driver: his suit is the player's own (hands/rig.mjs), helmet and plates are the owner's
  suit: ['#59636e', 0.86, 0.0, {cabin: 1}], glove: ['#2b3037', 0.74, 0.02, {cabin: 1}], coat: ['#dedbd2', 0.4, 0.05, {cabin: 1}], stripe: ['#e8752a', 0.5, 0.02, {cabin: 1}],
};
export const NAMES = Object.keys(SURFACES);
export const INDEX = Object.fromEntries(NAMES.map((n, i) => [n, i]));

/** The colours of each livery over the list above. */
export const LIVERY = {
  rover: {
    civil: {paint: '#dcd9d1', paint2: '#39424a', accent: '#e8752a', rim: '#c9cdd0'},
    guard: {paint: '#3c4a5c', coat: '#50617a', paint2: '#22292f', accent: '#f2c230', rim: '#8d959c', inkDark: '#eef1f2', seat2: '#c9a531', inaccent: '#f2c230'},
    rent: {paint: '#e2b13a', coat: '#e2b13a', paint2: '#e7e5df', accent: '#2f6f8f', rim: '#d4d7d9', seat2: '#e2b13a', inaccent: '#e2b13a'},
  },
  truck: {
    cargo: {paint: '#e0ddd5', paint2: '#3b444c', accent: '#f2b52a', rim: '#c6cace', seat2: '#d9a42c', inaccent: '#f2b52a', inkAccent: '#f2b52a'},
    water: {paint: '#3f7fa6', coat: '#4f93bd', paint2: '#e6e8e8', accent: '#e6e8e8', rim: '#c6cace', tank: '#e9ecee', seat2: '#4f93bd', inaccent: '#6fb7de', inkAccent: '#2f7fae'},
    army: {paint: '#6f7566', coat: '#6f7566', stripe: '#b9c06a', paint2: '#2f342f', accent: '#b9c06a', rim: '#7d837a', seat2: '#8c9468', inaccent: '#b9c06a', inkAccent: '#b9c06a'},
  },
  apc: {
    army: {paint: '#737967', coat: '#737967', stripe: '#b9c06a', paint2: '#363c36', accent: '#b9c06a', rim: '#5a6058', metal: '#8f958c', seat2: '#8c9468', inaccent: '#b9c06a', inkAccent: '#b9c06a'},
    patrol: {paint: '#d5d8d6', paint2: '#2c3a44', inkHull: '#2c3a44', accent: '#5fa86a', rim: '#6d757b', seat2: '#5fa86a', inaccent: '#7fd36b', inkAccent: '#5fa86a'},
  },
  buggy: {
    rust: {paint: '#c5572f', coat: '#c5572f', stripe: '#f0c04a', paint2: '#33383d', accent: '#f0c04a', rim: '#d8c9a0', seat: '#4a3f38', seat2: '#c5572f', inaccent: '#f0c04a', inkAccent: '#f0c04a', cable: '#5f8fa3'},
  },
};
/** The paints that a livery gives to what hangs on the body (nodes/common.mjs, `coated`). */
export const coatOf = (kind, livery) => ({key: `${kind}/${livery}`, ...Object.fromEntries(['paint', 'paint2', 'accent', 'rim'].map((n) => [n, LIVERY[kind]?.[livery]?.[n] ?? SURFACES[n][0]]))});
export const LIVERIES = Object.fromEntries(Object.entries(LIVERY).map(([k, v]) => [k, Object.keys(v)]));
