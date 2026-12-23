// Ship bench: the universal ship alone on a light ground, seen from fixed
// views (?view=...). Also measures the cockpit (?view=seat...): screen sizes
// and text heights on the final frame, overlaps, glass / console / frame
// shares of the view, draw calls. Results: window.__report (JSON).
//
// Views: outside, outside-rear, stair, corridor, seat, seat-left, seat-right,
// seat-zoom, seat-down, cassette, plan, section.
// Extra: &colliders=1 draws the colliders as wireframes; &overlay=1 outlines
// the projected screens.
import * as THREE from 'three';
import {buildShip, EYE, CELLS, SCU, GEAR_Y} from '../src/ship.mjs';
import {MFD_H, SIZE} from '../src/mfd.mjs';
import {loadModels} from '../src/models.mjs';
import {loadKits} from '../src/kit.mjs';

const q = new URLSearchParams(location.search);
const view = q.get('view') ?? 'outside';
const W = innerWidth, H = innerHeight;

const renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = q.get('shadows') !== '0';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// Sky: a gradient dome.
{
  const g = new THREE.SphereGeometry(900, 32, 16);
  const m = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = max(vP.y, 0.0); vec3 top = vec3(0.23,0.42,0.72); vec3 hor = vec3(0.72,0.80,0.88); vec3 c = mix(hor, top, pow(h, 0.55)); if (vP.y < 0.0) c = vec3(0.55,0.55,0.52); gl_FragColor = vec4(c,1.0); }'});
  const sky = new THREE.Mesh(g, m);
  sky.renderOrder = -1;
  sky.userData.cls = 'sky';
  scene.add(sky);
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({color: 0xc9c2b2, roughness: 0.95}));
ground.rotation.x = -Math.PI / 2;
ground.position.y = GEAR_Y;
ground.receiveShadow = true;
ground.userData.cls = 'ground';
scene.add(ground);
// Pad markings for scale.
{
  const pad = new THREE.Mesh(new THREE.RingGeometry(13, 13.4, 64), new THREE.MeshStandardMaterial({color: 0x8d877b, roughness: 1}));
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = GEAR_Y + 0.01;
  scene.add(pad);
}

const SUN = (q.get('sun') === 'game' ? new THREE.Vector3(0.55, 0.42, 0.72)
  : view === 'outside-rear' ? new THREE.Vector3(-0.6, 0.45, 0.66) : new THREE.Vector3(0.55, 0.42, -0.72)).normalize();
const sun = new THREE.DirectionalLight(0xfff4e6, 3.2);
sun.position.copy(SUN).multiplyScalar(40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 100});
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbcd4ef, 0x8a7f6c, 0.9));

await Promise.all([loadModels(), loadKits()]);
const ship = buildShip();
scene.add(ship.group);
ship.group.traverse((o) => {
  if (!o.isMesh) return;
  const m = o.material;
  const lit = m && m.isMeshStandardMaterial && !m.transparent;
  o.castShadow = lit;
  o.receiveShadow = lit;
});

// Crates in cells A1 (0) and Б2 (3) for the bay views.
function crate(i) {
  const g = new THREE.Group();
  const s = SCU - 0.04;
  const body = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({color: 0x3d6f8f, roughness: 0.6}));
  const band = new THREE.Mesh(new THREE.BoxGeometry(s + 0.02, 0.12, s + 0.02), new THREE.MeshStandardMaterial({color: 0x2a2f34, roughness: 0.6}));
  body.castShadow = body.receiveShadow = band.castShadow = true;
  g.add(body, band);
  g.position.set(...CELLS[i]);
  return g;
}

const state = {stair: 1, cargoDoor: 0, gear: 1, landingLights: 1, interiorLights: 1, thrust: {main: 0, vtol: 0}, cells: [false, false, false, false, false, false]};
if (['outside-rear', 'cassette'].includes(view)) {
  state.cargoDoor = 1;
  state.cells = [true, false, false, true, false, false];
  scene.add(crate(0), crate(3));
}
if (q.get('flight')) Object.assign(state, {stair: 0, gear: 0, cargoDoor: 0, landingLights: 0, thrust: {main: 0.8, vtol: 0.5}});
ship.set(state);
ship.screens.buttons_left?.light(['ПИТ', 'ДВГ', 'ШАС']);

const A = ship.anchors;
const camera = new THREE.PerspectiveCamera(75, W / H, 0.03, 2000);
camera.rotation.order = 'YXZ';
const look = (pos, target, fov = 75) => {
  camera.fov = fov;
  camera.position.set(...pos);
  camera.lookAt(...target);
  camera.updateProjectionMatrix();
};
const seat = (yaw, pitch = 0, fov = 75) => {
  camera.fov = fov;
  camera.position.set(...EYE);
  camera.rotation.set(pitch * Math.PI / 180, -yaw * Math.PI / 180, 0);
  camera.updateProjectionMatrix();
};

