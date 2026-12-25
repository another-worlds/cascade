// Hangar T-3: the scene. A maintenance hall at real scale, the ship «Стриж» СТ-20
// you walk around, up the ramp and into, and a power module that comes apart
// in layers on the bench with tools in hand. The world is the core
// (`cascade_core::service`): every act goes to it as a command and the scene
// draws what it says. The page entry is `hangar.mjs`; the Node check is
// `hangar-check.mjs`.
//
// Rules: BODY-1 (the camera is the eyes), BODY-2 (hand, tool or cart does
// every change), BODY-3 (the wrist device, the implant line, the screens of
// the bench, the breaker panel and the cockpit carry every interface),
// WORLD-1..4 (one hall in the shared frame, no pause, no teleport, real
// scale). Frame: the hall frame of the core, metres, y up, origin at the
// centre of the floor, the ship's nose to +z (south, the door).
//
// Greybox simplifications, marked: fastener heads are drawn 1.5 times their
// size so they can be seen; the crane moves but does not lift yet.
//
// The hall runs alone (`hangar.html`) or as a guest in the world of «Первый день» (`host`): then it is
// built into a group at `host.origin` of the host's scene, draws nothing itself and lights only its
// inside; the host steps it and hands it the body while the body is in the hall (ADR 0033). A door in
// the east wall leads to the corridor to hangar 12 of the spaceport.

