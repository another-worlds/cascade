// Cascade slice «Оружейный верстак», версия 2: свободная сборка без чертежей.
// Small bench builds hand weapons, the cradle builds ship guns, both from the same parts and the same physics.
// Plain three.js r149 (UMD), Web Audio synthesis. Reasoning: ПВ-022, sections 11–16.
{
const T = THREE;
const TEST = !!window.__SLICE_TEST;
if (T.ColorManagement) T.ColorManagement.legacyMode = false;
const $ = id => TEST ? null : document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const backOut = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
let seed = 12345;
const rand = TEST ? () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 : Math.random;
const fmt = (v, d = 0) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('.', ',');
const fmtE = j => j >= 1e6 ? fmt(j / 1e6, 2) + ' МДж' : j >= 1e3 ? fmt(j / 1e3, j >= 1e5 ? 0 : 1) + ' кДж' : fmt(j) + ' Дж';
const fmtP = kw => kw >= 1000 ? fmt(kw / 1000, 2) + ' МВт' : fmt(kw, 1) + ' кВт';

// ---------- materials: one table drives strength, conduction, heat and wear ----------
// strength: what a pressure part holds, MPa. cond: electrical (rails, emitter, coil). heat: thermal (cooler fins). wear: rail and bore life.
const MATS = {
  steel: { name: 'Сталь', in: 'стали', color: 0x737b86, metal: .85, rough: .36, strength: 420, cond: .55, heat: .35, wear: 1, rho: 7.8 },
  comp: { name: 'Композит', in: 'композита', color: 0x30353b, metal: .15, rough: .72, strength: 170, cond: 0, heat: .05, wear: .5, rho: 1.7 },
  copper: { name: 'Медь', in: 'меди', color: 0xc0703f, metal: 1, rough: .3, strength: 210, cond: 1, heat: 1, wear: .35, rho: 8.9 },
  ceram: { name: 'Керамика', in: 'керамики', color: 0xdcd6c9, metal: 0, rough: .42, strength: 300, cond: 0, heat: .1, wear: 1.2, rho: 3.2 },
  wcu: { name: 'Вольфрам-медь', in: 'вольфрам-меди', color: 0x86604a, metal: .9, rough: .3, strength: 520, cond: .85, heat: .8, wear: 1.6, rho: 15 },
};
const MAT_ORDER = ['steel', 'comp', 'copper', 'ceram', 'wcu'];
const GRADES = [
  { q: 310, name: 'рядовой', tag: '#9aa1a9', lim: Infinity },
  { q: 540, name: 'стандарт', tag: '#ece7dc', lim: Infinity },
  { q: 860, name: 'отборный', tag: '#f2c14e', lim: 4 },
];
// quality 500 = shop baseline. Q860 adds about 20% to what the material gives, Q310 takes about 10% off.
const eff = q => (q - 500) / 360 * .2;
const qf = q => 1 + eff(q);
const HEAVY_KG = 25;       // above this a part goes on the hoist, not in the hands (ПВ-010)
const HAND_KG = 25;        // what the hands carry at once

// machines: kind decides which part types they make; big ones make ship-scale parts
const MACHINES = {
  lathe_s: { name: 'Токарный станок', short: 'токарный', scale: 'hand', kind: 'lathe', makes: ['barrel', 'rails', 'brake', 'lens'] },
  mill_s: { name: 'Фрезерный станок', short: 'фрезерный', scale: 'hand', kind: 'mill', makes: ['housing', 'action', 'cooler', 'stock'] },
  wind_s: { name: 'Намоточный станок', short: 'намоточный', scale: 'hand', kind: 'wind', makes: ['emitter', 'cap', 'coil', 'logic'] },
  lathe_b: { name: 'Крупный станочный центр', short: 'крупный центр', scale: 'ship', kind: 'lathe', makes: ['housing', 'barrel', 'rails', 'action', 'cooler', 'brake', 'lens'] },
  wind_b: { name: 'Крупный намоточный станок', short: 'крупный намоточный', scale: 'ship', kind: 'wind', makes: ['emitter', 'cap', 'coil', 'logic'] },
};

// ---------- textures ----------
function mkCanvas(w, h) { if (TEST) return null; const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c) { if (!c) return null; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
function dataTex(w, h, fn, srgb, rep) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y), i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] === undefined ? 255 : c[3]; }
  const t = new T.DataTexture(d, w, h); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (srgb) t.encoding = T.sRGBEncoding; if (rep) t.repeat.set(rep[0], rep[1]); t.needsUpdate = true; return t;
}
function noise2(s, cells) { const g = []; let k = s; for (let i = 0; i < cells * cells; i++) { k = (k * 1664525 + 1013904223) >>> 0; g.push(k / 4294967296); }
  return (u, v) => { const x = u * cells, y = v * cells, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, at = (a, b) => g[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(at(x0, y0), at(x0 + 1, y0), sx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), sx), sy); }; }
