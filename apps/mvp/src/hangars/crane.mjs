// The bridge crane of the deep hangar (ADR 0103): the bridge on its rails, the
// trolley, the ropes, the gripper, the light it throws on the floor, and the
// stand of its controls. The core moves it and counts its load
// (crates/cascade-core/src/mvp/hangars/crane.rs); here a hand takes the levers:
// E at the stand, then WASD, Space and V, E to take or set down, Y to let go.
//
//   const crane = createCrane({core, game, region, frame, root, ask})
//   crane.step(dt)  crane.draw()  crane.gaze(body, see)  crane.key(code)  crane.lines()
import * as THREE from 'three';
import PLAN from '../../../../crates/cascade-core/data/mvp-hangars.json';
import DEEP from '../../models/deep.json';
import {painter} from '../cockpit/geo.mjs';
import {canvasTexture} from '../places.mjs';

const P = PLAN.private.crane, RAIL = DEEP.crane, FD = DEEP.floor;
const DARK = 0x23282d, SIDE = 0x31373c, STEEL = 0x767e84, ORANGE = 0xe8752a, YELLOW = 0xd9a322, PLATE = 0x59626a;
const Y = FD + RAIL.y, [ZN, ZS] = RAIL.z;

function build(root) {
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.2}), glow = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  const group = new THREE.Group();
  group.name = 'deep:crane'; group.userData.keep = true; root.add(group);
  const both = (p, lit, parent) => { const g = new THREE.Group(); g.add(new THREE.Mesh(p.build(), mat)); if (lit) g.add(new THREE.Mesh(lit.build(), glow)); parent.add(g); return g; };
  // The bridge: two box girders from rail to rail, a walkway, trucks with wheels at the ends.
  const L = ZS - ZN, mid = (ZN + ZS) / 2, b = painter(), bl = painter();
  for (const s of [-1, 1]) {
    b.slab(ORANGE, [0.9, 2.1, L - 0.6], [s * 1.75, 1.5, mid]).box(STEEL, [0.3, 0.12, L - 0.8], [s * 1.75, 2.62, mid]);
    for (let z = ZN + 3; z < ZS - 1; z += 4) b.box(DARK, [0.06, 1.9, 0.14], [s * 2.22, 1.5, z]);
    b.box(DARK, [0.8, 0.06, L - 2], [s * 2.7, 1.1, mid]).box(ORANGE, [0.05, 0.05, L - 2], [s * 3.08, 2.1, mid]).box(STEEL, [0.04, 0.04, L - 2], [s * 3.08, 1.6, mid]);
    for (let z = ZN + 2; z < ZS; z += 3.2) b.box(DARK, [0.06, 1.05, 0.06], [s * 3.08, 1.6, z]);
    for (const z of [ZN, ZS]) { b.slab(SIDE, [2.6, 1.0, 1.0], [s * 1.5, 0.62, z]).cyl(DARK, 0.42, 0.42, 0.36, [s * 2.0, 0.4, z], [Math.PI / 2, 0, 0], 22).cyl(ORANGE, 0.34, 0.34, 0.9, [s * 1.1, 1.0, z + (z < mid ? 0.8 : -0.8)], [0, 0, Math.PI / 2], 18); bl.box(0xff9a3a, [0.5, 0.12, 0.04], [s * 1.5, 0.9, z + (z < mid ? 0.52 : -0.52)]); }
    for (let i = 0; i < 6; i++) bl.box(0xdcebff, [0.24, 0.04, 1.7], [s * 1.75, 0.42, ZN + 5 + i * (L - 10) / 5]);
  }
  const bridge = both(b, bl, group);
  // The trolley: a frame, two drums, the motor.
  const t = painter(), tl = painter();
  t.slab(DARK, [4.4, 0.5, 3.4], [0, 2.95, 0]).slab(PLATE, [1.5, 1.2, 1.3], [-1.1, 3.75, -0.8]).cyl(STEEL, 0.55, 0.55, 2.4, [0.6, 3.75, 0.7], [0, 0, Math.PI / 2], 26).cyl(STEEL, 0.55, 0.55, 2.4, [0.6, 3.75, -0.7], [0, 0, Math.PI / 2], 26);
  for (const s of [-1, 1]) for (const z of [-1, 1]) t.cyl(DARK, 0.3, 0.3, 0.3, [s * 1.75, 2.8, z * 1.2], [0, 0, Math.PI / 2], 18);
  tl.box(0xff9a3a, [0.3, 0.3, 0.3], [-1.1, 4.5, -0.8]);
  const trolley = both(t, tl, group);
  // The gripper: a frame as wide as four crates, claws at its corners, lamps that show where it comes down.
  const g = painter(), gl = painter(), h = P.grip;
  g.slab(ORANGE, [h * 2, 0.34, 0.4], [0, 0.4, -h + 0.2]).slab(ORANGE, [h * 2, 0.34, 0.4], [0, 0.4, h - 0.2]).slab(ORANGE, [0.4, 0.34, h * 2], [-h + 0.2, 0.4, 0]).slab(ORANGE, [0.4, 0.34, h * 2], [h - 0.2, 0.4, 0]);
  g.slab(DARK, [h * 2 - 0.4, 0.3, 0.5], [0, 0.62, 0]).slab(DARK, [0.5, 0.3, h * 2 - 0.4], [0, 0.62, 0]).slab(PLATE, [1.1, 0.7, 1.1], [0, 1.0, 0]).box(STEEL, [h * 2 - 0.9, 0.1, h * 2 - 0.9], [0, 0.08, 0]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { g.box(YELLOW, [0.16, 0.7, 0.34], [x * (h + 0.02), 0.06, z * (h - 0.55)]).box(DARK, [0.2, 0.2, 0.4], [x * (h + 0.02), 0.42, z * (h - 0.55)]); gl.box(0xffe2b8, [0.3, 0.05, 0.3], [x * (h - 0.55), 0.21, z * (h - 0.2)]); }
  const grip = both(g, gl, group), lamp = new THREE.SpotLight(0xffe2b8, 160, 26, 0.36, 0.6, 2);
  lamp.position.set(0, 0.1, 0); lamp.target.position.set(0, -10, 0); grip.add(lamp, lamp.target);
  const ropeMat = new THREE.MeshStandardMaterial({color: 0x14181b, roughness: 0.6, metalness: 0.4});
  const ropes = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), ropeMat); m.userData.o = [x * 0.42, z * 0.42]; group.add(m); return m; });
  // Where the load comes down: a frame of light on the floor.
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(h * 2 + 0.5, h * 2 + 0.5), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, map: canvasTexture(256, 256, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = '#fff'; c.lineWidth = 12; for (const [x, y, a, d] of [[10, 10, 1, 1], [246, 10, -1, 1], [10, 246, 1, -1], [246, 246, -1, -1]]) { c.beginPath(); c.moveTo(x + a * 60, y); c.lineTo(x, y); c.lineTo(x, y + d * 60); c.stroke(); } c.lineWidth = 6; c.beginPath(); c.moveTo(108, 128); c.lineTo(148, 128); c.moveTo(128, 108); c.lineTo(128, 148); c.stroke(); })}));
  mark.rotation.x = -Math.PI / 2; mark.renderOrder = 4; group.add(mark);
  // The stand of the controls: a desk with two levers, a plate with their words, a lamp.
  const [cx, cz] = RAIL.post, d = painter(), dl = painter();
  d.slab(SIDE, [1.0, 0.95, 0.42], [cx, FD + 0.475, cz], [0, 0, 0], 0.03).slab(DARK, [1.14, 0.1, 0.6], [cx, FD + 1.0, cz + 0.04], [0.28, 0, 0], 0.02).box(ORANGE, [1.02, 0.05, 0.44], [cx, FD + 0.9, cz]);
  for (const s of [-1, 1]) d.box(DARK, [0.06, 1.5, 0.06], [cx + s * 0.62, FD + 0.75, cz - 0.1]).box(DARK, [0.2, 0.05, 0.5], [cx + s * 0.62, FD + 0.025, cz - 0.1]);
  d.box(DARK, [1.3, 0.06, 0.08], [cx, FD + 1.5, cz - 0.1]);
  dl.box(0xffb060, [0.9, 0.02, 0.02], [cx, FD + 1.46, cz - 0.05]).box(0x5fd0ff, [0.5, 0.012, 0.1], [cx, FD + 1.065, cz - 0.08], [0.28, 0, 0]);
  both(d, dl, group);
  const levers = [-0.32, 0.32].map((x) => { const q = painter().cyl(STEEL, 0.018, 0.022, 0.24, [0, 0.12, 0], [0, 0, 0], 12).cyl(ORANGE, 0.045, 0.045, 0.09, [0, 0.27, 0], [0, 0, 0], 16).cyl(DARK, 0.07, 0.08, 0.04, [0, 0.01, 0], [0, 0, 0], 18), m = new THREE.Mesh(q.build(), mat); m.position.set(cx + x, FD + 1.04, cz + 0.1); group.add(m); return m; });
  return {group, bridge, trolley, grip, ropes, mark, levers};
}

