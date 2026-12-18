// screens must not go through anything: for every screen in the scene, look at it from 60 cm in front and check that
// nothing cuts its plane; in the cockpit, also look from the pilot's eye and check nothing hides any of it.
const ctx = require('./ctx.js'), s = ctx.__slice, T = ctx.THREE;
const scene = s.scene; scene.updateMatrixWorld(true);
const ray = new T.Raycaster(); ray.camera = s.camera || new T.PerspectiveCamera();
const visible = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
const solid = h => { const m = Array.isArray(h.object.material) ? h.object.material[h.face ? h.face.materialIndex : 0] : h.object.material;
  if (!m || m.visible === false) return false; if (h.object.isSprite || h.object.isPoints || h.object.isLine) return false;
  if (m.transparent && (m.opacity < .6 || m.blending === T.AdditiveBlending)) return false; return visible(h.object); };
const isScreen = o => o.isMesh && o.userData.tex && o.geometry.type === 'PlaneGeometry';
const under = (o, root) => { for (let x = o; x; x = x.parent) if (x === root) return true; return false; };
const screens = []; scene.traverse(o => { if (isScreen(o) && visible(o)) screens.push(o); });
const name = o => { const p = []; for (let x = o; x && p.length < 3; x = x.parent) p.push(x.name || x.type); return p.join('<'); };
const samples = (m, k = .1) => { const g = m.geometry.parameters, out = []; for (const a of [-.5 + k, 0, .5 - k]) for (const b of [-.5 + k, 0, .5 - k]) out.push(m.localToWorld(new T.Vector3(a * g.width, b * g.height, 0))); return out; };
let clip = 0; const clipList = [];
for (const m of screens) {
  const g = m.geometry.parameters; if (g.width < .12 || g.height < .05) continue;      // tiny caption strips ride on other screens
  const n = new T.Vector3(0, 0, 1).transformDirection(m.matrixWorld), root = m.userData.unit || m.parent;
  for (const p of samples(m)) {
    const eye = p.clone().addScaledVector(n, .6), d = eye.distanceTo(p);
    ray.set(eye, p.clone().sub(eye).normalize()); ray.far = d + .05;
    const hits = ray.intersectObjects(scene.children, true).filter(solid);
    const bad = hits.find(h => h.object !== m && !under(h.object, root) && h.distance > d - .06 && h.distance < d - .004 && !isScreen(h.object));
    if (bad) { clip++; clipList.push(`${m.uuid.slice(0, 4)} ${g.width.toFixed(2)}x${g.height.toFixed(2)} @${m.getWorldPosition(new T.Vector3()).toArray().map(v => v.toFixed(1))} cut by ${name(bad.object)} ${JSON.stringify(bad.object.geometry.parameters||{}).slice(0,50)} ${bad.distance.toFixed(3)}/${d.toFixed(3)}`); break; }
  }
}
// the pilot's eye: every cockpit screen and the power switch fully in view
const eye = s.SHIP.localToWorld(s.SEAT_EYE.clone()); let hid = 0; const hidList = [];
const ck = [...s.CK.scr, ...s.SH.mfd];
for (const m of ck) { const root = m.userData.unit;
  for (const p of samples(m, .06)) { const d = eye.distanceTo(p); ray.set(eye, p.clone().sub(eye).normalize()); ray.far = d + .05;
    const h = ray.intersectObjects(scene.children, true).filter(solid).find(h => h.distance < d - .004 && !under(h.object, root));
    if (h) { hid++; hidList.push(`cockpit screen ${m.userData.group} hidden by ${name(h.object)} ${h.object.geometry.type} ${JSON.stringify(h.object.geometry.parameters||{}).slice(0,50)} ${s.SHIP.worldToLocal(h.point.clone()).toArray().map(v=>v.toFixed(2))} at ${h.distance.toFixed(2)}/${d.toFixed(2)}`); break; } } }
{ const pw = s.SH.props.power, p = pw.localToWorld(new T.Vector3(0, .06, 0)), d = eye.distanceTo(p); ray.set(eye, p.clone().sub(eye).normalize()); ray.far = d;
  const h = ray.intersectObjects(scene.children, true).filter(solid).find(h => !under(h.object, pw) && h.distance < d - .01);
  if (h) { hid++; hidList.push('power switch hidden by ' + name(h.object)); } }
// the screen arc: compact, all within a 110° cone in front of the pilot
const ang = ck.map(m => { const p = m.getWorldPosition(new T.Vector3()).sub(eye); const l = p.clone().applyQuaternion(s.SHIP.quaternion.clone().invert()); return Math.atan2(-l.x, -l.z) * 180 / Math.PI; });
const span = Math.max(...ang) - Math.min(...ang) + 34;
console.log('screens checked', screens.length, 'clipping', clip); clipList.slice(0, 12).forEach(l => console.log('  CLIP', l));
console.log('cockpit screens', ck.length, 'hidden', hid); hidList.forEach(l => console.log('  HID', l));
console.log('cockpit arc span', span.toFixed(0) + '°', 'yaws', ang.map(a => a.toFixed(0)).join(' '));
// rule К-8 of ПВ-031 (the cockpit after Drake's Cutter): seen from the eye, no screen's outline overlaps another's or the
// module panel's; the panel's centre is within 60° right and 50° down and nothing hides it; every key and button is in
// arm's reach (1.3 m) and inside the head's turn (±110°, +60°/−70°)
const inv = s.SHIP.quaternion.clone().invert();
const angE = p => { const l = p.clone().sub(eye).applyQuaternion(inv); return [Math.atan2(-l.x, -l.z) * 180 / Math.PI, Math.atan2(l.y, Math.hypot(l.x, l.z)) * 180 / Math.PI]; };
const quad = (o, w, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => angE(o.localToWorld(new T.Vector3(x * w / 2, y * h / 2, 0))));
const sat = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % 4], nx = y2 - y1, ny = x1 - x2;
  const pa = A.map(([x, y]) => x * nx + y * ny), pb = B.map(([x, y]) => x * nx + y * ny); if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false; } return true; };
