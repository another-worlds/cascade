// The wheel that is changed at the roadside: the core keeps the three jobs
// (squads/convoy.rs), here the broken wheel comes off and lies in the dust,
// the spare leans on the truck's side, then sits on the hub.
import * as THREE from 'three';
import {add, sub, qrot} from '../../game/math.mjs';
import {solids, sideMaterial} from './people.mjs';

/** A wheel, its axle along x, the outer face to +x. */
function wheelShape(r, w) {
  const tyre = new THREE.LatheGeometry([[0.60, 0.5], [0.70, 0.5], [0.93, 0.44], [0.985, 0.34], [1, 0.2], [1, -0.2], [0.985, -0.34], [0.93, -0.44], [0.70, -0.5], [0.60, -0.5]].map(([a, b]) => new THREE.Vector2(a * r, b * w)), 40).rotateZ(-Math.PI / 2);
  const cyl = (a, b, len, x, k = 32) => new THREE.CylinderGeometry(b, a, len, k).rotateZ(-Math.PI / 2).translate(x, 0, 0);
  const list = [[tyre, '#23262a', 0, 0.86, 0], [cyl(0.62 * r, 0.62 * r, w * 0.72, 0), '#8f979d', 0, 0.42, 0.35], [cyl(0.30 * r, 0.26 * r, w * 0.16, w * 0.42), '#e0ddd5', 0, 0.45, 0.15], [cyl(0.12 * r, 0.12 * r, w * 0.1, w * 0.53), '#f2b52a', 0, 0.45, 0.1]];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; list.push([cyl(0.05 * r, 0.05 * r, w * 0.08, w * 0.40, 6).translate(0, Math.cos(a) * 0.45 * r, Math.sin(a) * 0.45 * r), '#2a2e33', 0, 0.4, 0.5]); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, b = new THREE.BoxGeometry(w * 0.92, 0.035, 0.05).translate(0, r + 0.004, 0).rotateX(a); list.push([b, '#1c1f22', 0, 0.9, 0]); }
  return solids(list);
}

