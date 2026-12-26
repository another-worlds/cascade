// Machines mended by hand (ADR 0097): what hangs on a vehicle under its own
// cover (diag/module.mjs), the diagnostic case that is carried to it
// (diag/kit.mjs); between the repairs it rides in the cab (cabin.mjs). The
// causes, the codes and the shares are the core's: crates/cascade-core/src/mvp/region/diag.rs.
import {createModules} from './diag/module.mjs';
import {createKits} from './diag/kit.mjs';
import {placeOn} from './nodes.mjs';

const CARS = {rover: 'Вездеход', truck: '«Вол»', apc: '«Рысь»', buggy: 'Багги'};
const WHAT = {cooler: 'охлаждение', battery: 'батарея', motor: 'блок тяги', computer: 'бортовой блок', steer: 'рулевой привод', wheel: 'мотор-колесо', gun: 'привод башни'};

export function createDiag(R) {
  const D = R.data.diag;
  if (!D || !R.data.forge?.nodes || !R.hands) return {};
  const E = createModules(R, (shape) => createKits(R, shape)), {ctx} = E;
  const inHand = () => ctx.held?.kind === D.kit.thing && !R.g.seated && !R.g.anim && !R.g.pose;
  /** Before a machine of a vehicle, `d` metres away. */
  function beside(car, part, d) {
    R.vehicles.fresh();
    const c = R.vehicles.byId(car), w = c?.m && placeOn(R.data.forge.nodes, c.kind, part, c.m.parts?.[part]?.node), F = R.g.frames.works;
    if (!w || !c.pos || !F) return null;
    const a = w.yaw * Math.PI / 180, l = F.toLocal(R.vehicles.toSys(c, w.p)), e = F.toLocal(R.vehicles.toSys(c, [w.p[0] - Math.sin(a) * d, w.p[1], w.p[2] - Math.cos(a) * d]));
    return {place: 'works', x: e[0], z: e[2], look: l};
  }
  /** Somebody else has the key E here: a door, a person, a desk. With the case in the hand one sees that as without it. */
  const elsewhere = () => R.parts.some((q) => q && ![R.diag, R.diag.last, R.hands, R.screens].includes(q) && q.prompt?.());
  return {
    engine: E, kits: E.kits,
    /** The hands are at work or at the case: E is ours, not the door's. */
    busy: () => { const f = R.hands.focus; return !!(E.look?.kit || E.knee.on || E.hold || E.act || f?.e?.kind === D.kit.thing); },
    step(dt) { E.step(dt); },
    press: (code) => E.press(code) || (!inHand() ? false : code === 'KeyF' ? E.setHere() : code === 'KeyR' ? E.tripod() : false),
    spotFor: (d, turn) => E.spotFor(d, turn), outline: (d) => E.outline(d),
    prompt: () => E.prompt() ?? (inHand() && (!R.hands.focus || R.hands.focus.kind === 'bed') && !elsewhere() ? [`Кейс диагноста · ${E.legs ? 'на штативе' : 'без штатива'}`, `F — поставить и раскрыть · R — ${E.legs ? 'убрать штатив' : 'на штатив'}`] : null),
    /** The dot is nearer to a machine than to this door. */
    nearer: (h) => !!E.look && !E.yields(h),
    /** A machine that is well and shut has E only when nobody else wants it: the last of the parts (index.mjs). */
    last: {press: (code) => E.press(code, true), prompt: () => E.prompt(true)},
    fact: (f) => E.fact(f),
    voices: (A, ear) => E.voices(A, ear),
    jumps: [
      {id: 'diag_drive', label: 'Вездеход: на приборах О-21, кейс между сиденьями', group: 'roads', scenario: 'diag', stage: 'drive', at: (r) => ({car: r.car, seat: 0})},
      // Every machine of every vehicle, broken, with the case unfolded beside it: `diag_rover_battery`, `diag_truck_wheel`…
      ...Object.entries(CARS).flatMap(([kind, name]) => Object.keys(D.codes).filter((id) => R.data.forge.nodes.places[kind]?.[id]).map((id) => (
        {id: `diag_${kind}_${id}`, label: `${name}: ${WHAT[id]}, код ${D.codes[id].code}`, group: 'roads', scenario: 'diag', stage: `${kind}_${id}`, at: (r) => beside(r.car, r.part, 1.45), after: () => R.refresh()}))),
    ],
  };
}
