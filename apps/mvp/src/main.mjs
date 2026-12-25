// Cascade · MVP (Duet build): the playable page. Stage 1 — feel the scale in
// flight (ТЗ 01). One world (WORLD-4), no loading screens (WORLD-1), no
// teleport (WORLD-2), no pause (WORLD-3); the camera is always the body's
// eyes (BODY-1) and every interface sits on a device (BODY-3).
//
// Query: ?fixed=1 (time moves only through window.__mvp), ?debug (the
// debugger in the Esc menu, and &jump=<id> — or the older &start= names — a
// debug warp counted by the core, ADR 0038; src/debug.mjs), ?story=<id> (a
// story of the district from its beginning, as the start screen opens it),
// ?seed=N, ?lite=1, ?fov=N.
import * as THREE from 'three';
import {createView} from './game/view.mjs';
import {breathe} from './game/prepare.mjs';
import {createGame} from './game/play.mjs';
import {createAutopilot} from './game/autopilot.mjs';
import {createVisor, createWristband, createMenu} from './devices.mjs';
import {createWork} from './work/index.mjs';
import {createDebug} from './debug.mjs';
import {createWorldScreen} from './world-screen.mjs';
import {createHints} from './hints.mjs';
import {createNav} from './nav.mjs';
import {createSound} from './sound.mjs';
import {createHome} from './home.mjs';
import {createTram} from './tram.mjs';
import {createRegion} from './region/index.mjs';
import {createCockpit} from './cockpit/index.mjs';
import {createStart} from './start.mjs';
import {loadModels} from './models.mjs';
import {loadKits} from './kit.mjs';
import {loadCases} from './cases.mjs';
import {loadPeople} from './people.mjs';
import {loadVehicles} from './region/vehicle-models.mjs';
import {loadLooks} from './region/look2.mjs';
import {buildPirateShip} from './work/pirate.mjs';
import {sub, norm, qunrot, D2R} from './game/math.mjs';

const params = new URLSearchParams(location.search);
const FIXED = params.get('fixed') === '1';
const DEBUG = params.has('debug');

const status = document.createElement('div');
Object.assign(status.style, {position: 'fixed', zIndex: 21, left: '0', right: '0', top: '38vh', textAlign: 'center', whiteSpace: 'pre-line', pointerEvents: 'none', color: '#c7d3d8', font: '600 24px/36px Inter, "Segoe UI", "DejaVu Sans", sans-serif'});
status.textContent = 'Мир просыпается…';
document.body.appendChild(status);
// The picture's canvas is there from the first moment: a card picked early takes the pointer at once, while the click still counts.
const canvas = document.createElement('canvas');
document.body.prepend(canvas);
let locked = false, started = false, ready = false, picked = null, start = null, region = null, sound = null;
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!ready && !locked && picked) { picked = null; start.wait(null); } // Esc: another card, please
});
addEventListener('keydown', (e) => { if (!ready && start?.open && !e.repeat && start.key(e.code)) e.preventDefault(); });

// ---- the core
const pkg = new URL('./pkg/', location.href).href;
const coreMod = await import(/* @vite-ignore */ pkg + 'cascade_web.js');
await coreMod.default({module_or_path: pkg + 'cascade_web_bg.wasm'});
const core = new coreMod.MvpWorld(Number(params.get('seed') ?? 205));
const places = JSON.parse(core.places());

// ---- the start screen: the free day and the stories (start.mjs). It is there
// before the world, which is made behind it part by part.
const startAt = params.get('jump') ?? params.get('start'), story = params.get('story');
const firstList = JSON.parse(core.region_state())?.story?.list ?? [];
start = createStart({stories: () => region?.st.story?.list ?? firstList, onPick: pick, onClose: () => openStart(false, false), onBack: () => { picked = null; document.exitPointerLock?.(); }});
if (!FIXED && !(DEBUG && startAt)) {
  if (!story) start.show(true, true);
  else start.wait(story, false);
  if (start.open) status.style.display = 'none';
}
/** A card: at once when the world is there, else as soon as it is. */
function pick(id) {
  if (ready) { play(id); return; }
  picked = id;
  start.wait(id);
  take();
}
/** The pointer goes to the game (after a click or a key; otherwise the browser says no, and the visor asks for a click). */
function take() { if (!FIXED && !locked) canvas.requestPointerLock?.()?.catch?.(() => {}); }

