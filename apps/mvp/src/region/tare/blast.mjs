// A box of charges goes off: a white flash that lights the yard, fire that
// swells and goes dark, smoke, pieces of its walls that fly far over the moon and lie there for a
// while, a black burn on the ground. All of it is made once, before the first
// frame (ADR 0057); where it is and who is hurt is said by the core
// (region/tare.rs, the fact `tare_blast`).
import * as THREE from 'three';
import {glowSprite} from '../../outpost.mjs';
import {add, mad, dot, norm, sub, cross, clamp} from '../../game/math.mjs';

const N = 24, STAY = 45, BURN = 150, LIT = 1.2, GRAV = 1.62;
const WALLS = [0xa5231d, 0xa5231d, 0x7d1814, 0x15181b, 0x15181b, 0x59626a];
/** The glows: size, seconds, start colour, end colour, place beside the middle. */
const FIRE = [
  {size: 8.5, s: 0.2, a: [1, 0.96, 0.88], b: [1, 0.7, 0.4], at: [0, 0.2, 0]},
  {size: 7.5, s: 0.8, a: [1, 0.5, 0.13], b: [0.6, 0.08, 0.01], at: [0.3, 0.5, 0.1]},
  {size: 6, s: 1.1, a: [1, 0.4, 0.08], b: [0.4, 0.05, 0.01], at: [-0.5, 0.8, -0.2]},
  {size: 5, s: 1.5, a: [1, 0.32, 0.05], b: [0.25, 0.03, 0.01], at: [0.1, 1.3, 0.4]},
];

