// ================= the ship K-12: its frame, the habitat materials, the working things built in the first ship's coordinates =================
// The K-12 is the 90 m ship of 02s0/02s5/02s6 (Alex, 18.12). Its hull, decks and rooms are built there. Here: the ship's group, the
// state SH, the materials, slab()/solidBox(); the bridge (CKROOT) and the airlock (ALROOT) in their own frames; the lived-in things
// (the reading lamp, the coffee machine, the washroom, the suit lockers, the status screen) in the first ship's coordinates, which
// 06o moves into the v2 rooms. The first 57 m hull (its hold, habitat shell, corridor, doors, outside) was deleted on 18.12.
const SHIP = new T.Group(); SHIP.position.copy(HUBDOCK); scene.add(SHIP);
const SH = { vel: V(), ang: V(), thr: 0, lift: 0, roofA: 0, ramp: 0, engines: [], nav: [], doors: [], props: {}, roof: [], doorLights: [], landing: [] };
// stand-ins for parts of the first hull that the effects still drive (07-hud fx, 02t): detached, never drawn
SH.rampPiv = new T.Group(); SH.holdLight = new T.PointLight(0xffe2bf, 0, 16, 1.6); SH.strobe = lamp(new T.Group(), 0, 0, 0, 0xffffff, 1.2, 0);
// the bridge's frame: the cockpit is built in its old coordinates inside CKROOT, which puts it on the upper deck in the nose
// (the 90 m K-12, v2: the bridge sits in the new nose, its floor on the upper deck at 8.1; 02s5, 02s6)
const CK_OFF = V(0, 6.9, -31.1), CKROOT = new T.Group(); CKROOT.position.copy(CK_OFF); SHIP.add(CKROOT);
// the airlock's frame, the same trick: v2 carries the old lock (floor 1.24, inner door x -.8, centre z -6.18) to the forward bay's
// port wall on the lower deck (floor 2.7, the wall's inner face x -2.34 where the old corridor's was -.74, z -30): 06m's cycle, 06l's tube, tug and boarders keep their old numbers
// 18.12: the lock sits 5 m out on the docking arm from the forward bay (02s6), so a docked 37 m pirate clears the hull
const AL_OFF = V(-6.6, 1.46, -23.82), ALROOT = new T.Group(); ALROOT.position.copy(AL_OFF); SHIP.add(ALROOT);
const alS = b => Object.assign(b, { x0: b.x0 + AL_OFF.x, x1: b.x1 + AL_OFF.x, y0: b.y0 + AL_OFF.y, y1: b.y1 + AL_OFF.y, z0: b.z0 + AL_OFF.z, z1: b.z1 + AL_OFF.z, al: true });
HOLD[0].set(-2.4, 3.35, 25.8); HOLD[1].set(2.4, 3.35, 25.8);   // v2: the two slots by the ramp in its hold (02s6)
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
  // ---------- cabin (port, z[-5.0,-2.3]) ----------
  SH.props.lampMesh = slab(-2.95, -2.75, 2.7, 2.78, -2.9, -2.7, glow(0xffe0b0, .3)); SH.props.lampMesh.castShadow = false; SH.props.lampMesh.userData.pick = 'lamp';
  { const h = slab(-3.1, -2.6, 2.5, 3.0, -3.1, -2.5, HM.off); h.userData.pick = 'lamp'; }
  SH.props.lamp = new T.PointLight(0xffd29a, 0, 4, 2); SH.props.lamp.position.set(-2.8, 2.6, -2.85); g.add(SH.props.lamp);
  // ---------- galley (port, z[-11.3,-7.37]) ----------
  // the coffee machine: press it, wait, take the cup
  const cm = SH.props.coffee = new T.Group(); cm.position.set(-3.0, 2.16, -9.45); g.add(cm);
  box(.36, .48, .34, HM.trim, 0, .24, 0, cm); box(.3, .06, .2, HM.chrome, .03, .03, 0, cm);
  const cmBtn = box(.04, .06, .06, glow(0x63d3d8, 2), .19, .38, -.08, cm); SH.props.coffeeBtn = cmBtn;
  { const h = box(.5, .6, .45, HM.off, .05, .3, 0, cm); h.userData.pick = 'coffee'; }
  const cup = SH.props.cup = new T.Group(); cup.position.set(.05, .07, 0); cm.add(cup); cup.visible = false;
  { const b = cyl(.04, .035, .09, HM.sheet, 14, cup); b.position.y = .045; const coffee = new T.Mesh(new T.CircleGeometry(.036, 14), std({ color: 0x3a2214, roughness: .3 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = .085; cup.add(coffee);
    const h = box(.12, .14, .12, HM.off, 0, .06, 0, cup); h.userData.pick = 'cup'; }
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
      // inside the lock on its aft partition, mid-room; the twin on the forward bay's wall beside the docking arm's mouth (18.12)
      for (const [pos, ry] of [[V(-2.17, 2.25, -7.24), 0], [V(-2.32 - AL_OFF.x, 2.25, -4.75), Math.PI / 2]]) {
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
  SH.statusMesh = screen(g, 1.15, .65, 512, 290, () => {}, V(2.0, 2.65, -11.28), 0);
  SH.statusMesh.userData.pick = 'status';

  const ckB = FACES(HM.wall, HM.wall, HM.wall, HM.wall, HM.wall, HM.wallD);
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
}
function shipFrame(o) { o.updateMatrixWorld(); }
// ---------- anchors (ship-local, wave 2): where the other systems meet the ship ----------
// airlock: floor centre of the airlock room; airlockHatch: the outer hatch centre on the hull (the tug in 06j docks 8 m out from it);
// hold: floor centre of the hold between the two slots; ramp: the ramp's hinge at the hold floor; rampFoot: where the ramp meets the
// hangar floor when down; cockpit: the pilot seat; engineering: floor centre of the engineering bay in the aft hold (06m).
const SHIPANCHOR = {   // the K-12's (02s6): the hold's floor by its slots, the ramp's hinge and foot, the seat, engineering's floor
  airlock: V(-2.1, 1.24, -6.18).add(AL_OFF), airlockHatch: V(-3.52, 2.27, -6.175).add(AL_OFF), hold: V(0, 2.72, 25.8), ramp: V(0, 2.7, 34), rampFoot: V(0, 0, 34 + 7.9 * Math.cos(20 * Math.PI / 180)),
  cockpit: V(0, 1.25, -13.8).add(CK_OFF), engineering: V(0, 8.12, 25.6),
};
if (typeof window !== 'undefined') window.SHIPANCHOR = SHIPANCHOR;
