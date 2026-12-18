// ================= K-12 v2, step 1: the skin over the skeleton (90 x 60 x 20 m, Alex 18.12) =================
// The K-12 since 18.12: every system moved over (docks, ramp, airlock, boarding, the fight); the old hull's code is gone.
// The skin is lofted over the skeleton's stations (02s0-shape.js, k12v2): flat faces, flat colours (no textures), the form
// read by its planes. The section: a flat belly with a chamfer, a strake at the crease, a lower side, a shoulder line,
// an upper side leaning in, a chamfered roof. Paint above the strake, graphite below; the bridge glass on the nose's roof.
const V2 = { on: true, g: null, meshes: [] };
if (V2.on) {
  const K = SHAPE.k12v2, g = V2.g = new T.Group(); g.name = 'k12v2'; SHIP.add(g);
  const paint = std({ color: 0xe6e4de, metalness: .25, roughness: .4, flatShading: true });
  const dark = std({ color: 0x3a3f46, metalness: .45, roughness: .48, flatShading: true });
  const mid = std({ color: 0x8b9096, metalness: .35, roughness: .45, flatShading: true });
  const amber = std({ color: 0xd99a2b, metalness: .2, roughness: .45, flatShading: true });
  const glassV = new T.MeshPhysicalMaterial({ color: 0x15232c, metalness: .1, roughness: .05, clearcoat: 1, clearcoatRoughness: .05, flatShading: true });
  V2.mats = { paint, dark, mid, amber, glass: glassV };
  // the half-section of one station, from the belly's centre to the roof's centre (x >= 0)
  function sec2(st) {
    const { w, yb, yt, cb, ct, ym, s } = st, h = yt - yb, ysh = ym + (yt - ym) * .5;
    return [[0, yb], [w * .55, yb], [w - cb * .5, yb + cb * .35], [w, yb + cb], [w + s, ym], [w, ym + h * .04], [w * .98, ysh], [w - ct * .55, yt - ct * .3], [w - ct, yt], [w * .25, yt + h * .015], [0, yt + h * .02]];
  }
  // which material a face gets: k the station gap, j the section's segment
  const nose = K.body.findIndex(st => st.z > -38);   // the bridge glass runs over the first stations' roof
  function matOf(k, j) {
    if (j <= 3) return j === 0 ? 1 : 1;           // belly and lower side: graphite
    if (j === 4) return 3;                         // the strake's top edge: amber
    // the bridge glass: the whole cone at the nose's tip above the strake, the upper sides beside the seat, the roof aft of it
    if (k === 0 && j >= 4) return 4;
    if (k === 1 && j >= 6) return 4;
    if (k >= 2 && k < nose && j >= 7) return 4;
    if (j === 5) return 2;                         // a mid-grey band above the strake
    return 0;
  }
  const MATS = [paint, dark, mid, amber, glassV];
  // a loft for one side through the stations; the faces are sorted into the materials; flat shading
  // hole (port side only): [y0, y1, z0, z1] of the docking arm (02s6): the faces it crosses are left out, V2.hole gets their extent
  function loft2(stations, sx, section, matFn, caps = true, capB = caps, hole = null) {
    const S = stations.map(st => section(st).map(([x, y]) => V(sx * x, y, st.z)));
    const tris = MATS.map(() => []);
    const add = (mi, a, b, c) => tris[mi].push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < S.length - 1; k++) for (let j = 0; j < S[k].length - 1; j++) {
      const a = S[k][j], b = S[k][j + 1], c = S[k + 1][j + 1], d = S[k + 1][j], mi = matFn(k, j);
      if (hole && sx < 0) { const q = [a, b, c, d], y0 = Math.min(...q.map(p => p.y)), y1 = Math.max(...q.map(p => p.y)), z0 = Math.min(...q.map(p => p.z)), z1 = Math.max(...q.map(p => p.z));
        if (y1 > hole[0] && y0 < hole[1] && z1 > hole[2] && z0 < hole[3]) { const H = V2.hole = V2.hole || { y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, x0: 1e9, x1: -1e9 };
          H.y0 = Math.min(H.y0, y0); H.y1 = Math.max(H.y1, y1); H.z0 = Math.min(H.z0, z0); H.z1 = Math.max(H.z1, z1); for (const p of q) { H.x0 = Math.min(H.x0, p.x); H.x1 = Math.max(H.x1, p.x); } continue; } }
      if (sx < 0) { add(mi, a, d, c); add(mi, a, c, b); } else { add(mi, a, b, c); add(mi, a, c, d); }   // faces point out
    }
    for (const [R, back] of [[S[0], false], [S[S.length - 1], true]]) { if (back ? !capB : !caps) continue;
      const c = R.reduce((v, p) => v.add(p), V()).divideScalar(R.length);
      for (let j = 0; j < R.length - 1; j++) { const [a, b] = (back === (sx < 0)) ? [R[j], R[j + 1]] : [R[j + 1], R[j]]; add(back ? 1 : 0, c, a, b); }
    }
    const geo = new T.BufferGeometry(), all = []; let o = 0;
    tris.forEach((t, mi) => { if (!t.length) return; geo.addGroup(o, t.length / 3, mi); o += t.length / 3; all.push(...t); });
    geo.setAttribute('position', new T.Float32BufferAttribute(all, 3)); geo.computeVertexNormals();
    const m = new T.Mesh(geo, MATS); m.castShadow = m.receiveShadow = true; g.add(m); V2.meshes.push(m); return m;
  }
  // the body to the hold's aft end (z 34) is open at the back: the ramp drops out of it; over the opening the tail's upper
  // half carries the main engine (the rows from z 34 on, cut at the hold's ceiling)
  const iT = K.body.findIndex(st => st.z >= 34 - .01), BODY = K.body.slice(0, iT + 1);
  // the docking arm (02s6, 18.12) leaves the port side at the lock: lower deck, z round AL_OFF.z - 6.18
  const ARM_HOLE = [AL_OFF.y + 1.24 - .45, AL_OFF.y + 1.24 + 2.7, AL_OFF.z - 6.175 - 1.05, AL_OFF.z - 6.175 + 1.05];
  for (const sx of [-1, 1]) loft2(BODY, sx, sec2, matOf, true, false, ARM_HOLE);
  { const TAIL = K.body.slice(iT).map(st => { const yb = Math.max(st.yb, 8.0), h = st.yt - yb; return Object.assign({}, st, { yb, cb: Math.min(st.cb, h * .2), ym: yb + h * .3 }); });
    for (const sx of [-1, 1]) loft2(TAIL, sx, sec2, (k, j) => j <= 3 ? 1 : j === 4 ? 3 : 0, true, true); }
  // ---------- the side nacelles: eight-sided boxes on their own centre line, intake forward, exhausts aft ----------
  const secN = st => { const r = st.w, cy = (st.yb + st.yt) / 2, n = 6; const P = [];
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; P.push([Math.cos(a) * r, Math.sin(a) * r + cy]); } return P; };   // a half of a twelve-sided ring
  for (const sx of [-1, 1]) for (const half of [-1, 1]) {
    const m = loft2(K.nacelle, half, secN, (k, j) => j <= 1 ? 1 : j === 2 ? 2 : 0);
    m.position.x = sx * K.nacelle[2].x;
  }
  for (const sx of [-1, 1]) {
    const N0 = K.nacelle[0], NL = K.nacelle[K.nacelle.length - 1], cx = sx * NL.x, cy = (NL.yb + NL.yt) / 2;
    // one big round exhaust: a bell, its glowing ring, a dark throat; a round intake with a grey lip forward
    const bell = new T.Mesh(new T.CylinderGeometry(3.6, 3.0, 1.8, 24, 1, true), dark); bell.rotation.x = Math.PI / 2; bell.position.set(cx, cy, NL.z + .8); g.add(bell);
    const ring = new T.Mesh(new T.TorusGeometry(3.2, .18, 10, 36), glow(0x7fc8ff, 2.0)); ring.position.set(cx, cy, NL.z + 1.6); g.add(ring);
    const thr = new T.Mesh(new T.CircleGeometry(3.1, 24), new T.MeshBasicMaterial({ color: 0x0 })); thr.position.set(cx, cy, NL.z + 1.55); g.add(thr);
    const lip = new T.Mesh(new T.TorusGeometry(2.1, .3, 8, 24), mid); lip.position.set(sx * N0.x, (N0.yb + N0.yt) / 2, N0.z - .1); g.add(lip);
    const ink = new T.Mesh(new T.CircleGeometry(2.0, 24), dark); ink.position.set(sx * N0.x, (N0.yb + N0.yt) / 2, N0.z - .05); ink.rotation.y = Math.PI; g.add(ink);
    // the wing from the hull's side to the nacelle, a thin swept plate at mid height
    const plate = (pts, y, t) => { const sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) sh.lineTo(p[0], p[1]); sh.closePath();
      const geo = new T.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); geo.rotateX(Math.PI / 2); const m = new T.Mesh(geo, [paint, dark]); m.scale.x = sx; m.position.y = y + t / 2; m.castShadow = true; g.add(m); return m; };
    plate([[10.5, -9], [15.2, -6], [15.2, 26], [10.5, 26]], 8.4, .9);
    // the blade outboard of the nacelle: a thin trapezoid to the 60 m span, swept back, amber on its tip
    const B = K.blade;
    plate([[B.x0, B.z0], [B.x1, B.z0 + B.sweep], [B.x1, B.z1], [B.x0, B.z1 - 2]], B.y, B.t);
    { const tip = slab(Math.min(sx * B.x1, sx * (B.x1 + .15)), Math.max(sx * B.x1, sx * (B.x1 + .15)), B.y - B.t / 2, B.y + B.t / 2, B.z0 + B.sweep, B.z1, amber); tip.castShadow = false; g.add(tip); }
    blinker(g, sx * (B.x1 + .3), B.y, B.z0 + B.sweep + 1, sx < 0 ? 0xe2574c : 0x7fd8a0, 1.6, sx < 0 ? 0 : .5, 1.4);
  }
  // ---------- the main engine: a wide oval in the tail above the ramp ----------
  { const tail = K.body[K.body.length - 2];
    const oval = new T.Mesh(new T.CylinderGeometry(1, 1, .8, 32, 1, true), dark); oval.scale.set(3.6, 1, 1.3); oval.rotation.x = Math.PI / 2; oval.position.set(0, tail.yb + 5.2, tail.z + 4.6); g.add(oval);
    const og = new T.Mesh(new T.CircleGeometry(1, 32), glow(0x7fc8ff, 1.6)); og.scale.set(3.4, 1.2, 1); og.position.set(0, tail.yb + 5.2, tail.z + 5.0); g.add(og); }
  // ---------- two remote turrets on the roof: a ring, a dome, twin barrels ----------
  for (const z of K.turrets) {
    const st = K.body.reduce((a, s2) => Math.abs(s2.z - z) < Math.abs(a.z - z) ? s2 : a), y = st.yt + (st.yt - st.yb) * .02;
    const ring = cyl(2.0, 2.2, .45, mid, 24, g); ring.position.set(0, y + .2, z);
    const dome = new T.Mesh(new T.SphereGeometry(1.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), dark); dome.position.set(0, y + .4, z); dome.castShadow = true; g.add(dome);
    for (const x of [-.45, .45]) { const b = cyl(.13, .16, 3.6, dark, 10, g); b.rotation.x = Math.PI / 2; b.position.set(x, y + 1.1, z - 2.2); }
  }
  // ---------- the gear: four short legs with pads under the belly ----------
  for (const [x, z] of [[-4.5, -24], [4.5, -24], [-6.5, 12], [6.5, 12]]) {
    const leg = cyl(.35, .45, 1.2, dark, 10, g); leg.position.set(x, .6, z);
    const pad = cyl(1.0, 1.1, .2, mid, 16, g); pad.position.set(x, .1, z);
  }
  // ---------- running lights: red port, green starboard on the nose, white strobes on the tail ----------
  { const n0 = K.body[5]; lamp(g, -n0.w - .1, n0.ym, n0.z, 0xe2574c, .7, 4); lamp(g, n0.w + .1, n0.ym, n0.z, 0x7fd8a0, .7, 4);   // aft of the bridge glass, on the strake
    blinker(g, 0, K.body[K.body.length - 2].yt + .4, K.body[K.body.length - 2].z, 0xffffff, 1.3, 0, 1.2); }
}
// after every file has built its part of the old ship: hide it, leave only the v2 skin (07-hud calls this at boot)
function v2Finish() {
  if (!V2.on) return;
  for (const o of SHIP.children) if (o !== V2.g && o !== CKROOT && o !== ALROOT && !o.userData.v2keep) o.visible = false;   // v2keep: the old ship's things moved into v2 rooms (06m, 06o)
  // the bridge keeps the old cockpit's working parts (seat, dash, screens, module panel, stick, hologram); its old shell
  // (canopy, struts, nose, sills, floor plates, the aft arch) goes: the v2 nose has its own glass and walls
  const shell = new Set([M.hull, M.hullDark, M.glass, M.black, HM.floor]);
  CKROOT.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; if (ms.some(m => shell.has(m)) && !o.userData.pick) o.visible = false; });
  (V2.lifts || []).forEach((L, i) => { LIFE['v2lift:' + i] = () => v2LiftCall(i); LIFE_NAME['v2lift:' + i] = () => 'Лифт: ' + (L.y < V2.D.low + .1 ? 'наверх' : 'вниз'); });
}
