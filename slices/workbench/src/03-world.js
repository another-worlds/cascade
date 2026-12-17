
// ---------- lights ----------
scene.add(new T.HemisphereLight(0xa9bccf, 0x2b2621, .42));
const shadowSpots = [];
function spot(color, inten, p, t, angle, shadow, dist = 26, pen = .5) {
  const s = new T.SpotLight(color, inten, dist, angle, pen, 1.6); s.position.set(p[0], p[1], p[2]); s.target.position.set(t[0], t[1], t[2]);
  scene.add(s); scene.add(s.target);
  if (shadow && !TEST) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0004; s.shadow.normalBias = .02; shadowSpots.push(s); }
  return s;
}
{ const bl = spot(0xffd9a8, 8, [-6, 3.3, -.9], [-6, .9, -1.6], .35, true, 12); bl.shadow.camera.near = .3; bl.shadow.camera.far = 3; }            // watchmaker lamp, small bench
spot(0xd8e8ff, 60, [6.5, 5.6, .2], [6.5, 1, -1.2], .75, true, 16);           // cradle
spot(0xe6eef8, 30, [0, 5.4, -3.5], [0, 1, -6.4], .8, false, 14);             // rack and shelves
spot(0xe6eef8, 26, [-6, 5.4, -3.6], [-6, 1, -5.6], .8, false, 12);           // small machines
spot(0xe6eef8, 34, [4.5, 5.6, -3.8], [4.5, .8, -5.6], .8, false, 14);        // big machines
spot(0xfff0dc, 26, [-9.5, 4.4, 5], [-9.5, .8, 7], .9, false, 10);            // proof and stamp
spot(0xfff0dc, 18, [-9, 4.4, -4.5], [-11.5, 1.4, -4.6], .9, false, 9);       // rack and passports
spot(0xf2f6ff, 22, [8.6, 4.6, 4.5], [9.2, .9, 2.4], .7, false, 9);           // pult
const rangeLight = spot(0xf6f0e2, 40, [-15, 2.9, 3], [-40, .6, 3], .55, false, 70, .8);
for (const x of [-22, -36, -52]) { const l = new T.PointLight(0xffe9c8, 4, 9, 1.8); l.position.set(x, 2.8, 3); scene.add(l); }
const sunMat = (c) => new T.MeshBasicMaterial({ color: c, fog: false });

// ---------- room ----------
const colliders = [];
function solid(x0, x1, z0, z1) { colliders.push({ x0, x1, z0, z1 }); }
const ROOM = { x0: -12, x1: 12, z0: -9, z1: 9, h: 6.6 };
box(24, .1, 18, M.floor, 0, -.05, 0).receiveShadow = true;
box(24, .2, 18, M.wallDark, 0, ROOM.h + .1, 0, scene, false);
// back and front walls
box(24, ROOM.h, .3, M.wall, 0, ROOM.h / 2, -9.15); box(24, ROOM.h, .3, M.wall, 0, ROOM.h / 2, 9.15);
// left wall with the range opening z 1..5, height 0..3.1
box(.3, ROOM.h, 10, M.wall, -12.15, ROOM.h / 2, -4); box(.3, ROOM.h, 4, M.wall, -12.15, ROOM.h / 2, 7); box(.3, ROOM.h - 3.1, 4, M.wall, -12.15, 3.1 + (ROOM.h - 3.1) / 2, 3);
// right wall with the bay door z -4..3, height 0..5
box(.3, ROOM.h, 5, M.wall, 12.15, ROOM.h / 2, -6.5); box(.3, ROOM.h, 6, M.wall, 12.15, ROOM.h / 2, 6); box(.3, ROOM.h - 5, 7, M.wall, 12.15, 5 + (ROOM.h - 5) / 2, -.5);
// wall ribs, ceiling beams and light strips
for (let x = -10.5; x <= 10.5; x += 3) { box(.16, ROOM.h, .16, M.frame, x, ROOM.h / 2, -8.95); box(.16, ROOM.h, .16, M.frame, x, ROOM.h / 2, 8.95); }
for (let z = -7.5; z <= 7.5; z += 3) { if (z < 1 || z > 5) box(.16, ROOM.h, .16, M.frame, -11.95, ROOM.h / 2, z); if (z < -4 || z > 3) box(.16, ROOM.h, .16, M.frame, 11.95, ROOM.h / 2, z); }
for (let z = -7.5; z <= 7.5; z += 3) { box(24, .3, .2, M.frame, 0, ROOM.h - .15, z, scene, false); box(18, .05, .14, M.lampC, 0, ROOM.h - .32, z, scene, false); }
box(24, .25, .5, M.paint, 0, 1.1, -8.95); // a dado band
// floor markings
function floorLine(x0, x1, z0, z1, mat = M.yellow) { const w = Math.abs(x1 - x0) || .07, d = Math.abs(z1 - z0) || .07; box(w, .006, d, mat, (x0 + x1) / 2, .004, (z0 + z1) / 2, scene, false); }
floorLine(3.6, 10.6, -2.6, -2.6); floorLine(3.6, 10.6, .6, .6); floorLine(3.6, 3.6, -2.6, .6); floorLine(10.6, 10.6, -2.6, .6);
floorLine(-11.9, -11.9, 1, 5); floorLine(8, 12, -4, -4); floorLine(8, 12, 3, 3);
sign('ОРУЖЕЙНАЯ МАСТЕРСКАЯ', 'станция «Каскад-4» · цех 2', 4.6, .7, 0, 4.6, -8.83);   // in front of the wall columns, not behind them (critique §4.10)

