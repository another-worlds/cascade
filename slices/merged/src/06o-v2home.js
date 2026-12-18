
// ================= the K-12 v2: the old ship's lived-in things in the new rooms, a hold that is not a box =================
// The old hull's interior was built and hidden (02s5 v2Finish); its working things move into the v2 rooms here, each with the
// pieces round it, so they work as before (the same picks, the same LIFE handlers): the coffee machine onto the rec room's galley
// counter, the ship's status screen onto the rec room's forward wall, the reading lamp over a cabin bunk, the washroom into that
// cabin's aft corner, the suit lockers into the drop bay by the lock. The engineering racks and the hoist moved in 06m (ENGROOT,
// HOISTROOT). The hold gets its frames, the chamfers under the roof, two roof beams and tall racks. The light groups (normal,
// low, emergency) take the v2 rooms' lamps. Decided by the agent after Star Citizen's lived-in ships, Alex has not seen it.

const RELOC = {};   // name -> { g: the wrapper group, off: its shift in the ship's frame }
// moves the hidden old ship's direct children whose centre is in the box (old ship frame) into a wrapper shifted by off
function v2Take(name, box, off, extra) {
  const W = new T.Group(); W.name = 'reloc:' + name; W.position.copy(off); W.userData.v2keep = 1;
  SHIP.updateMatrixWorld(true);
  const bb = new T.Box3(), c = V(), sz = V(), take = [];
  const skip = new Set([V2.g, CKROOT, ALROOT].concat(PAL.map(p => p.g), BACK.map(b => b.g)));
  for (const o of SHIP.children) {
    if (skip.has(o) || o.userData.v2keep) continue;
    bb.setFromObject(o);
    if (bb.isEmpty()) { o.getWorldPosition(c); sz.set(0, 0, 0); } else { bb.getCenter(c); bb.getSize(sz); }
    SHIP.worldToLocal(c);
    if (c.x < box[0] || c.x > box[1] || c.y < box[2] || c.y > box[3] || c.z < box[4] || c.z > box[5]) continue;
    if (Math.max(sz.x, sz.z) > (box[6] || 3)) continue;   // a wall or a floor of the old room, not a thing in it
    take.push(o);
  }
  for (const o of take.concat(extra || [])) W.add(o);   // the local transform stays: the wrapper's shift moves it
  SHIP.add(W);
  // what blocked walking there blocks it in the new place
  for (const b of SOL) {
    if (b.ck || b.al) continue;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2;
    if (cx < box[0] || cx > box[1] || cy < box[2] || cy > box[3] || cz < box[4] || cz > box[5]) continue;
    V2.sol.push({ x0: b.x0 + off.x, x1: b.x1 + off.x, y0: b.y0 + off.y, y1: b.y1 + off.y, z0: b.z0 + off.z, z1: b.z1 + off.z });
  }
  RELOC[name] = { g: W, off: off.clone(), n: take.length };
  return W;
}
// a point of a moved thing, old ship frame -> the ship's frame now
function relocP(name, v) { const r = RELOC[name]; return r ? v.add(r.off) : v; }

