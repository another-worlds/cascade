// Drawing the one world: renderer, planet, moon, air, clouds, stars, belt,
// the four places and the ship, all placed each frame relative to the eyes
// (floating origin, ADR 0003): the camera stays at the scene origin, every
// group gets position = anchorWorld − cameraWorld computed in f64.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {createBody as createTerrain, createAtmosphere, createClouds, createStars, SUN_DIR} from '../planet.mjs';
import {createBelt} from '../belt.mjs';
import {buildPlace, setDusk} from '../places.mjs';
import {buildAnyPlace} from '../region/places.mjs';
import {buildShip} from '../ship.mjs';
import {SUN_NOW, dayOf, turnSun} from './day.mjs';
import {R_P, MOON_C, R_M, MODE} from './frames.mjs';
import {dist, norm} from './math.mjs';
import {createShadows} from './shadows.mjs';
import {createLightPool} from './lights.mjs';
import {createPrepare, cardDone} from './prepare.mjs';
import {lampLoop} from './lamp-loop.mjs';
import {placeSeen, lamps as met} from './walk.mjs';
import {createSeen} from '../region/seen.mjs';
import {shipContact} from './contact.mjs';
import {patchAir, markAdditive, airUniform, sunThroughHaze, NEAR} from './haze.mjs';
import {createAir} from './air.mjs';
import {lookOf} from './looks.mjs';

// Reversed depth where the browser can (EXT_clip_control): a point near and a
// moon far away stand in one buffer, and the card skips what is hidden before
// it shades it; the logarithmic buffer writes its depth in every shader and
// loses that. `?depth=log` asks for the old one.
const DEPTH = !/[?&]depth=log/.test(globalThis.location?.search ?? '') && !!document.createElement('canvas').getContext('webgl2')?.getExtension('EXT_clip_control') ? {reversedDepthBuffer: true} : {logarithmicDepthBuffer: true};

const tq = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0]);

