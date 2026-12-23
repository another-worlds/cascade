// The bot of the story «Конвой» (region/squads/convoy.rs): it does with the
// keys and the mouse what a player does. The board of the garrison → the
// armoured car → the road → the fight at the bend → the wheel at the
// roadside → the works → the pay. The world is never paused and nothing is
// given to it: the debugger only puts the body at the board.
//
// Usage: node apps/mvp/tools/story-convoy.mjs BUILD_DIR OUT_DIR [--seat=gunner|driver] [--from=board|ambush] [--shots=0] [--node]
//   --from=ambush  starts in the car 200 m before the bend (a quick check)
//   --node         without a browser and pictures (tools/node-page.mjs; NODE_PAGE: its other path)
// Writes OUT_DIR/convoy-<seat>.json and pictures; exits 1 when something is wrong.
import {readFile} from 'node:fs/promises';
import {argsOf, createBot} from './road-bot.mjs';

const {build, out, opt} = argsOf('usage: node tools/story-convoy.mjs BUILD_DIR OUT_DIR [--seat=gunner|driver] [--from=board|ambush]');
const seat = opt.seat === 'driver' ? 0 : 1, from = opt.from ?? 'board';
const {run, step, check, shot, report} = await createBot({build, out, opt, name: `convoy-${seat ? 'gunner' : 'driver'}`, info: {seat: seat ? 'gunner' : 'driver', from}});

// The way out of the garrison's yard, as the soldier drives it.
const yard = JSON.parse(await readFile(new URL('../../../crates/cascade-core/data/mvp-squads.json', import.meta.url), 'utf8')).convoy.apc_out;

