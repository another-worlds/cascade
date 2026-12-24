// The port's ships (ADR 0098): the freight boat, the shuttle and the private
// yacht that fly to А1 and А2, stand on pallets and live in the boxes. The
// core says where each of them is; here is only how they look. Our own shapes:
// clean painted hulls, graphite below, one coloured band; every kind is one
// mesh of the body, one of the legs, one of what glows, one of the exhaust.
// The origin is the core's: 3.5 m over the pallet, nose to −z. The half sizes
// of the hulls are in crates/cascade-core/data/mvp-hangars.json (`kinds`).
import * as THREE from 'three';
import {painter} from '../cockpit/geo.mjs';
import {FONT, canvasTexture} from '../places.mjs';

const WHITE = 0xc9cdce, GREY = 0x8b9297, GRAPHITE = 0x343a40, DARK = 0x16191d, GLASS = 0x0c1218, STEEL = 0x5c646b;
/** The band of a ship: clean paints of the port. */
const BANDS = [0xe8752a, 0x2f8a96, 0xd8a23a, 0x4d6fa8];
const WARM = 0xffd9a0, COLD = 0xcfe6ff, RED = 0xff3a28, GREEN = 0x38ff7a, BLUE = 0x86d6ff;

/**
 * A hull of flat faces through sections [z, width, height, y of the middle, cut of the corners]: an octagon at each.
 * `paint` gives the colours of its bottom, the lower cut, the side, the upper cut and the top.
 */
function loft(p, secs, paint) {
  const ring = ([z, w, h, y, c]) => {
    const a = w / 2, b = h / 2, k = Math.min(c, a * 0.95, b * 0.95);
    return [[-a + k, y - b, z], [a - k, y - b, z], [a, y - b + k, z], [a, y + b - k, z], [a - k, y + b, z], [-a + k, y + b, z], [-a, y + b - k, z], [-a, y - b + k, z]];
  };
  const [low, under, side, over, top] = paint, colour = [low, under, side, over, top, over, side, under], sets = new Map();
  const tri = (c, ...q) => { if (!sets.has(c)) sets.set(c, []); sets.get(c).push(...q.flat()); };
  const R = secs.map(ring);
  for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < 8; k++) {
    const m = (k + 1) % 8, [a, b, c, d] = [R[i][k], R[i][m], R[i + 1][m], R[i + 1][k]];
    tri(colour[k], a, b, c); tri(colour[k], a, c, d);
  }
  for (const [r, f] of [[R[0], 1], [R.at(-1), -1]]) for (let k = 1; k < 7; k++) f > 0 ? tri(side, r[0], r[k + 1], r[k]) : tri(side, r[0], r[k], r[k + 1]);
  for (const [c, q] of sets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    g.computeVertexNormals();
    p.add(g, c);
  }
  return p;
}
const X = [Math.PI / 2, 0, 0];

/** Four legs with feet on the pallet, 3.5 m below the origin; they go up into the hull as one. */
function legs(at) {
  const p = painter();
  for (const [x, z, y] of at) {
    p.box(STEEL, [0.26, y + 3.4, 0.34], [x, (y - 3.4) / 2, z]).box(GRAPHITE, [0.5, 0.9, 0.7], [x, y - 0.3, z]);
    p.slab(DARK, [0.95, 0.16, 1.25], [x, -3.42, z]);
  }
  return p.build();
}

