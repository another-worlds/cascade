
// ---------- look (ПВ-023): Birren calm background, ISO 3864 safety colours only where they mean something,
// a warm work light with a cool fill and a rim, functional markings, data plates, proof marks, exploded view ----------
const LOOK = { explode: 0, xT: 0, motes: null, moteV: null, shafts: [], proofLamp: null, sodium: [] };

// hazard stripes: yellow and black at 45°, a stripe about as wide as the edge it marks
const hazardTex = dataTex(64, 64, (x, y) => (Math.floor((x + y) / 16) % 2 ? [0x2b, 0x2b, 0x2c] : [0xf9, 0xa9, 0x00]), true);
function hazardMat(rx, ry) { const t = hazardTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return std({ map: t, roughness: .6, metalness: .1 }); }
function hazardStrip(len, x, z, alongX, wid = .12) { const m = hazardMat(Math.max(1, Math.round(len / wid / 2)), 1); const b = box(alongX ? len : wid, .007, alongX ? wid : len, m, x, .006, z, scene, false); if (!alongX && m.map) { m.map.repeat.set(1, Math.max(1, Math.round(len / wid / 2))); } return b; }

// a stencil: plain capitals on a field, the way hardware is marked (no decoration)
function stencil(text, w, h, fg = '#2b2b2c', bg = '#f9a900', parent = scene) {
  return board(w, h, 512, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.font = `700 ${H * .62}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * .54); }, parent);
}
// a cluster of small grey panels on a third of a surface, the rest left calm
function greebles(parent, x, y, z, w, h, n, seedK, face = 'z') {
  let k = seedK; const r = () => ((k = (k * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const gw = w * (.12 + r() * .3), gh = h * (.1 + r() * .35), d = .008 + r() * .018, px = x + (r() - .5) * (w - gw), py = y + (r() - .5) * (h - gh);
    const mat = r() < .15 ? M.black : r() < .3 ? M.frame : M.paint;
    if (face === 'z') box(gw, gh, d, mat, px, py, z + d / 2, parent, false); else box(d, gh, gw, mat, z + d / 2, py, px, parent, false);
  }
}

// ---------- room: lower band of the walls darker (Birren: light above eye level, darker band below) ----------
box(24, 1.2, .04, M.wallLow, 0, .6, -8.99, scene, false); box(24, 1.2, .04, M.wallLow, 0, .6, 8.99, scene, false);
box(.04, 1.2, 10, M.wallLow, -11.99, .6, -4, scene, false); box(.04, 1.2, 4, M.wallLow, -11.99, .6, 7, scene, false);
box(.04, 1.2, 5, M.wallLow, 11.99, .6, -6.5, scene, false); box(.04, 1.2, 6, M.wallLow, 11.99, .6, 6, scene, false);

// ---------- crane: trolley orange (moving danger), hook block striped, capacity stencilled on the bridge ----------
craneTrolley.material = M.orange;
craneHook.children[0].material = hazardMat(2, 1);
{ const cap = stencil('5 Т', .5, .24, '#2b2b2c', '#f9a900', craneBridge); cap.position.set(-.16, 0, 1.5); cap.rotation.y = -Math.PI / 2;
  const cap2 = stencil('5 Т', .5, .24, '#2b2b2c', '#f9a900', craneBridge); cap2.position.set(-.16, 0, -3.5); cap2.rotation.y = -Math.PI / 2; }
hazardStrip(7, 11.7, -.5, false, .16); // threshold of the bay door

// ---------- proof chamber: red frame, bolted face, relief louvres, status lamp ----------
{
  const z = PC.z - .64;
  box(1.36, .07, .05, M.safeRed, PC.x, 2.03, z, scene, false); box(1.36, .07, .05, M.safeRed, PC.x, .57, z, scene, false);
  box(.07, 1.5, .05, M.safeRed, PC.x - .65, 1.3, z, scene, false); box(.07, 1.5, .05, M.safeRed, PC.x + .65, 1.3, z, scene, false);
  for (let i = 0; i < 6; i++) for (const y of [.3, 2.18]) cyl(.018, .02, M.frame, PC.x - .75 + i * .3, y, z - .005, 'z', scene, 8);
  for (let i = 0; i < 4; i++) box(1.4, .035, .14, M.black, PC.x, 2.24 + i * .02, PC.z + .2 - .45 + i * .3, scene, false); // relief louvres on top
  LOOK.proofLamp = box(.09, .09, .05, matFor('lamp'), PC.x + .78, 2.12, z - .01, scene, false);
  const d = stencil('ОПАСНО · ДАВЛЕНИЕ', .9, .13, '#ececE7', '#9b2423'); d.position.set(PC.x, 1.92, z - .035);
  hazardStrip(1.5, PC.x, PC.z - .82, true, .12);
}
const lampReady = new T.MeshBasicMaterial({ color: 0x237f52 }), lampBusy = new T.MeshBasicMaterial({ color: 0x9b2423 });
function lookProofLamp(busy) { if (LOOK.proofLamp) LOOK.proofLamp.material = busy ? lampBusy : lampReady; pcDeskLamp.material = busy ? lampBusy : lampReady; }
lookProofLamp(false);

// ---------- stamp press: orange ram, light curtain, two-hand buttons, a striped floor zone ----------
stampRam.material = M.orange;
{
  const curtainMat = std({ color: 0x2b2b2c, roughness: .6, metalness: .3 }), diode = std({ color: 0x9b2423, emissive: 0xff2a20, emissiveIntensity: 1.2 });
  for (const dx of [-.42, .42]) { box(.04, 1.1, .04, curtainMat, SP.x + dx, 1.5, SP.z - .38, scene, false); for (let i = 0; i < 8; i++) box(.012, .012, .01, diode, SP.x + dx + (dx < 0 ? .022 : -.022), 1.05 + i * .12, SP.z - .38, scene, false); }
  for (const dx of [-.62, .62]) { box(.08, .85, .08, M.frame, SP.x + dx, .43, SP.z - .55, scene, false); cyl(.045, .04, M.red, SP.x + dx, .88, SP.z - .55, 'y', scene, 16); }
  hazardStrip(1.5, SP.x, SP.z - .72, true, .12); hazardStrip(1.2, SP.x - .76, SP.z - .1, false, .12); hazardStrip(1.2, SP.x + .76, SP.z - .1, false, .12);
}

// ---------- machines: a cluster of panels, a high-voltage tag on the winders ----------
for (const id in machines) {
  const m = machines[id], big = id.endsWith('_b');
  greebles(m.g, big ? -.5 : -.35, big ? .45 : .55, big ? .45 : .38, big ? .8 : .5, .35, 7, id.length * 977 + (big ? 3 : 1));
  if (m.kind === 'wind') { const t = stencil('ВЫСОКОЕ НАПРЯЖЕНИЕ', big ? .9 : .6, big ? .12 : .09); t.position.set(big ? .5 : .32, big ? .55 : .62, big ? .56 : .39); m.g.add(t); }
  if (big) { const t = stencil('ТОЧКА СТРОПОВКИ', .7, .1); t.position.set(-.6, .82, .46); m.g.add(t); }
}

// ---------- range: dark absorbing baffles, lane number, light only on the line and the targets ----------
{
  const baf = M.baffle;
  for (let x = -18; x > -68; x -= 4) { box(.5, 2.4, .12, baf, x, 1.3, .2, scene, false); box(.5, 2.4, .12, baf, x, 1.3, 5.8, scene, false); }
  const lane = board(.9, .9, 256, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#ecece7'; g.font = `700 ${H * .8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', W / 2, H / 2); });
  lane.material.transparent = true; lane.rotation.x = -Math.PI / 2; lane.rotation.z = Math.PI / 2; lane.position.set(-15.6, .012, 3);
}

// ---------- light: bench key 5000 K with a cool fill and a warm rim; sodium practicals at the bay door; visible shafts ----------
{
  const fill = new T.PointLight(0x9db8d9, 2.2, 6, 2); fill.position.set(SB.x + 1.6, 2.2, SB.z + 1.8); scene.add(fill);
  const rim = new T.SpotLight(0xffb46b, 9, 6, .5, .7, 1.6); rim.position.set(SB.x - .4, 1.7, SB.z - 1.3); rim.target.position.set(VISE.x, VISE.y, VISE.z); scene.add(rim); scene.add(rim.target);
  const rim2 = new T.SpotLight(0xffb46b, 18, 10, .55, .7, 1.6); rim2.position.set(CR.x + 2.6, 3.2, CR.z - 2.6); rim2.target.position.set(CR.x, 1.4, CR.z); scene.add(rim2); scene.add(rim2.target);
  for (const z of [-4.2, 3.2]) {
    const l = new T.PointLight(0xff9e3d, 5, 9, 1.8); l.position.set(11.6, 4.4, z); scene.add(l); LOOK.sodium.push(l);
    box(.12, .18, .36, M.frame, 11.9, 4.4, z, scene, false); box(.04, .1, .3, M.lampO, 11.83, 4.4, z, scene, false);
  }
  // fake volumetric shafts: additive cones that the fog would light up
  const shaftMat = new T.MeshBasicMaterial({ color: 0xffe9d6, transparent: true, opacity: .045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const cone = (top, r, h, x, y, z, col) => { const g = new T.CylinderGeometry(top, r, h, 24, 1, true); const m = new T.Mesh(g, col ? shaftMat.clone() : shaftMat); if (col) m.material.color.setHex(col); m.position.set(x, y, z); scene.add(m); LOOK.shafts.push(m); return m; };
  cone(.1, .62, 1.9, SB.x - .38, SB.y + .7 - .95 + .05, SB.z - .2);
  cone(.3, 1.9, 4.6, CR.x, 5.6 - 2.3, CR.z + .5, 0xd8e8ff);
  cone(.25, 1.4, 3.8, -9.5, 4.4 - 1.9, 6.2, 0xfff0dc);
  // dust in the bench light
  const n = TEST ? 4 : 140, pos = new Float32Array(n * 3); LOOK.moteV = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = rand() * 6.283, r = Math.sqrt(rand()) * .5; pos[i * 3] = SB.x - .38 + Math.cos(a) * r; pos[i * 3 + 1] = SB.y + .1 + rand() * 1.4; pos[i * 3 + 2] = SB.z - .2 + Math.sin(a) * r; LOOK.moteV[i] = .02 + rand() * .05; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  LOOK.motes = new T.Points(g, new T.PointsMaterial({ color: 0xffe9d6, size: .009, map: spriteTex, alphaTest: .04, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false }));
  scene.add(LOOK.motes);
}

// ---------- data plate (MFR, P/N, S/N, a Data Matrix square) and the proof mark on the housing ----------
function drawDataPlate(g, W, H, it) {
  g.fillStyle = '#c9ccc8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6b7175'; g.lineWidth = H * .04; g.strokeRect(H * .03, H * .03, W - H * .06, H - H * .06);
  g.fillStyle = '#2b2b2c'; g.textBaseline = 'top'; g.font = `700 ${H * .16}px ${FONT}`; g.fillText('MFR  КАСКАД-4 · ЦЕХ 2', H * .1, H * .1);
  g.font = `600 ${H * .14}px ${MONO}`; g.fillText('P/N  ' + (it.name || '').toUpperCase().slice(0, 22), H * .1, H * .36); g.fillText(`S/N  ${it.serial || 'БЕЗ НОМЕРА'} · РЕД ${it.rev}`, H * .1, H * .58);
  g.fillText(`${fmt(it.kg || 0, 2)} КГ`, H * .1, H * .78);
  // a 10×10 matrix from the serial: an L-finder on two sides, cells from a hash
  const s = H * .74 / 10, ox = W - H * .86, oy = H * .13; let k = it.no * 2654435761 >>> 0;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { k = (k * 1664525 + 1013904223) >>> 0; const on = x === 0 || y === 9 || (y === 0 && x % 2 === 0) || (x === 9 && y % 2 === 1) || (x > 0 && y < 9 && k % 2); if (on) g.fillRect(ox + x * s, oy + y * s, s, s); }
}
function drawProofMark(g, W, H, it) {
  g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(26,28,30,.92)'; g.fillStyle = 'rgba(26,28,30,.92)'; g.lineWidth = H * .07;
  g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - H * .06, H / 2 - H * .06, 0, 0, 6.283); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * .3}px ${MONO}`; g.fillText('СТ-К ◆ +25%', W / 2, H * .38); g.font = `600 ${H * .24}px ${MONO}`; g.fillText(`№${pad(it.no)} · 26`, W / 2, H * .7);
}
function housingSide(w) { const H = housingDef(w.scale, w.housing.p.size); return H.dims; }
function putPlate(it) {
  const w = it.w; if (!w || !w.housing) return; const mesh = w.housing.mesh, [dw, dh, dl] = housingSide(w);
  if (mesh.userData.plate) { mesh.remove(mesh.userData.plate); mesh.userData.plate = null; }
  const pw = Math.min(dl * .36, w.scale === 'hand' ? .06 : .5), ph = Math.min(pw * .42, dh * .55);
  const p = board(pw, ph, w.scale === 'hand' ? 4200 : 900, (g, W, H) => drawDataPlate(g, W, H, it), mesh); boards.splice(boards.indexOf(p), 1);
  p.position.set(-dw / 2 - .0006, dh * .08, dl * .22); p.rotation.y = -Math.PI / 2; p.userData.redraw(); mesh.userData.plate = p;
}
function putProofMark(it) {
  const w = it.w; if (!w || !w.housing) return; const mesh = w.housing.mesh, [dw, dh, dl] = housingSide(w);
  if (mesh.userData.mark) mesh.remove(mesh.userData.mark);
  const pw = Math.min(dl * .2, w.scale === 'hand' ? .034 : .3), ph = pw * .5;
  const p = board(pw, ph, w.scale === 'hand' ? 6000 : 1100, (g, W, H) => drawProofMark(g, W, H, it), mesh); boards.splice(boards.indexOf(p), 1);
  p.material.transparent = true; p.position.set(-dw / 2 - .0007, dh * .1, -dl * .2); p.rotation.y = -Math.PI / 2; p.scale.setScalar(.2); p.userData.redraw(); mesh.userData.mark = p;
  LOOK.markAnim = { p, t: 0 };
}

// ---------- gauss: coils light one after another, rear to front ----------
function coilRipple(it) {
  const pt = Object.values(it.w.parts).find(p => p.type === 'coil'); if (!pt) return;
  const rings = []; pt.mesh.traverse(x => { if (x.isMesh && x.geometry.type === 'TorusGeometry') rings.push(x); });
  rings.sort((a, b) => b.position.z - a.position.z);
  rings.forEach((r, i) => {
    if (!r.userData.own) { r.material = r.material.clone(); r.userData.own = 1; }
    after(i * .018, () => { r.material.emissive.setHex(0x8fd3ff); r.material.emissiveIntensity = 2.6; after(.09, () => { r.material.emissiveIntensity = 0; }); });
  });
}
// rails: the gap between the rails glows violet as the capacitor charges
function railGap(it, c) { const pt = it.w.parts.barrel; if (!pt || pt.type !== 'rails') return; pt.mesh.traverse(x => { if (x.userData.gap) x.material.opacity = c * .9; }); }

// ---------- exploded view on the bench: parts move out along their sockets ----------
function toggleExplode() { LOOK.explode = LOOK.explode ? 0 : 1; BV.hy = 0; BV.hp = 0; sfx('detent'); flag('explode'); explodeArms(LOOK.explode); say(LOOK.explode ? 'Разнесённый вид: детали разошлись по осям гнёзд. V — собрать.' : 'Собрано.'); mark('bench'); }
function lookTick(dt) {
  const tgt = S.mode ? LOOK.explode : 0, was = LOOK.xT;
  LOOK.xT += clamp(tgt - LOOK.xT, -dt * 3, dt * 3);
  if (LOOK.xT !== was || LOOK.xT > 0) for (const sc of ['hand', 'ship']) {
    const w = S.wpn[sc]; if (!w.housing || w.anim.length) continue; const u = U(sc), k = ease(LOOK.xT);
    let n = 0;
    if (explodeLayout(w) !== false && w._xoKey !== w._liftKey) { w._liftKey = w._xoKey; if (w._gy0 === undefined) w._gy0 = w.group.position.y; w.group.position.y = w._gy0; w.group.updateMatrixWorld(true); w._lift = explodeLift(w); }
    if (w._gy0 !== undefined) { w.group.position.y = w._gy0 + k * (w._lift || 0); w.group.updateMatrixWorld(true); if (k === 0) { w._gy0 = undefined; w._liftKey = null; } }
    for (const sock in w.parts) { const pt = w.parts[sock], s = socketPos(w, sock); if (!s) continue; n++; const o0 = seatOff(pt) * u, o = k * (pt._xo || 0), d = pt._xd || new T.Vector3(s[3], s[4], s[5]); pt.mesh.position.set(s[0] + s[3] * o0 + d.x * o, s[1] + s[4] * o0 + d.y * o, s[2] + s[5] * o0 + d.z * o); explodeTag(pt, n, k); }
    if (k >= .35) explodeTagsPlace(w);
    if (LOOK.xT !== was) rebuildCables(w);
  }
  { const k = ease(S.mode === 'hand' ? LOOK.xT : 0); for (const [m, x0] of lampSet) m.position.x = x0 - k * 1.3; }   // the bench lamp slides along the bench out of the frame: its pole crossed the barrel and its head sat dark behind the top parts
  if (LOOK.markAnim) { const a = LOOK.markAnim; a.t += dt; a.p.scale.setScalar(Math.min(1, .2 + a.t * 8)); if (a.t > .2) LOOK.markAnim = null; }
  if (LOOK.motes && !TEST) { const p = LOOK.motes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + LOOK.moteV[i] * dt; if (y > SB.y + 1.5) y = SB.y + .1; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(S.clock * .7 + i) * .0006); } p.needsUpdate = true; }
  if (LOOK.shafts[0]) LOOK.shafts[0].visible = !S.mode;   // the bench light cone washed the whole bench view from inside (critique §4.5)
  for (const l of LOOK.sodium) l.intensity = 5 + Math.sin(S.clock * 50 + l.position.z) * .08;
}
// Exploded view, critique ПВ-024 §4.7 as the second acceptance read it: the gap between neighbouring parts is at least
// the width (thinnest side) of the smaller of the two, and the housing takes part in the layout. A part is not pushed by
// its own size: the spread stays compact and the camera can come close (ref. Teardown/Gunsmith exploded views).
// Parts go out along their socket axes in install order; each stops at the first offset where it keeps that gap
// from the housing and from every part already placed.
const _eb = new T.Box3(), _ev = new T.Vector3();
function partExtent(pt, s) {
  if (!pt._ext) { _eb.makeEmpty(); pt.mesh.updateMatrixWorld(true); const inv = pt.mesh.matrixWorld.clone().invert(); pt.mesh.traverse(o => { if (o.isMesh && o.geometry && !o.userData.tag) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv); _eb.union(b); } }); pt._ext = _eb.isEmpty() ? new T.Vector3(.02, .02, .02) : _eb.getSize(new T.Vector3()); }
  const e = pt._ext; return Math.abs(s[3]) * e.x + Math.abs(s[4]) * e.y + Math.abs(s[5]) * e.z;
}
const _xb = new T.Box3(), _xq = new T.Box3();
function partBox(pt, out) { out.makeEmpty(); pt.mesh.updateMatrixWorld(true); pt.mesh.traverse(o => { if (o.isMesh && o.geometry && o.visible !== false && !o.userData.tag && !(o.userData && o.userData.ring)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _xq.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); out.union(_xq); } }); return out; }
const thin = b => { const v = b.getSize(_ev); return Math.min(v.x, v.y, v.z); };
const vol = b => { const v = b.getSize(_ev); return v.x * v.y * v.z; };
// the width that sets the gap: the thin side of the smaller of the two parts (a magazine against the housing: the magazine's)
const gapNeed = (a, b) => thin(vol(a) <= vol(b) ? a : b);
// the clear distance between two boxes: the largest separation along any axis (0 if they touch or overlap)
const boxGap = (a, b) => Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y, a.min.z - b.max.z, b.min.z - a.max.z);
// the gap the eye sees in the side view: only the frame plane (world x and y) counts, a part moved toward the camera stays on top of its neighbour
const planeGap = (a, b) => Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y);
// the way a part moves out, in the weapon's own frame: its socket axis, unless that axis points at the camera (world z);
// then it moves up or down in the frame plane, away from the housing's middle (third acceptance, item 7)
const _xdirQ = new T.Quaternion();
function explodeDir(w, s, pt) {
  const d = new T.Vector3(s[3], s[4], s[5]).normalize(); (pt.mesh.parent || w.group).getWorldQuaternion(_xdirQ); const dw = d.clone().applyQuaternion(_xdirQ);
  if (Math.abs(dw.z) < .6) return d;
  const hb = partBox(w.housing, new T.Box3()), pb = partBox(pt, new T.Box3()), up = (pb.min.y + pb.max.y) >= (hb.min.y + hb.max.y) - .001;
  return new T.Vector3(0, up ? 1 : -1, 0).applyQuaternion(_xdirQ.invert()).normalize();
}
function explodeLayout(w) {
  const key = w.housing.uid + ':' + Object.keys(w.parts).map(k => k + w.parts[k].uid).join(',');
  if (w._xoKey === key) return; w._xoKey = key;
  const u = U(w.scale || 'hand'), save = [];
  for (const sock in w.parts) { const pt = w.parts[sock]; save.push([pt, pt.mesh.position.clone()]); }
  const placed = [partBox(w.housing, new T.Box3())];   // the housing stays where it is and counts as a neighbour
  for (const sock in w.parts) {
    const pt = w.parts[sock], s = socketPos(w, sock); if (!s) { pt._xo = 0; continue; }
    const p0 = new T.Vector3(s[0], s[1], s[2]); pt.mesh.position.copy(p0); const d = pt._xd = explodeDir(w, s, pt);
    let o = 0; const b = new T.Box3();
    for (let it = 0; it < 120; it++) {
      pt.mesh.position.set(p0.x + d.x * o, p0.y + d.y * o, p0.z + d.z * o); partBox(pt, b);
      let need = 0; for (const q of placed) { const g = gapNeed(b, q) * 1.4; need = Math.max(need, g - planeGap(b, q)); }
      if (need <= 0) break; o += Math.max(.002 * u, need * .6);
    }
    pt._xo = o; placed.push(b.clone());
  }
  for (const [pt, p] of save) { pt.mesh.position.copy(p); pt.mesh.updateMatrixWorld(true); }
}
// for the test: the clear gap between every pair (housing included) against the smaller part's width, in millimetres
function explodeReport(w) {
  const bx = [['housing', partBox(w.housing, new T.Box3())]];
  for (const sock in w.parts) bx.push([sock, partBox(w.parts[sock], new T.Box3())]);
  const pairs = [];
  for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i][1], b = bx[j][1], g = planeGap(a, b), t = gapNeed(a, b); pairs.push({ a: bx[i][0], b: bx[j][0], gapMm: +(g * 1000).toFixed(1), widthMm: +(t * 1000).toFixed(1), ratio: +(g / (t + 1e-9)).toFixed(2) }); }
  return pairs;
}
const tagTex = {};
function tagTexture(n) {
  if (tagTex[n]) return tagTex[n]; const c = mkCanvas(64, 64); if (!c) return null; const g = c.getContext('2d');
  g.fillStyle = '#F08A4B'; g.beginPath(); g.arc(32, 32, 28, 0, 6.283); g.fill(); g.fillStyle = '#16181a'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 32, 34);
  return (tagTex[n] = canvasTex(c));
}
const tagMats = {}, TAG_S = .042;
let _leadMat = null;
function explodeTag(pt, n, k) {
  if (TEST) return;
  if (k < .35 || LOOK.hideTags) { if (pt._tag) pt._tag.visible = false; if (pt._lead) pt._lead.visible = false; return; }   // hideTags: the image test shoots the parts without their numbers
  if (!pt._tag || pt._tagN !== n) {
    if (pt._tag) pt.mesh.remove(pt._tag);
    const t = tagTexture(n); if (!t) return;
    const m = tagMats[n] || (tagMats[n] = new T.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false }));
    const sp = new T.Sprite(m); sp.userData.tag = 1; sp.renderOrder = 10; pt.mesh.add(sp); pt._tag = sp; pt._tagN = n;
  }
  if (!pt._lead) {
    _leadMat = _leadMat || new T.LineBasicMaterial({ color: 0xF08A4B, depthTest: false, depthWrite: false, transparent: true });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
    const l = new T.Line(g, _leadMat); l.userData.tag = 1; l.renderOrder = 9; l.frustumCulled = false; pt.mesh.add(l); pt._lead = l;
  }
  pt._tag.visible = true; pt._lead.visible = true; pt._tag.scale.setScalar(TAG_S * (.6 + .4 * k));
}
// Numbers sit beside their part, never on it (second acceptance: tag 5 hid the muzzle brake, tag 2 the bolt).
// Worked on screen: a tag goes out from the middle of the spread, past the part's outermost corner in that direction,
// with a thin leader line from that corner; if that spot leaves the free part of the screen or touches a tag already
// placed, the next direction round the part is tried. Tags keep one size on screen (about 54 px at 900 px tall).
const _tp = new T.Vector3(), _tq = new T.Box3(), _tn = new T.Vector2(), _trc = new T.Raycaster();
function explodeTagsPlace(w) {
  if (TEST || typeof camera === 'undefined') return;
  camera.updateMatrixWorld();
  const key = camera.matrixWorld.elements.map(v => v.toFixed(3)).join() + ':' + LOOK.xT.toFixed(3) + ':' + w._xoKey + ':' + (typeof innerWidth !== 'undefined' ? innerWidth + 'x' + innerHeight : '');
  if (w._tagKey === key) return; w._tagKey = key;
  const list = [];
  for (const sock in w.parts) { const pt = w.parts[sock]; if (pt._tag && pt._tag.visible) list.push({ pt }); }
  if (!list.length) return;
  camera.updateMatrixWorld();
  const VW = (typeof innerWidth !== 'undefined' && innerWidth) || 1600, VH = (typeof innerHeight !== 'undefined' && innerHeight) || 900;
  const th = Math.tan(camera.fov * Math.PI / 360), r = .875 * (list[0].pt._tag.scale.x / th) * VH / 4;
  const toS = v => { _tp.copy(v).project(camera); return [(_tp.x + 1) / 2 * VW, (1 - _tp.y) / 2 * VH, _tp.z]; };
  const z = BV.fit && BV.fit.z, X0 = (z ? z.x0 : 0) + r + 6, X1 = (z ? z.x1 : VW) - r - 6, Y0 = (z ? z.y0 : 0) + r + 6, Y1 = (z ? z.y1 : VH) - r - 6;
  let mx = 0, my = 0, mn = 0;
  for (const q of list) {
    q.pts = []; q.pt.mesh.updateMatrixWorld(true);
    q.pt.mesh.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.tag || o.userData.ring) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox;
      for (let i = 0; i < 8; i++) q.pts.push(toS(_tp.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld))); });
    partBox(q.pt, _tq); q.c = toS(_tq.getCenter(new T.Vector3())); mx += q.c[0]; my += q.c[1]; mn++;
  }
  { const hb = partBox(w.housing, new T.Box3()), hc = toS(hb.getCenter(new T.Vector3())); mx += hc[0]; my += hc[1]; mn++; }
  mx /= mn; my /= mn;
  // a number must not sit on the weapon: a few rays through its circle must miss every part, the housing and the cables
  const obs = []; w.group.traverse(o => { if (o.isMesh && o.visible !== false && !o.userData.tag) obs.push(o); });
  const onGun = (x, y) => { for (const [ox, oy] of [[0, 0], [r * .7, 0], [-r * .7, 0], [0, r * .7], [0, -r * .7]]) { _tn.set((x + ox) / VW * 2 - 1, 1 - (y + oy) / VH * 2); _trc.setFromCamera(_tn, camera); if (_trc.intersectObjects(obs, false).length) return true; } return false; };
  const done = [];
  for (const q of list) {
    let a0 = Math.atan2(q.c[1] - my, q.c[0] - mx); if (Math.hypot(q.c[0] - mx, q.c[1] - my) < 4) a0 = -Math.PI / 2;
    { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of q.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      if (x1 - x0 > 1.8 * (y1 - y0)) a0 = q.c[1] <= my + 10 ? -Math.PI / 2 : Math.PI / 2; }   // a long part (barrel, stock) gets its number over or under its middle, not at its end next to a neighbour's
    let best = null;
    for (const da of [0, .5, -.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI]) {
      const a = a0 + da, dx = Math.cos(a), dy = Math.sin(a);
      let e = -1e9, ax = q.c[0], ay = q.c[1]; for (const p of q.pts) { const d = (p[0] - q.c[0]) * dx + (p[1] - q.c[1]) * dy; if (d > e) { e = d; ax = p[0]; ay = p[1]; } }
      const tx = q.c[0] + dx * (e + r + 14), ty = q.c[1] + dy * (e + r + 14);
      const inside = tx > X0 && tx < X1 && ty > Y0 && ty < Y1, free = done.every(t => Math.hypot(t[0] - tx, t[1] - ty) > 2 * r + 8);
      const cand = { tx, ty, ax: ax + dx * 2, ay: ay + dy * 2, dx, dy };
      if (inside && free && !onGun(tx, ty)) { best = cand; break; }
      if (inside && free && (!best || !best.ok)) { best = cand; best.ok = 1; } else if (!best) best = cand;
    }
    done.push([best.tx, best.ty]);
    const un = (x, y) => new T.Vector3(x / VW * 2 - 1, 1 - y / VH * 2, q.c[2]).unproject(camera);
    const inv = q.pt.mesh.matrixWorld.clone().invert();
    q.pt._tag.position.copy(un(best.tx, best.ty).applyMatrix4(inv));
    const p0 = un(best.ax, best.ay).applyMatrix4(inv), p1 = un(best.tx - best.dx * r, best.ty - best.dy * r).applyMatrix4(inv);
    const at = q.pt._lead.geometry.attributes.position; at.setXYZ(0, p0.x, p0.y, p0.z); at.setXYZ(1, p1.x, p1.y, p1.z); at.needsUpdate = true;
  }
}
// The pistol and carbine sit in the vise by the grip, so a magazine going down its socket ends up inside the jaws.
// The exploded view lifts the whole weapon out of the jaws, just enough that the lowest part clears them by its width.
function explodeLift(w) {
  if (w.scale !== 'hand' || typeof jawL === 'undefined') return 0;
  const jb = new T.Box3().setFromObject(jawL).union(new T.Box3().setFromObject(jawR)), top = jb.max.y;
  let lo = 1e9, gap = .01; const save = [];
  for (const sock in w.parts) { const pt = w.parts[sock], s = socketPos(w, sock); if (!s) continue; save.push([pt, pt.mesh.position.clone()]); const d = pt._xd || new T.Vector3(s[3], s[4], s[5]); pt.mesh.position.set(s[0] + d.x * pt._xo, s[1] + d.y * pt._xo, s[2] + d.z * pt._xo); const b = partBox(pt, new T.Box3()); if (b.min.y < lo) { lo = b.min.y; gap = thin(b); } }
  { const b = partBox(w.housing, new T.Box3()); if (b.min.y < lo) { lo = b.min.y; gap = thin(b) * .3; } }
  for (const [pt, p] of save) { pt.mesh.position.copy(p); pt.mesh.updateMatrixWorld(true); }
  return Math.max(0, top - lo + gap);
}
function lookCollapse(w) {
  if (!w || !w.housing) return;
  for (const sock in w.parts) { const pt = w.parts[sock]; if (pt._tag) pt._tag.visible = false; if (pt._lead) pt._lead.visible = false; }
  const u = U(w.scale);
  for (const sock in w.parts) { const s = socketPos(w, sock), pt = w.parts[sock]; if (!s) continue; const o = seatOff(pt) * u; pt.mesh.position.set(s[0] + s[3] * o, s[1] + s[4] * o, s[2] + s[5] * o); }
  rebuildCables(w);
}
// how proud of its socket a part sits: a loose part stands a hair above (the same rule as the screw look)
function seatOff(pt) { const st = screwState(pt); return st === 'ok' ? 0 : st === 'out' ? .006 : .003; }
