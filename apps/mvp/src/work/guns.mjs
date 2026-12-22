// The ship's nose guns and the space fight with the pirate (showcase stage
// 5, as Star Citizen): LMB in the seat out of mining fires the two guns in
// turn (the core: a bolt every 0.18 s from a capacitor, gimbal 5° onto the
// lead point); the lead pip on the canopy glass (where to put the nose), the
// bolts, the shield's blue flash and the hull's sparks on the interceptor,
// and its end: a clean white-orange flash, a fireball and tumbling debris
// (no gore). The bounty comes from the core.
import * as THREE from 'three';
import {add, sub, dist, norm, len, qrot, qunrot} from '../game/math.mjs';
import {MODE} from '../game/frames.mjs';
import {glowSprite} from '../outpost.mjs';

const MUZZLES = [[-1.9, -0.9, -8.8], [1.9, -0.9, -8.8]];
const GUN_BOLT = 1400;

/** The lead point for the guns' bolt speed (as the core's lead_point). */
export function leadPoint(from, fv, p, v) {
  const rv = sub(v, fv);
  let aim = p.slice();
  for (let i = 0; i < 4; i++) {
    const tof = dist(from, aim) / GUN_BOLT;
    aim = [p[0] + rv[0] * tof, p[1] + rv[1] * tof, p[2] + rv[2] * tof];
  }
  return aim;
}

