// The train of the city, «Кольцо 1» (showcase stage 10, Alex 2026-12-22: the
// transport of Lorville; ADR 0071): a closed line round the port, the rift,
// the masses and the gate, five trains of two wagons, two stops. One boards
// through the platform's glass doors, rides 90 seconds past the city and gets
// off: no loading screen, no jump (WORLD-1, WORLD-2).
//
// Where every train is follows from the core's clock alone (line.mjs), so
// nothing is saved. A wagon is a frame like the ship: the body keeps its place
// in it while it moves. The hull and the inside are models/make_tram.py, the
// stops models/make_stop.py, the beam and what hangs by it line-walls.mjs; here are
// the panes, the leaves, the
// boards that count, the people who ride.
import * as THREE from 'three';
import {createLine} from './line.mjs';
import {Soup, mad, sub} from './soup.mjs';
import {buildTrack} from './line-walls.mjs';
import {buildKit} from './kit.mjs';
import {makePeople} from './people.mjs';
import {cached, canvasTexture, FONT} from './places.mjs';
import {BODY} from './body.mjs';
import {makeFrame} from './game/frames.mjs';
import {qmul, qrot, qFromBasis, clamp} from './game/math.mjs';
import CAR from '../models/tram.json';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const paneMaterial = () => cached('mat:line-glass', () => new THREE.MeshStandardMaterial({color: 0xc4d2d6, roughness: 0.05, metalness: 0, envMapIntensity: 0.12, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide}));
/** Flat panes joined into one mesh: [axis the pane looks along, its place on it, a0, a1, y0, y1]. */
function panes(list, name) {
  const s = new Soup();
  for (const [axis, at, a0, a1, y0, y1] of list) {
    const P = axis === 'x' ? (a, y) => [at, y, a] : (a, y) => [a, y, at];
    s.quad(P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1));
  }
  const m = s.mesh(paneMaterial(), name);
  m.renderOrder = 3; m.userData.noCast = true;
  return m;
}

/** A picture the page draws again: draw(key, (g, W, H) => ...) only when the key is new. */
function live(W, H) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const tex = new THREE.CanvasTexture(cv), g = cv.getContext('2d', {willReadFrequently: true});
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let was = null;
  return {tex, draw(key, f) { if (key === was) return; was = key; g.setTransform(1, 0, 0, 1, 0, 0); f(g, W, H); tex.needsUpdate = true; }};
}
function screens(tex, list, name) {
  // [middle x, y, z, the way it looks (x, z), width, height]
  const p = [], uv = [], ix = [], n = [];
  for (const [x, y, z, fx, fz, w, h] of list) {
    const o = p.length / 3, rx = fz, rz = -fx;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x + rx * i * w / 2, y + j * h / 2, z + rz * i * w / 2); uv.push((i + 1) / 2, (j + 1) / 2); n.push(fx, 0, fz); }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(1.1, 1.1, 1.1)}));
  m.name = name; m.userData.keep = true;
  return m;
}

/** The map of the line on the platform's wall. */
function mapPicture(line, d) {
  return canvasTexture(1040, 440, (g, W, H) => {
    g.fillStyle = '#0d1317'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8752a'; g.fillRect(0, 0, W, 8);
    g.fillStyle = '#f4f6f8'; g.font = `800 44px ${FONT}`; g.textBaseline = 'middle'; g.fillText(d.name.toUpperCase(), 32, 48);
    g.fillStyle = '#9fb7c4'; g.font = `600 30px ${FONT}`; g.textAlign = 'right';
    g.fillText(`${(line.length / 1000).toFixed(1).replace('.', ',')} км · поезд каждые ${Math.round(line.period / d.trains)} с`, W - 32, 48);
    const x0 = -300, x1 = 2300, X = (x) => 60 + (W - 120) * (x - x0) / (x1 - x0), Y = (z) => 236 + z * 0.34;
    g.lineWidth = 12; g.strokeStyle = '#e8752a'; g.lineJoin = 'round'; g.beginPath();
    for (let s = 0; s < line.length; s += 15) { const p = line.pose(s).p; g[s ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[2])); }
    g.closePath(); g.stroke();
    // Which way it runs.
    g.fillStyle = '#0d1317';
    for (let s = 300; s < line.length; s += 700) { const o = line.pose(s); g.save(); g.translate(X(o.p[0]), Y(o.p[2])); g.rotate(Math.atan2(o.f[2], o.f[0])); g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -5); g.lineTo(-4, 5); g.fill(); g.restore(); }
    line.stops.forEach((q, i) => {
      const p = line.pose(q.s).p, x = X(p[0]), y = Y(p[2]);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill();
      g.fillStyle = '#0d1317'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
      g.textAlign = i ? 'right' : 'left'; g.fillStyle = '#f4f6f8'; g.font = `700 34px ${FONT}`;
      g.fillText(q.name, i ? x - 8 : x + 6, y + 46);
      g.fillStyle = '#9fb7c4'; g.font = `500 25px ${FONT}`; g.fillText(q.note ?? '', i ? x - 8 : x + 6, y + 78);
    });
  });
}