export function createWheel(R) {
  const {view} = R, def = R.data.vehicles.truck, r = def.radius, W = 0.42, at = def.wheels[1];
  const geo = wheelShape(r, W), mat = sideMaterial();
  const broken = new THREE.Mesh(geo, mat), spare = new THREE.Mesh(geo, mat);
  broken.name = 'wheel-broken'; spare.name = 'wheel-spare';
  const jack = new THREE.Mesh(solids([
    [new THREE.BoxGeometry(0.34, 0.05, 0.26).translate(0, 0.025, 0), '#33393f', 0, 0.5, 0.4], [new THREE.CylinderGeometry(0.05, 0.06, 0.34, 18).translate(0, 0.2, 0), '#e8752a', 0, 0.45, 0.2],
    [new THREE.CylinderGeometry(0.032, 0.032, 0.22, 16).translate(0, 0.45, 0), '#c6cace', 0, 0.3, 0.7], [new THREE.BoxGeometry(0.16, 0.03, 0.12).translate(0, 0.57, 0), '#33393f', 0, 0.5, 0.4],
    [new THREE.CylinderGeometry(0.014, 0.014, 0.5, 10).rotateX(1.15).translate(0, 0.17, 0.27), '#33393f', 0, 0.5, 0.4]]), mat);
  jack.name = 'wheel-jack';
  for (const m of [broken, spare, jack]) { m.visible = false; m.castShadow = m.receiveShadow = true; view.scene.add(m); }
  // The tool box on the armoured car's side: it hangs there while the convoy runs.
  const box = new THREE.Group(), lid = new THREE.Group();
  const face = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#e8752a'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#f4efe6'; x.fillRect(0, 34, 512, 10); x.fillRect(0, 212, 512, 10);
    x.font = '700 66px "Exo 2", "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ИНСТРУМЕНТ', 256, 130, 470);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({map: t, roughness: 0.45, metalness: 0.1});
  })();
  const shell = new THREE.Mesh(solids([
    [new THREE.BoxGeometry(0.03, 0.30, 0.60).translate(-0.105, 0.0, 0), '#c85f1e', 0, 0.45, 0.1], [new THREE.BoxGeometry(0.24, 0.03, 0.60).translate(0, -0.135, 0), '#c85f1e', 0, 0.45, 0.1],
    [new THREE.BoxGeometry(0.24, 0.30, 0.03).translate(0, 0, 0.285), '#e8752a', 0, 0.45, 0.1], [new THREE.BoxGeometry(0.24, 0.30, 0.03).translate(0, 0, -0.285), '#e8752a', 0, 0.45, 0.1],
    [new THREE.BoxGeometry(0.02, 0.30, 0.60).translate(0.11, 0, 0), '#e8752a', 0, 0.45, 0.1], [new THREE.BoxGeometry(0.05, 0.05, 0.68).translate(-0.12, 0.09, 0), '#33393f', 0, 0.5, 0.4], [new THREE.BoxGeometry(0.05, 0.05, 0.68).translate(-0.12, -0.10, 0), '#33393f', 0, 0.5, 0.4],
    [new THREE.BoxGeometry(0.19, 0.02, 0.53).translate(0, 0.02, 0), '#23262a', 0, 0.9, 0]]), mat);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.30).rotateY(Math.PI / 2).translate(0.1215, 0, 0), face);
  const cover = new THREE.Mesh(solids([[new THREE.BoxGeometry(0.25, 0.028, 0.61).translate(0.12, 0.014, 0), '#e8752a', 0, 0.45, 0.1], [new THREE.BoxGeometry(0.03, 0.035, 0.16).translate(0.25, 0.012, 0), '#33393f', 0, 0.5, 0.4]]), mat);
  const tools = new THREE.Mesh(solids([
    [new THREE.CylinderGeometry(0.016, 0.016, 0.42, 12).rotateX(Math.PI / 2).translate(0.03, 0.055, 0), '#c6cace', 0, 0.3, 0.7], [new THREE.CylinderGeometry(0.036, 0.036, 0.05, 6).rotateX(Math.PI / 2).translate(0.03, 0.055, 0.21), '#c6cace', 0, 0.3, 0.7],
    [new THREE.BoxGeometry(0.07, 0.07, 0.30).translate(-0.05, 0.06, -0.03), '#33393f', 0, 0.5, 0.4]]), mat);
  lid.position.set(-0.12, 0.15, 0); lid.add(cover);
  box.add(shell, front, lid, tools); box.name = 'tool-box'; box.visible = false; view.scene.add(box);
  let open = 0, carrier = null;
  const P = {broken: null, spare: null, jack: null};
  let truck = null, hidden = null, until = 0;
  const Q = new THREE.Quaternion(), E = new THREE.Euler();

  /** A place in the truck's own metres → a system point and a turn, fixed on the ground from now on. */
  function lay(c, local, e, order = 'YXZ') {
    const p = add(c.pos, qrot(c.q, local));
    Q.set(c.q[1], c.q[2], c.q[3], c.q[0]);
    return {p, q: Q.clone().multiply(new THREE.Quaternion().setFromEuler(E.set(e[0], e[1], e[2], order)))};
  }
  /** On the ground: the truck's metres, but the height of the moon there. */
  function ground(c, x, z, above, e) {
    const o = lay(c, [x, 0, z], e), [gx, gz] = R.geo.xz(o.p);
    o.p = R.geo.point(gx, gz, above);
    return o;
  }
  const hide = (c, on) => { const w = c?.m.wheels[1]; if (w) w.pivot.scale.setScalar(on ? 0.0001 : 1); };

  function step(dt) {
    const S = R.st.squads?.convoy, mend = S?.mend;
    carrier = S?.phase && S.phase !== 'home' ? R.vehicles.byId('v_apc1') : null;
    const want = mend?.kit ? 1 : 0;
    open += Math.max(-dt * 2.2, Math.min(dt * 2.2, want - open));
    if (mend) {
      const id = S.trucks.find((t) => t.hurt)?.car, c = id && R.vehicles.byId(id);
      if (!c) return;
      if (truck !== c) {
        if (hidden) { hide(hidden, false); hidden = null; }
        truck = c; P.broken = null;
        // The driver has put the spare and the jack out.
        P.spare = ground(c, at[0] + 0.62, at[1] - 1.55, r * 0.97, [0, 0, 0.24]);
        P.jack = ground(c, at[0] - 0.10, at[1] + 0.95, 0, [0, 0.4, 0]);
      }
      until = R.g.t + 90;
      if (mend.job >= 1 && !P.broken) P.broken = ground(c, at[0] + 1.35, at[1] + 1.35, W * 0.5, [0, 0, Math.PI / 2]);
      if (mend.job >= 1 && !hidden) { hide(c, true); hidden = c; }
      if (mend.job >= 2) P.spare = lay(c, [at[0], r + (c.travel?.[1] ?? 0), at[1]], [0, 0, 0]);
    } else if (truck) {
      // Done: the truck stands on its own wheel again; the old one stays in the dust.
      if (hidden) { hide(hidden, false); hidden = null; }
      P.spare = null;
      if (truck.v > 0.5) P.jack = null;
      if (R.g.t > until) { P.broken = null; P.jack = null; truck = null; }
    }
  }
  const show = (m, o, eye) => { m.visible = !!o; if (o) { const q = sub(o.p, eye); m.position.set(q[0], q[1], q[2]); m.quaternion.copy(o.q); } };
  return {
    step, job() {},
    draw(eye) {
      box.visible = !!carrier && carrier.d < 260;
      if (box.visible) {
        const c = carrier, p = sub(add(c.pos, qrot(c.q, [R.data.vehicles.apc.wid / 2 + 0.14, 1.12, -0.5])), eye);
        box.position.set(p[0], p[1], p[2]); box.quaternion.set(c.q[1], c.q[2], c.q[3], c.q[0]);
        lid.rotation.z = open * 1.75; tools.visible = open < 0.5;
      }
      show(broken, P.broken, eye); show(spare, P.spare, eye); show(jack, P.jack, eye);
    },
  };
}
