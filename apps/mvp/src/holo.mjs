// What is drawn in light in the control room of «Перевал» (models/make_control.py
// builds the room): the plan of the hall on the end wall and the hall itself over
// the table, 1 : 48, turned the way the real one stands behind the window.
// All numbers are in models/control.json (`hall`), which repeats the place's data;
// the yard of containers is in models/depot.json.
//
//   buildHolo(group, {moving}) → {update(dt, eye), group}
//
// moving() → [[x, y, z, kind]] in the metres of the place: what the core moves in
// the hall now; kind 0 a parcel, 1 a machine, 2 a man. Without it the belts run
// empty: the light never shows a thing that is not there.
//
// The line glows, the body of a rack hardly does: the shape is read from the lines.
import * as THREE from 'three';
import PLAN from '../models/control.json';
import DEPOT from '../models/depot.json';
import {FONT, cached} from './places.mjs';

const {hall: H, room: ROOM, map: MAP, table: [CX, CZ, , HZ, HIGH]} = PLAN;
const [X0, Z0, X1, Z1] = H.box, UP = ROOM[1], K = 1 / 48;
const MX = (X0 + X1) / 2, MZ = (Z0 + Z1) / 2, FOOT = UP + HIGH + 0.03;
/** From the metres of the hall to the light over the table. */
const small = (x, y, z) => [CX + (x - MX) * K, FOOT + y * K, CZ + (z - MZ) * K];
/** From here on nobody sees it: the table stands deep behind the window. */
const FAR = 34;

const ICE = [0.20, 0.72, 1.0], SEA = [0.12, 0.90, 0.78], PALE = [0.62, 0.90, 1.0], AMBER = [1.0, 0.50, 0.12], DEEP = [1.0, 0.36, 0.05], GREEN = [0.25, 1.0, 0.55];
const KINDS = [[AMBER, 1.5, 1.5, 1.5], [PALE, 2.2, 2.4, 2.2], [GREEN, 0.8, 1.9, 0.8]];
const mul = (c, k) => c.map((v) => v * k);
const belts = Object.values(H.belts).map((b) => {
  const [a, c] = [b.from, b.to], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  return {...b, len, dir: [(c[0] - a[0]) / len, (c[1] - a[1]) / len]};
});
/** The yard: every column of containers, [x0, z0, x1, z1, how many stand in it]. */
const CASES = DEPOT.stacks.flatMap(({at: [x, z], ends, levels}) => levels.map((n, i) => {
  const [L, , W] = DEPOT.container, p = i * DEPOT.pitch;
  return ends[1] === 'z' ? [x + p, z, x + p + W, z + L, n] : [x, z + p, x + L, z + p + W, n];
}));
/** The dashes that run along the belts, metres apart. */
const STEP = 3.2;
const DASHES = belts.reduce((n, b) => n + Math.floor(b.len / STEP), 0), MOVING = 40;

// ---------- the hall in light ----------

