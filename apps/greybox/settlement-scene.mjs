// The settlement outside the shop gate, for the manager bench (Misha's slice, a proposal). The shop is
// one hall of a works; an avenue runs south from its gate to a city, 16 km away on the horizon. Beyond the
// city, 400 km on, is the capital: the megacity of «Первый день», where the governor sits; from here only
// the thread of its lift to the station shows. Along the avenue stand the nodes the mayor runs, at real
// scale and huge, in the format of Hangar T-3: the labour exchange, the clinic, the town hall (four storeys
// with the mayor's office on its roof and a glass lift; a tower of 150 m until 17.12.2026), the dock (a hall with a fleet transport inside)
// and the housing blocks the shifts walk home to.
//
// `manager-scene.mjs` builds the shop and calls this for everything outside it. Frame: metres, y up,
// +z south; the shop gate is at (0, 0, 12).
//
// The dock's transport is the daily cargo ship: it lifts off through the roof at 06:00 and the next one
// comes down at 16:00. The trucks and the loader between the shop and the dock are in `works-scene.mjs`;
// the tram to the city, the ship to the capital and the capital itself, in `journey-scene.mjs`; the tram of the
// settlement along the avenue and the cart, in `transit-scene.mjs`.
//
// Greybox simplifications, marked: the nodes are numbers of the stand-in model, drawn as buildings;
// only the dock and the mayor's office have an inside; the city is a silhouette of plain towers; the sun
// keeps to the south so the city is lit from behind all day; the cargo ship flies in bench seconds, not in
// game hours, so that a lift-off can be watched.

// A skyline: towers as boxes in the frame of `parent`, tinted into the haze of the hour by their distance
// from the eyes (`tint`), so the same towers stand as a far silhouette and as a city you have come to.
export function skyline(THREE, parent, {tiers, glows, tops}) {
  const unit = new THREE.BoxGeometry(1, 1, 1), t = new THREE.Object3D();
  const inst = (list, mat) => {
    const im = new THREE.InstancedMesh(unit, mat, list.length);
    list.forEach(([x1, y1, z1, x2, y2, z2], i) => {
      t.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); t.scale.set(x2 - x1, y2 - y1, z2 - z1); t.updateMatrix();
      im.setMatrixAt(i, t.matrix); im.setColorAt(i, new THREE.Color(1, 1, 1));
    });
    im.frustumCulled = false; parent.add(im);
    return im;
  };
  const city = inst(tiers.map(t => [t.x - t.w / 2, t.y0, t.z - t.d / 2, t.x + t.w / 2, t.y1, t.z + t.d / 2]), new THREE.MeshBasicMaterial({color: 0xffffff, fog: false}));
  const lights = inst(glows.map(g => [g.x - g.w / 2, g.y0, g.z - 1.5, g.x + g.w / 2, g.y1, g.z + 1.5]), new THREE.MeshBasicMaterial({color: 0xffffff, fog: false}));
  const beacons = inst(tops.map(t => [t.x - 16, t.y, t.z - 16, t.x + 16, t.y + 30, t.z + 16]), new THREE.MeshBasicMaterial({color: 0xff4030, fog: false}));
  const tmp = new THREE.Color(), glowC = new THREE.Color();
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  return {city, lights, beacons, tiers,
    // litC: the tone of a lit wall at this hour; hor: the haze; lit: 0 by day .. 1 by night; (cx, cz): the eyes in the frame of `parent`
    tint(litC, hor, lit, cx, cz) {
      tiers.forEach((t, n) => {
        const dist = Math.hypot(t.x - cx, t.z - cz), top = (t.y0 + t.y1) / 2;
        const haze = Math.min(0.92, smooth(dist / 9000) * (0.36 + 0.24 * (1 - smooth((top - 200) / 1600))) + 0.36 * Math.max(0, Math.min(1, (dist - 10800) / 17500)));
        city.setColorAt(n, tmp.copy(litC).lerp(hor, haze));
      });
      city.instanceColor.needsUpdate = true;
      glows.forEach((g, n) => lights.setColorAt(n, tmp.copy(litC).lerp(hor, 0.62 * smooth(Math.hypot(g.x - cx, g.z - cz) / 9000)).lerp(glowC.set(g.c), lit)));
      lights.instanceColor.needsUpdate = true;
    }};
}
// Towers scattered over a field, for a skyline. `face`: the side the lit windows are on (−1: north, 1: south, 0: both).
export function scatter(rnd, n, {x0, x1, z0, z1, hMax, face = -1}, tiers = [], glows = []) {
  for (let i = 0; i < n; i++) {
    const x = x0 + (rnd() + rnd() + rnd()) / 3 * (x1 - x0), z = z0 + rnd() * (z1 - z0), mid = Math.max(0, 1 - Math.abs(x - (x0 + x1) / 2) / ((x1 - x0) * 0.6));
    const w = 130 + rnd() * 330, d = w * (0.7 + rnd() * 0.5), h = 160 + rnd() * rnd() * hMax * (0.35 + mid);
    tiers.push({x, z, w, d, y0: 0, y1: h});
    if (rnd() < 0.2) tiers.push({x, z, w: w * 0.5, d: w * 0.5, y0: h, y1: h * 1.3});
    const k = 1 + Math.floor(rnd() * 3);
    for (let j = 0; j < k; j++) {
      const gy = 30 + rnd() * (h - 60), c = rnd(), side = face || (j % 2 ? 1 : -1);
      glows.push({x: x + (rnd() - 0.5) * w * 0.5, z: z + side * (d / 2 + 1.5), w: w * (0.2 + rnd() * 0.4), y0: gy, y1: gy + 10 + rnd() * 34, c: c < 0.7 ? 0xffc27a : c < 0.9 ? 0xbfe3f2 : 0x3e8c96});
    }
  }
  return {tiers, glows};
}

