// Round the approach corridor of berth Д1: the station's freight shuttles on
// their lane (the core moves them by world time, mvp/atc.rs; here the same
// line is drawn) and the berth's two turrets, whose lights follow a ship
// that broke the rule, with their bolts. Clean graphite and orange hulls,
// two draw calls for all shuttles.
import * as THREE from 'three';
import {dist, norm, sub} from '../game/math.mjs';
import {glowSprite} from '../outpost.mjs';
import {painter} from './geo.mjs';

const GRAPHITE = 0x3b4249, LIGHT = 0xc9d0d4, ORANGE = 0xe8752a, DARK = 0x1c2126;

/** A robot freight shuttle, nose −z, 5.2 × 4.4 × 11 m. */
function shuttleGeometry() {
  const p = painter();
  // The spine with the drive block, a box of cargo under it, four pods.
  p.slab(LIGHT, [3.2, 1.5, 9.4], [0, 1.1, 0.2]);
  p.slab(GRAPHITE, [2.5, 1.1, 1.8], [0, 1.0, -4.6], [0.12, 0, 0]);
  p.slab(ORANGE, [3.7, 2.4, 6.2], [0, -0.85, 0.2], [0, 0, 0], 0.16);
  for (const z of [-2.0, 0.2, 2.4]) p.box(DARK, [3.76, 0.1, 0.14], [0, -0.85, z]);
  for (const z of [-2.9, 3.3]) p.slab(GRAPHITE, [4.1, 2.75, 0.34], [0, -0.8, z], [0, 0, 0], 0.3);
  p.slab(GRAPHITE, [3.0, 2.2, 1.7], [0, 0.4, 4.4]);
  for (const x of [-1, 1]) for (const z of [-3.4, 3.7]) {
    p.slab(GRAPHITE, [0.95, 0.95, 2.6], [x * 2.1, 1.25, z], [0, 0, 0], 0.28);
    p.cyl(DARK, 0.4, 0.46, 0.4, [x * 2.1, 1.25, z + 1.45], [Math.PI / 2, 0, 0]);
  }
  for (const x of [-1, 1]) p.cyl(DARK, 0.55, 0.66, 0.6, [x * 0.8, 0.45, 5.4], [Math.PI / 2, 0, 0]);
  return p.build();
}
/** What glows on it: nose bar, drive nozzles, side lamps. */
function shuttleLights() {
  const p = painter();
  p.box(0xffffff, [1.7, 0.16, 0.08], [0, 1.0, -5.55]);
  for (const x of [-1, 1]) {
    p.cyl(0x7fd8ff, 0.44, 0.44, 0.06, [x * 0.8, 0.45, 5.72], [Math.PI / 2, 0, 0]);
    p.box(0xffa53a, [0.06, 0.12, 1.1], [x * 1.92, 0.42, 0.2]);
  }
  return p.build();
}

/** A turret of the berth: a base ring and a head with two barrels and the light. */
function turretParts() {
  const base = painter()
    .cyl(GRAPHITE, 1.0, 1.25, 0.7, [0, 0.35, 0], undefined, 28)
    .cyl(LIGHT, 0.78, 0.78, 0.3, [0, 0.85, 0], undefined, 28).build();
  // The head turns about its centre, barrels toward −z.
  const head = painter()
    .slab(LIGHT, [1.5, 1.05, 1.9], [0, 0, 0.25], undefined, 0.24)
    .slab(GRAPHITE, [2.1, 0.5, 0.9], [0, 0, 0.15], undefined, 0.12)
    .cyl(DARK, 0.13, 0.16, 2.3, [-0.82, 0, -1.2], [Math.PI / 2, 0, 0])
    .cyl(DARK, 0.13, 0.16, 2.3, [0.82, 0, -1.2], [Math.PI / 2, 0, 0])
    .cyl(DARK, 0.36, 0.3, 0.34, [0, 0.02, -0.82], [Math.PI / 2, 0, 0]).build();
  return {base, head};
}

