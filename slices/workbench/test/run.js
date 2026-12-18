// Scripted playthrough of the v2 slice in node, no renderer: the whole course, then a free build.
const G = require('./boot.js'), S = G.S;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m, '| say:', S.log.slice(-3)); } else console.log('ok  ', m); };
const lastSay = () => S.log[S.log.length - 1];
const W = sc => S.wpn[sc];
// machine a part: ingot in hand, machine, wait, take (heavy parts ride the hoist to the buffer)
function unload() { if (S.hand.length >= 5) { const sc = S.hand[0].part ? S.hand[0].part.scale : 'hand'; G.benchAct(sc); G.exitBench(); } }
function make(mid, type, p = {}, mat = 'steel', gi = 1) {
  if (S.mode) G.exitBench(); unload();
  G.takeBin(mat, gi); G.openMachine(mid); G.runMachine(mid, type, p);
  const m = G.machines[mid]; let t = 0; while (m.job && t < 200) { G.tick(.5); t += .5; }
  const pt = m.out[m.out.length - 1]; if (!pt) { console.log('no part', mid, type, lastSay()); return null; }
  G.takeMachinePart(pt.uid); if (pt.kg > 25) { let k = 0; while (G.crane.load || (G.crane.anim && G.crane.anim.length)) { G.tick(.25); if (++k > 400) break; } }
  return pt;
}
function std(sid) { if (S.mode) G.exitBench(); unload(); G.takeShelf(sid); return S.hand[S.hand.length - 1].part; }
function heavy(sid) { if (S.mode) G.exitBench(); const n = S.tray.ship.length; G.takeHeavyStd(sid); let k = 0; while (G.crane.load || (G.crane.anim && G.crane.anim.length)) { G.tick(.25); if (++k > 400) break; } return S.tray.ship[n]; }
function bench(sc) { if (S.mode !== sc) { if (S.mode) G.exitBench(); G.benchAct(sc); } }
function put(pt, sock) { G.benchClickTray(pt.uid); if (pt.type === 'housing' && !pt.std) { G.tick(.5); return; } G.installTo(sock); let k = 0; while ((W(pt.scale).anim.length || G.crane.load || (G.crane.anim && G.crane.anim.length)) && k++ < 400) G.tick(.1); G.tick(.1); }
const rate = sc => sc === 'hand' ? .9 : .6;
const TORQ_OK0 = () => .78, TORQ_OK1 = () => .96;
function screws(pt) { pt.screws.forEach((s, i) => { if (s.state === 'ok') return; if (S.skill.screw) { G.press(`screw:${pt.uid}:${i}`); G.tick(.2); } else G.torque(pt.uid, i, G.holdFor(pt.scale, .87)); }); G.tick(.2); }
function screwAll(sc) { for (const k in W(sc).parts) screws(W(sc).parts[k]); }
function cable(a, b) { G.portClick(a[0].uid, a[1]); G.portClick(b[0].uid, b[1]); }
const trig = () => W('hand').housing;
const P25 = [-38.6, 1.4, 3.0], WALL = [-28.6, 1.4, 4.5];
function booth() { G.go(-13.3, 3); }
function shootKin(n = 6) { booth(); for (let i = 0; i < n; i++) { G.aim(...P25); G.press(null); G.tick(.05); G.release(); G.tick(.35); if (!handW().ammo) { G.reload(); G.tick(1.6); } } }
const handW = () => { const t = S.hand[S.hand.length - 1]; return t && t.kind === 'weapon' ? t.item : null; };
function beam(sec) { booth(); G.aim(...P25); G.press(null); G.tick(sec); G.release(); G.tick(.3); }
function rail(at, hold) { booth(); G.aim(...at); G.press(null); G.tick(hold); G.release(); G.tick(.4); if (!handW().ammo) { G.reload(); G.tick(1.6); } }
function next(i) { let k = 0; while (S.course.i < i && k++ < 40) G.tick(.25); ok(S.course.i === i, `lesson ${i} reached (now ${S.course.i})`); }
function proofStamp() { G.proofAct(); G.proofFire(); G.tick(2.6); const it = S.proof.item; G.proofAct(); console.log('   proof', JSON.stringify(it.proof)); if (it.proof.ok) G.stampAct(); return it; }
const stepNow = () => G.lessonStep();

// ---- L1 (v4) ready: a model off the stand, shot at the range, hung back
G.tick(.5);
{ const m = G.BENCH.standSlots[0].item; G.standAct(0); shootKin(6); ok(m.measured, 'L1 a ready model shoots at once'); G.returnHand(); ok(G.BENCH.standSlots[0].item === m, 'L1 the model is back on its peg'); next(1); }
// ---- L2 (v4) a model laid apart at the centre and rebuilt by its contours
{ bench('hand'); const i = G.MODELS.findIndex(x => x.key === 'pistol'), m = G.BENCH.standSlots[i].item; G.standAct(i); let k = 0; while (W('hand').anim.length && k++ < 100) G.tick(.05);
  G.stripModel(); k = 0; while (G.STRIP.on && k++ < 400) G.tick(.05); for (let j = 0; j < 30; j++) G.tick(.05); ok(G.STRIP.ghosts, 'L2 contours stand in the empty sockets');
  const plan = G.STRIP.plan.parts, order = plan.filter(x => x[0] !== 'shroud').concat(plan.filter(x => x[0] === 'shroud'));
  for (const [sock, p] of order) { if (sock === 'shroud') screwAll('hand'); G.benchClickTray(p.uid); G.installTo(sock); k = 0; while (W('hand').anim.length && k++ < 200) G.tick(.05); }
  screwAll('hand'); const it0 = G.takeOff(); ok(it0 === m && it0.rev === 1, 'L2 the rebuilt model is the same model'); G.returnHand(); next(2); }
