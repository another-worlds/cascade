// People and a place's rule (ADR 0094): the two men on duty, who sit at a post
// and walk to a camera that went dark; and what those near do when a weapon
// comes out: they step back, one of them calls out, who is aimed at goes down
// on the heels or runs. Where a man on duty is and who minds is the core's;
// here people of the pictures only move a step or two for the eyes, and go
// back to their places (they are `people.mjs`' own figures).
import {makePeople, crowds, POSES} from '../../people.mjs';
import {add, dist, clamp} from '../../game/math.mjs';

const TAU = Math.PI * 2, STRIDE = 1.42, WALK = POSES.indexOf('walk'), CALL = POSES.indexOf('call'), STAND = POSES.indexOf('stand'), SIT = POSES.indexOf('sit'), FOLDED = POSES.indexOf('folded'), WORK = POSES.indexOf('work');
/** Who is nearer than this steps back, at most so many of them. */
const NEAR = 9, MOST = 7;
const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };

export function createMen(R, D) {
  const {g, view, game} = R;

  // ---- on duty
  const men = [];
  for (const d of D.duty) {
    const b = view.built[d.place], f = g.frames[d.place];
    if (!b?.group || !f) continue;
    const at = d.points[d.home], kits = b.anchors?.kits ?? [];
    const light = (x, h, z) => { for (const k of kits) { const l = k.light(x, h, z); if (l) return l; } return null; };
    const crew = makePeople({stand: [[at[0], at[1], 0, 'stand', 'mechanic']]}, b.group, {y: d.y, light});
    crew.root.name = `watch:${d.id}`;
    // The port's guard: a cap, and one dark blue cloth from the collar to the boots.
    crew.list[0].pal = [1, 1, ...crew.list[0].pal.slice(2)];
    men.push({...d, f, crew, p: crew.list[0], from: null, to: [at[0], at[1]], yaw0: 0, yaw1: 0, t0: 0, st: '', d: 1e9});
  }
  let read = -1, period = 0.2;
  function news(st) {
    if (read === R.stT) return;
    period = read < 0 ? 0.2 : clamp(R.stT - read, 0.05, 0.5); read = R.stT;
    for (const q of st.duty ?? []) {
      const m = men.find((x) => x.id === q.id);
      if (!m) continue;
      const far = !m.from || Math.hypot(m.p.x - q.pos[0], m.p.z - q.pos[2]) > 4;
      m.from = far ? [q.pos[0], q.pos[2]] : [m.p.x, m.p.z]; m.to = [q.pos[0], q.pos[2]];
      m.yaw0 = far ? q.yaw : m.p.yaw; m.yaw1 = q.yaw; m.t0 = g.t; m.st = q.st; m.job = q.job;
    }
  }
  function duty(dt) {
    const eye = game.eyeWorld();
    for (const m of men) {
      m.d = dist(eye, m.f.toSys([m.p.x, m.y + 1.2, m.p.z]));
      m.crew.root.visible = m.d < 80;
      if (!m.from) continue;
      const k = Math.min(1, (g.t - m.t0) / period), x = m.from[0] + (m.to[0] - m.from[0]) * k, z = m.from[1] + (m.to[1] - m.from[1]) * k, go = Math.hypot(x - m.p.x, z - m.p.z), v = dt > 0 ? go / dt : 0;
      m.p.x = x; m.p.z = z; m.p.yaw = m.yaw0 + turnTo(m.yaw0, m.yaw1) * k;
      m.v = (m.v ?? 0) + (Math.min(3, v) - (m.v ?? 0)) * Math.min(1, dt * 8);
      m.p.ph = (m.p.ph + go / STRIDE * TAU) % TAU;
      // At the box he works with both hands.
      const pose = m.v > 0.15 ? WALK : m.st === 'fix' ? WORK : FOLDED;
      m.p.pose = pose; m.p.amp = pose === WALK ? Math.min(1, m.v / 1.2) : 0;
      m.crew.update(g.t, m.f.toLocal(eye));
    }
  }

  // ---- those who are near
  const folk = new Map();
  /** Everybody of a place's pictures: [{p, y}]. */
  function of(place) {
    if (folk.has(place)) return folk.get(place);
    const root = view.built[place]?.group, l = [];
    for (const c of root ? crowds : []) {
      if (!c.list || men.some((m) => m.crew.root === c.root)) continue;
      let y = 0, x = 0, o = c.root;
      while (o && o !== root) { y += o.position.y; x += Math.abs(o.position.x) + Math.abs(o.position.z); o = o.parent; }
      if (o === root && x < 0.01) for (const p of c.list) l.push({p, y});
    }
    folk.set(place, l);
    return l;
  }
  /** The one who stands nearest to a system point. */
  function who(place, sys, max = 1.1) {
    const f = g.frames[place];
    if (!f || !sys) return null;
    const q = f.toLocal(sys);
    let best = null, bd = max;
    for (const x of of(place)) { const d = Math.hypot(x.p.x - q[0], x.p.z - q[2]); if (d < bd && Math.abs(x.y + 1.5 - q[1]) < 1.6) { bd = d; best = x; } }
    return best;
  }
  const acts = new Map(); // person → what he does now
  let place0 = '';
  const busy = (p) => p.dead || p.gone || R.law?.cast && ([...R.law.cast.calls.values()].some((c) => c.p === p) || [...R.law.cast.down.values()].some((c) => c.p === p));
  /** Is the floor free there? The walls of the place's frame. */
  function free(place, y, a, b) {
    const f = g.frames[place], r = 0.3, l = f.colliders(Math.min(a[0], b[0]) - 0.6, Math.min(a[1], b[1]) - 0.6, Math.max(a[0], b[0]) + 0.6, Math.max(a[1], b[1]) + 0.6), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3));
    for (let i = 1; i <= n; i++) {
      const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
      for (const c of l) if (c.type !== 'floor' && c.id !== 'folk' && x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r && c.max[1] > y + 0.3 && c.min[1] < y + 1.7) return false;
    }
    return true;
  }
  function act(x, place, how, until) {
    const {p} = x;
    let a = acts.get(p);
    if (!a) {
      a = {x, place, was: {x: p.x, z: p.z, yaw: p.yaw, pose: p.pose, way: p.way ?? null, amp: p.amp, ph: p.ph, t: g.t}, to: null, v: 0};
      if (p.way) { p.way = null; p.pose = STAND; p.amp = 0; p.run = false; }
      acts.set(p, a);
    }
    Object.assign(a, {how, until, back: false});
    return a;
  }
  /** Back from `me` by so many metres, or a little to the side where that is shut. */
  function away(a, me, m) {
    const {p} = a.x, dx = p.x - me[0], dz = p.z - me[2], L = Math.hypot(dx, dz) || 1, base = Math.atan2(dz / L, dx / L);
    for (const s of [m, m * 0.6]) for (const t of [0, 0.5, -0.5, 1.0, -1.0, 1.4, -1.4]) {
      const to = [p.x + Math.cos(base + t) * s, p.z + Math.sin(base + t) * s];
      if (free(a.place, a.x.y, [p.x, p.z], to)) { a.to = to; return true; }
    }
    return false;
  }
  /** A weapon is out: those near step back and look, one calls out. */
  function back(place, caller = null) {
    const f = g.frames[place], me = f?.toLocal(game.eyeWorld());
    if (!me) return 0;
    const l = of(place).filter((x) => Math.abs(x.y + 1.6 - me[1]) < 1.3).map((x) => ({x, d: Math.hypot(x.p.x - me[0], x.p.z - me[2])})).filter((q) => q.d < NEAR && !busy(q.x.p)).sort((a, b) => a.d - b.d).slice(0, MOST);
    l.forEach(({x, d}, i) => {
      const sits = x.p.pose === SIT, call = caller ? caller.p === x.p : i === 0;
      if (sits) return;
      const a = act(x, place, call ? 'call' : 'look', g.t + 2.5);
      a.wait = g.t + 0.15 + 0.12 * i;
      if (d < 6.5) away(a, me, clamp(5.6 - d, 0.6, 1.9));
    });
    return l.length;
  }
  /** Somebody is aimed at. `hands`: he goes down before the weapon; `run`: away from here. */
  function aimed(d) {
    const x = who(d.place, d.at) ?? null, me = g.frames[d.place]?.toLocal(game.eyeWorld());
    if (!x || !me || busy(x.p)) return;
    const a = act(x, d.place, d.how, g.t + (d.how === 'run' ? d.s ?? 20 : 5));
    a.wait = 0; a.to = null;
    if (d.how === 'run' && x.p.pose !== SIT) { if (!away(a, me, 9) && !away(a, me, 4)) a.how = 'hands'; }
  }
  function people(dt, drawn) {
    if (!acts.size) return;
    const eye = game.eyeWorld();
    for (const [p, a] of acts) {
      const f = g.frames[a.place], me = f.toLocal(eye), w = a.was;
      // While the weapon is out nobody comes nearer.
      if (drawn && !a.back && (a.how === 'look' || a.how === 'call' || a.how === 'hands')) a.until = Math.max(a.until, g.t + 2.5);
      if (!a.back && g.t > a.until) { a.back = true; a.to = [w.x, w.z]; }
      const run = a.how === 'run' && !a.back, goal = a.to && g.t > (a.wait ?? 0) ? a.to : null;
      let go = 0, dx = 0, dz = 0;
      if (goal) {
        dx = goal[0] - p.x; dz = goal[1] - p.z;
        const L = Math.hypot(dx, dz), v = run ? 3.6 : a.back ? 1.15 : 1.25;
        go = Math.min(L, v * dt);
        if (L > 1e-4) { p.x += dx / L * go; p.z += dz / L * go; }
        if (L < 0.03) a.to = null;
      }
      const seated = w.pose === SIT, ways = a.back || run, look = Math.atan2(p.x - me[0], p.z - me[2]);
      if (!seated) {
        const yaw = goal && ways ? Math.atan2(-dx, -dz) : a.back ? w.yaw : look;
        p.yaw += turnTo(p.yaw, yaw) * Math.min(1, dt * (run ? 9 : 6));
        // Backwards the feet go the other way round.
        p.ph = (p.ph + (ways ? 1 : -1) * go / STRIDE * TAU) % TAU;
        const walks = go > 1e-4;
        p.pose = walks ? WALK : a.how === 'call' && !a.back && g.t > (a.wait ?? 0) + 0.8 ? CALL : a.back ? w.pose : STAND;
        p.amp = walks ? (run ? 1.3 : 0.75) : 0;
      }
      const down = (a.how === 'hands' || (run && !a.to)) && !a.back;
      p.duck = clamp((p.duck ?? 0) + (down ? 4 : -2) * dt, 0, 1);
      if (a.back && !a.to && p.duck <= 0 && (seated || Math.abs(turnTo(p.yaw, w.yaw)) < 0.06)) {
        Object.assign(p, {x: w.x, z: w.z, yaw: w.yaw, pose: w.pose, amp: w.amp, ph: w.ph});
        // Who walked goes on from the step where he stopped.
        if (w.way) { p.way = w.way; p.at -= (g.t - w.t) / (p.leg + p.rest); }
        acts.delete(p);
      }
    }
  }
  /** Who walks under the dot: only the page knows where he is. */
  function walker(place, eye, dir, max = 30) {
    const f = g.frames[place];
    if (!f) return null;
    const e = f.toLocal(eye), v = f.dirToLocal(dir);
    let best = null, bk = max;
    for (const x of of(place)) {
      if (!x.p.way && !acts.has(x.p)) continue; // who stands is the core's own to find
      const q = [x.p.x - e[0], x.y + 1.25 - e[1], x.p.z - e[2]], k = q[0] * v[0] + q[1] * v[1] + q[2] * v[2];
      if (k < 0.6 || k > bk) continue;
      if (Math.hypot(q[0] - v[0] * k, (q[1] - v[1] * k) * 0.5, q[2] - v[2] * k) < 0.3 + k * 0.006) { bk = k; best = x; }
    }
    if (!best) return null;
    return {id: `walk:${place}:${of(place).indexOf(best)}`, name: 'Прохожий', at: f.toSys([best.p.x, best.y + 1.5, best.p.z])};
  }
  function clear() {
    for (const [p, a] of acts) { const w = a.was; Object.assign(p, {x: w.x, z: w.z, yaw: w.yaw, pose: w.pose, amp: w.amp, ph: w.ph, duck: 0}); if (w.way) p.way = w.way; }
    acts.clear(); read = -1;
    for (const m of men) m.from = null;
  }
  return {
    men, acts, of, who, back, aimed, walker, clear,
    step(dt, st, drawn) {
      const here = st.rule?.place ?? '';
      if (here !== place0) { place0 = here; }
      news(st); duty(dt); people(dt, drawn);
    },
    tools: {add},
  };
}
