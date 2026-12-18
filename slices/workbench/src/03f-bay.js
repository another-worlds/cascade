
// ---------- the test bay (створ) behind the right gate: the ship gun's own range (v4.3) ----------
// Alex: «сделай стенд теста для среднего оружия; в данный момент его нету». A hall 14.7 × 8.2 m behind the glass gate:
// a transfer cart on floor rails carries the gun from the cradle (the hoist sets it on) to its firing place, where it
// sits in a standard socket ring the way it will sit on a ship; two light gates downrange measure the shot's speed, the
// port at the far end opens onto space and the hulk «Борей» 320 m out. The pult and the tablo are in an armoured glass
// booth inside the bay: the gun fires only with the gate down and nobody in the open bay (refs: naval gun proof ranges, the ballistic
// chronograph gates of test ranges; Star Citizen's hangar and its ship weapon hardpoints for the look).
const BAY = { x0: 12.3, x1: 27, z0: -4.6, z1: 3.6, h: 6.6, park: 17.2, load: 10.9, z: -.5, gates: [21.2, 23.6], y: 1.4, gy: 2.05, cartX: 17.2, flash: [0, 0] };
const BAY_M = {
  baffle: std({ color: 0x20262c, roughness: .95, metalness: .05 }), rail: std({ color: 0x8d969e, roughness: .3, metalness: .85 }),
  cart: std({ color: 0x3a4148, roughness: .55, metalness: .5 }), ring: std({ color: 0xc9a14a, roughness: .35, metalness: .6, emissive: 0x6b5520, emissiveIntensity: .3 }),
  gate: std({ color: 0x1b2a30, roughness: .4, metalness: .3, emissive: 0x4fd1e8, emissiveIntensity: .35 }), fire: new T.MeshBasicMaterial({ color: 0xb8342a }),
};
{
  const L = BAY.x1 - BAY.x0, cx = (BAY.x0 + BAY.x1) / 2, cz = (BAY.z0 + BAY.z1) / 2, W = BAY.z1 - BAY.z0, H = BAY.h;
  box(L + .5, .1, W, M.floor, cx - .25, -.05, cz).receiveShadow = true;   // under the gate too: no gap to space box(L, .2, W, M.wallDark, cx, H + .1, cz, scene, false);
  box(L, H, .3, M.wallDark, cx, H / 2, BAY.z0 - .15); box(L, H, .3, M.wallDark, cx, H / 2, BAY.z1 + .15);
  // the far wall with the port, 5.4 × 4.4 m, and the port's armoured leaf that rises for a shot
  const px = BAY.x1 + .15, p0 = -3.2, p1 = 2.2, py0 = .3, py1 = 4.7;
  box(.3, H, p0 - BAY.z0, M.wallDark, px, H / 2, (BAY.z0 + p0) / 2); box(.3, H, BAY.z1 - p1, M.wallDark, px, H / 2, (p1 + BAY.z1) / 2);
  box(.3, H - py1, p1 - p0, M.wallDark, px, (H + py1) / 2, (p0 + p1) / 2); box(.3, py0, p1 - p0, M.wallDark, px, py0 / 2, (p0 + p1) / 2);
  BAY.port = new T.Group(); BAY.port.position.set(px - .25, (py0 + py1) / 2, (p0 + p1) / 2); scene.add(BAY.port);
  box(.2, py1 - py0, p1 - p0, M.frame, 0, 0, 0, BAY.port); for (let i = 0; i < 6; i++) box(.24, .06, p1 - p0, M.yellow, 0, -1.9 + i * .76, 0, BAY.port, false);
  // dark baffles on the side walls, ribs, light strips under the ceiling
  for (let x = BAY.x0 + 1.2; x < BAY.x1 - .5; x += 1.6) for (const z of [BAY.z0 + .05, BAY.z1 - .05]) { box(1.3, 3.2, .08, BAY_M.baffle, x, 2.1, z, scene, false); box(.14, H, .2, BAY_M.cart, x + .8, H / 2, z); }
  for (const z of [-2.6, -.5, 1.6]) box(L - 1, .05, .14, M.lampC, cx, H - .3, z, scene, false);
  // the cart's lane and the line of fire on the floor
  for (const s of [-1, 1]) box(BAY.park + 1.4 - 10.3, .05, .08, BAY_M.rail, (10.3 + BAY.park + 1.4) / 2, .025, BAY.z + s * .55, scene, false);
  box(BAY.x1 - BAY.park - 1.5, .006, .1, BAY_M.fire, (BAY.park + 1.5 + BAY.x1) / 2, .004, BAY.z, scene, false);
  for (const s of [-1, 1]) box(L, .006, .07, M.yellow, cx, .004, BAY.z + s * 1.9, scene, false);
}
// the transfer cart: a platform on wheels, a column, and the standard socket ring the gun sits in, as on a ship
{
  const c = new T.Group(); c.position.set(BAY.cartX, 0, BAY.z); scene.add(c); BAY.cart = c;
  box(2.6, .26, 1.5, BAY_M.cart, 0, .23, 0, c); box(2.62, .05, 1.52, M.yellow, 0, .37, 0, c, false);
  for (const x of [-1, 1]) for (const z of [-.55, .55]) cyl(.13, .1, M.black, x, .13, z, 'z', c, 16);
  cyl(.3, BAY.y - .4, BAY_M.cart, 0, .4 + (BAY.y - .4) / 2, 0, 'y', c, 20); cyl(.42, .08, M.frame, 0, BAY.y - .04, 0, 'y', c, 28);
  const ring = new T.Mesh(new T.TorusGeometry(.55, .045, 10, 40), BAY_M.ring); ring.rotation.x = Math.PI / 2; ring.position.y = BAY.y; c.add(ring);
  BAY.mount = new T.Group(); BAY.mount.position.y = BAY.y; BAY.mount.rotation.y = -Math.PI / 2; c.add(BAY.mount);   // the same frame as the cradle's build group
  // the pylon from the ring up to the gun: its height follows the gun set on it (05e-bay.js)
  BAY.pylon = box(.34, 1, .8, BAY_M.cart, 0, BAY.y + .5, 0, c); BAY.pylon.scale.y = .001; BAY.pylon.visible = false;
  const t = board(.9, .14, 512, signDraw('ГНЕЗДО S1–S3', 'стандарт Q500'), c); t.position.set(-1.31, .24, 0); t.rotation.y = -Math.PI / 2;
}
// the chronograph: two light gates downrange; a shot through each lights it, the time between gives the speed
BAY.gateRings = BAY.gates.map((x, i) => {
  const g = new T.Group(); g.position.set(x, BAY.gy, BAY.z); scene.add(g); const m = new T.Mesh(new T.TorusGeometry(1.05, .06, 10, 48), BAY_M.gate.clone()); m.rotation.y = Math.PI / 2; g.add(m);
  box(.12, BAY.gy - 1.05, .12, M.frame, x, (BAY.gy - 1.05) / 2, BAY.z, scene); box(.6, .05, .6, M.frame, x, .025, BAY.z, scene, false);
  const t = board(.7, .12, 512, signDraw(`ВОРОТА ${i + 1}`, `${(x - BAY.park).toFixed(1).replace('.', ',')} м от гнезда`)); t.position.set(x - .02, BAY.gy - 1.25, BAY.z); t.rotation.y = -Math.PI / 2; scene.add(t);
  return m;
});
// the control booth inside the bay, by its side wall: an armoured glass box the player walks into through the gate; from
// it the gun on the stand is seen side-on, the gates and the port downrange. The pult runs along its front glass.
const BOOTH = { x0: 14.6, x1: 17.9, z0: 1.95, z1: BAY.z1 - .02, h: 2.7 };
{
  const B = BOOTH, cx = (B.x0 + B.x1) / 2, L = B.x1 - B.x0, D = B.z1 - B.z0;
  box(L, 1.0, .12, BAY_M.cart, cx, .5, B.z0); box(.12, 1.0, D, BAY_M.cart, B.x1, .5, (B.z0 + B.z1) / 2);   // low armoured walls: front and the downrange end
  // the entry end stays open: a person (0.6 m) walks in behind the pult
  box(L, B.h - 1.0, .04, GLASS_M, cx, 1.0 + (B.h - 1.0) / 2, B.z0, scene, false); box(.04, B.h - 1.0, D, GLASS_M, B.x1, 1.0 + (B.h - 1.0) / 2, (B.z0 + B.z1) / 2, scene, false);
  for (const x of [B.x0, B.x1]) box(.1, B.h, .1, M.frame, x, B.h / 2, B.z0); box(.1, B.h, .1, M.frame, B.x1, B.h / 2, B.z1);
  box(L + .1, .12, D + .1, M.frame, cx, B.h + .06, (B.z0 + B.z1) / 2); box(L - .2, .03, .12, M.lampC, cx, B.h - .02, (B.z0 + B.z1) / 2, scene, false);
  solid(B.x0 - .06, B.x1 + .06, B.z0 - .08, B.z0 + .08); solid(B.x1 - .08, B.x1 + .08, B.z0, B.z1);
  const t = board(1.2, .16, 512, signDraw('ПОСТ ИСПЫТАНИЙ', 'стрельба только при опущенном стекле'), scene); t.position.set(B.x0 - .07, 2.25, (B.z0 + B.z1) / 2 + .2); t.rotation.y = -Math.PI / 2;
}
const PU = { x: BOOTH.x0 + .5 + 1.2, z: BOOTH.z0 + .32 };
box(2.4, .9, .5, M.paint, PU.x, .45, PU.z); { const top = box(2.46, .05, .56, M.black, PU.x, .93, PU.z + .02); top.rotation.x = .3; } solid(PU.x - 1.25, PU.x + 1.25, PU.z - .28, PU.z + .28);
const pultBtns = {};
[['pult_mount', 'НА СТЕНД', 0x4f7c88], ['pult_test', 'ИСПЫТАНИЕ', 0x3c8c5a], ['pult_proof', 'ПРОБА 125%', 0xc23a2e], ['pult_stamp', 'КЛЕЙМО', 0xc9a14a], ['pult_back', 'НА СТАПЕЛЬ', 0x6b7a86]].forEach(([id, label, col], i) => {
  const x = PU.x - .96 + i * .48; const m = cyl(.055, .05, std({ color: col, metalness: .3, roughness: .35, emissive: col, emissiveIntensity: .25 }), x, .99, PU.z + .02);
  m.rotation.x = .3; pickable(m, id); pultBtns[id] = m; const b = board(.36, .07, 512, signDraw(label)); b.position.set(x, .96, PU.z + .2); b.rotation.x = -Math.PI / 2 + .3; scene.add(b);
});
// a spare pult outside the gate, in the shop: the same five buttons, for testing without walking into the bay
{ const x = 11.45, z = -3.5; box(.5, 1.0, 1.5, M.paint, x, .5, z); { const top = box(.56, .05, 1.56, M.black, x - .02, 1.02, z); top.rotation.z = .3; } solid(x - .3, x + .3, z - .78, z + .78);
  [['pult_mount', 0x4f7c88], ['pult_test', 0x3c8c5a], ['pult_proof', 0xc23a2e], ['pult_stamp', 0xc9a14a], ['pult_back', 0x6b7a86]].forEach(([id, col], i) => {
    const m = cyl(.045, .05, std({ color: col, metalness: .3, roughness: .35, emissive: col, emissiveIntensity: .25 }), x - .04, 1.06, z + .56 - i * .28); m.rotation.z = .3; pickable(m, id); });
  const t = board(.5, .12, 512, signDraw('ЗАПАСНОЙ ПУЛЬТ', 'стенд · испытание · проба · клеймо · стапель'), scene); t.position.set(x - .26, .82, z); t.rotation.y = -Math.PI / 2; }
// the tablo hangs under the booth's roof over the front glass, facing the player at the pult
const shipTablo = board(1.7, .62, 620, (g, w, h) => drawShipTablo(g, w, h)); shipTablo.position.set(PU.x, 2.3, BOOTH.z0 + .1);
// light: the stand, the gates, the booth
spot(0xe8f0ff, 40, [BAY.park - 1, 6.2, 1.2], [BAY.park, 1.2, BAY.z], .6, true, 14); spot(0xd8ecff, 22, [22.4, 6.2, -2.4], [22.4, 1.6, BAY.z], .6, false, 12);
