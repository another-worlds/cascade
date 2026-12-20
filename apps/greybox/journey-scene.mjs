// The way from the settlement to the capital, for the manager bench (Misha's slice, a proposal). One world,
// no jump (WORLD-2, WORLD-4):
// - a tram really runs the 10 km from the settlement down the avenue to the transfer hub at the near edge of
//   the city on the horizon (a city of its own that looks like the capital; it is not Alex's city);
// - from the hub a ship flies the 400 km to the capital: it lifts, speeds up to 25 km/s (the `V_SHIP` of
//   «Первый день»), slows down again over the near edge of the capital, runs the last 18 km over the megacity
//   and goes in through the field of the spaceport onto the apron of Hangar Т-3;
// - the capital is Alex's megacity of «Первый день», copied whole and bound to its source: `capital-gen.mjs`
//   takes every box, sign, wall and name from the scene of `day1.html` at build time, and this file only
//   stands the copy in the world by its own coordinates (`S.toCap`). Nothing of the city is typed here
//   (Misha by voice, 16.12.2026: a full copy, bound; the ship lands at the spaceport of «Первый день»);
// - on the apron a terminal opens the page «Первый день» at the same place. This is a seam of the bench,
//   marked as such, not a design of the game.
//
// You ride inside: a car carries the body (`cars`), you walk in it and look out while it moves. A car does
// not turn, so the body's frame stays the world's.
//
// Greybox simplifications, marked: the tram and the ship wait where you left them and carry only you; the
// copy is still (the air traffic is not copied; lifts, trains and doors stand where the page left them) and
// the body walks only on the apron; the bench's ground lies at the zero level of the capital (in «Первый
// день» the city has no bottom); the trip runs in bench seconds.
import { V_SHIP, line, along, topSpeed } from './flight-path.mjs';

