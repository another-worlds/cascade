// The devices that carry every interface of «Первый день» (BODY-3, ADR 0034), as in Star Citizen:
// a visor before the eyes (the lens line, the task, one label by gaze, messages, the call) and a wrist
// device like the mobiGlas, a holo screen over the forearm with its apps and a star map. The ship's
// multi-function displays (MFD) draw on the same canvas kit. Nothing is HTML over the view: every panel
// is a plane in the 3D scene, on the body or in the ship, and the core knows whether the visor is worn
// and the wrist is up. The world goes on while they are open (WORLD-3).
//
// Tone (the tactile slice): a dark cockpit. Calm things are dim and quiet; amber asks for attention, red
// means danger, green shows only during a self-test. Screens have scan lines and a little noise.

export const INK = {
  // FAA AC 25-11B colours: white data, green normal, cyan selectable, amber caution, red warning, magenta the active route
  calm: '#8fd3e0', dim: '#5d8794', text: '#d7e6ea', attention: '#f2b33d', danger: '#ff5a4a', ok: '#6fe08a', route: '#e05ad8',
  glass: 'rgba(8, 18, 24, 0.62)', line: 'rgba(143, 211, 224, 0.35)',
  head: '#5d8794',   // the title of a part of a panel: the dim colour here; brighter in the type with windows
};
const FONT = '"Segoe UI", "IBM Plex Sans", Inter, Arial, sans-serif';
// The type of the panels. One more look for the manager bench (Миша, 16.12.2026: «интерфейс со шрифтами как в eve
// online», a proposal, ?ui=eve): a squarish technical sans (Exo 2, free, with Cyrillic; the font of that game is its
// own and is not used), labels in capitals spaced wide, lighter weights, a colder and more neutral ink. «Первый день»
// never calls setType and keeps the old type.
export const TYPE = {name: 'plain', family: FONT, track: 0, light: false};
const INK0 = {...INK};   // the colours of the plain type, to come back to
const TYPES = {
  plain: {family: FONT, track: 0, light: false, ink: INK0},
  eve: {family: '"Exo 2", "Segoe UI", Arial, sans-serif', track: 0.13, light: true,
    ink: {calm: '#a9cbd8', dim: '#7c8a92', text: '#e3e7ea', glass: 'rgba(9, 12, 15, 0.74)', line: 'rgba(210, 224, 230, 0.24)', head: '#cdd7dc'}},
};
export function setType(name) {
  const t = TYPES[name];
  if (!t) return false;
  Object.assign(TYPE, {name, family: t.family, track: t.track, light: t.light});
  if (t.ink) Object.assign(INK, t.ink);
  return true;
}
// a label in capitals (two letters or more, no lower case) is spaced wide in a type that asks for it
const caps = s => /[A-ZА-ЯЁ].*[A-ZА-ЯЁ]/.test(s) && s === s.toUpperCase();
// The windows of the other type (Миша, 16.12.2026: «ещё более по их образу … с этими окошками», a proposal), after the
// newer look of that game as its developers show it: a part of a screen is a window of its own, a dark body with a thin
// edge, a band of the header with the title, the top edge lit and a grip in the corner; a tab is a word with a line
// under it; a button or an option is a dark plate with a lit bar on its left; a list has faint stripes. Our colours.
export const WIN = {body: 'rgba(15, 18, 21, 0.84)', head: 'rgba(255, 255, 255, 0.05)', edge: 'rgba(205, 220, 228, 0.2)',
  lit: '#5bb6d8', glow: 'rgba(91, 182, 216, 0.16)', sel: 'rgba(91, 182, 216, 0.2)', zebra: 'rgba(255, 255, 255, 0.028)'};