const concrete = (() => { const a = noise2(3, 6), b = noise2(8, 28); return dataTex(256, 256, (x, y) => { const k = .5 + (a(x / 256, y / 256) - .5) * .3 + (b(x / 256, y / 256) - .5) * .14; return [k * 98, k * 102, k * 106]; }, true, [8, 6]); })();
const brushed = (() => { const n = noise2(5, 64); return dataTex(128, 128, (x, y) => { const v = clamp(.45 + (n(x / 512, y / 128) - .5) * .5, 0, 1) * 255; return [v, v, v]; }); })();
const spriteTex = dataTex(64, 64, (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5) / 32, a = clamp(1 - d, 0, 1); return [255, 255, 255, Math.round(Math.pow(a, 2) * 255)]; });

// ---------- materials ----------
const std = o => new T.MeshStandardMaterial(o);
const M = {
  floor: std({ color: 0x8c8a84, map: concrete, roughness: .86, metalness: .05 }),
  wall: std({ color: 0x8fa89b, roughness: .9, metalness: 0 }),
  wallLow: std({ color: 0x5f7d6e, roughness: .85, metalness: 0 }),
  baffle: std({ color: 0x2f3133, roughness: .95, metalness: 0 }),
  wallDark: std({ color: 0x2a3138, roughness: .85, metalness: .2 }),
  frame: std({ color: 0x4b5561, roughness: .5, metalness: .7, roughnessMap: brushed }),
  paint: std({ color: 0x6b7175, roughness: .55, metalness: .55 }),
  bench: std({ color: 0x2f3a33, roughness: .9, metalness: .05 }),
  mat: std({ color: 0x2c3530, roughness: 1, metalness: 0 }),   // a grey-green gunsmith mat: the dark weapon reads against it (critique §4.5)
  wood: std({ color: 0x6b4d33, roughness: .75, metalness: 0 }),
  yellow: std({ color: 0xf9a900, roughness: .5, metalness: .15 }),
  orange: std({ color: 0xd05d29, roughness: .5, metalness: .2 }),
  safeRed: std({ color: 0x9b2423, roughness: .5, metalness: .2 }),
  black: std({ color: 0x15181c, roughness: .6, metalness: .3 }),
  rubber: std({ color: 0x1a1c1f, roughness: .95, metalness: 0 }),
  glass: std({ color: 0x9fd7e6, roughness: .05, metalness: .1, transparent: true, opacity: .25, emissive: 0x3a7d8f, emissiveIntensity: .5 }),
  plate: std({ color: 0x5d6168, roughness: .45, metalness: .85 }),
  lampW: new T.MeshBasicMaterial({ color: 0xfff1d6 }),
  lampC: new T.MeshBasicMaterial({ color: 0xd6ecff }),
  lampO: new T.MeshBasicMaterial({ color: 0xff9a3c }),
  red: std({ color: 0xc23a2e, roughness: .4, metalness: .2, emissive: 0x501008, emissiveIntensity: .6 }),
  stdPaint: std({ color: 0x5f6b3f, roughness: .6, metalness: .25 }),
  ghost: new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: .16, depthWrite: false }),
  ghostEdge: new T.LineBasicMaterial({ color: 0x8fd3e0, transparent: true, opacity: .55 }),
  hit: new T.MeshBasicMaterial({ color: 0x0e0f10 }),
  scorch: new T.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: .9 }),
};
const HIDE = new T.MeshBasicMaterial({ visible: false });
const nodeMat = {};
function matFor(key, q) {
  const k = key + ':' + (q || 0);
  if (nodeMat[k]) return nodeMat[k];
  let m;
  if (key === 'std') m = M.stdPaint;
  else if (key === 'glass') m = std({ color: 0x7fd6ff, emissive: 0x3aa8ff, emissiveIntensity: 1.4, roughness: .1, metalness: .2 });
  else if (key === 'lamp') m = std({ color: 0x7fd8a0, emissive: 0x4fd88a, emissiveIntensity: 1.6 });
  else if (key === 'aper') m = std({ color: 0xff3b30, emissive: 0xff3b30, emissiveIntensity: 1.3, roughness: .1, metalness: .1 });
  else if (key === 'railgap') return new T.MeshBasicMaterial({ color: 0xd9c8ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  else if (key === 'pcb') m = std({ color: 0x1f5a3a, roughness: .5, metalness: .2 });
  else if (M[key]) m = M[key];
  else {
    const d = MATS[key]; const c = new T.Color(d.color);
    // better material has a cleaner finish: slightly brighter and smoother
    const f = q ? (q - 500) / 1000 : 0; c.offsetHSL(0, 0, f * .08);
    m = std({ color: c, metalness: d.metal, roughness: clamp(d.rough - f * .15, .08, 1), roughnessMap: d.metal > .5 ? brushed : null });
  }
  nodeMat[k] = m; return m;
}

// ---------- renderer, scene ----------
const scene = new T.Scene();
scene.background = new T.Color(0x070a0f);
scene.fog = new T.FogExp2(0x0b1119, .012);
const camera = new T.PerspectiveCamera(62, 16 / 9, .02, 2000);
camera.rotation.order = 'YXZ';
scene.add(camera);
let renderer = null;
const canvas = $('view');
if (!TEST) {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const room = new T.Scene();
  room.add(new T.Mesh(new T.BoxGeometry(14, 7, 14), new T.MeshBasicMaterial({ color: new T.Color(.03, .04, .055), side: T.BackSide })));
  const pn = (w, h, d, x, y, z, c) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); room.add(m); };
  pn(2, .1, 2, -2, 3.3, 0, new T.Color(8, 6.4, 4.4)); pn(.1, 2, 5, 6.9, 1, 0, new T.Color(1.2, 1.6, 2.2)); pn(5, 1.5, .1, 0, 1.5, -6.9, new T.Color(1, 1.2, 1.5)); pn(.1, 1, 2, -6.9, 1.4, 2, new T.Color(2, 1, .45));
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, .03).texture;
}
const pickables = [];
function pickable(o, id, pri = 1) { o.userData.pick = id; o.userData.pri = pri; pickables.push(o); return o; }
function unpick(o) { o.traverse(c => { const i = pickables.indexOf(c); if (i >= 0) pickables.splice(i, 1); }); }
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m;
}
function cyl(r, len, mat, x = 0, y = 0, z = 0, axis = 'y', parent = scene, seg = 20, r2) {
  const g = new T.CylinderGeometry(r, r2 === undefined ? r : r2, len, seg);
  if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(Math.PI / 2);
  const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
// a flat sign with canvas text; redraw(fn) repaints it. All boards draw once the game state exists.
const boards = [];
function board(w, h, px, draw, parent = scene) {
  const c = mkCanvas(Math.round(w * px), Math.round(h * px)); const tex = canvasTex(c);
  const mat = new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: TEST ? 0x222222 : 0xffffff });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); parent.add(m);
  m.userData.redraw = (fn = draw) => { if (!c) return; const g = c.getContext('2d'); g.save(); fn(g, c.width, c.height); g.restore(); tex.needsUpdate = true; };
  boards.push(m); return m;
}
const FONT = '"IBM Plex Sans Condensed", "Arial Narrow", sans-serif', MONO = '"IBM Plex Mono", monospace';
function signDraw(text, sub, fg = '#e9e4d8', bg = '#1b222b', accent = '#f08a4b') {
  return (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.fillRect(0, 0, h * .12, h);
    g.fillStyle = fg; g.font = `600 ${h * (sub ? .42 : .55)}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(text, h * .32, sub ? h * .36 : h * .52);
    if (sub) { g.fillStyle = '#9fb0bd'; g.font = `500 ${h * .26}px ${FONT}`; g.fillText(sub, h * .32, h * .74); } };
}
function sign(text, sub, w, h, x, y, z, ry = 0, accent) { const b = board(w, h, 256, signDraw(text, sub, undefined, undefined, accent)); b.position.set(x, y, z); b.rotation.y = ry; return b; }
