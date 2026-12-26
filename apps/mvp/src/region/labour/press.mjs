// The first press of «Север» worked by hand: a blank from the rack onto the
// die of the sliding table, straightened by the laser cross, the guard down
// (the table rolls under the ram), both palms on the buttons, the blow; the
// part goes down the chute into the bin, a crooked one into the red bin. The
// core keeps the metal, the ram and the count (region/labour/shop.rs); the
// big frame of the press and its ram are the place's own (machines.mjs).
import * as THREE from 'three';
import {add, dist, clamp, qmul} from '../../game/math.mjs';
import {makeFrame} from '../../game/frames.mjs';
import {thingMesh} from '../things.mjs';
import {Build, M, lamp, Screen, plate, rng} from './kit.mjs';

/** From the middle of the press's mouth at the floor (x right, z to the hand), metres. */
const TOP = 1.29, OUT = 0.0, IN = -1.95, DIE = 0.12;
/** The table tips to the hand when it is out: its hinge is behind the die, the die's face looks at the eyes. */
const TILT = 0.62, HINGE = {y: TOP + 0.06, back: 0.28};
const RACK = [-1.62, 0, 0.78], BINS = [0.98, 0, 0.92];
const BTN = {left: [-0.5, 1.08, 0.72], right: [0.5, 1.08, 0.72]};
const PANEL = [0.98, 1.72, 0.32];
const near = (a, b, dt, k) => a + (b - a) * Math.min(1, dt * k);
const lerp = (a, b, k) => a + (b - a) * k;

/** The three parts, about 24 cm across, lying on their underside. */
function partGeometry(id) {
  const s = new THREE.Shape();
  const hole = (x, y, r, n = 20) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); h.curveSegments = n; s.holes.push(h); };
  if (id === 'gear') {
    const n = 18, R0 = 0.088, R1 = 0.108;
    for (let i = 0; i < n; i++) for (const [k, r] of [[0, R0], [0.18, R0], [0.32, R1], [0.62, R1], [0.78, R0]]) { const a = (i + k) / n * Math.PI * 2; const p = [Math.cos(a) * r, Math.sin(a) * r]; if (i === 0 && k === 0) s.moveTo(...p); else s.lineTo(...p); }
    s.closePath(); hole(0, 0, 0.028, 28); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; hole(Math.cos(a) * 0.057, Math.sin(a) * 0.057, 0.014); }
  } else if (id === 'hub') {
    s.absarc(0, 0, 0.108, 0, Math.PI * 2, false); hole(0, 0, 0.076, 40);
  } else if (id === 'flange') {
    s.absarc(0, 0, 0.104, 0, Math.PI * 2, false); hole(0, 0, 0.044, 32); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; hole(Math.cos(a) * 0.076, Math.sin(a) * 0.076, 0.0095); }
  } else {
    const w = 0.12, h = 0.075, r = 0.02;
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    for (const x of [-0.085, 0.085]) for (const y of [-0.045, 0.045]) hole(x, y, 0.0105); hole(0, 0, 0.032, 28);
  }
  const g = new THREE.ExtrudeGeometry(s, {depth: id === 'hub' ? 0.05 : id === 'flange' ? 0.022 : 0.014, bevelEnabled: true, bevelSize: 0.0035, bevelThickness: 0.0035, bevelSegments: 2, curveSegments: 40});
  g.rotateX(-Math.PI / 2); g.translate(0, 0.0035, 0);
  return g;
}