// ---------- small bench: vise, tray, cable spools, torque driver ----------
const SB = { x: -6, z: -1.5, y: .92 };
box(2.4, .07, .9, M.wood, SB.x, SB.y, SB.z);
box(2.3, .012, .8, M.mat, SB.x, SB.y + .041, SB.z, scene, false);
for (const [dx, dz] of [[-1.12, -.38], [1.12, -.38], [-1.12, .38], [1.12, .38]]) box(.07, SB.y, .07, M.frame, SB.x + dx, SB.y / 2, SB.z + dz);
box(2.3, .5, .05, M.paint, SB.x, .45, SB.z - .4); box(.5, .6, .8, M.paint, SB.x + .85, .38, SB.z);
for (let i = 0; i < 4; i++) box(.44, .12, .02, M.frame, SB.x + .85, .16 + i * .15, SB.z + .41, scene, false);
box(2.4, .4, .05, M.wood, SB.x, SB.y + .24, SB.z - .44); box(2.4, .04, .18, M.wood, SB.x, SB.y + .44, SB.z - .36);
for (let i = 0; i < 9; i++) box(.18, .07, .14, i % 2 ? M.paint : M.black, SB.x - 1 + i * .25, SB.y + .5, SB.z - .36, scene, false);
// the vise: a swivel base, a post, two jaws; the build group sits in the jaws
const VISE = { x: SB.x - .3, z: SB.z + .05, y: SB.y + .38 };
cyl(.11, .03, M.frame, VISE.x, SB.y + .05, VISE.z, 'y', scene, 24); cyl(.035, .26, M.plate, VISE.x, SB.y + .19, VISE.z);
const viseHead = new T.Group(); viseHead.position.set(VISE.x, VISE.y, VISE.z); scene.add(viseHead);
box(.09, .05, .12, M.frame, 0, -.06, 0, viseHead);
const jawL = box(.016, .05, .1, M.black, -.03, -.03, 0, viseHead), jawR = box(.016, .05, .1, M.black, .03, -.03, 0, viseHead);
const viseHandle = cyl(.006, .16, M.plate, .07, -.06, 0, 'x', viseHead, 8);
// the build sits with its grip in the jaws; muzzle to -x (toward the range wall)
const benchSmall = new T.Group(); viseHead.add(benchSmall); benchSmall.rotation.y = Math.PI / 2;
pickable(box(2.4, .3, .9, HIDE, SB.x, SB.y + .2, SB.z + .02, scene, false), 'bench_small', 0);
// tray: a rubber mat on the right of the bench
box(.95, .006, .7, M.rubber, SB.x + .6, SB.y + .045, SB.z + .03, scene, false);
const traySpot = { hand: i => new T.Vector3(SB.x + .25 + (i % 4) * .23, SB.y + .05, SB.z - .22 + Math.floor(i / 4) * .2) };
// cable spools: power, heat, signal
[['power', -.25], ['heat', -.05], ['signal', .15]].forEach(([k, dx]) => { const c = LINKS[k].col; cyl(.05, .04, std({ color: c, roughness: .5, metalness: .1 }), SB.x + .55 + dx, SB.y + .52, SB.z - .36, 'x', scene, 18); });
// torque driver: lies on the bench, flies to the screw while torquing
const driver = new T.Group(); scene.add(driver);
cyl(.012, .11, std({ color: 0xd9a628, roughness: .4 }), 0, .055, 0, 'y', driver, 12); cyl(.004, .08, M.plate, 0, -.04, 0, 'y', driver, 8);
const driverRest = new T.Vector3(SB.x + .95, SB.y + .06, SB.z + .32); driver.position.copy(driverRest); driver.rotation.z = Math.PI / 2;
// lamp arm
const lampPole = cyl(.025, .7, M.frame, SB.x - .95, SB.y + .35, SB.z - .3), lampArm = cyl(.02, .7, M.frame, SB.x - .7, SB.y + .78, SB.z - .2, 'x');
const lampHead = cyl(.12, .14, M.black, SB.x - .38, SB.y + .7, SB.z - .2, 'y', scene, 20, .05); const lampFace = box(.16, .01, .16, M.lampW, SB.x - .38, SB.y + .62, SB.z - .2, scene, false);
const lampSet = [lampPole, lampArm, lampHead, lampFace].map(m => [m, m.position.x]);   // the whole lamp slides aside for the exploded view (lookTick)
// scrap bin by the bench
const SCRAP = { x: -8.0, z: -.4 };
cyl(.32, .7, M.paint, SCRAP.x, .35, SCRAP.z, 'y', scene, 18); cyl(.33, .04, M.yellow, SCRAP.x, .7, SCRAP.z, 'y', scene, 18);
pickable(cyl(.34, .8, HIDE, SCRAP.x, .4, SCRAP.z, 'y', scene, 8), 'scrap', 0); solid(SCRAP.x - .35, SCRAP.x + .35, SCRAP.z - .35, SCRAP.z + .35);
sign('ЛОМ', 'материал обратно на стеллаж', .7, .2, SCRAP.x, 1.05, SCRAP.z + .34);

