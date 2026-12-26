// The wristband's body: the left forearm in the suit's sleeve, the glove, the
// band with its own small face, the projected panel, its glow and the beam.
// Everything is laid out in the camera's frame in metres at arm's length and
// then drawn at SHRINK of that about the eyes: the picture is the same, and
// the arm never cuts into a wall the player stands at.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {PW, PH, C} from './style.mjs';
import {createHolo, OWN_DEPTH} from './holo.mjs';

export const SHRINK = 0.42;
/** The panel hangs this far ahead, m; at 75° it covers PX_W × PX_H of a 1080-line frame. */
const DIST = 0.55, HALF = Math.tan(37.5 * Math.PI / 180);
const PX = (2 * DIST * HALF) / 1080; // metres of one frame pixel at DIST
const PX_W = 1290, PX_H = 806;
export const PANEL_W = PX_W * PX, PANEL_H = PX_H * PX;
/** The panel's middle in frame pixels from the centre of the view (right, up). */
const OFF = [26, 62];
const CURVE = 3.8; // radius of its bend, m
export const FACE_W = 420, FACE_H = 264;

const smooth = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

function bentPlane(w, h, nx = 28) {
  const geo = new THREE.PlaneGeometry(w, h, nx, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / CURVE;
    p.setX(i, Math.sin(a) * CURVE);
    p.setZ(i, (1 - Math.cos(a)) * CURVE);
  }
  geo.computeVertexNormals();
  return geo;
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d', {willReadFrequently: true}), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const place = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return geo;
};
const merged = (list) => mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)));

/** A finger: capsules bent one after another, from `at`, curling down (−y). */
function finger(at, yaw, bends, lens, r) {
  const out = [];
  let p = new THREE.Vector3(...at), pitch = 0;
  bends.forEach((b, i) => {
    pitch += b;
    const d = new THREE.Vector3(Math.cos(pitch) * Math.cos(yaw), -Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw));
    const rr = r * (1 - i * 0.09), L = lens[i];
    const cap = new THREE.CapsuleGeometry(rr, L, 5, 12);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    cap.applyQuaternion(q);
    const mid = p.clone().addScaledVector(d, L / 2);
    cap.translate(mid.x, mid.y, mid.z);
    out.push(cap);
    p = p.clone().addScaledVector(d, L);
  });
  return out;
}

