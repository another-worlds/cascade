// ================= K-12 v2, step 2: the decks and rooms in the 90 m hull (the K-12 since 18.12) =================
// The rooms follow Alex's deck plan from the nose aft (its pixels to metres: z from the nose = (y - 40) * 0.0462) and the
// side cut-away for the lower deck. Ship frame: the nose at z -50, the hull's bottom 1 m off the ground.
//   upper deck, floor 8.1, ceiling 13.1: bridge | support stations | escape pods | lift and ladder | rec room |
//                                        living quarters (a ring corridor round four cabins) | aft lifts | engineering
//   lower deck, floor 2.7, ceiling 7.8:  forward bay (lockers, the armory) | the mid bay (jump seats, the medical bay) |
//                                        the cargo hold with the ramp in the tail
// Lifts join the decks (Starlancer has them; the forward one by the ladder, two aft by the cabins): a platform you stand on,
// E calls it to the other deck, about 3 s. Every wall is solid (V2.sol), every floor is walkable (V2.walk), the same boxes.
// Flat colours, no textures. A first pass: rooms as boxes with their main furniture; detail comes in later passes.
if (V2.on) {
  const K = SHAPE.k12v2, g = V2.g;
  const D = V2.D = { low: 2.7, lowTop: 7.8, up: 8.1, upTop: 13.1 };
  V2.sol = []; V2.walk = []; V2.lifts = [];
  const C = {
    wall: std({ color: 0xd8d4cb, roughness: .6, metalness: .1 }), wallD: std({ color: 0x4c535b, roughness: .5, metalness: .35 }),
    floor: std({ color: 0x3e434a, roughness: .7, metalness: .3 }), ceil: std({ color: 0xcfcbc2, roughness: .7, metalness: .1 }),
    trim: std({ color: 0x2a2e33, roughness: .45, metalness: .6 }), fabric: std({ color: 0x2c4a55, roughness: .9 }), wood: std({ color: 0x8a6040, roughness: .55 }),
    orange: std({ color: 0xd8692a, roughness: .55, metalness: .2 }), red: std({ color: 0xb8322b, roughness: .5 }), steel: std({ color: 0x8a9096, roughness: .4, metalness: .7 }),
    light: glow(0xfff0dc, 1.6), teal: glow(0x63d3d8, 1.5),
  };
  V2.C = C;
  const box2 = (x0, x1, y0, y1, z0, z1, mat, solid = false) => {
    const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m);
    if (solid) V2.sol.push({ x0, x1, y0, y1, z0, z1 });
    return m;
  };
  // a horizontal slab with a hole [hx0, hx1, hz0, hz1] cut out: four pieces round it
  const slabHole = (x0, x1, y0, y1, z0, z1, mat, H) => {
    if (!H) return box2(x0, x1, y0, y1, z0, z1, mat);
    const [hx0, hx1, hz0, hz1] = H;
    box2(x0, x1, y0, y1, z0, hz0, mat); box2(x0, x1, y0, y1, hz1, z1, mat); box2(x0, hx0, y0, y1, hz0, hz1, mat); box2(hx1, x1, y0, y1, hz0, hz1, mat);
  };
  // the hull's inner half width at a ship z: the skeleton's rows, less the skin and the frames
  const hw = z => { const zn = z + 50, R = K.rows; let i = 0; while (i < R.length - 2 && R[i + 1][0] < zn) i++; const [a, , , wa] = R[i], [b, , , wb] = R[i + 1]; const u = clamp((zn - a) / (b - a), 0, 1); return wa + (wb - wa) * u; };
  const inner = (z0, z1, k = .82) => { let m = 99; for (let z = z0; z <= z1; z += .5) m = Math.min(m, hw(z)); return Math.max(1.2, m * k - .3); };
  // a room: floor, ceiling, side walls, a light strip; its aft wall with a doorway on the centre line (door 1.8 x 2.5)
  function room(deck, z0, z1, name, o = {}) {
    const y0 = deck === 'up' ? D.up : D.low, y1 = deck === 'up' ? D.upTop : D.lowTop, w = o.w || inner(z0, z1, deck === 'up' ? .86 : .78);
    slabHole(-w, w, y0 - .25, y0, z0, z1, C.floor, o.holeF);
    if (!o.canopy) {   // the bridge has no ceiling or walls of its own: the glass of the nose is its room
      slabHole(-w, w, y1, y1 + .2, z0, z1, C.ceil, o.holeC);
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * w, s * (w + .25)), x1 = Math.max(s * w, s * (w + .25)), d = o.door2 && o.door2[0] === s ? o.door2 : null;
        if (!d) { box2(x0, x1, y0, y1, z0, z1, C.wall, true); continue; }
        // a side door [side, z0, z1, height]: the wall in three pieces round it
        box2(x0, x1, y0, y1, z0, d[1], C.wall, true); box2(x0, x1, y0, y1, d[2], z1, C.wall, true); box2(x0, x1, y0 + d[3], y1, d[1], d[2], C.wall, true);
      }
    } else for (const s of [-1, 1]) V2.sol.push({ x0: Math.min(s * w, s * (w + .25)), x1: Math.max(s * w, s * (w + .25)), y0, y1: y0 + 2, z0, z1 });
    ROOMS.push({ deck, z0, z1, w, open: !!o.open, door: o.door || 1.8, light: o.light, tail: o.tail });
    if (!o.canopy) for (const s of [-1, 1]) {   // the light strips; one that would cross the stair's well stops short of it
      const x = s * (w - .4), H = o.holeC, cut = H && x > H[0] - .2 && x < H[1] + .2;
      for (const [a, b] of cut ? [[z0 + .3, H[2] - .2], [H[3] + .2, z1 - .3]] : [[z0 + .3, z1 - .3]]) if (b - a > .3) box2(x - .04, x + .04, y1 - .05, y1, a, b, C.light).castShadow = false;
    }
    { const W0 = { x0: -w + .3, x1: w - .3, z0: z0 - .02, z1: z1 + .02, h: y0 };   // floors meet under the walls: no gap to fall into
      if (!o.holeF) V2.walk.push(W0);
      else { const [hx0, hx1, hz0, hz1] = o.holeF;   // round the stair's well: there the stair is the only floor
        V2.walk.push(Object.assign({}, W0, { z1: hz0 }), Object.assign({}, W0, { z0: hz1 }), Object.assign({}, W0, { x1: hx0, z0: hz0, z1: hz1 }), Object.assign({}, W0, { x0: hx1, z0: hz0, z1: hz1 })); } }
    if (name) { const sg = screen(g, Math.min(2.4, w), .32, 256, 40, (c, w2, h2) => label(c, w2, h2, name, { size: 22, bg: '#1d2328', fg: '#e8e2d4' }), V(0, Math.min(y1 - .4, y0 + 2.9), z1 - .14), Math.PI); sg.castShadow = false; }
    return { y0, y1, w, z0, z1 };
  }
  // a cross wall at z with a doorway of width dw on the centre line
  function partition(y0, y1, z, w, dw = 1.8) {
    box2(-w, -dw / 2, y0, y1, z - .15, z + .15, C.wall, true); box2(dw / 2, w, y0, y1, z - .15, z + .15, C.wall, true);
    box2(-dw / 2, dw / 2, y0 + 2.6, y1, z - .15, z + .15, C.wall, false);
    for (const s of [-1, 1]) box2(s * (dw / 2 + .04) - .03, s * (dw / 2 + .04) + .03, y0, y0 + 2.6, z - .17, z + .17, C.teal).castShadow = false;
  }
  // ---------- upper deck ----------
  const R = {}, ROOMS = [];
  R.bridge = room('up', -48.2, -43.0, '', { w: 2.6, canopy: true });
  R.support = room('up', -43.0, -35.0, 'МОСТИК ↑ · ПОСТЫ');
  R.pods = room('up', -35.0, -26.5, 'КАПСУЛЫ');
  // the stair between the decks, port side of the forward lift: its well cuts the lift room's floor and the forward bay's ceiling
  const STR = { x0: -2.3, x1: -1.2, zb: -27.6, zt: -22.6, wx0: -2.6, wx1: -.9 }; V2.stair = STR;   // wx: the well, .3 m wider each side than the treads, so a climber's head clears the deck's edge
  R.liftF = room('up', -26.5, -21.5, 'ЛИФТ · ТРАП', { holeF: [STR.wx0, STR.wx1, -26.5, STR.zt] });
  R.rec = room('up', -21.5, -10.3, 'КАЮТ-КОМПАНИЯ', { light: true });
  R.quarters = room('up', -10.3, 14.2, 'КАЮТЫ', { w: 10.6, light: true });
  R.liftA = room('up', 14.2, 16.6, '', { w: 5.6 });
  R.eng = room('up', 16.6, 28.0, 'МАШИННОЕ ОТДЕЛЕНИЕ', { light: true });   // ends where the roof comes down to the tail
  // ---------- lower deck ----------
  // the airlock's inner door in the port wall (ALROOT, 02s: old z -6.75..-5.6 and 2.01 m tall, carried by AL_OFF)
  R.bayF = room('low', -35.5, -21.5, 'ОРУЖЕЙНАЯ · ШЛЮЗ', { holeC: [STR.wx0, STR.wx1, -26.5, STR.zt], door2: [-1, -6.75 + AL_OFF.z, -5.6 + AL_OFF.z, 2.01] });
  R.bayM = room('low', -21.5, 6.0, 'ДЕСАНТНЫЙ ОТСЕК · МЕДПОСТ', { light: true });
  R.hold = room('low', 6.0, 34.0, 'ТРЮМ', { light: true, tail: true });   // open at the back for the ramp
  box2(-R.bayF.w, R.bayF.w, D.low, D.lowTop, -35.8, -35.5, C.wallD, true);   // the forward bay's front wall
  // the walls across: between two rooms one wall as wide as the wider of them, so no step leaves a gap onto the skin (which is
  // one-sided); the last room of each deck gets a closed end; the first one's front wall is the dash or the bay's front
  for (const deck of ['up', 'low']) {
    const L2 = ROOMS.filter(r => r.deck === deck), y0 = deck === 'up' ? D.up : D.low, y1 = deck === 'up' ? D.upTop : D.lowTop;
    for (let i = 0; i < L2.length; i++) {
      const r = L2[i], nx = L2[i + 1];
      if (nx) { const w = Math.max(r.w, nx.w) + .25; partition(y0, y1, r.z1, w, Math.min(r.door, nx.door)); }
      else if (r.tail) { const dw = 6.6, dh = 5.0;   // the ramp's opening, 6.6 x 5 m, framed in amber
        box2(-r.w - .25, -dw / 2, y0, y1, r.z1 - .3, r.z1, C.wallD, true); box2(dw / 2, r.w + .25, y0, y1, r.z1 - .3, r.z1, C.wallD, true); box2(-dw / 2, dw / 2, y0 + dh, y1, r.z1 - .3, r.z1, C.wallD);
        for (const sx of [-1, 1]) box2(sx * dw / 2 - .08, sx * dw / 2 + .08, y0, y0 + dh, r.z1 - .32, r.z1 + .02, C.orange); }
      else box2(-r.w - .25, r.w + .25, y0, y1, r.z1, r.z1 + .3, C.wallD, true);
      // and the steps between widths: a short wall along the room's end where the neighbour is wider
      if (nx && Math.abs(nx.w - r.w) > .05) { const a = Math.min(nx.w, r.w), b = Math.max(nx.w, r.w), z = r.z1; for (const sgn of [-1, 1]) box2(Math.min(sgn * a, sgn * b), Math.max(sgn * a, sgn * b), y1, y1 + .2, z - .15, z + .15, C.ceil); }
      if (r.light) { const l = new T.PointLight(0xffe8d0, 1.4, Math.max(10, (r.z1 - r.z0) * .9), 1.6); l.position.set(0, y1 - .5, (r.z0 + r.z1) / 2); g.add(l); }
    }
  }
  // ---------- the lifts: a platform in a shaft with a frame; E calls it to the other deck ----------
  function lift(x, z, wx = 2.2, wz = 2.2) {
    const L = { x, z, wx, wz, y: D.low, to: D.low, t: 0 };
    const pl = box2(x - wx / 2, x + wx / 2, -.12, 0, z - wz / 2, z + wz / 2, C.steel); pl.position.y = L.y; L.m = pl;
    box2(x - wx / 2 - .1, x + wx / 2 + .1, D.lowTop, D.up, z - wz / 2 - .1, z + wz / 2 + .1, C.trim);   // the slab between the decks round the shaft (open in the middle)
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box2(x + dx * wx / 2 - .06, x + dx * wx / 2 + .06, D.low, D.upTop, z + dz * wz / 2 - .06, z + dz * wz / 2 + .06, C.orange, true);
    const hit = box2(x - wx / 2, x + wx / 2, D.low, D.upTop, z - wz / 2, z + wz / 2, HM.off); hit.userData.pick = 'v2lift:' + V2.lifts.length;
    V2.lifts.push(L); return L;
  }
  lift(2.6, -24.0);                                  // forward, by the ladder (the plan's «Lift»)
  lift(-4.2, 15.4, 2.0, 2.0); lift(4.2, 15.4, 2.0, 2.0);   // aft, by the cabins (the plan's «Lifts»)
  // the stair: 18 treads, 5.4 m up over 5 m (a ship's stair, steep); a rail round its well on the upper deck; nobody walks under it
  { const S2 = V2.stair, n = 18, rise = D.up - D.low, run = S2.zt - S2.zb;
    V2.stairH = z => D.low + rise * clamp((z - S2.zb) / run, 0, 1);
    for (let i = 1; i <= n; i++) { const z = S2.zb + run * i / n, y = D.low + rise * i / n; box2(S2.x0, S2.x1, y - .06, y, z - run / n, z, C.steel); }
    for (const x of [S2.x0 - .04, S2.x1 + .04]) { const L = Math.hypot(run, rise), sg = new T.Mesh(new T.BoxGeometry(.06, .3, L), C.trim);
      sg.scale.z = (L - .5) / L; sg.position.set(x, (D.low + D.up) / 2 - .12, (S2.zb + S2.zt) / 2); sg.rotation.x = -Math.atan2(rise, run); g.add(sg);   // under the treads, clear of both floors
      const hr = new T.Mesh(new T.BoxGeometry(.05, .05, L), C.orange); hr.position.set(x, (D.low + D.up) / 2 + 1.0, (S2.zb + S2.zt) / 2); hr.rotation.x = -Math.atan2(rise, run); g.add(hr); }
    V2.walk.push({ x0: S2.x0 + .1, x1: S2.x1 - .1, z0: S2.zb - .02, z1: S2.zt + .3, h: (x, z) => V2.stairH(z) });
    // under the stair, from where its tread is .5 m up: a box at the deck's floor, so only a climber (always above it) clears it
    V2.sol.push({ x0: S2.x0 - .15, x1: S2.x1 + .15, y0: D.low - .1, y1: D.low + .03, z0: S2.zb + .5 / rise * run, z1: S2.zt });   // .15 wider: clear of the stringers too
    // the rail round the well on the upper deck (open at its aft end, where the stair arrives)
    for (const [x0, x1, z0, z1] of [[S2.wx0 - .12, S2.wx0, -26.6, S2.zt - .3], [S2.wx1, S2.wx1 + .12, -26.6, S2.zt - .3], [S2.wx0 - .12, S2.wx1 + .12, -26.6, -26.48]]) {
      box2(x0, x1, D.up + 1.0, D.up + 1.06, z0, z1, C.orange); V2.sol.push({ x0, x1, y0: D.up - .1, y1: D.up + 1.0, z0, z1 });
      for (const z of [z0 + .05, z1 - .05]) box2(x0, x1, D.up, D.up + 1.0, z - .03, z + .03, C.steel); } }
  // the airlock's room outside the forward bay's port wall: floor, ceiling, end walls, the outer wall round the hatch (the hatch,
  // the leaves, the bench and the cycle panels are the old lock's, in ALROOT); the room pokes out of the hull like a docking collar
  { const o = AL_OFF, X0 = -3.48 + o.x, X1 = -.86 + o.x, Z0 = -7.25 + o.z, Z1 = -5.12 + o.z, Y0 = 1.24 + o.y, Y1 = 3.9 + o.y;
    box2(X0, X1, Y0 - .25, Y0, Z0, Z1, C.floor); box2(X0, X1, Y1, Y1 + .15, Z0, Z1, C.ceil);
    box2(X0, X1, Y0, Y1, Z0 - .2, Z0, C.wallD, true); box2(X0, X1, Y0, Y1, Z1, Z1 + .2, C.wallD, true);
    const hz0 = -6.75 + o.z, hz1 = -5.6 + o.z, hy = 3.3 + o.y;
    box2(X0 - .2, X0, Y0, Y1, Z0, hz0, C.wallD, true); box2(X0 - .2, X0, Y0, Y1, hz1, Z1, C.wallD, true); box2(X0 - .2, X0, hy, Y1, hz0, hz1, C.wallD);
    V2.walk.push({ x0: X0, x1: X1 + .1, z0: Z0, z1: Z1, h: Y0 }, { x0: X1, x1: -R.bayF.w + .35, z0: hz0 + .05, z1: hz1 - .05, h: Y0 });
    // the docking arm (18.12): a 5 m corridor from the forward bay's port wall out to the lock, so a docked pirate's wing and
    // engine boom clear the hull; floor, roof and walls are its outside too, an amber strip along its roof inside
    const A0 = X1, A1 = -R.bayF.w - .15, az0 = hz0 - .3, az1 = hz1 + .3, ay1 = Y0 + 2.35;
    box2(A0, A1, Y0 - .3, Y0, az0 - .15, az1 + .15, C.floor); box2(A0, A1, ay1, ay1 + .2, az0 - .15, az1 + .15, C.wallD);
    box2(A0, A1, Y0, ay1, az0 - .15, az0, C.wallD, true); box2(A0, A1, Y0, ay1, az1, az1 + .15, C.wallD, true);
    box2(A0, A1, ay1 - .04, ay1, (az0 + az1) / 2 - .08, (az0 + az1) / 2 + .08, C.light).castShadow = false;
    // the collar housing: the hull's skin is cut round the arm (02s5 V2.hole); four blocks close it round the corridor
    if (V2.hole) { const H = V2.hole, hx0 = H.x0 - .06, hx1 = Math.max(H.x1, A1);
      box2(hx0, hx1, H.y0, Y0 - .3, H.z0, H.z1, C.wallD); box2(hx0, A1, ay1 + .2, H.y1, H.z0, H.z1, C.wallD);
      box2(hx0, A1, Y0 - .3, ay1 + .2, H.z0, az0 - .15, C.wallD); box2(hx0, A1, Y0 - .3, ay1 + .2, az1 + .15, H.z1, C.wallD); }
    for (const x of [A0 + .4, A1 - .6]) { box2(x - .12, x + .12, Y0 - .45, Y0 - .3, az0 - .3, az1 + .3, C.orange); box2(x - .12, x + .12, ay1 + .2, ay1 + .35, az0 - .3, az1 + .3, C.orange);   // the collar rings at both ends, outside the walls
      box2(x - .12, x + .12, Y0 - .45, ay1 + .35, az0 - .3, az0 - .15, C.orange); box2(x - .12, x + .12, Y0 - .45, ay1 + .35, az1 + .15, az1 + .3, C.orange); }
  }
  // ---------- furniture, first pass ----------
  // bridge: two seats, consoles each side; support stations: two consoles a side with seats
  for (const x of [-1.0, 1.0]) { box2(x - .35, x + .35, D.up, D.up + .5, -45.4, -44.8, C.trim, true); box2(x - .35, x + .35, D.up + .5, D.up + 1.4, -44.8, -44.6, C.fabric); }
  for (const s of [-1, 1]) for (const z of [-41.5, -37.5]) { box2(s * R.support.w - s * .9, s * R.support.w, D.up, D.up + 1.1, z - 1.2, z + 1.2, C.wallD, true); const sc = box2(s * R.support.w - s * .05 - .01, s * R.support.w - s * .05 + .01, D.up + 1.3, D.up + 2.2, z - 1, z + 1, C.teal); sc.castShadow = false; }
  // escape pods: four orange hatches, two a side
  for (const s of [-1, 1]) for (const z of [-32.5, -28.8]) box2(Math.min(s * (R.pods.w - .05), s * (R.pods.w - .15)), Math.max(s * (R.pods.w - .05), s * (R.pods.w - .15)), D.up + .2, D.up + 2.4, z - .8, z + .8, C.orange);
  // rec room: a long table and benches, a galley counter to port, a sofa to starboard
  box2(-.7, .7, D.up, D.up + .78, -18.5, -13.5, C.wood, true);
  for (const s of [-1, 1]) box2(Math.min(s * 1.0, s * 1.5), Math.max(s * 1.0, s * 1.5), D.up, D.up + .45, -18.5, -13.5, C.fabric, true);
  box2(-R.rec.w, -R.rec.w + .7, D.up, D.up + 1.0, -20.5, -12.0, C.wallD, true);
  box2(R.rec.w - 1.0, R.rec.w, D.up, D.up + .5, -19.5, -14.0, C.fabric, true); box2(R.rec.w - .3, R.rec.w, D.up + .5, D.up + 1.2, -19.5, -14.0, C.fabric);
  // living quarters: a ring corridor round a block of four cabins (two a side), two seats in the middle aisle
  { const cx = 6.6, cz0 = -7.5, cz1 = 11.5, aisle = 1.4;
    for (const s of [-1, 1]) {
      const xa = s * aisle, xb = s * cx;
      box2(Math.min(xa, xb), Math.max(xa, xb), D.up, D.upTop, cz0 - .15, cz0 + .15, C.wall, true);   // the block's front wall
      box2(Math.min(xa, xb), Math.max(xa, xb), D.up, D.upTop, cz1 - .15, cz1 + .15, C.wall, true);   // its back wall
      box2(xb - .15, xb + .15, D.up, D.upTop, cz0, cz1, C.wall, true);                                  // its outer wall to the ring corridor
      box2(xa - .15, xa + .15, D.up, D.upTop, cz0, (cz0 + cz1) / 2 - .9, C.wall, true); box2(xa - .15, xa + .15, D.up, D.upTop, (cz0 + cz1) / 2 + .9, cz1, C.wall, true);   // the inner wall, a door into each pair
      box2(Math.min(xa, xb), Math.max(xa, xb), D.up, D.upTop, (cz0 + cz1) / 2 - .1, (cz0 + cz1) / 2 + .1, C.wall, true);                // the wall between the two cabins
      for (const z of [cz0 + 2.2, cz1 - 2.2]) { box2(Math.min(s * 3.2, s * 6.2), Math.max(s * 3.2, s * 6.2), D.up, D.up + .5, z - 1.0, z + 1.0, C.trim, true); box2(Math.min(s * 3.25, s * 6.15), Math.max(s * 3.25, s * 6.15), D.up + .5, D.up + .7, z - .95, z + .95, C.fabric); }
    }
    for (const z of [-2, 6]) box2(-.5, .5, D.up, D.up + .5, z - .5, z + .5, C.fabric, true);
  }
  // engineering: the power plant in the middle (a big cylinder), coolers each side, the five module bays along the walls
  // (18.12: the plant moved forward between the coolers, so the module racks aft of it face open floor, rule Х-2)
  { const pp = cyl(1.9, 1.9, 3.0, C.steel, 20, g); pp.rotation.x = Math.PI / 2; pp.position.set(0, D.up + 2.2, 20.4); V2.sol.push({ x0: -2.0, x1: 2.0, y0: D.up, y1: D.up + 4.2, z0: 18.8, z1: 22.0 });
    const core = new T.Mesh(new T.TorusGeometry(1.95, .12, 8, 28), glow(0x7fc8ff, 2)); core.position.set(0, D.up + 2.2, 20.4); g.add(core);
    for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) box2(Math.min(s * (R.eng.w - 1.4), s * R.eng.w), Math.max(s * (R.eng.w - 1.4), s * R.eng.w), D.up, D.up + 2.2, 17.4 + i * 3.4, 20.2 + i * 3.4, C.wallD, true); } }
  // forward bay: weapon racks and lockers along the walls; mid bay: eight jump seats a side, two medical beds aft
  for (const s of [-1, 1]) { for (let z = -34.5; z < -22.5; z += 1.5) if (s > 0 || z + 1.2 < -6.95 + AL_OFF.z) box2(Math.min(s * (R.bayF.w - .6), s * R.bayF.w), Math.max(s * (R.bayF.w - .6), s * R.bayF.w), D.low, D.low + 2.2, z, z + 1.2, C.wallD, true); }
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const z = -19 + i * 1.6; box2(Math.min(s * (R.bayM.w - .7), s * R.bayM.w), Math.max(s * (R.bayM.w - .7), s * R.bayM.w), D.low, D.low + .5, z - .3, z + .3, C.orange, true); box2(Math.min(s * (R.bayM.w - .15), s * R.bayM.w), Math.max(s * (R.bayM.w - .15), s * R.bayM.w), D.low + .5, D.low + 1.5, z - .3, z + .3, C.orange); } }
  for (const x of [-2.5, 2.5]) { box2(x - .5, x + .5, D.low, D.low + .8, -1, 2, C.ceil, true); box2(x - .45, x + .45, D.low + .8, D.low + .95, -.95, 1.95, std({ color: 0xe9e6df, roughness: .8 })); }
  // the cargo hold: the mag grid on the floor (four rows of two slots), the ramp in the tail (down when docked: later, step 3)
  for (const x of [-2.4, 2.4]) for (let i = 0; i < 4; i++) { const z = 9 + i * 5.6; for (const [a, b, c2, d] of [[x - 1.15, x + 1.15, z - 2.4, z - 2.35], [x - 1.15, x + 1.15, z + 2.35, z + 2.4], [x - 1.15, x - 1.1, z - 2.4, z + 2.4], [x + 1.1, x + 1.15, z - 2.4, z + 2.4]]) box2(a, b, D.low, D.low + .01, c2, d, C.teal).castShadow = false; }
  // the ramp: hinged at the hold's floor edge (z 34), 7.9 m long, 20° down to the hangar floor when open, upright when shut;
  // it follows SH.ramp as the old ship's did, so opening it on the pad and shutting it before take-off work unchanged
  { const rp = V2.rampPiv = new T.Group(); rp.position.set(0, D.low, 34); g.add(rp);
    const deck = new T.Mesh(new T.BoxGeometry(6.4, .25, 7.9), C.trim); deck.position.set(0, -.125, 3.95); deck.castShadow = deck.receiveShadow = true; rp.add(deck);
    for (const x of [-2.8, 2.8]) { const st = new T.Mesh(new T.BoxGeometry(.25, .3, 7.9), C.orange); st.position.set(x, .02, 3.95); rp.add(st); } }
  V2.anchor = { rampHinge: V(0, D.low, 34), rampFoot: V(0, 0, 34 + 7.9 * Math.cos(20 * Math.PI / 180)), slotZ: 25.8, lanes: [-2.4, 2.4] };
  V2.R = R;
}
// the lifts: E on one calls it to the other deck; whoever stands on it goes with it (07-hud/05: V2.walk reads its height)
function v2LiftTick(dt) {
  if (!V2.on || !V2.lifts) return;
  if (V2.rampPiv) V2.rampPiv.rotation.x = lerp(-Math.PI / 2, 20 * Math.PI / 180, clamp(SH.ramp, 0, 1));   // shut upright .. open 20° down
  for (const L of V2.lifts) {
    if (Math.abs(L.y - L.to) > .001) { const v = 2.0 * dt; L.y += clamp(L.to - L.y, -v, v); L.m.position.y = L.y; }
  }
}
function v2LiftCall(i) { const L = V2.lifts[i]; if (!L) return; L.to = Math.abs(L.y - V2.D.low) < .1 ? V2.D.up : V2.D.low; play('click'); say(L.to > V2.D.low ? 'Лифт: наверх' : 'Лифт: вниз'); }
