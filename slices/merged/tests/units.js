// small numeric checks for wave 4 that need no browser: the toggle curve, the hand, containers, rounded edges near the eye
const vm = require('vm'), ctx = require('./ctx.js'), s = ctx.__slice, T = ctx.THREE;
const ev = e => (e in s ? s[e] : vm.runInContext(e, ctx));
const fails = [], ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails.push(m); };
// toggle: 90 ms, passes the middle at 30..45 ms, overshoots 6..10 %, the click is scheduled at the middle
{ const f = ev('swCurve'), T90 = ev('SW_T') * 1000; let mx = 0, t50 = null; for (let i = 0; i <= 9000; i++) { const x = i / 9000, v = f(x); mx = Math.max(mx, v); if (t50 === null && v >= .5) t50 = x * T90; }
  ok(Math.abs(T90 - 90) < 1e-6, 'toggle lasts ' + T90 + ' ms');
  ok(t50 >= 30 && t50 <= 45, 'toggle crosses 50% at ' + t50.toFixed(1) + ' ms');
  ok((mx - 1) * 100 >= 6 && (mx - 1) * 100 <= 10, 'toggle overshoot ' + ((mx - 1) * 100).toFixed(1) + '%');
  ok(Math.abs(ev('SW_MID') * 1000 - t50) < 1, 'click scheduled at ' + (ev('SW_MID') * 1000).toFixed(1) + ' ms'); }
// the beam hand: no boxes
{ let box = 0, cap = 0; ev('TBG').hand.traverse(o => { if (o.isMesh) { if (o.geometry.type === 'BoxGeometry') box++; if (o.geometry.type === 'CapsuleGeometry') cap++; } });
  ok(box === 0 && cap >= 8, 'beam hand: ' + box + ' boxes, ' + cap + ' capsules'); }
// containers: one material each
{ let n = 0, multi = 0; for (const p of s.PAL.concat(s.BACK || [])) p.g.traverse(o => { if (o.isMesh && o.userData.cargoBody) { n++; if (Array.isArray(o.material) && o.material.length !== 1) multi++; } });
  ok(n > 0 && multi === 0, 'containers: ' + n + ' bodies, ' + multi + ' with more than one material'); }
// rounded edges: no plain box within 2 m of the pilot's eye
{ s.SHIP.updateMatrixWorld(true); const eye = s.SHIP.localToWorld(s.SEAT_EYE.clone()), sp = new T.Sphere(), sz = new T.Vector3(); let plain = 0, shaped = 0; const ex = [];
  s.SHIP.traverse(o => { if (!o.isMesh || o.geometry.type !== 'BoxGeometry') return; const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.every(m => m.visible === false)) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (sp.center.distanceTo(eye) - sp.radius > 2) return;
    const pr = g.parameters;
    if (!ev('plainBox')(g)) shaped++; else { plain++; if (ex.length < 5) ex.push((o.parent && o.parent.name || '?') + ' ' + [pr.width, pr.height, pr.depth].map(v => v.toFixed(2)).join('x')); } });
  ok(plain === 0, 'within 2 m of the seat eye: ' + plain + ' plain boxes, ' + shaped + ' tapered hull pieces built from a box' + (ex.length ? ' e.g. ' + ex.join(', ') : '')); }
console.log(fails.length ? 'UNITS FAIL ' + fails.length : 'UNITS OK');