// ---- L3 (v4) from scratch: frame, barrel, action, magazine, screws, shroud last, first shot
let hous = make('mill_s', 'housing', { size: 1 });
bench('hand'); put(hous, null); G.swivel(1); G.tick(.2);
ok(W('hand').housing === hous, 'L3 frame in the vise');
let bar = make('lathe_s', 'barrel', { cal: 1, len: .12 }), act = make('mill_s', 'action', { kind: 1 }), mag = std('mag9');
bench('hand'); put(bar, 'barrel'); put(act, 'action'); put(mag, 'feed');
console.log('   step:', stepNow()); screwAll('hand');
let c = G.compute(W('hand')); console.log('   pistol', c.mode, c.ready, JSON.stringify(c.chains), G.predictLine(W('hand')));
{ const m0 = S.mode; S.mode = 'hand'; const w = W('hand'); const before = []; for (const k in w.parts) w.parts[k].mesh.traverse(c => { if (c.isMesh) before.push([c, c.material]); });
  G.hoverChain('mount'); const lit = before.filter(([c, m]) => c.material !== m).length; ok(lit > 0 && lit === before.length, 'chain hover: mount lights every part mesh ' + lit + '/' + before.length);
  G.hoverChain('feed'); ok(G.HI.uids.length >= 1, 'chain hover: feed names its parts ' + G.HI.uids.length);
  G.hoverChain(null); ok(before.every(([c, m]) => c.material === m), 'chain hover restores materials'); S.mode = m0; }
{ const shr = std('shroud'); bench('hand'); put(shr, 'shroud'); ok(W('hand').parts.shroud === shr, 'L3 the shroud goes on last'); }
let it = G.takeOff(); ok(handW() === it && it.role === 'Короткоствольное', 'L3 pistol in hand, role from the parts: ' + it.role); shootKin(6); ok(it.measured, 'L3 pistol measured ' + JSON.stringify(it.measured) + ' range ' + JSON.stringify(S.range.hits)); next(3);
ok(S.skill.screw === true || S.skill.good >= 2, 'screw skill progress ' + S.skill.good);
{ const gaps = []; const c = S.lastClicks || []; for (let i = 1; i < c.length; i++) gaps.push(c[i] - c[i - 1]);
  const mono = gaps.every((g, i) => i === 0 || g <= gaps[i - 1] + .02); ok(c.length >= 6 && mono && gaps[0] > gaps[gaps.length - 1], 'torque clicks speed up monotonically: ' + c.length + ' clicks, ' + (gaps[0] * 1000).toFixed(0) + '→' + (gaps[gaps.length - 1] * 1000).toFixed(0) + ' ms'); }
// ---- L3 length and balance
G.returnHand();
hous = make('mill_s', 'housing', { size: 2 }); bar = make('lathe_s', 'barrel', { cal: 0, len: .5 }); act = make('mill_s', 'action', { kind: 2 });
let stock = make('mill_s', 'stock', { len: .28 }), brake = make('lathe_s', 'brake', { ports: 4 }); mag = std('mag57'); let scope = std('scope');
bench('hand'); put(hous); put(bar, 'barrel'); put(act, 'action'); put(mag, 'feed'); put(stock, 'stock'); put(brake, 'muzzle'); put(scope, 'optic'); screwAll('hand');
c = G.compute(W('hand')); console.log('   carbine', c.mode, c.ready, c.kg.toFixed(2), 'bal', c.balance, G.predictLine(W('hand')), c.issues);
console.log('   step3:', stepNow(), JSON.stringify(S.flags)); it = G.takeOff(); shootKin(8); console.log('   step3b:', stepNow()); ok(it.measured, 'L3 carbine measured ' + JSON.stringify(it.measured)); next(4);
// ---- L4 energy and heat
G.returnHand();
hous = make('mill_s', 'housing', { size: 2 }); let em = make('wind_s', 'emitter', { turns: 6 }, 'copper'), cool = make('mill_s', 'cooler', { fins: 8 }, 'copper'), cell = std('cell'), lens = make('lathe_s', 'lens', {}, 'ceram');
bench('hand'); put(hous); put(em, 'barrel'); put(cell, 'power'); put(cool, 'cool'); put(lens, 'muzzle'); screwAll('hand');
cable([cell, 'pout'], [em, 'pin']); cable([trig(), 'trig'], [em, 'sig']); cable([em, 'hout'], [cool, 'hin']);
c = G.compute(W('hand')); console.log('   laser', c.mode, c.ready, JSON.stringify(c.chains), G.predictLine(W('hand')), 'heat', c.st.heatKw, c.st.diss);
it = G.takeOff(); beam(5); if (!it.measured) { G.tick(3); beam(3); } ok(it.measured, 'L4 laser measured ' + JSON.stringify(it.measured)); 
// ---- L5 logic
G.benchAct('hand'); ok(W('hand').item === it, 'L5 laser back in vise'); G.exitBench();
let lg = make('wind_s', 'logic', {}, 'copper'); bench('hand');
put(lg, 'logic'); screws(lg); cable([trig(), 'trig'], [lg, 'sin']); cable([lg, 'sout'], [em, 'sig']); G.setLogic('cut', 80);
c = G.compute(W('hand')); console.log('   laser+logic', c.ready, JSON.stringify(c.chains.signal), G.predictLine(W('hand')), 'cut', c.st.cut, 'heat', c.st.heatKw, c.st.diss);
console.log('   step:', stepNow());
it = G.takeOff(); console.log('   rev', it.rev); beam(5); G.tick(1.5); beam(3); if (!S.flags.cutoff_fired) console.log('   no cutoff, heat', S.range.heat);
ok(S.flags.cutoff_fired, 'L5 cutoff fired'); ok(it.measured, 'L5 laser+logic measured'); next(5);
// ---- L6 capacitor and rails
G.returnHand();
hous = make('mill_s', 'housing', { size: 2 }); let rails = make('lathe_s', 'rails', { len: .7 }, 'wcu', 2), cap = make('wind_s', 'cap', { size: 6 }, 'copper', 2);
act = make('mill_s', 'action', { kind: 1 }); let magS = std('magS'), cell2 = std('cell2');
bench('hand'); put(hous); put(rails, 'barrel'); put(act, 'action'); put(magS, 'feed'); put(cap, 'cap'); put(cell2, 'power'); screwAll('hand');
cable([cell2, 'pout'], [cap, 'pin']); cable([cap, 'pout'], [rails, 'pin']); cable([trig(), 'trig'], [cap, 'sig']);
c = G.compute(W('hand')); console.log('   rail', c.mode, c.ready, JSON.stringify(c.chains), G.predictLine(W('hand')), 'charge', c.st.charge, 'align', c.st.align);
console.log('   step:', stepNow());
it = G.takeOff(); rail(WALL, c.st.charge + .3); console.log('   ', S.range.last); rail(P25, c.st.charge + .3); rail(P25, c.st.charge + .3);
ok(S.flags.pierced_rail, 'L6 rail pierced'); ok(it.measured, 'L6 rail measured ' + JSON.stringify(it.measured)); next(6);
// ---- L7 proof and passport
it = proofStamp(); if (!it.stamp) console.log('   broken:', it.broken);
ok(it.stamp, 'L7 stamped ' + it.stamp); G.tick(.3); ok(G.HERO.it === it, 'hero shot starts after the stamp'); G.tick(2.4); ok(!G.HERO.it, 'hero shot ends by itself'); next(7);
// ---- L8 (v4) the frontier: the same pistol, held by the vise and the pad; the passport says where it was made
G.returnHand(); while (S.hand.length) G.scrapAct();
{ if (S.mode) G.exitBench(); G.setTier('frontier'); bench('hand'); if (W('hand').housing) { S.skill.screw = true; G.quickStrip(); for (let j = 0; j < 40; j++) G.tick(.05); if (W('hand').parts.shroud) { G.benchClickPart(W('hand').parts.shroud.uid); for (let j = 0; j < 20; j++) G.tick(.05); } G.benchClickPart(W('hand').housing.uid); for (let j = 0; j < 40; j++) G.tick(.05); } G.exitBench();
  const f = [make('mill_s', 'housing', { size: 1 }), make('lathe_s', 'barrel', { cal: 1, len: .12 }), make('mill_s', 'action', { kind: 1 })], fm = std('mag9'); bench('hand'); put(f[0]); for (let j = 0; j < 20; j++) G.tick(.05);
  put(f[1], 'barrel'); put(f[2], 'action'); put(fm, 'feed'); screwAll('hand'); const fi = G.takeOff(); shootKin(6); ok(fi.measured && fi.tier === 'frontier', 'L8 a pistol built at the frontier shoots: ' + fi.tier); next(8);
  G.scrapAct(); G.setTier('center'); }
