// The mountain by the cleft on the page of the samples (docs/design/city-update/mountain.md):
// models/make_mount.py's bodies on the banks of the main rift, the trains that pass it
// (docs/research/notes/city-mountain), ships for size, and the light where warm and cold
// argue. Nothing here is read by the game: this is a sample to choose by.
import * as THREE from 'three';
import {buildMasses} from '../src/masses.mjs';
import {buildSteam} from '../src/lorville.mjs';
import {buildShip} from '../src/ship.mjs';
import {airUniform, hearths, HEARTHS} from '../src/game/haze.mjs';
import {MAIN} from './look-sil.mjs';
import {put, wayZ} from './look-scenes.mjs';

const R = 1_000_020, co = Math.cos(MAIN.yaw), si = Math.sin(MAIN.yaw);
const drop = (x, z) => R - Math.sqrt(R * R - x * x - z * z);
/** From the mountain's metres (x along the rift to the west, y from the city's zero, z across, + north) to the city's. */
/** The city round the mountain: look-grow.mjs, which stands on this file, puts itself here. */
export const around = {};
export const G = (x, y, z) => { const X = MAIN.x + co * x + si * z, Z = MAIN.z - si * x + co * z; return [X, y - drop(X, Z), Z]; };

// ---- the numbers of models/make_mount.py
const NORTH = [[400, 660], [675, 910], [925, 1165], [1180, 1640], [1655, 1960], [1975, 2220], [2235, 2440]], SOUTH = [[330, 620], [635, 1010], [1025, 1290], [1305, 1660], [1675, 1950], [1965, 2240], [2255, 2440]];
const DECKS = [300, 358, 416, 474], LINE = 70, STOPS = [560, 1100, 1640, 2180];
const row = (list, step, pad) => list.flatMap(([a, b]) => { const x0 = a + pad, x1 = b - pad, n = Math.floor((x1 - x0) / step), p = (x1 - x0 - n * step) / 2; return Array.from({length: n}, (_, i) => x0 + p + step * (i + .5)); });
const hash = (n) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };

/** The mountain's bodies; `own`: other slices of another mountain on the same banks (look-grow.mjs). */
export function bodies(own = {north: NORTH, south: SOUTH, from: 410, to: 2430, big: ['north', 'south'], sills: [-18, 2731], port: [1186, 1634], stop: true}) {
  const list = {}, add = (n, x, y, z, turn = 0, s = 1) => { (list[n] ??= []).push([...G(x, y, z), MAIN.yaw + turn, s, s, s]); };
  for (const n of own.big) add(n, 0, 0, 0);
  for (const x of own.sills) add('sill', x, 0, 0);
  row(own.north, 76, 14).forEach((x, i) => DECKS.forEach((y, j) => { const h = hash(i * 7 + j * 31); add(h < .27 ? 'dock_c' : h < .56 ? 'dock_b' : h < .78 ? 'dock_a' : 'dock_d', x, y, 172); }));
  // The furnace's own + is towards the cleft; it stands on the south bank, so its + is the mountain's +.
  row(own.south, 122, 5).forEach((x) => add('furnace', x, 0, -170));
  // The gallery is open at the stop one may walk; the others are drawn as a piece of the wall.
  if (own.stop) add('bay', 1100, LINE, 150);
  for (let x = own.from; x < own.to; x += 60) if (!own.stop || Math.abs(x + 20 - 1100) > 138) add(STOPS.some((s) => Math.abs(s - x - 20) < 31) ? 'walk_stop' : 'walk_way', x + 20, LINE, 150);
  // A great ship lies broadside at either end of the upper port, freighters come to its decks; one great ship is on the road below, one far down the rift.
  const [a, b] = own.port;
  add('barge', a - 206, 1682, -52, Math.PI / 2); add('barge', b + 206, 1682, -52, -Math.PI / 2);
  for (const [x, y, z, turn, s] of [[a - 420, 1800, -40, 1.5, 1], [a - 760, 1740, 150, 1.75, 1.2], [b + 470, 1810, -80, -1.5, 1.1], [b + 900, 1760, -260, -1.3, 1], [a + 120, 1790, -560, .5, 1.1], [b - 60, 1700, 960, 2.8, 1]]) add('hauler', x, y, z, turn, s);
  add('barge', 1900, -128, -30); add('barge', 4300, -128, 20);
  return list;
}

