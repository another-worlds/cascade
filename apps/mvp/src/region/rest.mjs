// Sitting and lying down in the world: chairs, benches and beds (`seat` and
// `bed` spots). The eyes really go down onto the seat and up again (BODY-1,
// WORLD-2), the head turns, the hands go on working, time stays real. The
// core knows the pose and heals who rests (person.rs).
//
//   R.rest.sit(place, spot), .lie(place, spot), .up(), .state
//   R.rest.wakeIn(place, spot) — the player opens the eyes in this bed (a
//     story's start, after a death); .sitIn — a start on this seat
//   R.rest.off — how far the eyes lean from the seat (the pack on the table)
//
// `place` is a place's id, 'ship', or any frame ({toSys, toLocal, …}); `spot`
// is a spot's id or the spot itself, in that frame's metres: {id, pos: the top
// of the seat (of a bed: the middle of its top), yaw: degrees, 0 looks −z, +
// left (of a bed: from its foot to its head), exit: the feet beside it}.
//   R.rest.from(fn) — more seats and beds that the dot finds: fn() → a list
//     of {place, kind: 'sit' | 'lie', spot, lines?: () => [a, b]}
import * as THREE from 'three';
import {add, sub, mad, dot, dist, qYawPitch, qrot, yawPitchOf, clamp, D2R} from '../game/math.mjs';
import {BODY, eyeOf} from '../body.mjs';
import {surfaceBelow} from './hands/ray.mjs';

const easeIO = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const Q = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0]);
const toQ = (q) => [q.w, q.x, q.y, q.z];
const SIT = {eye: 0.75, s: 1.2, up: 0.85}, LIE = {eye: 0.15, s: 2.1, up: 1.6};

