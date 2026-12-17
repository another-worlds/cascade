// ================= interior pass: materials in metres, light, the lived-in details =================
// References (ПВ-020): Star Citizen's Cutlass/Freelancer cockpits (dark glareshield, lit button fields, MFDs at hand),
// the Nostromo and the Rocinante (warm cove light in the living deck, cool working light in the hold, signage everywhere,
// small personal things: a mug, a photo, a charm on a string), SC cargo grids (gold lock plates at each slot corner).
const INT = { charm: null, charmA: V(), steam: null, t: 0 };
(function interior() {
  const g = SHIP, D = (x, y, z) => V(x, y, z);
  // ---------- textures: crisp bevelled plates instead of value noise (noise at metre scale read as stone tiles) ----------
  function plates(base, o = {}) {
    const S = 512, pw = o.pw || 256, ph = o.ph || 256, r = rng(o.seed || 7);
    const t = canvasTex(S, S, (c, w, h) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += ph) for (let x = 0; x < w; x += pw) {
        const k = (r() - .5) * .07; c.fillStyle = k > 0 ? `rgba(255,255,255,${k})` : `rgba(0,0,0,${-k})`; c.fillRect(x + 3, y + 3, pw - 6, ph - 6);
        c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x, y, pw, 3); c.fillRect(x, y, 3, ph);                                  // seam
        c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x + 3, y + 3, pw - 6, 2); c.fillRect(x + 3, y + 3, 2, ph - 6);   // lit bevel
        c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + 3, y + ph - 5, pw - 6, 2); c.fillRect(x + pw - 5, y + 3, 2, ph - 6); // shade bevel
        c.fillStyle = 'rgba(0,0,0,.35)'; for (const [a, b] of [[10, 10], [pw - 12, 10], [10, ph - 12], [pw - 12, ph - 12]]) { c.beginPath(); c.arc(x + a, y + b, 2.2, 0, 7); c.fill(); }
        if (o.vents && r() < .25) { c.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 6; i++) c.fillRect(x + pw * .2, y + ph * .3 + i * 9, pw * .6, 4); }
        if (o.stencil && r() < .18) { c.fillStyle = 'rgba(0,0,0,.28)'; c.font = '700 15px ' + FM; c.fillText(['К-12', 'ПАН ' + Math.floor(r() * 90 + 10), 'СЕРВ. ' + (r() < .5 ? 'А' : 'Б'), '⚠ 380В'][Math.floor(r() * 4)], x + 16, y + ph - 20); }
      }
      if (o.band) { c.fillStyle = o.band; c.fillRect(0, h * .62, w, 10); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, h * .62 + 10, w, 2); }
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,30,20,.10)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function deck(base) {
    const t = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.06)';
      for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) { c.save(); c.translate(x + 4, y + 4); c.rotate(.6); c.fillRect(-5, -1.2, 10, 2.4); c.restore(); }
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, w, 4); c.fillRect(0, 0, 4, h); c.fillRect(0, h / 2, w, 3);
      c.fillStyle = 'rgba(0,0,0,.3)'; for (const [a, b] of [[14, 14], [w - 14, 14], [14, h / 2 - 12], [w - 14, h / 2 - 12], [14, h / 2 + 14], [w - 14, h / 2 + 14]]) { c.beginPath(); c.arc(a, b, 3, 0, 7); c.fill(); }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  // habitat: warm grey-cream plates with a walnut band; graphite lower panels with vents; a dark anti-slip deck
  HM.wall.map = plates('#b9b3a7', { seed: 3, pw: 256, ph: 512, stencil: true }); HM.wall.roughness = .58; HM.wall.metalness = .12;
  HM.wallD.map = plates('#454c55', { seed: 5, pw: 256, ph: 256, vents: true, stencil: true }); HM.wallD.roughness = .5;
  HM.floor.map = deck('#353b42'); HM.floor.roughness = .62;
  for (const m of [HM.wall, HM.wallD, HM.floor]) m.needsUpdate = true;
  INT.mats = new Set([HM.wall, HM.wallD, HM.floor]);
  // box UVs in metres (2 m per tile), so a 14 m wall gets 7 plates, not 2 stretched ones
  const _n = V();
  function metreUV(mesh, tile = 2) {
    const geo = mesh.geometry; if (!geo.attributes.uv || geo.userData.metreUV) return; geo.userData.metreUV = true;
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, s = mesh.scale;
    for (let i = 0; i < p.count; i++) {
      _n.set(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i)));
      const x = p.getX(i) * s.x, y = p.getY(i) * s.y, z = p.getZ(i) * s.z;
      if (_n.x >= _n.y && _n.x >= _n.z) uv.setXY(i, (z + mesh.position.z) / tile, (y + mesh.position.y) / tile);
      else if (_n.y >= _n.z) uv.setXY(i, (x + mesh.position.x) / tile, (z + mesh.position.z) / tile);
      else uv.setXY(i, (x + mesh.position.x) / tile, (y + mesh.position.y) / tile);
    }
    uv.needsUpdate = true;
  }
  // the hold side of the front bulkhead used the station's wall material (it read as stone): give it the ship's plates
  const swap = m => m === M.wall ? HM.wall : m;
  g.traverse(o => {
    if (!o.isMesh || o.geometry.type !== 'BoxGeometry') return;
    if (Array.isArray(o.material)) o.material = o.material.map(swap);
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (ms.some(m => INT.mats.has(m))) metreUV(o);
  });

  // the cockpit details go with the bridge into CKROOT (02s): built in the cockpit's old coordinates
  { const g = CKROOT, slab = (x0, x1, y0, y1, z0, z1, mat) => slabS(x0, x1, y0, y1, z0, z1, mat, CKROOT);
    // ---------- the cockpit ----------
    const matte = std({ color: 0x0c0e11, roughness: .92, metalness: .1 });
    // a matte black glareshield on the console and a matte floor in the glass nose: no bright hull under the eye, as in every real cockpit
    { const gs = slab(-1.62, 1.62, 1.64, 1.7, -15.9, -15.0, matte); gs.castShadow = false;
      for (const sx of [-1, 1]) { const w = slab(Math.min(sx * 1.62, sx * 2.55), Math.max(sx * 1.62, sx * 2.55), 1.64, 1.66, -15.9, -15.0, matte); w.castShadow = false; }
      // the floor of the glass nose: it slopes down with the dropped nose (1.21 at the dash to .77 at the glass), under the eye's 29-degree line
      { const a = Math.atan2(.44, 1.2), fl = new T.Mesh(new T.PlaneGeometry(3.4, Math.hypot(.44, 1.2)), matte); fl.rotation.x = -Math.PI / 2 - a; fl.position.set(0, .99, -16.5); SHIP.add(fl); }
      const edge = slab(-1.62, 1.62, 1.7, 1.71, -15.08, -15.0, glow(0x63d3d8, .9)); edge.castShadow = false; }
    // the side consoles get lit button fields (map and emissive from one canvas: only the lit caps glow)
    const field = (seed, side) => canvasTex(512, 1024, (c, w, h) => {
      const r = rng(seed); c.fillStyle = '#161a1f'; c.fillRect(0, 0, w, h);
      for (let b = 0; b < 5; b++) {
        const y0 = 40 + b * 196; c.fillStyle = '#0e1114'; c.fillRect(24, y0, w - 48, 170); c.strokeStyle = '#2d343c'; c.lineWidth = 3; c.strokeRect(24, y0, w - 48, 170);
        c.fillStyle = '#7d8a96'; c.font = '600 20px ' + FM; c.fillText(['ЩИТЫ', 'ТОПЛИВО', 'ЖИЗНЕОБЕСП.', 'СВЯЗЬ', 'ГРУЗ'][(b + side) % 5], 40, y0 + 30);
        for (let i = 0; i < 12; i++) {
          const x = 44 + (i % 6) * 72, y = y0 + 52 + Math.floor(i / 6) * 58, lit = r() < .45, col = ['#f0b22e', '#63d3d8', '#7fd8a0', '#e2574c'][Math.floor(r() * 4)];
          c.fillStyle = '#262c33'; c.fillRect(x, y, 56, 40); c.fillStyle = lit ? col : '#3a424b'; c.fillRect(x + 6, y + 6, 44, 10);
        }
      }
    });
    INT.cons = {};
    for (const s of [-1, 1]) {
      const tx = field(s < 0 ? 31 : 37, s < 0 ? 0 : 2);
      // a console top block over the old tilted slab (which sank into the console at its inner edge): tilted less, lit field on top
      { const old = g.getObjectByName('consoleTop' + (s < 0 ? 'L' : 'R')); if (old) old.visible = false; }
      const top = std({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .55, roughness: .5, metalness: .3 });
      const piv = new T.Group(); piv.position.set(s * 1.95, 2.0, -13.8); piv.rotation.z = s * .2; g.add(piv);
      const m = new T.Mesh(new T.BoxGeometry(1.16, .2, 2.36), [HM.wallD, HM.wallD, top, HM.wallD, HM.wallD, HM.wallD]); m.position.y = -.06; piv.add(m); m.receiveShadow = true; INT.cons[s] = piv;
      // amber footwell strip at the console's base
      const fw = slab(s > 0 ? 1.33 : -1.37, s > 0 ? 1.37 : -1.33, 1.26, 1.3, -14.9, -12.7, glow(0xffb45a, 1.3)); fw.castShadow = false;
    }
    // personal things: a mug on the right console, a photo on the left canopy strut, a pre-flight card, a charm on a string
    { const mug = new T.Group(); mug.position.set(-.36, .04, .75); INT.cons[1].add(mug);
      const b = cyl(.045, .04, .1, std({ color: 0xd8532f, roughness: .45 }), 16, mug); b.position.y = .05;
      const hd = new T.Mesh(new T.TorusGeometry(.03, .008, 6, 12, Math.PI), b.material); hd.position.set(.05, .05, 0); hd.rotation.z = -Math.PI / 2; mug.add(hd);
      const cf = new T.Mesh(new T.CircleGeometry(.04, 14), std({ color: 0x2a170c, roughness: .25 })); cf.rotation.x = -Math.PI / 2; cf.position.y = .092; mug.add(cf);
      if (!TEST) { INT.steam = lamp(mug, 0, .2, 0, 0xffffff, .12, .25); } }
    { const ph = screen(g, .13, .09, 128, 90, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f2b27a'); gr.addColorStop(1, '#5b7fa6'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = '#20232a'; c.fillRect(0, h * .72, w, h * .28);
        c.beginPath(); c.arc(w * .35, h * .55, 10, 0, 7); c.fill(); c.fillRect(w * .35 - 11, h * .6, 22, 30);
        c.beginPath(); c.arc(w * .6, h * .58, 9, 0, 7); c.fill(); c.fillRect(w * .6 - 10, h * .62, 20, 26);
        c.fillRect(w * .76, h * .78, 22, 9); c.beginPath(); c.arc(w * .8, h * .76, 6, 0, 7); c.fill();
        c.strokeStyle = '#f4efe4'; c.lineWidth = 8; c.strokeRect(0, 0, w, h);
      }, D(-2.16, 2.72, -14.3), Math.PI / 2, 0);
      ph.rotation.z = .08; }
    { const card = screen(INT.cons[-1], .16, .22, 128, 176, (c, w, h) => {
        c.fillStyle = '#ece6d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2574c'; c.fillRect(0, 0, w, 18);
        c.fillStyle = '#f4efe4'; c.font = '700 12px ' + FM; c.fillText('ПЕРЕД ВЫЛЕТОМ', 8, 13);
        c.fillStyle = '#1d2328'; c.font = '500 12px ' + FM;
        ['1 ПИТАНИЕ ВКЛ', '2 ЗАПРОС ДИСП.', '3 ЗАХВАТЫ СНЯТЫ', '4 ТЯГА ПЛАВНО', '5 ЭСКОРТ НА СВЯЗИ'].forEach((t, i) => { c.fillText('□ ' + t, 8, 40 + i * 26); });
      }, D(.32, .048, .7), 0, -Math.PI / 2); }
    { const piv = new T.Group(); piv.position.set(0, 3.76, -14.9); g.add(piv); INT.charm = piv;
      const str = box(.004, .16, .004, M.black, 0, -.08, 0, piv); str.castShadow = false;
      const ch = new T.Mesh(new T.OctahedronGeometry(.028), std({ color: 0xf0b22e, metalness: .6, roughness: .3 })); ch.position.y = -.18; piv.add(ch); }
  }

  // ---------- the living deck: warm cove light, rails, door signs, a poster, a plant, a rug ----------
  for (const s of [-1, 1]) { const cv = slab(s * .72 - .02, s * .72 + .02, 3.78, 3.82, -11.1, -2.5, glow(0xffc98a, 1.6)); cv.castShadow = false; }
  const rail = (x, z0, z1) => { const r = cyl(.022, .022, z1 - z0, HM.chrome, 8, g); r.rotation.x = Math.PI / 2; r.position.set(x, 2.15, (z0 + z1) / 2); r.castShadow = false;
    for (const z of [z0 + .12, z1 - .12]) { const b = box(.08, .03, .03, HM.chrome, x - Math.sign(x) * -.04, 2.15, z, g); b.castShadow = false; } };
  for (const [z0, z1] of [[-3.45, -2.4], [-5.5, -4.85], [-7.4, -6.85], [-11.2, -10.8]]) rail(-.71, z0, z1);
  for (const [z0, z1] of [[-5.5, -4.3], [-8.3, -6.9], [-11.2, -10.8]]) rail(.71, z0, z1);
  const doorSign = (s, z, txt, y = 3.56) => screen(g, .62, .14, 256, 58, (c, w, h) => { label(c, w, h, txt, { size: 24, bg: '#1d2328', fg: '#e8e2d4', font: FM }); c.fillStyle = '#63d3d8'; c.fillRect(0, h - 5, w, 5); }, D(s * .735, y, z), -s * Math.PI / 2);
  doorSign(-1, -4.15, 'КАЮТА'); doorSign(-1, -6.175, 'ШЛЮЗ 1'); doorSign(-1, -9.1, 'КАМБУЗ', 3.64); doorSign(1, -3.6, 'ДУШ'); doorSign(1, -6.2, 'СКАФАНДРЫ'); doorSign(1, -9.55, 'КАЮТ-КОМПАНИЯ', 3.64);
  // a travel poster in the cabin, the kind people bring aboard
  screen(g, .6, .86, 256, 368, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#13263a'); gr.addColorStop(.6, '#2f5d78'); gr.addColorStop(1, '#e9b464'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f4d29a'; c.lineWidth = 6; c.beginPath(); c.ellipse(w / 2, h * .42, w * .42, w * .1, -.2, 0, 7); c.stroke();
    c.fillStyle = '#e9b464'; c.beginPath(); c.arc(w / 2, h * .42, w * .22, 0, 7); c.fill();
    c.fillStyle = '#13263a'; c.fillRect(0, h * .78, w, h * .22);
    c.fillStyle = '#f4efe4'; c.font = '700 44px ' + FT; c.textAlign = 'center'; c.fillText('КОВШ', w / 2, h * .86); c.font = '500 18px ' + FM; c.fillText('вода для всего пояса', w / 2, h * .94); c.textAlign = 'left';
  }, D(-1.6, 2.75, -4.995), 0);
  { const pot = cyl(.09, .07, .14, std({ color: 0xb4643a, roughness: .7 }), 12, g); pot.position.set(2.2, 2.02, -9.35);
    const leaf = std({ color: 0x3f7a45, roughness: .7 });
    for (const [x, y, z, r] of [[0, .2, 0, .1], [.07, .27, .03, .07], [-.06, .26, -.03, .08], [.02, .34, -.02, .06]]) { const s = new T.Mesh(new T.IcosahedronGeometry(r, 0), leaf); s.position.set(2.2 + x, 1.95 + y, -9.35 + z); g.add(s); } }
  { const rug = new T.Mesh(new T.PlaneGeometry(1.0, 1.5), std({ roughness: .95, map: canvasTex(128, 192, (c, w, h) => { c.fillStyle = '#7a3b2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8c27a'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); c.strokeStyle = '#2f7f86'; c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(w / 2, 30 + i * 36); c.lineTo(w - 30, 48 + i * 36); c.lineTo(w / 2, 66 + i * 36); c.lineTo(30, 48 + i * 36); c.closePath(); c.stroke(); } }) }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(-1.6, 1.243, -3.9); rug.receiveShadow = true; g.add(rug); }

  // ---------- the hold: pipes and trays overhead, lockers and a tool wall at the front, stencils, gold lock plates ----------
  const pipeM = std({ color: 0x6c7680, metalness: .7, roughness: .35 }), pipeY = std({ color: 0xc99a2e, metalness: .4, roughness: .45 });
  for (const s of [-1, 1]) {
    for (const [y, r, m] of [[5.75, .07, pipeM], [5.95, .045, pipeY]]) { const p = cyl(r, r, 13.8, m, 10, g); p.rotation.x = Math.PI / 2; p.position.set(s * 3.72, y, 5); p.castShadow = false; }
    const tray = slab(s > 0 ? 3.42 : -3.62, s > 0 ? 3.62 : -3.42, 5.38, 5.43, -1.9, 11.9, HM.trim); tray.castShadow = false;
    // a hazard band at the foot of each wall, outside the walkway and the slots
    const hz = slab(s > 0 ? 3.05 : -3.85, s > 0 ? 3.85 : -3.05, 1.262, 1.268, -1.95, 11.85, M.hazard); hz.castShadow = false;
  }
  // gold lock plates at the slot corners, as on SC's cargo grids: they show where a sled locks
  // each slot's plates share one material: gold and faintly lit when the slot is fine, red and lit when its sled carries a fault
  // the crew has found (a seal opened in transit)
  INT.locks = [-1.75, 1.75].map(x => { const m = std({ color: 0xc9a13b, metalness: .85, roughness: .3, emissive: 0x3a2a08, emissiveIntensity: 1 });
    for (const dx of [-.8, .8]) for (const z of [3.5, 7.5]) { const p = slab(x + dx - .25, x + dx + .25, 1.265, 1.285, z - .15, z + .15, m); p.castShadow = false; }
    return { m, fault: false }; });
  // two light strips along the ceiling over the slots, the hold's work light (the bulbs themselves are on the pooled lights)
  INT.strips = [];
  for (const x of [-3.1, 3.1]) {   // outboard of the slots, so a box coming down through the roof never crosses them
    const housing = slab(x - .16, x + .16, 5.5, 5.58, -1.6, 11.6, HM.trim); housing.castShadow = false;
    const s = slab(x - .1, x + .1, 5.485, 5.5, -1.5, 11.5, glow(0xffe8cc, 2.6)); s.castShadow = false; INT.strips.push(s);
    for (const z of [1.5, 8]) { const l = new T.PointLight(0xffe2bf, 1.1, 9, 1.6); l.position.set(x, 5.3, z); g.add(l); }
  }
  // front corners: a locker bank to port, a tool wall and a bench to starboard, an extinguisher by the door
  solidBox(-3.9, -3.4, 1.26, 3.3, -1.95, -.2, HM.wallD);
  for (let z = -1.9; z < -.3; z += .58) { slab(-3.41, -3.39, 1.35, 3.2, z, z + .54, HM.trim); slab(-3.4, -3.37, 2.2, 2.45, z + .44, z + .48, HM.chrome); }
  solidBox(3.3, 3.9, 1.26, 2.1, -1.95, -.3, HM.trim);
  slab(3.28, 3.92, 2.1, 2.15, -1.97, -.28, HM.wood);
  screen(g, .62, .8, 256, 330, (c, w, h) => {
    c.fillStyle = '#2b3036'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1f24'; for (let y = 8; y < h; y += 14) for (let x = 8; x < w; x += 14) { c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
    c.strokeStyle = '#e8e2d4'; c.lineWidth = 2; c.globalAlpha = .25; for (const [x, y, ww, hh] of [[20, 20, 18, 70], [50, 24, 12, 80], [80, 30, 40, 16], [140, 20, 26, 60], [190, 30, 46, 22], [20, 110, 90, 30], [130, 100, 30, 44]]) c.strokeRect(x, y, ww, hh);
    c.globalAlpha = 1; c.fillStyle = '#d8532f'; c.fillRect(22, 22, 14, 66); c.fillStyle = '#9aa6ad'; c.fillRect(52, 26, 8, 76); c.fillStyle = '#f0b22e'; c.fillRect(82, 32, 36, 12); c.fillStyle = '#c8ccd0'; c.fillRect(142, 22, 22, 56); c.fillRect(192, 32, 42, 18); c.fillStyle = '#2f7f86'; c.fillRect(22, 112, 86, 26);
  }, D(3.905, 2.75, -1.55), -Math.PI / 2);
  { const ex = cyl(.09, .09, .5, std({ color: 0xc8322b, roughness: .45, metalness: .2 }), 14, g); ex.position.set(1.25, 1.55, -1.85);
    const nz = cyl(.03, .03, .1, M.black, 8, g); nz.position.set(1.25, 1.85, -1.85);
    screen(g, .22, .1, 128, 56, (c, w, h) => label(c, w, h, 'ОГНЕТУШ.', { size: 22, bg: '#c8322b', fg: '#f4efe4', font: FM }), D(1.25, 2.05, -1.975), 0); }
  // stencils on the upper walls: big and plain, as painted on a working ship
  const stencil = (s, z, y, txt, size, wd) => { const m = new T.Mesh(new T.PlaneGeometry(wd, size * 1.4), new T.MeshStandardMaterial({ transparent: true, roughness: .7, map: canvasTex(512, 96, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(30,32,36,.78)'; c.font = '700 64px ' + FT; c.textBaseline = 'middle'; c.fillText(txt, 8, h / 2 + 4); }) }));
    m.position.set(s * 3.905, y, z); m.rotation.y = -s * Math.PI / 2; g.add(m); return m; };
  stencil(-1, 2.6, 4.9, 'ТРЮМ · 16 ЕГ', .5, 3.0); stencil(1, 7.6, 4.9, 'НЕ СТОЯТЬ ПОД ГРУЗОМ', .34, 3.0);
})();

function interiorTick(dt) {
  INT.t += dt;
  // wave 2: the hull outside (02t-shipext), the hangar lift (02t-zhangar), rooms, lights and modules inside (06m-shipint)
  shipExtTick(dt); hgLiftTick(dt); shipIntTick(dt);
  if (INT.locks) INT.locks.forEach((L, i) => {
    const p = PAL.find(q => q.where === 'hold' && q.slot === i), f = !!(p && p.cs.some(c => c.broken && (S.sealSeen[c.id] || S.scan === 2)));
    if (f !== L.fault) { L.fault = f; L.m.color.set(f ? 0xb8322b : 0xc9a13b); L.m.emissive.set(f ? 0xff3a2a : 0x3a2a08); L.m.emissiveIntensity = f ? 1.6 : 1; }
  });
  if (INT.charm) {   // the charm swings with the ship's acceleration: the lean the pilot feels, made visible
    const want = typeof CK !== 'undefined' ? CK.lean : V();
    INT.charmA.x += ((-want.z * 9 - INT.charm.rotation.x) * 30 - INT.charmA.x * 2.2) * dt;
    INT.charmA.z += ((want.x * 9 - INT.charm.rotation.z) * 30 - INT.charmA.z * 2.2) * dt;
    INT.charm.rotation.x += INT.charmA.x * dt; INT.charm.rotation.z += INT.charmA.z * dt;
  }
  if (INT.steam) { const k = (INT.t * .6) % 1; INT.steam.position.y = .14 + k * .16; INT.steam.material.opacity = Math.sin(k * Math.PI) * .5; }
}

// ================= surfaces in reach: rounded edges, one panel sheet, the palette, padded walls =================
// Everything whose nearest point is within 2 m of the pilot's eye gets bevelled edges (a box with rounded corners in
// place of the sharp one), and the dark parts there share one 1024 px panel sheet (seams every 50 cm, rivets, worn edges,
// fine grain). Palette by area: graphite (most of it), warm metal (rails, levers, frames), cyan and amber only for light.
// The cabin and the lounge get quilted padding.
// a BoxGeometry nobody reshaped: its corners are still where a fresh one puts them (a taper can keep the bounding box)
function plainBox(geo) {
  const pr = geo.parameters, f = new T.BoxGeometry(pr.width, pr.height, pr.depth, pr.widthSegments, pr.heightSegments, pr.depthSegments).attributes.position.array, a = geo.attributes.position.array;
  if (f.length !== a.length) return false;
  for (let i = 0; i < a.length; i++) if (Math.abs(f[i] - a[i]) > 1e-5) return false;
  return true;
}
function roundBoxGeo(w, h, d, r, seg) {
  const n = seg * 2 + 1; r = Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5);
  const g = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed();
  const P = g.attributes.position.array, N = g.attributes.normal.array, hs = .5 / n, b = V(w / 2 - r, h / 2 - r, d / 2 - r), q = V(), m = V();
  for (let i = 0; i < P.length; i += 3) {
    q.fromArray(P, i); m.copy(q); m.x -= Math.sign(m.x) * hs; m.y -= Math.sign(m.y) * hs; m.z -= Math.sign(m.z) * hs; m.normalize();
    P[i] = b.x * Math.sign(q.x) + m.x * r; P[i + 1] = b.y * Math.sign(q.y) + m.y * r; P[i + 2] = b.z * Math.sign(q.z) + m.z * r;
    N[i] = m.x; N[i + 1] = m.y; N[i + 2] = m.z;
  }
  g.userData.round = true; return g;
}
// box-projected UVs in metres (tile = metres per texture repeat), from the mesh's place in its parent
function boxUV(geo, mesh, tile) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, s = mesh.scale, o = mesh.position;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i) * s.x + o.x, y = p.getY(i) * s.y + o.y, z = p.getZ(i) * s.z + o.z;
    if (ax >= ay && ax >= az) uv.setXY(i, z / tile, y / tile); else if (ay >= az) uv.setXY(i, x / tile, z / tile); else uv.setXY(i, x / tile, y / tile);
  }
  uv.needsUpdate = true;
}
const TRIM = { tex: null, mats: new Set(), boxes: 0, quilt: null };
(() => {
  // the panel sheet: near-white so each material keeps its own colour, with dark seams, rivets and light edge wear
  TRIM.tex = canvasTex(1024, 1024, (c, w, h) => {
    const r = rng(41); c.fillStyle = '#ecebe8'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${.02 + r() * .04})`; c.fillRect(r() * w, r() * h, 1 + r() * 18, 1); }   // brushed grain
    for (const p of [0, 512]) { c.fillStyle = 'rgba(20,22,26,.75)'; c.fillRect(p, 0, 4, h); c.fillRect(0, p, w, 4); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(p + 4, 0, 2, h); c.fillRect(0, p + 4, w, 2); }
    for (const px of [0, 512]) for (let y = 40; y < h; y += 96) for (const dx of [16, -12]) { const x = (px + dx + w) % w; c.fillStyle = 'rgba(15,17,20,.6)'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x - 1, y - 1, 2, 0, 7); c.fill(); }
    for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h; c.fillStyle = `rgba(255,250,240,${.05 + r() * .1})`; c.fillRect(x, y, 2 + r() * 40, 1 + r() * 2); }   // scuffs
    c.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 40; i++) c.fillRect(r() * w, r() * h, 60 + r() * 200, 60 + r() * 200);   // uneven paint
  });
  TRIM.tex.wrapS = TRIM.tex.wrapT = T.RepeatWrapping; TRIM.tex.anisotropy = 8;
  // quilted padding: diamond stitching with a soft pillow shade in each cell
  TRIM.quilt = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#2f5560'; c.fillRect(0, 0, w, h); const s = 128;
    for (let y = -s; y < h + s; y += s) for (let x = -s; x < w + s; x += s) for (const [ox, oy] of [[0, 0], [s / 2, s / 2]]) {
      const cx = x + ox, cy = y + oy, g = c.createRadialGradient(cx - 10, cy - 14, 6, cx, cy, s * .55);
      g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = g;
      c.beginPath(); c.moveTo(cx, cy - s / 2); c.lineTo(cx + s / 2, cy); c.lineTo(cx, cy + s / 2); c.lineTo(cx - s / 2, cy); c.closePath(); c.fill();
    }
    c.strokeStyle = 'rgba(12,20,24,.7)'; c.lineWidth = 3; c.setLineDash([7, 5]);
    for (let k = -w; k < 2 * w; k += s / 2 * 2) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.stroke(); c.beginPath(); c.moveTo(k, h); c.lineTo(k + h, 0); c.stroke(); }
  });
  TRIM.quilt.wrapS = TRIM.quilt.wrapT = T.RepeatWrapping;
  HM.fabric.map = TRIM.quilt; HM.fabric.color.set(0xffffff); HM.fabric.roughness = .9; HM.fabric.needsUpdate = true;
  // padded panels: on the cabin wall over the bunk, behind the lounge bench
  { const pad = (x0, x1, y0, y1, z0, z1) => { const m = slab(x0, x1, y0, y1, z0, z1, HM.fabric); m.castShadow = false; boxUV(m.geometry, m, .45); };
    pad(-3.34, -3.3, 1.9, 2.85, -4.85, -2.5); pad(3.3, 3.34, 1.8, 2.9, -11.1, -8.6); }
  // the palette in reach: graphite for housings and panels, warm metal for anything you hold or step on
  HM.chrome.color.set(0xb7a07c); HM.chrome.roughness = .22;   // warm brushed metal instead of mirror chrome
  // rounded edges and the sheet for everything near the eye
  SHIP.updateMatrixWorld(true);
  const eye = SHIP.localToWorld(SEAT_EYE.clone()), sp = new T.Sphere(), bb = new T.Box3(), sz = V();
  SHIP.traverse(o => {
    if (!o.isMesh || o.geometry.type !== 'BoxGeometry' || o.geometry.userData.round) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.every(m => m.visible === false)) return;
    const geo = o.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere();
    sp.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld);
    if (sp.center.distanceTo(eye) - sp.radius > 2) return;
    const big = sp.radius > 3;   // a deck or roof plate: its own texture keeps its 0..1 layout, a bare one gets the sheet at 2 m
    const pr = geo.parameters; geo.computeBoundingBox(); geo.boundingBox.getSize(sz);
    if (!plainBox(geo)) return;   // a tapered hull piece (a box with moved corners), not a plain box
    const mn = Math.min(pr.width, pr.height, pr.depth), sc = Math.max(o.scale.x, o.scale.y, o.scale.z);
    const ng = roundBoxGeo(pr.width, pr.height, pr.depth, Math.min(.012 / sc, mn * .3), mn * sc > .02 ? 2 : 1);
    const sheet = big || mats.some(m => INT.mats && INT.mats.has(m)) ? 2 : .5;   // wall and floor plates keep their 2 m tiles
    if (!(big && mats.some(m => m.map && m.map !== TRIM.tex))) boxUV(ng, o, sheet);
    o.geometry = ng; TRIM.boxes++;
    for (const m of mats) if (m.isMeshStandardMaterial && !m.map && !m.emissiveMap && m.visible !== false && !m.transparent) {
      const hsl = {}; m.color.getHSL(hsl); if (hsl.l < .3) { m.map = TRIM.tex; m.needsUpdate = true; TRIM.mats.add(m); }
    }
  });
})();
