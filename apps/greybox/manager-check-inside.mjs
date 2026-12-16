// Check the insides of the settlement on the manager bench, in Node, without a browser or a GPU: the flats of
// the house of the three posts, the training centre, the market row and the shuttle works. The page is played
// by the body, as in `manager-check.mjs`, which runs this file at its end; alone it takes a minute or two.
// Usage (from apps/greybox, after npm ci): node manager-check-inside.mjs [homes] [town] [shuttle]
// With no name every section runs. Each check names what it proves; the exit code is not 0 if one fails.
import { harness } from './check-kit.mjs';
import { createDistrict, STAGES, SHUTTLE_N, WORKS_STORE } from './district-model.mjs';
import { dayOf } from './manager-model.mjs';

const h = await harness();
const {check, REAL} = h;
const only = process.argv.slice(2);
const want = name => !only.length || only.includes(name);

// ---------- the flats: life in the house of the three posts ----------
if (want('homes')) {
  const A = h.open('?speed=1&post=worker&place=home');
  check(A.H.FLATS.worker.pieces.length >= 6 && h.at(127.6, 230.4, 1), 'homes: the bench starts in the lobby of block 4 and the three flats are furnished', `${A.H.FLATS.worker.pieces.length} pieces in the worker's flat`);
}



// ---------- the training centre and the market row, inside ----------
if (want('town')) {
  const A = h.open('?speed=1&post=mayor');
  check(/УЧЕБНЫЙ ЦЕНТР/.test(h.texts(A.T.panels.school)) && /ТОРГОВЫЙ РЯД/.test(h.texts(A.T.panels.market)), 'town: the training centre and the market row have their boards', h.texts(A.T.panels.school).slice(0, 80));
}



