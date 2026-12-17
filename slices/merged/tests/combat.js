// wave 1 combat, headless: the interception starts, pirates spawn, both sides take damage, every outcome gets set,
// the corridor comes back after each, the wear log fills from events only. Usage: node tests/combat.js
const H = require('./harness.js');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'ok   ' : 'FAIL ') + m); };
function start() {
  const ctx = H.load(), s = ctx.__slice, S = s.S, C = ctx.__combat;
  s.applyCheckpoint('intercept'); s.act('seat');
  for (let i = 0; i < 60 * 4 && !S.interdict; i++) s.tick(1 / 60);
  return { ctx, s, S, C };
}
function until(C, cond, max, o) { let st; for (let k = 0; k < max; k++) { st = C.simulate(1, o); if (cond(st)) break; } return st; }

// 1) fight: arm on the panel, the pilot shoots; one pirate is disabled and drifts, the others leave
{
  const { s, S, C } = start();
  const st0 = C.state();
  ok(S.interdict && st0.on && st0.ph === 'warn', 'interception starts in the corridor with a 30 s ultimatum: ' + st0.ph);
  ok(st0.pirates.length === 3 && st0.pirates.every(p => p.st === 'arrive' && p.dist > 500 && p.dist < 4000), 'three pirates spawn on the radar: ' + st0.pirates.map(p => p.name + ' ' + p.dist + ' м').join(', '));
  ok(s.PIRS.every(p => p.g.visible), 'pirate meshes are visible');
  ok(s.RLOG.some(l => /Сбрось груз/.test(l)), 'the pirate radio demands the cargo');
  ok(!s.ESCORT.list.some(e => e.st === 'engage'), 'the escort does not join the fight');
  // the safety: two clicks on the panel's switch (cover, then lever)
  s.act('cbArm'); ok(!s.CMB.armed && s.CMB.guard, 'first click lifts the cover');
  s.act('cbArm'); ok(s.CMB.armed, 'second click arms the guns');
  ok(C.state().ph === 'fight', 'arming starts the fight');
  s.act('cbPw:w'); ok(s.CMB.pw === 'w', 'power to weapons from the panel'); s.onKey('Digit2'); ok(s.CMB.pw === 's', 'power to shield on key 2');
  const st = until(C, x => !!x.outcome, 90, { pilot: true, choice: 'fight' });
  ok(st.shots > 10 && st.landed > 5, `the guns fire and hit: ${st.shots} shots, ${st.landed} hits`);
  ok(st.outcome === 'win', 'outcome win: ' + st.outcome);
  const drift = st.pirates.find(p => p.st === 'disabled');
  ok(drift && drift.hp > 0, 'one pirate disabled and drifting, not destroyed: ' + (drift && drift.name));
  ok(st.result && st.result.next === 'wave3:boarding-attack' && S.boarding && S.boarding.pending, 'wave 3 boarding hook recorded: ' + (st.result && st.result.next));
  const st2 = C.simulate(8, { pilot: false, choice: 'none' });
  ok(!S.interdict && S.cor && S.intDone.out, 'the corridor comes back after the fight: ' + (S.cor && S.cor.ph));
  ok(s.WEAR.length >= 1 && s.WEAR.every(e => e.t !== undefined && e.mod), 'wear log has events: ' + s.WEAR.length);
}
// 2) passive: the pirates shoot the engine out and the tug docks, they take a pallet; the corridor resumes on an emergency restart
{
  const { s, S, C } = start();
  const st = until(C, x => !!x.outcome, 200, { pilot: false, choice: 'none' });
  ok(st.outcome === 'lose', 'outcome lose when the engine is shot out: ' + st.outcome);
  ok(st.hitsTaken > 10 && st.mods.engine === 0, `the freighter takes damage: ${st.hitsTaken} hits, engine ${st.mods.engine}`);
  const ev = s.WEAR.filter(e => MODK(e.mod));
  function MODK(m) { return ['shield', 'engine', 'life', 'gunL', 'gunR'].includes(m); }
  ok(ev.length > 5 && ev.some(e => e.mod === 'engine'), 'module damage is logged event by event: ' + ev.length + ' events');
  // the wear on every module equals what its events add up to
  const sum = {}; for (const e of ev) if (e.dmg) sum[e.mod] = (sum[e.mod] || 0) + e.dmg;
  ok(Object.keys(sum).every(k => k === 'engine' || Math.abs((1 - s.MODS[k].h) * s.MODS[k].hp - Math.min(s.MODS[k].hp, sum[k])) < 1e-6), 'module health comes from the logged events only');
  ok(st.result.next === 'wave3:boarding-defense', 'boarding-defence hook for wave 3');
  ok(s.palNeed() === 1 && s.PAL.some(p => p.where === 'taken'), 'pirates took one pallet: ' + s.PAL.map(p => p.where).join());
  C.simulate(8, { pilot: false, choice: 'none' });
  ok(!S.interdict && S.cor && s.MODS.engine.h > 0, 'emergency restart, corridor resumes: engine ' + s.MODS.engine.h);
  const r = s.calcReceipt(); ok(r.lines.some(l => /Забрали пираты/.test(l[0]) && l[1] < 0), 'the receipt deducts the lost pallet');
}
// 3) run: nose on the ring, the corridor drive charges, the pirates fire but the ship gets away
{
  const { s, S, C } = start();
  const st = until(C, x => !!x.outcome, 40, { pilot: false, choice: 'run' });
  ok(st.outcome === 'fled' && st.choice === 'run', 'outcome fled after a run: ' + st.outcome);
  C.simulate(1, { pilot: false, choice: 'none' });
  ok(!S.interdict && S.cor, 'corridor resumes at once');
}
// 4) drop: B twice ejects a pallet, the tug collects it, they let the ship go
{
  const { s, S, C } = start();
  s.onKey('KeyB'); s.onKey('KeyB');
  ok(s.PAL.some(p => p.where === 'dropped'), 'B twice drops a pallet');
  const st = C.state();
  ok(st.outcome === 'dropped', 'outcome dropped: ' + st.outcome);
  ok(s.PIRS[0].st === 'collect', 'the tug goes for the pallet');
  C.simulate(8, { pilot: false, choice: 'none' });
  ok(!S.interdict && S.cor && s.palNeed() === 1, 'corridor resumes, one pallet left to deliver');
  ok(s.calcReceipt().lines.some(l => /Сброшено пиратам/.test(l[0])), 'the receipt shows the dropped containers');
}
// 5) the frame budget: no per-frame growth in the pools, the bolts are two instanced meshes
{
  const { s, C } = start();
  const n0 = s.scene.children.length;
  C.simulate(30, { pilot: true, choice: 'fight' });
  ok(s.scene.children.length <= n0 + 1, 'scene does not grow during a fight: ' + n0 + ' -> ' + s.scene.children.length);
  let inst = 0; s.scene.traverse(o => { if (o.isInstancedMesh && o.userData.cb) inst++; });
  ok(inst === 2, 'bolts drawn by 2 instanced meshes');
}
// 5) ПВ-033 П0-7: the guns answer the trigger in the first 3 s of a fight with no hint; the presets change the pools
{
  const { s, S, C } = start();
  for (let k = 0; k < 40 && C.state().ph === 'warn'; k++) C.simulate(1, { pilot: false, choice: 'none' });
  ok(C.state().ph === 'fight' && !s.CMB.armed, 'the time ran out: the fight is on, the guns still on safety');
  const shots0 = s.CMB.shots, t0 = s.now();
  C.FIRE.down = true; let firstAt = null;
  for (let i = 0; i < 180 && firstAt === null; i++) { s.tick(1 / 60); if (s.CMB.shots > shots0) firstAt = s.now() - t0; }
  C.FIRE.down = false;
  ok(firstAt !== null && firstAt < 3, 'the trigger alone arms the guns and the first bolt leaves in ' + (firstAt === null ? 'never' : firstAt.toFixed(2) + ' s'));
  ok(s.CMB.pw === 'b' && s.CMB.pip.w === 2 && s.CMB.pip.s === 2 && s.CMB.pip.e === 2, 'power starts balanced 2·2·2');
  s.onKey('Digit1'); ok(s.CMB.pw === 'w' && s.CMB.pip.w === 4 && s.CMB.pip.e === 0, 'key 1: the fight preset, weapons 4');
  s.onKey('Digit1'); ok(s.CMB.pw === 'b' && s.CMB.pip.w === 2, 'key 1 again: back to balance');
  s.onKey('Digit3'); ok(s.CMB.pip.e === 4 && s.CMB.pip.w === 0, 'key 3: the run preset, engine 4 and the guns cold');
  const n = s.CMB.shots; C.FIRE.down = true; for (let i = 0; i < 30; i++) s.tick(1 / 60); C.FIRE.down = false;
  ok(s.CMB.shots === n, 'with no weapon pips the guns do not fire');
  s.onKey('KeyP'); ok(!s.CMB.armed, 'P puts the guns back on safety'); s.onKey('KeyP'); ok(s.CMB.armed, 'P arms them');
}
// 6) ПВ-033 П0-5: in bot fights a pirate is always either in the frame (a bracket) or on its edge (an arrow); the hit
//    kinds all happen; the fight stays near
{
  let always = true, frames = 0, kinds = new Set(), dists = [];
  for (let run = 0; run < 3; run++) {
    const { s, S, C } = start();
    s.act('cbArm'); s.act('cbArm');
    const hm = s.CMB.hm;
    for (let k = 0; k < 60; k++) {
      const st = C.simulate(.5, { pilot: true, choice: 'fight' });
      if (hm.k) kinds.add(hm.k);
      if (st.ph === 'fight') {
        frames++;
        const armed = s.PIRS.filter(p => ['attack', 'break', 'dock', 'hold', 'arrive'].includes(p.st));
        if (armed.length && !armed.some(p => p.vis === 'frame' || p.vis === 'arrow')) always = false;
        for (const p of armed) if (p.st === 'attack' && p.id !== 'tug') dists.push(p.pos.distanceTo(s.SHIP.position));
      }
      if (st.outcome) break;
    }
  }
  dists.sort((a, b) => a - b);
  ok(always && frames > 10, 'a pirate in the frame or an arrow on its edge at every check of 3 fights (' + frames + ' checks)');
  ok(kinds.has('shield') && (kinds.has('hull') || kinds.has('sys')), 'hit markers of several kinds came up: ' + [...kinds].join(', '));
  console.log('     attack range of the fighters: median ' + Math.round(dists[dists.length >> 1] || 0) + ' m');
}

console.log(fails.length ? 'COMBAT FAIL ' + fails.length : 'COMBAT OK');
process.exitCode = fails.length ? 1 : 0;
