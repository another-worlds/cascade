// ================= wave 3: on foot with a gun — the arms, the SMG and its sight, the wristband, men with guns =================
// One engine for both boardings (06l drives it): first-person movement in your own body, a hitscan SMG with recoil, spread and
// bloom, a holo sight that shows a picture in picture when you aim, a wristband on the left forearm (Tab), and a small squad
// brain for human pirates (cover, advance, fall back when hurt, fire tokens, bursts, barks on the radio, flinch and fall).
// Copied and adapted from cascade/slices/fps4 (that folder is not touched):
//   arms.js   gun materials with the dimmed viewmodel highlights, side-profile extrusions, gloved hands, the picatinny rail,
//             the SMG (ПП-7) and the holo sight with its lens shader (logarithmic-depth chunks added: this renderer uses them)
//   tactile.js the springs on the gun (position and rotation, sub-stepped)
//   main.js   the viewmodel pass (own scene, own camera, own lights) and the poses: hip, aim, reload, the wrist raised
//   actors.js spread x aim x movement plus bloom, recoil pitch and yaw, hit zones head 2x / legs 0.7x, the stagger, enemy aim
//             error by distance and state, cover picking by samples, two fire tokens, bursts of 2-3
//   pip.js    the wrist computer: forearm, device, a 1024x640 canvas drawn in a 512x320 layout
// From Misha's ref-misha-combat-arcade.html: the trauma-squared camera shake and the red radial hit vignette.

const FGUN = { name: 'ПП-7 «Шмель»', dmg: 17, rpm: 880, mag: 32, spread: .019, recoil: .012, reload: 1.6, zoom: 2, range: 70 };
const FOOT = { on: false, hp: 100, armor: 50, hurtT: 99, ammo: 32, mags: 3, reload: 0, cd: 0, ads: 0, adsWant: false, fire: false, bloom: 0,
  rp: 0, ry: 0, trauma: 0, hitF: 0, hurtYaw: 0, hurtK: 0, mark: 0, markKill: 0, wrist: 0, wristOn: false, black: 0, blackTxt: '', prompt: '',
  shots: 0, hits: 0, kills: 0, taken: 0, tokens: 2, W: null, nav: null, men: [], fov0: 62, down: false, sprint: false, bot: null, flash: 0, slide: 0,
  moveK: 0, emptyT: 0, area: '', seen: new Set() };
const _fa = V(), _fb = V(), _fc = V(), _fd = V(), _fe = new T.Euler(0, 0, 0, 'YXZ'), _fkq = new T.Quaternion(), _fkm = new T.Matrix4();

// ---------- springs (fps4 tactile.js) ----------
// an angle into -pi..pi (JS % keeps the sign, so the usual trick fails for big negative angles)
function fWrap(a) { return a - Math.round(a / (Math.PI * 2)) * Math.PI * 2; }
class FSpring {
  constructor(k, zeta) { this.k = k.clone(); this.z = zeta; this.x = V(); this.v = V(); }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) for (const a of ['x', 'y', 'z']) {
      const k = this.k[a], c = 2 * this.z * Math.sqrt(k);
      this.v[a] += (-k * this.x[a] - c * this.v[a]) * h; this.x[a] += this.v[a] * h;
    }
    return this.x;
  }
}
const FSPR = { pos: new FSpring(V(420, 210, 300), .6), rot: new FSpring(V(190, 380, 300), .5) };

