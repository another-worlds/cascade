// wave 3 boarding, headless: both ways, on foot, in one world. Usage: node tests/boarding.js
//  1) win in space -> dock to «Жадный» -> through our airlock and the tube into its rooms -> the crew fought on foot ->
//     the loot floats into our hold (cargo state + S.loot log) -> back in the seat, undock, the corridor comes back
//  2) lose in space -> they clamp on, cut the inner door, three boarders come aboard -> fought off on foot -> the run goes on
//  3) the same boarding lost (shot down on foot, or sitting still) -> part of the cargo taken, you wake in the seat, no death screen
const H = require('./harness.js');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'ok   ' : 'FAIL ') + m); };
const until = (B, cond, max, o) => { let st; for (let k = 0; k < max; k++) { st = B.simulate(1, o); if (cond(st)) break; } return st; };
const loc = (s, p) => p.clone().sub(s.SHIP.position).sub(s.AL_OFF);   // in the airlock's frame (02s ALROOT; the ship's own on the old K-12)

// 1) the attack, from a real space fight won by the gunner
{
  const ctx = H.load(), s = ctx.__slice, S = s.S, C = ctx.__combat, B = ctx.__boarding;
  s.applyCheckpoint('intercept'); s.act('seat');
  for (let i = 0; i < 60 * 4 && !S.interdict; i++) s.tick(1 / 60);
  s.act('cbArm'); s.act('cbArm');
  let st = null; for (let k = 0; k < 90; k++) { st = C.simulate(1, { pilot: true, choice: 'fight' }); if (st.outcome) break; }
  ok(st.outcome === 'win' && S.boarding && S.boarding.pending && B.state().ph === 'offer', 'a won fight offers the boarding: ' + (S.boarding && S.boarding.kind));
  ok(/K: стыковка/.test(s.objective().t), 'the task line offers K to dock: ' + s.objective().t);
  ok(B.accept() && B.state().ph === 'dock', 'K accepted: the tug comes alongside');
  const n0 = s.scene.children.length;
  let b = until(B, x => x.ph === 'tube' || x.ph === 'fight', 20, { pilot: false });
  const tug = s.PIRS[0], tl = loc(s, tug.pos);
  ok(b.docked && Math.abs(tl.x + 9.6) < .05 && Math.abs(tl.z + 10) < .05, 'the tug sits on our port airlock: ' + tl.x.toFixed(2) + ', ' + tl.z.toFixed(2));
  ok(Math.abs(s.SHIP.quaternion.w) > .9999, 'the freighter is held level while docked');
  ok(B.CREW.filter(m => m.st === 'idle' && m.visible !== false && m.g.visible).length === 4, 'four of their crew wait aboard the tug');
  b = until(B, x => x.ph === 'fight', 15, { pilot: false });
  ok(b.al === 'out' && b.tube === 1, 'the tube is out and the 06m airlock cycled to open: ' + b.al);
  ok(B.probe(-4.6, -6.18).floor !== null && !B.probe(-4.6, -6.18).blocked, 'the tube is walkable');
  ok(B.probe(-9.6, -11.5).floor !== null && B.probe(-9.6, -11.5).floor > 1.2, 'the tug\'s rooms are walkable floor at our deck height');
  ok(B.probe(-13.45, -10).blocked || B.probe(-13.45, -10).floor === null, 'the tug\'s outer wall is solid');
  ok(s.P.mode === 'seat', 'still in the seat until F');
  ok(B.stand() && s.P.mode === 'foot', 'F: on foot, the SMG in hand');
  let inTug = false, maxDepth = 0;
  for (let k = 0; k < 90; k++) {
    b = B.simulate(1, {});
    const l = loc(s, s.P.pos); if (l.x < -5.9) inTug = true; maxDepth = Math.min(maxDepth, l.z);
    if (b.ph !== 'fight') break;
  }
  ok(inTug, 'walked through our airlock and the tube into «Жадный»');
  ok(b.ph === 'clear' && b.foot.kills >= 2 && b.foot.shots > 5, `the crew fought on foot and the tug cleared: ${b.foot.kills} down, ${b.foot.shots} shots, ${b.foot.taken} damage taken`);
  ok(b.crew.every(c => c.st === 'down' || c.st === 'yield'), 'every pirate is down or gave up: ' + b.crew.map(c => c.name + ' ' + c.st).join(', '));
  ok(b.foot.taken > 0, 'the pirates shot back: ' + b.foot.taken);
  ok(s.RLOG.some(l => /«ЖАДНЫЙ»: /.test(l) && /Вон он|Контакт|Вижу|Стрельба|Слышали|Обхожу|Отхожу|Сдаюсь|Бросил|лежит|готов|Перезаряжаю|зацепило|Попал|задели|Пустой|Иду/.test(l)), 'barks on the radio from the crew');
  b = until(B, x => x.ph === 'done', 90, {});
  const hold = B.LOOT.filter(l => l.where === 'hold');
  ok(hold.length === 5 && hold.every(l => l.g.parent === s.SHIP), 'all five pieces of loot sit in our hold: ' + B.LOOT.map(l => l.id + ':' + l.where).join(' '));
  ok(S.cargoLoot === B.LOOT && S.loot.length === 5 && S.loot.every(e => e.src === '«Жадный»' && e.t >= 0 && e.value > 0), 'S.loot logs each piece with its source and time');
  ok(S.loot.filter(e => e.kind === 'module').length === 2 && S.loot.filter(e => e.kind === 'cargo').length === 3, 'three crates of stolen cargo and two standard modules');
  ok(s.P.mode === 'seat' && S.boarding.result === 'looted', 'back in the seat, undocked: ' + S.boarding.result);
  ok(ctx.__shipvis.AL.st === 'in' || ctx.__shipvis.AL.st === 'press', 'the airlock is closing or shut again: ' + ctx.__shipvis.AL.st);
  B.simulate(3, { pilot: false });
  ok(!S.interdict && S.cor, 'the corridor comes back after the boarding: ' + (S.cor && S.cor.ph));
  ok(s.scene.children.length <= n0 + 1, 'the scene did not grow: ' + n0 + ' -> ' + s.scene.children.length);
  ok(!S.ended, 'the run goes on');
}
// 2) the defence, won: ?start=board-lose
{
  const ctx = H.load(), s = ctx.__slice, S = s.S, B = ctx.__boarding;
  s.applyCheckpoint('board-lose');
  ok(S.interdict && B.state().kind === 'defense' && S.boarding && S.boarding.kind === 'wave3:boarding-defense', 'board-lose checkpoint: the engine is out, the tug is coming for the lock');
  let b = until(B, x => x.ph === 'fight', 25, { pilot: false });
  ok(b.ph === 'fight', 'they cut through the inner door: ' + b.ph);
  b = B.simulate(3, { pilot: false });
  const aboard = B.CREW.filter(m => m.g.visible && m.st !== 'down' && loc(s, m.pos).x > -3.3);
  ok(aboard.length >= 2, 'boarders are inside our ship: ' + B.CREW.map(m => m.name + ' ' + m.st + ' ' + loc(s, m.pos).x.toFixed(1) + ',' + loc(s, m.pos).z.toFixed(1)).join(' | '));
  ok(B.stand() && s.P.mode === 'foot', 'F: up from the seat with the SMG');
  b = until(B, x => x.ph !== 'fight', 60, {});
  ok(b.ph === 'clear' && b.outcome === 'repelled' && S.boarding.result === 'repelled', 'the boarding is fought off: ' + b.ph + ' ' + b.outcome);
  ok(S.combatResult.next === 'wave3:boarding-defense' && s.palNeed() === 2, 'no cargo lost when they are repelled: ' + s.PAL.map(p => p.where).join());
  b = until(B, x => x.ph === 'done', 90, {});
  B.simulate(6, { pilot: false });
  ok(!S.interdict && S.cor && s.MODS.engine.h > 0 && !S.ended, 'the run goes on with its damage: engine ' + s.MODS.engine.h);
}
// 3) the defence, lost on foot: shot down, part of the cargo goes, you wake in the seat
{
  const ctx = H.load(), s = ctx.__slice, S = s.S, B = ctx.__boarding;
  s.applyCheckpoint('board-lose');
  const wallet0 = S.wallet;
  let b = until(B, x => x.ph === 'ko' || x.ph === 'done', 90, { fire: false });
  ok(b.log.some(l => l.s === 'ko shot'), 'the player is shot down on foot: ' + b.log.map(l => l.s).join('|'));
  b = until(B, x => x.ph === 'done', 15, { pilot: false });
  ok(s.P.mode === 'seat' && !B.FOOT.on && !B.FOOT.down, 'wakes up in the seat');
  ok(s.palNeed() === 1 && s.PAL.some(p => p.where === 'taken') && s.PAL.some(p => p.where === 'hold'), 'they took part of the cargo, not all: ' + s.PAL.map(p => p.where).join());
  ok(S.wallet === wallet0, 'the money stays when a pallet went');
  ok(s.WEAR.some(w => w.mod === 'cargo' && /абордаж: оглушили/.test(w.src)) && S.boarding.result === 'ko' && /платформу/.test(S.boarding.lost), 'the loss is logged: ' + S.boarding.lost);
  ok(S.combatResult.outcome === 'lose', 'the combat outcome is lose');
  ok(!S.ended && !S.dead, 'no death screen, no end of the run');
  B.simulate(6, { pilot: false });
  ok(!S.interdict && S.cor && s.MODS.engine.h > 0, 'the corridor comes back on an emergency restart');
  ok(s.calcReceipt().lines.some(l => /Забрали пираты/.test(l[0]) && l[1] < 0), 'the receipt deducts the pallet they took');
}
// 4) the defence, sitting still: the captain is put down in the seat by their boatswain
{
  const ctx = H.load(), s = ctx.__slice, S = s.S, B = ctx.__boarding;
  s.applyCheckpoint('board-lose');
  const b = until(B, x => x.ph === 'done', 90, { pilot: false });
  ok(b.log.some(l => l.s === 'ko captain') && S.boarding.result === 'ko', 'sitting still, the boatswain knocks the captain out in the seat');
  ok(s.palNeed() === 1 && s.P.mode === 'seat' && !S.ended, 'one pallet taken, back in the seat, the run goes on');
}
// 5) the attack lost on foot: they put you back in your own seat and take something
{
  const ctx = H.load(), s = ctx.__slice, S = s.S, B = ctx.__boarding;
  s.applyCheckpoint('board-win');
  let b = until(B, x => x.ph === 'fight', 25, { pilot: false });
  B.stand();
  b = until(B, x => x.ph === 'done', 120, { fire: false });
  ok(S.boarding.result === 'ko' && s.P.mode === 'seat' && s.palNeed() === 1 && !S.ended, 'knocked out aboard the tug: back in the seat, a pallet gone: ' + S.boarding.result);
  B.simulate(7, { pilot: false });
  ok(!S.interdict && S.cor, 'the corridor comes back');
}
// 6) ПВ-033 П0-6 (а): a mate raised on the radio comes for the player, not for the world's origin; the boarders render
{
  const ctx = H.load(), s = ctx.__slice, S = s.S, B = ctx.__boarding;
  s.applyCheckpoint('board-lose');
  let b = until(B, x => x.ph === 'fight', 25, { pilot: false });
  B.simulate(3, { pilot: false });
  ok(B.CREW.every(m => m.st === 'off' || m.lastSeen.length() > 100), 'a boarder put aboard knows no stale point at the origin: ' + B.CREW.map(m => m.name + ' ' + m.lastSeen.length().toFixed(0)).join(', '));
  B.stand();
  const live = B.CREW.filter(m => m.st !== 'off' && m.st !== 'down' && m.st !== 'yield');
  const spot = live[0], mates = live.filter(m => m !== spot && m.pos.distanceTo(spot.pos) < 14);
  spot.lastSeen.copy(s.P.pos); spot.lastSeenAt = B.now(); B.alert(spot, 'spot');
  B.simulate(2, { pilot: false, fire: false });
  const raised = mates.filter(m => m.alert);
  ok(raised.length >= 1 && raised.every(m => m.lastSeen.distanceTo(s.P.pos) < 2), 'mates raised on the radio know where the player is: ' + raised.map(m => m.name + ' ' + m.lastSeen.distanceTo(s.P.pos).toFixed(1) + ' м').join(', '));
  const d0 = raised.map(m => m.pos.distanceTo(s.P.pos));
  B.simulate(4, { pilot: false, fire: false });
  ok(raised.some((m, i) => m.st === 'down' || m.sees || m.pos.distanceTo(s.P.pos) < d0[i] - 1), 'and they come for the player: ' + raised.map((m, i) => m.name + ' ' + d0[i].toFixed(1) + ' → ' + m.pos.distanceTo(s.P.pos).toFixed(1) + ' м' + (m.sees ? ', видит' : '')).join(', '));
  // the detail pass never takes a man off the main layer (a man stepping into a doorway is drawn at once)
  const off = []; for (const m of B.CREW) m.g.traverse(o => { if (o.isMesh && o.layers.mask !== 1) off.push(m.name); });
  ok(!off.length, 'every boarder mesh is on the drawn layer: ' + (off.join(', ') || 'all'));
}

