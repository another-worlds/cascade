// Bench for the planet, moon, sky, clouds, stars and belt (planet.mjs,
// sky.mjs, belt.mjs). Views: ?view=ground | ground-up | climb | orbit |
// station | moon-approach | moon-far | belt. Extra: &exposure=1.0 &tau=8
// &hud=0. The frame time, draw calls and triangles go to the console.
import * as THREE from 'three';
import {createBody, createAtmosphere, createClouds, createStars, SUN_DIR} from '../src/planet.mjs';
import {createBelt} from '../src/belt.mjs';

const params = new URLSearchParams(location.search);
const view = params.get('view') ?? 'orbit';
const hud = document.getElementById('hud');
const R = 1_000_000;
const MOON_C = [0, 60_000_000, 0];
const STATION = [0, R + 405_000, 0];

const renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true});
renderer.toneMapping = params.get('tm') === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 1e12);
const scene = new THREE.Scene();
scene.background = params.get('bg') ? new THREE.Color(1, 0, 1) : new THREE.Color(0, 0, 0);

function resize() {
  // The 3D is drawn at 1080 lines whatever the window (ADR 0014).
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(1080 / h);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
// Views: camera position (system frame), where it looks, its up.
const SE = norm([0.6, 0, 0.8]);
const VIEWS = {
  'ground': {pos: [0, R + 21.7, 0], dir: norm([SE[0], 0.07, SE[2]]), up: [0, 1, 0], exposure: 1.0},
  'ground-up': {pos: [0, R + 21.7, 0], dir: [0, 1, 0], up: [0, 0, -1], exposure: 1.0},
  'climb': {pos: [-9000, R + 20_000, 16_000], dir: norm([0.45, -0.62, -0.62]), up: [0, 1, 0], exposure: 1.0},
  'orbit': {pos: [0, R + 500_000, 0], dir: norm([-0.72, -0.75, 0.3]), up: [0, 1, 0], exposure: 1.0},
  'station': {pos: STATION, dir: [0, -1, 0], up: [0, 0, -1], exposure: 1.0},
  'moon-approach': {pos: [0, MOON_C[1] - 1_200_000, 0], dir: norm([0.12, 1, 0.05]), up: [0, 0, 1], exposure: 1.0},
  'moon-far': {pos: STATION, dir: [0, 1, 0], up: [0, 0, -1], exposure: 1.0},
  'belt': {pos: [0, 59_400_000, 0], dir: norm([1, 0.62, 0.04]), up: [0, 0, 1], exposure: 1.0},
  // Close to the largest rock near the belt beacon (placed once the core is up).
  'belt-rock': {pos: [0, 59_400_000, 0], dir: [1, 0, 0], up: [0, 0, 1], exposure: 1.0},
};
const V = VIEWS[view] ?? VIEWS.orbit;
const cameraWorld = V.pos.slice();
renderer.toneMappingExposure = Number(params.get('exposure') ?? V.exposure);
camera.up.set(...V.up);
camera.position.set(0, 0, 0);
camera.lookAt(...V.dir);
camera.updateMatrixWorld();

const pkgUrl = '../pkg/cascade_web.js';
const core = await import(/* @vite-ignore */ pkgUrl);
await core.default();
const world = new core.MvpWorld(205);

const tau = Number(params.get('tau') ?? 8);
if (view === 'belt' || view === 'belt-rock') {
  // Mark the three nearest rocks so their beacons show.
  const rocks = JSON.parse(world.rocks_near(...V.pos, 40_000));
  for (const r of rocks.slice(0, 3)) world.act(JSON.stringify({kind: 'mark_toggle', rock: r.id, actor_pos: r.center}));
  if (view === 'belt-rock') {
    const big = rocks.reduce((a, b) => (b.radius > a.radius ? b : a));
    world.act(JSON.stringify({kind: 'mark_toggle', rock: big.id, actor_pos: big.center}));
    const r = big.radius;
    cameraWorld[0] = big.center[0] - 3.2 * r; cameraWorld[1] = big.center[1] - 1.2 * r; cameraWorld[2] = big.center[2] + 0.8 * r;
    camera.lookAt(3.2 * r, 1.2 * r, -0.8 * r);
    camera.updateMatrixWorld();
    console.log(`belt-rock: ${big.id} ${big.kind} r=${r.toFixed(1)} m`);
  }
}
const atmo = createAtmosphere(R, 100_000, SUN_DIR, {density: Number(params.get('density') ?? 0.4)});
atmo.addOccluder({centre: MOON_C, radius: 300_000});
const tb = performance.now();
const debug = Number(params.get('debug') ?? 0);
const planet = createBody(world, 0, {atmosphere: atmo, tau, debug});
const moon = createBody(world, 1, {atmosphere: atmo, tau});
const clouds = createClouds(atmo);
const stars = createStars(atmo);
const belt = createBelt(world, {atmosphere: atmo});
console.log(`build roots ${(performance.now() - tb).toFixed(0)} ms`);
scene.add(planet.group, moon.group, atmo.group, clouds.group, stars.group, belt.group);
// &hide=planet,moon,sky,clouds,stars,belt to measure what each costs.
const hide = new Set((params.get('hide') ?? '').split(',').filter(Boolean));
if (hide.has('planet')) planet.group.visible = false;
if (hide.has('moon')) moon.group.visible = false;
if (hide.has('sky')) atmo.group.visible = false;
if (hide.has('clouds')) clouds.group.visible = false;
if (hide.has('stars')) stars.group.visible = false;
if (hide.has('belt')) belt.group.visible = false;

// A stand-in for the main station: a bright box 6 km long, 405 km up.
let box = null;
if (view === 'ground' || view === 'ground-up' || view === 'climb') {
  box = new THREE.Mesh(new THREE.BoxGeometry(6000, 500, 900), new THREE.MeshBasicMaterial({color: new THREE.Color(6, 6, 6)}));
  scene.add(box);
}

function updateAll(budget) {
  atmo.update(cameraWorld, camera);
  planet.update(cameraWorld, camera, budget ? {budget, budgetMs: 1e9} : {});
  moon.update(cameraWorld, camera, budget ? {budget, budgetMs: 1e9} : {});
  clouds.update(cameraWorld, camera);
  stars.update(cameraWorld, camera);
  belt.update(cameraWorld, camera);
  if (box) box.position.set(STATION[0] - cameraWorld[0], STATION[1] - cameraWorld[1], STATION[2] - cameraWorld[2]);
}

// Warm up: build the terrain the view needs before the first picture.
const tw = performance.now();
let it = 0;
do { updateAll(64); it++; } while ((planet.stats.builtLast || moon.stats.builtLast) && it < 300);
console.log(`warm-up ${it} passes, ${(performance.now() - tw).toFixed(0)} ms; planet chunks ${planet.stats.chunks} built ${planet.stats.built} (${(planet.stats.buildMs / Math.max(1, planet.stats.built)).toFixed(2)} ms each), moon chunks ${moon.stats.chunks}`);

let frames = 0;
let acc = 0;
let last = performance.now();
const bench = {view, frames: 0, frameMs: 0, calls: 0, triangles: 0, planet: planet.stats, moon: moon.stats, belt: belt.stats};
window.__bench = bench;
renderer.info.autoReset = false; // the sky's own pass must not reset the counts
const gl = renderer.getContext();
const px = new Uint8Array(4);
function loop() {
  const now = performance.now();
  updateAll(0);
  renderer.info.reset();
  renderer.render(scene, camera);
  // Wait for the GPU so that the frame time is honest (SwiftShader queues).
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const dt = now - last;
  last = now;
  frames++;
  bench.frames = frames;
  bench.calls = renderer.info.render.calls;
  bench.triangles = renderer.info.render.triangles;
  if (frames % 5 === 0) {
    // Frame time over the last 5 frames.
    bench.frameMs = (now - acc) / 5;
    acc = now;
    const p = planet.stats;
    const msg = `${view}: ${bench.frameMs.toFixed(0)} ms/frame, calls ${bench.calls}, tris ${bench.triangles}, planet drawn ${p.drawn}/${p.chunks} lvl ${p.maxLevelSeen} pending ${p.pending}, moon drawn ${moon.stats.drawn}, rocks ${belt.stats.rocks}`;
    console.log(msg);
    if (params.get('hud') === '1') hud.textContent = msg;
  }
  // &frames=N: stop after N frames so a screenshot sees a still canvas.
  if (!(params.get('frames') && frames >= Number(params.get('frames')))) requestAnimationFrame(loop);
  else console.log('stopped');
}
loop();
