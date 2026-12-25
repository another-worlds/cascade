// The law on the page (GAMEPLAY.md): the core keeps the register, the
// witnesses and the patrol (region/law.rs); this part shows them and takes
// the player's hands: pay or frighten a witness, put the hands up, stop the
// motor, be led to the patrol car, ride to «Тишина» and get out there.
//
//   law/desk.mjs    the law's desk: records, fines, reputation
//   law/cast.mjs    the witness, the officer, the player's hands, the shots
//   law/sounds.mjs  the siren, the radio, the cuffs
//
// For the other parts:
//   R.law.locked    the player is in cuffs: led to the car or driven
//   R.law.hunted    the patrol sees the player and wants them to stop
//   R.law.levels(org) → 0…3, how much an organisation wants the player
//   R.law.fair(org, price) what its shops ask this player, as the core does
import {sub, dist, norm, len, clamp, qunrot} from '../game/math.mjs';
import {FLAG} from './vehicles.mjs';
import {createCast} from './law/cast.mjs';
import {addDesk, many, mmss} from './law/desk.mjs';
import './law/sounds.mjs';

/** Seconds H (or R at the wheel) is held to give up. */
const GIVE_UP = 1.3;
/** Seconds E is held to frighten a witness. */
const FRIGHTEN = 0.9;

