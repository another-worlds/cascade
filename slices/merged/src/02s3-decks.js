// ================= the new K-12, step 2: two decks after the Starlancer TAC (Alex, 18.12; HANDOVER item 4) =================
// The hold (z -2..12) with its ramp and roof, and the living deck (z -11.3..-2.3) stay where they were: the cargo loop, the docks
// and the run's tests stand on them. The ship grows forward and up:
//   lower deck, floor 1.2:  the companionway lobby z[-16, -11.6] (the old cockpit's place), engineering z[-27, -16]
//   upper deck, floor 4.4:  the rec room over the living deck z[-11.6, -2.3], the stair's head z[-16, -11.6], the open deck
//                           z[-22, -16], the escape pods z[-27, -22], the support stations z[-31.4, -27], the bridge in the
//                           glass nose z[-35.7, -31.4] (the old cockpit, moved whole by CKROOT, 02s)
// The decks are joined by a companionway: a ship's stair at 40 degrees on the starboard side of the lobby, walked like any
// floor by the player and by the boarders (a lift can come later; a stair needs no machinery to be fought over).
// Every wall you can walk into is a solidBox(), as in 02s.
const DECK = { up: 4.4, top: 7.6, low: 1.2, fwd: -27, bridge: -31.4, lobby: [-16, -11.6], stair: { x0: 1.0, x1: 2.35, zb: -12.1, zt: -15.95 } };
// the stair's floor height at (x, z) in the ship's frame: 1.25 at its foot, 4.45 at its head
function stairH(z) { const S2 = DECK.stair; return 1.25 + 3.2 * clamp((S2.zb - z) / (S2.zb - S2.zt), 0, 1); }
{
  const g = SHIP;
  const wallIn = FACES(HM.wall, HM.wall, HM.wall, HM.wall, HM.wall, HM.wall);
  const shell = s => s < 0 ? FACES(HM.wall, M.hull, HM.wall, HM.wall, HM.wall, HM.wall) : FACES(M.hull, HM.wall, HM.wall, HM.wall, HM.wall, HM.wall);
  // ---------- the hull around the forward lower deck and the whole upper deck ----------
  for (const s of [-1, 1]) {
    solidBox(Math.min(s * 3.3, s * 3.75), Math.max(s * 3.3, s * 3.75), .55, 4.4, DECK.fwd, DECK.lobby[1], shell(s));                // lower deck, forward of the living deck
    solidBox(Math.min(s * 3.3, s * 3.75), Math.max(s * 3.3, s * 3.75), 4.4, DECK.top, DECK.bridge, -2.3, shell(s));               // upper deck
    // the outer skin: a wider plate below the upper deck's windows, so the side reads as one hull with the hold
    // (on the port side it breaks round the airlock's outer hatch, z -6.75..-5.6, where the pirates dock)
    for (const [z0, z1] of s < 0 ? [[-31.6, -7.0], [-5.35, -2.2]] : [[-31.6, -2.2]]) {
      box(.3, 7.4, z1 - z0, M.hull, s * 3.9, 4.25, (z0 + z1) / 2, g);
      box(.08, .9, z1 - z0, M.paint, s * 4.07, 2.4, (z0 + z1) / 2, g);
      box(.03, .06, z1 - z0, HM.tealGlow, s * 4.06, 4.9, (z0 + z1) / 2, g);
    }
    if (s < 0) { box(.3, 3.9, 1.65, M.hull, s * 3.9, 5.75, -6.175, g); box(.3, .7, 1.65, M.hull, s * 3.9, .9, -6.175, g); }   // over and under the hatch
  }
  slab(-3.75, 3.75, .55, 1.2, DECK.fwd, DECK.lobby[1], M.hullDark);                       // under the forward lower deck
  slab(-3.3, 3.3, 1.2, 1.24, DECK.fwd, DECK.lobby[1], HM.floor);                            // its floor
  // the upper deck's floor: over the living deck's roof (02s, 3.9-4.35) and over the forward lower deck, with the stair's hole
  const S2 = DECK.stair;
  slab(-3.3, 3.3, 4.35, 4.4, DECK.bridge, DECK.lobby[0], HM.floor);
  slab(-3.3, S2.x0, 4.35, 4.4, DECK.lobby[0], DECK.lobby[1], HM.floor); slab(S2.x1, 3.3, 4.35, 4.4, DECK.lobby[0], DECK.lobby[1], HM.floor);
  slab(-3.3, 3.3, 4.35, 4.4, DECK.lobby[1], -2.3, HM.floor);
  slab(-3.3, 3.3, 3.9, 4.35, DECK.fwd, DECK.lobby[0], FACES(HM.wall, HM.wall, HM.wall, HM.wall, HM.wall, HM.wall));   // the lower deck's ceiling, forward
  slab(-3.3, S2.x0, 3.9, 4.35, DECK.lobby[0], DECK.lobby[1], HM.wall); slab(S2.x1, 3.3, 3.9, 4.35, DECK.lobby[0], DECK.lobby[1], HM.wall);
  // the roof over the upper deck, its ceiling, and the spine with the turret rings on top (the silhouette's third mass)
  slab(-3.9, 3.9, DECK.top, DECK.top + .4, DECK.bridge - .3, -2.0, FACES(M.hull, M.hull, M.hull, HM.wall, M.hull, M.hull));
  { const sp = new T.Mesh(taper(5.2, 1.6, 26, .55, .6), M.hullDark); sp.position.set(0, DECK.top + 1.2, -16); sp.castShadow = true; g.add(sp);
    for (const z of [-22, -10]) { const r = cyl(1.1, 1.3, .5, M.steel, 20, g); r.position.set(0, DECK.top + 2.2, z); const b = box(.3, .3, 2.2, M.dark, 0, DECK.top + 2.6, z - 1, g); b.castShadow = false; } }
  // the upper deck's back wall over the hold's front bulkhead, up to the roof
  solidBox(-3.75, 3.75, 4.4, DECK.top, -2.6, -2.3, FACES(M.hull, M.hull, M.hull, M.hull, M.hull, HM.wall));
  // ---------- lower deck: the lobby (the stair) and engineering ----------
  // the stair: treads every 25 cm, two rails, an amber edge on each tread; under it a solid block so nobody walks under it
  { const n = 13, dz = (S2.zb - S2.zt) / n, tread = std({ color: 0x3a3f45, metalness: .6, roughness: .5 });
    for (let i = 0; i < n; i++) {
      const z1 = S2.zb - i * dz, z0 = z1 - dz, y = 1.25 + 3.2 * (i + 1) / n;
      slab(S2.x0, S2.x1, y - .06, y, z0, z1, tread);
      slab(S2.x0, S2.x1, y - .005, y + .005, z1 - .04, z1, glow(0xf0b22e, 1.1)).castShadow = false;
    }
    for (const x of [S2.x0 - .03, S2.x1 + .03]) { const d = V(0, 3.2, S2.zt - S2.zb), r = new T.Mesh(new T.BoxGeometry(.05, .05, d.length()), HM.chrome); r.position.set(x, 1.25 + 1.6 + .95, (S2.zb + S2.zt) / 2); r.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); g.add(r); }
    // the wall between the stair and the rest of the lobby, low at its foot
    solidBox(S2.x0 - .12, S2.x0 - .02, 1.24, 2.3, S2.zt, S2.zb - .8, HM.wallD);
  }
  // the lobby's forward bulkhead into engineering: a doorway in the middle (no leaves: engineering is a room you walk through)
  solidBox(-3.3, -.75, 1.24, 3.9, DECK.lobby[0] - .3, DECK.lobby[0], wallIn); solidBox(.75, S2.x0 - .12, 1.24, 3.9, DECK.lobby[0] - .3, DECK.lobby[0], wallIn);
  slab(-.75, .75, 3.3, 3.9, DECK.lobby[0] - .3, DECK.lobby[0], wallIn);
  { const sign = screen(g, 1.4, .3, 256, 54, (c, w, h) => label(c, w, h, 'МАШИННОЕ ОТДЕЛЕНИЕ', { size: 22, bg: '#1d2328', fg: '#f0b22e' }), V(0, 3.62, DECK.lobby[0] + .02), Math.PI); sign.castShadow = false;
    const sg = screen(g, 1.2, .3, 256, 64, (c, w, h) => label(c, w, h, 'ТРАП ↑ ВЕРХНЯЯ ПАЛУБА', { size: 20, bg: '#1d2328', fg: '#63d3d8' }), V(S2.x0 - .13, 2.7, (S2.zb + S2.zt) / 2), -Math.PI / 2); sg.castShadow = false; }
  // engineering: a walkway down the middle, five bays along the sides behind low rails (the modules move here in step 4),
  // pipes overhead and a warm working light
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z0 = DECK.fwd + .4 + i * 3.5, z1 = z0 + 3.0;
      solidBox(Math.min(s * 3.3, s * 1.9), Math.max(s * 3.3, s * 1.9), 1.24, 1.5, z0, z1, HM.wallD);                       // the bay's plinth
      box(.05, .9, z1 - z0, HM.chrome, s * 1.85, 1.95, (z0 + z1) / 2, g).castShadow = false;                                   // its rail
      slab(Math.min(s * 3.28, s * 1.95), Math.max(s * 3.28, s * 1.95), 1.5, 1.52, z0 + .1, z1 - .1, glow(0xf0b22e, .6)).castShadow = false;
    }
    { const p = cyl(.12, .12, 10.6, M.steel, 10, g); p.rotation.x = Math.PI / 2; p.position.set(s * 2.6, 3.6, DECK.fwd + 5.5); }
  }
  SH.engLight = new T.PointLight(0xffc890, .9, 12, 1.6); SH.engLight.position.set(0, 3.3, DECK.fwd + 5.5); g.add(SH.engLight);
  // ---------- upper deck: rooms from the stair forward to the bridge, the rec room aft ----------
  // the rail round the stair's hole
  for (const [x0, x1, z0, z1] of [[S2.x0 - .05, S2.x0, DECK.lobby[0], DECK.lobby[1] - .3], [S2.x0, S2.x1, DECK.lobby[1] - .35, DECK.lobby[1] - .3]]) solidBox(x0, x1, 4.4, 5.45, z0, z1, HM.trim);
  // escape pods: four hatches in the side walls, two each side, with a red band and a lit sign
  for (const s of [-1, 1]) for (const z of [-25.8, -23.4]) {
    const h = slab(Math.min(s * 3.28, s * 3.24), Math.max(s * 3.28, s * 3.24), 4.6, 6.6, z - .6, z + .6, std({ color: 0xd8692a, roughness: .55, metalness: .2 }));
    h.castShadow = false;
    const w = new T.Mesh(new T.CircleGeometry(.14, 18), HM.darkGlass); w.position.set(s * 3.235, 6.1, z); w.rotation.y = -s * Math.PI / 2; g.add(w);
    const l = screen(g, .9, .2, 200, 44, (c, w2, h2) => label(c, w2, h2, 'КАПСУЛА', { size: 22, bg: '#3a0f08', fg: '#ff9a6a' }), V(s * 3.23, 6.85, z), -s * Math.PI / 2); l.castShadow = false;
  }
  // support stations: a console each side facing inboard, a seat at each
  for (const s of [-1, 1]) {
    solidBox(Math.min(s * 3.3, s * 2.4), Math.max(s * 3.3, s * 2.4), 4.4, 5.4, -30.6, -28.2, HM.wallD);
    const scr = screen(g, 1.6, .7, 384, 168, (c, w, h) => { c.fillStyle = '#0c0703'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a5520'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); txt(c, s < 0 ? '// СВЯЗЬ И СКАНЕР' : '// ИНЖЕНЕР', 18, 16, 20, '#f29b38', 600, FM); for (let i = 0; i < 5; i++) { c.fillStyle = '#3a2410'; c.fillRect(18, 56 + i * 20, w - 36, 10); c.fillStyle = '#f29b38'; c.fillRect(18, 56 + i * 20, (w - 36) * (.3 + .13 * i), 10); } },
      V(s * 3.27, 5.95, -29.4), -s * Math.PI / 2);
    scr.castShadow = false;
    const st = new T.Group(); st.position.set(s * 1.8, 4.4, -29.4); g.add(st);
    box(.55, .45, .55, M.dark, 0, .22, 0, st); box(.58, .14, .58, HM.fabric, 0, .52, 0, st); box(.14, .8, .58, HM.fabric, -s * .3, .95, 0, st);
  }
  // the rec room over the living deck: a long table with benches, a sofa against the aft wall, a big screen, a window each side
  solidBox(-.6, .6, 4.4, 5.15, -9.6, -5.2, HM.wood);
  for (const s of [-1, 1]) solidBox(Math.min(s * .9, s * 1.3), Math.max(s * .9, s * 1.3), 4.4, 4.85, -9.6, -5.2, HM.fabric);
  solidBox(-2.6, 2.6, 4.4, 4.95, -3.4, -2.6, HM.fabric); slab(-2.6, 2.6, 4.95, 5.6, -2.85, -2.6, HM.fabric);
  { const big = screen(g, 2.2, 1.0, 512, 232, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1a2a38'); gr.addColorStop(1, '#3a2418'); c.fillStyle = gr; c.fillRect(0, 0, w, h); txt(c, 'К-12 · КАЮТ-КОМПАНИЯ', 24, 24, 30, '#ffd9a6', 700, FT); txt(c, 'рейс СТ-400 → Ковш', 24, 70, 24, '#B7C2CA', 500, FT); }, V(-3.27, 6.0, -7.4), Math.PI / 2); big.castShadow = false; }
  for (const s of [-1, 1]) for (const z of [-9.2, -5.6]) {
    const w = new T.Mesh(new T.PlaneGeometry(1.4, .7), HM.darkGlass); w.position.set(s * 3.29, 6.1, z); w.rotation.y = -s * Math.PI / 2; g.add(w);
    const o = new T.Mesh(new T.PlaneGeometry(1.3, .6), glow(0xffcf8a, 1.2)); o.position.set(s * 4.06, 6.1, z); o.rotation.y = s * Math.PI / 2; g.add(o);
  }
  // partitions: the deck plan's rooms, each with a doorway on the centre line (bridge | stations | pods | stair hall | rec room)
  for (const z of [-27, -22, -11.6]) {
    solidBox(-3.3, -.8, 4.4, DECK.top, z - .15, z + .15, wallIn); solidBox(.8, 3.3, 4.4, DECK.top, z - .15, z + .15, wallIn);
    slab(-.8, .8, 6.75, DECK.top, z - .15, z + .15, wallIn);
    for (const s of [-1, 1]) slab(s * .83 - .03, s * .83 + .03, 4.42, 6.75, z + .16, z + .18, glow(0xffc98a, 1.4)).castShadow = false;
  }
  { const rs = [[-11.6, 'КАЮТ-КОМПАНИЯ'], [-22, 'ТРАП · ВНИЗ'], [-27, 'КАПСУЛЫ'], [DECK.bridge + .2, 'МОСТИК']];
    for (const [z, t] of rs) { const m = screen(g, 1.5, .28, 256, 48, (c, w, h) => label(c, w, h, t, { size: 22, bg: '#1d2328', fg: '#e8e2d4' }), V(0, 7.05, z + .19), 0); m.castShadow = false; } }
  // light: a warm cove the length of the deck, three lamps
  for (const s of [-1, 1]) slab(s * 3.0 - .02, s * 3.0 + .02, DECK.top - .06, DECK.top - .02, DECK.bridge + .5, -2.8, glow(0xffd4a0, 1.4)).castShadow = false;
  SH.upLights = [];
  for (const z of [-29.2, -24.5, -17, -7]) { const l = new T.PointLight(0xffe2c2, 1.1, 9, 1.7); l.position.set(0, DECK.top - .5, z); g.add(l); SH.upLights.push(l); }
  // ---------- the chin under the bridge and the long nose (the bridge's own glass nose rides in CKROOT) ----------
  { const ch = new T.Mesh(taper(5.6, 3.3, 8.6, .5, .55, .6), M.hull); ch.position.set(0, 2.2, -31.4 - 4.3 + .1); ch.castShadow = true; g.add(ch);
    const kl = new T.Mesh(taper(4.2, .7, 8, .4, 1), M.hullDark); kl.position.set(0, .65, -31.2); kl.castShadow = true; g.add(kl); }
  // ---------- the engine pods on their pylons (the deck plan's two big pods), alongside the hold: forward of z -2 the port
  // side is the pirates' docking space at the airlock (06l), so the pods start aft of it ----------
  for (const s of [-1, 1]) {
    const pod = new T.Mesh(taper(5.4, 5.0, 20, .6, .7), M.hullDark); pod.position.set(s * 10.2, 4.2, 8); pod.castShadow = true; g.add(pod);
    const cap = new T.Mesh(taper(5.6, 1.2, 18, .6, 1), M.hull); cap.position.set(s * 10.2, 7.0, 7.5); cap.castShadow = true; g.add(cap);
    const py = box(5.4, .9, 8, M.hull, s * 7.3, 4.4, 7, g); py.castShadow = true;
    const ring = new T.Mesh(new T.TorusGeometry(1.9, .14, 10, 32), glow(0x7fc8ff, 2.0)); ring.position.set(s * 10.2, 4.2, 18.05); g.add(ring);
    const nz = new T.Mesh(new T.CircleGeometry(1.8, 28), new T.MeshBasicMaterial({ color: 0x0 })); nz.position.set(s * 10.2, 4.2, 18.02); g.add(nz);
    for (let k = 0; k < 4; k++) { const rb = box(5.5, .12, .3, M.steel, s * 10.2, 6.55, 0 + k * 4, g); rb.castShadow = false; }
    blinker(g, s * 13.0, 4.2, 3, s < 0 ? 0xe2574c : 0x7fd8a0, 1.6, s < 0 ? 0 : .5, 1.1);
  }
}