/** The long strip over the windows of a wagon. */
function stripPicture(line, d) {
  return canvasTexture(2048, 144, (g, W, H) => {
    g.fillStyle = '#0c1216'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8752a'; g.fillRect(0, 0, 250, H);
    g.fillStyle = '#ffffff'; g.font = `800 48px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(d.name, 125, H / 2 + 2);
    const x0 = 330, x1 = 1370, y = 98, names = [...line.stops, line.stops[0]];
    g.strokeStyle = '#e8752a'; g.lineWidth = 10; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    names.forEach((q, i) => {
      const x = x0 + (x1 - x0) * i / (names.length - 1), side = i === 0 ? 'left' : i === names.length - 1 ? 'right' : 'center';
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill();
      g.fillStyle = '#0c1216'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
      g.fillStyle = '#e9eef1'; g.font = `700 40px ${FONT}`; g.textAlign = side; g.fillText(q.name, x + (side === 'left' ? -14 : side === 'right' ? 14 : 0), 40);
    });
    g.fillStyle = '#17343a'; g.fillRect(1440, 0, W - 1440, H);
    g.fillStyle = '#9fe2e8'; g.font = `700 44px ${FONT}`; g.textAlign = 'center'; g.fillText('Держитесь за поручень', 1744, 48);
    g.font = `500 34px ${FONT}`; g.fillText('впереди поворот над Расколом', 1744, 100);
  });
}

/** The decor entry «line»: everything of it that is drawn. `kits`: the stops' kits, in the line's order. */
export function buildLine(d, group, kits) {
  const line = createLine(d);
  buildTrack(line, group);

  // ---- the stops: panes, the platform's leaves, the boards, the map
  const map = mapPicture(line, d), S = d.stop, W2 = S.w / 2;
  const stops = line.stops.map((q, i) => {
    const kit = kits[i], root = new THREE.Group(), part = (n) => kit.rooms.find((r) => r.name === n);
    root.name = `line:stop:${q.id}`;
    root.position.set(...q.origin);
    group.add(root);
    const e = [-17, ...S.doors.flatMap((x) => [x - W2, x + W2]), 17], list = [];
    for (let k = 0; k < e.length; k += 2) list.push(['z', -0.015, e[k], e[k + 1], 0.16, S.h]);
    for (let x = -17; x < 17; x += 3.4) list.push(['z', 0.02, x, x + 3.4, 3.02, 4.42]);
    root.add(panes(list, 'line:screen'));
    const leaves = S.doors.flatMap((x) => ['leaf-l', 'leaf-r'].map((n, s) => {
      const r = part(n), m = new THREE.Mesh(r.mesh.geometry, kit.material), x0 = x - S.doors[1];
      r.moved = true; r.mesh.visible = false;
      m.name = 'line:leaf'; m.userData = {keep: true, noCast: true, x0, way: (s ? 1 : -1) * (W2 - 0.04)};
      const at = S.doors[1] + (s ? W2 / 2 : -W2 / 2);
      m.add(panes([['z', -0.025, at - W2 / 2 + 0.06, at + W2 / 2 - 0.06, 0.16, S.h - 0.1]], 'line:leaf-pane'));
      root.add(m);
      return m;
    }));
    const board = live(660, 156);
    root.add(screens(board.tex, S.boards.flatMap((x) => [-1, 1].map((s) => [x + s * 0.074, 3.27, 2.8, s, 0, 2.12, 0.5])), 'line:boards'));
    const [mx0, my0, mx1, my1] = S.map;
    root.add(screens(map, [[(mx0 + mx1) / 2, (my0 + my1) / 2, 6.352, 0, -1, mx1 - mx0, my1 - my0]], 'line:map'));
    return {...q, i, root, leaves, board, open: -1};
  });

  // ---- the wagons
  const kit = buildKit('tram', new THREE.Group()), geo = (n) => kit.rooms.find((r) => r.name === n).mesh.geometry;
  const sides = [-1, 1], pane = [], D = CAR.door_w / 2;
  for (const s of sides) {
    for (const [a, b] of CAR.windows) pane.push(['x', s * 1.59, a, b, CAR.sill, CAR.head]);
    pane.push(['z', s * 7.93, CAR.front[0], CAR.front[2], CAR.front[1], CAR.front[3]]);
  }
  const paneGeo = panes(pane, 'tram:panes').geometry;
  const leafPane = ['leaf-a', 'leaf-b'].map((n, i) => { const z = CAR.doors[0] + (i ? 0 : -D); return panes([['x', 1.555, z + 0.11, z + D - 0.11, CAR.sill - 0.02, CAR.head]], 'tram:leaf-pane').geometry; });
  const info = live(1240, 124);
  const plates = sides.flatMap((s) => CAR.doors.map((z) => [s * 1.447, 2.215, z, -s, 0, 1.7, 0.17]));
  const plateGeo = screens(info.tex, plates, 'tram:plates');
  // Over the windows: the line, its stops, a word to who rides.
  // It lies on the slanted panel under the ceiling (make_tram.py: its middle at 1.2, 0.13 under the ceiling, leaning by 0.52).
  const slant = new Soup();
  for (const s of sides) {
    const u = [-s * Math.cos(0.52), Math.sin(0.52), 0], n = [-s * Math.sin(0.52), -Math.cos(0.52), 0], c = mad([s * 1.2, CAR.high - 0.13, 0], n, 0.025);
    const at = (a, b) => mad(c, [0, 0, s], a * 2.75, u, b * 0.19);
    slant.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), [0, 0, 1, 1]);
  }
  const strip = slant.mesh(new THREE.MeshBasicMaterial({map: stripPicture(line, d), color: new THREE.Color(0.9, 0.9, 0.9)}), 'tram:strip');
  const wagons = Array.from({length: d.trains * d.wagons}, (_, i) => {
    const w = new THREE.Group(), train = Math.floor(i / d.wagons), no = i % d.wagons;
    w.name = `tram:${train}:${no}`;
    w.userData.keep = true;
    const add = (g, m, name, noCast) => { const o = new THREE.Mesh(g, m); o.name = name; o.userData = {keep: true, noCast}; w.add(o); return o; };
    const hull = add(geo('out'), kit.material, 'tram:hull', false), room = add(geo('in'), kit.material, 'tram:room', true);
    const glass = add(paneGeo, paneMaterial(), 'tram:panes', true);
    glass.renderOrder = 3;
    if (no === 0) add(geo('nose'), kit.material, 'tram:nose', true);
    if (no === d.wagons - 1) add(geo('tail'), kit.material, 'tram:tail', true).rotation.y = Math.PI;
    const leaves = sides.flatMap((s) => CAR.doors.flatMap((z) => ['leaf-a', 'leaf-b'].map((n, k) => {
      const o = add(geo(n), kit.material, 'tram:leaf', true), p = new THREE.Mesh(leafPane[k], paneMaterial());
      p.renderOrder = 3; p.userData = {keep: true, noCast: true};
      o.add(p);
      if (s < 0) o.rotation.y = Math.PI;
      o.userData.side = s;
      // Shut at the doorway: the parts were made at the right side's first one.
      o.userData.z0 = s > 0 ? z - CAR.doors[0] : z + CAR.doors[0];
      o.userData.way = (k ? 1 : -1) * s * (D - 0.02);
      o.position.z = o.userData.z0;
      return o;
    })));
    const plate = new THREE.Mesh(plateGeo.geometry, plateGeo.material);
    plate.userData = {keep: true, noCast: true};
    plate.add(new THREE.Mesh(strip.geometry, strip.material));
    plate.children[0].userData = {keep: true, noCast: true};
    w.add(plate);
    group.add(w);
    return {w, train, no, room, glass, leaves, plate, open: null, dist: 1e9};
  });
  // The lamps for what moves ride with the wagon the eyes are nearest to. They shine without a room of their own (air.mjs).
  for (const l of kit.lights) l.userData.air = null;
  const riders = [0, 1].map((i) => { const g = new THREE.Group(); return {g, people: makePeople({stand: CAR.people[i], walk: []}, g, {y: 0, light: kit.light})}; });

  const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  /** Where wagon `no` of a train at s metres is: the pose of its middle. */
  const wagonPose = (s, no) => line.pose(s + d.pitch * ((d.wagons - 1) / 2 - no));
  let nearTrain = -1;
  /** Put everything where the clock says. eye: in the place's metres. Returns the state of the trains. */
  function draw(t, eye) {
    const trains = Array.from({length: d.trains}, (_, k) => line.at(t, k));
    let best = null;
    for (const c of wagons) {
      const o = wagonPose(trains[c.train].s, c.no);
      c.pose = o;
      m4.makeBasis(X.set(...o.r), Y.set(...o.u), Z.set(-o.f[0], -o.f[1], -o.f[2]));
      c.w.quaternion.setFromRotationMatrix(m4);
      c.w.position.set(...o.p);
      c.dist = Math.hypot(o.p[0] - eye[0], o.p[1] - eye[1], o.p[2] - eye[2]);
      if (!best || c.dist < best.dist) best = c;
      c.w.visible = c.dist < 6000;
      c.room.visible = c.dist < 700; c.glass.visible = c.dist < 260; c.plate.visible = false;
      const {stop, doors} = trains[c.train], side = stop < 0 ? 0 : line.stops[stop].side, key = c.dist < 400 ? `${side}:${doors.toFixed(3)}` : 'far';
      if (key !== c.open) {
        c.open = key;
        for (const l of c.leaves) { l.visible = c.dist < 400; l.position.z = l.userData.z0 + (l.userData.side === side ? doors * l.userData.way : 0); }
      }
    }
    // The nearest train carries the people, the screens and the lamps.
    if (best.train !== nearTrain) { nearTrain = best.train; riders.forEach((r, i) => wagons.find((c) => c.train === nearTrain && c.no === i).w.add(r.g)); }
    for (const c of wagons) if (c.train === nearTrain) {
      c.plate.visible = c.dist < 60;
      if (c.dist < 90) { const r = sub(eye, c.pose.p), o = c.pose, dot = (a) => r[0] * a[0] + r[1] * a[1] + r[2] * a[2]; riders[c.no].people.update(t, [dot(o.r), dot(o.u), -dot(o.f)]); riders[c.no].g.visible = true; } else riders[c.no].g.visible = false;
    }
    if (kit.lights[0].parent !== best.w) for (const l of kit.lights) best.w.add(l);
    // The screens over the doors: the next stop, the time to it, the way so far.
    const me = trains[nearTrain], nx = me.stop >= 0 && me.left > 3 ? me.stop : line.next(me.s).i, q = line.stops[nx], here = me.stop === nx;
    const other = line.stops[(nx + 1) % line.stops.length], eta = here ? 0 : Math.ceil(line.eta(t, nearTrain, nx));
    if (best.dist < 60) info.draw(`${nx}:${here}:${eta}`, (g, W, H) => {
      g.fillStyle = '#0a1014'; g.fillRect(0, 0, W, H);
      g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillStyle = '#e8752a'; g.fillRect(0, 0, 14, H);
      g.fillStyle = '#ffffff'; g.font = `800 58px ${FONT}`; g.fillText(q.name, 40, 46);
      g.fillStyle = here ? '#7dffb0' : '#f2b03c'; g.textAlign = 'right';
      g.fillText(here ? (q.side > 0 ? 'выход справа ▸' : '◂ выход слева') : mmss(eta), W - 30, 46);
      const k = here ? 1 : clamp(1 - eta / Math.max(1, line.leg(nx)), 0, 1);
      g.fillStyle = '#2b3940'; g.fillRect(40, 96, W - 80, 8);
      g.fillStyle = '#e8752a'; g.fillRect(40, 96, (W - 80) * k, 8);
      g.fillStyle = '#ffffff'; for (const x of [40, W - 40]) { g.beginPath(); g.arc(x, 100, 11, 0, 7); g.fill(); }
      void other;
    });
    for (const s of stops) {
      const c = trains.find((q2) => q2.stop === s.i), open = c?.doors ?? 0;
      if (open !== s.open) { s.open = open; for (const l of s.leaves) l.position.x = l.userData.x0 + l.userData.way * open; }
      if (Math.hypot(s.origin[0] - eye[0], s.origin[1] - eye[1], s.origin[2] - eye[2]) > 120) continue;
      const to = line.stops[(s.i + 1) % line.stops.length].name, w0 = Math.ceil(line.wait(t, s.i)), w1 = w0 > 0 ? w0 + Math.round(line.period / d.trains) : Math.round(line.period / d.trains);
      const go = c && c.left > 0 ? Math.max(0, Math.ceil(c.left - 1.8)) : -1;
      s.board.draw(`${w0}:${go}`, (g, W, H) => {
        g.fillStyle = '#07090b'; g.fillRect(0, 0, W, H);
        g.textBaseline = 'middle'; g.textAlign = 'left';
        const word = go >= 0 ? (go > 2 ? 'посадка' : 'стойте') : mmss(w0);
        g.textAlign = 'right'; g.fillStyle = go >= 0 ? '#7dffb0' : '#ffb347'; g.font = `800 54px ${FONT}`;
        g.fillText(word, W - 24, 46);
        const room = W - 24 - g.measureText(word).width - 54;
        let f = 52; g.fillStyle = '#ffb347'; g.textAlign = 'left';
        do { f -= 2; g.font = `700 ${f}px ${FONT}`; } while (g.measureText(to).width > room);
        g.fillText(to, 24, 46);
        g.textAlign = 'left'; g.fillStyle = '#c98a3a'; g.font = `600 36px ${FONT}`;
        g.fillText(go >= 0 ? `двери закроются через ${go} с` : `следующий · ${mmss(w1)}`, 24, 114);
      });
    }
    return trains;
  }
  /** What the eyes at a point of the place breathe inside a wagon (view.mjs), or null. */
  function air(eye) {
    for (const c of wagons) {
      if (!c.pose || c.dist > 14) continue;
      const o = c.pose, r = sub(eye, o.p), e = [r[0] * o.r[0] + r[1] * o.r[1] + r[2] * o.r[2], r[0] * o.u[0] + r[1] * o.u[1] + r[2] * o.u[2], -(r[0] * o.f[0] + r[1] * o.f[1] + r[2] * o.f[2])];
      if (Math.abs(e[0]) > CAR.in || Math.abs(e[2]) > CAR.end || e[1] < -0.1 || e[1] > CAR.high) continue;
      return {x: o.r, y: o.u, z: o.f.map((v) => -v), eye: e, room: {kit: 'tram', room: 'tram:0', name: 'in', sun: false, box: [[-CAR.in, 0, -CAR.end], [CAR.in, CAR.high, CAR.end]], light: kit.light(e[0], e[1], e[2])}};
    }
    return null;
  }
  return {line, data: d, stops, wagons, draw, wagonPose, air, kit, material: kit.material};
}

// ---------- the ride ----------

export function createTram({game, view}) {
  const g = game.g, A = view.built.city?.anchors?.line, city = g.frames.city;
  if (!A || !city) return null;
  const {line, data: d} = A, S = d.stop, W2 = S.w / 2, cityQ = city.q;
  const st = {train: 0, no: 0, trains: [], rides: 0, last: -1, said: '', v: 0};
  const IN = CAR.in, END = CAR.end, D = CAR.door_w / 2;

  // The wagon the body stands in: a frame that goes with the train.
  const still = [];
  const wall = (min, max, id) => still.push({type: 'box', min, max, id: `tram:${id}`});
  still.push({type: 'floor', min: [-CAR.out, -CAR.half], max: [CAR.out, CAR.half], y: 0, id: 'tram:floor'});
  wall([-2, CAR.high, -CAR.half], [2, CAR.high + 0.4, CAR.half], 'roof');
  for (const s of [-1, 1]) {
    wall([-2, 0, s > 0 ? END : -END - 0.5], [2, CAR.high, s > 0 ? END + 0.5 : -END], 'end');
    const x0 = s > 0 ? IN : -IN - 0.3, x1 = s > 0 ? IN + 0.3 : -IN;
    for (const [a, b] of [[-END, CAR.doors[0] - D], [CAR.doors[0] + D, CAR.doors[1] - D], [CAR.doors[1] + D, END]]) wall([x0, 0, a], [x1, CAR.high, b], 'wall');
    for (const [a, b] of CAR.benches) wall([s > 0 ? IN - CAR.bench_d : -IN, 0, a], [s > 0 ? IN : -IN + CAR.bench_d, CAR.bench_h, b], 'bench');
  }
  const doorBox = (s) => CAR.doors.map((z) => ({type: 'box', min: [s > 0 ? IN : -IN - 0.3, 0, z - D], max: [s > 0 ? IN + 0.3 : -IN, CAR.high, z + D], id: 'tram:door'}));
  const shut = {'-1': doorBox(-1), 1: doorBox(1)};
  // The platform seen from inside the wagon, while its doors are open.
  const ledge = (s) => ({type: 'floor', min: [s > 0 ? IN : -IN - 4, -CAR.half], max: [s > 0 ? IN + 4 : -IN, CAR.half], y: 0, id: 'tram:platform'});
  let cols = still;
  const frame = makeFrame('tram', 'car', city.origin.slice(), cityQ.slice(), {name: d.name, place: 'city', gravity: 9.81, colliders: () => cols, ground: null, speed: 0});

  const state = () => st.trains[st.train];
  const poseOf = (train, no) => A.wagonPose(st.trains[train].s, no);
  function setFrame() {
    const o = poseOf(st.train, st.no);
    frame.origin = city.toSys(o.p);
    frame.q = qmul(cityQ, qFromBasis(o.r, o.u, o.f.map((v) => -v)));
    frame.dirUp = qrot(frame.q, [0, 1, 0]);
  }
  /** A point of the city in a wagon's metres. */
  function local(train, no, p) {
    const o = poseOf(train, no), r = sub(p, o.p), dot = (a) => r[0] * a[0] + r[1] * a[1] + r[2] * a[2];
    return [dot(o.r), dot(o.u), -dot(o.f)];
  }
  const eta = (s) => line.eta(g.S.t, st.train, s);
  const nextOf = () => { const q = state(); return q.stop >= 0 && q.left > 3 ? q.stop : line.next(q.s).i; };

  function step(dt) {
    const riding = g.frame === frame, was = st.trains[st.train]?.v ?? 0;
    const eyeSys = game.eyeWorld();
    // The clock of the core moves the trains; the body goes with its floor.
    st.trains = Array.from({length: d.trains}, (_, k) => line.at(g.S.t, k));
    setFrame();
    const eye = city.toLocal(riding ? game.eyeWorld() : eyeSys);
    A.draw(g.S.t, eye);
    const me = state();
    st.v = riding ? me.v : 0;
    frame.speed = riding ? Math.max(me.v, was) + 2 : 0;
    const side = me.stop >= 0 ? line.stops[me.stop].side : 0, b = g.body, push = 2.4 * dt;

    // Colliders of the platform's doors and of a standing car, for who walks on the platform.
    if (g.frame === city && !g.seated) for (const s of A.stops) {
      const o = s.origin, x = b.pos[0] - o[0], z = b.pos[2] - o[2];
      if (Math.abs(x) > 40 || Math.abs(z) > 30 || Math.abs(b.pos[1] - o[1]) > 6) continue;
      const k = st.trains.findIndex((q) => q.stop === s.i), open = k >= 0 && st.trains[k].doors > 0.9;
      const out = open ? null : S.doors.map((q) => ({type: 'box', min: [o[0] + q - W2, o[1], o[2] - 0.06], max: [o[0] + q + W2, o[1] + S.h, o[2] + 0.02], id: 'stop:door'}));
      if (k >= 0) city.dynamic.push({type: 'floor', min: [o[0] - 17, o[2] - 3.4], max: [o[0] + 17, o[2] + 0.1], y: o[1], id: 'stop:car'});
      // Nobody is caught by the doors: who stands in the doorway is taken back to the platform.
      // Until he is out, a wall stands behind his back and not the doors he is in.
      const deep = BODY.radius + 0.016 - z;
      if (!open && Math.abs(x) < 17 && deep > 0 && z > -1.2) {
        b.pos[2] += Math.min(push, deep + 0.01);
        city.dynamic.push({type: 'box', min: [o[0] - 17, o[1], b.pos[2] - BODY.radius - 0.5], max: [o[0] + 17, o[1] + S.h, b.pos[2] - BODY.radius - 0.005], id: 'stop:door'});
      } else if (out) city.dynamic.push(...out);
    }
    if (riding) {
      const open = me.stop >= 0 && me.doors > 0.9;
      cols = still.concat(open && side > 0 ? [] : shut[1], open && side < 0 ? [] : shut['-1'], me.stop >= 0 ? [ledge(side)] : []);
      const way = Math.sign(b.pos[0]), deep = Math.abs(b.pos[0]) - (IN - BODY.radius) - 0.004;
      if (!(open && way === side) && deep > 0) {
        b.pos[0] -= way * Math.min(push, deep + 0.01);
        const x = Math.abs(b.pos[0]) + BODY.radius + 0.005;
        cols = still.concat(shut[-way], [{type: 'box', min: [way > 0 ? x : -x - 0.5, 0, -END], max: [way > 0 ? x + 0.5 : -x, CAR.high, END], id: 'tram:door'}], me.stop >= 0 ? [ledge(side)] : []);
      }
      // What the speaker says.
      if (me.stop < 0) {
        const n = line.next(me.s).i, sec = eta(n), key = sec < 14 ? `near${n}` : `to${n}`;
        if (key !== st.said) {
          st.said = key;
          const q = line.stops[n];
          if (sec < 14) game.toast(`${q.name} · выход ${q.side > 0 ? 'справа' : 'слева'}`, q.note ?? '', 6);
          else game.toast(`Следующая: ${q.name}`, `${d.name} · ${mmss(sec)} в пути`, 5);
        }
      } else st.said = `at${me.stop}`;
    }
  }

  /** After the body has moved: through the doorway, from one floor to the other. True while the frame is the car's. */
  function cross() {
    if (g.seated || g.anim) return g.frame === frame;
    const b = g.body;
    if (g.frame === frame) {
      const me = state();
      if (me.stop >= 0 && Math.abs(b.pos[0]) > CAR.out + 0.06) { game.switchFrame(city); st.rides++; }
      return g.frame === frame;
    }
    if (g.frame !== city) return false;
    for (let k = 0; k < d.trains; k++) {
      const q = st.trains[k];
      if (!q || q.stop < 0 || q.doors < 0.5) continue;
      for (let no = 0; no < d.wagons; no++) {
        const p = local(k, no, b.pos);
        if (Math.abs(p[0]) < IN - 0.1 && Math.abs(p[2]) < END && p[1] > -0.5 && p[1] < 1.5) {
          st.train = k; st.no = no;
          setFrame();
          game.switchFrame(frame);
          return true;
        }
      }
    }
    return false;
  }

  /** The visor's line: on the platform how long to wait, in the car nothing (its screens say it). */
  function prompt() {
    if (g.frame !== city || g.seated || g.anim) return null;
    for (const s of A.stops) {
      const x = g.body.pos[0] - s.origin[0], z = g.body.pos[2] - s.origin[2];
      if (Math.abs(x) > 17 || z < 0 || z > 2.6 || Math.abs(g.body.pos[1] - s.origin[1]) > 2) continue;
      const w = line.wait(g.S.t, s.i), to = line.stops[(s.i + 1) % line.stops.length].name;
      return w > 0 ? `${d.name}: ${to} · поезд через ${mmss(Math.ceil(w))}` : `${d.name}: ${to} · входите`;
    }
    return null;
  }
  return {
    st, frame, step, cross, prompt, line, city,
    riding: () => g.frame === frame,
    /** Debug: stand in the train that is at (or comes next to) a stop, `after` seconds from now. */
    board(k = 0, no = 0, p = [0, 0, 0.8]) { st.train = k; st.no = no; st.trains = Array.from({length: d.trains}, (_, i) => line.at(g.S.t, i)); setFrame(); g.frame = frame; g.body.pos = p.slice(); g.body.vel = [0, 0, 0]; },
    nextStop: () => nextOf(), eta,
  };
}
