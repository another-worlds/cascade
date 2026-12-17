// ================= the new K-12, the skin: a hull of polygons after the Starlancer (Alex, 18.12: «полигонами и геометрией
// красивый корабль», no textures) =================
// The hull is lofted: a cross-section is given at a few stations along the ship and the stations are joined by flat faces.
// The section has a flat belly with a chamfer, a sharp crease at the deck line where a strake stands out, a side that leans
// in above it (tumblehome) and a chamfered top. Light paint above the crease, graphite below, as on the Starlancer. Flat
// shading keeps every facet crisp, so the form reads by its planes and the light on them. The skin sits just outside the
// rooms (the decks of 02s3, the hold and living deck of 02s); where the pirates dock, the port side opens round the
// airlock's hatch.
//   bridge chin  z[-38.6, -31.4]: open on top, the canopy (CKROOT) sits on its lip
//   body         z[-31.0, -2.3]:  both decks
//   hold         z[-2.3, 12.4]:   open on top for the roof doors
// Then the spine with two turret domes, the pylons and the engine pods.
const SKIN = { meshes: [] };
{
  const g = SHIP;
  // one side's half-section at a station: points from the belly's centre up round the side to the top's centre (x >= 0)
  // st: { z, w, yb, yt, cb, ct, ym, s, open, lip }: half width, bottom, top, chamfers, crease height, strake, open top, lip x
  function section(st) {
    const { w, yb, yt, cb, ct, ym, s } = st, P = [[0, yb], [w - cb, yb], [w, yb + cb], [w + s, ym], [w, ym + .3], [w - ct * .4, yt - ct]];
    if (st.open) P.push([st.lip, yt - ct * .2]);   // the lip the canopy or the roof doors rest on
    else P.push([w - ct, yt], [0, yt]);
    return P;
  }
  const LOWER = 3;   // segments 0..2 of the section are the belly and the lower side (graphite); from the crease up, the paint
  // a loft for one side (sx = 1 starboard, -1 port) through the stations; caps close its ends
  function loft(stations, sx, capA = true, capB = true) {
    const pos = [], groups = [[], []];   // groups[1]: the first vertex of each graphite quad
    const S = stations.map(st => section(st).map(([x, y]) => V(sx * x, y, st.z)));
    const quad = (a, b, c, d, gi) => { const i = pos.length / 3; pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z); groups[gi].push(i); };
    const flip = sx < 0;   // faces point out: the stations run aft (+z), the section runs up and out
    for (let k = 0; k < S.length - 1; k++) {
      const A = S[k], B = S[k + 1], n = Math.min(A.length, B.length);
      for (let j = 0; j < n - 1; j++) { const gi = j < LOWER ? 1 : 0; if (flip) quad(A[j], B[j], B[j + 1], A[j + 1], gi); else quad(A[j], A[j + 1], B[j + 1], B[j], gi); }
    }
    const cap = (R, back) => { const c = R.reduce((v, p) => v.add(p), V()).divideScalar(R.length); for (let j = 0; j < R.length - 1; j++) { const [a, b] = (back !== flip) ? [R[j + 1], R[j]] : [R[j], R[j + 1]]; pos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z); } };   // caps are paint
    if (capA) cap(S[0], false); if (capB) cap(S[S.length - 1], true);
    // sort the triangles into the two materials
    const geo = new T.BufferGeometry(), cnt = [0, 0];
    const tri = []; for (let i = 0; i < pos.length / 9; i++) tri.push(i);
    const triG = new Array(pos.length / 9).fill(0);
    for (const i of groups[1]) { triG[i / 3] = 1; triG[i / 3 + 1] = 1; }
    const out = [];
    for (const gi of [0, 1]) { for (const t of tri) if (triG[t] === gi) { out.push(...pos.slice(t * 9, t * 9 + 9)); cnt[gi]++; } }
    geo.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    geo.addGroup(0, cnt[0] * 3, 0); geo.addGroup(cnt[0] * 3, cnt[1] * 3, 1);
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, [SKIN.paint, SKIN.dark]); m.castShadow = m.receiveShadow = true; g.add(m); SKIN.meshes.push(m);
    return m;
  }
  // flat colours (no textures): a warm off-white paint, graphite, a thin amber accent
  SKIN.paint = std({ color: 0xe4e2dc, metalness: .25, roughness: .42, flatShading: true });
  SKIN.dark = std({ color: 0x3c4148, metalness: .45, roughness: .5, flatShading: true });
  SKIN.accent = std({ color: 0xd99a2b, metalness: .2, roughness: .45, flatShading: true });
  // ---------- the stations ----------
  const body = (z, o = {}) => Object.assign({ z, w: 4.1, yb: .45, yt: 8.3, cb: .5, ct: .7, ym: 4.35, s: .32 }, o);
  // the bridge's chin, under the canopy: the lip follows the canopy's sill (x 1.67 at its front, 2.7 at its back)
  const chin = (z, w, yb, yt, lip) => ({ z, w, yb, yt, cb: Math.min(.6, w * .3), ct: .35, ym: Math.min(yt - .5, yb + (yt - yb) * .6), s: .12, open: true, lip });
  const CHIN = [chin(-38.6, 1.75, 2.55, 3.5, 1.55), chin(-37.2, 2.35, 1.55, 4.0, 1.67), chin(-35.6, 3.1, .95, 4.5, 2.0), chin(-33.2, 3.4, .65, 5.0, 2.35), chin(-31.4, 3.55, .5, 5.4, 2.7)];
  const BODY_A = [body(-31.0, { w: 3.95, yt: 8.0, ym: 4.6 }), body(-29.0), body(-7.0)];
  const BODY_B = [body(-5.35), body(-2.3)];
  const BODY_S = [body(-31.0, { w: 3.95, yt: 8.0, ym: 4.6 }), body(-29.0), body(-2.3)];
  const hold = (z, o = {}) => Object.assign({ z, w: 4.65, yb: .45, yt: 6.62, cb: .55, ct: .3, ym: 4.35, s: .3, open: true, lip: 4.3 }, o);
  const HOLD = [hold(-2.3), hold(12.45, { w: 4.6 })];
  for (const sx of [-1, 1]) {
    loft(CHIN, sx);
    if (sx < 0) { loft(BODY_A, sx); loft(BODY_B, sx); } else loft(BODY_S, sx);
    loft(HOLD, sx);
  }
  // round the airlock's hatch on the port side (z -7.0..-5.35): a collar over and under the hatch, in the skin's colours
  { const col = (y0, y1, mat) => { const b = slab(-4.15, -3.75, y0, y1, -7.0, -5.35, mat); b.castShadow = true; };
    col(3.35, 8.0, SKIN.paint); col(.5, 1.2, SKIN.dark);
    for (const z of [-7.08, -5.27]) slab(-4.2, -3.75, .5, 8.0, z - .08, z + .08, SKIN.accent).castShadow = false; }
  // the deck-line strake's amber edge, both sides, the length of the body and the hold
  for (const sx of [-1, 1]) {
    const e = slab(Math.min(sx * 4.43, sx * 4.47), Math.max(sx * 4.43, sx * 4.47), 4.3, 4.4, -29, -7.1, SKIN.accent); e.castShadow = false;
    const e2 = slab(Math.min(sx * 4.43, sx * 4.47), Math.max(sx * 4.43, sx * 4.47), 4.3, 4.4, -5.25, -2.4, SKIN.accent); e2.castShadow = false;
    const e3 = slab(Math.min(sx * 4.96, sx * 5.0), Math.max(sx * 4.96, sx * 5.0), 4.3, 4.4, -2.2, 12.3, SKIN.accent); e3.castShadow = false;
  }
  // ---------- the spine: a low ridge on the roof, wide aft and pointed forward, two turret domes with twin barrels ----------
  { const sp = (z, w, h) => ({ z, w, yb: 8.25, yt: 8.25 + h, cb: .01, ct: Math.min(.5, w * .4), ym: 8.27, s: 0 });
    for (const sx of [-1, 1]) loft([sp(-28.5, .4, .35), sp(-22, 1.5, .9), sp(-8, 2.2, 1.2), sp(-2.6, 2.0, 1.0)], sx);
    for (const z of [-21, -10]) {
      const dome = new T.Mesh(new T.SphereGeometry(1.15, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), SKIN.dark); dome.position.set(0, 9.35, z); dome.castShadow = true; g.add(dome);
      const ring = cyl(1.25, 1.25, .2, SKIN.paint, 24, g); ring.position.set(0, 9.35, z);
      for (const x of [-.32, .32]) { const b = cyl(.09, .11, 2.6, SKIN.dark, 10, g); b.rotation.x = Math.PI / 2; b.position.set(x, 9.9, z - 1.6); }
    }
  }
  // ---------- the engine pods: eight-sided nacelles on swept pylons, intake forward, a big exhaust bell aft ----------
  SKIN.pods = [];
  for (const sx of [-1, 1]) {
    const cx = sx * 10.4, cy = 4.4, N = 8;
    const ring = (z, r) => { const R = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2 + Math.PI / N; R.push(V(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .9, z)); } return R; };
    const ST = [[-1.2, 1.5], [0, 2.35], [3, 2.75], [11, 2.75], [15.5, 2.5], [17.6, 2.05]], rings = ST.map(([z, r]) => ring(z, r));
    const pos = [], gi = [];
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) {
      const a = rings[k][i], b = rings[k][i + 1], c = rings[k + 1][i + 1], d = rings[k + 1][i];
      pos.push(a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
      const up = Math.sin((i + .5) / N * Math.PI * 2 + Math.PI / N) > -.1; gi.push(up ? 0 : 1, up ? 0 : 1);
    }
    const geo = new T.BufferGeometry(), out = [[], []];
    for (let t = 0; t < gi.length; t++) out[gi[t]].push(...pos.slice(t * 9, t * 9 + 9));
    geo.setAttribute('position', new T.Float32BufferAttribute(out[0].concat(out[1]), 3)); geo.addGroup(0, out[0].length / 3, 0); geo.addGroup(out[0].length / 3, out[1].length / 3, 1);
    geo.computeVertexNormals();
    const pod = new T.Mesh(geo, [SKIN.paint, SKIN.dark]); pod.castShadow = pod.receiveShadow = true; g.add(pod); SKIN.meshes.push(pod);
    // the intake: a dark disc with a ring; the exhaust: a bell, its glowing ring and the dark throat
    const ink = new T.Mesh(new T.CircleGeometry(1.45, N), SKIN.dark); ink.position.set(cx, cy, -1.21); ink.rotation.y = Math.PI; ink.rotation.z = Math.PI / N; g.add(ink);
    const bell = new T.Mesh(new T.CylinderGeometry(2.0, 1.6, 1.4, 24, 1, true), SKIN.dark); bell.rotation.x = Math.PI / 2; bell.position.set(cx, cy, 18.2); g.add(bell);
    const glowR = new T.Mesh(new T.TorusGeometry(1.75, .12, 10, 32), glow(0x7fc8ff, 2.2)); glowR.position.set(cx, cy, 18.85); g.add(glowR);
    const thr = new T.Mesh(new T.CircleGeometry(1.7, 24), new T.MeshBasicMaterial({ color: 0x0 })); thr.position.set(cx, cy, 18.8); g.add(thr);
    // the pylon: a swept wing from the hull's strake to the pod, thin and tapered (a box with its outer end narrowed)
    const py = new T.Mesh(taper(1.0, 5.8, 8.5, .55, .5), SKIN.paint); py.rotation.y = sx * Math.PI / 2; py.position.set(sx * 7.3, 4.35, 6.5); py.castShadow = true; g.add(py);
    const pyD = new T.Mesh(taper(.35, 5.8, 8.5, .55, .5), SKIN.dark); pyD.rotation.y = sx * Math.PI / 2; pyD.position.set(sx * 7.3, 3.7, 6.5); pyD.castShadow = true; g.add(pyD);
    blinker(g, sx * 13.3, 4.4, 4, sx < 0 ? 0xe2574c : 0x7fd8a0, 1.6, sx < 0 ? 0 : .5, 1.1);
    SKIN.pods.push({ pod, glowR });
  }
}