let ortho = null;
switch (view) {
  case 'outside': look([14.5, 1.2, -19.5], [0, -1.2, -0.8], 45); break;
  case 'outside-rear': look([-5.5, -0.6, 21.5], [0.4, -1.7, 5], 45); break;
  case 'stair': look([0.25, GEAR_Y + 1.65, -9.1], [0, -1.2, -6.0], 75); break;
  case 'corridor': look([0.75, -0.2 + 1.65, -0.6], [0.0, 1.1, -6.2], 75); break;
  case 'corridor-main': look([0.55, -2.5 + 1.65, -6.4], [0.2, -1.2, 1.9], 75); break;
  case 'seat': seat(0); break;
  case 'seat-left': seat(-60); break;
  case 'seat-right': seat(60); break;
  case 'seat-down': seat(0, -40); break;
  case 'seat-zoom': {
    const p = A.mfd.right.pos;
    camera.fov = 40;
    camera.position.set(...EYE);
    camera.lookAt(...p);
    camera.updateProjectionMatrix();
    break;
  }
  case 'cassette': look([0.1, -2.5 + 1.65, 2.05], [0.0, -1.75, 7.0], 75); break;
  case 'plan':
  case 'section': {
    const s = 11;
    ortho = new THREE.OrthographicCamera(-s * W / H, s * W / H, s, -s, 0.1, 100);
    if (view === 'plan') { ortho.position.set(0, 40, 0); ortho.up.set(0, 0, -1); ortho.lookAt(0, 0, 0); }
    else { ortho.position.set(40, 0, 0); ortho.lookAt(0, 0, 0); renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), q.get('cut') ? +q.get('cut') : 0.3)]; }
    break;
  }
  default: look([13.5, 0.2, -19], [0, -1.0, -0.5], 50);
}
const cam = ortho ?? camera;

if (q.get('colliders') || view === 'plan' || view === 'section') {
  const colors = {box: 0xff3355, floor: 0x33ff88};
  for (const c of ship.activeColliders(state)) {
    let box;
    if (c.type === 'box') box = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max));
    else box = new THREE.Box3(new THREE.Vector3(c.min[0], c.y - 0.02, c.min[1]), new THREE.Vector3(c.max[0], c.y, c.max[1]));
    const h = new THREE.Box3Helper(box, colors[c.type]);
    h.material.depthTest = view !== 'section' && view !== 'plan' ? true : false;
    scene.add(h);
  }
}

// ---------------------------------------------------------------- measuring

function project(p) {
  const v = new THREE.Vector3(...p).project(cam);
  return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z];
}
function quadOf(mesh) {
  const g = mesh.geometry;
  g.computeBoundingBox();
  const b = g.boundingBox;
  const corners = [[b.min.x, b.min.y], [b.max.x, b.min.y], [b.max.x, b.max.y], [b.min.x, b.max.y]];
  return corners.map(([x, y]) => {
    const v = new THREE.Vector3(x, y, 0).applyMatrix4(mesh.matrixWorld);
    return project(v.toArray());
  });
}
function sat(a, b) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q2 = poly[(i + 1) % poly.length];
      const nx = q2[1] - p[1], ny = p[0] - q2[0];
      const pa = a.map((v) => v[0] * nx + v[1] * ny), pb = b.map((v) => v[0] * nx + v[1] * ny);
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  }
  return true;
}

function measure() {
  ship.group.updateMatrixWorld(true);
  const out = {view, fov: camera.fov, screens: {}, overlaps: []};
  const items = [];
  for (const [name, s] of Object.entries(ship.screens)) {
    const quad = quadOf(s.mesh);
    const behind = quad.some((c) => c[2] > 1);
    const hL = Math.hypot(quad[3][0] - quad[0][0], quad[3][1] - quad[0][1]);
    const hR = Math.hypot(quad[2][0] - quad[1][0], quad[2][1] - quad[1][1]);
    const xs = quad.map((c) => c[0]), ys = quad.map((c) => c[1]);
    const inFrame = !behind && Math.min(...xs) >= 0 && Math.max(...xs) <= W && Math.min(...ys) >= 0 && Math.max(...ys) <= H;
    const visible = !behind && Math.max(...xs) > 0 && Math.min(...xs) < W && Math.max(...ys) > 0 && Math.min(...ys) < H;
    const minH = Math.min(hL, hR);
    const isMfd = !name.startsWith('buttons');
    // Logical px → frame px.
    const perLogical = minH / (s.logical?.[1] ?? MFD_H);
    const smallest = isMfd ? SIZE.small : s.minText;
    out.screens[name] = {visible, inFrame, heightPx: +minH.toFixed(1), smallestTextPx: +(smallest * perLogical).toFixed(1),
      workingTextPx: +((isMfd ? SIZE.text : s.minText) * perLogical).toFixed(1),
      bbox: [Math.round(Math.min(...xs)), Math.round(Math.min(...ys)), Math.round(Math.max(...xs)), Math.round(Math.max(...ys))]};
    if (visible) items.push([name, quad.map((c) => [c[0], c[1]])]);
  }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    if (sat(items[i][1], items[j][1])) out.overlaps.push(`${items[i][0]} × ${items[j][0]}`);
  }
  return out;
}

