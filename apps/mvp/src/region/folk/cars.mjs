// People and vehicles (ADR 0095). Who strolls through a yard waits until a
// moving vehicle has gone by and turns back before one that stands on his way;
// who is where it goes gets out of its way and comes back when the way is
// clear. Steps for the eyes, like those before a weapon (watch/men.mjs): the
// core hears where they are while the player drives (`R.folk.tell`), and who
// is met all the same is hurt there (region/folk.rs, `folk_wheels`).
import {POSES} from '../../people.mjs';
import {dist, len} from '../../game/math.mjs';
import {inSolid, wayFree} from './way.mjs';

const TAU = Math.PI * 2, STRIDE = 1.42, WALK = POSES.indexOf('walk'), STAND = POSES.indexOf('stand');
const HIDDEN = 512, AIR = 1024;
/** From this speed a vehicle is heeded, m/s; for so many seconds ahead of it; so far beside its body, m. */
const FROM = 1.2, AHEAD = 2.4, BESIDE = 0.8;
/** Who strolls looks so far ahead, m; the way is clear for so long before one goes on, s; the steps out of the way, m/s. */
const STROLL = 2, CLEAR = 0.8, HURRY = 3.4;
/** Farther from the eyes nobody needs it, m. */
const NEAR = 130;
const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };

