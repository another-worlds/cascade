// ================= wave 3: boarding both ways — the docking tube, «Жадный» from inside, loot, being boarded =================
// After the space fight (06j) the story goes on in your own body, in the same world, with no loading:
//   win:  «Жадный» (the tug with the claw) gives up or drifts. K: the tug comes alongside our port airlock (SHIPANCHOR.airlock),
//         a tube runs out to it, the lock cycles; you stand up, walk through the tube into a grimy tug of three rooms (hold,
//         mess, bridge), fight its crew of four on foot, tag their stolen crates and two standard modules, which float on their
//         mag sleds into our hold (LOOT, S.cargoLoot, S.loot); back in the seat, undock, the corridor comes back.
//   lose: the engine is out, the tug clamps on the same airlock, they force the lock and cut the inner door; three come aboard,
//         one for the captain, two for the pallets in our hold. Fight them among your own crates and the run goes on with
//         its damage; lose (or sit still) and you are knocked out: they take part of the cargo, you wake in the seat later.
// Never a death screen: being knocked out costs cargo (or money) and time, logged in WEAR and S.boarding.
// Coordinates: during a boarding the freighter is held still and level (identity rotation), so everything here is placed in
// its frame by plain offsets from SHIP.position, as walkWorld (05) does. The lock, the tube and the tug keep the old ship's
// numbers in the airlock's frame (ALROOT, 02s: SHIP.position + AL_OFF; the same as the ship's on the old K-12): bdW and bdL
// work in it. The ship's own rooms (the seat, the nav graph's ship nodes, the hold) are in the ship's frame: bdS.
// The airlock belongs to 06m (wave 2): its cycle is driven through alCycle(); while a tube is on the lock (BRD.alHold) the
// inner door is set here after 06m's alTick each frame (see the wrapper below and DECISIONS.md).

const BRD_TUG = { c: V(-9.6, 3.0, -10).add(AL_OFF), q: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI) };
const BRD = { ph: '', kind: '', t: 0, O: V(), Q0: new T.Quaternion(), tug0: V(), tugQ0: new T.Quaternion(), dockDur: 6, tube: 0, innerK: 0, tugHatch: 0,
  alHold: false, cutT: 0, koT: 0, offerT: 0, wasDis: false, frozen: false, crew: [], setup: false, log: [], ko: null, kctx: false, lit: 0, hideTug: false };
const BRD_SOL = [];
const LOOT = [];
S.cargoLoot = LOOT; S.loot = S.loot || [];
const _ba = V(), _bb = V(), _bc = V(), _bq = new T.Quaternion();
const BRD_AL = V(-2.1, 1.24, -6.18);   // the lock's floor centre, in the airlock's frame
const BRD_SEAT = V(0, 1.25, -12.6).add(CK_OFF);   // behind the seat on the bridge (CKROOT, 02s)
const BRD_ALZ = BRD_AL.z;