export const eve = () => TYPE.name === 'eve';
// a window: false in the plain type, which draws nothing here. o.hh: the height of the header band (0: none)
export function win(g, x, y, w, h, o = {}) {
  if (!eve()) return false;
  const hh = o.hh ?? 32;
  g.fillStyle = o.body ?? WIN.body; g.fillRect(x, y, w, h);
  if (hh) { g.fillStyle = WIN.head; g.fillRect(x, y, w, hh); g.fillStyle = WIN.edge; g.fillRect(x, y + hh, w, 1); }
  g.strokeStyle = WIN.edge; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (g.createLinearGradient) {
    const gr = g.createLinearGradient(0, y, 0, y + 18);
    if (gr && gr.addColorStop) { gr.addColorStop(0, WIN.glow); gr.addColorStop(1, 'rgba(91, 182, 216, 0)'); g.fillStyle = gr; g.fillRect(x + 1, y + 2, w - 2, 18); }
  }
  g.fillStyle = o.lit ?? WIN.lit; g.fillRect(x, y, w, 2);
  if (o.grip !== false && w > 120 && h > 80) {   // the grip: two short strokes across the corner
    g.strokeStyle = WIN.edge; g.lineWidth = 1.2; g.beginPath();
    for (const d of [6, 12]) { g.moveTo(x + w - 3, y + h - 3 - d); g.lineTo(x + w - 3 - d, y + h - 3); }
    g.stroke();
  }
  return true;
}
// faint lines across a chart in the other type, in place of its frame
export function grid(g, x, y, w, h, n = 4) {
  if (!eve()) return;
  g.fillStyle = 'rgba(205, 220, 228, 0.07)';
  for (let i = 1; i < n; i++) g.fillRect(x, Math.round(y + h * i / n), w, 1);
}
// a tab of the other type: a word, the current one lit and underlined; amber under the eyes. Returns its width
export function tab(g, s, x, y, h, cur, hot, size = 19) {
  setFont(g, 600, size, s);
  const w = (g.measureText ? g.measureText(s).width : s.length * size * 0.62) + 28;
  if (hot) { g.fillStyle = 'rgba(242, 179, 61, 0.12)'; g.fillRect(x, y, w, h); }
  text(g, s, x + w / 2, y + h * 0.64, size, cur ? INK.text : hot ? INK.attention : INK.dim, {align: 'center', weight: 600});
  if (cur || hot) { g.fillStyle = hot ? INK.attention : WIN.lit; g.fillRect(x + 10, y + h - 4, w - 20, 2); }
  return w;
}
// a button, a tab in a box, an option: in the other type a lit bar on its left, amber when the eyes are on it
export function ticks(g, x, y, w, h) {
  if (!eve() || w < 20 || h < 14) return;
  g.fillStyle = String(g.strokeStyle).toLowerCase() === INK.attention ? INK.attention : WIN.lit; g.fillRect(x, y, 3, h);
}
// the font of a canvas for a text, with its spacing: the same for drawing and for measuring
export function setFont(g, weight, size, s = '') {
  g.font = `${TYPE.light ? (weight >= 600 ? 600 : 400) : weight} ${size}px ${TYPE.family}`;
  if ('letterSpacing' in g) g.letterSpacing = TYPE.track && caps(String(s)) ? `${(size * TYPE.track).toFixed(1)}px` : '0px';
}