export function createCarSense(R, {byPlace, hold, free}) {
  const {g, game} = R;
  const acts = new Map(), lanes = new Map(); // one of folk.mjs → what he does; a place → the ways of what drives in it
  let read = -1e9;

  /** What drives now, as a strip of floor before and under it, in the metres of the places it is in. */
  function look() {
    read = g.t;
    lanes.clear();
    const eye = game.eyeWorld();
    for (const c of R.vehicles?.cars ?? []) {
      if (!c || c.flags & (HIDDEN | AIR) || len(c.vel) < FROM || dist(c.pos, eye) > NEAR) continue;
      for (const [place, l] of byPlace) {
        if (!l.list[0].spot || dist(l.f.origin, c.pos) > l.far + 40) continue;
        const p = l.f.toLocal(c.pos), d = l.f.dirToLocal(c.vel), v = Math.hypot(d[0], d[2]);
        if (v < FROM) continue;
        const q = {x: p[0], y: p[1], z: p[2], dx: d[0] / v, dz: d[2] / v, half: c.def.wid / 2 + BESIDE, end: c.def.len / 2, to: c.def.len / 2 + 1 + v * AHEAD};
        if (lanes.has(place)) lanes.get(place).push(q); else lanes.set(place, [q]);
      }
    }
  }
  /** The vehicle that comes to this point and how far beside its middle the point is; null: none. */
  function comes(r, x, z) {
    for (const q of lanes.get(r.place) ?? []) {
      const rx = x - q.x, rz = z - q.z, u = rx * q.dx + rz * q.dz, w = rx * q.dz - rz * q.dx;
      if (u < -q.end - 0.4 || u > q.to || Math.abs(w) > q.half || Math.abs(r.y - q.y) > 1.2) continue;
      // Behind a wall nobody jumps aside.
      const side = q.half - BESIDE - 0.2, k = Math.max(-side, Math.min(side, w)), from = [q.x + q.dx * (q.end + 0.5) + q.dz * k, q.z + q.dz * (q.end + 0.5) - q.dx * k];
      if (u > q.end + 1 && !wayFree(byPlace.get(r.place).f, r.y, from, [x - q.dx * 0.5, z - q.dz * 0.5], 0.05)) continue;
      return {q, w};
    }
    return null;
  }
  const ahead = (x, z, yaw, m) => [x - Math.sin(yaw) * m, z - Math.cos(yaw) * m];

  function start(r) {
    const {p} = r, a = {was: {x: p.x, z: p.z, yaw: p.yaw, pose: p.pose, amp: p.amp, ph: p.ph}, walks: !!p.way, to: null, back: false, clear: 0, by: null};
    if (p.way) p.pose = STAND;
    hold(r, 'road');
    acts.set(r, a);
    return a;
  }
  /** Out of its way: to the nearer side, or over to the other where that is shut. */
  function aside(r, a, {q, w}) {
    const {p} = r, f = byPlace.get(r.place).f, side = Math.sign(w) || 1;
    a.by = q; a.back = false; a.clear = 0;
    for (const s of [side, -side]) {
      const k = s * (q.half + 0.3) - w, to = [p.x + q.dz * k, p.z - q.dx * k];
      if (wayFree(f, r.y, [p.x, p.z], to)) { a.to = to; return; }
    }
  }
  /** A vehicle stands on the stroll: he turns round where he is and goes back. */
  function turns(r) { const a = start(r); a.was.yaw += Math.PI; a.back = a.turned = true; }
  /** The same step of the way on its other leg (people.mjs, `step`), at the time when he stopped. */
  function otherLeg(r) {
    const {p} = r, half = p.leg + p.rest, T = 2 * half, u = ((r.t0 + p.at * half) % T + T) % T, back = u >= half, s = back ? u - half : u;
    if (s < p.leg) p.at += ((back ? 0 : half) + p.leg - s - u) / half;
  }
  const stands = (f, y, x, z) => (f.colliders(x - 0.3, z - 0.3, x + 0.3, z + 0.3) ?? []).some((c) => c.type === 'obb' && c.y1 > y + 0.3 && c.y0 < y + 1.7 && inSolid(c, x, z, 0.35));

  let round = 0;
  function step(dt) {
    if (g.t - read > 0.1 || g.t < read) look();
    for (const [place] of lanes) for (const r of byPlace.get(place).list) {
      const {p} = r;
      if (r.sit || p.dead || p.gone || !r.spot || r.spot.off || r.why.size) continue; // no spot: on duty (watch/men.mjs)
      const m = comes(r, p.x, p.z);
      if (m) aside(r, start(r), m);
      else if (p.way && p.amp > 0.2) { const c = comes(r, ...ahead(p.x, p.z, p.yaw, STROLL)); if (c) start(r).by = c.q; }
    }
    // Now and then: does something stand on a stroll?
    if (g.t - round > 0.3 || g.t < round) {
      round = g.t;
      const eye = game.eyeWorld();
      for (const l of byPlace.values()) {
        if (!l.list[0].spot || dist(l.f.origin, eye) > l.far + NEAR) continue;
        for (const r of l.list) {
          const {p, y, why} = r;
          if (!p.way || why.size || p.dead || p.gone || p.amp < 0.5) continue;
          const [x, z] = ahead(p.x, p.z, p.yaw, 1.1);
          if (stands(l.f, y, x, z) && !stands(l.f, y, p.x, p.z)) turns(r);
        }
      }
    }
    for (const [r, a] of acts) {
      const {p} = r, w = a.was;
      if (p.dead || p.gone) { acts.delete(r); free(r, 'road'); continue; }
      if (r.why.size > 1) continue; // hurt, or a weapon is out: that first
      const now = comes(r, p.x, p.z), later = now ?? comes(r, w.x, w.z) ?? (a.walks ? comes(r, ...ahead(w.x, w.z, w.yaw, STROLL)) : null);
      if (now && (!a.to || a.back)) aside(r, a, now);
      a.clear = later ? 0 : a.clear + dt;
      if (later) { a.by = later.q; if (a.back) { a.back = false; a.to = null; } }
      if (!later && !a.back && !a.to && a.clear > CLEAR) {
        if (wayFree(byPlace.get(r.place).f, r.y, [p.x, p.z], [w.x, w.z])) { a.back = true; a.to = [w.x, w.z]; } else a.clear = CLEAR - 1; // it stopped where he stood: he waits
      }
      let go = 0, dx = 0, dz = 0;
      if (a.to) {
        dx = a.to[0] - p.x; dz = a.to[1] - p.z;
        const L = Math.hypot(dx, dz);
        go = Math.min(L, (a.back ? 1.15 : HURRY) * dt);
        if (L > 1e-4) { p.x += dx / L * go; p.z += dz / L * go; }
        if (L < 0.03) a.to = null;
      }
      const walks = go > 1e-4, yaw = walks ? Math.atan2(-dx, -dz) : a.back ? w.yaw : a.by ? Math.atan2(p.x - a.by.x, p.z - a.by.z) : p.yaw;
      p.yaw += turnTo(p.yaw, yaw) * Math.min(1, dt * (walks && !a.back ? 11 : 5));
      p.ph = (p.ph + go / STRIDE * TAU) % TAU;
      p.pose = walks ? WALK : a.back ? w.pose : STAND;
      p.amp = walks ? (a.back ? 0.75 : 1.3) : 0;
      if (a.back && !a.to && Math.abs(turnTo(p.yaw, w.yaw)) < 0.06) { Object.assign(p, w); if (a.turned) otherLeg(r); acts.delete(r); free(r, 'road'); }
    }
  }
  return {acts, step};
}
