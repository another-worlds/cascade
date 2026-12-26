// The crucible beside a furnace: one's own melt by hand. The tray on the desk
// takes four chunks; the button drops them into the pot; two levers lead the
// heat and the blow, the screen draws the temperature as it goes and the band
// it must stay in; then the pour lever tilts the pot, the stream falls in the
// moon's slow arc into two moulds, and the ingots cool from white to grey.
// The core counts every gram (region/labour/melt.rs); this file draws it and
// tells the core where the hands hold the levers.
import * as THREE from 'three';
import {add, dist, clamp} from '../../game/math.mjs';
import {glowSprite} from '../../outpost.mjs';
import {Build, M, lamp, Screen, plate, ORES, chunkMesh, oreGeometry, hotColor, hotMetal, noise2} from './kit.mjs';

/** Where the parts of the station stand, from the machine's spot (x right, z to the hand), metres. */
const DECK = [0, 1.13, 0.02], TILT = 0.3;
const POT = [2.0, 1.3, -0.35], LIP = [-0.3, 0.235];
const POUR_X = 1.47, STEP = 0.27, MOULD_Y = 0.665;
const LEVER = [2.52, 1.0, 0.16];
/** The pot inside: radius, bottom, mouth. */
const RI = 0.17, YB = -0.13, YT = 0.235;
/** The pot leans this far at a full pull, radians. */
const LEAN = 1.12;
const TRAY = [-0.68, 0.075, 0.0];
/** The faders on the deck: x, the ends of the slot along the deck. */
const FADERS = {heat: {x: 0.2, name: 'ЖАР'}, blow: {x: 0.56, name: 'ПРОДУВ'}};
const Z0 = 0.17, Z1 = -0.17;
/** A full mould is this high, and its line. */
const FULL_H = 0.062;

const lerp = (a, b, k) => a + (b - a) * k;
const near = (a, b, dt, k) => a + (b - a) * Math.min(1, dt * k);

