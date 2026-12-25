// Things you work with by hand (ТЗ 06, 07): the bench with its holder arm
// beside each bench terminal (the arm only holds the part; you place it,
// holding E), and the ship's service hatch on the starboard pod with the
// power block behind it and a stand with two cradles on the pad beside it.
// Built here and hung on the groups of view.mjs at run time (clean panels,
// graphite, one accent; no dirty metal).
import * as THREE from 'three';
import {model} from '../models.mjs';

const M = {
  graphite: new THREE.MeshStandardMaterial({color: 0x2a2f35, roughness: 0.45, metalness: 0.3}),
  panel: new THREE.MeshStandardMaterial({color: 0xd3d8dc, roughness: 0.55, metalness: 0.08}),
  warm: new THREE.MeshStandardMaterial({color: 0xa88c6a, roughness: 0.4, metalness: 0.7}),
  orange: new THREE.MeshStandardMaterial({color: 0xe8752a, roughness: 0.5, metalness: 0.1}),
  yellow: new THREE.MeshStandardMaterial({color: 0xf2c230, roughness: 0.5, metalness: 0.1}),
  glow: new THREE.MeshStandardMaterial({color: 0x4fd6ff, emissive: 0x4fd6ff, emissiveIntensity: 1.4}),
  // A lamp's face: glows warm, unlit.
  lampWarm: new THREE.MeshBasicMaterial({color: new THREE.Color(0xfff0d0).multiplyScalar(2.2)}),
};
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

/** Step i of a recipe, from models/make_items.py: the parts lie round the cradle's middle. */
let steps = null;
function partMesh(recipe, i) {
  steps ??= model('items').parts;
  return steps[`${recipe === 'power_block' ? 'power' : 'drive'}_${i}`].clone(true);
}

/**
 * The bench at a bench terminal: a table, a cradle, a holder arm.
 * Returns {group, cradleLocal (place-local), set(craft)}.
 */
export function buildBench(t) {
  const f = t.facing, side = [f[2], -f[0]];
  const floor = t.pos[1] - 1.1;
  const c = [t.pos[0] + side[0] * 1.25 + f[0] * 0.15, floor, t.pos[2] + side[1] * 1.25 + f[2] * 0.15];
  const g = new THREE.Group();
  g.position.set(...c);
  g.rotation.y = Math.atan2(f[0], f[2]);
  // The bench, its back board and lamp; the holder: a column, two links, a
  // gripper over the cradle (models/make_items.py; a part's origin is its joint).
  const {parts} = model('items', {accent: M.orange, lamp: M.lampWarm});
  const {arm, elbow, grip} = parts;
  g.add(parts.bench, arm);
  arm.add(elbow); elbow.position.set(-0.42, 0, 0);
  elbow.add(grip); grip.position.set(-0.04, -0.08, 0.3);
  const spot = new THREE.SpotLight(0xffd9a8, 15, 6, 0.75, 0.55, 2);
  spot.position.set(-0.3, 2.0, 0.05);
  spot.target.position.set(0, 0.9, 0);
  g.add(spot, spot.target);
  const fill = new THREE.PointLight(0xffe2bd, 3.5, 5, 2); fill.position.set(0, 1.7, 0.6); g.add(fill);
  const placed = new THREE.Group(); g.add(placed);
  const holding = new THREE.Group(); g.add(holding);
  let shown = '';
  return {
    group: g,
    /** The cradle centre in the place frame. */
    cradle: [c[0], floor + 1.0, c[2]],
    /** Show a craft: parts placed so far and the next one in the arm. */
    set(craft, t2, placeT = 0) {
      const key = craft ? `${craft.id}:${craft.step}:${craft.done}` : '';
      if (key !== shown) {
        shown = key;
        placed.clear(); holding.clear();
        if (craft) {
          for (let i = 0; i < craft.step; i++) { const m = partMesh(craft.recipe, i); m.position.set(0, 1.04, 0); placed.add(m); }
          if (!craft.done) { const m = partMesh(craft.recipe, craft.step); holding.add(m); }
        }
      }
      // The arm swings the next part over the cradle and holds it there.
      const k = craft && !craft.done ? 1 : 0;
      const sway = Math.sin(t2 * 1.3) * 0.01;
      holding.position.set(0, 1.36 + sway - 0.25 * placeT, 0);
      arm.rotation.y = -0.15 * (1 - k);
      grip.position.y = -0.08 - 0.25 * placeT;
      void k;
    },
  };
}

