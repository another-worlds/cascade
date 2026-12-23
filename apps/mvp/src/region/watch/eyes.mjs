// The cameras on the walls and the boxes that feed them (ADR 0094). The core
// turns them and says what each one sees (`region_state().watch.cams`, `off`);
// here stand the bracket on the wall, the head with its lens, the lamp that
// says what it does (green: works, amber: looks at you, red: writes you down,
// none: dark), a faint beam where it looks, the cloth over a covered lens; and
// the grey box whose lever puts out the cameras named on its door.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Kit, bbox, cyl, ring, tube, solidMaterial, P} from '../things.mjs';
import {glowSprite} from '../../outpost.mjs';
import {COL, FONT} from '../../ui/panel.mjs';
import {add, sub, mad, dist, len, dot, norm, D2R, clamp} from '../../game/math.mjs';

/** The lens hangs so far out of the wall and under the bracket (watch.rs, LENS). */
const OUT = 0.36, DOWN = 0.14;
/** Farther than this a head is not drawn, its beam and its lamp's glow neither. */
const FAR = 85, BEAM = 34;
/** The beam: metres long, a share of the lens' angle; the box: its size and the angle of its open door. */
const LONG = 2.7, NARROW = 0.6, BOX = [0.46, 0.62, 0.17], OPEN = 1.9;

const SHELL = {c: 0xd9d6cc, r: 0.42, m: 0.02}, DARK = {c: 0x1a1e22, r: 0.4, m: 0.1}, STEEL = {c: 0x868f97, r: 0.4, m: 0.8}, CASE = {c: 0x59636b, r: 0.55, m: 0.25}, CHALK = {c: 0xf4f1e8, r: 0.95, g: 0.12};
const paint = (c, k = 1) => new THREE.MeshBasicMaterial({color: new THREE.Color(...c).multiplyScalar(k), toneMapped: false});
const LAMPS = {green: [0.25, 1.5, 0.55], amber: [1.9, 0.95, 0.15], red: [2.2, 0.22, 0.12], dark: [0.02, 0.025, 0.03]};

/** The wall's own metres (x the right hand of who looks at it, y up, z out of the wall) into the place's. */
export function wallBasis(at, yaw) {
  const a = yaw * D2R, out = [-Math.sin(a), 0, -Math.cos(a)];
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(out[2], 0, -out[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...out)).setPosition(...at);
}