export function createPress(R, L) {
  const {g, view, game, core} = R;
  const def = L.def.press;
  const s = R.spots('machine').find((x) => x.spot.type === 'press' && L.station(x.place, x.spot.id));
  if (!s) return {press: () => false, prompt: () => null};
  const f = R.frameOf(s.place);
  // The mouth: the middle of the press the spot belongs to.
  const solid = R.places[s.place].solids.filter((q) => (q.style ?? q.kind) === 'press').sort((a, b) => Math.abs((a.min[0] + a.max[0]) / 2 - s.spot.pos[0]) - Math.abs((b.min[0] + b.max[0]) / 2 - s.spot.pos[0]))[0];
  // A press whose mouth looks the other way (`back`): all of it stands turned half round, in a frame of its own.
  const back = !!solid.back, P0 = [(solid.min[0] + solid.max[0]) / 2, 0, back ? solid.min[2] : solid.max[2]];
  const F = makeFrame(`${s.place}:press`, 'local', f.toSys(P0), back ? qmul(f.q, [0, 0, 1, 0]) : f.q);
  const sysOf = (p) => F.toSys(p), round = (x, z) => (back ? [-x, -z] : [x, z]);
  const say = (extra) => JSON.parse(core.act(JSON.stringify({kind: 'labour_press', actor_pos: game.eyeWorld(), place: s.place, spot: s.spot.id, ...extra})));
  const root = new THREE.Group(); root.name = 'hand-press'; root.position.set(...P0); if (back) root.rotation.y = Math.PI;
  const G = view.built[s.place]?.group; (G?.children.find((c) => c.name === 'detail') ?? G ?? view.scene).add(root);
  const shell = M.shell(), gra = M.graphite(), dark = M.dark(), steel = M.steel(), org = M.orange(), br = M.brushed(), yel = M.yellow(), brass = M.brass(), rub = M.rubber();
  const blankMat = new THREE.MeshStandardMaterial({color: 0xaeb7bf, roughness: 0.3, metalness: 0.88});
  const partMat = new THREE.MeshStandardMaterial({color: 0xb9c2ca, roughness: 0.26, metalness: 0.92});
  const X = {st: L.station(s.place, s.spot.id), slide: 0, tilt: 1, guard: 0, ram: 0, off: 0, skew: 0, q: {left: 0, right: 0}, drag: null, push: false, hitT: 9, bins: [0, 0], fly: null, d: 9, sentT: -9, lift: 0};
  X.lastN = X.st.last?.n ?? 0;

  // ---- what stands still
  let b = new Build();
  // Rails of the sliding table, over the bolster and out to the hand.
  for (const x of [-0.27, 0.27]) { b.box(gra, [0.07, 0.05, 1.96], [x, TOP + 0.02, -1.26], [0, 0, 0], 0.012, 2); b.cyl(steel, 0.013, 0.013, 1.92, [x, TOP + 0.052, -1.26], [Math.PI / 2, 0, 0], 12); }
  b.box(gra, [0.7, 0.05, 0.1], [0, TOP - 0.02, -0.33], [0, 0, 0], 0.014, 2);
  for (const x of [-0.3, 0.3]) b.box(gra, [0.06, 0.8, 0.06], [x, TOP - 0.42, -0.33], [0, 0, 0], 0.014, 2);
  // The rest that catches the tipped table.
  b.box(gra, [0.72, 0.05, 0.06], [0, 0.94, 0.2], [TILT, 0, 0], 0.014, 2); b.box(yel, [0.74, 0.03, 0.014], [0, 0.95, 0.238], [TILT, 0, 0], 0.005, 1);
  for (const x of [-0.31, 0.31]) { b.box(gra, [0.05, 0.92, 0.05], [x, 0.47, 0.19], [0, 0, 0], 0.012, 2); b.tube(steel, [[x, 0.62, 0.17], [x, 0.9, -0.06], [x, TOP - 0.02, -0.27]], 0.012, 20); }
  // The guard's columns with their rollers.
  for (const x of [-0.86, 0.86]) { b.box(gra, [0.09, 1.86, 0.09], [x, 1.55, 0.1], [0, 0, 0], 0.016, 2); b.box(steel, [0.02, 1.7, 0.03], [x - Math.sign(x) * 0.05, 1.6, 0.1], [0, 0, 0], 0.005, 1); b.box(shell, [0.13, 0.06, 0.13], [x, 2.5, 0.1], [0, 0, 0], 0.018, 2); b.box(gra, [0.13, 0.04, 0.13], [x, 0.64, 0.1], [0, 0, 0], 0.012, 2); }
  b.box(shell, [1.84, 0.12, 0.11], [0, 2.53, 0.1], [0, 0, 0], 0.024, 3); b.box(org, [0.42, 0.012, 0.112], [-0.6, 2.594, 0.1], [0, 0, 0], 0.004, 1);
  // The bar with the two palm buttons.
  b.box(gra, [1.24, 0.07, 0.12], [0, 1.0, 0.72], [0, 0, 0], 0.02, 3); b.box(shell, [1.28, 0.03, 0.05], [0, 1.02, 0.785], [0, 0, 0], 0.012, 2);
  for (const x of [-0.56, 0.56]) b.box(gra, [0.07, 0.97, 0.07], [x, 0.5, 0.7], [0, 0, 0], 0.016, 2); b.box(gra, [1.2, 0.03, 0.16], [0, 0.02, 0.7], [0, 0, 0], 0.01, 2);
  for (const p of Object.values(BTN)) { b.cyl(shell, 0.078, 0.084, 0.05, [p[0], p[1] - 0.025, p[2]], [0, 0, 0], 36); b.ring(yel, 0.074, 0.007, [p[0], p[1] + 0.002, p[2]], [Math.PI / 2, 0, 0], 36); }
  // The swing arm of the panel.
  b.tube(gra, [[0.86, 1.9, 0.1], [0.98, 1.98, 0.18], [PANEL[0], 1.96, PANEL[2] - 0.05]], 0.022, 24);
  // The rack of blanks.
  for (const x of [-0.17, 0.17]) for (const z of [-0.13, 0.13]) b.box(gra, [0.035, 1.0, 0.035], [RACK[0] + x, 0.5, RACK[2] + z], [0, 0, 0], 0.008, 1);
  for (const y of [0.32, 0.62, 0.92]) { b.box(gra, [0.4, 0.025, 0.31], [RACK[0], y, RACK[2]], [0, 0, 0], 0.008, 2); b.box(org, [0.4, 0.018, 0.01], [RACK[0], y, RACK[2] + 0.156], [0, 0, 0], 0.003, 1); }
  // The chute and the two bins.
  b.box(br, [0.62, 0.012, 0.3], [0.58, 1.18, 0.25], [0.0, 0.0, -0.52], 0.004, 1); for (const z of [0.1, 0.4]) b.box(br, [0.62, 0.05, 0.01], [0.58, 1.2, z], [0, 0, -0.52], 0.003, 1);
  b.box(gra, [0.05, 0.6, 0.05], [0.72, 0.72, 0.24], [0, 0, 0], 0.012, 2);
  for (const [i, m] of [[0, M.shell()], [1, M.orange()]]) {
    const x = BINS[0] + i * 0.44, z = BINS[2];
    b.box(m, [0.4, 0.02, 0.36], [x, 0.36, z], [0, 0, 0], 0.006, 1);
    for (const q of [-1, 1]) { b.box(m, [0.016, 0.26, 0.36], [x + q * 0.195, 0.48, z], [0, 0, q * -0.05], 0.005, 1); b.box(m, [0.4, 0.26, 0.016], [x, 0.48, z + q * 0.175], [q * 0.05, 0, 0], 0.005, 1); }
    for (const p of [-0.16, 0.16]) for (const q of [-0.14, 0.14]) b.box(gra, [0.03, 0.34, 0.03], [x + p, 0.17, z + q], [0, 0, 0], 0.006, 1);
  }
  b.into(root, {name: 'press:still'});
  for (const [i, t] of [[0, 'ГОДНЫЕ'], [1, 'ЛОМ']]) { const p = plate(t, 0.26, 0.07, {fg: i ? '#2a1206' : '#1d2329', size: 0.8, w: 384}); p.position.set(BINS[0] + i * 0.44, 0.49, BINS[2] + 0.194); p.rotation.x = 0.05; root.add(p); }
  const rl = plate('ЗАГОТОВКИ', 0.36, 0.06, {bg: '#e8752a', fg: '#1a0d05', size: 0.72, w: 512}); rl.position.set(RACK[0], 1.0, RACK[2] - 0.13); root.add(rl);

  // ---- the blanks: a plate with a copper strip
  const mkBlank = () => { const n = thingMesh('blank'); n.children[0].castShadow = true; n.children[0].receiveShadow = true; return n; };
  const stock = [];
  for (let i = 0; i < 9; i++) { const n = mkBlank(); n.position.set(RACK[0] + (i % 3 - 1) * 0.004, 0.935 + i * 0.0128, RACK[2] + (i % 2) * 0.004); n.rotation.y = (i % 4 - 1.5) * 0.012; root.add(n); stock.push(n); }
  { const q = new Build(); for (const y of [0.335, 0.635]) for (let i = 0; i < 12; i++) { q.box(blankMat, [0.25, 0.012, 0.165], [RACK[0], y + i * 0.013 + 0.006, RACK[2]], [0, (i % 3 - 1) * 0.02, 0], 0.003, 1); } q.into(root, {name: 'press:stock'}); }

  // ---- the sliding table with the lower die
  const car = new THREE.Group(), table = new THREE.Group(); root.add(car); car.add(table);
  car.position.y = HINGE.y;
  b = new Build(); b.cyl(gra, 0.02, 0.02, 0.62, [0, 0, 0], [0, 0, Math.PI / 2], 20); for (const x of [-0.27, 0.27]) b.box(shell, [0.1, 0.05, 0.16], [x, -0.005, -0.03], [0, 0, 0], 0.012, 2); b.into(car, {name: 'press:car'});
  b = new Build();
  b.box(shell, [0.66, 0.05, 0.56], [0, TOP + 0.085, 0], [0, 0, 0], 0.014, 3);
  b.box(br, [0.46, DIE - 0.02, 0.4], [0, TOP + 0.16, 0], [0, 0, 0], 0.012, 2);
  b.box(steel, [0.34, 0.02, 0.27], [0, TOP + 0.218, 0], [0, 0, 0], 0.005, 2);
  for (const x of [-0.2, 0.2]) for (const z of [-0.165, 0.165]) b.cyl(steel, 0.014, 0.014, 0.09, [x, TOP + 0.25, z], [0, 0, 0], 18);
  b.box(org, [0.08, 0.012, 0.02], [0, TOP + 0.114, 0.283], [0, 0, 0], 0.004, 1);
  b.bolts(steel, [[-0.28, TOP + 0.112, 0.23], [0.28, TOP + 0.112, 0.23], [-0.28, TOP + 0.112, -0.23], [0.28, TOP + 0.112, -0.23]], 0.012, [0, 0, 0]);
  b.into(table, {name: 'press:table'});
  const Y = TOP + 0.229; // the top of the die
  /** A point of the die's face (x, z from its middle, h over it) in the press's frame, the table being out and tipped. */
  const face = (x, z = 0, h = 0) => { const a = HINGE.back + z, u = Y - HINGE.y + h; return [x, HINGE.y + u * Math.cos(TILT) - a * Math.sin(TILT), OUT - HINGE.back + u * Math.sin(TILT) + a * Math.cos(TILT)]; };
  const TQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), TILT), YQ = new THREE.Quaternion(), UP3 = new THREE.Vector3(0, 1, 0);
  /** How a blank lies on it, turned by the skew. */
  const lies = (skew) => L.turn(F).multiply(TQ).multiply(YQ.setFromAxisAngle(UP3, -skew * Math.PI / 180));
  // The laser cross and the frame of the place, on the die.
  const laser = lamp(0xff3b30, 1.8), okL = lamp(0x5fe08a, 1.6);
  const cross = new THREE.Group(); cross.position.y = Y + 0.0145; table.add(cross);
  for (const [w, d] of [[0.33, 0.0022], [0.0022, 0.26]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), laser); m.userData.noCast = true; cross.add(m); }
  const frame = new THREE.Group(); frame.position.y = Y + 0.0012; table.add(frame);
  for (const [w, d, x, z] of [[0.262, 0.003, 0, -0.0855], [0.262, 0.003, 0, 0.0855], [0.003, 0.174, -0.1305, 0], [0.003, 0.174, 0.1305, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), okL); m.position.set(x, 0, z); m.userData.noCast = true; frame.add(m); }
  const blank = mkBlank(); blank.visible = false; table.add(blank);

  // ---- the ram: the place's own, with our upper die on it; ours when it is not there yet
  const own = view.built[s.place]?.look?.parts?.[`ram_${solid.n ?? 1}`] ?? null;
  const ramUp = own ? own.position.y : 2.9;
  const upper = new THREE.Group(); root.add(upper);
  b = new Build();
  b.box(gra, [0.6, 0.12, 0.5], [0, 0.1, 0], [0, 0, 0], 0.016, 2); b.box(br, [0.44, 0.1, 0.38], [0, 0.0, 0], [0, 0, 0], 0.012, 2); b.box(steel, [0.3, 0.03, 0.22], [0, -0.055, 0], [0, 0, 0], 0.008, 2);
  for (const x of [-0.2, 0.2]) for (const z of [-0.165, 0.165]) b.cyl(gra, 0.024, 0.024, 0.06, [x, -0.04, z], [0, 0, 0], 18);
  b.into(upper, {name: 'press:upper'});
  const faceUp = own ? ramUp - 0.35 - 0.16 : 2.35; // the upper die's middle when the ram is up
  const TRAVEL = faceUp - 0.07 - (Y + 0.013);

  // ---- the guard: a clear sheet in a yellow frame
  const guard = new THREE.Group(); root.add(guard);
  b = new Build();
  for (const y of [0, 0.86]) b.box(yel, [1.6, 0.045, 0.035], [0, y, 0], [0, 0, 0], 0.012, 2); for (const x of [-0.78, 0.78]) b.box(yel, [0.045, 0.9, 0.035], [x, 0.43, 0], [0, 0, 0], 0.012, 2);
  b.box(gra, [0.3, 0.03, 0.03], [0, 0.0, 0.06], [0, 0, 0], 0.012, 3); for (const x of [-0.13, 0.13]) b.box(gra, [0.025, 0.03, 0.06], [x, 0.0, 0.035], [0, 0, 0], 0.006, 1);
  b.into(guard, {cast: false, name: 'press:guard'});
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.54, 0.84), new THREE.MeshStandardMaterial({color: 0xbfe6ff, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, depthWrite: false})); glass.position.y = 0.43; glass.userData.noCast = true; glass.renderOrder = 3; guard.add(glass);

  // ---- the buttons, the lamps, the panel at the eyes, the desk with the programs
  const pads = {};
  for (const [k, p] of Object.entries(BTN)) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.034, 36), new THREE.MeshStandardMaterial({color: 0x3fae66, roughness: 0.4, emissive: 0x2fbf62, emissiveIntensity: 0.15}));
    m.position.set(p[0], p[1] + 0.012, p[2]); root.add(m); pads[k] = m;
    const t = plate(k === 'left' ? 'Q' : 'E', 0.05, 0.05, {fg: '#0d2214', size: 0.86, w: 128}); t.rotation.x = -Math.PI / 2; t.position.y = 0.0178; m.add(t);
  }
  const lampM = lamp(0x5fe08a, 1.4); const lm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.018, 0.012), lampM); lm.position.set(0, 2.475, 0.158); lm.userData.noCast = true; root.add(lm);
  // The work lamp under the beam: the die is where the eyes work.
  { const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.012, 0.05), lamp(0xeaf4ff, 1.5)); m.position.set(0, 2.464, 0.1); m.userData.noCast = true; root.add(m); const w = new THREE.PointLight(0xeaf4ff, 2.4, 3.8, 1.8); w.position.set(0, 2.25, 0.5); root.add(w); }
  const panel = new THREE.Group(); panel.position.set(...PANEL); panel.rotation.set(0, -0.62, 0); root.add(panel);
  b = new Build(); b.box(gra, [0.72, 0.5, 0.045], [0, 0, -0.025], [0, 0, 0], 0.018, 3); b.box(shell, [0.75, 0.028, 0.06], [0, 0.257, -0.024], [0, 0, 0], 0.011, 2); b.into(panel, {name: 'press:panel'});
  const screen = new Screen(720, 480, 0.67, 0.4467); screen.mesh.position.z = 0.0005; panel.add(screen.mesh);
  // On the desk: the shift's count and three keys, one a program.
  const deskS = R.places[s.place].solids.find((q) => /press_desk/.test(q.id)) ?? {min: [s.spot.pos[0] - 0.8, 0, s.spot.pos[2] - 0.4], max: [s.spot.pos[0] + 0.8, 1.05, s.spot.pos[2] + 0.3]};
  const desk = new THREE.Group(); { const [dx, dz] = round((deskS.min[0] + deskS.max[0]) / 2 - P0[0], (deskS.min[2] + deskS.max[2]) / 2 - P0[2]); desk.position.set(dx, deskS.max[1], dz); } root.add(desk);
  const keys = [];
  b = new Build();
  b.box(gra, [1.5, 0.06, 0.5], [0, 0.07, 0.03], [0.24, 0, 0], 0.018, 3); b.box(shell, [1.54, 0.03, 0.04], [0, 0.015, 0.275], [0.24, 0, 0], 0.012, 2);
  b.box(gra, [1.0, 0.56, 0.05], [0, 0.5, -0.24], [-0.16, 0, 0], 0.02, 3); b.box(shell, [1.03, 0.03, 0.065], [0, 0.785, -0.286], [-0.16, 0, 0], 0.012, 2); for (const x of [-0.36, 0.36]) b.box(gra, [0.05, 0.3, 0.05], [x, 0.2, -0.2], [-0.16, 0, 0], 0.012, 2);
  const N = def.programs.length, KEY = N > 3 ? 0.36 : 0.45, keyX = (i) => (i - (N - 1) / 2) * KEY;
  for (let i = 0; i < N; i++) b.box(dark, [KEY - 0.05, 0.012, 0.26], [keyX(i), 0.1, 0.035], [0.24, 0, 0], 0.005, 1);
  b.into(desk, {name: 'press:desk'});
  const deskScreen = new Screen(880, 480, 0.94, 0.5127); deskScreen.mesh.position.set(0, 0.503, -0.2125); deskScreen.mesh.rotation.x = -0.16; desk.add(deskScreen.mesh);
  const partGeo = def.programs.map((p) => partGeometry(p.id));
  def.programs.forEach((p, i) => {
    const k = new THREE.Group(); k.position.set(keyX(i), 0.112, 0.035); k.rotation.x = 0.24; desk.add(k);
    const base = new THREE.Mesh(new THREE.BoxGeometry(KEY - 0.08, 0.022, 0.23), new THREE.MeshStandardMaterial({color: 0x39424b, roughness: 0.5, emissive: 0xe8752a, emissiveIntensity: 0})); base.position.y = 0.006; base.castShadow = true; k.add(base);
    const m = new THREE.Mesh(partGeo[i], partMat); m.scale.setScalar(N > 3 ? 0.62 : 0.72); m.position.set(0, 0.018, -0.022); m.castShadow = true; k.add(m);
    const t = plate(p.name, KEY - 0.1, 0.046, {fg: '#eef4f7', size: 0.82, w: 420}); t.rotation.x = -Math.PI / 2; t.position.set(0, 0.0178, 0.087); k.add(t);
    keys.push({k, base, p: [desk.position.x + keyX(i), desk.position.y + 0.13, desk.position.z + 0.035]});
  });

  // ---- the parts: one that slides down the chute, and those that lie in the bins
  const made = [[], []], rnd = rng(77);
  for (let q = 0; q < 2; q++) for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(partGeo[0], partMat); m.visible = false; m.castShadow = true; m.position.set(BINS[0] + q * 0.44 + (rnd() - 0.5) * 0.1, 0.38 + i * 0.022, BINS[2] + (rnd() - 0.5) * 0.1); m.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3); root.add(m); made[q].push(m); }
  const part = new THREE.Mesh(partGeo[0], partMat); part.visible = false; part.castShadow = true; root.add(part);

  // It cannot be walked through.
  R.ground?.addColliders?.((x0, z0, x1, z1, fr) => {
    if (fr !== f) return null;
    const out = [];
    for (const [a, c] of [[[-0.95, 0, 0.02], [0.95, 2.6, 0.2]], [[-0.64, 0, 0.62], [0.64, 1.06, 0.82]], [[RACK[0] - 0.22, 0, RACK[2] - 0.2], [RACK[0] + 0.22, 1.05, RACK[2] + 0.18]], [[BINS[0] - 0.22, 0, BINS[2] - 0.2], [BINS[0] + 0.66, 0.62, BINS[2] + 0.2]]]) {
      const p = round(a[0], a[2]), q = round(c[0], c[2]), min = [P0[0] + Math.min(p[0], q[0]), a[1], P0[2] + Math.min(p[1], q[1])], max = [P0[0] + Math.max(p[0], q[0]), c[1], P0[2] + Math.max(p[1], q[1])];
      if (max[0] > x0 && min[0] < x1 && max[2] > z0 && min[2] < z1) out.push({type: 'box', min, max});
    }
    return out;
  });

  // ---- the hand
  const inHand = () => (L.held()?.kind === 'blank' ? L.held() : null);
  const tableZ = () => lerp(OUT, IN, X.slide);
  const prog = () => def.programs[X.st.program] ?? def.programs[0];
  const straight = () => X.st.blank && Math.abs(X.off) <= prog().off && Math.abs(X.skew) <= prog().skew;
  function cands() {
    const st = X.st, c = [], have = inHand();
    if (!have) c.push({id: 'rack', p: sysOf([RACK[0], 1.0, RACK[2]]), r: 0.2, reach: 2.6, l1: st.blank ? null : 'E — взять заготовку', l2: st.blank ? null : `${L.kg(def.blank_metal + def.blank_cu)} кг: сталь и медь цеха`});
    if (st.state === 0 && !st.guard) {
      if (have && !st.blank) c.push({id: 'die', p: sysOf(face(0, 0, 0.02)), r: 0.2, reach: 2.6, l1: 'E — положить на штамп', l2: 'ляжет туда, куда смотрите'});
      if (st.blank) c.push({id: 'blank', p: sysOf(face(X.off / 1000, 0, 0.02)), r: 0.17, reach: 2.6, l1: 'Держать E и вести — сдвиг · колесо — поворот', l2: straight() ? 'ровно: опускайте щиток · G — снять' : `по лазеру: до ${prog().off} мм и ${String(prog().skew).replace('.', ',')}° · G — снять`});
    }
    if (st.state === 0 && st.blank) c.push({id: 'guard', p: sysOf([0, lerp(2.0, 1.34, X.guard), 0.16]), r: 0.13, reach: 2.7, bias: -0.05, l1: st.guard ? 'E — поднять щиток' : 'E — опустить щиток', l2: st.guard ? null : 'стол уйдёт под молот'});
    if (st.guard || st.blank) for (const k of ['left', 'right']) c.push({id: k, p: sysOf(BTN[k]), r: 0.12, reach: 2.6, l1: !st.guard ? 'Сначала щиток' : 'Держать Q и E — обе руки', l2: !st.guard ? null : 'отпустите одну — молот уйдёт вверх'});
    keys.forEach((k, i) => c.push({id: 'prog', i, p: sysOf(k.p), r: 0.14, reach: 2.6, l1: `E — штамп: ${def.programs[i].name.toLowerCase()}`, l2: `${def.programs[i].tons} т · сдвиг до ${def.programs[i].off} мм`}));
    return c;
  }
  const pick = () => (X.d < 3.6 ? R.gaze(cands()) : null);
  /** Where on the plane of the die the eyes look, metres from the die's middle. */
  function aim() {
    const {eye, dir} = R.eyeDir(), c = sysOf(face(0)), up = F.dirToSys([0, Math.cos(TILT), Math.sin(TILT)]), rt = F.dirToSys([1, 0, 0]);
    const nd = up[0] * dir[0] + up[1] * dir[1] + up[2] * dir[2];
    if (nd > -0.05) return 0;
    const t = ((c[0] - eye[0]) * up[0] + (c[1] - eye[1]) * up[1] + (c[2] - eye[2]) * up[2]) / nd;
    return (eye[0] + dir[0] * t - c[0]) * rt[0] + (eye[1] + dir[1] * t - c[1]) * rt[1] + (eye[2] + dir[2] * t - c[2]) * rt[2];
  }
  const move = (force) => { if (!force && g.t - X.sentT < 0.1) { X.dirty = true; return; } X.dirty = false; X.sentT = g.t; say({do: 'move', off: X.off, skew: X.skew}); };
  const at = {place: s.place, spot: s.spot.id};
  /** Both palms may press: the guard is down on a blank, the body stands before the bar. */
  const ready = () => X.st.guard && X.d < 2.6 && (X.st.blank || X.st.state !== 0);
  function press(code) {
    if (X.d > 3.8) return false;
    if ((code === 'KeyQ' || code === 'KeyE') && ready()) {
      const c = pick();
      if (!(c?.id === 'guard' && code === 'KeyE' && !g.keys.has('KeyQ'))) { X.q[code === 'KeyQ' ? 'left' : 'right'] = 1; R.sfx('lbClick', {gain: 0.5, f: 160, at: sysOf(BTN[code === 'KeyQ' ? 'left' : 'right'])}); R.hands?.play?.('press', {target: () => sysOf(BTN[code === 'KeyQ' ? 'left' : 'right']), s: 1}); return true; }
    }
    if (code !== 'KeyE' && code !== 'Mouse0' && code !== 'KeyG') return false;
    const c = pick();
    if (!c) return false;
    if (code === 'KeyG') {
      if (c.id !== 'blank' || L.held()) return false;
      return L.fetch({kind: 'blank'}, f, () => ({p: sysOf(face(X.off / 1000)), q: lies(X.skew)}), () => { const r = L.act('labour_press', {...at, do: 'lift'}, c.p, 2.6); if (r.ok) R.sfx('lbThud', {gain: 0.35, k: 0.5, steel: true, at: c.p}); });
    }
    if (c.id === 'blank') { X.drag = {code, off: X.off - aim() * 1000}; return true; }
    if (code === 'Mouse0') return false;
    if (c.id === 'rack') {
      if (X.st.blank) return true;
      const top = [RACK[0], 0.935 + 8 * 0.0128, RACK[2]];
      return L.fetch({kind: 'blank'}, f, () => ({p: sysOf(top), q: L.turn(F)}), () => { const r = L.act('labour_press', {...at, do: 'take'}, c.p, 2.6); if (r.ok) { R.sfx('lbThud', {gain: 0.4, k: 0.5, steel: true, at: c.p}); X.lift = 1; } });
    }
    if (c.id === 'die') {
      // It lies where the eyes led the hands, a little turned: hands are not a ruler.
      const off = clamp(aim() * 1000 + (Math.random() - 0.5) * 14, -45, 45), skew = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 6);
      return L.place(inHand(), f, () => ({p: sysOf(face(off / 1000)), q: lies(skew)}), () => {
        const r = L.act('labour_press', {...at, do: 'set', off, skew}, c.p, 2.6);
        if (r.ok) { X.off = r.off; X.skew = r.skew; R.sfx('lbThud', {gain: 0.55, k: 0.7, steel: true, at: c.p}); }
      });
    }
    if (c.id === 'guard') { const r = L.act('labour_press', {...at, do: 'guard', on: !X.st.guard}, c.p, 2.7); if (r.ok) R.sfx('lbClick', {gain: 0.8, f: 130, at: c.p}); return true; }
    if (c.id === 'prog') { if (c.i !== X.st.program) { const r = L.act('labour_press', {...at, do: 'program', n: c.i}, c.p, 2.6); if (r.ok) { R.sfx('lbClick', {gain: 0.6, f: 260, at: c.p}); R.toast(`Штамп: ${def.programs[c.i].name}`, `${def.programs[c.i].tons} т, точнее на ${def.programs[c.i].off} мм`); } } R.hands?.play?.('press', {target: c.p}); return true; }
    return true;
  }
  function release(code) { if (code === 'KeyQ') X.q.left = 0; if (code === 'KeyE') X.q.right = 0; if (X.drag?.code === code) { X.drag = null; move(true); } }
  function wheel(d) {
    if (X.d > 3.4 || !X.st.blank || X.st.guard || X.st.state !== 0) return false;
    const c = pick();
    if (!X.drag && c?.id !== 'blank') return false;
    X.skew = clamp(X.skew + Math.sign(d) * 0.5, -30, 30); X.skew = Math.round(X.skew * 2) / 2; R.sfx('tick', {gain: 0.3, f: 700}); move(true);
    return true;
  }

  function paint() {
    const st = X.st, p = prog(), bl = !!st.blank, ok = straight();
    screen.draw([st.state, st.guard, bl, Math.round(X.off), Math.round(X.skew * 2), st.program, st.made, st.bad, X.q.left, X.q.right, X.hitT < 3, Math.round(X.ram * 10), !!inHand()].join('|'), g.t, (ui) => {
      const {COL, ctx} = ui;
      ui.rect(0, 0, 720, 66, '#0c1c24'); ui.text(p.name.toUpperCase(), 22, 47, 40, COL.text, {weight: 800, max: 420}); ui.text(`${p.tons} т`, 698, 47, 40, COL.amber, {align: 'right', weight: 800});
      const last = st.last;
      if (X.hitT < 3 && last?.n) {
        ui.text(last.hung != null ? 'НА ЦЕПИ' : last.ok ? 'ГОДНАЯ' : 'БРАК', 360, 240, 112, last.hung != null ? COL.text : last.ok ? COL.green : COL.red, {align: 'center', weight: 800});
        ui.text(last.hung != null ? 'решит стенд' : last.ok ? `+${last.pay} кр` : `сдвиг ${Math.abs(last.off).toFixed(0)} мм, поворот ${Math.abs(last.skew).toFixed(1).replace('.', ',')}°`, 360, 316, 48, COL.text, {align: 'center', weight: 700, max: 680});
      } else {
        // The die from above: the cross, the blank as it lies.
        const cx = 210, cy = 236, k = 900;
        ui.rect(22, 84, 376, 300, '#0a1a22', 10);
        ui.frame(cx - 0.13 * k, cy - 0.087 * k, 0.26 * k, 0.174 * k, COL.green, 3);
        if (bl) { ctx.save(); ctx.translate(cx + X.off / 1000 * k, cy); ctx.rotate(-X.skew * Math.PI / 180); ui.rect(-0.125 * k, -0.0825 * k, 0.25 * k, 0.165 * k, ok ? '#5c7f6a' : '#7b8790', 5); ui.rect(-0.125 * k, 0.038 * k, 0.25 * k, 0.024 * k, '#b8703f'); ui.rect(-2, -0.0825 * k, 4, 0.165 * k, '#0d1114'); ctx.restore(); }
        ui.line([[cx, 92], [cx, 376]], COL.red, 3); ui.line([[34, cy], [386, cy]], COL.red, 3);
        const row = (y, n, v, good, lim) => { ui.text(n, 420, y, 36, COL.dim, {weight: 700}); ui.text(bl ? v : '—', 698, y + 54, 58, !bl ? COL.faint : good ? COL.green : COL.amber, {align: 'right', weight: 800}); ui.text(lim, 420, y + 52, 32, COL.dim); };
        row(118, 'СДВИГ', `${Math.abs(X.off).toFixed(0)} мм`, Math.abs(X.off) <= p.off, `до ${p.off}`); row(218, 'ПОВОРОТ', `${Math.abs(X.skew).toFixed(1).replace('.', ',')}°`, Math.abs(X.skew) <= p.skew, `до ${String(p.skew).replace('.', ',')}`);
        ui.text(`годных ${st.made}`, 420, 340, 36, COL.green, {weight: 700}); ui.text(`брак ${st.bad}`, 420, 380, 36, st.bad ? COL.red : COL.faint, {weight: 700});
      }
      const w = st.state !== 0 ? ['МОЛОТ ИДЁТ', COL.red] : X.hitT < 3 ? ['СЛЕДУЮЩАЯ ЗАГОТОВКА', COL.cyan] : !bl ? [inHand() ? 'КЛАДИТЕ НА ШТАМП' : 'ЗАГОТОВКА НА СТОЙКЕ СЛЕВА', COL.cyan] : !st.guard ? (ok ? ['РОВНО: ОПУСТИТЕ ЩИТОК', COL.green] : ['ВЫРОВНЯЙТЕ ПО ЛАЗЕРУ', COL.amber]) : ['ОБЕ КНОПКИ: Q И E', COL.green];
      ui.rect(0, 402, 720, 78, '#0c1c24'); ui.text(w[0], 360, 454, w[0].length > 23 ? 38 : 44, w[1], {align: 'center', weight: 800, max: 700});
    });
    const job = R.st.labour?.jobs?.find((j) => j.id === 'works_parts');
    deskScreen.draw([st.program, st.made, st.bad, job?.have, job?.status].join('|'), g.t, (ui) => {
      const {COL} = ui;
      ui.rect(0, 0, 880, 70, '#0c1c24'); ui.text('ПРЕСС 1 · РУЧНОЙ ХОД', 24, 50, 42, COL.text, {weight: 800});
      ui.text('Штамп', 24, 130, 38, COL.dim); ui.text(p.name, 24, 190, 60, COL.amber, {weight: 800, max: 460}); ui.text(`${p.tons} т · сдвиг до ${p.off} мм · поворот до ${String(p.skew).replace('.', ',')}°`, 24, 242, 36, COL.text, {max: 830});
      ui.text('Годных', 560, 130, 38, COL.dim); ui.text(String(st.made), 560, 190, 60, COL.green, {weight: 800}); ui.text('Брак', 740, 130, 38, COL.dim); ui.text(String(st.bad), 740, 190, 60, st.bad ? COL.red : COL.faint, {weight: 800});
      ui.rect(24, 270, 832, 3, COL.line);
      if (job?.status === 'active') { ui.text(`Норма: ${job.have} из ${job.need}`, 24, 330, 44, COL.cyan, {weight: 800}); ui.bar(24, 350, 832, 26, job.have / job.need, COL.cyan); ui.text(`в конце +${job.pay} кр и доверие «Перевала»`, 24, 424, 36, COL.dim, {max: 830}); } else { ui.text(`За годную ${def.pay} кр. Норма на шесть деталей — на доске нарядов.`, 24, 330, 38, COL.text, {max: 840}); ui.text('Кривая заготовка уйдёт в лом', 24, 384, 38, COL.dim); }
      ui.text('Клавиши ниже: какой штамп стоит', 24, 456, 34, COL.faint);
    });
  }

  function step(dt) {
    X.d = dist(sysOf([0, 1.2, 0.5]), game.eyeWorld()); root.visible = X.d < 150;
    const st = L.station(s.place, s.spot.id); if (st) X.st = st;
    if (X.d > 60) return;
    if (X.drag) {
      if (!g.keys.has(X.drag.code) || !X.st.blank || X.st.guard) { X.drag = null; move(true); } else { X.off = clamp(X.drag.off + aim() * 1000, -45, 45); move(false); }
    } else if (X.dirty) move(true); else if (X.st.blank && g.t - X.sentT > 0.5) { X.off = X.st.blank.off; X.skew = X.st.blank.skew; }
    if (!X.st.blank) { X.drag = null; }
    // Both palms: the core hears of them twelve times a second.
    const l = X.q.left && g.keys.has('KeyQ'), r = X.q.right && g.keys.has('KeyE');
    if (!g.keys.has('KeyQ')) X.q.left = 0; if (!g.keys.has('KeyE')) X.q.right = 0;
    if ((l || r || X.pushing) && g.t - (X.pushT ?? -9) > 0.08) {
      X.pushT = g.t; X.pushing = !!(l || r);
      const a = say({do: 'push', left: !!l, right: !!r});
      if (a.ok) { X.ramC = a.ram; X.phase = a.phase; } else if (l && r) { R.toast(a.reason); X.q.left = X.q.right = 0; }
    }
    if (!X.pushing) { X.phase = X.st.state; X.ramC = X.st.ram; }
    // The ram between two reports runs by the clock of the program.
    const was = X.ram;
    if (X.phase === 1) X.ram = Math.min(1, Math.max(X.ram, (X.ramC ?? 0) - 0.08) + dt / prog().down_s);
    else X.ram = Math.max(0, X.ram - dt / def.up_s);
    if (X.phase === 1 && was < 0.02 && X.ram >= 0.02) R.sfx('lbClick', {gain: 0.6, f: 90, at: sysOf([0, 2.4, -1.9])});
    const n = X.st.last?.n ?? 0;
    X.hitT += dt;
    if (n > X.lastN) { X.lastN = n; hit(X.st.last); }
    if (X.d < 14) paint();
  }
  function hit(last) {
    X.ram = 1; X.hitT = 0;
    const p = sysOf([0, Y, IN]);
    R.sfx('lbStrike', {gain: 0.95, at: p});
    R.dust?.emit({kind: 'spark', p, v: F.dirToSys([0, 0.5, 0.6]), n: 26, spread: 1.3, size: 0.012, life: 0.7, jitter: 0.12});
    for (const x of [-1.2, 1.2]) R.dust?.emit({kind: 'steam', p: sysOf([x, 2.32, -0.9]), v: F.dirToSys([x * 0.5, 0.2, 0.3]), n: 4, spread: 0.22, size: 0.08, life: 0.8});
    const geo = partGeo[Math.max(0, def.programs.findIndex((q) => q.name === last.name))];
    X.fly = {t: 0, ok: last.ok, geo, skew: last.skew};
    part.geometry = geo; part.visible = true; blank.visible = false;
    R.toast(last.hung != null ? 'Ступица повешена на цепь' : last.ok ? `${last.name}: годная · ${last.pay} кр` : `Брак: ${Math.abs(last.off) > prog().off ? 'сдвиг' : 'поворот'}`, last.hung != null ? 'крюк с жёлтой биркой: что вышло, скажет стенд' : last.ok ? null : 'металл ушёл в лом', last.hung != null ? 4 : 2.2);
  }
  function animate(dt) {
    if (!root.visible || X.d > 60) return;
    const st = X.st, down = X.ram < 1 ? X.ram ** 2.2 : 1;
    // It rises level, rolls under the ram, and only then the guard is down before it; back in the other order.
    const inside = st.guard || X.ram > 0.05 || (X.fly && X.fly.t < 0.25);
    X.tilt = near(X.tilt, inside || X.slide > 0.02 ? 0 : 1, dt, inside ? 16 : 9);
    X.slide = near(X.slide, inside && X.tilt < 0.2 ? 1 : 0, dt, 5.5); if (!inside && X.slide < 0.015) X.slide = 0;
    X.guard = near(X.guard, st.guard && X.slide > 0.2 ? 1 : 0, dt, 9); guard.position.set(0, lerp(2.0, 1.34, X.guard), 0.1);
    car.position.z = tableZ() - HINGE.back; table.rotation.x = TILT * X.tilt;
    const s1 = Math.sin(table.rotation.x), c1 = Math.cos(table.rotation.x); table.position.set(0, -HINGE.y * c1 - HINGE.back * s1, HINGE.back * c1 - HINGE.y * s1);
    const y = faceUp - TRAVEL * down;
    upper.position.set(0, y, IN);
    if (own) own.position.y = ramUp - TRAVEL * down;
    if (!X.fly || X.fly.t > 0.4) blank.visible = !!st.blank;
    if (st.blank) { blank.position.set(X.off / 1000, Y, 0); blank.rotation.y = -X.skew * Math.PI / 180; }
    cross.position.y = Y + (st.blank ? 0.0142 : 0.0016);
    const ok = straight(); okL.set(!st.blank ? 0x4fd6ff : ok ? 0x5fe08a : 0xffb53d, 1.4 + (ok ? 0.5 * Math.sin(g.t * 8) : 0));
    lampM.set(st.state !== 0 ? 0xff4a3a : st.guard ? 0xffb53d : 0x5fe08a, 1.3);
    for (const k of ['left', 'right']) { pads[k].position.y = BTN[k][1] + (X.q[k] ? 0.0 : 0.012); pads[k].material.emissiveIntensity = X.q[k] ? 1.2 : ready() ? 0.45 + 0.3 * Math.sin(g.t * 6) : 0.1; }
    keys.forEach((k, i) => { k.base.material.emissiveIntensity = i === st.program ? 0.55 : 0; k.k.position.y = 0.112 - (i === st.program ? 0.006 : 0); });
    // The part rides out with the table, then slides down the chute.
    if (X.fly) {
      const q = X.fly; q.t += dt;
      const a0 = table.rotation.x, u0 = Y + 0.002 - HINGE.y, y0 = HINGE.y + u0 * Math.cos(a0) - HINGE.back * Math.sin(a0), z0 = car.position.z + u0 * Math.sin(a0) + HINGE.back * Math.cos(a0);
      if (q.t < 0.85) { part.position.set(0, y0, z0); part.rotation.set(a0, 0, 0); }
      else {
        const k = (q.t - 0.85), a = clamp(k / 0.35, 0, 1), c = clamp((k - 0.35) / 0.5, 0, 1), e = clamp((k - 0.85) / 0.6, 0, 1), bx = BINS[0] + (q.ok ? 0 : 0.44);
        part.position.set(lerp(lerp(0, 0.34, a), 0.84, c * c) + (bx - 0.84) * e, lerp(lerp(y0, 1.37, a), 1.05, c * c) - (1.05 - 0.45) * e * e, lerp(lerp(z0, 0.25, a), 0.25, c) + (BINS[2] - 0.25) * e);
        part.rotation.set(0.3 * e, q.skew * 0.02 + k * 1.2, -0.52 * c * (1 - e));
        if (e >= 1) { const i = q.ok ? 0 : 1, list = made[i], m = list[X.bins[i] % list.length]; m.geometry = q.geo; m.visible = true; X.bins[i]++; part.visible = false; part.rotation.set(0, 0, 0); X.fly = null; R.sfx('lbThud', {gain: 0.4, k: 0.6, steel: true, at: sysOf([bx, 0.45, BINS[2]])}); }
      }
    }
    stock[8].visible = !(inHand() && X.lift > 0); X.lift = Math.max(0, X.lift - dt * 0.4);
  }
  return {
    X, press, release, wheel, step, animate, sysOf, cands,
    prompt() { const c = pick(); if (ready() && (X.q.left || X.q.right)) return X.q.left && X.q.right ? ['Держите обе кнопки', 'отпустите — молот уйдёт вверх'] : [X.q.left ? 'Держите ещё E' : 'Держите ещё Q', 'молот ждёт обе руки']; if (X.drag) return [straight() ? 'Ровно: отпускайте' : 'Ведите по лазеру', `сдвиг ${Math.abs(X.off).toFixed(0)} мм · поворот ${Math.abs(X.skew).toFixed(1).replace('.', ',')}°, колесо`]; return c?.l1 ? [c.l1, c.l2] : null; },
    voices(T, ear) { if (X.d < 40 && X.phase === 1 && X.ram > 0.02 && X.ram < 1) T.lbRam = {gain: 0.5 / (1 + (X.d / 5) ** 2), pos: ear.toEar(sysOf([0, 2.3, IN])), f: 60 + 40 * X.ram}; },
    points: {RACK, BTN, OUT, Y}, face, point: (id, i = null) => cands().find((c) => c.id === id && (i === null || c.i === i))?.p ?? null,
  };
}
