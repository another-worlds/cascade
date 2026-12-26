// The ore road by truck and the quarry of «Рудный-7» on foot: from the garage
// to the end of the road, into the first bay, on foot to everything that is
// used there and to the gate of the machine's yard, out by the bay's own way
// to the smelter, back into the second bay and out onto the road again.
// Nothing but the body and the wheel moves anything.
//
// The points of the walk are WALK below: whoever leads people through the
// outpost (the stories' bots) takes them from here.
//
// Usage: node tools/route-ore.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--short]
//   --short: the first bay and the walk only
import {pathToFileURL} from 'node:url';
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/** Metres of the outpost, [name, x, z]: the desk of the first bay, the scales, a vein, the drills, the corner of the works, the yard's gate, the pad. */
export const WALK = [
  ['the desk of the loader', 57.3, 64.6], ['the scales', 78.8, 51], ['a vein', 76.6, 64], ['the drills', 76.1, 72.25],
  ['the cars by the road', 63.4, 30.4], ['the corner of the works', 41, 37.6], ['the gate of the yard', 1.1, 43], ['the pad', 0, 58],
];

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runBot('route-ore', async ({opt, log, check, shot, ev}) => {
    await ev(installStory);
    const seat = await ev(() => { const B = __bot; B.jump('car-truck'); B.wait(0.5); return {car: B.R.vehicles.riding?.id, seat: B.R.vehicles.riding?.seat}; });
    check('at the wheel of the truck', seat.car === 'v_truck1' && seat.seat === 0, seat);
    /** Drive into a bay (or to a point) and watch the hull and the way. */
    const drive = (to, from) => ev(([to, from]) => {
      const B = __bot, c = B.car('v_truck1'), at = (place, id) => { const s = B.g.places[place].spots.find((q) => q.id === id); return B.R.geo.xz(B.g.frames[place].toSys(s.pos)); };
      const via = from && B.g.places[from.place].spots.find((q) => q.id === from.spot).out.map((p) => B.R.geo.xz(B.g.frames[from.place].toSys([p[0], 0, p[1]])));
      const hits = []; let hull = c.hull, said = null;
      const t0 = B.g.t;
      B.R.vehicles.autoTo(to, {speed: 19, via});
      try {
        B.until(() => {
          if (c.hull < hull - 1e-4) { const f = B.g.frames.outpost, p = f.toLocal(c.pos); hits.push({t: +(B.g.t - t0).toFixed(0), outpost: [+p[0].toFixed(1), +p[2].toFixed(1)], v: +c.v.toFixed(1), hull: +c.hull.toFixed(3)}); hull = c.hull; }
          return B.R.vehicles.auto?.done;
        }, 900, `the way to ${JSON.stringify(to)}`);
      } catch (e) { said = String(e?.message ?? e).slice(0, 300); }
      B.wait(0.6);
      const goal = to.spot ? at(to.place, to.spot) : [to.x, to.z], p = B.R.geo.xz(c.pos), dock = to.spot && B.g.places[to.place].spots.find((q) => q.id === to.spot);
      return {s: +(B.g.t - t0).toFixed(0), off: +Math.hypot(goal[0] - p[0], goal[1] - p[1]).toFixed(2), in_place: dock ? B.g.frames[to.place].toLocal(c.pos).map((v) => +v.toFixed(2)) : null, hits, said};
    }, [to, from]);
    /** Blows within the yard of the outpost; shots on the road are another matter. */
    const inYard = (r) => r.hits.filter((h) => Math.abs(h.outpost[0]) < 130 && Math.abs(h.outpost[1]) < 130);
    // The core serves a vehicle within 2.6 m of a dock's middle (net/trade.rs, IN_DOCK).
    const IN = 2.6;
    const one = await drive({place: 'outpost', spot: 'dock_1'});
    log('from the garage to the quarry', one);
    check('the truck stands in the first bay', one.off < IN, one);
    check('it touched nothing in the yard', !inYard(one).length, one.hits);
    await shot('bay-1');
    await ev(() => { __bot.leave(); });
    for (const [name, x, z] of WALK) {
      const r = await ev(([x, z]) => {
        const B = __bot;
        let s = null, said = null;
        try { s = B.goTo([x, z], {near: 0.5, margin: 24}); } catch (e) { said = String(e?.message ?? e).slice(0, 260); }
        return {s, said, frame: B.g.frame.id, at: [B.g.body.pos[0], B.g.body.pos[2]].map((v) => +v.toFixed(1)), health: B.G.S?.health ?? null};
      }, [x, z]);
      check(`on foot to ${name}`, r.frame === 'outpost' && Math.hypot(r.at[0] - x, r.at[1] - z) < 1.2, r);
      if (/scales|yard/.test(name)) await shot(name.replace(/ /g, '-'));
    }
    if (opt.short) return;
    // Back to the truck: its door is on the side of the desk.
    for (const at of [[41, 37.6], [63.4, 30.4], [57.6, 58]]) await ev((q) => { __bot.goTo(q, {near: 0.6, margin: 24}); }, at);
    await ev(() => { __bot.enter('v_truck1'); });
    const away = await drive({place: 'smelter', spot: 'dock_1'}, {place: 'outpost', spot: 'dock_1'});
    log('out of the first bay to the smelter', away);
    check('out of the first bay by its own way, nothing touched', !inYard(away).length && away.off < IN, away);
    const two = await drive({place: 'outpost', spot: 'dock_2'}, {place: 'smelter', spot: 'dock_1'});
    log('back to the quarry', two);
    check('the truck stands in the second bay', two.off < IN, two);
    check('it touched nothing on its way there', !inYard(two).length, two.hits);
    await shot('bay-2');
    const last = await drive({x: -2500, z: 5600}, {place: 'outpost', spot: 'dock_2'});
    log('out of the second bay onto the road', last);
    check('out of the second bay by its own way, nothing touched', !inYard(last).length && last.off < 4, last);
  });
}