/** Lines and faint faces of everything that stands. */
function standing() {
  const lp = [], lc = [], fp = [], fc = [], fi = [];
  const line = (a, b, c, d = c) => { lp.push(...small(...a), ...small(...b)); lc.push(...c, ...d); };
  const quad = (a, b, c, d, u, v = u) => {
    const o = fp.length / 3;
    for (const p of [a, b, c, d]) fp.push(...small(...p));
    fc.push(...u, ...u, ...v, ...v);
    fi.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  /** A box: its twelve edges, its sides brighter at the top. */
  const box = (x0, y0, z0, x1, y1, z1, edge, face) => {
    const P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    P.forEach(([x, z], i) => {
      const [u, v] = P[(i + 1) % 4];
      line([x, y0, z], [u, y0, v], mul(edge, 0.7)); line([x, y1, z], [u, y1, v], edge); line([x, y0, z], [x, y1, z], mul(edge, 0.7), edge);
      if (face) quad([x, y0, z], [u, y0, v], [u, y1, v], [x, y1, z], mul(face, 0.35), face);
    });
    if (face) quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], mul(face, 1.2));
  };
  const flat = (x0, z0, x1, z1, y, c) => quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c);
  const ring = (x0, z0, x1, z1, y, c) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([x, z], i, P) => { const [u, v] = P[(i + 1) % 4]; line([x, y, z], [u, y, v], c); });

  // The floor: a plate of light, a net of ten metres, the walls as an edge and corners.
  flat(X0, Z0, X1, Z1, 0, mul(ICE, 0.035));
  for (let x = Math.ceil(X0 / 10) * 10; x < X1; x += 10) line([x, 0, Z0], [x, 0, Z1], mul(ICE, 0.13));
  for (let z = Math.ceil(Z0 / 10) * 10; z < Z1; z += 10) line([X0, 0, z], [X1, 0, z], mul(ICE, 0.13));
  ring(X0, Z0, X1, Z1, 0, mul(ICE, 1.1));
  ring(X0 - 0.7, Z0 - 0.7, X1 + 0.7, Z1 + 0.7, 0, mul(ICE, 0.45));
  for (const [x, u] of [[X0, 1], [X1, -1]]) for (const [z, v] of [[Z0, 1], [Z1, -1]]) {
    const y = 16;
    line([x, 0, z], [x, y, z], mul(ICE, 0.7), mul(ICE, 0.25));
    line([x, y, z], [x + u * 7, y, z], mul(PALE, 0.7), mul(ICE, 0.05)); line([x, y, z], [x, y, z + v * 7], mul(PALE, 0.7), mul(ICE, 0.05));
  }
  // The racks: frames, shelves, the loads on them.
  H.racks.forEach(([x0, z0, x1, z1, h], n) => {
    const long = z1 - z0 > x1 - x0, L = long ? z1 - z0 : x1 - x0, bays = Math.round(L / 2.8), floors = Math.round(h / 2.2);
    const put = (t, y, d) => (long ? [x0 + (x1 - x0) * d, y, z0 + L * t] : [x0 + L * t, y, z0 + (z1 - z0) * d]);
    for (const d of [0, 1]) {
      for (let i = 0; i <= bays; i++) line(put(i / bays, 0, d), put(i / bays, h, d), mul(ICE, 0.14), mul(ICE, 0.42));
      for (let j = 1; j <= floors; j++) line(put(0, j * h / floors, d), put(1, j * h / floors, d), mul(ICE, j === floors ? 1.1 : 0.22));
    }
    for (const t of [0, 1]) { line(put(t, h, 0), put(t, h, 1), mul(ICE, 1.1)); for (const d of [0, 1]) line(put(t, 0, d), put(t, h, d), mul(ICE, 0.5), mul(ICE, 0.8)); }
    for (let i = 0; i < bays; i++) for (let j = 0; j < floors; j++) {
      const s = ((i * 7 + j * 13 + n * 5) % 11) / 11, y = j * h / floors + 0.15, a = put((i + 0.10) / bays, y, 0.08), b = put((i + 0.90) / bays, y + h / floors * (0.55 + 0.25 * s), 0.92), c = mul(ICE, 0.05 + 0.10 * s);
      const [p, q] = [[Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2])], [Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2])]];
      for (const d of [0, 1]) quad(put((i + 0.10) / bays, p[1], d), put((i + 0.90) / bays, p[1], d), put((i + 0.90) / bays, q[1], d), put((i + 0.10) / bays, q[1], d), mul(c, 0.5), c);
      quad([p[0], q[1], p[2]], [q[0], q[1], p[2]], [q[0], q[1], q[2]], [p[0], q[1], q[2]], mul(c, 1.5));
    }
  });
  // The containers: bodies of light, a line between every two that stand on each other.
  for (const [x0, z0, x1, z1, n] of CASES) {
    const h = DEPOT.container[1];
    box(x0, 0, z0, x1, n * h, z1, mul(SEA, 0.34), mul(SEA, 0.065));
    for (let j = 1; j < n; j++) ring(x0, z0, x1, z1, j * h, mul(SEA, 0.12));
  }
  // The belts, the turntable, the post.
  for (const b of belts) {
    const [u, v] = [-b.dir[1] * 0.7, b.dir[0] * 0.7], [a, c] = [b.from, b.to], y = 0.9;
    quad([a[0] - u, y, a[1] - v], [c[0] - u, y, c[1] - v], [c[0] + u, y, c[1] + v], [a[0] + u, y, a[1] + v], mul(ICE, 0.42));
    for (const s of [-1, 1]) line([a[0] + s * u, y, a[1] + s * v], [c[0] + s * u, y, c[1] + s * v], mul(PALE, 1.2));
    for (let t = 0; t <= b.len; t += 4) for (const s of [-1, 1]) { const x = a[0] + b.dir[0] * t + s * u, z = a[1] + b.dir[1] * t + s * v; line([x, 0, z], [x, y, z], mul(ICE, 0.35)); }
  }
  box(H.turn[0], 0, H.turn[1], H.turn[2], 1.1, H.turn[3], mul(PALE, 1.3), mul(ICE, 0.45));
  for (const [x0, z0, x1, z1, h] of H.post) box(x0, 0, z0, x1, h, z1, mul(ICE, 0.8), mul(ICE, 0.14));
  ring(-1.6, -37, 9.6, -26, 0.05, mul(AMBER, 0.45));
  // The gates of the docks, their slides, the fields where the freight waits.
  for (const x of H.docks) {
    const z = Z1, w = 1.7, h = 4.2;
    line([x - w, 0, z], [x - w, h, z], mul(PALE, 1.0)); line([x + w, 0, z], [x + w, h, z], mul(PALE, 1.0)); line([x - w, h, z], [x + w, h, z], mul(PALE, 1.2));
    quad([x - w, 0, z], [x + w, 0, z], [x + w, h, z], [x - w, h, z], mul(ICE, 0.12), mul(ICE, 0.03));
    quad([x - 0.7, 1.4, z], [x + 0.7, 1.4, z], [x + 0.7, 0.5, z - 4.3], [x - 0.7, 0.5, z - 4.3], mul(ICE, 0.16));
    for (const s of [-0.7, 0.7]) line([x + s, 1.4, z], [x + s, 0.5, z - 4.3], mul(ICE, 0.7));
  }
  for (const f of H.fields) ring(...f, 0.05, mul(ICE, 0.32));

  const lines = new THREE.BufferGeometry(), faces = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lines.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  faces.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); faces.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  faces.setIndex(fi);
  return {lines, faces};
}

