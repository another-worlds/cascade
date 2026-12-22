// The open ground of the moon under the feet: a level frame laid at the
// body and re-laid every 150 m, so "down" is always straight down however
// far you walk from a place (at 8 km the settlement's own frame leans 1.5°).
// The body changes frames by itself (game/play.mjs, maybeSwitch): a place's
// frame inside its radius, this one outside, the ship's inside the ship.
import {dist, norm, sub, mad} from '../game/math.mjs';
import {makeFrame, MOON_C, R_M} from '../game/frames.mjs';

/** The frame is laid anew when the body is this far from its origin, metres. */
const RELAY = 150;
/** A place's own frame begins this far inside its radius (so the two never flicker). */
const INNER = 8;

export function createGround(R) {
  const {g, view, geo, places} = R;
  const moon = view.moon;
  const near = []; // places on the moon: {id, frame, r}
  for (const [id, f] of Object.entries(g.frames)) {
    if (dist(f.origin, MOON_C) > R_M + 50_000) continue;
    const P = places[id];
    near.push({id, frame: f, r: P.radius || (P.flatten ? P.flatten.radius * 0.96 : 200)});
  }
  const dynamic = []; // functions (x0, z0, x1, z1, frame) → colliders: vehicles, things, rocks
  const onMoon = (p) => dist(p, MOON_C) < R_M + 6000;

  /** A new level frame at the ground under a system point. */
  function lay(p) {
    const [x, z] = geo.xz(p);
    const f = makeFrame('ground', 'ground', geo.point(x, z), geo.level(x, z, 0), {
      name: 'Луна', data: {pads: []}, gravity: 1.62, extra: [], xz: [x, z],
      colliders(x0, z0, x1, z1) {
        const out = this.extra.length ? this.extra.slice() : [];
        for (const fn of dynamic) { const c = fn(x0, z0, x1, z1, this); if (c?.length) out.push(...c); }
        return out;
      },
      ground: null,
    });
    f.ground = (lx, lz) => {
      const s = f.toSys([lx, 0, lz]);
      const up = norm(sub(s, MOON_C));
      return f.toLocal(mad(MOON_C, up, R_M + moon.surfaceHeightAt(up)))[1];
    };
    return f;
  }

  /** The place whose frame a system point belongs to on foot, or null. */
  function placeAt(p, margin = 0) {
    let best = null, bd = Infinity;
    for (const n of near) {
      const l = n.frame.toLocal(p);
      const d = Math.hypot(l[0], l[2]);
      if (d < n.r + margin && Math.abs(l[1]) < 400 && d - n.r < bd) { bd = d - n.r; best = n; }
    }
    return best;
  }

  // Dynamic things block in the places' frames too.
  for (const n of near) {
    const f = n.frame, was = f.colliders;
    f.colliders = function (x0, z0, x1, z1) {
      const base = was.call(f, x0, z0, x1, z1);
      let out = base;
      for (const fn of dynamic) { const c = fn(x0, z0, x1, z1, f); if (c?.length) { if (out === base) out = base.slice(); out.push(...c); } }
      return out;
    };
  }

  return {
    lay, placeAt, near, onMoon,
    /** Things that move give their boxes in the frame that asks. */
    addColliders(fn) { dynamic.push(fn); },
    /** The frame the body should stand in at its system position (feet), or null to stay. */
    want(feet) {
      if (!onMoon(feet)) return null;
      const cur = g.frame;
      if (cur.kind === 'place') {
        const n = near.find((x) => x.frame === cur);
        if (!n) return null;
        const l = cur.toLocal(feet);
        if (Math.hypot(l[0], l[2]) < n.r) return null;
        const other = placeAt(feet, -INNER);
        return other && other !== n ? other.frame : lay(feet);
      }
      const p = placeAt(feet, -INNER);
      if (p) return p.frame;
      if (cur.kind !== 'ground' || dist(cur.origin, feet) > RELAY) return lay(feet);
      return null;
    },
  };
}
