// The way through the moon town on foot and by truck: the inn (or the gallery
// over the shaft, --from=gallery; or only the drive, --from=garage), its bridge, the drill hall, the lock, the
// landing field, the garage; the truck is rented at the desk there and goes
// over the gate into the second bay of the freight yard, out of it by the
// bay's own way, and home. Nothing but the body and the wheel moves anything.
//
// The points of the walk are TOWN and FIELD below; whoever leads people
// through the town (the stories' bots, the shuttle's passengers) takes them
// from here.
//
// Usage: node tools/route-town.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--from=gallery|garage]
import {pathToFileURL} from 'node:url';
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/** From the inn's room over its bridge to the gallery, metres of the inn. */
export const INN = [[1.9, 3.4], [1.9, 8]];
/** From the bridge of the inn on the gallery to the first steps on the field, [x, z] of the settlement. */
export const TOWN = [[-12, 354], [-1, 354], [0, 358], [0, 362.6], [-4.6, 364], [-4.6, 379.2], [1.4, 380], [1.4, 384], [0, 391], [0, 402], [0, 420], [-1.3, 422.6], [-1.3, 428], [1.4, 430.6], [1.4, 437], [0, 440], [0, 448.5]];
/** From there east of the pad, between the racks and the crates, round the end of the field's wall to the garage. */
export const FIELD = [[38, 449], [38, 495], [60, 500], [64, 540], [100, 566], [143.2, 572]];
/** From the second bay of the freight yard, between the two posts at the end of its island, back to the lock. */
export const YARD = [[-116.5, 590], [-116.5, 572], [-104, 570], [-60, 560], [-38, 527], [-37.9, 449], [0, 448.5]];

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runBot('route-town', async ({opt, log, check, shot, ev}) => {
    await ev(installStory);
    const start = await ev((from) => {
      const B = __bot;
      B.jump({gallery: 'moon-gallery', garage: 'look-garage-corner'}[from] ?? 'look-inn-common');
      B.wait(0.5);
      return {frame: B.g.frame.id, pos: B.g.body.pos.map((v) => +v.toFixed(2)), air: B.person().air_s ?? null};
    }, opt.from);
    log('the start', start);
    check('the start is in the right place', start.frame === ({gallery: 'settlement', garage: 'garage'}[opt.from] ?? 'hostel'), start);
    await shot('start');
    const way = [...(opt.from === 'gallery' ? [] : INN.map((at) => ({in: 'hostel', at}))), ...TOWN];
    if (opt.from !== 'garage') {
    const lock = await ev((way) => { const B = __bot, s = B.walk(way, {tol: 0.35, run: false}); return {s, frame: B.g.frame.id, pos: B.g.body.pos.map((v) => +v.toFixed(2)), air: B.person().air_s ?? null}; }, way);
    check(`from the ${opt.from === 'gallery' ? 'gallery' : 'inn over its bridge'} through the hall and the lock to the field`, Math.hypot(lock.pos[0] - TOWN.at(-1)[0], lock.pos[2] - TOWN.at(-1)[1]) < 1.2, lock);
    await shot('field');
    const garage = await ev((way) => { const B = __bot, s = B.walk([...way, {in: 'garage', at: [3.2, 14]}, {in: 'garage', at: [3.2, 4]}], {tol: 0.5}); return {s, frame: B.g.frame.id, pos: B.g.body.pos.map((v) => +v.toFixed(2))}; }, FIELD);
    check('over the field to the garage', garage.frame === 'garage', garage);
    await shot('garage');
    }
    const rent = await ev(() => {
      const B = __bot, w0 = B.R.wallet(), L = B.R.screens.byId.garage_desk.panel;
      B.walk([{in: 'garage', at: [9.4, 5]}, {in: 'garage', at: [12.6, -1.2]}], {tol: 0.25});
      // The water truck is far down the list of the desk: the wheel, then its button.
      const at = B.R.screens.pointAt('garage_desk', 640, 420);
      B.look(at);
      for (let i = 0; i < 12 && !L.hots.some((h) => h.id === 'rent:v_truck1' && h.y + h.h < 790); i++) { B.M.wheel(1); B.wait(0.2); }
      B.look(B.R.screens.pointOf('garage_desk', 'rent:v_truck1') ?? at);
      B.key('KeyE'); B.wait(0.4);
      return {paid: w0 - B.R.wallet(), rented: (B.R.st.vehicles ?? []).find((v) => v.id === 'v_truck1')?.rented ?? null};
    });
    check('the truck is rented at the desk', rent.rented && rent.paid > 0, rent);
    await ev(() => { __bot.walk([{in: 'garage', at: [9.4, 5]}, {in: 'garage', at: [3.2, 5]}], {tol: 0.4}); });
    const seat = await ev(() => { const B = __bot, said = B.enter('v_truck1'); B.wait(0.6); return {said, car: B.R.vehicles.riding?.id}; });
    check('at the wheel of the truck', seat.car === 'v_truck1', seat);
    const spotAt = `(place, id) => { const B = __bot, s = B.g.places[place].spots.find((q) => q.id === id), p = B.R.geo.xz(B.g.frames[place].toSys(s.pos)), c = B.R.geo.xz(B.car('v_truck1').pos); return Math.hypot(p[0] - c[0], p[1] - c[1]); }`;
    const dock = await ev((at) => { const B = __bot, s = B.drive({place: 'settlement', spot: 'dock_2'}); B.wait(1); return {s, off: +(0, eval)(at)('settlement', 'dock_2').toFixed(2), hull: +B.car('v_truck1').hull.toFixed(2), auto: B.R.vehicles.auto}; }, spotAt);
    check('the truck stands in the second bay', dock.off < 1.6, dock);
    check('nothing was hit on the way in', dock.hull > 0.99, dock);
    await shot('dock');
    // Who else is about the yard: a truck of the network in the way out would hold ours.
    const near = '() => { const B = __bot, f = B.g.frames.settlement, me = f.toLocal(B.car("v_truck1").pos); return B.R.vehicles.cars.filter((c) => c && !(c.flags & 512)).map((c) => { const p = f.toLocal(c.pos); return [c.id, ...p.map((v) => +v.toFixed(1)), +c.v.toFixed(1)]; }).filter((c) => Math.hypot(c[1] - me[0], c[3] - me[2]) < 80); }';
    log('about the yard', await ev((n) => (0, eval)(n)(), near));
    const out = await ev(([at, near]) => {
      const B = __bot, s = B.g.places.settlement.spots.find((q) => q.id === 'dock_2'), via = s.out.map((p) => B.R.geo.xz(B.g.frames.settlement.toSys([p[0], 0, p[1]])));
      let t = null, held = null;
      try { t = B.drive({place: 'garage', spot: 'park_2'}, {via, max: 240}); } catch (e) { held = {said: String(e?.message ?? e).slice(0, 300), near: (0, eval)(near)()}; }
      return {t, held, off: +(0, eval)(at)('garage', 'park_2').toFixed(2), hull: +B.car('v_truck1').hull.toFixed(2)};
    }, [spotAt, near]);
    check('out of the bay by its own way and home to the garage', out.off < 4, out);
    check('nothing was hit on the way back', out.hull > 0.99, out);
    await shot('home');
  });
}