function ingotGeometry(w = 0.112, l = 0.25, h = FULL_H) {
  // A bar with sloped sides and a broken upper edge; its underside at y = 0.
  const s = 0.86, e = 0.006;
  const ring = (y, k, c) => [[-w / 2 * k + c, y, -l / 2 * k], [w / 2 * k - c, y, -l / 2 * k], [w / 2 * k, y, -l / 2 * k + c], [w / 2 * k, y, l / 2 * k - c], [w / 2 * k - c, y, l / 2 * k], [-w / 2 * k + c, y, l / 2 * k], [-w / 2 * k, y, l / 2 * k - c], [-w / 2 * k, y, -l / 2 * k + c]];
  const R = [ring(0, s, 0.012), ring(h - e, 1, 0.012), ring(h, 0.975, 0.014)];
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { const n = (j + 1) % 8, a = R[i][j], b = R[i][n], c = R[i + 1][n], d = R[i + 1][j]; tri(a, d, c); tri(a, c, b); }
  for (let j = 1; j < 7; j++) { tri(R[2][0], R[2][j + 1], R[2][j]); tri(R[0][0], R[0][j], R[0][j + 1]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The still parts, made once for every station. */
function statics() {
  const desk = new THREE.Group(), stand = new THREE.Group(), pot = new THREE.Group(), cart = new THREE.Group(), lever = new THREE.Group();
  const shell = M.shell(), gra = M.graphite(), dark = M.dark(), steel = M.steel(), org = M.orange(), rub = M.rubber(), br = M.brushed(), yel = M.yellow(), brass = M.brass();

  // ---- the console on the desk (its own frame: x right, y out of the deck, z down the slope)
  let b = new Build();
  b.box(gra, [1.92, 0.07, 0.6], [0, -0.035, 0], [0, 0, 0], 0.02, 3);
  b.box(shell, [1.96, 0.03, 0.05], [0, -0.012, 0.3], [0, 0, 0], 0.012, 3);
  b.box(shell, [0.03, 0.09, 0.62], [-0.965, -0.03, 0], [0, 0, 0], 0.012, 2); b.box(shell, [0.03, 0.09, 0.62], [0.965, -0.03, 0], [0, 0, 0], 0.012, 2);
  b.box(org, [1.9, 0.006, 0.01], [0, 0.002, 0.268], [0, 0, 0], 0.002, 1);
  // The tray: a rim, a rubber floor with four beds.
  b.box(steel, [0.54, 0.03, 0.02], [TRAY[0], 0.012, 0.25], [0, 0, 0], 0.006, 2); b.box(steel, [0.54, 0.03, 0.02], [TRAY[0], 0.012, -0.25], [0, 0, 0], 0.006, 2);
  b.box(steel, [0.02, 0.03, 0.5], [TRAY[0] - 0.26, 0.012, 0], [0, 0, 0], 0.006, 2); b.box(steel, [0.02, 0.03, 0.5], [TRAY[0] + 0.26, 0.012, 0], [0, 0, 0], 0.006, 2);
  b.box(rub, [0.5, 0.008, 0.48], [TRAY[0], 0.003, 0], [0, 0, 0], 0.003, 1);
  for (const x of [-0.125, 0.125]) for (const z of [-0.115, 0.115]) b.ring(dark, 0.075, 0.006, [TRAY[0] + x, 0.009, z], [Math.PI / 2, 0, 0], 28);
  // The slots of the two levers with their marks.
  for (const f of Object.values(FADERS)) {
    b.box(dark, [0.2, 0.012, 0.46], [f.x, 0.001, 0], [0, 0, 0], 0.005, 2);
    b.box(rub, [0.022, 0.014, 0.4], [f.x, 0.004, 0], [0, 0, 0], 0.004, 1);
    for (let i = 0; i <= 10; i++) b.box(i % 5 ? br : shell, [i % 5 ? 0.022 : 0.036, 0.003, 0.004], [f.x + 0.05, 0.0085, lerp(Z0, Z1, i / 10)], [0, 0, 0], 0.001, 1);
  }
  // The start button's seat.
  b.cyl(steel, 0.072, 0.076, 0.016, [-0.2, 0.008, 0.09], [0, 0, 0], 36); b.ring(yel, 0.062, 0.006, [-0.2, 0.017, 0.09], [Math.PI / 2, 0, 0], 36);
  b.bolts(steel, [[-0.93, 0.002, 0.24], [0.93, 0.002, 0.24], [-0.93, 0.002, -0.27], [0.93, 0.002, -0.27], [-0.36, 0.002, -0.27], [0.85, 0.002, 0.24]], 0.007, [0, 0, 0]);
  b.box(br, [0.17, 0.01, 0.3], [0.83, 0.002, -0.04], [0, 0, 0], 0.004, 1);
  for (let i = 0; i < 5; i++) b.box(dark, [0.12, 0.004, 0.012], [0.83, 0.008, -0.13 + i * 0.035], [0, 0, 0], 0.001, 1);
  b.into(desk, {name: 'melt:deck'});
  const label = (t, x, z, w = 0.17, h = 0.044, o = {}) => { const p = plate(t, w, h, {fg: '#e9f1f5', size: 0.8, w: 384, ...o}); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.0095, z); desk.add(p); return p; };
  label('ЖАР', FADERS.heat.x, -0.215); label('ПРОДУВ', FADERS.blow.x, -0.215); label('ПУСК', -0.2, -0.03, 0.15, 0.044); label('ЛОТОК РУДЫ', TRAY[0], 0.272, 0.26, 0.03);

  // ---- the stand of the screen, the pot's column, the rails, the lever's post
  b = new Build();
  for (const x of [-0.75, 0.2]) b.box(gra, [0.05, 0.5, 0.05], [x, 1.32, -0.3], [-0.16, 0, 0], 0.012, 2);
  b.box(gra, [1.24, 0.7, 0.05], [-0.28, 1.63, -0.315], [-0.16, 0, 0], 0.02, 3);
  b.box(shell, [1.28, 0.035, 0.07], [-0.28, 1.985, -0.37], [-0.16, 0, 0], 0.014, 3);
  b.box(org, [0.24, 0.008, 0.072], [0.18, 2.003, -0.374], [-0.16, 0, 0], 0.003, 1);
  // The base: a plate with a yellow edge.
  b.box(gra, [1.9, 0.09, 1.25], [1.98, 0.045, -0.42], [0, 0, 0], 0.025, 3);
  b.box(yel, [1.92, 0.022, 1.27], [1.98, 0.094, -0.42], [0, 0, 0], 0.008, 2);
  b.box(M.dark(), [1.84, 0.02, 1.19], [1.98, 0.1, -0.42], [0, 0, 0], 0.006, 1);
  // The column with its gearbox and ribs.
  b.box(shell, [0.46, 1.5, 0.3], [POT[0], 0.85, -0.96], [0, 0, 0], 0.03, 3);
  b.box(gra, [0.5, 0.1, 0.34], [POT[0], 0.16, -0.96], [0, 0, 0], 0.02, 2);
  b.box(gra, [0.3, 0.5, 0.02], [POT[0], 0.62, -0.805], [0, 0, 0], 0.012, 2);
  for (let i = 0; i < 6; i++) b.box(dark, [0.22, 0.012, 0.014], [POT[0], 0.45 + i * 0.05, -0.795], [0, 0, 0], 0.003, 1);
  b.cyl(gra, 0.2, 0.2, 0.12, [POT[0], POT[1], -0.77], [Math.PI / 2, 0, 0], 40); b.cyl(steel, 0.15, 0.17, 0.05, [POT[0], POT[1], -0.695], [Math.PI / 2, 0, 0], 40);
  b.bolts(steel, Array.from({length: 8}, (_, i) => [POT[0] + Math.cos(i * Math.PI / 4) * 0.178, POT[1] + Math.sin(i * Math.PI / 4) * 0.178, -0.706]), 0.011);
  b.box(org, [0.47, 0.03, 0.31], [POT[0], 1.5, -0.96], [0, 0, 0], 0.01, 1);
  // Hoses of the coil's water and the blow's air.
  b.tube(rub, [[POT[0] + 0.16, 0.95, -0.8], [POT[0] + 0.33, 0.9, -0.66], [POT[0] + 0.36, 1.08, -0.5], [POT[0] + 0.3, 1.2, -0.36]], 0.017, 40);
  b.tube(M.orange(), [[POT[0] - 0.14, 0.92, -0.8], [POT[0] - 0.3, 0.82, -0.72], [POT[0] - 0.36, 1.0, -0.62], [POT[0] - 0.26, 1.18, -0.5]], 0.013, 40);
  b.tube(rub, [[POT[0] + 0.2, 0.3, -0.96], [POT[0] + 0.5, 0.16, -0.95], [POT[0] + 0.78, 0.13, -0.9], [POT[0] + 0.86, 0.12, -0.6], [LEVER[0], 0.13, 0.0]], 0.016, 60);
  // The rails for the moulds, on four legs with a cross brace.
  for (const z of [-0.5, -0.2]) { b.cyl(steel, 0.014, 0.014, 1.02, [1.55, 0.56, z], [0, 0, Math.PI / 2], 14); for (const x of [1.1, 2.0]) b.box(gra, [0.05, 0.46, 0.05], [x, 0.33, z], [0, 0, 0], 0.012, 2); }
  for (const x of [1.1, 2.0]) b.box(gra, [0.045, 0.04, 0.34], [x, 0.22, -0.35], [0, 0, 0], 0.012, 2);
  // The pour lever's post.
  b.box(gra, [0.2, 0.04, 0.24], [LEVER[0], 0.12, LEVER[2]], [0, 0, 0], 0.012, 2);
  b.box(shell, [0.12, 0.86, 0.13], [LEVER[0], 0.55, LEVER[2]], [0, 0, 0], 0.02, 3);
  b.box(gra, [0.15, 0.16, 0.16], [LEVER[0], LEVER[1], LEVER[2]], [0, 0, 0], 0.03, 3);
  b.cyl(steel, 0.045, 0.045, 0.19, [LEVER[0], LEVER[1], LEVER[2]], [0, 0, Math.PI / 2], 28);
  b.into(stand, {name: 'melt:stand'});
  const pl = plate('ЛИТЬ', 0.105, 0.045, {fg: '#1d2329', size: 0.8, w: 256}); pl.position.set(LEVER[0], 0.82, LEVER[2] + 0.067); stand.add(pl);
  const hint = plate('держать', 0.1, 0.03, {fg: '#3c464e', size: 0.8, w: 256}); hint.position.set(LEVER[0], 0.775, LEVER[2] + 0.067); stand.add(hint);

  // ---- the pot: a turned shell with a thick lining, a coil, a ring that holds it, a spout to the left
  b = new Build();
  const V = (x, y) => new THREE.Vector2(x, y);
  b.add(shell, new THREE.LatheGeometry([V(0.001, -0.25), V(0.15, -0.25), V(0.2, -0.235), V(0.235, -0.19), V(0.262, -0.1), V(0.268, 0.0), V(0.268, 0.16), V(0.258, 0.19)], 56));
  b.add(gra, new THREE.LatheGeometry([V(0.262, 0.165), V(0.285, 0.175), V(0.288, 0.215), V(0.276, 0.236), V(0.236, 0.24)], 56));
  for (let i = 0; i < 5; i++) b.ring(brass, 0.273, 0.0115, [0, -0.09 + i * 0.047, 0], [Math.PI / 2, 0, 0], 56);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; b.box(gra, [0.026, 0.25, 0.016], [Math.cos(a) * 0.287, 0.0, Math.sin(a) * 0.287], [0, -a + Math.PI / 2, 0], 0.005, 2); }
  // The holding ring's arm to the axle, behind.
  b.box(gra, [0.16, 0.12, 0.12], [0, 0.0, -0.31], [0, 0, 0], 0.03, 3); b.cyl(steel, 0.06, 0.06, 0.1, [0, 0, -0.37], [Math.PI / 2, 0, 0], 28);
  b.into(pot, {name: 'melt:pot'});

  // ---- the carriage: a table on wheels, two moulds
  b = new Build();
  b.box(gra, [0.6, 0.03, 0.34], [STEP / 2, 0.61, 0], [0, 0, 0], 0.01, 2);
  for (const x of [-0.12, STEP + 0.12]) for (const z of [-0.15, 0.15]) b.cyl(steel, 0.024, 0.024, 0.03, [x, 0.59, z], [Math.PI / 2, 0, 0], 20);
  for (let i = 0; i < 2; i++) {
    const x = i * STEP;
    b.box(br, [0.165, 0.02, 0.3], [x, 0.642, 0], [0, 0, 0], 0.006, 2);
    for (const s of [-1, 1]) { b.box(br, [0.026, 0.085, 0.3], [x + s * 0.07, 0.69, 0], [0, 0, s * -0.12], 0.007, 2); b.box(br, [0.16, 0.085, 0.024], [x, 0.69, s * 0.14], [s * 0.1, 0, 0], 0.007, 2); }
    b.box(yel, [0.012, 0.004, 0.2], [x + 0.052, MOULD_Y + FULL_H, 0], [0, 0, 0], 0.001, 1); b.box(yel, [0.012, 0.004, 0.2], [x - 0.052, MOULD_Y + FULL_H, 0], [0, 0, 0], 0.001, 1);
  }
  b.box(gra, [0.36, 0.13, 0.02], [STEP / 2, 0.585, 0.185], [-0.5, 0, 0], 0.008, 2);
  b.into(cart, {name: 'melt:cart'});

  // ---- the lever itself (pivot at its origin, the arm along +y)
  b = new Build();
  b.box(steel, [0.03, 0.3, 0.016], [0, 0.16, 0], [0, 0, 0], 0.006, 2);
  b.cyl(rub, 0.019, 0.019, 0.17, [0, 0.33, 0], [0, 0, Math.PI / 2], 24); b.cyl(org, 0.0215, 0.0215, 0.012, [0.088, 0.33, 0], [0, 0, Math.PI / 2], 24); b.cyl(org, 0.0215, 0.0215, 0.012, [-0.088, 0.33, 0], [0, 0, Math.PI / 2], 24);
  b.into(lever, {name: 'melt:lever'});
  return {desk, stand, pot, cart, lever};
}

/** A stream of metal along its arc: a tube whose points are laid anew while it runs. */
class Stream {
  constructor(parent) {
    this.n = 16; this.m = 8;
    const g = this.geo = new THREE.BufferGeometry(), idx = [];
    this.pos = new Float32Array((this.n + 1) * this.m * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < this.n; i++) for (let j = 0; j < this.m; j++) { const a = i * this.m + j, b = i * this.m + (j + 1) % this.m; idx.push(a, a + this.m, b, b, a + this.m, b + this.m); }
    g.setIndex(idx);
    this.mat = new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false});
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.userData.noCast = true; this.mesh.userData.keep = true;
    parent.add(this.mesh);
  }
  /** From (x0, y0) thrown with vx to the height y1; w: its half width at the lip; head and tail 0..1 of the way. */
  lay(x0, y0, z, vx, y1, w, head, tail, t) {
    const G = 1.62, T = Math.sqrt(Math.max(0.0001, 2 * (y0 - y1) / G)), p = this.pos;
    for (let i = 0; i <= this.n; i++) {
      const k = lerp(tail, head, i / this.n), s = k * T, x = x0 + vx * s, y = y0 - 0.5 * G * s * s;
      const sp = Math.hypot(vx, G * s) + 0.16, r = w * Math.sqrt(0.36 / (sp + 0.2)) * (1 + 0.1 * Math.sin(t * 21 + i * 1.7)) * (i === this.n && head < 1 ? 0.3 : 1);
      const a = Math.atan2(-G * s, vx), nx = -Math.sin(a), ny = Math.cos(a);
      for (let j = 0; j < this.m; j++) { const q = j / this.m * Math.PI * 2, c = Math.cos(q) * r, d = Math.sin(q) * r * 1.25; const o = (i * this.m + j) * 3; p[o] = x + nx * c; p[o + 1] = y + ny * c; p[o + 2] = z + d; }
    }
    this.geo.attributes.position.needsUpdate = true;
    return x0 + vx * T;
  }
}

