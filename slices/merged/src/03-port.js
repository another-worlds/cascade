
// ================= state =================
const S = {
  phase: 'board',          // a coarse step for the objective; details live in the flags below
  manifest: 0,             // 0 none, 1 printed in the slot, 2 in hand
  loading: 0,              // 0 not started, 1 the dock arm is working, 2 in the hold, 3 accepted
  accept: null,            // 'clean' | 'clause'
  sealSeen: {},            // id -> true when the player looked at that seal
  seated: false, power: false, clear: false, clamped: true, where: 'hub',
  cor: null, interdict: null, interdictDone: false, risk: 'first',
  scan: 0, scanMsg: '', landClear: false, landed: false, beam: null,
  cart: { s: 0, lane: 1, held: false, load: null, path: null, mode: 'out' },
  lift: { y: 0, busy: false, load: null },
  unloaded: 0, receipt: null, wallet: 1240, hits: [], hard: [], t0: 0, tAccept: 0, tDone: 0,
  after: 0, backTaken: false, backLoaded: 0, trip: 'out', dockReq: false, docked: false, ended: false,
  hubPrice: { filt: 312, src: 'борт «Тесса», 6 дней назад' }, portPrice: { filt: 312, plant: 0 },
};
const NORM = 15 * 60;   // time norm for the on-time bonus, seconds of play from acceptance to the last pallet on the lift
const RATE = 3600;

