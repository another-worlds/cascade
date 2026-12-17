// ================= space traffic, the escort flight «Сокол», the story of the run =================
// Built for frame time: every hauler, shuttle and fighter in space is an instance of one of three merged meshes, every
// light out there (nav lights, beacons, strobes, engines, jump flashes, lane buoys, distant traffic) is a point in one
// of three point clouds drawn by one small shader. The whole system is 7 draw calls.
// Lights follow aviation practice: red on the port (left) side, green on starboard, white at the tail, a red beacon
// that blinks, white strobes that flash about every 2 seconds. Lanes are Elite-style access corridors marked by buoys
// whose lights run toward where you're going. Ships jump in and out of the corridors at the lane ends with a flash.
const TRAF = { lanes: [], ships: [], fighters: [], t: 0, chatT: 55, chat: 0, flash: [], im: {}, pts: null, n: 0 };
const ESCORT = { leg: '', done: { out: false, back: false }, list: [], joinedAt: 0 };
const STORY = { ch: 'Фильтры для Ковша', fired: {}, order: [], line: '' };

// ---------- geometry: boxes, cones and tapers merged into one buffer with a colour and a glow channel ----------
const PM = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
function mergeParts(parts) {
  let n = 0;
  const gs = parts.map(p => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); g.applyMatrix4(p.m); n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), emi = new Float32Array(n * 3);
  let o = 0;
  gs.forEach((g, i) => {
    const c = new T.Color(parts[i].col), e = new T.Color(parts[i].emi || 0).multiplyScalar(parts[i].ei || 1), k = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let j = 0; j < k; j++) { col[(o + j) * 3] = c.r; col[(o + j) * 3 + 1] = c.g; col[(o + j) * 3 + 2] = c.b; emi[(o + j) * 3] = e.r; emi[(o + j) * 3 + 1] = e.g; emi[(o + j) * 3 + 2] = e.b; }
    o += k; g.dispose();
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('emi', new T.BufferAttribute(emi, 3));
  g.computeBoundingSphere(); return g;
}
const BX = (w, h, d, x, y, z, col, emi, ei, rx = 0, ry = 0, rz = 0) => ({ geo: new T.BoxGeometry(w, h, d), m: PM(x, y, z, rx, ry, rz), col, emi, ei });
// one hull material for all ships: vertex colours, per-instance livery tint, and a glow channel for windows and nozzles
const trafMat = (() => {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 emi;\nvarying vec3 vEmi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmi = emi;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmi;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEmi;');
  };
  return m;
})();
const LIV = [0xd9822b, 0x3f7f8c, 0xb8b2a6, 0x8c3b2f, 0xe3b021, 0x5a6670, 0x2f5d7a, 0xc9c2b4];
// a long hauler, unit length, nose to +z: a spine of containers between a cab and an engine block (after the big
// freighters in Star Citizen's Hull series and the container spines of The Expanse)
const GEO_HAUL = (() => {
  const r = rng(31), P = [], hull = 0xaeb3b6, dark = 0x2b3036;
  P.push(BX(.07, .07, .86, 0, 0, 0, dark));
  P.push(BX(.24, .15, .15, 0, .01, .44, hull)); P.push({ geo: taper(.2, .12, .08, .7, .6), m: PM(0, .01, .55, 0, Math.PI), col: hull });
  P.push(BX(.19, .025, .006, 0, .045, .5185, 0x10151a, 0xffd9a0, 2.2));          // the bridge windows
  P.push(BX(.26, .2, .13, 0, 0, -.42, hull)); P.push(BX(.27, .03, .14, 0, .085, -.42, 0xe3b021));
  for (const x of [-.075, 0, .075]) { P.push({ geo: new T.CylinderGeometry(.035, .045, .05, 10), m: PM(x, -.02, -.505, Math.PI / 2), col: dark }); P.push(BX(.06, .06, .004, x, -.02, -.532, 0x10151a, 0x7fc8ff, 1.6)); }
  for (const s of [-1, 1]) P.push(BX(.22, .006, .1, s * .22, 0, -.36, 0x3a4048));   // radiators
  for (let z = -.3; z <= .31; z += .1) for (const x of [-.075, .075]) for (const y of [-.05, .05]) {
    if (r() < .14) continue;
    P.push(BX(.095, .085, .092, x, y, z, LIV[Math.floor(r() * LIV.length)]));
  }
  P.push(BX(.012, .012, .72, 0, -.105, -.02, 0x10151a, 0x9fd6ff, .7));             // belly light line
  return mergeParts(P);
})();
// a shuttle, unit length
const GEO_SHUT = (() => {
  const P = [], hull = 0xc9ccce;
  P.push({ geo: taper(.3, .18, .8, .62, .7), m: PM(0, 0, 0, 0, Math.PI), col: hull });
  P.push({ geo: taper(.18, .11, .2, .4, .5), m: PM(0, .005, .5, 0, Math.PI), col: hull });
  P.push(BX(.2, .04, .006, 0, .05, .46, 0x10151a, 0xbfe6ff, 1.6));
  P.push(BX(1.0, .025, .26, 0, -.04, -.12, 0x8b9196)); P.push(BX(1.0, .026, .03, 0, -.04, .0, 0x3f7f8c));
  for (const s of [-1, 1]) P.push(BX(.025, .2, .18, s * .3, .1, -.34, hull, 0, 1, 0, 0, s * .15));
  P.push(BX(.24, .1, .005, 0, 0, -.403, 0x10151a, 0x7fc8ff, 1.8));
  return mergeParts(P);
})();
// a fighter, unit length: a dart with swept wings and twin tails
const GEO_FIGH = (() => {
  const P = [], hull = 0x8d949a;
  P.push({ geo: taper(.15, .1, .74, .5, .55), m: PM(0, 0, 0, 0, Math.PI), col: hull });
  P.push({ geo: new T.ConeGeometry(.045, .2, 8), m: PM(0, 0, .46, Math.PI / 2), col: hull });
  P.push(BX(.075, .055, .2, 0, .06, .16, 0x10151a, 0x7fc8ff, .5));               // the canopy
  for (const s of [-1, 1]) {
    P.push(BX(.46, .018, .16, s * .24, -.01, -.13, hull, 0, 1, 0, s * .5));
    P.push(BX(.2, .02, .03, s * .3, -.002, -.1, 0xe3b021, 0, 1, 0, s * .5));        // the flight's yellow stripe
    P.push(BX(.018, .14, .13, s * .075, .08, -.3, hull, 0, 1, 0, 0, -s * .3));
  }
  P.push(BX(.11, .06, .004, 0, 0, -.372, 0x10151a, 0x9fd6ff, 2.4));
  return mergeParts(P);
})();
const GEO_BUOY = mergeParts([
  { geo: new T.CylinderGeometry(.7, 1.1, 7, 8), m: PM(), col: 0x3a4048 },
  BX(2.8, .25, .6, 0, 1.8, 0, 0xe3b021), BX(.6, .25, 2.8, 0, -1.6, 0, 0x2b3036),
  { geo: new T.CylinderGeometry(.35, .35, 1.2, 8), m: PM(0, 4.1, 0), col: 0x10151a, emi: 0x63d3d8, ei: .8 },
]);

