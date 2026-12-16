// The way from the settlement to the room the day starts in, for the manager bench (Misha's slice, a
// proposal). One world, no jump (WORLD-2, WORLD-4):
// - a tram really runs the 10 km from the settlement down the avenue to the transfer hub at the near edge of
//   the city on the horizon;
// - from the hub a ship flies the 400 km to the capital: it lifts, speeds up to 25 km/s (the `V_SHIP` of
//   «Первый день»), slows down again over the near edge of the capital, runs the last 18 km over the megacity
//   and comes down on a berth on the north face of the tower with the hab;
// - the capital is the megacity of «Первый день», stood in this world by its own coordinates (`S.toCap`):
//   its named landmarks are where Alex put them, the towers between them are scattered anew;
// - behind the berth, a stand-in of the hab «Квартира» by the numbers of «Первый день». The real room is
//   on the page `day1.html`; the wall screen of the stand-in opens that page where it exists. This is a seam
//   of the bench, marked as such, not a design of the game.
//
// You ride inside: a car carries the body (`cars`), you walk in it and look out while it moves. A car does
// not turn, so the body's frame stays the world's.
//
// Greybox simplifications, marked: the tram and the ship wait where you left them and carry only you; the
// berth, the passage from it and the copy of the room are this bench's own (the tower of «Первый день» has
// no berth); the ground under the capital is a flat sheet (in «Первый день» the city has no bottom); the
// trip runs in bench seconds.
import { skyline, scatter } from './settlement-scene.mjs';
import { V_SHIP, line, along, topSpeed } from './flight-path.mjs';

