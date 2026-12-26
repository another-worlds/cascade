// The weapon that the bench gave, in the hands: the same parts as on the mat,
// the muzzle where its own barrel ends, the cell that slides out on a reload,
// the shot, the charge and the scope by its own numbers (`R.st.forge.gun`).
// The carbine's page (src/work/fight.mjs) keeps the hands, the aim and the
// trigger. One without a passport is drawn by the factory's parts, the same
// that lie on the ground, fold and come apart (region/gunkit).
import * as THREE from 'three';
import {Kit, P, solid, once, tubeDark} from './kit.mjs';
import {partGeo, seatOf, wholeGeo, COUNTER, counterLeaf} from './parts.mjs';

export function createGun(R) {
  const {g} = R, data = R.data.forge, F = R.W?.fight, cb = F?.model;
  if (!cb?.group || !cb.old) return null;
  const root = new THREE.Group(), body = new THREE.Mesh(once('gun:none', () => new Kit().box([-0.001, -0.001, -0.001], [0.001, 0.001, 0.001], P.dark, 0).merge()), solid()), cell = new THREE.Mesh(body.geometry, solid());
  root.name = 'own-weapon';
  root.userData.noCast = true;
  root.add(body, cell); root.visible = false;
  for (const m of [body, cell]) m.renderOrder = 4;
  cb.group.add(root);
  // The mouth of the coil glows while it gathers the charge.
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(0xb48cff).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
  glow.renderOrder = 5; root.add(glow);
  const lamp = new THREE.PointLight(0xa884ff, 0, 1.6, 2); root.add(lamp);
  // The scope's own view: a dark tube round a clear middle with thin marks.
  // All of it is of the transparent list, which is drawn after the solid one:
  // else a lit sign or a glass behind the tube would shine through it.
  const scope = new THREE.Group(); scope.visible = false; scope.name = 'scope';
  {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.078, 0.6, 72), tubeDark());
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.0745, 0.0785, 72), new THREE.MeshBasicMaterial({color: 0x20282e, transparent: true, toneMapped: false, depthTest: false, depthWrite: false}));
    const k = new THREE.MeshBasicMaterial({color: 0xd8f4ff, transparent: true, opacity: 0.85, toneMapped: false, depthTest: false}), red = new THREE.MeshBasicMaterial({color: 0xff4a30, transparent: true, toneMapped: false, depthTest: false});
    const bar = (w, h, x, y, m = k) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, 0.0005); return q; };
    scope.add(ring, rim, bar(0.05, 0.0004, -0.045, 0), bar(0.05, 0.0004, 0.045, 0), bar(0.0004, 0.05, 0, -0.045), bar(0.009, 0.0004, 0, -0.012), bar(0.006, 0.0004, 0, -0.022), bar(0.0011, 0.0011, 0, 0, red));
    scope.traverse((o) => { o.renderOrder = o === ring ? 60 : 61; o.frustumCulled = false; });
    scope.position.set(0, 0, -0.16);
    R.view.scene.add(scope);
  }
  // The counter: a thin screen that opens from the side of the body toward the
  // eyes when the weapon is up, and shuts into its seat when it is put away or
  // folded (region/gunkit/fold.mjs draws it then, the leaf goes along).
  const leaf = new THREE.Mesh(counterLeaf(), solid()), lcd = cb.screen;
  leaf.position.set(...COUNTER.at); leaf.add(lcd); leaf.name = 'counter';
  lcd.position.set(-0.0032, 0, -COUNTER.w / 2 - 0.0002); lcd.rotation.set(0, -Math.PI / 2, 0);
  for (const m of [leaf, lcd]) { m.renderOrder = 4; m.userData.noCast = true; }
  root.add(leaf);
  let open = 0;
  function counter(dt) {
    const A = R.gunkit?.fold?.A, host = A?.J && A.kind === 'carbine' ? A.J.root : root;
    if (leaf.parent !== host) host.add(leaf);
    open = Math.max(0, Math.min(1, open + (host === root && F.draw > 0.8 ? dt : -dt) / 0.2));
    leaf.rotation.y = COUNTER.open * open * open * (3 - 2 * open); lcd.material.color.setScalar(0.04 + 0.96 * open);
  }
  const factory = Object.fromEntries(Object.entries(data.weapons.carbine.factory).map(([s, id]) => [s, {id}]));
  let shown = null, cellY = 0, bore = -0.77, x3 = false;
  function sync() {
    const s = R.st.forge ?? {}, parts = s.gun_parts ?? factory, gun = s.gun ?? {};
    F.cost = gun.cost ?? 1; F.climb = gun.climb ?? 2.6; F.hold = gun.hold ?? 0; F.zoom = gun.zoom > 1.5 ? gun.zoom : 1;
    const key = JSON.stringify(parts);
    if (key === shown) return;
    shown = key;
    const slots = data.weapons.carbine.slots.map((q) => q.slot), ps = slots.map((q) => ({slot: q, ...(parts[q] ?? {})})).filter((p) => p.id);
    const on = ps.length > 0;
    root.visible = on;
    for (const o of cb.old) o.visible = !on;
    cb.battery.visible = !on;
    if (!on) { F.muzzle = null; cb.flash.position.z = -0.77; return; }
    const own = new Set(ps.filter((p) => p.own).map((p) => p.id)), rest = ps.filter((p) => p.slot !== 'cell').map((p) => p.id), c = ps.find((p) => p.slot === 'cell');
    body.geometry = wholeGeo(data, rest, own);
    cell.visible = !!c;
    if (c) { const at = seatOf(data, rest, c.id); cell.geometry = partGeo(c.id, data.parts[c.id], {own: !!c.own}); cell.position.set(...at); cellY = at[1]; }
    bore = body.geometry.boundingBox.min.z;
    cb.flash.position.z = bore - 0.02; F.muzzle = [0, 0.03, bore - 0.01];
    glow.position.set(0, 0.03, bore + 0.01); lamp.position.set(0, 0.06, bore + 0.05);
    x3 = !!ps.find((p) => p.slot === 'sight' && data.parts[p.id].shape === 'scope');
    // The hood of the parts is open: the dot stands in it without a pane.
    cb.dot[0].visible = false; cb.dot[1].visible = !x3;
  }
  return {
    step(dt) {
      sync(); counter(dt);
      if (!root.visible) return;
      const k = F.hold > 0 ? Math.min(1, (F.charge ?? 0) / F.hold) : 0, rl = F.reloadAnim > 0 ? Math.sin(Math.min(1, F.reloadAnim / (R.st.forge?.gun?.reload ?? 1.6)) * Math.PI) : 0;
      cell.position.y = cellY - rl * 0.17; cell.rotation.x = rl * 0.25;
      glow.material.opacity = k * 0.85; glow.scale.setScalar(0.4 + 1.5 * k); lamp.intensity = k * 0.5;
      if (k >= 1 && !F.full) R.sfx('forgeFine', {gain: 0.35});
      F.full = k >= 1;
    },
    draw(eye, q) {
      const v = root.visible && x3 && F.aim > 0.86 && F.draw > 0.95 && !g.seated;
      if (v !== scope.visible) scope.visible = v;
      if (!v) return;
      cb.group.visible = false;
      // The tube keeps its size in the view whatever the zoom is.
      const z = Math.tan(R.view.camera.fov * Math.PI / 360) / Math.tan(14.4 * Math.PI / 180);
      scope.scale.setScalar(1); scope.quaternion.copy(q); scope.position.set(0, 0, -0.32 / z).applyQuaternion(q);
    },
    prompt() { return F.carbine && F.hold > 0 && F.charge > 0.05 ? [F.charge >= F.hold ? 'Отпустите — заряженный выстрел' : 'Катушка копит заряд', R.squares(Math.min(1, F.charge / F.hold))] : null; },
    voices(T) { if (F.carbine && F.charge > 0 && F.hold > 0) T.forgeDriver = {gain: 0.07, k: Math.min(1, F.charge / F.hold)}; },
  };
}
