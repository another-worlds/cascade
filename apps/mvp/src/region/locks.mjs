// The chambers between the air and the vacuum on the page (ADR 0088): the core
// (region/locks.rs) has the pressure, the pumps and the word which door opens;
// here the leaves obey it, the lamps over them say it from afar, the panel by
// each door shows the gauge and has one button, the vents blow, the hiss dies
// with the air. The curtains of air in the gates are here too: a thin field that
// holds the air while bodies and vehicles go through.
//
// Where they stand: data/mvp-locks.json (tools/gen-locks.mjs). The look:
// locks/look.mjs, the sounds: locks/sounds.mjs. Acts: `lock_call`, `lock_lever`.
import {mad, len, dist, clamp} from '../game/math.mjs';
import {MODE} from '../game/frames.mjs';
import {buildLook, paint, LAMP, SCREEN, LEVER, onWall} from './locks/look.mjs';
import './locks/sounds.mjs';

const ROOM = 0, VOID = 1;
/** As in the core: a door minds who is this near; nearer than that one stands in its doorway. */
const NEAR = 2.3, WAY = 0.55, REACH = 2.6;
/** The screens live within so many metres; the lever is held so long, s. */
const LIVE = 14, PULL = 0.6;
const WORDS = {air: 'ВОЗДУХ', vacuum: 'ВАКУУМ', up: 'НАДДУВ', down: 'ОТКАЧКА'};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