export function createRest(R) {
  const {g, game} = R;
  let cur = null; // {kind, place, spot, frame, phase: 'in'|'on'|'out', t, s, keys: [{t, eye, q}], since}

  const yawOf = (spot) => (spot.yaw ?? 0) * D2R;
  const front = (yaw) => [-Math.sin(yaw), 0, -Math.cos(yaw)];
  /** The frame of a place: a district's or the city's place, the ship, or the frame itself. */
  const frameOf = (place) => (place === 'ship' ? g.shipFrame : typeof place === 'string' ? g.frames[place] : place) ?? null;
  const spotOf = (place, spot) => (typeof spot === 'string' ? R.spot(place, spot)?.spot : spot);

  // ---- where a body stands: not in a wall, not in somebody
  const someone = (sys, r) => (R.squads?.people?.list ?? []).some((m) => m.pose !== 7 && dist(m.pos, sys) < r);
  const inside = (c, x, z, r) => { if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r; } return x + r > c.min[0] && x - r < c.max[0] && z + r > c.min[2] && z - r < c.max[2]; };
  /** Is there a solid within `r` of a point between two heights (the frame's metres)? */
  function solid(f, x, z, r, y0, y1) {
    for (const c of f.colliders?.(x - 1, z - 1, x + 1, z + 1) ?? []) if (c.type !== 'floor' && (c.type === 'box' ? c.min[1] : c.y0) < y1 && (c.type === 'box' ? c.max[1] : c.y1) > y0 && inside(c, x, z, r)) return true;
    return false;
  }
  /** Can the feet be put at `p` by who rises from `spot`: room for a body, a floor, nobody there, no wall between (`h` — over the seat or the bed). */
  function fits(f, spot, p, h) {
    if (solid(f, p[0], p[2], BODY.radius + 0.002, p[1] + BODY.step, p[1] + BODY.height - 0.02) || someone(f.toSys(p), 0.5)) return false;
    const y = surfaceBelow(f, [p[0], p[1] + 0.3, p[2]], 0.1, 0.9);
    if (y == null || Math.abs(y - p[1]) > 0.3) return false;
    for (let i = 1; i < 8; i++) { const k = i / 8; if (solid(f, spot.pos[0] + (p[0] - spot.pos[0]) * k, spot.pos[2] + (p[2] - spot.pos[2]) * k, 0.06, spot.pos[1] + h, spot.pos[1] + h + 0.25)) return false; }
    return true;
  }
  /** Where the feet go: the spot's own exit; where that is taken, where one came from; else round the seat. */
  function exitOf(c) {
    const {spot, frame: f} = c, H = c.kind === 'lie' ? 0.35 : 0.75, h = front(yawOf(spot)), own = spot.exit ?? add(spot.pos, [h[0] * 0.6, -0.46, h[2] * 0.6]);
    if (fits(f, spot, own, H)) return own;
    if (c.came && dist(c.came, spot.pos) < 1.5 && fits(f, spot, c.came, H)) return c.came;
    const a0 = Math.atan2(own[0] - spot.pos[0], own[2] - spot.pos[2]);
    for (const r of [0.75, 0.95, 1.2]) for (const a of [0.5, -0.5, 1.05, -1.05, 1.57, -1.57, 2.2, -2.2, Math.PI]) {
      const p = [spot.pos[0] + Math.sin(a0 + a) * r, own[1], spot.pos[2] + Math.cos(a0 + a) * r];
      if (fits(f, spot, p, H)) return p;
    }
    return own;
  }

  /** The eyes on a spot and the way they look there (the place's frame). */
  function rested(kind, spot) {
    const yaw = yawOf(spot);
    if (kind === 'sit') return {eye: add(mad(spot.pos, front(yaw), 0.03), [0, SIT.eye, 0]), q: qYawPitch(yaw, -0.06), limits: {yaw: 118 * D2R, up: 65 * D2R, down: 68 * D2R}};
    const h = front(yaw), z = spot.gaze; // from the feet to the head
    // A bunk by a window: the head lies turned to it on a high pillow (yaw from the feet, + left; degrees).
    if (z) return {eye: add(mad(spot.pos, h, 0.72), [0, LIE.eye + z.lift, 0]), q: qYawPitch(yaw + Math.PI + z.yaw * D2R, z.pitch * D2R), limits: {yaw: 85 * D2R, up: 78 * D2R, down: 40 * D2R}};
    return {eye: add(mad(spot.pos, h, 0.72), [0, LIE.eye, 0]), q: qYawPitch(yaw + Math.PI, 76 * D2R), limits: {yaw: 85 * D2R, up: 12 * D2R, down: 74 * D2R}};
  }
  /** On the edge of a bed, on the side of its exit: on the way down and up. */
  function edge(spot) {
    const ex = spot.exit ?? add(spot.pos, [1, -0.5, 0]), d = [ex[0] - spot.pos[0], 0, ex[2] - spot.pos[2]], h = front(yawOf(spot));
    const s = d[0] * h[2] - d[2] * h[0] > 0 ? 1 : -1, side = [h[2] * s, 0, -h[0] * s];
    const eye = add(mad(mad(spot.pos, h, 0.38), side, 0.30), [0, 0.72, 0]);
    // The eyes go to the open side and along the bed into the room, not at the next bunk's wall.
    const v = [side[0] * 0.55 - h[0], 0, side[2] * 0.55 - h[2]];
    return {eye, yaw: Math.atan2(-v[0], -v[2])};
  }

  function begin(kind, place, spot0) {
    const spot = spotOf(place, spot0), frame = frameOf(place);
    if (!spot || !frame || g.seated || g.anim || g.pose) return false;
    const h = R.hands.held();
    if (h && R.hands.ctx?.two?.(h.kind)) { R.toast('Руки заняты', 'X — поставить'); return true; }
    if (R.hands.ctx?.occupied.has(spot.id) || someone(frame.toSys(spot.pos), 0.55)) { R.toast('Место занято'); return true; }
    const came = g.frame === frame ? g.body.pos.slice() : null;
    if (g.frame !== frame) game.switchFrame(frame);
    if (kind === 'lie' && h) R.hands.ctx.stow({});
    g.crouch = false;
    const eye0 = eyeOf(g.body), q0 = qYawPitch(g.body.yaw, g.body.pitch), end = rested(kind, spot);
    const keys = [{t: 0, eye: eye0, q: Q(q0)}];
    if (kind === 'lie') { const e = edge(spot); keys.push({t: 0.52, eye: e.eye, q: Q(qYawPitch(near(e.yaw, g.body.yaw), -0.18))}); }
    else { const over = add(end.eye, [0, 0.52, 0]); keys.push({t: 0.42, eye: [(eye0[0] + over[0] * 3) / 4, (eye0[1] * 2 + over[1]) / 3, (eye0[2] + over[2] * 3) / 4], q: Q(qYawPitch(yawOf(spot), -0.35))}); }
    keys.push({t: 1, eye: end.eye, q: Q(end.q)});
    g.head = {yaw: 0, pitch: 0};
    g.body.vel = [0, 0, 0];
    g.pose = {kind, eye: eye0.slice(), q: q0, limits: {yaw: 0.5, up: 0.4, down: 0.4}};
    api.off = [0, 0, 0];
    cur = {kind, place, spot, frame, came, phase: 'in', t: 0, s: kind === 'lie' ? LIE.s : SIT.s, keys, end, since: g.t};
    R.sfx('rustle', {gain: 0.35});
    return true;
  }
  const near = (a, b) => { while (a - b > Math.PI) a -= 2 * Math.PI; while (b - a > Math.PI) a += 2 * Math.PI; return a; };

  function up() {
    if (!cur || cur.phase !== 'on') return !!cur;
    const {spot, kind} = cur, p = g.pose, look = toQ(Q(p.q).multiply(Q(qYawPitch(g.head.yaw, g.head.pitch))));
    const yp = yawPitchOf(qrot(look, [0, 0, -1]));
    const ex = exitOf(cur), e = edge(spot);
    let yaw = kind === 'lie' ? e.yaw : yp.yaw;
    yaw = near(yaw, yp.yaw);
    const pitch = clamp(kind === 'lie' ? -0.05 : yp.pitch, -0.5, 0.3), feet = ex.slice();
    const stand = [feet[0], feet[1] + BODY.eye, feet[2]];
    const keys = [{t: 0, eye: p.eye.slice(), q: Q(look)}];
    if (kind === 'lie') keys.push({t: 0.48, eye: e.eye, q: Q(qYawPitch(yaw, -0.2))});
    else keys.push({t: 0.45, eye: [(p.eye[0] * 2 + stand[0]) / 3, p.eye[1] + 0.34, (p.eye[2] * 2 + stand[2]) / 3], q: Q(qYawPitch(yaw, pitch - 0.18))});
    keys.push({t: 1, eye: stand, q: Q(qYawPitch(yaw, pitch))});
    g.head = {yaw: 0, pitch: 0};
    p.q = look; p.limits = {yaw: 0.35, up: 0.3, down: 0.3};
    Object.assign(cur, {phase: 'out', t: 0, s: kind === 'lie' ? LIE.up : SIT.up, keys, feet, yaw, pitch});
    R.sfx('rustle', {gain: 0.35});
    return true;
  }

  function wakeIn(place, spot0, kind = 'lie') {
    const spot = spotOf(place, spot0), frame = frameOf(place);
    if (!spot || !frame) return false;
    const end = rested(kind, spot);
    R.hands.empty();
    g.seated = false; g.anim = null; g.crouch = false;
    g.frame = frame; g.head = {yaw: 0, pitch: 0};
    g.body.pos = (spot.exit ?? spot.pos).slice(); g.body.vel = [0, 0, 0]; g.body.grounded = true; g.body.crouch = 0; g.body.yaw = kind === 'lie' ? edge(spot).yaw : yawOf(spot); g.body.pitch = 0;
    g.pose = {kind, eye: end.eye.slice(), q: end.q, limits: end.limits};
    api.off = [0, 0, 0];
    cur = {kind, place, spot, frame, phase: 'on', t: 0, s: 1, keys: [], end, since: g.t, woke: true};
    g.lastEye = null;
    return true;
  }

  // The dot finds seats and beds after things (they are big).
  let spots = null;
  const more = []; // lists of others: () => [{place, kind, spot, lines?}]
  /** A bed is long: the point of its middle line that the gaze goes by. The hood over the head of a bunk hides only that half. */
  function along(s, sys) {
    const f = frameOf(s.place), y = (s.spot.yaw ?? 0) * D2R, {eye, dir} = R.eyeDir();
    if (!f) return sys;
    const a = f.dirToSys([-Math.sin(y), 0, -Math.cos(y)]), w = sub(sys, eye), b = dot(a, dir), k = 1 - b * b;
    return k < 1e-3 ? sys : mad(sys, a, clamp((b * dot(dir, w) - dot(a, w)) / k, -0.7, 0.7));
  }
  const offer = (s, sys, out) => out.push({kind: 'seat', id: s.spot.id, p: s.kind === 'sit' ? sys : along(s, sys), r: s.kind === 'sit' ? 0.26 : 0.5, reach: 2.4, bias: 0.55, slack: 0.7, lines: s.lines ?? (() => [s.kind === 'sit' ? 'E — сесть' : 'E — лечь', '']), press: (code) => code === 'KeyE' && begin(s.kind, s.place, s.spot)});
  function focusOf(eye, out) {
    if (g.pose || g.seated) return;
    spots ??= [...R.spots('seat').map((s) => ({...s, kind: 'sit'})), ...R.spots('bed').map((s) => ({...s, kind: 'lie'}))].filter((s) => !R.hands.ctx.occupied.has(s.spot.id));
    for (const s of spots) if (dist(s.sys, eye) <= 2.6) offer(s, s.sys, out);
    // The seats of a frame that moves (a ship) have no fixed point in the system.
    for (const fn of more) for (const s of fn() ?? []) { const sys = frameOf(s.place)?.toSys(s.spot.pos); if (sys && dist(sys, eye) <= 2.6) offer(s, sys, out); }
  }

  const tq = new THREE.Quaternion();
  const api = {
    sit: (place, spot) => begin('sit', place, spot), lie: (place, spot) => begin('lie', place, spot), up, wakeIn,
    sitIn: (place, spot) => wakeIn(place, spot, 'sit'), off: [0, 0, 0],
    /** Where the feet would go now (for the bots): the frame's metres. */
    exit: () => (cur ? exitOf(cur) : null),
    get state() { return cur && cur.phase === 'on' ? cur.kind : cur ? 'moving' : null; },
    get spot() { return cur?.spot ?? null; },
    get at() { return cur ? {place: typeof cur.place === 'string' ? cur.place : cur.frame.id, spot: cur.spot.id} : null; },
    from(fn) { more.push(fn); },
    bind() { R.hands.addFocus(focusOf); },
    press(code) {
      if (!cur || R.hands.pack.on) return false; // the pack on the lap comes first
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'].includes(code)) { up(); return true; }
      if (code === 'KeyE' && !R.hands.focus && !R.hands.busy) { up(); return true; }
      return cur.phase !== 'on';
    },
    prompt() {
      if (!cur || cur.phase !== 'on' || R.hands.focus || R.hands.pack.on) return null;
      if (cur.kind === 'lie') return ['E — встать', R.st.person?.health < 100 ? 'лёжа раны заживают вдвое быстрее' : ''];
      return g.t - cur.since < 5 ? ['E или шаг — встать', ''] : null;
    },
    step(dt) {
      if (!cur) return;
      // Somebody else took the body (a jump of the debugger, a vehicle).
      if (!g.pose || (g.pose.kind !== 'sit' && g.pose.kind !== 'lie') || g.frame !== cur.frame) { cur = null; return; }
      const p = g.pose;
      if (cur.phase === 'on') {
        // The first word in a bed is how to get up, not where one is.
        if (cur.kind === 'lie' && g.toast?.a.startsWith('На месте')) g.toast = null;
        const b = Math.sin((g.t - cur.since) * 1.5) * 0.0025;
        for (let i = 0; i < 3; i++) p.eye[i] = cur.end.eye[i] + api.off[i];
        p.eye[1] += b;
        return;
      }
      cur.t += dt;
      const x = clamp(cur.t / cur.s, 0, 1), K = cur.keys;
      let i = 0; while (i + 2 < K.length && x > K[i + 1].t) i++;
      const a = K[i], b = K[i + 1], k = easeIO((x - a.t) / (b.t - a.t));
      for (let j = 0; j < 3; j++) p.eye[j] = a.eye[j] + (b.eye[j] - a.eye[j]) * k;
      p.q = toQ(tq.copy(a.q).slerp(b.q, k));
      if (x < 1) return;
      if (cur.phase === 'in') {
        cur.phase = 'on'; cur.since = g.t; p.q = cur.end.q; p.limits = cur.end.limits;
        R.sfx('seat', {gain: 0.3});
      } else {
        // On the feet again: the same eyes.
        const yp = yawPitchOf(qrot(toQ(Q(p.q).multiply(Q(qYawPitch(g.head.yaw, g.head.pitch)))), [0, 0, -1]));
        g.body.pos = cur.feet.slice(); g.body.vel = [0, 0, 0]; g.body.grounded = true; g.body.crouch = 0;
        g.body.yaw = yp.yaw; g.body.pitch = clamp(yp.pitch, -1.4, 1.4);
        g.head = {yaw: 0, pitch: 0};
        g.pose = null; cur = null;
        R.sfx('step', {surface: 'concrete', gain: 0.4, k: 0.4});
      }
    },
    jumps: [
      {id: 'hands_table', label: 'Столовая «Перевала»: чашки, паёк, сесть за стол', group: 'district', at: {place: 'hub', x: -67.35, z: -26.75, look: [-67.8, 0.78, -28.6]}},
    ],
  };
  return api;
}
