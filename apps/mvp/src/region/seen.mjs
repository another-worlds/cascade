// What the eyes cannot see is not drawn (ADR 0081). A room of a place is a
// box, and one looks out of it only by its openings: doors, windows, ways
// down. Each frame, before the picture:
//
//   1. From the room of the eyes the sight goes from opening to opening. A
//      shut door stops it, an open one lets through only what fits into its
//      shape on the screen. What it reaches is `seen`; so is the outside, and
//      the part of the screen through which it shows.
//   2. Rooms that are not seen are not drawn: the walls and furniture (cut by
//      rooms once, splitByRoom), faces of the rock, screens, guards.
//   3. Of the outside only what fits into that part of the screen is drawn;
//      if there is none, nothing: no ground, no sky, no other places. Where
//      no way for the light is left open either, the sun and its shadows rest.
//
// A part that hangs a group into a place may say what is in it:
// `userData.room` (whose it is), or `userData.rooms`: 'still' (each child
// stands in one room for good), 'moving' (each child walks from room to room).
//
// Everything is hidden right before the picture and shown again right after
// it, so no other part of the page ever meets a thing hidden by this one; and
// the first frame (view.warm) draws all of it, as ADR 0057 wants. `on = false`
// draws as before: tools/same-picture.mjs compares the two, point by point.
import * as THREE from 'three';

/** Ways down and through the rock: rooms of their own, not holes in a wall. */
const RAW = new Set(['well', 'shaft', 'crawl']);
/** Rooms joined by a hole in the floor (a stair). */
const STAIRS = {prison: [['hall', 'stairwell_room']]};
/** Rooms one looks out of through more than the openings: glass vaults, a lock whose floor is a grid over the ground. */
const CLEAR = {farm: /^vault_/, camp: /lock/};
/** A door this open lets the eye through. */
const AJAR = 0.004;
export const OUTSIDE = -1, ALWAYS = -2;

const near = (v, a, b, e) => v > a - e && v < b + e;
const holds = (r, p, e) => near(p[0], r.min[0], r.max[0], e) && near(p[1], r.min[1], r.max[1], e) && near(p[2], r.min[2], r.max[2], e);
const gap = (r, p) => Math.hypot(...[0, 1, 2].map((i) => Math.max(r.min[i] - p[i], 0, p[i] - r.max[i])));

