// The way through the moon town on foot and by truck: the inn's door (or the
// gallery over the shaft, --from=gallery), the drill hall, the lock, the
// landing field, the garage; then the water truck from the garage over the
// gate into the second bay of the freight yard, out of it by its own way, and
// home. Nothing but the body's feet and the truck's wheel moves anything.
//
// The points of the walk are TOWN and FIELD below; whoever leads people
// through the town (the stories' bots, the shuttle's passengers) takes them
// from here.
//
// Usage: node tools/route-town.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--from=inn|gallery]
import {pathToFileURL} from 'node:url';
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/** From the bridge of the inn on the gallery to the first steps on the field, [x, z] of the settlement. */
export const TOWN = [[-12, 354], [-1, 354], [0, 358], [0, 362.6], [-4.6, 364], [-4.6, 379.2], [1.4, 380], [1.4, 384], [0, 391], [0, 402], [0, 420], [-1.3, 422.6], [-1.3, 428], [1.4, 430.6], [1.4, 437], [0, 440], [0, 445]];
/** From there east of the pad, between the racks and the crates, round the end of the field's wall to the garage. */
export const FIELD = [[38, 446], [38, 495], [60, 500], [64, 540], [100, 566], [143.2, 572]];
/** From the second bay of the freight yard back to the lock. */
export const YARD = [[-116.2, 590], [-116.2, 572], [-104, 570], [-60, 560], [-38, 527], [-37.9, 446], [0, 445]];

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runBot('route-town', async ({opt, log, check, shot, ev}) => {
    await ev(installStory);
    const start = await ev((from) => {
      const B = __bot, door = from !== 'gallery' && B.R.spot('hostel', 'hostel_door');
      B.jump('moon-gallery');
      if (door) { const h = B.g.places.hostel.spots.find((s) => s.kind === 'door' && s.outer) ?? door.spot; void h; B.jump('inn-front'); }
      B.wait(0.5);
      return {frame: B.g.frame.id, pos: B.g.body.pos.map((v) => +v.toFixed(2)), air: B.person().air_s ?? null};
    }, opt.from ?? 'gallery');
    log('the start', start);
    await shot('start');
    const lock = await ev((way) => { const B = __bot, s = B.walk(way, {tol: 0.35, run: false}); return {s, frame: B.g.frame.id, pos: B.g.body.pos.map((v) => +v.toFixed(2))}; }, TOWN);
    check('from the gallery through the hall and the lock to the field', Math.hypot(lock.pos[0], lock.pos[2] - 445) < 1.2, lock);
    await shot('field');
    const garage = await ev((way) => { const B = __bot, s = B.walk([...way, {in: 'garage', at: [3.2, 14]}, {in: 'garage', at: [3.2, 4]}], {tol: 0.5}); return {s, frame: B.g.frame.id, pos: B.g.body.pos.map((v) => +v.toFixed(2))}; }, FIELD);
    check('over the field to the garage', garage.frame === 'garage', garage);
    await shot('garage');
    const seat = await ev(() => { const B = __bot, said = B.enter('v_truck1'); B.wait(0.6); return {said, car: B.R.vehicles.riding?.id}; });
    check('at the wheel of the truck', seat.car === 'v_truck1', seat);
    const spotAt = `(place, id) => { const B = __bot, s = B.g.places[place].spots.find((q) => q.id === id), p = B.R.geo.xz(B.g.frames[place].toSys(s.pos)), c = B.R.geo.xz(B.car('v_truck1').pos); return Math.hypot(p[0] - c[0], p[1] - c[1]); }`;
    const dock = await ev((at) => { const B = __bot, s = B.drive({place: 'settlement', spot: 'dock_2'}); B.wait(1); return {s, off: +(0, eval)(at)('settlement', 'dock_2').toFixed(2), hull: +B.car('v_truck1').hull.toFixed(2), auto: B.R.vehicles.auto}; }, spotAt);
    check('the truck stands in the second bay', dock.off < 1.6, dock);
    check('nothing was hit on the way in', dock.hull > 0.99, dock);
    await shot('dock');
    const out = await ev((at) => {
      const B = __bot, s = B.g.places.settlement.spots.find((q) => q.id === 'dock_2'), via = s.out.map((p) => B.R.geo.xz(B.g.frames.settlement.toSys([p[0], 0, p[1]])));
      const t = B.drive({place: 'garage', spot: 'park_2'}, {via});
      return {t, off: +(0, eval)(at)('garage', 'park_2').toFixed(2), hull: +B.car('v_truck1').hull.toFixed(2)};
    }, spotAt);
    check('out of the bay by its own way and home to the garage', out.off < 4, out);
    check('nothing was hit on the way back', out.hull > 0.99, out);
    await shot('home');
  });
}
