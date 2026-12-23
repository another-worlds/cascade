// The cabinet «Хранилище», the same one at every place (ADR 0089): a white
// shell with a screen over a wide opening. A glass door slides up behind the
// screen; in the lit opening lies a bed of rollers. The bed is a lift: it goes
// down with the thing to the belt under the floor and comes up with the next.
//
// The cabinet's own metres: x to the right of who looks at it, y up from the
// floor, z out of the wall; the origin is the foot of the wall. Its size and
// its opening are the core's numbers (data/mvp-stores.json).
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Kit, bbox, cyl, solidMaterial, P} from '../things.mjs';
import {FONT} from '../../ui/panel.mjs';

/** The screen: its size and how high its middle is, m. */
export const SCREEN = [1.28, 0.8], SCREEN_Y = 1.6;
/** The middle of the bed out of the wall, and how far down the bed goes. */
export const BED_Z = 0.4;
const DEEP = 0.56;
const SHELL = {c: 0xd3d6d4, r: 0.5, m: 0.02}, SEAM = {c: 0x8d9698, r: 0.6}, DARK = {c: 0x14181b, r: 0.45, m: 0.1}, LINER = {c: 0xb6c0c6, r: 0.55, g: 0.2}, SHAFT = {c: 0x39424a, r: 0.7};
const GLOW = {c: 0xfff2dc, r: 0.4, g: 2.6}, COOL = {c: 0xc9ecff, r: 0.4, g: 1.5};
/** The lamp round the opening: free, busy, ready. */
export const LAMP = {free: [0.10, 0.20, 0.24], busy: [1.9, 0.95, 0.12], ready: [0.35, 1.9, 0.7]};