function burnTexture() {
  const c = document.createElement('canvas'), N2 = 256; c.width = c.height = N2;
  const x = c.getContext('2d', {willReadFrequently: true}), soft = (r, k) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(0.45, `rgba(0,0,0,${k * 0.62})`); g.addColorStop(1, 'rgba(0,0,0,0)'); return g; };
  const spot = (px, py, turn, long, wide, k) => { x.save(); x.translate(px, py); x.rotate(turn); x.scale(long, wide); x.fillStyle = soft(1, k); x.fillRect(-1, -1, 2, 2); x.restore(); };
  spot(128, 128, 0, 92, 92, 0.86);
  // Soft tongues of soot outward, longer and thinner the farther they lie: no even disc.
  for (let i = 0; i < 74; i++) { const a = i * 2.399, r = 22 + (i * 53 % 74), long = 18 + (i * 31 % 24); if (r + long < 124) spot(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a, long, 5 + (i * 17 % 11), 0.2 + (i % 5) * 0.045); }
  // The scene is mixed in light (ADR 0070): to look as dark as painted here, the plate has to be denser.
  const im = x.getImageData(0, 0, N2, N2); for (let i = 3; i < im.data.length; i += 4) im.data[i] = Math.round(255 * (1 - (1 - im.data[i] / 255) ** 2.2));
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createBlast(R) {
  const {view, g} = R, root = new THREE.Group();
  root.name = 'tare:blast'; view.scene.add(root);
  const box = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({roughness: 0.62, metalness: 0.25});
  const disc = new THREE.PlaneGeometry(1, 1), soot = new THREE.MeshBasicMaterial({map: burnTexture(), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3});
  // Three at a time: a chain of boxes goes off one after another.
  const sets = [0, 1, 2].map(() => {
    const G = new THREE.Group(), bits = new THREE.InstancedMesh(box, mat, N), burn = new THREE.Mesh(disc, soot), fire = FIRE.map((f) => glowSprite(new THREE.Color(...f.a), f.size, 1));
    for (let i = 0; i < N; i++) bits.setColorAt(i, new THREE.Color(WALLS[i % WALLS.length]));
    bits.frustumCulled = false; bits.castShadow = false; burn.renderOrder = 3; /* over the pools of light that lie on the ground */ for (const m of fire) m.renderOrder = 6; // before the smoke
    G.add(bits, burn, ...fire); G.visible = false; root.add(G);
    return {G, bits, burn, fire, t: 1e9, at: null, up: null, p: []};
  });
  // Its light on what stands near: one lamp for the newest of them (game/lights.mjs). It hangs in the group
  // and not in the scene itself: `view.warm` hides the scene's own children part by part and forgets the lamps.
  const lamp = new THREE.PointLight(0xffa860, 0, 40, 1.9); lamp.name = 'tare:burst'; lamp.userData.air = {unseen: true}; root.add(lamp);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Ax = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), Lie = new THREE.Quaternion(), Yaw = new THREE.Quaternion();
  const rnd = (a = 1, b = null) => (b == null ? (Math.random() * 2 - 1) * a : a + Math.random() * (b - a));

  return {
    /** `at` — the middle of the box, `up` — away from the ground, `low` — how far below the middle the ground is. */
    boom(at, up, low = 0.58) {
      const s = sets.reduce((a, b) => (b.t > a.t ? b : a));
      const x = norm(cross(up, Math.abs(up[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1])), y = cross(up, x);
      Object.assign(s, {t: 0, at: at.slice(), up: up.slice(), low});
      s.p = Array.from({length: N}, (_, i) => {
        const a = (i / N) * 6.283 + rnd(0.2), slow = i % 2 ? 1 : 0.38, h = rnd(1.6, 6.2) * slow, out = rnd(1.2, 6.5) * slow, wall = i % 3 === 0;
        return {p: add(at, add(x.map((v) => v * Math.cos(a) * 0.4), y.map((v) => v * Math.sin(a) * 0.4))), v: add(add(x.map((v) => v * Math.cos(a) * out), y.map((v) => v * Math.sin(a) * out)), up.map((v) => v * h)), ax: norm([rnd(), rnd(), rnd()]), w: rnd(2, 9), a: rnd(3), size: wall ? [rnd(0.28, 0.5), 0.03, rnd(0.24, 0.42)] : [rnd(0.05, 0.12), rnd(0.05, 0.1), rnd(0.12, 0.5)], still: false, flat: 0, yaw: rnd(3)};
      });
      s.G.visible = true;
      s.bits.count = N; s.burn.visible = true; s.burn.scale.setScalar(rnd(3.6, 4.4));
      s.burn.quaternion.setFromUnitVectors(Z, Ax.set(up[0], up[1], up[2]));
      for (let i = 0; i < 26; i++) {
        const v = add(add(x.map((q) => q * rnd(1.6)), y.map((q) => q * rnd(1.6))), up.map((q) => q * rnd(0.4, 2.2)));
        R.dust.emit({p: add(at, v.map((q) => q * 0.18)), v, n: 1, spread: 0.4, size: rnd(0.35, 0.75), life: rnd(1.6, 3.4), kind: 'smoke', jitter: 0.3});
      }
      for (let i = 0; i < 34; i++) {
        const v = add(add(x.map((q) => q * rnd(5)), y.map((q) => q * rnd(5))), up.map((q) => q * rnd(1, 7)));
        R.dust.emit({p: at, v, n: 1, spread: 0.6, size: rnd(0.03, 0.07), life: rnd(0.7, 2.2), kind: i % 3 ? 'spark' : 'ember', jitter: 0.25});
      }
      R.dust.emit({p: mad(at, up, -low + 0.05), v: up.map((q) => q * 0.8), n: 14, spread: 3.4, size: 0.4, life: 2.6, kind: 'dust', jitter: 0.8});
    },
    step(dt) {
      for (const s of sets) {
        if (!s.G.visible) continue;
        s.t += dt;
        if (s.t > BURN) { s.G.visible = false; continue; }
        if (s.t > STAY) { s.bits.count = 0; continue; }
        for (const b of s.p) {
          if (b.still) { b.flat = Math.min(1, b.flat + dt * 4); continue; } // the last roll, onto its flat side
          b.v = mad(b.v, s.up, -GRAV * dt); b.p = mad(b.p, b.v, dt); b.a += b.w * dt;
          const h = dot(sub(b.p, s.at), s.up) + s.low;
          if (h < 0.05 && dot(b.v, s.up) < 0) {
            const vn = dot(b.v, s.up);
            b.p = mad(b.p, s.up, 0.05 - h);
            b.v = mad(b.v, s.up, -1.3 * vn).map((q) => q * 0.5); b.w *= 0.4;
            if (Math.hypot(...b.v) < 0.5) { b.still = true; b.p = mad(b.p, s.up, b.size[1] * 0.5 - 0.04); }
          }
        }
      }
    },
    draw(eye) {
      const last = sets.reduce((a, b) => (b.t < a.t ? b : a));
      lamp.intensity = last.G.visible && last.t < LIT ? 420 * (1 - last.t / LIT) ** 2 : 0;
      if (lamp.intensity > 0) lamp.position.set(...mad(sub(last.at, eye), last.up, 1.1));
      for (const s of sets) {
        if (!s.G.visible) continue;
        const o = sub(s.at, eye);
        s.burn.position.set(...mad(o, s.up, 0.03 - s.low));
        s.fire.forEach((m, i) => {
          const f = FIRE[i], k = s.t / f.s;
          m.visible = k < 1;
          if (k >= 1) return;
          // A little nearer to the eyes than it is, and as much smaller: the ground cuts its soft rim and not its middle.
          const p = mad(add(o, f.at), s.up, 0.5 + k * 0.9), near = 1 - Math.min(0.45, 3.5 / (Math.hypot(...p) || 1));
          m.position.set(p[0] * near, p[1] * near, p[2] * near);
          m.scale.setScalar(f.size * (0.45 + 0.75 * Math.sqrt(k)) * near);
          m.material.opacity = clamp(1.25 * (1 - k), 0, 1);
          m.material.color.setRGB(f.a[0] + (f.b[0] - f.a[0]) * k, f.a[1] + (f.b[1] - f.a[1]) * k, f.a[2] + (f.b[2] - f.a[2]) * k).multiplyScalar(i ? 2 - k : 5);
        });
        if (s.bits.count) {
          s.p.forEach((b, i) => {
            const q = sub(b.p, eye);
            Q.setFromAxisAngle(Ax.set(b.ax[0], b.ax[1], b.ax[2]), b.a);
            if (b.flat > 0) Q.slerp(Lie.setFromUnitVectors(Y, Ax.set(s.up[0], s.up[1], s.up[2])).multiply(Yaw.setFromAxisAngle(Y, b.yaw)), b.flat);
            s.bits.setMatrixAt(i, M4.compose(P.set(q[0], q[1], q[2]), Q, S.set(b.size[0], b.size[1], b.size[2])));
          });
          s.bits.instanceMatrix.needsUpdate = true;
        }
      }
      void g;
    },
  };
}