const KINDS = {
  // A box of freight between a cabin and four drives: the working boat of the port.
  boat(band) {
    const b = painter(), l = painter(), e = painter();
    loft(b, [[-8.6, 3.4, 1.2, -0.5, 0.4], [-7.3, 4.9, 2.7, -0.1, 0.7], [-4.7, 5.3, 3.7, 0.25, 0.7], [-4.2, 5.3, 3.7, 0.25, 0.7]], [GRAPHITE, GREY, WHITE, WHITE, WHITE]);
    loft(b, [[-8.05, 3.5, 0.9, 0.55, 0.3], [-6.75, 4.6, 1.15, 1.02, 0.4], [-5.6, 4.9, 1.0, 1.35, 0.4]], [GLASS, GLASS, GLASS, GLASS, GLASS]);
    b.slab(GRAPHITE, [3.0, 1.2, 11.6], [0, 1.25, 1.9]).slab(GREY, [1.7, 0.5, 9.6], [0, 1.95, 1.6]);
    for (const z of [-2.35, 0.95, 4.25]) {
      b.slab(band, [6.2, 3.0, 3.1], [0, -0.95, z], [0, 0, 0], 0.12);
      for (const x of [-3.13, 3.13]) for (const q of [-1.1, 0, 1.1]) b.box(GRAPHITE, [0.08, 2.4, 0.1], [x, -0.95, z + q]);
    }
    for (const z of [-4.02, -0.7, 2.6, 5.9]) b.slab(GRAPHITE, [6.7, 3.5, 0.22], [0, -0.85, z], [0, 0, 0], 0.3);
    for (const x of [-1, 1]) for (const z of [-4.7, 6.6]) {
      const q = painter();
      loft(q, [[-1.7, 0.9, 0.9, 0, 0.3], [-1.2, 1.5, 1.5, 0, 0.45], [1.3, 1.5, 1.5, 0, 0.45], [1.8, 1.15, 1.15, 0, 0.4]], [GRAPHITE, GREY, WHITE, WHITE, WHITE]);
      take(b, q, [x * 3.75, 0.95, z]);
      b.slab(GRAPHITE, [1.2, 0.5, 1.4], [x * 2.9, 0.95, z]).box(band, [0.05, 0.3, 1.6], [x * 4.5, 0.95, z]);
    }
    b.slab(GRAPHITE, [4.4, 2.6, 1.9], [0, 0.2, 7.3], [0, 0, 0], 0.4);
    for (const x of [-1.15, 1.15]) { b.cyl(DARK, 0.72, 0.9, 0.7, [x, 0.1, 8.4], X, 24); e.cyl(BLUE, 0.6, 0.6, 0.05, [x, 0.1, 8.72], X, 24); }
    for (const x of [-1.2, 1.2]) l.box(COLD, [0.9, 0.14, 0.06], [x, -0.35, -8.5], [0, 0, 0]);
    l.box(RED, [0.1, 0.16, 0.6], [-4.5, 1.3, -4.7]).box(GREEN, [0.1, 0.16, 0.6], [4.5, 1.3, -4.7]);
    for (const z of [-2.35, 0.95, 4.25]) for (const x of [-3.18, 3.18]) l.box(WARM, [0.04, 0.12, 0.9], [x, 0.36, z]);
    return {body: b.build(), lights: l.build(), fire: e.build(), legs: legs([[-2.4, -3.2, -1.6], [2.4, -3.2, -1.6], [-2.4, 5.1, -1.6], [2.4, 5.1, -1.6]]), name: [[-3.16, -0.95, 0.95], [3.16, -0.95, 0.95]], name_w: 2.7};
  },
  // Eight seats behind round windows: a long soft hull on two drives.
  shuttle(band) {
    const b = painter(), l = painter(), e = painter();
    loft(b, [[-8.1, 1.2, 0.7, -0.75, 0.3], [-7.2, 3.0, 1.8, -0.55, 0.7], [-5.4, 4.3, 3.1, -0.05, 1.0], [-2.6, 4.7, 3.7, 0.15, 1.15], [4.2, 4.7, 3.7, 0.15, 1.15], [6.6, 4.0, 3.0, 0.3, 0.95], [7.6, 2.9, 2.1, 0.45, 0.7]], [GRAPHITE, GREY, WHITE, WHITE, WHITE]);
    loft(b, [[-7.0, 2.3, 0.55, 0.32, 0.25], [-5.7, 3.35, 1.1, 0.95, 0.4], [-4.3, 3.6, 0.9, 1.45, 0.4]], [GLASS, GLASS, GLASS, GLASS, GLASS]);
    // The band along the side, over the row of windows; the crew's door.
    for (const x of [-1, 1]) {
      b.box(band, [0.06, 0.34, 8.6], [x * 2.35, -0.62, 0.4]).box(GRAPHITE, [0.05, 0.62, 5.9], [x * 2.35, 0.42, 1.0]);
      b.box(GREY, [0.06, 2.1, 1.1], [x * 2.36, -0.05, -2.9]);
      for (let i = 0; i < 4; i++) l.box(WARM, [0.05, 0.42, 0.72], [x * 2.37, 0.42, -0.95 + i * 1.3]);
      // A stub wing and the drive under it.
      b.slab(GRAPHITE, [1.7, 0.26, 3.4], [x * 2.7, -0.2, 3.9]);
      const q = painter();
      loft(q, [[1.9, 0.9, 0.9, -0.35, 0.3], [2.5, 1.45, 1.45, -0.35, 0.45], [5.9, 1.45, 1.45, -0.35, 0.45], [6.9, 1.0, 1.0, -0.35, 0.35]], [GRAPHITE, GREY, WHITE, WHITE, band]);
      take(b, q, [x * 3.05, 0, 0]);
      b.cyl(DARK, 0.5, 0.62, 0.8, [x * 3.05, -0.35, 7.1], X, 24);
      e.cyl(BLUE, 0.44, 0.44, 0.05, [x * 3.05, -0.35, 7.52], X, 24);
    }
    b.slab(GRAPHITE, [0.3, 1.5, 2.3], [0, 1.9, 5.7], [0.32, 0, 0], 0.08).box(band, [0.32, 0.3, 1.5], [0, 2.4, 6.05], [0.32, 0, 0]);
    l.box(COLD, [1.5, 0.12, 0.06], [0, -0.95, -8.12]).box(RED, [0.1, 0.14, 0.5], [-3.8, -0.35, 3.2]).box(GREEN, [0.1, 0.14, 0.5], [3.8, -0.35, 3.2]).box(COLD, [0.7, 0.1, 0.06], [0, 0.45, 7.63]);
    return {body: b.build(), lights: l.build(), fire: e.build(), legs: legs([[0, -5.2, -1.2], [-1.7, 3.1, -1.4], [1.7, 3.1, -1.4]]), name: [[-2.4, -1.05, 0.9], [2.4, -1.05, 0.9]], name_w: 2.6};
  },
  // A private ship of four seats: a flat wedge, a long canopy, wings that fold down over the drives.
  yacht(band) {
    const b = painter(), l = painter(), e = painter();
    loft(b, [[-7.5, 0.7, 0.35, -0.55, 0.15], [-5.6, 2.2, 1.1, -0.4, 0.45], [-2.2, 3.5, 2.0, -0.1, 0.8], [2.4, 4.1, 2.4, 0.05, 0.95], [5.6, 3.7, 2.0, 0.1, 0.8], [6.8, 2.9, 1.4, 0.15, 0.6]], [GRAPHITE, GRAPHITE, WHITE, WHITE, WHITE]);
    loft(b, [[-4.6, 0.9, 0.3, 0.28, 0.12], [-3.0, 1.9, 0.95, 0.82, 0.4], [-0.6, 2.3, 1.2, 1.2, 0.5], [1.8, 2.1, 0.9, 1.3, 0.4], [3.4, 1.3, 0.4, 1.25, 0.18]], [GLASS, GLASS, GLASS, GLASS, GLASS]);
    b.box(band, [0.5, 0.05, 2.7], [0, 0.18, -5.6], [0.21, 0, 0]);
    for (const x of [-1, 1]) {
      b.slab(WHITE, [2.6, 0.22, 3.6], [x * 2.8, -0.12, 3.0], [0, x * 0.18, -x * 0.16], 0.06).slab(band, [0.2, 1.15, 2.3], [x * 4.0, -0.2, 3.7], [0.16, 0, 0], 0.05);
      const q = painter();
      loft(q, [[0.4, 0.7, 0.6, -0.4, 0.2], [1.2, 1.25, 1.15, -0.4, 0.4], [5.0, 1.25, 1.15, -0.4, 0.4], [6.1, 0.9, 0.85, -0.4, 0.3]], [GRAPHITE, GRAPHITE, GREY, WHITE, WHITE]);
      take(b, q, [x * 1.75, -0.1, 0.9]);
      b.cyl(DARK, 0.42, 0.52, 0.7, [x * 1.75, -0.5, 7.15], X, 24);
      e.cyl(BLUE, 0.37, 0.37, 0.05, [x * 1.75, -0.5, 7.52], X, 24);
      l.box(x < 0 ? RED : GREEN, [0.08, 0.12, 0.6], [x * 4.13, 0.2, 3.4]);
      b.box(band, [0.05, 0.2, 5.2], [x * 2.04, 0.0, 1.4]);
    }
    l.box(COLD, [0.8, 0.08, 0.06], [0, -0.55, -7.52]).box(WARM, [1.3, 0.06, 0.06], [0, 0.82, 6.82]);
    return {body: b.build(), lights: l.build(), fire: e.build(), legs: legs([[0, -4.2, -0.8], [-1.6, 3.6, -1.0], [1.6, 3.6, -1.0]]), name: [[-2.09, -0.42, 0.7], [2.09, -0.42, 0.7]], name_w: 2.2};
  },
};
/** One painter's pieces into another, moved. */
function take(to, from, at) {
  const g = from.build(), n = g.attributes.color, seen = new Map();
  const c = new THREE.Color(), idx = g.attributes.position.count;
  for (let i = 0; i < idx; i++) { c.fromBufferAttribute(n, i); const k = c.getHex(); if (!seen.has(k)) seen.set(k, []); seen.get(k).push(i); }
  for (const [hex, list] of seen) {
    const s = new THREE.BufferGeometry(), p = [], q = [];
    for (const i of list) { p.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); q.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); }
    s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); s.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3));
    to.add(s, hex, at);
  }
  return to;
}

