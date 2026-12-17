
// ---------- the small bench as a half-console (ТЗ v4, раздел 4.1; решение Лёши 1) ----------
// One layout of zones for every tier, seen from the player: the model stand on the left wing, the vise on its swivel
// base and the socket grid in the middle, the parts rack stepped toward the player on the right wing, a beam with light
// and tools above, the variants drawer and a catch tray below, and a calm backdrop behind the work so the dark weapon
// reads against it. The tier (центр / фронтир, раздел 4.6) changes only the look and who holds the parts.
// Wings turn toward the player's place at the bench, the way a cockpit console wraps around the seat (Star Citizen
// pilot seats, ref. A1-5 Kim Boustead repair bay): from the bench camera they fill the sides of the frame.
const BENCH = { tier: 'center', g: null, stand: null, rack: null, grid: [], drawer: null, backdrop: null, standSlots: [], rows: [], built: {} };
const EYE = { x: -6.05, z: -.35 };   // where the player stands at the bench (the camera framing does not depend on it)
const BM = {
  // centre: graphite panels, light grey trim, cool light strips; orange stays only on things to touch
  center: {
    panel: std({ color: 0x272d35, roughness: .62, metalness: .45 }), trim: std({ color: 0x8c949c, roughness: .38, metalness: .8 }),
    top: std({ color: 0x343b44, roughness: .78, metalness: .25 }), dark: std({ color: 0x15191e, roughness: .7, metalness: .3 }),
    glow: new T.MeshBasicMaterial({ color: 0x8fd3e0 }), cap: std({ color: 0x4a525c, roughness: .35, metalness: .85 }),
    back: std({ color: 0x5f6873, roughness: .95, metalness: 0, emissive: 0x2a3340, emissiveIntensity: .55 }),
    // the stand's plate is backlit, a light box behind dark steel: every model reads as a silhouette (Tarkov weapon wall)
    standBack: std({ color: 0x77828d, roughness: .9, metalness: 0, emissive: 0x4a5866, emissiveIntensity: .8 }),
    peg: std({ color: 0x2a3038, roughness: .7, metalness: .3, map: null }),
  },
  // frontier: welded angle iron with old paint, a scarred steel top, plywood, a bare lamp; no light strips, no sockets
  frontier: {
    panel: std({ color: 0x4a4038, roughness: .85, metalness: .35 }), trim: std({ color: 0x6e5a46, roughness: .7, metalness: .6 }),
    top: std({ color: 0x5b5650, roughness: .62, metalness: .7, roughnessMap: null }), dark: std({ color: 0x2b2622, roughness: .9, metalness: .2 }),
    glow: std({ color: 0x3a332c, roughness: .9, metalness: .1 }), cap: std({ color: 0x5b5650, roughness: .6, metalness: .7 }),
    back: std({ color: 0x8b7a62, roughness: .95, metalness: 0, emissive: 0x2a2018, emissiveIntensity: .45 }),
    standBack: std({ color: 0x9a8668, roughness: .95, metalness: 0, emissive: 0x30241a, emissiveIntensity: .5 }),
    peg: std({ color: 0x6e5a46, roughness: .7, metalness: .6 }), weld: std({ color: 0x3e3631, roughness: .5, metalness: .8 }),
  },
};
// a pegboard texture: dark holes on a 25 mm grid
function pegMat(w, h) { const t = dataTex(64, 64, (x, y) => { const d = Math.hypot((x % 16) - 8, (y % 16) - 8); return d < 3 ? [14, 17, 20] : [52, 59, 68]; }, true); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / .1, h / .1); return std({ map: t, roughness: .8, metalness: .3 }); }
// elegant bodies (Alex, 18 Dec: «корпуса элегантнее»): a softly rounded box (radius 1.2 cm, bevelled, so the edge catches
// a highlight), a recessed seam a third of the way down, and a thin light line along the top front edge in the centre tier
const _rbCache = new Map();
function rbox(w, h, d, mat, x, y, z, parent, opt = {}) {
  const r = Math.min(opt.r || .012, w / 4, h / 4), key = [w, h, d, r].map(v => v.toFixed(3)).join(); let geo = _rbCache.get(key);
  if (!geo) { const sh = new T.Shape(), a = w / 2 - r, b = h / 2 - r; sh.moveTo(-a, -h / 2); sh.lineTo(a, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -b); sh.lineTo(w / 2, b); sh.quadraticCurveTo(w / 2, h / 2, a, h / 2); sh.lineTo(-a, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, b); sh.lineTo(-w / 2, -b); sh.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2);
    geo = new T.ExtrudeGeometry(sh, { depth: d - r * .8, bevelEnabled: true, bevelThickness: r * .4, bevelSize: r * .4, bevelSegments: 2, curveSegments: 4 }); geo.translate(0, 0, -(d - r * .8) / 2); geo.computeVertexNormals(); _rbCache.set(key, geo); }
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m);
  const B = BM[BENCH.tier] || BM.center;
  if (opt.seam !== false) { const sm = new T.Mesh(new T.BoxGeometry(w * .94, .003, .002), B.dark); sm.position.set(x, y + h * .18, z + d / 2 + .0005); parent.add(sm); }
  if (opt.glow && BENCH.tier === 'center') { const gl = new T.Mesh(new T.BoxGeometry(w * .9, .0025, .003), B.glow); gl.position.set(x, y + h / 2 - .006, z + d / 2 + .0008); parent.add(gl); }
  return m;
}
// a box in a parent, with the material of the tier
function bbox(w, h, d, mat, x, y, z, parent, shadow = true) { return box(w, h, d, mat, x, y, z, parent, shadow); }

