// The rotating hangars of the port (ADR 0098): the floors of А1 and А2 are
// lifts, a storey of boxes lies under them. The core moves everything and
// counts it (crates/cascade-core/src/mvp/hangars.rs, `hangar_poses()`,
// `hangars()`); this file draws it, gives the body its floors and rails, takes
// a person along, and has the people's own lift from the technical passage. The
// pilot's own hangar with its gates, the store of ships and the ship terminals
// are ADR 0099: hangars/own.mjs, hangars/terminal.mjs.
//
//   buildHangars(place, group, anchors, signs)  the storey's model, the floors, lids, rails, pallets, boards (lorville.mjs)
//   createHangars({core, game, view, region})  each step: poses, colliders, words, keys
//
// The storey's model is models/make_storey.py; its walls as colliders are in
// the place's data (tools/gen-places.mjs). Metres of the place `city`.
import * as THREE from 'three';
import PLAN from '../../../crates/cascade-core/data/mvp-hangars.json';
import STOREY from '../models/storey.json';
import storeyParts from '../models/storey_parts.bin';
import storeyLight from '../models/storey_light.webp';
import storeyHead from '../models/storey_parts.json';
import {BODY} from './body.mjs';
import {addKit, buildKit} from './kit.mjs';
import {FONT, canvasTexture} from './places.mjs';
import {painter} from './cockpit/geo.mjs';
import {glowSprite} from './outpost.mjs';
import {clamp, lerp, sub, dot, dist, len, qrot, D2R} from './game/math.mjs';
import {MODE} from './game/frames.mjs';
import {makeShips} from './hangars/ships.mjs';
import {makeBoard, drawBoard, mmss, STAGES, SAYS} from './hangars/board.mjs';
import {buildOwn, createOwn, HOME, STAND} from './hangars/own.mjs';
import {createTerminals} from './hangars/terminal.mjs';

addKit('storey', [storeyParts, storeyLight, storeyHead]);

const DECK = PLAN.deck, LOW = PLAN.top, FLOOR = PLAN.floor, PW = PLAN.platform.w / 2, PL = PLAN.platform.l / 2, GAP = 0.15;
const PAL = {x: PLAN.pallet.w / 2, z: PLAN.pallet.l / 2, h: PLAN.pallet.h};
/** Half the width of the channel that the pallet lies in, half its length; the disc. */
const CX = PAL.x + 0.12, CZ = PAL.z + 0.12, DISC = PLAN.disc;
const PIT = STOREY.y - STOREY.pit, WAY = STOREY.people, CAR = WAY.car, GALLERY = STOREY.y + WAY.gallery_y;
const MOUTH = PLAN.grid.edges[2] + 0.6;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const AT = {away: 0, in: 1, pallet: 2, roll: 3, wait: 4, box: 5, out: 6, stow: 7};
const STAGE = Object.fromEntries(STAGES.map((s, i) => [s, i]));
/** Numbers of a gate and of a hull in `hangar_poses()` (crates/cascade-web/src/mvp.rs). */
const NG = 12, NH = 14;

// ---------- what is built once ----------

const DARK = 0x23282d, PLATE = 0x4b5258, SIDE = 0x31373c, STEEL = 0x767e84, ORANGE = 0xe8752a, WHITE = 0xd9dcda, YELLOW = 0xd9a322;

/** A flat plate from a shape in x and z, its top at 0, `d` thick. */
function plate(points, d, holes = []) {
  const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: false});
  g.rotateX(-Math.PI / 2); g.translate(0, -d, 0);
  return g;
}
/** Points on a circle from an angle to another; x to the right, z to the back. */
const arc = (r, a, b, n) => Array.from({length: n + 1}, (_, i) => { const t = a + (b - a) * i / n; return [r * Math.cos(t), r * Math.sin(t)]; });

/** The top of a pallet: a place for four feet, the nose, plain numbers of the port. */
function palletPicture() {
  return canvasTexture(512, 896, (g, W, H) => {
    const k = W / PLAN.pallet.w;
    g.fillStyle = '#565d63'; g.fillRect(0, 0, W, H);
    // Plates.
    g.strokeStyle = '#3d4348'; g.lineWidth = 3;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, H * i / 6); g.lineTo(W, H * i / 6); g.stroke(); }
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
    g.strokeStyle = '#d9a322'; g.lineWidth = 9; g.strokeRect(14, 14, W - 28, H - 28);
    // Where the feet stand, the line of the nose.
    g.strokeStyle = '#e6e9e7'; g.lineWidth = 7;
    g.beginPath(); g.arc(W / 2, H / 2, 2.6 * k, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(W / 2, H * 0.13); g.lineTo(W / 2 - 34, H * 0.2); g.moveTo(W / 2, H * 0.13); g.lineTo(W / 2 + 34, H * 0.2); g.moveTo(W / 2, H * 0.13); g.lineTo(W / 2, H * 0.32); g.stroke();
    g.fillStyle = '#e6e9e7'; g.font = `800 34px ${FONT}`; g.textAlign = 'center';
    g.fillText('ПАЛЛЕТА · ДО 60 Т', W / 2, H - 44);
  });
}