// ---------- medium bench: the cradle (стапель) and its buffer table ----------
const CR = { x: 6.5, z: -1, y: 1.28 };
box(4.6, .18, 1.4, M.yellow, CR.x, .09, CR.z); box(4.4, .12, 1.2, M.black, CR.x, .24, CR.z, scene, false);
for (const dx of [-1.6, 0, 1.6]) { box(.22, .62, 1.1, M.frame, CR.x + dx, .58, CR.z); box(.5, .08, .9, M.rubber, CR.x + dx, .92, CR.z, scene, false); }
// a turntable clamp in the middle
const cradleHead = new T.Group(); cradleHead.position.set(CR.x, .96, CR.z); scene.add(cradleHead);
cyl(.45, .06, M.frame, 0, .03, 0, 'y', cradleHead, 28);
const benchMed = new T.Group(); cradleHead.add(benchMed); benchMed.rotation.y = -Math.PI / 2;
pickable(box(4.6, 1.6, 1.6, HIDE, CR.x, .8, CR.z, scene, false), 'cradle', 0);
solid(CR.x - 2.3, CR.x + 2.3, CR.z - .7, CR.z + .7);
const BUF = { x: 5.6, z: 1.65 };
box(4.0, .7, .8, M.frame, BUF.x, .35, BUF.z); box(4.05, .05, .85, M.rubber, BUF.x, .72, BUF.z, scene, false);
solid(BUF.x - 2.05, BUF.x + 2.05, BUF.z - .45, BUF.z + .45);
traySpot.ship = i => new T.Vector3(BUF.x - 1.35 + (i % 3) * 1.35, .76, BUF.z - .18 + Math.floor(i / 3) * .36);
pickable(box(4.0, .9, .9, HIDE, BUF.x, .45, BUF.z, scene, false), 'buffer', 0);
sign('ЛОЖЕМЕНТ', 'детали для стапеля', 1.4, .26, BUF.x, .55, BUF.z + .41);

