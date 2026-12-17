
// ---------- draw-call budget (critique §4.12): static shop meshes merged by material; shadows only inside lamp cones ----------
// A mesh joins a batch only if it hangs straight off the scene, nothing picks or shoots it, and it keeps still.
// The originals stay in the scene on a hidden layer; if the game ever moves, swaps or hides one, its batch dissolves
// back into the originals on the next frame, so a forgotten moving part can never freeze in place.
const BATCH = { buckets: [], merged: 0, hidden: 31, casters: 0 };
function inShadowCone(m) {
  if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
  const c = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld), r = m.geometry.boundingSphere.radius * m.scale.x;
  for (const s of shadowSpots) {
    const p = s.position, t = s.target.position, ax = t.clone().sub(p).normalize(), v = c.clone().sub(p), d = v.dot(ax);
    const far = s.shadow.camera.far < 400 ? s.shadow.camera.far : (s.distance || 30);
    if (d < -r || d > far + r) continue;
    const off = Math.sqrt(Math.max(0, v.lengthSq() - d * d)); if (off - r <= Math.tan(s.angle) * Math.max(d, 0) + .05) return true;
  }
  return false;
}
function mergeGeos(list) {
  let nv = 0, ni = 0; for (const m of list) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  const v = new T.Vector3(), nm = new T.Matrix3(); let ov = 0, oi = 0;
  for (const m of list) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U2 = g.attributes.uv; nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos.set([v.x, v.y, v.z], (ov + i) * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (ov + i) * 3);
      if (U2) { uv[(ov + i) * 2] = U2.getX(i); uv[(ov + i) * 2 + 1] = U2.getY(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov; else for (let i = 0; i < P.count; i++) idx[oi + i] = i + ov;
    ov += P.count; oi += g.index ? g.index.count : P.count;
  }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2)); out.setIndex(new T.BufferAttribute(idx, 1));
  out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}