/** The rooms of a place and the openings between them; null for a place without rooms. */
export function planRooms(id, P) {
  const rooms = (P.rooms ?? []).map((r) => ({id: r.id, min: r.min, max: r.max}));
  if (!rooms.length) return null;
  const holes = [], ways = [];
  const buildings = (P.decor ?? []).filter((d) => d.kind === 'building');
  buildings.forEach((b) => b.opens.forEach((o, i) => { if (RAW.has(o.as)) rooms.push({id: `${b.id}:${o.as}_${i}`, min: o.min, max: o.max, raw: true}); else holes.push({...o, of: b}); }));
  const at = (p, e = 0.05) => rooms.findIndex((r) => holds(r, p, e));
  const join = (a, b, ax, min, max, as) => { const w = {a, b, ax, min, max, as, door: null, i: ways.length}; ways.push(w); return w; };
  for (const o of holes) {
    const ax = thin(o, o.of), m = o.min.map((v, i) => (v + o.max[i]) / 2), p = m.slice(), q = m.slice();
    p[ax] = o.min[ax] - 0.3; q[ax] = o.max[ax] + 0.3;
    join(at(p, 0.1), at(q, 0.1), ax, o.min, o.max, o.as);
  }
  // Rooms whose sides lie on each other are open to each other there.
  for (let i = 0; i < rooms.length; i++) for (let j = 0; j < rooms.length; j++) {
    if (i === j) continue;
    const A = rooms[i], B = rooms[j];
    for (const ax of [0, 1, 2]) {
      if (Math.abs(A.max[ax] - B.min[ax]) > 0.06) continue;
      const min = A.min.map((v, k) => Math.max(v, B.min[k])), max = A.max.map((v, k) => Math.min(v, B.max[k])), [u, v] = [0, 1, 2].filter((k) => k !== ax);
      if (max[u] - min[u] < 0.2 || max[v] - min[v] < 0.2) continue;
      min[ax] = A.max[ax] - 0.05; max[ax] = A.max[ax] + 0.05;
      join(i, j, ax, min, max, 'open');
    }
  }
  for (const [a, b] of STAIRS[id] ?? []) {
    const i = rooms.findIndex((r) => r.id === a), j = rooms.findIndex((r) => r.id === b), A = rooms[i], B = rooms[j];
    join(i, j, 1, [Math.max(A.min[0], B.min[0]), B.max[1], Math.max(A.min[2], B.min[2])], [Math.min(A.max[0], B.max[0]), A.min[1], Math.min(A.max[2], B.max[2])], 'stair');
  }
  rooms.forEach((r, i) => { if (!r.raw && CLEAR[id]?.test(r.id)) join(i, OUTSIDE, 0, r.min, r.max, 'glass'); });
  const of = rooms.map((_, i) => ways.filter((w) => w.a === i || w.b === i)), out = ways.filter((w) => w.a === OUTSIDE || w.b === OUTSIDE);
  const plan = {
    id, rooms, ways, at, size: Math.max(...rooms.map((r) => Math.hypot(...[0, 1, 2].map((i) => Math.max(-r.min[i], r.max[i], 0))))),
    waysOf: (i) => (i === OUTSIDE ? out : of[i]),
    /** Whose a piece of the drawing is, by its middle: a room's, or ALWAYS (the lining of an opening, seen from both sides). */
    owner(p) {
      const i = at(p, 0.06);
      if (i >= 0) return i;
      for (const w of ways) if (w.as !== 'open' && [0, 1, 2].every((k) => near(p[k], w.min[k], w.max[k], k === w.ax ? 0.35 : 0.45))) return ALWAYS;
      let best = ALWAYS, d = 0.75;
      rooms.forEach((r, k) => { const g = gap(r, p); if (g < d) { d = g; best = k; } });
      return best;
    },
    /** Which door stands in which opening. */
    hang(doors) { for (const d of Object.values(doors ?? {})) { const c = d.c ?? null, w = c && ways.find((q) => q.as !== 'open' && q.as !== 'glass' && holds(q, c, 0.02)); if (w) w.door = d; } return plan; },
  };
  return plan;
}
/** The way through a wall: the axis on which the opening is as thick as the wall (as pieces.mjs has it). */
function thin(o, b) {
  const touch = (i) => Math.abs(o.max[i] - b.max[i]) < 0.02 || Math.abs(o.min[i] - b.min[i]) < 0.02;
  if (touch(0) !== touch(2)) return touch(0) ? 0 : 2;
  return o.max[0] - o.min[0] < o.max[2] - o.min[2] ? 0 : 2;
}

/**
 * A still mesh cut into one a room: they share the corners and have their own
 * lists of triangles. Before the first frame only: the arrays go to the card
 * then (slim.mjs). → the meshes; userData.room says whose each is. `outer`:
 * what is in no room stands outside.
 */
