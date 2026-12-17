// The view from the pilot seat at rest: how much of the frame is open space (through glass) and what blocks the rest.
// Rays from the eye on a grid; a ray is "blocked" when its first hit is an opaque ship mesh within 6 m (the canopy glass,
// invisible pick boxes and anything outside the ship do not count: the hangar behind the glass is the view, not a blocker).
// Prints (map: # cockpit within 2.2 m, + hull beyond the glass): open share of the frame, glass height share in the centre columns, the bottom band height (screens, dash), the
// widest strut in a row at 40% height, and the share of rays blocked.
const { load } = require('./harness');
const ctx = load(), s = ctx.__slice, T = ctx.THREE;
const cp = process.argv[2] || 'seat', W = 1600, H = 738, NX = 160, NY = 74;
s.applyCheckpoint(cp); s.S.power = true; s.P.look.yaw = 0; s.P.look.pitch = -.18; s.tick(1 / 60, 5);
s.scene.updateMatrixWorld(true); s.camera.aspect = W / H; s.camera.updateProjectionMatrix(); s.camera.updateMatrixWorld();
const objs = []; s.SHIP.traverse(o => { if (o.isMesh && o.layers.test(s.camera.layers)) objs.push(o); });
const opaque = (h) => { let m = h.object.material; if (Array.isArray(m)) m = m[h.face.materialIndex]; if (!m || m.visible === false || m.transparent || m.opacity < .99 || m.colorWrite === false) return false;
  for (let o = h.object; o; o = o.parent) if (o.visible === false) return false; return true; };
const rc = new T.Raycaster(); rc.far = 6; const NEAR = 2.2;   // closer than this is the cockpit itself (screens, dash); beyond is the sill and nose seen through the glass
const grid = []; let blocked = 0;
for (let j = 0; j < NY; j++) { const row = []; for (let i = 0; i < NX; i++) {
  rc.setFromCamera(new T.Vector2((i + .5) / NX * 2 - 1, 1 - (j + .5) / NY * 2), s.camera);
  const h = rc.intersectObjects(objs, false).find(opaque); const b = h ? (h.distance < NEAR ? 2 : 1) : 0; row.push(b); if (b) blocked++; } grid.push(row); }
const cols = []; for (let i = Math.round(NX * .3); i < Math.round(NX * .7); i++) cols.push(i);
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
const glassH = med(cols.map(i => grid.filter(r => !r[i]).length / NY));
const bottom = med(cols.map(i => { let k = 0; for (let j = NY - 1; j >= 0 && grid[j][i] === 2; j--) k++; return k / NY; }));
const sill = med(cols.map(i => { let k = 0; for (let j = NY - 1; j >= 0 && grid[j][i]; j--) k++; return k / NY; }));
const top = med(cols.map(i => { let k = 0; for (let j = 0; j < NY && grid[j][i]; j++) k++; return k / NY; }));
let strut = 0; const r40 = grid[Math.round(NY * .4)]; for (let i = 0, run = 0; i <= NX; i++) { if (i < NX && r40[i]) run++; else { if (run && run < NX * .3) strut = Math.max(strut, run); run = 0; } }
const res = { cp, glassH: +glassH.toFixed(3), bottomBand: +bottom.toFixed(3), sill: +sill.toFixed(3), topBand: +top.toFixed(3), widestStrut: +(strut / NX).toFixed(3), blocked: +(blocked / (NX * NY)).toFixed(3) };
console.log(JSON.stringify(res));
if (process.argv.includes('--map')) for (let j = 0; j < NY; j += 2) console.log(grid[j].filter((_, i) => i % 2 === 0).map(b => b === 2 ? '#' : b ? '+' : '.').join(''));
const ok = res.glassH >= .6 && res.bottomBand <= .25 && res.widestStrut <= .04 && res.blocked <= .3;
console.log(ok ? 'VIEW OK' : 'VIEW FAIL'); process.exitCode = ok ? 0 : 1;