function buildPlatform(gate) {
  const group = new THREE.Group(), mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.62, metalness: 0.15});
  group.name = `lift:${gate.id}`; group.userData.keep = true;
  // The frame round the disc: two sides, and a body under them with the opening for a pallet in the middle.
  const f = painter(), r = DISC + 0.05, za = Math.sqrt(r * r - CX * CX), a = Math.asin(za / r);
  for (const s of [-1, 1]) {
    const rim = arc(r, -a, a, 40).map(([x, z]) => [s * x, z]), q = [[s * PW, -PL], [s * CX, -PL], ...rim, [s * CX, PL], [s * PW, PL]];
    f.add(plate(s > 0 ? q : q.reverse(), 0.3), PLATE);
    f.box(SIDE, [PW - CX, 1.1, PL * 2], [s * (PW + CX) / 2, -0.85, 0]);
    // Edges in yellow, a lamp line in the skirt, the number of the gate.
    f.box(YELLOW, [0.22, 0.02, PL * 2], [s * (PW - 0.11), 0.002, 0]);
    for (const z of [-1, 1]) f.box(YELLOW, [PW - CX, 0.02, 0.22], [s * (PW + CX) / 2, 0.002, z * (PL - 0.11)]);
  }
  for (const z of [-1, 1]) f.box(SIDE, [CX * 2, 1.0, PL - CZ], [0, -0.9, z * (PL + CZ) / 2]);
  const frame = new THREE.Mesh(f.build(), mat);
  // The strips before and behind the disc and in it: they sink to the storey's floor when the lift is down.
  const strip = () => {
    const p = painter(), m = arc(r, Math.PI + a, Math.PI * 2 - a, 24).filter(([x]) => Math.abs(x) <= CX);
    p.add(plate([[-CX, -PL], ...m.map(([x, z]) => [x, z]), [CX, -PL]].reverse(), 0.12), PLATE);
    for (const x of [-3.4, 3.4]) p.box(STEEL, [0.5, 0.03, PL - DISC - 0.6], [x, 0.004, -(PL + DISC) / 2]);
    return p.build();
  };
  const inner = () => {
    const p = painter(), m = arc(DISC, -Math.PI + a, -a, 24).filter(([x]) => Math.abs(x) <= CX);
    p.add(plate([[-CX, -CZ], ...m.map(([x, z]) => [x, z]), [CX, -CZ]].reverse(), 0.12), PLATE);
    return p.build();
  };
  const strips = [0, Math.PI].map((t) => { const m = new THREE.Mesh(strip(), mat); m.rotation.y = t; return m; });
  const disc = new THREE.Group(), d = painter();
  for (const s of [-1, 1]) {
    const q = [...arc(DISC, -a, a, 40).map(([x, z]) => [s * x, z])];
    d.add(plate(s > 0 ? q : q.reverse(), 0.3), PLATE);
    // A ring line, so that the turn can be seen; rollers' guides along the pallet.
    for (let i = -4; i <= 4; i++) { const t = i * 0.21, R = DISC - 0.5; d.box(i % 2 ? WHITE : ORANGE, [0.14, 0.02, 1.5], [s * R * Math.cos(t), 0.002, R * Math.sin(t)], [0, -s * t, 0]); }
    d.box(ORANGE, [0.12, 0.02, CZ * 2], [s * (CX + 0.16), 0.002, 0]);
  }
  const discTop = new THREE.Mesh(d.build(), mat), inners = [0, Math.PI].map((t) => { const m = new THREE.Mesh(inner(), mat); m.rotation.y = t; return m; });
  disc.add(discTop, ...inners);
  // The floor of the channel: two leaves that slide aside when a pallet goes to the magazine or comes out of it.
  const leaves = [-1, 1].map((s) => {
    const p = painter();
    p.box(DARK, [CX, 0.12, CZ * 2], [s * CX / 2, -0.4, 0]);
    for (let i = 0; i < 7; i++) for (const x of [1.4, 3.9]) p.cyl(STEEL, 0.09, 0.09, 1.7, [s * x, -0.32, -CZ + 1.2 + i * (CZ * 2 - 2.4) / 6], [0, 0, Math.PI / 2], 10);
    const m = new THREE.Mesh(p.build(), mat);
    m.userData.s = s;
    return m;
  });
  const lit = painter();
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) lit.box(0xbfe6ff, [0.16, 0.025, 1.1], [s * (PW - 0.5), 0.004, -PL + 2 + i * (PL * 2 - 4) / 6]);
  for (const s of [-1, 1]) for (const z of [-1, 1]) lit.box(0xffb060, [3.6, 0.1, 0.03], [s * 8.3, -0.55, z * (PL + 0.005)]);
  const lamps = new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}));
  // The number on both sides of the pallet.
  const tex = canvasTexture(256, 256, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#e6e9e7'; g.font = `800 150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(gate.name, W / 2, H / 2, W * 0.94); });
  const num = new THREE.MeshStandardMaterial({map: tex, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  for (const [x, z] of [[-8.2, 11.9], [8.2, 11.9]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), num); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); group.add(m); }
  group.add(frame, ...strips, disc, ...leaves, lamps);
  for (const m of [frame, discTop, ...strips, ...inners, ...leaves]) m.receiveShadow = true;
  group.position.set(gate.x, DECK, gate.z);
  return {group, disc, strips, inners, leaves};
}

/** The lid over the open shaft: two leaves that come out from under the hangar's floor. */
function buildLid(gate) {
  const w = PW + GAP, l = PL + GAP, group = new THREE.Group();
  group.name = `lid:${gate.id}`; group.userData.keep = true;
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6, metalness: 0.2});
  const leaves = [-1, 1].map((s) => {
    const p = painter();
    p.box(SIDE, [w, 0.3, l * 2], [s * w / 2, -0.17, 0]);
    for (let i = 0; i < 6; i++) p.box(PLATE, [w - 0.5, 0.02, l / 3 - 0.12], [s * w / 2, -0.01, -l + (i + 0.5) * l / 3]);
    for (let i = 0; i < 20; i++) p.box(i % 2 ? YELLOW : DARK, [0.34, 0.024, l / 10], [s * 0.17, -0.008, -l + (i + 0.5) * l / 10]);
    for (let i = 0; i < 5; i++) p.box(STEEL, [w, 0.34, 0.3], [s * w / 2, -0.45, -l + (i + 0.5) * l * 2 / 5]);
    const m = new THREE.Mesh(p.build(), mat);
    m.receiveShadow = true; m.userData.s = s;
    return m;
  });
  group.add(...leaves);
  group.position.set(gate.x, DECK - 0.06, gate.z);
  return {group, leaves};
}

/** Rails that rise out of the floor: `sides` as [x0, z0, x1, z1] in the metres of the gate. */
function buildRails(name, sides, at) {
  const p = painter(), lit = painter();
  for (const [x0, z0, x1, z1] of sides) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 2.4)), along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const mid = [(x0 + x1) / 2, (z0 + z1) / 2], bar = (c, y, t) => p.box(c, along ? [L, t, t] : [t, t, L], [mid[0], y, mid[1]]);
    bar(ORANGE, 1.08, 0.09); bar(STEEL, 0.72, 0.045); bar(STEEL, 0.38, 0.045);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; p.box(DARK, [0.1, 1.1, 0.1], [x, 0.55, z]); if (i < n) lit.box(0xff9a3a, along ? [0.7, 0.05, 0.02] : [0.02, 0.05, 0.7], [x + (x1 - x0) / n / 2, 1.08, z + (z1 - z0) / n / 2].map((v, k) => v + (k === (along ? 2 : 0) ? 0.05 : 0))); }
  }
  const group = new THREE.Group();
  group.name = name; group.userData.keep = true;
  group.add(new THREE.Mesh(p.build(), new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.2})), new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false})));
  group.position.set(...at);
  return group;
}