export function createTraffic({core, game, view, work}) {
  const W = work.W;
  const station = view.built.station;
  const info = JSON.parse(core.act(JSON.stringify({kind: 'atc_info', actor_pos: game.ship.pos})));
  if (!station || !info.ok || !info.shuttles) return {draw() {}, near: () => Infinity, info: null};
  const lane = info.lane, total = lane.way[lane.way.length - 1];
  const n = info.shuttles;
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.52, metalness: 0.12});
  const glowMat = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  const hulls = new THREE.InstancedMesh(shuttleGeometry(), mat, n);
  const lamps = new THREE.InstancedMesh(shuttleLights(), glowMat, n);
  hulls.name = lamps.name = 'dock:shuttles';
  hulls.frustumCulled = lamps.frustumCulled = false;
  station.group.add(hulls, lamps);
  // Far off a shuttle is a warm dot, so the traffic reads from the approach.
  const dotPos = new Float32Array(n * 3);
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));
  const dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({color: 0xffb56a, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false}));
  dots.name = 'dock:shuttle-dots'; dots.frustumCulled = false;
  station.group.add(dots);

  const {base, head} = turretParts();
  const turrets = (W.st.atc?.turrets ?? [{pos: [-23.6, 19.2, 22]}, {pos: [23.6, 19.2, 22]}]).map((t) => {
    const group = new THREE.Group();
    group.name = 'dock:turret';
    group.position.set(t.pos[0], t.pos[1] - 1.2, t.pos[2]);
    const top = new THREE.Mesh(head, mat);
    top.position.y = 1.55;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({color: 0x223038, toneMapped: false}));
    lens.position.z = -1.0; lens.rotation.y = Math.PI;
    // The beam: a long open cone that fades along its length.
    const beamGeo = new THREE.CylinderGeometry(0.28, 9, 260, 24, 1, true);
    beamGeo.rotateX(Math.PI / 2); beamGeo.translate(0, 0, -131);
    beamGeo.rotateZ(0);
    const beam = new THREE.Mesh(beamGeo, beamMaterial());
    beam.visible = false; beam.renderOrder = 7;
    const glow = glowSprite(new THREE.Color(0xe8f4ff), 5, 0);
    glow.position.z = -1.2;
    const spot = new THREE.SpotLight(0xe6f2ff, 0, 900, 0.045, 0.5, 0.6);
    spot.position.z = -1.1;
    spot.target.position.set(0, 0, -100);
    top.add(lens, beam, glow, spot, spot.target);
    group.add(new THREE.Mesh(base, mat), top);
    station.group.add(group);
    return {group, top, lens, beam, glow, spot, dir: new THREE.Vector3(0, 0.2, 1), k: 0};
  });

  // The turrets' bolts, in the system frame.
  const fx = new THREE.Group();
  fx.name = 'dock:turret-bolts';
  view.scene.add(fx);
  const boltGeo = new THREE.CylinderGeometry(0.16, 0.16, 11, 8);
  boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0xffa040).multiplyScalar(3), toneMapped: false});
  const bolts = Array.from({length: 4}, () => { const m = new THREE.Mesh(boltGeo, boltMat); m.visible = false; m.frustumCulled = false; fx.add(m); return m; });
  const heard = new Set();

  const m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3();
  const Z = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), q = new THREE.Quaternion();
  let nearest = Infinity;

  /** The place-local point and direction `s` metres along the lane (as the core's Lane::at). */
  function at(s, p, d) {
    s = ((s % total) + total) % total;
    let lo = 0, hi = lane.way.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (lane.way[mid] <= s) lo = mid; else hi = mid; }
    const a = lane.points[lo], b = lane.points[(lo + 1) % lane.points.length];
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const L = d.length() || 1;
    d.divideScalar(L);
    p.set(a[0], a[1], a[2]).addScaledVector(d, s - lane.way[lo]);
  }

  function draw(eye, dt) {
    if (!station.group.visible) return;
    const far = dist(station.origin, eye);
    const on = far < 14_000;
    hulls.visible = lamps.visible = dots.visible = on;
    for (const t of turrets) t.group.visible = far < 2_500;
    if (!on) { nearest = Infinity; return; }
    const t = game.ship.t;
    const F = game.g.frames.station;
    const e = F.toLocal(eye);
    nearest = Infinity;
    for (let i = 0; i < n; i++) {
      at((i * total) / n + t * info.speed, v, z);
      z.negate();
      x.crossVectors(up, z).normalize();
      y.crossVectors(z, x);
      m4.makeBasis(x, y, z).setPosition(v);
      hulls.setMatrixAt(i, m4); lamps.setMatrixAt(i, m4);
      const d = Math.hypot(v.x - e[0], v.y - e[1], v.z - e[2]);
      nearest = Math.min(nearest, d);
      dotPos[i * 3] = v.x; dotPos[i * 3 + 1] = d < 260 ? -1e6 : v.y; dotPos[i * 3 + 2] = v.z;
    }
    hulls.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
    dotGeo.attributes.position.needsUpdate = true;
    // The turrets turn after the ship; their lights come up in a third of a second.
    const st = W.st.atc;
    turrets.forEach((T, i) => {
      const w = st?.turrets?.[i];
      if (!w) return;
      v.set(w.dir[0], w.dir[1], w.dir[2]);
      T.dir.lerp(v, 1 - Math.exp(-dt * 7)).normalize();
      z.copy(T.dir).negate();
      x.crossVectors(up, z).normalize();
      y.crossVectors(z, x);
      T.top.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z));
      T.k += ((w.lit ? 1 : 0) - T.k) * (1 - Math.exp(-dt * 6));
      const k = T.k;
      T.beam.visible = k > 0.02;
      T.beam.material.uniforms.uK.value = k;
      T.glow.material.opacity = k;
      T.lens.material.color.setRGB(0.13 + 2.4 * k, 0.19 + 2.5 * k, 0.22 + 2.6 * k);
      T.spot.intensity = 900 * k;
    });
    // Bolts.
    const list = st?.bolts ?? [];
    bolts.forEach((m, i) => {
      const b = list[i];
      m.visible = !!b && t < b.t1;
      if (!m.visible) return;
      if (!heard.has(b.id)) {
        heard.add(b.id);
        if (heard.size > 100) heard.delete(heard.values().next().value);
        W.sfx?.('bolt', {gain: 0.5, at: b.from});
      }
      const k = Math.max(0, Math.min(1, (t - b.t0) / Math.max(1e-3, b.t1 - b.t0)));
      m.position.set(b.from[0] + (b.to[0] - b.from[0]) * k - eye[0], b.from[1] + (b.to[1] - b.from[1]) * k - eye[1], b.from[2] + (b.to[2] - b.from[2]) * k - eye[2]);
      const d = norm(sub(b.to, b.from));
      m.quaternion.copy(q.setFromUnitVectors(Z, v.set(d[0], d[1], d[2])));
    });
  }
  /** The shuttles within `range` for the radar, ship-local. */
  function around(S, range, out) {
    if (dist(station.origin, S.pos) > 14_000) return;
    const F = game.g.frames.station;
    for (let i = 0; i < n; i++) {
      at((i * total) / n + S.t * info.speed, v, z);
      const l = game.shipLocal(F.toSys([v.x, v.y, v.z]));
      if (Math.hypot(l[0], l[1], l[2]) < range) out.push({x: Math.round(l[0]), y: Math.round(l[1]), z: Math.round(l[2]), kind: 'shuttle'});
    }
  }
  return {draw, near: () => nearest, info, turrets, around};
}

function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {uK: {value: 0}},
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        vT = clamp(-position.z / 261.0, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uK; varying float vT; varying vec3 vN; varying vec3 vV;
      void main() {
        #include <logdepthbuf_fragment>
        float rim = pow(abs(dot(vN, vV)), 1.5);
        gl_FragColor = vec4(vec3(0.82, 0.92, 1.0) * rim * pow(max(1.0 - vT, 0.0), 1.6) * 0.34 * uK, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
