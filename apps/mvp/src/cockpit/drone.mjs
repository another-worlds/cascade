// The guards' drone (the core flies it, mvp/guard.rs): a pale body with four
// pods and one eye, its hatch in the ceiling or a wall, the red thread of its
// aim, its bolts, and its end on the floor. Its lamps say what it is about:
// blue on patrol, amber while it warns, red while it fires.
import * as THREE from 'three';
import {norm, sub} from '../game/math.mjs';
import {glowSprite} from '../outpost.mjs';
import {painter} from './geo.mjs';

const PALE = 0xd5dade, GRAPHITE = 0x343b42, DARK = 0x15191d, BLUE = 0x2f6fb0;
const LAMP = {warn: [1, 0.62, 0.12], fire: [1, 0.12, 0.08], calm: [0.25, 0.65, 1]};

/** The body, nose −z, 0.95 m across. */
function bodyGeometry() {
  const p = painter();
  p.slab(PALE, [0.42, 0.2, 0.56], [0, 0.03, 0], undefined, 0.06);
  p.slab(GRAPHITE, [0.32, 0.16, 0.4], [0, -0.1, 0.02], undefined, 0.05);
  p.slab(BLUE, [0.426, 0.045, 0.3], [0, 0.05, 0.06], undefined, 0.01);
  p.cyl(DARK, 0.075, 0.09, 0.09, [0, -0.02, -0.3], [Math.PI / 2, 0, 0], 24);
  p.cyl(DARK, 0.018, 0.022, 0.34, [0, -0.15, -0.3], [Math.PI / 2, 0, 0], 12);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    p.box(GRAPHITE, [0.2, 0.035, 0.06], [x * 0.28, 0.05, z * 0.17]);
    p.cyl(PALE, 0.115, 0.1, 0.15, [x * 0.41, 0.05, z * 0.19], undefined, 24);
    p.cyl(DARK, 0.085, 0.085, 0.156, [x * 0.41, 0.05, z * 0.19], undefined, 24);
  }
  return p.build();
}
function hatchGeometry() {
  const p = painter();
  // Its face looks along +z: a rim and the dark behind the open leaves.
  p.cyl(GRAPHITE, 0.72, 0.76, 0.07, [0, 0, 0.02], [Math.PI / 2, 0, 0], 40);
  p.cyl(DARK, 0.6, 0.6, 0.08, [0, 0, 0.025], [Math.PI / 2, 0, 0], 40);
  for (const s of [-1, 1]) p.slab(PALE, [0.09, 1.1, 0.5], [s * 0.66, 0, 0.3], [0, s * 0.35, 0], 0.02);
  return p.build();
}