export function buildJourney({THREE, scene, solids, floors, blockers, S, panel, text, INK, camera, ui, capital}) {
  const {V3, unit, OUT, IN, NIGHT, glass, ob, deco, wall, many, sign, rnd} = S.kit;
  const pick = [];
  const info = (m, t) => { m.userData = {kind: 'info', text: t}; pick.push(m); return m; };
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  // ---------- a car: a box that carries the body ----------
  // Local frame: the origin on the ground under the middle of the car. `solids` are the car's own walls in
  // that frame (the body inside meets only them); `world` mirrors them for a body outside.
  function car(name, hx, hz, floor, top) {
    const g = new THREE.Group(); scene.add(g);
    const c = {name, g, pos: g.position, floor, solids: [], world: [], run: null, v: 0, at: '',
      inside: (x, y, z) => x > -hx && x < hx && z > -hz && z < hz && y > floor - 0.25 && y < floor + 2.4,
      fl: {x1: 0, x2: 0, z1: 0, z2: 0, h: () => c.pos.y + floor}};
    floors.push(c.fl);
    c.part = (x1, y1, z1, x2, y2, z2, mat, solid = false) => {
      const m = new THREE.Mesh(unit, mat); m.scale.set(x2 - x1, y2 - y1, z2 - z1); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); g.add(m);
      if (solid) c.wall(x1, y1, z1, x2, y2, z2);
      blockers.push(m);
      return m;
    };
    c.wall = (x1, y1, z1, x2, y2, z2) => { const s = {x1, x2, y1, y2, z1, z2}, w = {x1: 0, x2: 0, y1: -9, y2: -9, z1: 0, z2: 0}; c.solids.push(s); c.world.push(w); solids.push(w); return s; };
    c.sync = () => {
      const p = c.pos;
      c.solids.forEach((s, i) => Object.assign(c.world[i], {x1: s.x1 + p.x, x2: s.x2 + p.x, y1: s.y1 + p.y, y2: s.y2 + p.y, z1: s.z1 + p.z, z2: s.z2 + p.z}));
      Object.assign(c.fl, {x1: p.x - hx, x2: p.x + hx, z1: p.z - hz, z2: p.z + hz});
    };
    // a shell: low walls, glass over them, a roof; `door` is [side x, z1, z2], `sill` the height of the low walls
    c.shell = (wallMat, [dx, dz1, dz2], sill = 0.9) => {
      const lo = floor + sill;
      c.part(-hx, floor - 0.25, -hz, hx, floor, hz, IN.steel);
      c.part(-hx, top, -hz, hx, top + 0.2, hz, wallMat);
      const sides = [[-hx, -hz, -hx + 0.15, hz], [hx - 0.15, -hz, hx, hz], [-hx, -hz, hx, -hz + 0.15], [-hx, hz - 0.15, hx, hz]];
      for (const [x1, z1, x2, z2] of sides) {
        const isDoorSide = (dx < 0 ? x1 === -hx && x2 < 0 : x2 === hx && x1 > 0) && z2 - z1 > 1;
        for (const [a, b] of isDoorSide ? [[z1, dz1], [dz2, z2]] : [[z1, z2]]) {
          c.part(x1, floor, a, x2, lo, b, wallMat);
          const gl = c.part(x1 + 0.05, lo, a, x2 - 0.05, top, b, glass); blockers.pop(); gl.raycast = () => {};
          c.wall(x1, floor, a, x2, top, b);
        }
      }
      for (const x of [-hx, hx - 0.15]) for (const z of [-hz, hz - 0.15]) c.part(x, lo, z, x + 0.15, top, z + 0.15, wallMat);
      const x1 = dx < 0 ? -hx : hx - 0.15;
      c.door = c.wall(x1, floor, dz1, x1 + 0.15, top, dz2);
      c.doorMesh = c.part(x1 + 0.03, floor, dz1, x1 + 0.12, top - 0.3, dz2, IN.accent);
      c.part(x1, top - 0.3, dz1, x1 + 0.15, top, dz2, wallMat);
      c.shut = on => { c.door.y1 = on ? floor : -9; c.door.y2 = on ? top : -9; c.doorMesh.visible = on; };
      c.shut(false);
    };
    // a stripe round the outside of the shell, broken at the door
    c.stripe = (y1, y2, mat, [dx, dz1, dz2]) => {
      for (const side of [-1, 1]) for (const [a, b] of side === Math.sign(dx) ? [[-hz, dz1], [dz2, hz]] : [[-hz, hz]]) c.part(side < 0 ? -hx - 0.03 : hx, y1, a, side < 0 ? -hx : hx + 0.03, y2, b, mat);
      for (const z of [-hz - 0.03, hz]) c.part(-hx - 0.03, y1, z, hx + 0.03, y2, z + 0.03, mat);
    };
    // the panel of the car on a low console at its front end, leaning back, so it does not stand in the window
    c.console = (w, h, z) => {
      const p = panel(THREE, w, h, 300, {depthTest: true, order: 3});
      p.mesh.position.set(0, floor + 0.95, z); p.mesh.rotation.order = 'YXZ'; p.mesh.rotation.set(-0.6, Math.PI, 0); g.add(p.mesh);
      p.mesh.userData = {kind: 'jpanel', car: name}; pick.push(p.mesh);
      const back = new THREE.Mesh(unit, IN.steel); back.scale.set(w + 0.06, h + 0.06, 0.04); back.position.set(0, 0, -0.03); p.mesh.add(back);
      const post = new THREE.Mesh(unit, IN.steel); post.scale.set(0.12, 0.8, 0.12); post.position.set(0, floor + 0.4, z + 0.2); g.add(post);
      c.wall(-w / 2 - 0.05, floor, z - 0.25, w / 2 + 0.05, floor + 1.3, z + 0.4);
      return p;
    };
    return c;
  }

  // ---------- the tram to the city ----------
  const TX = S.TRAM.x, STOP = {town: 226, city: 10560};
  const tram = car('tram', 1.4, 9, 0.3, 2.7);
  tram.shell(OUT.tram, [1, -1, 1], 0.8);
  tram.stripe(0.85, 1.05, OUT.accent, [1, -1, 1]);
  for (const z of [-9.06, 9]) tram.part(-1, 0.5, z, 1, 0.8, z + 0.06, NIGHT.lamp);
  for (const [z1, z2] of [[-8, -1.6], [1.6, 8]]) tram.part(-1.25, 0.3, z1, -0.85, 0.75, z2, IN.steel, true);
  tram.panel = tram.console(1.7, 0.62, 8.35);
  tram.pos.set(TX, 0, STOP.town); tram.at = 'town';
  // rails and the two stops
  many([[TX - 0.78, -0.02, 200, TX - 0.68, 0.0, STOP.city + 12], [TX + 0.68, -0.02, 200, TX + 0.78, 0.0, STOP.city + 12]], OUT.steel);
  for (const z of [STOP.town, STOP.city]) {
    deco(TX + 1.6, -0.02, z - 12, TX + 3.6, -0.004, z + 12, OUT.fence);
    for (const dz of [-12, 12]) deco(TX + 3.5, 0, z + dz - 0.1, TX + 3.7, 3, z + dz + 0.1, OUT.steel);
  }
  sign('ТРАМВАЙ В ГОРОД · 10 КМ · ПЕРЕСАДКА НА КОРАБЛЬ В СТОЛИЦУ', 9, 0.8, TX + 3.72, 3.3, STOP.town - 7, 'e', INK.attention);

  // ---------- the transfer hub at the near edge of the city ----------
  const HUB = {x1: -14, x2: 62, z1: 10520, z2: 10600, pad: {x: 30, z: STOP.city}};
  {
    deco(HUB.x1, -0.03, HUB.z1, HUB.x2, -0.006, HUB.z2 + 40, OUT.plaza);
    for (const [x, z] of [[-9.6, STOP.city - 13], [-2.6, STOP.city - 13], [-9.6, STOP.city + 13], [-2.6, STOP.city + 13]]) ob(x - 0.15, 0, z - 0.15, x + 0.15, 4.4, z + 0.15, OUT.steel);
    deco(-10, 4.4, STOP.city - 13.5, -2.2, 4.6, STOP.city + 13.5, OUT.steel);
    ob(TX - 1.2, 0, STOP.city + 12.2, TX + 1.2, 1.2, STOP.city + 12.8, OUT.accent);
    const p = HUB.pad, mark = [], w = 0.3;
    mark.push([p.x - 15, 0, p.z - 15, p.x + 15, 0.012, p.z - 15 + w], [p.x - 15, 0, p.z + 15 - w, p.x + 15, 0.012, p.z + 15], [p.x - 15, 0, p.z - 15, p.x - 15 + w, 0.012, p.z + 15], [p.x + 15 - w, 0, p.z - 15, p.x + 15, 0.012, p.z + 15]);
    many(mark, S.kit.line);
    // the hall of the hub closes the square to the south; the city behind it is not built on the bench
    info(ob(HUB.x1, 0, HUB.z2, HUB.x2, 26, HUB.z2 + 40, OUT.wallDark), 'Зал пересадочного узла · это город у поселения, не столица: похож на неё, но свой; дальше он на стенде не построен, только силуэт');
    sign('ПЕРЕСАДОЧНЫЙ УЗЕЛ · ГОРОД — СТОЛИЦА', 44, 4, 24, 20, HUB.z2 - 0.1, 'n');
    sign('КОРАБЛЬ В СТОЛИЦУ · 400 КМ', 12, 1, p.x, 5.2, HUB.z2 - 0.12, 'n', INK.attention);
    sign('ТРАМВАЙ В ПОСЕЛЕНИЕ · 10 КМ', 9, 0.8, TX + 3.72, 3.3, STOP.city - 7, 'e', INK.dim);
    for (const x of [HUB.x1 - 0.4, HUB.x2]) ob(x, 0, HUB.z1, x + 0.4, 1.1, HUB.z2, OUT.fence);
    for (let x = -2; x < HUB.x2; x += 6) ob(x, 0, HUB.z1 - 0.4, x + 4, 1.1, HUB.z1, OUT.block);
    wall(HUB.x1, 0, HUB.z1 - 0.2, HUB.x2, 400, HUB.z1); wall(HUB.x1 - 0.2, 1.1, HUB.z1, HUB.x1, 400, HUB.z2); wall(HUB.x2, 1.1, HUB.z1, HUB.x2 + 0.2, 400, HUB.z2);
    floors.push({x1: HUB.x1, x2: HUB.x2, z1: HUB.z1, z2: HUB.z2, h: () => 0});
  }

  // ---------- the capital: the megacity of «Первый день», copied whole ----------
  // `capital` is what `capital-gen.mjs` took from the scene of `day1.html` at build time. `capG` holds the
  // frame of «Первый день»: a point (x, y, z) of that page is a local point of this group, so the copy stands
  // here by the page's own numbers and follows the page by itself.
  const CAP = S.CAP;
  const capG = new THREE.Group(); capG.position.set(CAP.x, CAP.y, CAP.z); capG.rotation.y = Math.PI; scene.add(capG);
  const SHIP_HX = 3.5;   // half the width of the ship that has to stand on the apron
  let term = null;
  function copyCapital(c) {
    const bin = atob(c.data), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const f = new Float32Array(bytes.buffer);
    const g = new THREE.Group(); capG.add(g);
    const kinds = {MeshBasicMaterial: THREE.MeshBasicMaterial, MeshLambertMaterial: THREE.MeshLambertMaterial, MeshStandardMaterial: THREE.MeshStandardMaterial};
    const mats = c.mats.map(({type, painted, ...o}) => new kinds[type](o));
    const shapes = c.geos.map(q => q.shape === 'box' ? unit : q.shape === 'plane' ? new THREE.PlaneGeometry(1, 1) : q.shape === 'sphere' ? new THREE.SphereGeometry(1, 20, 14)
      : q.shape === 'column' ? new THREE.CylinderGeometry(1, 1, 1, q.sides) : q.shape === 'cone' ? new THREE.CylinderGeometry(q.top, q.bottom, q.height, q.sides)
      : q.shape === 'capsule' ? new THREE.CapsuleGeometry(q.radius, q.height, 4, 8) : new THREE.TorusGeometry(q.radius, q.tube, 10, 96, q.arc));
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const boxes = [];                      // the upright boxes of the city, for the check of the ship's way
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const r of c.groups) {
      const im = new THREE.InstancedMesh(shapes[r.geo], mats[r.mat], r.n);
      const solid = r.kind === 'ps' && c.geos[r.geo].shape === 'box' && !c.mats[r.mat].transparent;
      for (let i = 0; i < r.n; i++) {
        if (r.kind === 'ps') {
          const k = r.at + i * 6;
          m4.makeScale(f[k + 3], f[k + 4], f[k + 5]).setPosition(f[k], f[k + 1], f[k + 2]);
          if (solid) boxes.push(k);
          if (r.n > 1000) { x0 = Math.min(x0, f[k]); x1 = Math.max(x1, f[k]); z0 = Math.min(z0, f[k + 2]); z1 = Math.max(z1, f[k + 2]); }
        } else m4.fromArray(f, r.at + i * 16);
        im.setMatrixAt(i, m4);
        if (r.color !== undefined) im.setColorAt(i, col.setRGB(f[r.color + i * 3], f[r.color + i * 3 + 1], f[r.color + i * 3 + 2]));
      }
      im.computeBoundingSphere(); im.raycast = () => {};
      g.add(im);
    }
    // the signs of the page: the same words at the same places, always facing the eyes
    for (const l of c.labels) {
      const w = l.h * (0.42 * l.s.length + 0.3);
      const p = panel(THREE, w, l.h, 84);
      p.paint((q, W, H) => text(q, l.s, W / 2, H * 0.74, 62, l.color, {align: 'center', weight: 600}));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: p.tex, transparent: true}));
      sp.scale.set(w, l.h, 1); sp.position.set(l.at[0], l.at[1], l.at[2]); sp.raycast = () => {}; g.add(sp);
    }
    const centre = S.toCap((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const out = {g, f, boxes, drawn: c.counts.drawn, signs: c.labels.length, sha: c.sha, source: c.source, hall: !!c.hall, fog: c.fog ? c.fog.density : null,
      centre, R: Math.hypot(x1 - x0, z1 - z0) / 2, port: null, apron: null, skipped: c.skipped};
    // The place the ship lands at is found by the name Alex gave it: the apron of Hangar Т-3, «отсюда корабли
    // уходят в город». The ship stands by its west wall, clear of the gate of the hall.
    const ap = c.things.find(t => t.name === 'Перрон Ангара Т-3');
    if (!ap) return out;
    const [ax0, , az0, ax1, ay, az1] = ap.box;
    const px = ax0 + 2 + SHIP_HX, pz = (az0 + az1) / 2;
    out.port = S.toCap(px, ay, pz);
    out.apron = {x1: CAP.x - ax1, x2: CAP.x - ax0, z1: CAP.z - az1, z2: CAP.z - az0, y: CAP.y + ay, name: ap.name, code: ap.code};
    // the body on the apron: the floors and the walls the page has there (a box of the page turns half a circle
    // with the frame, so its corners swap), and a fence where the copy has no wall of its own
    const by = b => b[3] > ax0 - 6 && b[0] < ax1 + 6 && b[5] > az0 - 6 && b[2] < az1 + 6 && b[4] > ay - 1 && b[1] < ay + 22;
    for (const b of c.colliders) if (by(b)) {
      const lo = S.toCap(b[3], b[1], b[5]), hi = S.toCap(b[0], b[4], b[2]);
      if (b[4] <= ay + 0.35) floors.push({x1: lo.x, x2: hi.x, z1: lo.z, z2: hi.z, h: () => hi.y});
      else wall(lo.x, lo.y, lo.z, hi.x, hi.y, hi.z);
    }
    const A0 = out.apron, top = A0.y + 22;
    wall(A0.x1 - 0.3, A0.y, A0.z1 - 0.3, A0.x2 + 0.3, top, A0.z1); wall(A0.x1 - 0.3, A0.y, A0.z2, A0.x2 + 0.3, top, A0.z2 + 0.3);
    wall(A0.x1 - 0.3, A0.y, A0.z1, A0.x1, top, A0.z2); wall(A0.x2, A0.y, A0.z1, A0.x2 + 0.3, top, A0.z2);
    // the names Alex gave the things round the apron: the eyes read them here as on his page
    const hidden = new THREE.MeshBasicMaterial({visible: false});
    for (const t of c.things) if (by(t.box)) {
      const b = t.box, m = new THREE.Mesh(unit, hidden);
      m.scale.set(Math.max(0.02, b[3] - b[0]), Math.max(0.02, b[4] - b[1]), Math.max(0.02, b[5] - b[2])); m.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
      g.add(m); info(m, `${t.name}${t.code ? ' · ' + t.code : ''} · «Первый день»`);
    }
    // the terminal of the bench on the apron, by the field with the city behind it: the seam to the page where
    // this place is alive
    term = panel(THREE, 1.5, 0.9, 260, {depthTest: true, order: 3});
    const tp = S.toCap(px + 6.5, ay + 1.5, az1 - 2.5);
    term.mesh.position.copy(tp); scene.add(term.mesh);
    term.mesh.userData = {kind: 'portscreen'}; pick.push(term.mesh);
    ob(tp.x - 0.07, A0.y, tp.z - 0.16, tp.x + 0.07, A0.y + 1.9, tp.z - 0.04, IN.steel);
    ob(tp.x - 0.78, A0.y + 1.02, tp.z - 0.04, tp.x + 0.78, A0.y + 1.98, tp.z - 0.01, IN.steel, {solid: false});
    out.term = tp;
    capG.updateMatrixWorld(true);
    return out;
  }
  const cap = capital ? copyCapital(capital) : null;
  const PORT = cap ? cap.port : null;
  const FOG0 = scene.fog ? scene.fog.density : 0;
  // the ground goes with the eyes: one sheet, in steps of 4 km
  const far = new THREE.Mesh(new THREE.PlaneGeometry(64000, 64000, 16, 16), OUT.ground);
  far.geometry.rotateX(-Math.PI / 2); far.frustumCulled = false; far.position.y = -0.8; scene.add(far);

  // ---------- the ship between the hub and the capital ----------
  const ship = car('ship', 3.5, 8, 0.4, 3.0);
  ship.shell(IN.hull, [-1, -1, 1], 0.45);
  ship.stripe(1.0, 1.25, IN.accent, [-1, -1, 1]);
  for (const [x, z] of [[-2.6, -6], [2.6, -6], [-2.6, 6], [2.6, 6]]) ship.part(x - 0.3, 0, z - 0.3, x + 0.3, 0.15, z + 0.3, IN.steel);
  ship.jets = [-5, 0, 5].map(z => ship.part(-2, 0.02, z - 1.2, 2, 0.14, z + 1.2, new THREE.MeshBasicMaterial({color: 0x9fe8ff, fog: false})));
  for (const [z1, z2] of [[-7, -1.8], [1.8, 7]]) ship.part(2.7, 0.4, z1, 3.2, 0.85, z2, IN.steel, true);
  ship.panel = ship.console(2.4, 0.83, 7.3);
  ship.g.add(sign('ЧЕЛНОК · ГОРОД — СТОЛИЦА', 6, 0.5, 0, 0.9, -8.04, 'n', INK.dim).mesh);
  ship.pos.set(HUB.pad.x, 0, HUB.pad.z); ship.at = 'city';
  // the flight: up, the dash, down. Each leg starts and ends at rest (`flight-path.mjs`), so the ship speeds
  // up over the first half of the dash and slows down over the second.
  // The dash ends over the near edge of the capital; then a slower run over the megacity down to the face of
  // the spaceport, in through its field (ships pass it, people do not) and down onto the apron.
  // Without the copy of the capital there is nowhere to fly: the ship stays at the hub and says why.
  const A = new V3(HUB.pad.x, 0, HUB.pad.z), UP = new V3(A.x, 3200, A.z);
  let LEGS = null, FLIGHT = null;
  if (PORT) {
    const OVER = new V3(PORT.x, 4300, PORT.z - 18000), GATE = new V3(PORT.x, PORT.y + 3, PORT.z - 420), IN_ = new V3(PORT.x, PORT.y + 3, PORT.z);
    const dashT = 1.875 * UP.distanceTo(OVER) / V_SHIP;
    LEGS = [['взлёт', line(A, UP, 8), 'посадка в узле'], ['', line(UP, OVER, dashT), ''], ['заход на космопорт', line(OVER, GATE, 22), 'набор высоты'],
      ['вход на перрон', line(GATE, IN_, 11), 'выход из космопорта'], ['посадка', line(IN_, PORT, 4), 'взлёт с перрона']];
    FLIGHT = {legs: LEGS, dist: UP.distanceTo(OVER), top: topSpeed(LEGS[1][1]), total: LEGS.reduce((a, l) => a + l[1].T, 0), mid: 8 + dashT / 2, over: OVER, gate: GATE};
  }
  const NO_CAP = 'Корабль не летит: копии столицы в этой сборке нет (её снимает build.sh со страницы «Первый день»).';

  // ---------- going ----------
  const tramLeg = line(new V3(TX, 0, STOP.town), new V3(TX, 0, STOP.city), 90);
  const state = {tramTrips: 0, flights: 0, phase: '', seam: 0};
  // The story of the bench (`story.mjs`) closes the settlement: `gate(car)` says why a car may not go, or nothing.
  let gate = () => '';
  const shut = c => !c.run && gate(c) || '';
  function go(c, P) {
    if (c.run) return 'Уже в пути.';
    if (P.car !== c) return c === tram ? 'Войдите в вагон.' : 'Войдите в корабль.';
    if (c === ship && !FLIGHT) return NO_CAP;
    if (shut(c)) return shut(c);
    const back = c.at === (c === tram ? 'city' : 'capital');
    c.run = {t: 0, back, i: 0}; c.shut(true); c.at = '';
    return c === tram ? (back ? 'Трамвай идёт в поселение.' : 'Трамвай идёт в город: 10 км.') : (back ? 'Корабль идёт в город.' : 'Корабль идёт в столицу: 400 км.');
  }
  const tmp = new V3();
  function moveTram(step) {
    const r = tram.run; if (!r) { tram.v = 0; return; }
    r.t += step;
    const z0 = tram.pos.z;
    along(tramLeg, r.back ? tramLeg.T - r.t : r.t, tram.pos);
    tram.v = step > 0 ? Math.abs(tram.pos.z - z0) / step : tram.v;
    if (r.t >= tramLeg.T) { tram.run = null; tram.v = 0; tram.at = r.back ? 'town' : 'city'; tram.shut(false); state.tramTrips++; }
  }
  function moveShip(step) {
    const r = ship.run; if (!r) { ship.v = 0; state.phase = ''; return; }
    r.t += step;
    const n = LEGS.length;
    let t = r.t, i = 0;
    const at = j => r.back ? n - 1 - j : j;
    while (i < n - 1 && t >= LEGS[at(i)][1].T) { t -= LEGS[at(i)][1].T; i++; }
    const k = at(i), [name, leg, backName] = LEGS[k];
    tmp.copy(ship.pos);
    along(leg, r.back ? leg.T - t : t, ship.pos);
    ship.v = step > 0 ? tmp.distanceTo(ship.pos) / step : ship.v;
    const u = Math.min(1, t / leg.T);
    state.phase = k === 1 ? (u < 0.5 ? 'разгон' : 'торможение') : r.back ? backName : name;
    r.left = ship.pos.distanceTo(r.back ? A : PORT);
    if (r.t >= FLIGHT.total) { ship.run = null; ship.v = 0; ship.at = r.back ? 'city' : 'capital'; ship.pos.copy(r.back ? A : PORT); ship.shut(false); state.flights++; state.phase = ''; }
  }
  const km = m => m >= 10000 ? Math.round(m / 1000) + ' км' : (m / 1000).toFixed(1).replace('.', ',') + ' км';
  function paint() {
    tram.panel.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      text(g, 'ТРАМВАЙ · ПОСЕЛЕНИЕ — ГОРОД', 24, 44, 30, INK.calm, {weight: 600});
      if (tram.run) {
        const left = Math.abs((tram.run.back ? STOP.town : STOP.city) - tram.pos.z);
        text(g, `${Math.round(tram.v * 3.6)} км/ч`, 24, 118, 64, INK.text, {weight: 600});
        text(g, `до ${tram.run.back ? 'поселения' : 'пересадочного узла'} ${km(left)}`, 24, 164, 28, INK.dim);
      } else {
        if (shut(tram)) { text(g, 'ВЫЕЗД ПО ПРОПУСКУ', 24, 112, 46, INK.danger || INK.attention, {weight: 600}); const why = shut(tram); text(g, why, 24, 158, Math.min(22, (W - 48) / (why.length * 0.5)), INK.dim); }
        else text(g, tram.at === 'town' ? 'E — ехать в город' : 'E — ехать в поселение', 24, 112, 46, INK.attention, {weight: 600});
        if (!shut(tram)) text(g, tram.at === 'town' ? '10 км · у края города пересадка на корабль в столицу' : '10 км · завод, док, мэрия', 24, 158, 24, INK.dim);
      }
    });
    ship.panel.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      text(g, 'ЧЕЛНОК · ГОРОД — СТОЛИЦА', 24, 46, 30, INK.calm, {weight: 600});
      if (ship.run) {
        const v = ship.v;
        text(g, state.phase.toUpperCase(), 24, 112, 46, state.phase === 'торможение' ? INK.attention : INK.ok, {weight: 600});
        text(g, v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} км/с` : `${Math.round(v)} м/с`, 24, 190, 72, INK.text, {weight: 600});
        text(g, `высота ${km(ship.pos.y)} · до ${ship.run.back ? 'узла у города' : 'космопорта столицы'} ${km(ship.run.left ?? 0)}`, 24, 238, 26, INK.dim);
        const k = Math.min(1, ship.v / V_SHIP);
        g.fillStyle = 'rgba(143,211,224,0.14)'; g.fillRect(440, 150, 310, 22); g.fillStyle = INK.calm; g.fillRect(440, 150, 310 * k, 22);
        text(g, 'до 25 км/с', 440, 198, 20, INK.dim);
      } else {
        text(g, !FLIGHT ? 'СТОЛИЦЫ В ЭТОЙ СБОРКЕ НЕТ' : ship.at === 'city' ? 'E — лететь в столицу' : 'E — лететь в город', 24, 120, FLIGHT ? 50 : 40, INK.attention, {weight: 600});
        text(g, FLIGHT ? '400 км · взлёт, разгон до 25 км/с, торможение, посадка' : 'её копию снимает build.sh со страницы «Первый день»', 24, 170, 24, INK.dim);
        if (FLIGHT) text(g, ship.at === 'city' ? 'посадка: космопорт столицы, перрон Ангара Т-3' : 'посадка: пересадочный узел у края города', 24, 206, 24, INK.dim);
      }
    });
    if (term) term.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      text(g, 'КОСМОПОРТ · ПЕРРОН АНГАРА Т-3', 20, 40, 22, INK.calm, {weight: 600});
      text(g, 'Столица: мегагород «Первого дня».', 20, 82, 22, INK.text);
      text(g, `Копия снята со страницы · ${cap.drawn} тел · ${cap.sha.slice(0, 8)}`, 20, 112, 17, INK.dim);
      if (!cap.hall) text(g, 'Зала Ангара Т-3 в этой копии нет: сборка без ядра мира', 20, 136, 15, INK.attention);
      text(g, ui.day1 ? 'E — открыть «Первый день» здесь' : 'Живое место — на странице «Первый день»', 20, 174, ui.day1 ? 22 : 19, INK.attention, {weight: 600});
      text(g, 'шов стенда, не решение игры', 20, 204, 18, INK.dim);
    });
  }
  let tPaint = -1e9;
  function tick({dt, pace, now}) {
    const step = dt * pace;
    moveTram(step); moveShip(step);
    tram.sync(); ship.sync();
    for (const m of ship.jets) m.visible = !!ship.run;
    if (cap) {
      const d = Math.hypot(camera.position.x - cap.centre.x, camera.position.z - cap.centre.z) - cap.R;
      cap.g.visible = d < 70000;
      if (scene.fog && cap.fog) scene.fog.density = FOG0 + (cap.fog - FOG0) * smooth(1 - d / 30000);
    }
    far.position.x = Math.round(camera.position.x / 4000) * 4000; far.position.z = Math.round(camera.position.z / 4000) * 4000;
    if (now - tPaint > (tram.run || ship.run ? 120 : 900)) { paint(); tPaint = now; }
  }
  function label(u, near, P) {
    if (u.kind === 'info') return u.text;
    if (u.kind === 'portscreen') return near ? (ui.day1 ? 'Терминал перрона: E — открыть «Первый день» здесь (шов стенда)' : 'Терминал перрона · живое место — на странице «Первый день»') : 'Терминал перрона';
    const c = u.car === 'tram' ? tram : ship;
    if (c.run) return c === tram ? `В пути: ${Math.round(tram.v * 3.6)} км/ч` : `В полёте: ${state.phase}`;
    if (P.car !== c) return c === tram ? 'Трамвай в город — войдите в вагон' : 'Челнок в столицу — войдите';
    if (!near) return 'Пульт — подойдите ближе';
    if (shut(c)) return shut(c);
    return c === tram ? (c.at === 'town' ? 'E — ехать в город' : 'E — ехать в поселение') : !FLIGHT ? NO_CAP : (c.at === 'city' ? 'E — лететь в столицу' : 'E — лететь в город');
  }
  function use(u, P) {
    if (u.kind === 'portscreen') { state.seam++; return ui.day1 ? (ui.open('day1.html?step=hangar-t3'), 'Открываю «Первый день».') : 'Живое место — на странице «Первый день»; в этой сборке её нет.'; }
    if (u.kind === 'jpanel') return go(u.car === 'tram' ? tram : ship, P);
    return '';
  }
  // Bench only (?place=): where the body starts, with the tram and the ship moved to match
  function place(name) {
    if (name === 'stop') return {x: TX + 2.6, y: 0, z: STOP.town, yaw: Math.PI / 2};
    if (name === 'tram') return {x: TX, y: 0.3, z: STOP.town + 6, yaw: Math.PI};
    if (!['city', 'ship', 'capital', 'port'].includes(name)) return null;
    tram.pos.set(TX, 0, STOP.city); tram.at = 'city';
    if (name === 'city') return {x: TX + 2.6, y: 0, z: STOP.city, yaw: -Math.PI / 2};
    if (name === 'ship') return {x: HUB.pad.x, y: 0.4, z: HUB.pad.z + 4, yaw: Math.PI};
    if (!PORT) return null;
    ship.pos.copy(PORT); ship.at = 'capital';
    if (name === 'capital') return {x: PORT.x - 7, y: PORT.y, z: PORT.z - 4, yaw: -Math.PI * 0.6};
    return {x: cap.term.x, y: PORT.y, z: cap.term.z + 1.6, yaw: 0};
  }
  tram.sync(); ship.sync(); paint();
  return {cars: [tram, ship], tram, ship, tick, pick, label, use, go, place, state, setGate(f) { gate = f || (() => ''); tPaint = -1e9; }, STOP, HUB, PORT, FLIGHT, cap, capG, tramLeg};
}
