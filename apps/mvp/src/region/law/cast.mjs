// Who plays the law's scenes: the witness who turns and speaks into the
// raised wristband, the officer who walks up from the patrol car, the
// player's own hands (up, then in bracelets) and the patrol's shots. The core
// says who, where and when (region_state().law); here it is only drawn.
import * as THREE from 'three';
import {add, sub, mad, dist, len, norm, D2R} from '../../game/math.mjs';
import {model, glowing} from '../../models.mjs';
import {glowSprite} from '../../outpost.mjs';
import {POSES as FOLK} from '../../people.mjs';
import {POSES, makeHandQ as handQ, mirrorQ, easeIO} from '../hands/rig.mjs';
import {FLAG} from '../vehicles.mjs';

const TAU = Math.PI * 2, STRIDE = 1.5;
const turn = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The Garrison's armour as its soldiers wear it (squads/people.mjs): olive plates, a green visor. */
const PLATE = new THREE.MeshStandardMaterial({color: '#8b9379', roughness: 0.45, metalness: 0.12});
const SUIT = new THREE.MeshStandardMaterial({color: 0x23282c, roughness: 0.78, metalness: 0.05});

function buildOfficer() {
  const g = new THREE.Group(), visor = glowing(0.35, 1.25, 0.95, 1);
  g.name = 'law-officer'; g.visible = false;
  const {parts} = model('gunman', {visor, plate: PLATE, suit: SUIT});
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.105, 0.92, 0); g.add(hip);
    const thigh = parts.thigh.clone(true); thigh.position.set(0, 0, 0); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.set(0, -0.46, 0); hip.add(knee);
    const shin = parts.shin.clone(true); shin.position.set(0, 0, 0); knee.add(shin);
    return {hip, knee};
  });
  const upper = new THREE.Group(); upper.position.set(0, 0.92, 0); g.add(upper);
  for (const o of [parts.torso, parts.head, parts.arms]) { o.position.y -= 0.92; upper.add(o); }
  // The sergeant's stripe on both shoulder plates.
  const stripe = new THREE.MeshStandardMaterial({color: 0xe8752a, roughness: 0.5});
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.13), stripe); b.position.set(s * 0.235, 0.552, 0.005); b.rotation.z = -s * 0.41; upper.add(b); }
  return {group: g, legs, upper, head: parts.head, arms: parts.arms, visor, pos: null, from: null, to: null, yaw: 0, yawA: 0, yawB: 0, t0: 0, ph: 0, amp: 0, speed: 0, aim: 0.3};
}