export function createGuns(W) {
  const {core, game, view} = W;
  const g = game.g;
  const G = {shots: 0, refused: 0, hits: 0, destroyed: 0, pip: null, log: []};
  W.guns = G;

  // ---- muzzle flashes on the ship (not a part of its model: lights only)
  const flashes = MUZZLES.map((m) => {
    const s = glowSprite(new THREE.Color(0x9ff4ff), 2.2, 1);
    s.position.set(...m);
    s.visible = false;
    view.ship.group.add(s);
    return {s, until: -1};
  });

  // ---- the lead pip on the canopy glass: a ring, 1 m ahead of the eyes
  const pip = new THREE.Group();
  pip.name = 'lead-pip';
  const pipMat = new THREE.MeshBasicMaterial({color: 0x7ff0ff, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide});
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.0085, 0.0105, 28), pipMat);
  const dotM = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 10), pipMat);
  for (const m of [ringM, dotM]) { m.renderOrder = 6; m.frustumCulled = false; pip.add(m); }
  pip.visible = false;
  view.ship.group.add(pip);

  // ---- bolts, hits, the explosion (system frame, placed each frame)
  const fx = new THREE.Group();
  fx.name = 'guns-fx';
  view.scene.add(fx);
  const boltGeo = new THREE.CylinderGeometry(0.22, 0.22, 16, 8);
  boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0x8ff6ff).multiplyScalar(3), toneMapped: false});
  const bolts = new Map();
  const bursts = []; // {pos, t0, life, sprite, size, vel?, spin?, mesh?}
  const shieldMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0x5fc8ff), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide});
  const shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(17, 24, 14), shieldMat);
  shieldBubble.visible = false;
  fx.add(shieldBubble);
  let shieldK = 0, shieldAt = null;

  function burst(pos, color, size, life, o = {}) {
    const s = glowSprite(color, size, 1);
    fx.add(s);
    bursts.push({pos: pos.slice(), t0: g.t, life, sprite: s, size, grow: o.grow ?? 0.8, vel: o.vel ?? null});
  }
  /** The interceptor's end: a flash, a fireball, debris pieces tumbling away. */
  function explode(at) {
    burst(at, new THREE.Color(1, 0.95, 0.85), 120, 0.9, {grow: 1.2});
    burst(at, new THREE.Color(1, 0.55, 0.2), 70, 2.2, {grow: 1.8});
    burst(at, new THREE.Color(1, 0.3, 0.1), 40, 3.5, {grow: 2.5});
    const mats = [
      new THREE.MeshStandardMaterial({color: 0x3a3f46, roughness: 0.5, metalness: 0.35, emissive: 0xff5a20, emissiveIntensity: 0.6}),
      new THREE.MeshStandardMaterial({color: 0x8a1c1c, roughness: 0.5, metalness: 0.2, emissive: 0xff5a20, emissiveIntensity: 0.4}),
      new THREE.MeshStandardMaterial({color: 0x1d2024, roughness: 0.45, metalness: 0.4, emissive: 0xff7030, emissiveIntensity: 0.5}),
    ];
    let seed = 17;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 16; i++) {
      const sz = [1 + rnd() * 4, 0.4 + rnd() * 1.6, 1 + rnd() * 5];
      const m = new THREE.Mesh(new THREE.BoxGeometry(...sz), mats[i % 3]);
      fx.add(m);
      const dir = norm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]);
      const sp = 18 + rnd() * 45;
      const ember = glowSprite(new THREE.Color(1, 0.5, 0.2), 3 + rnd() * 3, 0.9);
      fx.add(ember);
      bursts.push({pos: at.slice(), t0: g.t, life: 25, mesh: m, mats, sprite: ember, size: 4, vel: dir.map((v) => v * sp), spin: [rnd() * 3, rnd() * 3, rnd() * 3], grow: 0});
    }
  }

  function wantFire() {
    const S = game.ship;
    return g.seated && !g.anim && !g.menuOpen && g.keys.has('Mouse0') && !W.miningApi.M.on && S.mode === MODE.flight;
  }
  let nextTry = 0;
  function tryFire() {
    const P = W.pirates;
    const gs = P.guns;
    const now = game.ship.t;
    if (gs && now + 1e-6 < gs.next_shot) return null;
    if (g.t < nextTry) return null;
    const r = W.act('guns_fire', {actor: 'ship'}, game.ship.pos, 0, 'ship');
    if (!r.ok) { G.refused++; nextTry = g.t + 0.1; if (r.reason === 'нет энергии орудий' && g.t > (G.lowUntil ?? 0)) { W.toast('Орудия: нет энергии', 'конденсатор заряжается'); G.lowUntil = g.t + 2; } return r; }
    G.shots++;
    flashes[r.side].until = g.t + 0.06;
    W.sfx?.('guns', {gain: 0.75, side: r.side});
    G.log.push({t: +g.t.toFixed(2), gimbal: r.gimbal, predicted: r.predicted_hit});
    if (G.log.length > 300) G.log.shift();
    return r;
  }

  function step() {
    if (wantFire()) tryFire();
    for (const f of W.newFacts) {
      const d = f.data ?? {};
      if (f.kind === 'pirate_hit') {
        G.hits++;
        const p = W.pirates.list.find((x) => x.id === d.pirate);
        if (p) {
          if (d.part === 'shield') { shieldK = 1; shieldAt = p.pos.slice(); }
          else burst(add(p.pos, [(Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8]), new THREE.Color(1, 0.6, 0.25), 14, 0.5);
        }
        W.sfx?.('targetHit', {gain: 0.5, shield: d.part === 'shield'});
      }
      if (f.kind === 'pirate_destroyed') {
        G.destroyed++;
        explode(d.at);
        W.sfx?.('explosion', {gain: 0.9});
        W.toast('Перехватчик уничтожен', 'награда +250 кр · Tab — Счёт', 6);
      }
    }
  }

  function draw(camEye) {
    const now = g.t;
    for (const f of flashes) f.s.visible = now < f.until;
    // Bolts of the guns: from the core (core time → page time).
    const coreT = game.ship.t;
    const seen = new Set();
    for (const b of W.pirates.guns?.bolts ?? []) {
      seen.add(b.id);
      let m = bolts.get(b.id);
      if (!m) { m = new THREE.Mesh(boltGeo, boltMat); fx.add(m); bolts.set(b.id, m); }
      const k = Math.max(0, Math.min(1, (coreT - b.t0) / Math.max(1e-3, b.t1 - b.t0)));
      const p = [b.from[0] + (b.to[0] - b.from[0]) * k, b.from[1] + (b.to[1] - b.from[1]) * k, b.from[2] + (b.to[2] - b.from[2]) * k];
      m.position.set(p[0] - camEye[0], p[1] - camEye[1], p[2] - camEye[2]);
      const dir = norm(sub(b.to, b.from));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...dir));
      m.scale.setScalar(Math.max(1, dist(p, camEye) * 0.0012));
    }
    for (const [id, m] of bolts) if (!seen.has(id)) { fx.remove(m); bolts.delete(id); }
    // The shield's flash.
    shieldK = Math.max(0, shieldK - 1 / 60 * 4);
    const p0 = W.pirates.list.find((x) => !['idle', 'destroyed'].includes(x.state));
    if (shieldK > 0 && p0) {
      shieldBubble.visible = true;
      shieldBubble.position.set(p0.pos[0] - camEye[0], p0.pos[1] - camEye[1], p0.pos[2] - camEye[2]);
      shieldMat.opacity = 0.35 * shieldK;
    } else shieldBubble.visible = false;
    void shieldAt;
    // Bursts and debris.
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      const t = now - b.t0, a = t / b.life;
      if (a >= 1) { fx.remove(b.sprite); if (b.mesh) fx.remove(b.mesh); bursts.splice(i, 1); continue; }
      const p = b.vel ? add(b.pos, b.vel.map((v) => v * t)) : b.pos;
      b.sprite.position.set(p[0] - camEye[0], p[1] - camEye[1], p[2] - camEye[2]);
      if (b.mesh) {
        b.mesh.position.copy(b.sprite.position);
        b.mesh.rotation.set(b.spin[0] * t, b.spin[1] * t, b.spin[2] * t);
        b.sprite.material.opacity = Math.max(0, 0.9 - t / 4);
        for (const m of b.mats) m.emissiveIntensity = Math.max(0, 0.6 - t / 6);
      } else {
        b.sprite.material.opacity = 1 - a;
        b.sprite.scale.setScalar(b.size * (0.6 + b.grow * a));
      }
    }
    // The lead pip on the canopy.
    const S = game.ship;
    G.pip = null;
    pip.visible = false;
    if (g.seated && S.mode === MODE.flight && p0 && dist(p0.pos, S.pos) < 3000) {
      const eye = game.eyeLocal(), eyeSys = add(S.pos, qrot(S.q, eye)); // the head sways: the pip stays on the target
      const lead = leadPoint(eyeSys, S.vel, p0.pos, p0.vel);
      const d = norm(qunrot(S.q, sub(lead, eyeSys)));
      const off = Math.acos(Math.max(-1, Math.min(1, -d[2]))) * 180 / Math.PI;
      if (off < 22) {
        pip.position.set(eye[0] + d[0], eye[1] + d[1], eye[2] + d[2]);
        pip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-d[0], -d[1], -d[2]));
        pip.visible = true;
        pipMat.color.set(off < 5 ? 0xb8fbff : 0x4fb6cc);
        pipMat.opacity = off < 5 ? 0.95 : 0.6;
        G.pip = {off: +off.toFixed(2), lead};
      }
    }
  }

  /** The guns' line for the right MFD's call panel. */
  function energy() { return Math.round(W.pirates.guns?.energy ?? 100); }
  void len;
  return {G, step, draw, tryFire, energy, explode};
}