/** The car of the people's lift, its leaves and the leaves of the shaft at both floors. Its front looks north. */
function buildCar(root) {
  const [x0, z0, x1, z1] = CAR, w = x1 - x0, d = z1 - z0, mx = (x0 + x1) / 2, H = WAY.car_h, mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0.15});
  const car = new THREE.Group();
  car.name = 'storey:lift-car'; car.userData.keep = true;
  const p = painter(), lit = painter();
  p.box(PLATE, [w - 0.06, 0.1, d - 0.06], [0, -0.05, 0]).box(DARK, [w - 0.06, 0.1, d - 0.06], [0, H - 0.1, 0]);
  for (const s of [-1, 1]) {
    p.box(0x8f979b, [0.06, 1.2, d - 0.1], [s * (w / 2 - 0.09), 1.75, 0]).box(SIDE, [0.08, 1.05, d - 0.1], [s * (w / 2 - 0.08), 0.6, 0]).box(ORANGE, [0.05, 0.06, d - 0.3], [s * (w / 2 - 0.14), 1.1, 0]);
    p.box(DARK, [0.4, H, 0.08], [s * (w / 2 - 0.2), H / 2, -d / 2 + 0.05]);
  }
  p.box(0x8f979b, [w - 0.2, 1.2, 0.06], [0, 1.75, d / 2 - 0.09]).box(SIDE, [w - 0.2, 1.05, 0.08], [0, 0.6, d / 2 - 0.08]).box(ORANGE, [w - 0.5, 0.06, 0.05], [0, 1.1, d / 2 - 0.14]);
  for (const s of [-1, 1]) lit.box(0xffe2b8, [0.16, 0.03, d - 0.7], [s * 0.8, H - 0.16, 0]);
  const lamps = new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6)}));
  const lamp = new THREE.PointLight(0xffd9a8, 5, 7, 2); lamp.position.set(0, H - 0.5, 0);
  car.add(new THREE.Mesh(p.build(), mat), lamps, lamp);
  const leaf = (s, parent, y, z, shade) => {
    const q = painter().box(shade, [1.0, 2.5, 0.05], [0, 1.25, 0]).box(STEEL, [0.05, 2.5, 0.07], [-s * 0.47, 1.25, 0]).box(0x0d151b, [0.32, 1.1, 0.06], [0, 1.6, 0]);
    const m = new THREE.Mesh(q.build(), mat);
    m.position.set(mx * (parent === car ? 0 : 1) + s * 0.5, y, z); m.userData = {s, x0: m.position.x, keep: true};
    parent.add(m);
    return m;
  };
  const doors = [-1, 1].map((s) => leaf(s, car, 0, -d / 2 + 0.14, 0x9aa2a6)), shaft = [DECK, GALLERY].map((y) => [-1, 1].map((s) => leaf(s, root, y, z0 - 0.06, 0xb5602a)));
  const panel = makeBoard({at: [w / 2 - 0.16, 1.45, -0.2], facing: [-1, 0, 0], w: 0.42, h: 0.32, px: 256, name: 'storey:lift-panel'});
  car.add(panel.mesh);
  car.position.set(mx, DECK, (z0 + z1) / 2);
  root.add(car);
  // Call panels: in the passage and on the gallery.
  const calls = [[x1 + 0.12, DECK + 1.3, WAY.door - 0.74], [x1 - 0.2, GALLERY + 1.3, z0 - 0.14]];
  const c = painter(), cl = painter();
  for (const [x, y, z] of calls) { c.box(DARK, [0.2, 0.34, 0.05], [x, y, z]); cl.box(0xffb060, [0.09, 0.09, 0.02], [x, y + 0.04, z - 0.032]); }
  const boxes = new THREE.Mesh(c.build(), mat), buttons = new THREE.Mesh(cl.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}));
  boxes.userData.keep = buttons.userData.keep = true;
  root.add(boxes, buttons);
  return {car, doors, shaft, panel, calls, passage: [boxes, buttons]};
}

/** The buoy where ships wait for a gate: a ring of amber lamps that hangs in the air. */
function buildBuoy() {
  const group = new THREE.Group();
  group.name = 'port:buoy'; group.userData.keep = true;
  const p = painter().slab(0x8b9297, [1.4, 1.0, 1.4], [0, 0, 0]).cyl(DARK, 0.16, 0.16, 3.6, [0, 0, 0]);
  for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2; p.cyl(DARK, 0.09, 0.09, 4.4, [Math.cos(t) * 2.2, 0, Math.sin(t) * 2.2], [0, 0, Math.PI / 2].map((v, k) => (k === 1 ? -t : v))); }
  group.add(new THREE.Mesh(p.build(), new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5})));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.16, 10, 48), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffa53a).multiplyScalar(2), toneMapped: false}));
  ring.rotation.x = Math.PI / 2;
  const glow = glowSprite(new THREE.Color(0xffa53a), 26, 0.8);
  group.add(ring, glow);
  group.position.set(...PLAN.wait);
  return {group, glow};
}

/**
 * Everything of the rotating hangars that is there from the start. `signs` writes the words of the model's walls.
 * The storey is a closed world of its own: `see(eye)` says each frame which rooms of it can be in sight, and `buried`
 * that nothing of the world above can.
 */
