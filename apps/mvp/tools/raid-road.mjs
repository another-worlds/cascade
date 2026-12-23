// The bot of a raid on the supply road (region/squads/raid.rs): a truck stands
// under fire 150 m away. It helps the truck with the carbine and gets the pay
// for every crate, or it fires at the truck, takes crates off it with its
// hands and gets the raiders' share and the wanted level. Keys and mouse only.
//
// Usage: node apps/mvp/tools/raid-road.mjs BUILD_DIR OUT_DIR [--side=help|rob] [--shots=0] [--node]
// Writes OUT_DIR/raid-<side>.json and pictures; exits 1 when something is wrong.
import {argsOf, createBot} from './road-bot.mjs';

const {build, out, opt} = argsOf('usage: node tools/raid-road.mjs BUILD_DIR OUT_DIR [--side=help|rob] [--node]');
const side = opt.side === 'rob' ? 'rob' : 'help';
const {run, step, check, shot, report} = await createBot({build, out, opt, name: `raid-${side}`, info: {side}});

await run(async (page) => {
  const before = await page.evaluate(() => ({wallet: window.__mvp.region.wallet()}));
  await step('150 м до налёта', (B) => { B.M.debug.jump('raid-now'); B.go(1); const r = B.raid(); return {phase: r?.phase, crates: r?.crates, foes: r?.foes, text: r?.text}; });
  await step('мина, грузовик стоит', (B) => { const t = B.until(() => B.raid()?.phase === 'fight', 40, 'the mine'); B.go(1); return {t, said: B.said().at(-1), help: B.raid().help}; });
  await shot('mine');
  await step('карабин', (B) => { B.key('Digit2'); B.go(0.8); if (!B.M.work.W.fight.carbine) B.stop('no carbine in the hands'); return {health: B.health()}; });
  if (side === 'help') {
    await step('к грузовику, под огнём', (B) => {
      const V = B.R.vehicles, c = V.byId(B.raid().truck), f = B.g.frame;
      // Behind the truck, seen from the raiders.
      const foe = B.R.squads.people.list.filter((m) => m.side > 0.5 && m.pose !== 7).sort((a, b) => a.d - b.d)[0];
      const l = B.R.helpers.qunrot(c.q, foe.pos.map((v, i) => v - c.pos[i])), s = -Math.sign(l[0]) || 1;
      const w = [s * (c.def.wid / 2 + 1.0), 0, c.def.len / 2 + 0.4], p = f.toLocal(V.toSys(c.id, w));
      const t = B.walk(p, 0.8);
      return {t, health: B.health(), foes: B.raid().foes, phase: B.raid().phase, d: +foe.d.toFixed(0)};
    });
    await shot('truck');
    const end = await step('бой', (B) => {
      let none = 0, low = false, hid = 0, corner = 1;
      const V = B.R.vehicles, c = V.byId(B.raid().truck), foes = () => B.R.squads.people.list.filter((m) => m.side > 0.5 && m.pose !== 7 && m.pose !== 8);
      // The side of the truck that the raiders do not see: its middle is a wall, its corner a place to fire from.
      const behind = (z) => { const l = foes().reduce((a, m) => a + B.R.helpers.qunrot(c.q, m.pos.map((v, i) => v - c.pos[i]))[0], 0); return B.g.frame.toLocal(V.toSys(c.id, [-(Math.sign(l) || 1) * (c.def.wid / 2 + 1.0), 0, z])); };
      const walk = (p) => { B.M.input({Mouse0: false, Mouse2: false}); try { B.walk(p, 0.7); } catch { /* the next look */ } };
      const t = B.until(() => B.raid()?.phase !== 'fight' || B.g.frame.id !== 'ground', 240, 'the fight', () => {
        // Hit hard he crouches behind the truck until he can stand a burst again, as a person would.
        if (!low && B.health() < 45) { low = true; hid++; walk(behind(0)); if (!B.g.crouch) B.key('KeyC'); }
        if (low) { if (B.health() < 64 && foes().length) return; low = false; if (B.g.crouch) B.key('KeyC'); walk(behind(corner * (c.def.len / 2 + 1.2))); }
        const d = B.rifle(75);
        none = d ? 0 : none + 0.1;
        // Nobody in the sight: from the other corner of the truck, then towards the nearest of them.
        if (none > 3) {
          none = 0; corner = -corner;
          walk(behind(corner * (c.def.len / 2 + 1.2)));
          const m = B.R.squads.people.list.filter((x) => x.side > 0.5 && x.pose !== 7 && x.pose !== 8).sort((a, b) => a.d - b.d)[0];
          if (m && m.d > 45) { const q = B.g.frame.toLocal(m.pos), b = B.g.body.pos, k = (m.d - 40) / m.d; B.M.input({Mouse0: false, Mouse2: false}); try { B.walk([b[0] + (q[0] - b[0]) * k, q[1], b[2] + (q[2] - b[2]) * k], 1.5); } catch { /* the next look */ } }
        }
      });
      B.M.input({Mouse0: false, Mouse2: false});
      B.go(0.5);
      const r = B.raid();
      return {t, phase: r?.phase, outcome: r?.outcome, foes: r?.foes, crates: r?.crates, pay: r?.pay, health: B.health(), hid, hits: B.S().turret?.hits, shots: B.M.work.W.fight.shots, frame: B.g.frame.id};
    });
    await shot('after');
    const last = await page.evaluate(() => { const B = window.__bot; B.go(3); return {wallet: B.R.wallet(), raid: B.raid(), said: B.said('Кордон').at(-1), rep: B.R.st.law?.rep, reach: B.reach(), money: JSON.parse(B.M.core.state()).money_sum}; });
    check('налёт отбит или груз спасён', ['saved', 'robbed'].includes(end.outcome), end);
    check('плата по ящикам', last.wallet - before.wallet === last.raid.pay && last.raid.pay > 0, {before: before.wallet, last});
    check('«Кордон» назвал сумму', last.said?.includes(String(last.raid.pay)), last.said);
    check('руки не длиннее рук (BODY-2)', last.reach.length === 0, last.reach);
    check('деньги сходятся', last.money === 0, last.money);
    report.end = {outcome: end.outcome, pay: last.raid.pay, health: end.health, said: last.said};
  } else {
    await step('выстрел по грузовику', (B) => {
      const V = B.R.vehicles, c = V.byId(B.raid().truck);
      for (let k = 0; k < 14 && !B.raid().ally; k++) { B.eyes(V.toSys(c.id, [0, 1.6, 0])); B.M.input({Mouse0: true}); B.go(0.12); B.M.input({Mouse0: false}); B.go(0.35); }
      if (!B.raid().ally) B.stop('the raiders do not know him');
      return {said: B.said('«Ржавые»').at(-1), health: B.health()};
    });
    await step('к ящикам', (B) => {
      const V = B.R.vehicles, c = V.byId(B.raid().truck), f = B.g.frame, load = V.st(c.id).load, cell = load.findIndex(Boolean);
      const o = f.toLocal(V.toSys(c.id, [0, 0, 0])), b = B.g.body.pos, side = Math.sign(B.R.helpers.qunrot(c.q, f.dirToSys ? f.dirToSys([b[0] - o[0], 0, b[2] - o[2]]) : [1, 0, 0])[0]) || 1;
      const z = c.def.cells[cell][2], p = f.toLocal(V.toSys(c.id, [side * (c.def.wid / 2 + 1.0), 0, z]));
      const t = B.walk(p, 0.6);
      return {t, cell, side, load, health: B.health()};
    });
    for (const n of [1, 2]) {
      await step(`ящик ${n}`, (B) => {
        const V = B.R.vehicles, c = V.byId(B.raid().truck), was = B.raid().robbed, eye = B.G.camera().eye;
        const cells = V.st(c.id).load.map((g, i) => ({g, i, p: V.cellPos(c.id, i)})).filter((x) => x.g && x.p).sort((a, b) => Math.hypot(...a.p.map((v, i) => v - eye[i])) - Math.hypot(...b.p.map((v, i) => v - eye[i])));
        if (!cells.length) B.stop('no crates');
        const to = cells[0];
        if (Math.hypot(...to.p.map((v, i) => v - eye[i])) > 3) { const q = B.g.frame.toLocal(V.toSys(c.id, [Math.sign(B.R.helpers.qunrot(c.q, eye.map((v, i) => v - c.pos[i]))[0]) * (c.def.wid / 2 + 1.0), 0, c.def.cells[to.i][2]])); B.walk(q, 0.6); }
        B.eyes(to.p); const prompt = B.R.prompt();
        B.M.input({KeyE: true}); const t = B.until(() => B.raid().robbed > was, 6, 'the crate'); B.M.input({KeyE: false}); B.go(0.4);
        const it = JSON.parse(B.M.core.state()).items?.filter((x) => x.id?.startsWith('trade')).slice(-1)[0];
        return {t, prompt, item: it?.id, owner: it?.owner, loc: it?.loc};
      });
      await shot(`crate-${n}`);
    }
    const end = await step('налёт кончился', (B) => { const t = B.until(() => B.raid()?.phase !== 'fight', 240, 'the end of the raid'); B.go(1); const r = B.raid(); return {t, outcome: r.outcome, taken: r.taken, robbed: r.robbed, pay: r.pay, health: B.health(), said: B.said('«Ржавые»').at(-1), help: r.help}; });
    await shot('after');
    // The driver has seen it: his word reaches the register in a quarter of a minute.
    await step('водитель доложил', (B) => { const w = () => Object.values(B.R.st.law?.wanted ?? {}).some((v) => v > 0); let t = null; try { t = B.until(w, 30, 'the register'); } catch { /* the check says it */ } return {t, wanted: B.R.st.law?.wanted, lines: B.M.visorLines?.()}; });
    const last = await page.evaluate(() => { const B = window.__bot; B.go(3); return {wallet: B.R.wallet(), raid: B.raid(), law: B.R.st.law && {wanted: B.R.st.law.wanted, rep: B.R.st.law.rep, deeds: B.R.st.law.deeds?.length}, reach: B.reach(), money: JSON.parse(B.M.core.state()).money_sum}; });
    check('ящики сняты руками', end.robbed === 2, end);
    check('доля «Ржавых»', last.wallet - before.wallet === last.raid.pay, {before: before.wallet, last});
    check('закон знает', Object.values(last.law?.wanted ?? {}).some((v) => v > 0) || last.law?.deeds > 0, last.law);
    check('руки не длиннее рук (BODY-2)', last.reach.length === 0, last.reach);
    check('деньги сходятся', last.money === 0, last.money);
    report.end = {outcome: end.outcome, robbed: end.robbed, pay: last.raid.pay, law: last.law, health: end.health};
  }
});