// How far the world is: every part that is made moves the bar (their number is known beforehand).
const PARTS = Object.values(places).filter((P) => P?.frame).length + 9;
let made = 0;
const far = (k, words) => { if (start.open) start.progress(k, words); else status.textContent = `Мир просыпается\n${words}`; };
/** Between two parts of the world the page answers and paints. Without words: inside a part. */
const pause = FIXED ? null : async (words) => { if (words) { made++; performance.mark(`start:part ${words}`); far(0.04 + 0.7 * made / PARTS, `Мир просыпается: ${words}`); } await breathe(); };
far(0.01, 'Мир просыпается: модели');
await Promise.all([loadModels(), loadKits(), loadCases(), loadPeople(), loadVehicles(), loadLooks()]);
performance.mark('start:models');

// ---- settings (kept between visits)
let saved = {};
try { saved = JSON.parse(localStorage.getItem('cascade-mvp-settings') ?? '{}'); } catch { saved = {}; }
const settings = Object.assign({fov: 75, sens: 1, invertY: false, lite: false, volume: 60, volAmb: 80, volSfx: 90}, FIXED ? {} : saved);
if (params.get('lite') === '1') settings.lite = true;
if (params.get('fov')) settings.fov = Number(params.get('fov'));

// ---- view and devices
const view = await createView(core, places, {fov: settings.fov, lite: settings.lite, preserve: FIXED, canvas, pause});
performance.mark('start:places');
const visor = createVisor();
const wrist = createWristband();
view.scene.add(wrist.group);
const devices = {visor, wrist};
const game = createGame({core, places, view, devices, settings, params});
const g = game.g;
const autopilot = createAutopilot(game);
const work = createWork({core, game, view, devices});
game.setWork(work);
// The moon's district: trade, roads, vehicles, things in hand, law, stories (GAMEPLAY.md).
region = await createRegion({core, game, view, devices, work, places, pause});
game.setRegion(region);
work.W.region = region;
performance.mark('start:region');
// The cockpit: instruments, controls, the dispatcher, the ship's answers (cockpit/*).
const cockpit = createCockpit({core, game, view, devices, work, settings});
g.awaitClick = !FIXED;
addStairPanels(view.ship);
// Help, the map and sound (Alex, 2026-12-22): context keys in the cockpit and
// the wristband nudge when stuck (hints.mjs), the wristband's apps and map
// with the target the guide signs show (nav.mjs, wrist/).
const hints = createHints({game, work, view, devices, persist: !FIXED});
const nav = createNav({core, game, view, places, devices, work, region, settings});
game.setNav(nav);
// The day starts in the apartment (showcase, Alex 2026-12-22): wake on the
// bed, coffee, the lift down to the street (home.mjs).
const home = createHome({game, view, places, work});
game.setHome(home);
// The train round the port (showcase stage 10, tram.mjs).
const tram = createTram({game, view});
game.setTram(tram);
// Sound for the whole route and the work (showcase stage 4, sound.mjs,
// audio/*): WebAudio only, started by the first click.
sound = createSound(settings, {game, work, view, home, tram, hints, devices, places});

const menu = createMenu(settings, (key) => {
  if (key === 'hints-reset') { hints.reset(); return; }
  if (key === 'stories') { openStart(!started); return; }
  try { localStorage.setItem('cascade-mvp-settings', JSON.stringify(settings)); } catch { /* private mode */ }
  if (key === 'fov') view.setFov(settings.fov);
  if (key === 'lite') view.setLite(settings.lite);
});
view.setFov(settings.fov);