// ---- free: ship calibre (opens with the end of the course)
let sh = make('lathe_b', 'housing', { size: 1 }), sb = make('lathe_b', 'barrel', { cal: 1, len: 2.6 }), sa = make('lathe_b', 'action', { kind: 1 }); let belt = heavy('belt');
console.log('   ship tray', S.tray.ship.map(p => p.name + ' ' + p.kg));
bench('ship'); put(sh); put(sb, 'barrel'); put(sa, 'action'); put(belt, 'feed'); screwAll('ship');
c = G.compute(W('ship')); console.log('   ship', c.mode, c.ready, JSON.stringify(c.chains), G.predictLine(W('ship')));
// v4.3: the test runs in the test bay: the hoist and the cart take the gun there first, the gate comes down, the port opens
const bayWait = () => { let k = 0; while ((S.bayBusy || (S.ship && S.ship.busy) || G.crane.load || (G.crane.anim && G.crane.anim.length) || G.BAY.go || S.doorT !== S.door || S.shutterT !== S.shutter) && k++ < 3000) G.tick(.1); G.tick(.5); };
let si = G.takeOff(); G.exitBench(); G.pultAct('pult_test'); bayWait(); ok(si.measured, 'ship measured ' + JSON.stringify(si.measured));
ok(G.onStand() && Math.abs(G.BAY.cartX - G.BAY.park) < .01 && S.shutter === 0 && S.door === 0, 'the gun fired from the test bay stand: cart at its place, the glass gate down, the port closed again');
G.pultAct('pult_proof'); bayWait(); console.log('   ship proof', JSON.stringify(si.proof)); G.pultAct('pult_stamp'); ok(si.stamp, 'ship stamped');
ok(G.lessonStep() === null, 'free workshop');
// ---- free: gauss hybrid on a carbine
hous = make('mill_s', 'housing', { size: 2 }); bar = make('lathe_s', 'barrel', { cal: 1, len: .4 }); act = make('mill_s', 'action', { kind: 1 });
let coil = make('wind_s', 'coil', { turns: 4 }, 'copper'), cap2 = make('wind_s', 'cap', { size: 3 }, 'copper'), lg2 = make('wind_s', 'logic', {}, 'copper'); mag = std('mag9'); cell2 = std('cell2');
bench('hand'); put(hous); put(bar, 'barrel'); put(act, 'action'); put(mag, 'feed'); put(coil, 'muzzle'); put(cap2, 'cap'); put(cell2, 'power'); put(lg2, 'logic'); screwAll('hand');
cable([cell2, 'pout'], [cap2, 'pin']); cable([cap2, 'pout'], [coil, 'pin']); cable([trig(), 'trig'], [lg2, 'sin']); cable([lg2, 'sout'], [coil, 'sig']);
c = G.compute(W('hand')); console.log('   gauss', c.mode, c.ready, JSON.stringify(c.chains), G.predictLine(W('hand')));
it = G.takeOff(); shootKin(8); ok(S.flags.measured_hyb, 'free gauss measured');