function headGeometry() {
  const k = new Kit();
  k.add(bbox(0.17, 0.145, 0.34, 0.02), SHELL, {p: [0, 0, 0.01]});
  k.add(bbox(0.196, 0.016, 0.40, 0.005), P.orange, {p: [0, 0.083, -0.025]}); // the hood
  k.add(bbox(0.150, 0.124, 0.03, 0.008), DARK, {p: [0, 0, -0.166]});
  k.add(cyl(0.052, 0.07, 0.006, 26), DARK, {p: [0, 0.006, -0.168], r: [-Math.PI / 2, 0, 0]});
  k.add(ring(0.040, 0.054, 0.012, 0.002, 26), STEEL, {p: [0, 0.006, -0.232], r: [-Math.PI / 2, 0, 0]});
  k.add(cyl(0.040, 0.006, 0.002, 26), {c: 0x0c2230, r: 0.08, m: 0.4, g: 0.25}, {p: [0, 0.006, -0.226], r: [-Math.PI / 2, 0, 0]});
  k.add(cyl(0.013, 0.008, 0.002, 14), {c: 0x9fd4f0, r: 0.1, g: 0.7}, {p: [0.012, 0.018, -0.2305], r: [-Math.PI / 2, 0, 0]});
  for (let i = 0; i < 4; i++) k.add(bbox(0.150, 0.006, 0.05, 0.002), CASE, {p: [0, -0.045 + i * 0.03, 0.19]});
  k.add(tube([[0.05, 0.02, 0.19], [0.05, 0.06, 0.26], [0.02, 0.15, 0.2], [0, 0.2, 0.06]], 0.008, 16, 7), P.rubber);
  return k.merge();
}
function yokeGeometry() {
  const k = new Kit();
  k.add(cyl(0.046, 0.05, 0.006, 22), STEEL, {p: [0, 0.095, 0]});
  k.add(bbox(0.232, 0.02, 0.07, 0.006), CASE, {p: [0, 0.10, 0]});
  for (const s of [-1, 1]) { k.add(bbox(0.018, 0.13, 0.062, 0.006), CASE, {p: [s * 0.107, 0.04, 0]}); k.add(cyl(0.02, 0.012, 0.003, 14), STEEL, {p: [s * 0.114, 0, 0], r: [0, 0, s * Math.PI / 2 * -1]}); }
  return k.merge();
}
/** On the wall, drawn once: the plate, the arm, the pipe of its cable. */
function bracketOf(c) {
  const k = new Kit();
  k.add(bbox(0.20, 0.26, 0.035, 0.008), CASE, {p: [0, 0.02, 0.018]});
  for (const [x, y] of [[-0.075, 0.12], [0.075, 0.12], [-0.075, -0.08], [0.075, -0.08]]) k.add(cyl(0.009, 0.008, 0.002, 8), STEEL, {p: [x, y, 0.035], r: [Math.PI / 2, 0, 0]});
  k.add(bbox(0.07, 0.07, OUT, 0.012), CASE, {p: [0, 0.02, OUT / 2 + 0.01]});
  k.add(cyl(0.05, 0.035, 0.006, 22), STEEL, {p: [0, -0.035, OUT]});
  k.add(bbox(0.028, 0.62, 0.028, 0.006), CASE, {p: [0.13, 0.33, 0.016]});
  k.add(tube([[0.13, 0.06, 0.03], [0.12, 0.02, 0.07], [0.05, 0.05, 0.12]], 0.008, 12, 7), P.rubber);
  // Somebody pays for its silence: a chalk cross on the arm for who knows where to look.
  if (c.honesty < 0.5) for (const r of [-Math.PI / 4, Math.PI / 4]) {
    for (const s of [-1, 1]) k.add(bbox(0.002, 0.011, 0.08, 0.0006), CHALK, {p: [s * 0.0362, 0.02, 0.17], r: [r, 0, 0]});
    k.add(bbox(0.011, 0.002, 0.08, 0.0006), CHALK, {p: [0, -0.0162, 0.17], r: [0, r, 0]});
  }
  return k.merge().applyMatrix4(wallBasis(c.at, c.wall));
}
function coverGeometry() {
  const k = new Kit(), cloth = {c: 0x2f3a45, r: 0.95};
  k.add(bbox(0.205, 0.175, 0.15, 0.03), cloth, {p: [0, -0.004, -0.20]});
  k.add(bbox(0.214, 0.186, 0.018, 0.008), P.orange, {p: [0, -0.002, -0.128]});
  k.add(bbox(0.05, 0.12, 0.10, 0.02), cloth, {p: [0.05, -0.12, -0.19], r: [0.2, 0, 0.25]});
  k.add(bbox(0.04, 0.09, 0.09, 0.02), cloth, {p: [-0.055, -0.11, -0.20], r: [-0.15, 0, -0.2]});
  return k.merge();
}
/** A broken lens: jagged glass and a black star. */
function crackGeometry() {
  const k = new Kit();
  k.add(cyl(0.056, 0.008, 0.002, 7), {c: 0x050607, r: 0.9}, {p: [0, 0.006, -0.238], r: [-Math.PI / 2, 0.4, 0]});
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; k.add(bbox(0.004, 0.035 + 0.012 * (i % 3), 0.004, 0.001), {c: 0xbfd0da, r: 0.15}, {p: [Math.cos(a) * 0.036, 0.006 + Math.sin(a) * 0.036, -0.243], r: [0, 0, a - Math.PI / 2]}); }
  return k.merge();
}
/** The beam of a camera: narrower than what it sees, it only says where it looks. */
function beamGeometry(fov) {
  const n = 40, m = 8, h = fov * 0.5 * NARROW * D2R, from = 0.235, r0 = 0.036, pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= m; j++) {
    const s = from + (LONG - from) * j / m, r = r0 + Math.tan(h) * (s - from);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); pos.push(c * r, d * r + 0.006, -s); nor.push(c * Math.cos(h), d * Math.cos(h), Math.sin(h)); uv.push(i / n, 1 - j / m); }
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** Its light: soft at the rim, gone at the end, as the cones under the lamps (dock.mjs). */
const beamMaterial = (c) => new THREE.ShaderMaterial({
  uniforms: {uC: {value: new THREE.Color(...c)}},
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying float vT; varying vec3 vN; varying vec3 vV;
    void main() {
      vT = uv.y;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform vec3 uC; varying float vT; varying vec3 vN; varying vec3 vV;
    void main() {
      #include <logdepthbuf_fragment>
      float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.7);
      gl_FragColor = vec4(uC * rim * pow(max(vT, 0.0), 1.9), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

// ---- the box
function boxGeometry() {
  const k = new Kit(), [w, h, d] = BOX;
  // A shallow tray on the wall, its lever and the fuses in it.
  k.add(bbox(w, h, 0.02, 0.004), CASE, {p: [0, 0, 0.011]});
  for (const s of [-1, 1]) { k.add(bbox(0.02, h, d, 0.005), CASE, {p: [s * (w / 2 - 0.01), 0, d / 2]}); k.add(bbox(w, 0.02, d, 0.005), CASE, {p: [0, s * (h / 2 - 0.01), d / 2]}); }
  k.add(bbox(0.13, 0.26, 0.05, 0.008), DARK, {p: [-0.09, 0.05, 0.04]});
  for (let i = 0; i < 5; i++) { k.add(bbox(0.042, 0.08, 0.045, 0.004), P.white, {p: [0.05 + (i % 3) * 0.052, 0.17 - Math.floor(i / 3) * 0.13, 0.04]}); k.add(bbox(0.014, 0.022, 0.02, 0.003), i === 4 ? P.orange : P.dark, {p: [0.05 + (i % 3) * 0.052, 0.18 - Math.floor(i / 3) * 0.13, 0.07]}); }
  k.add(tube([[-0.12, -0.28, 0.05], [-0.11, -0.18, 0.07], [-0.09, -0.08, 0.05]], 0.009, 12, 7), P.red);
  k.add(tube([[-0.02, -0.28, 0.05], [-0.03, -0.19, 0.08], [-0.06, -0.08, 0.05]], 0.009, 12, 7), P.blue);
  k.add(tube([[0.10, -0.28, 0.05], [0.11, -0.14, 0.09], [0.10, -0.02, 0.05]], 0.009, 12, 7), P.yellow);
  // The pipes that come to it out of the wall above.
  for (const x of [-0.13, 0, 0.13]) k.add(cyl(0.017, 0.5, 0.003, 12), STEEL, {p: [x, h / 2 - 0.01, 0.045]});
  k.add(bbox(0.36, 0.03, 0.05, 0.006), CASE, {p: [0, h / 2 + 0.32, 0.03]});
  return k.merge();
}
/** The door, its hinge on the left: x from 0. */
function doorGeometry() {
  const k = new Kit(), [w, h] = BOX;
  k.add(bbox(w, h, 0.018, 0.006), CASE, {p: [w / 2, 0, 0]});
  k.add(bbox(w - 0.06, h - 0.06, 0.006, 0.003), {c: 0x6b757d, r: 0.5, m: 0.2}, {p: [w / 2, 0, 0.010]});
  k.add(bbox(0.024, 0.11, 0.028, 0.006), P.dark, {p: [w - 0.045, -0.02, 0.02]});
  for (const s of [-1, 1]) k.add(cyl(0.012, 0.06, 0.003, 10), STEEL, {p: [0, s * 0.2 - 0.03, 0.004]});
  return k.merge();
}
function leverGeometry() {
  const k = new Kit();
  k.add(cyl(0.02, 0.075, 0.004, 14), STEEL, {p: [-0.0375, 0, 0], r: [0, 0, -Math.PI / 2]});
  k.add(bbox(0.026, 0.026, 0.12, 0.006), P.red, {p: [0, 0, 0.06]});
  k.add(bbox(0.075, 0.036, 0.036, 0.010), P.red, {p: [0, 0, 0.125]});
  return k.merge();
}
/** What the door says: the sign of current, a camera, the names. */
function doorTexture(name) {
  const cv = document.createElement('canvas'); cv.width = 400; cv.height = 300;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.fillStyle = '#e9e2d3'; c.fillRect(0, 0, 400, 300);
  c.fillStyle = COL.yellow; c.beginPath(); c.moveTo(70, 24); c.lineTo(122, 116); c.lineTo(18, 116); c.closePath(); c.fill();
  c.lineWidth = 7; c.strokeStyle = '#16191c'; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = '#16191c'; c.beginPath(); for (const [x, y] of [[76, 48], [54, 82], [68, 82], [62, 108], [88, 72], [73, 72], [82, 48]]) c.lineTo(x, y); c.closePath(); c.fill();
  // The camera.
  c.save(); c.translate(262, 70); c.rotate(-0.16); c.fillRect(-74, -26, 112, 52); c.beginPath(); c.moveTo(38, -16); c.lineTo(66, -28); c.lineTo(66, 28); c.lineTo(38, 16); c.fill(); c.restore();
  c.fillRect(212, 96, 14, 26); c.fillRect(190, 116, 58, 10);
  const [head, rest = ''] = name.split(': ');
  c.textBaseline = 'middle'; c.textAlign = 'center';
  const fit = (s, px, y, w = 800) => { do c.font = `${w} ${px}px ${FONT}`; while (c.measureText(s).width > 372 && --px > 16); c.fillText(s, 200, y); };
  fit(head.toUpperCase(), 44, 172);
  const words = rest.split(' '), rows = [''];
  for (const w of words) { const s = rows.at(-1) ? `${rows.at(-1)} ${w}` : w; if (s.length > 20 && rows.at(-1)) rows.push(w); else rows[rows.length - 1] = s; }
  rows.slice(0, 2).forEach((s, i) => fit(s, 36, 222 + i * 42 - (rows.length < 2 ? -14 : 0), 700));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function createEyes(R, D) {
  const {g, view} = R, cams = [], boxes = [], byPlace = {};
  const mat = solidMaterial({key: 'watch'});
  const glow = Object.fromEntries(Object.entries(LAMPS).map(([k, v]) => [k, paint(v)]));
  const beamMat = Object.fromEntries(Object.entries({green: [0.07, 0.10, 0.11], amber: [0.26, 0.15, 0.04], red: [0.34, 0.06, 0.04]}).map(([k, v]) => [k, beamMaterial(v)]));
  const head = headGeometry(), yoke = yokeGeometry(), cloth = coverGeometry(), crack = crackGeometry(), bulb = new THREE.SphereGeometry(0.0135, 14, 10), cones = new Map();
  const statics = {};
  const put = (place, geo) => (statics[place] ??= []).push(geo);
  for (const c of D.cameras) {
    const b = view.built[c.place]?.group, f = g.frames[c.place];
    if (!b || !f) continue;
    put(c.place, bracketOf(c));
    const a = c.wall * D2R, at = [c.at[0] - Math.sin(a) * OUT, c.at[1] - DOWN, c.at[2] - Math.cos(a) * OUT];
    const turnY = new THREE.Group(), nod = new THREE.Group(), body = new THREE.Mesh(head, mat), hold = new THREE.Mesh(yoke, mat);
    turnY.name = `watch:${c.id}`; turnY.position.set(...at); turnY.add(hold, nod); nod.add(body);
    body.receiveShadow = hold.receiveShadow = true;
    const lamp = new THREE.Mesh(bulb, glow.green); lamp.position.set(0.052, 0.046, -0.184); nod.add(lamp);
    if (!cones.has(c.fov)) cones.set(c.fov, beamGeometry(c.fov));
    const beam = new THREE.Mesh(cones.get(c.fov), beamMat.green); beam.renderOrder = 4; beam.userData.noCast = true; nod.add(beam);
    const cover = new THREE.Mesh(cloth, mat), hole = new THREE.Mesh(crack, mat); cover.visible = hole.visible = false; nod.add(cover, hole);
    const halo = glowSprite(new THREE.Color(1, 1, 1), 0.34, 0.8); halo.userData.noCast = true; halo.position.set(0.052, 0.046, -0.20); nod.add(halo);
    b.add(turnY);
    const q = {...c, f, turnY, nod, lamp, beam, cover, hole, halo, at, sys: f.toSys(at), yaw: c.yaw * D2R, pitch: c.pitch * D2R, toYaw: c.yaw * D2R, toPitch: c.pitch * D2R, see: 0, off: '', d: 1e9, moved: 0, k: 0};
    cams.push(q); (byPlace[c.place] ??= []).push(q);
  }
  const boxG = boxGeometry(), doorG = doorGeometry(), leverG = leverGeometry();
  for (const x of D.boxes) {
    const b = view.built[x.place]?.group, f = g.frames[x.place];
    if (!b || !f) continue;
    const m = wallBasis(x.at, x.yaw);
    put(x.place, boxG.clone().applyMatrix4(m));
    const root = new THREE.Group(), door = new THREE.Group(), leaf = new THREE.Mesh(doorG, mat), lever = new THREE.Mesh(leverG, mat);
    root.name = `watch:${x.id}`; m.decompose(root.position, root.quaternion, root.scale);
    door.position.set(-BOX[0] / 2, 0, BOX[2] + 0.004); door.add(leaf);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.2475), new THREE.MeshStandardMaterial({map: doorTexture(x.name), roughness: 0.7})); paper.position.set(BOX[0] / 2 - 0.015, 0.06, 0.0145); paper.receiveShadow = true; door.add(paper);
    lever.position.set(-0.09, 0.05, 0.05);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 14).rotateX(Math.PI / 2), glow.green); lamp.position.set(BOX[0] / 2 + 0.115, -0.235, 0.014); door.add(lamp);
    leaf.receiveShadow = lever.receiveShadow = true;
    root.add(door, lever); b.add(root);
    const a = x.yaw * D2R, near = [x.at[0] - Math.sin(a) * 0.1, x.at[1], x.at[2] - Math.cos(a) * 0.1];
    boxes.push({...x, f, root, door, lever, lamp, sys: f.toSys(near), off: false, open: 0, wish: 0, k: 0, d: 1e9});
  }
  for (const [place, l] of Object.entries(statics)) {
    const m = new THREE.Mesh(mergeGeometries(l), mat); m.name = `watch:fixed:${place}`; m.receiveShadow = true; view.built[place].group.add(m);
  }

  const turnTo = (a, b) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
  let read = -1;
  /** The core's words of a moment: where each one looks, what it sees. */
  function news(st) {
    if (read === R.stT) return;
    read = R.stT;
    const now = new Map((st.cams ?? []).map((c) => [c[0], c]));
    for (const c of cams) {
      const q = now.get(c.id);
      if (!q) { c.there = false; continue; }
      if (!c.there) { c.yaw = q[1]; c.pitch = q[2]; }
      c.there = true;
      [, c.toYaw, c.toPitch] = q;
      const was = c.see, off = c.off; c.see = q[3]; c.off = q[4];
      if (c.d < 26 && off === '' && c.off === '') {
        if (!was && c.see) R.sfx('watchSees', {gain: 0.45, at: c.sys});
        if (was && !c.see) R.sfx('watchLost', {gain: 0.4, at: c.sys});
      }
    }
    const off = new Set(st.off ?? []);
    for (const b of boxes) b.off = off.has(b.id);
  }
  /** `hold`: the box or the camera under the player's hand and how far it is, 0…1. */
  function step(dt, hold = null) {
    const eye = R.game.eyeWorld();
    news(R.st.watch ?? {});
    for (const c of cams) {
      c.d = dist(eye, c.sys);
      const near = c.d < FAR;
      c.turnY.visible = near;
      if (!near) continue;
      const live = c.off === '' && c.there;
      // Between two words of the core the head goes on evenly; a dead one hangs.
      const y = turnTo(c.yaw, c.toYaw), p = (c.off === 'shot' ? -0.95 : c.off === 'power' ? -0.72 : c.toPitch) - c.pitch, k = Math.min(1, dt * 5.5);
      c.moved = live ? Math.abs(y * k) / Math.max(dt, 1e-3) : 0;
      c.yaw += live ? y * k : 0; c.pitch += p * (live ? k : Math.min(1, dt * 2.2));
      c.turnY.rotation.y = c.yaw; c.nod.rotation.x = c.pitch;
      c.nod.rotation.z = c.off === 'shot' ? 0.24 : 0;
      const look = !live ? 'dark' : c.see === 2 ? 'red' : c.see === 1 ? 'amber' : 'green';
      // Red blinks: it is written down.
      const on = look !== 'red' || (g.t * 3.2) % 1 < 0.62;
      c.lamp.material = on ? glow[look] : glow.dark;
      c.halo.visible = live && on && c.d < 60;
      if (c.halo.visible) { c.halo.material.color.setRGB(...LAMPS[look]).multiplyScalar(0.5); c.halo.scale.setScalar((look === 'green' ? 0.16 : 0.34) + c.d * (look === 'green' ? 0.004 : 0.010)); }
      c.beam.visible = live && c.d < BEAM;
      if (c.beam.visible) c.beam.material = beamMat[look];
      c.cover.visible = c.off === 'cover'; c.hole.visible = c.off === 'shot';
    }
    for (const b of boxes) {
      b.d = dist(eye, b.sys);
      b.root.visible = b.d < FAR;
      if (!b.root.visible) continue;
      const mine = hold?.id === b.id;
      b.wish = mine || b.off || g.t < (b.until ?? 0) ? 1 : 0;
      b.open += clamp(b.wish - b.open, -dt * 2.6, dt * 3.4);
      b.k += clamp((b.off ? 1 : mine ? hold.k * 0.25 : 0) - b.k, -dt * 7, dt * 9);
      b.door.rotation.y = -OPEN * b.open * b.open * (3 - 2 * b.open);
      b.lever.rotation.x = -0.7 + 1.45 * b.k;
      b.lamp.material = b.off ? ((g.t * 1.4) % 1 < 0.5 ? glow.red : glow.dark) : glow.green;
    }
  }
  /** The nearest camera that turns, for its motor. */
  function motor() {
    let best = null;
    for (const c of cams) if (c.moved > 0.02 && c.d < 11 && (!best || c.d < best.d)) best = c;
    return best;
  }
  /** What the dot is on: a box, or a lens that the hand reaches. */
  function aim() {
    const max = D.numbers.reach, cands = [];
    for (const b of boxes) if (b.d < max + 0.3) cands.push({p: b.sys, r: 0.27, reach: max, box: b});
    for (const c of cams) if (c.d < max + 0.3) cands.push({p: c.sys, r: 0.2, reach: max, cam: c, bias: 0.1});
    return cands.length ? R.gaze(cands) : null;
  }
  /** Where the hand takes the lever of a box: its red grip, wherever it is now. */
  const V = new THREE.Vector3();
  function grip(b) {
    b.lever.updateMatrix(); b.root.updateMatrix();
    V.set(0, 0, 0.125).applyMatrix4(b.lever.matrix).applyMatrix4(b.root.matrix);
    return b.f.toSys([V.x, V.y, V.z]);
  }
  /** The cameras that see the player now. */
  const sees = () => cams.filter((c) => c.there && c.see > 0 && c.off === '');

  return {
    cams, boxes, byPlace, step, motor, aim, sees, grip,
    byId: (id) => cams.find((c) => c.id === id) ?? boxes.find((b) => b.id === id) ?? null,
    /** The debugger was here: heads stand at once where the core has them. */
    clear() { for (const c of cams) c.there = false; read = -1; for (const b of boxes) { b.open = b.k = 0; b.until = 0; } },
    tools: {add, sub, mad, len, dot, norm},
  };
}
