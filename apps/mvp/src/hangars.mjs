// The rotating hangars of the port (ADR 0098): the floors of А1 and А2 are
// lifts, a storey of boxes lies under them. The core moves everything and
// counts it (crates/cascade-core/src/mvp/hangars.rs, `hangar_poses()`,
// `hangars()`); this file draws it, gives the body its floors and rails, takes
// a person along, and has the people's own lift from the technical passage. The
// ship terminals and the pilot's ships are ADR 0099: hangars/own.mjs,
// hangars/terminal.mjs; the room that rides with the ship, the ring shaft and the
// deep hangar are ADR 0104: hangars/deep.mjs.
//
//   buildHangars(place, group, anchors, signs)  the storey's model, the floors, lids, rails, pallets, boards (lorville.mjs)
//   createHangars({core, game, view, region})  each step: poses, colliders, words, keys
//
// The storey's model is models/make_storey.py; its walls as colliders are in
// the place's data (tools/gen-places.mjs). Metres of the place `city`.
import * as THREE from 'three';
import PLAN from '../../../crates/cascade-core/data/mvp-hangars.json';
import STOREY from '../models/storey.json';
import DEEP from '../models/deep.json';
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
import {createLift} from './hangars/lift.mjs';
import {buildDeep} from './hangars/deep.mjs';
import {createCrane} from './hangars/crane.mjs';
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
export function buildRails(name, sides, at) {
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
  signs([1, -1].map((s) => ({pos: [px + s * 0.03, 2.75, pz], facing: [s, 0, 0], w: 2.1, h: 0.42, text: 'ХОЛЛ · ЛИЧНЫЙ АНГАР ↓', style: 'box'})), DECK, moving);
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
  const buoy = buildBuoy(), lift = createLift({name: 'storey', car: CAR, h: WAY.car_h, v: WAY.v, a: WAY.a, floors: [DECK, GALLERY], names: ['Палуба · ангары', 'Холл · этаж боксов'],
    calls: [[CAR[2] + 0.12, DECK + 1.3, WAY.door - 0.74], [CAR[2] - 0.2, GALLERY + 1.3, CAR[1] - 0.14]], says: ['E — лифт вниз, в холл и к личному ангару', 'E — вызвать лифт наверх, к ангарам']});
  lift.build(root, [root, root]);
  group.add(buoy.group);
  const own = buildOwn(root, moving), deep = buildDeep(group, anchors, signs, buildRails, place.frame);
  const hulls = new THREE.Group();
  hulls.name = 'port:ships'; hulls.userData = {keep: true, under: true};
  group.add(hulls);

  // ---- what of it can be seen
  const update = kit.update, A = {kit, root, moving, gates, pallets, lift, below: deep, own, buoy, hulls, under: false, buried: false, deep: 0, cut: null, lifts: gates.map(() => [DECK, 0])};
  kit.update = (dt, eye) => {
    update(dt, eye);
    // Below the storey's floor there is only the shaft and the deep hangar.
    const low = eye[1] < FLOOR - 1.2 && Math.abs(eye[0]) < 160 && Math.abs(eye[2]) < 130;
    const under = low || (eye[1] < 13 && !!kit.air(eye));
    const over = A.gates.findIndex((q, i) => Math.abs(eye[0] - q.g.x) < 30 && eye[2] > 58 && eye[2] < 130 && eye[1] >= 13 && A.lifts[i][0] < DECK - 0.05 && A.lifts[i][1] < 0.999);
    const door = Math.hypot(eye[0] - 37, eye[2] - 56) < 34 && eye[1] > 13 && eye[1] < 26;
    root.visible = A.under = under || over >= 0 || door;
    A.deep = under ? 1 - smooth(4, 16, eye[1]) : 0;
    A.buried = low || under && eye[1] < -6.4 && A.gates.every((q, i) => A.lifts[i][1] >= 0.999 || A.lifts[i][0] >= DECK - 0.01 || Math.abs(eye[0] - q.g.x) > PW + 14 || eye[2] < MOUTH - 9);
    // The ground of the planet is open where a shaft goes through it: at the gate that the eyes are nearer to.
    const near = Math.abs(eye[0] - A.gates[0].g.x) < Math.abs(eye[0] - A.gates[1].g.x) ? 0 : 1, h = place.holes[near];
    A.cut = h;
    deep.see(eye, under && !low);
    if (!root.visible) return;
    for (const r of kit.rooms) {
      // From the ring shaft one sees up into the shaft of the room, nothing more.
      if (low) { r.mesh.visible = r.name === 'own_shaft' && eye[2] > -37; continue; }
      if (r.name === 'own_shaft' || r.name === 'own_lift') { r.mesh.visible = under && eye[0] > 5 && eye[0] < 66 && eye[2] < 34; continue; }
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
  const deep = A.below, lifts = [A.lift, deep.lift];
  const G = (i, k, P = st.poses) => P[2 + i * NG + k], nG = st.poses[0], nH = st.poses[1], H = (i, k, P = st.poses) => P[2 + nG * NG + i * NH + k];
  /** How far the gates of the own hangar are open: 0 to the lanes, 1 to the store. */
  const shut = (k, P = st.poses) => 1 - (P[2 + nG * NG + nH * NH + k] ?? 0);
  /** The room: how far down, how far along, its doors (crates/cascade-web/src/mvp.rs, `hangar_poses`). */
  const roomOf = (P = st.poses) => { const o = 2 + nG * NG + nH * NH; return {front: P[o] ?? 0, back: P[o + 1] ?? 1, y: P[o + 3] ?? 0, z: P[o + 4] ?? 0, side: P[o + 5] ?? 0}; };
  const craneOf = (P = st.poses) => { const o = 2 + nG * NG + nH * NH + 6; return [P[o] ?? 0, P[o + 1] ?? 0, P[o + 2] ?? 0, P[o + 3] ?? 0]; };
  const yawOf = (i, P) => 2 * Math.atan2(H(i, 5, P), H(i, 4, P)); // the ships here stand level: only the turn about the vertical

  // ---- the person goes with the floor
  /** The body on foot in the city's frame, or null. */
  const me = () => (g.frame === frame && !g.seated && !g.anim && !g.pose ? g.body : null);
  function carry() {
    const b = me(), P = st.was, Q = st.poses;
    if (!b || !P || P.length !== Q.length) return;
    const p = b.pos;
    // In the room one goes where it goes; what rolls in it has its own way below.
    const q = roomOf(P), n = roomOf();
    if ((q.y !== n.y || q.z !== n.z) && deep.inside(p, q)) { p[1] += q.y - n.y; p[2] += q.z - n.z; b.vel[1] = 0; b.grounded = true; return; }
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
      if (Math.abs(p[0] - H(i, 1, P)) > PAL.x || Math.abs(p[2] - H(i, 3, P)) > PAL.z || Math.abs(p[1] - H(i, 2, P) + 3.5) > 0.4) continue;
      p[0] += H(i, 1) - H(i, 1, P); p[2] += H(i, 3) - H(i, 3, P);
      return;
    }
  }

  /** The core moves what lies in the room; between two looks at its lists the pictures go along. */
  function lying() {
    const q = roomOf(st.was), n = roomOf();
    if (q.y === n.y && q.z === n.z) return;
    const by = frame.dirToSys([0, q.y - n.y, q.z - n.z]);
    const go = (pos) => { if (deep.inside(frame.toLocal(pos), q)) for (let i = 0; i < 3; i++) pos[i] += by[i]; };
    for (const it of region?.W.st.items ?? []) if (it.loc?.at === 'place' && it.loc.place === 'city') go(it.loc.pos);
    for (const e of region?.hands?.store?.list ?? []) if (e.where === 'world' && e.at && !e.f) { const p = e.at.slice(); go(e.at); if (p[0] !== e.at[0] || p[1] !== e.at[1] || p[2] !== e.at[2]) for (const q of [e.sys, e.mid]) if (q && q !== e.at) for (let i = 0; i < 3; i++) q[i] += by[i]; }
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
    // The gate of the storey to the room, down to where its leaves are.
    if (y < 0 && y > FLOOR - 4 && Math.abs(x - STAND) < 20) { const c = shut(0); if (c > 0.02) wall([STAND - HOME.gate.w / 2, FLOOR + (1 - c) * HOME.gate.h, HOME.front - 0.3], [STAND + HOME.gate.w / 2, FLOOR + HOME.gate.h, HOME.front + 0.3], 'own_gate'); }
    if (x < 1e5) deep.colliders(D, wall, floor, [x, y, z]);
    if (y < -100) D.push(...region.ground.around(x - 3, z - 3, x + 3, z + 3, frame)); // vehicles
    A.lift.colliders(D, wall, floor, [x, y, z]);
  }
  const plateOf = (P = st.poses) => { const o = 2 + nG * NG + nH * NH + 10; return [P[o] ?? 0, P[o + 1] ?? 0, P[o + 2] ?? 0]; };
  const crane = createCrane({core, game, region, frame, root: deep.hall, ask});
  view.prepare(view.built.city.group);
  const inCar = () => { const b = me(); return !!b && lifts.some((l) => l.inCar(b.pos)); };

  // ---- what the eyes rest on (E)
  function gaze() {
    const b = me();
    if (!b) return null;
    const eye = [b.pos[0], b.pos[1] + BODY.eye, b.pos[2]], cp = Math.cos(b.pitch), dir = [-Math.sin(b.yaw) * cp, Math.sin(b.pitch), -Math.cos(b.yaw) * cp];
    let best = null;
    const see = (c, p, r, reach) => { const v = sub(p, eye), d = dot(v, dir); if (d < 0.15 || len(v) > reach || len(sub(v, dir.map((q) => q * d))) > r + d * Math.tan(5 * D2R)) return; if (!best || d < best.d) best = {...c, d}; };
    let weak = null;
    { const q = crane.gaze(b, see); if (q) return q; }
    for (const l of lifts) { const q = l.gaze(b, see); if (q && !q.weak) return q; weak ??= q; }
    // The room: its panel inside, the door to it from the hall of the stairs.
    const R = st.data.room, held = st.data.player.called || R?.busy, [rx, ry, rz] = deep.at();
    if (R && deep.inside(b.pos)) see({kind: 'room', to: R.at === 'dock' || R.at === 'down' ? 'top' : 'dock', text: held ? 'Платформа занята заказом порта' : R.at === 'dock' ? 'E — платформа наверх, в холл' : R.at === 'top' ? 'E — платформа вниз, в личный ангар' : `Платформа едет ${R.at === 'up' ? 'наверх' : 'вниз'}`}, [rx + deep.panel[0] - 0.1, ry + deep.panel[1], rz + deep.panel[2]], 0.4, 2.6);
    if (R && R.at !== 'top' && Math.abs(b.pos[1] - FLOOR) < 1.5 && b.pos[0] > 35 && b.pos[0] < 38.6 && b.pos[2] > -12.4 && b.pos[2] < -5.4 && dir[0] < -0.3) weak ??= {kind: 'room', to: 'top', text: R.at === 'up' ? 'Платформа поднимается' : held ? 'Платформа занята заказом порта' : 'E — вызвать платформу наверх'};
    return best ?? weak;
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
    if (t.kind === 'crane') return crane.act();
    if (t.kind === 'room') { const r = ask('hangar_room', {to: t.to}); st.at = -1; if (!r.ok) game.toast('Платформа', r.reason, 3); else game.toast(t.to === 'top' ? 'Платформа едет наверх' : 'Платформа едет вниз', `${mmss(r.wait_s)} · отойдите от стен`, 3); return true; }
    return lifts.find((l) => l.name === t.lift)?.act(t) ?? false;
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
    const R = st.data.room;
    if (at === AT.box && R && R.at !== 'dock' && !(p.called && R.at === 'top')) { const q = roomOf(), m = Math.round(R.at === 'up' ? q.y + q.z : HOME.room.down + HOME.room.along - q.y - q.z); return R.why ? [`Платформа стоит: ${R.why}`, ''] : [R.at === 'top' ? 'Платформа закрывает ворота' : `Платформа едет ${R.at === 'up' ? 'наверх' : 'вниз'}: ${m} м`, soon || 'в личный ангар']; }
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
    if (shut(0) !== shut(0, st.was)) add([STAND, FLOOR + 5, HOME.front], 1, 1, 10, 0.16, 0.55);
    // Four big motors, low and loud, by how fast the room goes.
    { const a = roomOf(st.was), b = roomOf(), v = Math.hypot(b.y - a.y, b.z - a.z) / st.dt; if (v) add([STAND, deep.at(b)[1], deep.at(b)[2]], v, HOME.room.pace_y.v, 22, 0.34, 0.3); if (a.back !== b.back) add([STAND, deep.at(b)[1] + 5, deep.at(b)[2]], 1, 1, 14, 0.18, 0.5); }
    { const v = Math.abs(plateOf()[0] - plateOf(st.was)[0]) / Math.max(st.dt, 1e-3); if (v > 0.02) add([deep.freight.at[0], DEEP.floor, deep.freight.at[2]], v, 1.3, 14, 0.26, 0.8); }
    if (crane.st.speed > 0.02) add([crane.st.at[0], DEEP.floor + 18, crane.st.at[2]], crane.st.speed, 3, 16, 0.2, 0.6);
    for (const l of lifts) if (l.car.phase === 'moving') add([l.at[0], l.car.y, l.at[1]], l.car.v, 4, 3, 0.1, 0.9);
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
    A.own.front.set(1 - shut(0));
    deep.set(roomOf(), g.t); if (deep.hall.visible) { crane.draw(); deep.freight.set(plateOf(), g.t); }
    A.lift.draw();
  }
  let turn = 0;
  function boards(eye) {
    const d = st.data, near = (b, r) => dist(b.at, eye) < r;
    // One of the boards at a time: painting takes milliseconds.
    const list = A.gates.flatMap((q, i) => [[q.board, i, false, 90], [q.small, i, true, 75]]).filter(([b, , , r]) => near(b, r));
    if (list.length) { const [b, i, small] = list[turn++ % list.length], q = d.gates[i]; b.show(JSON.stringify([q, d.sky, d.watch, d.player]), (c, W, H2) => drawBoard(c, W, H2, q, d, small)); }
    for (const l of lifts) l.board(eye);
  }

  /** After the core and before the body: the poses, the floor under the feet, the rails; the lines of the port. */
  function step(dt) {
    st.was = st.poses; st.poses = core.hangar_poses(); st.dt = dt;
    if (dt > 0) PLAN.gates.forEach((q, i) => {
      const a = G(i, 6, st.was), b = G(i, 6), y = G(i, 0), say = (name, gain, dur) => events.length < 8 && events.push({name, gain, dur, at: frame.toSys([q.x, y, q.z])});
      if (a !== b && [STAGE.clamp, STAGE.swap, STAGE.launch, STAGE.clear].includes(b)) say('clank', 0.5);
      if ((G(i, 2, st.was) <= 0) !== (G(i, 2) <= 0) || (G(i, 2, st.was) >= 1) !== (G(i, 2) >= 1)) say('door', 0.5, 2.4);
    });
    if (dt > 0) {
      // The machine of the room: it starts, joins the carriage, stops; its doors.
      const a = roomOf(st.was), b = roomOf(), at = deep.at(b), say = (name, gain, dur) => events.length < 8 && events.push({name, gain, dur, at: frame.toSys([at[0], at[1] + 3, at[2]])});
      const wait = PLAN.floor - DEEP.carriage, ends = [0, HOME.room.down];
      if (a.y !== b.y && (ends.includes(a.y) || ends.includes(b.y) || (a.y < wait) !== (b.y < wait))) say('clank', 0.9);
      if (a.z !== b.z && [0, HOME.room.along].some((e) => a.z === e || b.z === e)) say('clank', 0.7);
      if ((a.back >= 1) !== (b.back >= 1) || (a.back <= 0) !== (b.back <= 0)) say('door', 0.7, HOME.room.wall_s);
      if ((a.side >= 1) !== (b.side >= 1) || (a.side <= 0) !== (b.side <= 0)) say('door', 0.4, HOME.room.side_s);
    }
    if (dt > 0) {
      // The freight lift: its rails, its plate, the leaves over it.
      const a = plateOf(st.was), b = plateOf(), say = (name, gain, dur) => events.length < 8 && events.push({name, gain, dur, at: frame.toSys(deep.freight.at)});
      if ((a[1] <= 0) !== (b[1] <= 0) || (a[1] >= 1) !== (b[1] >= 1)) say('clank', 0.5);
      if ((a[0] <= 0) !== (b[0] <= 0) || (a[0] >= HOME.freight.down) !== (b[0] >= HOME.freight.down)) say('clank', 0.8);
      if ((a[2] <= 0) !== (b[2] <= 0) || (a[2] >= 1) !== (b[2] >= 1)) say('door', 0.5, HOME.freight.lid_s);
    }
    if (dt > 0) [HOME.front].forEach((z, k) => { const a = shut(k, st.was), b = shut(k); if ((a >= 1) !== (b >= 1) || (a <= 0) !== (b <= 0)) events.push({name: b >= 1 || b <= 0 ? 'clank' : 'door', gain: 0.55, dur: HOME.gate.s, at: frame.toSys([STAND, FLOOR + 3, z])}); });
    const eye = frame.toLocal(game.eyeWorld()), far = Math.hypot(...eye) > 16_000;
    if (dt > 0) { carry(); lying(); }
    crane.step(dt, craneOf(), me());
    for (const l of lifts) l.step(dt, me(), g.t);
    if (g.t - st.at > (far ? 2 : 0.25) || g.t < st.at) { st.at = g.t; st.data = JSON.parse(core.hangars()); if (!far) boards(eye); }
    const s = st.data.said;
    if (s.n !== st.said) { st.said = s.n; if (!far) game.toast(s.a, s.b, s.tone === 'ok' ? 5 : 7); }
    colliders(frame.dynamic);
    if (!far) draw(eye);
    own.step(A.under);
    own.stair(H(0, 0) === AT.roll, (H(0, 0) === AT.box && shut(1) < 0.02) || (H(0, 0) === AT.pallet && G(H(0, 12), 6) === STAGE.keep));
    terminals?.step();
  }
  const fwd = (s) => qrot(s.q, [0, 0, -1]);
  const terminals = createTerminals({core, game, view, region, poses: () => st.poses, port: {
    own: () => own.list.map((s) => ({pos: s.pos, fwd: fwd(s)})), kind: (i) => info.hulls[i].kind, half: (i) => info.hulls[i].half,
    gates: () => st.data.gates.map((q) => ({name: q.name, word: q.why ? 'стоит' : SAYS[q.stage].toLowerCase()})),
  }});
  step(0);
  return {
    st, step, act, gaze, press, lines, marker, where, heard, inCar, car: A.lift.car, lifts, deep, crane, ships, own, terminals, info, tell, anchors: A,
    prompt: () => gaze()?.text ?? null,
    /** The second line under the prompt: what the levers do. */
    prompt2: () => (crane.on ? crane.lines()[1] : null),
    poses: () => st.poses,
    /** Debug: the people's lift at a floor (0 the passage, 1 the gallery), doors open. */
    setCar(i, k = 0) { lifts[k].set(i, g.t); },
  };
}