// ---- free: a 12.7 on standard steel fails proof, the named barrel is replaced, rev 2 passes
G.returnHand();
hous = make('mill_s', 'housing', { size: 3 }); bar = make('lathe_s', 'barrel', { cal: 2, len: .6 }); act = make('mill_s', 'action', { kind: 1 }, 'wcu'); mag = std('mag127');
bench('hand'); put(hous); put(bar, 'barrel'); put(act, 'action'); put(mag, 'feed'); screwAll('hand');
c = G.compute(W('hand')); console.log('   heavy', c.mode, c.ready, c.issues.map(i => i[1]).join(' / '));
it = G.takeOff(); shootKin(6); ok(it.measured, 'heavy measured'); G.go(-10.4, 5.8); proofStamp(); ok(it.broken && !it.stamp, 'heavy broke on proof: ' + it.broken);
G.benchAct('hand'); ok(W('hand').item === it, 'broken heavy back in vise'); G.exitBench(); let bar2 = make('lathe_s', 'barrel', { cal: 2, len: .6 }, 'wcu'); bench('hand');
const old = W('hand').parts.barrel; old.screws.forEach((sc, i) => G.torque(old.uid, i, 1, -1)); G.benchClickPart(old.uid); ok(!W('hand').parts.barrel, 'burnt barrel out');
put(bar2, 'barrel'); screws(bar2); it = G.takeOff(); ok(it.rev === 2 && !it.broken, 'heavy rev 2 ' + it.rev); shootKin(6); proofStamp(); ok(it.stamp, 'heavy rev 2 stamped');
// ---- overtorque strips a thread; unscrewing clears it; X strips the build
G.returnHand(); hous = make('mill_s', 'housing', { size: 1 }); bar = make('lathe_s', 'barrel', { cal: 1, len: .12 }); bench('hand'); put(hous); put(bar, 'barrel');
S.skill.screw = false; G.torque(bar.uid, 0, 1.4); ok(bar.screws[0].state !== 'strip', 'no strip before 1.6 s of holding');
{ const s0 = bar.screws[0]; s0.state = 'out'; s0.t = 0; const t0 = G.holdFor('hand', TORQ_OK0()), t1 = G.holdFor('hand', TORQ_OK1()); ok(t1 - t0 > .5, 'green window ≥ 0.5 s: ' + (t1 - t0).toFixed(2)); }
G.torque(bar.uid, 0, 2.6); ok(bar.screws[0].state === 'strip', 'overtorque strips'); G.torque(bar.uid, 0, .5, -1); ok(bar.screws[0].state === 'out', 'stripped screw out'); S.skill.screw = true;
G.quickStrip(); ok(!Object.keys(W('hand').parts).length, 'X strips the build');
G.exitBench(); ok(!S.mode, 'left bench');
// ---- look: exploded view moves parts out along their sockets and collapses on exit; plates and proof marks
G.returnHand(); bar = make('lathe_s', 'barrel', { cal: 1, len: .12 }); bench('hand'); if (!W('hand').housing) { G.exitBench(); hous = make('mill_s', 'housing', { size: 1 }); bench('hand'); put(hous); } put(bar, 'barrel');
const z0 = bar.mesh.position.z; G.toggleExplode(); for (let i = 0; i < 10; i++) G.tick(.05);
ok(bar.mesh.position.z < z0 - .05, 'exploded: barrel moved forward ' + (z0 - bar.mesh.position.z).toFixed(3)); G.exitBench(); console.log('   collapse', bar.mesh.position.z, z0, G.LOOK.explode, G.LOOK.xT, S.mode); ok(Math.abs(bar.mesh.position.z - z0) < 1e-6 && !G.LOOK.explode, 'exploded view collapses on exit');
const stamped = S.items.filter(i => i.stamp); ok(stamped.length && stamped.every(i => i.w.housing.mesh.userData.mark), 'every stamped item carries a proof mark');
ok(S.items.every(i => i.w.housing.mesh.userData.plate), 'every item carries a data plate');
bench('hand'); G.quickStrip(); G.exitBench();
const screwStateOf = p => p.screws.map(s => s.state).join(',') + ' ' + p.where;
// ---- v4 stage 2: arms from the table's sockets. A heavy frame with all 11 of its sockets filled is a 12-part weapon:
// every part is taken off the rack first, so all of them wait at once, each in its own arm (a long one in two).
G.returnHand(); if (S.mode) G.exitBench(); bench('hand'); if (W('hand').housing) { G.quickStrip(); G.benchClickPart(W('hand').housing.uid); for (let i = 0; i < 40; i++) G.tick(.05); } G.exitBench();
{ S.moveLog.length = 0; const mk = [['mill_s', 'housing', { size: 3 }], ['lathe_s', 'barrel', { cal: 2, len: .7 }], ['mill_s', 'action', { kind: 0 }], ['wind_s', 'cap', { size: 2 }, 'copper'], ['mill_s', 'cooler', { fins: 4 }, 'copper'], ['wind_s', 'logic', {}, 'copper'], ['mill_s', 'stock', { len: .3 }], ['lathe_s', 'brake', { ports: 4 }], ['mill_s', 'cooler', { fins: 6 }, 'copper']];
  const made = mk.map(a => make(...a)), stds = ['mag127', 'cell', 'scope8'].map(std); bench('hand'); const [hs, br, ac, cp, co, lg, sk, bk, co2] = made, [mg, ce, so] = stds;
  put(hs); { let k = 0; while ((W('hand').anim.length || G.armsReport().out) && k++ < 100) G.tick(.05); }
  const order = [[br, 'barrel'], [ac, 'action'], [mg, 'feed'], [ce, 'power'], [cp, 'cap'], [co2, 'aux'], [co, 'cool'], [lg, 'logic'], [so, 'optic'], [sk, 'stock']];
  S.selSock = null; for (const [pt, sock] of order) { S.selSock = sock; G.benchClickTray(pt.uid); } for (let i = 0; i < 30; i++) G.tick(.05);
  const rep = G.armsReport(); console.log('   held:', G.ARMS.list.filter(a => a.pt).map(a => a.pt.name + '/' + a.state + '/' + a.why).join('; ')); ok(rep.parts === 10 && rep.out >= 12, `10 parts wait at once in their own arms: ${rep.parts} parts, ${rep.out} arms (long parts take two)`);
  ok(order.every(([pt]) => pt.held && pt.mesh.parent === W('hand').group), 'every waiting part hangs at the weapon, none left on the rack');
  for (const [pt, sock] of order) { G.benchClickTray(pt.uid); G.installTo(sock); let k = 0; while (W('hand').anim.length && k++ < 200) G.tick(.05); }
  S.selSock = null; S.grab = null; S.skill.screw = false; for (const k in W('hand').parts) screws(W('hand').parts[k]); G.tick(.2);
  G.benchClickTray(bk.uid); G.installTo('muzzle'); let k2 = 0; while (W('hand').anim.length && k2++ < 200) G.tick(.05); screws(bk); for (let i = 0; i < 30; i++) G.tick(.05);
  const n = 1 + Object.keys(W('hand').parts).length; ok(n === 12, '12-part weapon assembled with arms: ' + n + ' parts');
  console.log('   still out:', G.ARMS.list.filter(a => a.state !== 'idle').map(a => (a.pt ? a.pt.name + ' ' + screwStateOf(a.pt) : 'none') + '/' + a.state + '/' + a.why).join('; ')); ok(G.armsReport().out === 0, 'once every part is fixed the arms sink back into the table: ' + G.armsReport().out + ' out');
  ok(G.ARMS.log.some(e => e.ev === 'lock'), 'an arm went rigid under the driver');
  const short = S.moveLog.filter(m => m.dur < .3); ok(S.moveLog.length >= 22 && !short.length, `every part move takes 0.3–0.8 s: ${S.moveLog.length} moves, ${Math.min(...S.moveLog.map(m => m.dur))}–${Math.max(...S.moveLog.map(m => m.dur))} s, too short ${short.length}`);
  S.skill.screw = true; G.quickStrip(); for (let i = 0; i < 40; i++) G.tick(.05); G.benchClickPart(W('hand').housing.uid); for (let i = 0; i < 40; i++) G.tick(.05); ok(G.armsReport().out === 0 && !W('hand').housing, 'stripped back onto the rack, arms home'); G.exitBench(); }