export function buildBand(panelCanvas) {
  const group = new THREE.Group();
  group.name = 'wristband';
  const rig = new THREE.Group(); // everything, at SHRINK about the eyes
  rig.scale.setScalar(SHRINK);
  group.add(rig);

  // ---- the arm: x along the forearm to the hand, y out of its back (the band's face)
  const arm = new THREE.Group();
  rig.add(arm);
  const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({color, roughness, metalness, ...extra});
  const lathe = (pts, sy = 0.88, seg = 36) => {
    const l = new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(r, x)), seg);
    l.rotateZ(-Math.PI / 2); // the axis along +x
    l.scale(1, sy, 1);
    return l;
  };
  const sleeve = merged([
    lathe([[-0.40, 0.062], [-0.30, 0.060], [-0.20, 0.0555], [-0.12, 0.050], [-0.078, 0.0472], [-0.070, 0.0472]]),
    lathe([[-0.070, 0.0472], [-0.066, 0.0508], [-0.050, 0.0508], [-0.046, 0.0470], [-0.034, 0.0440]]),
  ]);
  const seam = merged([
    lathe([[-0.0605, 0.0514], [-0.0555, 0.0514]]),
    place(new RoundedBoxGeometry(0.19, 0.0022, 0.007, 2, 0.001), -0.215, 0.0492, 0.016, 0.32, 0, -0.035),
  ]);
  const glove = merged([
    lathe([[0.030, 0.0425], [0.036, 0.0470], [0.049, 0.0470], [0.053, 0.0430], [0.062, 0.0395]], 0.86),
    place(new RoundedBoxGeometry(0.104, 0.036, 0.086, 5, 0.016), 0.103, -0.004, 0.0, 0, 0, -0.05),
    ...finger([0.150, -0.006, -0.031], -0.07, [0.30, 0.55, 0.42], [0.036, 0.026, 0.018], 0.0112),
    ...finger([0.155, -0.005, -0.0105], -0.02, [0.24, 0.50, 0.40], [0.041, 0.029, 0.019], 0.0116),
    ...finger([0.154, -0.005, 0.0105], 0.03, [0.20, 0.46, 0.38], [0.039, 0.028, 0.019], 0.0116),
    ...finger([0.148, -0.006, 0.0310], 0.10, [0.17, 0.42, 0.36], [0.034, 0.024, 0.017], 0.0106),
    ...finger([0.085, -0.010, 0.040], 0.78, [0.22, 0.30, 0.25], [0.040, 0.026, 0.018], 0.0126),
  ]);
  const plate = merged([
    place(new RoundedBoxGeometry(0.060, 0.008, 0.062, 4, 0.0035), 0.108, 0.0165, 0.0, 0, 0, -0.05),
    place(new RoundedBoxGeometry(0.018, 0.006, 0.013, 3, 0.0025), 0.1555, 0.0085, -0.0315, 0, 0, -0.25),
    place(new RoundedBoxGeometry(0.018, 0.006, 0.013, 3, 0.0025), 0.1605, 0.0095, -0.0105, 0, 0, -0.22),
    place(new RoundedBoxGeometry(0.018, 0.006, 0.013, 3, 0.0025), 0.1595, 0.0095, 0.0105, 0, 0, -0.20),
    place(new RoundedBoxGeometry(0.018, 0.006, 0.013, 3, 0.0025), 0.1535, 0.0085, 0.0315, 0, 0, -0.18),
  ]);
  // The band: a ring round the wrist, the flat body on its back, trims, the emitter.
  const strap = merged([
    lathe([[-0.034, 0.0440], [-0.031, 0.0478], [0.027, 0.0478], [0.030, 0.0440]]),
    place(new RoundedBoxGeometry(0.094, 0.017, 0.066, 5, 0.007), -0.002, 0.0465, 0.0),
  ]);
  const trim = merged([
    place(new RoundedBoxGeometry(0.088, 0.0030, 0.060, 3, 0.0014), -0.002, 0.0556, 0.0),
    place(new RoundedBoxGeometry(0.014, 0.0055, 0.004, 2, 0.0018), -0.030, 0.0480, 0.0338),
    place(new RoundedBoxGeometry(0.014, 0.0055, 0.004, 2, 0.0018), -0.010, 0.0480, 0.0338),
  ]);
  const shell = std(0x4b535c, 0.62, 0.02), dark = std(0x23272d, 0.72, 0.0), body = std(0x14171b, 0.38, 0.45), steel = std(0x8d98a2, 0.34, 0.85), accent = std(0xe8752a, 0.5, 0.05, {emissive: 0xe8752a, emissiveIntensity: 0.10});
  for (const [geo, mat] of [[sleeve, shell], [seam, accent], [glove, dark], [plate, shell], [strap, body], [trim, steel]]) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    arm.add(m);
  }

  // The band's own face: time, water, air, the lamp.
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = FACE_W; faceCanvas.height = FACE_H;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.0823, 0.0517), new THREE.MeshBasicMaterial({map: faceTex, toneMapped: false}));
  face.rotation.x = -Math.PI / 2;
  face.position.set(-0.002, 0.0573, 0.0005);
  face.frustumCulled = false;
  arm.add(face);
  // The emitter: a slit on the far edge of the band, lit while the panel is up.
  const emitMat = new THREE.MeshBasicMaterial({color: 0x58d9ff, toneMapped: false});
  const emitter = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.0036, 0.0036, 2, 0.0014), emitMat);
  emitter.position.set(-0.002, 0.0556, -0.0318);
  emitter.frustumCulled = false;
  arm.add(emitter);
  // The lamp of a new message, with its halo.
  const lampMat = new THREE.MeshBasicMaterial({color: 0x58d9ff, toneMapped: false});
  const lamp = new THREE.Mesh(new RoundedBoxGeometry(0.0125, 0.0042, 0.0062, 2, 0.0016), lampMat);
  lamp.position.set(0.0365, 0.0556, 0.0338);
  lamp.frustumCulled = false;
  const haloTex = canvasTexture(64, 64, (h) => {
    const gr = h.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(150,236,255,0.95)'); gr.addColorStop(0.3, 'rgba(88,217,255,0.42)'); gr.addColorStop(1, 'rgba(88,217,255,0)');
    h.fillStyle = gr; h.fillRect(0, 0, 64, 64);
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.05), new THREE.MeshBasicMaterial({map: haloTex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(0.0365, 0.0612, 0.0338);
  halo.frustumCulled = false; halo.renderOrder = 47;
  arm.add(lamp, halo);

  // ---- the panel
  const proj = new THREE.Group();
  rig.add(proj);
  proj.position.set(OFF[0] * PX, OFF[1] * PX, -DIST - 0.012);
  proj.rotation.set(-0.035, 0.03, 0);
  const tex = new THREE.CanvasTexture(panelCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 1;
  const screenMat = new THREE.MeshBasicMaterial({map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, premultipliedAlpha: false});
  const screen = new THREE.Mesh(bentPlane(PANEL_W, PANEL_H), screenMat);
  screen.renderOrder = 50; screen.frustumCulled = false;
  const glowTex = canvasTexture(256, 160, (h, w, hh) => {
    // A soft light round the glass: nothing in the middle, brightest at the edge.
    const img = h.createImageData(w, hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const dx = Math.max(0, Math.abs(x - w / 2 + 0.5) - w * 0.39) / (w * 0.11), dy = Math.max(0, Math.abs(y - hh / 2 + 0.5) - hh * 0.385) / (hh * 0.115);
      const d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(1 - d, 2.2);
      const i = (y * w + x) * 4;
      img.data[i] = 88; img.data[i + 1] = 217; img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 36);
    }
    h.putImageData(img, 0, 0);
  });
  const glowMat = new THREE.MeshBasicMaterial({map: glowTex, transparent: true, depthTest: false, depthWrite: false}); // light, not a picture: three brings it to the screen with the room
  const glow = new THREE.Mesh(bentPlane(PANEL_W / 0.78, PANEL_H / 0.77), glowMat);
  glow.renderOrder = 49; glow.frustumCulled = false;
  glow.position.z = -0.004;
  // The glass leaves its depth, or the dusty air in front of the far wall would be laid over the letters (game/air.mjs).
  const near = new THREE.Mesh(screen.geometry, new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vQ; void main() { vQ = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Only inside the glass's round corners (`glass` in index.mjs).
    fragmentShader: `${OWN_DEPTH} varying vec2 vQ;
      void main() { if (length(max(abs(vQ) * vec2(${PW}.0, ${PH}.0) - vec2(${PW / 2 - 35}.0, ${PH / 2 - 35}.0), 0.0)) > 30.0) discard; gl_FragColor = vec4(0.0); gl_FragDepth = OWN_DEPTH(1.0); }`,
    transparent: true, colorWrite: false, depthWrite: true, depthTest: true, // not AlwaysDepth: three.js turns it into «never» with a reversed depth
  }));
  near.renderOrder = 48.9; near.frustumCulled = false; near.userData.noCast = true;
  proj.add(near, glow, screen);

  // The cursor: its own small quad, so moving it uploads nothing.
  const curTex = canvasTexture(64, 64, (h) => {
    h.lineJoin = 'round';
    const p = new Path2D('M8 5L8 47L19.5 37.5L27.5 55L36 51.2L28.2 34L43 33Z');
    h.shadowColor = 'rgba(0,0,0,0.85)'; h.shadowBlur = 6;
    h.lineWidth = 6; h.strokeStyle = 'rgba(3,12,17,0.95)'; h.stroke(p);
    h.shadowBlur = 0; h.fillStyle = '#f4fbff'; h.fill(p);
  });
  const CUR = 46 / PW * PANEL_W;
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(CUR, CUR).translate(CUR / 2 - CUR * 8 / 64, -CUR / 2 + CUR * 5 / 64, 0), new THREE.MeshBasicMaterial({map: curTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false}));
  cursor.renderOrder = 52; cursor.frustumCulled = false;
  proj.add(cursor);
  /** A canvas point (units) on the bent glass, in the panel's frame. */
  function onGlass(x, y, out) {
    const a = (x / PW - 0.5) * PANEL_W / CURVE;
    return out.set(Math.sin(a) * CURVE, (0.5 - y / PH) * PANEL_H, (1 - Math.cos(a)) * CURVE + 0.001);
  }

  // A figure of light a page may hang over the glass (holo.mjs).
  const holo = createHolo({unitX: PANEL_W / PW, unitY: PANEL_H / PH, onGlass});
  proj.add(holo.group);

  // The beam from the emitter to the panel's lower edge: a faint sheet and its two edges.
  const beamGeo = new THREE.BufferGeometry();
  const N = 12;
  const pos = new Float32Array((N + 1) * 2 * 3), uv = new Float32Array((N + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= N; i++) {
    uv.set([i / N, 0, i / N, 1], i * 4);
    if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  beamGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  beamGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  beamGeo.setIndex(idx);
  const beamTex = canvasTexture(256, 64, (h, w, hh) => {
    const img = h.createImageData(w, hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const v = 1 - y / (hh - 1); // 0 at the emitter, 1 at the panel
      const u = Math.abs(x / (w - 1) * 2 - 1);
      const edge = Math.exp(-Math.pow((1 - u) * 26, 2)) * 0.8;
      const fine = 0.75 + 0.25 * Math.sin(x * 0.9) * Math.sin(x * 0.23);
      const a = (0.34 * (1 - v) ** 1.6 + 0.10 * (1 - v * 0.4)) * fine + edge * (0.55 - 0.35 * v);
      const i = (y * w + x) * 4;
      img.data[i] = 88; img.data[i + 1] = 217; img.data[i + 2] = 255; img.data[i + 3] = Math.round(Math.max(0, Math.min(1, a * (1 - u ** 14 * 0.2))) * 150);
    }
    h.putImageData(img, 0, 0);
  });
  const beamMat = new THREE.MeshBasicMaterial({map: beamTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending});
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.renderOrder = 46; beam.frustumCulled = false;
  rig.add(beam);

  // ---- poses of the wrist in the camera's frame: {p, x (along the arm), n (the face's normal)}
  const pose = (p, x, n) => {
    const X = new THREE.Vector3(...x).normalize();
    const Y = new THREE.Vector3(...n); Y.addScaledVector(X, -Y.dot(X)).normalize();
    const Z = X.clone().cross(Y);
    return {p: new THREE.Vector3(...p), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z))};
  };
  const UP = pose([-0.115, -0.268, -0.435], [0.94, 0.17, -0.20], [0.10, 0.80, 0.62]);
  const DOWN = pose([-0.26, -0.60, -0.30], [0.80, -0.42, -0.40], [0.10, 0.75, 0.45]);
  const PEEK = pose([-0.335, -0.215, -0.42], [0.86, 0.34, -0.36], [0.42, 0.62, 0.74]);
  const pA = new THREE.Vector3(), qA = new THREE.Quaternion(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  let beamKey = '';

  return {
    group, tex, faceCanvas, faceTex, screen, holo,
    /** The glass's own frame, for what a page draws under its canvas (map/volume.mjs), and the glass: width, height, bend, m. */
    stage: proj, size: [PANEL_W, PANEL_H, CURVE],
    /** Where a canvas point lands on a W × H picture, pixels (tools/wrist-check.mjs measures the text with it). */
    project(x, y, camera, W, H) { proj.updateWorldMatrix(true, false); onGlass(x, y, v).applyMatrix4(proj.matrixWorld).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; },
    /** Move the drawn cursor to a canvas point, or hide it (null). */
    cursorAt(p) { cursor.visible = !!p; if (p) onGlass(p[0], p[1], cursor.position); },
    lamp(k) { lampMat.color.setRGB(0.05 + 0.30 * k, 0.17 + 0.68 * k, 0.21 + 0.79 * k); halo.visible = k > 0.03; halo.material.opacity = k; },
    /**
     * Lay everything out: k the raised arm (0…1), pk the peek, on the panel's
     * unfolding (0…1), fov the camera's angle (degrees) and aspect; bare: the
     * hands are held together or up, the panel hangs over them without the arm.
     */
    layout({camQuat, k, pk, on, fov, aspect, sway, bare = false}) {
      group.visible = k > 0.003 || pk > 0.003;
      if (!group.visible) return;
      arm.visible = !bare;
      group.quaternion.copy(camQuat);
      // The same share of the frame at any angle of view; narrower windows get a smaller panel.
      const f = Math.tan(fov * Math.PI / 360) / HALF * Math.min(1, aspect / 1.45);
      rig.scale.set(SHRINK * f, SHRINK * f, SHRINK);
      const s = smooth(k), sp = smooth(pk) * (1 - s);
      pA.copy(DOWN.p).lerp(PEEK.p, sp).lerp(UP.p, s);
      qA.copy(DOWN.q).slerp(PEEK.q, sp).slerp(UP.q, s);
      arm.position.copy(pA); arm.position.y += sway * 0.004; arm.quaternion.copy(qA);
      const o = smooth(on);
      proj.visible = o > 0.01; beam.visible = proj.visible && !bare;
      emitMat.color.setRGB(0.04 + 0.31 * o, 0.12 + 0.73 * o, 0.16 + 0.84 * o);
      if (!proj.visible) return;
      proj.scale.set(0.94 + 0.06 * o, 0.05 + 0.95 * o, 1);
      proj.position.y = OFF[1] * PX - (1 - o) * PANEL_H * 0.45 + sway * 0.0015;
      screenMat.opacity = o; glowMat.opacity = o; beamMat.opacity = 0.75 * o;
      // The beam's far edge is the panel's lower edge.
      const key = `${o.toFixed(3)}:${sway.toFixed(2)}`;
      if (key === beamKey) return;
      beamKey = key;
      m4.compose(arm.position, arm.quaternion, one);
      proj.updateMatrix();
      for (let i = 0; i <= N; i++) {
        const u = i / N - 0.5;
        v.set(-0.002 + u * 0.050, 0.0575, -0.0318).applyMatrix4(m4);
        onGlass((0.5 + u * 0.93) * PW, PH, v2).applyMatrix4(proj.matrix);
        pos.set([v.x, v.y, v.z, v2.x, v2.y, v2.z], i * 6);
      }
      beamGeo.attributes.position.needsUpdate = true;
    },
    colors: C,
  };
}
