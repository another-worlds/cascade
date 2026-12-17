
// ---------- the medium bench: the cradle as a half-console for ship guns (v4.3, Alex 18 Dec: «повторим цикл для среднего верстака») ----------
// The same zones as the small bench, at ship scale: on the left a wall of ship-gun models turned to the player, in the
// middle the cradle on its turntable over a floor of sockets for heavy arms with a calm backdrop behind, on the front right
// a low rack of heavy parts stepped toward the player (the gun fires over it into the bay), the hoist over it all.
// Parts here are two to four metres long and up to 220 kg, so a rack row holds a group of roles in install order:
// frames; barrels; actions and feed; power, heat and logic; aiming and muzzle.
const CRB = { g: null, stand: null, standSlots: [], rack: null, rows: [], grid: [], backdrop: null, bay: null };
const STAND_S = { x: 2.55, z: -1.1, yaw: Math.PI / 2 - .42, w: 5.8, levels: [1.0, 2.05, 3.1] };
const RACK_S_ROWS = [['frame', 'Лафеты', .42], ['barrel', 'Стволы', .34], ['mech', 'Затворы · подача', .42], ['energy', 'Питание · тепло · логика', .42], ['top', 'Наводка · дульные', .36]];
const RACK_S = { x: CR.x + .7, z: 1.65, yaw: 0, w: 5.2, rise: .17, y0: .22, gap: .06, tilt: .12 };   // in front of the cradle, low: the player looks over it at the gun
const ROW_OF_S = { frame: 'frame', barrel: 'barrel', action: 'mech', feed: 'mech', power: 'energy', cool: 'energy', logic: 'energy', optic: 'top', muzzle: 'top', shroud: 'top', stock: 'top' };
function buildCradle(tier) {
  const B = BM[tier] || BM.center, g = new T.Group(); g.name = 'cradle-' + tier; scene.add(g); CRB.g = g;
  // the backdrop behind the cradle: a tall calm panel, lit from the beam, lighter than the dark gun in front of it
  // a darker variant of the small bench's backdrop: the cradle's own lamp is seven times stronger
  const back = tier === 'center' ? std({ color: 0x47505a, roughness: .95, metalness: 0, emissive: 0x1a2028, emissiveIntensity: .4 }) : B.back;
  { const bd = new T.Group(); g.add(bd); CRB.backdrop = bd; bbox(7.6, 3.6, .06, back, CR.x + .4, 2.0, -3.05, bd, false); for (const s of [-1, 1]) bbox(.08, 3.7, .1, B.trim, CR.x + .4 + s * 3.84, 2.0, -3.0, bd); bbox(7.8, .12, .14, B.panel, CR.x + .4, 3.86, -3.0, bd); }
  // the socket floor behind the gun: 25 cm pitch, capped; heavy arms rise from it (С2)
  { const cells = []; for (let x = CR.x - 2.6; x <= CR.x + 3.4; x += .25) for (let z = -2.55; z <= -1.75; z += .25) cells.push([x, z]);
    const caps = new T.InstancedMesh(new T.CylinderGeometry(.05, .05, .012, 14), B.cap, cells.length), mm = new T.Matrix4(); CRB.grid = [];
    cells.forEach(([x, z], i) => { mm.makeTranslation(x, .006, z); caps.setMatrixAt(i, mm); CRB.grid.push({ x, z, i, used: false }); }); caps.receiveShadow = true; g.add(caps); CRB.caps = caps;
    rbox(6.4, .02, 1.0, B.top, CR.x + .4, .0, -2.15, g, { r: .006, seam: false }); }
  // left: the ship models' wall, three levels, each a pair of cradle arms and a light strip; turned toward the player
  { const st = new T.Group(); st.position.set(STAND_S.x, 0, STAND_S.z); st.rotation.y = STAND_S.yaw; g.add(st); CRB.stand = st;
    rbox(STAND_S.w + .1, .5, .7, B.panel, 0, .25, .05, st, { glow: true }); rbox(STAND_S.w + .1, 3.4, .1, B.panel, 0, 2.15, -.3, st, { r: .02 }); bbox(STAND_S.w - .1, 3.2, .02, B.standBack, 0, 2.15, -.24, st, false);
    CRB.standSlots = STAND_S.levels.map((y, i) => { const a = new T.Group(); a.position.set(0, y, -.05); st.add(a); for (const x of [-1.6, 1.6]) { bbox(.08, .16, .3, B.trim, x, y - .2, -.1, st); } bbox(STAND_S.w - .3, .006, .02, B.glow, 0, y + .55, -.22, st, false); return { i, anchor: a, item: null, tag: null, y }; }); }
  // front right: the heavy rack, rows stepped up away from the player, low enough for the gun to fire over it
  { const rk = new T.Group(); rk.position.set(RACK_S.x, 0, RACK_S.z); rk.rotation.y = RACK_S.yaw; g.add(rk); CRB.rack = rk; let z = 1.15; CRB.rows = [];
    RACK_S_ROWS.forEach(([role, name, d], i) => { const y = RACK_S.y0 + i * RACK_S.rise, row = new T.Group(); row.position.set(0, y, z - d / 2); row.rotation.x = RACK_S.tilt; rk.add(row);
      rbox(RACK_S.w, .05, d - .02, i % 2 ? B.top : B.panel, 0, -.025, 0, row, { r: .01, seam: false }); bbox(RACK_S.w, .06, .02, B.trim, 0, .01, d / 2 - .01, row, false);
      const strip = bbox(RACK_S.w * .98, .008, .01, B.glow, 0, .045, d / 2 - .002, row, false); strip.material = strip.material.clone ? strip.material.clone() : strip.material;
      const tag = board(.7, .09, 600, signDraw(name, null, '#e9e4d8', '#15191e', '#8fd3e0'), row); tag.position.set(-RACK_S.w / 2 + .4, -.02, d / 2 + .012);
      bbox(RACK_S.w, RACK_S.rise + .05, .03, B.dark, 0, -(RACK_S.rise + .05) / 2 - .02, -d / 2, row);
      CRB.rows.push({ role, name, i, d, g: row, strip, tag, items: [] }); z -= d + RACK_S.gap; });
    rbox(RACK_S.w + .1, RACK_S.y0, 1.2 - z, B.panel, 0, RACK_S.y0 / 2, (z + 1.15) / 2, rk, { glow: true });
    // the bay: a marked floor pallet at the rack's right end for what does not fit a row (the ship scale's drawer)
    const bay = new T.Group(); bay.position.set(RACK_S.w / 2 + .9, 0, .2); rk.add(bay); CRB.bay = bay; bbox(1.4, .1, 1.8, M.wood, 0, .05, 0, bay); }
  // the light over it all: two long panels under the crane girders
  for (const x of [CR.x - 1.5, CR.x + 2.0]) { bbox(2.4, .05, .3, B.panel, x, 4.9, -1.2, g, false); bbox(2.3, .012, .22, B.glow.isMeshBasicMaterial ? new T.MeshBasicMaterial({ color: 0xe8f2ff }) : B.glow, x, 4.87, -1.2, g, false); }
  solid(STAND_S.x - .6, STAND_S.x + .6, STAND_S.z - 2.8, STAND_S.z + 2.8); solid(RACK_S.x - 2.5, RACK_S.x + 2.5, RACK_S.z - 1.0, RACK_S.z + 1.0);
  return g;
}
buildCradle('center');
// points the cradle's camera keeps in the frame besides the gun: the inner end of the stand, the whole rack
function cradleFramePts() {
  const out = [], v = new T.Vector3(); CRB.stand.updateMatrixWorld(true); CRB.rack.updateMatrixWorld(true);
  for (const y of [.6, 3.4]) out.push(CRB.stand.localToWorld(v.set(STAND_S.w / 2 - .2, y, 0)).clone());
  const zb = 1.15 - RACK_S_ROWS.reduce((a, r) => a + r[2] + RACK_S.gap, 0); for (const x of [-RACK_S.w / 2, RACK_S.w / 2]) for (const [y, z] of [[RACK_S.y0, 1.2], [RACK_S.y0 + RACK_S_ROWS.length * RACK_S.rise, zb]]) out.push(CRB.rack.localToWorld(v.set(x, y, z)).clone());
  return out;
}