export function buildJourney({THREE, scene, solids, floors, blockers, S, panel, text, INK, camera, ui}) {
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
    info(ob(HUB.x1, 0, HUB.z2, HUB.x2, 26, HUB.z2 + 40, OUT.wallDark), 'Зал пересадочного узла · дальше город на стенде не построен, только силуэт');
    sign('ПЕРЕСАДОЧНЫЙ УЗЕЛ · ГОРОД — СТОЛИЦА', 44, 4, 24, 20, HUB.z2 - 0.1, 'n');
    sign('КОРАБЛЬ В СТОЛИЦУ · 400 КМ', 12, 1, p.x, 5.2, HUB.z2 - 0.12, 'n', INK.attention);
    sign('ТРАМВАЙ В ПОСЕЛЕНИЕ · 10 КМ', 9, 0.8, TX + 3.72, 3.3, STOP.city - 7, 'e', INK.dim);
    for (const x of [HUB.x1 - 0.4, HUB.x2]) ob(x, 0, HUB.z1, x + 0.4, 1.1, HUB.z2, OUT.fence);
    for (let x = -2; x < HUB.x2; x += 6) ob(x, 0, HUB.z1 - 0.4, x + 4, 1.1, HUB.z1, OUT.block);
    wall(HUB.x1, 0, HUB.z1 - 0.2, HUB.x2, 400, HUB.z1); wall(HUB.x1 - 0.2, 1.1, HUB.z1, HUB.x1, 400, HUB.z2); wall(HUB.x2, 1.1, HUB.z1, HUB.x2 + 0.2, 400, HUB.z2);
    floors.push({x1: HUB.x1, x2: HUB.x2, z1: HUB.z1, z2: HUB.z2, h: () => 0});
  }

  // ---------- the capital: the megacity of «Первый день», in its own frame ----------
  // `capG` holds that frame: a point (x, y, z) of «Первый день» is a local point of this group.
  const CAP = S.CAP, ZERO = -CAP.y;   // its zero level, in its own heights
  const capG = new THREE.Group(); capG.position.set(CAP.x, CAP.y, CAP.z); capG.rotation.y = Math.PI; scene.add(capG);
  const HOME = {x: 0, y: 320, z: -2000};          // the tower with the hab, as in «Первый день»
  const H = S.toCap(HOME.x, HOME.y, HOME.z);      // the origin of the hab's frame, in this world
  {
    const tiers = [], glows = [], tops = [];
    const tier = (x, z, w, d, h, y0 = 0) => tiers.push({x, z, w, d, y0: ZERO + y0, y1: ZERO + y0 + h});
    // the landmarks, by the coordinates of «Первый день»
    tier(4200, 7600, 620, 620, 1300); tier(4200, 7600, 380, 380, 500, 1300); tier(4200, 7600, 120, 120, 200, 1800); tops.push({x: 4200, z: 7600, y: ZERO + 2000});   // Центральная башня, 2000 m
    for (const [x, z, w, d] of [[4200, 6300, 2600, 160], [4200, 8900, 2600, 160], [2900, 7600, 160, 2600], [5500, 7600, 160, 2600]]) tier(x, z, w, d, 620);   // Стена Центра
    tier(-6400, 13500, 900, 900, 1100); tier(-6400, 13500, 420, 420, 650, 1100); tops.push({x: -6400, z: 13500, y: ZERO + 1750});   // Литейный, 1750 m
    tier(1400, 9800, 1900, 1500, 1500); tier(1400, 9800, 1300, 1000, 900, 1500); tier(1400, 9800, 600, 500, 500, 2400); tops.push({x: 1400, z: 9800, y: ZERO + 2900});   // Аркология, 2900 m
    tier(3000, 22000, 700, 700, 1500);                                           // Опора подъёмника
    tier(0, 18200, 18000, 240, 900);                                             // Стена
    for (let i = 0; i < 5; i++) tier(-3300, 5800, 1500 - i * 260, 1500 - i * 260, 250, i * 250);   // зиккурат
    for (let i = 0; i < 4; i++) tier(-1700, 7000, 1000 - i * 200, 1000 - i * 200, 200, i * 200);
    for (const [x, w, h] of [[-5200, 900, 700], [-3600, 820, 950], [-900, 760, 620], [2600, 900, 840], [5400, 800, 560]]) tier(x, 12000, w, 180, h);
    // the towers between them, scattered anew; none on the way of the ship and round our tower
    const sc = scatter(rnd, 330, {x0: -6000, x1: 6000, z0: -2900, z1: 15100, hMax: 900, face: 1});
    const clear = t => Math.abs(t.x - 25) < 520 && t.z > -2600 && t.z < 5600;
    for (const t of sc.tiers) if (!clear(t)) tiers.push({...t, y0: ZERO + t.y0, y1: ZERO + t.y1});
    for (const g of sc.glows) if (!clear(g)) glows.push({...g, y0: ZERO + g.y0, y1: ZERO + g.y1});
    S.skylines.push({sk: skyline(THREE, capG, {tiers, glows, tops}), x: CAP.x, z: CAP.z, flip: true});
  }
  // the ground goes with the eyes: one sheet, in steps of 4 km
  const far = new THREE.Mesh(new THREE.PlaneGeometry(64000, 64000, 16, 16), OUT.ground);
  far.geometry.rotateX(-Math.PI / 2); far.frustumCulled = false; far.position.y = -0.8; scene.add(far);

  // ---------- our tower, the berth, the passage and the stand-in of the hab ----------
  // In the hab's frame of «Первый день»: x east, z north (out of the hab's window), y up from the hab's floor.
  // Here that frame is turned half a circle: (x, y, z) is at (H.x − x, H.y + y, H.z − z).
  const hb = (x1, y1, z1, x2, y2, z2, mat, o) => ob(H.x - x2, H.y + y1, H.z - z2, H.x - x1, H.y + y2, H.z - z1, mat, o);
  const hd = (x1, y1, z1, x2, y2, z2, mat) => hb(x1, y1, z1, x2, y2, z2, mat, {solid: false, block: false});
  const hsign = (t, w, h, x, y, z, face, color) => sign(t, w, h, H.x - x, H.y + y, H.z - z, {n: 'n', s: 's', e: 'w', w: 'e'}[face], color);
  const PAD = {x1: 13.6, x2: 39.6, z1: 0.25, z2: 20.25};
  const ROOM = {x0: 40, x1: 46.4, z0: -8.4, z1: 0, start: {x: 43.6, z: -4.6}};
  let screen = null;
  {
    const T = OUT.tower, W = IN.wall;
    // the tower of «Первый день»: 76 × 72 m, 700 m over the zero level, on a wide foundation
    hb(-70, -H.y, -150, 110, -310, 120, OUT.wallDark, {solid: false});
    hb(-20, -310, -72, 56, -0.3, 0.25, T, {solid: false});
    hb(-20, 3.2, -72, 56, 90, 0.25, T, {solid: false});
    hb(-4, 90, -56, 40, 140, -16, T, {solid: false});
    hb(-20, -0.3, -72, 37.4, 3.2, 0.25, T); hb(46.6, -0.3, -72, 56, 3.2, 0.25, T); hb(37.4, -0.3, -72, 46.6, 3.2, -16.2, T);
    // floors: the hab, the corridor, the passage
    hd(37.4, -0.3, -16.2, 46.6, 0, 0.25, IN.floor); hd(37.4, 3, -16.2, 46.6, 3.2, 0.25, W);
    floors.push({x1: H.x - 46.6, x2: H.x - 37.4, z1: H.z - 0.25, z2: H.z + 16.2, h: () => H.y});
    // the hab: 6.4 × 8.4 m, ceiling 3 m; the window in the north wall, the door in the south one
    hb(39.6, 0, -8.6, 40, 3, 0.25, W); hb(46.4, 0, -8.6, 46.6, 3, 0.25, W);
    hb(40, 0, 0, 40.5, 3, 0.25, W); hb(45.9, 0, 0, 46.4, 3, 0.25, W); hb(40.5, 0, 0, 45.9, 0.45, 0.25, W); hb(40.5, 2.75, 0, 45.9, 3, 0.25, W);
    { const g = hd(40.5, 0.45, 0.1, 45.9, 2.75, 0.14, glass); g.raycast = () => {}; wall(H.x - 45.9, H.y, H.z - 0.25, H.x - 40.5, H.y + 3, H.z); }
    hb(40, 0, -8.6, 41.4, 3, -8.4, W); hb(42.4, 0, -8.6, 46.4, 3, -8.4, W); hb(41.4, 2.1, -8.6, 42.4, 3, -8.4, W);
    const copy = 'стенд: копия по размерам «Первого дня»';
    info(hb(40, 0, -3.3, 42.2, 0.5, -1.7, IN.crate), `Кровать · ${copy}`);
    info(hb(45.75, 0, -4.6, 46.4, 0.9, -1.2, IN.steel), `Кухонная стойка · ${copy}`);
    info(hb(43.4, 0, -8.4, 46.4, 3, -5.8, IN.hullDark), `Гигиеническая ячейка · ${copy}`);
    info(hb(40, 0, -8.2, 40.65, 2.2, -6.4, IN.steel), `Шкаф · ${copy}`);
    info(hb(42.6, 0, -3.9, 43.5, 0.75, -3.0, IN.table), `Стол · ${copy}`);
    // the wall screen: the seam to the page where the real room is
    screen = panel(THREE, 1.5, 0.9, 260, {depthTest: true, order: 3});
    screen.mesh.position.set(H.x - 40.03, H.y + 1.6, H.z + 4.4); screen.mesh.rotation.y = -Math.PI / 2; scene.add(screen.mesh);
    screen.mesh.userData = {kind: 'habscreen'}; pick.push(screen.mesh);
    // the corridor south of the door, as far as the bench goes
    hb(40.4, 0, -16.2, 40.6, 3, -12, W); hb(40.4, 0, -10, 40.6, 3, -8.6, W); hb(44.4, 0, -16.2, 44.6, 3, -8.6, W); hb(44.6, 0, -16.2, 46.6, 3, -8.6, T);
    hb(40.6, 0, -16.2, 44.4, 3, -16, W);
    hsign('ДАЛЬШЕ — КОРИДОР «ПЕРВОГО ДНЯ»: ЛИФТ, МЕТРО, КОСМОПОРТ · НА ЭТОМ СТЕНДЕ НЕ ПОСТРОЕНО', 3.6, 0.5, 42.5, 1.8, -15.98, 'n', INK.attention);
    hsign('D-100 · ХАБ 1207', 1.6, 0.3, 41.9, 2.4, -8.62, 's', INK.dim);
    // the passage from the berth: along the west wall of the hab, then east into the corridor
    hb(37.4, 0, -12.2, 37.6, 3, 0.25, W); hb(37.6, 0, -12.2, 40.4, 3, -12, W); hb(39.6, 0, -10, 40.4, 3, -8.6, W);
    hb(37.4, 2.3, 0, 39.6, 3, 0.25, W);
    hsign('ПРИЧАЛ · ХАБЫ 1201–1212', 2, 0.3, 38.6, 2.62, 0.27, 'n', INK.dim);
    hsign('К ПРИЧАЛУ · КОРАБЛЬ В ГОРОД', 1.9, 0.3, 39.0, 2.5, -11.98, 'n', INK.dim);
    // the berth on the north face: 26 × 20 m
    hb(PAD.x1, -0.6, PAD.z1, PAD.x2, 0, PAD.z2, OUT.plaza, {solid: false});
    floors.push({x1: H.x - PAD.x2, x2: H.x - PAD.x1, z1: H.z - PAD.z2, z2: H.z - PAD.z1, h: () => H.y});
    for (const [x1, z1, x2, z2] of [[PAD.x1, PAD.z1, PAD.x1 + 0.2, PAD.z2], [PAD.x2 - 0.2, 0.25, PAD.x2, PAD.z2], [PAD.x1, PAD.z2 - 0.2, PAD.x2, PAD.z2]]) {
      hb(x1, 0, z1, x2, 1.1, z2, OUT.steel); wall(H.x - x2, H.y + 1.1, H.z - z2, H.x - x1, H.y + 400, H.z - z1);
    }
    hsign('ПРИЧАЛ · БАШНЯ, УРОВЕНЬ ХАБОВ · 560 М НАД НУЛЕВЫМ УРОВНЕМ', 14, 0.9, 26, 4.2, 0.3, 'n');
  }
  const BERTH = new V3(H.x - (PAD.x1 + PAD.x2) / 2, H.y, H.z - (PAD.z1 + PAD.z2) / 2);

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
  // The dash ends over the near edge of the capital; the last leg is a slower run over the megacity, down to the
  // berth: past the Arcology on the right, the Central tower further off, over the roofs to the home tower.
  const A = new V3(HUB.pad.x, 0, HUB.pad.z), UP = new V3(A.x, 3200, A.z), OVER = new V3(BERTH.x, 4300, BERTH.z - 18000), DOWN_S = 22;
  const dashT = 1.875 * UP.distanceTo(OVER) / V_SHIP;
  const LEGS = [['взлёт', line(A, UP, 8)], ['', line(UP, OVER, dashT)], ['заход на причал', line(OVER, BERTH, DOWN_S)]];
  const FLIGHT = {legs: LEGS, dist: UP.distanceTo(OVER), top: topSpeed(LEGS[1][1]), total: 8 + dashT + DOWN_S};

  // ---------- going ----------
  const tramLeg = line(new V3(TX, 0, STOP.town), new V3(TX, 0, STOP.city), 90);
  const state = {tramTrips: 0, flights: 0, phase: '', seam: 0};
  function go(c, P) {
    if (c.run) return 'Уже в пути.';
    if (P.car !== c) return c === tram ? 'Войдите в вагон.' : 'Войдите в корабль.';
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
    const order = r.back ? [2, 1, 0] : [0, 1, 2];
    let t = r.t, i = 0;
    while (i < 2 && t >= LEGS[order[i]][1].T) { t -= LEGS[order[i]][1].T; i++; }
    const [name, leg] = LEGS[order[i]];
    tmp.copy(ship.pos);
    along(leg, r.back ? leg.T - t : t, ship.pos);
    ship.v = step > 0 ? tmp.distanceTo(ship.pos) / step : ship.v;
    const u = Math.min(1, t / leg.T);
    state.phase = order[i] === 1 ? (u < 0.5 ? 'разгон' : 'торможение') : order[i] === (r.back ? 2 : 0) ? 'взлёт' : r.back ? 'посадка в узле' : name;
    r.left = ship.pos.distanceTo(r.back ? A : BERTH);
    if (r.t >= FLIGHT.total) { ship.run = null; ship.v = 0; ship.at = r.back ? 'city' : 'capital'; ship.pos.copy(r.back ? A : BERTH); ship.shut(false); state.flights++; state.phase = ''; }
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
        text(g, tram.at === 'town' ? 'E — ехать в город' : 'E — ехать в поселение', 24, 112, 46, INK.attention, {weight: 600});
        text(g, tram.at === 'town' ? '10 км · у края города пересадка на корабль в столицу' : '10 км · завод, док, мэрия', 24, 158, 24, INK.dim);
      }
    });
    ship.panel.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      text(g, 'ЧЕЛНОК · ГОРОД — СТОЛИЦА', 24, 46, 30, INK.calm, {weight: 600});
      if (ship.run) {
        const v = ship.v;
        text(g, state.phase.toUpperCase(), 24, 112, 46, state.phase === 'торможение' ? INK.attention : INK.ok, {weight: 600});
        text(g, v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} км/с` : `${Math.round(v)} м/с`, 24, 190, 72, INK.text, {weight: 600});
        text(g, `высота ${km(ship.pos.y)} · до ${ship.run.back ? 'узла у города' : 'причала в столице'} ${km(ship.run.left ?? 0)}`, 24, 238, 26, INK.dim);
        const k = Math.min(1, ship.v / V_SHIP);
        g.fillStyle = 'rgba(143,211,224,0.14)'; g.fillRect(440, 150, 310, 22); g.fillStyle = INK.calm; g.fillRect(440, 150, 310 * k, 22);
        text(g, 'до 25 км/с', 440, 198, 20, INK.dim);
      } else {
        text(g, ship.at === 'city' ? 'E — лететь в столицу' : 'E — лететь в город', 24, 120, 50, INK.attention, {weight: 600});
        text(g, '400 км · взлёт, разгон до 25 км/с, торможение, посадка', 24, 170, 24, INK.dim);
        text(g, ship.at === 'city' ? 'причал: башня с хабом, 560 м над нулевым уровнем' : 'причал: пересадочный узел у края города', 24, 206, 24, INK.dim);
      }
    });
    screen.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      text(g, 'ХАБ 1207 · «КВАРТИРА»', 20, 40, 26, INK.calm, {weight: 600});
      text(g, 'Здесь начинается «Первый день».', 20, 84, 22, INK.text);
      text(g, 'На этом стенде комната — копия по размерам.', 20, 114, 18, INK.dim);
      text(g, ui.day1 ? 'E — открыть «Первый день»' : 'Сама комната — на странице «Первый день»', 20, 170, ui.day1 ? 26 : 20, INK.attention, {weight: 600});
      text(g, 'шов стенда, не решение игры', 20, 206, 18, INK.dim);
    });
  }
  let tPaint = -1e9;
  function tick({dt, pace, now}) {
    const step = dt * pace;
    moveTram(step); moveShip(step);
    tram.sync(); ship.sync();
    for (const m of ship.jets) m.visible = !!ship.run;
    far.position.x = Math.round(camera.position.x / 4000) * 4000; far.position.z = Math.round(camera.position.z / 4000) * 4000;
    if (now - tPaint > (tram.run || ship.run ? 120 : 900)) { paint(); tPaint = now; }
  }
  function label(u, near, P) {
    if (u.kind === 'info') return u.text;
    if (u.kind === 'habscreen') return near ? (ui.day1 ? 'Экран хаба: E — открыть «Первый день» (шов стенда)' : 'Экран хаба · настоящая комната — на странице «Первый день»') : 'Экран хаба';
    const c = u.car === 'tram' ? tram : ship;
    if (c.run) return c === tram ? `В пути: ${Math.round(tram.v * 3.6)} км/ч` : `В полёте: ${state.phase}`;
    if (P.car !== c) return c === tram ? 'Трамвай в город — войдите в вагон' : 'Челнок в столицу — войдите';
    if (!near) return 'Пульт — подойдите ближе';
    return c === tram ? (c.at === 'town' ? 'E — ехать в город' : 'E — ехать в поселение') : (c.at === 'city' ? 'E — лететь в столицу' : 'E — лететь в город');
  }
  function use(u, P) {
    if (u.kind === 'habscreen') { state.seam++; return ui.day1 ? (ui.open('day1.html?step=hab'), 'Открываю «Первый день».') : 'Настоящая комната — на странице «Первый день»; в этой сборке её нет.'; }
    if (u.kind === 'jpanel') return go(u.car === 'tram' ? tram : ship, P);
    return '';
  }
  // Bench only (?place=): where the body starts, with the tram and the ship moved to match
  function place(name) {
    if (name === 'stop') return {x: TX + 2.6, y: 0, z: STOP.town, yaw: Math.PI / 2};
    if (name === 'tram') return {x: TX, y: 0.3, z: STOP.town + 6, yaw: Math.PI};
    if (!['city', 'ship', 'capital', 'room'].includes(name)) return null;
    tram.pos.set(TX, 0, STOP.city); tram.at = 'city';
    if (name === 'city') return {x: TX + 2.6, y: 0, z: STOP.city, yaw: -Math.PI / 2};
    if (name === 'ship') return {x: HUB.pad.x, y: 0.4, z: HUB.pad.z + 4, yaw: Math.PI};
    ship.pos.copy(BERTH); ship.at = 'capital';
    if (name === 'capital') return {x: BERTH.x - 7, y: H.y, z: BERTH.z + 2, yaw: Math.PI * 0.75};
    return {x: H.x - ROOM.start.x, y: H.y, z: H.z - ROOM.start.z, yaw: Math.PI};
  }
  tram.sync(); ship.sync(); paint();
  return {cars: [tram, ship], tram, ship, tick, pick, label, use, go, place, state, STOP, HUB, H, PAD, ROOM, BERTH, FLIGHT, capG, tramLeg,
    hab: (x, y, z) => new V3(H.x - x, H.y + y, H.z - z)};
}