export function createCrane({core, game, region, frame, root, ask}) {
  const {g} = game, A = build(root), st = {on: false, at: [P.x[0] + 8, P.top, P.z[1] - 6], n: 0, data: JSON.parse(core.crane()), clock: -9, sent: -9, v: [0, 0, 0], speed: 0};
  const hand = P.post, near = (b) => Math.hypot(b.pos[0] - hand[0], b.pos[2] - hand[2]) < 1.5 && Math.abs(b.pos[1] - FD) < 0.6;
  const word = () => st.data.load.length;
  function drop(why = null) { st.on = false; st.v = [0, 0, 0]; if (why) game.toast('Пульт отпущен', why, 3); }
  function levers() {
    const k = (c) => (g.keys.has(c) ? 1 : 0);
    return g.menuOpen ? [0, 0, 0] : [k('KeyD') - k('KeyA'), k('Space') - k('KeyV'), k('KeyS') - k('KeyW')];
  }
  /** `P` the frame's numbers of the crane [x, y, z, crates]; `b` the body on foot or null. */
  function step(dt, [x, y, z, n], b) {
    const was = st.at;
    if (y) st.at = [x, y, z];
    st.n = n; st.speed = dt > 0 ? Math.hypot(...st.at.map((q, i) => q - was[i])) / dt : 0;
    if (st.on && (!b || !near(b))) drop(b ? 'вы отошли от пульта' : null);
    if (st.on) {
      st.v = levers();
      if (g.t - st.sent > 0.12 || g.t < st.sent) { if (st.v.some(Boolean) || st.moved) ask('crane_drive', {v: st.v}); st.moved = st.v.some(Boolean); st.sent = g.t; }
    }
    if (st.on || st.speed > 0 || g.t - st.clock > 1 || g.t < st.clock) { st.clock = g.t; st.data = JSON.parse(core.crane()); }
    // The crates of the load hang where the gripper is, frame by frame.
    if (st.speed > 0) for (const q of st.data.load) { const it = region?.W.st.items?.find((i) => i.id === q.id); if (it?.loc?.at === 'place') it.loc.pos = q.pos; }
  }
  function draw() {
    const [x, y, z] = st.at;
    A.bridge.position.set(x, Y, 0); A.trolley.position.set(x, Y, z); A.grip.position.set(x, y, z);
    const top = Y + 3.4;
    for (const m of A.ropes) { const [ox, oz] = m.userData.o; m.scale.y = top - y - 1.2; m.position.set(x + ox, (top + y + 1.2) / 2, z + oz); }
    A.mark.position.set(x, FD + 0.03, z); A.mark.visible = st.on || st.speed > 0; A.mark.material.color.set(st.data.why ? 0xff5030 : 0xffc060);
    A.levers[0].rotation.set(st.v[2] * 0.4, 0, -st.v[0] * 0.4); A.levers[1].rotation.set(-st.v[1] * 0.4, 0, 0);
  }
  function gaze(b, see) {
    if (st.on) return {kind: 'crane', text: lines()[0]};
    see({kind: 'crane', text: 'E — взять пульт крана'}, [hand[0], FD + 1.1, RAIL.post[1]], 0.5, 2.4);
    return null;
  }
  function lines() {
    const d = st.data, m = (v) => v.toFixed(1).replace('.', ',');
    return [d.why ? `Кран стоит: ${d.why}` : word() ? `Кран держит ${word()} ящ., ${m(d.kg / 1000)} т · до пола ${m(d.up)} м` : `Кран · захват в ${m(d.up)} м от пола`, `WASD — вести · Space и V — вверх и вниз · E — ${word() ? 'отпустить' : 'взять'} · Y — отойти`];
  }
  function act() {
    if (!st.on) { st.on = true; st.sent = -9; return true; }
    const r = ask('crane_grip');
    st.data = JSON.parse(core.crane()); region?.W.refresh();
    if (!r.ok) game.toast('Кран', r.reason, 3); else game.toast(r.lifted ? `Захват держит ${r.lifted} ящ.` : `Груз стоит: ${r.set_down} ящ.`, r.lifted ? 'Space — вверх' : '', 2);
    return true;
  }
  /** A key while the hand is on the levers: true when it was the crane's. */
  function key(code) {
    if (!st.on) return false;
    if (code === 'KeyE') return act();
    if (code === 'KeyY') { drop(); return true; }
    return ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyV', 'KeyC'].includes(code);
  }
  return {st, step, draw, gaze, lines, act, key, drop, parts: A, get on() { return st.on; }};
}
