// wave 2 (ship and hangar): the rooms exist, the light groups switch, the airlock cycles, the hangar lift takes about 5 s,
// the five standard modules are in the engineering bay, a hit leaves a scar on the hull
const vm = require('vm'), ctx = require('./ctx.js'), s = ctx.__slice, T = ctx.THREE, V = ctx.__shipvis;
const ev = e => vm.runInContext(e, ctx);
const fails = [], ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails.push(m); };
s.applyCheckpoint(process.argv[2] || 'seat'); s.P.mode = 'walk'; s.tick(1 / 60, 3);
const run = (sec, dt = 1 / 30) => s.tick(dt, Math.round(sec / dt));
ok(!!V, 'window.__shipvis is there');
// anchors
{ const A = V.SHIPANCHOR, need = ['airlock', 'hold', 'ramp', 'cockpit', 'engineering'];
  ok(need.every(k => A[k] && A[k].isVector3), 'SHIPANCHOR has ' + need.join(', '));
  // in the lock's own frame (02s ALROOT: the ship's on the old K-12, the forward bay's port wall on v2)
  ok(Math.abs(A.airlock.z - s.AL_OFF.z + 6.18) < .05 && A.airlock.x - s.AL_OFF.x < -1.5, 'the airlock sits on the port side at z -6.18 of its frame (where 06j docks the tug)'); }
// rooms: airlock, engineering, hold racks, hoist, cabin details
{ const SH = V.SH;
  ok(SH.al && SH.al.inner.leaves.length === 2 && SH.al.outer.g && SH.al.panels.length === 2, 'airlock: two inner leaves, an outer hatch, two cycle panels');
  const ids = V.ENG.mods.map(e => e.id).sort().join(',');
  ok(ids === 'engine,gunL,gunR,life,shield', 'engineering: five standard modules (' + ids + ')');
  const MODS = V.MODS; ok(V.ENG.mods.every(e => MODS[e.id]), 'every module matches a combat module in MODS');
  ok(V.ENG.relay.length === 2 && V.ENG.relay.every(r => r.fuses.length === 3), 'relay box: relays А and Б, three fuses each');
  ok(!!V.HOIST.g, 'hold: the hoist is there');
  let picks = 0; s.SHIP.traverse(o => { if (o.userData && typeof o.userData.pick === 'string' && /^(alCycle|mod:|fuse:|relay:|hoist)/.test(o.userData.pick)) picks++; });
  ok(picks >= 2 + 5 + 6 + 2 + 1, 'tactile picks in the ship: ' + picks);
  // the K-12 v2 (06m ENGROOT, HOISTROOT, 06o): every lived-in thing is drawn, inside the room it belongs to, on its deck
  const V2 = s.V2;
  if (V2 && V2.on) {
    const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const want = { 'mod:': 'eng', 'fuse:': 'eng', 'relay:': 'eng', hoist: 'hold', coffee: 'rec', status: 'rec', lamp: 'quarters', shower: 'quarters', locker: 'bayM' };
    const bad = [];
    s.SHIP.updateMatrixWorld(true);
    s.SHIP.traverse(o => {
      const id = o.userData && o.userData.pick; if (typeof id !== 'string') return;
      const k = Object.keys(want).find(q => id.startsWith(q)); if (!k) return;
      const r = V2.R[want[k]], p = s.SHIP.worldToLocal(o.getWorldPosition(new T.Vector3()));
      if (!shown(o) || Math.abs(p.x) > r.w || p.z < r.z0 || p.z > r.z1 || p.y < r.y0 || p.y > r.y1) bad.push(id + (shown(o) ? ' at ' + [p.x, p.y, p.z].map(v => v.toFixed(1)) : ' hidden'));
    });
    ok(!bad.length, 'v2: modules, fuses, relays, hoist, coffee, status screen, lamp, shower, locker are drawn in their rooms' + (bad.length ? ': ' + bad.join('; ') : ''));
  } }
// light groups
{ const LG = V.LG;
  ok(LG.mats.length >= 4 && LG.lights.length >= 5, 'light groups: ' + LG.mats.length + ' lit materials, ' + LG.lights.length + ' point lights');
  LG.force = 'normal'; run(1); const kN = LG.k.hab, kH = LG.k.hold;
  LG.force = 'emergency'; run(1); const kE = LG.k.hab, red = V.LG.red.some(r => r.s.material.color.r > 0) || V.LG.redL.some(r => r.l.intensity > 0);
  ok(LG.mode === 'emergency' && kE < .2 && kN > .95 && kH > .95, 'emergency dims the warm lights ' + kN.toFixed(2) + ' -> ' + kE.toFixed(2));
  ok(red, 'emergency lights up the red lamps');
  LG.force = 'low'; run(1); ok(LG.mode === 'low' && LG.k.hab > .5 && LG.k.hab < .7, 'low power: ' + LG.k.hab.toFixed(2));
  LG.force = null; const MODS = V.MODS, h0 = MODS.life.h; MODS.life.h = .3;
  ok(V.lgWant() === 'emergency', 'life support at 30% calls for emergency light'); MODS.life.h = h0;
  ok(V.lgWant() !== 'emergency', 'life support back at ' + Math.round(h0 * 100) + '% calls off emergency');
  LG.force = 'normal'; run(1); V.fuseBlow(1); run(.5); const k1 = LG.k.hab;
  V.fuseFix(1, V.ENG.relay[1].fuses.findIndex(f => !f.ok)); run(.5); const k2 = LG.k.hab;
  ok(k1 < .8 && k2 > .95, 'a blown fuse in relay Б dims the living deck (' + k1.toFixed(2) + '), a new one brings it back (' + k2.toFixed(2) + ')');
  V.relayFlip(0); run(.5); const k3 = LG.k.hold; V.relayFlip(0); run(.5);
  ok(k3 < .05 && LG.k.hold > .95, 'relay А off darkens the hold'); LG.force = null; }
