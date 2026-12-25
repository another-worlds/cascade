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
  // The loose stones round a place were laid at the level of its floor: outside
  // its flat ground (the wall of the outpost's crater) they lie on the relief.
  for (const n of near) {
    const flat = places[n.id].flatten?.radius, list = [];
    if (flat) view.built[n.id]?.group.traverse((o) => { if (o.name === 'stones' && o.isInstancedMesh) list.push(o); });
    for (const o of list) {
      const M = o.instanceMatrix.array;
      for (let i = 0; i < o.count * 16; i += 16) if (Math.hypot(M[i + 12], M[i + 14]) > flat) M[i + 13] += n.frame.ground(M[i + 12], M[i + 14]);
      o.instanceMatrix.needsUpdate = true;
      o.computeBoundingSphere();
    }
  }
  const anywhere = []; // of them those that hold off the moon too: in the ship's bay, in the hangars under the port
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

  /** The place whose frame a system point belongs to on foot, or null: the smallest one round it (the hostel stands inside the settlement). */
  function placeAt(p, margin = 0) {
    let best = null;
    for (const n of near) {
      if (best && n.r >= best.r) continue;
      const l = n.frame.toLocal(p);
      if (Math.hypot(l[0], l[2]) < n.r + margin && Math.abs(l[1]) < 400) best = n;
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
    addColliders(fn, everywhere = false) { dynamic.push(fn); if (everywhere) anywhere.push(fn); },
    /** The boxes of vehicles in a frame that is no place of the moon. */
    around(x0, z0, x1, z1, f) { const out = []; for (const fn of anywhere) { const c = fn(x0, z0, x1, z1, f); if (c?.length) out.push(...c); } return out; },
    /** The frame the body should stand in at its system position (feet), or null to stay. */
    want(feet) {
      if (!onMoon(feet)) return null;
      const cur = g.frame;
      if (cur.kind === 'place') {
        const n = near.find((x) => x.frame === cur);
        if (!n) return null;
        const l = cur.toLocal(feet), inside = Math.hypot(l[0], l[2]) < n.r;
        // Out of a small place into the one round it, or from that into a smaller one.
        const other = placeAt(feet, -1);
        if (inside) return other && other.r < n.r ? other.frame : null;
        const next = other ?? placeAt(feet, -INNER);
        return next && next !== n ? next.frame : lay(feet);
      }
      const p = placeAt(feet, -INNER);
      if (p) return p.frame;
      if (cur.kind !== 'ground' || dist(cur.origin, feet) > RELAY) return lay(feet);
      return null;
    },
  };
}