export function createMelt(R, L) {
  const {g, view, game, core} = R;
  const def = L.def.melt;
  const S = statics();
  const ingotGeo = ingotGeometry();
  const list = [];
  const say = (kind, extra) => JSON.parse(core.act(JSON.stringify({kind, actor_pos: game.eyeWorld(), ...extra})));

  for (const s of R.spots('machine')) {
    if (s.spot.type !== 'furnace') continue;
    const st = L.station(s.place, s.spot.id);
    if (!st) continue;
    list.push(build(s, st));
  }

  function build(s, st) {
    const root = new THREE.Group();
    root.name = `melt:${s.spot.id}`;
    root.position.set(...s.spot.pos);
    const G = view.built[s.place]?.group; (G?.children.find((c) => c.name === 'detail') ?? G ?? view.scene).add(root);
    const put = (src, p, rx = 0) => { const n = src.clone(true); n.position.set(...p); n.rotation.x = rx; root.add(n); return n; };
    const metal = def.metals[st.ore];
    const X = {
      s, place: s.place, id: s.spot.id, root, ore: st.ore, metal, name: `ТИГЕЛЬ ${s.spot.id.slice(-1)}`,
      desk: put(S.desk, DECK, TILT), stand: put(S.stand, [0, 0, 0]), cart: put(S.cart, [POUR_X, 0, POT[2]]), lever: put(S.lever, LEVER),
      st, temp: st.temp, tilt: 0, wantTilt: 0, heat: st.heat, blow: st.blow, hist: [], histT: -9, drag: null, pour: false, sentT: -9, flow: 0, head: 0, tail: 1, at: 0,
      g: [0, 0], show: [0, 0], cartX: POUR_X, melt: 0, dirt: 0, k: 0, embers: 0,
    };
    X.pot = new THREE.Group(); X.pot.position.set(...POT); root.add(X.pot);
    X.pot.add(S.pot.clone(true));
    // The lining glows with the bath: its own hot material. The spout too.
    const V = (x, y) => new THREE.Vector2(x, y);
    X.lining = hotMetal(0x7d6e60, 0.95); X.lining.metalness = 0; X.lining.side = THREE.DoubleSide;
    const lin = new THREE.Mesh(new THREE.LatheGeometry([V(0.24, 0.24), V(0.19, 0.236), V(RI + 0.004, 0.2), V(RI, 0.0), V(RI - 0.012, YB + 0.02), V(0.1, YB - 0.012), V(0.001, YB - 0.016)], 44), X.lining);
    const spoutShape = new THREE.CylinderGeometry(0.036, 0.046, 0.1, 18, 1, true, 0, Math.PI); spoutShape.rotateX(Math.PI / 2); spoutShape.rotateZ(Math.PI); spoutShape.rotateY(-Math.PI / 2);
    const spout = new THREE.Mesh(spoutShape, X.lining); spout.position.set(-0.272, 0.262, 0);
    for (const m of [lin, spout]) { m.receiveShadow = true; m.userData.keep = true; X.pot.add(m); }
    // The bath, its slag islands, the chunks that sink into it.
    X.bathMat = new THREE.MeshBasicMaterial({color: 0, toneMapped: false});
    X.bath = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), X.bathMat); X.bath.visible = false; X.bath.userData.noCast = true; X.pot.add(X.bath);
    X.slagMat = new THREE.MeshStandardMaterial({color: 0x2a221d, roughness: 0.95, metalness: 0, emissive: 0x3a0d02, emissiveIntensity: 1});
    X.slag = Array.from({length: 7}, (_, i) => {
      const geo = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), p = geo.attributes.position;
      for (let k = 1; k < p.count; k++) { const w = 1 + 0.35 * noise2(k * 1.7, i * 3.1, 4); p.setX(k, p.getX(k) * w); p.setZ(k, p.getZ(k) * w); }
      const m = new THREE.Mesh(geo, X.slagMat); m.userData.noCast = true; m.position.y = 0.003 + i * 0.0004; X.bath.add(m); return m;
    });
    X.rockMat = hotMetal(ORES[st.ore].rock, 0.7); X.rockMat.metalness = 0.2; X.rockMat.flatShading = true;
    X.rocks = [[-0.06, 0.02], [0.065, 0.045], [0.0, -0.075], [0.03, 0.0]].map(([x, z], i) => {
      const m = new THREE.Mesh(oreGeometry(st.ore, i), X.rockMat); m.position.set(x, 0, z); m.rotation.set(i, i * 2.1, 0); m.visible = false; m.userData.keep = true; X.pot.add(m); return m;
    });
    // The chunks in the tray, drawn as they are in the world.
    X.tray = new THREE.Group(); X.desk.add(X.tray); X.trayIds = '';
    // The moulds' metal.
    X.metalMat = [hotMetal(st.ore === 'ore_ti' ? 0xa9b3c4 : 0xa2a7ad, 0.34), hotMetal(st.ore === 'ore_ti' ? 0xa9b3c4 : 0xa2a7ad, 0.34)];
    X.bars = [0, 1].map((i) => { const m = new THREE.Mesh(ingotGeo, X.metalMat[i]); m.position.set(i * STEP, MOULD_Y - 0.012, 0); m.visible = false; m.castShadow = true; m.receiveShadow = true; X.cart.add(m); return m; });
    X.cap = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.244).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0, toneMapped: false})); m.position.set(i * STEP, MOULD_Y, 0); m.visible = false; m.userData.noCast = true; X.cart.add(m); return m; });
    X.stream = new Stream(root);
    // Lights: the pot's mouth and the stream. Sources for the fixed pool.
    X.light = new THREE.PointLight(0xff9a4a, 0, 6.5, 1.7); X.light.position.set(POT[0] - 0.12, POT[1] + 0.42, POT[2] + 0.1); root.add(X.light);
    X.glow = glowSprite(0xff8a3a, 0.7, 0); X.glow.position.set(POT[0], POT[1] + 0.27, POT[2]); X.glow.userData.noCast = true; root.add(X.glow);
    X.glow2 = glowSprite(0xffa650, 0.34, 0); X.glow2.position.set(POUR_X, MOULD_Y + 0.05, POT[2]); X.glow2.userData.noCast = true; root.add(X.glow2);
    // The controls that move.
    X.fader = {};
    for (const [k, f] of Object.entries(FADERS)) {
      const n = new THREE.Group(), b = new Build();
      b.box(M.steel(), [0.014, 0.05, 0.03], [0, 0.03, 0], [0, 0, 0], 0.004, 2);
      b.box(k === 'heat' ? M.orange() : M.shell(), [0.115, 0.034, 0.046], [0, 0.066, 0], [0, 0, 0], 0.013, 4);
      b.box(M.dark(), [0.09, 0.002, 0.005], [0, 0.0835, 0], [0, 0, 0], 0.0008, 1);
      b.into(n, {name: 'melt:fader'}); X.desk.add(n); X.fader[k] = n; n.position.set(f.x, 0, 0);
    }
    X.btnMat = new THREE.MeshStandardMaterial({color: 0x4fbf74, roughness: 0.35, metalness: 0.05, emissive: 0x2fbf62, emissiveIntensity: 0.5});
    X.btn = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.054, 0.026, 36), X.btnMat); X.btn.position.set(-0.2, 0.026, 0.09); X.btn.castShadow = true; X.desk.add(X.btn);
    // The screens: the melt's own and the carriage's scale.
    X.screen = new Screen(1024, 560, 1.17, 0.64, '#071218'); X.screen.mesh.position.set(-0.28, 1.6345, -0.2885); X.screen.mesh.rotation.x = -0.16; root.add(X.screen.mesh);
    X.scale = new Screen(420, 140, 0.33, 0.11, '#071218'); X.scale.mesh.position.set(STEP / 2, 0.5905, 0.1968); X.scale.mesh.rotation.x = -0.5; X.cart.add(X.scale.mesh);
    const nm = plate(X.name, 0.36, 0.075, {fg: '#1d2329', size: 0.72, w: 512, sub: null}); nm.position.set(POT[0], 1.36 + 0.03, -0.8085); void nm;
    const tag = plate(X.name, 0.34, 0.07, {fg: '#1d2329', size: 0.78, w: 512}); tag.position.set(POT[0], 1.02, -0.8085); X.stand.add(tag);
    X.lampM = lamp(0x5fe08a, 1.2); const lm = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 10), X.lampM); lm.position.set(POT[0] + 0.17, 1.57, -0.86); lm.userData.noCast = true; root.add(lm);
    X.f = R.frameOf(s.place);
    X.sysOf = (p) => X.f.toSys(add(s.spot.pos, p));
    X.sys = X.sysOf([1, 1.1, 0]);
    return X;
  }
  // It cannot be walked through.
  R.ground?.addColliders?.((x0, z0, x1, z1, f) => {
    const out = [];
    for (const X of list) {
      if (X.f !== f) continue;
      const [ox, oy, oz] = X.s.spot.pos;
      for (const [a, b] of [[[1.05, 0, -1.05], [2.95, 0.12, 0.2]], [[1.05, 0, -0.55], [2.15, 0.72, -0.12]], [[1.72, 0, -1.12], [2.3, 1.62, -0.05]], [[2.42, 0, 0.05], [2.62, 1.1, 0.28]]]) {
        const min = [a[0] + ox, a[1] + oy, a[2] + oz], max = [b[0] + ox, b[1] + oy, b[2] + oz];
        if (max[0] > x0 && min[0] < x1 && max[2] > z0 && min[2] < z1) out.push({type: 'box', min, max});
      }
    }
    return out;
  });

  // ---- what the hand can touch
  const deckP = (X, p) => { const c = Math.cos(TILT), s = Math.sin(TILT); return X.sysOf([DECK[0] + p[0], DECK[1] + p[1] * c - p[2] * s, DECK[2] + p[1] * s + p[2] * c]); };
  const faderZ = (v) => lerp(Z0, Z1, v);
  const mine = (ore) => { const out = []; for (const t of L.things()) { if (t.kind === 'chunk' && t.good === ore) out.push(t); for (const q of t.items ?? []) if (q.kind === 'chunk' && q.good === ore) out.push(q); } return out; };
  function here() {
    const eye = game.eyeWorld();
    let best = null, d = 4;
    for (const X of list) { const k = dist(X.sys, eye); if (k < d) { d = k; best = X; } }
    return best;
  }
  function cands(X) {
    const st = X.st, c = [];
    const ore = L.def.ores[X.ore].name.toLowerCase();
    if (st.state === 'idle') {
      const n = st.load.length, my = mine(X.ore);
      c.push({id: 'tray', p: deckP(X, [TRAY[0], 0.06, 0]), r: 0.24, reach: 2.5,
        l1: n >= def.chunks ? `Лоток полон: ${L.kg(st.load.reduce((a, t) => a + t.g, 0))} кг` : my.length ? `E — кусок в лоток · ${n} из ${def.chunks}` : n ? 'E — забрать кусок' : `Лоток: нужна ${ore} руда`,
        l2: n >= def.chunks ? 'жмите ПУСК' : my.length > 1 ? `держать E — сразу ${Math.min(my.length, def.chunks - n)}` : my.length ? null : 'четыре куска с жилы — ваши слитки'});
    }
    c.push({id: 'start', p: deckP(X, [-0.2, 0.04, 0.09]), r: 0.07, reach: 2.5,
      l1: st.state !== 'idle' ? null : st.load.length ? `E — пуск: свои куски, ${L.kg(st.load.reduce((a, t) => a + t.g, 0))} кг` : 'E — пуск: плавка из руды цеха',
      l2: st.state !== 'idle' ? null : st.load.length ? 'слитки останутся вам' : `36 кг, металл цеху, оплата до ${def.shift_pay + def.shift_best} кр`});
    if (st.state === 'melt' || st.state === 'pour') {
      for (const k of ['heat', 'blow']) c.push({id: k, p: deckP(X, [FADERS[k].x, 0.06, faderZ(X[k])]), r: 0.085, reach: 2.5, l1: `Держать E и вести · ${k === 'heat' ? 'жар' : 'продув'} ${Math.round(X[k] * 100)}%`, l2: k === 'heat' ? 'колесо — точнее' : 'выдувает грязь; чистый металл остывает'});
      c.push({id: 'pour', p: X.sysOf([LEVER[0], LEVER[1] + 0.27, LEVER[2] + 0.12 * X.wantTilt]), r: 0.13, reach: 2.6, l1: st.melt < 0.98 ? 'Рано лить: ещё не расплавилось' : 'Держать E — лить', l2: st.melt < 0.98 ? null : 'отпустите у черты 6 кг: струя ещё бежит'});
    }
    for (let i = 0; i < 2; i++) {
      const m = st.moulds[i];
      if (!m.g || st.state !== 'cool') continue;
      const hot = m.temp > def.touch;
      c.push({id: `take${i}`, i, p: X.sysOf([X.cartX + i * STEP, MOULD_Y + 0.05, POT[2]]), r: 0.12, reach: 2.6, l1: hot ? `Остывает: ${Math.round(m.temp)}°` : st.own ? `E — взять слиток · ${L.kg(m.g)} кг` : 'Слиток цеха', l2: hot ? null : st.own ? `качество ${st.last?.quality ?? '—'} из 1000` : 'уедет по линии сам'});
    }
    return c;
  }
  const pick = (X) => R.gaze(cands(X));
  /** Where on the slot of a fader the eyes look, 0…1. */
  function slide(X, k) {
    const {eye, dir} = R.eyeDir(), a = deckP(X, [FADERS[k].x, 0.06, Z0]), b = deckP(X, [FADERS[k].x, 0.06, Z1]);
    // The nearest point of the slot's line to the line of sight.
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]];
    const uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], ud = u[0] * dir[0] + u[1] * dir[1] + u[2] * dir[2], uw = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], dw = dir[0] * w[0] + dir[1] * w[1] + dir[2] * w[2];
    const den = uu - ud * ud;
    return den > 1e-9 ? clamp((ud * dw - uw) / den, 0, 1) : 0;
  }
  function setLever(X, k, v) {
    v = clamp(v, 0, 1);
    if (Math.floor(v * 10) !== Math.floor(X[k] * 10)) R.sfx('tick', {gain: 0.25, f: 500 + 500 * v});
    X[k] = v; X.dirty = true;
  }
  function flushLevers(X, force) {
    if (!X.dirty || (!force && g.t - X.sentT < 0.09)) return;
    X.dirty = false; X.sentT = g.t;
    const r = say('labour_melt', {place: X.place, spot: X.id, do: 'set', heat: X.heat, blow: X.blow});
    if (!r.ok) { R.toast(r.reason); X.drag = null; X.heat = X.st.heat; X.blow = X.st.blow; }
  }

  function press(code) {
    if (code !== 'KeyE' && code !== 'Mouse0') return false;
    const X = here();
    if (!X) return false;
    const c = pick(X);
    if (!c) return false;
    const st = X.st, at = {place: X.place, spot: X.id};
    if (c.id === 'heat' || c.id === 'blow') { X.drag = {k: c.id, code, off: X[c.id] - slide(X, c.id)}; R.hands?.play?.('hold', {target: () => deckP(X, [FADERS[c.id].x, 0.08, faderZ(X[c.id])]), s: 1.2, keep: () => X.drag?.k === c.id}); return true; }
    if (c.id === 'pour') {
      if (st.melt < 0.98) { R.toast('Рано: металл ещё не жидкий'); return true; }
      X.pour = code; R.sfx('lbClick', {gain: 0.5, f: 200, at: c.p}); R.hands?.play?.('hold', {target: () => X.sysOf([LEVER[0], LEVER[1] + 0.3, LEVER[2]]), s: 1.5, keep: () => !!X.pour}); return true;
    }
    if (code === 'Mouse0') return false;
    if (c.id === 'tray') {
      const my = mine(X.ore), n = st.load.length;
      const one = () => { const r = L.act('labour_load', {...at, thing: mine(X.ore)[0]?.id}, c.p, 2.6); if (r.ok) { R.sfx('lbThud', {gain: 0.5, k: 0.7, steel: true, at: c.p}); R.hands?.play?.('put', {target: c.p, s: 0.5}); } return r.ok; };
      if (n < def.chunks && my.length) return R.hold(`melt-load:${X.id}`, 0.6, () => { for (let i = 0; i < def.chunks && one(); i++) if (!mine(X.ore).length || X.st.load.length >= def.chunks) break; }, {tap: one});
      if (n && n < def.chunks) { const r = L.act('labour_unload', at, c.p, 2.6); if (r.ok) R.sfx('lbThud', {gain: 0.4, k: 0.5, at: c.p}); return true; }
      if (n >= def.chunks) { R.toast('Лоток полон', 'жмите ПУСК'); return true; }
      R.toast(`Нужна ${L.def.ores[X.ore].name.toLowerCase()} руда`, 'куски с жилы; без них — плавка из руды цеха'); return true;
    }
    if (c.id === 'start') {
      if (st.state !== 'idle') { R.toast(st.state === 'cool' ? 'Заберите слитки из форм' : 'Плавка уже идёт'); return true; }
      X.pushT = g.t; R.sfx('lbClick', {gain: 0.7, f: 170, at: c.p}); R.hands?.play?.('press', {target: c.p});
      const r = L.act('labour_melt', {...at, do: 'start'}, c.p, 2.6);
      if (r.ok) { X.hist = []; X.heat = 0.5; X.blow = 0; X.temp = def.cold; R.toast(r.own ? `В тигле ${L.kg(r.grams)} кг своей руды` : 'Плавка смены: руда цеха', 'ведите жар по зелёной полосе', 3.5); R.sfx('lbThud', {gain: 0.9, k: 1.2, steel: true, at: X.sysOf(POT)}); }
      return true;
    }
    if (c.id.startsWith('take')) {
      const m = st.moulds[c.i];
      if (m.temp > def.touch) { R.toast('Горячо', 'подождите, пока посереет'); return true; }
      if (!st.own) return true;
      const r = L.act('labour_melt', {...at, do: 'take', i: c.i}, c.p, 2.6);
      if (r.ok) { R.sfx('lbThud', {gain: 0.6, k: 0.8, steel: true, at: c.p}); R.hands?.play?.('take', {target: c.p}); R.toast(`Слиток: ${X.metal.name.toLowerCase()} · ${L.kg(r.g)} кг`, `качество ${st.last?.quality ?? '—'} из 1000`, 3); }
      return true;
    }
    return false;
  }
  function release(code) { for (const X of list) { if (X.drag?.code === code) { X.drag = null; flushLevers(X, true); } if (X.pour === code) X.pour = false; } }
  function wheel(d) {
    const X = here();
    if (!X || (X.st.state !== 'melt' && X.st.state !== 'pour')) return false;
    const c = pick(X);
    if (c && c.id !== 'heat' && c.id !== 'blow') return false;
    // At the console the wheel leads the heat, or the lever under the dot.
    const {eye} = R.eyeDir();
    if (!c && dist(eye, deckP(X, [0.2, 0, 0])) > 2.2) return false;
    const k = c?.id ?? 'heat';
    setLever(X, k, Math.round((X[k] - Math.sign(d) * 0.02) * 50) / 50); flushLevers(X, true);
    return true;
  }

  // ---- the screen
  function paint(X) {
    const st = X.st, m = X.metal, t = Math.round(X.temp);
    const key = [st.state, st.load.length, st.own, Math.round(X.temp / 4), Math.round(st.melt * 50), Math.round(st.dirt * 50), Math.round(st.loss * 200), Math.round(st.goal / 8), X.hist.length, X.hist.at(-1)?.[0] | 0, X.g.map((x) => Math.round(x / 50)).join(), st.at, st.moulds.map((q) => Math.round(q.temp / 30)).join(), st.last?.metal_g].join('|');
    X.screen.draw(key, g.t, (ui) => {
      const {COL} = ui;
      ui.rect(0, 0, 1024, 74, '#0c1c24');
      ui.text(X.name, 26, 52, 42, COL.text, {weight: 800}); ui.text(m.name.toUpperCase(), 330, 52, 42, COL.amber, {weight: 800});
      const word = {idle: 'ГОТОВ', melt: 'ПЛАВКА', pour: 'РАЗЛИВ', cool: 'ОСТЫВАЕТ'}[st.state];
      ui.text(word, 998, 52, 42, st.state === 'idle' ? COL.green : COL.cyan, {align: 'right', weight: 800});
      if (st.state === 'idle') {
        const g0 = st.load.reduce((a, q) => a + q.g, 0), n = st.load.length;
        ui.text('Лоток руды', 26, 138, 40, COL.dim);
        for (let i = 0; i < def.chunks; i++) { ui.rect(26 + i * 118, 164, 102, 102, i < n ? '#2b4a58' : '#0f232c', 12); if (i < n) { ui.circle(77 + i * 118, 215, 32, COL.amber); ui.text(L.kg(st.load[i].g), 77 + i * 118, 226, 30, '#241400', {align: 'center', weight: 800}); } else ui.frame(27 + i * 118, 165, 100, 100, COL.line, 3, 12); }
        ui.text(n ? `${L.kg(g0)} кг · чистота ${Math.round(st.load.reduce((a, q) => a + q.g * (q.q ?? 500), 0) / g0)}` : 'пусто', 26, 322, 42, n ? COL.text : COL.faint, {weight: 700});
        ui.rect(530, 104, 468, 250, COL.panel, 12);
        ui.text(n ? 'Своя плавка' : 'Плавка смены', 556, 158, 42, COL.cyan, {weight: 800});
        ui.wrap(n ? `Из ${L.kg(g0)} кг выйдет до ${L.kg(g0 * def.yield_clean)} кг. Слитки ваши.` : `36 кг руды цеха. Металл цеху, вам до ${def.shift_pay + def.shift_best} кр.`, 556, 212, 420, 36, COL.text, {lines: 3});
        if (st.rest_g > 0) ui.text(`В тигле остаток ${L.kg(st.rest_g)} кг`, 26, 384, 36, COL.amber, {weight: 700});
        ui.text(n >= def.chunks ? 'ЖМИТЕ ПУСК' : n ? `МОЖНО ПУСК ИЛИ ЕЩЁ ${def.chunks - n}` : 'КУСКИ В ЛОТОК ИЛИ СРАЗУ ПУСК', 512, 486, 48, COL.green, {align: 'center', weight: 800, max: 980});
        if (st.last?.share) ui.text(`Прошлая: выход ${Math.round(st.last.share * 100)}% · качество ${st.last.quality}`, 512, 538, 32, COL.dim, {align: 'center'});
        return;
      }
      if (st.state === 'melt') {
        // The curve: the last 40 seconds, the band, the burn line, where the levers lead.
        const x0 = 96, x1 = 640, y0 = 92, y1 = 452, tl = 500, th = 2050, Y = (v) => y1 - (clamp(v, tl, th) - tl) / (th - tl) * (y1 - y0), [lo, hi] = m.band;
        ui.rect(x0, y0, x1 - x0, y1 - y0, '#0a1a22');
        ui.rect(x0, Y(hi), x1 - x0, Y(lo) - Y(hi), '#1f7a45'); ui.rect(x0, y0, x1 - x0, Y(m.burns) - y0, '#451a1a');
        for (const v of [lo, hi]) ui.line([[x0, Y(v)], [x1, Y(v)]], COL.green, 3);
        ui.line([[x0, Y(m.burns)], [x1, Y(m.burns)]], COL.red, 3);
        ui.text(String(hi), x0 - 10, Y(hi) + 6, 27, COL.green, {align: 'right', weight: 700}); ui.text(String(lo), x0 - 10, Y(lo) + 20, 27, COL.green, {align: 'right', weight: 700}); ui.text('1000', x0 - 10, Y(1000) + 10, 27, COL.dim, {align: 'right'});
        ui.text('УГАР', x0 + 12, y0 + 32, 28, COL.red, {weight: 700});
        const T1 = X.hist.at(-1)?.[0] ?? 0, span = 40, XX = (s) => x1 - 70 - (T1 - s) / span * (x1 - 70 - x0);
        const pts = X.hist.filter((h) => T1 - h[0] < span).map((h) => [XX(h[0]), Y(h[1])]);
        if (pts.length > 1) ui.line(pts, '#ffffff', 7);
        const end = [x1 - 70, Y(X.temp)];
        ui.line([end, [x1 - 8, Y(X.temp + (st.goal - X.temp) * 0.62)]], COL.cyan, 5, [12, 9]);
        const inb = X.temp >= lo && X.temp <= hi, hot = X.temp > m.burns;
        const col = hot ? COL.red : inb ? COL.green : X.temp > hi ? COL.amber : COL.cyan;
        ui.circle(...end, 13, col);
        ui.text(`${t}°`, 998, 156, 84, col, {align: 'right', weight: 800});
        const bar = (y, name, v, k, c) => { ui.text(name, 668, y, 34, COL.dim, {weight: 700}); ui.text(v, 998, y, 34, COL.text, {align: 'right', weight: 700}); ui.bar(668, y + 12, 330, 20, k, c); };
        bar(214, 'РАСПЛАВ', `${Math.round(st.melt * 100)}%`, st.melt, COL.amber); bar(286, 'ГРЯЗЬ', `${Math.round(st.dirt * 100)}%`, st.dirt, '#a8794a'); bar(358, 'УГАР', `${(st.loss * 100).toFixed(1).replace('.', ',')}%`, st.loss * 5, COL.red);
        ui.text(`выйдет ≈ ${L.kg(st.ore_g * st.share)} кг`, 668, 440, 34, COL.text, {weight: 700, max: 330});
        const ready = st.melt >= 0.98;
        const say_ = hot ? ['ПЕРЕГРЕВ: УБАВЬТЕ ЖАР', COL.red] : ready && st.dirt < 0.12 ? ['ЧИСТО. ДЕРЖИТЕ РЫЧАГ ЛИТЬ', COL.green] : X.temp > hi ? ['ГОРЯЧО: УБАВЬТЕ ЖАР', COL.amber] : st.melt < 0.35 && X.temp < lo ? ['ГРЕЕТСЯ: ЖАР ВЫШЕ', COL.cyan] : inb ? [ready ? 'ВЫДУВАЙТЕ ГРЯЗЬ ИЛИ ЛЕЙТЕ' : 'ДЕРЖИТЕ ПОЛОСУ', COL.green] : ['ОСТЫВАЕТ: ДОБАВЬТЕ ЖАР', COL.cyan];
        ui.text(say_[0], 512, 526, 46, say_[1], {align: 'center', weight: 800, max: 990});
        return;
      }
      // The pour and the cooling: two moulds as they fill.
      const w = 270, y0 = 130, h = 220;
      for (let i = 0; i < 2; i++) {
        const x = 34 + i * (w + 34), gg = X.g[i], k = gg / def.mould_max;
        ui.rect(x, y0, w, h, '#0f232c', 14);
        if (gg > 0) { const hh = h * Math.min(1, k); hotColor(st.moulds[i].temp, cA); ui.rect(x, y0 + h - hh, w, hh, st.moulds[i].temp > 520 || st.state === 'pour' ? `rgb(${[cA.r, cA.g, cA.b].map((q) => Math.round(255 * Math.min(1, q ** 0.45 + 0.05))).join()})` : '#8d97a6', 14); }
        const yl = y0 + h * (1 - def.mould / def.mould_max); ui.line([[x - 8, yl], [x + w + 8, yl]], COL.yellow, 6);
        ui.text(`${L.kg(gg)} кг`, x + w / 2, y0 + h / 2 + 18, 54, gg > 0 && k > 0.4 ? '#14100a' : COL.text, {align: 'center', weight: 800});
        if (st.state === 'pour' && i === X.at) ui.frame(x - 4, y0 - 4, w + 8, h + 8, COL.cyan, 5, 16);
      }
      ui.text('6 кг', 622, y0 + h * (1 - def.mould / def.mould_max) + 12, 34, COL.yellow, {weight: 700});
      if (st.state === 'pour') {
        ui.text('в тигле', 740, 200, 36, COL.dim); ui.text(`${L.kg(X.metalG ?? st.metal_g)} кг`, 740, 262, 56, COL.text, {weight: 800});
        const full = X.g[X.at] >= def.mould * 0.75;
        ui.text(full ? (X.g[X.at] >= def.mould * 0.97 ? 'ОТПУСТИТЕ РЫЧАГ' : 'ДО ЧЕРТЫ') : X.at ? 'ВТОРАЯ ФОРМА: ДЕРЖИТЕ РЫЧАГ' : 'ДЕРЖИТЕ РЫЧАГ: ЛИТЬ ДО ЧЕРТЫ', 512, 460, 48, full ? COL.amber : COL.green, {align: 'center', weight: 800, max: 990});
      } else {
        const l = st.last ?? {}, ht = Math.max(...st.moulds.map((q) => q.temp));
        ui.text(`выход ${Math.round((l.share ?? 0) * 100)}%`, 740, 176, 40, COL.text, {weight: 700}); ui.text(`качество ${l.quality ?? '—'}`, 740, 232, 40, COL.text, {weight: 700, max: 270});
        if (l.rest_g > 0) ui.text(`остаток ${L.kg(l.rest_g)} кг`, 740, 286, 36, COL.amber, {max: 270}); if (l.spill_g > 0) ui.text(`пролито ${L.kg(l.spill_g)} кг`, 740, 336, 36, COL.red, {max: 270});
        ui.text(!st.own ? `ПЛАВКА СДАНА${l.pay ? ` · ${l.pay} КР` : ''}` : ht > def.touch ? `ОСТЫВАЕТ: ${Math.round(ht)}°` : 'ЗАБИРАЙТЕ СЛИТКИ', 512, 460, 48, ht > def.touch && st.own ? COL.cyan : COL.green, {align: 'center', weight: 800});
      }
    });
    X.scale.draw(`${st.state}|${X.g.map((x) => Math.round(x / 50)).join()}|${X.at}`, g.t, (ui) => {
      const {COL} = ui, i = st.state === 'pour' ? X.at : X.g[1] > 0 ? 1 : 0, gg = X.g[i];
      ui.text(`${L.kg(gg)}`, 206, 98, 92, gg > def.mould * 1.02 ? COL.red : gg > def.mould * 0.9 ? COL.green : COL.text, {align: 'right', weight: 800}); ui.text('кг', 222, 98, 52, COL.dim, {weight: 700});
      ui.bar(24, 114, 372, 16, gg / def.mould_max, gg > def.mould * 1.02 ? COL.red : COL.green); ui.rect(24 + 372 * def.mould / def.mould_max - 2, 108, 5, 28, COL.yellow);
      ui.text(`форма ${i + 1}`, 396, 58, 36, COL.dim, {align: 'right'});
    });
  }
  const cA = new THREE.Color();

  // ---- the frame
  function step(dt) {
    const eye = game.eyeWorld();
    for (const X of list) {
      const d = dist(X.sys, eye);
      X.d = d; X.root.visible = d < 140;
      const st = L.station(X.place, X.id);
      if (st) X.st = st;
      if (d > 60) continue;
      const s = X.st;
      if (s.state !== X.was) {
        if (s.state === 'pour' || s.state === 'melt') { X.at = s.at; if (s.state === 'melt') { X.g = [0, 0]; X.show = [0, 0]; } }
        if (s.state === 'cool' && X.was === 'pour') { R.toast(s.own ? 'Два слитка в формах' : `Плавка сдана${s.last?.pay ? `: ${s.last.pay} кр` : ''}`, s.own ? 'посереют — забирайте' : `выход ${Math.round((s.last?.share ?? 0) * 100)}%, качество ${s.last?.quality}`, 3.5); X.pour = false; }
        X.was = s.state;
      }
      // The levers follow the hand.
      if (X.drag) {
        if (!g.keys.has(X.drag.code) || (s.state !== 'melt' && s.state !== 'pour')) { X.drag = null; flushLevers(X, true); }
        else setLever(X, X.drag.k, slide(X, X.drag.k) + X.drag.off * Math.max(0, 1 - (X.drag.t = (X.drag.t ?? 0) + dt) * 2));
      } else if (!X.dirty) { X.heat = s.heat; X.blow = s.blow; }
      flushLevers(X, false);
      // The pour lever: the core hears of it ten times a second while it is held.
      if (X.pour && (!g.keys.has(X.pour) || d > 4)) X.pour = false;
      if (X.pour && g.t - (X.tiltT ?? -9) > 0.08) {
        X.tiltT = g.t;
        const r = say('labour_melt', {place: X.place, spot: X.id, do: 'tilt', to: 1});
        if (r.ok) { X.tiltC = r.tilt; X.flowC = r.flow; X.at = r.at; X.g = r.g; X.metalG = r.metal_g; } else { X.pour = false; if (s.state === 'melt') R.toast(r.reason); }
      } else if (!X.pour) { X.tiltC = s.tilt; X.flowC = s.flow; X.at = s.at; if (s.state === 'pour' || s.state === 'cool') { X.g = s.moulds.map((m) => m.g); X.metalG = s.metal_g; } else if (s.state === 'idle') X.g = [0, 0]; }
      X.wantTilt = near(X.wantTilt, X.pour ? 1 : 0, dt, 9);
      X.temp = near(X.temp, s.temp, dt, 6);
      if (s.state === 'melt' && g.t - X.histT > 0.35) { X.histT = g.t; X.hist.push([g.t, X.temp]); if (X.hist.length > 150) X.hist.shift(); }
      if (d < 26) paint(X);
      sparks(X, dt);
    }
  }
  function sparks(X, dt) {
    const s = X.st;
    if (X.d > 40 || !R.dust) return;
    if (s.state === 'melt' && s.melt > 0.25) {
      // The blow throws the dirt out as embers; clean metal hardly sparks.
      X.embers += dt * (2 + 90 * X.blow * s.dirt * s.melt);
      while (X.embers > 1) { X.embers--; const dirty = Math.random() < s.dirt; R.dust.emit({kind: dirty ? 'ember' : 'spark', p: X.sysOf([POT[0], POT[1] + 0.2, POT[2]]), v: X.f.dirToSys([0, 0.7 + 1.1 * X.blow, 0.1]), n: 1, spread: 0.32, size: dirty ? 0.013 : 0.008, life: 1.1, jitter: 0.09}); }
    }
    if (X.flow > 40) {
      X.embers += dt * 26;
      while (X.embers > 1) { X.embers--; R.dust.emit({kind: 'spark', p: X.sysOf([POUR_X, MOULD_Y + 0.04, POT[2]]), v: X.f.dirToSys([0, 0.6, 0]), n: 1, spread: 0.5, size: 0.008, life: 0.55, jitter: 0.02}); }
    }
  }
  const vL = new THREE.Vector3();
  function animate(dt) {
    for (const X of list) {
      if (!X.root.visible) continue;
      const s = X.st, t = g.t;
      X.tilt = near(X.tilt, X.tiltC ?? 0, dt, 10); X.flow = near(X.flow, X.flowC ?? 0, dt, 12);
      // The first part of the pull leans the pot to the lip, the rest opens the stream.
      const th = LEAN * Math.min(1, X.tilt < 0.35 ? X.tilt / 0.35 * 0.72 : 0.72 + (X.tilt - 0.35) / 0.65 * 0.28);
      X.pot.rotation.z = th;
      X.lever.rotation.x = -0.35 + 1.15 * X.wantTilt;
      for (const k of ['heat', 'blow']) X.fader[k].position.z = faderZ(X[k]);
      X.btn.position.y = g.t - (X.pushT ?? -9) < 0.18 ? 0.017 : 0.026;
      const ready = s.state === 'idle';
      X.btnMat.emissiveIntensity = ready ? 0.45 + 0.35 * Math.sin(t * 3) * (s.load.length ? 1 : 0.3) : 0.05;
      X.lampM.set(s.state === 'idle' ? 0x5fe08a : s.state === 'cool' ? 0x4fd6ff : 0xffa030, s.state === 'melt' ? 1.3 + 0.5 * Math.sin(t * 5) : 1.2);
      // The chunks of the tray.
      const ids = s.state === 'idle' ? s.load.map((q) => q.id).join() : '';
      if (ids !== X.trayIds) {
        X.trayIds = ids; X.tray.clear();
        if (ids) s.load.forEach((q, i) => { const m = chunkMesh(q); m.position.set(TRAY[0] + (i % 2 ? 0.125 : -0.125), 0.004, i < 2 ? 0.115 : -0.115); m.rotation.y = i * 1.9; X.tray.add(m); });
      }
      // The bath.
      const mass = s.state === 'melt' ? s.ore_g * 0.55 + s.rest_g : s.state === 'pour' ? (X.metalG ?? s.metal_g) : s.rest_g;
      const melted = s.state === 'melt' ? s.melt : 1;
      X.k = near(X.k, mass > 200 ? clamp(mass / 24000, 0.06, 1) * (s.state === 'melt' ? clamp((melted - 0.12) / 0.7, 0, 1) : 1) : 0, dt, 3);
      const liquid = X.k > 0.02 && (s.state !== 'idle' && s.state !== 'cool' || X.temp > 700);
      X.bath.visible = X.k > 0.02;
      const y0 = YB + 0.02 + 0.2 * X.k, up = [Math.sin(th), Math.cos(th)], tx = [Math.cos(th), -Math.sin(th)];
      const lipH = LIP[0] * up[0] + LIP[1] * up[1];
      let h = y0 * up[1];
      if (X.flow > 30) h = lipH; else h = Math.min(h, lipH);
      let s1 = (-RI - h * up[0]) / tx[0], s2 = (RI - h * up[0]) / tx[0];
      if (up[0] > 0.02) { s1 = Math.max(s1, (h * up[1] - YT) / up[0]); s2 = Math.min(s2, (h * up[1] - YB) / up[0]); }
      if (X.flow > 30) s1 = LIP[0] * tx[0] + LIP[1] * tx[1];
      const mid = (s1 + s2) / 2, half = Math.max(0.01, (s2 - s1) / 2);
      X.bath.position.set(h * up[0] + mid * tx[0], h * up[1] + mid * tx[1], 0);
      X.bath.rotation.z = -th;
      const hz = X.flow > 30 ? RI * 0.8 : RI * 0.985;
      X.bath.scale.set(half, 1, hz);
      const T = s.state === 'idle' ? s.temp : X.temp;
      hotColor(liquid ? Math.max(T, 1000) : T, X.bathMat.color).multiplyScalar(liquid ? 1.35 + 0.1 * Math.sin(t * 7) : 0.6);
      if (!liquid) X.bathMat.color.addScalar(0.09);
      const dirt = s.state === 'melt' ? s.dirt : 0;
      X.slag.forEach((m, i) => {
        const a = i * 2.4 + t * 0.12 * (i % 2 ? 1 : -0.7), r = i ? 0.62 * (0.5 + 0.5 * Math.sqrt(i / 7)) : 0.1, k = Math.sqrt(Math.max(0, dirt)) * (0.34 - 0.02 * i);
        m.visible = k > 0.03; m.position.x = Math.cos(a) * r; m.position.z = Math.sin(a) * r; m.scale.set(k, 1, k); m.rotation.y = a;
      });
      X.lining.heat(s.state === 'melt' || s.state === 'pour' ? T * 0.6 : s.temp * 0.6);
      X.rocks.forEach((m, i) => { const v = s.state === 'melt' && s.melt < 0.8; m.visible = v; if (v) { const k = 0.088 * (1 - 0.75 * s.melt); m.scale.setScalar(k); m.position.y = YB + 0.07 + (i === 3 ? 0.09 : 0) - 0.06 * s.melt + 0.004 * Math.sin(t * 3 + i); } });
      X.rockMat.heat(T * 0.85);
      // The carriage and the metal in the moulds.
      X.cartX = near(X.cartX, POUR_X - (s.state === 'pour' ? X.at : s.state === 'cool' ? 1 : 0) * STEP, dt, 3.2);
      X.cart.position.x = X.cartX;
      for (let i = 0; i < 2; i++) {
        const gone = s.state === 'cool' && s.moulds[i].g === 0;
        X.show[i] = gone ? 0 : near(X.show[i], X.g[i], dt, 9);
        const k = X.show[i] / def.mould, on = X.show[i] > 60;
        X.bars[i].visible = on; X.cap[i].visible = on && s.state === 'pour' && i === X.at;
        if (!on) continue;
        X.bars[i].scale.y = k;
        const tm = s.state === 'pour' && i === X.at ? X.temp : s.moulds[i].temp;
        X.tm ??= [20, 20]; X.tm[i] = near(X.tm[i], tm, dt, 5);
        X.metalMat[i].heat(X.tm[i]);
        X.cap[i].position.y = MOULD_Y - 0.012 + FULL_H * k + 0.0008;
        if (X.cap[i].visible) hotColor(X.temp, X.cap[i].material.color).multiplyScalar(1.25 + 0.12 * Math.sin(t * 11));
      }
      // The stream.
      const run = X.flow > 30;
      if (run) { X.head = Math.min(1, X.head + dt / 0.75); X.tail = 0; } else if (X.head > 0) { X.tail = Math.min(1, X.tail + dt / 0.55); if (X.tail >= 1) { X.head = 0; X.tail = 0; } }
      X.stream.mesh.visible = X.head > 0.02;
      if (X.stream.mesh.visible) {
        const c = Math.cos(th), q = Math.sin(th), lx = POT[0] + LIP[0] * c - LIP[1] * q, ly = POT[1] + LIP[0] * q + LIP[1] * c;
        const yl = MOULD_Y + FULL_H * Math.min(1.1, X.show[X.at] / def.mould), tf = Math.sqrt(2 * Math.max(0.05, ly - yl) / 1.62);
        X.stream.lay(lx, ly, POT[2], (POUR_X - lx) / tf, yl, 0.011 + 0.009 * clamp(X.flow / 1500, 0, 1), Math.max(0.03, X.head), Math.min(X.tail, X.head - 0.01), t);
        hotColor(X.temp, X.stream.mat.color).multiplyScalar(1.7);
        if (X.head >= 1 && !X.hit) { X.hit = true; R.sfx('lbSizzle', {gain: 0.5, at: X.sysOf([POUR_X, MOULD_Y, POT[2]])}); }
      } else X.hit = false;
      // Light: strong while the metal is open.
      const heat = s.state === 'melt' || s.state === 'pour' ? clamp((T - 700) / 1100, 0, 1) * (0.35 + 0.65 * melted) : 0;
      const fl = 1 + 0.06 * Math.sin(t * 13) + 0.05 * Math.sin(t * 7.3);
      X.light.intensity = 9 * heat * fl * (run ? 1.5 : 1);
      if (run) X.light.position.set(POT[0] - 0.42, POT[1] + 0.1, POT[2] + 0.28); else X.light.position.set(POT[0] - 0.05, POT[1] + 0.45, POT[2] + 0.12);
      X.glow.material.opacity = 0.34 * heat * fl; X.glow2.material.opacity = run && X.head > 0.9 ? 0.55 * fl : 0;
      void vL;
    }
  }

  function prompt() {
    const X = here();
    if (!X) return null;
    if (X.pour) return null;
    if (X.drag) return null;
    const c = pick(X);
    if (!c || !c.l1) return null;
    const k = R.holdK(`melt-load:${X.id}`);
    return [c.l1, k > 0 ? R.squares(k) : c.l2];
  }
  return {
    list, press, release, wheel, step, animate, prompt, deckP,
    /** For the bots: where a thing of the machine is now, and a slider at a value. */
    point: (X, id) => cands(X).find((c) => c.id === id)?.p ?? null, faderP: (X, k, v) => deckP(X, [FADERS[k].x, 0.06, faderZ(v)]),
    voices(T, ear) {
      let best = null;
      for (const X of list) if (X.root.visible && (!best || X.d < best.d) && X.d < 45) best = X;
      if (!best) return;
      const s = best.st, near_ = 1 / (1 + (best.d / 3.2) ** 2);
      if (s.state === 'melt' || s.state === 'pour') T.lbCrucible = {gain: 0.55 * near_, pos: ear.toEar(best.sysOf(POT)), heat: clamp((best.temp - 500) / 1300, 0, 1), blow: s.state === 'melt' ? best.blow : 0, liquid: s.melt};
      if (best.flow > 40) T.lbPour = {gain: 0.6 * near_ * clamp(best.flow / 1200, 0.2, 1), pos: ear.toEar(best.sysOf([POUR_X, MOULD_Y, POT[2]]))};
    },
  };
}