// ---------- «Жадный» from inside: three rooms in one merged shell per material, every solid box is also a wall to walk into ----------
const BRD_INT = new T.Group(); BRD_INT.visible = false; BRD_INT.position.set(0, -30000, 0); scene.add(BRD_INT);
const BRD_M = {
  wall: std({ color: 0x9a9280, roughness: .75, metalness: .25 }),
  floor: std({ color: 0x5c605a, roughness: .7, metalness: .45 }),
  ceil: std({ color: 0x4a4c48, roughness: .85, metalness: .2 }),
  dark: std({ color: 0x2a2a28, roughness: .7, metalness: .45 }),
  rust: std({ color: 0x8a4a2a, roughness: .7, metalness: .3 }),
  green: std({ color: 0x5d6b4f, roughness: .7, metalness: .2 }),
  hazard: std({ color: 0xc9a32a, roughness: .7, metalness: .2 }),
  fabric: std({ color: 0x4a3f36, roughness: 1, metalness: 0 }),
  lampW: std({ color: 0x15120f, emissive: 0xffb070, emissiveIntensity: 1.6 }),
  lampR: std({ color: 0x15120f, emissive: 0xff3018, emissiveIntensity: 1.4 }),
  screen: std({ color: 0x0a1410, emissive: 0x5fe08a, emissiveIntensity: .9 }),
};
function bdMergeBoxes(list, mat, parent) {
  if (!list.length) return null;
  let n = 0; const gs = list.map(b => { const g = new T.BoxGeometry(b[1] - b[0], b[3] - b[2], b[5] - b[4]); const c = V((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2);
    boxUV(g, { scale: V(1, 1, 1), position: c }, 2); g.translate(c.x, c.y, c.z); const ng = g.toNonIndexed(); n += ng.attributes.position.count; return ng; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += k; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  const m = new T.Mesh(g, mat); m.userData.bd = 1; m.castShadow = false; m.receiveShadow = true; parent.add(m); return m;
}
const BRD_SHELL = [];
(function bdBuildTug() {
  const B = {}, add = (k, x0, x1, y0, y1, z0, z1, solid) => { (B[k] = B[k] || []).push([x0, x1, y0, y1, z0, z1]); if (solid) BRD_SOL.push({ x0, x1, y0, y1, z0, z1 }); };
  const F = 1.24, C = 3.78;
  // shell: floor, ceiling, outer walls; the near wall (x -5.9..-5.62) has the hatch at z -6.75..-5.6
  add('floor', -13.6, -5.62, F - .14, F, -17.2, -2.1);
  add('ceil', -13.6, -5.62, C, C + .12, -17.2, -2.1);
  add('wall', -13.6, -13.3, F, C, -17.2, -2.1, 1);
  add('wall', -13.3, -5.62, F, C, -17.2, -16.9, 1);
  add('wall', -13.3, -5.62, F, C, -2.4, -2.1, 1);
  add('wall', -5.9, -5.62, F, C, -16.9, -6.75, 1); add('wall', -5.9, -5.62, F, C, -5.6, -2.4, 1); add('wall', -5.9, -5.62, 3.3, C, -6.75, -5.6);
  add('hazard', -5.95, -5.88, F, 3.3, -6.82, -6.75); add('hazard', -5.95, -5.88, F, 3.3, -5.6, -5.53); add('hazard', -5.95, -5.88, 3.3, 3.38, -6.82, -5.53);
  // partitions with doorways: hold | mess at z -8.3 (door x -10.2..-9.0), mess | bridge at z -13.1 (door x -8.6..-7.4)
  add('wall', -13.3, -10.2, F, C, -8.45, -8.3, 1); add('wall', -9.0, -5.9, F, C, -8.45, -8.3, 1); add('wall', -10.2, -9.0, 3.2, C, -8.45, -8.3);
  add('wall', -13.3, -8.6, F, C, -13.25, -13.1, 1); add('wall', -7.4, -5.9, F, C, -13.25, -13.1, 1); add('wall', -8.6, -7.4, 3.2, C, -13.25, -13.1);
  add('rust', -10.25, -10.2, F, 3.2, -8.5, -8.25); add('rust', -9.0, -8.95, F, 3.2, -8.5, -8.25); add('rust', -8.65, -8.6, F, 3.2, -13.3, -13.05); add('rust', -7.4, -7.35, F, 3.2, -13.3, -13.05);
  // ribs and ducts on the ceiling, the light strips
  for (let z = -16.4; z < -2.4; z += 1.8) add('dark', -13.3, -5.9, C - .12, C, z, z + .14);
  add('dark', -12.9, -12.5, C - .4, C - .12, -16.9, -2.4); add('rust', -7.0, -6.6, C - .32, C - .12, -16.9, -2.4);
  for (const [x, z] of [[-9.6, -5.4], [-9.6, -10.6], [-9.6, -15.0]]) add('lampW', x - .6, x + .6, C - .05, C - .01, z - .08, z + .08);
  add('lampR', -6.2, -6.0, 3.0, 3.1, -7.3, -7.1); add('lampR', -6.2, -6.0, 3.0, 3.1, -5.25, -5.05);
  // hold: a junk stack near the hatch (the ambush corner), barrels in the far corner, a rack for modules
  add('green', -8.9, -7.9, F, 2.4, -4.9, -3.9, 1); add('rust', -8.8, -8.0, 2.4, 2.9, -4.8, -4.2);
  add('rust', -13.2, -12.5, F, 2.3, -3.1, -2.5, 1);
  add('dark', -13.3, -12.6, F, 2.9, -7.9, -5.0, 1); for (const y of [1.9, 2.5]) add('rust', -13.3, -12.55, y, y + .05, -7.9, -5.0);
  add('hazard', -11.0, -6.2, F, F + .01, -6.3, -6.05);
  // mess: a table, bunks along the outer wall, lockers on the near wall, a stove
  add('dark', -11.2, -9.9, F, 2.0, -11.8, -10.6, 1); add('rust', -11.25, -9.85, 1.92, 2.0, -11.85, -10.55);
  add('fabric', -13.3, -12.5, F, 1.75, -12.9, -8.6, 1); add('dark', -13.3, -12.5, 2.4, 2.5, -12.9, -8.6); add('fabric', -13.3, -12.6, 2.5, 2.7, -12.9, -8.6); add('dark', -13.3, -12.5, F, 3.0, -12.95, -12.85);
  add('green', -6.6, -5.9, F, 3.1, -12.4, -9.0, 1); for (let z = -12.3; z < -9.0; z += .85) add('dark', -6.62, -6.6, 1.4, 3.0, z, z + .02);
  // bridge: console along the bow, the jammer rack (the thing that pulled us out of the corridor), two seats, a crate
  add('dark', -12.6, -6.8, F, 2.2, -16.9, -16.2, 1); add('screen', -11.8, -7.6, 2.0, 2.5, -16.45, -16.38);
  add('dark', -13.3, -12.5, F, 3.4, -15.9, -13.6, 1); for (let y = 1.6; y < 3.3; y += .4) add('lampR', -12.52, -12.5, y, y + .05, -15.6, -14.0);
  add('fabric', -10.8, -10.2, F, 2.1, -15.7, -15.1, 1); add('fabric', -8.4, -7.8, F, 2.1, -15.7, -15.1, 1);
  add('green', -11.6, -10.9, F, 1.95, -14.0, -13.4, 1);
  for (const k in B) { const m = bdMergeBoxes(B[k], BRD_M[k], BRD_INT); if (m && k !== 'lampW' && k !== 'lampR' && k !== 'screen') BRD_SHELL.push(m); }
  // light: three warm fills and a red one at the hatch, lit only while docked; the lamp glows
  BRD.lights = [[-9.6, 3.4, -5.4, 0xffb070, 1.7], [-9.6, 3.4, -10.6, 0xffc890, 1.4], [-9.6, 3.4, -15.0, 0x9adfff, 1.2], [-6.4, 2.9, -6.2, 0xff4020, .9]].map(([x, y, z, c, i]) => {
    const l = new T.PointLight(c, 0, 9, 2); l.position.set(x, y, z); l.userData.k = i; BRD_INT.add(l); return l; });
  for (const [x, z] of [[-9.6, -5.4], [-9.6, -10.6], [-9.6, -15.0]]) lamp(BRD_INT, x, C - .1, z, 0xffb070, .9, 2);
  // signs, stencilled by hand
  const sign = (txt, w, h, pos, ry, o) => screen(BRD_INT, w, h, Math.round(w * 400), Math.round(h * 400), (c, W_, H_) => label(c, W_, H_, txt, Object.assign({ bg: '#2a2620', fg: '#d8c890', font: FM }, o || {})), pos, ry);
  sign('«ЖАДНЫЙ» · ТРЮМ', .9, .2, V(-5.92, 2.9, -4.3), -Math.PI / 2);
  sign('КАМБУЗ · НЕ КУРИТЬ', .9, .18, V(-9.6, 3.35, -8.47), Math.PI);
  sign('ГЛУШИЛКА ГП-3 · НЕ ТРОГАТЬ', 1.2, .18, V(-12.48, 3.15, -14.75), Math.PI / 2, { fg: '#ff8a6a' });
  sign('МОСТИК', .6, .16, V(-8.0, 3.35, -13.28), Math.PI);
  // the tug's side of the hatch: a plain door that slides aft into the wall
  const th = BRD.hatchG = new T.Group(); th.position.set(-5.76, 2.27, -6.175); BRD_INT.add(th);
  { const d = box(.08, 2.06, 1.15, BRD_M.rust, 0, 0, 0, th); d.userData.bd = 1; const w = box(.1, .3, .5, BRD_M.hazard, .02, .5, 0, th); w.userData.bd = 1; }
  // the docking tube: from the tug's hatch to our outer hatch, x -5.75 .. -3.75; it runs out along +x
  const tb = BRD.tubeG = new T.Group(); tb.position.set(-5.75, 0, -6.175); BRD_INT.add(tb);
  const tl = { floor: [], wall: [], dark: [], hazard: [] }, ta = (k, x0, x1, y0, y1, z0, z1) => tl[k].push([x0, x1, y0, y1, z0, z1]);
  ta('floor', 0, 2.05, 1.1, F, -.66, .66); ta('wall', 0, 2.05, F, 3.42, -.74, -.66); ta('wall', 0, 2.05, F, 3.42, .66, .74); ta('wall', 0, 2.05, 3.42, 3.5, -.74, .74);
  for (const x of [.15, 1.0, 1.85]) { ta('dark', x - .06, x + .06, 1.1, 3.56, -.8, -.7); ta('dark', x - .06, x + .06, 1.1, 3.56, .7, .8); ta('dark', x - .06, x + .06, 3.46, 3.56, -.8, .8); }
  ta('hazard', 0, 2.05, F, F + .01, -.6, -.5); ta('hazard', 0, 2.05, F, F + .01, .5, .6);
  for (const k in tl) { const m = bdMergeBoxes(tl[k], BRD_M[k], tb); if (m) BRD_SHELL.push(m); }
  for (const x of [.55, 1.45]) lamp(tb, x, 3.36, 0, 0xffd8a0, .5, 2);
  tb.scale.x = .02;
  BRD_INT.traverse(o => { if (o.isMesh) o.userData.bd = 1; });
})();
// the passage from the tube into our airlock as a portal gate (06h): looking through it keeps the ship's inside drawn
if (typeof PORTAL !== 'undefined') PORTAL.gates.push({ b: [-3.85, 1.2, -6.85, -3.2, 3.45, -5.5], open: () => BRD.tube > .1 && SH.al && (SH.al.outer.k || 0) > .05 });

// ---------- the loot: three crates of somebody else's cargo, two standard modules ----------
const LOOT_DEF = [
  { id: 'L1', kind: 'cargo', name: 'Медгель, 6 коробов', tag: 'МЕДГЕЛЬ · ПЛОМБА «ТРАНСМЕД»', value: 900, at: [-11.6, -3.4], col: 0x3d6aa0 },
  { id: 'L2', kind: 'cargo', name: 'Фильтроэлементы с чужой пломбой', tag: 'ФИЛЬТРЫ · ПЛОМБА СТ-212', value: 700, at: [-11.6, -4.7], col: 0x7a8a8c },
  { id: 'L3', kind: 'cargo', name: 'Запчасти бурового модуля', tag: 'БУР-7 · ЗАПЧАСТИ', value: 600, at: [-10.2, -3.3], col: 0xd9822b },
  { id: 'M1', kind: 'module', name: 'Генератор щита ГЩ-2 «Заслон» (б/у)', tag: 'ГЩ-2 «ЗАСЛОН»', value: 1500, at: [-11.9, -7.4], col: 0x5a6670, mod: 'shield' },
  { id: 'M2', kind: 'module', name: 'Орудие S1 «Оса» (б/у)', tag: 'S1 «ОСА»', value: 1100, at: [-11.9, -6.1], col: 0x6e7168, mod: 'gunL' },
];
// in our hold, along the side walls in front of the pallets (they are not walls to walk into there: see DECISIONS)
// v2: along the hold's side walls just aft of its door, clear of the pallets (z 23..28.6) and the aft lifts (z 14.4..16.4)
const LOOT_SPOTS = V2ON ? [[-3.5, 8.6, 0], [3.5, 8.6, 0], [-3.5, 10.4, 0], [3.5, 10.4, 0], [-3.5, 8.6, 1.03]] : [[-2.75, 1.45, 0], [2.75, 1.45, 0], [-2.75, -1.0, 0], [2.75, -1.0, 0], [-2.75, 1.45, 1.03]];
const LOOT_Y = V2ON ? V2.D.low : 1.24;   // the hold's floor
for (const d of LOOT_DEF) {
  const g = new T.Group(); g.userData.cargoBody = 1; BRD_INT.add(g);
  const mat = std({ color: d.col, roughness: .7, metalness: .35 });
  if (d.kind === 'cargo') {
    box(1.0, .9, 1.0, mat, 0, .45 + .12, 0, g); box(1.04, .12, 1.04, BRD_M.dark, 0, .06, 0, g); box(1.04, .06, .3, BRD_M.dark, 0, .99, 0, g);
  } else {
    box(.8, .7, .9, mat, 0, .35 + .12, 0, g); box(.84, .12, .94, BRD_M.dark, 0, .06, 0, g);
    for (const x of [-.25, .25]) box(.06, .06, .3, BRD_M.dark, x, .86, 0, g);
    box(.5, .05, .02, BRD_M.screen, 0, .55, -.46, g);
  }
  screen(g, .8, .14, 320, 56, (c, w, h) => label(c, w, h, d.tag, { bg: '#d9d4c4', fg: '#1a1c1e', font: FM, size: 26 }), V(0, d.kind === 'cargo' ? .7 : .5, d.kind === 'cargo' ? -.505 : -.455), Math.PI);
  g.traverse(o => { if (o.isMesh) { o.userData.bd = 1; o.castShadow = false; } });
  LOOT.push(Object.assign({}, d, { g, where: 'tug', slot: -1, cs: [], loot: true, path: null, pi: 0, mat }));
}
function bdLootHome() { for (const l of LOOT) { if (l.g.parent !== BRD_INT) BRD_INT.add(l.g); l.g.position.set(l.at[0], 1.24, l.at[1]); l.g.rotation.set(0, l.kind === 'cargo' ? .1 : 0, 0); l.where = 'tug'; l.slot = -1; l.path = null; l.g.visible = true; } }
bdLootHome();

// ---------- the crew: four, the same faces on both sides of a boarding ----------
const BRD_CREW = [
  { key: 'bos', name: 'Боцман', who: 'pirB', hp0: 110, dmg: 8, col: 0x6b4a32, vest: 0x3a3428, hat: 'cap', hatc: 0x2a2420, skin: 0xa07a5e, canYield: true },
  { key: 'kryuk', name: 'Крюк', who: 'pirK', hp0: 70, dmg: 7, col: 0x4a5141, hat: 'helmet', hatc: 0x5d6b4f, eye: 0xff6a3a },
  { key: 'motyl', name: 'Мотыль', who: 'pirM', hp0: 60, dmg: 6, col: 0x3d6aa0, hat: 'hood', hatc: 0x2f3a44 },
  { key: 'gvozd', name: 'Гвоздь', who: 'pirG', hp0: 70, dmg: 7, col: 0x8a3b2f, hat: 'helmet', hatc: 0x6e7168, eye: 0x7fe0ff },
].map(d => fmMake(d));
FOOT.men = BRD_CREW;
const BRD_MAN = Object.fromEntries(BRD_CREW.map(m => [m.key, m]));

// ---------- the nav graph: our ship, the airlock and tube, the tug ----------
// the ship's nodes: the old K-12's decks, or v2's (02s6: the lower deck's forward bay with the lock, the stair up, the upper deck
// forward to the bridge, the mid bay and the hold; y on each). The lock and tug nodes are the same for both, in the lock's frame.
const BRD_SHIP_OLD = [
  // the new decks (02s3): the lobby, the stair, the upper deck, the bridge (the captain goes for the seat there), engineering
  ['l0', 0, -12.6, 'ship', 1], ['sf', 1.67, -11.95, 'ship'], ['st', 1.67, -16.5, 'ship', 0, 4.45], ['d1', 0, -18.5, 'ship', 0, 4.45], ['d2', 0, -24.5, 'ship', 1, 4.45],
  ['d3', 0, -29.6, 'ship', 0, 4.45], ['ck', 0, -32.4, 'ship', 1, 4.45], ['dd', 0, -11.0, 'ship', 0, 4.45], ['rd', -1.6, -10.4, 'ship', 0, 4.45], ['rr', -1.9, -7.5, 'ship', 1, 4.45], ['e1', 0, -19.5, 'ship'], ['e2', 0, -24.5, 'ship', 1],
  ['c1', 0, -10.0, 'ship'], ['c2', 0, -8.0, 'ship'], ['c3', 0, -6.18, 'ship'], ['c4', 0, -3.8, 'ship'],
  ['h0', 0, -.9, 'ship'], ['hL', -2.3, .6, 'ship', 1], ['hR', 2.3, .6, 'ship', 1], ['hP1', -1.75, 2.4, 'ship', 1], ['hP2', 1.75, 2.4, 'ship', 1],
  ['h1', 0, 2.4, 'ship'], ['h2', 0, 5.5, 'ship'], ['h3', 0, 8.6, 'ship'], ['hA1', -2.4, 9.6, 'ship', 1], ['hA2', 2.4, 9.6, 'ship', 1],
  ['g1', -1.9, -10.3, 'ship', 1], ['s1', 1.3, -10.2, 'ship', 1],
];
const D2 = V2ON ? V2.D : null, YL = V2ON ? D2.low + .01 : 0, YU = V2ON ? D2.up + .01 : 0;
const BRD_SHIP_V2 = V2ON ? [
  ['c3', -1.3, -30.0, 'ship', 0, YL], ['f0', 0, -33.8, 'ship', 1, YL], ['f1', .3, -27.8, 'ship', 0, YL], ['f2', .3, -23.6, 'ship', 0, YL],
  ['sb', -1.75, -28.3, 'ship', 0, YL], ['su', -1.75, -22.0, 'ship', 0, YU], ['sq', 0, -22.0, 'ship', 0, YU], ['q1', .2, -24.6, 'ship', 0, YU],
  ['p1', 0, -30.8, 'ship', 1, YU], ['v1', 0, -39.0, 'ship', 1, YU], ['ck', 0, -12.6 + CK_OFF.z, 'ship', 1, YU], ['r1', -2.8, -20.3, 'ship', 1, YU], ['r2', -2.8, -12.0, 'ship', 1, YU],
  ['k1', 0, -19.2, 'ship', 0, YL], ['kL', -3.0, -11.0, 'ship', 1, YL], ['kR', 3.0, -11.0, 'ship', 1, YL], ['k2', 0, -8.0, 'ship', 0, YL], ['k3', 0, 3.6, 'ship', 0, YL],
  ['h0', 0, 8.2, 'ship', 0, YL], ['h1', 0, 13.8, 'ship', 0, YL], ['hL', -3.3, 12.4, 'ship', 1, YL], ['hR', 3.3, 12.4, 'ship', 1, YL], ['h2', 0, 20.6, 'ship', 0, YL],
  ['hP1', -2.4, 22.0, 'ship', 1, YL], ['hP2', 2.4, 22.0, 'ship', 1, YL],
] : [];
const BRD_NODES = (V2ON ? BRD_SHIP_V2 : BRD_SHIP_OLD).concat([
  ['a1', -1.9, -6.18, 'air'], ['a2', -3.45, -6.18, 'air'], ['t1', -4.8, -6.18, 'air'],
  ['u0', -6.6, -6.18, 'tug'], ['u1', -7.2, -3.1, 'tug', 1], ['u2', -9.6, -5.8, 'tug'], ['u3', -9.0, -3.1, 'tug', 1], ['u4', -10.9, -7.6, 'tug', 1], ['u5', -9.6, -7.9, 'tug'],
  ['m0', -9.6, -9.0, 'tug'], ['m1', -8.0, -10.8, 'tug'], ['m2', -8.0, -12.5, 'tug'], ['m3', -12.0, -9.4, 'tug', 1], ['m4', -12.0, -12.4, 'tug', 1],
  ['b0', -8.0, -13.8, 'tug'], ['b1', -9.5, -14.6, 'tug'], ['b2', -12.0, -14.8, 'tug', 1], ['b3', -6.9, -15.2, 'tug', 1],
]);
const BRD_EDGES_SHIP = V2ON ? 'c3-a1 c3-f0 c3-f1 f1-sb f1-f2 sb-su su-sq sq-q1 q1-p1 p1-v1 v1-ck su-r1 sq-r1 r1-r2 f2-k1 k1-kL k1-kR k1-k2 k2-kL k2-kR k2-k3 k3-h0 h0-h1 h1-hL h1-hR h1-h2 h2-hP1 h2-hP2 '
  : 'l0-c1 l0-sf sf-st st-d1 d1-d2 d2-d3 d3-ck d1-dd dd-rd rd-rr l0-e1 e1-e2 c1-c2 c1-g1 c1-s1 c2-c3 c3-c4 c3-a1 c4-h0 h0-hL h0-hR h0-h1 hL-hP1 hR-hP2 h1-hP1 h1-hP2 h1-h2 h2-h3 h3-hA1 h3-hA2 ';
const BRD_EDGES = BRD_EDGES_SHIP +
  'a1-a2 a2-t1 t1-u0 u0-u1 u0-u2 u0-u5 u1-u3 u2-u3 u2-u4 u2-u5 u4-u5 u5-m0 m0-m1 m0-m3 m1-m2 m3-m4 m4-m2 m2-b0 b0-b1 b0-b3 b1-b2';
const BRD_NI = Object.fromEntries(BRD_NODES.map((n, i) => [n[0], i]));
const BRD_NAV = (() => {
  const nodes = BRD_NODES.map(([id, x, z, zone, cover, y = 1.25]) => { const l = V(x, y, z); if (zone !== 'ship') l.add(AL_OFF); return { id, l, w: l.clone(), zone, cover: !!cover }; });
  const adj = nodes.map(() => []);
  for (const e of BRD_EDGES.split(' ')) { const [a, b] = e.split('-').map(k => BRD_NI[k]); adj[a].push(b); adj[b].push(a); }
  return { nodes, adj };
})();
function bdNavPlace() { for (const n of BRD_NAV.nodes) n.w.copy(n.l).add(SHIP.position); FOOT.nav = BRD_NAV; }
const BRD_OA = V();   // the airlock frame's origin in the world, set by bdWorld
const bdW = (x, y, z) => V(x, y, z).add(SHIP.position).add(AL_OFF);
const bdL = p => _bc.copy(p).sub(SHIP.position).sub(AL_OFF);
const _bs = V(), bdS = p => _bs.copy(p).sub(SHIP.position);

// ---------- the walkable world while boarding: the ship's own (05 walkWorld), the tube, the tug ----------
function bdWorld() {
  const A_ = SH.al, c0 = S.clamped, io = A_ ? A_.inner.open : 0, oo = A_ ? A_.outer.open : 0;
  S.clamped = true; if (A_) { A_.inner.open = BRD.innerK > .85 ? 1 : 0; A_.outer.open = BRD.tube > .98 && (A_.outer.k || 0) > .95 ? 1 : 0; }
  let W; try { W = walkWorld(); } finally { S.clamped = c0; if (A_) { A_.inner.open = io; A_.outer.open = oo; } }
  const o = BRD_OA.copy(SHIP.position).add(AL_OFF);
  if (BRD.tube > .98) {
    W.A.push({ o, x0: -5.95, x1: -3.3, z0: -6.75, z1: -5.6, h: 1.25 });
    W.B.push({ o, x0: -5.95, x1: -3.75, z0: -7.0, z1: -6.75, y0: 1.24, y1: 3.5 }, { o, x0: -5.95, x1: -3.75, z0: -5.6, z1: -5.35, y0: 1.24, y1: 3.5 });
    if (BRD.tugHatch < .9) W.B.push({ o, x0: -5.9, x1: -5.62, z0: -6.75, z1: -5.6, y0: 1.24, y1: 3.3 });
  }
  if (BRD.docked) {
    W.A.push({ o, x0: -13.3, x1: -5.9, z0: -16.9, z1: -2.4, h: 1.25 });
    for (const b of BRD_SOL) W.B.push({ o, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });
  }
  for (const l of LOOT) if (l.where === 'tug') { const p = _ba.copy(l.g.position); const s = l.kind === 'cargo' ? .52 : .45;
    W.B.push({ o, x0: p.x - s, x1: p.x + s, z0: p.z - s, z1: p.z + s, y0: p.y, y1: p.y + 1.1 }); }
  return W;
}

// ---------- the 06m airlock: drive its cycle, hold its inner door while our tube is on it ----------
function bdAirlock(dt) {
  if (!BRD.alHold || !SH.al) return;
  const A_ = SH.al; A_.inner.open = BRD.innerK;
  const k = smooth(BRD.innerK); for (const l of A_.inner.leaves) l.position.z = l.userData.z + l.userData.dir * .56 * k;
  if (BRD.tube > .98 && typeof AL !== 'undefined' && AL.st === 'out') AL.p = 98;   // the tube holds air: the lock reads near full pressure
}
if (typeof alTick === 'function') { const alTick0 = alTick; alTick = function (dt) { alTick0(dt); bdAirlock(dt); }; }
function bdCycle() { if (typeof alCycle === 'function') return alCycle('auto'); if (SH.al) { SH.al.outer.k = 1; } return true; }
function bdLockOut() { return typeof AL === 'undefined' ? true : AL.st === 'out' && SH.al && (SH.al.outer.k || 0) > .95; }

// ---------- phases ----------
function bdActive() { return !!BRD.ph && BRD.ph !== 'done'; }
function bdHold() { return bdActive(); }
// the tug while it is ours to deal with: drifting with its engines off after giving up, or clamped to our lock
function bdPirTick(p, dt) {
  if (p !== PIRS[0] || !bdActive()) return false;
  if (p.st === 'docked') { p.t += dt; return true; }
  if (p.st === 'yield') { p.t += dt; p.vel.multiplyScalar(Math.exp(-dt * .8)); p.pos.addScaledVector(p.vel, dt); for (const e of p.eng) e.visible = false; return true; }
  return false;
}
function bdOwns(p) { return bdActive() && p === PIRS[0] && (BRD.ph !== 'offer' || p.st === 'yield'); }
function bdSetup() {
  if (BRD.setup) return; BRD.setup = true;
  if (typeof WHO !== 'undefined') Object.assign(WHO, { pirK: 'КРЮК · «ЖАДНЫЙ»', pirM: 'МОТЫЛЬ · «ЖАДНЫЙ»', pirG: 'ГВОЗДЬ · «ЖАДНЫЙ»' });
}
function bdLog(s) { BRD.log.push({ t: +now.toFixed(2), s }); }
// the outcome of the space fight (06j cmbBoardingHook)
function bdOnOutcome(res) {
  if (!res.next) { if (!bdActive()) S.boarding = null; return; }
  if (bdActive()) { if (S.boarding) S.boarding.outcome = res.outcome; return; }
  S.boarding = { kind: res.next, at: now, pending: true, state: 'offered', result: '', outcome: res.outcome };
  if (res.outcome === 'win') bdOffer();
}
function bdOffer() {
  bdSetup();
  const tug = PIRS[0];
  if (!tug || !pirAlive(tug)) { S.boarding.pending = false; S.boarding.state = 'gone'; return; }
  BRD.kind = 'attack'; BRD.ph = 'offer'; BRD.t = 0; BRD.offerT = CMB.sim ? 7.5 : 20; BRD.wasDis = tug.st === 'disabled';
  if (!BRD.wasDis) { tug.st = 'yield'; tug.t = 0; later(1.2, () => { if (BRD.ph === 'offer') radio('pirB', 'Всё, всё! Глушу движки. Стыкуйся, забирай своё, только без стрельбы.'); }); }
  later(2.6, () => { if (BRD.ph === 'offer') { radio('self', '«Жадный» без хода. Можно пристыковаться к ним и забрать, что награбили. K: стыковка.'); say('K: стыковка к «Жадному». Не нажмёшь: коридор вернётся'); } });
  bdLog('offer');
}
function bdAccept() {
  if (BRD.ph !== 'offer') return false;
  const tug = PIRS[0];
  BRD.ph = 'dock'; BRD.t = 0; S.boarding.pending = false; S.boarding.state = 'docking';
  BRD.O.copy(SHIP.position); BRD.Q0.copy(SHIP.quaternion); BRD.tug0.copy(tug.pos); BRD.tugQ0.copy(tug.g.quaternion);
  const d = tug.pos.distanceTo(_ba.copy(BRD_TUG.c).add(SHIP.position));
  BRD.dockDur = clamp(d / 150, 5, 12); BRD.frozen = true;
  tug.st = 'docked'; tug.vel.set(0, 0, 0);
  radio('self', 'Иду на стыковку. Захваты на шлюз один, по левому борту.'); play('click');
  bdLog('accept'); return true;
}
function bdDecline(why) {
  if (BRD.ph !== 'offer') return;
  BRD.ph = 'done'; S.boarding.pending = false; S.boarding.state = 'declined';
  const tug = PIRS[0]; if (tug.st === 'yield') { tug.st = 'leave'; tug.t = 0; radio('pirB', 'Не хочешь — как хочешь. Бывай, К-12.'); }
  bdLog('decline ' + (why || ''));
}
// the engine is out and the tug is on our lock (06j cmbLose)
function bdDefense() {
  bdSetup();
  const tug = PIRS[0];
  BRD.kind = 'defense'; BRD.ph = 'dock'; BRD.t = 0; CMB.ph = 'board';
  S.boarding = { kind: 'wave3:boarding-defense', at: now, pending: false, state: 'docking', result: '' };
  BRD.O.copy(SHIP.position); BRD.Q0.copy(SHIP.quaternion); BRD.tug0.copy(tug.pos); BRD.tugQ0.copy(tug.g.quaternion); BRD.wasDis = false;
  BRD.dockDur = clamp(tug.pos.distanceTo(_ba.copy(BRD_TUG.c).add(SHIP.position)) / 60, 3, 6); BRD.frozen = true;
  tug.st = 'docked'; tug.vel.set(0, 0, 0);
  for (const q of PIRS) if (q !== tug && pirAlive(q) && q.st !== 'disabled') { q.st = 'leave'; q.t = 0; }
  radio('pirB', 'Захваты на шлюзе. Открывай, К-12. Не откроешь — сами откроем.');
  later(2.5, () => { if (BRD.kind === 'defense' && bdActive()) radio('self', 'Они идут на абордаж. ПП под креслом. F: встать.'); });
  play('warn'); bdLog('defense'); return true;
}
// the clamps bite: the tube runs out
function bdDocked() {
  BRD.ph = 'tube'; BRD.t = 0; BRD.docked = true; BRD.alHold = true; BRD.innerK = 0;
  play('clamp'); SHAKE = Math.max(SHAKE, .8);
  bdNavPlace(); bdLootHome();
  for (const m of BRD_CREW) { m.st = 'off'; m.g.visible = false; }
  S.boarding.state = 'docked';
  // the tug's shell keeps the sun out of its rooms: it joins the sun's shadow pass while docked
  if (typeof SUNSH !== 'undefined' && SUNSH.on) { SUNSH.others = SUNSH.others.filter(o => !BRD_SHELL.includes(o)); for (const m of BRD_SHELL) m.castShadow = true; if (PIRS[0]) PIRS[0].g.castShadow = true; SUNSH.last.elements[12] += 1; }
  if (BRD.kind === 'attack') { radio('self', 'Есть стыковка. Рукав пошёл. F: встать, к шлюзу.'); bdCrewAttack(); }
  else radio('pirB', 'Ломай шлюз.');
  bdLog('docked');
}
function bdCrewPut(m, node, st, zones) {
  const n = BRD_NAV.nodes[BRD_NI[node]]; m.pos.copy(n.w); m.lastSeen.copy(n.w); m.lastSeenAt = -99; m.hp = m.hp0; m.alert = false; m.sees = false; m.retreated = false; m.path = []; m.goalN = -1; m.burst = 0; m.token = false;
  m.reloadT = 0; m.fireCd = 1; m.flinch = 0; m.fall = 0; m.st = st; m.idle = 'stand'; m.zones = zones; m.g.visible = true; m.mag = 1; m.busy = false; m.onArrive = null; m.faceYaw = undefined; m.hips.position.y = .93;
}
function bdCrewAttack() {
  const Z = ['tug', 'air'];
  bdCrewPut(BRD_MAN.bos, 'b2', 'idle', Z); BRD_MAN.bos.yaw = -Math.PI / 2;
  bdCrewPut(BRD_MAN.gvozd, 'b3', 'idle', Z); BRD_MAN.gvozd.yaw = 0;
  bdCrewPut(BRD_MAN.kryuk, 'm4', 'idle', Z); BRD_MAN.kryuk.yaw = -Math.PI / 4;
  bdCrewPut(BRD_MAN.motyl, 'u3', 'idle', Z); BRD_MAN.motyl.yaw = -Math.PI / 2 - .4;
  if (BRD.wasDis) BRD_MAN.motyl.hp = 30;   // hurt when their engines blew
  BRD.crew = BRD_CREW.slice();
}
function bdCrewDefense() {
  const Z = ['ship', 'air', 'tug'];
  bdCrewPut(BRD_MAN.bos, 'a2', 'idle', Z); bdCrewPut(BRD_MAN.kryuk, 't1', 'idle', Z); bdCrewPut(BRD_MAN.gvozd, 'u0', 'idle', Z);
  for (const m of [BRD_MAN.bos, BRD_MAN.kryuk, BRD_MAN.gvozd]) { m.yaw = -Math.PI / 2; m.busy = true; }
  BRD_MAN.kryuk.pos.z += .2; BRD_MAN.gvozd.pos.z -= .2;
  bdCrewPut(BRD_MAN.motyl, 'u2', 'idle', ['tug', 'air']); BRD_MAN.motyl.yaw = -Math.PI / 2; BRD_MAN.motyl.canYield = true;
  BRD.crew = [BRD_MAN.bos, BRD_MAN.kryuk, BRD_MAN.gvozd];
}
// the inner door is through: the captain goes for the seat, the other two for our pallets
function bdBoardersGo() {
  const B_ = BRD_MAN.bos, K_ = BRD_MAN.kryuk, G_ = BRD_MAN.gvozd;
  const go = (m, node, arrive) => { m.busy = false; if (m.st === 'idle' || m.st === 'goto') { m.st = 'goto'; fmGo(m, BRD_NI[node]); m.onArrive = arrive; } };
  go(B_, 'ck', m => { m.faceYaw = 0; if (P.mode === 'seat' && bdActive()) { radio('pirB', 'Сиди смирно, капитан. Руки с ручки.'); later(1.0, () => { if (P.mode === 'seat' && bdActive() && B_.st !== 'down' && B_.st !== 'yield') bdKo('captain'); }); } else fmAlert(m, 'hear'); });
  B_.walk = 2.8;
  go(K_, 'hP1', m => { m.idle = 'rig'; m.faceYaw = Math.PI; });
  go(G_, 'hP2', m => { m.idle = 'rig'; m.faceYaw = Math.PI; });
  radio('pirK', 'Дверь прошли! Боцман — в рубку, мы к платформам.');
  bdLog('boarders in');
}
function bdStand() {
  if (!bdActive() || P.mode !== 'seat' || BRD.ph === 'offer' || BRD.ph === 'dock' || BRD.ph === 'ko' || BRD.ph === 'undock') return false;
  footEnter(SHIP.localToWorld(_ba.set(0, 1.25, -12.5).add(CK_OFF)), Math.PI, -.05);
  if (BRD.kind === 'defense' && FOOT.shots === 0) say('ПП-7 из-под кресла. ЛКМ огонь, ПКМ прицел, R перезарядка, Tab браслет');
  BRD.kctx = false; return true;
}
function bdSit() {
  if (!FOOT.on || FOOT.down) return false;
  if (bdS(P.pos).distanceTo(_bb.set(0, 1.25, -13.2).add(CK_OFF)) > 1.9) return false;
  footExit(); P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = SEAT_REST; SEATMOVE.from.copy(camera.position); SEATMOVE.q.copy(camera.quaternion); SEATMOVE.t = 0; play('seat');
  if (BRD.docked && (BRD.ph === 'clear' || BRD.ph === 'fight' || BRD.ph === 'tube' || BRD.ph === 'cut')) {
    const aboard = BRD_CREW.some(m => (m.st === 'fight' || m.st === 'idle' || m.st === 'goto') && bdL(m.pos).x > -5.6);
    if (aboard) { say('На борту чужие: отстыковаться нельзя'); play('deny'); return true; }
    if (BRD.kind === 'attack' && BRD.ph !== 'clear' && BRD_CREW.some(m => m.st === 'fight' || m.st === 'idle')) radio('self', 'Ухожу. Пусть дальше сами.');
    bdUndock();
  }
  return true;
}
function bdUndock() {
  BRD.ph = 'undock'; BRD.t = 0; BRD.innerK = Math.min(BRD.innerK, 1);
  if (typeof AL !== 'undefined' && AL.st === 'out') bdCycle();
  radio('self', 'Отстыковка. Рукав убираю.');
  S.boarding.state = 'undocking'; bdLog('undock');
}
function bdFinish() {
  for (const l of LOOT) if (l.where === 'moving') bdLootIn(l);   // a sled still on its way when the tube comes in lands now
  BRD.ph = 'done'; BRD.docked = false; BRD.alHold = false; BRD.frozen = false; BRD.tube = 0; BRD.innerK = 0; BRD_INT.visible = false;
  BRD.tubeG.scale.x = .02;
  for (const m of BRD_CREW) { m.st = 'off'; m.g.visible = false; }
  for (const l of BRD.lights) l.intensity = 0;
  const tug = PIRS[0];
  if (tug && tug.st === 'docked') {
    if (BRD.wasDis && BRD.kind === 'attack') { tug.st = 'disabled'; tug.spin.set(.02, .03, .01); tug.vel.set(-6, 0, 0).applyQuaternion(SHIP.quaternion); }
    else { tug.st = 'leave'; tug.t = 0; tug.fwd.set(-1, 0, 0); tug.vel.set(-20, 0, 0); }
    tug.g.visible = true;
  }
  if (typeof SUNSH !== 'undefined' && SUNSH.on) { for (const m of BRD_SHELL) m.castShadow = false; SUNSH.last.elements[12] += 1; }
  if (S.boarding) { S.boarding.state = 'done'; S.boarding.result = S.boarding.result || (BRD.kind === 'attack' ? 'looted' : 'repelled'); }
  FOOT.nav = null; bdLog('done');
}
// who is still in it: the boarding party, and anyone else of theirs who joined the shooting
function bdCrewLeft() { return FOOT.men.filter(m => BRD.crew.includes(m) ? (m.st === 'fight' || m.st === 'idle' || m.st === 'goto') : m.st === 'fight').length; }
function bdEvent(kind, m) {
  if (kind === 'ko') return bdKo('shot');
  if ((kind === 'down' || kind === 'yield') && BRD.ph === 'fight' && !bdCrewLeft()) bdClear();
}
function bdClear() {
  BRD.ph = 'clear'; BRD.t = 0;
  if (BRD.kind === 'attack') {
    S.boarding.state = 'clear'; radio('self', 'Чисто. На «Жадном» больше никого.');
    later(1.5, () => say('E по ящику: магнитная метка, ящик сам пойдёт в наш трюм. Потом в кресло: отстыковка'));
  } else {
    S.boarding.state = 'repelled'; S.boarding.result = 'repelled';
    WEAR.push({ t: now, mod: 'boarding', dmg: 0, h: 1, src: 'абордаж отбит: ' + BRD.crew.filter(m => m.st === 'down').length + ' лежат, ' + BRD.crew.filter(m => m.st === 'yield').length + ' сдались' });
    cmbEnd('repelled');
    later(2, () => say('Их буксир ещё на шлюзе: там их добыча. E по ящику — в наш трюм. Потом в кресло: отстыковка'));
  }
  bdLog('clear');
}
// knocked out: the screen goes black, they take part of the cargo (a pallet if two are aboard, else the loot, else money),
// you wake in the seat. No death screen: the run goes on, later and poorer.
function bdKo(why) {
  if (BRD.ph === 'ko' || !bdActive()) return;
  BRD.ph = 'ko'; BRD.koT = 0; BRD.ko = { why, what: '' }; FOOT.down = true; FOOT.fire = false;
  if (why === 'captain') play('thud');
  bdLog('ko ' + why);
}
function bdKoApply() {
  const inHold = PAL.filter(p => p.where === 'hold'), ours = LOOT.filter(l => l.where === 'hold' || l.where === 'moving');
  let what;
  if (inHold.length >= 2) { const p = inHold[inHold.length - 1]; if (p.g.parent) p.g.parent.remove(p.g); p.where = 'taken'; p.slot = -1; what = 'платформу ' + p.cs.map(c => c.id).join(', '); }
  else if (ours.length) { for (const l of ours) { l.where = 'taken'; l.g.visible = false; const e = S.loot.find(q => q.id === l.id); if (e) e.lost = now; } what = 'добычу с «Жадного»: ' + ours.length + ' шт.'; }
  else { const k = Math.min(250, Math.max(0, S.wallet || 0)); S.wallet = (S.wallet || 0) - k; what = k + ' кр со счёта'; }
  BRD.ko.what = what;
  WEAR.push({ t: now, mod: 'cargo', dmg: 0, h: 1, src: 'абордаж: оглушили, забрали ' + what });
  S.tAccept -= 180;   // three minutes lost on the clock of the run
  if (S.boarding) { S.boarding.state = 'ko'; S.boarding.result = 'ko'; S.boarding.lost = what; }
  // they go back to their tug and leave; the tube comes in, the lock shuts; you are put back in the seat
  for (const m of BRD_CREW) { m.st = 'off'; m.g.visible = false; }
  BRD.tube = 0; BRD.tubeG.scale.x = .02; BRD.innerK = 0; BRD.docked = false;
  if (typeof AL !== 'undefined') { AL.st = 'in'; AL.t = 0; AL.p = 101; if (SH.al) SH.al.outer.k = 0; }
  const tug = PIRS[0]; if (tug && pirAlive(tug)) { tug.st = 'leave'; tug.t = 0; tug.fwd.set(-1, 0, 0); tug.vel.set(-20, 0, 0); tug.g.visible = true; }
  footExit(); FOOT.down = false; P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = SEAT_REST; SEATMOVE.t = 1;
  FOOT.hp = 60; FOOT.armor = Math.max(FOOT.armor, 10);
  if (BRD.kind === 'defense') cmbEnd('lose'); else { CMB.ph = 'over'; CMB.overT = 0; }
  radio('pirB', 'Берём ' + what + ' и уходим. Живи, К-12.');
  bdLog('ko-apply ' + what);
}

// ---------- using things with E: a crate gets a mag tag, a magazine off a pirate, the seat ----------
function bdUse() {
  if (!FOOT.on || FOOT.down) return false;
  const fw = _ba.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  if (BRD.ph === 'clear' || (BRD.kind === 'defense' && BRD.ph === 'done')) {
    let best = null, bd = 1.9;
    for (const l of LOOT) { if (l.where !== 'tug') continue; const p = l.g.getWorldPosition(_bb); const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); const dot = ((p.x - P.pos.x) * fw.x + (p.z - P.pos.z) * fw.z) / Math.max(d, 1e-3); if (d < bd && (dot > .2 || d < 1.1)) { bd = d; best = l; } }
    if (best) return bdTag(best);
  }
  for (const m of BRD_CREW) if (m.st === 'down' && m.mag && m.pos.distanceTo(P.pos) < 1.6) { m.mag = 0; FOOT.mags++; play('locker'); say('Магазин с пирата: ' + FOOT.mags + ' запасных'); return true; }
  if (bdS(P.pos).distanceTo(_bb.set(0, 1.25, -13.2).add(CK_OFF)) < 1.9) return bdSit();
  if (BRD.ph === 'fight' && LOOT.some(l => l.where === 'tug' && l.g.getWorldPosition(_bb).distanceTo(P.pos) < 1.9)) { say('Сначала зачистить буксир'); play('deny'); }
  return false;
}
function bdTag(l) {
  const used = LOOT.filter(q => q.where === 'hold' || q.where === 'moving').map(q => q.slot);
  const slot = LOOT_SPOTS.findIndex((s, i) => !used.includes(i)); if (slot < 0) { say('В трюме нет места'); return false; }
  const p = l.g.getWorldPosition(_bb), from = fmNear(p, ['tug']), path = fmPath(from, BRD_NI.h0) || [];
  const sp = LOOT_SPOTS[slot];
  // the sled's path, in BRD_INT's frame (the airlock's): the graph's nodes, then the spot in the hold
  l.path = path.map(i => BRD_NAV.nodes[i].l.clone()).concat([V(sp[0] * .6, LOOT_Y + .01, sp[1]), V(sp[0], LOOT_Y + sp[2], sp[1])]).map(q => q.sub(AL_OFF)); l.pi = 0;
  l.where = 'moving'; l.slot = slot; l.g.position.y = 1.24 + .12;
  play('mag'); say('Метка на «' + l.name + '»: пошёл в трюм К-12'); bdLog('tag ' + l.id);
  return true;
}
function bdLootTick(dt) {
  for (const l of LOOT) {
    if (l.where !== 'moving' || !l.path) continue;
    const g = l.g, tgt = l.path[l.pi];
    if (!tgt) continue;
    const dx = tgt.x - g.position.x, dz = tgt.z - g.position.z, d = Math.hypot(dx, dz), sp = 2.4 * dt;
    g.position.y = lerp(g.position.y, (l.pi === l.path.length - 1 ? tgt.y : tgt.y - .01) + .12 + Math.sin(now * 3 + l.at[0]) * .02, 1 - Math.exp(-dt * 4));
    if (d < sp + .02) { g.position.x = tgt.x; g.position.z = tgt.z; if (++l.pi >= l.path.length) bdLootIn(l); }
    else { g.position.x += dx / d * sp; g.position.z += dz / d * sp; g.rotation.y = lerp(g.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 3)); }
  }
}
function bdLootIn(l) {
  const sp = LOOT_SPOTS[l.slot];
  SHIP.add(l.g); l.g.position.set(sp[0], LOOT_Y + sp[2], sp[1]); l.g.rotation.set(0, 0, 0);
  l.where = 'hold'; l.path = null;
  S.loot.push({ id: l.id, name: l.name, kind: l.kind, src: '«Жадный»', t: +now.toFixed(1), value: l.value, slot: l.slot });
  play('clunk', SHIP.localToWorld(_bb.set(sp[0], LOOT_Y + .4, sp[1])));
  say(l.name + ': в трюме К-12'); bdLog('in ' + l.id);
}

// ---------- every frame, from the end of combatFrame (06j) ----------
function boardFrame(dt) {
  if (!BRD.ph) return;
  if (BRD.ph === 'done') { footFxTick(dt); return; }
  BRD.t += dt;
  const tug = PIRS[0];
  if (BRD.ph === 'offer') {
    if (BRD.t > BRD.offerT) bdDecline('time');
    return;
  }
  // the freighter held still and level; the tug's pose follows the phase
  if (BRD.frozen) {
    SH.vel.set(0, 0, 0); if (SH.ang) SH.ang.set(0, 0, 0); STICK.x = STICK.y = 0; FIRE.down = false; K.KeyW = K.KeyS = false;
    if (S.interdict) S.interdict.charge = 0;
    SHIP.position.copy(BRD.O);
    const k = BRD.ph === 'dock' ? smooth(clamp(BRD.t / BRD.dockDur, 0, 1)) : 1;
    SHIP.quaternion.slerpQuaternions(BRD.Q0, _bq.identity(), k); SHIP.updateMatrixWorld();
    if (tug && (tug.st === 'docked')) {
      _ba.copy(BRD_TUG.c).add(SHIP.position);
      if (BRD.ph === 'dock') { tug.pos.lerpVectors(BRD.tug0, _ba, k); tug.g.quaternion.slerpQuaternions(BRD.tugQ0, BRD_TUG.q, k); }
      else if (BRD.ph === 'undock' && BRD.t > 2.5) { tug.pos.copy(_ba).x -= (BRD.t - 2.5) * 2; }
      else { tug.pos.copy(_ba); tug.g.quaternion.copy(BRD_TUG.q); }
      tug.vel.set(0, 0, 0); for (const e of tug.eng) e.visible = BRD.ph === 'dock';
    }
    if (P.mode === 'seat') placeCamera(0);
  }
  BRD_INT.position.copy(SHIP.position).add(AL_OFF); BRD_INT.quaternion.identity();
  BRD_INT.visible = BRD.docked || BRD.ph === 'undock';
  if (BRD.ph === 'dock' && BRD.t >= BRD.dockDur) bdDocked();
  else if (BRD.ph === 'tube') {
    BRD.tube = clamp(BRD.t / 1.6, 0, 1);
    if (BRD.t > 1.6 && !BRD.cycled) { BRD.cycled = true; bdCycle(); if (BRD.kind === 'defense') radio('pirK', 'Замок шлюза ломаю, сейчас сбросит.'); }
    if (BRD.cycled && bdLockOut()) {
      BRD.cycled = false;
      if (BRD.kind === 'attack') { BRD.ph = 'fight'; BRD.t = 0; S.boarding.state = 'fight'; BRD.tugHatch = 0; }
      else { BRD.ph = 'cut'; BRD.t = 0; BRD.cutT = 0; bdCrewDefense(); S.boarding.state = 'cut'; radio('pirB', 'Режь дверь.'); }
    }
  } else if (BRD.ph === 'cut') {
    BRD.cutT += dt;
    if (Math.random() < dt * 14) { const p = bdW(-1.0, 1.6 + Math.random() * 1.4, BRD_ALZ - .5 + Math.random()); footPuff(p, 0xffd27a, .18, .12); if (Math.random() < .3) footSfx('cut', p); }
    if (BRD.cutT > 3.5) { BRD.ph = 'fight'; BRD.t = 0; S.boarding.state = 'fight'; bdBoardersGo(); play('door', bdW(-.8, 2.2, BRD_ALZ)); }
  } else if (BRD.ph === 'undock') {
    const hatchShut = !SH.al || (SH.al.outer.k || 0) < .05;
    if (hatchShut) BRD.tube = Math.max(0, BRD.tube - dt / 1.4);
    if (BRD.tube <= 0 && BRD.t > 2) { BRD.docked = false; if (BRD.t > 3.2) bdFinish(); }
  }
  BRD.tubeG.scale.x = Math.max(.02, BRD.tube);
  // the tug's own hatch: open while the tube is on (they are not going anywhere)
  BRD.tugHatch = clamp(BRD.tugHatch + ((BRD.tube > .98 && bdLockOut() && BRD.ph !== 'undock') ? 1 : -1) * dt / .9, 0, 1);
  BRD.hatchG.position.z = -6.175 + smooth(BRD.tugHatch) * 1.18;
  BRD.lit = clamp(BRD.lit + (BRD_INT.visible ? 1 : -1) * dt, 0, 1);
  for (const l of BRD.lights) l.intensity = l.userData.k * BRD.lit * (l.color.r > .9 && l.color.g < .4 ? .7 + .3 * Math.sin(now * 5) : 1);
  // the ship's doors and the inner airlock door: open for you on foot, for a pirate, for a crate on its sled
  const near = (x, z, r) => { const pts = []; if (FOOT.on) pts.push(P.pos); for (const m of BRD_CREW) if (m.st !== 'off' && m.st !== 'down') pts.push(m.pos); for (const l of LOOT) if (l.where === 'moving') pts.push(l.g.position.clone().add(BRD_INT.position));
    return pts.some(p => { const l = bdL(p); return Math.abs(l.x - x) < r && Math.abs(l.z - z) < 2.3; }); };
  SH.doors.forEach((d, i) => {
    const want = near(0, d.z, 1.7) ? 1 : 0;
    if (want !== (d.bdWant || 0)) { d.bdWant = want; if (want || d.open > .02) play('door', SHIP.localToWorld(_bb.set(0, 1.6, d.z))); }
    // lifeTick (06b) opens doors for P.mode 'walk' only and runs before this: the door keeps its own state here
    if (FOOT.on || BRD.crew.some(m => m.st !== 'off')) { d.bdK = clamp((d.bdK === undefined ? d.open : d.bdK) + (want ? 1 : -1) * dt * 2.6, 0, 1); d.open = d.bdK; const k = smooth(d.open); for (const l of d.leaves) l.position.x = l.userData.s * .74 * k; }
    else d.bdK = undefined;
  });
  { const allow = BRD.alHold && bdLockOut() && BRD.tube > .98 && BRD.ph !== 'cut' && BRD.ph !== 'undock' && BRD.ph !== 'ko';
    const want = allow && near(-.8, BRD_ALZ, 2.8) ? 1 : 0;
    if (want !== (BRD.innerW || 0)) { BRD.innerW = want; play('door', bdW(-.8, 2.2, BRD_ALZ)); }
    BRD.innerK = clamp(BRD.innerK + (want ? 1 : -1) * dt * 2.4, 0, 1); }
  // the world, you, them
  FOOT.W = bdWorld();
  if (BRD.ph === 'ko') bdKoTick(dt);
  else {
    if (FOOT.on) footTick(dt);
    footMenTick(dt);
    if (BRD.kind === 'defense' && BRD.ph === 'clear') { const mo = BRD_MAN.motyl; if (mo.st === 'idle' && fmSee(mo)) fmYield(mo); }
    if (BRD.kind === 'attack' && BRD.ph === 'fight' && FOOT.on && bdL(P.pos).x < -6.2) for (const m of BRD_CREW) if (m.st === 'idle' && m.pos.distanceTo(P.pos) < 9 && fmSee(m)) fmAlert(m, 'spot');
  }
  for (const m of BRD_CREW) { const l = bdS(m.pos); m.lx = l.x; m.lz = l.z; }   // for the bracelet's plan, ship frame
  bdLootTick(dt);
  footFxTick(dt);
  // the tug's outside is not drawn while you look from the lock, the tube or its inside (its hull would close the hatch)
  if (tug) { const c = bdL(camera.position); tug.g.visible = !(BRD.docked && c.x < .9 && c.z > -17.5 && c.z < -1.8 && (c.x < -.5 || Math.abs(c.z - BRD_ALZ) < 1.6)) && tug.st !== 'gone'; }
  // the hands, the screen
  // nothing from the seat or the old hands while the gun is up (the cup is a camera child)
  { const k = FOOT.on ? 1e-4 : 1; if (FOOT.on) FOCUS = null; CUPH.scale.setScalar(k); }
  FOOT.prompt = bdPrompt();
  if (!TEST) {
    $('charge').style.display = bdActive() ? 'none' : '';
    if (FOOT.on && hud.mode === 'foot' && !BRD.kctx) { BRD.kctx = true; $('kctx').innerHTML = '<b>WASD</b> идти <b>Shift</b> бегом <b>ЛКМ</b> огонь <b>ПКМ</b> прицел <b>R</b> перезарядка <b>E</b> взять, кресло <b>Tab</b> браслет'; }
    footHud(dt);
  }
}
function bdKoTick(dt) {
  BRD.koT += dt;
  FOOT.black = clamp(BRD.koT < 3.5 ? BRD.koT / 1.2 : 1 - (BRD.koT - 3.5) / 1.5, 0, 1);
  FOOT.blackTxt = BRD.koT > 1.4 && BRD.koT < 3.6 ? '…' : '';
  if (BRD.koT > 1.5 && !BRD.ko.applied) { BRD.ko.applied = true; bdKoApply(); }
  if (BRD.koT > 3.5 && !BRD.ko.woke) { BRD.ko.woke = true; radio('self', 'Очнулся в кресле. Голова гудит. Их буксир уходит. Забрали ' + BRD.ko.what + '.'); say('Оглушили. Пираты забрали ' + BRD.ko.what + '. Рейс продолжается'); }
  if (BRD.koT > 5) { FOOT.black = 0; FOOT.blackTxt = ''; bdFinish(); if (S.boarding) S.boarding.result = 'ko'; }
  if (BRD.koT < 1.5) { FOOT.trauma = .5; if (FOOT.on) footCamera(dt); }
}
function bdPrompt() {
  if (!FOOT.on || FOOT.down) return '';
  if (BRD.ph === 'clear' || (BRD.kind === 'defense' && BRD.ph === 'done')) for (const l of LOOT) if (l.where === 'tug' && l.g.getWorldPosition(_bb).distanceTo(P.pos) < 1.9) return 'E: магнитная метка, в трюм К-12';
  for (const m of BRD_CREW) if (m.st === 'down' && m.mag && m.pos.distanceTo(P.pos) < 1.6) return 'E: снять магазин';
  if (bdS(P.pos).distanceTo(_bb.set(0, 1.25, -13.2).add(CK_OFF)) < 1.9) return BRD.docked ? 'E: в кресло, отстыковка' : 'E: в кресло';
  return '';
}

// ---------- the task line, the hologram, the wristband plan ----------
function bdObjective() {
  if (!bdActive()) return null;
  const s = 'перехват · абордаж', n = bdCrewLeft(), seat = SHIP.localToWorld(BRD_SEAT.clone().setY(BRD_SEAT.y + .75)), lock = SHIP.localToWorld(V(-2.0, 2.2, BRD_ALZ).add(AL_OFF));
  const lootLeft = LOOT.filter(l => l.where === 'tug'), nearL = lootLeft[0] ? lootLeft[0].g.getWorldPosition(V()).add(V(0, 1, 0)) : null;
  if (BRD.ph === 'offer') return { s, t: '«Жадный» сдался. K: стыковка', i: 'Забрать то, что они награбили. Через ' + Math.max(0, Math.ceil(BRD.offerT - BRD.t)) + ' с коридор вернётся', at: PIRS[0].pos };
  if (BRD.ph === 'ko') return { s, t: 'Оглушили', i: '', at: null };
  if (BRD.ph === 'dock') return { s, t: BRD.kind === 'attack' ? 'Стыковка с «Жадным»' : 'Пираты стыкуются к шлюзу', i: BRD.kind === 'attack' ? 'Захваты на шлюз 1' : 'Двигатель выбит. Готовься встречать', at: null };
  if (BRD.ph === 'undock') return { s, t: 'Отстыковка', i: 'Рукав убирается, коридор сейчас вернётся', at: null };
  if (BRD.ph === 'clear') {
    if (lootLeft.length) return { s, t: 'Добыча: ' + lootLeft.length + ' в их трюме', i: 'E по ящику: метка, сам пойдёт в трюм К-12. Или в кресло: отстыковка', at: FOOT.on ? nearL : null };
    return { s, t: 'В кресло: отстыковка', i: P.mode === 'seat' ? 'E у кресла' : 'E у кресла. В трюме: ' + LOOT.filter(l => l.where === 'hold').length + ' с «Жадного»', at: P.mode === 'seat' ? null : seat };
  }
  if (BRD.kind === 'attack') {
    if (P.mode === 'seat') return { s, t: 'F: встать, к шлюзу 1', i: BRD.ph === 'tube' ? 'Рукав выдвигается, шлюз выравнивает давление' : 'Шлюз по левому борту, в середине коридора', at: null };
    if (bdL(P.pos).x > -5.6) return { s, t: 'Через шлюз на «Жадный»', i: 'ЛКМ огонь, ПКМ прицел, R перезарядка, Tab браслет', at: lock };
    return { s, t: 'Зачистить «Жадный»: на борту ' + n, i: 'Трюм, камбуз, мостик. Раненые отходят — не дай им перегруппироваться', at: null };
  }
  if (P.mode === 'seat') return { s, t: 'Абордаж! F: встать', i: BRD.ph === 'fight' ? 'Они уже в корабле' : 'Режут внутреннюю дверь шлюза', at: null };
  if (BRD.ph === 'fight') return { s, t: 'Выбить абордажников: ' + n, i: 'Двое у платформ в трюме, Боцман идёт в рубку', at: null };
  return { s, t: 'Держать шлюз', i: 'Режут внутреннюю дверь. ЛКМ огонь, ПКМ прицел', at: lock };
}
function bdHolo() {
  if (!bdActive()) return null;
  if (BRD.ph === 'offer') return { s: '«ЖАДНЫЙ» СДАЛСЯ · K: СТЫКОВКА · ' + Math.max(0, Math.ceil(BRD.offerT - BRD.t)) + ' с', col: '#7fd8a0' };
  if (BRD.kind === 'defense') return { s: 'АБОРДАЖ · ШЛЮЗ 1 · F: ВСТАТЬ', col: '#ff7a5c' };
  return { s: BRD.ph === 'dock' ? 'СТЫКОВКА · ШЛЮЗ 1' : 'СТЫКОВКА ЕСТЬ · F: ВСТАТЬ', col: '#7fd8a0' };
}
function bdPlan() {
  if (!bdActive() && BRD.ph !== 'done') return null;
  const inTug = bdL(P.pos).x < -5.6, l = bdS(P.pos), o = AL_OFF;   // the plan is drawn in the ship's frame
  let ship = { name: 'К-12 · рубка, коридор, шлюз, трюм', x0: -4, x1: 4, z0: -16, z1: 12, rooms: [[-2.6, -16, 2.6, -11.5], [-.75, -11.5, .75, -2.2], [-3.3, -7.25, -.86, -5.12], [-3.3, -2.2, 3.3, 11.8]] };
  if (V2ON) {   // v2: the deck you are on, its rooms from 02s6 (and the lock on the lower deck)
    const up = l.y > (V2.D.low + V2.D.up) / 2, R = V2.R, rs = Object.values(R).filter(r => (r.y0 > 5) === up);
    ship = { name: up ? 'К-12 · верхняя палуба: мостик, каюты, машинное' : 'К-12 · нижняя палуба: шлюз, отсеки, трюм', x0: -6, x1: 6, z0: -49, z1: 35,
      rooms: rs.map(r => [-r.w, r.z0, r.w, r.z1]).concat(up ? [] : [[-3.48 + o.x, -7.25 + o.z, -.86 + o.x, -5.12 + o.z]]) };
  }
  const tugP = { name: '«Жадный» · трюм, камбуз, мостик', x0: -14 + o.x, x1: -3 + o.x, z0: -17.5 + o.z, z1: -1.5 + o.z, rooms: [[-13.3, -8.3, -5.9, -2.4], [-13.3, -13.1, -5.9, -8.3], [-13.3, -16.9, -5.9, -13.1], [-5.9, -6.75, -3.75, -5.6]].map(r => [r[0] + o.x, r[1] + o.z, r[2] + o.x, r[3] + o.z]) };
  const p = inTug ? tugP : ship;
  return Object.assign({}, p, { mx: l.x, mz: l.z, loot: LOOT.filter(q => q.where === 'tug').map(q => ({ x: q.at[0] + o.x, z: q.at[1] + o.z })).filter(q => inTug) });
}
function bdLootLine() { const n = LOOT.filter(l => l.where === 'hold').length; return n ? 'ДОБЫЧА В ТРЮМЕ: ' + n + ' из ' + LOOT.length : ''; }

// ---------- input (the page); the headless bot is in window.__boarding ----------
if (!TEST) {
  document.addEventListener('keydown', e => {
    if (!started || S.ended) return;
    if (e.code === 'KeyK' && BRD.ph === 'offer' && !e.repeat) { bdAccept(); return; }
    if (FOOT.on) {
      if (['KeyE', 'KeyR', 'KeyF', 'Tab', 'KeyG'].includes(e.code)) {
        e.preventDefault(); e.stopPropagation();
        if (e.repeat) return;
        if (e.code === 'KeyE') { if (!FOOT.wristOn) bdUse(); }
        else if (e.code === 'KeyR') footReload();
        else if (e.code === 'Tab') wristToggle();   // the one wristband of the game (06n)
        else if (e.code === 'KeyF') bdSit();
      }
    } else if (e.code === 'KeyF' && P.mode === 'seat' && bdActive() && !e.repeat) { if (bdStand()) { e.preventDefault(); e.stopPropagation(); } }
  }, true);
  addEventListener('mousedown', e => {
    if (!FOOT.on || !locked) return;
    if (e.button === 0) { if (!wristClick()) FOOT.fire = true; } else if (e.button === 2 && !FOOT.wristOn) FOOT.adsWant = true;   // with the band up the left button presses on it (06n)
    e.preventDefault(); e.stopPropagation();
  }, true);
  addEventListener('mouseup', e => { if (e.button === 0) FOOT.fire = false; else if (e.button === 2) FOOT.adsWant = false; }, true);
}

// ---------- checkpoints: ?start=board-win / board-lose ----------
function boardCheckpoint(cp) {
  if (!S.cor) return;
  startInterdict();
  const tug = PIRS[0], R = S.interdict.right, F = S.interdict.dir;
  if (cp === 'board-win') {
    tug.pos.copy(SHIP.position).addScaledVector(R, -140).addScaledVector(F, 60);
    for (const p of PIRS) if (p !== tug) p.pos.addScaledVector(F, 1);
    CMB.ph = 'fight'; CMB.fight0 = CMB.t;
    pirDisable(PIRS[1]);
    if (BRD.ph === 'offer') { bdAccept(); BRD.dockDur = .05; }
  } else {
    tug.pos.copy(SHIP.position).addScaledVector(R, -60);
    CMB.ph = 'fight'; CMB.fight0 = CMB.t;
    const e = MODS.engine; WEAR.push({ t: now, mod: 'engine', dmg: e.hp * e.h, h: 0, src: 'этап: двигатель выбит' }); e.h = 0;
    cmbLose(); BRD.dockDur = .05;
  }
}

// ---------- tests and the debug hook: window.__boarding (like window.__combat) ----------
function bdState() {
  return {
    ph: BRD.ph, kind: BRD.kind, t: +BRD.t.toFixed(2), docked: BRD.docked, tube: +BRD.tube.toFixed(2), inner: +BRD.innerK.toFixed(2), mode: P.mode,
    al: typeof AL !== 'undefined' ? AL.st : null, foot: { on: FOOT.on, hp: Math.round(FOOT.hp), armor: Math.round(FOOT.armor), ammo: FOOT.ammo, mags: FOOT.mags, shots: FOOT.shots, hits: FOOT.hits, kills: FOOT.kills, taken: Math.round(FOOT.taken) },
    where: (() => { if (!FOOT.on) return P.mode; const l = bdL(P.pos); return l.x < -5.9 ? 'tug' : l.x < -3.3 ? 'tube' : 'ship'; })(),
    crew: BRD_CREW.map(m => ({ name: m.name, st: m.st, hp: Math.round(m.hp), x: +m.lx.toFixed(1), z: +m.lz.toFixed(1), visible: m.g.visible })),
    loot: LOOT.map(l => ({ id: l.id, where: l.where })), lootLog: S.loot.slice(), boarding: S.boarding ? Object.assign({}, S.boarding) : null,
    combat: CMB.ph, outcome: CMB.outcome, interdict: !!S.interdict, cor: S.cor ? S.cor.ph : null, ended: !!S.ended, log: BRD.log.slice(-12),
  };
}
// the bot: stands up, walks the nav graph to the nearest pirate it knows of, aims at the chest and fires; then tags the loot and sits
const BOT = { path: [], goal: null, aimT: 0, prog: 0, last: null };
function bdBot(o, dt) {
  if (BRD.ph === 'offer') { bdAccept(); return; }
  if (!bdActive() || BRD.ph === 'ko' || BRD.ph === 'undock') { FOOT.bot = null; return; }
  if (P.mode === 'seat') {
    const need = BRD.docked && (BRD.ph !== 'tube' || BRD.kind === 'defense');
    if (need) bdStand();
    return;
  }
  if (!FOOT.on || FOOT.down) return;
  const inp = FOOT.bot = { f: 0, s: 0, run: false };
  // a pirate in sight: turn to the chest, aim down the sight past 6 m, fire when on target
  let tgt = null, td = 1e9;
  for (const m of BRD_CREW) {
    if (m.st !== 'fight' && m.st !== 'idle' && m.st !== 'goto') continue;
    const e = _ba.set(P.pos.x, P.pos.y + EYE, P.pos.z), c = _bb.set(m.pos.x, m.pos.y + 1.25, m.pos.z), d = e.distanceTo(c);
    const dir = _bc.copy(c).sub(e).divideScalar(d);
    if (d < 28 && footRay(e, dir, d) >= d - .05 && d < td) { td = d; tgt = m; }
  }
  FOOT.fire = false; FOOT.adsWant = false;
  if (tgt) {
    const e = _ba.set(P.pos.x, P.pos.y + EYE, P.pos.z), c = _bb.set(tgt.pos.x, tgt.pos.y + 1.22, tgt.pos.z), dx = c.x - e.x, dz = c.z - e.z;
    const wy = Math.atan2(-dx, -dz), wp = Math.atan2(c.y - e.y, Math.hypot(dx, dz));
    const dy = fWrap(wy - P.yaw), dp = wp - P.pitch;
    P.yaw += clamp(dy, -7 * dt, 7 * dt); P.pitch += clamp(dp, -5 * dt, 5 * dt);
    FOOT.adsWant = td > 6;
    if (Math.abs(dy) < .05 && Math.abs(dp) < .06) FOOT.fire = o.fire !== false;
    if (td > 9) inp.f = .4;
    return;
  }
  if (FOOT.ammo < 10 && FOOT.mags > 0) footReload();
  // where to go: a pirate we know of, or the loot, or the seat
  let goalP = null, use = false;
  const live = BRD_CREW.filter(m => m.st === 'fight' || m.st === 'idle' || m.st === 'goto');
  const reach = m => BRD.kind === 'defense' || m.zones.includes('tug');
  const m0 = live.filter(reach).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0];
  if (m0 && (BRD.ph === 'fight' || BRD.ph === 'cut' || BRD.ph === 'tube')) goalP = BRD.ph === 'fight' ? m0.pos : SHIP.localToWorld(_bc.set(-.2, 1.25, -7.4));
  else if (BRD.ph === 'clear' || (BRD.kind === 'defense' && BRD.ph === 'done')) {
    const l = LOOT.filter(q => q.where === 'tug').sort((a, b) => a.g.getWorldPosition(_ba).distanceTo(P.pos) - b.g.getWorldPosition(_bb).distanceTo(P.pos))[0];
    if (l && o.loot !== false) { goalP = l.g.getWorldPosition(V()); use = true; }
    else { goalP = SHIP.localToWorld(V(0, 1.25, -13.0).add(CK_OFF)); use = true; }
  }
  if (!goalP) return;
  const dGoal = Math.hypot(goalP.x - P.pos.x, goalP.z - P.pos.z);
  if (use && dGoal < 1.5) { P.yaw = Math.atan2(-(goalP.x - P.pos.x), -(goalP.z - P.pos.z)); if ((BOT.aimT -= dt) <= 0) { BOT.aimT = .3; bdUse(); } return; }
  // a new route only when the goal moved, the route ran out or we have not got anywhere for two seconds
  BOT.prog = (BOT.prog || 0) + dt; if (!BOT.last || P.pos.distanceTo(BOT.last) > .6) { BOT.last = P.pos.clone(); BOT.prog = 0; }
  if (!BOT.path.length || !BOT.goal || BOT.goal.distanceTo(goalP) > 1 || BOT.prog > 2) {
    BOT.goal = goalP.clone(); BOT.prog = 0; BOT.last = P.pos.clone(); const a = fmNear(P.pos, null), b = fmNear(goalP, null);
    BOT.path = a >= 0 && b >= 0 ? (fmPath(a, b) || []).map(i => BRD_NAV.nodes[i].w) : [];
    BOT.path.push(goalP.clone());
    while (BOT.path.length > 2 && fmClear(P.pos, BOT.path[1])) BOT.path.shift();   // cut corners the way a person would
  }
  while (BOT.path.length && Math.hypot(BOT.path[0].x - P.pos.x, BOT.path[0].z - P.pos.z) < .35) BOT.path.shift();
  const wpt = BOT.path[0]; if (!wpt) return;
  const wy = Math.atan2(-(wpt.x - P.pos.x), -(wpt.z - P.pos.z)), dy = fWrap(wy - P.yaw);
  P.yaw = fWrap(P.yaw + clamp(dy, -8 * dt, 8 * dt)); P.pitch = lerp(P.pitch, -.05, 1 - Math.exp(-dt * 4));
  inp.f = Math.abs(dy) < .7 ? 1 : .2;
}
if (typeof window !== 'undefined') window.__boarding = {
  state: bdState, BRD, FOOT, LOOT, CREW: BRD_CREW, NAV: BRD_NAV,
  accept: () => bdAccept(), stand: () => bdStand(), sit: () => bdSit(), use: () => bdUse(), decline: () => bdDecline('key'),
  world: () => bdWorld(), checkpoint: cp => boardCheckpoint(cp), alert: (m, why, from) => fmAlert(m, why, from), now: () => now,
  // the walk world at a point of the freighter's frame: floor height (null: none) and whether a body of 28 cm fits there
  probe(x, z) { const W = bdWorld(), p = bdW(x, 1.25, z), h = floorAt(W, p.x, p.z, p.y); return { floor: h === null ? null : +(h - SHIP.position.y).toFixed(2), blocked: h !== null && blockedAt(W, p.x, p.z, h) }; },
  bot: BOT,
  // simulate(seconds, {pilot: true (the bot plays), fire: false (the bot never shoots), loot: false}) at 60 Hz
  simulate(sec = 10, o = {}) {
    const opts = Object.assign({ pilot: true, fire: true }, o), n = Math.round(sec * 60);
    try {
      for (let i = 0; i < n; i++) { if (opts.pilot) bdBot(opts, 1 / 60); else FOOT.bot = FOOT.on ? { f: 0, s: 0, run: false } : null; tick(1 / 60); }
    } finally { FOOT.bot = null; FOOT.fire = false; FOOT.adsWant = false; }
    return bdState();
  },
};