/** Fires and docks: [x, y, z, softness, r, g, b, stands in the cleft]. */
export const FIRE = [1.0, .36, .09], ICE = [.42, .66, 1.0];
const LIGHTS = [
  [620, 60, -110, 70, ...FIRE.map((v) => v * 13000), 1], [1130, 60, -110, 70, ...FIRE.map((v) => v * 13000), 1], [1640, 60, -110, 70, ...FIRE.map((v) => v * 13000), 1], [2160, 60, -110, 70, ...FIRE.map((v) => v * 13000), 1],
  [800, 415, 140, 90, ...ICE.map((v) => v * 6500), 1], [1420, 415, 140, 90, ...ICE.map((v) => v * 6500), 1], [2040, 415, 140, 90, ...ICE.map((v) => v * 6500), 1],
  ...[1110, 1710].map((x) => [x, 1800, -60, 60, ...ICE.map((v) => v * 1500), 0]),
];
export function setLights(list = LIGHTS) {
  if (!HEARTHS) return;
  hearths.uHeCol.value.fill(0);
  list.slice(0, HEARTHS).forEach(([x, y, z, soft, r, g, b, cleft], i) => { hearths.uHeAt.value.set([...G(x, y, z), soft], i * 4); hearths.uHeCol.value.set([r, g, b, cleft], i * 4); });
  hearths.uHeCleft.value.set([MAIN.x, MAIN.z, si, co]);
}

/** How the day looks: [the haze's height and its thickness, its own light, the sun's light in it, the sun, the sky]. */
const DAYS = {
  // The sun stands where the game has it, behind a high smoke: the sky is cold, the smog is warm only towards the sun.
  smoke: {high: 430, thick: 1 / 3000, sky: [.014, .023, .035], sun: [.12, .064, .026], air: [1 / 4200, 1 / 420], top: [.20, .28, .38, .92], key: .30, keyCol: [1, .80, .60], hemi: .75, hemiCol: [.62, .78, 1.0], under: [.24, .22, .22], env: .7, inside: .4},
};
let day = DAYS.smoke, lights = null;
around.day = DAYS.smoke;
export function light(view, t, eye, D = day) {
  lights ??= {sun: view.scene.children.find((o) => o.isDirectionalLight), hemi: view.scene.children.find((o) => o.isHemisphereLight)};
  const A = airUniform.value;
  if (A[11] > 0) { A[7] = D.high; A[11] = D.thick; A.set(D.sky, 8); A.set(D.sun, 12); }
  hearths.uHeEye.value.set(...eye); 
  // Inside the cleft the smog is thin over the road of the ships, or one sees only the glow and not the walls.
  const X = eye[0] - MAIN.x, Z = eye[2] - MAIN.z, u = co * X - si * Z, w = Math.abs(si * X + co * Z), off = Math.max(0, w - 180, 300 - u, u - 2700, eye[1] - 700), k = Math.min(1, off / 700);
  hearths.uHeAir.value.set(D.air[0], D.air[1] * (D.inside + (1 - D.inside) * k * k * (3 - 2 * k))); hearths.uHeSky.value.set(...D.top);
  lights.sun.intensity *= D.key; lights.sun.color.setRGB(...D.keyCol);
  lights.hemi.intensity *= D.hemi; lights.hemi.color.setRGB(...D.hemiCol); lights.hemi.groundColor.setRGB(...D.under);
  view.scene.environmentIntensity *= D.env;
}

