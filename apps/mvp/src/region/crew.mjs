// Those who mend the world by themselves, seen at their work (ADR 0111,
// crates/cascade-core/src/mvp/region/life.rs): the fitter of the icework goes
// from his post to the hatch of the pump that is bad, works there while the
// core opens it and changes the node, and goes back when the water runs. When
// nobody sees him he is simply where he should be.
const KEY = 'icework/ice_fitter', V = 1.4;
/** Where he stands at each hatch and the way there from his post, in the place's metres [x, z]. */
const WAYS = [
  [[-26.4, -15.3], [-41, -15.6], [-41, -16.7]],
  [[-26.4, -15.3], [-37.4, -15.6], [-37.4, -16.7]],
  [[-30, -26.2], [-38.5, -25.4]],
];
const LOOK = [[-41, -18], [-37.4, -18], [-38.5, -24]];

export function createCrew(R) {
  const {g} = R;
  let man = null, at = -1, path = [], busy = false;
  const facing = (p, q) => Math.atan2(-(q[0] - p.x), -(q[1] - p.z));
  function step(dt) {
    man ??= R.folk?.find(KEY) ?? null;
    if (!man || man.p.dead || man.p.gone || man.hurt) return;
    const s = R.st.life?.pump, want = s?.crew ? s.hatch ?? Math.max(0, at) : -1, p = man.p;
    if (want !== at) {
      const back = at >= 0 ? [...WAYS[at]].reverse() : [];
      path = [...back, ...(want >= 0 ? WAYS[want] : [[man.x0, man.z0]])];
      at = want; busy = true;
      // Nobody looks: he is there.
      const e = g.frames.icework?.toLocal(R.game.eyeWorld());
      if (!e || Math.hypot(e[0] - p.x, e[2] - p.z) > 60) { [p.x, p.z] = path.at(-1); path = []; }
    }
    if (!busy) return;
    const q = path[0];
    if (!q) {
      busy = false;
      p.amp = man.amp0; p.pose = man.pose0;
      p.yaw = at >= 0 ? facing(p, LOOK[at]) : man.yaw0;
      return;
    }
    const d = Math.hypot(q[0] - p.x, q[1] - p.z), k = Math.min(1, V * dt / Math.max(d, 1e-6));
    p.yaw = facing(p, q);
    p.x += (q[0] - p.x) * k; p.z += (q[1] - p.z) * k;
    if (k >= 1) path.shift();
  }
  return {step, get at() { return at; }, get man() { return man; }, get walks() { return busy; }};
}