// ---- v4 stage 3: the stand and the three paths (ТЗ 4.3)
const waitAnim = (n = 200) => { let k = 0; while ((W('hand').anim.length || S.flights.length) && k++ < n) G.tick(.05); };
if (S.mode) G.exitBench(); while (S.hand.length) G.returnHand();
{ // path 1: take a ready model off the stand and shoot at once, no assembly
  const slot = G.BENCH.standSlots[0], m = slot.item; G.standAct(0); ok(handW() === m && m.model, 'path 1: model off the stand into the hands: ' + m.name);
  shootKin(6); ok(m.measured, 'path 1: the model shoots at the range at once, measured ' + JSON.stringify(m.measured && Math.round(m.measured.vel)));
  G.returnHand(); ok(slot.item === m && !S.hand.length, 'path 1: Q hangs the model back on its own peg'); }
{ // path 2: a model of 8 parts into the vise, the arms lay it apart (5–10 s), contours show where each goes back, the player rebuilds it
  bench('hand'); const i = G.MODELS.findIndex(x => x.key === 'rail'), m = G.BENCH.standSlots[i].item; G.standAct(i); waitAnim();
  ok(W('hand') === m.w && W('hand').housing, 'path 2: the rail model went from the stand into the vise');
  const n = Object.keys(W('hand').parts).length; S.moveLog.length = 0; G.stripModel(); let k = 0; while (G.STRIP.on && k++ < 400) G.tick(.05); waitAnim();
  ok(n >= 8 && !Object.keys(W('hand').parts).length && W('hand').housing, `path 2: ${n} parts (8 and the shroud) laid apart, the frame stays in the vise`);
  ok(G.STRIP.dur >= 5 && G.STRIP.dur <= 10, 'path 2: the centre lays an 8-part model (and its shroud) apart in 5–10 s: ' + G.STRIP.dur.toFixed(1) + ' s');
  ok(G.STRIP.plan.parts.every(([, p]) => S.tray.hand.includes(p)), 'path 2: every part went to the rack, none teleported: ' + S.moveLog.length + ' moves, shortest ' + Math.min(...S.moveLog.map(x => x.dur)));
  ok(G.STRIP.ghosts && Object.keys(G.STRIP.ghosts.by).length === n, 'path 2: a contour stands in every empty socket: ' + Object.keys(G.STRIP.ghosts.by).length);
  for (const [sock, p] of G.STRIP.plan.parts.filter(x => x[0] !== 'muzzle').concat(G.STRIP.plan.parts.filter(x => x[0] === 'muzzle'))) { G.benchClickTray(p.uid); G.installTo(sock); waitAnim(); }
  for (const kk in W('hand').parts) screws(W('hand').parts[kk]);
  for (const c of G.STRIP.plan.cables) { G.portClick(c.a[0], c.a[1]); G.portClick(c.b[0], c.b[1]); }
  const cc = G.compute(W('hand')); ok(!G.STRIP.ghosts && cc.ready && cc.mode === 'rail', 'path 2: rebuilt by hand, contours gone, the rail carbine is whole again: ' + cc.mode + ' ' + cc.ready);
  const it = G.takeOff(); ok(it === m && it.rev === 1, 'path 2: the same model, same passport revision: rev ' + it.rev); G.returnHand(); ok(G.BENCH.standSlots[i].item === m, 'path 2: back on the stand'); }
{ // path 3: start from somebody's model and change what you like
  bench('hand'); const m = G.BENCH.standSlots[0].item; G.standAct(0); waitAnim(); G.exitBench();
  const bar2 = make('lathe_s', 'barrel', { cal: 1, len: .18 }); bench('hand'); const old = W('hand').parts.barrel;
  const shr = W('hand').parts.shroud, lenOf = p => { const b = new THREE.Box3().setFromObject(p.mesh); return b.max.x - b.min.x; }, l0 = lenOf(shr);
  G.benchClickPart(old.uid); ok(W('hand').parts.barrel === old, 'the shroud covers the frame: the barrel does not come out under it');
  G.benchClickPart(shr.uid); waitAnim(); old.screws.forEach((s, i) => G.torque(old.uid, i, 1, -1)); G.benchClickPart(old.uid); waitAnim(); put(bar2, 'barrel'); screws(bar2); put(shr, 'shroud');
  ok(lenOf(shr) > l0 + .05, `the shroud takes the new barrel's length: ${(l0 * 100).toFixed(1)} → ${(lenOf(shr) * 100).toFixed(1)} cm`);
  const it = G.takeOff(); ok(it === m && it.rev === 2 && it.w.parts.barrel === bar2, 'path 3: the pistol model with a new barrel: rev ' + it.rev + ', ' + it.name); G.returnHand(); }
