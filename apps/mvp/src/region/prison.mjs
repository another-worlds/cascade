// The prison «Тишина» on the page, the way out of it and the stash with the
// register's key (GAMEPLAY.md). The core decides (region/prison.rs): the
// sentence, what a hand may do and when, who sees whom. This part gives it
// the hands: what the dot is on, what E holds, and shows the answers.
//
//   prison/works.mjs    the grate, the pump's clock, the lever, the air machine,
//                       the searchlight, the alarm, the suit of the stash
//   prison/guards.mjs   the guards as the core moves them
//   prison/meal.mjs     the packs of the meal on the line in the mess
//   prison/screens.mjs  the convict's desk and stall, the register and its hack
//   prison/rock.mjs     the old working: round uneven walls, the miners' marks
//   prison/look.mjs     how the rooms of the prison and the stash look
//   prison/sounds.mjs   the pump, the siren, screws and air
import {dist, sub} from '../game/math.mjs';
import {createGuards} from './prison/guards.mjs';
import {createWorks} from './prison/works.mjs';
import {createMeal} from './prison/meal.mjs';
import {addScreens, mmss} from './prison/screens.mjs';
import {createLamp} from './lamp.mjs';
import {createRobe} from './prison/robe.mjs';
import './prison/sounds.mjs';
import './prison/look.mjs';

const L = -8, O = -13;
/** Seconds of air at which the suit speaks up. */
const AIR = [90, 45, 15];

