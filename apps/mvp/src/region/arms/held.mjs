// The shotgun, the submachine gun and the rifle in the hands: what the bench
// made or the rack gave is what is drawn, aimed and fired (`R.st.arms.guns`,
// numbers of the core). The right hand has the grip, the left one works: it
// slides the shotgun's fore-end after every shot, holds the front grip of the
// submachine gun, lies under the rifle's coil, and on a reload takes the
// empty cell out and brings a full one. The climb of a shot is always the
// same and goes back by itself, so it can be learnt.
import * as THREE from 'three';
import {Kit, solid, plate, once, FONT, tubeDark} from '../forge/kit.mjs';
import {partGeo, seatOf, wholeGeo} from '../forge/parts.mjs';
import {PUMP, foreEnd} from '../forge/long.mjs';
import {holdOf, grip, handQ, PALM_Y} from '../hands/rig.mjs';
import {LONG, LIE, inFist} from './shapes.mjs';
import {glowSprite} from '../../outpost.mjs';
import {createClimb} from '../../game/climb.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const euler = (p, y, r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, r, 'YXZ'));
/** Height of the line of sight over a weapon's zero, by its sight. */
const SIGHT = {sight_std: 0.128, sight_x3: 0.128, r_scope: 0.134}, BARE = 0.0862;
/**
 * How each one lies in the hands, in metres of the eyes' frame: `hip` place and
 * turn, `far` from the eye to the grip in the aim, `left`: what the left hand
 * holds (weapon's axes) and how it is turned, near the line of the forearm
 * so the wrist hardly bends (`cup`: a hand under a tube is half open), `back`
 * and `up` of a shot.
 */
const KIND = {
  shotgun: {hip: [[0.155, -0.172, -0.255], [0.0, 0.075, -0.05]], far: 0.25, left: {p: [0, -0.016, -0.402], R: 0.0375, f: [0.66, 0.34, -0.67], b: [0.34, -0.92, -0.14], cup: 0.05}, back: 0.075, up: 0.16, sound: 'armShotgun', bolt: {r: 0.34, l: 0.42, glow: 0.42, c: 0xffc27a}, flash: 1.9},
  smg: {hip: [[0.135, -0.158, -0.285], [0.01, 0.07, -0.05]], far: 0.27, left: {p: [0, -0.046, -0.281], R: 0.0185, f: [0.46, 0.20, -0.86], b: [-0.88, 0.05, -0.46]}, back: 0.016, up: 0.028, sound: 'armSmg', bolt: {r: 0.42, l: 0.6, glow: 0.5, c: 0xffe27a}, flash: 0.9},
  rifle: {hip: [[0.150, -0.176, -0.225], [0.02, 0.085, -0.07]], far: 0.23, left: {p: [0, -0.010, -0.385], R: 0.031, f: [0.66, 0.30, -0.69], b: [0.30, -0.94, -0.13], cup: 0.045}, back: 0.095, up: 0.13, sound: 'armRifle', bolt: {r: 0.75, l: 3.4, glow: 1.15, c: 0xb9a4ff}, flash: 2.3},
};
const KEYS = {
  shotgun: 'ЛКМ — выстрел · ПКМ — прицел · R — ячейка',
  smg: 'держать ЛКМ — очередь · R — ячейка · F — сложить',
  rifle: 'держать ЛКМ — заряд, отпустить — выстрел · ПКМ — прицел',
};
const HAND = V(0, 0, 0);

/** A dark tube round a clear middle with thin marks; `marks(bar, dot)` draws them. */
function makeScope(name, marks) {
  const scope = new THREE.Group(); scope.visible = false; scope.name = name;
  const M = (color, opacity = 1) => new THREE.MeshBasicMaterial({color, transparent: true, opacity, toneMapped: false, depthTest: false, depthWrite: false});
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.078, 0.6, 96), tubeDark()), rim = new THREE.Mesh(new THREE.RingGeometry(0.0745, 0.0785, 96), M(0x1c242a)), hair = new THREE.Mesh(new THREE.RingGeometry(0.0738, 0.0745, 96), M(0x6fa8d6, 0.7));
  const k = M(0xeaf7ff, 0.92), red = M(0xff4a30);
  const bar = (w, h, x, y, m = k) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, 0.0005); scope.add(q); return q; };
  scope.add(ring, rim, hair); marks(bar, red);
  scope.traverse((o) => { o.renderOrder = o === ring ? 60 : 61; o.frustumCulled = false; });
  return scope;
}

