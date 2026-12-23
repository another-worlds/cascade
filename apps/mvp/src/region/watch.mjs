// What a place sees and minds, on the page (GAMEPLAY.md, ADR 0094): the core
// keeps the rules, the cameras, the frames and the men on duty
// (region/watch.rs); this part shows them and takes the player's hands: the
// weapon put away in time, the bag on the desk, the lever of the camera box,
// a cloth on a lens, the cupboard for weapons.
//
//   watch/eyes.mjs    the cameras on the walls, the boxes that feed them
//   watch/gates.mjs   the frames at the entrances, belts, cupboards
//   watch/boards.mjs  the rule on the wall
//   watch/men.mjs     who is on duty; who steps back from a weapon
//   watch/sounds.mjs  the frame's buzzer, the camera's motor, the loudspeaker
//
// The visor says in one line what one is seen doing and in the second what to
// do about it; there is no window and no bar over the view (BODY-3).
import {dist} from '../game/math.mjs';
import {createEyes} from './watch/eyes.mjs';
import {createGates} from './watch/gates.mjs';
import {createBoards} from './watch/boards.mjs';
import {createMen} from './watch/men.mjs';
import './watch/sounds.mjs';

/** Times a second the core hears of a weapon in the hand; seconds E is held to offer money, to put a box right. */
const HAND = 5, OFFER = 1.1, REPAIR = 0.7;
/** So long the line about a weapon on view stands before the lines of terminals and doors, and again when so little is left. */
const FIRST = 5;

