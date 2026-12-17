
// ================= Station ST-400: the hub spindle with dock 2, the ring around it =================
// world frame: dock bay x[-18,18] y[0,18] z[-40,20], open toward -z (space). The ship docks at (0,0,-6), nose to -z.
const HUB = new T.Group(); scene.add(HUB);
// v2: 80 x 26 m and 124 m deep, the 90 m ship's nose 8 m inside the mouth; cx/cy/cz: where the ship's centre may be inside
const BAY = V2ON ? { x0: -40, x1: 40, y1: 26, z0: -104, z1: 20, cx: 9.6, cy: 7.6, cz: -22 } : { x0: -18, x1: 18, y1: 18, z0: -40, z1: 20, cx: 11.5, cy: 10.8, cz: 6.3 };
const BW = BAY.x1 - BAY.x0, BD = BAY.z1 - BAY.z0, BZ = (BAY.z0 + BAY.z1) / 2;
const bayLights = [];
const HUB_CLAMPS = [];
const HUBFF = {}, HUBRING = {};
{
  const g = HUB;
  const floor = box(BW, .4, BD, M.floor, 0, -.2, BZ, g);
  floor.material = M.floor;
  box(BW, .4, BD, M.wall, 0, BAY.y1 + .2, BZ, g);
  box(.4, BAY.y1 + .4, BD, M.wall, BAY.x0 - .2, BAY.y1 / 2, BZ, g);
  box(.4, BAY.y1 + .4, BD, M.wall, BAY.x1 + .2, BAY.y1 / 2, BZ, g);
  box(BW + .8, BAY.y1 + .4, .4, M.wall, 0, BAY.y1 / 2, BAY.z1 + .2, g);
  // ribs along the walls and ceiling
  const stripM = glow(0xfff0d8, 2.2);   // one material for every strip, so the batcher merges them into one draw
  for (let z = BAY.z0 + 4; z <= BAY.z1 - 4; z += 8) {
    box(.8, BAY.y1, .9, M.hullDark, BAY.x0 + .4, BAY.y1 / 2, z, g); box(.8, BAY.y1, .9, M.hullDark, BAY.x1 - .4, BAY.y1 / 2, z, g);
    box(BW, .9, .9, M.hullDark, 0, BAY.y1 - .5, z, g);
    // a light strip between ribs
    for (const x of V2ON ? [-24, -8, 8, 24] : [-8, 8]) { const ls = box(.3, .12, 5.2, stripM, x, BAY.y1 - 1, z + 4, g); ls.castShadow = false; }
  }
  // floor markings: the docking cradle outline and walkways
  const mark = (w, d, x, z, c = 0xe3b021) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ color: c, roughness: .6 })); m.rotation.x = -Math.PI / 2; m.position.set(x, .005, z); g.add(m); };
  { const c = HUBDOCK.z, L = V2ON ? 72 : 30, Wd = V2ON ? 9 : 5.4;   // the cradle outline round the ship's spot
    mark(.25, L, -Wd, c); mark(.25, L, Wd, c); mark(2 * Wd + .25, .25, 0, c + L / 2); mark(2 * Wd + .25, .25, 0, c - L / 2); }
  mark(.2, 24, -9, 8, 0x6db3c0); mark(.2, 12, 9, 6, 0x6db3c0);
  const two = new T.Mesh(new T.PlaneGeometry(6, 6), new T.MeshBasicMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(227,176,33,.85)'; c.font = '700 220px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('2', w / 2, h / 2 + 10); }), transparent: true, depthWrite: false }));
  two.rotation.x = -Math.PI / 2; two.position.set(0, .01, 12.6); g.add(two);
  // the docking cradle: yellow clamp arms that hold the ship's skids
  for (const [x, z] of V2ON ? [[-4.5, -24], [4.5, -24], [-6.5, 12], [6.5, 12]] : [[-3.6, -8], [3.6, -8], [-3.6, 8], [3.6, 8]]) {   // under the skids (v2: the gear, 02s5)
    const c = new T.Group(); c.position.set(x, 0, z + HUBDOCK.z); g.add(c);
    box(1.4, .5, 1.8, M.yellow, 0, .25, 0, c); box(.6, 1.1, .6, M.dark, x < 0 ? -.4 : .4, .8, 0, c);
    HUB_CLAMPS.push(c);
  }
  // wall sign
  const sign = new T.Mesh(new T.PlaneGeometry(8, 2.2), new T.MeshBasicMaterial({ map: canvasTex(512, 140, (c, w, h) => { c.fillStyle = '#121820'; c.fillRect(0, 0, w, h); c.fillStyle = '#e3b021'; c.fillRect(0, h - 14, w, 14); c.fillStyle = '#F3F1EC'; c.font = '700 86px ' + FT; c.textBaseline = 'middle'; c.fillText('СТ-400 · ДОК 2', 22, 62); }) }));
  sign.position.set(0, 14.2, 19.95); sign.rotation.y = Math.PI; g.add(sign);
  // the force field across the mouth: faint, cold, shimmering at the edges
  const ff = new T.Mesh(new T.PlaneGeometry(BW, BAY.y1), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { t: { value: 0 }, c: { value: new T.Color(0x6db3c0) }, a: { value: .22 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float t; uniform vec3 c; uniform float a; varying vec2 vU;
      void main(){ vec2 e = min(vU, 1.-vU); float edge = smoothstep(.06,.0,min(e.x*2.,e.y)); float sc = .5+.5*sin(vU.y*220.+t*3.);
      float w = .5+.5*sin(vU.x*13.+t*.7+sin(vU.y*7.+t)); gl_FragColor = vec4(c, a*(.12 + .18*w*sc + edge*.9)); }`
  }));
  ff.position.set(0, BAY.y1 / 2, BAY.z0 + .2); ff.rotation.y = Math.PI; g.add(ff); HUBFF.m = ff;
  // the spindle outside: a long cylinder, a front cap with the mouth cut in it, banks of lights
  const R = 46, cy = 9;
  const spL = 220 - (BAY.z0 - 2);   // from the front cap to z 220
  const sp = new T.Mesh(new T.CylinderGeometry(R, R, spL, 48, 1, true), M.hull); sp.rotation.x = Math.PI / 2; sp.position.set(0, cy, 220 - spL / 2); g.add(sp);
  const sh = new T.Shape(); sh.absarc(0, 0, R, 0, Math.PI * 2, false);
  const hole = new T.Path(); hole.moveTo(BAY.x0, -cy); hole.lineTo(BAY.x1, -cy); hole.lineTo(BAY.x1, BAY.y1 - cy); hole.lineTo(BAY.x0, BAY.y1 - cy); hole.lineTo(BAY.x0, -cy); sh.holes.push(hole);
  const cap = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false, curveSegments: 48 }), M.hullDark);
  cap.position.set(0, cy, BAY.z0 - 2); g.add(cap);
  // mouth frame with hazard stripes
  { const z = BAY.z0 - 1.2;
    box(BW + 4, 1.2, 1.4, M.hazard, 0, -.6, z, g); box(BW + 4, 1.2, 1.4, M.hazard, 0, BAY.y1 + .6, z, g);
    box(1.2, BAY.y1 + 2, 1.4, M.hazard, BAY.x0 - .6, BAY.y1 / 2, z, g); box(1.2, BAY.y1 + 2, 1.4, M.hazard, BAY.x1 + .6, BAY.y1 / 2, z, g);
    for (let i = 0; i < Math.round(BAY.y1 / 1.8); i++) { blinker(g, BAY.x0 - 1.5, -1 + i * 2.2, z - 1.3, 0x7fd8a0, 2.4, i * .12, 1.6); blinker(g, BAY.x1 + 1.5, -1 + i * 2.2, z - 1.3, 0xe2574c, 2.4, i * .12, 1.6); } }
  // windows and service lights scattered over the spindle
  const r = rng(9);
  for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, z = BAY.z0 + 10 + r() * (210 - BAY.z0); lamp(g, Math.cos(a) * (R + .6), cy + Math.sin(a) * (R + .6), z, r() < .7 ? 0xffd9a8 : 0x9fd6ff, 2.2 + r() * 2, 2.5); }
  // the ring: slow, huge, lit windows; four spokes
  const ring = new T.Group(); ring.position.set(0, cy, 150); g.add(ring); HUBRING.g = ring;
  const winTex = canvasTex(1024, 64, (c, w, h) => { c.fillStyle = '#4a5058'; c.fillRect(0, 0, w, h); const rr = rng(3); for (let x = 4; x < w; x += 9) for (let y = 14; y < 50; y += 13) { if (rr() < .55) { c.fillStyle = rr() < .8 ? '#ffd9a0' : '#bfe6ff'; c.fillRect(x, y, 5, 7); } } c.fillStyle = '#2a2e34'; for (let x = 0; x < w; x += 128) c.fillRect(x, 0, 6, h); });
  winTex.wrapS = T.RepeatWrapping; winTex.repeat.set(10, 1);
  const tor = new T.Mesh(new T.TorusGeometry(330, 24, 24, 160), new T.MeshStandardMaterial({ map: M.hull.map, metalness: .5, roughness: .5, emissiveMap: winTex, emissive: new T.Color(1.4, 1.2, 1) }));
  tor.material.map = winTex; ring.add(tor);
  for (let i = 0; i < 4; i++) { const s = box(10, 300, 10, M.hullDark, 0, 0, 0, ring); s.geometry.translate(0, 180, 0); s.rotation.z = i * Math.PI / 2 + Math.PI / 4; }
  for (let i = 0; i < 24; i++) blinker(ring, Math.cos(i / 24 * Math.PI * 2) * 356, Math.sin(i / 24 * Math.PI * 2) * 356, 0, 0xe2574c, 2, i * .08, 9);
  // bay lighting: warm overhead, a cold spill from the mouth, one shadow lamp over the stack and the ship's tail
  const sl = new T.SpotLight(0xffe7c8, 3.2, 70, .75, .55, 1.2); sl.position.set(4, 17, 6); sl.target.position.set(4, 0, 0); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -.0004; g.add(sl); g.add(sl.target);
  for (const [x, z] of V2ON ? [[-22, -80], [22, -80], [-22, -46], [22, -46], [-22, -14], [22, -14], [-10, 10], [10, 10]] : [[-9, -20], [9, -20], [-10, 10], [0, -6]]) { const p = new T.PointLight(0xffe2bf, 1.6, V2ON ? 44 : 34, 1.5); p.position.set(x, BAY.y1 - 2.5, z); g.add(p); bayLights.push(p); }
  const cold = new T.PointLight(0x8fb4ff, 1.2, 50, 1.6); cold.position.set(0, 9, BAY.z0 + 6); g.add(cold);
}

// gantry: rails high on both walls, a bridge running along z, a trolley along x, a spreader on four cables
// v2: the rails go up 6.5 m (the ship is 18 m tall) and out to the walls; the bridge parks behind the ship's tail (z -4)
const GY = V2ON ? 6.5 : 0, GPARK = V2ON ? 6 : -6;
const GANTRY = { z: GPARK, x: 0, h: 13, open: 0, grip: false };
{
  const g = HUB;
  box(.8, .8, 44, M.yellow, BAY.x0 + .6, 15.2 + GY, -4, g); box(.8, .8, 44, M.yellow, BAY.x1 - .6, 15.2 + GY, -4, g);
  const br = GANTRY.bridge = new T.Group(); br.position.y = GY; g.add(br);
  box(BW - 1, 1.1, 1.4, M.yellow, 0, 15.9, 0, br); box(BW - 1, .4, .4, M.dark, 0, 15.1, .55, br); box(BW - 1, .4, .4, M.dark, 0, 15.1, -.55, br);
  const tr = GANTRY.trolley = new T.Group(); br.add(tr);
  box(3.2, 1.2, 2.4, M.dark, 0, 15.0, 0, tr); lamp(tr, 0, 14.3, 1.3, 0xf08a4b, 1, 3);
  const sp = GANTRY.spreader = new T.Group(); tr.add(sp);
  box(2.9, .35, 5.5, M.yellow, 0, 0, 0, sp); box(.3, .5, 5.5, M.dark, -1.3, -.2, 0, sp); box(.3, .5, 5.5, M.dark, 1.3, -.2, 0, sp);
  GANTRY.mags = [];
  for (const [x, z] of [[-1.15, -2.45], [1.15, -2.45], [-1.15, 2.45], [1.15, 2.45]]) { const l = lamp(sp, x, -.3, z, 0xf08a4b, .7, 3); GANTRY.mags.push(l); }
  GANTRY.cables = [];
  for (const [x, z] of [[-1, -2], [1, -2], [-1, 2], [1, 2]]) { const c = cyl(.04, .04, 1, M.dark, 6, tr); c.position.set(x, 0, z); c.castShadow = false; GANTRY.cables.push(c); }
}
function gantrySet() {
  GANTRY.bridge.position.z = GANTRY.z; GANTRY.trolley.position.x = GANTRY.x; GANTRY.spreader.position.y = GANTRY.h - GY;   // the spreader's y is in the bridge's frame
  for (const c of GANTRY.cables) { const L = Math.max(.1, 14.4 - GANTRY.h + GY); c.scale.y = L; c.position.y = GANTRY.h - GY + L / 2 + .1; }
  for (const m of GANTRY.mags) m.material.color.set(GANTRY.grip ? 0x7fd8a0 : 0xf08a4b).multiplyScalar(3);
}

// the contract board on the left wall, the kiosk with a printer, the dock console behind the ship
const SCR = {};
function screen(parent, w, h, px, py, draw, pos, rotY, rotX = 0) {
  const tex = canvasTex(px, py, draw);
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.copy(pos); m.rotation.set(rotX, rotY, 0, 'YXZ'); parent.add(m); m.userData.tex = tex; return m;
}

// cargo: Star Citizen-style standard boxes on mag sleds. One box is 8 ЕГ (2x2x2 cargo units of 1 m), a dark frame with chamfered
// edges, coloured panels with the commodity band, a mag plate on top and an electronic seal on the door face (doors face outward, ±x)
const CONT = [];
const SEAL_BROKEN = (() => { const m = /seal=(\w+)/.exec(HASH); const ids = ['А114', 'А115', 'А116', 'А117']; if (m) { const k = ids.findIndex(i => i.endsWith(m[1].slice(-3))); if (k >= 0) return ids[k]; if (m[1] === 'none') return null; } return ids[Math.floor((typeof Math !== 'undefined' ? Math.random() : 0) * 4)]; })();
const CB = 2.0;   // box edge, m
const CMAT = { frame: std({ color: 0x2a2f36, metalness: .7, roughness: .38 }), node: std({ color: 0xd9a52a, metalness: .4, roughness: .4 }), plate: std({ color: 0x8b939b, metalness: .85, roughness: .25 }) };
// One atlas and one material for every cargo box. Each box gets three 256 px tiles (door face, side face, top); the last row
// holds solid swatches for the frame, the gold corner nodes and the mag plate. A box is then one mesh with one material:
// body, frame rails, nodes and plate baked together with their UVs pointed at the right tile or swatch.
const CATLAS = { W: 2048, H: 1024, T: 256, n: 0, tex: null, mat: null };
const CSW = { frame: [0, 3], node: [1, 3], plate: [2, 3] };
function catlas() {
  if (CATLAS.tex) return CATLAS;
  CATLAS.tex = canvasTex(CATLAS.W, CATLAS.H, (c) => {
    c.fillStyle = '#2a2f36'; c.fillRect(0, 0, CATLAS.W, CATLAS.H);
    const sw = (k, col) => { c.fillStyle = col; c.fillRect(CSW[k][0] * CATLAS.T, CSW[k][1] * CATLAS.T, CATLAS.T, CATLAS.T); };
    sw('frame', '#2a2f36'); sw('node', '#d9a52a'); sw('plate', '#8b939b');
    for (const j of CATLAS.jobs || []) j();
  });
  CATLAS.tex.anisotropy = 8;
  CATLAS.mat = std({ map: CATLAS.tex, emissiveMap: CATLAS.tex, emissive: 0x7a7a7a, metalness: .2, roughness: .5 });   // the faces away from the hold lamps still read (a stand-in for bounce light we don't compute)   // painted, not bare metal: with no sky to reflect, metal reads black
  return CATLAS;
}
// one face of a box, drawn into its tile: a flat panel with a dark frame, the commodity band, and a small crisp code
function drawCargoFace(c, x0, y0, w, h, col, id, kind, top) {
  c.save(); c.translate(x0, y0); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  c.fillStyle = '#a0a8af'; c.fillRect(0, 0, w, h);   // light paint, flat (no ribs: no surface textures, Лёша 18.12); reads in a shut hold
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10); c.fillRect(0, 0, 10, h); c.fillRect(w - 10, 0, 10, h);
  if (top) { c.strokeStyle = 'rgba(227,176,33,.8)'; c.lineWidth = 5; c.strokeRect(26, 26, w - 52, h - 52); c.restore(); return; }
  c.fillStyle = col; c.fillRect(10, 40, w - 20, 30); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(10, 40, w - 20, 3);
  c.fillStyle = '#F3F1EC'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  if (kind === 'door') {
    c.font = '700 18px ' + FT; c.fillText('ФВ-9 · ФИЛЬТРЫ ВОДЫ', 18, 63);
    c.fillStyle = 'rgba(11,15,19,.55)'; c.fillRect(14, 92, 116, 40); c.fillStyle = '#F3F1EC';
    c.font = '700 30px ' + FM; c.fillText(id, 22, 123);
    c.fillStyle = '#1d232a'; c.font = '500 14px ' + FM; c.fillText('8 ЕГ · 6 100 кг', 18, 178); c.fillText('СТ-400 → КОВШ', 18, 198);
    for (let i = 0; i < 30; i++) { c.fillStyle = i % 3 ? '#1d232a' : 'rgba(29,35,42,.4)'; c.fillRect(160 + i * 2.6, 100, (i * 7) % 3 + 1, 30); }
    c.fillStyle = '#e3b021'; c.fillRect(10, h - 28, w - 20, 8);
  } else { c.font = '700 18px ' + FT; c.fillText(kind || 'ФВ-9', 18, 63); c.font = '700 26px ' + FM; c.fillStyle = 'rgba(29,35,42,.75)'; c.fillText(id, 18, 120); }
  c.restore();
}
// bake parts into one geometry; each part is [geometry, matrix, uv] where uv is a swatch [col,row] or a function (vertex, u, v) => [u, v]
function bakeParts(parts) {
  let nv = 0, ni = 0; for (const [g] of parts) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint16Array(ni);
  const v = V(), nm = new T.Matrix3(); let vo = 0, io = 0;
  for (const [g, M, U] of parts) {
    nm.getNormalMatrix(M); const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); pos.set([v.x, v.y, v.z], (vo + i) * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3);
      const r = typeof U === 'function' ? U(i, UV.getX(i), UV.getY(i)) : [(U[0] + .5) * CATLAS.T / CATLAS.W, 1 - (U[1] + .5) * CATLAS.T / CATLAS.H];
      uv.set(r, (vo + i) * 2);
    }
    for (let t = 0; t < g.index.count; t++) idx[io++] = vo + g.index.getX(t);
    vo += P.count;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  out.setIndex(new T.BufferAttribute(idx, 1)); out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
function cargoBox(g, s, col, id, doorSide, sub) {
  const A = catlas(), k = A.n++, tile = (j) => { const q = k * 3 + j; return [q % 8, Math.floor(q / 8)]; };
  const T0 = tile(0), T1 = tile(1), T2 = tile(2);
  (A.jobs = A.jobs || []).push(() => { const c = A.tex.userData.g, t = A.T;
    drawCargoFace(c, T0[0] * t, T0[1] * t, t, t, col, id, 'door'); drawCargoFace(c, T1[0] * t, T1[1] * t, t, t, col, id, sub); drawCargoFace(c, T2[0] * t, T2[1] * t, t, t, col, id, '', true); });
  A.tex.redraw();
  const M = (x, y, z, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion(), V(sx, sy, sz));
  // the body: faces +x,-x,+y,-y,+z,-z are four vertices each; door face toward doorSide, top tile on +y, side tile elsewhere
  const bg = new T.BoxGeometry(s - .08, s - .08, s - .08), door = doorSide > 0 ? 0 : 1, ins = 3 / A.T;
  const faceTile = (f) => f === door ? T0 : f === 2 ? T2 : T1;
  const parts = [[bg, M(0, s / 2, 0), (i, u, v) => { const t = faceTile(i >> 2); const uu = ins + u * (1 - 2 * ins), vv = ins + v * (1 - 2 * ins); return [(t[0] + uu) * A.T / A.W, 1 - (t[1] + 1 - vv) * A.T / A.H]; }]];
  const e = .09, h = s / 2 - e / 2, unit = new T.BoxGeometry(1, 1, 1);
  for (const a of [-1, 1]) for (const c2 of [-1, 1]) {
    parts.push([unit, M(0, s / 2 + a * h, c2 * h, s, e, e), CSW.frame], [unit, M(a * h, s / 2 + c2 * h, 0, e, e, s), CSW.frame], [unit, M(a * h, s / 2, c2 * h, e, s, e), CSW.frame]);
  }
  for (const y of [e / 2, s - e / 2]) for (const z of [-h, h]) for (const x of [-h, h]) parts.push([unit, M(x, y, z, .15, .12, .15), CSW.node]);
  parts.push([new T.CylinderGeometry(.32, .34, .04, 24), M(0, s + .02, 0), CSW.plate]);
  const b = new T.Mesh(bakeParts(parts), A.mat); b.castShadow = b.receiveShadow = true; b.userData.cargoBody = true; g.add(b);
  const ring = new T.Mesh(new T.TorusGeometry(.33, .012, 6, 32), glow(0x63d3d8, 1.6)); ring.rotation.x = Math.PI / 2; ring.position.y = s + .045; g.add(ring);
  return { b, mats: [A.mat], ring };
}
function makeContainer(id, col, side) {
  const g = new T.Group();
  const { b, mats, ring } = cargoBox(g, CB, col, id, side, 'ФВ-9');
  // the electronic seal on the door face: a lock module with a status light and a tiny log screen
  const seal = new T.Group(); seal.position.set(side * (CB / 2 + .01), 1.05, .42); seal.rotation.y = side * Math.PI / 2; g.add(seal);
  const broken = id === SEAL_BROKEN;
  box(.2, .28, .06, CMAT.frame, 0, 0, 0, seal);
  const scr = screen(seal, .15, .08, 96, 52, (c, w, h) => { c.fillStyle = '#071015'; c.fillRect(0, 0, w, h); c.fillStyle = broken ? '#e2574c' : '#7fd8a0'; c.font = '700 18px ' + FM; c.textBaseline = 'top'; c.fillText(broken ? 'ВСКРЫТА' : 'ЗАМОК', 6, 6); c.font = '500 13px ' + FM; c.fillStyle = '#B7C2CA'; c.fillText('7731-' + id.slice(1), 6, 30); }, V(0, .05, .032), 0);
  const led = broken ? blinker(seal, 0, -.09, .04, 0xe2574c, .7, 0, .1) : lamp(seal, 0, -.09, .04, 0x7fd8a0, .09, 3);
  const hit = new T.Mesh(new T.BoxGeometry(.4, .44, .2), new T.MeshBasicMaterial({ visible: false })); seal.add(hit);
  const c = { id, g, body: b, cond: 1, seal: '7731-' + id, broken, sealHit: hit, mats, ring, scr };
  hit.userData.pick = 'seal:' + id;
  CONT.push(c); return c;
}
// the mag sled: a low frame with glowing grid lines that the crane and the cart carry; containers lock onto it
const SLED_W = 2.1, SLED_L = 4.5;
function sled(g) {
  box(SLED_W, .16, SLED_L, CMAT.frame, 0, .08, 0, g);
  for (const s of [-1, 1]) { box(.08, .06, SLED_L, M.yellow, s * (SLED_W / 2 - .04), .19, 0, g); box(SLED_W, .06, .08, M.yellow, 0, .19, s * (SLED_L / 2 - .04), g); }
  const gl = box(SLED_W - .3, .01, SLED_L - .3, glow(0x63d3d8, .9), 0, .165, 0, g); gl.castShadow = false;
  box(SLED_W - .2, .02, SLED_L - .2, CMAT.frame, 0, .17, 0, g);
}
const PAL = [];
function makePallet(k, ids, cols, side) {
  const g = new T.Group(); sled(g);
  const cs = ids.map((id, i) => { const c = makeContainer(id, cols[i], side); c.g.position.set(0, .2, i ? 1.08 : -1.08); g.add(c.g); return c; });
  const p = { k, g, cs, where: 'stack' };
  PAL.push(p); return p;
}
// outbound: sled 0 (А114/А115) and sled 1 (А116/А117). Backhaul: two sleds of spent cartridges
makePallet(0, ['А114', 'А115'], ['#b5502f', '#2f8a86'], -1);
makePallet(1, ['А116', 'А117'], ['#c99a2a', '#3d6aa0'], 1);
const BACK = [];
function makeBackPallet(k) {
  const g = new T.Group(); sled(g);
  for (const z of [-1.08, 1.08]) { const cg = new T.Group(); cg.position.set(0, .2, z); g.add(cg); cargoBox(cg, 1.8, '#6a737c', 'Б/У', 1, 'КАРТРИДЖИ'); }
  const p = { k, g, cs: [], where: 'port', back: true }; BACK.push(p); return p;
}
makeBackPallet(0); makeBackPallet(1);
// slots: on the hub floor (the stack), in the hold (ship frame)
const STACK = [V(10.4, 0, -1), V(13.8, 0, -1)];
const HOLD = [V(-1.75, 1.9, 5.5), V(1.75, 1.9, 5.5)]; // sleds ride on rails .65 above the hold floor, either side of the central walkway; the cart slides under them
const HUB_DROP = [V(10.4, 0, 9), V(13.8, 0, 9)]; // where the backhaul is set down at the hub
function putAt(p, parent, pos, rotY = 0) { if (p.g.parent) p.g.parent.remove(p.g); parent.add(p.g); p.g.position.copy(pos); p.g.rotation.set(0, rotY, 0); }
PAL.forEach((p, i) => putAt(p, HUB, STACK[i]));
