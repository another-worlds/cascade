// The hand drill and the veins. A face of ore is a relief of rock with six
// lumps in it; each lump has one bright crack. The drill in the hands runs
// its bar out to the rock where the eye looks; the wheel presses, the gauge
// on the tool (BODY-3) shows the load and its green band. The core drills
// (region/labour/drill.rs), the page reports the bit about fifteen times a
// second and draws: cracks that open, sparks in the ore's colour, dust in
// moon arcs, and the chunk that falls by the moon's gravity.
import * as THREE from 'three';
import {add, sub, mad, dot, dist, norm, cross, clamp} from '../../game/math.mjs';
import {Build, M, lamp, Screen, plate, Motes, Sparks, ORES, chunkMesh, seedOf} from './kit.mjs';
import {veinMaterial, wallOf, keepRock, reliefGeometry, lumpGeometry, lumpSteps, domeAt, crumbGeometry} from './vein.mjs';
import {grip, PALM_Y} from '../hands/rig.mjs';
import {TOOL_HANDS, TOOL_REST, POD} from './carry.mjs';

/** Metres from the eyes to the rock that the bar reaches. */
const REACH = 2.45;
/** From this far the prompt says to come closer. */
const SEE = 5;
/** Seconds between the reports of the bit. */
const EVERY = 1 / 15;
/** The tool's grip in the camera's frame at rest, and the nose before it. */
const REST = TOOL_REST.p.toArray(), LOW = [0.27, -0.5, -0.2];
const NOSE = 0.46;

// ---------------------------------------------------------------- the tool

/** The drill «БР-4»: −z forward, origin at the rear grip, metres. */
export function buildDrill() {
  const g = new THREE.Group();
  g.name = 'hand-drill';
  const b = new Build();
  const shell = M.shell(), gra = M.graphite(), dark = M.dark(), steel = M.steel(), org = M.orange(), rub = M.rubber(), br = M.brushed();
  // The body: a white back, a graphite motor with fins, an orange collar.
  b.box(shell, [0.092, 0.108, 0.17], [0, 0.05, -0.02], [0, 0, 0], 0.022, 4);
  b.box(shell, [0.074, 0.03, 0.12], [0, 0.112, -0.03], [0, 0, 0], 0.012, 3);
  b.cyl(gra, 0.047, 0.05, 0.19, [0, 0.05, -0.195], [Math.PI / 2, 0, 0], 40);
  for (let i = 0; i < 7; i++) b.ring(dark, 0.0495, 0.0026, [0, 0.05, -0.135 - i * 0.0195], [0, 0, 0], 40);
  b.cyl(shell, 0.056, 0.052, 0.034, [0, 0.05, -0.302], [Math.PI / 2, 0, 0], 40);
  b.ring(org, 0.0545, 0.0042, [0, 0.05, -0.322], [0, 0, 0], 48);
  b.cyl(gra, 0.036, 0.05, 0.05, [0, 0.05, -0.345], [Math.PI / 2, 0, 0], 40);
  b.cyl(steel, 0.027, 0.031, 0.05, [0, 0.05, -0.392], [Math.PI / 2, 0, 0], 32);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.box(dark, [0.006, 0.012, 0.04], [Math.cos(a) * 0.028, 0.05 + Math.sin(a) * 0.028, -0.392], [0, 0, a + Math.PI / 2], 0.0015, 1); }
  // Seams, bolts, vents, the battery under the back.
  b.box(dark, [0.0935, 0.003, 0.14], [0, 0.066, -0.02], [0, 0, 0], 0.001, 1);
  for (const s of [-1, 1]) {
    b.bolts(steel, [[s * 0.0465, 0.09, 0.03], [s * 0.0465, 0.09, -0.07], [s * 0.0465, 0.022, -0.07]], 0.0042, [0, 0, Math.PI / 2]);
    for (let i = 0; i < 4; i++) b.box(dark, [0.003, 0.004, 0.034], [s * 0.0468, 0.04 + i * 0.009, -0.03], [0, 0, 0], 0.001, 1);
  }
  b.box(gra, [0.07, 0.058, 0.128], [0, -0.028, -0.115], [0, 0, 0], 0.014, 3);
  b.box(org, [0.0715, 0.006, 0.05], [0, -0.028, -0.115], [0, 0, 0], 0.002, 1);
  // The rear grip with its trigger, the side handle for the left hand.
  b.box(rub, [0.034, 0.112, 0.046], [0, -0.052, 0.02], [0.24, 0, 0], 0.015, 4);
  b.box(org, [0.012, 0.026, 0.012], [0, -0.024, -0.012], [0.2, 0, 0], 0.004, 2);
  b.tube(gra, [[0, 0.0, -0.045], [0, -0.05, -0.05], [0, -0.09, -0.02], [0, -0.1, 0.012]], 0.0042, 24);
  b.cyl(gra, 0.011, 0.011, 0.04, [-0.066, 0.05, -0.235], [0, 0, Math.PI / 2], 20);
  b.cyl(rub, 0.0175, 0.0175, 0.105, [-0.135, 0.05, -0.235], [0, 0, Math.PI / 2], 24);
  b.cyl(org, 0.0195, 0.0195, 0.008, [-0.19, 0.05, -0.235], [0, 0, Math.PI / 2], 24);
  for (let i = 0; i < 5; i++) b.ring(dark, 0.0178, 0.0014, [-0.1 - i * 0.018, 0.05, -0.235], [0, Math.PI / 2, 0], 20);
  // A coiled hose from the motor to the battery.
  const coil = [];
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2 * 7; coil.push([0.05 + Math.cos(a) * 0.009, 0.012 + Math.sin(a) * 0.009, -0.255 + i * 0.0021]); }
  b.tube(dark, coil, 0.0032, 200);
  // The gauge's stand: a tablet on two arms, turned to the eyes.
  const pod = new THREE.Group();
  pod.position.set(...POD.p);
  pod.rotation.set(...POD.r); pod.scale.setScalar(POD.s);
  const pb = new Build();
  pb.box(gra, [0.214, 0.142, 0.016], [0, 0, -0.01], [0, 0, 0], 0.01, 3);
  pb.box(shell, [0.222, 0.012, 0.02], [0, 0.071, -0.009], [0, 0, 0], 0.005, 2);
  pb.box(org, [0.05, 0.004, 0.021], [0.07, 0.0785, -0.009], [0, 0, 0], 0.0015, 1);
  pb.bolts(steel, [[-0.1, 0.0, -0.001], [0.1, 0.0, -0.001]], 0.0035);
  pb.into(pod, {cast: false, name: 'drill:pod'});
  b.box(gra, [0.012, 0.09, 0.014], [-0.045, 0.142, -0.02], [-0.25, 0, 0.1], 0.004, 2);
  b.box(gra, [0.012, 0.09, 0.014], [0.03, 0.142, -0.02], [-0.25, 0, -0.1], 0.004, 2);
  g.add(pod);
  const screen = new Screen(512, 330, 0.202, 0.1302, '#060d11');
  screen.mesh.position.z = 0.0005;
  pod.add(screen.mesh);
  b.into(g, {cast: false, name: 'drill:body'});
  // The words on its side.
  const name = plate('БР-4', 0.06, 0.018, {fg: '#1d2329', size: 0.8, w: 256});
  name.position.set(-0.0472, 0.083, -0.03); name.rotation.y = -Math.PI / 2; g.add(name);
  // The ring lamp round the collar.
  const ringMat = lamp(0xdff1ff, 1.2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.0034, 8, 48), ringMat);
  ring.position.set(0, 0.05, -0.371); g.add(ring);
  // The bar: three tubes that run out one from another, and the head with its spiral.
  const bar = new THREE.Group(); bar.position.set(0, 0.05, -0.41); g.add(bar);
  const tubes = [0.0205, 0.0165, 0.0128].map((r, i) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 24).rotateX(Math.PI / 2).translate(0, 0, -0.5), i === 1 ? br : steel);
    t.userData.noCast = true; bar.add(t);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r + 0.0012, 0.0022, 8, 28), i === 1 ? org : dark);
    lip.userData.noCast = true; bar.add(lip); t.userData.lip = lip;
    return t;
  });
  const head = new THREE.Group(); bar.add(head);
  const hb = new Build();
  hb.cyl(steel, 0.0095, 0.0125, 0.14, [0, 0, -0.07], [Math.PI / 2, 0, 0], 18);
  // The auger: a ribbon wound round the head.
  const turns = 3.2, N = 96, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N, a = k * Math.PI * 2 * turns, z = -0.012 - k * 0.118, R = 0.031 - 0.007 * k;
    for (const [r, dz] of [[0.009, 0.004], [R, 0], [R, -0.0045], [0.009, -0.006]]) pos.push(Math.cos(a) * r, Math.sin(a) * r, z + dz);
    if (i < N) for (let j = 0; j < 3; j++) { const p = i * 4 + j, q = p + 4; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const aug = new THREE.BufferGeometry();
  aug.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); aug.setIndex(idx); aug.computeVertexNormals();
  aug.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  hb.add(steel, aug);
  hb.cyl(M.brass(), 0.0005, 0.0145, 0.03, [0, 0, -0.152], [-Math.PI / 2, 0, 0], 6);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; hb.box(M.brass(), [0.007, 0.016, 0.02], [Math.cos(a) * 0.017, Math.sin(a) * 0.017, -0.139], [0, 0, a], 0.002, 1); }
  hb.into(head, {cast: false, name: 'drill:head'});
  const tipMat = lamp(0x000000, 0);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0125, 0.026, 6).rotateX(-Math.PI / 2), tipMat);
  tip.position.z = -0.153; tip.visible = false; tip.userData.noCast = true; head.add(tip);
  const light = new THREE.PointLight(0xe6f3ff, 0, 5, 1.8);
  light.position.set(0, 0.11, -0.44); g.add(light);
  g.traverse((o) => { o.userData.noCast = true; });
  /** Run the bar out so that the tip is `L` metres before the grip. */
  function reach(L) {
    const run = Math.max(0.001, L - 0.41 - 0.165);
    const a = Math.min(run, 0.05 + run * 0.42), c = run * 0.36;
    const z = [a, a + c, run];
    tubes.forEach((t, i) => { t.scale.z = Math.max(0.001, z[i]); t.userData.lip.position.z = -z[i]; });
    head.position.z = -run;
  }
  reach(0.6);
  return {group: g, screen, ring: ringMat, head, tip, tipMat, light, reach, pod};
}