/** `opts.canvas`: the page's own; `opts.pause(words)`: before each part of the world, so the page answers meanwhile (main.mjs). */
export async function createView(world, places, opts = {}) {
  lampLoop();
  const renderer = new THREE.WebGLRenderer({canvas: opts.canvas, antialias: false, ...DEPTH, preserveDrawingBuffer: !!opts.preserve});
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false; // the sky's own pass must not reset the counts
  if (!opts.canvas) document.body.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(opts.fov ?? 75, 16 / 9, 0.05, 1e12);
  camera.position.set(0, 0, 0);
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false; // render() below places what is seen (walk.mjs)
  scene.background = new THREE.Color(0, 0, 0);
  // Three's fog only switches its chunk on: what it does is the smog of
  // haze.mjs (always there, so no material is rebuilt when it comes and goes).
  scene.fog = new THREE.FogExp2(0x000000, 0);

  let lite = !!opts.lite;
  function resize() {
    // 3D drawn at 1080 lines whatever the window (ADR 0014); lite: 720.
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio((lite ? 720 : 1080) / h);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    air?.resize();
  }
  let air = null;
  addEventListener('resize', resize);
  resize();

  // ---- sky and bodies
  const atmo = createAtmosphere(R_P, 100_000, SUN_DIR, {density: 0.4});
  atmo.addOccluder({centre: MOON_C, radius: R_M});
  const planet = createTerrain(world, 0, {atmosphere: atmo});
  const moon = createTerrain(world, 1, {atmosphere: atmo});
  const clouds = createClouds(atmo);
  const stars = createStars(atmo);
  const belt = createBelt(world, {atmosphere: atmo});
  scene.add(atmo.group, planet.group, moon.group, clouds.group, stars.group, belt.group);

  // ---- light: the sun, the sky's fill, reflections
  const SUN = SUN_NOW; // it goes round the horizon of the moon (day.mjs)
  const sun = new THREE.DirectionalLight(0xffffff, 3.2);
  sun.position.set(SUN[0] * 1000, SUN[1] * 1000, SUN[2] * 1000);
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x5a5a4a, 0.7);
  const ambient = new THREE.AmbientLight(0x8090a0, 0.12);
  scene.add(hemi, ambient);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  // From here on every material is made for the light target (haze.mjs, air.mjs).
  patchAir();
  setDusk(0.3);
  // The sun's shadows (shadows.mjs): off in the lite mode.
  const shadows = createShadows({renderer, scene, sun, SUN});
  if (lite) shadows.set(false);
  let sweepT = -1e9;
  // Every lamp of the places and the ship shines through a fixed set of lights (lights.mjs).
  const lamps = createLightPool(scene);
  // A lamp that came with a new thing (a car, the box of a broken wheel) becomes a source before the first picture with it: one lamp more in the scene, and every program is built anew.
  met.take = lamps.adopt;
  air = createAir({renderer, camera, lamps});
  air.resize();
  air.prepare();
  // From here on all the lights are there: each new part hands its programs to the card at once (prepare.mjs).
  const prepare = createPrepare({renderer, scene, camera, target: air.target, adopt: (root) => { lamps.adopt(root); markAdditive(root); }});
  prepare();

  // ---- places
  const built = {};
  for (const [id, P] of Object.entries(places)) {
    if (!P || typeof P !== 'object' || !P.frame) continue;
    await opts.pause?.(P.name);
    const b = buildAnyPlace(id, P, buildPlace);
    const F = P.frame;
    b.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.x), new THREE.Vector3(...F.y), new THREE.Vector3(...F.z)));
    b.origin = F.origin.slice();
    b.frame = F;
    b.cut = (P.decor ?? []).find((d) => d.kind === 'kit' && d.cut)?.cut ?? null;
    b.cuts = P.cuts?.length ? P.cuts : null; // ways down into the moon's ground
    b.under = b.cuts ? (P.flatten?.radius ?? 0) * 0.95 : 0; // the flat land over its rooms
    for (const k of [...b.anchors.kits ?? [], b.anchors.line, b.anchors.ring]) if (k) k.material.envMap = scene.environment;
    scene.add(b.group);
    built[id] = b;
    prepare(b.group);
  }
  const pits = Object.values(built).filter((b) => b.cuts);

  // ---- the ship
  await opts.pause?.('Корабль');
  const ship = buildShip();
  ship.cabin.material.envMap = scene.environment;
  scene.add(ship.group);
  const contact = shipContact(ship);

  // What no opening shows to the eyes is left out of the picture (region/seen.mjs).
  const seen = createSeen({renderer, scene, camera, built, ship: ship.group, sun, shadows});

  // ---- quantum marker on the canopy glass and speed streaks
  const marker = makeMarker();
  ship.group.add(marker.group);
  const streaks = makeStreaks();
  scene.add(streaks.group);

  // ---- per-frame placement
  const lastCam = [0, 0, 0];
  // Eyes inside the station's ring: a closed world of its own. Nothing of the outside is drawn (render()).
  let sealed = false;
  let lastT = 0, polar = false, shade = 0, shadeTo = 0, shadeT = -9;
  /** How much of the sun is over the hills where the eyes are, 0…1. */
  function overHills(eye) {
    let k = 1;
    for (const d of [120, 260, 520, 900, 1500, 2400, 3800, 6000]) {
      const p = [0, 1, 2].map((i) => eye[i] + SUN[i] * d), h = moon.altitude(p).altitude;
      k = Math.min(k, 0.5 + h / (d * 0.02));
      if (k <= 0) return 0;
    }
    return Math.max(0, Math.min(1, k));
  }
  function place(cameraWorld, camQuat, shipPose, t) {
    let here = null, hereD = Infinity;
    const dt = Math.max(0, Math.min(0.2, t - lastT));
    lastT = t;
    if (!polar && built.settlement) { polar = true; dayOf(built.settlement.origin.map((v, i) => v - MOON_C[i])); }
    // The sun goes by the world's time, as the clocks do: the core may have lived on without the page.
    if (turnSun(shipPose?.t ?? t, dist(cameraWorld, MOON_C))) { atmo.uniforms.uSunDir.value.set(...SUN); sun.position.set(SUN[0] * 1000, SUN[1] * 1000, SUN[2] * 1000); }
    camera.quaternion.copy(camQuat);
    camera.updateMatrixWorld();
    lastCam[0] = cameraWorld[0]; lastCam[1] = cameraWorld[1]; lastCam[2] = cameraWorld[2];
    // One place at a time has its ways down open in the moon's ground: the one
    // the eyes are at, or the port while they are at none.
    const ways = pits.find((b) => dist(b.origin, cameraWorld) < 1_000);
    for (const [id, b] of Object.entries(built)) {
      const d = dist(b.origin, cameraWorld);
      b.group.visible = d < 1_500_000;
      if (!b.group.visible) continue;
      for (const c of b.group.children) if (c.userData.lodFar) c.visible = d < c.userData.lodFar;
      b.group.position.set(b.origin[0] - cameraWorld[0], b.origin[1] - cameraWorld[1], b.origin[2] - cameraWorld[2]);
      if (b.cut && !(ways && id === 'settlement')) {
        b.group.updateMatrix();
        const u = (id === 'settlement' ? moon : planet).material.uniforms;
        u.uCut.value.set(...b.cut); u.uCut2.value.set(0, 0, 0, 0); // the second one is of the place that was near last (the prison)
        u.uCutM.value.copy(b.group.matrix).invert();
        if (u.uUnder) { u.uUnder.value = 0; u.uCut2.value.set(0, 0, 0, 0); }
      }
      if (b === ways) {
        b.group.updateMatrix();
        const u = moon.material.uniforms;
        u.uCut.value.set(...b.cuts[0]); u.uCut2.value.set(...(b.cuts[1] ?? [0, 0, 0, 0]));
        u.uCutM.value.copy(b.group.matrix).invert();
      }
      const F = b.frame;
      const r = [cameraWorld[0] - F.origin[0], cameraWorld[1] - F.origin[1], cameraWorld[2] - F.origin[2]];
      const eye = [r[0] * F.x[0] + r[1] * F.x[1] + r[2] * F.x[2], r[0] * F.y[0] + r[1] * F.y[1] + r[2] * F.y[2], r[0] * F.z[0] + r[1] * F.z[1] + r[2] * F.z[2]];
      // Only eyes that went down see where the ground's skirts would hang; from
      // the yard a coarse patch that lies low is still ground, not a hole.
      if (b === ways) moon.material.uniforms.uUnder.value = eye[1] < 0.6 ? b.under : 0;
      b.update(dt, eye);
      if (d < hereD) { hereD = d; here = {id, frame: F, eye, group: b.group, kits: b.anchors.kits ?? [], jets: b.anchors.jets ?? []}; }
    }
    ship.group.position.set(shipPose.pos[0] - cameraWorld[0], shipPose.pos[1] - cameraWorld[1], shipPose.pos[2] - cameraWorld[2]);
    // Small parts hung on the ship (the service hatch) are not drawn from afar.
    const shipD = ship.group.position.length();
    for (const c of ship.group.children) {
      // Cockpit screens and the cabin's small lamps are not seen from afar
      // either (the street's draw budget, 22.12).
      if (c.userData.lodFar === undefined) c.userData.lodFar = /^(mfd-|buttons-|hint-panel$|cell-lamps$)/.test(c.name) ? 80 : 0;
      if (c.userData.lodFar) c.visible = shipD < c.userData.lodFar;
    }
    contact.set(shipPose.mode === MODE.landed);
    ship.group.quaternion.copy(tq(shipPose.q));
    const inShip = ship.group.position.clone().negate().applyQuaternion(ship.group.quaternion.clone().invert());
    ship.cabin.update(dt, inShip.toArray());
    // Light: the sun's colour where the eyes are, the sky's fill by daylight.
    const T = atmo.sunTransmittanceAt(cameraWorld);
    const vis = atmo.sunVisible ?? 1;
    // Low in the planet's air (the city and its approach) the light is
    // softer: a weaker sun and a warmer, fuller sky fill, so the light
    // paving and white walls do not burn out (1 under 2 km, 0 above 25 km).
    const alt = Math.hypot(cameraWorld[0], cameraWorld[1], cameraWorld[2]) - R_P;
    const low = 1 - Math.max(0, Math.min(1, (alt - 2_000) / 23_000));
    const dust = atmo.dust;
    sun.color.setRGB(T[0] * dust.T[0], T[1] * (1 - 0.04 * low) * dust.T[1], T[2] * (1 - 0.1 * low) * dust.T[2]);
    sun.intensity = 3.2 * vis * (1 - 0.4 * low) * (1 + 0.5 * dust.k);
    // Shadows: the box follows the eyes; new things in the world join every second.
    const sweep = t - sweepT > 1 || t < sweepT;
    if (sweep) { sweepT = t; lamps.adopt(scene); markAdditive(scene); }
    lamps.update();
    // The eyes breathe the air of the ship, of a closed room or of the open place.
    const q = ship.group.quaternion, inside = ship.cabin.air(inShip.toArray());
    if (inside) {
      const ax = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q).toArray();
      here = {id: 'ship', frame: {x: ax(1, 0, 0), y: ax(0, 1, 0), z: ax(0, 0, 1)}, eye: inShip.toArray(), group: ship.group, kits: [ship.cabin], jets: []};
    }
    // A wagon of the line: a closed room that goes (tram.mjs), its axes are its own.
    const ring = !inside && here?.id === 'station' && built.station.anchors.ring?.open ? built.station.anchors.ring.ring : null, eyeRing = here?.eye;
    sealed = !!ring;
    for (const c of built.station?.group.children ?? []) if (c.userData.ring === 'in') c.visible = sealed;
    const car = !inside ? built[here?.id]?.anchors.line?.air(here.eye) : null;
    if (car) {
      const F = here.frame, ax = (v) => [0, 1, 2].map((i) => F.x[i] * v[0] + F.y[i] * v[1] + F.z[i] * v[2]);
      here = {id: 'tram', frame: {x: ax(car.x), y: ax(car.y), z: ax(car.z)}, eye: car.eye, group: null, kits: [], jets: []};
    }
    const room = inside ?? car?.room ?? here?.kits.map((k) => k.air(here.eye)).find(Boolean) ?? null;
    const day = atmo.skyBrightness ?? 0, up = norm(cameraWorld);
    // The day of the smog is the sun's height over the place, however high the eyes are.
    const sunUp = Math.max(0, Math.min(1, (up[0] * SUN[0] + up[1] * SUN[1] + up[2] * SUN[2] + 0.12) / 0.3));
    const want = lookOf({place: ring ? 'ring' : here && hereD < 60_000 || inside ? here.id : 'space', room, day: sunUp, smog: dust.k, open: here?.kits.find((k) => k.open)?.open});
    const A = airUniform.value, S = want.smog;
    A.set([up[0], up[1], up[2], S.level ? hereD < 60_000 && here.id !== 'ship' && !car ? here.eye[1] : alt - 20 : 0, SUN[0], SUN[1], SUN[2], S.height, ...S.sky, S.density, ...S.sun, room && !room.sun ? 15 : 0, lite ? 0 : NEAR, 0, 0, 0]);
    sun.intensity *= 0.35 + 0.65 * sunThroughHaze();
    if (ring) {
      // The air of the ring is even: no height in it, and what glows is not the sun but the streets below.
      const F = built.station.frame, u = ring.up(eyeRing), D = [0, 1, 2].map((i) => -(F.x[i] * u[0] + F.y[i] * u[1] + F.z[i] * u[2]));
      A.set([-D[0], -D[1], -D[2], 1e5, ...D, 1e6, ...S.sky, S.density * 1.105, ...S.sun, room ? 15 : 0, 0, 0, 0, 0]);
      sun.intensity = 0;
    }
    if (here) air.gather(here, {...want, sun: lite ? 0 : want.sun * vis}, {box: room?.box, room: room?.room, beams: here.kits.flatMap((k) => k.beams), jets: here.kits.flatMap((k) => k.jets).concat(here.jets), glows: here.kits.flatMap((k) => k.glows ?? [])}, dt, t);
    if (!lite && !ring) {
      const am = dist(cameraWorld, MOON_C) - R_M;
      shadows.update(cameraWorld, am < 100_000 ? moon.altitude(cameraWorld).altitude : alt < 100_000 ? planet.altitude(cameraWorld).altitude : 1e9, t);
      if (sweep) shadows.apply(scene);
    }
    hemi.position.set(up[0], up[1], up[2]);
    hemi.color.copy(HEMI_SKY).lerp(HEMI_SKY_WARM, low);
    hemi.groundColor.copy(HEMI_GROUND).lerp(HEMI_GROUND_WARM, low);
    hemi.intensity = (0.75 + 0.2 * low) * day;
    // The ground of the planet (its own shader) follows the same softening.
    planet.material.uniforms.uLocalSun.value = 1 - 0.4 * low;
    planet.material.uniforms.uLocalAmb.value.set(1 + 0.9 * low, 1 + 0.45 * low, 1 - 0.1 * low);
    ambient.intensity = 0.1 + 0.05 * (1 - day);
    // On the moon the sun goes round the horizon, and for a part of the day a hill is before it. The planet stands
    // over this side of the moon always: in the shade the eyes get used to its light.
    const low0 = !ring && dist(cameraWorld, MOON_C) < R_M + 20_000;
    if (!low0) { shade = shadeTo = 0; moon.material.uniforms.uShine.value = 1; }
    // Behind walls and under the ground the lamps light people and things, not the planet.
    if (low0 && !room) {
      if (Math.abs(t - shadeT) > 0.25 || t < shadeT) { shadeT = t; shadeTo = 1 - overHills(cameraWorld); if (!dt) shade = shadeTo; }
      shade += (shadeTo - shade) * (dt ? Math.min(1, dt / 1.6) : 1);
      moon.material.uniforms.uShine.value = 1 + 24 * shade;
      hemi.color.copy(HEMI_PLANET).lerp(HEMI_SKY, 1 - shade); hemi.groundColor.copy(HEMI_GROUND).multiplyScalar(0.6);
      hemi.intensity = Math.max(hemi.intensity, 0.62 * shade); ambient.intensity += 0.16 * shade;
    }
    // The room-light reflections light every floor from above: much less of them in the city.
    scene.environmentIntensity = (0.22 + 0.33 * day) * (1 - 0.5 * low);
    if (ring) { hemi.position.set(-airUniform.value[4], -airUniform.value[5], -airUniform.value[6]); hemi.color.setRGB(0.05, 0.05, 0.09); hemi.groundColor.setRGB(1.0, 0.62, 0.42); hemi.intensity = 0.5; ambient.intensity = 0.1; scene.environmentIntensity = 0.16; }
  }

  function updateSky(cameraWorld, terrainBudget) {
    // Under the ground, behind shut doors, nobody sees it; the first picture outside calls it again.
    if (seen.info.dark && !terrainBudget) return;
    atmo.update(cameraWorld, camera);
    const o = terrainBudget ? {budget: terrainBudget, budgetMs: 1e9} : {};
    planet.update(cameraWorld, camera, o);
    moon.update(cameraWorld, camera, o);
    clouds.update(cameraWorld, camera);
    stars.update(cameraWorld, camera);
    belt.update(cameraWorld, camera);
  }

  /**
   * Before the first frame: build every shader of the world and send every
   * texture and mesh to the card, so nothing on the way stops the picture
   * (WORLD-1; the live route froze for 1–6 s at each new place without it).
   * The world must be placed already. Part by part: `pause` runs between them.
   */
  async function warm(pause) {
    await prepare.all();
    performance.mark('start:programs');
    const was = [];
    scene.traverse((o) => {
      was.push([o, o.visible, o.frustumCulled]); // a lamp that hangs in the scene is hidden with its part below: it must come back too
      if (o.isLight) return;
      o.visible = true; o.frustumCulled = false;
    });
    // Each part is drawn once into a corner of the target, 32 × 18 pixels. The lights are in every picture: a program knows their number.
    const parts = [];
    let small = null;
    for (const o of scene.children) {
      let n = 0, lit = false;
      o.traverse((c) => { if (c.isLight && c.layers.test(camera.layers)) lit = true; else n++; }); // a place's own lamp is only a source (lights.mjs)
      if (lit) continue;
      if (n > 150 || !small || small.n > 150) parts.push(small = {n: 0, of: []});
      small.of.push(o); small.n += n;
      if (n > 150) small = null;
    }
    for (const p of parts) for (const o of p.of) o.visible = false;
    for (const [i, p] of parts.entries()) {
      performance.mark(`start:warm ${p.of.map((o) => o.name || o.type).slice(0, 5)} ${p.n}`);
      for (const o of p.of) o.visible = true;
      air.target.viewport.set(0, 0, 32, 18);
      placeSeen(scene, true);
      renderer.setRenderTarget(air.target);
      renderer.render(scene, camera);
      shadows.after();
      if (i === parts.length - 1) air.finish();
      renderer.setRenderTarget(null);
      air.target.viewport.set(0, 0, air.target.width, air.target.height);
      for (const o of p.of) o.visible = false;
      if (pause) { await cardDone(renderer.getContext()); await pause(i / parts.length); }
    }
    for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; }
  }

  function render() {
    renderer.info.reset();
    const away = sealed ? [atmo.group, planet.group, moon.group, clouds.group, stars.group, belt.group, ...Object.entries(built).filter(([id]) => id !== 'station').map(([, b]) => b.group), ...built.station.group.children.filter((c) => !c.userData.ring), ...ship.group.position.length() > 400 ? [ship.group] : []].filter((o) => o.visible) : [];
    for (const o of away) o.visible = false;
    seen.before();
    if (seen.info.back) updateSky(lastCam);
    placeSeen(scene);
    seen.crop();
    air.render(scene, {after: shadows.after});
    seen.after();
    for (const o of away) o.visible = true;
  }
  return {
    renderer, camera, scene, atmo, planet, moon, clouds, stars, belt, built, ship, marker, streaks, sun,
    place, updateSky, render, warm, lamps, prepare, air, seen,
    setFov(f) { camera.fov = f; camera.updateProjectionMatrix(); },
    setLite(v) { if (!!v !== lite) shadows.set(!v); lite = !!v; clouds.group.visible = !lite; resize(); },
    shadows,
    get lite() { return lite; },
    /** The eyes are inside the ring: only its city is drawn (ADR 0072). */
    get sealed() { return sealed; },
    stats() {
      return {calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
        planet: {drawn: planet.stats.drawn, pending: planet.stats.pending}, moon: {drawn: moon.stats.drawn}};
    },
  };
}

