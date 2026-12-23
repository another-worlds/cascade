// What stands along the line of the trains (showcase stage 10): the beam, its
// pylons, arms and gallows, and on the walls it passes the lamps with their
// pools of light, ribs, pipes, decks, signs. Where each of them is was found by
// tools/line-dress.mjs with rays against the city; here they are drawn, one
// chunk of the line one mesh of each of four materials.
//
// A pool of light on a wall is a picture that adds light, not a lamp: there are
// three hundred of them, and nothing of theirs moves.
import * as THREE from 'three';
import {Soup, mad, sub, norm} from './soup.mjs';
import {cached, canvasTexture, FONT} from './places.mjs';
import DRESS from '../models/line-dress.json';

const CHUNK = 400, UP = [0, 1, 0];
/** The beam's outline: right, up from the car's floor. */
const BEAM = [[-0.62, -0.80], [0.62, -0.80], [0.62, -2.05], [0.42, -2.45], [-0.42, -2.45], [-0.62, -2.05]];
const HULL = 0x4a4640, DARK = 0x26282b, STEEL = 0x34363a, PALE = 0x6e675c, ORANGE = 0x9c4412;
const SODIUM = [0xff8a30, 0xbfe0ff];

const solid = () => cached('mat:line-solid', () => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.72, metalness: 0.15}));
const lit = () => cached('mat:line-lit', () => new THREE.MeshBasicMaterial({vertexColors: true}));
const pools = () => cached('mat:line-pools', () => new THREE.MeshBasicMaterial({vertexColors: true, map: poolPicture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
const signs = () => cached('mat:line-signs', () => new THREE.MeshBasicMaterial({map: signPicture(), color: new THREE.Color(1.5, 1.5, 1.5)}));

/** The light of a shaded lamp on the wall under it: bright at the lamp, wide and faint below. Grey, linear. */
function poolPicture() {
  const t = canvasTexture(128, 256, (g, W, H) => {
    const im = g.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / W * 2 - 1, y = (j + 0.5) / H, w = 0.10 + 0.52 * Math.sqrt(y);
      const edge = Math.min(1, (1 - Math.abs(x)) * 5) * Math.min(1, (1 - y) * 4), v = Math.exp(-2.0 * (x / w) ** 2) * (0.12 + 0.88 * Math.exp(-3.4 * y)) * Math.min(1, y * 22) * edge;
      const k = (j * W + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255 * v; im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
const SIGNS = [
  ['УРОВЕНЬ −2', 'Раскол · северная стенка', '#ff9d3c'], ['БЛОК 12', 'тепло · вода · воздух', '#9fe2e8'], ['ШАХТА 3', 'грузовые лифты ↓', '#ff9d3c'], ['НЕ ЛЕТАТЬ НИЖЕ ЛИНИИ', 'Диспетчер «Каскада»', '#ff6a4a'],
  ['КОЛЬЦО 1', 'поезд каждые 37 с', '#ffd9a0'], ['БЛОК 7', 'жилые палубы ↑', '#9fe2e8'], ['СМЕНА 2', '14:00 – 22:00', '#ffd9a0'], ['ПОД ГРУЗОМ НЕ СТОЯТЬ', 'краны работают ночью', '#ff6a4a'],
];
function signPicture() {
  return canvasTexture(2048, 1024, (g, W, H) => SIGNS.forEach(([a, b, c], i) => {
    const w = W / 2, h = H / 4, x = (i % 2) * w, y = Math.floor(i / 2) * h;
    g.fillStyle = '#0b0f12'; g.fillRect(x, y, w, h);
    g.fillStyle = c; g.fillRect(x + 18, y + 30, 14, h - 60);
    g.textBaseline = 'middle'; g.textAlign = 'left';
    let f = 118; do { f -= 4; g.font = `800 ${f}px ${FONT}`; } while (g.measureText(a).width > w - 100);
    g.fillText(a, x + 62, y + 96);
    g.globalAlpha = 0.75; g.font = `600 54px ${FONT}`; g.fillText(b, x + 64, y + 192); g.globalAlpha = 1;
  }));
}

export function buildTrack(line, group) {
  const N = Math.ceil(line.length / CHUNK), L = line.length / N, at = (s) => ((s % line.length) + line.length) % line.length;
  const chunks = Array.from({length: N}, () => ({solid: new Soup(), lit: new Soup(), pools: new Soup(), signs: new Soup()}));
  const near = (s) => line.stops.some((q) => Math.abs(((s - q.s + line.length * 1.5) % line.length) - line.length / 2) < 26);
  const warm = (c, k = 2.6) => c.lit.tint(0xff9a3c, k), cold = (c, k = 2.2) => c.lit.tint(0xbfe0ff, k);
  chunks.forEach((c, k) => {
    const steps = Math.round(L / 5);
    let a = line.pose(k * L);
    c.solid.tint(HULL);
    for (let i = 1; i <= steps; i++) {
      const b = line.pose(k * L + L * i / steps);
      BEAM.forEach((q, j) => {
        const r = BEAM[(j + 1) % BEAM.length], P = (o, v) => mad(o.p, o.r, v[0], o.u, v[1]);
        c.solid.quad(P(a, q), P(a, r), P(b, r), P(b, q));
      });
      a = b;
    }
    // Collars, lamps along both sides.
    c.solid.tint(DARK); warm(c);
    for (let s = 0; s < L; s += 12) {
      const o = line.pose(k * L + s), m = line.pose(k * L + s + 6);
      c.solid.box(mad(o.p, o.u, -1.66), o.r, o.u, o.f.map((v) => -v), 0.74, 0.92, 0.22);
      if (!near(k * L + s + 6)) for (const e of [-1, 1]) c.lit.box(mad(m.p, m.r, e * 0.64, m.u, -1.82), m.r, m.u, m.f.map((v) => -v), 0.03, 0.05, 1.1);
    }
  });

  // ---- the supports
  for (const {s, k, to} of DRESS.supports) {
    const c = chunks[Math.floor(at(s) / L) % N], o = line.pose(s), H = norm([o.f[0], 0, o.f[2]]), R = [-H[2], 0, H[0]], B = H.map((v) => -v), bottom = mad(o.p, o.u, -2.45);
    if (k === 'down' || k === 'deep') {
      const deep = k === 'deep', h = bottom[1] - to[1], w = deep ? 1.7 : 0.85, d = deep ? 2.4 : 1.3, mid = [bottom[0], bottom[1] - h / 2, bottom[2]];
      c.solid.tint(HULL);
      c.solid.box(mid, R, UP, B, w, h / 2 + 0.3, d);
      c.solid.box(mad(bottom, UP, -0.35), R, UP, B, w + 0.7, 0.6, d + 0.4);
      c.solid.box(mad(bottom, UP, -1.5), R, UP, B, w + 0.3, 0.6, d + 0.2);
      c.solid.tint(DARK);
      if (!deep) c.solid.box([bottom[0], to[1] + 0.8, bottom[2]], R, UP, B, 1.7, 1.1, 2.3);
      warm(c, deep ? 3.2 : 2.6);
      const step = deep ? 24 : 16;
      for (let y = 6; y < h - 4; y += step) {
        if (deep) c.solid.box(mad(bottom, UP, -y - 9), R, UP, B, w + 0.35, 0.7, d + 0.35);
        for (const e of [-1, 1]) c.lit.box(mad(bottom, UP, -y, R, e * (w + 0.02)), R, UP, B, 0.03, deep ? 1.1 : 0.5, 0.12);
      }
    } else if (k === 'side') {
      // An arm from the wall with its strut, a saddle under the beam, a cold lamp at the root.
      const foot = [to[0], bottom[1] - 0.55, to[2]], dir = norm(sub(foot, bottom)), end = mad(foot, dir, 1.2), low = [end[0], end[1] - Math.min(9, 0.5 * Math.hypot(...sub(foot, bottom)) + 2), end[2]];
      c.solid.tint(HULL);
      c.solid.bar(mad(bottom, UP, -0.55, dir, -1.2), end, 0.8, 0.55);
      c.solid.bar(mad(bottom, UP, -0.8, dir, 1.4), low, 0.45, 0.35);
      c.solid.tint(DARK);
      c.solid.box(mad(bottom, UP, 0.1), R, UP, B, 1.0, 0.42, 1.5);
      c.solid.box(mad(foot, dir, 0.1), R, UP, B, 1.2, 1.5, 1.6);
      cold(c).box(mad(foot, dir, -1.4, UP, -0.62), R, UP, B, 0.3, 0.05, 0.3);
    } else {
      // A gallows round the car: two legs, a head, rods to what is over it.
      const b = o.f.map((v) => -v);
      for (const e of [-1, 1]) {
        c.solid.tint(DARK).bar(mad(o.p, o.r, e * 2.6, o.u, -2.7), mad(o.p, o.r, e * 2.6, o.u, 4.4), 0.28, 0.4, H);
        c.solid.tint(HULL).bar(mad(o.p, o.r, e * 2.2, o.u, 4.6), [o.p[0] + o.r[0] * e * 2.2, to[1] + 0.6, o.p[2] + o.r[2] * e * 2.2], 0.16, 0.16);
      }
      c.solid.tint(DARK);
      c.solid.bar(mad(o.p, o.r, -2.9, o.u, 4.6), mad(o.p, o.r, 2.9, o.u, 4.6), 0.45, 0.4);
      c.solid.bar(mad(o.p, o.r, -2.9, o.u, -2.75), mad(o.p, o.r, 2.9, o.u, -2.75), 0.45, 0.32);
      cold(c).box(mad(o.p, o.u, 4.16), o.r, o.u, b, 0.9, 0.03, 0.12);
    }
  }

  // ---- the walls: N out of the wall, T along it (to the left of who looks at it), UP
  const poses = Array.from({length: Math.floor(line.length / 40)}, (_, i) => line.pose(i * 40).p);
  const chunkAt = (p) => { let b = 0, bd = Infinity; poses.forEach((q, i) => { const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (e < bd) { bd = e; b = i; } }); return chunks[Math.floor(b * 40 / L) % N]; };
  /** A lit plate w × h with its middle at (t, y) of the wall, `out` metres before it. */
  const plate = (soup, P, X, nz, t, y, out, w, h, uv) => {
    const q = (a, b) => mad(P, X, t + a * w / 2, UP, y + b * h / 2, nz, out);
    soup.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), uv);
  };
  const pool = (c, P, X, nz, t, y, w, h, tone, k) => { c.pools.tint(SODIUM[tone], k); plate(c.pools, P, X, nz, t, y - h / 2, 0.12, w, h, [0, 0, 1, 1]); };
  const draw = {
    lamp(c, P, X, Z, k, tone) {
      const b = (t, y, z, hx, hy, hz) => c.solid.box(mad(P, X, t * k, UP, y * k, Z, z * k), X, UP, Z, hx * k, hy * k, hz * k);
      c.solid.tint(DARK); b(0, 0.05, 0.4, 0.05, 0.05, 0.45); b(0, 0, 0.85, 0.42, 0.09, 0.2); b(0, 0, 0.06, 0.16, 0.3, 0.06);
      c.lit.tint(SODIUM[tone], tone ? 4 : 6).box(mad(P, UP, -0.1 * k, Z, 0.85 * k), X, UP, Z, 0.36 * k, 0.03 * k, 0.15 * k);
      pool(c, P, X, Z, 0, 0.15 * k, 9 * k, 12 * k, tone, tone ? 0.5 : 1.0);
    },
    slit(c, P, X, Z, k, tone) {
      c.solid.tint(DARK).box(mad(P, Z, 0.1), X, UP, Z, 3.4 * k, 0.34 * k, 0.1);
      c.lit.tint(tone ? 0xbfe0ff : 0xffa04a, tone ? 1.8 : 2.4);
      plate(c.lit, P, X, Z, 0, 0, 0.23, 6.4 * k, 0.24 * k);
      pool(c, P, X, Z, 0, 0.3 * k, 9 * k, 4.2 * k, tone, 0.2);
    },
    rib(c, P, X, Z, k, y) {
      c.solid.tint(DARK).box(mad(P, UP, -k, Z, 0.3 * k), X, UP, Z, 0.55 * k, (y + 1) * k, 0.45 * k);
      c.solid.tint(STEEL).box(mad(P, UP, -k, Z, 0.8 * k), X, UP, Z, 0.32 * k, (y + 0.6) * k, 0.08 * k);
      warm(c, 3);
      for (let v = -y; v < y; v += 7) plate(c.lit, P, X, Z, 0, v * k, 0.9 * k, 0.12 * k, 0.9 * k);
    },
    pipes(c, P, X, Z, k, y, i) {
      const col = [0x5b3a22, 0x3a3f42, 0x18454a];
      for (let j = 0; j < 4; j++) c.solid.tint(j === i ? ORANGE : col[(i + j) % 3]).tube(mad(P, X, (j - 1.5) * 0.7 * k, UP, -y * k, Z, 0.4 * k), mad(P, X, (j - 1.5) * 0.7 * k, UP, y * k, Z, 0.4 * k), (j % 2 ? 0.17 : 0.25) * k);
      c.solid.tint(DARK);
      for (let v = -y + 1; v < y; v += 4.5) c.solid.box(mad(P, UP, v * k, Z, 0.34 * k), X, UP, Z, 1.55 * k, 0.14 * k, 0.36 * k);
    },
    vent(c, P, X, Z, k, i) {
      const b = (t, y, z, hx, hy, hz) => c.solid.box(mad(P, X, t * k, UP, y * k, Z, z * k), X, UP, Z, hx * k, hy * k, hz * k);
      c.solid.tint(STEEL); b(0, 0, 0.3, 2.3, 1.7, 0.3);
      c.solid.tint(0x0c0d0e); b(0.4, 0, 0.6, 1.7, 1.35, 0.03);
      c.solid.tint(PALE); for (let j = 0; j < 6; j++) b(0.4, -1.1 + j * 0.44, 0.66, 1.66, 0.07, 0.06);
      c.solid.tint(ORANGE); b(-1.75, 0, 0.61, 0.28, 1.3, 0.02);
      c.lit.tint(i % 3 ? 0xff9a3c : 0xff3a26, 3); plate(c.lit, P, X, Z, -1.75 * k, 1.45 * k, 0.65 * k, 0.24 * k, 0.12 * k);
    },
    deck(c, P, X, Z, k, i) {
      const b = (t, y, z, hx, hy, hz) => c.solid.box(mad(P, X, t * k, UP, y * k, Z, z * k), X, UP, Z, hx * k, hy * k, hz * k);
      c.solid.tint(STEEL); b(0, -0.2, 1, 6, 0.2, 1.05);
      c.solid.tint(DARK); for (const t of [-4.6, 0, 4.6]) b(t, -0.7, 0.8, 0.16, 0.45, 0.7);
      c.solid.tint(DARK); for (let t = -6; t <= 6; t += 1.5) b(t, 0.52, 1.98, 0.03, 0.52, 0.03);
      c.solid.tint(0x8a5a26); b(0, 1.06, 1.98, 6, 0.04, 0.04); c.solid.tint(DARK); b(0, 0.55, 1.98, 6, 0.02, 0.02);
      // A lit doorway, the slit of a room behind the wall, a lamp over it.
      c.solid.tint(DARK); b(-3.2, 1.45, 0.08, 1.25, 1.5, 0.1); b(2.2, 1.95, 0.08, 3.1, 0.75, 0.1);
      c.lit.tint(i % 2 ? 0xffb060 : 0xcfe8ff, i % 2 ? 1.5 : 1.0);
      for (const t of [-0.52, 0.52]) plate(c.lit, P, X, Z, (-3.2 + t) * k, 1.4 * k, 0.2 * k, 0.9 * k, 2.4 * k);
      for (let j = 0; j < 3; j++) plate(c.lit, P, X, Z, (0.2 + j * 2) * k, 1.95 * k, 0.2 * k, 1.8 * k, 1.1 * k);
      warm(c, 3).box(mad(P, UP, -0.42 * k, Z, 1.9 * k), X, UP, Z, 5.6 * k, 0.03 * k, 0.04 * k);
      c.solid.tint(DARK); b(-0.8, 3.6, 0.6, 0.5, 0.1, 0.25);
      c.lit.tint(SODIUM[0], 5).box(mad(P, X, -0.8 * k, UP, 3.48 * k, Z, 0.6 * k), X, UP, Z, 0.42 * k, 0.03 * k, 0.18 * k);
      pool(c, P, X, Z, -0.8 * k, 3.6 * k, 9 * k, 4.2 * k, 0, 0.7);
    },
    sign(c, P, X, Z, k, i) {
      c.solid.tint(DARK).box(mad(P, Z, 0.2), X, UP, Z, 6.6 * k, 1.75 * k, 0.2);
      const u = (i % 2) / 2, v = 1 - Math.floor(i / 2) / 4;
      c.signs.col = null;
      plate(c.signs, P, X, Z, 0, 0, 0.43, 12.8 * k, 3.2 * k, [u, v - 0.25, u + 0.5, v]);
    },
  };
  for (const [kind, list] of Object.entries(DRESS.walls)) for (const [x, y, z, nx, nz, k, ...more] of list) draw[kind](chunkAt([x, y, z]), [x, y, z], [nz, 0, -nx], [nx, 0, nz], k, ...more);

  const mats = {solid, lit, pools, signs};
  chunks.forEach((c, k) => {
    for (const [n, mat] of Object.entries(mats)) if (c[n].i.length) {
      const m = c[n].mesh(mat(), `line:${n}:${k}`);
      m.userData.noCast = n !== 'solid';
      if (n === 'pools') m.renderOrder = 2;
      group.add(m);
    }
  });
}
