// Samples of the ring lines' look, each on a scene of its own (the city's
// exterior, step 1). Nothing here is in the game: this page only borrows the
// game's sky, haze, sun, shadows and kits (src/game/view.mjs), hides the city
// and puts one sample over the rift. Build and open: dev/look-build.sh.
//
//   look.html?scene=raft|barge|way|port|steps|fit[&view=N][&city=1][&fixed=1]
//
// Click the picture: walk (WASD, Shift runs, the mouse looks). F flies, C
// brings the city round the sample and takes it away, 1…9 are the prepared
// points of view, L draws a lighter picture, H hides the words. The scene `fit`
// is a try-on: the samples by the plan's points over today's city, on this page only.
import * as THREE from 'three';
import {createView} from '../src/game/view.mjs';
import {loadModels} from '../src/models.mjs';
import {loadKits} from '../src/kit.mjs';
import {loadPeople} from '../src/people.mjs';
import {addLookKits, global, local, SCENES} from './look-scenes.mjs';

const q = new URLSearchParams(location.search);
const FIXED = q.get('fixed') === '1', name = q.get('scene') in SCENES ? q.get('scene') : 'raft', S = SCENES[name];
const $ = (id) => document.getElementById(id);

const pkg = new URL('./pkg/', location.href).href;
const coreMod = await import(/* @vite-ignore */ pkg + 'cascade_web.js');
await coreMod.default({module_or_path: pkg + 'cascade_web_bg.wasm'});
const core = new coreMod.MvpWorld(205), places = JSON.parse(core.places());
addLookKits();
await Promise.all([loadModels(), loadKits(), loadPeople()]);

const view = createView(core, {city: places.city}, {fov: Number(q.get('fov') ?? 75), preserve: FIXED});
const city = view.built.city, F = city.frame;

// ---- the stand: of the city only the giants in the haze, the rift and its steam stay
const KEEP = /^(masses:|city:rift-haze|city:steam)/;
let around = q.get('city') === '1' || !!S.city;
const off = new Set();
const rest = city.group.children.filter((c) => !KEEP.test(c.name));
const stand = new THREE.Group();
stand.name = 'look';
city.group.add(stand);
const sample = S.build(stand, {env: view.scene.environment, view, city, off, place: places.city});
const inner = city.update;
city.update = (dt, eye) => { inner(dt, eye); for (const c of rest) if (!around) c.visible = false; for (const c of off) c.visible = false; };
function setCity(v) { around = v; if (v) for (const c of rest) c.visible = true; sample.setCity?.(v); }
setCity(around);

// ---- the eyes: metres of the city
const eye = {p: [0, 0, 0], yaw: 0, pitch: 0, fly: false, on: null};
const E = 1.65;
/** The floor under a point of the sample: {y} or null; `on`: the moving thing it belongs to. */
function floorAt(p) {
  let best = null;
  for (const f of sample.floors()) {
    const [x, y, z] = local(f, p);
    for (const [x0, z0, x1, z1, y0, y1 = y0, way = 'x'] of f.walk) {
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const h = y0 + (y1 - y0) * (way === 'x' ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0));
      if (y - E - h > -0.9 && (!best || h + f.at[1] > best.y) && h < y - E + 0.75) best = {y: h + f.at[1], on: f};
    }
  }
  return best;
}
function look(i) {
  const v = S.views[i] ?? S.views[0], f = v.on ? sample.floors().find((g) => g.name === v.on) : {at: [0, 0, 0]};
  eye.p = global(f, v.eye); eye.on = null;
  const to = global(f, v.to), d = to.map((c, k) => c - eye.p[k]), l = Math.hypot(...d);
  eye.yaw = Math.atan2(-d[0], -d[2]); eye.pitch = Math.asin(d[1] / l);
  eye.fly = !!v.fly || !floorAt(eye.p);
  view.setFov(v.fov ?? 75);
}
/** A view of something that moves names its moment; the other views of such a sample go back to its start. */
const start = Number(q.get('t') ?? 0), timed = S.views.some((v) => v.t !== undefined);
function go(i) { const v = S.views[i]; if (v && timed) { t = v.t ?? start; sample.update(0, t, eye.p); } look(i); }