// The sky fill's colours: cool in space and high up, warm in the city.
const HEMI_SKY = new THREE.Color(0xbcd6ff), HEMI_SKY_WARM = new THREE.Color(0xf2e2cc);
const HEMI_PLANET = new THREE.Color(0xa9c4f2);
const HEMI_GROUND = new THREE.Color(0x5a5a4a), HEMI_GROUND_WARM = new THREE.Color(0x6e604c);

/** The selected quantum target as a magenta diamond on the canopy glass. */
function makeMarker() {
  const group = new THREE.Group();
  group.name = 'qt-marker';
  const mat = new THREE.MeshBasicMaterial({color: 0xff5fd2, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false});
  const ringMat = new THREE.MeshBasicMaterial({color: 0x5fe08a, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false});
  // A hollow diamond 26 mm across (≈ 18 px at 1 m, fov 75°, 1080 lines) and a filled core when aligned.
  const s = 0.013, w = 0.0028;
  const outline = new THREE.Shape([new THREE.Vector2(0, s), new THREE.Vector2(s, 0), new THREE.Vector2(0, -s), new THREE.Vector2(-s, 0)]);
  outline.holes.push(new THREE.Path([new THREE.Vector2(0, s - w * 1.4), new THREE.Vector2(-(s - w * 1.4), 0), new THREE.Vector2(0, -(s - w * 1.4)), new THREE.Vector2(s - w * 1.4, 0)]));
  const diamond = new THREE.Mesh(new THREE.ShapeGeometry(outline), mat);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0035, 12), mat);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.019, 0.0215, 32), ringMat);
  for (const m of [diamond, dot, ring]) { m.renderOrder = 5; m.frustumCulled = false; group.add(m); }
  group.visible = false;
  return {
    group,
    /** Show at ship-local `pos` facing the eye at `eye`; aligned shows the ring. */
    show(pos, eye, aligned, edge) {
      group.visible = true;
      group.position.set(...pos);
      group.lookAt(new THREE.Vector3(...eye).applyMatrix4(group.parent.matrixWorld));
      ring.visible = aligned;
      dot.visible = !edge;
      mat.opacity = edge ? 0.6 : 0.95;
    },
    hide() { group.visible = false; },
  };
}

