// What is said about a machine under its own cover (ADR 0097): the small line
// on the cover, the next move as the program on the laptop sees it, the two
// lines of the visor, the laptop's page. `E` is the engine (module.mjs).
import {clamp} from '../nodes/common.mjs';
import {low} from '../forge/kit.mjs';

export const ARROWS = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'], WAY = ['вправо', 'вверх и вправо', 'вверх', 'вверх и влево', 'влево', 'вниз и влево', 'вниз', 'вниз и вправо'];
export const arrow = (d) => ((Math.round(Math.atan2(d[1], d[0]) / (Math.PI / 4)) % 8) + 8) % 8;
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const done = (r) => (r.steps ?? []).reduce((a, b) => a + b, 0);
export const out = (r, u) => r.units[u] === 'out';
export const news = (r) => Object.values(r.units).filter((v) => v === 'new').length;
/** A new unit is in and nothing was tried with it yet. */
export const fresh = (x, r) => news(r) > (r.passed === false ? x.tried : 0);
/** The power is not as a motion asks. */
export const barred = (s, r) => (s.power === 'off' && r.live) || (s.power === 'on' && !r.live);
/** So many groups of motions are made, from the first. */
const deep = (x, r, n) => done(r) >= x.groups.slice(0, n).reduce((a, q) => a + q.n, 0);
/** Every motion before a unit is made. */
export const seatOpen = (x, r, u) => deep(x, r, x.node.units[u]?.open ?? x.groups.length);
/** The cover over the socket of a probe is off. */
export const bare = (x, r, w) => deep(x, r, x.node.reads?.[w] ?? 0);
const unitOf = (x, id) => x.m.units.find((u) => u.id === id), nameOf = (x, id) => low(unitOf(x, id).name);

/** Its line of small print and the colour of its lamp. */
export function word(r) {
  if (r.test) return ['ПРОВЕРКА', 'calm'];
  if (r.patch) return ['СКРУТКА СОХНЕТ', 'warn'];
  if (!r.live) return ['БЕЗ ТОКА', 'warn'];
  if (done(r) > 0) return ['ОТКРЫТ', 'calm'];
  if (r.patched) return ['СКРУТКА', 'warn'];
  return r.code ? [`${r.code} · ОТКАЗ`, 'bad'] : ['НОРМА', 'ok'];
}

/** The same line for the visor: small letters, but the code as it is. */
const title = (r) => { const s = word(r)[0]; return r.code && s.startsWith(r.code) ? r.code + s.slice(r.code.length).toLowerCase() : s.toLowerCase(); };

