// The house of the three posts, for the manager bench (Misha's slice, a proposal). One residential block on the
// free land east of the housing block 3, at real scale: a tall greybox block with lit windows, a paved way to it
// from the avenue, an entrance door, a lobby with a board of residents and a lift, and on three floors three
// flats of the three posts the bench lets you hold. The privilege is seen at a glance, in four things:
//   - the worker's flat: 24 m², one room, ceiling 2.45 m, a window of 2 × 1.3 m, six pieces of furniture;
//   - the shop manager's flat: 45 m², two rooms, ceiling 2.9 m, two windows, ten pieces;
//   - the mayor's flat: 90 m², a hall, a living room with a big table, a study and a bedroom, ceiling 3.8 m,
//     a panoramic window of 9 m toward the works and two windows toward the city, about twenty-five pieces.
// The lift is a cabin that really rides (the pattern of the town hall's lift, written again here): called by a
// panel within reach, it carries the body metre by metre between the lobby and the three floors.
//
// Frame: metres, y up, +z south, as the settlement's. The plot is x 100..178, z 198..248; the house stands in
// x 120..156, z 224..234, the way to it runs along z 198..204 from the avenue. Nothing here sleeps, skips time or
// shows a screen: the flats are places to walk in and look at.
//
// Greybox simplifications, marked: the floors between the three flats are not built (the walls round them are
// closed and lit as if they were); the doors are leaves you open by hand and leave open; furniture is boxes.
export function buildHomes({THREE, scene, solids, floors, blockers, S, panel, text, INK, shop, district, camera, post, names}) {
  const {lam, OUT, IN, NIGHT, glass, lampIn, ob, deco, wall, many, plate, rnd, WARM, COOL, V3} = S.kit;
  const pick = [];
  const H = 55.4;   // the height of the house
  const BX = {x1: 120, x2: 156, z1: 224, z2: 234};
  const T = 0.4;    // the thickness of the outer walls: 0.12 of outside skin, 0.28 inside
  const IX1 = BX.x1 + T, IX2 = BX.x2 - T, IZ1 = BX.z1 + T, IZ2 = BX.z2 - T;
  const STOPS = [0, 6, 27, 51];                      // the floors of the lift: the lobby and the three flats
  const KEYS = ['', 'worker', 'shop', 'mayor'];      // which flat is at which stop

  // ---------- small builders ----------
  const solid = (...a) => ob(...a, {solid: true});
  const body = (...a) => ob(...a, {solid: false});
  // a wall of thin boxes with holes (windows, the door), seen from outside by `outer` and from inside by `inner`
  function faceWall(z1, z2, x1, x2, y1, y2, mat, holes, isSolid) {
    const xs = [x1, x2, ...holes.flatMap(h => [h.x1, h.x2])].filter(v => v >= x1 - 1e-9 && v <= x2 + 1e-9).sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) {
      const xa = xs[i], xb = xs[i + 1];
      if (xb - xa < 1e-6) continue;
      const col = holes.filter(h => h.x1 <= xa + 1e-6 && h.x2 >= xb - 1e-6);
      const ys = [y1, y2, ...col.flatMap(h => [h.y1, h.y2])].filter(v => v >= y1 && v <= y2).sort((a, b) => a - b);
      for (let j = 0; j + 1 < ys.length; j++) {
        const ya = ys[j], yb = ys[j + 1];
        if (yb - ya < 1e-6 || col.some(h => h.y1 <= ya + 1e-6 && h.y2 >= yb - 1e-6)) continue;
        (isSolid ? solid : body)(xa, ya, z1, xb, yb, z2, mat);
      }
    }
  }
  // a thin wall with doorways: axis 'z' runs along z (thin in x: c1..c2), axis 'x' runs along x (thin in z)
  function wallRun(axis, c1, c2, a, b, y1, y2, mat, open = [], door = 2.2) {
    const put = (u1, u2, ya, yb) => axis === 'z' ? solid(c1, ya, u1, c2, yb, u2, mat) : solid(u1, ya, c1, u2, yb, c2, mat);
    let u = a;
    for (const [o1, o2] of open.slice().sort((p, q) => p[0] - q[0])) {
      if (o1 > u) put(u, o1, y1, y2);
      if (y1 + door < y2) put(o1, o2, y1 + door, y2);
      u = o2;
    }
    if (b > u) put(u, b, y1, y2);
  }
  const glassPane = (x1, y1, z1, x2, y2, z2) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, y2 - y1), glass);
    g.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    scene.add(g);
    wall(x1, y1, z1 - 0.05, x2, y2, z2 + 0.05);     // the glass is a wall for the body
  };

  // ---------- the flats ----------
  // x1..x2, z1..z2 are the inside of the flat; the window wall is the south one (the mayor's flat has the north one too)
  const FLATS = {
    worker: {key: 'worker', title: 'Квартира рабочего', who: 'рабочий', n: 4, floor: 3, Y: STOPS[1], ceil: 2.45, x1: 130.7, x2: 136.7, z1: 229.6, z2: 233.6, door: {z: 230.4, w: 1.0},
      c: {floor: 0x6c7076, wall: 0x8f948c, wood: 0x8a7a64, cloth: 0x6a7f8e, metal: 0x9aa0a6}, windows: [], pieces: []},
    shop: {key: 'shop', title: 'Квартира начальника цеха', who: 'начальник цеха', n: 31, floor: 10, Y: STOPS[2], ceil: 2.9, x1: 130.7, x2: 138.2, z1: 227.6, z2: 233.6, door: {z: 228.6, w: 1.0},
      c: {floor: 0x8b7355, wall: 0xb9ad98, wood: 0x6e4f33, cloth: 0x4f6a5a, metal: 0xaab0b6}, windows: [], pieces: []},
    mayor: {key: 'mayor', title: 'Квартира мэра', who: 'мэр поселения', n: 72, floor: 18, Y: STOPS[3], ceil: 3.8, x1: 130.7, x2: 140.5, z1: 224.4, z2: 233.6, door: {z: 231.0, w: 1.2},
      c: {floor: 0x5e4129, wall: 0xcdbf9f, wood: 0x3d2616, cloth: 0x6b2c2f, metal: 0xc9a85a}, windows: [], pieces: []},
  };
  for (const f of Object.values(FLATS)) { f.area = (f.x2 - f.x1) * (f.z2 - f.z1); f.top = f.Y + f.ceil; }

  // the holes of the outer walls: the door of the house and the windows of the flats (the window is real glass)
  const holesN = [{x1: 126.5, x2: 129.5, y1: 0, y2: 2.7}], holesS = [];
  const win = (f, side, x1, x2, sill, hgt) => {
    const h = {x1, x2, y1: f.Y + sill, y2: f.Y + sill + hgt};
    (side === 'n' ? holesN : holesS).push(h);
    f.windows.push({side, w: x2 - x1, h: hgt, area: (x2 - x1) * hgt});
  };
  win(FLATS.worker, 's', 132.4, 134.4, 0.9, 1.3);
  win(FLATS.shop, 's', 131.4, 134.4, 0.7, 1.7); win(FLATS.shop, 's', 136.0, 137.4, 0.9, 1.5);
  win(FLATS.mayor, 'n', 131.2, 140.0, 0.3, 3.2);
  win(FLATS.mayor, 's', 134.0, 136.8, 0.8, 2.6); win(FLATS.mayor, 's', 137.8, 140.2, 0.8, 2.6);
  for (const f of Object.values(FLATS)) { f.glass = f.windows.reduce((a, w) => a + w.area, 0); f.widest = Math.max(...f.windows.map(w => w.w)); }

  // ---------- the shell ----------
  const outer = OUT.home, inner = IN.wall;
  faceWall(BX.z1, BX.z1 + 0.12, BX.x1, BX.x2, 0, H, outer, holesN, false); faceWall(BX.z1 + 0.12, IZ1, BX.x1, BX.x2, 0, H, inner, holesN, true);
  faceWall(IZ2, BX.z2 - 0.12, BX.x1, BX.x2, 0, H, inner, holesS, true); faceWall(BX.z2 - 0.12, BX.z2, BX.x1, BX.x2, 0, H, outer, holesS, false);
  for (const [xa, xb, mat, sol] of [[BX.x1, BX.x1 + 0.12, outer, false], [BX.x1 + 0.12, IX1, inner, true], [IX2, BX.x2 - 0.12, inner, true], [BX.x2 - 0.12, BX.x2, outer, false]]) (sol ? solid : body)(xa, 0, IZ1, xb, H, IZ2, mat);
  solid(BX.x1 - 0.2, H - 0.6, BX.z1 - 0.2, BX.x2 + 0.2, H, BX.z2 + 0.2, OUT.wallDark);                 // the roof
  body(BX.x1 + 3, H, BX.z1 + 2, BX.x2 - 3, H + 3, BX.z2 - 2, OUT.wall);                                // the machinery on it
  // glass and frames in the holes of the outer walls
  for (const [list, zIn, zOut] of [[holesN, IZ1, BX.z1], [holesS, IZ2, BX.z2]]) for (const h of list) {
    if (h.y1 === 0) continue;                                                                          // (the door of the house has no glass)
    glassPane(h.x1, h.y1, (zIn + zOut) / 2, h.x2, h.y2, (zIn + zOut) / 2);
    const zc = zOut + (zOut > zIn ? -0.06 : 0.06);
    for (let x = h.x1; x <= h.x2 + 0.01; x += (h.x2 - h.x1) > 4 ? 2.2 : (h.x2 - h.x1)) deco(x - 0.04, h.y1, zc - 0.05, x + 0.04, h.y2, zc + 0.05, OUT.steel);
    deco(h.x1, h.y1 - 0.05, zc - 0.08, h.x2, h.y1, zc + 0.08, OUT.steel); deco(h.x1, h.y2, zc - 0.08, h.x2, h.y2 + 0.05, zc + 0.08, OUT.steel);
  }
  // windows lit from outside (dark by day, as the other housing): where there is no real window
  {
    const hN = [...holesN, {x1: 122.9, x2: 133.1, y1: 4.2, y2: 5.8}];   // the door and the name over it
    const list = [], cols = [], inHole = (x1, y1, x2, y2, hs) => hs.some(h => x2 > h.x1 - 0.5 && x1 < h.x2 + 0.5 && y2 > h.y1 - 0.5 && y1 < h.y2 + 0.5);
    for (let a = BX.x1 + 2; a < BX.x2 - 3; a += 4.4) for (let y = 4; y < H - 3; y += 3.6) {
      if (rnd() > 0.38) continue;
      const c = rnd() < 0.78 ? WARM : COOL;
      if (!inHole(a, y, a + 2.6, y + 1.8, hN)) { list.push([a, y, BX.z1 - 0.12, a + 2.6, y + 1.8, BX.z1]); cols.push(c); }
      if (!inHole(a, y, a + 2.6, y + 1.8, holesS)) { list.push([a, y, BX.z2, a + 2.6, y + 1.8, BX.z2 + 0.12]); cols.push(c); }
    }
    for (let a = BX.z1 + 1.5; a < BX.z2 - 3; a += 4.4) for (let y = 4; y < H - 3; y += 3.6) {
      if (rnd() > 0.38) continue;
      const c = rnd() < 0.78 ? WARM : COOL;
      list.push([BX.x2, y, a, BX.x2 + 0.12, y + 1.8, a + 2.6], [BX.x1 - 0.12, y, a, BX.x1, y + 1.8, a + 2.6]); cols.push(c, c);
    }
    many(list, NIGHT.win, cols);
  }
  // the door of the house: a canopy, a lamp, the name
  deco(125.6, 3.1, BX.z1 - 1.6, 130.4, 3.3, BX.z1, OUT.wallDark);
  deco(126.0, 3.0, BX.z1 - 1.5, 130.0, 3.1, BX.z1 - 0.1, NIGHT.lamp);
  { const p = plate(10, 1.6, 128, 128, 5.0, BX.z1 - 0.13, 'n'); p.paint((g, W, Hh) => { g.fillStyle = 'rgba(11,17,23,0.92)'; g.fillRect(0, 0, W, Hh); text(g, 'ЖИЛОЙ БЛОК 4', W / 2, Hh * 0.68, Hh * 0.6, INK.text, {align: 'center', weight: 600}); }); p.mesh.userData = {kind: 'hinfo', text: 'Жилой блок 4 · три квартиры на трёх этажах: рабочего, начальника цеха, мэра'}; pick.push(p.mesh); }

  // ---------- the way from the avenue ----------
  deco(13.6, -0.06, 198, 128, -0.015, 204, OUT.plaza);                 // along the avenue's east edge, south of the dock
  deco(124.5, -0.06, 204, 131.5, -0.015, BX.z1 - 0.1, OUT.plaza);      // and up to the door
  for (let x = 20; x < 128; x += 16) { deco(x - 0.12, 0, 204.6, x + 0.12, 5.5, 204.9, OUT.steel); deco(x - 1.1, 5.4, 204.5, x + 1.1, 5.6, 205, NIGHT.lamp); }
  deco(124.2, 0, 223.0, 124.5, 3.1, 223.3, OUT.steel); deco(131.5, 0, 223.0, 131.8, 3.1, 223.3, OUT.steel);
  { const p = plate(7.5, 1.2, 128, 17.6, 3.2, 200.2, 'w'); p.paint((g, W, Hh) => { g.fillStyle = 'rgba(11,17,23,0.92)'; g.fillRect(0, 0, W, Hh); text(g, 'ЖИЛОЙ БЛОК 4  →', W / 2, Hh * 0.7, Hh * 0.55, INK.text, {align: 'center', weight: 600}); });
    deco(17.5, 0, 200.6, 17.7, 3.2, 200.8, OUT.steel); p.mesh.userData = {kind: 'hinfo', text: 'Жилой блок 4: тропа вдоль дока, сто метров на восток'}; pick.push(p.mesh); }

  // ---------- the lobby: the ground floor ----------
  const LB = {x1: IX1, x2: 140, z1: IZ1, z2: IZ2, h: 4.6};
  floors.push({x1: LB.x1, x2: LB.x2, z1: LB.z1, z2: LB.z2, h: () => 0});
  body(LB.x1, -0.1, LB.z1, LB.x2, 0, LB.z2, IN.floor);
  solid(LB.x2 - 0.2, 0, LB.z1, LB.x2, LB.h, LB.z2, IN.wall);
  // lobby ceiling, with the shaft left open
  const SH = {x1: IX1, x2: 124.2, z1: IZ1, z2: 228.2};                  // the inside of the shaft
  const slab = (x1, y1, z1, x2, y2, z2, mat) => { body(x1, y1, z1, x2, y2, z2, mat); };
  slab(124.4, LB.h, IZ1, LB.x2, 5.7, IZ2, IN.wall); slab(IX1, LB.h, 228.4, 124.4, 5.7, IZ2, IN.wall);
  for (const x of [123, 127, 133, 137]) body(x - 0.9, LB.h - 0.06, 228.8, x + 0.9, LB.h, 229.0, lampIn);
  const lobbyLight = new THREE.PointLight(0xffe2c0, 10, 22, 1.3); lobbyLight.position.set(131, 3.6, 229); scene.add(lobbyLight);
  // furniture of the lobby: a bench, the mailboxes, a plant (not counted: it belongs to nobody)
  const lobbyPiece = (name, x1, y1, z1, x2, y2, z2, mat, collide = true) => { const m = (collide ? solid : body)(x1, y1, z1, x2, y2, z2, mat); m.userData = {kind: 'hinfo', text: `${name} · вестибюль`}; return m; };
  lobbyPiece('скамья', 126, 0, 232.6, 129.4, 0.45, 233.5, lam(0x6e4f33));
  lobbyPiece('почтовые ящики', 139.4, 0.9, 226, 139.8, 1.9, 231.6, lam(0x9aa0a6), false);
  lobbyPiece('растение в кадке', 138.4, 0, 232.5, 139.2, 1.5, 233.3, lam(0x3f6b3a));
  // the board of residents on the south wall of the lobby
  const board = plate(3.4, 1.8, 360, 134, 1.75, IZ2 - 0.02, 'n');
  board.mesh.userData = {kind: 'hinfo', text: 'Доска жильцов · три квартиры: мэр, начальник цеха, рабочий'}; pick.push(board.mesh);
  const nameplates = {};   // the nameplate of each flat, on the wall of its landing

  // ---------- the lift ----------
  const L = {y: 0, v: 0, target: 0};
  const SHAFT_TOP = H - 0.7;
  const OPEN = [225.0, 227.4];      // the width of the cabin door along z
  solid(IX1, 0, SH.z2, 124.4, SHAFT_TOP, 228.4, IN.steel);                                              // the south wall of the shaft
  {
    wallRun('z', 124.2, 124.4, IZ1, OPEN[0], 0, SHAFT_TOP, IN.steel);
    wallRun('z', 124.2, 124.4, OPEN[1], 228.4, 0, SHAFT_TOP, IN.steel);
    for (let k = 0; k < STOPS.length; k++) {                                                            // between the doors of the cabin
      const y1 = STOPS[k] + 2.4, y2 = k + 1 < STOPS.length ? STOPS[k + 1] : SHAFT_TOP;
      if (y2 > y1) solid(124.2, y1, OPEN[0], 124.4, y2, OPEN[1], IN.steel);
    }
  }
  floors.push({x1: SH.x1, x2: 124.4, z1: SH.z1, z2: SH.z2, h: () => L.y});                             // the cabin's floor, with the sill
  const gates = STOPS.map(y => {                                                                         // the shaft door of a floor where the cabin is not
    const s = {x1: 124.2, x2: 124.4, y1: y, y2: y + 2.4, z1: OPEN[0], z2: OPEN[1]}; solids.push(s);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, OPEN[1] - OPEN[0]), IN.hullDark || IN.steel);
    m.position.set(124.3, y + 1.2, (OPEN[0] + OPEN[1]) / 2); scene.add(m); blockers.push(m);
    return {s, m, y};
  });
  const cab = new THREE.Group(); scene.add(cab);
  const cabPart = (x1, y1, z1, x2, y2, z2, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1), mat); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); cab.add(m); blockers.push(m); return m; };
  const cabMat = lam(0xb7bcc2), cabDark = lam(0x3d444b);
  cabPart(SH.x1, -0.12, SH.z1, 124.4, 0, SH.z2, cabDark);                 // the floor
  cabPart(SH.x1, 0, SH.z1, SH.x1 + 0.08, 2.5, SH.z2, cabMat);              // the back
  cabPart(SH.x1, 0, SH.z1, 124.2, 2.5, SH.z1 + 0.08, cabMat); cabPart(SH.x1, 0, SH.z2 - 0.08, 124.2, 2.5, SH.z2, cabMat);
  cabPart(SH.x1, 2.5, SH.z1, 124.2, 2.58, SH.z2, cabMat);
  cabPart(122, 2.46, 225.6, 123.2, 2.5, 226.8, lampIn);
  const cabLight = new THREE.PointLight(0xfff0d8, 3, 7, 1.5); cabLight.position.set(122.3, 2.2, 226.3); cab.add(cabLight);
  // the buttons of the cabin (one for every stop) and a call panel at every floor
  const floorName = ['вестибюль', 'кв. 4 · рабочий', 'кв. 31 · начальник цеха', 'кв. 72 · мэр'];
  const floorNo = ['1', '3', '10', '18'];
  const btn = STOPS.map((y, k) => {
    const p = panel(THREE, 0.5, 0.3, 120, {depthTest: true, order: 3});
    p.mesh.position.set(SH.x1 + 0.1, 1.2 + (k % 2) * 0.0, 225.1 + k * 0.62); p.mesh.rotation.y = Math.PI / 2;
    p.mesh.userData = {kind: 'hlift', id: 'cab', k}; cab.add(p.mesh); pick.push(p.mesh);
    return p;
  });
  const calls = STOPS.map((y, k) => {
    const p = plate(0.42, 0.3, 150, 124.45, y + 1.35, 227.9, 'e');
    p.mesh.userData = {kind: 'hlift', id: 'call', k}; pick.push(p.mesh);
    return p;
  });
  let liftKey = '';
  const here = k => Math.abs(L.y - STOPS[k]) < 0.03;
  function paintLift() {
    const moving = Math.abs(L.v) > 0.01, near = STOPS.findIndex((y, k) => Math.abs(L.y - y) < 0.03);
    const key = `${moving}${Math.round(L.y / 4)}${near}${L.target}`;
    if (key === liftKey) return;
    liftKey = key;
    btn.forEach((p, k) => p.paint((g, W, Hh) => {
      const on = Math.abs(L.target - STOPS[k]) < 0.01 && moving;
      g.fillStyle = on ? 'rgba(242,179,61,0.28)' : 'rgba(8,18,24,0.94)'; g.fillRect(0, 0, W, Hh);
      g.strokeStyle = on ? INK.attention : INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, Hh - 6);
      text(g, floorNo[k], W / 2, Hh * 0.68, Hh * 0.52, near === k ? INK.calm : INK.text, {align: 'center', weight: 600});
    }));
    calls.forEach((p, k) => p.paint((g, W, Hh) => {
      g.fillStyle = 'rgba(8,18,24,0.94)'; g.fillRect(0, 0, W, Hh);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, Hh - 6);
      text(g, 'ЛИФТ · ' + floorNo[k] + ' эт.', W / 2, 46, 28, INK.dim, {align: 'center', weight: 600});
      text(g, moving ? `едет · ${Math.round(L.y)} м` : near === k ? 'кабина здесь' : 'вызвать', W / 2, 108, 34, moving ? INK.attention : INK.calm, {align: 'center', weight: 600});
    }));
  }
  function placeLift() {
    cab.position.y = L.y;
    for (const g of gates) { const away = Math.abs(L.y - g.y) > 0.03; g.s.y1 = away ? g.y : -9; g.s.y2 = away ? g.y + 2.4 : -9; g.m.visible = away; }
    paintLift();
  }
  function useLift(u) {
    if (Math.abs(L.v) > 0.01) return 'Лифт едет.';
    const to = STOPS[u.k];
    if (Math.abs(L.y - to) < 0.01) return u.id === 'cab' ? `Вы уже на этаже ${floorNo[u.k]}.` : 'Кабина уже здесь.';
    L.target = to;
    return u.id === 'cab' ? `Лифт идёт на этаж ${floorNo[u.k]}: ${floorName[u.k]}.` : 'Лифт идёт к вам.';
  }
  function liftLabel(u, near) {
    if (!near) return u.id === 'cab' ? 'Кнопка этажа — подойдите ближе' : 'Лифт блока 4 — подойдите ближе';
    if (Math.abs(L.v) > 0.01) return `Лифт едет · ${Math.round(L.y)} м`;
    if (u.id === 'cab') return here(u.k) ? `Этаж ${floorNo[u.k]} · ${floorName[u.k]} · вы здесь` : `Лифт: E — на этаж ${floorNo[u.k]} · ${floorName[u.k]}`;
    return here(u.k) ? `Лифт: кабина здесь, заходите · этаж ${floorNo[u.k]}` : `Лифт: E — вызвать кабину на этаж ${floorNo[u.k]}`;
  }
  function setLift(y) { L.y = L.target = y; L.v = 0; placeLift(); }
  function moveLift(dt, P) {
    const d = L.target - L.y;
    if (Math.abs(d) < 1e-4 && !L.v) return;
    const riding = P.pos.x > SH.x1 && P.pos.x < 124.4 && P.pos.z > SH.z1 && P.pos.z < SH.z2 && Math.abs(P.pos.y - L.y) < 0.7;
    const vmax = Math.min(7, Math.sqrt(2 * 2 * Math.abs(d)) + 0.15);
    L.v = Math.sign(d) * Math.min(vmax, Math.abs(L.v) + 2 * dt);
    const step = L.v * dt;
    if (Math.abs(step) >= Math.abs(d)) { L.y = L.target; L.v = 0; } else L.y += step;
    if (riding) { P.pos.y = L.y; P.vy = 0; }
    placeLift();
  }

  // ---------- doors: a leaf on a hinge, opened by hand ----------
  const doors = {};
  function door(id, o) {
    const g = new THREE.Group(); g.position.set(o.hx, o.y, o.hz); scene.add(g);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(o.len, o.h, 0.07), o.mat); leaf.position.set(o.len / 2, o.h / 2, 0);
    g.add(leaf); blockers.push(leaf);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.12), lam(0xc9a85a)); knob.position.set(o.len - 0.14, 1.0, 0); g.add(knob);
    const closed = o.dir === 'x' ? 0 : -Math.PI / 2, open = o.dir === 'x' ? -Math.PI / 2 : -Math.PI;
    const s = o.dir === 'x' ? {x1: o.hx, x2: o.hx + o.len, z1: o.hz - 0.1, z2: o.hz + 0.1} : {x1: o.hx - 0.1, x2: o.hx + 0.1, z1: o.hz, z2: o.hz + o.len};
    Object.assign(s, {y1: o.y, y2: o.y + o.h}); solids.push(s);
    const d = {id, g, leaf, s, k: 0, goal: 0, closed, open, y: o.y, h: o.h};
    leaf.userData = {kind: 'hdoor', id, key: o.key, name: o.name};
    g.rotation.y = closed;
    doors[id] = d;
    return d;
  }
  const useDoor = u => { const d = doors[u.id]; d.goal = d.goal ? 0 : 1; return d.goal ? '' : ''; };
  function moveDoors(dt) {
    for (const d of Object.values(doors)) {
      if (d.k === d.goal) continue;
      d.k = d.goal > d.k ? Math.min(1, d.k + dt / 0.7) : Math.max(0, d.k - dt / 0.7);
      d.g.rotation.y = d.closed + (d.open - d.closed) * d.k;
      d.s.y1 = d.k < 0.5 ? d.y : -9; d.s.y2 = d.k < 0.5 ? d.y + d.h : -9;
    }
  }
  door('main', {hx: 126.5, hz: BX.z1 + 0.2, dir: 'x', len: 3.0, y: 0, h: 2.7, mat: lam(0x4a545e), key: '', name: 'Входная дверь блока 4'});

  // ---------- the floors of the three flats ----------
  const lamp = (x1, y, z1, x2, z2) => body(x1, y - 0.06, z1, x2, y, z2, lampIn);
  function level(f, k) {
    const {Y, ceil, c} = f, top = Y + ceil;
    const mWall = lam(c.wall), mFloor = lam(c.floor);
    const fx2 = f.x2 + 0.2, fz1 = f.z1 - 0.2;
    // the landing (the lift hall) and the flat share one slab and one ceiling; the shaft stays open
    slab(124.4, Y - 0.35, IZ1, 130.4, Y, IZ2, IN.floor); slab(IX1, Y - 0.35, 228.4, 124.4, Y, IZ2, IN.floor);
    slab(130.4, Y - 0.35, Math.max(fz1, IZ1), fx2, Y, IZ2, mFloor);
    slab(124.4, top, IZ1, 130.4, top + 0.3, IZ2, IN.wall); slab(IX1, top, 228.4, 124.4, top + 0.3, IZ2, IN.wall);
    slab(130.4, top, Math.max(fz1, IZ1), fx2, top + 0.3, IZ2, IN.wall);
    floors.push({x1: 124.4, x2: 130.4, z1: IZ1, z2: IZ2, h: () => Y}, {x1: IX1, x2: 124.4, z1: 228.4, z2: IZ2, h: () => Y},
      {x1: 130.4, x2: f.x2, z1: f.z1, z2: f.z2, h: () => Y});
    for (const [x, z] of [[127, 226], [127, 231], [123, 231]]) lamp(x - 0.8, top, z - 0.15, x + 0.8, z + 0.15);
    // the wall between the landing and the flat, and the door in it
    wallRun('z', 130.4, 130.7, IZ1, IZ2, Y, top, mWall, [[f.door.z, f.door.z + f.door.w]]);
    door('d-' + f.key, {hx: 130.55, hz: f.door.z, dir: 'z', len: f.door.w, y: Y, h: 2.15, mat: lam(c.wood), key: f.key, name: f.title});
    // the nameplate by the door, on the landing side
    const pz = f.door.z + f.door.w + 0.5 > IZ2 - 0.3 ? f.door.z - 0.55 : f.door.z + f.door.w + 0.5;
    const np = plate(0.62, 0.34, 220, 130.38, Y + 1.55, pz, 'w');
    np.mesh.userData = {kind: 'hflat', key: f.key}; pick.push(np.mesh); nameplates[f.key] = np;
    // an inscription of the floor, for the lift hall
    const fp = plate(0.8, 0.3, 128, 127, Y + 1.9, IZ1 + 0.02, 's');
    fp.paint((g, W, Hh) => { g.fillStyle = 'rgba(11,17,23,0.92)'; g.fillRect(0, 0, W, Hh); text(g, `ЭТАЖ ${floorNo[k]}`, W / 2, Hh * 0.7, Hh * 0.55, INK.text, {align: 'center', weight: 600}); });
    fp.mesh.userData = {kind: 'hinfo', text: `Этаж ${floorNo[k]} · ${f.title} · кв. ${f.n}`}; pick.push(fp.mesh);
    return {Y, top, mWall, mFloor};
  }
  // a piece of furniture: boxes [x1, z1, x2, z2, y0, y1, material], y relative to the floor; the first of them
  // gives its name to the eyes, all of them stop a body that would bump into them
  function piece(f, name, boxes, collide = true) {
    const Y = f.Y; let bb = null;
    for (const [x1, z1, x2, z2, y0, y1, mat] of boxes) {
      const m = body(x1, Y + y0, z1, x2, Y + y1, z2, mat);
      m.userData = {kind: 'hinfo', text: `${name} · кв. ${f.n}`};
      bb = bb ? {x1: Math.min(bb.x1, x1), x2: Math.max(bb.x2, x2), z1: Math.min(bb.z1, z1), z2: Math.max(bb.z2, z2), y2: Math.max(bb.y2, Y + y1)} : {x1, x2, z1, z2, y2: Y + y1};
    }
    if (collide) solids.push({x1: bb.x1, x2: bb.x2, z1: bb.z1, z2: bb.z2, y1: Y, y2: bb.y2});
    f.pieces.push(name);
  }
  const rug = (f, x1, z1, x2, z2, color) => body(x1, f.Y, z1, x2, f.Y + 0.025, z2, lam(color));
  // a shelf unit: two sides, a back and shelves
  function shelves(f, name, x1, z1, x2, z2, h, n, mat, along = 'z') {
    const boxes = [[x1, z1, x2, z2, 0, 0.05, mat]];
    const t = 0.04;
    if (along === 'z') { boxes.push([x1, z1, x1 + t, z2, 0, h, mat], [x2 - t, z1, x2, z2, 0, h, mat], [x1, z1, x2, z1 + t, 0, h, mat]); }
    else { boxes.push([x1, z1, x2, z1 + t, 0, h, mat], [x1, z2 - t, x2, z2, 0, h, mat], [x1, z1, x1 + t, z2, 0, h, mat]); }
    for (let i = 1; i <= n; i++) boxes.push([x1, z1, x2, z2, h * i / n - 0.02, h * i / n + 0.02, mat]);
    piece(f, name, boxes);
  }
  const bed = (f, name, x1, z1, x2, z2, c, wide) => piece(f, name, [[x1, z1, x2, z2, 0.15, 0.45, lam(c.wood)], [x1 + 0.03, z1 + 0.03, x2 - 0.03, z2 - 0.03, 0.45, 0.6, lam(wide ? 0xe8e2d4 : 0xb9c2c9)],
    [x2 - 0.5, z1 + 0.1, x2 - 0.1, z2 - 0.1, 0.6, 0.68, lam(0xf4f1ea)]]);

  // ===== the worker's flat: one room, a low floor, nothing to spare =====
  {
    const f = FLATS.worker, c = f.c, {Y, top} = level(f, 1);
    wallRun('x', 229.4, 229.6, 130.7, 136.9, Y, top, lam(c.wall)); wallRun('z', 136.7, 136.9, 229.4, IZ2, Y, top, lam(c.wall));
    lamp(132.8, top, 230.6, 134.4, 231.0);
    const l = new THREE.PointLight(0xffe2c0, 5, 9, 1.4); l.position.set(133.7, top - 0.4, 231.5); scene.add(l);
    bed(f, 'кровать', 134.6, 229.7, 136.6, 230.7, c, false);
    piece(f, 'стол', [[132.5, 232.3, 133.8, 233.1, 0.72, 0.76, lam(c.wood)], [132.55, 232.3, 132.6, 233.1, 0, 0.72, lam(c.wood)], [133.7, 232.3, 133.75, 233.1, 0, 0.72, lam(c.wood)]]);
    piece(f, 'стул', [[132.9, 231.6, 133.4, 232.1, 0.42, 0.47, lam(c.wood)], [132.9, 231.6, 133.4, 231.67, 0.47, 0.9, lam(c.wood)], [133.1, 231.8, 133.2, 231.9, 0, 0.42, lam(c.wood)]]);
    piece(f, 'шкафчик', [[131.0, 229.7, 131.6, 230.3, 0, 1.9, lam(c.metal)], [131.25, 229.7, 131.27, 230.3, 0, 1.9, lam(0x555b61)]]);
    piece(f, 'кухонный уголок', [[135.2, 232.95, 136.7, 233.6, 0, 0.9, lam(c.metal)], [135.3, 233.0, 135.8, 233.5, 0.9, 0.93, lam(0x3c4248)], [136.1, 233.05, 136.5, 233.45, 0.9, 0.93, lam(0x25282c)]]);
    piece(f, 'холодильник', [[136.15, 232.2, 136.7, 232.9, 0, 1.5, lam(0xdfe3e6)]]);
    rug(f, 131.4, 230.4, 133.0, 231.4, 0x56606a);
  }
  // ===== the shop manager's flat: two rooms, a middle floor, a desk and a sofa =====
  {
    const f = FLATS.shop, c = f.c, {Y, top} = level(f, 2), mw = lam(c.wall);
    wallRun('x', 227.4, 227.6, 130.7, 138.4, Y, top, mw); wallRun('z', 138.2, 138.4, 227.4, IZ2, Y, top, mw);
    wallRun('z', 135.2, 135.4, 227.6, IZ2, Y, top, mw, [[228.2, 229.2]]);                    // the bedroom, a doorway into it
    lamp(131.6, top, 230.6, 134.0, 231.0); lamp(136.2, top, 230.0, 137.4, 230.3);
    const l = new THREE.PointLight(0xffe2c0, 9, 13, 1.3); l.position.set(134, top - 0.4, 230.6); scene.add(l);
    piece(f, 'диван', [[132.0, 227.7, 134.3, 228.6, 0, 0.45, lam(c.cloth)], [132.0, 227.7, 134.3, 227.95, 0.45, 0.9, lam(c.cloth)], [132.0, 227.7, 132.2, 228.6, 0.45, 0.65, lam(c.cloth)], [134.1, 227.7, 134.3, 228.6, 0.45, 0.65, lam(c.cloth)]]);
    piece(f, 'журнальный столик', [[132.6, 229.3, 133.7, 229.9, 0.3, 0.4, lam(c.wood)], [132.7, 229.35, 133.6, 229.85, 0, 0.3, lam(c.wood)]]);
    piece(f, 'письменный стол', [[131.5, 232.6, 133.5, 233.4, 0.7, 0.75, lam(c.wood)], [131.55, 232.65, 132.1, 233.35, 0, 0.7, lam(c.wood)], [133.4, 232.65, 133.45, 233.35, 0, 0.7, lam(c.wood)]]);
    piece(f, 'стул', [[132.3, 231.8, 132.8, 232.3, 0.42, 0.47, lam(0x555b61)], [132.3, 231.8, 132.8, 231.87, 0.47, 0.9, lam(0x555b61)]]);
    shelves(f, 'стеллаж', 130.75, 230.5, 131.2, 232.0, 1.9, 4, lam(c.wood));
    piece(f, 'кухня', [[134.6, 230.0, 135.15, 233.5, 0, 0.9, lam(c.metal)], [134.65, 230.5, 135.1, 231.5, 0.9, 0.93, lam(0x3c4248)]]);
    piece(f, 'холодильник', [[134.55, 229.35, 135.15, 229.95, 0, 1.7, lam(0xdfe3e6)]]);
    bed(f, 'кровать', 136.3, 227.7, 137.9, 229.7, c, true);
    piece(f, 'шкаф', [[137.6, 230.5, 138.15, 232.8, 0, 2.1, lam(c.wood)]]);
    piece(f, 'тумбочка', [[135.5, 227.7, 136.0, 228.2, 0, 0.5, lam(c.wood)]]);
    rug(f, 132.0, 229.0, 134.2, 230.8, 0x6b5a45);
  }
  // ===== the mayor's flat: a hall, a living room with a big table, a study and a bedroom; the top floor =====
  {
    const f = FLATS.mayor, c = f.c, {Y, top} = level(f, 3), mw = lam(c.wall), wood = lam(c.wood), cloth = lam(c.cloth), gold = lam(c.metal);
    wallRun('z', 140.5, 140.7, IZ1, IZ2, Y, top, mw);
    wallRun('x', 230.0, 230.2, 130.7, 140.5, Y, top, mw, [[131.4, 132.4], [134.4, 135.4], [137.6, 138.6]]);   // the living room above, three rooms below
    wallRun('z', 133.6, 133.8, 230.2, IZ2, Y, top, mw); wallRun('z', 137.2, 137.4, 230.2, IZ2, Y, top, mw);
    for (const [x, z] of [[132, 226], [138, 226], [135, 228.6], [132, 231.8], [135.5, 232], [139, 232]]) lamp(x - 0.9, top, z - 0.2, x + 0.9, z + 0.2);
    for (const [x, z, i, d] of [[135, 227.2, 20, 18], [135.4, 232, 8, 9]]) { const l = new THREE.PointLight(0xffe2c0, i, d, 1.3); l.position.set(x, top - 0.5, z); scene.add(l); }
    // the living room
    piece(f, 'диван', [[130.8, 226.2, 131.8, 228.6, 0, 0.42, cloth], [130.8, 226.2, 131.05, 228.6, 0.42, 0.95, cloth], [130.8, 226.2, 131.8, 226.4, 0.42, 0.65, cloth], [130.8, 228.4, 131.8, 228.6, 0.42, 0.65, cloth]]);
    for (const x of [131.4, 132.7]) piece(f, 'кресло', [[x, 224.9, x + 0.9, 225.8, 0, 0.45, cloth], [x, 224.9, x + 0.9, 225.1, 0.45, 0.95, cloth]]);
    piece(f, 'журнальный столик', [[131.9, 226.6, 133.0, 227.7, 0.3, 0.4, wood], [132.0, 226.7, 132.9, 227.6, 0, 0.3, wood]]);
    piece(f, 'большой стол', [[134.6, 226.5, 138.4, 227.7, 0.72, 0.78, wood], [134.8, 226.7, 135.0, 227.5, 0, 0.72, wood], [138.0, 226.7, 138.2, 227.5, 0, 0.72, wood], [136.4, 226.9, 136.6, 227.3, 0, 0.72, wood]]);
    for (const x of [135.0, 136.1, 137.2]) for (const z of [225.9, 227.8]) piece(f, 'стул', [[x, z, x + 0.45, z + 0.45, 0.42, 0.47, wood], [x, z + (z < 226.5 ? 0 : 0.38), x + 0.45, z + (z < 226.5 ? 0.07 : 0.45), 0.47, 0.95, wood], [x + 0.18, z + 0.18, x + 0.27, z + 0.27, 0, 0.42, wood]]);
    shelves(f, 'книжный шкаф', 140.1, 225.0, 140.5, 227.2, 2.6, 5, wood); shelves(f, 'книжный шкаф', 140.1, 227.4, 140.5, 229.6, 2.6, 5, wood);
    piece(f, 'буфет', [[135.6, 229.3, 137.5, 229.9, 0, 0.95, wood], [135.6, 229.3, 137.5, 229.9, 0.95, 0.99, gold]]);
    for (const [x, z] of [[130.85, 224.8], [139.5, 229.1]]) piece(f, 'торшер', [[x, z, x + 0.25, z + 0.25, 0, 0.05, gold], [x + 0.1, z + 0.1, x + 0.15, z + 0.15, 0.05, 1.5, gold], [x, z, x + 0.25, z + 0.25, 1.5, 1.75, lam(0xfff0d0)]]);
    rug(f, 131.2, 224.8, 134.0, 229.4, 0x7a2f35); rug(f, 134.3, 225.2, 138.9, 228.6, 0x3a4a5a);
    // the hall
    piece(f, 'обувной шкаф', [[131.5, 233.1, 133.3, 233.55, 0, 0.9, wood]]);
    piece(f, 'вешалка', [[132.9, 230.3, 133.5, 230.55, 0, 1.8, wood]]);
    // the study
    piece(f, 'рабочий стол', [[134.4, 232.7, 136.6, 233.5, 0.72, 0.78, wood], [134.45, 232.75, 135.1, 233.45, 0, 0.72, wood], [136.4, 232.75, 136.55, 233.45, 0, 0.72, wood]]);
    piece(f, 'кресло', [[135.2, 231.8, 135.8, 232.4, 0, 0.5, lam(0x2c2623)], [135.2, 231.8, 135.8, 231.9, 0.5, 1.05, lam(0x2c2623)]]);
    shelves(f, 'книжный шкаф', 133.85, 230.5, 134.35, 232.0, 2.4, 5, wood);
    piece(f, 'кресло', [[136.3, 230.5, 137.1, 231.3, 0, 0.45, cloth], [136.9, 230.5, 137.1, 231.3, 0.45, 0.9, cloth]]);
    // the bedroom
    bed(f, 'кровать', 138.5, 231.5, 140.5, 233.3, c, true);
    piece(f, 'тумбочка', [[139.95, 230.8, 140.45, 231.4, 0, 0.5, wood]]);
    piece(f, 'шкаф', [[137.45, 231.4, 137.95, 233.5, 0, 2.3, wood]]);
    piece(f, 'туалетный столик', [[139.0, 230.3, 140.0, 230.8, 0, 0.75, wood], [139.2, 230.25, 139.8, 230.3, 0.75, 1.5, lam(0xbfd2d9)]]);
    rug(f, 138.0, 230.6, 140.4, 233.4, 0x5a3a46);
  }

  // ---------- the residents: the board in the lobby and the nameplates ----------
  let nKey = '';
  function paintNames(force) {
    const nm = names(), me = post();
    const key = JSON.stringify([nm, me]);
    if (key === nKey && !force) return;
    nKey = key;
    board.paint((g, W, Hh) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, Hh);
      g.strokeStyle = INK.line; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, Hh - 8);
      text(g, 'ЖИЛОЙ БЛОК 4 · ЖИЛЬЦЫ', 30, Hh * 0.17, Hh * 0.095, INK.calm, {weight: 600});
      ['mayor', 'shop', 'worker'].forEach((k, i) => {
        const f = FLATS[k], y = Hh * (0.32 + i * 0.28);
        text(g, `кв. ${f.n} · ${f.floor} эт.`, 30, y, Hh * 0.08, INK.dim);
        text(g, f.who, 30, y + Hh * 0.1, Hh * 0.09, me === k ? INK.attention : INK.text, {weight: 600});
        text(g, nm[k], W - 30, y + Hh * 0.1, Hh * 0.09, me === k ? INK.attention : INK.text, {align: 'right', weight: 600});
      });
    });
    for (const k of Object.keys(FLATS)) {
      const f = FLATS[k];
      nameplates[k].paint((g, W, Hh) => {
        g.fillStyle = me === k ? '#14210f' : '#0b1117'; g.fillRect(0, 0, W, Hh);
        g.strokeStyle = me === k ? INK.ok : INK.line; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, Hh - 8);
        text(g, `кв. ${f.n}`, W / 2, Hh * 0.36, Hh * 0.3, INK.text, {align: 'center', weight: 600});
        text(g, f.who, W / 2, Hh * 0.62, Hh * 0.19, INK.calm, {align: 'center', weight: 600});
        text(g, nm[k], W / 2, Hh * 0.86, Hh * 0.16, me === k ? INK.ok : INK.dim, {align: 'center'});
      });
    }
  }
  const flatLabel = k => { const f = FLATS[k]; return `${f.title} · кв. ${f.n}${post() === k ? ' · ваша квартира' : ''}`; };

  // ---------- what the eyes read, what the hands do ----------
  function label(u, near) {
    if (u.kind === 'hinfo') return u.text;
    if (u.kind === 'hflat') return flatLabel(u.key);
    if (u.kind === 'hlift') return liftLabel(u, near);
    if (u.kind === 'hdoor') {
      const d = doors[u.id], what = d.goal ? 'закрыть дверь' : 'открыть дверь', base = u.key ? flatLabel(u.key) : u.name;
      return near ? `${base} · E — ${what}` : `${base} · подойдите ближе`;
    }
    return '';
  }
  // for the bench (`manager-scene.mjs`): which things are this file's, and which of them the hand can use within reach
  const KINDS = new Set(['hinfo', 'hflat', 'hlift', 'hdoor']);
  const owns = u => KINDS.has(u.kind);
  const can = u => u.kind === 'hlift' || u.kind === 'hdoor';
  function use(u, P) {
    if (u.kind === 'hlift') return useLift(u);
    if (u.kind === 'hdoor') return useDoor(u);
    return '';
  }
  function tick({dt, now, P, hour, pace, snap}) {
    moveLift(dt, P);
    moveDoors(dt);
    if (now - tNames > 700) { paintNames(); tNames = now; }
  }
  let tNames = -1e9;
  // Bench only (?place=home): the body starts in the lobby
  const place = name => name === 'home' ? {x: 127.6, y: 0, z: 230.4, yaw: -2.2} : null;
  placeLift();
  paintNames(true);
  return {FLATS, STOPS, KEYS, L, BX, doors, lift: {SH, cab, gates, calls, btn}, board, nameplates, pick, label, owns, can, use, tick, place, setLift, useLift, flatLabel, floorNo, lobby: LB};
}