// ---------- points: one tiny shader, a minimum size in pixels so a light stays a light far away ----------
const PTU = { time: { value: 0 }, scale: { value: 600 } };
const _ptv2 = new T.Vector2();
function ptCloud(n, stream, parent) {
  const g = new T.BufferGeometry();
  const at = { position: 3, col: 3, size: 1, ph: 1, rate: 1 }; if (stream) at.dir = 3;
  for (const k in at) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * at[k]), at[k]));
  const m = new T.ShaderMaterial({
    uniforms: PTU, defines: stream ? { STREAM: 1 } : {}, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float time; uniform float scale;
attribute vec3 col; attribute float size; attribute float ph; attribute float rate;
#ifdef STREAM
attribute vec3 dir;
#endif
varying vec3 vC;
void main(){
  vec3 p = position; float b = 1.;
#ifdef STREAM
  float f = fract(time * rate + ph); p += dir * f; b = smoothstep(0., .04, f) * smoothstep(1., .96, f);
#else
  if (rate > 0.) { float f = fract(time * rate + ph); b = .12 + .88 * smoothstep(.18, 0., f); }
#endif
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float px = size * scale / max(-mv.z, .01);
  vC = col * b * clamp(px / 2.2, .3, 1.);
  gl_PointSize = size > 0. ? clamp(px, 2.2, 110.) : 0.;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <logdepthbuf_pars_fragment>
varying vec3 vC;
void main(){
  vec2 d = gl_PointCoord * 2. - 1.; float r = dot(d, d); if (r > 1.) discard;
  float a = exp(-r * 5.) + .7 * exp(-r * 42.);
  gl_FragColor = vec4(vC * a, 1.);
  #include <logdepthbuf_fragment>
}`,
  });
  const p = new T.Points(g, m); p.frustumCulled = false; p.userData.traf = true;
  p.onBeforeRender = (r, s, cam) => {
    const rt = r.getRenderTarget(); const h = rt ? rt.height : r.getDrawingBufferSize(_ptv2).y;
    PTU.scale.value = h / (2 * Math.tan((cam.fov || 60) * Math.PI / 360));
  };
  (parent || scene).add(p);
  return { p, g, n, a: g.attributes, i: 0 };
}
function ptSet(c, i, pos, col, size, ph = 0, rate = 0, dir) {
  c.a.position.setXYZ(i, pos.x, pos.y, pos.z); c.a.col.setXYZ(i, col.r, col.g, col.b); c.a.size.setX(i, size); c.a.ph.setX(i, ph); c.a.rate.setX(i, rate);
  if (dir) c.a.dir.setXYZ(i, dir.x, dir.y, dir.z);
}
const PC = {
  red: new T.Color(0xff3b2e).multiplyScalar(3), green: new T.Color(0x3dff8a).multiplyScalar(2.6), white: new T.Color(0xfff6e8).multiplyScalar(3.2),
  strobe: new T.Color(0xffffff).multiplyScalar(6), eng: new T.Color(0x7fc8ff).multiplyScalar(2.6), engW: new T.Color(0xffd9a8).multiplyScalar(2.2),
  teal: new T.Color(0x63d3d8).multiplyScalar(3), blue: new T.Color(0x6db3c0).multiplyScalar(3.2), amber: new T.Color(0xf0b22e).multiplyScalar(3), flash: new T.Color(0xcfe8ff).multiplyScalar(7), off: new T.Color(0, 0, 0),
};

// ---------- the instanced fleets ----------
function fleet(geo, n) { const im = new T.InstancedMesh(geo, trafMat, n); im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.userData.traf = true; im.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(im); const z = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) { im.setMatrixAt(i, z); im.setColorAt(i, new T.Color(1, 1, 1)); } return im; }
// lane: a → b in `dur` seconds, nose along the lane. type H hauler, S shuttle, F fighter pair. esc: escort fighters.
function lane(type, a, b, dur, ph, size, esc = 0, tint = 0xffffff) {
  const dir = b.clone().sub(a).normalize(), x = V(0, 1, 0).cross(dir).normalize(), y = dir.clone().cross(x);
  const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, dir));
  const L = { type, a, b, dur, ph, size, q, dir, esc, tint: new T.Color(tint) };
  TRAF.lanes.push(L); return L;
}
const _P = (x, y, z) => PORT_AT.clone().add(V(x, y, z));
// hub: two big haulers crossing high over the departure, a shuttle line
lane('H', V(-4200, 600, 1800), V(3800, 150, -2600), 150, .3, 120, 2, 0xffffff);
lane('H', V(-2800, -700, -3600), V(3000, 800, 900), 130, .75, 90, 1, 0xd8e4ec);
lane('S', V(3800, -300, 800), V(-3600, 380, -1900), 55, .05, 24, 0, 0xffffff);
lane('S', V(3800, -300, 800), V(-3600, 380, -1900), 55, .55, 22, 0, 0xe8d8c4);
// the corridor Д-2: traffic both ways on parallel lanes, it streams past while you jump
lane('H', V(520, 140, -1300), V(520, 160, -12600), 170, .15, 100, 1, 0xf0e6d8);
lane('S', V(580, 90, -1300), V(580, 110, -12600), 80, .62, 26, 0, 0xffffff);
lane('H', V(-560, -90, -12600), V(-560, -60, -1300), 190, .4, 110, 2, 0xdfe8ee);
lane('S', V(-520, -130, -12600), V(-520, -100, -1300), 90, .85, 24, 0, 0xe0e6ea);
// the port: a hauler high over the approach, a shuttle, a patrol pair underneath
lane('H', _P(-3600, 600, -1500), _P(3200, 500, 1900), 150, .55, 130, 2, 0xffe9d0);
lane('S', _P(2800, 900, -2600), _P(-2700, 400, 2300), 65, .25, 22, 0, 0xffffff);
lane('F', _P(-1900, -900, 2700), _P(1600, -300, -2700), 45, .1, 12, 0, 0xb8c0c8);

{
  let nH = 0, nS = 0, nF = 2;     // fighters 0 and 1 are our escort
  for (const L of TRAF.lanes) {
    const s = { L, k: 0, pos: V(), g: 1, fi: [] };
    if (L.type === 'H') s.idx = nH++; else if (L.type === 'S') s.idx = nS++; else { s.fi.push(nF++, nF++); }
    if (L.type !== 'F') for (let e = 0; e < L.esc; e++) s.fi.push(nF++);
    TRAF.ships.push(s);
  }
  TRAF.im.H = fleet(GEO_HAUL, nH); TRAF.im.S = fleet(GEO_SHUT, nS); TRAF.im.F = fleet(GEO_FIGH, nF);
  TRAF.nF = nF;
  for (const s of TRAF.ships) { const im = TRAF.im[s.L.type]; if (s.L.type !== 'F') im.setColorAt(s.idx, s.L.tint); for (const f of s.fi) TRAF.im.F.setColorAt(f, s.L.type === 'F' ? s.L.tint : new T.Color(0xc4ccd2)); }
  TRAF.im.F.setColorAt(0, new T.Color(1, 1, 1)); TRAF.im.F.setColorAt(1, new T.Color(1, 1, 1));
  for (const k in TRAF.im) if (TRAF.im[k].instanceColor) TRAF.im[k].instanceColor.needsUpdate = true;
  TRAF.pts = ptCloud(320, false);
}

// ---------- lane buoys: departure from dock 2, the corridor Д-2 both sides, the approach to the port ----------
{
  const list = [];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) list.push({ p: V(s * 62, 9, -230 - i * 105), c: PC.blue, ph: -i * .09 });
  for (let i = 0; i < 24; i++) {
    const u = i / 23, z = lerp(-1500, -12500, u), y = lerp(9, 49, (z + 700) / -12200);
    for (const s of [-1, 1]) list.push({ p: V(s * 240, y, z), c: PC.teal, ph: -i * .07 });
  }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) list.push({ p: _P(s * 70, 9, 1050 - i * 150), c: PC.amber, ph: -i * .09 });
  const im = new T.InstancedMesh(GEO_BUOY, trafMat, list.length); im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.userData.traf = true;
  const m = new T.Matrix4();
  list.forEach((b, i) => { m.makeTranslation(b.p.x, b.p.y, b.p.z); im.setMatrixAt(i, m); });
  scene.add(im); TRAF.im.B = im;
  const c = ptCloud(list.length * 2, false);
  list.forEach((b, i) => { ptSet(c, i * 2, b.p.clone().add(V(0, 4.9, 0)), b.c, 7, b.ph, .5); ptSet(c, i * 2 + 1, b.p.clone().add(V(0, -3.8, 0)), PC.red, 2.2, 0, 0); });
  TRAF.buoys = c; TRAF.nBuoy = list.length;
}
// ---------- far traffic: rivers of engine lights across the sky, moved by the shader alone ----------
{
  const rivers = [
    { a: V(-19000, 2400, -9000), b: V(16000, 900, -14000), n: 150, dur: 420, c: PC.engW },
    { a: V(14000, -3500, 8000), b: V(-12000, 4200, -16000), n: 120, dur: 520, c: PC.eng },
    { a: V(-6000, 6000, 17000), b: V(9000, -1500, -18000), n: 130, dur: 600, c: PC.engW },
    { a: V(18000, 1200, 6000), b: V(-17000, -2600, 9000), n: 90, dur: 380, c: new T.Color(0xffb07a).multiplyScalar(2) },
  ];
  const N = rivers.reduce((s, r) => s + r.n, 0), c = ptCloud(N, true, sky), r = rng(77);
  let i = 0;
  for (const R of rivers) {
    const d = R.b.clone().sub(R.a), side = d.clone().cross(V(0, 1, 0)).normalize();
    for (let k = 0; k < R.n; k++, i++) {
      const off = side.clone().multiplyScalar((r() - .5) * 900).add(V(0, (r() - .5) * 500, 0));
      const tint = r() < .08 ? (r() < .5 ? PC.red : PC.green) : R.c;
      ptSet(c, i, R.a.clone().add(off), tint, 26 + r() * 30, r(), 1 / (R.dur * (.85 + r() * .3)), d);
    }
  }
  TRAF.far = c;
}

// ---------- the escort flight «Сокол»: two fighters in a delta with you at its tail ----------
// Offsets are ship-local (the nose is -z): ahead and to both sides, so you see them through the canopy.
ESCORT.list = [V(-30, 9, -75), V(34, 2, -60)].map((off, i) => ({ i, off, side: i ? 1 : -1, st: 'off', rel: V(), relV: V(), pos: V(), vel: V(), q: new T.Quaternion(), bank: 0, t: 0 }));
const _fq = new T.Quaternion(), _fr = new T.Quaternion(), _fh = new T.Quaternion(), _fm = new T.Matrix4(), _fx = V(), _fy = V(), _fz = V(), _fs = V(), _fv = V(), _fw = V();
function shipW(v, out) { return out.copy(v).applyQuaternion(SHIP.quaternion).add(SHIP.position); }
function shipL(w, out) { return out.copy(w).sub(SHIP.position).applyQuaternion(_fq.copy(SHIP.quaternion).invert()); }
function faceAlong(q, fwdW, upW, roll) {
  _fz.copy(fwdW).normalize(); _fx.copy(upW).cross(_fz); if (_fx.lengthSq() < 1e-6) _fx.set(1, 0, 0); _fx.normalize(); _fy.copy(_fz).cross(_fx);
  q.setFromRotationMatrix(_fm.makeBasis(_fx, _fy, _fz)); if (roll) q.multiply(_fr.setFromAxisAngle(V(0, 0, 1), roll));   // own scratch: q may be _fq
  return q;
}
function escortWant() {
  if (S.clamped || S.beam || SNAP) return '';
  const dHub = SHIP.position.distanceTo(V(0, 9, 0)), dPort = SHIP.position.distanceTo(PORT_AT);
  // «Сокол» is the station's patrol: it flies with K-12 only inside its patrol border (PATROL_R from СТ-400, 06j). Out, it turns
  // back at the border; home, it meets the ship there. The pirates know the border and wait past it (DECISIONS.md, 4).
  if (S.trip === 'out' && S.loading >= 3 && !S.landed) { if (dHub < 380 || dHub > PATROL_R) return ''; return 'out'; }
  if (S.trip === 'back' && !S.docked) { if (dPort < 750 || dHub > PATROL_R || (S.corDone.back && !S.cor && dHub < 2600)) return ''; return 'back'; }
  return '';
}
function escortTick(dt) {
  const want = escortWant();
  if (want && want !== ESCORT.leg && !ESCORT.done[want]) {          // the flight joins from behind and to the sides
    ESCORT.leg = want; ESCORT.joinedAt = now;
    for (const e of ESCORT.list) { e.st = 'join'; e.rel.copy(e.off).add(V(e.side * 380, 140, 620)); e.relV.set(0, 0, 0); e.t = 0; faceAlong(e.q, V(0, 0, -1).applyQuaternion(SHIP.quaternion), V(0, 1, 0).applyQuaternion(SHIP.quaternion), 0); }
  } else if (!want && ESCORT.leg) {                                   // arrival: they break up and away
    ESCORT.done[ESCORT.leg] = true; ESCORT.leg = '';
    for (const e of ESCORT.list) if (e.st !== 'off') { e.st = 'leave'; e.t = 0; e.vel.copy(SH.vel); }
  }
  const up = _fw.set(0, 1, 0).applyQuaternion(SHIP.quaternion), shipF = V(0, 0, -1).applyQuaternion(SHIP.quaternion);
  for (const e of ESCORT.list) {
    e.t += dt;
    if (e.st === 'off') continue;
    if (e.st === 'leave') {
      const peel = shipF.clone().multiplyScalar(.6).add(V(e.side, .55, 0).applyQuaternion(SHIP.quaternion)).normalize();
      e.vel.addScaledVector(peel, dt * 70); e.pos.addScaledVector(e.vel, dt);
      e.bank = lerp(e.bank, e.side * 1.1, 1 - Math.exp(-dt * 2));
      faceAlong(e.q, e.vel.lengthSq() > 1 ? e.vel : shipF, up, e.bank);
      if (e.t > 14) e.st = 'off';
      continue;
    }
    // no 'engage' any more: the pirates strike past the patrol border, where the escort has already turned back (06j)
    const tgt = _fv.copy(e.off).add(V(Math.sin(now * .37 + e.i * 2) * 2.5, Math.sin(now * .53 + e.i) * 1.6, Math.sin(now * .21 + e.i) * 3));
    const k = e.st === 'join' ? .32 : 1.1;
    if (e.st === 'join' && e.rel.distanceTo(e.off) < 9) e.st = 'form';
    e.relV.addScaledVector(_fs.copy(tgt).sub(e.rel).multiplyScalar(k).addScaledVector(e.relV, -2 * Math.sqrt(k)), dt);
    if (e.relV.length() > 420) e.relV.setLength(420);
    e.rel.addScaledVector(e.relV, dt);
    shipW(e.rel, e.pos);
    e.bank = lerp(e.bank, clamp(e.relV.x * .015, -.8, .8), 1 - Math.exp(-dt * 3));
    const head = _fs.copy(e.relV).applyQuaternion(SHIP.quaternion).add(SH.vel);
    faceAlong(_fh, head.lengthSq() > 25 && e.st !== 'form' ? head : shipF, up, e.bank); e.q.slerp(_fh, 1 - Math.exp(-dt * 5));
  }
}

// ---------- the tick: place every instance, rebuild the light cloud ----------
const _tm = new T.Matrix4(), _tq = new T.Quaternion(), _tp = V(), _tsc = V(), _tl = V(), _ZERO = new T.Matrix4().makeScale(0, 0, 0);
const LIGHTS = {   // unit-length local positions, nose +z: red on the left (+x), green on the right
  H: [[.14, 0, .38, 'red', .028], [-.14, 0, .38, 'green', .028], [0, .06, -.5, 'white', .022], [0, .13, -.05, 'beacon', .03], [.33, 0, -.36, 'strobe', .02], [-.33, 0, -.36, 'strobe', .02], [0, -.02, -.56, 'engine', .28]],
  S: [[.5, -.04, -.12, 'red', .07], [-.5, -.04, -.12, 'green', .07], [0, .2, -.43, 'white', .05], [0, .1, .1, 'beacon', .06], [0, 0, -.45, 'engine', .5]],
  F: [[.46, -.01, -.2, 'red', .09], [-.46, -.01, -.2, 'green', .09], [0, .15, -.36, 'strobe', .07], [0, 0, -.42, 'engine', .55]],
};
function lightOut(c, type, pos, q, L, g, ph) {
  for (const [x, y, z, kind, s] of LIGHTS[type]) {
    if (c.i >= c.n) return;
    _tl.set(x * L, y * L, z * L).applyQuaternion(q).add(pos);
    let col = PC[kind] || PC.white, size = Math.max(s * L, kind === 'engine' ? 3 : 1.4);
    if (kind === 'beacon') col = ((now + ph) % 1.4) < .12 ? PC.red : PC.off;
    else if (kind === 'strobe') col = ((now + ph * 1.7) % 2) < .06 ? PC.strobe : PC.off;
    else if (kind === 'engine') col = type === 'H' ? PC.eng : PC.eng;
    ptSet(c, c.i++, _tl, col, size * g, 0, 0);
  }
}
function trafficTick(dt) {
  TRAF.t += dt; PTU.time.value = now;
  const c = TRAF.pts; c.i = 0;
  const F = TRAF.im.F;
  for (const s of TRAF.ships) {
    const L = s.L, u = now / L.dur + L.ph, k = u - Math.floor(u), T0 = k * L.dur, T1 = (1 - k) * L.dur;
    const g = Math.min(smooth(clamp(T0 / 2.5, 0, 1)), smooth(clamp(T1 / 2.5, 0, 1)));
    s.pos.lerpVectors(L.a, L.b, k);
    // the corridor jump: a flash where it drops in, a flash where it leaves, the hull stretched in between
    if (T0 < 1.2 || T1 < 1.2) { const f = 1 - Math.min(T0, T1) / 1.2; if (c.i < c.n) ptSet(c, c.i++, T0 < 1.2 ? L.a : L.b, PC.flash, L.size * 1.6 * f, 0, 0); }
    if (L.type !== 'F') {
      const im = TRAF.im[L.type];
      if (g < .02) im.setMatrixAt(s.idx, _ZERO);
      else { _tsc.set(L.size * (.25 + .75 * g), L.size * (.25 + .75 * g), L.size * (1 + 5 * (1 - g))); im.setMatrixAt(s.idx, _tm.compose(s.pos, L.q, _tsc)); }
      if (g > .02) lightOut(c, L.type, s.pos, L.q, L.size, g, s.idx * .37);
    }
    // escorts and patrol fighters: offsets around their lead, a slow weave
    s.fi.forEach((fi, j) => {
      const side = j % 2 ? -1 : 1, base = L.type === 'F' ? 1 : L.size / 100;
      _tp.set(side * (L.type === 'F' ? 22 : 95 * base + 30), (L.type === 'F' ? 0 : 18) + Math.sin(now * .6 + fi) * 4, (L.type === 'F' ? -18 * j : 40 * base - 30 * j) + Math.sin(now * .4 + fi) * 6).applyQuaternion(L.q).add(s.pos);
      _tq.copy(L.q).multiply(_fq.setFromAxisAngle(V(0, 0, 1), Math.sin(now * .6 + fi) * .25));
      if (g < .02) F.setMatrixAt(fi, _ZERO); else { _tsc.setScalar(12 * (.25 + .75 * g)); _tsc.z = 12 * (1 + 5 * (1 - g)); F.setMatrixAt(fi, _tm.compose(_tp, _tq, _tsc)); lightOut(c, 'F', _tp.clone(), _tq.clone(), 12, g, fi * .53); }
    });
  }
  // our escort
  escortTick(dt);
  for (const e of ESCORT.list) {
    if (e.st === 'off') { F.setMatrixAt(e.i, _ZERO); continue; }
    _tsc.setScalar(12); F.setMatrixAt(e.i, _tm.compose(e.pos, e.q, _tsc));
    lightOut(c, 'F', e.pos, e.q, 12, 1, e.i * .9);
  }
  for (let i = c.i; i < c.n; i++) c.a.size.setX(i, 0);
  for (const k of ['H', 'S', 'F']) TRAF.im[k].instanceMatrix.needsUpdate = true;
  for (const k of ['position', 'col', 'size']) c.a[k].needsUpdate = true;
  chatterTick(dt);
}

// ---------- the common channel: other crews and their escorts talking, now and then ----------
const CHATTER = [
  'Тягач «Обь», звено «Кречет» с нами. Идём на Ковш вторым эшелоном.',
  'Кречет-1: «Обь», держу правый фланг. Чисто.',
  'Челнок «Лира» на СТ-400: шесть пассажиров, прошу коридор Д-1.',
  'Патруль Ковша: сектор под портом чист, уходим на круг.',
  'Тягач «Северный»: прошёл маяк Д-2. Спасибо звену, дальше сам.',
  'Кречет-2: вижу К-12 с «Соколом». Привет, соседи.',
  'Буксир «Ёрш»: кто потерял контейнер у третьего буя? Мигает, как ёлка.',
];
function chatterTick(dt) {
  if (S.clamped || S.interdict || S.cor) return;
  if ((TRAF.chatT -= dt) > 0) return;
  if (COMMS.q.length || COMMS.cur) { TRAF.chatT = 6; return; }
  let i = TRAF.chat % CHATTER.length; if (i === 5 && !ESCORT.leg) i = 6;
  radio('traf', CHATTER[i]); TRAF.chat++; TRAF.chatT = 50 + (TRAF.chat * 17) % 30;
}

// ---------- the story: a water plant that stopped, a hauler that went missing, a flight to bring you through ----------
const BEATS = [
  { id: 'order', ch: 'Фильтры для Ковша', when: () => S.manifest >= 1, lines: [['hub', 'К-12, заказ вне очереди. На Ковше встала водоочистка, старые фильтры на исходе.']] },
  { id: 'assigned', when: () => S.loading >= 3, lines: [['hub', 'Вчера в Д-2 пропал тягач с водой для Ковша. Даю тебе звено «Сокол», встретит за доком.']] },
  { id: 'join', ch: 'Звено «Сокол»', when: () => ESCORT.leg === 'out', lines: [['esc1', 'К-12, Сокол-1. Я слева, Сокол-2 справа. Иди на маяк.'], ['esc2', 'Сокол-2 на месте.']] },
  { id: 'jump', when: () => S.cor && S.trip === 'out' && ESCORT.leg === 'out', lines: [['esc1', 'Прыгаем вместе. Держу дистанцию.']] },
  { id: 'quiet', when: () => S.cor && S.trip === 'out' && !S.cor.plan && !S.interdict && S.cor.ph === 'travel' && S.cor.u > .2 && !ESCORT.done.out, lines: [['esc2', 'Чисто на всех частотах. Люблю скучные рейсы.']] },
  { id: 'border', when: () => S.trip === 'out' && ESCORT.done.out && !S.landed, lines: [['esc1', 'К-12, граница патруля. Дальше Д-2 не наш сектор, Сокол разворачивается.'], ['esc2', 'Удачи, К-12. Если что, кричи на общем.']] },
  { id: 'ambush', ch: 'Засада в Д-2', ctx: 'fight', when: () => !!S.interdict && S.trip === 'out', lines: [['esc1', 'К-12, слышим глушилку на твоей частоте. За границу нам нельзя. Держись.']] },
  { id: 'clear', when: () => STORY.fired.ambush && !S.interdict && S.intDone.out, lines: [['self', 'Метки уходят с радара. Коридор держит.']] },
  { id: 'portIn', ch: 'Вода для Ковша', when: () => S.trip === 'out' && S.corDone.out && !S.cor, lines: [['self', 'Ковш на радаре. Дошли.']] },
  { id: 'water', when: () => S.after === 2, lines: [['self', 'Водоочистка Ковша снова в работе.']] },
  { id: 'ambush2', ctx: 'fight', when: () => !!S.interdict && S.trip === 'back', lines: [['self', 'Опять глушилка. До границы патруля не дотянули.']] },
  { id: 'home', ch: 'Домой', when: () => ESCORT.leg === 'back', lines: [['esc1', 'К-12, Сокол-1. Ты в нашем секторе, дальше вместе.']] },
  { id: 'homeIn', when: () => S.trip === 'back' && ESCORT.done.back, lines: [['esc1', 'СТ-400 рядом, Сокол уходит. Хорошая работа.'], ['esc2', 'Заходи красиво, мы смотрим.']] },
];
function storyFire(b, quiet) {
  STORY.fired[b.id] = true; STORY.order.push(b.id); if (b.ch) STORY.ch = b.ch;
  if (!quiet) for (const [who, t] of b.lines) radio(who, t, b.ctx);
}
function storyTick() {
  for (const b of BEATS) if (!STORY.fired[b.id] && b.when()) { storyFire(b, false); break; }
}
// after a checkpoint jump: mark what already happened without replaying it on the radio
function storySync() {
  const dHub = SHIP.position.distanceTo(V(0, 9, 0));
  ESCORT.leg = ''; ESCORT.done = { out: S.trip === 'back' || S.landed || !!S.corDone.out || (S.trip === 'out' && dHub > PATROL_R), back: !!S.docked || !!S.corDone.back };
  for (const e of ESCORT.list) e.st = 'off';
  STORY.fired = {}; STORY.order = []; STORY.ch = BEATS[0].ch;
  for (const b of BEATS) if (b.when()) storyFire(b, true);
}