// ---------- the viewmodel: its own scene and camera, drawn over the world after the main pass (fps4 main.js) ----------
const FVM = (() => {
  const vs = new T.Scene(), cam = new T.PerspectiveCamera(56, 16 / 9, .01, 5);
  const key = new T.DirectionalLight(0xfff1e0, .35); key.position.set(.5, 1, .6); vs.add(key);
  const amb = new T.AmbientLight(0x9aa4b0, .32); vs.add(amb);
  const rim = new T.DirectionalLight(0x9fd8ff, .55); rim.position.set(-.8, .4, -1); vs.add(rim);
  const fill = new T.PointLight(0xffa050, 0, 1.5, 2); fill.position.set(.08, -.06, -.62); vs.add(fill);
  const core = new T.Group(); vs.add(core);
  return { scene: vs, cam, key, amb, rim, fill, core, busy: false, gun: null, base: V(), n: 0 };
})();
const FV_SPEC = { d: { value: .1 }, i: { value: 1 }, dd: { value: 1 } };
function fvSpec(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uVmSpecD = FV_SPEC.d; sh.uniforms.uVmSpecI = FV_SPEC.i; sh.uniforms.uVmDiffD = FV_SPEC.dd;
    sh.fragmentShader = 'uniform float uVmSpecD; uniform float uVmSpecI; uniform float uVmDiffD;\n' + sh.fragmentShader.replace('#include <aomap_fragment>', '{ vec3 vmDs = reflectedLight.directSpecular * uVmSpecD; reflectedLight.directSpecular = mix(vec3(dot(vmDs, vec3(0.2126, 0.7152, 0.0722))), vmDs, 0.1); } reflectedLight.indirectSpecular *= uVmSpecI; reflectedLight.directDiffuse *= uVmDiffD;\n#include <aomap_fragment>');
  };
  m.customProgramCacheKey = () => 'vmspec';
  return m;
}
function fvStd(color, rough, metal, extra) { return fvSpec(new T.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal, fog: false, envMapIntensity: metal > .5 ? .9 : rough > .7 ? .22 : .4 }, extra || {}))); }
const FVM_M = {
  poly: fvStd(0x24292d, .52, .05), metal: fvStd(0x2b2f33, .55, .8), steel: fvStd(0x6a7176, .3, .95), dark: fvStd(0x141618, .45, .7),
  orange: fvStd(0xd36a22, .5, .25), rubber: fvStd(0x0f1113, .9, 0), glove: fvStd(0x2b3436, .82, .08), sleeve: fvStd(0x2a3337, .75, .1),
  plate: fvStd(0x8f4a1a, .6, .2), cuff: fvStd(0x121416, .85, .05), cyan: fvStd(0x002830, .5, 0, { emissive: 0x5fe0ff, emissiveIntensity: 2 }),
};
// a side profile [[z, y], ...] extruded across x with a small chamfer (fps4 arms.js side())
function fvSide(pts, th, mat, par, x, bev) {
  const b = Math.min(.002, bev === undefined ? th * .2 : bev);
  const s = new T.Shape(); s.moveTo(-pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(-pts[i][0], pts[i][1]);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(.0005, th - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1, curveSegments: 4 });
  g.translate(0, 0, -(th - 2 * b) / 2); g.rotateY(Math.PI / 2);
  const m = new T.Mesh(g, mat); m.position.x = x || 0; par.add(m); return m;
}
const fvBox = (sx, sy, sz, m, x, y, z, p) => { const o = new T.Mesh(new T.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); p.add(o); return o; };
const fvCyl = (r0, r1, l, m, x, y, z, p, seg) => { const g = new T.CylinderGeometry(r0, r1, l, seg || 14); g.rotateX(Math.PI / 2); const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const fvGrp = (p, x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); p.add(g); return g; };
function fvRail(p, y, z0, z1, w) {
  fvBox(w || .022, .006, z1 - z0, FVM_M.dark, 0, y - .003, (z0 + z1) / 2, p);
  for (let z = z0 + .004; z < z1; z += .01) fvBox((w || .022) + .002, .004, .005, FVM_M.dark, 0, y + .002, z, p);
}
// a gloved hand and the sleeve, the station's orange plate on the cuff (fps4 hand())
function fvHand(p, x, y, z, rx, ry, len) {
  const M_ = FVM_M, g = fvGrp(p, x, y, z); g.rotation.set(rx || 0, ry || 0, 0);
  fvSide([[-.045, -.035], [.05, -.04], [.055, .03], [.02, .042], [-.05, .032]], .07, M_.glove, g, 0, .008);
  for (let i = 0; i < 4; i++) { fvBox(.012, .016, .02, M_.glove, -.026 + i * .017, .028, -.048, g); fvBox(.011, .014, .016, M_.glove, -.026 + i * .017, .012, -.061, g); }
  fvBox(.016, .014, .03, M_.glove, .05, .012, -.03, g).rotation.y = -.5;
  fvBox(.055, .008, .03, M_.cuff, 0, .04, 0, g);
  fvCyl(.043, .043, .03, M_.cuff, 0, -.004, .065, g);
  fvCyl(.047, .053, len || .4, M_.sleeve, 0, -.012, .08 + (len || .4) / 2, g);
  fvSide([[.1, .035], [.3, .04], [.3, .058], [.1, .052]], .05, M_.plate, g, 0, .004);
  return g;
}
// ---------- the sight: one lens shader, the picture comes from a second camera (fps4 arms.js FR_OPTIC, holo reticle) ----------
const FOPT_VS = `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv; varying vec3 vView;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`;
const FOPT_FS = `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vUv; varying vec3 vView;
uniform sampler2D tFeed; uniform float uOn; uniform float uAsp; uniform float uGlass;
void main(){
  #include <logdepthbuf_fragment>
  vec2 p = vUv * 2.0 - 1.0; float r = length(p);
  float edge = max(abs(p.x), abs(p.y));
  float mask = 1.0 - smoothstep(0.9, 1.0, edge);
  vec2 dir = p / max(r, 1e-4); float ca = smoothstep(0.5, 1.0, r) * 0.003;
  vec3 feed = vec3(texture2D(tFeed, vUv + dir * ca).r, texture2D(tFeed, vUv).g, texture2D(tFeed, vUv - dir * ca).b) * 1.12;
  vec3 glass = vec3(0.03, 0.06, 0.08) + vec3(0.25, 0.45, 0.5) * pow(1.0 - abs(dot(normalize(vView), vec3(0.0, 0.0, -1.0))), 3.0) * 0.4;
  vec3 col = mix(glass, feed, uOn);
  vec2 q = p * vec2(uAsp, 1.0); float d = length(q);
  float ret = smoothstep(0.035, 0.016, d) * 2.4 + smoothstep(0.013, 0.0, abs(d - 0.46)) * 0.9;
  ret += step(abs(q.x), 0.009) * step(0.46, abs(q.y)) * step(abs(q.y), 0.56) + step(abs(q.y), 0.009) * step(0.46, abs(q.x)) * step(abs(q.x), 0.56);
  vec3 rc = vec3(1.0, 0.3, 0.18);
  col += rc * ret * (0.35 + 0.65 * uOn);
  col *= mask;
  gl_FragColor = vec4(col, mix(0.55, 1.0, uOn) * mask);
  if (uGlass > 0.5) gl_FragColor = vec4(glass * 0.3 + rc * ret * (0.35 + 0.65 * uOn), clamp(0.06 + ret * 0.8, 0.0, 1.0) * mask);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
const FOPT = (() => {
  const rt = TEST ? null : new T.WebGLRenderTarget(384, 384, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true });
  const mat = new T.ShaderMaterial({ vertexShader: FOPT_VS, fragmentShader: FOPT_FS, transparent: true, depthWrite: true, toneMapped: true, fog: false,
    uniforms: { tFeed: { value: rt ? rt.texture : null }, uOn: { value: 0 }, uAsp: { value: .038 / .044 }, uGlass: { value: 0 } } });
  const cam = new T.PerspectiveCamera(20, 1, .08, 900);
  return { rt, mat, cam, n: 0 };
})();
// the ПП-7 with the holo sight, both hands on it (fps4 buildSmg + OPTICS.holo, the sight fixed on the rail)
(function fvBuildSmg() {
  const M_ = FVM_M, root = fvGrp(FVM.core), g = fvGrp(root), o = { g: root, body: g };
  fvSide([[.14, .02], [-.2, .02], [-.215, .032], [-.215, .074], [.12, .074], [.145, .058]], .044, M_.metal, g, 0, .004);
  fvSide([[.06, .02], [.02, .02], [.012, -.03], [.03, -.1], [.072, -.104], [.085, -.09], [.072, 0]], .032, M_.poly, g, 0, .005);
  fvSide([[-.03, .022], [-.2, .022], [-.2, -.008], [-.18, -.02], [-.06, -.02], [-.03, -.008]], .05, M_.poly, g, 0, .005);
  for (let i = 0; i < 7; i++) fvBox(.052, .004, .008, M_.rubber, 0, -.012, -.08 - i * .016, g);
  const tg = new T.Mesh(new T.TorusGeometry(.022, .0035, 5, 14, Math.PI), M_.poly); tg.position.set(0, .018, -.005); tg.rotation.set(0, Math.PI / 2, Math.PI); g.add(tg);
  fvRail(g, .074, -.2, .11, .024);
  fvCyl(.016, .016, .08, M_.dark, 0, .05, -.255, g, 16); fvCyl(.009, .009, .03, M_.steel, 0, .05, -.3, g, 12);
  for (const x of [-.012, .012]) fvCyl(.004, .004, .22, M_.steel, x, .045, .25, g, 8);
  fvSide([[.37, 0], [.35, 0], [.35, .085], [.37, .085]], .044, M_.rubber, g, 0, .004);
  const mag = fvGrp(g); fvSide([[-.03, .02], [-.068, .02], [-.082, -.12], [-.044, -.124]], .026, M_.poly, mag, 0, .003); fvBox(.03, .01, .045, M_.orange, 0, -.124, -.063, mag).rotation.x = -.1;
  o.mag = mag;
  fvBox(.002, .016, .07, M_.dark, -.0222, .05, -.02, g);
  const bolt = fvGrp(g); fvBox(.006, .012, .05, M_.steel, -.021, .05, -.02, bolt); fvBox(.016, .008, .008, M_.steel, -.03, .05, 0, bolt); o.bolt = bolt;
  fvSide([[.1, .074], [.085, .074], [.087, .092], [.1, .092]], .02, M_.dark, g, 0, .001);
  // the holo sight on the rail at z -0.03: open frame, posts, hood, the lens plane carries the shader
  const op = fvGrp(g, 0, .077, -.03);
  fvSide([[.04, 0], [-.045, 0], [-.045, .008], [.04, .008]], .034, M_.metal, op, 0, .0015);
  fvSide([[.026, .006], [-.045, .006], [-.045, .03], [.026, .03]], .03, M_.metal, op, 0, .002);
  for (const x of [-.0205, .0205]) fvSide([[.026, .029], [.014, .029], [.014, .081], [.026, .081]], .002, M_.metal, op, x, .0006);
  for (const x of [-.0185, .0185]) fvSide([[-.032, .029], [-.045, .029], [-.045, .077], [-.036, .081], [-.032, .077]], .0025, M_.dark, op, x, .0008);
  fvBox(.046, .004, .071, M_.metal, 0, .082, -.0095, op); fvBox(.04, .004, .013, M_.dark, 0, .03, -.0385, op);
  const lens = new T.Mesh(new T.PlaneGeometry(.038, .044), FOPT.mat); lens.position.set(0, .055, .02); op.add(lens); o.lens = lens;
  // the ammo counter on the back of the receiver (fps4 rearInd), redrawn when the count changes
  o.ind = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#05090c'; c.fillRect(0, 0, w, h); c.fillStyle = FOOT.ammo > 8 ? '#5fe0ff' : '#ff6a4a'; c.font = '700 44px ' + FM; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(FOOT.ammo), w / 2, h / 2 + 2); c.textAlign = 'left'; });
  { const m = new T.Mesh(new T.PlaneGeometry(.03, .016), new T.MeshBasicMaterial({ map: o.ind, toneMapped: false, fog: false })); m.position.set(0, .05, .146); g.add(m); }
  o.muzzle = new T.Object3D(); o.muzzle.position.set(0, .05, -.315); g.add(o.muzzle);
  fvHand(g, 0, -.04, .07, .25, 0, .38);
  fvHand(g, -.012, -.03, -.14, -.15, .25, .4);
  // the flash at the muzzle, lit only for a frame
  o.flash = new T.Sprite(new T.SpriteMaterial({ map: sprite, color: new T.Color(0xffb060).multiplyScalar(3), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
  o.flash.position.set(0, .05, -.34); o.flash.scale.set(.09, .09, 1); o.flash.visible = false; g.add(o.flash);
  // hip and aim: the sight's window centred on the eye at 17 cm (fps4: -(railY + y), -(relief) - (opticZ + lens.z))
  o.hip = V(.17, -.19, -.4); o.ads = V(0, -(.077 + .055), -.17 - (-.03 + .02));
  root.position.copy(o.hip);
  FVM.gun = o;
})();
// the wrist computer on the left forearm (fps4 pip.js), up on Tab
(function fvBuildWrist() {
  const M_ = FVM_M, wr = fvGrp(FVM.core, -.1, -.42, -.3); wr.rotation.set(.95, .35, .18); wr.visible = false;
  const fa = fvGrp(wr);
  fvCyl(.036, .042, .42, M_.sleeve, 0, -.03, .16, fa); fvCyl(.044, .046, .05, M_.dark, 0, -.03, -.04, fa);
  fvBox(.075, .06, .09, M_.glove, 0, -.03, -.11, fa);
  for (let i = 0; i < 4; i++) fvBox(.016, .03, .05, M_.glove, -.027 + i * .018, -.045, -.17, fa);
  fvBox(.024, .026, .05, M_.glove, .04, -.03, -.12, fa).rotation.y = .5;
  fvBox(.088, .02, .132, M_.dark, 0, .026, .06, fa);
  for (const zz of [-.012, .132]) { const st = fvCyl(.05, .05, .022, M_.cuff, 0, -.012, zz, fa); st.scale.set(1.02, .9, 1); fvBox(.06, .006, .022, M_.dark, 0, .03, zz, fa); }
  const tex = canvasTex(1024, 640, (c, w, h) => footWristDraw(c, w, h));
  const ws = new T.Mesh(new T.PlaneGeometry(.118, .074), new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }));
  ws.rotation.x = -Math.PI / 2; ws.rotation.z = Math.PI / 2; ws.position.set(0, .043, .06); fa.add(ws);
  const led = new T.Mesh(new T.BoxGeometry(.008, .004, .008), M_.cyan); led.position.set(.055, .044, .15); fa.add(led);
  FVM.wrist = { g: wr, tex, led, t: 0 };
})();
FVM.core.traverse(o => { if (o.isMesh) o.frustumCulled = false; });

// ---------- the wrist face: body and armour, magazines, the plan of where you are, what you carry ----------
function footWristDraw(c, w, h) {
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.fillStyle = '#04080b'; c.fillRect(0, 0, 512, 320);
  c.strokeStyle = 'rgba(95,224,255,0.25)'; c.lineWidth = 2; c.strokeRect(4, 4, 504, 312);
  const hk = FOOT.hp / 100, col = hk > .6 ? '#7fd8a0' : hk > .3 ? '#e8c46a' : '#ff6a5a';
  c.globalAlpha = .85; c.fillStyle = col;
  c.beginPath(); c.arc(70, 46, 16, 0, 7); c.fill(); c.fillRect(50, 66, 40, 70); c.fillRect(30, 68, 16, 62); c.fillRect(94, 68, 16, 62); c.fillRect(52, 140, 16, 72); c.fillRect(72, 140, 16, 72);
  c.globalAlpha = 1; c.strokeStyle = '#5fe0ff'; c.lineWidth = 3; c.strokeRect(47, 63, 46, 76 * FOOT.armor / 50 + .01);
  c.font = '600 17px ' + FM; c.fillStyle = '#9fdcef';
  c.fillText('ЗДОРОВЬЕ ' + Math.ceil(FOOT.hp), 16, 240); c.fillText('БРОНЯ ' + Math.ceil(FOOT.armor), 16, 262);
  c.fillText(FGUN.name, 140, 28);
  let x = 140; for (let i = 0; i < FOOT.mags; i++) { c.fillStyle = '#d7ecf5'; c.fillRect(x, 40, 10, 18); x += 14; }
  c.fillStyle = '#ffc080'; c.fillText(FOOT.ammo + ' в магазине', x + 8, 54);
  // the plan of the current arena (06l gives the rooms), you, the pirates you have seen, the loot
  let plan = null; if (FOOT.on) try { plan = bdPlan(); } catch (e) { plan = null; }   // drawn once at load too, before 06l exists
  if (plan) {
    const ox = 140, oy = 74, W_ = 360, H_ = 200, sx = W_ / (plan.x1 - plan.x0), sz = H_ / (plan.z1 - plan.z0), s = Math.min(sx, sz);
    const mp = (px, pz) => [ox + (px - plan.x0) * s, oy + (pz - plan.z0) * s];
    c.strokeStyle = 'rgba(95,224,255,0.55)'; c.lineWidth = 1.5;
    for (const r of plan.rooms) { const a = mp(r[0], r[1]), b = mp(r[2], r[3]); c.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    for (const l of plan.loot) { const q = mp(l.x, l.z); c.fillStyle = '#7fd8a0'; c.fillRect(q[0] - 3, q[1] - 3, 6, 6); }
    for (const m of FOOT.men) { if (m.st === 'off' || !FOOT.seen.has(m)) continue; const q = mp(m.lx, m.lz); c.fillStyle = m.st === 'down' ? '#5f6b70' : m.st === 'yield' ? '#e8c46a' : '#ff6a5a'; c.beginPath(); c.arc(q[0], q[1], 3.5, 0, 7); c.fill(); }
    const me = mp(plan.mx, plan.mz); c.fillStyle = '#ffa040'; c.beginPath(); c.arc(me[0], me[1], 4, 0, 7); c.fill();
    c.strokeStyle = '#ffa040'; c.beginPath(); c.moveTo(me[0], me[1]); c.lineTo(me[0] - Math.sin(P.yaw) * 12, me[1] - Math.cos(P.yaw) * 12); c.stroke();
    c.font = '600 14px ' + FM; c.fillStyle = '#5f8796'; c.fillText(plan.name, 140, 296);
  }
  c.font = '600 14px ' + FM; c.fillStyle = '#9fdcef';
  let lt = ''; if (FOOT.on) try { lt = bdLootLine(); } catch (e) { lt = ''; } if (lt) c.fillText(lt, 16, 296);
  c.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- the on-screen layer: ammo, health, hit marker, the red vignette, the black of a knock-out (DOM, 20-24 px) ----------
const FHUD = (() => {
  if (TEST || typeof document === 'undefined') return null;
  const stage = canvas.parentElement || document.body;
  const mk = (css, html) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;pointer-events:none;' + css; if (html) d.innerHTML = html; stage.appendChild(d); return d; };
  const font = 'font:600 22px "IBM Plex Mono",monospace;color:#f3f1ec;text-shadow:0 1px 3px rgba(0,0,0,.8);';
  const H_ = {
    vig: mk('inset:0;opacity:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(160,10,0,.75) 100%)'),
    dir: mk('left:50%;top:50%;width:220px;height:220px;margin:-110px 0 0 -110px;opacity:0;border-radius:50%;border-top:6px solid rgba(255,70,40,.9)'),
    mark: mk('left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;opacity:0;background:linear-gradient(45deg,transparent 45%,#fff 45%,#fff 55%,transparent 55%),linear-gradient(-45deg,transparent 45%,#fff 45%,#fff 55%,transparent 55%)'),
    ammo: mk('right:24px;bottom:24px;text-align:right;' + font),
    hp: mk('left:50%;bottom:22px;transform:translateX(-50%);text-align:center;' + font + 'font-size:20px'),
    prompt: mk('left:50%;top:calc(50% + 46px);transform:translateX(-50%);background:rgba(11,15,21,.6);padding:4px 12px;border-radius:3px;white-space:nowrap;' + font + 'font-size:21px;font-family:"IBM Plex Sans Condensed",sans-serif'),
    black: mk('inset:0;opacity:0;background:#000;display:grid;place-items:center;' + font + 'font-size:24px;font-family:"IBM Plex Sans Condensed",sans-serif;text-align:center'),
    t: 0, key: '',
  };
  H_.ammo.hidden = H_.hp.hidden = H_.prompt.hidden = true;
  return H_;
})();
function footHud(dt) {
  if (!FHUD) return;
  const H_ = FHUD, on = FOOT.on;
  H_.vig.style.opacity = on ? Math.min(1, FOOT.hitF * .9 + (1 - FOOT.hp / 100) * .35) : 0;
  H_.dir.style.opacity = on ? FOOT.hurtK : 0; H_.dir.style.transform = 'rotate(' + (-FOOT.hurtYaw) + 'rad)';
  H_.mark.style.opacity = FOOT.mark > 0 ? 1 : 0; H_.mark.style.filter = FOOT.markKill > 0 ? 'drop-shadow(0 0 3px #ff4020) brightness(1.4) sepia(1) hue-rotate(-40deg) saturate(6)' : '';
  H_.black.style.opacity = FOOT.black; H_.black.style.display = FOOT.black > .01 ? 'grid' : 'none';
  if ((H_.t -= dt) > 0) return; H_.t = .066;
  H_.ammo.hidden = H_.hp.hidden = !on;
  const key = [on, FOOT.ammo, FOOT.mags, FOOT.reload > 0, Math.ceil(FOOT.hp), Math.ceil(FOOT.armor), FOOT.prompt, FOOT.blackTxt].join('|');
  if (key === H_.key) return; H_.key = key;
  H_.ammo.innerHTML = '<div style="font-size:20px;color:#b9c2c9">' + FGUN.name + '</div><b style="font-size:24px">' + (FOOT.reload > 0 ? 'перезарядка' : FOOT.ammo + ' / ' + FOOT.mags * FGUN.mag) + '</b>';
  const bar = (k, c) => '<span style="display:inline-block;width:160px;height:8px;background:rgba(255,255,255,.15);vertical-align:middle;margin:0 8px"><i style="display:block;height:100%;width:' + Math.round(k * 100) + '%;background:' + c + '"></i></span>';
  H_.hp.innerHTML = 'ЗДОРОВЬЕ' + bar(FOOT.hp / 100, FOOT.hp > 30 ? '#7fd8a0' : '#ff6a5a') + Math.ceil(FOOT.hp) + '&nbsp;&nbsp;БРОНЯ' + bar(FOOT.armor / 50, '#5fe0ff') + Math.ceil(FOOT.armor);
  H_.prompt.hidden = !FOOT.prompt; H_.prompt.textContent = FOOT.prompt;
  H_.black.textContent = FOOT.blackTxt;
  $('cross').style.opacity = on && FOOT.ads > .5 ? 0 : '';
}

// ---------- world queries: walls are the walk boxes (06l builds them, FOOT.W per frame) ----------
// first blocker along o + d t for t in [0, max]
function footRay(o, d, max) {
  let best = max; const W = FOOT.W; if (!W) return best;
  for (const b of W.B) {
    let t0 = 0, t1 = best, hit = true;
    for (let a = 0; a < 3 && hit; a++) {
      const oo = a === 0 ? o.x - b.o.x : a === 1 ? o.y - b.o.y : o.z - b.o.z, dd = a === 0 ? d.x : a === 1 ? d.y : d.z;
      const lo = a === 0 ? b.x0 : a === 1 ? b.y0 : b.z0, hi = a === 0 ? b.x1 : a === 1 ? b.y1 : b.z1;
      if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) hit = false; continue; }
      let ta = (lo - oo) / dd, tb = (hi - oo) / dd; if (ta > tb) { const s = ta; ta = tb; tb = s; }
      if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) hit = false;
    }
    if (hit && t0 < best) best = t0;
  }
  return best;
}
function footTry(pos, dx, dz, W) {
  const nx = pos.x + dx, nz = pos.z + dz, h = floorAt(W, nx, nz, pos.y);
  if (h === null || blockedAt(W, nx, nz, h)) return false;
  pos.x = nx; pos.z = nz; return true;
}
function footRayCyl(o, d, cx, cz, r, y0, y1) {
  const ox = o.x - cx, oz = o.z - cz, a = d.x * d.x + d.z * d.z; if (a < 1e-9) return -1;
  const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, disc = b * b - a * c; if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / a; if (t < 0) return -1;
  const y = o.y + d.y * t; return y >= y0 && y <= y1 ? t : -1;
}
function footRaySph(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
  if (disc < 0) return -1; const t = -b - Math.sqrt(disc); return t >= 0 ? t : -1;
}

// ---------- effects in the world: tracers (one line set), impacts and puffs (sprites, drawn by the glow pass in 06h) ----------
const FFX = (() => {
  const N = 24, pos = new Float32Array(N * 6), col = new Float32Array(N * 6), g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const line = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
  line.frustumCulled = false; line.userData.perfPool = true; line.visible = false; scene.add(line);
  const trc = Array.from({ length: N }, () => ({ a: V(), b: V(), t: 1, c: new T.Color() }));
  const spr = Array.from({ length: 14 }, () => { const s = lamp(scene, 0, -9999, 0, 0xffc890, .3, 3); s.visible = false; s.userData.perfPool = true; return { s, t: 1, dur: .2, size: .3 }; });
  return { line, pos, col, trc, i: 0, spr, j: 0 };
})();
function footTracer(a, b, c) { const t = FFX.trc[FFX.i = (FFX.i + 1) % FFX.trc.length]; t.a.copy(a); t.b.copy(b); t.t = 0; t.c.set(c); }
function footPuff(p, c, size, dur) { const s = FFX.spr[FFX.j = (FFX.j + 1) % FFX.spr.length]; s.s.position.copy(p); s.s.material.color.set(c).multiplyScalar(3); s.t = 0; s.dur = dur; s.size = size; s.s.visible = true; }
function footFxTick(dt) {
  let any = false; const P_ = FFX.pos, C_ = FFX.col;
  FFX.trc.forEach((t, i) => {
    t.t += dt; const k = Math.max(0, 1 - t.t / .07), o = i * 6;
    if (k > 0) { any = true; const u = Math.min(1, t.t / .05); P_[o] = lerp(t.a.x, t.b.x, u * .6); P_[o + 1] = lerp(t.a.y, t.b.y, u * .6); P_[o + 2] = lerp(t.a.z, t.b.z, u * .6); P_[o + 3] = t.b.x; P_[o + 4] = t.b.y; P_[o + 5] = t.b.z; }
    else for (let q = 0; q < 6; q++) P_[o + q] = 0;
    for (let q = 0; q < 2; q++) { C_[o + q * 3] = t.c.r * k * 2; C_[o + q * 3 + 1] = t.c.g * k * 2; C_[o + q * 3 + 2] = t.c.b * k * 2; }
  });
  FFX.line.visible = any; if (any) { FFX.line.geometry.attributes.position.needsUpdate = true; FFX.line.geometry.attributes.color.needsUpdate = true; }
  for (const s of FFX.spr) if (s.s.visible) { s.t += dt; const u = s.t / s.dur; if (u >= 1) { s.s.visible = false; s.s.position.y = -9999; } else { const z = s.size * (.6 + u); s.s.scale.set(z, z, 1); s.s.material.opacity = 1 - u; } }
}
function footSfx(n, pos) {
  if (!A.ctx) return;
  if (pos) { A.dst = mkPan(A.ctx, pos); A.dst.connect(A.bus); }
  try {
    if (n === 'smg') { burst(.07, 2400, .2, 'bandpass', 0, 1.2); tone(220, 70, .09, 'square', .06); burst(.05, 6000, .05, 'highpass', .01); }
    else if (n === 'foe') { burst(.09, 1500, .16, 'bandpass', 0, 1.4); tone(160, 60, .12, 'sawtooth', .05); }
    else if (n === 'crack') { burst(.04, 5200, .1, 'highpass'); }
    else if (n === 'hitme') { tone(120, 50, .25, 'sine', .35); burst(.12, 900, .2, 'lowpass'); }
    else if (n === 'hitthem') { burst(.05, 1100, .15, 'bandpass', 0, 3); tone(900, 700, .03, 'square', .03); }
    else if (n === 'ric') { tone(2600, 1500, .12, 'sine', .04); burst(.05, 4200, .06, 'highpass'); }
    else if (n === 'empty') { tone(1900, 1900, .02, 'square', .05); }
    else if (n === 'reload') { burst(.05, 2200, .12, 'bandpass', 0, 3); tone(500, 300, .05, 'square', .04, .5); burst(.06, 1800, .15, 'bandpass', .9, 3); tone(700, 900, .05, 'square', .05, 1.3); }
    else if (n === 'wrist') { tone(1500, 2100, .06, 'sine', .05); }
    else if (n === 'body') { tone(110, 50, .35, 'sine', .4); burst(.25, 400, .3, 'lowpass', .1); }
    else if (n === 'cut') { burst(.4, 3200, .1, 'bandpass', 0, 4); tone(1800, 1600, .4, 'sawtooth', .015); }
  } finally { A.dst = null; }
}

// ---------- you: walking with a gun, the gun itself ----------
function footEnter(pos, yaw, pitch) {
  if (!FOOT.on) FOOT.fov0 = camera.fov;
  FOOT.on = true; FOOT.down = false; P.mode = 'foot'; P.pos.copy(pos); P.yaw = yaw; P.pitch = pitch === undefined ? -.05 : pitch; P.v.set(0, 0, 0);
  FOOT.ads = 0; FOOT.adsWant = false; FOOT.fire = false; FOOT.wristOn = false; FOOT.rp = FOOT.ry = 0;
  FVM.gun.g.position.set(.17, -.6, -.3); play('locker');
}
function footExit() {
  if (!FOOT.on) return;
  FOOT.on = false; FOOT.fire = false; FOOT.adsWant = false; FOOT.ads = 0; FOOT.wristOn = false; FVM.wrist.g.visible = false;
  camera.fov = FOOT.fov0 || 62; camera.updateProjectionMatrix();
  if (!TEST) $('cross').style.opacity = '';
}
function footReset(full) {
  FOOT.hp = 100; FOOT.armor = 50; FOOT.hurtT = 99; FOOT.reload = 0; FOOT.cd = 0; FOOT.hitF = 0; FOOT.trauma = 0; FOOT.hurtK = 0; FOOT.down = false;
  if (full) { FOOT.ammo = FGUN.mag; FOOT.mags = 3; FOOT.shots = FOOT.hits = FOOT.kills = FOOT.taken = 0; FOOT.seen.clear(); }
  FVM.gun.ind.redraw();
}
function footInput() {
  const B_ = FOOT.bot;
  if (B_) return B_;
  return { f: (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), s: (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), run: !!(K.ShiftLeft || K.ShiftRight) };
}
function footMove(dt) {
  const I = footInput(), W = FOOT.W;
  FOOT.sprint = I.run && I.f > 0 && FOOT.ads < .3 && FOOT.reload <= 0;
  const sp = FOOT.sprint ? 5.0 : FOOT.ads > .5 ? 1.9 : 3.3;
  const fw = _fa.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), rt = _fb.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const want = fw.multiplyScalar(I.f).add(rt.multiplyScalar(I.s)); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(sp);
  P.v.lerp(want, 1 - Math.exp(-dt * 10));
  if (!W) return;
  const dx = P.v.x * dt, dz = P.v.z * dt;
  if (!footTry(P.pos, dx, dz, W)) { if (!footTry(P.pos, dx, 0, W)) P.v.x = 0; if (!footTry(P.pos, 0, dz, W)) P.v.z = 0; }
  const h = floorAt(W, P.pos.x, P.pos.z, P.pos.y); if (h !== null) P.pos.y = lerp(P.pos.y, h, 1 - Math.exp(-dt * 14));
  const v = Math.hypot(P.v.x, P.v.z); FOOT.moveK = v / 3.3;
  P.bob += v * dt * 2.2; P.step += v * dt; if (P.step > 1.5) { P.step = 0; play('step'); }
}
function footCamera(dt) {
  const k = Math.min(1, FOOT.moveK);
  camera.position.set(P.pos.x, P.pos.y + EYE + Math.sin(P.bob * 2) * .025 * k * (1 - FOOT.ads * .7), P.pos.z);
  FOOT.rp *= Math.exp(-dt * 9); FOOT.ry *= Math.exp(-dt * 9);
  const tr = FOOT.trauma * FOOT.trauma * .035;   // trauma squared (Misha's ref)
  _fe.set(P.pitch + FOOT.rp + (Math.random() - .5) * tr, P.yaw + FOOT.ry + (Math.random() - .5) * tr, (Math.random() - .5) * tr * .6 - FSPR.rot.x.z * .03, 'YXZ');
  camera.quaternion.setFromEuler(_fe);
  const fov = (FOOT.fov0 || 62) - 10 * smooth(FOOT.ads);
  if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position); camera.updateMatrixWorld();
}
// one shot: spread from aim, movement and bloom (fps4 G.fire), the first thing hit along the ray
function footShoot() {
  const moving = Math.min(1, FOOT.moveK), ads = FOOT.ads > .6;
  const spread = FGUN.spread * (ads ? .45 : 1) * (1 + moving * .22) * (FOOT.wristOn ? 2 : 1) + FOOT.bloom;
  FOOT.bloom = Math.min(.05, FOOT.bloom + FGUN.recoil * .25);
  const o = _fa.copy(camera.position), d = _fb.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const r = spread * Math.sqrt(Math.random()), ph = Math.random() * Math.PI * 2;
  const ux = _fc.set(1, 0, 0).applyQuaternion(camera.quaternion), uy = _fd.set(0, 1, 0).applyQuaternion(camera.quaternion);
  d.addScaledVector(ux, Math.cos(ph) * r).addScaledVector(uy, Math.sin(ph) * r).normalize();
  let t = footRay(o, d, FGUN.range), man = null, zone = '';
  for (const m of FOOT.men) {
    if (m.st === 'off' || !m.g.visible) continue;
    if (m.st === 'down') continue;
    const hy = m.pos.y, th = footRaySph(o, d, _fe2.set(m.pos.x, hy + 1.62, m.pos.z), .17);
    if (th >= 0 && th < t) { t = th; man = m; zone = 'head'; }
    const tt = footRayCyl(o, d, m.pos.x, m.pos.z, .27, hy + .92, hy + 1.5); if (tt >= 0 && tt < t) { t = tt; man = m; zone = 'torso'; }
    const tl = footRayCyl(o, d, m.pos.x, m.pos.z, .22, hy, hy + .92); if (tl >= 0 && tl < t) { t = tl; man = m; zone = 'legs'; }
    // a near miss frightens (suppression)
    _fe3.copy(m.pos).setY(hy + 1.4).sub(o); const along = _fe3.dot(d);
    if (along > 0 && along < t && _fe3.addScaledVector(d, -along).length() < 1.6) { m.supp = 1.6; }
  }
  const hit = _fe4.copy(o).addScaledVector(d, t);
  FVM.gun.muzzle.updateWorldMatrix(true, false); const mz = FVM.gun.muzzle.getWorldPosition(_fe5); footVmToWorld(mz);
  footTracer(mz, hit, 0xffd080);
  if (man) fmHit(man, zone, FGUN.dmg, hit);
  else if (t < FGUN.range) { footPuff(hit, 0xffc890, .28, .18); if (Math.random() < .25) footSfx('ric', hit); }
  for (const m of FOOT.men) if (m.st !== 'off' && m.st !== 'down' && m.pos.distanceTo(P.pos) < 16) fmHear(m);
  FOOT.shots++;
}
const _fe2 = V(), _fe3 = V(), _fe4 = V(), _fe5 = V();
// a point in viewmodel space (the vm camera sits at the eye) to the world
function footVmToWorld(p) { return p.applyMatrix4(camera.matrixWorld); }
function footGunTick(dt) {
  FOOT.cd -= dt; FOOT.bloom = Math.max(0, FOOT.bloom - dt * .09); FOOT.flash = Math.max(0, FOOT.flash - dt);
  FOOT.slide = Math.max(0, FOOT.slide - dt * 14);
  if (FOOT.reload > 0) {
    FOOT.reload -= dt;
    if (FOOT.reload <= 0) { FOOT.reload = 0; FOOT.ammo = FGUN.mag; FOOT.mags--; FVM.gun.ind.redraw(); }
    return;
  }
  if (!FOOT.fire || FOOT.cd > 0 || FOOT.sprint) return;
  if (FOOT.ammo <= 0) { if (FOOT.mags > 0) footReload(); else if ((FOOT.emptyT -= dt) <= 0) { FOOT.emptyT = .4; footSfx('empty'); say('Патроны кончились'); } return; }
  FOOT.cd += 60 / FGUN.rpm; FOOT.ammo--; FVM.gun.ind.redraw();
  footShoot();
  // recoil: the view kicks up and a little sideways, part of it stays (fps4 recoilPitch / recoilYaw)
  const ads = FOOT.ads > .6;
  FOOT.rp += FGUN.recoil * (ads ? .7 : 1); FOOT.ry += (Math.random() - .45) * FGUN.recoil * .5; P.pitch = clamp(P.pitch + FGUN.recoil * .22, -1.45, 1.45);
  const k = ads ? .55 : 1, r = Math.random();
  FSPR.pos.v.z += .9 * k; FSPR.rot.v.x += 5.5 * k; FSPR.rot.v.y += (r - .5) * 3 * k; FSPR.rot.v.z += (r - .5) * 3 * 1.4 * k;
  FOOT.flash = .045; FOOT.slide = 1; FOOT.trauma = Math.min(1, FOOT.trauma + .025);
  footSfx('smg');
  if (FOOT.ammo === 0 && FOOT.mags > 0) footReload();
}
function footReload() {
  if (FOOT.reload > 0 || FOOT.ammo >= FGUN.mag) return;
  if (FOOT.mags <= 0) { footSfx('empty'); return say('Запасных магазинов нет. Магазин можно снять с пирата: E'); }
  FOOT.reload = FGUN.reload; footSfx('reload');
}
// you get hit: the vest takes most of it while it lasts
function footHurt(dmg, from) {
  if (!FOOT.on || FOOT.down) return;
  const a = Math.min(FOOT.armor, dmg * .7); FOOT.armor -= a; FOOT.hp -= dmg - a; FOOT.taken += dmg;
  FOOT.hurtT = 0; FOOT.hitF = Math.min(1, FOOT.hitF + .35); FOOT.trauma = Math.min(1, FOOT.trauma + .3); FOOT.hurtK = 1;
  if (from) { const dx = from.x - P.pos.x, dz = from.z - P.pos.z; FOOT.hurtYaw = Math.atan2(-dx, -dz) - P.yaw; }
  footSfx('hitme');
  if (FOOT.hp <= 0) { FOOT.hp = 0; FOOT.down = true; FOOT.fire = false; bdEvent('ko'); }
}
function footTick(dt) {
  if (!FOOT.on) return;
  if (!FOOT.down) footMove(dt); else P.v.multiplyScalar(Math.exp(-dt * 8));
  const wantAds = FOOT.adsWant && !FOOT.sprint && FOOT.reload <= 0 && !FOOT.wristOn && !FOOT.down;
  FOOT.ads = clamp(FOOT.ads + (wantAds ? 1 : -1) * dt / .18, 0, 1);
  FOOT.wrist = clamp(FOOT.wrist + (FOOT.wristOn ? 1 : -1) * dt / .2, 0, 1);
  if (!FOOT.down) footGunTick(dt);
  FOOT.hurtT += dt; FOOT.hitF = Math.max(0, FOOT.hitF - dt * 1.6); FOOT.hurtK = Math.max(0, FOOT.hurtK - dt * 1.2);
  FOOT.trauma = Math.max(0, FOOT.trauma - dt * .9); FOOT.mark = Math.max(0, FOOT.mark - dt); FOOT.markKill = Math.max(0, FOOT.markKill - dt);
  if (FOOT.hurtT > 6 && FOOT.hp < 100 && !FOOT.down) FOOT.hp = Math.min(100, FOOT.hp + dt * 2.5);
  footCamera(dt);
  footVmTick(dt);
}
// the gun's pose: hip or aim, sprint, reload, the wrist up; springs on top (fps4 main.js place())
function footVmTick(dt) {
  const o = FVM.gun, k = smooth(FOOT.ads), bobA = Math.min(1, FOOT.moveK);
  const tgt = _fa.copy(o.hip).lerp(o.ads, k);
  let rx = 0, ry = 0, rz = 0;
  tgt.y += Math.sin(P.bob * 2) * .008 * bobA * (1 - k * .7); tgt.x += Math.sin(P.bob) * .01 * bobA * (1 - k * .7);
  if (FOOT.sprint) { tgt.x -= .05; tgt.y -= .06; tgt.z += .04; ry = .6; rx = -.25; }
  if (FOOT.reload > 0) { const u = clamp(1 - FOOT.reload / FGUN.reload, 0, 1), s = Math.sin(u * Math.PI); rx += .35 * s; rz = -.5 * s; tgt.y -= .05 * s; o.mag.position.y = -.12 * Math.sin(clamp(u * 1.6, 0, 1) * Math.PI); }
  else o.mag.position.y = 0;
  if (FOOT.wrist > 0) { const w = smooth(FOOT.wrist), hw = Math.sin(now * 1.7) * .5 + Math.sin(now * 2.9) * .5; tgt.x += .06 * w; tgt.y -= (.088 + hw * .006) * w; rz -= .36 * w; rx -= .1 * w; }
  if (FOOT.down) tgt.y -= .5;
  o.g.position.lerp(tgt, 1 - Math.exp(-dt * 16));
  FVM.base.x = lerp(FVM.base.x, rx, 1 - Math.exp(-dt * 12)); FVM.base.y = lerp(FVM.base.y, ry, 1 - Math.exp(-dt * 10)); FVM.base.z = lerp(FVM.base.z, rz, 1 - Math.exp(-dt * 10));
  const sp = FSPR.pos.step(dt), sr = FSPR.rot.step(dt), ak = FOOT.ads > .5 ? .5 : 1;
  o.g.position.x += sp.x * .1 * ak; o.g.position.y += sp.y * .1 * ak; o.g.position.z += sp.z * .2;
  o.g.rotation.set(FVM.base.x + sr.x * .12 * ak, FVM.base.y + sr.y * .12 * ak, FVM.base.z + sr.z * .12, 'XYZ');
  o.bolt.position.z = Math.sin(Math.min(1, FOOT.slide) * Math.PI) * .028;
  o.flash.visible = FOOT.flash > 0; if (o.flash.visible) { const s = .06 + Math.random() * .06; o.flash.scale.set(s, s, 1); o.flash.material.rotation = Math.random() * 6; }
  FVM.fill.intensity = FOOT.flash > 0 ? 2.5 : 0;
  FOPT.mat.uniforms.uOn.value = smooth(clamp((FOOT.ads - .4) / .6, 0, 1));
  FOPT.mat.uniforms.uGlass.value = FGUN.zoom <= 1.5 ? 1 : 0;
  // the wrist: from below into view, the screen redrawn 8 times a second while up
  const W = FVM.wrist, wk = 1 - Math.exp(-dt * 12);
  W.g.visible = FOOT.wrist > .01;
  W.g.position.y = lerp(W.g.position.y, FOOT.wristOn ? -.085 + Math.sin(now * 1.3) * .003 : -.42, wk);
  W.g.position.x = lerp(W.g.position.x, FOOT.wristOn ? -.13 : -.1, wk);
  W.g.rotation.x = lerp(W.g.rotation.x, FOOT.wristOn ? 1.2 : .95, wk);
  if (FOOT.wristOn && (W.t -= dt) <= 0) { W.t = .125; W.tex.redraw(); }
  W.led.material.emissiveIntensity = 1 + Math.sin(now * 6);
}
// the second pass: the sight's picture (every other frame while it is up), then the arms and the gun over the world
function footVmRender(r) {
  const tgt = r.getRenderTarget(), ac = r.autoClear;
  const o = FVM.gun;
  if (FOPT.rt && FOOT.ads > .05 && (++FOPT.n & 1)) {
    const C_ = FOPT.cam; C_.position.copy(camera.position); C_.quaternion.copy(camera.quaternion);
    C_.fov = 2 * Math.atan(.022 / .17) * 180 / Math.PI / FGUN.zoom; C_.aspect = 1; C_.updateProjectionMatrix(); C_.updateMatrixWorld();
    r.setRenderTarget(FOPT.rt); r.autoClear = true; r.render(scene, C_);
  }
  r.setRenderTarget(tgt); r.autoClear = false; r.clearDepth();
  FVM.cam.aspect = camera.aspect; FVM.cam.updateProjectionMatrix();
  if (!FVM.scene.environment && scene.environment) FVM.scene.environment = scene.environment;
  r.render(FVM.scene, FVM.cam);
  r.autoClear = ac;
}
if (!TEST && renderer) {
  scene.onAfterRender = (r, s, cam) => {
    if (cam !== camera || !FOOT.on || FVM.busy) return;
    FVM.busy = true; try { footVmRender(r); } finally { FVM.busy = false; }
  };
}

// ---------- the men: human pirates on foot ----------
// A body of blocks in vertex colours (the traffic material's shader), each limb its own mesh so it can move:
// legs swing, the gun arm follows the aim, the torso flinches, the whole body falls; hands go up to surrender.
function fmMat() { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .12 }); m.onBeforeCompile = trafMat.onBeforeCompile; return m; }
function fmMake(def) {
  const mat = fmMat(), g = new T.Group(); g.visible = false; scene.add(g);
  const mesh = (parts, par) => { const m = new T.Mesh(mergeParts(parts), mat); m.userData.bd = 1; m.castShadow = false; par.add(m); return m; };
  const c = def.col, d = 0x2a2a28, skin = def.skin || 0xb08a6e;
  const hips = new T.Group(); hips.position.y = .93; g.add(hips);
  const legL = new T.Group(), legR = new T.Group(); legL.position.set(-.11, 0, 0); legR.position.set(.11, 0, 0); hips.add(legL, legR);
  for (const L of [legL, legR]) mesh([BX(.16, .5, .18, 0, -.25, 0, def.pants || 0x3a3d38), BX(.15, .45, .16, 0, -.68, .01, def.pants || 0x3a3d38), BX(.17, .12, .28, 0, -.88, -.04, d)], L);
  const torso = new T.Group(); hips.add(torso);
  mesh([BX(.42, .56, .25, 0, .3, 0, c), BX(.44, .3, .27, 0, .38, 0, def.vest || 0x4a4f44), BX(.46, .07, .28, 0, .03, 0, d), BX(.12, .12, .12, 0, .62, 0, skin), BX(.08, .14, .04, .12, .36, -.15, def.patch || 0x8a4a2a)], torso);
  const head = new T.Group(); head.position.set(0, .62, 0); torso.add(head);
  const hp = [BX(.21, .24, .23, 0, .13, 0, skin), BX(.17, .03, .02, 0, .15, -.118, 0x15120f, def.eye || 0, 1.5)];
  if (def.hat === 'helmet') hp.push(BX(.26, .14, .28, 0, .27, .01, def.hatc || 0x5d6b4f));
  else if (def.hat === 'cap') hp.push(BX(.24, .08, .25, 0, .27, 0, def.hatc || 0x8a4a2a), BX(.22, .02, .1, 0, .24, -.15, def.hatc || 0x8a4a2a));
  else if (def.hat === 'hood') hp.push(BX(.27, .2, .28, 0, .2, .03, def.hatc || 0x3a3d38));
  else hp.push(BX(.23, .06, .25, 0, .27, 0, 0x2a2420));
  mesh(hp, head);
  const armR = new T.Group(); armR.position.set(.25, .5, 0); torso.add(armR);
  mesh([BX(.12, .3, .13, 0, -.13, 0, c), BX(.11, .1, .3, 0, -.28, -.13, c), BX(.09, .09, .09, 0, -.28, -.31, 0x2b3436),
    BX(.06, .1, .52, -.08, -.22, -.42, 0x1c1e20), BX(.05, .14, .05, -.08, -.32, -.3, 0x1c1e20), BX(.04, .04, .14, -.08, -.18, -.74, 0x2b2f33)], armR);
  const armL = new T.Group(); armL.position.set(-.25, .5, 0); torso.add(armL);
  mesh([BX(.12, .3, .13, 0, -.13, 0, c), BX(.11, .1, .34, .05, -.3, -.15, c), BX(.09, .09, .09, .08, -.3, -.34, 0x2b3436)], armL);
  return Object.assign({}, def, { g, mat, hips, legL, legR, torso, head, armR, armL, pos: g.position, yaw: 0, hp: def.hp0, st: 'off', alert: false, sees: false, seeT: 0,
    lastSeen: V(), lastSeenAt: -99, path: [], goalN: -1, reT: 0, burst: 0, burstT: 0, fireCd: 1, token: false, bursts: 0, reloadT: 0, supp: 0, panic: 0,
    flinch: 0, hitF: 0, fall: 0, fallDir: 1, wph: 0, spd: 0, stuck: 0, moveYaw: 0, aimP: 0, barkT: -99, retreated: false, post: -1, idle: 'stand', zones: ['tug'], mag: 1, lx: 0, lz: 0 });
}
const FM_LINES = {
  spot: ['Вон он! Гость пришёл!', 'Контакт! Он здесь!', 'Вижу его, вижу!'],
  hurt: ['А-а, зацепило!', 'Попал, гад!', 'Меня задели!'],
  reload: ['Перезаряжаю!', 'Пустой! Прикрой!'],
  retreat: ['Отхожу! Прикройте!', 'Назад, назад, не вытяну!'],
  flank: ['Обхожу его!', 'Иду в обход!'],
  down: ['{n} лежит!', '{n} готов! Он нас по одному…'],
  hear: ['Стрельба! К шлюзу!', 'Слышали? Это у шлюза!'],
  yield: ['Всё, всё, не стреляй! Сдаюсь!', 'Бросил! Бросил ствол! Не стреляй!'],
};
const FM_BARK = { t: -99 };
function fmBark(m, kind, force) {
  if (!m.who || m.st === 'down' || m.st === 'off') return;
  if (!force && (now - FM_BARK.t < 2.2 || now - m.barkT < 5 || COMMS.q.length >= 2)) return;
  const L = FM_LINES[kind]; if (!L) return;
  let s = L[Math.floor(Math.random() * L.length)];
  if (kind === 'down') { const dn = FOOT.men.find(q => q.st === 'down' && q.downAt > now - 1.5); s = s.replace('{n}', dn ? dn.name : 'Наш'); }
  FM_BARK.t = now; m.barkT = now; radio(m.who, s);
}
function fmAlert(m, why, from) {
  if (m.st === 'down' || m.st === 'off' || m.st === 'yield') return;
  const was = m.alert; m.alert = true;
  // raised by a mate on the radio: he says where the intruder was, so the man goes there and not to a stale point (before
  // ПВ-033 П0 nobody set it and the help ran to the world's origin)
  if (why === 'radio' && from && from.lastSeenAt > m.lastSeenAt) { m.lastSeen.copy(from.lastSeen); m.lastSeenAt = from.lastSeenAt; }
  if (m.st === 'idle' || m.st === 'goto') { m.st = 'fight'; m.reT = 0; m.fireCd = .4 + Math.random() * .6; }
  if (!was) { fmBark(m, why === 'hear' ? 'hear' : 'spot'); for (const o of FOOT.men) if (o !== m && o.st !== 'off' && o.st !== 'down' && !o.alert && o.pos.distanceTo(m.pos) < 14) later(.6 + Math.random(), () => fmAlert(o, 'radio', m)); }
}
function fmHear(m) { if (!m.alert) { m.lastSeen.copy(P.pos); m.lastSeenAt = now - 3; fmAlert(m, 'hear'); } }
function fmSee(m) {
  if (!FOOT.on || FOOT.down) return false;
  const e = _fa.set(m.pos.x, m.pos.y + 1.55, m.pos.z), t = _fb.set(P.pos.x, P.pos.y + 1.5, P.pos.z), d = e.distanceTo(t);
  if (d > 26) return false;
  const dir = _fc.copy(t).sub(e).divideScalar(d);
  const dot = -Math.sin(m.yaw) * dir.x - Math.cos(m.yaw) * dir.z;
  if (dot < (m.alert ? -.2 : .35) && d > 2.5) return false;
  return footRay(e, dir, d) >= d - .05;
}
// the nav graph (06l): nodes {w: world point, zone, cover}, adj lists; shortest paths by Dijkstra
function fmNear(p, zones) {
  const N = FOOT.nav; let best = -1, bd = 1e9;
  for (let i = 0; i < N.nodes.length; i++) { const n = N.nodes[i]; if (zones && !zones.includes(n.zone)) continue; const d = n.w.distanceTo(p) + Math.abs(n.w.y - p.y) * 4; if (d < bd && fmClear(p, n.w)) { bd = d; best = i; } }
  if (best < 0) for (let i = 0; i < N.nodes.length; i++) { const n = N.nodes[i]; if (zones && !zones.includes(n.zone)) continue; const d = n.w.distanceTo(p); if (d < bd) { bd = d; best = i; } }
  return best;
}
function fmClear(a, b) {
  const W = FOOT.W; if (!W) return true; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .3);
  for (let i = 1; i < n; i++) { const u = i / n, x = lerp(a.x, b.x, u), z = lerp(a.z, b.z, u), h = floorAt(W, x, z, a.y); if (h === null || blockedAt(W, x, z, h)) return false; }
  return true;
}
function fmPath(from, to) {
  const N = FOOT.nav, n = N.nodes.length, dist = new Array(n).fill(1e9), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
  dist[from] = 0;
  for (;;) {
    let u = -1, bd = 1e9; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0 || u === to) break; done[u] = true;
    for (const v of N.adj[u]) { const d = dist[u] + N.nodes[u].w.distanceTo(N.nodes[v].w); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
  }
  if (dist[to] >= 1e9) return null;
  const p = []; for (let v = to; v >= 0; v = prev[v]) p.unshift(v); return p;
}
function fmGo(m, goal) {
  if (goal < 0) return;
  const s = fmNear(m.pos, m.zones); const p = s >= 0 ? fmPath(s, goal) : null;
  m.path = p || []; m.goalN = goal; m.stuck = 0;
  if (m.path.length > 1 && m.pos.distanceTo(FOOT.nav.nodes[m.path[0]].w) < 1.2 && fmClear(m.pos, FOOT.nav.nodes[m.path[1]].w)) m.path.shift();
}
// where to stand: a node that sees you, behind cover, 5-11 m off, not where a mate is going; or, hurt, one that does not see you
function fmPick(m, retreat) {
  const N = FOOT.nav; let best = -1, bs = -1e9; const pe = _fb.set(P.pos.x, P.pos.y + 1.5, P.pos.z);
  for (let i = 0; i < N.nodes.length; i++) {
    const n = N.nodes[i]; if (!m.zones.includes(n.zone)) continue;
    const d = n.w.distanceTo(P.pos); let s = Math.random() * 2;
    const e = _fa.copy(n.w).setY(n.w.y + 1.5), dir = _fc.copy(pe).sub(e), dl = dir.length(); dir.divideScalar(dl || 1);
    const los = FOOT.on && footRay(e, dir, dl) >= dl - .05;
    if (retreat) s += (los ? -14 : 6) + Math.min(d, 14) * .8;
    else s += (los ? 10 : -4) - Math.abs(d - 8) * .9 + (n.cover ? 6 : 0);
    if (d < 2.5) s -= 20;
    for (const o of FOOT.men) if (o !== m && o.st !== 'down' && o.st !== 'off' && o.goalN === i) s -= 12;
    s -= m.pos.distanceTo(n.w) * .25;
    if (s > bs) { bs = s; best = i; }
  }
  if (best >= 0 && best !== m.goalN) { if (!retreat && Math.random() < .25) fmBark(m, 'flank'); fmGo(m, best); }
}
function fmMove(m, dt, speed) {
  const N = FOOT.nav, W = FOOT.W;
  if (!m.path.length || !W) { m.spd = lerp(m.spd, 0, 1 - Math.exp(-dt * 8)); return true; }
  const n = N.nodes[m.path[0]].w, dx = n.x - m.pos.x, dz = n.z - m.pos.z, d = Math.hypot(dx, dz);
  if (d < .3) { m.path.shift(); return !m.path.length; }
  const sx = dx / d * speed * dt, sz = dz / d * speed * dt, x0 = m.pos.x, z0 = m.pos.z;
  if (!footTry(m.pos, sx, sz, W)) { footTry(m.pos, sx, 0, W); footTry(m.pos, 0, sz, W); }
  const moved = Math.hypot(m.pos.x - x0, m.pos.z - z0);
  if (moved < speed * dt * .3) { if ((m.stuck += dt) > 1.2) { m.stuck = 0; m.path.shift(); if (!m.path.length) fmGo(m, m.goalN); } } else m.stuck = 0;
  const h = floorAt(W, m.pos.x, m.pos.z, m.pos.y); if (h !== null) m.pos.y = lerp(m.pos.y, h, 1 - Math.exp(-dt * 12));
  m.spd = lerp(m.spd, moved / Math.max(dt, 1e-4), 1 - Math.exp(-dt * 10)); m.moveYaw = Math.atan2(-dx, -dz);
  return false;
}
// a shot at you: aim error grows with distance, your speed, panic, being suppressed, not having seen you lately (fps4 enemyShoot)
function fmShoot(m) {
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw), o = _fa.set(m.pos.x + .17 * c - .72 * s, m.pos.y + 1.36, m.pos.z - .17 * s - .72 * c);
  const aim = _fb.set(P.pos.x, P.pos.y + 1.0 + Math.random() * .6, P.pos.z), dist = o.distanceTo(aim);
  let err = .03 + dist * .0016;
  err *= 1 + Math.min(1, FOOT.moveK) * .25; if (m.panic > 0) err *= 2.5; if (m.supp > 0) err *= 1.8; if (now - m.lastSeenAt > 1) err *= 1.6; if (m.spd > .5) err *= 1.5;
  const d = _fc.copy(aim).sub(o).normalize();
  d.x += (Math.random() - .5) * 2 * err; d.y += (Math.random() - .5) * 2 * err * .7; d.z += (Math.random() - .5) * 2 * err; d.normalize();
  const tw = footRay(o, d, 60);
  const tp = FOOT.on && !FOOT.down ? footRayCyl(o, d, P.pos.x, P.pos.z, .3, P.pos.y, P.pos.y + 1.8) : -1;
  const end = tp >= 0 && tp < tw ? tp : tw;
  footTracer(o, _fd.copy(o).addScaledVector(d, Math.min(end, 60)), 0xff9a5a);
  footSfx('foe', o);
  if (tp >= 0 && tp < tw) footHurt(m.dmg || 7, m.pos);
  else {
    if (tw < 60) footPuff(_fd, 0xffb080, .22, .15);
    if (FOOT.on) { _fe3.set(P.pos.x, P.pos.y + 1.6, P.pos.z).sub(o); const along = _fe3.dot(d); if (along > 0 && along < tw && _fe3.addScaledVector(d, -along).length() < 1.0) { FOOT.trauma = Math.min(1, FOOT.trauma + .12); footSfx('crack', P.pos); } }
  }
}
function fmHit(m, zone, dmg, at) {
  if (m.st === 'down' || m.st === 'off') return;
  const k = zone === 'head' ? 2 : zone === 'legs' ? .7 : 1, d = dmg * k;
  const wasYield = m.st === 'yield';
  m.hp -= d; m.flinch = Math.min(.4, d / 80 + .12); m.hitF = 1; m.burst = 0; m.token = false;
  FOOT.hits++; FOOT.mark = .16; FOOT.seen.add(m);
  footPuff(at, 0x9a2a1a, .22, .25); footSfx('hitthem', at);
  m.lastSeen.copy(P.pos); m.lastSeenAt = now;
  if (m.hp <= 0) return fmDown(m, wasYield);
  if (!m.alert) fmAlert(m, 'hit');
  if (m.st === 'yield') return;
  if (d > 8 && Math.random() < .5) fmBark(m, 'hurt');
  if (m.canYield && m.hp < m.hp0 * .35 && !FOOT.men.some(o => o !== m && (o.st === 'fight' || o.st === 'idle' || o.st === 'goto'))) fmYield(m);
}
// a man who had surrendered and was shot anyway: allowed and not punished, they are wanted men (CrimeStat in Star Citizen);
// mercy pays better: one who surrendered gives the tug's hold code and a tip (ПВ-033, decisions on the six questions, П1).
// The fact goes to the ship's log either way.
function fmDown(m, wasYield) {
  if (wasYield) WEAR.push({ t: now, mod: 'enemy', dmg: 0, h: 0, src: 'добит сдавшийся: ' + m.name });
  m.st = 'down'; m.hp = 0; m.fall = 0; m.fallDir = Math.random() < .5 ? 1 : -1; m.downAt = now; m.path = []; m.token = false;
  FOOT.kills++; FOOT.markKill = .3; footSfx('body', m.pos);
  const mate = FOOT.men.find(o => o !== m && o.st === 'fight'); if (mate) later(.7, () => fmBark(mate, 'down'));
  bdEvent('down', m);
}
function fmYield(m) {
  m.st = 'yield'; m.path = []; m.token = false; m.burst = 0; fmBark(m, 'yield', true);
  bdEvent('yield', m);
}
// one man, one tick
function fmTick(m, dt) {
  if (m.st === 'off') return;
  m.flinch = Math.max(0, m.flinch - dt * 1.4); m.hitF = Math.max(0, m.hitF - dt * 5); m.supp = Math.max(0, m.supp - dt); m.panic = Math.max(0, m.panic - dt);
  m.mat.emissive.setRGB(m.hitF * .8, m.hitF * .15, m.hitF * .05);
  if (m.st === 'down') { m.fall = Math.min(1, m.fall + dt / .6); fmAnim(m, dt); return; }
  if ((m.seeT -= dt) <= 0) {
    m.seeT = .2; m.sees = m.st !== 'yield' && fmSee(m);
    if (m.sees) { m.lastSeen.copy(P.pos); m.lastSeenAt = now; FOOT.seen.add(m); if (!m.alert && (m.st !== 'goto' || !m.busy)) fmAlert(m, 'spot'); }
  }
  let wantYaw = m.yaw, moving = false;
  if (m.st === 'goto' || m.st === 'idle') {
    if (m.st === 'goto') { moving = !fmMove(m, dt, m.walk || 2.4); if (!moving) { m.st = 'idle'; if (m.onArrive) { const f = m.onArrive; m.onArrive = null; f(m); } } }
    wantYaw = moving ? m.moveYaw : (m.faceYaw !== undefined ? m.faceYaw : m.yaw);
  } else if (m.st === 'fight') {
    if (m.hp < m.hp0 * .4 && !m.retreated) { m.retreated = true; m.panic = 3; fmBark(m, 'retreat'); fmPick(m, true); m.reT = 5 + Math.random() * 2; }
    else if ((m.reT -= dt) <= 0) {
      m.reT = 3.5 + Math.random() * 2.5;
      if (!m.sees && now - m.lastSeenAt > 4) fmGo(m, fmNear(m.lastSeen, m.zones)); else fmPick(m, false);
    }
    moving = !fmMove(m, dt, m.sees ? 2.2 : 3.0);
    if (m.sees || now - m.lastSeenAt < 1.2) wantYaw = Math.atan2(-(m.lastSeen.x - m.pos.x), -(m.lastSeen.z - m.pos.z)); else if (moving) wantYaw = m.moveYaw;
    // bursts with tokens: at most two of them shoot at once
    m.fireCd -= dt; m.reloadT -= dt;
    const aimed = Math.abs(fWrap(wantYaw - m.yaw)) < .25;
    if (m.burst > 0) {
      if ((m.burstT -= dt) <= 0) { if (m.sees) fmShoot(m); m.burst--; m.burstT = .13 + Math.random() * .05;
        if (!m.burst) { m.token = false; m.fireCd = .8 + Math.random() * .7; if (++m.bursts % 4 === 0) { m.reloadT = 2; fmBark(m, 'reload'); } } }
    } else if (m.sees && m.fireCd <= 0 && m.reloadT <= 0 && aimed && m.flinch <= .05 && FOOT.men.filter(o => o.token).length < FOOT.tokens) {
      m.token = true; m.burst = 2 + (Math.random() < .5 ? 1 : 0); m.burstT = .05;
    }
  } else if (m.st === 'yield') { m.path = []; wantYaw = Math.atan2(-(P.pos.x - m.pos.x), -(P.pos.z - m.pos.z)); }
  const dy = fWrap(wantYaw - m.yaw);
  m.yaw += clamp(dy, -6 * dt, 6 * dt);
  // keep apart from each other and from you
  for (const o of FOOT.men) if (o !== m && o.st !== 'off' && o.st !== 'down') { const dx = m.pos.x - o.pos.x, dz = m.pos.z - o.pos.z, d = Math.hypot(dx, dz); if (d < .55 && d > 1e-3) footTry(m.pos, dx / d * (.55 - d) * .5, dz / d * (.55 - d) * .5, FOOT.W); }
  if (FOOT.on) { const dx = m.pos.x - P.pos.x, dz = m.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d < .6 && d > 1e-3 && FOOT.W) footTry(m.pos, dx / d * (.6 - d), dz / d * (.6 - d), FOOT.W); }
  fmAnim(m, dt);
}
function fmAnim(m, dt) {
  const g = m.g; g.rotation.set(0, m.yaw, 0);
  if (m.st === 'down') {
    const k = smooth(m.fall); g.rotation.x = m.fallDir * k * Math.PI / 2 * .96; m.hips.position.y = .93 - k * .25;
    m.legL.rotation.x = m.legR.rotation.x = 0; m.armR.rotation.x = lerp(m.armR.rotation.x, -1.2, k); m.armL.rotation.x = lerp(m.armL.rotation.x, -1.6, k); m.torso.rotation.x = 0;
    return;
  }
  m.hips.position.y = .93 - (m.idle === 'rig' && m.st === 'idle' ? .18 : 0);
  const walkK = clamp(m.spd / 2.4, 0, 1); m.wph += dt * (2 + m.spd * 3);
  m.legL.rotation.x = Math.sin(m.wph) * .6 * walkK; m.legR.rotation.x = -Math.sin(m.wph) * .6 * walkK;
  if (m.idle === 'rig' && m.st === 'idle') { m.legL.rotation.x = .9; m.legR.rotation.x = -.2; }
  m.torso.rotation.x = m.flinch * .8 + Math.sin(m.wph * 2) * .03 * walkK; m.torso.rotation.z = m.flinch * (m.hitSide || .3);
  m.head.rotation.x = m.flinch * .6;
  let ar = -.5, al = -.5, az = 0;
  if (m.st === 'fight') {
    // the gun arm follows your chest
    const dx = P.pos.x - m.pos.x, dz = P.pos.z - m.pos.z, dyv = (P.pos.y + 1.2) - (m.pos.y + 1.36);
    m.aimP = lerp(m.aimP, Math.atan2(dyv, Math.hypot(dx, dz)), 1 - Math.exp(-dt * 8));
    ar = m.sees || m.burst ? m.aimP : -.35; al = ar;
  } else if (m.st === 'yield') { ar = 2.7; al = 2.7; az = .2; }
  else if (m.idle === 'rig' && m.st === 'idle') { ar = -.9 + Math.sin(now * 5 + m.hp0) * .15; al = -1.0 + Math.sin(now * 4.3) * .15; }
  m.armR.rotation.x = lerp(m.armR.rotation.x, ar, 1 - Math.exp(-dt * 10)); m.armL.rotation.x = lerp(m.armL.rotation.x, al, 1 - Math.exp(-dt * 10));
  m.armR.rotation.z = lerp(m.armR.rotation.z, -az, 1 - Math.exp(-dt * 6)); m.armL.rotation.z = lerp(m.armL.rotation.z, az, 1 - Math.exp(-dt * 6));
}
function footMenTick(dt) {
  if (!FOOT.nav) return;
  for (const m of FOOT.men) fmTick(m, dt);
}