/** The word over the screen: one board for all cabinets. */
function signTex() {
  const cv = document.createElement('canvas'); cv.width = 1536; cv.height = 128;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.fillStyle = '#14181b'; c.fillRect(0, 0, 1536, 128);
  // A box that goes down into the floor.
  c.fillStyle = '#e8752a'; c.beginPath(); c.roundRect(18, 14, 100, 100, 16); c.fill();
  c.strokeStyle = '#14181b'; c.lineWidth = 9; c.lineJoin = 'round';
  c.strokeRect(44, 34, 48, 34); c.beginPath(); c.moveTo(68, 52); c.lineTo(68, 92); c.moveTo(52, 78); c.lineTo(68, 95); c.lineTo(84, 78); c.stroke();
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillStyle = '#f4f8fa'; c.font = `800 92px ${FONT}`; c.fillText('ХРАНИЛИЩЕ', 146, 68);
  c.textAlign = 'right'; c.fillStyle = '#9db0b9'; c.font = `600 50px ${FONT}`; c.fillText('личные вещи', 1516, 68);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** The shared drawings of all cabinets: `make()` builds one, its moving parts apart. */
export function createCabinets({size: [W, H, D], open: [BED, OW, OH]}) {
  const TOP = BED + OH, SIDE = (W - OW) / 2, BACK = 0.09;
  function body() {
    const k = new Kit(), box = (w, h, d, x, y, z, paint, b = 0.004) => k.add(bbox(w, h, d, b), paint, {p: [x, y, z]});
    // The shell: a dark foot, two sides, a roof, the front under the opening.
    box(W - 0.06, 0.06, D - 0.05, 0, 0.03, (D - 0.05) / 2, DARK);
    for (const s of [-1, 1]) {
      box(SIDE, H - 0.05, D, s * (W - SIDE) / 2, 0.05 + (H - 0.05) / 2, D / 2, SHELL, 0.012);
      box(0.012, 0.62, 0.004, s * (W / 2 - 0.02), 1.6, D + 0.001, P.orange, 0.002);
    }
    box(W, 0.05, D, 0, H - 0.025, D / 2, SHELL, 0.012);
    box(OW, BED - 0.10, 0.022, 0, 0.06 + (BED - 0.10) / 2, D - 0.016, SHELL, 0.006);
    box(OW, 0.034, 0.05, 0, BED - 0.018, D - 0.026, P.steel, 0.007);
    // On the front: the seams of a service door, its lock, slots for the air, the sign of a box that goes down.
    for (const x of [-0.70, -0.06]) box(0.005, BED - 0.18, 0.003, x, 0.33, D - 0.004, SEAM, 0.001);
    for (const y of [0.09, 0.57]) box(0.645, 0.005, 0.003, -0.38, y, D - 0.004, SEAM, 0.001);
    box(0.035, 0.11, 0.008, -0.115, 0.34, D - 0.003, DARK, 0.003); box(0.012, 0.03, 0.006, -0.115, 0.34, D + 0.002, P.steel, 0.002);
    for (let i = 0; i < 7; i++) box(0.40, 0.012, 0.004, 0.42, 0.14 + i * 0.030, D - 0.004, DARK, 0.002);
    box(0.17, 0.17, 0.004, 0.31, 0.47, D - 0.004, P.orange, 0.02);
    box(0.088, 0.056, 0.003, 0.31, 0.505, D - 0.001, DARK, 0.004); box(0.016, 0.07, 0.003, 0.31, 0.452, D - 0.001, DARK, 0.002);
    for (const s of [-1, 1]) k.add(bbox(0.016, 0.052, 0.003, 0.002), DARK, {p: [0.31 + s * 0.016, 0.428, D - 0.001], r: [0, 0, s * -0.785]});
    for (let i = 0; i < 3; i++) box(0.19 - i * 0.05, 0.012, 0.003, 0.525 - i * 0.025, 0.505 - i * 0.032, D - 0.004, SEAM, 0.002);
    // The dark board of the screen; the door hides behind it.
    box(OW, H - 0.05 - TOP - 0.012, 0.022, 0, (H - 0.05 + TOP + 0.012) / 2, D - 0.020, DARK, 0.004);
    for (const s of [-1, 1]) {
      box(0.006, 0.80, 0.004, s * 0.69, SCREEN_Y, D - 0.008, {c: 0xe8752a, r: 0.5, g: 0.9}, 0.002);
      for (let i = 0; i < 5; i++) box(0.045, 0.006, 0.004, s * 0.727, 1.26 + i * 0.022, D - 0.009, SEAM, 0.001);
    }
    // Inside: a light box over a shaft.
    box(OW, TOP - 0.02, 0.012, 0, (TOP + 0.06) / 2, BACK, SHAFT, 0.002);
    box(OW - 0.02, OH - 0.01, 0.006, 0, BED + OH / 2, BACK + 0.009, LINER, 0.002);
    for (const s of [-1, 1]) {
      box(0.006, TOP - 0.07, D - BACK - 0.08, s * (OW / 2 - 0.004), (TOP + 0.05) / 2, (D + BACK - 0.08) / 2 + 0.02, LINER, 0.002);
      box(0.014, OH - 0.05, 0.010, s * (OW / 2 - 0.035), BED + OH / 2, BACK + 0.018, COOL, 0.004);
    }
    box(OW, 0.010, D - BACK - 0.06, 0, TOP + 0.007, (D + BACK - 0.06) / 2, LINER, 0.002);
    box(OW - 0.12, 0.010, 0.032, 0, TOP - 0.002, D - 0.10, GLOW, 0.003);
    box(OW, 0.008, D - BACK - 0.06, 0, 0.066, (D + BACK - 0.06) / 2, SHAFT, 0.002);
    // The mark of the longest thing that goes in: a rule along the back wall.
    for (let i = 0; i <= 15; i++) box(0.004, i % 5 ? 0.018 : 0.036, 0.003, (i / 15 - 0.5) * (OW - 0.06), BED + 0.035 + (i % 5 ? 0 : 0.009), BACK + 0.0135, DARK, 0.0008);
    return k.merge();
  }
  /** The leaf with its foot at the origin. */
  function leaf() {
    const k = new Kit(), S = {c: 0xaeb5b9, r: 0.42, m: 0.2}, box = (w, h, d, x, y, z, paint, b = 0.004) => k.add(bbox(w, h, d, b), paint, {p: [x, y, z]});
    box(OW - 0.01, 0.05, 0.018, 0, OH - 0.026, 0, S); box(OW - 0.01, 0.075, 0.018, 0, 0.038, 0, S);
    for (const s of [-1, 1]) box(0.045, OH - 0.01, 0.018, s * (OW / 2 - 0.028), OH / 2, 0, S);
    for (const x of [-0.25, 0.25]) box(0.022, OH - 0.06, 0.014, x, OH / 2, 0, S);
    box(0.50, 0.012, 0.006, 0, 0.052, 0.011, P.orange, 0.002);
    box(OW - 0.10, 0.012, 0.012, 0, 0.004, 0, P.rubber, 0.002);
    return k.merge();
  }
  /** The bed: rollers in a frame, their upper side at the origin's height. */
  function bed() {
    const k = new Kit(), w = OW - 0.07, box = (a, b, c, x, y, z, paint, r = 0.004) => k.add(bbox(a, b, c, r), paint, {p: [x, y, z]});
    for (const s of [-1, 1]) { box(0.022, 0.05, DEEP, s * (w / 2 - 0.011), -0.026, 0, P.slate); box(w, 0.036, 0.016, 0, -0.030, s * (DEEP / 2 - 0.008), P.slate); }
    box(w - 0.03, 0.006, DEEP - 0.03, 0, -0.056, 0, P.dark, 0.001);
    for (let i = 0; i < 8; i++) k.add(cyl(0.0185, w - 0.05, 0.003, 12), {c: 0xa9b3ba, r: 0.34, m: 0.7}, {p: [-(w - 0.05) / 2, -0.0185, (i - 3.5) * 0.066], r: [0, 0, -Math.PI / 2]});
    return k.merge();
  }
  function lamp() {
    const b = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    return mergeGeometries([b(OW - 0.02, 0.010, 0.006, 0, TOP + 0.018, D - 0.007), ...[-1, 1].map((s) => b(0.010, OH + 0.02, 0.006, s * (OW / 2 + 0.018), BED + OH / 2, D + 0.001))]);
  }
  const mat = solidMaterial({key: 'store'}), glass = new THREE.MeshStandardMaterial({color: 0xb9dcea, transparent: true, opacity: 0.13, roughness: 0.08, metalness: 0, depthWrite: false});
  const geo = {body: body(), leaf: leaf(), bed: bed(), lamp: lamp(), pane: new THREE.PlaneGeometry(OW - 0.10, OH - 0.12), sign: new THREE.PlaneGeometry(1.36, 1.36 * 128 / 1536)};
  const sign = new THREE.MeshBasicMaterial({map: signTex(), toneMapped: false});
  return {
    /** One cabinet: {root, leaf, bed, lamp, light}; its moving parts are set by `pose`. */
    make(name) {
      const root = new THREE.Group(), G = {root}, mesh = (g, m) => { const o = new THREE.Mesh(g, m); root.add(o); return o; };
      root.name = `store:${name}`; root.userData.rooms = 'still'; // behind a shut door it is not drawn (seen.mjs)
      G.body = mesh(geo.body, mat); G.body.castShadow = G.body.receiveShadow = true;
      G.leaf = mesh(geo.leaf, mat); G.leaf.receiveShadow = true;
      const pane = new THREE.Mesh(geo.pane, glass); pane.position.set(0, OH / 2 + 0.012, 0.002); G.leaf.add(pane);
      G.bed = mesh(geo.bed, mat); G.bed.receiveShadow = true;
      G.lamp = mesh(geo.lamp, new THREE.MeshBasicMaterial({color: new THREE.Color(...LAMP.free), toneMapped: false}));
      mesh(geo.sign, sign).position.set(0, 2.052, D - 0.0075);
      G.light = new THREE.PointLight(0xfff0d8, 0, 2.6, 2); G.light.position.set(0, TOP - 0.06, D - 0.2); root.add(G.light);
      this.pose(G, 0, 1);
      return G;
    },
    /** `door` 0 shut … 1 open, `bed` 0 down at the belt … 1 up in the opening. */
    pose(G, door, up) {
      G.leaf.position.set(0, BED + door * (OH + 0.004), D - 0.048);
      G.bed.position.set(0, BED - (1 - up) * (BED - 0.13), BED_Z);
    },
    /** How high the bed is over the floor. */
    bedY: (up) => BED - (1 - up) * (BED - 0.13),
    deep: DEEP, high: OH, wide: OW, front: D,
  };
}
