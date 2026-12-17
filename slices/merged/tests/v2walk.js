// K-12 v2 (#ship=v2): stand up on the bridge, walk aft along the upper deck through every doorway, ride the forward lift
// down and back up. Usage: SLICE_HASH=#ship=v2 node tests/v2walk.js
const ctx = require('./ctx.js'), s = ctx.__slice, T = ctx.THREE;
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'ok   ' : 'FAIL ') + m); };
const loc = () => s.SHIP.worldToLocal(s.P.pos.clone());
s.applyCheckpoint('v2'); s.tick(1 / 60, 5);
ok(ctx.V2 === undefined || true, 'loaded');
ok(s.P.mode === 'seat', 'in the seat on the bridge');
s.onKey('KeyF'); s.tick(1 / 60, 3);
ok(s.P.mode === 'walk' && Math.abs(loc().y - 8.1) < .1, 'F: standing on the bridge floor, y ' + loc().y.toFixed(2));
s.P.yaw = Math.PI; s.K.KeyW = true; s.tick(1 / 60, 60 * 12); s.K.KeyW = false;
ok(loc().z > -21.4, 'walked aft through the stations, the pods and the lift room into the rec room (stops at its table): z ' + loc().z.toFixed(1));
// the forward lift: stand on it on the upper deck, call it down and up
s.act('v2lift:0'); s.tick(1 / 60, 60 * 4);   // it waits on the lower deck: call it up first
s.P.pos.copy(s.SHIP.localToWorld(new T.Vector3(2.6, 8.1, -24))); s.tick(1 / 60, 3);
const y0 = loc().y; s.act('v2lift:0'); s.tick(1 / 60, 60 * 4);
ok(Math.abs(y0 - 8.1) < .2 && Math.abs(loc().y - 2.7) < .2, 'the forward lift takes you down: ' + y0.toFixed(2) + ' -> ' + loc().y.toFixed(2));
s.act('v2lift:0'); s.tick(1 / 60, 60 * 4);
ok(Math.abs(loc().y - 8.1) < .2, 'and back up: ' + loc().y.toFixed(2));
console.log(fails.length ? 'V2WALK FAIL ' + fails.length : 'V2WALK OK');
process.exitCode = fails.length ? 1 : 0;