// The stand: models hang in profile on pegs, one above another, each under its own light strip, a tag under it.
// The panel faces the player; slot 0 is the top one.
const STAND = { slots: 6, w: 1.34, y0: 1.95, dy: .185, x: -7.75, z: -1.38, yaw: .98 };   // v4.3: the wings stand .45 m further out, so a rifle turns clear
// The rack: rows are roles in install order, the first (frames) nearest the player and lowest, each next one a step
// back and up, a tray tilted toward the player (ПВ-027, «Геометрия многоуровневого верстака»; Treston bin rails).
const RACK_ROWS = [
  ['frame', 'Рамы', .23], ['barrel', 'Стволы', .062], ['action', 'Затворы', .06], ['feed', 'Подача', .07], ['power', 'Питание', .075],
  ['cool', 'Охлаждение', .08], ['logic', 'Логика', .06], ['optic', 'Оптика', .06], ['stock', 'Приклады', .1], ['muzzle', 'Дульные', .06], ['shroud', 'Кожухи', .07],
];
const RACK = { x: -4.47, z: -1.3, yaw: -.62, w: .9, rise: .04, y0: .96, tilt: .26, gap: .014 };
const STDCAB = { x: -3.57, z: -1.2, yaw: -1.0 };

function buildBench(tier) {
  const B = BM[tier] || BM.center, g = new T.Group(); g.name = 'bench-' + tier; scene.add(g); BENCH.g = g;
  // ---- the desk: a top, a slanted front fascia, a plinth; legs hidden behind the fascia ----
  // v4.3: 2.4 × 1.3 m (was 1.5 × 0.9): a 1.8 m rifle lies clear of the wings and turns a full circle on the vise
  const X0 = -7.25, X1 = -4.85, Z0 = -2.35, Z1 = -1.05, W = X1 - X0, CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2; BENCH.Z0 = Z0;
  bbox(W, .06, Z1 - Z0, B.top, CX, SB.y - .03, CZ, g);
  bbox(W + .02, .02, .03, B.trim, CX, SB.y - .005, Z1 + .005, g, false);   // front edge trim
  { const f = bbox(W, .36, .04, B.panel, CX, SB.y - .24, Z1 - .06, g); f.rotation.x = -.22; BENCH.apron = f; }
  rbox(W - .1, .52, .7, B.panel, CX, .26, CZ - .05, g, { glow: true });
  // the variants drawer under the desk front: a face, a handle, a cool strip; it slides out (stage 4)
  { const d = new T.Group(); d.position.set(CX + .35, .52, Z1 - .16); g.add(d); BENCH.drawer = d;
    bbox(.78, .16, .5, B.panel, 0, 0, -.25, d); bbox(.8, .17, .02, B.trim, 0, 0, .005, d); bbox(.22, .018, .03, B.dark, 0, .03, .025, d, false); bbox(.5, .006, .01, B.glow, 0, -.055, .017, d, false);
    pickable(bbox(.8, .18, .1, HIDE, 0, 0, 0, d, false), 'drawer', 1); }
  // the catch tray under the vise: a shallow lip tray, anything dropped lands here, not on the floor
  bbox(.5, .012, .3, B.dark, VISE.x, SB.y + .006, VISE.z + .08, g, false); for (const s of [-1, 1]) bbox(.5, .03, .01, B.trim, VISE.x, SB.y + .02, VISE.z + .08 + s * .15, g, false);
  // ---- the socket grid: 50 mm pitch, capped holes, behind and beside the vise (Siegmund D16 tables, ref. V5-1) ----
  BENCH.grid = []; if (tier !== 'center') { frontierClutter(g, B, X0, X1, Z0, Z1); } else { const capGeo = new T.CylinderGeometry(.011, .011, .004, 12), ringGeo = new T.CylinderGeometry(.015, .015, .002, 14);
  const cells = []; for (let x = X0 + .075; x < X1 - .05; x += .05) for (let z = Z0 + .06; z < Z1 - .08; z += .05) { if (Math.hypot(x - VISE.x, z - VISE.z) < .16) continue; cells.push([x, z]); }
  const caps = new T.InstancedMesh(capGeo, B.cap, cells.length), rings = new T.InstancedMesh(ringGeo, B.dark, cells.length), mm = new T.Matrix4();
  cells.forEach(([x, z], i) => { mm.makeTranslation(x, SB.y + .002, z); rings.setMatrixAt(i, mm); mm.makeTranslation(x, SB.y + .004, z); caps.setMatrixAt(i, mm); BENCH.grid.push({ x, z, i, used: false }); });
  caps.receiveShadow = true; rings.receiveShadow = true; g.add(rings); g.add(caps); BENCH.caps = caps; }
  // ---- the backdrop: a calm matte panel curving into the desk, lit softly, lighter than the dark steel in front of it ----
  { const bd = new T.Group(); g.add(bd); BENCH.backdrop = bd;
    bbox(W + .3, 1.12, .03, B.back, CX, SB.y + .56 + .06, Z0 - .01, bd, false);
    const cyc = new T.Mesh(new T.CylinderGeometry(.12, .12, W + .3, 16, 1, true, 0, Math.PI / 2), B.back); cyc.rotation.z = Math.PI / 2; cyc.rotation.y = 0; cyc.position.set(CX, SB.y + .12, Z0 + .11); cyc.material.side = T.DoubleSide; bd.add(cyc);
    for (const s of [-1, 1]) bbox(.03, 1.25, .06, B.trim, CX + s * (W / 2 + .15), SB.y + .62, Z0 - .02, bd); }
  // ---- the beam: light bar, a tool rail with tools hanging in their outlines ----
  { const y = 2.3, z = -2.0; bbox(4.2, .09, .14, B.panel, -6.0, y, z, g); if (tier === 'center') bbox(4.1, .012, .05, B.glow, -6.0, y - .05, z + .02, g, false);
    else { cyl(.004, .5, B.dark, VISE.x - .15, y - .25, z + .1, 'y', g, 6); cyl(.09, .07, B.panel, VISE.x - .15, y - .53, z + .1, 'y', g, 16, .05); bbox(.05, .03, .05, std({ color: 0xffe2b0, emissive: 0xffc070, emissiveIntensity: 1.6 }), VISE.x - .15, y - .575, z + .1, g, false); }
    for (const x of [-8.05, -3.95]) bbox(.06, y - .9, .06, B.trim, x, (y + .9) / 2, -2.3, g);
    bbox(2.2, .03, .02, B.trim, -6.0, y - .1, z + .08, g, false);
    const tool = (x, len, r, mat) => { cyl(.004, .05, B.trim, x, y - .13, z + .08, 'y', g, 6); cyl(r, len, mat, x, y - .16 - len / 2, z + .08, 'y', g, 10); };
    tool(-6.85, .16, .008, M.plate); tool(-6.75, .12, .011, B.dark); tool(-5.25, .2, .006, M.plate); tool(-5.15, .09, .013, M.yellow); }
  // ---- left wing: the model stand ----
  { const st = new T.Group(); st.position.set(STAND.x, 0, STAND.z); st.rotation.y = STAND.yaw; g.add(st); BENCH.stand = st;
    rbox(STAND.w + .06, .86, .5, B.panel, 0, .43, -.12, st, { glow: true }); rbox(STAND.w + .08, .03, .52, B.top, 0, .875, -.12, st, { r: .008, seam: false });
    bbox(STAND.w + .06, 1.24, .04, B.panel, 0, 1.5, -.36, st); bbox(STAND.w - .02, 1.16, .01, B.standBack, 0, 1.5, -.335, st, false);
    for (const s of [-1, 1]) bbox(.04, 1.26, .06, B.trim, s * (STAND.w / 2 + .03), 1.5, -.32, st);
    BENCH.standSlots = [];
    for (let i = 0; i < STAND.slots; i++) {
      const y = STAND.y0 - i * STAND.dy, a = new T.Group(); a.position.set(0, y - .045, -.27); st.add(a);
      bbox(STAND.w - .04, .004, .012, B.glow, 0, y + .06, -.315, st, false);     // its own light strip over each model
      for (const x of [-.32, .32]) bbox(.012, .012, .05, B.trim, x, y - .075, -.29, st, false);   // two pegs
      BENCH.standSlots.push({ i, anchor: a, item: null, tag: null, y });
    }
    // the stand's own button: «Разобрать» lays the model in the vise apart onto the rack (path 2, centre)
    const btn = cyl(.03, .02, std({ color: 0xF08A4B, emissive: 0xF08A4B, emissiveIntensity: .35, roughness: .4 }), .5, .9, .08, 'y', st); pickable(btn, 'strip_model', 2); BENCH.stripBtn = btn;
    const lab = board(.26, .05, 512, signDraw('РАЗОБРАТЬ', null, '#e9e4d8', '#15191e', '#F08A4B'), st); lab.position.set(.3, .892, .08); lab.rotation.x = -Math.PI / 2;
  }
  // ---- right wing: the parts rack, rows stepped toward the player ----
  { const rk = new T.Group(); rk.position.set(RACK.x, 0, RACK.z); rk.rotation.y = RACK.yaw; g.add(rk); BENCH.rack = rk;
    let z = .42; const rows = []; BENCH.rows = rows;
    RACK_ROWS.forEach(([role, name, d], i) => {
      const y = RACK.y0 + i * RACK.rise, zc = z - d / 2, row = new T.Group(); row.position.set(0, y, zc); row.rotation.x = RACK.tilt * (i ? .6 : .3); rk.add(row);
      bbox(RACK.w, .012, d - .006, i % 2 ? B.top : B.panel, 0, -.006, 0, row);
      bbox(RACK.w, .022, .006, B.trim, 0, .005, d / 2 - .003, row, false);          // the front lip the parts lean on
      const strip = bbox(RACK.w * .98, .003, .004, B.glow, 0, .017, d / 2 - .001, row, false); strip.material = strip.material.clone(); strip.material.color.setHex(0x3c5a63);
      const tag = board(.12, .024, 900, signDraw(name, null, '#e9e4d8', '#15191e', '#8fd3e0'), row); tag.position.set(-RACK.w / 2 + .064, -.008, d / 2 + .0035);
      // the riser down to the next lower row
      bbox(RACK.w, RACK.rise + .02, .01, B.dark, 0, -(RACK.rise + .02) / 2 - .01, -d / 2, row);
      rows.push({ role, name, i, d, g: row, strip, tag, items: [] });
      z -= d + RACK.gap;   // a clear strip between rows: two parts in neighbouring rows never come closer than a centimetre
    });
    rbox(RACK.w + .04, RACK.y0 - .02, .42 - z, B.panel, 0, (RACK.y0 - .02) / 2, (z + .42) / 2, rk, { glow: true });   // the cabinet under the rows
    // a pegboard behind the top row, 25 mm pitch (ПВ-027 «щит-тень»): cable spools, a meter, the tools in outline
    { const top = RACK.y0 + RACK_ROWS.length * RACK.rise, h = 2.0 - top, pz = z - .02;
      bbox(RACK.w + .04, h, .02, B.panel, 0, top + h / 2, pz, rk); const pb = bbox(RACK.w - .04, h - .06, .004, pegMat(RACK.w - .04, h - .06), 0, top + h / 2, pz + .012, rk, false);
      // the «Цепи» screen takes the left of the board (05d-mfd.js); the cable spools stand in a column on the right, each
      // with its word: the legend of the cable colours the player wires with (v4.1: no screen that means nothing)
      BENCH.pegZ = pz; bbox(.63, .44, .025, B.dark, -.13, top + h * .5, pz + .004, rk);
      [['power', 'ПИТАНИЕ'], ['signal', 'СИГНАЛ'], ['heat', 'ТЕПЛО']].forEach(([k, word], i) => { const c = LINKS[k].col, y = top + h * (.78 - i * .25); cyl(.036, .045, std({ color: c, roughness: .5, metalness: .1 }), .3, y, pz + .04, 'z', rk, 18); cyl(.01, .06, B.trim, .3, y, pz + .03, 'z', rk, 8);
        const t = board(.14, .03, 900, signDraw(word, null, '#e9e4d8', '#15191e', LINKS[k].css), rk); t.position.set(.3, y - .055, pz + .015); });
    }
    for (const s of [-1, 1]) bbox(.02, .44, .42 - z, B.trim, s * (RACK.w / 2 + .012), RACK.y0 + .2, (z + .42) / 2, rk);
  }
  // ---- beyond the rack: a cabinet of standard modules within reach (ПВ-027: the shelf 6,5 m away moves to the bench's
  // right end; the shop's own shelf stays). It closes the right side of the frame the way the stand closes the left.
  { const cb = new T.Group(); cb.position.set(STDCAB.x, 0, STDCAB.z); cb.rotation.y = STDCAB.yaw; g.add(cb); BENCH.stdCab = cb;
    rbox(.74, 2.04, .42, B.panel, 0, 1.02, -.21, cb, { r: .02, glow: true }); bbox(.7, 1.96, .01, B.standBack, 0, 1.04, -.405, cb, false);
    for (const s of [-1, 1]) bbox(.03, 2.06, .44, B.trim, s * .37, 1.03, -.2, cb);
    BENCH.stdSlots = [];
    STD_HAND.forEach((sid, i) => { const y = 1.78 - Math.floor(i / 2) * .3, x = (i % 2 ? .17 : -.17); bbox(.32, .012, .3, B.top, x, y - .012, -.15, cb); bbox(.3, .003, .006, B.glow, x, y - .004, .005, cb, false);
      const tag = board(.28, .04, 900, signDraw(STD[sid].name.replace(/^.*?(СТ-\S+)/, '$1'), null, '#e9e4d8', '#15191e', '#9bb85a'), cb); tag.position.set(x, y - .04, .006);
      BENCH.stdSlots.push({ sid, x, y }); pickable(bbox(.32, .26, .3, HIDE, x, y + .12, -.12, cb, false), 'shelf:' + sid, 1); });
    const t = board(.6, .07, 900, signDraw('СТАНДАРТ', 'модули Q500, на защёлке', '#e9e4d8', '#15191e', '#9bb85a'), cb); t.position.set(0, 1.97, .006); }
  // colliders: the player does not walk through the wings
  solid(-8.45, -7.25, -2.1, -1.0); solid(-4.85, -3.85, -1.95, -.85); solid(-3.85, -3.25, -1.55, -.8); solid(-7.25, -4.85, -2.4, -1.05);
  return g;
}
// the frontier bench's own things: a rubber pad by the vise where parts wait, C-clamps, rags, a can of bolts, weld beads
function frontierClutter(g, B, X0, X1, Z0, Z1) {
  bbox(X1 - X0 - .04, .004, Z1 - Z0 - .06, B.top, (X0 + X1) / 2, SB.y + .002, (Z0 + Z1) / 2, g, false);
  BENCH.pad = { x: VISE.x - .05, z: VISE.z + .28 }; bbox(.9, .008, .2, M.rubber, VISE.x - .05, SB.y + .006, VISE.z + .28, g, false);
  for (const [x, z] of [[X0 + .15, Z0 + .12], [X1 - .2, Z0 + .1]]) { bbox(.07, .09, .02, B.trim, x, SB.y + .05, z, g); bbox(.012, .1, .012, B.dark, x + .03, SB.y + .07, z, g); }   // C-clamps
  bbox(.16, .02, .12, std({ color: 0x7a2e22, roughness: 1 }), X1 - .3, SB.y + .01, Z1 - .2, g, false);   // a rag
  cyl(.04, .09, B.trim, X0 + .35, SB.y + .045, Z0 + .14, 'y', g, 12);   // a can of bolts
  for (const x of [X0, X1]) for (const z of [Z0, Z1]) bbox(.03, .03, .03, B.weld, x, SB.y - .04, z, g, false);   // weld beads at the corners
}
buildBench('center');
// the stand's slot anchors in world space (the model hangs muzzle-left in profile, like v3's pyramid hangs it upright)
function standPos(i) { const s = BENCH.standSlots[i]; s.anchor.updateMatrixWorld(true); return s.anchor.getWorldPosition(new T.Vector3()); }
// the rack row's local frame: a part lies along the row (local x), its thin side up, centred at local z = 0
function rackRow(role) { return BENCH.rows.find(r => r.role === role) || BENCH.rows[BENCH.rows.length - 1]; }
// points that the bench camera keeps in the frame besides the weapon: the inner part of the stand, the whole rack
function benchFramePts() {
  const out = [], v = new T.Vector3();
  if (BENCH.stand) { BENCH.stand.updateMatrixWorld(true); for (const x of [STAND.w / 2 - .02, STAND.w * .12]) for (const y of [.95, STAND.y0 + .08]) out.push(BENCH.stand.localToWorld(v.set(x, y, -.3)).clone()); }
  if (BENCH.rack) { BENCH.rack.updateMatrixWorld(true); const zf = .42, zb = .42 - RACK_ROWS.reduce((a, r) => a + r[2] + RACK.gap, 0); for (const x of [-RACK.w / 2, RACK.w / 2]) for (const [y, z] of [[RACK.y0, zf], [RACK.y0 + RACK_ROWS.length * RACK.rise + .03, zb]]) out.push(BENCH.rack.localToWorld(v.set(x, y, z)).clone()); }
  return out;
}