export function createDrones({game, view, work, particles}) {
  const W = work.W, g = game.g;
  const root = new THREE.Group();
  root.name = 'guards';
  view.scene.add(root);
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.42, metalness: 0.15});
  const body = bodyGeometry(), hatchGeo = hatchGeometry();
  const units = Array.from({length: 3}, () => {
    const group = new THREE.Group();
    const lampMat = new THREE.MeshBasicMaterial({color: 0x4fa8ff, toneMapped: false});
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), lampMat);
    eye.position.set(0, -0.02, -0.348); eye.rotation.y = Math.PI;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.02), lampMat);
    bar.position.set(0, 0.14, -0.1);
    const glow = glowSprite(new THREE.Color(0x4fa8ff), 0.7, 0.7);
    glow.position.set(0, 0.02, -0.38);
    const lamp = new THREE.PointLight(0x4fa8ff, 0, 9, 2);
    group.add(new THREE.Mesh(body, mat), eye, bar, glow, lamp);
    group.visible = false;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6, 1, true), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.18, 0.12).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending}));
    line.visible = false;
    const hatch = new THREE.Mesh(hatchGeo, mat);
    hatch.visible = false;
    root.add(group, line, hatch);
    return {id: 0, group, lampMat, glow, lamp, line, hatch, dir: new THREE.Vector3(0, 0, -1), spin: 0, smoke: 0, hum: 0};
  });
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8);
  boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.35, 0.2).multiplyScalar(2.4), toneMapped: false});
  const bolts = Array.from({length: 6}, () => { const m = new THREE.Mesh(boltGeo, boltMat); m.visible = false; root.add(m); return m; });
  const heard = new Set();
  const v = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), up = new THREE.Vector3(), m4 = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

  function draw(eye, dt) {
    const G = W.fight?.data?.guard;
    const list = G?.drones ?? [];
    root.visible = list.length > 0;
    if (!root.visible) return;
    const t = game.ship.t;
    const F = g.frame;
    const u = F?.dirToSys ? F.dirToSys([0, 1, 0]) : [0, 1, 0];
    up.set(u[0], u[1], u[2]);
    const tone = G.state === 'fire' ? LAMP.fire : G.state === 'warn' ? LAMP.warn : LAMP.calm;
    const blink = G.state === 'warn' || G.state === 'fire' ? 0.45 + 0.55 * (Math.sin(g.t * 13) > 0 ? 1 : 0) : 0.8;
    units.forEach((n, i) => {
      const d = list[i];
      n.group.visible = !!d;
      n.hatch.visible = !!d && !d.sky && t - d.born < 90;
      n.line.visible = false;
      if (!d) { n.lamp.intensity = 0; return; }
      const down = d.health <= 0;
      n.group.position.set(d.pos[0] - eye[0], d.pos[1] - eye[1], d.pos[2] - eye[2]);
      if (!down) n.group.position.addScaledVector(up, 0.03 * Math.sin(g.t * 2.3 + i));
      n.dir.lerp(v.set(d.dir[0], d.dir[1], d.dir[2]), 1 - Math.exp(-dt * 9)).normalize();
      z.copy(n.dir).negate(); x.crossVectors(up, z).normalize(); y.crossVectors(z, x);
      n.group.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z));
      if (down) { n.spin = Math.min(2.4, n.spin + dt * 5); n.group.rotateZ(n.spin); n.group.rotateX(n.spin * 0.4); } else n.spin = 0;
      const k = down ? 0 : blink;
      n.lampMat.color.setRGB(tone[0] * 2.4 * k + 0.03, tone[1] * 2.4 * k + 0.03, tone[2] * 2.4 * k + 0.03);
      n.glow.material.color.setRGB(tone[0], tone[1], tone[2]); n.glow.material.opacity = 0.7 * k;
      n.lamp.color.setRGB(tone[0], tone[1], tone[2]); n.lamp.intensity = 5 * k;
      if (down && g.t > n.smoke) {
        n.smoke = g.t + 0.35;
        const p = particles.at(d.pos);
        particles.P.puff(g.t, p, u.map((q) => q * 0.5), {life: 2.4, size: 0.1, grow: 4, color: [0.09, 0.09, 0.1], a: 0.35});
        if (Math.random() < 0.5) particles.P.streak(g.t, p, u.map((q) => q * 1.6 + (Math.random() - 0.5) * 2), {life: 0.35, size: 0.005, color: [0.6, 0.8, 1], a: 2.4, acc: u.map((q) => q * -6)});
      }
      if (n.hatch.visible) {
        n.hatch.position.set(d.hatch[0] - eye[0], d.hatch[1] - eye[1], d.hatch[2] - eye[2]).addScaledVector(v.set(...d.hatch_n), -0.22);
        n.hatch.quaternion.setFromUnitVectors(Z, v.set(...d.hatch_n));
      }
      // The aim: a thin red thread that stops short of the eyes.
      if (d.aim && !down) {
        const a = [d.pos[0], d.pos[1], d.pos[2]], w = sub(d.aim, a), L0 = Math.hypot(...w) || 1, L = L0 * Math.max(0.2, 1 - 1.4 / L0), q = norm(w);
        n.line.visible = true;
        n.line.position.set(a[0] + q[0] * L / 2 - eye[0], a[1] + q[1] * L / 2 - eye[1], a[2] + q[2] * L / 2 - eye[2]);
        n.line.scale.set(1, L, 1);
        n.line.quaternion.setFromUnitVectors(Y, v.set(q[0], q[1], q[2]));
        n.line.material.opacity = 0.2 + 0.6 * Math.min(1, (t - d.aim_t) / 0.7);
      }
    });
    bolts.forEach((m, i) => {
      const b = G.bolts?.[i];
      m.visible = !!b;
      if (!b) return;
      if (!heard.has(b.id)) { heard.add(b.id); W.sfx?.('droneShot', {gain: 0.7, at: b.from}); if (heard.size > 80) heard.delete(heard.values().next().value); }
      const k = Math.max(0, Math.min(1, (t - b.t0) / Math.max(1e-3, b.t1 - b.t0)));
      m.position.set(b.from[0] + (b.to[0] - b.from[0]) * k - eye[0], b.from[1] + (b.to[1] - b.from[1]) * k - eye[1], b.from[2] + (b.to[2] - b.from[2]) * k - eye[2]);
      const q = norm(sub(b.to, b.from));
      m.quaternion.setFromUnitVectors(Z, v.set(q[0], q[1], q[2]));
    });
  }
  return {draw, units};
}