export function createWords(E) {
  const {R, D, T} = E;
  const left = (t) => Math.max(0, Math.ceil(t - E.now()));

  const nestOf = (k, x, unit) => (k ? E.kits.nests(k).findIndex((q) => q?.machine === x.kind && q.id === unit) : -1);
  /**
   * The next move: {what, say, which place}. `k`: the case that stands by.
   * `secret`: it tells which unit is to blame before the player took it out.
   */
  function plan(x, r, k) {
    const {node} = x, W = node.power, hold = E.hold;
    if (r.test) return {what: 'wait', say: 'Узел проверяет себя: три секунды'};
    if (r.patch) return {what: 'wait', say: `Скрутка схватывается: ещё ${left(r.patch)} с`};
    const power = (on) => ({what: 'power', say: cap(on ? W.shut : W.open)});
    const move = (j, shut) => { const s = x.M[j].step; return barred(s, r) ? power(s.power === 'on') : {what: shut ? 'back' : 'step', j, say: cap(shut ? s.shut : s.open)}; };
    const gone = x.m.units.find((u) => out(r, u.id));
    if (gone) {
      const h = hold?.item, unit = gone.id;
      if (h?.unit === unit && !(h.bad && h.kind === 'old')) return {what: 'put', unit, say: h.kind === 'new' ? `Новый на место: ${low(gone.name)}` : 'Этот целый: верните его на место'};
      if (h) return {what: 'tray', say: 'Этот негодный: положите на лоток'};
      const it = E.loose.lying(x, unit), nest = nestOf(k, x, unit);
      if (it && !it.bad) return {what: 'old', unit, say: 'Снятый целый: верните его на место'};
      if (nest >= 0) return {what: 'spare', unit, nest, say: `Возьмите запасной: ${low(gone.name)}`};
      const i = x.m.units.indexOf(gone), has = k ? E.kits.nests(k)[i] : null, price = Math.max(0, gone.price - (has?.price ?? 0));
      if (r.shop && r.shelf?.[i] === 0) return {what: 'none', say: `Запасного нет и на полке: ${low(gone.name)}, ждут детали`};
      return r.shop ? {what: 'fill', unit, nest: i, say: `Запасного нет: ${has ? 'обменяйте' : 'возьмите'} в мастерской, ${price > 0 ? `${price} кр` : 'без доплаты'}`} : {what: 'none', say: 'Запасного нет: верните снятый и закройте узел под скрутку'};
    }
    const last = x.on.lastIndexOf(true);
    if (!r.cause || fresh(x, r)) return last >= 0 ? move(last, true) : r.live ? {what: 'none', say: r.cause ? 'Снимите и верните ток: узел проверит себя' : 'Узел в норме'} : power(true);
    // Without the current neither the eyes nor the probes tell anything.
    if (k && !r.live && !Object.keys(r.units).length && (r.eye == null || r.a == null || r.b == null)) return x.on.some((v, j) => v && x.M[j].step.power === 'off') ? move(last, true) : power(true);
    if (k && r.live && r.eye == null && !Object.keys(r.units).length) return {what: 'answer', say: `${D.codes[x.kind].ask.text} ответьте на экране`};
    for (const w of ['a', 'b']) if (k && r.live && r[w] == null) return !bare(x, r, w) ? move(x.on.indexOf(false), false) : {what: 'probe', which: w, say: w === 'a' ? 'Жёлтый щуп — в гнездо А' : 'Синий щуп — в гнездо Б'};
    const unit = r.advice?.find((q) => r.units[q.unit] !== 'new')?.unit ?? x.m.units[0].id, need = unitOf(x, unit);
    const secret = true;
    // No spare of it in the case and no workshop near by: only the tape is left.
    if (k && !r.shop && nestOf(k, x, unit) < 0 && !r.patched && r.health < T.patch_to) return done(r) > 0 ? {...move(last, true), secret} : {what: 'roll', secret, say: 'Запасного нет: замотайте узел скруткой'};
    if (!seatOpen(x, r, unit)) return {...move(x.on.indexOf(false), false), secret};
    if (r.live) return {...power(false), secret};
    return r.bolts < need.bolts ? {what: 'lock', i: r.bolts, secret, say: `${cap(node.lock.open)}: ${r.bolts + 1} из ${need.bolts}`} : {what: 'pull', unit, secret, say: `Выньте: ${low(need.name)}`};
  }
  /** Does the program name the unit to take out? One switch for every machine: `hints.unit` of mvp-diag.json; `mute`: the mechanic who teaches has switched it off on this vehicle (helper.rs). */
  const named = (r) => D.hints?.unit !== false && !r.mute;
  /** The next move as the player is told of it: with the switch off a secret one is only that the choice is the player's. */
  function shown(x, r, k) {
    const q = plan(x, r, k);
    return !q.secret ? q : named(r) ? {...q, secret: false} : {what: 'choose', secret: true, say: 'Приборы сняты: решите, что менять'};
  }

  // ------------------------------------------------------------ the visor
  const HOLDS = 'держать E и вести мышью';
  const probe = (w) => `Щуп ${w === 'a' ? 'А, жёлтый' : 'Б, синий'}`, socket = (w) => (w === 'a' ? 'А' : 'Б');
  function atWork(a) {
    const {x} = a, r = E.stateOf(x), W = x.node.power, s = a.j != null ? x.M[a.j].step : null, i = arrow(a.along ?? a.chord);
    const say = {step: () => cap(s.open), back: () => cap(s.shut), power: () => cap(r.live ? W.open : W.shut), lock: () => cap(x.node.lock.open), pull: () => `Вынуть: ${nameOf(x, a.unit)}`, put: () => `Поставить: ${nameOf(x, a.unit)}`, tape: () => 'Скрутка'}[a.what]();
    return [say, a.auto ? R.squares(a.p) : `${ARROWS[i]} мышь ${WAY[i]}  ${R.squares(a.p)}`];
  }
  function atCase(l) {
    switch (l.what) {
      case 'probe': return [probe(l.which), 'E — взять'];
      case 'roll': return ['Скрутка', 'E — взять · держит 40 % до мастерской'];
      case 'spare': return [`Запасной: ${low(l.name)}`, 'E — взять'];
      case 'fill': {
        const {x, has} = l, r = x && E.stateOf(x), to = x && x.m.units[l.nest], price = to && Math.max(0, to.price - (has?.price ?? 0));
        if (!x) return ['Пустое гнездо', 'пополняют в мастерской'];
        const what = has ? `${has.name}: для другого узла` : `${to.name}: запасного нет`, n = r.shelf?.[l.nest];
        if (r.shop && n === 0) return [what, `${low(to.name)}: на полке пусто, ждут детали`];
        return [what, r.shop ? (has ? `E — обменять: ${low(to.name)}, ${price > 0 ? `${price} кр` : 'без доплаты'}` : `E — взять в мастерской, ${price} кр`) : has ? 'обменивают в мастерской' : 'пополняют в мастерской'];
      }
      case 'old': return [`Снятый: ${nameOf(l.item.x, l.item.unit)}`, l.item.bad ? 'негодный · E — взять' : 'целый · E — взять'];
      case 'tray': return ['Лоток для снятого', 'E — положить'];
      case 'dock': return ['Кейс диагноста', 'E — положить обратно'];
      case 'button': return ['Ноутбук', 'E — нажать'];
      case 'card': return ['Карточка «примета — причина»', l.has ? 'E — вынуть из зажима' : 'E — вложить в крышку'];
      default: return ['Кейс диагноста', E.hold ? 'X — положить обратно' : 'F — сложить'];
    }
  }
  function atMachine(l) {
    const {x} = l, r = E.stateOf(x), W = x.node.power, head = `${x.m.name} · ${title(r)}`, s = l.j != null ? x.M[l.j].step : null;
    switch (l.what) {
      case 'stand': return [head, `E — поставить кейс рядом ${E.legs ? 'на штативе' : 'без штатива'} · R — ${E.legs ? 'без штатива' : 'на штатив'}`];
      case 'module': return [head, 'E — присесть к узлу'];
      case 'wait': return r.test ? ['Узел проверяет себя', R.squares(clamp(1 - (r.test - E.now()) / T.test_s))] : ['Скрутка схватывается', `ещё ${left(r.patch)} с`];
      case 'step': return [cap(s.open), HOLDS];
      case 'back': return [cap(s.shut), HOLDS];
      case 'power': return [cap(r.live ? W.open : W.shut), HOLDS];
      case 'lock': return [cap(x.node.lock.open), `${HOLDS} вверх`];
      case 'held': return [cap(nameOf(x, l.unit)), `сначала: ${x.node.lock.open}`];
      case 'new': return [cap(nameOf(x, l.unit)), 'новый, на месте'];
      case 'pull': return [`Вынуть: ${nameOf(x, l.unit)}`, `${HOLDS} к себе`];
      case 'empty': return [`Пустое место: ${nameOf(x, l.unit)}`, 'E — вернуть снятый · новый — в кейсе'];
      case 'put': return [`${E.hold.item.kind === 'new' ? 'Новый' : E.hold.item.bad ? 'Негодный' : 'Целый'}: ${nameOf(x, l.unit)}`, `${HOLDS} от себя`];
      case 'hidden': return ['Гнёзда под крышкой', `X — вернуть щуп, потом: ${x.M[x.on.indexOf(false)].step.open}`];
      case 'socket': return [`Гнездо ${socket(l.which)}: ${low(x.m[l.which].name)}`, 'E — вставить щуп'];
      case 'unplug': return [`Щуп в гнезде ${socket(l.which)}`, 'E — вынуть'];
      case 'tape': return ['Скрутка вокруг узла', done(r) > 0 ? 'сначала закройте крышку' : r.patched || r.health >= T.patch_to ? 'здесь она не нужна' : `${HOLDS} вправо`];
      default: return null;
    }
  }
  function prompt() {
    const {act, look, hold, knee} = E;
    if (act) return atWork(act);
    if (knee.on && knee.moving) return null;
    if (look) return look.kit ? atCase(look) : atMachine(look);
    if (!hold && knee.on) { const x = E.cur, r = x && E.stateOf(x), k = x && E.kitOf(x); return x && [`${x.m.name} · ${title(r)}`, k ? shown(x, r, k).say : 'беритесь за ручки · W A S D — ближе, вбок · C — встать']; }
    return hold ? [hold.what === 'unit' ? cap(nameOf(hold.x, hold.item.unit)) : hold.what === 'probe' ? probe(hold.which) : 'Скрутка', 'X — положить обратно'] : null;
  }

  // ------------------------------------------------------------ the laptop
  /** What the laptop says of the machine it stands at. */
  function report(k, x) {
    if (!x) { k.screen.show({tone: 'calm', sign: 'Диагностика', head: ['Рядом нет узла', `Провода достают на ${String(D.kit.near).replace('.', ',')} м: поставьте кейс ближе`], say: 'F — сложить кейс'}); return; }
    const r = E.stateOf(x), code = D.codes[x.kind], q = shown(x, r, k), hot = E.look?.kit === k && E.look.what === 'button' ? E.look.button : '';
    const well = !r.cause || (!r.code && !r.patched), failed = r.passed === false && !fresh(x, r) && !r.test;
    const gauge = (w, letter) => { const m = x.m[w]; return {letter, name: m.name, unit: m.unit, norm: m.norm, value: (well ? x.last[w] : r[w]) ?? null, note: E.loose.plugged(x, w) && !r.live ? 'нет тока' : '—'}; };
    const say = {tone: r.test ? 'calm' : well ? 'ok' : failed ? 'bad' : 'warn', code: well ? '' : r.code, sign: well ? `${x.m.name}: норма` : failed ? 'Не помогло: причина другая' : code.sign, health: r.health, gauges: [gauge('a', 'А'), gauge('b', 'Б')], hot, say: q.say};
    if (well) { k.screen.show({...say, head: ['Кода нет, узел исправен']}); return; }
    k.screen.show({...say, ask: {text: code.ask.text, answers: code.ask.answers, eye: r.eye}, advice: (r.advice ?? []).map((a) => { const why = r.units[a.unit] === 'new' ? 'уже новый' : a.why; return named(r) ? {name: unitOf(x, a.unit).name, share: a.share, why} : {name: cap(why), share: a.share, why: ''}; }), swap: r.shop && !r.test ? x.m.swap : null, tip: failed && !r.mute && R.st.helper?.step !== 'done' ? '«Север» учит чинить: спросите механика' : null});
  }
  return {plan, shown, prompt, report};
}
