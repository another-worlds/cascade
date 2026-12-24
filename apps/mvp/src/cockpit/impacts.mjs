// What shots do to the world, drawn and heard (the core decides it,
// mvp/impact.rs and mvp/guard.rs): sparks, splinters, dust and marks by the
// material that was hit, lamps that burst, crates that break, the guards'
// drone and its hatch, people who duck, the side a hit came from.
//
// The player's own shot is drawn from the core's answer at once (`shot`);
// everything else comes with the core's facts.
import * as THREE from 'three';
import './noises.mjs';
import {add, sub, dist, norm, dot, cross, mad, len, qrot, qunrot, clamp} from '../game/math.mjs';
import {MOON_C} from '../game/frames.mjs';
import {SUN_DIR} from '../planet.mjs';
import {glowSprite} from '../outpost.mjs';
import {crowds} from '../people.mjs';
import {createParticles} from './particles.mjs';
import {createMarks} from './marks.mjs';
import {dustLight} from './plume.mjs';
import {createDrones} from './drone.mjs';

const SUN = norm(SUN_DIR);
/** Marks nearer than this to the anchor are drawn, metres. */
const NEAR = 2_600;
const rnd = (a = -1, b = 1) => a + Math.random() * (b - a);

/** How a material answers: splinters' colour, dust's colour, the sound. */
const STUFF = {
  metal: {sparks: 13, chips: 0, dust: 1, color: [0.2, 0.2, 0.21], sound: 'hitMetal'},
  concrete: {sparks: 3, chips: 8, dust: 4, color: [0.42, 0.4, 0.37], sound: 'hitStone'},
  rock: {sparks: 4, chips: 9, dust: 3, color: [0.3, 0.28, 0.26], sound: 'hitStone'},
  regolith: {sparks: 0, chips: 14, dust: 12, color: [0.62, 0.6, 0.57], sound: 'hitDust', soft: true},
  sand: {sparks: 0, chips: 12, dust: 11, color: [0.46, 0.36, 0.25], sound: 'hitDust', soft: true},
  glass: {sparks: 2, chips: 0, shards: 16, dust: 0, color: [0.8, 0.9, 0.95], sound: 'hitGlass'},
  screen: {sparks: 12, chips: 0, shards: 6, dust: 2, color: [0.07, 0.07, 0.08], sound: 'screenOut', arcs: true},
  crate: {sparks: 5, chips: 9, dust: 2, color: [0.4, 0.27, 0.13], sound: 'hitStone'},
  body: {sparks: 4, chips: 0, dust: 1, color: [0.16, 0.16, 0.17], sound: 'hitBody'},
};