/** Lights of small ships in their corridor, 310 to 520 m up, one after another both ways. */
export function traffic(group, n = 26, port = [1410, 1795, -95]) {
  // Ships of the upper port come in from the west, one after another, slow down at the deck, and leave to the east.
  const ways = 14, all = n + ways;

  const pos = new Float32Array(all * 6), col = new Float32Array(all * 6), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // A light is a soft round spot, not a square.
  const n0 = 32, px = new Uint8Array(n0 * n0 * 4); for (let j = 0; j < n0; j++) for (let i = 0; i < n0; i++) { const r = Math.hypot(i - 15.5, j - 15.5) / 15.5, o = (j * n0 + i) * 4; px[o] = px[o + 1] = px[o + 2] = 255; px[o + 3] = 255 * Math.max(0, 1 - r) ** 1.4; }
  const soft = new THREE.DataTexture(px, n0, n0); soft.magFilter = soft.minFilter = THREE.LinearFilter; soft.needsUpdate = true;
  const m = new THREE.Points(g, new THREE.PointsMaterial({size: 6, sizeAttenuation: false, vertexColors: true, map: soft, fog: false, transparent: true, depthWrite: false}));
  m.name = 'look:far-lights'; m.frustumCulled = false; m.userData.noCast = true; m.userData.keep = true; group.add(m);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, L = 9000, u = ((i * 977 + s * 55 * t) % L + L) % L - 2600, y = 340 + 34 * (i % 5), z = s * 42 + 12 * Math.sin(i * 2.1), on = .6 + .4 * (Math.sin(t * 5 + i * 1.7) > 0);
      pos.set(G(u, y, z), i * 6); pos.set(G(u - s * 16, y, z), i * 6 + 3);
      col.set([5, 5.2, 5.6], i * 6); col.set([4.2 * on, .35 * on, .18 * on], i * 6 + 3);
    }
    for (let k = 0; k < ways; k++) {
      const u = ((k / ways + .05 * hash(k * 5) + t / 130) % 1) * 2 - 1, far = Math.sign(u) * Math.abs(u) ** 1.5, i = n + k, x = port[0] - far * 5200, y = port[1] - 520 * far * far * (u < 0 ? .5 : 1), z = port[2] - 700 * far * far * Math.sign(-u), on = .6 + .4 * (Math.sin(t * 5 + k * 2.3) > 0);
      pos.set(G(x, y, z), i * 6); pos.set(G(x + 14, y + 3, z), i * 6 + 3);
      col.set([5, 5.2, 5.6], i * 6); col.set([4.2 * on, .35 * on, .18 * on], i * 6 + 3);
    }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
  };
}

/** Our ship, 1 : 1, at a place of the mountain; `turn` 0 looks along the rift to the east. */
export function parked(group, base, x, y, z, turn) {
  const s = base.group.clone(true); s.position.set(...G(x, y, z)); s.rotation.set(0, MAIN.yaw + turn, 0); s.visible = true; s.name = 'look:ship';
  s.traverse((o) => { o.frustumCulled = true; }); group.add(s); return s;
}

const V = (name, e, to, fov, more = {}) => ({name, eye: G(...e), to: G(...to), fov, fly: true, ...more});
const VIEWS = [
  V('подлёт, шесть километров', [6900, 760, -1500], [1500, 800, 0], 32),
  V('вход в щель', [3620, 215, 30], [1500, 560, 0], 66),
  V('внутри щели', [2010, 236, 66], [900, 330, -40], 80),
  {name: 'с площадки порта', eye: [-150, 21.7, 8], to: [-1250, 420, 90], fov: 78, fly: true},
  V('из поезда кольца', [2482, 72.2, 40], [1300, 330, 20], 78),
  V('у доков, 300 метров', [1010, 395, -140], [1330, 392, 210], 58),
  {name: 'на остановке в галерее', on: 'isle', eye: [-9.5, 1.65, -1.5], to: [8, 1.9, -14], fov: 76},
  V('у печей', [1310, 34, -60], [1440, 40, -175], 70),
  V('остановка у стены', [1190, 92, 70], [1085, 62, 165], 62),
  V('у верхнего порта', [1985, 1802, -190], [1660, 1766, -56], 60),
  V('под верхним портом', [2060, 1640, -430], [1500, 1735, -40], 60),
  V('с юга, над городом', [1500, 980, -3500], [1400, 860, -200], 46),
];

