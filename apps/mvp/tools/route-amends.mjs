// The way back to a good name (region/law/amends.rs) by a player's own hands:
//   garage  the desk of the garage refuses a rover and names the way back
//   board   at the farm's board: «Отработать», the wristband leads to the work,
//           six trays are planted, the wage goes to those who were wronged,
//           the record is closed, the garage lends again
//   desk    at the law's desk: the fine of «Перевал» worked off by a sorting
//           shift, what is over stays with the player
//   wrist   on the wristband: what is shut and why, the agreement, given up
//           again; and that who is looked for signs in person
//
// Usage: node tools/route-amends.mjs BUILD_DIR OUT_DIR [--only=board] [--shots=0] [--node]
// Out: OUT_DIR/route-amends.json and pictures; exit code 1 when a check fails.
import {runBot} from './region-bot.mjs';
import {installLabour} from './labour-kit.mjs';

runBot('route-amends', async ({opt, log, check, shot, ev}) => {
  const on = (n) => !opt.only || opt.only.split(',').includes(n);
  await ev(installLabour);
  await ev(() => {
    const B = window.__bot, {M, R, g} = B;
    B.law = () => { R.refresh(); return R.st.law; };
    B.lines = () => { R.game?.updateDevices?.(0, true); return g.toast && g.t < g.toast.until ? [g.toast.a, g.toast.b] : R.prompt(); };
    /** At a terminal as a person stands at it: a step before it, the eyes on it. */
    B.at = (place, id) => { const t = R.screens.byId[id]; B.labour.put(place, t.center[0] + t.n[0] * 1.35, t.center[2] + t.n[2] * 1.35, t.center, t.pos[1] - 1.45); };
    B.reason = () => R.log.at(-1)?.reason ?? null;
    B.task = () => B.g.devices.wrist.state.tasks().find((x) => x.id === 'amends:kupol') ?? null;
    /** The wristband on a page, as Tab and its number do it. */
    B.band = (n) => { const w = g.devices.wrist; if (!w.open) B.key('Tab'); M.advance(0.6); B.key(`Digit${n}`); M.advance(0.6); return w; };
    B.bandOff = () => { if (g.devices.wrist.open) B.key('Tab'); M.advance(0.5); };
    /** One tray at the planting post, from the cart to the rack. */
    B.tray = () => {
      const W = R.labour.planter, at = (id) => { const q = W.point(id); if (!q) throw new Error(`nothing for ${id} at the post: ${JSON.stringify(M.visorLines())}`); B.look(q); };
      B.walk([[7.9, -18.95]], {tol: 0.25});
      at('cart'); B.key('KeyE'); M.advance(1.6);
      at('bench'); B.key('KeyE'); M.advance(1.6); R.refresh();
      const [lo, hi] = R.data.labour.plant.good, t0 = g.t;
      at('valve'); M.input({KeyE: true});
      while (W.X.ml < (lo + hi) / 2 - 60 && g.t - t0 < 8) M.advance(0.05);
      M.input({KeyE: false}); M.advance(1); R.refresh();
      at('lift'); B.key('KeyE'); M.advance(1.6);
      // Before the free cell of the rack that comes next.
      const c = B.g.frame.toLocal(W.point('rack'));
      B.walk([[Math.min(c[0], 12.2), -18.9]], {tol: 0.25});
      at('rack'); B.key('KeyE'); M.advance(1.6); R.refresh();
      return R.st.labour.jobs.find((j) => j.id === 'farm_trays')?.have ?? null;
    };
  });
  const rent = () => ev(() => {
    const B = window.__bot, {M, R} = B;
    B.at('garage', 'garage_desk');
    const id = R.st.vehicles.find((v) => v.owner === 'garage' && !v.rented && v.kind === 'rover').id, w0 = R.wallet();
    const p = R.screens.pointOf('garage_desk', `rent:${id}`);
    if (!p) throw new Error(`no rover on the desk: ${R.screens.buttons('garage_desk')}`);
    B.look(p); B.key('KeyE'); M.advance(0.4); R.refresh();
    const mine = !!R.st.vehicles.find((v) => v.id === id).rented, why = mine ? null : B.reason();
    if (mine) { B.look(R.screens.pointOf('garage_desk', `rent:${id}`)); B.key('KeyE'); M.advance(0.4); }
    return {mine, why, paid: w0 - R.wallet()};
  });

  if (on('garage') || on('board')) {
    const s = await ev(() => { const B = window.__bot, r = B.jump('law-amends'), l = B.law(); return {frame: B.g.frame.id, r: r?.result, rep: l.rep.kupol, way: l.way.kupol, crimes: l.crimes.map((c) => [c.kind, c.fine, c.status]), wallet: B.R.wallet()}; });
    log('at the board of «Оранжереи» with a theft on record', s);
    check('the law says what is shut and what opens it', s.way?.shut?.length > 0 && /кр деньгами или \d+ кр работой/.test(s.way.back), s.way);
    const no = await rent();
    log('at the garage', no);
    check('the garage refuses and names the way back in one short line', !no.mine && /доск/.test(no.why ?? '') && no.why.length <= 64, no);
    await shot('garage-refuses');
  }

  if (on('board')) {
    const a = await ev(() => {
      const B = window.__bot, {M, R} = B;
      B.at('farm', 'farm_jobs'); M.advance(0.3);
      const list = R.screens.buttons('farm_jobs'), w0 = R.wallet();
      return {list, w0};
    });
    log('the board', a);
    check('the board offers work instead of the fine, and it is open already', a.list.some((x) => x.startsWith('Отработать: Отработать штраф')), a.list);
    await shot('board-offer');
    const b = await ev(() => {
      const B = window.__bot, {M, R} = B;
      B.labour.button('farm_jobs', 'Отработать: Отработать штраф'); M.advance(0.3);
      const l = B.law(), said = B.lines();
      return {on: Object.keys(l.amends), work: l.crimes[0].work, due: l.crimes[0].due_t, level: l.level, said, wallet: R.wallet()};
    });
    log('signed', b);
    check('signed at the board: the register waits, nothing is paid yet', b.on[0] === 'kupol' && b.work && b.due === null && b.level === 0 && b.wallet === a.w0, b);
    await shot('board-signed');
    const c = await ev(() => {
      const B = window.__bot;
      B.band(2);
      const t = B.task(), on = B.g.devices.wrist.state.trackedTask();
      return {task: t ? {title: t.title, steps: t.steps.map((s) => s.text), to: t.target?.name ?? t.target?.id ?? null} : null, tracked: on?.id ?? null};
    });
    log('the wristband', c);
    check('the wristband has the agreement as a task that leads to work', !!c.task && /Взять работу|Сделать/.test(c.task.steps[0]) && !!c.task.to && c.tracked === 'amends:kupol', c);
    await shot('band-task');
    const d = await ev(() => {
      const B = window.__bot, {M, R} = B;
      B.bandOff();
      B.at('farm', 'farm_jobs'); M.advance(0.3);
      B.labour.button('farm_jobs', 'Шесть кассет рассады'); B.labour.button('farm_jobs', 'Взять: Шесть кассет рассады');
      const job = B.labour.norm('farm_trays').status, have = [];
      B.labour.put('farm', 7.9, -18.95, [8.7, 1.5, -20.7]);
      const t0 = B.g.t;
      for (let i = 0; i < 6; i++) have.push(B.tray());
      M.advance(0.6);
      const l = B.law();
      return {job, have, s: Math.round(B.g.t - t0), said: B.lines(), crimes: l.crimes.map((x) => [x.kind, x.fine, x.status]), rep: l.rep.kupol, on: Object.keys(l.amends), way: l.way.kupol, wallet: R.wallet(), fine: l.fine};
    });
    log('six trays', d);
    check('the norm is done by hand', d.job === 'active' && d.have.slice(0, 5).join() === '1,2,3,4,5', d.have);
    // Six trays pay 3 each and the norm 24: 24 of the 42 close the fine of 48.
    check('24 credits of wages closed the fine of 48, the rest is in the pocket', d.crimes[0][2] === 'worked' && d.fine === 0 && d.wallet === a.w0 + 18 && !d.on.length, d);
    check('the lost trust came back, nothing is shut any more', d.rep >= -50 && d.way === null, d);
    await shot('done');
    const yes = await rent();
    log('at the garage again', yes);
    check('the garage lends again', yes.mine, yes);
  }

  if (on('desk')) {
    const a = await ev(() => {
      const B = window.__bot, {M, R} = B, r = B.jump('law-records'), id = r.result.terminal, l = B.law(), c = l.crimes.find((x) => x.org === 'pereval');
      M.advance(0.4);
      return {id, record: c.id, fine: c.fine, buttons: R.screens.buttons(id), rep: l.rep.pereval, w0: R.wallet()};
    });
    log('at the law\'s desk', a);
    await shot('desk');
    const b = await ev(({id, record}) => {
      const B = window.__bot, {M, R} = B;
      B.look(R.screens.pointOf(id, `work:${record}`)); B.key('KeyE'); M.advance(0.4);
      const l = B.law();
      return {on: Object.keys(l.amends), crimes: l.crimes.map((x) => [x.org, x.work, x.status]), said: B.lines()};
    }, a);
    log('signed at the desk', b);
    check('only the one who was wronged takes the work', b.on.join() === 'pereval' && b.crimes.every(([o, w]) => w === (o === 'pereval')), b);
    await shot('desk-signed');
    await ev(({id}) => { const B = window.__bot, {M, R} = B; B.look(R.screens.pointOf(id, 'tab:rep')); B.key('KeyE'); M.advance(0.6); }, a);
    await shot('desk-orgs');
    const c = await ev(() => {
      const B = window.__bot, {M, R} = B;
      B.jump('sorter-done'); // the shift is worked (route-shift.mjs works one), its pay waits
      const due = R.st.shift.line.due, w0 = R.wallet(), story = R.st.story?.list?.find((s) => s.id === 'shift')?.reward?.credits ?? 0;
      const still = Object.keys(B.law().amends);
      B.at('hub', 'hub_jobs'); M.advance(0.3);
      const list = R.screens.buttons('hub_jobs'), row = list.find((x) => /Расчёт|Получить/.test(x));
      if (row && !row.startsWith('Получить')) B.labour.button('hub_jobs', row);
      B.labour.button('hub_jobs', 'Получить'); M.advance(0.6);
      const l = B.law();
      return {still, due, story, got: R.wallet() - w0, crimes: l.crimes.map((x) => [x.org, x.fine, x.status]), on: Object.keys(l.amends), rep: l.rep.pereval, said: B.lines()};
    });
    log('paid for the shift', c);
    check('the shift closed the fine of «Перевал», the rest of the pay is the player\'s', c.crimes.some(([o, f, s]) => o === 'pereval' && f === 0 && s === 'worked') && !c.on.length && c.got === c.due - Math.ceil(a.fine / 2) + c.story, {...c, fine: a.fine});
    check('the other fine still waits for its own', c.crimes.some(([o, f, s]) => o === 'kupol' && f > 0 && s === 'open'), c.crimes);
  }

  if (on('wrist')) {
    const a = await ev(() => {
      const B = window.__bot, {M, R} = B;
      B.jump('law-records');
      const w = B.band(7);
      return {found: ['law:work', 'org:kupol', 'org:pereval'].map((x) => !!w.find(x)), open: w.open};
    });
    log('the page «Допуск»', a);
    check('the wristband has the button', a.open && a.found.every(Boolean), a);
    await shot('band-law');
    const b = await ev(() => {
      const B = window.__bot, {M} = B, w = B.g.devices.wrist;
      w.click('law:work'); M.advance(0.4);
      return {sign: !!w.find('law:amends')};
    });
    await shot('band-org');
    const c = await ev(() => {
      const B = window.__bot, {M} = B, w = B.g.devices.wrist;
      w.click('law:amends'); M.advance(0.5);
      const l = B.law();
      return {on: Object.keys(l.amends), left: Object.values(l.amends).map((x) => x.left)};
    });
    log('signed on the wristband', {...b, ...c});
    check('small guilt is signed on the wristband', b.sign && c.on.length === 1 && c.left[0] > 0, c);
    await shot('band-signed');
    const d = await ev(() => {
      const B = window.__bot, {M} = B, w = B.g.devices.wrist;
      w.click('law:amends'); M.advance(0.5);
      const l = B.law(), t = B.g.t;
      B.bandOff();
      return {on: Object.keys(l.amends), due: l.crimes.filter((x) => x.status === 'open').map((x) => Math.round((x.due_t ?? 0) - t))};
    });
    log('given up again', d);
    check('given up: the fines are due as before', !d.on.length && d.due.length === 2 && d.due.every((s) => s > 100), d);
    const e = await ev(() => {
      const B = window.__bot, {M, R} = B;
      B.jump('law-arrest'); M.advance(0.5);
      const l = B.law(), r = R.act('law_amends', {org: l.crimes[0].org, wrist: true}, null, 0, {quiet: true});
      return {level: l.level, ok: r.ok, reason: r.reason};
    });
    check('who is looked for signs in person', e.level >= 2 && !e.ok && /лично|патруль/.test(e.reason ?? ''), e);
  }
});
