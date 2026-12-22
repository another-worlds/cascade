// Things you work with by hand (ТЗ 06, 07): the bench with its holder arm
// beside each bench terminal (the arm only holds the part; you place it,
// holding E), and the ship's service hatch on the starboard pod with the
// power block behind it and a stand with two cradles on the pad beside it.
// Built here and hung on the groups of view.mjs at run time (clean panels,
// graphite, one accent; no dirty metal).
import * as THREE from 'three';

const M = {
  graphite: new THREE.MeshStandardMaterial({color: 0x2a2f35, roughness: 0.45, metalness: 0.3}),
  panel: new THREE.MeshStandardMaterial({color: 0xd3d8dc, roughness: 0.55, metalness: 0.08}),
  warm: new THREE.MeshStandardMaterial({color: 0xa88c6a, roughness: 0.4, metalness: 0.7}),
  orange: new THREE.MeshStandardMaterial({color: 0xe8752a, roughness: 0.5, metalness: 0.1}),
  yellow: new THREE.MeshStandardMaterial({color: 0xf2c230, roughness: 0.5, metalness: 0.1}),
  glow: new THREE.MeshStandardMaterial({color: 0x4fd6ff, emissive: 0x4fd6ff, emissiveIntensity: 1.4}),
  copper: new THREE.MeshStandardMaterial({color: 0xc07a45, roughness: 0.35, metalness: 0.8}),
  // A lamp's face: glows warm, unlit.
  lampWarm: new THREE.MeshBasicMaterial({color: new THREE.Color(0xfff0d0).multiplyScalar(2.2)}),
};
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r, h, m, n = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n), m);