/** All names on one picture: a row each, light letters without a plate. */
function nameSheet(names) {
  const H = 64, W = 512, rows = 2 ** Math.ceil(Math.log2(Math.max(1, names.length)));
  const tex = canvasTexture(W, H * rows, (g) => {
    g.clearRect(0, 0, W, H * rows);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#20262b'; g.font = `800 46px ${FONT}`;
    names.forEach((n, i) => g.fillText(n.toUpperCase(), W / 2, (i + 0.54) * H, W * 0.96));
  });
  return {tex, rows};
}

/**
 * The ships of `list` ({name, kind}) as groups; the first one is the player's
 * and is drawn by ship.mjs, so its place stays empty.
 * → [{group, legs, fire, lights, mat, half} | null]
 */
export function makeShips(list, root) {
  const forms = new Map(), sheet = nameSheet(list.map((h) => h.name));
  const lightMat = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  const fireMat = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5)});
  const nameMat = new THREE.MeshStandardMaterial({map: sheet.tex, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  return list.map((h, i) => {
    if (!i || !KINDS[h.kind]) return null;
    const band = i % BANDS.length, key = `${h.kind}:${band}`;
    if (!forms.has(key)) forms.set(key, KINDS[h.kind](BANDS[band]));
    const f = forms.get(key), group = new THREE.Group();
    group.name = `port:${h.kind}`;
    group.userData.keep = true;
    const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.12});
    const body = new THREE.Mesh(f.body, mat), low = new THREE.Mesh(f.legs, mat), lights = new THREE.Mesh(f.lights, lightMat), fire = new THREE.Mesh(f.fire, fireMat);
    body.castShadow = body.receiveShadow = true;
    // The name on both sides.
    const g = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], w = f.name_w / 2, t = f.name_w / 16;
    f.name.forEach(([x, y, z]) => {
      const s = Math.sign(x);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        pos.push(x + s * 0.03, y + b * t, z - s * a * w); nor.push(s, 0, 0);
        uv.push((a + 1) / 2, 1 - (i + (1 - b) / 2) / sheet.rows);
      }
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const name = new THREE.Mesh(g, nameMat);
    group.add(body, low, lights, fire, name);
    root.add(group);
    return {group, legs: low, fire, lights, name, mat, kind: h.kind};
  });
}
