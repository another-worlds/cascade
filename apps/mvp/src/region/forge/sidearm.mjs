// The pistol in the hand: what the bench made is what is drawn, aimed and
// fired (`R.st.forge.pistol`, its parts in the thing's passport). The hands
// (region/hands.mjs) hold it as any thing; the left button fires once a press,
// a coil with a crystal gathers a charge while the button is held; the right
// one brings the sights before the eye; R puts a new battery in. The bolt, its
// mark and the battery's rules are the carbine's (src/work/fight.mjs,
// crates/cascade-core/src/mvp/fight.rs) with the pistol's own numbers.
// Made weapons and loose parts are drawn by their passports wherever they lie.
import * as THREE from 'three';
import {solid, lit, once, plate, FONT} from './kit.mjs';
import {wholeOf} from './parts.mjs';
import {dressThing} from '../things.mjs';
import {holdOf, gripMatrix, restOf} from '../hands/rig.mjs';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (r, p) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(1, 1, 1));
/** From a weapon's axes (the muzzle along −z, up is y) to how the thing lies in things.mjs. */
const LIE = {
  pistol: mat([0, PI / 2, 0], [0, 0, 0]).multiply(mat([0, 0, -PI / 2], [-0.03, 0.0145, 0])).multiply(mat([0, 0, 0], [0, -0.028, 0.026])),
  carbine: mat([0, PI / 2, 0], [0, 0, 0]).multiply(mat([0, 0, PI / 2], [0.02, 0.0255, 0.06])).multiply(mat([0, 0, 0], [0, -0.024, 0.03])),
};
/** The line of the sights over the bore's zero, and how far from the eye the pistol is aimed. */
const SIGHT = 0.0585, FAR = 0.43;

