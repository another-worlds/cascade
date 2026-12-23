// The bot of the trade (the district's network, region/net.mjs), by the eyes,
// E and the wheel:
//
//   trade  the drivers' exchange of «Перевал» → the batch that brings most, by
//          the screen's own words → the loader puts it into the truck in the
//          dock → on foot to the cab, the road, a dock at the buyer → on foot
//          to its market → everything sold, more money than before
//   water  the council's tanker under the filler of «Ледник» → E at the panel,
//          six tanks → the road home → the freight yard of «Купол» drinks them
//          → the taps run
//
// Usage: node tools/route-trade.mjs BUILD_DIR OUT_DIR [--shots=0] [--only=trade|water]
import {runBot} from './region-bot.mjs';

await runBot('route-trade', async ({opt, log, check, shot, ev}) => {
  await ev(() => {
    const B = __bot, {M, R, g} = B;
    const need = (ok, why) => { if (!ok) throw new Error(why); };
    Object.assign(B, {
      need,
      net: () => R.st.net,
      car: (id) => R.st.vehicles.find((v) => v.id === id),
      crates: (id) => B.car(id).cells.filter(Boolean).length,
      /** Look at a button of a terminal and press E. */
      button: (term, name) => {
        const p = R.screens.pointOf(term, name);
        need(p, `${term}: no button ${name}, there are ${R.screens.buttons(term)}`);
        B.look(p); B.key('KeyE');
      },
      /** Wait until `ok()`, at most `s` seconds. */
      until: (ok, s, what) => { for (let t = 0; t < s; t += 0.5) { if (ok()) return t; M.advance(0.5); } need(false, `${what}: not in ${s} s`); return s; },
      /** The driver's way out of a dock, district points. */
      out: (place, spot) => (R.spot(place, spot).spot.out ?? []).map((p) => R.geo.xz(g.frames[place].toSys([p[0], 0, p[1]]))),
      drive: (target, o, s = 900) => {
        need(R.vehicles.autoTo(target, o), 'nobody at the wheel');
        const len = R.vehicles.auto.len;
        let t = 0, off = 0, top = 0;
        for (; t < s && !R.vehicles.auto.done; t += 1) { M.advance(1, {render: false}); off = Math.max(off, R.vehicles.auto.off); top = Math.max(top, R.vehicles.auto.v); }
        const a = R.vehicles.auto;
        need(a.done, `the way is not over in ${s} s: ${a.left.toFixed(0)} m of ${len.toFixed(0)} left`);
        R.vehicles.autoStop();
        return {km: +(len / 1000).toFixed(2), s: t, off: +off.toFixed(2), top: +top.toFixed(1), stuck: a.stuck};
      },
      /** Out of the cab, or into it, by the door. */
      leave: () => { B.key('KeyY'); B.until(() => !R.vehicles.riding && !g.anim, 8, 'leaving the cab'); },
      board: (id) => {
        const c = R.vehicles.byId(id), h = R.vehicles.handle(c, 0);
        B.look(R.vehicles.toSys(id, h)); B.key('KeyE');
        B.until(() => R.vehicles.riding?.id === id && !g.anim, 8, 'getting into the cab');
      },
      /** A point beside the driver's door, in the metres of the place. */
      door: (id, d = 1.1) => { const c = R.vehicles.byId(id), h = R.vehicles.handle(c, 0), p = g.frame.toLocal(R.vehicles.toSys(id, [h[0] + Math.sign(h[0]) * d, 0, h[2]])); return [p[0], p[2]]; },
    });
  });

  if (!opt.only || opt.only === 'trade') {
    const start = await ev(() => {
      const B = __bot, {M, R} = B;
      B.jump('net-market'); M.advance(1);
      const h = B.net().here;
      const best = Object.entries(h.offers).map(([good, o]) => ({good, ...(o.to[0] ?? {gain: 0})})).filter((x) => x.gain > 0).sort((a, b) => b.gain - a.gain)[0];
      return {wallet: R.wallet(), best, free: h.free, dock: h.dock, car: h.car};
    });
    log('at the drivers\' exchange', start);
    check('the exchange names a run that pays', start.best?.gain > 0 && start.free === 6, start);
    const term = 'hub_market_2', id = start.car;
    await ev(([t, good]) => __bot.button(t, `good:${good}`), [term, start.best.good]);
    await shot('market');
    const bought = await ev(([t, n]) => {
      const B = __bot, {R} = B, w = R.wallet();
      for (const k of [6, 3, 1]) while (n >= k) { B.button(t, `buy${k}`); n -= k; }
      return {paid: w - R.wallet(), ops: B.net().ops.map((o) => [o.from, o.to, o.good, o.left])};
    }, [term, start.best.n]);
    log('bought', bought);
    check('the crates are paid', bought.paid > 0, bought);
    const loaded = await ev(([i, n]) => { const B = __bot, s = B.until(() => B.crates(i) >= n && !B.net().ops.length, 90, 'loading'); return {s, crates: B.crates(i)}; }, [id, start.best.n]);
    log('the loader has done', loaded);
    check('every crate stands in the truck', loaded.crates === start.best.n, loaded);
    const inCab = await ev((i) => { const B = __bot; const d = B.door(i); B.walk([[-50, 2], [-37, 14], [-29, 18.6], d], {max: 120}); B.board(i); return {riding: B.R.vehicles.riding.id, seat: B.R.vehicles.riding.seat}; }, id);
    log('in the cab', inCab);
    await shot('cab');
    const way = await ev(([dock, node]) => { const B = __bot; return B.drive({place: node, spot: 'dock_1'}, {via: B.out('hub', dock)}); }, [start.dock, start.best.node]);
    log('the road', way);
    await shot('arrived');
    const sold = await ev(([node, good]) => {
      const B = __bot, {M, R} = B;
      M.advance(1);
      const h = B.net().here;
      B.need(h?.node === node && h.dock === 'dock_1', `not in the dock of ${node}: ${JSON.stringify({n: h?.node, d: h?.dock})}`);
      B.leave();
      const t = R.places[node].terminals.find((x) => x.kind === 'market'), f = g_(node);
      const yaw = t.yaw ?? 0; void yaw;
      const n = t.normal ?? [0, 0, 1], at = [t.pos[0] + n[0] * 1.5, t.pos[2] + n[2] * 1.5];
      const p = B.g.frame.toLocal(f.toSys([at[0], t.pos[1], at[1]]));
      B.walk([[p[0], p[2]]], {max: 120});
      const w = R.wallet();
      B.button(t.id, `good:${good}`);
      B.button(t.id, B.net().here.mine[good] > 1 ? 'sellall' : 'sell1');
      const s = B.until(() => !B.net().ops.length, 60, 'unloading');
      M.advance(0.5);
      return {term: t.id, s, income: R.wallet() - w, left: B.net().here.mine[good] ?? 0, wallet: R.wallet()};
      function g_(place) { return B.g.frames[place]; }
    }, [start.best.node, start.best.good]);
    log('sold', sold);
    await shot('sold');
    check('all is sold', sold.left === 0 && sold.income > 0, sold);
    check('the run has paid', sold.wallet > start.wallet, {before: start.wallet, after: sold.wallet, promised: start.best.gain});
  }

  if (!opt.only || opt.only === 'water') {
    const fill = await ev(() => {
      const B = __bot, {M, R} = B;
      B.jump('net-filler'); M.advance(1);
      const before = B.crates('v_truck1'), p = R.net.loaders.panels.find((x) => x.place === 'icework' && x.dock === 'dock_1');
      B.look(p.sys);
      const said = M.visorLines();
      B.key('KeyE');
      B.until(() => B.net().ops.length, 3, `the filler starts, the visor said ${said}`);
      const s = B.until(() => B.crates('v_truck1') >= 6 && !B.net().ops.length, 90, 'filling');
      M.advance(0.5);
      const story = R.st.story.list.find((x) => x.id === 'water');
      return {before, said, s, tanks: B.crates('v_truck1'), after: M.visorLines(), steps: story.steps.map((x) => [x.text, x.done])};
    });
    log('the tanker is full', fill);
    check('six tanks of water, by the player\'s hand on the panel', fill.before === 0 && fill.tanks === 6, fill);
    await shot('filler');
    await ev(() => { const B = __bot; B.walk([B.door('v_truck1')], {max: 60}); B.board('v_truck1'); });
    const way = await ev(() => { const B = __bot, dock = B.net().here?.dock ?? 'dock_1'; return B.drive({place: 'settlement', spot: 'dock_2'}, {via: B.out('icework', dock)}); });
    log('the road home', way);
    const home = await ev(() => {
      const B = __bot, {M, R} = B, n = () => B.net().nodes.settlement, was = n().stock.water;
      const s = B.until(() => B.crates('v_truck1') === 0 && !B.net().ops.length, 90, 'the settlement drinks');
      M.advance(1);
      return {s, was, now: n().stock.water, cap: n().cap.water, council: B.net().council, story: R.st.story.list.find((x) => x.id === 'water').steps.map((x) => [x.text, x.done])};
    });
    log('the water is home', home);
    await shot('home');
    check('the taps have water', home.now / home.cap >= 0.15 && home.now >= home.was + 5, home);
  }
});
