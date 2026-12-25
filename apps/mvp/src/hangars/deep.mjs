// The room that rides with the ship, the ring shaft, the deep hangar (ADR 0104).
//
// The core says how far down and how far along the room is, and how far its
// doors are open (`hangar_poses()`); this file draws the room and the machine
// that carries it, repeats one baked tier of the ring down into the smog, and
// gives the body the room's floor, walls and doors. The room does not turn, so
// its walls are plain boxes at every moment and people walk in it as anywhere.
//
//   const deep = buildDeep(group, anchors, signs)  once, with the city
//   deep.set({y, z, front, back, side}, dt, t)     each frame
//   deep.see(eye)                                  what of it can be in sight
//   deep.carry(p, was)  deep.colliders(D, wall, floor, p)
//
// Models: make_well.py (parts far from each other, `AT`), make_deep.py; the
// plan: models/deep.json, crates/cascade-core/data/mvp-hangars.json `private`.
import * as THREE from 'three';
import PLAN from '../../../../crates/cascade-core/data/mvp-hangars.json';
import DEEP from '../../models/deep.json';
import wellParts from '../../models/well_parts.bin';
import wellLight from '../../models/well_light.webp';
import wellHead from '../../models/well_parts.json';
import deepParts from '../../models/deep_parts.bin';
import deepLight from '../../models/deep_light.webp';
import deepHead from '../../models/deep_parts.json';
import {addKit, buildKit, kitRooms} from '../kit.mjs';
import {painter} from '../cockpit/geo.mjs';
import {canvasTexture} from '../places.mjs';
import {createLift} from './lift.mjs';
import {HOLE, createFreight} from './freight.mjs';

addKit('well', [wellParts, wellLight, wellHead]);
addKit('deep', [deepParts, deepLight, deepHead]);

const HOME = PLAN.private, ROOM = HOME.room, G = HOME.gate, W = DEEP.well, L = DEEP.lift;
const FLOOR = PLAN.floor, FD = DEEP.floor, [HW, HL] = ROOM.half;
export const SX = PLAN.grid.x0 + (HOME.stand[0] - PLAN.grid.col0) * PLAN.grid.pitch, SZ = PLAN.grid.rows[HOME.stand[1]];
/** The middle of the room's floor when it stands in the deep hangar. */
export const DOCK = [SX, FD, SZ - ROOM.along];
/** Where make_well.py built each part, x; the masts and the gears (the same numbers as there). */
const AT = {ring: 0, dock: 400, vault: 800, mast: 1100, cradle: 1300, weight: 1500, bridge: 1700, cell: 1900, drive: 2100};
const MX = HW + 4.2, MZ = 11, RACK = MX - 0.37, GEAR = DEEP.gear.r, GY = DEEP.gear.y;
const DARK = 0x23282d, SIDE = 0x31373c, STEEL = 0x767e84, PLATE = 0x59626a, ORANGE = 0xe8752a, YELLOW = 0xd9a322, BRASS = 0x9a7440;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PARTS = 4;

/** A leaf of a wall that one can see through: bars in a frame. */
function lattice(p, w, h, at, along, c = STEEL, low = 0) {
  const [x, y, z] = at, put = (col, a, t, d, u, v) => p.box(col, along ? [d, t, a] : [a, t, d], along ? [x, y + v, z + u] : [x + u, y + v, z]);
  // Wide openings: one looks out of the room, and only a frame moves past the eyes.
  put(DARK, w, 0.1, 0.09, 0, 0.05); put(DARK, w, 0.1, 0.09, 0, h - 0.05);
  const n = Math.max(1, Math.round(w / 3.1));
  for (let i = 0; i <= n; i++) put(DARK, 0.09, h, 0.08, (i / n - 0.5) * (w - 0.09), h / 2);
  if (low) { put(SIDE, w, low, 0.07, 0, low / 2); put(c, w, 0.05, 0.12, 0, low + 0.02); for (let i = 0; i < n * 6; i++) put(i % 2 ? YELLOW : DARK, w / (n * 6), 0.2, 0.13, (i + 0.5) * w / (n * 6) - w / 2, 0.16); }
}
function solid(p, w, h, at, along, foot) {
  const [x, y, z] = at, put = (col, a, t, d, u, v) => p.box(col, along ? [d, t, a] : [a, t, d], along ? [x, y + v, z + u] : [x + u, y + v, z]);
  put(foot ? SIDE : PLATE, w, h, 0.07, 0, h / 2); put(DARK, w, 0.09, 0.12, 0, 0.05); put(DARK, w, 0.09, 0.12, 0, h - 0.05);
  const n = Math.max(2, Math.round(w / 1.5));
  for (let i = 0; i <= n; i++) put(STEEL, 0.1, h - 0.2, 0.11, (i / n - 0.5) * (w - 0.2), h / 2);
  if (foot) for (let i = 0; i < n * 3; i++) put(i % 2 ? YELLOW : DARK, w / (n * 3), 0.26, 0.13, (i + 0.5) * w / (n * 3) - w / 2, 0.24);
}

