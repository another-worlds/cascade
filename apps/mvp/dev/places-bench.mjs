// Test bench for the places: one place at a time, a fixed camera per view,
// a simple sky, the ground from the core's terrain (or the planet and the
// moon as big spheres). The real planet renderer is planet.mjs; this is a
// placeholder to judge the places.
//
//   dev/places-bench.html?view=city-walk|city-air|station-far|station-deck|belt-station|settlement
//   &free=1 to fly the camera (WASD, mouse drag), &dusk=0..1
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {buildPlace, setDusk} from '../src/places.mjs';

const R_P = 1_000_000, R_M = 300_000, MOON = [0, 60_000_000, 0];
const SUN = norm([0.55, 0.42, 0.72]);
const q = new URLSearchParams(location.search);
const view = q.get('view') ?? 'city-walk';
const info = {view, ready: false};
window.benchInfo = info;

function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }
function sub(a, b) { return a.map((x, i) => x - b[i]); }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

const VIEWS = {
  'city-walk': {place: 'city', eye: [6, 21.65, -80], look: [-150, 20.8, -30], fov: 60, sky: 'day'},
  'city-near': {place: 'city', eye: [40, 95, -200], look: [-80, 20, 0], fov: 60, sky: 'day'},
  'city-air': {place: 'city', eye: [-760, 330, 560], look: [520, 20, -420], fov: 60, sky: 'day'},
  'station-far': {place: 'station', eye: [0, 46000, 18700], look: [0, 0, -960], fov: 60, sky: 'space'},
  'station-top': {place: 'station', eye: [-70, 70, 110], look: [0, 0, -40], fov: 60, sky: 'space'},
  'station-hall': {place: 'station', eye: [0, 1.65, -84], look: [-7, 1.3, -89.7], fov: 60, sky: 'space'},
  'city-console': {place: 'city', eye: [-57.75, 21.65, -63.7], look: [-57.75, 21.3, -62.2], fov: 60, sky: 'day'},
  'station-dock': {place: 'station', eye: [-6, 1.65, 22], look: [-60, 4, -60], fov: 60, sky: 'space'},
  'station-deck': {place: 'station', eye: [-25.15, 1.65, -12], look: [-130, -64, -52], fov: 60, sky: 'space'},
  'belt-station': {place: 'belt_station', eye: [-1250, 520, 1750], look: [-40, -40, 0], fov: 60, sky: 'space'},
  'settlement': {place: 'settlement', eye: [620, 900, 1500], look: [0, 0, 300], fov: 60, sky: 'space'},
};
const V = VIEWS[view] ?? VIEWS['city-walk'];

const renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true});
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = V.sky === 'day' ? 1.0 : 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = V.sky === 'day' ? 0.55 : 0.25;
const camera = new THREE.PerspectiveCamera(V.fov, innerWidth / innerHeight, 0.1, 2e8);

// The core: place data with frames, terrain heights.
const pkg = new URL('../pkg/', location.href).href;
const core = await import(pkg + 'cascade_web.js');
await core.default({module_or_path: pkg + 'cascade_web_bg.wasm'});
const world = new core.MvpWorld(1);
const places = JSON.parse(world.places());
const P = places[V.place];
const F = P.frame;
const toLocal = (p) => { const d = sub(p, F.origin); return [dot(d, F.x), dot(d, F.y), dot(d, F.z)]; };
const dirLocal = (d) => [dot(d, F.x), dot(d, F.y), dot(d, F.z)];
const toSys = (l) => [0, 1, 2].map((i) => F.origin[i] + F.x[i] * l[0] + F.y[i] * l[1] + F.z[i] * l[2]);

const sunL = new THREE.Vector3(...dirLocal(SUN));
const sun = new THREE.DirectionalLight(0xfff4e6, V.sky === 'day' ? 3.2 : 3.6);
sun.position.copy(sunL).multiplyScalar(1000);
scene.add(sun, sun.target);
if (V.sky === 'day') scene.add(new THREE.HemisphereLight(0xbcd6ff, 0x5a5a4a, 0.7));
else scene.add(new THREE.AmbientLight(0x8090a0, 0.12));
setDusk(Number(q.get('dusk') ?? (V.sky === 'day' ? 0.3 : 0.8)));