const outl = s.CK.scr.map(m => ({ n: m.userData.group, q: quad(m.userData.unit, m.geometry.parameters.width + .05, m.geometry.parameters.height + .075) }));
const mp = s.CK.mpanel, MP = s.CK.mface.geometry.parameters; outl.push({ n: 'module panel', q: quad(mp, MP.width + .03, MP.height + .03) });
const over = []; for (let i = 0; i < outl.length; i++) for (let j = i + 1; j < outl.length; j++) if (sat(outl[i].q, outl[j].q)) over.push(outl[i].n + ' × ' + outl[j].n);
const mc = angE(mp.getWorldPosition(new T.Vector3()));
let mpHid = 0; for (const [x, y] of [[-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4], [0, 0]]) { const p = mp.localToWorld(new T.Vector3(x * MP.width, y * MP.height, .02)), d = eye.distanceTo(p);
  ray.set(eye, p.clone().sub(eye).normalize()); ray.far = d; const h = ray.intersectObjects(scene.children, true).filter(solid).find(h => !under(h.object, mp) && h.distance < d - .01); if (h) mpHid++; }
const reach = []; scene.traverse(o => { const id = o.userData && o.userData.pick; if (!id || !(under(o, mp) || s.CK.scr.some(m => under(o, m.userData.unit)))) return;
  const p = o.getWorldPosition(new T.Vector3()), [yw, pt] = angE(p), d = eye.distanceTo(p); if (d > 1.3 || Math.abs(yw) > 110 || pt < -70 || pt > 60) reach.push(id + ' ' + d.toFixed(2) + ' м ' + yw.toFixed(0) + '° ' + pt.toFixed(0) + '°'); });
console.log('outlines overlapping', over.length, over.join(', ')); console.log('module panel centre', mc.map(v => v.toFixed(0) + '°').join(' '), 'hidden samples', mpHid); console.log('out of reach', reach.length, reach.slice(0, 6).join(', '));
const k8 = !over.length && mc[0] >= -60 && mc[1] >= -50 && !mpHid && !reach.length;
// rule Х-2 of ПВ-031 (the hangars, Alex 17.12: «текст экрана на стене закрывается панелью»): in front of every screen in the
// world (the cockpit's are checked above) a 60° cone is free: seen from three points 1.8 m out (1.2 m in a ship's room), straight on and 30° to
// each side, nothing hides any part of it. The screen's own unit and the screens themselves do not count.
let cone = 0; const coneList = [];
const ckSet = new Set(ck), ckUnits = s.CK.scr.map(m => m.userData.unit).concat([s.CK.mpanel]);
for (const m of screens) {
  const g = m.geometry.parameters; if (g.width < .3 || g.height < .15 || ckSet.has(m) || ckUnits.some(u => u && under(m, u))) continue;
  const p0 = m.getWorldPosition(new T.Vector3()), n = new T.Vector3(0, 0, 1).transformDirection(m.matrixWorld), up = new T.Vector3(0, 1, 0);
  const side = new T.Vector3().crossVectors(up, n); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize();
  const inShip = under(m, s.SHIP), root = m.userData.unit || m.parent, R = (inShip ? 1.2 : 1.8) + Math.max(g.width, g.height) * .6;   // in a ship's room you read from closer
  let bad = null;
  for (const a of [0, -30, 30]) {
    const dir = n.clone().multiplyScalar(Math.cos(a * Math.PI / 180)).addScaledVector(side, Math.sin(a * Math.PI / 180)), eyeP = p0.clone().addScaledVector(dir, R);
    for (const p of samples(m, .12)) { const d = eyeP.distanceTo(p); ray.set(eyeP, p.clone().sub(eyeP).normalize()); ray.far = d;
      const h = ray.intersectObjects(scene.children, true).filter(solid).find(h => h.object !== m && !under(h.object, root) && !isScreen(h.object) && h.distance < d - .02);
      if (h) { bad = `${a}° ${name(h.object)} ${JSON.stringify(h.object.geometry.parameters || {}).slice(0, 60)} at ${h.distance.toFixed(2)}/${d.toFixed(2)}`; break; } }
    if (bad) break;
  }
  if (bad) { cone++; coneList.push(`${g.width.toFixed(2)}x${g.height.toFixed(2)} @${p0.toArray().map(v => v.toFixed(1))}: ${bad}`); }
}
console.log('world screens with a blocked 60° cone', cone); coneList.slice(0, 12).forEach(l => console.log('  CONE', l));
console.log(clip === 0 && hid === 0 && span < 140 && k8 && cone === 0 ? 'SCREENS OK' : 'SCREENS FAIL');
