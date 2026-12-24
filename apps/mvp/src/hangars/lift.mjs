// A people's lift of the hangars: a car between two floors, its leaves and the
// leaves of the shaft, call panels, the word for the eyes. Two of them: from the
// technical passage to the gallery over the boxes (ADR 0098), and from the hall
// of the stairs along the wall of the ring shaft to the deep hangar (ADR 0103).
// Its front looks north. Metres of the place `city`.
//
//   const lift = createLift({name, car: [x0, z0, x1, z1], h, v, a, floors: [top, low], names, calls: [[x, y, z], …], glass})
//   lift.build(root)                      its things, once
//   lift.step(dt, body)                   the car and who stands in it
//   lift.colliders(D, wall, floor, pos)   its floor, its walls, its doors
//   lift.gaze(body, see) / lift.act(what) what the eyes rest on, E
import * as THREE from 'three';
import {BODY} from '../body.mjs';
import {painter} from '../cockpit/geo.mjs';
import {FONT} from '../places.mjs';
import {makeBoard} from './board.mjs';

const DARK = 0x23282d, PLATE = 0x4b5258, SIDE = 0x31373c, STEEL = 0x767e84, ORANGE = 0xe8752a;

/** `near`: how far from the door a person may stand and call; `inside`: the texts of a call, up and down. */
export function createLift({name, car: CAR, h: H, v, a, floors: FLOORS, names: NAMES, calls, says, glass = false}) {
  const [x0, z0, x1, z1] = CAR, w = x1 - x0, d = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const car = {y: FLOORS[0], at: 0, target: 0, v: 0, doors: 0, phase: 'idle', rides: 0};
  const A = {};

  function build(root, shaftRoots = [root, root]) {
    const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0.15});
    const group = new THREE.Group();
    group.name = `${name}:car`; group.userData.keep = true;
    const p = painter(), lit = painter();
    p.box(PLATE, [w - 0.06, 0.1, d - 0.06], [0, -0.05, 0]).box(DARK, [w - 0.06, 0.1, d - 0.06], [0, H - 0.1, 0]);
    // A car with glass walls has only their frame; the other one has panels.
    for (const s of [-1, 1]) {
      if (!glass) p.box(0x8f979b, [0.06, 1.2, d - 0.1], [s * (w / 2 - 0.09), 1.75, 0]).box(SIDE, [0.08, 1.05, d - 0.1], [s * (w / 2 - 0.08), 0.6, 0]);
      else p.box(SIDE, [0.08, 0.26, d - 0.1], [s * (w / 2 - 0.08), 0.13, 0]).box(DARK, [0.1, H, 0.1], [s * (w / 2 - 0.08), H / 2, d / 2 - 0.08]);
      p.box(ORANGE, [0.05, 0.06, d - 0.3], [s * (w / 2 - 0.14), 1.1, 0]).box(DARK, [0.4, H, 0.08], [s * (w / 2 - 0.2), H / 2, -d / 2 + 0.05]);
    }
    if (!glass) p.box(0x8f979b, [w - 0.2, 1.2, 0.06], [0, 1.75, d / 2 - 0.09]).box(SIDE, [w - 0.2, 1.05, 0.08], [0, 0.6, d / 2 - 0.08]);
    else p.box(SIDE, [w - 0.2, 0.26, 0.08], [0, 0.13, d / 2 - 0.08]).box(DARK, [w, 0.5, d], [0, H + 0.25, 0]).box(STEEL, [w * 0.6, 0.3, d * 0.6], [0, H + 0.65, 0]).box(DARK, [w, 0.4, d], [0, -0.3, 0]);
    p.box(ORANGE, [w - 0.5, 0.06, 0.05], [0, 1.1, d / 2 - 0.14]);
    for (const s of [-1, 1]) lit.box(0xffe2b8, [0.16, 0.03, d - 0.7], [s * 0.8, H - 0.16, 0]);
    if (glass) for (const s of [-1, 1]) lit.box(0xffb060, [0.03, 0.08, d - 0.3], [s * (w / 2 + 0.005), H + 0.3, 0]).box(0xffb060, [0.03, 0.06, d - 0.3], [s * (w / 2 + 0.005), -0.3, 0]);
    const lamps = new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6)}));
    const lamp = new THREE.PointLight(0xffd9a8, 5, 7, 2); lamp.position.set(0, H - 0.5, 0);
    group.add(new THREE.Mesh(p.build(), mat), lamps, lamp);
    if (glass) {
      const g = new THREE.MeshStandardMaterial({color: 0x6d8794, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide});
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.2, H - 0.3), g); m.rotation.y = Math.PI / 2; m.position.set(s * (w / 2 - 0.06), H / 2 + 0.1, 0); m.renderOrder = 2; group.add(m); }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, H - 0.3), g); m.position.set(0, H / 2 + 0.1, d / 2 - 0.06); m.renderOrder = 2; group.add(m);
    }
    const leaf = (s, parent, y, z, shade) => {
      const q = painter().box(shade, [1.0, 2.5, 0.05], [0, 1.25, 0]).box(STEEL, [0.05, 2.5, 0.07], [-s * 0.47, 1.25, 0]).box(0x0d151b, [0.32, 1.1, 0.06], [0, 1.6, 0]);
      const m = new THREE.Mesh(q.build(), mat);
      m.position.set(mx * (parent === group ? 0 : 1) + s * 0.5, y, z); m.userData = {s, x0: m.position.x, keep: true};
      parent.add(m);
      return m;
    };
    A.car = group;
    A.doors = [-1, 1].map((s) => leaf(s, group, 0, -d / 2 + 0.14, 0x9aa2a6));
    A.shaft = FLOORS.map((y, i) => [-1, 1].map((s) => leaf(s, shaftRoots[i], y, z0 - 0.06, 0xb5602a)));
    A.panel = makeBoard({at: [w / 2 - 0.16, 1.45, -0.2], facing: [-1, 0, 0], w: 0.42, h: 0.32, px: 256, name: `${name}:panel`});
    group.add(A.panel.mesh);
    group.position.set(mx, car.y, mz);
    root.add(group);
    // Call panels at both floors.
    calls.forEach(([x, y, z], i) => {
      const c = painter().box(DARK, [0.2, 0.34, 0.05], [x, y, z]), cl = painter().box(0xffb060, [0.09, 0.09, 0.02], [x, y + 0.04, z - 0.032]);
      const box = new THREE.Mesh(c.build(), mat), button = new THREE.Mesh(cl.build(), new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}));
      box.userData.keep = button.userData.keep = true;
      shaftRoots[i].add(box, button);
    });
    return A;
  }

  const inCar = (p) => p[0] > x0 && p[0] < x1 && p[2] > z0 - 0.05 && p[2] < z1 && Math.abs(p[1] - car.y) < 0.7;
  function send(i) {
    if (car.phase !== 'idle') return false;
    if (i === car.at) { if (car.doors < 1) { car.phase = 'opening'; return true; } return false; }
    car.target = i; car.phase = 'closing';
    return true;
  }
  /** `b`: the body on foot in the city's frame, or null; `t`: the clock of the page. */
  function step(dt, b, t) {
    const y0 = car.y;
    if (car.phase === 'closing') {
      const clear = z0 + 0.16 + BODY.radius;
      if (b && inCar(b.pos) && b.pos[2] < clear) b.pos[2] = Math.min(clear, b.pos[2] + dt * 1.6);
      else car.doors = Math.max(0, car.doors - dt / 1.1);
      if (car.doors <= 0) { car.phase = 'moving'; car.v = 0; }
    } else if (car.phase === 'moving') {
      const e = FLOORS[car.target] - car.y, ad = Math.abs(e);
      car.v = Math.min(v, car.v + a * dt, Math.sqrt(2 * a * ad));
      const s = Math.min(ad, car.v * dt);
      car.y += Math.sign(e) * s;
      if (ad - s < 0.002) { car.y = FLOORS[car.target]; car.v = 0; car.at = car.target; car.phase = 'opening'; car.rides++; }
    } else if (car.phase === 'opening') { car.doors = Math.min(1, car.doors + dt / 1.1); if (car.doors >= 1) { car.phase = 'idle'; car.rest = t; } } else if (car.doors > 0 && t - (car.rest ?? 0) > 9 && !(b && Math.hypot(b.pos[0] - mx, b.pos[2] - mz) < 5 && Math.abs(b.pos[1] - car.y) < 3)) car.doors = Math.max(0, car.doors - dt / 1.1); // nobody near: the leaves meet
    const dy = car.y - y0;
    if (dy && b && inCar([b.pos[0], b.pos[1] + dy, b.pos[2]])) { b.pos[1] += dy; b.vel[1] = 0; b.grounded = true; }
  }

  function colliders(D, wall, floor, [x, , z]) {
    if (Math.abs(x - mx) > 12 || Math.abs(z - mz) > 14) return;
    floor(x0, z0 - 0.1, x1, z1, car.y, `${name}_car`);
    D.push({type: 'box', min: [x0, car.y + H - 0.1, z0], max: [x1, car.y + H, z1], id: `${name}_car_roof`});
    // The first floor's own walls hold its car; on the way and at the other end the car has its own.
    if (glass || car.y < FLOORS[0] - 0.5) for (const [q, c] of [[[x0 - 0.1, z0, x0 + 0.1], z1], [[x1 - 0.1, z0, x1 + 0.1], z1]]) D.push({type: 'box', min: [q[0], car.y, q[1]], max: [q[2], car.y + H, c], id: `${name}_car_wall`});
    if (glass) D.push({type: 'box', min: [x0, car.y, z1 - 0.1], max: [x1, car.y + H, z1 + 0.1], id: `${name}_car_back`});
    if (car.doors < 0.9) wall([x0, car.y, z0 - 0.02], [x1, car.y + 2.6, z0 + 0.14], `${name}_car_door`);
    FLOORS.forEach((f, i) => { if (!(car.at === i && car.phase !== 'moving' && car.doors > 0.9)) wall([x0, f, z0 - 0.16], [x1, f + 2.6, z0 - 0.04], `${name}_shaft_door`); });
  }

  /** `see(what, point, radius, reach)` offers a point to the eyes; the answer comes back through it. */
  function gaze(b, see) {
    if (inCar(b.pos)) {
      if (car.phase === 'moving') return {kind: 'ride', lift: name, text: `Лифт: ${NAMES[car.target]} · ${Math.round(Math.abs(FLOORS[car.target] - car.y))} м`};
      if (car.phase !== 'idle') return {kind: 'ride', lift: name, text: 'Лифт: двери…'};
      const to = car.at ? 0 : 1;
      return {kind: 'send', lift: name, to, text: `E — лифт ${to ? 'вниз' : 'вверх'}: ${NAMES[to]}`};
    }
    const call = (i) => ({kind: 'call', lift: name, floor: i, text: car.phase !== 'idle' ? 'Лифт едет…' : car.at === i && car.doors > 0.9 ? 'Лифт здесь — входите' : says[i]});
    calls.forEach((p, i) => see(call(i), p, 0.5, 2.8));
    const i = FLOORS.findIndex((f, k) => Math.abs(b.pos[1] - f) < 1 && Math.hypot(b.pos[0] - mx, b.pos[2] - z0 + 1) < 1.7 && !(car.at === k && car.phase === 'idle' && car.doors > 0.9));
    return i < 0 ? null : {...call(i), weak: true};
  }
  const act = (t) => (t.kind === 'send' ? send(t.to) : t.kind === 'call' ? send(t.floor) : false);

  function draw() {
    A.car.position.y = car.y;
    for (const m of A.doors) m.position.x = m.userData.x0 + m.userData.s * car.doors * 0.94;
    A.shaft.forEach((pair, i) => { const o = car.at === i && car.phase !== 'moving' ? car.doors : 0; for (const m of pair) m.position.x = m.userData.x0 + m.userData.s * o * 0.94; });
  }
  function board(eye) {
    if (Math.hypot(eye[0] - mx, eye[2] - mz) > 8 || Math.abs(eye[1] - car.y) > 8) return;
    const txt = car.phase === 'moving' ? `${NAMES[car.target]}|${Math.round(Math.abs(FLOORS[car.target] - car.y))} м` : `${NAMES[car.at]}|E — ${car.at ? 'вверх' : 'вниз'}`;
    A.panel.show(txt, (c, W, H2) => {
      const [l, m] = txt.split('|');
      c.fillStyle = '#0c1820'; c.fillRect(0, 0, W, H2); c.fillStyle = '#e8752a'; c.fillRect(0, 0, W, 6);
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#eaf6ff'; c.font = `700 32px ${FONT}`; c.fillText(l, 14, 66, W - 28);
      c.fillStyle = '#9fd4ee'; c.font = `600 40px ${FONT}`; c.fillText(m, 14, 138);
    });
  }
  return {
    name, car, build, step, colliders, gaze, act, draw, board, inCar, at: [mx, mz], parts: A,
    /** Debug: at a floor (0 the upper one), doors open. */
    set(i, t = 0) { Object.assign(car, {y: FLOORS[i], at: i, target: i, v: 0, doors: 1, phase: 'idle', rest: t}); },
  };
}
