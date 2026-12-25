// A person whom the core leads on foot over the open ground: the repairman of
// the garage (aid.mjs), the drivers who stand by their broken trucks
// (calls.mjs). Where he is and what he does is the core's; here he is drawn
// between two of its news, on his feet, in a suit.
import {crowds, makePeople, POSES, DEAD} from '../people.mjs';
import {dist, sub, clamp} from '../game/math.mjs';
import {THREE} from './nodes/common.mjs';
import {thingMesh} from './things.mjs';

const TAU = Math.PI * 2, STRIDE = 1.42, WALK = POSES.indexOf('walk'), WORK = POSES.indexOf('work'), STAND = POSES.indexOf('stand');
const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };

/**
 * `M.pos`, `M.yaw`: where he is drawn now. `see(m, dt)`: what the core says of
 * him ({pos, yaw, act, case?}) or null; `draw(eye)` after the frame's eyes.
 */
export function makeWalker(R, name, figure = 'mechanic+suit') {
  const {g, view} = R;
  const root = new THREE.Group(); root.name = name; root.visible = false; view.scene.add(root);
  const crew = makePeople({stand: [[0, 0, 0, 'stand', figure]]}, root, {y: 0}), p = crew.list[0], M = {pos: null, yaw: 0, v: 0, case: null};
  { const crowd = crowds.at(-1), i = crowds.indexOf(crowd); if (crowd && i >= 0 && crowd.root === crew.root) crowds.splice(i, 1); } // he belongs to no place
  let read = -1, period = 0.2;
  // Nobody walks through him; one who is in him already gets out.
  R.ground?.addColliders((x0, z0, x1, z1, f) => {
    if (!M.pos || p.dead || !root.visible) return null;
    const l = f.toLocal(M.pos), b = g.body.pos;
    if (l[0] < x0 - 1 || l[0] > x1 + 1 || l[2] < z0 - 1 || l[2] > z1 + 1) return null;
    if (g.frame === f && Math.abs(l[0] - b[0]) < 0.52 && Math.abs(l[2] - b[2]) < 0.52) return null;
    return [{type: 'box', min: [l[0] - 0.22, l[1], l[2] - 0.22], max: [l[0] + 0.22, l[1] + 1.78, l[2] + 0.22], id: name}];
  });
  return {
    M, root,
    see(m, dt) {
      if (!m) { root.visible = false; M.pos = null; read = -1; p.dead = 0; return; }
      if (read !== R.stT) {
        if (read >= 0) period = clamp(R.stT - read, 0.05, 0.5);
        read = R.stT;
        const far = !M.pos || dist(M.pos, m.pos) > 5;
        M.from = far ? m.pos.slice() : M.pos.slice(); M.to = m.pos; M.yaw0 = far ? m.yaw : M.yaw; M.yaw1 = m.yaw; M.t0 = g.t; M.act = m.act;
        if (far) { M.pos = m.pos.slice(); M.yaw = m.yaw; }
        if (m.act === 'down' && !p.dead) { p.dead = DEAD.down; p.fall = 0; }
        if (m.act !== 'down') p.dead = 0;
      }
      const k = Math.min(1, (g.t - M.t0) / period), was = M.pos;
      M.pos = M.from.map((v, i) => v + (M.to[i] - v) * k); M.yaw = M.yaw0 + turnTo(M.yaw0, M.yaw1) * k;
      const go = dist(M.pos, was), v = dt > 0 ? go / dt : 0;
      M.v += (Math.min(3, v) - M.v) * Math.min(1, dt * 8);
      p.ph = (p.ph + go / STRIDE * TAU) % TAU;
      p.pose = M.v > 0.15 ? WALK : M.act === 'work' ? WORK : STAND; p.amp = p.pose === WALK ? Math.min(1, M.v / 1.2) : 0;
      root.visible = true;
      // His case hangs in his right hand on the way.
      if (m.case && !M.case) { M.case = thingMesh('diagkit'); M.case.traverse((o) => { o.userData.noCast = true; }); root.add(M.case); M.case.rotation.set(Math.PI / 2, 0, Math.PI / 2); }
      if (M.case) { M.case.visible = !!m.case && !p.dead; M.case.position.set(0.33, 0.62 + 0.012 * p.amp * Math.sin(p.ph * 2), 0.02); }
    },
    /** How he lies, for the hands that search him (folk.mjs). */
    lying: () => (p.dead && M.pos ? {feet: M.pos.slice(), to: (() => { const xz = R.geo.xz(M.pos), q = R.geo.level(xz[0], xz[1], M.yaw), v = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(q[1], q[2], q[3], q[0])); return [v.x, v.y, v.z]; })()} : null),
    draw(eye) {
      if (!root.visible) return;
      const xz = R.geo.xz(M.pos), q = R.geo.level(xz[0], xz[1], M.yaw), d = sub(M.pos, eye);
      root.position.set(d[0], d[1], d[2]); root.quaternion.set(q[1], q[2], q[3], q[0]);
      const far = Math.hypot(d[0], d[1], d[2]);
      if (far > 300) { root.visible = false; return; }
      crew.update(g.t, [0, 1.6, Math.min(70, far)]);
    },
  };
}