export function splitByRoom(m, plan, outer = false) {
  const g = m.geometry, idx = g.index?.array, pos = g.attributes.position?.array;
  if (!plan || !idx || !pos || m.isInstancedMesh) return [m];
  const per = new Map(), p = [0, 0, 0], q = [0, 0, 0], owner = outer ? (c, i) => (plan.at(c, -0.04) >= 0 || plan.at(c, 0.05) >= 0 && !faces(i) ? plan.at(c, 0.05) : OUTSIDE) : plan.owner;
  // On the very border of a room, or behind it: does the triangle look out of it (the outer side of its wall)?
  const faces = (i, r = plan.rooms[plan.at(p, 0.05)], far = false) => {
    const [a, b, d] = [0, 1, 2].map((k) => [0, 1, 2].map((n) => pos[idx[i + k] * 3 + n])), e = b.map((x, k) => x - a[k]), f = d.map((x, k) => x - a[k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1;
    if (far) return [0, 2].some((k) => (p[k] < r.min[k] - 0.1 && n[k] / l < -0.5) || (p[k] > r.max[k] + 0.1 && n[k] / l > 0.5));
    return [0, 1, 2].some((k) => (Math.abs(p[k] - r.min[k]) < 0.05 && n[k] / l < -0.5) || (Math.abs(p[k] - r.max[k]) < 0.05 && n[k] / l > 0.5));
  };
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k++) p[k] = (pos[idx[i] * 3 + k] + pos[idx[i + 1] * 3 + k] + pos[idx[i + 2] * 3 + k]) / 3;
    let r = owner(p, i);
    // A wall of its own beside a room shows its back to who stands outside.
    if (r >= 0 && !outer && p[1] > -1 && faces(i, plan.rooms[r], true)) r = OUTSIDE;
    // A long piece that goes from room to room is of none of them.
    if (r >= 0) for (let k = 0; k < 3; k++) { const j = idx[i + k] * 3; q[0] = pos[j]; q[1] = pos[j + 1]; q[2] = pos[j + 2]; if (gap(plan.rooms[r], q) > 0.8) { r = ALWAYS; break; } }
    (per.get(r) ?? per.set(r, []).get(r)).push(idx[i], idx[i + 1], idx[i + 2]);
  }
  if (per.size === 1) { m.userData.room = [...per.keys()][0]; return [m]; }
  const out = [], v = new THREE.Vector3();
  for (const [r, list] of per) {
    const h = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) h.setAttribute(k, a);
    h.setIndex(new THREE.BufferAttribute(idx.constructor === Uint16Array ? new Uint16Array(list) : new Uint32Array(list), 1));
    const box = new THREE.Box3(); for (const i of list) box.expandByPoint(v.fromArray(pos, i * 3));
    const c = box.getCenter(new THREE.Vector3()); let rr = 0; for (const i of list) rr = Math.max(rr, c.distanceToSquared(v.fromArray(pos, i * 3)));
    h.boundingBox = box; h.boundingSphere = new THREE.Sphere(c, Math.sqrt(rr));
    // The corners keep their arrays while one of the rooms' parts wants them (labour/vein.mjs asks each it meets).
    Object.defineProperty(h.userData, 'keep', {get: () => g.userData.keep, set: (on) => { g.userData.keep = on; }, enumerable: false});
    if (g.index.onUploadCallback !== THREE.BufferAttribute.prototype.onUploadCallback) h.index.onUpload(function () { if (!g.userData.keep) this.array = null; });
    const n = new THREE.Mesh(h, m.material);
    n.name = `${m.name}@${r < 0 ? '' : plan.rooms[r].id}`; n.renderOrder = m.renderOrder; n.matrixAutoUpdate = m.matrixAutoUpdate;
    Object.assign(n.userData, m.userData, {room: r});
    out.push(n);
  }
  const parent = m.parent;
  if (parent) { parent.remove(m); parent.add(...out); }
  return out;
}

// ---------- the sight ----------

const FULL = [-1, -1, 1, 1];
const V4 = Array.from({length: 8}, () => new THREE.Vector4());
const EDGES = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
/** The part of the screen a box takes, cut by `rect`; null: none of it. */
function onScreen(M, w, rect) {
  for (let i = 0; i < 8; i++) V4[i].set(i & 1 ? w.max[0] : w.min[0], i & 2 ? w.max[1] : w.min[1], i & 4 ? w.max[2] : w.min[2], 1).applyMatrix4(M);
  let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
  const put = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }, W = 0.02;
  for (const v of V4) if (v.w > W) put(v.x / v.w, v.y / v.w);
  for (const [i, j] of EDGES) {
    const a = V4[i], b = V4[j];
    if (a.w > W === b.w > W) continue;
    const t = (W - a.w) / (b.w - a.w);
    put((a.x + (b.x - a.x) * t) / W, (a.y + (b.y - a.y) * t) / W);
  }
  const e = 0.004; // two dots: what stands at the very edge is not cut
  x0 = Math.max(rect[0], x0 - e); y0 = Math.max(rect[1], y0 - e); x1 = Math.min(rect[2], x1 + e); y1 = Math.min(rect[3], y1 + e);
  return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null;
}
const grown = (a, b) => (!a ? b : a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3] ? null : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
const shut = (w) => w.door && w.door.k <= AJAR;