export function createImpacts({core, game, view, work}) {
  const W = work.W, g = game.g;
  const root = new THREE.Group();
  root.name = 'impacts';
  view.scene.add(root);
  const P = createParticles(root, {name: 'impacts'});
  // The ship's guns throw up the ground itself: big slow puffs, seen from the seat at 150 m.
  const Big = createParticles(root, {name: 'blasts', streaks: 4, puffs: 1300, order: 2.9});
  // Soil that a ship's gun throws out, in the light of its fountain; none where the sun does not reach.
  const soil = (m, n) => (dot(SUN, n) > 0.04 ? (STUFF[m.mat] ?? STUFF.regolith).color.map((c) => c * dustLight(n, view)) : null);
  const M = createMarks(root, 256, 'marks', soil);
  /** Every ship of the pilot keeps the marks on its own skin (ADR 0099): the ship of the view shows those of the one that lives. */
  const hulls = new Map();
  function onShip() {
    const k = game.g.shipNo ?? 0;
    if (!hulls.has(k)) { const group = new THREE.Group(); group.name = `ship-marks:${k}`; view.ship.group.add(group); hulls.set(k, {group, marks: createMarks(group, 64, 'ship-marks')}); }
    for (const [i, h] of hulls) h.group.visible = i === k;
    return hulls.get(k).marks;
  }
  onShip();
  let anchor = game.eyeWorld().slice();
  const marks = []; // {n, pos, normal, mat, power, radius}
  const later = []; // {t, run}
  const seen = new Set();
  const S = {n: 0, shown: 0, lamps: 0, crates: 0, log: []};
  /** The frame of the world's particles, for the modules that share them. */
  const particles = {P, at: (p) => sub(p, anchor)};
  const drones = createDrones({game, view, work, particles});

  // A flash that lights what is round a hit: one lamp of the pool's sources.
  const lamp = new THREE.PointLight(0xffc070, 0, 14, 2);
  lamp.name = 'impact-lamp'; lamp.userData.air = {unseen: true};
  root.add(lamp);
  let lampK = 0, lampPower = 0;
  const flashes = Array.from({length: 6}, () => { const s = glowSprite(new THREE.Color(1, 1, 1), 1, 0); s.visible = false; root.add(s); return {s, t0: -1, life: 0.1, size: 1}; });
  let flashNext = 0;

  // ---- the world round a point
  function around(p) {
    // The pull and the way up: the place's own, else the body's.
    let best = null;
    for (const f of Object.values(g.frames)) {
      if (!f.origin && !f.data?.frame) continue;
      const o = f.origin ?? f.data.frame.origin, d = dist(o, p);
      if (d < 4_000 && (!best || d < best.d)) best = {d, f};
    }
    if (best) { const u = best.f.dirToSys([0, 1, 0]); return {up: u, g: best.f.data?.gravity || 1.62}; }
    const m = sub(p, MOON_C), lm = len(m);
    if (lm < 420_000) return {up: norm(m), g: 1.62};
    if (len(p) < 1_100_000) return {up: norm(p), g: 9.2};
    return {up: [0, 1, 0], g: 0};
  }
  /** The light on dust: the sun for open ground, half of it for rooms. */
  function lightAt(mat, up) {
    const s = Math.min(1.2, view.sun.intensity / 3.2);
    if (mat === 'regolith' || mat === 'sand' || mat === 'rock') return 0.1 + 1.0 * s * Math.max(0, dot(SUN, up));
    return 0.45;
  }
  const tangents = (n) => { const a = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], x = norm(cross(a, n)); return [x, cross(n, x)]; };

  // ---- a ship's bolt in soft ground
  let blownAt = -9;
  /** The ground thrown up: a curtain that opens like a cup, a jet in its
   *  middle, clods, and a skirt that runs out over the ground. Most of it is
   *  slow, so the fountain stands on the ground. Without air it all flies by
   *  its own arc and is seen falling back; in air it hangs and drifts. */
  function blast(p, n, x, y, up, pull, col, t) {
    const air = pull > 5, v = air ? 1.5 : 1;
    // Fewer puffs in a burst, and close by, where each one fills the glass.
    const few = (t - blownAt < 0.4 ? 0.45 : 1) * clamp(dist(add(p, anchor), game.eyeWorld()) / 45, 0.35, 1);
    blownAt = t;
    const acc = up.map((q) => -q * pull * (air ? 0.7 : 1));
    const way = (rise, speed) => { const a = rnd(0, 6.283), c = Math.cos(rise) * speed, s = Math.sin(rise) * speed; return add(n.map((q) => q * s), add(x.map((q) => q * Math.cos(a) * c), y.map((q) => q * Math.sin(a) * c))); };
    // In flight until it is down again.
    const fall = (d) => clamp(2 * dot(d, up) / pull, 0.7, 11) * 1.15;
    const throwUp = (count, rise, speed, o) => {
      for (let j = 0; j < count * few; j++) {
        const d = way(rnd(...rise), (speed[0] + (speed[1] - speed[0]) * rnd(0, 1) ** (o.slow ?? 1)) * v), k = rnd(0.8, 1.12);
        Big.puff(t + rnd(0, o.gush ?? 0.05), p, d, {life: o.life ? rnd(...o.life) : fall(d) * (air ? 1.3 : 1), size: rnd(...o.size), grow: o.grow, color: col.map((c) => c * o.tone * k), a: o.a, acc: o.flat ? acc.map((q) => q * 0.35) : acc, drag: air ? 1.1 : 0});
      }
    };
    // The puffs grow until they touch: a veil, not balls. An alpha over one
    // keeps the jet thick until it is down again.
    throwUp(52, [0.85, 1.25], [1.8, 8], {size: [0.5, 0.95], grow: 5, tone: 0.92, a: 0.95, slow: 1.6, gush: 0.12});
    throwUp(26, [1.38, 1.56], [2, 8.6], {size: [0.45, 0.8], grow: 3.6, tone: 1.02, a: 1.5, slow: 1.1, gush: 0.35});
    throwUp(20, [0.7, 1.4], [4, 10], {size: [0.07, 0.2], grow: 0, tone: 0.45, a: 3});
    throwUp(14, [0.06, 0.16], [4, 11], {size: [0.6, 1.1], grow: 3, tone: 0.95, a: 0.7, life: [1.3, 2.4], flat: true});
  }

  // ---- one impact
  /** Draw impact i = {n, at, normal, mat, on, power, mark} at page time t. */
  function burst(i, t) {
    const k = STUFF[i.mat] ?? STUFF.metal, gun = i.power >= 3, m = gun ? 1 : 0;
    const {up, g: pull} = around(i.at);
    const n = i.normal, [x, y] = tangents(n), p = add(sub(i.at, anchor), n.map((v) => v * 0.01));
    const acc = up.map((v) => -v * pull);
    const out = (side, along) => { const a = rnd(0, 6.283), s = rnd(0, 1) * side; return add(n.map((v) => v * along), add(x.map((v) => v * Math.cos(a) * s), y.map((v) => v * Math.sin(a) * s))); };
    const L = lightAt(i.mat, up), col = k.color.map((c) => c * L * 1.5);
    const sp = gun ? 3.2 : 1;
    if (gun && k.soft) {
      blast(p, n, x, y, up, pull || 1.62, k.color.map((c) => c * 1.2 * dustLight(up, view)), t);
      flash(i.at, 9, [1, 0.8, 0.5], 0.24, t);
      if (i.mark !== false) keep(i, t);
      W.sfx?.(k.sound, {gain: 1, at: i.at, big: true});
      S.shown++;
      return;
    }
    // Sparks: hot metal thrown off the wall.
    for (let j = 0; j < k.sparks * (gun ? 3 : 1); j++) P.streak(t + rnd(0, 0.02), p, out(3.4 * sp, rnd(1.2, 6.5) * sp), {life: rnd(0.18, 0.7) * (gun ? 1.7 : 1), size: gun ? 0.03 : 0.0042, long: 0.016, color: [1, 0.68, 0.28], a: rnd(1.4, 3), acc, drag: pull > 5 ? 1.4 : 0.2});
    for (let j = 0; j < (k.shards ?? 0) * (gun ? 2 : 1); j++) P.streak(t, p, out(1.8 * sp, rnd(0.3, 2.6) * sp), {life: rnd(0.5, 1.3), size: gun ? 0.03 : 0.006, long: 0.006, color: [0.75, 0.9, 1], a: 0.8, acc});
    // Splinters: small hard crumbs under the pull.
    for (let j = 0; j < k.chips * (gun ? 3 : 1); j++) P.puff(t, p, out((k.soft ? 1.1 : 2.2) * sp, rnd(0.8, 3.4) * sp), {life: rnd(0.5, 1.3) * (pull < 3 ? 1.8 : 1) * (gun ? 1.6 : 1), size: rnd(0.006, 0.018) * (gun ? 5 : 1), grow: 0, color: col.map((c) => c * rnd(0.45, 0.8)), a: 1.4, acc});
    // Dust: a cone off the wall; on the moon it hangs and falls slowly.
    for (let j = 0; j < k.dust * (gun ? 3 : 1); j++) {
      const v = out((k.soft ? 0.5 : 0.7) * (gun ? 4 : 1), rnd(0.35, k.soft ? 2.4 : 1.3) * (gun ? 4.6 : 1));
      P.puff(t + j * 0.012, p, v, {life: rnd(0.8, k.soft ? 2.6 : 1.6) * (gun ? 2 : 1), size: (k.soft ? 0.075 : 0.045) * (gun ? 9 : 1), grow: rnd(4, 8), color: col, a: k.soft ? 0.8 : 0.4, acc: acc.map((q) => q * (k.soft ? 0.55 : 0.12)), drag: pull > 5 ? 2.4 : 0.9});
    }
    if (k.arcs) for (let q = 0; q < 4; q++) for (let j = 0; j < 6; j++) P.streak(t + 0.25 + q * rnd(0.2, 0.5), p, out(2.2, rnd(0.6, 2.6)), {life: rnd(0.15, 0.45), size: 0.0045, color: [0.55, 0.8, 1], a: 2.6, acc});
    // The flash.
    if (k.sparks || gun) flash(i.at, gun ? 5.5 : 0.34, i.mat === 'screen' ? [0.6, 0.85, 1] : [1, 0.8, 0.5], gun ? 0.16 : 0.07, t);
    if (i.mark !== false) keep(i, t);
    W.sfx?.(k.sound, {gain: gun ? 1 : 0.6, at: i.at, big: gun, ric: k.sound === 'hitMetal' && Math.random() < 0.45});
    S.shown++;
  }
  function flash(at, size, c, life, t) {
    const f = flashes[flashNext]; flashNext = (flashNext + 1) % flashes.length;
    f.t0 = t; f.life = life; f.size = size; f.at = at;
    f.s.material.color.setRGB(c[0], c[1], c[2]);
    lamp.color.setRGB(c[0], c[1], c[2]); lampK = 1; lampPower = size > 2 ? 900 : 16; lamp.distance = size > 2 ? 70 : 9;
    lamp.userData.at = at;
  }
  /** Keep the mark: on the ship in its own frame, else in the world. */
  function keep(i, t) {
    if (i.frame === 'ship') { onShip().add(i, i.pos, i.normalLocal, t); return; }
    // The paint of a floor lies 3 cm over it; a wall's letters 3 cm before it.
    const flat = dot(around(i.at).up, i.normal) > 0.9;
    const m = {n: i.n, pos: i.at, normal: i.normal, mat: i.mat, power: i.power, radius: i.radius ?? 0, lift: flat ? 0.034 : 0.006};
    marks.push(m);
    if (marks.length > 256) marks.shift();
    if (dist(m.pos, anchor) < NEAR) M.add(m, sub(m.pos, anchor), m.normal, t, m.radius, m.lift);
  }
  /** The hull's own surface under a coarse hit: a ray on the ship's meshes. */
  const ray = new THREE.Raycaster();
  let hull = null, hullAt = -9;
  /** The ship's own solid meshes (no sprites, glass or screens). */
  function hullMeshes(ship) {
    if (hull && g.t - hullAt < 20 && g.t >= hullAt) return hull;
    hull = []; hullAt = g.t;
    ship.traverse((q) => { if (q.isMesh && !q.isInstancedMesh && q.material && !q.material.transparent && !/^(ship-marks|mfd|hint-panel|cockpit)/.test(q.name)) hull.push(q); });
    return hull;
  }
  function onHull(i, from) {
    const Q = game.ship, o = qunrot(Q.q, sub(from, Q.pos)), e = qunrot(Q.q, sub(i.at, Q.pos)), d = norm(sub(e, o));
    const ship = view.ship.group;
    ship.updateMatrixWorld();
    ray.set(new THREE.Vector3(...o).applyMatrix4(ship.matrixWorld), new THREE.Vector3(...d).transformDirection(ship.matrixWorld));
    ray.far = dist(o, e) + 9;
    const h = ray.intersectObjects(hullMeshes(ship), false).find((q) => q.face && q.object.visible);
    if (!h) return false;
    const inv = ship.matrixWorld.clone().invert();
    const p = h.point.clone().applyMatrix4(inv), nn = h.face.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(inv);
    i.pos = [p.x, p.y, p.z]; i.normalLocal = [nn.x, nn.y, nn.z];
    if (dot(i.normalLocal, d) > 0) i.normalLocal = i.normalLocal.map((v) => -v);
    i.frame = 'ship';
    i.at = add(Q.pos, qrot(Q.q, i.pos)); i.normal = qrot(Q.q, i.normalLocal);
    return true;
  }

  // ---- lamps
  const v3 = new THREE.Vector3();
  const broken = new Map(); // id → {s, panel}
  let lastEye = game.eyeWorld().slice();
  /** The light source with the smallest `far(its place)`, a number or null. */
  function lampBy(far) {
    let best = null;
    for (const kind of ['point', 'cone', 'spot']) view.lamps.sources[kind].forEach((s, i) => {
      if (s.name === 'impact-lamp' || !(s.intensity > 0) || !s.visible) return;
      for (let q = s; q; q = q.parent) if (q === view.ship.group || q.name === 'guards') return;
      s.getWorldPosition(v3);
      const d = far([v3.x + lastEye[0], v3.y + lastEye[1], v3.z + lastEye[2]]);
      if (d != null && (!best || d < best.d)) best = {s, d, id: `${kind}:${i}`};
    });
    return best;
  }
  const lampAt = (at) => lampBy((p) => { const d = dist(p, at); return d < 3.4 ? d : null; });
  /** The lamp whose light the bolt crossed close to the wall it hit: a room
   *  baked as one mesh has no glowing part of its own (ADR 0058). */
  function lampCrossed(from, to) {
    const d = norm(sub(to, from)), len = dist(from, to);
    return lampBy((p) => {
      const along = dot(sub(p, from), d);
      if (along < 0.5 || along > len + 0.5 || len - along > 1.8) return null;
      const off = dist(p, mad(from, d, along));
      return off < 0.35 ? off : null;
    });
  }
  // The places' glowing meshes: a bolt that goes through one bursts it.
  const glows = new Map();
  const bright = (c, k = 1) => Math.max(c.r, c.g, c.b) * k;
  const isGlow = (m) => m && !m.transparent && ((m.isMeshBasicMaterial && !m.map && bright(m.color) > 0.85) || (m.emissive && !m.emissiveMap && bright(m.emissive, m.emissiveIntensity) > 0.8));
  function glowing(from, to) {
    let near = null;
    for (const f of Object.values(g.frames)) if (view.built[f.id] && f.origin && dist(f.origin, to) < 900) near = f.id;
    if (!near) return null;
    let list = glows.get(near);
    if (!list) { list = []; view.built[near].group.traverse((q) => { if (q.isMesh && isGlow(q.material)) list.push(q); }); glows.set(near, list); }
    const o = sub(from, lastEye), d = norm(sub(to, from));
    ray.set(new THREE.Vector3(...o), new THREE.Vector3(...d));
    ray.near = 0.3; ray.far = dist(from, to) + 0.35;
    const h = ray.intersectObjects(list, false).find((q) => q.face);
    ray.near = 0;
    if (!h) return null;
    const n = h.face.normal.clone();
    if (h.object.isInstancedMesh) { const m = new THREE.Matrix4(); h.object.getMatrixAt(h.instanceId, m); n.transformDirection(m); }
    n.transformDirection(h.object.matrixWorld);
    if (n.x * d[0] + n.y * d[1] + n.z * d[2] > 0) n.negate();
    return {at: add([h.point.x, h.point.y, h.point.z], lastEye), n: [n.x, n.y, n.z]};
  }
  function tryLamp(i, t) {
    if (i.on !== 'wall' && i.on !== 'ground') return;
    const from = i.from ?? game.eyeWorld(), glass = glowing(from, i.at);
    const l = glass ? lampAt(glass.at) ?? {id: `glow:${glass.at.map((v) => v.toFixed(1)).join(',')}`, s: null} : lampCrossed(from, i.at);
    if (!l) return;
    const spot = glass ?? {at: i.at, n: i.normal};
    const r = JSON.parse(core.act(JSON.stringify({kind: 'lamp_hit', lamp: l.id, at: i.at, actor_pos: game.eyeWorld()})));
    if (!r.ok) return;
    S.lamps++;
    // It flickers twice and dies in a shower of glass.
    const s = l.s, was = [0.05, 0.11, 0.16, 0.24];
    if (s) { was.forEach((d, k) => later.push({t: t + d, run: () => { s.visible = k % 2 === 1; if (k === 3) s.visible = false; }})); broken.set(l.id, {s}); }
    const {up, g: pull} = around(spot.at), p = sub(spot.at, anchor), acc = up.map((v) => -v * pull);
    for (let j = 0; j < 26; j++) P.streak(t + rnd(0, 0.2), p, [rnd() * 1.6, rnd() * 1.6, rnd() * 1.6], {life: rnd(0.6, 1.5), size: 0.006, long: 0.01, color: j % 3 ? [1, 0.75, 0.35] : [0.8, 0.92, 1], a: 2, acc});
    P.puff(t, p, up.map((v) => v * 0.2), {life: 1.6, size: 0.12, grow: 3, color: [0.2, 0.2, 0.2], a: 0.3});
    keep({n: i.n + 5000, at: mad(spot.at, spot.n, 0.004), normal: spot.n, mat: 'lamp', power: 1}, null);
    W.sfx?.('lampPop', {gain: 0.8, at: spot.at});
  }
  function lampsBack() {
    const out = new Set((W.st.impact?.lamps ?? []).map((l) => l.id));
    for (const [id, b] of broken) if (!out.has(id) && g.t - (b.t ??= g.t) > 1) { b.s.visible = true; broken.delete(id); }
  }

  // ---- crates: eight boards and what was inside
  const CHIPS = 40;
  const chipMat = new THREE.MeshStandardMaterial({roughness: 0.6, metalness: 0.05});
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), chipMat, CHIPS);
  chips.name = 'crate-pieces'; chips.frustumCulled = false; chips.count = 0;
  chips.setColorAt(0, new THREE.Color(1, 1, 1));
  root.add(chips);
  const pieces = [];
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), c4 = new THREE.Color();
  function breakCrate(at) {
    S.crates++;
    const {up, g: pull} = around(at), [x, y] = tangents(up), t = g.t;
    const low = -0.6; // the floor under it, along up
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.283, v = add(add(x.map((q) => q * Math.cos(a) * rnd(0.8, 2.6)), y.map((q) => q * Math.sin(a) * rnd(0.8, 2.6))), up.map((q) => q * rnd(0.6, 2.8)));
      pieces.push({at: add(at, v.map((q) => q * 0.12)), v, up, pull, low, base: at, t0: t, size: i < 7 ? [rnd(0.3, 0.9), 0.035, rnd(0.25, 0.7)] : [rnd(0.12, 0.3), rnd(0.1, 0.24), rnd(0.12, 0.3)], r: [rnd(0, 6), rnd(0, 6), rnd(0, 6)], w: [rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)], c: i < 7 ? [0.62, 0.36, 0.13] : [0.55, 0.57, 0.58], still: false});
      if (pieces.length > CHIPS) pieces.shift();
    }
    const p = sub(at, anchor);
    for (let i = 0; i < 9; i++) P.puff(t, p, [rnd() * 1.2, rnd() * 1.2, rnd() * 1.2], {life: rnd(1, 2.4), size: 0.25, grow: 3, color: [0.2, 0.18, 0.15], a: 0.4, drag: 1.5, acc: up.map((q) => -q * 0.3)});
    W.sfx?.('crateBreak', {gain: 0.9, at});
  }
  function movePieces(dt) {
    let n = 0;
    for (let i = pieces.length - 1; i >= 0; i--) if (g.t - pieces[i].t0 > 45) pieces.splice(i, 1);
    for (const p of pieces) {
      if (!p.still) {
        p.v = mad(p.v, p.up, -p.pull * dt);
        p.at = mad(p.at, p.v, dt);
        const h = dot(sub(p.at, p.base), p.up);
        if (h < p.low + p.size[1] / 2 && dot(p.v, p.up) < 0) {
          const vn = dot(p.v, p.up);
          p.v = mad(p.v, p.up, -vn).map((q) => q * 0.45);
          p.at = mad(p.at, p.up, p.low + p.size[1] / 2 - h);
          if (-vn > 0.6) { p.v = mad(p.v, p.up, -vn * 0.25); p.w = p.w.map((q) => q * 0.4); } else { p.still = true; p.flat = true; }
        }
        for (let k = 0; k < 3; k++) p.r[k] += p.w[k] * dt;
      }
      const o = sub(p.at, anchor);
      // At rest a board lies flat on the floor.
      if (p.flat) { q4.setFromUnitVectors(v3.set(0, 1, 0), new THREE.Vector3(...p.up)); q4.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.r[1])); } else q4.setFromEuler(e4.set(p.r[0], p.r[1], p.r[2]));
      const s = Math.min(1, (45 - (g.t - p.t0)) / 3);
      chips.setMatrixAt(n, m4.compose(new THREE.Vector3(...o), q4, v3.set(p.size[0] * s, p.size[1] * s, p.size[2] * s)));
      chips.setColorAt(n, c4.setRGB(...p.c));
      n++;
    }
    chips.count = n; chips.visible = n > 0;
    if (n) { chips.instanceMatrix.needsUpdate = true; chips.instanceColor.needsUpdate = true; }
  }

  // ---- the side a hit came from: a soft light at the helmet's rim
  const rim = document.createElement('div');
  Object.assign(rim.style, {position: 'fixed', inset: '0', pointerEvents: 'none', opacity: '0'});
  document.body.appendChild(rim);
  let rimK = 0;
  function rimLight(from) {
    const cam = game.camera();
    const d = new THREE.Vector3(...norm(sub(from, game.eyeWorld()))).applyQuaternion(cam.q.clone().invert());
    const a = Math.atan2(d.x, -d.z), x = 50 + 52 * Math.sin(a), y = 50 - 52 * Math.cos(a);
    rim.style.background = `radial-gradient(ellipse 34% 40% at ${x.toFixed(1)}% ${y.toFixed(1)}%, rgba(255,92,60,0.42), rgba(255,60,40,0.14) 45%, rgba(255,60,40,0) 100%)`;
    rimK = 1;
  }

  // ---- facts and the frame
  /** The player's own shot, from the core's answer: it lands after `delay` seconds. */
  function shot(r, delay = 0) {
    if (!r?.impact || seen.has(r.impact)) return;
    seen.add(r.impact);
    const i = {n: r.impact, at: r.to, normal: r.normal, mat: r.mat, on: r.on, power: 1, mark: !['crate', 'car', 'person', 'drone', 'rock', 'shuttle'].includes(r.on)};
    const t = g.t + delay;
    later.push({t, run: () => land(i, t)});
  }
  function land(i, t) {
    if (i.on === 'ship') i.mark = onHull(i, i.from ?? game.eyeWorld());
    burst(i, t);
    if (i.on === 'terminal' || i.on === 'ship') return;
    tryLamp(i, t);
  }
  let lastSaid = 0, wasPanic = 0;
  function step(dt) {
    api.fresh = W.newFacts; // the cockpit reads them after the work's step has cleared the list
    for (const f of W.newFacts) {
      const d = f.data ?? {};
      if (f.kind === 'impact' && !seen.has(d.n)) {
        seen.add(d.n);
        if (seen.size > 800) seen.delete(seen.values().next().value);
        const i = {n: d.n, at: d.at, normal: d.normal, mat: d.mat, on: d.on, power: d.power, mark: d.mark};
        S.log.push({n: d.n, on: d.on, mat: d.mat, by: d.by});
        if (S.log.length > 60) S.log.shift();
        land(i, g.t);
      }
      if (f.kind === 'crate_broken') breakCrate(d.at);
      if (f.kind === 'screen_back') W.sfx?.('screenBack', {gain: 0.6});
      if (f.kind === 'drone_down') { flash(d.at, 1.6, [1, 0.7, 0.4], 0.2, g.t); W.sfx?.('screenOut', {gain: 0.9, at: d.at}); }
      if (f.kind === 'player_hit' && d.from) rimLight(d.from);
    }
    for (let i = later.length - 1; i >= 0; i--) if (g.t >= later[i].t) { const x = later[i]; later.splice(i, 1); x.run(); }
    // The guards' loudspeaker: the visor's two lines and its three tones.
    const said = W.st.guard?.said;
    if (said?.n && said.n !== lastSaid) {
      if (lastSaid || W.st.t - said.t < 2) { W.toast(said.a, said.b, 5); W.sfx?.('speaker', {gain: 0.7}); }
      lastSaid = said.n;
    }
    // People near a shot duck, the walkers run.
    const p = W.st.impact?.panic;
    if (p && p.since !== wasPanic) { wasPanic = p.since; W.sfx?.('crowdFear', {gain: 0.55, at: p.at}); }
    for (const c of crowds) {
      if (!p) { c.alarm = null; continue; }
      if (!c.alarm || c.alarm.until !== p.until) {
        c.root.updateWorldMatrix(true, false);
        const l = c.root.worldToLocal(v3.set(p.at[0] - lastEye[0], p.at[1] - lastEye[1], p.at[2] - lastEye[2]));
        if (Math.hypot(l.x, l.y, l.z) < 400) c.alarm = {x: l.x, z: l.z, until: p.until, left: p.until - W.st.t};
      }
      if (c.alarm) c.alarm.left -= dt;
    }
    lampsBack();
  }

  function draw(eye, dt) {
    lastEye[0] = eye[0]; lastEye[1] = eye[1]; lastEye[2] = eye[2];
    // The anchor follows the eyes in big steps.
    if (dist(eye, anchor) > 1_200) {
      const d = sub(eye, anchor);
      P.shift(d); Big.shift(d);
      anchor = eye.slice();
      M.clear();
      for (const m of marks) if (dist(m.pos, anchor) < NEAR) M.add(m, sub(m.pos, anchor), m.normal, null, m.radius, m.lift);
    }
    root.position.set(anchor[0] - eye[0], anchor[1] - eye[1], anchor[2] - eye[2]);
    P.draw(g.t); Big.draw(g.t); M.draw(g.t); onShip().draw(g.t);
    movePieces(dt);
    for (const f of flashes) {
      const a = (g.t - f.t0) / f.life;
      f.s.visible = f.t0 >= 0 && a >= 0 && a < 1;
      if (!f.s.visible) continue;
      f.s.position.set(f.at[0] - anchor[0], f.at[1] - anchor[1], f.at[2] - anchor[2]);
      f.s.material.opacity = 1 - a; f.s.scale.setScalar(f.size * (0.7 + 0.6 * a));
    }
    lampK = Math.max(0, lampK - dt * 9);
    lamp.intensity = lampPower * lampK;
    if (lamp.userData.at) { const a = lamp.userData.at, e = norm(sub(eye, a)); lamp.position.set(a[0] + e[0] * 0.3 - anchor[0], a[1] + e[1] * 0.3 - anchor[1], a[2] + e[2] * 0.3 - anchor[2]); }
    drones.draw(eye, dt);
    rimK = Math.max(0, rimK - dt * 1.1);
    rim.style.opacity = (rimK * rimK).toFixed(3);
  }

  // The marks that the core already has (a page opened in a running world).
  try {
    const r = JSON.parse(core.act(JSON.stringify({kind: 'marks_info', actor_pos: game.eyeWorld()})));
    for (const m of r.marks ?? []) { seen.add(m.n); if (m.frame === 'ship') onShip().add(m, m.pos, m.normal); else keep({...m, at: m.pos}, null); }
  } catch { /* an old core without marks */ }
  const api = {S, fresh: [], shot, step, draw, burst, flash, particles, drones, marks, broken};
  W.impacts = api;
  return api;
}
