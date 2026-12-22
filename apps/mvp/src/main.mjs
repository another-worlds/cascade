// Cascade · MVP (Duet build): the playable page. Stage 1 — feel the scale in
// flight (ТЗ 01). One world (WORLD-4), no loading screens (WORLD-1), no
// teleport (WORLD-2), no pause (WORLD-3); the camera is always the body's
// eyes (BODY-1) and every interface sits on a device (BODY-3).
//
// Query: ?fixed=1 (time moves only through window.__mvp), ?debug (allows
// &start=station-deck|seat|orbit|moon-beacon|marker|city-pad|belt-pad: a debug warp,
// counted in the menu, ADR 0038), ?seed=N, ?lite=1, ?fov=N.
import * as THREE from 'three';
import {createView} from './game/view.mjs';
import {createGame} from './game/play.mjs';
import {createAutopilot} from './game/autopilot.mjs';
import {createVisor, createWristband, createMenu} from './devices.mjs';
import {createWork} from './work/index.mjs';
import {sub, norm, add, D2R} from './game/math.mjs';

const params = new URLSearchParams(location.search);
const FIXED = params.get('fixed') === '1';
const DEBUG = params.has('debug');

const status = document.createElement('div');
Object.assign(status.style, {position: 'fixed', left: '0', right: '0', bottom: '42px', textAlign: 'center', color: '#b9c6cc', font: '600 22px Inter, "DejaVu Sans", sans-serif'});
status.textContent = 'Ядро мира запускается…';
document.body.appendChild(status);

// ---- the core
const pkg = new URL('./pkg/', location.href).href;
const coreMod = await import(/* @vite-ignore */ pkg + 'cascade_web.js');
await coreMod.default({module_or_path: pkg + 'cascade_web_bg.wasm'});
const core = new coreMod.MvpWorld(Number(params.get('seed') ?? 205));
const places = JSON.parse(core.places());
status.remove();

// ---- settings (kept between visits)
let saved = {};
try { saved = JSON.parse(localStorage.getItem('cascade-mvp-settings') ?? '{}'); } catch { saved = {}; }
const settings = Object.assign({fov: 75, sens: 1, invertY: false, lite: false}, FIXED ? {} : saved);
if (params.get('lite') === '1') settings.lite = true;
if (params.get('fov')) settings.fov = Number(params.get('fov'));

// ---- view and devices
const view = createView(core, places, {fov: settings.fov, lite: settings.lite, preserve: FIXED});
const visor = createVisor();
const wrist = createWristband();
view.scene.add(wrist.group);
const devices = {visor, wrist};
const game = createGame({core, places, view, devices, settings, params});
const g = game.g;
const autopilot = createAutopilot(game);
const work = createWork({core, game, view, devices});
game.setWork(work);
g.awaitClick = !FIXED;
addStairPanels(view.ship);

const menu = createMenu(settings, (key) => {
  try { localStorage.setItem('cascade-mvp-settings', JSON.stringify(settings)); } catch { /* private mode */ }
  if (key === 'fov') view.setFov(settings.fov);
  if (key === 'lite') view.setLite(settings.lite);
});
view.setFov(settings.fov);

// ---- debug starts (a warp: only behind ?debug, ADR 0038)
const start = params.get('start');
if (DEBUG && start) debugStart(start);

function debugStart(name) {
  if (!DEBUG) return false;
  g.warps++;
  g.checks.log.push({t: +g.t.toFixed(2), ev: 'debug-warp', name});
  const seatNow = () => { game.sit(); for (let i = 0; i < 70; i++) game.step(1 / 60); };
  const moonNy = JSON.parse(core.beacons()).find((d) => d.id === 'moon_ny').pos;
  g.lastEye = null; g.frameNo = 0;
  if (name === 'station-deck' || name === 'city-pad' || name === 'belt-pad') {
    const place = {'city-pad': 'city', 'station-deck': 'station', 'belt-pad': 'belt_station'}[name];
    const pad = {'city-pad': 'city_pad_1', 'station-deck': 'station_pad_1', 'belt-pad': 'belt_pad_1'}[name];
    core.put_on_pad(place, pad);
    game.step(0);
    const f = g.frames[place];
    g.frame = f;
    const p = f.data.pads.find((x) => x.id === pad).center;
    g.body.pos = [p[0] + 1.5, p[1], p[2] - 13];
    g.body.yaw = 160 * D2R; g.body.pitch = -0.05;
  } else if (name === 'seat') {
    seatNow();
  } else if (name === 'orbit') {
    core.put_in_space([0, 1_000_000 + 300_000, 0], [0, 1, 0], [0, 0, -1]);
    game.step(0); seatNow();
  } else if (name === 'moon-beacon') {
    core.put_in_space(moonNy, [1, 0, 0], norm(sub(moonNy, [0, 60_000_000, 0])));
    game.step(0); seatNow();
  } else if (name === 'marker') {
    core.put_in_space(add(moonNy, [2200, 0, 0]), [1, 0, 0], [0, -1, 0]);
    game.step(0); seatNow();
  }
  g.lastEye = null; g.frameNo = 0;
  return true;
}