export function createLaw(R) {
  const {g, game} = R;
  const D = R.data.law;
  if (!D) return {};
  const L = () => R.st.law ?? {};
  const cast = createCast(R);
  addDesk(R);
  let seated = false; // the crew is given to the squads' people once they exist
  let saidN = L().said?.n ?? 0, state0 = '', stateT = 0, upT = 0, tick = 0, side = null, stuck = 0, slip = 0, slipDir = 1;

  const riding = () => R.vehicles?.riding ?? null;
  const patrol = () => L().patrol ?? null;
  /** In cuffs: led to the car's door or driven. */
  const cuffed = () => { const s = patrol()?.state; return s === 'board' || s === 'ride'; };
  const car = () => R.vehicles?.byId(patrol()?.cars?.[0]) ?? null;

  // ----- what the law says: two lines on the visor, a sound by its tone
  const readTime = (a, b) => clamp(1.8 + (a.length + b.length) * 0.045, 2.6, 6.5);
  function hear(s) {
    if (!s.a) return;
    R.toast(s.a, s.b ?? '', readTime(s.a, s.b ?? ''));
    const at = s.at ?? null, k = at ? cast.near(at, 70) : 1;
    if (s.who === 'Реестр') R.sfx(s.tone === 'ok' ? 'lawClear' : 'lawRecord', {gain: 0.6});
    else if (s.who === 'Сова') R.sfx('message', {gain: 0.55});
    else if (s.who === 'Патруль') { const p = car()?.pos ?? at; R.sfx('lawHail', {gain: 0.35 + 0.5 * (p ? cast.near(p, 200) : 0), at: p}); } else if (s.who) R.sfx('lawRadio', {gain: 0.55 * Math.max(0.25, k), at});
  }

  // ----- the witness who reports now: E pays, E held frightens
  const armed = () => R.W.tool === 'carbine' || ['pistol', 'carbine', 'shotgun', 'smg', 'rifle'].includes((R.st.person?.hands ?? R.st.person?.hand)?.kind);
  function target() {
    const q = L().report;
    if (!q || !q.talk || !q.pos || g.pose || g.seated || g.anim) return null;
    const d = dist(q.pos, game.eyeWorld());
    if (d > (armed() ? D.threat_m : D.talk_m) + 0.05) return null;
    return R.gaze([{p: q.pos, r: 0.45, reach: D.threat_m + 0.3}]) ? {...q, d} : null;
  }
  function talk(how) {
    const q = L().report;
    if (!q) return;
    const r = R.act('law_talk', {how, armed: armed()}, q.pos, how === 'threat' ? D.threat_m : D.talk_m);
    if (r.ok && r.credits) R.sfx('ui', {kind: 'confirm', gain: 0.5});
  }

  // ----- keys
  function press(code) {
    if (cuffed()) return code !== 'Tab';
    if (code === 'KeyY' && brought()) { out(); return true; }
    if (code === 'KeyE' && target()) {
      return R.hold('law-talk', FRIGHTEN, () => { if (armed()) talk('threat'); }, {tap: () => talk('pay'), keep: () => !!target()});
    }
    return code === 'KeyH' && !!patrol()?.yield;
  }
  /** Give up: hands up with H, at the wheel the motor off with R. */
  function giveUp(l, dt) {
    const r = riding(), key = r ? 'KeyR' : 'KeyH', can = !!l.patrol?.yield && !g.anim && !g.seated && l.status !== 'arrest';
    if (!can || !g.keys.has(key) || R.devices.wrist?.open) { upT = Math.max(0, upT - dt * 2); return; }
    upT += dt;
    if (upT < GIVE_UP) return;
    upT = 0; g.keys.delete(key);
    R.act('law_surrender', {}, car()?.pos ?? null, 90);
  }

  // ----- led to the car: the feet follow the officer, the eyes are free
  function lead(l, dt) {
    g.lead = null;
    const p = l.patrol;
    if (!p || g.seated || g.anim) return;
    if (p.state === 'arrest') { if (p.officer?.act === 'cuff') g.lead = {fwd: 0, right: 0}; return; }
    if (p.state !== 'board' || g.pose) return;
    const c = car();
    if (!c || !p.door) { g.lead = {fwd: 0, right: 0}; return; }
    R.vehicles.door(c.id, 'ramp', 1);
    // In the car's own metres: round its side, then to the open rear.
    const eye = game.eyeWorld(), me = qunrot(c.q, sub(eye, c.pos)), d = qunrot(c.q, sub(p.door, c.pos)), w = c.def.wid / 2 + 0.95, tail = c.def.len / 2;
    if (Math.hypot(me[0] - d[0], me[2] - d[2]) < 1.7) { g.lead = {fwd: 0, right: 0}; side = null; R.vehicles.enter(c, 2, true); return; }
    side ??= Math.sign(me[0]) || 1;
    let to = [d[0], d[2]];
    if (me[2] < tail + 0.5) to = Math.abs(me[0]) < w - 0.25 ? [side * w, me[2]] : [side * w, tail + 1.0];
    const v = [to[0] - me[0], to[1] - me[2]], f = g.frame, way = f.dirToLocal(norm(sub(R.vehicles.toSys(c, [me[0] + v[0], me[1], me[2] + v[1]]), eye)));
    // Something stands in the way: a step aside.
    const b = g.body, speed = Math.hypot(b.vel[0], b.vel[2]);
    stuck = speed < 0.35 ? stuck + dt : 0;
    if (stuck > 0.9) { stuck = 0; slip = 1.1; slipDir = -slipDir; }
    slip = Math.max(0, slip - dt);
    let x = way[0], z = way[2];
    if (slip > 0) { const a = 1.25 * slipDir, cs = Math.cos(a), sn = Math.sin(a); [x, z] = [x * cs + z * sn, -x * sn + z * cs]; }
    const n = Math.hypot(x, z) || 1, sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), k = 0.82;
    g.lead = {fwd: (-sy * x - cy * z) / n * k, right: (cy * x - sy * z) / n * k};
  }

  // ----- the moments: the state changes, the gate
  function moments(l, dt) {
    const s = l.patrol?.state ?? '';
    if (s !== state0) { state0 = s; stateT = 0; side = null; stuck = slip = 0; }
    stateT += dt;
    const r = riding(), act = l.patrol?.officer?.act;
    // Cuffed hands go down while the wristband is up: one can still read what one is taken for.
    cast.hands(R.devices.wrist?.open ? null : cuffed() || (l.status === 'arrest' && act === 'cuff') ? 'cuffed' : l.status === 'arrest' && !r && l.patrol && L().patrol.state === 'arrest' && gaveUp ? 'up' : upT > 0.15 && !r ? 'up' : null);
    cast.lock(cuffed());
    if (cuffed() || l.status === 'arrest') { if (R.W.tool) R.W.tool = null; }
    // At the gate the rear door opens when the guard is there, and the player goes out by themselves.
    if (brought() && stateT > 2.6 && (stateT > 8 || met(r.car))) out();
    greet(dt);
  }
  let gaveUp = false;
  /** Brought to «Тишина» and still in the patrol's car. */
  const brought = () => { const r = riding(); return patrol()?.state === 'gate' && !!r && r.id === patrol().cars?.[0] && !g.anim; };
  /** The face of the guard who takes over at the prison. */
  function guard() {
    const S = R.st.prison, q = S?.guards?.find((x) => x.id === S.guide), f = g.frames.prison;
    return q && f ? f.toSys([q.pos[0], q.pos[1] + 1.5, q.pos[2]]) : null;
  }
  /** Does he stand behind the car's rear door already (prison/guards.rs, `prison_car_door`)? */
  function met(c) {
    const p = guard();
    if (!p) return true;
    const q = qunrot(c.q, sub(p, c.pos)), e = c.def.seats[2].exit;
    return Math.hypot(q[0] - e[0], q[2] - e[2] - 2) < 1.5;
  }
  // The first look out of the car goes to him and with him for a moment, until
  // the player's own hand turns the head.
  let meet = 0, mine = null;
  function out() { if (R.vehicles.leave(guard)) { meet = 1.8; mine = null; } }
  function greet(dt) {
    if (meet <= 0 || g.anim) return;
    meet -= dt;
    const b = g.body, p = guard();
    if (!p || g.pose || (mine && Math.abs(b.yaw - mine[0]) + Math.abs(b.pitch - mine[1]) > 0.004)) { meet = 0; return; }
    const v = g.frame.dirToLocal(norm(sub(p, game.eyeWorld()))), k = Math.min(1, dt * 4), a = Math.atan2(-v[0], -v[2]) - b.yaw;
    b.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * k;
    b.pitch += (Math.asin(clamp(v[1], -0.5, 0.3)) - b.pitch) * k;
    mine = [b.yaw, b.pitch];
  }

  /** The report's own beat, once a second, softer with the distance. */
  function beat(l, dt) {
    const q = l.report;
    if (!q?.pos) { tick = 0; return; }
    tick -= dt;
    if (tick <= 0) { tick = 1; R.sfx('lawTick', {gain: 0.4 * cast.near(q.pos, 45), at: q.pos}); }
  }

  // ----- the two lines while something is going on
  const secs = (s) => Math.max(0, Math.ceil(s));
  function lines(l) {
    const p = l.patrol, r = riding();
    if (p?.state === 'board') return ['Сержант ведёт вас к машине', `срок — ${many(Math.round((l.sentence_s ?? 0) / 60), 'минута', 'минуты', 'минут')}`];
    if (p?.state === 'ride') return stateT < 7 ? ['Вас везут в «Тишину»', 'мышь — осмотреться'] : p.road_s > 0 ? ['Дорога идёт в срок', `осталось ${mmss(l.sentence_s - p.road_s)}`] : null;
    if (p?.state === 'gate' && r) return ['Приехали. Выходите', 'Y — выйти'];
    if (l.status === 'arrest') return p?.officer?.act === 'out' ? ['Y — выйти из машины', ''] : ['Не двигайтесь', 'сержант идёт к вам'];
    if (p?.yield) {
      const how = r ? (r.seat === 0 ? 'R держать — заглушить мотор и сдаться' : 'сдаётся тот, кто за рулём') : 'H держать — поднять руки, срок −25 %';
      if (upT > 0.1) return [r ? 'Мотор глохнет' : 'Руки вверх', R.squares(Math.min(1, upT / GIVE_UP))];
      if (p.state === 'order') return [`Патруль: стойте, ${secs(p.left_s ?? 0)} с`, how];
      if (p.state === 'chase') return ['Патруль стреляет', how];
      return ['Патруль вас видит', how];
    }
    if (l.report) return report(l.report);
    if (p?.state === 'call' && p.eta_s != null) return [`Патруль будет через ${mmss(p.eta_s)}`, r ? '' : 'уйдите с глаз или ждите с поднятыми руками'];
    if (p?.state === 'search') return ['Патруль ищет вас', 'не показывайтесь на глаза'];
    return null;
  }
  function report(q) {
    // A camera is not talked to: it is made dark before its report is through (watch.mjs).
    if (q.kind === 'camera') return [`${q.witness} записала вас: доклад через ${secs(q.left_s)} с`, 'погаснет раньше — доклада не будет'];
    const t = target();
    if (t) return [`E — заплатить за молчание: ${q.price} кр`, armed() ? 'E держать — пригрозить' : `доложит через ${secs(q.left_s)} с`];
    const d = dist(q.pos, game.eyeWorld());
    return [`${q.witness} докладывает: ${secs(q.left_s)} с`, q.talk ? (d < 40 ? 'подойдите договориться или скройтесь с глаз' : 'скройтесь с глаз') : 'с караулом не договориться'];
  }

  function step(dt) {
    const l = L();
    if (!seated && R.squads?.people) { seated = true; R.squads.people.guests = cast.guests; }
    g.urgent = !!(l.patrol?.yield || l.report || l.status === 'arrest' || cuffed());
    if (l.said && l.said.n !== saidN) { const fresh = l.said.n > saidN; saidN = l.said.n; if (fresh) hear(l.said); }
    cast.step(l, dt);
    giveUp(l, dt);
    lead(l, dt);
    moments(l, dt);
    beat(l, dt);
    // At the wheel the vehicle's own hints come first: what is urgent is told as news.
    if (riding() && !g.anim && !cuffed()) { const w = lines(l); if (w && (!g.toast || g.t >= g.toast.until || g.toast.law)) { R.toast(w[0], w[1], 0.4); g.toast.law = true; } }
  }

  const HEAR = {
    surrendered: () => { gaveUp = true; },
    cuffing: () => { R.sfx('lawCuffs', {gain: 0.75, delay: 1.2}); },
    arrested: () => { gaveUp = false; },
    patrol_order: () => { gaveUp = false; },
    patrol_shot: (d) => { cast.shot(d); if (d.hit && riding()) R.sfx('carHit', {gain: 0.7}); },
    person_hit: (d) => cast.hurt(d),
    transport: () => R.sfx('carDoor', {gain: 0.6, open: false}),
    delivered: () => R.sfx('lawRadio', {gain: 0.4}),
    message: (d) => { if (cuffed() && d.story === 'prison') cast.speak(/Рид/.test(d.who) ? 1 : 0, 2.5 + (d.text ?? '').length * 0.05); },
  };

  /** The two nearest cars with the siren on; from the inside it is dull. */
  function voices(T, ear) {
    let best = null;
    for (const c of R.vehicles.cars) if (c && c.flags & FLAG.siren && !(c.flags & (FLAG.hidden | FLAG.wreck)) && (!best || c.d < best.d)) best = c;
    if (!best) return;
    const inside = riding()?.i === best.idx, k = inside ? 0.22 : ear.fall(best.d, 14, 900, 1.15);
    if (k > 0.003) T.law_siren = {gain: 0.5 * k, lp: inside ? 520 : clamp(5200 - best.d * 6, 700, 3200), ...(inside ? {} : {pos: ear.toEar(best.pos)}), d: Math.round(best.d)};
  }

  // ----- the debugger's starts
  const J = (id, label, stage, at) => ({id, label, group: 'stories', scenario: 'story_prison', stage, at, after: () => { cast.clear(); saidN = (L().said?.n ?? 0) - (stage === 'start' ? 1 : 0); gaveUp = false; state0 = ''; g.lead = null; meet = 0; }}); // the first words of the story are heard
  const jumps = [
    J('story-prison', 'Тишина: чужой вездеход у «Оранжерей»', 'start', {place: 'farm', x: -0.1, z: 23.0, look: [-1.95, 1.12, 22.1], hint: 0.2}),
    J('law-arrest', 'Тишина: патруль рядом, приказ стоять', 'arrest', (r) => ({xz: r.xz, look: r.look})),
    J('law-ride', 'Тишина: в машине патруля, 300 м до ворот', 'ride', (r) => ({car: r.car, seat: r.seat})),
    J('law-records', 'Закон: у стойки, две записи открыты', 'records', (r) => ({place: r.place, terminal: r.terminal})),
    J('law-amends', 'Закон: отработать штраф, у доски «Оранжерей»', 'amends', (r) => ({place: r.place, terminal: r.terminal})),
  ];

  return {
    cast, jumps, step, press, voices,
    get locked() { return cuffed(); },
    /** Is there a weapon in his hands? */
    get armed() { return armed(); },
    get hunted() { return !!patrol()?.yield; },
    levels: (org) => L().wanted?.[org] ?? 0,
    /** What a shop or a garage of this organisation asks the player for something. */
    fair: (org, price) => (price > 0 ? Math.max(1, Math.round(price * (L().price?.[org] ?? 1))) : price),
    /** The lines of the moment, for the vehicle's own prompt. */
    lines: () => lines(L()),
    prompt() { return g.toast?.law ? null : lines(L()); },
    fact(f) { HEAR[f.kind]?.(f.data ?? {}); },
    draw(eye) { cast.draw(eye); },
    animate(dt) { cast.animate(dt); },
    helpers: {len},
  };
}