export function createSidearm(R) {
  const {g} = R, data = R.data.forge, F = R.W?.fight;
  // A made weapon or a part taken off keeps its own look on a shelf and in the hand.
  const dress = (group, d) => {
    const geo = d.module?.type && wholeOf(data, d.module), u = group.userData.thing;
    if (!geo || !u?.body) return;
    u.body.geometry = once(`lie:${d.kind}:${geo.uuid}`, () => {
      const x = geo.clone();
      if (LIE[d.kind]) x.applyMatrix4(LIE[d.kind]); else x.rotateY(PI / 2);
      x.computeBoundingBox();
      if (!LIE[d.kind]) x.translate(0, -x.boundingBox.min.y, 0);
      x.computeBoundingBox(); x.computeBoundingSphere();
      return x;
    });
    u.solid = solid(); u.hi = lit(); u.body.material = u.solid;
  };
  for (const k of ['pistol', 'carbine', 'part']) dressThing(k, dress);
  if (!F?.bolt || !R.hands) return null;

  // What is on the pistol besides its parts: the flash and the count of shots.
  const extra = new THREE.Group();
  extra.name = 'sidearm'; extra.matrixAutoUpdate = false; extra.matrix.copy(LIE.pistol); extra.visible = false;
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), new THREE.MeshBasicMaterial({color: new THREE.Color(0x9fe9ff).multiplyScalar(3), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
  flash.scale.set(1, 1, 2.4);
  const left = plate(0.026, 0.0245, 156, 147);
  left.mesh.position.set(0, 0.0315, 0.0535);
  extra.add(flash, left.mesh);
  R.view.scene.add(extra);

  const S = {aim: 0, kick: 0, charge: 0, shot: -1e9, reload: 0, dry: -1e9, since: 0, id: null, battery: null, fired: 0};
  const held = () => { const h = R.hands.held?.(); return h?.kind === 'pistol' && !R.W.tool ? h : null; };
  const gun = () => R.st.forge?.pistol ?? {};
  const free = () => !g.seated && !g.anim && !g.pose;
  const battery = () => S.battery ?? R.st.forge?.pistol_battery ?? 0;

  // The two poses of the wrist: at the hip as the hands keep it, and with the
  // sights on the line of the eye.
  const T = new THREE.Matrix4(), H = new THREE.Matrix4(), ads = {w: V(0, 0, 0), q: new THREE.Quaternion()}, one = V(1, 1, 1);
  const hip = {w: V(0, 0, 0), q: new THREE.Quaternion()}, rest = {w: [0, 0, 0], q: new THREE.Quaternion()}, up = new THREE.Quaternion(), X = V(1, 0, 0);
  {
    const r = restOf('pistol');
    hip.w.set(...r.w); hip.q.copy(r.q);
    T.copy(gripMatrix('pistol')).multiply(LIE.pistol).invert();
    H.makeTranslation(0, -SIGHT, -FAR).multiply(T).decompose(ads.w, ads.q, one);
  }

  function fire(charged) {
    const h = held(), n = gun();
    if (!h || S.reload > 0) return;
    if (battery() < (charged ? n.charge_cost : n.cost)) {
      if (g.t > S.dry) { const sp = F.data?.fighter?.spares ?? 0; R.toast('Батарея пуста', sp > 0 ? 'R — перезарядка' : 'запасных батарей нет'); R.sfx('dry', {gain: 0.6}); S.dry = g.t + 0.6; }
      return;
    }
    const {eye, dir} = R.eyeDir(), r = R.act('carbine_fire', {weapon: 'pistol', dir, ...(charged ? {charged} : {})}, eye, 40, {quiet: true});
    if (!r.ok) return;
    S.battery = r.battery; S.shot = g.t; S.kick = charged ? 1.5 : 1; S.fired++;
    R.sfx('forgePistol', {gain: 0.75, k: charged ? 1 : 0});
    // From the drawn muzzle: the arms hang at the eye, drawn small.
    h.group.updateWorldMatrix(true, false);
    const p = V(0, 0.03, muzzle()).applyMatrix4(LIE.pistol).applyMatrix4(h.group.matrixWorld);
    F.bolt([eye[0] + p.x, eye[1] + p.y, eye[2] + p.z], r);
  }
  const muzzle = () => { const ps = R.st.forge?.pistol_parts, b = data.parts[ps?.barrel?.id] ?? data.parts.p_barrel; return -0.18 - b.len; };
  function reload() {
    const r = R.act('carbine_reload', {weapon: 'pistol'}, R.eyeDir().eye, 0);
    if (r.ok) { S.reload = 1e-3; S.charge = 0; R.sfx('reload', {gain: 0.6}); }
  }

  return {
    S,
    press(code) {
      // The carbine that hangs in the hand comes up at the first press.
      if ((code === 'Mouse0' || code === 'Mouse2') && !F.carbine && F.toggle && free() && !R.W.tool && R.hands.held?.()?.kind === 'carbine') return F.toggle(true);
      if (!held() || !free()) return false;
      if (code === 'Mouse0') { if (gun().hold > 0) S.charge = 1e-3; else fire(false); return true; }
      if (code === 'KeyR') { reload(); return true; }
      return false;
    },
    release(code) {
      if (code !== 'Mouse0' || !(S.charge > 0)) return;
      const full = S.charge >= gun().hold;
      S.charge = 0; fire(full);
    },
    step(dt) {
      const h = held();
      if (!h) { if (extra.visible) { extra.visible = false; R.view.scene.add(extra); } S.id = null; S.battery = null; S.charge = 0; S.aim = 0; holdOf('pistol').rest = null; return; }
      if (S.id !== h.id) { S.id = h.id; S.since = g.t; S.battery = null; }
      if (extra.parent !== h.group) h.group.add(extra);
      extra.visible = true;
      // The core's count catches up with the shots of this hand.
      if (S.battery != null && R.stT > S.shot + 0.05) S.battery = null;
      const n = gun(), ok = free() && S.reload === 0 && !R.hands.busy;
      S.aim += Math.max(-dt * 6, Math.min(dt * 6, (ok && g.keys.has('Mouse2') ? 1 : 0) - S.aim));
      S.kick = Math.max(0, S.kick - dt * 7);
      if (S.charge > 0) { const was = S.charge; S.charge = Math.min(n.hold, S.charge + dt); if (S.charge >= n.hold && was < n.hold) R.sfx('forgeFine', {gain: 0.3}); }
      if (S.reload > 0) { S.reload += dt; if (!F.data?.fighter?.reload_until && S.reload > 0.3) { S.reload = 0; R.sfx('reloadDone', {gain: 0.55}); } }
      // The wrist between its two poses; a shot throws the muzzle up, a reload turns the grip to the eye.
      const a = S.aim * S.aim * (3 - 2 * S.aim), k = S.kick * S.kick, d = S.reload > 0 ? Math.sin(Math.min(1, S.reload / (n.reload ?? 1.1)) * PI) : 0;
      const w = hip.w.clone().lerp(ads.w, a);
      rest.w[0] = w.x - 0.05 * d; rest.w[1] = w.y + 0.012 * k + 0.05 * d; rest.w[2] = w.z + 0.045 * k + 0.03 * d;
      rest.q.copy(hip.q).slerp(ads.q, a).premultiply(up.setFromAxisAngle(X, 0.16 * k + 0.7 * d));
      holdOf('pistol').rest = rest;
      const m = muzzle() - 0.012;
      flash.position.set(0, 0.03, m);
      const c = n.hold > 0 ? S.charge / n.hold : 0, on = g.t - S.shot < 0.05;
      flash.visible = on || c > 0.03; flash.scale.setScalar(on ? 1 : 0.25 + 0.55 * c); flash.scale.z *= on ? 2.4 : 1;
      flash.material.color.setHex(on && !c ? 0x9fe9ff : 0xb48cff).multiplyScalar(on ? 3 : 1.6);
      const shots = Math.floor(battery() / Math.max(1, n.cost ?? 2)), re = S.reload > 0;
      left.draw(re ? 'r' : `${shots}`, (x, W, H2) => { x.fillStyle = '#071218'; x.fillRect(0, 0, W, H2); x.fillStyle = re ? '#ffb53d' : shots > 2 ? '#7fe4ff' : '#ff7a5e'; x.font = `800 104px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(re ? '··' : String(shots), W / 2, H2 / 2 + 6); });
    },
    prompt() {
      if (!held() || !free()) return null;
      const n = gun();
      if (S.charge > 0.05) return [S.charge >= n.hold ? 'Отпустите — заряженный выстрел' : 'Катушка копит заряд', R.squares(Math.min(1, S.charge / n.hold))];
      if (g.t - S.since < 5 && S.fired === 0) return [`${held().data?.name ?? 'Пистолет'}: выстрелов ${Math.floor(battery() / Math.max(1, n.cost ?? 2))}`, 'ЛКМ — огонь · ПКМ — прицел · R — перезарядка'];
      return null;
    },
    voices(A) { if (S.charge > 0 && gun().hold > 0) A.forgeDriver = {gain: 0.06, k: Math.min(1, S.charge / gun().hold)}; },
  };
}
