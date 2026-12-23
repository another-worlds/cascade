// What the cockpit warns about, by priority: one warning at a time in the
// eyes, one voice at a time in the ears. The panel is dark while all is well.
// Red — act now; amber — know it. A line blinks ten seconds, then stands.
// What stays broken until the port (OLD) is said for eight seconds; then it
// is a quiet line, and what is new comes before it.
import {MODE} from '../game/frames.mjs';
import {SIDES} from './near.mjs';

const OLD = new Set(['power', 'hull', 'shield', 'fuel', 'boost']);
/** The lift of a whole ship, m/s² (flight.rs, A_SIDE). */
const LIFT = 14.7;

export function createAlerts({W, game, C}) {
  const g = game.g;
  const since = new Map(); // id → page time it came
  /** `red`: act now; `standing`: something red is still broken. */
  const A = {list: [], top: null, red: false, standing: false, log: []};
  let voiceAt = -9, clock = 0;

  /** Every condition now: [id, text, level 2 red / 1 amber, cause for the diagnostics]. */
  function now() {
    const S = game.ship, Y = W.st.systems, at = W.st.atc, t = S.t, out = [];
    if (!g.seated || !Y || !C.live) return out;
    const fly = S.mode === MODE.flight || S.mode === MODE.spool || S.mode === MODE.calib;
    const add = (id, text, level) => out.push({id, text, level});
    const F = C.flight;
    if (fly && F.height != null) {
      // By the way the ship needs to stop with all its lift: «down» itself is
      // planned with half of it (flight.rs, sink_cap) and never rings.
      const sink = -F.vs, h = Math.max(0, S.clear), stop = sink * sink / (2 * LIFT * Math.max(0.1, Y.gain?.total ?? 1));
      if (sink > 12 && h < 2500 && h < stop + sink * 0.7) add('pull', 'ТЯНИ ВВЕРХ', 2);
      else if (h < 60 && sink > 4 && h < stop * 1.5 + sink * 0.35) add('sink', `СНИЖЕНИЕ ${sink.toFixed(0)} М/С`, 1);
      if (h < 30 && S.speed < 30 && sink > 0.4 && g.gearTarget < 0.5) add('gear', 'ШАССИ УБРАНО', 2);
      if (h < 25 && g.gearTarget > 0.5 && F.tilt > 15) add('tilt', `НАКЛОН ${F.tilt.toFixed(0)}°`, 1);
    }
    if (S.mode === MODE.flight) {
      // A solid on this line that the ship no longer stops before: the pilot flies decoupled, or came too fast.
      if (S.strikeT >= 0 && S.strikeT < 6 && !out.some((x) => x.id === 'pull')) add('strike', `ПРЕГРАДА · ${Math.max(1, Math.ceil(S.strikeT))} С`, S.strikeT < 3 ? 2 : 1);
      // What holds the ship, and the way out in keys.
      const way = S.wedged || S.blocked >= 0 ? C.near.way() : '';
      if (S.wedged) add('wedge', `КОРПУС ЗАЖАТ: ${SIDES.filter((x, i) => S.touch >> i & 1).map((x) => x.at).slice(0, 2).join(' И ')}${way ? ` · ВЫХОД ${way}` : ''}`, 1);
      else if (S.blocked >= 0) add('block', `${SIDES[S.blocked].at} ПРЕГРАДА${way ? ` · МЕСТО ${way}` : ''}`, 1);
    }
    if (at?.phase === 'warned') add('lane', `КОРИДОР: ${Math.max(0, Math.ceil(at.deadline - t))} С`, 2);
    if (at && at.phase !== 'warned' && at.intrusion > 0.5) add('port', 'УЙДИТЕ ОТ ПРИЧАЛА', 2);
    if (t - Y.struck.t < 4) add('fire', 'ОБСТРЕЛ', 2);
    const low = Math.min(...Y.hull);
    if (low < 20) add('hull', `КОРПУС ${low} %`, 2); else if (low < 40) add('hull', `ПРОБОИНА ${low} %`, 1);
    if (S.hot) add('hot', 'ПЕРЕГРЕВ', 2); else if (S.heat > 82) add('hot', 'ТЕПЛО', 1);
    if (S.spent) add('boost', 'БУСТ ПУСТ', 1);
    if (Y.shield.some((s) => s <= 0)) add('shield', 'ЩИТ СБИТ', 1);
    if (S.fuel < 0.15 * (W.st.ship?.fuel_tank_g ?? 1)) add('fuel', 'МАЛО ТОПЛИВА', 1);
    if (S.power < 60) add('power', S.power <= 0 ? 'НЕТ ПИТАНИЯ' : `СИЛОВОЙ БЛОК ${S.power}`, S.power < 30 ? 2 : 1);
    if (W.st.atc?.near < 28 && fly) add('near', 'БОРТ РЯДОМ', 2);
    return out;
  }

  function step(dt) {
    clock -= dt;
    if (clock > 0) return;
    clock = 0.1;
    const list = now();
    for (const x of list) { if (!since.has(x.id)) { since.set(x.id, g.t); x.fresh = true; A.log.push(x.id); if (A.log.length > 40) A.log.shift(); } x.age = g.t - since.get(x.id); x.old = x.age > 8 && OLD.has(x.id); }
    for (const id of [...since.keys()]) if (!list.some((x) => x.id === id)) since.delete(id);
    list.sort((a, b) => (a.old ? 1 : 0) - (b.old ? 1 : 0) || b.level - a.level);
    A.list = list; A.top = list[0] ?? null; A.red = !!A.top && A.top.level > 1 && !A.top.old;
    A.standing = list.some((x) => x.level > 1);
    // The voice: a red one repeats while it lasts, an amber one sounds once.
    const fresh = list.find((x) => x.fresh);
    if (fresh && (fresh.level > 1 || g.t - voiceAt > 1.2)) { W.sfx?.('cockpit', {kind: fresh.level > 1 ? 'red' : 'amber', gain: 0.55}); voiceAt = g.t; }
    else if (A.red && g.t - voiceAt > (A.top.id === 'pull' ? 0.7 : A.top.id === 'lane' ? 1 : 2.6)) { W.sfx?.('cockpit', {kind: 'red', gain: 0.45}); voiceAt = g.t; }
  }
  /** Drawn now: a line blinks at 2 a second for ten seconds, then stands. */
  A.lit = (x) => x.age > 10 || (g.t * 4) % 2 < 1.35;
  A.step = step;
  return A;
}
