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
function panelTex(seed, c, rep) {
  // painted steel plates with seams and a little grime
  const n = valueNoise(seed, 6), m = valueNoise(seed + 5, 30), r = rng(seed);
  return dataTex(256, 256, (x, y) => {
    const u = x / 256, v = y / 256;
    const seam = (x % 128 < 2 || y % 64 < 2) ? .55 : 1;
    const rivet = ((x % 128 - 8) ** 2 + (y % 64 - 6) ** 2 < 5 || (x % 128 - 120) ** 2 + (y % 64 - 6) ** 2 < 5) ? 1.25 : 1;
    const g = (.88 + (n(u, v) - .5) * .25 + (m(u, v) - .5) * .12 + (r() - .5) * .05) * seam * rivet;
    return [c[0] * g, c[1] * g, c[2] * g];
  }, true, rep);
}
function dirtyPanelTex(seed, c, rep) {
  const n = valueNoise(seed, 6), m = valueNoise(seed + 5, 30), d = valueNoise(seed + 11, 3), r = rng(seed);
  return dataTex(512, 512, (x, y) => {
    const u = x / 512, v = y / 512;
    const seam = (x % 256 < 3 || y % 128 < 3) ? .55 : 1;
    const rivet = ((x % 256 - 14) ** 2 + (y % 128 - 10) ** 2 < 10 || (x % 256 - 242) ** 2 + (y % 128 - 10) ** 2 < 10) ? 1.2 : 1;
    const dirt = clamp((d(u, v) - .45) * 2.2, 0, .5) + ((x % 256 > 90 && x % 256 < 110) || (x % 256 > 146 && x % 256 < 166) ? .12 * m(u, v * 4) : 0);   // patches and two worn tracks
    const g = (.86 + (n(u, v) - .5) * .25 + (m(u, v) - .5) * .14 + (r() - .5) * .06) * seam * rivet * (1 - dirt);
    return [c[0] * g * (1 - dirt * .1), c[1] * g, c[2] * g * (1 + dirt * .05)];
  }, true, rep);
}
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
  steel: std({ color: 0x7c848c, metalness: .75, roughness: .42, roughnessMap: grimeTex(11, .45, .35, [4, 4]) }),
  dark: std({ color: 0x23282f, metalness: .55, roughness: .6 }),
  hull: std({ map: panelTex(21, [150, 154, 158], [3, 2]), metalness: .5, roughness: .5, roughnessMap: grimeTex(22, .5, .4, [3, 2]) }),
  hullDark: std({ map: panelTex(23, [72, 78, 86], [3, 2]), metalness: .5, roughness: .55 }),
  paint: std({ color: 0xd99a2b, metalness: .25, roughness: .5, roughnessMap: grimeTex(24, .5, .4, [2, 2]) }),
  // deck plate: roughness between .56 and .79 (no mirror hot spots), dirt worked into the colour along the wheel and foot paths
  floor: std({ map: dirtyPanelTex(31, [88, 92, 96], [10, 10]), metalness: .3, roughness: 1, roughnessMap: grimeTex(32, .675, .3, [8, 8]) }),
  wall: std({ map: panelTex(41, [96, 104, 112], [6, 3]), metalness: .4, roughness: .6 }),
  rock: std({ color: 0x5d5750, roughness: .95, metalness: 0, roughnessMap: grimeTex(51, .85, .5, [6, 6]) }),
  concrete: std({ map: panelTex(61, [120, 116, 108], [6, 3]), roughness: .85, metalness: .05 }),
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
