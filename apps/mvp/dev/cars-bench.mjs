// Vehicles bench: the moon's ground vehicles on grey ground under the game's
// own light (one hard sun, its shadows, the lamp pool). The page is driven by
// tools/cars-shots.mjs through window.__bench:
//   shot(o)     set the scene and draw it: {kind, livery, cam, look, fov, sun:
//               [azimuth, height] in degrees, seat, damage, parts, lamps, s
//               (the dash), doors, steer, yaw, travel, crates, man, dist,
//               hands: false (without his own hands), who: 1 (a driver sits in it)}
//   measure(k)  draws and triangles of one vehicle near, in the middle and far
//   fleet()     the time to build the moon's whole fleet
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {createShadows} from '../src/game/shadows.mjs';
import {createLightPool} from '../src/game/lights.mjs';
import {buildVehicle, loadVehicles, LIVERIES} from '../src/region/vehicle-models.mjs';
import {createRig} from '../src/region/hands/rig.mjs';
import {createSeatHands} from '../src/region/cars/arms.mjs';
import {drawScreen, PPM} from '../src/region/cars/dash.mjs';
import head from '../vehicles/vehicles.json';

await loadVehicles();
const D = Math.PI / 180;
const renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.info.autoReset = false;
document.body.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 1e7);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0, 0, 0);
const n = Math.hypot(0.55, 0.42, 0.72), SUN = [0.55 / n, 0.42 / n, 0.72 / n];
const sun = new THREE.DirectionalLight(0xffffff, 3.2); sun.position.set(...SUN.map((v) => v * 1000));
scene.add(sun, sun.target);
scene.add(new THREE.AmbientLight(0x8090a0, 0.15));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;
const shadows = createShadows({renderer, scene, sun, SUN});
const pool = createLightPool(scene);

// The stage turns so that the sun stands where a picture wants it.
const stage = new THREE.Group(); scene.add(stage);
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
  const c = cv.getContext('2d');
  c.fillStyle = 'rgb(98,96,93)'; c.fillRect(0, 0, 1024, 1024);
  let q = 7; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) { const k = 80 + rnd() * 34, r = 0.6 + rnd() * rnd() * 5; c.fillStyle = `rgba(${k},${k - 2},${k - 5},.5)`; c.beginPath(); c.arc(rnd() * 1024, rnd() * 1024, r, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({map: t, roughness: 1}));
  g.rotation.x = -Math.PI / 2; g.name = 'ground'; g.userData.noCast = true; stage.add(g);
}
/** A man in a suit, 1.8 m, for the scale. */
const man = new THREE.Group();
{
  const m = new THREE.MeshStandardMaterial({color: 0xd8dadc, roughness: 0.7});
  const add = (geo, y, x = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); man.add(o); };
  add(new THREE.SphereGeometry(0.15, 20, 14), 1.65); add(new THREE.CapsuleGeometry(0.2, 0.42, 6, 14), 1.18);
  for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.085, 0.72, 4, 10), 0.45, s * 0.11); add(new THREE.CapsuleGeometry(0.06, 0.55, 4, 10), 1.12, s * 0.28); }
  stage.add(man);
}
const crateGeo = new THREE.BoxGeometry(1.21, 1.21, 1.21), crates = [];
const COLORS = [0x3d6f8f, 0xb5642e, 0x4f7a4a, 0x8a8f96, 0xb99a3d, 0x6b4a7a];

const rig = createRig(scene), arms = createSeatHands(() => rig);
const cars = new Map();
function car(kind, livery) {
  const k = kind + livery;
  if (!cars.has(k)) { const v = buildVehicle(kind, livery); cars.set(k, v); stage.add(v.group); shadows.apply(scene); pool.adopt(scene); }
  for (const [q, v] of cars) v.group.visible = q === k;
  return cars.get(k);
}
export const STATE = {speed: 11.6, limit: 13.9, energy: 72, hull: 100, parts: {}, throttle: 0.4, brake: 0, reverse: false, handbrake: false, lights: true, engine: true, pitch: 0.035, roll: -0.02, heading: 214, road: 'Кольцевая дорога', dest: {name: 'Шахта «Тишина»', dist: 1240, turn: 24}, cargo: ['#3d6f8f', '#b5642e', null, '#4f7a4a', null, null], cargo_t: 2.4, temp: 41, turret: null, warn: [], t: 1};

