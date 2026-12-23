// The start of the day (showcase stage 1, Alex 2026-12-22: «квартира»): the
// body wakes on the bed of a hab apartment 120 m up in «Жилой блок 7», the
// city behind the window wall; coffee (E at the machine, E at the cup), the
// wristband's morning page, the door (E), the corridor, the glass lift down
// the tower's face (E in the car: a continuous ride, no loading screen,
// WORLD-1/2), the lobby and the street. As Star Citizen's hab: wake, a
// look round, the lift down; small details decided by the agent, Лёша не
// смотрел.
//
// The lift and the door are things in the city frame: their colliders are
// the frame's `dynamic` list, rebuilt every step; the car carries the body
// (its feet move with the floor), so the eyes never jump.
import {BODY} from './body.mjs';
import {qYawPitch, clamp, lerp, sub, dot, len, D2R} from './game/math.mjs';

export function createHome({game, view, places, work}) {
  const g = game.g;
  const P = places.city;
  const H = P?.home;
  const A = view.built.city?.anchors?.home;
  const frame = g.frames.city;
  if (!H || !A || !frame) return null;
  const L = H.lift;
  const [cx0, cz0, cx1, cz1] = L.car;
  const st = {
    lift: {y: L.floors[L.start], at: L.start, target: L.start, v: 0, doors: 1, phase: 'idle', wait: 0, rides: 0},
    door: 0, doorTarget: 0,
    coffee: 'idle', brewT: 0,
    woke: false, outside: false, panelDrawn: '',
  };
  frame.dynamic = [];

  // ---- waking: lying on the bed, sitting up, standing by the bed
  function wakeAnim() {
    const w = H.wake;
    const q0 = qYawPitch(w.yaw0, w.pitch0);
    const a = {
      kind: 'wake', t: 0, dur: 4.6, hold: true, eye: w.lie.slice(), q: q0,
      step(dt) {
        if (a.hold && g.awaitClick) return;
        a.hold = false;
        a.t += dt;
        const k = clamp(a.t / a.dur, 0, 1);
        // Lie for a moment, sit up, then stand: two smooth legs.
        const s = (x) => x * x * (3 - 2 * x);
        const k1 = s(clamp((k - 0.12) / 0.42, 0, 1)), k2 = s(clamp((k - 0.55) / 0.45, 0, 1));
        const p = k2 > 0 ? w.sit.map((v, i) => lerp(v, w.stand[i], k2)) : w.lie.map((v, i) => lerp(v, w.sit[i], k1));
        a.eye = p;
        const yaw = lerp(w.yaw0, w.yaw1, s(k)), pitch = lerp(w.pitch0, w.pitch1, s(k));
        a.q = qYawPitch(yaw, pitch);
        if (k >= 1) {
          const b = g.body;
          b.pos = [w.stand[0], H.fy, w.stand[2]]; b.vel = [0, 0, 0]; b.grounded = true; b.air = 0;
          b.yaw = w.yaw1; b.pitch = w.pitch1;
          g.anim = null;
          st.woke = true;
          game.toast('Доброе утро. Кофемашина — у стены слева (E)', 'Tab — браслет: задача дня', 7);
        }
      },
    };
    return a;
  }
  /** Start the day lying on the bed (the page's first frame). */
  function startDay() {
    if (g.frame !== frame) return;
    g.anim = wakeAnim();
    st.woke = false;
  }

  // ---- the lift
  const carFloorY = () => st.lift.y;
  function inCar(p = g.body.pos) {
    return g.frame === frame && !g.seated && p[0] > cx0 - 0.05 && p[0] < cx1 + 0.05 && p[2] > cz0 - 0.05 && p[2] < cz1 + 0.05 && Math.abs(p[1] - st.lift.y) < 0.7;
  }
  function floorOfBody() {
    const y = g.body.pos[1];
    let best = 0, bd = Infinity;
    L.floors.forEach((fy, i) => { const d = Math.abs(fy - y); if (d < bd) { bd = d; best = i; } });
    return bd < 1.5 ? best : -1;
  }
  function send(i) {
    const l = st.lift;
    if (l.phase !== 'idle' || i === l.at) return false;
    l.target = i;
    l.phase = 'closing';
    return true;
  }
  function stepLift(dt) {
    const l = st.lift;
    const y0 = l.y;
    if (l.phase === 'closing') {
      // Who stands on the sill is taken in first: the leaves meet behind the back, they do not push out.
      const b = g.body, clear = cx0 + 0.05 + BODY.radius + 0.03;
      if (inCar() && b.pos[0] < clear) b.pos[0] = Math.min(clear, b.pos[0] + dt * 1.6);
      else l.doors = Math.max(0, l.doors - dt / 1.1);
      if (l.doors <= 0) { l.phase = 'moving'; l.v = 0; }
    } else if (l.phase === 'moving') {
      const goal = L.floors[l.target];
      const d = goal - l.y, dir = Math.sign(d), ad = Math.abs(d);
      const acc = 1.6, vmax = L.speed;
      const vStop = Math.sqrt(2 * acc * ad);
      l.v = Math.min(vmax, l.v + acc * dt, vStop);
      const step = Math.min(ad, l.v * dt);
      l.y += dir * step;
      if (ad - step < 0.002) { l.y = goal; l.v = 0; l.at = l.target; l.phase = 'opening'; l.rides++; }
    } else if (l.phase === 'opening') {
      l.doors = Math.min(1, l.doors + dt / 1.1);
      if (l.doors >= 1) l.phase = 'idle';
    }
    // Carry the body with the floor.
    const dy = l.y - y0;
    if (dy !== 0) {
      const b = g.body;
      // The body stood on the floor before it moved, so it is looked for where
      // the floor has taken it: at any frame length, however far the car went.
      if (inCar([b.pos[0], b.pos[1] + dy, b.pos[2]])) { b.pos[1] += dy; b.vel[1] = 0; b.grounded = true; }
    }
  }

  function rebuildColliders() {
    const D = frame.dynamic;
    D.length = 0;
    const l = st.lift, y = l.y;
    D.push({type: 'floor', min: [cx0 - 0.25, cz0], max: [cx1, cz1], y, id: 'lift_floor'});
    D.push({type: 'box', min: [cx1, y, cz0 - 0.2], max: [cx1 + 0.25, y + 2.6, cz1 + 0.2], id: 'lift_glass_e'});
    D.push({type: 'box', min: [cx0 - 0.25, y, cz0 - 0.25], max: [cx1, y + 2.6, cz0], id: 'lift_glass_n'});
    D.push({type: 'box', min: [cx0 - 0.25, y, cz1], max: [cx1, y + 2.6, cz1 + 0.25], id: 'lift_glass_s'});
    D.push({type: 'box', min: [cx0 - 0.25, y + 2.6, cz0 - 0.25], max: [cx1 + 0.25, y + 2.9, cz1 + 0.25], id: 'lift_roof'});
    if (l.doors < 0.9) D.push({type: 'box', min: [cx0 - 0.15, y, cz0], max: [cx0 + 0.05, y + 2.6, cz1], id: 'lift_door'});
    L.floors.forEach((fy, i) => {
      if (l.at === i && l.phase !== 'moving' && l.doors > 0.9) return;
      D.push({type: 'box', min: [L.pass[0] + 0.15, fy, L.pass[1]], max: [L.pass[2], fy + 2.6, L.pass[3]], id: `lift_shaft_door_${i}`});
    });
    if (st.door < 0.9) D.push({type: 'box', min: H.door.min.slice(), max: H.door.max.slice(), id: 'apt_door'});
  }

  // ---- what the eyes rest on (E)
  function gaze() {
    if (g.seated || g.anim || g.frame !== frame) return null;
    const b = g.body;
    if (b.pos[1] < H.fy - 30 && Math.hypot(b.pos[0] - 52, b.pos[2] + 62) > 40) return null;
    if (inCar()) {
      const l = st.lift;
      if (l.phase !== 'idle') return {kind: 'lift-ride', text: l.phase === 'moving' ? `Лифт: ${L.names[l.target]} · ${Math.round(Math.abs(L.floors[l.target] - l.y))} м` : 'Лифт: двери…'};
      const to = l.at === 0 ? 1 : 0;
      return {kind: 'lift-go', to, text: `E — лифт ${to === 0 ? 'вниз' : 'вверх'}: ${L.names[to]}`};
    }
    const eye = [b.pos[0], b.pos[1] + BODY.eye, b.pos[2]];
    const dir = [-Math.sin(b.yaw) * Math.cos(b.pitch), Math.sin(b.pitch), -Math.cos(b.yaw) * Math.cos(b.pitch)];
    const cands = [];
    const dc = [(H.door.min[0] + H.door.max[0]) / 2, H.fy + 1.2, (H.door.min[2] + H.door.max[2]) / 2];
    cands.push({kind: 'door', p: H.door.panel, r: 0.3, reach: 2.6});
    cands.push({kind: 'door', p: dc, r: 0.75, reach: 2.4});
    if (st.coffee === 'idle') cands.push({kind: 'coffee', p: [H.coffee[0], H.coffee[1] + 0.25, H.coffee[2]], r: 0.35, reach: 2.4});
    if (st.coffee === 'brewing') cands.push({kind: 'brewing', p: [H.coffee[0], H.coffee[1] + 0.25, H.coffee[2]], r: 0.35, reach: 2.4});
    if (st.coffee === 'ready') cands.push({kind: 'cup', p: [H.cup[0], H.cup[1] + 0.05, H.cup[2]], r: 0.25, reach: 2.4});
    L.floors.forEach((fy, i) => cands.push({kind: 'call', floor: i, p: [L.pass[0] - 0.02, fy + 1.25, L.pass[1] - 0.25], r: 0.6, reach: 3.2}));
    let best = null;
    for (const c of cands) {
      const v = sub(c.p, eye);
      const d = dot(v, dir);
      if (d < 0.15 || len(v) > c.reach) continue;
      const perp = len(sub(v, dir.map((x) => x * d)));
      if (perp > c.r + d * Math.tan(5 * D2R)) continue;
      if (!best || d < best.d) best = {...c, d};
    }
    if (!best) {
      // Standing at a shaft door with the car elsewhere: call it.
      const f = floorOfBody();
      if (f >= 0 && Math.hypot(b.pos[0] - (L.pass[0] - 1), b.pos[2] - (L.pass[1] + L.pass[3]) / 2) < 2.2 && !(st.lift.at === f && st.lift.phase === 'idle')) best = {kind: 'call', floor: f};
      else return null;
    }
    const texts = {
      door: st.doorTarget > 0.5 ? 'E — закрыть дверь' : 'E — открыть дверь',
      coffee: 'E — сварить кофе',
      brewing: 'Кофемашина: варю…',
      cup: 'E — выпить кофе',
      call: st.lift.phase !== 'idle' ? 'Лифт едет…' : st.lift.at === best.floor ? 'Лифт здесь — входите' : 'E — вызвать лифт',
    };
    return {...best, text: texts[best.kind]};
  }

  function act() {
    const t = gaze();
    if (!t) return false;
    if (t.kind === 'lift-go') return send(t.to);
    if (t.kind === 'door') { st.doorTarget = st.doorTarget > 0.5 ? 0 : 1; return true; }
    if (t.kind === 'coffee') { st.coffee = 'brewing'; st.brewT = 0; A.coffeeLight.material.color.setRGB(0.6, 2.4, 0.9); game.toast('Кофемашина: варю…', '', 3); return true; }
    if (t.kind === 'cup') { st.coffee = 'drunk'; A.cup.visible = false; game.toast('Кофе выпит. Пора на смену', 'дверь — E · лифт — в конце коридора', 5); return true; }
    if (t.kind === 'call') return send(t.floor);
    return false;
  }

  // ---- the morning page of the wristband
  function task() {
    if (st.outside) return null;
    const b = g.body;
    const out = g.frame !== frame || g.seated || (b.pos[1] < H.fy - 30 && b.pos[2] > -48);
    if (out) { st.outside = true; return null; }
    const down = b.pos[1] < H.fy - 30;
    return {title: 'Утро · Жилой блок 7', steps: [
      {text: 'Кофе: кофемашина на кухне (E)', done: st.coffee === 'drunk', now: st.coffee !== 'drunk'},
      {text: 'Дверь (E) и коридор к лифту', done: down || inCar(), now: st.coffee === 'drunk' && !down},
      {text: 'Лифт вниз: E в кабине', done: down, now: inCar()},
      {text: 'Терминал 1: доска контрактов', done: false, now: down},
      {text: 'Площадка 1: судно ждёт', done: false},
    ], hint: 'Указатели на улице ведут к Терминалу 1'};
  }
  work?.setMorning?.(task);

  // ---- drawing the moving things
  function draw() {
    const l = st.lift;
    A.car.position.y = l.y;
    for (const m of A.carDoors) m.position.z = m.userData.z0 + m.userData.s * l.doors * m.userData.way;
    A.shaftDoors.forEach((leaves, i) => {
      const open = l.at === i && l.phase !== 'moving' ? l.doors : 0;
      for (const m of leaves) m.position.z = m.userData.z0 + m.userData.s * open * m.userData.way;
    });
    const dx = H.door.max[0] - H.door.min[0];
    A.aptDoor.position.x = (H.door.min[0] + H.door.max[0]) / 2 - st.door * (dx - 0.05);
    // The car's panel: where it goes and how far.
    const txt = l.phase === 'moving' ? `${L.names[l.target]}|${Math.round(Math.abs(L.floors[l.target] - l.y))} м` : `${L.names[l.at]}|E — ${l.at === 0 ? 'вверх' : 'вниз'}`;
    if (txt !== st.panelDrawn) {
      st.panelDrawn = txt;
      const c = A.liftPanel.canvas, x = c.getContext('2d', {willReadFrequently: true}); // drawn by the processor (work/terminals.mjs)
      const [a, b] = txt.split('|');
      x.fillStyle = '#0c1820'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#e8752a'; x.fillRect(0, 0, c.width, 6);
      x.fillStyle = '#eaf6ff'; x.font = '700 40px Inter, "DejaVu Sans", sans-serif'; x.textBaseline = 'middle';
      x.fillText(l.phase === 'moving' ? (L.floors[l.target] < l.y ? '▼' : '▲') : '■', 16, 60);
      x.font = '600 34px Inter, "DejaVu Sans", sans-serif'; x.fillText(a, 64, 60);
      x.fillStyle = '#9fd4ee'; x.font = '600 32px Inter, "DejaVu Sans", sans-serif'; x.fillText(b, 16, 138);
      A.liftPanel.tex.needsUpdate = true;
    }
  }

  function step(dt) {
    // The apartment door slides in 0.8 s.
    st.door += clamp(st.doorTarget - st.door, -dt / 0.8, dt / 0.8);
    if (st.coffee === 'brewing') {
      st.brewT += dt;
      if (st.brewT > 3) { st.coffee = 'ready'; A.cup.visible = true; A.coffeeLight.material.color.setRGB(2.2, 0.9, 0.25); game.toast('Кофе готов', 'E — выпить', 3); }
    }
    stepLift(dt);
    rebuildColliders();
    draw();
  }

  rebuildColliders();
  draw();
  return {
    st, step, act, gaze, startDay, task, inCar,
    /** The visor's line for what the eyes rest on, or null. */
    prompt() { const t = gaze(); return t ? t.text : null; },
    /** Debug: put the car at a floor (0 street, 1 apartments), doors open. */
    setLift(i) { const l = st.lift; l.y = L.floors[i]; l.at = l.target = i; l.v = 0; l.doors = 1; l.phase = 'idle'; rebuildColliders(); draw(); },
    openDoor(v = true) { st.door = st.doorTarget = v ? 1 : 0; rebuildColliders(); draw(); },
  };
}
