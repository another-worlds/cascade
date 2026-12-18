
// ================= the belt round the port: rocks between the short jump's exit and the hangar (HANDOVER item 7) =================
// After the second jump the K-12 drops at the belt's entry (DROP_PORT, 2.4 km out) and is flown in by hand, as one flies
// into Grim HEX in Star Citizen: a channel about 200 m wide runs to the hangar's mouth, the big rocks lie outside it, a few
// smaller ones stand in it so the way bends round them. Touching one pushes the ship off with a jolt; it costs nothing yet.
// One instanced mesh draws them all; flat colours, no textures. Decided by the agent, Alex has not seen it.
const BELT = { rocks: [], im: null, warnT: -9 };
(() => {
  const r = rng(305), a = DROP_PORT.clone(), b = PORT_AT.clone().add(V(0, 9, 230)), L = b.clone().sub(a), len = L.length(), dir = L.clone().normalize();
  const side = dir.clone().cross(V(0, 1, 0)).normalize(), up = side.clone().cross(dir).normalize();
  const out0 = b.clone(), out1 = BEACON_PORT.clone();   // the way out to the zone's edge on the return stays clear too
  const put = (t, off, ang, rad) => { const p = a.clone().addScaledVector(dir, t * len).addScaledVector(side, Math.cos(ang) * off).addScaledVector(up, Math.sin(ang) * off * .6);
    if (p.distanceTo(PORT_AT) < 300 + rad || segDist(out0, out1, p) < 150 + rad || segDist(out0, PORT_AT.clone().add(V(0, 9, 650)), p) < 150 + rad) return; BELT.rocks.push({ p, r: rad }); };
  for (let i = 0; i < 170; i++) { const rad = 10 + Math.pow(r(), 2) * 55; put(.04 + r() * .82, 120 + rad + r() * 520, r() * Math.PI * 2, rad); }   // the field outside the channel: off its centre line by more than its own size
  for (let i = 0; i < 9; i++) { const t = .12 + i * .09, s = i % 2 ? 1 : -1; put(t, 62 + r() * 18, s > 0 ? .2 : Math.PI - .2, 9 + r() * 8); }   // a few in the channel, side to side
  const geo = new T.IcosahedronGeometry(1, 1), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const v = V(pos.getX(i), pos.getY(i), pos.getZ(i)), k = .78 + .44 * Math.abs(Math.sin(v.x * 3.1 + v.y * 5.7) * Math.cos(v.z * 4.3)); pos.setXYZ(i, v.x * k, v.y * k * .82, v.z * k); }
  geo.computeVertexNormals();
  const mat = std({ color: 0x6b625a, roughness: .92, metalness: .05, flatShading: true });
  const im = new T.InstancedMesh(geo, mat, BELT.rocks.length), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  BELT.rocks.forEach((k, i) => { e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e); m4.compose(k.p, q, V(k.r, k.r, k.r)); im.setMatrixAt(i, m4); });
  im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.userData.belt = 1; scene.add(im); BELT.im = im;
})();
// the ship's hull is about 30 m round its centre for this (the blades reach out to 30 m)
function beltPush(dt) {
  if (S.trip !== 'out' && S.trip !== 'back') return;
  const sp = SHIP.position;
  for (const k of BELT.rocks) {
    const d = sp.distanceTo(k.p), min = k.r + 28;
    if (d >= min) continue;
    const n = sp.clone().sub(k.p).normalize(); sp.copy(k.p).addScaledVector(n, min);
    const vn = SH.vel.dot(n); if (vn < 0) SH.vel.addScaledVector(n, -vn * 1.3);
    SHAKE = Math.max(SHAKE, Math.min(1, -vn / 30 + .2));
    if (now - BELT.warnT > 2.5) { BELT.warnT = now; play('thud'); say('Задел камень: обходи, канал к ангару отмечен огнями'); }
  }
}
// the channel's lights: a line of small amber lamps every 150 m along its edge, so the way in reads from the drop point
{ const a = DROP_PORT.clone(), b = PORT_AT.clone().add(V(0, 9, 230)), dir = b.clone().sub(a), len = dir.length(); dir.normalize();
  const side = dir.clone().cross(V(0, 1, 0)).normalize();
  for (let s = 0; s < len; s += 150) for (const k of [-1, 1]) blinker(scene, ...a.clone().addScaledVector(dir, s).addScaledVector(side, k * 105).toArray(), 0xf0b22e, 2.2, s / 600, 9); }
