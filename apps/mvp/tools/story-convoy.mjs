// The bot of the story «Конвой» (region/squads/convoy.rs): it does with the
// keys and the mouse what a player does. The board of the garrison → the
// armoured car → the road → the fight at the bend → the wheel at the
// roadside → the works → the pay. The world is never paused and nothing is
// given to it: the debugger only puts the body at the board.
//
// Usage: node apps/mvp/tools/story-convoy.mjs BUILD_DIR OUT_DIR [--seat=gunner|driver] [--from=board|ambush|mend] [--shots=0] [--node]
//   --from=ambush  starts in the car 200 m before the bend (a quick check)
//   --from=mend    only the wheel at the roadside: the key, the jack, five jobs, the jack back in its box
//   --mouse        with the free mouse at the jack and at the wheel (the right button)
//   --node         without a browser and pictures (tools/node-page.mjs; NODE_PAGE: its other path)
// Writes OUT_DIR/convoy-<seat>.json and pictures; exits 1 when something is wrong.
import {readFile} from 'node:fs/promises';
import {argsOf, createBot} from './road-bot.mjs';

const {build, out, opt} = argsOf('usage: node tools/story-convoy.mjs BUILD_DIR OUT_DIR [--seat=gunner|driver] [--from=board|ambush]');
const seat = opt.seat === 'driver' ? 0 : 1, from = opt.from ?? 'board';
const {run, step, check, shot, report} = await createBot({build, out, opt, name: `convoy-${seat ? 'gunner' : 'driver'}`, info: {seat: seat ? 'gunner' : 'driver', from}});

// The way out of the garrison's yard, as the soldier drives it.
const yard = JSON.parse(await readFile(new URL('../../../crates/cascade-core/data/mvp-squads.json', import.meta.url), 'utf8')).convoy.apc_out;

/* eslint-disable no-undef */
/** In the page: the jack in the hands (region/squads/jack.mjs). */
function installJack() {
  const B = window.__bot, {M, R, g} = B, K = () => R.squads.jack, go = B.go;
  B.jack = {
    next: () => K().next(),
    /** One step with it: what comes next, done as a player does it; `half`: a motion stops in the middle with E held, the next call ends it. */
    move(half = false) {
      const q = K().next(), was = q.what, at = () => K().next().p ?? q.p, out = {what: was, prompt: null};
      const away = () => { const t = g.t; while (g.pose && g.t - t < 3) { B.key('KeyC'); go(0.1); } }, near = (d) => { const p = g.frame.toLocal(q.p); if (!K().knee.on) out.way = B.walk(p, d); };
      const on = (what) => { B.eyes(at()); B.eyes(at()); go(0.05); out.prompt = R.prompt(); if (K().look?.what !== what) B.stop(`the dot is on ${K().look?.what}, not on ${what}: ${JSON.stringify([out.prompt, K().next(), R.log.at(-1)])}`); };
      const settled = (s = 4) => B.until(() => !R.hands.rig.cur && !K().knee.moving, s, 'the hands are busy');
      if (['box', 'stow', 'set'].includes(was)) {
        if (K().knee.on) away();
        near(was === 'set' ? 0.95 : 1.3); on(was); B.key('KeyE'); go(0.2); settled(); go(0.2);
        if (B.mouse && K().knee.ready && !R.free.on) { B.key('Mouse2'); go(1); if (!R.free.on) B.stop('the mouse is not free'); out.view = [+B.M.view.camera.fov.toFixed(0), g.head.yaw, g.head.pitch]; }
      } else if (was === 'take') { near(1.0); on('take'); B.key('KeyE'); go(0.2); settled(); go(0.9); } else if (['in', 'out', 'down', 'pump'].includes(was)) {
        if (!K().act) {
          near(0.95); on(was); M.input({KeyE: true}); go(0.1);
          if (!K().knee.ready) B.until(() => K().knee.ready, 2, 'the knee'); go(0.05);
        }
        const t0 = g.t; let dir = 1, line = null; out.top0 = q.top;
        for (let i = 0; i < 1500 && K().act?.what === was; i++) {
          if (half && (was === 'pump' ? K().next().n >= 18 && K().state.a > 0.6 : K().act.p > 0.5)) return {...out, half: true, line};
          line = R.prompt(); const s = K().state;
          if (was === 'pump') { if (s.a > 0.97) dir = -1; else if (s.a < 0.03) dir = 1; M.input({dy: 9 * dir}); } else { const w = K().act.chord; M.input({dx: w[0] * 9, dy: -w[1] * 9}); }
          M.advance(1 / 60);
        }
        M.input({KeyE: false}); go(0.3); out.line = line; out.s = +(g.t - t0).toFixed(1);
      } else if (was === 'sinks') out.t = B.until(() => K().next().what !== 'sinks', 8, 'the truck sinks'); else B.stop(`the jack is ${was}`);
      const r = K().next(); if (r.what === was) B.stop(`${was}: nothing came of it; ${JSON.stringify([out, r, R.log.at(-1)])}`);
      return {...out, then: r.what, top: r.top, gap: r.gap};
    },
  };
}
/* eslint-enable no-undef */

