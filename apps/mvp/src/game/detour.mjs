// The way of a walking robot round a vehicle. A person sees the truck and walks
// round it; a robot's plan knows only the walls, and trucks stand where they
// like. Over the corners of the vehicle, the shorter side first (autopilot.mjs).
import {inSolid, wayFree} from '../region/folk/way.mjs';

const BODY = 0.3, WIDE = 0.75;

/** Does the segment a–b cut the box of half sizes gx, gz round zero? */
function cuts(a, b, gx, gz) {
  let t0 = 0, t1 = 1;
  for (const [p, d, g] of [[a[0], b[0] - a[0], gx], [a[1], b[1] - a[1], gz]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= g) return false; continue; }
    const u = (-g - p) / d, v = (g - p) / d;
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t1 - t0 > 1e-6;
}

/** The two ways round the vehicle `c` from `p` to `t` ([x, z]): lists of corners, the shorter first. */
export function waysRound(c, p, t) {
  const at = ([x, z]) => [(x - c.x) * c.cos - (z - c.z) * c.sin, (x - c.x) * c.sin + (z - c.z) * c.cos];
  const back = ([u, v]) => [c.x + u * c.cos + v * c.sin, c.z - u * c.sin + v * c.cos];
  const a = at(p), b = at(t), X = c.hx + WIDE, Z = c.hz + WIDE;
  if (Math.abs(b[0]) < c.hx && Math.abs(b[1]) < c.hz) return []; // the goal is inside of it
  const near = Math.abs(b[0]) < c.hx + BODY && Math.abs(b[1]) < c.hz + BODY ? 0 : BODY;
  const corners = [[X, Z], [X, -Z], [-X, -Z], [-X, Z]], best = [];
  for (const turn of [1, 3]) {
    let found = null;
    for (let s = 0; s < 4; s++) {
      const way = [];
      for (let n = 0, k = s, last = a, sum = 0; n < 4; n++, k = (k + turn) % 4) {
        const q = corners[k];
        if (cuts(last, q, c.hx + BODY - 0.08, c.hz + BODY - 0.08)) break;
        sum += Math.hypot(q[0] - last[0], q[1] - last[1]);
        way.push(q); last = q;
        if (cuts(q, b, c.hx + near - 0.02, c.hz + near - 0.02)) continue;
        const all = sum + Math.hypot(b[0] - q[0], b[1] - q[1]);
        if (!found || all < found.all) found = {all, way: way.map(back)};
        break;
      }
    }
    if (found) best.push(found);
  }
  return best.sort((x, y) => x.all - y.all).map((w) => w.way);
}

/** What stands near a walker at the height of the body. */
const round = (f, p) => (f.colliders?.(p[0] - 1, p[2] - 1, p[0] + 1, p[2] + 1) ?? []).filter((s) => s.type !== 'floor'
  && (s.type === 'obb' ? s.y1 : s.max[1]) > p[1] + 0.3 && (s.type === 'obb' ? s.y0 : s.min[1]) < p[1] + 1.7);

/** What a stopped walker leans on, for the words of a robot that gives up. */
export function leaning(f, p) {
  return [...new Set(round(f, p).filter((s) => inSolid(s, p[0], p[2], BODY + 0.06)).map((s) => s.id ?? s.type))].join(', ') || 'nothing';
}

/** A vehicle is several boxes (the hood, the cabin, the bed): one box over all of them, turned as they are. */
export function whole(c, list) {
  let x0 = -c.hx, x1 = c.hx, z0 = -c.hz, z1 = c.hz;
  for (const s of list) {
    if (s.type !== 'obb' || s.id !== c.id) continue;
    const dx = s.x - c.x, dz = s.z - c.z, u = dx * c.cos - dz * c.sin, v = dx * c.sin + dz * c.cos;
    x0 = Math.min(x0, u - s.hx); x1 = Math.max(x1, u + s.hx);
    z0 = Math.min(z0, v - s.hz); z1 = Math.max(z1, v + s.hz);
  }
  const u = (x0 + x1) / 2, v = (z0 + z1) / 2;
  return {...c, x: c.x + u * c.cos + v * c.sin, z: c.z - u * c.sin + v * c.cos, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2};
}

/**
 * A walker who does not get on: is it a vehicle, and which way leads round it?
 * `tried`: how often this vehicle has been gone round already, by its id.
 */
export function detour(f, p, t, tried) {
  const l = round(f, p), c = l.find((s) => s.type === 'obb' && inSolid(s, p[0], p[2], BODY + 0.25) && (tried.get(s.id) ?? 0) < 4);
  if (!c) return null;
  const n = tried.get(c.id) ?? 0, from = [p[0], p[2]], to = [t[0], t[2]];
  tried.set(c.id, n + 1);
  const all = waysRound(whole(c, l), from, to), ways = all.length ? all : waysRound(c, from, to);
  const free = (w) => w.every((q, i) => i === 0 || wayFree(f, p[1], w[i - 1], q, BODY - 0.05));
  const good = ways.filter(free);
  const list = good.length ? [...good, ...ways.filter((w) => !good.includes(w))] : ways;
  return list.length ? list[n % list.length] : null;
}
