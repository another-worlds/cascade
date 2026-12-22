// The main flight display: a combiner glass that stands on the dash before
// the pilot (BODY-3: a device, seen where the glass is; from beside the seat
// it is a plate of glass with a frame). The marks are of light far away: they
// stay on what they mark when the head moves.
//
//   middle  the nose's cross, the way the ship flies, the horizon, the
//           target, the corridor's squares, the selected place, one warning
//   left    speed with its limits, throttle, boost, heat, G
//   right   height over the ground or the pad, sink, guns
//   top     course; bottom: modes, drift by the pad, the quantum drive
import * as THREE from 'three';
import {EYE} from '../ship.mjs';
import {MODE} from '../game/frames.mjs';
import {add, sub, mad, norm, len, dot, cross, qunrot, clamp, dist} from '../game/math.mjs';
import {fmtDist, fmtTime, groups} from '../mfd.mjs';
import {createVector} from './vector.mjs';

/** Pixels of a 1080-line frame in one unit of tan at the seat's field of view (75°). */
const F = 1080 / 2 / Math.tan(37.5 * Math.PI / 180);
const D = 0.72, PX = D / F;
/** The glass, pixels from the nose. */
const X = 412, Y0 = -152, Y1 = 268;
export const INK = {w: [0.8, 0.95, 1], g: [0.4, 0.95, 0.58], c: [0.33, 0.85, 1], a: [1, 0.72, 0.26], r: [1, 0.34, 0.3], m: [1, 0.42, 0.85], d: [0.52, 0.66, 0.72]};
const R2D = 180 / Math.PI;
const ru = (v, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−');

export function createHud({game, view, work, C}) {
  const W = work.W, g = game.g, {w, g: green, c: cyan, a: amber, r: red, m: magenta, d: dim} = INK;
  const root = new THREE.Group();
  root.name = 'cockpit-hud';
  root.position.set(EYE[0], EYE[1], EYE[2] - D);
  view.ship.group.add(root);

  // ---- the device itself: glass, a foot on the dash, a thin frame, the lens
  const frameMat = new THREE.MeshStandardMaterial({color: 0x23282d, roughness: 0.5, metalness: 0.3});
  const glassMat = new THREE.MeshBasicMaterial({color: 0xa8dcff, transparent: true, opacity: 0.032, depthWrite: false, side: THREE.DoubleSide});
  const cut = 34 * PX, hx = (X + 6) * PX, y0 = (Y0 - 4) * PX, y1 = (Y1 + 4) * PX;
  const shape = new THREE.Shape([[-hx, y0], [hx, y0], [hx, y1 - cut], [hx - cut, y1], [-hx + cut, y1], [-hx, y1 - cut]].map((p) => new THREE.Vector2(...p)));
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(shape), glassMat);
  glass.name = 'hud-glass'; glass.renderOrder = 6; glass.userData.noCast = true;
  root.add(glass);
  const bars = [
    [[-hx, y0 - 0.006, 0], [2 * hx, 0.012, 0.014]],
    [[-hx - 0.004, y0 - 0.012, 0], [0.007, 0.12, 0.012]], [[hx - 0.003, y0 - 0.012, 0], [0.007, 0.12, 0.012]],
    [[-0.07, y0 - 0.05, -0.012], [0.14, 0.045, 0.05]],
  ].map(([p, s]) => { const q = new THREE.BoxGeometry(...s); q.translate(p[0] + s[0] / 2, p[1] + s[1] / 2, p[2]); return q; });
  const pos = [], nor = [], ind = [];
  for (const q of bars) { const b = pos.length / 3; pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); for (const i of q.index.array) ind.push(b + i); }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); fg.setIndex(ind);
  const frame = new THREE.Mesh(fg, frameMat);
  frame.name = 'cockpit-hud-frame';
  root.add(frame);
  const V = createVector(root, {name: 'hud', px: PX, max: 1400});
  V.mesh.position.z = 0.0015;

  // ---- directions onto the glass, from where the eyes are now
  const P = {x: 0, y: 0, front: true};
  /** A ship-local direction (or a far point as a direction) → P on the glass. */
  function aim(d) {
    const e = g.sway?.p ?? [0, 0, 0];
    if (d[2] > -1e-3) { P.front = false; const l = Math.hypot(d[0], d[1]) || 1; P.x = d[0] / l * 2000; P.y = d[1] / l * 2000; return P; }
    const t = (D + e[2]) / -d[2];
    P.x = (e[0] + d[0] * t) / PX; P.y = (e[1] + d[1] * t) / PX; P.front = true;
    return P;
  }
  const inside = (p, mx = 296, a = -96, b = 176) => p.front && Math.abs(p.x) < mx && p.y > a && p.y < b;
  /** Held at the window's edge: {x, y, out}. */
  function hold(p, mx = 286, a = -92, b = 172) {
    if (inside(p, mx, a, b)) return {x: p.x, y: p.y, out: false};
    const cy = (a + b) / 2, dx = p.x, dy = p.y - cy;
    const k = Math.min(mx / Math.max(1e-6, Math.abs(dx)), (b - a) / 2 / Math.max(1e-6, Math.abs(dy)));
    return {x: dx * k, y: cy + dy * k, out: true, ang: Math.atan2(dy, dx)};
  }
  const local = (p) => qunrot(game.ship.q, sub(p, game.ship.pos));

  // ---- tapes
  function tape(x, side, value, unitPx, step, label, y = 40, h = 122) {
    // side −1: numbers to the left of the line.
    V.clip([x - 100, y - h, x + 100, y + h]);
    V.line(x, y - h, x, y + h, 1.5, dim, 0.8);
    const lo = value - h / unitPx, hi = value + h / unitPx;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      if (v < 0) continue;
      const q = y + (v - value) * unitPx, big = Math.round(v / step) % label === 0;
      V.line(x, q, x + side * (big ? 14 : 8), q, 1.6, w, big ? 0.9 : 0.5);
      if (big && (q - y > 58 || q - y < -74)) V.text(v >= 10_000 ? `${Math.round(v / 1000)}к` : groups(v), x + side * 20, q - 8, 23, w, -side, 0.78);
    }
    V.clip(null);
  }
  function box(x, y, s, color, side) {
    const bw = Math.max(92, V.width(s, 38) + 18);
    const x0 = side < 0 ? x - 10 - bw : x + 10;
    V.shade(x0, y - 21, bw, 42, 0.5);
    V.rect(x0, y - 21, bw, 42, 2, color, 0.95);
    V.text(s, x0 + bw / 2, y - 14, 38, color, 0);
    V.tri(side < 0 ? x0 + bw : x0, y - 7, side < 0 ? x0 + bw : x0, y + 7, x, y, color, 0.95);
    return bw;
  }
  function gauge(x, y, width, k, name, color, mark = null) {
    V.text(name, x, y, 23, dim, -1, 0.95);
    const q = x + 86;
    V.rect(q, y - 1, width, 16, 1.4, dim, 0.8);
    V.fill(q + 2.5, y + 1.5, (width - 5) * clamp(k, 0, 1), 11, color, 0.92);
    if (mark != null) V.line(q + width * mark, y - 5, q + width * mark, y + 19, 2, w, 0.9);
  }

  function draw(dt) {
    const S = game.ship, st = W.st, t = g.t;
    const on = (g.seated || g.anim) && C.live > 0;
    V.uK.value = 1.12 * C.live * (C.flicker ?? 1);
    V.begin();
    if (!on) { V.end(); return; }
    V.shade(-X, Y0 + 4, 2 * X, 62, 0.34); // the foot of the glass is smoked: its marks are read over a lit wall too
    const M = C.flight, Y = st.systems, sp = S.speed, at = st.atc;
    const vl = qunrot(S.q, S.vel);
    const travel = S.mode === MODE.travel, landed = S.mode === MODE.landed;

    // ---- the horizon and the ladder
    if (M.up && !travel) {
      const u = qunrot(S.q, M.up), s = -u[2]; // the nose's height over the horizon: sine
      if (Math.abs(s) < 0.985) {
        const f = norm(sub([0, 0, -1], u.map((v) => v * s))), r = cross(f, u), pitch = Math.asin(clamp(s, -1, 1)) * R2D;
        V.clip([-232, -96, 232, 176]);
        const at1 = (e, az) => { const c = Math.cos(e / R2D), q = add(add(f.map((v) => v * c * Math.cos(az / R2D)), r.map((v) => v * c * Math.sin(az / R2D))), u.map((v) => v * Math.sin(e / R2D))); const p = aim(q); return p.front ? [p.x, p.y] : null; };
        for (let e = -60; e <= 60; e += 10) {
          if (Math.abs(e - pitch) > 22) continue;
          const zero = e === 0;
          for (const k of [-1, 1]) {
            const a = at1(e, k * (zero ? 3.4 : 4.4)), b = at1(e, k * (zero ? 17 : 8.6));
            if (!a || !b) continue;
            if (e >= 0) V.line(a[0], a[1], b[0], b[1], zero ? 2 : 1.6, zero ? green : w, zero ? 0.85 : 0.5);
            else for (let i = 0; i < 4; i++) V.line(a[0] + (b[0] - a[0]) * i / 4, a[1] + (b[1] - a[1]) * i / 4, a[0] + (b[0] - a[0]) * (i + 0.6) / 4, a[1] + (b[1] - a[1]) * (i + 0.6) / 4, 1.6, w, 0.5);
            if (!zero && k > 0) V.text(String(Math.abs(e)), b[0] + 8, b[1] - 8, 23, w, -1, 0.6);
          }
        }
        V.clip(null);
      }
    }

    // ---- the corridor: squares along its axis, the way to the deck
    const berth = C.traffic.info?.berth;
    if (berth && at && ['cleared', 'corridor', 'warned'].includes(at.phase) && !landed) {
      const fr = g.frames[berth.place], col = at.phase === 'warned' ? red : at.phase === 'corridor' ? green : cyan;
      const ax = norm([0, berth.slope, 1]), o = [berth.from[0], berth.from[1] + berth.slope * berth.z0, berth.z0], upA = norm([0, 1, -berth.slope]);
      const l = fr.toLocal(S.pos), s0 = clamp(dot(sub(l, o), ax), 0, at.length);
      for (let i = 0, s = Math.floor((s0 - 12) / 60) * 60; i < 9 && s >= 0; i++, s -= 60) {
        const mid = mad(o, ax, s), k = [];
        for (const [a, b] of [[-7, -4.6], [7, -4.6], [7, 4.6], [-7, 4.6]]) {
          const p = aim(local(fr.toSys(add(add(mid, [a, 0, 0]), upA.map((v) => v * b)))));
          if (!p.front) { k.length = 0; break; }
          k.push(p.x, p.y);
        }
        if (!k.length) continue;
        V.clip([-300, -110, 300, 190]);
        V.path(k, true, i === 0 ? 2.4 : 1.7, col, (at.phase === 'warned' && (t * 5) % 2 < 1 ? 0.35 : 1) * (0.85 - i * 0.08));
        V.clip(null);
      }
    }

    // ---- the nose's cross
    if (!travel) {
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) V.line(x * 7, y * 7, x * 17, y * 17, 2, w, 0.95);
    }

    // ---- the way the ship flies
    if (sp > 0.6 && !travel && !landed) {
      const back = vl[2] > 0, p = hold(aim(back ? vl.map((v) => -v) : vl), 226, -84, 122);
      const col = p.out ? amber : green, a = p.out ? 0.75 : 1;
      V.circle(p.x, p.y, 14, 2.4, col, a);
      if (back) { V.line(p.x - 10, p.y - 10, p.x + 10, p.y + 10, 2.2, col, a); V.line(p.x - 10, p.y + 10, p.x + 10, p.y - 10, 2.2, col, a); } else {
        V.line(p.x - 14, p.y, p.x - 30, p.y, 2.4, col, a); V.line(p.x + 14, p.y, p.x + 30, p.y, 2.4, col, a); V.line(p.x, p.y + 14, p.x, p.y + 23, 2.4, col, a);
      }
    }

    // ---- what is marked: the target, the pad, the chosen place
    W.hudTarget = false;
    const foe = W.pirates?.list?.find((q) => !['idle', 'destroyed'].includes(q.state));
    if (foe && !travel) {
      const d = local(foe.pos), far = len(d), p = hold(aim(d), 240, -84, 164), rate = -dot(sub(foe.vel, S.vel), norm(sub(foe.pos, S.pos)));
      if (p.out) {
        const q = p.ang, x = p.x, y = p.y;
        V.tri(x + 20 * Math.cos(q), y + 20 * Math.sin(q), x + 14 * Math.cos(q + 2.4), y + 14 * Math.sin(q + 2.4), x + 14 * Math.cos(q - 2.4), y + 14 * Math.sin(q - 2.4), red);
        V.text(fmtDist(far), x - 26 * Math.sign(x), y - 34, 24, red, Math.sign(x));
      } else {
        W.hudTarget = true;
        const h = clamp(13 / far * F, 20, 110), e = h * 0.4;
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { V.line(p.x + a * h, p.y + b * h, p.x + a * (h - e), p.y + b * h, 2.4, red); V.line(p.x + a * h, p.y + b * h, p.x + a * h, p.y + b * (h - e), 2.4, red); }
        V.text(fmtDist(far), p.x + h + 8, p.y + h - 14, 26, red);
        V.text(`${rate >= 0 ? '→←' : '←→'} ${Math.abs(rate).toFixed(0)}`, p.x + h + 8, p.y + h - 42, 23, w, -1, 0.85);
        V.rect(p.x - h, p.y + h + 8, 2 * h, 8, 1.2, cyan, 0.9); V.fill(p.x - h + 1.5, p.y + h + 9.5, (2 * h - 3) * clamp((foe.shield_pct ?? 0) / 100, 0, 1), 5, cyan);
        V.rect(p.x - h, p.y + h + 20, 2 * h, 8, 1.2, red, 0.9); V.fill(p.x - h + 1.5, p.y + h + 21.5, (2 * h - 3) * clamp((foe.hull_pct ?? 0) / 100, 0, 1), 5, red);
      }
    }
    const mark = (sys, name, col) => {
      const d = local(sys), p = aim(d);
      if (!inside(p, 290, -90, 168)) return;
      V.path([p.x, p.y + 9, p.x + 9, p.y, p.x, p.y - 9, p.x - 9, p.y], true, 2, col);
      V.text(name, p.x + 16, p.y + 1, 23, col, -1, 0.95);
      V.text(fmtDist(len(d)), p.x + 16, p.y - 23, 23, w, -1, 0.8);
    };
    if (!travel && !landed && berth && at && ['cleared', 'corridor', 'warned'].includes(at.phase) && at.distance_m > 60) mark(g.frames[berth.place].toSys(berth.center), berth.number, green);
    const dest = g.dests[g.sel];
    if (dest && !g.qtMode && S.mode === MODE.flight && dist(dest.pos, S.pos) > 2000 && !foe) mark(dest.pos, dest.name, magenta);

    // ---- the quantum drive
    if (g.qtMode || S.mode === MODE.spool || S.mode === MODE.calib || travel) {
      let a = '', k = null, col = magenta;
      if (S.mode === MODE.spool) { k = S.spool / Math.max(1, S.spoolTotal); a = 'РАЗГОН ПРИВОДА'; } else if (S.mode === MODE.calib) { k = S.calib / 5; a = S.aligned ? 'КАЛИБРОВКА' : 'НАВЕДИТЕ НОС'; if (!S.aligned) col = amber; } else if (travel) { k = S.progress; a = `${groups(S.qtSpeed / 1000)} КМ/С`; } else if (dest) { a = g.lastReason ? g.lastReason.toUpperCase() : 'НОС НА МЕТКУ · B'; if (g.lastReason) col = amber; }
      if (a) { const q = Math.max(300, V.width(a, 26) + 24); V.shade(-q / 2, -84, q, k == null ? 34 : 46, 0.42); V.text(a, 0, -72, 26, col, 0); }
      if (k != null) { V.rect(-130, -100 + 18, 260, 8, 1.2, col, 0.9); V.fill(-128.5, -80.5, 257 * clamp(k, 0, 1), 5, col); }
      if (travel && dest) V.text(`${dest.name} · ${fmtDist(dist(dest.pos, S.pos))}`, 0, 118, 26, w, 0);
    }

    // ---- left: speed
    const tx = -276;
    const slow = sp < 24, unit = slow ? 7 : sp < 420 ? 0.85 : 0.28;
    if (!travel) {
      tape(tx, -1, sp, unit, slow ? 1 : sp < 420 ? 10 : 50, 5);
      V.clip([tx - 30, -82, tx + 34, 162]);
      const lim = (v, col, wide) => { const q = 40 + (v - sp) * unit; V.line(tx, q, tx + wide, q, 3, col); V.line(tx + wide, q - 6, tx + wide, q + 6, 3, col); };
      if (!landed) lim(S.limitFwd, S.boosting ? amber : green, 16);
      // The pilot's own limit and what he asks for now.
      if (g.flight[8] > 0) lim(g.flight[8], cyan, 26);
      if (g.coupled && !landed) { const ask = Math.abs(g.flight[2]) * Math.min(S.limitFwd, g.flight[8] || 1e9), q = 40 + (ask - sp) * unit; V.tri(tx + 2, q, tx + 14, q + 7, tx + 14, q - 7, cyan, 0.95); }
      V.clip(null);
      box(tx, 40, sp < 9.95 ? ru(sp) : groups(sp), sp > S.limitFwd * 1.04 && !landed ? amber : w, -1);
      V.text('м/с', tx - 14, 70, 23, dim, 1);
      const G = len(S.acc) / 9.81;
      if (G > 1.5) V.text(`${ru(G)} g`, tx - 14, -8, 26, G > 3 ? amber : w, 1);
    } else { V.text(`${groups(S.qtSpeed / 1000)}`, tx, 30, 38, w, 1); V.text('км/с', tx, 4, 23, dim, 1); }
    gauge(-398, -112, 96, S.boost / 100, 'БУСТ', S.spent ? red : S.boosting ? amber : cyan);
    gauge(-398, -138, 96, S.heat / 100, 'ТЕПЛО', S.hot ? red : S.heat > 82 ? amber : green, 0.995);

    // ---- right: height
    const rx = 276;
    if (!travel) {
      if (M.height != null) {
        const h = Math.max(0, M.height), near = h < 60, u2 = near ? 3 : h < 900 ? 0.34 : 0.034;
        tape(rx, 1, h, u2, near ? 2 : h < 900 ? 20 : 200, 5);
        const zone = M.vs < 0 && h < 200 ? (-M.vs <= Math.max(2, h / 6) ? green : -M.vs <= Math.max(4, h / 3) ? amber : red) : w;
        box(rx, 40, h < 9.95 ? ru(h) : h < 10_000 ? groups(h) : `${ru(h / 1000)}к`, w, 1);
        V.text(M.pad ? `м · ${M.pad}` : 'м', rx + 14, 70, 23, M.pad ? green : dim);
        if (Math.abs(M.vs) > 0.1) { const y = -8, up = M.vs > 0; V.tri(rx + 14, up ? y + 2 : y + 17, rx + 28, up ? y + 2 : y + 17, rx + 21, up ? y + 17 : y + 2, zone); V.text(ru(Math.abs(M.vs)), rx + 36, y, 26, zone); }
      } else {
        V.text(M.nearName ?? 'космос', rx + 122, 66, 23, dim, 1);
        V.text(fmtDist(M.nearD ?? 0), rx + 122, 28, 36, w, 1);
      }
      if (foe || S.gunEnergy < 99) gauge(rx + 14 - 66, -112, 96, S.gunEnergy / 100, 'ОРУД', S.hot || S.gunEnergy < 15 ? red : cyan);
    }
    // The pips: engines, weapons, systems.
    const names = ['ДВГ', 'ОРЖ', 'СИС'];
    for (let i = 0; i < 3; i++) {
      const x = rx - 46 + i * 62;
      for (let k = 0; k < 4; k++) { if (k < S.pips[i]) V.fill(x + k * 11, -138, 8, 13, C.pipLit === i ? w : i === 0 ? cyan : i === 1 ? red : green, 0.95); else V.rect(x + k * 11, -138, 8, 13, 1, dim, 0.55); }
      void names;
    }

    // ---- the course on top
    if (!travel) {
      const hd = M.heading, y = 214;
      V.shade(-34, y + 8, 68, 32, 0.4);
      V.text(`${String(Math.round(hd) % 360).padStart(3, '0')}°`, 0, y + 14, 30, w, 0);
      V.clip([-190, y - 24, 190, y + 40]);
      for (let a = Math.ceil((hd - 34) / 5) * 5; a <= hd + 34; a += 5) {
        const x = (a - hd) * 5.6, big = ((a % 30) + 30) % 30 === 0;
        V.line(x, y, x, y - (big ? 13 : 7), 1.6, w, big ? 0.9 : 0.5);
        if (big && Math.abs(x) > 46) V.text(String(((a % 360) + 360) % 360).padStart(3, '0'), x, y + 8, 23, w, 0, 0.7);
      }
      V.clip(null);
      V.tri(0, y - 2, -7, y - 15, 7, y - 15, cyan);
    }

    // ---- modes along the foot
    const chips = [];
    chips.push(travel ? ['КВАНТ', magenta] : S.mode === MODE.spool || S.mode === MODE.calib ? ['КВАНТ', magenta] : landed ? [S.landedPlace >= 0 ? 'НА ПЛОЩАДКЕ' : 'НА ГРУНТЕ', dim] : S.nav ? ['NAV', cyan] : ['SCM', green]);
    if (!landed && !travel) {
      if (g.flight[10] > 0.5) chips.push(['ТОРМОЗ', amber]); else if (!g.coupled) chips.push(['СВОБ', amber]);
      if (g.gearTarget > 0.5) chips.push(['ШАССИ', green]);
      if (S.assist) chips.push(['ПОМОЩЬ ПОСАДКИ', cyan]);
      if (S.boosting) chips.push(['БУСТ', amber]);
      if (g.flight[8] > 0) chips.push([`ПРЕДЕЛ ${g.flight[8]}`, cyan]);
    }
    let cx = -chips.reduce((s, q) => s + V.width(q[0], 23) + 26, -8) / 2;
    for (const [s, col] of chips) { const q = V.width(s, 23) + 18; V.shade(cx, -140, q, 28, 0.38); V.rect(cx, -140, q, 28, 1.5, col, 0.9); V.text(s, cx + 9, -134, 23, col); cx += q + 8; }

    // ---- by a pad: the drift under the feet, 4 m/s to the ring
    if (!landed && !travel && M.height != null && M.height < 70 && sp < 40) {
      const y = -52, r = 36, k = r / 4;
      V.circle(0, y, r, 1.4, dim, 0.8);
      V.line(-6, y, 6, y, 1.4, dim, 0.9); V.line(0, y - 6, 0, y + 6, 1.4, dim, 0.9);
      let x1 = vl[0] * k, y2 = -vl[2] * k;
      const l = Math.hypot(x1, y2), drift = Math.hypot(vl[0], vl[2]), col = drift < 1 ? green : drift < 2 ? amber : red;
      if (l > r) { x1 *= r / l; y2 *= r / l; }
      V.line(0, y, x1, y + y2, 3, col); V.circle(x1, y + y2, 4, 2.4, col);
      if (drift > 0.3) V.text(ru(drift), 44, y - 8, 24, col);
    }

    // ---- one warning
    const al = C.alerts.top;
    if (al) {
      const col = al.level > 1 ? red : amber, y = 150, q = V.width(al.text, 34) + 34;
      if (al.old) V.text(al.text, 0, y + 4, 24, col, 0, 0.9);
      else if (C.alerts.lit(al)) { V.shade(-q / 2, y - 9, q, 44, 0.55); V.rect(-q / 2, y - 9, q, 44, al.level > 1 ? 3 : 2, col); V.text(al.text, 0, y + 1, 34, col, 0); }
      if (C.alerts.list.length > 1) V.text(`+${C.alerts.list.length - 1}`, (al.old ? V.width(al.text, 24) / 2 : q / 2) + 10, y + 3, 24, amber);
    }
    V.end();
    void dt; void Y; void fmtTime;
  }

  function show(on) { root.visible = on; }
  return {draw, show, V, root, aim, frameMat};
}
