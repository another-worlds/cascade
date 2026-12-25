// The navigator on the driver's own screen (BODY-3, ADR 0112): the map lies
// with the way ahead up, one's own arrow stands low in it. `createNav` gathers
// plain numbers, `drawNav` draws them. The way is the wristband's
// (wrist/map/route.mjs), no second one is counted here. On the map are only
// those who say their names (region/voice.rs) and what was called on the
// radio: the trucks that broke down. The scale has three steps and never
// crawls by itself: near in a yard and before a turn, else the road.
import {qrot, dot, clamp} from '../../game/math.mjs';

/** Pixels of the page to a metre: the yard, the road, the district. */
export const ZOOM = [0.42, 0.15, 0.052];
const BAR = [200, 500, 2000]; // the scale's stick, metres
export const ZOOM_RU = ['двор', 'дорога', 'округ'];
/** So much of the charge is not counted on, percent. */
const SPARE = 5;

export function createNav(R) {
  const {data} = R;
  let step = null, auto = 1, since = 0;
  const known = () => R.game.g.devices.wrist?.state?.roadKnown ?? ((r) => !r.hidden);
  return {
    /** The finger: the next scale; after the farthest one it chooses itself again. */
    zoom() { step = step === null ? 0 : step === ZOOM.length - 1 ? null : step + 1; },
    get manual() { return step !== null; },
    /** Plain numbers for the page: c the vehicle, s its state, guide of the wristband or null. */
    state(c, s, guide) {
      const f = qrot(c.q, [0, 0, -1]), [e, , so] = R.geo.axes(s.x, s.z), at = R.geo.xz(c.pos);
      let a = dot(f, e), b = dot(f, so); const l = Math.hypot(a, b) || 1; a /= l; b /= l;
      const near = data.nodes.filter((n) => !n.hidden).map((n) => ({n, d: Math.hypot(n.gate[0] - at[0], n.gate[1] - at[1])})).sort((p, q) => p.d - q.d)[0] ?? null;
      const turn = guide?.turn, bends = turn && (turn.dir === 'left' || turn.dir === 'right');
      // Near: in a yard, at the end, before a turn. It changes at most once in three seconds.
      const close = (near && near.d < 170 && Math.abs(c.v) < 9) || (guide && guide.dist < 220) || (bends && turn.in < 150), t = R.g.t;
      if ((close ? 0 : 1) !== auto && t - since > 3) { auto = close ? 0 : 1; since = t; }
      const V = R.st.voice ?? {heard: [], lost: []}, J = R.st.calls ?? {};
      const km = c.def.km ?? 0, need = guide && km ? Math.ceil(guide.dist / 1000 / km * 100 * 1.3) : 0;
      return {
        at, head: [a, b], step: step ?? auto, manual: step !== null,
        roads: (data.roads ?? []).filter(known()), nodes: data.nodes.filter((n) => !n.hidden),
        route: guide?.pts ?? null, i: guide?.i ?? 0, dest: guide?.at ?? null,
        cars: V.heard, lost: V.lost.map((h) => ({...h, min: Math.floor((R.st.t - h.t) / 60)})),
        broken: [...J.jobs ?? [], ...J.busy ?? []].map((j) => ({x: j.x, z: j.z})),
        near: near && {name: near.n.short ?? near.n.name, dist: near.d}, eta: guide?.eta ?? null,
        turnRoad: guide?.turnRoad ?? null, need, enough: !guide || !km || (s.energy ?? 0) - SPARE >= need,
      };
    },
  };
}

/** What of the map a redraw depends on: as coarse as its pixels. */
export function navKey(M) {
  if (!M) return '';
  const k = ZOOM[M.step], q = (v) => Math.round(v * k / 1.5);
  return [M.step, M.manual, q(M.at[0]), q(M.at[1]), Math.round(Math.atan2(M.head[0], -M.head[1]) * 57.3), M.cars.map((h) => `${h.id}${q(h.x)},${q(h.z)}`).join(), M.lost.map((h) => h.id + h.min).join(), M.broken.length, M.mark ? `${q(M.mark.x)},${q(M.mark.z)}` : '', M.route?.length ?? 0, Math.round((M.eta ?? 0) / 20), M.need, M.enough].join('|');
}