export function createPrison(R) {
  const {g, view, game} = R;
  const D = R.data.prison, built = view.built.prison;
  if (!D || !built) return {};
  const S = () => R.st.prison ?? {}, places = g.places, F = {prison: g.frames.prison, stash: g.frames.stash};
  const lamp = R.lamp ?? (R.lamp = createLamp(R));
  // Convicts in orange, the staff in the garrison's blue (numbers of colours in people.mjs).
  for (const s of places.prison.spots) { const p = built.people?.byId?.[s.id]?.person; if (p && s.convict) p.pal = [26, 26, p.pal[2], p.pal[3]]; else if (p && s.staff) p.pal = [1, 12, p.pal[2], p.pal[3]]; }
  let term = null;
  const P = {
    /** The terminal whose page is drawn now. */
    at(t) { if (t) term = t; return term; },
    /** Is the register's key on the person? */
    chip() { return !!carried(D.hack.chip); },
    knob: null,
    /** Where the eyes go to hold the signal at `k` (0…1) of the band: for the bots. */
    bandPoint: (t, k) => R.screens.pointAt(t.id, 80 + k * (t.panel.w - 160), t.panel.h * 0.5),
  };
  const W = createWorks(R), G = createGuards(R), robe = createRobe(R), meal = createMeal(R);
  /** The day of the prison (region/prison/day.rs): the meal, the count, the guard of the corridor, the wrench of the stall. */
  const DAY = D.day ?? {}, INNER = new Set(['cell', 'corridor', 'mess', 'wash', 'gallery', 'far_lock', 'far']);
  addScreens(R, P);

  /** Something of this kind on the person, or null. */
  function carried(kind) {
    const p = R.st.person;
    if (!p) return null;
    const is = (t) => t?.kind === kind;
    return [p.hand, p.hands, p.sling, p.sling2, p.hip, ...(p.belt ?? []), ...(p.back?.items ?? [])].find(is) ?? null;
  }
  const inHand = () => R.st.person?.hands ?? R.st.person?.hand ?? null;

  // ----- what the hands can take hold of
  const spotOf = (place, id) => places[place]?.spots?.find((s) => s.id === id);
  function target(place, id, up, o) { const s = spotOf(place, id); return s ? {id, place, p: F[place].toSys([s.pos[0], s.pos[1] + up, s.pos[2]]), local: s.pos, r: 0.3, reach: 2.5, ...o} : null; }
  const T = {
    grate: target('prison', D.grate.spot, 0.1, {r: 0.62, hold: 'screw'}),
    lever: target('prison', D.lever.spot, 0, {r: 0.42, hold: 'lever'}),
    air: target('prison', D.mend.spot, 0, {r: 0.55, hold: 'mend'}),
    note: target('prison', D.note.spot, 0.45, {r: 0.8, reach: 2.9}),
    locker: target('prison', D.locker, 0, {r: 0.45}),
    gate: target('prison', 'gate_things', 0, {r: 0.45}),
    suit: target('stash', D.stash.suit, 0, {r: 0.6}),
    meal: DAY.meal ? {id: 'prison_meal', place: 'prison', p: F.prison.toSys(DAY.meal.line), r: 0.4, reach: 2.5} : null,
    friend: DAY.friend ? {id: DAY.friend.guard, place: 'prison', p: null, r: 0.36, reach: 3.0, friend: true, name: DAY.friend.name} : null,
  };
  if (T.note) { T.note.p = F.prison.toSys([-78.62, O + 0.42, 19.74]); T.note.r = 0.35; }
  const folk = D.talk.map((t) => { const place = t.npc.startsWith('stash') ? 'stash' : 'prison', s = spotOf(place, t.npc); return s && target(place, t.npc, s.pose === 'sit' ? 0.95 : 1.3, {r: 0.32, reach: 3.0, talk: t, name: s.name}); }).filter(Boolean);
  const list = [];
  let aim = null, near = 1e9, nearStash = 1e9;
  function look() {
    list.length = 0;
    const s = S();
    if (near < 170) {
      if (s.phase === 'held' && !s.grate?.open) list.push(T.grate);
      if (s.phase === 'held' && !s.lever?.open) list.push(T.lever);
      if (s.phase === 'held') list.push(T.air);
      if (s.day?.food) list.push(T.meal);
      // The guard of the corridor, where he walks now.
      const man = s.phase === 'held' && INNER.has(s.section) && T.friend && G.list.get(T.friend.id);
      if (man?.pos && man.duty === 'post') { T.friend.p = F.prison.toSys([man.pos[0], man.pos[1] + 1.35, man.pos[2]]); list.push(T.friend); }
      if (!s.note || s.phase === 'held') list.push(T.note);
      if ((R.st.person?.lockers?.['prison/intake_locker'] ?? []).length) list.push(T.locker);
      if ((R.st.person?.lockers?.['prison/gate_things'] ?? []).length) list.push(T.gate);
    }
    if (nearStash < 60 && (R.st.person?.air_max_s ?? 1e9) < 1200) list.push(T.suit);
    if (near < 170 || nearStash < 60) for (const f of folk) list.push(f);
    aim = g.pose || g.seated || g.anim ? null : R.gaze(list);
  }

  // ----- words: a line after a line on the visor, as subtitles
  const words = [];
  let wordT = 0;
  function say(who, text) {
    const out = []; let cur = '';
    for (const w of String(text).split(/\s+/)) { if (cur && (cur + ' ' + w).length > 62) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
    if (cur) out.push(cur);
    words.length = 0; wordT = 0;
    for (const t of out) words.push({who, t, s: 1.5 + t.length * 0.052});
  }

  // ----- E held: the core counts, this only keeps telling it
  const hold = {what: null, clock: 0, why: '', beat: 0};
  const keyE = () => g.keys.has('KeyE');
  const SOUND = {screw: ['screwTurn', 0.34], lever: ['leverMove', 0.55], mend: ['crankTurn', 0.5]};
  /** The hand goes to the screw, the bar or the crank and moves with it while the key is down. */
  function grasp(what) {
    const H = R.hands;
    if (!H?.play || H.busy) return;
    H.play(what === 'screw' ? 'turn' : 'hold', {
      target: () => F.prison.toSys(W.handAt(what)), s: 0.95, side: H.held?.() ? -1 : 1, R: 0.012, grab: 0.024, loop: () => hold.what === what,
      get turn() { return 4.6 * Math.sin(g.t * 9.2); },
    });
  }
  function stepHold(dt) {
    if (!hold.what) return;
    if (!keyE() || aim?.hold !== hold.what) { hold.what = null; hold.why = ''; return; }
    hold.clock -= dt; hold.beat -= dt;
    if (hold.clock <= 0) {
      hold.clock = 0.1;
      const r = R.act('prison_hold', {what: hold.what}, aim.p, 2.6, {quiet: true});
      hold.why = r.ok ? '' : r.reason ?? '';
      if (r.ok && r.done) { hold.what = null; hold.why = ''; return; }
    }
    if (hold.beat <= 0 && !hold.why) { const [n, s] = SOUND[hold.what]; R.sfx(n, {gain: 0.4, at: aim.p}); hold.beat = s; }
  }

  const gift = () => { const h = inHand(); return h && ((h.ml ?? 0) >= 150 || h.kind === 'chunk') ? h : null; };
  /** What the guard of the corridor would take from the hand, while he still looks. */
  const treat = () => { const h = inHand(); return h && !(S().day?.away_s > 0) && DAY.friend.things.includes(h.kind) ? h : null; };
  const under = (a) => S().day?.under && a.id === DAY.under.npc;
  function use(a) {
    const s = S();
    if (a.hold) { if (a.hold === 'mend' && s.mend?.runs) return true; hold.what = a.hold; hold.clock = 0; hold.beat = 0; g.toast = null; words.length = 0; grasp(a.hold); return true; }
    if (a.friend || (a.talk && under(a))) {
      const r = a.friend ? R.act(treat() ? 'prison_give' : 'prison_talk', {npc: a.id}, a.p, 3.2) : R.act('prison_under', {}, a.p, 3.2);
      if (r.ok) { say(r.who, r.text); R.sfx('soft', {gain: 0.4}); }
      return true;
    }
    if (a.id === T.meal?.id) { const r = R.act('prison_meal', {}, a.p, 2.5); if (r.ok) R.sfx('soft', {gain: 0.6}); return true; }
    if (a.talk) {
      const give = a.talk.give && !s.hinted && gift();
      const r = R.act(give ? 'prison_give' : 'prison_talk', {npc: a.id}, a.p, 3.2);
      if (r.ok) { say(r.who, r.text); R.sfx('soft', {gain: 0.3}); }
      return true;
    }
    if (a === T.note || a.id === T.note?.id) { const r = R.act('prison_note', {}, a.p, 3); if (r.ok) { say('Записка', r.text.join(' ')); R.sfx('ui', {kind: 'select', gain: 0.35}); } return true; }
    if (a.id === T.suit?.id) { const r = R.act('prison_suit', {}, a.p, 2.6); if (r.ok) { R.toast('Скафандр надет', 'воздуха на час', 4); R.sfx('soft', {gain: 0.6}); } return true; }
    const r = R.act('prison_things', {}, a.p, 2.6);
    if (r.ok) { R.toast('Вещи ваши', `${r.things ?? 0} из описи`, 4); R.sfx('soft', {gain: 0.6}); }
    return true;
  }

  // ----- the two lines of the visor
  const bar = (k) => R.squares(k);
  function aimPrompt(a) {
    const s = S();
    if (a.hold === 'screw') {
      const i = (s.screws ?? []).findIndex((k) => k < 1), n = s.screws?.length ?? 3, k = i < 0 ? s.grate.k : s.screws[i];
      const what = i < 0 ? 'E держать — снять решётку' : `E держать — винт ${i + 1} из ${n}`;
      // Once somebody has tried it, the guard looks into the showers as the pump falls silent.
      if (s.peek?.now) return ['Отойдите от решётки', 'караульный смотрит в душевую'];
      if (!s.pump?.loud) return [what, `тихо, услышат: насос заревёт через ${Math.ceil(s.pump?.left_s ?? 0)} с`];
      const off = s.peek?.off_s ?? 0;
      if (off > s.pump.left_s) return [what, `${bar(k)}  ещё ${Math.ceil(s.pump.left_s)} с, караульный ест`];
      if (s.peek && s.pump.left_s < 5) return [what, `${bar(k)}  караульный заглянет через ${Math.ceil(s.pump.left_s)} с: отойдите`];
      return [what, `${bar(k)}  насос ревёт ещё ${Math.ceil(s.pump.left_s)} с`];
    }
    if (a.hold === 'lever') return ['E держать — выпустить воздух', s.lever?.k > 0.01 ? bar(s.lever.k) : 'за дверью не дышат: проверьте баллон'];
    if (a.hold === 'mend') return s.mend?.runs ? ['Воздушная машина работает', `встанет через ${mmss(s.mend.left_s)}`] : [`E держать — завести воздушную машину`, s.mend?.k > 0.01 ? bar(s.mend.k) : `срок −${mmss(D.mend.merit_s)}`];
    if (a.friend) { const h = treat(), t = s.day?.away_s ?? 0; return h ? [`E — ${a.name}: отдать ${h.kind === 'ration' ? 'паёк' : 'аптечку'}`, 'отвернётся на две минуты'] : [`E — ${a.name}: поговорить`, t > 0 ? `не смотрит ещё ${mmss(t)}` : '']; }
    if (a.id === T.meal?.id) return ['E — взять паёк', `обед ещё ${mmss(s.day.left_s)}`];
    if (a.talk && under(a)) return [`E — ${a.name}: ключ для винтов`, `из-под прилавка, срок +${mmss(DAY.under.s)}`];
    if (a.talk) { const h = a.talk.give && !s.hinted && gift(); return [h ? `E — ${a.name}: отдать ${h.kind === 'chunk' ? 'кусок руды' : 'воду'}` : `E — ${a.name}: поговорить`, '']; }
    if (a.id === T.note?.id) return ['E — прочитать записку', ''];
    if (a.id === T.suit?.id) return ['E — надеть скафандр', 'воздуха на час'];
    if (s.held) return ['Ваши вещи', `вернут, когда выйдет срок: ${mmss(s.left_s)}`];
    return ['E — забрать вещи', ''];
  }
  /** Hints of the way itself, where the hands have nothing to do. */
  function wayPrompt() {
    const s = S(), b = g.body.pos;
    if (g.frame.id !== 'prison') return null;
    const seen = Math.max(s.light ?? 0, ...(s.guards ?? []).map((q) => (q.duty === 'post' || q.duty === 'search' ? q.meter ?? 0 : 0)));
    if (s.phase === 'held' && seen > 0.06) return [s.light > 0.06 ? 'Вы в луче' : 'Вас замечают', bar(seen)];
    if (s.phase === 'intake') return ['Идите за караульным', guideGap()];
    if (s.phase === 'escort') return ['Назад, в камеру', guideGap()];
    if (s.phase === 'served') {
      const box = (R.st.person?.lockers?.['prison/intake_locker'] ?? []).length, to = box ? T.locker.p : F.prison.toSys([2.3, 1.6, 47]);
      return ['Срок вышел', `${box ? 'вещи в приёмной, за коридором' : 'ворота открыты, за ними вездеход'} · ${Math.round(dist(to, game.eyeWorld()))} м`];
    }
    if (s.phase === 'held' && s.day && ['cell', 'corridor', 'mess'].includes(s.section)) {
      const d = s.day;
      if (d.now === 'count' && !d.counted) return s.section === 'corridor' ? ['Поверка: стойте на месте', bar(d.stood)] : ['Поверка: встать в коридоре', `срок −${mmss(DAY.count.merit_s)}, ещё ${Math.ceil(d.left_s)} с`];
      if (d.food && !carried(DAY.meal.thing)) return ['Обед: паёк на раздаче в столовой', `ещё ${mmss(d.left_s)}`];
    }
    if (s.phase === 'held') {
      if (s.section === 'hut') return ['Двор под прожектором', 'пропустить луч и бежать следом'];
      // With the card the way goes on to the bay; the story's own mark still lies on the office's desk.
      if (s.section === 'yard' && s.card) return [`Вездеходы караула · ${Math.round(dist(F.prison.toSys([-16, 1.2, 28]), game.eyeWorld()))} м`, 'в середину двора луч не заходит'];
      if (s.grate?.open && !g.crouch && b[1] > L - 0.5 && b[0] < -43.4 && b[0] > -46.2 && Math.abs(b[2] + 39.1) < 1) return ['C — присесть', 'лаз 1,3 м в высоту'];
      if (b[1] < O + 0.6 && b[1] > O - 0.5 && b[0] < -60 && b[2] > -19 && b[2] < -13.6 && Math.cos(g.body.yaw) < -0.5) return ['Shift + W, у края Пробел', 'провал 6 м, карниз слева'];
    }
    return null;
  }
  /** Somebody comes after the player: how far, and what gives him away. */
  function chasePrompt(c) {
    if (c.ride) return R.vehicles.riding ? ['Вас везут назад', 'Y — выйти'] : null;
    if (!c.cars.length) return c.t < 0 && R.vehicles.riding ? [`Погоня выйдет через ${Math.ceil(-c.t)} с`, 'уезжайте'] : null;
    if (c.stop) return ['Патруль рядом, приказ стоять', R.vehicles.riding ? 'пересесть к ним или уехать' : 'садитесь к ним: пешком не уйти'];
    return [`Погоня в ${Math.round(c.dist / 5) * 5} м`, c.seen ? (c.lit ? 'видят ваши фары: L — погасить' : 'вас видят') : 'вас потеряли из виду'];
  }
  function guideGap() {
    const q = (S().guards ?? []).find((x) => x.id === S().guide);
    if (!q) return '';
    const b = g.body.pos, w = R.locks?.word?.();
    return w ?? `караульный в ${Math.max(1, Math.round(Math.hypot(q.pos[0] - b[0], q.pos[2] - b[2])))} м`;
  }

  // ----- the hack: while E or the left button is held, the gaze is the hand
  let hackClock = 0, bit = 0;
  function stepHack(dt) {
    const h = S().hack, f = R.screens.focus;
    P.knob = null;
    if (!h || !f || f.t.kind !== 'registry') return;
    P.knob = Math.max(0, Math.min(1, (f.cursor[0] - 80) / (f.t.panel.w - 160)));
    f.t.clock = Math.min(f.t.clock, 0.04);
    if (!keyE() && !g.keys.has('Mouse0')) return;
    hackClock -= dt; bit -= dt;
    if (hackClock <= 0) { hackClock = 0.08; const r = R.act('prison_hack', {knob: P.knob}, null, 2.8, {quiet: true}); if (!r.ok) R.screens.note(f.t, r.reason); }
    if (bit <= 0) { bit = 0.16; R.sfx('bitStream', {gain: Math.abs(P.knob - h.band[0]) < h.band[1] / 2 ? 0.5 : 0.18}); }
  }

  // ----- doors: the core's locks, a guard opens before himself
  function stepDoors() {
    const locked = S().locked ?? [], doors = built.doors;
    for (const id in doors) {
      const d = doors[id];
      d.lock = locked.includes(id) ? 'shut' : null;
      let by = false;
      if (id !== 'old_lock_in' && id !== 'old_lock_out') for (const f of G.list.values()) { const p = f.pos; if (p && Math.abs(p[1] + 1.1 - d.c[1]) < 1.4 && Math.hypot(p[0] - d.c[0], p[2] - d.c[2]) < 2.0) { by = true; break; } }
      d.hold = by ? 'open' : null;
      if (by) d.lock = null;
    }
  }

  let airSaid = 0, wasSection = '', phase0 = null, quiet = 0;
  function step(dt) {
    const eye = game.eyeWorld(), s = S();
    near = dist(F.prison.origin, eye); nearStash = F.stash ? dist(F.stash.origin, eye) : 1e9;
    const here = near < 260;
    if (here) { G.step(dt, true); stepDoors(); } else G.step(dt, false);
    // A prisoner's things are behind a door that only rattles.
    const box = here && R.hands?.lockers?.byId?.('prison/intake_locker');
    if (box) box.mine = !s.held;
    W.step(dt, here); W.stashStep(nearStash < 90); meal.step(dt, here);
    look(); stepHold(dt); stepHack(dt); robe.step(!!s.robe);
    // Words go on by themselves.
    if (words.length) {
      if (wordT === 0) R.toast(words[0].who, words[0].t, words[0].s + 0.1);
      wordT += dt;
      if (wordT > words[0].s) { words.shift(); wordT = 0; }
    }
    // The lamp comes on by itself in the dark of the crawl.
    if (s.section !== wasSection) {
      if ((s.section === 'crawl' || s.section === 'well') && s.phase === 'held' && !lamp.on) { lamp.set(true); R.toast('Лампа шлема включена', 'L — выключить', 3); }
      wasSection = s.section;
    }
    // The robe's helmet holds minutes: it says so in time.
    const p = R.st.person;
    if (p && s.robe && p.breathing === 'suit') {
      const i = AIR.findIndex((q) => p.air_s > q), k = i < 0 ? AIR.length : i;
      if (k > airSaid) { R.toast(`Воздуха на ${mmss(p.air_s)}`, k === 1 ? '' : 'к воздуху, сейчас', 4); R.sfx('warn', {gain: 0.5}); if (k > 1) R.sfx('warn', {gain: 0.5, delay: 0.22}); }
      airSaid = k;
    } else airSaid = 0;
    if (s.phase !== phase0) { if (phase0 === 'held' && s.phase === 'escort') { words.length = 0; hold.what = null; } phase0 = s.phase; }
  }

  // ----- what the core tells
  const sysAt = (id) => T[id]?.p;
  const HEAR = {
    screw_out: () => R.sfx('screwOut', {gain: 0.5, at: sysAt('grate')}),
    grate_open: () => { R.sfx('gratOff', {gain: 0.8, at: sysAt('grate')}); R.toast('Решётка снята', 'C — присесть', 4); },
    old_lock: (d) => { if (d.open) R.sfx('airOut', {gain: 0.8, at: sysAt('lever')}); },
    air_machine: (d) => { if (d.runs) R.sfx('airRuns', {gain: 0.7, at: sysAt('air')}); },
    merit: (d) => { R.sfx('merit', {gain: 0.6}); R.toast(`Срок −${mmss(d.seconds)}`, `осталось ${mmss(d.left_s)}`, 3); },
    prison_day: (d) => { if (!INNER.has(S().section)) return; R.sfx('bell', {gain: 0.6}); R.toast('Громкая связь «Тишины»', d.what === 'meal' ? 'Обед. Пайки на раздаче в столовой.' : 'Поверка. Встать в коридоре и не двигаться.', 5); },
    prison_alarm: (d) => { R.sfx('siren', {gain: 0.5}); R.toast('Тревога', d.why ?? '', 4); },
    prison_caught: () => { R.sfx('caught', {gain: 0.9}); lamp.set(false, true); },
    prison_strays: () => R.sfx('caught', {gain: 0.6}),
    prison_served: () => R.toast('Срок вышел', 'вещи в приёмной, двери открыты', 6),
    prison_free: (d) => { if (d.how === 'served') R.toast('Свобода', 'вездеход за воротами', 6); else R.toast('Вы за стеной', `воздуха на ${mmss(R.st.person?.air_s ?? 0)}`, 5); },
    prison_away: () => R.toast('Оторвались', 'схрон отмечен на карте', 6),
    record_erased: () => R.sfx('cleared', {gain: 0.6}),
    prison_clean: () => R.toast('Реестр чист', 'в «Тишине» вы больше не числитесь', 7),
  };
  function voices(T_, ear) {
    if (near > 400) return;
    const s = S(), under = g.frame.id === 'prison' && g.body.pos[1] < -2, pump = F.prison.toSys([-44, L + 1, -42.6]), d = dist(pump, ear.eye);
    if (under) {
      const inWash = s.section === 'wash' || s.section === 'crawl', load = s.pump?.loud ? 1 : 0;
      const gain = ear.fall(d, 3, 70, 1) * (inWash ? 0.5 : 0.32);
      if (gain > 0.002) T_.prison_pump = {gain, pos: ear.toEar(pump), load, lp: inWash ? 1500 : 420};
      T_.prison_air = {gain: s.section === 'tunnel' || s.section === 'lock' ? 0.05 : 0.16};
    }
    if (s.alarm) T_.prison_siren = {gain: under ? 0.10 : 0.16, pos: ear.toEar(F.prison.toSys(under ? [g.body.pos[0], g.body.pos[1] + 3, g.body.pos[2] - 6] : [-40, 13, 40])), lp: under ? 700 : 1500};
  }

  // ----- the debugger's starts
  const J = (id, label, stage, at, after) => ({id: `prison-${id}`, label: `Тишина: ${label}`, group: 'stories', scenario: 'story_prison', stage, at, after: () => { words.length = 0; wordT = 0; airSaid = 0; wasSection = ''; quiet = g.t + 0.4; g.toast = null; lamp.set(!!after, true); }});
  const jumps = [
    J('intake', 'у ворот, караульный ждёт', 'intake', {place: 'prison', x: 4.6, z: 28, look: [4.6, 1.4, 20], hint: 0}),
    J('cell', 'камера, срок только начат', 'cell', {place: 'prison', x: -33.4, z: -43, look: [-33.3, L + 1.35, -38], hint: L}),
    J('grate', 'у решётки за насосом', 'grate', {place: 'prison', x: -44.5, z: -39.1, look: [-46, L + 0.95, -39.3], hint: L}),
    J('tunnel', 'старая выработка, перед провалом', 'tunnel', {place: 'prison', x: -63, z: -22, look: [-63, O + 1.2, -8], hint: O}, true),
    J('office', 'нижний кабинет, пропуск на столе', 'office', {place: 'prison', x: 26, z: 3.4, look: [23.6, L + 5.4, -0.4], hint: L + 4.6}),
    J('yard', 'двор под прожектором', 'yard', {place: 'prison', x: 25.3, z: -13.4, look: [2, 0.8, -8], hint: 0}),
    J('caught', 'после поимки: четыре винта, караульный заглядывает', 'caught', {place: 'prison', x: -33.4, z: -43, look: [-33.3, L + 1.35, -38], hint: L}),
    J('day', 'столовая перед обедом: караульный, ларёк, поверка', 'day', {place: 'prison', x: -30, z: -33.4, look: [-35.4, L + 1, -28.9], hint: L}),
    J('chase', 'за рулём, погоня', 'chase', {car: 'v_rover3', seat: 0}),
    J('stash', 'схрон, запись в реестре', 'stash', {place: 'stash', terminal: 'stash_registry'}),
    J('served', 'срок выходит', 'served', {place: 'prison', x: -5.4, z: -38.1, look: [-2.4, L + 1.5, -38.1], hint: L}),
  ];

  return {
    S, P, W, G, T, lamp, robe, meal, say, jumps, step, voices,
    get aim() { return aim; },
    draw(eye, camQ, dt) { lamp.draw(eye, camQ, dt); },
    press(code) {
      if (lamp.press(code)) return true;
      if (code !== 'KeyE' || !aim) return false;
      return use(aim);
    },
    prompt() {
      const c = S().chase;
      if (c && S().phase === 'escaped') { const l = chasePrompt(c); if (l) return l; }
      if (g.pose || g.seated) return null;
      const a = aim ? aimPrompt(aim) : null;
      if (a && hold.what && hold.why) return [a[0], hold.why];
      return a ?? wayPrompt();
    },
    // What an earlier start left behind is not said after a jump of the debugger.
    fact(f) { if (g.t >= quiet) HEAR[f.kind]?.(f.data ?? {}); },
    sub,
  };
}