// ================= Port "Kovsh": a hangar built into an asteroid, a water plant beside it =================
const PORT_AT = V(0, 40, -14000);
const PORT = new T.Group(); PORT.position.copy(PORT_AT); scene.add(PORT);
const PADL = { list: [], clamps: [] }, GUIDE = [], LIFT = {}, CARTG = {}, SCANG = { l: [] };
const portLights = [], PLANT = { k: 0, tanks: [], bubbles: null };
{
  const g = PORT;
  // the rock
  // smooth: no per-vertex jitter, three octaves of noise, and normals averaged across the duplicated vertices of each corner
  const ag = new T.IcosahedronGeometry(170, 14), p = ag.attributes.position, n1 = valueNoise(3, 8), n2 = valueNoise(7, 24), n3 = valueNoise(9, 64), r = rng(12);
  const rc = new Float32Array(p.count * 3), key = [];
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)), d = v.clone().normalize();
    key.push(Math.round(d.x * 2e4) + ',' + Math.round(d.y * 2e4) + ',' + Math.round(d.z * 2e4));
    const u = .5 + Math.atan2(d.z, d.x) / (Math.PI * 2), w = .5 + Math.asin(d.y) / Math.PI;
    const h2 = n2(u, w) - .5, h3 = n3(u, w) - .5;
    v.multiplyScalar(1 + (n1(u, w) - .5) * .5 + h2 * .12 + h3 * .035); v.y *= .78;
    const k = .78 + h2 * .5 + h3 * .4 + (w > .55 ? .08 : 0); rc[i * 3] = k * 1.04; rc[i * 3 + 1] = k; rc[i * 3 + 2] = k * .94;   // lighter ridges, darker hollows
    // carve a pit for the hangar: no rock face stands in front of the mouth (port z 31), so the approach and the mouth stay clear
    const pz = v.z - 150, dr = Math.hypot(v.x, v.y - 9);
    { const pd = PG.z0 - 10, pr = PG.x + 4; if (pz > pd) { const k = 1 - clamp((dr - pr) / 30, 0, 1); v.z = 150 + lerp(pz, pd, k * k * (3 - 2 * k)); } }   // a pit the hangar sits in (v2: deeper and wider)
    p.setXYZ(i, v.x, v.y, v.z);
  }
  ag.computeVertexNormals();
  { const nm = ag.attributes.normal, acc = new Map();
    for (let i = 0; i < p.count; i++) { const a = acc.get(key[i]) || [0, 0, 0]; a[0] += nm.getX(i); a[1] += nm.getY(i); a[2] += nm.getZ(i); acc.set(key[i], a); }
    for (let i = 0; i < p.count; i++) { const a = acc.get(key[i]), l = Math.hypot(a[0], a[1], a[2]) || 1; nm.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }
  ag.setAttribute('color', new T.BufferAttribute(rc, 3));
  const rockM = M.rock.clone(); rockM.vertexColors = true;
  // the smooth shape needs grain up close, or it reads as a blur at the mouth: strata and pits in the albedo and a bump on top
  { rockM.emissive.setHex(0x2c2721); }   // flat stone, no grime map (Лёша, 18.12);   // the shaded side away from the sun keeps a dim grain instead of pure black (no fill light reaches it)   // the same image as its roughness: no new texture (no bump: far off its screen derivatives vanish and the normal goes NaN)
  const rock = new T.Mesh(ag, rockM); rock.position.set(0, 0, -150); g.add(rock);
  // contour lights: a ring of amber lamps on the rim of the pit and a line up the ridge, so the rock reads as a shape at night
  { const rc2 = new T.Raycaster(); rock.updateMatrixWorld(true); g.updateMatrixWorld(true);
    const hitAt = (x, y) => { rc2.set(g.localToWorld(V(x, y, 400)), V(0, 0, -1).transformDirection(g.matrixWorld)); const h = rc2.intersectObject(rock, false)[0]; return h ? g.worldToLocal(h.point.clone()) : null; };
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, q = hitAt(Math.cos(a) * 74, 9 + Math.sin(a) * 60); if (q) lamp(g, q.x, q.y, q.z + 1.5, 0xffb070, 3.2, 4); }
    for (let i = 0; i < 12; i++) { const q = hitAt(-40 + i * 7, 95 - Math.abs(i - 6) * 3); if (q) lamp(g, q.x, q.y, q.z + 1.5, 0xe2574c, 2.6, 4); } }
  for (let i = 0; i < 18; i++) { const s = new T.Mesh(new T.IcosahedronGeometry(6 + r() * 26, 1), M.rock); s.position.set((r() - .5) * 700, (r() - .5) * 300, -150 + (r() - .5) * 700); if (s.position.length() < 260) s.position.multiplyScalar(2.2); s.rotation.set(r() * 6, r() * 6, 0); g.add(s); }
  // hangar shell outside: concrete and hull, the mouth framed in hazard paint
  // the hangar's size is PG (01-base): 44 x 20 x 61 m, or 84 x 28 x 117 m round the 90 m K-12 v2
  const OW = 2 * PG.x + 4, OD = 34 - PG.z0, OZ = (30 + PG.z0) / 2, OH = PG.y + 4;
  box(OW, 2, OD, M.concrete, 0, -1, OZ, g); box(OW, 2, OD, M.concrete, 0, PG.y + 1, OZ, g);
  box(2, OH, OD, M.concrete, -PG.x - 2, PG.y / 2, OZ, g); box(2, OH, OD, M.concrete, PG.x + 2, PG.y / 2, OZ, g);
  box(OW, OH, 2, M.concrete, 0, PG.y / 2, PG.z0 - 2, g);
  { const pw = PG.x + 2 - PG.mx, ph = PG.y + 2 - PG.my;   // the pillars and the lintel round the mouth
    box(pw, PG.y + 2, 2, M.hullDark, -PG.mx - pw / 2, PG.y / 2, 31, g); box(pw, PG.y + 2, 2, M.hullDark, PG.mx + pw / 2, PG.y / 2, 31, g); box(OW, ph, 2, M.hullDark, 0, PG.my + ph / 2, 31, g); }
  box(2 * PG.mx, 1, 1.5, M.hazard, 0, PG.my - .4, 32, g); box(1, PG.my, 1.5, M.hazard, -PG.mx - .6, PG.my / 2 - .2, 32, g); box(1, PG.my, 1.5, M.hazard, PG.mx + .6, PG.my / 2 - .2, 32, g);
  const nm = screen(g, 18, 4, 512, 114, (c, w, h) => { c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.fillStyle = '#f08a4b'; c.font = '700 92px ' + FT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('КОВШ · ПОРТ', w / 2, h / 2 + 6); }, V(0, PG.my + (PG.y + 2 - PG.my) / 2, 32.1), 0);
  // the berth number, 16 m tall on the left pillar: from the approach it fills about a fifth of the frame
  { const t = canvasTex(256, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '700 640px ' + FT; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      // the digit itself fills 90% of the plate's height (condensed to fit): the figure, not the plate, is a fifth of the frame on approach
      const mt = c.measureText('3'), gh = (mt.actualBoundingBoxAscent || 448) + (mt.actualBoundingBoxDescent || 0), k = h * .9 / gh;
      c.save(); c.translate(w / 2, h / 2 + (gh / 2 - (mt.actualBoundingBoxDescent || 0)) * k); c.scale(.62 * k, k); c.lineWidth = 18 / k; c.strokeStyle = '#16120e'; c.strokeText('3', 0, 0); c.fillStyle = '#e3b021'; c.fillText('3', 0, 0); c.restore(); });
    const bn = new T.Mesh(new T.PlaneGeometry(7, 16), std({ map: t, transparent: true, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35, roughness: .7 })); bn.position.set(-(PG.mx + (PG.x + 2 - PG.mx) / 2 + .5), 10, 32.06); g.add(bn); PORT.berthNo = bn; }
  for (let i = 0; i < Math.round(PG.my / 2.1); i++) { blinker(g, -PG.mx - 1.5, 1 + i * 2.1, 33, 0xf08a4b, 2, i * .1, 1.4); blinker(g, PG.mx + 1.5, 1 + i * 2.1, 33, 0xf08a4b, 2, i * .1, 1.4); }
  // inside
  const IW = 2 * PG.x, ID = 30 - PG.z0, IZ = (30 + PG.z0) / 2;
  const fl = box(IW, .2, ID, M.floor, 0, -.1, IZ, g);
  const iw = M.concrete;
  box(.4, PG.y, ID, iw, PG.x + .2, PG.y / 2, IZ, g); box(IW, .4, ID, M.wall, 0, PG.y + .2, IZ, g); box(IW, PG.y, .4, iw, 0, PG.y / 2, PG.z0 - .2, g);
  for (let z = PG.z0 + 4; z <= 26; z += 8) { box(IW, .8, .8, M.hullDark, 0, PG.y - .5, z, g); for (const x of [-20, 0, 20]) { const ls = box(.25, .12, 4, glow(0xffb86b, 1.8), x, PG.y - 1, z + 4, g); ls.castShadow = false; } }
  for (const [x, z] of [[-24, -66], [24, -66], [-24, -32], [24, -32], [-24, 0], [24, 0], [-12, 16], [12, 16]]) { const pl = new T.PointLight(0xffb070, 1.5, 44, 1.5); pl.position.set(x, PG.y - 3, z); g.add(pl); portLights.push(pl); }
  const sl = new T.SpotLight(0xffd0a0, 3, 60, .8, .6, 1.2); sl.position.set(6, 19, 16); sl.target.position.set(6, 0, 16); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -.0004; g.add(sl); g.add(sl.target);
  // pad 3
  const pad = new T.Mesh(new T.CircleGeometry(9, 48), std({ map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#3a3e44'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e3b021'; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 14, 0, Math.PI * 2); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 40, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(227,176,33,.8)'; c.font = '700 220px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('3', w / 2, h / 2 + 14); }), roughness: .7, metalness: .3 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(DOCKOFF.x, .01, DOCKOFF.z); g.add(pad);   // under the ship's spot
  PADL.list = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; PADL.list.push(lamp(g, Math.cos(a) * 9.4 + DOCKOFF.x, .15, Math.sin(a) * 9.4 + DOCKOFF.z, 0xe2574c, .9, 3)); }
  for (const [x, z] of [[-4.5, -24], [4.5, -24], [-6.5, 12], [6.5, 12]]) { const c = new T.Group(); c.position.set(x + DOCKOFF.x, 0, z + DOCKOFF.z); g.add(c); box(1.2, .4, 1.4, M.dark, 0, .2, 0, c); box(.5, .9, .5, M.yellow, x < 0 ? -.35 : .35, .6, 0, c); PADL.clamps.push(c); }
  // the magnetic guide: a blue line on the floor from the lift to both lanes, up to the ramp's foot
  const gl = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); const m = new T.Mesh(new T.PlaneGeometry(.18, L), glow(0x6db3c0, 1.6)); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(x1 - x0, z1 - z0); m.position.set((x0 + x1) / 2, .02, (z0 + z1) / 2); g.add(m); return m; };
  { const L = 2.4; GUIDE.push(gl(-L, 22, 15, 22), gl(-L, 22, -L, 16.8), gl(L, 22, L, 16.8)); }   // to the hold's lanes (v2: ±2.4)
  // painted paths (decals): a worn amber walkway beside the cart guide, chevrons and a ЛИФТ stencil pointing to the lift
  { const ct = canvasTex(512, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h); const r = rng(77);
      c.fillStyle = 'rgba(214,150,40,.85)'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
      for (let x = 0; x < 384; x += 128) { c.beginPath(); c.moveTo(x + 20, 26); c.lineTo(x + 70, 64); c.lineTo(x + 20, 102); c.lineTo(x + 46, 102); c.lineTo(x + 96, 64); c.lineTo(x + 46, 26); c.closePath(); c.fill(); }
      c.font = '700 64px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ЛИФТ', 448, 66);   // the stencil rides in the same strip: one texture
      c.globalCompositeOperation = 'destination-out';   // wear: boots and wheels took the paint off in patches
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${.2 + r() * .6})`; c.fillRect(r() * w, r() * h, 2 + r() * 26, 1 + r() * 4); }
      c.globalCompositeOperation = 'source-over'; });
    ct.wrapS = T.RepeatWrapping; ct.repeat.set(3, 1);
    const dm = new T.MeshStandardMaterial({ map: ct, transparent: true, roughness: .55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const walk = new T.Mesh(new T.PlaneGeometry(16, 1.2), dm); walk.rotation.x = -Math.PI / 2; walk.position.set(5, .012, 23.5); walk.receiveShadow = true; g.add(walk);
    PORT.path = walk; }
  // the lift: a platform flush with the floor, a pit under it, a post with a button and a beacon
  const lg = LIFT.g = new T.Group(); lg.position.set(15, 0, 22); g.add(lg);
  box(3, .25, 5.8, M.hullDark, 0, -.125, 0, lg);
  box(.2, .02, 5.8, M.hazard, -1.5, .01, 0, lg); box(.2, .02, 5.8, M.hazard, 1.5, .01, 0, lg);
  const pit = new T.Mesh(new T.BoxGeometry(3.3, 8, 6.1), M.black.clone()); pit.material.side = T.BackSide; pit.position.set(15, -4, 22); g.add(pit);
  for (const [x, z] of [[13.35, 18.95], [16.65, 18.95], [13.35, 25.05], [16.65, 25.05]]) box(.25, 1.2, .25, M.yellow, x, .6, z, g);
  const post = new T.Group(); post.position.set(18, 0, 19.5); g.add(post);
  box(.5, 1.3, .4, M.dark, 0, .65, 0, post);
  LIFT.btn = cyl(.12, .12, .08, glow(0x7fd8a0, 2.2), 16, post); LIFT.btn.rotation.x = Math.PI / 2; LIFT.btn.position.set(0, 1.12, -.22); LIFT.btn.userData.pick = 'liftBtn';
  LIFT.bcn = lamp(post, 0, 1.5, 0, 0xf08a4b, .9, 0);
  const tag = screen(post, .46, .2, 128, 56, (c, w, h) => label(c, w, h, 'ЛИФТ · СКЛАД', { size: 26 }), V(0, .85, -.21), Math.PI);
  // the cart: a low omni platform with a handle bar at +z
  const cg = CARTG.g = new T.Group(); g.add(cg);
  box(2.7, .35, 5.5, M.yellow, 0, .32, 0, cg); box(2.5, .12, 5.3, M.dark, 0, .55, 0, cg);
  for (const x of [-1.1, 1.1]) for (const z of [-2.4, 2.4]) { const w = cyl(.22, .22, .2, M.rubber, 12, cg); w.rotation.z = Math.PI / 2; w.position.set(x, .22, z); }
  box(.08, 1.05, .08, M.dark, -1.1, .9, 2.85, cg); box(.08, 1.05, .08, M.dark, 1.1, .9, 2.85, cg);
  const hb = box(2.3, .1, .1, M.rubber, 0, 1.4, 2.85, cg); hb.userData.pick = 'cart';
  const hh = new T.Mesh(new T.BoxGeometry(2.6, .5, .4), new T.MeshBasicMaterial({ visible: false })); hh.position.set(0, 1.3, 2.85); hh.userData.pick = 'cart'; cg.add(hh);
  CARTG.mag = lamp(cg, 0, .62, -2.7, 0xf08a4b, .6, 3);
  CARTG.fwd = lamp(cg, 0, .5, -2.8, 0x6db3c0, .4, 0);
  // board and terminal on the right wall
  SCR.portBoard = screen(g, 9, 5, 1024, 568, (c, w, h) => drawPortBoard(c, w, h), V(21.95 + PW, 8, 9), -Math.PI / 2);
  const kiosk = new T.Group(); kiosk.position.set(19.6 + PW, 0, 13); g.add(kiosk);
  box(.7, 1.1, 1.1, M.dark, 0, .55, 0, kiosk); const kh = box(.5, .7, 1.0, M.dark, .1, 1.4, 0, kiosk); kh.rotation.z = -.3;
  SCR.portTerm = screen(kiosk, .9, .58, 512, 330, (c, w, h) => drawPortTerm(c, w, h), V(-.17, 1.47, 0), -Math.PI / 2, -.3);
  SCR.portTerm.userData.pick = 'portTerm';
  SCR.portSlot = box(.5, .02, .2, M.black, -.38, 1.0, 0, kiosk);
  // the water plant behind a long window on the left wall: tanks that go dark or blue
  const win = new T.Mesh(new T.PlaneGeometry(30, 10), M.glass); win.position.set(-21.9 - PW, 8, -6); win.rotation.y = Math.PI / 2; g.add(win);
  box(.5, .6, 31, M.hullDark, -21.8 - PW, 2.9, -6, g); box(.5, .6, 31, M.hullDark, -21.8 - PW, 13.2, -6, g);
  // cut the wall where the window is: rebuild the left wall in pieces
  { const x = -22.2 - PW, bz = (PG.z0 - 21) / 2, bd = -21 - PG.z0;
    box(.4, PG.y, 15, iw, x, PG.y / 2, 22.5, g); box(.4, PG.y, bd, iw, x, PG.y / 2, bz, g); box(.4, 3, 30, iw, x, 1.5, -6, g); box(.4, PG.y - 13, 30, iw, x, (PG.y + 13) / 2, -6, g); }
  const hall = new T.Mesh(new T.BoxGeometry(26, 20, 34), M.concrete.clone()); hall.material.side = T.BackSide; hall.position.set(-35.4 - PW, 10, -6); g.add(hall);
  for (const z of [-17, -6, 5]) {
    const tk = new T.Group(); tk.position.set(-34 - PW, 0, z); g.add(tk);
    cyl(3.6, 3.6, 13, M.steel, 28, tk).position.y = 6.5;
    const core = new T.Mesh(new T.CylinderGeometry(3.3, 3.3, 9, 28, 1, true), new T.MeshBasicMaterial({ color: 0x0b2030, transparent: true, opacity: .9 })); core.position.y = 6.5; core.material.side = T.DoubleSide;
    // a window band in the tank that shows the water
    const wb = new T.Mesh(new T.CylinderGeometry(3.62, 3.62, 7, 28, 1, true, -.9, 1.8), new T.MeshStandardMaterial({ color: 0x0d2430, emissive: new T.Color(0x2a9ad0), emissiveIntensity: 0, metalness: .1, roughness: .2 }));
    wb.position.y = 6.5; wb.rotation.y = Math.PI / 2; tk.add(wb);
    PLANT.tanks.push(wb);
    for (let k = 0; k < 4; k++) box(.4, .4, 6, M.dark, 4, 2 + k * 3, 0, tk);
  }
  PLANT.light = new T.PointLight(0x48b8f0, 0, 40, 1.4); PLANT.light.position.set(-30 - PW, 9, -6); g.add(PLANT.light);
  {
    const n = 300, ps = new Float32Array(n * 3), r2 = rng(5);
    for (let i = 0; i < n; i++) ps.set([-34 - PW + 3.6 + .02, 3 + r2() * 7, [-17, -6, 5][i % 3] + (r2() - .5) * 4], i * 3);
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(ps, 3));
    PLANT.bubbles = new T.Points(bg, new T.PointsMaterial({ color: 0xbfe6ff, size: .12, transparent: true, opacity: 0, depthWrite: false }));
    g.add(PLANT.bubbles);
  }
  // outside on the rock: tanks, an antenna, the mouth field and the scan gate on the approach
  for (const [x, z] of [[-60, -40], [-80, -10], [60, -50]]) { const t = cyl(10, 10, 26, M.steel, 24, g); t.position.set(x, 22, z); lamp(g, x, 36, z, 0xe2574c, 3, 4); }
  const ant = cyl(.6, .9, 60, M.steel, 8, g); ant.position.set(30, 50, -30); blinker(g, 30, 81, -30, 0xe2574c, 1.5, 0, 6);
  const ff = new T.Mesh(new T.PlaneGeometry(2 * PG.mx, PG.my - 1), HUBFF.m.material.clone()); ff.material.uniforms = T.UniformsUtils.clone(HUBFF.m.material.uniforms); ff.material.uniforms.c.value = new T.Color(0xe2574c); ff.position.set(0, (PG.my - 1) / 2, 31.2); g.add(ff); PADL.ff = ff;
  const GR = 44;   // the scan gate: the 60 m wide v2 passes with room
  const gate = new T.Mesh(new T.TorusGeometry(GR, 1.6, 10, 64), M.hullDark); gate.position.set(0, 9, 320); g.add(gate); SCANG.g = gate;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; SCANG.l.push(blinker(g, Math.cos(a) * GR, 9 + Math.sin(a) * GR, 322, 0x6db3c0, 2.4, i / 12, 4)); }
  SCANG.sweep = new T.Mesh(new T.CircleGeometry(GR - 1, 48), new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })); SCANG.sweep.position.set(0, 9, 320); g.add(SCANG.sweep);
  // a few service lights on the rock and around the mouth, the warm sodium of a frontier port
  const r3 = rng(31); for (let i = 0; i < 40; i++) { const v = V(r3() - .5, r3() * .6 - .1, r3() * .5 + .2).normalize().multiplyScalar(140 + r3() * 30); lamp(g, v.x, v.y, v.z - 150, 0xffb070, 3 + r3() * 4, 3); }
}

// wave 2 (research «Ангар»): the port's own scale cues and haze, by the same recipe as dock 2 (02t-zhangar): crate stacks,
// cones by the lift, a catwalk on the right and back walls, height marks, the pad's name on the floor, a warm haze and the
// spill of light through the mouth. The lift (5 s down, 3 s up, 06-flow) stays as it was.
hangarDress(PORT, {
  seed: 23, floorText: 'ПЛОЩАДКА 3', solid: HG_SOLID,
  stacks: [[-17.5, 24, 4], [17.2 + PW, -24, 3], [-17.6 - PW, PG.z0 + 2.8, 2]],
  cones: [[12.6, 26.2], [17.6, 26.2], [-6.2, 12.4], [6.2, 12.4]],
  walks: [[21.0 + PW, PG.z0 + 4, 21.0 + PW, 3, 6, 1], [-21.0 - PW, PG.z0 + .6, 12, PG.z0 + .6, 6, 1]],
  drums: [[-11, -4]], loaders: [[-15, 16, .3]],
  columns: [[21.97 + PW, -12, -Math.PI / 2]],
  floorNum: [[0, -12.5, 0, 8]], floorWalk: [[9, 21.6, 0]], floorWarn: [[-7, 18, 0]],
  paint: [['ПЛОЩАДКА 3', 0, 15, PG.z0 + .25, 0, 5], ['КОВШ', -PG.x + .15, 13, -40, Math.PI / 2, 5], ['КОВШ', PG.x - .15, 13, -40, -Math.PI / 2, 5],
    ['ГРУЗОВОЙ ЛИФТ · СКЛАД', PG.x - .15, 7, 22, -Math.PI / 2, .9], ['УРОВЕНЬ 0', PG.x - .15, 1.8, 10, -Math.PI / 2, .45]],
  haze: [[0, .3, (30 + PG.z0) / 2, 2 * PG.x - 4, 28 - PG.z0, 0xffc890, .045], [0, 1.4, 27, 30, 8, 0xffb070, .05]],
  beams: [[0, PG.y - 4, 30.2, 2 * PG.mx - 4, PG.my - 1, Math.PI, -.5, 0xffc890, .06]],
});
HG_SOLID.push({ g: PORT, x0: -16.1, x1: -13.9, z0: 14.5, z1: 17.5, y0: -1, y1: 3 }, { g: PORT, x0: -11.4, x1: -10.6, z0: -4.4, z1: -3.6, y0: -1, y1: 1 });

// ================= the quantum route (Alex 17.12: «варп-прыжок, как в Star Citizen, Quantum Drive»; HANDOVER item 7) =================
// Two jumps each way and no straight line from hangar to hangar: out of the station's no-weapons zone to its edge buoy
// (BEACON), a long jump to a point off the target's moon (QMID), a short one to the belt's entry (DROP), then by hand
// through the belt's rocks (06p) to the hangar. The world here is 14 km across; what the jumps stand for is the system's
// scale, shown in millions of km (QT.sys1, QT.sys2: 40 million km and 1 000 km, as Crusader to microTech is ~43 million
// km in SC). Decided by the agent after Star Citizen, Alex has not seen it.
const BEACON_HUB = V(-1700, 260, -1700), BEACON_PORT = PORT_AT.clone().add(V(1800, 240, 2100));
const QMID_OUT = V(5200, 900, -8600), QMID_BACK = V(-5400, 700, -5600);
const DROP_PORT = PORT_AT.clone().add(V(700, 50, 2400)), DROP_HUB = V(-900, 120, -2600);
const QT = { sys1: 40.2e9, sys2: 1.0e6, dur1: 150, dur2: 8, spool: 7, cal: 5, cone: 5, zone: 2000 };
function beacon(at, c) {
  const g = new T.Group(); g.position.copy(at); scene.add(g);
  const mast = cyl(.6, .6, 30, M.hullDark, 8, g);
  const r = new T.Mesh(new T.TorusGeometry(14, .5, 8, 48), glow(c, 2)); g.add(r);
  const s = lamp(g, 0, 0, 0, c, 60, 1.2); const t = lamp(g, 0, 15, 0, c, 6, 4);
  blinkers.push({ b: t, per: 1.2, ph: 0 });
  return { g, r, s };
}
const BCN = { hub: beacon(BEACON_HUB, 0x6db3c0), port: beacon(BEACON_PORT, 0xf0b22e) };
const PIRATE = new T.Group(); PIRATE.visible = false; scene.add(PIRATE);
{
  const mat = std({ color: 0x1b1e22, metalness: .7, roughness: .35 });
  const body = new T.Mesh(taper(9, 3, 18, .2, .4), mat); PIRATE.add(body);
  for (const s of [-1, 1]) { const w = box(10, .5, 7, mat, s * 7, 0, 4, PIRATE); w.rotation.z = s * -.18; lamp(PIRATE, s * 11.5, -.6, 6, 0xe2574c, 2, 4); }
  lamp(PIRATE, 0, .4, -8.5, 0xe2574c, 1.6, 5);
  for (const s of [-1, 1]) lamp(PIRATE, s * 2.5, 0, 9.5, 0xff6a3a, 4, 3);
  PIRATE.tracers = [];
  for (let i = 0; i < 10; i++) { const t = new T.Mesh(new T.BoxGeometry(.25, .25, 14), glow(0xff5a3a, 4)); t.visible = false; scene.add(t); PIRATE.tracers.push({ m: t, life: 0, v: V() }); }
}