/** The map into its rectangle of the page. p: the page's pen (dash.mjs), C: the machine's colours. */
export function drawNav(c, p, r, M, C) {
  const k = ZOOM[M.step], cx = r.x + r.w / 2, cy = r.y + r.h * 0.72, [fx, fz] = M.head;
  const px = (x, z) => { const dx = x - M.at[0], dz = z - M.at[1]; return [cx + (dz * fx - dx * fz) * k, cy - (dx * fx + dz * fz) * k]; };
  const inside = (q, m = 0) => q[0] > r.x - m && q[0] < r.x + r.w + m && q[1] > r.y - m && q[1] < r.y + r.h + m;
  c.save(); c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 10); c.clip();
  c.fillStyle = C.panel; c.fillRect(r.x, r.y, r.w, r.h);
  c.lineCap = c.lineJoin = 'round';
  const far = (r.w + r.h) / k, line = (pts, from = 0, skip = 1) => {
    // Only the stretch that is near the glass.
    c.beginPath();
    let on = false;
    for (let i = from; i < pts.length; i += i < pts.length - 1 ? Math.min(skip, pts.length - 1 - i) : 1) {
      const q = pts[i];
      if (Math.abs(q[0] - M.at[0]) + Math.abs(q[1] - M.at[1]) > far * 1.5) { on = false; continue; }
      const [x, y] = px(q[0], q[1]);
      if (on) c.lineTo(x, y); else c.moveTo(x, y);
      on = true;
    }
  };
  // The roads: the main ones wide, a track in dashes.
  const skip = M.step === 2 ? 4 : M.step === 1 ? 2 : 1, wide = {main: 13, side: 9, track: 5}, thin = M.step === 2 ? 0.55 : 1;
  for (const road of M.roads) {
    line(road.pts, 0, skip);
    c.setLineDash(road.class === 'track' ? [12, 14] : []);
    c.strokeStyle = C.line; c.lineWidth = (wide[road.class] ?? 9) * thin + 5; c.stroke();
    c.strokeStyle = C.faint; c.lineWidth = (wide[road.class] ?? 9) * thin; c.stroke();
  }
  c.setLineDash([]);
  if (M.route) { line([M.at, ...M.route.slice(M.i + 1)], 0, 1); c.strokeStyle = C.bg; c.lineWidth = 17 * Math.max(0.7, thin); c.stroke(); c.strokeStyle = C.cyan; c.lineWidth = 9 * Math.max(0.7, thin); c.stroke(); }
  // Words do not lie on each other: whoever comes first keeps his place.
  const taken = [[cx - 40, cy - 46, 80, 92], [r.x, r.y + r.h - 50, 24 + BAR[M.step] * k, 50], [r.x + r.w - 56, r.y, 56, 58]];
  const free = (b) => b[0] > r.x + 4 && b[0] + b[2] < r.x + r.w - 4 && b[1] > r.y + 4 && b[1] + b[3] < r.y + r.h - 4 && !taken.some((t) => b[0] < t[0] + t[2] && t[0] < b[0] + b[2] && b[1] < t[1] + t[3] && t[1] < b[1] + b[3]);
  const word = (s, x, y, size, col) => {
    p.font(size, 650);
    const w = c.measureText(s).width;
    for (const [ax, ay] of [[x + 20, y + size * 0.36], [x - 20 - w, y + size * 0.36], [x - w / 2, y - 22], [x - w / 2, y + 20 + size * 0.75]]) {
      const b = [ax - 4, ay - size * 0.82, w + 8, size * 1.08];
      if (!free(b)) continue;
      taken.push(b);
      c.strokeStyle = C.bg; c.lineWidth = 7; c.strokeText(s, ax, ay); p.text(s, ax, ay, size, col, {weight: 650});
      return;
    }
  };
  // Where one goes: a flag, at the edge of the glass when it is farther.
  if (M.dest) {
    let q = px(...M.dest), out = !inside(q, -16);
    if (out) { const dx = q[0] - cx, dy = q[1] - cy, t = Math.min((dx > 0 ? r.x + r.w - 18 - cx : r.x + 18 - cx) / (dx || 1e-9), (dy > 0 ? r.y + r.h - 18 - cy : r.y + 18 - cy) / (dy || 1e-9)); q = [cx + dx * t, cy + dy * t];
      // Beyond the glass: only the way to it.
      c.save(); c.translate(...q); c.rotate(Math.atan2(dx, -dy)); c.beginPath(); c.moveTo(0, -15); c.lineTo(15, 10); c.lineTo(-15, 10); c.closePath(); c.lineWidth = 7; c.strokeStyle = C.bg; c.stroke(); c.fillStyle = C.cyan; c.fill(); c.restore();
    } else { c.fillStyle = C.bg; c.beginPath(); c.arc(q[0], q[1], 17, 0, 7); c.fill(); c.strokeStyle = C.cyan; c.lineWidth = 5; c.stroke(); c.fillStyle = C.cyan; c.beginPath(); c.arc(q[0], q[1], 6, 0, 7); c.fill(); }
    taken.push([q[0] - 18, q[1] - 18, 36, 36]);
  }
  // What was called on the radio: a truck that stands.
  for (const b of M.broken) {
    const [x, y] = px(b.x, b.z);
    if (!inside([x, y], -10)) continue;
    c.fillStyle = C.amber; c.strokeStyle = C.bg; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - 17); c.lineTo(x + 17, y + 13); c.lineTo(x - 17, y + 13); c.closePath(); c.stroke(); c.fill();
    p.text('!', x, y + 10, 25, C.bg, {align: 'center', weight: 800}); taken.push([x - 18, y - 18, 36, 34]);
  }
  // Who says his name: an arrow the way he drives; the nearest two with it.
  const seen = M.cars.map((h) => ({h, q: px(h.x, h.z), d: Math.hypot(h.x - M.at[0], h.z - M.at[1])})).filter((o) => inside(o.q, -8) && !M.broken.some((b) => Math.hypot(b.x - o.h.x, b.z - o.h.z) < 25)).sort((a, b) => a.d - b.d);
  for (const {h, q} of seen) {
    const dx = -Math.sin(h.yaw), dz = -Math.cos(h.yaw), a = Math.atan2(dz * fx - dx * fz, dx * fx + dz * fz);
    c.save(); c.translate(q[0], q[1]); c.rotate(a); c.beginPath(); c.moveTo(0, -15); c.lineTo(11, 12); c.lineTo(0, 6); c.lineTo(-11, 12); c.closePath(); c.strokeStyle = C.bg; c.lineWidth = 5; c.stroke(); c.fillStyle = C.text; c.fill(); c.restore();
    taken.push([q[0] - 14, q[1] - 14, 28, 28]);
  }
  // Where a name was heard last: not where he is now.
  for (const h of M.lost.slice(0, 3)) {
    const [x, y] = px(h.x, h.z);
    if (!inside([x, y], -14)) continue;
    c.strokeStyle = C.dim; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + 13, y + 11); c.lineTo(x - 13, y + 11); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(x - 17, y + 15); c.lineTo(x + 17, y - 17); c.stroke();
    taken.push([x - 16, y - 16, 32, 32]);
    if (h.min > 0) word(`${h.name}, ${h.min} мин`, x, y, 30, C.dim);
  }
  // The places by their names, the near ones first.
  for (const n of M.nodes.map((q) => ({q, d: Math.hypot(q.gate[0] - M.at[0], q.gate[1] - M.at[1])})).sort((a, b) => a.d - b.d).slice(0, 6)) {
    const [x, y] = px(...n.q.gate);
    if (!inside([x, y], -6)) continue;
    p.box(x - 9, y - 9, 18, 18, C.bg, 4); p.box(x - 6, y - 6, 12, 12, C.text, 3);
    word(n.q.short ?? n.q.name, x, y, 36, C.text);
  }
  for (const {h, q} of seen.slice(0, 2)) word(h.name, q[0], q[1], 32, C.dim);
  // What the second one has shown: the corners of his glass.
  if (M.mark) {
    const [x, y] = px(M.mark.x, M.mark.z);
    if (inside([x, y], -12)) { c.strokeStyle = C.amber; c.lineWidth = 5; for (const i of [-1, 1]) for (const j of [-1, 1]) { c.beginPath(); c.moveTo(x + i * 20, y + j * 9); c.lineTo(x + i * 20, y + j * 20); c.lineTo(x + i * 9, y + j * 20); c.stroke(); } }
  }
  // One's own arrow, always up.
  c.save(); c.translate(cx, cy); c.beginPath(); c.moveTo(0, -27); c.lineTo(20, 20); c.lineTo(0, 9); c.lineTo(-20, 20); c.closePath(); c.strokeStyle = C.bg; c.lineWidth = 8; c.stroke(); c.fillStyle = C.green; c.fill(); c.restore();
  // The scale's stick, and where the north is.
  const m = BAR[M.step], w = m * k, X = r.x + 16, Y = r.y + r.h - 14;
  c.strokeStyle = C.bg; c.lineWidth = 8; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + w, Y); c.stroke();
  c.strokeStyle = C.dim; c.lineWidth = 3; c.beginPath(); c.moveTo(X, Y - 8); c.lineTo(X, Y); c.lineTo(X + w, Y); c.lineTo(X + w, Y - 8); c.stroke();
  p.text(m < 1000 ? `${m} м` : `${m / 1000} км`, X + 8, Y - 10, 28, C.dim, {weight: 600});
  const N = [r.x + r.w - 30, r.y + 32], na = Math.atan2(-fx, -fz);
  c.save(); c.translate(...N); c.rotate(na); c.fillStyle = C.dim; c.beginPath(); c.moveTo(0, -24); c.lineTo(8, -8); c.lineTo(-8, -8); c.closePath(); c.fill(); c.restore();
  p.text('С', N[0], N[1] + 11, 28, C.dim, {align: 'center', weight: 700});
  c.restore();
  c.strokeStyle = C.line; c.lineWidth = 3; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 10); c.stroke();
}

/** The sign of the next turn: an arrow that bends as the road does. */
export function drawTurn(c, x, y, size, dir, angle, col) {
  const a = clamp(Math.abs(angle ?? 0), 0.5, 2.6) * (dir === 'left' ? -1 : 1), s = size / 64;
  c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = c.fillStyle = col; c.lineWidth = 11; c.lineCap = c.lineJoin = 'round';
  if (dir === 'arrive') { c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); c.restore(); return; }
  const on = dir === 'left' || dir === 'right', ex = on ? Math.sin(a) * 24 : 0, ey = on ? -2 - Math.cos(a) * 24 : -22, t = on ? a : 0;
  c.beginPath(); c.moveTo(0, 30); if (on) { c.lineTo(0, -2); c.lineTo(ex, ey); } else c.lineTo(0, -14); c.stroke();
  c.translate(ex, ey); c.rotate(t); c.beginPath(); c.moveTo(0, -18); c.lineTo(17, 6); c.lineTo(-17, 6); c.closePath(); c.fill(); c.restore();
}