// Class pass: glass / console / frame / other, read back.
function classPass() {
  const colors = {glass: 0xff0000, console: 0x00ff00, frame: 0x0000ff, pillar: 0xffff00, other: 0xffffff, sky: 0x000000, ground: 0x000000};
  const saved = new Map();
  const mats = {};
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const cls = o.userData.cls ?? 'other';
    mats[cls] ??= new THREE.MeshBasicMaterial({color: colors[cls] ?? 0xffffff, side: THREE.DoubleSide});
    saved.set(o, [o.material, o.visible]);
    o.material = mats[cls];
    if (o.parent?.name === 'glow') o.visible = false;
  });
  const helpers = [];
  scene.traverse((o) => { if (o.isLineSegments) { helpers.push([o, o.visible]); o.visible = false; } });
  const tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  const rt = new THREE.WebGLRenderTarget(W, H);
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  const px = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
  renderer.setRenderTarget(null);
  renderer.toneMapping = tm;
  for (const [o, [m, v]] of saved) { o.material = m; o.visible = v; }
  for (const [o, v] of helpers) o.visible = v;
  rt.dispose();
  const cls = (r, g, b) => (r > 128 && g > 128 && b < 128 ? 'pillar' : r > 128 && g < 128 && b < 128 ? 'glass' : g > 128 && r < 128 ? 'console' : b > 128 && r < 128 ? 'frame' : r > 128 ? 'other' : 'sky');
  // Centre column (x = W/2), top to bottom.
  const col = {glass: 0, console: 0, frame: 0, pillar: 0, other: 0, sky: 0};
  const x = W >> 1;
  let consoleTop = null, glassTop = null;
  for (let row = 0; row < H; row++) {
    const y = H - 1 - row; // readPixels is bottom-up
    const i = (y * W + x) * 4;
    const c = cls(px[i], px[i + 1], px[i + 2]);
    col[c]++;
    if (c === 'glass' && glassTop == null) glassTop = row;
    if (c === 'console' && consoleTop == null) consoleTop = row;
  }
  const all = {glass: 0, console: 0, frame: 0, pillar: 0, other: 0, sky: 0};
  // Pillars: frame pixels in the band between the top of glass and the console line.
  let band = 0, bandFrame = 0;
  for (let y = 0; y < H; y += 2) for (let xx = 0; xx < W; xx += 2) {
    const i = (y * W + xx) * 4;
    const c = cls(px[i], px[i + 1], px[i + 2]);
    all[c]++;
    const row = H - 1 - y;
    if (glassTop != null && consoleTop != null && row >= glassTop && row < consoleTop) { band++; if (c === 'pillar') bandFrame++; }
  }
  const n = (W / 2) * (H / 2);
  const pct = (v, d) => +(100 * v / d).toFixed(1);
  return {
    centreColumn: Object.fromEntries(Object.entries(col).map(([k, v]) => [k, pct(v, H)])),
    frame: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, pct(v, n)])),
    glassTopRow: glassTop, consoleTopRow: consoleTop,
    pillarsInGlassBand: band ? pct(bandFrame, band) : null,
  };
}

renderer.render(scene, cam);
renderer.info.autoReset = false;
renderer.info.reset();
renderer.render(scene, cam);
const report = {view, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles};
if (view.startsWith('seat') || view === 'stair' || view === 'corridor') Object.assign(report, measure());
if (view.startsWith('seat')) report.classes = classPass();
renderer.info.autoReset = true;
renderer.render(scene, cam);

if (q.get('overlay')) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  Object.assign(c.style, {position: 'fixed', left: 0, top: 0, pointerEvents: 'none'});
  const g = c.getContext('2d');
  g.strokeStyle = '#ff00ff';
  g.lineWidth = 2;
  for (const s of Object.values(ship.screens)) {
    const quad = quadOf(s.mesh);
    g.beginPath();
    quad.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.stroke();
  }
  document.body.appendChild(c);
}

window.__report = report;
window.__ship = ship;
console.log(JSON.stringify(report));
document.getElementById('info').textContent = `ship bench · ${view} · ${report.drawCalls} draw calls`;
if (q.get('noinfo')) document.getElementById('info').remove();
