// What the scene files of the mayor's town share (Misha's slice, a proposal): the plan of the land, the paints
// and the small builders. `town-scene.mjs` (the training centre and the market row) and `shuttle-scene.mjs` (the
// shuttle works) both draw with these, into one list of things the eyes can find (`pick`).
import { WORK_FROM, WORK_TO } from './district-model.mjs';

// the land, x east, z south: the hall and its pad, the school, the market, the hull shop (all inside x 70..190, z −44..74;
// east of x 180 there is only the rail of the hull shop and the gantry over it)
export const LAND = {
  pad: {x1: 104, x2: 150, z1: 18, z2: 48}, hall: {x1: 104, x2: 150, z1: 50, z2: 74, h: 14},
  school: {x1: 72, x2: 96, z1: 52, z2: 72, h: 9}, yard: {x1: 72, x2: 96, z1: 40, z2: 52},
  market: {x1: 156, x2: 178, z1: 58, z2: 70, h: 8}, row: {x1: 156, x2: 178, z1: 44, z2: 58},
  bay: {x: 30, z: 23}, slots: [{x: 138, z: 27}, {x: 138, z: 41}],   // (the first place stands clear of the north road: a hull passes there)
  // inside the hall of the shuttle works: the slip (the hull stands on it nose to the north), the gate and the person door in
  // the north wall, the receiving door in the west wall, the first column of the racks of the store
  slip: {x: 127, z: 62}, gate: {x1: 119, x2: 135, h: 8}, door: {x1: 105, x2: 106.4}, recv: {z1: 58.5, z2: 61.5, h: 3.2}, store: {x: 107.1, z: 51.2},
  // the hull shop in the north-east corner: the hall, the yard of metal between it and the east fence, the rail beyond the
  // fence (a through line, north to south; the wagons stop by the yard). In the hall three hulls lie side by side, nose to
  // the west: the jig where a hull is welded by the south wall, and two places for finished hulls north of it; the
  // northern one is on the line of the gate in the west wall, and there the transporter takes a hull up. From the gate the
  // north road leads to the lane of the gate of the shuttle works (`hway`: a hull turns its nose from the west to the north
  // at the corner and backs down the lane to the slip).
  hulls: {x1: 152.5, x2: 172, z1: 12.6, z2: 34, h: 11}, metal: {x1: 172, x2: 179.6, z1: 13, z2: 34}, rail: {x: 186, z1: -600, z2: 1600, stop: {z1: 14, z2: 38}},
  jig: {x: 161.5, z: 29.2}, hready: [{x: 161.5, z: 22.8}, {x: 161.5, z: 16.4}], hgate: {z1: 12.9, z2: 19.9, h: 6}, hdoor: {x1: 153.2, x2: 154.6},
  hway: [[161.5, 16.4], [127, 16.4], [127, 62]], hroad: {x1: 119, x2: 152.5, z1: 13, z2: 19.8},
  back: {x: 35, z: 23},   // the returns of the shuttle works, by the pallet at the shop
};
// The hull of a shuttle, of boxes: x along the hull, nose at +x, `[part, box, paint]`. The hull shop makes the parts
// from 'skid' to 'roof' (the stages of its model, `HSTAGES`); the shuttle works adds 'wing', 'tail' and 'cabin'.
export const HULL_PARTS = [
  ['skid', [-6.5, 0, -2.6, 6.5, 0.8, -2.2], 'frame'], ['skid', [-6.5, 0, 2.2, 6.5, 0.8, 2.6], 'frame'],
  ...[-5, 0, 5].map(x => ['skid', [x - 0.2, 0, -2.6, x + 0.2, 0.8, 2.6], 'frame']),
  ['skid', [-6.5, 1.0, -0.5, 6.5, 1.5, 0.5], 'frame'],
  ...[-5.5, -3.3, -1.1, 1.1, 3.3, 5.5].map(x => ['rib', [x - 0.12, 1.5, -2.1, x + 0.12, 4.0, 2.1], 'frame']),
  ['deck', [-6.5, 1.5, -2.2, 6.5, 1.7, 2.2], 'plate'],
  ['side', [-6.5, 1.7, -2.2, 6.0, 2.9, -2.1], 'plate'], ['side', [-6.5, 1.7, 2.1, 6.0, 2.9, 2.2], 'plate'],
  ['side2', [-6.0, 2.9, -2.2, 5.5, 4.0, -2.1], 'plate'], ['side2', [-6.0, 2.9, 2.1, 5.5, 4.0, 2.2], 'plate'],
  ['roof', [-5.8, 4.0, -2.2, 5.0, 4.2, 2.2], 'plate'],
  ['wing', [-3.5, 2.3, -6.2, 1.5, 2.6, -2.2], 'plate'], ['wing', [-3.5, 2.3, 2.2, 1.5, 2.6, 6.2], 'plate'],
  ['tail', [-6.6, 4.0, -0.15, -4.2, 6.2, 0.15], 'plate'], ['tail', [-7.4, 1.8, -1.6, -6.5, 3.6, -0.4], 'frame'], ['tail', [-7.4, 1.8, 0.4, -6.5, 3.6, 1.6], 'frame'],
  ['cabin', [5.5, 1.8, -1.6, 8.0, 3.8, 1.6], 'plate'], ['cabin', [8.0, 2.4, -0.8, 9.0, 3.2, 0.8], 'plate'], ['cabin', [6.0, 3.8, -1.2, 7.6, 4.2, 1.2], 'glass'], ['cabin', [-6.0, 2.9, -2.25, 5.5, 3.2, -2.2], 'stripe'],
];