/** Leaves behind each other that go up into the beam; `spans`: [where along, how wide], `line`: the other coordinate, `clear`: how many leaves from below one can see through. */
function shutter(mat, spans, line, along, height, s, clear = 3) {
  const group = new THREE.Group(), h = height / PARTS;
  const leaves = Array.from({length: PARTS}, (_, k) => {
    const p = painter(), q = line + s * (k - 1.5) * 0.11;
    for (const [u, w] of spans) { const o = along ? [q, 0, u] : [u, 0, q]; if (k < clear) lattice(p, w, h, o, along, STEEL, k ? 0 : 1.05); else solid(p, w, h, o, along); }
    const m = new THREE.Mesh(p.build(), mat);
    m.receiveShadow = true; group.add(m);
    return m;
  });
  return {group, set(k) { leaves.forEach((m, i) => { m.position.y = i * h + k * (PARTS - i) * h; m.visible = k < 0.995 || i === PARTS - 1; }); }};
}

/** A big gear, its axis along z. */
function gear() {
  const p = painter(), n = 26;
  p.cyl(STEEL, GEAR - 0.16, GEAR - 0.16, 0.6, [0, 0, 0], [Math.PI / 2, 0, 0], 48);
  p.cyl(DARK, GEAR * 0.72, GEAR * 0.72, 0.66, [0, 0, 0], [Math.PI / 2, 0, 0], 36);
  p.cyl(BRASS, 0.5, 0.5, 0.84, [0, 0, 0], [Math.PI / 2, 0, 0], 28);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = GEAR - 0.05; p.box(BRASS, [0.3, 0.2, 0.58], [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a]); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; p.box(ORANGE, [GEAR * 0.55, 0.26, 0.7], [Math.cos(a) * GEAR * 0.42, Math.sin(a) * GEAR * 0.42, 0], [0, 0, a]); }
  return p.build();
}

/** Smog: thin clouds over each other, darker and thicker below; the bottom is never seen. */
function smog(root) {
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 225, x = 256 + Math.cos(a) * q, y = 256 + Math.sin(a) * q, R = 26 + r() * 64, k = 0.05 + r() * 0.1;
      const c = g.createRadialGradient(x, y, 0, x, y, R);
      c.addColorStop(0, `rgba(255,255,255,${k})`); c.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = c; g.fillRect(x - R, y - R, R * 2, R * 2);
    }
  });
  const layers = [], geo = new THREE.CircleGeometry(W.r + 1.5, 48), n = 11;
  for (let i = 0; i <= n; i++) {
    const k = i / n, last = i === n;
    const mat = new THREE.MeshBasicMaterial({color: new THREE.Color(0x6b5038).multiplyScalar(0.62 - 0.3 * k), map: last ? null : tex, transparent: !last, opacity: last ? 1 : 0.5 + 0.5 * k, depthWrite: last, fog: false, side: THREE.DoubleSide});
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = i * 1.7; m.position.set(W.at[0], -222 - 100 * k, W.at[1]); m.renderOrder = 3 + n - i;
    m.name = `smog:${i}`; layers.push(m); root.add(m);
  }
  return (t) => layers.forEach((m, i) => { m.rotation.z = i * 1.7 + t * (i % 2 ? 0.006 : -0.004) * (1 + i * 0.1); });
}

/** A rope as a thin bar between two heights at one spot. */
function rope(root, mat, x, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), mat);
  m.position.set(x, 0, z); root.add(m);
  return (y0, y1) => { m.visible = y1 - y0 > 0.05; m.scale.y = Math.max(0.01, y1 - y0); m.position.y = (y0 + y1) / 2; };
}

