// The world's lamps on a fixed set of lights. three.js writes the number of
// lights into every lit shader, so a lamp that came into the world (a place
// drawn from 1 500 km, the landing light) rebuilt all of them at once: the
// picture stood still for up to six seconds at the quantum exit (measured on
// the live route, 22.12). Here the places and the ship keep their lamps as
// plain sources (position, colour, strength), and each frame the ones that
// reach the eyes best are copied onto POINTS point lights and SPOTS spots
// that never come or go. A lamp with a shade (a kit's lamp that has a
// direction, kit.mjs) takes one of the first CONES spots: people walk from one
// patch of light into the next.
import * as THREE from 'three';

const POINTS = 6, SPOTS = 2;
/** The first spots carry shaded lamps: their straight light is baked into the kits already. */
export const CONES = 5;
/** A layer no camera draws: a light on it is a source, not a light of the scene. */
export const SOURCE = 31;

/** A page may ask for fewer lights than the game: each one is a loop in every lit shader. */
export function createLightPool(scene, {points = POINTS, cones = CONES, spots = SPOTS} = {}) {
  const sources = {point: [], cone: [], spot: []};
  const pool = {point: [], cone: [], spot: []};
  for (let i = 0; i < points; i++) {
    const l = new THREE.PointLight(0xffffff, 0, 1, 2);
    l.name = 'pool-point';
    pool.point.push(l); scene.add(l);
  }
  for (let i = 0; i < cones + spots; i++) {
    const l = new THREE.SpotLight(0xffffff, 0, 1, 0.5, 0.5, 2);
    l.name = 'pool-spot';
    pool[i < cones ? 'cone' : 'spot'].push(l); scene.add(l, l.target);
  }
  const ours = new Set([...pool.point, ...pool.cone, ...pool.spot]);

  /** Take every lamp under `root` as a source (new things of the world: call again). */
  function adopt(root) {
    root.traverse((o) => {
      if (!(o.isPointLight || o.isSpotLight) || ours.has(o) || o.userData.source) return;
      o.userData.source = true;
      o.layers.set(SOURCE);
      sources[o.isSpotLight ? 'spot' : o.userData.air?.dir ? 'cone' : 'point'].push(o);
    });
  }

  const p = new THREE.Vector3();
  /** The lamps near the eyes, for the air they shine in (air.mjs): {s, out, x, y, z}, system axes. */
  const all = [];
  function shown(o) {
    let top = o;
    for (let q = o; q; q = q.parent) { if (!q.visible) return false; top = q; }
    return top === scene;
  }
  /** Each frame, after the world is placed round the eyes (the scene's origin). */
  function update() {
    all.length = 0;
    for (const kind of ['point', 'cone', 'spot']) {
      const near = [];
      for (const s of sources[kind]) {
        if (!(s.intensity > 0) || !shown(s)) continue;
        s.getWorldPosition(p);
        // How far the eyes are outside the lamp's reach (negative: inside).
        const out = p.length() - (s.distance || 1e4);
        if (out < 400) near.push({s, out, x: p.x, y: p.y, z: p.z});
      }
      near.sort((a, b) => a.out - b.out);
      if (kind !== 'spot') all.push(...near);
      pool[kind].forEach((l, i) => {
        const n = near[i];
        if (!n) { l.intensity = 0; return; }
        const {s} = n;
        l.position.set(n.x, n.y, n.z);
        l.color.copy(s.color); l.intensity = s.intensity; l.distance = s.distance; l.decay = s.decay;
        if (kind === 'spot') {
          l.angle = s.angle; l.penumbra = s.penumbra;
          s.target.getWorldPosition(l.target.position);
        }
        if (kind === 'cone') {
          const a = s.userData.air;
          l.angle = Math.acos(a.from); l.penumbra = 1 - Math.acos(a.to) / l.angle;
          l.target.position.set(...a.dir).transformDirection(s.matrixWorld).add(l.position);
        }
      });
    }
  }
  return {adopt, update, sources, near: all};
}