// ---- the debugger (ADR 0038): only behind ?debug; ?jump=<id> (or the older ?start=)
const jumps = createDebug({core, game, view, work, devices, autopilot, home, region, tram});
const debug = DEBUG ? jumps : null;
/** The debugger's screen «Мир»: how the world lives without the player. */
const world = debug && region ? createWorldScreen({core, region, places, travel: debug.travel, leave: () => { if (start.open) openStart(true, false); showMenu(false); take(); }}) : null;
if (world) debug.ui.onWorld = () => world.show(true);
function showMenu(v) {
  if (v && start.open) return;
  menu.show(v);
  debug?.ui.show(v);
  g.menuOpen = !!v;
}
if (debug) {
  // The settings go left, the debugger beside them.
  Object.assign(menu.root.style, {left: '40px', transform: 'translateY(-50%)'});
  debug.onPick = (id) => {
    debugStart(id);
    showMenu(false);
    take();
  };
}
function openStart(asNew, v = true) {
  if (v) showMenu(false);
  start.show(v, asNew);
  g.startOpen = v;
  g.menuOpen = v;
  if (!v && !asNew) showMenu(true);
}
/** A card of the start screen: at once on a fresh world, else in a new one. */
function play(id) {
  if (started) {
    const q = new URLSearchParams(location.search);
    for (const k of ['jump', 'start', 'story']) q.delete(k);
    q.set('story', id);
    started = false; // the player has said yes: no second question from the browser
    location.search = q.toString();
    return;
  }
  if (id !== 'day') jumps.jump(`story-${id}`);
  start.show(false);
  g.startOpen = false; g.menuOpen = false;
  if (!FIXED) { take(); sound.start(); }
}
if (DEBUG && startAt) debugStart(startAt);
else if (story && story !== 'day' && jumps.jump(`story-${story}`)) { /* the story's first step */ } else {
  home?.startDay();
  if (start.open && !story) { g.startOpen = true; g.menuOpen = true; }
}

function debugStart(name) {
  if (!debug) return false;
  return debug.jump(name);
}

