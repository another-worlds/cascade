// The climb of the look when a weapon fires, and its way back: every shot
// pushes it up by the same step, never by luck; who pulls the mouse down holds
// it himself, who lets go gets the look back where it was. For the long weapons
// (region/arms/held.mjs) and the carbine (work/fight.mjs).
const cl = (v, a, b) => Math.max(a, Math.min(b, v));

/** `kick(mrad)` for a shot, `step(dt)` once a frame, `reset()` when it leaves the hands. */
export function createClimb(g) {
  let up = 0, owed = 0, pitch = null, shot = -1e9;
  return {
    get owed() { return owed; },
    kick(mrad = 0) { up += mrad / 1000; owed += mrad / 1000; shot = g.t; },
    reset() { up = owed = 0; pitch = null; },
    step(dt) {
      const b = g.body, moved = pitch == null ? 0 : b.pitch - pitch;
      if (owed > 0 && moved < 0) owed = Math.max(0, owed + moved); // the player holds it down himself
      const now = up * Math.min(1, dt * 22); up -= now; let d = now;
      if (up < 1e-5) up = 0;
      if (g.t - shot > 0.14 && owed > 0) { const back = Math.min(owed, owed * dt * 6 + dt * 0.004); owed -= back; d -= back; }
      if (d) b.pitch = cl(b.pitch + d, -1.48, 1.48);
      pitch = b.pitch;
    },
  };
}