/** The marks that hang over the light and turn to the eyes: [text, where in the hall]. */
const NAMES = [
  ...H.racks.map(([x0, z0, x1, z1, h], i) => (i < 6 ? [`С${i + 1}`, [(x0 + x1) / 2, h + 1.2, z1 - 1.2]] : [`М${i - 5}`, [(x0 + x1) / 2, h + 1.0, (z0 + z1) / 2]])),
  ...belts.filter((b) => b.mark).map((b) => [b.mark, [b.to[0] + b.dir[0] * 1.5, 2.6, b.to[1] + b.dir[1] * 1.5], DEEP]),
  ['ДОКИ 1–4', [-18, 5.6, Z1]], ['ДОКИ 5–8', [18, 5.6, Z1]], ['ДВОР', [(DEPOT.yard[0] + DEPOT.yard[2]) / 2, 1.2, (DEPOT.yard[1] + DEPOT.yard[3]) / 2]],
];

function sheet() {
  return cached('tex:holo-names', () => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = 512; cv.height = NAMES.length * 64;
    g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
    g.font = `700 50px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff';
    NAMES.forEach(([t], i) => g.fillText(t, 256, i * 64 + 34, 500));
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 8;
    return t;
  });
}

function names() {
  const g = sheet().image.getContext('2d'), n = NAMES.length, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 12), uv = [], col = [], idx = [];
  g.font = `700 50px ${FONT}`;
  const list = NAMES.map(([t, p, c = PALE], i) => {
    const px = Math.min(500, g.measureText(t).width + 10), high = i < 6 || c === DEEP ? 0.060 : 0.046;
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { uv.push(0.5 + u * px / 1024, 1 - (i + 1 - v) / n); col.push(...mul(c, c === DEEP ? 2.6 : 1.1)); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    return {p: small(...p), w: high * px / 128, h: high};
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const turn = (eye) => {
    list.forEach(({p, w, h}, i) => {
      const x = eye[0] - p[0], z = eye[2] - p[2], l = Math.hypot(x, z) || 1, a = z / l * w, b = -x / l * w;
      pos.set([p[0] - a, p[1], p[2] - b, p[0] + a, p[1], p[2] + b, p[0] + a, p[1] + h, p[2] + b, p[0] - a, p[1] + h, p[2] - b], i * 12);
    });
    geo.attributes.position.needsUpdate = true;
  };
  return {geo, turn};
}

// ---------- the plan on the wall ----------

const [PX, PZ] = [2048, 528];
/** From the metres of the hall to the points of the picture: north is up, as the wall is. */
const S = 6.85, OX = 730, OZ = 46;
const plan = (x, z) => [OX + (x - H.house[0]) * S, OZ + (z - H.house[1]) * S];

function picture() {
  return cached('tex:holo-plan', () => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = PX; cv.height = PZ;
    const back = g.createLinearGradient(0, 0, 0, PZ);
    back.addColorStop(0, '#04141d'); back.addColorStop(1, '#072a3a');
    g.fillStyle = back; g.fillRect(0, 0, PX, PZ);
    g.fillStyle = 'rgba(120,205,235,.16)';
    for (let x = 26; x < PX; x += 44) for (let y = 22; y < PZ; y += 44) g.fillRect(x - 1, y - 1, 3, 3);
    const box = ([x0, z0, x1, z1], fill, edge, w = 3) => {
      const [a, b] = plan(x0, z0), [c, d] = plan(x1, z1);
      if (fill) { g.fillStyle = fill; g.fillRect(a, b, c - a, d - b); }
      if (edge) { g.strokeStyle = edge; g.lineWidth = w; g.strokeRect(a, b, c - a, d - b); }
    };
    const text = (t, x, y, px, c, align = 'left', bold = 600) => { g.font = `${bold} ${px}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); };
    const CY = '#7fdcff', DIM = 'rgba(127,220,255,.55)', AM = '#ffa040', INK = '#d8f3ff';

    // The house, its rooms in the west end, this room among them.
    box(H.house, 'rgba(70,170,215,.10)', CY, 4);
    for (const r of H.rooms) box(r, 'rgba(70,170,215,.12)', DIM, 3);
    box(H.box, null, DIM, 3);
    box([ROOM[0], ROOM[2], ROOM[3], ROOM[5]], 'rgba(255,150,50,.34)', AM, 4);
    // The fields at the docks, the racks with their bays.
    for (const f of H.fields) { g.setLineDash([9, 8]); box(f, null, DIM, 2); g.setLineDash([]); }
    H.racks.forEach(([x0, z0, x1, z1]) => {
      box([x0, z0, x1, z1], 'rgba(90,200,245,.34)', CY, 2);
      const long = z1 - z0 > x1 - x0, L = long ? z1 - z0 : x1 - x0, n = Math.round(L / 2.8);
      g.strokeStyle = 'rgba(4,24,34,.85)'; g.lineWidth = 3;
      for (let i = 1; i < n; i++) { const [a, b] = long ? plan(x0, z0 + L * i / n) : plan(x0 + L * i / n, z0), [c, d] = long ? plan(x1, z0 + L * i / n) : plan(x0 + L * i / n, z1); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
    });
    // The yard of containers: the higher a column, the lighter.
    for (const [x0, z0, x1, z1, n] of CASES) box([x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2], `rgba(60,225,190,${0.10 + 0.10 * n})`, null);
    // The belts with their arrows, the turntable, the marks of the roads.
    for (const b of belts) {
      const [a, c] = [plan(...b.from), plan(...b.to)];
      g.lineCap = 'butt';
      for (const [w, q] of [[12, CY], [7, '#0b3a4e']]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...c); g.stroke(); }
      if (!b.mark) continue;
      const [x, y] = b.tag ? plan(...b.tag) : [c[0] + b.dir[0] * 30, c[1] + b.dir[1] * 30];
      g.fillStyle = AM; g.beginPath(); g.arc(x, y, 21, 0, 7); g.fill();
      text(b.mark, x, y + 2, 32, '#1a0c02', 'center', 800);
    }
    box(H.turn, '#0b3a4e', INK, 4);
    for (const p of H.post) box(p, CY, null);
    // The gates of the docks and their numbers under the wall.
    H.docks.forEach((x, i) => {
      const [a, y] = plan(x, H.house[3]);
      g.fillStyle = INK; g.fillRect(a - 12, y - 7, 24, 11);
      g.fillStyle = DIM; g.fillRect(a - 3, y - 40, 6, 31);
      text(String(i + 1), a, y + 26, 30, INK, 'center', 700);
    });
    // The left glass: the name, what is what.
    text('РЦ «ПЕРЕВАЛ»', 44, 66, 62, INK, 'left', 800);
    text('план зала', 46, 122, 36, CY);
    g.fillStyle = AM; g.fillRect(44, 156, 596, 5);
    const rows = [['rack', 'Стеллажи С1–С6'], ['small', 'Мелкий груз М1–М4'], ['case', 'Двор контейнеров'], ['parcel', 'Посылка на ленте'], ['gate', 'Доки 1–8'], ['here', 'Вы здесь']];
    rows.forEach(([what, t], i) => {
      const y = 200 + i * 57;
      if (what === 'rack') { g.fillStyle = 'rgba(90,200,245,.45)'; g.fillRect(50, y - 20, 16, 40); g.fillRect(76, y - 20, 16, 40); g.strokeStyle = CY; g.lineWidth = 2; g.strokeRect(50, y - 20, 16, 40); g.strokeRect(76, y - 20, 16, 40); }
      if (what === 'small') { g.fillStyle = 'rgba(90,200,245,.45)'; g.fillRect(48, y - 8, 46, 16); g.strokeStyle = CY; g.lineWidth = 2; g.strokeRect(48, y - 8, 46, 16); }
      if (what === 'case') for (let j = 0; j < 3; j++) { g.fillStyle = `rgba(60,225,190,${0.3 + 0.2 * j})`; g.fillRect(50 + j * 15, y - 17, 12, 34); }
      if (what === 'parcel') { g.fillStyle = CY; g.fillRect(46, y - 7, 50, 14); g.fillStyle = '#0b3a4e'; g.fillRect(46, y - 4, 50, 8); g.fillStyle = AM; g.fillRect(62, y - 10, 20, 20); }
      if (what === 'gate') { g.fillStyle = INK; g.fillRect(58, y - 14, 26, 11); g.fillStyle = DIM; g.fillRect(68, y - 2, 6, 20); }
      if (what === 'here') { g.fillStyle = 'rgba(255,150,50,.40)'; g.fillRect(52, y - 18, 38, 36); g.strokeStyle = AM; g.lineWidth = 4; g.strokeRect(52, y - 18, 38, 36); }
      text(t, 122, y + 2, 38, what === 'here' ? '#ffb765' : INK);
    });
    // The right edge: where the three belts lead.
    text('ЛЕНТЫ', 1812, 66, 36, CY, 'left', 700);
    g.fillStyle = AM; g.fillRect(1812, 94, 196, 4);
    belts.filter((b) => b.mark).forEach((b, i) => {
      const y = 150 + i * 116, [p, ...q] = b.road.split(' ');
      g.fillStyle = AM; g.beginPath(); g.arc(1836, y + 18, 22, 0, 7); g.fill();
      text(b.mark, 1836, y + 20, 33, '#1a0c02', 'center', 800);
      text(p, 1872, y, 32, INK); text(q.join(' '), 1872, y + 38, 32, INK);
    });
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  });
}