export function createLocks(R) {
  const {g, view, places, game} = R, D = R.data.locks ?? {}, C = D.cycle ?? {};
  const chambers = [], curtains = [];
  for (const [place, list] of Object.entries(D.at ?? {})) {
    const f = g.frames[place], B = view.built[place];
    if (!f || !B?.group) continue;
    for (const def of list) {
      const n = def.axis, u = 2 - n, plane = def.doors.map((q) => (q.min[n] + q.max[n]) / 2);
      chambers.push({
        key: `${place}/${def.id}`, place, def, f, n, u, plane, out: [0, 1].map((i) => Math.sign(plane[i] - plane[1 - i])),
        doors: def.doors.map((q) => B.doors?.[q.id] ?? (def.own ? {own: true, k: 0} : null)),
        mid: [0, 1, 2].map((i) => (def.min[i] + def.max[i]) / 2), grams: Math.round(def.vol * 1200),
        // What the core said last, and the pressure now.
        st: null, phase: 'vacuum', side: VOID, p: 0, p0: 0, t0: 0, s: 5, left: 0, flow: 0, dump: null, rush: false, was: {}, flash: -9, lever: 0, tones: [], owe: 0, burst: false,
      });
    }
  }
  /** The curtains of the ship's own two doors: they are lit while a door is open to the vacuum. */
  const SHIP = [['crewDoor', 'Завеса трапа', 1, -0.05, () => view.ship.state.stair > 0.5], ['cargoDoor', 'Завеса грузовой двери', -1, -0.07, () => view.ship.state.cargoDoor > 0.2]].map(([id, name, air, off, open]) => {
    const {pos: [x, y, z], size: [w, h]} = view.ship.anchors[id], n = z + off;
    return {id: `ship_${id}`, place: 'ship', name, n: 2, air, kind: 'door', min: [x - w / 2, y, n], max: [x + w / 2, y + h, n], bare: true, open};
  });
  for (const c of [...(D.curtains ?? []), ...SHIP]) {
    const f = c.place === 'ship' ? g.shipFrame : g.frames[c.place];
    if (f && (c.place === 'ship' || view.built[c.place]?.group)) curtains.push({...c, f, no: curtains.length, u: 2 - c.n, mid: [0, 1, 2].map((i) => (c.min[i] + c.max[i]) / 2), was: null, on: true});
  }
  if (!chambers.length) return {chambers, curtains, airAt: () => null, minds: () => false};
  const L = buildLook(R, chambers, curtains), own = new Set(chambers.flatMap((c) => c.doors));

  // ---- the state between two words of the core
  const goal = (side) => (side === ROOM ? 1 : 0);
  /** The curve of the pumps, as in the core: thin air goes slowly. */
  const partOf = (side, p) => 1 - Math.abs(p - goal(side)) ** (2 / 3), atPart = (side, k) => { const d = (1 - clamp(k, 0, 1)) ** 1.5; return side === ROOM ? 1 - d : d; };
  let heard = -1;
  function listen() {
    if (heard === R.stT) return;
    heard = R.stT;
    const list = R.st.locks ?? [];
    for (const c of chambers) {
      const s = list.find((q) => q.place === c.place && q.id === c.def.id) ?? null;
      c.st = s;
      if (!s) { Object.assign(c, {phase: 'vacuum', side: VOID, p: 0, p0: 0, left: 0, flow: 0, dump: null, rush: false}); continue; }
      Object.assign(c, {phase: s.phase, side: s.side, p0: s.p, t0: R.stT, s: s.s, left0: s.left, dump: s.dump, rush: s.rush});
    }
  }
  function flowOf(c, dt) {
    const was = c.p, t = Math.max(0, g.t - c.t0), s = c.st;
    if (!s) return;
    if (c.rush && c.dump != null) c.p = c.p0 + clamp(goal(c.dump) - c.p0, -t / C.dump_s, t / C.dump_s);
    else if ((c.phase === 'up' || c.phase === 'down') && s.k[0] === 0 && s.k[1] === 0) c.p = atPart(c.side, partOf(c.side, c.p0) + t / Math.max(0.2, c.s));
    else c.p = c.p0;
    c.left = Math.max(0, (c.left0 ?? 0) - t);
    const f = dt > 0 ? clamp(Math.abs(c.p - was) / dt * c.s / 1.5, 0, 3) : 0;
    c.flow += (f - c.flow) * Math.min(1, dt * 12);
  }
  const level = (c, i) => c.side === i && (c.phase === 'air' || c.phase === 'vacuum') && c.dump == null;

  // ---- where the eyes are
  /** Metres outside of leaf `i` and beside its opening. */
  const fromDoor = (c, i, p) => { const q = c.def.doors[i]; return [(p[c.n] - c.plane[i]) * c.out[i], Math.max(0, Math.abs(p[c.u] - (q.min[c.u] + q.max[c.u]) / 2) - (q.max[c.u] - q.min[c.u]) / 2)]; };
  const onFloor = (c, p) => p[1] > c.def.min[1] + 0.2 && p[1] < c.def.max[1] + 0.4;
  const holds = (c, p) => p[c.u] > c.def.min[c.u] - 0.1 && p[c.u] < c.def.max[c.u] + 0.1 && fromDoor(c, 0, p)[0] <= 0 && fromDoor(c, 1, p)[0] <= 0;
  /** The pressure at a point of a place, 0…1, if a chamber or a curtain knows it; else null. */
  function airAt(place, p) {
    for (const c of chambers) {
      if (c.place !== place || p[1] < c.def.min[1] - 0.3 || p[1] > c.def.max[1] + 0.4) continue;
      for (const i of [0, 1]) {
        const q = c.def.doors[i];
        if (p[c.n] > q.faces[0] && p[c.n] < q.faces[1] && p[c.u] > q.min[c.u] && p[c.u] < q.max[c.u]) return fromDoor(c, i, p)[0] > 0 ? goal(i) : c.p;
      }
      if (holds(c, p)) return c.p;
    }
    for (const c of curtains) if (c.hold && c.place === place && p.every((v, i) => v >= c.hold.min[i] && v <= c.hold.max[i])) return 1;
    return null;
  }
  /** Is there air round a system point: the ship's own curtains need to know (as `air_at` in the core). */
  function openAir(sys) {
    for (const [id, f] of Object.entries(g.frames)) {
      const P = places[id], d = dist(f.origin, sys);
      if (!P || d > (P.region ? 600 : 30_000)) continue;
      const l = f.toLocal(sys);
      if (['city', 'station', 'belt_station'].includes(id) || inRooms(id, l)) return true;
      if (id === 'settlement' && ((Math.hypot(l[0] + 12, l[2] - 248.5) < 114 && l[1] < 48) || (Math.abs(l[0]) < 90 && l[2] > 350 && l[2] < 442 && l[1] < 14))) return true;
    }
    return false;
  }

  // ---- the leaves of the town's chamber: nobody else has them
  const boxes = [];
  for (const c of chambers) c.doors.forEach((d, i) => {
    if (!d?.own) return;
    const q = c.def.doors[i];
    d.cols = [-1, 1].map((s) => ({s, box: {type: 'box', min: q.min.slice(), max: q.max.slice(), id: `${q.id}_${s < 0 ? 'a' : 'b'}_leaf`}}));
    d.fit = () => {
      const half = (q.max[c.u] - q.min[c.u]) / 2, cu = (q.max[c.u] + q.min[c.u]) / 2, open = smooth(d.k) * half;
      for (const {s, box} of d.cols) {
        const a = cu + s * open, b = cu + s * half;
        box.min[c.u] = Math.min(a, b); box.max[c.u] = Math.max(a, b);
        box.min[1] = d.k > 0.97 ? -999 : q.min[1]; box.max[1] = d.k > 0.97 ? -998 : q.max[1];
      }
    };
    d.fit(); boxes.push({f: c.f, cols: d.cols});
  });
  for (const c of chambers) if (c.def.walls) boxes.push({f: c.f, cols: c.def.walls.map((w, i) => ({box: {type: 'box', min: w.min, max: w.max, id: `${c.def.id}_wall${i}`}}))});
  if (boxes.length) R.ground.addColliders((x0, z0, x1, z1, f) => {
    let out = null;
    for (const q of boxes) if (q.f === f) for (const {box: b} of q.cols) if (b.min[0] < x1 && b.max[0] > x0 && b.min[2] < z1 && b.max[2] > z0) (out ??= []).push(b);
    return out;
  });
  function slide(c, i, want, eye, dt) {
    const d = c.doors[i], q = eye ? fromDoor(c, i, eye) : [99, 99];
    if (!want && d.k > 0.02 && Math.abs(q[0]) < WAY && q[1] < 0.15) want = true;
    const k = clamp(d.k + (want ? 1 : -1) * dt / Math.max(0.1, c.def.leaf_s), 0, 1);
    if (k === d.k) return;
    if (d.k === 0 || (d.k === 1 && !want)) R.sfx('place_door', {gain: 0.7 * loud(c, eye), big: true, shut: !want, at: doorAt(c, i), wet: 0.2});
    d.k = k; L.setLeaf(c, i, k); d.fit();
  }

  // ---- small helpers
  const doorAt = (c, i, y = 1.3) => { const p = c.mid.slice(); p[c.n] = c.plane[i]; p[1] = c.def.doors[i].min[1] + y; return c.f.toSys(p); };
  /** How much of a sound of the chamber comes to the eyes by the air: 0…1. */
  const loud = (c, eye) => (eye ? (airAt(c.place, eye) ?? (inRooms(c.place, eye) ? 1 : 0)) : 0) * 0.85 + 0.15;
  const inRooms = (place, p) => !!places[place]?.zones?.some((z) => z.kind === 'air' && p.every((v, i) => v > z.min[i] - 0.3 && v < z.max[i] + 0.3));
  const eyesIn = (c) => (g.frame === c.f && !g.seated ? game.eyeLocal() : null);
  const secs = (c) => Math.max(1, Math.ceil(c.left - 0.05));
  const kg = (c, i) => { const a = Math.abs(c.p - goal(i)) * c.grams / 1000; return a >= 10 ? Math.round(a) : Math.max(0.1, a).toFixed(1).replace('.', ','); };

  // ---- the panel and the lever
  /** Words of a panel: what goes on, and what E does there. */
  function wordsOf(c, at) {
    const mine = at === 'room' ? ROOM : at === 'out' ? VOID : null, going = c.phase === 'up' || c.phase === 'down', lost = c.dump != null;
    const v = {title: c.def.name, p: Math.round(c.p * 101) / 101, state: lost ? 'СБРОС' : WORDS[c.phase] + (going ? ` · ${secs(c)} с` : ''), tone: lost ? 'stop' : going ? 'wait' : c.phase === 'air' ? 'calm' : 'stop', button: '', lit: false};
    if (lost) v.button = 'РЫЧАГ СОРВАН';
    else if (mine === null) { v.button = going ? 'ВЕРНУТЬ' : c.side === ROOM ? 'НАРУЖУ' : 'ВНУТРЬ'; v.lit = true; }
    else if (level(c, mine)) v.button = 'ОТКРЫТО';
    else if (c.side === mine) v.button = 'ИДЁТ К ВАМ';
    else if (c.st?.call === mine) v.button = 'ЖДЁТ ВЫХОДА';
    else { v.button = 'ВЫЗВАТЬ'; v.lit = true; }
    if (!lost && level(c, mine ?? -1)) v.tone = 'go';
    return v;
  }
  const target = (c, at) => { const q = c.def.panels.find((x) => x.at === at); return c.f.toSys(onWall(q.pos, q.n, SCREEN.x, -0.08, 0.09)); };
  const handle = (c, at) => { const q = c.def.panels.find((x) => x.at === at); return c.f.toSys(onWall(q.pos, q.n, LEVER.x, LEVER.y + 0.18, 0.10)); };
  /** The hand goes to the point, if there is one free; the thing is done anyway. */
  function hand(clip, p, run) {
    const x = R.hands?.ctx;
    if (x && x.free() && !x.rig.cur && !(x.held && x.two(x.held.kind))) { R.hands.play(clip, {target: p, ...(clip === 'press' ? {s: 0.36, at: 0.38} : {s: 0.7, at: 0.5}), side: x.held ? -1 : 1, run}); return; }
    run();
  }
  function call(c, at) {
    const v = wordsOf(c, at), p = target(c, at);
    if (!v.lit) { R.sfx('ui', {kind: 'deny', gain: 0.25}); return true; }
    hand('press', p, () => {
      R.sfx('lock_press', {at: p, gain: 0.6 * loud(c, eyesIn(c))});
      const r = R.act('lock_call', {place: c.place, lock: c.def.id}, p, REACH);
      if (r.ok && r.wait) R.toast('В шлюзе кто-то есть', 'он выйдет, и камера придёт к вам');
      listen();
    });
    return true;
  }
  /** Which door the lever by this panel opens. */
  const pulls = (c, at) => (at === 'room' ? ROOM : at === 'out' ? VOID : c.phase === 'air' || c.phase === 'vacuum' ? 1 - c.side : c.side);
  function tear(c, at) {
    const p = handle(c, at), i = pulls(c, at);
    if (c.dump != null || level(c, i)) { R.sfx('ui', {kind: 'deny', gain: 0.25}); return true; }
    return R.hold(`lever:${c.key}/${at}`, PULL, () => {
      hand('lever', p, () => {
        const r = R.act('lock_lever', {place: c.place, lock: c.def.id}, p, REACH);
        if (!r.ok) return;
        c.lever = g.t; c.pulled = at;
        R.sfx('lock_lever', {at: p, gain: 0.8 * loud(c, eyesIn(c))}); listen();
      });
    }, {keep: () => R.hands?.focus?.id === `${c.key}/${at}/lever`});
  }
  const near = [];
  R.hands?.ctx?.addFocus((eye, cands) => {
    if (g.seated) return;
    for (const c of near) for (const q of c.def.panels) {
      const l = c.f.toLocal(eye);
      // From before the plate only.
      if ((l[0] - q.pos[0]) * q.n[0] + (l[2] - q.pos[2]) * q.n[2] < 0.12 || len([l[0] - q.pos[0], l[1] - q.pos[1], l[2] - q.pos[2]]) > REACH + 0.2) continue;
      const v = wordsOf(c, q.at), i = pulls(c, q.at);
      cands.push({kind: 'lock', id: `${c.key}/${q.at}`, p: target(c, q.at), r: 0.15, reach: REACH - 0.1, slack: 0.4, bias: 0.1,
        lines: () => [`${c.def.name} · ${v.state.toLowerCase()}`, v.lit ? (q.at === 'in' ? `E — ${v.button === 'ВЕРНУТЬ' ? 'вернуть назад' : c.side === ROOM ? 'выпустить наружу' : 'впустить внутрь'}` : 'E — вызвать камеру сюда') : c.dump != null ? 'рычаг сорван' : level(c, q.at === 'room' ? ROOM : VOID) ? 'дверь открыта' : 'камера идёт к вам'],
        press: (code) => code === 'KeyE' && call(c, q.at)});
      const k = R.holdK(`lever:${c.key}/${q.at}`);
      cands.push({kind: 'lock', id: `${c.key}/${q.at}/lever`, p: handle(c, q.at), r: 0.09, reach: REACH - 0.1, slack: 0.4, bias: 0.05,
        lines: () => ['Аварийный рычаг шлюза', k > 0 ? R.squares(k) : c.dump != null ? 'сорван' : level(c, i) ? 'дверь и так открыта' : `держите E — открыть сразу · уйдёт ${kg(c, i)} кг воздуха`],
        press: (code) => code === 'KeyE' && tear(c, q.at)});
    }
  });

  // ---- what is seen: lamps, strips, vapour
  const colour = {};
  function light(c, t) {
    const blink = (t * 2.2) % 1 < 0.55, going = c.phase === 'up' || c.phase === 'down';
    for (const i of [0, 1]) {
      const v = c.dump != null ? ((t * 5) % 1 < 0.5 ? 'stop' : 'off') : level(c, i) ? 'go' : going && c.side === i ? (blink ? 'wait' : 'off') : 'stop';
      const d = c.doors[i];
      if (d && !d.own) d.tone = v === 'go' ? 1 : v === 'wait' ? 2 : v === 'off' ? 3 : 0;
      if (c.tones[i] !== v) { c.tones[i] = v; L.light(c.mesh, c.lamps[i], LAMP[v]); }
    }
    // The strips under the ceiling: white with air, the blue of the void without, amber waves while it goes.
    let s = mix(LAMP.thin, LAMP.calm, c.p ** 0.6);
    if (c.dump != null) s = mix(s, LAMP.stop, (t * 5) % 1 < 0.5 ? 0.9 : 0.2);
    else if (going) s = mix(s, LAMP.wait, 0.42 + 0.34 * Math.sin(t * 9));
    else if (t - c.flash < 1.1 && t >= c.flash) s = mix(s, LAMP.go, 0.8 * (1 - (t - c.flash) / 1.1));
    const key = s.map((v) => v.toFixed(2)).join();
    if (colour[c.key] !== key) { colour[c.key] = key; L.light(c.mesh, c.strips, s); }
  }
  /** The vents: jets as the air comes, a pull on everything small as it goes. */
  function blow(c, dt) {
    if (c.flow < 0.03 || c.dump != null) { c.owe = 0; return; }
    const up = c.side === ROOM, V = c.def.vents ?? [];
    c.owe += dt * (18 + 64 * Math.min(1.4, c.flow));
    while (c.owe > 1) {
      c.owe--;
      const q = V[Math.floor(Math.random() * V.length)], a = Math.random() - 0.5, k = Math.min(1.3, 0.35 + c.flow);
      if (up) R.dust.emit({kind: 'steam', p: c.f.toSys(onWall(q.pos, q.n, a * 0.4, 0, 0.06)), v: c.f.dirToSys([q.n[0] * 2.6 * k, 0.25 + 0.3 * Math.random(), q.n[2] * 2.6 * k]), n: 1, spread: 0.22, size: 0.10 + 0.08 * k, life: 0.75, jitter: 0.02});
      else {
        // Out of the chamber: what floats goes to the mouths, faster as it comes near.
        const far = 0.5 + 0.9 * Math.random(), p = onWall(q.pos, q.n, a * 1.3, (Math.random() - 0.5) * 0.5, far), v = 2.4 * k;
        p[1] = Math.max(c.def.min[1] + 0.06, p[1]);
        const to = onWall(q.pos, q.n, a * 0.35, 0, 0.02), w = [to[0] - p[0], to[1] - p[1], to[2] - p[2]], l = len(w) || 1;
        R.dust.emit({kind: Math.random() < 0.3 ? 'dust' : 'steam', p: c.f.toSys(p), v: c.f.dirToSys(w.map((x) => x / l * v)), n: 1, spread: 0.06, size: 0.05 + 0.10 * Math.random(), life: Math.min(0.9, l / v), jitter: 0.03});
      }
    }
  }
  /** The last breath of the chamber goes out with the outer door. */
  function puff(c, i, n, v) {
    const q = c.def.doors[i], w = (q.max[c.u] - q.min[c.u]) / 2, dir = [0, 0, 0]; dir[c.n] = c.out[i] * (i === VOID ? 1 : -1);
    for (let j = 0; j < n; j++) {
      const p = c.mid.slice(); p[c.n] = c.plane[i]; p[c.u] += (Math.random() * 2 - 1) * w * 0.8; p[1] = q.min[1] + 0.06 + Math.random() ** 2 * 1.9;
      R.dust.emit({kind: Math.random() < 0.35 ? 'dust' : 'steam', p: c.f.toSys(p), v: c.f.dirToSys(dir.map((x, a) => x * v * (0.5 + Math.random()) + (a === 1 ? 0.2 : 0))), n: 1, spread: 0.35, size: 0.14 + 0.12 * Math.random(), life: 0.9 + 0.5 * Math.random(), jitter: 0.05});
    }
  }
  /** The lever's door: all at once, and whoever stands in the way goes with it. */
  function rush(c, eye) {
    const i = c.dump ?? c.side, dir = [0, 0, 0]; dir[c.n] = c.out[i] * (i === VOID ? 1 : -1);
    puff(c, i, 70, 6.5);
    const at = doorAt(c, i);
    R.sfx('lock_blow', {at, gain: 0.35 + 0.65 * loud(c, eye), s: 0.9, up: i === ROOM});
    R.sfx('lock_alarm', {at: c.f.toSys([c.mid[0], c.def.max[1], c.mid[2]]), gain: 0.5 * Math.max(0.3, loud(c, eye))});
    if (!eye) return;
    const q = fromDoor(c, i, eye), inside = holds(c, eye), way = Math.abs(q[0]) < 3.5 && q[1] < 0.9 && onFloor(c, eye);
    if (inside || way) {
      const k = (inside ? 4.2 : 2.6) * clamp(1.25 - Math.abs(q[0]) / 5, 0.35, 1);
      g.body.vel = g.body.vel.map((v, a) => v + dir[a] * k + (a === 1 ? 0.55 : 0)); g.body.grounded = false;
    }
  }

  for (const c of chambers) light(c, 0);

  // ---- one step
  let suit = 0, sets = 0, breath = -99, airy = true, hinted = 0;
  function step(dt) {
    listen();
    near.length = 0; g.waits = false;
    const eyeS = game.eyeWorld();
    for (const c of chambers) {
      const far = dist(c.f.origin, eyeS) > 900;
      if (far && c.cold) continue;
      c.cold = far;
      flowOf(c, dt);
      const e = eyesIn(c), l = far ? null : c.f.toLocal(eyeS), r = l ? len([0, 1, 2].map((i) => Math.max(0, c.def.min[i] - l[i], l[i] - c.def.max[i]))) : 1e9, inside = !!e && holds(c, e) && onFloor(c, e);
      c.r = r; c.inside = inside;
      if (r < LIVE && !g.seated) near.push(c);
      // The leaves: the core has the word, the eyes only hurry it on.
      for (const i of [0, 1]) {
        const d = c.doors[i];
        if (!d) continue;
        const q = e && onFloor(c, e) ? fromDoor(c, i, e) : [99, 99], here = (q[0] > -NEAR && q[0] < NEAR && q[1] < 1.1) || inside;
        const want = level(c, i) ? here || (c.st?.k[i] ?? 0) > 0 : c.dump === i && c.rush;
        if (d.own) slide(c, i, want && c.doors[1 - i].k < 0.02, e, dt); else d.hold = want ? 'open' : 'shut';
        const k = d.k;
        if (r < 30 && c.was[i] !== undefined) {
          if (k === 0 && c.was[i] > 0) R.sfx('lock_seal', {at: doorAt(c, i), gain: 0.5 * loud(c, e)});
          // Out into the void: what is left of the air goes first.
          if (k > 0 && c.was[i] === 0 && i === VOID && c.dump == null && c.puffs) { c.puffs = false; puff(c, i, 16, 1.7); }
        }
        c.was[i] = k;
      }
      // The ends of a cycle, the lever.
      const lv = c.phase === 'air' || c.phase === 'vacuum';
      if (c.st && r < 30 && lv && c.lv === false && c.dump == null) {
        c.flash = g.t; const a = loud(c, e);
        if (c.side === ROOM) R.sfx('lock_level', {at: doorAt(c, ROOM), gain: 0.55 * a}); else R.sfx('lock_knock', {at: doorAt(c, VOID), gain: 0.5});
      }
      if (!lv && c.side === VOID) c.puffs = true;
      c.lv = lv;
      if (c.rush && !c.burst) rush(c, e);
      c.burst = c.rush;
      if (r < 70) { light(c, g.t); if (r < 26) blow(c, dt); }
      for (const h of c.levers ?? []) {
        const a = c.dump != null && h.q.at === c.pulled ? 1 : 0; h.a ??= 0;
        const v = clamp(h.a + (a - h.a) * Math.min(1, dt * (a ? 16 : 3)), 0, 1);
        if (Math.abs(v - h.a) > 1e-4) { h.a = v < 0.002 ? 0 : v; L.setLever(h, h.a * 2.0); }
      }
      // Who must wait knows it; bots too.
      const before = !!e && onFloor(c, e) && [0, 1].some((i) => { const q = fromDoor(c, i, e); return q[0] > 0 && q[0] < NEAR + 0.4 && q[1] < 1.1 && !level(c, i); });
      const mine = before && fromDoor(c, ROOM, e)[0] > 0 ? ROOM : VOID;
      c.wait = (inside && !lv) || (before && c.side === mine) ? c.left : 0;
      c.taken = before && c.side !== mine && !!c.st?.busy;
      if ((inside && (c.doors[c.side]?.k ?? 1) < 1) || before) g.waits = true;
      // Or the chamber waits for him: somebody is in it, or he stands in its doorway himself.
      const w = lv && e && onFloor(c, e) ? fromDoor(c, c.side, e) : [99, 99], door = w[0] > -WAY && w[1] < 1.1;
      c.come = door && w[0] < NEAR + 0.4 && !!c.st?.waits;
      c.stuck = door && inside && !c.come ? (c.stuck || g.t) : 0;
    }
    // Two sets of screens for the two nearest.
    if (g.t > sets || sets > g.t + 1) {
      sets = g.t + 0.3; L.cull(eyeS);
      const want = near.slice().sort((a, b) => a.r - b.r).slice(0, L.sets.length);
      for (const s of L.sets) if (s.c && !want.includes(s.c)) L.drop(s);
      for (const c of want) if (!L.sets.some((s) => s.c === c)) { const s = L.sets.find((x) => !x.c); if (s) L.hang(s, c); }
    }
    for (const s of L.sets) {
      if (!s.c) continue;
      const l = s.c.f.toLocal(eyeS);
      for (const q of s.c.def.panels) {
        const v = [l[0] - q.pos[0], l[1] - q.pos[1], l[2] - q.pos[2]], on = v[0] * q.n[0] + v[2] * q.n[2] > 0;
        // Seen from its face and near, or painted once.
        if (!s.s[q.at].key || (on && len(v) < 9)) paint(s.s[q.at], wordsOf(s.c, q.at));
      }
    }
    // The suit takes over when the air goes: its breath is loud, then one forgets it.
    const foot = !g.seated && g.frame !== g.shipFrame, here = !foot || breathes();
    if (airy && !here) breath = g.t;
    airy = here;
    suit += ((here ? 0 : 0.10 * Math.max(0.16, 1 - (g.t - breath) / 26)) - suit) * Math.min(1, dt * (here ? 5 : 1.6));
    curtainsStep(eyeS);
    L.run(dt, g.t);
  }
  /** Is there air at the eyes: by a chamber, else by the core's word (five times a second). */
  function breathes() {
    const f = g.frame, a = f?.kind === 'place' ? airAt(f.id, game.eyeLocal()) : null;
    return a === null ? R.st.person?.breathing !== 'suit' : a >= 0.5;
  }

  // ---- the curtains
  let shipAir = true, shipT = -9;
  function curtainsStep(eyeS) {
    if (g.t - shipT > 0.5 || shipT > g.t) { shipT = g.t; shipAir = openAir(game.ship.pos); }
    for (const c of curtains) {
      if (c.open) { c.on = c.open() && !shipAir && game.ship.mode !== MODE.travel; c.field.visible = c.on; }
      const l = c.f.toLocal(eyeS), a = l[c.n] - c.min[c.n], x = l[c.u], y = l[1];
      c.d = Math.abs(a) > 60 ? 99 : len([a, Math.max(0, c.min[c.u] - x, x - c.max[c.u]), Math.max(0, c.min[1] - y, y - c.max[1])]);
      c.near = [0, 0, 0]; c.near[c.u] = clamp(x, c.min[c.u], c.max[c.u]); c.near[1] = clamp(y, c.min[1], c.max[1]); c.near[c.n] = c.min[c.n];
      const s = Math.sign(a) || 1, big = c.kind === 'gate';
      if (c.on && c.was && c.was !== s && Math.abs(a) < 8 && x > c.min[c.u] - 0.3 && x < c.max[c.u] + 0.3 && y > c.min[1] - 0.3 && y < c.max[1] + 0.5) pass(c, x, y, big);
      c.was = Math.abs(a) < 60 ? s : null;
      // On foot the feet and the hands touch it before the eyes do.
      if (c.on && !g.seated && c.d < 0.45 && (!c.hum || g.t - c.hum > 0.5 || c.hum > g.t)) { c.hum = g.t; L.ripple(c, x - c.min[c.u], clamp(y - 0.5, c.min[1], c.max[1]) - c.min[1]); }
    }
  }
  /** Through it: a ring on the field, a zip over the body, a little of the air goes along. */
  function pass(c, x, y, big) {
    L.ripple(c, x - c.min[c.u], y - c.min[1]);
    R.sfx('lock_pass', {gain: g.seated ? 0.22 : 0.6});
    c.passed = (c.passed ?? 0) + 1;
    if (g.seated) return;
    // The field is felt: it holds the step for a moment.
    const f = g.frame === c.f ? 0.62 : 1;
    g.body.vel = g.body.vel.map((v, i) => (i === 1 ? v : v * f));
    const p = c.near.slice(); p[1] = Math.max(c.min[1] + 0.1, y - 1.2);
    R.dust.emit({kind: 'steam', p: c.f.toSys(p), v: c.f.dirToSys([0, 0.4, 0]), n: big ? 5 : 8, spread: 0.6, size: 0.16, life: 0.8, jitter: 0.35});
  }

  const start = (id, label, group, place, x, z, look, pad = null, y = null) => (g.frames[place] ? {id, label, group, pad, at: () => ({place, x, z, look, ...(y === null ? {} : {hint: y})})} : null);
  const SET = ['settlement', 'settlement_pad_1'];

  return {
    chambers, curtains, airAt, wordsOf, target, handle, look: L,
    /** Does this part order that door of a place? */
    minds: (d) => own.has(d),
    /** Of a chamber by its key `place/id`. */
    of: (key) => chambers.find((c) => c.key === key) ?? null,
    step,
    /** One line for a part that has its own words now (who is led by a guard, prison.mjs). */
    word() { const c = near.find((x) => x.come || (x.inside && x.wait > 0.35)); return !c ? null : c.come ? 'войдите в шлюз: дверь закроется за вами' : `шлюз: ${c.side === ROOM ? 'наддув' : 'откачка'} · ${secs(c)} с`; },
    /** Words on the visor only for who must wait. */
    prompt() {
      const c = near.find((x) => x.wait > 0.35 || x.taken || x.come || (x.stuck && g.t - x.stuck > 1.2));
      if (!c) return null;
      if (c.come) return ['Войдите в шлюз', 'дверь закроется за вами'];
      if (c.stuck) return ['Отойдите от двери', 'шлюз закроет её и сменит воздух'];
      if (c.taken) return ['Шлюз занят', 'откроется, когда из него выйдут'];
      if (c.inside && c.dump == null) hinted = hinted || g.t;
      return [`Шлюз: ${c.dump != null ? 'сброс' : c.side === ROOM ? 'наддув' : 'откачка'} · ${secs(c)} с`, c.inside && c.side === VOID && c.p < 0.5 ? 'дышите из скафандра' : g.t - hinted < 12 && c.inside ? 'пульт на стене: вернуть назад или сорвать рычаг' : ''];
    },
    fact(f) {
      if (f.kind !== 'lock_blown') return;
      const c = chambers.find((x) => x.place === f.place && x.def.id === f.lock), a = (f.lost_g || f.drawn_g || 0) / 1000;
      if (c && c.r < 40) R.toast(f.door === 'out' ? `Воздух шлюза ушёл в вакуум: ${Math.round(a)} кг` : `Воздух комнат хлынул в шлюз: ${Math.round(a)} кг`, f.door === 'out' ? 'следующий наддув будет дольше' : '');
    },
    voices(T, ear) {
      const c = chambers.filter((x) => x.r < 16).sort((a, b) => a.r - b.r)[0];
      if (c && c.flow > 0.02) {
        const e = eyesIn(c), up = c.side === ROOM, k = Math.min(1.2, c.flow), a = e ? airAt(c.place, e) ?? (inRooms(c.place, e) ? 1 : 0) : 0;
        // Through the shut door one hears it dull; without air the boots hear the pump.
        const wall = c.inside ? 1 : 0.16 * ear.fall(c.r, 1, 14), v = c.def.vents?.[0];
        if (a > 0.004) T.lock_air = {gain: 0.55 * wall * Math.sqrt(k) * a ** 0.6, p: a * (c.inside ? 1 : 0.35), up, pos: v ? ear.toEar(c.f.toSys(c.inside ? mad(v.pos, v.n, 0.4) : c.mid)) : undefined, tc: 0.05};
        T.lock_pump = {gain: (c.inside ? 0.16 : 0.05 * ear.fall(c.r, 1, 14)) * (0.45 + 0.55 * a), lp: 110 + 190 * a, f: up ? 52 : 47 - 5 * (1 - c.p), tc: 0.1};
      }
      if (suit > 0.004) T.lock_suit = {gain: suit, tc: 0.25};
      let best = null;
      for (const q of curtains) if (q.on && q.d < (q.kind === 'gate' ? 26 : 9) && (!best || q.d < best.d)) best = q;
      if (best) T.lock_curtain = {gain: 0.13 * ear.fall(best.d, 1.2, best.kind === 'gate' ? 26 : 9) * (g.seated ? 0.4 : 1) * (best.worn ? 0.6 + 0.4 * Math.sin(g.t * 23) * Math.sin(g.t * 3.1) : 1), k: clamp(1 - best.d / 2.2, 0, 1), pos: ear.toEar(best.f.toSys(best.near)), tc: 0.08};
    },
    jumps: [
      start('lock_in', 'Шлюз: снаружи внутрь («Перевал»)', 'moon', 'hub', -55.4, -0.6, [-55.4, 1.7, -5], SET),
      start('lock_out', 'Шлюз: изнутри наружу («Перевал»)', 'moon', 'hub', -55.4, -11.4, [-55.4, 1.6, -8.5], SET),
      start('lock_town', 'Большой шлюз города на Луне', 'moon', 'settlement', 0.4, 447.5, [0, 1.7, 441], SET),
      start('curtain_town', 'Воздушная завеса ангара А1 на Луне', 'moon', 'settlement', -62, 452, [-62, 2.4, 441], SET),
      start('curtain_post', 'Аварийная завеса аванпоста', 'moon', 'outpost', 0.3, -3.6, [0, 1.6, -8]),
      start('curtain_d1', 'Завеса причала Д1 на станции', 'station', 'station', 0.9, -17, [0, 1.7, -24.2], ['station', 'station_pad_1']),
      start('curtain_dock', 'Завеса дока на станции', 'station', 'station', 92, -71, [92, 2.4, -60], ['station', 'station_pad_1']),
    ].filter(Boolean),
  };
}