export function townKit({THREE, scene, S, pick, text, INK}) {
  const K = S.kit, unit = K.unit;
  // an outside paint: the hour of the day dims it with the rest of the settlement. A surface inside a building
  // takes a plain `K.lam(colour)` (or one of `K.IN`): it keeps its lamp light
  const outMat = (name, c) => { const m = K.lam(c); K.sunlit(m); K.OUT[name] = m; return m; };
  const M = {
    pad: outMat('tPad', 0x5c6168), frame: outMat('tFrame', 0x39424c), plate: outMat('tPlate', 0x8d97a1), body: outMat('tBody', 0xd5dade), stripe: outMat('tStripe', 0xe0783a),
    glass: outMat('tGlass', 0x23323f), crate: outMat('tCrate', 0xb8c7d3), hall: outMat('tHall', 0x7a8691), school: outMat('tSchool', 0x8a8f7a), booth: outMat('tBooth', 0x6f7a82),
    bad: outMat('tBad', 0xc9503c), awn: [outMat('tAwn0', 0xc9503c), outMat('tAwn1', 0x3c8fc9), outMat('tAwn2', 0xd8b23a)], shut: outMat('tShut', 0x30363d), haul: outMat('tHaul', 0x4a7a5a),
    vest: [outMat('tVestC', 0xe0783a), outMat('tVestT', 0x3c8fc9), outMat('tVestM', 0xc9503c)], legs: outMat('tLegs', 0x2a2f36), skin: outMat('tSkin', 0xc9a487),
  };
  const put = (parent, x, y, z, w, h, d, mat, data) => { const m = new THREE.Mesh(unit, mat); m.scale.set(w, h, d); m.position.set(x, y, z); if (data) m.userData = data; parent.add(m); return m; };
  const box = (parent, [x1, y1, z1, x2, y2, z2], mat, data) => put(parent, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, x2 - x1, y2 - y1, z2 - z1, mat, data);
  // a hidden part of a thing must not be found by the eyes
  const noHit = () => {}, meshHit = THREE.Mesh.prototype.raycast;
  const seen = (m, on) => { m.visible = on; m.raycast = on ? meshHit : noHit; };
  // everything in a group answers the eyes as one thing of the town: `what` is the key of its label
  const tag = (g, what, more) => { g.traverse(o => { o.userData = {kind: 'town', what, ...more}; }); pick.push(g); };

  function person(parent, color) {
    const g = new THREE.Group();
    put(g, 0, 0.41, 0, 0.32, 0.82, 0.2, M.legs);
    put(g, 0, 1.18, 0, 0.42, 0.7, 0.26, color);
    put(g, 0, 1.68, 0, 0.26, 0.26, 0.26, M.skin);
    const arms = [-1, 1].map(sx => { const a = new THREE.Group(); a.position.set(sx * 0.27, 1.42, 0); g.add(a); put(a, 0, -0.27, 0, 0.08, 0.56, 0.08, color); return a; });
    parent.add(g);
    return {g, arms, phase: 0};
  }
  // a group of people of one post: `spots` where they stand when the post works, `door` where they come from and go back to;
  // `o.busy()` says whether their hands work now, `o.look(position)` gives the way they face at their spot (by default the road)
  function crowd(color, n, door, spots, open, what, o = {}) {
    const list = Array.from({length: n}, (_, i) => {
      const f = person(scene, color);
      f.g.position.set(door.x, 0, door.z); f.g.visible = false; f.at = 'home'; f.i = i; f.phase = i * 1.3;
      tag(f.g, what);
      return f;
    });
    return {list, door, spots, open, what, busy: o.busy || (() => true), look: o.look || (() => Math.PI)};
  }
  function walkCrowd(c, dt, pace, snap, hour) {
    const working = hour >= WORK_FROM && hour < WORK_TO, want = c.open();
    for (const f of c.list) {
      const should = working && f.i < want, spot = c.spots[f.i], g = f.g.position;
      const goal = should ? spot : c.door;
      const dx = goal.x - g.x, dz = goal.z - g.z, d = Math.hypot(dx, dz), v = 1.4 * pace * dt;
      f.moving = false;
      if (snap) { g.x = goal.x; g.z = goal.z; } else if (d <= v) { g.x = goal.x; g.z = goal.z; } else { g.x += dx / d * v; g.z += dz / d * v; f.g.rotation.y = Math.atan2(dx, dz); f.moving = true; }
      const home = !should && Math.hypot(g.x - c.door.x, g.z - c.door.z) < 0.05;
      f.g.visible = !home;
      f.phase += dt * (f.moving ? 7 : 5) * pace;
      const busy = !f.moving && should && c.busy();
      if (!f.moving && should) f.g.rotation.y = c.look(g);
      f.arms.forEach((a, k) => { a.rotation.x = f.moving ? 0.35 * Math.sin(f.phase + k * Math.PI) : busy ? -(0.9 + 0.3 * Math.sin(f.phase + k * 1.7)) : -0.05; });
    }
  }

  // a board with live numbers: a title, up to four lines, a colour for the title; `mark` is the line painted in that colour too
  function paintBoard(p, [title, a, b, c, e, color], mark = -1) {
    p.paint((g, Wd, Hd) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, Wd, Hd);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, Wd - 6, Hd - 6);
      const fit = (t, max) => Math.min(max, (Wd - 50) / (t.length * 0.56));
      text(g, title, 24, Hd * 0.18, fit(title, Hd * 0.15), color || INK.calm, {weight: 600});
      [a, b, c, e].forEach((t, i) => { if (t) text(g, t, 24, Hd * (0.38 + i * 0.19), fit(t, Hd * 0.115), i === mark ? color : INK.text); });
    });
  }

  // ---------- for the buildings you walk into (the training centre and the market row) ----------
  // A net of points a person walks along inside one building: `nodes` is {id: {x, z, ...}}, `edges` a list of [id, id] pairs.
  // A node with `out: true` is the point beyond the doorway: a person standing there is not drawn (a marked simplification).
  // A node with `sit: true` is a seat, `yaw` the way a person faces there (the way the figure turns: 0 looks south, PI north).
  // `path(a, b)` is the list of nodes to walk through from a to b (not counting a).
  function nav(nodes, edges) {
    const adj = {};
    for (const id of Object.keys(nodes)) adj[id] = [];
    for (const [a, b] of edges) { if (!nodes[a] || !nodes[b]) throw new Error(`nav: no node ${nodes[a] ? b : a}`); adj[a].push(b); adj[b].push(a); }
    const cache = new Map();
    function path(a, b) {
      if (a === b) return [];
      const key = a + '>' + b;
      if (cache.has(key)) return cache.get(key).slice();
      const prev = {[a]: null}, q = [a];
      for (let i = 0; i < q.length && !(b in prev); i++) for (const n of adj[q[i]]) if (!(n in prev)) { prev[n] = q[i]; q.push(n); }
      const out = [];
      if (b in prev) for (let n = b; n !== a; n = prev[n]) out.unshift(n);
      cache.set(key, out);
      return out.slice();
    }
    return {nodes, path};
  }
  // a figure of a person with its own paints for legs and skin (inside a building the paints keep their lamp light)
  function personIn(parent, color, legs, skin) {
    const g = new THREE.Group();
    const lg = put(g, 0, 0.41, 0, 0.32, 0.82, 0.2, legs);
    put(g, 0, 1.18, 0, 0.42, 0.7, 0.26, color);
    put(g, 0, 1.68, 0, 0.26, 0.26, 0.26, skin);
    const arms = [-1, 1].map(sx => { const a = new THREE.Group(); a.position.set(sx * 0.27, 1.42, 0); g.add(a); put(a, 0, -0.27, 0, 0.08, 0.56, 0.08, color); return a; });
    parent.add(g);
    return {g, arms, legs: lg, phase: 0};
  }
  // A walker is a figure that goes along a net: `node` is the last node it reached, `path` the nodes it still has to reach,
  // `goal` where it is going. It starts at `home` (an `out` node), hidden.
  function walker(color, what, net, home, paints) {
    const f = personIn(scene, color, paints.legs, paints.skin);
    const n = net.nodes[home];
    f.g.position.set(n.x, 0, n.z); f.g.visible = false;
    Object.assign(f, {net, node: home, goal: home, path: [], home, pid: null, sitting: false, moving: false, what});
    tag(f.g, what);
    return f;
  }
  // set where a walker goes; a walker caught between two nodes goes back to the last one first, so it never cuts a wall
  function send(f, goal) {
    if (f.goal === goal) return;
    f.goal = goal;
    const n = f.net.nodes[f.node], g = f.g.position, between = f.path.length > 0 && Math.hypot(n.x - g.x, n.z - g.z) > 1e-6;
    f.path = between ? [f.node, ...f.net.path(f.node, goal)] : f.net.path(f.node, goal);
  }
  const idle = f => f.node === f.home && f.path.length === 0;   // hidden at the doorway and free for another person
  const sitDown = (f, on) => { f.sitting = on; f.g.position.y = on ? -0.36 : 0; };
  // one step of a walker: along its path at a walking pace, then the pose of the place it reached
  function stepWalker(f, dt, pace, snap) {
    const nodes = f.net.nodes, g = f.g.position;
    let left = 1.4 * pace * dt;
    f.moving = false;
    if (f.path.length && f.sitting) sitDown(f, false);
    while (f.path.length) {
      const n = nodes[f.path[0]], dx = n.x - g.x, dz = n.z - g.z, d = Math.hypot(dx, dz);
      if (snap || d <= left) { g.x = n.x; g.z = n.z; left -= d; f.node = f.path.shift(); }
      else { g.x += dx / d * left; g.z += dz / d * left; f.g.rotation.y = Math.atan2(dx, dz); f.moving = true; break; }
    }
    const here = nodes[f.node], settled = !f.path.length;
    f.g.visible = !(here.out && settled);
    if (settled && !f.moving) {
      if (here.yaw != null) f.g.rotation.y = here.yaw;
      if (!!here.sit !== f.sitting) sitDown(f, !!here.sit);
    }
    f.phase += dt * (f.moving ? 7 : 3) * pace;
    const hands = !f.moving && settled && here.hands;
    f.arms.forEach((a, k) => { a.rotation.x = f.moving ? 0.35 * Math.sin(f.phase + k * Math.PI) : hands ? -(hands + 0.25 * Math.sin(f.phase + k * 1.7)) : -0.05; });
  }
  // the answer of a figure to the eyes may change from one person to the next
  const retag = (f, more) => f.g.traverse(o => { o.userData = {kind: 'town', what: f.what, ...more}; });
  return {K, M, outMat, put, box, seen, tag, person, crowd, walkCrowd, paintBoard, nav, personIn, walker, send, idle, sitDown, stepWalker, retag};
}
