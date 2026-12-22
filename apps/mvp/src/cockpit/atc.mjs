// The dispatcher of berth Д1 as the page shows it: the call on the right
// screen, the line on the visor, the berth's lights. The rule itself (who
// gets the pad, the corridor, the countdown, the fine, the ban) is the
// core's: crates/cascade-core/src/mvp/atc.rs, state().atc.

/**
 * What the berth's lights show (dock.mjs reads it each frame), eased:
 * green 0..1 the pad is given; chase 0..1 the lights run toward the pad;
 * red 0..1 the permission is taken back; alert 0..1 a quick blink.
 */
export const ATC = {green: 0, chase: 0, red: 0, alert: 0, phase: 'free', v: null, n: -1, t: 0};

/** The phases' lights: [green, chase, red, alert]. */
const LIGHTS = {
  free: [0, 0, 0, 0], cleared: [1, 1, 0, 0], corridor: [1, 1, 0, 0], warned: [0, 0, 0, 1],
  withdrawn: [0, 0, 1, 0.6], landed: [1, 0, 0, 0], departing: [0, 0, 0, 0],
};

/** Forget what was said (a debugger's jump): the next approach is called in again. */
export function resetAtc() { ATC.n = -1; ATC.v = null; ATC.phase = 'free'; }

/** Ease the lights toward the phase; called once a frame by the berth's look. */
export function atcLights(now) {
  const dt = Math.max(0, Math.min(0.25, now - ATC.t));
  ATC.t = now;
  const [gr, ch, rd, al] = LIGHTS[ATC.phase] ?? LIGHTS.free;
  const k = 1 - Math.exp(-dt * 4);
  ATC.green += (gr - ATC.green) * k;
  ATC.chase += (ch - ATC.chase) * k;
  ATC.red += (rd - ATC.red) * k;
  ATC.alert += (al - ATC.alert) * k;
}

const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;

/**
 * One step at the devices' rate; `a` is state().atc. Returns {hail} for the
 * right screen while the dispatcher has something to say, and {said, tone}
 * once for each new line.
 */
export function atcStep(game, a) {
  if (!a) return {};
  const t = game.ship.t, seated = game.g.seated;
  ATC.v = a; ATC.phase = a.phase;
  const out = {};
  if (ATC.n < 0) ATC.n = a.said.n - (t - a.said.t < 1.5 ? 1 : 0);
  if (a.said.n > ATC.n) {
    ATC.n = a.said.n;
    if (seated) { out.said = [a.said.a, a.said.b]; out.tone = a.said.tone; }
  }
  const from = `Диспетчер ${a.number}`;
  const age = t - a.since, d = a.distance_m;
  if (a.phase === 'cleared') out.hail = {from, text: 'Посадка разрешена', state: `ПЛОЩАДКА ${a.number}`, distance: d, line: 'заход по зелёным огням', color: 'green'};
  else if (a.phase === 'corridor') out.hail = {from, text: 'Вы в коридоре', state: `ПЛОЩАДКА ${a.number}`, distance: d, line: 'держитесь между огнями', color: 'green'};
  else if (a.phase === 'warned') out.hail = {from, text: 'Вернитесь в коридор', state: `ОСТАЛОСЬ ${Math.max(0, Math.ceil(a.deadline - t))} С`, distance: null, line: `вне ворот на ${Math.round(a.out)} м`, color: 'amber'};
  else if (a.phase === 'withdrawn') {
    const ban = a.ban_until - t;
    out.hail = {from, text: ban > 0 ? 'Посадка закрыта' : 'Разрешение отозвано', state: ban > 0 ? `ЕЩЁ ${mmss(ban)}` : a.last_fine ? `ШТРАФ ${a.last_fine} КР` : 'НЕТ РАЗРЕШЕНИЯ', distance: d,
      line: d < 250 ? 'отойдите от причала на 250 м' : ban > 0 ? 'держитесь дальше 250 м' : 'T — запросить посадку', color: 'red'};
  } else if (a.phase === 'departing' && age < 10) out.hail = {from, text: 'Вылет разрешён', state: `${a.number} СВОБОДНА`, distance: d, line: 'счастливого пути', color: 'green'};
  else if (a.phase === 'landed' && age < 12 && a.said.t >= a.since - 0.5) out.hail = {from, text: a.said.tone === 'alarm' ? 'Посадка без разрешения' : 'Посадка завершена', state: 'НА ПЛОЩАДКЕ', distance: null, line: 'вестибюль — по переходу', color: a.said.tone === 'alarm' ? 'red' : 'green'};
  return out;
}
