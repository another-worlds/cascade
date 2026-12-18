// Cascade cargo slice: one haul between two stations, the whole loop.
// Plain three.js r149 (UMD), Web Audio synthesis, no samples, no post-processing.
{
const T = THREE;
const TEST = !!(typeof window !== 'undefined' && window.__SLICE_TEST);
if (T.ColorManagement) T.ColorManagement.legacyMode = false;
const HASH = (() => {
  let h = (typeof location !== 'undefined' && location.hash) || '';
  try { const k = sessionStorage.getItem('cargoHash'); if (k !== null) { sessionStorage.removeItem('cargoHash'); if (!h || h === '#') h = k; } } catch (err) {}
  return h;
})();
function goHash(h) { try { sessionStorage.setItem('cargoHash', '#' + h); } catch (err) {} location.hash = h; location.reload(); }
const stub = new Proxy(function () {}, { get: (o, k) => (k === 'style' || k === 'classList' || k === 'dataset') ? stub : (k === 'getBoundingClientRect' ? () => ({ left: 0, top: 0, width: 1280, height: 720 }) : stub), set: () => true, apply: () => stub });
const $ = id => (TEST ? stub : (document.getElementById(id) || stub));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const smooth = t => t * t * (3 - 2 * t);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// The K-12 is the 90 m v2 (02s5, 02s6) since 18.12; its docks grow round it: the hub's bay and the port's hangar (02-world,
// 03-port). #ship=old still builds the old 57 m one until its code is taken out (not checked by the tests any more)
const V2ON = !/ship=old/.test(HASH + (typeof location !== 'undefined' ? location.search : ''));
// where the ship stands in a dock, relative to the old K-12's spot. At the port the 90 m v2 stands 24.7 m further in, so the foot
// of its ramp (hold floor 2.7, hinge at z 34, 7.9 m at 20°) lands where the old ramp's foot was (z 16.75): the cart's guide and
// the lift keep their places. At the hub it stands 15.2 m further still, its tail at z -4, so the crane's stacks stay behind it
const DOCKOFF = V2ON ? V(0, 0, 16.75 - (34 + 7.9 * Math.cos(20 * Math.PI / 180))) : V(0, 0, 0);
const HUBDOCK = V(0, 0, -6).add(DOCKOFF).add(V(0, 0, V2ON ? -15.2 : 0));
// the port hangar's inside: half-width, height, back wall; the mouth's half-width and lintel; the ship's centre limits inside
const PG = V2ON ? { x: 42, y: 28, z0: -86, mx: 38, my: 25, cx: 11.6, cy: 7.6, cz0: -36, mcx: 7.6, mcy: 6.6 } : { x: 22, y: 20, z0: -30, mx: 16, my: 17, cx: 14, cy: 12.2, cz0: -16.5, mcx: 9.4, mcy: 9.4 };
const PW = PG.x - 22;   // how far the side walls (and what hangs on them) moved out
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
let now = 0;
const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ');

// ---------- textures ----------
function dataTex(w, h, fn, srgb, rep) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fn(x, y), i = (y * w + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] === undefined ? 255 : c[3];
  }
  const t = new T.DataTexture(d, w, h);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (srgb) t.encoding = T.sRGBEncoding;
  if (rep) t.repeat.set(rep[0], rep[1]);
  t.needsUpdate = true;
  return t;
}
function valueNoise(seed, cells) {
  const r = rng(seed), g = [];
  for (let i = 0; i < cells * cells; i++) g.push(r());
  return (u, v) => {
    const x = u * cells, y = v * cells, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const at = (a, b) => g[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(at(x0, y0), at(x0 + 1, y0), sx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), sx), sy);
  };
}
function grimeTex(seed, base, spread, rep) {
  const a = valueNoise(seed, 5), b = valueNoise(seed + 3, 22), r = rng(seed + 9);
  return dataTex(128, 128, (x, y) => {
    const u = x / 128, v = y / 128;
    const k = clamp(base + (a(u, v) - .5) * spread + (b(u, v) - .5) * spread * .5 + (r() - .5) * .04, 0, 1) * 255;
    return [k, k, k];
  }, false, rep);
}
// (panelTex and dirtyPanelTex, the riveted and grimy plates, are gone: no surface textures, Лёша 18.12; grimeTex stays for the moon)
const sprite = dataTex(64, 64, (x, y) => {
  const d = Math.hypot(x - 31.5, y - 31.5) / 32, a = clamp(1 - d, 0, 1);
  return [255, 255, 255, Math.round(Math.pow(a, 2.2) * 255)];
});
const stubCtx = new Proxy({}, { get: (o, k) => k === 'measureText' ? (s => ({ width: String(s).length * 9 })) : (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (() => {})), set: () => true });
// every canvas texture, so all of them redraw once the web fonts are in (until then the fallback font is on the canvas)
const TEXS = [];
if (!TEST && document.fonts && document.fonts.ready) document.fonts.ready.then(() => { for (const t of TEXS) t.redraw(); });
// every canvas text fits its canvas: a line wider than the room left between its anchor and the edge (3% margin)
// is drawn narrower instead of running off the plate. A caller's own maxWidth still wins.
function fitCtx(g) {
  const fill = g.fillText.bind(g);
  g.fillText = (s, x, y, mw) => {
    if (mw !== undefined) return fill(s, x, y, mw);
    const t = g.getTransform ? g.getTransform() : null;
    if (t && Math.abs(t.b) < 1e-6 && Math.abs(t.c) < 1e-6 && t.a > 0) {
      const W = g.canvas.width, m = W * .03, dx = t.a * x + t.e, a = g.textAlign;
      const room = (a === 'center' ? 2 * Math.min(dx - m, W - m - dx) : a === 'right' || a === 'end' ? dx - m : W - m - dx) / t.a;
      if (room > 8 && g.measureText(s).width > room) return fill(s, x, y, room);
    }
    return fill(s, x, y);
  };
  return g;
}
function canvasTex(w, h, draw) {
  const c = TEST ? { width: w, height: h } : document.createElement('canvas');
  if (!TEST) { c.width = w; c.height = h; }
  const g = TEST ? stubCtx : fitCtx(c.getContext('2d'));
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
  t.userData = { c, g, draw, w, h }; TEXS.push(t);
  t.redraw = () => { t.userData.nr = (t.userData.nr || 0) + 1; t.userData.draw(g, w, h); t.needsUpdate = !TEST; if (t.userData.packed) t.userData.packed(); };
  t.redraw();
  return t;
}
const BTN = new Map(); // canvas texture -> clickable regions drawn on it
const FT = '"IBM Plex Sans Condensed", "Arial Narrow", sans-serif';
const FM = '"IBM Plex Mono", monospace';

// ---------- renderer / scene ----------
const scene = new T.Scene();
scene.background = new T.Color(0x020306);
const camera = new T.PerspectiveCamera(62, 16 / 9, 0.05, 60000);
camera.rotation.order = 'YXZ';
scene.add(camera);
let renderer = null;
const canvas = TEST ? null : $('view');
const SUN = V(-0.55, 0.42, -0.72).normalize();
if (!TEST) {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  // reflections: a dark room with a warm strip overhead and a cold window, like a bay facing space
  const room = new T.Scene();
  const shell = new T.Mesh(new T.BoxGeometry(12, 7, 12), new T.MeshBasicMaterial({ color: new T.Color(0.02, 0.025, 0.035), side: T.BackSide }));
  shell.position.y = 3; room.add(shell);
  const panel = (w, h, d, x, y, z, c) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); room.add(m); };
  panel(6, .1, .6, 0, 6.3, 0, new T.Color(7, 5.6, 3.8));
  panel(5, 2.2, .1, 0, 3, -5.9, new T.Color(1.2, 1.5, 2.2));
  panel(.1, .5, 3, 5.9, 2, 1, new T.Color(2.2, 1.0, .4));
  panel(3, .05, 3, 0, 0, 0, new T.Color(.1, .1, .1));
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0.03).texture;
}

// ---------- sky: stars, the gas giant, a moon, a faint dust band ----------
const sky = new T.Group(); scene.add(sky);
{
  const r = rng(77), n = 5200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // denser along a band (the galaxy) tilted across the sky
    let v = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
    if (i < n * .55) { v.y *= .18; v.normalize(); v.applyAxisAngle(V(1, 0, 0), .5); }
    v.multiplyScalar(40000); pos.set([v.x, v.y, v.z], i * 3);
    const b = Math.pow(r(), 3) * 1.4 + .15, t = r();
    col.set(t < .2 ? [b * .8, b * .9, b * 1.25] : t > .9 ? [b * 1.25, b, b * .8] : [b, b, b], i * 3);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const st = new T.Points(g, new T.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false }));
  st.renderOrder = -5; sky.add(st);
  // dust band: a few huge soft sprites
  const dust = canvasTex(256, 256, (c, w, h) => {
    const g2 = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g2.addColorStop(0, 'rgba(120,140,190,.22)'); g2.addColorStop(.5, 'rgba(90,80,140,.08)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2; c.fillRect(0, 0, w, h);
  });
  for (let i = 0; i < 9; i++) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: dust, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .6, fog: false }));
    const v = V(Math.cos(i * .7) , (r() - .5) * .25, Math.sin(i * .7)).normalize().applyAxisAngle(V(1, 0, 0), .5).multiplyScalar(36000);
    s.position.copy(v); s.scale.set(16000 + r() * 12000, 6000 + r() * 4000, 1); sky.add(s);
  }
}
// the gas giant: bands, a storm, a lit rim; lit by the same sun as everything else
const giant = new T.Mesh(new T.SphereGeometry(9000, 96, 64), new T.ShaderMaterial({
  uniforms: { sun: { value: SUN } },
  vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vP;
    void main(){ vN = normalize(mat3(modelMatrix) * normal); vP = position; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 sun; varying vec3 vN; varying vec3 vW; varying vec3 vP;
    float h(float n){return fract(sin(n)*43758.5453);}
    float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
    void main(){
      vec3 p = normalize(vP); float lat = p.y; float lon = atan(p.z,p.x);
      float w = lat*9. + .35*sin(lon*3.+lat*14.) + .15*n1(lon*6.+lat*30.);
      float b = .5+.5*sin(w*3.1) ; float b2 = n1(w*7.+3.);
      vec3 c = mix(vec3(.58,.42,.30), vec3(.86,.74,.56), b);
      c = mix(c, vec3(.42,.30,.24), b2*.45);
      c = mix(c, vec3(.70,.62,.55), smoothstep(.7,.95,abs(lat)));
      float st = length(vec2((lon-.8)*1.6, (lat+.22)*5.)); c = mix(c, vec3(.78,.40,.24), smoothstep(.35,.0,st)*.8);
      vec3 n = normalize(vN); float d = dot(n, sun);
      float lit = smoothstep(-.12, .55, d);
      vec3 v = normalize(cameraPosition - vW); float rim = pow(1.-max(dot(n,v),0.), 3.);
      vec3 col = c*lit*1.25 + vec3(.55,.62,.85)*rim*smoothstep(-.3,.4,d)*.9 + c*.015;
      gl_FragColor = vec4(col,1.);
    }`
}));
giant.position.set(-16000, -5200, -30000); giant.rotation.set(.35, 0, .28); sky.add(giant);
// the gas giant's ring, thin and pale
{
  const rg = new T.RingGeometry(11500, 17500, 160, 1);
  const uv = rg.attributes.uv, p = rg.attributes.position;
  for (let i = 0; i < uv.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, (l - 11500) / 6000, 0); }
  const rt = dataTex(256, 1, x => { const r = rng(5 + x)(); const a = (.25 + .6 * Math.abs(Math.sin(x * .19)) * r) * (x > 230 || x < 6 ? .2 : 1) * (x > 150 && x < 165 ? .15 : 1); return [200, 182, 160, a * 200]; });
  rt.wrapS = rt.wrapT = T.ClampToEdgeWrapping;
  const ring = new T.Mesh(rg, new T.MeshBasicMaterial({ map: rt, transparent: true, side: T.DoubleSide, depthWrite: false, opacity: .55 }));
  ring.rotation.x = Math.PI / 2; giant.add(ring);
}
const moon = new T.Mesh(new T.SphereGeometry(700, 48, 32), new T.MeshStandardMaterial({ color: 0x8b8780, roughness: .95, roughnessMap: grimeTex(4, .8, .6) }));
moon.position.set(9000, 2400, -21000); sky.add(moon);
const sunLight = new T.DirectionalLight(0xfff1dc, 2.6); sunLight.position.copy(SUN).multiplyScalar(1000); scene.add(sunLight); scene.add(sunLight.target);
const sunSprite = new T.Sprite(new T.SpriteMaterial({ map: sprite, color: 0xfff4e0, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
sunSprite.position.copy(SUN).multiplyScalar(38000); sunSprite.scale.set(5000, 5000, 1); sky.add(sunSprite);
const sunGlow = sunSprite.clone(); sunGlow.material = sunSprite.material.clone(); sunGlow.material.opacity = .25; sunGlow.scale.set(26000, 26000, 1); sky.add(sunGlow);
scene.add(new T.HemisphereLight(0x3a4a66, 0x0c0d10, .55));

// ---------- materials ----------
const std = o => new T.MeshStandardMaterial(o);
const M = {
  steel: std({ color: 0x7c848c, metalness: .75, roughness: .45 }),
  dark: std({ color: 0x23282f, metalness: .55, roughness: .6 }),
  hull: std({ color: 0xc9ccce, metalness: .35, roughness: .45 }),   // flat colour, no texture (Лёша, 18.12): form reads by geometry, light and colour
  hullDark: std({ color: 0x40464e, metalness: .45, roughness: .5 }),
  paint: std({ color: 0xd99a2b, metalness: .25, roughness: .5 }),
  // deck plate: roughness between .56 and .79 (no mirror hot spots), dirt worked into the colour along the wheel and foot paths
  floor: std({ color: 0x585c60, metalness: .3, roughness: .8 }),
  wall: std({ color: 0x606870, metalness: .4, roughness: .6 }),
  rock: std({ color: 0x5d5750, roughness: .8, metalness: 0 }),
  concrete: std({ color: 0x78746c, roughness: .8, metalness: .05 }),
  glass: new T.MeshPhysicalMaterial({ color: 0x9fc6d4, metalness: 0, roughness: .05, transmission: 0, transparent: true, opacity: .14, depthWrite: false }),
  black: std({ color: 0x0c0e11, roughness: .8 }),
  rubber: std({ color: 0x15171a, roughness: .9 }),
  yellow: std({ color: 0xe3b021, roughness: .5, metalness: .2 }),
  hazard: std({ map: canvasTex(128, 32, (c, w, h) => { c.fillStyle = '#e3b021'; c.fillRect(0, 0, w, h); c.fillStyle = '#16181b'; for (let i = -2; i < 10; i++) { c.beginPath(); c.moveTo(i * 16, h); c.lineTo(i * 16 + 8, h); c.lineTo(i * 16 + 8 + 32, 0); c.lineTo(i * 16 + 32, 0); c.fill(); } }), roughness: .55 }),
};
M.hazard.map.wrapS = M.hazard.map.wrapT = T.RepeatWrapping;
const glow = (c, i = 1) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), toneMapped: true });
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  if (parent) parent.add(m); m.castShadow = m.receiveShadow = true; return m;
}
function cyl(r1, r2, h, mat, seg = 16, parent) { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), mat); if (parent) parent.add(m); m.castShadow = m.receiveShadow = true; return m; }
// a light you can see: a small emissive panel plus a soft sprite
function lamp(parent, x, y, z, c = 0xffe2b8, s = 1.4, int = 3) {
  const l = new T.Sprite(new T.SpriteMaterial({ map: sprite, color: new T.Color(c).multiplyScalar(int), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  l.position.set(x, y, z); l.scale.set(s, s, 1); parent.add(l); return l;
}
const blinkers = [];
function blinker(parent, x, y, z, c, per = 1.6, ph = 0, s = 2) { const b = lamp(parent, x, y, z, c, s, 4); blinkers.push({ b, per, ph }); return b; }
// tapered box: the front (-z) face scaled to fw, fh
function taper(w, h, l, fw, fh, dy = 0) {
  const g = new T.BoxGeometry(w, h, l, 1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) { p.setX(i, p.getX(i) * fw); p.setY(i, p.getY(i) * fh + dy); }
  g.computeVertexNormals(); return g;
}
function label(c, w, h, txt, o = {}) {
  c.fillStyle = o.bg || '#e9e4d8'; c.fillRect(0, 0, w, h);
  c.fillStyle = o.fg || '#15181c'; c.font = (o.weight || 700) + ' ' + (o.size || Math.round(h * .62)) + 'px ' + (o.font || FT);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2 + 2);
}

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
// ================= the ship: K-12, a small hauler with a top-loading hold and a lived-in nose =================
// Ship frame: origin on the skids' bottom, nose toward -z. Floor top y=1.2 everywhere inside.
//   hold      z[-2, 12]      x ±3.94, roof doors, rear ramp
//   habitat   z[-11.3, -2.3] x ±3.3: a central corridor; cabin, airlock and galley to port (x<0), washroom, suit room and mess to starboard
//             (wave 2: the airlock sits where the pirates' tug docks in 06j, port side at z -6; SHIPANCHOR at the end of this file)
//   cockpit   z[-15.9, -11.6] the seat, the dash, two consoles, the canopy
// Every wall and every piece of furniture you can walk into is made by solidBox(): the same box is the mesh and the collision.
const SHIP = new T.Group(); SHIP.position.copy(HUBDOCK); scene.add(SHIP);
const SH = { vel: V(), ang: V(), thr: 0, lift: 0, roofA: 0, ramp: 0, engines: [], nav: [], doors: [], props: {} };
// the bridge's frame: the cockpit is built in its old coordinates inside CKROOT, which puts it on the upper deck in the nose
// (the 90 m K-12, v2: the bridge sits in the new nose, its floor on the upper deck at 8.1; 02s5, 02s6)
const CK_OFF = V2ON ? V(0, 6.9, -31.1) : V(0, 3.2, -19.8), CKROOT = new T.Group(); CKROOT.position.copy(CK_OFF); SHIP.add(CKROOT);
// the airlock's frame, the same trick: v2 carries the old lock (floor 1.24, inner door x -.8, centre z -6.18) to the forward bay's
// port wall on the lower deck (floor 2.7, the wall's inner face x -2.34 where the old corridor's was -.74, z -30): 06m's cycle, 06l's tube, tug and boarders keep their old numbers
const AL_OFF = V2ON ? V(-1.6, 1.46, -23.82) : V(0, 0, 0), ALROOT = new T.Group(); ALROOT.position.copy(AL_OFF); SHIP.add(ALROOT);
const alS = b => Object.assign(b, { x0: b.x0 + AL_OFF.x, x1: b.x1 + AL_OFF.x, y0: b.y0 + AL_OFF.y, y1: b.y1 + AL_OFF.y, z0: b.z0 + AL_OFF.z, z1: b.z1 + AL_OFF.z, al: true });
if (V2ON) { HOLD[0].set(-2.4, 3.35, 25.8); HOLD[1].set(2.4, 3.35, 25.8); }   // v2: the two slots by the ramp in its hold (02s6)
const SOL = [];   // solid boxes in ship frame: { x0, x1, y0, y1, z0, z1, door? }
// habitat materials: warm off-white panels, dark trim, a teal accent: a working ship people live in
const HM = {
  wall: std({ color: 0xc4c0b6, metalness: .15, roughness: .62 }),
  wallD: std({ color: 0x5c6268, metalness: .4, roughness: .55 }),
  trim: std({ color: 0x2b3036, metalness: .6, roughness: .45 }),
  teal: std({ color: 0x2f7f86, metalness: .3, roughness: .45 }),
  tealGlow: glow(0x63d3d8, 1.6),
  warm: glow(0xffd9a6, 1.8),
  floor: std({ color: 0x464a50, metalness: .55, roughness: .55 }),
  fabric: std({ color: 0x2c4a55, roughness: .95 }),
  sheet: std({ color: 0xd9d4c8, roughness: .9 }),
  wood: std({ color: 0x8a6040, roughness: .55, metalness: .05 }),
  chrome: std({ color: 0xc8ccd0, metalness: 1, roughness: .12 }),
  darkGlass: new T.MeshPhysicalMaterial({ color: 0x0b1520, metalness: .2, roughness: .04, clearcoat: 1, clearcoatRoughness: .05 }),
  showerGlass: new T.MeshPhysicalMaterial({ color: 0xbfe0e6, metalness: 0, roughness: .1, transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide }),
  red: std({ color: 0xb8322b, roughness: .5 }),
  off: new T.MeshBasicMaterial({ visible: false }),
};
// one box between two corners; mat may be one material or six (+x, -x, +y, -y, +z, -z)
function slab(x0, x1, y0, y1, z0, z1, mat, parent = SHIP) {
  const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const slabS = (...a) => slab(...a);   // the one slab, for blocks that shadow its name (the bridge, CKROOT)
function solidBox(x0, x1, y0, y1, z0, z1, mat, extra) {
  const m = slab(x0, x1, y0, y1, z0, z1, mat); const s = { x0, x1, y0, y1, z0, z1, m }; if (extra) Object.assign(s, extra); SOL.push(s); return m;
}
const FACES = (px, nx, py, ny, pz, nz) => [px, nx, py, ny, pz, nz];
{
  const g = SHIP;
  // ---------- the hold (as before: walls, engines, skids) ----------
  slab(-4.3, 4.3, .7, 1.2, -2, 12, M.hullDark);
  // the belly: a keel bevelled in to 60% width at the bottom, so the hold reads as a hull and not a crate from below and the side
  { const kg = new T.BoxGeometry(7.6, .75, 13, 1, 1, 1), kp = kg.attributes.position;
    for (let i = 0; i < kp.count; i++) if (kp.getY(i) < 0) kp.setX(i, kp.getX(i) * .6);
    kg.computeVertexNormals(); const keel = new T.Mesh(kg, M.hullDark); keel.position.set(0, .35, 5); keel.castShadow = keel.receiveShadow = true; g.add(keel);
    for (const z of [0, 3.5, 7, 10.5]) { const rib = box(5.2, .08, .3, M.steel, 0, -.04, z, g); rib.castShadow = false; } }
  slab(-3.9, 3.9, 1.2, 1.26, -2, 11.9, M.floor);
  // the central walkway from the ramp to the door: lighter plates, chevrons, two lines of floor lights
  { const wt = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#5f666e'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = 'rgba(227,176,33,.55)'; for (let y = 30; y < h; y += 64) { c.beginPath(); c.moveTo(20, y + 24); c.lineTo(w / 2, y); c.lineTo(w - 20, y + 24); c.lineTo(w - 20, y + 36); c.lineTo(w / 2, y + 12); c.lineTo(20, y + 36); c.fill(); } });
    wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(1, 7);
    const wk = slab(-.7, .7, 1.26, 1.265, -1.95, 11.85, std({ map: wt, metalness: .5, roughness: .45 })); wk.receiveShadow = true;
    for (let z = -1.6; z < 11.8; z += .9) for (const s of [-1, 1]) { const d = slab(s * .76 - .03, s * .76 + .03, 1.26, 1.275, z - .03, z + .03, HM.tealGlow); d.castShadow = false; } }
  // the mag grid under each slot: a glowing frame on the floor, green when a sled is locked there
  SH.slotGlow = [];
  for (const x of [-1.75, 1.75]) { const m = glow(0x63d3d8, 1.4); for (const [a, b, c, d] of [[x - 1.15, x + 1.15, 3.15, 3.2], [x - 1.15, x + 1.15, 7.8, 7.85], [x - 1.15, x - 1.1, 3.15, 7.85], [x + 1.1, x + 1.15, 3.15, 7.85]]) slab(a, b, 1.26, 1.27, c, d, m).castShadow = false; SH.slotGlow.push(m); }
  for (const s of [-1, 1]) {
    box(.35, 5.6, 14, M.hull, s * 4.15, 3.9, 5, g);
    // the hold's walls: a dark lower band, warm panels above, arched ribs with light inserts every two metres
    box(.06, 1.5, 13.6, HM.wallD, s * 3.94, 2.0, 5, g); box(.06, 3.7, 13.6, HM.wall, s * 3.94, 4.6, 5, g);
    box(.1, .08, 13.6, HM.teal, s * 3.9, 2.78, 5, g);
    for (let z = -1; z <= 11; z += 2) {
      box(.26, 5.2, .3, HM.trim, s * 3.8, 3.9, z, g);
      const br = box(.26, 1.1, .3, HM.trim, s * 3.45, 6.25, z, g); br.rotation.z = s * .8;
      const li = box(.03, 2.4, .1, HM.warm, s * 3.66, 4.3, z, g); li.castShadow = false;
    }
    box(.08, .9, 14.1, M.paint, s * 4.36, 2.4, 5, g);
    const k12 = new T.Mesh(new T.PlaneGeometry(4, 1.6), new T.MeshStandardMaterial({ map: canvasTex(256, 100, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1a1c20'; c.font = '700 84px ' + FT; c.textBaseline = 'middle'; c.fillText('К-12', 8, 54); }), transparent: true, roughness: .5 }));
    k12.position.set(s * 4.34, 4.6, 7); k12.rotation.y = s * Math.PI / 2; g.add(k12);
    const n = cyl(1.35, 1.5, 9, M.hullDark, 20, g); n.rotation.x = Math.PI / 2; n.position.set(s * 5.6, 3.1, 8.5);
    const ring = cyl(1.55, 1.55, .5, M.steel, 20, g); ring.rotation.x = Math.PI / 2; ring.position.set(s * 5.6, 3.1, 4.2);
    for (let k = 0; k < 3; k++) { const r2 = cyl(1.42, 1.42, .12, M.paint, 20, g); r2.rotation.x = Math.PI / 2; r2.position.set(s * 5.6, 3.1, 9.6 + k * .5); }
    const nz = new T.Mesh(new T.CircleGeometry(1.1, 24), new T.MeshBasicMaterial({ color: 0x0 })); nz.position.set(s * 5.6, 3.1, 13.05); g.add(nz);
    const fl = lamp(g, s * 5.6, 3.1, 13.6, 0x9fd6ff, 3, 0); SH.engines.push({ nz, fl });
    box(1.4, .5, 4, M.hull, s * 4.9, 3.1, 8.5, g);
    box(.5, 1.0, .5, M.dark, s * 3.6, .5, -6, g); box(.5, 1.0, .5, M.dark, s * 3.6, .5, 10, g); box(.7, .25, 22, M.dark, s * 3.6, .12, 0, g);
    box(.5, 1.0, .5, M.dark, s * 3.0, .5, -14, g);
    SH.nav.push(lamp(g, s * 4.5, 6.4, -1.8, s < 0 ? 0xe2574c : 0x7fd8a0, .8, 4));
  }
  for (const s of [-1, 1]) { const l = box(.1, .1, 12, glow(0xffe6c0, 2), s * 3.85, 6.3, 5, g); l.castShadow = false; }
  SH.holdLight = new T.PointLight(0xffe2bf, 0, 16, 1.6); SH.holdLight.position.set(0, 5.6, 5); g.add(SH.holdLight);
  // roof doors, hinged at the outer edges
  SH.roof = [];
  for (const s of [-1, 1]) {
    const piv = new T.Group(); piv.position.set(s * 4.3, 6.75, 5); g.add(piv);
    box(4.3, .3, 14, M.hull, -s * 2.15, 0, 0, piv);
    box(4.3, .05, .6, M.paint, -s * 2.15, .17, -6.4, piv);
    SH.roof.push({ piv, s });
  }
  // rear: the ramp and its frame
  box(1.3, 5.6, .3, M.hull, -3.65, 3.9, 12.15, g); box(1.3, 5.6, .3, M.hull, 3.65, 3.9, 12.15, g); box(6, .9, .3, M.hull, 0, 6.25, 12.15, g);
  const rp = SH.rampPiv = new T.Group(); rp.position.set(0, 1.2, 12); g.add(rp);
  box(6, .22, 4.9, M.hullDark, 0, -.11, 2.45, rp);
  const rs = box(5.6, .02, 4.6, M.hazard, 0, .01, 2.45, rp); rs.material = M.hazard.clone(); rs.material.map = M.hazard.map.clone(); rs.material.map.repeat.set(6, 1); rs.material.map.needsUpdate = true;

  // ---------- the hold's front bulkhead with the central door ----------
  const bhLow = FACES(M.wall, M.wall, M.wall, M.wall, M.wall, HM.wall), bhHigh = FACES(M.hull, M.hull, M.hull, M.hull, M.wall, M.hull);
  solidBox(-4.0, -.75, 1.2, 3.9, -2.3, -2.0, bhLow); solidBox(.75, 4.0, 1.2, 3.9, -2.3, -2.0, bhLow);
  slab(-.75, .75, 3.6, 3.9, -2.3, -2.0, bhLow);
  slab(-4.3, 4.3, 3.9, 6.75, -2.3, -2.0, bhHigh);
  // the door's frame on the hold side: teal light strips that turn green when it opens
  SH.doorLights = [];
  for (const s of [-1, 1]) { const l = slab(s * .78 - .04, s * .78 + .04, 1.25, 3.62, -1.99, -1.95, glow(0x63d3d8, 2)); l.castShadow = false; SH.doorLights.push(l); }
  slab(-.82, .82, 3.62, 3.7, -1.99, -1.95, HM.trim);
  const sign = screen(g, 1.5, .34, 256, 58, (c, w, h) => label(c, w, h, 'ЖИЛОЙ МОДУЛЬ · КАБИНА', { size: 22, bg: '#1d2328', fg: '#e8e2d4' }), V(0, 4.05, -1.98), 0);

  // ---------- the habitat: shell ----------
  const shellX = FACES(M.hull, HM.wall, HM.wall, HM.wall, HM.wall, HM.wall), shellNX = FACES(HM.wall, M.hull, HM.wall, HM.wall, HM.wall, HM.wall);
  solidBox(-3.75, -3.3, .55, 3.9, -11.6, -6.75, shellNX); solidBox(-3.75, -3.3, .55, 3.9, -5.6, -2.3, shellNX); solidBox(3.3, 3.75, .55, 3.9, -11.6, -2.3, shellX);
  slab(-3.75, -3.3, .55, 1.24, -6.75, -5.6, shellNX); slab(-3.75, -3.3, 3.3, 3.9, -6.75, -5.6, shellNX);   // sill and lintel of the airlock's outer hatch (z[-6.75,-5.6])
  slab(-3.75, 3.75, .55, 1.2, -11.6, -2.3, M.hullDark);                                   // under the floor
  slab(-3.3, 3.3, 1.2, 1.24, -11.3, -2.3, HM.floor);                                       // floor
  slab(-3.9, 3.9, 3.9, 4.35, -11.75, -2.3, FACES(M.hull, M.hull, M.hull, HM.wall, M.hull, M.hull));  // roof, ceiling underneath
  // a fairing from the habitat roof up to the hold's top, so the step reads as one hull
  // (the fairing from here to the hold's top went with the upper deck, 02s3)
  // corridor: walls with doorways, door headers, a light strip, floor glow
  const cw = (x0, x1, z0, z1) => solidBox(x0, x1, 1.24, 3.9, z0, z1, HM.wall);
  cw(-.86, -.74, -3.55, -2.3); cw(-.86, -.74, -5.6, -4.75); cw(-.86, -.74, -7.5, -6.75); cw(-.86, -.74, -11.3, -10.7);   // port: cabin door z[-4.75,-3.55], airlock door z[-6.75,-5.6], galley open z[-10.7,-7.5]
  cw(.74, .86, -3.0, -2.3); cw(.74, .86, -5.6, -4.2); cw(.74, .86, -8.4, -6.8); cw(.74, .86, -11.3, -10.7); // starboard: wash door, suit door, mess open
  for (const [x, z0, z1] of [[-.8, -4.75, -3.55], [-.8, -6.75, -5.6], [.8, -4.2, -3.0], [.8, -6.8, -5.6]]) slab(x - .06, x + .06, 3.25, 3.9, z0, z1, HM.wall);
  for (const [x, z0, z1] of [[-.8, -10.7, -7.5], [.8, -10.7, -8.4]]) slab(x - .06, x + .06, 3.5, 3.9, z0, z1, HM.trim);
  // partitions between rooms
  solidBox(-3.3, -.86, 1.24, 3.9, -5.12, -5.0, HM.wall);   // cabin | airlock
  solidBox(-3.3, -.86, 1.24, 3.9, -7.37, -7.25, HM.wall);  // airlock | galley
  solidBox(.86, 3.3, 1.24, 3.9, -4.32, -4.2, HM.wall);     // wash | suits
  solidBox(.86, 3.3, 1.24, 3.9, -8.4, -8.28, HM.wall);     // suits | mess
  // padded panels on the cockpit bulkhead and the corridor's last walls, as in Star Citizen's crew corridors: quilted fabric cushions
  // on a dark backing, one merged mesh per wall, so the corridor reads as three materials (painted wall, padding, metal door)
  const pad = (x0, x1, y0, y1, z, nx = 0) => {
    const parts = [], cw2 = .34, ch = .3, gap = .025, I = new T.BoxGeometry(1, 1, 1);
    const w = nx ? z[1] - z[0] : x1 - x0, cols = Math.max(1, Math.round(w / (cw2 + gap))), rows = Math.max(1, Math.round((y1 - y0) / (ch + gap)));
    const sw = w / cols - gap, sh = (y1 - y0) / rows - gap;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = (nx ? z[0] : x0) + (i + .5) * (sw + gap) + gap / 2, v = y0 + (j + .5) * (sh + gap) + gap / 2;
      const M4 = new T.Matrix4().compose(nx ? V(x0 + nx * .035, v, u) : V(u, v, z), new T.Quaternion(), nx ? V(.07, sh, sw) : V(sw, sh, .07));
      parts.push([I, M4, [0, 0]]);
    }
    const m = new T.Mesh(bakeParts(parts), HM.fabric); m.castShadow = false; m.receiveShadow = true; g.add(m);
    if (nx) slab(x0, x0 + nx * .01, y0, y1, z[0], z[1], HM.trim).castShadow = false; else slab(x0, x1, y0, y1, z - .045, z - .035, HM.trim).castShadow = false;
    return m;
  };
  pad(-2.3, -.86, 1.7, 3.55, -11.24); pad(.86, 2.3, 1.7, 3.55, -11.24);
  pad(-.74, 0, 1.7, 3.55, [-11.3, -10.75], 1); pad(.74, 0, 1.7, 3.55, [-11.3, -10.75], -1);
  // ceiling light strips and floor guide lights along the corridor
  slab(-.12, .12, 3.86, 3.9, -11.1, -2.5, HM.warm).castShadow = false;
  for (const s of [-1, 1]) slab(s * .62 - .02, s * .62 + .02, 1.24, 1.27, -11.1, -2.5, HM.tealGlow).castShadow = false;
  for (let z = -3; z >= -10.6; z -= 1.9) slab(-.7, .7, 3.75, 3.86, z - .05, z + .05, HM.trim);
  SH.habLights = [];
  for (const [x, z, c] of [[-1.9, -4.0, 0xffd4a0], [1.9, -6.3, 0xffe2c2], [0, -9.6, 0xffdcb0]]) { const l = new T.PointLight(c, 1.1, 7.5, 1.8); l.position.set(x, 3.5, z); g.add(l); SH.habLights.push(l); }
  // portholes: dark glass inside, a warm glow outside (from the street you see someone lives there)
  const porthole = (s, y, z) => {
    const inner = new T.Mesh(new T.CircleGeometry(.32, 28), HM.darkGlass); inner.position.set(s * 3.295, y, z); inner.rotation.y = -s * Math.PI / 2; g.add(inner);
    const rim = new T.Mesh(new T.TorusGeometry(.34, .05, 8, 28), HM.chrome); rim.position.set(s * 3.29, y, z); rim.rotation.y = -s * Math.PI / 2; g.add(rim);
    const out = new T.Mesh(new T.CircleGeometry(.3, 24), glow(0xffcf8a, 1.5)); out.position.set(s * 3.755, y, z); out.rotation.y = s * Math.PI / 2; g.add(out);
    const orim = new T.Mesh(new T.TorusGeometry(.33, .06, 8, 24), M.hullDark); orim.position.set(s * 3.76, y, z); orim.rotation.y = s * Math.PI / 2; g.add(orim);
  };
  porthole(-1, 2.55, -3.7); porthole(-1, 2.7, -8.6); porthole(1, 2.6, -9.6); porthole(1, 2.6, -6.3);

  // ---------- cabin (port, z[-5.0,-2.3]) ----------
  solidBox(-3.3, -2.25, 1.24, 1.62, -4.9, -2.45, HM.trim);                  // bunk frame
  slab(-3.25, -2.3, 1.62, 1.8, -4.85, -2.5, HM.sheet);                       // mattress
  slab(-3.22, -2.33, 1.8, 1.86, -4.4, -2.55, HM.fabric);                     // blanket
  slab(-3.2, -2.7, 1.8, 1.92, -4.8, -4.45, HM.sheet);                        // pillow
  slab(-3.3, -2.6, 2.95, 3.05, -4.9, -2.45, HM.trim);                        // shelf over the bunk
  for (let i = 0; i < 5; i++) slab(-3.2, -3.0 + (i % 2) * .05, 3.05, 3.3 - (i % 3) * .05, -2.6 - i * .14, -2.5 - i * .14, [HM.teal, HM.red, HM.sheet, HM.wood][i % 4]);
  slab(-3.2, -2.4, 1.26, 1.5, -4.1, -3.3, HM.wallD);                        // footlocker under the bunk (the tall locker went for the airlock)
  solidBox(-1.95, -.9, 1.24, 1.95, -2.95, -2.35, HM.wood);                   // desk
  const deskScr = screen(g, .62, .4, 256, 160, (c, w, h) => { c.fillStyle = '#0f1a20'; c.fillRect(0, 0, w, h); c.fillStyle = '#63d3d8'; c.font = '600 18px ' + FM; c.fillText('ПОЧТА · 3 новых', 12, 28); c.fillStyle = '#9fb3b8'; c.font = '400 15px ' + FM; ['Мама: позвони, как сядешь', 'Гильдия: взносы за декабрь', 'Ковш: спасибо за прошлый рейс'].forEach((t, i) => c.fillText(t, 12, 62 + i * 26)); }, V(-1.42, 2.25, -2.38), Math.PI);
  SH.props.lampMesh = slab(-2.95, -2.75, 2.7, 2.78, -2.9, -2.7, glow(0xffe0b0, .3)); SH.props.lampMesh.castShadow = false; SH.props.lampMesh.userData.pick = 'lamp';
  { const h = slab(-3.1, -2.6, 2.5, 3.0, -3.1, -2.5, HM.off); h.userData.pick = 'lamp'; }
  SH.props.lamp = new T.PointLight(0xffd29a, 0, 4, 2); SH.props.lamp.position.set(-2.8, 2.6, -2.85); g.add(SH.props.lamp);
  // ---------- galley (port, z[-11.3,-7.37]) ----------
  solidBox(-3.3, -2.6, 1.24, 2.1, -10.0, -7.45, HM.wallD);                    // counter
  slab(-3.32, -2.55, 2.1, 2.16, -10.02, -7.43, HM.wood);                     // worktop
  slab(-3.1, -2.7, 2.16, 2.17, -8.05, -7.5, std({ color: 0x0b0d10, roughness: .2 }));            // hob
  for (const z of [-7.63, -7.92]) { const r = new T.Mesh(new T.RingGeometry(.06, .1, 20), glow(0xff5a2a, .8)); r.rotation.x = -Math.PI / 2; r.position.set(-2.9, 2.175, z); g.add(r); }
  slab(-3.15, -2.7, 2.1, 2.17, -8.9, -8.4, HM.chrome);                        // sink
  { const tap = cyl(.02, .02, .3, HM.chrome, 8, g); tap.position.set(-3.1, 2.3, -8.65); }
  slab(-3.3, -2.9, 2.75, 3.5, -10.0, -7.45, HM.wall);                          // wall cabinets
  for (let z = -7.5; z > -10; z -= .82) slab(-2.91, -2.89, 2.78, 3.47, z - .78, z - .04, HM.wallD);
  solidBox(-3.3, -2.55, 1.24, 3.3, -11.25, -10.1, HM.wallD);                 // fridge
  slab(-2.56, -2.53, 2.0, 2.6, -10.3, -10.25, HM.chrome);
  // the coffee machine: press it, wait, take the cup
  const cm = SH.props.coffee = new T.Group(); cm.position.set(-3.0, 2.16, -9.45); g.add(cm);
  box(.36, .48, .34, HM.trim, 0, .24, 0, cm); box(.3, .06, .2, HM.chrome, .03, .03, 0, cm);
  const cmBtn = box(.04, .06, .06, glow(0x63d3d8, 2), .19, .38, -.08, cm); SH.props.coffeeBtn = cmBtn;
  { const h = box(.5, .6, .45, HM.off, .05, .3, 0, cm); h.userData.pick = 'coffee'; }
  const cup = SH.props.cup = new T.Group(); cup.position.set(.05, .07, 0); cm.add(cup); cup.visible = false;
  { const b = cyl(.04, .035, .09, HM.sheet, 14, cup); b.position.y = .045; const coffee = new T.Mesh(new T.CircleGeometry(.036, 14), std({ color: 0x3a2214, roughness: .3 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = .085; cup.add(coffee);
    const h = box(.12, .14, .12, HM.off, 0, .06, 0, cup); h.userData.pick = 'cup'; }
  // table and stools
  solidBox(-1.9, -1.35, 1.24, 1.95, -9.3, -7.85, HM.wood);
  for (const z of [-7.62, -9.55]) { const st = cyl(.2, .2, .55, HM.teal, 14, g); st.position.set(-1.62, 1.5, z); }
  // ---------- airlock (port, z[-7.25,-5.12]) ----------
  // Built in its old coordinates inside ALROOT, as the bridge is in CKROOT: on the old ship ALROOT sits at the origin; on v2 it
  // carries the lock into the forward bay of the lower deck, port side (02s6). SOL gets the shifted boxes, flagged al.
  { const g = ALROOT, slab = (x0, x1, y0, y1, z0, z1, mat) => slabS(x0, x1, y0, y1, z0, z1, mat, ALROOT);
    const solidBox = (x0, x1, y0, y1, z0, z1, mat) => { const m = slab(x0, x1, y0, y1, z0, z1, mat), o = AL_OFF; SOL.push({ x0: x0 + o.x, x1: x1 + o.x, y0: y0 + o.y, y1: y1 + o.y, z0: z0 + o.z, z1: z1 + o.z, m, al: true }); return m; };
    // Where the pirates' tug docks (06j, ship-local -12, 4, -6). Two leaves slide into the corridor wall; the outer hatch is a plug:
    // it pushes out, then slides aft along the hull (as on an airliner). EVA orange inside, so the room reads as "outside starts here"
    // (Starfarer's EVA-orange airlock, research technique 18). Animation and the cycle live in 06m-shipint.js.
    SH.al = { inner: { open: 0, leaves: [] }, outer: { open: 0 }, st: 'in', t: 0, want: 0 };
    { const eva = std({ color: 0xd8692a, roughness: .55, metalness: .2 }), grate = std({ color: 0x2b3036, metalness: .7, roughness: .5 });
      SH.al.eva = eva;
      for (const [z0, z1, dir] of [[-6.175, -5.6, 1], [-6.75, -6.175, -1]]) {
        const leaf = slab(-.83, -.77, 1.24, 3.25, z0, z1, FACES(HM.wallD, HM.wallD, HM.trim, HM.trim, HM.wallD, HM.wallD));
        leaf.userData.cb = 1; leaf.userData.dir = dir; leaf.userData.z = leaf.position.z;
        slab(-.04, .04, -.75, .75, -.02, .02, eva, leaf).position.set(0, 0, dir > 0 ? -.24 : .24);   // the orange edge stripe on each leaf
        SH.al.inner.leaves.push(leaf);
      }
      SH.al.inner.sol = alS({ x0: -.86, x1: -.74, y0: 1.24, y1: 3.25, z0: -6.75, z1: -5.6, door: SH.al.inner }); SOL.push(SH.al.inner.sol);
      // the outer hatch: a group at the hatch centre so 06m can push and slide it
      SH.al.outer.sol = alS({ x0: -3.75, x1: -3.3, y0: 1.24, y1: 3.3, z0: -6.75, z1: -5.6, door: SH.al.outer }); SOL.push(SH.al.outer.sol);
      const oh = SH.al.outer.g = new T.Group(); oh.position.set(-3.52, 2.27, -6.175); oh.userData.cb = 1; g.add(oh);
      box(.36, 2.02, 1.12, FACES(M.hullDark, eva, HM.trim, HM.trim, HM.trim, HM.trim), 0, 0, 0, oh);
      const wheel = new T.Mesh(new T.TorusGeometry(.2, .025, 8, 24), HM.chrome); wheel.rotation.y = Math.PI / 2; wheel.position.set(.2, -.15, 0); oh.add(wheel); SH.al.wheel = wheel;
      for (let i = 0; i < 3; i++) { const sp = box(.03, .4, .03, HM.chrome, .2, -.15, 0, oh); sp.rotation.x = i * Math.PI / 3; }
      { const win = new T.Mesh(new T.CircleGeometry(.12, 20), HM.darkGlass); win.rotation.y = Math.PI / 2; win.position.set(.185, .55, 0); oh.add(win);
        const rim = new T.Mesh(new T.TorusGeometry(.13, .025, 6, 20), HM.trim); rim.rotation.y = Math.PI / 2; rim.position.set(.19, .55, 0); oh.add(rim); }
      SH.al.hatchSign = screen(oh, .62, .16, 256, 66, (c, w, h) => label(c, w, h, 'ШЛЮЗ 1 · ВЫХОД', { size: 34, bg: '#15181c', fg: '#f0a060', font: FM }), V(.19, .88, 0), Math.PI / 2);
      // bench, helmet shelf, grab rails, floor grate, the orange band
      solidBox(-2.95, -1.25, 1.24, 1.7, -5.5, -5.13, HM.fabric);
      slab(-2.95, -1.25, 1.24, 1.32, -5.52, -5.13, HM.trim);
      slab(-2.95, -1.25, 2.62, 2.66, -5.42, -5.13, HM.trim);
      for (const x of [-2.6, -1.95]) { const hm = new T.Mesh(new T.SphereGeometry(.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * .6), std({ color: 0xd5cfbf, roughness: .6 })); hm.position.set(x, 2.66, -5.26); g.add(hm);
        const vz = new T.Mesh(new T.SphereGeometry(.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), HM.darkGlass); vz.rotation.x = Math.PI / 2; vz.position.set(x, 2.78, -5.36); g.add(vz); }
      for (const z of [-6.95, -5.4]) { const r = cyl(.022, .022, 1.2, HM.chrome, 8, g); r.position.set(-3.26, 2.3, z); r.castShadow = false; }
      slab(-3.28, -.88, 1.245, 1.255, -7.2, -5.16, grate);
      for (const [x0, x1, z0, z1] of [[-3.29, -3.27, -7.24, -6.78], [-3.29, -3.27, -5.57, -5.13], [-3.28, -.88, -7.25, -7.23], [-3.28, -.88, -5.14, -5.12]]) slab(x0, x1, 1.24, 1.52, z0, z1, eva);
      // the beacon over the hatch: dark until the cycle, then it turns (06m)
      const bc = SH.al.beacon = new T.Group(); bc.position.set(-3.1, 3.72, -6.175); bc.userData.cb = 1; g.add(bc);
      const cap = new T.Mesh(new T.CylinderGeometry(.07, .09, .14, 12), glow(0xff3a1a, .25)); bc.add(cap); SH.al.beaconCap = cap;
      SH.al.beaconLamp = lamp(bc, 0, 0, .14, 0xff3a1a, .7, 0);
      SH.al.light = new T.PointLight(0xff9a60, .55, 4.5, 1.8); SH.al.light.position.set(-2.1, 3.45, -6.2); g.add(SH.al.light);
      // the cycle panel: on the aft partition inside the airlock, and a twin in the corridor by the door
      SH.al.panels = [];
      for (const [pos, ry] of [[V(-1.55, 2.25, -7.24), 0], [V(-.735, 2.25, -5.22), Math.PI / 2]]) {
        const pg = new T.Group(); pg.position.copy(pos); pg.rotation.y = ry; g.add(pg);
        box(.46, .62, .03, HM.trim, 0, 0, .0, pg);
        const scr = screen(pg, .4, .3, 256, 192, () => {}, V(0, .1, .018), 0); scr.userData.al = 1;
        const btn = cyl(.055, .055, .04, glow(0xf0a060, 1.6), 18, pg); btn.rotation.x = Math.PI / 2; btn.position.set(0, -.17, .03); btn.userData.cb = 1; btn.castShadow = false;
        const hit = box(.44, .6, .08, HM.off, 0, 0, .04, pg); hit.userData.pick = 'alCycle';
        SH.al.panels.push({ g: pg, scr, btn });
      }
    }
  }
  // ---------- washroom (starboard, z[-4.2,-2.3]) ----------
  solidBox(2.15, 3.3, 1.24, 3.9, -3.55, -2.35, HM.off);                       // the shower stall, solid
  slab(2.13, 2.17, 1.24, 3.4, -3.55, -2.35, HM.showerGlass); slab(2.15, 3.3, 1.24, 3.4, -3.57, -3.53, HM.showerGlass);
  slab(2.15, 3.3, 1.24, 1.32, -3.55, -2.35, HM.chrome);
  { const head = cyl(.12, .12, .04, HM.chrome, 18, g); head.position.set(2.75, 3.45, -2.95); const arm = cyl(.02, .02, .5, HM.chrome, 6, g); arm.rotation.z = Math.PI / 2; arm.position.set(3.05, 3.5, -2.95); }
  { const h = slab(2.0, 3.3, 1.5, 3.4, -3.6, -2.4, HM.off); h.userData.pick = 'shower'; }
  SH.props.water = (() => { const n = 160, pos = new Float32Array(n * 6), r = rng(4); const base = []; for (let i = 0; i < n; i++) base.push([2.45 + r() * .6, -3.25 + r() * .6, r()]);
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3)); const m = new T.LineSegments(gg, new T.LineBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; g.add(m); return { m, pos, base }; })();
  solidBox(2.75, 3.3, 1.24, 2.05, -4.15, -3.6, HM.sheet);                   // basin
  { const mir = new T.Mesh(new T.PlaneGeometry(.55, .7), HM.chrome); mir.position.set(3.28, 2.55, -3.88); mir.rotation.y = -Math.PI / 2; g.add(mir); }
  solidBox(1.0, 1.55, 1.24, 1.7, -2.9, -2.35, HM.sheet);                    // toilet, compact, in the back corner
  // ---------- suit room (starboard, z[-8.28,-4.32]) ----------
  solidBox(2.55, 3.3, 1.24, 3.6, -8.2, -5.42, HM.wallD);                    // the locker bank
  solidBox(2.55, 3.3, 1.24, 3.6, -5.42, -4.45, HM.off);                     // the first locker, open-fronted inside
  slab(3.2, 3.3, 1.24, 3.6, -5.42, -4.45, HM.wallD); slab(2.55, 3.3, 1.24, 1.3, -5.42, -4.45, HM.wallD); slab(2.55, 3.3, 3.55, 3.6, -5.42, -4.45, HM.wallD);
  slab(2.55, 3.3, 1.24, 3.6, -4.5, -4.45, HM.wallD);
  for (let z = -5.43; z > -8.2; z -= .93) slab(2.53, 2.56, 1.3, 3.55, z - .9, z - .03, HM.trim);
  // one locker opens: a suit hangs inside
  const lk = SH.props.locker = new T.Group(); lk.position.set(2.53, 1.3, -4.5); g.add(lk);
  const lkd = box(.04, 2.25, .88, HM.wall, 0, 1.12, -.44, lk); lkd.userData.pick = 'locker';
  box(.05, .5, .05, HM.chrome, -.03, 1.1, -.8, lk);
  const suit = SH.props.suit = new T.Group(); suit.position.set(2.95, 1.3, -4.95); g.add(suit); suit.visible = false;
  { const so = std({ color: 0xd5cfbf, roughness: .7 }), ac = HM.teal;
    const torso = cyl(.2, .17, .62, so, 12, suit); torso.position.y = 1.32; const pack = box(.12, .5, .34, HM.trim, .2, 1.35, 0, suit);
    const helm = new T.Mesh(new T.SphereGeometry(.16, 16, 12), so); helm.position.y = 1.86; suit.add(helm);
    const visor = new T.Mesh(new T.SphereGeometry(.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), HM.darkGlass); visor.position.set(-.07, 1.86, 0); visor.rotation.z = Math.PI / 2; suit.add(visor);
    for (const s of [-1, 1]) { const leg = cyl(.08, .07, .7, so, 8, suit); leg.position.set(0, .7, s * .1); const arm = cyl(.06, .05, .58, so, 8, suit); arm.position.set(0, 1.3, s * .26); const band = cyl(.07, .07, .05, ac, 8, suit); band.position.set(0, 1.08, s * .26); }
    box(.04, .06, .2, ac, -.2, 1.5, 0, suit); }
  solidBox(1.0, 2.3, 1.24, 1.66, -8.25, -7.85, HM.wood);                    // bench along the partition
  { const med = slab(.88, .95, 2.35, 2.85, -7.9, -7.35, HM.sheet); slab(.86, .88, 2.52, 2.68, -7.7, -7.55, HM.red); slab(.86, .88, 2.57, 2.63, -7.78, -7.47, HM.red); }
  // ---------- mess (starboard, z[-11.3,-8.4]) ----------
  solidBox(2.7, 3.3, 1.24, 1.72, -11.2, -8.55, HM.fabric);                  // bench
  slab(3.1, 3.3, 1.72, 2.4, -11.2, -8.55, HM.fabric);                        // backrest
  solidBox(1.75, 2.55, 1.24, 1.95, -10.6, -9.0, HM.wood);                    // table
  SH.statusMesh = screen(g, 1.15, .65, 512, 290, () => {}, V(2.0, 2.65, -11.28), 0);
  SH.statusMesh.userData.pick = 'status';

  // ---------- the cockpit ----------
  // bulkhead and its door
  const ckB = FACES(HM.wall, HM.wall, HM.wall, HM.wall, HM.wall, HM.wallD);
  solidBox(-3.3, -.75, 1.24, 3.9, -11.6, -11.3, ckB); solidBox(.75, 3.3, 1.24, 3.9, -11.6, -11.3, ckB);
  slab(-.75, .75, 3.55, 3.9, -11.6, -11.3, ckB);
  for (const s of [-1, 1]) { const l = slab(s * .78 - .04, s * .78 + .04, 1.25, 3.57, -11.29, -11.25, glow(0x63d3d8, 2)); l.castShadow = false; SH.doorLights.push(l); }
  // ---------- the bridge: the old cockpit, moved whole onto the upper deck in the nose (CKROOT, 18.12) ----------
  // Everything below keeps the cockpit's old coordinates; CKROOT carries it 3.2 m up and 19.8 m forward, so its floor (1.2) is
  // the upper deck's floor (4.4) and the seat sits in the new glass nose. SOL gets the shifted boxes (walking is in the ship frame).
  {
    const g = CKROOT, slab = (x0, x1, y0, y1, z0, z1, mat) => slabS(x0, x1, y0, y1, z0, z1, mat, CKROOT);
    const solidBox = (x0, x1, y0, y1, z0, z1, mat, extra) => { const m = slab(x0, x1, y0, y1, z0, z1, mat), o = CK_OFF; const s = { x0: x0 + o.x, x1: x1 + o.x, y0: y0 + o.y, y1: y1 + o.y, z0: z0 + o.z, z1: z1 + o.z, m, ck: true }; if (extra) Object.assign(s, extra); SOL.push(s); return m; };
    // the bridge's own aft bulkhead: an open arch into the upper deck
    solidBox(-3.3, -.75, 1.24, 3.9, -11.6, -11.3, ckB); solidBox(.75, 3.3, 1.24, 3.9, -11.6, -11.3, ckB);
    slab(-.75, .75, 3.55, 3.9, -11.6, -11.3, ckB);
    // floor, under-hull, side sills, lower nose ahead of the dash
    slab(-2.9, 2.9, .55, 1.2, -15.95, -11.6, M.hullDark);
    slab(-2.55, 2.55, 1.2, 1.24, -15.9, -11.6, HM.floor);
    solidBox(-2.95, -2.55, .55, 2.25, -15.95, -11.6, FACES(HM.wallD, M.hull, HM.trim, M.hull, M.hull, M.hull));
    solidBox(2.55, 2.95, .55, 2.25, -15.95, -11.6, FACES(M.hull, HM.wallD, HM.trim, M.hull, M.hull, M.hull));
    // the nose drops away like a helicopter's: from the floor line (1.2) at the dash to .2 at the tip, so from the seat everything
    // opaque ahead of the screens sits more than 29 degrees under the eye and the glass runs down past the screens (bottom band under 25% of the frame)
    { const n = new T.Mesh(taper(5.9, 1.0, 2.6, .55, .1, -.55), M.hull); n.position.set(0, .7, -17.25); n.castShadow = true; g.add(n); }
    // consoles and the dash: their tops stay well under the eye
    for (const s of [-1, 1]) {
      solidBox(s > 0 ? 1.35 : -2.55, s > 0 ? 2.55 : -1.35, 1.24, 1.9, -15.0, -12.6, HM.wallD);
      const top = slab(-.6, .6, -.03, .03, -1.2, 1.2, HM.trim); top.position.set(s * 1.95, 1.98, -13.8); top.rotation.z = s * .35; top.name = 'consoleTop' + (s < 0 ? 'L' : 'R');
    }
    // the dash stays low (top at 1.76): from the seat everything opaque in front sits more than 27 degrees under the eye
    solidBox(-2.55, 2.55, 1.24, 1.64, -15.9, -15.0, HM.wallD);
    const dash = new T.Group(); dash.position.set(0, 1.58, -15.3); g.add(dash);
    box(3.4, .12, .9, HM.trim, 0, 0, 0, dash);   // the dash top: flat and low, under the matte glareshield
    // (the old full-width dash display is gone: the four screen islands and the hologram carry everything it showed)
    SH.mfd = [];   // the camera screens are built with the rest of the cockpit (06d)
    // the power switch on the right of the dash: lift the guard, flip the switch. The comm button on the left one.
    const pw = SH.props.power = new T.Group(); pw.position.set(1.95, 2.01, -15.1); pw.rotation.x = .3; g.add(pw);
    box(.16, .03, .22, HM.trim, 0, 0, 0, pw);
    const sw = SH.props.sw = new T.Group(); sw.position.set(0, .02, 0); pw.add(sw);
    box(.025, .1, .025, HM.chrome, 0, .05, 0, sw); box(.04, .03, .04, HM.red, 0, .1, 0, sw);
    const gd = SH.props.guard = new T.Group(); gd.position.set(0, .02, .1); pw.add(gd);
    box(.1, .13, .02, std({ color: 0xd23a2a, roughness: .4, transparent: true, opacity: .85 }), 0, .06, -.1, gd).geometry.translate(0, 0, 0);
    box(.1, .02, .2, std({ color: 0xd23a2a, roughness: .4, transparent: true, opacity: .85 }), 0, .13, -.01, gd);
    SH.props.pwLamp = box(.03, .01, .03, glow(0xe2574c, 2), .06, .02, -.08, pw);
    { const h = box(.2, .2, .26, HM.off, 0, .08, 0, pw); h.userData.pick = 'power'; }
    const cb = SH.props.comm = new T.Group(); cb.position.set(-1.95, 2.01, -15.1); cb.rotation.x = .3; g.add(cb);
    box(.18, .03, .18, HM.trim, 0, 0, 0, cb);
    SH.props.commCap = cyl(.055, .055, .04, glow(0xf0b22e, 1.2), 18, cb); SH.props.commCap.position.y = .03;
    { const h = box(.2, .16, .2, HM.off, 0, .06, 0, cb); h.userData.pick = 'comm'; }
    // pilot seat
    const seat = SH.seat = new T.Group(); seat.position.set(0, 1.25, -13.8); g.add(seat);
    box(.7, .5, .7, M.dark, 0, .25, 0, seat); box(.72, .18, .7, HM.fabric, 0, .55, 0, seat); box(.7, .95, .16, HM.fabric, 0, 1.08, .32, seat); box(.4, .28, .14, HM.fabric, 0, 1.68, .34, seat);
    box(.74, .05, .05, HM.teal, 0, 1.56, .4, seat);
    for (const s of [-1, 1]) { box(.12, .12, .5, M.dark, s * .42, .86, -.05, seat); box(.12, .1, .14, M.black, s * .42, .95, -.3, seat); }
    // the canopy: glass on the sides, top and front only (never a sheet under the eye), dark struts on its edges
    { const geo = taper(5.4, 2.2, 5.6, .62, 1.477, -.925);   // the front pane runs from the dropped nose (.75) up to 4.0: its top frame is 24 degrees over the eye, out of the resting frame
      const cn = new T.Mesh(geo, [M.glass, M.glass, M.glass, HM.off, HM.off, M.glass]); cn.position.set(0, 3.3, -14.3); cn.renderOrder = 2; g.add(cn);
      M.glass.side = T.DoubleSide;
      const P = (x, y, z) => V(x, y, z);
      const c = [P(-2.7, 2.2, -11.5), P(2.7, 2.2, -11.5), P(-2.7, 4.4, -11.5), P(2.7, 4.4, -11.5), P(-1.67, .75, -17.1), P(1.67, .75, -17.1), P(-1.67, 4.0, -17.1), P(1.67, 4.0, -17.1)];
      const strut = (a, b, t = .04) => { const d = b.clone().sub(a), m = new T.Mesh(new T.BoxGeometry(t, t, d.length()), M.black); g.add(m); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); return m; };
      // thin struts (4 cm) as on Elite's and Star Citizen's bubble canopies: each is a hairline in the frame, never a pillar
      strut(c[0], c[4]); strut(c[1], c[5]); strut(c[2], c[6], .07); strut(c[3], c[7], .07); strut(c[4], c[5]); strut(c[6], c[7], .07); strut(c[4], c[6]); strut(c[5], c[7]);
      strut(P(0, 4.4, -11.5), P(0, 4.0, -17.1));
      for (const s of [-1, 1]) strut(P(s * 2.2, 2.2, -14.3), P(s * 2.2 * .99, 3.95, -14.3));
    }
    SH.cockLight = new T.PointLight(0x9fd6ff, .25, 5.5, 2); SH.cockLight.position.set(0, 3.2, -13.6); g.add(SH.cockLight);
  }
  slab(-2.75, 2.75, 3.9, 4.45, -11.75, -11.45, M.hull);

  // ---------- doors: two leaves that slide into the walls ----------
  const mkDoor = (z, h) => {
    const d = { z, h, open: 0, leaves: [] };
    for (const s of [-1, 1]) {
      const leaf = slab(Math.min(0, .76 * s), Math.max(0, .76 * s), 1.24, 1.24 + h, z - .06, z + .06, FACES(HM.wallD, HM.wallD, HM.trim, HM.trim, HM.wallD, HM.wallD));   // bare metal leaves: the door reads apart from the painted wall
      leaf.geometry.translate(leaf.position.x, 0, 0); leaf.position.x = 0; leaf.userData.s = s;   // the leaf spans from the door centre to its side
      const stripe = slab(-.02, .02, 1.5, 1.24 + h - .25, z - .07, z + .07, HM.teal, leaf); stripe.position.set(s * .06, 0, 0);
      d.leaves.push(leaf);
    }
    d.sol = { x0: -.75, x1: .75, y0: 1.24, y1: 1.24 + h, z0: z - .08, z1: z + .08, door: d }; SOL.push(d.sol);
    SH.doors.push(d); return d;
  };
  mkDoor(-2.15, 2.36); mkDoor(-11.45, 2.3);

  // ---------- outside: (the habitat's spine, radiators, antenna and dome went: the upper deck sits on its roof now, 02s3) ----------
  for (const s of [-1, 1]) for (const [z0, z1] of s < 0 ? [[-11.35, -6.95], [-5.4, -2.55]] : [[-11.35, -2.55]]) box(.06, .5, z1 - z0, M.paint, s * 3.78, 2.2, (z0 + z1) / 2, g);   // port: the airlock collar breaks the band
  { const kh = new T.Mesh(new T.PlaneGeometry(2.4, .5), new T.MeshStandardMaterial({ map: canvasTex(256, 54, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1a1c20'; c.font = '700 40px ' + FT; c.textBaseline = 'middle'; c.fillText('К-12 · ДОМ', 6, 30); }), transparent: true, roughness: .5 })); kh.position.set(3.765, 3.5, -5.3); kh.rotation.y = Math.PI / 2; g.add(kh); }
  // ---------- exterior: a cleaner silhouette ----------
  for (const s of [-1, 1]) {
    box(.03, .06, 14.2, HM.tealGlow, s * 4.34, 2.0, 5, g);                                       // teal pinstripe along the hold
    const ch = box(.5, .5, 14.2, M.hull, s * 4.05, 6.7, 5, g); ch.rotation.z = Math.PI / 4; ch.scale.set(1, 1, 1);   // chamfered top edges
    const fin = new T.Mesh(taper(.12, 1.6, 3.6, 1, .35), M.hullDark); fin.position.set(s * 5.6, 4.9, 10.4); fin.castShadow = true; g.add(fin);
    const ig = new T.Mesh(new T.TorusGeometry(1.12, .06, 8, 32), glow(0x7fc8ff, 2.2)); ig.position.set(s * 5.6, 3.1, 13.0); g.add(ig); SH.engines[s < 0 ? 0 : 1].ring = ig;
    const ia = new T.Mesh(new T.TorusGeometry(1.3, .14, 10, 32), M.steel); ia.position.set(s * 5.6, 3.1, 4.0); g.add(ia);
    for (const z of [-15.2, 11.6]) { const r = box(.34, .34, .34, M.hullDark, s * (z < 0 ? 2.75 : 4.35), z < 0 ? 2.3 : 6.4, z, g); box(.12, .12, .05, M.black, 0, 0, z < 0 ? -.19 : .19, r); }
    box(.04, .04, 8.6, glow(0xfff3dc, 1.2), s * 3.77, 1.0, -6.95, g).castShadow = false;             // under-skirt light line on the habitat
    // ribs down the hold's flanks every two metres, light steel on the grey hull: the rhythm of a working hull
    for (let z = -1; z <= 11; z += 2) { const rb = box(.14, 4.8, .26, M.steel, s * 4.4, 3.9, z, g); rb.castShadow = false; }
    // the second mass: the habitat module in the company's amber, with a dark band under it (three masses from any side:
    // amber living module, grey hold, dark keel and engines)
    for (const [z0, z1] of s < 0 ? [[-11.5, -6.95], [-5.4, -2.5]] : [[-11.5, -2.5]]) {
      const lv = slab(Math.min(s * 3.75, s * 3.79), Math.max(s * 3.75, s * 3.79), 2.35, 3.85, z0, z1, M.paint); lv.castShadow = false;
      const db = slab(Math.min(s * 3.75, s * 3.8), Math.max(s * 3.75, s * 3.8), 2.15, 2.35, z0, z1, M.hullDark); db.castShadow = false; }
    // nav lights: white at the tail of each fin
    blinker(g, s * 5.6, 5.75, 12.1, 0xffffff, 1.4, s < 0 ? 0 : .5, 1.1);
  }
  SH.landing = [];

  for (const s of [-1, 1]) { const l = lamp(g, s * 1.6, .5, -16.9, 0xfff3dc, 1.2, 0); SH.landing.push(l); }
  SH.nav.push(lamp(g, -2.95, 1.8, -15.9, 0xe2574c, .6, 4), lamp(g, 2.95, 1.8, -15.9, 0x7fd8a0, .6, 4));
  SH.strobe = lamp(g, 0, 7.1, 8, 0xffffff, 1.2, 0);
  blinker(g, 0, -.15, 5, 0xe2574c, 1.1, .3, 1.4);   // the red anti-collision beacon under the belly
}
function shipFrame(o) { o.updateMatrixWorld(); }
// ---------- anchors (ship-local, wave 2): where the other systems meet the ship ----------
// airlock: floor centre of the airlock room; airlockHatch: the outer hatch centre on the hull (the tug in 06j docks 8 m out from it);
// hold: floor centre of the hold between the two slots; ramp: the ramp's hinge at the hold floor; rampFoot: where the ramp meets the
// hangar floor when down; cockpit: the pilot seat; engineering: floor centre of the engineering bay in the aft hold (06m).
const SHIPANCHOR = {
  airlock: V(-2.1, 1.24, -6.18).add(AL_OFF), airlockHatch: V(-3.52, 2.27, -6.175).add(AL_OFF), hold: V(0, 1.26, 5.5), ramp: V(0, 1.2, 12), rampFoot: V(0, 0, 16.75),
  cockpit: V(0, 1.25, -13.8), engineering: V(0, 1.26, 10),
};
if (typeof window !== 'undefined') window.SHIPANCHOR = SHIPANCHOR;
// ================= the ships' shapes as data: cross-sections along the length (the skeleton) =================
// One file for the shape of each ship. The game lofts the skin from it (02s4-skin.js) and tools/skeleton.html draws the
// same numbers as frames and stringers in four views, so a section can be checked before the hull is dressed.
// Ship frame: metres, nose toward -z, up +y, starboard +x; the floor of the hold is y 1.2.
// A station is a half-section at one z: { z, w, yb, yt, cb, ct, ym, s, open?, lip? }
//   w half width, yb bottom, yt top, cb belly chamfer, ct top chamfer, ym the crease at the deck line, s the strake that
//   stands out there, open: no roof (the lip at x = lip carries the canopy or the roof doors).
// Plain data only: the file also loads on its own in tools/skeleton.html.
const SHAPE = (() => {
  const body = (z, o = {}) => Object.assign({ z, w: 4.1, yb: .45, yt: 8.3, cb: .5, ct: .7, ym: 4.35, s: .32 }, o);
  const chin = (z, w, yb, yt, lip) => ({ z, w, yb, yt, cb: Math.min(.6, w * .3), ct: .35, ym: Math.min(yt - .5, yb + (yt - yb) * .6), s: .12, open: true, lip });
  const hold = (z, o = {}) => Object.assign({ z, w: 4.65, yb: .45, yt: 6.62, cb: .55, ct: .3, ym: 4.35, s: .3, open: true, lip: 4.3 }, o);
  const spine = (z, w, h) => ({ z, w, yb: 8.25, yt: 8.25 + h, cb: .01, ct: Math.min(.5, w * .4), ym: 8.27, s: 0 });
  return {
    k12: {
      // the bridge's chin under the canopy: the lip follows the canopy's sill (x 1.67 at its front, 2.7 at its back)
      chin: [chin(-38.6, 1.75, 2.55, 3.5, 1.55), chin(-37.2, 2.35, 1.55, 4.0, 1.67), chin(-35.6, 3.1, .95, 4.5, 2.0), chin(-33.2, 3.4, .65, 5.0, 2.35), chin(-31.4, 3.55, .5, 5.4, 2.7)],
      // both decks; on the port side the body breaks round the airlock's hatch (z -7.0..-5.35)
      body: [body(-31.0, { w: 3.95, yt: 8.0, ym: 4.6 }), body(-29.0), body(-7.0), body(-5.35), body(-2.3)],
      gap: [-7.0, -5.35],
      // the hold, open on top for the roof doors
      hold: [hold(-2.3), hold(12.45, { w: 4.6 })],
      spine: [spine(-28.5, .4, .35), spine(-22, 1.5, .9), spine(-8, 2.2, 1.2), spine(-2.6, 2.0, 1.0)],
      turrets: [-21, -10],
      // the engine pods: centre x (each side), y, and rings [z, radius] from the intake to the exhaust
      pods: { x: 10.4, y: 4.4, sides: 8, rings: [[-1.2, 1.5], [0, 2.35], [3, 2.75], [11, 2.75], [15.5, 2.5], [17.6, 2.05]] },
    },
    // K-12 v2, 90 x 60 x 20 m (Alex, 18.12), read off his two references with one scale each: the side cut-away (1565 px from
    // the nose to the tail = 90 m, 0.0575 m/px, the hull's bottom line at y 549) and the deck plan (1950 px = 90 m, 0.0462 m/px,
    // the centre line at x 588). Rows: [z from the nose, top, bottom, half width] in metres above the hull's bottom; the
    // ship frame puts the nose at z -50 and lifts the bottom 1 m off the ground (the gear). The section's chamfers, crease and
    // strake follow its height (secV2). Checked by drawing the rows back over both pictures (shots/k12v2-*-overlay.png).
    k12v2: (() => {
      const ROWS = [[0, 7.6, 7.0, .5], [2.3, 10.0, 6.2, 3.0], [6.0, 10.7, 5.1, 3.5], [9.5, 11.2, 4.3, 3.4], [11.8, 11.4, 2.7, 3.3], [15.2, 11.5, 1.7, 3.4],
        [18.7, 11.3, .9, 4.0], [22.1, 11.2, .25, 4.9], [25.5, 11.8, 0, 5.4], [28.5, 13.9, 0, 5.9], [34.2, 13.6, 0, 6.9], [39.7, 13.7, .4, 8.5],
        [42, 14.0, .6, 11.5], [50, 14.3, .6, 12.5], [57.5, 14.7, .6, 12.0], [64, 15.0, .6, 11.8], [66.5, 15.1, .6, 7.0], [71, 15.2, .8, 6.8],
        [72.7, 12.9, 1.2, 6.6], [78, 12.4, 2.0, 6.3], [84, 11.0, 1.8, 6.5], [89, 8.4, 5.2, 4.0]];
      // (the hold ends at z 34 = 84 m from the nose, where the ramp drops out of the open tail: 02s5 cuts the body there)
      const Z0 = -50, Y0 = 1.0;
      const secV2 = ([z, t, b, w]) => { const h = t - b; return { z: z + Z0, w, yb: b + Y0, yt: t + Y0, cb: Math.min(w * .5, h * .14), ct: Math.min(w * .45, h * .16), ym: b + Y0 + h * .42, s: Math.min(.5, w * .04) }; };
      // the side nacelles of the plan: 37..88 m from the nose, x 14.3..30 m, about 9 m tall around y 7 (the cut-away's aft engine)
      // (round in section, as the cut-away's aft engine and the reference views show: a thick cylinder with a round intake
      // forward and a big round exhaust aft; the plan's 60 m span is the nacelle plus a thin blade outboard of it)
      const nac = (z, r) => ({ z: z + Z0, x: 19, w: r, yb: 7.4 - r + Y0, yt: 7.4 + r + Y0 });
      return { rows: ROWS, body: ROWS.map(secV2), nacelle: [nac(37, 2.4), nac(39.5, 3.9), nac(44, 4.5), nac(80, 4.5), nac(85.5, 4.2), nac(88.5, 3.7)],
        blade: { x0: 23.3, x1: 30, z0: 46 + Z0, z1: 82 + Z0, sweep: 7, t: .6, y: 7.4 + Y0 },
        turrets: [34 + Z0, 61 + Z0], decks: { low: 1.7 + Y0, lowTop: 6.8 + Y0, up: 7.1 + Y0, upTop: 12.3 + Y0 }, size: [90, 60, 20] };
    })(),
  };
})();
if (typeof window !== 'undefined') window.SHAPE = SHAPE;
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
    // (the outer skin is the lofted hull of 02s4)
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
  slab(-3.3, 3.3, DECK.top, DECK.top + .4, DECK.bridge - .3, -2.0, FACES(M.hull, M.hull, M.hull, HM.wall, M.hull, M.hull));   // inside the skin's roof (02s4)
  // (the spine and its turrets are in the skin, 02s4)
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
  // (the chin under the bridge, the pods and their pylons are in the skin, 02s4)
}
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
  // ---------- the stations: the skeleton's numbers (02s0-shape.js) ----------
  const K = SHAPE.k12, CHIN = K.chin, gi = K.body.findIndex(st => st.z === K.gap[0]);
  const BODY_A = K.body.slice(0, gi + 1), BODY_B = K.body.slice(gi + 1), BODY_S = K.body.filter(st => st.z !== K.gap[0] && st.z !== K.gap[1]);
  const HOLD = K.hold;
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
  { for (const sx of [-1, 1]) loft(K.spine, sx);
    for (const z of K.turrets) {
      const dome = new T.Mesh(new T.SphereGeometry(1.15, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), SKIN.dark); dome.position.set(0, 9.35, z); dome.castShadow = true; g.add(dome);
      const ring = cyl(1.25, 1.25, .2, SKIN.paint, 24, g); ring.position.set(0, 9.35, z);
      for (const x of [-.32, .32]) { const b = cyl(.09, .11, 2.6, SKIN.dark, 10, g); b.rotation.x = Math.PI / 2; b.position.set(x, 9.9, z - 1.6); }
    }
  }
  // ---------- the engine pods: eight-sided nacelles on swept pylons, intake forward, a big exhaust bell aft ----------
  SKIN.pods = [];
  for (const sx of [-1, 1]) {
    const PD = K.pods, cx = sx * PD.x, cy = PD.y, N = PD.sides;
    const ring = (z, r) => { const R = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2 + Math.PI / N; R.push(V(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .9, z)); } return R; };
    const rings = PD.rings.map(([z, r]) => ring(z, r));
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
// ================= K-12 v2, step 1: the skin over the skeleton (90 x 60 x 20 m, Alex 18.12) =================
// The K-12 since 18.12 (V2ON, 01-base): every system moved over (docks, ramp, airlock, boarding, the fight) and it became the
// default; #ship=old still builds the old hull until its code is taken out.
// The skin is lofted over the skeleton's stations (02s0-shape.js, k12v2): flat faces, flat colours (no textures), the form
// read by its planes. The section: a flat belly with a chamfer, a strake at the crease, a lower side, a shoulder line,
// an upper side leaning in, a chamfered roof. Paint above the strake, graphite below; the bridge glass on the nose's roof.
const V2 = { on: V2ON, g: null, meshes: [] };   // V2ON: 02s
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
  function loft2(stations, sx, section, matFn, caps = true, capB = caps) {
    const S = stations.map(st => section(st).map(([x, y]) => V(sx * x, y, st.z)));
    const tris = MATS.map(() => []);
    const add = (mi, a, b, c) => tris[mi].push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < S.length - 1; k++) for (let j = 0; j < S[k].length - 1; j++) {
      const a = S[k][j], b = S[k][j + 1], c = S[k + 1][j + 1], d = S[k + 1][j], mi = matFn(k, j);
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
  for (const sx of [-1, 1]) loft2(BODY, sx, sec2, matOf, true, false);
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
// ================= K-12 v2, step 2: the decks and rooms in the 90 m hull (the K-12 since 18.12) =================
// The rooms follow Alex's deck plan from the nose aft (its pixels to metres: z from the nose = (y - 40) * 0.0462) and the
// side cut-away for the lower deck. Ship frame: the nose at z -50, the hull's bottom 1 m off the ground.
//   upper deck, floor 8.1, ceiling 13.1: bridge | support stations | escape pods | lift and ladder | rec room |
//                                        living quarters (a ring corridor round four cabins) | aft lifts | engineering
//   lower deck, floor 2.7, ceiling 7.8:  forward bay (lockers, the armory) | the mid bay (jump seats, the medical bay) |
//                                        the cargo hold with the ramp in the tail
// Lifts join the decks (Starlancer has them; the forward one by the ladder, two aft by the cabins): a platform you stand on,
// E calls it to the other deck, about 3 s. Every wall is solid (V2.sol), every floor is walkable (V2.walk), the same boxes.
// Flat colours, no textures. A first pass: rooms as boxes with their main furniture; detail comes in later passes.
if (V2.on) {
  const K = SHAPE.k12v2, g = V2.g;
  const D = V2.D = { low: 2.7, lowTop: 7.8, up: 8.1, upTop: 13.1 };
  V2.sol = []; V2.walk = []; V2.lifts = [];
  const C = {
    wall: std({ color: 0xd8d4cb, roughness: .6, metalness: .1 }), wallD: std({ color: 0x4c535b, roughness: .5, metalness: .35 }),
    floor: std({ color: 0x3e434a, roughness: .7, metalness: .3 }), ceil: std({ color: 0xcfcbc2, roughness: .7, metalness: .1 }),
    trim: std({ color: 0x2a2e33, roughness: .45, metalness: .6 }), fabric: std({ color: 0x2c4a55, roughness: .9 }), wood: std({ color: 0x8a6040, roughness: .55 }),
    orange: std({ color: 0xd8692a, roughness: .55, metalness: .2 }), red: std({ color: 0xb8322b, roughness: .5 }), steel: std({ color: 0x8a9096, roughness: .4, metalness: .7 }),
    light: glow(0xfff0dc, 1.6), teal: glow(0x63d3d8, 1.5),
  };
  V2.C = C;
  const box2 = (x0, x1, y0, y1, z0, z1, mat, solid = false) => {
    const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m);
    if (solid) V2.sol.push({ x0, x1, y0, y1, z0, z1 });
    return m;
  };
  // a horizontal slab with a hole [hx0, hx1, hz0, hz1] cut out: four pieces round it
  const slabHole = (x0, x1, y0, y1, z0, z1, mat, H) => {
    if (!H) return box2(x0, x1, y0, y1, z0, z1, mat);
    const [hx0, hx1, hz0, hz1] = H;
    box2(x0, x1, y0, y1, z0, hz0, mat); box2(x0, x1, y0, y1, hz1, z1, mat); box2(x0, hx0, y0, y1, hz0, hz1, mat); box2(hx1, x1, y0, y1, hz0, hz1, mat);
  };
  // the hull's inner half width at a ship z: the skeleton's rows, less the skin and the frames
  const hw = z => { const zn = z + 50, R = K.rows; let i = 0; while (i < R.length - 2 && R[i + 1][0] < zn) i++; const [a, , , wa] = R[i], [b, , , wb] = R[i + 1]; const u = clamp((zn - a) / (b - a), 0, 1); return wa + (wb - wa) * u; };
  const inner = (z0, z1, k = .82) => { let m = 99; for (let z = z0; z <= z1; z += .5) m = Math.min(m, hw(z)); return Math.max(1.2, m * k - .3); };
  // a room: floor, ceiling, side walls, a light strip; its aft wall with a doorway on the centre line (door 1.8 x 2.5)
  function room(deck, z0, z1, name, o = {}) {
    const y0 = deck === 'up' ? D.up : D.low, y1 = deck === 'up' ? D.upTop : D.lowTop, w = o.w || inner(z0, z1, deck === 'up' ? .86 : .78);
    slabHole(-w, w, y0 - .25, y0, z0, z1, C.floor, o.holeF);
    if (!o.canopy) {   // the bridge has no ceiling or walls of its own: the glass of the nose is its room
      slabHole(-w, w, y1, y1 + .2, z0, z1, C.ceil, o.holeC);
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * w, s * (w + .25)), x1 = Math.max(s * w, s * (w + .25)), d = o.door2 && o.door2[0] === s ? o.door2 : null;
        if (!d) { box2(x0, x1, y0, y1, z0, z1, C.wall, true); continue; }
        // a side door [side, z0, z1, height]: the wall in three pieces round it
        box2(x0, x1, y0, y1, z0, d[1], C.wall, true); box2(x0, x1, y0, y1, d[2], z1, C.wall, true); box2(x0, x1, y0 + d[3], y1, d[1], d[2], C.wall, true);
      }
    } else for (const s of [-1, 1]) V2.sol.push({ x0: Math.min(s * w, s * (w + .25)), x1: Math.max(s * w, s * (w + .25)), y0, y1: y0 + 2, z0, z1 });
    ROOMS.push({ deck, z0, z1, w, open: !!o.open, door: o.door || 1.8, light: o.light, tail: o.tail });
    if (!o.canopy) for (const s of [-1, 1]) {   // the light strips; one that would cross the stair's well stops short of it
      const x = s * (w - .4), H = o.holeC, cut = H && x > H[0] - .2 && x < H[1] + .2;
      for (const [a, b] of cut ? [[z0 + .3, H[2] - .2], [H[3] + .2, z1 - .3]] : [[z0 + .3, z1 - .3]]) if (b - a > .3) box2(x - .04, x + .04, y1 - .05, y1, a, b, C.light).castShadow = false;
    }
    { const W0 = { x0: -w + .3, x1: w - .3, z0: z0 - .02, z1: z1 + .02, h: y0 };   // floors meet under the walls: no gap to fall into
      if (!o.holeF) V2.walk.push(W0);
      else { const [hx0, hx1, hz0, hz1] = o.holeF;   // round the stair's well: there the stair is the only floor
        V2.walk.push(Object.assign({}, W0, { z1: hz0 }), Object.assign({}, W0, { z0: hz1 }), Object.assign({}, W0, { x1: hx0, z0: hz0, z1: hz1 }), Object.assign({}, W0, { x0: hx1, z0: hz0, z1: hz1 })); } }
    if (name) { const sg = screen(g, Math.min(2.4, w), .32, 256, 40, (c, w2, h2) => label(c, w2, h2, name, { size: 22, bg: '#1d2328', fg: '#e8e2d4' }), V(0, Math.min(y1 - .4, y0 + 2.9), z1 - .14), Math.PI); sg.castShadow = false; }
    return { y0, y1, w, z0, z1 };
  }
  // a cross wall at z with a doorway of width dw on the centre line
  function partition(y0, y1, z, w, dw = 1.8) {
    box2(-w, -dw / 2, y0, y1, z - .15, z + .15, C.wall, true); box2(dw / 2, w, y0, y1, z - .15, z + .15, C.wall, true);
    box2(-dw / 2, dw / 2, y0 + 2.6, y1, z - .15, z + .15, C.wall, false);
    for (const s of [-1, 1]) box2(s * (dw / 2 + .04) - .03, s * (dw / 2 + .04) + .03, y0, y0 + 2.6, z - .17, z + .17, C.teal).castShadow = false;
  }
  // ---------- upper deck ----------
  const R = {}, ROOMS = [];
  R.bridge = room('up', -48.2, -43.0, '', { w: 2.6, canopy: true });
  R.support = room('up', -43.0, -35.0, 'МОСТИК ↑ · ПОСТЫ');
  R.pods = room('up', -35.0, -26.5, 'КАПСУЛЫ');
  // the stair between the decks, port side of the forward lift: its well cuts the lift room's floor and the forward bay's ceiling
  const STR = { x0: -2.3, x1: -1.2, zb: -27.6, zt: -22.6, wx0: -2.6, wx1: -.9 }; V2.stair = STR;   // wx: the well, .3 m wider each side than the treads, so a climber's head clears the deck's edge
  R.liftF = room('up', -26.5, -21.5, 'ЛИФТ · ТРАП', { holeF: [STR.wx0, STR.wx1, -26.5, STR.zt] });
  R.rec = room('up', -21.5, -10.3, 'КАЮТ-КОМПАНИЯ', { light: true });
  R.quarters = room('up', -10.3, 14.2, 'КАЮТЫ', { w: 10.6, light: true });
  R.liftA = room('up', 14.2, 16.6, '', { w: 5.6 });
  R.eng = room('up', 16.6, 28.0, 'МАШИННОЕ ОТДЕЛЕНИЕ', { light: true });   // ends where the roof comes down to the tail
  // ---------- lower deck ----------
  // the airlock's inner door in the port wall (ALROOT, 02s: old z -6.75..-5.6 and 2.01 m tall, carried by AL_OFF)
  R.bayF = room('low', -35.5, -21.5, 'ОРУЖЕЙНАЯ · ШЛЮЗ', { holeC: [STR.wx0, STR.wx1, -26.5, STR.zt], door2: [-1, -6.75 + AL_OFF.z, -5.6 + AL_OFF.z, 2.01] });
  R.bayM = room('low', -21.5, 6.0, 'ДЕСАНТНЫЙ ОТСЕК · МЕДПОСТ', { light: true });
  R.hold = room('low', 6.0, 34.0, 'ТРЮМ', { light: true, tail: true });   // open at the back for the ramp
  box2(-R.bayF.w, R.bayF.w, D.low, D.lowTop, -35.8, -35.5, C.wallD, true);   // the forward bay's front wall
  // the walls across: between two rooms one wall as wide as the wider of them, so no step leaves a gap onto the skin (which is
  // one-sided); the last room of each deck gets a closed end; the first one's front wall is the dash or the bay's front
  for (const deck of ['up', 'low']) {
    const L2 = ROOMS.filter(r => r.deck === deck), y0 = deck === 'up' ? D.up : D.low, y1 = deck === 'up' ? D.upTop : D.lowTop;
    for (let i = 0; i < L2.length; i++) {
      const r = L2[i], nx = L2[i + 1];
      if (nx) { const w = Math.max(r.w, nx.w) + .25; partition(y0, y1, r.z1, w, Math.min(r.door, nx.door)); }
      else if (r.tail) { const dw = 6.6, dh = 5.0;   // the ramp's opening, 6.6 x 5 m, framed in amber
        box2(-r.w - .25, -dw / 2, y0, y1, r.z1 - .3, r.z1, C.wallD, true); box2(dw / 2, r.w + .25, y0, y1, r.z1 - .3, r.z1, C.wallD, true); box2(-dw / 2, dw / 2, y0 + dh, y1, r.z1 - .3, r.z1, C.wallD);
        for (const sx of [-1, 1]) box2(sx * dw / 2 - .08, sx * dw / 2 + .08, y0, y0 + dh, r.z1 - .32, r.z1 + .02, C.orange); }
      else box2(-r.w - .25, r.w + .25, y0, y1, r.z1, r.z1 + .3, C.wallD, true);
      // and the steps between widths: a short wall along the room's end where the neighbour is wider
      if (nx && Math.abs(nx.w - r.w) > .05) { const a = Math.min(nx.w, r.w), b = Math.max(nx.w, r.w), z = r.z1; for (const sgn of [-1, 1]) box2(Math.min(sgn * a, sgn * b), Math.max(sgn * a, sgn * b), y1, y1 + .2, z - .15, z + .15, C.ceil); }
      if (r.light) { const l = new T.PointLight(0xffe8d0, 1.4, Math.max(10, (r.z1 - r.z0) * .9), 1.6); l.position.set(0, y1 - .5, (r.z0 + r.z1) / 2); g.add(l); }
    }
  }
  // ---------- the lifts: a platform in a shaft with a frame; E calls it to the other deck ----------
  function lift(x, z, wx = 2.2, wz = 2.2) {
    const L = { x, z, wx, wz, y: D.low, to: D.low, t: 0 };
    const pl = box2(x - wx / 2, x + wx / 2, -.12, 0, z - wz / 2, z + wz / 2, C.steel); pl.position.y = L.y; L.m = pl;
    box2(x - wx / 2 - .1, x + wx / 2 + .1, D.lowTop, D.up, z - wz / 2 - .1, z + wz / 2 + .1, C.trim);   // the slab between the decks round the shaft (open in the middle)
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box2(x + dx * wx / 2 - .06, x + dx * wx / 2 + .06, D.low, D.upTop, z + dz * wz / 2 - .06, z + dz * wz / 2 + .06, C.orange, true);
    const hit = box2(x - wx / 2, x + wx / 2, D.low, D.upTop, z - wz / 2, z + wz / 2, HM.off); hit.userData.pick = 'v2lift:' + V2.lifts.length;
    V2.lifts.push(L); return L;
  }
  lift(2.6, -24.0);                                  // forward, by the ladder (the plan's «Lift»)
  lift(-4.2, 15.4, 2.0, 2.0); lift(4.2, 15.4, 2.0, 2.0);   // aft, by the cabins (the plan's «Lifts»)
  // the stair: 18 treads, 5.4 m up over 5 m (a ship's stair, steep); a rail round its well on the upper deck; nobody walks under it
  { const S2 = V2.stair, n = 18, rise = D.up - D.low, run = S2.zt - S2.zb;
    V2.stairH = z => D.low + rise * clamp((z - S2.zb) / run, 0, 1);
    for (let i = 1; i <= n; i++) { const z = S2.zb + run * i / n, y = D.low + rise * i / n; box2(S2.x0, S2.x1, y - .06, y, z - run / n, z, C.steel); }
    for (const x of [S2.x0 - .04, S2.x1 + .04]) { const L = Math.hypot(run, rise), sg = new T.Mesh(new T.BoxGeometry(.06, .3, L), C.trim);
      sg.scale.z = (L - .5) / L; sg.position.set(x, (D.low + D.up) / 2 - .12, (S2.zb + S2.zt) / 2); sg.rotation.x = -Math.atan2(rise, run); g.add(sg);   // under the treads, clear of both floors
      const hr = new T.Mesh(new T.BoxGeometry(.05, .05, L), C.orange); hr.position.set(x, (D.low + D.up) / 2 + 1.0, (S2.zb + S2.zt) / 2); hr.rotation.x = -Math.atan2(rise, run); g.add(hr); }
    V2.walk.push({ x0: S2.x0 + .1, x1: S2.x1 - .1, z0: S2.zb - .02, z1: S2.zt + .3, h: (x, z) => V2.stairH(z) });
    // under the stair, from where its tread is .5 m up: a box at the deck's floor, so only a climber (always above it) clears it
    V2.sol.push({ x0: S2.x0 - .15, x1: S2.x1 + .15, y0: D.low - .1, y1: D.low + .03, z0: S2.zb + .5 / rise * run, z1: S2.zt });   // .15 wider: clear of the stringers too
    // the rail round the well on the upper deck (open at its aft end, where the stair arrives)
    for (const [x0, x1, z0, z1] of [[S2.wx0 - .12, S2.wx0, -26.6, S2.zt - .3], [S2.wx1, S2.wx1 + .12, -26.6, S2.zt - .3], [S2.wx0 - .12, S2.wx1 + .12, -26.6, -26.48]]) {
      box2(x0, x1, D.up + 1.0, D.up + 1.06, z0, z1, C.orange); V2.sol.push({ x0, x1, y0: D.up - .1, y1: D.up + 1.0, z0, z1 });
      for (const z of [z0 + .05, z1 - .05]) box2(x0, x1, D.up, D.up + 1.0, z - .03, z + .03, C.steel); } }
  // the airlock's room outside the forward bay's port wall: floor, ceiling, end walls, the outer wall round the hatch (the hatch,
  // the leaves, the bench and the cycle panels are the old lock's, in ALROOT); the room pokes out of the hull like a docking collar
  { const o = AL_OFF, X0 = -3.48 + o.x, X1 = -.86 + o.x, Z0 = -7.25 + o.z, Z1 = -5.12 + o.z, Y0 = 1.24 + o.y, Y1 = 3.9 + o.y;
    box2(X0, X1, Y0 - .25, Y0, Z0, Z1, C.floor); box2(X0, X1, Y1, Y1 + .15, Z0, Z1, C.ceil);
    box2(X0, X1, Y0, Y1, Z0 - .2, Z0, C.wallD, true); box2(X0, X1, Y0, Y1, Z1, Z1 + .2, C.wallD, true);
    const hz0 = -6.75 + o.z, hz1 = -5.6 + o.z, hy = 3.3 + o.y;
    box2(X0 - .2, X0, Y0, Y1, Z0, hz0, C.wallD, true); box2(X0 - .2, X0, Y0, Y1, hz1, Z1, C.wallD, true); box2(X0 - .2, X0, hy, Y1, hz0, hz1, C.wallD);
    V2.walk.push({ x0: X0, x1: X1 + .1, z0: Z0, z1: Z1, h: Y0 }, { x0: X1, x1: -R.bayF.w + .35, z0: hz0 + .05, z1: hz1 - .05, h: Y0 }); }
  // ---------- furniture, first pass ----------
  // bridge: two seats, consoles each side; support stations: two consoles a side with seats
  for (const x of [-1.0, 1.0]) { box2(x - .35, x + .35, D.up, D.up + .5, -45.4, -44.8, C.trim, true); box2(x - .35, x + .35, D.up + .5, D.up + 1.4, -44.8, -44.6, C.fabric); }
  for (const s of [-1, 1]) for (const z of [-41.5, -37.5]) { box2(s * R.support.w - s * .9, s * R.support.w, D.up, D.up + 1.1, z - 1.2, z + 1.2, C.wallD, true); const sc = box2(s * R.support.w - s * .05 - .01, s * R.support.w - s * .05 + .01, D.up + 1.3, D.up + 2.2, z - 1, z + 1, C.teal); sc.castShadow = false; }
  // escape pods: four orange hatches, two a side
  for (const s of [-1, 1]) for (const z of [-32.5, -28.8]) box2(Math.min(s * (R.pods.w - .05), s * (R.pods.w - .15)), Math.max(s * (R.pods.w - .05), s * (R.pods.w - .15)), D.up + .2, D.up + 2.4, z - .8, z + .8, C.orange);
  // rec room: a long table and benches, a galley counter to port, a sofa to starboard
  box2(-.7, .7, D.up, D.up + .78, -18.5, -13.5, C.wood, true);
  for (const s of [-1, 1]) box2(Math.min(s * 1.0, s * 1.5), Math.max(s * 1.0, s * 1.5), D.up, D.up + .45, -18.5, -13.5, C.fabric, true);
  box2(-R.rec.w, -R.rec.w + .7, D.up, D.up + 1.0, -20.5, -12.0, C.wallD, true);
  box2(R.rec.w - 1.0, R.rec.w, D.up, D.up + .5, -19.5, -14.0, C.fabric, true); box2(R.rec.w - .3, R.rec.w, D.up + .5, D.up + 1.2, -19.5, -14.0, C.fabric);
  // living quarters: a ring corridor round a block of four cabins (two a side), two seats in the middle aisle
  { const cx = 6.6, cz0 = -7.5, cz1 = 11.5, aisle = 1.4;
    for (const s of [-1, 1]) {
      const xa = s * aisle, xb = s * cx;
      box2(Math.min(xa, xb), Math.max(xa, xb), D.up, D.upTop, cz0 - .15, cz0 + .15, C.wall, true);   // the block's front wall
      box2(Math.min(xa, xb), Math.max(xa, xb), D.up, D.upTop, cz1 - .15, cz1 + .15, C.wall, true);   // its back wall
      box2(xb - .15, xb + .15, D.up, D.upTop, cz0, cz1, C.wall, true);                                  // its outer wall to the ring corridor
      box2(xa - .15, xa + .15, D.up, D.upTop, cz0, (cz0 + cz1) / 2 - .9, C.wall, true); box2(xa - .15, xa + .15, D.up, D.upTop, (cz0 + cz1) / 2 + .9, cz1, C.wall, true);   // the inner wall, a door into each pair
      box2(Math.min(xa, xb), Math.max(xa, xb), D.up, D.upTop, (cz0 + cz1) / 2 - .1, (cz0 + cz1) / 2 + .1, C.wall, true);                // the wall between the two cabins
      for (const z of [cz0 + 2.2, cz1 - 2.2]) { box2(Math.min(s * 3.2, s * 6.2), Math.max(s * 3.2, s * 6.2), D.up, D.up + .5, z - 1.0, z + 1.0, C.trim, true); box2(Math.min(s * 3.25, s * 6.15), Math.max(s * 3.25, s * 6.15), D.up + .5, D.up + .7, z - .95, z + .95, C.fabric); }
    }
    for (const z of [-2, 6]) box2(-.5, .5, D.up, D.up + .5, z - .5, z + .5, C.fabric, true);
  }
  // engineering: the power plant in the middle (a big cylinder), coolers each side, the five module bays along the walls
  { const pp = cyl(1.9, 1.9, 3.0, C.steel, 20, g); pp.rotation.x = Math.PI / 2; pp.position.set(0, D.up + 2.2, 25.6); V2.sol.push({ x0: -2.0, x1: 2.0, y0: D.up, y1: D.up + 4.2, z0: 24.0, z1: 27.2 });
    const core = new T.Mesh(new T.TorusGeometry(1.95, .12, 8, 28), glow(0x7fc8ff, 2)); core.position.set(0, D.up + 2.2, 25.6); g.add(core);
    for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) box2(Math.min(s * (R.eng.w - 1.4), s * R.eng.w), Math.max(s * (R.eng.w - 1.4), s * R.eng.w), D.up, D.up + 2.2, 17.4 + i * 3.4, 20.2 + i * 3.4, C.wallD, true); } }
  // forward bay: weapon racks and lockers along the walls; mid bay: eight jump seats a side, two medical beds aft
  for (const s of [-1, 1]) { for (let z = -34.5; z < -22.5; z += 1.5) if (s > 0 || z + 1.2 < -6.95 + AL_OFF.z) box2(Math.min(s * (R.bayF.w - .6), s * R.bayF.w), Math.max(s * (R.bayF.w - .6), s * R.bayF.w), D.low, D.low + 2.2, z, z + 1.2, C.wallD, true); }
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const z = -19 + i * 1.6; box2(Math.min(s * (R.bayM.w - .7), s * R.bayM.w), Math.max(s * (R.bayM.w - .7), s * R.bayM.w), D.low, D.low + .5, z - .3, z + .3, C.orange, true); box2(Math.min(s * (R.bayM.w - .15), s * R.bayM.w), Math.max(s * (R.bayM.w - .15), s * R.bayM.w), D.low + .5, D.low + 1.5, z - .3, z + .3, C.orange); } }
  for (const x of [-2.5, 2.5]) { box2(x - .5, x + .5, D.low, D.low + .8, -1, 2, C.ceil, true); box2(x - .45, x + .45, D.low + .8, D.low + .95, -.95, 1.95, std({ color: 0xe9e6df, roughness: .8 })); }
  // the cargo hold: the mag grid on the floor (four rows of two slots), the ramp in the tail (down when docked: later, step 3)
  for (const x of [-2.4, 2.4]) for (let i = 0; i < 4; i++) { const z = 9 + i * 5.6; for (const [a, b, c2, d] of [[x - 1.15, x + 1.15, z - 2.4, z - 2.35], [x - 1.15, x + 1.15, z + 2.35, z + 2.4], [x - 1.15, x - 1.1, z - 2.4, z + 2.4], [x + 1.1, x + 1.15, z - 2.4, z + 2.4]]) box2(a, b, D.low, D.low + .01, c2, d, C.teal).castShadow = false; }
  // the ramp: hinged at the hold's floor edge (z 34), 7.9 m long, 20° down to the hangar floor when open, upright when shut;
  // it follows SH.ramp as the old ship's did, so opening it on the pad and shutting it before take-off work unchanged
  { const rp = V2.rampPiv = new T.Group(); rp.position.set(0, D.low, 34); g.add(rp);
    const deck = new T.Mesh(new T.BoxGeometry(6.4, .25, 7.9), C.trim); deck.position.set(0, -.125, 3.95); deck.castShadow = deck.receiveShadow = true; rp.add(deck);
    for (const x of [-2.8, 2.8]) { const st = new T.Mesh(new T.BoxGeometry(.25, .3, 7.9), C.orange); st.position.set(x, .02, 3.95); rp.add(st); } }
  V2.anchor = { rampHinge: V(0, D.low, 34), rampFoot: V(0, 0, 34 + 7.9 * Math.cos(20 * Math.PI / 180)), slotZ: 25.8, lanes: [-2.4, 2.4] };
  V2.R = R;
}
// the lifts: E on one calls it to the other deck; whoever stands on it goes with it (07-hud/05: V2.walk reads its height)
function v2LiftTick(dt) {
  if (!V2.on || !V2.lifts) return;
  if (V2.rampPiv) V2.rampPiv.rotation.x = lerp(-Math.PI / 2, 20 * Math.PI / 180, clamp(SH.ramp, 0, 1));   // shut upright .. open 20° down
  for (const L of V2.lifts) {
    if (Math.abs(L.y - L.to) > .001) { const v = 2.0 * dt; L.y += clamp(L.to - L.y, -v, v); L.m.position.y = L.y; }
  }
}
function v2LiftCall(i) { const L = V2.lifts[i]; if (!L) return; L.to = Math.abs(L.y - V2.D.low) < .1 ? V2.D.up : V2.D.low; play('click'); say(L.to > V2.D.low ? 'Лифт: наверх' : 'Лифт: вниз'); }
// ================= wave 2: the freighter from outside — wear, panel lines, a cargo read, greeble, lights, hit scars =================
// Research: cascade/merged-ship/research/2026-12-17-ship-hangar-beauty-tactile.md (techniques are numbered as there, «Т№»).
// Nothing here moves the hull's walls: it dresses them. Everything static is merged per material (one draw per kind of thing),
// moving parts carry userData.cb so the static batcher (06h) leaves them alone.
const SHIPVIS = { wear: .38, hits: 0, seenWear: 0, scorch: [], fx: [], rams: [], roofLamps: [], rampLamps: [], light: 'normal', lightK: {}, t: 0 };
// ---------- merge helper: [geometry, matrix] pairs -> one geometry (UVs kept as the source geometry's) ----------
const _sxq = new T.Quaternion(), _sxe = new T.Euler();
function sxM(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { return new T.Matrix4().compose(V(x, y, z), _sxq.setFromEuler(_sxe.set(rx, ry, rz)), V(sx, sy, sz)); }
function sxMerge(parts, mat, parent = SHIP, cast = true) {
  if (!parts.length) return null;
  const m = new T.Mesh(bakeParts(parts.map(([g, M4]) => [g, M4, (i, u, v) => [u, v]])), mat);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const SXU = new T.BoxGeometry(1, 1, 1), SXC = new T.CylinderGeometry(1, 1, 1, 12), SXC6 = new T.CylinderGeometry(1, 1, 1, 6);
// ---------- Т7/Т3/Т5/Т12: wear as a shader mask, panel lines as shader decals, hit scars from the direction of fire ----------
// One patch on the four hull materials. It works in ship-local space (uShipInv), so the same panel grid and grime follow the
// ship wherever it flies, and it switches itself off outside the ship's box (the station shares these materials).
const SHW = { inv: { value: new T.Matrix4() }, wear: { value: SHIPVIS.wear }, sc: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)) } };
function shipWearPatch(mat, kind) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShipInv = SHW.inv; sh.uniforms.uWear = SHW.wear; sh.uniforms.uScorch = SHW.sc;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uShipInv; varying vec3 vSL; varying vec3 vSN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 swp = modelMatrix * vec4(transformed, 1.0); vSL = (uShipInv * swp).xyz; vSN = normalize(mat3(uShipInv) * mat3(modelMatrix) * objectNormal); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uWear; uniform vec4 uScorch[8]; varying vec3 vSL; varying vec3 vSN;
float swH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float swN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(swH(i), swH(i + vec3(1,0,0)), f.x), mix(swH(i + vec3(0,1,0)), swH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(swH(i + vec3(0,0,1)), swH(i + vec3(1,0,1)), f.x), mix(swH(i + vec3(0,1,1)), swH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float swGrime = 0., swChip = 0., swLine = 0., swSc = 0., swGlow = 0.;
if (abs(vSL.x) < 8.5 && vSL.y > -1.5 && vSL.y < 9.5 && vSL.z > -19.5 && vSL.z < 16.) {
  vec3 an = abs(vSN);
  vec2 pc = an.x > an.y && an.x > an.z ? vSL.zy : (an.y > an.z ? vSL.xz : vSL.xy);
  vec2 q = pc / vec2(1.6, 1.1); q.x += step(1., mod(floor(q.y), 2.)) * .5;
  vec2 fq = min(fract(q), 1. - fract(q)) * vec2(1.6, 1.1);
  swLine = 1. - smoothstep(.006, .018, min(fq.x, fq.y));
  float streak = swN(vec3(vSL.x * 2.3 + vSL.z * 1.7, vSL.y * .22, vSL.z * .4));
  float n = swN(vSL * 1.6) * .6 + swN(vSL * 5.1) * .4;
  swGrime = clamp((1. - smoothstep(.6, 3.6, vSL.y)) * .6 + (streak - .45) * .9 + (n - .5) * .5, 0., 1.) * uWear;
  swChip = smoothstep(.74, .8, swN(vSL * 8.7 + 3.)) * smoothstep(.3, .6, n) * uWear * ${kind.toFixed(2)};
  for (int i = 0; i < 8; i++) { vec4 s = uScorch[i]; if (s.w > 0.) {
    float d = distance(vSL, s.xyz) * (.8 + .5 * swN(vSL * 5.)); float k = 1. - smoothstep(.15, 1.25, d);
    swSc = max(swSc, k); swGlow = max(swGlow, k * k * clamp(s.w - 1., 0., 1.)); } }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.58, .6, .62), swChip);
  diffuseColor.rgb *= (1. - swLine * .5) * (1. - swGrime * .42) * (1. - swSc * .82);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + swGrime * .25 + swSc * .3 - swChip * .25, .04, 1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .38, .1) * swGlow * 2.5;');
  };
  mat.customProgramCacheKey = () => 'shipwear' + kind;
  mat.needsUpdate = true;
}
// kind = how much paint chips off it: painted parts show bare metal under, bare steel only grimes
// the wear shader is off (Лёша, 18.12: no grime, chips or panel lines); a hit gives sparks and smoke, a glow that cools, no stain
function shipWearSync() {
  SHIP.updateMatrixWorld(); SHW.inv.value.copy(SHIP.matrixWorld).invert(); SHW.wear.value = SHIPVIS.wear;
  SHIPVIS.scorch.forEach((s, i) => { if (i < 8) SHW.sc.value[i].set(s.p.x, s.p.y, s.p.z, s.w); });
}
// a scar on the hull where a bolt came from: ray from the zone centre toward the shooter, out to the hull's box
const SHIPBOX = { x: 4.45, y0: .45, y1: 6.85, z0: -17.2, z1: 13.1 };
function hullPointToward(from, dir, out) {
  let t = 1e9;
  for (const [o, d, lo, hi] of [[from.x, dir.x, -SHIPBOX.x, SHIPBOX.x], [from.y, dir.y, SHIPBOX.y0, SHIPBOX.y1], [from.z, dir.z, SHIPBOX.z0, SHIPBOX.z1]]) {
    if (Math.abs(d) < 1e-6) continue; const tt = ((d > 0 ? hi : lo) - o) / d; if (tt > 0) t = Math.min(t, tt);
  }
  return out.copy(from).addScaledVector(dir, t === 1e9 ? 0 : t * .97);
}
const MOD_ZONE_Z = { engine: 8, shield: -3, life: -6, gunL: -14, gunR: -14 };
function shipScar(mod, worldFrom) {
  const c = V(0, 3, MOD_ZONE_Z[mod] !== undefined ? MOD_ZONE_Z[mod] : 0), d = V();
  if (worldFrom) { SHIP.worldToLocal(d.copy(worldFrom)); d.sub(c).normalize(); } else d.set(Math.random() - .5, Math.random() * .6, Math.random() - .5).normalize();
  if (mod === 'gunL') d.x = -Math.abs(d.x) - .3; if (mod === 'gunR') d.x = Math.abs(d.x) + .3; d.normalize();
  const p = hullPointToward(c, d, V());
  SHIPVIS.scorch.push({ p, w: 2, mod }); if (SHIPVIS.scorch.length > 8) SHIPVIS.scorch.shift();
  SHIPVIS.hits++;
  shipFx(p, d);
  return p;
}
// sparks and a puff of smoke at the scar: a small pool, sprites in ship space
const SXFX = (() => {
  const smokeT = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(60,58,56,.85)'); g.addColorStop(1, 'rgba(60,58,56,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const pool = [];
  for (let i = 0; i < 6; i++) {
    const sm = new T.Sprite(new T.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0 })); sm.visible = false; sm.userData.cb = 1; SHIP.add(sm);
    const sp = lamp(SHIP, 0, 0, 0, 0xffb060, .5, 0); sp.visible = false; sp.userData.cb = 1;
    pool.push({ sm, sp, t: 9, v: V(), at: V() });
  }
  return { pool, i: 0 };
})();
function shipFx(p, d) { const f = SXFX.pool[SXFX.i++ % SXFX.pool.length]; f.t = 0; f.at.copy(p); f.v.copy(d).multiplyScalar(1.6).add(V(0, .5, 0)); f.sm.visible = f.sp.visible = true; }
function shipFxTick(dt) {
  for (const f of SXFX.pool) {
    if (f.t > 3) { if (f.sm.visible) f.sm.visible = f.sp.visible = false; continue; }
    f.t += dt; const k = f.t / 3;
    f.sm.position.copy(f.at).addScaledVector(f.v, f.t); const s = .6 + k * 2.6; f.sm.scale.set(s, s, 1); f.sm.material.opacity = .7 * (1 - k);
    f.sp.position.copy(f.at); f.sp.material.color.setRGB(4, 1.8, .6).multiplyScalar(Math.max(0, 1 - f.t * 2.5) * (Math.random() < .5 ? 1 : .3)); f.sp.scale.setScalar(.4 + Math.random() * .5);
  }
  for (const s of SHIPVIS.scorch) s.w = Math.max(0, s.w - dt * .7);   // the hit's glow cools in about 3 s and leaves nothing behind
  while (SHIPVIS.scorch.length && SHIPVIS.scorch[0].w <= 0) SHIPVIS.scorch.shift();
}
// read wave 1's damage log (06j's WEAR, written only there): each new hull hit leaves a scar facing its shooter
function shipWearWatch() {
  let W; try { W = WEAR; } catch (err) { return; }
  if (W.length < SHIPVIS.seenWear) SHIPVIS.seenWear = 0;   // a fresh run cleared it
  while (SHIPVIS.seenWear < W.length) {
    const e = W[SHIPVIS.seenWear++]; if (!e || !(e.dmg > 0) || !MOD_ZONE_Z.hasOwnProperty(e.mod)) continue;
    let from = null; try { const p = PIRS.find(q => q.name === e.src); if (p) from = p.pos; } catch (err) {}
    shipScar(e.mod, from);
  }
}

{
  const g = SHIP;
  // ---------- Т2/Т1: standard containers clamped on the flanks: you see it is a freighter, and what it carries for itself ----------
  // A saddle rack on each hold flank ahead of the nacelles, three slots by two tiers; one slot stands empty with its clamps open.
  // The boxes are the ship's own stores (water, spares, the spare modules of 06m), a smaller cousin of the 8 ЕГ cargo box.
  const cTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#8f989f'; c.fillRect(0, 0, w, h);   // flat colour; only the band and its words stay (no surface textures)
    c.fillStyle = '#c4572b'; c.fillRect(8, 30, w - 16, 26); c.fillStyle = '#F3F1EC'; c.font = '700 22px ' + FT; c.fillText('ЗАПАС · 1 ЕГ', 16, 51);
    c.fillStyle = 'rgba(20,24,28,.8)'; c.font = '700 30px ' + FM; c.fillText('К-12', 16, 110); c.font = '500 18px ' + FM; c.fillText('КРЕПЛ. ТИП С', 16, 140);
    c.fillStyle = '#e3b021'; c.fillRect(8, h - 26, w - 16, 8);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); c.fillRect(0, 0, 6, h); c.fillRect(w - 6, 0, 6, h);
  });
  const cMat = std({ map: cTex, metalness: .3, roughness: .55 });
  const boxes = [], frame = [], clampsY = [], S2 = 1.15;
  for (const s of [-1, 1]) {
    const x = s * 5.12;
    // the rack: two rails per tier and three uprights, bolted to the flank ribs
    for (const y of [1.3, 2.55, 3.8]) frame.push([SXU, sxM(x, y, .45, 1.32, .09, 4.05)]);
    for (const z of [-1.55, .45, 2.45]) frame.push([SXU, sxM(x + s * .6, 2.55, z, .09, 2.6, .09)], [SXU, sxM(s * 4.55, 2.55, z, .18, 2.6, .14)]);
    for (let tier = 0; tier < 2; tier++) for (let k = 0; k < 3; k++) {
      const z = -.9 + k * 1.3, y = 1.36 + tier * 1.25 + S2 / 2;
      if (s > 0 && tier === 1 && k === 2) { clampsY.push([SXU, sxM(x, y - S2 / 2 + .06, z, .5, .1, .14, 0, 0, s * .9)]); continue; }   // the empty slot: clamp swung open
      boxes.push([SXU, sxM(x, y, z, S2, S2, S2, 0, ((tier + k) % 2) * Math.PI)]);
      for (const dz of [-1, 1]) clampsY.push([SXU, sxM(x, y + S2 / 2 + .04, z + dz * .4, .9, .08, .12)]);
    }
    // the solid for walkers in the hangar (the rack hangs 1.3 m up: the box goes to the floor, as the hull's own does)
    SOL.push({ x0: Math.min(s * 4.45, s * 5.85), x1: Math.max(s * 4.45, s * 5.85), y0: -1, y1: 4.0, z0: -1.65, z1: 2.55, ext: 1 });
  }
  sxMerge(boxes, cMat); sxMerge(frame, M.steel); sxMerge(clampsY, M.yellow);
  SHIPVIS.cMat = cMat;

  // ---------- Т4: greeble in groups, with calm plates between (70/30) ----------
  // Each cluster is one merged mesh. The flank's middle (the К-12 lettering, the saddle rack) and the habitat's amber band stay bare.
  const r = rng(212);
  const cluster = (x0, x1, y0, y1, z0, z1, n, face, mat) => {
    const parts = [];
    for (let i = 0; i < n; i++) {
      const kind = r(), y = lerp(y0, y1, r()), z = lerp(z0, z1, r()), x = lerp(x0, x1, r());
      if (kind < .45) { const w = .12 + r() * .45, h = .08 + r() * .35, d = .08 + r() * .3; parts.push([SXU, face === 'x' ? sxM(x, y, z, d, h, w) : face === 'y' ? sxM(x, y, z, w, d, h) : sxM(x, y, z, w, h, d)]); }
      else if (kind < .75) { const L = .4 + r() * 1.6, rr = .025 + r() * .045; parts.push([SXC6, face === 'x' ? sxM(x, y, z, rr, L, rr, Math.PI / 2) : face === 'y' ? sxM(x, y, z, rr, L, rr, 0, 0, Math.PI / 2) : sxM(x, y, z, rr, L, rr, 0, 0, Math.PI / 2)]); }
      else { const rr = .06 + r() * .12; parts.push([SXC, face === 'x' ? sxM(x, y, z, rr, .06, rr, 0, 0, Math.PI / 2) : face === 'y' ? sxM(x, y, z, rr, .06, rr) : sxM(x, y, z, rr, .06, rr, Math.PI / 2)]); }
    }
    return parts;
  };
  const gS = [], gD = [];
  for (const s of [-1, 1]) {
    const xo = s * 4.5;
    gS.push(...cluster(xo, xo + s * .05, 4.95, 6.2, 9.4, 11.7, 22, 'x'), ...cluster(xo, xo + s * .05, 4.95, 6.2, -1.7, -.4, 12, 'x'));   // flank, aft and fore of the lettering
    gD.push(...cluster(s * 1.55, s * 2.6, 4.45, 4.5, -10.6, -9.0, 10, 'y'), ...cluster(s * 1.55, s * 2.6, 4.45, 4.5, -4.6, -3.0, 8, 'y'));   // habitat roof beside the radiators
    gD.push(...cluster(s * 3.1, s * 4.2, 6.6, 6.9, 12.2, 12.4, 10, 'z'));   // the stern above the ramp
  }
  gD.push(...cluster(-2.2, 2.2, .3, .4, -1.5, 3.5, 18, 'y'));   // the keel: sensor pods and drains, seen from below on the pad approach
  sxMerge(gS, M.steel, g, false); sxMerge(gD, M.hullDark, g, false);

  // ---------- Т1: the nacelles read as engines: pylons, intake grilles, heat-shield petals ----------
  const nac = [], nacD = [];
  for (const s of [-1, 1]) {
    const x = s * 5.6;
    for (const [y, z] of [[4.2, 6.2], [2.0, 6.2], [4.2, 10.8], [2.0, 10.8]]) nac.push([SXU, sxM(s * 4.75, y, z, 1.0, .16, .5, 0, 0, s * (y > 3 ? -.35 : .35))]);
    nacD.push([new T.CylinderGeometry(1, 1, 1, 24), sxM(x, 3.1, 3.92, 1.28, .06, 1.28, Math.PI / 2)]);
    for (let i = 0; i < 6; i++) nac.push([SXU, sxM(x, 3.1, 3.86, 2.3, .07, .06, 0, 0, i * Math.PI / 6)]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; nac.push([SXU, sxM(x + Math.cos(a) * 1.42, 3.1 + Math.sin(a) * 1.42, 13.35, .5, .06, .9, -.18 * Math.sin(a), .18 * Math.cos(a), a)]); }
  }
  sxMerge(nac, M.steel); sxMerge(nacD, M.black, g, false);

  // ---------- Т25: the ramp's hydraulic rams (barrel on the frame, rod on the ramp), redrawn as the ramp moves ----------
  const ramM = std({ color: 0xb7a07c, metalness: .9, roughness: .25 });
  for (const s of [-1, 1]) {
    const barrel = new T.Mesh(new T.CylinderGeometry(.09, .09, 1, 12), M.hullDark), rod = new T.Mesh(new T.CylinderGeometry(.045, .045, 1, 10), ramM);
    barrel.userData.cb = rod.userData.cb = 1; barrel.castShadow = rod.castShadow = false; g.add(barrel, rod);
    const lug = box(.12, .18, .3, M.steel, s * 3.06, .12, 1.6, SH.rampPiv); lug.castShadow = false;
    SHIPVIS.rams.push({ A: V(s * 3.2, 3.1, 12.45), Bl: V(s * 3.06, .15, 1.6), barrel, rod });
  }

  // ---------- Т9/Т8: zone colours and stencils outside ----------
  // cargo = hazard yellow on the roof doors' meeting edge and the ramp; crew/airlock = EVA orange; weapons = red at the nose cheeks
  const hazV = std({ roughness: .55, map: canvasTex(32, 128, (c, w, h) => { c.fillStyle = '#e3b021'; c.fillRect(0, 0, w, h); c.fillStyle = '#16181b'; for (let i = -2; i < 10; i++) { c.beginPath(); c.moveTo(0, i * 16); c.lineTo(0, i * 16 + 8); c.lineTo(w, i * 16 + 8 + 32); c.lineTo(w, i * 16 + 32); c.fill(); } }) });
  hazV.map.wrapS = hazV.map.wrapT = T.RepeatWrapping; hazV.map.repeat.set(1, 34);
  for (const R of SH.roof) { const hz = box(.4, .02, 13.6, hazV, -R.s * 4.08, .16, 0, R.piv); hz.castShadow = false; }
  const red = std({ color: 0xa82a22, roughness: .5, metalness: .2 });
  for (const s of [-1, 1]) slab(Math.min(s * 2.95, s * 2.975), Math.max(s * 2.95, s * 2.975), 1.95, 2.12, -15.85, -13.3, red).castShadow = false;
  { const eva = SH.al.eva;   // the airlock collar on the port hull: a ring you can see from the tug and from the hangar floor
    const ring = new T.Mesh(new T.TorusGeometry(.95, .09, 8, 28), eva); ring.rotation.y = Math.PI / 2; ring.scale.set(1, 1.25, 1); ring.position.set(-3.82, 2.27, -6.175); g.add(ring);
    for (const z of [-6.95, -5.4]) slab(-3.86, -3.76, 1.1, 3.45, z - .05, z + .05, eva).castShadow = false;
    slab(-3.86, -3.76, 3.4, 3.5, -6.95, -5.4, eva).castShadow = false; slab(-3.86, -3.76, 1.05, 1.15, -6.95, -5.4, eva).castShadow = false; }
  // the stencil sheet: one canvas, one merged transparent mesh for every outside marking
  const ST = [
    ['ШЛЮЗ 1', '#15181c', 0], ['ТОЧКА БУКСИРОВКИ', '#15181c', 0], ['ОПАСНО · ВЫХЛОП', '#a82a22', 0], ['НЕ НАСТУПАТЬ', '#15181c', 0],
    ['S1 · ЛИНИЯ ОГНЯ', '#a82a22', 0], ['ВЕРХНЯЯ ПОГРУЗКА · 16 ЕГ', '#15181c', 0], ['К-12 · ПРИПИСКА СТ-400', '#15181c', 0], ['ЗАПАСЫ · КРЕПЛ. С', '#15181c', 0],
  ];
  const stT = canvasTex(1024, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.textBaseline = 'middle';
    ST.forEach(([t, col], i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; c.fillStyle = col; c.globalAlpha = .82; c.font = '700 54px ' + FT; c.fillText(t, x + 12, y + 66, 488); c.globalAlpha = 1; });
    c.globalCompositeOperation = 'destination-out'; const rr = rng(5); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${.3 + rr() * .5})`; c.fillRect(rr() * w, rr() * h, 1 + rr() * 9, 1 + rr() * 3); } c.globalCompositeOperation = 'source-over'; });
  const stM = new T.MeshStandardMaterial({ map: stT, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const stParts = [], plane = new T.PlaneGeometry(1, 1);
  const stencil = (i, w, x, y, z, ry, rx = 0) => {
    const u0 = (i % 2) * .5, v1 = 1 - Math.floor(i / 2) * .25;
    stParts.push([plane, sxM(x, y, z, w, w / 4, 1, rx, ry), (k, u, v) => [u0 + u * .5, v1 - .25 + v * .25]]);
  };
  stencil(0, 1.1, -3.87, 3.72, -6.175, -Math.PI / 2);
  for (const s of [-1, 1]) {
    stencil(1, 1.2, s * 3.65, 1.5, 12.36, 0); stencil(2, 1.6, s * 6.99, 3.1, 11.6, s * Math.PI / 2);
    stencil(4, 1.2, s * 2.957, 1.75, -12.6, s * Math.PI / 2); stencil(3, 1.2, s * 2.3, 4.37, -6.8, 0, -Math.PI / 2);
  }
  stencil(5, 3.4, 4.335, 6.15, 5.0, Math.PI / 2); stencil(6, 2.4, -4.335, 6.15, 7.5, -Math.PI / 2);
  { const m = new T.Mesh(bakeParts(stParts.map(p => [p[0], p[1], p[2]])), stM); m.renderOrder = 1; g.add(m); }

  // ---------- Т10: running lights embedded in the hull, not stuck on ----------
  // formation strips (pale green) along the hold's upper edge and the habitat's skirt; red/green chine strips at the nose;
  // a white strip on the stern; amber marker lamps on the roof doors and the ramp, lit while they move or stand open
  const form = glow(0x9cffc0, 1.15), navR = glow(0xe2574c, 2.2), navG = glow(0x7fd8a0, 2.2), stern = glow(0xfff3dc, 1.6);
  SHIPVIS.form = form;
  const fp = [];
  for (const s of [-1, 1]) {
    fp.push([SXU, sxM(s * 4.49, 6.45, 5, .02, .05, 13.8)], [SXU, sxM(s * 3.79, 1.42, -9.15, .02, .04, 4.1)], [SXU, sxM(s * 3.79, 1.42, -3.93, .02, .04, 2.65)]);
    sxMerge([[SXU, sxM(s * 2.97, 2.26, -14.4, .02, .035, 2.8)]], s < 0 ? navR : navG, g, false);
  }
  sxMerge(fp, form, g, false);
  sxMerge([[SXU, sxM(0, 6.72, 12.33, 6.2, .04, .02)]], stern, g, false);
  for (const R of SH.roof) for (const z of [-6.6, -2, 2.6, 6.6]) { const l = lamp(R.piv, -R.s * 4.24, .2, z, 0xf0a030, .45, 0); l.userData.cb = 1; SHIPVIS.roofLamps.push(l); }
  for (const s of [-1, 1]) for (const z of [.5, 2.5, 4.4]) { const l = lamp(SH.rampPiv, s * 2.92, .14, z, 0xf0a030, .35, 0); l.userData.cb = 1; SHIPVIS.rampLamps.push(l); }
}

// ---------- per frame: rams, marker lamps, the scar pool, the wear uniforms ----------
const _rA = V(), _rB = V(), _rD = V(), _rY = V(0, 1, 0);
function shipExtTick(dt) {
  SHIPVIS.t += dt;
  shipWearWatch(); shipWearSync(); shipFxTick(dt);
  for (const R of SHIPVIS.rams) {
    SH.rampPiv.updateMatrix(); _rB.copy(R.Bl).applyMatrix4(SH.rampPiv.matrix); _rA.copy(R.A);
    _rD.copy(_rB).sub(_rA); const L = _rD.length(); _rD.normalize();
    const bl = .75, rl = Math.max(.3, L - .55);
    R.barrel.quaternion.setFromUnitVectors(_rY, _rD); R.barrel.scale.set(1, bl, 1); R.barrel.position.copy(_rA).addScaledVector(_rD, bl / 2);
    R.rod.quaternion.copy(R.barrel.quaternion); R.rod.scale.set(1, rl, 1); R.rod.position.copy(_rB).addScaledVector(_rD, -rl / 2);
  }
  const roofMoving = SH.roofA > .01 && SH.roofA < .99, rampMoving = SH.ramp > .01 && SH.ramp < .99, blink = (SHIPVIS.t % .8) < .4;
  for (const l of SHIPVIS.roofLamps) l.material.color.setRGB(1.9, 1.2, .25).multiplyScalar(roofMoving ? (blink ? 2.2 : .2) : SH.roofA > .5 ? 1 : 0);
  for (const l of SHIPVIS.rampLamps) l.material.color.setRGB(1.9, 1.2, .25).multiplyScalar(rampMoving ? (blink ? 2.2 : .2) : SH.ramp > .5 ? 1 : 0);
}
// ================= wave 2: the hangar — a freight elevator, catwalks, things of a person's size, haze, marks on the floor =================
// Research (cascade/merged-ship/research/2026-12-17-ship-hangar-beauty-tactile.md), «Ангар»: a numbered pad with markings and
// stencils, a freight elevator with a short cycle and a sound, a row of identical supports for scale, people-size things as a
// ruler, haze between the planes. Everything static is merged per material; the elevator and its beacon move (userData.cb).
const HG_SOLID = [];   // the crate stacks' blockers, hub-local (see the walkWorld wrap at the end)
const HGL = { y: 0, ph: 'bottom', t: 0, auto: 24, set: 0, dur: 5, travel: 5.2, cycles: 0, log: [], btnK: 0 };   // the dock 2 freight elevator (see hgLiftTick)
function hangarDress(g, o) {
  const r = rng(o.seed || 7), crates = [], crateD = [], cones = [], steel = [], dark = [], yel = [];
  // crate stacks: cargo crates of three standard sizes (1.2, .8, .6 m), the 1.2 m one reads at once against a 1.8 m person
  const crate = (x, z, y, s, rot) => { crates.push([SXU, sxM(x, y + s / 2, z, s, s, s, 0, rot)]); for (const dy of [.12, s - .12]) crateD.push([SXU, sxM(x, y + dy, z, s + .03, .06, s + .03, 0, rot)]); };
  for (const [x, z, n] of o.stacks || []) {
    let y = 0; for (let i = 0; i < n; i++) { const s = [1.2, .8, .6][i % 3]; crate(x + (r() - .5) * .15, z + (r() - .5) * .15, y, s, (r() - .5) * .3); y += s; }
    crate(x + 1.35, z + (r() - .5) * .3, 0, .8, r()); crate(x + 1.2, z + 1.2, 0, .6, r());
    if (o.solid) o.solid.push({ g, x0: x - .95, x1: x + 1.95, z0: z - .95, z1: z + 1.75, y0: -1, y1: 6 });
  }
  // traffic cones and wheel chocks: the smallest ruler there is
  for (const [x, z] of o.cones || []) { cones.push([new T.ConeGeometry(.17, .5, 10), sxM(x, .25, z)]); dark.push([SXU, sxM(x, .02, z, .42, .04, .42)]); }
  // catwalks: deck, kick plates, two rails, posts every 1.5 m, brackets into the wall: a row of the same thing, as in a factory
  for (const [x0, z0, x1, z1, y, side] of o.walks || []) {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.cos(ang) * side, nz = -Math.sin(ang) * side;
    dark.push([SXU, sxM(cx, y, cz, 1.2, .08, len, 0, ang)]);
    for (const h of [.55, 1.05]) yel.push([SXU, sxM(cx - nx * .58, y + h, cz - nz * .58, .05, .05, len, 0, ang)]);
    for (let k = 0; k <= len / 1.5; k++) { const t = k * 1.5 / len - .5, px = cx + (x1 - x0) * t, pz = cz + (z1 - z0) * t;
      steel.push([SXU, sxM(px - nx * .58, y + .55, pz - nz * .58, .05, 1.1, .05)]);
      dark.push([SXU, sxM(px + nx * .45, y - .5, pz + nz * .45, .08, .9, .08)], [SXU, sxM(px + nx * .45, y - .06, pz + nz * .45, .32 * Math.abs(nx) + .08, .08, .32 * Math.abs(nz) + .08)]); }
    dark.push([SXU, sxM(cx - nx * .6, y + .1, cz - nz * .6, Math.abs(nz) * len + .04, .14, Math.abs(nx) * len + .04)]);   // kick plate
  }
  // a cable drum and hoses on the floor by the pad: service gear, scaled to hands
  for (const [x, z] of o.drums || []) { steel.push([SXC, sxM(x, .45, z, .45, .5, .45, 0, 0, Math.PI / 2)]); dark.push([SXC, sxM(x, .45, z, .2, .56, .2, 0, 0, Math.PI / 2)]); }
  // a loader: a low body, a mast, two forks, four wheels, a seat
  for (const [x, z, ry] of o.loaders || []) {
    const P = (px, py, pz, sx, sy, sz) => { const m = sxM(px, py, pz, sx, sy, sz); return new T.Matrix4().makeRotationY(ry).premultiply(new T.Matrix4().makeTranslation(x, 0, z)).multiply(m); };
    yel.push([SXU, P(0, .55, 0, 1.3, .6, 2.1)], [SXU, P(0, 1.0, .5, 1.2, .3, .9)]);
    dark.push([SXU, P(0, 1.35, -1.15, 1.1, 2.4, .12)], [SXU, P(-.35, .12, -1.7, .12, .06, 1.1)], [SXU, P(.35, .12, -1.7, .12, .06, 1.1)], [SXU, P(0, 1.25, .45, .5, .5, .45)]);
    for (const [wx, wz] of [[-.62, -.6], [.62, -.6], [-.62, .7], [.62, .7]]) dark.push([SXC, new T.Matrix4().makeRotationY(ry).premultiply(new T.Matrix4().makeTranslation(x, 0, z)).multiply(sxM(wx, .28, wz, .28, .2, .28, 0, 0, Math.PI / 2))]);
  }
  const crateM = std({ color: 0x8a7558, roughness: .75 });   // flat, no planks drawn (no surface textures, Лёша 18.12)
  sxMerge(crates, crateM, g); sxMerge(crateD, M.dark, g, false); sxMerge(cones, std({ color: 0xe06a24, roughness: .6 }), g, false);
  sxMerge(steel, M.steel, g, false); sxMerge(dark, M.dark, g); sxMerge(yel, M.yellow, g);
  // height marks on a column and big floor stencils: text of known size is a ruler too (Т8)
  const marks = [], plane = new T.PlaneGeometry(1, 1);
  const mt = canvasTex(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.textBaseline = 'middle'; c.fillStyle = '#e3b021';
    ['5 м', '10 м', '15 м'].forEach((t, i) => { c.font = '700 96px ' + FT; c.fillText(t, i * 200 + 10, 64); c.fillRect(i * 200 + 10, 112, 170, 10); });
    c.font = '700 110px ' + FT; { const ft = o.floorText || 'ДОК 2', tw = c.measureText(ft).width || 300; c.save(); c.translate(620, 70); c.scale(Math.min(1, 390 / tw), 1); c.fillText(ft, 0, 0); c.restore(); }
    c.font = '700 64px ' + FT; c.fillText('ПРОХОД ▸', 10, 200); c.fillText('НЕ СТОЯТЬ ПОД ГРУЗОМ', 330, 200);
    c.globalCompositeOperation = 'destination-out'; const rr = rng(9); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(0,0,0,${.2 + rr() * .6})`; c.fillRect(rr() * w, rr() * h, 2 + rr() * 22, 1 + rr() * 4); } c.globalCompositeOperation = 'source-over'; });
  const uvR = (u0, v0, u1, v1) => (k, u, v) => [u0 + (u1 - u0) * u, v0 + (v1 - v0) * v];
  for (const [x, z, ry] of o.columns || []) ['5', '10', '15'].forEach((_, i) => marks.push([plane, sxM(x, 5 * (i + 1), z, .85, .57, 1, 0, ry), uvR(i * 200 / 1024, .5, (i * 200 + 190) / 1024, 1)]));
  for (const [x, z, ry, w] of o.floorNum || []) marks.push([plane, sxM(x, .015, z, w, w * .4, 1, -Math.PI / 2, 0, ry), uvR(600 / 1024, .5, 1, 1)]);
  for (const [x, z, ry] of o.floorWalk || []) marks.push([plane, sxM(x, .014, z, 2.6, .6, 1, -Math.PI / 2, 0, ry), uvR(0, 0, 300 / 1024, .5)]);
  for (const [x, z, ry] of o.floorWarn || []) marks.push([plane, sxM(x, .014, z, 5.4, .6, 1, -Math.PI / 2, 0, ry), uvR(320 / 1024, 0, 1, .5)]);
  if (marks.length) { const m = new T.Mesh(bakeParts(marks), new T.MeshStandardMaterial({ map: mt, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); m.renderOrder = 1; g.add(m); }
  // haze: a low layer over the floor and wide soft planes in the beams of light (cheap stand-ins for volumetric light, Т27)
  const hazeT = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const beamT = canvasTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const g2 = c.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(.3, 'rgba(0,0,0,0)'); g2.addColorStop(.7, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g2; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; });
  for (const [x, y, z, w, d, col, a] of o.haze || []) { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: hazeT, color: col, transparent: true, opacity: a, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.userData.haze = 1; g.add(m); }
  for (const [x, y, z, w, h, ry, rx, col, a] of o.beams || []) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: beamT, color: col, transparent: true, opacity: a, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false }));
    m.geometry.translate(0, -h / 2, 0); m.position.set(x, y, z); m.rotation.set(rx || 0, ry, 0, 'YXZ'); m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.userData.haze = 1; g.add(m); }
  // embedded pad-edge lights: small sprites along the cradle outline (one instanced billboard draws them all, 06h)
  for (const [x0, z0, x1, z1, n, c] of o.edge || []) for (let i = 0; i <= n; i++) lamp(g, lerp(x0, x1, i / n), .05, lerp(z0, z1, i / n), c, .35, 2.2);
}

// ---------- dock 2 at ST-400 ----------
{
  hangarDress(HUB, {
    seed: 11,
    stacks: [[-16.2, 18.2, 4], [15.8 + BAY.x1 - 18, -9, 3], [-15.6 + BAY.x0 + 18, -26, 5]],   // v2: the two by the ship's flanks go out to the walls
    cones: [[-6.6, -22.6], [6.6, -22.6], [-7.6, 3], [16.6, 12.4], [16.6, 11.6], [12.0, 12.6]],
    walks: [[-17.4, 19.4, 5.6, 19.4, 5.2, -1], [BAY.x1 - 1.4, BAY.z0 + 10, BAY.x1 - 1.4, 10, 5.2, 1]], solid: HG_SOLID,
    drums: [[-8.2, -18.5]], loaders: [[12.2, -15.5, .4]],
    columns: [[BAY.x0 + .85, -4, Math.PI / 2], [BAY.x1 - .85, -20, -Math.PI / 2]],
    floorNum: [[0, BAY.z0 + 6, Math.PI, 9]], floorWalk: [[-9, 14, Math.PI / 2], [9, -14, Math.PI / 2]], floorWarn: [[12.1, 2.1, 0]],
    haze: [[0, .35, BZ, BW - 2, BD - 4, 0xbfd0e0, .05], [0, 1.6, BAY.z0 + 4, BW - 2, 10, 0x8fb4ff, .06]],
    beams: [[0, BAY.y1 - .2, BAY.z0 + .4, BW - 6, BAY.y1, 0, -.5, 0x8fb4ff, .07]],   // the ceiling shafts are 06c's; this is the cold spill from the mouth
    edge: (() => { const c = HUBDOCK.z, L = V2ON ? 36 : 15.4, Wd = V2ON ? 9.2 : 5.6, n = V2ON ? 60 : 30;   // round the cradle outline (02-world)
      return [[-Wd, c - L, -Wd, c + L, n, 0xf0b22e], [Wd, c - L, Wd, c + L, n, 0xf0b22e], [-Wd, c + L + .2, Wd, c + L + .2, 10, 0xf0b22e], [-Wd, c - L - .2, Wd, c - L - .2, 10, 0xf0b22e]]; })(),
  });
  HG_SOLID.push({ g: HUB, x0: 11.3, x1: 13.1, z0: -17.1, z1: -13.9, y0: -1, y1: 3 }, { g: HUB, x0: -8.6, x1: -7.8, z0: -18.9, z1: -18.1, y0: -1, y1: 1 });
  // the freight elevator in the back corner: a 3.2 x 4 m deck that rises 5.2 m to the store gallery on the back wall in 5 s and
  // comes down with another load (the research: «грузовой лифт как ритуал», a short cycle, a sound, a beacon). It goes up, not
  // down, because the bay floor is one solid slab (02-world) and a deck sinking through it would show the trick.
  const g = HUB, L = HGL;
  L.at = V(15, 0, 15.5); L.w = 3.2; L.d = 4.0; L.travel = 5.2;
  const deck = L.deck = new T.Group(); deck.position.copy(L.at); deck.userData.cb = 1; g.add(deck);
  box(L.w, .2, L.d, M.hullDark, 0, .1, 0, deck);
  for (const s of [-1, 1]) { box(.18, .02, L.d, M.hazard, s * (L.w / 2 - .09), .21, 0, deck); box(L.w, .02, .18, M.hazard, 0, .21, s * (L.d / 2 - .09), deck); }
  for (const s of [-1, 1]) { box(.05, .05, L.d - .2, M.yellow, s * (L.w / 2 - .05), 1.1, 0, deck); for (const z of [-1.8, 0, 1.8]) box(.05, .9, .05, M.yellow, s * (L.w / 2 - .05), .65, z, deck); }
  L.loads = [0, 1].map(k => { const lg = new T.Group(); deck.add(lg); lg.visible = k === 0;
    const parts = [], s = k ? .9 : 1.2;
    for (const [x, z, y] of k ? [[-.7, -.9, 0], [.6, -.9, 0], [-.7, .9, 0], [-.05, 0, .9], [.6, .9, 0]] : [[-.7, -.8, 0], [.7, -.8, 0], [0, .9, 0], [-.1, -.8, 1.2]]) parts.push([SXU, sxM(x, .2 + y + s / 2 + .01, z, s, s, s, 0, (x + z) * .2)]);
    sxMerge(parts, k ? std({ color: 0x3d6aa0, roughness: .6 }) : std({ color: 0x8a7558, roughness: .8 }), lg); return lg; });
  // four guide columns up to the gallery, a header with the lift's name, the gallery landing and a lit store door behind it
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.24, 7.4, .24, M.yellow, 15 + x * (L.w / 2 + .2), 3.7, 15.5 + z * (L.d / 2 + .2), g);
  for (const z of [-1, 1]) box(L.w + .64, .3, .3, M.yellow, 15, 7.4, 15.5 + z * (L.d / 2 + .2), g);
  box(L.w + .6, .15, 2.4, M.dark, 15, L.travel + .12, 18.85, g);                        // the landing between the shaft and the wall
  box(L.w + .6, .06, 2.4, M.steel, 15, L.travel + .22, 18.85, g);
  box(.05, .05, 2.4, M.yellow, 13.0, L.travel + 1.25, 18.85, g); box(.05, 1.05, .05, M.yellow, 13.0, L.travel + .75, 17.7, g);
  const door = box(2.8, 2.9, .1, glow(0xffc890, .55), 15, L.travel + 1.65, 19.95, g); door.castShadow = false;
  box(3.2, .3, .3, M.hazard, 15, L.travel + 3.25, 19.9, g);
  screen(g, 2.6, .5, 256, 50, (c, w, h) => label(c, w, h, 'ГРУЗОВОЙ ЛИФТ Л-2 · СКЛАД', { size: 26, bg: '#15181c', fg: '#e3b021', font: FT }), V(15, 7.4, 13.13), Math.PI);
  screen(g, 1.6, .4, 192, 48, (c, w, h) => label(c, w, h, 'СКЛАД ДОКА 2', { size: 28, bg: '#15181c', fg: '#e9e4d8', font: FT }), V(15, L.travel + 3.6, 19.94), Math.PI);
  // the call post: a big mushroom button that travels in and springs back, a beacon on top, a small panel with the state
  const post = new T.Group(); post.position.set(12.6, 0, 13.0); g.add(post);
  box(.45, 1.25, .35, M.dark, 0, .625, 0, post);
  L.btn = cyl(.1, .1, .07, glow(0xf0b22e, 2), 16, post); L.btn.rotation.x = Math.PI / 2; L.btn.position.set(0, 1.0, -.2); L.btn.userData.cb = 1; L.btnZ = -.2;
  { const h = box(.5, .5, .3, new T.MeshBasicMaterial({ visible: false }), 0, 1.0, -.15, post); h.userData.pick = 'hgLift'; }
  L.scr = screen(post, .42, .24, 192, 108, (c, w, h) => { const up = HGL.ph === 'top' || HGL.ph === 'up';
    c.fillStyle = '#121820'; c.fillRect(0, 0, w, h); c.fillStyle = HGL.ph === 'down' ? '#7fd8a0' : HGL.ph === 'bottom' ? '#e9e4d8' : '#f0b22e';
    c.font = '700 34px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(HGL.ph === 'bottom' ? 'ВЫЗОВ' : up ? '▲ СКЛАД' : '▼ ДОК', w / 2, h / 2 - 16);
    c.font = '500 24px ' + FM; c.fillStyle = '#9aa4ae'; c.fillText(HGL.ph === 'bottom' ? 'Л-2 ВНИЗУ' : 'В РАБОТЕ', w / 2, h / 2 + 26); }, V(0, .66, -.18), Math.PI);
  L.bcn = lamp(post, 0, 1.45, 0, 0xf08a4b, .7, 0); L.bcn.userData.cb = 1;
  L.light = new T.PointLight(0xffa050, 0, 9, 1.6); L.light.position.set(13, 3, 15.5); g.add(L.light);
}
// the elevator's cycle: up 5 s to the store, a beat while the load is swapped, down 5 s with another load; it also runs by
// itself every half a minute, so the dock looks worked
function hgLiftCall(auto) {
  const L = HGL;
  if (L.ph !== 'bottom') { if (!auto) { play('deny'); say('Лифт Л-2 в работе'); } return false; }
  if (typeof P !== 'undefined' && P.mode === 'walk' && hgOnDeck(P.pos)) { if (!auto) { play('deny'); say('Сойди с платформы лифта'); } return false; }
  L.ph = 'up'; L.t = 0; L.cycles++; L.log.push({ ph: 'up', at: now }); if (!auto) say('Лифт Л-2: наверх, на склад');
  play('clamp', HUB.localToWorld(L.at.clone())); return true;
}
function hgOnDeck(p) { const L = HGL, lp = V().copy(p).sub(HUB.position); return Math.abs(lp.x - L.at.x) < L.w / 2 + .35 && Math.abs(lp.z - L.at.z) < L.d / 2 + .35 && lp.y < L.travel + 3; }
function hgLiftTick(dt) {
  const L = HGL; if (!L.deck) return;
  L.t += dt; const was = L.ph;
  if (L.btnK > 0) { L.btnK = Math.max(0, L.btnK - dt * 3.5); L.btn.position.z = L.btnZ + .035 * Math.sin(Math.min(1, L.btnK) * Math.PI); }   // in and back
  if (L.ph === 'bottom') { L.auto -= dt; if (L.auto <= 0) { L.auto = 30; hgLiftCall(true); } }
  else if (L.ph === 'up') { L.y = L.travel * smooth(clamp(L.t / L.dur, 0, 1)); if (L.t >= L.dur) { L.ph = 'top'; L.t = 0; L.log.push({ ph: 'top', at: now }); play('clunk', HUB.localToWorld(L.at.clone().setY(L.travel))); } }
  else if (L.ph === 'top') { if (L.t >= 1.4) { L.set = 1 - L.set; L.loads.forEach((lg, k) => lg.visible = k === L.set); L.ph = 'down'; L.t = 0; L.log.push({ ph: 'down', at: now }); play('clamp', HUB.localToWorld(L.at.clone().setY(L.travel))); } }
  else if (L.ph === 'down') { L.y = L.travel * (1 - smooth(clamp(L.t / L.dur, 0, 1))); if (L.t >= L.dur) { L.ph = 'bottom'; L.y = 0; L.auto = 30; L.log.push({ ph: 'bottom', at: now }); play('clunk', HUB.localToWorld(L.at.clone())); } }
  L.deck.position.y = L.y;
  const moving = L.ph !== 'bottom';
  if (L.ph !== was && L.scr) L.scr.userData.tex.redraw();
  L.bcn.material.color.set(0xf08a4b).multiplyScalar(moving ? ((now * 2.5) % 1 < .5 ? 3 : .3) : .25);
  L.light.intensity = moving ? 1.4 : 0;
}
// the hangar's walk rules: the deck with its load and the shaft are solid (it is a goods lift, people take the stairs);
// the crate stacks, the loader and the cable drum are solid. walkWorld (05) is wrapped, not edited.
walkWorld = (base => function () {
  const W = base(); const o = HUB.position, L = HGL;
  for (const b of HG_SOLID) W.B.push(Object.assign({ o: b.g.position }, b));
  if (L.deck) { const x0 = L.at.x - L.w / 2, x1 = L.at.x + L.w / 2, z0 = L.at.z - L.d / 2, z1 = L.at.z + L.d / 2;
    W.B.push({ o, x0: x0 - .2, x1: x1 + .2, z0: z0 - .2, z1: z1 + .2, y0: -1, y1: 9 }); }
  return W;
})(walkWorld);

// ================= state =================
const S = {
  phase: 'board',          // a coarse step for the objective; details live in the flags below
  manifest: 0,             // 0 none, 1 printed in the slot, 2 in hand
  loading: 0,              // 0 not started, 1 the dock arm is working, 2 in the hold, 3 accepted
  accept: null,            // 'clean' | 'clause'
  sealSeen: {},            // id -> true when the player looked at that seal
  seated: false, power: false, clear: false, clamped: true, where: 'hub',
  cor: null, interdict: null, interdictDone: false, risk: 'first',
  scan: 0, scanMsg: '', landClear: false, landed: false, beam: null,
  cart: { s: 0, lane: 1, held: false, load: null, path: null, mode: 'out' },
  lift: { y: 0, busy: false, load: null },
  unloaded: 0, receipt: null, wallet: 1240, hits: [], hard: [], t0: 0, tAccept: 0, tDone: 0,
  after: 0, backTaken: false, backLoaded: 0, trip: 'out', dockReq: false, docked: false, ended: false,
  hubPrice: { filt: 312, src: 'борт «Тесса», 6 дней назад' }, portPrice: { filt: 312, plant: 0 },
};
const NORM = 15 * 60;   // time norm for the on-time bonus, seconds of play from acceptance to the last pallet on the lift
const RATE = 3600;

// ================= Port "Kovsh": a hangar built into an asteroid, a water plant beside it =================
const PORT_AT = V(0, 40, -14000);
const PORT = new T.Group(); PORT.position.copy(PORT_AT); scene.add(PORT);
const PADL = { list: [], clamps: [] }, GUIDE = [], LIFT = {}, CARTG = {}, SCANG = { l: [] };
const portLights = [], PLANT = { k: 0, tanks: [], bubbles: null };
{
  const g = PORT;
  // the rock
  // smooth: no per-vertex jitter, three octaves of noise, and normals averaged across the duplicated vertices of each corner
  const ag = new T.IcosahedronGeometry(170, 14), p = ag.attributes.position, n1 = valueNoise(3, 8), n2 = valueNoise(7, 24), n3 = valueNoise(9, 64), r = rng(12);
  const rc = new Float32Array(p.count * 3), key = [];
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)), d = v.clone().normalize();
    key.push(Math.round(d.x * 2e4) + ',' + Math.round(d.y * 2e4) + ',' + Math.round(d.z * 2e4));
    const u = .5 + Math.atan2(d.z, d.x) / (Math.PI * 2), w = .5 + Math.asin(d.y) / Math.PI;
    const h2 = n2(u, w) - .5, h3 = n3(u, w) - .5;
    v.multiplyScalar(1 + (n1(u, w) - .5) * .5 + h2 * .12 + h3 * .035); v.y *= .78;
    const k = .78 + h2 * .5 + h3 * .4 + (w > .55 ? .08 : 0); rc[i * 3] = k * 1.04; rc[i * 3 + 1] = k; rc[i * 3 + 2] = k * .94;   // lighter ridges, darker hollows
    // carve a pit for the hangar: no rock face stands in front of the mouth (port z 31), so the approach and the mouth stay clear
    const pz = v.z - 150, dr = Math.hypot(v.x, v.y - 9);
    { const pd = PG.z0 - 10, pr = V2ON ? PG.x + 4 : 40; if (pz > pd) { const k = 1 - clamp((dr - pr) / 30, 0, 1); v.z = 150 + lerp(pz, pd, k * k * (3 - 2 * k)); } }   // a pit the hangar sits in (v2: deeper and wider)
    p.setXYZ(i, v.x, v.y, v.z);
  }
  ag.computeVertexNormals();
  { const nm = ag.attributes.normal, acc = new Map();
    for (let i = 0; i < p.count; i++) { const a = acc.get(key[i]) || [0, 0, 0]; a[0] += nm.getX(i); a[1] += nm.getY(i); a[2] += nm.getZ(i); acc.set(key[i], a); }
    for (let i = 0; i < p.count; i++) { const a = acc.get(key[i]), l = Math.hypot(a[0], a[1], a[2]) || 1; nm.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }
  ag.setAttribute('color', new T.BufferAttribute(rc, 3));
  const rockM = M.rock.clone(); rockM.vertexColors = true;
  // the smooth shape needs grain up close, or it reads as a blur at the mouth: strata and pits in the albedo and a bump on top
  { rockM.emissive.setHex(0x2c2721); }   // flat stone, no grime map (Лёша, 18.12);   // the shaded side away from the sun keeps a dim grain instead of pure black (no fill light reaches it)   // the same image as its roughness: no new texture (no bump: far off its screen derivatives vanish and the normal goes NaN)
  const rock = new T.Mesh(ag, rockM); rock.position.set(0, 0, -150); g.add(rock);
  // contour lights: a ring of amber lamps on the rim of the pit and a line up the ridge, so the rock reads as a shape at night
  { const rc2 = new T.Raycaster(); rock.updateMatrixWorld(true); g.updateMatrixWorld(true);
    const hitAt = (x, y) => { rc2.set(g.localToWorld(V(x, y, 400)), V(0, 0, -1).transformDirection(g.matrixWorld)); const h = rc2.intersectObject(rock, false)[0]; return h ? g.worldToLocal(h.point.clone()) : null; };
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, q = hitAt(Math.cos(a) * 74, 9 + Math.sin(a) * 60); if (q) lamp(g, q.x, q.y, q.z + 1.5, 0xffb070, 3.2, 4); }
    for (let i = 0; i < 12; i++) { const q = hitAt(-40 + i * 7, 95 - Math.abs(i - 6) * 3); if (q) lamp(g, q.x, q.y, q.z + 1.5, 0xe2574c, 2.6, 4); } }
  for (let i = 0; i < 18; i++) { const s = new T.Mesh(new T.IcosahedronGeometry(6 + r() * 26, 1), M.rock); s.position.set((r() - .5) * 700, (r() - .5) * 300, -150 + (r() - .5) * 700); if (s.position.length() < 260) s.position.multiplyScalar(2.2); s.rotation.set(r() * 6, r() * 6, 0); g.add(s); }
  // hangar shell outside: concrete and hull, the mouth framed in hazard paint
  // the hangar's size is PG (01-base): 44 x 20 x 61 m, or 84 x 28 x 117 m round the 90 m K-12 v2
  const OW = 2 * PG.x + 4, OD = 34 - PG.z0, OZ = (30 + PG.z0) / 2, OH = PG.y + 4;
  box(OW, 2, OD, M.concrete, 0, -1, OZ, g); box(OW, 2, OD, M.concrete, 0, PG.y + 1, OZ, g);
  box(2, OH, OD, M.concrete, -PG.x - 2, PG.y / 2, OZ, g); box(2, OH, OD, M.concrete, PG.x + 2, PG.y / 2, OZ, g);
  box(OW, OH, 2, M.concrete, 0, PG.y / 2, PG.z0 - 2, g);
  { const pw = PG.x + 2 - PG.mx, ph = PG.y + 2 - PG.my;   // the pillars and the lintel round the mouth
    box(pw, PG.y + 2, 2, M.hullDark, -PG.mx - pw / 2, PG.y / 2, 31, g); box(pw, PG.y + 2, 2, M.hullDark, PG.mx + pw / 2, PG.y / 2, 31, g); box(OW, ph, 2, M.hullDark, 0, PG.my + ph / 2, 31, g); }
  box(2 * PG.mx, 1, 1.5, M.hazard, 0, PG.my - .4, 32, g); box(1, PG.my, 1.5, M.hazard, -PG.mx - .6, PG.my / 2 - .2, 32, g); box(1, PG.my, 1.5, M.hazard, PG.mx + .6, PG.my / 2 - .2, 32, g);
  const nm = screen(g, 18, 4, 512, 114, (c, w, h) => { c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.fillStyle = '#f08a4b'; c.font = '700 92px ' + FT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('КОВШ · ПОРТ', w / 2, h / 2 + 6); }, V(0, PG.my + (PG.y + 2 - PG.my) / 2, 32.1), 0);
  // the berth number, 16 m tall on the left pillar: from the approach it fills about a fifth of the frame
  { const t = canvasTex(256, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '700 640px ' + FT; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      // the digit itself fills 90% of the plate's height (condensed to fit): the figure, not the plate, is a fifth of the frame on approach
      const mt = c.measureText('3'), gh = (mt.actualBoundingBoxAscent || 448) + (mt.actualBoundingBoxDescent || 0), k = h * .9 / gh;
      c.save(); c.translate(w / 2, h / 2 + (gh / 2 - (mt.actualBoundingBoxDescent || 0)) * k); c.scale(.62 * k, k); c.lineWidth = 18 / k; c.strokeStyle = '#16120e'; c.strokeText('3', 0, 0); c.fillStyle = '#e3b021'; c.fillText('3', 0, 0); c.restore(); });
    const bn = new T.Mesh(new T.PlaneGeometry(7, 16), std({ map: t, transparent: true, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35, roughness: .7 })); bn.position.set(-(PG.mx + (PG.x + 2 - PG.mx) / 2 + .5), 10, 32.06); g.add(bn); PORT.berthNo = bn; }
  for (let i = 0; i < Math.round(PG.my / 2.1); i++) { blinker(g, -PG.mx - 1.5, 1 + i * 2.1, 33, 0xf08a4b, 2, i * .1, 1.4); blinker(g, PG.mx + 1.5, 1 + i * 2.1, 33, 0xf08a4b, 2, i * .1, 1.4); }
  // inside
  const IW = 2 * PG.x, ID = 30 - PG.z0, IZ = (30 + PG.z0) / 2;
  const fl = box(IW, .2, ID, M.floor, 0, -.1, IZ, g);
  const iw = M.concrete;
  box(.4, PG.y, ID, iw, PG.x + .2, PG.y / 2, IZ, g); box(IW, .4, ID, M.wall, 0, PG.y + .2, IZ, g); box(IW, PG.y, .4, iw, 0, PG.y / 2, PG.z0 - .2, g);
  for (let z = PG.z0 + 4; z <= 26; z += 8) { box(IW, .8, .8, M.hullDark, 0, PG.y - .5, z, g); for (const x of V2ON ? [-20, 0, 20] : [0]) { const ls = box(.25, .12, 4, glow(0xffb86b, 1.8), x, PG.y - 1, z + 4, g); ls.castShadow = false; } }
  for (const [x, z] of V2ON ? [[-24, -66], [24, -66], [-24, -32], [24, -32], [-24, 0], [24, 0], [-12, 16], [12, 16]] : [[-12, -12], [12, -12], [-12, 14], [12, 14]]) { const pl = new T.PointLight(0xffb070, 1.5, V2ON ? 44 : 34, 1.5); pl.position.set(x, PG.y - 3, z); g.add(pl); portLights.push(pl); }
  const sl = new T.SpotLight(0xffd0a0, 3, 60, .8, .6, 1.2); sl.position.set(6, 19, 16); sl.target.position.set(6, 0, 16); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -.0004; g.add(sl); g.add(sl.target);
  // pad 3
  const pad = new T.Mesh(new T.CircleGeometry(9, 48), std({ map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#3a3e44'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e3b021'; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 14, 0, Math.PI * 2); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 40, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(227,176,33,.8)'; c.font = '700 220px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('3', w / 2, h / 2 + 14); }), roughness: .7, metalness: .3 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(DOCKOFF.x, .01, DOCKOFF.z); g.add(pad);   // under the ship's spot
  PADL.list = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; PADL.list.push(lamp(g, Math.cos(a) * 9.4 + DOCKOFF.x, .15, Math.sin(a) * 9.4 + DOCKOFF.z, 0xe2574c, .9, 3)); }
  for (const [x, z] of V2ON ? [[-4.5, -24], [4.5, -24], [-6.5, 12], [6.5, 12]] : [[-3.6, -6], [3.6, -6], [-3.6, 10], [3.6, 10]]) { const c = new T.Group(); c.position.set(x + DOCKOFF.x, 0, z + DOCKOFF.z); g.add(c); box(1.2, .4, 1.4, M.dark, 0, .2, 0, c); box(.5, .9, .5, M.yellow, x < 0 ? -.35 : .35, .6, 0, c); PADL.clamps.push(c); }
  // the magnetic guide: a blue line on the floor from the lift to both lanes, up to the ramp's foot
  const gl = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); const m = new T.Mesh(new T.PlaneGeometry(.18, L), glow(0x6db3c0, 1.6)); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(x1 - x0, z1 - z0); m.position.set((x0 + x1) / 2, .02, (z0 + z1) / 2); g.add(m); return m; };
  { const L = V2ON ? 2.4 : 1.5; GUIDE.push(gl(-L, 22, 15, 22), gl(-L, 22, -L, 16.8), gl(L, 22, L, 16.8)); }   // to the hold's lanes (v2: ±2.4)
  // painted paths (decals): a worn amber walkway beside the cart guide, chevrons and a ЛИФТ stencil pointing to the lift
  { const ct = canvasTex(512, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h); const r = rng(77);
      c.fillStyle = 'rgba(214,150,40,.85)'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
      for (let x = 0; x < 384; x += 128) { c.beginPath(); c.moveTo(x + 20, 26); c.lineTo(x + 70, 64); c.lineTo(x + 20, 102); c.lineTo(x + 46, 102); c.lineTo(x + 96, 64); c.lineTo(x + 46, 26); c.closePath(); c.fill(); }
      c.font = '700 64px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ЛИФТ', 448, 66);   // the stencil rides in the same strip: one texture
      c.globalCompositeOperation = 'destination-out';   // wear: boots and wheels took the paint off in patches
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${.2 + r() * .6})`; c.fillRect(r() * w, r() * h, 2 + r() * 26, 1 + r() * 4); }
      c.globalCompositeOperation = 'source-over'; });
    ct.wrapS = T.RepeatWrapping; ct.repeat.set(3, 1);
    const dm = new T.MeshStandardMaterial({ map: ct, transparent: true, roughness: .55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const walk = new T.Mesh(new T.PlaneGeometry(16, 1.2), dm); walk.rotation.x = -Math.PI / 2; walk.position.set(5, .012, 23.5); walk.receiveShadow = true; g.add(walk);
    PORT.path = walk; }
  // the lift: a platform flush with the floor, a pit under it, a post with a button and a beacon
  const lg = LIFT.g = new T.Group(); lg.position.set(15, 0, 22); g.add(lg);
  box(3, .25, 5.8, M.hullDark, 0, -.125, 0, lg);
  box(.2, .02, 5.8, M.hazard, -1.5, .01, 0, lg); box(.2, .02, 5.8, M.hazard, 1.5, .01, 0, lg);
  const pit = new T.Mesh(new T.BoxGeometry(3.3, 8, 6.1), M.black.clone()); pit.material.side = T.BackSide; pit.position.set(15, -4, 22); g.add(pit);
  for (const [x, z] of [[13.35, 18.95], [16.65, 18.95], [13.35, 25.05], [16.65, 25.05]]) box(.25, 1.2, .25, M.yellow, x, .6, z, g);
  const post = new T.Group(); post.position.set(18, 0, 19.5); g.add(post);
  box(.5, 1.3, .4, M.dark, 0, .65, 0, post);
  LIFT.btn = cyl(.12, .12, .08, glow(0x7fd8a0, 2.2), 16, post); LIFT.btn.rotation.x = Math.PI / 2; LIFT.btn.position.set(0, 1.12, -.22); LIFT.btn.userData.pick = 'liftBtn';
  LIFT.bcn = lamp(post, 0, 1.5, 0, 0xf08a4b, .9, 0);
  const tag = screen(post, .46, .2, 128, 56, (c, w, h) => label(c, w, h, 'ЛИФТ · СКЛАД', { size: 26 }), V(0, .85, -.21), Math.PI);
  // the cart: a low omni platform with a handle bar at +z
  const cg = CARTG.g = new T.Group(); g.add(cg);
  box(2.7, .35, 5.5, M.yellow, 0, .32, 0, cg); box(2.5, .12, 5.3, M.dark, 0, .55, 0, cg);
  for (const x of [-1.1, 1.1]) for (const z of [-2.4, 2.4]) { const w = cyl(.22, .22, .2, M.rubber, 12, cg); w.rotation.z = Math.PI / 2; w.position.set(x, .22, z); }
  box(.08, 1.05, .08, M.dark, -1.1, .9, 2.85, cg); box(.08, 1.05, .08, M.dark, 1.1, .9, 2.85, cg);
  const hb = box(2.3, .1, .1, M.rubber, 0, 1.4, 2.85, cg); hb.userData.pick = 'cart';
  const hh = new T.Mesh(new T.BoxGeometry(2.6, .5, .4), new T.MeshBasicMaterial({ visible: false })); hh.position.set(0, 1.3, 2.85); hh.userData.pick = 'cart'; cg.add(hh);
  CARTG.mag = lamp(cg, 0, .62, -2.7, 0xf08a4b, .6, 3);
  CARTG.fwd = lamp(cg, 0, .5, -2.8, 0x6db3c0, .4, 0);
  // board and terminal on the right wall
  SCR.portBoard = screen(g, 9, 5, 1024, 568, (c, w, h) => drawPortBoard(c, w, h), V(21.95 + PW, 8, 9), -Math.PI / 2);
  const kiosk = new T.Group(); kiosk.position.set(19.6 + PW, 0, 13); g.add(kiosk);
  box(.7, 1.1, 1.1, M.dark, 0, .55, 0, kiosk); const kh = box(.5, .7, 1.0, M.dark, .1, 1.4, 0, kiosk); kh.rotation.z = -.3;
  SCR.portTerm = screen(kiosk, .9, .58, 512, 330, (c, w, h) => drawPortTerm(c, w, h), V(-.17, 1.47, 0), -Math.PI / 2, -.3);
  SCR.portTerm.userData.pick = 'portTerm';
  SCR.portSlot = box(.5, .02, .2, M.black, -.38, 1.0, 0, kiosk);
  // the water plant behind a long window on the left wall: tanks that go dark or blue
  const win = new T.Mesh(new T.PlaneGeometry(30, 10), M.glass); win.position.set(-21.9 - PW, 8, -6); win.rotation.y = Math.PI / 2; g.add(win);
  box(.5, .6, 31, M.hullDark, -21.8 - PW, 2.9, -6, g); box(.5, .6, 31, M.hullDark, -21.8 - PW, 13.2, -6, g);
  // cut the wall where the window is: rebuild the left wall in pieces
  { const x = -22.2 - PW, bz = (PG.z0 - 21) / 2, bd = -21 - PG.z0;
    box(.4, PG.y, 15, iw, x, PG.y / 2, 22.5, g); box(.4, PG.y, bd, iw, x, PG.y / 2, bz, g); box(.4, 3, 30, iw, x, 1.5, -6, g); box(.4, PG.y - 13, 30, iw, x, (PG.y + 13) / 2, -6, g); }
  const hall = new T.Mesh(new T.BoxGeometry(26, 20, 34), M.concrete.clone()); hall.material.side = T.BackSide; hall.position.set(-35.4 - PW, 10, -6); g.add(hall);
  for (const z of [-17, -6, 5]) {
    const tk = new T.Group(); tk.position.set(-34 - PW, 0, z); g.add(tk);
    cyl(3.6, 3.6, 13, M.steel, 28, tk).position.y = 6.5;
    const core = new T.Mesh(new T.CylinderGeometry(3.3, 3.3, 9, 28, 1, true), new T.MeshBasicMaterial({ color: 0x0b2030, transparent: true, opacity: .9 })); core.position.y = 6.5; core.material.side = T.DoubleSide;
    // a window band in the tank that shows the water
    const wb = new T.Mesh(new T.CylinderGeometry(3.62, 3.62, 7, 28, 1, true, -.9, 1.8), new T.MeshStandardMaterial({ color: 0x0d2430, emissive: new T.Color(0x2a9ad0), emissiveIntensity: 0, metalness: .1, roughness: .2 }));
    wb.position.y = 6.5; wb.rotation.y = Math.PI / 2; tk.add(wb);
    PLANT.tanks.push(wb);
    for (let k = 0; k < 4; k++) box(.4, .4, 6, M.dark, 4, 2 + k * 3, 0, tk);
  }
  PLANT.light = new T.PointLight(0x48b8f0, 0, 40, 1.4); PLANT.light.position.set(-30 - PW, 9, -6); g.add(PLANT.light);
  {
    const n = 300, ps = new Float32Array(n * 3), r2 = rng(5);
    for (let i = 0; i < n; i++) ps.set([-34 - PW + 3.6 + .02, 3 + r2() * 7, [-17, -6, 5][i % 3] + (r2() - .5) * 4], i * 3);
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(ps, 3));
    PLANT.bubbles = new T.Points(bg, new T.PointsMaterial({ color: 0xbfe6ff, size: .12, transparent: true, opacity: 0, depthWrite: false }));
    g.add(PLANT.bubbles);
  }
  // outside on the rock: tanks, an antenna, the mouth field and the scan gate on the approach
  for (const [x, z] of [[-60, -40], [-80, -10], [60, -50]]) { const t = cyl(10, 10, 26, M.steel, 24, g); t.position.set(x, 22, z); lamp(g, x, 36, z, 0xe2574c, 3, 4); }
  const ant = cyl(.6, .9, 60, M.steel, 8, g); ant.position.set(30, 50, -30); blinker(g, 30, 81, -30, 0xe2574c, 1.5, 0, 6);
  const ff = new T.Mesh(new T.PlaneGeometry(2 * PG.mx, PG.my - 1), HUBFF.m.material.clone()); ff.material.uniforms = T.UniformsUtils.clone(HUBFF.m.material.uniforms); ff.material.uniforms.c.value = new T.Color(0xe2574c); ff.position.set(0, (PG.my - 1) / 2, 31.2); g.add(ff); PADL.ff = ff;
  const GR = V2ON ? 44 : 30;   // the scan gate: the 60 m wide v2 passes with room
  const gate = new T.Mesh(new T.TorusGeometry(GR, 1.6, 10, 64), M.hullDark); gate.position.set(0, 9, 320); g.add(gate); SCANG.g = gate;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; SCANG.l.push(blinker(g, Math.cos(a) * GR, 9 + Math.sin(a) * GR, 322, 0x6db3c0, 2.4, i / 12, 4)); }
  SCANG.sweep = new T.Mesh(new T.CircleGeometry(GR - 1, 48), new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })); SCANG.sweep.position.set(0, 9, 320); g.add(SCANG.sweep);
  // a few service lights on the rock and around the mouth, the warm sodium of a frontier port
  const r3 = rng(31); for (let i = 0; i < 40; i++) { const v = V(r3() - .5, r3() * .6 - .1, r3() * .5 + .2).normalize().multiplyScalar(140 + r3() * 30); lamp(g, v.x, v.y, v.z - 150, 0xffb070, 3 + r3() * 4, 3); }
}

// wave 2 (research «Ангар»): the port's own scale cues and haze, by the same recipe as dock 2 (02t-zhangar): crate stacks,
// cones by the lift, a catwalk on the right and back walls, height marks, the pad's name on the floor, a warm haze and the
// spill of light through the mouth. The lift (5 s down, 3 s up, 06-flow) stays as it was.
hangarDress(PORT, {
  seed: 23, floorText: 'ПЛОЩАДКА 3', solid: HG_SOLID,
  stacks: [[-17.5, 24, 4], [17.2 + PW, -24, 3], [-17.6 - PW, PG.z0 + 2.8, 2]],
  cones: [[12.6, 26.2], [17.6, 26.2], [-6.2, 12.4], [6.2, 12.4]],
  walks: [[21.0 + PW, PG.z0 + 4, 21.0 + PW, 3, 6, 1], [-21.0 - PW, PG.z0 + .6, 12, PG.z0 + .6, 6, 1]],
  drums: [[-11, -4]], loaders: [[-15, 16, .3]],
  columns: [[21.97 + PW, -12, -Math.PI / 2]],
  floorNum: [[0, -12.5, 0, 8]], floorWalk: [[9, 21.6, 0]], floorWarn: [[-7, 18, 0]],
  haze: [[0, .3, (30 + PG.z0) / 2, 2 * PG.x - 4, 28 - PG.z0, 0xffc890, .045], [0, 1.4, 27, 30, 8, 0xffb070, .05]],
  beams: [[0, PG.y - 4, 30.2, 2 * PG.mx - 4, PG.my - 1, Math.PI, -.5, 0xffc890, .06]],
});
HG_SOLID.push({ g: PORT, x0: -16.1, x1: -13.9, z0: 14.5, z1: 17.5, y0: -1, y1: 3 }, { g: PORT, x0: -11.4, x1: -10.6, z0: -4.4, z1: -3.6, y0: -1, y1: 1 });

// ================= corridor beacons, the interdictor =================
const BEACON_HUB = V(0, 9, -700), BEACON_PORT = PORT_AT.clone().add(V(0, 9, 760));
const DROP_PORT = PORT_AT.clone().add(V(0, 9, 1100)), DROP_HUB = V(0, 9, -1300);
function beacon(at, c) {
  const g = new T.Group(); g.position.copy(at); scene.add(g);
  const mast = cyl(.6, .6, 30, M.hullDark, 8, g);
  const r = new T.Mesh(new T.TorusGeometry(14, .5, 8, 48), glow(c, 2)); g.add(r);
  const s = lamp(g, 0, 0, 0, c, 60, 1.2); const t = lamp(g, 0, 15, 0, c, 6, 4);
  blinkers.push({ b: t, per: 1.2, ph: 0 });
  return { g, r, s };
}
const BCN = { hub: beacon(BEACON_HUB, 0x6db3c0), port: beacon(BEACON_PORT, 0xf0b22e) };
const PIRATE = new T.Group(); PIRATE.visible = false; scene.add(PIRATE);
{
  const mat = std({ color: 0x1b1e22, metalness: .7, roughness: .35 });
  const body = new T.Mesh(taper(9, 3, 18, .2, .4), mat); PIRATE.add(body);
  for (const s of [-1, 1]) { const w = box(10, .5, 7, mat, s * 7, 0, 4, PIRATE); w.rotation.z = s * -.18; lamp(PIRATE, s * 11.5, -.6, 6, 0xe2574c, 2, 4); }
  lamp(PIRATE, 0, .4, -8.5, 0xe2574c, 1.6, 5);
  for (const s of [-1, 1]) lamp(PIRATE, s * 2.5, 0, 9.5, 0xff6a3a, 4, 3);
  PIRATE.tracers = [];
  for (let i = 0; i < 10; i++) { const t = new T.Mesh(new T.BoxGeometry(.25, .25, 14), glow(0xff5a3a, 4)); t.visible = false; scene.add(t); PIRATE.tracers.push({ m: t, life: 0, v: V() }); }
}

// ================= screens and paper: everything the player reads lives on a surface in the world =================
function btn(c, tex, x, y, w, h, txt, id, on = true, hot = false) {
  c.fillStyle = on ? (hot ? '#f08a4b' : '#2a3646') : '#1a2029'; c.fillRect(x, y, w, h);
  c.strokeStyle = on ? (hot ? '#ffd9bf' : '#6DB3C0') : '#2e3a4a'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = on ? (hot ? '#1b1209' : '#F3F1EC') : '#5d6874'; c.font = '600 ' + Math.round(h * .42) + 'px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x + w / 2, y + h / 2 + 1); c.textAlign = 'left';
  if (tex) { const r = BTN.get(tex) || []; r.push({ x, y, w, h, id, on }); BTN.set(tex, r); }
}
function scrBase(c, w, h, title, col = '#6DB3C0') {
  c.fillStyle = '#0d131b'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(255,255,255,.018)'; c.fillRect(0, y, w, 1); }
  c.fillStyle = col; c.fillRect(0, 0, w, 6);
  c.fillStyle = '#B7C2CA'; c.font = '600 ' + Math.round(h * .06) + 'px ' + FT; c.textBaseline = 'top'; c.textAlign = 'left'; c.fillText(title, w * .03, h * .04);
}
function txt(c, s, x, y, size, col = '#F3F1EC', wt = 500, font = FT) { c.fillStyle = col; c.font = wt + ' ' + size + 'px ' + font; c.textBaseline = 'top'; c.fillText(s, x, y); }
function drawHubBoard(c, w, h) {
  scrBase(c, w, h, 'СТ-400 · ГРУЗОВОЙ ТЕРМИНАЛ · ЗАКАЗЫ НА ВЫВОЗ');
  const cols = [34, 300, 560, 735, 850], y0 = 82;
  ['Куда', 'Груз', 'Объём', 'Ставка', 'Статус'].forEach((s, i) => txt(c, s, cols[i], y0, 22, '#7d8a96', 600));
  const rows = [
    ['Ковш · водоочистка', 'фильтры воды ФВ-9', '4×8 ЕГ · 24 т', fmt(RATE), S.manifest ? 'взят: К-12' : 'ДЕФИЦИТ', S.manifest ? '#7fd8a0' : '#f08a4b', true],
    ['Сарыч-6', 'сплав в чушках', '6×8 ЕГ · 38 т', '2 100', 'нужен борт больше', '#7d8a96'],
    ['Плато Б', 'медпрепараты', '1 К-1 · 0,4 т', '1 800', 'взят: «Ласка»', '#7d8a96'],
    ['Кольцо-3', 'запчасти рециклеров', '2×8 ЕГ · 9 т', '700', 'в очереди', '#7d8a96'],
  ];
  rows.forEach((r, i) => {
    const y = y0 + 42 + i * 52;
    if (r[6]) { c.fillStyle = 'rgba(240,138,75,.10)'; c.fillRect(20, y - 8, w - 40, 46); c.fillStyle = '#f08a4b'; c.fillRect(20, y - 8, 4, 46); }
    for (let k = 0; k < 4; k++) txt(c, r[k], cols[k], y, 27, r[6] ? '#F3F1EC' : '#9aa6b1', r[6] ? 600 : 500);
    txt(c, r[4], cols[4], y, 27, r[5], 700);
  });
  const by = 330; c.fillStyle = '#16202b'; c.fillRect(20, by, w - 40, h - by - 20);
  txt(c, 'Цены в Ковше: последнее, что привёз борт оттуда', 36, by + 14, 24, '#B7C2CA', 600);
  const back = S.hubPrice.filt !== 312;
  txt(c, 'Фильтры ФВ-9', 36, by + 58, 34, '#F3F1EC', 600);
  txt(c, S.hubPrice.filt + ' кр', 300, by + 52, 46, back ? '#7fd8a0' : '#f08a4b', 700);
  txt(c, 'данные: ' + S.hubPrice.src, 470, by + 66, 24, '#9aa6b1', 500);
  txt(c, 'Вода питьевая', 36, by + 118, 28, '#B7C2CA'); txt(c, back ? '12 кр/м³ · водоочистка работает' : '41 кр/м³ · водоочистка стоит', 300, by + 118, 28, back ? '#7fd8a0' : '#f08a4b', 600);
  txt(c, 'Порт далеко: новая цена придёт сюда только с бортом, который там был.', 36, by + 172, 22, '#7d8a96');
}
function drawKiosk(c, w, h) {
  const tex = SCR.kiosk && SCR.kiosk.userData.tex; BTN.set(tex, []);
  scrBase(c, w, h, 'ТЕРМИНАЛ ЗАКАЗОВ · ДОК 2');
  if (!S.manifest) {
    txt(c, 'Ковш, водоочистка ждёт фильтры', 24, 54, 30, '#F3F1EC', 600);
    txt(c, '4 контейнера по 8 ЕГ · ставка ' + fmt(RATE) + ' кр', 24, 92, 24, '#B7C2CA');
    btn(c, tex, 24, 150, w - 48, 90, 'Взять заказ: накладная на браслет', 'take', true, true);
    txt(c, 'Ставка платится при сдаче в порту, по приёмке', 24, 262, 20, '#7d8a96');
  } else {
    txt(c, 'Заказ 4471 · К-12', 24, 54, 30, '#7fd8a0', 600);
    txt(c, 'Накладная на браслете: Tab', 24, 96, 26, '#F3F1EC');
    txt(c, 'Дальше: пульт дока 2, за кормой корабля', 24, 140, 24, '#B7C2CA');
  }
}
function drawConsole(c, w, h) {
  const tex = SCR.console && SCR.console.userData.tex; BTN.set(tex, []);
  scrBase(c, w, h, 'ПУЛЬТ ДОКА 2 · БОРТ К-12', S.loading === 3 ? '#7fd8a0' : '#6DB3C0');
  if (S.trip === 'back') {
    txt(c, S.docked ? 'Обратный груз принят: картриджи' : 'Док ждёт К-12 с обратным грузом', 24, 60, 30, '#F3F1EC', 600);
    txt(c, S.docked ? 'Манипулятор выгружает трюм на площадку' : '', 24, 104, 24, '#B7C2CA'); return;
  }
  if (S.loading === 0) {
    txt(c, S.manifest === 2 ? 'Э-накладная 4471: 4×8 ЕГ → Ковш' : 'Нет накладной', 24, 58, 30, '#F3F1EC', 600);
    txt(c, S.manifest === 2 ? 'Манипулятор возьмёт платформы со стеллажа' : 'Возьми заказ в терминале у стены', 24, 100, 24, '#B7C2CA');
    btn(c, tex, 24, 160, w - 48, 86, 'Погрузить через верхний люк', 'load', S.manifest === 2, true);
  } else if (S.loading === 1 && S.beamLoad) {
    txt(c, 'Грузишь своим лучом', 24, 58, 30, '#f0b22e', 600);
    txt(c, 'В трюме ' + PAL.filter(p => p.where === 'hold').length + ' из 2 · манипулятор стоит', 24, 100, 26, '#B7C2CA');
    txt(c, 'Платформу ставь в ряд до щелчка замков', 24, 140, 22, '#7d8a96');
  } else if (S.loading === 1) {
    txt(c, 'Манипулятор работает', 24, 58, 30, '#f0b22e', 600);
    txt(c, 'Платформа ' + Math.min(2, ARM.done + 1) + ' из 2 · люк открыт', 24, 100, 26, '#B7C2CA');
    txt(c, 'Пломбы видно на дверях контейнеров', 24, 140, 22, '#7d8a96');
  } else if (S.loading === 2) {
    txt(c, 'Груз в трюме. Приёмка: цифровая подпись К-12', 24, 52, 28, '#F3F1EC', 600);
    const bad = CONT.filter(x => x.broken && S.sealSeen[x.id]);
    const seen = Object.keys(S.sealSeen).length;
    txt(c, 'Пломбы осмотрены: ' + seen + ' из 4' + (bad.length ? ' · нарушена: ' + bad.map(x => x.id).join(', ') : ''), 24, 90, 22, bad.length ? '#f08a4b' : '#B7C2CA');
    txt(c, 'Подпись на браслете: Tab, вкладка «Груз»', 24, 150, 26, '#f0b22e', 600);
    txt(c, 'Подпись переносит ответственность за груз на борт', 24, 246, 20, '#7d8a96');
  } else {
    txt(c, S.accept === 'clause' ? 'Принято с оговоркой' : 'Принято без замечаний', 24, 58, 30, '#7fd8a0', 600);
    txt(c, S.accept === 'clause' ? 'В накладной: пломба ' + CONT.find(x => x.broken).id + ' нарушена до погрузки' : 'Пломбы считаются целыми', 24, 100, 24, '#B7C2CA');
    txt(c, 'Выход по запросу пилота: R в кресле', 24, 140, 24, '#B7C2CA');
  }
}
function drawPortTerm(c, w, h) {
  const tex = SCR.portTerm && SCR.portTerm.userData.tex; BTN.set(tex, []);
  scrBase(c, w, h, 'КОВШ · ПРИЁМКА ГРУЗА', '#f08a4b');
  if (S.backTaken) {
    if (S.backLoaded >= 2) { txt(c, 'Картриджи в трюме К-12', 24, 60, 30, '#7fd8a0', 600); txt(c, 'Можно лететь на СТ-400', 24, 104, 24, '#B7C2CA'); return; }
    txt(c, 'Обратный груз: картриджи → СТ-400', 24, 58, 28, '#F3F1EC', 600);
    txt(c, 'Лифт поднимет платформу, тележка отвезёт в трюм', 24, 100, 23, '#B7C2CA');
    txt(c, 'В трюме: ' + S.backLoaded + ' из 2', 24, 140, 26, '#f0b22e', 600); return;
  }
  if (!S.landed && S.unloaded === 0) { txt(c, 'Ожидаем К-12: фильтры ФВ-9', 24, 60, 28, '#F3F1EC', 600); txt(c, 'Площадка 3', 24, 100, 24, '#B7C2CA'); return; }
  if (S.unloaded < palNeed()) {
    txt(c, 'Фильтры: ' + S.unloaded + ' из ' + palNeed() + ' платформ на лифте', 24, 58, 30, '#F3F1EC', 600);
    txt(c, 'Тележка у лифта. Захват: клик по ручке', 24, 100, 23, '#B7C2CA');
    txt(c, 'Лифт везёт платформу на склад водоочистки', 24, 136, 22, '#7d8a96'); return;
  }
  if (!S.receipt) {
    txt(c, 'Фильтры приняты: 4×8 ЕГ', 24, 56, 30, '#7fd8a0', 600);
    btn(c, tex, 24, 120, w - 48, 90, 'Получить расчёт', 'pay', true, true); return;
  }
  txt(c, 'Расчёт выдан: +' + fmt(S.receipt.total) + ' кр', 24, 52, 28, '#7fd8a0', 600);
  txt(c, 'Обратный груз: отработанные картриджи', 24, 92, 23, '#F3F1EC');
  txt(c, '2 платформы → СТ-400 · 1 400 кр', 24, 122, 23, '#B7C2CA');
  btn(c, tex, 24, 176, w - 48, 82, S.backTaken ? 'Взят' : 'Взять обратный груз', 'back', !S.backTaken, !S.backTaken);
}
function drawPortBoard(c, w, h) {
  scrBase(c, w, h, 'КОВШ · ЦЕНЫ И НУЖДЫ ПОРТА', '#f08a4b');
  const k = PLANT.k, price = Math.round(lerp(312, 188, smooth(clamp((k - .2) / .8, 0, 1))));
  S.portPrice.filt = price;
  txt(c, 'Фильтры воды ФВ-9', 34, 80, 34, '#F3F1EC', 600);
  txt(c, price + ' кр', 34, 124, 96, k > .2 ? '#7fd8a0' : '#f08a4b', 700);
  if (k > .2) txt(c, '▼ ' + (312 - price), 330, 160, 40, '#7fd8a0', 700);
  txt(c, k > .5 ? 'дефицит закрыт: борт К-12' : 'ДЕФИЦИТ · 4 дня без поставки', 34, 236, 28, k > .5 ? '#7fd8a0' : '#f08a4b', 600);
  c.fillStyle = '#1b2430'; c.fillRect(34, 280, w - 68, 18); c.fillStyle = k > .5 ? '#7fd8a0' : '#f08a4b'; c.fillRect(34, 280, (w - 68) * lerp(.12, 1, smooth(k)), 18);
  txt(c, 'запас фильтров на складе', 34, 304, 20, '#7d8a96');
  txt(c, 'Водоочистка', 34, 350, 30, '#B7C2CA', 600); txt(c, k > .3 ? 'работает' : 'стоит', 260, 350, 30, k > .3 ? '#7fd8a0' : '#e2574c', 700);
  txt(c, 'Вода питьевая', 34, 396, 30, '#B7C2CA', 600); txt(c, (k > .3 ? Math.round(lerp(41, 12, smooth(clamp((k - .3) / .7, 0, 1)))) : 41) + ' кр/м³', 260, 396, 30, '#F3F1EC', 700);
  txt(c, 'Нужно порту дальше: картриджи вывезти на СТ-400 · сплав · лёд', 34, 470, 22, '#7d8a96');
}
function drawDash(c, w, h) {
  c.fillStyle = '#05080c'; c.fillRect(0, 0, w, h);
  const p = (x, title) => { c.fillStyle = '#0d131b'; c.fillRect(x, 6, 330, h - 12); c.fillStyle = '#6DB3C0'; c.fillRect(x, 6, 330, 3); txt(c, title, x + 10, 14, 18, '#7d8a96', 600); };
  p(8, 'ПОЛЁТ'); p(347, 'КУРС'); p(686, 'ГРУЗ');
  const sp = SH.vel.length(), m = shipMass();
  txt(c, (S.cor && S.cor.travel ? '—' : sp.toFixed(sp < 10 ? 1 : 0)) + ' м/с', 18, 40, 44, '#F3F1EC', 700, FM);
  txt(c, 'масса ' + m.toFixed(1) + ' т', 18, 96, 22, m > 50 ? '#f0b22e' : '#B7C2CA', 500, FM);
  txt(c, 'разгон ' + (THRUST / m).toFixed(1) + ' м/с²', 18, 124, 22, '#B7C2CA', 500, FM);
  const t = navTarget();
  txt(c, t ? t.name : '—', 357, 40, 26, '#F3F1EC', 600);
  if (t) { const d = t.at.distanceTo(SHIP.position); txt(c, d > 2000 ? (d / 1000).toFixed(1) + ' км' : Math.round(d) + ' м', 357, 74, 38, '#f0b22e', 700, FM); }
  const cs = corridorState();
  txt(c, cs.text, 357, 126, 22, cs.col, 600);
  const cargo = PAL.filter(p2 => p2.where === 'hold').concat(BACK.filter(b => b.where === 'hold'));
  if (!cargo.length) txt(c, 'трюм пуст', 696, 44, 26, '#7d8a96');
  let i = 0;
  for (const p2 of PAL) if (p2.where === 'hold') for (const x of p2.cs) {
    const X = 696 + (i % 2) * 160, Y = 40 + Math.floor(i / 2) * 64; i++;
    c.fillStyle = x.cond > .95 ? '#1f3a2c' : x.cond > .6 ? '#3e3416' : '#4a1d18'; c.fillRect(X, Y, 150, 56);
    txt(c, x.id, X + 8, Y + 6, 22, '#F3F1EC', 700); txt(c, Math.round(x.cond * 100) + '%' + (x.broken ? ' · пломба!' : ''), X + 8, Y + 32, 17, x.broken ? '#f08a4b' : '#B7C2CA', 500, FM);
  }
  for (const b of BACK) if (b.where === 'hold') { const X = 696 + (i % 2) * 160, Y = 40 + Math.floor(i / 2) * 64; i++; c.fillStyle = '#1f2a33'; c.fillRect(X, Y, 150, 56); txt(c, 'картриджи', X + 8, Y + 14, 22, '#B7C2CA', 600); }
}
function mmss(s) { return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
function calcReceipt() {
  const lines = [['Ставка за 4 контейнера по 8 ЕГ', RATE]];
  const time = (S.tDone || now) - (S.tAccept || 0);
  if (time <= NORM) lines.push(['Надбавка: в норму срока', 400]); else lines.push(['Без надбавки: позже нормы', 0]);
  for (const h of S.hits) lines.push(['Повреждение ' + h + ' при перехвате', -350]);
  // a pallet left to pirates (06j): its two containers are not paid for
  for (const p of PAL) if (['dropped', 'pirates', 'taken'].includes(p.where)) lines.push([(p.where === 'taken' ? 'Забрали пираты: ' : 'Сброшено пиратам: ') + p.cs.map(c => c.id).join(', '), -RATE / 2]);
  for (const h of S.hard) lines.push(['Удар ' + h, -300]);
  const br = CONT.find(x => x.broken && !contGone(x));
  if (br && S.accept === 'clean') lines.push(['Пломба ' + br.id + ' нарушена, в накладной чисто', -600]);
  if (br && S.accept === 'clause') lines.push(['Пломба ' + br.id + ': оговорка при погрузке', 0]);
  return { lines, total: lines.reduce((a, l) => a + l[1], 0), time };
}

// hub: the board on the left wall, the kiosk under it, the dock console behind the ship
SCR.hubBoard = screen(HUB, 10.2, 5.7, 1024, 572, (c, w, h) => drawHubBoard(c, w, h), V(-17.95, 7.6, 11), Math.PI / 2);
{
  const k = new T.Group(); k.position.set(-15.9, 0, 12); HUB.add(k);
  box(.8, 1.1, 1.2, M.dark, 0, .55, 0, k); const kh = box(.5, .74, 1.1, M.dark, .1, 1.42, 0, k); kh.rotation.z = -.3;
  SCR.kiosk = screen(k, .96, .6, 512, 320, (c, w, h) => drawKiosk(c, w, h), V(.37, 1.5, 0), Math.PI / 2, -.3);
  SCR.kiosk.userData.pick = 'kiosk';
  box(.5, .03, .26, M.black, .42, 1.02, 0, k);
  const d = new T.Group(); d.position.set(-5.6, 0, 12.6); HUB.add(d);
  box(1.4, 1.0, .7, M.dark, 0, .5, 0, d); const dh = box(1.3, .8, .4, M.dark, 0, 1.3, -.05, d); dh.rotation.x = -.5;
  SCR.console = screen(d, 1.2, .72, 512, 308, (c, w, h) => drawConsole(c, w, h), V(0, 1.38, .17), 0, -.5);
  SCR.console.userData.pick = 'console';
  lamp(d, 0, 1.9, -.2, 0x6db3c0, .5, 2);
}
// the documents (the e-manifest, the settlement) live on the wristband (06n)
function paperRedraw() { wristRedraw(); }
function redrawAll() { for (const k of ['hubBoard', 'kiosk', 'console', 'portTerm', 'portBoard']) SCR[k].userData.tex.redraw(); wristRedraw(); }

// ================= sound: all synthesized, started on the first click =================
const A = { ctx: null, master: null, loops: {} };
function audioStart() {
  if (TEST || A.ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = A.ctx = new AC(); A.master = c.createGain(); A.master.gain.value = .55; A.master.connect(c.destination);
  // everything goes through one bus: dry to the master, plus two sends into generated rooms (a tight ship, a big hall)
  A.bus = c.createGain(); A.bus.connect(A.master);
  A.rooms = {};
  for (const [k, sec, dark] of [['ship', .45, 5200], ['hall', 2.6, 1800]]) {
    const cv = c.createConvolver(); cv.buffer = roomIR(c, sec, dark); const g = c.createGain(); g.gain.value = 0;
    A.bus.connect(g); g.connect(cv); cv.connect(A.master); A.rooms[k] = g;
  }
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  A.noise = nb;
  const loop = (name, type, freq, q, src) => {
    const g = c.createGain(); g.gain.value = 0; g.connect(name === 'shower' ? (A.showerPan = mkPan(c, V(0, -999, 0))) : A.bus); if (name === 'shower') A.showerPan.connect(A.bus);
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(g);
    let s; if (src === 'noise') { s = c.createBufferSource(); s.buffer = nb; s.loop = true; } else { s = c.createOscillator(); s.type = src; s.frequency.value = 50; }
    s.connect(f); s.start(); A.loops[name] = { g, f, s };
  };
  loop('hum', 'lowpass', 140, .7, 'noise');      // station air and machinery
  loop('eng', 'bandpass', 220, .9, 'noise');     // thrusters
  loop('engT', 'lowpass', 400, 1, 'sawtooth');   // engine tone
  loop('whoosh', 'highpass', 600, .5, 'noise');  // corridor
  loop('motor', 'lowpass', 600, 2, 'sawtooth');  // gantry, lift, cart
  loop('water', 'bandpass', 900, .6, 'noise');   // the water plant once it runs
  loop('shower', 'bandpass', 2600, .5, 'noise'); // the shower on board
}
// a generated impulse: decaying stereo noise, darker for the big hall
function roomIR(c, sec, dark) {
  const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
  let seed = 7;
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0; const a = Math.exp(-2 * Math.PI * dark / c.sampleRate);
    for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; const w = seed / 2147483647 * 2 - 1; lp = a * lp + (1 - a) * w; d[i] = lp * Math.pow(1 - i / n, 2.2) * (i < c.sampleRate * .004 ? i / (c.sampleRate * .004) : 1); }
  }
  return b;
}
// a point source heard through the head (HRTF): the same settings the probe in __dev measures
function mkPan(c, pos) {
  const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1.1; p.maxDistance = 60;
  if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
  return p;
}
const _af = V(), _au = V();
function setListener(c, o) {
  const L = c.listener; o.getWorldPosition(_au); const p = _au.clone();
  _af.set(0, 0, -1).applyQuaternion(o.quaternion); _au.set(0, 1, 0).applyQuaternion(o.quaternion);
  if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = _af.x; L.forwardY.value = _af.y; L.forwardZ.value = _af.z; L.upX.value = _au.x; L.upY.value = _au.y; L.upZ.value = _au.z; }
  else { L.setPosition(p.x, p.y, p.z); L.setOrientation(_af.x, _af.y, _af.z, _au.x, _au.y, _au.z); }
}
// once a frame: the ears follow the camera; inside the hull the tight room, outside the hall
function audioTick() {
  if (!A.ctx) return;
  setListener(A.ctx, camera);
  const l = SHIP.worldToLocal(camera.getWorldPosition(V())), inShip = Math.abs(l.x) < 3.9 && l.y > -.5 && l.y < 6.2 && l.z > -16 && l.z < 13;
  const t = A.ctx.currentTime; A.rooms.ship.gain.setTargetAtTime(inShip ? .22 : 0, t, .25); A.rooms.hall.gain.setTargetAtTime(inShip ? .05 : .3, t, .25);
}
function setLoop(n, gain, freq, ofreq) {
  const l = A.loops[n]; if (!l) return; const t = A.ctx.currentTime;
  l.g.gain.setTargetAtTime(gain, t, .08); if (freq) l.f.frequency.setTargetAtTime(freq, t, .1); if (ofreq && l.s.frequency) l.s.frequency.setTargetAtTime(ofreq, t, .1);
}
function tone(f0, f1, dur, type = 'sine', vol = .2, at = 0) {
  const c = A.ctx, t = c.currentTime + at + (A.delay || 0), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(A.dst || A.bus); o.start(t); o.stop(t + dur + .05);
}
function burst(dur, freq, vol = .3, type = 'bandpass', at = 0, q = 1) {
  const c = A.ctx, t = c.currentTime + at + (A.delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = A.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(A.dst || A.bus); s.start(t, Math.random()); s.stop(t + dur + .05);
}
// pos: a world point the sound comes from (heard through the head); at: seconds from now
function play(n, pos, at) {
  if (!A.ctx) return;
  if (pos) { A.dst = mkPan(A.ctx, pos); A.dst.connect(A.bus); }
  A.delay = at || 0;
  try { playRaw(n); } finally { A.dst = null; A.delay = 0; }
}
function playRaw(n) {
  switch (n) {
    case 'click': tone(1800, 1400, .05, 'square', .05); break;
    case 'deny': tone(300, 220, .18, 'square', .07); tone(300, 220, .18, 'square', .07, .2); break;
    case 'print': for (let i = 0; i < 6; i++) tone(1400 + i * 180, 1400 + i * 180, .04, 'sine', .04, i * .06); tone(2600, 2600, .08, 'sine', .05, .4); break;
    case 'paper': tone(1900, 2600, .07, 'sine', .05); burst(.06, 5200, .02, 'highpass', .02); break;
    case 'clunk': tone(90, 40, .35, 'sine', .5); burst(.12, 700, .25); break;
    case 'clamp': tone(160, 60, .3, 'square', .12); burst(.2, 500, .3); tone(70, 35, .5, 'sine', .5, .05); break;
    case 'mag': tone(220, 440, .25, 'sine', .12); tone(880, 880, .08, 'sine', .06, .25); break;
    case 'radio': burst(.12, 1800, .12, 'bandpass', 0, 2); tone(1200, 1200, .04, 'square', .03, .12); break;
    case 'radioEnd': burst(.15, 1600, .1, 'bandpass', 0, 2); break;
    case 'warn': for (let i = 0; i < 3; i++) tone(1320, 1320, .09, 'square', .07, i * .14); break;
    case 'lock': tone(700, 1400, 1.3, 'sawtooth', .05); break;
    case 'shot': burst(.25, 1400, .25, 'bandpass', 0, 1.5); tone(500, 120, .25, 'sawtooth', .08); break;
    case 'hit': tone(80, 30, .8, 'sine', .7); burst(.5, 400, .6, 'lowpass'); burst(.25, 2600, .2, 'bandpass', .05, 3); break;
    case 'jump': tone(60, 340, 3.4, 'sawtooth', .12); burst(3.4, 300, .05, 'bandpass'); break;
    case 'drop': tone(300, 50, 1.2, 'sawtooth', .15); burst(.8, 800, .25, 'lowpass'); break;
    case 'chime': tone(660, 660, .25, 'sine', .1); tone(990, 990, .4, 'sine', .08, .18); break;
    case 'scan': tone(400, 1600, 1.4, 'sine', .06); break;
    case 'step': burst(.07, 180 + Math.random() * 80, .12, 'lowpass'); break;
    case 'thud': tone(70, 28, .6, 'sine', .9); burst(.4, 300, .5, 'lowpass'); break;
    case 'seat': burst(.25, 500, .25, 'lowpass'); tone(140, 90, .2, 'sine', .15, .15); break;
    case 'door': burst(.5, 3800, .09, 'highpass'); tone(180, 120, .45, 'triangle', .05); tone(90, 70, .12, 'sine', .25, .4); break;
    case 'guard': tone(900, 700, .05, 'square', .04); burst(.05, 2200, .12, 'bandpass', 0, 3); break;
    case 'switch': tone(2400, 1800, .03, 'square', .09); burst(.04, 4000, .2, 'highpass'); tone(60, 50, .5, 'sine', .4, .05); break;
    case 'boot': tone(55, 110, 2.4, 'sawtooth', .05, .1); tone(220, 440, 1.8, 'sine', .04, .5); for (let i = 0; i < 6; i++) tone(1200 + i * 150, 1200 + i * 150, .05, 'square', .025, .6 + i * .32); tone(880, 880, .3, 'sine', .07, 2.8); tone(1320, 1320, .4, 'sine', .06, 3); break;
    case 'brew': tone(70, 75, 3.0, 'sawtooth', .025); for (let i = 0; i < 14; i++) burst(.12, 900 + Math.random() * 600, .08, 'bandpass', .4 + i * .19, 2); burst(.6, 3000, .05, 'highpass', 2.6); break;
    case 'sip': burst(.18, 700, .1, 'lowpass', .25); burst(.1, 400, .08, 'lowpass', .55); break;
    case 'locker': tone(240, 180, .15, 'square', .04); burst(.2, 900, .15, 'bandpass', .05, 2); break;
  }
}

// raw mouse (no OS acceleration) where the browser allows it, the ordinary lock otherwise
function lockMouse(fail) {
  if (!canvas.requestPointerLock) return fail && fail();
  const plain = () => { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => fail && fail()); } catch (err) { fail && fail(); } };
  try { const r = canvas.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(plain); else if (!r) {} } catch (err) { plain(); }
}
// ================= the player =================
const P = { pos: V(-11, 0, 15), yaw: 1.05, pitch: -.04, mode: 'walk', v: V(), bob: 0, step: 0, look: { yaw: 0, pitch: 0 } };
const EYE = 1.68;
const SEAT_EYE_LOCAL = V(0, 2.75, -14.08), SEAT_EYE = SEAT_EYE_LOCAL.clone().add(CK_OFF);   // the eye in the bridge's own frame (CKROOT, 02s) and in the ship's
const SEAT_REST = -.18, SEAT_DARK = -.72;   // dark board: the eyes go down to the screens and the switch strip under them   // the eyes rest a little low: the canopy, all four screens and the switch strip are in one frame
{
  const h = new T.Mesh(new T.BoxGeometry(1, 1.8, 1.2), new T.MeshBasicMaterial({ visible: false })); h.position.set(0, .9, 0); h.userData.pick = 'seat'; SH.seat.add(h);
  // rails for the pallets in the hold, so the port's cart can slide under them; the same rails on the port lift
  for (const L of [-1.75, 1.75]) for (const d of [-.9, .9]) { box(.16, .65, 13.4, M.steel, L + d, 1.25 + .325, 5, SHIP); box(.2, .05, 13.4, M.yellow, L + d, 1.9, 5, SHIP); }
  for (const d of [-.9, .9]) box(.16, .65, 5.6, M.steel, d, .325, 0, LIFT.g);
  // the cart is a low skate that fits between the rails
  CARTG.g.scale.set(.58, 1, 1);
}
// walkable floors and blockers, rebuilt each frame from where things are
const _w = V();
function wpos(o) { return o.getWorldPosition(_w).clone(); }
function shown(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function walkWorld() {
  const A2 = [], B = [];
  const hub = HUB.position, po = PORT.position, so = SHIP.position;
  A2.push({ o: hub, x0: BAY.x0 + .7, x1: BAY.x1 - .7, z0: BAY.z0 + .8, z1: BAY.z1 - .4, h: 0 });
  A2.push({ o: po, x0: -PG.x + .7, x1: PG.x - .7, z0: PG.z0 + .7, z1: 29.5, h: 0 });
  B.push({ o: hub, x0: -16.4, x1: -15.4, z0: 11.3, z1: 12.7, y0: -1, y1: 3 }, { o: hub, x0: -6.4, x1: -4.8, z0: 12.1, z1: 13.1, y0: -1, y1: 3 });
  B.push({ o: po, x0: 19.1 + PW, x1: 20.1 + PW, z0: 12.3, z1: 13.7, y0: -1, y1: 3 }, { o: po, x0: 17.7, x1: 18.3, z0: 19.2, z1: 19.8, y0: -1, y1: 3 });
  if (S.lift.y < -.05) B.push({ o: po, x0: 13.4, x1: 16.6, z0: 19, z1: 25, y0: -1, y1: 3 });
  if (S.clamped && V2.on) {   // the K-12 v2 being built (02s6): its own decks, walls and lifts instead of the old ship's
    for (const w of V2.walk) A2.push({ o: so, x0: w.x0, x1: w.x1, z0: w.z0, z1: w.z1, h: w.h });
    // from outside: the belly (its keel is 1-1.6 m up) and the nacelles' undersides; under the ramp's hinge the ramp itself
    B.push({ o: so, x0: -7.2, x1: 7.2, z0: -44, z1: 33.6, y0: -1, y1: .95 }, { o: so, x0: -24, x1: -14, z0: -16, z1: 42.2, y0: -1, y1: .95 }, { o: so, x0: 14, x1: 24, z0: -16, z1: 42.2, y0: -1, y1: .95 });
    for (const b of V2.sol) B.push({ o: so, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });
    for (const b of SOL) if ((b.ck || b.al) && !(b.door && b.door.open > .85)) B.push({ o: so, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });   // the bridge's consoles and dash (CKROOT)
    // the ramp, when it is down: from the hold's floor (2.7 at z 34) to the hangar floor at 20°
    if (SH.ramp > .98) A2.push({ o: so, x0: -3.0, x1: 3.0, z0: 33.9, z1: V2.anchor.rampFoot.z, h: (x, z) => Math.max(0, V2.D.low - (z - 34) * Math.tan(20 * Math.PI / 180)) });
    for (const L of V2.lifts) {
      A2.push({ o: so, x0: L.x - L.wx / 2 + .1, x1: L.x + L.wx / 2 - .1, z0: L.z - L.wz / 2 + .1, z1: L.z + L.wz / 2 - .1, h: L.y, prio: true });   // in the shaft the platform is the floor
      // the shaft is a hole on the deck the platform is not at
      for (const [y, at] of [[V2.D.up, L.y > V2.D.up - .05], [V2.D.low, L.y < V2.D.low + .05]]) if (!at) B.push({ o: so, x0: L.x - L.wx / 2, x1: L.x + L.wx / 2, z0: L.z - L.wz / 2, z1: L.z + L.wz / 2, y0: y - .05, y1: y + 1.0 });
    }
  } else if (S.clamped) {
    // the ship: hull from outside, hold, corridor and cockpit from inside, the ramp when it is down
    B.push({ o: so, x0: -4.6, x1: 4.6, z0: -18.7, z1: 12.25, y0: -1, y1: .95 });
    B.push({ o: so, x0: -7.1, x1: -4.1, z0: 3.8, z1: 13.2, y0: -1, y1: .95 }, { o: so, x0: 4.1, x1: 7.1, z0: 3.8, z1: 13.2, y0: -1, y1: .95 });
    // inside: one floor from the ramp to the dash; every wall and table is a solid box, the very one you see
    A2.push({ o: so, x0: -3.3, x1: 3.3, z0: DECK.fwd + .35, z1: 11.85, h: 1.25 });   // the lower deck, from engineering to the ramp (02s3)
    // the upper deck (02s3): the stair, the deck round its hole, the bridge (the old cockpit floor, carried by CKROOT)
    { const S2 = DECK.stair, U = DECK.up + .05;
      A2.push({ o: so, x0: S2.x0 + .05, x1: S2.x1 - .05, z0: S2.zt - .3, z1: S2.zb, h: (x, z) => stairH(z) });
      A2.push({ o: so, x0: -3.0, x1: 3.0, z0: DECK.bridge + .3, z1: DECK.lobby[0], h: U });
      A2.push({ o: so, x0: -3.0, x1: S2.x0 - .1, z0: DECK.lobby[0], z1: DECK.lobby[1], h: U }, { o: so, x0: S2.x1 + .1, x1: 3.0, z0: DECK.lobby[0], z1: DECK.lobby[1], h: U });
      A2.push({ o: so, x0: -3.0, x1: 3.0, z0: DECK.lobby[1], z1: -2.95, h: U });
      A2.push({ o: so, x0: -2.55, x1: 2.55, z0: -15.9 + CK_OFF.z, z1: -11.3 + CK_OFF.z, h: U });
      // nobody walks under the stair: a low block where its treads are over head height from the lobby floor
      B.push({ o: so, x0: S2.x0, x1: S2.x1, z0: S2.zt, z1: S2.zb - .5 / 3.2 * (S2.zb - S2.zt), y0: 1.0, y1: 1.5 }); }
    for (const b of SOL) if (!(b.door && b.door.open > .85)) B.push({ o: so, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });
    B.push({ o: so, x0: -.42, x1: .42, z0: -14.17, z1: -13.42, y0: 1, y1: 3 });
    // the ramp frame posts (02s, x ±3.0..4.3, z 12.0..12.3), padded 5 cm so the eye never comes within 30 cm of them
    B.push({ o: so, x0: 2.95, x1: 4.35, z0: 11.95, z1: 12.35, y0: -1, y1: 7 }, { o: so, x0: -4.35, x1: -2.95, z0: 11.95, z1: 12.35, y0: -1, y1: 7 });
    if (SH.ramp > .98) A2.push({ o: so, x0: -2.85, x1: 2.85, z0: 11.85, z1: 16.75, h: (x, z) => 1.25 * clamp((16.75 - z) / 4.75, 0, 1) });
  }
  for (const p of PAL.concat(BACK)) {
    if (!p.g.parent || !shown(p.g) || p === CART.load || p === TB.load) continue; const w = wpos(p.g);
    B.push({ o: w, x0: -1.1, x1: 1.1, z0: -2.3, z1: 2.3, y0: -.6, y1: 3 });
  }
  if (P.mode !== 'cart' && shown(CARTG.g)) { const w = wpos(CARTG.g); B.push({ o: w, x0: -1.05, x1: 1.05, z0: -2.8, z1: 3.0, y0: -.6, y1: 1.6 }); }
  return { A: A2, B };
}
function floorAt(W, x, z, y) {
  // a floor marked prio (a lift's platform) wins inside its footprint over any deck floor round it
  for (const a of W.A) if (a.prio) { const lx = x - a.o.x, lz = z - a.o.z; if (lx >= a.x0 && lx <= a.x1 && lz >= a.z0 && lz <= a.z1) { const h = a.o.y + a.h; if (h <= y + .5 && h >= y - 1.3) return h; } }
  let best = null;
  for (const a of W.A) {
    const lx = x - a.o.x, lz = z - a.o.z; if (lx < a.x0 || lx > a.x1 || lz < a.z0 || lz > a.z1) continue;
    const h = a.o.y + (typeof a.h === 'function' ? a.h(lx, lz) : a.h);
    if (h <= y + .5 && h >= y - 1.3 && (best === null || h > best)) best = h;
  }
  return best;
}
function blockedAt(W, x, z, y) {
  const r = .28;
  for (const b of W.B) { const lx = x - b.o.x, lz = z - b.o.z, ly = y - b.o.y; if (lx > b.x0 - r && lx < b.x1 + r && lz > b.z0 - r && lz < b.z1 + r && ly + .2 > b.y0 && ly < b.y1) return true; }
  return false;
}
function walk(dt) {
  const f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
  const sp = (K.ShiftLeft || K.ShiftRight) ? 5.4 : 3.1;
  const fw = V(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), rt = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const want = fw.multiplyScalar(f).add(rt.multiplyScalar(s)); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(sp);
  P.v.lerp(want, 1 - Math.exp(-dt * 10));
  const W = walkWorld();
  const tryMove = (dx, dz) => { const nx = P.pos.x + dx, nz = P.pos.z + dz, h = floorAt(W, nx, nz, P.pos.y); if (h === null || blockedAt(W, nx, nz, h)) return false; P.pos.x = nx; P.pos.z = nz; return true; };
  const dx = P.v.x * dt, dz = P.v.z * dt;
  if (!tryMove(dx, dz)) { if (!tryMove(dx, 0)) P.v.x = 0; if (!tryMove(0, dz)) P.v.z = 0; }
  const h = floorAt(W, P.pos.x, P.pos.z, P.pos.y);
  if (h !== null) P.pos.y = lerp(P.pos.y, h, 1 - Math.exp(-dt * 14));
  const v = Math.hypot(P.v.x, P.v.z);
  P.bob += v * dt * 2.2; P.step += v * dt; if (P.step > 1.6) { P.step = 0; play('step'); }
}

// ================= input =================
const K = {};
let locked = false, started = false;
const STICK = { x: 0, y: 0 };
function flying() { return P.mode === 'seat' && !S.clamped && !S.beam; }
if (!TEST) {
  addEventListener('keydown', e => {
    if (!started) return;
    if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'Tab'].includes(e.code)) e.preventDefault();
    if (!K[e.code]) onKey(e.code);
    K[e.code] = true;
  });
  addEventListener('keyup', e => { K[e.code] = false; });
  addEventListener('blur', () => { for (const k in K) K[k] = false; });
  // pointer lock first; if the frame refuses it, drag to look and a short click acts
  let lockFailed = false, down = null;
  const askLock = () => lockMouse(() => { lockFailed = true; });
  document.addEventListener('pointerlockerror', () => { if (!lockFailed) say('Браузер не дал захватить мышь: обзор перетаскиванием, короткий клик действует'); lockFailed = true; });
  canvas.addEventListener('mousedown', e => {
    if (!started) return;
    audioStart();
    if (!locked && !lockFailed) { askLock(); return; }
    if (locked && e.button === 0 && wristClick()) return;   // the band is up: the click is on its panel (06n)
    if (e.button === 2) { e.preventDefault(); if (FOOT.wristOn) return; if (seatFocus()) return; CK.rmb = true; return; }   // in F the right button focuses (06d)
    if (locked) { if (e.button === 0) { if (flying() && !freeLook()) FIRE.down = true; else click(); } return; }   // in flight the left button fires (06j)
    down = { x: e.clientX, y: e.clientY, b: e.button };
  });
  addEventListener('mouseup', e => { if (e.button === 2) CK.rmb = false; if (e.button === 0) FIRE.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { if (started && (wristWheel(e.deltaY) || seatWheel(e.deltaY))) e.preventDefault(); }, { passive: false });   // the band's tabs (06n)   // F: zoom by steps (06d)
  addEventListener('mouseup', e => {
    if (!down) return; const d = down; down = null;
    if (d.b === 0 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) click();
  });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; const lh = $('lockHint'); lh.textContent = 'Клик: вернуть обзор мышью'; lh.hidden = !(started && !locked && !S.ended); if (!locked && FOOT.wristOn) wristToggle(false); });   // Esc lowers the band (the browser takes Esc for the lock)
  document.addEventListener('mousemove', e => {
    if (!locked && !(lockFailed && (e.buttons & 3))) return;
    const mx = e.movementX || 0, my = e.movementY || 0;
    if (wristMouse(mx, my)) return;   // the band is up: the mouse moves its cursor, the view stays (06n)
    if (flying() && !freeLook()) { STICK.x = clamp(STICK.x + mx * .0028, -1, 1); STICK.y = clamp(STICK.y + my * .0028, -1, 1); return; }
    if (P.mode === 'seat') { seatMouse(mx, my); return; }   // the head or the F cursor (06d)
    if (P.mode === 'cart') { RCAM.yaw = clamp(RCAM.yaw - mx * .003, -1.3, 1.3); RCAM.pitch = clamp(RCAM.pitch - my * .004, -1.2, 1.5); return; }
    P.yaw -= mx * .0022; P.pitch = clamp(P.pitch - my * .0022, -1.45, 1.45);
  });
}

// ================= picking: a ray from the eye, screens answer with the button under the crosshair =================
const PICKS = [];
function collectPicks() { PICKS.length = 0; scene.traverse(o => { if (o.userData && o.userData.pick) PICKS.push(o); }); }
const ray = new T.Raycaster();
let FOCUS = null;
const BTN_NAME = { take: 'Взять заказ', load: 'Погрузить', clean: 'Принять без замечаний', clause: 'Принять с оговоркой', pay: 'Получить расчёт', back: 'Взять обратный груз' };
function pickUnder() {
  if (FOOT.wristOn || P.mode === 'cart' || (flying() && !freeLook())) return null;   // nothing in the world while the band is up (06n)   // in flight, only in F or while looking around (06d)
  if (TB.on && P.mode === 'walk') return TB.focus;
  // in F (06d) the ray goes from the cursor and reaches only as far as an arm (rule К-3); elsewhere from the centre
  if (fMode()) { ray.setFromCamera({ x: CKV.cx, y: CKV.cy }, camera); ray.far = 1.3; } else { ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = 3.6; }
  const hits = ray.intersectObjects(PICKS, false).filter(h => shown(h.object));
  if (!hits.length) return null;
  const h = hits[0], id = h.object.userData.pick;
  if (h.object.userData.tex && h.uv) {
    const t = h.object.userData.tex, px = h.uv.x * t.userData.w, py = (1 - h.uv.y) * t.userData.h;
    for (const r of BTN.get(t) || []) if (r.on && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return { id: 'btn:' + r.id, name: BTN_NAME[r.id] || r.id, obj: h.object };
  }
  return { id, name: pickName(id), obj: h.object };
}
function pickName(id) {
  if (LIFE_NAME[id]) return LIFE_NAME[id]();
  if (id.startsWith('seal:')) return 'Осмотреть пломбу ' + id.slice(5);
  return ({ kiosk: 'Терминал заказов', console: 'Пульт дока 2', portTerm: 'Терминал приёмки', seat: 'Сесть в кресло пилота', cart: 'Взяться за тележку',
    liftBtn: S.lift.busy ? 'Лифт в работе' : 'Кнопка лифта' })[id] || id;
}

// ================= the haul: what each click and key does =================
const CART = S.cart;
const ROOF = { target: 0 };
const RAMP = { target: 1 };
const ARM = { q: [], step: null, done: 0, busy: false, after: null, carry: null };
const THRUST = 560;                  // kN; acceleration is thrust over mass, so the full hold is felt
const LATER = [];
const later = (d, f) => LATER.push({ at: now + d, f });
let SNAP = null, SHAKE = 0, FLASH = 0;
S.corDone = { out: false, back: false }; S.intDone = { out: false, back: false };
S.lastHard = -9; S.noClampUntil = 0; S.receiptTaken = false;
SH.roofA = 0; SH.ramp = 1;
for (const p of PAL) p.slot = -1;

// the outbound pallets that still have to reach the plant: a pallet dropped to pirates, or taken by them, no longer counts
function palNeed() { return PAL.filter(p => !['dropped', 'pirates', 'taken'].includes(p.where)).length; }
function shipMass() { let m = 38; for (const p of PAL) if (p.where === 'hold') m += p.cs.length * 6.1; for (const b of BACK) if (b.where === 'hold') m += 5; return m; }
function holdFree(i) { return !PAL.concat(BACK).some(p => (p.where === 'hold') && p.slot === i); }
function fwd() { return V(0, 0, -1).applyQuaternion(SHIP.quaternion); }

// ---------- the dock arm at the hub ----------
function grip(p) { ARM.carry = p; GANTRY.grip = true; putAt(p, HUB, V(GANTRY.x, GANTRY.h - 2.45, GANTRY.z)); p.where = 'arm'; play('mag'); }
function release(p, parent, pos, where, slot) { ARM.carry = null; GANTRY.grip = false; putAt(p, parent, pos); p.where = where; p.slot = slot; play('clunk'); }
function armJob(jobs, done) {
  const st = [{ k: 'call', f: () => { ROOF.target = 1; } }, { k: 'wait', d: 2.4 }];
  if (V2ON) st[0] = { k: 'call', f: () => { RAMP.target = 1; } };   // v2 has no roof hatch: the ramp
  for (const j of jobs) {
    // v2: to the ship the crane sets the pallet at the ramp's foot and the ramp draws it in; from the ship the ramp brings it out
    const v2in = V2ON && j.where === 'hold', v2out = V2ON && j.parent === HUB && j.from.y > 1;
    const foot = j2 => SHIP.localToWorld(V(j2.x, .0, V2.anchor.rampFoot.z));
    if (v2out) { const L = j.from.clone(), ll = SHIP.worldToLocal(L.clone()); st.push({ k: 'slide', p: j.p, dur: 3.2, pts: [ll.clone(), V(ll.x, 3.35, 34), V(ll.x, .02, V2.anchor.rampFoot.z)] }); j.from = foot(ll); }
    const w = v2in ? foot(j.pos) : j.w;
    st.push(
    { k: 'move', h: 13.5 }, { k: 'move', x: j.from.x, z: j.from.z }, { k: 'move', h: j.from.y + 2.45 }, { k: 'call', f: () => grip(j.p) }, { k: 'wait', d: .5 },
    { k: 'move', h: 13.5 }, { k: 'move', x: w.x, z: w.z }, { k: 'move', h: w.y + 2.45 },
    v2in ? { k: 'call', f: () => { release(j.p, HUB, HUB.worldToLocal(w.clone()), 'ramp', -1); } } : { k: 'call', f: () => { release(j.p, j.parent, j.pos, j.where, j.slot); ARM.done++; redrawAll(); } }, { k: 'wait', d: .4 });
    if (v2in) st.push({ k: 'slide', p: j.p, dur: 3.2, pts: [V(j.pos.x, .02, V2.anchor.rampFoot.z), V(j.pos.x, 3.35, 34), j.pos.clone()], end: () => { j.p.where = 'hold'; j.p.slot = j.slot; play('clunk'); ARM.done++; redrawAll(); } });
  }
  st.push({ k: 'move', h: 13 }, { k: 'move', x: 0, z: GPARK }, { k: 'call', f: () => { ROOF.target = 0; if (V2ON) RAMP.target = 0; } }, { k: 'wait', d: 2.2 });
  ARM.q = st; ARM.step = null; ARM.done = 0; ARM.busy = true; ARM.after = done;
}
function armTick(dt) {
  if (!ARM.busy) return 0;
  if (!ARM.step) {
    ARM.step = ARM.q.shift();
    if (!ARM.step) { ARM.busy = false; const f = ARM.after; ARM.after = null; if (f) f(); return 0; }
    ARM.step.t = 0;
    if (ARM.step.k === 'call') { ARM.step.f(); ARM.step = null; return 0; }
  }
  const st = ARM.step; st.t += dt; let moving = 0;
  if (st.k === 'move') {
    let done = true;
    for (const a of ['x', 'z', 'h']) if (st[a] !== undefined) {
      const d = st[a] - GANTRY[a], vmax = a === 'h' ? 8 : 11, m = vmax * dt * Math.min(1, Math.abs(d) / 1.2 + .15);
      if (Math.abs(d) > .005) { GANTRY[a] += Math.sign(d) * Math.min(m, Math.abs(d)); done = false; moving = 1; } else GANTRY[a] = st[a];
    }
    if (done) ARM.step = null;
  } else if (st.k === 'wait' && st.t >= st.d) ARM.step = null;
  else if (st.k === 'slide') {   // v2: the ramp's mag strip draws a pallet up into its slot (or out of it), ship-local points
    const u = clamp(st.t / st.dur, 0, 1), n = st.pts.length - 1, f = u * n, i = Math.min(n - 1, Math.floor(f));
    if (st.p.g.parent !== SHIP) putAt(st.p, SHIP, st.pts[0]);
    st.p.g.position.copy(st.pts[i]).lerp(st.pts[i + 1], f - i); moving = 1;
    if (u >= 1) { if (st.end) st.end(); ARM.step = null; }
  }
  if (ARM.carry) ARM.carry.g.position.set(GANTRY.x, GANTRY.h - 2.45, GANTRY.z);
  return moving;
}

// ---------- clicks ----------
function click() {
  if (wristClick()) return;   // the band is up: the click is on its panel (06n)
  if (P.mode === 'cart') return cartClick();
  if (P.mode === 'walk' && TB.on) return tbClick();
  if (P.mode === 'seat') { if (FOCUS) return act(FOCUS.id); if (S.clamped && !flying()) say('F: встать'); return; }
  if (!FOCUS && LIFE.sip()) return;
  act(FOCUS && FOCUS.id);
}
function act(id) {
  if (!id) return;
  if (id === 'tb') return tbClick();
  if (TB.on && (id === 'seat' || id === 'cart') && !tbOff()) return say('Сначала поставь платформу');
  if (id.startsWith('btn:')) return button(id.slice(4));
  if (id.startsWith('seal:')) return seal(id.slice(5));
  if (LIFE[id]) return LIFE[id]();
  if (id === 'seat') return sit();
  if (id === 'cart') return grabCart();
  if (id === 'liftBtn') return liftButton();
  if (id === 'kiosk') return S.manifest ? say('Заказ 4471 уже взят') : button('take');
  if (id === 'console') return say(S.manifest === 2 ? 'На экране кнопка погрузки' : 'Сначала заказ и накладная');
  if (id === 'portTerm') return S.unloaded < palNeed() ? say('Терминал ждёт груз на лифте') : !S.receipt ? button('pay') : say(S.backTaken ? 'Обратный груз оформлен' : 'На экране: взять обратный груз');
}
function button(b) {
  play('click');
  if (b === 'take' && !S.manifest) {
    S.manifest = 2; wristRedraw(); play('chime');   // the contract and its e-manifest go straight to the wristband (06n), as in mobiGlas
    say('Заказ 4471 принят. Накладная на браслете: Tab, вкладка «Груз»');
  } else if (b === 'load' && S.manifest === 2 && S.loading === 0) {
    S.loading = 1;
    radio('dock', 'Док 2: К-12, открываю тебе верхний люк, манипулятор пошёл.');
    armJob(PAL.map((p, i) => ({ p, from: STACK[p.rack].clone(), w: SHIP.position.clone().add(HOLD[i]), parent: SHIP, pos: HOLD[i], where: 'hold', slot: i })), () => {
      S.loading = 2; redrawAll();
      radio('dock', 'Док 2: две платформы в трюме, люк закрыт. Подпиши приёмку на пульте.');
    });
  } else if ((b === 'clean' || b === 'clause') && S.loading === 2) {
    S.accept = b; S.loading = 3; S.tAccept = now; wristRedraw(); play('chime');
    const br = CONT.find(c => c.broken);
    radio('dock', b === 'clause' ? `Док 2: принято с оговоркой по пломбе ${br.id}. Груз твой, К-12.` : 'Док 2: принято без замечаний. Груз твой, К-12.');
    say('Приёмка подписана цифровой подписью К-12. Накладная на браслете');
  } else if (b === 'pay' && S.unloaded >= palNeed() && !S.receipt) pay();
  else if (b === 'back' && S.receipt && !S.backTaken) {
    S.backTaken = true;
    radio('port', 'Ковш: картриджи на складе. Вызови лифт кнопкой на стойке, поднимем по одной платформе.');
  }
  redrawAll();
}
function seal(id) {
  const c = CONT.find(x => x.id === id); S.sealSeen[id] = true; play('click');
  const late = S.loading === 3 ? ' Приёмка уже подписана.' : '';
  say(c.broken ? `Э-пломба ${c.seal}: в журнале вскрытие без кода, замок открывали в пути со склада. В накладной она целая.${late}` : `Э-пломба ${c.seal}: замок закрыт, журнал чистый, номер сходится с накладной.`);
  redrawAll();
}
function sit() {
  if (P.mode !== 'walk') return;
  SEATMOVE.from = camera.position.clone(); SEATMOVE.q = camera.quaternion.clone(); SEATMOVE.t = 0;
  P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = S.power ? SEAT_REST : SEAT_DARK; play('seat');   // dark board: the eyes go to the switch strip
  if (!S.clamped) return;
  if (!S.power) say('Борт спит. Под экранами, справа на пульте: подними красный колпачок и щёлкни «Питание»');
  else say(S.where === 'hub' && S.loading < 3 ? 'Груз не принят: выход закроют. F: встать' : 'R или жёлтая кнопка «Диспетчер» на пульте: запрос');
}
function stand() {
  if (!S.clamped || S.beam || SNAP) { say('Встать можно на стоянке, когда сработали захваты'); play('deny'); return; }
  P.mode = 'walk'; P.pos.copy(SHIP.localToWorld(V(0, 1.25, -12.5).add(CK_OFF))); P.yaw = Math.PI; P.pitch = -.05; P.v.set(0, 0, 0); play('seat');   // behind the seat on the bridge (CKROOT)
}

// ---------- keys ----------
function onKey(c) {
  if (S.ended) return;
  if (mfdKey(c)) return;   // Left Alt + arrows, Q, E: the screens (06d, rule К-6)
  if (c === 'KeyZ' && P.mode === 'seat') { CKV.z = !CKV.z; play('click'); return; }   // free look on and off (rule К-1)
  if (c === 'Tab') return wristToggle();   // the wristband in every mode (06n)
  if (c === 'Escape' && FOOT.wristOn) return wristToggle(false);
  if (c === 'KeyH') { hud.keysT = now; $('keys').classList.remove('fade'); return; }   // the key hints on request (ПВ-033 Б-6): they fade again in 6 s
  if (c === 'KeyV') { PIP.off = !PIP.off; play('click'); return say(PIP.off ? 'Угловая камера скрыта. V: вернуть' : 'Угловая камера: показывать, когда нужна'); }
  if (c === 'KeyF') { if (P.mode === 'seat' && flying()) return;   // in flight F is held for the interaction cursor (06d)
    if (P.mode === 'seat') return stand(); if (P.mode === 'cart') { P.mode = 'walk'; play('click'); say('Пульт на ручке тележки'); return; } }
  if (c === 'KeyG' && P.mode === 'walk') return tbToggle();
  if (c === 'KeyE' && P.mode === 'walk') return act(FOCUS && FOCUS.id);
  if (P.mode !== 'seat') return;
  if (cmbKey(c)) return;   // 1/2/3 power, T target, B cargo drop (06j)
  if (c === 'KeyR') return radioCall();
  if (c === 'KeyJ') return corStart();
  if (c === 'KeyL') return beamStart(false);
}
function radioCall() {
  if (!S.power) { play('deny'); return say('Борт обесточен. Под экранами справа: колпачок, тумблер «Питание»'); }
  play('radio');
  const hubD = SHIP.position.distanceTo(V(0, 9, -40)), portD = SHIP.position.distanceTo(PORT_AT);
  if (S.cor) return say('В коридоре связи нет');
  if (S.clamped) {
    if (S.where === 'hub') {
      if (S.trip !== 'out') return radio('hub', 'К-12, рейс закрыт. Отдыхай.');
      if (S.loading < 3) return radio('hub', 'К-12, груз не принят. Выход закрыт до подписи на пульте дока.');
      return depart('hub');
    }
    if (!S.receipt) return radio('port', 'К-12, сначала сдай груз: тележка, лифт, расчёт в терминале.');
    if (CART.s > CART.path.seg[2].s0 - .5) return radio('port', 'К-12, тележка у тебя в трюме. Выведи её, потом выход.');
    return depart('port');
  }
  if (S.trip === 'out' && portD < 3200) {
    if (S.landClear) return radio('port', 'К-12, площадка 3 твоя. Створ досмотра на оси подхода.');
    S.landClear = true; PADL.ff.material.uniforms.c.value.set(0x7fd8a0);
    return radio('port', 'К-12, Ковш. Площадка 3 в ангаре, через створ досмотра. Захваты сработают сами.');
  }
  if (S.trip === 'back' && hubD < 3200) {
    if (S.dockReq) return radio('hub', 'К-12, док 2 ждёт. Луч возьмёт тебя с 250 метров.');
    S.dockReq = true;
    return radio('hub', 'К-12, СТ-400. Док 2 свободен, луч возьмёт тебя с 250 метров.');
  }
  say('Диспетчер не отвечает: до станции далеко');
}
function depart(where) {
  S.clear = true; RAMP.target = 0;
  if (where === 'hub') radio('hub', 'К-12, выход разрешён. Коридор на Ковш: синий маяк Д-2, 700 м по оси дока.');
  else {
    const left = S.backTaken && S.backLoaded < 2;
    radio('port', left ? 'К-12, выход разрешён. Картриджи, что не догрузил, полетят следующим бортом.' : 'К-12, выход разрешён. Маяк на СТ-400 жёлтый, 760 метров по оси.');
  }
  later(2.2, () => {
    S.clamped = false; S.noClampUntil = now + 8; play('clamp', SHIP.localToWorld(V(0, -.2, 0))); SH.vel.set(0, 1.4, 0);
    if (where === 'port') { S.trip = 'back'; S.landed = false; }
    say('Захваты отпущены. W/S тяга, мышь: ручка, A/D, Space/C, Q/E');
  });
}

// ---------- flight ----------
function flyTick(dt) {
  const m = shipMass(), acc = THRUST / m * cmbThrustK();   // a damaged engine pushes less (06j)
  const inF = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), inS = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), inU = (K.Space ? 1 : 0) - ((K.KeyC || K.ControlLeft) ? 1 : 0), inR = (K.KeyQ ? 1 : 0) - (K.KeyE ? 1 : 0);
  const q = SHIP.quaternion, qi = q.clone().invert();
  const lv = SH.vel.clone().applyQuaternion(qi);
  const near = S.where !== 'space';
  const inp = [inS, inU, -inF], mul = [.55, .6, 1], lim = [45, 45, near ? 60 : 240];
  ['x', 'y', 'z'].forEach((k, i) => {
    let a = acc * mul[i]; if (k === 'z' && inp[i] > 0) a *= .6;   // backward thrust is weaker
    if (inp[i]) lv[k] = clamp(lv[k] + inp[i] * a * dt, -lim[i], lim[i]);
    else { const d = Math.min(Math.abs(lv[k]), a * dt); lv[k] -= Math.sign(lv[k]) * d; }  // coupled: the ship kills drift itself
  });
  SH.thr = lerp(SH.thr, Math.max(0, inF) + Math.abs(inS) * .3 + Math.abs(inU) * .3, 1 - Math.exp(-dt * 6));
  SH.vel.copy(lv.applyQuaternion(q));
  // the stick drifts back to centre; heavier ship turns slower
  STICK.x *= Math.exp(-dt * .7); STICK.y *= Math.exp(-dt * .7);
  const dz = v => Math.abs(v) < .04 ? 0 : v;
  const rk = Math.pow(50 / m, .35);
  const want = V(-dz(STICK.y) * .8 * rk, -dz(STICK.x) * .8 * rk, inR * 1.1 * rk);
  SH.ang.lerp(want, 1 - Math.exp(-dt * 4));
  q.multiply(new T.Quaternion().setFromEuler(new T.Euler(SH.ang.x * dt, SH.ang.y * dt, SH.ang.z * dt, 'YXZ'))).normalize();
  moveShip(dt);
}
function floorUnder(p) {
  if (Math.abs(p.x) < BAY.cx + .5 && p.z > BAY.z0 - 2 && p.z < BAY.cz + .7 && p.y < 12 && Math.hypot(p.x, p.y - 9) < 60) return 0;
  const l = p.clone().sub(PORT_AT);
  if (Math.abs(l.x) < PG.cx && l.z > PG.cz0 + .5 && l.z < 40 && l.y < 13) return PORT_AT.y;
  return -1e9;
}
function solid(p) {
  if (p.z > BAY.z0 - 6 && p.z < 225 && Math.hypot(p.x, p.y - 9) < 55) {
    const inBay = Math.abs(p.x) < BAY.cx && p.y > -.02 && p.y < BAY.cy && p.z < BAY.cz;
    if (!inBay) return 'hub';
  }
  const l = p.clone().sub(PORT_AT);
  const inHangar = Math.abs(l.x) < PG.cx && l.y > -.02 && l.y < PG.cy && l.z > PG.cz0 && l.z < 17;
  const inMouth = Math.abs(l.x) < PG.mcx && l.y > -.02 && l.y < PG.mcy && l.z >= 17 && l.z < 80;
  if (inHangar || inMouth) {
    if (!S.landClear && l.z < 30 && l.z > 17) return 'field';
    return null;
  }
  if (l.x * l.x + (l.y / .78) ** 2 + (l.z + 150) ** 2 < 205 * 205) return 'port';
  if (Math.abs(l.x) < 28 && l.y > -4 && l.y < 26 && Math.abs(l.z) < 36) return 'port';
  return null;
}
function moveShip(dt) {
  const prev = SHIP.position.clone();
  SHIP.position.addScaledVector(SH.vel, dt);
  const fl = floorUnder(SHIP.position);
  if (SHIP.position.y < fl) {
    const v = -SH.vel.y; SHIP.position.y = fl; SH.vel.y = 0; SH.vel.x *= Math.exp(-dt * 4); SH.vel.z *= Math.exp(-dt * 4);
    if (v > 6) hard('посадка', v); else if (v > 1.5) play('thud');
  }
  const s = solid(SHIP.position);
  if (s) {
    const v = SH.vel.length();
    SHIP.position.copy(prev);
    if (s === 'field') { SH.vel.set(0, 0, 6); if (!S.fieldWarn || now - S.fieldWarn > 5) { S.fieldWarn = now; radio('port', 'К-12, поле закрыто: площадка не назначена. R: запрос посадки.'); play('deny'); } return; }
    SH.vel.multiplyScalar(-.25);
    if (v > 6) hard('удар о ' + (s === 'hub' ? 'станцию' : 'скалу'), v); else if (v > 1) play('thud');
  }
}
function hard(what, v) {
  if (now - S.lastHard < 2) return; S.lastHard = now;
  play('thud'); SHAKE = Math.max(SHAKE, .9);
  const inHold = PAL.filter(p => p.where === 'hold').flatMap(p => p.cs);
  if (!inHold.length) { say(`Удар ${v.toFixed(1)} м/с: трюм пуст, обошлось`); return; }
  const c = inHold[Math.floor(Math.random() * inHold.length)]; c.cond = Math.max(0, c.cond - .2);
  S.hard.push(`${c.id}, ${what} ${v.toFixed(0)} м/с`);
  say(`Удар ${v.toFixed(1)} м/с: контейнер ${c.id} помят, при расчёте вычтут`);
}

// ---------- docking: clamps catch a slow ship over the spot; a beam on request ----------
function landingSpot() {
  if (S.trip === 'out' && S.landClear && !S.landed) return { at: PORT_AT.clone().add(DOCKOFF), ref: PORT_AT.clone(), name: 'port', mid: PORT_AT.clone().add(V(0, 5, 70)).add(DOCKOFF), em: PORT_AT.clone().add(V(0, 18.5, 28)).add(DOCKOFF) };
  if (S.trip === 'back' && S.dockReq && !S.docked) return { at: HUBDOCK.clone(), ref: V(0, 0, -6), name: 'hub', mid: HUBDOCK.clone().add(V(0, 4, -69)), em: HUBDOCK.clone().add(V(0, 17, -30)) };
  return null;
}
function dockTick() {
  if (S.clamped || S.beam || SNAP || now < S.noClampUntil) return;
  padHint();
  const sp = landingSpot(); if (!sp) return;
  const d = SHIP.position.clone().sub(sp.at);
  // the port's pad is the whole ring of red lamps (9.4 m): anywhere inside it the clamps catch the ship and pull it to the centre
  const r = sp.name === 'port' ? 8.6 : 5, h = Math.hypot(d.x, d.z);
  if (h < r && d.y < 1.6 && SH.vel.length() < 2.6) clampDown(sp);
  else if (sp.name === 'hub' && SHIP.position.distanceTo(sp.ref) < 245 && SH.vel.length() < 60) beamStart(true);
}
function beamStart(auto) {
  if (S.clamped || S.beam || S.cor) return;
  const sp = landingSpot();
  if (!sp) return say(S.trip === 'out' && !S.landClear ? 'Луч дают после разрешения на посадку: R' : 'Луча здесь нет');
  const d = SHIP.position.distanceTo(sp.ref);   // the beam's range counts from the dock's mouth side, the same for either ship
  if (d > 260) { if (!auto) say('Луч берёт с 250 м, сейчас ' + Math.round(d) + ' м'); return; }
  S.beam = { t: 0, dur: clamp(6 + d / 40, 6, 13), p0: SHIP.position.clone(), q0: SHIP.quaternion.clone(), sp };
  SH.vel.set(0, 0, 0); play('mag');
  radio(sp.name === 'hub' ? 'dock' : 'port', auto ? 'Док 2: луч взял К-12, руки с ручки.' : 'Ковш: луч взял К-12, ставим на площадку 3.');
}
function beamTick(dt) {
  const B = S.beam; B.t += dt; const u = clamp(B.t / B.dur, 0, 1), e = ease(u);
  const a = B.p0.clone().lerp(B.sp.mid, e), b = B.sp.mid.clone().lerp(B.sp.at, e);
  SHIP.position.copy(a.lerp(b, e));
  SHIP.quaternion.copy(B.q0).slerp(new T.Quaternion(), smooth(clamp(u / .6, 0, 1)));
  if (u >= 1) { const sp = B.sp; S.beam = null; clampDown(sp); }
}
// sitting on the port hangar's floor and nothing happens: say why, every few seconds while the ship rests there
function padHint() {
  if (S.trip !== 'out' || S.landed) return;
  const l = SHIP.position.clone().sub(PORT_AT);
  if (!(Math.abs(l.x) < PG.cx && l.z > PG.cz0 && l.z < 17 && l.y < 1.6)) return;
  const v = SH.vel.length(), h = Math.hypot(l.x - DOCKOFF.x, l.z - DOCKOFF.z);   // to the pad's centre
  if (S.padHintAt && now - S.padHintAt < 4) return;
  let msg = '';
  if (!S.landClear) msg = 'Захваты не работают без разрешения: R, запрос посадки';
  else if (h >= 8.6) msg = 'Площадка 3 в круге красных огней: до центра ' + h.toFixed(0) + ' м';
  else if (v >= 2.6) msg = 'Захваты ждут: скорость ' + v.toFixed(1) + ' м/с, нужно меньше 2,5';
  if (!msg) return;
  S.padHintAt = now; S.padHint = msg; say(msg);
}
function clampDown(sp) {
  S.clamped = true; SH.vel.set(0, 0, 0); SH.ang.set(0, 0, 0); STICK.x = STICK.y = 0;
  SNAP = { t: 0, p0: SHIP.position.clone(), q0: SHIP.quaternion.clone(), sp };
  play('clamp', SHIP.localToWorld(V(0, -.2, 0)));
}
function snapTick(dt) {
  SNAP.t += dt; const u = smooth(clamp(SNAP.t / 1.4, 0, 1));
  SHIP.position.copy(SNAP.p0).lerp(SNAP.sp.at, u); SHIP.quaternion.copy(SNAP.q0).slerp(new T.Quaternion(), u);
  if (u >= 1) { const sp = SNAP.sp; SNAP = null; landed(sp.name); }
}
function landed(name) {
  if (name === 'port') {
    S.landed = true; S.corDone.out = true; RAMP.target = 1;
    for (const l of PADL.list) l.material.color.set(0x7fd8a0).multiplyScalar(3);
    radio('port', 'К-12, захваты на площадке 3. Тележка у лифта, лифт уходит на склад водоочистки.');
    later(2, () => say('F: встать. Рампа опускается'));
  } else {
    S.docked = true;
    const jobs = BACK.filter(b => b.where === 'hold').map((b, i) => ({ p: b, from: SHIP.position.clone().add(HOLD[b.slot]), w: HUB_DROP[i].clone(), parent: HUB, pos: HUB_DROP[i], where: 'hub', slot: -1 }));
    if (jobs.length) { radio('dock', 'Док 2: К-12 на захватах. Снимаем картриджи.'); armJob(jobs, finish); }
    else { radio('dock', 'Док 2: К-12 на захватах.'); later(2, finish); }
  }
}
function finish() {
  S.hubPrice = { filt: S.portPrice.filt, src: 'борт К-12, только что' }; redrawAll();
  radio('hub', `СТ-400: цены Ковша на доске обновлены по твоему борту. Фильтры там теперь ${S.portPrice.filt}.`);
  later(4.5, () => { S.ended = true; endCard(); });
}

// ---------- the corridor ----------
function corLeg() { return S.trip === 'out' ? { b: BEACON_HUB, to: DROP_PORT, name: 'Ковш' } : { b: BEACON_PORT, to: DROP_HUB, name: 'СТ-400' }; }
function corCheck() {
  if (S.clamped || S.cor || S.beam) return { ok: false, why: '' };
  if (S.corDone[S.trip]) return { ok: false, why: 'коридор пройден' };
  const L = corLeg(), d = SHIP.position.distanceTo(L.b);
  if (d > 600) return { ok: false, why: 'до маяка ' + (d > 2000 ? (d / 1000).toFixed(1) + ' км' : Math.round(d) + ' м') };
  const dir = L.to.clone().sub(L.b).normalize(), ang = fwd().angleTo(dir) * 180 / Math.PI;
  if (ang > 5) return { ok: false, why: 'ось коридора: ' + ang.toFixed(0) + '°, нужно до 5°' };
  if (SH.vel.length() > 120) return { ok: false, why: 'скорость выше 120' };
  return { ok: true, why: '' };
}
function corridorState() {
  if (S.cor) return { text: S.cor.ph === 'spool' ? 'коридор: разгон' : S.cor.ph === 'held' ? 'выброшен из коридора' : 'коридор на ' + corLeg().name, col: '#6DB3C0' };
  const c = corCheck(); return { text: c.ok ? 'J: прыжок в коридор' : (c.why || '—'), col: c.ok ? '#7fd8a0' : '#f0b22e' };
}
function interdictPlan() { return S.risk === 'always' ? true : S.risk === 'never' ? false : S.trip === 'out' ? true : Math.random() < 1 / 3; }
function corStart() {
  const c = corCheck(); if (!c.ok) { say('Коридор: ' + (c.why || 'недоступен')); play('deny'); return; }
  const L = corLeg(), dir = L.to.clone().sub(SHIP.position).normalize();
  S.cor = { ph: 'spool', t: 0, a: SHIP.position.clone(), b: L.to.clone(), dir, u: 0, dur: 24, plan: !S.intDone[S.trip] && interdictPlan(), q0: SHIP.quaternion.clone() };
  play('jump'); say('Двигатель коридора: разгон');
}
function corTick(dt) {
  const C = S.cor; C.t += dt;
  if (C.ph === 'spool') {
    const m = new T.Matrix4().lookAt(V(), C.dir, V(0, 1, 0)), qt = new T.Quaternion().setFromRotationMatrix(m);
    const sp0 = C.spool0 || 3.5;
    SHIP.quaternion.copy(C.q0).slerp(qt, smooth(clamp(C.t / (sp0 * .8), 0, 1)));
    SH.vel.copy(C.dir).multiplyScalar(lerp(SH.vel.length(), 30, dt));
    SHIP.position.addScaledVector(SH.vel, dt);
    if (C.t >= sp0) { C.ph = 'travel'; C.t = 0; C.a.copy(SHIP.position); C.u = 0; }
  } else if (C.ph === 'travel') {
    const u0 = C.u; C.u = clamp(C.u + dt / C.dur, 0, 1);
    const p = C.a.clone().lerp(C.b, ease(C.u));
    SH.vel.copy(p).sub(SHIP.position).divideScalar(Math.max(dt, 1e-3)); SHIP.position.copy(p);
    const uI = S.trip === 'out' ? .62 : .38;   // closer to the belt both ways: past the escort's patrol border (06j, DECISIONS.md)
    if (C.plan && u0 < uI && C.u >= uI) startInterdict();
    else if (C.u >= 1) arrive();
  }
}
function arrive() {
  const C = S.cor; S.cor = null; S.corDone[S.trip] = true;
  SH.vel.copy(C.dir).multiplyScalar(35); play('drop'); SHAKE = .5;
  if (S.trip === 'out') later(1.2, () => say('Ковш впереди. R: запросить посадку'));
  else later(1.2, () => say('СТ-400 впереди. R: запросить док'));
}

// ---------- interdiction: pirates pull the ship out of the corridor; the encounter itself lives in 06j-combat ----------
// the green ring is the way out: hold the nose on it and the corridor drive charges (run). S.interdict keeps the ring,
// the charge and the cone; the pirates, the guns, the damage and the outcomes are 06j's.
const ESC = new T.Group(); ESC.visible = false; scene.add(ESC);
{
  const r = new T.Mesh(new T.TorusGeometry(60, 2.2, 8, 64), glow(0x7fd8a0, 2.5)); ESC.add(r);
  ESC.core = lamp(ESC, 0, 0, 0, 0x7fd8a0, 140, 1.2);
}
const LOST = ['dropped', 'pirates', 'taken'];   // a pallet left to pirates (06j)
function contGone(c) { return PAL.some(p => LOST.includes(p.where) && p.cs.includes(c)); }
function startInterdict() {
  const C = S.cor; C.ph = 'held';
  const dir = C.dir, right = dir.clone().cross(V(0, 1, 0)).normalize();
  // the ring sits ahead and a little to the side: the way on toward the belt, not back
  const esc = dir.clone().multiplyScalar(Math.cos(.3)).addScaledVector(right, Math.sin(.3)).add(V(0, .1, 0)).normalize();
  S.interdict = { t: 0, charge: 0, esc, escAt: SHIP.position.clone().addScaledVector(esc, 1500), tele: null, right, dir, inCone: false, ang: 0 };
  SH.vel.copy(dir).multiplyScalar(70);
  PIRATE.visible = false;
  ESC.visible = true; ESC.position.copy(S.interdict.escAt); ESC.lookAt(SHIP.position);
  play('drop'); SHAKE = 1;
  cmbStart();
}
function interdictTick(dt) {
  const I = S.interdict; I.t += dt;
  if (CMB.tgt) PIRATE.position.copy(CMB.tgt.pos);          // the corner camera and the old hooks follow the current target
  const ang = fwd().angleTo(I.escAt.clone().sub(SHIP.position).normalize()) * 180 / Math.PI;
  I.ang = ang; I.inCone = ang < 7;
  cmbCharge(I, dt);
}

// ---------- the port scan on approach: seals against the manifest ----------
function scanTick() {
  if (S.trip !== 'out' || S.scan === 2 || S.cor) return;
  const l = SHIP.position.clone().sub(PORT_AT);
  if (S.scan === 0 && (l.distanceTo(V(0, 9, 320)) < 70 || l.length() < 380)) { S.scan = 1; S.scanT = now; play('scan'); radio('scan', 'Досмотр Ковша: сверяем пломбы К-12 с накладной, держи курс.'); }
  if (S.scan === 1 && now - S.scanT > 2.6) {
    S.scan = 2; const br = CONT.find(c => c.broken && !contGone(c));
    S.scanMsg = !br ? 'Пломбы совпадают с накладной. Проходи.' : S.accept === 'clause' ? `Пломба ${br.id} нарушена, оговорка в накладной есть. К борту претензий нет.` : `Пломба ${br.id} нарушена, а в накладной чисто. Вычет при расчёте.`;
    radio('scan', S.scanMsg);
  }
}

// ---------- the port: cart on a magnetic guide, a lift down to the plant's store ----------
function cartPath(L) {
  // v2: up its ramp to the hold floor at 2.7 (ship-local hinge z 34, slot z 25.8, shifted by DOCKOFF into the port's frame)
  const pts = V2ON ? [V(15, 0, 22), V(L, 0, 22), V(L, 0, 16.75), V(L, 2.7, 34 + DOCKOFF.z), V(L, 2.7, 25.8 + DOCKOFF.z)] : [V(15, 0, 22), V(L, 0, 22), V(L, 0, 16.75), V(L, 1.25, 12), V(L, 1.25, 5.5)], seg = []; let tot = 0;
  for (let i = 0; i < 4; i++) { const len = pts[i].distanceTo(pts[i + 1]); seg.push({ a: pts[i], b: pts[i + 1], len, s0: tot }); tot += len; }
  return { L, seg, tot };
}
function cartAt(s, out = V()) {
  const pa = CART.path; s = clamp(s, 0, pa.tot);
  for (const g of pa.seg) if (s <= g.s0 + g.len + 1e-6) return out.copy(g.a).lerp(g.b, (s - g.s0) / g.len);
  return out.copy(pa.seg[3].b);
}
CART.path = cartPath(1.75); CART.s = 3.4; CART.v = 0; CART.load = null; CART.up = 1;
function wantedLane() {
  if (CART.load && !CART.load.back) return CART.path.L;
  if (CART.load && CART.load.back) { const i = [0, 1].find(holdFree); return i === undefined ? CART.path.L : HOLD[i].x; }
  const p = PAL.find(p => p.where === 'hold'); if (p) return HOLD[p.slot].x;
  const i = [0, 1].find(holdFree); return i === undefined ? CART.path.L : HOLD[i].x;
}
function cartTick(dt) {
  if (CART.s <= 13.4) { const L = wantedLane(); if (L !== CART.path.L) CART.path = cartPath(L); }
  const inp = P.mode === 'cart' ? (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) : 0, vmax = CART.load ? 1.8 : 2.6;
  CART.v = lerp(CART.v, inp * vmax, 1 - Math.exp(-dt * 3));
  let s = CART.s + CART.v * dt;
  const foot = CART.path.seg[2].s0;
  const maxS = (S.landed && S.clamped && SH.ramp > .98) ? CART.path.tot : foot - 4.5;
  const minS = (S.lift.y < -.05 || S.lift.busy) ? 3.3 : 0;
  if (s > maxS) { s = maxS; CART.v = 0; } if (s < minS) { s = minS; CART.v = 0; }
  CART.s = s;
  const p = cartAt(s); CARTG.g.position.copy(p);
  CART.up = Math.min(1, CART.up + dt * 2.5);
  if (CART.load) CART.load.g.position.copy(p).add(V(0, .65 + .06 * smooth(CART.up), 0));
  const at = cartSpot();
  CARTG.mag.material.color.set(CART.load ? 0x7fd8a0 : at ? 0xf0b22e : 0xf08a4b).multiplyScalar(3);
  return Math.abs(CART.v);
}
function cartSpot() { return CART.s >= CART.path.tot - .3 ? 'slot' : CART.s <= .3 ? 'lift' : null; }
function grabCart() { if (P.mode !== 'walk') return; P.mode = 'cart'; RCAM.pos = null; RCAM.yaw = 0; RCAM.pitch = 0; play('click'); say('Пульт тележки в руке, вид с её мачты. W к кораблю, S к лифту, клик: магнитный захват, F: вернуть пульт'); }
function cartClick() {
  const at = cartSpot(), slot = HOLD.findIndex(h => h.x === CART.path.L);
  if (at === 'slot') {
    if (!CART.load) {
      const p = PAL.concat(BACK).find(p => p.where === 'hold' && p.slot === slot);
      if (!p) return say('В этом ряду трюма пусто');
      if (p.back) return say('Это картриджи на СТ-400, они остаются');
      return cartPick(p);
    }
    if (CART.load.back) { if (!holdFree(slot)) return say('Ряд занят'); return cartDropHold(slot); }
    return say('Фильтры везут на лифт: S');
  }
  if (at === 'lift') {
    if (CART.load && !CART.load.back) { if (S.lift.load) return say('На лифте уже груз'); return cartDropLift(); }
    if (!CART.load && S.lift.load && S.lift.load.back && !S.lift.busy) { const p = S.lift.load; S.lift.load = null; return cartPick(p); }
    return say(CART.load ? 'Картриджи едут в трюм: W' : 'На лифте пусто');
  }
  say('Захват работает в трюме и на лифте'); play('deny');
}
function cartPick(p) { CART.load = p; p.where = 'cart'; CART.up = 0; putAt(p, PORT, cartAt(CART.s).add(V(0, .65, 0))); play('mag', wpos(p.g)); redrawAll(); }
function cartDropHold(slot) {
  const p = CART.load; CART.load = null; putAt(p, SHIP, HOLD[slot]); p.where = 'hold'; p.slot = slot; play('clunk');
  if (p.back) { S.backLoaded++; say(S.backLoaded >= 2 ? 'Обе платформы в трюме. В кабину: R, выход' : 'Первая платформа в трюме. Следующая: кнопка лифта'); }
  redrawAll();
}
function cartDropLift() {
  const p = CART.load; CART.load = null; p.where = 'lift'; S.lift.load = p; putAt(p, PORT, V(15, S.lift.y + .65, 22)); play('clunk');
  say('Платформа на лифте. Отъедь с лифта (W), F: отпустить, кнопка на стойке'); redrawAll();
}
function liftButton() {
  const L = S.lift; play('click');
  if (L.busy) return say('Лифт в работе');
  if (CART.s < 3.0) { play('deny'); return say('Тележка на лифте: отведи её, потом кнопка'); }
  if (L.load && !L.load.back) { L.busy = true; L.ph = 'down'; L.t = 0; return; }
  if (!L.load && S.backTaken && BACK.some(b => b.where === 'port')) { L.busy = true; L.ph = 'fetch'; L.t = 0; return; }
  play('deny'); say(L.load ? 'Картриджи на лифте: забери тележкой' : S.unloaded < palNeed() ? 'Лифт пуст: привези платформу тележкой' : 'Лифт пуст');
}
function liftTick(dt) {
  const L = S.lift; if (!L.busy) { LIFT.g.position.y = L.y; return 0; }
  L.t += dt;
  const go = (from, to, dur) => { L.y = lerp(from, to, smooth(clamp(L.t / dur, 0, 1))); return L.t >= dur; };
  if (L.ph === 'down' && go(0, -8, 5)) {
    const p = L.load; L.load = null; if (p.g.parent) p.g.parent.remove(p.g); p.where = 'plant'; S.unloaded++; L.ph = 'up'; L.t = 0;
    if (S.unloaded >= palNeed()) { S.tDone = now; radio('port', palNeed() < 2 ? 'Склад водоочистки: платформа фильтров на месте, одной не хватает. Расчёт в терминале приёмки.' : 'Склад водоочистки: обе платформы фильтров на месте. Расчёт в терминале приёмки.'); }
    else radio('port', 'Склад: первая платформа на месте. Вези вторую.');
    redrawAll();
  } else if (L.ph === 'up' && go(-8, 0, 3)) { L.busy = false; L.y = 0; }
  else if (L.ph === 'fetch' && go(0, -8, 3)) { const b = BACK.find(b => b.where === 'port'); b.where = 'lift'; L.load = b; putAt(b, PORT, V(15, -8 + .65, 22)); L.ph = 'rise'; L.t = 0; }
  else if (L.ph === 'rise' && go(-8, 0, 5)) { L.busy = false; L.y = 0; say('Картриджи на лифте: тележкой в трюм'); }
  LIFT.g.position.y = L.y;
  if (L.load) L.load.g.position.set(15, L.y + .65, 22);
  return 1;
}

// ---------- the receipt and what the haul changes ----------
function pay() {
  S.receipt = calcReceipt(); S.wallet += S.receipt.total;
  S.receiptTaken = true; S.receiptSeen = false; wristRedraw(); play('chime');   // the settlement goes to the wristband's contract tab (06n)
  S.after = 1; S.afterT = now;
  say('Расчёт на браслете: Tab, вкладка «Контракт»');
  later(2.5, () => radio('plant', 'Водоочистка Ковша: фильтры в стойках, запускаем контуры.'));
  later(9, () => radio('plant', 'Вода пошла. Спасибо, К-12. Цену на доске порта пересчитали.'));
}
function afterTick() {
  if (S.after !== 1) return;
  const k = clamp((now - S.afterT - 2) / 12, 0, 1);
  if (Math.abs(k - PLANT.k) > .02 || k === 1) { PLANT.k = k; SCR.portBoard.userData.tex.redraw(); }
  if (k >= 1) { S.after = 2; redrawAll(); radio('port', 'Ковш: есть обратный груз на СТ-400, отработанные картриджи. Возьмёшь в терминале.'); }
}
// ================= life on board: doors, power, the galley, the shower, the locker, screens =================
// Everything here is touched by hand: a click on the thing itself, no menus.
const SEATMOVE = { t: 1, from: V(), q: new T.Quaternion() };
const POWER = { guard: 0, guardT: 0, sw: 0, swT: 0, boot: -1, k: 0 };
const COFFEE = { st: 0, t: 0, sips: 0, held: false, sip: 0 };
const SHOWER = { on: false, k: 0 };
const LOCK = { open: false, k: 0 };
const STATUS = { page: 0, t: 0 };
const LAMP = { on: false };
let COMM_T = 0;
// the cup in the hand: a child of the camera, left of the paper
const CUPH = new T.Group(); CUPH.position.set(-.27, -.25, -.5); CUPH.visible = false; camera.add(CUPH);
{
  const b = cyl(.04, .035, .09, HM.sheet, 14, CUPH); b.castShadow = false;
  const c = new T.Mesh(new T.CircleGeometry(.036, 14), std({ color: 0x3a2214, roughness: .3 })); c.rotation.x = -Math.PI / 2; c.position.y = .045; CUPH.add(c); CUPH.userData.coffee = c;
  const h = new T.Mesh(new T.TorusGeometry(.025, .007, 6, 12, Math.PI), HM.sheet); h.position.set(.045, 0, 0); h.rotation.z = -Math.PI / 2; CUPH.add(h);
}
// steam over a fresh cup
const STEAM = (() => {
  const n = 14, g = new T.BufferGeometry(), pos = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Points(g, new T.PointsMaterial({ map: sprite, size: .05, color: 0xdfe6ea, transparent: true, opacity: .35, depthWrite: false }));
  m.visible = false; m.frustumCulled = false; SH.props.coffee.add(m); return { m, pos, n };
})();

const LIFE = {
  power() {
    if (S.power) { play('click'); return say('Питание включено. В рейсе его не трогают'); }
    if (POWER.guard < .5) { POWER.guard = 1; play('guard'); return say('Колпачок поднят. Ещё клик: тумблер «Питание»'); }
    POWER.sw = 1; S.power = true; POWER.boot = 0; play('switch'); play('boot');
    LATER.push({ at: now + 3.2, f: () => { radio('self', 'Основная шина под нагрузкой. Реактор, жизнеобеспечение, связь, камеры в работе.'); say(S.clamped ? 'R или жёлтая кнопка «Диспетчер» слева на доске: запрос на выход' : ''); } });
  },
  comm() { COMM_T = .25; play('click'); radioCall(); },
  coffee() {
    if (COFFEE.st === 1) return say('Кофемашина ещё варит');
    if (COFFEE.st === 2) return LIFE.cup();
    if (COFFEE.held) return LIFE.sip() || undefined;
    COFFEE.st = 1; COFFEE.t = 0; play('brew'); say('Кофемашина загудела');
  },
  cup() {
    if (COFFEE.st !== 2) return;
    COFFEE.st = 0; COFFEE.held = true; COFFEE.sips = 0; SH.props.cup.visible = false; CUPH.visible = true; CUPH.userData.coffee.visible = true;
    play('paper'); say('Кружка в руке. Клик в пустоту: глоток');
  },
  sip() {
    if (!COFFEE.held || COFFEE.sip > 0) return false;
    COFFEE.sip = 1; play('sip'); COFFEE.sips++;
    if (COFFEE.sips >= 3) LATER.push({ at: now + 1, f: () => { CUPH.visible = false; COFFEE.held = false; say('Кофе допит, кружка в мойке'); } });
    return true;
  },
  shower() { SHOWER.on = !SHOWER.on; play('click'); say(SHOWER.on ? 'Душ течёт. Ещё клик: выключить' : 'Душ выключен'); },
  locker() { LOCK.open = !LOCK.open; play('locker'); if (LOCK.open) say('Скафандр на месте, баллоны полные'); },
  lamp() { LAMP.on = !LAMP.on; play('click'); },
  status() { STATUS.page = (STATUS.page + 1) % 3; play('click'); SH.statusMesh.userData.tex.redraw(); },
};
const LIFE_NAME = {
  power: () => S.power ? 'Питание включено' : POWER.guard < .5 ? 'Поднять колпачок «Питание»' : 'Тумблер «Питание»',
  comm: () => 'Кнопка «Диспетчер»', coffee: () => COFFEE.st === 1 ? 'Кофемашина варит' : 'Кофемашина', cup: () => 'Взять кружку',
  shower: () => SHOWER.on ? 'Выключить душ' : 'Включить душ', locker: () => LOCK.open ? 'Закрыть шкафчик' : 'Открыть шкафчик',
  lamp: () => LAMP.on ? 'Погасить лампу' : 'Лампа над столом', status: () => 'Экран борта: листать',
};

// ---------- the ship's own screens ----------
function dashDraw(c, w, h) {
  if (!S.power) {
    c.fillStyle = '#030405'; c.fillRect(0, 0, w, h);
    if ((now % 1.6) < .8) { c.fillStyle = '#5a1712'; c.fillRect(w / 2 - 6, h / 2 - 6, 12, 12); }
    txt(c, 'ОСНОВНАЯ ШИНА ОТКЛЮЧЕНА', w / 2 + 20, h / 2 - 10, 18, '#6a2a22', 600, FM);
    return;
  }
  if (POWER.boot >= 0 && POWER.boot < 3) {
    c.fillStyle = '#05080c'; c.fillRect(0, 0, w, h);
    const L = ['К-12 · БОРТОВОЙ КОМПЬЮТЕР', 'реактор ............ 100 %', 'шина А, шина Б ..... норма', 'жизнеобеспечение ... норма', 'связь, транспондер . норма', 'камеры трюма, днища  норма', 'двигатели ......... прогрев'];
    const n = Math.floor(POWER.boot / 3 * (L.length + 1));
    for (let i = 0; i < Math.min(n, L.length); i++) txt(c, L[i], 30, 14 + i * 26, 20, i === 0 ? '#6DB3C0' : '#B7C2CA', 500, FM);
    c.fillStyle = '#6DB3C0'; c.fillRect(30, h - 16, (w - 60) * clamp(POWER.boot / 3, 0, 1), 4);
    return;
  }
  drawDash(c, w, h);
}
function statusDraw(c, w, h) {
  c.fillStyle = '#071015'; c.fillRect(0, 0, w, h); c.fillStyle = '#63d3d8'; c.fillRect(0, 0, w, 4);
  const pg = ['БОРТ', 'ГРУЗ', 'РЕЙС'][STATUS.page];
  txt(c, 'К-12 · ' + pg, 18, 14, 24, '#63d3d8', 600);
  txt(c, (STATUS.page + 1) + '/3 · клик', w - 110, 18, 16, '#4b7c80', 500, FM);
  const row = (i, a, b, col = '#F3F1EC') => { txt(c, a, 18, 60 + i * 36, 20, '#7d8a96'); txt(c, b, 270, 60 + i * 36, 22, col, 600, FM); };
  if (STATUS.page === 0) {
    row(0, 'питание', S.power ? 'основная шина' : 'береговое', S.power ? '#7fd8a0' : '#f0b22e');
    row(1, 'воздух', '101 кПа · 21 °C'); row(2, 'вода', SHOWER.on ? '412 л ↓' : '412 л');
    row(3, 'реактор', S.power ? '100 %' : 'холостой', S.power ? '#F3F1EC' : '#7d8a96');
    row(4, 'двери', SH.doors.map(d => d.open > .5 ? 'откр' : 'закр').join(' · '));
  } else if (STATUS.page === 1) {
    const cargo = PAL.filter(p => p.where === 'hold'), back = BACK.filter(b => b.where === 'hold');
    row(0, 'в трюме', cargo.length ? cargo.length + ' платформы · фильтры' : back.length ? back.length + ' платформы · картриджи' : 'пусто');
    row(1, 'масса', shipMass().toFixed(1) + ' т', shipMass() > 50 ? '#f0b22e' : '#F3F1EC');
    const bad = cargo.reduce((n, p) => n + p.cs.filter(x => x.cond < .95).length, 0);
    row(2, 'контейнеры', bad ? bad + ' с повреждением' : 'целы', bad ? '#e2574c' : '#7fd8a0');
    row(3, 'накладная', S.manifest === 2 ? '4471 · Ковш' : '—'); row(4, 'приёмка', S.accept === 'clause' ? 'с оговоркой' : S.accept ? 'без замечаний' : '—');
  } else {
    row(0, 'откуда', 'Кольцо СТ-400 · док 2'); row(1, 'куда', 'Порт «Ковш» · площадка 3'); row(2, 'коридор', '14 км · маяк 700 м');
    row(3, 'кошелёк', fmt(S.wallet) + ' кр'); row(4, 'норма рейса', '15:00');
  }
}
SH.statusMesh.userData.tex.userData.draw = statusDraw;

// ---------- the tick: doors, animations, lights ----------
const _lp = V();
function lifeTick(dt) {
  const t = now;
  // doors open by themselves for a walking person close to them, with a hiss
  SHIP.updateMatrixWorld();
  const lp = P.mode === 'walk' ? SHIP.worldToLocal(_lp.copy(P.pos)) : null;
  SH.doors.forEach((d, i) => {
    const want = lp && Math.abs(lp.x) < 1.7 && Math.abs(lp.z - d.z) < 2.3 && lp.y > .6 && lp.y < 2.6 ? 1 : 0;
    if (want !== d.want) { d.want = want; if (d.open > .02 || want) play('door', SHIP.localToWorld(V(0, 1.6, d.z))); }
    d.open = clamp(d.open + (want ? 1 : -1) * dt * 2.6, 0, 1);
    const k = smooth(d.open);
    for (const l of d.leaves) l.position.x = l.userData.s * .74 * k;
    for (const l of SH.doorLights.slice(i * 2, i * 2 + 2)) l.material.color.set(k > .1 ? 0x7fd8a0 : 0x63d3d8).multiplyScalar(2);
  });
  { const r = P.mode === 'cart' ? 1e-4 : 1; CUPH.scale.setScalar(r); }   // the mast camera sees no hands
  // the guard, the switch, the comm button
  POWER.guardT = lerp(POWER.guardT, POWER.guard, 1 - Math.exp(-dt * 14)); SH.props.guard.rotation.x = -POWER.guardT * 1.9;
  POWER.swT = lerp(POWER.swT, POWER.sw, 1 - Math.exp(-dt * 22)); SH.props.sw.rotation.x = lerp(.5, -.5, POWER.swT);
  SH.props.pwLamp.material.color.set(S.power ? 0x7fd8a0 : 0xe2574c).multiplyScalar(S.power ? 2.4 : (t % 1.2 < .6 ? 2.4 : .4));
  COMM_T = Math.max(0, COMM_T - dt); SH.props.commCap.position.y = COMM_T > 0 ? .012 : .03;
  SH.props.commCap.material.color.set(0xf0b22e).multiplyScalar(S.power ? .55 + 1.2 * Math.max(0, Math.sin(t * 3)) * (S.clamped && !S.clear ? 1 : 0) : .12);   // dim unless the dispatcher waits
  // the boot: lights come up one after another
  if (POWER.boot >= 0 && POWER.boot < 3) POWER.boot += dt;
  POWER.k = S.power ? (POWER.boot < 0 || POWER.boot >= 3 ? 1 : clamp(POWER.boot / 2.2, 0, 1)) : 0;
  SH.cockLight.intensity = lerp(.18, .4, POWER.k) * (CK.light ? 1 : .12); SH.cockLight.color.set(POWER.k > .3 ? 0x9fd6ff : 0xff5a3c);
  for (const [i, m] of SH.mfd.entries()) { const on = POWER.k > .5 && PIP.rts.length; m.material.color.set(on ? 0xd8eef2 : 0x050708); if (on) m.material.color.multiplyScalar(2.2); m.material.map = on ? PIP.rts[PIP.front || 0].texture : null; m.material.needsUpdate = m.userData.on !== !!on; m.userData.on = !!on; }
  // landing lights when flying near either station
  const near = !S.clamped && S.where !== 'space' && S.power && CK.land;
  for (const l of SH.landing) l.material.color.set(0xfff3dc).multiplyScalar(near ? 3 : 0);
  // the galley
  if (COFFEE.st === 1) { COFFEE.t += dt; SH.props.coffeeBtn.material.color.set(0x63d3d8).multiplyScalar(1 + 2 * (t * 4 % 1 < .5)); if (COFFEE.t > 3.2) { COFFEE.st = 2; SH.props.cup.visible = true; play('chime'); say('Кофе готов'); } }
  else SH.props.coffeeBtn.material.color.set(0x63d3d8).multiplyScalar(2);
  STEAM.m.visible = COFFEE.st >= 1;
  if (STEAM.m.visible) { for (let i = 0; i < STEAM.n; i++) { const ph = (t * .5 + i / STEAM.n) % 1; STEAM.pos.set([.05 + Math.sin(i * 7 + t) * .02 * ph, .16 + ph * .35, Math.cos(i * 3 + t) * .02 * ph], i * 3); } STEAM.m.geometry.attributes.position.needsUpdate = true; }
  if (COFFEE.sip > 0) { COFFEE.sip = Math.max(0, COFFEE.sip - dt / .9); const k = Math.sin((1 - COFFEE.sip) * Math.PI); CUPH.position.set(-.27 + k * .2, -.25 + k * .15, -.5 + k * .2); CUPH.rotation.x = k * .9; }
  if (COFFEE.held) CUPH.userData.coffee.position.y = .045 - COFFEE.sips * .012;
  // the shower: falling streaks and a hiss
  SHOWER.k = lerp(SHOWER.k, SHOWER.on ? 1 : 0, 1 - Math.exp(-dt * 6));
  const W = SH.props.water; W.m.visible = SHOWER.k > .02;
  if (W.m.visible) { W.base.forEach((b, i) => { const y = 3.4 - ((b[2] + t * 2.2) % 1) * 2.1; W.pos.set([b[0], y, b[1], b[0], y - .14, b[1]], i * 6); }); W.m.geometry.attributes.position.needsUpdate = true; W.m.material.opacity = .45 * SHOWER.k; }
  // the locker swings
  LOCK.k = lerp(LOCK.k, LOCK.open ? 1 : 0, 1 - Math.exp(-dt * 7)); SH.props.locker.rotation.y = LOCK.k * 1.65; SH.props.suit.visible = LOCK.k > .05;
  // the reading lamp
  SH.props.lamp.intensity = LAMP.on ? 1.3 : 0; SH.props.lampMesh.material.color.set(0xffe0b0).multiplyScalar(LAMP.on ? 2.2 : .3);
  if ((STATUS.t -= dt) <= 0) { STATUS.t = 1; if (camera.position.distanceTo(SHIP.localToWorld(relocP('status', V(2, 2.6, -11)))) < 9) SH.statusMesh.userData.tex.redraw(); }
  // sound loops tied to the hab
  if (A.ctx && A.loops.shower) {
    const sp = SHIP.localToWorld(relocP('wash', V(2.7, 2.3, -2.95))), ds = camera.position.distanceTo(sp);
    if (A.showerPan && A.showerPan.positionX) { A.showerPan.positionX.value = sp.x; A.showerPan.positionY.value = sp.y; A.showerPan.positionZ.value = sp.z; }
    setLoop('shower', SHOWER.k * .09 * clamp(1 - ds / 9, 0, 1), 2600);
  }
}

// ---------- picture in picture: two cockpit screens with live cameras, one corner feed on the HUD ----------
const PIP = { rts: [], cams: [], hud: new T.PerspectiveCamera(55, 1.6, .1, 30000), kind: null, n: 0 };
if (!TEST) {
  // one render target for the one camera screen: small and refreshed every fourth frame, which is plenty for a monitor
  // two targets: the screen shows the front one while the back one is drawn a quarter of the scene per frame (no frame pays for a whole second view)
  for (let i = 0; i < 2; i++) PIP.rts.push(new T.WebGLRenderTarget(320, 202, { encoding: T.sRGBEncoding })); PIP.front = 0; PIP.ph = 4; PIP.cams.push(new T.PerspectiveCamera(66, 320 / 202, .05, 8000));
}
// the corner feed only shows what the player can't see and needs right now: the crane over the hold while it loads,
// the pirate behind during an interdiction. Everything else lives on the cockpit's camera screens. V hides it.
function pipKind() {
  if (PIP.off) return null;
  if (ARM.busy && S.loading === 1 && S.where === 'hub' && P.mode === 'walk') return { k: 'crane', n: 'МАНИПУЛЯТОР ДОКА 2 · СВЕРХУ' };
  if (S.interdict) return { k: 'rear', n: 'КОРМА · ' + Math.round(PIRATE.position.distanceTo(SHIP.position)) + ' м' };
  return null;
}
function placePip(cam, kind) {
  const L = (x, y, z) => SHIP.localToWorld(V(x, y, z));
  if (kind === 'crane') { cam.position.copy(L(-6, 17, 16)); cam.up.set(0, 1, 0); cam.lookAt(L(0, 2, 4)); }
  else if (kind === 'rear') { cam.position.copy(L(0, 6.4, 7.5)); cam.up.copy(V(0, 1, 0).applyQuaternion(SHIP.quaternion)); cam.lookAt(S.interdict ? PIRATE.position : L(0, 2.4, 34)); }   // the tail and both engines in frame
  else if (kind === 'belly') { cam.position.copy(L(0, .3, -6)); cam.up.copy(V(0, 0, -1).applyQuaternion(SHIP.quaternion)); cam.lookAt(L(0, -20, -9)); }
  else if (kind === 'lift') { cam.position.copy(port(21, 6, 24)); cam.up.set(0, 1, 0); cam.lookAt(port(15, 0, 21)); }
  else if (kind === 'escort') { const e = ESCORT.list.find(x => x.st !== 'off'); cam.position.copy(L(0, 3.6, -18.5)); cam.up.copy(V(0, 1, 0).applyQuaternion(SHIP.quaternion)); cam.lookAt(e ? e.pos : L(0, 3, -200)); }
  else if (kind === 'hold') { cam.position.copy(L(0, 3.75, -1.7)); cam.up.copy(V(0, 1, 0).applyQuaternion(SHIP.quaternion)); cam.lookAt(L(0, 1.4, 8)); }
  cam.updateMatrixWorld();
}
const _pr = { x: 0, y: 0, w: 0, h: 0 }, _pf = new T.Frustum(), _pm = new T.Matrix4();
function pipRender() {
  if (TEST || !renderer) return;
  PIP.n++;
  const kind = started && !S.ended ? pipKind() : null, el = $('pip');
  // the camera screen is only fed when it is on, near, and actually in the frame; and at most every 66 ms (15 fps is plenty for a monitor)
  let mfdOn = S.power && POWER.k > .5 && camera.position.distanceTo(SHIP.localToWorld(V(0, 2.5, -14).add(CK_OFF))) < 10 && SH.mfd[0].visible;   // the bridge (CKROOT); only on the camera page
  // and not from behind the shut cockpit door: the screens are in the room past it
  if (mfdOn && SH.doors && SH.doors[1] && !(SH.doors[1].open > .02) && SHIP.worldToLocal(V().copy(camera.position)).z > SH.doors[1].z) mfdOn = false;
  if (mfdOn) { _pf.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); mfdOn = _pf.intersectsObject(SH.mfd[0]); }
  if (!kind && !mfdOn) { if (PIP.kind) { el.hidden = true; PIP.kind = null; } return; }
  const hide = [CUPH, CK.holo, CK.beam, ...SH.mfd], vis = hide.map(o => o.visible);
  hide.forEach(o => { o.visible = false; });
  const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  const sp = sky.position.clone();
  const tNow = performance.now();
  if (mfdOn && PIP.ph >= 4 && tNow - (PIP.last || 0) >= 66) { PIP.last = tNow; PIP.ph = 0; PIP.feed = camFeed(); placePip(PIP.cams[0], PIP.feed); }
  if (mfdOn && PIP.ph < 4) {
    // a quarter of the drawables per frame into the back target (the first quarter clears it, the sky only once); after four frames
    // the back target holds the whole view and becomes the one on the screen
    const cam = PIP.cams[0], ph = PIP.ph, hid = []; sky.position.copy(cam.position);
    portalHide(cam);
    scene.traverse(o => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.visible) return; if (o === sky ? ph !== 0 : (o.id & 3) !== ph) { o.visible = false; hid.push(o); } });
    const ac = renderer.autoClear; renderer.autoClear = ph === 0;
    renderer.setRenderTarget(PIP.rts[1 - PIP.front]); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.autoClear = ac;
    for (const o of hid) o.visible = true; portalShow();
    if (++PIP.ph === 4) { PIP.front = 1 - PIP.front; for (const m of SH.mfd) if (m.userData.on) m.material.map = PIP.rts[PIP.front].texture; }
  }
  if (kind) {
    if (PIP.kind !== kind.k) { el.hidden = false; PIP.kind = kind.k; }
    $('pipL').textContent = kind.n;
    const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    _pr.x = r.left - c.left; _pr.w = r.width; _pr.h = r.height; _pr.y = c.height - (r.top - c.top) - r.height;
    if (_pr.w > 10) {
      PIP.hud.aspect = _pr.w / _pr.h; PIP.hud.updateProjectionMatrix(); placePip(PIP.hud, kind.k); sky.position.copy(PIP.hud.position);
      renderer.setViewport(_pr.x, _pr.y, _pr.w, _pr.h); renderer.setScissor(_pr.x, _pr.y, _pr.w, _pr.h); renderer.setScissorTest(true);
      portalHide(PIP.hud); renderer.render(scene, PIP.hud); portalShow();
      renderer.setScissorTest(false); renderer.setViewport(0, 0, c.width, c.height);
    }
  } else if (PIP.kind) { el.hidden = true; PIP.kind = null; }
  sky.position.copy(sp);
  hide.forEach((o, i) => { o.visible = vis[i]; });
  renderer.shadowMap.autoUpdate = sa;
}

// ---------- the dispatcher's face: a small animated portrait in the radio panel ----------
const FACE = { c: null, x: null, who: null };
function faceTick() {
  if (TEST) return;
  if (!FACE.c) { FACE.c = $('commsC'); FACE.x = FACE.c.getContext ? FACE.c.getContext('2d') : null; }
  const x = FACE.x; if (!x || !COMMS.cur) return;
  const w = 88, h = 88, who = COMMS.cur.who, t = now;
  const col = { esc1: '#e8c56a', esc2: '#e8c56a', traf: '#9aa6ad', hub: '#6DB3C0', dock: '#6DB3C0', port: '#f0b22e', scan: '#f0b22e', plant: '#7fd8a0', pirate: '#e2574c', pirB: '#e2574c', pirS: '#e2574c', pirR: '#e2574c', self: '#B7C2CA' }[who] || '#6DB3C0';
  x.fillStyle = '#081016'; x.fillRect(0, 0, w, h);
  if (who === 'pirate' || who === 'pirB' || who === 'pirS' || who === 'pirR') {      // no face, only static
    for (let i = 0; i < 260; i++) { x.fillStyle = Math.random() < .5 ? '#2a0f0c' : '#5a1d17'; x.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
  } else if (who === 'self') {   // the ship's computer: a ring
    x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.arc(w / 2, h / 2 - 6, 18 + 3 * Math.sin(t * 6), 0, Math.PI * 2); x.stroke();
  } else {                       // a head and shoulders with a headset, lit by the console
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#12202a'); g.addColorStop(1, '#060a0e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1d2c36'; x.beginPath(); x.ellipse(w / 2, h + 6, 34, 26, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#2b3c47'; x.beginPath(); x.ellipse(w / 2 + Math.sin(t * .7) * 1.5, 38, 15, 18, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = col; x.lineWidth = 2.5; x.beginPath(); x.arc(w / 2, 36, 18, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
    x.beginPath(); x.moveTo(w / 2 - 17, 40); x.lineTo(w / 2 - 8, 52); x.stroke();
    if (Math.sin(t * 1.7) > .97) { x.fillStyle = '#2b3c47'; } else { x.fillStyle = '#c9d6dc'; x.fillRect(w / 2 - 7, 34, 3, 2); x.fillRect(w / 2 + 4, 34, 3, 2); }
  }
  // the voice: bars that move while the line is open
  x.fillStyle = col; for (let i = 0; i < 11; i++) { const a = (Math.sin(t * 17 + i * 1.3) * .5 + .5) * (Math.sin(t * 5.3 + i) * .4 + .6); x.fillRect(6 + i * 7, h - 8 - a * 14, 4, a * 14 + 2); }
  x.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 3) x.fillRect(0, y, w, 1);
}
// ================= the stations live: people, drones, traffic, ads, dust, light =================
// All cheap: sprites, points, a few boxes. No new real lights.
const VIBE = { ads: [], drones: [], people: [], traffic: [], chase: [], vents: [], adT: 0 };
// ---------- a person: helmet, torso, legs that swing ----------
function person(parent, suit = 0x4e5b66, accent = 0xf0b22e) {
  const g = new T.Group(); parent.add(g);
  const sm = std({ color: suit, roughness: .8 }), am = std({ color: accent, roughness: .5 });
  const legs = [];
  for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(s * .12, .88, 0); g.add(p); const l = cyl(.08, .07, .86, sm, 8, p); l.position.y = -.43; legs.push(p); }
  const torso = box(.44, .62, .26, sm, 0, 1.22, 0, g); box(.46, .08, .28, am, 0, 1.12, 0, g);
  box(.3, .42, .16, M.dark, 0, 1.25, .2, g);
  const head = new T.Mesh(new T.SphereGeometry(.15, 14, 10), std({ color: 0xd9d4c8, roughness: .5 })); head.position.y = 1.7; g.add(head);
  const visor = new T.Mesh(new T.SphereGeometry(.12, 14, 8, -Math.PI / 2 - .9, 1.8, .8, 1.1), std({ color: 0x1a2a33, roughness: .1, metalness: .6 })); visor.position.y = 1.7; g.add(visor);
  const arms = [];
  for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(s * .28, 1.48, 0); g.add(p); const a = cyl(.06, .05, .62, sm, 8, p); a.position.y = -.31; arms.push(p); }
  return { g, legs, arms, head, ph: Math.random() * 6 };
}
function walkCycle(pp, speed, t) {
  const a = speed > .05 ? Math.sin(t * 6 + pp.ph) * .5 : 0;
  pp.legs[0].rotation.x = a; pp.legs[1].rotation.x = -a; pp.arms[0].rotation.x = -a * .7; pp.arms[1].rotation.x = a * .7;
}
// ---------- an animated ad board: text in light, a scan line, a slight flicker ----------
function adBoard(parent, w, h, pos, rotY, pages, col) {
  const st = { i: 0, t: 0, pages, col };
  const tex = canvasTex(512, Math.round(512 * h / w), (c, W, H) => {
    const p = st.pages[st.i], k = st.t;
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(6,12,18,.55)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = st.col; c.lineWidth = 3; c.strokeRect(6, 6, W - 12, H - 12);
    c.globalAlpha = clamp(k * 3, 0, 1) * (Math.random() < .03 ? .4 : 1);
    txt(c, p[0], 26, 22, Math.round(H * .2), '#F3F1EC', 700); txt(c, p[1], 26, 22 + H * .26, Math.round(H * .12), st.col, 600);
    txt(c, p[2], 26, H - H * .2, Math.round(H * .09), '#B7C2CA', 500, FM);
    c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.06)'; const y = (now * 60) % H; c.fillRect(0, y, W, 4);
    for (let yy = 0; yy < H; yy += 4) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, yy, W, 1); }
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false, color: new T.Color(1.6, 1.6, 1.6) }));
  m.position.copy(pos); m.rotation.y = rotY; parent.add(m);
  const halo = lamp(parent, pos.x, pos.y, pos.z, new T.Color(col).getHex(), Math.max(w, h) * 1.4, .35); halo.material.opacity = .5;
  VIBE.ads.push({ tex, st, m }); return m;
}
// ---------- a light shaft: a soft cone of haze under a ceiling lamp ----------
const shaftMat = c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
function shaft(parent, x, y, z, h, r, c) { const m = new T.Mesh(new T.CylinderGeometry(.5, r, h, 20, 1, true), shaftMat(c)); m.position.set(x, y - h / 2, z); m.castShadow = m.receiveShadow = false; parent.add(m); return m; }
// ---------- dust that drifts in the light ----------
function dust(parent, n, x0, x1, y0, y1, z0, z1, c, size) {
  const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), r = rng(n);
  for (let i = 0; i < n; i++) pos.set([lerp(x0, x1, r()), lerp(y0, y1, r()), lerp(z0, z1, r())], i * 3);
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Points(g, new T.PointsMaterial({ map: sprite, color: c, size, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
  m.frustumCulled = false; parent.add(m); return { m, pos, n, b: [x0, x1, y0, y1, z0, z1] };
}
const DUST = [];
// ---------- a service drone: a small body, two rotors, a blinking light and a scan cone ----------
function drone(parent, path) {
  const g = new T.Group(); parent.add(g);
  box(.6, .22, .45, M.hullDark, 0, 0, 0, g); box(.5, .06, .3, M.yellow, 0, .13, 0, g);
  for (const s of [-1, 1]) { const r = cyl(.22, .22, .03, M.dark, 12, g); r.position.set(s * .45, .08, 0); }
  const eye = lamp(g, 0, -.08, -.24, 0x9fd6ff, .35, 4);
  const bl = lamp(g, 0, .2, .2, 0xe2574c, .5, 0);
  const cone = new T.Mesh(new T.ConeGeometry(.9, 2.4, 16, 1, true), shaftMat(0x9fd6ff)); cone.material.opacity = .06; cone.position.y = -1.3; g.add(cone);
  const d = { g, path, eye, bl, cone, t: Math.random() * 10 }; VIBE.drones.push(d); return d;
}
// ---------- a ship far away on a lane, lit by its own nav lights ----------
function trafficShip(a, b, dur, size, ph) {
  const g = new T.Group(); scene.add(g);
  box(size * .5, size * .25, size, M.hullDark, 0, 0, 0, g); box(size * .7, size * .08, size * .3, M.hull, 0, 0, size * .2, g);
  lamp(g, -size * .38, 0, size * .2, 0xe2574c, size * .5, 3); lamp(g, size * .38, 0, size * .2, 0x7fd8a0, size * .5, 3);
  const eng = lamp(g, 0, 0, size * .55, 0x9fd6ff, size * .9, 4);
  const st = lamp(g, 0, size * .14, 0, 0xffffff, size * .6, 0);
  VIBE.traffic.push({ g, a, b, dur, ph, st, eng }); return g;
}

// ================= the hub =================
{
  const g = HUB;
  adBoard(g, 9, 3.6, V(-17.9, 9.5, -12), Math.PI / 2, [
    ['ВОДА КОВША', 'чистая, с ледника астероида', 'ПОРТ «КОВШ» · 14 КМ ПО КОРИДОРУ Д-2'],
    ['К-12 · ДОМ', 'малый грузовик с жилым модулем', 'ВЕРФЬ КОЛЬЦА · КРЕДИТ ПОД ГРУЗ'],
    ['НУЖНЫ ПИЛОТЫ', 'рейсы к фронтиру, доля в грузе', 'БЮРО ПЕРЕВОЗОК · КОЛЬЦО, СЕКЦИЯ 9']], '#6DB3C0');
  adBoard(g, 7, 2.8, V(17.9, 10.5, -26), -Math.PI / 2, [
    ['ДОК 2', 'погрузка сверху · 4 мин', 'СВОБОДЕН · ЗАХВАТЫ В НОРМЕ'],
    ['СТРАХОВКА ГРУЗА', 'перехват не ваша вина', 'СТРАХОВОЙ ДОМ «ОРБИТА»'],
    ['КОРИДОР Д-2', 'маяк синий, 700 м по оси', 'ДИСПЕТЧЕР СТ-400 · КАНАЛ 2']], '#f0b22e');
  for (const z of [-32, -16, 0, 16]) for (const x of [-8, 8]) shaft(g, x, 17, z + 4, 16, 4.2, 0xfff0d8);
  DUST.push(dust(g, 500, -17, 17, .3, 16, -38, 19, 0xfff0d8, .05));
  drone(g, t => V(Math.sin(t * .23) * 12, 11 + Math.sin(t * .7) * 1.5, -14 + Math.sin(t * .17) * 18));
  drone(g, t => V(-12 + Math.sin(t * .31) * 3, 6 + Math.sin(t * .5), 8 + Math.cos(t * .31) * 6));
  // chase lights on the floor that run toward the mouth
  // one instanced mesh for all of them (each its own material cost one draw call apiece, 58 in the bay): the colour runs per instance
  { const n = 58, im = new T.InstancedMesh(new T.BoxGeometry(.35, .03, .6), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), n), m4 = new T.Matrix4(), c0 = new T.Color(0x6db3c0);
    let i = 0; for (const x of [-11.5, 11.5]) for (let z = 18; z >= -38; z -= 2) { m4.makeTranslation(x, .02, z); im.setMatrixAt(i, m4); im.setColorAt(i, c0); VIBE.chase.push({ i, k: (18 - z) / 2, side: x }); i++; }
    im.castShadow = false; im.receiveShadow = false; g.add(im); VIBE.chaseIM = im; }
  // vents that breathe steam
  for (const [x, z] of [[-15.5, -30], [15.5, -2], [-15.5, 4]]) {
    box(1.4, .06, 1.4, M.dark, x, .03, z, g); for (let i = -2; i <= 2; i++) box(1.3, .02, .08, M.steel, x, .07, z + i * .25, g);
    VIBE.vents.push(steam(g, x, z, 0xd8e0e6));
  }
  // the dock control booth high on the back wall, lit, with an operator at the window
  const b = new T.Group(); b.position.set(10, 11, 18.4); g.add(b);
  box(7, .3, 3.6, M.hullDark, 0, -1.6, 0, b); box(7, .3, 3.6, M.hullDark, 0, 1.6, 0, b); box(.3, 3.5, 3.6, M.hullDark, -3.5, 0, 0, b); box(.3, 3.5, 3.6, M.hullDark, 3.5, 0, 0, b);
  const inside = box(6.7, 2.9, .1, glow(0xffd9a8, .9), 0, 0, 1.4, b); inside.castShadow = false;
  const glass = new T.Mesh(new T.PlaneGeometry(6.8, 2.9), new T.MeshStandardMaterial({ color: 0x9fc6d8, roughness: .05, metalness: .2, transparent: true, opacity: .28 })); glass.position.set(0, 0, -1.79); glass.rotation.y = Math.PI; b.add(glass);
  box(6.8, .1, 1, M.steel, 0, -1.0, -1.2, b);
  for (let i = 0; i < 4; i++) { const sc = box(.9, .55, .05, glow([0x6db3c0, 0xf0b22e, 0x7fd8a0, 0x6db3c0][i], 1.3), -2.4 + i * 1.6, -.55, -.9, b); sc.rotation.x = -.5; }
  const op = person(b, 0x2f4a5a, 0x6db3c0); op.g.position.set(-.8, -1.75, -.3); op.g.rotation.y = Math.PI; VIBE.booth = op;
  lamp(g, 10, 11, 16.5, 0xffd9a8, 9, .45);
  const boothSign = screen(g, 3.2, .5, 256, 40, (c, w, h) => label(c, w, h, 'ДИСПЕТЧЕРСКАЯ ДОКА 2', { size: 22, bg: '#121820', fg: '#e3b021' }), V(10, 13.05, 16.55), Math.PI);
  // two dock hands: one walks the stack, one leans at the rail
  const w1 = person(g, 0x56606a, 0xf08a4b); VIBE.people.push({ p: w1, path: t => V(-13 + Math.sin(t * .11) * 2.5, 0, -4 + Math.sin(t * .22) * 14) });
  const w2 = person(g, 0x3c4650, 0xf0b22e); w2.g.position.set(13.5, 0, 10.5); w2.g.rotation.y = -2.2; VIBE.people.push({ p: w2, path: null });
}
// ---------- steam puffs from a vent ----------
function steam(parent, x, z, c) {
  const n = 30, g = new T.BufferGeometry(), pos = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Points(g, new T.PointsMaterial({ map: sprite, color: c, size: .9, transparent: true, opacity: .14, depthWrite: false }));
  m.frustumCulled = false; parent.add(m); return { m, pos, n, x, z, seed: Math.random() * 10 };
}

// ================= the port =================
{
  const g = PORT;
  adBoard(g, 8, 3.2, V(21.9, 11, -14), -Math.PI / 2, [
    ['ЛЁД · СПЛАВ · ВОДА', 'Ковш берёт и продаёт', 'БИРЖА ПОРТА · ТЕРМИНАЛ У ЛИФТА'],
    ['ФИЛЬТРЫ НУЖНЫ', 'водоочистка ждёт поставки', 'ЦЕНА НА ДОСКЕ ПОРТА'],
    ['ДОБРО ПОЖАЛОВАТЬ', 'порт «Ковш», фронтир кольца', 'ПЛОЩАДКИ 1–4 · ДИСПЕТЧЕР КАНАЛ 4']], '#f0b22e');
  for (const z of [-22, -6, 10, 26]) shaft(g, 0, 19, z, 18, 3.6, 0xffb86b);
  DUST.push(dust(g, 450, -21, 21, .3, 19, -29, 30, 0xffc890, .06));
  drone(g, t => V(Math.sin(t * .19) * 14, 13 + Math.sin(t * .6) * 2, Math.cos(t * .19) * 18));
  // a welder at the back wall: a person, a torch, sparks that bounce
  const wd = person(g, 0x5a4a3a, 0xe2574c); wd.g.position.set(-8, 0, -28.6); wd.g.rotation.y = 0; wd.arms[1].rotation.x = -1.2; wd.arms[0].rotation.x = -.9;
  box(3, 4, .3, M.steel, -8, 2, -29.7, g); box(3.2, .2, .4, M.hazard, -8, 4.1, -29.7, g);
  const n = 60, sg = new T.BufferGeometry(), sp = new Float32Array(n * 3), sv = []; sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  for (let i = 0; i < n; i++) sv.push({ p: V(), v: V(), life: 0 });
  const sm = new T.Points(sg, new T.PointsMaterial({ map: sprite, color: new T.Color(3, 2.1, 1.1), size: .12, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  sm.frustumCulled = false; g.add(sm);
  const arc = lamp(g, -7.75, 1.45, -29.45, 0xbfe6ff, 1.6, 0);
  VIBE.weld = { sm, sp, sv, arc, at: V(-7.75, 1.45, -29.45), on: 0 };
  const w3 = person(g, 0x56606a, 0x7fd8a0); VIBE.people.push({ p: w3, path: t => V(11 + Math.sin(t * .15) * 4, 0, 4 + Math.cos(t * .15) * 6) });
}
// ---------- traffic: lanes around the hub, the corridor and the port ----------

// ================= the tick =================
const _vv = V();
function vibeTick(dt) {
  const t = now;
  const near = c => camera.position.distanceTo(c) < 600;
  const atHub = near(_vv.set(0, 9, -10)), atPort = camera.position.distanceTo(PORT_AT) < 600;
  if ((VIBE.adT -= dt) <= 0) {
    VIBE.adT = .12;
    for (const a of VIBE.ads) {
      const wp = a.m.getWorldPosition(_vv); if (camera.position.distanceTo(wp) > 120) continue;
      a.st.t += .12; if (a.st.t > 6) { a.st.t = 0; a.st.i = (a.st.i + 1) % a.st.pages.length; }
      a.tex.redraw();
    }
  }
  for (const d of DUST) {
    if (!(d.m.parent === HUB ? atHub : atPort)) continue;
    const p = d.pos, b = d.b;
    for (let i = 0; i < d.n; i++) { let y = p[i * 3 + 1] + dt * (.05 + (i % 5) * .02) * (i % 2 ? 1 : -1); let x = p[i * 3] + Math.sin(t * .3 + i) * dt * .08; if (y > b[3]) y = b[2]; if (y < b[2]) y = b[3]; p[i * 3] = x; p[i * 3 + 1] = y; }
    d.m.geometry.attributes.position.needsUpdate = true;
  }
  for (const d of VIBE.drones) {
    d.t += dt; const p = d.path(d.t), q = d.path(d.t + .5);
    d.g.position.copy(p); d.g.rotation.y = Math.atan2(-(q.x - p.x), -(q.z - p.z)); d.g.rotation.z = Math.sin(d.t * 1.3) * .08;
    d.bl.material.color.set(0xe2574c).multiplyScalar((d.t % 1.1) < .1 ? 5 : 0);
    d.cone.material.opacity = .04 + .03 * Math.sin(d.t * 4);
  }
  for (const pe of VIBE.people) {
    if (!pe.path) { pe.p.head.rotation.y = Math.sin(t * .4 + pe.p.ph) * .6; continue; }
    const a = pe.path(t), b = pe.path(t + .3); pe.p.g.position.copy(a);
    const dx = b.x - a.x, dz = b.z - a.z, sp = Math.hypot(dx, dz) / .3; if (sp > .05) pe.p.g.rotation.y = Math.atan2(dx, dz);
    walkCycle(pe.p, sp, t);
  }
  if (VIBE.booth) { VIBE.booth.head.rotation.y = Math.sin(t * .5) * .5; VIBE.booth.arms[0].rotation.x = -.8 + Math.sin(t * 2.3) * .15; VIBE.booth.arms[1].rotation.x = -.8 + Math.sin(t * 2.9 + 1) * .15; }
  // chase lights: run toward the mouth, fast and green when a ship is cleared out
  const fast = S.clear && S.where === 'hub';
  if (VIBE.chaseIM) { const im = VIBE.chaseIM, col = VIBE.chaseC || (VIBE.chaseC = new T.Color());
    for (const c of VIBE.chase) { const ph = ((t * (fast ? 14 : 4) - c.k) % 12 + 12) % 12; im.setColorAt(c.i, col.set(fast ? 0x7fd8a0 : 0x6db3c0).multiplyScalar(ph < 1.5 ? 3 : .25)); }
    im.instanceColor.needsUpdate = true; }
  for (const v of VIBE.vents) {
    if (!atHub) break;
    for (let i = 0; i < v.n; i++) { const ph = ((t * .35 + i / v.n + v.seed) % 1); v.pos.set([v.x + Math.sin(i * 3.1 + t * .4) * ph * 1.2, .1 + ph * 5, v.z + Math.cos(i * 2.3) * ph * 1.2], i * 3); }
    v.m.geometry.attributes.position.needsUpdate = true; v.m.material.opacity = .12 * (.6 + .4 * Math.sin(t * .7 + v.seed));
  }
  // the welder works in bursts
  const W = VIBE.weld;
  if (atPort && W) {
    const on = Math.sin(t * .9) + Math.sin(t * 2.3) * .4 > .1;
    W.arc.material.color.set(0xbfe6ff).multiplyScalar(on ? 3 + Math.random() * 5 : 0);
    for (const [i, s] of W.sv.entries()) {
      if (s.life <= 0 && on && Math.random() < .3) { s.life = .4 + Math.random() * .8; s.p.copy(W.at); s.v.set((Math.random() - .5) * 3, Math.random() * 2.5, Math.random() * 2); }
      if (s.life > 0) { s.life -= dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < .02) { s.p.y = .02; s.v.y *= -.35; s.v.x *= .6; s.v.z *= .6; } }
      W.sp.set(s.life > 0 ? [s.p.x, s.p.y, s.p.z] : [0, -100, 0], i * 3);
    }
    W.sm.geometry.attributes.position.needsUpdate = true;
  }
  for (const tr of VIBE.traffic) {
    const k = ((t / tr.dur + tr.ph) % 1); tr.g.position.lerpVectors(tr.a, tr.b, k); tr.g.lookAt(tr.b); tr.g.rotateY(Math.PI);
    tr.st.material.color.set(0xffffff).multiplyScalar(((t + tr.ph * 7) % 1.5) < .08 ? 6 : 0);
  }
}
// ================= the cockpit, prototype 2 =================
// Built after Star Citizen's medium freighters: the pilot sits in a glass nose; four screens stand in one tight arc in front
// of the seat (left: ship and radio pages, centre: flight and cargo, right: one camera with a view selector); every switch
// is on one strip at the console lip in front of the pilot; a real stick and throttle on the armrests; the flight overlay is
// a hologram that a projector on the dash throws into the air in front of the seat.
const CK = { scr: [], holo: null, beam: null, light: true, land: true, rmb: false, lean: V(), pv: null, t: 0, ts: 0, feed: '', camSel: 'auto', sel: 'self', rdR: 1 };
// Text size, decided Dec 17 on Лёша's word that the text was too big at Full HD (not yet seen by him). On a 1920x1080 screen
// the browser shows the stage about 800 px tall (the page caps it at 820). There a letter's body height (descender to
// ascender) is about 22 px for the seated eye at rest and never under 18 px, XAG 101's floor for PC, when looking down at
// the side screens. A screen canvas pixel is ~0.79 frame px at rest and ~0.63 looking down; a hologram pixel ~0.47.
const MF = 28;   // the smallest letter on a cockpit screen, in canvas px (see the note over mfdHead)
const HF = 32;   // the hologram's letter, in px on its 1024x568 canvas: about 15 px in a 1080 px frame (was 48, ~23 px: Лёша, «текст меньше»)
// the camera screen's views: one render target, one camera, a selector on the soft keys (auto picks what matters now)
const CAMK = ['hold', 'belly', 'rear', 'escort', 'auto'], CAMKN = { hold: 'ТРЮМ', belly: 'БРЮХО', rear: 'КОРМА', escort: 'ЭСКОРТ', auto: 'АВТО' };
const CAMV = { hold: 'ТРЮМ', belly: 'ПОД БРЮХОМ', rear: 'КОРМА', escort: 'ЭСКОРТ', lift: 'ЛИФТ' };
function escortNear() { return typeof ESCORT !== 'undefined' && ESCORT.list.some(e => e.st !== 'off'); }
function camFeed() {
  if (CK.camSel !== 'auto') return CK.camSel === 'escort' && !escortNear() ? 'rear' : CK.camSel;
  if (S.interdict) return 'rear';
  if (!S.clamped && (S.beam || floorUnder(SHIP.position) > -1e8)) return 'belly';   // hovering over a pad: the feet
  if (S.clamped || S.loading === 1) return 'hold';
  if (escortNear()) return 'escort';
  return 'rear';
}
const HOLO = { W: 1.8, H: 1.0, Z: -16.55 };          // the projected plane, ship-local, centred on the pilot's eye line
function holoOn() { return !!(CK.holo && CK.holo.visible); }

// ---------- the screens' slots and pages (rule К-5 of ПВ-031, after Drake's Cutter) ----------
// One MFD size, 18 by 13.5 cm at 60 cm from the eye. A slot is an angle from the eye: yaw (to the left +), pitch (down -).
// Their outlines with the bezels never overlap each other or the module panel, and in the middle of the frame nothing comes higher than
// 30 degrees under the eye, so the glass stays open (tests/screens.js and tests/view.js check both).
const MFD = { W: .18, H: .135, R: .6, px: 512 };
const MFD_ORDER = ['self', 'radar', 'target', 'power'];
const MFD_SLOTS = { self: [30, -29], radar: [0, -38], target: [-30, -29], power: [0, -59] };
const MFD_PAGES = { self: ['state', 'cargo', 'comms'], radar: ['radar'], target: ['target', 'cam'], power: ['power'] };
const MFD_NAME = { state: 'СОСТОЯНИЕ', cargo: 'ГРУЗ', comms: 'СВЯЗЬ', radar: 'РАДАР', target: 'ЦЕЛЬ', cam: 'КАМЕРА', power: 'МОЩНОСТЬ' };
// five keys under each screen: [pick id, caption]; a page key, a power preset, the camera's view
const MFD_KEYS = {
  self: [['pg:self:state', 'СОСТ'], ['pg:self:cargo', 'ГРУЗ'], ['pg:self:comms', 'СВЯЗЬ'], null, null],
  radar: [['rd:range', 'ДАЛЬН'], null, null, null, null],
  target: [['pg:target:target', 'ЦЕЛЬ'], ['pg:target:cam', 'КАМ'], ['camNext', 'ВИД'], ['tgtNext', 'СЛЕД'], null],
  power: [['cbPw:w', 'БОЙ'], ['cbPw:s', 'ЩИТ'], ['cbPw:e', 'БЕГ'], ['cbPw:b', 'БАЛ'], null],
};
// the module panel, low on the right: its centre 54 degrees right and 47 down (rule К-5: within 60 and 50), under the
// target screen; two rows of five, the props and the guarded weapons button on the outer side
const MPANEL = { yaw: -54, pitch: -47, R: .6, W: .2, H: .13,
  BTN: [['ckLight', 'СВЕТ', '#ffd9a0', 0, 0], ['ckLand', 'ОГНИ', '#ffd9a0', 0, 1], ['cbDrop', 'СБРОС', '#f0b22e', 0, 2], ['comm', 'ДИСП', '#f0b22e', 0, 3], ['power', 'ПИТ', '#e2574c', 0, 4],
    ['cbPw:w', 'БОЙ', '#ff6a4a', 1, 0], ['cbPw:s', 'ЩИТ', '#63d3d8', 1, 1], ['cbPw:e', 'БЕГ', '#f0b22e', 1, 2], ['cbPw:b', 'БАЛ', '#e8e2d4', 1, 3], ['cbArm', 'ОРУЖ', '#ff5a3a', 1, 4]] };
// Drake's amber: one hue in three strengths, red for danger
const AMB = { hi: '#ffc46e', mid: '#f29b38', lo: '#8a5520', dim: '#3a2410', bg: '#0c0703', red: '#ff5a3a', ink: '#ffe6c2' };
// letters on a 512 px MFD canvas: 15 and 18 px come out at about 10 and 12 px on Full HD at rest, two times smaller than
// before (Лёша: «шрифт меньше в 2-3 раза»); a focused screen (F, right button) fills 70 % of the frame and reads easily
const MFL = 15, MFM = 18, MFB = 26;
// a point at yaw, pitch (degrees) and distance r from the eye, in the cockpit's own frame (CKROOT)
function mfdAt(yawDeg, pitchDeg, r = MFD.R) {
  const a = yawDeg * Math.PI / 180, b = pitchDeg * Math.PI / 180, hd = r * Math.cos(b), E = SEAT_EYE_LOCAL;
  return V(E.x - hd * Math.sin(a), E.y + r * Math.sin(b), E.z - hd * Math.cos(a));
}
// a value from a file that loads later (06j, 06l): null until that file has run (a const is out of reach before it)
function late(n) { try { return n === 'CMB' ? CMB : n === 'MODS' ? MODS : n === 'PIRS' ? PIRS : n === 'LOOT' ? LOOT : null; } catch (err) { return null; } }
function mfdKeyOn(slot, id) {
  const R = CK.mfd && CK.mfd[slot]; if (!R) return false;
  if (id.startsWith('pg:')) return R.page === id.split(':')[2];
  if (id.startsWith('cbPw:')) return late('CMB') && CMB.pw === id.slice(5);
  if (id === 'rd:range') return true;
  return false;
}

(function buildCockpit() {
  const g = CKROOT, D = (x, y, z) => V(x, y, z);   // built in the cockpit's own frame, carried to the bridge by CKROOT (02s)
  const bezM = std({ color: 0x1d1b18, metalness: .55, roughness: .5 }), keyM = std({ color: 0x2b2824, metalness: .4, roughness: .6 });   // Drake's dark gunmetal
  const look = (p, k = 1) => { const e = SEAT_EYE_LOCAL.clone().sub(p); return [Math.atan2(e.x, e.z) * k, -Math.atan2(e.y, Math.hypot(e.x, e.z))]; };
  // ---------- the four screens, after Drake's Cutter (Лёша's reference, 18.12) and rule К-5 of ПВ-031 ----------
  // Four MFDs of one size, each in its own slot: none over another, none over the middle of the glass, none over the
  // module panel. Left СВОЁ (state, cargo, radio), right ЦЕЛЬ (target, camera), the radar under the glass in the middle,
  // МОЩНОСТЬ low in the middle. More to show means another page on the same screen (‹ page › on its bottom bar), never a
  // screen over a screen. Amber on black as on Drake's MFDs. Text is small (rule К-4: a glance shows colour and bars, the
  // words are read by focusing the screen with F and the right button).
  CK.units = {}; CK.mfd = {};
  SH.mfd = []; CK.camLab = [];
  const lipM = std({ color: 0x2a2621, metalness: .6, roughness: .45 }), boltM = std({ color: 0x6e6658, metalness: .8, roughness: .35 });
  for (const slot of MFD_ORDER) {
    const [yaw, pitch] = MFD_SLOTS[slot], p = mfdAt(yaw, pitch), [ry, rx] = look(p);
    const u = new T.Group(); u.position.copy(p); u.rotation.set(rx, ry, 0, 'YXZ'); g.add(u);
    const W = MFD.W, H = MFD.H;
    // a chunky bezel with four bolts and a row of five keys under the glass, on a stub arm into the console (Drake's MFD box)
    box(W + .05, H + .075, .045, bezM, 0, -.012, -.028, u);
    box(W + .022, H + .05, .01, lipM, 0, -.012, -.007, u);
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(.008, .008, .006, boltM, sx * (W / 2 + .014), -.012 + sy * (H / 2 + .024), -.002, u);
    box(W * .6, .006, .006, glow(0xf29b38, 1.4), 0, H / 2 + .02, -.001, u);
    { const arm = box(.05, .14, .045, bezM, 0, -H / 2 - .09, -.05, u); arm.castShadow = false; }
    const keys = [];
    for (let i = 0; i < 5; i++) { const k = box(.03, .013, .012, keyM, -W / 2 + W * (i + .5) / 5, -H / 2 - .03, 0, u); keys.push(k); }
    const m = screen(u, W, H, MFD.px, Math.round(MFD.px * H / W), (c, w, h) => mfdGate(c, w, h, (c2, w2, h2) => drawMfd(slot, c2, w2, h2), slot === 'radar'), D(0, 0, .002), 0);
    m.userData.group = slot; m.userData.unit = u; u.userData.screenOf = m; m.material.color.setScalar(2.2); CK.scr.push(m);
    m.userData.pick = 'scr:' + slot;   // a click on the glass turns the page; F + the right button focuses it
    // the key captions: one thin strip under the glass, painted (one texture, one draw)
    const kc = screen(u, W, .014, 512, 34, (c, w, h) => { c.fillStyle = '#0a0705'; c.fillRect(0, 0, w, h); MFD_KEYS[slot].forEach((k, i) => { if (k) fitTxt(c, k[1], w * (i + .5) / 5, 4, w / 5 - 8, 24, mfdKeyOn(slot, k[0]) ? AMB.hi : AMB.lo, 700, FT, 18, 'center'); }); }, D(0, -H / 2 - .015, .003), 0);
    CK.camLab.push(kc);
    MFD_KEYS[slot].forEach((k, i) => { if (!k) return; const hit = box(.042, .03, .03, HM.off, keys[i].position.x, keys[i].position.y, .012, u); hit.userData.pick = k[0]; keys[i].userData.key = k[0]; });
    const rec = { u, m, keys, kc, page: MFD_PAGES[slot][0] };
    // the target screen carries the camera too: a second plane over the glass, shown on its КАМЕРА page
    if (slot === 'target') {
      const cm = new T.Mesh(new T.PlaneGeometry(W, H * .82), new T.MeshBasicMaterial({ color: 0x050708, toneMapped: false }));
      cm.position.set(0, H * .09, .0035); cm.visible = false; u.add(cm); cm.userData.unit = u; cm.userData.pick = 'camNext';
      SH.mfd.push(cm); rec.cam = cm;
    }
    CK.units[slot] = u; CK.mfd[slot] = rec;
  }
  // the old names other files read
  CK.ship = CK.mfd.self.m; CK.nav = CK.mfd.radar.m; CK.cargo = CK.mfd.power.m; CK.radio = CK.mfd.self.m;
  // a warm pool of light from each pair of screens onto the console under them
  CK.pools = [[25, 0xffb868], [-25, 0xffa850]].map(([yaw, c]) => { const l = new T.PointLight(c, 0, .9, 2); const p = mfdAt(yaw, -36); l.position.set(p.x * .9, p.y - .06, SEAT_EYE_LOCAL.z + (p.z - SEAT_EYE_LOCAL.z) * .8); g.add(l); return l; });
  // the console under them: a low shelf that continues the dash toward the pilot (the screens' arms go into it)
  { const shelfM = std({ color: 0x1f1c19, metalness: .55, roughness: .45 });
    const sh = slab(-.62, .62, 2.08, 2.15, -14.95, -14.36, shelfM); sh.castShadow = false;
    const ln = slab(-.58, .58, 2.075, 2.085, -14.37, -14.36, glow(0xffc77a, 1.2)); ln.castShadow = false; CK.lipLight = ln;
  }

  // ---------- the module panel, low on the right (rules К-5 and К-7) ----------
  // Big buttons with 3-5 letter names, lit when on, each press seen (the button goes in) and heard (a click). Nothing stands
  // between it and the eye: from the seat its centre lies 54 degrees to the right and 47 degrees down. It replaces the switch
  // strip and the weapons panel at the knee (ПВ-033: no knee panel on the first day).
  { const o = new T.Group(); o.position.copy(mfdAt(MPANEL.yaw, MPANEL.pitch, MPANEL.R)); const [ry, rx] = look(o.position); o.rotation.set(rx, ry, 0, 'YXZ'); g.add(o); CK.mpanel = o;
    box(MPANEL.W + .03, MPANEL.H + .03, .04, bezM, 0, 0, -.022, o);
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(.008, .008, .006, boltM, sx * (MPANEL.W / 2 + .006), sy * (MPANEL.H / 2 + .006), -.001, o);
    // the captions and the lit frames are painted on the face plate; the buttons are real boxes in front of it
    CK.mface = screen(o, MPANEL.W, MPANEL.H, 640, Math.round(640 * MPANEL.H / MPANEL.W), (c, w, h) => drawModPanel(c, w, h), D(0, 0, .0005), 0);
    CK.mface.material.color.setScalar(1.5);
    CK.mbtn = {};
    MPANEL.BTN.forEach(([id, name, col, row, i]) => {
      const x = -MPANEL.W / 2 + MPANEL.W * (i + .5) / 5, y = row ? -.026 : .03;
      if (id === 'comm' || id === 'power') {   // the ship's own props (02s): the dispatcher call and the guarded master switch
        const pr = SH.props[id]; o.add(pr); pr.position.set(x, y, .006); pr.rotation.set(Math.PI / 2, 0, 0); pr.scale.setScalar(.36);
        CK.mbtn[id] = { b: null, col }; return;
      }
      const b = box(.032, .028, .014, std({ color: 0x2b2622, metalness: .4, roughness: .55, emissive: new T.Color(col), emissiveIntensity: 0 }), x, y, .008, o);
      const hit = box(.039, .046, .05, HM.off, x, y, .02, o); hit.userData.pick = id;
      CK.mbtn[id] = { b, col, z: .008, on: -1 };
    });
    // the weapons button has a red flip cover, as the knee panel had (Misha's arming switch, now in reach)
    { const B = CK.mbtn.cbArm.b, cv = new T.Group(); cv.position.set(B.position.x, B.position.y + .017, .016); o.add(cv); CK.mbtn.cbArm.cover = cv;
      box(.038, .034, .008, new T.MeshStandardMaterial({ color: 0xc8322a, roughness: .45, transparent: true, opacity: .8 }), 0, -.018, .004, cv); }
  }

  // ---------- the stick on the right armrest, the throttle on the left, gloved hands on both ----------
  { const st = SH.seat, glove = std({ color: 0x2a2f33, roughness: .8 });
    const sb = cyl(.045, .055, .05, M.dark, 14, st); sb.position.set(.42, 1.02, -.34);
    CK.stick = new T.Group(); CK.stick.position.set(.42, 1.045, -.34); st.add(CK.stick);
    { const r = cyl(.014, .016, .15, HM.chrome, 10, CK.stick); r.position.y = .075; }
    box(.05, .11, .055, M.black, 0, .19, 0, CK.stick); box(.02, .02, .02, HM.red, 0, .25, -.02, CK.stick);
    CK.hands = [box(.075, .07, .1, glove, .0, .19, .045, CK.stick)];
    box(.1, .02, .26, keyM, -.42, 1.015, -.3, st);
    CK.thr = new T.Group(); CK.thr.position.set(-.42, 1.03, -.3); st.add(CK.thr);
    { const r = box(.02, .14, .02, HM.chrome, 0, .07, 0, CK.thr); r.castShadow = false; }
    box(.07, .05, .1, M.black, 0, .16, -.02, CK.thr); box(.03, .012, .03, glow(0xf0b22e, 1.5), 0, .19, -.04, CK.thr);
    CK.hands.push(box(.075, .07, .1, glove, 0, .165, .05, CK.thr));
  }

  // ---------- the holo projector on the dash and the overlay it throws ----------
  { const pj = new T.Group(); pj.position.set(0, 1.76, -15.58); g.add(pj);
    cyl(.09, .11, .05, bezM, 18, pj).position.y = .025;
    CK.lens = cyl(.05, .05, .012, glow(0x63d3d8, 2.4), 18, pj); CK.lens.position.y = .056;
    const hz = HOLO.Z - pj.position.z, hy = SEAT_EYE_LOCAL.y - pj.position.y - .056;
    const cg = new T.ConeGeometry(1, 1, 4, 1, true); cg.rotateY(Math.PI / 4); cg.translate(0, -.5, 0);
    CK.beam = new T.Mesh(cg, new T.MeshBasicMaterial({ color: 0x63d3d8, transparent: true, opacity: .012, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    CK.beam.position.set(0, .056, 0); const len = Math.hypot(hz, hy);
    CK.beam.scale.set(HOLO.W * .7, len, HOLO.H * .7); CK.beam.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, hy, hz).normalize()); pj.add(CK.beam);
    // drawn in a 1024x568 layout, stored at 768x426: three quarters of the pixels to upload, still sharp at the hologram's size on screen
    CK.holoTex = canvasTex(768, 426, (c, w, h) => { c.save(); c.scale(w / 1024, h / 568); drawHolo(c, 1024, 568); c.restore(); });
    CK.holo = new T.Mesh(new T.PlaneGeometry(HOLO.W, HOLO.H), new T.MeshBasicMaterial({ map: CK.holoTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide, opacity: .9 }));
    CK.holo.position.set(0, SEAT_EYE_LOCAL.y, HOLO.Z); CK.holo.renderOrder = 6; CK.holo.visible = false; g.add(CK.holo);
  }
})();

// ---------- the screens' keys and pages ----------
const LIFE_CK = {
  camNext() { const i = CAMK.indexOf(CK.camSel); CK.camSel = CAMK[(i + 1) % CAMK.length]; play('click'); camRelabel(); say('Камера: ' + (CK.camSel === 'auto' ? 'авто, по обстановке' : CAMV[CK.camSel].toLowerCase())); },
  ckLight() { CK.light = !CK.light; say(CK.light ? 'Свет в кабине' : 'Кабина в темноте: снаружи лучше видно'); },
  ckLand() { CK.land = !CK.land; say(CK.land ? 'Посадочные огни: авто у станций' : 'Посадочные огни выключены'); },
  'rd:range'() { CK.rdR = (CK.rdR + 1) % 3; play('click'); },
  tgtNext() { if (typeof cmbTarget === 'function') cmbTarget(true); },
};
for (const slot of MFD_ORDER) for (const pg of MFD_PAGES[slot]) LIFE_CK['pg:' + slot + ':' + pg] = () => mfdPage(slot, pg);
for (const slot of MFD_ORDER) LIFE_CK['scr:' + slot] = () => { const P2 = MFD_PAGES[slot], R = CK.mfd[slot]; CK.sel = slot; if (P2.length > 1) mfdPage(slot, P2[(P2.indexOf(R.page) + 1) % P2.length]); else play('click'); };
function mfdPage(slot, pg) {
  const R = CK.mfd[slot]; if (!R || R.page === pg) return; R.page = pg; play('click');
  if (R.cam) R.cam.visible = pg === 'cam';
  R.m.userData.tex.redraw(); R.kc.userData.tex.redraw();
}
// Left Alt + arrows picks a screen, Left Alt + Q / E turns its pages (Star Citizen 4.10.2, rule К-6)
function mfdKey(c) {
  if (!K.AltLeft || P.mode !== 'seat') return false;
  if (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'ArrowUp' || c === 'ArrowDown') {
    CK.sel = c === 'ArrowLeft' ? 'self' : c === 'ArrowRight' ? 'target' : c === 'ArrowUp' ? 'radar' : 'power'; play('click');
    for (const s of MFD_ORDER) CK.mfd[s].m.userData.tex.redraw(); return true;
  }
  if (c === 'KeyQ' || c === 'KeyE') { const P2 = MFD_PAGES[CK.sel], R = CK.mfd[CK.sel], j = P2.indexOf(R.page); mfdPage(CK.sel, P2[(j + (c === 'KeyE' ? 1 : P2.length - 1)) % P2.length]); return true; }
  return false;
}
function camRelabel() { for (const l of CK.camLab) l.userData.tex.redraw(); if (CK.mfd && CK.mfd.target) CK.mfd.target.m.userData.tex.redraw(); }
Object.assign(LIFE, LIFE_CK);
for (const slot of MFD_ORDER) for (const pg of MFD_PAGES[slot]) LIFE_NAME['pg:' + slot + ':' + pg] = () => 'Экран: ' + MFD_NAME[pg].toLowerCase();
for (const slot of MFD_ORDER) LIFE_NAME['scr:' + slot] = () => 'Экран «' + MFD_NAME[CK.mfd[slot].page].toLowerCase() + '»' + (MFD_PAGES[slot].length > 1 ? ': клик листает' : '') + ', ПКМ фокус';
Object.assign(LIFE_NAME, { camNext: () => 'Камера: следующий вид', 'rd:range': () => 'Радар: дальность', tgtNext: () => 'Следующая цель (T)',
  ckLight: () => CK.light ? 'Выключить свет в кабине' : 'Включить свет в кабине', ckLand: () => CK.land ? 'Посадочные огни: выключить' : 'Посадочные огни: включить' });

// ---------- drawing: every screen goes dark without power and shows the boot on the way up ----------
function mfdGate(c, w, h, draw, boot) {
  if (!S.power) { c.fillStyle = '#030303'; c.fillRect(0, 0, w, h); if ((now % 1.6) < .8) { c.fillStyle = '#5a1712'; c.fillRect(w - 22, 12, 9, 9); } return; }
  if (POWER.boot >= 0 && POWER.boot < 3) {
    c.fillStyle = AMB.bg; c.fillRect(0, 0, w, h);
    if (boot) {
      const L = ['К-12 · БОРТОВОЙ КОМПЬЮТЕР', 'реактор ......... 100 %', 'шина А, шина Б .. норма', 'жизнеобесп. ..... норма', 'связь, транспондер норма', 'камеры .......... норма', 'двигатели ...... прогрев'];
      const n = Math.floor(POWER.boot / 3 * (L.length + 1));
      for (let i = 0; i < Math.min(n, L.length); i++) txt(c, L[i], 16, 14 + i * 24, MFM, i === 0 ? AMB.hi : AMB.mid, 500, FM);
    } else { txt(c, 'К-12', w / 2 - 30, h / 2 - 20, 30, AMB.dim, 700); }
    c.fillStyle = AMB.mid; c.fillRect(16, h - 12, (w - 32) * clamp(POWER.boot / 3, 0, 1), 3);
    return;
  }
  c.fillStyle = AMB.bg; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(255,170,80,.018)'; c.fillRect(0, y, w, 1); }
  draw(c, w, h);
}
// the frame every page shares: corner ticks, the slot's small header on the left, a note on the right, and the bottom bar
// with ‹ PAGE › (Drake's «‹ SELF STATUS ›»); the screen picked by Left Alt + arrows has its bar lit
function mfdFrame(c, w, h, slot, page, note) {
  c.strokeStyle = AMB.lo; c.lineWidth = 2;
  for (const [x, y, sx, sy] of [[6, 6, 1, 1], [w - 6, 6, -1, 1], [6, h - 34, 1, -1], [w - 6, h - 34, -1, -1]]) { c.beginPath(); c.moveTo(x, y + sy * 16); c.lineTo(x, y); c.lineTo(x + sx * 16, y); c.stroke(); }
  txt(c, '// ' + ({ self: 'СВОЁ', radar: 'НАВ', target: 'ЦЕЛЬ', power: 'ПИТ' })[slot], 16, 12, MFL, AMB.mid, 600, FM);
  if (note) { c.textAlign = 'right'; txt(c, note + ' //', w - 16, 12, MFL, AMB.mid, 600, FM); c.textAlign = 'left'; }
  const sel = CK.sel === slot, n = MFD_PAGES[slot].length;
  c.fillStyle = sel ? '#3a2208' : '#1a0f05'; c.fillRect(0, h - 28, w, 28); c.fillStyle = sel ? AMB.mid : AMB.dim; c.fillRect(0, h - 28, w, 2);
  fitTxt(c, (n > 1 ? '‹  ' : '') + MFD_NAME[page] + (n > 1 ? '  ›' : ''), w / 2, h - 23, w - 40, MFM, sel ? AMB.hi : AMB.mid, 700, FT, MFL, 'center');
}
function drawMfd(slot, c, w, h) {
  const R = CK.mfd && CK.mfd[slot], page = R ? R.page : MFD_PAGES[slot][0];
  if (page === 'state') return mfdState(c, w, h);
  if (page === 'cargo') return mfdCargo(c, w, h);
  if (page === 'comms') return mfdComms(c, w, h);
  if (page === 'radar') return mfdRadar(c, w, h);
  if (page === 'target') return mfdTarget(c, w, h);
  if (page === 'cam') return mfdCam(c, w, h);
  if (page === 'power') return mfdPower(c, w, h);
}
// a bar with its label on the left and its value on the right, amber; red under a third
function mbar(c, x, y, w, k, lab, val, warnAt = .35) {
  const col = k < warnAt ? AMB.red : AMB.mid;
  txt(c, lab, x, y, MFL, AMB.hi, 600, FT);
  if (val !== undefined) { c.textAlign = 'right'; txt(c, val, x + w, y, MFL, col, 600, FM); c.textAlign = 'left'; }
  c.fillStyle = AMB.dim; c.fillRect(x, y + 20, w, 7); c.fillStyle = col; c.fillRect(x, y + 20, w * clamp(k, 0, 1), 7);
}
// the four number boxes under an outline, as Drake's «2133 2133 23 23»
function mboxes(c, x, y, w, vals) {
  const bw = (w - (vals.length - 1) * 8) / vals.length;
  vals.forEach(([v, bad], i) => { const X = x + i * (bw + 8); c.fillStyle = bad ? '#3a0f08' : '#2a1606'; c.fillRect(X, y, bw, 30); c.strokeStyle = bad ? AMB.red : AMB.mid; c.lineWidth = 2; c.strokeRect(X + 1, y + 1, bw - 2, 28); fitTxt(c, String(v), X + bw / 2, y + 6, bw - 8, MFM, bad ? AMB.red : AMB.hi, 700, FM, MFL, 'center'); });
}
// СВОЁ · СОСТОЯНИЕ: the ship from above in its shield ring, the hull and the modules, the ship's own states as pictograms
function mfdState(c, w, h) {
  const inC = late('CMB') && CMB.on;
  mfdFrame(c, w, h, 'self', 'state', S.clamped ? 'захваты' : inC ? 'бой' : 'полёт');
  const cx = 120, cy = 140, sh = inC ? CMB.shield / 100 : 1;
  // the shield ring: four faces, lit where the last bolts landed
  for (const [f, a] of [['f', -Math.PI / 2], ['r', 0], ['b', Math.PI / 2], ['l', Math.PI]]) {
    const fl = inC ? CMB.face[f] : 0;
    c.strokeStyle = fl > .05 ? AMB.ink : sh <= 0 ? AMB.dim : AMB.mid; c.lineWidth = 6 + fl * 4; c.beginPath(); c.arc(cx, cy, 86, a - .6, a + .6); c.stroke();
  }
  // the hull from above: nose up
  c.strokeStyle = AMB.hi; c.fillStyle = 'rgba(242,155,56,.16)'; c.lineWidth = 2.5; c.beginPath();
  for (const [x, y] of [[0, -62], [16, -40], [20, -10], [30, 0], [30, 40], [20, 56], [-20, 56], [-30, 40], [-30, 0], [-20, -10], [-16, -40]]) c.lineTo(cx + x, cy + y);
  c.closePath(); c.fill(); c.stroke();
  for (const e of [-1, 1]) { const k = clamp(SH.thr, 0, 1); c.fillStyle = S.power ? `rgba(255,196,110,${.3 + k * .7})` : AMB.dim; c.fillRect(cx + e * 34 - 4, cy + 30, 8, 26); }
  // the right column: shield, hull, then the five modules
  const X = 236, BW = w - X - 20;
  if (inC) { mbar(c, X, 40, BW, CMB.shield / 100, 'ЩИТ', Math.round(CMB.shield)); mbar(c, X, 78, BW, CMB.hull / 100, 'КОРПУС', Math.round(CMB.hull)); }
  else { mbar(c, X, 40, BW, S.power ? 1 : 0, 'ПИТАНИЕ', S.power ? 'есть' : 'нет'); mbar(c, X, 78, BW, 1 - SH.ramp, 'РАМПА', SH.ramp > .05 ? 'открыта' : 'закрыта', -1); }
  if (late('MODS')) MOD_KEYS.forEach((k, i) => {
    const m = MODS[k], y = 124 + i * 30;
    txt(c, m.short, X, y, MFL, m.h <= 0 ? AMB.red : AMB.hi, 600, FT);
    c.fillStyle = AMB.dim; c.fillRect(X + 64, y + 6, BW - 116, 7); c.fillStyle = m.h < .35 ? AMB.red : AMB.mid; c.fillRect(X + 64, y + 6, (BW - 116) * m.h, 7);
    c.textAlign = 'right'; txt(c, m.h <= 0 ? 'выбит' : Math.round(m.h * 100) + '%', w - 20, y, MFL, m.h <= 0 ? AMB.red : AMB.mid, 600, FM); c.textAlign = 'left';
  });
  // the boxes: speed, mass, cargo in the hold, the hull
  const sp = S.cor && S.cor.ph === 'travel' ? '—' : Math.round(SH.vel.length());
  mboxes(c, 20, h - 72, 196, [[sp + ' м/с'], [shipMass().toFixed(1).replace('.', ',') + ' т'], [PAL.filter(p => p.where === 'hold').length + '/2', S.clamped && !S.clear]]);
}
// СВОЁ · ГРУЗ: one card per container in the hold, number and state
function mfdCargo(c, w, h) {
  mfdFrame(c, w, h, 'self', 'cargo', shipMass().toFixed(1).replace('.', ',') + ' т');
  const cards = [];
  for (const p of PAL) if (p.where === 'hold') for (const x of p.cs) cards.push([x.id, x.broken ? 'вскрыт' : Math.round(x.cond * 100) + ' %', x.broken || x.cond < .6]);
  for (const b of BACK) if (b.where === 'hold') cards.push(['картриджи', 'обратный груз', false]);
  if (late('LOOT')) for (const l of LOOT) if (l.where === 'ours') cards.push([l.id, 'трофей', false]);
  if (!cards.length) txt(c, 'трюм пуст', 20, 48, MFM, AMB.lo, 600, FT);
  cards.slice(0, 6).forEach(([id, st, bad], i) => {
    const X = 20 + (i % 2) * ((w - 52) / 2 + 12), Y = 40 + Math.floor(i / 2) * 92, CW = (w - 52) / 2;
    c.fillStyle = bad ? '#3a0f08' : '#22130a'; c.fillRect(X, Y, CW, 80); c.fillStyle = bad ? AMB.red : AMB.mid; c.fillRect(X, Y, 5, 80);
    fitTxt(c, id, X + 16, Y + 12, CW - 24, MFB, AMB.hi, 700, FT, MFM); fitTxt(c, st, X + 16, Y + 48, CW - 24, MFM, bad ? AMB.red : AMB.mid, 600, FT, MFL);
  });
}
// СВОЁ · СВЯЗЬ: the radio log, newest at the bottom
function mfdComms(c, w, h) {
  mfdFrame(c, w, h, 'self', 'comms', '121,5');
  const lines = RLOG.slice(-9), rows = [], N = Math.floor((h - 80) / (MFL + 7));
  c.font = '500 ' + MFL + 'px ' + FT;
  for (let i = lines.length - 1; i >= 0 && rows.length < N; i--) {
    const ws = wrapPx(c, lines[i], w - 40);
    for (let j = ws.length - 1; j >= 0 && rows.length < N; j--) rows.unshift([ws[j], i === lines.length - 1 ? AMB.ink : AMB.mid]);
  }
  rows.forEach(([s2, col], i) => txt(c, s2, 20, 40 + i * (MFL + 7), MFL, col, 500, FT));
  if (!lines.length) txt(c, 'эфир пуст', 20, 44, MFM, AMB.lo, 500, FT);
}
// НАВ · РАДАР: the scope (heading up), the target, the corridor; three ranges on its key
const RD_R = [1500, 12000, 50000];
function mfdRadar(c, w, h) {
  const t = navTarget(), cs = corridorState(), range = RD_R[CK.rdR];
  mfdFrame(c, w, h, 'radar', 'radar', range >= 1e4 ? range / 1000 + ' км' : range + ' м');
  const cx = 150, cy = 182, Rr = 128, qi = SHIP.quaternion.clone().invert();
  c.strokeStyle = AMB.dim; c.lineWidth = 2;
  for (const k of [1, .66, .33]) { c.beginPath(); c.arc(cx, cy, Rr * k, 0, 7); c.stroke(); }
  c.beginPath(); c.moveTo(cx - Rr, cy); c.lineTo(cx + Rr, cy); c.moveTo(cx, cy - Rr); c.lineTo(cx, cy + Rr); c.stroke();
  const blip = (p, col, shape) => {
    const d = p.clone().sub(SHIP.position).applyQuaternion(qi); let x = d.x / range * Rr, y = d.z / range * Rr; const L = Math.hypot(x, y);
    const edge = L > Rr; if (edge) { x *= Rr / L; y *= Rr / L; }
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 2;
    if (shape === 'd') { c.beginPath(); c.moveTo(cx + x, cy + y - 7); c.lineTo(cx + x + 7, cy + y); c.lineTo(cx + x, cy + y + 7); c.lineTo(cx + x - 7, cy + y); c.closePath(); edge ? c.stroke() : c.fill(); }
    else { c.beginPath(); c.arc(cx + x, cy + y, 5, 0, 7); edge ? c.stroke() : c.fill(); }
  };
  blip(V(0, 9, 0), AMB.mid); blip(PORT_AT, AMB.mid);
  if (late('PIRS')) for (const p of PIRS) if (p.g.visible && p.st !== 'gone') blip(p.pos, p.st === 'disabled' ? AMB.lo : AMB.red, 'o');
  if (t) blip(t.at, AMB.hi, 'd');
  c.fillStyle = AMB.ink; c.beginPath(); c.moveTo(cx, cy - 9); c.lineTo(cx + 6, cy + 6); c.lineTo(cx - 6, cy + 6); c.closePath(); c.fill();
  const X = 300, CW = w - X - 20;
  fitTxt(c, t ? t.name : 'цели нет', X, 44, CW, MFM, t ? AMB.ink : AMB.lo, 600, FT, MFL);
  if (t) { const d = t.at.distanceTo(SHIP.position); fitTxt(c, d > 2000 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', X, 70, CW, MFB, AMB.hi, 700, FM, MFM); }
  const sp = SH.vel.length();
  fitTxt(c, (S.cor && S.cor.ph === 'travel' ? '—' : sp.toFixed(sp < 10 ? 1 : 0).replace('.', ',')) + ' м/с', X, 112, CW, MFM, AMB.mid, 600, FM, MFL);
  if (S.interdict) { fitTxt(c, 'ПЕРЕХВАТ', X, 146, CW, MFM, AMB.red, 700, FT, MFL); c.fillStyle = AMB.red; c.fillRect(X, 172, CW * S.interdict.charge, 6); }
  else if (S.cor || S.beam) fitTxt(c, S.cor ? 'коридор' : 'луч', X, 146, CW, MFM, AMB.hi, 600, FT, MFL);
}
// ЦЕЛЬ · ЦЕЛЬ: the target in a frame with its shield, hull and engine, or Drake's empty «NO TARGET» frame
function mfdTarget(c, w, h) {
  const t = late('CMB') ? CMB.tgt : null, live = t && pirAlive(t);
  mfdFrame(c, w, h, 'target', 'target', live ? (t.st === 'disabled' ? 'дрейф' : 'захват') : '');
  if (!live) {
    c.strokeStyle = AMB.lo; c.lineWidth = 2; c.strokeRect(w / 2 - 110, h / 2 - 54, 220, 70);
    fitTxt(c, 'НЕТ ЦЕЛИ', w / 2, h / 2 - 32, 200, MFM, AMB.mid, 700, FT, MFL, 'center'); return;
  }
  const d = t.pos.distanceTo(SHIP.position);
  fitTxt(c, t.name, 20, 40, w - 160, MFB, AMB.red, 700, FT, MFM);
  c.textAlign = 'right'; txt(c, d > 1500 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', w - 20, 44, MFM, AMB.hi, 600, FM); c.textAlign = 'left';
  // a box outline of the target, turned as it is turned to us
  const cx = 110, cy = 170; c.strokeStyle = AMB.mid; c.lineWidth = 2;
  const q = SHIP.quaternion.clone().invert().multiply(t.g.quaternion), sz = t.r * 4;
  const pts = [[-1, -.5, -2], [1, -.5, -2], [1, .5, -2], [-1, .5, -2], [-1, -.5, 2], [1, -.5, 2], [1, .5, 2], [-1, .5, 2]].map(([x, y, z]) => { const v = V(x, y, z).multiplyScalar(sz).applyQuaternion(q); return [cx + v.x * 1.3, cy - v.y * 1.3 + v.z * .35]; });
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) { c.beginPath(); c.moveTo(pts[a][0], pts[a][1]); c.lineTo(pts[b][0], pts[b][1]); c.stroke(); }
  const X = 230, BW = w - X - 20;
  mbar(c, X, 92, BW, t.sh / t.sh0, 'ЩИТ', Math.round(t.sh));
  mbar(c, X, 134, BW, (t.hp - t.hp0 * .2) / (t.hp0 * .8), 'КОРПУС', Math.max(0, Math.round((t.hp - t.hp0 * .2) / (t.hp0 * .8) * 100)) + '%');
  mbar(c, X, 176, BW, t.sys / t.sys0, 'ДВИГАТЕЛЬ', Math.round(t.sys / t.sys0 * 100) + '%');
  mboxes(c, 20, h - 72, w - 40, [[Math.round(t.sh)], [Math.max(0, Math.round(t.hp))], [Math.round(t.sys)], [Math.round(d)]]);
}
// ЦЕЛЬ · КАМЕРА: the camera plane covers the glass above the bar; the canvas gives the view's name in its corner
function mfdCam(c, w, h) {
  mfdFrame(c, w, h, 'target', 'cam', CAMV[camFeed()] + (CK.camSel === 'auto' ? ' · авто' : ''));
}
// ПИТ · МОЩНОСТЬ: three columns of four pips, the preset, the guns' state and heat (ПВ-033 Б-7)
function mfdPower(c, w, h) {
  const C = late('CMB');
  mfdFrame(c, w, h, 'power', 'power', C ? PW_NAME[C.pw] : '');
  if (!C) return;
  [['w', 'ОРУЖ'], ['s', 'ЩИТ'], ['e', 'ДВИГ']].forEach(([k, n], i) => {
    const X = 40 + i * 110, on = C.pip[k];
    for (let j = 0; j < 4; j++) { c.fillStyle = j < on ? AMB.hi : AMB.dim; c.fillRect(X, 190 - j * 36, 70, 28); }
    fitTxt(c, n, X + 35, 222, 100, MFM, on ? AMB.hi : AMB.lo, 700, FT, MFL, 'center');
  });
  const X = 372, BW = w - X - 20;
  txt(c, 'ОРУЖИЕ', X, 50, MFL, AMB.mid, 600, FT);
  fitTxt(c, !C.armed ? 'ПРЕДОХР.' : C.pip.w <= 0 ? 'НЕТ ПИТ.' : C.hot ? 'ПЕРЕГРЕВ' : 'БОЕВОЕ', X, 72, BW, MFM, C.armed && C.pip.w > 0 ? AMB.red : AMB.hi, 700, FT, MFL);
  mbar(c, X, 110, BW, C.heat, 'НАГРЕВ', Math.round(C.heat * 100) + '%', -1);
  txt(c, 'P · ОРУЖ', X, 160, MFL, AMB.lo, 600, FM); txt(c, '1 2 3 · 4', X, 184, MFL, AMB.lo, 600, FM);
}
// the module panel's face: a caption under each button, a lit frame round each one that is on
function drawModPanel(c, w, h) {
  c.fillStyle = '#16130f'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(0, 0, w, 3);
  const px = x => (x + MPANEL.W / 2) / MPANEL.W * w, py = y => (MPANEL.H / 2 - y) / MPANEL.H * h;
  for (const [id, name, col, row, i] of MPANEL.BTN) {
    const x = -MPANEL.W / 2 + MPANEL.W * (i + .5) / 5, y = row ? -.026 : .03, on = mpOn(id);
    c.strokeStyle = on ? col : '#3a3530'; c.lineWidth = on ? 4 : 2;
    c.strokeRect(px(x - .0185), py(y + .018), .037 / MPANEL.W * w, .036 / MPANEL.H * h);
    fitTxt(c, name, px(x), py(y - .019) + 3, .04 / MPANEL.W * w, 28, on ? col : '#b8ab98', 700, FT, 16, 'center');
  }
}
function mpOn(id) {
  const C = late('CMB');
  if (id === 'ckLight') return CK.light; if (id === 'ckLand') return CK.land; if (id === 'power') return S.power;
  if (id === 'comm') return S.clamped && !S.clear && S.power;
  if (!C) return false;
  if (id === 'cbArm') return C.armed; if (id === 'cbDrop') return !!C.dropArm || (C.on && C.ph !== 'over');
  if (id.startsWith('cbPw:')) return C.pw === id.slice(5);
  return false;
}
// the buttons light from the state and go in when pressed (a 0.12 s travel); the face is redrawn only when a light changes
function mpTick(dt) {
  if (!CK.mbtn) return;
  // once, after every file has added its actions: a press on a panel button travels and clicks before the action runs
  if (!CK.mwrap) { CK.mwrap = true; for (const [id] of MPANEL.BTN) { const f = LIFE[id]; if (f && CK.mbtn[id].b) LIFE[id] = (...a) => { mpPress(id); return f(...a); }; } }
  let key = '';
  for (const id in CK.mbtn) {
    const B = CK.mbtn[id], on = mpOn(id); key += on ? 1 : 0;
    if (!B.b) continue;
    B.press = Math.max(0, (B.press || 0) - dt / .12);
    B.b.position.z = B.z - .006 * Math.sin(Math.min(1, B.press) * Math.PI);
    B.b.material.emissiveIntensity = on && S.power ? 1.6 : 0;
  }
  if (CK.mbtn.cbArm.cover) CK.mbtn.cbArm.cover.rotation.x = lerp(CK.mbtn.cbArm.cover.rotation.x, late('CMB') && (CMB.guard || CMB.armed) ? -1.9 : 0, 1 - Math.exp(-dt * 18));
  if (key !== CK.mkey) { CK.mkey = key; CK.mface.userData.tex.redraw(); }
}
// a press on the panel: the button travels and clicks, then its action runs
function mpPress(id) { const B = CK.mbtn && CK.mbtn[id]; if (B && B.b) { B.press = 1; play('click'); } }
function wrapPx(c, s, maxW) { const o = []; let l = ''; for (const wd of s.split(' ')) { const t = l ? l + ' ' + wd : wd; if (l && c.measureText(t).width > maxW) { o.push(l); l = wd; } else l = t; } if (l) o.push(l); return o; }

// ---------- three ways to look (rules К-1…К-4) ----------
// Flight: the mouse is the stick. Free look: the right button held or Z toggled; the mouse turns only the head, ±110° to
// the sides, 60° up, 70° down. Interaction: F held in flight; a cursor moves inside 60 % of the frame and turns the head
// when it reaches the edge; what is in arm's reach under it lights up; the left button presses, the wheel zooms the eye
// (field of view 36° → 23° → 14° vertical, that is 60 → 40 → 25° across a 16:9 frame), the right button focuses on what is
// under the cursor (a screen then fills 70 % of the frame). In both modes the ship keeps its course and thrust. Let go and
// the eye comes back to the nose in a quarter second.
const CKV = { z: false, cx: 0, cy: 0, zoom: 0, focus: null, box: null, was: false, fov0: 62 };
const ZOOM_V = [0, 36, 23.1, 14.2], LOOK_LIM = { yaw: 110 * Math.PI / 180, up: 60 * Math.PI / 180, down: -70 * Math.PI / 180 };
function fMode() { return P.mode === 'seat' && flying() && !!K.KeyF; }
function freeLook() { return P.mode === 'seat' && !!(CKV.z || CK.rmb || fMode()); }   // the head is free in both
// the mouse in the seat: the stick, the head, or the cursor
function seatMouse(mx, my) {
  if (fMode()) {
    CKV.focus = null;
    const k = .0016 * (CKV.zoom ? ZOOM_V[CKV.zoom] / CKV.fov0 : 1);
    CKV.cx += mx * k * 1.2; CKV.cy -= my * k * 1.2;
    // the cursor stops at 60 % of the frame; past it the head turns
    const L = .6, ox = CKV.cx - clamp(CKV.cx, -L, L), oy = CKV.cy - clamp(CKV.cy, -L, L);
    CKV.cx = clamp(CKV.cx, -L, L); CKV.cy = clamp(CKV.cy, -L, L);
    if (ox || oy) headTurn(-ox * 1.6, oy * 1.0);
    return true;
  }
  if (freeLook()) { headTurn(-mx * .0022, -my * .0022); return true; }
  if (P.mode === 'seat' && !flying()) { headTurn(-mx * .0022, -my * .0022); return true; }   // on the clamps the head is free
  return false;
}
function headTurn(dy, dp) { P.look.yaw = clamp(P.look.yaw + dy, -LOOK_LIM.yaw, LOOK_LIM.yaw); P.look.pitch = clamp(P.look.pitch + dp, LOOK_LIM.down, LOOK_LIM.up); }
// the wheel in F: zoom by steps
function seatWheel(dy) { if (!fMode()) return false; CKV.zoom = clamp(CKV.zoom + (dy > 0 ? -1 : 1), 0, ZOOM_V.length - 1); play('click'); return true; }
// the right button in F: focus on what is under the cursor
function seatFocus() {
  if (!fMode()) return false;
  const f = pickUnder(); if (!f) return true;
  let o = f.obj; for (let p = o; p; p = p.parent) if (p.userData.screenOf || p === CK.mpanel) { o = p.userData.screenOf || p; break; }
  CKV.focus = o; CKV.cx = CKV.cy = 0; play('click'); return true;
}
// per frame, from placeCamera: where the head goes and how wide the eye is
function seatView(dt) {
  const f = fMode();
  if (CKV.focus && f) {
    // turn to the object; zoom so it fills 70 % of the frame's height
    const c = new T.Box3().setFromObject(CKV.focus), ctr = c.getCenter(V()), sz = c.getSize(V()).length() * .62;
    const e = CKROOT.worldToLocal(ctr.clone()).sub(SEAT_EYE_LOCAL), d = e.length();
    const wy = Math.atan2(-e.x, -e.z), wp = Math.atan2(e.y, Math.hypot(e.x, e.z));
    P.look.yaw = lerp(P.look.yaw, wy, 1 - Math.exp(-dt * 14)); P.look.pitch = lerp(P.look.pitch, wp, 1 - Math.exp(-dt * 14));
    CKV.fovT = clamp(2 * Math.atan(sz / .7 / 2 / d) * 180 / Math.PI, 10, CKV.fov0);
  } else {
    if (!f) CKV.focus = null;
    CKV.fovT = f && CKV.zoom ? ZOOM_V[CKV.zoom] : CKV.fov0;
  }
  if (!f) { CKV.zoom = 0; CKV.cx = lerp(CKV.cx, 0, 1 - Math.exp(-dt * 14)); CKV.cy = lerp(CKV.cy, 0, 1 - Math.exp(-dt * 14)); }
  // the eye's width: 0.2 s from one step to the next
  if (Math.abs(camera.fov - CKV.fovT) > .01) { camera.fov = lerp(camera.fov, CKV.fovT, 1 - Math.exp(-dt * 16)); if (Math.abs(camera.fov - CKV.fovT) < .02) camera.fov = CKV.fovT; camera.updateProjectionMatrix(); }
  // back to the nose in a quarter second once nothing holds the head (flight only: on the clamps the head stays where it is)
  if (flying() && !freeLook()) { const k = 1 - Math.exp(-dt * 12); P.look.yaw = lerp(P.look.yaw, 0, k); P.look.pitch = lerp(P.look.pitch, SEAT_REST, k); }
  // the cursor on the screen and the box round what it would press
  if (!TEST) {
    const cr = $('cross'), on = f;
    if (on !== CKV.was) { CKV.was = on; cr.classList.toggle('fcur', on); if (!on) { cr.style.left = ''; cr.style.top = ''; } }
    if (on) { cr.style.left = (50 + CKV.cx * 50) + '%'; cr.style.top = (50 - CKV.cy * 50) + '%'; }
    const fo = $('focus'); if (on) { fo.style.left = (50 + CKV.cx * 50) + '%'; fo.style.top = 'calc(' + (50 - CKV.cy * 50) + '% + 22px)'; } else if (fo.style.left) { fo.style.left = ''; fo.style.top = ''; }
  }
  if (!CKV.box) { CKV.box = new T.Box3Helper(new T.Box3(), new T.Color(0xffc46e)); CKV.box.material.depthTest = false; CKV.box.material.transparent = true; CKV.box.renderOrder = 998; CKV.box.visible = false; scene.add(CKV.box); }
  const hl = f && FOCUS && FOCUS.obj ? FOCUS.obj : null;
  CKV.box.visible = !!hl;
  if (hl) { CKV.box.box.setFromObject(hl); CKV.box.box.expandByScalar(.004); }
}

// ---------- the hologram ----------
const _hv = V(), _hq = new T.Quaternion();
function holoPt(dirLocal) {     // a ship-local direction from the eye onto the projected plane, in canvas pixels
  if (dirLocal.z > -.02) return null;
  const k = (HOLO.Z - SEAT_EYE_LOCAL.z) / dirLocal.z;
  return [512 + dirLocal.x * k / HOLO.W * 1024, 284 - dirLocal.y * k / HOLO.H * 568];
}
// the hologram: four elements only, all big enough to read at a glance (the Dead Space rule: the interface lives in the world,
// so it must stay sparse). 1) the status line on top: the radio while someone speaks, else the task. 2) the reticle: the nose
// and the velocity ring. 3) the target diamond with its distance. 4) the speed block on the left (speed, vertical speed).
// Text is fitted with measureText and never drops under HF px on this 1024-wide canvas (see the note over MF).
function fitTxt(c, s, x, y, maxW, size, col, wt = 600, font = FT, min = 40, align = 'left') {
  let f = size; c.font = wt + ' ' + f + 'px ' + font;
  while (f > min && c.measureText(s).width > maxW) { f -= 2; c.font = wt + ' ' + f + 'px ' + font; }
  if (c.measureText(s).width > maxW) { const n = Math.max(4, Math.floor(s.length * maxW / c.measureText(s).width) - 1); s = s.slice(0, n) + '…'; }
  c.fillStyle = col; c.textBaseline = 'top'; c.textAlign = align; c.fillText(s, x, y); c.textAlign = 'left'; return f;
}
function holoStatus() {
  if (COMMS.cur) return { s: WHO[COMMS.cur.who] + ': ' + COMMS.cur.text, col: '#f0b22e' };
  if (S.interdict) return cmbHolo();
  if (S.beam) return { s: 'ЛУЧ ПОРТА ВЕДЁТ · руки с ручки', col: '#7fd8a0' };
  const o = objective(); return { s: o.t, col: '#63d3d8' };
}
// what the hologram shows, rounded to what can be seen: equal keys draw equal frames
function holoKey() {
  let st; try { st = holoStatus(); } catch (err) { st = { s: '' }; }
  const q = SHIP.quaternion.clone().invert(), lv = SH.vel.clone().applyQuaternion(q), t = navTarget();
  const d = t ? t.at.clone().sub(SHIP.localToWorld(SEAT_EYE.clone())).applyQuaternion(q).normalize() : null;
  const r = (x, k = 100) => Math.round(x * k);
  return [st.s, st.col, cmbOn(), S.clamped, S.cor && S.cor.ph, r(lv.x, 4), r(lv.y, 4), r(lv.z, 4), t ? Math.round(t.at.distanceTo(SHIP.position)) : '', d ? [r(d.x), r(d.y), r(d.z)].join() : '', S.where].join('|');
}
function drawHolo(c, w, h) {
  c.clearRect(0, 0, w, h);
  const A = '#63d3d8', Am = 'rgba(99,211,216,.6)', Y = '#f0b22e';
  // in a fight the visor (06j) carries the radio as its own band low in the frame: the holo's line would sit on top of it
  if (cmbOn()) return;
  // 1) the status line: two rows at most, on a dark cut-out so nothing crosses the letters
  { let st; try { st = holoStatus(); } catch (err) { st = { s: '', col: A }; }   // the first draw runs while the HUD module is still loading
    c.font = '600 ' + HF + 'px ' + FT; const words = st.s.split(' '), rows = []; let l = '';
    for (const wd of words) { const t = l ? l + ' ' + wd : wd; if (c.measureText(t).width > 940 && l) { rows.push(l); l = wd; } else l = t; } rows.push(l);
    const n = Math.min(2, rows.length); c.fillStyle = 'rgba(4,10,14,.55)'; c.fillRect(24, 14, 976, 20 + n * (HF + 8));
    for (let i = 0; i < n; i++) fitTxt(c, rows[i] + (i === 1 && rows.length > 2 ? '…' : ''), 512, 24 + i * (HF + 8), 960, HF, st.col, 600, FT, HF, 'center'); }
  if (cmbOn()) return;   // in a fight the visor (06j) carries the brackets, the lead and the bars: the holo keeps only its status line
  const qi = SHIP.quaternion.clone().invert();
  if (S.clamped) {   // on the clamps: only the ship's state and the reticle
    fitTxt(c, 'К-12 · НА ЗАХВАТАХ', 512, 300, 900, HF, A, 700, FM, HF, 'center');
    c.strokeStyle = A; c.lineWidth = 4; c.beginPath(); c.moveTo(512 - 34, 240); c.lineTo(512 + 34, 240); c.moveTo(512, 240 - 34); c.lineTo(512, 240 + 34); c.stroke();
    return;
  }
  // 2) the reticle: the nose, and the velocity ring where the ship is really going
  c.strokeStyle = A; c.lineWidth = 4; c.beginPath(); c.moveTo(512 - 40, 284); c.lineTo(512 - 14, 284); c.moveTo(512 + 14, 284); c.lineTo(512 + 40, 284); c.moveTo(512, 284 - 14); c.lineTo(512, 284 - 30); c.stroke();
  const lv = _hv.copy(SH.vel).applyQuaternion(qi);
  if (lv.length() > .8) {
    const p = holoPt(lv.clone().normalize());
    if (p && Math.abs(p[0] - 512) < 480 && Math.abs(p[1] - 284) < 230) { c.lineWidth = 3; c.beginPath(); c.arc(p[0], p[1], 14, 0, 7); c.moveTo(p[0] - 28, p[1]); c.lineTo(p[0] - 14, p[1]); c.moveTo(p[0] + 14, p[1]); c.lineTo(p[0] + 28, p[1]); c.moveTo(p[0], p[1] - 14); c.lineTo(p[0], p[1] - 26); c.stroke(); }
    else if (lv.z > 0) fitTxt(c, 'ЗАДНИЙ ХОД', 512, 330, 520, HF, Y, 700, FT, HF, 'center');
  }
  // 3) the target: a diamond on it with its distance, or an arrow on the edge
  const t = navTarget();
  if (t) {
    const d = t.at.clone().sub(SHIP.localToWorld(SEAT_EYE.clone())).applyQuaternion(qi), dist = t.at.distanceTo(SHIP.position);
    const p = holoPt(d.clone().normalize()), dt = dist > 2000 ? (dist / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(dist) + ' м';
    c.strokeStyle = Y; c.fillStyle = Y; c.lineWidth = 4;
    if (p && Math.abs(p[0] - 512) < 420 && Math.abs(p[1] - 284) < 200) {
      c.beginPath(); c.moveTo(p[0], p[1] - 20); c.lineTo(p[0] + 20, p[1]); c.lineTo(p[0], p[1] + 20); c.lineTo(p[0] - 20, p[1]); c.closePath(); c.stroke();
      fitTxt(c, dt, p[0] + 28, p[1] - 30, 320, HF, Y, 700, FM, HF);
    } else {
      const a = Math.atan2(-d.y, d.x), ex = 512 + Math.cos(a) * 300, ey = 300 + Math.sin(a) * 150;
      c.save(); c.translate(ex, ey); c.rotate(a); c.beginPath(); c.moveTo(24, 0); c.lineTo(-12, -16); c.lineTo(-12, 16); c.closePath(); c.fill(); c.restore();
      fitTxt(c, dt, ex, ey + 24, 320, HF, Y, 700, FM, HF, 'center');
    }
  }
  // 4) the speed block: speed in big digits, vertical speed under it (amber near a pad when it is fast)
  const sp = S.cor && S.cor.ph === 'travel' ? '—' : SH.vel.length().toFixed(0);
  c.fillStyle = 'rgba(4,10,14,.5)'; c.fillRect(24, 360, 300, 190);
  fitTxt(c, sp + ' м/с', 40, 370, 270, Math.round(HF * 1.3), A, 700, FM, HF);
  const vy = (lv.y >= 0 ? '↑ ' : '↓ ') + Math.abs(lv.y).toFixed(1).replace('.', ',');
  fitTxt(c, vy, 40, 456, 270, HF, Math.abs(lv.y) > 4 && S.where !== 'space' ? Y : Am, 600, FM, HF);
}

// ---------- per frame: moving parts, redraws, the overlay, the lean ----------
function cockpitTick(dt) {
  CK.t += dt;
  const seat = P.mode === 'seat', near = seat || camera.position.distanceTo(SHIP.localToWorld(V(0, 2.5, -14).add(CK_OFF))) < 6;
  // stick and throttle follow the input; the gloves only exist with a pilot in the seat
  CK.stick.rotation.set(-STICK.y * .32, 0, -STICK.x * .32);
  CK.thr.rotation.x = .35 - clamp(SH.thr, 0, 1) * .75;
  for (const hnd of CK.hands) hnd.visible = seat;
  { const k = S.power ? clamp(POWER.k, 0, 1) : 0; CK.pools.forEach(l => { l.intensity = 4.2 * k; }); }
  mpTick(dt);
  CK.lens.material.color.set(S.power ? 0x63d3d8 : 0x0c1416).multiplyScalar(S.power ? 2 + Math.sin(CK.t * 9) * .3 : 1);
  // the hologram: on with power once the computer is up, only with someone in the seat
  const on = seat && S.power && POWER.k > .95 && !FOOT.wristOn;   // the wristband's panel (06n) takes its place while it is up
  CK.holo.visible = on; CK.beam.visible = on;
  if (on) {
    { const k = CK.t * 7.3; CK.holo.material.opacity = .84 + .05 * Math.sin(k) * Math.sin(k * 2.71) - (Math.sin(CK.t * .9) > .995 ? .35 : 0); }   // flicker from game time: the same tick gives the same frame
    if ((CK.ts -= dt) <= 0) { CK.ts = .05; const k = holoKey(); if (k !== CK.holoK) { CK.holoK = k; CK.holoTex.redraw(); } }   // redrawn only when what it shows has changed
  }
  // the screens: the radar and the target often, the others less often, nothing when nobody's near
  if (near && (CK.tr = (CK.tr || 0) - dt) <= 0) {
    CK.tr = .12; CK.n = (CK.n || 0) + 1;
    CK.mfd.radar.m.userData.tex.redraw(); CK.mfd.target.m.userData.tex.redraw();
    if (CK.n % 2 === 0 || cmbOn()) { CK.mfd.self.m.userData.tex.redraw(); CK.mfd.power.m.userData.tex.redraw(); }
  }
  const f = camFeed();
  if (f !== CK.feed) { CK.feed = f; CK.mfd.target.m.userData.tex.redraw(); }
  // the lean: the body lags behind the ship's acceleration, a few centimetres
  const lv = SH.vel.clone().applyQuaternion(SHIP.quaternion.clone().invert());
  if (CK.pv && dt > 0 && seat && !S.clamped) {
    const a = lv.clone().sub(CK.pv).divideScalar(dt);
    const want = V(clamp(-a.x * .004, -.05, .05), clamp(-a.y * .003, -.04, .04), clamp(-a.z * .003, -.05, .05));
    CK.lean.lerp(want, 1 - Math.exp(-dt * 4));
  } else CK.lean.multiplyScalar(Math.exp(-dt * 4));
  CK.pv = lv;
}

// ---------- toggle snap: the lever holds against the detent, then snaps over and bounces back 8% ----------
// 90 ms in all; it passes the middle at ~37 ms, and the click is scheduled for exactly that moment
const SW_T = .09, SW_P = 2.25, SW_C = 1.5;
function swCurve(x) { x = Math.pow(clamp(x, 0, 1), SW_P); return 1 + (SW_C + 1) * (x - 1) ** 3 + SW_C * (x - 1) ** 2; }
const SW_MID = (() => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (swCurve(m) < .5) lo = m; else hi = m; } return hi * SW_T; })();
function swFlip(s, to, sound) {
  if (!s) return;
  s.from = s.k; s.to = to; s.t0 = now * 1000;
  if (sound) play('switch', s.lev.getWorldPosition(V()), SW_MID);
}
function swAt(s, ms) { if (s.t0 === undefined) return s.k; const u = swCurve((ms - s.t0) / 1000 / SW_T); return s.from + (s.to - s.from) * u; }
// ================= the hand tractor beam: the second way to move a platform, next to the dock arm and the cart =================
// G puts the emitter in the right hand. Aim at a platform, click: it lifts and floats where you look, heavier ones lag.
// The wheel pulls it in or pushes it out. While it hangs in the beam it turns see-through, so it never hides the view.
// A green outline shows where it will land: a hold row, the port lift, the hub rack; in the Ковш hangar also bare floor.
const TB = { on: false, load: null, from: null, d: 4.5, pos: V(), vel: V(), aim: null, spot: null, focus: null, used: { hub: false, port: false }, saved: [] };
const TBG = {};
{
  // the emitter in the right hand
  const g = new T.Group(); g.position.set(.25, -.24, -.48); g.visible = false; camera.add(g); TBG.hand = g;
  // the emitter and the glove holding it: capsules and tori only, no boxes this close to the eye
  const cap = (r, l, m, x, y, z, rx = 0, ry = 0, rz = 0, par = g) => { const o = new T.Mesh(new T.CapsuleGeometry(r, l, 4, 10), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); par.add(o); return o; };
  const glove = new T.MeshStandardMaterial({ color: 0x2a2f35, roughness: .75, metalness: .05 });
  const knuck = new T.MeshStandardMaterial({ color: 0x3b4148, roughness: .5, metalness: .3 });
  const kick = new T.Group(); g.add(kick); TBG.kick = kick;   // everything that recoils
  cap(.034, .13, M.dark, 0, 0, -.01, Math.PI / 2, 0, 0, kick);                    // barrel
  cap(.026, .05, M.steel, 0, .028, .06, Math.PI / 2, 0, 0, kick);                 // rear cap
  const grip = cap(.022, .07, new T.MeshStandardMaterial({ color: 0x15191d, roughness: .8 }), 0, -.075, .05, -.25, 0, 0, kick);
  // the coil: three windings that warm up while the beam holds a load
  TBG.coilM = new T.MeshBasicMaterial({ color: 0xf0b22e });
  for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.TorusGeometry(.037, .006, 6, 18), TBG.coilM); c.position.z = -.035 - i * .022; kick.add(c); }
  const ring = new T.Mesh(new T.TorusGeometry(.04, .008, 8, 20), glow(0xf0b22e, 2.4)); ring.position.z = -.1; kick.add(ring); TBG.ring = ring;
  // the glove: palm round the grip, four fingers curled under the barrel, thumb along its side
  const palm = cap(.03, .035, glove, .012, -.08, .075, -.25, 0, .2, kick);
  for (let i = 0; i < 4; i++) cap(.0105, .028, i % 2 ? glove : knuck, -.016, -.045 - i * .021, .03 - i * .004, 0, 0, Math.PI / 2 - .15, kick);
  cap(.011, .04, glove, -.03, -.005, .045, Math.PI / 2 - .3, 0, 0, kick);
  cap(.04, .07, glove, .03, -.14, .14, -.6, 0, .25, kick);   // wrist and cuff
  const tip = new T.Object3D(); tip.position.z = -.12; kick.add(tip); TBG.tip = tip;
  // the beam itself: a hot core and a soft sleeve, stretched from the tip to the load every frame
  const add = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false });
  const geo = new T.CylinderGeometry(1, 1, 1, 10, 1, true); geo.translate(0, .5, 0); geo.rotateX(Math.PI / 2);
  TBG.core = new T.Mesh(geo, add(0xffc46a, .9)); TBG.sleeve = new T.Mesh(geo, add(0xf08a4b, .22));
  for (const m of [TBG.core, TBG.sleeve]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 7; scene.add(m); }
  // where it will land
  const eg = new T.EdgesGeometry(new T.BoxGeometry(2.2, 2.3, 4.6)); eg.translate(0, 1.15, 0);
  TBG.ghost = new T.LineSegments(eg, new T.LineBasicMaterial({ color: 0x7fd8a0, transparent: true, opacity: .9, depthTest: false }));
  TBG.ghost.visible = false; TBG.ghost.renderOrder = 8; scene.add(TBG.ghost);
}
PAL.forEach((p, i) => { p.rack = i; });

function tbMass(p) { return p.back ? 5 : p.cs.length * 6.1; }
function tbStation() { return S.clamped ? S.where : null; }
// what may be lifted, and why not
function tbCanLift(p) {
  const st = tbStation();
  if (!st) return 'Луч работает в доке, когда корабль в захватах';
  if (p.where === 'cart' || p.where === 'arm') return 'Платформа уже на тележке или в манипуляторе';
  if (p.where === 'plant' || p.where === 'hub' || p.where === 'port') return null;
  if (st === 'hub') {
    if (p.back || S.trip !== 'out' || S.landed) return 'Здесь луч не нужен';
    if (S.manifest !== 2) return 'Сначала заказ и накладная на браслете';
    if (ARM.busy || (S.loading === 1 && !S.beamLoad)) return 'Манипулятор уже грузит';
    if (S.loading >= 2) return 'Груз в трюме. Подпиши приёмку, тогда ответственность на борту';
    return '';
  }
  if (p.where === 'lift' && S.lift.busy) return 'Лифт в работе';
  if (p.where === 'hold' && !p.back && S.trip !== 'out') return null;
  return '';
}
function tbSpots(p) {
  const st = tbStation(), out = [];
  if (!st) return out;
  SHIP.updateMatrixWorld();
  for (const i of [0, 1]) if (holdFree(i)) {
    const ok = st === 'hub' ? !p.back : (p.back || S.trip === 'out');
    if (ok) out.push({ k: 'hold', i, w: SHIP.localToWorld(HOLD[i].clone()) });
  }
  if (st === 'port' && !p.back && !S.lift.busy && !S.lift.load && Math.abs(S.lift.y) < .02 && CART.s >= 3) out.push({ k: 'lift', w: PORT_AT.clone().add(V(15, .65, 22)) });
  if (st === 'hub' && !p.back) for (const i of [0, 1]) if (!PAL.some(q => q !== p && q.where === 'stack' && q.rack === i)) out.push({ k: 'stack', i, w: STACK[i].clone() });
  return out;
}
function tbFloorAt(pos) {
  // bare hangar floor at the Ковш, clear of the ship and the lift shaft
  if (tbStation() !== 'port') return null;
  const l = pos.clone().sub(PORT_AT);
  if (l.x < -19 - PW || l.x > 19 + PW || l.z < PG.z0 + 3 || l.z > 27) return null;
  const s = SHIP.worldToLocal(pos.clone());
  if (V2ON ? (s.x > -24.5 && s.x < 24.5 && s.z > -51 && s.z < 43) : (s.x > -8 && s.x < 8 && s.z > -20 && s.z < 18)) return null;   // under the ship (v2: its nacelles too)
  if (l.x > 12.5 && l.x < 17.5 && l.z > 18.5 && l.z < 25.5) return null;
  return V(pos.x, PORT_AT.y, pos.z);
}
function tbMinY(pos) {
  if (S.clamped) { const s = SHIP.worldToLocal(pos.clone()); if (s.x > -3.7 && s.x < 3.7 && s.z > -2 && s.z < 12) return SHIP.position.y + 1.3; }
  const f = floorUnder(pos); return f > -1e8 ? f + .1 : P.pos.y;
}
function tbSee(p, on) {
  if (on) {
    TB.saved = [];
    p.g.traverse(o => { if (!o.isMesh) return; TB.saved.push([o, o.material]);
      const ghost = m => { const c = m.clone(); c.transparent = true; c.opacity = Math.min(c.opacity, .32); c.depthWrite = false; return c; };
      o.material = Array.isArray(o.material) ? o.material.map(ghost) : ghost(o.material); });
  } else { for (const [o, m] of TB.saved) o.material = m; TB.saved = []; }
}
function tbToggle() {
  if (P.mode !== 'walk') return;
  if (TB.load) return say('Сначала поставь платформу: клик у зелёного контура');
  TB.on = !TB.on; TBG.hand.visible = TB.on; play(TB.on ? 'mag' : 'click');
  if (TB.on) say('Тяговый луч в руке. Клик по платформе: поднять. Колесо: ближе, дальше. G: убрать');
  else { TB.aim = null; TB.focus = null; }
}
function tbOff() { if (TB.load) return false; TB.on = false; TBG.hand.visible = false; TB.aim = null; TB.focus = null; return true; }
function tbClick() {
  if (TB.load) return tbDrop();
  const p = TB.aim; if (!p) { play('deny'); return say('Наведи луч на платформу'); }
  const why = tbCanLift(p); if (why !== '') { play('deny'); return say(why || 'Эту платформу луч здесь не берёт'); }
  tbGrab(p);
}
function tbGrab(p) {
  const st = tbStation();
  TB.from = { where: p.where, slot: p.slot };
  if (p.where === 'lift') S.lift.load = null;
  if (st === 'hub' && S.loading === 0) {
    S.loading = 1; S.beamLoad = true;
    radio('dock', 'Док 2: К-12, грузишь своим лучом? Ставь платформы в ряды трюма, манипулятор не трогаю.');
  }
  const w = wpos(p.g); putAt(p, scene, w); p.where = 'beam'; p.slot = -1;
  TB.load = p; TB.pos.copy(w); TB.vel.set(0, 0, 0); TB.used[st] = true;
  TB.d = clamp(camera.position.distanceTo(w.clone().add(V(0, 1.1, 0))), 3, 8);
  tbSee(p, true); play('mag', w); TB.kick = 1; redrawAll();
}
function tbDrop() {
  const p = TB.load, s = TB.spot;
  if (!s) { play('deny'); return say(tbStation() === 'port' ? 'Ставь в ряд трюма, на лифт или на свободный пол ангара' : 'Ставь в свободный ряд трюма или обратно на стеллаж'); }
  tbSee(p, false); TB.load = null; play('clunk', wpos(p.g)); TB.kick = .7;
  if (s.k === 'hold') {
    putAt(p, SHIP, HOLD[s.i]); p.where = 'hold'; p.slot = s.i;
    if (p.back) { S.backLoaded++; say(S.backLoaded >= 2 ? 'Обе платформы в трюме. В кабину: R, выход' : 'Первая платформа в трюме. Следующая: кнопка лифта'); }
    else if (tbStation() === 'hub') {
      const n = PAL.filter(q => q.where === 'hold').length;
      if (n >= 2) { S.loading = 2; radio('dock', 'Док 2: обе платформы в трюме, замки рядов закрыты. Подпиши приёмку на пульте.'); }
      else say('Платформа в ряду, замки щёлкнули. Вторая на стеллаже');
    } else say('Платформа вернулась в ряд трюма');
  } else if (s.k === 'lift') {
    p.where = 'lift'; S.lift.load = p; putAt(p, PORT, V(15, S.lift.y + .65, 22));
    say('Платформа на лифте. Кнопка на стойке спустит её на склад');
  } else if (s.k === 'stack') {
    putAt(p, HUB, STACK[s.i]); p.where = 'stack'; p.rack = s.i; p.slot = -1;
    if (S.beamLoad && S.loading === 1 && !PAL.some(q => q.where === 'hold')) { S.loading = 0; S.beamLoad = false; }
  } else if (s.k === 'floor') {
    putAt(p, PORT, s.w.clone().sub(PORT_AT)); p.where = 'floor'; p.slot = -1;
    say('Платформа на полу ангара. Отсюда её возьмёт только луч');
  }
  redrawAll();
}
const _tbRay = new T.Raycaster();
function tbTick(dt) {
  const show = TB.on && P.mode === 'walk';
  if (TB.on && P.mode !== 'walk' && !TB.load) tbOff();
  TBG.hand.visible = show;
  TB.spot = null; TB.aim = null;
  const fwd = V(0, 0, -1).applyQuaternion(camera.quaternion);
  if (show && !TB.load) {
    _tbRay.set(camera.position, fwd); _tbRay.far = 14; _tbRay.camera = camera;
    const list = PAL.concat(BACK).filter(p => p.g.parent && shown(p.g)).map(p => p.g);
    for (const g of list) g.updateWorldMatrix(true, true);
    const h = _tbRay.intersectObjects(list, true)[0];
    if (h) { let o = h.object; while (o && !list.includes(o)) o = o.parent; TB.aim = PAL.concat(BACK).find(p => p.g === o) || null; }
    const why = TB.aim ? tbCanLift(TB.aim) : null;
    TB.focus = TB.aim ? { id: 'tb', name: why === '' ? 'Луч: поднять ' + (TB.aim.back ? 'картриджи' : 'платформу ' + (TB.aim.k + 1)) + ' · ' + tbMass(TB.aim).toFixed(1).replace('.', ',') + ' т' : (why || 'Луч: не поднять'), obj: null } : { id: 'tb', name: 'Луч: наведи на платформу', obj: null };
  }
  let tip = null;
  if (TB.load) {
    const p = TB.load, m = tbMass(p);
    // the beam holds the sled's middle on the line of sight; a heavier load lags and swings
    const want = camera.position.clone().add(fwd.clone().multiplyScalar(TB.d)).add(V(0, -1.1, 0));
    want.y = clamp(want.y, tbMinY(want), tbMinY(want) + 4.5);
    const k = 26 / (1 + m / 4), c = 2 * Math.sqrt(k) * .8;
    TB.vel.add(want.clone().sub(TB.pos).multiplyScalar(k * dt)).multiplyScalar(Math.exp(-c * dt));
    TB.pos.add(TB.vel.clone().multiplyScalar(dt));
    TB.pos.y = Math.max(TB.pos.y, tbMinY(TB.pos));
    p.g.position.copy(TB.pos).add(V(0, Math.sin(now * 2.1) * .02, 0));
    p.g.rotation.set(clamp(-TB.vel.z * .015, -.06, .06), 0, clamp(TB.vel.x * .015, -.06, .06));
    // nearest landing spot
    let best = null, bd = 1.7;
    for (const s of tbSpots(p)) { const dh = Math.hypot(s.w.x - TB.pos.x, s.w.z - TB.pos.z); if (dh < bd && Math.abs(s.w.y - TB.pos.y) < 2.6) { bd = dh; best = s; } }
    if (!best) { const f = tbFloorAt(TB.pos); if (f) best = { k: 'floor', w: f }; }
    TB.spot = best;
    TB.focus = { id: 'tb', name: best ? ({ hold: 'Клик: поставить в ряд ' + ((best.i || 0) + 1), lift: 'Клик: поставить на лифт', stack: 'Клик: вернуть на стеллаж', floor: 'Клик: поставить на пол' })[best.k] : 'Неси к зелёному контуру · колесо: ближе, дальше', obj: null };
    tip = TBG.tip.getWorldPosition(V());
    const end = TB.pos.clone().add(V(0, 1.1, 0)), len = tip.distanceTo(end);
    for (const [mesh, r] of [[TBG.core, .012], [TBG.sleeve, .06 + .02 * Math.sin(now * 9)]]) {
      mesh.visible = true; mesh.position.copy(tip); mesh.lookAt(end); mesh.scale.set(r, r, len);
    }
  }
  if (!tip) TBG.core.visible = TBG.sleeve.visible = false;
  TBG.ring.material.color.set(TB.load ? 0x7fd8a0 : 0xf0b22e).multiplyScalar(TB.load ? 3 : 2.2);
  // recoil on grab and drop (a short kick back and up), the coil glowing with the load's mass
  TB.kick = Math.max(0, (TB.kick || 0) - dt * 7);
  const kk = TB.kick * TB.kick; TBG.kick.position.set(0, .006 * kk, .035 * kk); TBG.kick.rotation.x = .16 * kk;
  TB.heat = lerp(TB.heat || 0, TB.load ? clamp(.5 + tbMass(TB.load) / 30, .5, 1) : TB.on ? .12 : 0, 1 - Math.exp(-dt * 4));
  TBG.coilM.color.set(0xff8a2a).multiplyScalar(.25 + 3.2 * TB.heat * (1 + .12 * Math.sin(now * 23)));
  if (TB.spot) { TBG.ghost.visible = true; TBG.ghost.position.copy(TB.spot.w); TBG.ghost.material.color.set(TB.spot.k === 'floor' ? 0xf0b22e : 0x7fd8a0); }
  else TBG.ghost.visible = false;
}
if (!TEST) addEventListener('wheel', e => { if (TB.load) TB.d = clamp(TB.d - Math.sign(e.deltaY) * .5, 2.5, 9); }, { passive: true });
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
  // (the riveted, scuffed sheet and the quilt pattern are gone: no surface textures, Лёша 18.12; padding is real geometry, 02s)
  HM.fabric.color.set(0x2c4a55); HM.fabric.roughness = .9; HM.fabric.needsUpdate = true;
  // padded panels: on the cabin wall over the bunk, behind the lounge bench
  { const pad = (x0, x1, y0, y1, z0, z1) => { const m = slab(x0, x1, y0, y1, z0, z1, HM.fabric); m.castShadow = false; boxUV(m.geometry, m, .45); };
    pad(-3.34, -3.3, 1.9, 2.85, -4.85, -2.5); pad(3.3, 3.34, 1.8, 2.9, -11.1, -8.6); }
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
// ---------- frame budget ----------
// Three things cost most here: ~16 point lights shaded on every pixel, ~1300 draw calls, and two soft shadow maps
// redrawn every frame. Fixes, in that order:
// 1. Light pool. The scene's point lights stay as data (other code keeps setting their intensity); a fixed set of
//    six pooled lights copies the six that matter most to the camera right now. The shader count never changes,
//    so nothing recompiles, and swaps fade over a third of a second.
// 2. Static batching. Plain meshes that share a parent, a material and shadow flags become one mesh. Originals stay
//    in the tree on a hidden layer; a watcher compares each original with its snapshot every tick, and if code
//    ever moves, hides, re-skins or re-parents one, its batch dissolves back into the originals for good.
// 3. Shadows. Cheaper filtering, and the shadow maps are redrawn at 30 Hz and only near a light that casts them.
// Plus: the sun no longer floods the living module from inside (it has no shadow there), and pixel ratio caps at 1.5.
const PERF = { f2: 0, pool: [], src: [], batches: [], merged: 0, members: 0, dissolved: 0, why: [], frame: 0, sunK: 1, shadowLights: [] };
const POOL_N = 6, HIDE = 1;
function perfEffVisible(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function perfLights() {
  scene.traverse(o => { if (o.isPointLight) PERF.src.push(o); if ((o.isSpotLight || o.isDirectionalLight) && o.castShadow) PERF.shadowLights.push(o); });
  for (const l of PERF.src) l.layers.set(HIDE);
  for (let i = 0; i < POOL_N; i++) {
    const p = new T.PointLight(0xffffff, 0, 10, 2); p.userData.perfPool = true; scene.add(p);
    PERF.pool.push({ l: p, src: null, k: 0 });
  }
}
const _pw = V(), _pc = V(), _plast = V(1e9, 0, 0);
function perfPool(dt) {
  _pc.copy(camera.position);
  // a jump (checkpoint, lift, respawn) snaps the pool at once instead of fading lights in
  const snap = _pc.distanceTo(_plast) > 4; _plast.copy(_pc); PERF.snap = snap;
  const ranked = [];
  for (const l of PERF.src) {
    if (l.intensity <= 0 || !perfEffVisible(l)) continue;
    l.getWorldPosition(_pw); const d = _pw.distanceTo(_pc);
    if (l.distance > 0 && d > l.distance + 3) continue;
    const fall = l.distance > 0 ? Math.pow(Math.max(0, 1 - Math.pow(Math.min(d, l.distance) / (l.distance + 3), 2)), 2) : 1;
    ranked.push([l.intensity * fall / Math.pow(Math.max(1, d), Math.min(l.decay, 1.2)), l]);
  }
  ranked.sort((a, b) => b[0] - a[0]);
  const want = new Set(ranked.slice(0, POOL_N).map(r => r[1]));
  const sp = snap ? 1 : Math.min(1, dt * 3.5);
  for (const s of PERF.pool) {
    if (s.src && !want.has(s.src)) s.k = Math.max(0, s.k - sp);
    if (s.src && want.has(s.src)) { s.k = Math.min(1, s.k + sp); want.delete(s.src); }
    if (s.src && s.k <= 0 && !want.has(s.src)) s.src = null;
  }
  for (const s of PERF.pool) if (!s.src) { const n = want.values().next(); if (!n.done) { s.src = n.value; want.delete(n.value); s.k = snap ? 1 : 0; } }
  for (const s of PERF.pool) {
    const p = s.l;
    if (!s.src) { p.intensity = 0; continue; }
    s.src.getWorldPosition(p.position); p.color.copy(s.src.color);
    p.intensity = s.src.intensity * s.k; p.distance = s.src.distance; p.decay = s.src.decay;
  }
}
// --- static batching ---
function perfSnap(o) { return { px: o.position.x, py: o.position.y, pz: o.position.z, qx: o.quaternion.x, qy: o.quaternion.y, qz: o.quaternion.z, qw: o.quaternion.w, sx: o.scale.x, sy: o.scale.y, sz: o.scale.z, v: o.visible, m: o.material, g: o.geometry, p: o.parent }; }
function perfSame(o, s) { return o.parent === s.p && o.visible === s.v && o.material === s.m && o.geometry === s.g && o.position.x === s.px && o.position.y === s.py && o.position.z === s.pz && o.quaternion.x === s.qx && o.quaternion.y === s.qy && o.quaternion.z === s.qz && o.quaternion.w === s.qw && o.scale.x === s.sx && o.scale.y === s.sy && o.scale.z === s.sz; }
function perfCandidate(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.parent || o.parent === scene) return false;
  if (Array.isArray(o.material) || !o.material || o.material.transparent || o.material.userData.noBatch) return false;
  if (o.userData && Object.keys(o.userData).length) return false;
  if (!o.frustumCulled || o.renderOrder || o.onBeforeRender !== T.Object3D.prototype.onBeforeRender) return false;
  const g = o.geometry; if (!g || !g.isBufferGeometry || !g.attributes.position || !g.attributes.normal || g.morphAttributes.position) return false;
  if (g.drawRange.count !== Infinity || g.drawRange.start) return false;
  if (!o.visible || o.children.length) return false;
  return true;
}
function perfSig(g) { return Object.keys(g.attributes).sort().map(k => k + g.attributes[k].itemSize).join(','); }
const GETC = ['getX', 'getY', 'getZ', 'getW'];
function perfMergeGeo(list, mf) {
  const names = Object.keys(list[0].geometry.attributes);
  let nv = 0, ni = 0;
  for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const out = new T.BufferGeometry(), arr = {};
  for (const n of names) arr[n] = new Float32Array(nv * list[0].geometry.attributes[n].itemSize);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v3 = V(), nm = new T.Matrix3();
  let vo = 0, io = 0;
  for (const o of list) {
    const g = o.geometry, M4 = mf ? mf(o) : (o.updateMatrix(), o.matrix), cnt = g.attributes.position.count;
    nm.getNormalMatrix(M4); const flip = M4.determinant() < 0;
    for (const n of names) {
      const a = g.attributes[n], s = a.itemSize, dst = arr[n];
      for (let i = 0; i < cnt; i++) {
        if (n === 'position') { v3.fromBufferAttribute(a, i).applyMatrix4(M4); dst[(vo + i) * 3] = v3.x; dst[(vo + i) * 3 + 1] = v3.y; dst[(vo + i) * 3 + 2] = v3.z; }
        else if (n === 'normal') { v3.fromBufferAttribute(a, i).applyMatrix3(nm).normalize(); dst[(vo + i) * 3] = v3.x; dst[(vo + i) * 3 + 1] = v3.y; dst[(vo + i) * 3 + 2] = v3.z; }
        else for (let c = 0; c < s; c++) dst[(vo + i) * s + c] = a[GETC[c]](i);
      }
    }
    const n = g.index ? g.index.count : cnt;
    for (let t = 0; t < n; t += 3) {
      const a = g.index ? g.index.getX(t) : t, b = g.index ? g.index.getX(t + 1) : t + 1, c = g.index ? g.index.getX(t + 2) : t + 2;
      idx[io++] = vo + a; idx[io++] = vo + (flip ? c : b); idx[io++] = vo + (flip ? b : c);
    }
    vo += cnt;
  }
  for (const n of names) out.setAttribute(n, new T.BufferAttribute(arr[n], list[0].geometry.attributes[n].itemSize));
  out.setIndex(new T.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
function perfBatch() {
  const groups = new Map();
  scene.traverse(o => {
    if (!perfCandidate(o)) return;
    const key = o.parent.uuid + '|' + o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + perfSig(o.geometry) + '|' + (o.geometry.index ? 'i' : 'n');
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    // split very large batches so frustum culling still helps
    for (let i = 0; i < list.length; i += 120) {
      const part = list.slice(i, i + 120); if (part.length < 2) continue;
      const m = new T.Mesh(perfMergeGeo(part), part[0].material);
      m.castShadow = part[0].castShadow; m.receiveShadow = part[0].receiveShadow; m.userData.perfBatch = true;
      part[0].parent.add(m);
      for (const o of part) o.layers.set(HIDE);
      PERF.batches.push({ m, list: part, snaps: part.map(perfSnap), live: true });
      PERF.merged++; PERF.members += part.length;
    }
  }}
// second pass, run once the scene has settled (30 frames in): the station's static pieces that stayed single (each alone under its own small group) merge across groups
// under the same top-level group, in that group's space. The ship's rooms stay out: they are culled piece by piece behind doors.
// A merged piece is watched by its matrix relative to the top group and by the visibility of its chain, so a crane arm that
// starts moving or a sign that gets switched off breaks its batch back into pieces.
function perfBatch2() {
  const ship = new Set([...PORTAL.room, ...PORTAL.inner]);   // the ship's room pieces stay single for the door culling; its outer hull may merge
  const g2 = new Map();
  scene.traverse(o => {
    if (o.layers.mask !== 1 || ship.has(o)) return;
    const pa = o.userData.portalAt; if (pa) delete o.userData.portalAt; const ok = perfCandidate(o); if (pa) o.userData.portalAt = pa; if (!ok) return;   // the portal's own mark is no reason to stay single
    let root = o; while (root.parent && root.parent !== scene) root = root.parent;
    if (root === o || root.isCamera) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible || p.isCamera || p.userData.cargoBody || p.userData.pick) return;
    const key = root.uuid + '|' + o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + perfSig(o.geometry) + '|' + (o.geometry.index ? 'i' : 'n');
    if (!g2.has(key)) g2.set(key, { root, list: [] }); g2.get(key).list.push(o);
  });
  for (const { root, list } of g2.values()) {
    if (list.length < 2) continue;
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), rel = (o) => new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < list.length; i += 120) {
      const part = list.slice(i, i + 120); if (part.length < 2) continue;
      const m = new T.Mesh(perfMergeGeo(part, rel), part[0].material);
      m.castShadow = part[0].castShadow; m.receiveShadow = part[0].receiveShadow; m.userData.perfBatch = true;
      root.add(m);
      if (PORTAL.on) { m.updateMatrixWorld(); const e = m.matrixWorld.elements; m.userData.portalAt = [e[12], e[13], e[14]]; PORTAL.outer.push(m); }
      for (const o of part) o.layers.set(HIDE);
      PERF.batches.push({ m, list: part, root, inv, rel: part.map(o => rel(o).elements.slice()), live: true });
      PERF.merged++; PERF.members += part.length;
    }
  }
}
const _pm4 = new T.Matrix4();
function perfChainVisible(o, root) { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; }
function perfDissolve(b, why) {
  b.live = false; b.m.visible = false; if (b.m.parent) b.m.parent.remove(b.m); b.m.geometry.dispose();
  for (const o of b.list) o.layers.set(0);
  PERF.dissolved++; if (PERF.why.length < 40) PERF.why.push(why);
}
function perfWatch() {
  for (const b of PERF.batches) {
    if (!b.live) continue;
    if (b.root) { b.inv.copy(b.root.matrixWorld).invert();
      for (let i = 0; i < b.list.length; i++) { const o = b.list[i];
        if (!o.parent || !perfChainVisible(o, b.root) || o.material !== b.m.material) { perfDissolve(b, 'x:' + (o.name || o.geometry.type)); break; }
        _pm4.multiplyMatrices(b.inv, o.matrixWorld); const e = _pm4.elements, r = b.rel[i]; let moved = false;
        for (let k = 0; k < 16; k++) if (Math.abs(e[k] - r[k]) > 1e-4) { moved = true; break; }
        if (moved) { perfDissolve(b, 'xm:' + (o.name || o.geometry.type)); break; } }
      continue;
    }
    for (let i = 0; i < b.list.length; i++) if (!perfSame(b.list[i], b.snaps[i])) { perfDissolve(b, (b.list[i].name || b.list[i].geometry.type) + '@' + (b.list[i].parent && (b.list[i].parent.name || b.list[i].parent.type))); break; }
  }
}
// --- sun inside the living module: it has no shadow, so it would light the walls from inside the hull ---
// The sun casts one shadow map, and only the hull draws into it: the hull keeps the sun out of the hold, the corridor and
// the living module the way a real hull does (this replaces dimming the sun when the camera is inside). The map is a
// 34 m square that follows the ship; outside it the sun lights everything unshadowed, as before.
const SUNSH = { on: false, hull: null, others: [], last: new T.Matrix4(), hidden: [], n: 0 };
function perfSunInit() {
  if (!renderer) return;
  SUNSH.hull = new Set([M.hull, M.hullDark, M.paint]);
  const isHull = o => { const m = Array.isArray(o.material) ? o.material : [o.material]; return m.some(x => SUNSH.hull.has(x)); };
  const ship = new Set(); SHIP.traverse(o => ship.add(o));
  scene.traverse(o => { if (o.isMesh && o.castShadow && !(ship.has(o) && isHull(o))) SUNSH.others.push(o); });
  for (const l of PERF.shadowLights) l.shadow.autoUpdate = false;
  sunLight.castShadow = true; const sh = sunLight.shadow; sh.autoUpdate = false; sh.mapSize.set(2048, 2048); sh.bias = -.0005; sh.normalBias = .03;
  const c = sh.camera; c.left = -17; c.right = 17; c.top = 17; c.bottom = -17; c.near = 1; c.far = 90; c.updateProjectionMatrix();
  SUNSH.on = true;
}
function perfSun(dt) {
  if (SUNSH.on) {
    // the light rides along with the ship, 45 m up the sun line, so the map always covers the hull
    sunLight.target.position.copy(SHIP.position); sunLight.position.copy(SHIP.position).addScaledVector(SUN, 45);
    sunLight.target.updateMatrixWorld(); sunLight.updateMatrixWorld();
    sunLight.intensity = 2.6; PERF.sunK = 1; return;
  }
  const l = SHIP.worldToLocal(_pw.copy(camera.position));
  const inside = (P.mode === 'walk' || P.mode === 'read') && Math.abs(l.x) < 3.6 && l.y > .8 && l.y < 4.4 && l.z > -12.9 && l.z < -.6;
  PERF.sunK = PERF.snap ? (inside ? .22 : 1) : lerp(PERF.sunK, inside ? .22 : 1, Math.min(1, dt * 3));
  sunLight.intensity = 2.6 * PERF.sunK;
}
function perfShadows() {
  if (!renderer) return;
  PERF.frame++;
  // put back the casters hidden for last frame's sun pass
  for (const o of SUNSH.hidden) o.castShadow = true; SUNSH.hidden.length = 0;
  // local shadow lights near the eye, refreshed one per frame in turn: the same shadow cost every frame, no spikes
  const cand = PERF.shCand || (PERF.shCand = []); cand.length = 0;
  for (const l of PERF.shadowLights) { if (!perfEffVisible(l)) continue; l.getWorldPosition(_pw); if (_pw.distanceTo(camera.position) < 140) cand.push(l); }
  renderer.shadowMap.autoUpdate = false;
  // the sun's map: when the ship has moved or turned (at most every 3rd frame), with only the hull casting
  let sunDue = false;
  if (SUNSH.on) { const e = SHIP.matrixWorld.elements, o = SUNSH.last.elements; let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(e[i] - o[i]));
    sunDue = PERF.frame <= 2 || (d > .002 && PERF.frame % 3 === 0); }
  if (sunDue) {
    SUNSH.last.copy(SHIP.matrixWorld); SUNSH.n++;
    sunLight.shadow.needsUpdate = true; for (const l of PERF.shadowLights) l.shadow.needsUpdate = false;
    for (const o of SUNSH.others) if (o.castShadow) { o.castShadow = false; SUNSH.hidden.push(o); }
    renderer.shadowMap.needsUpdate = true;
  } else if (PERF.frame <= 5) {
    if (SUNSH.on) sunLight.shadow.needsUpdate = false;
    for (const l of PERF.shadowLights) l.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  } else if (cand.length) {
    if (SUNSH.on) sunLight.shadow.needsUpdate = false;
    for (const l of PERF.shadowLights) l.shadow.needsUpdate = false;
    cand[(PERF.shTurn = (PERF.shTurn || 0) + 1) % cand.length].shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
}
// a box with six face materials costs six draws even when they repeat: regroup its triangles by material, one draw each
function perfCollapseGroups() {
  let saved = 0;
  // first, a box's thin edge faces (under a sixth of its biggest face) take the big face's material: a sliver of the
  // wrong texture on a 3 cm edge is never seen, and each distinct material there was one more draw
  scene.traverse(o => {
    const g = o.geometry; if (!o.isMesh || !Array.isArray(o.material) || !g || g.groups.length !== 6 || g.userData.edgeFold) return;
    if (!g.boundingBox) g.computeBoundingBox(); const z = g.boundingBox.getSize(V()), w = z.x, h = z.y, d = z.z;
    const area = [h * d, h * d, w * d, w * d, w * h, w * h], big = Math.max(...area), bi = area.indexOf(big);
    let ch = false; const mats = o.material.slice();
    for (let i = 0; i < 6; i++) if (area[i] < big / 6 && mats[g.groups[i].materialIndex] !== mats[g.groups[bi].materialIndex]) { ch = true; }
    if (!ch) return;
    const ng = g.index ? g.clone() : g.clone();
    ng.groups.forEach((gr, i) => { if (area[i] < big / 6) gr.materialIndex = g.groups[bi].materialIndex; });
    if (!ng.index) {   // unindexed (the rounded boxes): give it an index so the regroup below can merge the faces
      const n = ng.attributes.position.count, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; ng.setIndex(new T.BufferAttribute(idx, 1));
    }
    ng.userData.edgeFold = true; o.geometry = ng;
  });
  scene.traverse(o => {
    if (!o.isMesh || !Array.isArray(o.material) || !o.geometry.index || o.geometry.groups.length < 2 || o.geometry.userData.collapsed) return;
    const g = o.geometry, mats = o.material, first = new Map();
    mats.forEach((m, i) => { if (!first.has(m)) first.set(m, i); });
    if (new Set(g.groups.map(gr => mats[gr.materialIndex])).size === g.groups.length) return;
    const old = g.index.array, by = new Map();
    for (const gr of g.groups) { const k = first.get(mats[gr.materialIndex]); if (!by.has(k)) by.set(k, []); by.get(k).push(old.subarray(gr.start, gr.start + gr.count)); }
    const idx = new old.constructor(old.length), groups = []; let at = 0;
    for (const [mi, parts] of by) { const s0 = at; for (const p of parts) { idx.set(p, at); at += p.length; } groups.push({ start: s0, count: at - s0, materialIndex: mi }); }
    const ng = g.clone(); ng.setIndex(new T.BufferAttribute(idx.subarray(0, at), 1)); ng.clearGroups();
    if (groups.length === 1) { o.material = mats[groups[0].materialIndex]; }
    else for (const gr of groups) ng.addGroup(gr.start, gr.count, gr.materialIndex);
    ng.userData.collapsed = true; saved += g.groups.length - groups.length; o.geometry = ng;
  });
  PERF.groupsSaved = saved;
}
// shadows only from big things (hull plates, containers, the cart, the crane): small props and trim cast none
function perfShadowCasters() {
  const sp = new T.Sphere(); let off = 0;
  scene.traverse(o => {
    if (!o.isMesh || !o.castShadow || !o.geometry) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    if (sp.radius < .6) { o.castShadow = false; off++; }
  });
  PERF.castersOff = off;
}
// detail culling: a mesh whose bounding sphere spans less than ~4 px from where the camera is goes on a layer the camera
// doesn't draw. Checked every 8th frame; sprites (lights) always stay.
const DETAIL = 2;
function perfDetailList() {
  PERF.detail = [];
  scene.traverse(o => {
    if (!(o.isMesh) || o.layers.mask !== 1 || !o.geometry || o.isInstancedMesh) return;
    // people on foot come and go: the pass runs every 8th frame, so a man who just stepped in would stay «far» and unseen for
    // up to 8 frames (ПВ-033 А-5: boarders in the doorway not drawn). They are few; they are always drawn.
    if (o.userData.bd) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 2) return;
    PERF.detail.push(o);
  });
}
const _dsp = new T.Sphere(), _pc2 = V(), _pl = V();
function perfDetail(cam = camera) {
  if (!PERF.detail || PERF.frame % 8) return;
  const c = cam.getWorldPosition(_pc2), k = .0026 / Math.tan(camera.fov * Math.PI / 360), H = PORTAL.hull;
  const l = SHIP.worldToLocal(_pl.copy(c)), out = !(Math.abs(l.x) < H.x && l.y > H.y0 && l.y < H.y1 && l.z > H.z0 - 3 && l.z < H.z1);
  for (const o of PERF.detail) {
    if (o.layers.mask !== 1 && o.layers.mask !== (1 << DETAIL)) continue;   // a batch took it, or it was dissolved and moved
    _dsp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    // a cabin piece seen from outside the hull (through the canopy glass) goes at 4 px across; anything else under about 2 px
    const far = _dsp.radius < (out && o.userData.pz ? k * 4 : k) * _dsp.center.distanceTo(c);
    o.layers.mask = far ? 1 << DETAIL : 1;
  }
}
// every lamp sprite (the soft dot) is one draw call; ~190 of them were. They stay in the tree as data (code keeps blinking,
// tinting and scaling them) on a hidden layer, and one instanced billboard mesh draws them all, copying each one's world
// position, colour, opacity, size and visibility once per frame.
const GLOW = { list: [], mesh: null, frame: -1 };
function perfGlowInit() {
  scene.traverse(o => { if (o.isSprite && o.material.map === sprite && o.material.blending === T.AdditiveBlending && o.layers.mask === 1 && o.center.x === .5 && o.center.y === .5) GLOW.list.push(o); });
  const n = GLOW.list.length; if (!n) return;
  const geo = new T.InstancedBufferGeometry(); const q = new T.PlaneGeometry(1, 1);
  geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.setAttribute('uv', q.attributes.uv);
  GLOW.pos = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); GLOW.col = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  GLOW.pos.setUsage(T.DynamicDrawUsage); GLOW.col.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('iPos', GLOW.pos); geo.setAttribute('iCol', GLOW.col); geo.instanceCount = n;
  const mat = new T.ShaderMaterial({ uniforms: { map: { value: sprite } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 iPos; attribute vec4 iCol; varying vec2 vUv; varying vec3 vCol;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vUv = uv; vCol = iCol.rgb; vec4 mv = viewMatrix * vec4(iPos, 1.); mv.xy += position.xy * iCol.a; gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vCol;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(vCol, 1.) * texture2D(map, vUv); }` });
  GLOW.mesh = new T.Mesh(geo, mat); GLOW.mesh.frustumCulled = false; GLOW.mesh.renderOrder = 2; scene.add(GLOW.mesh);
  GLOW.mesh.onBeforeRender = perfGlowSync;
  for (const o of GLOW.list) o.layers.set(HIDE);
}
const _gw = V(), _gs = V();
function perfGlowSync() {
  if (GLOW.frame === PERF.frame) return; GLOW.frame = PERF.frame;
  const P3 = GLOW.pos.array, C4 = GLOW.col.array;
  GLOW.list.forEach((o, i) => {
    let a = 0;
    if (perfEffVisible(o) && o.material.visible !== false) {
      _gw.setFromMatrixPosition(o.matrixWorld); _gs.setFromMatrixScale(o.matrixWorld); a = _gs.x;
      P3[i * 3] = _gw.x; P3[i * 3 + 1] = _gw.y; P3[i * 3 + 2] = _gw.z;
      const c = o.material.color, k = o.material.opacity; C4[i * 4] = c.r * k; C4[i * 4 + 1] = c.g * k; C4[i * 4 + 2] = c.b * k;
    }
    C4[i * 4 + 3] = a;
  });
  GLOW.pos.needsUpdate = true; GLOW.col.needsUpdate = true;
}
function perfInit() {
  scene.updateMatrixWorld(true);
  perfLights();
  perfCollapseGroups();
  perfShadowCasters();
  perfBatch();
  if (renderer) { perfDetailList(); perfGlowInit(); perfSunInit(); portalInit(); }
  if (renderer) {
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  }
}
function perfFrame(dt) { perfPool(dt); perfSun(dt); perfShadows(); texPack(); if (++PERF.f2 === 30) { scene.updateMatrixWorld(true); perfBatch2(); } }
// ---------- one texture for the small static labels: signs, plates, stencils and screen captions ----------
// Every canvas texture up to 512 px that has not been redrawn since the fonts landed goes onto shared 2048 px pages. Each label keeps
// its own Texture object (own offset and repeat) over the page's one Source, and three.js uploads a Source once, so the GPU holds one
// texture per page instead of one per label. A packed label that is redrawn later is copied into its slot; one that keeps being
// redrawn (a live screen) is given its own texture back after the fourth redraw.
const TPACK = { done: false, n: 0, pages: [], items: [], P: 2048, pad: 6 };
function texPack() {
  if (TPACK.done || TEST || !renderer) return;
  if (++TPACK.n < 24 || (document.fonts && document.fonts.status !== 'loaded')) return;
  TPACK.done = true;
  const K = ['map', 'emissiveMap', 'alphaMap', 'specularMap', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'displacementMap', 'aoMap', 'lightMap'];
  const uses = new Map(), bad = new Set();
  scene.traverse(o => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) bad.add(u.value);
      const set = K.map(k => m[k]).filter(Boolean);
      for (const k of K) { const t = m[k]; if (!t) continue;
        if (k === 'aoMap' || k === 'lightMap' || set.some(x => x !== t)) bad.add(t);   // one uv transform per material in r149
        let e = uses.get(t); if (!e) uses.set(t, e = []); if (!e.some(x => x[0] === m && x[1] === k)) e.push([m, k]); }
    }
  });
  const ok = t => t.userData && t.userData.c && t.userData.c.getContext && !bad.has(t) && !BTN.has(t) && (t.userData.nr || 0) <= 3 &&
    t.userData.w <= 512 && t.userData.h <= 512 && t.wrapS === T.ClampToEdgeWrapping && t.wrapT === T.ClampToEdgeWrapping &&
    t.repeat.x === 1 && t.repeat.y === 1 && t.offset.x === 0 && t.offset.y === 0 && t.anisotropy === 4 && t.encoding === T.sRGBEncoding &&
    t.generateMipmaps && t.minFilter === T.LinearMipmapLinearFilter && t.magFilter === T.LinearFilter && t.flipY;
  const list = [...uses.keys()].filter(ok).sort((a, b) => b.userData.h - a.userData.h);
  if (list.length < 4) return;
  const P = TPACK.P, pad = TPACK.pad, page = () => { const c = document.createElement('canvas'); c.width = c.height = P;
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4; const pg = { c, g: c.getContext('2d'), tex, x: 0, y: 0, row: 0 }; TPACK.pages.push(pg); return pg; };
  let pg = page();
  for (const t of list) {
    const w = t.userData.w, h = t.userData.h, W = w + pad * 2, H = h + pad * 2;
    if (pg.x + W > P) { pg.x = 0; pg.y += pg.row; pg.row = 0; }
    if (pg.y + H > P) { if (TPACK.pages.length >= 2) break; pg = page(); }
    const x = pg.x + pad, y = pg.y + pad; pg.x += W; pg.row = Math.max(pg.row, H);
    const it = { t, pg, x, y, w, h, live: true, nr: 0 };
    const blit = () => { pg.g.clearRect(x - pad, y - pad, w + pad * 2, h + pad * 2); pg.g.drawImage(t.userData.c, x - pad, y - pad, w + pad * 2, h + pad * 2); pg.g.clearRect(x, y, w, h); pg.g.drawImage(t.userData.c, x, y); };
    blit();
    const s = new T.Texture(); s.source = pg.tex.source; s.encoding = T.sRGBEncoding; s.anisotropy = 4; s.flipY = true;
    s.offset.set(x / P, 1 - (y + h) / P); s.repeat.set(w / P, h / P); s.userData = t.userData; s.redraw = t.redraw; s.version = 1;   // the Source uploads once for the whole page
    it.s = s; it.uses = uses.get(t); for (const [m, k] of it.uses) m[k] = s;
    t.dispose();   // its own GPU copy goes; the canvas stays, so it can come back if the label turns out to be live
    t.userData.packed = () => { if (!it.live) return; blit();
      if (++it.nr > 3) { it.live = false; for (const [m, k] of it.uses) if (m[k] === s) m[k] = t; t.needsUpdate = true; return; }   // a live screen: its own texture again
      renderer.copyTextureToTexture(new T.Vector2(x, P - y - h), t, pg.tex); };
    TPACK.items.push(it);
  }
  for (const p of TPACK.pages) p.tex.needsUpdate = true;
}
// ---------- portal culling: the hull is opaque, so what is on the other side of it is only seen through its openings ----------
// From outside, the cabin and the hold are drawn only while the open ramp, the open roof or the canopy is in the frame; from
// inside, the station and the traffic only while one of those openings is. Meshes only (a hidden group would switch its
// lights off), set before the main frame and put back right after it, so the camera screens still see everything.
const PORTAL = { on: false, inv: new T.Matrix4(), inner: [], outer: [], room: [], hid: [], fr: new T.Frustum(), m4: new T.Matrix4(), box: new T.Box3(), n: 0,
  hull: { x: 3.9, y0: -.5, y1: 8.1, z0: -36.5, z1: 13 },   // two decks since 02s3
  gates: [{ b: [-2.4, 3.9, -38.0, 2.4, 8.0, -33.4] },   // the bridge's canopy (CKROOT)
  { b: [-3.1, -.6, 11.2, 3.1, 5.2, 17], open: () => SH.ramp > .04 }, { b: [-3.7, 5, -1.6, 3.7, 7.5, 11.6], open: () => SH.roofA > .04 }] };
function portalInit() {
  if (!renderer || V2ON) return;   // its rooms, doors and hull box are the old K-12's: on v2 nothing is culled by it (v2's own culling: later)
  SHIP.updateMatrixWorld(true); const inv = SHIP.matrixWorld.clone().invert(), bb = new T.Box3(), H = PORTAL.hull;
  const hullMats = new Set([M.hull, M.hullDark, M.paint]);
  SHIP.traverse(o => {
    if (!o.isMesh || !o.geometry || o === CK.holo) return;
    let pick = false; for (let p = o; p && p !== SHIP; p = p.parent) { if (p.userData.cargoBody) return; if (p.userData.pick) pick = true; }   // cargo moves
    const ms = Array.isArray(o.material) ? o.material : [o.material], hull = ms.some(m => hullMats.has(m));
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    // the cockpit's own pieces past its door (the seat and switches people click, the nose shell) stay put, so a shut door hides
    // them from the corridor too; handles elsewhere move (carts) and the hull is seen from outside, so those stay out of the lists
    if ((pick || hull) && bb.max.z < -31.3 && bb.min.z > -40.3 && bb.min.x > -3.9 && bb.max.x < 3.9) { o.userData.pz = [bb.min.z, bb.max.z]; PORTAL.room.push(o); return; }   // the bridge (CKROOT)
    if (pick || hull) return;
    // fully inside the hull, behind the cockpit bulkhead (the cockpit stays: it is seen through the canopy all the time)
    if (bb.min.x > -3.75 && bb.max.x < 3.75 && bb.min.y > -.3 && bb.max.y < 7.65 && bb.min.z > -33.9 && bb.max.z < 12.3) PORTAL.inner.push(o);
    // every compartment piece, the cockpit included: a shut door hides the room behind it
    if (bb.min.x > -3.75 && bb.max.x < 3.75 && bb.min.y > -.3 && bb.max.y < 4.3 && bb.min.z > -27.5 && bb.max.z < 12.3) { o.userData.pz = [bb.min.z, bb.max.z]; PORTAL.room.push(o); }   // the lower deck's rooms only: the doors are there
  });
  const ship = new Set(); SHIP.traverse(o => ship.add(o));
  scene.traverse(o => {
    if (ship.has(o) || !(o.isMesh || o.isSprite || o.isPoints || o.isLine) || o.userData.perfPool) return;
    if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry && o.geometry.boundingSphere && o.geometry.boundingSphere.radius * o.getWorldScale(_pw).x > 4000) return;   // sky, stars, the planet
    let p = o; while (p && p !== scene) { if (p === camera || p.userData.cargoBody || p.userData.pick) return; p = p.parent; }   // things held in the hands, cargo, handles
    o.updateMatrixWorld(); const e = o.matrixWorld.elements; o.userData.portalAt = [e[12], e[13], e[14]];
    PORTAL.outer.push(o);
  });
  PORTAL.on = true;
}
function portalSees(b) {
  PORTAL.box.min.set(b[0], b[1], b[2]); PORTAL.box.max.set(b[3], b[4], b[5]); PORTAL.box.applyMatrix4(SHIP.matrixWorld);
  return PORTAL.fr.intersectsBox(PORTAL.box);
}
function portalHide(cam = camera) {
  if (!PORTAL.on) return;
  portalShow();
  const c = V().copy(cam.getWorldPosition(_pc)); SHIP.worldToLocal(c); const H = PORTAL.hull;
  const inside = Math.abs(c.x) < H.x && c.y > H.y0 && c.y < H.y1 && c.z > H.z0 && c.z < H.z1;
  cam.updateMatrixWorld(); PORTAL.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); PORTAL.fr.setFromProjectionMatrix(PORTAL.m4);
  // in the cockpit itself the canopy fills the view: nothing to cull
  // rooms: the hold (aft of the door at z -2.15), the living deck, the cockpit (fore of the door at z -11.45). A shut door
  // hides what lies wholly past it, and an opening counts only if the camera's room reaches it through open doors.
  const D = SH.doors, open0 = D[0] && D[0].open > .02, open1 = D[1] && D[1].open > .02;
  const room = c.z < D[1].z ? 2 : c.z < D[0].z ? 1 : 0;   // 0 hold, 1 living deck, 2 cockpit
  if (inside && c.y < DECK.up - .1) {   // the doors are on the lower deck; the upper deck is one open space
    const cut = []; if (room === 0 && !open0) cut.push([-99, D[0].z + .05]); if (room <= 1 && !(room === 0 ? open0 && open1 : open1)) cut.push([-99, D[1].z + .05]);
    if (room === 2 && !open1) cut.push([D[1].z - .05, 99]); if (room >= 1 && !(room === 2 ? open1 && open0 : open0)) cut.push([D[0].z - .05, 99]);
    if (cut.length) for (const o of PORTAL.room) { if (!o.visible) continue; const z = o.userData.pz;
      if (cut.some(([lo, hi]) => (lo < -50 ? z[1] < hi : z[0] > lo))) { o.visible = false; PORTAL.hid.push(o); } }
  }
  const reach = (r) => room === r || (Math.abs(room - r) === 1 ? (Math.min(room, r) === 0 ? open0 : open1) : open0 && open1);
  if (inside && c.z < -33.4) { PORTAL.n = PORTAL.hid.length; return; }   // on the bridge the canopy fills the view
  for (const [i, g] of PORTAL.gates.entries()) if ((!g.open || g.open()) && (!inside || reach(i === 0 ? 2 : 0)) && portalSees(g.b)) { PORTAL.n = PORTAL.hid.length; return; }
  // only what stays put: a container carried out of the hold, a cart rolled in, a ship passing by are always drawn
  if (inside) { PORTAL.inv.copy(SHIP.matrixWorld).invert(); for (const o of PORTAL.outer) { if (!o.visible) continue; const e = o.matrixWorld.elements, a = o.userData.portalAt;
      if (Math.abs(e[12] - a[0]) + Math.abs(e[13] - a[1]) + Math.abs(e[14] - a[2]) > .02) continue;
      _pw.set(e[12], e[13], e[14]).applyMatrix4(PORTAL.inv);   // standing in the hold (a cart, a crate set down there) is not behind the hull
      if (Math.abs(_pw.x) < H.x && _pw.y > H.y0 && _pw.y < H.y1 && _pw.z > H.z0 && _pw.z < H.z1 + 4) continue;
      o.visible = false; PORTAL.hid.push(o); } }
  else for (const o of PORTAL.inner) { if (!o.visible) continue; let p = o.parent; while (p && p !== SHIP) p = p.parent; if (!p) continue; o.visible = false; PORTAL.hid.push(o); }
  PORTAL.n = PORTAL.hid.length;
}
function portalShow() { for (const o of PORTAL.hid) o.visible = true; PORTAL.hid.length = 0; }
// ================= light that glows: an HDR frame and our own bloom =================
// The scene renders into a half-float target, so a screen or a lamp can be brighter than white. Bright parts are cut out at
// half resolution (threshold 1.0, soft knee), blurred with a separable gaussian and added back before ACES and sRGB, so
// every lit screen and nav light carries a soft halo of 6-12 px. Four extra fullscreen draws in all. three r149 ships no
// post-processing in three.min.js, so the passes are written here. The low quality tier drops it and renders straight.
const POST = { on: false, k: .8, thr: 1.0, rt: null, a: null, b: null, quad: null, cam: null, mats: {}, w: 0, h: 0 };
if (!TEST) {
  const gl2 = renderer.capabilities.isWebGL2;
  POST.on = gl2 && !/nobloom/.test(location.hash);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mk = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
  POST.mats.bright = mk(`uniform sampler2D tSrc; uniform vec2 px; uniform float thr; varying vec2 vUv;
    void main(){ vec3 c = .25 * (texture2D(tSrc, vUv + px * vec2(-.5,-.5)).rgb + texture2D(tSrc, vUv + px * vec2(.5,-.5)).rgb
      + texture2D(tSrc, vUv + px * vec2(-.5,.5)).rgb + texture2D(tSrc, vUv + px * vec2(.5,.5)).rgb);
      float l = max(c.r, max(c.g, c.b)); float knee = .35 * thr; float s = clamp(l - thr + knee, 0., 2. * knee); s = s * s / (4. * knee + 1e-4);
      float w = max(s, l - thr) / max(l, 1e-4); vec3 o = c * w;
      if (!(o.r + o.g + o.b < 1e5)) o = vec3(0.);   // a NaN or inf pixel would bleed through every blur pass and black out the frame
      gl_FragColor = vec4(min(o, vec3(24.)), 1.); }`, { tSrc: { value: null }, px: { value: new T.Vector2() }, thr: { value: POST.thr } });
  POST.mats.blur = mk(`uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tSrc, vUv).rgb * .2270270270;
      c += (texture2D(tSrc, vUv + dir * 1.3846153846).rgb + texture2D(tSrc, vUv - dir * 1.3846153846).rgb) * .3162162162;
      c += (texture2D(tSrc, vUv + dir * 3.2307692308).rgb + texture2D(tSrc, vUv - dir * 3.2307692308).rgb) * .0702702703;
      gl_FragColor = vec4(c, 1.); }`, { tSrc: { value: null }, dir: { value: new T.Vector2() } });
  POST.mats.comp = new T.ShaderMaterial({ uniforms: { tScene: { value: null }, tBloom: { value: null }, k: { value: POST.k } }, vertexShader: vs,
    fragmentShader: `uniform sampler2D tScene; uniform sampler2D tBloom; uniform float k; varying vec2 vUv;
      void main(){ vec3 sc = texture2D(tScene, vUv).rgb, bl = texture2D(tBloom, vUv).rgb;
        if (!(sc.r + sc.g + sc.b < 1e5)) sc = vec3(0.); if (!(bl.r + bl.g + bl.b < 1e5)) bl = vec3(0.);
        gl_FragColor = vec4(sc + k * bl, 1.);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`, depthTest: false, depthWrite: false, toneMapped: true });
  POST.quad = new T.Mesh(new T.PlaneGeometry(2, 2), POST.mats.comp); POST.quad.frustumCulled = false;
  POST.scene = new T.Scene(); POST.scene.add(POST.quad); POST.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
function postSize() {
  const s = renderer.getDrawingBufferSize(new T.Vector2()), w = s.x, h = s.y;
  if (w === POST.w && h === POST.h && POST.rt) return;
  POST.w = w; POST.h = h; [POST.rt, POST.a, POST.b].forEach(r => r && r.dispose());
  POST.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 });
  const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), o = { type: T.HalfFloatType, depthBuffer: false };
  POST.a = new T.WebGLRenderTarget(hw, hh, o); POST.b = new T.WebGLRenderTarget(hw, hh, o);
}
function pass(mat, target) { POST.quad.material = mat; renderer.setRenderTarget(target); renderer.render(POST.scene, POST.cam); }
// the one call that draws a frame: straight to the screen when bloom is off, through the HDR target when it is on
// the culling (rooms behind shut doors, the world behind the hull, sub-pixel details) runs inside the draw, against the camera
// that actually draws: a camera placed right before the draw (a cut, a photo pose) culls for where it is, not where it was
scene.onBeforeRender = (r, s, cam) => { if (cam === camera && POST.cull) { POST.cull = false; portalHide(cam); perfDetail(cam); } };
function drawFrame() {
  POST.cull = true;
  if (!POST.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); portalShow(); return; }
  postSize();
  renderer.setRenderTarget(POST.rt); renderer.render(scene, camera); portalShow();
  const m = POST.mats, hw = POST.a.width, hh = POST.a.height;
  m.bright.uniforms.tSrc.value = POST.rt.texture; m.bright.uniforms.px.value.set(1 / POST.w, 1 / POST.h); pass(m.bright, POST.a);
  m.blur.uniforms.tSrc.value = POST.a.texture; m.blur.uniforms.dir.value.set(1.5 / hw, 0); pass(m.blur, POST.b);
  m.blur.uniforms.tSrc.value = POST.b.texture; m.blur.uniforms.dir.value.set(0, 1.5 / hh); pass(m.blur, POST.a);
  m.comp.uniforms.tScene.value = POST.rt.texture; m.comp.uniforms.tBloom.value = POST.a.texture; m.comp.uniforms.k.value = POST.k; pass(m.comp, null);
}
// ================= combat, wave 1: pirates pull K-12 out of the corridor on the run to the belt =================
// Ported from Misha's slice A «Бой, срез А: кабина» (ref-misha-combat-arcade.html), adapted to the freighter instead of
// pasted in as a second engine. Taken from it, and only this (DECISIONS.md, «Что взято из среза А Миши», has the list):
//  - the lead solution: intercept() is the same quadratic, |P + Vr t| = s t, and the lead point drawn on the visor;
//  - bolts: speeds 950 ours / 520 theirs, closest-pass hit test segDist() on the segment a bolt sweeps in a frame,
//    one InstancedMesh of 160 per side;
//  - the enemy loop: attack / break with a random aim jitter, turn-limited steering, fire only inside .07 rad and 800 m;
//  - heat: +.022 per shot on weapons power (else +.034), .33/s cooling, overheat at 1, clears under .35; gimbal assist
//    inside .05 rad of the lead; fire cadence .085 s on weapons power, else .12 s;
//  - shield first, then hull, with trauma; shield regen faster and sooner on shield power;
//  - the visor: brackets, the lead and its dashed line, shield / hull / heat bars, a red hit vignette, cracks when the
//    hull is under 60 (since ПВ-033 П0 it is drawn 1:1 on its own layer in Star Citizen's layout, see «the visor» below);
//  - the head: trauma, plus a lean against the turn rate (since П0 the trauma moves the eye in the cabin, no turn);
//  - the safety switch you flip by hand: hold F to look around, look at the switch, click;
//  - the headless pilot behind __combat.simulate (aims at the lead, fires when close), after __arcade.simulate.
// Not taken: Misha's drones' bodies, his arena, his own ship and flight model, his menus. The ship, its flight, its
// radio, its screens and its corridor are the cargo slice's own.
// What is new here: named standard modules that take the damage and a wear log, pirates who want the cargo and so go
// for the engine and the shield, the 30-second choice (run, drop a pallet, fight), the four outcomes, the escort
// staying at its patrol border, two S1 gun mounts on the hull and a weapons panel by the right knee.

// ---------- state ----------
// ph: '' | 'warn' (the 30 s ultimatum) | 'fight' | 'over' (an outcome is set, the corridor comes back in a few seconds)
const CMB = { on: false, ph: '', t: 0, warn: 30, choice: '', armed: false, guard: false, pw: 'b', pip: { w: 2, s: 2, e: 2 }, pwF: 0, heat: 0, hot: false, fcd: 0, gun: 0,
  shield: 100, hull: 100, sinceHit: 99, trauma: 0, hitF: 0, shF: 0, tgt: null, shots: 0, hits: 0, outcome: '', overT: 0, big: '', bigT: 0,
  alarm: 0, said: {}, sim: null, visT: 0, pvT: 0, giveUp: 150, endAt: 0, resumed: false,
  hm: { k: '', t: -9 }, hmSnd: 0, arcs: [], face: { f: 0, r: 0, b: 0, l: 0 }, cracks: [] };
// the power: three pools of 0..4 pips, six in all (after Elite's pips and Star Citizen's pools, ПВ-033 Б-7). Balance by
// default; keys 1/2/3 (or the panel's keys) pick a preset, the same key again goes back to balance.
const PW_SET = { b: { w: 2, s: 2, e: 2 }, w: { w: 4, s: 2, e: 0 }, s: { w: 1, s: 4, e: 1 }, e: { w: 0, s: 2, e: 4 } };
// what a pip buys: fire interval, heat per shot and damage by weapon pips; shield regen per second and the wait before
// it by shield pips; thrust and run charge by engine pips. Two pips is the old default; four is the old exclusive mode.
const PIP_W = { cd: [0, .16, .12, .1, .085], heat: [0, .04, .034, .028, .022], dmg: [0, 7, 8, 9, 10] };
const PIP_S = { rate: [0, 6, 10, 16, 22], wait: [9, 4.5, 3.5, 2.5, 2] };
const PIP_E = { thr: [.75, .88, 1, 1.12, 1.25], chg: [.6, .8, 1, 1.25, 1.5] };
const FIRE = { down: false };
// the standard modules (Star Citizen-style component slots); h is health 0..1, hp the points behind it
const MODS = {
  shield: { name: 'Генератор щита ГЩ-2 «Заслон»', short: 'ЩИТ', hp: 60, h: 1 },
  engine: { name: 'Маршевый двигатель МД-40', short: 'ДВИГ', hp: 80, h: 1 },
  life: { name: 'Жизнеобеспечение ЖО-3', short: 'ЖО', hp: 60, h: 1 },
  gunL: { name: 'Орудие S1 левое «Оса»', short: 'ОР Л', hp: 40, h: 1 },
  gunR: { name: 'Орудие S1 правое «Оса»', short: 'ОР П', hp: 40, h: 1 },
};
const MOD_KEYS = ['shield', 'engine', 'life', 'gunL', 'gunR'];
// the wear log: wear on a module comes only from an entry here (repairs and the hangar read this, not the bars)
const WEAR = [];
S.wear = WEAR;
const BOLT_V = 950, FOE_BOLT_V = 520;
const PATROL_R = 6000;   // the escort's patrol border, metres from СТ-400 (see 06f and DECISIONS.md)

// safe from files that load before this one (a const is out of reach until its file has run)
function cmbOn() { try { return CMB.on; } catch (err) { return false; } }
// thrust and charge read the engine; flyTick multiplies its acceleration by this
function cmbThrustK() { return (.2 + .8 * MODS.engine.h) * (CMB.on ? PIP_E.thr[CMB.pip.e] : 1); }

// ---------- temporaries: nothing is allocated in the per-frame loops ----------
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _up = V(0, 1, 0), _zero = V(), Z1 = V(0, 0, 1);
const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _s = V(1, 1, 1);

// ---------- Misha's math ----------
// time for a bolt at speed s to meet a target at relative position P moving at relative velocity Vr; -1 if never
function intercept(P, Vr, s) {
  const a = Vr.dot(Vr) - s * s, b = 2 * P.dot(Vr), c = P.dot(P);
  if (Math.abs(a) < 1e-6) return b < 0 ? -c / b : -1;
  const disc = b * b - 4 * a * c; if (disc < 0) return -1;
  const r = Math.sqrt(disc), t1 = (-b - r) / (2 * a), t2 = (-b + r) / (2 * a);
  const t = Math.min(t1, t2) > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
  return t > 0 ? t : -1;
}
// where to aim from `from` (moving at vFrom) to hit `to` (moving at vTo) with a bolt at speed s; writes into out
function leadPoint(from, vFrom, to, vTo, s, out) {
  _e.copy(to).sub(from); _f.copy(vTo).sub(vFrom);
  const t = intercept(_e, _f, s);
  return out.copy(to).addScaledVector(_f, t > 0 ? t : 0);
}
// closest distance from c to the segment a-b
function segDist(a, b, c) {
  _e.copy(b).sub(a); const L = _e.lengthSq();
  const t = L > 1e-9 ? clamp(_f.copy(c).sub(a).dot(_e) / L, 0, 1) : 0;
  return _f.copy(a).addScaledVector(_e, t).distanceTo(c);
}

// ---------- the pirates: human ships, scrappy, mismatched, nothing like the escort's clean darts ----------
const PCOL = { rust: 0x8a4a2a, primer: 0x6e7168, green: 0x5d6b4f, patch: 0xb8a23a, dark: 0x2a2a28, blue: 0x3d6aa0 };
const CY = (r1, r2, h, x, y, z, col, rx = Math.PI / 2, ry = 0, rz = 0, seg = 10) => ({ geo: new T.CylinderGeometry(r1, r2, h, seg), m: PM(x, y, z, rx, ry, rz), col });
const CN = (r, h, x, y, z, col, seg = 10) => ({ geo: new T.ConeGeometry(r, h, seg), m: PM(x, y, z, Math.PI / 2), col });
// nose toward +z (Object3D.lookAt convention), sizes in metres
const PIR_GEO = {
  // «Жадный»: a salvage tug with a claw, an interdictor dish bolted on top, four engines that do not match
  tug: () => {
    const P = [];
    P.push(BX(8, 5, 16, 0, 0, 0, PCOL.rust)); P.push(BX(8.1, 1.2, 6, 0, 1.4, -3, PCOL.primer));
    P.push(BX(5, 3, 5, 0, 3.6, 4, PCOL.primer)); P.push(BX(4, .8, .12, 0, 4.1, 6.56, 0x15120f, 0xffb070, 1.6));
    for (const s of [-1, 1]) {
      P.push(BX(1.2, 1.2, 9, s * 3.2, -1.2, 11.5, PCOL.dark, 0, 1, 0, -s * .12)); P.push(BX(1.8, 1.8, 1.6, s * 2.5, -1.2, 16.2, PCOL.patch, 0, 1, 0, -s * .5));
      P.push(BX(.2, 3, 4.5, s * 4.08, .2, 2 + s, s < 0 ? PCOL.green : PCOL.patch));
    }
    P.push(BX(.6, 3.4, .6, -2.4, 4.2, -3, PCOL.dark)); P.push(CY(3.4, 1.0, 1.0, -2.4, 6.4, -3, PCOL.primer, -.6, 0, 0, 14)); P.push(BX(.5, .5, .5, -2.4, 6.6, -2.6, 0x15120f, 0xb070ff, 3));
    [[-2.7, 1.7, 1.5], [2.7, 1.7, 1.1], [-2.7, -1.6, 1.2], [2.7, -1.6, 1.6]].forEach(([x, y, r], i) => {
      P.push(CY(r, r * 1.15, 3.4, x, y, -9.6, i % 2 ? PCOL.dark : PCOL.primer)); P.push(BX(r * 1.5, r * 1.5, .2, x, y, -11.4, 0x15120f, 0xff8a3a, 2.6));
    });
    P.push(BX(2.5, 2.5, .15, 4.06, -1.5, -5, PCOL.patch, 0, 1, 0, Math.PI / 2));
    return mergeParts(P);
  },
  // «Шнырь»: a pod on one big engine, one wing, and a cargo container welded on as the other wing
  dog: () => {
    const P = [];
    P.push(CY(1.6, 1.6, 7, 0, 0, 1, PCOL.green)); P.push(CN(1.6, 3, 0, 0, 6, PCOL.green));
    P.push(CY(2.2, 2.4, 5, 0, 0, -4.5, PCOL.dark)); P.push(BX(3.4, 3.4, .2, 0, 0, -7.1, 0x15120f, 0xff7a30, 2.8));
    P.push(BX(7, .4, 3.4, 4.6, 0, -.5, PCOL.primer, 0, 1, 0, 0, -.12)); P.push(BX(1.4, .45, 1.4, 7.4, -.3, -.6, PCOL.rust));
    P.push(BX(2.4, 2.4, 5, -3.6, -.3, -.5, PCOL.blue)); P.push(BX(2.46, .32, 5.06, -3.6, .6, -.5, PCOL.patch));
    P.push(BX(1.4, .6, 1.6, 0, 1.4, 3.5, 0x15120f, 0xff9a50, 1.1)); P.push(BX(.3, .3, 3, 0, -1.5, 5.5, PCOL.dark));
    return mergeParts(P);
  },
  // «Ржавый»: a mining drone with a drill, a cab grafted on and two tanks of different colours
  drill: () => {
    const P = [];
    P.push(BX(5, 4, 6, 0, 0, 0, PCOL.rust)); P.push(CN(1.9, 5, 0, -.3, 5.4, PCOL.primer, 12));
    P.push(CY(1.2, 1.2, 5, 3.4, -.5, -.5, PCOL.patch)); P.push(CY(1.1, 1.1, 4.4, -3.4, -.4, -.2, PCOL.green));
    for (const s of [-1, 1]) { P.push(CY(.8, .95, 2, s * 1.4, .9, -4, PCOL.dark)); P.push(BX(1.3, 1.3, .2, s * 1.4, .9, -5.1, 0x15120f, 0xff8a3a, 2.6)); }
    P.push(BX(.3, 2.6, .3, 1.5, 3.1, -1, PCOL.dark)); P.push(BX(3, .25, 3, -.5, 2.1, .5, PCOL.green, 0, 1, 0, .3, 0));
    P.push(BX(2.4, 1.6, 2, 0, 2.6, 1.6, PCOL.primer)); P.push(BX(2, .5, .1, 0, 2.9, 2.62, 0x15120f, 0xffb070, 1.3));
    return mergeParts(P);
  },
};
// who: the radio key; r: hit radius; hp0: points; sp: attack speed; turn: rad/s; dmg: per bolt; cd: between bolts
const PIR_DEF = [
  { id: 'tug', name: '«Жадный»', who: 'pirB', geo: 'tug', r: 11, hp0: 320, sh0: 120, sys0: 90, sp: 190, turn: .7, dmg: 6, cd: 1.05, burst: 2, hold: [-200, 70, -650], from: [-300, 120, -2600], eng: [[-2.7, 1.7, -11.6], [2.7, 1.7, -11.6], [-2.7, -1.6, -11.6], [2.7, -1.6, -11.6]], bea: [0, 5.4, 4] },
  { id: 'dog', name: '«Шнырь»', who: 'pirS', geo: 'dog', r: 7, hp0: 210, sh0: 70, sys0: 55, sp: 250, turn: 1.7, dmg: 4, cd: .22, burst: 4, hold: [480, -40, -150], from: [1800, 60, -700], eng: [[0, 0, -7.3]], bea: [0, 1.8, 1] },
  { id: 'drill', name: '«Ржавый»', who: 'pirR', geo: 'drill', r: 7, hp0: 210, sh0: 70, sys0: 55, sp: 235, turn: 1.55, dmg: 4, cd: .26, burst: 4, hold: [-520, 80, 120], from: [-1900, -80, -300], eng: [[-1.4, .9, -5.3], [1.4, .9, -5.3]], bea: [1.5, 4.5, -1] },
];
const PIRS = PIR_DEF.map(d => {
  const g = new T.Mesh(PIR_GEO[d.geo](), trafMat); g.visible = false; g.userData.cb = 1; g.frustumCulled = true; scene.add(g);
  const eng = d.eng.map(([x, y, z]) => lamp(g, x, y, z, 0xff7a30, d.id === 'tug' ? 4.5 : 4, 3));
  const bea = blinker(g, d.bea[0], d.bea[1], d.bea[2], 0xe2574c, 1.1, Math.random(), 3);
  // navigation lights after the usual rule (red on the left, green on the right, white at the tail), so a pirate reads as a
  // ship at fight range and not as a dot (ПВ-033 Б-4); their size is held to a few pixels at any range in pirLights
  const nav = [lamp(g, -d.r * .62, d.r * .1, 0, 0xff3a2a, 1.2, 4), lamp(g, d.r * .62, d.r * .1, 0, 0x3aff7a, 1.2, 4), lamp(g, 0, d.r * .25, -d.r * .7, 0xffffff, 1.2, 3)];
  return Object.assign({}, d, { g, eng, bea, nav, sh: d.sh0, sys: d.sys0, shT: 9, hitF: 0, pos: g.position, vel: V(), fwd: V(0, 0, 1), hp: d.hp0, st: 'off', t: 0, cdT: 0, shot: 0, jit: V(), jitT: 0, spin: V(), aimP: V(), vis: false });
});
function pirAlive(p) { return p.st !== 'off' && p.st !== 'gone'; }
function pirArmed(p) { return p.st === 'attack' || p.st === 'break' || p.st === 'dock' || p.st === 'hold' || p.st === 'arrive'; }

// ---------- bolts: one instanced mesh per side, pooled ----------
const BOLTS = (() => {
  const mk = (col, len, w, k) => {
    const im = new T.InstancedMesh(new T.BoxGeometry(w, w, 1), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 160);
    im.count = 0; im.frustumCulled = false; im.userData.cb = 1; scene.add(im);
    const pool = []; for (let i = 0; i < 160; i++) pool.push({ p: V(), o: V(), v: V(), life: 0, dmg: 0, src: null });
    return { im, pool, n: 0, len };
  };
  // ours a cyan tracer, theirs orange-red: colour, not a white plank, says whose bolt it is (ПВ-033 Б-2, Everspace 2)
  return { ours: mk(0x3fd8ff, 16, .45, 2.4), theirs: mk(0xff5a2a, 12, .6, 3.2) };
})();
function boltAdd(B, from, vel, life, dmg, src) {
  if (B.n >= B.pool.length) return;
  const b = B.pool[B.n++]; b.p.copy(from); b.o.copy(from); b.v.copy(vel); b.life = life; b.dmg = dmg; b.src = src;
}
// ---------- blasts: pooled glow sprites for hits, muzzle flashes and the disabled ships' sparks ----------
const BLAST = [];
for (let i = 0; i < 14; i++) { const s = lamp(scene, 0, -1e5, 0, 0xffa060, 1, 4); s.visible = false; BLAST.push({ s, t: 9, dur: .4, size: 4 }); }
let blastI = 0;
function blastAt(p, size, dur, col) {
  const b = BLAST[blastI = (blastI + 1) % BLAST.length]; b.s.position.copy(p); b.t = 0; b.dur = dur; b.size = size; b.s.visible = true;
  b.s.material.color.set(col || 0xffa060).multiplyScalar(4);
}

// ---------- the guns: two fixed forward S1 mounts on the nose cheeks, visible on the hull ----------
// ship frame: nose -z; the cockpit walls end at x ±2.95, the nose tapers from z -17.25
const MUZ = [V(-3.12, 1.5, -17.05).add(CK_OFF), V(3.12, 1.5, -17.05).add(CK_OFF)];   // on the bridge's nose cheeks (CKROOT, 02s)
const GUNS = [];
{
  const base = std({ color: 0x3a4148, metalness: .7, roughness: .4 }), dark = std({ color: 0x15181b, metalness: .6, roughness: .5 });
  for (const [i, s] of [-1, 1].entries()) {
    const m = new T.Group(); m.position.set(s * 3.12, 1.5, -14.6).add(CK_OFF); SHIP.add(m);
    box(.18, .9, 1.6, base, -s * .09, 0, 0, m);                             // the mount plate on the hull wall: the S1 hardpoint
    const ring = cyl(.34, .34, .16, dark, 14, m); ring.rotation.z = Math.PI / 2; ring.position.x = s * .1;   // the gimbal ring
    box(.42, .42, 1.3, base, s * .2, 0, -.5, m);                           // the housing
    const bar = cyl(.08, .1, 1.5, dark, 10, m); bar.rotation.x = Math.PI / 2; bar.position.set(s * .2, 0, -1.85);   // the barrel
    screen(m, .3, .14, 64, 32, (c, w, h) => label(c, w, h, 'S1', { bg: '#b8a23a', fg: '#15181c' }), V(s * .413, 0, -.25), s * Math.PI / 2);   // the size plate, outboard
    const fl = lamp(SHIP, MUZ[i].x, MUZ[i].y, MUZ[i].z - .2, 0x9ff0ff, .1, 5); fl.visible = false;
    GUNS.push({ m, fl, k: 0 });
  }
}
// ---------- the shield bubble: a back-faced ellipsoid around the hull that flashes when it takes a bolt ----------
const BUBBLE = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({ color: 0x63d3d8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.BackSide, toneMapped: false }));
// round the two-deck hull and its pods (02s3); v2: round the 90 m hull, its blades (x ±30) and the nacelles' tails (z 42)
if (V2ON) { BUBBLE.scale.set(40, 15, 62); BUBBLE.position.set(0, 9, -4); } else { BUBBLE.scale.set(15, 9, 34); BUBBLE.position.set(0, 4, -14); }
BUBBLE.visible = false; BUBBLE.userData.cb = 1; BUBBLE.renderOrder = 4; SHIP.add(BUBBLE);
// where bolts hit the freighter: three spheres along the hull, each with the modules it can reach
const ZONES = V2ON ? [   // v2 (02s6): along the body from the bridge to the main engine, and the two nacelles
  { p: V(0, 10, -44), r: 7, mods: [['gun', .55], ['life', .45]] },          // the bridge and the nose
  { p: V(0, 8, -30), r: 8, mods: [['life', .6], ['shield', .4]] },          // the support stations, the pods; the forward bay and the lock
  { p: V(0, 8, -15), r: 8.5, mods: [['life', .5], ['shield', .5]] },        // the rec room, the mid bay
  { p: V(0, 9, 0), r: 10, mods: [['shield', .6], ['life', .4]] },           // the cabins, the medical post
  { p: V(0, 9, 18), r: 10, mods: [['engine', .6], ['shield', .4]] },        // engineering (the power plant, the module bays) over the hold
  { p: V(0, 8, 34), r: 8, mods: [['engine', .85], ['shield', .15]] },       // the main engine over the ramp
  { p: V(-19, 8, 2), r: 7, mods: [['engine', .7], ['shield', .3]] }, { p: V(19, 8, 2), r: 7, mods: [['engine', .7], ['shield', .3]] },
  { p: V(-19, 8, 26), r: 7, mods: [['engine', .9], ['shield', .1]] }, { p: V(19, 8, 26), r: 7, mods: [['engine', .9], ['shield', .1]] },
] : [
  { p: V(0, 5.7, -33), r: 6, mods: [['gun', .55], ['life', .45]] },         // the bridge and its nose (02s3)
  { p: V(0, 3.5, -20), r: 7, mods: [['shield', .55], ['life', .45]] },      // engineering under the support stations
  { p: V(0, 3.5, -6), r: 6.5, mods: [['shield', .6], ['life', .4]] },
  { p: V(0, 3, 8), r: 7, mods: [['engine', .85], ['shield', .15]] },
];
const ZW = ZONES.map(() => V());
const ENGINE_PT = V2ON ? V(0, 8, 38) : V(0, 3, 11);

// ---------- the weapons and power controls ----------
// Since the cockpit after Drake's Cutter (18.12) there is no panel at the knee (ПВ-033: none on the first day): the safety
// with its red cover, the cargo drop and the power presets are big buttons on the module panel low on the right (06d,
// MPANEL), the presets also on the power screen's keys; P and 1-4 do the same from the keyboard.
const PW_NAME = { b: 'БАЛАНС', w: 'БОЙ', s: 'ЩИТ', e: 'БЕГ' }, PW_LONG = { b: 'баланс 2·2·2', w: 'бой: оружие 4, щит 2', s: 'щит 4, оружие и двигатель по 1', e: 'бег: двигатель 4, щит 2, оружие без питания' };
const LIFE_CB = {
  cbArm() {
    if (!S.power) { play('deny'); return say('Борт обесточен'); }
    if (CMB.armed) { CMB.armed = false; CMB.guard = false; play('switch'); return say('Оружие на предохранителе'); }
    if (!CMB.guard) { CMB.guard = true; play('guard'); return say('Колпачок поднят. Ещё клик: боевой режим'); }
    CMB.armed = true; play('switch'); say('Оружие: боевое. ЛКМ огонь, T цель');
    if (CMB.on && CMB.ph === 'warn') cmbFight('arm');
  },
  cbDrop() {
    if (!CMB.on || CMB.ph === 'over') { play('deny'); return say('Сброс груза только при перехвате'); }
    if (!CMB.dropArm) { CMB.dropArm = true; CMB.dropT = now; play('guard'); return say('Сброс груза: ещё раз, чтобы отдать платформу. Или B дважды'); }
    cmbDrop();
  },
};
for (const k of ['w', 's', 'e', 'b']) LIFE_CB['cbPw:' + k] = () => cmbPower(k);
Object.assign(LIFE, LIFE_CB);
Object.assign(LIFE_NAME, {
  cbArm: () => CMB.armed ? 'Оружие: на предохранитель' : CMB.guard ? 'Оружие: боевой режим' : 'Предохранитель оружия: поднять колпачок',
  cbDrop: () => CMB.dropArm ? 'Сбросить платформу пиратам' : 'Сброс груза: снять защиту',
  'cbPw:w': () => 'Питание: бой (1)', 'cbPw:s': () => 'Питание: щит (2)', 'cbPw:e': () => 'Питание: бег (3)', 'cbPw:b': () => 'Питание: баланс (4)',
});
function cmbPower(k) {
  if (!S.power) { play('deny'); return; }
  if (CMB.pw === k && k !== 'b') k = 'b';   // the same preset again: back to balance
  if (CMB.pw === k) return;
  CMB.pw = k; Object.assign(CMB.pip, PW_SET[k]); CMB.pwF = 1;
  // each preset has its own sound: a rising pair for the guns, a soft sweep for the shield, a low pulse for the engine
  if (k === 'w') { play('click'); cmbSfx('pwW'); } else if (k === 's') { play('click'); cmbSfx('pwS'); } else if (k === 'e') { play('click'); cmbSfx('pwE'); } else { play('click'); cmbSfx('pwB'); }
  say('Питание: ' + PW_LONG[k]);
}

// ---------- the visor: the helmet's projection, drawn 1:1 in screen pixels ----------
// The carrier is the pilot's helmet visor (BODY-3). It is drawn on its own transparent canvas laid over the frame pixel for
// pixel, so a 20 px letter is 20 px on the screen: the old plane at .4 m stretched a 1024x576 canvas 1.32 times and the
// letters came out 27-32 px (ПВ-033 Б-6). Layout after Star Citizen's HUD: own ship left of the centre, the target right
// of it, the centre holds only the sight (the cross where the guns converge, the lead, the hit marker, the damage arcs);
// the ultimatum and the run charge on top, the radio as one band under them. No text in the centre third, nothing over
// the cockpit's screens (06d).
// Sizes go with the frame height (u = 1 at 1080 px): letters 20-26 px at Full HD, never under 18 (ПВ-026).
const VIS = { c: null, g: null, w: 1920, h: 1080, on: false, u: 1 };
if (!TEST) { VIS.c = document.getElementById('visor'); VIS.g = VIS.c ? VIS.c.getContext('2d') : null; }
const VC = { red: '#ff5a3a', amber: '#f0b22e', cyan: '#63d3d8', green: '#7fd8a0', ink: '#e8eef2', dim: 'rgba(232,238,242,.6)', bg: 'rgba(4,10,14,.6)', orange: '#ff9a3a' };
// world point to visor pixels; null when it is behind the eye
function visPt(p, out) {
  _d.copy(p).project(camera);
  if (_d.z > 1) return null;
  out[0] = (_d.x + 1) / 2 * VIS.w; out[1] = (1 - _d.y) / 2 * VIS.h; return out;
}
// pixels per radian at the centre of the frame
function visPxRad() { return VIS.h / 2 / Math.tan(camera.fov * Math.PI / 360); }
const _vp = [0, 0], _vl = [0, 0], _vb = [0, 0], _vm = new T.Matrix4();
const vf = n => Math.max(n >= 18 ? 18 : n, Math.round(n * clamp(VIS.u, .8, 1.6)));
function vtxt(c, s, x, y, size, col, align = 'left', wt = 600, font = FT) { c.font = wt + ' ' + vf(size) + 'px ' + font; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'top'; c.fillText(s, x, y); c.textAlign = 'left'; }
// a labelled bar: the label on the left, the value on the right, the bar under them; returns the next row's y
function vbar(c, x, y, w, k, col, lab, val) {
  vtxt(c, lab, x, y, 20, col, 'left', 600, FT);
  if (val !== undefined) vtxt(c, val, x + w, y, 20, col, 'right', 600, FM);
  const by = y + vf(25), bh = vf(7);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, by, w, bh);
  c.fillStyle = col; c.fillRect(x, by, w * clamp(k, 0, 1), bh);
  return by + bh + vf(10);
}
function vpanel(c, x, y, w, h) { c.fillStyle = VC.bg; c.fillRect(x, y, w, h); }
// where the guns point: they converge at the target's range (Star Citizen's fixed-gun convergence), 600 m with no target
const BORE = V();
function boreAt(out) {
  const t = CMB.tgt, D = t && pirAlive(t) && t.st !== 'disabled' ? clamp(t.pos.distanceTo(SHIP.position), 120, 1500) : 600;
  SHIP.updateMatrixWorld();
  return out.set(0, 1.5, -17.05 - D).add(CK_OFF).applyMatrix4(SHIP.matrixWorld);
}
// a direction on the screen toward a world point, also for points behind the eye: the angle in screen terms (0 is right,
// y down) and whether the point is inside the frame
function visDir(p) {
  _vm.copy(camera.matrixWorldInverse); _d.copy(p).applyMatrix4(_vm);
  const inFront = _d.z < 0;
  let a = Math.atan2(-_d.y, _d.x); if (Math.abs(_d.x) + Math.abs(_d.y) < 1e-6) a = Math.PI / 2;
  return { a, inFront };
}
function drawVisor(c, w, h) {
  VIS.w = w; VIS.h = h; VIS.u = h / 1080;
  c.clearRect(0, 0, w, h);
  if (!CMB.on && CMB.bigT <= 0 && !CMB.armed) return;
  const u = VIS.u, cx = w / 2, cy = h / 2, R = visPxRad();
  // the red vignette after a hull hit
  if (CMB.hitF > .02) {
    const g = c.createRadialGradient(cx, cy, h * .35, cx, cy, h * 1.05); g.addColorStop(0, 'rgba(255,40,20,0)'); g.addColorStop(1, 'rgba(255,40,20,' + (CMB.hitF * .5).toFixed(3) + ')');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  // cracks in the visor glass once the hull is under 60, where the hits came from (CMB.cracks, from cmbHitShip)
  if (CMB.hull < 60 && CMB.cracks.length) {
    c.strokeStyle = 'rgba(220,235,245,.4)'; c.lineWidth = 1.5;
    for (const k of CMB.cracks) {
      let x = cx + Math.cos(k.a) * h * k.r, y = cy + Math.sin(k.a) * h * k.r; c.beginPath(); c.moveTo(x, y);
      for (let j = 1; j < 6; j++) { x += (((k.s * 53 + j * 97) % 90) - 45) * u; y += (((k.s * 71 + j * 43) % 70) - 35) * u; c.lineTo(x, y); }
      c.stroke();
    }
  }
  if (!(CMB.on || CMB.armed)) { visBanner(c); return; }
  const eye = camera.position;
  for (const p of PIRS) p.vis = '';
  // brackets on every pirate in the frame, an arrow on the frame's edge to every one outside it (ПВ-033 Б-4)
  for (const p of PIRS) {
    if (!pirAlive(p) || !p.g.visible || bdOwns(p)) continue;
    const isT = CMB.tgt === p, col = p.st === 'disabled' ? '#9aa6ad' : isT ? VC.red : VC.amber;
    const on = visPt(p.pos, _vp) && _vp[0] > 30 * u && _vp[0] < w - 30 * u && _vp[1] > 30 * u && _vp[1] < h - 30 * u;
    if (on) {
      const d = p.pos.distanceTo(eye), s = clamp(p.r * 1.3 * R / d, 12 * u, 70 * u);
      c.strokeStyle = col; c.lineWidth = isT ? 3 : 2; c.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = _vp[0] + sx * s, y = _vp[1] + sy * s; c.moveTo(x - sx * s * .45, y); c.lineTo(x, y); c.lineTo(x, y - sy * s * .45); }
      c.stroke();
      if (isT) { c.beginPath(); c.moveTo(_vp[0], _vp[1] - s - 9 * u); c.lineTo(_vp[0] - 6 * u, _vp[1] - s - 17 * u); c.lineTo(_vp[0] + 6 * u, _vp[1] - s - 17 * u); c.closePath(); c.fillStyle = col; c.fill(); }
      p.vis = 'frame';
    } else {
      const { a } = visDir(p.pos), ex = cx + Math.cos(a) * (w / 2 - 70 * u), ey = cy + Math.sin(a) * (h / 2 - 70 * u);
      c.save(); c.translate(ex, ey); c.rotate(a); c.fillStyle = col; c.globalAlpha = isT ? 1 : .85;
      const k = (isT ? 20 : 15) * u; c.beginPath(); c.moveTo(k, 0); c.lineTo(-k * .7, -k * .75); c.lineTo(-k * .35, 0); c.lineTo(-k * .7, k * .75); c.closePath(); c.fill();
      c.restore();
      p.vis = 'arrow';
    }
  }
  // the sight: where the guns converge; the gimbal circle around it (inside it the guns swing to the lead)
  const bp = visPt(boreAt(BORE), _vb) ? _vb : [cx, cy];
  const t = CMB.tgt, live = t && pirAlive(t) && t.st !== 'disabled';
  const gr = CMB_GIMBAL * R;
  if (live && CMB.lead && visPt(CMB.leadP, _vl)) {
    if (visPt(t.pos, _vp)) { c.strokeStyle = 'rgba(255,120,90,.7)'; c.lineWidth = 1.5; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(_vp[0], _vp[1]); c.lineTo(_vl[0], _vl[1]); c.stroke(); c.setLineDash([]); }
    // the lead point: a diamond, green when it sits inside the gimbal circle
    const lc = CMB.onBore ? VC.green : VC.red, k = 11 * u;
    c.strokeStyle = lc; c.lineWidth = 2.5; c.beginPath(); c.moveTo(_vl[0], _vl[1] - k); c.lineTo(_vl[0] + k, _vl[1]); c.lineTo(_vl[0], _vl[1] + k); c.lineTo(_vl[0] - k, _vl[1]); c.closePath(); c.stroke();
    c.beginPath(); c.arc(_vl[0], _vl[1], 2.5 * u, 0, 7); c.fillStyle = lc; c.fill();
  }
  const armed = CMB.armed && CMB.pip.w > 0;
  c.strokeStyle = CMB.onBore && armed ? 'rgba(127,216,160,.55)' : 'rgba(99,211,216,.35)'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(bp[0], bp[1], gr, 0, 7); c.stroke();
  const crossC = CMB.hot ? (now % .4 < .2 ? VC.red : VC.amber) : armed ? VC.red : 'rgba(99,211,216,.8)';
  c.strokeStyle = crossC; c.lineWidth = 2; c.beginPath();
  const q = 7 * u, Q = 18 * u;
  c.moveTo(bp[0] - Q, bp[1]); c.lineTo(bp[0] - q, bp[1]); c.moveTo(bp[0] + q, bp[1]); c.lineTo(bp[0] + Q, bp[1]);
  c.moveTo(bp[0], bp[1] + q); c.lineTo(bp[0], bp[1] + Q); c.stroke();
  c.beginPath(); c.arc(bp[0], bp[1], 1.6 * u, 0, 7); c.fillStyle = crossC; c.fill();
  // the hit marker on the sight: four ticks, one look and one sound per kind of hit (ПВ-033 Б-2)
  visHitMarker(c, bp[0], bp[1], u);
  // the damage arcs around the sight: from where the bolts that hit us came (ПВ-033 Б-3)
  for (const d of CMB.arcs) {
    const k = 1 - (now - d.t) / 1.3; if (k <= 0) continue;
    c.strokeStyle = d.sh ? 'rgba(127,233,255,' + (k * .9).toFixed(3) + ')' : 'rgba(255,80,50,' + k.toFixed(3) + ')';
    c.lineWidth = (d.sh ? 4 : 7) * u; c.beginPath(); c.arc(bp[0], bp[1], 120 * u, d.a - .4, d.a + .4); c.stroke();
  }
  visOwn(c, w, h, u);
  visTarget(c, w, h, u);
  visTop(c, w, h, u);
  visRadio(c, w, h, u);
  visBanner(c);
}
// the hit marker: shield = thin cyan ticks, hull = white, system = orange with a dot, out of action = a big red X and a ring
function visHitMarker(c, x, y, u) {
  const H = CMB.hm; if (!H.k) return;
  const dur = H.k === 'kill' ? .7 : .28, k = 1 - (now - H.t) / dur; if (k <= 0) { H.k = ''; return; }
  const st = { shield: [VC.cyan, 2, 10, 20], hull: ['#ffffff', 3, 10, 22], sys: [VC.orange, 3.5, 11, 25], kill: [VC.red, 4, 12, 32] }[H.k];
  c.globalAlpha = Math.min(1, k * 1.6); c.strokeStyle = st[0]; c.lineWidth = st[1] * u; c.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + sx * st[2] * u, y + sy * st[2] * u); c.lineTo(x + sx * st[3] * u, y + sy * st[3] * u); }
  c.stroke();
  if (H.k === 'sys') { c.beginPath(); c.arc(x, y, 4 * u, 0, 7); c.fillStyle = st[0]; c.fill(); }
  if (H.k === 'kill') { c.lineWidth = 2.5 * u; c.beginPath(); c.arc(x, y, 40 * u * (1.2 - k * .2), 0, 7); c.stroke(); }
  c.globalAlpha = 1;
}
// own ship, left of the centre third: speed and throttle, the guns, the shield faces, the hull, the modules, the power
function visOwn(c, w, h, u) {
  const pw = 300 * u, x = w / 2 - w / 6 - 24 * u - pw, y0 = h * .3;   // above the cockpit's screens (06d), never over them
  const sp = SH.vel.length();
  let y = y0;
  vpanel(c, x - 12 * u, y - 10 * u, pw + 24 * u, 330 * u);
  vtxt(c, Math.round(sp) + ' м/с', x, y, 26, VC.cyan, 'left', 700, FM);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x + 150 * u, y + 10 * u, pw - 150 * u, 8 * u);
  c.fillStyle = VC.cyan; c.fillRect(x + 150 * u, y + 10 * u, (pw - 150 * u) * clamp(SH.thr, 0, 1), 8 * u);
  y += 40 * u;
  // the guns: safe or live, and the heat
  const gun = !CMB.armed ? ['ПРЕДОХР.', VC.green] : CMB.pip.w <= 0 ? ['БЕЗ ПИТАНИЯ', VC.amber] : CMB.hot ? ['ПЕРЕГРЕВ', VC.red] : ['БОЕВОЕ', VC.red];
  vtxt(c, 'ОРУЖИЕ', x, y, 20, VC.dim, 'left', 600, FT); vtxt(c, gun[0], x + 92 * u, y, 20, gun[1], 'left', 700, FT);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x + 210 * u, y + 8 * u, pw - 210 * u, 7 * u);
  c.fillStyle = CMB.hot ? VC.red : VC.amber; c.fillRect(x + 210 * u, y + 8 * u, (pw - 210 * u) * clamp(CMB.heat, 0, 1), 7 * u);
  y += 36 * u;
  // the shield faces: the ship from above in a ring of four arcs, each lit when a bolt lands on that face
  { const sx = x + 46 * u, sy = y + 46 * u, r = 38 * u, k = clamp(CMB.shield / 100, 0, 1);
    c.strokeStyle = 'rgba(232,238,242,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy - 18 * u); c.lineTo(sx + 9 * u, sy + 4 * u); c.lineTo(sx + 9 * u, sy + 18 * u); c.lineTo(sx - 9 * u, sy + 18 * u); c.lineTo(sx - 9 * u, sy + 4 * u); c.closePath(); c.stroke();
    const faces = [['f', -Math.PI / 2], ['r', 0], ['b', Math.PI / 2], ['l', Math.PI]];
    for (const [f, a] of faces) {
      const fl = CMB.face[f], base = k <= 0 ? 'rgba(255,90,58,.35)' : 'rgba(99,211,216,' + (.25 + .6 * k).toFixed(2) + ')';
      c.strokeStyle = fl > .05 ? 'rgba(220,250,255,' + (.5 + fl * .5).toFixed(2) + ')' : base; c.lineWidth = (5 + fl * 4) * u;
      c.beginPath(); c.arc(sx, sy, r, a - .62, a + .62); c.stroke();
    }
    const bx = x + 104 * u, bw = pw - 104 * u;
    let yy = vbar(c, bx, y, bw, CMB.shield / 100, CMB.shF > .1 ? '#bff6ff' : VC.cyan, 'ЩИТ', Math.round(CMB.shield));
    vbar(c, bx, yy, bw, CMB.hull / 100, CMB.hull < 35 ? VC.red : CMB.hull < 60 ? VC.amber : VC.green, 'КОРПУС', Math.round(CMB.hull));
  }
  y += 104 * u;
  // the modules: five cells, colour first; the name under each
  { const cw = pw / 5;
    MOD_KEYS.forEach((k, i) => {
      const m = MODS[k], col = m.h <= 0 ? VC.red : m.h < .5 ? VC.amber : VC.green, xx = x + i * cw;
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(xx + 2 * u, y, cw - 8 * u, 8 * u); c.fillStyle = col; c.fillRect(xx + 2 * u, y, (cw - 8 * u) * m.h, 8 * u);
      vtxt(c, MODS[k].short, xx + 2 * u, y + 12 * u, 18, col, 'left', 600, FT);
    }); }
  y += 44 * u;
  // the power: three columns of four pips (weapons, shield, engine), the preset's name over them (ПВ-033 Б-7)
  { const names = [['w', 'ОРУЖ', VC.red], ['s', 'ЩИТ', VC.cyan], ['e', 'ДВИГ', VC.amber]], cw = pw / 4;
    vtxt(c, 'ПИТАНИЕ', x, y, 20, VC.dim, 'left', 600, FT);
    vtxt(c, PW_NAME[CMB.pw], x + pw, y, 20, CMB.pwF > .05 ? '#ffffff' : VC.ink, 'right', 700, FT);
    y += 28 * u;
    names.forEach(([k, n, col], i) => {
      const xx = x + i * (cw + 12 * u);
      for (let j = 0; j < 4; j++) { c.fillStyle = j < CMB.pip[k] ? col : 'rgba(255,255,255,.12)'; c.fillRect(xx + j * (cw / 4), y, cw / 4 - 4 * u, 12 * u); }
      vtxt(c, n, xx, y + 16 * u, 18, CMB.pip[k] ? col : VC.dim, 'left', 600, FT);
    }); }
}
// the target, right of the centre third: name, range, shield, hull, its engine; «дрейф» once it is out of action
function visTarget(c, w, h, u) {
  const t = CMB.tgt; if (!t || !pirAlive(t)) return;
  const pw = 300 * u, x = w / 2 + w / 6 + 24 * u, y0 = h * .3, d = t.pos.distanceTo(camera.position);
  vpanel(c, x - 12 * u, y0 - 10 * u, pw + 24 * u, 196 * u);
  vtxt(c, t.name, x, y0, 24, VC.red, 'left', 700, FT);
  vtxt(c, d > 1500 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', x + pw, y0 + 2 * u, 22, VC.ink, 'right', 600, FM);
  let y = y0 + 38 * u;
  const hf = t.hitF || 0, flash = col => hf > .1 ? '#ffffff' : col;
  y = vbar(c, x, y, pw, t.sh / t.sh0, flash(VC.cyan), 'ЩИТ', Math.round(t.sh));
  y = vbar(c, x, y, pw, (t.hp - t.hp0 * .2) / (t.hp0 * .8), flash(VC.amber), 'КОРПУС', Math.max(0, Math.round((t.hp - t.hp0 * .2) / (t.hp0 * .8) * 100)) + '%');
  vbar(c, x, y, pw, t.sys / t.sys0, flash(t.sys / t.sys0 < .35 ? VC.red : VC.orange), 'ДВИГАТЕЛЬ', Math.round(t.sys / t.sys0 * 100) + '%');
}
// the top: the ultimatum (a countdown ring and three pictograms with their keys), the run charge, the docking alarm
function visTop(c, w, h, u) {
  if (!(CMB.on && S.interdict)) return;
  const I = S.interdict, cx = w / 2;
  let y = h * .07;
  if (CMB.ph === 'warn') {
    const left = Math.max(0, CMB.warn - CMB.t), col = left <= 10 ? VC.red : VC.amber, r = 30 * u;
    vpanel(c, cx - 230 * u, y - 12 * u, 460 * u, 96 * u);
    c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 5 * u; c.beginPath(); c.arc(cx - 170 * u, y + r + 6 * u, r, 0, 7); c.stroke();
    c.strokeStyle = col; c.beginPath(); c.arc(cx - 170 * u, y + r + 6 * u, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * left / CMB.warn); c.stroke();
    vtxt(c, String(Math.ceil(left)), cx - 170 * u, y + r - 8 * u, 24, col, 'center', 700, FM);
    // run: the ring; drop: a crate going down; fight: the sight. Under each, its key.
    const icons = [['ring', VC.green, 'нос'], ['drop', VC.amber, 'B B'], ['fight', VC.red, 'P']];
    icons.forEach(([k, col2, key], i) => {
      const ix = cx - 60 * u + i * 110 * u, iy = y + 22 * u, s = 20 * u;
      c.strokeStyle = c.fillStyle = col2; c.lineWidth = 3 * u; c.beginPath();
      if (k === 'ring') { c.arc(ix, iy, s * .8, 0, 7); c.stroke(); }
      else if (k === 'drop') { c.strokeRect(ix - s * .6, iy - s * .9, s * 1.2, s * .9); c.moveTo(ix, iy + s * .1); c.lineTo(ix, iy + s * .9); c.moveTo(ix - s * .4, iy + s * .5); c.lineTo(ix, iy + s * .95); c.lineTo(ix + s * .4, iy + s * .5); c.stroke(); }
      else { c.arc(ix, iy, s * .6, 0, 7); c.moveTo(ix - s, iy); c.lineTo(ix + s, iy); c.moveTo(ix, iy - s); c.lineTo(ix, iy + s); c.stroke(); }
      vtxt(c, key, ix, iy + 28 * u, 20, col2, 'center', 700, FM);
    });
    y += 100 * u;
  }
  if (I.charge > .001 || I.inCone || CMB.ph === 'fight') {
    const noT = MODS.engine.h <= 0, col = noT ? VC.red : I.inCone ? VC.green : VC.amber, bw = 360 * u;
    vpanel(c, cx - bw / 2 - 12 * u, y - 8 * u, bw + 24 * u, 52 * u);
    vtxt(c, noT ? 'КОЛЬЦО: НЕТ ТЯГИ' : I.inCone ? 'ЗАРЯД КОЛЬЦА' : 'КОЛЬЦО', cx - bw / 2, y, 20, col, 'left', 700, FT);
    if (!noT && !I.inCone) vtxt(c, Math.round(I.ang || 0) + '°', cx + bw / 2, y, 20, col, 'right', 600, FM);
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(cx - bw / 2, y + 28 * u, bw, 8 * u); c.fillStyle = col; c.fillRect(cx - bw / 2, y + 28 * u, bw * I.charge, 8 * u);
    y += 60 * u;
  }
  // the tug comes in to dock: a red band with the side it comes from
  const tug = PIRS[0];
  if (tug.st === 'dock' && CMB.ph === 'fight') {
    const { a } = visDir(tug.pos), on = now % .6 < .4, side = Math.cos(a) > .3 ? '→' : Math.cos(a) < -.3 ? '←' : Math.sin(a) > 0 ? '↓' : '↑';
    vpanel(c, cx - 200 * u, y - 6 * u, 400 * u, 40 * u);
    if (on) vtxt(c, side + ' БУКСИР НА СТЫКОВКУ ' + side, cx, y, 22, VC.red, 'center', 700, FT);
  }
}
// the radio: one band high in the frame under the ultimatum, above the centre third and the cockpit's screens; who in
// amber, the line in white; one line, cut with … if it is too long
function visRadio(c, w, h, u) {
  const m = COMMS.cur; if (!m) return;
  const y = h * .265, maxW = Math.min(w * .5, 960 * u), who = (WHO[m.who] || '').toUpperCase() + ': ';
  c.font = '700 ' + vf(22) + 'px ' + FT; const ww = c.measureText(who).width;
  c.font = '500 ' + vf(22) + 'px ' + FT; let s = m.text;
  while (s.length > 8 && ww + c.measureText(s).width > maxW) s = s.slice(0, -2);
  if (s !== m.text) s = s.replace(/\s*\S*$/, '') + '…';
  const tw = ww + c.measureText(s).width, x0 = w / 2 - tw / 2;
  vpanel(c, x0 - 14 * u, y - 7 * u, tw + 28 * u, vf(22) + 14 * u);
  c.fillStyle = VC.amber; c.font = '700 ' + vf(22) + 'px ' + FT; c.textBaseline = 'top'; c.fillText(who, x0, y);
  c.fillStyle = VC.ink; c.font = '500 ' + vf(22) + 'px ' + FT; c.fillText(s, x0 + ww, y);
}
// the outcome: one line high in the frame, above the radio and the centre third
function visBanner(c) {
  if (CMB.bigT <= 0 || !CMB.big) return;
  const u = VIS.u, y = VIS.h * .205;
  c.font = '700 ' + vf(24) + 'px ' + FT; const tw = c.measureText(CMB.big).width;
  vpanel(c, VIS.w / 2 - tw / 2 - 18 * u, y - 10 * u, tw + 36 * u, vf(24) + 20 * u);
  vtxt(c, CMB.big, VIS.w / 2, y, 24, '#F3F1EC', 'center', 700, FT);
}
function visorTick(dt) {
  const on = P.mode === 'seat' && !S.clamped && S.power && (CMB.on || CMB.armed || CMB.bigT > 0);
  if (on !== VIS.on) { VIS.on = on; if (VIS.c) { VIS.c.hidden = !on; if (!on) VIS.g.clearRect(0, 0, VIS.c.width, VIS.c.height); } }
  for (const f in CMB.face) CMB.face[f] = Math.max(0, CMB.face[f] - dt * 2.5);
  CMB.pwF = Math.max(0, CMB.pwF - dt * 2);
  for (const p of PIRS) p.hitF = Math.max(0, (p.hitF || 0) - dt * 5);
  if (CMB.arcs.length && now - CMB.arcs[0].t > 1.3) CMB.arcs.shift();
  if (!on) return;
  if (TEST || !VIS.g) { drawVisor(stubCtx, 1920, 1080); return; }
  const r = Math.min(window.devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
  if (VIS.c.width !== Math.round(W * r) || VIS.c.height !== Math.round(H * r)) { VIS.c.width = Math.round(W * r); VIS.c.height = Math.round(H * r); }
  VIS.g.setTransform(r, 0, 0, r, 0, 0);
  drawVisor(VIS.g, W, H);
}

// ---------- the head: the turn rate leans it; hits shake the cockpit, not the view ----------
// Star Wars: Squadrons shakes the cockpit and never the camera (ПВ-033 Б-3): the shake here is a small move of the eye
// inside the cabin, with no turn, so the frame and the panels jolt and the stars, the target and the sight stay put.
function cmbHead(dt) {
  if (P.mode !== 'seat' || (!CMB.on && CMB.trauma <= 0)) return;
  const tr = CMB.trauma * CMB.trauma;
  if (tr > 0) camera.position.add(_d.set((Math.random() - .5) * tr * .05, (Math.random() - .5) * tr * .04, (Math.random() - .5) * tr * .03).applyQuaternion(SHIP.quaternion));
  if (CMB.on && flying()) camera.rotateZ(clamp(SH.ang.y * .05, -.05, .05)).rotateX(clamp(-SH.ang.x * .025, -.03, .03));
}

// ---------- sound: built from the slice's own tone/burst, panned to where it comes from ----------
function cmbSfx(n, pos) {
  if (!A.ctx) return;
  if (pos) { A.dst = mkPan(A.ctx, pos); A.dst.connect(A.bus); }
  try {
    if (n === 'pew') { tone(980, 260, .09, 'square', .035); burst(.06, 3200, .05, 'highpass'); }
    else if (n === 'foe') { tone(520, 140, .16, 'sawtooth', .05); burst(.1, 1600, .07, 'bandpass', 0, 2); }
    else if (n === 'shieldHit') { tone(1500, 600, .2, 'sine', .08); burst(.15, 5000, .08, 'highpass'); }
    else if (n === 'hullHit') { tone(90, 34, .5, 'sine', .5); burst(.3, 500, .35, 'lowpass'); }
    else if (n === 'boom') { tone(70, 25, 1.4, 'sine', .7); burst(1.2, 300, .5, 'lowpass'); }
    else if (n === 'alarm') { tone(880, 660, .18, 'square', .05); tone(880, 660, .18, 'square', .05, .25); }
    else if (n === 'hot') { tone(300, 300, .35, 'square', .05); }
    // our bolt landed: a glassy ping on a shield, a metal knock on the hull, a crackle on a system, a two-note confirm when
    // the target is out of action (four kinds, after Star Citizen 4.9's layered hit sounds, ПВ-033 Б-2)
    else if (n === 'tgtSh') { tone(2100, 1500, .07, 'sine', .05); burst(.05, 6000, .03, 'highpass'); }
    else if (n === 'tgtHull') { tone(260, 140, .08, 'square', .045); burst(.07, 1400, .07, 'bandpass', 0, 3); }
    else if (n === 'tgtSys') { burst(.2, 2600, .09, 'bandpass', 0, 4); tone(700, 180, .16, 'sawtooth', .04); }
    else if (n === 'tgtKill') { tone(660, 660, .12, 'square', .05); tone(990, 990, .25, 'square', .05, .12); }
    // the power presets: guns a rising pair, shield a soft sweep up, engine a low double pulse, balance one even tone
    else if (n === 'pwW') { tone(500, 900, .08, 'square', .04); tone(900, 1300, .1, 'square', .04, .09); }
    else if (n === 'pwS') { tone(400, 1600, .3, 'sine', .06); }
    else if (n === 'pwE') { tone(90, 140, .14, 'sawtooth', .07); tone(90, 160, .14, 'sawtooth', .07, .16); }
    else if (n === 'pwB') { tone(700, 700, .14, 'sine', .05); }
    else if (n === 'dock') { tone(440, 440, .25, 'square', .05); tone(330, 330, .25, 'square', .05, .3); }
  } finally { A.dst = null; }
}

// ---------- the encounter ----------
// called from startInterdict (06-flow) with S.interdict set up: the ring, its direction, the charge
function cmbStart() {
  Object.assign(CMB, { on: true, ph: 'warn', t: 0, choice: '', heat: 0, hot: false, fcd: 0, shield: 100 * MODS.shield.h, sinceHit: 99, trauma: .6, hitF: 0, shF: 0, tgt: null, outcome: '', overT: 0, said: {}, dropArm: false, resumed: false, lead: false });
  const F = _a.copy(S.interdict.dir), R = _b.copy(S.interdict.right), U = _c.copy(R).cross(F).normalize();
  for (const p of PIRS) {
    p.hp = p.hp0; p.st = 'arrive'; p.t = 0; p.cdT = 1 + Math.random(); p.shot = 0; p.g.visible = true;
    p.pos.copy(SHIP.position).addScaledVector(R, p.from[0]).addScaledVector(U, p.from[1]).addScaledVector(F, -p.from[2]);
    p.fwd.copy(SHIP.position).sub(p.pos).normalize(); p.vel.copy(SH.vel); p.spin.set(0, 0, 0);
    for (const e of p.eng) e.visible = true;
    pirOrient(p);
  }
  CMB.tgt = PIRS[1];
  CMB.arcs.length = 0; CMB.cracks.length = 0; CMB.hm.k = '';
  for (const p of PIRS) { p.sh = p.sh0; p.sys = p.sys0; p.shT = 9; p.hitF = 0; }
  radio('pirB', 'К-12, слушай сюда. Глушилка наша, сектор наш. Сбрось груз и лети куда летел. Тридцать секунд.', 'fight');
  later(3, () => { if (CMB.on && CMB.ph !== 'over') radio('self', 'Нас выдернули из коридора. Три метки на радаре. Сокол остался у границы патруля.', 'fight'); });
  later(6.5, () => { if (CMB.on && CMB.ph === 'warn') say('Бежать: нос на зелёное кольцо · Сброс: B дважды · Бой: P или ЛКМ'); });
  play('warn');
}
// the fight starts: the player armed, fired, ran, or the time ran out
function cmbFight(why) {
  if (!CMB.on || CMB.ph !== 'warn') return;
  CMB.ph = 'fight'; CMB.choice = why; CMB.fight0 = CMB.t;
  for (const p of PIRS) if (pirAlive(p) && p.st !== 'disabled') { p.st = 'attack'; p.t = 0; p.cdT = .6 + Math.random() * .8; }
  if (why === 'run') radio('pirB', 'Бежит! Шнырь, Ржавый, режьте ему движки. Груз не трогать!', 'fight');
  else if (why === 'arm') radio('pirS', 'Боцман, у него стволы! Он греет орудия!', 'fight');
  else if (why === 'shot') radio('pirR', 'Он стреляет! Ну всё, К-12, сам напросился.', 'fight');
  else radio('pirB', 'Время вышло. Режьте ему движки, груз не трогать!', 'fight');
  if (why !== 'arm' && !CMB.armed) later(2.5, () => { if (CMB.on && CMB.ph === 'fight' && !CMB.armed) say('Оружие на предохранителе: P или ЛКМ'); });
  play('warn');
}
function cmbDrop() {
  if (!CMB.on || CMB.ph === 'over') return;
  const p = PAL.filter(q => q.where === 'hold').pop();
  if (!p) { play('deny'); return say('В трюме нечего сбрасывать'); }
  CMB.dropArm = false;
  SHIP.updateMatrixWorld(); scene.attach(p.g); p.where = 'dropped'; p.slot = -1;
  CMB.drop = { p, v: V(0, -1.5, 9).applyQuaternion(SHIP.quaternion).add(SH.vel), spin: V(.2, .3, .1) };
  play('clamp'); SHAKE = Math.max(SHAKE, .6);
  WEAR.push({ t: now, mod: 'cargo', dmg: 0, h: 1, src: 'сброс: ' + p.cs.map(c => c.id).join(', ') });
  radio('self', 'Платформа ' + p.cs.map(c => c.id).join(' и ') + ' за бортом.');
  radio('pirB', 'Вот и умница. Забираем. Свободен, К-12.');
  const tug = PIRS[0];
  for (const q of PIRS) if (q.st !== 'disabled' && pirAlive(q)) { q.st = q === tug ? 'collect' : 'leave'; q.t = 0; }
  cmbEnd('dropped');
}
// the outcome: set once, a line on the visor and in the log, then the corridor comes back
function cmbEnd(outcome) {
  if (CMB.ph === 'over') return;
  CMB.ph = 'over'; CMB.outcome = outcome; CMB.overT = 0; FIRE.down = FIRE.down && !!CMB.sim;
  COMMS.q = COMMS.q.filter(m => m.ctx !== 'fight');
  const drift = PIRS.find(p => p.st === 'disabled');
  S.combatResult = { outcome, t: now, trip: S.trip, drift: drift ? drift.name : null, driftAt: drift ? drift.pos.clone() : null, wear: WEAR.length, next: outcome === 'win' ? 'wave3:boarding-attack' : outcome === 'lose' || outcome === 'repelled' ? 'wave3:boarding-defense' : null };
  const lines = {
    win: drift ? 'Пират ' + drift.name + ' без хода, дрейфует. Остальные ушли.' : 'Пираты ушли.',
    lose: 'Двигатель выбит. Пираты были на борту и ушли с частью груза.',
    repelled: 'Абордаж отбит. Пираты на шлюзе больше не опасны.',
    fled: 'Ушли от пиратов. Коридор держит.',
    dropped: 'Платформу отдали. Пираты отпустили.',
  };
  CMB.big = lines[outcome]; CMB.bigT = 6;
  if (outcome !== 'lose') { say(lines[outcome]); radio('self', lines[outcome]); }   // after a boarding lost, 06l says what was taken
  cmbBoardingHook(S.combatResult);
  play(outcome === 'win' || outcome === 'fled' ? 'chime' : 'warn');
}
// Wave 3 (06l): the hook hands the outcome to the boarding: 'win' offers to dock to «Жадный», 'lose' is already a boarding.
function cmbBoardingHook(res) { bdOnOutcome(res); }
// a few seconds after the outcome the corridor drive spools again (06-flow's escape(), refactored)
function cmbResume() {
  if (CMB.resumed) return; CMB.resumed = true;
  const C = S.cor; S.interdict = null; S.intDone[S.trip] = true; ESC.visible = false;
  CMB.on = false; CMB.ph = ''; FIRE.down = false;
  if (MODS.engine.h <= 0) { MODS.engine.h = .3; WEAR.push({ t: now, mod: 'engine', dmg: 0, h: .3, src: 'аварийный перезапуск' }); radio('self', 'Маршевый на аварийном запуске: тридцать процентов тяги.'); }
  if (!C) return;
  const dir = C.b.clone().sub(SHIP.position).normalize(), rest = C.b.distanceTo(SHIP.position), tot = C.b.distanceTo(DROP_PORT.equals(C.b) ? BEACON_HUB : BEACON_PORT);
  S.cor = { ph: 'spool', t: 0, spool0: 2, a: SHIP.position.clone(), b: C.b, dir, u: 0, dur: Math.max(6, 24 * rest / tot), plan: false, q0: SHIP.quaternion.clone() };
  play('jump');
  later(9, () => { if (!CMB.on) for (const p of PIRS) { p.st = 'gone'; p.g.visible = false; } });
}

// ---------- damage to the freighter: the shield first, then a module in the zone that was hit ----------
function cmbHitShip(dmg, zi, src, at) {
  CMB.sinceHit = 0; CMB.hits++;
  // where it came from: the shooter (or the bolt) seen from the eye gives the arc around the sight; the hit point in the
  // ship's frame gives the shield face; the sound comes from that side
  const from = src && src.pos ? src.pos : at;
  if (from) {
    const { a } = visDir(from), sh = CMB.shield > 0; CMB.arcs.push({ a, t: now, sh }); if (CMB.arcs.length > 8) CMB.arcs.shift();
    if (at) { const l = SHIP.worldToLocal(_c.copy(at)); CMB.face[Math.abs(l.x) * 2.2 > Math.abs(l.z + 2) ? (l.x > 0 ? 'r' : 'l') : (l.z < -2 ? 'f' : 'b')] = 1; }
    if (!sh && CMB.hull < 60) CMB.cracks.push({ a, r: .18 + Math.random() * .22, s: CMB.cracks.length + 1 }); if (CMB.cracks.length > 9) CMB.cracks.shift();
  }
  if (CMB.shield > 0) {
    CMB.shield = Math.max(0, CMB.shield - dmg * 1.6); CMB.shF = 1; CMB.trauma = Math.min(1, CMB.trauma + .12);
    cmbSfx('shieldHit', at);
    if (CMB.shield <= 0 && !CMB.said.shDown) { CMB.said.shDown = 1; say('Щит упал'); }
    return;
  }
  CMB.trauma = Math.min(1, CMB.trauma + .3); CMB.hitF = 1; SHAKE = Math.max(SHAKE, .5);
  CMB.hull = Math.max(8, CMB.hull - dmg * .6);
  const z = ZONES[zi]; let r = Math.random(), mk = z.mods[z.mods.length - 1][0];
  for (const [k, w] of z.mods) { if (r < w) { mk = k; break; } r -= w; }
  if (mk === 'gun') mk = Math.random() < .5 ? 'gunL' : 'gunR';
  const m = MODS[mk], was = m.h;
  m.h = Math.max(0, m.h - dmg / m.hp);
  WEAR.push({ t: now, mod: mk, dmg, h: +m.h.toFixed(3), src: src ? src.name : '' });
  cmbSfx('hullHit', at);
  if (was > 0 && m.h <= 0) {
    say(m.name + ': выбит');
    if (mk === 'engine') { radio('self', 'Маршевый встал! Тяги нет, коридор не заряжается.'); radio('pirB', 'Готов. Подхожу к шлюзу. Не дёргайся, К-12.', 'fight'); }
  } else if (was >= .5 && m.h < .5) say(m.name + ': ' + Math.round(m.h * 100) + ' %');
  if (mk === 'shield' && m.h <= 0) CMB.shield = 0;
}

// ---------- the pirates' brains (Misha's drone loop, with a purpose: the engine, not the pilot) ----------
function pirOrient(p) { _m4.lookAt(p.fwd, _zero, _up); p.g.quaternion.setFromRotationMatrix(_m4); }
function pirSteer(p, aim, speed, dt) {
  _a.copy(aim).sub(p.pos); const L = _a.length(); if (L < 1e-3) return;
  _a.divideScalar(L);
  const ang = p.fwd.angleTo(_a);
  if (ang > 1e-4) { p.fwd.lerp(_a, Math.min(1, p.turn * dt / ang)).normalize(); }
  _b.copy(p.fwd).multiplyScalar(ang > 1 ? speed * .5 : speed);   // throttle back in a hard turn: tighter turns, the fight stays close
  p.vel.lerp(_b, 1 - Math.exp(-dt * 1.6));
}
function pirFire(p, dt) {
  p.cdT -= dt; if (p.cdT > 0) return;
  // lead on the engine block
  SHIP.localToWorld(_c.copy(ENGINE_PT));
  leadPoint(p.pos, p.vel, _c, SH.vel, FOE_BOLT_V, p.aimP);
  _a.copy(p.aimP).sub(p.pos); const d = _a.length(); _a.divideScalar(d);
  if (p.fwd.angleTo(_a) > .07 || d > 800) { p.cdT = .05; return; }
  _b.copy(p.pos).addScaledVector(p.fwd, p.r * .9);
  boltAdd(BOLTS.theirs, _b, _d.copy(_a).multiplyScalar(FOE_BOLT_V).add(p.vel), 2.2, p.dmg, p);
  cmbSfx('foe', p.pos);
  p.shot++; p.cdT = p.shot % p.burst === 0 ? p.cd + 1.1 + Math.random() * .6 : p.cd;
}
function pirTick(p, dt) {
  if (bdPirTick(p, dt)) return;
  p.t += dt;
  const ship = SHIP.position, F = _e;
  if (p.st === 'arrive' || p.st === 'hold') {
    // keep station around the freighter while the ultimatum runs
    const I = S.interdict;
    if (I) {
      const U = _f.copy(I.right).cross(I.dir).normalize();
      _c.copy(ship).addScaledVector(I.right, p.hold[0]).addScaledVector(U, p.hold[1]).addScaledVector(I.dir, -p.hold[2]);
      const d = _c.distanceTo(p.pos);
      _a.copy(_c).sub(p.pos);
      p.vel.lerp(_b.copy(_a).multiplyScalar(d > 300 ? .5 : .9).add(SH.vel).clampLength(0, p.sp * 1.4), 1 - Math.exp(-dt * 1.2));
      p.fwd.lerp(_a.copy(ship).sub(p.pos).normalize(), 1 - Math.exp(-dt * 1.5)).normalize();
      if (d < 80) p.st = 'hold';
    }
  } else if (p.st === 'attack' || p.st === 'break') {
    if ((p.jitT -= dt) <= 0) { p.jitT = 1.2; p.jit.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(80); }
    // past 650 m a fighter burns its boost to close in: the fight stays at 200-600 m, where a pirate reads as a ship (ПВ-033 Б-4)
    const far = p.pos.distanceTo(ship), speed = Math.max(p.sp, SH.vel.length() + 60) * (far > 650 && p.id !== 'tug' ? 1.45 : 1);
    SHIP.localToWorld(_c.copy(ENGINE_PT));
    if (p.st === 'attack') {
      if (p.id === 'tug') {      // the tug stands off behind the freighter and fires slow, heavy bolts at the engine
        _d.copy(_c).addScaledVector(F.set(0, 0, 1).applyQuaternion(SHIP.quaternion), 420).add(p.jit);
        if (p.pos.distanceTo(_d) > 120) pirSteer(p, _d, speed, dt);
        else { p.vel.lerp(SH.vel, 1 - Math.exp(-dt * 2)); p.fwd.lerp(_a.copy(_c).sub(p.pos).normalize(), Math.min(1, p.turn * dt * 2)).normalize(); }
      } else {
        // steer for where the engine will be when we get there (pursuit), aim the guns with the bolt lead (pirFire)
        const dd = p.pos.distanceTo(_c);
        _d.copy(_c).addScaledVector(SH.vel, Math.min(3, dd / (speed + 1)) * .7).add(dd > 1500 ? _zero : p.jit);
        pirSteer(p, _d, speed, dt);
        // jinking: a sideways weave the lead cannot know about (a pilot, not a drone)
        _a.set(0, 1, 0).cross(p.fwd).normalize(); p.vel.addScaledVector(_a, Math.sin(p.t * 2.3 + p.r * 7) * 140 * dt);
        if (p.pos.distanceTo(ship) < 170) { p.st = 'break'; p.t = 0; p.brk = (p.brk || V()).copy(p.fwd).add(_a.set(Math.random() - .5, Math.random() * .6, Math.random() - .5).multiplyScalar(1.6)).normalize(); }
      }
      pirFire(p, dt);
    } else {
      _d.copy(p.pos).addScaledVector(p.brk, 600);
      pirSteer(p, _d, speed * 1.1, dt);
      if (p.t > 1.6 || p.pos.distanceTo(ship) > 600) { p.st = 'attack'; p.t = 0; }
    }
    if (p.id === 'tug' && MODS.engine.h <= 0 && CMB.ph === 'fight') {
      p.st = 'dock'; p.t = 0;
      // the most dangerous moment gets its own alarm, from the tug's side (ПВ-033 Б-4)
      cmbSfx('dock', p.pos); later(.7, () => { if (p.st === 'dock') cmbSfx('dock', p.pos); });
      say('Буксир заходит на стыковку к шлюзу');
    }
  } else if (p.st === 'dock') {
    // the engine is out: the tug comes alongside the airlock (behind the cabin, on the left)
    SHIP.localToWorld(_c.set(-12, 4, -6).add(AL_OFF));
    const d = p.pos.distanceTo(_c);
    _a.copy(_c).sub(p.pos);
    p.vel.lerp(_b.copy(_a).multiplyScalar(d > 200 ? .6 : .9).clampLength(0, 160).add(SH.vel), 1 - Math.exp(-dt * 1.4));
    p.fwd.lerp(_a.normalize(), Math.min(1, dt)).normalize();
    if (d < 50 && CMB.ph === 'fight') cmbLose();
  } else if (p.st === 'collect') {
    const D = CMB.drop;
    if (D && D.p.g.parent) {
      const at = D.p.g.position, d = p.pos.distanceTo(at);
      _a.copy(at).sub(p.pos);
      p.vel.lerp(_b.copy(_a).multiplyScalar(.8).clampLength(0, 150).add(D.v), 1 - Math.exp(-dt * 1.2));
      p.fwd.lerp(_a.normalize(), Math.min(1, dt)).normalize();
      if (d < 22 || p.t > 25) { scene.remove(D.p.g); D.p.where = 'pirates'; p.st = 'leave'; p.t = 0; blastAt(at, 6, .5, 0x9ad8ff); }
    } else { p.st = 'leave'; p.t = 0; }
  } else if (p.st === 'leave') {
    _a.copy(p.pos).sub(ship).normalize();
    p.fwd.lerp(_a, Math.min(1, dt * .8)).normalize(); p.vel.lerp(_b.copy(p.fwd).multiplyScalar(320), 1 - Math.exp(-dt * .8));
    if (p.t > 14) { p.st = 'gone'; p.g.visible = false; }
  } else if (p.st === 'disabled') {
    p.vel.multiplyScalar(Math.exp(-dt * .05));
    p.g.rotateX(p.spin.x * dt).rotateY(p.spin.y * dt).rotateZ(p.spin.z * dt);
    if (Math.random() < dt * 2.5) blastAt(_a.copy(p.pos).add(_b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(p.r * 1.4)), 2.2, .25, 0xffd27a);
  }
  p.pos.addScaledVector(p.vel, dt);
  if (p.st !== 'disabled') pirOrient(p);
  // the shield comes back three seconds after the last hit
  if ((p.shT += dt) > 3 && p.sh < p.sh0 && p.st !== 'disabled') p.sh = Math.min(p.sh0, p.sh + (p.id === 'tug' ? 10 : 8) * dt);
  pirLights(p);
}
// engine glow and navigation lights never shrink under a few pixels: at 800 m a pirate still reads as a ship with lights
// (ПВ-033 Б-4: on 500 m a pirate was a 6x5 px smudge). Size in metres = max(own size, range x angle for N px).
function pirLights(p) {
  const d = p.pos.distanceTo(camera.position), px = .0105 * d;   // ~9 px on a 1080 px frame at 62° vertical
  const eOn = p.st !== 'disabled' && p.st !== 'gone';
  for (const e of p.eng) { e.visible = eOn; if (eOn) { const k = Math.max((p.id === 'tug' ? 4.5 : 4), px * 1.2) * (.8 + .4 * Math.random()); e.scale.set(k, k, 1); } }
  for (const [i, l] of p.nav.entries()) { l.visible = eOn; if (eOn) { const k = Math.max(1.2, px * (i === 2 ? .6 : .8)) * (i < 2 ? 1 : (now % 1.2 < .15 ? 1.3 : .7)); l.scale.set(k, k, 1); } }
  const bk = Math.max(1.1, px); p.bea.scale.set(bk, bk, 1);
}
// our bolt lands on a pirate: its shield first; then the hull, or its engine when the bolt comes in at the tail third;
// out of action when the hull is down to a fifth or the engine is dead. Each kind has its marker and its sound (06j visor).
function pirHit(p, dmg, at) {
  if (p.st === 'disabled') { blastAt(at, 2, .2, 0xffd27a); return; }
  let k;
  p.shT = 0; p.hitF = 1;
  if (p.sh > 0) {
    p.sh = Math.max(0, p.sh - dmg * 1.2); k = 'shield';
    blastAt(at, p.r * .9, .18, 0x7fe9ff);   // the bubble flashes where the bolt touched it
  } else {
    const l = p.g.worldToLocal(_c.copy(at));
    if (l.z < -p.r * .3) { p.sys = Math.max(0, p.sys - dmg * 1.3); p.hp -= dmg * .5; k = 'sys'; blastAt(at, 4.2, .3, 0xffd27a); }
    else { p.hp -= dmg; k = 'hull'; blastAt(at, 3.2, .22, 0xffb070); }
  }
  if (p.hp <= p.hp0 * .2 || p.sys <= 0) { p.hp = Math.max(p.hp, 1); k = 'kill'; pirDisable(p); }
  else if (CMB.ph === 'warn') cmbFight('shot');
  cmbHitMark(k);
}
function cmbHitMark(k) {
  const rank = { shield: 0, hull: 1, sys: 2, kill: 3 };
  if (CMB.hm.k && now - CMB.hm.t < .12 && rank[CMB.hm.k] > rank[k]) return;   // a kill or a system hit is not overdrawn at once
  CMB.hm.k = k; CMB.hm.t = now;
  if (k === 'kill' || now - CMB.hmSnd > .06) { CMB.hmSnd = now; cmbSfx({ shield: 'tgtSh', hull: 'tgtHull', sys: 'tgtSys', kill: 'tgtKill' }[k]); }
}
function pirDisable(p) {
  p.st = 'disabled'; p.t = 0; p.hp = Math.max(1, p.hp);
  p.spin.set((Math.random() - .5) * .5, (Math.random() - .5) * .4, (Math.random() - .5) * .7);
  p.vel.multiplyScalar(.35);
  blastAt(p.pos, 26, .9, 0xffa040); cmbSfx('boom', p.pos); CMB.trauma = Math.min(1, CMB.trauma + .25);
  WEAR.push({ t: now, mod: 'enemy', dmg: 0, h: 0, src: p.name + ': без хода' });
  if (CMB.tgt === p) CMB.tgt = null;
  radio(p.who, p.id === 'tug' ? 'Двигатели встали! Глушилка легла! Вытаскивайте!' : 'Движок встал! Боцман, я дрейфую!');
  if (CMB.ph === 'fight' || CMB.ph === 'warn') {
    if (p.id === 'tug') radio('pirS', 'Боцман встал! Уходим, сам выберется.'); else radio('pirB', 'Уходим! Бросай его, живой останется.');
    for (const q of PIRS) if (q !== p && pirAlive(q) && q.st !== 'disabled') { q.st = 'leave'; q.t = 0; }
    cmbEnd('win');
  }
}
function cmbLose() {
  // wave 3: the tug clamps on the airlock and the boarding defence starts (06l bdDefense); the outcome is set when it ends
  play('clamp'); SHAKE = Math.max(SHAKE, 1);
  bdDefense();
}

// ---------- the player's guns ----------
function cmbTarget(next) {
  const live = PIRS.filter(p => pirAlive(p) && p.st !== 'disabled' && p.g.visible && !bdOwns(p));
  if (!live.length) { CMB.tgt = null; return; }
  if (next) { const i = live.indexOf(CMB.tgt); CMB.tgt = live[(i + 1) % live.length]; play('click'); return; }
  if (CMB.tgt && live.includes(CMB.tgt)) return;
  let best = null, bd = 1e9; const f = fwd();
  for (const p of live) { _a.copy(p.pos).sub(SHIP.position); const d = _a.length() * (1 + 2 * f.angleTo(_a.normalize())); if (d < bd) { bd = d; best = p; } }
  CMB.tgt = best;
}
const CMB_LEAD = V();
CMB.leadP = CMB_LEAD;
// the gimbal: inside this angle of the sight the guns swing onto the lead; the swing costs 15 % of the damage (Elite's
// gimballed guns pay 23 %, ПВ-033 Б-5). The circle is drawn round the sight on the visor.
const CMB_GIMBAL = .05, GIMBAL_K = .85;
// the safety from the keyboard: P (Star Citizen's arm key); also the first press of the trigger in an interception
function cmbArmKey() {
  if (!S.power) { play('deny'); return say('Борт обесточен'); }
  if (CMB.armed) { CMB.armed = false; CMB.guard = false; play('switch'); return say('Оружие на предохранителе'); }
  CMB.guard = true; CMB.armed = true; play('guard'); later(.08, () => play('switch'));
  CMB.fcd = Math.max(CMB.fcd, .25);   // the lever's travel: the first bolt a quarter second later
  if (CMB.on && CMB.ph === 'warn') cmbFight('arm');
}
function cmbGuns(dt) {
  CMB.fcd -= dt;
  CMB.heat = Math.max(0, CMB.heat - dt * .33);
  if (CMB.hot && CMB.heat < .35) CMB.hot = false;
  const t = CMB.tgt; CMB.lead = false; CMB.onBore = false;
  const f = _c.copy(fwd());
  boreAt(BORE);
  if (t && t.st !== 'disabled' && pirAlive(t)) {
    SHIP.localToWorld(_b.set(0, 1.5, -17.05).add(CK_OFF));
    leadPoint(_b, SH.vel, t.pos, t.vel, BOLT_V, CMB_LEAD); CMB.lead = true;
    CMB.leadAng = _e.copy(BORE).sub(_b).normalize().angleTo(_a.copy(CMB_LEAD).sub(_b).normalize()); CMB.onBore = CMB.leadAng < CMB_GIMBAL;
  }
  // the trigger on safety in an interception arms the guns (the ship's master arm, as in Star Citizen's SCM); elsewhere no
  if (FIRE.down && !CMB.armed && CMB.on && CMB.ph !== 'over' && !CMB.sim) cmbArmKey();
  else if (FIRE.down && !CMB.armed && CMB.on && (!CMB.said.safeT || now - CMB.said.safeT > 3)) { CMB.said.safeT = now; play('deny'); say('Оружие на предохранителе: P'); }
  if (!(FIRE.down && CMB.armed && flying() && S.power) || CMB.fcd > 0) return;
  if (CMB.pip.w <= 0) { if (!CMB.said.pwT || now - CMB.said.pwT > 2) { CMB.said.pwT = now; play('deny'); say('Оружие без питания: 1 или 4 (баланс)'); } return; }
  if (CMB.hot) { if (!CMB.said.hotT || now - CMB.said.hotT > 2) { CMB.said.hotT = now; cmbSfx('hot'); } return; }
  const guns = [MODS.gunL.h > 0, MODS.gunR.h > 0];
  if (!guns[0] && !guns[1]) { if (!CMB.said.noGun) { CMB.said.noGun = 1; say('Оба орудия выбиты'); } return; }
  let i = CMB.gun = (CMB.gun + 1) % 2; if (!guns[i]) i = CMB.gun = 1 - i;
  SHIP.localToWorld(_d.copy(MUZ[i]));
  // the gimbal swings the bolt onto the lead inside its circle; otherwise each gun fires at the convergence point, so both
  // bolts meet where the cross is drawn
  const dir = CMB.onBore ? _a.copy(CMB_LEAD).sub(_d).normalize() : _a.copy(BORE).sub(_d).normalize();
  const wp = CMB.pip.w;
  boltAdd(BOLTS.ours, _d, _b.copy(dir).multiplyScalar(BOLT_V).add(SH.vel), 1.6, PIP_W.dmg[wp] * (CMB.onBore ? GIMBAL_K : 1), null);
  GUNS[i].k = 1; CMB.shots++;
  CMB.fcd = PIP_W.cd[wp];
  CMB.heat += PIP_W.heat[wp];
  if (CMB.heat >= 1) { CMB.heat = 1; CMB.hot = true; say('Перегрев орудий'); }
  cmbSfx('pew');
  if (CMB.on && CMB.ph === 'warn') cmbFight('shot');
}
function boltsTick(dt) {
  for (const key of ['ours', 'theirs']) {
    const B = BOLTS[key], P2 = B.pool; let n = B.n;
    for (let i = 0; i < n; i++) {
      const b = P2[i];
      b.o.copy(b.p); b.p.addScaledVector(b.v, dt); b.life -= dt;
      let hit = false;
      if (key === 'ours') {
        for (const p of PIRS) {
          if (!pirAlive(p) || !p.g.visible) continue;
          if (segDist(b.o, b.p, p.pos) < p.r) { pirHit(p, b.dmg, _f.copy(b.o).lerp(b.p, .5)); CMB.landed = (CMB.landed || 0) + 1; hit = true; break; }
        }
      } else {
        for (let z = 0; z < ZONES.length; z++) {
          if (segDist(b.o, b.p, ZW[z]) < ZONES[z].r + (CMB.shield > 0 ? 2.5 : 0)) { cmbHitShip(b.dmg, z, b.src, b.p); blastAt(b.p, CMB.shield > 0 ? 5 : 3.5, .25, CMB.shield > 0 ? 0x7fe9ff : 0xffa060); hit = true; break; }
        }
      }
      if (hit || b.life <= 0) {       // swap with the last live bolt
        const last = P2[--n]; P2[i] = last; P2[n] = b; i--;
      }
    }
    B.n = n;
    const im = B.im; im.count = n;
    for (let i = 0; i < n; i++) {
      const b = P2[i];
      _a.copy(b.v).normalize(); _q.setFromUnitVectors(Z1, _a);
      _s.set(1, 1, B.len); _m4.compose(b.p, _q, _s); im.setMatrixAt(i, _m4);
    }
    if (n) im.instanceMatrix.needsUpdate = true;
  }
}

// ---------- per tick, from tick() in 07-hud ----------
function combatFrame(dt) {
  for (const [i, gn] of GUNS.entries()) { gn.k = Math.max(0, gn.k - dt * 14); gn.fl.visible = gn.k > .05; if (gn.fl.visible) { const s = .2 + gn.k * 2.2; gn.fl.scale.set(s, s, 1); } }
  for (const b of BLAST) if (b.s.visible) { b.t += dt; const u = b.t / b.dur; if (u >= 1) b.s.visible = false; else { const s = b.size * (.5 + u); b.s.scale.set(s, s, 1); b.s.material.opacity = 1 - u; } }
  CMB.trauma = Math.max(0, CMB.trauma - dt * .9); CMB.hitF = Math.max(0, CMB.hitF - dt * 2.2); CMB.shF = Math.max(0, CMB.shF - dt * 3);
  CMB.bigT = Math.max(0, CMB.bigT - dt);
  if (CMB.dropArm && now - CMB.dropT > 4) CMB.dropArm = false;
  if (CMB.drop && CMB.drop.p.g.parent === scene) { const D = CMB.drop; D.p.g.position.addScaledVector(D.v, dt); D.p.g.rotateX(D.spin.x * dt).rotateY(D.spin.y * dt); }
  const any = CMB.on || PIRS.some(p => p.st !== 'off' && p.st !== 'gone') || BOLTS.ours.n || BOLTS.theirs.n;
  if (any) {
    if (CMB.sim) cmbPilot(dt);
    SHIP.updateMatrixWorld();
    for (let z = 0; z < ZONES.length; z++) SHIP.localToWorld(ZW[z].copy(ZONES[z].p));
    if (CMB.on) cmbTick(dt);
    for (const p of PIRS) if (pirAlive(p)) pirTick(p, dt);
    cmbTarget(false);
    cmbGuns(dt);
    boltsTick(dt);
  } else if (CMB.armed) { cmbGuns(dt); boltsTick(dt); }
  boardFrame(dt);
  BUBBLE.visible = CMB.on && CMB.shield > 0 && (CMB.shF > .01);
  if (BUBBLE.visible) BUBBLE.material.opacity = CMB.shF * .16;
  visorTick(dt);
}
function cmbTick(dt) {
  CMB.t += dt; CMB.sinceHit += dt;
  // the shield comes back after a pause, faster on shield power, never above what its generator can hold
  const cap = 100 * MODS.shield.h, rate = PIP_S.rate[CMB.pip.s], wait = PIP_S.wait[CMB.pip.s];
  if (CMB.sinceHit > wait && CMB.shield < cap) CMB.shield = Math.min(cap, CMB.shield + rate * MODS.shield.h * dt);
  if (CMB.shield > cap) CMB.shield = cap;
  if (CMB.hull < 35 && (CMB.alarm -= dt) <= 0) { CMB.alarm = 1.4; cmbSfx('alarm'); }
  if (CMB.ph === 'warn') {
    const left = CMB.warn - CMB.t;
    if (left <= 10 && !CMB.said.ten) { CMB.said.ten = 1; radio('pirB', 'Десять секунд, К-12. Потом режем движки.', 'fight'); play('lock'); }
    if (S.interdict && S.interdict.charge > .08) cmbFight('run');
    else if (left <= 0) cmbFight('time');
  } else if (CMB.ph === 'fight') {
    if (CMB.t - CMB.fight0 > CMB.giveUp) {
      radio('pirB', 'Не стоит он того. Уходим.');
      for (const p of PIRS) if (pirAlive(p) && p.st !== 'disabled') { p.st = 'leave'; p.t = 0; }
      cmbEnd('fled');
    }
  } else if (CMB.ph === 'over') {
    CMB.overT += dt;
    if (CMB.overT > (CMB.outcome === 'fled' ? .2 : 5) && !bdHold()) cmbResume();
  }
}
// the charge of the corridor drive while held, called by interdictTick (06-flow)
function cmbCharge(I, dt) {
  const rate = MODS.engine.h <= 0 ? 0 : PIP_E.chg[CMB.pip.e] / 10;
  I.charge = clamp(I.charge + (I.inCone && rate ? dt * rate : -dt / 14), 0, 1);
  if (I.charge >= 1 && CMB.ph !== 'over') {
    radio('pirB', 'Ушёл, зараза. В другой раз.');
    for (const p of PIRS) if (pirAlive(p) && p.st !== 'disabled') { p.st = 'leave'; p.t = 0; }
    cmbEnd('fled');
  }
}
function cmbObjective(stepCor) {
  { const b = bdObjective(); if (b) return b; }
  const I = S.interdict, s = stepCor.split(' ')[0] + ' · перехват';
  if (CMB.ph === 'warn') return { s, t: 'Пираты: «сбрось груз». ' + Math.max(0, Math.ceil(CMB.warn - CMB.t)) + ' с', i: 'Бежать: нос на зелёное кольцо. Сброс: B дважды. Бой: P', at: I.escAt };
  if (CMB.ph === 'over') return { s, t: CMB.big || 'Бой окончен', i: 'Коридор сейчас вернётся', at: null };
  return { s, t: CMB.armed ? 'Бой: выбей одного, остальные уйдут' : 'Пираты бьют по двигателю', i: (CMB.armed ? 'ЛКМ: огонь, T: цель, 1/2/3: питание. ' : 'P: снять предохранитель. ') + 'Кольцо: заряд ' + Math.round(I.charge * 100) + '%', at: I.escAt };
}
function cmbHolo() {
  { const b = bdHolo(); if (b) return b; }
  if (CMB.ph === 'warn') return { s: 'ПЕРЕХВАТ · ' + Math.max(0, Math.ceil(CMB.warn - CMB.t)) + ' с · КОЛЬЦО, СБРОС ИЛИ БОЙ', col: '#ff7a5c' };
  if (CMB.ph === 'over') return { s: CMB.big, col: '#7fd8a0' };
  const t = CMB.tgt; return { s: t ? 'ЦЕЛЬ ' + t.name + ' · ' + Math.round(t.pos.distanceTo(SHIP.position)) + ' м' : 'БОЙ', col: '#ff7a5c' };
}
function cmbKey(c) {
  if (!flying()) return false;
  if (c === 'Digit1') { cmbPower('w'); return true; }
  if (c === 'Digit2') { cmbPower('s'); return true; }
  if (c === 'Digit3') { cmbPower('e'); return true; }
  if (c === 'Digit4' || c === 'Backspace') { cmbPower('b'); return true; }
  if (c === 'KeyP') { cmbArmKey(); return true; }
  if (c === 'KeyT') { cmbTarget(true); return true; }
  if (c === 'KeyB') { LIFE.cbDrop(); return true; }
  return false;
}
// ---------- the headless pilot for __combat.simulate (after Misha's __arcade.simulate) ----------
const _cpq = new T.Quaternion(), _cpm = new T.Matrix4();
function cmbPilot(dt) {
  const o = CMB.sim, I = S.interdict;
  let aim = null;
  if (o.choice === 'run' && I) aim = I.escAt;
  else if (o.pilot && CMB.tgt && CMB.lead) aim = CMB_LEAD;
  if (!aim) { if (o.pilot) K.KeyW = K.KeyS = false; FIRE.down = false; return; }
  _cpm.lookAt(_a.set(0, 0, 0), _b.copy(aim).sub(SHIP.position).normalize(), _up.set(0, 1, 0)); _cpq.setFromRotationMatrix(_cpm);
  SHIP.quaternion.rotateTowards(_cpq, 1.4 * dt); STICK.x = STICK.y = 0; SH.ang.set(0, 0, 0);
  if (o.choice === 'run') return;
  const d = CMB.tgt ? CMB.tgt.pos.distanceTo(SHIP.position) : 1e9;
  K.KeyW = d > 500; K.KeyS = d < 220;
  FIRE.down = o.fire !== false && CMB.armed && CMB.lead && CMB.leadAng < .05 && d < 1200;
}
function cmbState() {
  return {
    on: CMB.on, ph: CMB.ph, outcome: CMB.outcome, choice: CMB.choice, t: +CMB.t.toFixed(2), armed: CMB.armed, pw: CMB.pw, pip: Object.assign({}, CMB.pip),
    shield: Math.round(CMB.shield), hull: Math.round(CMB.hull), heat: +CMB.heat.toFixed(2), shots: CMB.shots, landed: CMB.landed || 0, hitsTaken: CMB.hits,
    mods: Object.fromEntries(MOD_KEYS.map(k => [k, +MODS[k].h.toFixed(2)])),
    pirates: PIRS.map(p => ({ name: p.name, st: p.st, hp: Math.round(p.hp), sh: Math.round(p.sh), sys: Math.round(p.sys), dist: Math.round(p.pos.distanceTo(SHIP.position)), vis: p.vis || '' })),
    events: WEAR.length, result: S.combatResult || null, interdict: !!S.interdict, cor: S.cor ? S.cor.ph : null,
  };
}
// simulate(seconds, {pilot, choice: 'fight' | 'run' | 'drop' | 'none', fire}): runs the game headless at 60 Hz with a pilot
if (typeof window !== 'undefined') window.__combat = {
  state: cmbState, CMB, MODS, WEAR, EVENTS: WEAR, PIRS, FIRE, BOLTS, VIS,
  // probes for the checks: the convergence point, a world point in visor pixels, the guns' muzzle centre
  bore: () => boreAt(V()), visPt: p => { const o = [0, 0]; return visPt(p, o) ? o : null; }, muzzle: () => SHIP.localToWorld(V(0, 1.5, -17.05).add(CK_OFF)),
  press: id => act(id), power: k => cmbPower(k), drop: () => cmbDrop(), target: () => cmbTarget(true),
  simulate(sec = 10, o = {}) {
    const opts = Object.assign({ pilot: true, choice: 'fight', fire: true }, o);
    CMB.sim = opts;
    if (opts.choice === 'fight' && opts.pilot && !CMB.armed) { CMB.guard = true; LIFE.cbArm(); }
    if (opts.choice === 'drop' && CMB.on) cmbDrop();
    const n = Math.round(sec * 60);
    try { for (let i = 0; i < n; i++) tick(1 / 60); }
    finally { CMB.sim = null; FIRE.down = false; K.KeyW = K.KeyS = false; }
    return cmbState();
  },
};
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
// the wrist computer on the left forearm (fps4 pip.js), up on Tab in every mode; its screen and the holo panel above it are
// drawn by 06n (the wristband for the whole game)
(function fvBuildWrist() {
  const M_ = FVM_M, wr = fvGrp(FVM.core, -.1, -.42, -.3); wr.rotation.set(.95, .35, .18); wr.visible = false;
  const fa = fvGrp(wr);
  fvCyl(.036, .042, .42, M_.sleeve, 0, -.03, .16, fa); fvCyl(.044, .046, .05, M_.dark, 0, -.03, -.04, fa);
  fvBox(.075, .06, .09, M_.glove, 0, -.03, -.11, fa);
  for (let i = 0; i < 4; i++) fvBox(.016, .03, .05, M_.glove, -.027 + i * .018, -.045, -.17, fa);
  fvBox(.024, .026, .05, M_.glove, .04, -.03, -.12, fa).rotation.y = .5;
  fvBox(.088, .02, .132, M_.dark, 0, .026, .06, fa);
  for (const zz of [-.012, .132]) { const st = fvCyl(.05, .05, .022, M_.cuff, 0, -.012, zz, fa); st.scale.set(1.02, .9, 1); fvBox(.06, .006, .022, M_.dark, 0, .03, zz, fa); }
  const ws = new T.Mesh(new T.PlaneGeometry(.118, .074), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }));
  ws.rotation.x = -Math.PI / 2; ws.rotation.z = Math.PI / 2; ws.position.set(0, .043, .06); fa.add(ws);
  const led = new T.Mesh(new T.BoxGeometry(.008, .004, .008), M_.cyan); led.position.set(.055, .044, .15); fa.add(led);
  FVM.wrist = { g: wr, screen: ws, led, t: 0 };
})();
FVM.core.traverse(o => { if (o.isMesh) o.frustumCulled = false; });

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
  // the wrist's pose is set every frame in every mode by wristTick (06n)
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
  o.g.visible = FOOT.on;   // walking or in the seat only the wrist is drawn, no gun
  FVM.cam.aspect = camera.aspect; FVM.cam.updateProjectionMatrix();
  if (!FVM.scene.environment && scene.environment) FVM.scene.environment = scene.environment;
  r.render(FVM.scene, FVM.cam);
  r.autoClear = ac;
}
if (!TEST && renderer) {
  scene.onAfterRender = (r, s, cam) => {
    if (cam !== camera || !(FOOT.on || FOOT.wrist > .01) || FVM.busy) return;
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
// ================= wave 3: boarding both ways — the docking tube, «Жадный» from inside, loot, being boarded =================
// After the space fight (06j) the story goes on in your own body, in the same world, with no loading:
//   win:  «Жадный» (the tug with the claw) gives up or drifts. K: the tug comes alongside our port airlock (SHIPANCHOR.airlock),
//         a tube runs out to it, the lock cycles; you stand up, walk through the tube into a grimy tug of three rooms (hold,
//         mess, bridge), fight its crew of four on foot, tag their stolen crates and two standard modules, which float on their
//         mag sleds into our hold (LOOT, S.cargoLoot, S.loot); back in the seat, undock, the corridor comes back.
//   lose: the engine is out, the tug clamps on the same airlock, they force the lock and cut the inner door; three come aboard,
//         one for the captain, two for the pallets in our hold. Fight them among your own crates and the run goes on with
//         its damage; lose (or sit still) and you are knocked out: they take part of the cargo, you wake in the seat later.
// Never a death screen: being knocked out costs cargo (or money) and time, logged in WEAR and S.boarding.
// Coordinates: during a boarding the freighter is held still and level (identity rotation), so everything here is placed in
// its frame by plain offsets from SHIP.position, as walkWorld (05) does. The lock, the tube and the tug keep the old ship's
// numbers in the airlock's frame (ALROOT, 02s: SHIP.position + AL_OFF; the same as the ship's on the old K-12): bdW and bdL
// work in it. The ship's own rooms (the seat, the nav graph's ship nodes, the hold) are in the ship's frame: bdS.
// The airlock belongs to 06m (wave 2): its cycle is driven through alCycle(); while a tube is on the lock (BRD.alHold) the
// inner door is set here after 06m's alTick each frame (see the wrapper below and DECISIONS.md).

const BRD_TUG = { c: V(-9.6, 3.0, -10).add(AL_OFF), q: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI) };
const BRD = { ph: '', kind: '', t: 0, O: V(), Q0: new T.Quaternion(), tug0: V(), tugQ0: new T.Quaternion(), dockDur: 6, tube: 0, innerK: 0, tugHatch: 0,
  alHold: false, cutT: 0, koT: 0, offerT: 0, wasDis: false, frozen: false, crew: [], setup: false, log: [], ko: null, kctx: false, lit: 0, hideTug: false };
const BRD_SOL = [];
const LOOT = [];
S.cargoLoot = LOOT; S.loot = S.loot || [];
const _ba = V(), _bb = V(), _bc = V(), _bq = new T.Quaternion();
const BRD_AL = V(-2.1, 1.24, -6.18);   // the lock's floor centre, in the airlock's frame
const BRD_SEAT = V(0, 1.25, -12.6).add(CK_OFF);   // behind the seat on the bridge (CKROOT, 02s)
const BRD_ALZ = BRD_AL.z;

// ---------- «Жадный» from inside: three rooms in one merged shell per material, every solid box is also a wall to walk into ----------
const BRD_INT = new T.Group(); BRD_INT.visible = false; BRD_INT.position.set(0, -30000, 0); scene.add(BRD_INT);
const BRD_M = {
  wall: std({ color: 0x9a9280, roughness: .75, metalness: .25 }),
  floor: std({ color: 0x5c605a, roughness: .7, metalness: .45 }),
  ceil: std({ color: 0x4a4c48, roughness: .85, metalness: .2 }),
  dark: std({ color: 0x2a2a28, roughness: .7, metalness: .45 }),
  rust: std({ color: 0x8a4a2a, roughness: .7, metalness: .3 }),
  green: std({ color: 0x5d6b4f, roughness: .7, metalness: .2 }),
  hazard: std({ color: 0xc9a32a, roughness: .7, metalness: .2 }),
  fabric: std({ color: 0x4a3f36, roughness: 1, metalness: 0 }),
  lampW: std({ color: 0x15120f, emissive: 0xffb070, emissiveIntensity: 1.6 }),
  lampR: std({ color: 0x15120f, emissive: 0xff3018, emissiveIntensity: 1.4 }),
  screen: std({ color: 0x0a1410, emissive: 0x5fe08a, emissiveIntensity: .9 }),
};
function bdMergeBoxes(list, mat, parent) {
  if (!list.length) return null;
  let n = 0; const gs = list.map(b => { const g = new T.BoxGeometry(b[1] - b[0], b[3] - b[2], b[5] - b[4]); const c = V((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2);
    boxUV(g, { scale: V(1, 1, 1), position: c }, 2); g.translate(c.x, c.y, c.z); const ng = g.toNonIndexed(); n += ng.attributes.position.count; return ng; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += k; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  const m = new T.Mesh(g, mat); m.userData.bd = 1; m.castShadow = false; m.receiveShadow = true; parent.add(m); return m;
}
const BRD_SHELL = [];
(function bdBuildTug() {
  const B = {}, add = (k, x0, x1, y0, y1, z0, z1, solid) => { (B[k] = B[k] || []).push([x0, x1, y0, y1, z0, z1]); if (solid) BRD_SOL.push({ x0, x1, y0, y1, z0, z1 }); };
  const F = 1.24, C = 3.78;
  // shell: floor, ceiling, outer walls; the near wall (x -5.9..-5.62) has the hatch at z -6.75..-5.6
  add('floor', -13.6, -5.62, F - .14, F, -17.2, -2.1);
  add('ceil', -13.6, -5.62, C, C + .12, -17.2, -2.1);
  add('wall', -13.6, -13.3, F, C, -17.2, -2.1, 1);
  add('wall', -13.3, -5.62, F, C, -17.2, -16.9, 1);
  add('wall', -13.3, -5.62, F, C, -2.4, -2.1, 1);
  add('wall', -5.9, -5.62, F, C, -16.9, -6.75, 1); add('wall', -5.9, -5.62, F, C, -5.6, -2.4, 1); add('wall', -5.9, -5.62, 3.3, C, -6.75, -5.6);
  add('hazard', -5.95, -5.88, F, 3.3, -6.82, -6.75); add('hazard', -5.95, -5.88, F, 3.3, -5.6, -5.53); add('hazard', -5.95, -5.88, 3.3, 3.38, -6.82, -5.53);
  // partitions with doorways: hold | mess at z -8.3 (door x -10.2..-9.0), mess | bridge at z -13.1 (door x -8.6..-7.4)
  add('wall', -13.3, -10.2, F, C, -8.45, -8.3, 1); add('wall', -9.0, -5.9, F, C, -8.45, -8.3, 1); add('wall', -10.2, -9.0, 3.2, C, -8.45, -8.3);
  add('wall', -13.3, -8.6, F, C, -13.25, -13.1, 1); add('wall', -7.4, -5.9, F, C, -13.25, -13.1, 1); add('wall', -8.6, -7.4, 3.2, C, -13.25, -13.1);
  add('rust', -10.25, -10.2, F, 3.2, -8.5, -8.25); add('rust', -9.0, -8.95, F, 3.2, -8.5, -8.25); add('rust', -8.65, -8.6, F, 3.2, -13.3, -13.05); add('rust', -7.4, -7.35, F, 3.2, -13.3, -13.05);
  // ribs and ducts on the ceiling, the light strips
  for (let z = -16.4; z < -2.4; z += 1.8) add('dark', -13.3, -5.9, C - .12, C, z, z + .14);
  add('dark', -12.9, -12.5, C - .4, C - .12, -16.9, -2.4); add('rust', -7.0, -6.6, C - .32, C - .12, -16.9, -2.4);
  for (const [x, z] of [[-9.6, -5.4], [-9.6, -10.6], [-9.6, -15.0]]) add('lampW', x - .6, x + .6, C - .05, C - .01, z - .08, z + .08);
  add('lampR', -6.2, -6.0, 3.0, 3.1, -7.3, -7.1); add('lampR', -6.2, -6.0, 3.0, 3.1, -5.25, -5.05);
  // hold: a junk stack near the hatch (the ambush corner), barrels in the far corner, a rack for modules
  add('green', -8.9, -7.9, F, 2.4, -4.9, -3.9, 1); add('rust', -8.8, -8.0, 2.4, 2.9, -4.8, -4.2);
  add('rust', -13.2, -12.5, F, 2.3, -3.1, -2.5, 1);
  add('dark', -13.3, -12.6, F, 2.9, -7.9, -5.0, 1); for (const y of [1.9, 2.5]) add('rust', -13.3, -12.55, y, y + .05, -7.9, -5.0);
  add('hazard', -11.0, -6.2, F, F + .01, -6.3, -6.05);
  // mess: a table, bunks along the outer wall, lockers on the near wall, a stove
  add('dark', -11.2, -9.9, F, 2.0, -11.8, -10.6, 1); add('rust', -11.25, -9.85, 1.92, 2.0, -11.85, -10.55);
  add('fabric', -13.3, -12.5, F, 1.75, -12.9, -8.6, 1); add('dark', -13.3, -12.5, 2.4, 2.5, -12.9, -8.6); add('fabric', -13.3, -12.6, 2.5, 2.7, -12.9, -8.6); add('dark', -13.3, -12.5, F, 3.0, -12.95, -12.85);
  add('green', -6.6, -5.9, F, 3.1, -12.4, -9.0, 1); for (let z = -12.3; z < -9.0; z += .85) add('dark', -6.62, -6.6, 1.4, 3.0, z, z + .02);
  // bridge: console along the bow, the jammer rack (the thing that pulled us out of the corridor), two seats, a crate
  add('dark', -12.6, -6.8, F, 2.2, -16.9, -16.2, 1); add('screen', -11.8, -7.6, 2.0, 2.5, -16.45, -16.38);
  add('dark', -13.3, -12.5, F, 3.4, -15.9, -13.6, 1); for (let y = 1.6; y < 3.3; y += .4) add('lampR', -12.52, -12.5, y, y + .05, -15.6, -14.0);
  add('fabric', -10.8, -10.2, F, 2.1, -15.7, -15.1, 1); add('fabric', -8.4, -7.8, F, 2.1, -15.7, -15.1, 1);
  add('green', -11.6, -10.9, F, 1.95, -14.0, -13.4, 1);
  for (const k in B) { const m = bdMergeBoxes(B[k], BRD_M[k], BRD_INT); if (m && k !== 'lampW' && k !== 'lampR' && k !== 'screen') BRD_SHELL.push(m); }
  // light: three warm fills and a red one at the hatch, lit only while docked; the lamp glows
  BRD.lights = [[-9.6, 3.4, -5.4, 0xffb070, 1.7], [-9.6, 3.4, -10.6, 0xffc890, 1.4], [-9.6, 3.4, -15.0, 0x9adfff, 1.2], [-6.4, 2.9, -6.2, 0xff4020, .9]].map(([x, y, z, c, i]) => {
    const l = new T.PointLight(c, 0, 9, 2); l.position.set(x, y, z); l.userData.k = i; BRD_INT.add(l); return l; });
  for (const [x, z] of [[-9.6, -5.4], [-9.6, -10.6], [-9.6, -15.0]]) lamp(BRD_INT, x, C - .1, z, 0xffb070, .9, 2);
  // signs, stencilled by hand
  const sign = (txt, w, h, pos, ry, o) => screen(BRD_INT, w, h, Math.round(w * 400), Math.round(h * 400), (c, W_, H_) => label(c, W_, H_, txt, Object.assign({ bg: '#2a2620', fg: '#d8c890', font: FM }, o || {})), pos, ry);
  sign('«ЖАДНЫЙ» · ТРЮМ', .9, .2, V(-5.92, 2.9, -4.3), -Math.PI / 2);
  sign('КАМБУЗ · НЕ КУРИТЬ', .9, .18, V(-9.6, 3.35, -8.47), Math.PI);
  sign('ГЛУШИЛКА ГП-3 · НЕ ТРОГАТЬ', 1.2, .18, V(-12.48, 3.15, -14.75), Math.PI / 2, { fg: '#ff8a6a' });
  sign('МОСТИК', .6, .16, V(-8.0, 3.35, -13.28), Math.PI);
  // the tug's side of the hatch: a plain door that slides aft into the wall
  const th = BRD.hatchG = new T.Group(); th.position.set(-5.76, 2.27, -6.175); BRD_INT.add(th);
  { const d = box(.08, 2.06, 1.15, BRD_M.rust, 0, 0, 0, th); d.userData.bd = 1; const w = box(.1, .3, .5, BRD_M.hazard, .02, .5, 0, th); w.userData.bd = 1; }
  // the docking tube: from the tug's hatch to our outer hatch, x -5.75 .. -3.75; it runs out along +x
  const tb = BRD.tubeG = new T.Group(); tb.position.set(-5.75, 0, -6.175); BRD_INT.add(tb);
  const tl = { floor: [], wall: [], dark: [], hazard: [] }, ta = (k, x0, x1, y0, y1, z0, z1) => tl[k].push([x0, x1, y0, y1, z0, z1]);
  ta('floor', 0, 2.05, 1.1, F, -.66, .66); ta('wall', 0, 2.05, F, 3.42, -.74, -.66); ta('wall', 0, 2.05, F, 3.42, .66, .74); ta('wall', 0, 2.05, 3.42, 3.5, -.74, .74);
  for (const x of [.15, 1.0, 1.85]) { ta('dark', x - .06, x + .06, 1.1, 3.56, -.8, -.7); ta('dark', x - .06, x + .06, 1.1, 3.56, .7, .8); ta('dark', x - .06, x + .06, 3.46, 3.56, -.8, .8); }
  ta('hazard', 0, 2.05, F, F + .01, -.6, -.5); ta('hazard', 0, 2.05, F, F + .01, .5, .6);
  for (const k in tl) { const m = bdMergeBoxes(tl[k], BRD_M[k], tb); if (m) BRD_SHELL.push(m); }
  for (const x of [.55, 1.45]) lamp(tb, x, 3.36, 0, 0xffd8a0, .5, 2);
  tb.scale.x = .02;
  BRD_INT.traverse(o => { if (o.isMesh) o.userData.bd = 1; });
})();
// the passage from the tube into our airlock as a portal gate (06h): looking through it keeps the ship's inside drawn
if (typeof PORTAL !== 'undefined') PORTAL.gates.push({ b: [-3.85, 1.2, -6.85, -3.2, 3.45, -5.5], open: () => BRD.tube > .1 && SH.al && (SH.al.outer.k || 0) > .05 });

// ---------- the loot: three crates of somebody else's cargo, two standard modules ----------
const LOOT_DEF = [
  { id: 'L1', kind: 'cargo', name: 'Медгель, 6 коробов', tag: 'МЕДГЕЛЬ · ПЛОМБА «ТРАНСМЕД»', value: 900, at: [-11.6, -3.4], col: 0x3d6aa0 },
  { id: 'L2', kind: 'cargo', name: 'Фильтроэлементы с чужой пломбой', tag: 'ФИЛЬТРЫ · ПЛОМБА СТ-212', value: 700, at: [-11.6, -4.7], col: 0x7a8a8c },
  { id: 'L3', kind: 'cargo', name: 'Запчасти бурового модуля', tag: 'БУР-7 · ЗАПЧАСТИ', value: 600, at: [-10.2, -3.3], col: 0xd9822b },
  { id: 'M1', kind: 'module', name: 'Генератор щита ГЩ-2 «Заслон» (б/у)', tag: 'ГЩ-2 «ЗАСЛОН»', value: 1500, at: [-11.9, -7.4], col: 0x5a6670, mod: 'shield' },
  { id: 'M2', kind: 'module', name: 'Орудие S1 «Оса» (б/у)', tag: 'S1 «ОСА»', value: 1100, at: [-11.9, -6.1], col: 0x6e7168, mod: 'gunL' },
];
// in our hold, along the side walls in front of the pallets (they are not walls to walk into there: see DECISIONS)
// v2: along the hold's side walls just aft of its door, clear of the pallets (z 23..28.6) and the aft lifts (z 14.4..16.4)
const LOOT_SPOTS = V2ON ? [[-3.5, 8.6, 0], [3.5, 8.6, 0], [-3.5, 10.4, 0], [3.5, 10.4, 0], [-3.5, 8.6, 1.03]] : [[-2.75, 1.45, 0], [2.75, 1.45, 0], [-2.75, -1.0, 0], [2.75, -1.0, 0], [-2.75, 1.45, 1.03]];
const LOOT_Y = V2ON ? V2.D.low : 1.24;   // the hold's floor
for (const d of LOOT_DEF) {
  const g = new T.Group(); g.userData.cargoBody = 1; BRD_INT.add(g);
  const mat = std({ color: d.col, roughness: .7, metalness: .35 });
  if (d.kind === 'cargo') {
    box(1.0, .9, 1.0, mat, 0, .45 + .12, 0, g); box(1.04, .12, 1.04, BRD_M.dark, 0, .06, 0, g); box(1.04, .06, .3, BRD_M.dark, 0, .99, 0, g);
  } else {
    box(.8, .7, .9, mat, 0, .35 + .12, 0, g); box(.84, .12, .94, BRD_M.dark, 0, .06, 0, g);
    for (const x of [-.25, .25]) box(.06, .06, .3, BRD_M.dark, x, .86, 0, g);
    box(.5, .05, .02, BRD_M.screen, 0, .55, -.46, g);
  }
  screen(g, .8, .14, 320, 56, (c, w, h) => label(c, w, h, d.tag, { bg: '#d9d4c4', fg: '#1a1c1e', font: FM, size: 26 }), V(0, d.kind === 'cargo' ? .7 : .5, d.kind === 'cargo' ? -.505 : -.455), Math.PI);
  g.traverse(o => { if (o.isMesh) { o.userData.bd = 1; o.castShadow = false; } });
  LOOT.push(Object.assign({}, d, { g, where: 'tug', slot: -1, cs: [], loot: true, path: null, pi: 0, mat }));
}
function bdLootHome() { for (const l of LOOT) { if (l.g.parent !== BRD_INT) BRD_INT.add(l.g); l.g.position.set(l.at[0], 1.24, l.at[1]); l.g.rotation.set(0, l.kind === 'cargo' ? .1 : 0, 0); l.where = 'tug'; l.slot = -1; l.path = null; l.g.visible = true; } }
bdLootHome();

// ---------- the crew: four, the same faces on both sides of a boarding ----------
const BRD_CREW = [
  { key: 'bos', name: 'Боцман', who: 'pirB', hp0: 110, dmg: 8, col: 0x6b4a32, vest: 0x3a3428, hat: 'cap', hatc: 0x2a2420, skin: 0xa07a5e, canYield: true },
  { key: 'kryuk', name: 'Крюк', who: 'pirK', hp0: 70, dmg: 7, col: 0x4a5141, hat: 'helmet', hatc: 0x5d6b4f, eye: 0xff6a3a },
  { key: 'motyl', name: 'Мотыль', who: 'pirM', hp0: 60, dmg: 6, col: 0x3d6aa0, hat: 'hood', hatc: 0x2f3a44 },
  { key: 'gvozd', name: 'Гвоздь', who: 'pirG', hp0: 70, dmg: 7, col: 0x8a3b2f, hat: 'helmet', hatc: 0x6e7168, eye: 0x7fe0ff },
].map(d => fmMake(d));
FOOT.men = BRD_CREW;
const BRD_MAN = Object.fromEntries(BRD_CREW.map(m => [m.key, m]));

// ---------- the nav graph: our ship, the airlock and tube, the tug ----------
// the ship's nodes: the old K-12's decks, or v2's (02s6: the lower deck's forward bay with the lock, the stair up, the upper deck
// forward to the bridge, the mid bay and the hold; y on each). The lock and tug nodes are the same for both, in the lock's frame.
const BRD_SHIP_OLD = [
  // the new decks (02s3): the lobby, the stair, the upper deck, the bridge (the captain goes for the seat there), engineering
  ['l0', 0, -12.6, 'ship', 1], ['sf', 1.67, -11.95, 'ship'], ['st', 1.67, -16.5, 'ship', 0, 4.45], ['d1', 0, -18.5, 'ship', 0, 4.45], ['d2', 0, -24.5, 'ship', 1, 4.45],
  ['d3', 0, -29.6, 'ship', 0, 4.45], ['ck', 0, -32.4, 'ship', 1, 4.45], ['dd', 0, -11.0, 'ship', 0, 4.45], ['rd', -1.6, -10.4, 'ship', 0, 4.45], ['rr', -1.9, -7.5, 'ship', 1, 4.45], ['e1', 0, -19.5, 'ship'], ['e2', 0, -24.5, 'ship', 1],
  ['c1', 0, -10.0, 'ship'], ['c2', 0, -8.0, 'ship'], ['c3', 0, -6.18, 'ship'], ['c4', 0, -3.8, 'ship'],
  ['h0', 0, -.9, 'ship'], ['hL', -2.3, .6, 'ship', 1], ['hR', 2.3, .6, 'ship', 1], ['hP1', -1.75, 2.4, 'ship', 1], ['hP2', 1.75, 2.4, 'ship', 1],
  ['h1', 0, 2.4, 'ship'], ['h2', 0, 5.5, 'ship'], ['h3', 0, 8.6, 'ship'], ['hA1', -2.4, 9.6, 'ship', 1], ['hA2', 2.4, 9.6, 'ship', 1],
  ['g1', -1.9, -10.3, 'ship', 1], ['s1', 1.3, -10.2, 'ship', 1],
];
const D2 = V2ON ? V2.D : null, YL = V2ON ? D2.low + .01 : 0, YU = V2ON ? D2.up + .01 : 0;
const BRD_SHIP_V2 = V2ON ? [
  ['c3', -1.3, -30.0, 'ship', 0, YL], ['f0', 0, -33.8, 'ship', 1, YL], ['f1', .3, -27.8, 'ship', 0, YL], ['f2', .3, -23.6, 'ship', 0, YL],
  ['sb', -1.75, -28.3, 'ship', 0, YL], ['su', -1.75, -22.0, 'ship', 0, YU], ['sq', 0, -22.0, 'ship', 0, YU], ['q1', .2, -24.6, 'ship', 0, YU],
  ['p1', 0, -30.8, 'ship', 1, YU], ['v1', 0, -39.0, 'ship', 1, YU], ['ck', 0, -12.6 + CK_OFF.z, 'ship', 1, YU], ['r1', -2.8, -20.3, 'ship', 1, YU], ['r2', -2.8, -12.0, 'ship', 1, YU],
  ['k1', 0, -19.2, 'ship', 0, YL], ['kL', -3.0, -11.0, 'ship', 1, YL], ['kR', 3.0, -11.0, 'ship', 1, YL], ['k2', 0, -8.0, 'ship', 0, YL], ['k3', 0, 3.6, 'ship', 0, YL],
  ['h0', 0, 8.2, 'ship', 0, YL], ['h1', 0, 13.8, 'ship', 0, YL], ['hL', -3.3, 12.4, 'ship', 1, YL], ['hR', 3.3, 12.4, 'ship', 1, YL], ['h2', 0, 20.6, 'ship', 0, YL],
  ['hP1', -2.4, 22.0, 'ship', 1, YL], ['hP2', 2.4, 22.0, 'ship', 1, YL],
] : [];
const BRD_NODES = (V2ON ? BRD_SHIP_V2 : BRD_SHIP_OLD).concat([
  ['a1', -1.9, -6.18, 'air'], ['a2', -3.45, -6.18, 'air'], ['t1', -4.8, -6.18, 'air'],
  ['u0', -6.6, -6.18, 'tug'], ['u1', -7.2, -3.1, 'tug', 1], ['u2', -9.6, -5.8, 'tug'], ['u3', -9.0, -3.1, 'tug', 1], ['u4', -10.9, -7.6, 'tug', 1], ['u5', -9.6, -7.9, 'tug'],
  ['m0', -9.6, -9.0, 'tug'], ['m1', -8.0, -10.8, 'tug'], ['m2', -8.0, -12.5, 'tug'], ['m3', -12.0, -9.4, 'tug', 1], ['m4', -12.0, -12.4, 'tug', 1],
  ['b0', -8.0, -13.8, 'tug'], ['b1', -9.5, -14.6, 'tug'], ['b2', -12.0, -14.8, 'tug', 1], ['b3', -6.9, -15.2, 'tug', 1],
]);
const BRD_EDGES_SHIP = V2ON ? 'c3-a1 c3-f0 c3-f1 f1-sb f1-f2 sb-su su-sq sq-q1 q1-p1 p1-v1 v1-ck su-r1 sq-r1 r1-r2 f2-k1 k1-kL k1-kR k1-k2 k2-kL k2-kR k2-k3 k3-h0 h0-h1 h1-hL h1-hR h1-h2 h2-hP1 h2-hP2 '
  : 'l0-c1 l0-sf sf-st st-d1 d1-d2 d2-d3 d3-ck d1-dd dd-rd rd-rr l0-e1 e1-e2 c1-c2 c1-g1 c1-s1 c2-c3 c3-c4 c3-a1 c4-h0 h0-hL h0-hR h0-h1 hL-hP1 hR-hP2 h1-hP1 h1-hP2 h1-h2 h2-h3 h3-hA1 h3-hA2 ';
const BRD_EDGES = BRD_EDGES_SHIP +
  'a1-a2 a2-t1 t1-u0 u0-u1 u0-u2 u0-u5 u1-u3 u2-u3 u2-u4 u2-u5 u4-u5 u5-m0 m0-m1 m0-m3 m1-m2 m3-m4 m4-m2 m2-b0 b0-b1 b0-b3 b1-b2';
const BRD_NI = Object.fromEntries(BRD_NODES.map((n, i) => [n[0], i]));
const BRD_NAV = (() => {
  const nodes = BRD_NODES.map(([id, x, z, zone, cover, y = 1.25]) => { const l = V(x, y, z); if (zone !== 'ship') l.add(AL_OFF); return { id, l, w: l.clone(), zone, cover: !!cover }; });
  const adj = nodes.map(() => []);
  for (const e of BRD_EDGES.split(' ')) { const [a, b] = e.split('-').map(k => BRD_NI[k]); adj[a].push(b); adj[b].push(a); }
  return { nodes, adj };
})();
function bdNavPlace() { for (const n of BRD_NAV.nodes) n.w.copy(n.l).add(SHIP.position); FOOT.nav = BRD_NAV; }
const BRD_OA = V();   // the airlock frame's origin in the world, set by bdWorld
const bdW = (x, y, z) => V(x, y, z).add(SHIP.position).add(AL_OFF);
const bdL = p => _bc.copy(p).sub(SHIP.position).sub(AL_OFF);
const _bs = V(), bdS = p => _bs.copy(p).sub(SHIP.position);

// ---------- the walkable world while boarding: the ship's own (05 walkWorld), the tube, the tug ----------
function bdWorld() {
  const A_ = SH.al, c0 = S.clamped, io = A_ ? A_.inner.open : 0, oo = A_ ? A_.outer.open : 0;
  S.clamped = true; if (A_) { A_.inner.open = BRD.innerK > .85 ? 1 : 0; A_.outer.open = BRD.tube > .98 && (A_.outer.k || 0) > .95 ? 1 : 0; }
  let W; try { W = walkWorld(); } finally { S.clamped = c0; if (A_) { A_.inner.open = io; A_.outer.open = oo; } }
  const o = BRD_OA.copy(SHIP.position).add(AL_OFF);
  if (BRD.tube > .98) {
    W.A.push({ o, x0: -5.95, x1: -3.3, z0: -6.75, z1: -5.6, h: 1.25 });
    W.B.push({ o, x0: -5.95, x1: -3.75, z0: -7.0, z1: -6.75, y0: 1.24, y1: 3.5 }, { o, x0: -5.95, x1: -3.75, z0: -5.6, z1: -5.35, y0: 1.24, y1: 3.5 });
    if (BRD.tugHatch < .9) W.B.push({ o, x0: -5.9, x1: -5.62, z0: -6.75, z1: -5.6, y0: 1.24, y1: 3.3 });
  }
  if (BRD.docked) {
    W.A.push({ o, x0: -13.3, x1: -5.9, z0: -16.9, z1: -2.4, h: 1.25 });
    for (const b of BRD_SOL) W.B.push({ o, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 });
  }
  for (const l of LOOT) if (l.where === 'tug') { const p = _ba.copy(l.g.position); const s = l.kind === 'cargo' ? .52 : .45;
    W.B.push({ o, x0: p.x - s, x1: p.x + s, z0: p.z - s, z1: p.z + s, y0: p.y, y1: p.y + 1.1 }); }
  return W;
}

// ---------- the 06m airlock: drive its cycle, hold its inner door while our tube is on it ----------
function bdAirlock(dt) {
  if (!BRD.alHold || !SH.al) return;
  const A_ = SH.al; A_.inner.open = BRD.innerK;
  const k = smooth(BRD.innerK); for (const l of A_.inner.leaves) l.position.z = l.userData.z + l.userData.dir * .56 * k;
  if (BRD.tube > .98 && typeof AL !== 'undefined' && AL.st === 'out') AL.p = 98;   // the tube holds air: the lock reads near full pressure
}
if (typeof alTick === 'function') { const alTick0 = alTick; alTick = function (dt) { alTick0(dt); bdAirlock(dt); }; }
function bdCycle() { if (typeof alCycle === 'function') return alCycle('auto'); if (SH.al) { SH.al.outer.k = 1; } return true; }
function bdLockOut() { return typeof AL === 'undefined' ? true : AL.st === 'out' && SH.al && (SH.al.outer.k || 0) > .95; }

// ---------- phases ----------
function bdActive() { return !!BRD.ph && BRD.ph !== 'done'; }
function bdHold() { return bdActive(); }
// the tug while it is ours to deal with: drifting with its engines off after giving up, or clamped to our lock
function bdPirTick(p, dt) {
  if (p !== PIRS[0] || !bdActive()) return false;
  if (p.st === 'docked') { p.t += dt; return true; }
  if (p.st === 'yield') { p.t += dt; p.vel.multiplyScalar(Math.exp(-dt * .8)); p.pos.addScaledVector(p.vel, dt); for (const e of p.eng) e.visible = false; return true; }
  return false;
}
function bdOwns(p) { return bdActive() && p === PIRS[0] && (BRD.ph !== 'offer' || p.st === 'yield'); }
function bdSetup() {
  if (BRD.setup) return; BRD.setup = true;
  if (typeof WHO !== 'undefined') Object.assign(WHO, { pirK: 'КРЮК · «ЖАДНЫЙ»', pirM: 'МОТЫЛЬ · «ЖАДНЫЙ»', pirG: 'ГВОЗДЬ · «ЖАДНЫЙ»' });
}
function bdLog(s) { BRD.log.push({ t: +now.toFixed(2), s }); }
// the outcome of the space fight (06j cmbBoardingHook)
function bdOnOutcome(res) {
  if (!res.next) { if (!bdActive()) S.boarding = null; return; }
  if (bdActive()) { if (S.boarding) S.boarding.outcome = res.outcome; return; }
  S.boarding = { kind: res.next, at: now, pending: true, state: 'offered', result: '', outcome: res.outcome };
  if (res.outcome === 'win') bdOffer();
}
function bdOffer() {
  bdSetup();
  const tug = PIRS[0];
  if (!tug || !pirAlive(tug)) { S.boarding.pending = false; S.boarding.state = 'gone'; return; }
  BRD.kind = 'attack'; BRD.ph = 'offer'; BRD.t = 0; BRD.offerT = CMB.sim ? 7.5 : 20; BRD.wasDis = tug.st === 'disabled';
  if (!BRD.wasDis) { tug.st = 'yield'; tug.t = 0; later(1.2, () => { if (BRD.ph === 'offer') radio('pirB', 'Всё, всё! Глушу движки. Стыкуйся, забирай своё, только без стрельбы.'); }); }
  later(2.6, () => { if (BRD.ph === 'offer') { radio('self', '«Жадный» без хода. Можно пристыковаться к ним и забрать, что награбили. K: стыковка.'); say('K: стыковка к «Жадному». Не нажмёшь: коридор вернётся'); } });
  bdLog('offer');
}
function bdAccept() {
  if (BRD.ph !== 'offer') return false;
  const tug = PIRS[0];
  BRD.ph = 'dock'; BRD.t = 0; S.boarding.pending = false; S.boarding.state = 'docking';
  BRD.O.copy(SHIP.position); BRD.Q0.copy(SHIP.quaternion); BRD.tug0.copy(tug.pos); BRD.tugQ0.copy(tug.g.quaternion);
  const d = tug.pos.distanceTo(_ba.copy(BRD_TUG.c).add(SHIP.position));
  BRD.dockDur = clamp(d / 150, 5, 12); BRD.frozen = true;
  tug.st = 'docked'; tug.vel.set(0, 0, 0);
  radio('self', 'Иду на стыковку. Захваты на шлюз один, по левому борту.'); play('click');
  bdLog('accept'); return true;
}
function bdDecline(why) {
  if (BRD.ph !== 'offer') return;
  BRD.ph = 'done'; S.boarding.pending = false; S.boarding.state = 'declined';
  const tug = PIRS[0]; if (tug.st === 'yield') { tug.st = 'leave'; tug.t = 0; radio('pirB', 'Не хочешь — как хочешь. Бывай, К-12.'); }
  bdLog('decline ' + (why || ''));
}
// the engine is out and the tug is on our lock (06j cmbLose)
function bdDefense() {
  bdSetup();
  const tug = PIRS[0];
  BRD.kind = 'defense'; BRD.ph = 'dock'; BRD.t = 0; CMB.ph = 'board';
  S.boarding = { kind: 'wave3:boarding-defense', at: now, pending: false, state: 'docking', result: '' };
  BRD.O.copy(SHIP.position); BRD.Q0.copy(SHIP.quaternion); BRD.tug0.copy(tug.pos); BRD.tugQ0.copy(tug.g.quaternion); BRD.wasDis = false;
  BRD.dockDur = clamp(tug.pos.distanceTo(_ba.copy(BRD_TUG.c).add(SHIP.position)) / 60, 3, 6); BRD.frozen = true;
  tug.st = 'docked'; tug.vel.set(0, 0, 0);
  for (const q of PIRS) if (q !== tug && pirAlive(q) && q.st !== 'disabled') { q.st = 'leave'; q.t = 0; }
  radio('pirB', 'Захваты на шлюзе. Открывай, К-12. Не откроешь — сами откроем.');
  later(2.5, () => { if (BRD.kind === 'defense' && bdActive()) radio('self', 'Они идут на абордаж. ПП под креслом. F: встать.'); });
  play('warn'); bdLog('defense'); return true;
}
// the clamps bite: the tube runs out
function bdDocked() {
  BRD.ph = 'tube'; BRD.t = 0; BRD.docked = true; BRD.alHold = true; BRD.innerK = 0;
  play('clamp'); SHAKE = Math.max(SHAKE, .8);
  bdNavPlace(); bdLootHome();
  for (const m of BRD_CREW) { m.st = 'off'; m.g.visible = false; }
  S.boarding.state = 'docked';
  // the tug's shell keeps the sun out of its rooms: it joins the sun's shadow pass while docked
  if (typeof SUNSH !== 'undefined' && SUNSH.on) { SUNSH.others = SUNSH.others.filter(o => !BRD_SHELL.includes(o)); for (const m of BRD_SHELL) m.castShadow = true; if (PIRS[0]) PIRS[0].g.castShadow = true; SUNSH.last.elements[12] += 1; }
  if (BRD.kind === 'attack') { radio('self', 'Есть стыковка. Рукав пошёл. F: встать, к шлюзу.'); bdCrewAttack(); }
  else radio('pirB', 'Ломай шлюз.');
  bdLog('docked');
}
function bdCrewPut(m, node, st, zones) {
  const n = BRD_NAV.nodes[BRD_NI[node]]; m.pos.copy(n.w); m.lastSeen.copy(n.w); m.lastSeenAt = -99; m.hp = m.hp0; m.alert = false; m.sees = false; m.retreated = false; m.path = []; m.goalN = -1; m.burst = 0; m.token = false;
  m.reloadT = 0; m.fireCd = 1; m.flinch = 0; m.fall = 0; m.st = st; m.idle = 'stand'; m.zones = zones; m.g.visible = true; m.mag = 1; m.busy = false; m.onArrive = null; m.faceYaw = undefined; m.hips.position.y = .93;
}
function bdCrewAttack() {
  const Z = ['tug', 'air'];
  bdCrewPut(BRD_MAN.bos, 'b2', 'idle', Z); BRD_MAN.bos.yaw = -Math.PI / 2;
  bdCrewPut(BRD_MAN.gvozd, 'b3', 'idle', Z); BRD_MAN.gvozd.yaw = 0;
  bdCrewPut(BRD_MAN.kryuk, 'm4', 'idle', Z); BRD_MAN.kryuk.yaw = -Math.PI / 4;
  bdCrewPut(BRD_MAN.motyl, 'u3', 'idle', Z); BRD_MAN.motyl.yaw = -Math.PI / 2 - .4;
  if (BRD.wasDis) BRD_MAN.motyl.hp = 30;   // hurt when their engines blew
  BRD.crew = BRD_CREW.slice();
}
function bdCrewDefense() {
  const Z = ['ship', 'air', 'tug'];
  bdCrewPut(BRD_MAN.bos, 'a2', 'idle', Z); bdCrewPut(BRD_MAN.kryuk, 't1', 'idle', Z); bdCrewPut(BRD_MAN.gvozd, 'u0', 'idle', Z);
  for (const m of [BRD_MAN.bos, BRD_MAN.kryuk, BRD_MAN.gvozd]) { m.yaw = -Math.PI / 2; m.busy = true; }
  BRD_MAN.kryuk.pos.z += .2; BRD_MAN.gvozd.pos.z -= .2;
  bdCrewPut(BRD_MAN.motyl, 'u2', 'idle', ['tug', 'air']); BRD_MAN.motyl.yaw = -Math.PI / 2; BRD_MAN.motyl.canYield = true;
  BRD.crew = [BRD_MAN.bos, BRD_MAN.kryuk, BRD_MAN.gvozd];
}
// the inner door is through: the captain goes for the seat, the other two for our pallets
function bdBoardersGo() {
  const B_ = BRD_MAN.bos, K_ = BRD_MAN.kryuk, G_ = BRD_MAN.gvozd;
  const go = (m, node, arrive) => { m.busy = false; if (m.st === 'idle' || m.st === 'goto') { m.st = 'goto'; fmGo(m, BRD_NI[node]); m.onArrive = arrive; } };
  go(B_, 'ck', m => { m.faceYaw = 0; if (P.mode === 'seat' && bdActive()) { radio('pirB', 'Сиди смирно, капитан. Руки с ручки.'); later(1.0, () => { if (P.mode === 'seat' && bdActive() && B_.st !== 'down' && B_.st !== 'yield') bdKo('captain'); }); } else fmAlert(m, 'hear'); });
  B_.walk = 2.8;
  go(K_, 'hP1', m => { m.idle = 'rig'; m.faceYaw = Math.PI; });
  go(G_, 'hP2', m => { m.idle = 'rig'; m.faceYaw = Math.PI; });
  radio('pirK', 'Дверь прошли! Боцман — в рубку, мы к платформам.');
  bdLog('boarders in');
}
function bdStand() {
  if (!bdActive() || P.mode !== 'seat' || BRD.ph === 'offer' || BRD.ph === 'dock' || BRD.ph === 'ko' || BRD.ph === 'undock') return false;
  footEnter(SHIP.localToWorld(_ba.set(0, 1.25, -12.5).add(CK_OFF)), Math.PI, -.05);
  if (BRD.kind === 'defense' && FOOT.shots === 0) say('ПП-7 из-под кресла. ЛКМ огонь, ПКМ прицел, R перезарядка, Tab браслет');
  BRD.kctx = false; return true;
}
function bdSit() {
  if (!FOOT.on || FOOT.down) return false;
  if (bdS(P.pos).distanceTo(_bb.set(0, 1.25, -13.2).add(CK_OFF)) > 1.9) return false;
  footExit(); P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = SEAT_REST; SEATMOVE.from.copy(camera.position); SEATMOVE.q.copy(camera.quaternion); SEATMOVE.t = 0; play('seat');
  if (BRD.docked && (BRD.ph === 'clear' || BRD.ph === 'fight' || BRD.ph === 'tube' || BRD.ph === 'cut')) {
    const aboard = BRD_CREW.some(m => (m.st === 'fight' || m.st === 'idle' || m.st === 'goto') && bdL(m.pos).x > -5.6);
    if (aboard) { say('На борту чужие: отстыковаться нельзя'); play('deny'); return true; }
    if (BRD.kind === 'attack' && BRD.ph !== 'clear' && BRD_CREW.some(m => m.st === 'fight' || m.st === 'idle')) radio('self', 'Ухожу. Пусть дальше сами.');
    bdUndock();
  }
  return true;
}
function bdUndock() {
  BRD.ph = 'undock'; BRD.t = 0; BRD.innerK = Math.min(BRD.innerK, 1);
  if (typeof AL !== 'undefined' && AL.st === 'out') bdCycle();
  radio('self', 'Отстыковка. Рукав убираю.');
  S.boarding.state = 'undocking'; bdLog('undock');
}
function bdFinish() {
  for (const l of LOOT) if (l.where === 'moving') bdLootIn(l);   // a sled still on its way when the tube comes in lands now
  BRD.ph = 'done'; BRD.docked = false; BRD.alHold = false; BRD.frozen = false; BRD.tube = 0; BRD.innerK = 0; BRD_INT.visible = false;
  BRD.tubeG.scale.x = .02;
  for (const m of BRD_CREW) { m.st = 'off'; m.g.visible = false; }
  for (const l of BRD.lights) l.intensity = 0;
  const tug = PIRS[0];
  if (tug && tug.st === 'docked') {
    if (BRD.wasDis && BRD.kind === 'attack') { tug.st = 'disabled'; tug.spin.set(.02, .03, .01); tug.vel.set(-6, 0, 0).applyQuaternion(SHIP.quaternion); }
    else { tug.st = 'leave'; tug.t = 0; tug.fwd.set(-1, 0, 0); tug.vel.set(-20, 0, 0); }
    tug.g.visible = true;
  }
  if (typeof SUNSH !== 'undefined' && SUNSH.on) { for (const m of BRD_SHELL) m.castShadow = false; SUNSH.last.elements[12] += 1; }
  if (S.boarding) { S.boarding.state = 'done'; S.boarding.result = S.boarding.result || (BRD.kind === 'attack' ? 'looted' : 'repelled'); }
  FOOT.nav = null; bdLog('done');
}
// who is still in it: the boarding party, and anyone else of theirs who joined the shooting
function bdCrewLeft() { return FOOT.men.filter(m => BRD.crew.includes(m) ? (m.st === 'fight' || m.st === 'idle' || m.st === 'goto') : m.st === 'fight').length; }
function bdEvent(kind, m) {
  if (kind === 'ko') return bdKo('shot');
  if ((kind === 'down' || kind === 'yield') && BRD.ph === 'fight' && !bdCrewLeft()) bdClear();
}
function bdClear() {
  BRD.ph = 'clear'; BRD.t = 0;
  if (BRD.kind === 'attack') {
    S.boarding.state = 'clear'; radio('self', 'Чисто. На «Жадном» больше никого.');
    later(1.5, () => say('E по ящику: магнитная метка, ящик сам пойдёт в наш трюм. Потом в кресло: отстыковка'));
  } else {
    S.boarding.state = 'repelled'; S.boarding.result = 'repelled';
    WEAR.push({ t: now, mod: 'boarding', dmg: 0, h: 1, src: 'абордаж отбит: ' + BRD.crew.filter(m => m.st === 'down').length + ' лежат, ' + BRD.crew.filter(m => m.st === 'yield').length + ' сдались' });
    cmbEnd('repelled');
    later(2, () => say('Их буксир ещё на шлюзе: там их добыча. E по ящику — в наш трюм. Потом в кресло: отстыковка'));
  }
  bdLog('clear');
}
// knocked out: the screen goes black, they take part of the cargo (a pallet if two are aboard, else the loot, else money),
// you wake in the seat. No death screen: the run goes on, later and poorer.
function bdKo(why) {
  if (BRD.ph === 'ko' || !bdActive()) return;
  BRD.ph = 'ko'; BRD.koT = 0; BRD.ko = { why, what: '' }; FOOT.down = true; FOOT.fire = false;
  if (why === 'captain') play('thud');
  bdLog('ko ' + why);
}
function bdKoApply() {
  const inHold = PAL.filter(p => p.where === 'hold'), ours = LOOT.filter(l => l.where === 'hold' || l.where === 'moving');
  let what;
  if (inHold.length >= 2) { const p = inHold[inHold.length - 1]; if (p.g.parent) p.g.parent.remove(p.g); p.where = 'taken'; p.slot = -1; what = 'платформу ' + p.cs.map(c => c.id).join(', '); }
  else if (ours.length) { for (const l of ours) { l.where = 'taken'; l.g.visible = false; const e = S.loot.find(q => q.id === l.id); if (e) e.lost = now; } what = 'добычу с «Жадного»: ' + ours.length + ' шт.'; }
  else { const k = Math.min(250, Math.max(0, S.wallet || 0)); S.wallet = (S.wallet || 0) - k; what = k + ' кр со счёта'; }
  BRD.ko.what = what;
  WEAR.push({ t: now, mod: 'cargo', dmg: 0, h: 1, src: 'абордаж: оглушили, забрали ' + what });
  S.tAccept -= 180;   // three minutes lost on the clock of the run
  if (S.boarding) { S.boarding.state = 'ko'; S.boarding.result = 'ko'; S.boarding.lost = what; }
  // they go back to their tug and leave; the tube comes in, the lock shuts; you are put back in the seat
  for (const m of BRD_CREW) { m.st = 'off'; m.g.visible = false; }
  BRD.tube = 0; BRD.tubeG.scale.x = .02; BRD.innerK = 0; BRD.docked = false;
  if (typeof AL !== 'undefined') { AL.st = 'in'; AL.t = 0; AL.p = 101; if (SH.al) SH.al.outer.k = 0; }
  const tug = PIRS[0]; if (tug && pirAlive(tug)) { tug.st = 'leave'; tug.t = 0; tug.fwd.set(-1, 0, 0); tug.vel.set(-20, 0, 0); tug.g.visible = true; }
  footExit(); FOOT.down = false; P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = SEAT_REST; SEATMOVE.t = 1;
  FOOT.hp = 60; FOOT.armor = Math.max(FOOT.armor, 10);
  if (BRD.kind === 'defense') cmbEnd('lose'); else { CMB.ph = 'over'; CMB.overT = 0; }
  radio('pirB', 'Берём ' + what + ' и уходим. Живи, К-12.');
  bdLog('ko-apply ' + what);
}

// ---------- using things with E: a crate gets a mag tag, a magazine off a pirate, the seat ----------
function bdUse() {
  if (!FOOT.on || FOOT.down) return false;
  const fw = _ba.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  if (BRD.ph === 'clear' || (BRD.kind === 'defense' && BRD.ph === 'done')) {
    let best = null, bd = 1.9;
    for (const l of LOOT) { if (l.where !== 'tug') continue; const p = l.g.getWorldPosition(_bb); const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); const dot = ((p.x - P.pos.x) * fw.x + (p.z - P.pos.z) * fw.z) / Math.max(d, 1e-3); if (d < bd && (dot > .2 || d < 1.1)) { bd = d; best = l; } }
    if (best) return bdTag(best);
  }
  for (const m of BRD_CREW) if (m.st === 'down' && m.mag && m.pos.distanceTo(P.pos) < 1.6) { m.mag = 0; FOOT.mags++; play('locker'); say('Магазин с пирата: ' + FOOT.mags + ' запасных'); return true; }
  if (bdS(P.pos).distanceTo(_bb.set(0, 1.25, -13.2).add(CK_OFF)) < 1.9) return bdSit();
  if (BRD.ph === 'fight' && LOOT.some(l => l.where === 'tug' && l.g.getWorldPosition(_bb).distanceTo(P.pos) < 1.9)) { say('Сначала зачистить буксир'); play('deny'); }
  return false;
}
function bdTag(l) {
  const used = LOOT.filter(q => q.where === 'hold' || q.where === 'moving').map(q => q.slot);
  const slot = LOOT_SPOTS.findIndex((s, i) => !used.includes(i)); if (slot < 0) { say('В трюме нет места'); return false; }
  const p = l.g.getWorldPosition(_bb), from = fmNear(p, ['tug']), path = fmPath(from, BRD_NI.h0) || [];
  const sp = LOOT_SPOTS[slot];
  // the sled's path, in BRD_INT's frame (the airlock's): the graph's nodes, then the spot in the hold
  l.path = path.map(i => BRD_NAV.nodes[i].l.clone()).concat([V(sp[0] * .6, LOOT_Y + .01, sp[1]), V(sp[0], LOOT_Y + sp[2], sp[1])]).map(q => q.sub(AL_OFF)); l.pi = 0;
  l.where = 'moving'; l.slot = slot; l.g.position.y = 1.24 + .12;
  play('mag'); say('Метка на «' + l.name + '»: пошёл в трюм К-12'); bdLog('tag ' + l.id);
  return true;
}
function bdLootTick(dt) {
  for (const l of LOOT) {
    if (l.where !== 'moving' || !l.path) continue;
    const g = l.g, tgt = l.path[l.pi];
    if (!tgt) continue;
    const dx = tgt.x - g.position.x, dz = tgt.z - g.position.z, d = Math.hypot(dx, dz), sp = 2.4 * dt;
    g.position.y = lerp(g.position.y, (l.pi === l.path.length - 1 ? tgt.y : tgt.y - .01) + .12 + Math.sin(now * 3 + l.at[0]) * .02, 1 - Math.exp(-dt * 4));
    if (d < sp + .02) { g.position.x = tgt.x; g.position.z = tgt.z; if (++l.pi >= l.path.length) bdLootIn(l); }
    else { g.position.x += dx / d * sp; g.position.z += dz / d * sp; g.rotation.y = lerp(g.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 3)); }
  }
}
function bdLootIn(l) {
  const sp = LOOT_SPOTS[l.slot];
  SHIP.add(l.g); l.g.position.set(sp[0], LOOT_Y + sp[2], sp[1]); l.g.rotation.set(0, 0, 0);
  l.where = 'hold'; l.path = null;
  S.loot.push({ id: l.id, name: l.name, kind: l.kind, src: '«Жадный»', t: +now.toFixed(1), value: l.value, slot: l.slot });
  play('clunk', SHIP.localToWorld(_bb.set(sp[0], LOOT_Y + .4, sp[1])));
  say(l.name + ': в трюме К-12'); bdLog('in ' + l.id);
}

// ---------- every frame, from the end of combatFrame (06j) ----------
function boardFrame(dt) {
  if (!BRD.ph) return;
  if (BRD.ph === 'done') { footFxTick(dt); return; }
  BRD.t += dt;
  const tug = PIRS[0];
  if (BRD.ph === 'offer') {
    if (BRD.t > BRD.offerT) bdDecline('time');
    return;
  }
  // the freighter held still and level; the tug's pose follows the phase
  if (BRD.frozen) {
    SH.vel.set(0, 0, 0); if (SH.ang) SH.ang.set(0, 0, 0); STICK.x = STICK.y = 0; FIRE.down = false; K.KeyW = K.KeyS = false;
    if (S.interdict) S.interdict.charge = 0;
    SHIP.position.copy(BRD.O);
    const k = BRD.ph === 'dock' ? smooth(clamp(BRD.t / BRD.dockDur, 0, 1)) : 1;
    SHIP.quaternion.slerpQuaternions(BRD.Q0, _bq.identity(), k); SHIP.updateMatrixWorld();
    if (tug && (tug.st === 'docked')) {
      _ba.copy(BRD_TUG.c).add(SHIP.position);
      if (BRD.ph === 'dock') { tug.pos.lerpVectors(BRD.tug0, _ba, k); tug.g.quaternion.slerpQuaternions(BRD.tugQ0, BRD_TUG.q, k); }
      else if (BRD.ph === 'undock' && BRD.t > 2.5) { tug.pos.copy(_ba).x -= (BRD.t - 2.5) * 2; }
      else { tug.pos.copy(_ba); tug.g.quaternion.copy(BRD_TUG.q); }
      tug.vel.set(0, 0, 0); for (const e of tug.eng) e.visible = BRD.ph === 'dock';
    }
    if (P.mode === 'seat') placeCamera(0);
  }
  BRD_INT.position.copy(SHIP.position).add(AL_OFF); BRD_INT.quaternion.identity();
  BRD_INT.visible = BRD.docked || BRD.ph === 'undock';
  if (BRD.ph === 'dock' && BRD.t >= BRD.dockDur) bdDocked();
  else if (BRD.ph === 'tube') {
    BRD.tube = clamp(BRD.t / 1.6, 0, 1);
    if (BRD.t > 1.6 && !BRD.cycled) { BRD.cycled = true; bdCycle(); if (BRD.kind === 'defense') radio('pirK', 'Замок шлюза ломаю, сейчас сбросит.'); }
    if (BRD.cycled && bdLockOut()) {
      BRD.cycled = false;
      if (BRD.kind === 'attack') { BRD.ph = 'fight'; BRD.t = 0; S.boarding.state = 'fight'; BRD.tugHatch = 0; }
      else { BRD.ph = 'cut'; BRD.t = 0; BRD.cutT = 0; bdCrewDefense(); S.boarding.state = 'cut'; radio('pirB', 'Режь дверь.'); }
    }
  } else if (BRD.ph === 'cut') {
    BRD.cutT += dt;
    if (Math.random() < dt * 14) { const p = bdW(-1.0, 1.6 + Math.random() * 1.4, BRD_ALZ - .5 + Math.random()); footPuff(p, 0xffd27a, .18, .12); if (Math.random() < .3) footSfx('cut', p); }
    if (BRD.cutT > 3.5) { BRD.ph = 'fight'; BRD.t = 0; S.boarding.state = 'fight'; bdBoardersGo(); play('door', bdW(-.8, 2.2, BRD_ALZ)); }
  } else if (BRD.ph === 'undock') {
    const hatchShut = !SH.al || (SH.al.outer.k || 0) < .05;
    if (hatchShut) BRD.tube = Math.max(0, BRD.tube - dt / 1.4);
    if (BRD.tube <= 0 && BRD.t > 2) { BRD.docked = false; if (BRD.t > 3.2) bdFinish(); }
  }
  BRD.tubeG.scale.x = Math.max(.02, BRD.tube);
  // the tug's own hatch: open while the tube is on (they are not going anywhere)
  BRD.tugHatch = clamp(BRD.tugHatch + ((BRD.tube > .98 && bdLockOut() && BRD.ph !== 'undock') ? 1 : -1) * dt / .9, 0, 1);
  BRD.hatchG.position.z = -6.175 + smooth(BRD.tugHatch) * 1.18;
  BRD.lit = clamp(BRD.lit + (BRD_INT.visible ? 1 : -1) * dt, 0, 1);
  for (const l of BRD.lights) l.intensity = l.userData.k * BRD.lit * (l.color.r > .9 && l.color.g < .4 ? .7 + .3 * Math.sin(now * 5) : 1);
  // the ship's doors and the inner airlock door: open for you on foot, for a pirate, for a crate on its sled
  const near = (x, z, r) => { const pts = []; if (FOOT.on) pts.push(P.pos); for (const m of BRD_CREW) if (m.st !== 'off' && m.st !== 'down') pts.push(m.pos); for (const l of LOOT) if (l.where === 'moving') pts.push(l.g.position.clone().add(BRD_INT.position));
    return pts.some(p => { const l = bdL(p); return Math.abs(l.x - x) < r && Math.abs(l.z - z) < 2.3; }); };
  SH.doors.forEach((d, i) => {
    const want = near(0, d.z, 1.7) ? 1 : 0;
    if (want !== (d.bdWant || 0)) { d.bdWant = want; if (want || d.open > .02) play('door', SHIP.localToWorld(_bb.set(0, 1.6, d.z))); }
    // lifeTick (06b) opens doors for P.mode 'walk' only and runs before this: the door keeps its own state here
    if (FOOT.on || BRD.crew.some(m => m.st !== 'off')) { d.bdK = clamp((d.bdK === undefined ? d.open : d.bdK) + (want ? 1 : -1) * dt * 2.6, 0, 1); d.open = d.bdK; const k = smooth(d.open); for (const l of d.leaves) l.position.x = l.userData.s * .74 * k; }
    else d.bdK = undefined;
  });
  { const allow = BRD.alHold && bdLockOut() && BRD.tube > .98 && BRD.ph !== 'cut' && BRD.ph !== 'undock' && BRD.ph !== 'ko';
    const want = allow && near(-.8, BRD_ALZ, 2.8) ? 1 : 0;
    if (want !== (BRD.innerW || 0)) { BRD.innerW = want; play('door', bdW(-.8, 2.2, BRD_ALZ)); }
    BRD.innerK = clamp(BRD.innerK + (want ? 1 : -1) * dt * 2.4, 0, 1); }
  // the world, you, them
  FOOT.W = bdWorld();
  if (BRD.ph === 'ko') bdKoTick(dt);
  else {
    if (FOOT.on) footTick(dt);
    footMenTick(dt);
    if (BRD.kind === 'defense' && BRD.ph === 'clear') { const mo = BRD_MAN.motyl; if (mo.st === 'idle' && fmSee(mo)) fmYield(mo); }
    if (BRD.kind === 'attack' && BRD.ph === 'fight' && FOOT.on && bdL(P.pos).x < -6.2) for (const m of BRD_CREW) if (m.st === 'idle' && m.pos.distanceTo(P.pos) < 9 && fmSee(m)) fmAlert(m, 'spot');
  }
  for (const m of BRD_CREW) { const l = bdS(m.pos); m.lx = l.x; m.lz = l.z; }   // for the bracelet's plan, ship frame
  bdLootTick(dt);
  footFxTick(dt);
  // the tug's outside is not drawn while you look from the lock, the tube or its inside (its hull would close the hatch)
  if (tug) { const c = bdL(camera.position); tug.g.visible = !(BRD.docked && c.x < .9 && c.z > -17.5 && c.z < -1.8 && (c.x < -.5 || Math.abs(c.z - BRD_ALZ) < 1.6)) && tug.st !== 'gone'; }
  // the hands, the screen
  // nothing from the seat or the old hands while the gun is up (the cup is a camera child)
  { const k = FOOT.on ? 1e-4 : 1; if (FOOT.on) FOCUS = null; CUPH.scale.setScalar(k); }
  FOOT.prompt = bdPrompt();
  if (!TEST) {
    $('charge').style.display = bdActive() ? 'none' : '';
    if (FOOT.on && hud.mode === 'foot' && !BRD.kctx) { BRD.kctx = true; $('kctx').innerHTML = '<b>WASD</b> идти <b>Shift</b> бегом <b>ЛКМ</b> огонь <b>ПКМ</b> прицел <b>R</b> перезарядка <b>E</b> взять, кресло <b>Tab</b> браслет'; }
    footHud(dt);
  }
}
function bdKoTick(dt) {
  BRD.koT += dt;
  FOOT.black = clamp(BRD.koT < 3.5 ? BRD.koT / 1.2 : 1 - (BRD.koT - 3.5) / 1.5, 0, 1);
  FOOT.blackTxt = BRD.koT > 1.4 && BRD.koT < 3.6 ? '…' : '';
  if (BRD.koT > 1.5 && !BRD.ko.applied) { BRD.ko.applied = true; bdKoApply(); }
  if (BRD.koT > 3.5 && !BRD.ko.woke) { BRD.ko.woke = true; radio('self', 'Очнулся в кресле. Голова гудит. Их буксир уходит. Забрали ' + BRD.ko.what + '.'); say('Оглушили. Пираты забрали ' + BRD.ko.what + '. Рейс продолжается'); }
  if (BRD.koT > 5) { FOOT.black = 0; FOOT.blackTxt = ''; bdFinish(); if (S.boarding) S.boarding.result = 'ko'; }
  if (BRD.koT < 1.5) { FOOT.trauma = .5; if (FOOT.on) footCamera(dt); }
}
function bdPrompt() {
  if (!FOOT.on || FOOT.down) return '';
  if (BRD.ph === 'clear' || (BRD.kind === 'defense' && BRD.ph === 'done')) for (const l of LOOT) if (l.where === 'tug' && l.g.getWorldPosition(_bb).distanceTo(P.pos) < 1.9) return 'E: магнитная метка, в трюм К-12';
  for (const m of BRD_CREW) if (m.st === 'down' && m.mag && m.pos.distanceTo(P.pos) < 1.6) return 'E: снять магазин';
  if (bdS(P.pos).distanceTo(_bb.set(0, 1.25, -13.2).add(CK_OFF)) < 1.9) return BRD.docked ? 'E: в кресло, отстыковка' : 'E: в кресло';
  return '';
}

// ---------- the task line, the hologram, the wristband plan ----------
function bdObjective() {
  if (!bdActive()) return null;
  const s = 'перехват · абордаж', n = bdCrewLeft(), seat = SHIP.localToWorld(BRD_SEAT.clone().setY(BRD_SEAT.y + .75)), lock = SHIP.localToWorld(V(-2.0, 2.2, BRD_ALZ).add(AL_OFF));
  const lootLeft = LOOT.filter(l => l.where === 'tug'), nearL = lootLeft[0] ? lootLeft[0].g.getWorldPosition(V()).add(V(0, 1, 0)) : null;
  if (BRD.ph === 'offer') return { s, t: '«Жадный» сдался. K: стыковка', i: 'Забрать то, что они награбили. Через ' + Math.max(0, Math.ceil(BRD.offerT - BRD.t)) + ' с коридор вернётся', at: PIRS[0].pos };
  if (BRD.ph === 'ko') return { s, t: 'Оглушили', i: '', at: null };
  if (BRD.ph === 'dock') return { s, t: BRD.kind === 'attack' ? 'Стыковка с «Жадным»' : 'Пираты стыкуются к шлюзу', i: BRD.kind === 'attack' ? 'Захваты на шлюз 1' : 'Двигатель выбит. Готовься встречать', at: null };
  if (BRD.ph === 'undock') return { s, t: 'Отстыковка', i: 'Рукав убирается, коридор сейчас вернётся', at: null };
  if (BRD.ph === 'clear') {
    if (lootLeft.length) return { s, t: 'Добыча: ' + lootLeft.length + ' в их трюме', i: 'E по ящику: метка, сам пойдёт в трюм К-12. Или в кресло: отстыковка', at: FOOT.on ? nearL : null };
    return { s, t: 'В кресло: отстыковка', i: P.mode === 'seat' ? 'E у кресла' : 'E у кресла. В трюме: ' + LOOT.filter(l => l.where === 'hold').length + ' с «Жадного»', at: P.mode === 'seat' ? null : seat };
  }
  if (BRD.kind === 'attack') {
    if (P.mode === 'seat') return { s, t: 'F: встать, к шлюзу 1', i: BRD.ph === 'tube' ? 'Рукав выдвигается, шлюз выравнивает давление' : 'Шлюз по левому борту, в середине коридора', at: null };
    if (bdL(P.pos).x > -5.6) return { s, t: 'Через шлюз на «Жадный»', i: 'ЛКМ огонь, ПКМ прицел, R перезарядка, Tab браслет', at: lock };
    return { s, t: 'Зачистить «Жадный»: на борту ' + n, i: 'Трюм, камбуз, мостик. Раненые отходят — не дай им перегруппироваться', at: null };
  }
  if (P.mode === 'seat') return { s, t: 'Абордаж! F: встать', i: BRD.ph === 'fight' ? 'Они уже в корабле' : 'Режут внутреннюю дверь шлюза', at: null };
  if (BRD.ph === 'fight') return { s, t: 'Выбить абордажников: ' + n, i: 'Двое у платформ в трюме, Боцман идёт в рубку', at: null };
  return { s, t: 'Держать шлюз', i: 'Режут внутреннюю дверь. ЛКМ огонь, ПКМ прицел', at: lock };
}
function bdHolo() {
  if (!bdActive()) return null;
  if (BRD.ph === 'offer') return { s: '«ЖАДНЫЙ» СДАЛСЯ · K: СТЫКОВКА · ' + Math.max(0, Math.ceil(BRD.offerT - BRD.t)) + ' с', col: '#7fd8a0' };
  if (BRD.kind === 'defense') return { s: 'АБОРДАЖ · ШЛЮЗ 1 · F: ВСТАТЬ', col: '#ff7a5c' };
  return { s: BRD.ph === 'dock' ? 'СТЫКОВКА · ШЛЮЗ 1' : 'СТЫКОВКА ЕСТЬ · F: ВСТАТЬ', col: '#7fd8a0' };
}
function bdPlan() {
  if (!bdActive() && BRD.ph !== 'done') return null;
  const inTug = bdL(P.pos).x < -5.6, l = bdS(P.pos), o = AL_OFF;   // the plan is drawn in the ship's frame
  let ship = { name: 'К-12 · рубка, коридор, шлюз, трюм', x0: -4, x1: 4, z0: -16, z1: 12, rooms: [[-2.6, -16, 2.6, -11.5], [-.75, -11.5, .75, -2.2], [-3.3, -7.25, -.86, -5.12], [-3.3, -2.2, 3.3, 11.8]] };
  if (V2ON) {   // v2: the deck you are on, its rooms from 02s6 (and the lock on the lower deck)
    const up = l.y > (V2.D.low + V2.D.up) / 2, R = V2.R, rs = Object.values(R).filter(r => (r.y0 > 5) === up);
    ship = { name: up ? 'К-12 · верхняя палуба: мостик, каюты, машинное' : 'К-12 · нижняя палуба: шлюз, отсеки, трюм', x0: -6, x1: 6, z0: -49, z1: 35,
      rooms: rs.map(r => [-r.w, r.z0, r.w, r.z1]).concat(up ? [] : [[-3.48 + o.x, -7.25 + o.z, -.86 + o.x, -5.12 + o.z]]) };
  }
  const tugP = { name: '«Жадный» · трюм, камбуз, мостик', x0: -14 + o.x, x1: -3 + o.x, z0: -17.5 + o.z, z1: -1.5 + o.z, rooms: [[-13.3, -8.3, -5.9, -2.4], [-13.3, -13.1, -5.9, -8.3], [-13.3, -16.9, -5.9, -13.1], [-5.9, -6.75, -3.75, -5.6]].map(r => [r[0] + o.x, r[1] + o.z, r[2] + o.x, r[3] + o.z]) };
  const p = inTug ? tugP : ship;
  return Object.assign({}, p, { mx: l.x, mz: l.z, loot: LOOT.filter(q => q.where === 'tug').map(q => ({ x: q.at[0] + o.x, z: q.at[1] + o.z })).filter(q => inTug) });
}
function bdLootLine() { const n = LOOT.filter(l => l.where === 'hold').length; return n ? 'ДОБЫЧА В ТРЮМЕ: ' + n + ' из ' + LOOT.length : ''; }

// ---------- input (the page); the headless bot is in window.__boarding ----------
if (!TEST) {
  document.addEventListener('keydown', e => {
    if (!started || S.ended) return;
    if (e.code === 'KeyK' && BRD.ph === 'offer' && !e.repeat) { bdAccept(); return; }
    if (FOOT.on) {
      if (['KeyE', 'KeyR', 'KeyF', 'Tab', 'KeyG'].includes(e.code)) {
        e.preventDefault(); e.stopPropagation();
        if (e.repeat) return;
        if (e.code === 'KeyE') { if (!FOOT.wristOn) bdUse(); }
        else if (e.code === 'KeyR') footReload();
        else if (e.code === 'Tab') wristToggle();   // the one wristband of the game (06n)
        else if (e.code === 'KeyF') bdSit();
      }
    } else if (e.code === 'KeyF' && P.mode === 'seat' && bdActive() && !e.repeat) { if (bdStand()) { e.preventDefault(); e.stopPropagation(); } }
  }, true);
  addEventListener('mousedown', e => {
    if (!FOOT.on || !locked) return;
    if (e.button === 0) { if (!wristClick()) FOOT.fire = true; } else if (e.button === 2 && !FOOT.wristOn) FOOT.adsWant = true;   // with the band up the left button presses on it (06n)
    e.preventDefault(); e.stopPropagation();
  }, true);
  addEventListener('mouseup', e => { if (e.button === 0) FOOT.fire = false; else if (e.button === 2) FOOT.adsWant = false; }, true);
}

// ---------- checkpoints: ?start=board-win / board-lose ----------
function boardCheckpoint(cp) {
  if (!S.cor) return;
  startInterdict();
  const tug = PIRS[0], R = S.interdict.right, F = S.interdict.dir;
  if (cp === 'board-win') {
    tug.pos.copy(SHIP.position).addScaledVector(R, -140).addScaledVector(F, 60);
    for (const p of PIRS) if (p !== tug) p.pos.addScaledVector(F, 1);
    CMB.ph = 'fight'; CMB.fight0 = CMB.t;
    pirDisable(PIRS[1]);
    if (BRD.ph === 'offer') { bdAccept(); BRD.dockDur = .05; }
  } else {
    tug.pos.copy(SHIP.position).addScaledVector(R, -60);
    CMB.ph = 'fight'; CMB.fight0 = CMB.t;
    const e = MODS.engine; WEAR.push({ t: now, mod: 'engine', dmg: e.hp * e.h, h: 0, src: 'этап: двигатель выбит' }); e.h = 0;
    cmbLose(); BRD.dockDur = .05;
  }
}

// ---------- tests and the debug hook: window.__boarding (like window.__combat) ----------
function bdState() {
  return {
    ph: BRD.ph, kind: BRD.kind, t: +BRD.t.toFixed(2), docked: BRD.docked, tube: +BRD.tube.toFixed(2), inner: +BRD.innerK.toFixed(2), mode: P.mode,
    al: typeof AL !== 'undefined' ? AL.st : null, foot: { on: FOOT.on, hp: Math.round(FOOT.hp), armor: Math.round(FOOT.armor), ammo: FOOT.ammo, mags: FOOT.mags, shots: FOOT.shots, hits: FOOT.hits, kills: FOOT.kills, taken: Math.round(FOOT.taken) },
    where: (() => { if (!FOOT.on) return P.mode; const l = bdL(P.pos); return l.x < -5.9 ? 'tug' : l.x < -3.3 ? 'tube' : 'ship'; })(),
    crew: BRD_CREW.map(m => ({ name: m.name, st: m.st, hp: Math.round(m.hp), x: +m.lx.toFixed(1), z: +m.lz.toFixed(1), visible: m.g.visible })),
    loot: LOOT.map(l => ({ id: l.id, where: l.where })), lootLog: S.loot.slice(), boarding: S.boarding ? Object.assign({}, S.boarding) : null,
    combat: CMB.ph, outcome: CMB.outcome, interdict: !!S.interdict, cor: S.cor ? S.cor.ph : null, ended: !!S.ended, log: BRD.log.slice(-12),
  };
}
// the bot: stands up, walks the nav graph to the nearest pirate it knows of, aims at the chest and fires; then tags the loot and sits
const BOT = { path: [], goal: null, aimT: 0, prog: 0, last: null };
function bdBot(o, dt) {
  if (BRD.ph === 'offer') { bdAccept(); return; }
  if (!bdActive() || BRD.ph === 'ko' || BRD.ph === 'undock') { FOOT.bot = null; return; }
  if (P.mode === 'seat') {
    const need = BRD.docked && (BRD.ph !== 'tube' || BRD.kind === 'defense');
    if (need) bdStand();
    return;
  }
  if (!FOOT.on || FOOT.down) return;
  const inp = FOOT.bot = { f: 0, s: 0, run: false };
  // a pirate in sight: turn to the chest, aim down the sight past 6 m, fire when on target
  let tgt = null, td = 1e9;
  for (const m of BRD_CREW) {
    if (m.st !== 'fight' && m.st !== 'idle' && m.st !== 'goto') continue;
    const e = _ba.set(P.pos.x, P.pos.y + EYE, P.pos.z), c = _bb.set(m.pos.x, m.pos.y + 1.25, m.pos.z), d = e.distanceTo(c);
    const dir = _bc.copy(c).sub(e).divideScalar(d);
    if (d < 28 && footRay(e, dir, d) >= d - .05 && d < td) { td = d; tgt = m; }
  }
  FOOT.fire = false; FOOT.adsWant = false;
  if (tgt) {
    const e = _ba.set(P.pos.x, P.pos.y + EYE, P.pos.z), c = _bb.set(tgt.pos.x, tgt.pos.y + 1.22, tgt.pos.z), dx = c.x - e.x, dz = c.z - e.z;
    const wy = Math.atan2(-dx, -dz), wp = Math.atan2(c.y - e.y, Math.hypot(dx, dz));
    const dy = fWrap(wy - P.yaw), dp = wp - P.pitch;
    P.yaw += clamp(dy, -7 * dt, 7 * dt); P.pitch += clamp(dp, -5 * dt, 5 * dt);
    FOOT.adsWant = td > 6;
    if (Math.abs(dy) < .05 && Math.abs(dp) < .06) FOOT.fire = o.fire !== false;
    if (td > 9) inp.f = .4;
    return;
  }
  if (FOOT.ammo < 10 && FOOT.mags > 0) footReload();
  // where to go: a pirate we know of, or the loot, or the seat
  let goalP = null, use = false;
  const live = BRD_CREW.filter(m => m.st === 'fight' || m.st === 'idle' || m.st === 'goto');
  const reach = m => BRD.kind === 'defense' || m.zones.includes('tug');
  const m0 = live.filter(reach).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0];
  if (m0 && (BRD.ph === 'fight' || BRD.ph === 'cut' || BRD.ph === 'tube')) goalP = BRD.ph === 'fight' ? m0.pos : SHIP.localToWorld(_bc.set(-.2, 1.25, -7.4));
  else if (BRD.ph === 'clear' || (BRD.kind === 'defense' && BRD.ph === 'done')) {
    const l = LOOT.filter(q => q.where === 'tug').sort((a, b) => a.g.getWorldPosition(_ba).distanceTo(P.pos) - b.g.getWorldPosition(_bb).distanceTo(P.pos))[0];
    if (l && o.loot !== false) { goalP = l.g.getWorldPosition(V()); use = true; }
    else { goalP = SHIP.localToWorld(V(0, 1.25, -13.0).add(CK_OFF)); use = true; }
  }
  if (!goalP) return;
  const dGoal = Math.hypot(goalP.x - P.pos.x, goalP.z - P.pos.z);
  if (use && dGoal < 1.5) { P.yaw = Math.atan2(-(goalP.x - P.pos.x), -(goalP.z - P.pos.z)); if ((BOT.aimT -= dt) <= 0) { BOT.aimT = .3; bdUse(); } return; }
  // a new route only when the goal moved, the route ran out or we have not got anywhere for two seconds
  BOT.prog = (BOT.prog || 0) + dt; if (!BOT.last || P.pos.distanceTo(BOT.last) > .6) { BOT.last = P.pos.clone(); BOT.prog = 0; }
  if (!BOT.path.length || !BOT.goal || BOT.goal.distanceTo(goalP) > 1 || BOT.prog > 2) {
    BOT.goal = goalP.clone(); BOT.prog = 0; BOT.last = P.pos.clone(); const a = fmNear(P.pos, null), b = fmNear(goalP, null);
    BOT.path = a >= 0 && b >= 0 ? (fmPath(a, b) || []).map(i => BRD_NAV.nodes[i].w) : [];
    BOT.path.push(goalP.clone());
    while (BOT.path.length > 2 && fmClear(P.pos, BOT.path[1])) BOT.path.shift();   // cut corners the way a person would
  }
  while (BOT.path.length && Math.hypot(BOT.path[0].x - P.pos.x, BOT.path[0].z - P.pos.z) < .35) BOT.path.shift();
  const wpt = BOT.path[0]; if (!wpt) return;
  const wy = Math.atan2(-(wpt.x - P.pos.x), -(wpt.z - P.pos.z)), dy = fWrap(wy - P.yaw);
  P.yaw = fWrap(P.yaw + clamp(dy, -8 * dt, 8 * dt)); P.pitch = lerp(P.pitch, -.05, 1 - Math.exp(-dt * 4));
  inp.f = Math.abs(dy) < .7 ? 1 : .2;
}
if (typeof window !== 'undefined') window.__boarding = {
  state: bdState, BRD, FOOT, LOOT, CREW: BRD_CREW, NAV: BRD_NAV,
  accept: () => bdAccept(), stand: () => bdStand(), sit: () => bdSit(), use: () => bdUse(), decline: () => bdDecline('key'),
  world: () => bdWorld(), checkpoint: cp => boardCheckpoint(cp), alert: (m, why, from) => fmAlert(m, why, from), now: () => now,
  // the walk world at a point of the freighter's frame: floor height (null: none) and whether a body of 28 cm fits there
  probe(x, z) { const W = bdWorld(), p = bdW(x, 1.25, z), h = floorAt(W, p.x, p.z, p.y); return { floor: h === null ? null : +(h - SHIP.position.y).toFixed(2), blocked: h !== null && blockedAt(W, p.x, p.z, h) }; },
  bot: BOT,
  // simulate(seconds, {pilot: true (the bot plays), fire: false (the bot never shoots), loot: false}) at 60 Hz
  simulate(sec = 10, o = {}) {
    const opts = Object.assign({ pilot: true, fire: true }, o), n = Math.round(sec * 60);
    try {
      for (let i = 0; i < n; i++) { if (opts.pilot) bdBot(opts, 1 / 60); else FOOT.bot = FOOT.on ? { f: 0, s: 0, run: false } : null; tick(1 / 60); }
    } finally { FOOT.bot = null; FOOT.fire = false; FOOT.adsWant = false; }
    return bdState();
  },
};
// ================= wave 2: the ship inside — light groups, the airlock cycle, the engineering bay, a lived-in hold =================
// Research (cascade/merged-ship/research/2026-12-17-ship-hangar-beauty-tactile.md), techniques by number (Т№):
//   Т11 light states normal / low power / emergency, Т19 fuse and relay boxes you fix by hand and standard modules that
//   slide out, Т20 a working hold (racks, nets, tie-downs, a hoist), Т21/Т22 home details in the cabin and the galley,
//   Т18 an airlock with a cycle, Т25 buttons, levers and doors with travel and a little overshoot, Т26 a sound on each.
// Loads after 06j (combat), reads MODS / WEAR there and never writes to them.

// ---------- light groups (Т11) ----------
// Every interior light belongs to a zone: 'hab' (the living deck, z < -2) or 'hold' (z >= -2). Lit materials and point lights
// keep their base colour; the tick scales colour (not intensity: 07-hud sets the hold light's intensity each frame, and the
// light pool in 06h copies colour from its source).
const LG = { mode: 'normal', force: null, flick: 0, k: { hab: 1, hold: 1 }, mats: [], lights: [], red: [], redL: [], log: [] };
(() => {
  SHIP.updateMatrixWorld(true);
  const bb = new T.Box3(), c = V(), hsl = {}, clones = new Map(), seen = new Set();
  const zoneOf = z => z >= -2 ? 'hold' : 'hab';
  SHIP.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material || !o.material.isMeshBasicMaterial || o.material.map || o.material.visible === false || o.material.transparent) return;
    if (o.userData.cb || o.userData.pick) return;
    bb.setFromObject(o); bb.getCenter(c); SHIP.worldToLocal(c);
    if (Math.abs(c.x) > 3.7 || c.y < 1.2 || c.y > 5.7 || c.z < -12.2 || c.z > 12) return;   // the cockpit has its own light (CK.light)
    const col = o.material.color; col.getHSL(hsl);
    if (Math.max(col.r, col.g, col.b) < 1.2) return;                                          // a status LED, not a light
    const zone = zoneOf(c.z), key = o.material.uuid + zone;
    let m = clones.get(key);
    if (!m) { const used = [...clones.keys()].some(k => k.startsWith(o.material.uuid)); m = used ? o.material.clone() : o.material; clones.set(key, m); }
    if (m !== o.material) o.material = m;
    if (!seen.has(m)) { seen.add(m); LG.mats.push({ m, base: m.color.clone(), zone }); }
  });
  SHIP.traverse(o => { if (!o.isPointLight || o === (SH.al && SH.al.light)) return; const p = o.position; if (Math.abs(p.x) > 4 || p.z < -12.2 || p.z > 12.5) return;
    LG.lights.push({ l: o, base: o.color.clone(), zone: zoneOf(p.z) }); });
  // emergency: red lamps along the corridor ceiling and the hold walls, two red fill lights, dark until needed
  const rl = (x, y, z) => { const s = lamp(SHIP, x, y, z, 0xff2a14, .55, 0); s.userData.cb = 1; LG.red.push({ s, z }); };
  for (let z = -10.6; z <= -2.8; z += 1.95) rl(0, 3.84, z);
  for (const s of [-1, 1]) for (let z = -1; z <= 11; z += 3) rl(s * 3.86, 3.0, z);
  for (const [z, d] of [[-6.5, 8], [5, 14]]) { const l = new T.PointLight(0xff3018, 0, d, 1.6); l.position.set(0, z < 0 ? 3.5 : 5, z); SHIP.add(l); LG.redL.push({ l, zone: zoneOf(z) }); }
})();
// what the mode is: emergency when the combat model says life support is under half or the main engine (the reactor feed) is
// down, low on shore power (the ship asleep), normal otherwise; LG.force overrides (tests, the debug hook)
function lgWant() {
  if (LG.force) return LG.force;
  const M_ = typeof MODS !== 'undefined' ? MODS : null;
  if (M_ && ((M_.life && M_.life.h < .5) || (M_.engine && M_.engine.h < .2))) return 'emergency';
  return S.power ? 'normal' : 'low';
}
const LG_K = { normal: { warm: 1, red: 0 }, low: { warm: .62, red: 0 }, emergency: { warm: .1, red: 1 } };
function lgTick(dt) {
  const want = lgWant();
  if (want !== LG.mode) {
    LG.log.push({ from: LG.mode, to: want, at: now }); LG.mode = want; LG.flick = .7; SHIPVIS.light = want;
    if (want === 'emergency') { play('warn'); say('Аварийное освещение: жизнеобеспечение или питание повреждены'); }
    else play('switch');
  }
  LG.flick = Math.max(0, LG.flick - dt);
  const K = LG_K[LG.mode], fl = LG.flick > 0 ? ((now * 23) % 1 < .45 ? .15 : 1) : 1;   // a short stutter on every change
  for (const z of ['hab', 'hold']) {
    const relay = ENG.relay ? ENG.relay[z === 'hold' ? 0 : 1] : null;
    const rk = relay ? (relay.on ? [.1, .45, .75, 1][relay.fuses.filter(f => f.ok).length] : 0) : 1;
    LG.k[z] = K.warm * rk * fl;
  }
  SHIPVIS.lightK = LG.k.hab;
  for (const e of LG.mats) e.m.color.copy(e.base).multiplyScalar(Math.max(.04, LG.k[e.zone]));
  for (const e of LG.lights) e.l.color.copy(e.base).multiplyScalar(LG.k[e.zone]);
  const redK = Math.max(K.red, ...['hab', 'hold'].map(z => LG.k[z] < .3 ? 1 : 0)) * (.55 + .45 * Math.sin(now * 3.1));   // a slow red pulse
  for (const r of LG.red) r.s.material.color.set(0xff2a14).multiplyScalar(redK * (LG.k[r.z >= -2 ? 'hold' : 'hab'] < .3 || K.red ? 3 : 0));
  for (const r of LG.redL) r.l.intensity = (LG.k[r.zone] < .3 || K.red ? 1 : 0) * redK * 1.4;
}

// ---------- the airlock (Т18, Т25) ----------
// States: 'in' (pressurised, the inner door opens by itself for a walking person), 'depress' (the inner door shuts, 4 s of
// pumping, the beacon turns), 'out' (the outer hatch pushed out and slid aft), 'press' (the hatch closes, 4 s of air).
// The outer hatch never counts as a walkable door: there is no EVA in this slice, the hatch opens on the hangar air or on
// space and you look out. Boarding (wave 3) can drive the same states through alCycle().
const AL = { st: 'in', t: 0, p: 101, btnK: [0, 0], log: [] };
function alCycle(src) {
  const A = SH.al; if (!A) return false;
  if (AL.st === 'depress' || AL.st === 'press') { play('deny'); if (src !== 'auto') say('Шлюз в цикле, подожди'); return false; }
  AL.st = AL.st === 'in' ? 'depress' : 'press'; AL.t = 0; AL.log.push({ st: AL.st, at: now });
  play('click'); play('warn', SHIP.localToWorld(V(-2.1, 2.3, -6.2).add(AL_OFF)));
  if (src !== 'auto') say(AL.st === 'depress' ? 'Шлюз 1: сброс давления, наружный люк откроется через 5 с' : 'Шлюз 1: люк закрывается, наддув');
  return true;
}
function alDraw(c, w, h) {
  c.fillStyle = '#14181c'; c.fillRect(0, 0, w, h);
  const st = AL.st, col = st === 'in' ? '#7fd8a0' : st === 'out' ? '#e2574c' : '#f0a060';
  c.fillStyle = col; c.fillRect(0, 0, w, 8);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e9e4d8'; c.font = '700 34px ' + FT;
  c.fillText({ in: 'ГЕРМЕТИЧНО', depress: 'СБРОС...', out: 'ЛЮК ОТКРЫТ', press: 'НАДДУВ...' }[st], w / 2, 42);
  c.font = '500 30px ' + FM; c.fillStyle = col; c.fillText(Math.round(AL.p) + ' кПа', w / 2, 90);
  c.fillStyle = '#2a3036'; c.fillRect(24, 118, w - 48, 16); c.fillStyle = col; c.fillRect(24, 118, (w - 48) * AL.p / 101, 16);
  c.font = '500 24px ' + FT; c.fillStyle = '#9aa4ae'; c.fillText(st === 'in' ? 'КНОПКА · ВЫХОД' : st === 'out' ? 'КНОПКА · ЗАКРЫТЬ' : 'ЖДИ', w / 2, 164);
}
(() => { if (!SH.al) return; for (const p of SH.al.panels) { p.scr.userData.tex.userData.draw = alDraw; p.scr.userData.tex.redraw(); } })();
const _alp = V();
function alTick(dt) {
  const A = SH.al; if (!A) return;
  AL.t += dt; const prev = AL.st;
  if (AL.st === 'depress') {
    if (AL.t > .8) AL.p = Math.max(0, 101 * (1 - smooth(clamp((AL.t - .8) / 3.6, 0, 1))));
    if (AL.t >= 4.6) { AL.st = 'out'; AL.t = 0; AL.log.push({ st: 'out', at: now }); play('clunk', SHIP.localToWorld(V(-3.5, 2.3, -6.2).add(AL_OFF))); play('door', SHIP.localToWorld(V(-3.5, 2.3, -6.2).add(AL_OFF))); }
  } else if (AL.st === 'press') {
    if (AL.t > 1.6) AL.p = 101 * smooth(clamp((AL.t - 1.6) / 3, 0, 1));
    if (AL.t >= 4.8) { AL.st = 'in'; AL.t = 0; AL.p = 101; AL.log.push({ st: 'in', at: now }); play('chime'); }
  }
  if (AL.st !== prev || ((now * 6) | 0) !== AL.lastDraw) { AL.lastDraw = (now * 6) | 0; for (const p of A.panels) p.scr.userData.tex.redraw(); }
  // the inner door: open for a walking person near it, only while the lock holds air
  const lp = P.mode === 'walk' ? SHIP.worldToLocal(_alp.copy(P.pos)).sub(AL_OFF) : null;   // in the lock's frame (ALROOT)
  const near = lp && Math.abs(lp.x + .8) < 1.5 && Math.abs(lp.z + 6.175) < 1.4 && lp.y > .6 && lp.y < 2.6;
  const want = AL.st === 'in' && near ? 1 : 0;
  if (want !== A.want) { A.want = want; if (A.inner.open > .02 || want) play('door', SHIP.localToWorld(V(-.8, 2.2, -6.175).add(AL_OFF))); }
  A.inner.open = clamp(A.inner.open + (want ? 1 : -1) * dt * 2.4, 0, 1);
  { const k = smooth(A.inner.open); for (const l of A.inner.leaves) l.position.z = l.userData.z + l.userData.dir * .56 * k; }
  // the outer hatch: out by .66 m (clear of the EVA collar), then aft by 1.2 m; closing runs it back the same way
  const tgt = AL.st === 'out' ? 1 : 0;
  A.outer.k = clamp((A.outer.k || 0) + Math.sign(tgt - (A.outer.k || 0)) * dt / 1.5, 0, 1);
  { const k = A.outer.k, a = smooth(clamp(k / .4, 0, 1)), b = smooth(clamp((k - .4) / .6, 0, 1));
    A.outer.g.position.set(-3.52 - .66 * a, 2.27, -6.175 + 1.2 * b); A.wheel.rotation.x = -k * 5; }
  A.outer.open = 0;   // never walkable (see above)
  // the beacon turns while the lock is not sealed, the room goes amber, then red when open
  const busy = AL.st !== 'in';
  A.beacon.rotation.y += dt * (busy ? 7 : 0);
  A.beaconCap.material.color.set(0xff3a1a).multiplyScalar(busy ? 2.4 : .25);
  A.beaconLamp.material.color.set(0xff3a1a).multiplyScalar(busy ? 2.2 * (.5 + .5 * Math.sin(A.beacon.rotation.y * 2)) : 0);
  A.light.color.set(AL.st === 'out' ? 0xff4020 : busy ? 0xff8030 : 0xff9a60);
  A.light.intensity = (busy ? 1.1 : .55) * Math.max(.25, LG.k.hab);
  A.panels.forEach((p, i) => { AL.btnK[i] = Math.max(0, AL.btnK[i] - dt * 3.5); p.btn.position.z = .03 - .022 * Math.sin(Math.min(1, AL.btnK[i]) * Math.PI); });
}

// ---------- the engineering bay (Т19), aft in the hold, both walls, z 8.35..11.65 ----------
// Five standard modules in racks, the same five the combat model tracks (MODS in 06j): main engine МД-40 and shield ГЩ-2 to
// port, life support ЖО-3 and the two gun power blocks to starboard. Click one: it unlatches and slides out 30 cm with a little
// overshoot; click again: it slides home and latches. Purely physical for now: the swap itself (a spare from the hold, health
// back to full) waits for the combat owner. Between the port modules, the relay box: relay А feeds the hold lights, relay Б
// the living deck; three fuses each. A hit on life support or the engine blows a fuse in Б or А; you pull the dead one and a
// spare goes in (click). A relay lever cuts its whole zone.
const ENG = { mods: [], relay: null, wearSeen: 0 };
// built in the old ship's coordinates inside ENGROOT; on the K-12 v2 ENGROOT carries the whole room of racks into the upper deck's
// engineering, aft of the coolers, either side of the power plant (06o, the move of the lived-in things, 18.12)
const ENG_OFF = V2ON ? V(0, 6.86, 15.6) : V(0, 0, 0);
const ENGROOT = new T.Group(); ENGROOT.position.copy(ENG_OFF); ENGROOT.userData.v2keep = 1; SHIP.add(ENGROOT);
const engP = v => v.add(ENG_OFF);   // a point of the racks in the ship's frame
(() => {
  const g = ENGROOT;
  const red = std({ color: 0xa8322a, roughness: .5, metalness: .25 }), body = std({ color: 0x5b636b, metalness: .6, roughness: .45 }), face = std({ color: 0x2e3439, metalness: .5, roughness: .5 });
  const frame = [], rails = [], backs = [];
  for (const s of [-1, 1]) {
    const xf = s * 3.37, xb = s * 3.88;
    backs.push([SXU, sxM(s * 3.885, 2.13, 10, .03, 1.74, 3.3)]);
    for (const z of [8.35, 9.45, 10.55, 11.65]) frame.push([SXU, sxM(s * 3.62, 2.13, z, .5, 1.74, .06)]);
    for (const y of [1.3, 2.98]) rails.push([SXU, sxM(s * 3.62, y, 10, .52, .08, 3.36)]);
  }
  sxMerge(backs, M.dark, g); sxMerge(frame, M.steel, g); sxMerge(rails, red, g);   // red rails: the engineering zone's colour
  for (const b of [{ x0: 3.3, x1: 3.95, y0: 1.24, y1: 3.05, z0: 8.3, z1: 11.7 }, { x0: -3.95, x1: -3.3, y0: 1.24, y1: 3.05, z0: 8.3, z1: 11.7 }]) (V2ON ? V2.sol : SOL).push(V2ON ? { x0: b.x0, x1: b.x1, y0: b.y0 + ENG_OFF.y, y1: b.y1 + ENG_OFF.y, z0: b.z0 + ENG_OFF.z, z1: b.z1 + ENG_OFF.z } : b);
  for (const [s, z] of [[-1, 10], [1, 10]]) screen(g, 1.5, .2, 384, 52, (c, w, h) => label(c, w, h, 'МАШИННОЕ · СМЕННЫЕ МОДУЛИ', { size: 28, bg: '#a8322a', fg: '#f4efe4', font: FT }), V(s * 3.345, 3.13, z), -s * Math.PI / 2);
  const DEF = [['engine', -1, 8.9, 'МД-40', 'ГЛАВНЫЙ ДВИГАТЕЛЬ'], ['shield', -1, 10.0, 'ГЩ-2', 'ГЕНЕРАТОР ЩИТА'],
    ['life', 1, 8.9, 'ЖО-3', 'ЖИЗНЕОБЕСПЕЧЕНИЕ'], ['gunL', 1, 10.0, 'ОП-Л', 'ОРУДИЕ ЛЕВОЕ · ПИТАНИЕ'], ['gunR', 1, 11.1, 'ОП-П', 'ОРУДИЕ ПРАВОЕ · ПИТАНИЕ']];
  for (const [id, s, z, code, name] of DEF) {
    const m = new T.Group(); m.position.set(s * 3.64, 2.1, z); m.userData.cb = 1; g.add(m);
    box(.47, .68, .94, body, 0, 0, 0, m);
    // the standard size: two guide ribs, a pull handle on two standoffs; one mesh per module
    sxMerge([[SXU, sxM(0, -.25, 0, .5, .05, .96)], [SXU, sxM(0, .25, 0, .5, .05, .96)], [SXC, sxM(-s * .27, -.05, 0, .018, .44, .018, Math.PI / 2)],
      [SXU, sxM(-s * .25, -.05, -.2, .05, .03, .03)], [SXU, sxM(-s * .25, -.05, .2, .05, .03, .03)]], HM.chrome, m, false);
    const scr = screen(m, .58, .22, 256, 98, (c, w, h) => { const md = typeof MODS !== 'undefined' && MODS[id], hh = md ? clamp(md.h, 0, 1) : 1, col = hh > .6 ? '#7fd8a0' : hh > .3 ? '#f0b22e' : '#e2574c';
      c.fillStyle = '#14181c'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.textAlign = 'left';
      c.fillStyle = '#e9e4d8'; c.font = '700 34px ' + FT; c.fillText(code, 10, 26); c.font = '500 22px ' + FT; c.fillStyle = '#9aa4ae'; c.fillText(name, 10, 60);
      c.textAlign = 'right'; c.font = '700 30px ' + FM; c.fillStyle = col; c.fillText(Math.round(hh * 100) + '%', w - 10, 26); c.fillRect(10, 82, (w - 20) * hh, 8); }, V(-s * .24, .18, 0), -s * Math.PI / 2);
    const led = box(.02, .05, .05, glow(0x7fd8a0, 2.2), -s * .24, -.24, .36, m); led.userData.cb = 1;
    const hit = box(.5, .7, .96, HM.off, -s * .02, 0, 0, m); hit.userData.pick = 'mod:' + id;
    ENG.mods.push({ id, s, g: m, x0: s * 3.64, out: 0, want: 0, t: 1, scr, led, lastH: -1 });
  }
  // the relay box: z 10.6..11.6 on the port rack
  const rb = new T.Group(); rb.position.set(-3.64, 2.1, 11.1); g.add(rb);
  box(.44, .84, .96, face, 0, 0, 0, rb);
  sxMerge([0, 1, 2].flatMap(i => [-.24, .24].map(dz => [SXC, sxM(.225, -.02 - i * .13, dz, .034, .015, .034, 0, 0, Math.PI / 2)])), M.steel, rb, false);   // the fuse holders' rings
  screen(rb, .9, .12, 384, 52, (c, w, h) => { c.fillStyle = '#14181c'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9e4d8'; c.font = '700 28px ' + FT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('РЕЛЕ А · ТРЮМ', w * .27, h / 2 + 1); c.fillText('РЕЛЕ Б · ЖИЛОЙ', w * .74, h / 2 + 1); }, V(.225, .35, 0), Math.PI / 2);
  ENG.relay = [-.24, .24].map((dz, k) => {
    const lever = new T.Group(); lever.position.set(.24, .2, dz); lever.userData.cb = 1; rb.add(lever);
    box(.03, .03, .12, M.steel, 0, 0, 0, lever); const arm = box(.03, .14, .03, HM.red, .03, .07, 0, lever); arm.userData.cb = 1;
    { const h = box(.08, .18, .16, HM.off, .04, .05, 0, lever); h.userData.pick = 'relay:' + k; }
    const fuses = [0, 1, 2].map(i => {
      const fg = new T.Group(); fg.position.set(.22, -.02 - i * .13, dz); fg.userData.cb = 1; rb.add(fg);
      const cap = cyl(.026, .026, .06, glow(0x7fd8a0, 1.8), 12, fg); cap.rotation.z = Math.PI / 2; cap.position.x = .03; cap.userData.cb = 1;
      const h = box(.1, .1, .14, HM.off, .04, 0, 0, fg); h.userData.pick = 'fuse:' + k + ':' + i;
      return { g: fg, cap, ok: true, out: 0, t: 1 };
    });
    return { lever, on: true, k: 1, fuses };
  });
  // a spares shelf under the box: three fuses in a tray and a spare module crate on the floor
  slab(-3.88, -3.4, 1.27, 1.6, 10.62, 11.6, M.dark, g);
  { const sp = new T.Group(); sp.position.set(-3.5, 1.62, 11.1); g.add(sp); for (let i = 0; i < 5; i++) { const f = cyl(.022, .022, .07, glow(0x7fd8a0, .6), 10, sp); f.rotation.x = Math.PI / 2; f.position.set(0, .02, -.2 + i * .1); } }
})();
function modToggle(e) { e.want = e.want ? 0 : 1; e.t = 0; play(e.want ? 'locker' : 'lock', e.g.getWorldPosition(V()));
  say(e.want ? 'Модуль ' + e.id + ' расфиксирован и выдвинут. Замена из запаса — в следующей волне' : 'Модуль на месте, защёлки закрыты'); }
function fuseBlow(k, why) { const r = ENG.relay && ENG.relay[k]; if (!r) return false; const f = r.fuses.find(q => q.ok); if (!f) return false;
  f.ok = false; f.t = 0; play('thud', SHIP.localToWorld(engP(V(-3.4, 2.1, 11.1)))); shipFx(engP(V(-3.35, 2.1, 11.1 + (k ? .24 : -.24))), V(1, .3, 0).normalize());   // ship space, like the scar pool
  if (why) say('Сгорел предохранитель в реле ' + (k ? 'Б (жилой)' : 'А (трюм)') + ': ' + why); return true; }
function fuseFix(k, i) { const f = ENG.relay[k].fuses[i]; if (f.ok) { play('click'); return say('Предохранитель исправен'); }
  f.ok = true; f.t = 0; play('clamp', SHIP.localToWorld(engP(V(-3.4, 2.1, 11.1)))); say('Предохранитель заменён из запаса'); }
function relayFlip(k) { const r = ENG.relay[k]; r.on = !r.on; play('switch', SHIP.localToWorld(engP(V(-3.4, 2.3, 11.1)))); say('Реле ' + (k ? 'Б' : 'А') + (r.on ? ': включено' : ': отключено, ' + (k ? 'жилой отсек' : 'трюм') + ' без света')); }
function engTick(dt) {
  for (const e of ENG.mods) {
    e.t = Math.min(1, e.t + dt / .55);
    const tgt = e.want, x = e.t >= 1 ? tgt : (() => { const u = e.t, back = 1.70158, ob = 1 + (back + 1) * Math.pow(u - 1, 3) + back * Math.pow(u - 1, 2); return tgt ? ob : 1 - ob; })();   // ease-out with a small overshoot
    e.g.position.x = e.x0 - e.s * .3 * x;
    const md = typeof MODS !== 'undefined' && MODS[e.id], h = md ? md.h : 1;
    if (Math.abs(h - e.lastH) > .004) { e.lastH = h; e.scr.userData.tex.redraw(); }
    e.led.material.color.set(h > .6 ? 0x7fd8a0 : h > .3 ? 0xf0b22e : 0xe2574c).multiplyScalar(h > .3 || (now * 3) % 1 < .5 ? 2.2 : .3);
    if (h < .3 && Math.random() < dt * .6) shipFx(engP(V(e.x0 - e.s * .3, 2.1, e.g.position.z)), V(-e.s, .4, 0).normalize());
  }
  for (const r of ENG.relay || []) {
    r.k += ((r.on ? 1 : 0) - r.k) * Math.min(1, dt * 18); r.lever.rotation.z = lerp(-.7, .7, r.k);
    for (const f of r.fuses) { f.t = Math.min(1, f.t + dt * 3); f.g.position.x = .22 + (f.ok ? (1 - f.t) * .06 : f.t * .05); f.cap.material.color.set(f.ok ? 0x7fd8a0 : 0x3a1410).multiplyScalar(f.ok ? 1.8 : 1); }
  }
  // a hit on life support or the engine (06j's WEAR log) blows a fuse: Б for life support, А for the engine
  if (typeof WEAR !== 'undefined' && WEAR.length !== ENG.wearSeen) {
    if (WEAR.length < ENG.wearSeen) ENG.wearSeen = 0;
    for (let i = ENG.wearSeen; i < WEAR.length; i++) { const w = WEAR[i]; if (w && (w.mod === 'life' || w.mod === 'engine') && (w.dmg || 0) > .04) fuseBlow(w.mod === 'life' ? 1 : 0, 'удар по ' + (w.mod === 'life' ? 'жизнеобеспечению' : 'двигателю')); }
    ENG.wearSeen = WEAR.length;
  }
}

// ---------- a working hold (Т20, Т2): wall racks with strapped crates and a net, D-rings, a hoist over the walkway ----------
const HOIST = { z: 1.2, want: 1.2, sw: 0, swV: 0, btnK: 0 };
// the hoist in HOISTROOT: on the K-12 v2 it runs under the hold's roof over the walkway between the pallet rows (06o)
const HOIST_OFF = V2ON ? V(0, 1.35, 13) : V(0, 0, 0);
const HOISTROOT = new T.Group(); HOISTROOT.position.copy(HOIST_OFF); HOISTROOT.userData.v2keep = 1; SHIP.add(HOISTROOT);
(() => {
  const g = SHIP, r = rng(41);
  const crates = [], straps = [], steel = [];
  const crateM = std({ color: 0x55697a, roughness: .7, metalness: .2 }), crateO = std({ color: 0xb8762e, roughness: .7 }), strapM = std({ color: 0xd7a11e, roughness: .8 });
  for (const s of [-1, 1]) {
    const [z0, z1] = s < 0 ? [.15, 7.7] : [.0, 7.7];
    for (const y of [1.3, 2.18, 2.92]) steel.push([SXU, sxM(s * 3.64, y, (z0 + z1) / 2, .5, .05, z1 - z0)]);
    for (let z = z0; z <= z1 + .01; z += (z1 - z0) / 4) steel.push([SXU, sxM(s * 3.42, 2.1, z, .05, 1.65, .05)], [SXU, sxM(s * 3.86, 2.1, z, .05, 1.65, .05)]);
    for (const y of [1.33, 2.21]) for (let z = z0 + .25; z < z1 - .3;) {
      const w = .45 + r() * .4, h = .38 + r() * .4, d = .38 + r() * .08;
      if (z + w > z1 - .1) break;
      crates.push([SXU, sxM(s * (3.86 - d / 2), y + h / 2, z + w / 2, d, h, w), r() < .3 ? 1 : 0]);
      straps.push([SXU, sxM(s * (3.86 - d / 2), y + h / 2, z + w / 2, d + .012, h + .012, .04)]);
      z += w + .08 + r() * .15;
    }
    SOL.push({ x0: s < 0 ? -3.95 : 3.35, x1: s < 0 ? -3.35 : 3.95, y0: 1.24, y1: 3.0, z0: z0 - .05, z1: z1 + .05 });
  }
  sxMerge(crates.filter(c => !c[2]).map(c => [c[0], c[1]]), crateM, g); sxMerge(crates.filter(c => c[2]).map(c => [c[0], c[1]]), crateO, g);
  sxMerge(straps, strapM, g, false); sxMerge(steel, M.steel, g);
  // a cargo net over the starboard upper shelf: one transparent mesh with a woven texture
  const net = new T.Mesh(new T.PlaneGeometry(3.6, .72), new T.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(40,44,40,.95)'; c.lineWidth = 3;
    for (let x = -h; x < w + h; x += 14) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.beginPath(); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); } c.fillStyle = 'rgba(215,161,30,.95)'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); }), transparent: true, alphaTest: .3, side: T.DoubleSide, roughness: .9 }));
  net.position.set(3.405, 2.58, 4.4); net.rotation.y = -Math.PI / 2; g.add(net);
  // D-ring tie-downs along both edges of the walkway: low, rounded, read at the feet
  // merged in four chunks along the hold, so each mesh stays local (cheap to cull and to ray-test)
  const ringG = new T.TorusGeometry(.05, .012, 4, 10);
  for (let k = 0; k < 4; k++) { const rs = []; for (const x of [-2.95, -.55, .55, 2.95]) for (let z = -1.2; z <= 11; z += 1.6) if (Math.min(3, Math.floor((z + 1.2) / 3.2)) === k) rs.push([ringG, sxM(x, 1.275, z, 1, 1, 1, Math.PI / 2)]); sxMerge(rs, HM.chrome, g, false); }
  // the hoist: a yellow I-beam along the hold's centre line under the roof seam, a trolley, a chain and a hook block
  sxMerge([[SXU, sxM(0, 6.25, 5, .16, .03, 13.6)], [SXU, sxM(0, 6.12, 5, .03, .26, 13.6)], [SXU, sxM(0, 5.99, 5, .16, .03, 13.6)],
    [SXU, sxM(0, 6.35, -1.75, .3, .25, .3)], [SXU, sxM(0, 6.35, 11.75, .3, .25, .3)]], M.yellow, HOISTROOT);
  const tr = HOIST.g = new T.Group(); tr.position.set(0, 5.9, HOIST.z); tr.userData.cb = 1; HOISTROOT.add(tr);
  box(.34, .14, .42, M.dark, 0, 0, 0, tr);
  for (const dz of [-.14, .14]) { const w = cyl(.05, .05, .2, M.steel, 10, tr); w.rotation.z = Math.PI / 2; w.position.set(0, .1, dz); }
  const sw = HOIST.swing = new T.Group(); sw.position.y = -.07; tr.add(sw);
  const ch = cyl(.012, .012, 1.05, M.steel, 5, sw); ch.position.y = -.53;
  const blk = box(.16, .22, .1, M.yellow, 0, -1.15, 0, sw);
  const hk = new T.Mesh(new T.TorusGeometry(.06, .016, 6, 12, Math.PI * 1.4), M.steel); hk.position.y = -1.33; hk.rotation.z = Math.PI * .8; sw.add(hk);
  { const h = box(.3, .4, .3, HM.off, 0, -1.2, 0, sw); h.userData.pick = 'hoist'; }
  screen(HOISTROOT, .9, .16, 256, 46, (c, w, h) => label(c, w, h, 'ТАЛЬ 0,5 т · РАБОТАТЬ ТОЛЬКО С ПУЛЬТА', { size: 20, bg: '#e3b021', fg: '#15181c', font: FT }), V(0, 5.82, -1.93), 0);
})();
function hoistTick(dt) {
  const H = HOIST; if (!H.g) return;
  const z0 = H.z, d = H.want - H.z; H.z += Math.sign(d) * Math.min(Math.abs(d), dt * 1.4); H.g.position.z = H.z;
  const acc = (H.z - z0) / Math.max(dt, 1e-3) - (H.v || 0); H.v = (H.z - z0) / Math.max(dt, 1e-3);
  H.swV += (-H.sw * 9 - acc * .9 - H.swV * .9) * dt; H.sw += H.swV * dt; H.swing.rotation.x = H.sw;   // the hook swings as it starts and stops
}
function hoistGo() { const H = HOIST; H.want = H.want < 6 ? 10.4 : 1.2; play('mag', HOISTROOT.localToWorld(V(0, 5.9, H.z))); say(H.want > 6 ? 'Таль: к корме' : 'Таль: к носу трюма'); }

// ---------- home details (Т21, Т22): the cabin and the galley ----------
(() => {
  const g = SHIP;
  // over the bunk: photos and a child's drawing, flat on the wall above the pillow
  const photo = (z, y, w, h, draw) => screen(g, w, h, 128, Math.round(128 * h / w), draw, V(-3.29, y, z), Math.PI / 2);
  photo(-4.45, 2.4, .2, .26, (c, w, h) => { c.fillStyle = '#efe8d8'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6d8fa8'); gr.addColorStop(1, '#c9a46a'); c.fillStyle = gr; c.fillRect(10, 10, w - 20, h - 40);
    c.fillStyle = '#3b2a22'; for (const [x, s] of [[40, 22], [70, 26], [96, 18]]) { c.beginPath(); c.arc(x, h - 70, s * .4, 0, 7); c.fill(); c.fillRect(x - s * .35, h - 62, s * .7, 34); } });
  photo(-4.12, 2.55, .16, .12, (c, w, h) => { c.fillStyle = '#efe8d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b5d78'; c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = '#f4d29a'; c.beginPath(); c.arc(w * .7, h * .4, 12, 0, 7); c.fill(); });
  photo(-3.6, 2.42, .3, .22, (c, w, h) => { c.fillStyle = '#f7f3ea'; c.fillRect(0, 0, w, h); c.lineWidth = 5; c.strokeStyle = '#d8532f'; c.beginPath(); c.moveTo(20, h - 20); c.lineTo(60, 25); c.lineTo(100, h - 20); c.stroke();
    c.strokeStyle = '#2f7f86'; c.beginPath(); c.arc(95, 30, 14, 0, 7); c.stroke(); c.fillStyle = '#3f7a45'; c.fillRect(0, h - 14, w, 14); });
  // a jacket on a hook by the bunk's head, boots under it, books and a mug on the shelf
  const jk = std({ color: 0x48523a, roughness: .9 });
  { const j = new T.Mesh(new T.CapsuleGeometry(.17, .42, 4, 10), jk); j.scale.set(1, 1, .45); j.position.set(-2.78, 2.42, -4.92); g.add(j);
    const sl = new T.Mesh(new T.CapsuleGeometry(.05, .38, 3, 8), jk); sl.position.set(-2.6, 2.33, -4.9); sl.rotation.z = .18; g.add(sl);
    const hook = cyl(.012, .012, .06, HM.chrome, 6, g); hook.rotation.x = Math.PI / 2; hook.position.set(-2.78, 2.74, -4.97); }
  const boot = std({ color: 0x2a221c, roughness: .8 });
  for (const dx of [0, .14]) { const b = new T.Mesh(new T.CapsuleGeometry(.055, .2, 3, 8), boot); b.rotation.x = Math.PI / 2; b.position.set(-2.05 + dx, 1.3, -2.75); g.add(b);
    const sh = cyl(.055, .06, .22, boot, 8, g); sh.position.set(-2.05 + dx, 1.41, -2.85); }
  { const bk = []; const r = rng(5); let z = -4.8; while (z < -3.2) { const w = .03 + r() * .03, h = .16 + r() * .08; bk.push([SXU, sxM(-3.15, 3.05 + h / 2, z + w / 2, .15, h, w, 0, 0, r() < .15 ? .25 : 0), r()]); z += w + .006; }
    sxMerge(bk.filter(b => b[2] < .5).map(b => [b[0], b[1]]), std({ color: 0x7a3b2a, roughness: .8 }), g, false); sxMerge(bk.filter(b => b[2] >= .5).map(b => [b[0], b[1]]), std({ color: 0x2c4a55, roughness: .8 }), g, false); }
  { const mug = cyl(.04, .036, .09, std({ color: 0xd8532f, roughness: .5 }), 12, g); mug.position.set(-2.9, 3.1, -3.0); }
  // the crew board in the galley: notes, a duty roster, a postcard, a lunch list
  screen(g, .7, .5, 280, 200, (c, w, h) => { c.fillStyle = '#b48a5a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2a1c'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
    const note = (x, y, ww, hh, bg, lines, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = bg; c.fillRect(0, 0, ww, hh); c.fillStyle = '#26221c'; c.font = '500 18px ' + FT; lines.forEach((l, i) => c.fillText(l, 8, 24 + i * 22)); c.fillStyle = '#c8322b'; c.beginPath(); c.arc(ww / 2, 6, 5, 0, 7); c.fill(); c.restore(); };
    note(18, 20, 120, 96, '#f4efe4', ['ДЕЖУРСТВА', 'пн — М.', 'вт — я', 'ср — М.'], -.05);
    note(150, 18, 110, 72, '#f0d36a', ['фильтры', 'в Ковше!!'], .06);
    note(146, 104, 118, 80, '#9fd0d8', ['кофе', 'кончается'], -.03);
    note(22, 124, 112, 62, '#e9b464', ['КОВШ ждёт', 'открытка'], .04); }, V(-2.3, 2.62, -7.375), Math.PI);
})();

// ---------- tactile picks: what the click does, and what it is called ----------
Object.assign(LIFE, {
  alCycle() { const i = (() => { const lp = SHIP.worldToLocal(V().copy(P.pos)); return lp.x < -.8 ? 0 : 1; })(); AL.btnK[i] = 1; alCycle(); },
  hgLift() { HGL.btnK = 1; hgLiftCall(false); },
  hoist() { HOIST.btnK = 1; hoistGo(); },
});
for (const e of ENG.mods) LIFE['mod:' + e.id] = () => modToggle(e);
ENG.relay.forEach((r, k) => { LIFE['relay:' + k] = () => relayFlip(k); r.fuses.forEach((f, i) => LIFE['fuse:' + k + ':' + i] = () => fuseFix(k, i)); });
Object.assign(LIFE_NAME, {
  alCycle: () => AL.st === 'in' ? 'Шлюз: сбросить давление и открыть люк' : AL.st === 'out' ? 'Шлюз: закрыть люк и наддуть' : 'Шлюз в цикле',
  hgLift: () => HGL.ph === 'bottom' ? 'Лифт Л-2: отправить груз на склад' : 'Лифт Л-2 в работе',
  hoist: () => HOIST.want < 6 ? 'Таль: отогнать к корме' : 'Таль: подогнать к носу',
});
const MOD_NAMES = { engine: 'двигатель МД-40', shield: 'щит ГЩ-2', life: 'жизнеобеспечение ЖО-3', gunL: 'питание левого орудия', gunR: 'питание правого орудия' };
for (const e of ENG.mods) LIFE_NAME['mod:' + e.id] = () => (e.want ? 'Задвинуть и зафиксировать: ' : 'Расфиксировать и выдвинуть: ') + MOD_NAMES[e.id];
ENG.relay.forEach((r, k) => { LIFE_NAME['relay:' + k] = () => 'Реле ' + (k ? 'Б · жилой' : 'А · трюм') + (r.on ? ': отключить' : ': включить');
  r.fuses.forEach((f, i) => LIFE_NAME['fuse:' + k + ':' + i] = () => f.ok ? 'Предохранитель исправен' : 'Заменить предохранитель'); });

function shipIntTick(dt) { lgTick(dt); alTick(dt); engTick(dt); hoistTick(dt); }
// for tests (TEST mode: window is the vm context)
if (typeof window !== 'undefined') window.__shipvis = { LG, lgWant, lgTick, AL, alCycle, alTick, ENG, fuseBlow, fuseFix, relayFlip, modToggle, HOIST, hoistGo, HGL, hgLiftCall, hgLiftTick, SHIPVIS, SHIPANCHOR, shipScar, HG_SOLID, shipIntTick, SH, HUB, get MODS() { return typeof MODS !== 'undefined' ? MODS : null; }, get WEAR() { return typeof WEAR !== 'undefined' ? WEAR : null; } };

// ================= the wristband on the left forearm, Tab in every mode (mobiGlas in Star Citizen) =================
// One device for the whole game: walking, in the pilot's seat and in the fight on foot. Tab raises the left forearm into
// view (06k builds it in the viewmodel scene) and the device projects a holo panel above it; Tab again, or Esc, lowers it.
// While it is up the mouse moves a cursor over the panel instead of turning the view, the left button presses what is
// under the cursor and the wheel steps through the tabs. The tabs: the contract, the cargo (the e-manifest with the seals
// and the signature of acceptance, which used to be a paper on N), the route, the ship, the fight. The small text is for
// Full HD (rule 6): 13-20 px of a 640 x 400 layout drawn about 1.1 times on a 1920 x 1080 screen.
// Decided by the agent after Star Citizen's mobiGlas, Alex has not seen it (DECISIONS.md, «Браслет»).

const WR_TABS = [['contract', 'КОНТРАКТ'], ['cargo', 'ГРУЗ'], ['route', 'МАРШРУТ'], ['ship', 'КОРАБЛЬ'], ['fight', 'БОЙ']];
const WR = { tab: 'route', u: .5, v: .55, hot: null, regions: [], t: 0, ctx: '', W: 640, H: 400, dirty: false };
const WR_COL = { bg: 'rgba(3,13,19,0.95)', line: 'rgba(95,224,255,0.35)', cyan: '#5fe0ff', text: '#d7ecf5', dim: '#7fa3b0', faint: '#5d7d89', green: '#7fd8a0', amber: '#e8c46a', red: '#ff6a5a', orange: '#f08a4b' };

// the holo panel: in the viewmodel scene, left of centre, above the raised forearm; the device's own screen shows the same picture
(function wrBuild() {
  const tex = canvasTex(1280, 800, (c, w, h) => wristDraw(c, w, h));
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
  const holo = new T.Mesh(new T.PlaneGeometry(.30, .1875), mat); holo.position.set(-.045, .012, -.42); holo.rotation.set(-.04, .1, 0); holo.renderOrder = 10;
  holo.visible = false; FVM.core.add(holo);
  // the cursor: a small ring and a dot on the panel
  const cm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const cur = new T.Group(); cur.renderOrder = 11; holo.add(cur);
  const ring = new T.Mesh(new T.RingGeometry(.0022, .0032, 20), cm); ring.renderOrder = 11; cur.add(ring);
  const dot = new T.Mesh(new T.CircleGeometry(.0009, 10), cm); dot.renderOrder = 11; cur.add(dot);
  // the device's screen on the forearm shows the same canvas
  if (FVM.wrist && FVM.wrist.screen) { FVM.wrist.screen.material.map = tex; FVM.wrist.screen.material.needsUpdate = true; }
  Object.assign(WR, { tex, holo, cur });
  holo.traverse(o => { o.frustumCulled = false; });
})();

function wristUp() { return FOOT.wristOn; }
function wristRedraw() { if (WR.tex) WR.tex.redraw(); }
// which tab to open: the one the moment asks for when the moment changed since the last time, else the last one used
function wrAutoTab() {
  const ctx = S.loading === 2 && !S.accept ? 'cargo' : FOOT.on ? 'fight' : S.interdict ? 'ship' : S.receipt && !S.receiptSeen ? 'contract' : !S.manifest ? 'contract' : '';
  if (ctx && ctx !== WR.ctx) { WR.ctx = ctx; return ctx; }
  return WR.tab;
}
function wristToggle(on) {
  if (on === undefined) on = !FOOT.wristOn;
  if (on === FOOT.wristOn) return;
  if (on && P.mode === 'cart') { say('Пульт тележки в руках. F: вернуть пульт'); play('deny'); return; }
  if (on && S.ended) return;
  FOOT.wristOn = on; footSfx('wrist');
  if (on) { WR.tab = wrAutoTab(); WR.u = .5; WR.v = .55; if (WR.tab === 'contract' && S.receipt) S.receiptSeen = true; }
  else { WR.hot = null; FOOT.fire = false; }
  wristRedraw();
}
function wristTab(id) { if (!WR_TABS.some(t => t[0] === id)) return; if (WR.tab !== id) play('click'); WR.tab = id; if (id === 'contract' && S.receipt) S.receiptSeen = true; wristRedraw(); }
// the mouse while the band is up: the cursor, not the head (true: the move is taken)
function wristMouse(mx, my) {
  if (!FOOT.wristOn) return false;
  WR.u = clamp(WR.u + mx / 760, 0, 1); WR.v = clamp(WR.v + my / 475, 0, 1);
  const h = wrHit(); if (h !== WR.hot) { WR.hot = h; WR.dirty = true; }
  return true;
}
function wrHit() { const x = WR.u * WR.W, y = WR.v * WR.H; for (const r of WR.regions) if (r.on && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.id; return null; }
function wristClick() {
  if (!FOOT.wristOn) return false;
  const id = wrHit(); if (id) wristPress(id);
  return true;   // a click never goes past the raised band (no shot, no press in the world)
}
function wristWheel(dy) {
  if (!FOOT.wristOn) return false;
  const i = WR_TABS.findIndex(t => t[0] === WR.tab), n = WR_TABS.length;
  wristTab(WR_TABS[(i + (dy > 0 ? 1 : -1) + n) % n][0]);
  return true;
}
function wristPress(id) {
  if (id.startsWith('tab:')) return wristTab(id.slice(4));
  if (id === 'sign:clean' || id === 'sign:clause') { button(id.slice(5)); wristRedraw(); return; }
  if (id === 'close') return wristToggle(false);
}

// ---------- the tick: the arm up or down in any mode, the panel fades in once the arm is up ----------
function wristTick(dt) {
  if (FOOT.wristOn && (P.mode === 'cart' || S.ended)) wristToggle(false);
  FOOT.wrist = clamp(FOOT.wrist + (FOOT.wristOn ? 1 : -1) * dt / .2, 0, 1);
  const W = FVM.wrist, wk = 1 - Math.exp(-dt * 12);
  W.g.visible = FOOT.wrist > .01;
  W.g.position.y = lerp(W.g.position.y, FOOT.wristOn ? -.085 + Math.sin(now * 1.3) * .003 : -.42, wk);
  W.g.position.x = lerp(W.g.position.x, FOOT.wristOn ? -.13 : -.1, wk);
  W.g.rotation.x = lerp(W.g.rotation.x, FOOT.wristOn ? 1.2 : .95, wk);
  W.led.material.emissiveIntensity = 1 + Math.sin(now * 6);
  const k = smooth(clamp((FOOT.wrist - .45) / .55, 0, 1));
  WR.holo.visible = k > .01; WR.holo.material.opacity = k;
  WR.holo.scale.set(.92 + .08 * k, .6 + .4 * k, 1);
  if (!TEST && VIS.c) { const o = FOOT.wristOn ? '0' : ''; if (VIS.c.style.opacity !== o) VIS.c.style.opacity = o; const cr = $('cross'), cv = FOOT.wristOn ? 'hidden' : ''; if (cr && cr.style.visibility !== cv) cr.style.visibility = cv; }   // the helmet's visor (06j) is a layer over the frame: it goes while the panel is up
  WR.cur.position.set((WR.u - .5) * .30, (.5 - WR.v) * .1875, .001); WR.cur.visible = FOOT.wristOn;
  if (FOOT.wristOn && ((WR.t -= dt) <= 0 || WR.dirty)) { WR.t = .25; WR.dirty = false; wristRedraw(); }
}

// ---------- drawing: a 640 x 400 layout on a 1280 x 800 canvas ----------
function wrTxt(c, s, x, y, size, col, wt, font, align) { c.fillStyle = col || WR_COL.text; c.font = (wt || 500) + ' ' + size + 'px ' + (font || FT); c.textBaseline = 'top'; c.textAlign = align || 'left'; c.fillText(s, x, y); c.textAlign = 'left'; }
function wrWrap(c, s, x, y, w, size, col, wt, lh) {
  c.font = (wt || 500) + ' ' + size + 'px ' + FT; const words = String(s).split(' '); let line = '', n = 0;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (line && (c.measureText(t).width || t.length * size * .5) > w) { wrTxt(c, line, x, y + n * (lh || size * 1.3), size, col, wt); n++; line = wd; } else line = t; }
  if (line) { wrTxt(c, line, x, y + n * (lh || size * 1.3), size, col, wt); n++; }
  return n * (lh || size * 1.3);
}
function wrBar(c, x, y, w, h, k, col) { c.fillStyle = 'rgba(95,224,255,0.1)'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * clamp(k, 0, 1), h); }
function wrBtn(c, x, y, w, h, label, id, on, hotCol) {
  const hot = WR.hot === id && on;
  c.fillStyle = !on ? 'rgba(40,52,60,0.5)' : hot ? (hotCol || WR_COL.orange) : 'rgba(95,224,255,0.12)'; c.fillRect(x, y, w, h);
  c.strokeStyle = !on ? 'rgba(79,107,118,0.6)' : hot ? '#ffe0c8' : (hotCol || WR_COL.cyan); c.lineWidth = 1.5; c.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5);
  wrTxt(c, label, x + w / 2, y + h / 2 - 8, 15, !on ? WR_COL.faint : hot ? '#10161a' : WR_COL.text, 600, FT, 'center');
  WR.regions.push({ x, y, w, h, id, on });
}
function wristDraw(c, w, h) {
  WR.regions = [];
  c.setTransform(w / WR.W, 0, 0, h / WR.H, 0, 0);
  c.clearRect(0, 0, WR.W, WR.H);
  c.fillStyle = WR_COL.bg; c.fillRect(0, 0, WR.W, WR.H);
  for (let y = 0; y < WR.H; y += 3) { c.fillStyle = 'rgba(95,224,255,0.025)'; c.fillRect(0, y, WR.W, 1); }
  c.strokeStyle = WR_COL.line; c.lineWidth = 2; c.strokeRect(1, 1, WR.W - 2, WR.H - 2);
  // the tab strip
  const tw = WR.W / WR_TABS.length;
  WR_TABS.forEach(([id, name], i) => {
    const x = i * tw, act = WR.tab === id, hot = WR.hot === 'tab:' + id;
    c.fillStyle = act ? 'rgba(95,224,255,0.2)' : hot ? 'rgba(95,224,255,0.1)' : 'rgba(0,0,0,0)'; c.fillRect(x + 2, 2, tw - 4, 34);
    if (act) { c.fillStyle = WR_COL.cyan; c.fillRect(x + 2, 33, tw - 4, 3); }
    wrTxt(c, name, x + tw / 2, 11, 15, act ? '#ffffff' : hot ? WR_COL.text : WR_COL.dim, act ? 700 : 600, FT, 'center');
    WR.regions.push({ x, y: 0, w: tw, h: 38, id: 'tab:' + id, on: true });
  });
  c.fillStyle = WR_COL.line; c.fillRect(0, 38, WR.W, 1);
  // the page
  c.save(); c.beginPath(); c.rect(0, 40, WR.W, 336); c.clip();
  try { ({ contract: wrContract, cargo: wrCargo, route: wrRoute, ship: wrShip, fight: wrFight })[WR.tab](c); } catch (e) { wrTxt(c, '—', 20, 60, 15, WR_COL.dim); }
  c.restore();
  // the foot line: the clock and the keys
  c.fillStyle = WR_COL.line; c.fillRect(0, 376, WR.W, 1);
  wrTxt(c, 'К-12 · счёт ' + fmt(S.wallet) + ' кр', 14, 382, 13, WR_COL.faint, 500, FM);
  wrTxt(c, 'колесо: вкладки · ЛКМ: нажать · Tab: опустить', WR.W - 14, 382, 13, WR_COL.faint, 500, FT, 'right');
  c.setTransform(1, 0, 0, 1, 0, 0);
}
function wrRows(c, rows, x, y, kw, size, gap) {
  for (const r of rows) { wrTxt(c, r[0], x, y, size - 1, WR_COL.dim); wrTxt(c, r[1], x + kw, y, size, r[2] || WR_COL.text, 600); y += gap; }
  return y;
}
// the contract: the order, the pay, the time; the port's settlement once paid
function wrContract(c) {
  if (!S.manifest) {
    wrTxt(c, 'Активного контракта нет', 20, 56, 20, WR_COL.text, 600);
    wrWrap(c, 'Заказы на вывоз висят на доске грузового терминала СТ-400. Контракт берут на терминале под доской, у стены дока 2: накладная сразу придёт сюда.', 20, 92, 360, 15, WR_COL.dim);
    wrTxt(c, 'ВАЖНЫЙ ЗАКАЗ', 410, 56, 13, WR_COL.orange, 700); wrTxt(c, 'Ковш · водоочистка', 410, 76, 16, WR_COL.text, 600); wrTxt(c, 'фильтры ФВ-9 · ' + fmt(RATE) + ' кр', 410, 98, 15, WR_COL.dim);
    return;
  }
  wrTxt(c, 'ЗАКАЗ 4471', 20, 52, 13, WR_COL.cyan, 700);
  wrTxt(c, 'Фильтры воды для Ковша', 20, 70, 20, WR_COL.text, 600);
  const signed = S.loading === 3 && S.tAccept !== undefined, el = signed ? (S.tDone || now) - S.tAccept : 0;
  let y = wrRows(c, [
    ['заказчик', 'Ковш, водоочистка'], ['отправитель', 'склад СТ-400, док 2'], ['груз', '4 конт. по 8 ЕГ · 24 т'],
    ['ставка', fmt(RATE) + ' кр · +400 в норму'], ['норма срока', '15:00'],
    ['в пути', signed ? mmss(el) : 'с подписи приёмки', signed ? (el > NORM ? WR_COL.amber : WR_COL.green) : WR_COL.dim],
    ['риск в пути', 'на перевозчике'],
  ], 20, 104, 110, 15, 25);
  if (!S.receipt) { wrTxt(c, 'Оплата при сдаче в порту, по приёмке', 20, y + 8, 13, WR_COL.faint); return; }
  // the settlement, right column
  const R = S.receipt, X = 340, X2 = 620;
  c.fillStyle = 'rgba(95,224,255,0.06)'; c.fillRect(X - 12, 50, X2 - X + 26, 318);
  wrTxt(c, 'РАСЧЁТ КОВША', X, 58, 13, WR_COL.cyan, 700);
  y = 80;
  for (const l of R.lines.slice(0, 7)) {
    const col = l[1] < 0 ? WR_COL.orange : WR_COL.text, s = (l[1] > 0 ? '+' : l[1] < 0 ? '−' : '') + fmt(Math.abs(l[1]));
    c.font = '500 13px ' + FT; let t = l[0]; while (t.length > 8 && (c.measureText(t).width || t.length * 6.5) > 200) t = t.slice(0, -2); if (t !== l[0]) t += '…';
    wrTxt(c, t, X, y, 13, col); wrTxt(c, s, X2, y, 14, col, 600, FM, 'right'); y += 22;
  }
  c.fillStyle = WR_COL.text; c.fillRect(X, y + 2, X2 - X, 1); y += 10;
  wrTxt(c, 'ИТОГО', X, y, 16, WR_COL.text, 700); wrTxt(c, fmt(R.total) + ' кр', X2, y, 17, WR_COL.green, 700, FM, 'right'); y += 30;
  wrTxt(c, 'рейс ' + mmss(R.time) + ' · норма 15:00', X, y, 13, WR_COL.dim); y += 20;
  wrTxt(c, 'на счёте К-12: ' + fmt(S.wallet) + ' кр', X, y, 13, WR_COL.dim);
  if (S.backTaken) wrTxt(c, 'Обратный груз: картриджи → СТ-400 · 1 400 кр', 20, y + 4, 13, WR_COL.amber, 600);
}
// the cargo: the e-manifest, each container's seal as read from its lock's log, the signature of acceptance
const WR_WHERE = { stack: 'стеллаж', rack: 'стеллаж', arm: 'кран', hold: 'трюм', ramp: 'рампа', floor: 'пол ангара', lift: 'лифт', cart: 'тележка', beam: 'луч', plant: 'сдан', dropped: 'сброшен', pirates: 'у пиратов', taken: 'забрали' };
function wrCargo(c) {
  if (!S.manifest) { wrTxt(c, 'Накладных нет', 20, 56, 20, WR_COL.text, 600); wrTxt(c, 'Э-накладная придёт сюда с контрактом', 20, 90, 15, WR_COL.dim); return; }
  wrTxt(c, 'Э-НАКЛАДНАЯ № 4471', 20, 50, 15, WR_COL.cyan, 700);
  wrTxt(c, 'СТ-400, док 2 → Ковш, водоочистка · борт К-12', 200, 52, 13, WR_COL.dim);
  const cols = [20, 92, 214, 300, 404], y0 = 78;
  ['конт.', 'э-пломба', 'масса', 'где', 'пломба по журналу'].forEach((s, i) => wrTxt(c, s, cols[i], y0, 13, WR_COL.faint, 600));
  let y = y0 + 22;
  for (const x of CONT) {
    const p = PAL.find(q => q.cs.includes(x)), seen = S.sealSeen[x.id] || S.scan === 2;
    const st = !seen ? ['не осмотрена', WR_COL.faint] : x.broken ? ['вскрыта в пути', WR_COL.red] : ['цела', WR_COL.green];
    if (x.broken && seen) { c.fillStyle = 'rgba(255,106,90,0.1)'; c.fillRect(14, y - 4, 612, 24); }
    wrTxt(c, x.id, cols[0], y, 15, WR_COL.text, 700); wrTxt(c, x.seal, cols[1], y, 14, WR_COL.text, 500, FM); wrTxt(c, '6 100 кг', cols[2], y, 14, WR_COL.dim, 500, FM);
    wrTxt(c, p ? (WR_WHERE[p.where] || p.where) : '—', cols[3], y, 14, WR_COL.text); wrTxt(c, st[0], cols[4], y, 14, st[1], 600);
    if (x.cond < .95) wrTxt(c, Math.round(x.cond * 100) + '%', 610, y, 13, WR_COL.amber, 600, FM, 'right');
    y += 26;
  }
  y += 6; c.fillStyle = WR_COL.line; c.fillRect(20, y, 600, 1); y += 12;
  // acceptance
  if (S.accept) {
    const br = CONT.find(x => x.broken);
    wrTxt(c, 'ПРИНЯТО БОРТОМ К-12', 20, y, 13, WR_COL.green, 700);
    wrTxt(c, S.accept === 'clause' ? 'с оговоркой: пломба ' + (br ? br.id : '') + ' вскрыта до погрузки' : 'без замечаний: пломбы считаются целыми', 20, y + 20, 16, S.accept === 'clause' ? WR_COL.orange : WR_COL.text, 600);
    wrTxt(c, 'цифровая подпись К-12 · ключ 4F2A-91C7 · ' + mmss(S.tAccept || 0), 20, y + 46, 13, WR_COL.cyan, 500, FM);
  } else if (S.loading === 2 && S.where === 'hub') {
    const bad = CONT.filter(x => x.broken && S.sealSeen[x.id]), seen = Object.keys(S.sealSeen).length;
    wrTxt(c, 'ПРИЁМКА: груз в трюме, подпись переносит ответственность на борт', 20, y, 13, WR_COL.amber, 700);
    wrTxt(c, 'осмотрено пломб: ' + seen + ' из ' + CONT.length + (bad.length ? ' · вскрыта: ' + bad.map(x => x.id).join(', ') : ''), 20, y + 20, 14, bad.length ? WR_COL.orange : WR_COL.dim);
    wrBtn(c, 20, y + 46, 290, 38, 'Принять без замечаний', 'sign:clean', true, WR_COL.green);
    wrBtn(c, 330, y + 46, 290, 38, bad.length ? 'Принять с оговоркой по пломбе' : 'Оговорок нет: пломбы не вскрыты', 'sign:clause', !!bad.length, WR_COL.orange);
  } else wrTxt(c, S.loading < 2 ? 'Приёмка: подпись здесь, когда груз будет в трюме' : 'Приёмка не подписана', 20, y, 14, WR_COL.dim);
  if (S.backTaken) { const n = BACK.filter(b => b.where === 'hold').length; wrTxt(c, 'Обратный груз: картриджи, 2 платформы → СТ-400 · в трюме ' + n + ' из 2', 20, 350, 13, WR_COL.amber, 600); }
}
// the route: the steps of the run, the one you are on, the next thing to do and how far
const WR_STEPS = ['заказ', 'погрузка, приёмка', 'вылет', 'коридор на Ковш', 'подход к Ковшу', 'разгрузка', 'расчёт', 'последствия', 'обратный рейс', 'возвращение'];
function wrRoute(c) {
  const o = objective(), n = parseInt(o.s, 10) || 0;
  wrTxt(c, 'РЕЙС СТ-400 → КОВШ → СТ-400', 20, 50, 13, WR_COL.cyan, 700);
  WR_STEPS.forEach((s, i) => {
    const y = 74 + i * 29, k = i + 1, cur = k === n, done = n && k < n;
    if (cur) { c.fillStyle = 'rgba(95,224,255,0.16)'; c.fillRect(14, y - 5, 214, 26); c.fillStyle = WR_COL.cyan; c.fillRect(14, y - 5, 3, 26); }
    c.fillStyle = done ? WR_COL.green : cur ? WR_COL.cyan : 'rgba(95,224,255,0.25)'; c.beginPath(); c.arc(34, y + 8, 5, 0, 7); c.fill();
    if (i < WR_STEPS.length - 1) { c.fillStyle = 'rgba(95,224,255,0.2)'; c.fillRect(33, y + 14, 2, 17); }
    wrTxt(c, k + ' · ' + s, 48, y, 15, cur ? '#ffffff' : done ? WR_COL.dim : WR_COL.faint, cur ? 700 : 500);
  });
  const X = 256, W = 364;
  wrTxt(c, (o.s || '').toUpperCase(), X, 74, 13, WR_COL.dim, 600);
  let y = 94 + wrWrap(c, o.t, X, 94, W, 20, '#ffffff', 600, 25);
  if (o.i) y += 6 + wrWrap(c, o.i, X, y + 6, W, 15, WR_COL.text, 500, 20);
  if (o.at) {
    const d = o.at.distanceTo(camera.position);
    wrTxt(c, 'до цели', X, y + 20, 13, WR_COL.dim); wrTxt(c, d > 2000 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', X, y + 38, 26, WR_COL.amber, 700, FM);
  }
  // the map line at the bottom: the hub, the corridor, the port
  const yy = 336, x0 = X, x1 = X + W, legOut = S.trip === 'out';
  c.fillStyle = 'rgba(95,224,255,0.3)'; c.fillRect(x0 + 8, yy + 6, x1 - x0 - 16, 2);
  const at = S.where === 'hub' ? 0 : S.where === 'port' ? 1 : S.cor ? clamp(S.cor.u || .5, .1, .9) : .5, f = legOut ? at : 1 - at;
  for (const [u, nm] of [[0, 'СТ-400'], [1, 'Ковш']]) { c.fillStyle = WR_COL.cyan; c.fillRect(x0 + 8 + u * (x1 - x0 - 16) - 4, yy + 3, 8, 8); wrTxt(c, nm, x0 + 8 + u * (x1 - x0 - 16), yy + 16, 13, WR_COL.dim, 600, FT, u ? 'right' : 'left'); }
  wrTxt(c, 'коридор 14 км', (x0 + x1) / 2, yy + 16, 13, WR_COL.faint, 500, FT, 'center');
  c.fillStyle = '#ffa040'; c.beginPath(); c.arc(x0 + 8 + f * (x1 - x0 - 16), yy + 7, 5, 0, 7); c.fill();
}
// the ship: shield, hull, the five standard modules, power and mass
function wrShip(c) {
  const fight = CMB.on, sh = fight ? CMB.shield : 100 * MODS.shield.h, hull = CMB.hull;
  wrTxt(c, 'К-12 · СОСТОЯНИЕ', 20, 50, 13, WR_COL.cyan, 700);
  const hc = k => k > .6 ? WR_COL.green : k > .3 ? WR_COL.amber : WR_COL.red;
  wrTxt(c, 'ЩИТ', 20, 76, 14, WR_COL.dim, 600); wrBar(c, 86, 80, 200, 10, sh / 100, WR_COL.cyan); wrTxt(c, Math.round(sh) + '', 300, 75, 15, WR_COL.text, 700, FM);
  wrTxt(c, 'КОРПУС', 20, 102, 14, WR_COL.dim, 600); wrBar(c, 86, 106, 200, 10, hull / 100, hc(hull / 100)); wrTxt(c, Math.round(hull) + '', 300, 101, 15, WR_COL.text, 700, FM);
  wrTxt(c, 'МОДУЛИ', 20, 136, 13, WR_COL.faint, 700);
  MOD_KEYS.forEach((k, i) => {
    const m = MODS[k], y = 158 + i * 34;
    wrTxt(c, m.name, 20, y, 14, m.h <= 0 ? WR_COL.red : WR_COL.text, 600);
    wrBar(c, 20, y + 19, 266, 6, m.h, hc(m.h)); wrTxt(c, m.h <= 0 ? 'ОТКАЗ' : Math.round(m.h * 100) + '%', 300, y + 12, 14, hc(m.h), 700, FM);
  });
  const X = 360;
  wrRows(c, [
    ['питание', S.power ? 'основная шина' : 'береговое', S.power ? WR_COL.green : WR_COL.amber],
    ['масса', shipMass().toFixed(1).replace('.', ',') + ' т'],
    ['разгон', (THRUST / shipMass() * cmbThrustK()).toFixed(1).replace('.', ',') + ' м/с²'],
    ['захваты', S.clamped ? 'на стоянке' : 'в полёте'],
    ['трюм', PAL.filter(p => p.where === 'hold').length + BACK.filter(b => b.where === 'hold').length + ' платф. из 8'],
  ], X, 76, 96, 15, 26);
  if (fight) {
    wrTxt(c, 'ЭНЕРГИЯ', X, 222, 13, WR_COL.faint, 700);
    [['оружие', 'w'], ['щит', 's'], ['двигатель', 'e']].forEach(([n, k], i) => {
      const y = 244 + i * 24; wrTxt(c, n, X, y, 14, WR_COL.dim);
      for (let j = 0; j < 4; j++) { c.fillStyle = j < (CMB.pip[k] || 0) ? WR_COL.cyan : 'rgba(95,224,255,0.15)'; c.fillRect(X + 100 + j * 22, y + 3, 18, 10); }
    });
  }
  if (WEAR.length) { const w = WEAR[WEAR.length - 1]; wrTxt(c, 'журнал: ' + (MODS[w.mod] ? MODS[w.mod].short : w.mod) + ' · ' + w.src, X, 334, 13, WR_COL.amber); }
}
// the fight: body and armour, the gun and its magazines, the plan of where you are (the ship's deck, the tug's rooms)
function wrPlan() {
  if (FOOT.on && typeof bdPlan === 'function') { try { const p = bdPlan(); if (p && /Жадный/.test(p.name)) return p; } catch (e) { /* not in a boarding */ } }   // the tug's rooms; our own decks below, with names
  if (!V2ON || !V2.R || P.mode === 'cart') return null;
  const l = P.mode === 'seat' ? SEAT_EYE.clone() : SHIP.worldToLocal(V(P.pos.x, P.pos.y + .2, P.pos.z));
  if (Math.abs(l.x) > 12 || l.z < -50 || l.z > 36 || l.y < -1 || l.y > 9) return null;
  const up = l.y > (V2.D.low + V2.D.up) / 2, rs = Object.entries(V2.R).filter(([, r]) => (r.y0 > 5) === up);
  const NM = { bridge: 'мостик', support: 'посты', pods: 'капсулы', liftF: 'лифт', rec: 'кают-комп.', quarters: 'каюты', eng: 'машинное', bayF: 'оружейная', bayM: 'десантный', hold: 'трюм' };
  return { name: up ? 'К-12 · верхняя палуба' : 'К-12 · нижняя палуба', x0: -6, x1: 6, z0: -49, z1: 35, rooms: rs.map(([k, r]) => [-r.w, r.z0, r.w, r.z1, NM[k] || '']), mx: l.x, mz: l.z, loot: [] };
}
function wrFight(c) {
  const hk = FOOT.hp / 100, col = hk > .6 ? WR_COL.green : hk > .3 ? WR_COL.amber : WR_COL.red;
  // the body, its colour from health, the armour as the frame round the chest
  c.globalAlpha = .85; c.fillStyle = col;
  const bx = 40, by = 60; c.beginPath(); c.arc(bx + 30, by + 14, 12, 0, 7); c.fill(); c.fillRect(bx + 14, by + 30, 32, 56); c.fillRect(bx, by + 32, 11, 50); c.fillRect(bx + 49, by + 32, 11, 50); c.fillRect(bx + 15, by + 89, 13, 58); c.fillRect(bx + 32, by + 89, 13, 58);
  c.globalAlpha = 1; c.strokeStyle = WR_COL.cyan; c.lineWidth = 2.5; c.strokeRect(bx + 11, by + 27, 38, 62 * FOOT.armor / 50 + .01);
  let y = 226;
  wrTxt(c, 'ЗДОРОВЬЕ', 20, y, 13, WR_COL.dim, 600); wrBar(c, 20, y + 18, 120, 6, hk, col); wrTxt(c, Math.ceil(FOOT.hp) + '', 150, y + 10, 15, WR_COL.text, 700, FM);
  y += 38; wrTxt(c, 'БРОНЯ', 20, y, 13, WR_COL.dim, 600); wrBar(c, 20, y + 18, 120, 6, FOOT.armor / 50, WR_COL.cyan); wrTxt(c, Math.ceil(FOOT.armor) + '', 150, y + 10, 15, WR_COL.text, 700, FM);
  y += 40;
  if (FOOT.on) {
    wrTxt(c, FGUN.name, 20, y, 14, WR_COL.text, 600);
    let x = 20; for (let i = 0; i < FOOT.mags; i++) { c.fillStyle = WR_COL.text; c.fillRect(x, y + 22, 7, 14); x += 11; }
    wrTxt(c, FOOT.ammo + ' в магазине', x + 6, y + 21, 14, '#ffc080', 600, FM);
  } else wrWrap(c, 'Оружие в оружейной у шлюза. В бою на борту выдаётся ПП-7', 20, y, 170, 13, WR_COL.dim);
  // the plan
  const plan = wrPlan(), ox = 220, oy = 56, W_ = 400, H_ = 290;
  c.strokeStyle = 'rgba(95,224,255,0.18)'; c.lineWidth = 1; c.strokeRect(ox - 6, oy - 6, W_ + 12, H_ + 12);
  if (!plan) { wrTxt(c, 'План отсеков: на борту К-12 или «Жадного»', ox + W_ / 2, oy + H_ / 2 - 8, 14, WR_COL.faint, 500, FT, 'center'); return; }
  // ship plans are long along z: draw z across, x down, so the deck fills the panel
  const across = (plan.z1 - plan.z0) > (plan.x1 - plan.x0) * 1.6;
  const spanA = across ? plan.z1 - plan.z0 : plan.x1 - plan.x0, spanB = across ? plan.x1 - plan.x0 : plan.z1 - plan.z0;
  const s = Math.min(W_ / spanA, (H_ - 24) / spanB), offA = ox + (W_ - spanA * s) / 2, offB = oy + 4 + (H_ - 24 - spanB * s) / 2;
  const mp = (px, pz) => across ? [offA + (pz - plan.z0) * s, offB + (px - plan.x0) * s] : [offA + (px - plan.x0) * s, offB + (pz - plan.z0) * s];
  c.strokeStyle = 'rgba(95,224,255,0.6)'; c.lineWidth = 1.5;
  for (const r of plan.rooms) {
    const a = mp(r[0], r[1]), b = mp(r[2], r[3]), x = Math.min(a[0], b[0]), yy = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
    c.fillStyle = 'rgba(95,224,255,0.05)'; c.fillRect(x, yy, w, h); c.strokeRect(x, yy, w, h);
    if (r[4] && w > 34) wrTxt(c, r[4], x + w / 2, yy + h / 2 - 7, 12, WR_COL.dim, 500, FT, 'center');
  }
  for (const l of plan.loot || []) { const q = mp(l.x, l.z); c.fillStyle = WR_COL.green; c.fillRect(q[0] - 3, q[1] - 3, 6, 6); }
  if (FOOT.on) for (const m of FOOT.men) { if (m.st === 'off' || !FOOT.seen.has(m)) continue; const q = mp(m.lx, m.lz); c.fillStyle = m.st === 'down' ? '#5f6b70' : m.st === 'yield' ? WR_COL.amber : WR_COL.red; c.beginPath(); c.arc(q[0], q[1], 4, 0, 7); c.fill(); }
  const me = mp(plan.mx, plan.mz), yaw = P.mode === 'seat' ? 0 : P.yaw - (SHIP ? new T.Euler().setFromQuaternion(SHIP.quaternion, 'YXZ').y : 0);
  c.fillStyle = '#ffa040'; c.beginPath(); c.arc(me[0], me[1], 5, 0, 7); c.fill();
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw), d2 = across ? [dz, dx] : [dx, dz];
  c.strokeStyle = '#ffa040'; c.lineWidth = 2; c.beginPath(); c.moveTo(me[0], me[1]); c.lineTo(me[0] + d2[0] * 14, me[1] + d2[1] * 14); c.stroke();
  wrTxt(c, plan.name, ox, oy + H_ - 14, 13, WR_COL.dim, 600);
  if (FOOT.on && typeof bdLootLine === 'function') { const lt = bdLootLine(); if (lt) wrTxt(c, lt, ox + W_, oy + H_ - 14, 13, WR_COL.green, 600, FT, 'right'); }
}

// the test hook (window.__slice.wrist) and the debug one
const WRIST_API = {
  open: tab => { wristToggle(true); if (tab) wristTab(tab); return WR.tab; }, close: () => wristToggle(false),
  press: id => { if (!FOOT.wristOn) return false; wristRedraw(); const r = WR.regions.find(q => q.id === id); if (!r || !r.on) return false; wristPress(id); return true; },
  state: () => ({ up: FOOT.wristOn, k: +FOOT.wrist.toFixed(2), tab: WR.tab, regions: WR.regions.filter(r => r.on).map(r => r.id) }),
  tab: wristTab, wheel: wristWheel, mouse: wristMouse, click: wristClick, WR,
};

// ================= the K-12 v2: the old ship's lived-in things in the new rooms, a hold that is not a box =================
// The old hull's interior was built and hidden (02s5 v2Finish); its working things move into the v2 rooms here, each with the
// pieces round it, so they work as before (the same picks, the same LIFE handlers): the coffee machine onto the rec room's galley
// counter, the ship's status screen onto the rec room's forward wall, the reading lamp over a cabin bunk, the washroom into that
// cabin's aft corner, the suit lockers into the drop bay by the lock. The engineering racks and the hoist moved in 06m (ENGROOT,
// HOISTROOT). The hold gets its frames, the chamfers under the roof, two roof beams and tall racks. The light groups (normal,
// low, emergency) take the v2 rooms' lamps. Decided by the agent after Star Citizen's lived-in ships, Alex has not seen it.

const RELOC = {};   // name -> { g: the wrapper group, off: its shift in the ship's frame }
// moves the hidden old ship's direct children whose centre is in the box (old ship frame) into a wrapper shifted by off
function v2Take(name, box, off, extra) {
  const W = new T.Group(); W.name = 'reloc:' + name; W.position.copy(off); W.userData.v2keep = 1;
  SHIP.updateMatrixWorld(true);
  const bb = new T.Box3(), c = V(), sz = V(), take = [];
  const skip = new Set([V2.g, CKROOT, ALROOT].concat(PAL.map(p => p.g), BACK.map(b => b.g)));
  for (const o of SHIP.children) {
    if (skip.has(o) || o.userData.v2keep) continue;
    bb.setFromObject(o);
    if (bb.isEmpty()) { o.getWorldPosition(c); sz.set(0, 0, 0); } else { bb.getCenter(c); bb.getSize(sz); }
    SHIP.worldToLocal(c);
    if (c.x < box[0] || c.x > box[1] || c.y < box[2] || c.y > box[3] || c.z < box[4] || c.z > box[5]) continue;
    if (Math.max(sz.x, sz.z) > (box[6] || 3)) continue;   // a wall or a floor of the old room, not a thing in it
    take.push(o);
  }
  for (const o of take.concat(extra || [])) W.add(o);   // the local transform stays: the wrapper's shift moves it
  SHIP.add(W);
  // what blocked walking there blocks it in the new place
  for (const b of SOL) {
    if (b.ck || b.al) continue;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2;
    if (cx < box[0] || cx > box[1] || cy < box[2] || cy > box[3] || cz < box[4] || cz > box[5]) continue;
    V2.sol.push({ x0: b.x0 + off.x, x1: b.x1 + off.x, y0: b.y0 + off.y, y1: b.y1 + off.y, z0: b.z0 + off.z, z1: b.z1 + off.z });
  }
  RELOC[name] = { g: W, off: off.clone(), n: take.length };
  return W;
}
// a point of a moved thing, old ship frame -> the ship's frame now
function relocP(name, v) { const r = RELOC[name]; return r ? v.add(r.off) : v; }

if (V2ON && V2.R) {
  const D = V2.D, R = V2.R;
  // rec room: the coffee machine on the galley counter (port wall, top at D.up + 1), its button to the room
  v2Take('coffee', [-3.25, -2.75, 2.1, 2.9, -9.7, -9.2], V(-4.42 + 3.0, D.up + 1.0 - 2.16, -15.5 + 9.45));
  // the status screen on the rec room's forward wall, port of the door, at eye height
  v2Take('status', [1.85, 2.15, 2.3, 3.0, -11.32, -11.2], V(-2.5 - 2.0, D.up + 1.5 - 2.65, -21.28 + 11.28));
  // the cabins: port forward cabin, the reading lamp over the head of the bunk; starboard forward cabin, the washroom in its aft
  // corner against the outer wall (shower stall, basin and mirror, toilet), the cabin's door is mid-length on the inner wall
  v2Take('lamp', [-3.15, -2.55, 2.45, 3.05, -3.15, -2.45], V(-4.7 + 2.85, D.up + 1.5 - 2.74, -7.3 + 2.8));   // on the cabin's forward wall over the bunk's head
  v2Take('wash', [.95, 3.31, 1.2, 4.0, -4.2, -2.3, 2.0], V(6.45 - 3.3, D.up - 1.24, -.1 + 4.2), [SH.props.water.m]);
  { const tile = std({ color: 0x3d5562, roughness: .35, metalness: .1 }), mat = std({ color: 0x2a3036, roughness: .9 });   // a tiled wall and a floor mat, so the white fittings read
    slab(6.38, 6.45, D.up, D.up + 2.6, -.25, 1.95, tile, V2.g); slab(4.0, 6.38, D.up, D.up + .015, -.25, 1.95, mat, V2.g).castShadow = false; }
  // the suit lockers (one opens on a suit), the bench and the first-aid box: the drop bay, starboard, forward of the medical beds
  v2Take('suits', [.8, 3.28, 1.2, 3.95, -8.3, -4.32, 3.0], V(R.bayM.w - 3.3, D.low - 1.24, -4.8));

  // ---------- the hold: frames, chamfers under the roof, roof beams, tall racks between the frames ----------
  const H = R.hold, y0 = D.low, y1 = D.lowTop, w = H.w, g = V2.g, r = rng(77);
  const frame = [], steel = [], crates = [], cratesO = [], straps = [];
  const ribs = []; for (let z = 8; z < 33.5; z += 3.5) ribs.push(z);
  for (const z of ribs) for (const s of [-1, 1]) {
    frame.push([SXU, sxM(s * (w - .13), (y0 + 6.6) / 2, z, .26, 6.6 - y0, .3)]);        // the wall post up to the chamfer
    frame.push([SXU, sxM(0, y1 - .12, z, 2 * w, .24, .3)]);                             // the frame across the roof
  }
  // the chamfers: a slanted plate in each upper corner, wall at 6.6 to roof .9 m in, the length of the hold
  const ch = Math.hypot(.9, y1 - 6.6), chA = Math.atan2(y1 - 6.6, .9);
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(ch, .1, 27.6), V2.C ? V2.C.wallD : M.steel); m.position.set(s * (w - .45), (6.6 + y1) / 2, 6.2 + 13.8); m.rotation.z = s * chA; m.castShadow = m.receiveShadow = true; g.add(m); }
  for (const x of [-1.8, 1.8]) steel.push([SXU, sxM(x, y1 - .32, 20, .22, .3, 27.6)]);   // two beams along the roof
  // the racks: four shelves to 6.1 m, uprights at the frames, strapped crates (seeded) on each shelf
  const rx = w - .26 - .25, rd = .5;
  for (const s of [-1, 1]) {
    for (const y of [2.82, 3.92, 5.02, 6.12]) steel.push([SXU, sxM(s * rx, y, 20.3, rd, .05, 24.6)]);
    for (const z of ribs) if (z > 7.5 && z < 33) steel.push([SXU, sxM(s * (rx - rd / 2 + .03), (y0 + 6.2) / 2, z - .2, .05, 6.2 - y0, .05)]);
    for (const y of [2.85, 3.95, 5.05]) for (let z = 8.3; z < 32.4;) {
      const cw = .5 + r() * .7, chh = .45 + r() * .5, cd = .38 + r() * .08;
      if (z + cw > 32.4) break;
      if (ribs.some(q => Math.abs(q - (z + cw / 2)) < cw / 2 + .2)) { z += .3; continue; }   // a frame post: skip past it
      (r() < .25 ? cratesO : crates).push([SXU, sxM(s * (w - .26 - cd / 2 - .02), y + chh / 2 + .02, z + cw / 2, cd, chh, cw)]);
      straps.push([SXU, sxM(s * (w - .26 - cd / 2 - .02), y + chh / 2 + .02, z + cw / 2, cd + .012, chh + .012, .04)]);
      z += cw + .12 + r() * .3;
    }
    V2.sol.push({ x0: s < 0 ? -w : rx - rd / 2 - .05, x1: s < 0 ? -rx + rd / 2 + .05 : w, y0: y0 - .1, y1: 6.6, z0: 7.9, z1: 32.7 });
  }
  const crateM = std({ color: 0x55697a, roughness: .7, metalness: .2 }), crateO = std({ color: 0xb8762e, roughness: .7 }), strapM = std({ color: 0xd7a11e, roughness: .8 });
  sxMerge(frame, V2.C ? V2.C.trim : M.steel, g); sxMerge(steel, M.steel, g); sxMerge(crates, crateM, g); sxMerge(cratesO, crateO, g); sxMerge(straps, strapM, g, false);
  screen(g, 2.2, .3, 512, 70, (c, w2, h2) => label(c, w2, h2, 'ТРЮМ · 8 МЕСТ · СТЕЛЛАЖИ 4 ЯРУСА', { size: 30, bg: '#e3b021', fg: '#15181c', font: FT }), V(0, y1 - .55, 6.32), 0);

  // ---------- the light groups on v2: the rooms' lamps, red lamps along the decks and the hold, two red fills ----------
  V2.g.traverse(o => { if (!o.isPointLight || o.color.r > o.color.g * 2) return; const p = o.position, hold = p.y < D.up && p.z > 6; LG.lights.push({ l: o, base: o.color.clone(), zone: hold ? 'hold' : 'hab' }); });
  const rl = (x, y, z, zone) => { const s = lamp(V2.g, x, y, z, 0xff2a14, .55, 0); s.userData.cb = 1; LG.red.push({ s, z: zone === 'hold' ? 1 : -3 }); };
  for (let z = -20; z <= -4; z += 4) rl(0, D.upTop - .1, z, 'hab');
  for (let z = -18; z <= 2; z += 5) rl(0, D.lowTop - .1, z, 'hab');
  for (const s of [-1, 1]) for (let z = 9.5; z <= 31; z += 7) rl(s * (w - .3), 6.4, z, 'hold');
  for (const [x, y, z, d, zone] of [[0, D.up + 3, -14, 14, 'hab'], [0, D.low + 3.5, 20, 20, 'hold']]) { const l = new T.PointLight(0xff3018, 0, d, 1.6); l.position.set(x, y, z); V2.g.add(l); LG.redL.push({ l, zone }); }
}

// ================= radio, the visor line, the objective, the waypoint =================
const WHO = { esc1: 'СОКОЛ-1 · ЭСКОРТ', esc2: 'СОКОЛ-2 · ЭСКОРТ', traf: 'ОБЩИЙ КАНАЛ', hub: 'ДИСПЕТЧЕР СТ-400', dock: 'ДОК 2 · СТ-400', port: 'ДИСПЕТЧЕР КОВША', scan: 'ДОСМОТР КОВША', plant: 'ВОДООЧИСТКА КОВША', pirate: 'НЕИЗВЕСТНЫЙ БОРТ', pirB: 'БОЦМАН · «ЖАДНЫЙ»', pirS: 'ШНЫРЬ', pirR: 'РЖАВЫЙ', self: 'К-12' };
const COMMS = { q: [], cur: null, until: 0, at: 0 }, RLOG = [], SLOG = [];
// ctx 'fight': the line belongs to the interdiction and is dropped, or cut, the moment the fight is over
function radio(who, text, ctx) { COMMS.q.push({ who, text, ctx }); RLOG.push(WHO[who] + ': ' + text); }
const stale = m => m.ctx === 'fight' && !S.interdict;
let LINE_UNTIL = 0;
function say(text) { SLOG.push(text); const l = $('line'); l.textContent = text; l.hidden = false; LINE_UNTIL = now + 4.5; }
function commsTick() {
  COMMS.q = COMMS.q.filter(m => !stale(m));
  if (COMMS.cur && stale(COMMS.cur)) COMMS.until = Math.min(COMMS.until, COMMS.at + 1.2);
  if (COMMS.cur && now < COMMS.until) return;
  if (COMMS.q.length) {
    COMMS.cur = COMMS.q.shift(); COMMS.at = now; COMMS.until = now + clamp(1.6 + COMMS.cur.text.length * .05, 2.8, 6.5);
    $('commsW').textContent = WHO[COMMS.cur.who]; $('commsT').textContent = COMMS.cur.text;
    const c = $('comms'); c.hidden = false; c.classList.add('on'); play(COMMS.cur.who === 'self' ? 'chime' : 'radio');
  } else if (COMMS.cur) { COMMS.cur = null; $('comms').classList.remove('on'); }
}
const port = (x, y, z) => PORT_AT.clone().add(V(x, y, z));
const seatAt = () => SHIP.localToWorld(V(0, 2, -13.8));
const holdW = () => SHIP.localToWorld(V(0, 2.4, 5.5));
function tbSteps(back) {
  const st = back ? '9 · обратный груз' : '6 · разгрузка', lift = port(15, 1, 22), btn = port(18, 1.2, 19.5);
  if (back) {
    if (TB.load) return { s: st, t: 'Неси в свободный ряд трюма', i: 'Клик, когда загорится зелёный контур', at: holdW() };
    if (S.lift.load && S.lift.load.back) return { s: st, t: 'Лучом: картриджи с лифта', i: 'Наведи и клик', at: lift };
    if (BACK.some(b => b.where === 'floor')) return { s: st, t: 'Лучом: картриджи с пола ангара', i: '', at: null };
    return { s: st, t: 'Кнопка лифта на стойке', i: 'G: убрать луч, E: нажать кнопку', at: btn };
  }
  if (S.lift.load) return { s: st, t: 'Кнопка лифта на стойке', i: 'G: убрать луч, E: нажать. Лифт спустит платформу на склад', at: btn };
  if (TB.load) return { s: st, t: 'Неси на лифт', i: 'Зелёный контур над площадкой лифта, клик: поставить', at: lift };
  if (PAL.some(p => p.where === 'floor')) return { s: st, t: 'Лучом: платформа на полу ангара', i: 'Наведи и клик', at: null };
  return { s: st, t: 'Лучом: платформа в трюме', i: 'Наведи на неё и клик. Колесо: ближе, дальше', at: holdW() };
}
function cartSteps(back) {
  const st = back ? '9 · обратный груз' : '6 · разгрузка';
  if (S.lift.busy) return { s: st, t: back ? 'Лифт поднимает картриджи' : 'Лифт везёт платформу на склад', i: 'Около 5 секунд', at: null };
  if (TB.on || TB.load || PAL.concat(BACK).some(p => p.where === 'floor')) return tbSteps(back);
  const cartAtW = port(CARTG.g.position.x, 1.3, CARTG.g.position.z + 2.85);
  if (back) {
    if (S.lift.load && S.lift.load.back) { if (P.mode !== 'cart') return { s: st, t: 'Возьмись за тележку', i: 'Картриджи ждут на лифте. Или G: тяговый луч', at: cartAtW }; return { s: st, t: 'S: на лифт под платформу, клик: захват', i: '', at: port(15, 1, 22) }; }
    if (CART.load) return { s: st, t: 'W: в трюм, клик: поставить в ряд', i: 'Направляющая ведёт в свободный ряд', at: null };
    return { s: st, t: 'Кнопка лифта на стойке', i: P.mode === 'cart' ? 'F: вернуть пульт' : 'Лифт поднимет следующую платформу', at: port(18, 1.2, 19.5) };
  }
  if (S.lift.load) return { s: st, t: CART.s < 3 ? 'W: отъедь с лифта' : 'Кнопка лифта на стойке', i: P.mode === 'cart' ? 'F: вернуть пульт' : 'Лифт спустит платформу на склад водоочистки', at: port(18, 1.2, 19.5) };
  if (P.mode !== 'cart') return { s: st, t: 'Возьмись за тележку у лифта', i: 'Клик по ручке. Или G: тяговый луч, неси сам', at: cartAtW };
  if (!CART.load) return { s: st, t: 'W: в трюм под платформу, клик: захват', i: 'Синяя направляющая сама ведёт в нужный ряд', at: null };
  return { s: st, t: 'S: к лифту, клик: поставить', i: '', at: port(15, 1, 22) };
}
function flightObj(stepCor, stepApp) {
  if (S.interdict) return cmbObjective(stepCor);
  if (S.cor) return { s: stepCor, t: 'Коридор на ' + corLeg().name, i: S.cor.ph === 'spool' ? 'Разгон' : 'Борт ведёт двигатель коридора', at: null };
  if (!S.corDone[S.trip]) { const c = corCheck(); return { s: stepCor, t: c.ok ? 'J: прыжок в коридор' : 'К маяку коридора', i: c.ok ? 'Ось и скорость в норме' : 'Ось до 5°, скорость до 120. Сейчас: ' + c.why, at: corLeg().b }; }
  return null;
}
function objective() {
  if (S.ended) return { s: 'рейс закрыт', t: 'Фильтры в Ковше, цены на СТ-400 обновлены', i: '', at: null };
  { const b = bdObjective(); if (b) return b; }   // wave 3: the boarding, on foot or in the seat (06l)
  if (S.trip === 'out' && !S.landed) {
    if (!S.manifest) return { s: '1 · заказ', t: 'Возьми заказ на фильтры для Ковша', i: 'Терминал под доской заказов, кнопка на экране', at: V(-15.55, 1.55, 12) };
    if (S.loading === 0) return TB.on ? { s: '2 · погрузка', t: 'Лучом: платформа со стеллажа', i: 'Стеллаж справа от корабля. Или G: убрать луч, пульт дока', at: V(12.1, 1.5, -1) } : { s: '2 · погрузка', t: 'Пульт дока 2: погрузка', i: 'Пульт за кормой корабля. Или G: тяговый луч, грузишь сам', at: V(-5.6, 1.4, 12.75) };
    if (S.loading === 1 && S.beamLoad) { const n = PAL.filter(p => p.where === 'hold').length; return TB.load ? { s: '2 · погрузка', t: 'Неси в свободный ряд трюма', i: 'В трюме ' + n + ' из 2. Клик у зелёного контура', at: holdW() } : { s: '2 · погрузка', t: TB.on ? 'Лучом: следующая платформа со стеллажа' : 'G: тяговый луч', i: 'В трюме ' + n + ' из 2', at: V(12.1, 1.5, -1) }; }
    if (S.loading === 1) return { s: '2 · погрузка', t: 'Манипулятор грузит через верхний люк', i: 'Пока он работает, можно осмотреть пломбы на дверях контейнеров', at: null };
    if (S.loading === 2) return { s: '2 · приёмка', t: 'Подпиши приёмку на браслете', i: 'Tab, вкладка «Груз». Нарушенную пломбу можно записать оговоркой, если её заметил', at: null };
    if (P.mode !== 'seat') return { s: '3 · вылет', t: 'В рубку: рампа, дверь в носу трюма, жилой модуль', i: 'Клик по креслу: сесть', at: seatAt() };
    if (!S.power) return { s: '3 · вылет', t: 'Включи питание борта', i: 'Под экранами, справа на пульте: подними красный колпачок, щёлкни тумблер', at: SHIP.localToWorld(V(.37, 2.18, -14.57)) };
    if (S.clamped) return { s: '3 · вылет', t: S.clear ? 'Захваты отпускают' : 'R или жёлтая кнопка: запрос диспетчеру', i: S.clear ? '' : 'Мышь: оглядеться', at: null };
    const f = flightObj('4 · коридор'); if (f) return f;
    if (!S.landClear) return { s: '5 · подход', t: 'R: запросить посадку у Ковша', i: 'Диспетчер слышит с 3 км', at: port(0, 9, 32) };
    return { s: '5 · подход', t: 'Площадка 3 в ангаре', i: 'Сядь в круг красных огней медленнее 2,5 м/с, захваты сработают сами. L: посадочный луч с 250 м', at: port(0, 2, 0) };
  }
  if (S.trip === 'out') {
    if (S.unloaded < palNeed()) { if (P.mode === 'seat') return { s: '6 · разгрузка', t: 'F: встать', i: 'Рампа опущена, тележка у лифта', at: null }; return cartSteps(false); }
    if (!S.receipt) return { s: '7 · расчёт', t: 'Терминал приёмки: получить расчёт', i: 'У стены справа от лифта', at: port(19.45 + PW, 1.5, 13) };
    if (S.after < 2) return { s: '8 · последствия', t: 'Водоочистка за окном слева, доска цен справа', i: 'Расчёт на браслете: Tab, вкладка «Контракт»', at: port(-22 - PW, 8, -6) };
    if (S.backTaken && S.backLoaded < 2 && BACK.some(b => b.where !== 'hold')) return cartSteps(true);
    if (P.mode !== 'seat') return { s: '9 · обратный рейс', t: S.backTaken ? 'В кабину, кресло' : 'Взять обратный груз или лететь пустым', i: S.backTaken ? '' : 'Терминал приёмки, или кресло и R', at: S.backTaken ? seatAt() : port(19.45 + PW, 1.5, 13) };
    return { s: '9 · обратный рейс', t: S.clear ? 'Захваты отпускают' : 'R: запросить выход у Ковша', i: '', at: null };
  }
  if (!S.clamped || S.beam || SNAP) {
    if (S.beam) return { s: '10 · возвращение', t: 'Луч ведёт К-12 в док', i: 'Руки с ручки', at: null };
    const f = flightObj('10 · коридор'); if (f) return f;
    if (!S.dockReq) return { s: '10 · возвращение', t: 'R: запросить док у СТ-400', i: '', at: V(0, 9, -40) };
    return { s: '10 · возвращение', t: 'К доку 2: луч возьмёт с 250 м', i: 'Или зайди сам: захваты ниже 1,5 м на скорости до 2,5', at: V(0, 9, -40) };
  }
  return { s: '10 · возвращение', t: S.docked ? 'Манипулятор снимает картриджи' : 'Захваты', i: '', at: null };
}
function navTarget() {
  const o = objective(); if (!o.at) return null;
  return { name: o.t.replace(/^[A-ZА-Я]: /, '').slice(0, 26), at: o.at };
}
let OBJ_KEY = '';
const _v = V();
function hud(dt) {
  const o = objective(), key = o.s + o.t + o.i;
  if (key !== OBJ_KEY) {
    const el = $('obj'); el.hidden = P.mode === 'seat';
    if (OBJ_KEY && OBJ_KEY.split('·')[0] !== key.split('·')[0]) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
    OBJ_KEY = key; el.innerHTML = `<small>${o.s.toUpperCase()}</small><b>${o.t}</b>${o.i ? `<i>${o.i}</i>` : ''}`;
  }
  { const inSeat = P.mode === 'seat'; $('obj').hidden = inSeat; $('comms').style.visibility = inSeat ? 'hidden' : '';   // in the seat the task and the radio live on the hologram and the comm screen, never on the glass
    if (inSeat !== hud.seatWas) { hud.seatWas = inSeat; if (!inSeat) OBJ_KEY = ''; } }
  const wp = $('wp');
  if (o.at && !S.ended && !FOOT.wristOn) {   // the band's route tab has the distance while it is up
    const st = $('view').getBoundingClientRect ? $('view').getBoundingClientRect() : { width: 1280, height: 720 };
    _v.copy(o.at).project(camera); let x = _v.x, y = _v.y; const behind = _v.z > 1;
    if (behind) { x = -x; y = -y; }
    const edge = behind || Math.abs(x) > .92 || Math.abs(y) > .9;
    if (edge) { const m = Math.max(Math.abs(x) / .92, Math.abs(y) / .88, 1e-3); x /= m; y /= m; if (behind && Math.abs(y) < .88) y = -.88; }
    wp.hidden = false; wp.classList.toggle('edge', edge);
    wp.style.left = ((x * .5 + .5) * st.width) + 'px'; wp.style.top = ((-y * .5 + .5) * st.height) + 'px';
    const d = o.at.distanceTo(camera.position);
    $('wpL').textContent = d > 2000 ? (d / 1000).toFixed(1) + ' км' : Math.round(d) + ' м';
  } else wp.hidden = true;
  const f = $('focus');
  if (FOCUS) { f.hidden = false; f.textContent = FOCUS.name; $('cross').classList.add('on'); } else { f.hidden = true; $('cross').classList.remove('on'); }
  if (LINE_UNTIL && now > LINE_UNTIL) { $('line').hidden = true; LINE_UNTIL = 0; }
  commsTick();
  const mode = flying() || (P.mode === 'seat' && (S.cor || S.beam)) ? 'fly' : P.mode === 'seat' ? 'seat' : P.mode === 'walk' && TB.on ? 'tbeam' : P.mode;
  // the key hints show for a few seconds after each change of mode, then fade out so they never sit over the screens;
  // H shows them again (06-flow onKey)
  const kb = $('keys'); if (hud.keysT === undefined) hud.keysT = now;
  if (mode !== hud.mode) { hud.keysT = now; kb.classList.remove('fade'); }
  else if (now - hud.keysT > 6) kb.classList.add('fade');
  if (mode !== hud.mode) {
    hud.mode = mode;
    $('kctx').innerHTML = {
      walk: '<b>WASD</b> идти <b>Shift</b> быстрее <b>клик</b> или <b>E</b> взять, нажать <b>Tab</b> браслет <b>G</b> тяговый луч',
      tbeam: '<b>тяговый луч</b> <b>клик</b> поднять, поставить у зелёного контура <b>колесо</b> ближе, дальше <b>G</b> убрать <b>WASD</b> идти',
      cart: '<b>пульт</b> <b>W/S</b> вдоль направляющей <b>мышь</b> камера мачты <b>клик</b> магнитный захват <b>F</b> вернуть пульт',
      seat: '<b>клик</b> тумблеры на планке под экранами <b>R</b> диспетчер <b>F</b> встать <b>мышь</b> оглядеться <b>Tab</b> браслет',
      fly: '<b>W/S</b> тяга <b>мышь</b> ручка <b>F</b> рука: курсор, колесо приближает, ПКМ фокус <b>Z</b> или <b>ПКМ</b> вертеть головой <b>ЛКМ</b> огонь <b>P</b> оружие <b>1/2/3</b> питание: бой, щит, бег <b>T</b> цель <b>B</b> сброс <b>A/D</b> стрейф <b>Space/C</b> вверх, вниз <b>Q/E</b> крен <b>R</b> диспетчер <b>J</b> коридор <b>L</b> луч <b>V</b> угловая камера <b>Tab</b> браслет'
    }[mode] || '';
  }
  // flight readout and the virtual stick
  const fl = $('fly'), sk = $('stick');
  if (P.mode === 'seat' && !S.clamped && !holoOn() && !FOOT.wristOn) {
    fl.hidden = false; sk.hidden = !flying();
    const m = shipMass(), sp = S.cor && S.cor.ph === 'travel' ? '—' : SH.vel.length().toFixed(0);
    fl.innerHTML = `<b>${sp}</b> м/с <span>масса ${m.toFixed(1).replace('.', ',')} т · разгон ${(THRUST / m).toFixed(1).replace('.', ',')} м/с²</span>`;
    $('stickDot').style.transform = `translate(${STICK.x * 30}px, ${STICK.y * 30}px)`;
  } else { fl.hidden = true; sk.hidden = true; }
  const ch = $('charge');
  if (S.interdict && !holoOn()) {
    ch.hidden = false; $('chargeFill').style.width = Math.round(S.interdict.charge * 100) + '%';
    ch.classList.toggle('in', S.interdict.inCone); ch.classList.toggle('tele', !!S.interdict.tele);
    $('chargeL').textContent = S.interdict.tele ? 'ЗАЛП: СТРЕЙФ' : S.interdict.inCone ? 'ЗАРЯД КОРИДОРА' : 'НОС НА КОЛЬЦО: ' + Math.round(S.interdict.ang || 0) + '°';
  } else ch.hidden = true;
  FLASH = Math.max(0, FLASH - dt * 2); $('flash').style.opacity = FLASH * .55;
}
function endCard() {
  const R = S.receipt || calcReceipt();
  const lines = R.lines.map(l => `<tr><td>${l[0]}</td><td>${l[1] > 0 ? '+' : l[1] < 0 ? '−' : ''}${fmt(Math.abs(l[1]))}</td></tr>`).join('');
  $('endB').innerHTML = `<table class="rc">${lines}<tr class="tot"><td>Итого за фильтры</td><td>${fmt(R.total)} кр</td></tr></table>
    <p>Время от подписи до склада: ${mmss(R.time)} при норме 15:00. ${S.backLoaded >= 2 ? 'Картриджи довезены на СТ-400: ещё 1 400 кр по следующей накладной.' : 'Обратно летел пустым.'}</p>
    <p>Фильтры в Ковше: 312 → ${S.portPrice.filt} кр. На доске СТ-400 эта цена появилась, только когда ты её привёз.</p>`;
  $('end').hidden = false; if (!TEST && document.exitPointerLock) document.exitPointerLock();
}

// ================= checkpoints =================
const CPS = [['start', 'Доска заказов'], ['load', 'Погрузка в доке'], ['seat', 'В кресле, груз принят'], ['corr', 'У маяка коридора'], ['jump', 'Прыжок в коридор'], ['intercept', 'Перехват пиратов'], ['board-win', 'Абордаж: на пирата'], ['board-lose', 'Абордаж: оборона'], ['approach', 'Подход к Ковшу'], ['unload', 'Разгрузка тележкой'], ['receipt', 'Расчёт и последствия'], ['back', 'Обратный рейс'], ['v2', 'К-12: осмотр в космосе']];
function cpLoaded() { PAL.forEach((p, i) => { putAt(p, SHIP, HOLD[i]); p.where = 'hold'; p.slot = i; }); S.manifest = 2; S.loading = 2; }
function cpAccepted() { cpLoaded(); S.loading = 3; S.accept = 'clean'; S.tAccept = now - 120; }
function cpFly(pos) { S.clamped = false; S.clear = true; RAMP.target = 0; SH.ramp = 0; P.mode = 'seat'; SHIP.position.copy(pos); SHIP.quaternion.identity(); }
function cpAtPort() {
  cpAccepted(); S.corDone.out = true; S.intDone.out = true; S.scan = 2; S.landClear = true; S.landed = true; S.clamped = true; S.clear = false;
  SHIP.position.copy(PORT_AT).add(DOCKOFF); SHIP.quaternion.identity(); SH.ramp = 1; RAMP.target = 1; S.tAccept = now - 300;
  for (const l of PADL.list) l.material.color.set(0x7fd8a0).multiplyScalar(3);
  PADL.ff.material.uniforms.c.value.set(0x7fd8a0);
}
function applyCheckpoint(cp) {
  if (TB.load) { tbSee(TB.load, false); TB.load = null; } tbOff();
  if (cp === 'load') { S.manifest = 2; P.pos.set(-5.6, 0, 15.3); P.yaw = 0; P.pitch = -.25; }
  else if (cp === 'seat') { cpAccepted(); P.mode = 'seat'; }
  else if (cp === 'corr') { cpAccepted(); cpFly(V(0, 9, -480)); SH.vel.set(0, 0, -25); }
  else if (cp === 'jump') {
    cpAccepted(); cpFly(BEACON_HUB.clone().add(V(0, 0, -20)));
    const dir = DROP_PORT.clone().sub(SHIP.position).normalize();
    S.cor = { ph: 'travel', t: 0, a: SHIP.position.clone(), b: DROP_PORT.clone(), dir, u: .47, dur: 24, plan: true, q0: SHIP.quaternion.clone() };
  }
  else if (cp === 'intercept' || /^board-/.test(cp)) {   // ?start=intercept: in the corridor, a breath before the pirates pull K-12 out
    cpAccepted(); cpFly(BEACON_HUB.clone().add(V(0, 0, -20)));
    const dir = DROP_PORT.clone().sub(SHIP.position).normalize(), a = SHIP.position.clone();
    S.cor = { ph: 'travel', t: 0, a, b: DROP_PORT.clone(), dir, u: .6, dur: 24, plan: true, q0: SHIP.quaternion.clone() };
    SHIP.position.copy(a).lerp(S.cor.b, ease(.6)); SHIP.lookAt(SHIP.position.clone().sub(dir)); S.tAccept = now - 60;
  }
  else if (cp === 'approach') { cpAccepted(); S.corDone.out = true; S.intDone.out = true; cpFly(DROP_PORT.clone()); SH.vel.set(0, 0, -35); }
  else if (cp === 'unload') { cpAtPort(); P.mode = 'walk'; P.pos.copy(port(11.8, 0, 26.6)); P.yaw = 0; P.pitch = -.2; }
  else if (cp === 'receipt') {
    cpAtPort(); for (const p of PAL) { if (p.g.parent) p.g.parent.remove(p.g); p.where = 'plant'; } S.unloaded = 2; S.tDone = now;
    P.mode = 'walk'; P.pos.copy(port(17.3 + PW, 0, 13)); P.yaw = -Math.PI / 2; P.pitch = -.15;
  }
  else if (cp === 'v2') {   // the K-12 to look round: held still in open space, the pilot on the bridge; F stands up, the decks
    // and the lifts can be walked (the ship counts as clamped: nothing flies), the docks are not built for it yet
    cpAccepted(); cpFly(V(0, 9, -1100)); SH.vel.set(0, 0, 0); S.clamped = true; S.landed = false; P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = SEAT_REST;
  }
  else if (cp === 'back') {
    cpAtPort(); for (const p of PAL) { if (p.g.parent) p.g.parent.remove(p.g); p.where = 'plant'; } S.unloaded = 2; S.tDone = now - 200;
    S.receipt = calcReceipt(); S.wallet += S.receipt.total; S.after = 2; PLANT.k = 1; S.backTaken = true;
    BACK.forEach((b, i) => { putAt(b, SHIP, HOLD[i]); b.where = 'hold'; b.slot = i; }); S.backLoaded = 2;
    S.receiptTaken = true; S.receiptSeen = true; P.mode = 'seat';
  }
  if (!['start', 'load', 'seat'].includes(cp)) { S.power = true; POWER.sw = 1; POWER.swT = 1; POWER.guard = POWER.guardT = 1; }
  if (P.mode === 'seat') { P.look.yaw = 0; P.look.pitch = S.power ? SEAT_REST : SEAT_DARK; }
  redrawAll(); SCR.portBoard.userData.tex.redraw();
  storySync();
  if (/^board-/.test(cp)) boardCheckpoint(cp);   // wave 3 (06l): straight into the interception, then to the boarding
}

// ================= effects =================
const STREAK = (() => {
  const N = 420, pos = new Float32Array(N * 6), base = [], r = rng(17);
  for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, rr = 25 + r() * 260; base.push([Math.cos(a) * rr, Math.sin(a) * rr, r() * 1600]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, base, pos, off: 0, k: 0 };
})();
const BEAMFX = new T.Mesh(new T.CylinderGeometry(2.2, 9, 1, 24, 1, true), new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
BEAMFX.geometry.translate(0, .5, 0); BEAMFX.geometry.rotateX(Math.PI / 2); BEAMFX.visible = false; scene.add(BEAMFX);
function fx(dt) {
  const t = now;
  vibeTick(dt);
  for (const b of blinkers) b.b.visible = ((t / b.per + b.ph) % 1) < .14;
  if (HUBFF.m) HUBFF.m.material.uniforms.t.value = t; if (PADL.ff) PADL.ff.material.uniforms.t.value = t;
  if (HUBRING.g) HUBRING.g.rotation.z += dt * .018;
  // roof doors, ramp
  SH.roofA = clamp(SH.roofA + Math.sign(ROOF.target - SH.roofA) * dt * .5, 0, 1);
  for (const r of SH.roof) r.piv.rotation.z = -r.s * smooth(SH.roofA) * 2.55;
  SH.ramp = clamp(SH.ramp + Math.sign(RAMP.target - SH.ramp) * dt * .4, 0, 1);
  SH.rampPiv.rotation.x = lerp(-Math.PI / 2, .2475, smooth(SH.ramp));
  SH.holdLight.intensity = 1.25 + .6 * Math.max(SH.ramp, SH.roofA);   // never under 1.2: the boxes read even with the ramp shut
  // engines
  const th = S.cor ? 1.4 : S.clamped ? 0 : .25 + SH.thr;
  for (const e of SH.engines) { const s = 2 + th * 4.5; e.fl.scale.set(s, s, 1); e.fl.material.color.setRGB(.5 * th, .8 * th, 1.4 * th); e.nz.material.color.setRGB(.15 * th, .35 * th, .7 * th); if (e.ring) e.ring.material.color.setRGB(.4 + .8 * th, .7 + 1.2 * th, 1.2 + 1.6 * th); }
  SH.strobe.material.color.setRGB(1, 1, 1).multiplyScalar(!S.clamped && (t % 1.3) < .06 ? 6 : 0);
  for (const c of HUB_CLAMPS) c.position.y = lerp(c.position.y, S.clamped && S.where === 'hub' && !S.beam ? 0 : -.45, 1 - Math.exp(-dt * 4));
  for (const c of PADL.clamps) c.position.y = lerp(c.position.y, S.clamped && S.where === 'port' ? 0 : -.45, 1 - Math.exp(-dt * 4));
  if (S.landClear && !S.landed) for (const [i, l] of PADL.list.entries()) l.material.color.set(((t * 8 - i) % 16 + 16) % 16 < 3 ? 0x7fd8a0 : 0x2a3a2e).multiplyScalar(3);
  // the plant
  const k = PLANT.k;
  for (const tk of PLANT.tanks) tk.material.emissiveIntensity = k * 1.8 * (.85 + .15 * Math.sin(t * 2 + tk.id));
  PLANT.light.intensity = k * 3; PLANT.bubbles.material.opacity = k * .8;
  if (k > 0) { const p = PLANT.bubbles.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (.6 + (i % 7) * .12); if (y > 10) y = 3; p.setY(i, y); } p.needsUpdate = true; }
  // scan sweep
  SCANG.sweep.material.opacity = S.scan === 1 ? .12 + .12 * Math.sin(t * 9) : 0;
  // corridor streaks
  const want = S.cor ? (S.cor.ph === 'spool' ? clamp(S.cor.t / 3.5, 0, 1) : S.cor.ph === 'travel' ? 1 : 0) : 0;
  STREAK.k = lerp(STREAK.k, want, 1 - Math.exp(-dt * 3));
  STREAK.m.visible = STREAK.k > .01;
  if (STREAK.m.visible) {
    STREAK.m.position.copy(camera.position); STREAK.m.quaternion.copy(SHIP.quaternion);
    STREAK.off += dt * (200 + 2400 * STREAK.k); const L = 6 + 140 * STREAK.k * STREAK.k;
    STREAK.base.forEach((b, i) => { const z = ((b[2] + STREAK.off) % 1600) - 800; STREAK.pos.set([b[0], b[1], z - L, b[0], b[1], z], i * 6); });   // nose is -z: streaks come from ahead and rush past
    STREAK.m.geometry.attributes.position.needsUpdate = true; STREAK.m.material.opacity = .55 * STREAK.k;
  }
  // the beam
  if (S.beam) {
    const em = S.beam.sp.em, d = SHIP.position.clone().add(V(0, 3, 3)).sub(em);
    BEAMFX.visible = true; BEAMFX.position.copy(em); BEAMFX.scale.set(1, 1, d.length()); BEAMFX.lookAt(SHIP.position.clone().add(V(0, 3, 3)));
    BEAMFX.material.opacity = .1 + .05 * Math.sin(t * 6);
  } else BEAMFX.visible = false;
  // tracers, the escape ring
  for (const tr of PIRATE.tracers) if (tr.m.visible) { tr.life -= dt; tr.m.position.addScaledVector(tr.v, dt); tr.m.lookAt(tr.m.position.clone().add(tr.v)); if (tr.life <= 0) tr.m.visible = false; }
  if (ESC.visible) { ESC.lookAt(SHIP.position); const s = 1 + .06 * Math.sin(t * 4); ESC.scale.set(s, s, s); }
  if (S.interdict && S.interdict.tele) for (const c of PIRATE.children) if (c.isSprite) c.material.color.setRGB(4 + 4 * Math.sin(t * 30), .4, .3);
}

// ================= the camera, sound levels, the loop =================
let DASH_T = 0;
function placeCamera(dt) {
  SHIP.updateMatrixWorld();
  if (P.mode === 'seat') {
    camera.position.copy(SHIP.localToWorld(SEAT_EYE.clone()));
    seatView(dt);   // free look, F with its cursor, zoom and focus, the way back to the nose (06d)
    camera.position.add(CK.lean.clone().add(V(Math.sin(P.look.yaw) * .07, 0, -Math.abs(Math.sin(P.look.yaw)) * .03)).applyQuaternion(SHIP.quaternion));
    camera.quaternion.copy(SHIP.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(P.look.pitch, P.look.yaw, 0, 'YXZ')));
    cmbHead(dt);
    if (SEATMOVE.t < 1) { SEATMOVE.t = Math.min(1, SEATMOVE.t + dt / .7); const k = smooth(SEATMOVE.t); camera.position.lerpVectors(SEATMOVE.from, camera.position, k); camera.quaternion.slerpQuaternions(SEATMOVE.q, camera.quaternion, k); }
  } else {
    if (P.mode === 'cart') remoteCam(dt);
    else {
      camera.position.set(P.pos.x, P.pos.y + EYE + Math.sin(P.bob * 2) * .025, P.pos.z);
      camera.quaternion.setFromEuler(new T.Euler(P.pitch, P.yaw, 0, 'YXZ'));
    }
  }
  if (SHAKE > 0) { const s = SHAKE * SHAKE * .05; camera.position.add(V((Math.random() - .5) * s, (Math.random() - .5) * s, (Math.random() - .5) * s)); SHAKE = Math.max(0, SHAKE - dt * 1.6); }
  sky.position.copy(camera.position);
  camera.updateMatrixWorld();
}
// the cart's remote: the pilot unclips the pad from the handle and drives from the cart's own mast camera,
// high behind the load, so the containers never fill the view. Mouse swings the mast around the cart.
const RCAM = { pos: null, look: V(), yaw: 0, pitch: 0 };
function remoteCam(dt) {
  const pa = CART.path, s = clamp(CART.s, 0, pa.tot);
  let g = pa.seg[0]; for (const q of pa.seg) if (s >= q.s0 - 1e-6) g = q;
  const dir = g.b.clone().sub(g.a).setY(0).normalize(), c = cartAt(s);
  const back = dir.clone().negate().applyAxisAngle(V(0, 1, 0), RCAM.yaw);
  const inside = c.z < 13.6, hgt = (inside ? 3.9 : 4.6) + RCAM.pitch;
  const want = c.clone().addScaledVector(back, inside ? 3.0 : 3.8); want.y = c.y + hgt;
  if (inside) { want.y = Math.min(want.y, V2ON ? 7.2 : 5.5); want.x = clamp(want.x, -3.3, 3.3); want.z = Math.max(want.z, -1.5); }
  const look = c.clone().addScaledVector(dir, 3.2); look.y = c.y + .7;
  const w = PORT_AT.clone().add(want), l = PORT_AT.clone().add(look);
  if (!RCAM.pos) { RCAM.pos = w.clone(); RCAM.look.copy(l); }
  const k = 1 - Math.exp(-dt * 5); RCAM.pos.lerp(w, k); RCAM.look.lerp(l, k);
  camera.position.copy(RCAM.pos); camera.up.set(0, 1, 0); camera.lookAt(RCAM.look);
}
function sound(gm, cm, lm) {
  if (!A.ctx) return;
  const inside = S.where !== 'space' && (P.mode !== 'seat' || S.clamped);
  setLoop('hum', inside ? .07 : .015, S.where === 'port' ? 110 : 150);
  const fl = P.mode === 'seat' && !S.clamped;
  setLoop('eng', fl ? .03 + SH.thr * .14 : 0, 180 + SH.thr * 520);
  setLoop('engT', fl ? .015 + SH.thr * .035 : 0, 500, 38 + SH.thr * 30);
  setLoop('whoosh', STREAK.k * .22, 500 + STREAK.k * 1500);
  setLoop('motor', (gm || lm || cm > .1) && P.mode !== 'seat' ? .05 : gm ? .02 : 0, 500, gm ? 55 : lm ? 70 : 90);
  setLoop('water', S.where === 'port' && P.mode !== 'seat' ? PLANT.k * .05 : 0);
}
function tick(dt) {
  now += dt;
  for (let i = LATER.length - 1; i >= 0; i--) if (now >= LATER[i].at) { const f = LATER[i].f; LATER.splice(i, 1); f(); }
  S.where = SHIP.position.distanceTo(V(0, 9, 0)) < 700 ? 'hub' : SHIP.position.distanceTo(PORT_AT) < 900 ? 'port' : 'space';
  const gm = armTick(dt); gantrySet(); v2LiftTick(dt);
  if (SNAP) snapTick(dt);
  else if (S.beam) beamTick(dt);
  else if (S.interdict) { flyTick(dt); interdictTick(dt); }
  else if (S.cor) corTick(dt);
  else if (!S.clamped && P.mode === 'seat') flyTick(dt);
  dockTick(); scanTick();
  const cm = cartTick(dt), lm = liftTick(dt); afterTick();
  if (P.mode === 'walk') walk(dt);
  lifeTick(dt);
  placeCamera(dt);
  tbTick(dt);
  FOCUS = pickUnder();
  cockpitTick(dt);
  combatFrame(dt);
  wristTick(dt);   // the band on the left forearm, Tab in every mode (06n)
  trafficTick(dt); storyTick(dt); interiorTick(dt); perfWatch();
  fx(dt); hud(dt); faceTick(); sound(gm, cm, lm);
}
function resize() {
  if (TEST) return;
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
let last = 0;
function frame(ms) {
  if (window.__freeze) { requestAnimationFrame(frame); return; }   // the shooting stand drives the ticks and the frames itself
  const dt = Math.min(.05, Math.max(0, (ms - last) / 1000)); last = ms;
  if (started && !S.ended) tick(dt); else { placeCamera(dt); fx(dt); }
  perfFrame(dt);
  audioTick();
  drawFrame();
  pipRender();
  requestAnimationFrame(frame);
}

// a measurement for the shooting stand: the door sound 5 m to the left, rendered offline through the same panner
async function audioProbe(dx = -5) {
  const OC = window.OfflineAudioContext; if (!OC) return null;
  const c = new OC(2, 48000, 48000), o = new T.Object3D(); o.updateMatrixWorld();
  setListener(c, o);
  const p = mkPan(c, V(dx, 0, 0)); p.connect(c.destination);
  const nb = c.createBuffer(1, 24000, 48000), d = nb.getChannelData(0); let seed = 3; for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 2147483647 * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = nb; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3800; s.connect(f); f.connect(p); s.start();
  const b = await c.startRendering(), rms = ch => { const x = b.getChannelData(ch); let a = 0; for (let i = 0; i < x.length; i++) a += x[i] * x[i]; return Math.sqrt(a / x.length); };
  const L = rms(0), R = rms(1); return { L, R, ratio: L / Math.max(1e-9, R) };
}
// ================= boot =================
v2Finish();   // only the v2 K-12's own parts show (02s5): the old hull is built and hidden until its code goes
collectPicks();
{
  const m = /risk=(first|always|never)/.exec(HASH); if (m) S.risk = m[1]; else { try { const r = sessionStorage.getItem('cargoRisk'); if (/^(first|always|never)$/.test(r || '')) S.risk = r; } catch (err) {} }
  const c = /cp=([\w-]+)/.exec(HASH), st = /start=([\w-]+)/.exec((TEST ? '' : location.search) + HASH);   // ?start=intercept: the debug start (06j)
  const cp = st && CPS.some(x => x[0] === st[1]) ? st[1] : c && CPS.some(x => x[0] === c[1]) ? c[1] : 'start';
  applyCheckpoint(cp);
  perfInit();
  if (!TEST) {
    for (const id of ['cp', 'cp0']) { const s = $(id); for (const [v, n] of CPS) { const o = document.createElement('option'); o.value = v; o.textContent = n; s.appendChild(o); } s.value = cp; s.addEventListener('change', () => goHash('cp=' + s.value + '&risk=' + S.risk + (/seal=\w+/.exec(HASH) ? '&' + /seal=\w+/.exec(HASH)[0] : ''))); }
    const rk = $('risk'); rk.value = S.risk; rk.addEventListener('change', () => { S.risk = rk.value; try { sessionStorage.setItem('cargoRisk', S.risk); } catch (err) {} });
    const begin = () => { started = true; $('start').hidden = true; $('keys').hidden = false; audioStart(); lockMouse(); };
    $('go').addEventListener('click', begin);
    $('go2').addEventListener('click', () => goHash('cp=seat&risk=' + S.risk + (/seal=\w+/.exec(HASH) ? '&' + /seal=\w+/.exec(HASH)[0] : '')));
    for (const id of ['again', 'endAgain']) $(id).addEventListener('click', () => goHash('risk=' + S.risk + (/seal=\w+/.exec(HASH) ? '&' + /seal=\w+/.exec(HASH)[0] : '')));
    addEventListener('resize', resize); resize();
    placeCamera(0); redrawAll();
    requestAnimationFrame(frame);
    if (/dev/.test(HASH)) window.__dev = { MAT: M, stand, audioProbe, swCurve, SW_MID, PORT, HOLO, INT, SUNSH, CONT, GLOW: typeof GLOW !== "undefined" ? GLOW : null, frameNow: () => { perfFrame(1 / 60); drawFrame(); pipRender(); }, POST, tbClick, tbToggle, click, PERF, perfFrame: () => perfFrame(1 / 60), pip: pipRender, TRAF, ESCORT, STORY, S, P, SHIP, SH, PAL, BACK, HOLD, RAMP, PORT_AT, TB, CK, CKV, K, PIP, TPACK, PORTAL, act, applyCheckpoint, tick, placeCamera, camera, scene, renderer, begin, seatFocus, seatWheel, seatMouse, pickUnder, wrist: WRIST_API, focus: () => FOCUS, sit: () => act('seat'), now: () => now };
  } else {
    started = true;
    window.__slice = { V2, DOCKOFF, AL_OFF, walkWorld: () => walkWorld(), floorAt, blockedAt, plainBox, TBG, SW_T, SW_MID, swCurve, PERF, perfWatch, CK, SEAT_EYE, SOL, camFeed, TRAF, ESCORT, STORY, BEATS, trafficTick, storyTick, storySync, escortTick, VIBE, TB, tbClick, tbToggle, tbTick, tbSpots, S, P, K, STICK, SHIP, SH, PAL, BACK, CONT, CART, ARM, wrist: WRIST_API, RLOG, SLOG, PORT_AT, BEACON_HUB, BEACON_PORT, DROP_PORT, DROP_HUB, HOLD,
      tick: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) tick(dt); }, act, button, onKey, click, cartClick, liftButton, corCheck, objective, applyCheckpoint, fwd, shipMass, calcReceipt,
      focus: () => FOCUS, now: () => now, picks: () => PICKS, camera, scene, PIRS, CMB, MODS, WEAR, FIRE, palNeed, LIFE };
  }
}
}
