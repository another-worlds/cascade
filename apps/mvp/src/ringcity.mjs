// The night city inside the ring of the main station (showcase stage 11): the
// sectors of models/make_ringcity.py set round the drum, the signs of its
// streets, the cars that fly between its towers. It is drawn only for eyes
// that are inside the ring; then nothing of the outside is (view.mjs, `sealed`).
//
// Up is toward the axis everywhere (ring.mjs), so the city closes overhead
// behind its ceiling: from one place some hundred and fifty degrees are seen.
import * as THREE from 'three';
import {createRing} from './ring.mjs';
import {kitRooms} from './kit.mjs';
import {canvasTexture, FONT} from './places.mjs';
import RING from '../models/ring.json';

/** The words of the city: 0..7 stand tall, the others lie wide; the light of each is in make_ringcity.py. */
const TALL = [['ЛАПША', '#ff5c9e'], ['ОРБИТА', '#6fe4ff'], ['БАНИ 24', '#ffb060'], ['ГРАНИТ', '#8ea2ff'], ['КАРАОКЕ', '#ff6cab'], ['АПТЕКА', '#7dffb0'], ['РЕМОНТ', '#ffb060'], ['СОН 8 Ч', '#6fe4ff']];
const WIDE = [
  ['ВЕКТОР', 'двигатели и сердца к ним', '#6fe4ff'], ['ПОЛНОЧЬ', 'здесь всегда столько', '#ff6cab'], ['РЫНОК 3', 'всё, что долетело', '#ffb060'], ['ТИХИЙ ЧАС', 'капсулы от 40 кр', '#93a6ff'],
  ['КИМ И ДОЧЕРИ', 'лапша с 2391 года', '#ff6cab'], ['ЛЁД «КОЛЬЦА»', 'чистый, из пояса', '#6fe4ff'], ['ДОМА БУДЕТ УТРО', '«Каскад» · билеты вниз', '#ffb060'], ['САД НА КРЫШЕ', 'ярус 7 · вход свободный', '#7dffb0'],
  ['СМЕНА КОНЧИЛАСЬ', 'бар «Второй пилот»', '#93a6ff'], ['ТЫ НЕ ОДИН', 'голос на связи · канал 6', '#ff6cab'], ['ВОДА', 'пей больше, чем летаешь', '#6fe4ff'], ['ЗОЛОТО ЛУНЫ', 'скупка · честный вес', '#ffb060'],
  ['ТАНЦЫ БЕЗ ВЕСА', 'пятница · осевой зал', '#ff6cab'], ['КАСКАД · ЖИЛОЕ КОЛЬЦО', 'добро пожаловать домой', '#6fe4ff'], ['РИНГ', 'бои дронов', '#93a6ff'], ['ГОРЯЧЕЕ', 'круглые сутки', '#ffb060'],
];
/** Atlas 2048 × 2048: eight tall cells over sixteen wide ones. */
const cell = (i) => (i < 8 ? [i / 8, 0.5, (i + 1) / 8, 1] : [((i - 8) % 4) / 4, 0.375 - Math.floor((i - 8) / 4) / 8, ((i - 8) % 4 + 1) / 4, 0.5 - Math.floor((i - 8) / 4) / 8]);
function atlas() {
  return canvasTexture(2048, 2048, (g) => {
    g.fillStyle = '#05060a'; g.fillRect(0, 0, 2048, 2048);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const neon = (text, x, y, c, blur) => { g.shadowColor = c; g.fillStyle = c; g.shadowBlur = blur; g.fillText(text, x, y); g.shadowBlur = 0; g.globalAlpha = 0.6; g.fillStyle = '#ffffff'; g.fillText(text, x, y); g.globalAlpha = 1; };
    TALL.forEach(([text, c], i) => {
      const x = i * 256, n = text.length, step = Math.min(190, 960 / n);
      const f = g.createLinearGradient(0, 0, 0, 1024); f.addColorStop(0, '#0b0d16'); f.addColorStop(1, `${c}2a`); g.fillStyle = f; g.fillRect(x + 6, 6, 244, 1012);
      g.strokeStyle = c; g.lineWidth = 7; g.strokeRect(x + 16, 16, 224, 992);
      g.font = `800 ${Math.round(step * 0.98)}px ${FONT}`;
      [...text].forEach((q, k) => neon(q, x + 128, 512 + (k - (n - 1) / 2) * step, c, 26));
    });
    WIDE.forEach(([a, b, c], i) => {
      const x = (i % 4) * 512, y = 1024 + Math.floor(i / 4) * 256;
      const f = g.createLinearGradient(x, y, x + 512, y + 256); f.addColorStop(0, `${c}${i % 3 ? '22' : '66'}`); f.addColorStop(1, '#070910'); g.fillStyle = f; g.fillRect(x + 4, y + 4, 504, 248);
      if (i % 3 === 0) { g.globalAlpha = 0.35; g.strokeStyle = c; g.lineWidth = 6; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(x + 420, y + 256, 40 + k * 34, Math.PI, 0); g.stroke(); } g.globalAlpha = 1; }
      let s = 96; do { s -= 4; g.font = `800 ${s}px ${FONT}`; } while (g.measureText(a).width > 460);
      neon(a, x + 256, y + 108, c, 20);
      s = 46; do { s -= 2; g.font = `600 ${s}px ${FONT}`; } while (g.measureText(b).width > 460);
      g.fillStyle = '#f4f6f8'; g.fillText(b, x + 256, y + 194);
    });
  });
}

