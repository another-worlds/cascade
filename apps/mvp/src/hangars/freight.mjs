// The freight lift of the deep hangar (ADR 0105): the plate that goes down for
// the pilot's own vehicle and brings it up, the pit it goes into, the two
// leaves that shut over it, the rails that rise round the hole. The core moves
// all of it (crates/cascade-core/src/mvp/hangars/freight.rs); here it is drawn,
// sounds, and stops the body.
//
//   const freight = createFreight({root, anchors})
//   freight.set([deep, rails, leaves], t)   freight.colliders(wall, p)
//   HOLE                                    the opening in the baked floor (buildKit)
import * as THREE from 'three';
import PLAN from '../../../../crates/cascade-core/data/mvp-hangars.json';
import {painter} from '../cockpit/geo.mjs';
import {canvasTexture} from '../places.mjs';

const F = PLAN.private.freight, [X, FD, Z] = F.at, [W, D] = F.half, DEEP = F.down;
const DARK = 0x23282d, SIDE = 0x31373c, STEEL = 0x767e84, PLATE = 0x59626a, ORANGE = 0xe8752a, YELLOW = 0xd9a322;
const RAIL = 1.1, POSTS = 5;
/** In the metres of the hall (y from its floor). */
export const HOLE = [[X - W, -0.4, Z - D], [X + W, 0.012, Z + D]];

/** The walls of the pit as light falls into it: bright under the edge, dark below. */
function pit() {
  const g = new THREE.BufferGeometry(), pos = [], col = [], idx = [];
  const add = (a, b, k0, k1, tint) => {
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const u = i / n, y = -u * (DEEP + 0.6), k = k0 + (k1 - k0) * Math.pow(u, 0.6);
      for (const p of [a, b]) { pos.push(p[0], y, p[1]); col.push(tint[0] * k, tint[1] * k, tint[2] * k); }
      if (i) { const o = pos.length / 3 - 4; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
  };
  const c = [[-W, -D], [W, -D], [W, D], [-W, D]], tint = [0.52, 0.49, 0.45];
  c.forEach((a, i) => add(a, c[(i + 1) % 4], 0.62 - 0.12 * (i % 2), 0.03, tint));
  const o = pos.length / 3;
  for (const p of c) { pos.push(p[0], -DEEP - 0.6, p[1]); col.push(0.015, 0.016, 0.018); }
  idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}));
  m.name = 'freight:pit';
  return m;
}

/** The deck of the plate: slats, a hazard border, the square where a crate stands, wheel tracks. */
function deckTexture() {
  return canvasTexture(2048, 1117, (c, w, h) => {
    const m = w / (W * 2);
    c.fillStyle = '#5d656c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 44; i++) { c.fillStyle = i % 2 ? '#575f66' : '#626a71'; c.fillRect(i * w / 44, 0, w / 44 - 2, h); }
    c.strokeStyle = '#3c4349'; c.lineWidth = 3;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.lineTo(i * w / 6, h); c.stroke(); }
    // The border.
    const b = 0.34 * m;
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(b, b, w - 2 * b, h - 2 * b); c.clip('evenodd');
    c.fillStyle = '#c99a20'; c.fillRect(0, 0, w, h); c.fillStyle = '#22262a';
    for (let x = -h; x < w + h; x += 0.5 * m) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 0.25 * m, 0); c.lineTo(x + 0.25 * m - h, h); c.lineTo(x - h, h); c.fill(); }
    c.restore();
    // Where the wheels go, and which way the vehicle looks.
    c.fillStyle = 'rgba(230,236,240,0.5)';
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) c.fillRect(1.2 * m + i * m, h / 2 + s * 1.05 * m - 0.05 * m, 0.55 * m, 0.1 * m);
    c.fillStyle = '#e8752a'; c.beginPath(); c.moveTo(0.62 * m, h / 2); c.lineTo(1.0 * m, h / 2 - 0.3 * m); c.lineTo(1.0 * m, h / 2 + 0.3 * m); c.fill();
    c.strokeStyle = '#e0b32c'; c.lineWidth = 0.07 * m; c.strokeRect(w / 2 - 1.6 * m, h / 2 - 1.6 * m, 3.2 * m, 3.2 * m);
    c.fillStyle = 'rgba(232,238,242,0.85)'; c.font = `700 ${0.42 * m}px sans-serif`; c.textAlign = 'right';
    c.fillText('12 т', w - 0.6 * m, h - 0.62 * m);
  });
}