// A flat panel with its own canvas. paint(fn) draws it; the texture follows.
export function panel(THREE, w, h, px = 512, o = {}) {
  const c = globalThis.document.createElement('canvas');
  c.width = Math.round(px * w / h); c.height = px;
  const tex = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({map: tex, transparent: true, depthTest: o.depthTest ?? false, depthWrite: false, toneMapped: false, fog: false});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = o.order ?? 1000;
  mesh.frustumCulled = false;
  const p = {mesh, canvas: c, W: c.width, H: c.height, tex,
    paint(fn) {
      const g = c.getContext('2d');
      if (!g || !g.clearRect) return;
      g.clearRect(0, 0, c.width, c.height);
      fn(g, c.width, c.height);
      scan(g, c.width, c.height);
      tex.needsUpdate = true;
    }};
  return p;
}
// scan lines and a little noise: no clean pixel on a screen
function scan(g, W, H) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgba(0,0,0,0.10)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  g.restore();
  g.fillStyle = 'rgba(200,240,250,0.035)';
  for (let i = 0; i < W * H / 900; i++) g.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5);
}
export function text(g, s, x, y, size, color = INK.text, o = {}) {
  setFont(g, o.weight || 500, size, s);
  g.fillStyle = color;
  g.textAlign = o.align || 'left';
  g.textBaseline = o.base || 'alphabetic';
  g.fillText(s, x, y);
}
function wrapText(g, s, w) {
  const out = []; let line = '';
  for (const word of String(s).split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (g.measureText && g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function frame(g, W, H, color = INK.line, r = 18) {
  g.fillStyle = INK.glass;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = color; g.lineWidth = 2;
  // corner brackets, as on a visor
  for (const [x, y, dx, dy] of [[4, 4, 1, 1], [W - 4, 4, -1, 1], [4, H - 4, 1, -1], [W - 4, H - 4, -1, -1]]) {
    g.beginPath(); g.moveTo(x + dx * r, y); g.lineTo(x, y); g.lineTo(x, y + dy * r); g.stroke();
  }
}

// ---------- the star map: the system as a hologram, drawn in perspective on a canvas ----------
// The planet, the city on it, station ST-400 with its ring over the city, the route and the ship.
// The scale of heights is drawn larger than true so the station reads; the map says so.
export function drawStarMap(g, W, H, s, t) {
  const cx = W * 0.5, cy = H * 0.6, R = Math.min(W, H) * 0.3;
  const yaw = t * 0.12 + 0.6, tilt = 0.42;
  const P = (x, y, z) => {
    const X = x * Math.cos(yaw) - z * Math.sin(yaw), Z = x * Math.sin(yaw) + z * Math.cos(yaw);
    const Y = y * Math.cos(tilt) - Z * Math.sin(tilt), D = y * Math.sin(tilt) + Z * Math.cos(tilt);
    const k = 1 / (1 + D * 0.18);
    return [cx + X * R * k, cy - Y * R * k, D];
  };
  g.lineWidth = 1.4;
  // the planet: meridians and parallels; the far side fainter
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    g.beginPath();
    for (let j = 0; j <= 40; j++) { const b = -Math.PI / 2 + j * Math.PI / 40; const [x, y, d] = P(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)); g.strokeStyle = d > 0 ? 'rgba(143,211,224,0.12)' : 'rgba(143,211,224,0.38)'; j ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  for (let k = -2; k <= 2; k++) {
    const b = k * Math.PI / 6;
    g.beginPath();
    for (let j = 0; j <= 48; j++) { const a = j * Math.PI / 24; const [x, y] = P(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)); j ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.strokeStyle = 'rgba(143,211,224,0.22)'; g.stroke();
  }
  // the city on top, ST-400 over it with its ring, the route, the ship
  const ALT = 0.42;   // 405 km drawn as 0.42 of the radius (true: 0.064)
  const city = P(0, 1, 0), st = P(0, 1 + ALT, 0);
  g.beginPath();
  for (let j = 0; j <= 64; j++) { const a = j * Math.PI / 32; const [x, y] = P(Math.cos(a) * 0.16, 1 + ALT, Math.sin(a) * 0.16); j ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.strokeStyle = INK.calm; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.moveTo(city[0], city[1]); g.lineTo(st[0], st[1]); g.strokeStyle = INK.route; g.lineWidth = 3; g.stroke();
  const dot = ([x, y], r, c) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); };
  dot(city, 6, INK.calm); dot(st, 7, INK.text);
  const f = Math.max(0, Math.min(1, s.height / 405000));
  const ship = P(0.05, 1 + ALT * f, 0.05);
  const blink = (t * 2) % 1 < 0.6;
  if (blink) dot(ship, 6, INK.attention);
  const tag = ([x, y], a, b, c = INK.text) => { text(g, a, x + 12, y - 4, 22, c, {weight: 600}); if (b) text(g, b, x + 12, y + 20, 18, INK.dim); };
  tag(city, 'Город · космопорт', 'ярус 150 м');
  tag(st, 'ST-400', '405 км · площадка П-3');
  tag(ship, 'Вы', s.label || '', INK.attention);
  text(g, 'Масштаб высот увеличен', W - 16, H - 14, 16, INK.dim, {align: 'right'});
}

// ---------- the visor and the wrist device, following the eyes ----------
export function createDevices({THREE, scene}) {
  const root = new THREE.Group();
  root.name = 'devices';
  scene.add(root);
  const D = 0.6;   // the panels hang 0.6 m before the eyes: a visor in a helmet, an image at arm's length
  const at = (p, x, y, rx = 0, ry = 0) => { p.mesh.position.set(x, y, -D); p.mesh.rotation.set(rx, ry, 0); root.add(p.mesh); return p; };
  const lens = at(panel(THREE, 0.96, 0.05, 64), 0, -0.375);
  const task = at(panel(THREE, 0.46, 0.085, 110), -0.5, 0.355);
  const note = at(panel(THREE, 0.62, 0.075, 96), 0, 0.27);
  const call = at(panel(THREE, 0.34, 0.09, 120), 0.53, 0.33);
  const boot = at(panel(THREE, 0.5, 0.12, 128), 0, 0.02);
  // the visor's frame: four corner brackets at the edge of sight
  const bracket = new THREE.Group();
  {
    const m = new THREE.LineBasicMaterial({color: INK.calm, transparent: true, opacity: 0.35, depthTest: false});
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const pts = [new THREE.Vector3(x * 0.74, y * 0.36 - y * 0.06, -D), new THREE.Vector3(x * 0.74, y * 0.36, -D), new THREE.Vector3(x * 0.74 - x * 0.06, y * 0.36, -D)];
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m);
      l.renderOrder = 1000; l.frustumCulled = false;
      bracket.add(l);
    }
    root.add(bracket);
  }
  // the pointer of the interaction mode (hold F, as in Star Citizen): a ring on the visor that the mouse
  // moves while the camera barely turns; the crosshair stays in the centre
  const pointer = at(panel(THREE, 0.05, 0.05, 64, {order: 1003}), 0, 0);
  pointer.paint((g, W, H) => {
    g.strokeStyle = INK.attention; g.lineWidth = 5;
    g.beginPath(); g.arc(W / 2, H / 2, W * 0.36, 0, Math.PI * 2); g.stroke();
    g.fillStyle = INK.attention; g.beginPath(); g.arc(W / 2, H / 2, W * 0.08, 0, Math.PI * 2); g.fill();
  });
  pointer.mesh.visible = false;
  // the goal of the day: a diamond with its distance, on the visor over the goal, or at the edge towards it
  // (the tactile slice: «ромб-метка над целью в мире»; Star Citizen's markers)
  const goal = at(panel(THREE, 0.26, 0.09, 120, {order: 1003}), 0, 0);
  goal.mesh.visible = false;
  let goalText = '';
  // the interaction points within reach, marked while the mode is on (Star Citizen highlights them)
  const MARKS = 16;
  const markGeo = new THREE.BufferGeometry();
  markGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MARKS * 3), 3));
  const marks = new THREE.Points(markGeo, new THREE.PointsMaterial({color: INK.attention, size: 9, sizeAttenuation: false, depthTest: false, transparent: true, opacity: 0.85, fog: false}));
  marks.renderOrder = 1003; marks.frustumCulled = false; marks.visible = false;
  scene.add(marks);
  // the label by gaze: one at a time, in the world beside the thing
  const label = panel(THREE, 0.42, 0.21, 220);
  scene.add(label.mesh);
  label.mesh.visible = false;
  // the wrist: a sleeve that comes up into the lower left of sight, and a holo screen over it
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.34), new THREE.MeshBasicMaterial({color: '#2a3238', depthTest: false, fog: false}));
  sleeve.renderOrder = 999; sleeve.frustumCulled = false;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.03, 0.08), new THREE.MeshBasicMaterial({color: INK.calm, depthTest: false, fog: false}));
  band.renderOrder = 999; band.position.set(0, 0.035, 0.06); sleeve.add(band);
  root.add(sleeve);
  const holo = panel(THREE, 0.66, 0.42, 720);
  root.add(holo.mesh);
  const TABS = ['Задание', 'Счёт', 'Карта', 'Груз', 'Управление'];   // debugging is not on the body (Alex): the menu of ?debug
  // the host's culling (rooms, small on screen) must never hide what the body wears
  for (const o of [root, label.mesh, marks]) o.traverse(x => { x.userData.keep = true; });

  const st = {
    worn: false, bootT: 1, wristUp: false, wristK: 0, tab: 2, notices: [], lensText: '', taskText: '', calling: false,
    look: null, map: {height: 0, label: ''}, accounts: {}, cargo: [], journal: [], controls: [], summary: null, t: 0,
  };
  let dirty = {lens: true, task: true, note: true, call: true, label: true, holo: true};
  let mapRoot = null;   // the map of every scale (map.mjs), over the screen of the map tab
  const eye = new THREE.Vector3(), q = new THREE.Quaternion(), gv = new THREE.Vector3(), gq = new THREE.Quaternion();

  function paintLens() {
    lens.paint((g, W, H) => { if (!st.lensText) return; text(g, st.lensText, W / 2, H * 0.72, H * 0.56, INK.calm, {align: 'center'}); });
  }
  function paintTask() {
    task.paint((g, W, H) => {
      if (!st.taskText) return;
      frame(g, W, H);
      text(g, 'ЗАДАНИЕ', 16, 30, 20, INK.dim, {weight: 600});
      g.font = `500 26px ${FONT}`;
      wrapText(g, st.taskText, W - 32).slice(0, 2).forEach((l, i) => text(g, l, 16, 62 + i * 30, 26, INK.text));
    });
  }
  function paintNote() {
    const n = st.notices[0];
    note.paint((g, W, H) => {
      if (!n) return;
      // the radio (ADR 0045): who speaks, a line of static, and the words fade out by themselves
      if (n.from) {
        g.globalAlpha = Math.max(0, Math.min(1, (n.until - st.t) / 1.2));
        frame(g, W, H, INK.calm);
        text(g, `РАДИО · ${n.from}`, 18, 24, 17, INK.dim, {weight: 600});
        g.fillStyle = INK.dim;
        for (let x = W * 0.42; x < W - 20; x += 7) g.fillRect(x, 18 + ((x * 7919) % 9), 3, 2);
        g.font = `500 24px ${FONT}`;
        wrapText(g, n.text, W - 40).slice(0, 2).forEach((l, i) => text(g, l, W / 2, 52 + i * 28, 24, INK.text, {align: 'center'}));
        g.globalAlpha = 1;
        return;
      }
      const c = n.level === 'danger' ? INK.danger : n.level === 'attention' ? INK.attention : INK.calm;
      frame(g, W, H, c);
      g.font = `500 28px ${FONT}`;
      wrapText(g, n.text, W - 40).slice(0, 2).forEach((l, i) => text(g, l, W / 2, 38 + i * 32, 28, INK.text, {align: 'center'}));
    });
  }
  function paintCall() {
    call.paint((g, W, H) => {
      if (!st.calling) return;
      frame(g, W, H, INK.attention);
      text(g, 'ВЫЗОВ · знакомый', 18, 44, 30, INK.attention, {weight: 600});
      text(g, 'Q ответить · B заблокировать', 18, 88, 24, INK.text);
    });
  }
  function paintLabel() {
    const l = st.look;
    label.paint((g, W, H) => {
      if (!l) return;
      frame(g, W, H, l.hint ? INK.calm : INK.line, 14);
      text(g, l.title, 18, 42, 32, INK.text, {weight: 600});
      if (l.code) text(g, l.code, 18, 72, 20, INK.dim);
      (l.rows || []).slice(0, 3).forEach(([a, b, warn], i) => {
        text(g, a, 18, 108 + i * 30, 22, INK.dim);
        text(g, String(b), W - 18, 108 + i * 30, 22, warn ? INK.attention : INK.text, {align: 'right'});
      });
      if (l.hint) text(g, l.hint, 18, H - 18, 24, INK.calm, {weight: 600});
    });
  }
  function paintHolo() {
    holo.paint((g, W, H) => {
      g.fillStyle = st.tab === 2 && mapRoot ? 'rgba(4, 16, 22, 0.97)' : 'rgba(6, 22, 30, 0.72)'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 2; g.strokeRect(3, 3, W - 6, H - 6);
      // the tabs
      const tw = W / TABS.length;
      TABS.forEach((name, i) => {
        const on = i === st.tab;
        g.fillStyle = on ? 'rgba(143,211,224,0.18)' : 'rgba(0,0,0,0)'; g.fillRect(i * tw + 4, 6, tw - 8, 52);
        text(g, `${i + 1} ${name}`, i * tw + tw / 2, 42, 24, on ? INK.text : INK.dim, {align: 'center', weight: on ? 600 : 500});
      });
      g.strokeStyle = INK.line; g.beginPath(); g.moveTo(8, 62); g.lineTo(W - 8, 62); g.stroke();
      const x0 = 28, y0 = 104, rows = (list) => list.forEach(([a, b, c], i) => { text(g, a, x0, y0 + i * 40, 28, INK.dim); text(g, String(b), W - 28, y0 + i * 40, 28, c || INK.text, {align: 'right'}); });
      if (st.summary && st.tab === 0) {
        text(g, 'Итог дня', x0, y0, 34, INK.text, {weight: 600});
        st.summary.forEach((l, i) => text(g, l, x0, y0 + 44 + i * 34, 24, i ? INK.text : INK.calm));
        return;
      }
      if (st.tab === 0) {
        text(g, st.taskText || '—', x0, y0, 30, INK.text, {weight: 600});
        st.journal.slice(-6).reverse().forEach((l, i) => text(g, '· ' + l, x0, y0 + 50 + i * 34, 22, i ? INK.dim : INK.text));
      } else if (st.tab === 1) {
        rows(Object.entries(st.accounts).map(([k, v]) => [k, v + ' кр', k === 'Вы' ? INK.calm : null]));
        text(g, 'Деньги только переходят со счёта на счёт: сумма не меняется.', x0, H - 24, 20, INK.dim);
      } else if (st.tab === 2) {
        if (!mapRoot) { g.save(); g.translate(0, 40); drawStarMap(g, W, H - 40, st.map, st.t); g.restore(); }
      } else if (st.tab === 3) {
        rows(st.cargo.length ? st.cargo : [['Груза нет', '']]);
      } else {
        rows(st.controls);
      }
    });
  }

  return {
    root,
    // the visor is worn (the core says so); putting it on plays its boot
    wear(on) { if (on && !st.worn) st.bootT = 0; st.worn = on; dirty.lens = dirty.task = true; },
    lens(s) { if (s !== st.lensText) { st.lensText = s; dirty.lens = true; } },
    task(s) { if (s !== st.taskText) { st.taskText = s; st.journal.push(s); dirty.task = true; dirty.holo = true; } },
    notice(s, ms = 4500, level = 'calm', from = '') {
      // a new radio line takes the place of an older one: the radio says what is true now
      if (from) st.notices = st.notices.filter(n => !n.from);
      st.notices.push({text: s, until: st.t + ms / 1000, level, from});
      if (st.notices.length > 3) st.notices.shift();
      dirty.note = true;
    },
    call(on) { st.calling = on; dirty.call = true; },
    // what the eyes rest on within reach: {title, code, rows, hint, at: Vector3}, or null
    look(l) {
      const same = (st.look && l && st.look.title === l.title && st.look.hint === l.hint && JSON.stringify(st.look.rows) === JSON.stringify(l.rows));
      if (!same) { st.look = l; dirty.label = true; }
      if (l) st.lookAt = l.at;
    },
    wrist(up) { st.wristUp = up; dirty.holo = true; },
    // the map module draws the map tab: its screen sits in the holo below the tabs (0.65 × 0.377 m)
    attachMap(root) { mapRoot = root; holo.mesh.add(root); dirty.holo = true; },
    get mapOpen() { return st.wristK > 0.01 && st.tab === 2; },
    // the goal: {at: [x, y, z] in the world, name}, or null
    goal(g) { st.goal = g; },
    // the zoom of the eyes (Z): the visor keeps its size on screen while the world comes nearer
    zoom(k) { st.zoom = k; },
    // the interaction mode: the pointer at (x, y) in the frame (−1…1), and the points to mark (world positions)
    pointer(on, x = 0, y = 0, points = []) {
      st.pointer = on ? {x, y} : null;
      marks.visible = on && points.length > 0;
      if (marks.visible) {
        const a = markGeo.attributes.position;
        for (let i = 0; i < MARKS; i++) { const p = points[Math.min(i, points.length - 1)]; a.setXYZ(i, p.x, p.y, p.z); }
        a.needsUpdate = true;
        markGeo.setDrawRange(0, Math.min(MARKS, points.length));
      }
    },
    get wristUp() { return st.wristUp; },
    tab(i) { if (i >= 0 && i < TABS.length) { st.tab = i; dirty.holo = true; } },
    get tabNow() { return st.tab; },
    get log() { return st.journal.slice(-20); },
    data(o) { Object.assign(st, o); dirty.holo = true; },
    summary(lines) { st.summary = lines; st.tab = 0; dirty.holo = true; },
    // the devices' own time goes with the world's step (the boot, the messages, the wrist)
    tick(dt) {
      st.t += dt;
      st.bootT = Math.min(1, st.bootT + dt / 0.9);
      while (st.notices.length && st.notices[0].until < st.t) { st.notices.shift(); dirty.note = true; }
      // a radio line fades over its last 1.2 s: repaint a few times a second while it does
      const n = st.notices[0];
      if (n && n.from && n.until - st.t < 1.2 && Math.floor((n.until - st.t) * 8) !== Math.floor((n.until - st.t + dt) * 8)) dirty.note = true;
      st.wristK += (st.wristUp ? 1 : -1) * dt / 0.35;
      st.wristK = Math.max(0, Math.min(1, st.wristK));
    },
    update(camera, dt) { this.tick(dt); this.follow(camera); },
    // every frame: follow the eyes, place the panels, repaint what changed
    follow(camera) {
      camera.updateMatrixWorld();
      camera.getWorldPosition(eye); camera.getWorldQuaternion(q);
      root.position.copy(eye); root.quaternion.copy(q);
      const on = st.worn;
      const b = st.bootT;
      for (const p of [lens, task, note, call]) p.mesh.visible = on && b >= 1;
      bracket.visible = on;
      bracket.scale.setScalar(on ? 0.6 + 0.4 * Math.min(1, b * 1.6) : 1);
      boot.mesh.visible = on && b < 1;
      if (boot.mesh.visible) boot.paint((g, W, H) => { frame(g, W, H); text(g, 'ВИЗОР · ЗАГРУЗКА', 24, 54, 34, INK.calm, {weight: 600}); g.fillStyle = INK.calm; g.fillRect(24, 76, (W - 48) * b, 10); });
      // the wrist comes up in 0.35 s and goes down the same
      const k = st.wristK * st.wristK * (3 - 2 * st.wristK);
      sleeve.visible = holo.mesh.visible = k > 0.01;
      sleeve.position.set(-0.27, -0.55 + 0.25 * k, -0.5);
      sleeve.rotation.set(-0.5, 0.5, 0.2);
      holo.mesh.position.set(-0.1, -0.44 + 0.38 * k, -0.62);
      holo.mesh.rotation.set(-0.06, 0.12, 0);
      holo.mesh.scale.setScalar(0.4 + 0.6 * k);
      // with a narrower field of view the visor shrinks across the view, not along it: its size on screen stays
      st.fov0 = st.fov0 || camera.fov || 70;
      const zk = Math.tan((camera.fov || st.fov0) * Math.PI / 360) / Math.tan(st.fov0 * Math.PI / 360);
      root.scale.set(zk, zk, 1);
      // positions in the frame are laid out for the field of view without zoom; the scale does the rest
      const tv = Math.tan(st.fov0 * Math.PI / 360), th = tv * (camera.aspect || 16 / 9);
      // the pointer of the interaction mode, where the mouse put it in the frame
      pointer.mesh.visible = !!st.pointer && on;
      if (pointer.mesh.visible) pointer.mesh.position.set(st.pointer.x * D * th, st.pointer.y * D * tv, -D);
      // the goal: in the frame if it is ahead, else at the edge of the visor towards it
      goal.mesh.visible = on && b >= 1 && !!st.goal;
      if (goal.mesh.visible) {
        const w = st.goal.at, rel = gv.set(w[0] - eye.x, w[1] - eye.y, w[2] - eye.z), dist = rel.length();
        rel.applyQuaternion(gq.copy(q).invert());
        const tvz = tv * zk, thz = th * zk;
        let x = rel.z < 0 ? rel.x / -rel.z / thz : Math.sign(rel.x || 1) * 9, y = rel.z < 0 ? rel.y / -rel.z / tvz : rel.y / Math.max(1e-3, Math.abs(rel.x)) * 9;
        // at the edge the diamond and its words stay whole on the visor
        const edge = Math.max(Math.abs(x) / (0.86 - 0.13 / (D * th)), Math.abs(y) / 0.72);
        if (edge > 1) { x /= edge; y /= edge; }
        goal.mesh.position.set(x * D * th, y * D * tv - 0.0225, -D);   // the diamond's centre on the goal, its words below
        const t = `${st.goal.name} · ${dist < 1000 ? Math.round(dist) + ' м' : (dist / 1000).toFixed(1).replace('.', ',') + ' км'}`;
        if (t !== goalText) {
          goalText = t;
          goal.paint((g, W, H) => {
            const cx = W * 0.5, cy = 30;
            g.strokeStyle = INK.attention; g.lineWidth = 5;
            g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx + 22, cy); g.lineTo(cx, cy + 22); g.lineTo(cx - 22, cy); g.closePath(); g.stroke();
            // a long name gets a smaller font, never a cut word
            g.font = `600 34px ${FONT}`;
            const fs = Math.max(18, Math.min(34, 34 * (W - 16) / Math.max(1, g.measureText ? g.measureText(t).width : t.length * 17)));
            text(g, t, cx, H - 14, fs, INK.attention, {align: 'center', weight: 600});
          });
        }
      }
      // the label by gaze hangs beside the thing, turned to the eyes, the same size to the eye
      label.mesh.visible = on && b >= 1 && !!st.look && !!st.lookAt;
      if (label.mesh.visible) {
        const d = eye.distanceTo(st.lookAt);
        label.mesh.position.copy(st.lookAt);
        label.mesh.quaternion.copy(q);
        label.mesh.translateX(0.34 * d / 1.5);
        label.mesh.scale.setScalar(Math.max(0.5, d / 1.5));
      }
      if (dirty.lens) paintLens();
      if (dirty.task) paintTask();
      if (dirty.note) paintNote();
      if (dirty.call) paintCall();
      if (dirty.label) paintLabel();
      if (mapRoot) mapRoot.visible = st.tab === 2;
      if (k > 0.01 && (dirty.holo || (st.tab === 2 && !mapRoot))) paintHolo();   // the old map turns slowly
      dirty = {};
    },
  };
}