// ---- v4 stage 5: the role comes from the parts; the frame is a size class; the shroud goes on last (ТЗ 4.5)
{ if (S.mode) G.exitBench(); while (S.hand.length) G.returnHand(); bench('hand'); if (W('hand').housing) { S.skill.screw = true; G.quickStrip(); waitAnim(); G.benchClickPart(W('hand').housing.uid); waitAnim(); } G.exitBench();
  const builds = { pistol: [1, [['lathe_s', 'barrel', { cal: 1, len: .12 }, 'barrel'], ['mill_s', 'action', { kind: 1 }, 'action']], ['mag9']],
    automat: [2, [['lathe_s', 'barrel', { cal: 0, len: .42 }, 'barrel'], ['mill_s', 'action', { kind: 2 }, 'action'], ['mill_s', 'stock', { len: .28 }, 'stock']], ['mag57', 'scope']],
    laser: [2, [['wind_s', 'emitter', { turns: 6 }, 'barrel', 'copper'], ['mill_s', 'cooler', { fins: 8 }, 'cool', 'copper']], ['cell']],
    rail: [2, [['lathe_s', 'rails', { len: .6 }, 'barrel', 'wcu'], ['mill_s', 'action', { kind: 1 }, 'action'], ['wind_s', 'cap', { size: 3 }, 'cap', 'copper']], ['magS', 'cell2']],
    gauss: [2, [['lathe_s', 'barrel', { cal: 1, len: .36 }, 'barrel'], ['mill_s', 'action', { kind: 1 }, 'action'], ['wind_s', 'coil', { turns: 4 }, 'muzzle', 'copper']], ['mag9', 'cell']],
    sniper: [3, [['lathe_s', 'barrel', { cal: 2, len: .7 }, 'barrel'], ['mill_s', 'action', { kind: 0 }, 'action'], ['mill_s', 'stock', { len: .34 }, 'stock']], ['mag127', 'scope8']] };
  const roles = {}, open0 = S.allOpen; S.allOpen = true;
  for (const k in builds) { const [size, mk, sd] = builds[k]; const hs = make('mill_s', 'housing', { size }), parts = mk.map(a => [make(a[0], a[1], a[2], a[4] || 'steel'), a[3]]), stds = sd.map(std), sh = std('shroud'); bench('hand'); put(hs); waitAnim();
    for (const [p, s] of parts.filter(x => x[1] !== 'muzzle')) put(p, s); for (const p of stds) put(p, p.type); for (const [p, s] of parts.filter(x => x[1] === 'muzzle')) put(p, s);
    G.benchClickTray(sh.uid); G.installTo('shroud'); waitAnim(); screwAll('hand');
    const w = W('hand'); if (k === 'laser') { const em = w.parts.barrel, ce = w.parts.power, co = w.parts.cool; cable([ce, 'pout'], [em, 'pin']); cable([w.housing, 'trig'], [em, 'sig']); cable([em, 'hout'], [co, 'hin']); }
    if (k === 'rail') { const r = w.parts.barrel, cp = w.parts.cap, ce = w.parts.power; cable([ce, 'pout'], [cp, 'pin']); cable([cp, 'pout'], [r, 'pin']); cable([w.housing, 'trig'], [cp, 'sig']); }
    if (k === 'gauss') { const co = w.parts.muzzle, ce = w.parts.power; cable([ce, 'pout'], [co, 'pin']); cable([w.housing, 'trig'], [co, 'sig']); }
    const it = G.takeOff(); roles[k] = it && it.role; console.log('   role', k, '→', it && it.role, '·', it && it.name); G.scrapAct(); }
  S.allOpen = open0;
  ok(Object.values(roles).every(Boolean) && new Set(Object.values(roles)).size === 6, 'six weapons get six roles in their passports, nobody chose them: ' + Object.values(roles).join(', ')); }
// ---- v4 stage 6: the frontier bench: one script builds the same pistol on both tiers; only the holding differs (ТЗ 4.6)
{ const pistolOn = tier => { if (S.mode) G.exitBench(); while (S.hand.length) G.scrapAct(); G.setTier(tier); bench('hand'); if (W('hand').housing) { S.skill.screw = true; G.quickStrip(); waitAnim(); if (W('hand').parts.shroud) { G.benchClickPart(W('hand').parts.shroud.uid); waitAnim(); } G.benchClickPart(W('hand').housing.uid); waitAnim(); } G.exitBench(); S.skill.screw = false;
    const hs = make('mill_s', 'housing', { size: 1 }), br = make('lathe_s', 'barrel', { cal: 1, len: .12 }), ac = make('mill_s', 'action', { kind: 1 }), mg = std('mag9'), sh = std('shroud'); bench('hand'); G.ARMS.log.length = 0;
    put(hs); waitAnim(); let armsSeen = 0; const step = (p, s) => { G.benchClickTray(p.uid); for (let i = 0; i < 8; i++) { G.tick(.05); armsSeen = Math.max(armsSeen, G.armsReport().out); } G.installTo(s); waitAnim(); };
    step(br, 'barrel'); step(ac, 'action'); step(mg, 'feed'); screwAll('hand'); step(sh, 'shroud'); G.rackHover('tray:' + S.tray.hand[0].uid);
    const c = G.compute(W('hand')), ghost = G.rackGhostNow(), rings = Object.values(W('hand').rings).filter(r => r.userData.ring.visible).length, it = G.takeOff();
    return { ready: c.ready, role: it.role, arms: armsSeen + G.ARMS.log.filter(e => e.ev === 'take').length, ghost, rings }; };
  const a = pistolOn('center'), b = pistolOn('frontier');
  ok(a.ready && b.ready && a.role === b.role, `one script builds the same pistol at the centre and at the frontier: ${a.role} / ${b.role}`);
  ok(a.arms > 0 && b.arms === 0, `only the holding differs: arms at the centre ${a.arms}, at the frontier ${b.arms}`);
  ok(!b.ghost && !b.rings, 'the frontier shows no hologram: no contour on hover, no glowing socket rings');
  G.scrapAct(); G.setTier('center'); }