// ---- input
const canvas = view.renderer.domElement;
let locked = false;
let started = false;
canvas.addEventListener('click', () => { if (!locked) canvas.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) { started = true; g.awaitClick = false; g.hintUntil = g.t + 25; }
  menu.show(!locked && started);
  g.menuOpen = !locked && started;
  if (!locked) g.keys.clear();
});
addEventListener('mousemove', (e) => { if (locked) game.look(e.movementX, e.movementY); });
addEventListener('wheel', (e) => { if (locked) wheel(Math.sign(e.deltaY)); }, {passive: true});
addEventListener('mousedown', (e) => {
  if (!locked || e.button > 2) return;
  const code = `Mouse${e.button}`;
  if (!g.keys.has(code)) { g.keys.add(code); onPress(code); }
});
addEventListener('mouseup', (e) => { const code = `Mouse${e.button}`; g.keys.delete(code); work.release(code); });
addEventListener('contextmenu', (e) => { if (locked) e.preventDefault(); });
function wheel(d) { if (!work.wheel(d)) game.cycle(d); }
addEventListener('keydown', (e) => {
  if (!locked) return;
  if (['Tab', 'Space', 'ControlLeft', 'ControlRight', 'AltLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyF', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  g.keys.add(e.code);
  onPress(e.code);
});
addEventListener('keyup', (e) => {
  g.keys.delete(e.code);
  if (e.code === 'KeyB') onReleaseB();
  work.release(e.code);
});
addEventListener('blur', () => g.keys.clear());
// Ctrl (down) with W (forward) is Ctrl+W, which closes a tab: ask first once the game is on.
addEventListener('beforeunload', (e) => { if (started && !FIXED) { e.preventDefault(); e.returnValue = ''; } });

function onPress(code) {
  if (code === 'Tab') { wrist.toggle(); game.updateDevices(0, true); return; }
  if (!g.seated) {
    if (code === 'KeyE' && game.act()) return;
    work.press(code);
    return;
  }
  if (work.press(code)) return;
  if (code === 'KeyY') game.stand();
  if (code === 'KeyN') game.toggleGear();
  if (code === 'KeyC') game.toggleCoupled();
  if (code === 'KeyL') game.mark();
  if (code === 'BracketRight') game.cycle(1);
  if (code === 'BracketLeft') game.cycle(-1);
  if (code === 'KeyB') { g.bHeld = 0; g.bFired = false; }
}
function onReleaseB() {
  if (g.seated && !g.bFired && g.bHeld < 1.0) game.toggleQt();
  g.bHeld = 0; g.bFired = false;
}

// ---- the loop
let lastSeated = false;
function frame(dt, {render = true} = {}) {
  const auto = autopilot.tick(dt) ?? {};
  game.step(dt, {walk: auto.walk, autopilot: auto.flight ? {flight: auto.flight} : null});
  work.step(dt);
  // Hold the right mouse button on foot: a narrower field of view (BODY-3: closer to a screen is a narrower view, not a moved camera).
  const fovWant = g.keys.has('Mouse2') && !(g.seated && work.mining.M.on) ? Math.min(40, settings.fov) : settings.fov;
  if (Math.abs(view.camera.fov - fovWant) > 0.05) view.setFov(view.camera.fov + (fovWant - view.camera.fov) * Math.min(1, dt * 10));
  if (g.seated && !lastSeated) game.onSat();
  lastSeated = g.seated;
  if (render) draw(dt);
  else { game.updateDevices(dt); wrist.update(game.camera().q, dt); work.animate(dt); }
}
function draw(dt, budget = 0) {
  const cam = game.camera();
  view.place(cam.eye, cam.q, game.ship, g.t);
  work.draw(cam.eye, cam.q, dt);
  wrist.update(cam.q, dt);
  game.updateDevices(dt, dt === 0);
  view.updateSky(cam.eye, budget);
  view.render();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  frame(dt);
  requestAnimationFrame(loop);
}
if (!FIXED) requestAnimationFrame((t) => { last = t; loop(t); });
else draw(0, 64);

// Menu info: the debug warps count.
setInterval(() => menu.info(`Отладочных переносов: ${g.warps}${DEBUG ? ' (режим отладки)' : ''}`), 500);

// ---- the test API (route bot and pictures)
window.__mvp = {
  /** Hold keys ({KeyW: true, ...}) and add mouse movement ({dx, dy}). */
  input(o = {}) {
    for (const [k, v] of Object.entries(o)) {
      if (k === 'dx' || k === 'dy') { game.look(k === 'dx' ? v : 0, k === 'dy' ? v : 0); continue; }
      if (v) { if (!g.keys.has(k)) { g.keys.add(k); onPress(k); } } else if (g.keys.has(k)) { g.keys.delete(k); if (k === 'KeyB') onReleaseB(); work.release(k); }
    }
  },
  /** Run the world for `seconds` with a fixed dt; draw only at the end if asked. */
  advance(seconds, {dt = 1 / 60, render = false} = {}) {
    const n = Math.max(1, Math.round(seconds / dt));
    for (let i = 0; i < n; i++) frame(dt, {render: false});
    if (render) draw(0);
    return this.brief();
  },
  /** Run until the autopilot's task is done (or `max` seconds). */
  runTask(max = 600, {dt = 1 / 60} = {}) {
    let t = 0;
    while (!autopilot.done && t < max) { frame(dt, {render: false}); t += dt; }
    return {t: +t.toFixed(2), status: autopilot.status(), brief: this.brief()};
  },
  /** Run until a condition (a JS expression over s = ship, g) holds. */
  runUntil(expr, max = 120, {dt = 1 / 60} = {}) {
    const f = new Function('s', 'g', 'api', `return (${expr});`);
    let t = 0;
    while (t < max) { frame(dt, {render: false}); t += dt; if (f(game.ship, g, this)) return {ok: true, t: +t.toFixed(2), brief: this.brief()}; }
    return {ok: false, t: +t.toFixed(2), brief: this.brief()};
  },
  /** Render n frames (LOD and textures converge) without moving time. */
  settle(n = 6) {
    for (let i = 0; i < n; i++) draw(0, 64);
    return view.stats();
  },
  state() {
    const s = game.ship;
    return {
      frame: g.frame.id, bodyPos: g.body.pos.slice(), eyeWorld: game.eyeWorld(), seated: g.seated, t: g.t,
      ship: s, mode: s.mode, qt: JSON.parse(core.log()), money: JSON.parse(core.state()).wallet,
      checks: g.checks, warps: g.warps, visor: visor.lines, stats: view.stats(),
    };
  },
  brief() {
    const s = game.ship;
    return {t: +g.t.toFixed(2), frame: g.frame.id, seated: g.seated, mode: s.mode, alt: Math.round(s.altitude), speed: +s.speed.toFixed(1),
      body: g.body.pos.map((x) => +x.toFixed(2)), ship: s.pos.map((x) => Math.round(x)), task: autopilot.status()};
  },
  look(yawDeg, pitchDeg) {
    if (g.seated) { g.head.yaw = yawDeg * D2R; g.head.pitch = pitchDeg * D2R; } else { g.body.yaw = yawDeg * D2R; g.body.pitch = pitchDeg * D2R; }
  },
  sit: () => game.sit(), stand: () => game.stand(), act: () => game.act(), mark: () => game.mark(),
  engage: () => game.engage(), cancel: () => game.cancel(), select: (id) => game.selectById(id), toggleQt: () => game.toggleQt(),
  /** Turn the eyes to a system point (the bot's mouse): the body, or the head in the seat. */
  lookAt(p) {
    const eye = game.eyeWorld();
    const d = norm(sub(p, eye));
    if (g.seated) { const l = g.frame.dirToLocal(d); g.head.yaw = Math.atan2(-l[0], -l[2]); g.head.pitch = Math.asin(Math.max(-1, Math.min(1, l[1]))); return; }
    const l = g.frame.dirToLocal(d);
    g.body.yaw = Math.atan2(-l[0], -l[2]);
    g.body.pitch = Math.asin(Math.max(-1, Math.min(1, l[1])));
  },
  wheel: (d) => wheel(d),
  autopilot, game, core, view, places, work,
  wrist: (v) => { wrist.toggle(v); game.updateDevices(0, true); },
  menu: (v) => { menu.show(v); g.menuOpen = !!v; },
  setFov: (f) => view.setFov(f),
  debugStart: (n) => debugStart(n),
};
window.__mvpReady = true;

// ---- the stair buttons by the crew door (inside and outside)
function addStairPanels(ship) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#1d2024'; x.fillRect(0, 0, 128, 160);
  x.fillStyle = '#e8752a'; x.fillRect(14, 14, 100, 92);
  x.fillStyle = '#1d2024';
  x.beginPath(); x.moveTo(64, 28); x.lineTo(94, 56); x.lineTo(34, 56); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(64, 92); x.lineTo(94, 64); x.lineTo(34, 64); x.closePath(); x.fill();
  x.fillStyle = '#eef3f6'; x.font = '700 34px Inter, "DejaVu Sans", sans-serif'; x.textAlign = 'center'; x.fillText('ТРАП', 64, 146);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.4, roughness: 0.5});
  const side = new THREE.MeshStandardMaterial({color: 0x1d2024, roughness: 0.5});
  const mats = [side, side, side, side, face, side];
  const geo = new THREE.BoxGeometry(0.13, 0.16, 0.02);
  // Inside: on the vestibule's front wall to starboard of the door, facing aft.
  const inside = new THREE.Mesh(geo, mats);
  inside.position.set(0.62, -1.25, -6.96);
  // Outside: on the front face beside the door, facing forward.
  const outside = new THREE.Mesh(geo, mats);
  outside.position.set(0.85, -2.55, -7.04);
  outside.rotation.y = Math.PI;
  ship.group.add(inside, outside);
}