export function createWatch(R) {
  const {g, game, core} = R, D = R.data.watch;
  if (!D) return {};
  const N = D.numbers, W = () => R.st.watch ?? {}, crimes = R.data.law?.crimes ?? {};
  const fine = (id) => (Array.isArray(crimes) ? crimes.find((x) => x.id === id) : crimes[id])?.fine ?? 0;
  const eyes = createEyes(R, D), gates = createGates(R, D), boards = createBoards(R, D), men = createMen(R, D);
  for (const l of gates.lockers) boards.plate(l);
  const S = {handT: -1, warnT: -1e9, askAt: null, rule: '', told: new Map(), at: null, atT: -1};
  const secs = (s) => Math.max(0, Math.ceil(s - 0.001));
  const onFeet = () => !g.seated && !g.anim && (!g.pose || g.pose.kind === 'lean');
  const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);

  // ----- what the hand is on: a cupboard, a box, a lens within reach
  function target() {
    if (!onFeet()) return null;
    if (S.atT === g.t) return S.at;
    S.atT = g.t;
    const a = gates.aim(), b = eyes.aim();
    S.at = !a ? b : !b ? a : a.score < b.score ? a : b;
    return S.at;
  }
  /** Is the desk of the frame that asks near enough to put the bag on it? */
  function atPost(q) {
    const f = gates.byId(q.frame), e = game.eyeWorld();
    return !!f && (dist(f.sys, e) < N.bag_m - 0.1 || (S.askAt && dist(S.askAt, e) < N.bag_m - 0.1));
  }

  // ----- acts
  function show() {
    const q = W().ask, f = q && gates.byId(q.frame);
    if (!f) return;
    const r = R.act('watch_show', {}, f.sys, N.bag_m + 0.5);
    if (r.ok) R.sfx('watchBag', {gain: 0.6});
  }
  function offer() {
    const q = W().ask, f = q && gates.byId(q.frame);
    if (!f) return;
    const r = R.act('watch_pay', {}, f.sys, N.bag_m + 0.5);
    if (r.ok && r.taken) R.sfx('ui', {kind: 'confirm', gain: 0.5});
  }
  function cut(b) {
    const r = R.act('watch_cut', {id: b.id}, b.sys, N.reach);
    if (r.ok) b.until = g.t + 1.1;
  }
  function cover(c) { R.act('watch_cover', {id: c.id}, c.sys, N.reach); }
  function locker(l) {
    gates.open(l, 1.9);
    R.hands?.play?.('pull', {target: l.sys, s: 0.9, at: 0.4});
    R.act('watch_locker', {id: l.id}, l.sys, N.reach);
  }

  /** The hand goes to a lever or to a lens and stays there while E is held. */
  function lay(id, target) {
    const on = () => R.holdState.id === id && !R.holdState.done && g.keys.has('KeyE');
    R.hands?.play?.('hold', {target, s: 0.9, at: 0.42, loop: on, side: R.hands.held() ? -1 : 1});
  }

  // ----- keys
  function press(code) {
    if (code !== 'KeyE' || !onFeet()) return false;
    const t = target(), q = W().ask;
    if (t?.locker) { locker(t.locker); return true; }
    if (t?.box) {
      const b = t.box, id = `watch-${b.id}`;
      if (!b.off) R.sfx('watchDoor', {gain: 0.5, at: b.sys});
      lay(id, () => eyes.grip(b));
      return R.hold(id, b.off ? REPAIR : N.cut_s, () => cut(b), {keep: () => target()?.box === b});
    }
    if (t?.cam) {
      const c = t.cam, id = `watch-${c.id}`;
      if (c.off === 'shot' || c.off === 'power') return false;
      lay(id, c.sys);
      return R.hold(id, c.off === 'cover' ? REPAIR : N.cover_s, () => cover(c), {keep: () => target()?.cam === c});
    }
    if (q?.what === 'ask' && atPost(q)) {
      if (!q.price) { show(); return true; }
      return R.hold('watch-bag', OFFER, offer, {tap: show, keep: () => W().ask?.what === 'ask'});
    }
    return false;
  }

  // ----- the two lines
  const things = {weapon: 'оружие'};
  function hands(t) {
    const k = R.holdState.id?.startsWith('watch-') ? R.holdK(R.holdState.id) : 0;
    if (t.locker) {
      const st = W(), p = R.st.person ?? {}, kept = st.lockers?.[t.locker.id] ?? [], own = [st.drawn, st.open].find(Boolean) ?? (p.back?.items ?? []).find((x) => x.class === 'weapon' || x.slot === 'hip' || x.slot === 'sling')?.name;
      if (own) return [`E — сдать оружие: ${low(own)}`, 'бесплатно, заберёте здесь же'];
      if (kept.length) return ['E — забрать своё оружие', kept.length > 1 ? `${kept.length} на крючках` : 'висит на крючке'];
      return [t.locker.name, 'сюда сдают оружие, бесплатно'];
    }
    if (t.box) {
      const what = t.box.name.replace(/^[^:]*: /, '');
      if (k > 0) return [t.box.off ? 'Рычаг вверх: камеры включатся' : 'Рычаг вниз: камеры погаснут', R.squares(k)];
      return t.box.off ? ['E держать — включить камеры', what] : ['E держать — погасить камеры', `${what} · увидят — запись, ${fine('blind')} кр`];
    }
    const c = t.cam;
    if (k > 0) return [c.off === 'cover' ? 'Снимаете тряпку' : 'Закрываете объектив', R.squares(k)];
    if (c.off === 'shot') return ['Объектив разбит', `камера «${c.name}»`];
    if (c.off === 'power') return ['Камера обесточена', `«${c.name}»`];
    return c.off === 'cover' ? ['E держать — снять тряпку с объектива', `камера «${c.name}»`] : ['E держать — закрыть объектив', c.honesty < 0.5 ? `камера «${c.name}» · на кронштейне крест мелом` : `камера «${c.name}» · увидят — запись, ${fine('blind')} кр`];
  }
  function asked(q) {
    const s = secs(q.left_s);
    if (q.what === 'ask') {
      const k = R.holdK('watch-bag');
      if (k > 0) return [`Предлагаете ${q.price} кр`, R.squares(k)];
      if (!atPost(q)) return ['Рамка звенит: подойдите к посту', `или уйдите назад, записи не будет · ${s} с`];
      return ['E — открыть сумку', `${q.price ? `E держать — ${q.price} кр за молчание · ` : ''}назад — без записи · ${s} с`];
    }
    if (q.what === 'open') return q.total_s - q.left_s > FIRST ? null : ['Дальше — без оружия на виду', `в шкаф${q.locker === 'station_arms' ? ' в вестибюле' : q.locker ? ' у входа' : ''}, в чехол или в сумку · штраф ${fine('open_arms')} кр`];
    return [`Вернитесь и пройдите через рамку: ${s} с`, 'иначе запись и дрон'];
  }
  function seen(b) {
    const s = secs(b.left_s), who = b.by === 'camera' ? low(b.name) : b.name;
    if (b.done) return b.kind === 'drawn' ? [`Записано: оружие в руке, ${b.fine} кр`, 'G — убрать: охрана уже летит'] : null;
    if (b.kind === 'open') return b.left_s > FIRST && b.total_s - b.left_s > FIRST ? null : [`${b.what} на виду: ${s} с`, `в сумку, в чехол или в шкаф · потом ${b.fine} кр`];
    if (g.t - S.warnT < 1.7) return [`${S.warnWho}: «${b.says}»`, `G — убрать оружие: ${s} с`];
    return [b.seen ? `Оружие в руке: видит ${who}` : 'Оружие в руке: вас потеряли из виду', `G — убрать за ${s} с, потом ${b.fine} кр и охрана`];
  }
  function lines() {
    const w = W();
    if (!onFeet()) return null;
    const t = target(), holding = R.holdState.id?.startsWith('watch-') && !R.holdState.done;
    if (t && holding) return hands(t);
    if (w.ask && !(t?.locker)) { const l = asked(w.ask); if (l) return l; }
    if (w.breach && !(t?.locker)) { const l = seen(w.breach); if (l) return l; }
    if (w.aim && w.aim.k > 0.12) return ['Вы целитесь в человека', 'опустите ствол: это угроза'];
    return t ? hands(t) : null;
  }

  // ----- the clock
  function sendHand() {
    S.handT = g.t;
    const {eye, dir} = R.eyeDir(), place = W().rule?.place;
    const on = place ? men.walker(place, eye, dir) : null;
    core.act(JSON.stringify({kind: 'watch_hand', actor_pos: game.eyeWorld(), aim: g.keys.has('Mouse2'), dir, ...(on ? {on} : {})}));
  }
  /** Who comes armed into a place with a rule reads it once. */
  function rule(w) {
    const r = w.rule, key = r ? `${r.place}/${r.id}` : '';
    if (key === S.rule) return;
    S.rule = key;
    if (!r || r.id === 'free' || !(w.drawn || w.open) || g.t - (S.told.get(key) ?? -1e9) < 600 || (g.toast && g.t < g.toast.until)) return;
    S.told.set(key, g.t);
    R.toast(r.name, r.text, 3.2);
  }
  function step(dt) {
    const w = W(), t = target(), h = R.holdState;
    if (w.drawn && onFeet() && g.t - S.handT > 1 / HAND) sendHand();
    if (g.t < S.handT) S.handT = g.t;
    rule(w);
    eyes.step(dt, t && h.id?.startsWith('watch-') && !h.done ? {id: (t.box ?? t.cam)?.id, k: R.holdK(h.id)} : null);
    gates.step(dt);
    men.step(dt, w, !!w.drawn);
    // The man at a box has its door open.
    for (const m of men.men) if (m.st === 'fix') for (const b of eyes.boxes) if (b.place === m.place && Math.hypot(b.at[0] - m.p.x, b.at[2] - m.p.z) < 2.6) b.until = g.t + 0.4;
  }

  const nearK = (p, far) => { const d = dist(p, game.eyeWorld()); return d > far ? 0 : Math.min(1, 7 / Math.max(7, d)); };
  const HEAR = {
    watch_warn(d) {
      S.warnT = g.t; S.warnWho = d.by === 'camera' ? d.voice || d.name : d.name;
      R.sfx(d.by === 'camera' ? 'watchVoice' : d.by === 'guard' ? 'lawRadio' : 'watchCall', {gain: 0.35 + 0.5 * nearK(d.at, 60), at: d.at});
      if (d.kind === 'drawn') men.back(d.place, men.who(d.place, d.at));
    },
    watch_aimed(d) {
      men.aimed(d);
      R.sfx('watchCall', {gain: 0.4 + 0.5 * nearK(d.at, 60), at: d.at});
      R.toast(`${d.name}: «${d.says}»`, 'это угроза: запись и охрана', 2.6);
    },
    watch_pass(d) { const f = gates.byId(d.frame); if (f && !d.rings) R.sfx('watchClean', {gain: 0.4, at: f.sys}); },
    watch_ring(d) { R.sfx('watchRing', {gain: 0.6, at: d.at}); },
    watch_ask(d) { S.askAt = d.at; },
    watch_locker() { R.sfx('watchLocker', {gain: 0.55}); },
    camera_off(d) {
      const x = eyes.byId(d.id), k = nearK(d.at, 60);
      if (d.how === 'cover') R.sfx('watchCloth', {gain: 0.6, at: d.at});
      if (d.how === 'shot') R.sfx('watchDark', {gain: 0.7 * k, at: d.at});
      if (d.how !== 'power') return;
      R.sfx('watchLever', {gain: 0.8, at: d.at, off: true});
      for (const c of eyes.cams) if (c.box === x?.id && c.d < 40) R.sfx('watchDark', {gain: 0.6 * nearK(c.sys, 40), at: c.sys, delay: 0.12});
    },
    camera_on(d) {
      const x = eyes.byId(d.id);
      if (!x || x.d > 60) return;
      if (x.lever) { x.until = g.t + 1; R.sfx('watchLever', {gain: 0.7 * nearK(x.sys, 60), at: x.sys}); for (const c of eyes.cams) if (c.box === x.id && c.d < 40) R.sfx('watchWakes', {gain: 0.5 * nearK(c.sys, 40), at: c.sys, delay: 0.3}); } else R.sfx('watchWakes', {gain: 0.5 * nearK(x.sys, 60), at: x.sys});
    },
  };
  function voices(T, ear) {
    const c = eyes.motor();
    if (!c) return;
    const k = ear.fall(c.d, 1.5, 12);
    if (k > 0.01) T.watch_motor = {gain: 0.05 * k * Math.min(1, c.moved * 4), f: 170 + Math.min(160, c.moved * 240), pos: ear.toEar(c.sys), tc: 0.12};
  }

  // ----- the debugger's starts
  const after = () => { eyes.clear(); men.clear(); S.warnT = -1e9; S.askAt = null; S.told.clear(); S.rule = ''; };
  const J = (id, group, label, stage, at) => ({id, label, group, scenario: 'watch', stage, at, after});
  const jumps = [
    J('watch-court', 'city', 'Охрана: двор 7, карабин на спине. Достаньте его', 'court', {place: 'city', x: 44, z: -42, look: [51.5, 21.5, -36.6], hint: 20}),
    J('watch-gate', 'city', 'Охрана: рамка досмотра, в сумке запрещённый чип', 'gate', {place: 'city', x: -90.4, z: -16.5, look: [-80, 21.5, -16.5], hint: 20}),
    J('watch-blind', 'city', 'Охрана: технический ход, камера и её щит', 'blind', {place: 'city', x: -31.6, z: -1.2, look: [-29.7, 22.2, -5.6], hint: 20}),
    J('watch-station', 'station', 'Охрана: вестибюль станции, шкаф и рамка, карабин на спине', 'station', {place: 'station', x: -1.2, z: -46.8, look: [0.65, 1.7, -53], hint: 0}),
    J('watch-frame', 'district', 'Охрана: проходная «Перевала», пистолет в сумке, рамка', 'frame', {place: 'hub', x: -55.4, z: -9.7, look: [-55.4, 1.6, -16], hint: 0}),
    J('watch-round', 'district', 'Охрана: щит камер проходной, обойти рамку', 'round', {place: 'hub', x: -64.6, z: -6.2, look: [-64.6, 1.45, -8], hint: 0}),
    J('watch-prison', 'district', 'Охрана: проходная каторги, карабин на спине, шкаф у двери', 'prison', {place: 'prison', x: -13.4, z: 32.4, look: [-13.0, 1.7, 38], hint: 0}),
  ];

  return {
    eyes, gates, boards, men, jumps, step, press, voices, things,
    /** What the place minds now, for other parts: the rule's id. */
    get rule() { return W().rule?.id ?? 'free'; },
    prompt: lines,
    fact(f) { HEAR[f.kind]?.(f.data ?? {}); },
  };
}