// ---- input
canvas.addEventListener('click', () => { if (!ready) return; take(); if (!FIXED) sound.start(); });
document.addEventListener('pointerlockchange', () => {
  if (!ready) return; // the listener at the top of the page has it until then
  if (locked) taken();
  showMenu(!locked && started);
  if (!locked) g.keys.clear();
});
/** The pointer is the game's: the play is on. */
function taken() { started = true; g.awaitClick = false; g.hintUntil = g.t + 25; }
addEventListener('mousemove', (e) => { if (locked && ready) game.look(e.movementX, e.movementY); });
addEventListener('wheel', (e) => { if (locked && ready) wheel(Math.sign(e.deltaY)); }, {passive: true});
addEventListener('mousedown', (e) => {
  if (!locked || !ready || e.button > 2) return;
  const code = `Mouse${e.button}`;
  if (!g.keys.has(code)) { g.keys.add(code); onPress(code); }
});
addEventListener('mouseup', (e) => { const code = `Mouse${e.button}`; g.keys.delete(code); region?.release(code); work.release(code); });
addEventListener('contextmenu', (e) => { if (locked) e.preventDefault(); });
function wheel(d) {
  hints.activity();
  hints.used('Wheel');
  if (nav.wheel(d)) return;
  if (!g.seated && region?.wheel(d)) return;
  if (!work.wheel(d) && !cockpit.wheel(d)) game.cycle(d);
}
addEventListener('keydown', (e) => {
  if (!ready) return;
  if (world && e.code === 'F8') { e.preventDefault(); if (locked) document.exitPointerLock?.(); world.show(!world.open); return; }
  if (world?.open && world.key(e.code)) { e.preventDefault(); return; }
  if (!locked) {
    if (start.open ? start.key(e.code) : debug?.ui.open && debug.ui.key(e.code)) e.preventDefault();
    return;
  }
  if (['Tab', 'Space', 'AltLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyF', 'KeyV', 'KeyX', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  g.keys.add(e.code);
  onPress(e.code);
});
addEventListener('keyup', (e) => {
  g.keys.delete(e.code);
  if (e.code === 'KeyB') onReleaseB();
  region?.release(e.code);
  work.release(e.code);
});
addEventListener('blur', () => g.keys.clear());
// Ctrl+W closes a tab (down is on V now, not Ctrl, but a stray Ctrl+W still asks first once the game is on).
addEventListener('beforeunload', (e) => { if (started && !FIXED) { e.preventDefault(); e.returnValue = ''; } });

function onPress(code) {
  hints.activity();
  hints.used(code);
  if (code === 'Tab') { wrist.toggle(); game.updateDevices(0, true); return; }
  // While the wristband is up its panel takes the keys it knows (wrist/index.mjs).
  if (nav.press(code)) return;
  if (!g.seated) {
    if (g.pose) { region?.press(code); return; }
    if (code === 'KeyE' && game.act()) return;
    if (region?.press(code)) return;
    if (code === 'KeyC') { g.crouch = !g.crouch; return; }
    work.press(code);
    return;
  }
  if (cockpit.press(code)) return;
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
/** How many times the sight of the weapon in the hands brings nearer. */
const sightZoom = () => (work.fight?.carbine ? work.fight.zoom : region?.arms?.zoom) ?? 1;
function frame(dt, {render = true} = {}) {
  const auto = autopilot.tick(dt) ?? {};
  game.step(dt, {walk: auto.walk, autopilot: auto.flight ? {flight: auto.flight} : null});
  work.step(dt);
  region?.step(dt);
  cockpit.step(dt);
  nav.step();
  hints.step(dt);
  sound.update(dt);
  // Hold the right mouse button on foot: a narrower field of view (BODY-3: closer to a screen is a narrower view, not a moved camera).
  g.fovBase = settings.fov;
  const fovWant = g.keys.has('Mouse2') && !region?.free?.offered && !(g.seated && work.mining.M.on) ? Math.min(sightZoom() > 1 ? 2 * Math.atan(Math.tan(0.6545) / sightZoom()) * 57.2958 : 40, settings.fov) : settings.fov + (g.fovAdd ?? 0);
  if (Math.abs(view.camera.fov - fovWant) > 0.05) view.setFov(view.camera.fov + (fovWant - view.camera.fov) * Math.min(1, dt * 10));
  if (g.seated && !lastSeated) game.onSat();
  lastSeated = g.seated;
  if (render) draw(dt);
  else { game.updateDevices(dt); wrist.update(game.camera().q, dt); work.animate(dt); region?.animate(dt); }
}
function draw(dt, budget = 0) {
  const cam = game.camera();
  view.place(cam.eye, cam.q, game.ship, g.t);
  work.draw(cam.eye, cam.q, dt);
  region?.draw(cam.eye, cam.q, dt);
  cockpit.draw(cam.eye, cam.q, dt);
  wrist.update(cam.q, dt);
  game.updateDevices(dt, dt === 0);
  view.updateSky(cam.eye, budget);
  view.render();
}

// Every shader, texture and mesh of the world goes to the card now, before the first frame.
{ const cam = game.camera(); view.place(cam.eye, cam.q, game.ship, g.t); }
performance.mark('start:warm');
await pause?.('последние штрихи');
// The pirate comes into the world in the middle of a flight: its shaders are built now, not then (ADR 0057).
const later = buildPirateShip().group;
view.scene.add(later);
await view.warm(pause && (async (k) => { far(0.74 + 0.26 * k, 'Мир просыпается: последние штрихи'); await breathe(); }));
later.removeFromParent();
performance.mark('start:ready');
ready = true;
start.progress(1);
status.remove();
if (picked) play(picked);
else if (story && !FIXED && start.open) { start.show(false); g.startOpen = false; g.menuOpen = false; }
if (locked) taken();

let last = performance.now();
const faults = new Map(); // message → how often; one broken part never stops the picture
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  try { frame(dt); } catch (e) {
    const n = (faults.get(e.message) ?? 0) + 1;
    faults.set(e.message, n);
    if (n === 1) console.error(e);
  }
}
if (!FIXED) requestAnimationFrame((t) => { last = t; loop(t); });
else draw(0, 64);

// Menu info: the debug warps count.
function menuInfo() {
  menu.info(`Отладочных переносов: ${g.warps}${DEBUG ? ' (режим отладки)' : ''}`);
  debug?.ui.count(g.warps);
}
setInterval(menuInfo, 500);

// ---- the test API (route bot and pictures)
window.__mvp = {
  /** Hold keys ({KeyW: true, ...}) and add mouse movement ({dx, dy}). */
  input(o = {}) {
    for (const [k, v] of Object.entries(o)) {
      if (k === 'dx' || k === 'dy') { game.look(k === 'dx' ? v : 0, k === 'dy' ? v : 0); continue; }
      if (v) { if (!g.keys.has(k)) { g.keys.add(k); onPress(k); } } else if (g.keys.has(k)) { g.keys.delete(k); if (k === 'KeyB') onReleaseB(); region?.release(k); work.release(k); }
    }
  },
  /** Run the world for `seconds` with a fixed dt; draw only at the end if asked. */
  advance(seconds, {dt = 1 / 60, render = false} = {}) {
    const n = Math.max(1, Math.round(seconds / dt));
    for (let i = 0; i < n; i++) frame(dt, {render: false});
    if (render) draw(0);
    return this.brief();
  },
  /** One frame exactly as the live loop runs it: the step and the draw. */
  liveFrame: (dt = 1 / 60) => frame(dt),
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
  /** Draw one frame and count the draws by object name (for the draw-call budget). */
  drawBreakdown(top = 16) {
    const counts = {};
    const hooked = [];
    view.scene.traverse((o) => {
      if (!o.isMesh && !o.isPoints && !o.isLine) return;
      let k = o.name || o.parent?.name || '';
      for (let p = o.parent; !k && p; p = p.parent) k = p.name;
      const prev = o.onBeforeRender;
      o.onBeforeRender = function (...a) { counts[k] = (counts[k] ?? 0) + 1; return prev.apply(this, a); };
      hooked.push([o, prev]);
    });
    draw(0, 0);
    for (const [o, prev] of hooked) o.onBeforeRender = prev;
    return {calls: view.stats().calls, top: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, top)};
  },
  state() {
    const s = game.ship;
    return {
      frame: g.frame.id, bodyPos: g.body.pos.slice(), eyeWorld: game.eyeWorld(), seated: g.seated, t: g.t,
      ship: s, mode: s.mode, qt: JSON.parse(core.log()), money: JSON.parse(core.state()).wallet,
      checks: g.checks, warps: g.warps, visor: visor.lines, stats: view.stats(),
    };
  },
  /** The visor's two lines now (for the film of the route). */
  visorLines: () => visor.lines,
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
    if (g.pose?.kind === 'kneel') { const l = qunrot(g.pose.q, g.frame.dirToLocal(d)); g.head.yaw = Math.atan2(-l[0], -l[2]); g.head.pitch = Math.asin(Math.max(-1, Math.min(1, l[1]))); return; }
    const l = g.frame.dirToLocal(d);
    if (g.pose) { // a seat, a bed, a knee: the head turns within its limits
      const v = g.pose.q ? qunrot(g.pose.q, l) : l, L = g.pose.limits ?? {yaw: 2, up: 1.2, down: 1.05};
      g.head.yaw = Math.max(-L.yaw, Math.min(L.yaw, Math.atan2(-v[0], -v[2]))); g.head.pitch = Math.max(-L.down, Math.min(L.up, Math.asin(Math.max(-1, Math.min(1, v[1])))));
      return;
    }
    g.body.yaw = Math.atan2(-l[0], -l[2]);
    g.body.pitch = Math.asin(Math.max(-1, Math.min(1, l[1])));
  },
  wheel: (d) => wheel(d),
  /** Sound: what plays now (voices with gain and pitch, one-shots of the last `window` s). */
  audio: (window = 3) => sound.list(window),
  /** Start the live audio context (as the first click does). */
  audioStart: () => { sound.start(); return sound.running; },
  /**
   * Render `seconds` of the mix offline (OfflineAudioContext), advancing the
   * world with dt between render quanta (advance: false — only the sound).
   * Returns peak, RMS, NaN and clipped counts, snapshots of the voices and a
   * base64 WAV (tools/audio-check.mjs).
   */
  audioRender: ({seconds = 3, advance = true, dt = 1 / 30, sampleRate = 44100} = {}) =>
    sound.render({seconds, dt, sampleRate, step: advance ? (d) => frame(d, {render: false}) : null}),
  autopilot, game, core, view, places, work, nav, hints, sound, home, tram, region, cockpit,
  wrist: (v) => { wrist.toggle(v); game.updateDevices(0, true); },
  menu: (v) => { showMenu(v); menuInfo(); },
  /** The start screen: open it, pick a card, play a story. */
  start: {open: (asNew = true) => openStart(asNew), pick: (id) => start.pick(id), ids: () => start.ids(), get shown() { return start.open; }},
  /** Press the Esc menu's «show the hints again» button. */
  resetHints: () => menu.resetHints(),
  setFov: (f) => view.setFov(f),
  debugStart: (n) => debugStart(n),
  /** The debugger (only with ?debug): its entries, a jump, a click on an entry of the menu. */
  debug: debug && {
    list: () => debug.list(),
    groups: () => debug.groupList(),
    jump: (id) => debugStart(id),
    last: () => debug.last,
    /** Open the menu and click the entry, as a player does. */
    click(id) { showMenu(true); menuInfo(); const el = debug.ui.select(id); if (!el) return null; el.click(); return debug.last; },
    key: (code) => debug.ui.key(code),
  },
  /** The debugger's screen «Мир». */
  world,
};
window.__mvpReady = true;

// ---- the stair buttons by the crew door (inside and outside)
function addStairPanels(ship) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const x = c.getContext('2d', {willReadFrequently: true});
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
