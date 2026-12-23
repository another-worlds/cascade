// People and a place's rule (ADR 0094): the two men on duty, who sit at a post
// and walk to a camera that went dark; and what those near do when a weapon
// comes out: they step back, one of them calls out, who is aimed at puts the
// hands up or runs. Where a man on duty is and who minds is the core's;
// here the people of the places (region/folk.mjs) move a step or two for the
// eyes and go back. The core hears of who stepped aside (`R.folk.tell`).
import {crowds, makePeople, POSES} from '../../people.mjs';
import {add, dist, clamp, D2R} from '../../game/math.mjs';

const TAU = Math.PI * 2, STRIDE = 1.42, WALK = POSES.indexOf('walk'), CALL = POSES.indexOf('call'), STAND = POSES.indexOf('stand'), SIT = POSES.indexOf('sit'), FOLDED = POSES.indexOf('folded'), WORK = POSES.indexOf('work');
/** Who is nearer than this steps back, at most so many of them. */
const NEAR = 9, MOST = 7;
const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };

export function createMen(R, D) {
  const {g, view, game, folk} = R;

  // ---- on duty
  const men = [];
  for (const d of D.duty) {
    const b = view.built[d.place], f = g.frames[d.place];
    if (!b?.group || !f) continue;
    const at = d.points[d.home], kits = b.anchors?.kits ?? [];
    const light = (x, h, z) => { for (const k of kits) { const l = k.light(x, h, z); if (l) return l; } return null; };
    const crew = makePeople({stand: [[at[0], at[1], d.yaw * D2R, 'folded', d.figure ?? 'mechanic']]}, b.group, {y: d.y, light}), p = crew.list[0];
    crew.root.name = `watch:${d.id}`;
    // The port's guard: one dark blue cloth from the collar to the boots; so is the next one, if this one dies.
    const crowd = crowds.at(-1), other = crowd.redress, blue = () => { p.pal = [1, 1, ...p.pal.slice(2)]; };
    crowd.redress = (q, no) => { other(q, no); blue(); };
    blue();
    folk.add(d.place, `${d.place}/${d.id}`, p, d.y, null, crowd);
    men.push({...d, f, crew, p, from: null, to: [at[0], at[1]], yaw0: 0, yaw1: 0, t0: 0, st: '', d: 1e9});
  }
  let read = -1, period = 0.2;
  function news(st) {
    if (read === R.stT) return;
    period = read < 0 ? 0.2 : clamp(R.stT - read, 0.05, 0.5); read = R.stT;
    for (const q of st.duty ?? []) {
      const m = men.find((x) => x.id === q.id);
      if (!m) continue;
      // Who is dead lies where he fell (region/folk.mjs).
      if (q.st === 'down' || m.p.dead || m.p.gone) { m.from = null; m.st = q.st; continue; }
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
      if (m.from) {
        const k = Math.min(1, (g.t - m.t0) / period), x = m.from[0] + (m.to[0] - m.from[0]) * k, z = m.from[1] + (m.to[1] - m.from[1]) * k, go = Math.hypot(x - m.p.x, z - m.p.z), v = dt > 0 ? go / dt : 0;
        m.p.x = x; m.p.z = z; m.p.yaw = m.yaw0 + turnTo(m.yaw0, m.yaw1) * k;
        m.v = (m.v ?? 0) + (Math.min(3, v) - (m.v ?? 0)) * Math.min(1, dt * 8);
        m.p.ph = (m.p.ph + go / STRIDE * TAU) % TAU;
        // At the box he works with both hands.
        const pose = m.v > 0.15 ? WALK : m.st === 'fix' ? WORK : FOLDED;
        m.p.pose = pose; m.p.amp = pose === WALK ? Math.min(1, m.v / 1.2) : 0;
      }
      m.crew.update(g.t, m.f.toLocal(eye));
    }
  }

  // ---- those who are near
  const lists = new Map();
  /** Everybody of a place but those on duty: [{key, p, y, …}] of region/folk.mjs. */
  function of(place) {
    let l = lists.get(place);
    if (!l) lists.set(place, l = [...folk.all.values()].filter((r) => r.place === place && !men.some((m) => m.p === r.p)));
    return l;
  }
  /** The one of a fact: by the name that the core has for him, or who stands nearest to its point. */
  function who(d, max = 1.1) {
    const r = d.id && folk.find(d.place, d.id), f = g.frames[d.place];
    if (r || !f || !d.at) return r || null;
    const q = f.toLocal(d.at);
    let best = null, bd = max;
    for (const x of of(d.place)) { const l = Math.hypot(x.p.x - q[0], x.p.z - q[2]); if (l < bd && Math.abs(x.y + 1.5 - q[1]) < 1.6) { bd = l; best = x; } }
    return best;
  }
  const acts = new Map(); // one of folk.mjs → what he does now
  /** Before a barrel, or running from it: a warning to the player changes nothing for them. */
  const afraid = (r) => { const a = acts.get(r); return !!a && !a.back && (a.how === 'hands' || a.how === 'run'); };
  const busy = (r) => r.p.dead || r.p.gone || r.spot?.off || r.why.has('hurt') || r.why.has('call');
  /** Is the floor free there? The walls of the place's frame. */
  function free(place, y, a, b) {
    const f = g.frames[place], r = 0.3, l = f.colliders(Math.min(a[0], b[0]) - 0.6, Math.min(a[1], b[1]) - 0.6, Math.max(a[0], b[0]) + 0.6, Math.max(a[1], b[1]) + 0.6), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3));
    for (let i = 1; i <= n; i++) {
      const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
      for (const c of l) if (c.type !== 'floor' && c.id !== 'folk' && x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r && c.max[1] > y + 0.3 && c.min[1] < y + 1.7) return false;
    }
    return true;
  }
  function act(r, how, until) {
    const {p} = r;
    let a = acts.get(r);
    if (!a) {
      a = {r, was: {x: p.x, z: p.z, yaw: p.yaw, pose: p.pose, amp: p.amp, ph: p.ph}, to: null};
      if (p.way) p.pose = STAND;
      folk.hold(r, 'watch');
      acts.set(r, a);
    }
    Object.assign(a, {how, until, back: false});
    return a;
  }
  /** Back from `me` by so many metres, or a little to the side where that is shut. */
  function away(a, me, m) {
    const {p} = a.r, dx = p.x - me[0], dz = p.z - me[2], L = Math.hypot(dx, dz) || 1, base = Math.atan2(dz / L, dx / L);
    for (const s of [m, m * 0.6]) for (const t of [0, 0.5, -0.5, 1.0, -1.0, 1.4, -1.4]) {
      const to = [p.x + Math.cos(base + t) * s, p.z + Math.sin(base + t) * s];
      if (free(a.r.place, a.r.y, [p.x, p.z], to)) { a.to = to; return true; }
    }
    return false;
  }
  /** A weapon is out: those near step back and look, one calls out. */
  function back(place, caller = null) {
    const f = g.frames[place], me = f?.toLocal(game.eyeWorld());
    if (!me) return 0;
    const l = of(place).filter((x) => Math.abs(x.y + 1.6 - me[1]) < 1.3).map((x) => ({x, d: Math.hypot(x.p.x - me[0], x.p.z - me[2])})).filter((q) => q.d < NEAR && !busy(q.x) && !afraid(q.x)).sort((a, b) => a.d - b.d).slice(0, MOST);
    l.forEach(({x, d}, i) => {
      const sits = x.p.pose === SIT, call = caller ? caller === x : i === 0;
      if (sits) return;
      const a = act(x, call ? 'call' : 'look', g.t + 2.5);
      a.wait = g.t + 0.15 + 0.12 * i;
      if (d < 6.5) away(a, me, clamp(5.6 - d, 0.6, 1.9));
    });
    return l.length;
  }
  /** Somebody is aimed at. `hands`: he puts them up and stands still; `run`: away from here. */
  function aimed(d) {
    const x = who(d), me = g.frames[d.place]?.toLocal(game.eyeWorld());
    if (!x || !me || busy(x) || men.some((m) => m.p === x.p)) return;
    const a = act(x, d.how, g.t + (d.how === 'run' ? d.s ?? 20 : 5));
    a.wait = 0; a.to = null;
    if (d.how === 'run' && x.p.pose !== SIT) { if (!away(a, me, 9) && !away(a, me, 4)) a.how = 'hands'; }
  }
  function people(dt, drawn) {
    if (!acts.size) return;
    const eye = game.eyeWorld();
    for (const [r, a] of acts) {
      const {p} = r, me = g.frames[r.place].toLocal(eye), w = a.was;
      // Who died lies there for good; who was hurt or talks to the guards goes on afterwards.
      if (p.dead || p.gone) { p.hands = 0; acts.delete(r); folk.free(r, 'watch'); continue; }
      if (busy(r)) { a.until = Math.max(a.until, g.t + 1); p.hands = Math.max(0, (p.hands ?? 0) - 3 * dt); continue; }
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
      // Who ran far enough goes down on the heels there.
      p.duck = clamp((p.duck ?? 0) + (run && !a.to ? 4 : -2) * dt, 0, 1);
      p.hands = clamp((p.hands ?? 0) + (a.how === 'hands' && !a.back ? 3.4 : -2.2) * dt, 0, 1);
      if (a.back && !a.to && p.duck <= 0 && p.hands <= 0 && (seated || Math.abs(turnTo(p.yaw, w.yaw)) < 0.06)) {
        // Who walked goes on from the step where he stopped.
        Object.assign(p, {x: w.x, z: w.z, yaw: w.yaw, pose: w.pose, amp: w.amp, ph: w.ph});
        acts.delete(r); folk.free(r, 'watch');
      }
    }
  }
  function clear() {
    for (const [r, a] of acts) { const w = a.was; if (!r.p.dead) Object.assign(r.p, {x: w.x, z: w.z, yaw: w.yaw, pose: w.pose, amp: w.amp, ph: w.ph, duck: 0}); r.p.hands = 0; folk.free(r, 'watch'); }
    acts.clear(); read = -1;
    for (const m of men) m.from = null;
  }
  return {
    men, acts, of, who, back, aimed, clear,
    step(dt, st, drawn) {
      news(st); duty(dt); people(dt, drawn);
    },
    tools: {add},
  };
}
