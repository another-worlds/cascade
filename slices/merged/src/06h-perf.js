// ---------- frame budget ----------
// Three things cost most here: ~16 point lights shaded on every pixel, ~1300 draw calls, and two soft shadow maps
// redrawn every frame. Fixes, in that order:
// 1. Light pool. The scene's point lights stay as data (other code keeps setting their intensity); a fixed set of
//    six pooled lights copies the six that matter most to the camera right now. The shader count never changes,
//    so nothing recompiles, and swaps fade over a third of a second.
// 2. Static batching. Plain meshes that share a parent, a material and shadow flags become one mesh. Originals stay
//    in the tree on a hidden layer; a watcher compares each original with its snapshot every tick, and if code
//    ever moves, hides, re-skins or re-parents one, its batch dissolves back into the originals for good.
// 3. Shadows. Cheaper filtering, and the shadow maps are redrawn at 30 Hz and only near a light that casts them.
// Plus: the sun no longer floods the living module from inside (it has no shadow there), and pixel ratio caps at 1.5.
const PERF = { f2: 0, pool: [], src: [], batches: [], merged: 0, members: 0, dissolved: 0, why: [], frame: 0, sunK: 1, shadowLights: [] };
const POOL_N = 6, HIDE = 1;
function perfEffVisible(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function perfLights() {
  scene.traverse(o => { if (o.isPointLight) PERF.src.push(o); if ((o.isSpotLight || o.isDirectionalLight) && o.castShadow) PERF.shadowLights.push(o); });
  for (const l of PERF.src) l.layers.set(HIDE);
  for (let i = 0; i < POOL_N; i++) {
    const p = new T.PointLight(0xffffff, 0, 10, 2); p.userData.perfPool = true; scene.add(p);
    PERF.pool.push({ l: p, src: null, k: 0 });
  }
}
const _pw = V(), _pc = V(), _plast = V(1e9, 0, 0);
function perfPool(dt) {
  _pc.copy(camera.position);
  // a jump (checkpoint, lift, respawn) snaps the pool at once instead of fading lights in
  const snap = _pc.distanceTo(_plast) > 4; _plast.copy(_pc); PERF.snap = snap;
  const ranked = [];
  for (const l of PERF.src) {
    if (l.intensity <= 0 || !perfEffVisible(l)) continue;
    l.getWorldPosition(_pw); const d = _pw.distanceTo(_pc);
    if (l.distance > 0 && d > l.distance + 3) continue;
    const fall = l.distance > 0 ? Math.pow(Math.max(0, 1 - Math.pow(Math.min(d, l.distance) / (l.distance + 3), 2)), 2) : 1;
    ranked.push([l.intensity * fall / Math.pow(Math.max(1, d), Math.min(l.decay, 1.2)), l]);
  }
  ranked.sort((a, b) => b[0] - a[0]);
  const want = new Set(ranked.slice(0, POOL_N).map(r => r[1]));
  const sp = snap ? 1 : Math.min(1, dt * 3.5);
  for (const s of PERF.pool) {
    if (s.src && !want.has(s.src)) s.k = Math.max(0, s.k - sp);
    if (s.src && want.has(s.src)) { s.k = Math.min(1, s.k + sp); want.delete(s.src); }
    if (s.src && s.k <= 0 && !want.has(s.src)) s.src = null;
  }
  for (const s of PERF.pool) if (!s.src) { const n = want.values().next(); if (!n.done) { s.src = n.value; want.delete(n.value); s.k = snap ? 1 : 0; } }
  for (const s of PERF.pool) {
    const p = s.l;
    if (!s.src) { p.intensity = 0; continue; }
    s.src.getWorldPosition(p.position); p.color.copy(s.src.color);
    p.intensity = s.src.intensity * s.k; p.distance = s.src.distance; p.decay = s.src.decay;
  }
}
// --- static batching ---
function perfSnap(o) { return { px: o.position.x, py: o.position.y, pz: o.position.z, qx: o.quaternion.x, qy: o.quaternion.y, qz: o.quaternion.z, qw: o.quaternion.w, sx: o.scale.x, sy: o.scale.y, sz: o.scale.z, v: o.visible, m: o.material, g: o.geometry, p: o.parent }; }
function perfSame(o, s) { return o.parent === s.p && o.visible === s.v && o.material === s.m && o.geometry === s.g && o.position.x === s.px && o.position.y === s.py && o.position.z === s.pz && o.quaternion.x === s.qx && o.quaternion.y === s.qy && o.quaternion.z === s.qz && o.quaternion.w === s.qw && o.scale.x === s.sx && o.scale.y === s.sy && o.scale.z === s.sz; }
function perfCandidate(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.parent || o.parent === scene) return false;
  if (Array.isArray(o.material) || !o.material || o.material.transparent || o.material.userData.noBatch) return false;
  if (o.userData && Object.keys(o.userData).length) return false;
  if (!o.frustumCulled || o.renderOrder || o.onBeforeRender !== T.Object3D.prototype.onBeforeRender) return false;
  const g = o.geometry; if (!g || !g.isBufferGeometry || !g.attributes.position || !g.attributes.normal || g.morphAttributes.position) return false;
  if (g.drawRange.count !== Infinity || g.drawRange.start) return false;
  if (!o.visible || o.children.length) return false;
  return true;
}
function perfSig(g) { return Object.keys(g.attributes).sort().map(k => k + g.attributes[k].itemSize).join(','); }
const GETC = ['getX', 'getY', 'getZ', 'getW'];
function perfMergeGeo(list, mf) {
  const names = Object.keys(list[0].geometry.attributes);
  let nv = 0, ni = 0;
  for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const out = new T.BufferGeometry(), arr = {};
  for (const n of names) arr[n] = new Float32Array(nv * list[0].geometry.attributes[n].itemSize);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v3 = V(), nm = new T.Matrix3();
  let vo = 0, io = 0;
  for (const o of list) {
    const g = o.geometry, M4 = mf ? mf(o) : (o.updateMatrix(), o.matrix), cnt = g.attributes.position.count;
    nm.getNormalMatrix(M4); const flip = M4.determinant() < 0;
    for (const n of names) {
      const a = g.attributes[n], s = a.itemSize, dst = arr[n];
      for (let i = 0; i < cnt; i++) {
        if (n === 'position') { v3.fromBufferAttribute(a, i).applyMatrix4(M4); dst[(vo + i) * 3] = v3.x; dst[(vo + i) * 3 + 1] = v3.y; dst[(vo + i) * 3 + 2] = v3.z; }
        else if (n === 'normal') { v3.fromBufferAttribute(a, i).applyMatrix3(nm).normalize(); dst[(vo + i) * 3] = v3.x; dst[(vo + i) * 3 + 1] = v3.y; dst[(vo + i) * 3 + 2] = v3.z; }
        else for (let c = 0; c < s; c++) dst[(vo + i) * s + c] = a[GETC[c]](i);
      }
    }
    const n = g.index ? g.index.count : cnt;
    for (let t = 0; t < n; t += 3) {
      const a = g.index ? g.index.getX(t) : t, b = g.index ? g.index.getX(t + 1) : t + 1, c = g.index ? g.index.getX(t + 2) : t + 2;
      idx[io++] = vo + a; idx[io++] = vo + (flip ? c : b); idx[io++] = vo + (flip ? b : c);
    }
    vo += cnt;
  }
  for (const n of names) out.setAttribute(n, new T.BufferAttribute(arr[n], list[0].geometry.attributes[n].itemSize));
  out.setIndex(new T.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
function perfBatch() {
  const groups = new Map();
  scene.traverse(o => {
    if (!perfCandidate(o)) return;
    const key = o.parent.uuid + '|' + o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + perfSig(o.geometry) + '|' + (o.geometry.index ? 'i' : 'n');
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    // split very large batches so frustum culling still helps
    for (let i = 0; i < list.length; i += 120) {
      const part = list.slice(i, i + 120); if (part.length < 2) continue;
      const m = new T.Mesh(perfMergeGeo(part), part[0].material);
      m.castShadow = part[0].castShadow; m.receiveShadow = part[0].receiveShadow; m.userData.perfBatch = true;
      part[0].parent.add(m);
      for (const o of part) o.layers.set(HIDE);
      PERF.batches.push({ m, list: part, snaps: part.map(perfSnap), live: true });
      PERF.merged++; PERF.members += part.length;
    }
  }}
// second pass, run once the scene has settled (30 frames in): the station's static pieces that stayed single (each alone under its own small group) merge across groups
// under the same top-level group, in that group's space. The ship's rooms stay out: they are culled piece by piece behind doors.
// A merged piece is watched by its matrix relative to the top group and by the visibility of its chain, so a crane arm that
// starts moving or a sign that gets switched off breaks its batch back into pieces.
function perfBatch2() {
  const ship = new Set([...PORTAL.room, ...PORTAL.inner]);   // the ship's room pieces stay single for the door culling; its outer hull may merge
  const g2 = new Map();
  scene.traverse(o => {
    if (o.layers.mask !== 1 || ship.has(o)) return;
    const pa = o.userData.portalAt; if (pa) delete o.userData.portalAt; const ok = perfCandidate(o); if (pa) o.userData.portalAt = pa; if (!ok) return;   // the portal's own mark is no reason to stay single
    let root = o; while (root.parent && root.parent !== scene) root = root.parent;
    if (root === o || root.isCamera) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible || p.isCamera || p.userData.cargoBody || p.userData.pick) return;
    const key = root.uuid + '|' + o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + perfSig(o.geometry) + '|' + (o.geometry.index ? 'i' : 'n');
    if (!g2.has(key)) g2.set(key, { root, list: [] }); g2.get(key).list.push(o);
  });
  for (const { root, list } of g2.values()) {
    if (list.length < 2) continue;
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), rel = (o) => new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < list.length; i += 120) {
      const part = list.slice(i, i + 120); if (part.length < 2) continue;
      const m = new T.Mesh(perfMergeGeo(part, rel), part[0].material);
      m.castShadow = part[0].castShadow; m.receiveShadow = part[0].receiveShadow; m.userData.perfBatch = true;
      root.add(m);
      if (PORTAL.on) { m.updateMatrixWorld(); const e = m.matrixWorld.elements; m.userData.portalAt = [e[12], e[13], e[14]]; PORTAL.outer.push(m); }
      for (const o of part) o.layers.set(HIDE);
      PERF.batches.push({ m, list: part, root, inv, rel: part.map(o => rel(o).elements.slice()), live: true });
      PERF.merged++; PERF.members += part.length;
    }
  }
}
const _pm4 = new T.Matrix4();
function perfChainVisible(o, root) { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; }
function perfDissolve(b, why) {
  b.live = false; b.m.visible = false; if (b.m.parent) b.m.parent.remove(b.m); b.m.geometry.dispose();
  for (const o of b.list) o.layers.set(0);
  PERF.dissolved++; if (PERF.why.length < 40) PERF.why.push(why);
}
function perfWatch() {
  for (const b of PERF.batches) {
    if (!b.live) continue;
    if (b.root) { b.inv.copy(b.root.matrixWorld).invert();
      for (let i = 0; i < b.list.length; i++) { const o = b.list[i];
        if (!o.parent || !perfChainVisible(o, b.root) || o.material !== b.m.material) { perfDissolve(b, 'x:' + (o.name || o.geometry.type)); break; }
        _pm4.multiplyMatrices(b.inv, o.matrixWorld); const e = _pm4.elements, r = b.rel[i]; let moved = false;
        for (let k = 0; k < 16; k++) if (Math.abs(e[k] - r[k]) > 1e-4) { moved = true; break; }
        if (moved) { perfDissolve(b, 'xm:' + (o.name || o.geometry.type)); break; } }
      continue;
    }
    for (let i = 0; i < b.list.length; i++) if (!perfSame(b.list[i], b.snaps[i])) { perfDissolve(b, (b.list[i].name || b.list[i].geometry.type) + '@' + (b.list[i].parent && (b.list[i].parent.name || b.list[i].parent.type))); break; }
  }
}
// --- sun inside the living module: it has no shadow, so it would light the walls from inside the hull ---
// The sun casts one shadow map, and only the hull draws into it: the hull keeps the sun out of the hold, the corridor and
// the living module the way a real hull does (this replaces dimming the sun when the camera is inside). The map is a
// 34 m square that follows the ship; outside it the sun lights everything unshadowed, as before.
const SUNSH = { on: false, hull: null, others: [], last: new T.Matrix4(), hidden: [], n: 0 };
function perfSunInit() {
  if (!renderer) return;
  SUNSH.hull = new Set([M.hull, M.hullDark, M.paint]);
  const isHull = o => { const m = Array.isArray(o.material) ? o.material : [o.material]; return m.some(x => SUNSH.hull.has(x)); };
  const ship = new Set(); SHIP.traverse(o => ship.add(o));
  scene.traverse(o => { if (o.isMesh && o.castShadow && !(ship.has(o) && isHull(o))) SUNSH.others.push(o); });
  for (const l of PERF.shadowLights) l.shadow.autoUpdate = false;
  sunLight.castShadow = true; const sh = sunLight.shadow; sh.autoUpdate = false; sh.mapSize.set(2048, 2048); sh.bias = -.0005; sh.normalBias = .03;
  const c = sh.camera; c.left = -17; c.right = 17; c.top = 17; c.bottom = -17; c.near = 1; c.far = 90; c.updateProjectionMatrix();
  SUNSH.on = true;
}
function perfSun(dt) {
  if (SUNSH.on) {
    // the light rides along with the ship, 45 m up the sun line, so the map always covers the hull
    sunLight.target.position.copy(SHIP.position); sunLight.position.copy(SHIP.position).addScaledVector(SUN, 45);
    sunLight.target.updateMatrixWorld(); sunLight.updateMatrixWorld();
    sunLight.intensity = 2.6; PERF.sunK = 1; return;
  }
  const l = SHIP.worldToLocal(_pw.copy(camera.position));
  const inside = (P.mode === 'walk' || P.mode === 'read') && Math.abs(l.x) < 3.6 && l.y > .8 && l.y < 4.4 && l.z > -12.9 && l.z < -.6;
  PERF.sunK = PERF.snap ? (inside ? .22 : 1) : lerp(PERF.sunK, inside ? .22 : 1, Math.min(1, dt * 3));
  sunLight.intensity = 2.6 * PERF.sunK;
}
function perfShadows() {
  if (!renderer) return;
  PERF.frame++;
  // put back the casters hidden for last frame's sun pass
  for (const o of SUNSH.hidden) o.castShadow = true; SUNSH.hidden.length = 0;
  // local shadow lights near the eye, refreshed one per frame in turn: the same shadow cost every frame, no spikes
  const cand = PERF.shCand || (PERF.shCand = []); cand.length = 0;
  for (const l of PERF.shadowLights) { if (!perfEffVisible(l)) continue; l.getWorldPosition(_pw); if (_pw.distanceTo(camera.position) < 140) cand.push(l); }
  renderer.shadowMap.autoUpdate = false;
  // the sun's map: when the ship has moved or turned (at most every 3rd frame), with only the hull casting
  let sunDue = false;
  if (SUNSH.on) { const e = SHIP.matrixWorld.elements, o = SUNSH.last.elements; let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(e[i] - o[i]));
    sunDue = PERF.frame <= 2 || (d > .002 && PERF.frame % 3 === 0); }
  if (sunDue) {
    SUNSH.last.copy(SHIP.matrixWorld); SUNSH.n++;
    sunLight.shadow.needsUpdate = true; for (const l of PERF.shadowLights) l.shadow.needsUpdate = false;
    for (const o of SUNSH.others) if (o.castShadow) { o.castShadow = false; SUNSH.hidden.push(o); }
    renderer.shadowMap.needsUpdate = true;
  } else if (PERF.frame <= 5) {
    if (SUNSH.on) sunLight.shadow.needsUpdate = false;
    for (const l of PERF.shadowLights) l.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  } else if (cand.length) {
    if (SUNSH.on) sunLight.shadow.needsUpdate = false;
    for (const l of PERF.shadowLights) l.shadow.needsUpdate = false;
    cand[(PERF.shTurn = (PERF.shTurn || 0) + 1) % cand.length].shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
}
// a box with six face materials costs six draws even when they repeat: regroup its triangles by material, one draw each
function perfCollapseGroups() {
  let saved = 0;
  // first, a box's thin edge faces (under a sixth of its biggest face) take the big face's material: a sliver of the
  // wrong texture on a 3 cm edge is never seen, and each distinct material there was one more draw
  scene.traverse(o => {
    const g = o.geometry; if (!o.isMesh || !Array.isArray(o.material) || !g || g.groups.length !== 6 || g.userData.edgeFold) return;
    if (!g.boundingBox) g.computeBoundingBox(); const z = g.boundingBox.getSize(V()), w = z.x, h = z.y, d = z.z;
    const area = [h * d, h * d, w * d, w * d, w * h, w * h], big = Math.max(...area), bi = area.indexOf(big);
    let ch = false; const mats = o.material.slice();
    for (let i = 0; i < 6; i++) if (area[i] < big / 6 && mats[g.groups[i].materialIndex] !== mats[g.groups[bi].materialIndex]) { ch = true; }
    if (!ch) return;
    const ng = g.index ? g.clone() : g.clone();
    ng.groups.forEach((gr, i) => { if (area[i] < big / 6) gr.materialIndex = g.groups[bi].materialIndex; });
    if (!ng.index) {   // unindexed (the rounded boxes): give it an index so the regroup below can merge the faces
      const n = ng.attributes.position.count, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; ng.setIndex(new T.BufferAttribute(idx, 1));
    }
    ng.userData.edgeFold = true; o.geometry = ng;
  });
  scene.traverse(o => {
    if (!o.isMesh || !Array.isArray(o.material) || !o.geometry.index || o.geometry.groups.length < 2 || o.geometry.userData.collapsed) return;
    const g = o.geometry, mats = o.material, first = new Map();
    mats.forEach((m, i) => { if (!first.has(m)) first.set(m, i); });
    if (new Set(g.groups.map(gr => mats[gr.materialIndex])).size === g.groups.length) return;
    const old = g.index.array, by = new Map();
    for (const gr of g.groups) { const k = first.get(mats[gr.materialIndex]); if (!by.has(k)) by.set(k, []); by.get(k).push(old.subarray(gr.start, gr.start + gr.count)); }
    const idx = new old.constructor(old.length), groups = []; let at = 0;
    for (const [mi, parts] of by) { const s0 = at; for (const p of parts) { idx.set(p, at); at += p.length; } groups.push({ start: s0, count: at - s0, materialIndex: mi }); }
    const ng = g.clone(); ng.setIndex(new T.BufferAttribute(idx.subarray(0, at), 1)); ng.clearGroups();
    if (groups.length === 1) { o.material = mats[groups[0].materialIndex]; }
    else for (const gr of groups) ng.addGroup(gr.start, gr.count, gr.materialIndex);
    ng.userData.collapsed = true; saved += g.groups.length - groups.length; o.geometry = ng;
  });
  PERF.groupsSaved = saved;
}
// shadows only from big things (hull plates, containers, the cart, the crane): small props and trim cast none
function perfShadowCasters() {
  const sp = new T.Sphere(); let off = 0;
  scene.traverse(o => {
    if (!o.isMesh || !o.castShadow || !o.geometry) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    if (sp.radius < .6) { o.castShadow = false; off++; }
  });
  PERF.castersOff = off;
}
// detail culling: a mesh whose bounding sphere spans less than ~4 px from where the camera is goes on a layer the camera
// doesn't draw. Checked every 8th frame; sprites (lights) always stay.
const DETAIL = 2;
function perfDetailList() {
  PERF.detail = [];
  scene.traverse(o => {
    if (!(o.isMesh) || o.layers.mask !== 1 || !o.geometry || o.isInstancedMesh) return;
    // people on foot come and go: the pass runs every 8th frame, so a man who just stepped in would stay «far» and unseen for
    // up to 8 frames (ПВ-033 А-5: boarders in the doorway not drawn). They are few; they are always drawn.
    if (o.userData.bd) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 2) return;
    PERF.detail.push(o);
  });
}
const _dsp = new T.Sphere(), _pc2 = V(), _pl = V();
function perfDetail(cam = camera) {
  if (!PERF.detail || PERF.frame % 8) return;
  const c = cam.getWorldPosition(_pc2), k = .0026 / Math.tan(camera.fov * Math.PI / 360), H = PORTAL.hull;
  const l = SHIP.worldToLocal(_pl.copy(c)), out = !(Math.abs(l.x) < H.x && l.y > H.y0 && l.y < H.y1 && l.z > H.z0 - 3 && l.z < H.z1);
  for (const o of PERF.detail) {
    if (o.layers.mask !== 1 && o.layers.mask !== (1 << DETAIL)) continue;   // a batch took it, or it was dissolved and moved
    _dsp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    // a cabin piece seen from outside the hull (through the canopy glass) goes at 4 px across; anything else under about 2 px
    const far = _dsp.radius < (out && o.userData.pz ? k * 4 : k) * _dsp.center.distanceTo(c);
    o.layers.mask = far ? 1 << DETAIL : 1;
  }
}
// every lamp sprite (the soft dot) is one draw call; ~190 of them were. They stay in the tree as data (code keeps blinking,
// tinting and scaling them) on a hidden layer, and one instanced billboard mesh draws them all, copying each one's world
// position, colour, opacity, size and visibility once per frame.
const GLOW = { list: [], mesh: null, frame: -1 };
function perfGlowInit() {
  scene.traverse(o => { if (o.isSprite && o.material.map === sprite && o.material.blending === T.AdditiveBlending && o.layers.mask === 1 && o.center.x === .5 && o.center.y === .5) GLOW.list.push(o); });
  const n = GLOW.list.length; if (!n) return;
  const geo = new T.InstancedBufferGeometry(); const q = new T.PlaneGeometry(1, 1);
  geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.setAttribute('uv', q.attributes.uv);
  GLOW.pos = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); GLOW.col = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  GLOW.pos.setUsage(T.DynamicDrawUsage); GLOW.col.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('iPos', GLOW.pos); geo.setAttribute('iCol', GLOW.col); geo.instanceCount = n;
  const mat = new T.ShaderMaterial({ uniforms: { map: { value: sprite } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 iPos; attribute vec4 iCol; varying vec2 vUv; varying vec3 vCol;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vUv = uv; vCol = iCol.rgb; vec4 mv = viewMatrix * vec4(iPos, 1.); mv.xy += position.xy * iCol.a; gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vCol;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(vCol, 1.) * texture2D(map, vUv); }` });
  GLOW.mesh = new T.Mesh(geo, mat); GLOW.mesh.frustumCulled = false; GLOW.mesh.renderOrder = 2; scene.add(GLOW.mesh);
  GLOW.mesh.onBeforeRender = perfGlowSync;
  for (const o of GLOW.list) o.layers.set(HIDE);
}
const _gw = V(), _gs = V();
function perfGlowSync() {
  if (GLOW.frame === PERF.frame) return; GLOW.frame = PERF.frame;
  const P3 = GLOW.pos.array, C4 = GLOW.col.array;
  GLOW.list.forEach((o, i) => {
    let a = 0;
    if (perfEffVisible(o) && o.material.visible !== false) {
      _gw.setFromMatrixPosition(o.matrixWorld); _gs.setFromMatrixScale(o.matrixWorld); a = _gs.x;
      P3[i * 3] = _gw.x; P3[i * 3 + 1] = _gw.y; P3[i * 3 + 2] = _gw.z;
      const c = o.material.color, k = o.material.opacity; C4[i * 4] = c.r * k; C4[i * 4 + 1] = c.g * k; C4[i * 4 + 2] = c.b * k;
    }
    C4[i * 4 + 3] = a;
  });
  GLOW.pos.needsUpdate = true; GLOW.col.needsUpdate = true;
}
function perfInit() {
  scene.updateMatrixWorld(true);
  perfLights();
  perfCollapseGroups();
  perfShadowCasters();
  perfBatch();
  if (renderer) { perfDetailList(); perfGlowInit(); perfSunInit(); portalInit(); }
  if (renderer) {
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  }
}
function perfFrame(dt) { perfPool(dt); perfSun(dt); perfShadows(); texPack(); if (++PERF.f2 === 30) { scene.updateMatrixWorld(true); perfBatch2(); } }
// ---------- one texture for the small static labels: signs, plates, stencils and screen captions ----------
// Every canvas texture up to 512 px that has not been redrawn since the fonts landed goes onto shared 2048 px pages. Each label keeps
// its own Texture object (own offset and repeat) over the page's one Source, and three.js uploads a Source once, so the GPU holds one
// texture per page instead of one per label. A packed label that is redrawn later is copied into its slot; one that keeps being
// redrawn (a live screen) is given its own texture back after the fourth redraw.
const TPACK = { done: false, n: 0, pages: [], items: [], P: 2048, pad: 6 };
function texPack() {
  if (TPACK.done || TEST || !renderer) return;
  if (++TPACK.n < 24 || (document.fonts && document.fonts.status !== 'loaded')) return;
  TPACK.done = true;
  const K = ['map', 'emissiveMap', 'alphaMap', 'specularMap', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'displacementMap', 'aoMap', 'lightMap'];
  const uses = new Map(), bad = new Set();
  scene.traverse(o => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) bad.add(u.value);
      const set = K.map(k => m[k]).filter(Boolean);
      for (const k of K) { const t = m[k]; if (!t) continue;
        if (k === 'aoMap' || k === 'lightMap' || set.some(x => x !== t)) bad.add(t);   // one uv transform per material in r149
        let e = uses.get(t); if (!e) uses.set(t, e = []); if (!e.some(x => x[0] === m && x[1] === k)) e.push([m, k]); }
    }
  });
  const ok = t => t.userData && t.userData.c && t.userData.c.getContext && !bad.has(t) && !BTN.has(t) && (t.userData.nr || 0) <= 3 &&
    t.userData.w <= 512 && t.userData.h <= 512 && t.wrapS === T.ClampToEdgeWrapping && t.wrapT === T.ClampToEdgeWrapping &&
    t.repeat.x === 1 && t.repeat.y === 1 && t.offset.x === 0 && t.offset.y === 0 && t.anisotropy === 4 && t.encoding === T.sRGBEncoding &&
    t.generateMipmaps && t.minFilter === T.LinearMipmapLinearFilter && t.magFilter === T.LinearFilter && t.flipY;
  const list = [...uses.keys()].filter(ok).sort((a, b) => b.userData.h - a.userData.h);
  if (list.length < 4) return;
  const P = TPACK.P, pad = TPACK.pad, page = () => { const c = document.createElement('canvas'); c.width = c.height = P;
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4; const pg = { c, g: c.getContext('2d'), tex, x: 0, y: 0, row: 0 }; TPACK.pages.push(pg); return pg; };
  let pg = page();
  for (const t of list) {
    const w = t.userData.w, h = t.userData.h, W = w + pad * 2, H = h + pad * 2;
    if (pg.x + W > P) { pg.x = 0; pg.y += pg.row; pg.row = 0; }
    if (pg.y + H > P) { if (TPACK.pages.length >= 2) break; pg = page(); }
    const x = pg.x + pad, y = pg.y + pad; pg.x += W; pg.row = Math.max(pg.row, H);
    const it = { t, pg, x, y, w, h, live: true, nr: 0 };
    const blit = () => { pg.g.clearRect(x - pad, y - pad, w + pad * 2, h + pad * 2); pg.g.drawImage(t.userData.c, x - pad, y - pad, w + pad * 2, h + pad * 2); pg.g.clearRect(x, y, w, h); pg.g.drawImage(t.userData.c, x, y); };
    blit();
    const s = new T.Texture(); s.source = pg.tex.source; s.encoding = T.sRGBEncoding; s.anisotropy = 4; s.flipY = true;
    s.offset.set(x / P, 1 - (y + h) / P); s.repeat.set(w / P, h / P); s.userData = t.userData; s.redraw = t.redraw; s.version = 1;   // the Source uploads once for the whole page
    it.s = s; it.uses = uses.get(t); for (const [m, k] of it.uses) m[k] = s;
    t.dispose();   // its own GPU copy goes; the canvas stays, so it can come back if the label turns out to be live
    t.userData.packed = () => { if (!it.live) return; blit();
      if (++it.nr > 3) { it.live = false; for (const [m, k] of it.uses) if (m[k] === s) m[k] = t; t.needsUpdate = true; return; }   // a live screen: its own texture again
      renderer.copyTextureToTexture(new T.Vector2(x, P - y - h), t, pg.tex); };
    TPACK.items.push(it);
  }
  for (const p of TPACK.pages) p.tex.needsUpdate = true;
}
// ---------- portal culling: the hull is opaque, so what is on the other side of it is only seen through its openings ----------
// From outside, the cabin and the hold are drawn only while the open ramp, the open roof or the canopy is in the frame; from
// inside, the station and the traffic only while one of those openings is. Meshes only (a hidden group would switch its
// lights off), set before the main frame and put back right after it, so the camera screens still see everything.
const PORTAL = { on: false, inv: new T.Matrix4(), inner: [], outer: [], room: [], hid: [], fr: new T.Frustum(), m4: new T.Matrix4(), box: new T.Box3(), n: 0,
  hull: { x: 3.9, y0: -.5, y1: 8.1, z0: -36.5, z1: 13 },   // two decks since 02s3
  gates: [{ b: [-2.4, 3.9, -38.0, 2.4, 8.0, -33.4] },   // the bridge's canopy (CKROOT)
  { b: [-3.1, -.6, 11.2, 3.1, 5.2, 17], open: () => SH.ramp > .04 }, { b: [-3.7, 5, -1.6, 3.7, 7.5, 11.6], open: () => SH.roofA > .04 }] };
function portalInit() {
  if (!renderer || V2ON) return;   // its rooms, doors and hull box are the old K-12's: on v2 nothing is culled by it (v2's own culling: later)
  SHIP.updateMatrixWorld(true); const inv = SHIP.matrixWorld.clone().invert(), bb = new T.Box3(), H = PORTAL.hull;
  const hullMats = new Set([M.hull, M.hullDark, M.paint]);
  SHIP.traverse(o => {
    if (!o.isMesh || !o.geometry || o === CK.holo) return;
    let pick = false; for (let p = o; p && p !== SHIP; p = p.parent) { if (p.userData.cargoBody) return; if (p.userData.pick) pick = true; }   // cargo moves
    const ms = Array.isArray(o.material) ? o.material : [o.material], hull = ms.some(m => hullMats.has(m));
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    // the cockpit's own pieces past its door (the seat and switches people click, the nose shell) stay put, so a shut door hides
    // them from the corridor too; handles elsewhere move (carts) and the hull is seen from outside, so those stay out of the lists
    if ((pick || hull) && bb.max.z < -31.3 && bb.min.z > -40.3 && bb.min.x > -3.9 && bb.max.x < 3.9) { o.userData.pz = [bb.min.z, bb.max.z]; PORTAL.room.push(o); return; }   // the bridge (CKROOT)
    if (pick || hull) return;
    // fully inside the hull, behind the cockpit bulkhead (the cockpit stays: it is seen through the canopy all the time)
    if (bb.min.x > -3.75 && bb.max.x < 3.75 && bb.min.y > -.3 && bb.max.y < 7.65 && bb.min.z > -33.9 && bb.max.z < 12.3) PORTAL.inner.push(o);
    // every compartment piece, the cockpit included: a shut door hides the room behind it
    if (bb.min.x > -3.75 && bb.max.x < 3.75 && bb.min.y > -.3 && bb.max.y < 4.3 && bb.min.z > -27.5 && bb.max.z < 12.3) { o.userData.pz = [bb.min.z, bb.max.z]; PORTAL.room.push(o); }   // the lower deck's rooms only: the doors are there
  });
  const ship = new Set(); SHIP.traverse(o => ship.add(o));
  scene.traverse(o => {
    if (ship.has(o) || !(o.isMesh || o.isSprite || o.isPoints || o.isLine) || o.userData.perfPool) return;
    if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry && o.geometry.boundingSphere && o.geometry.boundingSphere.radius * o.getWorldScale(_pw).x > 4000) return;   // sky, stars, the planet
    let p = o; while (p && p !== scene) { if (p === camera || p.userData.cargoBody || p.userData.pick) return; p = p.parent; }   // things held in the hands, cargo, handles
    o.updateMatrixWorld(); const e = o.matrixWorld.elements; o.userData.portalAt = [e[12], e[13], e[14]];
    PORTAL.outer.push(o);
  });
  PORTAL.on = true;
}
function portalSees(b) {
  PORTAL.box.min.set(b[0], b[1], b[2]); PORTAL.box.max.set(b[3], b[4], b[5]); PORTAL.box.applyMatrix4(SHIP.matrixWorld);
  return PORTAL.fr.intersectsBox(PORTAL.box);
}
function portalHide(cam = camera) {
  if (!PORTAL.on) return;
  portalShow();
  const c = V().copy(cam.getWorldPosition(_pc)); SHIP.worldToLocal(c); const H = PORTAL.hull;
  const inside = Math.abs(c.x) < H.x && c.y > H.y0 && c.y < H.y1 && c.z > H.z0 && c.z < H.z1;
  cam.updateMatrixWorld(); PORTAL.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); PORTAL.fr.setFromProjectionMatrix(PORTAL.m4);
  // in the cockpit itself the canopy fills the view: nothing to cull
  // rooms: the hold (aft of the door at z -2.15), the living deck, the cockpit (fore of the door at z -11.45). A shut door
  // hides what lies wholly past it, and an opening counts only if the camera's room reaches it through open doors.
  const D = SH.doors, open0 = D[0] && D[0].open > .02, open1 = D[1] && D[1].open > .02;
  const room = c.z < D[1].z ? 2 : c.z < D[0].z ? 1 : 0;   // 0 hold, 1 living deck, 2 cockpit
  if (inside && c.y < DECK.up - .1) {   // the doors are on the lower deck; the upper deck is one open space
    const cut = []; if (room === 0 && !open0) cut.push([-99, D[0].z + .05]); if (room <= 1 && !(room === 0 ? open0 && open1 : open1)) cut.push([-99, D[1].z + .05]);
    if (room === 2 && !open1) cut.push([D[1].z - .05, 99]); if (room >= 1 && !(room === 2 ? open1 && open0 : open0)) cut.push([D[0].z - .05, 99]);
    if (cut.length) for (const o of PORTAL.room) { if (!o.visible) continue; const z = o.userData.pz;
      if (cut.some(([lo, hi]) => (lo < -50 ? z[1] < hi : z[0] > lo))) { o.visible = false; PORTAL.hid.push(o); } }
  }
  const reach = (r) => room === r || (Math.abs(room - r) === 1 ? (Math.min(room, r) === 0 ? open0 : open1) : open0 && open1);
  if (inside && c.z < -33.4) { PORTAL.n = PORTAL.hid.length; return; }   // on the bridge the canopy fills the view
  for (const [i, g] of PORTAL.gates.entries()) if ((!g.open || g.open()) && (!inside || reach(i === 0 ? 2 : 0)) && portalSees(g.b)) { PORTAL.n = PORTAL.hid.length; return; }
  // only what stays put: a container carried out of the hold, a cart rolled in, a ship passing by are always drawn
  if (inside) { PORTAL.inv.copy(SHIP.matrixWorld).invert(); for (const o of PORTAL.outer) { if (!o.visible) continue; const e = o.matrixWorld.elements, a = o.userData.portalAt;
      if (Math.abs(e[12] - a[0]) + Math.abs(e[13] - a[1]) + Math.abs(e[14] - a[2]) > .02) continue;
      _pw.set(e[12], e[13], e[14]).applyMatrix4(PORTAL.inv);   // standing in the hold (a cart, a crate set down there) is not behind the hull
      if (Math.abs(_pw.x) < H.x && _pw.y > H.y0 && _pw.y < H.y1 && _pw.z > H.z0 && _pw.z < H.z1 + 4) continue;
      o.visible = false; PORTAL.hid.push(o); } }
  else for (const o of PORTAL.inner) { if (!o.visible) continue; let p = o.parent; while (p && p !== SHIP) p = p.parent; if (!p) continue; o.visible = false; PORTAL.hid.push(o); }
  PORTAL.n = PORTAL.hid.length;
}
function portalShow() { for (const o of PORTAL.hid) o.visible = true; PORTAL.hid.length = 0; }