/** Cars on their lanes between the towers: one mesh, the clock moves it in the shader. */
function traffic(ring) {
  const p = [], c = [], lane = [], ix = [];
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const box = (x0, y0, z0, x1, y1, z1, col, L) => {
    for (const [a, b, d, e] of [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]]) {
      const o = p.length / 3;
      for (const q of [a, b, d, e]) { p.push(...q); c.push(...col); lane.push(...L); }
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  };
  // [across, height, metres a second, how many]: + goes with the angle.
  for (const [x, h, v, n] of [[66, 34, 24, 44], [66, 50, 31, 36], [-66, 34, -24, 44], [-66, 50, -31, 36], [108, 26, -19, 40], [-108, 26, 19, 40], [110, 62, 27, 26], [-110, 62, -27, 26], [0, 66, 36, 26], [106, 104, -34, 22], [-106, 104, 34, 22]]) {
    for (let i = 0; i < n; i++) {
      const L = [(i + rnd() * 0.7) / n * Math.PI * 2, v / (ring.data.floor - h), x + (rnd() - 0.5) * 3, h + (rnd() - 0.5) * 3], w = 0.9 + rnd() * 0.5, l = 2 + rnd() * 2, dark = [0.012, 0.013, 0.02];
      box(-w, 0, -l, w, 1.2, l, dark, L);
      for (const e of [-0.6, 0.6]) { box((e - 0.2) * w, 0.35, -l - 0.12, (e + 0.2) * w, 0.75, -l, [5, 4.6, 3.8], L); box((e - 0.28) * w, 0.45, l, (e + 0.28) * w, 0.75, l + 0.1, [4.5, 0.16, 0.10], L); }
      if (i % 3 === 0) box(-w - 0.06, 0.1, -l * 0.7, w + 0.06, 0.2, l * 0.7, i % 2 ? [0.2, 1.6, 2.4] : [2.4, 0.2, 1.0], L);
      if (i % 11 === 0) box(-0.3, 1.2, -0.3, 0.3, 1.5, 0.3, [3, 1.2, 0.2], L);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('aLane', new THREE.Float32BufferAttribute(lane, 4));
  g.setIndex(ix);
  const time = {value: 0}, m = new THREE.MeshBasicMaterial({vertexColors: true});
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTraffic = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLane; uniform float uTraffic;')
      .replace('#include <begin_vertex>', `
  float ta = aLane.x + uTraffic * aLane.y, tr = ${ring.data.floor.toFixed(1)} - aLane.w - position.y, tz = position.z * (aLane.y > 0.0 ? 1.0 : -1.0);
  vec2 tu = vec2(cos(ta), sin(ta));
  vec3 transformed = vec3(aLane.z + position.x * (aLane.y > 0.0 ? 1.0 : -1.0), ${ring.data.centre[0].toFixed(1)} - tu.x * tr - tu.y * tz, ${ring.data.centre[1].toFixed(1)} - tu.y * tr + tu.x * tz);`);
  };
  m.customProgramCacheKey = () => 'ring-traffic';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'ring:traffic'; mesh.frustumCulled = false; mesh.userData = {keep: true, noCast: true};
  return {mesh, time};
}

export function buildRingCity(group) {
  const ring = createRing(RING), kit = kitRooms('ringcity', {turned: true}), {boards, step} = kit.head.signs;
  const root = new THREE.Group();
  root.name = 'ring:inside'; root.visible = false; root.userData.keep = root.userData.ring = true;
  const signs = new THREE.MeshBasicMaterial({map: atlas(), color: new THREE.Color(2.1, 2.1, 2.1)});
  // The sectors were lit in a row: each goes back to its own middle.
  const parts = Object.fromEntries(kit.rooms.map((r, i) => {
    if (!r.geometry.userData.centred) { r.geometry.translate(0, 0, -i * step); r.geometry.userData.centred = true; }
    const p = [], uv = [], ix = [];
    for (const [room, x, y, z, fx, fz, w, h, c] of boards) {
      if (room !== i) continue;
      const o = p.length / 3, [u0, v0, u1, v1] = cell(c), rx = fz, rz = -fx;
      for (const [a, b, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { p.push(x + rx * a * w / 2, y + b * h / 2, z + rz * a * w / 2); uv.push(u, v); }
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    return [r.name, {city: r.geometry, boards: g}];
  }));
  const plain = ['a', 'b', 'c', 'd'], m4 = new THREE.Matrix4();
  let s = 11, was = '';
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const sectors = ring.sectors.map((a) => {
    const own = Math.abs(a) < 4 ? 'quarter' : a === ring.cross ? 'portal' : a > ring.cross && a < -30 ? 'ramp' : null;
    let name = own;
    if (!own) { do name = plain[Math.floor(rnd() * 4)]; while (name === was); was = name; }
    const o = new THREE.Group(), t = a * Math.PI / 180, turn = !own && rnd() < 0.5;
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, Math.cos(t), Math.sin(t)), Z = new THREE.Vector3(0, -Math.sin(t), Math.cos(t));
    if (turn) { X.negate(); Z.negate(); }
    o.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
    o.position.set(...ring.at(a, 0, 0));
    for (const [g, mat] of [[parts[name].city, kit.material], [parts[name].boards, signs]]) {
      const m = new THREE.Mesh(g, mat);
      m.name = `ring:${name}`; m.userData = {keep: true, noCast: true};
      o.add(m);
    }
    root.add(o);
    return {a, o};
  });
  const cars = traffic(ring);
  root.add(cars.mesh);
  group.add(root);
  let open = false, track = null;
  return {
    ring, root, material: kit.material,
    /** The line's way (ring-track.mjs): its gates are the planes in which the eyes change worlds. */
    set track(v) { track = v; },
    /** Once a frame: the eyes in the station's metres. True while they are inside. */
    update(eye, t) {
      open = ring.inside(eye);
      for (const q of track?.gates ?? []) {
        const v = eye.map((c, i) => c - q.p[i]), d = v[0] * q.f[0] + v[1] * q.f[1] + v[2] * q.f[2];
        if (Math.abs(d) < 60 && Math.hypot(...v.map((c, i) => c - d * q.f[i])) < q.half + 3) open = d > 0;
      }
      track?.update(t);
      root.visible = open;
      if (open) {
        const w = ring.where(eye);
        for (const q of sectors) { const d = Math.abs(((q.a - w.a + 540) % 360) - 180); q.o.visible = d < 80; }
        for (const q of track?.chunks ?? []) q.m.visible = Math.abs(((q.at - w.a + 540) % 360) - 180) < 80 + q.half;
        cars.time.value = t % 1e5;
      }
      return open;
    },
    get open() { return open; },
  };
}