/**
 * What the eye at `e` (the place's frame) sees: {rooms: Map(room → part of
 * the screen), out: the part through which the outside shows | null, near:
 * the rooms that no shut door keeps from the eye, whichever way it looks,
 * open: the outside is one of them, in: the eye is inside}.
 */
export function look(plan, e, M, start = FULL) {
  const rooms = new Map(), first = [];
  let out = null;
  const i = plan.at(e, 0.02);
  if (i >= 0) first.push(i);
  // In the thickness of a wall: both sides of the opening.
  for (const w of plan.ways) if (w.as !== 'open' && holds(w, e, 0.25)) first.push(w.a, w.b);
  const queue = [], visit = (n, rect) => {
    const was = n === OUTSIDE ? out : rooms.get(n), now = grown(was ?? null, rect);
    if (!now) return;
    if (n === OUTSIDE) out = now; else rooms.set(n, now);
    queue.push(n);
  };
  const inside = first.some((n) => n >= 0);
  if (!first.length) first.push(OUTSIDE);
  for (const n of first) visit(n, start);
  for (let guard = 0; queue.length && guard < 400; guard++) {
    const n = queue.shift(), rect = n === OUTSIDE ? out : rooms.get(n);
    for (const w of plan.waysOf(n)) {
      if (shut(w)) continue;
      const to = w.a === n ? w.b : w.a;
      // From outside one looks only into the openings of the walls that face one.
      if (n === OUTSIDE && w.as !== 'glass' && (w.a === OUTSIDE ? e[w.ax] > w.max[w.ax] + 0.3 : e[w.ax] < w.min[w.ax] - 0.3)) continue;
      const r = holds(w, e, 0.3) ? rect : onScreen(M, w, rect);
      if (r) visit(to, r);
    }
  }
  // Where one could look without leaving the room: every way that is not shut, seen just now or not.
  const near = new Set(first), todo = [...near];
  while (todo.length) { const n = todo.pop(); for (const w of plan.waysOf(n)) { if (shut(w)) continue; const to = w.a === n ? w.b : w.a; if (!near.has(to)) { near.add(to); todo.push(to); } } }
  return {rooms, out, near, open: near.has(OUTSIDE), in: inside};
}

// ---------- the picture ----------

/** Things of the whole world that are outside for one who stands in a room. */
const SKY = /^(atmosphere|body-|clouds|stars|belt|streaks)/, CARS = /^(road-|truck-|car-)/;
/** Groups at the root of the scene whose every child is a thing somewhere in the world. */
const LOOSE = new Set(['things']);
/** What stands still in a place for good, and may be bound to the room it is in. */
const STILL = /^(face:|far_face_|dock-|scale:|region-screen-|loader-)/;
const REACH = 260; // farther than this a place shows no rooms (pieces.mjs draws them to 170 m)