/** A part of a recipe as a small mesh (index in the recipe, recipe key). */
function partMesh(recipe, i) {
  const g = new THREE.Group();
  if (recipe === 'power_block') {
    if (i === 0) { // cells: a row of cylinders on a tray
      const tray = box(0.42, 0.03, 0.26, M.graphite); tray.position.set(0, -0.06, 0); g.add(tray);
      for (let k = 0; k < 6; k++) { const c = cyl(0.035, 0.12, M.copper, 12); c.position.set(-0.16 + (k % 3) * 0.16, 0.01, k < 3 ? -0.06 : 0.06); g.add(c); }
    } else if (i === 1) { // housing: an open shell
      for (const [w, h, d, x, y, z] of [[0.5, 0.02, 0.3, 0, -0.1, 0], [0.02, 0.2, 0.3, -0.24, 0, 0], [0.02, 0.2, 0.3, 0.24, 0, 0], [0.5, 0.2, 0.02, 0, 0, -0.14]]) {
        const b = box(w, h, d, M.panel); b.position.set(x, y + 0.08, z); g.add(b);
      }
      const s = box(0.5, 0.025, 0.02, M.yellow); s.position.set(0, 0.17, -0.15); g.add(s);
    } else if (i === 2) { // controller: a board with a light
      g.add(box(0.2, 0.02, 0.14, M.graphite));
      const l = box(0.04, 0.02, 0.04, M.glow); l.position.set(0.05, 0.02, 0.03); g.add(l);
    } else { // fasteners: four bolts
      for (let k = 0; k < 4; k++) { const b = cyl(0.012, 0.06, M.warm, 8); b.position.set(k % 2 ? 0.22 : -0.22, 0.2, k < 2 ? 0.13 : -0.13); g.add(b); }
    }
  } else {
    if (i === 0) { const r = cyl(0.09, 0.3, M.warm, 20); r.rotation.z = Math.PI / 2; g.add(r); }
    else if (i === 1) { const c = cyl(0.16, 0.34, M.panel, 24); c.rotation.z = Math.PI / 2; g.add(c); }
    else if (i === 2) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 24), M.copper); c.rotation.y = Math.PI / 2; g.add(c); }
    else for (let k = 0; k < 4; k++) { const b = cyl(0.012, 0.05, M.warm, 8); b.position.set(0.17, Math.cos(k * 1.57) * 0.12, Math.sin(k * 1.57) * 0.12); b.rotation.z = Math.PI / 2; g.add(b); }
  }
  return g;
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
  // Table: top, legs, an accent edge.
  const top = box(1.3, 0.05, 0.7, M.panel); top.position.set(0, 0.9, 0); g.add(top);
  const edge = box(1.3, 0.02, 0.02, M.orange); edge.position.set(0, 0.9, 0.36); g.add(edge);
  for (const [x, z] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) { const l = box(0.05, 0.88, 0.05, M.graphite); l.position.set(x, 0.44, z); g.add(l); }
  // Cradle: two rails.
  for (const x of [-0.18, 0.18]) { const r = box(0.04, 0.04, 0.4, M.graphite); r.position.set(x, 0.945, 0); g.add(r); }
  // The holder arm: a column at the back, two links, a gripper over the cradle.
  const col = box(0.1, 0.7, 0.1, M.graphite); col.position.set(0.5, 1.27, -0.3); g.add(col);
  const arm = new THREE.Group(); arm.position.set(0.5, 1.6, -0.3); g.add(arm);
  const l1 = box(0.42, 0.06, 0.06, M.panel); l1.position.set(-0.21, 0, 0); arm.add(l1);
  const elbow = new THREE.Group(); elbow.position.set(-0.42, 0, 0); arm.add(elbow);
  const l2 = box(0.06, 0.06, 0.32, M.panel); l2.position.set(-0.04, 0, 0.16); elbow.add(l2);
  const grip = new THREE.Group(); grip.position.set(-0.04, -0.08, 0.3); elbow.add(grip);
  const gl = box(0.02, 0.12, 0.08, M.graphite); gl.position.set(-0.06, -0.04, 0); grip.add(gl);
  const gr = gl.clone(); gr.position.x = 0.06; grip.add(gr);
  const lamp = box(0.04, 0.02, 0.04, M.glow); lamp.position.set(0, 0.04, 0); grip.add(lamp);
  // A warm work light over the bench: a lamp head on a post at the back,
  // its face glowing, and a spot that lights the cradle.
  const post = box(0.05, 1.25, 0.05, M.graphite); post.position.set(-0.55, 1.5, -0.32); g.add(post);
  const boom = box(0.05, 0.05, 0.42, M.graphite); boom.position.set(-0.55, 2.1, -0.13); g.add(boom);
  const head = box(0.5, 0.07, 0.2, M.graphite); head.position.set(-0.3, 2.06, 0.05); g.add(head);
  const face = box(0.46, 0.012, 0.16, M.lampWarm); face.position.set(-0.3, 2.02, 0.05); g.add(face);
  const spot = new THREE.SpotLight(0xffd9a8, 26, 6, 0.75, 0.55, 2);
  spot.position.set(-0.3, 2.0, 0.05);
  spot.target.position.set(0, 0.9, 0);
  g.add(spot, spot.target);
  const fill = new THREE.PointLight(0xffe2bd, 6, 5, 2); fill.position.set(0, 1.7, 0.6); g.add(fill);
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
  // The block: 0.5 × 0.4 × 0.3 m, graphite with a yellow band and a lamp.
  const block = new THREE.Group();
  const bb = box(0.3, 0.4, 0.5, M.graphite); block.add(bb);
  const band = box(0.31, 0.06, 0.51, M.yellow); band.position.y = 0.12; block.add(band);
  const lamp = box(0.02, 0.04, 0.04, M.glow); lamp.position.set(0.16, -0.1, 0.18); block.add(lamp);
  g.add(block);
  // The stand on the pad: two cradles, port of the hatch line.
  const stand = new THREE.Group();
  stand.position.set(5.75, -3.5, 1.0);
  for (const [x, z] of [[-0.3, -0.75], [0.3, -0.75], [-0.3, 0.75], [0.3, 0.75]]) { const l = box(0.05, 0.85, 0.05, M.graphite); l.position.set(x, 0.425, z); stand.add(l); }
  for (const z of [-0.4, 0.4]) { const c = box(0.66, 0.05, 0.62, M.panel); c.position.set(0, 0.87, z); stand.add(c); const e = box(0.66, 0.02, 0.02, M.orange); e.position.set(0, 0.9, z + 0.31); stand.add(e); }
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