let cam = [0, 0, 0], t = 1;
function draw() {
  t += 1;
  scene.updateMatrixWorld();
  pool.update();
  shadows.update(cam, 5, t * 10);
  renderer.info.reset();
  renderer.render(scene, camera);
  shadows.after();
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const bench = {
  LIVERIES,
  async shot(o) {
    const v = car(o.kind, o.livery ?? LIVERIES[o.kind][0]);
    const dirL = o.sun ?? [40, 12];
    // The sun's way in the stage: azimuth from ahead (−z) to the right, height.
    const a = dirL[0] * D, h = dirL[1] * D;
    const s = new THREE.Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
    const q = new THREE.Quaternion().setFromUnitVectors(s, new THREE.Vector3(...SUN));
    stage.quaternion.copy(q);
    man.visible = !!o.man; if (o.man) man.position.set(...o.man);
    v.damage(o.damage ?? 0, o.parts ?? {});
    for (const d of v.doors) d.set(o.doors?.[d.id] ?? 0);
    v.wheels.forEach((w, i) => { w.pivot.rotation.y = w.steer ? (o.steer ?? 0) * D : 0; w.spin.rotation.x = 0.3 * i; w.pivot.position.y = (w.y0 ??= w.pivot.position.y) + (o.travel?.[i] ?? 0); });
    if (v.turret) { v.turret.yaw.rotation.y = (o.yaw ?? 0) * D; v.turret.pitch.rotation.x = (o.pitch ?? 0) * D; v.turret.heat(o.heat ?? 0); }
    const L = {head: false, brake: false, tail: true, beacon: false, work: false, ...(o.lamps ?? {})};
    for (const k of Object.keys(L)) v.lamps[k](L[k]);
    v.engine(!!(o.engine ?? true));
    v.fill?.(o.fill ?? 0.7);
    v.dash.wake(!!o.seat); v.crew(o.who ?? (o.seat === 'driver' ? 2 : 0));
    if (o.seat) { v.dash.draw({...STATE, ...(o.s ?? {}), t: Math.random()}); await wait(120); v.dash.draw({...STATE, parts: {}, ...(o.s ?? {})}); }
    for (const c of crates) if (c) c.visible = false;
    (o.crates ?? []).forEach((on, i) => {
      if (!on || !v.crateSlots[i]) return;
      crates[i] ??= (() => { const m = new THREE.Mesh(crateGeo, new THREE.MeshStandardMaterial({color: COLORS[i % 6], roughness: 0.6})); stage.add(m); return m; })();
      crates[i].visible = true; crates[i].position.set(...v.crateSlots[i]);
    });
    // Eyes.
    let eye = o.cam, look = o.look ?? [0, 1.1, 0];
    if (o.seat) {
      const seat = v.seats.find((x) => x.id === o.seat); eye = seat.eye;
      const yaw = (o.gaze?.[0] ?? 0) * D, pitch = (o.gaze?.[1] ?? seat.look ?? -7) * D;
      look = [eye[0] + Math.sin(yaw) * Math.cos(pitch), eye[1] + Math.sin(pitch), eye[2] - Math.cos(yaw) * Math.cos(pitch)];
    }
    camera.fov = o.fov ?? (o.seat ? 75 : 40); camera.updateProjectionMatrix();
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...eye), new THREE.Vector3(...look), new THREE.Vector3(0, 1, 0));
    camera.quaternion.setFromRotationMatrix(m).premultiply(q);
    const e = new THREE.Vector3(...eye).applyQuaternion(q);
    stage.position.copy(e).negate(); cam = [0, 0, 0];
    v.lod(o.dist ?? new THREE.Vector3(...eye).length());
    // His own hands on the yoke or on the gun.
    for (let i = 0; i < 8; i++) { arms.hold(o.hands === false ? null : v.grips[o.seat] ?? null, 0.1); rig.step(0.1, 0, [0, 0]); rig.place([0, 0, 0], camera.quaternion, 0.1); }
    if (o.flash && v.turret) v.turret.flash();
    shadows.apply(scene);
    draw(); draw();
    return {calls: renderer.info.render.calls, triangles: renderer.info.render.triangles};
  },
  /** Builds as many vehicles as the moon has from the start, ms: all of them, and the longest one. */
  fleet() {
    const t0 = performance.now(), all = [];
    let most = 0;
    for (const [kind, livery, n] of [['rover', 'civil', 3], ['truck', 'water', 5], ['truck', 'cargo', 12], ['apc', 'army', 2], ['rover', 'guard', 3], ['buggy', 'rust', 5], ['apc', 'patrol', 4]]) for (let i = 0; i < n; i++) {
      const t = performance.now(); all.push(buildVehicle(kind, livery)); most = Math.max(most, performance.now() - t);
    }
    const ms = performance.now() - t0;
    for (const v of all) v.dispose();
    return {n: all.length, ms: Math.round(ms), most: Math.round(most)};
  },
  /** Calls the whole API of every kind and livery; returns what is wrong with it. */
  check() {
    const bad = [], say = (k, m) => bad.push(k + ': ' + m);
    const pt = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
    for (const [kind, liveries] of Object.entries(LIVERIES)) for (const livery of liveries) {
      const id = kind + '/' + livery, v = buildVehicle(kind, livery), truck = kind === 'truck', armed = kind === 'apc' || kind === 'buggy';
      try {
        if (!v.group?.isGroup) say(id, 'no group');
        if (v.wheels.length !== (truck ? 6 : 4)) say(id, `${v.wheels.length} wheels`);
        for (const w of v.wheels) if (!w.pivot?.isObject3D || !w.spin?.isObject3D || typeof w.steer !== 'boolean') say(id, 'a wheel without pivot, spin or steer');
        if (armed !== !!v.turret) say(id, 'turret');
        if (v.turret) { for (const f of ['yaw', 'pitch', 'muzzle']) if (!v.turret[f]?.isObject3D) say(id, 'turret.' + f); v.turret.flash(); v.turret.heat(1); v.turret.heat(0); }
        if (!v.doors.some((d) => d.id === 'hood')) say(id, 'no hood');
        for (const seat of ['driver', ...(armed ? ['gunner'] : [])]) if (v.grips[seat]?.length !== 2 || !v.grips[seat].every((g) => g.o?.isObject3D && g.r > 0)) say(id, 'grips of the ' + seat);
        for (const d of v.doors) { d.set(1); d.set(0.5); d.set(0); }
        for (const f of ['head', 'brake', 'tail', 'beacon', 'work']) { v.lamps[f](true); v.lamps[f](false); }
        for (const c of v.colliders) if (!pt(c.min) || !pt(c.max) || c.min.some((a, i) => a >= c.max[i]) || !['body', 'cell', 'step'].includes(c.kind)) say(id, 'collider ' + JSON.stringify(c));
        for (const p of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', ...(truck ? ['wheel_ml', 'wheel_mr'] : []), 'battery', 'motor', 'computer', 'cooler']) if (!v.parts[p] || !pt(v.parts[p].center) || !pt(v.parts[p].normal) || !v.parts[p].node?.isObject3D) say(id, 'part ' + p);
        for (const a of ['smoke', 'tow', 'charge', 'plate']) if (!pt(v.anchors[a])) say(id, 'anchor ' + a);
        if (!v.anchors.dust?.every(pt)) say(id, 'anchor dust');
        const cells = truck && livery !== 'water' ? 6 : kind === 'rover' ? 1 : 0;
        if (v.crateSlots.length !== cells || !v.crateSlots.every(pt)) say(id, `${v.crateSlots.length} crate slots`);
        for (const d of [5, 30, 100, 400, 5]) v.lod(d);
        // The driver's fists stay on the yoke and his arms reach them, however far it is turned.
        for (const who of [1, 2, 0, 1]) v.crew(who);
        for (const steer of [-0.6, 0, 0.6]) {
          for (const w of v.wheels) if (w.steer) w.pivot.rotation.y = steer;
          const bone = (n) => v.group.getObjectByName(n), A = new THREE.Vector3(), B = new THREE.Vector3();
          bone('car-ext').onBeforeRender(); bone('car-ext').onAfterRender(); v.group.updateMatrixWorld(true); // as if it was in the picture
          for (const [i, a] of head.kinds[kind === 'truck' && livery === 'water' ? 'tanker' : kind].crew.arms.entries()) {
            bone(a.fist).getWorldPosition(A); v.grips.driver[i].o.getWorldPosition(B);
            if (A.distanceTo(B) > 0.002) say(id, `the driver's fist is ${A.distanceTo(B).toFixed(3)} m from the yoke`);
            // The wrist at the end of the forearm against the wrist of the fist.
            A.set(...a.g).sub(B.set(...a.e)); bone(a.fore).localToWorld(A); B.set(...a.g).sub(new THREE.Vector3(...a.fistAt)); bone(a.fist).localToWorld(B);
            if (A.distanceTo(B) > 0.03) say(id, `the driver's arm ends ${A.distanceTo(B).toFixed(3)} m from his fist`);
          }
        }
        for (const w of v.wheels) w.pivot.rotation.y = 0;
        v.crew(0);
        const S = {...STATE, turret: armed ? {heat: 0.5, target: {name: 'Цель', dist: 180}} : null, warn: ['Мало заряда']};
        v.dash.draw(S); v.dash.wake(true); v.dash.draw(S); v.dash.draw({...S, dest: null, road: '', handbrake: true}); v.dash.wake(false);
        for (const k of [0, 0.4, 0.8, 1, 0]) v.damage(k, {wheel_fl: 0, battery: 0, motor: 30});
        v.damage(0); v.damage(0, {});
        v.group.updateMatrixWorld(true);
      } catch (e) { say(id, String(e.stack ?? e).split('\n').slice(0, 3).join(' | ')); }
      try { v.dispose(); } catch (e) { say(id, 'dispose: ' + e.message); }
    }
    // A number on a screen never loses its tail, and nothing leaves its field.
    for (const [kind, K] of Object.entries(head.kinds)) for (const q of K.screens) {
      const cv = document.createElement('canvas'); cv.width = Math.round(q.w * PPM); cv.height = Math.round(q.h * PPM);
      const c = cv.getContext('2d'), put = c.fillText.bind(c), r = {x: 0, y: 0, w: cv.width, h: cv.height};
      let now = '';
      c.fillText = (s, x, y) => {
        const m = c.getTransform(), w = c.measureText(s).width * m.a, x0 = m.a * x + m.e - (c.textAlign === 'right' ? w : c.textAlign === 'center' ? w / 2 : 0);
        if (m.b === 0 && (s.includes('…') || x0 < -1 || x0 + w > r.w + 1)) say(`${kind}/${q.id}`, `"${s}" ${s.includes('…') ? 'is cut' : 'leaves the screen'} at ${now}`);
        put(s, x, y);
      };
      for (const dist of [5, 990, 1240, 9940, 11420, 99400, 384000]) for (const speed of [0, 11.6, 41.6]) for (const far of [0, 1]) {
        now = `${dist} m, ${speed} m/s`;
        const side = [true, false, undefined][(dist / 5 | 0) % 3];
        drawScreen(c, q.id, r, {...STATE, speed, limit: 41.6, dest: far ? {name: 'Склад № 12 «Северный хребет»', dist, turn: 120} : null, road: 'Дорога 104 к карьеру', cargo_t: 14.4, temp: 104, pitch: -0.52, roll: 0.5, hull: 12, energy: 100,
          parts: {wheel_fl: 0, computer: 55, cooler: 8, battery: 100, motor: 30}, warn: far ? ['Колесо 3: давление 12 %', 'Б'] : [], t: 1, turret: K.turret ? {heat: 1, target: {name: 'Сурок 14', dist: Math.min(dist, 1500), foe: side}} : null}, kind, 0.4);
      }
    }
    return bad;
  },
  /** What one vehicle costs: the vehicle alone, no shadows, no ground. */
  measure(kind, livery) {
    const v = car(kind, livery), g = stage.getObjectByName('ground');
    shadows.set(false); g.visible = man.visible = false; for (const c of crates) if (c) c.visible = false;
    stage.quaternion.identity(); stage.position.set(0, -2, -14); camera.quaternion.identity(); camera.fov = 60; camera.updateProjectionMatrix();
    const r = {};
    v.damage(0, {});
    for (const [name, d] of [['near', 8], ['full', 24], ['mid', 100], ['far', 400]]) { v.lod(d); draw(); draw(); r[name] = {draws: renderer.info.render.calls, triangles: renderer.info.render.triangles}; }
    shadows.set(true); g.visible = true;
    return r;
  },
};
window.__bench = bench;
window.__ready = true;
