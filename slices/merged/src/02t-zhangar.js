// ================= wave 2: the hangar — a freight elevator, catwalks, things of a person's size, haze, marks on the floor =================
// Research (cascade/merged-ship/research/2026-12-17-ship-hangar-beauty-tactile.md), «Ангар»: a numbered pad with markings and
// stencils, a freight elevator with a short cycle and a sound, a row of identical supports for scale, people-size things as a
// ruler, haze between the planes. Everything static is merged per material; the elevator and its beacon move (userData.cb).
const HG_SOLID = [];   // the crate stacks' blockers, hub-local (see the walkWorld wrap at the end)
const HGL = { y: 0, ph: 'bottom', t: 0, auto: 24, set: 0, dur: 5, travel: 5.2, cycles: 0, log: [], btnK: 0 };   // the dock 2 freight elevator (see hgLiftTick)
function hangarDress(g, o) {
  const r = rng(o.seed || 7), crates = [], crateD = [], cones = [], steel = [], dark = [], yel = [];
  // crate stacks: cargo crates of three standard sizes (1.2, .8, .6 m), the 1.2 m one reads at once against a 1.8 m person
  const crate = (x, z, y, s, rot) => { crates.push([SXU, sxM(x, y + s / 2, z, s, s, s, 0, rot)]); for (const dy of [.12, s - .12]) crateD.push([SXU, sxM(x, y + dy, z, s + .03, .06, s + .03, 0, rot)]); };
  for (const [x, z, n] of o.stacks || []) {
    let y = 0; for (let i = 0; i < n; i++) { const s = [1.2, .8, .6][i % 3]; crate(x + (r() - .5) * .15, z + (r() - .5) * .15, y, s, (r() - .5) * .3); y += s; }
    crate(x + 1.35, z + (r() - .5) * .3, 0, .8, r()); crate(x + 1.2, z + 1.2, 0, .6, r());
    if (o.solid) o.solid.push({ g, x0: x - .95, x1: x + 1.95, z0: z - .95, z1: z + 1.75, y0: -1, y1: 6 });
  }
  // traffic cones and wheel chocks: the smallest ruler there is
  for (const [x, z] of o.cones || []) { cones.push([new T.ConeGeometry(.17, .5, 10), sxM(x, .25, z)]); dark.push([SXU, sxM(x, .02, z, .42, .04, .42)]); }
  // catwalks: deck, kick plates, two rails, posts every 1.5 m, brackets into the wall: a row of the same thing, as in a factory
  for (const [x0, z0, x1, z1, y, side] of o.walks || []) {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.cos(ang) * side, nz = -Math.sin(ang) * side;
    dark.push([SXU, sxM(cx, y, cz, 1.2, .08, len, 0, ang)]);
    for (const h of [.55, 1.05]) yel.push([SXU, sxM(cx - nx * .58, y + h, cz - nz * .58, .05, .05, len, 0, ang)]);
    for (let k = 0; k <= len / 1.5; k++) { const t = k * 1.5 / len - .5, px = cx + (x1 - x0) * t, pz = cz + (z1 - z0) * t;
      steel.push([SXU, sxM(px - nx * .58, y + .55, pz - nz * .58, .05, 1.1, .05)]);
      dark.push([SXU, sxM(px + nx * .45, y - .5, pz + nz * .45, .08, .9, .08)], [SXU, sxM(px + nx * .45, y - .06, pz + nz * .45, .32 * Math.abs(nx) + .08, .08, .32 * Math.abs(nz) + .08)]); }
    dark.push([SXU, sxM(cx - nx * .6, y + .1, cz - nz * .6, Math.abs(nz) * len + .04, .14, Math.abs(nx) * len + .04)]);   // kick plate
  }
  // a cable drum and hoses on the floor by the pad: service gear, scaled to hands
  for (const [x, z] of o.drums || []) { steel.push([SXC, sxM(x, .45, z, .45, .5, .45, 0, 0, Math.PI / 2)]); dark.push([SXC, sxM(x, .45, z, .2, .56, .2, 0, 0, Math.PI / 2)]); }
  // a loader: a low body, a mast, two forks, four wheels, a seat
  for (const [x, z, ry] of o.loaders || []) {
    const P = (px, py, pz, sx, sy, sz) => { const m = sxM(px, py, pz, sx, sy, sz); return new T.Matrix4().makeRotationY(ry).premultiply(new T.Matrix4().makeTranslation(x, 0, z)).multiply(m); };
    yel.push([SXU, P(0, .55, 0, 1.3, .6, 2.1)], [SXU, P(0, 1.0, .5, 1.2, .3, .9)]);
    dark.push([SXU, P(0, 1.35, -1.15, 1.1, 2.4, .12)], [SXU, P(-.35, .12, -1.7, .12, .06, 1.1)], [SXU, P(.35, .12, -1.7, .12, .06, 1.1)], [SXU, P(0, 1.25, .45, .5, .5, .45)]);
    for (const [wx, wz] of [[-.62, -.6], [.62, -.6], [-.62, .7], [.62, .7]]) dark.push([SXC, new T.Matrix4().makeRotationY(ry).premultiply(new T.Matrix4().makeTranslation(x, 0, z)).multiply(sxM(wx, .28, wz, .28, .2, .28, 0, 0, Math.PI / 2))]);
  }
  const crateM = std({ color: 0x8a7558, roughness: .75 });   // flat, no planks drawn (no surface textures, Лёша 18.12)
  sxMerge(crates, crateM, g); sxMerge(crateD, M.dark, g, false); sxMerge(cones, std({ color: 0xe06a24, roughness: .6 }), g, false);
  sxMerge(steel, M.steel, g, false); sxMerge(dark, M.dark, g); sxMerge(yel, M.yellow, g);
  // height marks on a column and big floor stencils: text of known size is a ruler too (Т8)
  const marks = [], plane = new T.PlaneGeometry(1, 1);
  const mt = canvasTex(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.textBaseline = 'middle'; c.fillStyle = '#e3b021';
    ['5 м', '10 м', '15 м'].forEach((t, i) => { c.font = '700 96px ' + FT; c.fillText(t, i * 200 + 10, 64); c.fillRect(i * 200 + 10, 112, 170, 10); });
    c.font = '700 110px ' + FT; { const ft = o.floorText || 'ДОК 2', tw = c.measureText(ft).width || 300; c.save(); c.translate(620, 70); c.scale(Math.min(1, 390 / tw), 1); c.fillText(ft, 0, 0); c.restore(); }
    c.font = '700 64px ' + FT; c.fillText('ПРОХОД ▸', 10, 200); c.fillText('НЕ СТОЯТЬ ПОД ГРУЗОМ', 330, 200);
    c.globalCompositeOperation = 'destination-out'; const rr = rng(9); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(0,0,0,${.2 + rr() * .6})`; c.fillRect(rr() * w, rr() * h, 2 + rr() * 22, 1 + rr() * 4); } c.globalCompositeOperation = 'source-over'; });
  const uvR = (u0, v0, u1, v1) => (k, u, v) => [u0 + (u1 - u0) * u, v0 + (v1 - v0) * v];
  for (const [x, z, ry] of o.columns || []) ['5', '10', '15'].forEach((_, i) => marks.push([plane, sxM(x, 5 * (i + 1), z, .85, .57, 1, 0, ry), uvR(i * 200 / 1024, .5, (i * 200 + 190) / 1024, 1)]));
  for (const [x, z, ry, w] of o.floorNum || []) marks.push([plane, sxM(x, .015, z, w, w * .4, 1, -Math.PI / 2, 0, ry), uvR(600 / 1024, .5, 1, 1)]);
  for (const [x, z, ry] of o.floorWalk || []) marks.push([plane, sxM(x, .014, z, 2.6, .6, 1, -Math.PI / 2, 0, ry), uvR(0, 0, 300 / 1024, .5)]);
  for (const [x, z, ry] of o.floorWarn || []) marks.push([plane, sxM(x, .014, z, 5.4, .6, 1, -Math.PI / 2, 0, ry), uvR(320 / 1024, 0, 1, .5)]);
  if (marks.length) { const m = new T.Mesh(bakeParts(marks), new T.MeshStandardMaterial({ map: mt, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); m.renderOrder = 1; g.add(m); }
  // haze: a low layer over the floor and wide soft planes in the beams of light (cheap stand-ins for volumetric light, Т27)
  const hazeT = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const beamT = canvasTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const g2 = c.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(.3, 'rgba(0,0,0,0)'); g2.addColorStop(.7, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g2; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; });
  for (const [x, y, z, w, d, col, a] of o.haze || []) { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: hazeT, color: col, transparent: true, opacity: a, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.userData.haze = 1; g.add(m); }
  for (const [x, y, z, w, h, ry, rx, col, a] of o.beams || []) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: beamT, color: col, transparent: true, opacity: a, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false }));
    m.geometry.translate(0, -h / 2, 0); m.position.set(x, y, z); m.rotation.set(rx || 0, ry, 0, 'YXZ'); m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.userData.haze = 1; g.add(m); }
  // big painted words on the walls and the floor, as in Star Citizen's hangars (Alex 17.12: the hangar's name, «ГРУЗОВОЙ
  // ЛИФТ», the levels go on the walls and the floor, not on a screen): [text, x, y, z, ry, letter height, colour, rx]
  for (const [s, x, y, z, ry, hh, col, rx] of o.paint || []) {
    const fs = 160, mc = TEST ? null : document.createElement('canvas').getContext('2d'); if (mc) mc.font = '700 ' + fs + 'px ' + FT;
    const mw = mc ? mc.measureText(s).width : 0, cw = Math.ceil((typeof mw === 'number' && mw > 0 ? mw : s.length * fs * .55) + 24);
    const tex = canvasTex(Math.min(4096, cw), 200, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = col || '#e3b021'; c.font = '700 ' + fs + 'px ' + FT; c.textBaseline = 'middle'; c.fillText(s, 12, h / 2 + 6); });
    const k = hh * 1.8;   // the plane is 200 px tall, the capitals about 56 % of it
    const m = new T.Mesh(new T.PlaneGeometry(k * Math.min(4096, cw) / 200, k), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
    m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); m.renderOrder = 1; m.castShadow = false; g.add(m);
  }
  // embedded pad-edge lights: small sprites along the cradle outline (one instanced billboard draws them all, 06h)
  for (const [x0, z0, x1, z1, n, c] of o.edge || []) for (let i = 0; i <= n; i++) lamp(g, lerp(x0, x1, i / n), .05, lerp(z0, z1, i / n), c, .35, 2.2);
}

// ---------- dock 2 at ST-400 ----------
{
  hangarDress(HUB, {
    seed: 11,
    stacks: [[-16.2, 18.2, 4], [15.8 + BAY.x1 - 18, -9, 3], [-15.6 + BAY.x0 + 18, -26, 5]],   // v2: the two by the ship's flanks go out to the walls
    cones: [[-6.6, -22.6], [6.6, -22.6], [-7.6, 3], [16.6, 12.4], [16.6, 11.6], [12.0, 12.6]],
    walks: [[-17.4, 19.4, 5.6, 19.4, 5.2, -1], [BAY.x1 - 1.4, BAY.z0 + 10, BAY.x1 - 1.4, 10, 5.2, 1]], solid: HG_SOLID,
    drums: [[-8.2, -18.5]], loaders: [[12.2, -15.5, .4]],
    columns: [[BAY.x0 + .85, -4, Math.PI / 2], [BAY.x1 - .85, -20, -Math.PI / 2]],
    floorNum: [[0, BAY.z0 + 6, Math.PI, 9]], floorWalk: [[-9, 14, Math.PI / 2], [9, -14, Math.PI / 2]], floorWarn: [[12.1, 2.1, 0]],
    paint: [['ДОК 2', -29.5, 8.5, 19.85, Math.PI, 4.2], ['ДОК 2', BAY.x0 + .15, 12, -44, Math.PI / 2, 4.5], ['ДОК 2', BAY.x1 - .15, 12, -44, -Math.PI / 2, 4.5],
      ['ГРУЗОВОЙ ЛИФТ Л-2', 15, 9.0, 13.1, Math.PI, .8], ['ГАЛЕРЕЯ · УРОВЕНЬ +5', -6, 6.6, 19.85, Math.PI, .45], ['ПОЛ ДОКА · УРОВЕНЬ 0', -6, 1.7, 19.85, Math.PI, .4],
      ['ДОК 2', -9, .02, 4, Math.PI / 2, 2.2, '#e3b021', -Math.PI / 2]],
    haze: [[0, .35, BZ, BW - 2, BD - 4, 0xbfd0e0, .05], [0, 1.6, BAY.z0 + 4, BW - 2, 10, 0x8fb4ff, .06]],
    beams: [[0, BAY.y1 - .2, BAY.z0 + .4, BW - 6, BAY.y1, 0, -.5, 0x8fb4ff, .07]],   // the ceiling shafts are 06c's; this is the cold spill from the mouth
    edge: (() => { const c = HUBDOCK.z, L = 36, Wd = 9.2, n = 60;   // round the cradle outline (02-world)
      return [[-Wd, c - L, -Wd, c + L, n, 0xf0b22e], [Wd, c - L, Wd, c + L, n, 0xf0b22e], [-Wd, c + L + .2, Wd, c + L + .2, 10, 0xf0b22e], [-Wd, c - L - .2, Wd, c - L - .2, 10, 0xf0b22e]]; })(),
  });
  HG_SOLID.push({ g: HUB, x0: 11.3, x1: 13.1, z0: -17.1, z1: -13.9, y0: -1, y1: 3 }, { g: HUB, x0: -8.6, x1: -7.8, z0: -18.9, z1: -18.1, y0: -1, y1: 1 });
  // the freight elevator in the back corner: a 3.2 x 4 m deck that rises 5.2 m to the store gallery on the back wall in 5 s and
  // comes down with another load (the research: «грузовой лифт как ритуал», a short cycle, a sound, a beacon). It goes up, not
  // down, because the bay floor is one solid slab (02-world) and a deck sinking through it would show the trick.
  const g = HUB, L = HGL;
  L.at = V(15, 0, 15.5); L.w = 3.2; L.d = 4.0; L.travel = 5.2;
  const deck = L.deck = new T.Group(); deck.position.copy(L.at); deck.userData.cb = 1; g.add(deck);
  box(L.w, .2, L.d, M.hullDark, 0, .1, 0, deck);
  for (const s of [-1, 1]) { box(.18, .02, L.d, M.hazard, s * (L.w / 2 - .09), .21, 0, deck); box(L.w, .02, .18, M.hazard, 0, .21, s * (L.d / 2 - .09), deck); }
  for (const s of [-1, 1]) { box(.05, .05, L.d - .2, M.yellow, s * (L.w / 2 - .05), 1.1, 0, deck); for (const z of [-1.8, 0, 1.8]) box(.05, .9, .05, M.yellow, s * (L.w / 2 - .05), .65, z, deck); }
  L.loads = [0, 1].map(k => { const lg = new T.Group(); deck.add(lg); lg.visible = k === 0;
    const parts = [], s = k ? .9 : 1.2;
    for (const [x, z, y] of k ? [[-.7, -.9, 0], [.6, -.9, 0], [-.7, .9, 0], [-.05, 0, .9], [.6, .9, 0]] : [[-.7, -.8, 0], [.7, -.8, 0], [0, .9, 0], [-.1, -.8, 1.2]]) parts.push([SXU, sxM(x, .2 + y + s / 2 + .01, z, s, s, s, 0, (x + z) * .2)]);
    sxMerge(parts, k ? std({ color: 0x3d6aa0, roughness: .6 }) : std({ color: 0x8a7558, roughness: .8 }), lg); return lg; });
  // four guide columns up to the gallery, a header with the lift's name, the gallery landing and a lit store door behind it
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.24, 7.4, .24, M.yellow, 15 + x * (L.w / 2 + .2), 3.7, 15.5 + z * (L.d / 2 + .2), g);
  for (const z of [-1, 1]) box(L.w + .64, .3, .3, M.yellow, 15, 7.4, 15.5 + z * (L.d / 2 + .2), g);
  box(L.w + .6, .15, 2.4, M.dark, 15, L.travel + .12, 18.85, g);                        // the landing between the shaft and the wall
  box(L.w + .6, .06, 2.4, M.steel, 15, L.travel + .22, 18.85, g);
  box(.05, .05, 2.4, M.yellow, 13.0, L.travel + 1.25, 18.85, g); box(.05, 1.05, .05, M.yellow, 13.0, L.travel + .75, 17.7, g);
  const door = box(2.8, 2.9, .1, glow(0xffc890, .55), 15, L.travel + 1.65, 19.95, g); door.castShadow = false;
  box(3.2, .3, .3, M.hazard, 15, L.travel + 3.25, 19.9, g);
  screen(g, 2.6, .5, 256, 50, (c, w, h) => label(c, w, h, 'ГРУЗОВОЙ ЛИФТ Л-2 · СКЛАД', { size: 26, bg: '#15181c', fg: '#e3b021', font: FT }), V(15, 7.4, 13.13), Math.PI);
  screen(g, 1.6, .4, 192, 48, (c, w, h) => label(c, w, h, 'СКЛАД ДОКА 2', { size: 28, bg: '#15181c', fg: '#e9e4d8', font: FT }), V(15, L.travel + 3.6, 19.94), Math.PI);
  // the call post: a big mushroom button that travels in and springs back, a beacon on top, a small panel with the state
  const post = new T.Group(); post.position.set(12.6, 0, 13.0); g.add(post);
  box(.45, 1.25, .35, M.dark, 0, .625, 0, post);
  L.btn = cyl(.1, .1, .07, glow(0xf0b22e, 2), 16, post); L.btn.rotation.x = Math.PI / 2; L.btn.position.set(0, 1.0, -.2); L.btn.userData.cb = 1; L.btnZ = -.2;
  { const h = box(.5, .5, .3, new T.MeshBasicMaterial({ visible: false }), 0, 1.0, -.15, post); h.userData.pick = 'hgLift'; }
  L.scr = screen(post, .42, .24, 192, 108, (c, w, h) => { const up = HGL.ph === 'top' || HGL.ph === 'up';
    c.fillStyle = '#121820'; c.fillRect(0, 0, w, h); c.fillStyle = HGL.ph === 'down' ? '#7fd8a0' : HGL.ph === 'bottom' ? '#e9e4d8' : '#f0b22e';
    c.font = '700 34px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(HGL.ph === 'bottom' ? 'ВЫЗОВ' : up ? '▲ СКЛАД' : '▼ ДОК', w / 2, h / 2 - 16);
    c.font = '500 24px ' + FM; c.fillStyle = '#9aa4ae'; c.fillText(HGL.ph === 'bottom' ? 'Л-2 ВНИЗУ' : 'В РАБОТЕ', w / 2, h / 2 + 26); }, V(0, .66, -.18), Math.PI);
  L.bcn = lamp(post, 0, 1.45, 0, 0xf08a4b, .7, 0); L.bcn.userData.cb = 1;
  L.light = new T.PointLight(0xffa050, 0, 9, 1.6); L.light.position.set(13, 3, 15.5); g.add(L.light);
}
// the elevator's cycle: up 5 s to the store, a beat while the load is swapped, down 5 s with another load; it also runs by
// itself every half a minute, so the dock looks worked
function hgLiftCall(auto) {
  const L = HGL;
  if (L.ph !== 'bottom') { if (!auto) { play('deny'); say('Лифт Л-2 в работе'); } return false; }
  if (typeof P !== 'undefined' && P.mode === 'walk' && hgOnDeck(P.pos)) { if (!auto) { play('deny'); say('Сойди с платформы лифта'); } return false; }
  L.ph = 'up'; L.t = 0; L.cycles++; L.log.push({ ph: 'up', at: now }); if (!auto) say('Лифт Л-2: наверх, на склад');
  play('clamp', HUB.localToWorld(L.at.clone())); return true;
}
function hgOnDeck(p) { const L = HGL, lp = V().copy(p).sub(HUB.position); return Math.abs(lp.x - L.at.x) < L.w / 2 + .35 && Math.abs(lp.z - L.at.z) < L.d / 2 + .35 && lp.y < L.travel + 3; }
function hgLiftTick(dt) {
  const L = HGL; if (!L.deck) return;
  L.t += dt; const was = L.ph;
  if (L.btnK > 0) { L.btnK = Math.max(0, L.btnK - dt * 3.5); L.btn.position.z = L.btnZ + .035 * Math.sin(Math.min(1, L.btnK) * Math.PI); }   // in and back
  if (L.ph === 'bottom') { L.auto -= dt; if (L.auto <= 0) { L.auto = 30; hgLiftCall(true); } }
  else if (L.ph === 'up') { L.y = L.travel * smooth(clamp(L.t / L.dur, 0, 1)); if (L.t >= L.dur) { L.ph = 'top'; L.t = 0; L.log.push({ ph: 'top', at: now }); play('clunk', HUB.localToWorld(L.at.clone().setY(L.travel))); } }
  else if (L.ph === 'top') { if (L.t >= 1.4) { L.set = 1 - L.set; L.loads.forEach((lg, k) => lg.visible = k === L.set); L.ph = 'down'; L.t = 0; L.log.push({ ph: 'down', at: now }); play('clamp', HUB.localToWorld(L.at.clone().setY(L.travel))); } }
  else if (L.ph === 'down') { L.y = L.travel * (1 - smooth(clamp(L.t / L.dur, 0, 1))); if (L.t >= L.dur) { L.ph = 'bottom'; L.y = 0; L.auto = 30; L.log.push({ ph: 'bottom', at: now }); play('clunk', HUB.localToWorld(L.at.clone())); } }
  L.deck.position.y = L.y;
  const moving = L.ph !== 'bottom';
  if (L.ph !== was && L.scr) L.scr.userData.tex.redraw();
  L.bcn.material.color.set(0xf08a4b).multiplyScalar(moving ? ((now * 2.5) % 1 < .5 ? 3 : .3) : .25);
  L.light.intensity = moving ? 1.4 : 0;
}
// the hangar's walk rules: the deck with its load and the shaft are solid (it is a goods lift, people take the stairs);
// the crate stacks, the loader and the cable drum are solid. walkWorld (05) is wrapped, not edited.
walkWorld = (base => function () {
  const W = base(); const o = HUB.position, L = HGL;
  for (const b of HG_SOLID) W.B.push(Object.assign({ o: b.g.position }, b));
  if (L.deck) { const x0 = L.at.x - L.w / 2, x1 = L.at.x + L.w / 2, z0 = L.at.z - L.d / 2, z1 = L.at.z + L.d / 2;
    W.B.push({ o, x0: x0 - .2, x1: x1 + .2, z0: z0 - .2, z1: z1 + .2, y0: -1, y1: 9 }); }
  return W;
})(walkWorld);