const keys = new Set();
function move(dt) {
  if (eye.on) { const g = eye.on; eye.p = global(g, local(g.was, eye.p)); eye.yaw += (g.yaw ?? 0) - (g.was.yaw ?? 0); g.was = {at: g.at.slice(), yaw: g.yaw}; }
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight'), v = eye.fly ? (run ? 60 : 12) : (run ? 6 : 2.4);
  const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const cy = Math.cos(eye.yaw), sy = Math.sin(eye.yaw), n = Math.hypot(f, r) || 1, cp = eye.fly ? Math.cos(eye.pitch) : 1;
  const to = [eye.p[0] + (-sy * f * cp + cy * r) / n * v * dt, eye.p[1], eye.p[2] + (-cy * f * cp - sy * r) / n * v * dt];
  if (eye.fly) {
    to[1] += (Math.sin(eye.pitch) * f / n + (keys.has('KeyE') || keys.has('Space') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0)) * v * dt;
    eye.p = to; eye.on = null;
    return;
  }
  for (const t of [to, [to[0], to[1], eye.p[2]], [eye.p[0], to[1], to[2]], eye.p]) {
    const g = floorAt(t);
    // A step never goes down more than a high stair: beyond an edge there is no walking.
    if (!g || (t !== eye.p && eye.p[1] - E - g.y > 0.8)) continue;
    const h = g.y + E - t[1];
    eye.p = [t[0], t[1] + (FIXED ? h : Math.sign(h) * Math.min(Math.abs(h), 4 * dt)), t[2]];
    if (eye.on !== g.on) { eye.on = g.on; g.on.was = {at: g.on.at.slice(), yaw: g.on.yaw}; }
    return;
  }
}

const world = (p) => [0, 1, 2].map((i) => F.origin[i] + F.x[i] * p[0] + F.y[i] * p[1] + F.z[i] * p[2]);
const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.x), new THREE.Vector3(...F.y), new THREE.Vector3(...F.z)));
const SHIP = {pos: world([-40000, -9000, 0]), q: [1, 0, 0, 0], mode: 0};
let t = Number(q.get('t') ?? 0);
function step(dt, budget) {
  t += dt;
  sample.update(dt, t, eye.p);
  move(dt);
  sample.see(dt, t, eye.p);
  const cam = world(eye.p), quat = base.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(eye.pitch, eye.yaw, 0, 'YXZ')));
  view.place(cam, quat, SHIP, t);
  S.light?.(view, t, eye.p);
  view.updateSky(cam, budget);
}
look(Number(q.get('view') ?? 1) - 1);
step(0.001, 400);
$('wait').textContent = 'Готовлю сцену…';
await view.warm();

// ---- the words beside the sample
$('name').textContent = S.name;
$('text').innerHTML = S.text;
$('views').innerHTML = S.views.map((v, i) => `<button data-i="${i}">${i + 1} · ${v.name}</button>`).join('');
$('scenes').innerHTML = Object.entries(SCENES).map(([k, s]) => `<a class="${k === name ? 'on' : ''}" href="?scene=${k}">${s.name}</a>`).join('');
$('views').addEventListener('click', (e) => { const i = e.target.dataset?.i; if (i !== undefined) go(Number(i)); });
$('wait').remove();
if (FIXED) document.body.classList.add('bare');

const canvas = view.renderer.domElement;
canvas.addEventListener('click', () => canvas.requestPointerLock?.());
document.addEventListener('pointerlockchange', () => { document.body.classList.toggle('walk', document.pointerLockElement === canvas); keys.clear(); });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  eye.yaw -= e.movementX * 0.0022; eye.pitch = Math.max(-1.5, Math.min(1.5, eye.pitch - e.movementY * 0.0022));
});
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  const n = /^Digit([1-9])$/.exec(e.code);
  if (n && S.views[n[1] - 1]) go(n[1] - 1);
  if (e.code === 'KeyF') { eye.fly = !eye.fly; if (!eye.fly && !floorAt(eye.p)) look(0); }
  if (e.code === 'KeyC') setCity(!around);
  if (e.code === 'KeyL') view.setLite(!view.lite);
  if (e.code === 'KeyH') document.body.classList.toggle('bare');
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