/** A stand for two drills by a face: two shelves with a lip, a board over them, a lamp under the board. */
function buildStand(shelves) {
  const g = new THREE.Group(), b = new Build(), gra = M.graphite(), shell = M.shell(), org = M.orange(), rub = M.rubber(), steel = M.steel();
  g.name = 'drill-stand';
  for (const x of [-0.47, 0.47]) {
    for (const z of [-0.17, 0.17]) b.box(gra, [0.05, z < 0 ? 1.98 : 1.28, 0.05], [x, z < 0 ? 0.79 : 0.44, z], [0, 0, 0], 0.01, 2);
    b.box(gra, [0.05, 0.05, 0.4], [x, 0.1, 0], [0, 0, 0], 0.01, 2); b.box(rub, [0.09, 0.025, 0.5], [x, 0.012, 0], [0, 0, 0], 0.008, 1);
  }
  for (const h of shelves) {
    b.box(gra, [0.94, 0.03, 0.42], [0, h - 0.015, 0], [0, 0, 0], 0.01, 2);
    b.box(org, [0.94, 0.045, 0.014], [0, h - 0.002, 0.212], [0, 0, 0], 0.005, 2);
    b.box(shell, [0.94, 0.07, 0.014], [0, h + 0.02, -0.205], [0, 0, 0], 0.005, 2);
    b.bolts(steel, [[-0.43, h - 0.006, 0.2205], [0.43, h - 0.006, 0.2205]], 0.008);
  }
  b.box(gra, [1.06, 0.3, 0.06], [0, 1.72, -0.17], [0, 0, 0], 0.02, 3);
  b.box(shell, [1.1, 0.03, 0.09], [0, 1.885, -0.165], [0, 0, 0], 0.012, 3);
  b.into(g, {name: 'drill-stand:body'});
  const t = plate('РУЧНЫЕ БУРЫ', 0.96, 0.17, {bg: '#e8752a', fg: '#1a0d05', size: 0.7, w: 1024}); t.position.set(0, 1.74, -0.1385); g.add(t);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.012, 0.03), lamp(0xeaf4ff, 1.4)); strip.position.set(0, 1.565, -0.155); strip.userData.noCast = true; g.add(strip);
  const l = new THREE.PointLight(0xeaf4ff, 1.5, 3.2, 1.8); l.position.set(0, 1.62, 0.42); g.add(l);
  return g;
}

