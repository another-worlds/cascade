// ================= interior pass: materials in metres, light, the lived-in details =================
// References (ПВ-020): Star Citizen's Cutlass/Freelancer cockpits (dark glareshield, lit button fields, MFDs at hand),
// the Nostromo and the Rocinante (warm cove light in the living deck, cool working light in the hold, signage everywhere,
// small personal things: a mug, a photo, a charm on a string), SC cargo grids (gold lock plates at each slot corner).
const INT = { charm: null, charmA: V(), steam: null, t: 0 };
(function interior() {
  const g = SHIP, D = (x, y, z) => V(x, y, z);
  // ---------- materials: flat colours (Лёша, 18.12: no surface textures) ----------
  // habitat: warm grey-cream walls, graphite lower panels, a dark deck
  // flat colours, no plates (Лёша, 18.12: no surface textures; the walls read by their geometry, trims and light)
  HM.wall.color.set(0xb9b3a7); HM.wall.roughness = .58; HM.wall.metalness = .12;
  HM.wallD.color.set(0x454c55); HM.wallD.roughness = .5;
  HM.floor.color.set(0x353b42); HM.floor.roughness = .62;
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

  // (the first hull's living deck and hold dressing went with it, 18.12; the K-12's rooms are dressed in 02s6 and 06o)
})();

function interiorTick(dt) {
  INT.t += dt;
  // wave 2: the hull outside (02t-shipext), the hangar lift (02t-zhangar), rooms, lights and modules inside (06m-shipint)
  shipExtTick(dt); hgLiftTick(dt); shipIntTick(dt);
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
  // (the riveted, scuffed sheet and the quilt pattern are gone: no surface textures, Лёша 18.12; padding is real geometry, 02s)
  HM.fabric.color.set(0x2c4a55); HM.fabric.roughness = .9; HM.fabric.needsUpdate = true;
  // the palette in reach: graphite for housings and panels, warm metal for anything you hold or step on
  HM.chrome.color.set(0xb7a07c); HM.chrome.roughness = .22;   // warm brushed metal instead of mirror chrome
  // rounded edges for everything near the eye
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
  });
})();