await run(async (page) => {
  await page.evaluate(installJack);
  await page.evaluate((on) => { window.__bot.mouse = on; }, 'mouse' in opt);
  const before = await page.evaluate(() => ({wallet: window.__mvp.region.wallet()}));
  if (from === 'mend') await step('бой позади, пробито колесо', (B) => { B.M.debug.jump('convoy-mend'); B.go(2.5); return B.where(); });
  else if (from === 'board') {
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
  if (from !== 'mend') {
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
  }
  const mend = await step('у колеса', (B) => {
    if (B.C()?.phase !== 'mend') return {phase: B.C()?.phase};
    if (B.R.vehicles.riding) B.out();
    const f = B.g.frame, m = B.C().mend, kit = f.toLocal(m.kit_at), w = f.toLocal(m.at);
    const a = B.walk([kit[0], kit[1], kit[2]], 1.3);
    B.eyes(B.C().mend.kit_at); B.key('KeyE'); B.go(0.4);
    if (!B.C().mend.kit) B.stop('no kit in the hands');
    const b = B.walk([w[0], w[1], w[2]], 1.2);
    B.eyes(B.C().mend.at); B.go(0.2);
    return {a, b, visor: B.M.visorLines?.() ?? null, prompt: B.R.prompt()};
  });
  await shot('wheel');
  if (mend.phase !== 'on') {
    const jobs = await page.evaluate(() => window.__bot.C()?.mend?.of ?? 0);
    const jack = async (until, name) => {
      for (let i = 0; i < 12; i++) {
        const q = await page.evaluate(() => window.__bot.jack.next());
        if (!q || until(q.what)) return;
        if (['in', 'pump', 'down', 'out'].includes(q.what)) { await step(`домкрат: ${q.what}, до середины`, (B) => B.jack.move(true)); await shot(`jack-${name}-${q.what}-half`); }
        await step(`домкрат: ${q.what}`, (B) => B.jack.move());
        await shot(`jack-${name}-${q.what}`);
      }
    };
    for (let job = 0; job < jobs; job++) {
      // The first job goes without it; the wheel comes off only when it hangs.
      if (job === 1) {
        const w = await step('без домкрата не снять', (B) => { B.key('KeyC'); B.go(0.8); B.eyes(B.C().mend.at); B.go(0.2); return {prompt: B.R.prompt(), jack: B.C().jack.at}; });
        check('у колеса сказано про домкрат', /домкрат/i.test(w.prompt?.[0] ?? ''), w);
        await jack((what) => what === 'holds', 'up');
        await step('встать к колесу', (B) => { B.until(() => !B.g.pose, 4, 'the eyes rise', () => {}); const w = B.g.frame.toLocal(B.C().mend.at); return B.walk([w[0], w[1], w[2]], 1.5); });
      }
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
    await step('от колеса', (B) => { B.key('KeyC'); B.go(0.8); return {prompt: B.R.prompt(), jack: B.C()?.jack}; });
    await jack((what) => what === 'done', 'down');
  }
  if (from === 'mend') {
    const end = await page.evaluate(() => { const B = window.__bot; return {phase: B.C().phase, jack: B.C().jack.at, things: B.R.st.person.world?.filter((t) => t.kind === 'jack').length, reach: B.reach(), money: JSON.parse(B.M.core.state()).money_sum}; });
    check('колонна поехала, домкрат в ящике', end.phase === 'on' && end.jack === 'box' && !end.things, end); check('руки не длиннее рук (BODY-2)', end.reach.length === 0, end.reach); check('деньги сходятся', end.money === 0, end.money);
    return;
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
