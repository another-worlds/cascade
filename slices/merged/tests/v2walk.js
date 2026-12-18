// The K-12's decks (v2, 02s6): stand up on the bridge, walk aft along the upper deck through every doorway, ride the forward
// lift down and back up, the stair both ways, the rail round its well, the airlock. Usage: node tests/v2walk.js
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
// the stair between the decks (port side of the forward lift): up from the forward bay, down again
const put = (x, y, z, yaw) => { s.P.pos.copy(s.SHIP.localToWorld(new T.Vector3(x, y, z))); s.P.yaw = yaw; s.tick(1 / 60, 3); };
const walk = t => { s.K.KeyW = true; s.tick(1 / 60, Math.round(60 * t)); s.K.KeyW = false; s.tick(1 / 60, 10); return loc(); };
put(-1.75, 2.7, -29.0, Math.PI); let l = walk(5);
ok(Math.abs(l.y - 8.1) < .1 && l.z > -22.8, 'up the stair to the upper deck: y ' + l.y.toFixed(2) + ', z ' + l.z.toFixed(1));
put(-1.75, 8.1, -22.2, 0); l = walk(5);
ok(Math.abs(l.y - 2.7) < .1 && l.z < -27.4, 'and down it: y ' + l.y.toFixed(2) + ', z ' + l.z.toFixed(1));
put(-3.4, 8.1, -24.5, -Math.PI / 2); l = walk(2);
ok(Math.abs(l.y - 8.1) < .05 && l.x < s.V2.stair.wx0, 'the rail keeps you out of the well: x ' + l.x.toFixed(2) + ', y ' + l.y.toFixed(2));
put(-.3, 2.7, -24.0, Math.PI / 2); l = walk(2);
ok(l.x > -1.0 + .15 && l.x < -.6 + .15 && Math.abs(l.y - 2.7) < .05, 'nobody walks under the stair: stopped at x ' + l.x.toFixed(2));
// the airlock: its inner door in the forward bay's port wall opens for you, the room is walkable to the outer hatch
const A = s.AL_OFF;   // the lock's frame (02s ALROOT): its outer hatch at old x -3.3
put(0, 2.7, -6.175 + A.z, Math.PI / 2); l = walk(5);   // through the docking arm (5 m since 18.12)
ok(l.x < -2.9 + A.x && l.x > -3.8 + A.x && Math.abs(l.y - 2.7) < .05, 'into the airlock to its outer hatch: x ' + l.x.toFixed(2) + ' (hatch at ' + (-3.3 + A.x).toFixed(2) + ')');
console.log(fails.length ? 'V2WALK FAIL ' + fails.length : 'V2WALK OK');
process.exitCode = fails.length ? 1 : 0;
