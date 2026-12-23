// The mechanisms of broken units on their vehicles, without the game: grey
// ground under the game's own light. Driven by tools/nodes-shots.mjs:
//   shot(o)  {kind, livery, part, state: {k: [..] or 'open' | 'half' | 'shut',
//            on, l: [..], u: {unit: way out 0..1}, hurt, bad: unit}, cam: 'eye'
//            | [x, y, z] in the mechanism's metres, look, fov, sun, steer,
//            tester: {…} (what its screen shows)}
//            The part 'tire' of a truck: its wheel changed at the roadside.
//   cost(o)  draws and triangles of one mechanism, open
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {createShadows} from '../src/game/shadows.mjs';
import {createLightPool} from '../src/game/lights.mjs';
import {buildVehicle, loadVehicles, loosePart, LIVERIES} from '../src/region/vehicle-models.mjs';
import {JOBS, hubOf, placeOn, makeNode, motionsOf} from '../src/region/nodes.mjs';
import {createTester} from '../src/region/nodes/tester.mjs';
import {bandGeo} from '../src/region/nodes/signs.mjs';
import {placeOf, solid} from '../src/region/nodes/common.mjs';
import nodes from '../../../crates/cascade-core/data/mvp-nodes.json';
import forge from '../../../crates/cascade-core/data/mvp-forge.json';

await loadVehicles();
const D = Math.PI / 180;
const renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.info.autoReset = false;
document.body.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 1e7);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0, 0, 0);
const n = Math.hypot(0.55, 0.42, 0.72), SUN = [0.55 / n, 0.42 / n, 0.72 / n];
const sun = new THREE.DirectionalLight(0xffffff, 3.2); sun.position.set(...SUN.map((v) => v * 1000));
scene.add(sun, sun.target, new THREE.AmbientLight(0x8090a0, 0.15));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.22;
const shadows = createShadows({renderer, scene, sun, SUN}), pool = createLightPool(scene);
const stage = new THREE.Group(); scene.add(stage);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({color: 0x5a5957, roughness: 1}));
ground.rotation.x = -Math.PI / 2; ground.userData.noCast = true; stage.add(ground);
const lamp = new THREE.PointLight(0xfff0d8, 0.8, 1.8, 2);

const cars = new Map(), made = new Map(), tester = createTester();
function car(kind, livery) {
  const k = kind + livery;
  if (!cars.has(k)) { const v = buildVehicle(kind, livery); cars.set(k, v); stage.add(v.group); }
  for (const [q, v] of cars) v.group.visible = q === k;
  return cars.get(k);
}
const machineOf = (part) => (part.startsWith('wheel') ? 'wheel' : part);
function mechanism(v, kind, part) {
  const key = `${kind}/${part}`, machine = machineOf(part);
  // The wheel at the roadside asks for what the story gives it (squads/wheel.mjs).
  if (part === 'tire' && !made.has(key)) made.set(key, makeNode('tire', JOBS.tire.machine, hubOf(v.parts.wheel_fr.node), {radius: 0.62, half: 0.21, wheel: () => loosePart('truck', 'cargo', ['spin_1', 'squash_1'])}));
  if (!made.has(key)) made.set(key, makeNode(machine, forge.machines[machine], placeOn(nodes, kind, part, v.parts[part]?.node)));
  for (const [k, x] of made) if (k !== key) x.root.removeFromParent();
  const x = made.get(key); v.group.add(x.root);
  return x;
}
let t = 1;
function draw() { t += 1; scene.updateMatrixWorld(); pool.update(); shadows.update([0, 0, 0], 5, t * 10); renderer.info.reset(); renderer.render(scene, camera); shadows.after(); }