// 6) the one wristband (06n) on foot, in its own world so it does not shift the fights above: Tab opens it on the fight tab
//    with the plan, its tabs answer a click, the left button with it up never fires, Tab again lowers it
{
  const ctx = H.load(), s = ctx.__slice, S = s.S, B = ctx.__boarding;
  s.applyCheckpoint('board-lose'); for (let k = 0; k < 40 && B.state().ph !== 'fight'; k++) B.simulate(1, { pilot: false, fire: false });
  ok(B.stand() && s.P.mode === 'foot', 'band: on foot with the SMG');
  const W = s.wrist, shots = B.FOOT.shots;
  ok(W.open() === 'fight' && W.state().up, 'Tab on foot: the band opens on the fight tab');
  for (let i = 0; i < 30; i++) s.tick(1 / 60);
  ok(W.state().k === 1 && W.press('tab:ship') && W.state().tab === 'ship', 'its tabs answer a click: ' + W.state().tab);
  ok(W.click() && B.FOOT.shots === shots && !B.FOOT.fire, 'the left button with the band up presses on it, no shot');
  W.close(); for (let i = 0; i < 20; i++) s.tick(1 / 60);
  ok(!W.state().up && W.state().k === 0, 'Tab again lowers it');
}

console.log(fails.length ? '\nFAILED ' + fails.length : '\nBOARDING OK');
process.exit(fails.length ? 1 : 0);