// ---------- the ship's MFDs: three screens on the console, live in flight ----------
export function createMfds(THREE, parent, places) {
  const screens = places.map(([x, y, z, ry, rx]) => {
    const p = panel(THREE, 0.5, 0.32, 360, {depthTest: true, order: 0});
    p.mesh.position.set(x, y, z); p.mesh.rotation.set(rx, ry, 0, 'YXZ');
    parent.add(p.mesh);
    return p;
  });
  // the bezel: page keys down the right side, the lit one is the page shown (F-16 option keys, SC 4.x MFD)
  const bezel = (g, W, H, keys, on) => {
    g.fillStyle = '#05090c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#1b2a31'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    keys.forEach((k, i) => {
      const y = 22 + i * 54;
      g.fillStyle = k === on ? 'rgba(242,179,61,0.25)' : 'rgba(255,255,255,0.05)';
      g.fillRect(W - 96, y, 82, 40);
      text(g, k, W - 55, y + 27, 18, k === on ? INK.attention : INK.dim, {align: 'center', weight: 600});
    });
    text(g, on, 18, H - 16, 18, INK.dim, {weight: 600});
  };
  return {
    screens,
    // s: {powered, ready, phase, speed, height, eta, dist, module, bus, cargo, clearance, t}
    paint(s) {
      const [nav, sys, com] = screens;
      nav?.paint((g, W, H) => {
        bezel(g, W, H, ['НАВ', 'КАРТА', 'ПОСАДКА'], 'НАВ');
        if (!s.powered) return;
        g.save(); g.translate(W * 0.16, 8); g.scale(0.62, 0.62); drawStarMap(g, W, H, {height: s.height, label: s.phase}, s.t); g.restore();
        const r = [['Скорость', `${Math.round(s.speed)} м/с`], ['Высота', `${Math.round(s.height / 1000)} км`], ['До ST-400', `${Math.round(s.dist / 1000)} км`]];
        r.forEach(([a, b], i) => { text(g, a, 18, 44 + i * 46, 20, INK.dim); text(g, b, 18, 68 + i * 46, 26, INK.text, {weight: 600}); });
      });
      sys?.paint((g, W, H) => {
        bezel(g, W, H, ['СИС', 'ПИТ', 'ДИАГ'], 'СИС');
        if (!s.powered) { text(g, 'НЕТ ПИТАНИЯ', W / 2, H / 2, 34, INK.danger, {align: 'center', weight: 700}); return; }
        const rows = [['Силовой модуль', s.module, s.module === 'в норме' ? null : INK.attention], ['Шина 600 В', s.bus, s.bus === 'в норме' ? null : INK.attention], ['Привод', s.phase === 'climb' || s.phase === 'leave' || s.phase === 'descend' ? 'квантовый' : 'маршевый', null], ['Груз', s.cargo, null]];
        rows.forEach(([a, b, c], i) => { text(g, a, 20, 50 + i * 44, 22, INK.dim); text(g, b, W - 112, 50 + i * 44, 24, c || INK.ok, {align: 'right', weight: 600}); });
      });
      com?.paint((g, W, H) => {
        bezel(g, W, H, ['СВЯЗЬ', 'ST-400', 'ПОРТ'], 'ST-400');
        if (!s.powered) return;
        // at the port the dispatcher of the spaceport and its window (ADR 0045), then the dispatcher of ST-400
        const m = s.com || {who: 'ST-400 · диспетчер', where: 'Площадка П-3', what: s.clearance, sub: s.eta ? `Прибытие через ${s.eta} с` : ''};
        text(g, m.who, 20, 48, 24, INK.text, {weight: 600});
        text(g, m.where, 20, 96, 22, INK.dim);
        text(g, m.what, 20, 130, 30, /ждите|нет/.test(m.what) ? INK.attention : INK.calm, {weight: 700});
        text(g, m.sub || '', 20, 176, 22, INK.text);
      });
    },
  };
}
