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
console.log(clip === 0 && hid === 0 && span < 140 ? 'SCREENS OK' : 'SCREENS FAIL');