// ---------- machines ----------
const machines = {};
function machineDisplay(id, w, h) { return board(w, h, 600, (g, W, H) => drawMachine(g, W, H, id)); }
function buildSmallMachine(id, x) {
  const kind = MACHINES[id].kind, g = new T.Group(); g.position.set(x, 0, -5.6); scene.add(g);
  box(1.5, 1.0, .75, M.paint, 0, .5, 0, g); box(1.52, .04, .77, M.frame, 0, 1.0, 0, g);
  const spin = new T.Group(); g.add(spin); let work;
  if (kind === 'lathe') {
    box(1.1, .1, .3, M.frame, 0, 1.08, -.05, g); box(.3, .32, .34, M.paint, -.52, 1.2, -.05, g); box(.18, .2, .2, M.paint, .48, 1.16, -.05, g);
    spin.position.set(-.33, 1.21, -.05); const chuck = cyl(.09, .08, M.plate, 0, 0, 0, 'x', spin); for (let i = 0; i < 3; i++) { const j = box(.03, .05, .02, M.black, .02, 0, 0, spin); j.position.set(.02, Math.cos(i * 2.1) * .07, Math.sin(i * 2.1) * .07); }
    work = cyl(.03, .55, M.plate, .3, 0, 0, 'x', spin);
  } else if (kind === 'mill') {
    box(.2, .9, .2, M.paint, 0, 1.45, -.27, g); box(.3, .26, .36, M.paint, 0, 1.62, -.12, g);
    spin.position.set(0, 1.42, -.05); cyl(.025, .12, M.plate, 0, 0, 0, 'y', spin); for (let i = 0; i < 4; i++) { const f = box(.008, .07, .03, M.plate, 0, -.04, 0, spin); f.rotation.y = i * Math.PI / 2; f.position.set(Math.cos(i * Math.PI / 2) * .02, -.04, Math.sin(i * Math.PI / 2) * .02); }
    work = box(.24, .06, .14, M.plate, 0, 1.06, -.05, g);
  } else {
    box(.12, .4, .3, M.paint, -.42, 1.2, -.05, g); box(.12, .4, .3, M.paint, .42, 1.2, -.05, g);
    spin.position.set(0, 1.22, -.05); cyl(.12, .7, std({ color: 0xb06433, metalness: 1, roughness: .28 }), 0, 0, 0, 'x', spin, 28);
    for (let i = 0; i < 9; i++) { const r = box(.004, .245, .008, M.black, -.3 + i * .075, 0, 0, spin, false); r.position.z = .121; }
    work = cyl(.01, .4, std({ color: 0xc07a46, metalness: 1, roughness: .3 }), 0, 1.5, .1, 'y', g);
  }
  const shield = box(1.2, .55, .015, M.glass, 0, 1.32, .2, g, false);
  const tray = box(.9, .05, .32, M.frame, 0, .9, .52, g); box(.9, .08, .02, M.frame, 0, .93, .68, g);
  const disp = machineDisplay(id, .62, .36); disp.position.set(.46, 1.65, .08); g.add(disp); disp.rotation.x = -.15;
  const lamp = box(.05, .05, .05, M.lampO, -.68, 1.62, .1, g, false);
  pickable(box(1.5, 1.7, .9, HIDE, 0, .85, .05, g, false), 'mach:' + id, 0);
  solid(x - .8, x + .8, -6, -5.1);
  sign(MACHINES[id].name.toUpperCase(), kind === 'lathe' ? 'точит валы, стволы, рельсы' : kind === 'mill' ? 'фрезерует корпуса и механику' : 'мотает обмотки и батареи', 1.3, .26, x, 2.25, -5.98);
  machines[id] = { id, g, spin, work, tray, disp, lamp, job: null, out: [], trayPos: (i) => new T.Vector3(x - .3 + i * .3, 1.0, -5.6 + .52), kind };
}
buildSmallMachine('lathe_s', -8.4); buildSmallMachine('mill_s', -6.4); buildSmallMachine('wind_s', -4.4);
function buildBigMachine(id, x) {
  const kind = MACHINES[id].kind, g = new T.Group(); g.position.set(x, 0, -6.4); scene.add(g);
  const spin = new T.Group(); g.add(spin); let work;
  if (kind === 'lathe') {
    box(2.6, .9, .9, M.paint, 0, .45, 0, g); box(2.4, .14, .5, M.frame, 0, .97, 0, g); box(.6, .9, .8, M.paint, -1.05, 1.35, 0, g); box(.4, .5, .5, M.paint, 1.05, 1.2, 0, g);
    spin.position.set(-.7, 1.38, 0); cyl(.22, .14, M.plate, 0, 0, 0, 'x', spin, 24); work = cyl(.09, 1.6, M.plate, .85, 0, 0, 'x', spin);
  } else {
    box(2.2, .7, 1.1, M.paint, 0, .35, 0, g); box(.25, 1.0, .5, M.paint, -.9, 1.2, 0, g); box(.25, 1.0, .5, M.paint, .9, 1.2, 0, g);
    spin.position.set(0, 1.35, 0); cyl(.32, 1.5, std({ color: 0xb06433, metalness: 1, roughness: .28 }), 0, 0, 0, 'x', spin, 32);
    for (let i = 0; i < 14; i++) { const r = box(.006, .65, .01, M.black, -.7 + i * .108, 0, 0, spin, false); r.position.z = .322; }
    work = cyl(.02, .9, std({ color: 0xc07a46, metalness: 1, roughness: .3 }), 0, 2.2, .3, 'y', g);
  }
  const disp = machineDisplay(id, .9, .5); disp.position.set(.5, 2.15, .3); g.add(disp);
  const lamp = box(.08, .08, .08, M.lampO, -1.2, 2.1, .3, g, false);
  // output pallet in front
  box(1.6, .14, 1.0, M.wood, 0, .07, 1.35, g);
  const tray = box(1.6, .02, 1.0, M.wood, 0, .15, 1.35, g, false);
  pickable(box(2.6, 2.2, 1.2, HIDE, 0, 1.1, 0, g, false), 'mach:' + id, 0);
  solid(x - 1.35, x + 1.35, -7, -5.75); solid(x - .8, x + .8, -5.6, -4.5);
  sign(MACHINES[id].name.toUpperCase(), kind === 'lathe' ? 'крупные стволы, казённики, рельсы' : 'батареи, приводы, контроллеры', 1.8, .3, x, 3.05, -6.9);
  machines[id] = { id, g, spin, work, tray, disp, lamp, job: null, out: [], trayPos: (i) => new T.Vector3(x - .45 + (i % 2) * .9, .32, -6.4 + 1.2 + Math.floor(i / 2) * .5), kind };
}
buildBigMachine('lathe_b', 2.7); buildBigMachine('wind_b', 7.0);