// a WEAR event on life support blows a fuse (read from 06j's log, not written there)
{ const WEAR = V.WEAR; const n0 = V.ENG.relay[1].fuses.filter(f => f.ok).length; WEAR.push({ t: 0, mod: 'life', dmg: .2, h: .8, src: 'test' }); run(.2);
  ok(V.ENG.relay[1].fuses.filter(f => f.ok).length === n0 - 1, 'a hit on life support (WEAR) blows a fuse in relay Б'); WEAR.pop();
  V.ENG.relay[1].fuses.forEach((f, i) => { if (!f.ok) V.fuseFix(1, i); }); }
// airlock cycle
{ const AL = V.AL, SH = V.SH;
  ok(AL.st === 'in', 'airlock starts sealed'); V.alCycle('test');
  ok(AL.st === 'depress', 'the cycle starts: depress'); run(5.2);
  ok(AL.st === 'out' && AL.p < 1, 'after ~5 s the pressure is ' + AL.p.toFixed(1) + ' kPa and the hatch opens'); run(2);
  ok(SH.al.outer.k > .99 && SH.al.outer.g.position.x < -4.1 && SH.al.outer.open === 0, 'the hatch pushed out ' + (-3.52 - SH.al.outer.g.position.x).toFixed(2) + ' m and slid aft; not walkable');
  V.alCycle('test'); run(5.4); ok(AL.st === 'in' && AL.p > 100, 'closing and re-pressurising takes ~5 s'); run(1.6); ok(SH.al.outer.k < .01, 'the hatch is home'); }
// modules slide out and back
{ const e = V.ENG.mods[0], x0 = e.g.position.x; V.modToggle(e); run(1); const d = Math.abs(e.g.position.x - x0); V.modToggle(e); run(1);
  ok(Math.abs(d - .3) < .01 && Math.abs(e.g.position.x - x0) < .001, 'module ' + e.id + ' slides out ' + d.toFixed(2) + ' m and back'); }
// the hangar lift: about 5 s each way
{ const L = V.HGL; s.P.pos.set(-11, 0, 15); L.ph = 'bottom'; L.y = 0; L.t = 0;
  ok(V.hgLiftCall(false), 'the lift takes the call'); let t = 0; const dt = 1 / 60; while (L.ph === 'up' && t < 20) { s.tick(dt, 1); t += dt; }
  ok(Math.abs(t - 5) < .25 && Math.abs(L.y - L.travel) < .01, 'lift up in ' + t.toFixed(2) + ' s to ' + L.y.toFixed(1) + ' m');
  while (L.ph !== 'down' && t < 30) { s.tick(dt, 1); t += dt; } let t2 = 0; while (L.ph === 'down' && t2 < 20) { s.tick(dt, 1); t2 += dt; }
  ok(Math.abs(t2 - 5) < .25 && L.y === 0, 'lift down in ' + t2.toFixed(2) + ' s, the other load on the deck: ' + L.set);
  const W = ctx.walkWorld(), h = V.HUB.position;
  ok(ctx.blockedAt(W, h.x + 15, h.z + 15.5, h.y), 'the lift deck is solid in the walk model'); }
// a hit leaves a scar facing the shooter
{ const n0 = V.SHIPVIS.hits; V.shipScar('engine', s.SHIP.localToWorld(new T.Vector3(40, 3, 8))); run(.2);
  ok(V.SHIPVIS.hits === n0 + 1 && V.SHIPVIS.scorch.length > 0, 'a hit on the engine glows #' + V.SHIPVIS.scorch.length);
  const sc = V.SHIPVIS.scorch[V.SHIPVIS.scorch.length - 1]; ok(sc.p.x > 3, 'the glow is on the side the shot came from (x ' + sc.p.x.toFixed(2) + ')');
  run(5); ok(V.SHIPVIS.scorch.length === 0, 'and leaves no lasting stain on the hull (no surface textures, Лёша 18.12)'); }
// frame cost of the wave: count what the ship and the hangars add
{ let meshes = 0, tris = 0; for (const g of [s.SHIP]) g.traverse(o => { if (o.isMesh && o.visible) { meshes++; const gg = o.geometry; tris += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } });
  console.log('  info ship meshes ' + meshes + ', triangles ' + Math.round(tris)); }
console.log(fails.length ? 'SHIPVIS FAIL ' + fails.length : 'SHIPVIS OK');