// ---------- sky ----------
if (V.sky === 'day') {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {uSun: {value: sunL.clone().normalize()}},
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.0);
        vec3 zen = vec3(0.23, 0.42, 0.75), hor = vec3(0.78, 0.84, 0.9);
        vec3 c = mix(hor, zen, pow(h, 0.55));
        float s = max(dot(d, normalize(uSun)), 0.0);
        c += vec3(1.0, 0.85, 0.6) * (pow(s, 600.0) * 8.0 + pow(s, 8.0) * 0.25);
        if (d.y < 0.0) c = mix(hor, vec3(0.5, 0.55, 0.55), min(1.0, -d.y * 4.0));
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; sky.scale.setScalar(1e7);
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0xc4d2de, 0.000045);
} else {
  scene.background = new THREE.Color(0x020306);
  const n = 4000, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    pos.set([r * Math.cos(a) * 1e8, u * 1e8, r * Math.sin(a) * 1e8], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({color: 0xffffff, size: 1.4, sizeAttenuation: false})));
}

// ---------- ground and bodies ----------
const CLASS = {0: 0x2a5d7c, 1: 0xc9b98f, 2: 0x6f8a4a, 3: 0x3d5a32, 4: 0x8a857d, 5: 0xf0f2f5, 6: 0x9a9c9a, 7: 0x9b9893, 8: 0xdfe8ee};

/** A height field around the place origin on the body's sphere, sinh-spaced. */
function heightField(body, R, centre, L, n, k = 4) {
  const pos = new Float32Array((n + 1) * (n + 1) * 3), col = new Float32Array((n + 1) * (n + 1) * 3);
  const dirs = new Float64Array((n + 1) * (n + 1) * 3);
  const s = (u) => L * Math.sinh(k * u) / Math.sinh(k);
  const xyz = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = s(i / n * 2 - 1), z = s(j / n * 2 - 1);
    const p = toSys([x, 0, z]);
    const d = norm(sub(p, centre));
    dirs.set(d, (j * (n + 1) + i) * 3);
    xyz.push(d);
  }
  const hc = world.terrain(body, dirs);
  const c = new THREE.Color();
  for (let v = 0; v < xyz.length; v++) {
    const h = hc[v * 2], cls = hc[v * 2 + 1];
    const d = xyz[v];
    const sp = d.map((x, i) => centre[i] + x * (R + (body === 0 ? Math.max(h, -4) : h)));
    pos.set(toLocal(sp), v * 3);
    c.set(CLASS[cls] ?? 0x888888);
    if (body === 1) c.multiplyScalar(0.9 + Math.max(-0.15, Math.min(0.15, (h - (P.ground ?? 0)) / 600)));
    col.set([c.r, c.g, c.b], v * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, cc = a + n + 1, d = cc + 1;
    idx.push(a, cc, b, b, cc, d);
  }
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95, metalness: 0}));
}

