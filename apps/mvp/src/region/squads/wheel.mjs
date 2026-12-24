// What stands round the wheel that is changed at the roadside: the tool box on
// the armoured car, the old wheel in the dust. The core keeps the jobs
// (squads/convoy.rs), the hands do them (forge/repair.mjs) and draw both
// wheels meanwhile (nodes/tire.mjs). The jack is squads/jack.mjs.
import * as THREE from 'three';
import {add, sub, qrot, qunrot} from '../../game/math.mjs';
import {loosePart} from '../vehicle-models.mjs';
import {wound} from '../nodes/tire.mjs';
import {solids, sideMaterial} from './people.mjs';

export function createWheel(R) {
  const {view} = R, def = R.data.vehicles.truck, r = def.radius, W = 0.42;
  const mat = sideMaterial();
  /** The truck's own wheel as a thing of its own. */
  const CASE = 'convoy/wheel', loose = () => loosePart('truck', 'cargo', ['spin_1', 'squash_1']), broken = wound(loose(), Math.PI / 2);
  broken.name = 'wheel-broken'; broken.scale.y = 0.84;
  broken.visible = false; broken.castShadow = broken.receiveShadow = true; view.scene.add(broken);
  // The tool box on the armoured car's side: it hangs there while the convoy runs.
  const box = new THREE.Group(), lid = new THREE.Group(), flap = new THREE.Group(), BOX = [R.data.vehicles.apc.wid / 2 + 0.13, 1.36, 0.35];
  const face = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const x = c.getContext('2d', {willReadFrequently: true});
    x.fillStyle = '#e8752a'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#f4efe6'; x.fillRect(0, 34, 512, 10); x.fillRect(0, 212, 512, 10);
    x.font = '700 66px "Exo 2", "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ИНСТРУМЕНТ', 256, 130, 470);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({map: t, roughness: 0.45, metalness: 0.1});
  })();
  const shell = new THREE.Mesh(solids([
    [new THREE.BoxGeometry(0.03, 0.30, 0.60).translate(-0.105, 0.0, 0), '#c85f1e', 0, 0.45, 0.1], [new THREE.BoxGeometry(0.24, 0.03, 0.60).translate(0, -0.135, 0), '#c85f1e', 0, 0.45, 0.1],
    [new THREE.BoxGeometry(0.24, 0.30, 0.03).translate(0, 0, 0.285), '#e8752a', 0, 0.45, 0.1], [new THREE.BoxGeometry(0.24, 0.30, 0.03).translate(0, 0, -0.285), '#e8752a', 0, 0.45, 0.1],
    [new THREE.BoxGeometry(0.05, 0.05, 0.68).translate(-0.12, 0.09, 0), '#33393f', 0, 0.5, 0.4], [new THREE.BoxGeometry(0.05, 0.05, 0.68).translate(-0.12, -0.10, 0), '#33393f', 0, 0.5, 0.4],
    [new THREE.BoxGeometry(0.19, 0.006, 0.53).translate(0, -0.119, 0), '#23262a', 0, 0.9, 0]]), mat);
  // The front folds down on its lower edge, the lid up: the jack lies between them, along the car.
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.30).rotateY(Math.PI / 2).translate(0.0115, 0.15, 0), face), wall = new THREE.Mesh(solids([[new THREE.BoxGeometry(0.02, 0.30, 0.60).translate(0, 0.15, 0), '#e8752a', 0, 0.45, 0.1]]), mat);
  const cover = new THREE.Mesh(solids([[new THREE.BoxGeometry(0.25, 0.028, 0.61).translate(0.12, 0.014, 0), '#e8752a', 0, 0.45, 0.1], [new THREE.BoxGeometry(0.03, 0.035, 0.16).translate(0.25, 0.012, 0), '#33393f', 0, 0.5, 0.4]]), mat);
  const tools = new THREE.Mesh(solids([
    [new THREE.CylinderGeometry(0.014, 0.014, 0.42, 12).rotateX(Math.PI / 2).translate(0.06, -0.016, 0), '#c6cace', 0, 0.3, 0.7], [new THREE.CylinderGeometry(0.03, 0.03, 0.05, 6).rotateX(Math.PI / 2).translate(0.06, -0.016, 0.21), '#c6cace', 0, 0.3, 0.7]]), mat);
  // The key hangs under the lid until the hand has it.
  lid.position.set(-0.12, 0.15, 0); lid.add(cover, tools); flap.position.set(0.11, -0.15, 0); flap.add(wall, front);
  box.add(shell, flap, lid); box.name = 'tool-box'; box.visible = false; view.scene.add(box);
  let open = 0, carrier = null;
  const P = {broken: null}, frame = {get q() { return carrier.q; }, toSys: (p) => add(carrier.pos, qrot(carrier.q, p)), toLocal: (p) => qunrot(carrier.q, sub(p, carrier.pos))};
  let truck = null, hidden = null, until = 0;
  const Q = new THREE.Quaternion(), E = new THREE.Euler();

  /** A place in the truck's own metres → a system point and a turn, fixed on the ground from now on. */
  function lay(c, local, e, order = 'YXZ') {
    const p = add(c.pos, qrot(c.q, local));
    Q.set(c.q[1], c.q[2], c.q[3], c.q[0]);
    return {p, q: Q.clone().multiply(new THREE.Quaternion().setFromEuler(E.set(e[0], e[1], e[2], order)))};
  }
  /** On the ground: the truck's metres, but the height of the moon there. */
  function ground(c, x, z, above = 0, e = [0, 0, 0]) {
    const o = lay(c, [x, 0, z], e), [gx, gz] = R.geo.xz(o.p);
    o.p = R.geo.point(gx, gz, above);
    return o;
  }
  const hide = (c, on) => { const w = c?.m.wheels[1]; if (w) w.pivot.scale.setScalar(on ? 0.0001 : 1); };

  function step(dt) {
    const S = R.st.squads?.convoy, mend = S?.mend;
    carrier = S?.phase && S.phase !== 'home' ? R.vehicles.byId('v_apc1') : null;
    // Open while one works with what is in it, and for the jack that comes back.
    const want = mend?.kit || (S?.jack?.at === 'hand' && S.phase === 'on') ? 1 : 0;
    open += Math.max(-dt * 2.2, Math.min(dt * 2.2, want - open));
    if (mend) {
      const id = S.trucks.find((t) => t.hurt)?.car, c = id && R.vehicles.byId(id);
      if (!c) return;
      if (truck !== c) {
        if (hidden) { hide(hidden, false); hidden = null; }
        truck = c; P.broken = null;
      }
      until = R.g.t + 90;
      // While the hands draw them the truck's own wheel steps aside; the old one is kept where it fell.
      const rep = R.forge?.repair, x = rep?.cases.get(CASE), away = !!x || mend.job >= 2;
      if (x && mend.job >= 2 && !P.broken && x.S.k[1] > 0.999) P.broken = rep.placed(CASE, x.rig.fallen);
      if (x) x.S.gone = !!P.broken;
      if (away !== !!hidden) { hide(c, away); hidden = away ? c : null; }
    } else if (truck) {
      // Done: the truck stands on its own wheel again; the old one stays in the dust.
      if (hidden) { hide(hidden, false); hidden = null; }
      if (R.g.t > until) { P.broken = null; truck = null; }
    }
  }
  const show = (m, o, eye) => { m.visible = !!o; if (o) { const q = sub(o.p, eye); m.position.set(q[0], q[1], q[2]); m.quaternion.copy(o.q); } };
  return {
    step, CASE, BOX, ground,
    /** The armoured car as a frame for what lies in the box, or null; how far the box is open. */
    get frame() { return carrier ? frame : null; }, get open() { return open; },
    /** What the mechanism asks of the truck: its wheel and the size of it. */
    more: {radius: r, half: W / 2, wheel: loose},
    draw(eye) {
      box.visible = !!carrier && carrier.d < 260;
      if (box.visible) {
        const c = carrier, p = sub(frame.toSys(BOX), eye);
        box.position.set(p[0], p[1], p[2]); box.quaternion.set(c.q[1], c.q[2], c.q[3], c.q[0]);
        lid.rotation.z = open * 1.75; flap.rotation.z = -open * 1.83; tools.visible = !R.st.squads?.convoy?.mend?.kit;
      }
      show(broken, P.broken, eye);
    },
  };
}