// ---------- the shuttle works, inside ----------
if (want('shuttle')) {
  // ----- the model: hidden faults of the shop, the test at the door, the stages, the forecast, the hand -----
  const run = (setup, days, each) => { const D = createDistrict(7); D.setPost('mayor'); setup(D); for (let i = 0; i < 24 * days; i++) { D.advance(1); if (each) each(D); } return D; };
  const chair = k => D => { D.decide('gov', k === 0 ? 'push' : 'both'); const c = D.openCards().find(x => x.kind === 'chair'); D.decide(c.id, c.options[k].key); D.setShCrews(2); D.setFeed(12); };
  {
    let bad = '', sawCard = null;
    const each = D => {
      const L = D.ledger(), Q = D.weakLedger(), W = D.d.works;
      if (L.sum !== L.good) bad = bad || 'modules ' + JSON.stringify(L);
      if (Q.sum !== Q.made) bad = bad || 'faults ' + JSON.stringify(Q);
      if (W.store + W.inHull + W.built * SHUTTLE_N + W.inHands + W.rejected !== W.hauled || W.tested !== W.hauled) bad = bad || `door ${W.hauled} in, ${W.tested} tested`;
      sawCard = sawCard || D.openCards().find(c => c.kind === 'reject') || null;
    };
    const calm = run(chair(2), 9, each), calmCard = sawCard;
    sawCard = null;
    const push = run(chair(0), 9, each), W = push.d.works;
    const weak = D => D.shop.s.days.reduce((a, d) => a + d.weak, 0), good = D => D.shop.s.days.reduce((a, d) => a + d.good, 0);
    check(weak(push) > weak(calm) * 2 && weak(push) / good(push) > weak(calm) / good(calm), 'shuttle model: a shop pressed for the plan leaves more hidden faults in its good modules than a calm one', `pressed ${weak(push)} of ${good(push)}, calm ${weak(calm)} of ${good(calm)}`);
    check(!bad, 'shuttle model: every module and every hidden fault is somewhere at every hour (gate, pallet, road, store, hull, built, returned, fleet)', bad);
    check(W.rejected > 0 && W.rejected <= W.tested && push.weakLedger().back === W.rejected, 'shuttle model: the works tests every module at its door, and one with a hidden fault goes to the returns and not into a hull', `tested ${W.tested}, returned ${W.rejected}, built ${W.built}`);
    check(sawCard && !calmCard && /усталость \d+ %/.test(sawCard.text) && sawCard.options.some(o => o.key === 'cap'), 'shuttle model: when the returns pile up a card rises to the mayor and names the tired shop; a calm shop raises none', sawCard ? sawCard.text.slice(0, 110) : 'no card');
    check(push.d.mod.weakShipped > 0, 'shuttle model: the faults that go by the dock reach the fleet untested (a gap named in the design note)', `${push.d.mod.weakShipped} went to the fleet`);
  }
  {
    // the card: a cap on overtime is a lever of the mayor, and a word to the shop manager depends on who he is
    const until = (D, max = 24 * 12) => { for (let i = 0; i < max; i++) { D.advance(1); const c = D.openCards().find(x => x.kind === 'reject'); if (c) return c; } return null; };
    const D1 = createDistrict(7); D1.setPost('mayor'); chair(0)(D1);
    const c1 = until(D1), cap0 = D1.d.cap;
    const ok1 = c1 && D1.decide(c1.id, 'cap');
    check(ok1 && D1.d.cap < cap0 && D1.shop.s.over <= D1.d.cap, 'shuttle card: «Потолок переработки» lowers the cap, and the overtime of the shop comes down under it', `cap ${cap0} → ${D1.d.cap}, overtime ${D1.shop.s.over}`);
    const D2 = createDistrict(7); D2.setPost('mayor'); chair(0)(D2);
    const c2 = until(D2), o2 = D2.shop.s.over, p2 = D2.shop.s.pace;
    D2.decide(c2.id, 'ask');
    check(D2.shop.s.over === o2 && D2.shop.s.pace === p2 && /План важнее/.test(D2.d.log.at(-1).text), 'shuttle card: asked, the manager who presses for the plan changes nothing and says so', D2.d.log.at(-1).text);
  }
  {
    // the stages and the forecast
    const D = createDistrict(7); D.setPost('mayor'); D.setShCrews(2); D.setFeed(24);
    let eta = null, t1 = null, stages = [];
    for (let i = 0; i < 24 * 8 * 20 && t1 == null; i++) {
      const W = D.d.works, b0 = W.built;
      if (eta == null && W.inHull >= 1 && W.inHull <= 4 && W.store + W.inHull >= SHUTTLE_N && !D.worksHold()) eta = D.worksEta();
      const st = D.worksStage(); if (stages.at(-1) !== st) stages.push(st);
      D.advance(0.05);
      if (eta != null && W.built > b0) t1 = D.shop.s.t;
    }
    check(eta != null && t1 != null && Math.abs(t1 - eta) < 0.11, 'shuttle model: the forecast on the plan board is the hour the shuttle is really done when the store does not run dry', `forecast ${eta && eta.toFixed(2)} h, done ${t1 && t1.toFixed(2)} h`);
    check(STAGES.every((s, k) => stages.includes(k) || k === STAGES.length - 1) && STAGES[0].at === 0 && STAGES.every((s, k) => k === 0 || s.at > STAGES[k - 1].at), 'shuttle model: a shuttle goes through its stages in order, from the keel to the cabin', stages.join(' '));
    // the hand
    const W = D.d.works; W.store = Math.max(W.store, 3);   // (the check stocks the store itself: three modules more, named in the ledger below)
    D.d.mod.good += 0;
    const L0 = D.ledger(), h0 = W.inHull, s0 = W.store;
    const took = D.handTake(), again = D.handTake(), L1 = D.ledger();
    const fit = D.handFit(), L2 = D.ledger();
    check(took && !again && W.inHands === 0 && fit && W.store === s0 - 1 && (W.inHull === h0 + 1 || (h0 === SHUTTLE_N - 1 && W.inHull === SHUTTLE_N)) && L1.sum === L0.sum && L2.sum === L0.sum && L1.hands === 1, 'shuttle model: a hand takes one module from the store and fits it into the hull; in between it is counted in the hand', `store ${s0} → ${W.store}, hull ${h0} → ${W.inHull}`);
    D.handTake(); const back = D.handBack();
    check(back && W.store === s0 - 1 && W.inHands === 0 && !D.handFit(), 'shuttle model: or puts it back on the rack; empty hands fit nothing');
  }

  // ----- the hall: a room you walk into -----
  let A = h.open('?speed=1&post=mayor&place=pad');
  let SW = A.T.works, W = A.district.d.works, LD = A.T.LAND;
  const IN = SW.inside, inHall = (x, z) => x > IN.x1 && x < IN.x2 && z > IN.z1 && z < IN.z2;
  check(/ЦЕХ ЧЕЛНОКОВ/.test(h.texts(A.T.panels.works)) && A.T.hulls.length >= 1, 'shuttle: the works has its board and a hull in work', h.texts(A.T.panels.works).slice(0, 80));
  {
    const w = SW.pad().work, p = w.g.position;
    check(w.state === 'work' && inHall(p.x, p.z) && Math.abs(p.x - LD.slip.x) < 0.01 && Math.abs(p.z - LD.slip.z) < 0.01, 'shuttle hall: the hull in work stands on the slip inside the hall', `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    check(SW.gate.k === 0 && !h.walk([127, 45], [127, 53]) && A.P.pos.z < LD.hall.z1 + 0.1, 'shuttle hall: with no crews the gate is shut and the body does not pass it', `stopped at z ${A.P.pos.z.toFixed(2)}`);
    check(!h.walk([113, 47], [113, 53]) && A.P.pos.z < LD.hall.z1 + 0.1, 'shuttle hall: the wall of the hall holds the body', `stopped at z ${A.P.pos.z.toFixed(2)}`);
    const inDoor = h.walk([105.7, 47], [105.7, 51.6], [106.1, 54.6], [121, 54.6], [123.3, 62]);
    check(inDoor && inHall(A.P.pos.x, A.P.pos.z), 'shuttle hall: the person door is open at any hour: on the legs from the pad to the side of the hull', `${A.P.pos.x.toFixed(1)}, ${A.P.pos.z.toFixed(1)}`);
    h.aimAt(new REAL.Vector3(LD.slip.x - 2.4, 0.5, 62));
    check(/Стапель: челнок № 1, этап «стапель и киль», 0 %/.test(A.label || '') && /бригад нет/.test(A.label || ''), 'shuttle hall: the eyes find the hull on the slip and the visor reads its stage, its percent and why it stands', A.label || '');
    const out = h.walk([123.3, 60], [106.5, 60], [101.5, 60]);
    check(out && A.P.pos.x < LD.hall.x1, 'shuttle hall: and out by the receiving door in the west wall, to the lane where the hauler stops', `${A.P.pos.x.toFixed(1)}, ${A.P.pos.z.toFixed(1)}`);
  }
  // ----- a working day: the gate, the crews, the racks, the bays, the stages, the plan board -----
  {
    A.district.setShCrews(2); A.district.setFeed(12);
    let bad = '', sawCarry = false, sawFit = false, sawRoad = 0, steps = [], prev = null, kitGone = new Set(), n = 0;
    const shown = l => l.filter(m => m.visible).length;
    const crewLook = () => {
      for (const f of SW.crew) {
        if (!f.g.visible) continue;
        const p = f.g.position;
        if (!inHall(p.x, p.z) && !(Math.abs(p.x - 105.7) < 0.5 && p.z < IN.z1 + 0.1 && p.z > 48.5)) bad = bad || `a fitter outside the hall at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
        if (f.loaded && f.moving && f.crate.visible) sawCarry = true;
        if (!f.carrier && !f.moving && W.working && f.at.kind === 'bay' && Math.abs(p.z - SW.bayWorld(f.at.i).z) < 0.01) sawFit = true;
      }
    };
    // the first batch comes in; then the bench runs at its own pace for a while (a game hour is six seconds), so the people can be watched walking
    for (let i = 0; i < 24 * 20 * 3 && !W.working; i++) { A.district.advance(0.05); h.tick(1); }
    const gateDay = SW.gate.k;
    for (let i = 0; i < 60 * 80 && !(sawCarry && sawFit); i++) { h.tick(1); crewLook(); }
    const outByGate = h.walk([123.4, 62], [123.4, 54.6]) && h.walk([120.5, 54.6], [120.5, 46]) && A.P.pos.z < LD.hall.z1, outZ = A.P.pos.z;
    for (let i = 0; i < 24 * 20 * 3 && W.built < 1; i++) {
      A.district.advance(0.05); h.tick(1); n++;
      const w = SW.pad().work, pct = A.district.worksPct(), st = A.district.worksStage(), full = W.inHull >= SHUTTLE_N;
      if (w.state === 'work') {
        if (shown(w.mods) !== W.inHull) bad = bad || `bays ${shown(w.mods)} for ${W.inHull}`;
        if (!w.parts.every(p => p.m.visible === (pct + 1e-9 >= p.at))) bad = bad || `parts at ${pct}`;
        if (!SW.kit.every(k => k.g.visible === (!full && st < k.st))) bad = bad || `kit at stage ${st}`;
        if (SW.slot.visible !== !full || (!full && SW.slot.userData.i !== W.inHull)) bad = bad || `slot ${SW.slot.userData.i} for ${W.inHull}`;
      }
      SW.kit.forEach(k => { if (!k.g.visible) kitGone.add(k.st); });
      if (shown(SW.storeCrates) !== W.store) bad = bad || `racks ${shown(SW.storeCrates)} for ${W.store}`;
      crewLook();
      const hp = A.T.hauler.position;
      if (prev) steps.push(Math.hypot(hp.x - prev.x, hp.z - prev.z));
      prev = {x: hp.x, z: hp.z}; sawRoad = Math.max(sawRoad, hp.z);
    }
    check(W.built === 1 && !bad, 'shuttle hall: while a shuttle is built the bays show the modules of the model, the hull its stage, the racks its store, and the kit by the wall leaves lot by lot', bad || `${n} looks`);
    check(kitGone.size === 7, 'shuttle hall: every lot of the hull kit (ribs, deck, sides, roof, wings, tail, cabin) was fitted before the shuttle was done', [...kitGone].join(' '));
    check(sawCarry && sawFit, 'shuttle hall: a carrier walks a module from the racks to the hull and a fitter stands at the bay in work', `${sawCarry} ${sawFit}`);
    check(gateDay === 1 && outByGate, 'shuttle hall: in the working hours the gate is rolled up, and the body walks out under it', `gate ${gateDay}, out at z ${outZ.toFixed(1)}`);
    // (a look here is 0.05 h of the model and one frame: the hauler may not move further than its speed allows in that time)
    const perLook = SW.hauled().roadLen / 2 / 0.95 * (0.05 + 1 / 360) + 0.01;
    check(sawRoad > 58.5 && sawRoad < 60.5 && Math.max(...steps) <= perLook, 'shuttle hall: the hauler drives down the lane to the receiving door, at its own speed (no jump)', `as far as z ${sawRoad.toFixed(1)}, longest step ${Math.max(...steps).toFixed(2)} m of ${perLook.toFixed(2)} m`);
    // the finished hull goes out by the gate
    let gateOk = true, towSteps = [], q = null, sawTow = false, xOff = 0;
    const done = A.T.hulls.find(x => x.state === 'tow');
    for (let i = 0; i < 400 && done && done.state === 'tow'; i++) {
      A.district.advance(0.01); h.tick(1); sawTow = true;
      const p = done.g.position;
      if (p.z > 44 && p.z < 56) { if (SW.gate.k < 1) gateOk = false; xOff = Math.max(xOff, Math.abs(p.x - LD.slip.x)); }
      if (q) towSteps.push(Math.hypot(p.x - q.x, p.z - q.z));
      q = {x: p.x, z: p.z};
    }
    const slotOf = done && LD.slots[done.slot];
    check(sawTow && gateOk && xOff < 0.01 && Math.max(...towSteps) < 1.5 && done.state === 'ready' && Math.abs(done.g.position.x - slotOf.x) < 0.01 && Math.abs(done.g.position.z - slotOf.z) < 0.01 && Math.abs(done.g.rotation.y) < 1e-6,
      'shuttle hall: the finished shuttle is towed out through the open gate to its place on the pad, with no jump, and a new hull starts on the slip', `longest step ${towSteps.length ? Math.max(...towSteps).toFixed(2) : '—'} m, gate ${gateOk}`);
    check(SW.pad().work !== done && SW.pad().work.state === 'work' && inHall(SW.pad().work.g.position.x, SW.pad().work.g.position.z), 'shuttle hall: the next hull is on the slip');
    // the plan board follows the model
    A.district.advance(0.3); h.tick(40);
    const t = h.texts(SW.planBoard), eta = A.district.worksEta(), hold = A.district.worksHold();
    check(new RegExp(`ЧЕЛНОК № ${W.built + 1} · ЭТАП: ${STAGES[A.district.worksStage()].name.toUpperCase()}`).test(t) && new RegExp(`модулей в корпусе ${W.inHull} из ${SHUTTLE_N} · на складе ${W.store}`).test(t)
      && (hold && !/ночь/.test(hold) ? t.includes('стоит: ' + hold) : eta != null && t.includes(`готовность: день ${dayOf(eta)}`)) && STAGES.every(s => t.includes(s.name)),
      'shuttle hall: the plan board «График сборки» names the shuttle, its stage, the modules in the hull and in the store, and when it will be done', t.slice(0, 60) + ' … ' + t.slice(t.indexOf('модулей в корпусе'), t.indexOf('флот берёт')));
    h.walk([120.5, 54.6]);   // back in under the gate: the board is not read through a wall
    h.aimAt(h.mid(SW.planBoard.mesh));
    check(/График сборки: челнок № /.test(A.label || ''), 'shuttle hall: the eyes read the plan board from anywhere in the hall', A.label || '');
  }
  // ----- the hand: a module from the rack into the bay -----
  {
    // (who may do this in the game is not decided: on the bench it is whoever walked here, in this check the mayor)
    A = h.open('?speed=1&post=mayor&place=racks');
    SW = A.T.works; W = A.district.d.works; LD = A.T.LAND;
    A.district.setShCrews(1); A.district.setFeed(12);
    let seenStore = false;
    for (let i = 0; i < 24 * 20 * 8 && !(W.store >= 2 && W.inHull < 10); i++) { A.district.advance(0.05); h.tick(1); }
    seenStore = W.store >= 2;
    A.goPlace('racks'); h.tick(2);
    const s0 = W.store, h0 = W.inHull, L0 = A.district.ledger();
    h.aimAt(h.mid(SW.storeCrates[0]));
    check(seenStore && A.gazeHit && A.gazeHit.kind === 'town' && /Склад модулей цеха челноков: \d+ из 36 · E — взять модуль/.test(A.label || ''), 'shuttle hand: at the racks the eyes find a module and the visor offers to take it', A.label || '');
    h.press('KeyE');
    const L1 = A.district.ledger();
    check(W.inHands === 1 && W.store === s0 - 1 && SW.inHand.visible && L1.sum === L1.good && L1.hands === 1, 'shuttle hand: E takes it: one less on the rack, one in the hands, the count still adds up', `store ${s0} → ${W.store}`);
    // from the racks the bay is out of reach (BODY-2): the eyes find the outline, the hand does nothing
    const slotP = () => SW.slot.position.clone();
    h.aimAt(slotP());
    const far = A.gazeHit;
    h.press('KeyE');
    check(!far && W.inHands === 1 && W.inHull + (W.inHull < h0 ? SHUTTLE_N : 0) >= h0 && W.byHand === 0, 'shuttle hand: from the racks the bay is out of reach and E fits nothing (BODY-2)', A.label || '');
    // carry it on the legs to the side of the hull where the next bay is
    const b = SW.bayWorld(W.inHull), side = b.x < LD.slip.x ? -1 : 1;
    const way = side < 0 ? [[108.1, 54.6], [123.4, 54.6], [LD.slip.x - 3.0, b.z]] : [[108.1, 54.6], [123.4, 54.6], [123.4, 51.9], [130.6, 51.9], [LD.slip.x + 3.0, b.z]];
    const walked = h.walk(...way), hull1 = W.inHull, built1 = W.built;
    h.aimAt(slotP());
    const lab = A.label || '', near = A.gazeHit;
    h.press('KeyE');
    const L2 = A.district.ledger();
    check(walked && near && near.kind === 'town' && /E — поставить модуль/.test(lab) && W.inHands === 0 && W.byHand === 1 && (W.inHull === hull1 + 1 || W.built === built1 + 1) && !SW.inHand.visible && L2.sum === L2.good,
      'shuttle hand: carried to the hull, E fits the module into the next empty bay: the same count the crews keep', `${lab} · hull ${hull1} → ${W.inHull}`);
    // and back to the rack
    h.walk(...(side < 0 ? [[123.4, 54.6]] : [[130.6, 51.9], [123.4, 51.9], [123.4, 54.6]]), [108.1, 54.6], [108.1, 52.7]);
    if (W.store > 0 && W.inHull < SHUTTLE_N) {
      h.aimAt(h.mid(SW.storeCrates[0])); h.press('KeyE');
      const s1 = W.store;
      h.aimAt(new REAL.Vector3(108.58, 1.4, LD.store.z + 0.45)); h.tick(2);   // an upright of the rack
      const lab2 = A.label || '';
      h.press('KeyE');
      check(/E — вернуть модуль/.test(lab2) && W.inHands === 0 && W.store === s1 + 1, 'shuttle hand: with a module in the hands E at the rack puts it back', lab2);
    }
  }
  // ----- the returns in the world: the test stand and the cage -----
  {
    A = h.open('?speed=1&post=mayor');
    SW = A.T.works; W = A.district.d.works;
    chair(0)(A.district);
    for (let i = 0; i < 24 * 10 * 10 && W.rejected < 3; i++) { A.district.advance(0.1); h.tick(1); }
    A.district.advance(0.05); h.tick(40);
    const cage = SW.cageCrates.filter(m => m.visible).length, tb = h.texts(SW.testBoard);
    check(W.rejected >= 3 && cage === Math.min(12, W.rejected) && tb.includes(`возврат ${W.rejected}: скрытый брак`) && tb.includes(`проверено ${W.tested}`), 'shuttle returns: the cage by the receiving door holds what the test returned, and the board of the test stand counts it', `${cage} in the cage · ${tb}`);
    h.aimAt(h.mid(SW.cageCrates[0]));
    const viaWall = A.label || '';
    A.goPlace('slip'); h.walk([123.4, 62], [110, 62], [108.6, 66]);
    h.aimAt(h.mid(SW.cageCrates[0]));
    check(/Возврат в сборочный цех: \d+ со скрытым браком/.test(A.label || '') && !/Возврат/.test(viaWall), 'shuttle returns: the eyes read the cage from inside the hall, and not through its wall', A.label || '');
  }
}



console.log(`\ninside: ${h.stats.frames} frames, ${h.stats.draws} draws in the last`);
process.exit(h.failed ? 1 : 0);
