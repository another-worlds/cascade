// The outpost «Рудный-7» on the moon (showcase stage 5): what moves and what
// tells who holds it — the comm mast with its light (red blinking: captured;
// green: free), red warning beacons on the modules (they turn while the alarm
// is on), the door broken out of its track, the lights of the yard, stones on
// the field. The machines, the crates and the room are models (stage 7:
// models/make_rudny.py, models/make_post.py). In the outpost's frame, y up.
//
// buildOutpostExtras(place, {group, detail, batch, detailBatch, colliders,
// animated}) → {set({alarm, cleared}), mastTop, state}
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {std, C} from './places.mjs';

/** A soft round glow texture for sprites (made once). */
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.2, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

export function glowSprite(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}));
  s.scale.setScalar(size);
  return s;
}

const RED = new THREE.Color(1, 0.12, 0.08);
const GREEN = new THREE.Color(0.2, 1, 0.45);
const AMBER = new THREE.Color(1, 0.62, 0.2);

/** A stone: a ball of flat facets pushed in and out, wider than tall, sunk a little. */
function stoneGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.attributes.position, v = new THREE.Vector3();
  let s = seed * 7919 + 13;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const cuts = Array.from({length: 13}, () => ({n: new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(), d: 0.62 + rnd() * 0.3}));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const c of cuts) { const over = v.dot(c.n) - c.d; if (over > 0) v.addScaledVector(c.n, -over * 0.92); }
    v.multiplyScalar(1 + 0.03 * Math.sin(v.x * 9 + seed) * Math.cos(v.z * 11 - v.y * 7));
    p.setXYZ(i, v.x, v.y * 0.72, v.z);
  }
  g.computeVertexNormals();
  return g;
}
function buildStones(group) {
  const mat = std('moonstone', 0xb4b2ae, 0.95, 0);
  let s = 4242;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < 3; k++) {
    const n = 150;
    const mesh = new THREE.InstancedMesh(stoneGeometry(k + 1), mat, n);
    for (let i = 0; i < n;) {
      const a = rnd() * Math.PI * 2, r = 45 + 185 * Math.sqrt(rnd());
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (x > -66 && x < 112 && z > -44 && z < 116) continue; // the machine, the solar field, the trucks' yard
      if (x > 0 && Math.abs(z - Math.min(37, 37 - (x - 150) * 0.4)) < 9) continue; // the ore road
      const size = 0.12 + 1.9 * rnd() ** 7;
      e.set(0, rnd() * 6.28, (rnd() - 0.5) * 0.5);
      m4.compose(new THREE.Vector3(x, size * 0.28, z), q.setFromEuler(e), new THREE.Vector3(size, size * (0.8 + 0.4 * rnd()), size * (0.8 + 0.5 * rnd())));
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, new THREE.Color().setScalar(0.75 + 0.35 * rnd()));
      i++;
    }
    mesh.computeBoundingSphere();
    mesh.name = 'stones';
    group.add(mesh);
  }
}

