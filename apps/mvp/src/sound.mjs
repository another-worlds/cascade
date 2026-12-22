// Sound (WebAudio, no files): a quiet hum of the terminal nearest the body
// within 6 m (Alex, 2026-12-22, item 4: terminals you notice before you read
// them). Two soft sines with a slow beat through a low-pass filter; the
// level falls to zero at 6 m. The Esc menu's «Громкость» scales everything
// (settings.volume, 0–100). The audio context starts on the first click
// into the game (browsers allow sound only after a gesture).
export const HUM_RANGE = 6;

export function createSound(settings) {
  let ac = null, master = null, hum = null;
  function start() {
    if (ac) return;
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = vol();
    master.connect(ac.destination);
    // The hum: 98 Hz and 196.6 Hz (a slow beat), filtered.
    const g = ac.createGain();
    g.gain.value = 0;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.7;
    lp.connect(g); g.connect(master);
    for (const [f, a] of [[98, 0.6], [196.6, 0.3], [294.2, 0.08]]) {
      const o = ac.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      const og = ac.createGain(); og.gain.value = a;
      o.connect(og); og.connect(lp);
      o.start();
    }
    hum = g;
  }
  const vol = () => Math.max(0, Math.min(1, (settings.volume ?? 60) / 100));
  let level = 0;
  return {
    start,
    get running() { return !!ac; },
    /** The level of the hum now, 0..1 (before the volume). */
    get hum() { return level; },
    /** Each frame: the distance to the nearest terminal, metres. */
    update(nearest, dt) {
      level = nearest < HUM_RANGE ? (1 - nearest / HUM_RANGE) ** 1.5 : 0;
      if (!ac) return;
      const t = ac.currentTime;
      master.gain.setTargetAtTime(vol(), t, 0.05);
      // Quiet: at the console the hum peaks at 0.05 of full scale.
      hum.gain.setTargetAtTime(level * 0.05, t, Math.max(0.05, dt * 2));
    },
    stop() { ac?.close(); ac = null; },
  };
}