// ---- v4 stage 4: the rack and the variants (ТЗ 4.4)
if (S.mode) G.exitBench(); while (S.hand.length) G.returnHand();
{ bench('hand'); if (W('hand').housing) { S.skill.screw = true; G.quickStrip(); waitAnim(); G.benchClickPart(W('hand').housing.uid); waitAnim(); } G.exitBench();
  // the critique's experiment: forty times ingot → machine → part to the bench (frames of two sizes, barrels, actions by turns); v3 gave up at 13
  const n0 = S.tray.hand.length, cyc = [['mill_s', 'housing', { size: 1 }], ['mill_s', 'housing', { size: 2 }], ['lathe_s', 'barrel', { cal: 1, len: .2 }], ['mill_s', 'action', { kind: 1 }]];
  let made = 0, refused = 0; for (let i = 0; i < 40; i++) { const pt = make(...cyc[i % 4]); if (!pt) { refused++; continue; } made++; G.benchAct('hand'); G.exitBench(); }
  for (let i = 0; i < 40; i++) G.tick(.05);
  ok(made === 40 && S.tray.hand.length - n0 === 40 && !S.hand.length, `«40 деталей»: ${made} of 40 made and kept at the bench (rack ${S.tray.hand.filter(p => !p.drawer).length}, drawer ${S.tray.hand.filter(p => p.drawer).length}), refused ${refused}`);
  const gap = G.rackGap(); ok(gap.min >= 10, `parts on the rack never touch: smallest gap ${gap.min} mm over ${gap.n} parts (${(gap.pair || []).join(' / ')})`);
  ok(G.BENCH.rows.every(r => r.items.length <= 3), 'a row shows 2–3 variants, the rest wait in the drawer');
  // Kardex: choose the magazine socket, its row lights and the rest go dark; a hovered variant shows its contour on the weapon
  bench('hand'); const hs = S.tray.hand.find(p => p.type === 'housing' && p.p.size === 2); G.benchClickTray(hs.uid); waitAnim();
  G.installTo('feed'); ok(S.selSock === 'feed' && G.rackLit().join() === 'feed', 'a chosen socket lights its rows on the rack: ' + G.rackLit().join());
  const mag = std('mag57'); bench('hand'); const bar = S.tray.hand.find(p => p.type === 'barrel' && !p.held); G.rackHover('tray:' + bar.uid); ok(G.rackGhostNow() === bar.uid + ':barrel', 'hovering a barrel on the rack shows its contour in the barrel socket: ' + G.rackGhostNow()); G.rackHover(null);
  G.benchClickTray(mag.uid); ok(mag.presentSock === 'feed', 'a part taken while a socket is chosen goes to that socket'); G.installTo('feed'); waitAnim(); ok(W('hand').parts.feed === mag && !S.selSock, 'the magazine is in, the choice is cleared');
  const dr = S.tray.hand.find(p => p.drawer && p.type === 'barrel'); G.drawerAct(); G.benchClickTray(dr.uid); for (let i = 0; i < 30; i++) G.tick(.05);
  ok(!dr.drawer && G.BENCH.rows.find(r => r.role === 'barrel').items.includes(dr), 'a variant from the open drawer takes its place in its row'); G.drawerAct(); G.exitBench(); }
// ---- v4 stage 8: the passport says the role, the frame, where it was made and whether it has a number (ТЗ 4.8)
{ if (S.mode) G.exitBench(); while (S.hand.length) G.scrapAct(); G.setTier('center'); bench('hand'); if (W('hand').housing) { S.skill.screw = true; G.quickStrip(); waitAnim(); if (W('hand').parts.shroud) { G.benchClickPart(W('hand').parts.shroud.uid); waitAnim(); } G.benchClickPart(W('hand').housing.uid); waitAnim(); } G.exitBench(); S.skill.screw = false;
  const p = [make('mill_s', 'housing', { size: 1 }), make('lathe_s', 'barrel', { cal: 1, len: .12 }), make('mill_s', 'action', { kind: 1 })], m1 = std('mag9'); bench('hand'); put(p[0]); waitAnim(); put(p[1], 'barrel'); put(p[2], 'action'); put(m1, 'feed'); screwAll('hand');
  const it = G.takeOff(), pm = G.passportMeta(it); ok(pm.serial && /^КС4-/.test(pm.serial) && pm.made.startsWith('центр') && pm.role === 'Короткоствольное' && /^Р-1/.test(pm.frame), `a centre build is registered: ${pm.serial}, ${pm.role}, рама ${pm.frame}, ${pm.made}`);
  const fl = S.items.find(x => x.tier === 'frontier'), fm = fl && G.passportMeta(fl); ok(fm && !fm.serial && fm.why === 'собрано на фронтире', 'the frontier build has no number: ' + (fm && fm.why));
  // a registered pistol changed at the frontier loses its number
  G.setTier('frontier'); G.benchAct('hand'); let k = 0; while (W('hand').anim.length && k++ < 100) G.tick(.05); G.exitBench(); const m2 = std('mag9'); bench('hand'); G.benchClickPart(m1.uid); waitAnim(); put(m2, 'feed');
  const it2 = G.takeOff(), pm2 = G.passportMeta(it2); ok(it2 === it && it2.rev === 2 && !pm2.serial && pm2.why === 'изменено на фронтире', `changed at the frontier: rev ${it2.rev}, ${pm2.serial || 'без номера'} (${pm2.why})`);
  G.scrapAct(); G.setTier('center'); }