/** Faint streaks that run past the ship during quantum travel (the world stays in view). */
function makeStreaks() {
  const n = 220;
  const pos = new Float32Array(n * 6);
  const seeds = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 46;
    seeds.set([Math.cos(a) * r, Math.sin(a) * r, Math.random()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({color: 0xbfd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 4;
  const group = new THREE.Group();
  group.add(lines);
  group.visible = false;
  let phase = 0;
  return {
    group,
    /** dir: unit travel direction (system); k 0..1 strength; offset: ship centre − camera. */
    update(dir, k, offset, dt) {
      if (k <= 0.001) { group.visible = false; return; }
      group.visible = true;
      phase += dt * 2.2;
      const d = new THREE.Vector3(...dir);
      const u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const a = new THREE.Vector3().crossVectors(d, u).normalize();
      const b = new THREE.Vector3().crossVectors(d, a).normalize();
      const L = 60, len = 8 + 30 * k;
      for (let i = 0; i < n; i++) {
        const x = seeds[i * 3], y = seeds[i * 3 + 1];
        const s = ((seeds[i * 3 + 2] - phase) % 1 + 1) % 1; // 1 ahead → 0 behind
        const along = (s - 0.5) * 2 * L;
        const p = a.clone().multiplyScalar(x).addScaledVector(b, y).addScaledVector(d, along);
        p.x += offset[0]; p.y += offset[1]; p.z += offset[2];
        pos.set([p.x, p.y, p.z, p.x - d.x * len, p.y - d.y * len, p.z - d.z * len], i * 6);
      }
      g.attributes.position.needsUpdate = true;
      mat.opacity = 0.35 * k;
    },
  };
}