/**
 * The service hatch on the starboard pod (ship-local, ARCHITECTURE: the
 * hatch at (4.6, 0, 1.0)), the power block behind it and a stand with two
 * cradles on the pad. Hung on the ship's group.
 */
export function buildHatch(ship) {
  const g = new THREE.Group();
  g.name = 'service-hatch';
  g.userData.lodFar = 45; // small parts: hidden from further than 45 m (view.mjs)
  // The frame round the opening and the door (hinged at its top edge).
  const frame = new THREE.Group();
  frame.position.set(4.71, 0, 1.0);
  for (const [w, h, y, z] of [[0.04, 0.06, 0.3, 0], [0.04, 0.06, -0.3, 0]]) { const b = box(w, h, 0.76, M.graphite); b.position.set(0, y, z); frame.add(b); }
  for (const z of [-0.38, 0.38]) { const b = box(0.04, 0.66, 0.06, M.graphite); b.position.set(0, 0, z); frame.add(b); }
  const stripe = box(0.03, 0.04, 0.7, M.yellow); stripe.position.set(0.01, 0.36, 0); frame.add(stripe);
  g.add(frame);
  const hinge = new THREE.Group(); hinge.position.set(4.73, 0.31, 1.0); g.add(hinge);
  const door = box(0.03, 0.58, 0.7, M.panel); door.position.set(0, -0.29, 0); hinge.add(door);
  const mark = box(0.01, 0.12, 0.12, M.yellow); mark.position.set(0.02, -0.29, -0.18); hinge.add(mark);
  const handle = box(0.04, 0.06, 0.16, M.warm); handle.position.set(0.03, -0.5, 0.12); hinge.add(handle);
  // The sides of the opening, seen when the door is up.
  for (const z of [-0.36, 0.36]) { const w = box(0.34, 0.6, 0.02, M.graphite); w.position.set(4.47, 0, 1.0 + z); g.add(w); }
  for (const y of [-0.3, 0.3]) { const w = box(0.34, 0.02, 0.72, M.graphite); w.position.set(4.47, y, 1.0); g.add(w); }
  // The block, 0.5 × 0.4 × 0.3 m, and the stand on the pad with its two cradles, port of the hatch line.
  const made = model('items').parts;
  const block = made.block;
  g.add(block);
  const stand = new THREE.Group();
  stand.position.set(5.75, -3.5, 1.0);
  stand.add(made.stand);
  g.add(stand);
  const oldBlock = block.clone(); oldBlock.visible = false; stand.add(oldBlock); oldBlock.position.set(0, 1.1, -0.4);
  const newBlock = block.clone(); newBlock.visible = false; stand.add(newBlock); newBlock.position.set(0, 1.1, 0.4);
  ship.group.add(g);
  let open = 0, slide = 0;
  return {
    group: g,
    stand: [5.75, -2.6, 1.0],
    /**
     * state: {installed, powerOn, oldOnStand, newOnStand, landed}; dt seconds.
     * The door opens when the power is off; the block slides out when removed.
     */
    set(s, dt) {
      const wantOpen = s.landed && (!s.powerOn || !s.installed) ? 1 : 0;
      open += Math.max(-dt * 2, Math.min(dt * 2, wantOpen - open));
      hinge.rotation.z = -1.9 * open * open * (3 - 2 * open);
      const wantSlide = s.installed ? 0 : 1;
      slide += Math.max(-dt * 1.5, Math.min(dt * 1.5, wantSlide - slide));
      block.visible = s.installed || slide < 0.98;
      block.position.set(4.5 + 0.83 * slide, 0, 1.0);
      oldBlock.visible = !!s.oldOnStand && !s.installed ? slide > 0.95 : !!s.oldOnStand;
      newBlock.visible = !!s.newOnStand && !s.installed;
      stand.visible = !!s.landed;
    },
  };
}