function batchChain(m) { const a = []; for (let o = m; o && o !== scene; o = o.parent) a.push(o); return a; }
function chainVisible(ch) { for (const o of ch) if (!o.visible) return false; return true; }
// The environment's warm ceiling panel lit every upward matte surface from above and washed the shop to cream.
// Reflections matter on metal; matte paint, wood and the mat take half (the mat a quarter) of the ambient image.
function dimMatteEnv() {
  const seen = new Set();
  scene.traverse(o => { const m = o.material; if (!m || Array.isArray(m) || seen.has(m) || !m.isMeshStandardMaterial) return; seen.add(m); if (m.metalness < .5 && m.envMapIntensity === 1) m.envMapIntensity = m === M.mat ? .25 : .5; });
}
function batchStatics() {
  if (TEST) return;
  dimMatteEnv();
  scene.updateMatrixWorld(true);
  const skip = new Set([...pickables, ...rangeHit]), groups = new Map();
  scene.traverse(m => {
    if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.children.length || Array.isArray(m.material)) return;
    const ch = batchChain(m); if (ch[ch.length - 1].parent !== scene) return;
    if (!chainVisible(ch) || ch.some(o => skip.has(o) || o.userData.noBatch || o.isCamera)) return;
    const g = m.geometry, mat = m.material; if (!g || !g.attributes.position || !g.attributes.normal || Object.keys(g.attributes).some(k => !['position', 'normal', 'uv'].includes(k))) return;
    if (mat.transparent || mat.userData.noBatch || m.renderOrder || m.layers.mask !== 1) return;
    const cast = m.castShadow && inShadowCone(m), key = mat.uuid + (cast ? 'c' : '') + (m.receiveShadow ? 'r' : '');
    if (!groups.has(key)) groups.set(key, { mat, cast, recv: m.receiveShadow, list: [] }); groups.get(key).list.push(m);
  });
  for (const b of groups.values()) {
    if (b.list.length < 2) { if (b.list[0].castShadow && !b.cast) b.list[0].castShadow = false; continue; }
    const mesh = new T.Mesh(mergeGeos(b.list), b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; mesh.userData.batch = 1; scene.add(mesh);
    b.mesh = mesh; b.chains = b.list.map(batchChain); b.snap = b.list.map(m => m.matrixWorld.elements.slice()); b.mats = b.list.map(m => m.material);
    for (const m of b.list) m.layers.set(BATCH.hidden);
    BATCH.buckets.push(b); BATCH.merged += b.list.length;
  }
  // whatever still draws alone casts a shadow only inside a shadow lamp's cone
  scene.traverse(o => { if (o.isMesh && o.castShadow && !o.userData.batch && o.layers.mask === 1 && o.parent === scene && !skip.has(o) && !inShadowCone(o)) o.castShadow = false; });
  scene.traverse(o => { if (o.isMesh && o.castShadow && o.layers.mask === 1) BATCH.casters++; });
}
// runs after the game logic each frame: any move, hide, material swap or re-parent of an original (or of a group above it) dissolves its batch
function batchWatch() {
  scene.updateMatrixWorld();
  for (const b of BATCH.buckets) {
    if (!b.mesh) { batchRetry(b); continue; }
    for (let i = 0; i < b.list.length; i++) {
      const m = b.list[i], ch = b.chains[i], s = b.snap[i], e = m.matrixWorld.elements;
      let moved = m.material !== b.mats[i] || ch[ch.length - 1].parent !== scene || ch[0].parent !== (ch[1] || scene) || !chainVisible(ch);
      for (let k = 0; !moved && k < 16; k++) if (Math.abs(e[k] - s[k]) > 1e-6) moved = true;
      if (moved) { batchDissolve(b); break; }
    }
  }
}
// A dissolved batch comes back once all its originals have kept still, visible and on their materials for 2 s
// (a machine finishes its job, a door stops): the shop returns to its budget instead of staying split for good.
function batchRetry(b) {
  let still = b.list.every((m, i) => m.material === b.mats[i] && chainVisible(b.chains[i]) && b.chains[i][b.chains[i].length - 1].parent === scene && m.parent === (b.chains[i][1] || scene));
  if (still && b.prev) for (let i = 0; still && i < b.list.length; i++) { const e = b.list[i].matrixWorld.elements, p = b.prev[i]; for (let k = 0; k < 16; k++) if (Math.abs(e[k] - p[k]) > 1e-6) { still = false; break; } }
  b.prev = b.list.map(m => m.matrixWorld.elements.slice());
  b.still = still ? (b.still || 0) + 1 : 0;
  if (b.still < 120) return;
  const mesh = new T.Mesh(mergeGeos(b.list), b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; mesh.userData.batch = 1; scene.add(mesh);
  b.mesh = mesh; b.snap = b.prev; b.prev = null; b.still = 0; for (const m of b.list) m.layers.set(BATCH.hidden); BATCH.merged += b.list.length; BATCH.dirty = true; BATCH.rebatched = (BATCH.rebatched || 0) + 1;
}
function batchDissolve(b) { BATCH.dirty = true; scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; for (const m of b.list) m.layers.set(0); BATCH.merged -= b.list.length; }
// Shadows redraw only where they can change. Each shadow lamp keeps its last map until something under it moves:
// the player walks into its pool, a weapon on a bench shifts (signature of the weapon groups), or a batch dissolves.
function weaponSig(w) {
  let h = 0; if (!w || !w.group) return 0;
  w.group.traverse(o => { if (o.isMesh && o.visible) { const e = o.matrixWorld.elements; h += e[12] * 1.3 + e[13] * 2.1 + e[14] * 3.7 + e[0] + e[5] * .7 + e[10] * .3 + 1; } });
  return Math.round(h * 1e4);
}
const _sw = new T.Vector3(), _sb = new T.Box3();
// A part's shadow is its silhouette: its big pieces cast, the fins, coil turns, pins and cables inside it don't. On the
// laser carbine 61 meshes cast and a lamp redraw cost 105 draw calls; the shape of the shadow on the mat is the same.
function trimShadows(w) {
  if (!w || !w.housing) return;
  for (const pt of [w.housing, ...Object.values(w.parts)]) {
    if (!pt || !pt.mesh || pt._shTrim === pt.mesh.children.length) continue; pt._shTrim = pt.mesh.children.length;
    const list = []; let big = 0;
    pt.mesh.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.tag || o.userData.ring) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.updateMatrixWorld(true); _sb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); const v = _sb.getSize(_sw), d = Math.max(v.x, v.y, v.z); list.push([o, d]); big = Math.max(big, d); });
    for (const [o, d] of list) if (o.castShadow && d < big * .6) o.castShadow = false;
  }
}
function shadowTick() {
  if (TEST) return;
  renderer.shadowMap.autoUpdate = true;
  // a change on a weapon redraws only the lamps that light that weapon (within 3.5 m of it), not every lamp near the
  // camera: the laser bench had 250 draw calls in a frame where all nearby shadows redrew (v3 report, 17 Dec)
  const c = camera.position, near = []; BATCH.sigs = BATCH.sigs || {};
  for (const k of ['hand', 'ship']) { const w = S.wpn[k]; const sig = weaponSig(w); if (sig !== BATCH.sigs[k]) { BATCH.sigs[k] = sig; trimShadows(w); if (w && w.group) near.push(w.group.getWorldPosition(new T.Vector3())); } }
  for (const s of shadowSpots) {
    s.shadow.autoUpdate = false; const t = s.target.position;
    const walk = (c.x - t.x) ** 2 + (c.z - t.z) ** 2 < 25 && !S.mode && BATCH.lastCam && (Math.abs(c.x - BATCH.lastCam.x) + Math.abs(c.z - BATCH.lastCam.z)) > 1e-4;
    const lit = near.some(p => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 < 12.25);
    if (!s.userData.once || BATCH.dirty || walk || lit) { s.shadow.needsUpdate = true; s.userData.once = true; }
  }
  BATCH.dirty = false; BATCH.lastCam = c.clone();
}
// Small canvas labels are unreadable past 9 m; they stop drawing there (checked every 10 frames).
const LABELS = { list: null, k: 0 };
function labelCull() {
  if (TEST) return;
  if (!LABELS.list) {
    LABELS.list = []; const skip = new Set([...pickables, ...rangeHit]);
    scene.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.map && !skip.has(o) && o.layers.mask === 1 && !o.userData.batch) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius * o.getWorldScale(new T.Vector3()).x; if (r < .6) LABELS.list.push(o); } });
  }
  if (++LABELS.k % 10) return;
  const c = camera.position, v = new T.Vector3();
  for (const o of LABELS.list) { o.getWorldPosition(v); const far = v.distanceToSquared(c) > 81; o.layers.set(far ? BATCH.hidden : 0); }
}