await run(async (page) => {
  const before = await page.evaluate(() => ({wallet: window.__mvp.region.wallet()}));
  if (from === 'board') {
    await step('у доски заставы', (B) => { B.M.debug.jump('story-convoy'); B.go(1); return B.where(); });
    await shot('board');
    await step('наряд взят', (B) => {
      const id = 'garrison_jobs', list = B.R.screens.buttons(id);
      B.button(id, list.find((x) => x.includes('Конвой')) ?? 'Конвой');
      // Begun or not: the job itself waits on the board (`asks`).
      const open = () => B.story().status !== 'active' || B.story().asks;
      if (open()) { const more = B.R.screens.buttons(id), take = more.find((x) => /взять/i.test(x)); if (!take) B.stop(`no «взять»: ${more.join(' | ')}`); B.button(id, take); }
      if (open()) B.stop('the job was not taken');
      return {pressed: B.R.log.at(-1), at: B.where()};
    });
    await step('в броневике', (B, a) => B.sit('v_apc1', a), seat);
    await shot('seat');
  } else {
    await step('в броневике, 200 м до засады', (B, a) => { B.M.debug.jump(a ? 'convoy-ambush' : 'convoy-driver'); B.go(1); return B.where(); }, seat);
    await shot('seat');
  }
  await step('колонна идёт', (B) => { const t = B.until(() => B.C()?.phase === 'road', 90, 'the column starts'); return {t, trucks: B.C().trucks.map((x) => x.crates)}; });
  if (seat === 0) await step('за рулём', (B, yard) => {
    const f = B.g.frames.garrison, c = B.R.vehicles.riding.car, l = f.toLocal(c.pos), inside = Math.abs(l[0]) < 60 && Math.abs(l[2]) < 60;
    const out = inside ? yard.slice(yard.reduce((b, p, i) => (Math.hypot(p[0] - l[0], p[1] - l[2]) < Math.hypot(yard[b][0] - l[0], yard[b][1] - l[2]) ? i : b), 0)).map((p) => B.R.geo.xz(f.toSys([p[0], 0, p[1]]))) : [];
    B.R.vehicles.autoTo({place: 'works', spot: 'dock_1'}, {speed: 14, via: out});
    return {inside, via: out.length};
  }, yard);
  await step('дорога до Излучины', (B) => { const t = B.until(() => B.C()?.phase !== 'road', 420, 'the way to the bend'); return {t, phase: B.C()?.phase, step: B.story().steps?.find((x) => x.now)?.id}; });
  await shot('ambush');
  if (seat === 0) await step('подъехать и к пулемёту', (B) => {
    const V = B.R.vehicles, gap = () => { const a = V.byId(B.C().trucks[0].car), c = V.riding.car; return Math.hypot(...a.pos.map((v, i) => v - c.pos[i])); };
    const t0 = B.g.t; while (gap() > 46 && B.g.t - t0 < 14) B.go(0.1);
    V.autoStop(); B.go(1.5);
    for (let k = 0; k < 3 && V.riding.seat !== 1; k++) { B.key('KeyV'); B.go(1.3); }
    if (V.riding.seat !== 1) B.stop(`seat ${V.riding.seat}: the gun is not free`);
    return {gap: +gap().toFixed(0), crew: B.R.st.vehicles.find((v) => v.id === 'v_apc1')?.seats};
  });
  const fight = await step('бой, первые 12 секунд', (B) => { const t0 = B.g.t; while (B.g.t - t0 < 12 && B.C()?.phase === 'fight') { B.gun(); B.go(0.05); } return {foes: B.C()?.foes, hits: B.S().turret?.hits, fired: B.firing}; });
  void fight;
  await shot('fight');
  await step('засада разбита', (B) => { const t = B.until(() => B.C()?.phase !== 'fight', 300, 'the fight', () => { B.gun(); }); B.M.input({Mouse0: false}); return {t, phase: B.C()?.phase, foes: B.C()?.foes, hits: B.S().turret?.hits, trucks: B.C()?.trucks, health: B.M.work.W.fight?.data?.fighter?.health}; });
  await shot('clear');
  const mend = await step('у колеса', (B) => {
    if (B.C()?.phase !== 'mend') return {phase: B.C()?.phase};
    B.out();
    const f = B.g.frame, m = B.C().mend, kit = f.toLocal(m.kit_at), w = f.toLocal(m.at);
    const a = B.walk([kit[0], kit[1], kit[2]], 1.3);
    B.eyes(B.C().mend.kit_at); B.key('KeyE'); B.go(0.4);
    if (!B.C().mend.kit) B.stop('no kit in the hands');
    const b = B.walk([w[0], w[1], w[2]], 1.2);
    B.eyes(B.C().mend.at);
    return {a, b, visor: B.M.visorLines?.() ?? null, prompt: B.R.prompt()};
  });
  await shot('wheel');
  if (mend.phase !== 'on') {
    const jobs = await page.evaluate(() => window.__bot.C()?.mend?.of ?? 0);
    for (let job = 0; job < jobs; job++) {
      await step(`работа ${job + 1}`, (B, a) => {
        const m = B.C()?.mend;
        if (!m) return 'the driver did it';
        B.eyes(m.at); B.M.input({KeyE: true});
        const t = B.until(() => (B.C()?.mend?.job ?? 9) > a, 12, `job ${a + 1}`);
        B.M.input({KeyE: false}); B.go(0.3);
        return {t};
      }, job);
      if (job < jobs - 1) await shot(`job-${job + 1}`);
    }
  }
  await step('снова в броневике', (B, a) => B.sit('v_apc1', a), seat);
  if (seat === 0) await step('снова за рулём', (B) => { B.go(3); B.R.vehicles.autoTo({place: 'works', spot: 'dock_1'}, {speed: 12.5}); return true; });
  await step('до мехцеха', (B) => { const t = B.until(() => B.story().status === 'done' || B.story().status === 'open', 600, 'the arrival'); return {t, story: B.story().status, came: B.C()?.came, paid: B.C()?.paid}; });
  await shot('works');
  const end = await page.evaluate(() => { const B = window.__bot; B.go(4); return {story: B.story(), wallet: B.R.wallet(), convoy: B.C(), reach: B.reach(), money: JSON.parse(B.M.core.state()).money_sum, warps: B.g.warps, t: B.g.t}; });
  check('история выполнена', end.story.status === 'done', end.story);
  check('ящики доехали', (end.convoy?.came ?? 0) >= 6, end.convoy);
  check('плата за ящики пришла', end.wallet - before.wallet >= 90, {before: before.wallet, after: end.wallet});
  check('руки не длиннее рук (BODY-2)', end.reach.length === 0, end.reach);
  check('деньги сходятся', end.money === 0, end.money);
  report.end = {t: +end.t.toFixed(0), wallet: end.wallet - before.wallet, came: end.convoy?.came, paid: end.convoy?.paid};
});