export function buildOutpostExtras(place, {group, detail, batch, detailBatch, colliders, animated}) {
  const d = (place.decor ?? []).find((x) => x.kind === 'outpost') ?? {};
  const graphite = std('graphite', C.graphite, 0.45, 0.4);
  const panel = std('outpost_panel', 0xaeb4ba, 0.5, 0.2);
  const orange = std('outpost_orange', C.orange, 0.5, 0.15);
  const door = d.door ?? [0, 0, -8];
  // The door slab: forced, half out of its track and leaning on the wall.
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.5, 0.12), panel);
  slab.position.set(door[0] + 2.2, 1.22, door[2] + 0.25);
  slab.rotation.set(0, 0.15, -0.08);
  detail.add(slab);
  colliders.push({type: 'box', min: [door[0] + 1.5, 0, door[2] + 0.1], max: [door[0] + 2.9, 2.5, door[2] + 0.45], id: 'outpost_door_slab'});
  const flood = (pos, color, intensity, distance) => {
    const l = new THREE.PointLight(color, intensity, distance, 2);
    l.position.set(...pos);
    group.add(l);
    return l;
  };
  // Under the conveyor and under the pipe bridge: the yard's own lamps.
  flood([1, 6.4, 23], 0xffe9c8, 260, 46);
  flood([4, 5.8, 1], 0xffe3bd, 200, 40);
  // Inside the room: for what is not baked (the gunman, the carbine).
  flood([0, 3.0, -13], 0xe6f4ff, 14, 12);
  // The alarm's red wash over the yard (its intensity follows the alarm).
  const alarmLight = flood([0, 7, -6], 0xff2a1a, 0, 55);

  // --- the comm mast: a lattice, a dish, the top light.
  const mast = new THREE.Group();
  mast.name = 'outpost-mast';
  const [mx, my, mz] = d.mast ?? [-18, 0, -2];
  const H = d.mast_h ?? 22;
  mast.position.set(mx, my, mz);
  // The lattice is one mesh: one draw.
  const rods = [];
  const rod = (geo, pos, rot = [0, 0, 0]) => rods.push(geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1))));
  for (const [sx, sz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) rod(new THREE.CylinderGeometry(0.06, 0.06, H, 6), [sx, H / 2, sz]);
  for (let y = 1; y < H; y += 1.6) for (const s of [-0.35, 0.35]) {
    rod(new THREE.BoxGeometry(0.05, 0.05, 1.0), [s, y, 0], [0.7, 0, 0]);
    rod(new THREE.BoxGeometry(0.05, 0.05, 1.0), [0, y, s], [0, Math.PI / 2, 0.7]);
  }
  rod(new THREE.CylinderGeometry(0.03, 0.03, 3, 5), [0, H + 1.5, 0]);
  mast.add(new THREE.Mesh(mergeGeometries(rods), graphite));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 8, 0, Math.PI * 2, 0, 0.9), panel);
  dish.position.set(0.6, H - 5, 0.4); dish.rotation.set(-1.2, 0.6, 0); mast.add(dish);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.6, 12), orange);
  band.position.y = H - 1.2; mast.add(band);
  const lampMat = new THREE.MeshBasicMaterial({color: RED.clone().multiplyScalar(3), toneMapped: false});
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 8), lampMat);
  lamp.position.y = H + 0.2; mast.add(lamp);
  const halo = glowSprite(RED, 7, 0.9);
  halo.position.y = H + 0.2; mast.add(halo);
  group.add(mast);

  // --- red warning beacons on the modules: a cap with two turning lamps.
  const beacons = [];
  for (const [x, y, z] of d.beacons ?? []) {
    const b = new THREE.Group();
    b.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.3, 12), graphite);
    base.position.y = 0.15; b.add(base);
    const capMat = new THREE.MeshBasicMaterial({color: RED.clone().multiplyScalar(1.5), toneMapped: false, transparent: true, opacity: 0.9});
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.35, 12), capMat);
    cap.position.y = 0.48; b.add(cap);
    const spin = new THREE.Group(); spin.position.y = 0.5; b.add(spin);
    const s1 = glowSprite(RED, 3.2, 0.9); s1.position.set(0.5, 0, 0); spin.add(s1);
    const s2 = glowSprite(RED, 3.2, 0.9); s2.position.set(-0.5, 0, 0); spin.add(s2);
    group.add(b);
    beacons.push({b, cap, capMat, spin, s: [s1, s2]});
  }

  // --- stones on the field round the outpost: a few shapes, many copies, never
  // on the apron, the pad or the way between them (the body walks through none).
  buildStones(group);

  const state = {alarm: false, cleared: false, t: 0};
  function set(o = {}) {
    Object.assign(state, o);
  }
  // Animate on the place's clock (drawn or not, the lights follow the state).
  function tick(t) {
    state.t = t;
    // The mast's top light: red blinking while captured, steady green once free.
    if (state.cleared) {
      lampMat.color.copy(GREEN).multiplyScalar(3);
      halo.material.color.copy(GREEN);
      halo.material.opacity = 0.95;
      halo.scale.setScalar(8);
    } else {
      const on = (t % 1.2) < 0.6;
      lampMat.color.copy(RED).multiplyScalar(on ? 3 : 0.4);
      halo.material.color.copy(RED);
      halo.material.opacity = on ? 0.95 : 0.12;
      halo.scale.setScalar(7);
    }
    // The beacons: turning red in an alarm, a slow amber pulse while quiet, off once free.
    for (const bc of beacons) {
      if (state.cleared) {
        bc.capMat.color.copy(GREEN).multiplyScalar(0.6);
        for (const s of bc.s) s.visible = false;
      } else if (state.alarm) {
        bc.capMat.color.copy(RED).multiplyScalar(2);
        bc.spin.rotation.y = t * 7;
        for (const s of bc.s) { s.visible = true; s.material.color.copy(RED); s.material.opacity = 0.95; }
      } else {
        const k = 0.5 + 0.5 * Math.sin(t * 2.2);
        bc.capMat.color.copy(AMBER).multiplyScalar(0.6 + 0.8 * k);
        for (const s of bc.s) { s.visible = true; s.material.color.copy(AMBER); s.material.opacity = 0.25 + 0.3 * k; }
        bc.spin.rotation.y = 0;
      }
    }
    alarmLight.intensity = state.alarm && !state.cleared ? 160 * (0.55 + 0.45 * Math.sin(t * 7)) : 0;
  }
  // On the place's clock (buildPlace runs `animated` each frame).
  animated.push(tick);
  return {set, tick, state, mastTop: [mx, my + H + 0.2, mz], beacons: beacons.length};
}