export function createHeld(R) {
  const {g} = R, data = R.data.forge, F = R.W?.fight, ctx = R.hands.ctx;
  // ---- one set of meshes for whichever is in the hand
  const root = new THREE.Group(); root.name = 'arms:own'; root.matrixAutoUpdate = false; root.visible = false;
  const none = once('arms:none', () => new Kit().box([-0.001, -0.001, -0.001], [0.001, 0.001, 0.001], {c: 0x101010}, 0).merge());
  const body = new THREE.Mesh(none, solid()), cell = new THREE.Mesh(none, solid()), fore = new THREE.Mesh(once('arms:fore', () => { const K = new Kit(); foreEnd(K); return K.merge(); }), solid());
  const flash = glowSprite(new THREE.Color(0xffffff), 0.12, 0.92);
  const hot = new THREE.Mesh(new THREE.CylinderGeometry(0.0232, 0.0232, 0.15, 24, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.26, 0.05).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
  const lamp = new THREE.PointLight(0xffd9a0, 0, 9, 2); lamp.name = 'arms-flash'; lamp.userData.air = {unseen: true}; R.view.scene.add(lamp); // it lights, but does not glow in the air (game/air.mjs)
  const count = plate(0.034, 0.0215, 204, 129);
  root.add(body, cell, fore, flash, hot, count.mesh);
  R.view.scene.add(root);
  // The rifle's own scope and the plain tube of the big sight.
  const far = makeScope('arms:scope6', (bar, red) => {
    for (const s of [-1, 1]) { bar(0.036, 0.0005, s * 0.053, 0); bar(0.0005, 0.036, 0, s * 0.053); bar(0.022, 0.00022, s * 0.0215, 0); bar(0.00022, 0.022, 0, s * 0.0215); for (let i = 1; i < 4; i++) { bar(0.0003, 0.0034, s * i * 0.0085, 0); bar(0.0034, 0.0003, 0, s * i * 0.0085); } }
    bar(0.0009, 0.0009, 0, 0, red);
  });
  const near = makeScope('arms:scope3', (bar, red) => { for (const s of [-1, 1]) bar(0.05, 0.0004, s * 0.045, 0); bar(0.0004, 0.05, 0, -0.045); bar(0.009, 0.0004, 0, -0.012); bar(0.006, 0.0004, 0, -0.022); bar(0.0011, 0.0011, 0, 0, red); });
  R.view.scene.add(far, near);
  // What the glass knows of whom it is on: metres, how fast he goes, and who he is if he says so.
  const facts = plate(0.042, 0.021, 336, 168); facts.mesh.visible = false; facts.mesh.frustumCulled = false; facts.mesh.renderOrder = 62;
  Object.assign(facts.mesh.material, {transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false});
  let seekT = -1, on = null;
  /** Who is on the line of the eyes; ten times a second at most. */
  function find() { if (Math.abs(g.t - seekT) > 0.1) { seekT = g.t; const {eye, dir} = R.eyeDir(); on = R.squads?.seek?.(eye, dir, R.game.frameUp(g.frame)) ?? null; } return on; }
  /** On the glass of the scope, or, smaller, low in the window of the open sight. */
  const LOW = {far: [0.0315, -0.040, 0.0006, 1], open: [0.0078, 0.1088, -0.088, 0.62]};
  function glass(scope, [px, py, pz, k]) {
    if (facts.mesh.parent !== scope) { scope.add(facts.mesh); facts.mesh.position.set(px, py, pz); facts.mesh.scale.setScalar(k); }
    find();
    const m = on ? Math.round(on.dist) : 0, v = on ? Math.round(on.v) : 0;
    facts.draw(on ? `${m}|${v}|${on.name}` : '-', (x, w, h) => {
      x.clearRect(0, 0, w, h); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; const say = (s, px, X, Y, c) => { x.font = `700 ${px}px ${FONT}`; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = 'rgba(4,10,14,0.85)'; x.strokeText(s, X, Y); x.fillStyle = c; x.fillText(s, X, Y); return x.measureText(s).width; };
      if (!on) { say('— м', 58, 12, 70, '#9fb4bd'); return; }
      const a = say(`${m}`, 78, 12, 72, '#eaf7ff'); say('м', 44, 22 + a, 72, '#9fb4bd');
      say(on.name ?? 'не назвался', 42, 12, 118, on.name ? '#7fe0ff' : '#ffb53d'); if (v > 0) say(`${v} м/с`, 38, 12, 158, '#9fb4bd');
    });
  }

  const climb = createClimb(g);
  const S = {kind: null, id: null, aim: 0, up: 0, run: 0, kick: 0, charge: 0, shot: -1e9, pump: 0, reload: 0, dry: -1e9, since: 0, left: null, fired: 0, owed: 0, climb: 0, pitch: 0, trigger: false, out: false, x: 0, said: -1e9};
  const held = () => { const h = R.hands.held?.(); return h && KIND[h.kind] && !R.W.tool && !R.gunkit?.odd?.(h) ? h : null; };
  const entry = (k) => R.st.arms?.guns?.[k] ?? null;
  const gun = () => entry(S.kind)?.gun ?? {};
  const free = () => !g.seated && !g.anim && !g.pose && !R.devices.wrist?.open && R.st.law?.status !== 'arrest';
  const left = () => S.left ?? entry(S.kind)?.left ?? 0;
  const unpaid = (id) => R.st.arms?.unpaid?.[id] ?? null;
  const spares = () => F?.data?.fighter?.spares ?? 0;

  // ---- what is drawn: the body without its cell (and its fore-end), both apart
  let shown = null, seat = V(), bore = -0.8, line = BARE, scoped = null;
  /**
   * Through which glass he looks: `far`, the scope; `own`, the open sight of a weapon of this file; `carbine`, the same sight on the carbine,
   * which work/fight.mjs draws; or null.
   */
  function aiming() {
    if (held()) return S.reload > 0 ? null : scoped ? (S.aim > 0.9 && S.up > 0.9 ? 'far' : null) : line === SIGHT.sight_std && S.aim > 0.7 ? 'own' : null;
    return F?.carbine && F.model?.group.visible && F.model.dot[1].visible && F.aim > 0.7 && !(F.reloadAnim > 0) ? 'carbine' : null;
  }
  const T = new THREE.Matrix4(); // from the weapon's pose to the wrist's
  const hip = {p: V(), q: new THREE.Quaternion()}, ads = V();
  function dress(h) {
    const parts = h.data.module?.parts ?? {}, key = `${h.kind}|${h.id}|${JSON.stringify(parts)}`;
    if (key === shown) return;
    shown = key;
    const ps = data.weapons[h.kind].slots.map((q) => ({slot: q.slot, ...(parts[q.slot] ?? {})})).filter((p) => p.id);
    const own = new Set(ps.filter((p) => p.own).map((p) => p.id)), rest = ps.filter((p) => p.slot !== 'cell').map((p) => p.id), c = ps.find((p) => p.slot === 'cell'), sight = ps.find((p) => p.slot === 'sight')?.id;
    body.geometry = rest.length ? wholeGeo(data, rest, own, null, h.kind === 'shotgun') : none;
    fore.visible = h.kind === 'shotgun';
    cell.visible = !!c;
    if (c) { seat.set(...seatOf(data, rest, c.id)); cell.geometry = partGeo(c.id, data.parts[c.id], {own: !!c.own}); }
    bore = body.geometry.boundingBox.min.z; line = SIGHT[sight] ?? BARE; scoped = sight === 'r_scope' ? far : sight === 'sight_x3' ? near : null;
    root.matrix.copy(LIE[h.kind]); root.matrixWorldNeedsUpdate = true;
    T.copy(inFist(h.kind)).invert();
    const K = KIND[h.kind]; hip.p.set(...K.hip[0]); hip.q.copy(euler(...K.hip[1])); ads.set(0, -line, -K.far);
    flash.position.set(0, 0.03, bore - 0.02); hot.position.set(0, 0.03, -0.445);
    // The counter sits on the side that the eyes see, turned back to them.
    count.mesh.position.set(h.kind === 'shotgun' ? -0.040 : -0.038, 0.047, 0.044); count.mesh.rotation.set(0, -0.72, 0);
  }
  function letGo() {
    if (!S.id) return;
    const u = root.parent?.userData?.thing; if (u?.body) u.body.visible = true;
    root.visible = false; R.view.scene.add(root);
    if (S.kind) { const h = holdOf(S.kind); h.rest = null; h.left = null; }
    Object.assign(S, {kind: null, id: null, aim: 0, up: 0, charge: 0, pump: 0, reload: 0, left: null, kick: 0, trigger: false, out: false});
    shown = null; far.visible = near.visible = R.hands.rig.hide = false; g.lookK = 1; lamp.intensity = 0;
  }

  // ---- the shot
  function say(a, b = '') { if (g.t > S.said) { R.toast(a, b); S.said = g.t + 0.8; } }
  function fire(charged) {
    const h = held(), n = gun(), K = KIND[S.kind];
    if (!h || S.reload > 0 || S.pump > 0 || S.up < 0.85 || S.run > 0.5) return false;
    if (R.game.ship.t + 1e-6 < (F?.data?.fighter?.next_shot ?? 0)) return false;
    const e = entry(S.kind), stop = (e?.hot_until ?? 0) - (R.st.t ?? 0) - Math.max(0, g.t - R.stT);
    if (stop > 0) { if (!S.out) R.sfx('armDry', {gain: 0.5}); S.out = true; say('Ствол перегрет', `остынет через ${Math.ceil(stop)} с`); return false; }
    if (left() < (charged ? n.charge_cost || n.cost : n.cost)) {
      if (!S.out) R.sfx('armDry', {gain: 0.6});
      S.out = true; say('Ячейка пуста', spares() > 0 ? 'R — новая ячейка' : 'запасных нет: батарею купите или снимите с чужого оружия'); return false;
    }
    const {eye, dir} = R.eyeDir(), a = {kind: 'carbine_fire', actor_pos: eye, weapon: S.kind, dir, ...(charged ? {charged} : {})};
    R.folk?.tell?.();
    const r = JSON.parse(R.core.act(JSON.stringify(a)));
    R.log.push({t: +g.t.toFixed(2), kind: 'carbine_fire', ok: !!r.ok, reason: r.reason ?? null, d: null, reach: 40}); if (R.log.length > 3000) R.log.shift();
    if (!r.ok) { if (r.reason) say(r.reason[0].toUpperCase() + r.reason.slice(1)); return false; }
    S.left = r.battery; S.shot = g.t; S.kick = 1; S.fired++; climb.kick(n.climb);
    if (S.kind === 'shotgun') S.pump = 1e-3;
    R.sfx(K.sound, {gain: S.kind === 'smg' ? 0.55 : 0.85, quiet: (n.heard ?? 60) < 30});
    h.group.updateWorldMatrix(true, false);
    const p = V(0, 0.03, bore - 0.01).applyMatrix4(LIE[S.kind]).applyMatrix4(h.group.matrixWorld), from = [eye[0] + p.x, eye[1] + p.y, eye[2] + p.z];
    for (const b of r.pellets?.length ? r.pellets : [r]) F.bolt(from, b, K.bolt);
    return true;
  }
  function reload() {
    if (S.reload > 0 || S.pump > 0) return;
    const r = R.act('carbine_reload', {weapon: S.kind}, R.eyeDir().eye, 0);
    if (r.ok) { S.reload = 1e-3; S.charge = 0; S.cue = 0; }
  }

  // ---- the hands
  const p = V(), q = new THREE.Quaternion(), W = new THREE.Matrix4(), H = new THREE.Matrix4(), tq = new THREE.Quaternion(), rest = {w: [0, 0, 0], q: new THREE.Quaternion()}, wv = V(), sv = V();
  const lh = {w: V(), q: new THREE.Quaternion(), pose: null}, la = {p: V(), q: new THREE.Quaternion(), R: 0.03}, lb = {p: V(), q: new THREE.Quaternion(), R: 0.03};
  const onCell = handQ([0.62, 0.05, -0.78], [-0.78, 0.05, -0.62]);
  /** Where the left hand is while the cell is changed: [with the hold, with the cell, how far the cell is out]. */
  function change(k) {
    const out = k < 0.22 ? 0 : k < 0.4 ? ease((k - 0.22) / 0.18) : k < 0.52 ? 1 : k < 0.72 ? 1 - ease((k - 0.52) / 0.2) : 0;
    const on = k < 0.16 ? ease(k / 0.16) : k < 0.8 ? 1 : 1 - ease((k - 0.8) / 0.18);
    return [on, out];
  }
  function pose(h, dt) {
    const n = gun(), K = KIND[h.kind], a = ease(S.aim), d = S.reload > 0 ? cl(S.reload / (n.reload ?? 2)) : 0, tip = d > 0 ? Math.min(ease(d / 0.14), ease((1 - d) / 0.16)) : 0, low = 1 - ease(S.up), k = S.kick * S.kick;
    p.copy(hip.p).lerp(ads, a); q.copy(hip.q).slerp(tq.identity(), a);
    // Raised from below, lowered on the run, turned to the eyes when the cell goes.
    p.y -= 0.30 * low + 0.045 * S.run - 0.02 * tip; p.z += 0.10 * low + 0.05 * S.run + K.back * k; p.x -= 0.03 * tip + 0.03 * S.run;
    q.multiply(tq.setFromAxisAngle(X, K.up * k - 0.75 * low - 0.32 * S.run + 0.12 * tip)).premultiply(tq.setFromAxisAngle(Y, 0.55 * S.run)).multiply(tq.setFromAxisAngle(Z, -0.30 * tip - 0.12 * S.run));
    // The fore-end: back in a sixth of a second, forward in a fifth.
    let slide = 0;
    if (S.pump > 0) {
      const t = S.pump; slide = t < 0.16 ? 0 : t < 0.32 ? ease((t - 0.16) / 0.16) : t < 0.38 ? 1 : 1 - ease((t - 0.38) / 0.18);
      p.y -= 0.012 * slide; q.multiply(tq.setFromAxisAngle(Z, -0.05 * slide)).multiply(tq.setFromAxisAngle(X, -0.03 * slide));
    }
    fore.position.z = slide * PUMP;
    W.compose(p, q, ONE);
    H.multiplyMatrices(W, T).decompose(wv, rest.q, sv); rest.w[0] = wv.x; rest.w[1] = wv.y; rest.w[2] = wv.z;
    const hold = holdOf(h.kind); hold.rest = rest;
    // The left hand on what it holds; on a reload it goes to the cell and away with it.
    const L = K.left; la.p.set(L.p[0], L.p[1], L.p[2] + slide * PUMP); la.q.copy(L.q ??= handQ(L.f, L.b)); la.R = L.R;
    cell.position.copy(seat); cell.rotation.set(0, 0, 0); cell.visible = true;
    if (d > 0) {
      const [on, out] = change(d);
      lb.p.copy(seat); lb.p.y -= 0.022; lb.q.copy(onCell); lb.R = 0.027;
      cell.position.x -= 0.09 * out; cell.position.y -= 0.36 * out; cell.position.z += 0.12 * out; cell.rotation.x = 0.35 * out; cell.visible = out < 0.985;
      lb.p.x -= 0.09 * out; lb.p.y -= 0.36 * out; lb.p.z += 0.12 * out;
      la.p.lerp(lb.p, on); la.q.slerp(lb.q, on); la.R += (lb.R - la.R) * on;
      const cue = d > 0.72 ? 2 : d > 0.24 ? 1 : 0; if (cue > S.cue) { S.cue = cue; R.sfx(cue === 1 ? 'armCellOut' : 'armCellIn', {gain: 0.6}); if (cue === 2) S.kick = Math.max(S.kick, 0.4); }
    }
    lh.q.copy(q).multiply(la.q); lh.w.copy(la.p).applyQuaternion(q).add(p).sub(HAND.set(0, PALM_Y - la.R, -0.066).applyQuaternion(lh.q)); lh.pose = grip(L.cup && la.R === L.R ? L.cup : Math.round(la.R * 400) / 400);
    hold.left = low < 0.6 && !R.devices.wrist?.open && !(R.devices.wrist?.k > 0.04) ? lh : null; // it goes when the wristband comes up
    void dt;
  }

  return {
    S, held, root,
    /** Its place and turn at the hip, for the hands that unfold it (gunkit/fold.mjs). */
    hip: (kind) => KIND[kind]?.hip ?? null,
    /** How many times the sight of what is in the hand brings nearer; 1 — none. */
    get seen() { return aiming() ? find() : null; },
    get zoom() { const n = held() && S.reload === 0 && !unpaid(S.id) ? gun() : null; return n && n.zoom > 1.5 ? n.zoom : 1; },
    get armed() { return !!held() && (S.aim > 0.15 || g.t - S.shot < 2 || S.reload > 0); },
    press(code) {
      const h = held();
      if (!h || !free()) return false;
      if (code === 'Mouse0') {
        S.trigger = true; S.out = false;
        const u = unpaid(h.id);
        if (u) { R.toast('Сначала оплатите', `${u.price} кр у терминала — или E: повесить обратно на стойку`); R.sfx('ui', {kind: 'deny', gain: 0.3}); S.trigger = false; return true; }
        if (gun().hold > 0) S.charge = left() >= (gun().charge_cost || gun().cost) ? 1e-3 : (fire(false), 0); else fire(false);
        return true;
      }
      if (code === 'KeyR') { reload(); return true; }
      return false;
    },
    release(code) {
      if (code !== 'Mouse0') return;
      S.trigger = false;
      if (S.charge > 0) { const full = S.charge >= (gun().hold ?? 0); S.charge = 0; if (full) fire(true); else say('Мало заряда', 'держите левую кнопку, пока не щёлкнет'); }
    },
    step(dt) {
      const h = held();
      if (!h) { letGo(); climb.reset(); return; }
      if (S.id !== h.id) { letGo(); Object.assign(S, {kind: h.kind, id: h.id, since: g.t, up: R.gunkit?.ready?.(h.id) ? 1 : 0, fired: 0}); climb.reset(); }
      dress(h);
      if (root.parent !== h.group) h.group.add(root);
      const u = h.group.userData.thing; if (u?.body) u.body.visible = false;
      root.visible = true;
      if (S.left != null && R.stT > S.shot + 0.02) S.left = null; // the core's count has come
      const n = gun(), K = KIND[S.kind], ok = free() && S.reload === 0 && !R.hands.busy, v = Math.hypot(g.body.vel[0], g.body.vel[2]);
      const near01 = (x, to, s) => x + cl(to - x, -dt / s, dt / s);
      S.up = near01(S.up, R.hands.busy ? Math.min(S.up, 0.3) : 1, Math.max(0.12, n.draw ?? 0.4));
      S.aim = near01(S.aim, ok && g.keys.has('Mouse2') && S.pump === 0 && S.up > 0.7 ? 1 : 0, S.kind === 'smg' ? 0.13 : S.kind === 'rifle' ? 0.28 : 0.2);
      S.run = near01(S.run, g.keys.has('ShiftLeft') && v > 2.6 && !S.trigger && S.aim < 0.1 && S.reload === 0 && S.pump === 0 ? 1 : 0, 0.2);
      S.kick = Math.max(0, S.kick - dt * (S.kind === 'smg' ? 13 : 4.6));
      if (S.pump > 0) { const was = S.pump; S.pump += dt; if (was < 0.17 && S.pump >= 0.17) R.sfx('armPump', {gain: 0.6}); if (was < 0.4 && S.pump >= 0.4) R.sfx('armPump', {gain: 0.6, k: 1}); if (S.pump >= 0.6) S.pump = 0; }
      if (S.reload > 0) { S.reload += dt; if (!F?.data?.fighter?.reload_until && S.reload > 0.3) { S.reload = 0; R.sfx('reloadDone', {gain: 0.5}); } }
      if (S.charge > 0) { const was = S.charge; if (!free()) S.charge = 0; else { S.charge = Math.min(n.hold, S.charge + dt); if (S.charge >= n.hold && was < n.hold) R.sfx('armFull', {gain: 0.45}); } }
      if (S.trigger && !g.keys.has('Mouse0')) S.trigger = false;
      if (S.trigger && n.auto && free()) fire(false);
      climb.step(dt); pose(h, dt);
      // The muzzle: the light of a shot, the charge that gathers, the jacket that glows.
      const age = g.t - S.shot, on = age < 0.05, c = n.hold > 0 ? S.charge / n.hold : 0;
      flash.visible = on || c > 0.02; flash.scale.setScalar(0.12 * (on ? K.flash : 0.3 + 0.75 * c)); flash.material.color.setHex(on ? K.bolt.c : 0xb48cff).multiplyScalar(on ? 3 : 1.7);
      const heat = n.heat > 0 ? cl((entry(S.kind)?.heat ?? 0) - Math.max(0, g.t - R.stT) * (n.cool ?? 0) + (S.left != null ? n.heat : 0)) : 0;
      hot.visible = heat > 0.25; hot.material.opacity = 0.75 * ((heat - 0.25) / 0.75) ** 1.6; S.heat = heat;
      lamp.intensity = age >= 0 && age < 0.07 ? 14 * K.flash * (1 - age / 0.07) : 0;
      if (lamp.intensity > 0) { wv.set(0, 0.03, bore - 0.1).applyMatrix4(LIE[S.kind]).applyMatrix4(h.group.matrixWorld); lamp.position.copy(wv); }
      const shots = Math.floor(left() / Math.max(1, n.cost ?? 1)), re = S.reload > 0;
      count.draw(re ? 'r' : `${shots}`, (x, w, h3) => { x.fillStyle = '#071218'; x.fillRect(0, 0, w, h3); x.fillStyle = re ? '#ffb53d' : shots > 2 ? '#7fe4ff' : '#ff7a5e'; x.font = `800 104px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(re ? '··' : String(shots), w / 2, h3 / 2 + 6); });
      const z = this.zoom; g.lookK = S.aim > 0.5 && z > 1 ? cl(1.7 / z, 0.2, 1) : 1;
    },
    draw(eye, cq) {
      const q = aiming(), at = q === 'far';
      R.hands.rig.hide = at;
      facts.mesh.visible = !!q; if (q && !at) glass(q === 'own' ? root : F.model.group, LOW.open);
      for (const s of [far, near]) s.visible = at && s === scoped;
      if (!at) { root.visible = !!S.id; return; }
      const z = Math.tan(R.view.camera.fov * Math.PI / 360) / Math.tan(14.4 * Math.PI / 180);
      glass(scoped, LOW.far);
      scoped.quaternion.copy(cq); scoped.position.set(0, 0, -0.32 / z).applyQuaternion(cq);
    },
    prompt() {
      const h = held();
      if (!h || !free()) return null;
      const n = gun(), u = unpaid(h.id);
      if (u) return [`${u.name} · ${u.price} кр`, 'платят у терминала · E у стойки — повесить обратно'];
      if (S.charge > 0.05) return [S.charge >= n.hold ? 'Отпустите — выстрел' : 'Катушка копит заряд', R.squares(Math.min(1, S.charge / n.hold))];
      if (S.heat > 0.55) return ['Ствол греется', R.squares(S.heat)];
      if (g.t - S.since < 6 && S.fired === 0) return [`${h.data?.name ?? 'Оружие'}: выстрелов ${Math.floor(left() / Math.max(1, n.cost ?? 1))}`, KEYS[S.kind]];
      return null;
    },
    voices(A) { if (S.charge > 0 && gun().hold > 0) A.forgeDriver = {gain: 0.09, k: Math.min(1, S.charge / gun().hold) * 0.7}; },
    LONG,
  };
}