// conditions: hard conditions of the bay for the hall alone ({bay_damaged, zero_g}), which raise its install
// profile a step (ADR 0050); as a guest the day's core decides.
export async function run({THREE, ServiceHall, canvas, ui, storage, size, host = null, conditions = null}) {
  // ---------- the person: metrics of the game (metres, seconds) ----------
  const R = 0.3, H = 1.8, EYE = 1.65, STEP = 0.36, WALK = 2.8, RUN = 6.0, JUMP = 3.4, G = 9.81;
  const KEY = 'cascade.hangar-t3.v1';

  // ---------- the core ----------
  let saved = '[]';
  try { saved = storage?.getItem(KEY) || '[]'; } catch { saved = '[]'; }
  let hall;
  // as a guest of «Первый день» the hall has no core of its own: the day's core holds it (one journal, one
  // wallet, one clock); alone (hangar.html) it keeps its shift in its own core and in the browser's storage
  if (host?.hall) hall = host.hall;
  else {
    const make = s => conditions ? ServiceHall.withConditions(s, !!conditions.bay_damaged, !!conditions.zero_g) : new ServiceHall(s);
    try { hall = make(saved); } catch { hall = make('[]'); saved = '[]'; }
  }
  const layout = JSON.parse(hall.layout());
  let V = JSON.parse(hall.view());
  const SLOTS = {ship: layout.slots.ship, power_module: layout.slots.power_module};
  const site = Object.fromEntries(layout.sites.map(([k, p]) => [k, p]));
  const dockAt = Object.fromEntries(layout.docks.map(([k, p]) => [k, p]));
  // world time, ms; it never stops (WORLD-3). The journal keeps only accepted
  // commands, so the time waited after the last one is kept beside it.
  let clock = V.time_ms;
  try { clock = Math.max(clock, Number(storage?.getItem(KEY + '.clock')) || 0); } catch { /* first visit */ }
  hall.advance(clock);
  V = JSON.parse(hall.view());
  const save = () => { try { storage?.setItem(KEY, hall.save()); } catch { /* storage off: one page only */ } };

  // ---------- renderer, scene, camera ----------
  let renderer = null, scene;
  if (host) {
    // a guest: everything of the hall hangs from one group at its place in the host's world
    scene = new THREE.Group();
    scene.position.set(...host.origin);
    host.scene.add(scene);
  } else {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true});
    renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b2430);
    scene.fog = new THREE.FogExp2(0x1b2430, 0.0016);
  }
  // the camera is the eyes of the body; as a guest it hangs in the group, so its place in the world is right
  const camera = host ? new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 1.6e6) : new THREE.PerspectiveCamera(72, 16 / 9, 0.03, 3000);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const fit = () => {
    const [w, h] = size();
    if (renderer) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  fit();

  // ---------- materials ----------
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({color: c, ...o});
  const M = {
    floor: lam(0x8d9296), line: lam(0xd8b23c), wall: lam(0x6c7782), steel: lam(0x56616c),
    truss: lam(0x4a545e), hull: lam(0xc4cacf), hullDark: lam(0x858e97), lining: lam(0x9aa3ab),
    accent: lam(0xe0783a), copper: lam(0xc27a45), pcb: lam(0x2f7d4f), black: lam(0x24282d),
    alu: lam(0xb4bcc4), yellow: lam(0xe6c440), red: lam(0xc8402e), blue: lam(0x3f6fb0),
    rubber: lam(0x2d3136), wood: lam(0x8a6a48), foam: lam(0x30363d), cable: lam(0xd06a2a),
    pipe: lam(0x4f86b8), crate: lam(0x707b52), scorch: lam(0x1a1512),
    glass: new THREE.MeshLambertMaterial({color: 0x6db3c0, transparent: true, opacity: 0.25, depthWrite: false}),
    lamp: new THREE.MeshBasicMaterial({color: 0xfff3dc}), ledOff: lam(0x3a2a2a),
    ledRed: new THREE.MeshBasicMaterial({color: 0xff4030}), ledGreen: new THREE.MeshBasicMaterial({color: 0x40ff80}),
    city: lam(0x2a3440), apron: lam(0x5c6267),
    hit: new THREE.MeshBasicMaterial({visible: false})
  };

  // ---------- building blocks: boxes that draw, collide, carry and are picked ----------
  const colliders = [];   // {x0,y0,z0,x1,y1,z1}
  const walks = [];       // {x0,x1,z0,z1,y:(x,z)=>height}
  const pickables = [];   // meshes with userData.t
  const unit = new THREE.BoxGeometry(1, 1, 1);
  function box(x0, y0, z0, x1, y1, z1, mat, o = {}) {
    const m = new THREE.Mesh(unit, mat);
    m.scale.set(Math.max(1e-3, x1 - x0), Math.max(1e-3, y1 - y0), Math.max(1e-3, z1 - z0));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = o.shadow !== false && mat !== M.glass;
    m.receiveShadow = true;
    (o.parent || scene).add(m);
    if (o.collide !== false && !o.parent) colliders.push({x0, y0, z0, x1, y1, z1});
    if (o.walk) walks.push({x0, x1, z0, z1, y: () => y1});
    if (o.t) { m.userData.t = o.t; pickables.push(m); }
    return m;
  }
  const deco = (x0, y0, z0, x1, y1, z1, mat, o = {}) => box(x0, y0, z0, x1, y1, z1, mat, {...o, collide: false});
  // Many boxes of one material in one draw call.
  function many(list, mat, shadow = true) {
    const im = new THREE.InstancedMesh(unit, mat, list.length);
    const t = new THREE.Object3D();
    list.forEach(([x0, y0, z0, x1, y1, z1], i) => {
      t.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      t.scale.set(x1 - x0, y1 - y0, z1 - z0);
      t.updateMatrix();
      im.setMatrixAt(i, t.matrix);
    });
    im.castShadow = shadow; im.receiveShadow = true;
    scene.add(im);
    return im;
  }
  const ramp = (x0, x1, z0, z1, y0, y1) => walks.push({x0, x1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), y: (x, z) => y0 + (y1 - y0) * (z - z0) / (z1 - z0)});
  // Text on a plane: signs, labels and the faces of devices.
  function textPlane(w, h, draw, px = 256) {
    const c = globalThis.document.createElement('canvas');
    c.width = Math.round(px * w / h); c.height = px;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, transparent: true}));
    const paint = (...a) => { const g = c.getContext('2d'); if (!g) return; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...a); tex.needsUpdate = true; };
    paint();
    m.userData.paint = paint;
    return m;
  }
  function sign(text, w, h, x, y, z, ry = 0, o = {}) {
    const m = textPlane(w, h, (g, W, Hh) => {
      g.fillStyle = o.bg || 'rgba(20,26,34,0.85)'; g.fillRect(0, 0, W, Hh);
      g.fillStyle = o.fg || '#F3F1EC';
      g.font = `600 ${Math.round(Hh * (o.size || 0.62))}px "IBM Plex Sans Condensed", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, W / 2, Hh / 2);
    }, o.px || 128);
    m.position.set(x, y, z); m.rotation.y = ry;
    if (o.rx) m.rotation.x = o.rx;
    scene.add(m);
    return m;
  }

  // ---------- the hall: 56 × 40 m, 14 m clear, a door of 34 × 12 m to the south ----------
  const [HW, HCL, HD] = layout.hall;
  const X0 = -HW / 2, X1 = HW / 2, Z0 = -HD / 2, Z1 = HD / 2, ROOF = HCL + 3;
  deco(X0 - 0.3, -0.3, Z0 - 0.3, X1 + 0.3, 0, Z1, M.floor, {shadow: false});
  // the floor of the hall and of the apron before its door; alone, the apron and a city beyond it
  walks.push(host ? {x0: X0, x1: X1 + 0.5, z0: Z0, z1: Z1 + 0.5, y: () => 0} : {x0: -400, x1: 400, z0: -400, z1: 400, y: () => 0});
  if (!host) deco(-300, -0.32, Z1, 300, -0.02, 320, M.apron, {shadow: false});
  if (!host) {
    const towers = [];
    let s = 7;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 90; i++) {
      const a = -1.2 + r() * 2.4, d = 380 + r() * 900, w = 30 + r() * 70, h = 60 + r() * 520;
      const x = Math.sin(a) * d, z = 60 + Math.cos(a) * d;
      towers.push([x - w / 2, -2, z - w / 2, x + w / 2, h, z + w / 2]);
    }
    many(towers, M.city, false);
    const lit = [];
    for (let i = 0; i < 400; i++) {
      const a = -1.2 + r() * 2.4, d = 370 + r() * 900, y = 8 + r() * 300;
      lit.push([Math.sin(a) * d, y, 60 + Math.cos(a) * d, Math.sin(a) * d + 2.5, y + 1.2, 60 + Math.cos(a) * d + 0.4]);
    }
    many(lit, new THREE.MeshBasicMaterial({color: 0xffc27a}), false);
  }
  // walls: west, east, north; the south wall around the door
  const DOOR = [-17, 17, 12];
  box(X0 - 0.4, 0, Z0, X0, ROOF, Z1, M.wall);
  // the east wall, with the door of the corridor to hangar 12 (1.8 × 2.2 m)
  const EAST = [13.4, 15.2];
  box(X1, 0, Z0, X1 + 0.4, ROOF, EAST[0], M.wall);
  box(X1, 0, EAST[1], X1 + 0.4, ROOF, Z1, M.wall);
  box(X1, 2.2, EAST[0], X1 + 0.4, ROOF, EAST[1], M.wall);
  deco(X1 - 0.02, 0, EAST[0] - 0.08, X1, 2.28, EAST[0], M.accent);
  deco(X1 - 0.02, 0, EAST[1], X1, 2.28, EAST[1] + 0.08, M.accent);
  box(X0, 0, Z0 - 0.4, X1, ROOF, Z0, M.wall);
  box(X0, 0, Z1, DOOR[0], ROOF, Z1 + 0.4, M.wall);
  box(DOOR[1], 0, Z1, X1, ROOF, Z1 + 0.4, M.wall);
  box(DOOR[0], DOOR[2], Z1, DOOR[1], ROOF, Z1 + 0.4, M.wall);
  // the door leaves, rolled up into a drum over the opening
  deco(DOOR[0], DOOR[2] - 0.9, Z1 - 0.9, DOOR[1], DOOR[2], Z1, M.steel);
  // the roof and its trusses, columns every 8 m
  deco(X0, ROOF, Z0, X1, ROOF + 0.3, Z1, M.wall, {shadow: false});
  {
    const truss = [], cols = [];
    for (let z = Z0 + 4; z < Z1; z += 8) {
      truss.push([X0, HCL, z - 0.15, X1, HCL + 0.3, z + 0.15], [X0, ROOF - 0.3, z - 0.15, X1, ROOF, z + 0.15]);
      for (let x = X0; x < X1; x += 2) {
        const up = Math.round((x - X0) / 2) % 2 === 0;
        truss.push([x, HCL + 0.3, z - 0.06, x + 0.1, ROOF - 0.3, z + 0.06]);
        if (up) truss.push([x, HCL + 1.4, z - 0.05, x + 2, HCL + 1.6, z + 0.05]);
      }
      for (const x of [X0, X1]) cols.push([x - (x < 0 ? 0 : 0.5), 0, z - 0.25, x + (x < 0 ? 0.5 : 0), ROOF, z + 0.25]);
    }
    many(truss, M.truss, false);
    many(cols, M.steel);
    cols.forEach(c => colliders.push({x0: c[0], y0: c[1], z0: c[2], x1: c[3], y1: c[4], z1: c[5]}));
    // high-bay lamps
    const lamps = [];
    for (let x = X0 + 6; x < X1; x += 8) for (let z = Z0 + 8; z < Z1; z += 8) lamps.push([x - 0.5, HCL - 0.2, z - 0.25, x + 0.5, HCL - 0.1, z + 0.25]);
    many(lamps, M.lamp, false);
  }
  // signs on the walls
  sign('АНГАР Т-3', 12, 2.2, 0, 10, Z0 + 0.05);
  sign('Космопорт · цех обслуживания · ворота 34 × 12 м', 9, 0.6, 0, 7.6, Z0 + 0.05, 0, {size: 0.55});
  // floor markings: the ship's box with a 3 m clearance, the walkways, the cart docks
  {
    const L = [];
    const rect = (x0, z0, x1, z1, w = 0.12) => L.push([x0, 0.002, z0, x1, 0.008, z0 + w], [x0, 0.002, z1 - w, x1, 0.008, z1], [x0, 0.002, z0, x0 + w, 0.008, z1], [x1 - w, 0.002, z0, x1, 0.008, z1]);
    rect(-10.5, -21 + 2, 10.5, 17.5);
    rect(-22.5, -11, -13.5, 3);
    for (const [, p] of layout.docks) rect(p[0] - 0.8, p[2] - 0.55, p[0] + 0.8, p[2] + 0.55, 0.06);
    many(L, M.line, false);
    for (const [k, p] of layout.docks) {
      const s = sign({bay: 'ТЕЛЕЖКА · ЛЮК', bench: 'ТЕЛЕЖКА · ВЕРСТАК', rack: 'ТЕЛЕЖКА · СТЕЛЛАЖ', lift: 'ТЕЛЕЖКА · ЛИФТ', scrap: 'ТЕЛЕЖКА · ЛОМ'}[k], 1.5, 0.3, p[0], 0.012, p[2] + 0.75, 0, {rx: -Math.PI / 2, bg: 'rgba(0,0,0,0)', fg: '#d8b23c'});
      s.renderOrder = 1;
    }
  }

  // ---------- lights: the tone of the tactile slice ----------
  // Dark by default, light in pools where people work, dust in the air that shows the beams (Roger
  // Deakins in Blade Runner 2049: a single light in the dark; the slice: 4–5 sources and a haze). The sky
  // light is dim; five spots fall on the bench, the service hatch, the ramp, the work order and the gate,
  // each with a cone of light in the dust. Alone the hall has a weak sun; as a guest the host's sky dims
  // while the body is inside (the roof).
  scene.add(new THREE.HemisphereLight(0x8fb0d0, 0x2a2420, host ? 0.12 : 0.32));
  if (!host) {
    const sun = new THREE.DirectionalLight(0xfff1e0, 0.45);
    sun.position.set(-12, 40, 18);
    sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {left: -32, right: 32, top: 26, bottom: -26, near: 5, far: 90});
    scene.add(sun, sun.target);
  }
  // a cone of light in the dust: a gradient alpha, added on top, never written to depth
  const beamTex = (() => {
    const c = globalThis.document.createElement('canvas'); c.width = 4; c.height = 128;
    const g = c.getContext('2d');
    if (g && g.createLinearGradient) { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); }
    return new THREE.CanvasTexture(c);
  })();
  const dust = [];
  const POOLS = [
    // [x, z, top, radius at the floor, colour, intensity, shadow]
    [-17, -8, 11, 3.2, 0xffd7a6, 260, true],     // the bench and the stand
    [-4.4, 1.0, 11, 2.6, 0xffd7a6, 200, false],  // the service hatch on the pod
    [0, -12.5, 11, 2.8, 0xcfe0ff, 150, false],   // the ramp into the hold
    [-24, -12, 9, 1.8, 0xffe2b8, 90, false],     // the work order
    [0, 16, 12.5, 4.5, 0xbfd4ff, 160, false],    // the gate, a cool fill from the city
  ];
  for (const [x, z, top, r, color, power, shadow] of POOLS) {
    const l = new THREE.SpotLight(color, power, top * 2.2, Math.atan2(r, top) * 1.25, 0.55, 1.6);
    l.position.set(x, top, z);
    l.target.position.set(x, 0, z);
    if (shadow) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; }
    scene.add(l, l.target);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.15, r, top - 0.2, 32, 1, true),
      new THREE.MeshBasicMaterial({color, alphaMap: beamTex, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false}));
    cone.position.set(x, top / 2, z);
    cone.renderOrder = 2;
    scene.add(cone);
    // dust in the beam: it drifts up and sideways, slowly
    const n = 160, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r * 0.8, y = Math.random() * (top - 1); pos.set([x + Math.cos(a) * d * (y / top + 0.2), y, z + Math.sin(a) * d * (y / top + 0.2)], i * 3); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({color, size: 0.025, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
    scene.add(pts);
    dust.push({pts, top});
  }
  function toneTick(dt) {
    for (const {pts, top} of dust) {
      const a = pts.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) + dt * 0.03 * (1 + (i % 5) * 0.4);
        if (y > top - 1) y = 0.2;
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(clock / 3000 + i) * dt * 0.01);
      }
      a.needsUpdate = true;
    }
  }
  // small lamps inside the ship and over the bench
  for (const [x, y, z] of [[0, 3.9, -6.5], [0, 3.9, -1.5], [0, 3.9, 5], [-17, 4.5, -7]]) {
    const l = new THREE.PointLight(0xffe6c8, 4, 7, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
  }

  // ---------- the ship «Стриж» СТ-20: a light ship for one or two, modelled on the class and size of ----------
  // Star Citizen's Drake Cutter (20 × 13 × 6 m, small, one pilot, a bunk with a shower, 4 SCU of cargo; see
  // docs/decisions/0032-the-players-ship.md). The look and the name are our own. Aft to nose: the ramp, the
  // hold, the living room with the bunk and the shower (port) and the systems alcove (starboard), the cockpit.
  // Main deck at 1.9 m, ceiling at 4.3 m (2.4 m clear), doors 1.0 × 2.1 m.
  const S = {x: 2.9, inner: 2.6, deck: 1.9, ceil: 4.3, top: 4.6, aft: -8.5, fwd: 7.4};
  // what is built of the ship from here on, and its devices below, is gathered into one group that can
  // leave the hall: «Первый день» flies it (ADR 0042)
  const shipFrom = scene.children.length, rampParts = [];
  let fixLever = null, plug = null, plugCable = null, ghost = null;
  {
    // the lower hull and the deck
    box(-S.x, 0.9, S.aft, S.x, S.deck, S.fwd, M.hullDark);
    box(-S.inner, S.deck - 0.02, S.aft, S.inner, S.deck, S.fwd, M.floor, {collide: false, walk: true});
    // side walls (outer skin and inner lining are one wall for walking)
    box(S.inner, S.deck, S.aft, S.x, S.top, 0.4, M.hull);
    box(S.inner, S.deck, 2.8, S.x, S.top, S.fwd, M.hull);
    box(-S.x, S.deck, S.aft, -S.inner, S.top, S.fwd, M.hull);
    // the open section of the port side: the lining stays, the skin is off
    box(S.inner, S.deck, 0.4, S.inner + 0.05, S.top, 2.8, M.lining);
    deco(S.x - 0.05, S.deck, 0.4, S.x, 2.25, 2.8, M.hull);
    deco(S.x - 0.05, 4.35, 0.4, S.x, S.top, 2.8, M.hull);
    {
      const ribs = [], stringers = [];
      for (let z = 0.4; z <= 2.8; z += 0.6) ribs.push([S.inner + 0.05, S.deck, z - 0.03, S.x - 0.02, S.top, z + 0.03]);
      for (const y of [2.45, 3.05, 3.65, 4.2]) stringers.push([S.inner + 0.14, y - 0.03, 0.4, S.inner + 0.2, y + 0.03, 2.8]);
      many(ribs, M.alu); many(stringers, M.steel);
      deco(S.inner + 0.08, 2.7, 0.4, S.inner + 0.13, 2.8, 2.8, M.cable);
      deco(S.inner + 0.08, 2.85, 0.4, S.inner + 0.13, 2.92, 2.8, M.cable);
      deco(S.inner + 0.22, 3.35, 0.4, S.inner + 0.28, 3.41, 2.8, M.pipe);
      deco(S.inner + 0.22, 3.48, 0.4, S.inner + 0.28, 3.54, 2.8, M.red);
    }
    // the roof with chamfered edges, and a dorsal fin up to 6 m
    box(-S.x + 0.4, S.top, S.aft, S.x - 0.4, S.top + 0.35, S.fwd, M.hull);
    deco(S.x - 0.45, S.top, S.aft, S.x, S.top + 0.2, S.fwd, M.hull);
    deco(-S.x, S.top, S.aft, -S.x + 0.45, S.top + 0.2, S.fwd, M.hull);
    deco(-S.inner, S.ceil, S.aft, S.inner, S.top, S.fwd, M.lining, {shadow: false});
    deco(-0.12, S.top + 0.35, S.aft + 0.4, 0.12, 6.0, S.aft + 3.4, M.hull);
    deco(-0.13, 5.4, S.aft + 0.4, 0.13, 6.0, S.aft + 1.6, M.accent);
    // the aft wall with the ramp opening of 3.6 × 2.2 m
    box(-S.x, S.deck, S.aft - 0.1, -1.8, S.top, S.aft, M.hull);
    box(1.8, S.deck, S.aft - 0.1, S.x, S.top, S.aft, M.hull);
    box(-1.8, 4.1, S.aft - 0.1, 1.8, S.top, S.aft, M.hull);
    // the ramp: 5.6 m down to the floor, about 19 degrees
    const rampEnd = S.aft - 5.6;
    const rm = deco(-1.8, -0.05, 0, 1.8, 0.05, 1, M.steel);
    rm.scale.set(3.6, 0.1, Math.hypot(5.6, S.deck));
    rm.position.set(0, S.deck / 2, (S.aft + rampEnd) / 2);
    rm.rotation.x = -Math.atan2(S.deck, 5.6);
    ramp(-1.8, 1.8, rampEnd, S.aft, 0, S.deck);
    rampParts.push(rm);
    for (let i = 0; i < 9; i++) {
      const z = rampEnd + 0.4 + i * 0.6, y = S.deck * (z - rampEnd) / 5.6;
      rampParts.push(deco(-1.7, y + 0.03, z, 1.7, y + 0.07, z + 0.06, M.line));
    }
    // inside: the hold (z −8.5…−4.2), the living room and the systems alcove (−4.2…3.0), the cockpit (3.0…7.4)
    const wallZ = (z, door = 1.0) => {
      box(-S.inner, S.deck, z - 0.05, -door / 2, S.ceil, z + 0.05, M.lining);
      box(door / 2, S.deck, z - 0.05, S.inner, S.ceil, z + 0.05, M.lining);
      box(-door / 2, S.deck + 2.1, z - 0.05, door / 2, S.ceil, z + 0.05, M.lining);
      deco(-door / 2 - 0.06, S.deck, z - 0.07, -door / 2, S.deck + 2.16, z + 0.07, M.accent);
      deco(door / 2, S.deck, z - 0.07, door / 2 + 0.06, S.deck + 2.16, z + 0.07, M.accent);
    };
    wallZ(-4.2, 1.2);
    wallZ(3.0, 1.0);
    sign('ТРЮМ · 4 SCU', 1.4, 0.3, 0, S.deck + 2.35, -4.26, Math.PI);
    sign('ЖИЛОЙ ОТСЕК · СИСТЕМЫ', 2.0, 0.3, 0, S.deck + 2.35, -4.14);
    sign('КАБИНА', 1.2, 0.3, 0, S.deck + 2.35, 2.94);
    // the hold: tie-down rails and four containers of 1 SCU (1.25 m cubes), two by two
    for (const x of [-2.2, 2.2]) deco(x - 0.05, S.deck, S.aft, x + 0.05, S.deck + 0.03, -4.2, M.line);
    for (const [x, z, h] of [[-1.55, -7.6, 1.25], [-1.55, -6.25, 1.25], [1.55, -7.6, 1.25], [1.55, -6.25, 0]]) {
      if (!h) continue;
      box(x - 0.62, S.deck, z - 0.62, x + 0.62, S.deck + h, z + 0.62, M.crate);
      walks.push({x0: x - 0.62, x1: x + 0.62, z0: z - 0.62, z1: z + 0.62, y: () => S.deck + h});
    }
    // the living room, port side: the bunk and the shower cabin; lockers by the door
    box(1.65, S.deck, -3.9, S.inner, S.deck + 0.55, -1.8, M.steel);
    deco(1.7, S.deck + 0.55, -3.85, S.inner - 0.05, S.deck + 0.7, -1.85, M.lining);
    deco(1.7, S.deck + 0.7, -3.85, S.inner - 0.05, S.deck + 0.8, -3.35, M.lining);
    box(1.4, S.deck, -1.6, S.inner, S.ceil, -1.55, M.lining);
    deco(1.4, S.deck, -1.6, 1.45, S.ceil, -0.3, M.glass);
    deco(1.7, S.ceil - 0.25, -1.1, 2.3, S.ceil - 0.2, -0.8, M.steel);
    for (let z = -3.9; z < -2.2; z += 0.6) box(-S.inner, S.deck, z, -S.inner + 0.55, S.deck + 2.0, z + 0.55, M.steel);
    // the alcove: the breaker panel on the starboard wall, a conduit going down to the pod
    deco(-S.inner + 0.02, S.deck, 0.3, -S.inner + 0.08, S.deck + 2.3, 0.4, M.cable);
    deco(-S.inner + 0.02, S.deck, 2.1, -S.inner + 0.08, S.deck + 2.3, 2.2, M.cable);
    // the cockpit: the pilot's seat, a jump seat behind it, the console, the windows
    box(-0.3, S.deck, 4.6, 0.3, S.deck + 0.5, 5.2, M.black);
    deco(-0.3, S.deck + 0.5, 4.55, 0.3, S.deck + 1.4, 4.65, M.black);
    box(-1.6, S.deck, 3.4, -1.1, S.deck + 0.45, 3.9, M.black);
    box(-2.3, S.deck, 6.4, 2.3, S.deck + 1.0, S.fwd, M.steel);
    deco(-2.3, S.deck + 1.0, 6.7, 2.3, S.deck + 1.05, S.fwd, M.black);
    deco(-2.4, S.deck + 1.2, S.fwd - 0.02, 2.4, S.ceil, S.fwd, M.glass);
    // the nose
    box(-2.4, 1.1, S.fwd, 2.4, S.deck + 1.2, 9.0, M.hull);
    box(-1.7, 1.3, 9.0, 1.7, 3.2, 10.2, M.hull);
    deco(-1.0, 1.6, 10.2, 1.0, 2.8, 10.8, M.hullDark);
    deco(-2.4, S.deck + 1.2, S.fwd, 2.4, S.deck + 1.6, 8.0, M.hull);
    // wings to a span of 13 m, two engines aft, gear
    for (const sx of [-1, 1]) {
      const a = sx > 0 ? [S.x, 6.5] : [-6.5, -S.x];
      deco(a[0], 2.2, -6.2, a[1], 2.45, 0.6, M.hull);
      deco(sx > 0 ? 5.9 : -6.5, 2.2, -6.4, sx > 0 ? 6.5 : -5.9, 3.0, -3.6, M.accent);
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 5.0, 20), M.hullDark);
      n.rotation.x = Math.PI / 2; n.position.set(sx * 3.9, 3.4, -7.5); n.castShadow = true;
      scene.add(n);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.3, 20), M.black);
      ex.rotation.x = Math.PI / 2; ex.position.set(sx * 3.9, 3.4, -10.05); scene.add(ex);
      deco(sx * 3.9 - 0.15, 2.45, -6.2, sx * 3.9 + 0.15, 2.5, -5.0, M.hull);
      box(sx * 2.2 - 0.12, 0, -5.12, sx * 2.2 + 0.12, 0.9, -4.88, M.steel);
      box(sx * 2.2 - 0.25, 0, -5.4, sx * 2.2 + 0.25, 0.55, -4.6, M.rubber);
    }
    box(-0.1, 0, 5.9, 0.1, 0.9, 6.1, M.steel);
    box(-0.2, 0, 5.7, 0.2, 0.45, 6.3, M.rubber);
    // the starboard pod: the power module bay behind the service hatch
    const PX = [-4.0, -S.x], PY = [0.7, 2.2], PZ = [-1.2, 3.2];
    box(PX[0], PY[0], PZ[0], PX[1], 0.9, PZ[1], M.hullDark);            // floor of the bay
    box(PX[0], 2.0, PZ[0], PX[1], PY[1], PZ[1], M.hull);                // top
    box(PX[0], 0.9, PZ[0], PX[1], 2.0, -0.05, M.hull);                  // aft of the opening
    box(PX[0], 0.9, 2.05, PX[1], 2.0, PZ[1], M.hull);                   // fwd of the opening
    deco(-3.2, 0.9, -0.05, PX[1], 2.0, 2.05, M.steel);                  // back wall of the bay
    deco(-3.98, 0.9, -0.08, -3.9, 2.0, -0.04, M.accent);
    deco(-3.98, 0.9, 2.04, -3.9, 2.0, 2.08, M.accent);
    sign('СИЛОВОЙ МОДУЛЬ · 600 В', 1.6, 0.22, -4.02, 2.08, 1.0, -Math.PI / 2, {bg: '#e0b43a', fg: '#1a1a1a', size: 0.66});
    // the name on the hull
    sign('СТРИЖ', 3.4, 0.8, S.x + 0.01, 3.3, -5.6, Math.PI / 2, {bg: 'rgba(0,0,0,0)', fg: '#2b3642', size: 0.8});
    sign('СТРИЖ', 3.4, 0.8, -S.x - 0.01, 3.3, -5.6, -Math.PI / 2, {bg: 'rgba(0,0,0,0)', fg: '#2b3642', size: 0.8});
    sign('СТ-20 · бортовой 20-04', 3.0, 0.3, -S.x - 0.01, 2.6, -5.6, -Math.PI / 2, {bg: 'rgba(0,0,0,0)', fg: '#2b3642'});
    // the magnetic tray on the pod for the bolts of the hatch and the clamps
    deco(-4.06, 1.0, 2.35, -4.0, 1.12, 2.95, M.black);
    // the empty openings: what to aim at when the panel or the module is out
    deco(-4.02, 0.92, 0.02, -3.98, 1.98, 1.98, M.hit, {t: {type: 'hole', asm: 0, slot: 0, name: 'Проём сервисного люка', note: 'Сюда встаёт панель люка'}});
    deco(-3.95, 0.9, 0.5, -3.15, 0.95, 1.5, M.hit, {t: {type: 'hole', asm: 0, slot: 1, name: 'Гнездо силового модуля', note: 'Модуль ставят с тележки, у отметки «люк»'}});
    // the bed of the bay (ADR 0043): the fixator lever by its foot, the power connector on its cable, the
    // ghost of a seated module; orange only on what the hand takes
    fixLever = new THREE.Group();
    fixLever.position.set(-3.97, 0.98, 1.62);
    scene.add(fixLever);
    deco(-0.02, 0, -0.02, 0.02, 0.34, 0.02, M.steel, {parent: fixLever});
    deco(-0.03, 0.3, -0.05, 0.03, 0.36, 0.05, M.accent, {parent: fixLever, t: {type: 'fixator', name: 'Фиксатор ложа'}});
    plug = deco(-0.05, -0.06, -0.06, 0.05, 0.06, 0.06, M.accent, {t: {type: 'connector', name: 'Разъём отсека'}});
    plugCable = deco(-0.012, -0.5, -0.012, 0.012, 0, 0.012, M.cable);
    ghost = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({color: 0x9fd8ff, transparent: true, opacity: 0.22, depthWrite: false}));
    ghost.scale.set(0.6, 0.4, 0.9);
    ghost.position.set(-3.55, 1.1, 1.0);
    ghost.add(new THREE.LineSegments(new THREE.EdgesGeometry(unit), new THREE.LineBasicMaterial({color: 0x9fd8ff, transparent: true, opacity: 0.8})));
    ghost.visible = false;
    scene.add(ghost);
    // the seat as a target: sit down and fly, once the check has cleared the ship (as a guest of the day)
    deco(-0.3, S.deck + 0.5, 4.6, 0.3, S.deck + 0.56, 5.2, M.hit, {t: {type: 'seat', name: 'Кресло пилота', note: 'Сесть и взлететь, когда проверка пройдена'}});
  }
  const shipKids = scene.children.slice(shipFrom);
  // the work platform along the port side: 3 m up, stairs to the nose
  {
    const PL = {x0: 2.95, x1: 5.0, z0: -0.4, z1: 6.8, y: 3.0};
    box(PL.x0, PL.y - 0.1, PL.z0, PL.x1, PL.y, PL.z1, M.steel, {collide: false, walk: true});
    for (const [x, z] of [[3.1, 2.2], [4.85, 2.2], [3.1, 9.8], [4.85, 9.8], [4.85, 6]]) box(x - 0.06, 0, z - 0.06, x + 0.06, PL.y - 0.1, z + 0.06, M.yellow);
    box(PL.x1 - 0.05, PL.y, PL.z0, PL.x1, PL.y + 1.1, PL.z1, M.yellow);
    box(PL.x0, PL.y, PL.z0 - 0.05, PL.x1, PL.y + 1.1, PL.z0, M.yellow);
    deco(PL.x1 - 0.05, PL.y + 0.5, PL.z0, PL.x1, PL.y + 0.55, PL.z1, M.yellow);
    // the stairs: 3 m over 4.2 m
    const sz0 = PL.z1, sz1 = PL.z1 + 4.2;
    for (let i = 0; i < 15; i++) {
      const y = PL.y - (i + 1) * PL.y / 15, z = sz0 + i * 4.2 / 15;
      deco(3.4, y - 0.04, z, 4.9, y, z + 4.2 / 15, M.steel);
    }
    ramp(3.4, 4.9, sz0, sz1, PL.y, 0);
    box(4.9, 0, sz0, 4.95, PL.y + 1.0, sz1, M.yellow);
    box(3.35, 0, sz0, 3.4, PL.y + 1.0, sz1, M.yellow);
    // three skin panels taken off, standing against the rail
    for (let i = 0; i < 3; i++) {
      const p = deco(0, 0, 0, 1, 1, 1, M.hull);
      p.scale.set(0.03, 1.9, 1.95); p.position.set(PL.x1 - 0.25 - i * 0.05, PL.y + 0.95, 4.6 + i * 0.25); p.rotation.z = 0.12;
    }
    sign('ОБШИВКА СНЯТА · КАРКАС', 2.2, 0.28, PL.x1 - 0.02, PL.y + 1.3, 1.6, -Math.PI / 2, {size: 0.55});
  }

  // ---------- the workshop corner: board, bench, stand, shelf, rack, bin ----------
  const P3 = p => new THREE.Vector3(p[0], p[1], p[2]);
  {
    // the bench: 3 × 0.9 m, top at 0.95 m
    box(-18.5, 0, -8.45, -15.5, 0.92, -7.55, M.steel);
    box(-18.5, 0.92, -8.45, -15.5, 0.95, -7.55, M.wood, {collide: false, walk: true, t: {type: 'place', place: {at: 'bench'}, name: 'Верстак', note: 'Сюда кладут модуль и детали'}});
    deco(-18.55, 0.95, -8.5, -15.45, 1.9, -8.45, M.foam);
    sign('ВЕРСТАК · СТЕНД ПРОВЕРКИ', 2.4, 0.26, -17, 1.75, -8.44, 0, {size: 0.56});
    // the magnetic tray: a cell for each place in the module
    deco(-16.2, 0.95, -8.38, -15.6, 0.97, -7.98, M.black);
    // the stand for the exploded view at the west end of the bench: four tiers,
    // one for each layer, the outer layer at the top
    box(-19.5, 0, -8.9, -18.9, 0.45, -6.9, M.steel);
    for (let d = 1; d <= 4; d++) {
      const y = 2.05 - d * 0.36;
      box(-19.5, y - 0.03, -8.9, -18.9, y, -6.9, M.alu, {collide: false, t: {type: 'place', place: {at: 'stand'}, name: `Стенд разборки, слой ${d}`, note: 'Снятые детали лежат по слоям, в том порядке, в каком их сняли'}});
      sign(`СЛОЙ ${d}`, 0.4, 0.1, -18.88, y - 0.07, -8.7, Math.PI / 2, {size: 0.7});
    }
    for (const z of [-8.9, -6.95]) box(-19.5, 0.45, z, -19.44, 2.0, z + 0.05, M.steel, {collide: false});
    // the shadow board of tools
    box(-21.7, 0.6, -9.3, -21.6, 2.2, -6.7, M.foam, {t: {type: 'board', name: 'Щит инструмента', note: 'У каждого инструмента свой контур: видно, чего не хватает'}});
    sign('ЩИТ ИНСТРУМЕНТА', 1.8, 0.2, -21.59, 2.32, -8.0, Math.PI / 2, {size: 0.62});
    // the spare parts shelf
    for (const y of [0.4, 0.9, 1.4]) box(-20.5, y - 0.03, -5.0, -19.8, y, -3.4, M.steel, {collide: false, t: {type: 'place', place: {at: 'shelf'}, name: 'Полка запчастей', note: 'Запасные детали и снятые панели'}});
    box(-20.55, 0, -5.05, -20.45, 1.8, -3.35, M.steel);
    sign('ЗАПЧАСТИ', 1.2, 0.18, -19.78, 1.6, -4.2, Math.PI / 2);
    // the module rack
    box(-20.0, 0, -0.2, -18.8, 0.86, 1.4, M.steel);
    box(-20.0, 0.86, -0.2, -18.8, 0.9, 1.4, M.rubber, {collide: false, t: {type: 'place', place: {at: 'rack'}, name: 'Стеллаж модулей', note: 'Исправные сменные модули'}});
    sign('МОДУЛИ', 1.0, 0.2, -18.78, 0.55, 0.6, Math.PI / 2);
    // the scrap bin
    const b = site.bin;
    box(b[0] - 0.3, 0, b[2] - 0.3, b[0] + 0.3, 0.6, b[2] - 0.27, M.red);
    box(b[0] - 0.3, 0, b[2] + 0.27, b[0] + 0.3, 0.6, b[2] + 0.3, M.red);
    box(b[0] - 0.3, 0, b[2] - 0.3, b[0] - 0.27, 0.6, b[2] + 0.3, M.red);
    box(b[0] + 0.27, 0, b[2] - 0.3, b[0] + 0.3, 0.6, b[2] + 0.3, M.red);
    deco(b[0] - 0.27, 0.05, b[2] - 0.27, b[0] + 0.27, 0.56, b[2] + 0.27, M.hit, {t: {type: 'place', place: {at: 'bin'}, name: 'Ящик лома', note: 'Негодные детали: их сдают на переработку'}});
  }

  // ---------- the freight lift from the supplier and the shelf of big scrap, by the west wall (ADR 0043) ----------
  let liftDeck = null;
  {
    const L = site.lift, Sc = site.scrap;
    liftDeck = box(L[0] - 1.0, 0, L[2] - 1.0, L[0] + 1.0, 0.12, L[2] + 1.0, M.steel, {collide: false, walk: true});
    for (const z of [L[2] - 1.1, L[2] + 1.1]) box(L[0] - 1.05, 0, z - 0.06, L[0] - 0.93, 3.6, z + 0.06, M.yellow);
    deco(L[0] - 1.05, 3.6, L[2] - 1.16, L[0] - 0.93, 3.75, L[2] + 1.16, M.yellow);
    deco(L[0] - 1.0, 0.121, L[2] - 1.0, L[0] + 1.0, 0.13, L[2] - 0.92, M.line);
    deco(L[0] - 1.0, 0.121, L[2] + 0.92, L[0] + 1.0, 0.13, L[2] + 1.0, M.line);
    sign('ГРУЗОВОЙ ЛИФТ · ОТ ПОСТАВЩИКА', 2.2, 0.3, L[0] - 1.1, 3.0, L[2], Math.PI / 2, {size: 0.55});
    box(Sc[0] - 1.0, 0, Sc[2] - 0.6, Sc[0] + 1.0, 0.8, Sc[2] + 0.6, M.hullDark);
    deco(Sc[0] - 1.0, 0.8, Sc[2] - 0.6, Sc[0] + 1.0, 0.84, Sc[2] + 0.6, M.steel);
    sign('КРУПНЫЙ ЛОМ · Б/У, БЕРИТЕ', 2.0, 0.3, Sc[0] - 1.1, 1.6, Sc[2], Math.PI / 2, {size: 0.55});
  }

  // ---------- devices with screens: bench terminal, breaker panel, cockpit, the work order ----------
  const fontUI = s => `${s}px "IBM Plex Sans", sans-serif`;
  const screen = (w, h, x, y, z, ry, px = 360) => {
    const m = textPlane(w, h, () => {}, px);
    m.position.set(x, y, z); m.rotation.y = ry;
    scene.add(m);
    return m;
  };
  function lines(g, W, Hh, title, rows, o = {}) {
    g.fillStyle = o.bg || '#0f1620'; g.fillRect(0, 0, W, Hh);
    g.fillStyle = o.head || '#6DB3C0'; g.font = `600 ${Math.round(Hh * 0.075)}px "IBM Plex Sans Condensed", sans-serif`;
    g.textBaseline = 'top'; g.fillText(title, W * 0.04, Hh * 0.04);
    let y = Hh * 0.16;
    const fs = Math.round(Hh * (o.fs || 0.058));
    g.font = fontUI(fs);
    for (const r of rows) {
      const [text, color] = Array.isArray(r) ? r : [r, '#F3F1EC'];
      g.fillStyle = color;
      for (const part of wrap(g, text, W * 0.92)) { g.fillText(part, W * 0.04, y); y += fs * 1.28; }
      if (y > Hh * 0.96) break;
    }
  }
  function wrap(g, text, w) {
    const out = []; let line = '';
    for (const word of String(text).split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t;
    }
    if (line) out.push(line);
    return out;
  }
  const benchScreen = screen(0.9, 0.6, -15.95, 1.38, -8.43, 0);
  // the order of a new module from the supplier: it comes up the freight lift (ADR 0043)
  box(-16.62, 1.05, -8.43, -16.46, 1.2, -8.38, M.blue, {collide: false, t: {type: 'order', name: 'Кнопка «Заказ модуля»'}});
  sign('ЗАКАЗ', 0.22, 0.07, -16.54, 1.25, -8.37, 0, {size: 0.7});
  // the mechanic for 450 кр: he does the same swap with his own hands (ADR 0046)
  box(-16.95, 1.05, -8.43, -16.79, 1.2, -8.38, M.yellow, {collide: false, t: {type: 'hire', name: 'Кнопка «Вызвать механика»'}});
  sign('МЕХАНИК', 0.26, 0.07, -16.87, 1.25, -8.37, 0, {size: 0.62});
  box(-15.5, 1.05, -8.43, -15.35, 1.2, -8.38, M.accent, {collide: false, t: {type: 'benchtest', name: 'Кнопка «Тест» стенда верстака', note: 'Проверяет модуль на верстаке под нагрузкой'}});
  sign('ТЕСТ', 0.2, 0.07, -15.425, 1.25, -8.37, 0, {size: 0.7});
  // the breaker panel in the ship's alcove
  // The panel hangs on the starboard wall; the core's point is where the hand works it.
  const devFrom = scene.children.length;
  const BR = [-S.inner + 0.06, site.breaker[1], site.breaker[2]];
  deco(BR[0] - 0.06, BR[1] - 0.55, BR[2] - 0.45, BR[0], BR[1] + 0.45, BR[2] + 0.45, M.steel);
  const breakerScreen = screen(0.5, 0.34, BR[0] + 0.01, BR[1] + 0.2, BR[2] - 0.12, Math.PI / 2, 300);
  const breakerKnob = box(BR[0], BR[1] - 0.32, BR[2] - 0.08, BR[0] + 0.08, BR[1] - 0.1, BR[2] + 0.12, M.red, {collide: false, t: {type: 'breaker', name: 'Рубильник шины 600 В', note: 'Отключает силовой модуль от шины корабля'}});
  // the cover over the lever, hinged at the top: the breaker is thrown in two movements (ADR 0043)
  const guardPivot = new THREE.Group();
  guardPivot.position.set(BR[0] + 0.1, BR[1] - 0.06, BR[2] + 0.02);
  scene.add(guardPivot);
  const guard = deco(-0.012, -0.3, -0.13, 0.012, 0, 0.13, M.glass, {parent: guardPivot, t: {type: 'guard', name: 'Крышка рубильника'}});
  deco(-0.016, -0.3, -0.13, 0.016, -0.27, 0.13, M.yellow, {parent: guardPivot});
  const breakerLamp = deco(BR[0], BR[1] - 0.06, BR[2] + 0.26, BR[0] + 0.03, BR[1], BR[2] + 0.32, M.ledGreen);
  box(BR[0], BR[1] - 0.3, BR[2] + 0.22, BR[0] + 0.06, BR[1] - 0.18, BR[2] + 0.36, M.blue, {collide: false, t: {type: 'check', name: 'Кнопка «Проверка»', note: 'Проверка готовности корабля'}});
  sign('ШИНА 600 В', 0.4, 0.07, BR[0] + 0.01, BR[1] - 0.42, BR[2] + 0.02, Math.PI / 2, {size: 0.7});
  // the cockpit screen
  const CK = site.cockpit;
  // low on the console, under the pilot's line of sight through the windscreen (the day flies «Стриж»)
  const cockpitScreen = screen(0.9, 0.5, CK[0], S.deck + 1.3, CK[2] + 0.05, Math.PI, 360);
  cockpitScreen.rotation.x = -0.4;
  // the bay camera (ADR 0044): high in the bay over the bed, looking at its mouth, a narrow 42° so the bed is
  // large; 384 × 240 at 20 frames a second, on a tile of the cockpit screen and a small screen by the hatch
  const bayCam = new THREE.PerspectiveCamera(42, 384 / 240, 0.05, 3.0);
  bayCam.position.set(-2.98, 1.92, 1.0);
  bayCam.lookAt(-4.0, 1.02, 1.0);
  scene.add(bayCam);
  const bayRT = new THREE.WebGLRenderTarget(384, 240);
  const tileMat = new THREE.MeshBasicMaterial({map: bayRT.texture, color: 0xd8ecff});
  const cockpitTile = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2125), tileMat);
  cockpitTile.position.set(0.24, -0.06, 0.004);
  cockpitScreen.add(cockpitTile);
  const hatchTile = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.225), tileMat);
  hatchTile.position.set(-4.035, 2.35, 2.5);
  hatchTile.rotation.y = -Math.PI / 2;
  scene.add(hatchTile);
  sign('КАМЕРА ОТСЕКА', 0.36, 0.05, -4.035, 2.5, 2.5, -Math.PI / 2, {size: 0.7});
  box(0.7, 2.95, CK[2] + 0.05, 0.86, 3.03, CK[2] + 0.2, M.blue, {collide: false, t: {type: 'check', name: 'Кнопка «Проверка»', note: 'Проверка готовности корабля к вылету'}});
  const shipGroup = new THREE.Group();
  shipGroup.name = '«Стриж»';
  scene.add(shipGroup);
  for (const m of [...shipKids, ...scene.children.slice(devFrom)]) if (m !== shipGroup) shipGroup.add(m);
  // while it is away the parts in it go with it: the hall hides what sits in the ship
  let shipAway = false;
  // the work order on a stand by the personnel door
  {
    box(-24.05, 0, -12.05, -23.95, 1.9, -11.95, M.steel);
    const card = textPlane(0.9, 1.2, (g, W, Hh) => lines(g, W, Hh, 'НАРЯД 12-0417 · «Стриж» СТ-20', [
      ['Неисправность: нет выхода силового модуля, борт не проходит проверку.', '#F08A4B'],
      'Новый модуль: заказ на терминале верстака, придёт грузовым лифтом. Или б/у с полки крупного лома.',
      'Обычный порт: панель люка на защёлках, снимается рукой; питание отсека отключится само.',
      'Модуль 43 кг катят по роликам с тележки на защёлке у люка; последние 15 см его доводят магниты, он сам встаёт и подключается.',
      ['По желанию: вскрыть снятый модуль на верстаке, найти негодную деталь тестером, заменить из запчастей и проверить на стенде.', '#B7C2CA'],
      ['Ангар Т-3. Смена идёт, пока вы работаете.', '#B7C2CA']
    ], {fs: 0.045, bg: '#18202b'}), 360);
    card.position.set(-23.9, 1.3, -12); card.rotation.y = Math.PI / 2; scene.add(card);
    card.userData.t = {type: 'info', name: 'Наряд 12-0417', note: 'Задание на смену'};
    pickables.push(card);
  }

  // ---------- the crane: 5 t, runways at 12 m, a pendant you hold ----------
  const crane = {z: -6, x: -8, hook: 6.0};
  const craneG = {bridge: new THREE.Group(), trolley: new THREE.Group(), hook: new THREE.Group()};
  {
    for (const x of [X0 + 0.6, X1 - 0.6]) deco(x - 0.25, 12.0, Z0, x + 0.25, 12.5, Z1, M.yellow, {shadow: false});
    const g = craneG.bridge;
    for (const dz of [-0.45, 0.45]) {
      const m = new THREE.Mesh(unit, M.yellow); m.scale.set(HW - 1, 0.9, 0.3); m.position.set(0, 12.9, dz); g.add(m);
    }
    for (const x of [X0 + 0.8, X1 - 0.8]) { const m = new THREE.Mesh(unit, M.yellow); m.scale.set(1.2, 0.5, 2.4); m.position.set(x, 12.6, 0); g.add(m); }
    const t = new THREE.Mesh(unit, M.accent); t.scale.set(1.6, 0.8, 1.4); t.position.set(0, 13.8, 0); craneG.trolley.add(t);
    const cable = new THREE.Mesh(unit, M.black); cable.scale.set(0.04, 1, 0.04); cable.name = 'cable'; craneG.trolley.add(cable);
    const hb = new THREE.Mesh(unit, M.yellow); hb.scale.set(0.35, 0.5, 0.25); craneG.hook.add(hb);
    const hk = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16, Math.PI * 1.5), M.steel); hk.position.y = -0.38; craneG.hook.add(hk);
    // the pendant on a festoon cable from the bridge, 1.3 m above the floor
    const pend = new THREE.Group(); pend.name = 'pendant';
    const body = new THREE.Mesh(unit, M.yellow); body.scale.set(0.1, 0.34, 0.08); pend.add(body);
    const lead = new THREE.Mesh(unit, M.black); lead.scale.set(0.015, 11.3, 0.015); lead.position.y = 5.8; pend.add(lead);
    const BTN = [['z', 1, 'Мост вперёд'], ['z', -1, 'Мост назад'], ['x', 1, 'Тележка крана вправо'], ['x', -1, 'Тележка крана влево'], ['h', 1, 'Вира (крюк вверх)'], ['h', -1, 'Майна (крюк вниз)']];
    BTN.forEach(([axis, dir, name], i) => {
      const b = new THREE.Mesh(unit, i < 2 ? M.blue : i < 4 ? M.black : M.accent);
      b.scale.set(0.05, 0.035, 0.03); b.position.set(0, 0.12 - i * 0.048, 0.045);
      b.userData.t = {type: 'pendant', axis, dir, name: `Пульт крана: ${name}`, note: 'Держите, чтобы двигать. Кран 5 т, медленный, как настоящий'};
      pickables.push(b); pend.add(b);
    });
    pend.position.set(-18, 1.3, 0);
    g.add(pend);
    scene.add(g, craneG.trolley, craneG.hook);
  }
  function placeCrane() {
    craneG.bridge.position.set(0, 0, crane.z);
    craneG.trolley.position.set(crane.x, 0, crane.z);
    const c = craneG.trolley.getObjectByName('cable');
    const top = 13.4, len = Math.max(0.1, top - crane.hook - 0.25);
    c.scale.y = len; c.position.y = top - len / 2;
    craneG.hook.position.set(crane.x, crane.hook, crane.z);
  }
  placeCrane();

  // ---------- the cart: 1.4 × 0.8 m, table at 1.0 m, you push it by the handle ----------
  const cart = {x: V.cart[0], z: V.cart[1], yaw: 0, pushing: false, lastX: V.cart[0], lastZ: V.cart[1]};
  const cartG = new THREE.Group();
  {
    const add = (sx, sy, sz, x, y, z, mat, t) => { const m = new THREE.Mesh(unit, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; if (t) { m.userData.t = t; pickables.push(m); } cartG.add(m); return m; };
    add(1.4, 0.06, 0.8, 0, 0.97, 0, M.steel, {type: 'cart', name: 'Тележка с подъёмным столом', note: 'До 300 кг. Возьмитесь за ручку, чтобы катить'});
    add(1.3, 0.04, 0.7, 0, 0.3, 0, M.steel);
    for (const [x, z] of [[-0.6, -0.32], [0.6, -0.32], [-0.6, 0.32], [0.6, 0.32]]) { add(0.05, 0.75, 0.05, x, 0.6, z, M.steel); add(0.1, 0.12, 0.05, x, 0.07, z, M.rubber); }
    add(0.04, 0.04, 0.7, -0.78, 1.25, 0, M.accent, {type: 'cart', name: 'Ручка тележки', note: 'Взяться: E. Отпустить: E'});
    add(0.04, 0.3, 0.04, -0.74, 1.1, -0.32, M.steel); add(0.04, 0.3, 0.04, -0.74, 1.1, 0.32, M.steel);
    scene.add(cartG);
  }
  const dockYaw = {bay: 0, bench: Math.PI / 2, rack: Math.PI, lift: 0, scrap: 0};
  const DOCK_NAME = {bay: 'люк корабля', bench: 'верстак', rack: 'стеллаж модулей', lift: 'грузовой лифт', scrap: 'полка лома'};
  const cartAtDock = () => V.dock;
  {
    const d = cartAtDock();
    if (d) cart.yaw = dockYaw[d];
  }

  // ---------- parts: one mesh group per part, placed where the core says ----------
  // Module frame: origin at the bottom centre, x along 0.9 m, z across 0.6 m, y up.
  const MOD = {w: 0.9, d: 0.6, h: 0.4};
  const SLOT_BOX = {   // [x, y, z] centre, [sx, sy, sz], material
    cover: [[0, 0.41, 0], [0.9, 0.02, 0.6], 'alu'],
    driver: [[-0.13, 0.19, -0.065], [0.5, 0.012, 0.17], 'pcb'],
    busbar: [[-0.08, 0.15, -0.2], [0.62, 0.02, 0.06], 'copper'],
    stage_a: [[-0.26, 0.105, -0.12], [0.15, 0.05, 0.2], 'black'],
    stage_b: [[-0.08, 0.105, -0.12], [0.15, 0.05, 0.2], 'black'],
    stage_c: [[0.10, 0.105, -0.12], [0.15, 0.05, 0.2], 'black'],
    caps: [[0.31, 0.17, 0.02], [0.2, 0.18, 0.4], 'blue'],
    sensor: [[-0.33, 0.11, 0.16], [0.1, 0.06, 0.08], 'black'],
    plate: [[0, 0.06, 0], [0.84, 0.04, 0.54], 'alu']
  };
  const FASTEN = {   // fastener positions on top of each slot, module frame
    cover: [[-0.42, 0.42, -0.27], [0, 0.42, -0.27], [0.42, 0.42, -0.27], [0.42, 0.42, 0], [0.42, 0.42, 0.27], [0, 0.42, 0.27], [-0.42, 0.42, 0.27], [-0.42, 0.42, 0]],
    driver: [],
    busbar: [[-0.34, 0.16, -0.2], [-0.14, 0.16, -0.2], [0.06, 0.16, -0.2], [0.2, 0.16, -0.2]],
    stage_a: [[-0.26, 0.13, -0.2], [-0.26, 0.13, -0.04]],
    stage_b: [[-0.08, 0.13, -0.2], [-0.08, 0.13, -0.04]],
    stage_c: [[0.10, 0.13, -0.2], [0.10, 0.13, -0.04]],
    caps: [[0.31, 0.09, -0.2], [0.31, 0.09, 0.24]],
    sensor: [[-0.33, 0.14, 0.16]],
    plate: [[-0.4, 0.08, -0.25], [0.4, 0.08, -0.25], [0.4, 0.08, 0.25], [-0.4, 0.08, 0.25]]
  };
  // Ship frame = hall frame. The hatch faces −x on the starboard pod.
  const SHIP_POSE = {
    hatch: {pos: [-4.03, 1.45, 1.0], yaw: 0},
    bay: {pos: [-3.55, 0.9, 1.0], yaw: Math.PI / 2}
  };
  const SHIP_FASTEN = {
    hatch: [[-4.06, 0.98, 0.1], [-4.06, 0.98, 1.0], [-4.06, 0.98, 1.9], [-4.06, 1.92, 0.1], [-4.06, 1.92, 1.0], [-4.06, 1.92, 1.9]],
    bay: [[-3.9, 0.95, 0.62], [-3.9, 0.95, 0.87], [-3.9, 0.95, 1.13], [-3.9, 0.95, 1.38]]  // clamps on the front flange
  };
  const HEAD = {socket8: 0.0075, socket10: 0.009, socket13: 0.0115, torx_t20: 0.0075};  // drawn 1.5 × real

  const partObj = new Map();     // id → Object3D
  const asmKey = kind => kind === 'ship' ? 'ship' : kind === 'power_module' ? 'power_module' : null;
  const slotKey = (kind, slot) => SLOTS[asmKey(kind)][slot].key;
  const nameplate = text => {
    const n = textPlane(0.24, 0.06, (g, W, Hh) => { g.fillStyle = '#d9dde0'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#1a1a1a'; g.font = `600 ${Math.round(Hh * 0.5)}px "IBM Plex Mono", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, Hh / 2); }, 64);
    return n;
  };
  const partT = new Map();     // id → the aim target of the part
  function buildPart(p) {
    const g = new THREE.Group();
    const t = {type: 'part', id: p.id};
    partT.set(p.id, t);
    const add = (sx, sy, sz, x, y, z, mat) => {
      const m = new THREE.Mesh(unit, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z);
      m.castShadow = true; m.receiveShadow = true; m.userData.t = t; pickables.push(m); g.add(m); return m;
    };
    switch (p.kind) {
      case 'power_module': {
        add(MOD.w, 0.04, MOD.d, 0, 0.02, 0, M.steel);
        // an open chassis: a low tray and four corner posts that carry the cover,
        // so with the cover off every layer is in view from where you stand
        add(MOD.w, 0.12, 0.02, 0, 0.1, -MOD.d / 2 + 0.01, M.steel);
        add(MOD.w, 0.12, 0.02, 0, 0.1, MOD.d / 2 - 0.01, M.steel);
        add(0.02, 0.12, MOD.d - 0.04, -MOD.w / 2 + 0.01, 0.1, 0, M.steel);
        add(0.02, 0.12, MOD.d - 0.04, MOD.w / 2 - 0.01, 0.1, 0, M.steel);
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(0.04, MOD.h - 0.04, 0.04, x * (MOD.w / 2 - 0.02), 0.22, z * (MOD.d / 2 - 0.02), M.steel);
        for (const sx of [-1, 1]) { add(0.03, 0.03, 0.22, sx * 0.47, 0.14, 0, M.black); add(0.03, 0.06, 0.03, sx * 0.47, 0.14, -0.1, M.black); add(0.03, 0.06, 0.03, sx * 0.47, 0.14, 0.1, M.black); }
        const plate = nameplate(p.name.replace('Силовой модуль ', ''));
        plate.position.set(0.2, 0.1, MOD.d / 2 + 0.002); g.add(plate);
        const warn = nameplate('600 В ⚡'); warn.position.set(-0.2, 0.1, MOD.d / 2 + 0.002); g.add(warn);
        const led = new THREE.Mesh(unit, M.ledOff); led.scale.set(0.02, 0.02, 0.01); led.position.set(0, 0.1, MOD.d / 2 + 0.005); g.add(led);
        g.userData.led = led;
        break;
      }
      case 'hatch_panel': {
        add(0.04, 1.1, 2.0, 0, 0, 0, M.hull);
        add(0.05, 0.06, 0.3, -0.03, 0.3, 0, M.black);
        add(0.05, 0.06, 0.3, -0.03, -0.3, 0, M.black);
        break;
      }
      case 'ship': return null;
      default: {
        const key = MODULE_KEY[p.kind];
        const [, s, mat] = SLOT_BOX[key];
        add(s[0], s[1], s[2], 0, 0, 0, M[mat]);
        if (p.kind === 'cover') { add(0.3, 0.004, 0.1, 0.2, 0.012, 0.1, M.yellow); }
        if (p.kind === 'cap_bank') for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), M.alu); c.position.set(-0.05 + (i % 2) * 0.1, 0.1, -0.13 + Math.floor(i / 2) * 0.13); c.userData.t = t; pickables.push(c); g.add(c); }
        if (p.kind === 'power_stage') { add(0.15, 0.006, 0.02, 0, 0.028, -0.08, M.copper); add(0.15, 0.006, 0.02, 0, 0.028, 0.08, M.copper); }
        if (p.kind === 'gate_driver') for (let i = 0; i < 5; i++) add(0.04, 0.01, 0.03, -0.18 + i * 0.09, 0.01, 0.03, M.black);
        if (p.kind === 'busbar') add(0.06, 0.02, 0.06, 0.28, 0.0, 0.0, M.copper);
        if (p.kind === 'cold_plate') { for (let i = 0; i < 6; i++) add(0.8, 0.02, 0.012, 0, -0.025, -0.2 + i * 0.08, M.alu); add(0.04, 0.03, 0.04, 0.44, 0, 0.2, M.blue); add(0.04, 0.03, 0.04, 0.44, 0, -0.2, M.red); }
        // the burnt stage carries a scorch you can see once it is in the open; the tester confirms
        if (p.kind === 'power_stage' && p.name.includes('ключ B') && p.name.includes('№17')) add(0.08, 0.004, 0.06, 0.02, 0.026, 0.02, M.scorch);
      }
    }
    g.userData.t = t;
    scene.add(g);
    return g;
  }
  const MODULE_KEY = {cover: 'cover', gate_driver: 'driver', busbar: 'busbar', power_stage: 'stage_b', cap_bank: 'caps', current_sensor: 'sensor', cold_plate: 'plate'};
  V.parts.forEach(p => { const o = buildPart(p); if (o) partObj.set(p.id, o); });

  // fasteners: a head and an invisible bigger sphere to aim at
  const fastObj = new Map();   // "asm:slot:n" → {mesh, hit, target, tool}
  const headGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
  const hitGeo = new THREE.SphereGeometry(0.03, 6, 4);
  for (const p of V.parts) {
    const key = asmKey(p.kind);
    if (!key) continue;
    SLOTS[key].forEach((spec, si) => {
      for (let n = 0; n < spec.fasteners; n++) {
        const tool = spec.fastener;
        const mesh = new THREE.Mesh(headGeo, tool === 'torx_t20' ? M.black : M.steel);
        const r = HEAD[tool];
        mesh.scale.set(r, r * 0.8, r);
        mesh.castShadow = false;
        const hit = new THREE.Mesh(hitGeo, M.hit);
        hit.userData.t = {type: 'fastener', asm: p.id, slot: si, n, tool, name: `${spec.name}: крепёж ${n + 1} из ${spec.fasteners}`};
        pickables.push(hit);
        scene.add(mesh, hit);
        fastObj.set(`${p.id}:${si}:${n}`, {mesh, hit, asm: p.id, slot: si, n, spin: 0, lift: 0});
      }
    });
  }

  // ---------- the tools: on the board, on the belt, in the hand ----------
  const TOOL_NAME = {socket8: 'Ключ 8', socket10: 'Ключ 10', socket13: 'Ключ 13', torx_t20: 'Отвёртка T20', tester: 'Тестер', probe: 'Разрядный щуп'};
  const TOOL_SPEED = {socket8: 0.55, socket10: 0.7, socket13: 0.95, torx_t20: 0.45};
  function buildTool(tool) {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
    if (tool.startsWith('socket')) {
      const s = {socket8: 0.8, socket10: 0.9, socket13: 1.0}[tool];
      add(new THREE.BoxGeometry(0.022, 0.016, 0.2 * s), M.red, 0, 0, 0.09 * s);
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), M.steel, 0, 0, 0);
      add(new THREE.CylinderGeometry(0.011 * s + 0.004, 0.011 * s + 0.004, 0.045, 12), M.alu, 0, -0.03, 0);
    } else if (tool === 'torx_t20') {
      add(new THREE.CylinderGeometry(0.014, 0.016, 0.1, 10), M.yellow, 0, 0, 0.05, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.003, 0.003, 0.1, 6), M.steel, 0, 0, -0.05, Math.PI / 2);
    } else if (tool === 'tester') {
      add(new THREE.BoxGeometry(0.075, 0.03, 0.14), M.yellow, 0, 0, 0);
      add(new THREE.BoxGeometry(0.05, 0.005, 0.04), new THREE.MeshBasicMaterial({color: 0x8fd0a0}), 0, 0.017, -0.02);
      add(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 6), M.red, 0.02, 0, -0.12, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 6), M.black, -0.02, 0, -0.12, Math.PI / 2);
    } else {
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), M.red, 0, 0, 0.02, Math.PI / 2);
      add(new THREE.BoxGeometry(0.03, 0.03, 0.06), M.black, 0, 0, 0.16);
      add(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 6), M.steel, 0, 0, -0.18, Math.PI / 2);
    }
    return g;
  }
  const toolObj = new Map();
  const BOARD = site.board;
  layout && ['socket8', 'socket10', 'socket13', 'torx_t20', 'tester', 'probe'].forEach((tool, i) => {
    const y = 1.75 - Math.floor(i / 3) * 0.55, z = BOARD[2] - 0.75 + (i % 3) * 0.75;
    // the outline painted on the board
    const outline = box(-21.6, y - 0.18, z - 0.12, -21.58, y + 0.18, z + 0.12, M.black, {collide: false, t: {type: 'tool', tool, name: `Контур: ${TOOL_NAME[tool]}`, note: 'Взять или повесить инструмент'}});
    outline.userData.home = new THREE.Vector3(-21.52, y, z);
    sign(TOOL_NAME[tool], 0.3, 0.06, -21.57, y - 0.22, z, Math.PI / 2, {size: 0.65});
    const g = buildTool(tool);
    g.traverse(m => { if (m.isMesh) { m.userData.t = {type: 'tool', tool, name: TOOL_NAME[tool], note: 'Взять: E'}; pickables.push(m); } });
    scene.add(g);
    toolObj.set(tool, {g, home: outline.userData.home});
  });

  // ---------- the body: hip for the belt, the hand, the wrist device ----------
  const P = {pos: new THREE.Vector3(-22.6, 0, -12.7), vel: new THREE.Vector3(), yaw: 2.05, pitch: -0.08, ground: true};
  try { const s = JSON.parse(storage?.getItem(KEY + '.body') || 'null'); if (s) { P.pos.fromArray(s.pos); P.yaw = s.yaw; } } catch { /* first visit */ }
  P.want = P.yaw;   // where the head wants to turn; with the cart in hand the body turns slowly
  const hip = new THREE.Group(); scene.add(hip);
  const handSlot = new THREE.Group(); handSlot.position.set(0.24, -0.26, -0.5); camera.add(handSlot);
  const wrist = textPlane(0.15, 0.1, () => {}, 300);
  wrist.material.depthTest = false; wrist.renderOrder = 10;
  camera.add(wrist);
  // a guest of «Первый день» wears the day's devices: its visor says the hall's words, its wrist shows the hands
  if (host) wrist.visible = false;
  let wristUp = false;
  const placeWrist = () => {
    if (wristUp) { wrist.position.set(-0.07, -0.05, -0.32); wrist.rotation.set(0.15, 0.25, 0); wrist.scale.setScalar(1); }
    else { wrist.position.set(-0.3, -0.25, -0.5); wrist.rotation.set(0.5, 0.45, 0.1); wrist.scale.setScalar(0.8); }
  };
  placeWrist();

  // ---------- places → positions in the hall ----------
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const benchItems = [], shelfItems = [], standRows = {}, binItems = [];
  // ---------- the bay camera: rendered before the frame, every third frame, near the bay or in the cockpit ----------
  let bayFrame = 0;
  function renderBay(r, root) {
    if (!r || !r.setRenderTarget || shipAway || ++bayFrame % 3) return;
    const near = Math.hypot(P.pos.x + 4, P.pos.z - 1) < 10 || (P.pos.y > 1.5 && P.pos.z > 2.5);
    if (!near) return;
    const au = r.shadowMap.autoUpdate, prev = r.getRenderTarget ? r.getRenderTarget() : null;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(bayRT);
    r.render(root, bayCam);
    r.setRenderTarget(prev);
    r.shadowMap.autoUpdate = au;
  }
  // ---------- the freight lift (vision 10.4): as in Star Citizen, the platform goes down for the order and comes back
  // up with it; the module is the core's at the top. Down in 1 s, up in the last 1.5 s.
  const incoming = () => V.parts.find(q => q.place.at === 'supplier' && q.kind === 'power_module')?.id;
  function liftY() {
    if (!V.order_at) return 0;
    const left = (V.order_at - clock) / 1000, since = (clock - (V.order_at - layout.lift_ms)) / 1000;
    const down = Math.min(1, Math.max(0, since)), up = Math.min(1, Math.max(0, 1 - left / 1.5));
    return -1.6 * Math.min(down, 1 - up);
  }
  // ---------- the rollers (ADR 0043): the hands push the module, a step at a time, and the core checks ----------
  let roll = null;   // {part, dir, s, sent}: the push the hands make now, E held
  let rollDir = 1;   // a module left half-way goes on the way it went
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  // before the guides the module goes where the body behind it is, and turns as it faces (+x is the bay)
  function aimErr() {
    return {dx: Math.max(-120, Math.min(120, Math.round((P.pos.z - 1.0) * 1000))),
      yaw: Math.max(-8000, Math.min(8000, Math.round(wrapA(P.yaw + Math.PI / 2) * 180 / Math.PI * 1000)))};
  }
  function slideOf(id) {
    if (roll && roll.part === id) {
      const e = roll.s < layout.rollers.guide_mm ? aimErr() : {dx: 0, yaw: 0};
      return {s: roll.s, dx: e.dx, yaw: e.yaw};
    }
    const sl = V.slide;
    return sl && sl.part === id ? {s: sl.s_mm, dx: sl.dx_mm, yaw: sl.yaw_mdeg} : null;
  }
  function startRoll(id) {
    if (V.hand) { notice('Модуль катят двумя руками: освободите руку (Q — инструмент на пояс).'); return; }
    if (!(V.cart_latched && V.dock === 'bay')) { notice('Ролики работают с тележки на защёлке у люка: подкатите её к отметке «люк».'); return; }
    const p = V.parts[id], inBed = p.place.at === 'slot';
    const mid = V.slide && V.slide.part === id;
    const s0 = mid ? V.slide.s_mm : inBed ? layout.rollers.run_mm : 0;
    roll = {part: id, dir: mid ? rollDir : inBed ? -1 : 1, s: s0, sent: s0};
    rollDir = roll.dir;
  }
  // E held: 0.35 m/s along the rollers; every 15 cm the hands report where the module is
  function updateRoll(dt) {
    if (!roll) return;
    const end = roll.dir > 0 ? layout.rollers.run_mm : 0;
    const send = () => {
      const s = Math.round(roll.s), ok = act({op: 'push', part: roll.part, s_mm: s, yaw_mdeg: aimErr().yaw});
      if (ok) roll.sent = s; else roll = null;
      return ok;
    };
    if (!input.use) { if (Math.round(roll.s) !== roll.sent) send(); roll = null; return; }
    roll.s = roll.dir > 0 ? Math.min(end, roll.s + 350 * dt) : Math.max(end, roll.s - 350 * dt);
    if ((Math.abs(roll.s - roll.sent) >= 150 || roll.s === end) && !send()) return;
    // at a port the bay's magnets take it over the last 15 cm (ADR 0050)
    if (roll.dir > 0 && V.parts[roll.part].place.at === 'slot') { roll = null; return; }
    if (roll.s === end) roll = null;
  }
  // the ghost of a seated module: where it goes; red off the axis, yellow in the guides, green in the bed
  function drawGhost() {
    const R = layout.rollers;
    const onCart = V.parts.find(q => q.kind === 'power_module' && q.place.at === 'cart');
    const inBed = V.parts.find(q => q.kind === 'power_module' && q.place.at === 'slot' && q.place.asm === 0);
    const show = (V.dock === 'bay' && V.cart_latched && onCart) || (inBed && !V.fixed);
    ghost.visible = !!show && !shipAway;
    if (!ghost.visible) return;
    let c = 0x9fd8ff;
    if (inBed) c = 0x58e07a;
    else {
      const sl = slideOf(onCart.id), e = sl && sl.s >= R.guide_mm ? null : aimErr();
      if (!e) c = 0xf2c84b;
      else if (V.profile === 'frontier' && (Math.abs(e.dx) > R.catch_mm || Math.abs(e.yaw) > R.catch_mdeg)) c = 0xe0583a;
    }
    ghost.material.color.setHex(c);
    ghost.children[0].material.color.setHex(c);
  }
  function poseOf(id, out) {
    const p = V.parts[id];
    const pl = p.place;
    const set = (x, y, z, yaw = 0, roll = 0) => { tmpE.set(roll, yaw, 0); out.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE), one); return out; };
    // on the rollers between the cart and the bed: its own pose (the hands push it, ADR 0043)
    const sl = slideOf(id);
    if (sl) {
      const k = Math.max(0, (sl.s - layout.rollers.guide_mm) / (layout.rollers.run_mm - layout.rollers.guide_mm));
      return set(-5.0 + sl.s / 1000, 1.0 - 0.1 * k, 1.0 + sl.dx / 1000, Math.PI / 2 + sl.yaw / 1000 * Math.PI / 180);
    }
    switch (pl.at) {
      case 'lift': return set(site.lift[0], 0.12 + liftY(), site.lift[2], Math.PI / 2);
      case 'scrap': return set(site.scrap[0], 0.84, site.scrap[2], Math.PI / 2);
      // the ordered module rides up on the platform in the last 1.5 s
      case 'supplier': return set(site.lift[0], V.order_at && id === incoming() ? 0.12 + liftY() : -10, site.lift[2], Math.PI / 2);
      case 'slot': {
        const a = V.parts[pl.asm];
        const key = slotKey(a.kind, pl.slot);
        if (a.kind === 'ship') {
          const s = SHIP_POSE[key];
          return set(s.pos[0], s.pos[1], s.pos[2], s.yaw);
        }
        const asmM = poseOf(pl.asm, new THREE.Matrix4());
        const [c] = SLOT_BOX[key];
        return out.multiplyMatrices(asmM, new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]));
      }
      case 'bench': {
        if (p.kind === 'power_module') return set(-17, 0.95, -8);
        const i = Math.max(0, benchItems.indexOf(id));
        return set(-16.35 + (i % 3) * 0.3, 0.98 + Math.floor(i / 3) * 0.07, -7.75, 0);
      }
      case 'stand': {
        const d = layout.depth.find(([k]) => k === p.kind)?.[1] || 1;
        const row = standRows[d] || [];
        const i = row.indexOf(id);
        const y = 2.05 - d * 0.36 + 0.03;
        return set(-19.2, y, -8.55 + Math.max(0, i) * 0.45 + (p.kind === 'cover' ? 0.2 : 0), Math.PI / 2);
      }
      case 'shelf': {
        const i = shelfItems.indexOf(id);
        if (p.kind === 'hatch_panel') return set(-20.15, 1.0, -4.2, 0, 0.45);
        return set(-20.15, 1.45, -4.8 + i * 0.35, 0);
      }
      case 'rack': return set(-19.4, 0.9, 0.6, Math.PI / 2);
      case 'bin': { const i = binItems.indexOf(id); return set(site.bin[0], 0.1 + i * 0.05, site.bin[2], i * 0.7); }
      // a module lies across the cart, as it rolls into the bed
      case 'cart': return set(cart.x, 1.0, cart.z, cart.yaw + (p.kind === 'power_module' ? Math.PI / 2 : 0));
      case 'hand': {
        // in the mechanic's hand: before him, at his hands
        if (V.mech_hand && V.mech_hand.what === 'part' && V.mech_hand.part === id) {
          const fx = -Math.sin(mech.yaw), fz = -Math.cos(mech.yaw);
          return set(mech.pos.x + fx * 0.45, mech.pos.y + 0.95, mech.pos.z + fz * 0.45, mech.yaw);
        }
        camera.updateMatrixWorld();
        const local = p.kind === 'hatch_panel' ? new THREE.Vector3(0.1, -0.55, -0.9) : new THREE.Vector3(0.18, -0.28, -0.55);
        // in the frame of the hall: as a guest of the day the hall stands at host.origin, not at the world's zero
        const w = scene.worldToLocal(camera.localToWorld(local));
        return set(w.x, w.y, w.z, P.yaw, p.kind === 'hatch_panel' ? 0 : 0);
      }
      default: return set(0, -10, 0);
    }
  }
  function sortPlaces() {
    benchItems.length = shelfItems.length = binItems.length = 0;
    for (const k of Object.keys(standRows)) delete standRows[k];
    for (const p of V.parts) {
      if (p.place.at === 'bench' && p.kind !== 'power_module') benchItems.push(p.id);
      if (p.place.at === 'shelf') shelfItems.push(p.id);
      if (p.place.at === 'bin') binItems.push(p.id);
      if (p.place.at === 'stand') { const d = layout.depth.find(([k]) => k === p.kind)?.[1] || 1; (standRows[d] ||= []).push(p.id); }
    }
    // the stand keeps the order the parts came off
    for (const d of Object.keys(standRows)) standRows[d].sort((a, b) => (standOrder.get(a) ?? 0) - (standOrder.get(b) ?? 0));
  }
  const standOrder = new Map();
  let standSeq = 0;

  // ---------- drawing the state ----------
  const curPose = new Map();  // id → {pos, quat} for smooth moves: a hand carries, nothing jumps
  const v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3();
  let firstDraw = true;
  function drawParts(dt) {
    for (const p of V.parts) {
      const o = partObj.get(p.id);
      if (!o) continue;
      poseOf(p.id, tmpM);
      tmpM.decompose(v3, q4, s3);
      let c = curPose.get(p.id);
      if (!c || firstDraw || p.place.at === 'hand') { c = {pos: v3.clone(), quat: q4.clone()}; curPose.set(p.id, c); }
      else {
        const k = 1 - Math.exp(-dt * 9);
        c.pos.lerp(v3, k); c.quat.slerp(q4, k);
      }
      o.position.copy(c.pos); o.quaternion.copy(c.quat);
      o.visible = V.parts[p.root].place.at !== 'supplier' && !(shipAway && p.root === 0);
      if (p.kind === 'power_module') {
        const led = o.userData.led;
        led.material = p.charge_mv > layout.safe_mv ? M.ledRed : M.ledOff;
      }
    }
    // fasteners: in their holes when tight, in the tray when out
    for (const f of fastObj.values()) {
      const a = V.parts[f.asm];
      const key = slotKey(a.kind, f.slot);
      const tight = a.tight[f.slot][f.n];
      const occupied = V.parts.some(q => q.place.at === 'slot' && q.place.asm === f.asm && q.place.slot === f.slot);
      let pos;
      if (a.kind === 'ship') pos = new THREE.Vector3(...SHIP_FASTEN[key][f.n]);
      else { poseOf(f.asm, tmpM); pos = new THREE.Vector3(...FASTEN[key][f.n]).applyMatrix4(tmpM); }
      let target = pos.clone();
      if (!tight) {
        // the magnetic tray: on the bench for the module, on the pod for the ship
        if (a.kind === 'ship') target.set(-4.07, 1.12, 2.38 + (f.slot * 6 + f.n) * 0.055);
        else target.set(-16.15 + (f.slot % 3) * 0.2 + (f.n % 4) * 0.025, 0.975, -8.33 + Math.floor(f.slot / 3) * 0.13 + Math.floor(f.n / 4) * 0.03);
      }
      if (!f.cur || firstDraw) f.cur = target.clone();
      else f.cur.lerp(target, 1 - Math.exp(-dt * 10));
      f.mesh.position.copy(f.cur);
      f.mesh.position.y += f.lift;
      // the hatch bolts point out of the hull; every other head points up
      f.mesh.rotation.set(0, f.spin, a.kind === 'ship' && f.slot === 0 && tight ? Math.PI / 2 : 0);
      // below the frontier the hatch panel sits on quick latches: no bolts to draw or to turn (ADR 0050)
      const latched = f.asm === 0 && f.slot === 0 && V.profile !== 'frontier';
      f.mesh.visible = !(shipAway && a.root === 0) && !latched;
      f.hit.position.copy(pos);
      // a hole with no part in it has nothing to aim at
      f.hit.visible = occupied && !latched;
    }
    // tools
    for (const [tool, at] of V.tools) {
      const t = toolObj.get(tool);
      if (at === 'board') {
        if (t.g.parent !== scene) scene.add(t.g);
        t.g.position.copy(t.home); t.g.rotation.set(Math.PI / 2, 0, 0);
      } else if (at === 'belt') {
        const i = V.tools.filter(x => x[1] === 'belt').findIndex(x => x[0] === tool);
        if (t.g.parent !== hip) hip.add(t.g);
        t.g.position.set(-0.22 + i * 0.14, 0.98, -0.16); t.g.rotation.set(-Math.PI / 2.4, 0, 0);
      } else {
        if (t.g.parent !== handSlot) handSlot.add(t.g);
        t.g.position.set(0, 0, 0); t.g.rotation.set(0.2 - turnAnim * 0.6, 0, turnAnim * 6);
      }
    }
    // the breaker lamp, knob and cover; the fixator and the connector of the bed
    breakerLamp.material = V.bus_on ? M.ledGreen : M.ledOff;
    breakerKnob.rotation.x = V.bus_on ? 0 : Math.PI / 2;
    guardPivot.rotation.z = V.guard_open ? 2.6 : 0;
    liftDeck.position.y = 0.06 + liftY();
    fixLever.rotation.z = V.fixed ? 0 : 1.1;
    if (V.plugged) plug.position.set(-3.9, 1.12, 0.75); else plug.position.set(-3.97, 1.5, 0.3);
    plugCable.scale.y = 2.0 - plug.position.y; plugCable.position.set(plug.position.x, (plug.position.y + 2.0) / 2, plug.position.z);
    drawGhost();
    firstDraw = false;
  }

  // the visible layer: parts that can come out now glow faintly when the hand is free
  const glow = new Map();
  function drawLayer() {
    const freeHand = !V.hand;
    for (const p of V.parts) {
      const o = partObj.get(p.id);
      if (!o) continue;
      const near = o.position.distanceTo(camera.position) < 3.2;
      const on = freeHand && near && p.place.at === 'slot' && p.free;
      if (glow.get(p.id) === on) continue;
      glow.set(p.id, on);
      o.traverse(m => {
        if (!m.isMesh || !m.material.emissive) return;
        if (on) { if (!m.userData.base) { m.userData.base = m.material; m.material = m.material.clone(); } m.material.emissive.setHex(0x1d4a2c); }
        else if (m.userData.base) { m.material = m.userData.base; m.userData.base = null; }
      });
    }
  }

  // ---------- screens: what the devices show, from the core ----------
  const yes = '#7fd49a', no = '#F08A4B', dim = '#B7C2CA';
  function paintScreens() {
    const onBench = V.parts.find(p => p.kind === 'power_module' && p.place.at === 'bench');
    const benchRows = [];
    if (!onBench) benchRows.push(['Модуля на верстаке нет. Привезите его на тележке.', dim]);
    else {
      benchRows.push([`${onBench.name}`, '#F3F1EC']);
      benchRows.push([`Конденсаторы: ${Math.round(onBench.charge_mv / 1000)} В ${onBench.charge_mv > layout.safe_mv ? '— опасно' : '— безопасно'}`, onBench.charge_mv > layout.safe_mv ? no : yes]);
      SLOTS.power_module.forEach((s, i) => {
        const occ = V.parts.find(q => q.place.at === 'slot' && q.place.asm === onBench.id && q.place.slot === i);
        const tight = onBench.tight[i];
        const n = tight.filter(Boolean).length;
        const st = !occ ? 'снято' : s.fasteners === 0 ? 'на месте' : `${n}/${s.fasteners} затянуто`;
        const bad = occ && occ.damaged ? ' · НЕИСПРАВЕН' : '';
        benchRows.push([`слой ${s.depth} · ${s.name}: ${st}${bad}`, !occ ? dim : bad ? no : n === s.fasteners ? yes : '#F3F1EC']);
      });
      benchRows.push([onBench.certified ? 'Тест стенда: годен' : 'Тест стенда: не пройден', onBench.certified ? yes : dim]);
    }
    const lifted = V.parts.find(q => q.place.at === 'lift');
    benchRows.unshift(V.order_at ? [`Заказ: модуль в пути, ${Math.max(0, Math.ceil((V.order_at - V.time_ms) / 1000))} с`, '#f2c84b']
      : lifted ? [`На грузовом лифте: ${lifted.name}`, yes] : ['Новый модуль: кнопка «Заказ», придёт грузовым лифтом', dim]);
    textPlaneRepaint(benchScreen, 'СТЕНД ВЕРСТАКА', benchRows, 0.052);
    const shipRows = [
      [V.powered ? 'Шина 600 В: включена' : V.bus_on ? 'Питание отсека отключено: люк открыт' : 'Шина 600 В: отключена', V.powered ? yes : no],
      [`Установка: ${({hub: 'центр', port: 'обычный порт', frontier: 'фронтир'})[V.profile]}`, dim],
      ...V.ship_problems.map(t => [`· ${t}`, no])
    ];
    if (!V.ship_problems.length) shipRows.push(['Все линии в норме', yes]);
    shipRows.push(V.ship_ready ? ['Проверка пройдена', yes] : V.all_well ? ['Всё в норме · проверка по желанию', yes] : ['Нужна проверка', dim]);
    textPlaneRepaint(breakerScreen, 'ЩИТОК ПИТАНИЯ', shipRows, 0.08);
    paintCockpit();
  }
  // The preflight check on the screen of «Стриж» (ADR 0044, the tactile slice): after work in the bay five lines
  // — the module in its bed, the hatch, the bus, the diagnostics, ready — come one by one, each with a bar and
  // its number in the colour of its health (green 100–50, yellow 50–20, red under 20, white at 0); without work
  // in the bay one line. The right part of the screen is the bay camera.
  const healthInk = h => h >= 50 ? '#58e07a' : h >= 20 ? '#f2c84b' : h > 0 ? '#e0583a' : '#ffffff';
  let checkSeen = '', checkAt = -1e9;
  function paintCockpit() {
    const key = JSON.stringify(V.checked);
    if (key !== checkSeen) { if (checkSeen) checkAt = clock; checkSeen = key; }
    const tex = cockpitScreen.material.map, c = tex.image, g = c.getContext && c.getContext('2d');
    if (!g) return;
    const W = c.width, Hh = c.height, L = W * 0.53;
    g.fillStyle = '#0f1620'; g.fillRect(0, 0, W, Hh);
    g.fillStyle = '#6DB3C0'; g.font = `600 ${Math.round(Hh * 0.075)}px "IBM Plex Sans Condensed", sans-serif`; g.textBaseline = 'top';
    g.fillText('«СТРИЖ» · ПРОВЕРКА', W * 0.03, Hh * 0.04);
    g.fillStyle = '#B7C2CA'; g.font = `500 ${Math.round(Hh * 0.05)}px "IBM Plex Sans", sans-serif`;
    g.fillText('КАМЕРА ОТСЕКА', L + W * 0.02, Hh * 0.06);
    const fs = Math.round(Hh * 0.062);
    g.font = `${fs}px "IBM Plex Sans", sans-serif`;
    if (!V.checked.length && V.all_well) {
      // all is well: the ship flies without a check (vision 10.1); the lines as they stand now
      g.fillStyle = '#B7C2CA'; g.fillText('Всё в норме · проверка по желанию', W * 0.03, Hh * 0.2);
      V.preflight.forEach((l, i) => {
        const y = Hh * (0.32 + i * 0.1);
        g.fillStyle = '#F3F1EC'; g.fillText(l.name, W * 0.03, y);
        g.fillStyle = healthInk(l.health); g.textAlign = 'right'; g.fillText(`${l.health}`, L - W * 0.02, y); g.textAlign = 'left';
      });
      g.fillStyle = yes; g.font = `600 ${fs}px "IBM Plex Sans", sans-serif`;
      g.fillText('ГОТОВ К ВЫЛЕТУ', W * 0.03, Hh * 0.88);
    } else if (!V.checked.length) {
      g.fillStyle = '#B7C2CA'; g.fillText('Нажмите «Проверка»', W * 0.03, Hh * 0.2);
      V.ship_problems.slice(0, 4).forEach((t, i) => { g.fillStyle = no; g.fillText(`· ${t}`, W * 0.03, Hh * (0.32 + i * 0.1)); });
    } else {
      const shown = Math.min(V.checked.length, 1 + Math.floor(Math.max(0, clock - checkAt) / 450));
      V.checked.slice(0, shown).forEach((l, i) => {
        const y = Hh * (0.2 + i * 0.13), ink = healthInk(l.health);
        g.fillStyle = '#F3F1EC'; g.fillText(l.name, W * 0.03, y);
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(W * 0.03, y + fs * 1.05, L - W * 0.12, Hh * 0.018);
        g.fillStyle = ink; g.fillRect(W * 0.03, y + fs * 1.05, (L - W * 0.12) * l.health / 100, Hh * 0.018);
        g.textAlign = 'right'; g.fillText(`${l.health}`, L - W * 0.02, y); g.textAlign = 'left';
      });
      if (shown >= V.checked.length) {
        g.fillStyle = V.cleared ? yes : no;
        g.font = `600 ${fs}px "IBM Plex Sans", sans-serif`;
        g.fillText(V.cleared ? 'ГОТОВ К ВЫЛЕТУ' : 'НЕ ГОТОВ', W * 0.03, Hh * 0.88);
      }
    }
    g.fillStyle = '#B7C2CA'; g.font = `${Math.round(Hh * 0.045)}px "IBM Plex Sans", sans-serif`;
    g.fillText(`Время смены: ${fmtTime(V.time_ms)}`, L + W * 0.02, Hh * 0.9);
    tex.needsUpdate = true;
  }
  function textPlaneRepaint(m, title, rows, fs) {
    const tex = m.material.map, c = tex.image;
    const g = c.getContext && c.getContext('2d');
    if (g) { lines(g, c.width, c.height, title, rows, {fs}); tex.needsUpdate = true; }
  }
  const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  let lastNotice = '', noticeT = 0;
  function paintWrist() {
    const c = wrist.material.map.image, g = c.getContext && c.getContext('2d');
    if (!g) return;
    const belt = V.tools.filter(t => t[1] === 'belt').map(t => t[0]);
    const held = V.hand ? (V.hand.what === 'tool' ? TOOL_NAME[V.hand.tool] : V.parts[V.hand.part].name) : 'пусто';
    const rows = [
      [`В руке: ${held}`, '#F3F1EC'],
      [`Пояс: ${belt.map((t, i) => `${i + 1} ${TOOL_NAME[t]}`).join(' · ') || 'пусто'}`, dim],
      ...V.log.slice(-4).reverse().map((t, i) => [t, i === 0 ? '#6DB3C0' : dim])
    ];
    const pos = layout.anchor.map((a, i) => (a + [P.pos.x, P.pos.y, P.pos.z][i]).toFixed(1)).join(' · ');
    lines(g, c.width, c.height, `БРАСЛЕТ · ${fmtTime(clock)} · мир ${pos}`, rows, {fs: 0.06, bg: '#0d131b'});
    wrist.material.map.needsUpdate = true;
  }

  // ---------- acting: every change goes to the core as a command ----------
  const eye = () => [camera.position.x, camera.position.y, camera.position.z];
  const command = act => JSON.stringify({at_ms: Math.max(Math.round(clock), V.time_ms), eye: eye(), act});
  function refresh() {
    const before = V.parts.map(p => p.place.at), said = V.log.at(-1);
    V = JSON.parse(hall.view());
    if (host && V.log.length && V.log.at(-1) !== said) ui.notice(V.log.at(-1));   // what the hall says goes to the day's visor
    V.parts.forEach((p, i) => { if (p.place.at === 'stand' && before[i] !== 'stand') standOrder.set(p.id, ++standSeq); });
    sortPlaces(); paintScreens(); paintWrist();
    save();
  }
  function act(a, quiet) {
    try { hall.act(command(a)); refresh(); return true; }
    catch (e) { const m = String(e.message || e); notice(m); if (!quiet) paintWrist(); return false; }
  }
  const check = a => { try { hall.check(command(a)); return null; } catch (e) { return String(e.message || e); } };
  function notice(text) { lastNotice = text; noticeT = 4.5; ui.notice(text); }
  {
    // the stand order of parts already there after a replay
    V.parts.forEach(p => { if (p.place.at === 'stand') standOrder.set(p.id, ++standSeq); });
    sortPlaces(); paintScreens(); paintWrist();
  }

  // ---------- aiming: what the eyes look at, within reach ----------
  const ray = new THREE.Raycaster();
  ray.far = layout.reach + 0.2;
  const centre = new THREE.Vector2(0, 0);
  let hover = null;
  function aim() {
    ray.setFromCamera(centre, camera);
    ray.far = 6;
    const hits = ray.intersectObjects(pickables, false);
    hover = null;
    for (const h of hits) {
      const t = h.object.userData.t;
      if (!t) continue;
      if (!h.object.visible) continue;
      // what the body carries is not a target: the eyes look past it
      if (t.type === 'part' && V.parts[t.id].place.at === 'hand') continue;
      // an empty opening is a target only for what fits it, in the hand or on the cart
      if (t.type === 'hole') {
        const fits = SLOTS.ship[t.slot].fits, held = V.hand?.what === 'part' ? V.parts[V.hand.part] : null;
        const cargo = V.parts.find(q => q.place.at === 'cart');
        const empty = !V.parts.some(q => q.place.at === 'slot' && q.place.asm === t.asm && q.place.slot === t.slot);
        if (!empty || !((held && held.kind === fits) || (!held && cargo && cargo.kind === fits))) continue;
      }
      if (t.type === 'tool' && !t.name.startsWith('Контур') && V.tools.find(x => x[0] === t.tool)[1] !== 'board') continue;
      if (t.type === 'fastener' && h.distance > layout.reach) continue;
      // a module's screws are worked only on the bench: elsewhere the eyes see the module
      if (t.type === 'fastener' && V.parts[t.asm].kind === 'power_module' && V.parts[t.asm].place.at !== 'bench') continue;
      // a closed module away from the bench is one thing in the hands: aiming at its
      // cover means the module
      hover = {t: t.type === 'part' ? partT.get(whole(t.id)) : t, dist: h.distance, point: h.point, object: h.object};
      break;
    }
    // the implant line: what it is, and what you can do with it
    let line = '';
    if (hover) {
      const t = hover.t;
      if (t.type === 'part') {
        const p = V.parts[t.id];
        const kg = (p.mass_g / 1000).toFixed(1).replace('.', ',');
        let state = '';
        if (p.place.at === 'slot') {
          const a = V.parts[p.place.asm];
          const left = a.tight[p.place.slot].filter(Boolean).length;
          const cov = a.covered[p.place.slot];
          const quick = p.place.asm === 0 && p.place.slot === 0 && V.profile !== 'frontier';
          state = cov ? ` · ${cov}` : quick ? ' · на быстрых защёлках, E — снять' : left ? ` · держит крепёж: ${left}` : ' · свободна, можно снять';
        }
        if (p.kind === 'power_module') state += ` · ${Math.round(p.charge_mv / 1000)} В`;
        if (p.damaged) state += ' · НЕИСПРАВНА';
        // the history the inspection shows: wear is only what happened to it (vision 10.2)
        if (p.history?.length) state += ` · износ ${p.wear} %: ${p.history.map(e => e.what.split(',')[0]).join(', ')}`;
        line = `${p.name} · ${kg} кг${state}`;
        if (p.kind === 'power_module' && V.dock === 'bay' && V.cart_latched && (p.place.at === 'cart' || (p.place.at === 'slot' && p.place.asm === 0)))
          line += p.place.at === 'cart' ? ' · E держать — вкатить в ложе' : ' · E держать — выкатить на тележку';
      } else if (t.type === 'fastener') {
        const a = V.parts[t.asm];
        line = `${t.name} · ${TOOL_NAME[t.tool].replace('Ключ', 'под ключ').replace('Отвёртка', 'под')} · ${a.tight[t.slot][t.n] ? 'затянут' : 'выкручен'}`;
      } else if (t.type === 'tool') {
        line = t.name;
      } else if (t.type === 'guard') {
        line = `Крышка рубильника · ${V.guard_open ? 'откинута — E закрыть' : 'закрыта — E откинуть'}`;
      } else if (t.type === 'fixator') {
        line = `Фиксатор ложа · ${V.fixed ? 'закрыт — E открыть' : 'открыт — E закрыть'}`;
      } else if (t.type === 'connector') {
        line = `Разъём отсека · ${V.plugged ? 'подключён — E отключить' : 'отключён — E подключить'}${V.bus_on ? ' · шина под напряжением' : ''}`;
      } else if (t.type === 'hire') {
        line = V.mech_hired ? 'Механик в работе: меняет модуль' : `Вызвать механика · ${host ? '450 кр · ' : ''}сменит модуль своими руками · E`;
      } else if (t.type === 'order') {
        line = `Заказ модуля СМ-4 · ${host ? '320 кр · ' : ''}грузовым лифтом за ${layout.lift_ms / 1000} с · E`;
      } else if (t.type === 'seat') {
        line = `${t.name} · ${!host?.sit ? 'вылет — из «Первого дня»' : V.cleared ? 'E — сесть и взлететь' : V.ship_problems.length ? 'не допущен: ' + V.ship_problems[0] : 'нужна проверка'}`;
      } else line = t.name + (t.note ? ` · ${t.note}` : '');
    }
    ui.focus(line, !!hover);
  }

  function whole(id) {
    let q = V.parts[id];
    while (q.place.at === 'slot' && V.parts[q.place.asm].kind === 'power_module' && V.parts[q.place.asm].place.at !== 'bench') q = V.parts[q.place.asm];
    return q.id;
  }
  // what pressing E does on what the eyes look at
  let hold = null;     // a fastener being turned
  let turnAnim = 0;
  function use() {
    if (cart.pushing) { releaseCart(); return; }
    const t = hover?.t;
    if (!t) { if (V.hand?.what === 'part') notice('Положить можно на верстак, полку, стенд, в ящик лома или на тележку.'); return; }
    const held = V.hand;
    const tool = held?.what === 'tool' ? held.tool : null;
    switch (t.type) {
      case 'tool': {
        if (!held) { act({op: 'take_tool', tool: t.tool}); return; }
        if (tool === t.tool) { act({op: 'return_tool'}); return; }
        if (tool) notice(`Это место для: ${TOOL_NAME[t.tool]}. В руке ${TOOL_NAME[tool]}.`);
        else notice('Рука занята деталью.');
        return;
      }
      case 'board': if (tool) notice(`Повесьте ${TOOL_NAME[tool]} на его контур.`); return;
      case 'fastener': {
        const a = {op: 'turn', asm: t.asm, slot: t.slot, n: t.n};
        const why = check(a);
        if (why) { notice(why); return; }
        const tight = V.parts[t.asm].tight[t.slot][t.n];
        hold = {t, a, k: 0, dur: TOOL_SPEED[tool] * (tight ? 1 : 1.2), tight};
        return;
      }
      case 'part': {
        const p = V.parts[t.id];
        if (tool === 'tester') { act({op: 'measure', part: t.id}); return; }
        if (tool === 'probe') {
          const root = V.parts[p.root];
          act({op: 'discharge', part: root.kind === 'power_module' ? root.id : t.id});
          return;
        }
        if (tool) { notice(`В руке ${TOOL_NAME[tool]}: повесьте на пояс (Q), чтобы взять деталь.`); return; }
        if (held?.what === 'part') { putOnto(p); return; }
        // the module and the bed: along the rollers, by hand (ADR 0043)
        const inBed = p.place.at === 'slot' && V.parts[p.place.asm].kind === 'ship';
        if (p.kind === 'power_module' && (inBed || (p.place.at === 'cart' && V.dock === 'bay'))) {
          if (inBed && !(V.dock === 'bay' && V.cart_latched)) { notice('Модуль выкатывают по роликам: подкатите пустую тележку к люку, на защёлку.'); return; }
          startRoll(p.id);
          return;
        }
        // heavy: the cart hands it over at its dock
        if (p.place.at === 'cart') { haulFromCart(); return; }
        if (p.mass_g > layout.hand_g) {
          const d = cartAtDock();
          if (d && !V.parts.some(q => q.place.at === 'cart')) { act({op: 'haul', part: t.id, to: {at: 'cart'}}); return; }
          act({op: 'pick', part: t.id});
          return;
        }
        act({op: 'pick', part: t.id});
        return;
      }
      case 'place': {
        if (held?.what === 'part') { act({op: 'put', to: t.place}); return; }
        const cargo = V.parts.find(q => q.place.at === 'cart');
        if (cargo) { haulFromCart(); return; }
        notice('Сначала возьмите деталь в руку.');
        return;
      }
      case 'cart': {
        if (held?.what === 'part' && V.parts[held.part]) { act({op: 'put', to: {at: 'cart'}}); return; }
        if (tool) { notice('Тележку катят двумя руками: повесьте инструмент на пояс (Q).'); return; }
        const cargo = V.parts.find(q => q.place.at === 'cart');
        if (cargo && cartAtDock()) {
          // looking at the load: slide it over; at the handle: push
          if (hover.object.scale.x > 1) { haulFromCart(); return; }
        }
        grabCart();
        return;
      }
      case 'hole': {
        if (held?.what === 'part') { act({op: 'put', to: {at: 'slot', asm: t.asm, slot: t.slot}}); return; }
        if (V.parts.some(q => q.place.at === 'cart')) { haulFromCart(); return; }
        notice(t.note);
        return;
      }
      case 'breaker': act({op: 'breaker', on: !V.bus_on}); return;
      case 'guard': act({op: 'guard', open: !V.guard_open}); return;
      case 'fixator': if (tool || held) { notice('Фиксатор берут свободной рукой.'); return; } act({op: 'fix', on: !V.fixed}); return;
      case 'connector': if (tool || held) { notice('Разъём берут свободной рукой.'); return; } act({op: 'plug', on: !V.plugged}); return;
      case 'order': act({op: 'order'}); return;
      case 'hire': act({op: 'hire'}); return;
      case 'check': act({op: 'ship_check'}); return;
      case 'seat':
        if (!host?.sit) { notice('Вылет — из «Первого дня»: здесь только цех.'); return; }
        if (held || tool) { notice('Руки заняты: повесьте инструмент на пояс (Q) или положите деталь.'); return; }
        host.sit();
        return;
      case 'benchtest': act({op: 'bench_test'}); return;
      case 'pendant': pendantHeld = t; return;
      default: return;
    }
  }
  // Put the part in the hand where the eyes point: into the slot it came from, or by a part.
  function putOnto(p) {
    const held = V.parts[V.hand.part];
    // a free slot of the assembly that holds the part we look at, that fits what we hold
    const asmId = p.place.at === 'slot' ? p.place.asm : (asmKey(p.kind) ? p.id : null);
    if (asmId !== null) {
      const a = V.parts[asmId];
      const slots = SLOTS[asmKey(a.kind)];
      const free = slots.findIndex((s, i) => s.fits === held.kind && !V.parts.some(q => q.place.at === 'slot' && q.place.asm === asmId && q.place.slot === i));
      if (free >= 0) { act({op: 'put', to: {at: 'slot', asm: asmId, slot: free}}); return; }
    }
    if (['bench', 'shelf', 'stand', 'bin', 'rack', 'cart'].includes(p.place.at)) { act({op: 'put', to: {at: p.place.at}}); return; }
    notice(`«${held.name}» сюда не встаёт.`);
  }
  function haulFromCart() {
    const cargo = V.parts.find(q => q.place.at === 'cart');
    const d = cartAtDock();
    if (!cargo) return;
    if (!d) { notice('Тележка не у места: подкатите её к люку, верстаку, стеллажу, лифту или полке лома.'); return; }
    if (d === 'bay') { startRoll(cargo.id); return; }
    act({op: 'haul', part: cargo.id, to: {at: d}});
  }

  // the cart: grab, push, release at a dock
  // The hands hold the handle: the cart goes in front of the body and follows it
  // at a walking pace, never faster; the body turns slowly with it.
  const fwdOf = yaw => [-Math.sin(yaw), -Math.cos(yaw)], rightOf = yaw => [Math.cos(yaw), -Math.sin(yaw)];
  function grabCart() {
    if (V.hand) { notice('Тележку катят двумя руками: освободите руку.'); return; }
    const dx = cart.x - P.pos.x, dz = cart.z - P.pos.z, [fx, fz] = fwdOf(P.yaw), [rx, rz] = rightOf(P.yaw);
    const f = dx * fx + dz * fz, side = dx * rx + dz * rz;
    if (Math.hypot(f, side) > 2.0) { notice('До ручки не дотянуться: подойдите ближе.'); return; }
    if (V.cart_latched && !act({op: 'latch', on: false})) return;   // the hand lifts the latch first
    // the hands take the handle: the cart lines up in front of the body, handle towards it
    cart.grip = {f: 1.3, side: 0, yaw: Math.PI / 2};
    cart.pushing = true;
    cartSlide = null;
    notice('Катите тележку. Отпустить: E. У отметки на полу она встанет к месту.');
  }
  function reportRoll(x, z) {
    if (Math.hypot(x - V.cart[0], z - V.cart[1]) < 1e-6) return true;
    return act({op: 'roll', x: +x.toFixed(3), z: +z.toFixed(3)}, true);
  }
  function releaseCart() {
    cart.pushing = false;
    if (!reportRoll(cart.x, cart.z)) { cart.x = V.cart[0]; cart.z = V.cart[1]; return; }
    for (const [k, p] of Object.entries(dockAt)) {
      if (Math.hypot(p[0] - cart.x, p[2] - cart.z) < 1.2) {
        if (reportRoll(p[0], p[2]) && act({op: 'latch', on: true})) { cartSlide = {to: [p[0], p[2]], yaw: nearAngle(cart.yaw, dockYaw[k])}; notice(`Тележка на защёлке: ${DOCK_NAME[k]}.`); }
        else notice('До отметки не докатить отсюда: подойдите с тележкой ближе.');
        return;
      }
    }
  }
  let cartSlide = null;
  // the dock angle nearest to the cart's own, so it turns the short way (and ends parallel)
  const nearAngle = (from, to) => { let a = to; for (const c of [to + Math.PI, to - Math.PI, to + 2 * Math.PI, to - 2 * Math.PI]) if (Math.abs(Math.atan2(Math.sin(c - from), Math.cos(c - from))) < Math.abs(Math.atan2(Math.sin(a - from), Math.cos(a - from)))) a = c; return from + Math.atan2(Math.sin(a - from), Math.cos(a - from)); };
  function updateCart(dt) {
    if (cart.pushing) {
      const [fx, fz] = fwdOf(P.yaw), [rx, rz] = rightOf(P.yaw), g = cart.grip;
      const tx = P.pos.x + fx * g.f + rx * g.side, tz = P.pos.z + fz * g.f + rz * g.side;
      const d = Math.hypot(tx - cart.x, tz - cart.z), maxStep = 3.0 * dt;
      const k = d > maxStep ? maxStep / d : 1;
      // the cart is a body too: it does not go through walls or the ship; it slides along them
      // its footprint, 1.4 × 0.8 m, as a box around it at its present angle
      const ex = Math.abs(Math.cos(cart.yaw)) * 0.7 + Math.abs(Math.sin(cart.yaw)) * 0.4;
      const ez = Math.abs(Math.sin(cart.yaw)) * 0.7 + Math.abs(Math.cos(cart.yaw)) * 0.4;
      const free = (x, z) => !colliders.some(c => c.y0 < 1.1 && c.y1 > 0.2 && x + ex > c.x0 && x - ex < c.x1 && z + ez > c.z0 && z - ez < c.z1);
      const mx = (tx - cart.x) * k, mz = (tz - cart.z) * k;
      const to = [[cart.x + mx, cart.z + mz], [cart.x + mx, cart.z], [cart.x, cart.z + mz]].find(([x, z]) => free(x, z));
      if (to) {
        [cart.x, cart.z] = to;
        let dy = P.yaw + g.yaw - cart.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        cart.yaw += Math.sign(dy) * Math.min(Math.abs(dy), 1.5 * dt);
      }
      if (Math.hypot(cart.x - V.cart[0], cart.z - V.cart[1]) > 1.0) {
        if (!reportRoll(cart.x, cart.z)) { cart.pushing = false; cart.x = V.cart[0]; cart.z = V.cart[1]; }
      }
    } else if (cartSlide) {
      const k = 1 - Math.exp(-dt * 6);
      cart.x += (cartSlide.to[0] - cart.x) * k; cart.z += (cartSlide.to[1] - cart.z) * k;
      cart.yaw += (cartSlide.yaw - cart.yaw) * k;
      if (Math.hypot(cartSlide.to[0] - cart.x, cartSlide.to[1] - cart.z) < 0.003) { cart.x = cartSlide.to[0]; cart.z = cartSlide.to[1]; cart.yaw = cartSlide.yaw; cartSlide = null; }
    }
    cartG.position.set(cart.x, 0, cart.z);
    cartG.rotation.y = cart.yaw;
  }

  // the crane pendant: held button moves the crane slowly
  let pendantHeld = null;
  const CRANE_V = {z: 0.5, x: 0.35, h: 0.2};  // m/s, the upper end of real 5 t cranes
  function updateCrane(dt) {
    if (!pendantHeld || !input.use) { pendantHeld = null; return; }
    const {axis, dir} = pendantHeld;
    if (axis === 'z') crane.z = Math.max(Z0 + 2, Math.min(Z1 - 2, crane.z + dir * CRANE_V.z * dt));
    if (axis === 'x') crane.x = Math.max(X0 + 2, Math.min(X1 - 2, crane.x + dir * CRANE_V.x * dt));
    if (axis === 'h') crane.hook = Math.max(0.6, Math.min(12.4, crane.hook + dir * CRANE_V.h * dt));
    placeCrane();
  }

  // turning a fastener: hold E; the head turns and rises, then the core decides
  function updateHold(dt) {
    if (!hold) { turnAnim = Math.max(0, turnAnim - dt * 3); return; }
    const f = fastObj.get(`${hold.t.asm}:${hold.t.slot}:${hold.t.n}`);
    if (!input.use || hover?.t !== hold.t) { if (f) { f.lift = 0; } hold = null; return; }
    hold.k += dt / hold.dur;
    turnAnim = hold.k;
    if (f) { f.spin += dt * (hold.tight ? -14 : 14); f.lift = (hold.tight ? hold.k : 1 - hold.k) * 0.012; }
    if (hold.k >= 1) {
      if (f) f.lift = 0;
      act(hold.a);
      hold = null;
    }
  }

  // ---------- walking: a capsule against boxes, floors and ramps ----------
  const input = {f: 0, s: 0, run: false, jump: false, use: false};
  function groundAt(x, z, feet) {
    let g = -Infinity;
    for (const w of walks) {
      if (x < w.x0 - R * 0.5 || x > w.x1 + R * 0.5 || z < w.z0 - R * 0.5 || z > w.z1 + R * 0.5) continue;
      const y = w.y(Math.min(w.x1, Math.max(w.x0, x)), Math.min(w.z1, Math.max(w.z0, z)));
      if (y <= feet + STEP && y > g) g = y;
    }
    return g === -Infinity ? 0 : g;
  }
  const cartBox = {x0: 0, y0: 0, z0: 0, x1: 0, y1: 1.05, z1: 0};
  function cartFoot() {
    const ex = Math.abs(Math.cos(cart.yaw)) * 0.7 + Math.abs(Math.sin(cart.yaw)) * 0.4;
    const ez = Math.abs(Math.sin(cart.yaw)) * 0.7 + Math.abs(Math.cos(cart.yaw)) * 0.4;
    return {x0: cart.x - ex, x1: cart.x + ex, z0: cart.z - ez, z1: cart.z + ez};
  }
  function push(pos, feet) {
    const list = cart.pushing ? colliders : [...colliders, Object.assign(cartBox, cartFoot())];
    for (let it = 0; it < 3; it++) {
      for (const c of list) {
        if (c.y1 <= feet + STEP || c.y0 >= feet + H) continue;
        const cx = Math.max(c.x0, Math.min(c.x1, pos.x)), cz = Math.max(c.z0, Math.min(c.z1, pos.z));
        const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
        if (d >= R) continue;
        if (d > 1e-6) { pos.x = cx + dx / d * R; pos.z = cz + dz / d * R; }
        else {
          // inside: leave by the nearest face
          const o = [[pos.x - c.x0, -1, 0], [c.x1 - pos.x, 1, 0], [pos.z - c.z0, 0, -1], [c.z1 - pos.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          pos.x += o[1] * (o[0] + R); pos.z += o[2] * (o[0] + R);
        }
      }
    }
  }
  function ceilingAt(x, z, feet) {
    let top = Infinity;
    for (const c of colliders) if (c.y0 > feet + STEP && x > c.x0 - R * 0.7 && x < c.x1 + R * 0.7 && z > c.z0 - R * 0.7 && z < c.z1 + R * 0.7) top = Math.min(top, c.y0);
    return top;
  }
  function walk(dt) {
    const sp = cart.pushing ? WALK * 0.6 : input.run ? RUN : WALK;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let mx = fx * input.f + rx * input.s, mz = fz * input.f + rz * input.s;
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    if (cart.pushing) {
      // the cart: up to 1.2 m/s loaded and 1.6 empty, picking up speed at 1.8 and 2.8 m/s² (the tactile slice)
      const loaded = V.parts.some(q => q.place.at === 'cart'), top = loaded ? 1.2 : 1.6, acc = (loaded ? 1.8 : 2.8) * dt;
      const dvx = mx * top - P.vel.x, dvz = mz * top - P.vel.z, dv = Math.hypot(dvx, dvz), k = dv > acc ? acc / dv : 1;
      P.vel.x += dvx * k; P.vel.z += dvz * k;
    } else {
      const k = P.ground ? 1 - Math.exp(-dt * 12) : 1 - Math.exp(-dt * 2);
      P.vel.x += (mx * sp - P.vel.x) * k;
      P.vel.z += (mz * sp - P.vel.z) * k;
    }
    if (input.jump && P.ground && !cart.pushing) { P.vel.y = JUMP; P.ground = false; }
    input.jump = false;
    P.vel.y -= G * dt;
    const old = P.pos.clone();
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    push(P.pos, P.pos.y);
    P.pos.y += P.vel.y * dt;
    const gnd = groundAt(P.pos.x, P.pos.z, Math.max(old.y, P.pos.y));
    if (P.pos.y <= gnd) { P.pos.y = gnd; P.vel.y = 0; P.ground = true; }
    else P.ground = P.pos.y - gnd < 0.05;
    const ceil = ceilingAt(P.pos.x, P.pos.z, P.pos.y);
    if (P.pos.y + H > ceil) { P.pos.y = Math.max(gnd, ceil - H); P.vel.y = Math.min(0, P.vel.y); }
    // the world's speed limit (WORLD-2): no frame moves the body farther than it can run
    const moved = P.pos.distanceTo(old), vmax = (RUN + 12) * dt;
    if (moved > vmax) P.pos.lerpVectors(old, P.pos, vmax / moved);
  }

  // ---------- the mechanic for 450 кр (ADR 0046): the same swap, his own hands and kit, his eyes in the core ----------
  // Called at the bench terminal, he comes in by the east door and works through the steps of the work order
  // as the player would: every act goes to the core with his eyes, the cart and the module move only as he
  // pushes them, and a refusal stops him (he says why). Not a body that collides: a greybox figure on a path.
  const mech = {on: false, done: false, plan: [], i: 0, pos: new THREE.Vector3(27.5, 0, 14.3), yaw: Math.PI / 2, t: 0, tries: 0, sub: null, mesh: null};
  {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.15, 4, 10), M.accent); body.position.y = 0.83; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), M.alu); head.position.y = 1.62; g.add(head);
    g.visible = false;
    scene.add(g);
    mech.mesh = g;
  }
  const MECH_SPEED = 1.5;
  const mechEye = () => [mech.pos.x, mech.pos.y + EYE, mech.pos.z];
  function mechAct(a) {
    try {
      hall.act(JSON.stringify({at_ms: Math.max(Math.round(clock), V.time_ms), eye: mechEye(), act: a, by: 'mechanic'}));
      refresh();
      return true;
    } catch (e) { mech.why = String(e.message || e); return false; }
  }
  function mechPlan() {
    const id = end => V.parts.find(p => p.name.endsWith(end)).id;
    const m17 = id('№17'), m31 = id('№31'), panel = V.parts.find(p => p.kind === 'hatch_panel').id, RUN = layout.rollers.run_mm;
    const SPOT = [-5.2, -0.1], INTO = [[-14, -5], [-12, -17], [0, -15.2], [0, -7.4], [0, -4.9], [0, -3.4], [0, -2.2], [-1.7, 1.0]];
    const OUT = [[0, -2.2], [0, -3.4], [0, -4.9], [0, -7.4], [0, -15.2], [-6, -16], [-7.0, -0.6], SPOT];
    return [
      ['go', [20, 14.6], [8, 15.2], [-10, 15.2], [-14, 4], [-15.5, -5.2], [-17.0, -7.0]],
      ['act', {op: 'order'}],
      // an ordinary port (ADR 0050): the panel off its quick latches cuts the bay's power by itself
      ['go', [-15.5, -5.2], [-12, -3], [-7.0, -0.6], SPOT],
      ['act', {op: 'pick', part: panel}],
      ['go', [-8, -1.5], [-18.7, -4.2]],
      ['act', {op: 'put', to: {at: 'shelf'}}],
      ['go', [-8, -1.5], [-16.4, 1.8]],
      ['roll', [-14, 1.0], [-5.0, 1.0]],
      ['go', [-6.3, 1.0]],
      ['push', m17, 0],
      ['roll', [-12, -3], [-14.5, -5.2], [-17.0, -6.6]],
      ['go', [-17.0, -5.4]],
      ['act', {op: 'haul', part: m17, to: {at: 'bench'}}],
      ['wait', () => V.parts[m31].place.at === 'lift'],
      ['roll', [-16.5, 0.0], [-20.0, 5.0], [-24.6, 6.0]],
      ['go', [-24.2, 7.3], [-25.4, 7.2]],
      ['act', {op: 'haul', part: m31, to: {at: 'cart'}}],
      ['go', [-23.0, 7.2]],
      ['roll', [-20.0, 5.0], [-14.0, 1.0], [-5.0, 1.0]],
      ['go', [-6.3, 1.0]],
      ['push', m31, RUN],
      ['go', [-7.0, -0.6], [-8, -1.5], [-18.7, -4.2]],
      ['act', {op: 'pick', part: panel}],
      ['go', [-8, -1.5], [-7.0, -0.6], SPOT],
      ['act', {op: 'put', to: {at: 'slot', asm: 0, slot: 0}}],
      ['go', [-6, -16], ...INTO.slice(2)],
      ['act', {op: 'ship_check'}],
      ['go', ...OUT.slice(0, 5), [12, -17], [12, 15.2], [27.5, 14.3]],
      ['leave'],
    ];
  }
  function startMech() {
    mech.on = true; mech.plan = mechPlan(); mech.i = 0; mech.sub = null; mech.t = 0; mech.tries = 0;
    mech.pos.set(27.5, 0, 14.3); mech.yaw = Math.PI / 2; mech.mesh.visible = true;
    notice('Механик: «Иду. Модуль закажу сам».');
  }
  // walk the figure toward a point; true when there
  function mechWalk(x, z, dt) {
    const dx = x - mech.pos.x, dz = z - mech.pos.z, d = Math.hypot(dx, dz), stepLen = MECH_SPEED * dt;
    if (d > 1e-3) mech.yaw = Math.atan2(-dx, -dz);
    if (d <= stepLen) { mech.pos.x = x; mech.pos.z = z; }
    else { mech.pos.x += dx / d * stepLen; mech.pos.z += dz / d * stepLen; }
    mech.pos.y = groundAt(mech.pos.x, mech.pos.z, mech.pos.y + 0.5);
    return d <= stepLen;
  }
  function updateMech(dt) {
    if (!mech.on) { if (V.mech_hired && !mech.done) startMech(); return; }
    const s = mech.plan[mech.i];
    if (!s) return;
    const next = () => { mech.i++; mech.sub = null; mech.t = 0; mech.tries = 0; };
    const fail = () => { if (++mech.tries > 3) { notice(`Механик: «Не выходит: ${mech.why}». Он ждёт.`); mech.t = -5; mech.tries = 0; } else mech.t = -1; };
    mech.t += dt;
    if (mech.t < 0) return;
    switch (s[0]) {
      case 'go': {
        mech.sub ??= 1;
        if (mechWalk(s[mech.sub][0], s[mech.sub][1], dt) && ++mech.sub >= s.length) next();
        break;
      }
      case 'act': if (mech.t > 0.5) { if (mechAct(s[1])) next(); else fail(); } break;
      case 'wait': if (s[1]()) next(); break;
      case 'turn': {
        // the bolts of the hatch, one by one, with his own key
        if (mech.t < 0.6) break;
        const tight = V.parts[0].tight[0], n = tight.findIndex(t => t === s[1]);   // true: out with the tight ones; false: in with the loose
        if (n < 0) { next(); break; }
        if (mechAct({op: 'turn', asm: 0, slot: 0, n})) mech.t = 0; else fail();
        break;
      }
      case 'roll': {
        // the cart: off the latch, pushed along the points, reported every metre, onto the latch at the end
        if (!mech.sub) { if (V.cart_latched && !mechAct({op: 'latch', on: false})) { fail(); break; } mech.sub = {k: 1, sent: [cart.x, cart.z]}; }
        const loaded = V.parts.some(q => q.place.at === 'cart'), v = (loaded ? 1.2 : 1.6) * dt;
        const [tx, tz] = s[mech.sub.k], dx = tx - cart.x, dz = tz - cart.z, d = Math.hypot(dx, dz);
        if (d > 1e-3) { cart.x += dx / d * Math.min(v, d); cart.z += dz / d * Math.min(v, d); cart.yaw = Math.atan2(-dz, dx); }
        mech.pos.set(cart.x - Math.cos(cart.yaw) * 1.3, 0, cart.z + Math.sin(cart.yaw) * 1.3);
        mech.pos.y = groundAt(mech.pos.x, mech.pos.z, 0.5);
        mech.yaw = cart.yaw - Math.PI / 2;
        const at = d <= v;
        if (at || Math.hypot(cart.x - mech.sub.sent[0], cart.z - mech.sub.sent[1]) >= 1.0) {
          if (!mechAct({op: 'roll', x: +cart.x.toFixed(3), z: +cart.z.toFixed(3)})) { cart.x = V.cart[0]; cart.z = V.cart[1]; fail(); break; }
          mech.sub.sent = [cart.x, cart.z];
        }
        if (at && ++mech.sub.k >= s.length) {
          if (mechAct({op: 'latch', on: true})) { cart.x = V.cart[0]; cart.z = V.cart[1]; next(); } else fail();
        }
        break;
      }
      case 'push': {
        // the module along the rollers, from behind it: 0.35 m/s, a report every 15 cm
        mech.yaw = -Math.PI / 2;
        const part = s[1], to = s[2];
        mech.sub ??= {s: V.slide && V.slide.part === part ? V.slide.s_mm : V.parts[part].place.at === 'slot' ? layout.rollers.run_mm : 0};
        if (mech.t < 0.43) break;
        mech.t = 0;
        const sNow = mech.sub.s, sNext = to > sNow ? Math.min(to, sNow + 150) : Math.max(to, sNow - 150);
        if (mechAct({op: 'push', part, s_mm: sNext, yaw_mdeg: 0})) {
          mech.sub.s = sNext;
          // at a port the magnets take it over the last 15 cm
          if (sNext === to || (to > 0 && V.parts[part].place.at === 'slot')) next();
        } else fail();
        break;
      }
      case 'leave': mech.mesh.visible = false; mech.on = false; mech.done = true; next(); break;
    }
    mech.mesh.position.copy(mech.pos);
    mech.mesh.rotation.y = mech.yaw;
  }

  // ---------- the loop ----------
  let last = 0, paintT = 0;
  function frame(now) {
    // the body's physics takes short steps; the world's clock takes all the time that passed
    const real = last ? Math.max(0, (now - last) / 1000) : 0.016;
    last = now;
    step(Math.min(0.05, real), real);
    if (renderer) { renderBay(renderer, scene); renderer.render(scene, camera); }
  }
  function step(dt, worldDt = dt) {
    if (host) clock = Math.max(clock, V.time_ms);   // as a guest the day's clock leads: the hall catches up
    clock += worldDt * 1000;
    hall.advance(clock);
    if (cart.pushing) {
      let d = P.want - P.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      P.yaw += Math.sign(d) * Math.min(Math.abs(d), 1.2 * dt);
      P.want = P.yaw + d - Math.sign(d) * Math.min(Math.abs(d), 1.2 * dt);
    } else P.yaw = P.want;
    walk(dt);
    camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z);
    camera.rotation.set(P.pitch, P.yaw, 0);
    hip.position.set(P.pos.x, P.pos.y, P.pos.z); hip.rotation.y = P.yaw;
    toneTick(dt);
    updateCart(dt);
    updateCrane(dt);
    aim();
    updateHold(dt);
    updateRoll(dt);
    updateMech(dt);
    drawParts(dt);
    drawLayer();
    paintT += dt;
    if (clock - checkAt < 3000 && Math.floor(paintT / 0.15) !== Math.floor((paintT - dt) / 0.15)) paintCockpit();
    if (paintT > 0.5) {
      // charge bleeds and the clock runs: refresh what the devices show
      paintT = 0;
      // a line the hall said on its own (the freight lift came up) goes to the visor too
      const fresh = JSON.parse(hall.view());
      if (fresh.log.at(-1) !== V.log.at(-1) || fresh.order_at !== V.order_at) refresh();
      else V = {...V, ...pick(fresh, ['parts', 'time_ms'])};
      paintScreens(); paintWrist();
      try {
        storage?.setItem(KEY + '.body', JSON.stringify({pos: P.pos.toArray(), yaw: P.yaw}));
        storage?.setItem(KEY + '.clock', String(Math.round(clock)));
      } catch { /* fine */ }
    }
    if (noticeT > 0) { noticeT -= dt; if (noticeT <= 0) ui.notice(''); }
  }
  const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));

  // ---------- controls ----------
  const keys = new Set();
  function key(code, down) {
    if (down) keys.add(code); else keys.delete(code);
    input.f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    input.s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    input.run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.use = keys.has('KeyE') || keys.has('Mouse0');
    if (!down) return;
    if (code === 'Space') input.jump = true;
    if (code === 'KeyE' || code === 'Mouse0') use();
    if (code === 'KeyQ') { if (V.hand?.what === 'tool') act({op: 'holster'}); else if (V.hand) notice('Деталь не вешают на пояс: положите её.'); }
    if (/^Digit[1-4]$/.test(code)) {
      const belt = V.tools.filter(t => t[1] === 'belt').map(t => t[0]);
      const tool = belt[Number(code.slice(5)) - 1];
      if (!tool) { notice('На поясе в этом кармане пусто.'); return; }
      if (V.hand?.what === 'tool') act({op: 'holster'}, true);
      act({op: 'draw', tool});
    }
    if (code === 'Tab' && !host) { wristUp = !wristUp; placeWrist(); }
  }
  function look(dx, dy) {
    P.want -= dx * 0.0022;
    P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - dy * 0.0022));
  }
  function restart() {
    try { for (const k of [KEY, KEY + '.body', KEY + '.clock']) storage?.removeItem(k); } catch { /* fine */ }
  }

  // the test and debug surface, as in «Первый день»
  const api = {
    THREE, scene, camera, P, V: () => V, hall, layout, keys, input, cart, crane,
    use, key, look, step, act, check,
    // for the day's wrist: what the hands hold and what hangs on the belt (keys 1–4 draw it)
    wristRows() {
      const belt = V.tools.filter(t => t[1] === 'belt').map(t => t[0]);
      const held = V.hand ? (V.hand.what === 'tool' ? TOOL_NAME[V.hand.tool] : V.parts[V.hand.part].name) : 'пусто';
      return [['В руке', held], ['Пояс', belt.map((t, i) => `${i + 1} ${TOOL_NAME[t]}`).join(' · ') || 'пусто']];
    },
    aimAt(x, y, z) {
      const d = new THREE.Vector3(x, y, z).sub(new THREE.Vector3(P.pos.x, P.pos.y + EYE, P.pos.z));
      P.yaw = P.want = Math.atan2(-d.x, -d.z); P.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z); camera.rotation.set(P.pitch, P.yaw, 0); camera.updateMatrixWorld(); aim();
      return hover;
    },
    hover: () => hover, fastener: (asm, slot, n) => fastObj.get(`${asm}:${slot}:${n}`), part: id => partObj.get(id),
    toolHome: tool => toolObj.get(tool).home, counts: () => ({colliders: colliders.length, walks: walks.length, pickables: pickables.length}),
    restart
  };
  // the menu or a lost focus lets go of every held key and button; the world goes on
  const release = () => { for (const k of [...keys]) key(k, false); };
  // A guest gets the body at the door: where it stands and looks, in the frame of the hall.
  function enter(pos, yaw, pitch) {
    P.pos.set(pos[0], pos[1], pos[2]); P.vel.set(0, 0, 0);
    P.yaw = P.want = yaw; P.pitch = pitch;
    camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z);
    camera.rotation.set(P.pitch, P.yaw, 0);
  }
  // Is a point of the hall's frame inside the hall? Past the doors the host's world takes the body.
  const inside = (x, z) => x > X0 && x < X1 + 0.2 && z > Z0 && z < Z1 + 0.3;
  // «Стриж» leaves the hall and comes back (the day flies it): its group, and the parts in it hidden while away
  const away = on => { shipAway = !!on; };
  // the world goes on while the body is outside the hall (WORLD-3): the mechanic keeps working
  const tickMech = dt => { clock += dt * 1000; updateMech(dt); drawParts(dt); };
  Object.assign(api, {enter, inside, group: scene, X1, EAST, EYE, shipGroup, away, ramp: rampParts, renderBay, bayCam,
    tickMech, mechBusy: () => mech.on, mech});
  return {frame, key, release, look, fit, restart, api};
}