export function buildHangars(place, group, anchors, signs) {
  const root = new THREE.Group();
  root.name = 'storey'; root.userData = {keep: true, under: true};
  group.add(root);
  const kit = buildKit('storey', root, {at: [0, STOREY.y, 0], sun: 0});
  signs(kit.signs.map((s) => ({...s, pos: [s.pos[0], s.pos[1], s.pos[2]]})), STOREY.y, root);
  anchors.kits.push(kit);
  const moving = new THREE.Group();
  moving.name = 'lifts'; moving.userData = {keep: true, under: true};
  group.add(moving);
  // The people's lift opens into the technical passage: a plate across it, to be read from both ends.
  const [px, py, pz] = [35.5, DECK + 2.75, 54.86];
  signs([1, -1].map((s) => ({pos: [px + s * 0.03, 2.75, pz], facing: [s, 0, 0], w: 2.1, h: 0.42, text: 'ЛИЧНЫЙ АНГАР ↓', style: 'box'})), DECK, moving);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 2.16), new THREE.MeshStandardMaterial({color: 0x1c2126, roughness: 0.5, metalness: 0.2}));
  plate.position.set(px, py, pz); plate.userData.keep = true;
  moving.add(plate);
  const gates = PLAN.gates.map((g) => {
    const w = PW + GAP + 0.3, l = PL + GAP + 0.3;
    const q = {g, floor: buildPlatform(g), lid: buildLid(g)};
    q.rails = buildRails(`rails:${g.id}`, [[-w, -l, w, -l], [-w, l, w, l], [-w, -l, -w, l], [w, -l, w, l]], [g.x, DECK, g.z]);
    q.gate = buildRails(`mouth:${g.id}`, [[-PW, 0, PW, 0]], [g.x, FLOOR, MOUTH]);
    moving.add(q.floor.group, q.lid.group, q.rails, q.gate);
    // The boards: over the rock wall across the storey, and on the back wall of the hangar beside its number.
    q.board = makeBoard({at: [g.x, FLOOR + 7.65, PLAN.grid.edges[1] + 0.32], facing: [0, 0, 1], w: 17.6, h: 8.1, px: 1536, name: `board:${g.id}`});
    q.small = makeBoard({at: [g.x - 9.6, DECK + 9.6, 63.2], facing: [0, 0, 1], w: 9, h: 5, px: 1024, name: `board-deck:${g.id}`});
    const back = new THREE.Mesh(new THREE.BoxGeometry(9.4, 5.4, 0.34), new THREE.MeshStandardMaterial({color: 0x1c2126, roughness: 0.5, metalness: 0.2}));
    back.position.set(g.x - 9.6, DECK + 9.6, 63.01); back.userData.keep = true;
    root.add(q.board.mesh); moving.add(q.small.mesh, back);
    return q;
  });
  // Pallets: all of one kind, one draw.
  const most = PLAN.magazine * PLAN.gates.length + PLAN.gates.length + PLAN.grid.cols * 4 + HOME.vault.cols * 2;
  const top = new THREE.MeshStandardMaterial({map: palletPicture(), roughness: 0.62, metalness: 0.12}), side = new THREE.MeshStandardMaterial({color: 0x3a4147, roughness: 0.6, metalness: 0.2});
  const pallets = new THREE.InstancedMesh(new THREE.BoxGeometry(PAL.x * 2, PAL.h, PAL.z * 2), [side, side, top, side, side, side], most);
  pallets.name = 'port:pallets'; pallets.frustumCulled = false; pallets.receiveShadow = true; pallets.count = 0;
  moving.add(pallets);
  const lift = buildCar(root), buoy = buildBuoy();
  group.add(buoy.group);
  const own = buildOwn(root, moving);
  const hulls = new THREE.Group();
  hulls.name = 'port:ships'; hulls.userData = {keep: true, under: true};
  group.add(hulls);

  // ---- what of it can be seen
  const update = kit.update, A = {kit, root, moving, gates, pallets, lift, own, buoy, hulls, under: false, buried: false, deep: 0, cut: null, lifts: gates.map(() => [DECK, 0])};
  kit.update = (dt, eye) => {
    update(dt, eye);
    const under = eye[1] < 13 && !!kit.air(eye);
    const over = A.gates.findIndex((q, i) => Math.abs(eye[0] - q.g.x) < 30 && eye[2] > 58 && eye[2] < 130 && eye[1] >= 13 && A.lifts[i][0] < DECK - 0.05 && A.lifts[i][1] < 0.999);
    const door = Math.hypot(eye[0] - 37, eye[2] - 56) < 34 && eye[1] > 13 && eye[1] < 26;
    root.visible = A.under = under || over >= 0 || door;
    A.deep = under ? 1 - smooth(4, 16, eye[1]) : 0;
    A.buried = under && eye[1] < -6.4 && A.gates.every((q, i) => A.lifts[i][1] >= 0.999 || A.lifts[i][0] >= DECK - 0.01 || Math.abs(eye[0] - q.g.x) > PW + 14 || eye[2] < MOUTH - 9);
    // The ground of the planet is open where a shaft goes through it: at the gate that the eyes are nearer to.
    const near = Math.abs(eye[0] - A.gates[0].g.x) < Math.abs(eye[0] - A.gates[1].g.x) ? 0 : 1, h = place.holes[near];
    A.cut = h;
    if (!root.visible) return;
    for (const r of kit.rooms) {
      // The store of ships is seen through the own hangar's window and gate only.
      if (r.name === 'vault') { r.mesh.visible = under && eye[0] > -20 && eye[0] < 90 && eye[2] < 62; continue; }
      const d = r.box.distanceToPoint(p3.set(eye[0], eye[1] - STOREY.y, eye[2]));
      r.mesh.visible = under ? d < (r.name.startsWith('box') ? 130 : 260) : over >= 0 ? r.name === `shaft_${A.gates[over].g.id}` || (/^(lane|box|own)/.test(r.name) && d < 62) : r.name === 'way';
    }
  };
  anchors.hangars = A;
  return A;
}
const p3 = new THREE.Vector3();

// ---------- what goes on ----------

