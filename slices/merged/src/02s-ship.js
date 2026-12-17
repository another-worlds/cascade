// ================= the ship: K-12, a small hauler with a top-loading hold and a lived-in nose =================
// Ship frame: origin on the skids' bottom, nose toward -z. Floor top y=1.2 everywhere inside.
//   hold      z[-2, 12]      x ±3.94, roof doors, rear ramp
//   habitat   z[-11.3, -2.3] x ±3.3: a central corridor; cabin, airlock and galley to port (x<0), washroom, suit room and mess to starboard
//             (wave 2: the airlock sits where the pirates' tug docks in 06j, port side at z -6; SHIPANCHOR at the end of this file)
//   cockpit   z[-15.9, -11.6] the seat, the dash, two consoles, the canopy
// Every wall and every piece of furniture you can walk into is made by solidBox(): the same box is the mesh and the collision.
const SHIP = new T.Group(); SHIP.position.copy(HUBDOCK); scene.add(SHIP);
const SH = { vel: V(), ang: V(), thr: 0, lift: 0, roofA: 0, ramp: 0, engines: [], nav: [], doors: [], props: {} };
// the bridge's frame: the cockpit is built in its old coordinates inside CKROOT, which puts it on the upper deck in the nose
// (#ship=v2, the 90 m K-12 being built: the bridge sits in the new nose, its floor on the upper deck at 8.1; 02s5, 02s6)
const CK_OFF = V2ON ? V(0, 6.9, -31.1) : V(0, 3.2, -19.8), CKROOT = new T.Group(); CKROOT.position.copy(CK_OFF); SHIP.add(CKROOT);
// the airlock's frame, the same trick: v2 carries the old lock (floor 1.24, inner door x -.8, centre z -6.18) to the forward bay's
// port wall on the lower deck (floor 2.7, the wall's inner face x -2.34 where the old corridor's was -.74, z -30): 06m's cycle, 06l's tube, tug and boarders keep their old numbers
const AL_OFF = V2ON ? V(-1.6, 1.46, -23.82) : V(0, 0, 0), ALROOT = new T.Group(); ALROOT.position.copy(AL_OFF); SHIP.add(ALROOT);
const alS = b => Object.assign(b, { x0: b.x0 + AL_OFF.x, x1: b.x1 + AL_OFF.x, y0: b.y0 + AL_OFF.y, y1: b.y1 + AL_OFF.y, z0: b.z0 + AL_OFF.z, z1: b.z1 + AL_OFF.z, al: true });
if (V2ON) { HOLD[0].set(-2.4, 3.35, 25.8); HOLD[1].set(2.4, 3.35, 25.8); }   // v2: the two slots by the ramp in its hold (02s6)
const SOL = [];   // solid boxes in ship frame: { x0, x1, y0, y1, z0, z1, door? }
// habitat materials: warm off-white panels, dark trim, a teal accent: a working ship people live in
const HM = {
  wall: std({ color: 0xc4c0b6, metalness: .15, roughness: .62 }),
  wallD: std({ color: 0x5c6268, metalness: .4, roughness: .55 }),
  trim: std({ color: 0x2b3036, metalness: .6, roughness: .45 }),
  teal: std({ color: 0x2f7f86, metalness: .3, roughness: .45 }),
  tealGlow: glow(0x63d3d8, 1.6),
  warm: glow(0xffd9a6, 1.8),
  floor: std({ color: 0x464a50, metalness: .55, roughness: .55 }),
  fabric: std({ color: 0x2c4a55, roughness: .95 }),
  sheet: std({ color: 0xd9d4c8, roughness: .9 }),
  wood: std({ color: 0x8a6040, roughness: .55, metalness: .05 }),
  chrome: std({ color: 0xc8ccd0, metalness: 1, roughness: .12 }),
  darkGlass: new T.MeshPhysicalMaterial({ color: 0x0b1520, metalness: .2, roughness: .04, clearcoat: 1, clearcoatRoughness: .05 }),
  showerGlass: new T.MeshPhysicalMaterial({ color: 0xbfe0e6, metalness: 0, roughness: .1, transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide }),
  red: std({ color: 0xb8322b, roughness: .5 }),
  off: new T.MeshBasicMaterial({ visible: false }),
};
// one box between two corners; mat may be one material or six (+x, -x, +y, -y, +z, -z)
function slab(x0, x1, y0, y1, z0, z1, mat, parent = SHIP) {
  const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const slabS = (...a) => slab(...a);   // the one slab, for blocks that shadow its name (the bridge, CKROOT)
function solidBox(x0, x1, y0, y1, z0, z1, mat, extra) {
  const m = slab(x0, x1, y0, y1, z0, z1, mat); const s = { x0, x1, y0, y1, z0, z1, m }; if (extra) Object.assign(s, extra); SOL.push(s); return m;
}
const FACES = (px, nx, py, ny, pz, nz) => [px, nx, py, ny, pz, nz];
{
  const g = SHIP;
  // ---------- the hold (as before: walls, engines, skids) ----------
  slab(-4.3, 4.3, .7, 1.2, -2, 12, M.hullDark);
  // the belly: a keel bevelled in to 60% width at the bottom, so the hold reads as a hull and not a crate from below and the side
  { const kg = new T.BoxGeometry(7.6, .75, 13, 1, 1, 1), kp = kg.attributes.position;
    for (let i = 0; i < kp.count; i++) if (kp.getY(i) < 0) kp.setX(i, kp.getX(i) * .6);
    kg.computeVertexNormals(); const keel = new T.Mesh(kg, M.hullDark); keel.position.set(0, .35, 5); keel.castShadow = keel.receiveShadow = true; g.add(keel);
    for (const z of [0, 3.5, 7, 10.5]) { const rib = box(5.2, .08, .3, M.steel, 0, -.04, z, g); rib.castShadow = false; } }
  slab(-3.9, 3.9, 1.2, 1.26, -2, 11.9, M.floor);
  // the central walkway from the ramp to the door: lighter plates, chevrons, two lines of floor lights
  { const wt = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#5f666e'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = 'rgba(227,176,33,.55)'; for (let y = 30; y < h; y += 64) { c.beginPath(); c.moveTo(20, y + 24); c.lineTo(w / 2, y); c.lineTo(w - 20, y + 24); c.lineTo(w - 20, y + 36); c.lineTo(w / 2, y + 12); c.lineTo(20, y + 36); c.fill(); } });
    wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(1, 7);
    const wk = slab(-.7, .7, 1.26, 1.265, -1.95, 11.85, std({ map: wt, metalness: .5, roughness: .45 })); wk.receiveShadow = true;
    for (let z = -1.6; z < 11.8; z += .9) for (const s of [-1, 1]) { const d = slab(s * .76 - .03, s * .76 + .03, 1.26, 1.275, z - .03, z + .03, HM.tealGlow); d.castShadow = false; } }
  // the mag grid under each slot: a glowing frame on the floor, green when a sled is locked there
  SH.slotGlow = [];
  for (const x of [-1.75, 1.75]) { const m = glow(0x63d3d8, 1.4); for (const [a, b, c, d] of [[x - 1.15, x + 1.15, 3.15, 3.2], [x - 1.15, x + 1.15, 7.8, 7.85], [x - 1.15, x - 1.1, 3.15, 7.85], [x + 1.1, x + 1.15, 3.15, 7.85]]) slab(a, b, 1.26, 1.27, c, d, m).castShadow = false; SH.slotGlow.push(m); }
  for (const s of [-1, 1]) {
    box(.35, 5.6, 14, M.hull, s * 4.15, 3.9, 5, g);
    // the hold's walls: a dark lower band, warm panels above, arched ribs with light inserts every two metres
    box(.06, 1.5, 13.6, HM.wallD, s * 3.94, 2.0, 5, g); box(.06, 3.7, 13.6, HM.wall, s * 3.94, 4.6, 5, g);
    box(.1, .08, 13.6, HM.teal, s * 3.9, 2.78, 5, g);
    for (let z = -1; z <= 11; z += 2) {
      box(.26, 5.2, .3, HM.trim, s * 3.8, 3.9, z, g);
      const br = box(.26, 1.1, .3, HM.trim, s * 3.45, 6.25, z, g); br.rotation.z = s * .8;
      const li = box(.03, 2.4, .1, HM.warm, s * 3.66, 4.3, z, g); li.castShadow = false;
    }
    box(.08, .9, 14.1, M.paint, s * 4.36, 2.4, 5, g);
    const k12 = new T.Mesh(new T.PlaneGeometry(4, 1.6), new T.MeshStandardMaterial({ map: canvasTex(256, 100, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1a1c20'; c.font = '700 84px ' + FT; c.textBaseline = 'middle'; c.fillText('К-12', 8, 54); }), transparent: true, roughness: .5 }));
    k12.position.set(s * 4.34, 4.6, 7); k12.rotation.y = s * Math.PI / 2; g.add(k12);
    const n = cyl(1.35, 1.5, 9, M.hullDark, 20, g); n.rotation.x = Math.PI / 2; n.position.set(s * 5.6, 3.1, 8.5);
    const ring = cyl(1.55, 1.55, .5, M.steel, 20, g); ring.rotation.x = Math.PI / 2; ring.position.set(s * 5.6, 3.1, 4.2);
    for (let k = 0; k < 3; k++) { const r2 = cyl(1.42, 1.42, .12, M.paint, 20, g); r2.rotation.x = Math.PI / 2; r2.position.set(s * 5.6, 3.1, 9.6 + k * .5); }
    const nz = new T.Mesh(new T.CircleGeometry(1.1, 24), new T.MeshBasicMaterial({ color: 0x0 })); nz.position.set(s * 5.6, 3.1, 13.05); g.add(nz);
    const fl = lamp(g, s * 5.6, 3.1, 13.6, 0x9fd6ff, 3, 0); SH.engines.push({ nz, fl });
    box(1.4, .5, 4, M.hull, s * 4.9, 3.1, 8.5, g);
    box(.5, 1.0, .5, M.dark, s * 3.6, .5, -6, g); box(.5, 1.0, .5, M.dark, s * 3.6, .5, 10, g); box(.7, .25, 22, M.dark, s * 3.6, .12, 0, g);
    box(.5, 1.0, .5, M.dark, s * 3.0, .5, -14, g);
    SH.nav.push(lamp(g, s * 4.5, 6.4, -1.8, s < 0 ? 0xe2574c : 0x7fd8a0, .8, 4));
  }
  for (const s of [-1, 1]) { const l = box(.1, .1, 12, glow(0xffe6c0, 2), s * 3.85, 6.3, 5, g); l.castShadow = false; }
  SH.holdLight = new T.PointLight(0xffe2bf, 0, 16, 1.6); SH.holdLight.position.set(0, 5.6, 5); g.add(SH.holdLight);
  // roof doors, hinged at the outer edges
  SH.roof = [];
  for (const s of [-1, 1]) {
    const piv = new T.Group(); piv.position.set(s * 4.3, 6.75, 5); g.add(piv);
    box(4.3, .3, 14, M.hull, -s * 2.15, 0, 0, piv);
    box(4.3, .05, .6, M.paint, -s * 2.15, .17, -6.4, piv);
    SH.roof.push({ piv, s });
  }
  // rear: the ramp and its frame
  box(1.3, 5.6, .3, M.hull, -3.65, 3.9, 12.15, g); box(1.3, 5.6, .3, M.hull, 3.65, 3.9, 12.15, g); box(6, .9, .3, M.hull, 0, 6.25, 12.15, g);
  const rp = SH.rampPiv = new T.Group(); rp.position.set(0, 1.2, 12); g.add(rp);
  box(6, .22, 4.9, M.hullDark, 0, -.11, 2.45, rp);
  const rs = box(5.6, .02, 4.6, M.hazard, 0, .01, 2.45, rp); rs.material = M.hazard.clone(); rs.material.map = M.hazard.map.clone(); rs.material.map.repeat.set(6, 1); rs.material.map.needsUpdate = true;

  // ---------- the hold's front bulkhead with the central door ----------
  const bhLow = FACES(M.wall, M.wall, M.wall, M.wall, M.wall, HM.wall), bhHigh = FACES(M.hull, M.hull, M.hull, M.hull, M.wall, M.hull);
  solidBox(-4.0, -.75, 1.2, 3.9, -2.3, -2.0, bhLow); solidBox(.75, 4.0, 1.2, 3.9, -2.3, -2.0, bhLow);
  slab(-.75, .75, 3.6, 3.9, -2.3, -2.0, bhLow);
  slab(-4.3, 4.3, 3.9, 6.75, -2.3, -2.0, bhHigh);
  // the door's frame on the hold side: teal light strips that turn green when it opens
  SH.doorLights = [];
  for (const s of [-1, 1]) { const l = slab(s * .78 - .04, s * .78 + .04, 1.25, 3.62, -1.99, -1.95, glow(0x63d3d8, 2)); l.castShadow = false; SH.doorLights.push(l); }
  slab(-.82, .82, 3.62, 3.7, -1.99, -1.95, HM.trim);
  const sign = screen(g, 1.5, .34, 256, 58, (c, w, h) => label(c, w, h, 'ЖИЛОЙ МОДУЛЬ · КАБИНА', { size: 22, bg: '#1d2328', fg: '#e8e2d4' }), V(0, 4.05, -1.98), 0);

  // ---------- the habitat: shell ----------
  const shellX = FACES(M.hull, HM.wall, HM.wall, HM.wall, HM.wall, HM.wall), shellNX = FACES(HM.wall, M.hull, HM.wall, HM.wall, HM.wall, HM.wall);
  solidBox(-3.75, -3.3, .55, 3.9, -11.6, -6.75, shellNX); solidBox(-3.75, -3.3, .55, 3.9, -5.6, -2.3, shellNX); solidBox(3.3, 3.75, .55, 3.9, -11.6, -2.3, shellX);
  slab(-3.75, -3.3, .55, 1.24, -6.75, -5.6, shellNX); slab(-3.75, -3.3, 3.3, 3.9, -6.75, -5.6, shellNX);   // sill and lintel of the airlock's outer hatch (z[-6.75,-5.6])
  slab(-3.75, 3.75, .55, 1.2, -11.6, -2.3, M.hullDark);                                   // under the floor
  slab(-3.3, 3.3, 1.2, 1.24, -11.3, -2.3, HM.floor);                                       // floor
  slab(-3.9, 3.9, 3.9, 4.35, -11.75, -2.3, FACES(M.hull, M.hull, M.hull, HM.wall, M.hull, M.hull));  // roof, ceiling underneath
  // a fairing from the habitat roof up to the hold's top, so the step reads as one hull
  // (the fairing from here to the hold's top went with the upper deck, 02s3)
  // corridor: walls with doorways, door headers, a light strip, floor glow
  const cw = (x0, x1, z0, z1) => solidBox(x0, x1, 1.24, 3.9, z0, z1, HM.wall);
  cw(-.86, -.74, -3.55, -2.3); cw(-.86, -.74, -5.6, -4.75); cw(-.86, -.74, -7.5, -6.75); cw(-.86, -.74, -11.3, -10.7);   // port: cabin door z[-4.75,-3.55], airlock door z[-6.75,-5.6], galley open z[-10.7,-7.5]
  cw(.74, .86, -3.0, -2.3); cw(.74, .86, -5.6, -4.2); cw(.74, .86, -8.4, -6.8); cw(.74, .86, -11.3, -10.7); // starboard: wash door, suit door, mess open
  for (const [x, z0, z1] of [[-.8, -4.75, -3.55], [-.8, -6.75, -5.6], [.8, -4.2, -3.0], [.8, -6.8, -5.6]]) slab(x - .06, x + .06, 3.25, 3.9, z0, z1, HM.wall);
  for (const [x, z0, z1] of [[-.8, -10.7, -7.5], [.8, -10.7, -8.4]]) slab(x - .06, x + .06, 3.5, 3.9, z0, z1, HM.trim);
  // partitions between rooms
  solidBox(-3.3, -.86, 1.24, 3.9, -5.12, -5.0, HM.wall);   // cabin | airlock
  solidBox(-3.3, -.86, 1.24, 3.9, -7.37, -7.25, HM.wall);  // airlock | galley
  solidBox(.86, 3.3, 1.24, 3.9, -4.32, -4.2, HM.wall);     // wash | suits
  solidBox(.86, 3.3, 1.24, 3.9, -8.4, -8.28, HM.wall);     // suits | mess
  // padded panels on the cockpit bulkhead and the corridor's last walls, as in Star Citizen's crew corridors: quilted fabric cushions
  // on a dark backing, one merged mesh per wall, so the corridor reads as three materials (painted wall, padding, metal door)
  const pad = (x0, x1, y0, y1, z, nx = 0) => {
    const parts = [], cw2 = .34, ch = .3, gap = .025, I = new T.BoxGeometry(1, 1, 1);
    const w = nx ? z[1] - z[0] : x1 - x0, cols = Math.max(1, Math.round(w / (cw2 + gap))), rows = Math.max(1, Math.round((y1 - y0) / (ch + gap)));
    const sw = w / cols - gap, sh = (y1 - y0) / rows - gap;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = (nx ? z[0] : x0) + (i + .5) * (sw + gap) + gap / 2, v = y0 + (j + .5) * (sh + gap) + gap / 2;
      const M4 = new T.Matrix4().compose(nx ? V(x0 + nx * .035, v, u) : V(u, v, z), new T.Quaternion(), nx ? V(.07, sh, sw) : V(sw, sh, .07));
      parts.push([I, M4, [0, 0]]);
    }
    const m = new T.Mesh(bakeParts(parts), HM.fabric); m.castShadow = false; m.receiveShadow = true; g.add(m);
    if (nx) slab(x0, x0 + nx * .01, y0, y1, z[0], z[1], HM.trim).castShadow = false; else slab(x0, x1, y0, y1, z - .045, z - .035, HM.trim).castShadow = false;
    return m;
  };
  pad(-2.3, -.86, 1.7, 3.55, -11.24); pad(.86, 2.3, 1.7, 3.55, -11.24);
  pad(-.74, 0, 1.7, 3.55, [-11.3, -10.75], 1); pad(.74, 0, 1.7, 3.55, [-11.3, -10.75], -1);
  // ceiling light strips and floor guide lights along the corridor
  slab(-.12, .12, 3.86, 3.9, -11.1, -2.5, HM.warm).castShadow = false;
  for (const s of [-1, 1]) slab(s * .62 - .02, s * .62 + .02, 1.24, 1.27, -11.1, -2.5, HM.tealGlow).castShadow = false;
  for (let z = -3; z >= -10.6; z -= 1.9) slab(-.7, .7, 3.75, 3.86, z - .05, z + .05, HM.trim);
  SH.habLights = [];
  for (const [x, z, c] of [[-1.9, -4.0, 0xffd4a0], [1.9, -6.3, 0xffe2c2], [0, -9.6, 0xffdcb0]]) { const l = new T.PointLight(c, 1.1, 7.5, 1.8); l.position.set(x, 3.5, z); g.add(l); SH.habLights.push(l); }
  // portholes: dark glass inside, a warm glow outside (from the street you see someone lives there)
  const porthole = (s, y, z) => {
    const inner = new T.Mesh(new T.CircleGeometry(.32, 28), HM.darkGlass); inner.position.set(s * 3.295, y, z); inner.rotation.y = -s * Math.PI / 2; g.add(inner);
    const rim = new T.Mesh(new T.TorusGeometry(.34, .05, 8, 28), HM.chrome); rim.position.set(s * 3.29, y, z); rim.rotation.y = -s * Math.PI / 2; g.add(rim);
    const out = new T.Mesh(new T.CircleGeometry(.3, 24), glow(0xffcf8a, 1.5)); out.position.set(s * 3.755, y, z); out.rotation.y = s * Math.PI / 2; g.add(out);
    const orim = new T.Mesh(new T.TorusGeometry(.33, .06, 8, 24), M.hullDark); orim.position.set(s * 3.76, y, z); orim.rotation.y = s * Math.PI / 2; g.add(orim);
  };
  porthole(-1, 2.55, -3.7); porthole(-1, 2.7, -8.6); porthole(1, 2.6, -9.6); porthole(1, 2.6, -6.3);

  // ---------- cabin (port, z[-5.0,-2.3]) ----------
  solidBox(-3.3, -2.25, 1.24, 1.62, -4.9, -2.45, HM.trim);                  // bunk frame
  slab(-3.25, -2.3, 1.62, 1.8, -4.85, -2.5, HM.sheet);                       // mattress
  slab(-3.22, -2.33, 1.8, 1.86, -4.4, -2.55, HM.fabric);                     // blanket
  slab(-3.2, -2.7, 1.8, 1.92, -4.8, -4.45, HM.sheet);                        // pillow
  slab(-3.3, -2.6, 2.95, 3.05, -4.9, -2.45, HM.trim);                        // shelf over the bunk
  for (let i = 0; i < 5; i++) slab(-3.2, -3.0 + (i % 2) * .05, 3.05, 3.3 - (i % 3) * .05, -2.6 - i * .14, -2.5 - i * .14, [HM.teal, HM.red, HM.sheet, HM.wood][i % 4]);
  slab(-3.2, -2.4, 1.26, 1.5, -4.1, -3.3, HM.wallD);                        // footlocker under the bunk (the tall locker went for the airlock)
  solidBox(-1.95, -.9, 1.24, 1.95, -2.95, -2.35, HM.wood);                   // desk
  const deskScr = screen(g, .62, .4, 256, 160, (c, w, h) => { c.fillStyle = '#0f1a20'; c.fillRect(0, 0, w, h); c.fillStyle = '#63d3d8'; c.font = '600 18px ' + FM; c.fillText('ПОЧТА · 3 новых', 12, 28); c.fillStyle = '#9fb3b8'; c.font = '400 15px ' + FM; ['Мама: позвони, как сядешь', 'Гильдия: взносы за декабрь', 'Ковш: спасибо за прошлый рейс'].forEach((t, i) => c.fillText(t, 12, 62 + i * 26)); }, V(-1.42, 2.25, -2.38), Math.PI);
  SH.props.lampMesh = slab(-2.95, -2.75, 2.7, 2.78, -2.9, -2.7, glow(0xffe0b0, .3)); SH.props.lampMesh.castShadow = false; SH.props.lampMesh.userData.pick = 'lamp';
  { const h = slab(-3.1, -2.6, 2.5, 3.0, -3.1, -2.5, HM.off); h.userData.pick = 'lamp'; }
  SH.props.lamp = new T.PointLight(0xffd29a, 0, 4, 2); SH.props.lamp.position.set(-2.8, 2.6, -2.85); g.add(SH.props.lamp);
  // ---------- galley (port, z[-11.3,-7.37]) ----------
  solidBox(-3.3, -2.6, 1.24, 2.1, -10.0, -7.45, HM.wallD);                    // counter
  slab(-3.32, -2.55, 2.1, 2.16, -10.02, -7.43, HM.wood);                     // worktop
  slab(-3.1, -2.7, 2.16, 2.17, -8.05, -7.5, std({ color: 0x0b0d10, roughness: .2 }));            // hob
  for (const z of [-7.63, -7.92]) { const r = new T.Mesh(new T.RingGeometry(.06, .1, 20), glow(0xff5a2a, .8)); r.rotation.x = -Math.PI / 2; r.position.set(-2.9, 2.175, z); g.add(r); }
  slab(-3.15, -2.7, 2.1, 2.17, -8.9, -8.4, HM.chrome);                        // sink
  { const tap = cyl(.02, .02, .3, HM.chrome, 8, g); tap.position.set(-3.1, 2.3, -8.65); }
  slab(-3.3, -2.9, 2.75, 3.5, -10.0, -7.45, HM.wall);                          // wall cabinets
  for (let z = -7.5; z > -10; z -= .82) slab(-2.91, -2.89, 2.78, 3.47, z - .78, z - .04, HM.wallD);
  solidBox(-3.3, -2.55, 1.24, 3.3, -11.25, -10.1, HM.wallD);                 // fridge
  slab(-2.56, -2.53, 2.0, 2.6, -10.3, -10.25, HM.chrome);
  // the coffee machine: press it, wait, take the cup
  const cm = SH.props.coffee = new T.Group(); cm.position.set(-3.0, 2.16, -9.45); g.add(cm);
  box(.36, .48, .34, HM.trim, 0, .24, 0, cm); box(.3, .06, .2, HM.chrome, .03, .03, 0, cm);
  const cmBtn = box(.04, .06, .06, glow(0x63d3d8, 2), .19, .38, -.08, cm); SH.props.coffeeBtn = cmBtn;
  { const h = box(.5, .6, .45, HM.off, .05, .3, 0, cm); h.userData.pick = 'coffee'; }
  const cup = SH.props.cup = new T.Group(); cup.position.set(.05, .07, 0); cm.add(cup); cup.visible = false;
  { const b = cyl(.04, .035, .09, HM.sheet, 14, cup); b.position.y = .045; const coffee = new T.Mesh(new T.CircleGeometry(.036, 14), std({ color: 0x3a2214, roughness: .3 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = .085; cup.add(coffee);
    const h = box(.12, .14, .12, HM.off, 0, .06, 0, cup); h.userData.pick = 'cup'; }
  // table and stools
  solidBox(-1.9, -1.35, 1.24, 1.95, -9.3, -7.85, HM.wood);
  for (const z of [-7.62, -9.55]) { const st = cyl(.2, .2, .55, HM.teal, 14, g); st.position.set(-1.62, 1.5, z); }
  // ---------- airlock (port, z[-7.25,-5.12]) ----------
  // Built in its old coordinates inside ALROOT, as the bridge is in CKROOT: on the old ship ALROOT sits at the origin; on v2 it
  // carries the lock into the forward bay of the lower deck, port side (02s6). SOL gets the shifted boxes, flagged al.
  { const g = ALROOT, slab = (x0, x1, y0, y1, z0, z1, mat) => slabS(x0, x1, y0, y1, z0, z1, mat, ALROOT);
    const solidBox = (x0, x1, y0, y1, z0, z1, mat) => { const m = slab(x0, x1, y0, y1, z0, z1, mat), o = AL_OFF; SOL.push({ x0: x0 + o.x, x1: x1 + o.x, y0: y0 + o.y, y1: y1 + o.y, z0: z0 + o.z, z1: z1 + o.z, m, al: true }); return m; };
    // Where the pirates' tug docks (06j, ship-local -12, 4, -6). Two leaves slide into the corridor wall; the outer hatch is a plug:
    // it pushes out, then slides aft along the hull (as on an airliner). EVA orange inside, so the room reads as "outside starts here"
    // (Starfarer's EVA-orange airlock, research technique 18). Animation and the cycle live in 06m-shipint.js.
    SH.al = { inner: { open: 0, leaves: [] }, outer: { open: 0 }, st: 'in', t: 0, want: 0 };
    { const eva = std({ color: 0xd8692a, roughness: .55, metalness: .2 }), grate = std({ color: 0x2b3036, metalness: .7, roughness: .5 });
      SH.al.eva = eva;
      for (const [z0, z1, dir] of [[-6.175, -5.6, 1], [-6.75, -6.175, -1]]) {
        const leaf = slab(-.83, -.77, 1.24, 3.25, z0, z1, FACES(HM.wallD, HM.wallD, HM.trim, HM.trim, HM.wallD, HM.wallD));
        leaf.userData.cb = 1; leaf.userData.dir = dir; leaf.userData.z = leaf.position.z;
        slab(-.04, .04, -.75, .75, -.02, .02, eva, leaf).position.set(0, 0, dir > 0 ? -.24 : .24);   // the orange edge stripe on each leaf
        SH.al.inner.leaves.push(leaf);
      }
      SH.al.inner.sol = alS({ x0: -.86, x1: -.74, y0: 1.24, y1: 3.25, z0: -6.75, z1: -5.6, door: SH.al.inner }); SOL.push(SH.al.inner.sol);
      // the outer hatch: a group at the hatch centre so 06m can push and slide it
      SH.al.outer.sol = alS({ x0: -3.75, x1: -3.3, y0: 1.24, y1: 3.3, z0: -6.75, z1: -5.6, door: SH.al.outer }); SOL.push(SH.al.outer.sol);
      const oh = SH.al.outer.g = new T.Group(); oh.position.set(-3.52, 2.27, -6.175); oh.userData.cb = 1; g.add(oh);
      box(.36, 2.02, 1.12, FACES(M.hullDark, eva, HM.trim, HM.trim, HM.trim, HM.trim), 0, 0, 0, oh);
      const wheel = new T.Mesh(new T.TorusGeometry(.2, .025, 8, 24), HM.chrome); wheel.rotation.y = Math.PI / 2; wheel.position.set(.2, -.15, 0); oh.add(wheel); SH.al.wheel = wheel;
      for (let i = 0; i < 3; i++) { const sp = box(.03, .4, .03, HM.chrome, .2, -.15, 0, oh); sp.rotation.x = i * Math.PI / 3; }
      { const win = new T.Mesh(new T.CircleGeometry(.12, 20), HM.darkGlass); win.rotation.y = Math.PI / 2; win.position.set(.185, .55, 0); oh.add(win);
        const rim = new T.Mesh(new T.TorusGeometry(.13, .025, 6, 20), HM.trim); rim.rotation.y = Math.PI / 2; rim.position.set(.19, .55, 0); oh.add(rim); }
      SH.al.hatchSign = screen(oh, .62, .16, 256, 66, (c, w, h) => label(c, w, h, 'ШЛЮЗ 1 · ВЫХОД', { size: 34, bg: '#15181c', fg: '#f0a060', font: FM }), V(.19, .88, 0), Math.PI / 2);
      // bench, helmet shelf, grab rails, floor grate, the orange band
      solidBox(-2.95, -1.25, 1.24, 1.7, -5.5, -5.13, HM.fabric);
      slab(-2.95, -1.25, 1.24, 1.32, -5.52, -5.13, HM.trim);
      slab(-2.95, -1.25, 2.62, 2.66, -5.42, -5.13, HM.trim);
      for (const x of [-2.6, -1.95]) { const hm = new T.Mesh(new T.SphereGeometry(.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * .6), std({ color: 0xd5cfbf, roughness: .6 })); hm.position.set(x, 2.66, -5.26); g.add(hm);
        const vz = new T.Mesh(new T.SphereGeometry(.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), HM.darkGlass); vz.rotation.x = Math.PI / 2; vz.position.set(x, 2.78, -5.36); g.add(vz); }
      for (const z of [-6.95, -5.4]) { const r = cyl(.022, .022, 1.2, HM.chrome, 8, g); r.position.set(-3.26, 2.3, z); r.castShadow = false; }
      slab(-3.28, -.88, 1.245, 1.255, -7.2, -5.16, grate);
      for (const [x0, x1, z0, z1] of [[-3.29, -3.27, -7.24, -6.78], [-3.29, -3.27, -5.57, -5.13], [-3.28, -.88, -7.25, -7.23], [-3.28, -.88, -5.14, -5.12]]) slab(x0, x1, 1.24, 1.52, z0, z1, eva);
      // the beacon over the hatch: dark until the cycle, then it turns (06m)
      const bc = SH.al.beacon = new T.Group(); bc.position.set(-3.1, 3.72, -6.175); bc.userData.cb = 1; g.add(bc);
      const cap = new T.Mesh(new T.CylinderGeometry(.07, .09, .14, 12), glow(0xff3a1a, .25)); bc.add(cap); SH.al.beaconCap = cap;
      SH.al.beaconLamp = lamp(bc, 0, 0, .14, 0xff3a1a, .7, 0);
      SH.al.light = new T.PointLight(0xff9a60, .55, 4.5, 1.8); SH.al.light.position.set(-2.1, 3.45, -6.2); g.add(SH.al.light);
      // the cycle panel: on the aft partition inside the airlock, and a twin in the corridor by the door
      SH.al.panels = [];
      for (const [pos, ry] of [[V(-1.55, 2.25, -7.24), 0], [V(-.735, 2.25, -5.22), Math.PI / 2]]) {
        const pg = new T.Group(); pg.position.copy(pos); pg.rotation.y = ry; g.add(pg);
        box(.46, .62, .03, HM.trim, 0, 0, .0, pg);
        const scr = screen(pg, .4, .3, 256, 192, () => {}, V(0, .1, .018), 0); scr.userData.al = 1;
        const btn = cyl(.055, .055, .04, glow(0xf0a060, 1.6), 18, pg); btn.rotation.x = Math.PI / 2; btn.position.set(0, -.17, .03); btn.userData.cb = 1; btn.castShadow = false;
        const hit = box(.44, .6, .08, HM.off, 0, 0, .04, pg); hit.userData.pick = 'alCycle';
        SH.al.panels.push({ g: pg, scr, btn });
      }
    }
  }
  // ---------- washroom (starboard, z[-4.2,-2.3]) ----------
  solidBox(2.15, 3.3, 1.24, 3.9, -3.55, -2.35, HM.off);                       // the shower stall, solid
  slab(2.13, 2.17, 1.24, 3.4, -3.55, -2.35, HM.showerGlass); slab(2.15, 3.3, 1.24, 3.4, -3.57, -3.53, HM.showerGlass);
  slab(2.15, 3.3, 1.24, 1.32, -3.55, -2.35, HM.chrome);
  { const head = cyl(.12, .12, .04, HM.chrome, 18, g); head.position.set(2.75, 3.45, -2.95); const arm = cyl(.02, .02, .5, HM.chrome, 6, g); arm.rotation.z = Math.PI / 2; arm.position.set(3.05, 3.5, -2.95); }
  { const h = slab(2.0, 3.3, 1.5, 3.4, -3.6, -2.4, HM.off); h.userData.pick = 'shower'; }
  SH.props.water = (() => { const n = 160, pos = new Float32Array(n * 6), r = rng(4); const base = []; for (let i = 0; i < n; i++) base.push([2.45 + r() * .6, -3.25 + r() * .6, r()]);
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3)); const m = new T.LineSegments(gg, new T.LineBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; g.add(m); return { m, pos, base }; })();
  solidBox(2.75, 3.3, 1.24, 2.05, -4.15, -3.6, HM.sheet);                   // basin
  { const mir = new T.Mesh(new T.PlaneGeometry(.55, .7), HM.chrome); mir.position.set(3.28, 2.55, -3.88); mir.rotation.y = -Math.PI / 2; g.add(mir); }
  solidBox(1.0, 1.55, 1.24, 1.7, -2.9, -2.35, HM.sheet);                    // toilet, compact, in the back corner
  // ---------- suit room (starboard, z[-8.28,-4.32]) ----------
  solidBox(2.55, 3.3, 1.24, 3.6, -8.2, -5.42, HM.wallD);                    // the locker bank
  solidBox(2.55, 3.3, 1.24, 3.6, -5.42, -4.45, HM.off);                     // the first locker, open-fronted inside
  slab(3.2, 3.3, 1.24, 3.6, -5.42, -4.45, HM.wallD); slab(2.55, 3.3, 1.24, 1.3, -5.42, -4.45, HM.wallD); slab(2.55, 3.3, 3.55, 3.6, -5.42, -4.45, HM.wallD);
  slab(2.55, 3.3, 1.24, 3.6, -4.5, -4.45, HM.wallD);
  for (let z = -5.43; z > -8.2; z -= .93) slab(2.53, 2.56, 1.3, 3.55, z - .9, z - .03, HM.trim);
  // one locker opens: a suit hangs inside
  const lk = SH.props.locker = new T.Group(); lk.position.set(2.53, 1.3, -4.5); g.add(lk);
  const lkd = box(.04, 2.25, .88, HM.wall, 0, 1.12, -.44, lk); lkd.userData.pick = 'locker';
  box(.05, .5, .05, HM.chrome, -.03, 1.1, -.8, lk);
  const suit = SH.props.suit = new T.Group(); suit.position.set(2.95, 1.3, -4.95); g.add(suit); suit.visible = false;
  { const so = std({ color: 0xd5cfbf, roughness: .7 }), ac = HM.teal;
    const torso = cyl(.2, .17, .62, so, 12, suit); torso.position.y = 1.32; const pack = box(.12, .5, .34, HM.trim, .2, 1.35, 0, suit);
    const helm = new T.Mesh(new T.SphereGeometry(.16, 16, 12), so); helm.position.y = 1.86; suit.add(helm);
    const visor = new T.Mesh(new T.SphereGeometry(.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), HM.darkGlass); visor.position.set(-.07, 1.86, 0); visor.rotation.z = Math.PI / 2; suit.add(visor);
    for (const s of [-1, 1]) { const leg = cyl(.08, .07, .7, so, 8, suit); leg.position.set(0, .7, s * .1); const arm = cyl(.06, .05, .58, so, 8, suit); arm.position.set(0, 1.3, s * .26); const band = cyl(.07, .07, .05, ac, 8, suit); band.position.set(0, 1.08, s * .26); }
    box(.04, .06, .2, ac, -.2, 1.5, 0, suit); }
  solidBox(1.0, 2.3, 1.24, 1.66, -8.25, -7.85, HM.wood);                    // bench along the partition
  { const med = slab(.88, .95, 2.35, 2.85, -7.9, -7.35, HM.sheet); slab(.86, .88, 2.52, 2.68, -7.7, -7.55, HM.red); slab(.86, .88, 2.57, 2.63, -7.78, -7.47, HM.red); }
  // ---------- mess (starboard, z[-11.3,-8.4]) ----------
  solidBox(2.7, 3.3, 1.24, 1.72, -11.2, -8.55, HM.fabric);                  // bench
  slab(3.1, 3.3, 1.72, 2.4, -11.2, -8.55, HM.fabric);                        // backrest
  solidBox(1.75, 2.55, 1.24, 1.95, -10.6, -9.0, HM.wood);                    // table
  SH.statusMesh = screen(g, 1.15, .65, 512, 290, () => {}, V(2.0, 2.65, -11.28), 0);
  SH.statusMesh.userData.pick = 'status';

  // ---------- the cockpit ----------
  // bulkhead and its door
  const ckB = FACES(HM.wall, HM.wall, HM.wall, HM.wall, HM.wall, HM.wallD);
  solidBox(-3.3, -.75, 1.24, 3.9, -11.6, -11.3, ckB); solidBox(.75, 3.3, 1.24, 3.9, -11.6, -11.3, ckB);
  slab(-.75, .75, 3.55, 3.9, -11.6, -11.3, ckB);
  for (const s of [-1, 1]) { const l = slab(s * .78 - .04, s * .78 + .04, 1.25, 3.57, -11.29, -11.25, glow(0x63d3d8, 2)); l.castShadow = false; SH.doorLights.push(l); }
  // ---------- the bridge: the old cockpit, moved whole onto the upper deck in the nose (CKROOT, 18.12) ----------
  // Everything below keeps the cockpit's old coordinates; CKROOT carries it 3.2 m up and 19.8 m forward, so its floor (1.2) is
  // the upper deck's floor (4.4) and the seat sits in the new glass nose. SOL gets the shifted boxes (walking is in the ship frame).
  {
    const g = CKROOT, slab = (x0, x1, y0, y1, z0, z1, mat) => slabS(x0, x1, y0, y1, z0, z1, mat, CKROOT);
    const solidBox = (x0, x1, y0, y1, z0, z1, mat, extra) => { const m = slab(x0, x1, y0, y1, z0, z1, mat), o = CK_OFF; const s = { x0: x0 + o.x, x1: x1 + o.x, y0: y0 + o.y, y1: y1 + o.y, z0: z0 + o.z, z1: z1 + o.z, m, ck: true }; if (extra) Object.assign(s, extra); SOL.push(s); return m; };
    // the bridge's own aft bulkhead: an open arch into the upper deck
    solidBox(-3.3, -.75, 1.24, 3.9, -11.6, -11.3, ckB); solidBox(.75, 3.3, 1.24, 3.9, -11.6, -11.3, ckB);
    slab(-.75, .75, 3.55, 3.9, -11.6, -11.3, ckB);
    // floor, under-hull, side sills, lower nose ahead of the dash
    slab(-2.9, 2.9, .55, 1.2, -15.95, -11.6, M.hullDark);
    slab(-2.55, 2.55, 1.2, 1.24, -15.9, -11.6, HM.floor);
    solidBox(-2.95, -2.55, .55, 2.25, -15.95, -11.6, FACES(HM.wallD, M.hull, HM.trim, M.hull, M.hull, M.hull));
    solidBox(2.55, 2.95, .55, 2.25, -15.95, -11.6, FACES(M.hull, HM.wallD, HM.trim, M.hull, M.hull, M.hull));
    // the nose drops away like a helicopter's: from the floor line (1.2) at the dash to .2 at the tip, so from the seat everything
    // opaque ahead of the screens sits more than 29 degrees under the eye and the glass runs down past the screens (bottom band under 25% of the frame)
    { const n = new T.Mesh(taper(5.9, 1.0, 2.6, .55, .1, -.55), M.hull); n.position.set(0, .7, -17.25); n.castShadow = true; g.add(n); }
    // consoles and the dash: their tops stay well under the eye
    for (const s of [-1, 1]) {
      solidBox(s > 0 ? 1.35 : -2.55, s > 0 ? 2.55 : -1.35, 1.24, 1.9, -15.0, -12.6, HM.wallD);
      const top = slab(-.6, .6, -.03, .03, -1.2, 1.2, HM.trim); top.position.set(s * 1.95, 1.98, -13.8); top.rotation.z = s * .35; top.name = 'consoleTop' + (s < 0 ? 'L' : 'R');
    }
    // the dash stays low (top at 1.76): from the seat everything opaque in front sits more than 27 degrees under the eye
    solidBox(-2.55, 2.55, 1.24, 1.64, -15.9, -15.0, HM.wallD);
    const dash = new T.Group(); dash.position.set(0, 1.58, -15.3); g.add(dash);
    box(3.4, .12, .9, HM.trim, 0, 0, 0, dash);   // the dash top: flat and low, under the matte glareshield
    // (the old full-width dash display is gone: the four screen islands and the hologram carry everything it showed)
    SH.mfd = [];   // the camera screens are built with the rest of the cockpit (06d)
    // the power switch on the right of the dash: lift the guard, flip the switch. The comm button on the left one.
    const pw = SH.props.power = new T.Group(); pw.position.set(1.95, 2.01, -15.1); pw.rotation.x = .3; g.add(pw);
    box(.16, .03, .22, HM.trim, 0, 0, 0, pw);
    const sw = SH.props.sw = new T.Group(); sw.position.set(0, .02, 0); pw.add(sw);
    box(.025, .1, .025, HM.chrome, 0, .05, 0, sw); box(.04, .03, .04, HM.red, 0, .1, 0, sw);
    const gd = SH.props.guard = new T.Group(); gd.position.set(0, .02, .1); pw.add(gd);
    box(.1, .13, .02, std({ color: 0xd23a2a, roughness: .4, transparent: true, opacity: .85 }), 0, .06, -.1, gd).geometry.translate(0, 0, 0);
    box(.1, .02, .2, std({ color: 0xd23a2a, roughness: .4, transparent: true, opacity: .85 }), 0, .13, -.01, gd);
    SH.props.pwLamp = box(.03, .01, .03, glow(0xe2574c, 2), .06, .02, -.08, pw);
    { const h = box(.2, .2, .26, HM.off, 0, .08, 0, pw); h.userData.pick = 'power'; }
    const cb = SH.props.comm = new T.Group(); cb.position.set(-1.95, 2.01, -15.1); cb.rotation.x = .3; g.add(cb);
    box(.18, .03, .18, HM.trim, 0, 0, 0, cb);
    SH.props.commCap = cyl(.055, .055, .04, glow(0xf0b22e, 1.2), 18, cb); SH.props.commCap.position.y = .03;
    { const h = box(.2, .16, .2, HM.off, 0, .06, 0, cb); h.userData.pick = 'comm'; }
    // pilot seat
    const seat = SH.seat = new T.Group(); seat.position.set(0, 1.25, -13.8); g.add(seat);
    box(.7, .5, .7, M.dark, 0, .25, 0, seat); box(.72, .18, .7, HM.fabric, 0, .55, 0, seat); box(.7, .95, .16, HM.fabric, 0, 1.08, .32, seat); box(.4, .28, .14, HM.fabric, 0, 1.68, .34, seat);
    box(.74, .05, .05, HM.teal, 0, 1.56, .4, seat);
    for (const s of [-1, 1]) { box(.12, .12, .5, M.dark, s * .42, .86, -.05, seat); box(.12, .1, .14, M.black, s * .42, .95, -.3, seat); }
    // the canopy: glass on the sides, top and front only (never a sheet under the eye), dark struts on its edges
    { const geo = taper(5.4, 2.2, 5.6, .62, 1.477, -.925);   // the front pane runs from the dropped nose (.75) up to 4.0: its top frame is 24 degrees over the eye, out of the resting frame
      const cn = new T.Mesh(geo, [M.glass, M.glass, M.glass, HM.off, HM.off, M.glass]); cn.position.set(0, 3.3, -14.3); cn.renderOrder = 2; g.add(cn);
      M.glass.side = T.DoubleSide;
      const P = (x, y, z) => V(x, y, z);
      const c = [P(-2.7, 2.2, -11.5), P(2.7, 2.2, -11.5), P(-2.7, 4.4, -11.5), P(2.7, 4.4, -11.5), P(-1.67, .75, -17.1), P(1.67, .75, -17.1), P(-1.67, 4.0, -17.1), P(1.67, 4.0, -17.1)];
      const strut = (a, b, t = .04) => { const d = b.clone().sub(a), m = new T.Mesh(new T.BoxGeometry(t, t, d.length()), M.black); g.add(m); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); return m; };
      // thin struts (4 cm) as on Elite's and Star Citizen's bubble canopies: each is a hairline in the frame, never a pillar
      strut(c[0], c[4]); strut(c[1], c[5]); strut(c[2], c[6], .07); strut(c[3], c[7], .07); strut(c[4], c[5]); strut(c[6], c[7], .07); strut(c[4], c[6]); strut(c[5], c[7]);
      strut(P(0, 4.4, -11.5), P(0, 4.0, -17.1));
      for (const s of [-1, 1]) strut(P(s * 2.2, 2.2, -14.3), P(s * 2.2 * .99, 3.95, -14.3));
    }
    SH.cockLight = new T.PointLight(0x9fd6ff, .25, 5.5, 2); SH.cockLight.position.set(0, 3.2, -13.6); g.add(SH.cockLight);
  }
  slab(-2.75, 2.75, 3.9, 4.45, -11.75, -11.45, M.hull);

  // ---------- doors: two leaves that slide into the walls ----------
  const mkDoor = (z, h) => {
    const d = { z, h, open: 0, leaves: [] };
    for (const s of [-1, 1]) {
      const leaf = slab(Math.min(0, .76 * s), Math.max(0, .76 * s), 1.24, 1.24 + h, z - .06, z + .06, FACES(HM.wallD, HM.wallD, HM.trim, HM.trim, HM.wallD, HM.wallD));   // bare metal leaves: the door reads apart from the painted wall
      leaf.geometry.translate(leaf.position.x, 0, 0); leaf.position.x = 0; leaf.userData.s = s;   // the leaf spans from the door centre to its side
      const stripe = slab(-.02, .02, 1.5, 1.24 + h - .25, z - .07, z + .07, HM.teal, leaf); stripe.position.set(s * .06, 0, 0);
      d.leaves.push(leaf);
    }
    d.sol = { x0: -.75, x1: .75, y0: 1.24, y1: 1.24 + h, z0: z - .08, z1: z + .08, door: d }; SOL.push(d.sol);
    SH.doors.push(d); return d;
  };
  mkDoor(-2.15, 2.36); mkDoor(-11.45, 2.3);

  // ---------- outside: (the habitat's spine, radiators, antenna and dome went: the upper deck sits on its roof now, 02s3) ----------
  for (const s of [-1, 1]) for (const [z0, z1] of s < 0 ? [[-11.35, -6.95], [-5.4, -2.55]] : [[-11.35, -2.55]]) box(.06, .5, z1 - z0, M.paint, s * 3.78, 2.2, (z0 + z1) / 2, g);   // port: the airlock collar breaks the band
  { const kh = new T.Mesh(new T.PlaneGeometry(2.4, .5), new T.MeshStandardMaterial({ map: canvasTex(256, 54, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1a1c20'; c.font = '700 40px ' + FT; c.textBaseline = 'middle'; c.fillText('К-12 · ДОМ', 6, 30); }), transparent: true, roughness: .5 })); kh.position.set(3.765, 3.5, -5.3); kh.rotation.y = Math.PI / 2; g.add(kh); }
  // ---------- exterior: a cleaner silhouette ----------
  for (const s of [-1, 1]) {
    box(.03, .06, 14.2, HM.tealGlow, s * 4.34, 2.0, 5, g);                                       // teal pinstripe along the hold
    const ch = box(.5, .5, 14.2, M.hull, s * 4.05, 6.7, 5, g); ch.rotation.z = Math.PI / 4; ch.scale.set(1, 1, 1);   // chamfered top edges
    const fin = new T.Mesh(taper(.12, 1.6, 3.6, 1, .35), M.hullDark); fin.position.set(s * 5.6, 4.9, 10.4); fin.castShadow = true; g.add(fin);
    const ig = new T.Mesh(new T.TorusGeometry(1.12, .06, 8, 32), glow(0x7fc8ff, 2.2)); ig.position.set(s * 5.6, 3.1, 13.0); g.add(ig); SH.engines[s < 0 ? 0 : 1].ring = ig;
    const ia = new T.Mesh(new T.TorusGeometry(1.3, .14, 10, 32), M.steel); ia.position.set(s * 5.6, 3.1, 4.0); g.add(ia);
    for (const z of [-15.2, 11.6]) { const r = box(.34, .34, .34, M.hullDark, s * (z < 0 ? 2.75 : 4.35), z < 0 ? 2.3 : 6.4, z, g); box(.12, .12, .05, M.black, 0, 0, z < 0 ? -.19 : .19, r); }
    box(.04, .04, 8.6, glow(0xfff3dc, 1.2), s * 3.77, 1.0, -6.95, g).castShadow = false;             // under-skirt light line on the habitat
    // ribs down the hold's flanks every two metres, light steel on the grey hull: the rhythm of a working hull
    for (let z = -1; z <= 11; z += 2) { const rb = box(.14, 4.8, .26, M.steel, s * 4.4, 3.9, z, g); rb.castShadow = false; }
    // the second mass: the habitat module in the company's amber, with a dark band under it (three masses from any side:
    // amber living module, grey hold, dark keel and engines)
    for (const [z0, z1] of s < 0 ? [[-11.5, -6.95], [-5.4, -2.5]] : [[-11.5, -2.5]]) {
      const lv = slab(Math.min(s * 3.75, s * 3.79), Math.max(s * 3.75, s * 3.79), 2.35, 3.85, z0, z1, M.paint); lv.castShadow = false;
      const db = slab(Math.min(s * 3.75, s * 3.8), Math.max(s * 3.75, s * 3.8), 2.15, 2.35, z0, z1, M.hullDark); db.castShadow = false; }
    // nav lights: white at the tail of each fin
    blinker(g, s * 5.6, 5.75, 12.1, 0xffffff, 1.4, s < 0 ? 0 : .5, 1.1);
  }
  SH.landing = [];

  for (const s of [-1, 1]) { const l = lamp(g, s * 1.6, .5, -16.9, 0xfff3dc, 1.2, 0); SH.landing.push(l); }
  SH.nav.push(lamp(g, -2.95, 1.8, -15.9, 0xe2574c, .6, 4), lamp(g, 2.95, 1.8, -15.9, 0x7fd8a0, .6, 4));
  SH.strobe = lamp(g, 0, 7.1, 8, 0xffffff, 1.2, 0);
  blinker(g, 0, -.15, 5, 0xe2574c, 1.1, .3, 1.4);   // the red anti-collision beacon under the belly
}
function shipFrame(o) { o.updateMatrixWorld(); }
// ---------- anchors (ship-local, wave 2): where the other systems meet the ship ----------
// airlock: floor centre of the airlock room; airlockHatch: the outer hatch centre on the hull (the tug in 06j docks 8 m out from it);
// hold: floor centre of the hold between the two slots; ramp: the ramp's hinge at the hold floor; rampFoot: where the ramp meets the
// hangar floor when down; cockpit: the pilot seat; engineering: floor centre of the engineering bay in the aft hold (06m).
const SHIPANCHOR = {
  airlock: V(-2.1, 1.24, -6.18).add(AL_OFF), airlockHatch: V(-3.52, 2.27, -6.175).add(AL_OFF), hold: V(0, 1.26, 5.5), ramp: V(0, 1.2, 12), rampFoot: V(0, 0, 16.75),
  cockpit: V(0, 1.25, -13.8), engineering: V(0, 1.26, 10),
};
if (typeof window !== 'undefined') window.SHIPANCHOR = SHIPANCHOR;
