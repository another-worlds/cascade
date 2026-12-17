// ================= K-12 v2, step 1: the skin over the skeleton (90 x 60 x 20 m, Alex 18.12) =================
// Built only with the flag #ship=v2 (or ?ship=v2) while the ship is being rebuilt: the old K-12 keeps the game and its tests
// running until every system has moved over (HANDOVER item 4, step 3); then the flag becomes the default and the old hull goes.
// The skin is lofted over the skeleton's stations (02s0-shape.js, k12v2): flat faces, flat colours (no textures), the form
// read by its planes. The section: a flat belly with a chamfer, a strake at the crease, a lower side, a shoulder line,
// an upper side leaning in, a chamfered roof. Paint above the strake, graphite below; the bridge glass on the nose's roof.
const V2 = { on: /ship=v2/.test(HASH + (typeof location !== 'undefined' ? location.search : '')), g: null, meshes: [] };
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
    if (k >= 1 && k < nose && j >= 7) return 4;    // the bridge glass on the nose's roof
    if (j === 5) return 2;                         // a mid-grey band above the strake
    return 0;
  }
  const MATS = [paint, dark, mid, amber, glassV];
  // a loft for one side through the stations; the faces are sorted into the materials; flat shading
  function loft2(stations, sx, section, matFn, caps = true) {
    const S = stations.map(st => section(st).map(([x, y]) => V(sx * x, y, st.z)));
    const tris = MATS.map(() => []);
    const add = (mi, a, b, c) => tris[mi].push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < S.length - 1; k++) for (let j = 0; j < S[k].length - 1; j++) {
      const a = S[k][j], b = S[k][j + 1], c = S[k + 1][j + 1], d = S[k + 1][j], mi = matFn(k, j);
      if (sx < 0) { add(mi, a, d, c); add(mi, a, c, b); } else { add(mi, a, b, c); add(mi, a, c, d); }   // faces point out
    }
    if (caps) for (const [R, back] of [[S[0], false], [S[S.length - 1], true]]) {
      const c = R.reduce((v, p) => v.add(p), V()).divideScalar(R.length);
      for (let j = 0; j < R.length - 1; j++) { const [a, b] = (back === (sx < 0)) ? [R[j], R[j + 1]] : [R[j + 1], R[j]]; add(back ? 1 : 0, c, a, b); }
    }
    const geo = new T.BufferGeometry(), all = []; let o = 0;
    tris.forEach((t, mi) => { if (!t.length) return; geo.addGroup(o, t.length / 3, mi); o += t.length / 3; all.push(...t); });
    geo.setAttribute('position', new T.Float32BufferAttribute(all, 3)); geo.computeVertexNormals();
    const m = new T.Mesh(geo, MATS); m.castShadow = m.receiveShadow = true; g.add(m); V2.meshes.push(m); return m;
  }
  for (const sx of [-1, 1]) loft2(K.body, sx, sec2, matOf);
  // ---------- the side nacelles: eight-sided boxes on their own centre line, intake forward, exhausts aft ----------
  const secN = st => { const hw = st.w, hh = (st.yt - st.yb) / 2, cy = (st.yb + st.yt) / 2, c = Math.min(hw, hh) * .35;
    return [[0, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c], [hw - c, hh], [0, hh]].map(([x, y]) => [x, y + cy]); };
  for (const sx of [-1, 1]) for (const half of [-1, 1]) {
    // each nacelle is two halves (inboard, outboard) lofted about its centre line
    const st2 = K.nacelle.map(st => Object.assign({}, st));
    const m = loft2(st2, half, secN, (k, j) => j === 0 ? 1 : j >= 3 ? 0 : 2);
    m.position.x = sx * st2[2].x;
  }
  for (const sx of [-1, 1]) {
    const last = K.nacelle[K.nacelle.length - 1], cx = sx * last.x, cy = (last.yb + last.yt) / 2;
    // two exhaust bells side by side in each nacelle's tail, with their glow
    for (const dy of [-1.7, 1.7]) {
      const bell = new T.Mesh(new T.CylinderGeometry(1.5, 1.2, 1.2, 20, 1, true), dark); bell.rotation.x = Math.PI / 2; bell.position.set(cx, cy + dy, last.z + .5); g.add(bell);
      const ring = new T.Mesh(new T.TorusGeometry(1.35, .1, 8, 28), glow(0x7fc8ff, 2.0)); ring.position.set(cx, cy + dy, last.z + 1.05); g.add(ring);
      const thr = new T.Mesh(new T.CircleGeometry(1.3, 20), new T.MeshBasicMaterial({ color: 0x0 })); thr.position.set(cx, cy + dy, last.z + 1.0); g.add(thr);
    }
    const first = K.nacelle[0];
    const ink = new T.Mesh(new T.CircleGeometry(2.2, 8), dark); ink.position.set(sx * first.x, (first.yb + first.yt) / 2, first.z - .02); ink.rotation.y = Math.PI; g.add(ink);
    // the wing from the hull to the nacelle: a thin swept plate at the nacelle's mid height, graphite under, paint on top
    const wing = new T.Shape(); const wz0 = -8, wz1 = 26, xin = 10.5, xout = 15;
    wing.moveTo(xin, wz0); wing.lineTo(xout, wz0 + 4); wing.lineTo(xout, wz1); wing.lineTo(xin, wz1); wing.closePath();
    const wg = new T.ExtrudeGeometry(wing, { depth: .7, bevelEnabled: false }); wg.rotateX(Math.PI / 2);
    const wm = new T.Mesh(wg, [paint, dark]); wm.scale.x = sx; wm.position.y = 8.9; wm.castShadow = true; g.add(wm);
    blinker(g, sx * 30.2, 8.4, -6, sx < 0 ? 0xe2574c : 0x7fd8a0, 1.6, sx < 0 ? 0 : .5, 1.4);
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
  { const n0 = K.body[1]; lamp(g, -n0.w - .05, (n0.yb + n0.yt) / 2, n0.z, 0xe2574c, .9, 4); lamp(g, n0.w + .05, (n0.yb + n0.yt) / 2, n0.z, 0x7fd8a0, .9, 4);
    blinker(g, 0, K.body[K.body.length - 2].yt + .4, K.body[K.body.length - 2].z, 0xffffff, 1.3, 0, 1.2); }
}
// after every file has built its part of the old ship: hide it, leave only the v2 skin (07-hud calls this at boot)
function v2Finish() {
  if (!V2.on) return;
  for (const o of SHIP.children) if (o !== V2.g) o.visible = false;
}
