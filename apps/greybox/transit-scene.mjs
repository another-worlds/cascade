// Getting about the settlement, for the manager bench (Misha's slice, a proposal). Two things, both standing
// on the avenue that `settlement-scene.mjs` builds, both carrying the body without a jump (WORLD-2, WORLD-4):
//
// 1. Public transport: the tram of the settlement, line 1. It runs by itself all day and does not wait for a
//    button. The route is a loop along the avenue, in the MIDDLE of the road: down on the west track (x 0),
//    back up on the east track (x 4.4), two cars half a loop apart. At each end the car slides sideways to the
//    other track on a transfer table (a car does not turn, so the body's frame stays the world's). It stops at
//    the points of interest (`STOPS`), stands for a fixed time with its doors open, a board at every stop says
//    when the next car comes (read from the cars' real places), a board in the car says where it goes next.
//    The body steps in at any stop, rides standing or walking, and steps out at any stop: the same `P.car`
//    mechanics as the tram to the city (`journey-scene.mjs`). A body or a cart on the track is not run through:
//    the car brakes and waits. The shift keeps its meaning: the people who come off shift walk out of the gate
//    to the platform and board the next car (`board`); their count shows as figures in the car and on its
//    board, and they get off at the housing blocks.
//
// 2. The cart («тачка»): a small open electric cart for two, a vehicle the player drives. The body sits in the
//    seat (the camera in its eyes at seat height, the mouse turns the head), W and S are the throttle and the
//    brake (reverse when stopped), A and D steer a front axle with a real turning radius, Space is the
//    handbrake, E gets out, only when it almost stands. It stops against walls, cars and people and stays
//    where it was left. The road to the city is not built for it, as for the body on foot.
//
// Greybox simplifications, marked: the cars carry only the body and the shift workers; a seated body does not
// stop for a person (the cart does); the transfer table slides a car across the road in 2.6 s; the cart's
// collision is three circles and its solids for the body on foot are three small boxes.
export function buildTransit({THREE, scene, solids, floors, blockers, S, panel, text, INK}) {
  const {unit, OUT, IN, NIGHT, glass, ob, deco, many, sign, plate, line} = S.kit;
  const V3 = THREE.Vector3;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const fit = (t, W, max) => Math.min(max, (W - 40) / (t.length * 0.56));
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- the line ----------
  const XS = 0, XN = 4.4;                       // the axes of the southbound and the northbound track
  const HX = 1.4, HZ = 10, FL = 0.3, TOP = 2.7; // a car: 2.8 × 20 m, floor 0.3 m over the rail
  const DWELL = 6, SLIDE = 2.6;                 // seconds at a stop (doors open about 5), on the transfer table
  const AM = 4.0, VM = 12, B_E = 5;             // peak acceleration, top speed, braking for an obstacle
  const STOPS = [
    {name: 'Проходная', short: 'Проходная', z: 26, end: 'north', note: 'ворота сборочного завода · смены'},
    {name: 'Биржа труда · Медпункт', short: 'Биржа·Мед.', z: 58, note: 'биржа труда на западе, медпункт на востоке'},
    {name: 'Мэрия', short: 'Мэрия', z: 100, note: 'лифт на 14 м, кабинет мэра на крыше'},
    {name: 'Док', short: 'Док', z: 142, note: 'погрузка флоту, грузовой корабль'},
    {name: 'Жилые блоки', short: 'Жилые', z: 186, note: 'жилые блоки 1, 2 и 3 · вахтовики выходят здесь'},
    {name: 'В город', short: 'В город', z: 226, end: 'south', note: 'пересадка на трамвай в город, 10 км'},
  ];
  const Z = STOPS.map(s => s.z);
  const SEQ = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];   // the stops of one loop, in order; 0 and 5 are the ends
  const term = k => k === 0 || k === 5;
  const laneAt = k => k >= 1 && k <= 5 ? XS : XN;      // the track a car arrives on
  const laneOut = k => k === 0 ? XS : k === 5 ? XN : laneAt(k);   // and leaves on, after the table
  const pointsOf = (stop, dir) => stop === 0 ? [0] : stop === 5 ? [5] : dir === 'N' ? [10 - stop] : [stop];
  const hopD = (a, b) => Math.abs(Z[SEQ[b]] - Z[SEQ[a]]);

  // the way from rest to rest over D metres: a raised cosine up to the peak speed, a cruise if D is long, the same down
  function plan(D) {
    const Tmax = VM * Math.PI / (2 * AM);
    let vp, Ta, Tc;
    if (D >= VM * Tmax) { vp = VM; Ta = Tmax; Tc = D / VM - Ta; } else { vp = Math.sqrt(2 * AM * D / Math.PI); Ta = vp * Math.PI / (2 * AM); Tc = 0; }
    const ramp = u => vp * 0.5 * (u - Ta / Math.PI * Math.sin(Math.PI * u / Ta));
    const T = 2 * Ta + Tc;
    return {D, T, vp,
      s: t => t <= 0 ? 0 : t >= T ? D : t < Ta ? ramp(t) : t <= Ta + Tc ? vp * Ta / 2 + vp * (t - Ta) : D - ramp(T - t),
      v: t => t <= 0 || t >= T ? 0 : t < Ta ? vp * 0.5 * (1 - Math.cos(Math.PI * t / Ta)) : t <= Ta + Tc ? vp : vp * 0.5 * (1 - Math.cos(Math.PI * (T - t) / Ta))};
  }
  const hopT = D => D < 0.02 ? 0 : plan(D).T;

  // ---------- the track, the platforms, the boards at the stops ----------
  const ctx = {circles: [], obst: [], P: null};
  const boards = [];
  {
    const rails = [];
    for (const x of [XS, XN]) for (const dx of [-0.72, 0.72]) rails.push([x + dx - 0.05, -0.02, 14, x + dx + 0.05, 0.0, 238]);
    for (const z of [Z[0], Z[5]]) for (const dz of [-3.5, 3.5]) rails.push([XS - 0.8, -0.02, z + dz - 0.05, XN + 0.8, -0.005, z + dz + 0.05]);   // the transfer tables
    many(rails, OUT.steel);
    const yel = [];
    const deck = (x1, z1, x2, z2, edge) => {
      deco(x1, -0.02, z1, x2, -0.004, z2, OUT.fence);
      yel.push([edge < 0 ? x1 : x2 - 0.12, -0.004, z1, edge < 0 ? x1 + 0.12 : x2, 0.0, z2]);
    };
    for (const k of [1, 2, 3, 4]) {
      const z = Z[k]; deck(1.5, z - 11.5, 2.9, z + 11.5, -1);
      yel.push([2.78, -0.004, z - 11.5, 2.9, 0.0, z + 11.5]);
    }
    deck(5.9, Z[0] - 11.5, 7.7, Z[0] + 11.5, -1);                          // the works gate: east of the northbound track
    deck(-3.4, Z[5] - 12, -1.5, Z[5] + 12, 1);                             // the city stop: it joins the platform of the tram to the city
    many(yel, line);
    // each stop: a post with a flag and a board, readable from both ends of the platform
    const posts = [null, [2.2, Z[1] + 11.2], [2.2, Z[2] + 11.2], [2.2, Z[3] + 11.2], [2.2, Z[4] + 11.2], null];
    posts[0] = [6.8, Z[0] + 11.2]; posts[5] = [-2.45, Z[5] + 11.2];
    STOPS.forEach((st, i) => {
      const [x, z] = posts[i];
      ob(x - 0.06, 0, z - 0.06, x + 0.06, 3.5, z + 0.06, OUT.steel);
      const ps = [plate(2.0, 1.1, 330, x, 2.35, z - 0.08, 'n'), plate(2.0, 1.1, 330, x, 2.35, z + 0.08, 's')];
      sign(st.name, 2.0, 0.45, x, 3.25, z - 0.08, 'n', INK.attention); sign(st.name, 2.0, 0.45, x, 3.25, z + 0.08, 's', INK.attention);
      for (const p of ps) { p.mesh.userData = {kind: 'board', stop: i}; blockers.push(p.mesh); }
      boards.push({stop: i, ps, key: ''});
    });
  }

  // ---------- a car ----------
  const cars = [];
  const doorZ = [-5, 5], DW = 1.1;
  const figGeo = {legs: new THREE.BoxGeometry(0.3, 0.8, 0.2), torso: new THREE.CapsuleGeometry(0.19, 0.34, 3, 8), head: new THREE.SphereGeometry(0.12, 10, 8)};
  const figMat = {legs: IN.legs, vest: IN.vest, skin: IN.skin};
  const SLOTS = [[-0.35, -8.8], [0.35, -8.0], [-0.3, -7.1], [0.4, -1.8], [-0.3, -0.7], [0.3, 0.5], [-0.4, 1.7], [0.2, 2.8], [0.3, 7.2], [-0.3, 7.9], [0.35, 8.8], [-0.35, 3.0]];
  function makeCar(idx, k, t) {
    const g = new THREE.Group(); scene.add(g);
    const ud = {kind: 'transit', car: idx};
    const c = {idx, g, pos: g.position, floor: FL, solids: [], world: [], doors: [], run: null, v: 0, riders: 0, alightT: 0, key: '',
      phase: 'dwell', t, k, open: 0, held: false, plan: null, z0: 0, dir: 1, sx: 0, tx: 0, trips: 0,
      inside: (x, y, z) => x > -HX && x < HX && z > -HZ && z < HZ && y > FL - 0.25 && y < FL + 2.4,
      fl: {x1: 0, x2: 0, z1: 0, z2: 0, h: () => c.pos.y + FL}};
    floors.push(c.fl);
    const part = (x1, y1, z1, x2, y2, z2, mat) => {
      const m = new THREE.Mesh(unit, mat); m.scale.set(x2 - x1, y2 - y1, z2 - z1); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      m.userData = ud; g.add(m); blockers.push(m); return m;
    };
    const glassPart = (x1, y1, z1, x2, y2, z2) => { const m = new THREE.Mesh(unit, glass); m.scale.set(x2 - x1, y2 - y1, z2 - z1); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); m.raycast = () => {}; g.add(m); return m; };
    const wall = (x1, y1, z1, x2, y2, z2) => {
      const s = {x1, x2, y1, y2, z1, z2}, w = {x1: 0, x2: 0, y1: -9, y2: -9, z1: 0, z2: 0};
      c.solids.push(s); c.world.push(w); solids.push(w); return s;
    };
    c.sync = () => {
      const p = c.pos;
      c.solids.forEach((s, i) => Object.assign(c.world[i], {x1: s.x1 + p.x, x2: s.x2 + p.x, y1: s.y1 + p.y, y2: s.y2 + p.y, z1: s.z1 + p.z, z2: s.z2 + p.z}));
      Object.assign(c.fl, {x1: p.x - HX, x2: p.x + HX, z1: p.z - HZ, z2: p.z + HZ});
    };
    // the shell: floor, roof, the two ends, the two sides with two doors each, glass over low walls
    part(-HX, FL - 0.25, -HZ, HX, FL, HZ, IN.steel);
    part(-HX, TOP, -HZ, HX, TOP + 0.2, HZ, OUT.tram);
    part(-0.5, TOP - 0.06, -HZ + 1.5, 0.5, TOP, HZ - 1.5, NIGHT.lamp);
    for (const sz of [-1, 1]) {
      const z1 = sz < 0 ? -HZ : HZ - 0.15, z2 = z1 + 0.15;
      part(-HX, FL, z1, HX, FL + 0.8, z2, OUT.tram); glassPart(-HX + 0.05, FL + 0.8, z1 + 0.05, HX - 0.05, TOP, z2 - 0.05);
      wall(-HX, FL, z1, HX, TOP, z2);
    }
    const segs = [[-HZ, doorZ[0] - DW], [doorZ[0] + DW, doorZ[1] - DW], [doorZ[1] + DW, HZ]];
    for (const sx of [-1, 1]) {
      const x1 = sx < 0 ? -HX : HX - 0.15, x2 = x1 + 0.15;
      for (const [a, b] of segs) { part(x1, FL, a, x2, FL + 0.8, b, OUT.tram); glassPart(x1 + 0.05, FL + 0.8, a, x2 - 0.05, TOP, b); wall(x1, FL, a, x2, TOP, b); }
      for (const zc of doorZ) {
        part(x1, TOP - 0.3, zc - DW, x2, TOP, zc + DW, OUT.tram);
        const leaf = part(x1 + 0.03, FL, zc - DW, x2 - 0.03, TOP - 0.3, zc + DW, OUT.accent);
        c.doors.push({s: wall(x1, FL, zc - DW, x2, TOP, zc + DW), leaf, zc});
      }
      for (const [a, b] of [[-3.5, 3.5]]) { part(sx < 0 ? -HX + 0.15 : HX - 0.6, FL, a, sx < 0 ? -HX + 0.6 : HX - 0.15, FL + 0.45, b, OUT.wallDark); wall(sx < 0 ? -HX + 0.15 : HX - 0.6, FL, a, sx < 0 ? -HX + 0.6 : HX - 0.15, FL + 0.6, b); }
      part(sx < 0 ? -HX - 0.03 : HX, 0.85, -HZ, sx < 0 ? -HX : HX + 0.03, 1.05, HZ, OUT.accent);
    }
    for (const sz of [-1, 1]) part(-1.0, 0.5, sz < 0 ? -HZ - 0.06 : HZ, 1.0, 0.8, sz < 0 ? -HZ : HZ + 0.06, NIGHT.lamp);
    // the boards: inside on both end walls (where the line goes next), outside over the ends (where it goes)
    c.inside_ = [-1, 1].map(sz => {
      const p = panel(THREE, 1.9, 0.8, 300, {depthTest: true, order: 3});
      p.mesh.position.set(0, FL + 1.75, sz * (HZ - 0.12)); p.mesh.rotation.y = sz < 0 ? 0 : Math.PI;
      p.mesh.userData = {kind: 'transit', car: idx, board: true}; g.add(p.mesh); blockers.push(p.mesh); return p;
    });
    c.outside = [-1, 1].map(sz => {
      const p = panel(THREE, 1.7, 0.42, 160, {depthTest: true, order: 3});
      p.mesh.position.set(0, FL + 2.05, sz * (HZ + 0.07)); p.mesh.rotation.y = sz < 0 ? Math.PI : 0;
      p.mesh.userData = ud; g.add(p.mesh); blockers.push(p.mesh); return p;
    });
    // the workers who ride it: simple figures at fixed places in the aisle, as many as the count
    c.figs = SLOTS.map(([x, z], i) => {
      const f = new THREE.Group();
      const legs = new THREE.Mesh(figGeo.legs, figMat.legs); legs.position.y = 0.4; f.add(legs);
      const torso = new THREE.Mesh(figGeo.torso, figMat.vest); torso.position.y = 1.15; f.add(torso);
      const head = new THREE.Mesh(figGeo.head, figMat.skin); head.position.y = 1.6; f.add(head);
      f.position.set(x, FL, z); f.rotation.y = i * 1.9; f.visible = false; f.traverse(o => { o.userData = ud; }); g.add(f); return f;
    });
    c.pos.set(laneAt(k), 0, Z[SEQ[k]]);
    return c;
  }
  // the loop has ten places; two cars stand half a loop apart: one at the town hall going south, one at the dock going north
  cars.push(makeCar(0, 2, 2.5), makeCar(1, 7, 1.0));

  function setDoors(c) {
    for (const d of c.doors) {
      const w = Math.max(0.001, (1 - c.open) * 2 * DW);
      d.leaf.scale.z = w; d.leaf.position.z = d.zc - DW + w / 2; d.leaf.visible = 1 - c.open > 0.03;
      const shut = c.open < 0.5;
      d.s.y1 = shut ? FL : -9; d.s.y2 = shut ? TOP : -9;
    }
  }

  // ---------- where the cars are going to be: the boards read this ----------
  function remaining(c) {
    if (c.phase === 'run') return Math.max(0, c.plan.T - c.t);
    const D = Math.abs(Z[SEQ[c.k]] - c.pos.z);
    return hopT(D) + (c.phase === 'brake' ? c.v / B_E : 0);
  }
  // seconds (of the car's own time) until it comes to a stop at the place `p` of the loop; 0 if it is standing there
  function etaCar(c, p) {
    let t = 0, k = c.k;
    if (c.phase === 'dwell') { if (k === p) return 0; t += Math.max(0, DWELL - c.t) + (term(k) ? SLIDE : 0); }
    else if (c.phase === 'slide') t += SLIDE - c.t;
    else { t += remaining(c); if (k === p) return t; t += DWELL + (term(k) ? SLIDE : 0); }
    for (let n = 0; n < 24; n++) {
      const k2 = (k + 1) % SEQ.length;
      t += hopT(hopD(k, k2)); k = k2;
      if (k === p) return t;
      t += DWELL + (term(k) ? SLIDE : 0);
    }
    return t;
  }
  // the car that comes first to a stop in a direction ('S' south, 'N' north; an end has only one); `t` in seconds
  function eta(stop, dir) {
    let best = null;
    for (const c of cars) for (const k of pointsOf(stop, dir)) { const t = etaCar(c, k); if (!best || t < best.t) best = {t, car: c.idx, k}; }
    return best;
  }
  let paceNow = 1;   // the bench time: a board counts in seconds of the bench
  const shown = s => s / paceNow;

  function paintBoards() {
    for (const b of boards) {
      const st = STOPS[b.stop], rows = [];
      const when = (t, c) => {
        if (c && c.held) return ['путь занят', INK.danger];
        return t < 0.05 ? ['здесь · двери открыты', INK.ok] : [mmss(shown(t)), shown(t) < 15 ? INK.attention : INK.text];
      };
      const heldOf = (e) => e && cars[e.car].held ? cars[e.car] : null;
      if (st.end) {
        const e = cars.map(c => ({t: etaCar(c, st.end === 'north' ? 0 : 5), c})).sort((p, q) => p.t - q.t);
        rows.push([st.end === 'north' ? 'Ближайший трамвай, дальше на юг' : 'Ближайший трамвай, дальше на север', ...when(e[0].t, e[0].c)]);
        rows.push(['Следующий за ним', ...when(e[1].t, e[1].c)]);
      } else {
        const s = eta(b.stop, 'S'), n = eta(b.stop, 'N');
        rows.push(['На юг, к «В город»', ...when(s.t, heldOf(s))]);
        rows.push(['На север, к «Проходной»', ...when(n.t, heldOf(n))]);
      }
      const key = JSON.stringify(rows);
      if (key === b.key) continue;
      b.key = key;
      for (const p of b.ps) p.paint((g, W, H) => {
        g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
        g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
        text(g, 'ТРАМВАЙ · ЛИНИЯ 1', 22, 38, 24, INK.dim, {weight: 600});
        text(g, st.name, 22, 92, fit(st.name, W, 42), INK.calm, {weight: 600});
        rows.forEach(([a, t, col], i) => {
          text(g, a, 22, 150 + i * 66, 24, INK.text);
          text(g, t, W - 22, 150 + i * 66 + 6, fit(t, W * 0.6, 40), col, {align: 'right', weight: 600});
        });
        text(g, st.note, 22, H - 24, 19, INK.dim);
      });
    }
  }
  const dirWord = c => c.dir > 0 ? 'на юг' : 'на север';
  function paintCar(c) {
    const st = STOPS[SEQ[c.k]];
    const going = c.phase === 'dwell' || c.phase === 'slide' ? STOPS[SEQ[(c.k + 1) % SEQ.length]] : st;
    const left = c.phase === 'run' || c.phase === 'brake' || c.phase === 'hold' ? remaining(c) : 0;
    const head = c.phase === 'dwell' ? 'ОСТАНОВКА' : c.phase === 'slide' ? 'КОНЕЧНАЯ · ПЕРЕХОД НА ДРУГОЙ ПУТЬ' : c.held ? 'ПУТЬ ЗАНЯТ · ЖДЁМ' : 'СЛЕДУЮЩАЯ ОСТАНОВКА';
    const big = st.name;
    const sub = c.phase === 'dwell' ? (c.open > 0.5 ? 'двери открыты' : 'двери закрываются') + ' · дальше: ' + going.name : c.phase === 'slide' ? 'дальше: ' + going.name : `${dirWord(c)} · через ${mmss(shown(left))} · ${Math.round(c.v * 3.6)} км/ч`;
    const key = [head, big, sub, c.riders].join('|');
    if (key === c.key) return;
    c.key = key;
    for (const p of c.inside_) p.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
      text(g, head, 20, 36, 22, c.held ? INK.danger : INK.dim, {weight: 600});
      text(g, big, 20, 96, fit(big, W, 52), INK.calm, {weight: 600});
      text(g, sub, 20, 134, fit(sub, W, 25), INK.text);
      // the strip of the line, north to the left: the stops and where this car is
      const x0 = 50, x1 = W - 50, xz = z => x0 + (z - Z[0]) / (Z[5] - Z[0]) * (x1 - x0);
      g.fillStyle = INK.line; g.fillRect(x0, 188, x1 - x0, 3);
      STOPS.forEach((s, i) => {
        g.fillStyle = i === SEQ[c.k] ? INK.attention : INK.calm; g.fillRect(xz(s.z) - 5, 181, 10, 17);
        text(g, s.short, xz(s.z), 222, 15, i === SEQ[c.k] ? INK.attention : INK.dim, {align: 'center'});
      });
      g.fillStyle = INK.ok; g.beginPath(); g.moveTo(xz(c.pos.z), 168); g.lineTo(xz(c.pos.z) - 9, 150); g.lineTo(xz(c.pos.z) + 9, 150); g.fill();
      text(g, c.riders ? `вахтовиков на борту: ${c.riders}` : 'вахтовиков на борту нет', 20, H - 18, 20, c.riders ? INK.ok : INK.dim, {weight: 600});
      text(g, 'ЛИНИЯ 1', W - 20, H - 18, 20, INK.dim, {align: 'right', weight: 600});
    });
    for (const p of c.outside) p.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      const t = `1 · ${going.name}`;
      text(g, t, W / 2, H * 0.68, fit(t, W, H * 0.62), INK.attention, {align: 'center', weight: 600});
    });
  }

  // ---------- a car's life: dwell, slide at an end, run, brake for what is on the track ----------
  const blocked = (c, dx, dz, look) => {
    let x1 = c.pos.x - HX, x2 = c.pos.x + HX, z1 = c.pos.z - HZ, z2 = c.pos.z + HZ;
    if (dz > 0) { z1 = z2; z2 += look; } else if (dz < 0) { z2 = z1; z1 -= look; } else if (dx > 0) { x1 = x2; x2 += look; } else { x2 = x1; x1 -= look; }
    for (const o of ctx.circles) {
      const cx = clamp(o.x, x1, x2), cz = clamp(o.z, z1, z2);
      if ((o.x - cx) ** 2 + (o.z - cz) ** 2 < o.r * o.r) return true;
    }
    for (const d of cars) if (d !== c && d.pos.x + HX > x1 && d.pos.x - HX < x2 && d.pos.z + HZ > z1 && d.pos.z - HZ < z2) return true;
    return false;
  };
  function arrive(c) { c.pos.z = Z[SEQ[c.k]]; c.pos.x = laneAt(c.k); c.phase = 'dwell'; c.t = 0; c.v = 0; c.open = 0; c.held = false; c.alightT = 0; if (c.k === 0) c.trips++; }
  function startRun(c) {
    const dest = Z[SEQ[c.k]];
    c.z0 = c.pos.z; c.dir = dest >= c.z0 ? 1 : -1;
    const D = Math.abs(dest - c.z0);
    if (D < 0.02) { arrive(c); return; }
    c.plan = plan(D); c.t = 0; c.phase = 'run'; c.v = 0;
  }
  function depart(c) { c.k = (c.k + 1) % SEQ.length; c.pos.x = laneOut((c.k + SEQ.length - 1) % SEQ.length); startRun(c); }
  function alight(c, step) {   // the shift that came home gets off at the housing blocks
    if (c.t < 1.2 || !c.riders) return;
    c.alightT += step;
    while (c.riders > 0 && c.alightT >= 0.3) { c.riders--; c.alightT -= 0.3; }
  }
  function advance(c, step) {
    const dest = Z[SEQ[c.k]];
    if (c.phase === 'dwell') {
      c.t += step; c.v = 0;
      c.open = clamp(Math.min(c.t / 0.8, (DWELL - c.t) / 0.9), 0, 1);
      if (c.k === 4) alight(c, step);
      if (c.t >= DWELL) {
        c.open = 0;
        if (term(c.k)) { c.phase = 'slide'; c.t = 0; c.sx = c.pos.x; c.tx = laneOut(c.k); }
        else depart(c);
      }
    } else if (c.phase === 'slide') {
      c.v = 0;
      if (blocked(c, Math.sign(c.tx - c.sx), 0, 0.7)) { c.held = true; return; }
      c.held = false; c.t += step; c.pos.x = c.sx + (c.tx - c.sx) * smooth(c.t / SLIDE);
      if (c.t >= SLIDE) { c.pos.x = c.tx; c.k = (c.k + 1) % SEQ.length; startRun(c); }
    } else if (c.phase === 'run') {
      const look = Math.min(c.v * c.v / (2 * B_E) + 3, Math.abs(dest - c.pos.z) + 2);
      if (blocked(c, 0, c.dir, look)) { c.phase = 'brake'; c.held = true; return; }
      c.t += step;
      if (c.t >= c.plan.T) { arrive(c); return; }
      c.pos.z = c.z0 + c.dir * c.plan.s(c.t); c.v = c.plan.v(c.t);
    } else if (c.phase === 'brake') {
      const v0 = c.v; c.v = Math.max(0, c.v - B_E * step);
      c.pos.z += c.dir * (v0 + c.v) / 2 * step;
      if (c.v <= 0) c.phase = 'hold';
    } else if (c.phase === 'hold') {
      c.v = 0;
      if (!blocked(c, 0, c.dir, Math.min(4.5, Math.abs(dest - c.pos.z) + 2))) { c.held = false; startRun(c); }
    }
  }

  // ---------- the cart ----------
  const CL = 1.8, CR = 0.66, CIRC = [-0.85, 0, 0.85];
  const carts = [];
  const noCart = [];   // boxes only the cart may not enter
  const lists = [solids, noCart];
  function makeCart(id, x, z, yaw, name) {
    const g = new THREE.Group(); scene.add(g);
    const ud = {kind: 'cart', id};
    const c = {id, name, g, x, z, yaw, v: 0, steer: 0, dyaw: 0, hit: -1e9, occupied: false, own: [], key: '', wheels: [], wheel: null};
    const part = (x1, y1, z1, x2, y2, z2, mat, parent = g) => {
      const m = new THREE.Mesh(unit, mat); m.scale.set(x2 - x1, y2 - y1, z2 - z1); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      m.userData = ud; parent.add(m); blockers.push(m); return m;
    };
    part(-0.6, 0.16, -1.3, 0.6, 0.36, 1.25, OUT.wallDark);                    // the frame
    part(-0.58, 0.36, -1.35, 0.58, 0.7, -0.5, OUT.accent);                    // the hood over the motor
    part(-0.6, 0.3, -0.5, 0.6, 0.36, 1.25, OUT.steel);                        // the floor
    part(-0.5, 0.36, 0.75, 0.5, 0.74, 1.25, OUT.accent);                      // the battery box at the back
    for (const sx of [-1, 1]) {
      const a = sx < 0 ? -0.56 : 0.04, b = sx < 0 ? -0.04 : 0.56;
      part(a, 0.36, 0.0, b, 0.5, 0.62, OUT.wallDark);                          // the cushion
      part(a, 0.5, 0.58, b, 1.05, 0.7, OUT.wallDark);                          // the back
    }
    for (const sx of [-1, 1]) for (const zz of [-0.5, 0.7]) part(sx * 0.58 - 0.02, 0.7, zz - 0.02, sx * 0.58 + 0.02, 2.0, zz + 0.02, OUT.steel);   // the posts of the roof
    part(-0.7, 2.0, -0.75, 0.7, 2.06, 0.9, OUT.tram);                         // the roof
    part(-0.52, 0.5, -1.37, -0.32, 0.58, -1.35, NIGHT.lamp); part(0.32, 0.5, -1.37, 0.52, 0.58, -1.35, NIGHT.lamp);
    for (const [sx, zz] of [[-1, -0.85], [1, -0.85], [-1, 0.85], [1, 0.85]]) {
      const pv = new THREE.Group(); pv.position.set(sx * 0.68, 0, zz); g.add(pv);
      part(-0.09, 0, -0.25, 0.09, 0.5, 0.25, OUT.wallDark, pv);
      if (zz < 0) c.wheels.push(pv);
    }
    // the wheel in front of the driver (left seat), the column, the dash with its screen on the console
    const sw = new THREE.Group(); sw.position.set(-0.3, 0.98, -0.2); sw.rotation.x = -1.0; g.add(sw); c.wheel = sw;
    for (const [bx, by, bw, bh] of [[0, 0.14, 0.3, 0.025], [0, -0.14, 0.3, 0.025], [-0.14, 0, 0.025, 0.3], [0.14, 0, 0.025, 0.3]]) part(bx - bw / 2, by - bh / 2, -0.01, bx + bw / 2, by + bh / 2, 0.01, OUT.wallDark, sw);
    part(-0.31, 0.62, -0.32, -0.29, 0.98, -0.2, OUT.wallDark);
    part(-0.14, 0.6, -0.62, 0.2, 0.86, -0.4, OUT.wallDark);
    c.dash = panel(THREE, 0.3, 0.17, 220, {depthTest: true, order: 3});
    c.dash.mesh.position.set(0.03, 0.9, -0.39); c.dash.mesh.rotation.x = -0.9;
    c.dash.mesh.userData = {kind: 'cartdash', id}; g.add(c.dash.mesh); blockers.push(c.dash.mesh);
    for (let i = 0; i < 3; i++) { const s = {x1: 0, x2: 0, y1: -9, y2: -9, z1: 0, z2: 0}; c.own.push(s); solids.push(s); }
    carts.push(c);
    syncCart(c);
    return c;
  }
  const centres = c => CIRC.map(o => ({x: c.x - Math.sin(c.yaw) * o, z: c.z - Math.cos(c.yaw) * o}));
  function syncCart(c) {
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.yaw;
    centres(c).forEach((q, i) => {
      const s = c.own[i], on = !c.occupied;
      Object.assign(s, {x1: q.x - 0.42, x2: q.x + 0.42, z1: q.z - 0.42, z2: q.z + 0.42, y1: on ? 0 : -9, y2: on ? 1.1 : -9});
    });
    for (const w of c.wheels) w.rotation.y = c.steer * 0.9;
    c.wheel.rotation.z = -c.steer * 5;
  }
  // push a point out of everything a cart cannot enter: the solids of the world (not its own), and the people
  function pushOut(c, q) {
    let hit = 0;
    for (const list of lists) for (const s of list) {
      if (s.y2 <= 0.35 || s.y1 >= 1.8 || c.own.includes(s)) continue;
      const cx = clamp(q.x, s.x1, s.x2), cz = clamp(q.z, s.z1, s.z2);
      const dx = q.x - cx, dz = q.z - cz, d = Math.hypot(dx, dz);
      if (d >= CR) continue;
      if (d > 1e-6) { q.x = cx + dx / d * CR; q.z = cz + dz / d * CR; }
      else {
        const pen = [[q.x - s.x1 + CR, -1, 0], [s.x2 - q.x + CR, 1, 0], [q.z - s.z1 + CR, 0, -1], [s.z2 - q.z + CR, 0, 1]].sort((a, b) => a[0] - b[0])[0];
        q.x += pen[1] * pen[0]; q.z += pen[2] * pen[0];
      }
      hit++;
    }
    for (const o of ctx.obst) {
      const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz), R = CR + o.r;
      if (d >= R || d < 1e-6) continue;
      q.x = o.x + dx / d * R; q.z = o.z + dz / d * R; hit++;
    }
    return hit;
  }
  function stepCart(c, dt, inp, now) {
    const f = inp.f;
    if (inp.brake) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 9 * dt);
    else if (f > 0) c.v = c.v < -0.2 ? Math.min(0, c.v + 7 * dt) : Math.min(15, c.v + Math.min(4, 1.2 * (15.3 - c.v)) * dt);
    else if (f < 0) c.v = c.v > 0.2 ? Math.max(0, c.v - 7 * dt) : Math.max(-4, c.v - 2.6 * dt);
    else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (0.9 + 0.012 * c.v * c.v) * dt);   // it rolls on
    const va = Math.abs(c.v), dmax = Math.min(0.55, Math.atan(CL * 6 / Math.max(va * va, 1)));
    const want = -inp.s * dmax;
    c.steer += clamp(want - c.steer, -2.4 * dt, 2.4 * dt);
    const n = Math.max(1, Math.ceil(va * dt / 0.15)), h = dt / n;
    let hit = false;
    for (let i = 0; i < n; i++) {
      const dpsi = c.v / CL * Math.tan(c.steer) * h;
      c.yaw += dpsi; c.dyaw += dpsi;
      c.x += -Math.sin(c.yaw) * c.v * h; c.z += -Math.cos(c.yaw) * c.v * h;
      for (let pass = 0; pass < 2; pass++) for (const o of CIRC) {
        const q = {x: c.x + -Math.sin(c.yaw) * o, z: c.z + -Math.cos(c.yaw) * o}, qx = q.x, qz = q.z;
        if (pushOut(c, q)) { c.x += q.x - qx; c.z += q.z - qz; hit = true; }
      }
    }
    if (hit) { c.hit = now; if (Math.abs(c.v) > 0.3) c.v *= 0.15; else c.v = 0; }
    syncCart(c);
  }
  // the seat and the way in and out
  const seat = {cart: null, state: 'none', k: 0, from: new V3(), to: new V3(), eye0: 1.65, yaw0: 0, pitch0: 0};
  const EYE_SEAT = 1.2, SEAT_L = [-0.3, 0.3];
  const seatWorld = (c, out) => out.set(c.x + SEAT_L[0] * Math.cos(c.yaw) + SEAT_L[1] * Math.sin(c.yaw), 0, c.z - SEAT_L[0] * Math.sin(c.yaw) + SEAT_L[1] * Math.cos(c.yaw));
  const free = (x, z) => {
    for (const list of lists) for (const s of list) {
      if (s.y2 <= 0.35 || s.y1 >= 1.8) continue;
      if (Math.hypot(x - clamp(x, s.x1, s.x2), z - clamp(z, s.z1, s.z2)) < 0.34) return false;
    }
    for (const o of ctx.obst) if (Math.hypot(o.x - x, o.z - z) < o.r + 0.34) return false;
    return true;
  };
  function exitSpot(c) {
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    for (const [lx, lz] of [[-1.3, 0.3], [1.3, 0.3], [-1.3, -0.9], [1.3, -0.9], [0, 1.9], [0, -2.0]]) {
      const x = c.x + lx * cs + lz * sn, z = c.z - lx * sn + lz * cs;
      if (free(x, z)) return new V3(x, 0, z);
    }
    return null;
  }
  function enter(id, P) {
    const c = carts[id];
    if (!c || seat.cart || P.car) return '';
    if (Math.abs(c.v) > 0.8) return 'Тачка едет: сесть можно, когда она стоит.';
    Object.assign(seat, {cart: c, state: 'in', k: 0, eye0: P.eye, yaw0: P.yaw, pitch0: P.pitch}); seat.from.copy(P.pos);
    c.occupied = true; syncCart(c); P.vy = 0;
    return 'Вы сели за руль: W и S — газ и тормоз, A и D — руль, пробел — ручник, E — выйти.';
  }
  function leave(P) {
    const c = seat.cart;
    if (!c || seat.state !== 'seated') return '';
    if (Math.abs(c.v) > 0.8) return 'Выйти можно, когда тачка почти стоит: сбавьте ход (S).';
    const spot = exitSpot(c);
    if (!spot) return 'Рядом нет места, чтобы выйти.';
    Object.assign(seat, {state: 'out', k: 0, eye0: P.eye}); seat.from.copy(P.pos); seat.to.copy(spot);
    return '';
  }
  function release(P) {
    if (seat.cart) { seat.cart.occupied = false; syncCart(seat.cart); }
    Object.assign(seat, {cart: null, state: 'none', k: 0});
    if (P) P.eye = 1.65;
  }
  // one frame of the body in the seat (called by the body's own move)
  function step(dt, P, inp, now) {
    const c = seat.cart; if (!c) return;
    if (seat.state === 'in') {
      seat.k = Math.min(1, seat.k + dt / 0.6); const e = smooth(seat.k);
      seatWorld(c, P.pos).lerpVectors(seat.from, seatWorld(c, new V3()), e); P.pos.y = seat.from.y * (1 - e);
      P.eye = seat.eye0 + (EYE_SEAT - seat.eye0) * e;
      P.yaw = seat.yaw0 + wrapA(c.yaw - seat.yaw0) * e;
      stepCart(c, dt, {f: 0, s: 0, brake: true}, now);
      if (seat.k >= 1) seat.state = 'seated';
    } else if (seat.state === 'seated') {
      stepCart(c, dt, inp, now);
      P.yaw += c.dyaw; c.dyaw = 0;
      seatWorld(c, P.pos); P.eye = EYE_SEAT; P.vy = 0;
    } else if (seat.state === 'out') {
      seat.k = Math.min(1, seat.k + dt / 0.5); const e = smooth(seat.k);
      P.pos.lerpVectors(seat.from, seat.to, e); P.eye = seat.eye0 + (1.65 - seat.eye0) * e;
      stepCart(c, dt, {f: 0, s: 0, brake: true}, now);
      if (seat.k >= 1) { P.pos.copy(seat.to); P.eye = 1.65; c.occupied = false; syncCart(c); Object.assign(seat, {cart: null, state: 'none'}); }
    }
  }
  function paintDash(c, now) {
    const kmh = Math.round(Math.abs(c.v) * 3.6), back = c.v < -0.2, seated = seat.cart === c && seat.state === 'seated', stop = Math.abs(c.v) <= 0.8, bump = now - c.hit < 700;
    const key = [kmh, back, seated, stop, bump].join('|');
    if (key === c.key) return;
    c.key = key;
    c.dash.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
      text(g, String(kmh), W * 0.42, H * 0.58, H * 0.52, bump ? INK.danger : INK.text, {align: 'right', weight: 600});
      text(g, 'км/ч', W * 0.45, H * 0.58, H * 0.17, INK.dim);
      text(g, back ? 'НАЗАД' : kmh ? 'ВПЕРЁД' : 'СТОИТ', W - 14, H * 0.22, H * 0.15, INK.calm, {align: 'right', weight: 600});
      const k = Math.min(1, kmh / 54); g.fillStyle = 'rgba(143,211,224,0.14)'; g.fillRect(14, H * 0.68, W - 28, H * 0.07); g.fillStyle = INK.calm; g.fillRect(14, H * 0.68, (W - 28) * k, H * 0.07);
      const hint = bump ? 'препятствие' : seated ? (stop ? 'E — выйти' : 'на ходу не выйти') : 'тачка';
      text(g, hint, W / 2, H * 0.93, H * 0.15, bump ? INK.danger : stop && seated ? INK.attention : INK.dim, {align: 'center', weight: 600});
    });
  }
  // ends of the avenue: a sign for the cart, as there is one for the body on foot
  for (const x of [-13.8, 13.4]) deco(x, 0, S.EDGE.z2 + 0.35, x + 0.12, 5.4, S.EDGE.z2 + 0.65, OUT.steel);
  sign('ТАЧКАМ ТОЖЕ ДАЛЬШЕ НЕЛЬЗЯ · ДОРОГА В ГОРОД НЕ ПОСТРОЕНА · ТРАМВАЙ', 20, 1.0, 0, 4.7, S.EDGE.z2 + 0.28, 'n', INK.attention);
  // the cart stays out of the shop (a hall is not for it), out of the ramp of the dock and the lift shaft of the town hall
  // (these boxes are for the cart only: the body on foot goes where it goes)
  noCart.push({x1: -16, x2: 16, y1: 0, y2: 2.2, z1: -13, z2: 11.6});          // the hall behind the gate: the people's gate is for people
  noCart.push({x1: 43.5, x2: 60.2, y1: 0, y2: 2.2, z1: 127.5, z2: 142.5});     // the ramp to the hold of the cargo ship
  noCart.push({x1: S.L.x1 - 0.2, x2: S.L.x2 + 0.3, y1: 0, y2: 2.2, z1: S.L.z1 - 0.3, z2: S.L.z2 + 0.3});   // the lift of the town hall

  // ---------- the people ----------
  const GATE_WAY = new V3(6.8, 0, 13.6);
  const platform = id => new V3(6.55 + (id % 2) * 0.6, 0, 18 + (id * 7 % 17));
  const worksCar = () => cars.find(c => c.k === 0 && c.phase === 'dwell' && c.open > 0.5 && c.riders < SLOTS.length) || null;
  const board = c => { if (!c || c.riders >= SLOTS.length) return false; c.riders++; return true; };

  // ---------- one frame ----------
  let tPaint = -1e9;
  function tick({dt, pace, now, P, obstacles}) {
    paceNow = pace || 1;
    ctx.P = P; ctx.obst = obstacles || [];
    ctx.circles = [];
    if (P && !P.car && !seat.cart && Math.abs(P.pos.y) < 1.9) ctx.circles.push({x: P.pos.x, z: P.pos.z, r: 0.2});
    for (const c of carts) for (const q of centres(c)) ctx.circles.push({x: q.x, z: q.z, r: CR - 0.08});
    const step = dt * paceNow;
    for (const c of cars) {
      advance(c, step);
      c.sync(); setDoors(c);
      c.figs.forEach((f, i) => { f.visible = i < c.riders; });
    }
    for (const c of carts) if (!(seat.cart === c)) stepCart(c, dt, {f: 0, s: 0, brake: true}, now);
    if (now - tPaint > 250) { tPaint = now; paintBoards(); for (const c of cars) paintCar(c); for (const c of carts) paintDash(c, now); }
  }
  for (const c of cars) { c.sync(); setDoors(c); }
  makeCart(0, -7, 20, Math.PI, 'у проходной');
  makeCart(1, -17, 92, Math.PI, 'у мэрии');
  tick({dt: 0, pace: 1, now: 0, P: null, obstacles: []});

  // what the eyes may pick: with the body in the seat, only the screen of the cart
  const targets = () => seat.cart ? [seat.cart.dash.mesh] : [];
  function label(u, near) {
    if (u.kind === 'cartdash') {
      const c = carts[u.id];
      return seat.cart === c ? (Math.abs(c.v) <= 0.8 ? `Приборы · ${Math.round(Math.abs(c.v) * 3.6)} км/ч · E — выйти` : `Приборы · ${Math.round(Math.abs(c.v) * 3.6)} км/ч · выйти можно, когда тачка почти стоит`) : 'Приборы тачки';
    }
    if (u.kind === 'cart') {
      if (seat.cart) return '';
      const c = carts[u.id];
      if (Math.abs(c.v) > 0.8) return 'Тачка едет';
      return near ? `Электротачка на двоих (${c.name}) · E — сесть за руль` : `Электротачка на двоих (${c.name}) — подойдите ближе`;
    }
    if (u.kind === 'board') {
      const st = STOPS[u.stop], b = boards[u.stop];
      return `Остановка «${st.name}» · ${b.key ? JSON.parse(b.key).map(r => `${r[0]}: ${r[1]}`).join(' · ') : ''}`;
    }
    if (u.kind === 'transit') {
      const c = cars[u.car], going = STOPS[SEQ[c.k]];
      const where = c.phase === 'dwell' ? `стоит на «${going.name}», двери ${c.open > 0.5 ? 'открыты' : 'закрыты'}` : c.phase === 'slide' ? 'переходит на другой путь' : `идёт ${c.dir > 0 ? 'на юг' : 'на север'} к «${going.name}»`;
      return `Трамвай, линия 1 · ${where}${c.riders ? ` · вахтовиков ${c.riders}` : ''}`;
    }
    return '';
  }
  // Bench only (?place=): where the body starts, for checks and pictures
  function place(name) {
    if (name === 'line') return {x: 2.2, y: 0, z: Z[1] + 6, yaw: Math.PI / 2};
    if (name === 'works-stop') return {x: 6.8, y: 0, z: Z[0] + 4, yaw: Math.PI / 2};
    if (name === 'cart') return {x: -5.4, y: 0, z: 20, yaw: Math.PI / 2};
    if (name === 'cart2') return {x: -15, y: 0, z: 92, yaw: -Math.PI / 2};
    return null;
  }

  return {cars, carts, STOPS, SEQ, XS, XN, HX, HZ, DWELL, SLIDE, boards, seat, tick, step, enter, leave, release, label, targets, place, eta, etaCar, plan,
    board, worksCar, platform, gateWay: GATE_WAY, mmss, fit, hopT,
    get paceNow() { return paceNow; }};
}
