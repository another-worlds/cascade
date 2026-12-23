// Containers bench: the seven kinds (src/cases.mjs) on a hall's floor under a
// hall's light. Driven through window.__bench:
//   shot({kinds, cam, look, fov, open, light, far, turn})   draws a row of kinds;
//     `open` 0 … 1 turns the leaves of side 0, `light`: 'hall' | 'sun' | 'flat'
//   report()                                                triangles of every kind
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {loadCases, whole, core, leaf, far, dress, KINDS} from '../src/cases.mjs';

await loadCases();
const renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 1e6), scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1017);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({color: 0x5d6064, roughness: 0.8}));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.58; floor.receiveShadow = true; scene.add(floor);
const sun = new THREE.DirectionalLight(0xffffff, 3), sky = new THREE.HemisphereLight(0xa9c4ea, 0x3a3d44, 0.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40}); sun.shadow.normalBias = 0.01;
const lamps = [[-3, 3.4, 3.2, 0xffd2a0, 40], [2.6, 3.8, 3.6, 0xc4dcff, 46], [0, 3.2, -3, 0xc4dcff, 20]].map(([x, y, z, c, p]) => { const l = new THREE.PointLight(c, p, 16); l.position.set(x, y, z); return l; });
scene.add(sun, sun.target, sky, ...lamps);
const GOOD = {crate: '#e8a13a', bin: '#b0603c', tank: '#4fd6ff', cold: '#7fd36b', sealed: '#b47bff', rack: '#f2d13c', charge: '#d9583b'};

// The goods' own material, as in src/region/net/crates.mjs.
const body = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.06});
body.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tint;\nattribute float glow;\nvarying float vGlow;').replace('#include <color_vertex>', 'vGlow = glow;\nvColor = vec4( 1.0 );\n#ifdef USE_COLOR\n vColor.rgb *= color;\n#endif\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb *= tint > 1.5 ? mix( vec3( 0.125, 0.115, 0.105 ), instanceColor.rgb, smoothstep( 0.42, 0.6, dot( instanceColor.rgb, vec3( 0.333 ) ) ) ) : mix( vec3( 1.0 ), instanceColor.rgb, tint );\n#endif');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
};
body.customProgramCacheKey = () => 'goods-body';
dress(body);
/** What the game writes: a name in the middle, a screen in the header. */
function paper(w, h, y, d, draw) {
  const c = document.createElement('canvas'); c.width = 600; c.height = Math.round(600 * h / w); draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({map: t, roughness: 0.55}), g = new THREE.Group();
  for (let q = 0; q < 4; q++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.rotation.y = q * Math.PI / 2; p.position.set(Math.sin(q * Math.PI / 2) * d, y, Math.cos(q * Math.PI / 2) * d); g.add(p); }
  return g;
}
const NAMES = {crate: 'Детали', bin: 'Жел. руда', tank: 'Вода', cold: 'Еда', sealed: 'Кристаллы', rack: 'Батареи', charge: 'Заряды'};
const label = (k) => paper(0.56, 0.34, 0.09, 0.5362, (x, w, h) => { x.fillStyle = '#eef1f3'; x.fillRect(0, 0, w, h); x.fillStyle = GOOD[k]; x.fillRect(0, 0, w, 38); x.fillRect(0, h - 18, w, 18); x.fillStyle = '#181c20'; x.font = '700 104px "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(NAMES[k], w / 2, h * 0.44); x.font = '600 74px "Segoe UI", sans-serif'; x.fillStyle = '#3a4148'; x.fillText('300 кг', w / 2, h * 0.78); });
const screen = () => paper(0.6, 0.139, 0.39, 0.5402, (x, w, h) => { x.fillStyle = '#0b1013'; x.fillRect(0, 0, w, h); x.fillStyle = '#9fe6ff'; x.font = '600 62px "Segoe UI", sans-serif'; x.textBaseline = 'middle'; x.fillText('Ледник → Мехцех', 26, h * 0.5); });

const I = new THREE.Matrix4(), made = {};
const mesh = (geo, k) => { const m = new THREE.InstancedMesh(geo, body, 1); m.setMatrixAt(0, I); m.setColorAt(0, new THREE.Color(GOOD[k])); m.castShadow = m.receiveShadow = true; return m; };
function box(k, how) {
  const id = `${k}:${how}`;
  if (made[id]) return made[id];
  const g = new THREE.Group();
  if (how === 'far') g.add(mesh(far(k), k));
  else if (how === 'open' && k !== 'bin' && k !== 'tank') {
    g.add(mesh(core(k), k));
    g.userData.leaves = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.48, 0, 0.532); h.add(mesh(leaf(k, s, true), k)); g.add(h); return [h, s]; });
  } else g.add(mesh(whole(k), k), label(k), screen());
  scene.add(g);
  return made[id] = g;
}
window.__bench = {
  kinds: KINDS,
  shot({kinds = KINDS, cam = [0, 1.3, 5], look = [0, 0, 0], fov = 40, open = 0, light = 'hall', plain = false, turn = 0.5, gap = 1.7}) {
    for (const g of Object.values(made)) g.visible = false;
    kinds.forEach((k, i) => {
      const g = box(k, plain ? 'far' : open ? 'open' : 'shut');
      g.visible = true; g.position.x = (i - (kinds.length - 1) / 2) * gap; g.rotation.y = turn;
      for (const [h, s] of g.userData.leaves ?? []) h.rotation.y = s * open * 1.95;
    });
    sun.visible = light === 'sun'; sky.intensity = light === 'hall' ? 0.45 : light === 'sun' ? 0.25 : 1.6;
    for (const l of lamps) l.visible = light === 'hall';
    scene.environmentIntensity = light === 'sun' ? 0.12 : 0.3;
    sun.position.set(6, 9, 7);
    camera.fov = fov; camera.position.set(...cam); camera.lookAt(...look); camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return renderer.info.render.triangles;
  },
  report: () => Object.fromEntries(KINDS.map((k) => [k, [whole(k), far(k)].map((g) => g.index.count / 3)])),
};
window.__ready = true;