export function createCast(R) {
  const {g, view, game} = R;
  const CALL = Math.max(0, FOLK.indexOf('call'));

  // ----- the witness
  const calls = new Map(); // spot id → {place, b, p, was, end}
  const lights = Array.from({length: 3}, () => { const s = glowSprite(new THREE.Color(0.45, 1.5, 1.9), 0.16, 0); s.visible = false; s.userData.noCast = true; view.scene.add(s); return s; });
  function witness(l, dt) {
    for (const c of l.calling ?? []) {
      if (calls.has(c.id)) { calls.get(c.id).end = null; continue; }
      const p = view.built[c.place]?.people?.byId?.[c.id]?.person;
      if (!p) continue;
      calls.set(c.id, {place: c.place, p, t0: g.t, end: null, was: {yaw: p.yaw, pose: p.pose, way: p.way, amp: p.amp}, y: view.built[c.place].people.byId[c.id].y ?? 0});
      if (p.way) { p.way = null; p.amp = 0; }
      p.pose = CALL;
      const f = g.frames[c.place];
      R.sfx('lawDial', {gain: 0.5 * near(f.toSys([p.x, 1.5, p.z]), 60), at: f.toSys([p.x, 1.5, p.z])});
    }
    for (const [id, w] of calls) {
      const {p, was} = w;
      if (w.end == null && !(l.calling ?? []).some((c) => c.id === id)) { w.end = g.t + 3; p.pose = was.way ? FOLK.indexOf('stand') : was.pose; }
      if (w.end != null && g.t > w.end) { p.yaw = was.yaw; p.pose = was.pose; if (was.way) { p.way = was.way; p.amp = was.amp; } calls.delete(id); continue; }
      const e = g.frames[w.place].toLocal(game.eyeWorld());
      p.yaw += turn(Math.atan2(p.x - e[0], p.z - e[2]) - p.yaw) * Math.min(1, dt * 5);
    }
  }
  /** Somebody the player hit goes down on their heels and stays there. */
  const down = new Map(); // spot id → {p, until, way, amp}
  function hurt(d) {
    const p = view.built[d.place]?.people?.byId?.[d.spot]?.person;
    if (!p || down.has(d.spot)) return;
    down.set(d.spot, {p, until: g.t + (d.s ?? 90), way: p.way, amp: p.amp});
    p.way = null; p.amp = 0;
    R.dust?.emit({p: d.at, v: [0, 0, 0], n: 7, spread: 0.7, size: 0.05, life: 0.5});
    R.sfx('lawHurt', {gain: 0.6 * near(d.at, 60), at: d.at});
  }
  function wounded(dt) {
    for (const [id, w] of down) {
      if (g.t < w.until) { w.p.duck = Math.min(1, (w.p.duck ?? 0) + dt * 6); continue; }
      if (w.way) { w.p.way = w.way; w.p.amp = w.amp; }
      down.delete(id);
    }
  }
  /** How well a sound at a point is heard, 0…1. */
  const near = (p, far) => { const d = dist(p, game.eyeWorld()); return d > far ? 0 : Math.min(1, 6 / Math.max(6, d)) * clamp01((far - d) / (far * 0.3)) + 0.12 * (d < far ? 1 : 0); };

  // ----- the officer
  const O = buildOfficer();
  view.scene.add(O.group);
  let stT = -1, period = 0.2;
  function officer(l, dt) {
    const o = l.patrol?.officer;
    if (!o?.pos) { O.group.visible = false; O.pos = null; stT = -1; return; }
    if (R.stT !== stT) {
      if (stT >= 0) period = Math.min(0.5, Math.max(0.05, R.stT - stT));
      stT = R.stT;
      const far = !O.pos || dist(O.pos, o.pos) > 5;
      O.from = far ? o.pos.slice() : O.pos.slice(); O.to = o.pos; O.yawA = far ? o.yaw : O.yaw; O.yawB = o.yaw; O.t0 = g.t; O.act = o.act;
      if (far) O.pos = o.pos.slice();
    }
    const k = Math.min(1, (g.t - O.t0) / period), was = O.pos;
    O.pos = O.from.map((v, i) => v + (O.to[i] - v) * k);
    O.yaw = O.yawA + turn(O.yawB - O.yawA) * k;
    const v = dt > 0 ? dist(O.pos, was) / dt : 0;
    O.speed += (Math.min(4, v) - O.speed) * Math.min(1, dt * 8);
    O.ph = (O.ph + O.speed * dt / STRIDE * TAU) % TAU;
    O.amp += (Math.min(1, O.speed / 1.1) - O.amp) * Math.min(1, dt * 7);
    [0, Math.PI].forEach((off, i) => {
      const s = Math.sin(O.ph + off), c = Math.cos(O.ph + off), L = O.legs[i];
      L.hip.rotation.x = O.amp * 0.42 * s + 0.04 * O.amp;
      L.knee.rotation.x = 0.05 + O.amp * (0.10 + 0.85 * Math.pow(Math.max(0, c), 1.6));
    });
    // On the way the gun is ready; at the cuffs it hangs low.
    const want = O.act === 'cuff' ? 0 : O.act === 'walk' ? 0.75 : 0.25;
    O.aim += (want - O.aim) * Math.min(1, dt * 5);
    O.arms.rotation.x = -0.95 * (1 - O.aim) + 0.03 * O.amp * Math.sin(O.ph * 2);
    O.upper.rotation.set(O.act === 'cuff' ? -0.16 : -0.05, 0.06 * O.amp * Math.sin(O.ph), 0);
    O.head.rotation.x = O.act === 'cuff' ? -0.2 : 0;
    O.group.visible = true;
  }

  // ----- the crew on the front seats of the patrol's cars, drawn with the soldiers
  const SEATS = [[-0.5, 1.0, -0.95], [0.5, 1.0, -0.95]], out = [];
  const crew = Array.from({length: 4}, (_, i) => ({key: `law${i}`, group: -1, n: i, side: 0, pos: [0, 0, 0], want: 0, pitchTo: 0, pose: 9, hp: 100, v: 0, launcher: false, flags: 0, downT: 0, seat: i % 2, car: -1, face: 0}));
  const talk = {seat: -1, until: 0};
  let lean = 0; // the sergeant bends to the middle to be seen past his own seat
  function guests() {
    out.length = 0;
    const p = R.st.law?.patrol;
    (p?.cars ?? []).forEach((id, k) => {
      const c = k < 2 ? R.vehicles.byId(id) : null;
      if (!c || c.d > 150 || c.flags & (R.vehicles.FLAG.hidden | R.vehicles.FLAG.wreck)) return;
      for (const s of [0, 1]) {
        if (k === 0 && s === 1 && p.officer) continue; // the sergeant is out
        const m = crew[k * 2 + s];
        const [x, y, z] = SEATS[s], b = k === 0 && s === 1 ? lean : 0;
        m.pos = R.vehicles.toSys(c, [x - 0.21 * b, y - 0.03 * b, z + 0.06 * b]); m.car = c.idx;
        // Who speaks in the ride turns to the one behind.
        m.face = k === 0 && talk.seat === s && g.t < talk.until ? (s ? 1.75 : -1.35) : 0;
        out.push(m);
      }
    });
    return out;
  }

  // ----- the siren's two lights on the roof, in turn: seen from a kilometre
  const SIREN = [[-0.6, 2.62, -0.3], [0.6, 2.62, -0.3]], FLASH = [new THREE.Color(0.28, 0.6, 1.7), new THREE.Color(1.8, 0.16, 0.1)];
  const sirens = Array.from({length: 6}, (_, i) => { const s = glowSprite(FLASH[i % 2], 1, 0.95); s.visible = false; s.userData.noCast = true; s.name = 'law-siren'; view.scene.add(s); return s; });
  function drawSirens(eye) {
    let n = 0;
    for (const c of R.vehicles.cars) {
      if (n >= sirens.length) break;
      if (!c || !(c.flags & FLAG.siren) || c.flags & (FLAG.hidden | FLAG.wreck) || c.d > 4000) continue;
      const inside = R.vehicles.riding?.i === c.idx;
      for (const s of [0, 1]) {
        const o = sirens[n++], f = (g.t * 1.2 + s * 0.5) % 1;
        o.visible = !inside && (f < 0.17 || (f > 0.23 && f < 0.46));
        if (!o.visible) continue;
        const p = sub(R.vehicles.toSys(c, SIREN[s]), eye);
        o.position.set(p[0], p[1], p[2]); o.scale.setScalar(Math.max(1.1, c.d * 0.03));
      }
    }
    for (; n < sirens.length; n++) sirens[n].visible = false;
  }

  // ----- shots of the patrol
  const fx = new THREE.Group(); fx.name = 'law-shots'; view.scene.add(fx);
  const boltGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8).rotateX(Math.PI / 2), boltMat = new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.72, 0.3).multiplyScalar(3), toneMapped: false});
  const bolts = Array.from({length: 6}, () => { const mesh = new THREE.Mesh(boltGeo, boltMat), glow = glowSprite(new THREE.Color(1, 0.62, 0.25), 1.4, 0.9), hit = glowSprite(new THREE.Color(1, 0.8, 0.5), 1.6, 0); mesh.visible = glow.visible = hit.visible = false; for (const o of [mesh, glow, hit]) o.userData.noCast = true; fx.add(mesh, glow, hit); return {mesh, glow, hit, on: false}; });
  let next = 0;
  function shot(d) {
    if (!d?.from || !d?.to) return;
    const b = bolts[next++ % bolts.length], L = dist(d.from, d.to);
    Object.assign(b, {on: true, from: d.from, to: d.to, t0: g.t, t1: g.t + L / 240, dir: norm(sub(d.to, d.from)), struck: false});
    R.sfx('lawShot', {gain: 0.25 + 0.65 * near(d.from, 220), at: d.from});
  }
  const look = V(), Z = V(0, 0, 1);
  function drawShots(eye) {
    for (const b of bolts) {
      if (!b.on) continue;
      const k = clamp01((g.t - b.t0) / Math.max(1e-3, b.t1 - b.t0)), p = sub(add(b.from, sub(b.to, b.from).map((x) => x * k)), eye), after = g.t - b.t1;
      b.mesh.visible = b.glow.visible = k < 1;
      if (k < 1) { b.mesh.position.set(...p); b.glow.position.set(...p); b.mesh.quaternion.setFromUnitVectors(Z, look.set(...b.dir)); }
      if (after >= 0) {
        if (!b.struck) { b.struck = true; const up = norm(sub(b.to, [0, 60_000_000, 0])); R.dust?.emit({p: b.to, v: up.map((x) => x * 1.4), n: 16, spread: 1.6, size: 0.12, life: 0.9}); R.dust?.emit({p: b.to, v: [0, 0, 0], n: 8, spread: 2.2, size: 0.05, life: 0.5, kind: 'spark'}); }
        b.hit.visible = after < 0.16; b.hit.position.set(...sub(b.to, eye)); b.hit.material.opacity = 1 - after / 0.16;
        if (after > 0.2) { b.on = false; b.hit.visible = false; }
      }
    }
  }

  // ----- the player's hands: up, or together in bracelets
  const rig = R.hands?.rig ?? null;
  const X = V(1, 0, 0), Y = V(0, 1, 0), P = V(), q0 = new THREE.Quaternion(), qy = new THREE.Quaternion(), qx = new THREE.Quaternion();
  const UP = {w: [0.285, -0.055, -0.44], q: handQ([-0.06, 1, -0.12], [0, 0.1, 1])};
  const TIED = {w: [0.052, -0.265, -0.385], q: handQ([-0.16, 0.30, -0.94], [0.93, 0.30, -0.12])};
  const LAP = {w: [0.054, -0.325, -0.47], q: handQ([-0.16, 0.20, -0.97], [0.90, 0.42, -0.1])};
  let mode = null;
  /** A place in the body's own frame: it does not follow the head's nod. */
  function toHead(v, q, side) {
    const yaw = g.pose ? g.head.yaw : 0, pitch = g.pose ? g.head.pitch : g.body.pitch;
    P.set(v[0] * side, v[1], v[2]);
    qx.setFromAxisAngle(X, -pitch); qy.setFromAxisAngle(Y, -yaw);
    P.applyQuaternion(qy).applyQuaternion(qx);
    if (side > 0) q0.copy(q); else mirrorQ(q, q0);
    q0.premultiply(qy).premultiply(qx);
  }
  function handsClip(kind) {
    const c = {clip: `law-${kind}`, s: kind === 'up' ? 1.5 : 1.7, at: 0.55, both: true, side: 1, loop: () => mode === kind};
    c.frame = (arm, p, x) => {
      const k = easeIO(p < 0.55 ? p / 0.5 : 1 - (p - 0.55) / 0.45);
      if (kind === 'up') { P.set(UP.w[0] * arm.side, UP.w[1], UP.w[2]); if (arm.side > 0) q0.copy(UP.q); else mirrorQ(UP.q, q0); } else { const T = g.pose || g.anim ? LAP : TIED; toHead(T.w, T.q, arm.side); }
      x.W.lerp(P, k); x.Q.slerp(q0, k);
      return {pose: kind === 'up' ? POSES.open : k > 0.6 ? POSES.fist : POSES.rest, k: undefined, f: null};
    };
    return c;
  }
  /** `up`, `cuffed` or null: the hands go there and stay. */
  function hands(m) {
    if (!rig || m === mode) return;
    mode = m;
    if (m) rig.play(handsClip(m));
  }

  // The bracelets: two dark rings with a lit seam and the bar between them.
  const cuffs = new THREE.Group(); cuffs.name = 'law-cuffs'; cuffs.visible = false;
  const steel = new THREE.MeshStandardMaterial({color: 0x3a4148, roughness: 0.32, metalness: 0.75}), seam = glowing(1, 0.55, 0.12, 1.5);
  const ringG = new THREE.TorusGeometry(0.0385, 0.0085, 10, 30), seamG = new THREE.TorusGeometry(0.047, 0.0014, 6, 30);
  const rings = [0, 1].map(() => { const r = new THREE.Group(); r.matrixAutoUpdate = false; r.add(new THREE.Mesh(ringG, steel), new THREE.Mesh(seamG, seam)); cuffs.add(r); return r; });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.018, 0.024), steel); cuffs.add(bar);
  cuffs.traverse((o) => { o.userData.noCast = true; o.frustumCulled = false; });
  rig?.root.add(cuffs);
  const squash = new THREE.Matrix4().makeScale(1.12, 0.86, 1), A = V(), B = V(), off = new THREE.Matrix4().makeTranslation(0, 0, 0.018);
  let tied = 0;
  function drawCuffs(dt) {
    tied = mode === 'cuffed' && shut ? Math.min(1, tied + dt * 6) : 0;
    const on = !!rig && tied > 0 && rig.R.mesh.visible && rig.L.mesh.visible;
    cuffs.visible = on;
    if (!on) return;
    [rig.R, rig.L].forEach((h, i) => { rings[i].matrix.multiplyMatrices(h.H, off).multiply(squash); });
    A.setFromMatrixPosition(rings[0].matrix); B.setFromMatrixPosition(rings[1].matrix);
    const d = Math.max(0.001, A.distanceTo(B) - 0.075);
    bar.position.copy(A).add(B).multiplyScalar(0.5); bar.scale.x = d; bar.quaternion.setFromUnitVectors(X, look.subVectors(A, B).normalize());
    bar.visible = d > 0.006;
  }
  let shut = false;

  return {
    officer: O, calls, down, shot, hurt, hands, near, guests,
    /** The sergeant (1) or the driver (0) says something to the back. */
    speak(seat, s = 5) { talk.seat = seat; talk.until = g.t + s; },
    get mode() { return mode; },
    /** The bracelets close on the wrists (or open). */
    lock(on) { shut = !!on; },
    /** The debugger was here: nobody plays anything. */
    clear() { for (const [id, w] of calls) { w.p.yaw = w.was.yaw; w.p.pose = w.was.pose; if (w.was.way) { w.p.way = w.was.way; w.p.amp = w.was.amp; } calls.delete(id); } for (const w of down.values()) w.until = 0; wounded(0); mode = null; shut = false; talk.seat = -1; O.pos = null; O.group.visible = false; },
    step(l, dt) { witness(l, dt); wounded(dt); officer(l, dt); lean += ((talk.seat === 1 && g.t < talk.until ? 1 : 0) - lean) * Math.min(1, dt * 3.5); },
    draw(eye) {
      if (O.group.visible) {
        const xz = R.geo.xz(O.pos), q = R.geo.level(xz[0], xz[1], O.yaw), p = sub(O.pos, eye);
        O.group.position.set(p[0], p[1], p[2]); O.group.quaternion.set(q[1], q[2], q[3], q[0]);
        if (len(p) > 400) O.group.visible = false;
      }
      let i = 0;
      for (const w of calls.values()) {
        if (i >= lights.length || w.end != null) break;
        // At the mouth of the one who speaks: the wristband's light.
        const s = lights[i++], c = Math.cos(w.p.yaw), n = Math.sin(w.p.yaw), k = w.p.k ?? 1, x = -0.13 * k, z = -0.34 * k;
        const q = sub(g.frames[w.place].toSys([w.p.x + x * c + z * n, w.y + (1.47 - 0.6 * (w.p.duck ?? 0)) * k, w.p.z - x * n + z * c]), eye), d = len(q);
        s.visible = d < 90; s.position.set(q[0], q[1], q[2]); s.scale.setScalar(0.10 + d * 0.0045);
        s.material.opacity = 0.55 + 0.45 * Math.sin(g.t * 9);
      }
      for (; i < lights.length; i++) lights[i].visible = false;
      drawShots(eye);
      drawSirens(eye);
    },
    animate(dt) { drawCuffs(dt); },
    tools: {mad, D2R},
  };
}