export function buildDeep(group, anchors, signs, buildRails, frame) {
  const root = new THREE.Group();
  root.name = 'deep'; root.userData = {keep: true, under: true};
  group.add(root);
  const paint = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0.25});

  // ---- the hall
  const hall = new THREE.Group();
  hall.name = 'deep:hall'; hall.userData.keep = true; root.add(hall);
  const kit = buildKit('deep', hall, {at: [0, FD, 0], sun: 0, hole: HOLE}), freight = createFreight({root: hall});
  signs(kit.signs.map((s) => ({...s})), FD, hall);
  anchors.kits.push(kit);
  const rails = buildRails('deep:rails', [[DEEP.bay[0] - 0.2, DEEP.bay[1] - 0.2, DEEP.bay[2] + 0.2, DEEP.bay[1] - 0.2], [DEEP.bay[0] - 0.2, DEEP.bay[1] - 0.2, DEEP.bay[0] - 0.2, -38], [DEEP.bay[2] + 0.2, DEEP.bay[1] - 0.2, DEEP.bay[2] + 0.2, -38]], [0, FD, 0]);
  const [bx0, , bx1, bz1] = DEEP.balcony;
  // The sill of the opening: the hall's floor ends at its wall, the deck over the shaft begins behind the ring's.
  {
    const p = painter(), z0 = DEEP.hall[3] - 0.03, z1 = DEEP.hall[3] + 4.56, x0 = bx0 - 1, x1 = bx1 + 1, w = x1 - x0, cx = (x0 + x1) / 2, l = z1 - z0, cz = (z0 + z1) / 2;
    p.box(DARK, [w, 0.42, l], [cx, FD - 0.222, cz]);
    for (let i = 0; i < 7; i++) p.slab(0x6d7277, [w / 7 - 0.03, 0.04, l - 0.62], [x0 + (i + 0.5) * w / 7, FD - 0.018, cz], [0, 0, 0], 0.006);
    for (const z of [z0 + 0.15, z1 - 0.15]) for (let i = 0; i < 40; i++) p.box(i % 2 ? YELLOW : DARK, [w / 40, 0.03, 0.26], [x0 + (i + 0.5) * w / 40, FD - 0.013, z]);
    // Its jambs, over the edges of the ring's cheeks, which stand askew, and its ceiling.
    const h = DEEP.balcony_h;
    for (const [n, [a, zn, b, zs]] of DEEP.jambs.entries()) {
      const s = n ? -1 : 1, edge = n ? a : b, L2 = zs - zn, zm = (zn + zs) / 2;
      p.slab(SIDE, [b - a - 0.04, h, L2], [(a + b) / 2 - s * 0.02, FD + h / 2, zm], [0, 0, 0], 0.02);
      const q = Math.round(L2 / 2.4), w2 = (L2 - 0.5) / q;
      for (const y of [0.98, 2.93, 4.68]) for (let i = 0; i < q; i++) p.slab(PLATE, [0.05, y > 4 ? 1.5 : 1.8, w2 - 0.06], [edge - s * 0.025, FD + y, zn + 0.25 + (i + 0.5) * w2], [0, 0, 0], 0.012);
      p.box(ORANGE, [0.05, 0.08, L2 - 0.3], [edge, FD + 1.955, zm]);
      for (const z of [zn + 0.12, zs - 0.12]) p.box(YELLOW, [0.05, h, 0.12], [edge - s * 0.015, FD + h / 2, z]);
    }
    const [[ja], [, , jb, zs]] = DEEP.jambs, zr = zs - 0.4, zc = (DEEP.hall[3] + 1.2 + zr) / 2, lc = zr - DEEP.hall[3] - 1.2;
    p.box(SIDE, [jb - ja, 0.4, lc], [(ja + jb) / 2, FD + h + 0.26, zc]);
    for (let i = 0; i < 5; i++) p.slab(PLATE, [(jb - ja) / 5 - 0.12, 0.05, lc - 0.3], [ja + (i + 0.5) * (jb - ja) / 5, FD + h + 0.05, zc], [0, 0, 0], 0.012);
    const m = new THREE.Mesh(p.build(), paint);
    m.receiveShadow = true; m.name = 'deep:sill'; hall.add(m);
  }
  hall.add(rails, buildRails('deep:balcony', [[bx0, bz1, L.car[0] - 0.15, bz1], [L.car[2] + 0.15, bz1, bx1, bz1], [bx0, -34.6, bx0, bz1], [bx1, -29.4, bx1, bz1]], [0, FD, 0]));

  // ---- the shaft: what was baked once stands in it many times
  const well = kitRooms('well'), geo = Object.fromEntries(well.rooms.map((r) => [r.name, r.geometry]));
  const shaft = new THREE.Group();
  shaft.name = 'deep:shaft'; shaft.userData.keep = true; root.add(shaft);
  // The boxes of the neighbours lie eighteen metres deep behind the ring, two of its tiers beside the hall. From inside the hall they end
  // behind its wall, which is a metre thick, and the ring's own shell; in its two openings, the bay and the balcony, the ring's own cheeks go on to its line.
  const wall = DEEP.hall[3], f1 = (v) => v.toFixed(2), open = [[DEEP.bay, ROOM.h + 0.8], [DEEP.balcony, DEEP.balcony_h + 0.4]].map(([[a, , b], h]) => `(q.x > ${f1(a - 1.7)} && q.x < ${f1(b + 1.7)} && q.y < ${f1(FD + h)})`).join(' || ');
  // The western cheek leans into the way out to the balcony: there the jamb stands instead of it.
  const [ja, jz, jb, js] = DEEP.jambs[0], cheek = `q.x > ${f1(ja)} && q.x < ${f1(jb + 1.4)} && q.z > ${f1(jz)} && q.z < ${f1(js)} && q.y > ${f1(FD + 0.03)} && q.y < ${f1(FD + DEEP.balcony_h)}`;
  const ring = kitRooms('well', {cut: `(uKitCutOn > 0.5 && q.z < ${f1(wall + 2.7)} && (q.z < ${f1(wall)} || !(${open}))) || (${cheek})`}).material;
  const place = new THREE.Matrix4().makeBasis(...['x', 'y', 'z'].map((a) => new THREE.Vector3(...frame[a]))).transpose();
  const put = (name, parent = shaft) => { const o = new THREE.Group(), m = new THREE.Mesh(geo[name], name === 'ring' || name === 'dock' ? ring : well.material); m.position.x = -AT[name]; m.name = `well:${name}`; m.userData.noCast = true; o.add(m); parent.add(o); return o; };
  const tiers = Array.from({length: W.tiers}, (_, k) => {
    const o = put(k === W.dock ? 'dock' : 'ring');
    o.position.set(W.at[0], W.top - (k + 1) * W.tier, W.at[1]);
    if (k !== W.dock) o.rotation.y = ((k * 5) % W.facets) * Math.PI * 2 / W.facets;
    return o;
  });
  put('vault').position.set(W.at[0], W.top, W.at[1]);
  put('bridge').position.set(SX, FD, SZ);
  const masts = (z, from) => Array.from({length: W.tiers - from}, (_, i) => { const k = i + from, o = put('mast'); o.position.set(SX, W.top - (k + 1) * W.tier, z); if (k < 0) { const h = DEEP.shaft.top - 0.3 - W.top; o.scale.y = h / W.tier; o.position.y = W.top; } o.userData.k = k; return o; });
  const mine = masts(SZ, -1), far = 2 * W.at[1] - SZ, theirs = masts(far, 0);
  const drift = smog(shaft);
  // The rails of the people's lift along the wall, its walls through the rock above.
  { const p = painter(), lit = painter(), [x0, z0, x1, z1] = L.car, h = W.top - FD;
    for (const x of [x0 - 0.3, x1 + 0.3]) { p.box(SIDE, [0.3, h, 0.4], [x, FD + h / 2, z1 + 0.1]).box(ORANGE, [0.06, h, 0.12], [x, FD + h / 2, z1 - 0.14]); }
    for (let y = FD + 6; y < W.top; y += 6) { p.box(SIDE, [x1 - x0 + 0.9, 0.24, 0.3], [(x0 + x1) / 2, y, z1 + 0.3]); lit.box(0xffb060, [0.5, 0.06, 0.04], [(x0 + x1) / 2, y, z1 + 0.13]); }
    const H = FLOOR - W.top, y = W.top + H / 2;
    for (const [w, d, x, z] of [[0.3, z1 - z0 + 1, x0 - 0.45, (z0 + z1) / 2], [0.3, z1 - z0 + 1, x1 + 0.45, (z0 + z1) / 2], [x1 - x0 + 1.2, 0.3, (x0 + x1) / 2, z1 + 0.55]]) p.box(DARK, [w, H + 4, d], [x, y + 2, z]);
    p.box(DARK, [x1 - x0 + 1.2, H - 0.5, 0.3], [(x0 + x1) / 2, y - 0.3, z0 - 0.45]);
    for (let q = W.top + 2; q < FLOOR; q += 3) for (const x of [x0 - 0.28, x1 + 0.28]) lit.box(q % 2 ? 0xffb060 : 0xcfe4ff, [0.03, 0.08, 1.6], [x, q, (z0 + z1) / 2]);
    shaft.add(new THREE.Mesh(p.build(), paint), new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}))); }

  // ---- the machine and the room; a neighbour's are the same things further off
  const gearGeo = gear(), ropeMat = new THREE.MeshStandardMaterial({color: 0x14181b, roughness: 0.6, metalness: 0.4});
  function machine(z, name) {
    const cradle = put('cradle'), room = new THREE.Group(), cell = put('cell', room), gears = [];
    room.name = `${name}:room`; shaft.add(room); cradle.position.set(SX, 0, z);
    const drives = [0, Math.PI].map((a) => {
      const o = put('drive');
      o.rotation.y = a; o.position.set(SX, 0, z);
      for (const s of [-1, 1]) { const m = new THREE.Mesh(gearGeo, paint); m.position.set(RACK - GEAR, GY, s * MZ); o.add(m); gears.push(m); }
      return o;
    });
    const sheave = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.5, 40).rotateX(Math.PI / 2), paint.clone()); m.material.vertexColors = false; m.material.color.set(BRASS); m.position.set(SX + s * (MX + 1.3), W.top + 3.4, z); shaft.add(m); const q = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.5, 0.62), m.material); q.material = new THREE.MeshStandardMaterial({color: ORANGE, roughness: 0.5}); m.add(q, q.clone()); m.children[1].rotation.z = Math.PI / 2; return m; });
    const weights = [-1, 1].map((s) => { const o = put('weight'); o.position.set(SX + s * (MX + 4.3), 0, z); return o; });
    const ropes = [-1, 1].flatMap((s) => [-0.5, 0.5].flatMap((d) => [rope(shaft, ropeMat, SX + s * (MX - 1.7), z + d), rope(shaft, ropeMat, SX + s * (MX + 4.3), z + d)]));
    // How far the carriage goes: from its wait under the storey to the deep.
    const span = DEEP.carriage - FD;
    return {
      room, cell, cradle, drives, gears,
      set(y, along) {
        room.position.set(SX, y, z - along); cradle.position.y = y;
        const c = Math.min(DEEP.carriage, y), down = DEEP.carriage - c, w = W.top - 14 - (span - down);
        for (const o of drives) o.position.y = c;
        for (const m of gears) m.rotation.z = down / GEAR;
        for (const o of weights) o.position.y = w;
        sheave.forEach((m, i) => { m.rotation.z = (i ? -1 : 1) * down / 3; });
        ropes.forEach((r, i) => r(i % 2 ? w + 11.6 : c + 7.7, W.top + 3.4));
      },
    };
  }
  const M = machine(SZ, 'own'), N = machine(far, 'neighbour');
  // The lamps and the words of the room go with it.
  for (const [x, y, z, color, power, reach] of well.head.lights) if (Math.abs(x - AT.cell) < 30) { const l = new THREE.PointLight(color, power, reach, 2); l.position.set(x - AT.cell, y, z); M.room.add(l); }
  signs(well.head.signs.map((s) => ({...s, pos: [s.pos[0] - AT.cell, s.pos[1], s.pos[2]]})), 0, M.room);
  const bay = (HL * 2 - 0.7) / 3, mids = [-HL + 0.35 + bay / 2 - 0.02, 0, HL - 0.35 - bay / 2 + 0.02], wide = 9.3;
  const walls = {
    west: shutter(paint, mids.map((u) => [u, wide]), -(HW - 0.34), true, 9.6, 1),
    east: shutter(paint, mids.slice(1).map((u) => [u, wide]), HW - 0.34, true, 9.6, -1),
    door: shutter(paint, [[mids[0], wide]], HW - 0.34, true, 9.6, -1),
    south: shutter(paint, [[0, G.w + 0.2]], HL - 0.22, false, G.h, -1),
    north: shutter(paint, [[0, G.w + 0.2]], -(HL - 0.22), false, G.h, 1, 4),
  };
  for (const q of Object.values(walls)) M.room.add(q.group);
  // The panel by the door to the stairs: where the room goes when a hand asks it to.
  const panel = [HW - 1.05, 1.35, -HL + 10.9];
  { const p = painter().box(DARK, [0.14, 1.5, 0.3], [panel[0], 0.75, panel[2]]).box(SIDE, [0.2, 0.4, 0.36], [panel[0], panel[1], panel[2]]), lit = painter().box(0xffb060, [0.02, 0.12, 0.12], [panel[0] - 0.105, panel[1] + 0.06, panel[2]]).box(0x5fd0ff, [0.02, 0.04, 0.24], [panel[0] - 0.105, panel[1] - 0.1, panel[2]]);
    M.room.add(new THREE.Mesh(p.build(), paint), new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}))); }

  // ---- the door from the hall of the stairs into the room, two leaves
  const [lz0, lz1] = DEEP.landing.z, lx = DEEP.landing.x, lh = DEEP.landing.h, door = new THREE.Group();
  door.name = 'own:landing'; door.userData = {keep: true, under: true}; group.add(door);
  const leaves = [-1, 1].map((s) => {
    const p = painter(), w = (lz1 - lz0) / 2;
    p.box(PLATE, [0.12, lh, w], [0, lh / 2, 0]).box(DARK, [0.16, 0.5, w], [0, 0.25, 0]).box(0x0d151b, [0.14, 1.3, w - 0.7], [0, 1.9, 0]).box(ORANGE, [0.17, lh, 0.08], [0, lh / 2, -s * (w / 2 - 0.04)]);
    const m = new THREE.Mesh(p.build(), paint); m.position.set(lx, FLOOR, (lz0 + lz1) / 2 + s * w / 2); m.userData.z = m.position.z; m.userData.s = s; m.userData.w = w; door.add(m);
    return m;
  });

  // ---- the people's lift
  const lift = createLift({name: 'deep_lift', car: L.car, h: L.h, v: L.v, a: L.a, floors: [FLOOR, FD], names: ['Холл · хаб', 'Личный ангар'], glass: true,
    calls: [[L.car[2] + 0.34, FLOOR + 1.3, L.car[1] - 0.12], [L.car[2] + 0.34, FD + 1.3, L.car[1] - 0.12]], says: ['E — лифт вниз, в личный ангар', 'E — вызвать лифт наверх, в холл']});
  lift.build(root, [root, root]);
  { const p = painter(); for (const y of [FLOOR, FD]) p.box(SIDE, [0.28, 1.6, 0.12], [L.car[2] + 0.34, y + 0.8, L.car[1] - 0.05]); hall.parent.add(new THREE.Mesh(p.build(), paint)); }

  const st = {y: ROOM.down, z: ROOM.along, front: 0, back: 1, side: 0, was: null};
  /** The middle of the room's floor. */
  const at = (q = st) => [SX, FLOOR - q.y, SZ - q.z];
  function set(q, t) {
    Object.assign(st, q);
    const [, y] = at();
    M.set(y, st.z);
    walls.west.set(st.back); walls.north.set(st.back); walls.east.set(st.back); walls.door.set(Math.max(st.back, st.side)); walls.south.set(st.front);
    for (const m of leaves) m.position.z = m.userData.z + m.userData.s * st.side * (m.userData.w - 0.12);
    const up = 1 - st.back; rails.visible = up > 0.01; rails.position.y = FD - 1.14 * (1 - up);
    // The neighbour comes and goes on the other side of the ring.
    const T = 190, k = (t % T) / T, s = k < 0.5 ? k * 2 : 2 - k * 2, e = clamp((s - 0.18) / 0.64, 0, 1), f = e * e * (3 - 2 * e);
    N.set(-74 - 172 * f, 0);
    drift(t); lift.draw();
  }
  /** Which of it can be seen. `storey`: the eyes are in the storey of boxes. */
  function see(eye, storey) {
    const below = eye[1] < FLOOR - 1.2, inHall = below && eye[2] < -37, window = storey && eye[0] > 14 && eye[0] < 60 && eye[2] < 18;
    root.visible = below || window || (storey && Math.abs(eye[0] - lift.at[0]) < 14 && eye[2] < -13);
    door.visible = storey || below;
    if (!root.visible) return;
    hall.visible = below && eye[1] < -96;
    ring.userData.cut.copy(place).setPosition(...eye); ring.userData.cutOn.value = inHall ? 1 : 0;
    for (const [k, o] of tiers.entries()) o.visible = below ? !inHall || Math.abs(k - W.dock) < 3 : k < 5;
    for (const o of mine) o.visible = below ? !inHall || Math.abs(o.userData.k - W.dock) < 3 : o.userData.k < 5;
    for (const o of theirs) o.visible = below && (!inHall || Math.abs(o.userData.k - W.dock) < 2);
    N.room.visible = N.cradle.visible = N.drives[0].visible = N.drives[1].visible = below && !inHall;
  }
  /** Does the body at `p` stand in the room as it was at `q`? */
  const inside = (p, q = st) => { const a = at(q); return Math.abs(p[0] - a[0]) < HW - 0.1 && Math.abs(p[2] - a[2]) < HL && p[1] > a[1] - 0.6 && p[1] < a[1] + 9; };
  /** The room has gone from `q` to where it is: how far, for who stands in it. */
  const gone = (q) => [0, q.y - st.y, q.z - st.z];

  function colliders(D, wall, floor, p) {
    const [x, y, z] = p, [rx, ry, rz] = at();
    if (y < 14) floor(rx - HW, rz - HL, rx + HW, rz + HL, ry, 'room');
    if (y > 14) return;
    if (Math.abs(x - rx) < 26 && Math.abs(z - rz) < 30 && Math.abs(y - ry) < 18) {
      const w = 0.26, up = (k) => ry + k * 9.6;
      const sheet = (s, k, a, b) => { if (k < 0.97) wall([rx + s * (HW - 0.34) - w, up(k), rz + a], [rx + s * (HW - 0.34) + w, ry + 9.6, rz + b], 'room_wall'); };
      sheet(-1, st.back, -HL, HL); sheet(1, st.back, -5, HL); sheet(1, Math.max(st.back, st.side), -HL, -5);
      for (const [s, k] of [[1, st.front], [-1, st.back]]) {
        if (k < 0.97) wall([rx - G.w / 2, ry + k * G.h, rz + s * (HL - 0.22) - w], [rx + G.w / 2, ry + G.h, rz + s * (HL - 0.22) + w], 'room_gate');
        for (const t of [-1, 1]) wall([rx + Math.min(t * G.w / 2, t * HW), ry, rz + s * (HL - 0.35) - 0.4], [rx + Math.max(t * G.w / 2, t * HW), ry + 9.6, rz + s * (HL - 0.35) + 0.4], 'room_end');
      }
      for (const s of [-1, 1]) for (const q of [-5, 5]) wall([rx + s * (HW - 0.3) - 0.36, ry, rz + q - 0.4], [rx + s * (HW - 0.3) + 0.36, ry + 9.6, rz + q + 0.4], 'room_post');
      wall([rx + panel[0] - 0.12, ry, rz + panel[2] - 0.2], [rx + panel[0] + 0.12, ry + 1.5, rz + panel[2] + 0.2], 'room_panel');
      D.push({type: 'box', min: [rx - HW, ry + 10.6, rz - HL], max: [rx + HW, ry + ROOM.h, rz + HL], id: 'room_roof'});
    }
    if (st.side < 0.9 && y > FLOOR - 3) wall([lx - 0.12, FLOOR, lz0], [lx + 0.12, FLOOR + lh, lz1], 'landing');
    if (st.back < 0.7 && y < -100) {
      const [a, b, c, d] = DEEP.bay, t = 0.08;
      wall([a - 0.2 - t, FD, b - 0.2 - t], [c + 0.2 + t, FD + 1.1, b - 0.2 + t], 'bay_rail');
      wall([a - 0.2 - t, FD, b], [a - 0.2 + t, FD + 1.1, d], 'bay_rail'); wall([c + 0.2 - t, FD, b], [c + 0.2 + t, FD + 1.1, d], 'bay_rail');
      // Nobody walks out of the pit onto the bridge.
      D.push({type: 'box', min: [a, FD - DEEP.pit, d], max: [c, FD + 12, d + 0.3], id: 'bay_mouth'});
    }
    lift.colliders(D, wall, floor, p);
    freight.colliders(wall, p);
  }
  set({}, 0);
  return {root, hall, shaft, kit, lift, freight, st, set, see, at, inside, gone, colliders, panel, tiers, machine: M};
}