// ---------- material rack and standard shelf ----------
const bins = {};
const rackG = new T.Group(); rackG.position.set(0, 0, -7.6); scene.add(rackG);
box(2.6, 2.1, .7, M.frame, 0, 1.05, -.25, rackG); solid(-1.35, 1.35, -8.3, -7.1);
for (let gi = 0; gi < 3; gi++) box(2.6, .04, .7, M.paint, 0, .35 + gi * .62, 0, rackG);
MAT_ORDER.forEach((mk, mi) => GRADES.forEach((gr, gi) => {
  const x = -1.04 + mi * .52, y = .38 + (2 - gi) * .62;
  const ing = new T.Group(); ing.position.set(x, y, .1); rackG.add(ing);
  const n = gi === 2 ? 3 : 5;
  for (let k = 0; k < n; k++) { const b = box(.34, .07, .12, matFor(mk, gr.q), 0, .04 + Math.floor(k / 2) * .075, (k % 2) * .13 - .06, ing); b.rotation.y = (k * .07) % .1; }
  const tag = board(.42, .16, 512, (g, w, h) => drawBinTag(g, w, h, mk, gi)); tag.position.set(x, y - .07, .36); rackG.add(tag);
  pickable(box(.46, .5, .5, HIDE, x, y + .2, .1, rackG, false), `bin:${mk}:${gi}`, 0);
  bins[mk + ':' + gi] = { ing, tag };
}));
sign('МАТЕРИАЛ', 'сорт = качество узла', 1.6, .3, 0, 2.5, -7.6 + .12);
function drawBinTag(g, w, h, mk, gi) {
  const gr = GRADES[gi]; g.fillStyle = '#151a20'; g.fillRect(0, 0, w, h); g.fillStyle = gr.tag; g.fillRect(0, 0, w * .06, h);
  g.fillStyle = '#ece7dc'; g.font = `600 ${h * .38}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(MATS[mk].name, w * .1, h * .32);
  g.fillStyle = gr.tag; g.font = `600 ${h * .32}px ${MONO}`; const left = stockLeft(mk, gi);
  g.fillText(`Q${gr.q} ${gr.name}${left === Infinity ? '' : ' · ' + left + ' шт'}`, w * .1, h * .74);
}
const shelfG = new T.Group(); shelfG.position.set(-2.9, 0, -7.6); scene.add(shelfG); solid(-4.15, -1.65, -8.3, -7.1);
box(2.5, 1.9, .6, M.stdPaint, 0, .95, -.2, shelfG); box(2.5, .04, .6, M.frame, 0, 1.0, 0, shelfG); box(2.5, .04, .6, M.frame, 0, 1.5, 0, shelfG);
const stdShelfMesh = {};
STD_HAND.forEach((sid, i) => {
  const x = -.9 + (i % 4) * .6, y = i < 4 ? 1.04 : 1.54; const g = new T.Group(); g.position.set(x, y, .05); shelfG.add(g);
  for (let k = 0; k < 3; k++) { const m = buildPartMesh(null, 'hand', sid); restOn(m, 0, 0, k * .1 - .1); g.add(m); }
  pickable(box(.5, .4, .5, HIDE, x, y + .15, .05, shelfG, false), 'shelf:' + sid, 0);
  const tag = board(.5, .12, 512, signDraw(STD[sid].name.replace(/^.*?(СТ-\S+)/, '$1'), null, '#ece7dc', '#20281c', '#9bb85a')); tag.position.set(x, y - .07, .31); shelfG.add(tag);
  stdShelfMesh[sid] = g;
});
sign('СТАНДАРТ', 'готовые модули, Q500', 1.3, .3, -2.9, 2.15, -7.6 - .45);

// heavy standard modules on a pallet for the hoist
const heavyG = new T.Group(); heavyG.position.set(10.3, 0, -7.2); scene.add(heavyG); solid(8.8, 11.8, -8.6, -5.9);
box(3.0, .14, 2.6, M.wood, 0, .07, 0, heavyG);
const heavyPos = i => new T.Vector3(-1.15 + i * .575, .14, -.3);
STD_SHIP.forEach((sid, i) => {
  const p = heavyPos(i), m = buildPartMesh(null, 'ship', sid); restOn(m, p.x, p.y, p.z); heavyG.add(m);
  const t = board(.55, .16, 512, signDraw(STD[sid].name.replace(/^.*?(СТ-\S+)/, '$1'), STD[sid].kg + ' кг', '#ece7dc', '#20281c', '#9bb85a')); t.position.set(p.x, .9, .25); heavyG.add(t);
  pickable(box(.55, 1.2, 1.2, HIDE, p.x, .6, -.2, heavyG, false), 'hstd:' + sid, 0);
});
sign('СТАНДАРТ · ТЯЖЁЛОЕ', 'больше 25 кг поднимает таль', 2.4, .36, 10.3, 2.2, -8.83);

// ---------- course boards: the lesson in the room ----------
const courseBoard = board(2.6, 1.5, 420, (g, w, h) => drawCourse(g, w, h)); courseBoard.position.set(SB.x, 2.75, SB.z - .55);
box(.03, 1.2, .03, M.frame, SB.x - 1.25, 3.4, SB.z - .58, scene, false); box(.03, 1.2, .03, M.frame, SB.x + 1.25, 3.4, SB.z - .58, scene, false);
const courseBoard2 = board(2.2, 1.27, 420, (g, w, h) => drawCourse(g, w, h)); courseBoard2.position.set(CR.x, 3.2, -3.6);
box(.03, 1.2, .03, M.frame, CR.x - 1.05, 4.0, -3.63, scene, false); box(.03, 1.2, .03, M.frame, CR.x + 1.05, 4.0, -3.63, scene, false);
sign('МАЛЫЙ ВЕРСТАК', 'ручное оружие: свободная сборка', 2.2, .32, SB.x, 3.7, SB.z - .55);
sign('СРЕДНИЙ ВЕРСТАК · СТАПЕЛЬ', 'корабельные орудия, модули стандарта', 2.4, .32, CR.x, 4.05, -3.6);

// ---------- bridge crane (таль) ----------
const crane = { hx: 9.5, hz: -1, hy: 4.6, load: null, anim: null, park: [9.8, 1.0] };
box(10.5, .25, .25, M.yellow, 6.5, 5.7, -7.4, scene, false); box(10.5, .25, .25, M.yellow, 6.5, 5.7, 2.4, scene, false);
const craneBridge = box(.3, .32, 10, M.yellow, 9.5, 5.55, -2.5); const craneTrolley = box(.6, .3, .5, M.black, 9.5, 5.3, -1);
const craneCable = cyl(.012, 1, M.black, 9.5, 5, -1, 'y', scene, 6); const craneHook = new T.Group(); scene.add(craneHook);
box(.22, .12, .1, M.yellow, 0, 0, 0, craneHook); cyl(.05, .02, M.frame, 0, -.1, 0, 'x', craneHook, 12, .05);
const craneLoad = new T.Group(); craneHook.add(craneLoad); craneLoad.position.y = -.2;
const pendant = cyl(.006, 1.8, M.black, 0, 0, 0, 'y', scene, 4); const pendantBox = box(.08, .16, .06, M.yellow, 0, 0, 0, scene, false);

// ---------- pult and ship tablo ----------
const PU = { x: 9.2, z: 2.4 };
box(1.5, .95, .6, M.paint, PU.x, .48, PU.z); const pultTop = box(1.55, .05, .7, M.black, PU.x, 1.0, PU.z - .02); pultTop.rotation.x = .25; solid(PU.x - .8, PU.x + .8, PU.z - .35, PU.z + .35);
const pultBtns = {};
[['pult_test', 'ИСПЫТАНИЕ', 0x3c8c5a], ['pult_proof', 'ПРОБА 125%', 0xc23a2e], ['pult_stamp', 'КЛЕЙМО', 0xc9a14a]].forEach(([id, label, col], i) => {
  const x = PU.x - .45 + i * .45; const m = cyl(.065, .05, std({ color: col, metalness: .3, roughness: .35, emissive: col, emissiveIntensity: .25 }), x, 1.06, PU.z + .02);
  pickable(m, id); pultBtns[id] = m; const b = board(.38, .07, 512, signDraw(label)); b.position.set(x, 1.04, PU.z + .2); b.rotation.x = -Math.PI / 2 + .25; scene.add(b);
});
const shipTablo = board(2.0, .95, 620, (g, w, h) => drawShipTablo(g, w, h)); shipTablo.position.set(PU.x, 2.85, PU.z - .45);
box(.04, 2, .04, M.frame, PU.x - .9, 1.9, PU.z - .48); box(.04, 2, .04, M.frame, PU.x + .9, 1.9, PU.z - .48);

// ---------- bay door, space, the target hulk ----------
const bayDoor = box(.2, 5, 7, M.frame, 12.05, 2.5, -.5); for (let i = 0; i < 8; i++) box(.24, .06, 7, M.yellow, 12.05, .3 + i * .6, -.5, scene, false);
const shieldMat = new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
const bayShield = new T.Mesh(new T.PlaneGeometry(7, 5), shieldMat); bayShield.rotation.y = Math.PI / 2; bayShield.position.set(12.2, 2.5, -.5); scene.add(bayShield);
sign('СТВОР · ИСПЫТАНИЯ', 'цель: остов «Борей», 320 м', 2.6, .34, 11.95, 5.55, -.5, -Math.PI / 2);
{
  const n = TEST ? 10 : 2200, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = rand() * 2 - 1, a = rand() * 6.283, r = 1200; const s = Math.sqrt(1 - u * u); pos[i * 3] = Math.abs(Math.cos(a) * s * r) + 200; pos[i * 3 + 1] = u * r; pos[i * 3 + 2] = Math.sin(a) * s * r; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xdfe8ff, size: 1.8, sizeAttenuation: false, fog: false })));
  const planet = new T.Mesh(new T.SphereGeometry(500, 48, 24), new T.MeshStandardMaterial({ color: 0x2b4a63, roughness: .9, fog: false, emissive: 0x0a1622, emissiveIntensity: .6 }));
  planet.position.set(1600, -700, 900); scene.add(planet);
}
const HULK = { x: 320, y: 1.3, z: -1 };
const hulk = new T.Group(); hulk.position.set(HULK.x, HULK.y, HULK.z); scene.add(hulk);
const hulkMat = std({ color: 0x59616b, roughness: .7, metalness: .6, fog: false }), hulkDark = std({ color: 0x2a2f36, roughness: .8, metalness: .4, fog: false });
const hulkFace = new T.Mesh(new T.BoxGeometry(2, 18, 46), hulkMat); hulk.add(hulkFace);
[[0, 9, 0, 6, 4, 30], [4, -6, 8, 8, 6, 14], [-2, 2, -18, 5, 10, 8], [3, -2, 20, 4, 8, 10]].forEach(([x, y, z, w, h, d]) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), hulkDark); m.position.set(x, y, z); hulk.add(m); });
const hulkSun = new T.DirectionalLight(0xfff2dc, 1.2); hulkSun.position.set(200, 300, -200); hulkSun.target = hulk; scene.add(hulkSun);
const hulkMarks = new T.Group(); hulk.add(hulkMarks);

// ---------- range ----------
const RG = { lineX: -13.6, z0: 1, z1: 5 };
box(58, .1, 6, M.floor, -41, -.05, 3); box(58, .2, 6, M.wallDark, -41, 3.3, 3, scene, false);
box(58, 3.3, .3, M.wall, -41, 1.65, -.15); box(58, 3.3, .3, M.wall, -41, 1.65, 6.15);
for (let x = -16; x > -70; x -= 4) { box(.12, 3.2, .1, M.frame, x, 1.6, .05, scene, false); box(.12, 3.2, .1, M.frame, x, 1.6, 5.95, scene, false); box(.4, .6, 6, M.wallDark, x, 3.0, 3, scene, false); }
const backstop = box(.6, 3.2, 6, std({ color: 0x5d4a36, roughness: 1 }), -70, 1.6, 3); // sand berm
box(.6, 1.05, 4, M.wood, -14.4, .53, 3); box(.66, .05, 4.06, M.black, -14.4, 1.07, 3, scene, false); // firing counter
box(2.4, 2.6, .08, M.paint, -13.2, 1.3, 1.0); box(2.4, 2.6, .08, M.paint, -13.2, 1.3, 5.0);
solid(-14.8, -14.1, 1, 5);
const rangeHit = [];
function plate(id, x, z, r, label) {
  cyl(.03, 1.3, M.frame, x + .06, .65, z, 'y'); const p = cyl(r, .03, std({ color: 0xd37a3a, metalness: .5, roughness: .5 }), x, 1.4, z, 'x', scene, 32);
  p.userData.target = id; rangeHit.push(p); const s = board(.6, .2, 512, signDraw(label)); s.position.set(x + .1, .3, z); s.rotation.y = Math.PI / 2;
  return p;
}
const plates = { p10: plate('p10', -23.6, 1.6, .15, '10 м'), p25: plate('p25', -38.6, 3.0, .2, '25 м · кучность'), p50: plate('p50', -63.6, 2.2, .3, '50 м') };
const steelWall = box(.04, 1.6, 1.2, M.plate, -28.6, 1.4, 4.5); steelWall.userData.target = 'wall'; rangeHit.push(steelWall);
box(.3, .8, 1.2, M.frame, -28.6, .4, 4.5); const sw = board(.9, .2, 512, signDraw('СТАЛЬ 40 мм', 'рейлган: только полный заряд')); sw.position.set(-28.55, 2.4, 4.5); sw.rotation.y = Math.PI / 2;
const witness = box(.01, 1.4, 1.0, std({ color: 0xc9c2b4, roughness: .8 }), -32, 1.4, 4.5); witness.userData.target = 'witness'; rangeHit.push(witness);
backstop.userData.target = 'backstop'; rangeHit.push(backstop);
// chronograph frame just downrange
const chrono = new T.Group(); chrono.position.set(-16.2, 0, 3); scene.add(chrono);
for (const z of [-1.3, 1.3]) cyl(.02, 1.6, M.frame, 0, .8, z, 'y', chrono); cyl(.015, 2.6, M.frame, 0, 1.6, 0, 'z', chrono); cyl(.015, 2.6, M.frame, -.4, 1.6, 0, 'z', chrono);
const chronoLed = box(.02, .06, .3, M.lampO, .02, 1.62, 0, chrono, false);
const rangeTablo = board(2.6, 1.0, 600, (g, w, h) => drawRangeTablo(g, w, h)); rangeTablo.position.set(-15.4, 2.65, 3); rangeTablo.rotation.y = Math.PI / 2;
sign('ОГНЕВОЙ РУБЕЖ', 'стрельба только отсюда', 2.2, .32, -11.98, 3.4, 3, Math.PI / 2);

// ---------- proof chamber and stamp press ----------
const PC = { x: -10.4, z: 7.3 };
// a hollow armoured box: the proof shot happens inside, a camera in the corner films it (critique ПВ-024 §4.3)
const pcSteel = std({ color: 0x3b444e, metalness: .7, roughness: .45 }), pcInner = std({ color: 0x5a6068, metalness: .3, roughness: .7 });
{ const cx = PC.x, cy = 1.15, cz = PC.z + .2, w = 1.8, h = 2.3, d = 1.6, t = .06;
  box(w, h, t, pcSteel, cx, cy, cz + d / 2 - t / 2); box(t, h, d, pcSteel, cx - w / 2 + t / 2, cy, cz); box(t, h, d, pcSteel, cx + w / 2 - t / 2, cy, cz);
  box(w, t, d, pcSteel, cx, h - t / 2, cz); box(w, t, d, pcSteel, cx, t / 2, cz);
  box(.3, h, t, pcSteel, cx - .75, cy, cz - d / 2 + t / 2); box(.3, h, t, pcSteel, cx + .75, cy, cz - d / 2 + t / 2); box(1.2, .6, t, pcSteel, cx, 2.0, cz - d / 2 + t / 2); box(1.2, .6, t, pcSteel, cx, .3, cz - d / 2 + t / 2);
  // inside: pale liner, a backstop with a bullet trap, a strip light under the ceiling
  box(w - .14, h - .14, .02, pcInner, cx, cy, cz + d / 2 - t - .01, scene, false); box(.9, .9, .12, M.black, cx, 1.25, cz + d / 2 - .16, scene, false);
  box(1.2, .03, .05, M.lampC, cx, h - .1, cz + .1, scene, false);
  box(.5, .08, .4, M.frame, cx, 1.1, PC.z - .1, scene, false); }
solid(PC.x - .95, PC.x + .95, PC.z - .7, PC.z + 1.1);
const pcDoor = box(1.2, 1.4, .06, M.frame, PC.x, 1.3, PC.z - .62); const pcWin = box(.5, .3, .02, M.glass, PC.x, 1.7, PC.z - .66, scene, false);
const pcMount = new T.Group(); pcMount.position.set(PC.x, 1.25, PC.z - .1); pcMount.rotation.y = Math.PI / 2; scene.add(pcMount);
// the chamber light lives inside and reaches no further than its walls; the shot itself flashes it up
const pcFlash = new T.PointLight(0xffe2c4, 2.2, 1.9, 2); pcFlash.position.set(PC.x - .4, 1.9, PC.z + .3); scene.add(pcFlash);
pickable(box(1.9, 2.3, 1.8, HIDE, PC.x, 1.15, PC.z + .1, scene, false), 'proof', 0);
// the control desk stands 2.5 m from the door behind a blast shield with a viewing slit (MIL-STD style test cell);
// the status lamp on the shield: green ready, red while the chamber is under pressure
const PCD = { x: PC.x + 1.95, z: PC.z - 2.25 };
const pcDesk = new T.Group(); pcDesk.position.set(PCD.x, 0, PCD.z); pcDesk.rotation.y = Math.atan2(PC.x - PCD.x, (PC.z - .62) - PCD.z); scene.add(pcDesk);
{ const g = pcDesk, z = .5, t = .14, sh = std({ color: 0x4a5058, metalness: .6, roughness: .5 });
  box(.4, 2.1, t, sh, -.5, 1.05, z, g); box(.4, 2.1, t, sh, .5, 1.05, z, g); box(.6, 1.42, t, sh, 0, .71, z, g); box(.6, .48, t, sh, 0, 1.86, z, g);
  box(.62, .22, .03, M.glass, 0, 1.53, z, g, false);
  for (const x of [-.3, .3]) box(.04, .22, t + .02, M.safeRed || M.red, x, 1.53, z, g, false);
  box(.9, .8, .45, sh, 0, .4, -.05, g); const top = box(.95, .04, .5, M.black, 0, .82, -.05, g); top.rotation.x = -.2; }
const proofBtn = cyl(.055, .05, M.red, 0, .87, -.02, 'y', pcDesk); pickable(proofBtn, 'proofbtn');
const pcDeskLamp = box(.12, .12, .05, M.lampO, .5, 1.53, .41, pcDesk, false);   // beside the slit, where the eye already is
solid(PCD.x - .9, PCD.x, PCD.z - .2, PCD.z + .9); solid(PCD.x - .1, PCD.x + .45, PCD.z - .55, PCD.z + .2);
{ const b = board(.62, .12, 512, signDraw('ПУЛЬТ ПРОБЫ')); b.position.set(0, 1.74, .43); b.rotation.y = Math.PI; pcDesk.add(b); }
sign('КАМЕРА ПРОБЫ', 'выстрел 125%: держит ли узел давление', 1.9, .32, PC.x, 2.6, PC.z - .63);
const SP = { x: -7.9, z: 7.8 };
box(.9, .9, .7, M.paint, SP.x, .45, SP.z); box(.2, 1.6, .5, M.paint, SP.x, 1.6, SP.z + .25); box(.9, .25, .6, M.paint, SP.x, 2.3, SP.z); solid(SP.x - .5, SP.x + .5, SP.z - .4, SP.z + .5);
const stampRam = box(.16, .4, .16, M.plate, SP.x, 1.85, SP.z - .05); box(.5, .05, .4, M.black, SP.x, .92, SP.z - .05, scene, false);
pickable(box(1, 2.5, .9, HIDE, SP.x, 1.25, SP.z, scene, false), 'stamp', 0);
sign('КЛЕЙМО СТ-К', 'после пробы: вещь стандарта', 1.6, .3, SP.x, 2.75, SP.z - .32);

// ---------- weapon rack (pyramid) and passport board ----------
const rackSlots = [];
const wr = new T.Group(); wr.position.set(-11.55, 0, -2.6); scene.add(wr); solid(-12, -11.1, -4.4, -.8);
box(.5, .12, 3.4, M.wood, 0, .5, 0, wr); box(.5, .1, 3.4, M.wood, 0, 1.9, 0, wr); box(.08, 2, 3.4, M.wood, -.2, 1.0, 0, wr);
for (let i = 0; i < 6; i++) {
  const z = -1.4 + i * .56; box(.3, .04, .08, M.frame, .05, 1.88, z, wr, false);
  const anchor = new T.Group(); anchor.position.set(.08, 1.1, z); anchor.rotation.set(Math.PI / 2, 0, 0); wr.add(anchor);
  pickable(box(.4, 1.5, .5, HIDE, .1, 1.2, z, wr, false), 'rack:' + i, 0); rackSlots.push(anchor);
}
sign('ПИРАМИДА', 'готовое оружие', 1.4, .28, -11.97, 2.45, -2.6, Math.PI / 2);
const passBoard = board(3.4, 1.8, 440, (g, w, h) => drawPassports(g, w, h)); passBoard.position.set(-11.96, 2.0, -6.4); passBoard.rotation.y = Math.PI / 2;
sign('ПАСПОРТА ВЕЩЕЙ', 'заявлено → измерено → проба → клеймо', 2.4, .3, -11.96, 3.15, -6.4, Math.PI / 2);