window.look = {
  view, sample, eye, SCENES, setCity, stand, city,
  go,
  at(p, to, fov) { eye.p = p.slice(); const d = to.map((c, k) => c - p[k]), l = Math.hypot(...d); eye.yaw = Math.atan2(-d[0], -d[2]); eye.pitch = Math.asin(d[1] / l); eye.fly = true; eye.on = null; if (fov) view.setFov(fov); },
  /** What is seen from a point over the horizon, with the whole city in the way. want: {name: pattern of the bodies' names}, three at most. Gives {name: [share of the sky's band 0-45 degrees, %, the highest degree, where: [from, to] in degrees, 0 north, 90 east]}; `line`: how high the rest of the city stands, every ten degrees. */
  seen(p, want, w = 720) {
    // Stand there first: what is near comes in with its fine detail.
    window.look.at(p, [p[0] - 100, p[1], p[2]]); window.look.shoot(2);
    const scene = new THREE.Scene(), inv = city.group.matrixWorld.clone().invert(), names = Object.keys(want), flat = (r, g, b) => new THREE.MeshBasicMaterial({color: new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide, fog: false, toneMapped: false});
    // Up to three bodies: red, blue, both; the rest of the city is green.
    const rest = flat(0, 1, 0), mats = names.map((_, i) => flat(i === 1 ? 0 : 1, 0, i ? 1 : 0));
    scene.background = new THREE.Color(0, 0, 0);
    city.group.updateMatrixWorld(true);
    city.group.traverse((o) => {
      if (!o.isMesh || o.material?.transparent) return;
      for (let q = o; q; q = q.parent) if (!q.visible) return;
      const k = names.findIndex((n) => new RegExp(want[n]).test(o.name)), mat = k < 0 ? rest : mats[k], c = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, mat, o.count) : new THREE.Mesh(o.geometry, mat);
      if (o.isInstancedMesh) c.instanceMatrix = o.instanceMatrix;
      c.frustumCulled = false; c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(inv, o.matrixWorld); scene.add(c);
    });
    const rt = new THREE.WebGLRenderTarget(w, w), r = view.renderer, buf = new Uint8Array(w * w * 4), was = r.getRenderTarget(), cam = new THREE.PerspectiveCamera(90, 1, .5, 40000), D = 180 / Math.PI, n = names.map(() => 0), top = names.map(() => 0), az = names.map(() => new Set()), line = Array(36).fill(0);
    let all = 0;
    for (let s = 0; s < 4; s++) {
      cam.position.set(...p); cam.rotation.set(0, -s * Math.PI / 2, 0); cam.updateMatrixWorld();
      r.setRenderTarget(rt); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, w, w, buf);
      for (let y = w / 2; y < w; y++) for (let x = 0; x < w; x++) {
        const u = (x + .5) / w * 2 - 1, v = (y + .5) / w * 2 - 1, e = Math.atan(v / Math.hypot(1, u)) * D, a = (s * 90 + Math.atan(u) * D + 360) % 360, j = (y * w + x) * 4, da = 1 / Math.pow(1 + u * u + v * v, 1.5);
        if (e > 45) continue;
        all += da;
        const red = buf[j] > 60, blue = buf[j + 2] > 60, i = red ? (blue ? 2 : 0) : blue ? 1 : -1;
        if (i >= 0) { n[i] += da; top[i] = Math.max(top[i], e); az[i].add(Math.floor(a / 5) * 5); } else if (buf[j + 1]) line[Math.floor(a / 10)] = Math.max(line[Math.floor(a / 10)], e);
      }
    }
    r.setRenderTarget(was); rt.dispose();
    const out = Object.fromEntries(names.map((k, i) => [k, [+(n[i] / all * 100).toFixed(2), +top[i].toFixed(1), [...az[i]].sort((a, b) => a - b).join(' ')]]));
    out.line = line.map((v) => Math.round(v)).join(' ');
    return out;
  },
  /** The roofs from above: how high the city stands at every point of a square net, metres over the city's ground (0 where nothing stands). */
  roofs({half = 6000, step = 10, top = 2400} = {}) {
    const n = Math.round(2 * half / step), scene = new THREE.Scene(), inv = city.group.matrixWorld.clone().invert(), mat = new THREE.ShaderMaterial({side: THREE.DoubleSide, vertexShader: 'varying float vY; void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\np = modelMatrix * p; vY = p.y + dot(p.xz, p.xz) / 2000040.0 - 20.0; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(max(vY, 0.0), 0.0, 0.0, 1.0); }'});
    scene.background = new THREE.Color(0, 0, 0);
    city.group.updateMatrixWorld(true);
    city.group.traverse((o) => {
      if (!o.isInstancedMesh || !/^mass:(?!hauler|barge|relief|bank|ways)/.test(o.name)) return; // a ship is not a building
      for (let q = o; q; q = q.parent) if (!q.visible) return;
      const c = new THREE.InstancedMesh(o.geometry, mat, o.count);
      c.instanceMatrix = o.instanceMatrix; c.frustumCulled = false; c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(inv, o.matrixWorld); scene.add(c);
    });
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 9000), rt = new THREE.WebGLRenderTarget(n, n, {type: THREE.FloatType}), r = view.renderer, buf = new Float32Array(n * n * 4), was = r.getRenderTarget(), out = new Float32Array(n * n);
    cam.position.set(0, top + 4000, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    r.setRenderTarget(rt); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, n, n, buf); r.setRenderTarget(was); rt.dispose();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * n + x] = buf[((n - 1 - y) * n + x) * 4];
    return {n, step, half, at: (x, z) => { const i = Math.floor((x + half) / step), j = Math.floor((z + half) / step); return i < 0 || j < 0 || i >= n || j >= n ? 0 : out[j * n + i]; }, out};
  },
  /** Triangles and copies by body. */
  weight() { const t = {}; city.group.traverse((o) => { for (let q = o; q; q = q.parent) if (!q.visible) return; if (o.isInstancedMesh && /^mass:/.test(o.name)) { const q = t[o.name.slice(5)] ??= [0, 0]; q[0] += o.count; q[1] += o.count * (o.geometry.index?.count ?? 0) / 3; } }); return Object.entries(t).sort((a, b) => b[1][1] - a[1][1]).map(([n, [c, k]]) => `${n} ${c} ${Math.round(k / 1000)}k`).join(', '); },
  /** Frames until the ground under the picture is fine, then one to look at. */
  shoot(n = 6, dt = 0.05) { const keep = eye.fly; eye.fly = true; for (let i = 0; i < n; i++) { const on = eye.on; step(i ? 0 : dt, 400); eye.on = on; } eye.fly = keep; view.render(); return view.stats(); },
  tick(dt) { step(dt); view.render(); },
  /** The city's masses as one black shape on white, no haze and no light: from the side (az: degrees, 0 looks to -z, 90 to -x) or from above. A PNG as a data URL. */
  mask({az = 0, top = false, wide = 16000, high = 2600, centre = [0, 20, 0], px = 3200} = {}) {
    const scene = new THREE.Scene(), black = new THREE.MeshBasicMaterial({color: 0, side: THREE.DoubleSide, fog: false}), inv = city.group.matrixWorld.clone().invert(), m = new THREE.Matrix4();
    scene.background = new THREE.Color(1, 1, 1);
    city.group.updateMatrixWorld(true);
    city.group.traverse((o) => {
      if (!o.isInstancedMesh || !/^mass:(?!hauler|barge|relief|bank|ways)/.test(o.name)) return; // a ship is not a building
      for (let q = o; q; q = q.parent) if (!q.visible) return;
      const c = new THREE.InstancedMesh(o.geometry, black, o.count);
      c.instanceMatrix = o.instanceMatrix; c.frustumCulled = false; c.matrixAutoUpdate = false;
      c.matrix.copy(m.multiplyMatrices(inv, o.matrixWorld)); scene.add(c);
    });
    const tall = top ? wide : high, py = Math.round(px * tall / wide), a = az * Math.PI / 180, cam = new THREE.OrthographicCamera(-wide / 2, wide / 2, top ? tall / 2 : tall, top ? -tall / 2 : 0, 1, 80000);
    if (top) { cam.position.set(centre[0], 20000, centre[2]); cam.up.set(0, 0, -1); cam.lookAt(centre[0], 0, centre[2]); } else { cam.position.set(centre[0] + 40000 * Math.sin(a), centre[1], centre[2] + 40000 * Math.cos(a)); cam.lookAt(...centre); }
    const rt = new THREE.WebGLRenderTarget(px, py), r = view.renderer, buf = new Uint8Array(px * py * 4), was = r.getRenderTarget();
    r.setRenderTarget(rt); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, px, py, buf); r.setRenderTarget(was); rt.dispose();
    const c = document.createElement('canvas'), g = c.getContext('2d'), _ = [c.width = px, c.height = py], out = g.createImageData(px, py);
    for (let y = 0; y < py; y++) for (let x = 0; x < px; x++) { const i = ((py - 1 - y) * px + x) * 4, j = (y * px + x) * 4, v = buf[i] < 128 ? 0 : 255; out.data[j] = out.data[j + 1] = out.data[j + 2] = v; out.data[j + 3] = 255; }
    g.putImageData(out, 0, 0);
    return c.toDataURL('image/png');
  },
};
window.lookReady = true;
if (!FIXED) {
  let last = performance.now();
  const frame = (now) => { requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); view.render(); };
  requestAnimationFrame(frame);
}