const extra = [];
/** Where a probe goes, as the hands put it (forge/repair.mjs). */
function socket(x, w) {
  const m = x.B.grip[w], q = new THREE.Quaternion(), p = new THREE.Vector3(...placeOf(x.B.root, m.o)).applyMatrix4(x.root.matrix);
  for (let o = m.o.parent; o && o !== x.B.root; o = o.parent) q.premultiply(o.quaternion);
  q.premultiply(x.root.quaternion).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...(m.n ?? [0, 0, 1])))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, w === 'a' ? -0.25 : 0.25, 0)));
  return {p, q};
}
const bench = {
  LIVERIES,
  shot(o) {
    const v = car(o.kind, o.livery ?? LIVERIES[o.kind][0]), x = mechanism(v, o.kind, o.part), machine = machineOf(o.part), node = nodes.kinds[machine] ?? nodes.jobs[machine], M = motionsOf(node), S = o.state ?? {};
    for (const [i, w] of v.wheels.entries()) w.pivot.scale.setScalar(o.part === 'tire' && i === 1 ? 0.0001 : 1); // the truck's own steps aside
    const k = Array.isArray(S.k) ? S.k : M.map((_, i) => (S.k === 'open' ? 1 : S.k === 'half' ? (i < M.length - 1 ? 1 : 0.5) : 0));
    const done = k.reduce((a, b) => a + b, 0), st = {k, on: S.on ?? 1, l: S.l ?? [0, 0, 0], u: S.u ?? {}, hurt: S.hurt ?? 0, t: S.t ?? 1.3, flow: S.flow ?? 1, y: (x.def.stands ?? []).map(() => -v.wheels[1].pivot.position.y), gone: !!S.gone};
    for (let i = 0; i < 40; i++) { st.t += 0.05; x.pose(st); }
    for (const u of Object.values(x.B.units)) {
      const w = st.u[u.id] ?? 0, deep = node.steps.slice(0, node.units[u.id].open).reduce((a, e) => a + e.n, 0);
      u.mesh.geometry = u.shape(S.bad === u.id);
      u.mesh.position.set(u.p[0] + u.way[0] * w, u.p[1] + u.way[1] * w, u.p[2] + u.way[2] * w);
      u.mesh.visible = done > deep - 1 + 0.02;
    }
    // The sun over the man's shoulder, as it stands against the mechanism.
    const yaw = x.root.rotation.y, a = (o.sun?.[0] ?? -35) * D, h = (o.sun?.[1] ?? 32) * D;
    const s = new THREE.Vector3(Math.sin(yaw + a) * Math.cos(h), Math.sin(h), Math.cos(yaw + a) * Math.cos(h)), q = new THREE.Quaternion().setFromUnitVectors(s, new THREE.Vector3(...SUN));
    stage.quaternion.copy(q);
    x.root.updateMatrix();
    const own = (p) => new THREE.Vector3(...p).applyMatrix4(x.root.matrix), eye = !o.cam || o.cam === 'eye' ? new THREE.Vector3(...x.eye) : own(o.cam), look = o.look ? own(o.look) : new THREE.Vector3(...x.look);
    if (o.steer) for (const w of v.wheels) if (w.steer) w.pivot.rotation.y = o.steer * D;
    v.damage(o.damage ?? 0, o.parts ?? {});
    camera.fov = o.fov ?? x.def.view ?? 52; camera.updateProjectionMatrix();
    camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, look, new THREE.Vector3(0, 1, 0))).premultiply(q);
    stage.position.copy(eye).applyQuaternion(q).negate();
    v.lod(eye.length() > 12 ? eye.length() : 5);
    const L = x.def.lamp ?? [0, 0.45, 0.7, 1.8];
    x.root.add(lamp); lamp.position.set(L[0], L[1], L[2]); lamp.distance = L[3]; lamp.visible = o.lamp !== false;
    for (const m of extra) m.removeFromParent(); extra.length = 0;
    if (o.tester) {
      tester.hang(v.group, x); tester.show({...o.tester, m: forge.machines[machine]});
      for (const w of ['a', 'b']) tester.wands[w].want = o.tester.probes ? 1 : 0;
      for (let i = 0; i < 12; i++) tester.step(0.1, (w) => socket(x, w));
      // The unit that was out lies on the shelf, dead.
      for (const [i, id] of (o.tester.shelf ?? []).entries()) { const u = x.B.units[id], m = new THREE.Mesh(u.shape(true), solid()); tester.slot(i, m.position); tester.slotQ(m.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...u.lie))); m.position.y += u.big * x.s * 0.35; m.scale.setScalar(x.s); v.group.add(m); extra.push(m); }
    } else tester.hang(null);
    if (o.tape) { const {w, d, at = [0, 0, 0]} = x.def.tape; for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(bandGeo(w, d), solid()); b.position.set(...at); if (x.def.flat) b.rotation.set(-Math.PI / 2, 0, i * 1.05); else { b.position.y += (i - 1) * 0.085; b.rotation.z = (i - 1) * 0.09; } x.root.add(b); extra.push(b); } }
    shadows.apply(scene); pool.adopt(scene); draw(); draw();
    return {calls: renderer.info.render.calls, triangles: renderer.info.render.triangles};
  },
  /** What a mechanism alone costs. */
  cost(o) {
    this.shot({...o, state: {k: 'open'}});
    const x = made.get(`${o.kind}/${o.part}`); let d = 0, n0 = 0;
    x.root.traverse((m) => { if (m.isMesh && m.visible) { d++; n0 += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } });
    return {draws: d, triangles: Math.round(n0)};
  },
};
window.__bench = bench;
window.__ready = true;