export function createFreight({root}) {
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0.25}), glow = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  const group = new THREE.Group();
  group.name = 'deep:freight'; group.userData.keep = true; group.position.set(X, FD, Z); root.add(group);
  const mesh = (p, m, to, name) => { const o = new THREE.Mesh(p.build(), m); o.receiveShadow = true; o.name = name; to.add(o); return o; };

  const hole = pit();
  group.add(hole);
  // The plate: a deck on a frame, a scissor of two columns under it.
  const plate = new THREE.Group(), p = painter();
  p.slab(SIDE, [W * 2 - 0.03, 0.24, D * 2 - 0.03], [0, -0.125, 0], [0, 0, 0], 0.01);
  for (const x of [-3.4, 3.4]) p.cyl(STEEL, 0.32, 0.32, DEEP + 1, [x, -DEEP / 2 - 0.7, 0], [0, 0, 0], 20).cyl(DARK, 0.42, 0.42, 0.3, [x, -0.38, 0], [0, 0, 0], 20);
  mesh(p, mat, plate, 'freight:frame');
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.03, D * 2 - 0.03), new THREE.MeshStandardMaterial({map: deckTexture(), roughness: 0.72, metalness: 0.15}));
  deck.rotation.x = -Math.PI / 2; deck.position.y = 0.006; deck.receiveShadow = true; deck.name = 'freight:deck'; plate.add(deck);
  group.add(plate);
  // The leaves: from both long sides under the floor to the middle.
  const leaves = [-1, 1].map((s) => {
    const q = painter().slab(PLATE, [W * 2 - 0.04, 0.12, D], [0, 0, 0], [0, 0, 0], 0.01);
    for (let x = -W + 0.6; x < W; x += 1.1) q.box(DARK, [0.1, 0.03, D - 0.3], [x, 0.07, 0]);
    for (let i = 0; i < 22; i++) q.box(i % 2 ? YELLOW : DARK, [W * 2 / 22, 0.02, 0.2], [(i + 0.5) * W * 2 / 22 - W, 0.072, -s * (D / 2 - 0.12)]);
    const m = mesh(q, mat, group, 'freight:leaf');
    return {m, put(k) { m.position.set(0, -0.34, s * (D * 1.5 - k * D)); m.visible = k > 0.002; }};
  });
  // The rails: they stand up out of the floor round the hole.
  const r = painter(), lit = painter(), rail = (a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, along = Math.abs(dx) > Math.abs(dz);
    const bar = (c, y, t) => r.box(c, along ? [l, t, 0.06] : [0.06, t, l], [mx, y, mz]);
    bar(ORANGE, RAIL - 0.04, 0.08); bar(STEEL, RAIL * 0.62, 0.05); bar(STEEL, RAIL * 0.3, 0.05); bar(DARK, 0.06, 0.12);
    const n = along ? POSTS + 1 : POSTS - 1;
    for (let i = 0; i <= n; i++) { const u = i / n; r.box(DARK, [0.08, RAIL, 0.08], [a[0] + dx * u, RAIL / 2, a[1] + dz * u]); }
  };
  const e = 0.07, c = [[-W - e, -D - e], [W + e, -D - e], [W + e, D + e], [-W - e, D + e]];
  c.forEach((a, i) => rail(a, c[(i + 1) % 4]));
  for (const q of c) lit.box(0xff8a2a, [0.13, 0.09, 0.13], [q[0], RAIL + 0.05, q[1]]);
  const rails = new THREE.Group(); group.add(rails);
  mesh(r, mat, rails, 'freight:rails');
  const lamps = mesh(lit, glow.clone(), rails, 'freight:lamps');

  const st = {y: 0, rail: 0, lid: 0, on: false};
  function set([y = 0, up = 0, lid = 0], t) {
    Object.assign(st, {y, rail: up, lid});
    st.on = up > 0 || y > 0;
    plate.position.y = -y;
    hole.visible = y > 0.001;
    for (const l of leaves) l.put(lid);
    rails.visible = up > 0.005; rails.position.y = (up - 1) * (RAIL + 0.12);
    lamps.material.color.setScalar(t % 1.1 < 0.55 ? 1 : 0.22);
  }
  set([], 0);
  return {
    st, set, at: [X, FD, Z],
    /** Rails round the hole, for the body. */
    colliders(wall, p) {
      if (st.rail < 0.05 && st.y === 0 || Math.abs(p[1] - FD) > 8 || Math.abs(p[0] - X) > W + 6 || Math.abs(p[2] - Z) > D + 6) return;
      const t = 0.1, y = FD + Math.max(st.rail, st.y > 0 ? 1 : 0) * 1.3;
      wall([X - W - t * 2, FD, Z - D - t * 2], [X + W + t * 2, y, Z - D], 'freight_rail'); wall([X - W - t * 2, FD, Z + D], [X + W + t * 2, y, Z + D + t * 2], 'freight_rail');
      wall([X - W - t * 2, FD, Z - D], [X - W, y, Z + D], 'freight_rail'); wall([X + W, FD, Z - D], [X + W + t * 2, y, Z + D], 'freight_rail');
    },
  };
}