// ---------- the whole ----------

const LIGHT = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending};

export function buildHolo(parent, {moving = () => null} = {}) {
  const group = new THREE.Group(), add = (o) => { o.userData.noCast = true; group.add(o); return o; };
  group.name = 'holo';
  parent.add(group);
  const {lines, faces} = standing(), words = names(), sheets = cached('mat:holo-faces', () => new THREE.MeshBasicMaterial({...LIGHT, vertexColors: true, side: THREE.DoubleSide}));
  add(new THREE.Mesh(faces, sheets));
  const thin = cached('mat:holo-lines', () => new THREE.LineBasicMaterial({...LIGHT, vertexColors: true}));
  add(new THREE.LineSegments(lines, thin));
  const marks = add(new THREE.Mesh(words.geo, cached('mat:holo-names', () => new THREE.MeshBasicMaterial({...LIGHT, vertexColors: true, map: sheet(), side: THREE.DoubleSide}))));
  marks.frustumCulled = false;
  // What moves: dashes on the belts, parcels, machines and men; over the table and once more on the plan.
  const dots = add(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cached('mat:holo-dots', () => new THREE.MeshBasicMaterial({...LIGHT})), (DASHES + MOVING) * 2));
  dots.frustumCulled = false;
  dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < dots.instanceMatrix.count; i++) dots.setColorAt(i, c.setRGB(0, 0, 0));
  // A sheet of light that goes over the hall and reads it.
  const sweep = new THREE.BufferGeometry(), y1 = 15 * K, z1 = (Z1 - Z0) * K / 2, tail = 7 * K, on = mul(ICE, 0.20);
  sweep.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -z1, 0, 0, z1, 0, y1, z1, 0, y1, -z1, 0, 0.002, -z1, 0, 0.002, z1, -tail, 0.002, z1, -tail, 0.002, -z1], 3));
  sweep.setAttribute('color', new THREE.Float32BufferAttribute([...on, ...on, ...mul(on, 0.12), ...mul(on, 0.12), ...on, ...on, 0, 0, 0, 0, 0, 0], 3));
  sweep.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const scan = add(new THREE.Mesh(sweep, sheets));
  scan.position.set(0, FOOT, CZ);

  const [a, b, y0, yt] = MAP, wall = add(new THREE.Mesh(new THREE.PlaneGeometry(b - a, yt - y0), cached('mat:holo-plan', () => new THREE.MeshBasicMaterial({map: picture(), toneMapped: false}))));
  wall.position.set((a + b) / 2, UP + (y0 + yt) / 2, ROOM[2] + 0.107);
  /** A point of the hall on the glass of the wall. */
  const onWall = (x, z) => { const [u, v] = plan(x, z); return [a + (b - a) * u / PX, UP + yt - (yt - y0) * v / PZ, ROOM[2] + 0.112]; };

  let t = 0;
  const update = (dt, eye) => {
    const away = Math.hypot(eye[0] - CX, eye[1] - UP - 1, eye[2] - CZ);
    group.visible = away < FAR;
    if (!group.visible) return;
    t += dt;
    // A line is a pixel wide from anywhere: from afar the net would run together into a white spot.
    thin.opacity = Math.min(1, Math.max(0.28, 2.3 / away));
    words.turn(eye);
    const go = (t / 11) % 1.25;
    scan.visible = go < 1;
    scan.position.x = CX + (X0 + (X1 - X0) * go - MX) * K;
    let n = 0;
    const put = (p, sx, sy, sz, col, k) => { m.makeScale(sx, sy, sz).setPosition(p[0], p[1], p[2]); dots.setMatrixAt(n, m); dots.setColorAt(n++, c.setRGB(col[0] * k, col[1] * k, col[2] * k)); };
    for (const q of belts) {
      const own = Math.floor(q.len / STEP), side = Math.abs(q.dir[0]) > 0.5;
      for (let i = 0; i < own; i++) {
        const s = (i * STEP + t * H.speed) % (own * STEP), x = q.from[0] + q.dir[0] * s, z = q.from[1] + q.dir[1] * s, k = 0.55 * Math.min(1, s, own * STEP - s);
        put(small(x, 0.95, z), (side ? 1.1 : 0.5) * K, 0.1 * K, (side ? 0.5 : 1.1) * K, ICE, k);
        const w = onWall(x, z);
        put(w, side ? 0.022 : 0.009, side ? 0.009 : 0.022, 0.001, ICE, k * 0.8);
      }
    }
    const list = moving() ?? [];
    for (let i = 0; i < Math.min(MOVING, list.length); i++) {
      const [x, y, z, kind = 0] = list[i];
      if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
      const [col, w, h, d] = KINDS[kind] ?? KINDS[0];
      put(small(x, y + h / 2, z), w * K, h * K, d * K, col, 2.0);
      put(onWall(x, z), 0.052, 0.052, 0.001, col, 1.1);
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true;
  };
  return {group, update};
}
