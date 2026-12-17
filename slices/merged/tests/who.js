// what is at given NDC points of the seat view: node tests/who.js cp x,y x,y ...
const { load } = require('./harness'); const ctx = load(), s = ctx.__slice, T = ctx.THREE;
const cp = process.argv[2] || 'seat';
s.applyCheckpoint(cp); s.S.power = true; s.P.look.yaw = 0; s.P.look.pitch = +(process.env.PITCH || -.18); s.tick(1 / 60, 5);
s.scene.updateMatrixWorld(true); s.camera.aspect = 1600 / 738; s.camera.updateProjectionMatrix(); s.camera.updateMatrixWorld();
const objs = []; s.SHIP.traverse(o => { if (o.isMesh) objs.push(o); });
const rc = new T.Raycaster(); rc.far = 6;
for (const a of process.argv.slice(3)) { const [x, y] = a.split(',').map(Number); rc.setFromCamera(new T.Vector2(x, y), s.camera);
  const h = rc.intersectObjects(objs, false).find(h => { let m = h.object.material; if (Array.isArray(m)) m = m[h.face.materialIndex]; if (!m || m.visible === false || m.transparent) return false; for (let o = h.object; o; o = o.parent) if (o.visible === false) return false; return true; });
  if (!h) { console.log(a, '-'); continue; } let o = h.object; const B = s.PERF.batches.find(b => b.m === o);
  if (B) { let best = null, bd = 1e9; for (const m of B.list) { const d = new T.Box3().setFromObject(m).distanceToPoint(h.point); if (d < bd) { bd = d; best = m; } } o = best; }
  const bb = new T.Box3().setFromObject(o); const p = s.SHIP.worldToLocal(h.point.clone());
  console.log(a, 'd', h.distance.toFixed(2), o.geometry.type, JSON.stringify(o.geometry.parameters || {}).slice(0, 60), 'hit', p.toArray().map(v => v.toFixed(2)).join(','), 'col', o.material.color && o.material.color.getHexString(), B ? 'batched' : '');
}
