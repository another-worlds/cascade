// Sound (WebAudio, no files; showcase stage 4, Alex 2026-12-22: «добавить
// звук», Star Citizen as the reference for every small detail). The whole
// five-minute route and the work: the apartment, the lift, the city street
// and the spaceport hall, the ship (power-up, engines, thrusters, air,
// brake, gear), quantum (spool, calibration, the boom, the tunnel, the exit),
// the stations, mining, crates, machines, the pirate, the wristband and
// the MFDs. Decided by the agent, Лёша не смотрел.
//
//   audio/engine.mjs   buses, limiter, reverb from a generated impulse, voices
//   audio/voices.mjs   continuous voices (recipes)
//   audio/shots.mjs    one-shots (steps, chimes, clunks, the boom, beeps)
//   audio/director.mjs reads the game each frame → voices and one-shots
//   audio/render.mjs   offline mix to WAV for checks (tools/audio-check.mjs)
//
// The audio context starts on the first click into the game (browsers allow
// sound only after a gesture). Without it (?fixed=1, headless) the director
// still runs and window.__mvp.audio() lists what would play. The Esc menu's
// «Громкость» is the master; «Музыка и эмбиент» and «Эффекты» are the buses
// (settings.volume, volAmb, volSfx, 0–100).
import {createEngine} from './audio/engine.mjs';
import {createDirector} from './audio/director.mjs';
import {renderMix} from './audio/render.mjs';

/** Metres within which a terminal hums. */
export const HUM_RANGE = 6;

export function createSound(settings, ctx) {
  const director = createDirector(ctx);
  let live = null, warned = false;
  function start() {
    if (live) { if (live.ac.state === 'suspended') live.ac.resume?.(); return; }
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AC) return;
    try {
      const ac = new AC({latencyHint: 'interactive'});
      live = createEngine(ac, settings);
      director.attach(live);
    } catch { live = null; }
  }
  return {
    start, director,
    get running() { return !!live; },
    /** The level of the nearest terminal's hum now, 0..1 (before the volume). */
    get hum() { return director.hum; },
    /** Each frame. */
    update(dt) {
      try { director.update(dt); } catch (err) { if (!warned) { warned = true; console.warn('sound:', err); } }
    },
    /** What plays now (window.__mvp.audio()). */
    list: (w) => director.list(w),
    /** Render `seconds` offline; step(dt) advances the game (or only the director). */
    render: (o) => renderMix({director, settings, ...o}),
    stop() { director.attach(null); live?.ac.close(); live = null; },
  };
}