export const MOUNTAIN = {
  mountain: {
    // The sky is darker here than over the two silhouettes: the fires and the docks are to be the bright things.
    name: 'Гора у щели', city: true, views: VIEWS, light: (v, t, e) => light(v, t, e, {...day, sun: [.06, .035, .016], air: [day.air[0], 1 / 320], inside: .32}),
    text: '<p><b>Южный берег плавит.</b> У края раскола низкие печи, над ними склады металла. Отсюда весь тёплый свет.</p><p><b>Северный принимает корабли.</b> Ряды доков в стене, выше склады и конторы, наверху второй порт города. Отсюда холодный.</p>',
    build(group, o) {
      const {city, off, place, env} = o;
      for (const c of city.group.children) if (/^masses:|^city:steam|^city:gate-name|nav-?lights/.test(c.name)) off.add(c);
      // The city round it is the second of the two silhouettes (look-grow.mjs).
      const X = around.cityOf('two', place), C = around.VARIANTS.two.centre;
      for (const [file, list] of [['city', X.keep], ['sil', X.sil], ['grow', X.grow], ['mount', bodies()]]) buildMasses({file, list}, group, {curved: true, depth: true, sector: file === 'mount' ? 500 : 3800});
      buildSteam(X.plume, group);
      setLights(LIGHTS.map((l, i) => (i > 3 && i < 7 ? [...l.slice(0, 4), ...ICE.map((v) => v * 9000), 1] : l))); hearths.uHeTown.value.set(C.x, C.z, C.rx, C.rz);
      const fly = traffic(group), cars = [], K = {env, people: true};
      // Local line 3 in the gallery: a car every 90 s each way, 22 m/s.
      for (let i = 0; i < 4; i++) cars.push(put(group, 'car', G(1100, LINE, 145), {...K, name: `car${i}`, yaw: MAIN.yaw + (i % 2 ? Math.PI : 0)}));
      // The accepted stop on its leg, with the ways that open round it (look-scenes.mjs, «Остановка на опоре»).
      const stop = [put(group, 'isle', G(1100, LINE, 150), {...K, yaw: MAIN.yaw}), ...[0, 1].map((i) => put(group, 'fan', G(1100 + (i ? -36 : 36), LINE, 150), {...K, yaw: MAIN.yaw + i * Math.PI}))];
      stop[0].show('shut+', false);
      const L = 2200, away = [[0, 12], [1250, 0], [640, -20], [1760, 20]], car = (t) => cars.forEach((c, i) => { const s = i % 2 ? -1 : 1, u = i === 0 ? 1100 : 360 + ((away[i][0] + s * 20 * t) % L + L) % L; c.move(G(u, LINE, 150 + s * wayZ(u - 1100)), MAIN.yaw + (s < 0 ? Math.PI : 0)); });
      // Ring 2 goes over the cleft between the bank and the western threshold.
      const ring = [], at = (z, y = LINE) => G(2490, y, z), turn = MAIN.yaw - Math.PI / 2;
      for (let i = -5; i <= 5; i++) ring.push(put(group, 'spine', at(i * 72), {...K, yaw: turn}));
      const trains = [put(group, 'train', at(0), {...K, name: 'train', yaw: turn}), put(group, 'train', at(0, LINE - 12), {...K, name: 'train2', yaw: turn})];
      const go = (t) => { car(t); fly(t); trains[1].move(at(((180 - 26 * t) % 760 + 760) % 760 - 380, LINE - 12), turn); };
      go(0);
      // Ships of the real size: ours by the eyes, in the cleft and at a dock.
      const base = buildShip(); base.cabin.material.envMap = env; base.set({gear: 1, stair: 1, cargoDoor: 0, landingLights: 1}); const landed = base.group.clone(true); base.set({gear: 0, stair: 0, cargoDoor: 0, bayDoor: 0, thrust: {main: .6, vtol: .3}, landingLights: 1});
      // The first stands on the landing deck of the upper port: it is the measure.
      const ships = [[1761, 1743.1, -51, 2.2], [1905, 1800, -330, 2.0], [3545, 207, 6, Math.PI / 2], [1968, 226, 38, Math.PI / 2 + .2], [1075, 389, -72, .5]].map((q, i) => parked(group, i ? base : {group: landed}, ...q));
      void ships;
      const all = [...cars, ...stop, ...ring, ...trains];
      return {floors: () => all.map((s) => s.walk), update(dt, t) { go(t); }, see(dt, t, eye) { for (const s of all) s.see(dt, t, eye); }};
    },
  },
};
window.mountain = {DAYS, set: (d) => { day = {...day, ...d}; }, LIGHTS, setLights, G, hearths};