if (V2.R) {
  const D = V2.D, R = V2.R;
  // rec room: the coffee machine on the galley counter (port wall, top at D.up + 1), its button to the room
  v2Take('coffee', [-3.25, -2.75, 2.1, 2.9, -9.7, -9.2], V(-4.42 + 3.0, D.up + 1.0 - 2.16, -15.5 + 9.45));
  // the status screen on the rec room's forward wall, port of the door, at eye height
  v2Take('status', [1.85, 2.15, 2.3, 3.0, -11.32, -11.2], V(-2.5 - 2.0, D.up + 1.5 - 2.65, -21.28 + 11.28));
  // the cabins: port forward cabin, the reading lamp over the head of the bunk; starboard forward cabin, the washroom in its aft
  // corner against the outer wall (shower stall, basin and mirror, toilet), the cabin's door is mid-length on the inner wall
  v2Take('lamp', [-3.15, -2.55, 2.45, 3.05, -3.15, -2.45], V(-4.7 + 2.85, D.up + 1.5 - 2.74, -7.3 + 2.8));   // on the cabin's forward wall over the bunk's head
  v2Take('wash', [.95, 3.31, 1.2, 4.0, -4.2, -2.3, 2.0], V(6.45 - 3.3, D.up - 1.24, -.1 + 4.2), [SH.props.water.m]);
  { const tile = std({ color: 0x3d5562, roughness: .35, metalness: .1 }), mat = std({ color: 0x2a3036, roughness: .9 });   // a tiled wall and a floor mat, so the white fittings read
    slab(6.38, 6.45, D.up, D.up + 2.6, -.25, 1.95, tile, V2.g); slab(4.0, 6.38, D.up, D.up + .015, -.25, 1.95, mat, V2.g).castShadow = false; }
  // the suit lockers (one opens on a suit), the bench and the first-aid box: the drop bay, starboard, forward of the medical beds
  v2Take('suits', [.8, 3.28, 1.2, 3.95, -8.3, -4.32, 3.0], V(R.bayM.w - 3.3, D.low - 1.24, -4.8));

  // ---------- the hold: frames, chamfers under the roof, roof beams, tall racks between the frames ----------
  const H = R.hold, y0 = D.low, y1 = D.lowTop, w = H.w, g = V2.g, r = rng(77);
  const frame = [], steel = [], crates = [], cratesO = [], straps = [];
  const ribs = []; for (let z = 8; z < 33.5; z += 3.5) ribs.push(z);
  for (const z of ribs) for (const s of [-1, 1]) {
    frame.push([SXU, sxM(s * (w - .13), (y0 + 6.6) / 2, z, .26, 6.6 - y0, .3)]);        // the wall post up to the chamfer
    frame.push([SXU, sxM(0, y1 - .12, z, 2 * w, .24, .3)]);                             // the frame across the roof
  }
  // the chamfers: a slanted plate in each upper corner, wall at 6.6 to roof .9 m in, the length of the hold
  const ch = Math.hypot(.9, y1 - 6.6), chA = Math.atan2(y1 - 6.6, .9);
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(ch, .1, 27.6), V2.C ? V2.C.wallD : M.steel); m.position.set(s * (w - .45), (6.6 + y1) / 2, 6.2 + 13.8); m.rotation.z = s * chA; m.castShadow = m.receiveShadow = true; g.add(m); }
  for (const x of [-1.8, 1.8]) steel.push([SXU, sxM(x, y1 - .32, 20, .22, .3, 27.6)]);   // two beams along the roof
  // the racks: four shelves to 6.1 m, uprights at the frames, strapped crates (seeded) on each shelf
  const rx = w - .26 - .25, rd = .5;
  for (const s of [-1, 1]) {
    for (const y of [2.82, 3.92, 5.02, 6.12]) steel.push([SXU, sxM(s * rx, y, 20.3, rd, .05, 24.6)]);
    for (const z of ribs) if (z > 7.5 && z < 33) steel.push([SXU, sxM(s * (rx - rd / 2 + .03), (y0 + 6.2) / 2, z - .2, .05, 6.2 - y0, .05)]);
    for (const y of [2.85, 3.95, 5.05]) for (let z = 8.3; z < 32.4;) {
      const cw = .5 + r() * .7, chh = .45 + r() * .5, cd = .38 + r() * .08;
      if (z + cw > 32.4) break;
      if (ribs.some(q => Math.abs(q - (z + cw / 2)) < cw / 2 + .2)) { z += .3; continue; }   // a frame post: skip past it
      (r() < .25 ? cratesO : crates).push([SXU, sxM(s * (w - .26 - cd / 2 - .02), y + chh / 2 + .02, z + cw / 2, cd, chh, cw)]);
      straps.push([SXU, sxM(s * (w - .26 - cd / 2 - .02), y + chh / 2 + .02, z + cw / 2, cd + .012, chh + .012, .04)]);
      z += cw + .12 + r() * .3;
    }
    V2.sol.push({ x0: s < 0 ? -w : rx - rd / 2 - .05, x1: s < 0 ? -rx + rd / 2 + .05 : w, y0: y0 - .1, y1: 6.6, z0: 7.9, z1: 32.7 });
  }
  const crateM = std({ color: 0x55697a, roughness: .7, metalness: .2 }), crateO = std({ color: 0xb8762e, roughness: .7 }), strapM = std({ color: 0xd7a11e, roughness: .8 });
  sxMerge(frame, V2.C ? V2.C.trim : M.steel, g); sxMerge(steel, M.steel, g); sxMerge(crates, crateM, g); sxMerge(cratesO, crateO, g); sxMerge(straps, strapM, g, false);
  screen(g, 2.2, .3, 512, 70, (c, w2, h2) => label(c, w2, h2, 'ТРЮМ · 8 МЕСТ · СТЕЛЛАЖИ 4 ЯРУСА', { size: 30, bg: '#e3b021', fg: '#15181c', font: FT }), V(0, y1 - .55, 6.32), 0);

  // ---------- the light groups on v2: the rooms' lamps, red lamps along the decks and the hold, two red fills ----------
  // each room lamp gets a lit panel in the ceiling over it; the panels' material dims and goes dark with its zone
  const panel = { up: glow(0xfff0dc, 2.2), low: glow(0xf4f2ee, 2.2), hold: glow(0xffe8cc, 2.6) }, lamps = [];   // warm upstairs, neutral in the bays, work light in the hold
  V2.g.traverse(o => { if (o.isPointLight && o.color.r <= o.color.g * 2) lamps.push(o); });
  for (const o of lamps) {
    const p = o.position, zone = p.y < D.up && p.z > 6 ? 'hold' : 'hab', top = p.y < D.up ? D.lowTop : D.upTop;
    LG.lights.push({ l: o, base: o.color.clone(), zone });
    for (const dz of [-1.2, 1.2]) slab(-.9, .9, top - .06, top - .01, p.z + dz - .2, p.z + dz + .2, panel[zone === 'hold' ? 'hold' : p.y < D.up ? 'low' : 'up'], V2.g).castShadow = false;
  }
  for (const k of ['up', 'low', 'hold']) LG.mats.push({ m: panel[k], base: panel[k].color.clone(), zone: k === 'hold' ? 'hold' : 'hab' });
  const rl = (x, y, z, zone) => { const s = lamp(V2.g, x, y, z, 0xff2a14, .55, 0); s.userData.cb = 1; LG.red.push({ s, z: zone === 'hold' ? 1 : -3 }); };
  for (let z = -20; z <= -4; z += 4) rl(0, D.upTop - .1, z, 'hab');
  for (let z = -18; z <= 2; z += 5) rl(0, D.lowTop - .1, z, 'hab');
  for (const s of [-1, 1]) for (let z = 9.5; z <= 31; z += 7) rl(s * (w - .3), 6.4, z, 'hold');
  for (const [x, y, z, d, zone] of [[0, D.up + 3, -14, 14, 'hab'], [0, D.low + 3.5, 20, 20, 'hold']]) { const l = new T.PointLight(0xff3018, 0, d, 1.6); l.position.set(x, y, z); V2.g.add(l); LG.redL.push({ l, zone }); }
}