export function createHangars({core, game, view, region}) {
  const g = game.g, A = view.built.city?.anchors.hangars, frame = g.frames.city;
  if (!A || !frame || !core.hangar_poses) return null;
  const ask = (kind, extra = {}) => JSON.parse(core.act(JSON.stringify({kind, actor: 'player', actor_pos: game.eyeWorld(), ...extra})));
  const info = ask('hangar_info');
  if (!info.ok || !info.on) return null;
  const ships = makeShips(info.hulls, A.hulls);
  // Far off a ship is a light in the smog: a dot that never gets smaller than a few pixels.
  const dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({size: 5, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}));
  const dp = new Float32Array(ships.length * 3), dc = new Float32Array(ships.length * 3);
  dots.geometry.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dots.geometry.setAttribute('color', new THREE.BufferAttribute(dc, 3));
  dots.name = 'port:ship-dots'; dots.frustumCulled = false; dots.userData = {keep: true};
  view.built.city.group.add(dots);
  view.prepare(view.built.city.group);

  const own = createOwn({core, game, view, region, swapped: () => { region?.refresh(); region?.W.refresh(); }});
  view.prepare(view.moored);
  const st = {data: JSON.parse(core.hangars()), at: -1, poses: core.hangar_poses(), was: null, said: 0, asking: -9};
  st.said = st.data.said.n;
  const car = {y: DECK, at: 0, target: 0, v: 0, doors: 0, phase: 'idle', rides: 0};
  const FLOORS = [DECK, GALLERY], NAMES = ['Палуба · ангары', 'Личный ангар'];
  const G = (i, k, P = st.poses) => P[2 + i * NG + k], nG = st.poses[0], nH = st.poses[1], H = (i, k, P = st.poses) => P[2 + nG * NG + i * NH + k];
  /** How far the gates of the own hangar are open: 0 to the lanes, 1 to the store. */
  const shut = (k, P = st.poses) => 1 - (P[2 + nG * NG + nH * NH + k] ?? 0);
  const yawOf = (i, P) => 2 * Math.atan2(H(i, 5, P), H(i, 4, P)); // the ships here stand level: only the turn about the vertical

  // ---- the person goes with the floor
  /** The body on foot in the city's frame, or null. */
  const me = () => (g.frame === frame && !g.seated && !g.anim && !g.pose ? g.body : null);
  function carry() {
    const b = me(), P = st.was, Q = st.poses;
    if (!b || !P || P.length !== Q.length) return;
    const p = b.pos;
    for (let i = 0; i < nG; i++) {
      const at = PLAN.gates[i], dx = p[0] - at.x, dz = p[2] - at.z, y0 = G(i, 0, P), y1 = G(i, 0);
      if (Math.abs(dx) > PW + 0.2 || Math.abs(dz) > PL + 0.2 || Math.abs(p[1] - y0) > 0.5) continue;
      if (y1 !== y0) { p[1] += y1 - y0; b.vel[1] = 0; b.grounded = true; }
      const t = G(i, 1) - G(i, 1, P);
      if (t && Math.hypot(dx, dz) < DISC) { const c = Math.cos(t), s = Math.sin(t); p[0] = at.x + dx * c + dz * s; p[2] = at.z - dx * s + dz * c; b.yaw += t; }
      return;
    }
    for (let i = 0; i < nH; i++) {
      if (H(i, 0, P) !== AT.roll || H(i, 0) !== AT.roll && H(i, 0) !== AT.wait && H(i, 0) !== AT.box && H(i, 0) !== AT.stow) continue;
      if (Math.abs(p[0] - H(i, 1, P)) > PAL.x || Math.abs(p[2] - H(i, 3, P)) > PAL.z || Math.abs(p[1] - LOW) > 0.4) continue;
      p[0] += H(i, 1) - H(i, 1, P); p[2] += H(i, 3) - H(i, 3, P);
      return;
    }
  }

  // ---- floors, rails and hulls for the body
  function colliders(D) {
    const b = me(), R = BODY.radius + 0.02;
    // The lifts' floors are there for whoever comes next (a jump of the debugger, a pilot who stands up); the rest is for the body near them.
    const [x, y, z] = b?.pos ?? [1e6, 0, 0];
    /** A rail that has just come up does not hold who stands in it. */
    const wall = (min, max, id) => { if (x + R > min[0] && x - R < max[0] && z + R > min[2] && z - R < max[2] && y < max[1] && y + BODY.height > min[1]) return; D.push({type: 'box', min, max, id}); };
    const floor = (x0, z0, x1, z1, h, id) => D.push({type: 'floor', min: [x0, z0], max: [x1, z1], y: h, id});
    const turned = (cx, cz, hx, hz, yaw, y0, y1) => D.push({type: 'obb', x: cx, z: cz, hx, hz, cos: Math.cos(yaw), sin: Math.sin(yaw), y0, y1, id: 'port'});
    for (let i = 0; i < nG; i++) {
      const {x: gx, z: gz} = PLAN.gates[i], L = G(i, 0), lid = G(i, 2), bar = G(i, 3), sunk = PAL.h * (1 - clamp(L - LOW, 0, 1)), here = G(i, 4) > 0.5;
      floor(gx - PW - GAP, gz - PL - GAP, gx - CX, gz + PL + GAP, L, 'lift');
      floor(gx + CX, gz - PL - GAP, gx + PW + GAP, gz + PL + GAP, L, 'lift');
      floor(gx - CX, gz - PL - GAP, gx + CX, gz - CZ, L - sunk, 'lift');
      floor(gx - CX, gz + CZ, gx + CX, gz + PL + GAP, L - sunk, 'lift');
      floor(gx - CX, gz - CZ, gx + CX, gz + CZ, here ? L : L - PAL.h, 'lift');
      if (Math.abs(x - gx) > 40 || Math.abs(z - gz) > 40) continue;
      if (y < L - 0.6) D.push({type: 'box', min: [gx - PW, L - 1.4, gz - PL], max: [gx + PW, L - 0.4, gz + PL], id: 'lift_under'});
      if (lid > 0.01) for (const s of [-1, 1]) { const a = s * (PW + GAP), e = a * (1 - lid); floor(Math.min(a, e), gz - PL - GAP, Math.max(a, e), gz + PL + GAP, DECK - 0.06, 'lid'); const f = D.at(-1); f.min[0] += gx; f.max[0] += gx; }
      if (bar > 0.25) {
        const w = PW + GAP + 0.3, l = PL + GAP + 0.3, t = 0.06;
        wall([gx - w - t, DECK, gz - l - t], [gx + w + t, DECK + 1.1, gz - l + t], 'rail');
        wall([gx - w - t, DECK, gz + l - t], [gx + w + t, DECK + 1.1, gz + l + t], 'rail');
        wall([gx - w - t, DECK, gz - l], [gx - w + t, DECK + 1.1, gz + l], 'rail');
        wall([gx + w - t, DECK, gz - l], [gx + w + t, DECK + 1.1, gz + l], 'rail');
      }
      if (L > LOW + 0.4) wall([gx - PW - GAP, FLOOR, MOUTH - 0.06], [gx + PW + GAP, FLOOR + 1.1, MOUTH + 0.06], 'mouth');
    }
    // The ships that stand or roll near the body, and their pallets. The player's own hull is the ship's part of the frame.
    for (let i = 0; i < nH; i++) {
      const at = H(i, 0);
      if (at === AT.away || at === AT.in || at === AT.out) continue;
      const px = H(i, 1), py = H(i, 2), pz = H(i, 3);
      if (Math.abs(px - x) > 24 || Math.abs(pz - z) > 24 || Math.abs(py - y) > 12) continue;
      const yaw = yawOf(i), h = info.hulls[i].half;
      if (i) turned(px, pz, h[0] - 0.3, h[2] - 0.2, yaw, py - h[1] + 0.35, py + h[1]);
      if (H(i, 11) > 0.5) floor(px - PAL.x, pz - PAL.z, px + PAL.x, pz + PAL.z, py - 3.5, 'pallet');
    }
    // The gates of the own hangar, down to where their leaves are.
    if (y < 0 && Math.abs(x - STAND) < 20) [HOME.front, HOME.back].forEach((q, k) => { const c = shut(k); if (c > 0.02) wall([STAND - HOME.gate.w / 2, FLOOR + (1 - c) * HOME.gate.h, q - 0.3], [STAND + HOME.gate.w / 2, FLOOR + HOME.gate.h, q + 0.3], 'own_gate'); });
    // The people's lift.
    const [x0, z0, x1, z1] = CAR;
    if (Math.abs(x - 37) < 12 && Math.abs(z - 57) < 14) {
      floor(x0, z0 - 0.1, x1, z1, car.y, 'storey_car');
      D.push({type: 'box', min: [x0, car.y + WAY.car_h - 0.1, z0], max: [x1, car.y + WAY.car_h, z1], id: 'storey_car_roof'});
      if (car.y < DECK - 0.5) for (const [a, c] of [[[x0 - 0.1, z0, x0 + 0.1], [z1]], [[x1 - 0.1, z0, x1 + 0.1], [z1]]]) D.push({type: 'box', min: [a[0], car.y, a[1]], max: [a[2], car.y + WAY.car_h, c[0]], id: 'storey_car_wall'});
      if (car.doors < 0.9) wall([x0, car.y, z0 - 0.02], [x1, car.y + 2.6, z0 + 0.14], 'storey_car_door');
      FLOORS.forEach((f, i) => { if (!(car.at === i && car.phase !== 'moving' && car.doors > 0.9)) wall([x0, f, z0 - 0.16], [x1, f + 2.6, z0 - 0.04], 'storey_shaft_door'); });
    }
  }

  // ---- the people's lift (as the one of the house, home.mjs)
  const inCar = (p = g.body.pos) => g.frame === frame && !g.seated && p[0] > CAR[0] && p[0] < CAR[2] && p[2] > CAR[1] - 0.05 && p[2] < CAR[3] && Math.abs(p[1] - car.y) < 0.7;
  function send(i) {
    if (car.phase !== 'idle') return false;
    if (i === car.at) { if (car.doors < 1) { car.phase = 'opening'; return true; } return false; }
    car.target = i; car.phase = 'closing';
    return true;
  }
  function stepCar(dt) {
    const y0 = car.y, b = g.body;
    if (car.phase === 'closing') {
      const clear = CAR[1] + 0.16 + BODY.radius;
      if (inCar() && b.pos[2] < clear) b.pos[2] = Math.min(clear, b.pos[2] + dt * 1.6);
      else car.doors = Math.max(0, car.doors - dt / 1.1);
      if (car.doors <= 0) { car.phase = 'moving'; car.v = 0; }
    } else if (car.phase === 'moving') {
      const d = FLOORS[car.target] - car.y, ad = Math.abs(d);
      car.v = Math.min(WAY.v, car.v + WAY.a * dt, Math.sqrt(2 * WAY.a * ad));
      const s = Math.min(ad, car.v * dt);
      car.y += Math.sign(d) * s;
      if (ad - s < 0.002) { car.y = FLOORS[car.target]; car.v = 0; car.at = car.target; car.phase = 'opening'; car.rides++; }
    } else if (car.phase === 'opening') { car.doors = Math.min(1, car.doors + dt / 1.1); if (car.doors >= 1) { car.phase = 'idle'; car.rest = g.t; } } else if (car.doors > 0 && g.t - (car.rest ?? 0) > 9 && !(me() && Math.hypot(b.pos[0] - 37, b.pos[2] - 57) < 5)) car.doors = Math.max(0, car.doors - dt / 1.1); // nobody near: the leaves meet
    const dy = car.y - y0;
    if (dy && me() && inCar([b.pos[0], b.pos[1] + dy, b.pos[2]])) { b.pos[1] += dy; b.vel[1] = 0; b.grounded = true; }
  }

  // ---- what the eyes rest on (E)
  function gaze() {
    const b = me();
    if (!b) return null;
    if (inCar()) {
      if (car.phase === 'moving') return {kind: 'ride', text: `Лифт: ${NAMES[car.target]} · ${Math.round(Math.abs(FLOORS[car.target] - car.y))} м`};
      if (car.phase !== 'idle') return {kind: 'ride', text: 'Лифт: двери…'};
      const to = car.at ? 0 : 1;
      return {kind: 'send', to, text: `E — лифт ${to ? 'вниз' : 'вверх'}: ${NAMES[to]}`};
    }
    const eye = [b.pos[0], b.pos[1] + BODY.eye, b.pos[2]], cp = Math.cos(b.pitch), dir = [-Math.sin(b.yaw) * cp, Math.sin(b.pitch), -Math.cos(b.yaw) * cp];
    let best = null;
    const see = (c, p, r, reach) => { const v = sub(p, eye), d = dot(v, dir); if (d < 0.15 || len(v) > reach || len(sub(v, dir.map((q) => q * d))) > r + d * Math.tan(5 * D2R)) return; if (!best || d < best.d) best = {...c, d}; };
    A.lift.calls.forEach((p, i) => see({kind: 'call', floor: i}, p, 0.5, 2.8));
    if (!best) FLOORS.forEach((f, i) => { if (Math.abs(b.pos[1] - f) < 1 && Math.hypot(b.pos[0] - 37, b.pos[2] - (i ? CAR[1] - 1 : WAY.door - 1)) < 1.7 && !(car.at === i && car.phase === 'idle' && car.doors > 0.9)) best = {kind: 'call', floor: i}; });
    if (!best) return null;
    if (best.kind === 'call') return {...best, text: car.phase !== 'idle' ? 'Лифт едет…' : car.at === best.floor && car.doors > 0.9 ? 'Лифт здесь — входите' : best.floor ? 'E — вызвать лифт наверх, к ангарам' : 'E — лифт вниз, в личный ангар'};
    return best;
  }
  /** The pilot's word to the port; the answer comes from the core. */
  function tell(kind) {
    const r = ask(kind);
    st.at = -1;
    if (!r.ok) game.toast('Порт: отказ', r.reason, 4);
    else if (kind === 'hangar_request' && r.granted) game.toast(`Ангар ${r.gate} ваш: ворота открыты`, 'посадка внутри, на паллету · пол отвезёт вас в личный ангар', 6);
    return r;
  }
  function act() {
    const t = gaze();
    if (!t) return false;
    if (t.kind === 'send') return send(t.to);
    if (t.kind === 'call') return send(t.floor);
    return false;
  }

  // ---- the pilot's key and lines (T: the dispatcher of the place where the ship is)
  const near = () => dist(frame.toLocal(game.ship.pos), PLAN.wait) < 15_000;
  function press() {
    const S = game.ship, at = H(0, 0);
    if (at === AT.box) { tell('hangar_call'); return true; }
    if (at === AT.pallet) { tell('hangar_down'); return true; }
    if (at === AT.roll || at === AT.wait) { tell('hangar_call'); return true; }
    if (S.mode !== MODE.flight || !near()) return false;
    tell(st.data.player.asked ? 'hangar_cancel' : 'hangar_request');
    return true;
  }
  /** Two lines for the pilot, when the glass is free for them; null when there is nothing to say. */
  function lines() {
    const p = st.data.player, i = H(0, 12), at = H(0, 0), stage = G(i, 6), S = game.ship;
    const soon = p.called && p.up_s != null ? `наверху через ${mmss(p.up_s)}` : '';
    const down = `вниз ${Math.round(Math.max(0, G(i, 0) - LOW))} м`;
    if (at === AT.pallet) {
      if (stage === STAGE.clamp) return [`Пол уйдёт вниз через ${Math.max(0, PLAN.times.clamp - Math.floor(G(i, 7)))} с`, 'T — сразу · взлёт отменит спуск'];
      if (stage === STAGE.keep) return ['Судно на полу ангара', 'T — вниз, в личный ангар · Space — взлёт'];
      if (stage === STAGE.down) return [`Подъёмник ${PLAN.gates[i].name}: ${down}`, 'едем в личный ангар'];
      if (stage === STAGE.up) return [`Подъёмник ${PLAN.gates[i].name}: вверх ${Math.round(Math.max(0, DECK - G(i, 0)))} м`, G(i, 2) > 0 && G(i, 0) > DECK - 19 ? 'крышка шахты открывается' : ''];
      return [`Подъёмник ${PLAN.gates[i].name}`, G(i, 11) > 0.5 ? st.data.gates[i].why ?? '' : 'паллета сейчас поедет'];
    }
    if (at === AT.roll) return [`Паллета везёт судно ${H(0, 13) > 0.5 ? 'к подъёмнику' : p.box?.startsWith('С') ? 'в хранилище' : 'в личный ангар'}`, soon || `${H(0, 8).toFixed(1).replace('.', ',')} м/с`];
    if (at === AT.wait) return [`Судно ждёт подъёмник${soon && ` · ${soon}`}`, st.data.gates[i]?.text ?? ''];
    if (at === AT.box) return p.called ? [`Судно вызвано: ${soon || 'ждём подъёмник'}`, 'порт пропускает вас первым'] : ['Личный ангар · T — судно наверх', 'Y — встать · терминал кораблей у ворот хранилища'];
    if (S.mode !== MODE.flight || !near()) return null;
    if (p.granted) { const k = PLAN.gates.findIndex((q) => q.name === p.granted); return [`Ангар ${p.granted} открыт: садитесь на паллету`, `ворота ждут ещё ${mmss(PLAN.times.land - G(k, 7))} · T — отказаться`]; }
    if (p.asked) return [`Ангар обещан${p.wait_s != null ? `: через ${mmss(p.wait_s)}` : ''}`, 'ждите у маяка ожидания · T — отказаться'];
    return S.speed < 260 && dist(frame.toLocal(S.pos), PLAN.wait) < 4_000 ? ['T — попросить ангар', ''] : null;
  }
  /** Where the pilot's ship is when it is not on the floor of a hangar: the word for the glass, the word for T; null in the sky and on top. */
  function where() {
    const at = H(0, 0), i = H(0, 12);
    if (at === AT.box) return {word: 'ЛИЧНЫЙ АНГАР', key: 'наверх'};
    if (at === AT.roll || at === AT.wait) return {word: 'НА ПАЛЛЕТЕ', key: 'наверх'};
    return at === AT.pallet && G(i, 0) < DECK - 0.05 ? {word: `ПОДЪЁМНИК ${PLAN.gates[i].name}`, key: 'в личный ангар'} : null;
  }
  /** What the ears get (audio/director.mjs): the loudest motor near the eyes, and what has just shut or opened. */
  const events = [];
  function heard(eye) {
    const p = frame.toLocal(eye), out = {gain: 0, pitch: 1, events: events.splice(0)};
    const add = (at, v, vmax, near, loud, pitch) => { const d = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]), k = Math.min(1, near / Math.max(d, near)) ** 1.4 * Math.min(1, Math.abs(v) / vmax) * loud; if (k > out.gain) { out.gain = k; out.pitch = pitch + 0.25 * Math.abs(v) / vmax; } };
    if (Math.hypot(...p) > 400 || !st.was || !(st.dt > 0)) return out;
    PLAN.gates.forEach((q, i) => { add([q.x, G(i, 0), q.z], (G(i, 0) - G(i, 0, st.was)) / st.dt, PLAN.lift.v, 14, 0.2, 0.42); add([q.x, G(i, 0), q.z], (G(i, 1) - G(i, 1, st.was)) / st.dt, 0.2, 10, 0.12, 0.6); });
    for (let i = 0; i < nH; i++) if (H(i, 0) === AT.roll) add([H(i, 1), H(i, 2), H(i, 3)], H(i, 8), PLAN.roll.v, 9, 0.13, 0.7);
    for (const [k, z] of [[0, HOME.front], [1, HOME.back]]) if (shut(k) !== shut(k, st.was)) add([STAND, FLOOR + 5, z], 1, 1, 10, 0.16, 0.55);
    if (car.phase === 'moving') add([37, car.y, 58], car.v, WAY.v, 3, 0.1, 0.9);
    return out;
  }
  /** Where the asked gate or the waiting buoy is, for the mark on the glass; a system point or null. */
  function marker() {
    const p = st.data.player;
    if (!p.asked || H(0, 0) !== AT.away || game.ship.mode !== MODE.flight) return null;
    const k = PLAN.gates.findIndex((q) => q.name === p.granted);
    return frame.toSys(k >= 0 ? [PLAN.gates[k].x, DECK + 5, 102] : PLAN.wait);
  }

  // ---- the picture
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  function draw(eye) {
    let n = 0;
    const lay = (x, y, z, yaw) => { if (n < A.pallets.instanceMatrix.count) A.pallets.setMatrixAt(n++, m4.compose(v3.set(x, y - PAL.h / 2, z), q4.setFromAxisAngle(UP, yaw), ONE)); };
    A.gates.forEach((q, i) => {
      const at = q.g, L = G(i, 0), turn = G(i, 1), lid = G(i, 2), bar = G(i, 3), shelf = G(i, 5), store = st.data.gates[i]?.store ?? 0;
      const near = Math.hypot(eye[0] - at.x, eye[2] - at.z) < 420;
      A.lifts[i][0] = L; A.lifts[i][1] = lid;
      q.floor.group.visible = near;
      q.floor.group.position.y = L;
      q.floor.disc.rotation.y = turn;
      const sink = -PAL.h * (1 - clamp(L - LOW, 0, 1));
      for (const m of [...q.floor.strips, ...q.floor.inners]) m.position.y = sink;
      // A pallet between the lift and the magazine: the channel's floor opens under it.
      const open = shelf < 0 ? 0 : Math.min(1, Math.min(shelf, 1 - shelf) * 5 + 0.0);
      for (const m of q.floor.leaves) m.position.x = m.userData.s * open * CX;
      if (shelf >= 0) { const k = clamp((shelf - 0.2) / 0.6, 0, 1), y1 = PIT + (store + 1) * 0.42; lay(at.x, lerp(y1, L, k * k * (3 - 2 * k)), at.z, turn); } else if (G(i, 4) > 0.5) lay(at.x, L, at.z, turn);
      if (near) for (let k = 0; k < store; k++) lay(at.x, PIT + (k + 1) * 0.42, at.z, 0);
      q.lid.group.visible = near && lid > 0;
      for (const m of q.lid.leaves) m.position.x = m.userData.s * (1 - lid) * (PW + GAP);
      q.rails.visible = near && bar > 0.01; q.rails.position.y = DECK - 1.14 * (1 - bar);
      const shut = smooth(0.1, 1.6, L - LOW);
      q.gate.visible = shut > 0.01; q.gate.position.y = FLOOR - 1.14 * (1 - shut);
    });
    // Ships: over the city as they fly, in the hangars as they stand.
    for (let i = 1; i < nH; i++) {
      const s = ships[i], at = H(i, 0), x = H(i, 1), y = H(i, 2), z = H(i, 3), k = i * 3;
      const on = s && at !== AT.away, d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
      if (H(i, 11) > 0.5) lay(x, y - 3.5, z, yawOf(i));
      dp[k] = x; dp[k + 1] = y; dp[k + 2] = z;
      const far = on && (at === AT.in || at === AT.out) ? smooth(160, 700, d) * (1 - smooth(7_500, 9_800, Math.hypot(x, z))) : 0, blink = (g.t * 0.8 + i * 0.37) % 1 < 0.12 ? 1.6 : 0.75;
      dc[k] = far * blink; dc[k + 1] = far * blink * 0.8; dc[k + 2] = far * blink * 0.55;
      if (!s) continue;
      s.group.visible = on && d < 3_000;
      if (!s.group.visible) continue;
      s.group.position.set(x, y, z);
      s.group.quaternion.set(H(i, 5), H(i, 6), H(i, 7), H(i, 4));
      const gear = H(i, 10);
      s.legs.visible = gear > 0.02; s.legs.position.y = (1 - gear) * 1.7;
      s.fire.visible = H(i, 9) > 0.5;
      s.lights.visible = s.name.visible = d < 900;
    }
    if (H(0, 11) > 0.5) lay(H(0, 1), H(0, 2) - 3.5, H(0, 3), yawOf(0));
    A.pallets.count = n; A.pallets.instanceMatrix.needsUpdate = true;
    dots.geometry.attributes.position.needsUpdate = true; dots.geometry.attributes.color.needsUpdate = true;
    const w = Math.hypot(...sub(eye, PLAN.wait));
    A.buoy.group.visible = w < 9_000; A.buoy.glow.scale.setScalar(clamp(w * 0.03, 14, 120) * (g.t % 2 < 1.2 ? 1 : 0.45));
    A.own.front.set(1 - shut(0)); A.own.back.set(1 - shut(1));
    // The people's lift.
    A.lift.car.position.y = car.y;
    for (const m of A.lift.doors) m.position.x = m.userData.x0 + m.userData.s * car.doors * 0.94;
    A.lift.shaft.forEach((pair, i) => { const o = car.at === i && car.phase !== 'moving' ? car.doors : 0; for (const m of pair) m.position.x = m.userData.x0 + m.userData.s * o * 0.94; });
  }
  let turn = 0;
  function boards(eye) {
    const d = st.data, near = (b, r) => dist(b.at, eye) < r;
    // One of the boards at a time: painting takes milliseconds.
    const list = A.gates.flatMap((q, i) => [[q.board, i, false, 90], [q.small, i, true, 75]]).filter(([b, , , r]) => near(b, r));
    if (list.length) { const [b, i, small] = list[turn++ % list.length], q = d.gates[i]; b.show(JSON.stringify([q, d.sky, d.watch, d.player]), (c, W, H2) => drawBoard(c, W, H2, q, d, small)); }
    const l = car, txt = l.phase === 'moving' ? `${NAMES[l.target]}|${Math.round(Math.abs(FLOORS[l.target] - l.y))} м` : `${NAMES[l.at]}|E — ${l.at ? 'вверх' : 'вниз'}`;
    if (Math.hypot(eye[0] - 37, eye[2] - 58) < 8) A.lift.panel.show(txt, (c, W, H2) => {
      const [a, b] = txt.split('|');
      c.fillStyle = '#0c1820'; c.fillRect(0, 0, W, H2); c.fillStyle = '#e8752a'; c.fillRect(0, 0, W, 6);
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#eaf6ff'; c.font = `700 32px ${FONT}`; c.fillText(a, 14, 66, W - 28);
      c.fillStyle = '#9fd4ee'; c.font = `600 40px ${FONT}`; c.fillText(b, 14, 138);
    });
  }

  /** After the core and before the body: the poses, the floor under the feet, the rails; the lines of the port. */
  function step(dt) {
    st.was = st.poses; st.poses = core.hangar_poses(); st.dt = dt;
    if (dt > 0) PLAN.gates.forEach((q, i) => {
      const a = G(i, 6, st.was), b = G(i, 6), y = G(i, 0), say = (name, gain, dur) => events.length < 8 && events.push({name, gain, dur, at: frame.toSys([q.x, y, q.z])});
      if (a !== b && [STAGE.clamp, STAGE.swap, STAGE.launch, STAGE.clear].includes(b)) say('clank', 0.5);
      if ((G(i, 2, st.was) <= 0) !== (G(i, 2) <= 0) || (G(i, 2, st.was) >= 1) !== (G(i, 2) >= 1)) say('door', 0.5, 2.4);
    });
    if (dt > 0) [HOME.front, HOME.back].forEach((z, k) => { const a = shut(k, st.was), b = shut(k); if ((a >= 1) !== (b >= 1) || (a <= 0) !== (b <= 0)) events.push({name: b >= 1 || b <= 0 ? 'clank' : 'door', gain: 0.55, dur: HOME.gate.s, at: frame.toSys([STAND, FLOOR + 3, z])}); });
    const eye = frame.toLocal(game.eyeWorld()), far = Math.hypot(...eye) > 16_000;
    if (dt > 0) carry();
    stepCar(dt);
    if (g.t - st.at > (far ? 2 : 0.25) || g.t < st.at) { st.at = g.t; st.data = JSON.parse(core.hangars()); if (!far) boards(eye); }
    const s = st.data.said;
    if (s.n !== st.said) { st.said = s.n; if (!far) game.toast(s.a, s.b, s.tone === 'ok' ? 5 : 7); }
    colliders(frame.dynamic);
    if (!far) draw(eye);
    own.step(A.under);
    own.stair(H(0, 0) === AT.roll, H(0, 0) === AT.box || (H(0, 0) === AT.pallet && G(H(0, 12), 6) === STAGE.keep));
    terminals?.step();
  }
  const fwd = (s) => qrot(s.q, [0, 0, -1]);
  const terminals = createTerminals({core, game, view, region, poses: () => st.poses, port: {
    own: () => own.list.map((s) => ({pos: s.pos, fwd: fwd(s)})), kind: (i) => info.hulls[i].kind, half: (i) => info.hulls[i].half,
    gates: () => st.data.gates.map((q) => ({name: q.name, word: q.why ? 'стоит' : SAYS[q.stage].toLowerCase()})),
  }});
  step(0);
  return {
    st, step, act, gaze, press, lines, marker, where, heard, inCar, car, ships, own, terminals, info, tell, anchors: A,
    prompt: () => gaze()?.text ?? null,
    poses: () => st.poses,
    /** Debug: the people's lift at a floor (0 the passage, 1 the gallery), doors open. */
    setCar(i) { Object.assign(car, {y: FLOORS[i], at: i, target: i, v: 0, doors: 1, phase: 'idle', rest: g.t}); },
  };
}