export function buildSettlement({THREE, scene, solids, floors, blockers, panel, text, INK, camera, makeCanvas}) {
  const V3 = THREE.Vector3;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const lam = c => { const m = new THREE.MeshLambertMaterial({color: c}); m.userData.base = new THREE.Color(c); return m; };
  // The sun on the outside surfaces only: a term in their shader, so the halls keep their lamp light.
  const sunU = {uSunDir: {value: new V3(0, 1, 0)}, uSunK: {value: 0}, uSkyK: {value: 1}};
  const sunlit = m => {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, sunU);
      sh.fragmentShader = 'uniform vec3 uSunDir;\nuniform float uSunK;\nuniform float uSkyK;\n' + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n\tdiffuseColor.rgb *= uSkyK + uSunK * max(dot(normal, uSunDir), 0.0);')
        // At the far edge of flat ground a sample can lie past the vanishing line of its plane; the depth
        // carried there is nonsense and the pixel shows through walls as a line at the horizon. Drop it.
        .replace('#include <logdepthbuf_fragment>', '#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )\n\tif ( vFragDepth < 1.0 ) discard;\n#endif\n#include <logdepthbuf_fragment>');
    };
    return m;
  };
  const glow = c => { const m = new THREE.MeshBasicMaterial({color: c, fog: false}); m.userData.base = new THREE.Color(c); return m; };
  // outside surfaces: the day dims and tints them (`setDay`); inside ones keep their lamp light
  const OUT = {
    ground: lam(0x7d7568), road: lam(0x464b52), plaza: lam(0x6f747a), wall: lam(0x7f8b97), wallDark: lam(0x525d68),
    tower: lam(0xd3d9de), home: lam(0xdfe3e5), steel: lam(0x56616c), block: lam(0xa4a9ae), fence: lam(0x666b72),
    tram: lam(0xc9ced2), accent: lam(0xe0783a), pane: lam(0x6a8aa1),
    teal: lam(0x2f9e95), amber: lam(0xe0b43a), violet: lam(0x7068c8), solar: lam(0x1e2b45),
    land: lam(0x7a8060), leaf: lam(0x6f8f4e), pine: lam(0x45654a), bark: lam(0x5e5044), lawn: lam(0x74845a), meadow: lam(0x7f8a5c),
  };
  Object.values(OUT).forEach(sunlit);
  // the glass of the porches, the terrace rails and the glasshouses on the roofs (17.12.2026): tinted, half seen through
  for (const [k, c, o] of [['rail', 0x9cc9d3, 0.32], ['hothouse', 0xc2e8cf, 0.38]]) {
    const m = lam(c); m.transparent = true; m.opacity = o; m.depthWrite = false; sunlit(m); OUT[k] = m;
  }
  const IN = {
    floor: lam(0x8d9296), wall: lam(0x6f7a86), hull: lam(0xc4cacf), hullDark: lam(0x858e97), accent: lam(0xe0783a), steel: lam(0x56616c),
    truss: lam(0x4a545e), office: lam(0x2b333c), table: lam(0x232a31), crate: lam(0xb8c7d3), vest: lam(0xc9d23a), legs: lam(0x2a2f36), skin: lam(0xc9a487),
  };
  const line = new THREE.MeshLambertMaterial({color: 0xd8b23a, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4});
  line.userData.base = new THREE.Color(0xd8b23a); sunlit(line);
  const NIGHT = {lamp: glow(0xffe2b8), win: glow(0xffffff), cool: glow(0xbfe3f2), red: glow(0xff4030)};   // lit by night, dark by day
  const lampIn = new THREE.MeshBasicMaterial({color: 0xfff3dc});
  const glass = new THREE.MeshBasicMaterial({color: 0x8fd3e0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide});

  function ob(x1, y1, z1, x2, y2, z2, mat, o = {}) {
    const m = new THREE.Mesh(unit, mat);
    m.scale.set(x2 - x1, y2 - y1, z2 - z1);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    scene.add(m);
    if (o.solid !== false) solids.push({x1, x2, y1, y2, z1, z2});
    if (o.block !== false) blockers.push(m);
    return m;
  }
  const deco = (x1, y1, z1, x2, y2, z2, mat) => ob(x1, y1, z1, x2, y2, z2, mat, {solid: false, block: false});
  const wall = (x1, y1, z1, x2, y2, z2) => solids.push({x1, x2, y1, y2, z1, z2});   // a wall you do not see
  // A thin wall with holes in it, for a building you walk into. Axis 'z': the wall runs along z from a to b and is
  // thin in x (c1..c2); axis 'x': it runs along x and is thin in z. `holes` is a list of {a1, a2, y1, y2} along the
  // wall (a door, a gate, a window); `o` as for `ob` (`{solid: false}` for a skin the body does not meet).
  function holed(axis, c1, c2, a, b, y1, y2, mat, holes = [], o = {}) {
    const us = [a, b, ...holes.flatMap(h => [h.a1, h.a2])].filter(v => v >= a - 1e-9 && v <= b + 1e-9).sort((p, q) => p - q);
    for (let i = 0; i + 1 < us.length; i++) {
      const ua = us[i], ub = us[i + 1];
      if (ub - ua < 1e-6) continue;
      const col = holes.filter(h => h.a1 <= ua + 1e-6 && h.a2 >= ub - 1e-6);
      const ys = [y1, y2, ...col.flatMap(h => [h.y1, h.y2])].filter(v => v >= y1 && v <= y2).sort((p, q) => p - q);
      for (let j = 0; j + 1 < ys.length; j++) {
        const ya = ys[j], yb = ys[j + 1];
        if (yb - ya < 1e-6 || col.some(h => h.y1 <= ya + 1e-6 && h.y2 >= yb - 1e-6)) continue;
        if (axis === 'z') ob(c1, ya, ua, c2, yb, ub, mat, o); else ob(ua, ya, c1, ub, yb, c2, mat, o);
      }
    }
  }
  // the same with doorways only: `open` is a list of [from, to] along the wall, each open from the floor up to `door` metres
  const wallRun = (axis, c1, c2, a, b, y1, y2, mat, open = [], door = 2.2) => holed(axis, c1, c2, a, b, y1, y2, mat, open.map(([a1, a2]) => ({a1, a2, y1, y2: y1 + door})));
  function many(list, mat, colors) {
    const im = new THREE.InstancedMesh(unit, mat, list.length);
    const t = new THREE.Object3D();
    list.forEach(([x1, y1, z1, x2, y2, z2], i) => {
      t.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      t.scale.set(x2 - x1, y2 - y1, z2 - z1);
      t.updateMatrix();
      im.setMatrixAt(i, t.matrix);
      if (colors) im.setColorAt(i, colors[i]);
    });
    im.frustumCulled = false;
    scene.add(im);
    return im;
  }
  // text on a wall: `face` is the side the reader stands on
  const FACE = {s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2};
  function plate(w, h, px, x, y, z, face) {
    const p = panel(THREE, w, h, px, {depthTest: true, order: 2});
    p.mesh.position.set(x, y, z); p.mesh.rotation.y = FACE[face];
    scene.add(p.mesh);
    return p;
  }
  function sign(t, w, h, x, y, z, face, color = INK.text) {
    const p = plate(w, h, 128, x, y, z, face);
    p.paint((g, W, H) => { g.fillStyle = 'rgba(11,17,23,0.92)'; g.fillRect(0, 0, W, H); text(g, t, W / 2, H * 0.68, Math.min(H * 0.6, (W - 30) / (t.length * 0.58)), color, {align: 'center', weight: 600}); });
    return p;
  }
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---------- the plan ----------
  const B = {
    works: {x1: -96, x2: 66, z1: -44, z2: 12.3, h: 30},
    // (17.12.2026, Миша: «давай» to a town hall of four to six storeys and a labour exchange and a clinic of the size of a
    // settlement of 300; until then 150 m, 50 × 26 × 18 m and 32 × 20 × 12 m. Their doors stay where they were.)
    pool: {x1: -48, x2: -22, z1: 48, z2: 70, h: 8},
    hall: {x1: -58, x2: -22, z1: 86, z2: 122, h: 14.4},
    homeW1: {x1: -42, x2: -30, z1: 137, z2: 179, h: 13.4},   // (the three housing blocks were slabs of 96-120 m until 17.12.2026: see «housing»)
    homeW2: {x1: -42, x2: -30, z1: 191, z2: 233, h: 13.4},
    clinic: {x1: 22, x2: 42, z1: 45, z2: 67, h: 8},
    dock: {x1: 22, x2: 172, z1: 80, z2: 190, h: 48},
    homeE: {x1: 26, x2: 38, z1: 206, z2: 242, h: 13.4},
  };
  const EDGE = {x1: -100, x2: 180, z2: 250};
  const CITY = {z: 16000};
  // The capital is the megacity of «Первый день». Its frame (x east, z north out of the hab's window) stands
  // in this one turned half a circle: a point (x, y, z) of «Первый день» is at (CAP.x − x, CAP.y + y, CAP.z − z)
  // here. CAP.y lifts its zero level (240 m under its origin) to this ground. The lift of the capital is then
  // due south of the avenue, 388 km away; the hab the day starts in, 412 km away and 560 m up.
  const CAP = {x: 3000, y: 240, z: 410000};
  const toCap = (x, y, z) => new V3(CAP.x - x, CAP.y + y, CAP.z - z);

  // ---------- the ground, the plaza, the avenue ----------
  // The ground is a sheet cut into cells: one face tens of kilometres wide cannot keep a road 4 cm above
  // it apart in depth. Near the settlement the cells are 250 m; round them a second sheet, 30 cm lower,
  // in cells of 2 km, out to 12 km, where the haze has taken the ground anyway.
  function sheet(x1, z1, x2, z2, y, mat, nx, nz) {
    const g = new THREE.PlaneGeometry(x2 - x1, z2 - z1, nx, nz); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.frustumCulled = false; scene.add(m);
    return m;
  }
  sheet(-1000, -750, 1000, 2000, -0.06, OUT.ground, 8, 11);
  sheet(-12000, -12000, 12000, 14000, -0.36, OUT.land, 12, 13);   // (soil until 17.12.2026; now the land round the meadows)
  sheet(-14, 40, 14, 2000, -0.02, OUT.road, 1, 8);
  sheet(-14, 2000, 14, CITY.z - 5400, 0, OUT.road, 1, 9);
  deco(B.works.x1, -0.06, 12.3, B.works.x2, -0.02, 40, OUT.plaza);
  let pools = null;
  {
    const dash = [], post = [], head = [];
    for (let z = 44; z < 1500; z += 10) dash.push([-0.15, -0.02, z, 0.15, -0.012, z + 4]);
    dash.push([-13.6, -0.02, 40, -13.3, -0.012, 1500], [13.3, -0.02, 40, 13.6, -0.012, 1500]);
    many(dash, line);
    for (let z = 44; z < 1500; z += 30) for (const x of [-15.5, 15.5]) {
      post.push([x - 0.15, 0, z - 0.15, x + 0.15, 9, z + 0.15]);
      head.push([x - (x < 0 ? 0 : 2.2), 8.8, z - 0.3, x + (x < 0 ? 2.2 : 0), 9, z + 0.3]);
    }
    many(post, OUT.steel); many(head, NIGHT.lamp);
    // a pool of light on the road under each lamp, by night
    const cv = makeCanvas(64, 64), g2 = cv.getContext('2d');
    g2.fillStyle = 'rgba(255,214,160,0.07)';
    for (let r = 31; r > 0; r -= 2) { g2.beginPath(); g2.arc(32, 32, r, 0, Math.PI * 2); g2.fill(); }
    const disc = new THREE.PlaneGeometry(1, 1); disc.rotateX(-Math.PI / 2);
    pools = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv), color: 0x000000, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false}), post.length);
    const t = new THREE.Object3D();
    post.forEach(([x1, , z1], i) => { const x = x1 + 0.15; t.position.set(x + (x < 0 ? 3 : -3), 0.01, z1 + 0.15); t.scale.set(15, 1, 15); t.updateMatrix(); pools.setMatrixAt(i, t.matrix); });
    pools.frustumCulled = false; scene.add(pools);
  }
  // the edges of the bench: low walls you see, and walls over them you do not
  for (const [x1, z1, x2, z2] of [[EDGE.x1 - 0.6, 12.3, EDGE.x1, EDGE.z2], [EDGE.x2, 12.3, EDGE.x2 + 0.6, EDGE.z2], [EDGE.x1, EDGE.z2, -14, EDGE.z2 + 0.6], [14, EDGE.z2, EDGE.x2, EDGE.z2 + 0.6]]) {
    deco(x1, 0, z1, x2, 1.2, z2, OUT.fence); wall(x1, 0, z1, x2, 400, z2);
  }
  // the road goes on to the city: the tram and the trucks pass, a body on foot does not (the bench is not built there)
  for (const x of [-2.5, 2.5]) ob(x, 0, EDGE.z2, x + 3, 1.1, EDGE.z2 + 1.2, OUT.block);
  wall(-14, 0, EDGE.z2 + 1.2, 14, 400, EDGE.z2 + 1.4);
  for (const x of [-14.2, 13.8]) deco(x, 0, EDGE.z2 + 0.3, x + 0.4, 7, EDGE.z2 + 0.7, OUT.steel);
  deco(-14.2, 6.9, EDGE.z2 + 0.3, 14.2, 7.2, EDGE.z2 + 0.7, OUT.steel);
  sign('ПЕШКОМ ДАЛЬШЕ ХОДА НЕТ · В ГОРОД ИДЁТ ТРАМВАЙ, 10 КМ', 20, 1.2, 0, 6.2, EDGE.z2 + 0.28, 'n', INK.attention);
  wall(EDGE.x1 - 0.6, 0, 11, B.works.x1, 400, 12.3); wall(B.works.x2, 0, 11, EDGE.x2 + 0.6, 400, 12.3);

  // ---------- the works: the shop is hall 1 of a long building ----------
  const CARGO = {x1: 5.6, x2: 8.4, h: 3.8};
  {
    const w = B.works;
    ob(w.x1, 0, w.z1, -15.3, w.h, w.z2, OUT.wall);
    ob(15.3, 0, w.z1, w.x2, w.h, w.z2, OUT.wall);
    deco(-15.3, 9.2, -12.3, 15.3, w.h, w.z2, OUT.wall);
    deco(-15.3, 0, w.z1, 15.3, w.h, -12.3, OUT.wall);
    const rib = [];
    for (let x = w.x1; x <= w.x2; x += 13.5) rib.push([x - 0.5, 0, w.z2, x + 0.5, w.h, w.z2 + 0.6]);
    many(rib, OUT.wallDark);
    deco(w.x1, w.h, w.z1, w.x2, w.h + 1.2, w.z2 + 0.6, OUT.wallDark);
    deco(-15.3, 0, w.z2, -1.6, 9.2, w.z2 + 0.2, OUT.wall); deco(-1.6, 3, w.z2, 1.6, 9.2, w.z2 + 0.2, OUT.wall);
    // the cargo gate east of the people's gate: the loader passes here
    deco(1.6, 0, w.z2, CARGO.x1, 9.2, w.z2 + 0.2, OUT.wall); deco(CARGO.x2, 0, w.z2, 15.3, 9.2, w.z2 + 0.2, OUT.wall); deco(CARGO.x1, CARGO.h, w.z2, CARGO.x2, 9.2, w.z2 + 0.2, OUT.wall);
    sign('ГРУЗОВЫЕ ВОРОТА', 2.6, 0.5, (CARGO.x1 + CARGO.x2) / 2, CARGO.h + 0.45, w.z2 + 0.26, 's', INK.dim);
    sign('СБОРОЧНЫЙ ЗАВОД · ЦЕХ 1', 22, 2.6, 0, 6.2, w.z2 + 0.28, 's');
    deco(-2.4, 3.2, w.z2, 2.4, 3.5, w.z2 + 0.5, NIGHT.lamp);
    for (const [x, n] of [[-67, 4], [-40, 3], [41, 2]]) {   // the other halls are shut: not built on the bench
      deco(x - 6, 0, w.z2, x + 6, 8, w.z2 + 0.15, OUT.wallDark);
      sign(`ЦЕХ ${n}`, 6, 1.4, x, 9.4, w.z2 + 0.1, 's', INK.dim);
    }
  }

  // the lit windows, the ribbons of glass, the solar panels and the ways to the entrances of the buildings below
  const windows = [], wcol = [], ribbons = [], solar = [], ways = [];
  const litBands = [];   // the lit windows on the ribbons of glass: shown by night only (by day the glass is seen)
  const WARM = new THREE.Color(0xffc27a), COOL = new THREE.Color(0xbfe3f2);

  // ---------- small nodes: the labour exchange and the clinic ----------
  const boards = {};
  function node(k, b, name, face, color, tint) {
    ob(b.x1, 0, b.z1, b.x2, b.h, b.z2, OUT.home);
    deco(b.x1 - 0.3, b.h, b.z1 - 0.3, b.x2 + 0.3, b.h + 0.8, b.z2 + 0.3, tint);
    const x = face === 'e' ? b.x2 + 0.08 : b.x1 - 0.08, zc = (b.z1 + b.z2) / 2, sx = face === 'e' ? 1 : -1;
    const off = Math.min(7.5, (b.z2 - b.z1) / 2 - 4.1) * sx;   // the board beside the door, inside the face
    // two storeys, a ribbon of glass each; on the face of the door the lower one goes round the door and the board,
    // the upper one round the name (and the clinic's cross)
    for (const f of ['n', 's', face === 'e' ? 'w' : 'e']) litFace(b, f, 1.0, 3.8, null, 2.2);
    litFace({...b, h: 4.1}, face, 1.0, 3.8, [Math.min(zc - 2.6, zc + off - 4.1), Math.max(zc + 2.6, zc + off + 4.1)], 2.2);
    litFace(b, face, 4.8, 3.8, k === 'clinic' ? [zc - 7, b.z2] : [zc - 7, zc + 7], 2.2);
    deco(x - 0.1, 0, zc - 2, x + 0.1, 3.2, zc + 2, OUT.wallDark);                    // the door
    deco(x - 0.1 + sx * 0.3, 3.3, zc - 2.4, x + 0.1 + sx * 0.3, 3.5, zc + 2.4, NIGHT.lamp);
    sign(name, 13, 2, x, 6.2, zc, face, color);
    boards[k] = plate(7.5, 2, 200, x, 2.3, zc + off, face);
    return {x: x + sx * 1.2, z: zc};
  }
  const DOOR = {};
  DOOR.pool = node('pool', B.pool, 'БИРЖА ТРУДА', 'e', undefined, OUT.amber);
  DOOR.clinic = node('clinic', B.clinic, 'МЕДПУНКТ', 'w', INK.ok, OUT.teal);
  deco(B.clinic.x1 - 0.2, 4.2, 64, B.clinic.x1 - 0.05, 7.2, 65, NIGHT.cool); deco(B.clinic.x1 - 0.2, 5.2, 63, B.clinic.x1 - 0.05, 6.2, 66, NIGHT.cool);   // the cross

  // ---------- housing: low blocks the shifts walk home to ----------
  // Миша, 17.12.2026: «сделай поменьше жилые блоки. То есть у нас где-то ориентировочно 50-100 человек будет в городе…
  // небольшой производственный населённый пункт. Ну, может быть, побольше, там 200-300, типа, с семьями». Until then the
  // three blocks were slabs of 96-120 m, homes for thousands. Now each is a block of four storeys of 3 m on a plinth,
  // 12 m deep, with an entrance (подъезд) every 14 m on the side of the avenue and three flats a landing: blocks 1 and 2
  // have three entrances (36 flats each), block 3 two (24), and block 4, the house of the three posts (`homes-scene.mjs`),
  // 16: some 110 flats, 250-300 people with the families. Greybox: no inside, the flats are not counted by the model.
  // Миша, the same day, later: «совковые многоэтажки — это немного кринжово… чтобы не было совкового вайба. У нас чисто
  // игра про какое-то будущее, типа освоение Солнечной системы». So a block is no longer a slab of panels with rows of
  // windows but a habitat of factory-made modules, as a freighter would bring them to a settlement of the colonies (a
  // proposal): a long body with round ends; three storeys, each with a ribbon of glass all round; a fourth set back
  // behind a terrace with a glass rail; at the terrace a band of the block's own colour, with a lit line under it by
  // night; solar panels, a glasshouse and a mast with a beacon on the roof; glass porches at the entrances. The
  // footprints, the entrances and the doors the people walk to are as before.
  const STOREY = 3, PLINTH = 0.9, ENTRY = 14, R = 6, INSET = 1.6;
  // the windows of a tall wall: a ribbon of glass a storey, lit in places by night (the town hall, the labour exchange
  // and the clinic; until 17.12.2026 rows of separate windows). `skip` [a1, a2]: a part of the wall left bare
  function litFace(b, face, y0 = 6, step = 3.6, skip = null, hh = 1.8) {
    const along = face === 'e' || face === 'w' ? [b.z1, b.z2] : [b.x1, b.x2];
    const at = (a1, a2, y1, y2, d) => face === 'e' ? [b.x2 + d, y1, a1, b.x2 + d + 0.06, y2, a2] : face === 'w' ? [b.x1 - d - 0.06, y1, a1, b.x1 - d, y2, a2]
      : face === 'n' ? [a1, y1, b.z1 - d - 0.06, a2, y2, b.z1 - d] : [a1, y1, b.z2 + d, a2, y2, b.z2 + d + 0.06];
    const parts = skip ? [[along[0] + 1, skip[0]], [skip[1], along[1] - 1]] : [[along[0] + 1, along[1] - 1]];
    for (let y = y0; y < b.h - 3; y += step) {
      for (const [p1, p2] of parts) if (p2 - p1 > 1) ribbons.push(at(p1, p2, y, y + hh, 0));
      for (let a = along[0] + 1.4; a + 3 < along[1] - 1; a += 4.4) {
        if (skip && a + 3 > skip[0] && a < skip[1]) continue;
        if (rnd() > 0.38) continue;
        windows.push(at(a, a + 3, y + 0.15, y + hh - 0.15, 0.06)); wcol.push(rnd() < 0.78 ? WARM : COOL);
      }
    }
  }
  // Pieces of one paint drawn as one mesh (the round ends, bands and porches of the houses): `put` a geometry moved into
  // place, `flush` merges them, one mesh a paint; the meshes of the paints in `block` stop the gaze, as a wall does. The
  // texture coordinates go along: the look of `gfx.mjs` draws the edges of a box face by them.
  function batch() {
    const by = new Map();
    const put = (mat, geo) => { const g = geo.index ? geo.toNonIndexed() : geo; if (!by.has(mat)) by.set(mat, []); by.get(mat).push(g); };
    const box = (mat, x1, y1, z1, x2, y2, z2) => { const g = new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1); g.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); put(mat, g); };
    function flush(block = []) {
      for (const [mat, list] of by) {
        const n = list.reduce((t, g) => t + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
        let o = 0;
        for (const g of list) {
          P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
          if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
          o += g.attributes.position.count;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        geo.computeBoundingSphere();
        const m = new THREE.Mesh(geo, mat); scene.add(m);
        if (block.includes(mat)) blockers.push(m);
      }
      by.clear();
    }
    return {put, box, flush};
  }
  // A stadium (a long body with half-round ends) put in the batch `bt`: along `axis` ('z': its centre line is x = c and it
  // runs from z a to b; 'x': z = c, from x a to b), `r` half its width, y1..y2. `mid: false` leaves out the straight part
  // (for a house with walls of its own there); `band: true` makes it a skin 6 cm thick, open at the top and the bottom,
  // with `gaps` [[u1, u2]] along the axis on the long side `side` (+1 or -1 across the axis).
  function hab(bt, mat, axis, c, a, b, r, y1, y2, {mid = true, band = false, gaps = [], side = 0} = {}) {
    const h = y2 - y1, ym = (y1 + y2) / 2, at = (u, v) => axis === 'z' ? [c + v, u] : [u, c + v];
    const box = (u1, u2, v1, v2) => {
      const [xa, za] = at(u1, v1), [xb, zb] = at(u2, v2);
      bt.box(mat, Math.min(xa, xb), y1, Math.min(za, zb), Math.max(xa, xb), y2, Math.max(za, zb));
    };
    if (mid && b > a) {
      if (!band) box(a, b, -r, r);
      else for (const sd of [-1, 1]) {
        let u = a;
        for (const [g1, g2] of (sd === side ? gaps : []).slice().sort((p, q) => p[0] - q[0])) { if (g1 > u) box(u, Math.min(g1, b), sd * r, sd * (r + 0.06)); u = Math.max(u, g2); }
        if (b > u) box(u, b, sd * r, sd * (r + 0.06));
      }
    }
    for (const [u, dir] of [[a, -1], [b, 1]]) {
      const rr = band ? r + 0.03 : r, start = axis === 'z' ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
      const g = new THREE.CylinderGeometry(rr, rr, h, 16, 1, band, start, Math.PI);
      const [x, z] = at(u, 0); g.translate(x, ym, z); bt.put(mat, g);
    }
  }
  // the same stadium for the body: the straight part, and each round end as five slices inside it
  function habSolid(axis, c, a, b, r, y1, y2, {mid = true} = {}) {
    const push = (u1, u2, v1, v2) => solids.push(axis === 'z' ? {x1: c + v1, x2: c + v2, y1, y2, z1: u1, z2: u2} : {x1: u1, x2: u2, y1, y2, z1: c + v1, z2: c + v2});
    if (mid && b > a) push(a, b, -r, r);
    for (let i = 0; i < 5; i++) {
      const w = r * Math.sqrt(1 - ((i + 0.5) / 5) ** 2), d1 = r * i / 5, d2 = r * (i + 1) / 5;
      push(b + d1, b + d2, -w, w); push(a - d2, a - d1, -w, w);
    }
  }
  // a glasshouse on a roof: a half-round vault of glass along `axis`, beds of green inside
  function glasshouse(bt, axis, c, a, b, r, y) {
    const g = new THREE.CylinderGeometry(r, r, b - a, 14, 1, false, Math.PI / 2, Math.PI);
    if (axis === 'z') { g.rotateX(Math.PI / 2); g.translate(c, y, (a + b) / 2); } else { g.rotateZ(Math.PI / 2); g.translate((a + b) / 2, y, c); }
    bt.put(OUT.hothouse, g);
    for (let u = a + 0.9; u < b - 0.9; u += 1.5) for (const v of [-r * 0.45, r * 0.45]) {
      const [x, z] = axis === 'z' ? [c + v, u] : [u, c + v];
      bt.box(OUT.leaf, x - 0.45, y, z - 0.5, x + 0.45, y + 0.6 + 0.3 * rnd(), z + 0.5);
    }
  }
  const HAB = batch();
  function home(k, b, n, face, tint) {
    const cx = (b.x1 + b.x2) / 2, a = b.z1 + R, e = b.z2 - R, sx = face === 'e' ? 1 : -1, x = cx + sx * (R + 0.08);
    const yT = PLINTH + 3 * STOREY, yR = b.h - 0.25;    // the terrace, and the roof of the fourth storey
    const m = Math.max(1, Math.round((b.z2 - b.z1) / ENTRY)), doors = Array.from({length: m}, (_, i) => a + (e - a) * (i + 0.5) / m);
    const atDoors = {side: sx, gaps: doors.map(d => [d - 1.9, d + 1.9])};
    habSolid('z', cx, a, e, R, 0, b.h);
    hab(HAB, OUT.home, 'z', cx, a, e, R, 0, yT);                                            // three storeys
    hab(HAB, OUT.wallDark, 'z', cx, a, e, R + 0.08, 0, PLINTH, {band: true, ...atDoors});   // the plinth
    hab(HAB, tint, 'z', cx, a, e, R + 0.12, yT, yT + 0.4);                                  // the terrace, its edge in the block's colour
    hab(HAB, NIGHT.cool, 'z', cx, a, e, R + 0.12, yT - 0.12, yT - 0.04, {band: true});      // a lit line under it
    hab(HAB, OUT.rail, 'z', cx, a, e, R - 0.08, yT + 0.4, yT + 1.4, {band: true});          // the glass rail
    hab(HAB, OUT.home, 'z', cx, a, e, R - INSET, yT + 0.4, yR);                             // the fourth storey, set back
    hab(HAB, OUT.wallDark, 'z', cx, a, e, R - INSET + 0.15, yR, b.h);                       // its roof
    // a ribbon of glass a storey, lit in places by night (none where the porches are)
    for (let st = 0; st < 4; st++) {
      const top = st === 3, rr = top ? R - INSET : R, y = top ? yT + 0.8 : PLINTH + 0.55 + st * STOREY, hh = top ? 2.1 : 1.9;
      hab(HAB, OUT.pane, 'z', cx, a, e, rr, y, y + hh, {band: true, ...(st === 0 ? atDoors : {})});
      for (const sd of [-1, 1]) for (let u = a + 0.6; u + 3 <= e - 0.4; u += 3.6) {
        if (st === 0 && sd === sx && doors.some(d => Math.abs(u + 1.5 - d) < 3.5)) continue;
        if (rnd() > 0.42) continue;
        const xa = cx + sd * (rr + 0.07), xb = cx + sd * (rr + 0.1);
        windows.push([Math.min(xa, xb), y + 0.1, u, Math.max(xa, xb), y + hh - 0.1, u + 3]); wcol.push(rnd() < 0.78 ? WARM : COOL);
      }
    }
    // the seams between the modules the block is put together from, on its long sides
    const nm = Math.round((e - a) / 7);
    for (let i = 1; i < nm; i++) for (const sd of [-1, 1]) {
      const u = a + (e - a) * i / nm, xa = cx + sd * R, xb = cx + sd * (R + 0.14);
      if (sd === sx && doors.some(d => Math.abs(u - d) < 2.2)) continue;
      HAB.box(OUT.wallDark, Math.min(xa, xb), PLINTH, u - 0.1, Math.max(xa, xb), yT, u + 0.1);
    }
    // the roof: a glasshouse on the north half, solar panels on the south one, a mast with a beacon over the south end
    const gl = (e - a) * 0.45;
    glasshouse(HAB, 'z', cx, a + 0.5, a + 0.5 + gl, 2.6, b.h);
    for (let z = a + 1.5 + gl; z + 1.8 < e + 1; z += 2.3) for (const dx of [-2.6, -0.85, 0.85, 2.6]) solar.push([cx + dx - 0.75, b.h + 0.5, z, cx + dx + 0.75, b.h + 0.58, z + 1.8]);
    deco(cx - 0.08, b.h, e + 2.4 - 0.08, cx + 0.08, b.h + 7, e + 2.4 + 0.08, OUT.steel);
    deco(cx - 0.22, b.h + 7, e + 2.4 - 0.22, cx + 0.22, b.h + 7.4, e + 2.4 + 0.22, NIGHT.red);
    // the porches: glass at the sides, open toward the avenue, a roof with an edge of the block's colour and a lit line
    for (const zc of doors) {
      const x0 = cx + sx * R, x1 = x0 + sx * 2.4, xa = Math.min(x0, x1), xb = Math.max(x0, x1), xf = Math.min(x1, x1 + sx * 0.1), xg = Math.max(x1, x1 + sx * 0.1);
      ways.push({x1: Math.min(x, sx * -18), x2: Math.max(x, sx * -18), z1: zc - 2.6, z2: zc + 2.6});
      HAB.box(OUT.home, xa, 2.9, zc - 1.7, xb, 3.15, zc + 1.7);
      HAB.box(tint, xf, 2.9, zc - 1.7, xg, 3.15, zc + 1.7);
      HAB.box(NIGHT.cool, xf, 2.84, zc - 1.7, xg, 2.9, zc + 1.7);
      HAB.box(NIGHT.lamp, Math.min(x0, x0 + sx * 1.6), 2.84, zc - 0.5, Math.max(x0, x0 + sx * 1.6), 2.9, zc + 0.5);
      for (const sd of [-1, 1]) { HAB.box(OUT.rail, xa, 0, zc + sd * 1.6 - 0.03, xb, 2.9, zc + sd * 1.6 + 0.03); wall(xa, 0, zc + sd * 1.6 - 0.05, xb, 2.9, zc + sd * 1.6 + 0.05); }
      deco(x - 0.1, 0, zc - 0.8, x + 0.1, 2.3, zc + 0.8, OUT.wallDark);                    // the door
    }
    const zm = doors[(m - 1) >> 1];
    sign(`ЖИЛОЙ БЛОК ${n}`, 6, 0.9, x + sx * 0.02, 4.1, zm, face, INK.dim);
    DOOR[k] = {x: x + sx * 1.2, z: zm};
  }
  home('homeW1', B.homeW1, 1, 'e', OUT.accent); home('homeW2', B.homeW2, 2, 'e', OUT.teal); home('homeE', B.homeE, 3, 'w', OUT.amber);
  HAB.flush([OUT.home]);
  many(solar, OUT.solar);

  // ---------- the town hall: four storeys, the mayor's office a glass pavilion on the roof, a glass lift on the avenue side ----------
  // (a tower of 150 m until 17.12.2026: see the plan above)
  const HT = B.hall.h, OFF = {x: -40, y: HT, z: 104, top: HT + 6};
  const L = {x1: -22, x2: -18.4, z1: 102, z2: 105.6, top: HT, y: 0, v: 0, target: 0};
  {
    const h = B.hall;
    ob(h.x1, 0, h.z1, h.x2, HT - 0.02, h.z2, OUT.tower);
    for (const [x, z] of [[h.x1, h.z1], [h.x1, h.z2], [h.x2, h.z1], [h.x2, h.z2]]) deco(x - 0.6, 0, z - 0.6, x + 0.6, HT - 0.02, z + 0.6, OUT.wallDark);   // the fins at the corners (17.12.2026)
    // a ribbon of glass a storey; on the avenue side none behind the name and the lift
    for (const f of ['n', 's', 'w']) litFace({...h, h: HT + 3}, f, 1.0, 3.6, null, 2.6);
    const eN = {x1: h.x1, x2: h.x2, z1: h.z1, z2: L.z1 - 1};
    litFace({...eN, h: 8}, 'e', 1.0, 3.6, null, 2.6); litFace({...eN, h: HT + 3}, 'e', 11.8, 3.6, null, 2.6);
    litFace({x1: h.x1, x2: h.x2, z1: L.z2 + 1, z2: h.z2, h: HT + 3}, 'e', 1.0, 3.6, null, 2.6);
    sign('МЭРИЯ', 12, 2.6, h.x2 + 0.08, 9.5, 94, 'e');
    // the office: a floor, glass on four sides, a roof, a crown with a beacon
    deco(h.x1, HT - 0.02, h.z1, h.x2, HT + 0.004, h.z2, IN.office);
    floors.push({x1: h.x1, x2: h.x2, z1: h.z1, z2: h.z2, h: () => HT});
    deco(h.x1 - 0.6, OFF.top, h.z1 - 0.6, h.x2 + 0.6, OFF.top + 1, h.z2 + 0.6, OUT.accent);
    deco(h.x1 + 10, OFF.top + 1, h.z1 + 10, h.x2 - 10, OFF.top + 3.5, h.z2 - 10, OUT.tower);              // the plant room
    deco(OFF.x - 0.25, OFF.top + 3.5, OFF.z - 0.25, OFF.x + 0.25, OFF.top + 14, OFF.z + 0.25, OUT.steel);   // the mast
    deco(OFF.x - 0.6, OFF.top + 14, OFF.z - 0.6, OFF.x + 0.6, OFF.top + 15.2, OFF.z + 0.6, NIGHT.red);
    const mull = [];
    for (const [x1, z1, x2, z2] of [[h.x1, h.z1, h.x2, h.z1], [h.x1, h.z2, h.x2, h.z2], [h.x1, h.z1, h.x1, h.z2], [h.x2, h.z1, h.x2, h.z2]]) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(36, 6), glass);
      g.position.set((x1 + x2) / 2, HT + 3, (z1 + z2) / 2); if (x1 === x2) g.rotation.y = Math.PI / 2;
      scene.add(g);
      for (let a = 0; a <= 36; a += 4) mull.push(x1 === x2 ? [x1 - 0.06, HT, z1 + a - 0.06, x1 + 0.06, OFF.top, z1 + a + 0.06] : [x1 + a - 0.06, HT, z1 - 0.06, x1 + a + 0.06, OFF.top, z1 + 0.06]);
      if (x1 === h.x2) { mull.push([x1 - 0.04, HT + 1, h.z1, x1 + 0.04, HT + 1.06, L.z1], [x1 - 0.04, HT + 1, L.z2, x1 + 0.04, HT + 1.06, h.z2]); wall(x1 - 0.1, HT, h.z1, x1 + 0.1, OFF.top, L.z1); wall(x1 - 0.1, HT, L.z2, x1 + 0.1, OFF.top, h.z2); }
      else { mull.push(x1 === x2 ? [x1 - 0.04, HT + 1, z1, x1 + 0.04, HT + 1.06, z2] : [x1, HT + 1, z1 - 0.04, x2, HT + 1.06, z1 + 0.04]); wall(x1 - 0.1, HT, z1 - 0.1, x2 + 0.1, OFF.top, z2 + 0.1); }
    }
    many(mull, IN.steel);
    for (const x of [-49, -31]) for (const z of [95, 113]) deco(x - 2, OFF.top - 0.12, z - 0.2, x + 2, OFF.top - 0.02, z + 0.2, lampIn);
    const l = new THREE.PointLight(0xffd9a8, 16, 34, 1.3); l.position.set(OFF.x, OFF.top - 0.6, OFF.z); scene.add(l);
    // the lift: a glass shaft on the east face
    deco(L.x2, 0, L.z1 - 0.2, L.x2 + 0.2, HT + 3, L.z1, OUT.steel); deco(L.x2, 0, L.z2, L.x2 + 0.2, HT + 3, L.z2 + 0.2, OUT.steel);
    wall(L.x1, 0, L.z1 - 0.2, L.x2 + 0.2, HT + 3, L.z1); wall(L.x1, 0, L.z2, L.x2 + 0.2, HT + 3, L.z2 + 0.2);
    floors.push({x1: L.x1, x2: L.x2, z1: L.z1, z2: L.z2, h: () => L.y});
  }
  const cab = new THREE.Group(); scene.add(cab);
  {
    const part = (x1, y1, z1, x2, y2, z2, mat) => { const m = new THREE.Mesh(unit, mat); m.scale.set(x2 - x1, y2 - y1, z2 - z1); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); cab.add(m); blockers.push(m); };
    part(L.x1, -0.15, L.z1, L.x2, 0, L.z2, IN.steel); part(L.x1, 2.6, L.z1, L.x2, 2.75, L.z2, IN.steel);
    for (const x of [L.x1 + 0.05, L.x2 - 0.05]) for (const z of [L.z1 + 0.05, L.z2 - 0.05]) part(x - 0.05, 0, z - 0.05, x + 0.05, 2.6, z + 0.05, IN.steel);
    part(L.x1 + 0.4, 2.5, L.z1 + 1.2, L.x2 - 0.4, 2.58, L.z2 - 1.2, lampIn);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), glass); g.rotation.y = Math.PI / 2; g.position.set(L.x2, 1.3, (L.z1 + L.z2) / 2); cab.add(g);
    for (const z of [L.z1, L.z2]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), glass); s.position.set((L.x1 + L.x2) / 2, 1.3, z); cab.add(s); }
  }
  const cabE = {x1: L.x2, x2: L.x2 + 0.1, z1: L.z1, z2: L.z2, y1: 0, y2: 0}, cabW = {x1: L.x1 - 0.1, x2: L.x1, z1: L.z1, z2: L.z2, y1: 0, y2: 0};
  const gate0 = {x1: L.x2, x2: L.x2 + 0.1, z1: L.z1, z2: L.z2, y1: 0, y2: 0}, gate1 = {x1: L.x1 - 0.1, x2: L.x1, z1: L.z1, z2: L.z2, y1: 0, y2: 0};
  solids.push(cabE, cabW, gate0, gate1);
  // three panels: in the cabin, at the street, in the office
  const liftPanels = {
    cab: panel(THREE, 0.42, 0.3, 150, {depthTest: true, order: 3}),
    call0: plate(0.42, 0.3, 150, L.x2 + 0.26, 1.35, L.z1 - 0.1, 'e'),
    call1: plate(0.42, 0.3, 150, L.x1 - 0.3, HT + 1.35, L.z1 - 0.5, 'w'),
  };
  liftPanels.cab.mesh.position.set((L.x1 + L.x2) / 2, 1.35, L.z1 + 0.06); cab.add(liftPanels.cab.mesh);
  deco(L.x2 + 0.2, 0, L.z1 - 0.2, L.x2 + 0.32, 1.6, L.z1, OUT.steel);
  deco(L.x1 - 0.36, HT, L.z1 - 0.6, L.x1 - 0.24, HT + 1.6, L.z1 - 0.4, IN.steel);
  for (const [id, p] of Object.entries(liftPanels)) p.mesh.userData = {kind: 'lift', id};
  let liftKey = '';
  function paintLift() {
    const moving = Math.abs(L.v) > 0.01, up = L.y > HT / 2;
    const key = `${moving}${up}${Math.round(L.y / 10)}`;
    if (key === liftKey) return;
    liftKey = key;
    for (const [id, p] of Object.entries(liftPanels)) p.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.94)'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
      text(g, 'ЛИФТ МЭРИИ', W / 2, 46, 30, INK.dim, {align: 'center', weight: 600});
      const t = moving ? `едет · ${Math.round(L.y)} м` : id === 'cab' ? (up ? '▼ улица' : '▲ кабинет мэра') : (id === 'call0') === !up ? 'кабина здесь' : 'вызвать';
      text(g, t, W / 2, 108, 34, moving ? INK.attention : INK.calm, {align: 'center', weight: 600});
    });
  }
  function useLift(id) {
    if (Math.abs(L.v) > 0.01) return 'Лифт едет.';
    const want = id === 'cab' ? (L.y > HT / 2 ? 0 : HT) : id === 'call0' ? 0 : HT;
    if (want === L.target && Math.abs(L.y - want) < 0.01) return id === 'cab' ? '' : 'Кабина уже здесь.';
    L.target = want;
    return want ? `Лифт идёт наверх: ${Math.round(HT)} м, около ${Math.round(HT / LIFT_V + 1)} секунд.` : 'Лифт идёт вниз.';
  }
  function liftLabel(id, near) {
    if (!near) return 'Лифт мэрии — подойдите ближе';
    if (Math.abs(L.v) > 0.01) return `Лифт едет · ${Math.round(L.y)} м`;
    if (id === 'cab') return L.y > HT / 2 ? 'Лифт: E — вниз, на улицу' : `Лифт: E — наверх, в кабинет мэра, ${Math.round(HT)} м`;
    return (id === 'call0') === (L.y < HT / 2) ? 'Лифт: кабина здесь, заходите' : 'Лифт: E — вызвать кабину';
  }
  function setLift(y) { L.y = L.target = y; L.v = 0; placeLift(); }
  function placeLift() {
    cab.position.y = L.y;
    const atBottom = L.y < 0.03, atTop = L.y > HT - 0.03, off = s => { s.y1 = s.y2 = -9; };
    if (atBottom) off(cabE); else { cabE.y1 = L.y; cabE.y2 = L.y + 2.6; }
    if (atTop) off(cabW); else { cabW.y1 = L.y; cabW.y2 = L.y + 2.6; }
    if (atBottom) off(gate0); else { gate0.y1 = 0; gate0.y2 = 2.6; }
    if (atTop) off(gate1); else { gate1.y1 = HT; gate1.y2 = HT + 2.6; }
    paintLift();
  }
  const LIFT_V = 1.2;   // metres a second: a lift of a low house (9 in the tower of 150 m until 17.12.2026)
  function moveLift(dt, P) {
    const d = L.target - L.y;
    if (Math.abs(d) < 1e-4 && !L.v) return;
    const riding = P.pos.x > L.x1 && P.pos.x < L.x2 && P.pos.z > L.z1 && P.pos.z < L.z2 && Math.abs(P.pos.y - L.y) < 0.7;
    const vmax = Math.min(LIFT_V, Math.sqrt(2 * 2.5 * Math.abs(d)) + 0.15);
    L.v = Math.sign(d) * Math.min(vmax, Math.abs(L.v) + 2.5 * dt);
    const step = L.v * dt;
    if (Math.abs(step) >= Math.abs(d)) { L.y = L.target; L.v = 0; } else L.y += step;
    if (riding) { P.pos.y = L.y; P.vy = 0; }
    placeLift();
  }

  // ---------- the dock: a hall of 150 × 110 m, 48 m high, a door of 60 × 32 m, a fleet transport inside ----------
  // The transport is the daily cargo ship. It lifts off through a hatch in the roof at 06:00 with what the
  // crews have loaded, and the next one comes down at 16:00. The ramp is the dock's own and stays.
  const dockState = {pile: [], carts: [], crews: [[], []], arrived: 0};
  const HATCH = {x1: 54, x2: 166, z1: 111, z2: 159};
  const ship = new THREE.Group(); scene.add(ship);
  const SHIP = {state: 'docked', u: 0, y: 0, z: 0, solids: [], flights: 0, landings: 0, leaves: [], jets: []};
  const rampGate = {x1: 59.6, x2: 60, z1: 128, z2: 142, y1: -9, y2: -9};
  solids.push(rampGate);
  const jet = new THREE.MeshBasicMaterial({color: 0x9fe8ff, fog: false});
  {
    const d = B.dock, T = 1.2, DZ = [105, 165], DH = 32, Hh = HATCH;
    deco(d.x1, -0.06, d.z1, d.x2, -0.015, d.z2, IN.floor);
    ob(d.x1, 0, d.z1, d.x2, d.h, d.z1 + T, OUT.wall); ob(d.x1, 0, d.z2 - T, d.x2, d.h, d.z2, OUT.wall); ob(d.x2 - T, 0, d.z1, d.x2, d.h, d.z2, OUT.wall);
    ob(d.x1, 0, d.z1, d.x1 + T, d.h, DZ[0], OUT.wall); ob(d.x1, 0, DZ[1], d.x1 + T, d.h, d.z2, OUT.wall);
    ob(d.x1, DH, DZ[0], d.x1 + T, d.h, DZ[1], OUT.wall);
    deco(d.x1 - 1.4, DH - 1.6, DZ[0], d.x1, DH, DZ[1], OUT.steel);                 // the door, rolled up into a drum
    // the roof, with a hatch over the berth: two leaves slide apart for the ship
    deco(d.x1, d.h, d.z1, d.x2, d.h + 1.5, Hh.z1, OUT.wallDark); deco(d.x1, d.h, Hh.z2, d.x2, d.h + 1.5, d.z2, OUT.wallDark);
    deco(d.x1, d.h, Hh.z1, Hh.x1, d.h + 1.5, Hh.z2, OUT.wallDark); deco(Hh.x2, d.h, Hh.z1, d.x2, d.h + 1.5, Hh.z2, OUT.wallDark);
    const mid = (Hh.z1 + Hh.z2) / 2;
    SHIP.leaves = [[Hh.z1, mid, -1], [mid, Hh.z2, 1]].map(([z1, z2, dir]) => { const m = deco(Hh.x1 - 1, d.h + 1.5, z1, Hh.x2 + 1, d.h + 2.1, z2, OUT.steel); m.userData = {z0: m.position.z, dir}; return m; });
    deco(d.x1 + T, 0, d.z1 + T, d.x2 - T, d.h - 4.4, d.z1 + T + 0.1, IN.wall); deco(d.x1 + T, 0, d.z2 - T - 0.1, d.x2 - T, d.h - 4.4, d.z2 - T, IN.wall);
    deco(d.x2 - T - 0.1, 0, d.z1 + T, d.x2 - T, d.h - 4.4, d.z2 - T, IN.wall);
    deco(d.x1 + T, 0, d.z1 + T, d.x1 + T + 0.1, d.h - 4.4, DZ[0], IN.wall); deco(d.x1 + T, 0, DZ[1], d.x1 + T + 0.1, d.h - 4.4, d.z2 - T, IN.wall); deco(d.x1 + T, DH, DZ[0], d.x1 + T + 0.1, d.h - 4.4, DZ[1], IN.wall);
    sign('ДОК · ПОГРУЗКА ФЛОТУ', 34, 4.4, d.x1 - 0.1, 39.5, 135, 'w');
    boards.dock = plate(11, 2.9, 220, d.x1 - 0.1, 3.4, 96, 'w');
    const truss = [], lamps = [], rib = [];
    for (let z = d.z1 + 10; z < d.z2; z += 10) {
      const open = z > Hh.z1 && z < Hh.z2;   // over the berth the trusses stop at the hatch
      for (const [xa, xb] of open ? [[d.x1 + T, Hh.x1], [Hh.x2, d.x2 - T]] : [[d.x1 + T, d.x2 - T]]) truss.push([xa, d.h - 4, z - 0.25, xb, d.h - 3.5, z + 0.25], [xa, d.h - 0.6, z - 0.25, xb, d.h, z + 0.25]);
      for (let x = d.x1 + 4; x < d.x2; x += 6) if (!open || x < Hh.x1 - 0.2 || x > Hh.x2) truss.push([x, d.h - 3.5, z - 0.1, x + 0.2, d.h - 0.6, z + 0.1]);
      for (let x = d.x1 + 20; x < d.x2; x += 28) if (!open || x < Hh.x1 || x > Hh.x2) lamps.push([x - 1.6, d.h - 4.3, z - 0.4, x + 1.6, d.h - 4.1, z + 0.4]);
    }
    for (let z = d.z1; z <= d.z2; z += 11) rib.push([d.x1 - 0.7, 0, z - 0.5, d.x1, d.h, z + 0.5]);
    many(truss, IN.truss); many(lamps, lampIn); many(rib.filter(r => r[2] < DZ[0] - 1 || r[2] > DZ[1]), OUT.wallDark);
    const mark = [];
    const rect = (x1, z1, x2, z2, w = 0.3) => mark.push([x1, -0.015, z1, x2, -0.008, z1 + w], [x1, -0.015, z2 - w, x2, -0.008, z2], [x1, -0.015, z1, x1 + w, -0.008, z2], [x2 - w, -0.015, z1, x2, -0.008, z2]);
    rect(54, 113, 166, 157); rect(32, 126, 48, 144);
    many(mark, line);
    // the transport: 102 m long, on legs 6 m off the floor; its parts hang in `ship` and fly with it
    const part = (x1, y1, z1, x2, y2, z2, mat, solid = true) => {
      const m = new THREE.Mesh(unit, mat); m.scale.set(x2 - x1, y2 - y1, z2 - z1); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); ship.add(m);
      if (solid) { const s = {x1, x2, y1, y2, z1, z2, y0: y1, h: y2 - y1}; solids.push(s); SHIP.solids.push(s); blockers.push(m); }
      return m;
    };
    for (const h of [[60, 6, 121, 150, 22, 149], [150, 8, 126, 162, 20, 144], [118, 22, 129, 140, 27, 141]]) part(...h, IN.hull);
    part(132, 9, 113, 158, 17, 121, IN.hullDark); part(132, 9, 149, 158, 17, 157, IN.hullDark);
    part(158, 10, 114.5, 159, 16, 119.5, NIGHT.red, false); part(158, 10, 150.5, 159, 16, 155.5, NIGHT.red, false);
    part(59.9, 13.2, 120.9, 150.1, 14.4, 149.1, IN.accent, false);
    for (const x of [70, 105, 140]) for (const z of [124, 146]) part(x - 1, 0, z - 1, x + 1, 6, z + 1, IN.steel);
    part(59.9, 6, 128, 60, 13, 142, IN.hullDark, false);   // the hold is shut on the bench
    SHIP.jets = [80, 105, 130].map(x => part(x - 5, 5.2, 130, x + 5, 6, 140, jet, false));
    ship.add(sign('ТФ-7 · ТРАНСПОРТ ФЛОТА', 26, 2.6, 105, 17.4, 120.9, 'n', INK.dim).mesh);
    // the ramp to the hold is the dock's: it stays when the ship is away, with a bar across its top
    const ramp = new THREE.Mesh(unit, IN.hullDark);
    ramp.scale.set(17.1, 0.4, 14); ramp.position.set(52, 3, 135); ramp.rotation.z = Math.atan2(6, 16); scene.add(ramp);
    floors.push({x1: 44, x2: 60, z1: 128, z2: 142, h: x => Math.max(0, (x - 44) / 16 * 6)});
    SHIP.bar = deco(59.7, 6.9, 128, 59.9, 7.1, 142, IN.accent);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(unit, IN.crate);
      m.scale.set(0.9, 0.7, 0.9);
      m.position.set(33.5 + (i % 6) * 1.05, 0.35 + Math.floor(i / 24) * 0.72, 127.5 + (Math.floor(i / 6) % 4) * 1.05);
      m.visible = false; m.userData = {kind: 'dockpile'}; scene.add(m); dockState.pile.push(m);
    }
  }
  // The cargo ship keeps the clock: off at 06:00, the next one down at 16:00. The flight itself runs in
  // bench seconds: the hatch opens in 5, then up with 2 m/s² and, from the ninth second, south with 12 m/s².
  // A landing is the same film backwards. With the bench time at ×5 and more the ship is where the hour says.
  const FLY_S = 36, OPEN_S = 5;
  function moveShip(dt, pace, hour, snap) {
    const away = hour >= 6 && hour < 16;
    if (SHIP.state === 'docked' && away) { SHIP.state = 'leaving'; SHIP.u = 0; SHIP.flights++; dockState.arrived = 0; }
    else if (SHIP.state === 'away' && !away) { SHIP.state = 'arriving'; SHIP.u = FLY_S + OPEN_S; }
    if (snap && SHIP.state === 'leaving') SHIP.state = 'away';
    if (snap && SHIP.state === 'arriving') { SHIP.state = 'docked'; SHIP.landings++; }
    if (SHIP.state === 'leaving') { SHIP.u += dt * pace; if (SHIP.u >= FLY_S + OPEN_S) SHIP.state = 'away'; }
    if (SHIP.state === 'arriving') { SHIP.u -= dt * pace; if (SHIP.u <= 0) { SHIP.state = 'docked'; SHIP.landings++; } }
    const flying = SHIP.state === 'leaving' || SHIP.state === 'arriving', t = flying ? Math.max(0, SHIP.u - OPEN_S) : 0;
    SHIP.y = t * t; SHIP.z = t > 8 ? 6 * (t - 8) * (t - 8) : 0;
    ship.visible = SHIP.state !== 'away'; SHIP.g = ship;
    ship.position.set(0, SHIP.y, SHIP.z);
    const open = SHIP.state === 'docked' ? 0 : flying ? Math.min(1, SHIP.u / OPEN_S) : 1;
    for (const m of SHIP.leaves) m.position.z = m.userData.z0 + m.userData.dir * 24 * open;
    for (const m of SHIP.jets) m.visible = t > 0;
    const gone = SHIP.state === 'away' || SHIP.y > 60;
    for (const s of SHIP.solids) { s.y1 = gone ? -9 : s.y0 + SHIP.y; s.y2 = gone ? -9 : s.y1 + s.h; }
    const here = SHIP.state === 'docked';
    rampGate.y1 = here ? -9 : 6; rampGate.y2 = here ? -9 : 7.2; SHIP.bar.visible = !here;
  }
  // dockers: two crews of four at the pile; the second works only when the mayor hired it
  function docker(x, z, crew, i) {
    const g = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.82, 0.2), IN.legs); legs.position.y = 0.41; g.add(legs);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.36, 4, 10), IN.vest); torso.position.y = 1.18; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), IN.skin); head.position.y = 1.64; g.add(head);
    const arms = [-1, 1].map(sx => { const a = new THREE.Group(); a.position.set(sx * 0.25, 1.42, 0); g.add(a); const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), IN.vest); m.position.y = -0.27; a.add(m); return a; });
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(36.5 - x, 129 - z);
    g.userData = {kind: 'docker', crew}; g.traverse(o => { o.userData = g.userData; });
    scene.add(g);
    dockState.crews[crew].push({g, arms, phase: i * 1.7 + crew});
  }
  [[32, 126.2], [35.5, 125.6], [39, 126.2], [41.4, 129]].forEach(([x, z], i) => docker(x, z, 0, i));
  [[32, 132.6], [35.5, 133.2], [39, 132.6], [41.4, 131]].forEach(([x, z], i) => docker(x, z, 1, i));
  // what the truck brought lies by the ramp (`dockState.arrived`, counted by `works-scene.mjs`); the crews load it
  function moveDock(dt, pace, st) {
    dockState.pile.forEach((m, i) => { m.visible = i < dockState.arrived; });
    dockState.crews.forEach((crew, k) => crew.forEach(w => {
      w.g.visible = k === 0 || st.crew;
      w.phase += dt * 4 * Math.min(pace, 2);
      w.arms.forEach((a, i) => { a.rotation.x = -(0.7 + 0.35 * Math.sin(w.phase + i * 1.9)); });
    }));
  }

  // ---------- the sky, the sun, the city on the horizon and the thread of the capital's lift ----------
  const SKY_R = 900;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 48, 24), new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false}));
  sky.renderOrder = -300; sky.frustumCulled = false;
  sky.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(sky.geometry.attributes.position.count * 3), 3));
  scene.add(sky);
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(11, 16, 12), new THREE.MeshBasicMaterial({color: 0xfff1d0, fog: false, depthTest: false, depthWrite: false}));
  sunMesh.renderOrder = -290; scene.add(sunMesh);
  const stars = (() => {
    const p = [];
    for (let i = 0; i < 500; i++) { const a = rnd() * Math.PI * 2, e = Math.asin(0.04 + rnd() * 0.96); p.push(Math.cos(a) * Math.cos(e) * SKY_R * 0.98, Math.sin(e) * SKY_R * 0.98, Math.sin(a) * Math.cos(e) * SKY_R * 0.98); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({color: 0x000000, size: 1.6, sizeAttenuation: false, blending: THREE.AdditiveBlending, fog: false, depthTest: false, depthWrite: false}));
    m.renderOrder = -295; m.frustumCulled = false; scene.add(m);
    return m;
  })();
  scene.fog = new THREE.FogExp2(0x2e2a35, 0.00026);

  // The city on the horizon: plain towers, a row of slabs in front, one spire. It is a city of its own, not
  // the megacity of «Первый день»: that one is the capital, 400 km further. The tram runs to its near edge.
  const skylines = [];   // {sk, x, z, flip}: a skyline and where its frame stands
  {
    const {tiers, glows} = scatter(rnd, 360, {x0: -13500, x1: 13500, z0: CITY.z - 5200, z1: CITY.z + 10300, hMax: 1000});
    for (const [x, w, h] of [[-2600, 850, 520], [-1400, 780, 700], [200, 900, 460], [5600, 820, 640], [6800, 760, 420]]) tiers.push({x, z: CITY.z - 3800, w, d: 170, y0: 0, y1: h});
    let y = 0;
    for (const [w, y1] of [[420, 500], [260, 980], [120, 1320], [16, 1460]]) { tiers.push({x: -900, z: CITY.z + 1800, w, d: w, y0: y, y1}); y = y1; }
    skylines.push({sk: skyline(THREE, scene, {tiers, glows, tops: [{x: -900, z: CITY.z + 1800, y}]}), x: 0, z: 0});
  }
  // The lift of the capital to the station: a tether 400 km up and the ring of the station over it. From the
  // settlement it is 388 km away, so the tether is drawn twice: as a body (seen from the capital) and as a
  // hair of one pixel (seen from here). A freighter of 670 m crosses over the capital, as in «Первый день».
  const far = c => new THREE.MeshBasicMaterial({color: c, fog: false, depthTest: false, depthWrite: false});
  const LIFT = toCap(3000, 0, 22000);
  const tether = [[1500, 9000, 80, 0.3], [9000, 50000, 70, 0.55], [50000, 400000, 140, 0.8]].map(([y0, y1, w, o]) => {
    const m = new THREE.Mesh(unit, far(0xe9eef3)); m.userData.lit = o;
    m.scale.set(w, y1 - y0, w); m.position.set(LIFT.x, LIFT.y + (y0 + y1) / 2, LIFT.z); m.renderOrder = -185; m.frustumCulled = false; scene.add(m);
    return m;
  });
  const hairMat = new THREE.LineBasicMaterial({color: 0x9aa4ad, fog: false, depthTest: false, depthWrite: false})   // opaque: it is drawn first, behind everything;
  {
    const p = [LIFT.x, 0, LIFT.z, LIFT.x, LIFT.y + 400000, LIFT.z];
    for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; p.push(LIFT.x + Math.cos(a) * 30000, LIFT.y + 400000, LIFT.z + Math.sin(a) * 30000); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const l = new THREE.Line(g, hairMat); l.renderOrder = -187; l.frustumCulled = false; scene.add(l);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(30000, 1400, 6, 96), far(0xe9eef3));
  ring.rotation.x = Math.PI / 2; ring.position.set(LIFT.x, LIFT.y + 400000, LIFT.z); ring.renderOrder = -186; ring.frustumCulled = false; scene.add(ring);
  const cabins = [0, 1, 2].map(i => { const m = new THREE.Mesh(unit, far(0xfff3dc)); m.scale.set(90, 140, 90); m.renderOrder = -184; m.frustumCulled = false; scene.add(m); return {m, k: i / 3}; });
  const freighter = new THREE.Group();
  { const b = new THREE.Mesh(unit, far(0x2a313b)); b.scale.set(670, 90, 110); freighter.add(b);
    for (const x of [-320, 0, 320]) { const l = new THREE.Mesh(unit, far(x ? 0xff4030 : 0xfff3dc)); l.scale.set(18, 14, 18); l.position.set(x, -50, 0); freighter.add(l); } }
  freighter.traverse(o => { o.renderOrder = -183; o.frustumCulled = false; }); scene.add(freighter);

  // ---------- the hour: the sky, the haze, the light on everything outside ----------
  const C = h => new THREE.Color(h);
  const KEYS = [   // hour, zenith, mid sky, horizon, light on surfaces, day 0..1
    [0, C(0x03060c), C(0x0b1322), C(0x2e2a35), C(0x8fa6d0), 0],
    [5.2, C(0x050a14), C(0x121c33), C(0x3a2c38), C(0x8fa6d0), 0],
    [6.6, C(0x1b2a4a), C(0x5a5f86), C(0xe79a6a), C(0xffc79a), 0.5],
    [9, C(0x3a66a0), C(0x7fa6c8), C(0xc9d6dd), C(0xfff4e6), 1],
    [16.5, C(0x35609a), C(0x7b9fc2), C(0xcdd3d6), C(0xfff0dc), 1],
    [19, C(0x16223a), C(0x4a3f5e), C(0xe0703a), C(0xffb07a), 0.42],
    [20.6, C(0x060b16), C(0x141c30), C(0x5a3a30), C(0x9fb0d8), 0.04],
    [24, C(0x03060c), C(0x0b1322), C(0x2e2a35), C(0x8fa6d0), 0],
  ];
  const now = {zen: C(0), mid: C(0), hor: C(0), light: C(0), day: 0, sun: new V3(), hour: -1, eye: new V3(1e9, 0, 0)};
  const white = C(0xe9eef3), amber = C(0xff7a3a), noonSun = C(0xfffbea), litC = C(0), glowC = C(0);
  const tmpC = new THREE.Color(), tmpV = new V3(), sunCol = C(0xffd9a0), warmGlow = C(0x5a3a30), nightCity = C(0x12151d), dayCity = C(0x62788f);
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function setDay(hour) {
    hour = ((hour % 24) + 24) % 24;
    // again when the hour has moved, or the eyes have (the haze on a skyline goes by its distance)
    if (Math.abs(hour - now.hour) < 0.02 && now.eye.distanceToSquared(camera.position) < 150 * 150) return;
    now.hour = hour; now.eye.copy(camera.position);
    let i = 0; while (KEYS[i + 1][0] < hour) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = smooth((hour - a[0]) / (b[0] - a[0]));
    now.zen.copy(a[1]).lerp(b[1], k); now.mid.copy(a[2]).lerp(b[2], k); now.hor.copy(a[3]).lerp(b[3], k); now.light.copy(a[4]).lerp(b[4], k);
    now.day = a[5] + (b[5] - a[5]) * k;
    // the sun keeps to the south: up in the south-east (x is east), down in the south-west, over the city all day
    const u = (hour - 6) / 14, az = 0.95 - 1.9 * u, el = u > -0.1 && u < 1.1 ? Math.sin(Math.PI * u) * 0.82 - 0.03 : -0.4;
    now.sun.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const up = smooth((el + 0.06) / 0.12), night = 1 - now.day;
    const pos = sky.geometry.attributes.position, col = sky.geometry.attributes.color;
    for (let v = 0; v < pos.count; v++) {
      tmpV.set(pos.getX(v), pos.getY(v), pos.getZ(v)).multiplyScalar(1 / SKY_R);
      const e = tmpV.y;
      if (e < 0) tmpC.copy(now.hor).multiplyScalar(1 + e * 0.6);
      else tmpC.copy(now.hor).lerp(now.mid, smooth(e / 0.16)).lerp(now.zen, smooth((e - 0.1) / 0.6));
      const c = Math.max(0, tmpV.dot(now.sun));
      tmpC.r += sunCol.r * (Math.pow(c, 40) * 0.9 + Math.pow(c, 5) * 0.22) * up;
      tmpC.g += sunCol.g * (Math.pow(c, 40) * 0.9 + Math.pow(c, 5) * 0.22) * up;
      tmpC.b += sunCol.b * (Math.pow(c, 40) * 0.9 + Math.pow(c, 5) * 0.22) * up;
      // the glow of the city in the haze over it, by night
      const g = Math.exp(-Math.pow(Math.atan2(tmpV.x, tmpV.z) / 0.55, 2)) * Math.exp(-Math.max(0, e) / 0.07) * night * 0.9;
      tmpC.r += warmGlow.r * g; tmpC.g += warmGlow.g * g; tmpC.b += warmGlow.b * g;
      col.setXYZ(v, tmpC.r, tmpC.g, tmpC.b);
    }
    col.needsUpdate = true;
    scene.fog.color.copy(now.hor);
    sunMesh.visible = el > -0.03; sunMesh.material.color.copy(noonSun).lerp(amber, 1 - smooth(el / 0.3));
    sunU.uSunK.value = 3.2 * up * (0.3 + 0.7 * now.day); sunU.uSkyK.value = 1 + 1.3 * now.day;
    const dark = Math.max(0, 1 - now.day * 3.2);
    stars.material.color.setRGB(0.87, 0.91, 1).multiplyScalar(dark * dark * 0.9); stars.visible = dark > 0.03;
    const f = 0.22 + 0.78 * now.day;
    for (const m of [...Object.values(OUT), line]) m.color.copy(m.userData.base).multiply(now.light).multiplyScalar(f);
    pools.material.color.setScalar(0.5 * smooth(night * 1.6));
    for (const m of Object.values(NIGHT)) m.color.copy(m.userData.base).multiplyScalar(0.035 + 0.965 * smooth(night * 1.6));
    for (const m of litBands) m.visible = smooth(night * 1.6) > 0.15;
    // the skylines: every tower goes from its lit tone into the haze of the hour with its distance from the eyes
    litC.copy(nightCity).lerp(dayCity, now.day).lerp(sunCol, 0.25 * (1 - Math.abs(now.day - 0.45) / 0.55) * up);
    for (const {sk, x, z, flip} of skylines) { const k = flip ? -1 : 1; sk.tint(litC, now.hor, smooth(night * 1.5), k * (camera.position.x - x), k * (camera.position.z - z)); }   // flip: a frame turned half a circle
    for (const m of tether) m.material.color.copy(m.userData.lit < 0.5 ? now.hor : now.mid).lerp(white, m.userData.lit * (0.5 + 0.5 * now.day));
    hairMat.color.copy(now.mid).lerp(white, 0.55 + 0.25 * night);
    ring.material.color.copy(now.zen).lerp(white, 0.3 + 0.25 * night);
    freighter.children[0].material.color.copy(litC).lerp(now.hor, 0.45);
  }

  // ---------- the boards on the nodes ----------
  let boardKey = '';
  function paintBoards(lines) {
    const key = JSON.stringify(lines);
    if (key === boardKey) return;
    boardKey = key;
    for (const [k, [title, a, b, color]] of Object.entries(lines)) if (boards[k]) boards[k].paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
      const fit = (t, max) => Math.min(max, (W - 50) / (t.length * 0.58));
      text(g, title, 26, H * 0.3, fit(title, H * 0.24), INK.calm, {weight: 600});
      text(g, a, 26, H * 0.6, fit(a, H * 0.22), INK.text, {weight: 600});
      if (b) text(g, b, 26, H * 0.88, fit(b, H * 0.2), color || INK.dim);
    });
  }

  // ---------- green: trees in the yards, lawns, and a forest with meadows round the settlement ----------
  // Миша, 17.12.2026: «добавь какой-то растительности, какого-то, в принципе, окружения вокруг самого города». Greybox trees:
  // a trunk and a crown, a round one (a birch, a lime) or a cone (a spruce), a few hundred in the yards and some thousands in
  // the forest beyond the fence, all in a handful of instanced draws. In the yards a trunk is a body that stops the body;
  // the forest is where the body does not go. The trees keep off the roads, the path to block 4, the ways from the
  // entrances to the avenue, the land of the town (`town-kit.mjs`: x 70..190, z −44..74), the rail and the road to the city.
  const GREEN = {};
  {
    let gs = 20261217; const g = () => { gs = (gs * 16807) % 2147483647; return gs / 2147483647; };
    const keep = [
      {x1: -18, x2: 18, z1: -60, z2: 3000},          // the avenue, its lamps and the road on to the city
      {x1: -100, x2: 70, z1: -60, z2: 42},           // the works and the plaza
      {x1: 68, x2: 196, z1: -60, z2: 78},            // the land of the town (the school, the market, the shuttle and hull shops)
      {x1: 98, x2: 182, z1: 196, z2: 252},           // the plot of block 4
      {x1: 14, x2: 130, z1: 195, z2: 207},           // the path to it
      {x1: 174, x2: 200, z1: -700, z2: 1700},        // the rail of the hull shop
      {x1: -26, x2: 26, z1: 240, z2: 3000},          // the road and the tram to the city
      ...Object.values(B).map(b => ({x1: b.x1 - 3, x2: b.x2 + 3, z1: b.z1 - 3, z2: b.z2 + 3})),
      ...ways,
    ];
    const free = (x, z, r) => !keep.some(k => x > k.x1 - r && x < k.x2 + r && z > k.z1 - r && z < k.z2 + r);
    const L = {near: {round: [], cone: [], trunk: [], c: [], cc: []}, far: {round: [], cone: [], trunk: [], c: [], cc: []}};
    const yard = [];
    function tree(x, z, conifer, where, solid) {
      const l = L[where], tint = new THREE.Color().setRGB(0.84 + 0.3 * g(), 0.86 + 0.26 * g(), 0.8 + 0.28 * g()), ry = g() * Math.PI;
      if (conifer) {
        const h = 6 + 7 * g(), r = 1.5 + 1.2 * g();
        l.trunk.push([x, 0.6, z, 0.36, 1.2, 0.36, ry]); l.cone.push([x, 0.9 + h / 2, z, r, h, r, ry]); l.cc.push(tint);
      } else {
        const th = 2.4 + 1.6 * g(), r = 1.8 + 1.6 * g();
        l.trunk.push([x, th / 2, z, 0.3, th, 0.3, ry]); l.round.push([x, th + r * 0.7, z, r, r * 1.25, r, ry]); l.c.push(tint);
      }
      if (solid) solids.push({x1: x - 0.25, x2: x + 0.25, y1: 0, y2: 3, z1: z - 0.25, z2: z + 0.25});
      if (where === 'near') yard.push({x, z, conifer});
    }
    // the yards: lawns, and trees at least 6 m apart
    const YARDS = [{x1: -98, x2: -19, z1: 126, z2: 247}, {x1: 19, x2: 97, z1: 208, z2: 247}, {x1: -98, x2: -62, z1: 44, z2: 124},
      {x1: -62, x2: -51, z1: 44, z2: 76}];   // (the last where the labour exchange stood until 17.12.2026)
    many(YARDS.map(y => [y.x1, -0.06, y.z1, y.x2, -0.03, y.z2]), OUT.lawn);
    for (const y of YARDS) {
      const want = Math.round((y.x2 - y.x1) * (y.z2 - y.z1) / 95);
      for (let k = 0, n = 0; k < want * 30 && n < want; k++) {
        const x = y.x1 + 2 + g() * (y.x2 - y.x1 - 4), z = y.z1 + 2 + g() * (y.z2 - y.z1 - 4);
        if (!free(x, z, 3) || yard.some(t => Math.hypot(t.x - x, t.z - z) < 6)) continue;
        tree(x, z, g() < 0.25, 'near', true); n++;
      }
    }
    // beyond the fence: meadows, a belt of trees along it, and groves further out, thinner with the distance
    const OUTS = [{x1: -1000, x2: -106, z1: -750, z2: 2000}, {x1: 202, x2: 1000, z1: -750, z2: 2000}, {x1: -106, x2: 172, z1: -750, z2: -62},
      {x1: -106, x2: -28, z1: 262, z2: 2000}, {x1: 28, x2: 172, z1: 262, z2: 2000}];
    for (const o of OUTS) sheet(o.x1, o.z1, o.x2, o.z2, -0.03, OUT.meadow, Math.max(1, Math.round((o.x2 - o.x1) / 250)), Math.max(1, Math.round((o.z2 - o.z1) / 250)));
    const inOut = (x, z) => OUTS.some(o => x > o.x1 && x < o.x2 && z > o.z1 && z < o.z2) && free(x, z, 4);
    const BELT = [{a: [EDGE.x1, -44], b: [EDGE.x1, EDGE.z2], n: [-1, 0]}, {a: [EDGE.x2, 78], b: [EDGE.x2, EDGE.z2], n: [1, 0]},
      {a: [EDGE.x1, EDGE.z2], b: [EDGE.x2, EDGE.z2], n: [0, 1]}, {a: [EDGE.x1, -44], b: [66, -44], n: [0, -1]}];
    for (const {a, b, n} of BELT) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < len; d += 6) for (const off of [14, 24, 36]) {
        if (g() < 0.25 + off / 80) continue;
        const x = a[0] + (b[0] - a[0]) * d / len + n[0] * off + (g() - 0.5) * 5, z = a[1] + (b[1] - a[1]) * d / len + n[1] * off + (g() - 0.5) * 5;
        if (inOut(x, z)) tree(x, z, g() < 0.55, 'far', false);
      }
    }
    const belt = {round: L.far.round.length, cone: L.far.cone.length, trunk: L.far.trunk.length};   // (the belt is made first: these are its trees)
    const area = OUTS.map(o => (o.x2 - o.x1) * (o.z2 - o.z1)), all = area.reduce((a, b) => a + b, 0);
    for (let k = 0; k < 220; k++) {
      let u = g() * all, i = 0; while (u > area[i]) u -= area[i++];
      const o = OUTS[i];
      const cx = o.x1 + g() * (o.x2 - o.x1), cz = o.z1 + g() * (o.z2 - o.z1), R = 25 + 70 * g(), n = 8 + Math.floor(26 * g()), conifer = g() < 0.6;
      for (let j = 0; j < n; j++) {
        const a = g() * Math.PI * 2, d = R * Math.sqrt(g()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (inOut(x, z)) tree(x, z, conifer ? g() < 0.85 : g() < 0.2, 'far', false);
      }
    }
    const T = new THREE.Object3D(), round = new THREE.SphereGeometry(1, 6, 4), cone = new THREE.CylinderGeometry(0, 1, 1, 6);
    function inst(geo, mat, list, colors) {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      im.count = list.length;
      list.forEach(([x, y, z, sx, sy, sz, ry], i) => { T.position.set(x, y, z); T.rotation.set(0, ry, 0); T.scale.set(sx, sy, sz); T.updateMatrix(); im.setMatrixAt(i, T.matrix); if (colors) im.setColorAt(i, colors[i]); });
      im.computeBoundingSphere(); scene.add(im);
      return im;
    }
    for (const w of ['near', 'far']) {
      const l = L[w];
      GREEN[w] = {round: inst(round, OUT.leaf, l.round, l.c), cone: inst(cone, OUT.pine, l.cone, l.cc), trunk: inst(unit, OUT.bark, l.trunk), n: l.trunk.length};
    }
    GREEN.yard = yard; GREEN.keep = keep; GREEN.yards = YARDS; GREEN.outs = OUTS; GREEN.belt = belt.trunk;
    // the light mode of the picture (`quality.mjs`) draws the belt along the fence and leaves out the groves further off; the trees are
    // the same, only fewer of them are drawn
    GREEN.groves = on => { for (const k of ['round', 'cone', 'trunk']) GREEN.far[k].count = on ? L.far[k].length : belt[k]; return on; };
  }

  // The shift tram is not here any more: the line along the avenue, its stops and its cars are in
  // `transit-scene.mjs` (two tracks in the middle of the road, x 0 and 4.4). What stays is the axis of the
  // way to the city, x −7 on the west side of the avenue, where the tram to the city stands (`journey-scene.mjs`).
  const TRAM = {x: -7};

  function tick({dt, hour, pace, P, crew, now: ms, snap}) {
    setDay(hour);
    moveShip(dt, pace, hour, snap);
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    sunMesh.position.copy(camera.position).addScaledVector(now.sun, SKY_R * 0.97);
    moveLift(dt, P);
    moveDock(dt, pace, {crew});
    for (const c of cabins) { const k = (c.k + ms / 240000) % 1; c.m.position.set(LIFT.x, LIFT.y + 1500 + k * 58000, LIFT.z - 60); }
    const fk = (ms / 246000) % 1;
    freighter.position.set(CAP.x - 16000 + 32000 * fk, CAP.y + 2600, CAP.z - 9000);
  }

  // the sun in the frame of the eyes, set as the frame is drawn (the sky is drawn first)
  sky.onBeforeRender = (r, s, cam) => { sunU.uSunDir.value.copy(now.sun).transformDirection(cam.matrixWorldInverse); };
  litBands.push(many(windows, NIGHT.win, wcol));
  many(ribbons, OUT.pane);
  placeLift();
  setDay(6);
  return {
    B, DOOR, OFF, L, EDGE, CITY, CAP, toCap, CARGO, HATCH, SHIP, GREEN, tick, setDay, useLift, liftLabel, setLift, paintBoards, TRAM,
    pick: [...Object.values(liftPanels).map(p => p.mesh), ...dockState.crews.flat().map(w => w.g), ...dockState.pile],
    dock: dockState, sky: now, skylines, stats: () => ({tiers: skylines[0].sk.tiers.length, windows: windows.length}),
    // the builders of this file, for the files that build on in the same world
    kit: {V3, unit, lam, sunlit, sunU, glow, OUT, IN, NIGHT, line, lampIn, glass, ob, deco, wall, holed, wallRun, many, plate, sign, litFace, rnd, windows, wcol, WARM, COOL, smooth, batch, hab, habSolid, glasshouse, litBands},
  };
}