/** A whole body as a sphere coloured by the core's surface classes. */
function bodySphere(body, R, centre, atmosphere) {
  const g = new THREE.IcosahedronGeometry(R, 80);
  const p = g.attributes.position;
  const dirs = new Float64Array(p.count * 3);
  for (let i = 0; i < p.count; i++) dirs.set(norm([p.getX(i), p.getY(i), p.getZ(i)]), i * 3);
  // The sphere's own axes are the system axes: rotate it into the place frame below.
  const hc = world.terrain(body, dirs);
  const col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.set(CLASS[hc[i * 2 + 1]] ?? 0x888888);
    if (body === 1) { const h = hc[i * 2]; c.multiplyScalar(0.8 + Math.max(-0.2, Math.min(0.25, h / 4000))); }
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, metalness: 0}));
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.x), new THREE.Vector3(...F.y), new THREE.Vector3(...F.z)).transpose();
  m.quaternion.setFromRotationMatrix(basis);
  m.position.set(...toLocal(centre));
  scene.add(m);
  if (atmosphere) {
    const a = new THREE.Mesh(new THREE.SphereGeometry(R * 1.045, 128, 64), new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {uSun: {value: sunL.clone().normalize()}, uC: {value: new THREE.Vector3(...toLocal(centre))}},
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 uSun; uniform vec3 uC; varying vec3 vW;
        void main(){ vec3 n = normalize(vW - uC); vec3 v = normalize(vW - cameraPosition);
          float rim = pow(1.0 - abs(dot(n, -v)), 3.0); float lit = clamp(dot(n, uSun) * 0.8 + 0.35, 0.0, 1.0);
          gl_FragColor = vec4(vec3(0.35, 0.6, 1.0) * rim * lit * 1.6, rim * lit); }`,
    }));
    a.position.copy(m.position);
    scene.add(a);
  }
  return m;
}

if (V.place === 'city') {
  scene.add(heightField(0, R_P, [0, 0, 0], 22000, 360, 4.2));
  // Sea level water on the sphere.
  const wg = new THREE.SphereGeometry(R_P, 256, 64, 0, Math.PI * 2, 0, 0.05);
  const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({color: 0x24506b, roughness: 0.12, metalness: 0.1}));
  water.position.set(0, -R_P, 0);
  scene.add(water);
} else if (V.place === 'station') {
  bodySphere(0, R_P, [0, 0, 0], true);
  bodySphere(1, R_M, MOON, false);
} else if (V.place === 'belt_station') {
  bodySphere(1, R_M, MOON, false);
  bodySphere(0, R_P, [0, 0, 0], true);
  // A few belt rocks around.
  const rock = new THREE.IcosahedronGeometry(1, 1);
  const rm = new THREE.InstancedMesh(rock, new THREE.MeshStandardMaterial({color: 0x8d8a86, roughness: 0.95, flatShading: true}), 260);
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3();
  for (let i = 0; i < 260; i++) {
    const r = 20 + Math.pow(Math.random(), 3) * 160;
    pp.set((Math.random() - 0.5) * 30000, (Math.random() - 0.5) * 4000, (Math.random() - 0.5) * 30000);
    if (pp.length() < 2500) pp.setLength(2500 + Math.random() * 3000);
    qq.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    sc.set(r, r * (0.6 + Math.random() * 0.4), r * (0.7 + Math.random() * 0.3));
    rm.setMatrixAt(i, m4.compose(pp, qq, sc));
  }
  scene.add(rm);
} else if (V.place === 'settlement') {
  scene.add(heightField(1, R_M, MOON, 30000, 320, 5));
  bodySphere(0, R_P, [0, 0, 0], true);
}

// ---------- the place ----------
const t0 = performance.now();
const built = buildPlace(V.place, P);
scene.add(built.group);
info.buildMs = Math.round(performance.now() - t0);
info.solids = P.solids.length;
info.colliders = built.colliders.length;
info.terminals = built.anchors.terminals.map((t) => t.id);
info.pads = built.anchors.pads.map((p) => p.id);

camera.position.set(...V.eye);
camera.lookAt(new THREE.Vector3(...V.look));

// Free camera for looking around: WASD + drag.
if (q.get('free')) {
  const keys = new Set();
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  let yaw = 0, pitch = 0, drag = false;
  const e0 = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); yaw = e0.y; pitch = e0.x;
  addEventListener('mousedown', () => { drag = true; });
  addEventListener('mouseup', () => { drag = false; });
  addEventListener('mousemove', (e) => { if (drag) { yaw -= e.movementX * 0.003; pitch = Math.max(-1.5, Math.min(1.5, pitch - e.movementY * 0.003)); } });
  const v = new THREE.Vector3();
  info.move = (dt) => {
    camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    const sp = keys.has('ShiftLeft') ? 200 : 8;
    v.set((keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0), (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0)).applyQuaternion(camera.quaternion).multiplyScalar(sp * dt);
    camera.position.add(v);
  };
}

let last = performance.now(), frames = 0;
function frame() {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  info.move?.(dt);
  built.update(dt, camera.position.toArray());
  renderer.render(scene, camera);
  frames++;
  if (frames === 2) {
    info.calls = renderer.info.render.calls;
    info.triangles = renderer.info.render.triangles;
    info.ready = true;
    console.log('bench', JSON.stringify({view, calls: info.calls, triangles: info.triangles, buildMs: info.buildMs}));
  }
  // Headless shots: a few frames, then stop so the picture can be taken.
  if (q.get('free') || frames < Number(q.get('frames') ?? 3)) requestAnimationFrame(frame);
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
frame();
