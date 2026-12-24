// Machines mended by hand (ADR 0097): what hangs on a vehicle under its own
// cover (diag/module.mjs), the diagnostic case that is carried to it
// (diag/kit.mjs) and the box it rides in (diag/box.mjs). The causes, the codes
// and the shares are the core's: crates/cascade-core/src/mvp/region/diag.rs.
// Which machines are mended this way says `house` in the core's data; the
// others keep the tester on their side (forge/repair.mjs).
import {createModules} from './diag/module.mjs';
import {createKits} from './diag/kit.mjs';
import {createBoxes} from './diag/box.mjs';

export function createDiag(R) {
  const D = R.data.diag;
  if (!D || !R.data.forge?.nodes || !R.hands) return {};
  const E = createModules(R, (shape) => createKits(R, shape)), boxes = createBoxes(R), {ctx} = E;
  const inHand = () => ctx.held?.kind === D.kit.thing && !R.g.seated && !R.g.anim && !R.g.pose;
  /** Before a machine of a vehicle, `d` metres away. */
  function beside(car, part, d) {
    R.vehicles.fresh();
    const c = R.vehicles.byId(car), w = c && R.data.forge.nodes.places[c.kind]?.[part], F = R.g.frames.works;
    if (!w || !c.pos || !F) return null;
    const a = w.yaw * Math.PI / 180, l = F.toLocal(R.vehicles.toSys(c, w.p)), e = F.toLocal(R.vehicles.toSys(c, [w.p[0] - Math.sin(a) * d, w.p[1], w.p[2] - Math.cos(a) * d]));
    return {place: 'works', x: e[0], z: e[2], look: l};
  }
  return {
    engine: E, boxes, kits: E.kits,
    /** The hands are at a machine, at the case or at its box: E is ours there, not the door's. */
    busy: () => { const f = R.hands.focus; return !!(E.look || E.knee.on || E.hold || E.act || f?.kind === 'diagbox' || f?.e?.kind === D.kit.thing); },
    step(dt) { E.step(dt); boxes.step(dt); },
    press: (code) => E.press(code) || (code === 'KeyF' && inHand() ? E.setHere() : false),
    prompt: () => E.prompt() ?? (inHand() && !R.hands.focus ? ['Кейс диагноста', 'F — поставить и раскрыть'] : null),
    fact: (f) => E.fact(f),
    voices: (A, ear) => E.voices(A, ear),
    jumps: [
      {id: 'diag_drive', label: 'Вездеход: на приборах О-21, кейс в ящике слева', group: 'roads', scenario: 'diag', stage: 'rover_cooler', at: (r) => ({car: r.car, seat: 0})},
      {id: 'diag_kit', label: 'Вездеход: кейс раскрыт у охлаждения', group: 'roads', scenario: 'diag', stage: 'rover_cooler_kit', at: (r) => beside(r.car, r.part, 1.45), after: () => R.refresh()},
    ],
  };
}