// ---------------------------------------------------------------- the module

export function createDrill(R, L) {
  const {core, game, g, view, data} = R;
  const def = data.labour;
  const D = {
    held: false, on: false, power: 0.6, gauge: null, aim: null, energy: 0, k: 0, ext: 0, up: 0, kick: 0, spin: 0, last: null,
    mined: 0, log: [], heat: 0, note: '', noteT: -9, built: {ms: 0, top: 0}, // the time the faces' pictures took: all of it, the longest frame
  };
  const VM = veinMaterial();

  // ---- the faces, built one by one as the eyes come near
  const faces = R.spots('face').map(({place, spot, sys}) => {
    const n = spot.normal, right = norm(cross([0, 1, 0], n));
    const f = R.frameOf(place);
    return {
      key: `${place}/${spot.id}`, place, spot, good: spot.good, sys, n, right, f,
      nS: f.dirToSys(n), rS: f.dirToSys(right), uS: f.dirToSys([0, 1, 0]),
      w: spot.size?.[0] ?? 2.4, h: spot.size?.[1] ?? 1.8, group: null, lumps: null, rev: -1, meshes: [], job: null,
    };
  });
  for (const F of faces) keepRock(view.built[F.place]?.group, F);
  const root = (F) => { const G = view.built[F.place]?.group; return G?.children.find((c) => c.name === 'detail') ?? G; };
  function look(F) {
    const r = JSON.parse(core.act(JSON.stringify({kind: 'labour_look', actor_pos: game.eyeWorld(), place: F.place, spot: F.spot.id})));
    if (!r.ok) return;
    F.rev = r.rev;
    const lumps = r.lumps.map((l, i) => ({...l, i, seed: seedOf(`${F.key}:${i}:${l.u.toFixed(3)}`)}));
    if (F.group && lumps.every((l, i) => F.meshes[i]?.seed === l.seed)) { F.lumps = lumps; lumps.forEach((l, i) => { F.meshes[i].group.visible = !l.gone; crack(F, i, l.k); }); } else F.job = carve(F, lumps);
  }
  /** The picture of a face, made a step at a time; the old one stays until the new one is whole. */
  function* carve(F, lumps) {
    F.wall ??= yield* wallOf(view.built[F.place]?.group, F);
    const G = new THREE.Group();
    G.name = `face:${F.key}`;
    G.position.set(...F.spot.pos);
    G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.right), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...F.n)));
    const relief = new THREE.Mesh(yield* reliefGeometry(F, lumps, F.wall, seedOf(F.key)), VM);
    relief.receiveShadow = true;
    G.add(relief);
    const meshes = [];
    for (const l of lumps) {
      yield;
      const one = new THREE.Group(), body = new THREE.Mesh(yield* lumpSteps(l, F.good, F.wall(l.u, l.v)), VM);
      body.castShadow = !!F.near; body.receiveShadow = true;
      one.position.set(l.u, l.v, 0); one.visible = !l.gone;
      one.add(body); G.add(one);
      meshes.push({seed: l.seed, group: one, body, shake: 0, k: 0});
    }
    if (F.group) { F.group.traverse((o) => o.geometry?.dispose()); F.group.removeFromParent(); }
    root(F)?.add(G);
    Object.assign(F, {group: G, relief, meshes, lumps});
    lumps.forEach((l, i) => crack(F, i, l.k));
  }
  function crack(F, i, k) {
    const m = F.meshes[i];
    if (!m) return;
    m.k = k;
    // The open cracks are the last part of the lump's index, in the order they open.
    const q = m.body.geometry, b = q.userData.base;
    q.setDrawRange(0, b + Math.floor((q.index.count - b) * clamp(k * 1.05, 0, 1) / 6) * 6);
  }
  // One of every ore's lump and crack exists before the first frame (ADR 0057).
  const warm = new THREE.Group();
  warm.visible = false; warm.name = 'ore-warm';
  for (const good of Object.keys(ORES)) {
    const l = {u: 0, v: 0, r: 0.2, a: 1, o: 0, res: 0, seed: 3};
    warm.add(new THREE.Mesh(lumpGeometry(l, good), VM), chunkMesh({good, kind: good === 'crystal' ? 'crystal' : 'chunk'}));
  }
  view.scene.add(warm);
  // By the faces that have no shelf of tools near (the core lays two drills on each stand).
  for (const s of def.stands?.at ?? []) { const n = buildStand(def.stands.shelves); n.position.set(...s.pos); n.rotation.y = s.yaw * Math.PI / 180; root(s)?.add(n); }

  // ---- the tool, the motes, what flies
  const tool = buildDrill();
  tool.group.visible = false;
  view.scene.add(tool.group);
  const fx = new THREE.Group(); // stands in the frame of the face that is drilled
  fx.name = 'drill-fx'; fx.visible = true;
  view.scene.add(fx);
  const sparks = new Sparks(fx, 260);
  const dust = new Motes(fx, 220, {size: 0.17, glow: false});
  const crumbs = [];
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(crumbGeometry('ore_fe', i % 4), VM); m.scale.setScalar(0.014 + 0.008 * (i % 4)); m.castShadow = true; m.visible = false; fx.add(m); crumbs.push({m, t: 9, v: [0, 0, 0], p: [0, 0, 0], w: 0}); }
  const flying = []; // what falls into a box: {id, mesh, F, from, v, t, T}
  const lands = []; // {t, at, steel}: the sound of a landing
  let fxFace = null;

  // ---- where the bit is
  /** The face under the eyes' line: {F, u, v, t (m), lump, p}. */
  function gaze() {
    const {eye, dir} = R.eyeDir();
    let best = null;
    for (const F of faces) {
      if (!F.lumps || dist(F.sys, eye) > SEE + 2) continue;
      const nd = dot(F.nS, dir);
      if (nd > -0.12) continue;
      const c = mad(F.sys, F.nS, 0.1);
      const t = dot(sub(c, eye), F.nS) / nd;
      if (t < 0.15 || t > SEE || (best && t > best.t)) continue;
      // The point on the plane, then on the stone itself: a lump stands out of it.
      let s = t, p, u, v, lump;
      for (let i = 0; i < 3; i++) {
        p = mad(eye, dir, s); const q = sub(p, F.sys);
        u = dot(q, F.rS); v = dot(q, F.uS); lump = null; let bd = 1.12;
        for (const l of F.lumps) { if (l.gone) continue; const d = Math.hypot(u - l.u, v - l.v) / l.r; if (d < bd) { bd = d; lump = l; } }
        s = dot(sub(mad(F.sys, F.nS, lump ? domeAt(lump, u - lump.u, v - lump.v) : 0.08), eye), F.nS) / nd;
      }
      if (Math.abs(u) > F.w / 2 + 0.25 || Math.abs(v) > F.h / 2 + 0.2) continue;
      best = {F, u, v, t: s, lump, p};
    }
    return best;
  }
  /** How well the bit would sit in the lump's crack, 0…1. */
  function seamAt(l, u, v) {
    const off = -(u - l.u) * Math.sin(l.a) + (v - l.v) * Math.cos(l.a) - l.o;
    return Math.exp(-((off / def.drill.seam_w) ** 2));
  }

  function report(on) {
    const a = D.aim;
    const r = JSON.parse(core.act(JSON.stringify({kind: 'labour_drill', actor_pos: game.eyeWorld(), place: a.F.place, spot: a.F.spot.id, u: a.u, v: a.v, power: D.power, on})));
    D.sent = g.t;
    if (!r.ok) { D.note = r.reason; D.noteT = g.t; return; }
    D.gauge = {energy: r.energy, green: r.green, burst: r.burst, k: r.k, res: r.res, seam: r.seam, lump: r.lump};
    for (const e of r.events) broke(a.F, e);
  }

  /** A lump came off: the wall opens, the chunk falls, dust and crumbs fly. */
  function broke(F, e) {
    D.mined++; D.last = {...e, t: g.t};
    D.log.push(D.last);
    const m = F.meshes[e.lump], l = F.lumps[e.lump];
    const whole = e.what === 'chunk';
    if (m) { m.group.visible = false; l.gone = true; }
    F.rev = -1; // the core's rev has moved: look again soon
    const o = ORES[F.good];
    const c = new THREE.Color(o.rock), s = new THREE.Color(o.spark), f = new THREE.Color(o.fresh);
    place(F);
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * 6.283, k = Math.random() * l.r;
      dust.emit(e.u + Math.cos(a) * k, e.v + Math.sin(a) * k, 0.12, Math.cos(a) * 0.5 * Math.random(), 0.2 + Math.random() * 0.5, 0.35 + Math.random() * 1.1, 1.3 + Math.random() * 0.8, i % 3 ? c : f, 0.34, -F.spot.pos[1] + 0.02);
    }
    for (let i = 0; i < (whole ? 30 : 90); i++) {
      const a = Math.random() * 6.283, k = 0.6 + Math.random() * 1.6;
      sparks.emit(e.u + Math.cos(a) * l.r * 0.8, e.v + Math.sin(a) * l.r * 0.8, 0.1, Math.cos(a) * k, Math.sin(a) * k + 0.4, 0.5 + Math.random() * 1.4, 0.5 + Math.random() * 0.5, s, 1);
    }
    crumbs.forEach((q, i) => {
      const a = i * 2.4 + 1, k = l.r * (0.4 + 0.5 * Math.random());
      q.p = [e.u + Math.cos(a) * k, e.v + Math.sin(a) * k, 0.12]; q.v = [Math.cos(a) * 0.35, 0.2 + Math.random() * 0.5, 0.35 + Math.random() * 0.7]; q.t = 0; q.w = 2 + Math.random() * 5;
      q.m.geometry = crumbGeometry(F.good, i % 4);
      q.m.visible = true;
    });
    // The chunk itself: from the wall to where the core laid it.
    const to = F.f.toLocal(e.to), at = local(F, to);
    const fall = Math.max(0.1, e.v - at[1] + (e.box ? -0.32 : 0));
    // Thrown so that the moon's gravity brings it there: up a little, then down.
    const vy = 0.32, T = (vy + Math.sqrt(vy * vy + 2 * 1.62 * fall)) / 1.62;
    const from = [e.u, e.v, 0.16], v = [(at[0] - from[0]) / T, vy, (at[2] - from[2]) / T];
    lands.push({t: g.t + T, at: e.to, steel: !!e.box});
    if (e.box) {
      const mesh = chunkMesh({good: F.good, id: e.thing, g: e.g, kind: F.good === 'crystal' ? 'crystal' : 'chunk'});
      fx.add(mesh); flying.push({mesh, from, v, t: 0, T, w: 1.6 + Math.random() * 1.6});
    } else {
      // The drawn thing of the hands' store flies the arc itself, with one small hop at the end.
      const STEP = 1 / 30, hop = 0.34, all = T + 2 * hop / 1.62, path = [];
      const sys = (x, y, z) => F.sys.map((o, i) => o + F.rS[i] * x + F.uS[i] * y + F.nS[i] * z);
      for (let t = 0; t < all; t += STEP) { const h = t - T; path.push(h < 0 ? sys(from[0] + v[0] * t, from[1] + v[1] * t - 0.81 * t * t, from[2] + v[2] * t) : sys(at[0], at[1] + Math.max(0, hop * h - 0.81 * h * h), at[2])); }
      path.push(e.to);
      R.refresh(); R.hands?.store?.sync(); R.hands?.store?.fly(e.thing, path, STEP);
    }
    R.sfx(whole ? 'lbBreak' : 'lbShatter', {gain: 0.75, at: add(F.sys, add(F.rS.map((x) => x * e.u), F.uS.map((x) => x * e.v)))});
    D.kick = whole ? 1 : 1.6;
    if (whole) R.toast(`${chunkName(F.good)} · ${(e.g / 1000).toFixed(1).replace('.', ',')} кг`, `чистота ${e.q} из 1000${e.box ? ' · в ящике' : ''}`, 3.2);
    else R.toast('Лопнул: перегрузка', `осколок ${(e.g / 1000).toFixed(1).replace('.', ',')} кг, чистота ${e.q}`, 3.4);
  }
  const chunkName = (good) => (good === 'crystal' ? 'Кристалл' : def.ores[good]?.name ?? 'Руда');
  /** Place-local → the face's own frame (x right, y up, z out). */
  function local(F, p) { const q = sub(p, F.spot.pos); return [dot(q, F.right), q[1], dot(q, F.n)]; }
  /** Put the motes' frame at a face. */
  function place(F) { fxFace = F; }

  // ---- input
  const holds = () => R.st.person?.hand?.kind === 'drill';
  const trigger = () => g.keys.has('Mouse0') || g.keys.has('KeyF');
  function press(code) {
    if (code === 'KeyE' && D.bare?.own) return drawn(D.bare.own);
    if (g.seated || g.pose || !holds() || !D.vein) return false;
    if (code === 'Mouse0' || code === 'KeyF') return true; // the drill has the hands
    if (code === 'Mouse2') return true;
    return false;
  }
  function wheel(d) {
    if (g.seated || g.pose || !holds() || !D.vein) return false; // away from a vein the wheel belongs to other machines
    D.power = clamp(Math.round((D.power - Math.sign(d) * 0.05) * 20) / 20, 0.05, 1);
    R.sfx('tick', {gain: 0.35, f: 900 + 900 * D.power});
    return true;
  }

  // ---- bare hands before a vein: the visor says where a drill is, E takes the own one off the strap or out of the pack
  const words = ['впереди', 'справа', 'позади', 'слева'];
  function bare(a, eye) {
    const P = R.st.person ?? {}, own = [P.sling, P.sling2, P.hip, ...(P.belt ?? []), ...(P.back?.items ?? [])].find((t) => t?.kind === 'drill') ?? null;
    let l2 = 'E — взять бур в руки';
    if (!own) {
      let best = null, bd = 70;
      for (const t of P.world ?? []) if (t.kind === 'drill' && t.pos) { const d = dist(t.pos, eye); if (d < bd) { bd = d; best = t; } }
      l2 = 'нужен ручной бур';
      if (best) { const q = sub(best.pos, eye), {dir} = R.eyeDir(), up = a.F.uS, side = cross(dir, up), x = dot(q, side), z = dot(q, dir); l2 += `: ${bd < 2.6 ? 'лежит рядом' : `${Math.round(bd)} м, ${words[Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 0 : 2]}`}`; }
    }
    return {F: a.F, own, l1: `Жила: ${(def.ores[a.F.good]?.name ?? '').toLowerCase()}`, l2};
  }
  function drawn(t) {
    if (R.act('thing_draw', {thing: t.id}).ok) { R.hands?.sync?.(); D.bare = null; D.raise = true; R.sfx('hand_stow', {where: 'sling', gain: 0.45, out: true}); }
    return true;
  }

  // ---- the frame
  let shakeT = 0, lookT = 0, bareT = 0;
  function step(dt) {
    const eye = game.eyeWorld();
    // Faces near the eyes: the nearest first, looked at again when the core's rev moves.
    lookT -= dt;
    let F0 = null, d0 = 70;
    D.vein = false;
    for (const F of faces) {
      const d = dist(F.sys, eye);
      if (d < 6.5) D.vein = true;
      if (F.group) F.group.visible = d < 75;
      if (F.meshes.length && (d < 9) !== F.near) { F.near = d < 9; for (const m of F.meshes) m.body.castShadow = F.near; }
      if (d < d0 && (F.job || !F.group || (F.rev !== (R.st.labour?.veins?.[F.key]?.rev ?? 0) && lookT <= 0))) { F0 = F; d0 = d; }
    }
    if (F0) {
      if (!F0.job) { look(F0); lookT = 0.25; }
      // At hand at once (after a jump in the debugger); from afar, a few milliseconds a frame.
      const t0 = performance.now(), now = !F0.group && d0 < 14;
      while (F0.job) { if (F0.job.next().done) F0.job = null; else if (!now && performance.now() - t0 > 2.5) break; }
      D.built.ms += performance.now() - t0; D.built.top = Math.max(D.built.top, now ? 0 : performance.now() - t0);
    }
    // A movement of the hands (from a bench, onto the back) has the drill itself; after it the tool is where the hand left it.
    bind();
    const rig = R.hands?.rig, cur = rig?.cur, theirs = !!cur && !(cur.side < 0 && !cur.both), has = holds();
    D.held = has && !theirs && !g.seated && !g.pose && (rig?.show ?? true);
    if (!has || theirs) { D.up = 0; D.swap = true; } else if (D.held && D.swap) { D.up = D.raise ? 0.02 : 1; D.raise = false; D.low = 0; D.swap = false; pose.p.copy(TOOL_REST.p); pose.q.copy(TOOL_REST.q); } else D.up += clamp((D.held ? 1 : 0) - D.up, -dt * 5, dt * 3.4);
    D.aim = D.held ? gaze() : null;
    bareT -= dt;
    if (has || !D.vein || g.seated || g.pose || R.W?.tool || R.hands?.focus || cur) D.bare = null;
    else if (bareT <= 0) { bareT = 0.2; const a = gaze(); D.bare = a && a.t < 3.4 ? bare(a, eye) : null; }
    const near = D.aim && D.aim.t <= REACH;
    const want = !!(D.held && trigger() && near);
    if (want && !D.on) R.sfx('lbClick', {gain: 0.5, f: 300});
    if (D.held && trigger() && !near && g.t - D.noteT > 1.6) { D.note = D.aim ? 'подойдите ближе к жиле' : 'наведите бур на жилу'; D.noteT = g.t; }
    D.on = want;
    if (D.on) {
      const s = (g.keys.has('ShiftLeft') ? 1 : 0) - (g.keys.has('ControlLeft') ? 1 : 0);
      if (s) D.power = clamp(D.power + s * dt * 0.55, 0.05, 1);
    }
    // The bar runs out to the rock, and only then does the bit bite.
    D.ext += clamp((D.on ? 1 : 0) - D.ext, -dt * 4, dt * 5);
    const biting = D.on && D.ext > 0.9;
    if (D.aim && (D.on || g.t - (D.sent ?? -9) > 0.25) && g.t - (D.sent ?? -9) >= EVERY && near) report(biting);
    else if (!near && D.gauge) D.gauge = null;
    const e = D.gauge?.energy ?? 0;
    D.energy += (e - D.energy) * Math.min(1, dt * 14);
    D.spin += dt * (D.on ? 26 - 14 * clamp(D.energy / 90, 0, 1) : 0);
    const k = D.gauge?.k ?? 0;
    if (biting && D.aim.lump) {
      const F = D.aim.F, i = D.aim.lump.i, m = F.meshes[i];
      if (m) {
        if (Math.floor(k * 7) > Math.floor(m.k * 7)) { R.sfx('lbSnap', {gain: 0.5 + 0.3 * k, k, at: D.aim.p}); m.shake = 1; D.kick = Math.max(D.kick, 0.35); burstDust(F, D.aim, 10); }
        crack(F, i, k); F.lumps[i].k = k;
        shakeT += dt;
        const s = 0.0016 + 0.004 * k * clamp(D.energy / 60, 0.2, 1.4);
        m.group.position.set(F.lumps[i].u + Math.sin(shakeT * 83) * s, F.lumps[i].v + Math.sin(shakeT * 71 + 1) * s, m.shake * 0.006);
        m.shake = Math.max(0, m.shake - dt * 5);
      }
    }
    if (biting) chips(dt);
    D.kick = Math.max(0, D.kick - dt * 3.2);
    D.heat += ((biting && D.gauge && D.energy > D.gauge.green[1] ? 1 : 0) - D.heat) * Math.min(1, dt * 1.6);
    if (D.held || D.up > 0) gaugeDraw();
    if (D.gauge && biting && D.energy > D.gauge.burst - 9 && g.t - (D.alarmT ?? -9) > 0.26) { D.alarmT = g.t; R.sfx('warn', {gain: 0.4}); }
  }
  function burstDust(F, a, n) {
    const c = new THREE.Color(ORES[F.good].rock);
    for (let i = 0; i < n; i++) { const q = Math.random() * 6.283; dust.emit(a.u, a.v, 0.17, Math.cos(q) * 0.5, Math.sin(q) * 0.5 + 0.3, 0.5 + Math.random() * 0.6, 0.9 + Math.random() * 0.6, c, 0.3, -F.spot.pos[1] + 0.02); }
  }
  let owe = 0;
  const cS = new THREE.Color(), cD = new THREE.Color(), PALE = new THREE.Color(0xffffff);
  function chips(dt) {
    const a = D.aim, F = a.F, o = ORES[F.good];
    place(F);
    const l = a.lump, z = l ? domeAt(l, a.u - l.u, a.v - l.v) : 0.09;
    const load = clamp(D.energy / 80, 0, 1.2);
    owe += dt * (50 + 210 * load * Math.max(0.3, D.power));
    cS.set(l ? o.spark : 0xd9c7a8); cD.set(l ? o.rock : 0x77736d).lerp(PALE, 0.12);
    while (owe > 1) {
      owe--;
      const q = Math.random() * 6.283, s = 0.4 + Math.random() * (0.8 + load);
      const vx = Math.cos(q + D.spin) * s, vy = Math.sin(q + D.spin) * s + 0.25;
      if (Math.random() < (l ? 0.7 : 0.35)) sparks.emit(a.u, a.v, z, vx * 1.5, vy * 1.5, 0.3 + Math.random() * 1.7, 0.25 + Math.random() * 0.55, cS, 0.95, -F.spot.pos[1] + 0.01);
      else dust.emit(a.u, a.v, z, vx * 0.55, vy * 0.55, 0.2 + Math.random() * 0.7, 0.8 + Math.random() * 0.9, cD, 0.15, -F.spot.pos[1] + 0.02);
    }
  }

  // ---- the gauge on the tool
  function gaugeDraw() {
    const a = D.aim, G = D.gauge, near = a && a.t <= REACH, l = near ? a.lump : null;
    const seam = l ? (G?.seam ?? seamAt(l, a.u, a.v)) : 0;
    const good = near ? a.F.good : null, ore = def.ores[good];
    const key = [Math.round(D.energy), Math.round(D.power * 20), Math.round((G?.k ?? l?.k ?? 0) * 40), good, l?.i ?? -1, seam > 0.5, D.on, Math.round((G?.res ?? 0) * 30), g.t - D.noteT < 1.5 ? D.note : ''].join('|');
    tool.screen.draw(key, g.t, (ui) => {
      const {ctx, COL} = ui, cx = 160, cy = 196, r = 120;
      const lo = ore?.green?.[0] ?? 45, hi = ore?.green?.[1] ?? 65, burst = ore?.burst ?? 85;
      const ang = (v) => Math.PI * (0.92 + 1.16 * clamp(v, 0, 100) / 100);
      const arc = (v0, v1, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.arc(cx, cy, r, ang(v0), ang(v1)); ctx.stroke(); };
      arc(0, 100, '#1b2c35', 30);
      if (ore) { arc(lo, hi, COL.green, 30); arc(hi, burst, '#a8691c', 30); arc(burst, 100, COL.red, 30); }
      const e = clamp(D.energy, 0, 100), hot = ore && e > hi, ok = ore && e >= lo && e <= hi;
      const col = !ore ? COL.dim : e >= burst - 8 ? COL.red : hot ? COL.amber : ok ? COL.green : COL.text;
      // The needle.
      const q = ang(e);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(q) * 34, cy + Math.sin(q) * 34); ctx.lineTo(cx + Math.cos(q) * (r + 13), cy + Math.sin(q) * (r + 13)); ctx.stroke();
      ui.circle(cx, cy, 17, col);
      ui.text(ore ? ore.name : 'нет породы', 20, 38, 34, ore ? COL.text : COL.dim, {weight: 700, max: 300});
      const word = !ore ? 'НАВЕДИТЕ' : !l ? 'ПОРОДА' : e >= burst - 8 ? 'СБРОСЬ' : hot ? 'ГОРЯЧО' : ok ? 'ДЕРЖИ' : D.on ? 'ЖМИ' : l && seam > 0.5 ? 'ШОВ' : 'КУСОК';
      ui.text(word, cx, 312, 44, col, {align: 'center', weight: 800});
      // The pressure and how far the lump has cracked.
      const bar = (x, k, c, t) => { ui.rect(x, 66, 50, 188, '#14242c', 8); const h = 188 * clamp(k, 0, 1); if (h > 3) ui.rect(x, 66 + 188 - h, 50, h, c, 8); ui.text(t, x + 25, 286, 22, COL.dim, {align: 'center', weight: 700}); };
      bar(326, D.power, COL.cyan, 'НАЖИМ'); bar(446, G?.k ?? l?.k ?? 0, COL.orange, 'СКОЛ');
      ui.text(String(Math.round(D.power * 100)), 351, 50, 32, COL.cyan, {align: 'center', weight: 700});
      if (seam > 0.5) { ui.rect(426, 12, 82, 42, COL.green, 8); ui.text('ШОВ', 467, 44, 32, '#06210f', {align: 'center', weight: 800}); }
      else ui.text(`${Math.round((G?.k ?? l?.k ?? 0) * 100)}%`, 471, 50, 32, COL.orange, {align: 'center', weight: 700});
    });
  }

  // ---- drawing
  const vA = new THREE.Vector3(), vG = new THREE.Vector3(REST[0], REST[1], REST[2]), qT = new THREE.Quaternion(), mT = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const pose = {p: new THREE.Vector3(...REST), q: new THREE.Quaternion()};
  D.camP = new THREE.Vector3(); D.camQ = new THREE.Quaternion();
  const restQ = TOOL_REST.q;
  const lowQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0.1, 0.08));
  const lerp = (a, b, k) => a + (b - a) * k;
  const inv = new THREE.Quaternion(), kickQ = new THREE.Quaternion(), AXIS_X = new THREE.Vector3(1, 0, 0);
  const vH = new THREE.Vector3(), vN = new THREE.Vector3(), qN = new THREE.Quaternion(), bX = new THREE.Vector3(), bY = new THREE.Vector3(), bZ = new THREE.Vector3();

  // ---- the arms (hands/rig.mjs): both hands stay on the tool, the left one lets go for a chunk
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), sA = new THREE.Vector3(), wL = new THREE.Vector3(), qL = new THREE.Quaternion();
  const fist = grip(TOOL_HANDS.Rr), poseL = grip(TOOL_HANDS.Rl), poseR = {f: fist.f.map((a) => a.slice()), th: fist.th};
  const inLeft = new THREE.Group(), UNDER = new THREE.Matrix4().makeTranslation(0, PALM_Y - 0.145, -0.07);
  inLeft.name = 'drill:left'; inLeft.matrixAutoUpdate = false;
  let bound = null, leftOn = 1;
  function bind() {
    const rig = R.hands?.rig;
    if (!rig || bound === rig) return;
    bound = rig; rig.root.add(inLeft);
    const place = rig.place;
    rig.place = (eye, camQ, dt) => { place(eye, camQ, dt); if (tool.group.visible) arms(rig, dt); else inLeft.visible = false; };
    // The vein is what the dot is on: no outline of a thing to be put there.
    R.hands.addFocus?.((eye, out, dir) => {
      const a = D.aim;
      if (!D.held || !D.vein) return;
      if (a) out.push({kind: 'vein', id: a.F.key, p: a.p, r: 0.3, reach: SEE + 1, bias: 0.6, sure: true, lines: () => null});
      else out.push({kind: 'vein', id: 'near', p: mad(eye, R.eyeDir().dir, 1.2), r: 0.5, reach: 3, bias: 60, sure: true, lines: () => null});
    });
  }
  function arms(rig, dt) {
    mA.compose(D.camP, D.camQ, ONE);
    mB.multiplyMatrices(mA, TOOL_HANDS.right).decompose(rig.R.w, rig.R.q, sA);
    // The first finger lies along the guard and pulls when the drill runs.
    for (let j = 1; j < 4; j++) poseR.f[0][j] += (fist.f[0][j] * (D.on ? 0.92 : 0.5) - poseR.f[0][j]) * Math.min(1, dt * 18);
    rig.R.bend(poseR, 1);
    // The wristband brings its own left arm up to the eyes: this one is not drawn then.
    const wrist = !!R.devices?.wrist?.group?.visible;
    if (wrist || (rig.cur && rig.cur.side < 0)) leftOn = 0;
    else {
      leftOn = Math.min(1, leftOn + dt * 3.5);
      const k = leftOn >= 1 ? 1 : leftOn * leftOn;
      mB.multiplyMatrices(mA, TOOL_HANDS.left).decompose(wL, qL, sA);
      rig.L.w.lerp(wL, k); rig.L.q.slerp(qL, k); rig.L.bend(poseL, k);
    }
    for (const a of [rig.R, rig.L]) { a.vis = 1; a.mesh.visible = !(wrist && a === rig.L); a.solve(); }
    inLeft.visible = inLeft.children.length > 0;
    if (inLeft.visible) inLeft.matrix.multiplyMatrices(rig.L.H, UNDER);
    rig.holder.visible = false; rig.root.visible = true;
    rig.root.scale.setScalar(1); rig.root.updateMatrixWorld(true);
  }
  /** What the left hand carries to the pack: the thing's drawing, or nothing. */
  function carry(t) {
    for (const m of [...inLeft.children]) { m.userData.thing?.water?.material.dispose(); inLeft.remove(m); }
    if (t) inLeft.add(chunkMesh(t));
  }

  function draw(eye, camQ, dt) {
    // With no vein about it hangs low by the leg and leaves the view free.
    D.low = (D.low ?? 1) + clamp((D.vein ? 0 : 1) - (D.low ?? 1), -dt * 3, dt * 2.4);
    const lowK = D.low * D.low * (3 - 2 * D.low);
    const show = D.up > 0.01 && !g.seated;
    tool.group.visible = show;
    if (show) {
      const a = D.aim;
      let len_ = 0.6;
      vG.set(lerp(REST[0], LOW[0], lowK), lerp(REST[1], LOW[1], lowK), lerp(REST[2], LOW[2], lowK)); qT.copy(restQ).slerp(lowQ, lowK);
      if (a && a.t < SEE) {
        // The nose turns to the point under the gaze; the bar runs out to it.
        const l = a.lump, z = l ? domeAt(l, a.u - l.u, a.v - l.v) : 0.08;
        const p = add(a.F.sys, add(add(a.F.rS.map((x) => x * a.u), a.F.uS.map((x) => x * a.v)), a.F.nS.map((x) => x * z)));
        vA.set(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]).applyQuaternion(inv.copy(camQ).conjugate());
        // The bar's own line lies 5 cm over the grip.
        const G = vH.copy(vG); G.y += 0.05;
        const L0 = vA.distanceTo(G), back = Math.max(0, NOSE + 0.17 - L0);
        mT.lookAt(G, vA, UP); const q = qN.setFromRotationMatrix(mT);
        const k = clamp((a.t < REACH ? 1 : 0.35) * (0.25 + 0.75 * D.ext) + (a.t < REACH ? 0.35 : 0), 0, 1);
        qT.slerp(q, k);
        vG.addScaledVector(vN.copy(vA).sub(G).normalize(), -back * D.ext);
        len_ = 0.6 + Math.max(0, L0 - 0.6) * D.ext + (D.on ? 0.012 : 0);
      }
      const s = Math.min(1, dt * 16);
      pose.p.lerp(vG, s); pose.q.slerp(qT, s);
      const load = D.on ? clamp(D.energy / 80, 0.15, 1.3) : 0, j = 0.0011 + 0.0022 * load;
      const t = g.t * 1000;
      const sway = Math.sin(g.t * 1.3) * 0.0016;
      vA.copy(pose.p);
      if (D.on) { vA.x += Math.sin(t * 0.21) * j; vA.y += Math.sin(t * 0.17 + 1) * j; vA.z += Math.sin(t * 0.31) * j * 1.6; }
      vA.y += sway - (1 - D.up) * 0.5; vA.z += D.kick * 0.05 * D.kick;
      D.camP.copy(vA); D.camQ.copy(pose.q).multiply(kickQ.setFromAxisAngle(AXIS_X, D.kick * D.kick * 0.09));
      tool.group.position.copy(vA.applyQuaternion(camQ));
      tool.group.quaternion.copy(camQ).multiply(D.camQ);
      tool.reach(len_);
      tool.head.rotation.z = -D.spin;
      const hot = D.heat;
      tool.tip.visible = hot > 0.05;
      if (hot > 0.05) tool.tipMat.color.setRGB(1.9 * hot, 0.5 * hot, 0.08 * hot);
      tool.ring.set(D.on ? 0xffffff : 0x9fd8ff, D.on ? 2.2 : 0.7);
      tool.light.intensity = D.up * (D.on ? 2.6 : 0.9);
      tool.light.color.setRGB(1, 0.96, 0.9);
    } else { pose.p.set(...REST); pose.q.copy(restQ); tool.light.intensity = 0; }
    // What flies: the frame of the face, relative to the eyes.
    if (fxFace) {
      const F = fxFace;
      fx.position.set(F.sys[0] - eye[0], F.sys[1] - eye[1], F.sys[2] - eye[2]);
      mT.makeBasis(bX.set(...F.rS), bY.set(...F.uS), bZ.set(...F.nS));
      fx.quaternion.setFromRotationMatrix(mT);
    }
  }

  function animate(dt) {
    sparks.step(dt); dust.step(dt);
    for (const q of crumbs) {
      if (q.t > 5) { q.m.visible = false; continue; }
      q.t += dt;
      const floor = fxFace ? -fxFace.spot.pos[1] : -9;
      if (q.p[1] > floor || q.v[1] > 0) {
        q.v[1] -= 1.62 * dt;
        for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt;
        if (q.p[1] < floor) { q.p[1] = floor; q.v = [q.v[0] * 0.4, Math.abs(q.v[1]) > 0.35 ? -q.v[1] * 0.3 : 0, q.v[2] * 0.4]; q.w *= 0.4; }
        q.m.rotation.x += q.w * dt; q.m.rotation.z += q.w * 0.7 * dt;
      }
      q.m.position.set(...q.p);
    }
    for (let i = lands.length - 1; i >= 0; i--) if (g.t >= lands[i].t) { R.sfx('lbThud', {gain: 0.6, steel: lands[i].steel, at: lands[i].at}); lands.splice(i, 1); }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i], t = (f.t += dt);
      f.mesh.position.set(f.from[0] + f.v[0] * t, f.from[1] + f.v[1] * t - 0.81 * t * t, f.from[2] + f.v[2] * t);
      f.mesh.children[0].rotation.set(f.w * t, f.w * 0.6 * t, 0);
      if (t >= f.T) { fx.remove(f.mesh); flying.splice(i, 1); }
    }
  }

  function prompt() {
    if (!D.held) return D.bare ? [D.bare.l1, D.bare.l2] : null;
    const a = D.aim;
    if (g.t - D.noteT < 1.5 && D.note) return [D.note[0].toUpperCase() + D.note.slice(1), 'бур достаёт на два с половиной метра'];
    if (!a) return null;
    const ore = def.ores[a.F.good];
    if (a.t > REACH) return [`Жила: ${ore.name.toLowerCase()}`, 'подойдите ближе'];
    if (D.on) return D.gauge && D.energy > D.gauge.green[1] ? ['Перегрев: сбавьте нажим', 'колесо вниз или отпустите кнопку'] : ['Держите стрелку в зелёном', 'колесо — нажим'];
    if (!a.lump) return [`Жила: ${ore.name.toLowerCase()}`, a.F.lumps.every((l) => l.gone) ? 'забой выбран: новый пласт откроется позже' : 'наведите на выступающий кусок'];
    return [`ЛКМ — бурить · ${ore.name.toLowerCase()}`, seamAt(a.lump, a.u, a.v) > 0.5 ? 'бур в шве: пойдёт легче' : 'светлый шов мягче · колесо — нажим'];
  }

  return {
    D, faces, tool, press, wheel, step, draw, animate, prompt, trigger, holds, gaze, seamAt, carry,
    voices(T) {
      if (D.held && (D.on || D.ext > 0.05)) {
        const load = clamp(D.energy / 85, 0, 1.15), bite = D.on && D.ext > 0.9 && D.aim ? 0.35 + 0.65 * load : 0;
        T.lbDrill = {gain: 0.34 * Math.min(1, D.ext * 1.4), f: 128 - 52 * load + 8 * Math.sin(g.t * 9) * load, load, bite};
      }
    },
  };
}