// ---- v4.2: the way back: «разобрать» for any build, «всё» with the frame, «откат» to how it last left the vise
{ if (S.mode) G.exitBench(); while (S.hand.length) G.scrapAct(); G.setTier('center'); bench('hand'); if (W('hand').housing) { S.skill.screw = true; G.quickStrip(); waitAnim(); if (W('hand').parts.shroud) { G.benchClickPart(W('hand').parts.shroud.uid); waitAnim(); } G.benchClickPart(W('hand').housing.uid); waitAnim(); } S.skill.screw = false;
  const run = () => { let k = 0; while ((G.STRIP.on || G.REV.on || W('hand').anim.length || S.flights.length) && k++ < 600) G.tick(.05); };
  const i = G.MODELS.findIndex(x => x.key === 'automat'), m = G.BENCH.standSlots[i].item, sig0 = m.sig; G.standAct(i); run();
  G.stripModel(); run(); ok(!Object.keys(W('hand').parts).length, 'the automat model is laid apart');
  G.revertBuild(); run(); const it1 = G.takeOff(); ok(it1 === m && it1.rev === 1 && it1.sig === sig0, 'undo puts the model back exactly as it hangs on the stand: rev ' + it1.rev); G.returnHand();
  // own build: change the barrel, undo brings the old one back
  G.exitBench(); const p = [make('mill_s', 'housing', { size: 1 }), make('lathe_s', 'barrel', { cal: 1, len: .12 }), make('mill_s', 'action', { kind: 1 })], mg = std('mag9'); bench('hand'); put(p[0]); waitAnim(); put(p[1], 'barrel'); put(p[2], 'action'); put(mg, 'feed'); screwAll('hand');
  const own = G.takeOff(); G.benchAct('hand'); run(); G.exitBench(); const b2 = make('lathe_s', 'barrel', { cal: 1, len: .18 }); bench('hand'); p[1].screws.forEach((s, j) => G.torque(p[1].uid, j, 1, -1)); G.benchClickPart(p[1].uid); waitAnim(); put(b2, 'barrel');
  ok(W('hand').parts.barrel === b2, 'own build: the barrel is changed'); G.revertBuild(); run(); ok(W('hand').parts.barrel === p[1] && G.compute(W('hand')).ready, 'undo brings the old barrel back and the build fires again');
  // «всё»: the frame leaves the vise too; undo brings the frame and every part back
  G.stripModel(true); run(); ok(!W('hand').housing && S.tray.hand.includes(p[0]), 'full strip: the frame is on the rack, the vise is empty');
  G.revertBuild(); run(); const it2 = G.takeOff(); ok(it2 === own && it2.sig === own.sig && it2.rev === 1, 'undo after a full strip rebuilds it from the rack: same passport revision ' + it2.rev); G.scrapAct(); }
// ---- medium bench (v4.3): a ship model off the wall: the hoist sets it on the cradle, the pult fires it at the hulk at once
{ if (S.mode) G.exitBench(); while (S.hand.length) G.scrapAct(); const open0 = S.allOpen; S.allOpen = true; if (G.onStand()) { G.pultAct('pult_back'); bayWait(); } bench('ship');
  if (W('ship').housing) { for (const k in W('ship').parts) { const p = W('ship').parts[k]; p.screws.forEach((s, j) => G.torque(p.uid, j, 1, -1)); } for (const k of Object.keys(W('ship').parts)) G.benchClickPart(W('ship').parts[k].uid); for (let j = 0; j < 400 && (G.crane.load || (G.crane.anim && G.crane.anim.length) || S.flights.length); j++) G.tick(.1); G.benchClickPart(W('ship').housing.uid); G.tick(1); }
  const m = G.SHIP_STANDING[0]; G.shipStandAct(0); let k = 0; while ((G.crane.load || (G.crane.anim && G.crane.anim.length)) && k++ < 600) G.tick(.1);
  ok(W('ship') === m.w && W('ship').housing, 'the hoist set the ship model from the wall onto the cradle: ' + m.name);
  G.exitBench(); G.pultAct('pult_test'); bayWait(); ok(m.measured, 'path 1 at the cradle: the model goes to the test bay and fires at the hulk ' + JSON.stringify(m.measured && Math.round(m.measured.vel || m.measured.beam || 0)));
  ok(G.benchAct('ship') === undefined && S.mode !== 'ship', 'the cradle cannot be entered while its gun stands in the test bay');
  S.door = 0; S.doorT = 0; const px = G.P.x; G.P.x = 15; G.pultAct('pult_test'); G.P.x = px; ok(!S.bayBusy && !(S.ship && S.ship.busy) && S.doorT === 0, 'nobody fires with a person inside the bay');
  G.pultAct('pult_back'); bayWait(); ok(!G.onStand() && W('ship').group.parent === G.benchMed, 'НА СТАПЕЛЬ: the hoist puts the gun back on the cradle');
  // path 2 and the way back at the cradle: the hoist lays the model apart onto the rack, undo puts it back as it was
  bench('ship'); const sig0 = m.sig, n = Object.keys(W('ship').parts).length; const busy = () => G.STRIP.on || G.REV.on || G.crane.load || (G.crane.anim && G.crane.anim.length) || W('ship').anim.length || S.flights.length;
  G.stripModel(); let k2 = 0; while (busy() && k2++ < 3000) G.tick(.1); ok(!Object.keys(W('ship').parts).length && S.tray.ship.length >= n, `the cradle lays the model apart onto its rack: ${n} parts, rack ${S.tray.ship.length}`);
  ok(S.tray.ship.filter(p => p.kg > 25).every(p => p.mesh.parent && p.mesh.parent !== G.scene || p.drawer), 'heavy parts lie on the rack rows or the bay, carried by the hoist');
  G.revertBuild(); k2 = 0; while (busy() && k2++ < 3000) G.tick(.1); const it3 = G.takeOff(); ok(it3 === m && it3.sig === sig0, 'undo at the cradle puts the model back as it was: ' + (it3 && it3.name));
  S.allOpen = open0; }
// ---- v4.3: the course switch: small bench, the cradle, or both in a row; work already done stays credited
{ const i0 = S.course.i, tr0 = S.course.track; G.setTrack('medium'); G.tick(.2);
  ok(G.lessonNow().title === 'Стапель: готовое орудие' && S.course.i === 0, 'the cradle course starts at its first lesson: ' + G.lessonNow().title);
  ok(S.course.got['0:0'] && S.course.got['0:1'], 'what was done at the cradle before is credited (bench, a model on the cradle)');
  G.setTrack('both'); G.tick(.2); ok(G.TRACKS.both.length === G.TRACKS.small.length + G.TRACKS.medium.length && G.lessonNow().title === G.TRACKS.small[0].title, 'both: the small bench first, then the cradle: ' + G.TRACKS.both.length + ' lessons');
  G.setTrack(tr0); S.course.i = i0; }
// goal/describe never throw for any id
['bin:steel:1', 'shelf:mag9', 'hstd:belt', 'mach:lathe_s', 'rack:0', 'bench_small', 'cradle', 'buffer', 'scrap', 'proof', 'proofbtn', 'stamp', 'pult_test'].forEach(id => G.describe(id));
console.log('goal:', G.goal());
console.log('passports:', S.items.map(i => `${i.name} №${i.no} r${i.rev} ${i.stamp || i.broken || '-'} wear ${Math.round(i.wear)}`).join('; '));
console.log(fails ? `\n${fails} FAILED` : '\nALL OK'); process.exit(fails ? 1 : 0);
