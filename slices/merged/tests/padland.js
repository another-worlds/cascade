// landing on the port pad (its centre is PORT_AT + DOCKOFF: v2 stands 24.7 m further in): anywhere inside the ring of red lamps the clamps catch the ship; outside it, or without clearance, a hint says why
const ctx = require('./ctx.js'); const vm = require('vm'); const s = ctx.__slice, T = ctx.THREE, S = s.S;
const run = (code) => vm.runInContext(code, ctx);
const trial = (dx, dz, clear) => {
  s.applyCheckpoint('approach'); S.landClear = clear; S.landed = false; S.clamped = false; S.padHintAt = 0; S.padHint = '';
  s.SHIP.position.copy(s.PORT_AT).add(s.DOCKOFF).add(new T.Vector3(dx, .4, dz)); s.SH.vel.set(0, -.5, 0); s.SHIP.quaternion.identity();
  for (let i = 0; i < 60 * 4; i++) s.tick(1 / 60);
  return { landed: !!S.landed, hint: S.padHint || '' };
};
const a = trial(6, 5, true), b = trial(11, 0, true), c = trial(0, 0, false);
console.log(JSON.stringify({ a, b, c }));
const ok = a.landed && !b.landed && /круге/.test(b.hint) && !c.landed && /разрешения/.test(c.hint);
console.log(ok ? 'PADLAND OK' : 'PADLAND FAIL');
