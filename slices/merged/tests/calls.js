// Estimated draw calls for a pose, by owner: every visible mesh, sprite, line or points in the camera frustum is one call
// per material group. No WebGL here, so shadow passes are not counted; the stand gives the real number.
//   node tests/calls.js <checkpoint> <ticks> [x,y,z lookx,looky,lookz fov]   (free camera pose in world space, like the stand)
const { load } = require('./harness');
const ctx = load(), s = ctx.__slice, T = ctx.THREE;
const [cp = 'unload', ticks = '60', pos, look, fov] = process.argv.slice(2);
s.applyCheckpoint(cp); if (s.perfInit && !s.PERF.batches.length) s.perfInit();
for (let i = 0; i < +ticks; i++) s.tick(1 / 30);
const C = s.camera; C.aspect = 1600 / 738;
if (pos) { C.position.set(...pos.split(',').map(Number)); C.lookAt(new T.Vector3(...look.split(',').map(Number))); C.fov = +(fov || 62); }
C.updateProjectionMatrix(); s.scene.updateMatrixWorld(true); C.updateMatrixWorld();
const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse));
const eff = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const by = {}; let n = 0; const tex = new Set();
const label = o => o.name || (o === s.SHIP ? 'SHIP' : o.type + '#' + (o.parent ? o.parent.children.indexOf(o) : 0) + '(' + o.children.length + ')');
const DEPTH = +(process.env.DEPTH || 2);
const owner = o => { const ch = []; for (let p = o; p && p !== s.scene; p = p.parent) ch.push(p); ch.reverse(); return ch.slice(0, DEPTH).map(label).join('/') + (o.userData.perfBatch ? ' [batch]' : ''); };
s.scene.traverse(o => {
  if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints) || !o.layers.test(C.layers) || !eff(o)) return;
  if (o.frustumCulled !== false) { if (o.isSprite) { const w = o.getWorldPosition(new T.Vector3()); if (!fr.containsPoint(w)) return; } else if (!fr.intersectsObject(o)) return; }
  if (o.isMesh && !o.isInstancedMesh && o.layers.mask === 1 && o.geometry) {   // the game's detail culling: under ~4 px wide, not drawn
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const sp = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
    if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) <= 2 && sp.radius < .0026 / Math.tan(C.fov * Math.PI / 360) * sp.center.distanceTo(C.position)) return;
  }
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const k = Array.isArray(o.material) ? o.geometry.groups.filter(g => o.material[g.materialIndex] && o.material[g.materialIndex].visible !== false).length : 1;
  for (const m of mats) for (const key of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[key]) tex.add(m[key].uuid);
  const w = owner(o); by[w] = (by[w] || 0) + k; n += k;
});
console.log(JSON.stringify({ cp, calls: n, textures: tex.size }));
Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOP || 25)).forEach(([k, v]) => console.log(String(v).padStart(5), k));
