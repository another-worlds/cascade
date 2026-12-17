
// ---------- arms from the table's sockets (ТЗ v4, 4.2; принципы Лёши 3–5) ----------
// Every free part at the centre bench gets its own arm: it rises from the nearest free socket of the 50 mm grid behind
// the weapon, takes the part from below and behind, and only holds it: it brings it to its socket, holds it at an angle,
// turns it, the way a vise or a third hand would. Inserting, snapping in and torquing stay the player's (the answer to
// Alex's «зачем там тогда человек»). A long part (barrel, rails, frame, stock) is held at two points by two arms.
// When the player torques a screw the arm goes rigid (a collar lights, a clamp clicks); once the part is fixed it lets
// go and sinks back into its socket, and the cap closes. Refs: Kawasaki assembly cell (one holds, another brings),
// the Avengers suit-off arms (one arm per piece), MIT inFORM (the table as a living surface), Botero's Trinity handler.
// The arm is a telescoping column, a telescoping boom from the shoulder to the wrist and a two-finger gripper: plain
// geometry, so the pose follows the part every frame without a solver that can fail.
const ARMS = { list: [], log: [], on: true };
const ARM_M = {
  // light satin metal against the dark weapon and the grey backdrop: the arm reads as a tool, not as part of the gun
  body: std({ color: 0xc3cad1, roughness: .32, metalness: .55 }), dark: std({ color: 0x59636d, roughness: .45, metalness: .6 }),
  joint: std({ color: 0x7c8792, roughness: .35, metalness: .7 }), collar: new T.MeshBasicMaterial({ color: 0x4f7c88 }), lock: new T.MeshBasicMaterial({ color: 0x9fe9f7 }),
};
const ARM_G = { col: new T.CylinderGeometry(.01, .013, 1, 12), boomO: new T.CylinderGeometry(.0085, .0085, 1, 12), boomI: new T.CylinderGeometry(.0058, .0058, 1, 10), ball: new T.SphereGeometry(.016, 14, 10), finger: new T.BoxGeometry(.005, .009, .034), collar: new T.CylinderGeometry(.012, .012, .016, 14) };
// the holes an arm may use: behind the weapon (further from the camera than the vise), so it never comes between
// v4.3: not right under the vise either, so a boom never passes through its base
function armHoles(sc = 'hand') { return sc === 'ship' ? CRB.grid.map(h => (h.sc = 'ship', h)) : BENCH.grid.filter(h => h.z < VISE.z - .09 && Math.hypot(h.x - VISE.x, h.z - VISE.z) > .3 && Math.abs(h.x - VISE.x) < .7); }
// the cradle's arms are the same tool four times the size: industrial manipulators from the floor (v4.3, С2)
const ARM_GS = { col: new T.CylinderGeometry(.04, .055, 1, 14), boomO: new T.CylinderGeometry(.034, .034, 1, 14), boomI: new T.CylinderGeometry(.023, .023, 1, 12), ball: new T.SphereGeometry(.065, 14, 10), finger: new T.BoxGeometry(.02, .036, .14), collar: new T.CylinderGeometry(.048, .048, .064, 14) };
function makeArm(sc = 'hand') {
  const g = new T.Group(); g.visible = false; scene.add(g); const G = sc === 'ship' ? ARM_GS : ARM_G;
  const col = new T.Mesh(G.col, ARM_M.body), sh = new T.Mesh(G.ball, ARM_M.joint), bo = new T.Mesh(G.boomO, ARM_M.dark), bi = new T.Mesh(G.boomI, ARM_M.body);
  const wr = new T.Group(), co = new T.Mesh(G.collar, ARM_M.collar), f1 = new T.Mesh(G.finger, ARM_M.dark), f2 = new T.Mesh(G.finger, ARM_M.dark);
  co.rotation.x = Math.PI / 2; wr.add(co); wr.add(f1); wr.add(f2); [col, sh, bo, bi].forEach(m => g.add(m)); g.add(wr);
  for (const m of [col, sh, bo, bi, co, f1, f2]) { m.castShadow = false; m.receiveShadow = false; m.userData.arm = 1; }
  return { g, col, sh, bo, bi, wr, co, f1, f2, hole: null, pt: null, at: 0, k: 0, state: 'idle', lock: false, grip: new T.Vector3(), open: 1, t: 0, sc };
}
// take arms for a part (two for a long one); the grip points sit on the part's far side, a little below its middle
// `dest`: where the part will be held (a pose in a parent), so the arm comes up from the hole nearest the work, not the rack
function armTake(pt, why, dest) {
  const sc = pt.scale || 'hand'; if (BENCH.tier !== 'center' || (sc === 'ship' && !CRB.grid.length)) return [];
  armRelease(pt, true);
  const b = localBox(pt.mesh), sz = b.getSize(new T.Vector3()), long = Math.max(sz.x, sz.y, sz.z) > (sc === 'ship' ? .9 : .22) && (pt.type === 'barrel' || pt.type === 'rails' || pt.type === 'housing' || pt.type === 'stock');
  const zs = long ? [b.min.z + sz.z * .22, b.min.z + sz.z * .78] : [(b.min.z + b.max.z) / 2], out = [];
  const used = new Set(ARMS.list.filter(a => a.pt).map(a => a.hole));
  pt.mesh.updateMatrixWorld(true);
  for (const z of zs) {
    // the grip on the part's far side from the player: local +x at the vise, local -x at the cradle (its build group faces the other way)
    const gl = new T.Vector3(sc === 'ship' ? b.min.x - .002 : b.max.x + .002, b.min.y + sz.y * .35, z), gw = dest ? (dest.parent.updateMatrixWorld(true), dest.parent.localToWorld(gl.clone().applyQuaternion(dest.q || new T.Quaternion()).add(dest.p))) : gl.clone().applyMatrix4(pt.mesh.matrixWorld);
    let best = null, bd = 1e9; for (const h of armHoles(sc)) { if (used.has(h)) continue; const d = Math.hypot(h.x - gw.x, h.z - gw.z) + (sc === 'hand' ? Math.max(0, h.z - (VISE.z - .15)) * 2 : 0); if (d < bd) { bd = d; best = h; } }
    if (!best) break; used.add(best);
    let a = ARMS.list.find(x => !x.pt && x.state === 'idle' && x.sc === sc); if (!a) { a = makeArm(sc); ARMS.list.push(a); }
    a.pt = pt; a.hole = best; a.grip.copy(gl); a.state = 'rise'; a.t = 0; a.k = 0; a.open = 1; a.lock = false; a.why = why || ''; a.near = undefined; a.g.visible = true;
    capOpen(best, true); out.push(a);
  }
  if (out.length) { sfx('slide', .35); ARMS.log.push({ t: S.clock, uid: pt.uid, ev: 'take', n: out.length }); armsTick(0); }   // posed at once: no frame drawn in an old pose
  return out;
}
// let the part go: fingers open, the arm sinks into its socket, the cap closes behind it
function armRelease(pt, quiet) {
  for (const a of ARMS.list) if (a.pt === pt) { a.state = 'sink'; a.t = 0; a.lock = false; a.wasPt = pt; a.pt = null; if (!quiet) ARMS.log.push({ t: S.clock, uid: pt.uid, ev: 'release' }); }
}
function armsOf(pt) { return ARMS.list.filter(a => a.pt === pt); }
// rigid grip under the screwdriver: the collar lights and a clamp clicks, once
function armLock(pt, on) {
  let any = false; for (const a of ARMS.list) if (a.pt === pt && a.lock !== on) { a.lock = on; any = true; }
  if (any && on) { sfx('vise'); ARMS.log.push({ t: S.clock, uid: pt.uid, ev: 'lock' }); }
}
function capOpen(h, open) {
  const caps = h.sc === 'ship' ? CRB.caps : BENCH.caps; if (!caps) return; const m = new T.Matrix4(); h.used = open;
  if (h.sc === 'ship') m.makeTranslation(h.x + (open ? .07 : 0), open ? .002 : .006, h.z); else m.makeTranslation(h.x + (open ? .016 : 0), SB.y + (open ? .002 : .004), h.z); caps.setMatrixAt(h.i, m); caps.instanceMatrix.needsUpdate = true;
}
const _aw = new T.Vector3(), _as = new T.Vector3(), _ad = new T.Vector3(), _ay = new T.Vector3(0, 1, 0), _aq = new T.Quaternion();
// place a cylinder of unit height between two points
function armSeg(m, a, b, r) { _ad.subVectors(b, a); const l = Math.max(_ad.length(), 1e-4); m.position.copy(a).addScaledVector(_ad, .5); m.quaternion.setFromUnitVectors(_ay, _ad.multiplyScalar(1 / l)); m.scale.set(1, l, 1); }
function armsTick(dt) {
  for (const a of ARMS.list) {
    if (a.state === 'idle') continue; a.t += dt;
    const h = a.hole, ship = a.sc === 'ship', floor = ship ? -.05 : SB.y - .02, base = _as.set(h.x, floor, h.z);
    if (a.state === 'rise') { a.k = Math.min(1, a.t / .3); if (a.k >= 1) { a.state = 'hold'; a.t = 0; } }
    else if (a.state === 'sink') { a.k = Math.max(0, 1 - a.t / .35); if (a.k <= 0) { a.state = 'idle'; a.g.visible = false; capOpen(h, false); continue; } }
    // the wrist goes to the grip point on the part (or, sinking, back down to its hole)
    const pt = a.pt || a.wasPt; let gw;
    if (pt && pt.mesh) { pt.mesh.updateMatrixWorld(true); gw = _aw.copy(a.grip).applyMatrix4(pt.mesh.matrixWorld); } else gw = _aw.set(h.x, floor + (ship ? .4 : .12), h.z);
    // v4.3: an arm reaches only so far from its socket (hand 0.6 m, cradle 2.4 m): a part further away (still on the rack,
    // or on its way there) travels alone and the arm waits in its socket, then meets it; no boom across the rack's walls
    const far = Math.hypot(gw.x - h.x, gw.z - h.z) > (ship ? 2.4 : .6) || gw.y < floor + (ship ? .3 : .05); a.near = (a.near === undefined ? (far ? 0 : 1) : a.near); a.near += ((far ? 0 : 1) - a.near) * Math.min(1, dt * 9);
    const kk = a.k * a.near; a.g.visible = kk > .02;
    // by the vise the shoulder rises over the jaws, so the boom comes down onto the part instead of through the jaws
    const byVise = !ship && Math.hypot(gw.x - VISE.x, gw.z - VISE.z) < .3, shoulderY = ship ? Math.min(gw.y - .3, 1.1) : byVise ? Math.max(gw.y + .04, VISE.y + .06) : Math.min(gw.y - .05, SB.y + .26), top = new T.Vector3(h.x, floor + (shoulderY - floor) * kk, h.z);
    const wrist = gw.clone().add(ship ? new T.Vector3(0, -.05, -.14) : new T.Vector3(0, -.012, -.034));
    const reach = top.clone().lerp(wrist, ease(byVise ? clamp((kk - .5) * 2, 0, 1) : kk));   // by the vise: up first, then in
    armSeg(a.col, base, top, .008); a.sh.position.copy(top);
    const mid = top.clone().lerp(reach, .45); armSeg(a.bo, top, mid, .0065); armSeg(a.bi, mid, reach, .0042);
    a.wr.position.copy(reach); a.wr.lookAt(gw); a.open += ((a.state === 'hold' && a.k >= 1 ? 0 : 1) - a.open) * Math.min(1, dt * 12);
    const fu = ship ? 4 : 1; a.f1.position.set((-.006 - .006 * a.open) * fu, 0, .02 * fu); a.f2.position.set((.006 + .006 * a.open) * fu, 0, .02 * fu);
    a.co.material = a.lock ? ARM_M.lock : ARM_M.collar;
  }
}
// for the test: how many arms are out, how many parts they hold
function armsReport() { const out = ARMS.list.filter(a => a.state !== 'idle'); return { out: out.length, parts: new Set(out.filter(a => a.pt).map(a => a.pt.uid)).size, holes: out.map(a => [+a.hole.x.toFixed(3), +a.hole.z.toFixed(3)]) }; }
// the exploded view at the centre: every part in its own arm while the parts stand apart (ТЗ 3: «детали в разносе держат руки»)
function explodeArms(on) {
  const w = S.wpn[S.mode]; if (!S.mode || !w || !w.housing) return;
  for (const k in w.parts) { const pt = w.parts[k]; if (on) { if (!armsOf(pt).length) armTake(pt, 'explode'); } else if (armsOf(pt).some(a => a.why === 'explode')) after(.36, () => { if (!LOOK.explode) armRelease(pt); }); }
}