export function createSeen({renderer, scene, camera, built, ship, sun, shadows}) {
  let loose = null, sunlight = null, day = 1; // what the sun gives, and how much of it is left while the last door shuts
  const hidden = [], later = [], casts = [], info = {on: true, atOnce: false, hidden: 0, dark: false, rooms: [], out: null, in: null};
  const G = new THREE.Matrix4(), M = new THREE.Matrix4(), VP = new THREE.Matrix4(), C = new THREE.Matrix4(), F = new THREE.Frustum(), v = new THREE.Vector3();
  const hide = (o) => { if (o.visible) { o.visible = false; hidden.push(o); } };
  /** Out of the picture, but still there for the shadows. */
  const hideFromEyes = (o) => { if (o.visible) { o.visible = false; later.push(o); } };
  // three.js lists what it draws first and only then makes the shadow maps:
  // between the two what is out of sight comes back and casts its shadow.
  const maps = renderer.shadowMap, draw = maps.render;
  maps.render = function (...a) { if (info.dark) return; for (const o of later) o.visible = true; draw.apply(maps, a); };

  const box = new THREE.Box3();
  /** The room a still thing stands in; OUTSIDE; ALWAYS when it reaches into two. `G` is the way into the place. */
  function roomOf(c, plan) {
    c.updateWorldMatrix(true, true); box.setFromObject(c);
    if (box.isEmpty()) return ALWAYS;
    box.applyMatrix4(G);
    const a = box.min.toArray(), z = box.max.toArray(), met = plan.rooms.flatMap((r, i) => ([0, 1, 2].every((k) => a[k] < r.max[k] - 0.3 && z[k] > r.min[k] + 0.3) ? [i] : []));
    if (met.length > 1) return ALWAYS;
    if (met.length) return gap(plan.rooms[met[0]], a) + gap(plan.rooms[met[0]], z) > 3 ? ALWAYS : met[0];
    const r = Math.max(z[0] - a[0], z[2] - a[2]) < 3 ? plan.at(box.getCenter(v).toArray(), 0.6) : OUTSIDE;
    return r >= 0 ? r : a[1] > -1 ? OUTSIDE : ALWAYS;
  }
  /** What the page parts hung into a place: still things are bound to their rooms once, moving ones are asked each frame. */
  function bind(b) {
    const plan = b.plan, kids = b.group.children;
    if (b.bound && b.boundKids === kids.length) return plan;
    b.boundKids = kids.length; b.bound = []; b.moving = [];
    G.copy(b.group.matrixWorld).invert();
    const still = (c) => { const r = c.userData.room ??= roomOf(c, plan); if (r !== ALWAYS) b.bound.push(c); };
    for (const c of kids) {
      if (c.isLight) continue;
      if (c.userData.rooms === 'still') for (const k of c.children) { if (!k.isLight) still(k); }
      else if (c.userData.rooms === 'moving') b.moving.push(c);
      else if (STILL.test(c.name)) still(c);
    }
    // Who stands behind a shut door is not even counted (people.mjs).
    if (b.look) b.look.unseen = (x, y, z) => { const s = b.sight; if (!info.on || !s) return false; P[0] = x; P[1] = y; P[2] = z; return !s.near.has(plan.at(P, 0.3)); };
    return plan;
  }
  const P = [0, 0, 0];
  /** Things lie at the root of the scene, in the world's axes: `G` is the way into the place. */
  const lying = (root, plan, seen, out) => { for (const o of root.children) { if (!o.visible) continue; v.copy(o.position).applyMatrix4(G); P[0] = v.x; P[1] = v.y; P[2] = v.z; const r = plan.at(P, 0.35); if (r >= 0 ? !seen.has(r) : !out && !plan.ways.some((w) => holds(w, P, 0.4))) hide(o); } };

  function before() {
    const wasDark = info.dark; info.back = false;
    info.dark = false; info.rooms = []; info.out = null; info.in = null;
    if (!info.on) { day = 1; info.back = wasDark; if (wasDark) shadows.renew(); return; }
    camera.updateMatrixWorld();
    VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    // The place whose room the eyes are in, if any.
    const list = [];
    for (const [id, b] of Object.entries(built)) {
      if (!b.group.visible || !b.plan || b.group.position.length() > REACH + b.plan.size) continue;
      b.group.updateMatrix(); b.group.matrixWorld.copy(b.group.matrix);
      const e = v.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(G.copy(b.group.matrix).invert()).toArray();
      list.push({id, b, e, plan: bind(b)});
    }
    let eye = null, sight = null;
    for (const q of list) if (q.plan.at(q.e, 0.02) >= 0 || q.plan.ways.some((w) => w.as !== 'open' && holds(w, q.e, 0.25))) { eye = q; break; }
    if (eye) { sight = eye.sight = look(eye.plan, eye.e, M.multiplyMatrices(VP, eye.b.group.matrixWorld)); info.in = eye.id; info.out = sight.out; }
    const out = eye ? sight.out : FULL;
    if (eye && !out) {
      // Nothing of the world outside is in sight; while a window lets the sun in, all of it still casts its shadow.
      const away = (c) => { if (sight.open && !SKY.test(c.name)) { if (c.visible) casts.push(c); } else hide(c); };
      for (const c of scene.children) if (SKY.test(c.name) || CARS.test(c.name) || c === ship) away(c);
      for (const [id, b] of Object.entries(built)) if (id !== eye.id) away(b.group);
    }
    // The last door shuts, and the sun goes out softly; no light of it comes here any more.
    const shutIn = !!eye && !sight.open;
    day = info.atOnce ? (shutIn ? 0 : 1) : Math.max(0, Math.min(1, day + (shutIn ? -0.05 : 0.05)));
    if (day < 1) { sunlight = sun.intensity; sun.intensity *= day; }
    if (shutIn && day === 0) { info.dark = true; for (const m of eye.b.outer ?? []) hide(m); }
    // Back in the light: the maps and the sky are of the place where they were left.
    info.back = wasDark && !info.dark;
    if (info.back) shadows.renew();
    for (const q of list) {
      if (!q.b.group.visible || casts.includes(q.b.group)) continue;
      if (q !== eye) q.sight = look(q.plan, q.e, M.multiplyMatrices(VP, q.b.group.matrixWorld), out);
      const seen = q.sight.rooms, open = !!q.sight.out, not = (r) => (r >= 0 ? !seen.has(r) : r === OUTSIDE && !open);
      q.b.sight = q.sight;
      // An unseen room still keeps the sun off what stands behind it: its walls cast the shadow.
      for (const m of q.b.inner ?? []) { const r = m.userData.room; if (r >= 0 ? seen.has(r) : seen.size || open) continue; if (m.castShadow && !info.dark) { if (m.visible) casts.push(m); } else hide(m); }
      for (const c of q.b.bound) if (not(c.userData.room)) hide(c);
      for (const root of q.b.moving) if (root.visible) for (const c of root.children) { if (!c.visible || c.isLight) continue; P[0] = c.position.x; P[1] = c.position.y + 1; P[2] = c.position.z; if (not(q.plan.at(P, 0.3))) hide(c); }
      if (q === eye || (!eye && q === list[0])) { G.copy(q.b.group.matrixWorld).invert(); for (const root of loose ??= scene.children.filter((c) => LOOSE.has(c.name))) lying(root, q.plan, seen, open); }
      if (q === eye) info.rooms = [...seen.keys()].map((i) => q.plan.rooms[i].id);
    }
    // The other places near by have no sight of their own in this frame.
    for (const b of Object.values(built)) if (b.sight && !list.some((q) => q.b === b)) b.sight = null;
    info.eye = eye; info.crop = eye && out && (out[0] > -1 || out[1] > -1 || out[2] < 1 || out[3] < 1) ? out : null;
  }
  /** After the matrices are placed: of the outside only what fits the openings. */
  function crop() {
    for (const m of casts) hideFromEyes(m);
    casts.length = 0;
    if (!info.on || !info.crop) return;
    const [x0, y0, x1, y1] = info.crop, eye = info.eye;
    C.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1);
    F.setFromProjectionMatrix(C.multiply(VP), camera.coordinateSystem, camera.reversedDepth);
    const walk = (o) => {
      if (!o.visible) return;
      if (o.isMesh && o.frustumCulled && !o.isInstancedMesh && o.geometry.boundingSphere && !F.intersectsObject(o)) { if (o.children.length === 0) hideFromEyes(o); }
      for (const c of o.children) if (!c.isLight) walk(c);
    };
    for (const c of scene.children) if (/^(body-|place:)/.test(c.name) || c === ship) { if (c !== eye.b.group) walk(c); }
    for (const m of eye.b.outer ?? []) if (m.visible && m.frustumCulled && m.geometry?.boundingSphere && !F.intersectsObject(m)) hideFromEyes(m);
  }
  function after() {
    info.hidden = hidden.length + later.length;
    for (const o of hidden) o.visible = true;
    for (const o of later) o.visible = true;
    hidden.length = later.length = 0;
    if (sunlight !== null) { sun.intensity = sunlight; sunlight = null; }
  }
  return {before, crop, after, info, get on() { return info.on; }, set on(x) { info.on = !!x; }};
}
